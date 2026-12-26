import test from 'node:test'
import assert from 'node:assert/strict'
import { compile } from '../../arduino/compiler.js'
import { createInterpreter } from '../../arduino/interpreter.js'
import { parsePlotterLine } from '../../arduino/extras.js'

function simulate(code, opts = {}) {
  const events = []
  let rx = opts.rx ?? ''
  let lineBuf = ''
  const record = type => (...args) => { events.push([type, ...args]) }
  const runtime = createInterpreter(compile(code), {
    read: opts.read ?? (() => 0),
    ultrasonicRead: opts.ultrasonicRead ?? (() => 0),
    mode: record('mode'),
    write: record('write'),
    pwmWrite: record('pwm'),
    servoAttach: record('attach'),
    servoWrite: record('servo'),
    nkpServo: record('nkpServo'),
    nkpMotor: record('nkpMotor'),
    nkpMotorStop: record('nkpMotorStop'),
    beep: record('beep'),
    printRaw(chunk) { lineBuf += chunk },
    print(chunk) {
      events.push(['serial', lineBuf + chunk])
      lineBuf = ''
    },
    oledPrint: record('oled'),
    oledDraw(frame) { for (const { op, text } of frame) if (op === 'text') events.push(['oled', text]) },
    oledClear: record('clear'),
    nkpInit: record('init'),
    ioWait: opts.ioWait ?? (() => true),
    serialRead(method, args) {
      if (method === 'available') return rx.length
      if (method === 'read') {
        if (!rx.length) return -1
        const c = rx.charCodeAt(0)
        rx = rx.slice(1)
        return c
      }
      if (method === 'readString' || method === 'readStringUntil') {
        if (!rx.length) return ''
        const delim = method === 'readStringUntil' && args.length ? String(args[0]) : '\n'
        const idx = rx.indexOf(delim)
        if (idx >= 0) {
          const out = rx.slice(0, idx)
          rx = rx.slice(idx + delim.length)
          return out
        }
        const out = rx
        rx = ''
        return out
      }
      if (method === 'parseInt' || method === 'parseFloat') {
        const m = rx.match(/-?\d+(?:\.\d+)?/)
        if (!m) { rx = ''; return 0 }
        rx = rx.slice(m.index + m[0].length)
        return method === 'parseInt' ? parseInt(m[0], 10) : parseFloat(m[0])
      }
      return 0
    },
    render() {},
  })
  function step(count = 1) {
    for (let i = 0; i < count; i++) {
      const delay = runtime.advance()
      if (delay === null) return null
    }
  }
  const output = type => events.filter(([k]) => k === type).map(e => e.slice(1))
  return { events, output, step }
}

test('for, do-while, break, continue, and compound assignments execute cleanly with block scoping', () => {
  const sim = simulate(`
    void setup() {
      int sum = 0;
      for (int i = 0; i < 10; i++) {
        if (i % 2 == 0) continue;
        if (i > 7) break;
        sum += i;
      }
      Serial.println(sum);

      int n = 0;
      do {
        n += 3;
      } while (n < 6);
      Serial.println(n);
    }
    void loop() {}
  `)
  sim.step(5)
  assert.deepEqual(sim.output('serial').flat(), ['16', '6'])
  // Loop init variable cannot escape for()
  assert.throws(() => compile('void setup(){ for(int i=0;i<2;i++){} Serial.println(i); } void loop(){}'), /บรรทัด/)
  // break/continue rejected outside loops
  assert.throws(() => compile('void setup(){ break; } void loop(){}'), /บรรทัด/)
})

test('user-defined void and value-returning functions with parameters work and validate arity', () => {
  const sim = simulate(`
    int addDouble(int a, int b) {
      int s = a + b;
      return s * 2;
    }
    void emit(int v) {
      Serial.println("R=" + v);
    }
    void setup() {
      emit(addDouble(3, 4));
    }
    void loop() {}
  `)
  sim.step(5)
  assert.deepEqual(sim.output('serial').flat(), ['R=14'])
  assert.throws(() => compile('int f(int a){ return a; } void setup(){ f(1, 2); } void loop(){}'), /บรรทัด/)
  assert.throws(() => compile('void setup(){ unknownFn(); } void loop(){}'), /บรรทัด/)
})

