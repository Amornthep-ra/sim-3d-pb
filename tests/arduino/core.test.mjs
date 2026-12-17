import test from 'node:test'
import assert from 'node:assert/strict'
import { compile } from '../../arduino/compiler.js'
import { createInterpreter } from '../../arduino/interpreter.js'
import { SKETCH_PRESETS } from '../../arduino/presets.js'

// Step the actual interpreter without DOM, timers or WebGL.
function simulate(code, read = () => 0) {
  const events = []
  const record = type => (...args) => { events.push([type, ...args]) }
  const runtime = createInterpreter(compile(code), {
    read,
    mode: record('mode'),
    write: record('write'),
    servoAttach: record('attach'),
    servoWrite: record('servo'),
    print: record('serial'),
    oledPrint: record('oled'),
    oledClear: record('clear'),
    nkpInit: record('init'),
    ioWait: () => true,
    render() {},
  })
  function step(count = 1) {
    for (let i = 0; i < count; i++) {
      const delay = runtime.advance()
      if (delay === null) return null
      assert.ok(Number.isFinite(delay) && delay >= 0)
    }
  }
  const output = type => events.filter(([kind]) => kind === type).map(([, value]) => String(value))
  return { events, output, step }
}

test('all bundled examples compile and produce output with mock hardware', async t => {
  assert.ok(SKETCH_PRESETS.length >= 13)
  for (const { name, code } of SKETCH_PRESETS) {
    await t.test(name, () => {
      const sim = simulate(code + '\r\n  ')
      sim.step(8)
      assert.ok(sim.events.some(([type]) => ['serial', 'oled', 'write', 'servo'].includes(type)))
    })
  }
})

test('SW1 preset counts presses, not idle, holds or releases', () => {
  const levels = [1, 0, 0, 1, 0]
  let reads = 0
  const example = SKETCH_PRESETS.find(p => p.name.includes('SW1'))
  const sim = simulate(example.code, (fn, pin) => {
    if (fn === 'knobRead') return 237
    const level = levels[reads++] ?? 1
    if (fn === 'digitalRead') {
      assert.equal(pin, 'GPIO15')
      return level
    }
    return 1 - level
  })
  sim.step(15)
  assert.deepEqual(sim.output('oled').filter(line => line.includes('SW1 Press')).slice(0, 5),
    [0, 1, 1, 1, 2].map(n => 'SW1 Press: ' + n))
  assert.ok(sim.output('oled').includes('Knob: 237'))
})

test('globals persist while block and function variables have independent lifetimes', () => {
  const sim = simulate(`
    int count = 0;
    void setup() { int count = 40; Serial.println(count); }
    void loop() {
      int local = 5;
      count = count + 1;
      if (true) { int local = 7; Serial.println(local); delay(10); }
      Serial.println(local);
      local = 8;
      Serial.println(count);
    }
  `)
  sim.step(10)
  assert.deepEqual(sim.output('serial').slice(0, 7), ['40','7','5','1','7','5','2'])
})

test('constant aliases and mutable pin variables resolve when used', () => {
  const sim = simulate(`#define LED_PIN 23
    const int sensor = A0;
    int pin = LED_PIN;
    void setup() {
      pinMode(pin, OUTPUT);
      digitalWrite(pin, HIGH);
      pin = 13;
      pinMode(pin, OUTPUT);
      digitalWrite(pin, LOW);
      Serial.println(analogRead(sensor));
    }
    void loop() {}
  `, (fn, pin) => {
    assert.equal(fn, 'analogRead')
    assert.equal(pin, 'GPIO39')
    return 2048
  })
  sim.step(3)
  assert.deepEqual(sim.events.filter(e => e[0] === 'write'), [
    ['write', 'GPIO23', 1], ['write', 'GPIO13', 0],
  ])
  assert.deepEqual(sim.output('serial'), ['2048'])
})

test('errors point to the source line including blank lines, comments and directives', () => {
  for (const stmt of ['int x = missing;', 'missing = 1;', 'fixed = 2;', 'int broken = ;']) {
    const src = ['#define N 1', '', '/* comment', 'continued */', 'const int fixed = N;',
      'void setup() {', '  ' + stmt, '}', 'void loop() {}'].join('\r\n')
    assert.throws(() => compile(src), /บรรทัด\s*7(?!\d)/, stmt)
  }
})

test('variables cannot escape setup or nested blocks; duplicates and unsupported includes fail', () => {
  for (const src of [
    'void setup(){int n = 1;} void loop(){Serial.println(n);}',
    'void setup(){} void loop(){if(true){int n=1;} n=2;}',
    'void setup(){} void setup(){} void loop(){}',
    'void setup(){} void loop(){} void loop(){}',
    '#include <Unknown.h>\nvoid setup(){} void loop(){}',
    'void setup(){Serial.println(constructor);} void loop(){}',
  ]) assert.throws(() => compile(src), /บรรทัด/, src)
})

test('limits reject oversized input and disallow writes to input-only GPIO via variables', () => {
  assert.throws(() => compile('void setup(){} void loop(){} //' + 'x'.repeat(20000)))
  assert.throws(() => simulate('int pin = 39;\nvoid setup(){pinMode(pin, OUTPUT);}\nvoid loop(){}').step(2),
    /บรรทัด\s*2(?!\d)/)
})

test('busy loop yields control without reaching a delay statement', () => {
  let reads = 0
  const sim = simulate(`
    void setup() { pinMode(23, OUTPUT); }
    void loop() { while (digitalRead(13)) { digitalWrite(23, HIGH); } }
  `, () => {
    assert.ok(++reads < 5000, 'interpreter did not yield')
    return 1
  })
  sim.step(2)
  assert.ok(reads > 0)
})

test('onboard inputs follow the same restrictions for variables and literal pins', () => {
  for (const [pin, read] of [[15, 'analogRead'], [36, 'digitalRead']]) {
    const src = 'void setup(){Serial.println(' + read + '(p));} void loop(){}'
    assert.throws(() => compile(src.replace('(p)', '(' + pin + ')')), /ไม่พบพิน/)
    assert.throws(() => simulate('int p=' + pin + ';' + src).step(), /ไม่พบพิน/)
  }
  assert.throws(() => compile('int x=0;void setup(){Serial.println(++x);}void loop(){}'), /บรรทัด/)
})

test('fixed supply rails cannot be addressed as GPIO', () => {
  for (const rail of ['GND', '5V']) {
    assert.throws(() => compile(`void setup(){pinMode("${rail}", OUTPUT);} void loop(){}`), /ขาไฟเลี้ยง/)
  }
})
