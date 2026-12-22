import test from 'node:test'
import assert from 'node:assert/strict'
import { compile } from '../../arduino/compiler.js'
import { createInterpreter } from '../../arduino/interpreter.js'

// All sketches finish in setup. Record real simulation pauses, ignoring the
// interpreter's 16 ms cooperative yield when a frame exceeds its work budget.
function trace(sketch) {
  const events = []
  const runtime = createInterpreter(compile(sketch + '\nvoid loop() {}'), {
    print: value => events.push(String(value)),
    render() {},
  })
  for (let i = 0; i < 100; i++) {
    const pause = runtime.advance()
    if (pause === null) return events
    if (pause !== 16) events.push(pause)
  }
  assert.fail('Sketch did not finish')
}

test('division after a function returns reports the caller line', () => {
  assert.throws(() => trace(`int f() {
  return 1;
}
void setup() {
  Serial.println(f() / 0);
}`), { line: 5 })
})

test('division in a nested function reports the failing statement inside it', () => {
  assert.throws(() => trace(`int divide(int n) {
  return 1 / n;
}
int outer() { return divide(0); }
void setup() { Serial.println(outer()); }`), { line: 2 })
})

test('a helper reads and updates globals without touching caller locals or parameters', () => {
  assert.deepEqual(trace(`int x = 1;
int bump() { x = x + 1; return x; }
void show(int x) {
  Serial.println(bump());
  Serial.println(x);
}
void setup() {
  int x = 10;
  show(20);
  Serial.println(x);
  Serial.println(bump());
}`), ['2', '20', '10', '3'])
})

test('nested calls pause before returning and preserve each invocation exactly once', () => {
  assert.deepEqual(trace(`int calls = 0;
int sample(int n) {
  calls = calls + 1;
  Serial.println(calls);
  delay(100);
  return n + calls;
}
int twice(int n) {
  int value = sample(n);
  delay(250);
  return value * 2;
}
void setup() {
  Serial.println(twice(3) + 1);
  Serial.println(twice(5) + 1);
  Serial.println(calls);
}`), ['1', 100, 250, '9', '2', 100, 250, '15', '2'])
})

test('short-circuited conditions skip a delayed call while a required call suspends', () => {
  assert.deepEqual(trace(`int checkValue() { delay(120); return 1; }
void setup() {
  if (0 && checkValue()) Serial.println(1);
  if (1 || checkValue()) Serial.println(2);
  if (1 && checkValue()) Serial.println(3);
}`), ['2', 120, '3'])
})

test('delayed calls in a for loop respect continue, break, and the outer variable', () => {
  assert.deepEqual(trace(`int pause(int n) { delay(30); return n; }
int sum() {
  int n = 0;
  for (int i = 0; i < 5; i++) {
    if (pause(i) == 1) continue;
    if (i == 3) break;
    n += i;
  }
  return n;
}
void setup() { int i = 9; Serial.println(sum()); Serial.println(i); }`),
  [30, 30, 30, 30, '2', '9'])
})

test('stopping while waiting discards the pending expression', () => {
  let running = true
  const runtime = createInterpreter(compile(`int f() { delay(1000); return 4; }
void setup() { Serial.println(f()); }
void loop() {}`), { isRunning: () => running, print: () => assert.fail('printed after stop') })
  assert.equal(runtime.advance(), 1000)
  running = false
  assert.equal(runtime.advance(), null)
  running = true
  assert.equal(runtime.advance(), null)
})

test('a delayed single-pin ultrasonic argument is evaluated exactly once', () => {
  const events = []
  const runtime = createInterpreter(compile(`int pin() { delay(75); return 23; }
void setup() { Serial.println(ultrasonicRead(pin())); }
void loop() {}`), {
    ultrasonicRead(a, b) { events.push([a, b]); return 42 },
    print(value) { events.push(value) },
  })
  assert.equal(runtime.advance(), 75)
  assert.deepEqual(events, [])
  assert.equal(runtime.advance(), null)
  assert.deepEqual(events, [['GPIO23', 'GPIO23'], '42'])
})