test('1D arrays, math builtins, and analogWrite PWM work', () => {
  const sim = simulate(`
    int vals[3] = {10, 20, 30};
    void setup() {
      vals[1] += 5;
      Serial.println(vals[0] + vals[1] + vals[2]);
      Serial.println(map(50, 0, 100, 0, 180));
      Serial.println(constrain(250, 0, 180));
      Serial.println(abs(-12));
      Serial.println(min(4, 9));
      Serial.println(max(4, 9));
      analogWrite(23, 128);
    }
    void loop() {}
  `)
  sim.step(5)
  assert.deepEqual(sim.output('serial').flat(), ['65', '90', '180', '12', '4', '9'])
  assert.deepEqual(sim.output('pwm'), [['GPIO23', 128]])
  // analogWrite still rejects input-only GPIO
  assert.throws(() => compile('void setup(){ analogWrite(A0, 128); } void loop(){}'), /อินพุตเท่านั้น/)
})

test('NKP_ONE commands (knob, analog, servo, motor, ao, beep) and ultrasonicRead work', () => {
  const sim = simulate(`
    #include <NKP_ONE.h>
    void setup() {
      NKP_ONE();
      beep(880, 100);
      servo(1, knob(180));
      motor(1, 80);
      ao();
      Serial.println("A0:" + analog(0));
      Serial.println("D:" + ultrasonicRead(23, 19));
    }
    void loop() {}
  `, {
    read(fn, pin) {
      if (fn === 'knobRead') return 4095
      if (fn === 'analogRead' && pin === 'GPIO39') return 1234
      return 0
    },
    ultrasonicRead(trig, echo) {
      assert.equal(trig, 'GPIO23')
      assert.equal(echo, 'GPIO19')
      return 18
    },
  })
  sim.step(5)
  assert.deepEqual(sim.output('beep'), [[880, 100]])
  assert.deepEqual(sim.output('nkpServo'), [[1, 180]])
  assert.deepEqual(sim.output('nkpMotor'), [[1, 80]])
  assert.deepEqual(sim.output('nkpMotorStop'), [[0]])
  assert.deepEqual(sim.output('serial').flat(), ['A0:1234', 'D:18'])
})

test('2-way Serial Monitor, String methods, and Serial.print line buffering work', () => {
  const sim = simulate(`
    void setup() {
      Serial.begin(115200);
      if (Serial.available() > 0) {
        String cmd = Serial.readStringUntil('\\n');
        cmd.trim();
        Serial.print("CMD=");
        Serial.println(cmd.toUpperCase());
        int n = Serial.parseInt();
        Serial.println("NUM=" + n);
      }
    }
    void loop() {}
  `, { rx: '  on \n42\n' })
  sim.step(5)
  assert.deepEqual(sim.output('serial').flat(), ['CMD=ON', 'NUM=42'])
})

test('parsePlotterLine parses labeled, Thai, and CSV lines', () => {
  assert.deepEqual(parsePlotterLine('A0:1420 Knob:2048'), { A0: 1420, Knob: 2048 })
  assert.deepEqual(parsePlotterLine('อุณหภูมิ: 27.5'), { 'อุณหภูมิ': 27.5 })
  assert.deepEqual(parsePlotterLine('100, 200, 300'), { CH1: 100, CH2: 200, CH3: 300 })
  assert.equal(parsePlotterLine('Relay ON (C <-> NO)'), null)
})

test('return inside setup/loop and shadowing inside for-body work without re-running setup', () => {
  const sim = simulate(`
    int runs = 0;
    void setup() {
      Serial.println("SETUP");
      return;
      Serial.println("NEVER");
    }
    void loop() {
      runs++;
      Serial.println("LOOP" + runs);
      for (int i = 0; i < 2; i++) {
        int i = 99;
        Serial.println(i);
      }
      if (runs < 2) return;
      Serial.println("DONE");
    }
  `)
  sim.step(6)
  const lines = sim.output('serial').flat()
  assert.equal(lines.filter(l => l === 'SETUP').length, 1)
  assert.ok(!lines.includes('NEVER'))
  assert.deepEqual(lines.slice(0, 8), ['SETUP', 'LOOP1', '99', '99', 'LOOP2', '99', '99', 'DONE'])
  // Global variable cannot collide with previously declared function
  assert.throws(() => compile('void foo(){} int foo = 1; void setup(){} void loop(){}'), /บรรทัด/)
})

