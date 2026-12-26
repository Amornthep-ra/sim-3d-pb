import test from 'node:test'
import assert from 'node:assert/strict'
import { compile } from '../../arduino/compiler.js'
import { createInterpreter } from '../../arduino/interpreter.js'
import { SKETCH_PRESETS } from '../../arduino/presets.js'
import { BLOCK_TEMPLATES, compileBlocksToCode, EMPTY_SKETCH, initBlocksEditor } from '../../blocks-editor.js'

test('Code and Block Code examples produce matching device events', () => {
  assert.deepEqual(BLOCK_TEMPLATES.map(t => t.id), SKETCH_PRESETS.map(p => p.id))
  for (const preset of SKETCH_PRESETS) {
    const template = BLOCK_TEMPLATES.find(t => t.id === preset.id)
    function run(code) {
      let i = 0
      const sim = simulate(code, fn => {
        if (fn === 'analogRead') return i++ ? 2500 : 1200
        if (fn === 'digitalRead') return i++ % 2
        return 26
      })
      sim.step(16)
      return sim.events
    }
    assert.deepEqual(run(compileBlocksToCode(template)), run(preset.code), preset.id)
  }
})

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
    oledDraw(frame) { for (const { op, text } of frame) if (op === 'text') events.push(['oled', text]) },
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
  assert.deepEqual(SKETCH_PRESETS.map(p => p.id), ['climate', 'water', 'fan', 'farm-relay', 'lighting', 'home'])
  assert.deepEqual(BLOCK_TEMPLATES.map(t => t.id), SKETCH_PRESETS.map(p => p.id))
  assert.deepEqual(SKETCH_PRESETS.filter(p => p.name.includes('Smart Farm')).map(p => p.name), ['Smart Farm'])
  assert.ok(SKETCH_PRESETS.every(p => !p.name.includes('ผ่านรีเลย์')))
  for (const { name, code } of SKETCH_PRESETS) {
    await t.test(name, () => {
      const sim = simulate(code + '\r\n  ')
      sim.step(8)
      assert.ok(sim.output('oled').length > 0)
    })
  }
})

test('Smart Farm switches A2 at the A0 moisture threshold and reports pump status', () => {
  const readings = [1799, 1800]
  const sim = simulate(SKETCH_PRESETS.find(p => p.id === 'farm-relay').code, (fn, pin) => {
    assert.equal(fn, 'analogRead')
    assert.equal(pin, 'GPIO39')
    return readings.shift() ?? 1800
  })
  sim.step(8)
  assert.deepEqual(sim.events.filter(([type]) => type === 'write').slice(0, 2), [
    ['write', 'GPIO32', 1], ['write', 'GPIO32', 0],
  ])
  assert.deepEqual(sim.output('oled').slice(0, 4), ['Soil ADC: 1799', 'Pump ON', 'Soil ADC: 1800', 'Pump OFF'])
  assert.ok(sim.output('serial').includes('Soil ADC: 1799'))
})

test('climate (A5/GPIO33) and water (A2/GPIO32) examples display readings on Serial and OLED', () => {
  for (const [id, expectedPin, readings, serial, oled] of [
    ['climate', 'GPIO33', { dhtReadTemp: 29, dhtReadHumid: 71 }, 'Air C: 29.00, Humidity: 71.00%', ['Air: 29.00 C', 'Humidity: 71.00%']],
    ['water', 'GPIO32', { ds18b20Read: 26.5 }, 'Water C: 26.50', ['Water: 26.50 C']],
  ]) {
    const sim = simulate(SKETCH_PRESETS.find(p => p.id === id).code, (fn, pin) => {
      assert.equal(pin, expectedPin)
      assert.ok(Object.hasOwn(readings, fn))
      return readings[fn]
    })
    sim.step(5)
    assert.equal(sim.output('serial')[0], serial)
    assert.deepEqual(sim.output('oled').slice(0, oled.length), oled)
  }
})

test('SW1 sketch counts presses, not idle, holds or releases', () => {
  const levels = [1, 0, 0, 1, 0]
  let reads = 0
  const sim = simulate(`int count = 0;
int lastButton = HIGH;

void setup() {
  oled.clear();
  oled.println("SW1 & KNOB READY");
}

void loop() {
  int now = digitalRead(15);
  if (now == LOW && lastButton == HIGH) {
    count = count + 1;
  }
  lastButton = now;
  oled.clear();
  oled.println("SW1 Press: " + count);
  oled.println("Knob: " + knobRead());
  delay(50);
}`, (fn, pin) => {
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

test('Student starts empty and cannot apply a teacher example', () => {
  let dev = false
  const editor = initBlocksEditor({ container: {}, codeEl: new EventTarget(), isDevMode: () => dev })
  editor.applyTemplate('farm-relay')
  assert.equal(compileBlocksToCode(editor.serializeBlocks()), EMPTY_SKETCH)
  dev = true
  editor.applyTemplate('farm-relay')
  assert.match(compileBlocksToCode(editor.serializeBlocks()), /analogRead\(A0\)/)
})

test('cancel switching to blocks keeps handwritten code', () => {
  const codeEl = new EventTarget()
  const editor = initBlocksEditor({ container: {}, codeEl })
  codeEl.value = '// my sketch'
  codeEl.dispatchEvent(new Event('input'))
  globalThis.window = { confirm: () => false }
  try {
    editor.setMode('blocks')
    assert.equal(editor.getMode(), 'code')
    assert.equal(codeEl.value, '// my sketch')
  } finally {
    delete globalThis.window
  }
})

test('relay lessons drive RM01 on A2 from A0 in both editors, including fan hysteresis', () => {
  for (const [id, values, levels] of [
    ['fan', [30, 31, 29, 28, 27, 29], [0, 1, 1, 1, 0, 0]],
    ['farm-relay', [1799, 1800], [1, 0]],
    ['lighting', [1637, 1638], [1, 0]],
  ]) {
    const preset = SKETCH_PRESETS.find(p => p.id === id)
    assert.equal(preset.relay, true)
    for (const code of [preset.code, compileBlocksToCode(BLOCK_TEMPLATES.find(t => t.id === id))]) {
      let i = 0
      const sim = simulate(code, (fn, pin) => {
        assert.equal(pin, id === 'fan' ? 'GPIO33' : 'GPIO39')
        assert.equal(fn, id === 'fan' ? 'dhtReadTemp' : 'analogRead')
        return values[i++] ?? values.at(-1)
      })
      sim.step(16)
      assert.deepEqual(sim.events.filter(([type]) => type === 'write').slice(0, levels.length),
        levels.map(level => ['write', 'GPIO32', level]), id)
    }
  }
})

test('Smart Home uses independent temperature and light inputs with fan hysteresis', () => {
  const samples = [[33,800],[29,2000],[27,1637],[28,1638]]
  for (const code of [SKETCH_PRESETS.find(p=>p.id==='home').code,
    compileBlocksToCode(BLOCK_TEMPLATES.find(t=>t.id==='home'))]) {
    let i = 0
    const sim = simulate(code, (fn,pin) => {
      const row = samples[i] ?? samples.at(-1)
      if (fn === 'dhtReadTemp') {
        assert.equal(pin, 'GPIO33')
        return row[0]
      }
      assert.equal(pin,'GPIO34')
      i++
      return row[1]
    })
    sim.step(12)
    assert.deepEqual(sim.events.filter(([type])=>type==='write').slice(0,8),
      [[1,1],[1,0],[0,1],[0,0]].flatMap(([fan,led])=>[['write','GPIO32',fan],['write','GPIO25',led]]))
  }
})
