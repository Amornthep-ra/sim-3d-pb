import test from 'node:test'
import assert from 'node:assert/strict'
import { compile } from '../../arduino/compiler.js'
import { createInterpreter } from '../../arduino/interpreter.js'
import { checkPbide } from '../../arduino/pbide.js'
import { isPbideName } from '../../arduino/pbide-names.js'
import { inspectSketch } from '../../arduino/run-diagnostics.js'
import { SKETCH_PRESETS } from '../../arduino/presets.js'
import { buildTemplateWorkspaceState, compileBlocklyStateToCode, LEGACY_EMPTY_SKETCH } from '../../arduino/blockly-defs.js'
import { BLOCK_TEMPLATES, compileBlocksToCode, EMPTY_SKETCH, initBlocksEditor } from '../../blocks-editor.js'
import { nkpBoard, nkpV2Board } from '../../nkp-board.js'

const HEAD = '#include <Arduino.h>\n#include "NKP_ONE.h"\n'
const sketch = (loop, { globals = '', setup = '', head = HEAD } = {}) =>
  `${head}${globals}\nvoid setup() {\n  NKP_ONE();\n  ${setup}\n}\nvoid loop() {\n  ${loop}\n}\n`
const messages = code => checkPbide(compile(code)).map(issue => issue.message)
const block = (type, fields, inputs = {}) => ({
  type, fields, inputs: Object.fromEntries(Object.entries(inputs).map(([name, value]) => [name, { block: value }])),
})
const num = NUM => block('nkp_number', { NUM })
const text = TEXT => block('nkp_text', { TEXT })
const get = NAME => block('nkp_var_get', { NAME })

function run(code, { read = () => 0, steps = 6, ...hooks } = {}) {
  const events = []
  const record = type => (...args) => { events.push([type, ...args]) }
  const runtime = createInterpreter(compile(code), {
    read, ultrasonicRead: () => 45, mode: record('mode'), write: record('write'), pwmWrite: record('pwm'),
    nkpServo: record('servo'), nkpMotor: record('motor'), nkpMotorStop: record('stop'), beep: record('beep'),
    print: record('serial'), oledPrint: record('oled'), oledClear() {}, oledDraw: record('frame'),
    nkpInit: record('init'), ioWait: () => true, serialRead: () => 0, render() {}, ...hooks,
  })
  const delays = []
  for (let i = 0; i < steps; i++) delays.push(runtime.advance())
  return { events, delays, of: type => events.filter(([kind]) => kind === type).map(([, ...args]) => args) }
}