test('Blockly jigsaw NKP_ONE & Smart Farm blocks compile and run end-to-end', async () => {
  const { buildTemplateWorkspaceState, compileBlocklyStateToCode } = await import('../../arduino/blockly-defs.js')
  const state = buildTemplateWorkspaceState({
    setup: [
      { type: 'nkp_init' },
      { type: 'nkp_pin_mode', fields: { PIN: 'A2', MODE: 'OUTPUT' } },
      { type: 'nkp_tone', inputs: { FREQ: { block: { type: 'nkp_number', fields: { NUM: 1000 } } }, DUR: { block: { type: 'nkp_number', fields: { NUM: 120 } } } } },
    ],
    loop: [
      { type: 'nkp_var_decl', fields: { TYPE: 'int', NAME: 's' }, inputs: { VALUE: { block: { type: 'nkp_front_sensor', inputs: { CH: { block: { type: 'nkp_number', fields: { NUM: 0 } } } } } } } },
      { type: 'nkp_servo', fields: { CH: '1' }, inputs: { ANGLE: { block: { type: 'nkp_number', fields: { NUM: 90 } } } } },
      { type: 'nkp_motor', fields: { CH: '1', DIR: '1' }, inputs: { SPEED: { block: { type: 'nkp_number', fields: { NUM: 60 } } } } },
      { type: 'sf_relay_module', fields: { PIN: 'A2', STATUS: 'HIGH' } },
      { type: 'oled_println', inputs: { TEXT: { block: { type: 'nkp_text_join', inputs: { A: { block: { type: 'nkp_text', fields: { TEXT: 'S=' } } }, B: { block: { type: 'nkp_var_get', fields: { NAME: 's' } } } } } } } },
      { type: 'nkp_delay', inputs: { MS: { block: { type: 'nkp_number', fields: { NUM: 500 } } } } },
    ],
  })
  const code = compileBlocklyStateToCode(state)
  const sim = simulate(code, { read: (fn, pin) => (fn === 'analogRead' && pin === 'GPIO39' ? 777 : 0) })
  sim.step(6)
  assert.deepEqual(sim.output('beep'), [[1000, 120]])
  assert.deepEqual(sim.output('nkpServo')[0], [1, 90])
  assert.deepEqual(sim.output('nkpMotor')[0], [1, 60])
  assert.deepEqual(sim.output('write')[0], ['GPIO32', 1])
  assert.ok(sim.output('oled').flat().includes('S=777'))
})

test('DHT_ESP32 library (#include "DHT.h", DHT class, methods, constants, and isnan) works', () => {
  const sim = simulate(`
    #include "DHT.h"
    #define DHTPIN 33
    #define DHTTYPE DHT11
    DHT DhtSensor1(DHTPIN, DHTTYPE);
    DHT DhtSensor2(32, AM2302);

    void setup() {
      Serial.begin(115200);
      DhtSensor1.begin();
      DhtSensor2.begin(55);
      float tC = DhtSensor1.readTemperature();
      float tF = DhtSensor1.readTemperature(true);
      float h = DhtSensor1.readHumidity();
      float t2 = DhtSensor2.readTemperature();
      float hiC = DhtSensor1.computeHeatIndex(tC, h, false);
      if (!isnan(tC) && DhtSensor1.read()) {
        Serial.println("T1=" + tC + ",F1=" + tF + ",H1=" + h);
        Serial.println("T2=" + t2 + ",C2F=" + DhtSensor1.convertCtoF(25) + ",F2C=" + DhtSensor1.convertFtoC(77));
        Serial.println("HI=" + hiC);
      }
    }
    void loop() {}
  `, {
    read(fn, pin) {
      if (fn === 'dhtReadTemp' && pin === 'GPIO33') return 30
      if (fn === 'dhtReadHumid' && pin === 'GPIO33') return 70
      if (fn === 'dhtReadTemp' && pin === 'GPIO32') return 24.5
      return 0
    },
  })
  sim.step(6)
  assert.deepEqual(sim.output('mode'), [['GPIO33', 'INPUT_PULLUP'], ['GPIO32', 'INPUT_PULLUP']])
  const lines = sim.output('serial').flat()
  assert.equal(lines[0], 'T1=30.00,F1=86.00,H1=70.00')
  assert.equal(lines[1], 'T2=24.50,C2F=77.00,F2C=25.00')
  assert.ok(lines[2].startsWith('HI=35.'))
  // Real ESP32 input-only pins (GPIO34/35/39 = A1/A3/A0) cannot drive DHT start pulse
  assert.throws(() => compile('#include "DHT.h"\nDHT d(A0, DHT11);\nvoid setup(){d.begin();}\nvoid loop(){}'), /อินพุตเท่านั้น/)
  assert.throws(() => compile('#include "DHT.h"\nDHT d(39, DHT11);\nvoid setup(){d.begin();}\nvoid loop(){}'), /อินพุตเท่านั้น/)
})

