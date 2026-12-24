import test from 'node:test'
import assert from 'node:assert/strict'
import { compile } from '../../arduino/compiler.js'
import { createInterpreter } from '../../arduino/interpreter.js'

// Run statements in setup() and return the lines printed to Serial.
function run(body, { globals = '', hardware = {} } = {}) {
  const lines = []
  const runtime = createInterpreter(compile(`${globals}\nvoid setup() {\n${body}\n}\nvoid loop() {}`), {
    print: line => lines.push(line), render() {}, ...hardware,
  })
  for (let i = 0; i < 100; i++) if (runtime.advance() === null) return lines
  assert.fail('Sketch did not finish')
}
const print = (...exprs) => run(exprs.map(e => `Serial.println(${e});`).join('\n'))

test('AR-01..AR-06: tester cases match a real board', () => {
  assert.deepEqual(print('7 / 2'), ['3'])
  assert.deepEqual(run('int a = 5; float f = a / 2; Serial.println(f == 2);'), ['1'])
  assert.deepEqual(run('byte b = 260; Serial.println(b);'), ['4'])
  assert.deepEqual(print('map(1, 0, 3, 0, 2)'), ['0'])
  assert.deepEqual(run('float x = 1.0 / 3.0; Serial.println(x);'), ['0.33'])
  assert.deepEqual(run("char c = 'A'; int n = c + 1; Serial.println(n);"), ['66'])
})

test('division truncates toward zero for integers only', () => {
  assert.deepEqual(print('-7 / 2', '7 / 2.0', '7.0 / 2', '(7 + 0.0) / 2', '-7 % 3', '1 / 2 * 100', '100 * 1 / 2'),
    ['-3', '3.50', '3.50', '3.50', '-1', '0', '50'])
  assert.deepEqual(run('int n = 7; n /= 2; Serial.println(n); float f = 7; f /= 2; Serial.println(f);'), ['3', '3.50'])
  assert.deepEqual(run('Serial.println(HALF * 3); Serial.println(half(5)); Serial.println(ratio(1, 4));', { globals: `
    #define HALF 0.5
    int half(int n) { return n / 2.0; }
    float ratio(float a, float b) { return a / b; }` }), ['1.50', '2', '0.25'])
})

test('integers wrap at their ESP32 size', () => {
  assert.deepEqual(run(`
    byte b = 255; b++; Serial.println(b); b -= 1; Serial.println(b);
    short s = 32767; s++; Serial.println(s);
    int i = 2147483647; i++; Serial.println(i);
    unsigned long u = 3000000000; Serial.println(u); u = 0; u--; Serial.println(u);
    unsigned int m = 0xFFFFFFFF; Serial.println(m + 1);
    int big = 65537; Serial.println(big * big);
    int minus = -1; Serial.println(minus < m);
    bool on = 5; Serial.println(on);
    byte levels[2] = {300, 1}; levels[1] -= 2; Serial.println(levels[0]); Serial.println(levels[1]);`),
  ['0', '255', '-32768', '-2147483648', '3000000000', '4294967295', '0', '131073', '0', '1', '44', '255'])
})

test('a char is a number in math and a character in text', () => {
  assert.deepEqual(run(`
    char c = 'A'; c++; Serial.println(c); Serial.println(c + 1); Serial.println(c == 'B');
    String s = "x"; s += c; Serial.println(s); s = 'q'; Serial.println(s);
    Serial.println(s == 'q');
    byte raw = 'A'; Serial.println(raw);`),
  ['B', '67', '1', 'xB', 'q', '1', '65'])
  const seen = []
  assert.deepEqual(run(`char c = Serial.read(); if (c == '1') Serial.println(c);
    Serial.println(Serial.readStringUntil('\\n'));`, { hardware: {
    serialRead(method, args) { seen.push([method, ...args]); return method === 'read' ? 49 : 'ok' },
  } }), ['1', 'ok'])
  assert.deepEqual(seen, [['read'], ['readStringUntil', '\n']])
})

test('floats show two decimals everywhere and keep 32-bit precision', () => {
  assert.deepEqual(run(`float t = 26.5; Serial.println(t); Serial.println("T=" + t); Serial.println(String(t));
    String s = t; Serial.println(s); Serial.println(-t); int n = t; Serial.println(n);
    float x = 0.1; Serial.println(x == 0.1);`),
  ['26.50', 'T=26.50', '26.50', '26.50', '-26.50', '26', '0'])
})

test('built-in functions return the types of the ESP32 core', () => {
  assert.deepEqual(print('abs(-5) / 2', 'abs(-2.5)', 'max(3, 2) / 2', 'constrain(7, 0, 5) / 2', 'min(1.5, 2)',
    'pow(2, 3)', 'sqrt(9)', 'round(-2.5)', 'int(3.9) / 2', 'float(7) / 2',
    'map(-1, 0, 3, 0, 2)', 'map(2.9, 0, 10, 0, 100)', 'map(4095, 0, 4095, 0, 180)', 'map(5, 1, 1, 7, 9)'),
  ['2', '2.50', '1', '2', '1.50', '8.00', '3.00', '-3.00', '1', '3.50', '0', '20', '180', '7'])
})