test('every bundled example is ready for PBIDE in both editors', () => {
  for (const code of [...SKETCH_PRESETS.map(p => p.code), ...BLOCK_TEMPLATES.map(t => compileBlocksToCode(t)), EMPTY_SKETCH]) {
    assert.match(code, /#include <Arduino\.h>\n#include "NKP_ONE\.h"\n/)
    assert.match(code, /void setup\(\) \{\n {2}NKP_ONE\(\);/)
    assert.deepEqual(messages(code), [])
  }
})

test('a sketch written for PBIDE runs in the simulator', () => {
  const { of, events } = run(sketch(`
  float water = probe.getTemperatureC(0);
  Serial.println(String("W ") + water + " L " + light.GetLightIntensity() + " H " + air.readHumidity());
  display.clear();
  display.setFont(ArialMT_Plain_16);
  display.drawString(0, 16, String(_Knob()));
  display.fillRect(1, 2, 3, 4);
  display.display();
  motor(1, 2, 40);
  fd(30);
  out(A4, HIGH);
  Serial.println(readDistance(23, 19));
  tone(12, 1000, 200);
  delay(100);`, {
    head: HEAD + '#include <OneWire.h>\n#include <DallasTemperature.h>\n#include <BH1750FVI.h>\n#include "Adafruit_SHT31.h"\n',
    globals: `OneWire bus(A2);
DallasTemperature probe(&bus);
BH1750FVI light(BH1750FVI::k_DevModeContLowRes);
Adafruit_SHT31 air = Adafruit_SHT31();
void show(int value);
void show(int value) { Serial.println(value); }`,
    setup: 'probe.begin(); light.begin(); air.begin(0x44); show(7);',
  }), {
    steps: 3,
    read: (fn, pin) => {
      if (fn === 'ds18b20Read') assert.equal(pin, 'GPIO32')
      return { ds18b20Read: 25.5, bh1750ReadLux: 700, sht31ReadHumid: 60, knobRead: 2048 }[fn]
    },
  })
  assert.equal(events[0][0], 'init')
  assert.deepEqual(of('serial').slice(0, 3), [['7'], ['W 25.50 L 700 H 60.00'], ['45']])
  assert.deepEqual(of('frame')[0][0], [
    { op: 'clear' },
    { op: 'text', x: 0, y: 16, text: '2048', font: 16, align: 0, color: 1 },
    { op: 'rect', x: 1, y: 2, w: 3, h: 4, fill: true, color: 1 },
  ])
  assert.deepEqual(of('motor').slice(0, 3), [[1, -40], [1, 30], [2, 30]])
  assert.deepEqual(of('write')[0], ['GPIO25', 1])
  assert.deepEqual(of('beep')[0], [1000, 200])
})

test('nothing reaches the OLED before display.display(), and wait() resets the font', () => {
  assert.deepEqual(run(sketch('display.drawString(0, 0, "x"); delay(10);')).of('frame'), [])
  const [[frame]] = run(sketch('', {
    setup: 'display.setFont(ArialMT_Plain_24); display.drawString(0, 0, "old"); wait(); display.drawString(0, 0, "new"); display.display();',
  })).of('frame')
  assert.deepEqual(frame.slice(1).map(op => [op.text, op.font]), [['new', 10]])
})

test('beep() blocks for its duration like the board; the old beep(freq, ms) does not', () => {
  assert.ok(run(sketch('beep(300); delay(5);')).delays.includes(300))
  const old = run('void setup() {} void loop() { beep(880, 300); delay(5); }')
  assert.ok(!old.delays.includes(300))
  assert.deepEqual(old.of('beep')[0], [880, 300])
})

test('a function in the sketch wins over a built-in command with the same name', () => {
  const { of } = run('void knob(int x) { Serial.println(x); }\nvoid setup() { knob(3); }\nvoid loop() {}')
  assert.deepEqual(of('serial'), [['3']])
})

test('OneWire rejects input-only pins like DHT', () => {
  assert.throws(() => compile(sketch('', { globals: '#include <OneWire.h>\nOneWire bus(A0);' })), /DS18B20 ใช้ขา GPIO39 ไม่ได้/)
})

// Each verdict was compared with PBIDE's own compiler (ESP32 core 3.3.2).
test('the PBIDE check accepts valid C++ and names the fix for code only this app runs', () => {
  const declared = { globals: 'int n = 1; long big = 2; float f = 1; String s = "a"; int list[2] = {1, 2};' }
  for (const loop of [
    'Serial.println(s + n + "b" + f);', 's = 5; s += n;', 'if (s == "b") { ao(); }', 'int x = s.toInt() + int(f) % 2;',
    'int m = min(n, 5) + max(int(f), n) + constrain(f, 0, 100);', 'display.drawString(0, 0, String(n));',
    'int index = 1; motor(1, index);', 'Serial.println(list[0]);', 'if (digitalRead(15) == LOW) { beep(); }',
    'int v = in(A5); out(A4, v);', 's.trim(); s.toUpperCase();',
  ]) assert.deepEqual(messages(sketch(loop, declared)), [], loop)

  for (const [loop, expected] of [
    ['Serial.println("a" + n);', /String/], ['String t = n;', /String\(/], ['display.drawString(0, 0, n);', /String\(/],
    ['if (s == 5) { ao(); }', /String\(/], ['int x = s;', /toInt/], ['int x = f % 2;', /int\(/], ['int x = min(n, f);', /ชนิดเดียวกัน/],
    ['int x = max(big, 5);', /ชนิดเดียวกัน/], ['String t = s.trim();', /บรรทัดแยก/],
    ['oled.println("a");', /display\.drawString/], ['IO15();', /wait\(\)/], ['int k = knob(100);', /_Knob\(\)/],
    ['int k = ultrasonicRead(23, 19);', /readDistance/], ['float t = dhtReadTemp(A5);', /readTemperature/],
    ['beep(880, 100);', /tone\(12/], ['motor_stop(1);', /motor\(ช่อง, 0\)/], ['ao(1);', /motor\(ช่อง, 0\)/],
    ['digitalWrite(M1, HIGH);', /motor\(1, 100\)/], ['int v = digitalRead(A5);', /pinMode\(33, INPUT\)/],
    ['later();', /ย้ายฟังก์ชัน later/],
  ]) {
    const found = messages(sketch(loop, declared) + 'void later() { ao(); }\n')
    assert.equal(found.length, 1, loop + ' → ' + found)
    assert.match(found[0], expected, loop)
  }
})

test('the PBIDE check covers headers, NKP_ONE() and taken names', () => {
  const plain = 'void setup() {\n  pinMode(A4, OUTPUT);\n}\nvoid loop() {}\n'
  assert.match(messages(plain)[0], /#include <Arduino\.h>/)
  assert.deepEqual(messages('#include <Arduino.h>\n' + plain), [])
  assert.match(messages(HEAD + 'void setup() {}\nvoid loop() { motor(1, 50); }')[0], /NKP_ONE\(\);/)
  assert.match(messages(sketch('', { head: HEAD + '#include <Servo.h>\n' }))[0], /Servo\.h/)
  assert.match(messages(sketch('', { globals: 'DHT d(33, DHT11);' }))[0], /DHT\.h/)
  assert.match(messages(sketch('', { globals: '#include "DHT.h"\nDHT d(33, AM2302);' }))[0], /DHT22/)
  assert.match(messages(sketch('', { globals: 'int index = 0;' }))[0], /index/)
  assert.deepEqual([isPbideName('output'), isPbideName('read'), isPbideName('read', 'function'), isPbideName('wait', 'function'),
    isPbideName('B101'), isPbideName('uint8_t'), isPbideName('temp'), isPbideName('fanOn')],
  [true, true, false, true, true, true, false, false])
  const issues = checkPbide(compile(sketch('oled.clear();\n  IO15();')))
  assert.deepEqual(issues.map(issue => issue.line), [9, 10])
})

test('PBIDE advice never blocks a run and does not apply to NKP_V2', () => {
  const old = 'void setup() {}\nvoid loop() { oled.println("a"); delay(100); }'
  const inspected = inspectSketch(old)
  assert.equal(inspected.error, null)
  assert.ok(inspected.pbide.length > 0)
  assert.deepEqual(inspectSketch(old, nkpV2Board).pbide, [])
  assert.deepEqual(inspectSketch('int x = ;').pbide, [])
  assert.equal(inspectSketch(EMPTY_SKETCH).circuitOnlyMode, true)
  assert.equal(inspectSketch(EMPTY_SKETCH.replace('NKP_ONE();', 'NKP_ONE(); beep();')).circuitOnlyMode, false)
})

test('Block Code converts values the way C++ needs', () => {
  const code = compileBlocklyStateToCode(buildTemplateWorkspaceState({
    globals: [block('nkp_global_var', { TYPE: 'String', NAME: 'msg' }, { VALUE: num(5) }), block('nkp_global_var', { TYPE: 'int', NAME: 'index' }, { VALUE: num(1) })],
    loop: [
      block('nkp_var_set', { NAME: 'index' }, { VALUE: get('msg') }),
      block('nkp_var_decl', { TYPE: 'float', NAME: 'f' }, { VALUE: block('nkp_math_op', { OP: '%' }, { A: num(5.5), B: num(2) }) }),
      block('serial_println', {}, { TEXT: block('nkp_text_join', {}, { A: get('index'), B: block('nkp_text_join', {}, { A: text('/'), B: get('f') }) }) }),
      block('nkp_digital_write', { PIN: 'M1', VAL: 'HIGH' }),
    ],
  }))
  assert.match(code, /String msg = String\(5\);\nint index_ = 1;/)
  assert.match(code, /index_ = msg\.toInt\(\);/)
  assert.match(code, /float f = int\(5\.5\) % 2;/)
  assert.match(code, /Serial\.println\(String\(index_\) \+ "\/" \+ f\);/)
  assert.match(code, /motor\(1, 100\);/)
  assert.deepEqual(messages(code), [])
})

test('Block Code lays OLED text out in rows and shows it once per pause', () => {
  const line = value => block('oled_println', {}, { TEXT: text(value) })
  const code = compileBlocklyStateToCode(buildTemplateWorkspaceState({
    setup: [line('title')],
    loop: [line('a'), block('nkp_delay', {}, { MS: num(10) }), block('oled_clear', {}), line('b'), line('c')],
  }))
  assert.match(code, /drawString\(0, 0, "title"\);\n {2}display\.display\(\);\n\}/)
  // loop() repeats, so its first row is wiped before it is drawn again.
  assert.match(code, /display\.fillRect\(0, 16, 128, 19\);\n {2}display\.setColor\(WHITE\);\n {2}display\.drawString\(0, 16, "a"\);\n {2}display\.display\(\);\n {2}delay\(10\);/)
  assert.match(code, /display\.clear\(\);\n {2}display\.drawString\(0, 0, "b"\);\n {2}display\.drawString\(0, 16, "c"\);\n {2}display\.display\(\);\n\}/)
})

test('NKP_V2 keeps the commands of this app', () => {
  const template = BLOCK_TEMPLATES.find(t => t.id === 'climate')
  const code = compileBlocksToCode(template, { legacy: true })
  assert.match(code, /oled\.println\(\("Air: " \+ temp\) \+ " C"\);/)
  assert.doesNotMatch(code, /NKP_ONE\.h|display\./)
  assert.equal(compileBlocksToCode(null, { legacy: true }), LEGACY_EMPTY_SKETCH)
})

test('projects saved with the old Block Code get PBIDE code; hand-written sketches stay untouched', () => {
  const { blockly } = BLOCK_TEMPLATES.find(t => t.id === 'home')
  function restore(value, board) {
    const codeEl = Object.assign(new EventTarget(), { value })
    const editor = initBlocksEditor({ container: {}, codeEl, getBoard: () => board })
    editor.restoreBlocks({ mode: 'code', blockly })
    return codeEl.value
  }
  const legacy = compileBlocklyStateToCode(blockly, { legacy: true })
  assert.equal(restore(legacy, nkpBoard), compileBlocklyStateToCode(blockly))
  assert.equal(restore(legacy, nkpV2Board), legacy)
  assert.equal(restore(legacy + '// mine', nkpBoard), legacy + '// mine')
})