test('DHT_ESP32 Blockly blocks generate DHT.h code and execute end-to-end', async () => {
  const { buildTemplateWorkspaceState, compileBlocklyStateToCode } = await import('../../arduino/blockly-defs.js')
  const state = buildTemplateWorkspaceState({
    setup: [
      { type: 'DHT_ESP32_Setup', fields: { instance: 'DhtSensor1', dht_type: 'DHT22', pin: '32' } },
    ],
    loop: [
      { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 't' }, inputs: { VALUE: { block: { type: 'DHT_ESP32_readTemp', fields: { instance: 'DhtSensor1' } } } } },
      { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 'h' }, inputs: { VALUE: { block: { type: 'DHT_ESP32_readHumid', fields: { instance: 'DhtSensor1' } } } } },
      { type: 'serial_println', inputs: { TEXT: { block: { type: 'nkp_text_join', inputs: { A: { block: { type: 'nkp_var_get', fields: { NAME: 't' } } }, B: { block: { type: 'nkp_text_join', inputs: { A: { block: { type: 'nkp_text', fields: { TEXT: '/' } } }, B: { block: { type: 'nkp_var_get', fields: { NAME: 'h' } } } } } } } } } } },
      { type: 'nkp_delay', inputs: { MS: { block: { type: 'nkp_number', fields: { NUM: 1000 } } } } },
    ],
  })
  const code = compileBlocklyStateToCode(state)
  assert.match(code, /#include "DHT\.h"/)
  assert.match(code, /DHT DhtSensor1\(32, DHT22\);/)
  assert.match(code, /DhtSensor1\.begin\(\);/)
  assert.match(code, /DhtSensor1\.readTemperature\(\)/)
  assert.match(code, /DhtSensor1\.readHumidity\(\)/)

  const sim = simulate(code, {
    read(fn, pin) {
      assert.equal(pin, 'GPIO32')
      return fn === 'dhtReadTemp' ? 28.5 : 64.2
    },
  })
  sim.step(6)
  assert.deepEqual(sim.output('mode'), [['GPIO32', 'INPUT_PULLUP']])
  assert.equal(sim.output('serial').flat()[0], '28.50/64.20')
})

test('Smart_Farm-KBIDE compatibility blocks generate runnable NKP_ONE code', async () => {
  const { buildTemplateWorkspaceState, compileBlocklyStateToCode } = await import('../../arduino/blockly-defs.js')
  const state = buildTemplateWorkspaceState({
    setup: [
      { type: 'Relay_module', inputs: { pin: { block: { type: 'nkp_number', fields: { NUM: 32 } } }, status: { block: { type: 'nkp_number', fields: { NUM: 1 } } } } },
      { type: 'BH1750FVI_init' },
      { type: 'SHT31_Setup', fields: { instance: 'SHT31Sensor1' } },
      { type: 'ds18b20_init', fields: { pin: '32' } },
    ],
    loop: [
      { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 'lux' }, inputs: { VALUE: { block: { type: 'BH1750FVI_GetLightIntensity' } } } },
      { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 'temp' }, inputs: { VALUE: { block: { type: 'SHT31_readTemp', fields: { instance: 'SHT31Sensor1' } } } } },
      { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 'water' }, inputs: { VALUE: { block: { type: 'ds18b20_get_temperature', inputs: { device: { block: { type: 'nkp_number', fields: { NUM: 0 } } } } } } } },
      { type: 'Relay_module', inputs: { pin: { block: { type: 'nkp_number', fields: { NUM: 32 } } }, status: { block: { type: 'nkp_number', fields: { NUM: 0 } } } } },
    ],
  })
  const code = compileBlocklyStateToCode(state)
  assert.match(code, /pinMode\(32, OUTPUT\)/)
  assert.match(code, /BH1750FVI LightSensor\(BH1750FVI::k_DevModeContLowRes\);/)
  assert.match(code, /LightSensor\.begin\(\);/)
  assert.match(code, /float lux = LightSensor\.GetLightIntensity\(\);/)
  assert.match(code, /SHT31Sensor1\.begin\(0x44\);/)
  assert.match(code, /float temp = SHT31Sensor1\.readTemperature\(\);/)
  assert.match(code, /OneWire oneWire_DS18B20\(32\);\nDallasTemperature sensors_ds18b20\(&oneWire_DS18B20\);/)
  assert.match(code, /float water = sensors_ds18b20\.getTemperatureC\(0\);/)
  const reads = []
  const sim = simulate(code, {
    read(fn, pin) {
      reads.push(fn + ':' + pin)
      return ({ bh1750ReadLux: 700, sht31ReadTemp: 27.5, ds18b20Read: 24.25 })[fn] ?? 0
    },
  })
  sim.step(5)
  assert.deepEqual(reads.slice(0, 3), ['bh1750ReadLux:', 'sht31ReadTemp:', 'ds18b20Read:GPIO32'])
  assert.ok(sim.output('write').some(event => event[0] === 'GPIO32' && event[1] === 0))
})
