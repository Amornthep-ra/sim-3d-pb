import * as Blockly from 'blockly'
import { compileLegacySketch, LEGACY_EMPTY_SKETCH } from './legacy-blocks.js'
import { isPbideName } from './pbide-names.js'

// Ready to paste into PBIDE, whose Code mode adds nothing to the sketch.
export const EMPTY_SKETCH = `#include <Arduino.h>
#include "NKP_ONE.h"

void setup() {
  NKP_ONE();

}

void loop() {

}`
export { LEGACY_EMPTY_SKETCH }

const ANALOG_PINS = [
  ['A0 (39)', 'A0'], ['A1 (34)', 'A1'], ['A2 (32)', 'A2'], ['A3 (35)', 'A3'],
  ['A4 (25)', 'A4'], ['A5 (33)', 'A5'], ['A6 (27)', 'A6'], ['A7 (26)', 'A7'], ['A8 (13)', 'A8'],
]

const ALL_PINS = [
  ['M1', 'M1'], ['M2', 'M2'],
  ['GPIO23 (SERVO1)', '23'], ['GPIO19 (SERVO2)', '19'],
  ['GPIO18 (SERVO3)', '18'], ['GPIO5 (SERVO4)', '5'],
  ['A2 (GPIO32)', 'A2'], ['A4 (GPIO25)', 'A4'], ['A5 (GPIO33)', 'A5'],
  ['A6 (GPIO27)', 'A6'], ['A7 (GPIO26)', 'A7'], ['A8 (GPIO13)', 'A8'],
  ['A0 (GPIO39)', 'A0'], ['A1 (GPIO34)', 'A1'], ['A3 (GPIO35)', 'A3'],
  ['SW1 (GPIO15)', '15'], ['Knob (GPIO36)', '36'],
]

const OUTPUT_PINS = [
  ['M1', 'M1'], ['M2', 'M2'],
  ['A2 (GPIO32)', 'A2'], ['A4 (GPIO25)', 'A4'], ['A5 (GPIO33)', 'A5'],
  ['A6 (GPIO27)', 'A6'], ['A7 (GPIO26)', 'A7'], ['A8 (GPIO13)', 'A8'],
  ['GPIO23 (SERVO1)', '23'], ['GPIO19 (SERVO2)', '19'],
  ['GPIO18 (SERVO3)', '18'], ['GPIO5 (SERVO4)', '5'],
]

const ULTRASONIC_PINS = [
  ['GPIO23 (SERVO1)', '23'], ['GPIO19 (SERVO2)', '19'],
  ['GPIO18 (SERVO3)', '18'], ['GPIO5 (SERVO4)', '5'],
  ['A2 (32)', '32'], ['A4 (25)', '25'], ['A5 (33)', '33'],
  ['A6 (27)', '27'], ['A7 (26)', '26'], ['A8 (13)', '13'],
]

const DHT_PINS = [
  ['33 (A5)', '33'], ['32 (A2)', '32'], ['25 (A4)', '25'],
  ['27 (A6)', '27'], ['26 (A7)', '26'], ['13 (A8)', '13'],
  ['23 (SERVO1)', '23'], ['19 (SERVO2)', '19'],
  ['18 (SERVO3)', '18'], ['5 (SERVO4)', '5'],
]

// GPIO34/35/39 are input-only: a real DS18B20 or DHT cannot answer there. Older circuits may still use them.
const ONE_WIRE_PINS = [
  ['A2 (32)', 'A2'], ['A4 (25)', 'A4'], ['A5 (33)', 'A5'], ['A6 (27)', 'A6'], ['A7 (26)', 'A7'], ['A8 (13)', 'A8'],
  ['A0 (39) จำลองเท่านั้น', 'A0'], ['A1 (34) จำลองเท่านั้น', 'A1'], ['A3 (35) จำลองเท่านั้น', 'A3'],
]
const isInputOnlyPin = pin => /^(A0|A1|A3)$/.test(pin)

const DIGITAL_READ_PINS = [
  ...ALL_PINS.filter(([, pin]) => !/^M/.test(pin)),
  ['M1 จำลองเท่านั้น', 'M1'], ['M2 จำลองเท่านั้น', 'M2'],
]

const DHT_TYPES = [
  ['DHT11', 'DHT11'],
  ['DHT22', 'DHT22'],
  ['AM2302', 'AM2302'],
  ['RHT03', 'RHT03'],
]

// Smart Farm-KBIDE exposes these blocks with numeric GPIO fields.  Keep the
// choices constrained to pins that actually exist on NKP_ONE.
const SMART_FARM_GPIO_PINS = [
  ['GPIO32 (A2)', '32'], ['GPIO33 (A5)', '33'], ['GPIO27 (A6)', '27'],
  ['GPIO26 (A7)', '26'], ['GPIO25 (A4)', '25'], ['GPIO23 (SERVO1)', '23'],
  ['GPIO19 (SERVO2)', '19'], ['GPIO18 (SERVO3)', '18'], ['GPIO5 (SERVO4)', '5'],
  ['GPIO15 (SW1)', '15'], ['GPIO13 (A8)', '13'],
]
const SMART_FARM_ANALOG_PINS = [
  ...SMART_FARM_GPIO_PINS, ['GPIO39 (A0)', '39'], ['GPIO34 (A1)', '34'], ['GPIO35 (A3)', '35'],
]

// Colors tuned to match the PuppyBot / NKP_ONE dark Blockly reference palette
export const CATEGORY_COLORS = {
  nkp: '#d97706',
  sensor: '#ea580c',
  smartfarm: '#10b981',
  display: '#c26d18',
  motor: '#059669',
  gpio: '#0891b2',
  time: '#6366f1',
  music: '#9333ea',
  variables: '#2563eb',
  math: '#db2777',
  logic: '#dc2626',
  loops: '#ca8a04',
}

let registered = false

export const ORDER_ATOMIC = 0
export const ORDER_UNARY = 1
export const ORDER_MULT = 2
export const ORDER_ADD = 3
export const ORDER_RELATIONAL = 4
export const ORDER_EQUALITY = 5
export const ORDER_AND = 6
export const ORDER_OR = 7
export const ORDER_NONE = 99

export const arduinoGenerator = new Blockly.CodeGenerator('Arduino')
arduinoGenerator.INDENT = '  '

// Chain next statements automatically when blockToCode runs on a statement stack.
arduinoGenerator.scrub_ = function (block, code, thisOnly) {
  const nextBlock = block.nextConnection && block.nextConnection.targetBlock()
  if (nextBlock && !thisOnly) {
    return code + arduinoGenerator.blockToCode(nextBlock)
  }
  return code
}

function sanitizeVarName(raw, fallback = 'x') {
  const clean = String(raw || '').trim().replace(/[^A-Za-z0-9_]/g, '')
  if (!clean || /^\d/.test(clean)) return fallback
  return !sketch?.legacy && isPbideName(clean) ? clean + '_' : clean
}

// What one compileWorkspaceToCode() run has collected so far.
let sketch = null

function newSketch(blocks) {
  const varTypes = new Map()
  for (const block of blocks) {
    if (block.type === 'nkp_global_var' || block.type === 'nkp_var_decl') {
      varTypes.set(block.getFieldValue('NAME'), block.getFieldValue('TYPE'))
    }
  }
  return {
    varTypes,
    includes: new Set(['#include <Arduino.h>', '#include "NKP_ONE.h"']),
    objects: new Map(), // name → { code, begin }; begin is run in setup unless a block already does it
    outputPins: new Set(),
    inputPins: new Set(),
    modePins: new Set(blocks.filter(b => b.type === 'nkp_pin_mode').map(b => pinNumber(b.getFieldValue('PIN')))),
    drawsText: blocks.some(b => b.type === 'oled_println'),
    inSetup: true,
    oled: { row: 0, used: new Set(), pending: false },
  }
}

const pinNumber = pin => ({ A0: '39', A1: '34', A2: '32', A3: '35', A4: '25', A5: '33', A6: '27', A7: '26', A8: '13' })[pin] ?? String(pin)

function addObject(name, headers, code, begin) {
  for (const header of headers) sketch.includes.add('#include ' + header)
  sketch.objects.set(name, { code, begin })
  return name
}

function dhtObject(name, pin, type, begin = '') {
  // DHT.h has no AM2302 or RHT03; both are DHT22 sensors.
  return addObject(name, ['"DHT.h"'], `DHT ${name}(${pin}, ${/^(AM2302|RHT03)$/.test(type) ? 'DHT22' : type});`, begin)
}

function ds18b20Object(bus, name, pin, begin = '') {
  return addObject(name, ['<OneWire.h>', '<DallasTemperature.h>'], `OneWire ${bus}(${pin});\nDallasTemperature ${name}(&${bus});`, begin)
}

function lightObject(begin = '') {
  return addObject('LightSensor', ['<BH1750FVI.h>'], 'BH1750FVI LightSensor(BH1750FVI::k_DevModeContLowRes);', begin)
}

function sht31Object(name, begin = '') {
  return addObject(name, ['"Adafruit_SHT31.h"'], `Adafruit_SHT31 ${name} = Adafruit_SHT31();`, begin)
}

// M1/M2 are motor driver outputs, which only motor() can reach.
function writePin(pin, level) {
  return /^M[12]$/.test(pin) ? `motor(${pin[1]}, ${level === 'HIGH' ? 100 : 0});\n` : `digitalWrite(${pin}, ${level});\n`
}

// ── OLED text rows ──
// "display text" has no position, so each one takes the next of four 16-pixel rows after "clear display".
const TEXT_FONT = 'display.setFont(ArialMT_Plain_16);\n'
const ALL_ROWS = [0, 1, 2, 3]

// One display.display() is enough for everything drawn since the last pause.
function flushOled() {
  if (!sketch?.oled.pending) return ''
  sketch.oled.pending = false
  return 'display.display();\n'
}

// Code that may run instead of, or in addition to, what follows it.
function oledBranch(generate) {
  const before = sketch.oled
  sketch.oled = { ...before, used: new Set(before.used) }
  const code = generate()
  const after = sketch.oled
  sketch.oled = before
  return [code, after]
}

function mergeOled(...paths) {
  sketch.oled = {
    row: Math.max(...paths.map(p => p.row)),
    used: new Set(paths.flatMap(p => [...p.used])),
    pending: paths.some(p => p.pending),
  }
}

// A repeated body draws over its own rows, so they count as used from the start.
function loopBody(block) {
  if (sketch.legacy) return arduinoGenerator.statementToCode(block, 'DO')
  sketch.oled.used = new Set(ALL_ROWS)
  const [code, after] = oledBranch(() => {
    const body = arduinoGenerator.statementToCode(block, 'DO')
    return body + (flushOled() && '  display.display();\n')
  })
  mergeOled(sketch.oled, { ...after, used: new Set(ALL_ROWS) })
  return code
}

// ── C++ types ──
// The simulator joins and converts freely; C++ needs String(...) around the first value.
const FLOAT_BLOCKS = new Set(['DHT_ESP32_readTemp', 'DHT_ESP32_readHumid', 'sf_dht_temp', 'sf_dht_humid', 'sf_ds18_temp',
  'ds18b20_get_temperature', 'ds18b20_get_temperature_f', 'SHT31_readTemp', 'SHT31_readHumid'])

function valueType(block) {
  if (!block) return null
  if (block.type === 'nkp_text') return 'text'
  if (block.type === 'nkp_text_join' || block.type === 'serial_read_string') return 'String'
  if (block.type === 'nkp_var_get') return sketch.varTypes.get(block.getFieldValue('NAME')) ?? null
  if (block.type === 'nkp_number') return Number.isInteger(Number(block.getFieldValue('NUM'))) ? 'int' : 'float'
  if (FLOAT_BLOCKS.has(block.type)) return 'float'
  if (block.type === 'nkp_math_op' && block.getFieldValue('OP') === '%') return 'int'
  if (block.type === 'nkp_math_op' || block.type === 'nkp_constrain') {
    return ['A', 'B', 'VAL', 'LO', 'HI'].some(name => valueType(block.getInput(name) && block.getInputTargetBlock(name)) === 'float') ? 'float' : 'int'
  }
  return 'int'
}

const isTextType = type => type === 'text' || type === 'String'

// Code for an input that has to be a String, or text C++ turns into one by itself.
function textValue(block, input) {
  const code = arduinoGenerator.valueToCode(block, input, ORDER_NONE) || '""'
  const type = valueType(block.getInputTargetBlock(input))
  return sketch.legacy || !type && code === '""' || isTextType(type) ? code : `String(${code})`
}

// Code for an input that has to be a number.
function numberValue(block, input, order, convert = 'toFloat') {
  const type = valueType(block.getInputTargetBlock(input))
  if (sketch.legacy || !isTextType(type)) return arduinoGenerator.valueToCode(block, input, order)
  const code = arduinoGenerator.valueToCode(block, input, ORDER_ATOMIC)
  return `${type === 'text' ? `String(${code})` : code}.${convert}()`
}

function typedValue(block, type) {
  if (type === 'String') return textValue(block, 'VALUE')
  return numberValue(block, 'VALUE', ORDER_NONE, type === 'float' ? 'toFloat' : 'toInt') || '0'
}

function quoteString(raw) {
  return JSON.stringify(String(raw ?? ''))
}

function numVal(block, input, fallback = '0') {
  return numberValue(block, input, ORDER_NONE) || fallback
}

function strVal(block, input, fallback = '""') {
  return arduinoGenerator.valueToCode(block, input, ORDER_NONE) || fallback
}

function condVal(block, input, fallback = 'true') {
  return arduinoGenerator.valueToCode(block, input, ORDER_NONE) || fallback
}

export function registerNkpBlocks() {
  if (registered) return
  registered = true

  // ── 1. NKP_ONE Core (Setup / Loop / Init / Wait SW1) ──
  Blockly.Blocks['nkp_setup'] = {
    init() {
      this.appendDummyInput().appendField('Setup')
      this.appendStatementInput('DO').setCheck(null)
      this.setColour(CATEGORY_COLORS.nkp)
      this.setTooltip('คำสั่งที่ทำงานครั้งเดียวตอนเริ่มเปิดเครื่อง (void setup)')
      this.setDeletable(false)
    },
  }
  arduinoGenerator.forBlock['nkp_setup'] = block => arduinoGenerator.statementToCode(block, 'DO')

  Blockly.Blocks['nkp_loop'] = {
    init() {
      this.appendDummyInput().appendField('Loop')
      this.appendStatementInput('DO').setCheck(null)
      this.setColour(CATEGORY_COLORS.nkp)
      this.setTooltip('คำสั่งที่ทำงานวนซ้ำตลอดเวลา (void loop)')
      this.setDeletable(false)
    },
  }
  arduinoGenerator.forBlock['nkp_loop'] = block => arduinoGenerator.statementToCode(block, 'DO')

  Blockly.Blocks['nkp_init'] = {
    init() {
      this.appendDummyInput().appendField('NKP_ONE เริ่มต้นบอร์ด')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.nkp)
      this.setTooltip('เริ่มต้นบอร์ด NKP_ONE และจอ OLED')
    },
  }
  arduinoGenerator.forBlock['nkp_init'] = () => sketch.inSetup ? '' : 'NKP_ONE();\n' + (sketch.drawsText ? TEXT_FONT : '') // setup() always starts with it

  Blockly.Blocks['nkp_wait_sw1'] = {
    init() {
      this.appendDummyInput().appendField('รอจนกว่ากดปุ่ม SW1 (IO15)')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.nkp)
      this.setTooltip('หยุดรอจนกว่าผู้ใช้กดปุ่มแดง SW1 บนบอร์ด')
    },
  }
  arduinoGenerator.forBlock['nkp_wait_sw1'] = () => {
    const code = flushOled() + 'wait();\n' + (sketch.drawsText ? TEXT_FONT : '')
    sketch.oled = { row: 0, used: new Set(), pending: false } // wait() clears the screen.
    return code
  }

  // ── 2. Sensor (from NKP_ONE.zip) ──
  Blockly.Blocks['nkp_front_sensor'] = {
    init() {
      this.appendValueInput('CH').setCheck('Number').appendField('Front sensor (ADC)')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.sensor)
      this.setTooltip('อ่านค่า Analog ช่อง A0–A8 ของบอร์ด NKP_ONE (0–4095)')
    },
  }
  arduinoGenerator.forBlock['nkp_front_sensor'] = block => [`analog(${numVal(block, 'CH', '0')})`, ORDER_ATOMIC]

  Blockly.Blocks['nkp_sw1_digital'] = {
    init() {
      this.appendDummyInput().appendField('SW1 digitalRead(15)')
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.sensor)
      this.setTooltip('อ่านค่าปุ่ม SW1 (LOW=กด, HIGH=ปล่อย)')
    },
  }
  arduinoGenerator.forBlock['nkp_sw1_digital'] = () => ['digitalRead(15)', ORDER_ATOMIC]

  Blockly.Blocks['nkp_sw1_status'] = {
    init() {
      this.appendDummyInput().appendField('SW1 Status (1=กด)')
      this.setOutput(true, ['Number', 'Boolean'])
      this.setColour(CATEGORY_COLORS.sensor)
      this.setTooltip('คืนค่า 1 เมื่อปุ่ม SW1 ถูกกด และ 0 เมื่อปล่อย')
    },
  }
  arduinoGenerator.forBlock['nkp_sw1_status'] = () => ['digitalRead(15) == LOW', ORDER_EQUALITY]

  Blockly.Blocks['nkp_knob_read'] = {
    init() {
      this.appendDummyInput().appendField('Read Knob (0–4095)')
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.sensor)
      this.setTooltip('อ่านค่าลูกบิด VR บนบอร์ด NKP_ONE (0–4095)')
    },
  }
  arduinoGenerator.forBlock['nkp_knob_read'] = () => ['_Knob()', ORDER_ATOMIC]

  Blockly.Blocks['nkp_knob_scale'] = {
    init() {
      this.appendValueInput('MAX').setCheck('Number').appendField('Read Knob (0 ถึง')
      this.appendDummyInput().appendField(')')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.sensor)
      this.setTooltip('อ่านค่า Knob แปลงสเกล 0 ถึงค่าสูงสุด เช่น 100 หรือ 180')
    },
  }
  arduinoGenerator.forBlock['nkp_knob_scale'] = block => [`map(_Knob(), 0, 4095, 0, ${numVal(block, 'MAX', '100')})`, ORDER_ATOMIC]

  Blockly.Blocks['nkp_ultrasonic_read'] = {
    init() {
      this.appendDummyInput()
        .appendField('Ultrasonic (cm) Trig:')
        .appendField(new Blockly.FieldDropdown(ULTRASONIC_PINS), 'TRIG')
        .appendField('Echo:')
        .appendField(new Blockly.FieldDropdown(ULTRASONIC_PINS), 'ECHO')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.sensor)
      this.setTooltip('อ่านระยะทางจากเซนเซอร์ Ultrasonic HC-SR04 (cm)')
    },
  }
  arduinoGenerator.forBlock['nkp_ultrasonic_read'] = block => [
    `readDistance(${block.getFieldValue('TRIG')}, ${block.getFieldValue('ECHO')})`,
    ORDER_ATOMIC,
  ]

  // ── 3. Smart Farm (from Smart_Farm.zip) ──
  Blockly.Blocks['sf_soil_read'] = {
    init() {
      this.appendDummyInput()
        .appendField('Read Soil (Analog) pin:')
        .appendField(new Blockly.FieldDropdown(ANALOG_PINS), 'PIN')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('อ่านค่าความชื้นดิน Soil01 (0–4095)')
    },
  }
  arduinoGenerator.forBlock['sf_soil_read'] = block => [`analogRead(${block.getFieldValue('PIN')})`, ORDER_ATOMIC]

  Blockly.Blocks['sf_ldr_read'] = {
    init() {
      this.appendDummyInput()
        .appendField('Light LDR (Analog) pin:')
        .appendField(new Blockly.FieldDropdown(ANALOG_PINS), 'PIN')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('อ่านค่าความเข้มแสง LDR01 (0–4095)')
    },
  }
  arduinoGenerator.forBlock['sf_ldr_read'] = block => [`analogRead(${block.getFieldValue('PIN')})`, ORDER_ATOMIC]

  // ── 3b. DHT_ESP32 Library (from PrinceBot-Ratthanin/DHT_ESP32) ──
  Blockly.Blocks['DHT_ESP32_Setup'] = {
    init() {
      this.appendDummyInput()
        .appendField(new Blockly.FieldTextInput('DhtSensor1'), 'instance')
        .appendField('Setup')
        .appendField(new Blockly.FieldDropdown(DHT_TYPES), 'dht_type')
        .appendField('pin')
        .appendField(new Blockly.FieldDropdown(DHT_PINS), 'pin')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('ตั้งค่าเซนเซอร์ DHT11 / DHT22 ด้วยไลบรารี DHT_ESP32 (#include "DHT.h")')
    },
  }
  arduinoGenerator.forBlock['DHT_ESP32_Setup'] = block => {
    const inst = sanitizeVarName(block.getFieldValue('instance'), 'DhtSensor1')
    const dhtType = block.getFieldValue('dht_type') || 'DHT11'
    const pin = block.getFieldValue('pin') || '33'
    dhtObject(inst, pin, dhtType)
    return `${inst}.begin();\n`
  }

  Blockly.Blocks['DHT_ESP32_readTemp'] = {
    init() {
      this.appendDummyInput()
        .appendField(new Blockly.FieldTextInput('DhtSensor1'), 'instance')
        .appendField('read temperature °C')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('อ่านอุณหภูมิ (°C) จาก DHT_ESP32 (.readTemperature())')
    },
  }
  arduinoGenerator.forBlock['DHT_ESP32_readTemp'] = block => {
    const inst = sanitizeVarName(block.getFieldValue('instance'), 'DhtSensor1')
    return [`${inst}.readTemperature()`, ORDER_ATOMIC]
  }

  Blockly.Blocks['DHT_ESP32_readHumid'] = {
    init() {
      this.appendDummyInput()
        .appendField(new Blockly.FieldTextInput('DhtSensor1'), 'instance')
        .appendField('read humidity %')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('อ่านความชื้นสัมพัทธ์ (%) จาก DHT_ESP32 (.readHumidity())')
    },
  }
  arduinoGenerator.forBlock['DHT_ESP32_readHumid'] = block => {
    const inst = sanitizeVarName(block.getFieldValue('instance'), 'DhtSensor1')
    return [`${inst}.readHumidity()`, ORDER_ATOMIC]
  }

  Blockly.Blocks['sf_dht_temp'] = {
    init() {
      this.appendDummyInput()
        .appendField('DHT read temp (°C) pin:')
        .appendField(new Blockly.FieldDropdown(ONE_WIRE_PINS), 'PIN')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('อ่านอุณหภูมิ (°C) จาก DHT11/DHT22')
    },
  }
  const dhtPinRead = (method, legacy) => block => {
    const pin = block.getFieldValue('PIN')
    if (isInputOnlyPin(pin)) return [`${legacy}(${pin})`, ORDER_ATOMIC]
    const name = 'dht_' + pin
    return [`${dhtObject(name, pin, 'DHT11', name + '.begin();')}.${method}()`, ORDER_ATOMIC]
  }
  arduinoGenerator.forBlock['sf_dht_temp'] = dhtPinRead('readTemperature', 'dhtReadTemp')

  Blockly.Blocks['sf_dht_humid'] = {
    init() {
      this.appendDummyInput()
        .appendField('DHT read humid (%) pin:')
        .appendField(new Blockly.FieldDropdown(ONE_WIRE_PINS), 'PIN')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('อ่านความชื้นสัมพัทธ์ (%) จาก DHT11/DHT22')
    },
  }
  arduinoGenerator.forBlock['sf_dht_humid'] = dhtPinRead('readHumidity', 'dhtReadHumid')

  Blockly.Blocks['sf_ds18_temp'] = {
    init() {
      this.appendDummyInput()
        .appendField('DS18B20 water temp (°C) pin:')
        .appendField(new Blockly.FieldDropdown(ONE_WIRE_PINS), 'PIN')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('อ่านอุณหภูมิน้ำ (°C) จาก DS18B20')
    },
  }
  arduinoGenerator.forBlock['sf_ds18_temp'] = block => {
    const pin = block.getFieldValue('PIN')
    if (isInputOnlyPin(pin)) return [`ds18b20Read(${pin})`, ORDER_ATOMIC]
    const name = 'ds18b20_' + pin
    return [`${ds18b20Object('oneWire_' + pin, name, pin, name + '.begin();')}.getTemperatureC(0)`, ORDER_ATOMIC]
  }

  Blockly.Blocks['sf_relay_module'] = {
    init() {
      this.appendDummyInput()
        .appendField('Relay_module pin:')
        .appendField(new Blockly.FieldDropdown(OUTPUT_PINS), 'PIN')
        .appendField('Status:')
        .appendField(new Blockly.FieldDropdown([['ON (HIGH)', 'HIGH'], ['OFF (LOW)', 'LOW']]), 'STATUS')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('เปิด/ปิดโมดูล Relay RM01 หรือปั๊มน้ำ (ตั้ง pinMode OUTPUT ใน Setup ก่อน)')
    },
  }
  arduinoGenerator.forBlock['sf_relay_module'] = block => writePin(block.getFieldValue('PIN'), block.getFieldValue('STATUS'))

  Blockly.Blocks['sf_led_module'] = {
    init() {
      this.appendDummyInput()
        .appendField('LED_module pin:')
        .appendField(new Blockly.FieldDropdown(OUTPUT_PINS), 'PIN')
        .appendField('Status:')
        .appendField(new Blockly.FieldDropdown([['ON (HIGH)', 'HIGH'], ['OFF (LOW)', 'LOW']]), 'STATUS')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.smartfarm)
      this.setTooltip('เปิด/ปิด LED ที่ขาเอาต์พุต')
    },
  }
  arduinoGenerator.forBlock['sf_led_module'] = block => writePin(block.getFieldValue('PIN'), block.getFieldValue('STATUS'))

  // Smart_Farm-KBIDE compatibility.  These names and input names are kept so
  // exported KBIDE workspaces can be loaded without rewriting their blocks.
  // Relay/LED use value inputs in the original extension; a literal pin also
  // receives its required pinMode automatically in generated setup code.
  const smartFarmOutput = (block, kind) => {
    const pin = numVal(block, 'pin', '0')
    const status = numVal(block, 'status', 'LOW')
    if (/^(?:[0-9]+|A[0-8]|M[12])$/.test(pin)) sketch.outputPins.add(pin)
    return `digitalWrite(${pin}, ${status});\n`
  }
  for (const [type, label] of [['Relay_module', 'Relay_module'], ['LED_module', 'LED_module']]) {
    Blockly.Blocks[type] = {
      init() {
        this.appendValueInput('pin').setCheck('Number').appendField(label + ' pin:')
        this.appendValueInput('status').setCheck(['Number', 'Boolean']).appendField('Status:')
        this.setInputsInline(true)
        this.setPreviousStatement(true, null)
        this.setNextStatement(true, null)
        this.setColour(CATEGORY_COLORS.smartfarm)
        this.setTooltip('บล็อกที่เข้ากันได้กับ Smart_Farm-KBIDE; ตั้ง pinMode ให้อัตโนมัติเมื่อระบุพินเป็นตัวเลข')
      },
    }
    arduinoGenerator.forBlock[type] = block => smartFarmOutput(block, type)
  }

  const registerLegacyAnalog = (type, label) => {
    Blockly.Blocks[type] = {
      init() {
        this.appendDummyInput().appendField(label).appendField('pin:')
          .appendField(new Blockly.FieldDropdown(SMART_FARM_ANALOG_PINS), 'pin')
        this.setInputsInline(true)
        this.setOutput(true, ['Number', 'float'])
        this.setColour(CATEGORY_COLORS.smartfarm)
      },
    }
    arduinoGenerator.forBlock[type] = block => [`analogRead(${block.getFieldValue('pin')})`, ORDER_ATOMIC]
  }
  registerLegacyAnalog('soil_Read_analog', 'Read Soil (Analog)')
  registerLegacyAnalog('LDR_Read_analog', 'Light LDR (Analog)')

  // Same object names as the Smart_Farm plugin in PBIDE.
  const farmDs18b20 = (pin, begin) => ds18b20Object('oneWire_DS18B20', 'sensors_ds18b20', pin, begin)
  Blockly.Blocks['ds18b20_init'] = {
    init() {
      this.appendDummyInput().appendField('DS18B20 Init pin')
        .appendField(new Blockly.FieldDropdown(SMART_FARM_GPIO_PINS), 'pin')
      this.setPreviousStatement(true, null); this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.smartfarm)
    },
  }
  arduinoGenerator.forBlock['ds18b20_init'] = block => {
    return farmDs18b20(block.getFieldValue('pin') || '32') + '.begin();\n'
  }
  const registerDs18Read = (type, fahrenheit) => {
    Blockly.Blocks[type] = {
      init() {
        this.appendValueInput('device').setCheck('Number').appendField(`DS18B20 get temperature (${fahrenheit ? 'F' : 'C'}) of device`)
        this.setInputsInline(true); this.setOutput(true, ['Number', 'float']); this.setColour(CATEGORY_COLORS.smartfarm)
        this.setTooltip('รองรับ device 0 ใน simulator; ค่าอื่นใช้หัววัดเดียวกันของ NKP_ONE')
      },
    }
    arduinoGenerator.forBlock[type] = block => {
      if (!sketch.objects.has('sensors_ds18b20')) farmDs18b20('32', 'sensors_ds18b20.begin();')
      return [`sensors_ds18b20.getTemperature${fahrenheit ? 'F' : 'C'}(${numVal(block, 'device', '0')})`, ORDER_ATOMIC]
    }
  }
  registerDs18Read('ds18b20_get_temperature', false)
  registerDs18Read('ds18b20_get_temperature_f', true)

  // This browser simulator has no I2C bus model: it answers BH1750 and SHT31
  // library calls from the existing LDR/DHT rigs.
  Blockly.Blocks['BH1750FVI_init'] = { init() {
    this.appendDummyInput().appendField('Setup BH1750FVI I2C0'); this.setPreviousStatement(true, null); this.setNextStatement(true, null); this.setColour(CATEGORY_COLORS.smartfarm)
  } }
  arduinoGenerator.forBlock['BH1750FVI_init'] = () => lightObject() + '.begin();\n'
  Blockly.Blocks['BH1750FVI_GetLightIntensity'] = { init() {
    this.appendDummyInput().appendField('BH1750FVI Get Light Intensity (lux)'); this.setOutput(true, 'Number'); this.setColour(CATEGORY_COLORS.smartfarm)
  } }
  arduinoGenerator.forBlock['BH1750FVI_GetLightIntensity'] = () => {
    if (!sketch.objects.has('LightSensor')) lightObject('LightSensor.begin();')
    return ['LightSensor.GetLightIntensity()', ORDER_ATOMIC]
  }
  Blockly.Blocks['SHT31_Setup'] = { init() {
    this.appendDummyInput().appendField(new Blockly.FieldTextInput('SHT31Sensor1'), 'instance').appendField('Setup SHT31 Temp/Hum Sensor')
    this.setPreviousStatement(true, null); this.setNextStatement(true, null); this.setColour(CATEGORY_COLORS.smartfarm)
  } }
  arduinoGenerator.forBlock['SHT31_Setup'] = block => sht31Object(sanitizeVarName(block.getFieldValue('instance'), 'SHT31Sensor1')) + '.begin(0x44);\n'
  for (const [type, label, fn] of [['SHT31_readTemp', 'read temperature °C', 'readTemperature'], ['SHT31_readHumid', 'read humidity %', 'readHumidity']]) {
    Blockly.Blocks[type] = { init() {
      this.appendDummyInput().appendField(new Blockly.FieldTextInput('SHT31Sensor1'), 'instance').appendField(label)
      this.setOutput(true, ['Number', 'float']); this.setColour(CATEGORY_COLORS.smartfarm)
    } }
    arduinoGenerator.forBlock[type] = block => {
      const name = sanitizeVarName(block.getFieldValue('instance'), 'SHT31Sensor1')
      if (!sketch.objects.has(name)) sht31Object(name, name + '.begin(0x44);')
      return [`${name}.${fn}()`, ORDER_ATOMIC]
    }
  }

  // ── 4. Display & Serial (from NKP_ONE.zip) ──
  Blockly.Blocks['oled_clear'] = {
    init() {
      this.appendDummyInput().appendField('clear display (OLED)')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('ล้างข้อความบนจอ OLED')
    },
  }
  arduinoGenerator.forBlock['oled_clear'] = () => {
    sketch.oled = { row: 0, used: new Set(), pending: true }
    return 'display.clear();\n'
  }

  Blockly.Blocks['oled_println'] = {
    init() {
      this.appendValueInput('TEXT').appendField('display text (OLED)')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('แสดงข้อความหรือค่าตัวแปรขึ้นจอ OLED')
    },
  }
  arduinoGenerator.forBlock['oled_println'] = block => {
    const text = textValue(block, 'TEXT')
    const { oled } = sketch
    const row = oled.row++ % ALL_ROWS.length
    const y = row * 16
    const erase = oled.used.has(row)
      ? `display.setColor(BLACK);\ndisplay.fillRect(0, ${y}, 128, 19);\ndisplay.setColor(WHITE);\n` : ''
    oled.used.add(row)
    oled.pending = true
    return `${erase}display.drawString(0, ${y}, ${text});\n`
  }

  Blockly.Blocks['oled_show'] = {
    init() {
      this.appendDummyInput().appendField('Show display (OLED)')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('อัปเดตภาพขึ้นจอ OLED')
    },
  }
  arduinoGenerator.forBlock['oled_show'] = () => {
    sketch.oled.pending = false
    return 'display.display();\n'
  }

  Blockly.Blocks['serial_begin'] = {
    init() {
      this.appendDummyInput()
        .appendField('Serial begin baud:')
        .appendField(new Blockly.FieldDropdown([['115200', '115200'], ['9600', '9600']]), 'BAUD')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('เริ่มการสื่อสาร Serial Monitor')
    },
  }
  arduinoGenerator.forBlock['serial_begin'] = block => `Serial.begin(${block.getFieldValue('BAUD')});\n`

  Blockly.Blocks['serial_println'] = {
    init() {
      this.appendValueInput('TEXT').appendField('Serial println')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('ส่งข้อความขึ้น Serial Monitor พร้อมขึ้นบรรทัดใหม่')
    },
  }
  arduinoGenerator.forBlock['serial_println'] = block => `Serial.println(${strVal(block, 'TEXT', '""')});\n`

  Blockly.Blocks['serial_print'] = {
    init() {
      this.appendValueInput('TEXT').appendField('Serial print')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('ส่งข้อความขึ้น Serial Monitor (ไม่ขึ้นบรรทัดใหม่)')
    },
  }
  arduinoGenerator.forBlock['serial_print'] = block => `Serial.print(${strVal(block, 'TEXT', '""')});\n`

  Blockly.Blocks['serial_available'] = {
    init() {
      this.appendDummyInput().appendField('Serial available')
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('จำนวนอักขระที่รับเข้ามาทาง Serial Monitor')
    },
  }
  arduinoGenerator.forBlock['serial_available'] = () => ['Serial.available()', ORDER_ATOMIC]

  Blockly.Blocks['serial_read_string'] = {
    init() {
      this.appendDummyInput().appendField('Serial readString')
      this.setOutput(true, 'String')
      this.setColour(CATEGORY_COLORS.display)
      this.setTooltip('อ่านข้อความที่พิมพ์ส่งเข้ามาใน Serial Monitor')
    },
  }
  arduinoGenerator.forBlock['serial_read_string'] = () => ['Serial.readString()', ORDER_ATOMIC]

  Blockly.Blocks['nkp_text'] = {
    init() {
      this.appendDummyInput()
        .appendField('“')
        .appendField(new Blockly.FieldTextInput('Hello'), 'TEXT')
        .appendField('”')
      this.setOutput(true, 'String')
      this.setColour('#334155')
      this.setTooltip('ข้อความ (String)')
    },
  }
  arduinoGenerator.forBlock['nkp_text'] = block => [quoteString(block.getFieldValue('TEXT')), ORDER_ATOMIC]

  Blockly.Blocks['nkp_text_join'] = {
    init() {
      this.appendValueInput('A').appendField('join')
      this.appendValueInput('B').appendField('+')
      this.setInputsInline(true)
      this.setOutput(true, 'String')
      this.setColour('#475569')
      this.setTooltip('ต่อข้อความเข้ากับตัวแปรหรือตัวเลข')
    },
  }
  arduinoGenerator.forBlock['nkp_text_join'] = block => {
    // Nested joins become one chain. Once it starts with a String, C++ converts the rest by itself.
    const parts = join => ['A', 'B'].flatMap(input => {
      const child = join.getInputTargetBlock(input)
      return child?.type === 'nkp_text_join' && child.isEnabled() ? parts(child) : [[join, input, valueType(child)]]
    })
    return [parts(block).map(([join, input, type], i) => i || type === 'String'
      ? arduinoGenerator.valueToCode(join, input, ORDER_ADD) || '""'
      : `String(${arduinoGenerator.valueToCode(join, input, ORDER_NONE) || '""'})`).join(' + '), ORDER_ADD]
  }

  // ── 5. Motor & Servo (from NKP_ONE.zip) ──
  Blockly.Blocks['nkp_motor'] = {
    init() {
      this.appendDummyInput()
        .appendField('set motor')
        .appendField(new Blockly.FieldDropdown([['1 (M1)', '1'], ['2 (M2)', '2']]), 'CH')
        .appendField('direction')
        .appendField(new Blockly.FieldDropdown([['Forward', '1'], ['Backward', '-1']]), 'DIR')
      this.appendValueInput('SPEED').setCheck('Number').appendField('speed')
      this.appendDummyInput().appendField('%')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.motor)
      this.setTooltip('สั่งมอเตอร์ช่อง M1 หรือ M2 หมุนเดินหน้า/ถอยหลัง 0–100%')
    },
  }
  arduinoGenerator.forBlock['nkp_motor'] = block => {
    const ch = block.getFieldValue('CH')
    const dir = block.getFieldValue('DIR')
    const spd = numVal(block, 'SPEED', '50')
    return dir === '-1' ? `motor(${ch}, -(${spd}));\n` : `motor(${ch}, ${spd});\n`
  }

  Blockly.Blocks['nkp_motor_forward'] = {
    init() {
      this.appendValueInput('SPEED').setCheck('Number').appendField('Move Forward speed')
      this.appendDummyInput().appendField('%')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.motor)
      this.setTooltip('เดินหน้าทั้ง M1 และ M2')
    },
  }
  arduinoGenerator.forBlock['nkp_motor_forward'] = block => {
    const spd = numVal(block, 'SPEED', '50')
    return `motor(1, ${spd});\nmotor(2, ${spd});\n`
  }

  Blockly.Blocks['nkp_motor_backward'] = {
    init() {
      this.appendValueInput('SPEED').setCheck('Number').appendField('Move Backward speed')
      this.appendDummyInput().appendField('%')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.motor)
      this.setTooltip('ถอยหลังทั้ง M1 และ M2')
    },
  }
  arduinoGenerator.forBlock['nkp_motor_backward'] = block => {
    const spd = numVal(block, 'SPEED', '50')
    return `motor(1, -(${spd}));\nmotor(2, -(${spd}));\n`
  }

  Blockly.Blocks['nkp_motor_stop'] = {
    init() {
      this.appendDummyInput().appendField('Stop Moving (ao)')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour('#be123c')
      this.setTooltip('หยุดมอเตอร์ทั้งหมด (M1 และ M2)')
    },
  }
  arduinoGenerator.forBlock['nkp_motor_stop'] = () => 'ao();\n'

  Blockly.Blocks['nkp_motor_stop_ch'] = {
    init() {
      this.appendDummyInput()
        .appendField('Stop Motor Ch')
        .appendField(new Blockly.FieldDropdown([['1 (M1)', '1'], ['2 (M2)', '2']]), 'CH')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour('#be123c')
      this.setTooltip('หยุดมอเตอร์เฉพาะช่อง 1 หรือ 2')
    },
  }
  arduinoGenerator.forBlock['nkp_motor_stop_ch'] = block => `motor(${block.getFieldValue('CH')}, 0);\n`

  Blockly.Blocks['nkp_servo'] = {
    init() {
      this.appendDummyInput()
        .appendField('set servo')
        .appendField(new Blockly.FieldDropdown([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]), 'CH')
      this.appendValueInput('ANGLE').setCheck('Number').appendField('degree')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour('#0284c7')
      this.setTooltip('หมุน Servo ช่อง SERVO 1–4 ไปที่มุม 0–180 องศา')
    },
  }
  arduinoGenerator.forBlock['nkp_servo'] = block =>
    `servo(${block.getFieldValue('CH')}, ${numVal(block, 'ANGLE', '90')});\n`

  // ── 6. GPIO (from NKP_ONE.zip) ──
  Blockly.Blocks['nkp_pin_mode'] = {
    init() {
      this.appendDummyInput()
        .appendField('pinMode')
        .appendField(new Blockly.FieldDropdown(ALL_PINS), 'PIN')
        .appendField('as')
        .appendField(new Blockly.FieldDropdown([['OUTPUT', 'OUTPUT'], ['INPUT', 'INPUT'], ['INPUT_PULLUP', 'INPUT_PULLUP']]), 'MODE')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.gpio)
      this.setTooltip('กำหนดโหมดขา GPIO / พอร์ต (OUTPUT / INPUT / INPUT_PULLUP)')
    },
  }
  arduinoGenerator.forBlock['nkp_pin_mode'] = block => {
    const pin = block.getFieldValue('PIN')
    return /^M/.test(pin) ? '' : `pinMode(${pin}, ${block.getFieldValue('MODE')});\n` // NKP_ONE() sets up M1/M2.
  }

  Blockly.Blocks['nkp_digital_write'] = {
    init() {
      this.appendDummyInput()
        .appendField('digitalWrite pin')
        .appendField(new Blockly.FieldDropdown(OUTPUT_PINS), 'PIN')
        .appendField('value')
        .appendField(new Blockly.FieldDropdown([['HIGH', 'HIGH'], ['LOW', 'LOW']]), 'VAL')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.gpio)
      this.setTooltip('ส่งสัญญาณดิจิทัล HIGH/LOW ออกขาเอาต์พุต')
    },
  }
  arduinoGenerator.forBlock['nkp_digital_write'] = block => writePin(block.getFieldValue('PIN'), block.getFieldValue('VAL'))

  Blockly.Blocks['nkp_digital_read'] = {
    init() {
      this.appendDummyInput()
        .appendField('digitalRead pin')
        .appendField(new Blockly.FieldDropdown(DIGITAL_READ_PINS), 'PIN')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.gpio)
      this.setTooltip('อ่านสถานะดิจิทัล HIGH (1) หรือ LOW (0)')
    },
  }
  arduinoGenerator.forBlock['nkp_digital_read'] = block => {
    const pin = block.getFieldValue('PIN')
    if (!/^(M\d|15)$/.test(pin)) sketch.inputPins.add(pin) // NKP_ONE() sets up SW1 on GPIO15.
    return [`digitalRead(${pin})`, ORDER_ATOMIC]
  }

  Blockly.Blocks['nkp_analog_read'] = {
    init() {
      this.appendDummyInput()
        .appendField('analogRead pin')
        .appendField(new Blockly.FieldDropdown(ANALOG_PINS), 'PIN')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.gpio)
      this.setTooltip('อ่านค่า Analog 0–4095 จากพอร์ต A0–A8')
    },
  }
  arduinoGenerator.forBlock['nkp_analog_read'] = block => [`analogRead(${block.getFieldValue('PIN')})`, ORDER_ATOMIC]

  Blockly.Blocks['nkp_analog_write'] = {
    init() {
      this.appendDummyInput()
        .appendField('analogWrite (PWM) pin')
        .appendField(new Blockly.FieldDropdown(OUTPUT_PINS), 'PIN')
      this.appendValueInput('VAL').setCheck('Number').appendField('value')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.gpio)
      this.setTooltip('ส่งสัญญาณ PWM (0–255) ออกขาเอาต์พุต')
    },
  }
  arduinoGenerator.forBlock['nkp_analog_write'] = block => {
    const pin = block.getFieldValue('PIN')
    const value = numVal(block, 'VAL', '128')
    return /^M/.test(pin) ? `motor(${pin[1]}, map(${value}, 0, 255, 0, 100));\n` : `analogWrite(${pin}, ${value});\n`
  }

  // ── 7. Time (matching Wait [1000] ms in screenshot) ──
  Blockly.Blocks['nkp_delay'] = {
    init() {
      this.appendValueInput('MS').setCheck('Number').appendField('Wait')
      this.appendDummyInput().appendField('ms')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.time)
      this.setTooltip('หน่วงเวลาเป็นมิลลิวินาที (1000 ms = 1 วินาที)')
    },
  }
  arduinoGenerator.forBlock['nkp_delay'] = block => flushOled() + `delay(${numVal(block, 'MS', '500')});\n`

  Blockly.Blocks['nkp_millis'] = {
    init() {
      this.appendDummyInput().appendField('millis() (ms)')
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.time)
      this.setTooltip('เวลาที่ผ่านไปตั้งแต่เริ่มรัน (มิลลิวินาที)')
    },
  }
  arduinoGenerator.forBlock['nkp_millis'] = () => ['millis()', ORDER_ATOMIC]

  // ── 8. Music / Buzzer ──
  Blockly.Blocks['nkp_beep'] = {
    init() {
      this.appendDummyInput().appendField('Buzzer beep')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.music)
      this.setTooltip('ส่งเสียงบี๊บสั้นๆ 1 ครั้ง')
    },
  }
  arduinoGenerator.forBlock['nkp_beep'] = () => flushOled() + 'beep();\n'

  Blockly.Blocks['nkp_tone'] = {
    init() {
      this.appendValueInput('FREQ').setCheck('Number').appendField('Buzzer tone freq')
      this.appendValueInput('DUR').setCheck('Number').appendField('Hz time')
      this.appendDummyInput().appendField('ms')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.music)
      this.setTooltip('ส่งเสียงความถี่ที่กำหนด (Hz) ตามระยะเวลา (ms)')
    },
  }
  arduinoGenerator.forBlock['nkp_tone'] = block => {
    const ms = numVal(block, 'DUR', '200')
    // Release the buzzer pin afterwards; beep() uses it as a plain output.
    return flushOled() + `tone(12, ${numVal(block, 'FREQ', '1000')}, ${ms});\ndelay(${ms});\nnoTone(12);\n`
  }

  // ── 9. Variables ──
  Blockly.Blocks['nkp_global_var'] = {
    init() {
      this.appendDummyInput()
        .appendField('global')
        .appendField(new Blockly.FieldDropdown([['int', 'int'], ['float', 'float'], ['String', 'String']]), 'TYPE')
        .appendField(new Blockly.FieldTextInput('count'), 'NAME')
        .appendField('=')
      this.appendValueInput('VALUE')
      this.setInputsInline(true)
      this.setColour(CATEGORY_COLORS.variables)
      this.setTooltip('ประกาศตัวแปร Global ใช้ร่วมกันได้ทั้ง Setup และ Loop')
    },
  }
  arduinoGenerator.forBlock['nkp_global_var'] = block => {
    const type = block.getFieldValue('TYPE')
    const name = sanitizeVarName(block.getFieldValue('NAME'), 'x')
    const val = typedValue(block, type)
    return `${type} ${name} = ${val};\n`
  }

  Blockly.Blocks['nkp_var_decl'] = {
    init() {
      this.appendDummyInput()
        .appendField('create')
        .appendField(new Blockly.FieldDropdown([['int', 'int'], ['float', 'float'], ['String', 'String']]), 'TYPE')
        .appendField(new Blockly.FieldTextInput('val'), 'NAME')
        .appendField('=')
      this.appendValueInput('VALUE')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.variables)
      this.setTooltip('ประกาศตัวแปรใหม่พร้อมค่าเริ่มต้น')
    },
  }
  arduinoGenerator.forBlock['nkp_var_decl'] = block => {
    const type = block.getFieldValue('TYPE')
    const name = sanitizeVarName(block.getFieldValue('NAME'), 'val')
    const val = typedValue(block, type)
    return `${type} ${name} = ${val};\n`
  }

  Blockly.Blocks['nkp_var_set'] = {
    init() {
      this.appendDummyInput()
        .appendField('set')
        .appendField(new Blockly.FieldTextInput('val'), 'NAME')
        .appendField('=')
      this.appendValueInput('VALUE')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.variables)
      this.setTooltip('กำหนดค่าใหม่ให้ตัวแปรที่มีอยู่แล้ว')
    },
  }
  arduinoGenerator.forBlock['nkp_var_set'] = block => {
    const name = sanitizeVarName(block.getFieldValue('NAME'), 'val')
    const type = sketch.varTypes.get(block.getFieldValue('NAME'))
    const val = type ? typedValue(block, type) : arduinoGenerator.valueToCode(block, 'VALUE', ORDER_NONE) || '0'
    return `${name} = ${val};\n`
  }

  Blockly.Blocks['nkp_var_change'] = {
    init() {
      this.appendDummyInput()
        .appendField('change')
        .appendField(new Blockly.FieldTextInput('count'), 'NAME')
        .appendField('by')
      this.appendValueInput('DELTA').setCheck('Number')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.variables)
      this.setTooltip('เพิ่มหรือลดค่าตัวแปร')
    },
  }
  arduinoGenerator.forBlock['nkp_var_change'] = block => {
    const name = sanitizeVarName(block.getFieldValue('NAME'), 'count')
    const delta = numVal(block, 'DELTA', '1')
    return `${name} = ${name} + ${delta};\n`
  }

  Blockly.Blocks['nkp_var_get'] = {
    init() {
      this.appendDummyInput().appendField(new Blockly.FieldTextInput('val'), 'NAME')
      this.setOutput(true, null)
      this.setColour(CATEGORY_COLORS.variables)
      this.setTooltip('อ่านค่าจากตัวแปร')
    },
  }
  arduinoGenerator.forBlock['nkp_var_get'] = block => [
    sanitizeVarName(block.getFieldValue('NAME'), 'val'),
    ORDER_ATOMIC,
  ]

  // ── 10. Math ──
  Blockly.Blocks['nkp_number'] = {
    init() {
      this.appendDummyInput().appendField(new Blockly.FieldNumber(0), 'NUM')
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.math)
      this.setTooltip('ค่าตัวเลข')
    },
  }
  arduinoGenerator.forBlock['nkp_number'] = block => [String(block.getFieldValue('NUM')), ORDER_ATOMIC]

  Blockly.Blocks['nkp_math_op'] = {
    init() {
      this.appendValueInput('A').setCheck('Number')
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([['+', '+'], ['−', '-'], ['×', '*'], ['÷', '/'], ['%', '%']]),
        'OP',
      )
      this.appendValueInput('B').setCheck('Number')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.math)
      this.setTooltip('คำนวณทางคณิตศาสตร์ (+ - × ÷ %)')
    },
  }
  arduinoGenerator.forBlock['nkp_math_op'] = block => {
    const op = block.getFieldValue('OP')
    const order = (op === '+' || op === '-') ? ORDER_ADD : ORDER_MULT
    const operand = input => {
      if (op === '%' && !sketch.legacy && valueType(block.getInputTargetBlock(input)) === 'float') {
        return `int(${numberValue(block, input, ORDER_NONE)})` // C++ has no % for float.
      }
      return numberValue(block, input, order) || '0'
    }
    return [`${operand('A')} ${op} ${operand('B')}`, order]
  }

  Blockly.Blocks['nkp_map'] = {
    init() {
      this.appendValueInput('VAL').setCheck('Number').appendField('map')
      this.appendValueInput('IN_MIN').setCheck('Number').appendField('from')
      this.appendValueInput('IN_MAX').setCheck('Number').appendField('..')
      this.appendValueInput('OUT_MIN').setCheck('Number').appendField('to')
      this.appendValueInput('OUT_MAX').setCheck('Number').appendField('..')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.math)
      this.setTooltip('แปลงช่วงตัวเลข เช่น 0–4095 เป็น 0–180')
    },
  }
  arduinoGenerator.forBlock['nkp_map'] = block => [
    `map(${numVal(block, 'VAL', '0')}, ${numVal(block, 'IN_MIN', '0')}, ${numVal(block, 'IN_MAX', '4095')}, ${numVal(block, 'OUT_MIN', '0')}, ${numVal(block, 'OUT_MAX', '180')})`,
    ORDER_ATOMIC,
  ]

  Blockly.Blocks['nkp_constrain'] = {
    init() {
      this.appendValueInput('VAL').setCheck('Number').appendField('constrain')
      this.appendValueInput('LO').setCheck('Number').appendField('min')
      this.appendValueInput('HI').setCheck('Number').appendField('max')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.math)
      this.setTooltip('จำกัดค่าให้อยู่ระหว่าง min กับ max')
    },
  }
  arduinoGenerator.forBlock['nkp_constrain'] = block => [
    `constrain(${numVal(block, 'VAL', '0')}, ${numVal(block, 'LO', '0')}, ${numVal(block, 'HI', '180')})`,
    ORDER_ATOMIC,
  ]

  Blockly.Blocks['nkp_random'] = {
    init() {
      this.appendValueInput('LO').setCheck('Number').appendField('random')
      this.appendValueInput('HI').setCheck('Number').appendField('to')
      this.setInputsInline(true)
      this.setOutput(true, 'Number')
      this.setColour(CATEGORY_COLORS.math)
      this.setTooltip('สุ่มตัวเลขจำนวนเต็ม')
    },
  }
  arduinoGenerator.forBlock['nkp_random'] = block => [
    `random(${numVal(block, 'LO', '0')}, ${numVal(block, 'HI', '100')})`,
    ORDER_ATOMIC,
  ]

  // ── 11. Logic ──
  Blockly.Blocks['nkp_if'] = {
    init() {
      this.appendValueInput('COND').appendField('if')
      this.appendStatementInput('DO').appendField('do')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.logic)
      this.setTooltip('ทำคำสั่งด้านในเมื่อเงื่อนไขเป็นจริง')
    },
  }
  arduinoGenerator.forBlock['nkp_if'] = block => {
    const cond = condVal(block, 'COND', 'true')
    const [branch, after] = oledBranch(() => arduinoGenerator.statementToCode(block, 'DO'))
    mergeOled(sketch.oled, after)
    return `if (${cond}) {\n${branch}}\n`
  }

  Blockly.Blocks['nkp_if_else'] = {
    init() {
      this.appendValueInput('COND').appendField('if')
      this.appendStatementInput('DO').appendField('do')
      this.appendStatementInput('ELSE').appendField('else')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.logic)
      this.setTooltip('ถ้าเงื่อนไขเป็นจริงทำชุดบน มิฉะนั้นทำชุดล่าง')
    },
  }
  arduinoGenerator.forBlock['nkp_if_else'] = block => {
    const cond = condVal(block, 'COND', 'true')
    const [doBranch, afterDo] = oledBranch(() => arduinoGenerator.statementToCode(block, 'DO'))
    const [elseBranch, afterElse] = oledBranch(() => arduinoGenerator.statementToCode(block, 'ELSE'))
    mergeOled(afterDo, afterElse)
    return `if (${cond}) {\n${doBranch}} else {\n${elseBranch}}\n`
  }

  Blockly.Blocks['nkp_compare'] = {
    init() {
      this.appendValueInput('A')
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([['==', '=='], ['!=', '!='], ['<', '<'], ['<=', '<='], ['>', '>'], ['>=', '>=']]),
        'OP',
      )
      this.appendValueInput('B')
      this.setInputsInline(true)
      this.setOutput(true, 'Boolean')
      this.setColour(CATEGORY_COLORS.logic)
      this.setTooltip('เปรียบเทียบค่าสองค่า')
    },
  }
  arduinoGenerator.forBlock['nkp_compare'] = block => {
    const op = block.getFieldValue('OP')
    const order = (op === '==' || op === '!=') ? ORDER_EQUALITY : ORDER_RELATIONAL
    const [typeA, typeB] = ['A', 'B'].map(input => valueType(block.getInputTargetBlock(input)))
    const withText = !sketch.legacy && (isTextType(typeA) || isTextType(typeB))
    const operand = (input, type) => withText && (type !== 'String' && !(type === 'text' && input === 'B'))
      ? `String(${arduinoGenerator.valueToCode(block, input, ORDER_NONE) || '0'})`
      : arduinoGenerator.valueToCode(block, input, order) || '0'
    return [`${operand('A', typeA)} ${op} ${operand('B', typeB)}`, order]
  }

  Blockly.Blocks['nkp_logic_op'] = {
    init() {
      this.appendValueInput('A')
      this.appendDummyInput().appendField(new Blockly.FieldDropdown([['and (&&)', '&&'], ['or (||)', '||']]), 'OP')
      this.appendValueInput('B')
      this.setInputsInline(true)
      this.setOutput(true, 'Boolean')
      this.setColour(CATEGORY_COLORS.logic)
      this.setTooltip('เชื่อมเงื่อนไข AND / OR')
    },
  }
  arduinoGenerator.forBlock['nkp_logic_op'] = block => {
    const op = block.getFieldValue('OP')
    const order = op === '&&' ? ORDER_AND : ORDER_OR
    const a = arduinoGenerator.valueToCode(block, 'A', order) || 'false'
    const b = arduinoGenerator.valueToCode(block, 'B', order) || 'false'
    return [`${a} ${op} ${b}`, order]
  }

  Blockly.Blocks['nkp_not'] = {
    init() {
      this.appendValueInput('A').appendField('not (!)')
      this.setInputsInline(true)
      this.setOutput(true, 'Boolean')
      this.setColour(CATEGORY_COLORS.logic)
      this.setTooltip('กลับค่าจริง/เท็จ')
    },
  }
  arduinoGenerator.forBlock['nkp_not'] = block => [
    `!(${arduinoGenerator.valueToCode(block, 'A', ORDER_UNARY) || 'false'})`,
    ORDER_UNARY,
  ]

  Blockly.Blocks['nkp_const'] = {
    init() {
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([['HIGH', 'HIGH'], ['LOW', 'LOW'], ['true', 'true'], ['false', 'false']]),
        'VAL',
      )
      this.setOutput(true, null)
      this.setColour(CATEGORY_COLORS.logic)
      this.setTooltip('ค่าคงที่ HIGH / LOW / true / false')
    },
  }
  arduinoGenerator.forBlock['nkp_const'] = block => [block.getFieldValue('VAL'), ORDER_ATOMIC]

  // ── 12. Loops ──
  let loopSeq = 0
  arduinoGenerator._resetLoopSeq = () => { loopSeq = 0 }

  Blockly.Blocks['nkp_repeat'] = {
    init() {
      this.appendValueInput('TIMES').setCheck('Number').appendField('repeat')
      this.appendDummyInput().appendField('times')
      this.appendStatementInput('DO').appendField('do')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.loops)
      this.setTooltip('ทำซ้ำตามจำนวนรอบที่กำหนด')
    },
  }
  arduinoGenerator.forBlock['nkp_repeat'] = block => {
    const times = numVal(block, 'TIMES', '5')
    const idx = `_i${++loopSeq}`
    const show = flushOled()
    const body = loopBody(block)
    return show + `for (int ${idx} = 0; ${idx} < ${times}; ${idx}++) {\n${body}}\n`
  }

  Blockly.Blocks['nkp_while'] = {
    init() {
      this.appendValueInput('COND').appendField('while')
      this.appendStatementInput('DO').appendField('do')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.loops)
      this.setTooltip('ทำซ้ำตราบเท่าที่เงื่อนไขเป็นจริง')
    },
  }
  arduinoGenerator.forBlock['nkp_while'] = block => {
    const cond = condVal(block, 'COND', 'false')
    const show = flushOled()
    const body = loopBody(block)
    return show + `while (${cond}) {\n${body}}\n`
  }

  Blockly.Blocks['nkp_for_count'] = {
    init() {
      this.appendDummyInput()
        .appendField('count')
        .appendField(new Blockly.FieldTextInput('i'), 'VAR')
      this.appendValueInput('FROM').setCheck('Number').appendField('from')
      this.appendValueInput('TO').setCheck('Number').appendField('to')
      this.appendValueInput('STEP').setCheck('Number').appendField('by')
      this.appendStatementInput('DO').appendField('do')
      this.setInputsInline(true)
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.loops)
      this.setTooltip('วนลูป for เพิ่มค่าตัวแปรทีละ step')
    },
  }
  arduinoGenerator.forBlock['nkp_for_count'] = block => {
    const v = sanitizeVarName(block.getFieldValue('VAR'), 'i')
    const from = numVal(block, 'FROM', '0')
    const to = numVal(block, 'TO', '10')
    const step = numVal(block, 'STEP', '1')
    const show = flushOled()
    const body = loopBody(block)
    return show + `for (int ${v} = ${from}; ${v} <= ${to}; ${v} += ${step}) {\n${body}}\n`
  }

  Blockly.Blocks['nkp_break'] = {
    init() {
      this.appendDummyInput().appendField('break out of loop')
      this.setPreviousStatement(true, null)
      this.setNextStatement(true, null)
      this.setColour(CATEGORY_COLORS.loops)
      this.setTooltip('ออกจากลูปทันที')
    },
  }
  arduinoGenerator.forBlock['nkp_break'] = () => flushOled() + 'break;\n'
}

// Helper builders for Blockly JSON serialization
const shadowNum = n => ({ shadow: { type: 'nkp_number', fields: { NUM: n } } })
const shadowText = s => ({ shadow: { type: 'nkp_text', fields: { TEXT: s } } })
const blkNum = n => ({ block: { type: 'nkp_number', fields: { NUM: n } } })
const blkText = s => ({ block: { type: 'nkp_text', fields: { TEXT: s } } })
const blkVar = name => ({ block: { type: 'nkp_var_get', fields: { NAME: name } } })
const blkConst = val => ({ block: { type: 'nkp_const', fields: { VAL: val } } })
const blkJoin = (a, b) => ({ block: { type: 'nkp_text_join', inputs: { A: a, B: b } } })

function chainBlocks(list) {
  if (!list.length) return undefined
  let head = null
  let cur = null
  for (const item of list) {
    const copy = structuredClone(item)
    if (!head) head = copy
    else cur.next = { block: copy }
    cur = copy
  }
  return { block: head }
}

export function buildTemplateWorkspaceState({ globals = [], setup = [], loop = [] }) {
  const topBlocks = []
  let y = 20
  for (const g of globals) {
    topBlocks.push({ ...structuredClone(g), x: 24, y })
    y += 46
  }
  const setupBlock = {
    type: 'nkp_setup',
    x: 24,
    y,
    ...(setup.length ? { inputs: { DO: chainBlocks(setup) } } : {}),
  }
  topBlocks.push(setupBlock)
  const loopY = y + Math.max(105, 58 + setup.length * 42)
  const loopBlock = {
    type: 'nkp_loop',
    x: 24,
    y: loopY,
    ...(loop.length ? { inputs: { DO: chainBlocks(loop) } } : {}),
  }
  topBlocks.push(loopBlock)
  return { blocks: { languageVersion: 0, blocks: topBlocks } }
}

export const EMPTY_BLOCKLY_STATE = buildTemplateWorkspaceState({})

// The direct and relay pump lessons differ only by the output pin.
function actuatorWorkspace(pin, variable, home = false) {
  const fan = variable === 'temp'
  const [reader, label, device] = {
    temp: ['DHT_ESP32_readTemp', 'Air C: ', 'Fan'],
    soil: ['sf_soil_read', 'Soil ADC: ', 'Pump'],
    light: ['sf_ldr_read', 'Light ADC: ', 'LED'],
  }[variable]
  const compare = (name, op, value) => ({
    block: { type: 'nkp_compare', fields: { OP: op }, inputs: { A: blkVar(name), B: blkNum(value) } },
  })
  const remember = (op, limit, flag) => ({
    type: 'nkp_if',
    inputs: {
      COND: compare('temp', op, limit),
      DO: chainBlocks([{ type: 'nkp_var_set', fields: { NAME: 'fanOn' }, inputs: { VALUE: blkNum(flag) } }]),
    },
  })
  const output = (on, lamp = false) => {
    const state = (lamp ? 'LED' : device) + (on ? ' ON' : ' OFF')
    const message = variable === 'soil' ? (on ? 'ดินแห้ง เปิดปั๊มน้ำ' : 'ดินชื้น ปิดปั๊มน้ำ') : state
    return chainBlocks([
      lamp ? { type: 'nkp_digital_write', fields: { PIN: 'A4', VAL: on ? 'HIGH' : 'LOW' } }
        : { type: 'sf_relay_module', fields: { PIN: pin, STATUS: on ? 'HIGH' : 'LOW' } },
      { type: 'serial_println', inputs: { TEXT: blkText(message) } },
      { type: 'oled_println', inputs: { TEXT: blkText(state) } },
    ])
  }
  return buildTemplateWorkspaceState({
    globals: fan ? [{ type: 'nkp_global_var', fields: { TYPE: 'int', NAME: 'fanOn' }, inputs: { VALUE: blkNum(0) } }] : [],
    setup: [
      { type: 'serial_begin', fields: { BAUD: '115200' } },
      ...(fan ? [{ type: 'DHT_ESP32_Setup', fields: { instance: 'DhtSensor1', dht_type: 'DHT11', pin: '33' } }] : []),
      { type: 'nkp_pin_mode', fields: { PIN: pin, MODE: 'OUTPUT' } },
      ...(home ? [{ type: 'nkp_pin_mode', fields: { PIN: 'A4', MODE: 'OUTPUT' } }] : []),
    ],
    loop: [
      {
        type: 'nkp_var_decl', fields: { TYPE: fan ? 'float' : 'int', NAME: variable },
        inputs: {
          VALUE: {
            block: fan
              ? { type: reader, fields: { instance: 'DhtSensor1' } }
              : { type: reader, fields: { PIN: 'A0' } },
          },
        },
      },
      { type: 'serial_println', inputs: { TEXT: blkJoin(blkText(label), blkVar(variable)) } },
      { type: 'oled_clear' },
      { type: 'oled_println', inputs: { TEXT: blkJoin(blkText(label), blkVar(variable)) } },
      ...(fan ? [remember('>', 30, 1), remember('<', 28, 0)] : []),
      {
        type: 'nkp_if_else',
        inputs: {
          COND: fan ? compare('fanOn', '==', 1) : compare(variable, '<', variable === 'soil' ? 1800 : 1638),
          DO: output(true), ELSE: output(false),
        },
      },
      ...(home ? [
        { type: 'nkp_var_decl', fields: { TYPE: 'int', NAME: 'light' },
          inputs: { VALUE: { block: { type: 'sf_ldr_read', fields: { PIN: 'A1' } } } } },
        { type: 'serial_println', inputs: { TEXT: blkJoin(blkText('Light ADC: '), blkVar('light')) } },
        { type: 'oled_println', inputs: { TEXT: blkJoin(blkText('Light ADC: '), blkVar('light')) } },
        { type: 'nkp_if_else', inputs: {
          COND: compare('light', '<', 1638), DO: output(true,true), ELSE: output(false,true),
        } },
      ] : []),
      { type: 'nkp_delay', inputs: { MS: blkNum(800) } },
    ],
  })
}

export const BLOCK_TEMPLATES = [
  {
    id: 'climate',
    blockly: buildTemplateWorkspaceState({
      setup: [
        { type: 'serial_begin', fields: { BAUD: '115200' } },
        { type: 'DHT_ESP32_Setup', fields: { instance: 'DhtSensor1', dht_type: 'DHT11', pin: '33' } },
      ],
      loop: [
        { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 'temp' }, inputs: { VALUE: { block: { type: 'DHT_ESP32_readTemp', fields: { instance: 'DhtSensor1' } } } } },
        { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 'humid' }, inputs: { VALUE: { block: { type: 'DHT_ESP32_readHumid', fields: { instance: 'DhtSensor1' } } } } },
        {
          type: 'serial_println',
          inputs: {
            TEXT: blkJoin(
              blkJoin(blkJoin(blkText('Air C: '), blkVar('temp')), blkJoin(blkText(', Humidity: '), blkVar('humid'))),
              blkText('%'),
            ),
          },
        },
        { type: 'oled_clear' },
        { type: 'oled_println', inputs: { TEXT: blkJoin(blkJoin(blkText('Air: '), blkVar('temp')), blkText(' C')) } },
        { type: 'oled_println', inputs: { TEXT: blkJoin(blkJoin(blkText('Humidity: '), blkVar('humid')), blkText('%')) } },
        { type: 'nkp_delay', inputs: { MS: blkNum(1000) } },
      ],
    }),
  },
  {
    id: 'water',
    blockly: buildTemplateWorkspaceState({
      setup: [
        { type: 'serial_begin', fields: { BAUD: '115200' } },
      ],
      loop: [
        { type: 'nkp_var_decl', fields: { TYPE: 'float', NAME: 'waterTemp' }, inputs: { VALUE: { block: { type: 'sf_ds18_temp', fields: { PIN: 'A2' } } } } },
        { type: 'serial_println', inputs: { TEXT: blkJoin(blkText('Water C: '), blkVar('waterTemp')) } },
        { type: 'oled_clear' },
        { type: 'oled_println', inputs: { TEXT: blkJoin(blkJoin(blkText('Water: '), blkVar('waterTemp')), blkText(' C')) } },
        { type: 'nkp_delay', inputs: { MS: blkNum(1000) } },
      ],
    }),
  },
  { id: 'fan', blockly: actuatorWorkspace('A2', 'temp') },
  { id: 'farm-relay', blockly: actuatorWorkspace('A2', 'soil') },
  { id: 'lighting', blockly: actuatorWorkspace('A2', 'light') },
  { id: 'home', blockly: actuatorWorkspace('A2', 'temp', true) },
]

// legacy: the code this editor produced before it matched PBIDE. NKP_V2 still uses it,
// and it identifies projects saved by that version.
export function compileWorkspaceToCode(workspace, { legacy = false } = {}) {
  registerNkpBlocks()
  arduinoGenerator._resetLoopSeq?.()
  const enabled = workspace.getAllBlocks(false).filter(block => block.isEnabled())
  sketch = { ...newSketch(enabled), legacy }
  const tops = workspace.getTopBlocks(true).filter(block => block.isEnabled())
  const generate = type => tops.filter(block => block.type === type).map(block => arduinoGenerator.blockToCode(block) || '').join('')
  try {
    if (legacy) return compileLegacySketch(tops, { arduinoGenerator, numVal, strVal, sanitizeVarName })
    // setup() first: it decides the sensor pins and the OLED rows loop() continues with.
    const show = () => flushOled() && '  display.display();\n'
    const setup = generate('nkp_setup') + show()
    sketch.inSetup = false
    sketch.oled.used = new Set(ALL_ROWS)
    const loop = generate('nkp_loop') + show()
    const globals = generate('nkp_global_var')
    if (!setup.trim() && !loop.trim() && !globals.trim()) return EMPTY_SKETCH

    const { includes, objects, outputPins, inputPins, modePins, drawsText } = sketch
    const outputs = new Set([...outputPins].map(pinNumber))
    const start = [
      'NKP_ONE();',
      drawsText && TEXT_FONT.trim(),
      ...[...outputPins].map(pin => `pinMode(${pin}, OUTPUT);`),
      ...[...inputPins].filter(pin => !modePins.has(pinNumber(pin)) && !outputs.has(pinNumber(pin))).map(pin => `pinMode(${pin}, INPUT);`),
      ...[...objects.values()].map(object => object.begin),
    ].filter(Boolean).map(line => '  ' + line)
    return [
      '// Generated by Block Code (NKP_ONE & Smart_Farm) for PBIDE',
      ...includes,
      '',
      ...[...objects.values()].map(object => object.code),
      ...(globals ? [globals.trimEnd()] : []),
      ...(objects.size || globals ? [''] : []),
      'void setup() {',
      ...start,
      ...(setup ? [setup.trimEnd()] : []),
      '}',
      '',
      'void loop() {',
      loop.trimEnd() || '  // ลากบล็อกมาวางใน Loop',
      '}',
      '',
    ].join('\n')
  } finally {
    sketch = null
  }
}

export function compileBlocklyStateToCode(blocklyState, options) {
  registerNkpBlocks()
  if (!blocklyState || typeof blocklyState !== 'object') return options?.legacy ? LEGACY_EMPTY_SKETCH : EMPTY_SKETCH
  const ws = new Blockly.Workspace()
  try {
    Blockly.serialization.workspaces.load(blocklyState, ws)
    return compileWorkspaceToCode(ws, options)
  } finally {
    ws.dispose()
  }
}

// Toolbox categories matching the dark pill-bar reference screenshot
export const TOOLBOX = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: 'NKP_ONE',
      colour: CATEGORY_COLORS.nkp,
      contents: [
        { kind: 'block', type: 'nkp_init' },
        { kind: 'block', type: 'nkp_wait_sw1' },
      ],
    },
    {
      kind: 'category',
      name: 'Sensor',
      colour: CATEGORY_COLORS.sensor,
      contents: [
        { kind: 'block', type: 'nkp_front_sensor', inputs: { CH: shadowNum(0) } },
        { kind: 'block', type: 'nkp_knob_read' },
        { kind: 'block', type: 'nkp_knob_scale', inputs: { MAX: shadowNum(100) } },
        { kind: 'block', type: 'nkp_sw1_status' },
        { kind: 'block', type: 'nkp_sw1_digital' },
        { kind: 'block', type: 'nkp_ultrasonic_read' },
      ],
    },
    {
      kind: 'category',
      name: 'Smart Farm',
      colour: CATEGORY_COLORS.smartfarm,
      contents: [
        { kind: 'block', type: 'sf_soil_read' },
        { kind: 'block', type: 'sf_ldr_read' },
        { kind: 'block', type: 'DHT_ESP32_Setup' },
        { kind: 'block', type: 'DHT_ESP32_readTemp' },
        { kind: 'block', type: 'DHT_ESP32_readHumid' },
        { kind: 'block', type: 'sf_ds18_temp' },
        { kind: 'block', type: 'sf_relay_module' },
        { kind: 'block', type: 'sf_led_module' },
        { kind: 'label', text: 'Smart_Farm-KBIDE compatibility' },
        { kind: 'block', type: 'Relay_module', inputs: { pin: shadowNum(32), status: shadowNum(1) } },
        { kind: 'block', type: 'LED_module', inputs: { pin: shadowNum(25), status: shadowNum(1) } },
        { kind: 'block', type: 'soil_Read_analog' },
        { kind: 'block', type: 'LDR_Read_analog' },
        { kind: 'block', type: 'BH1750FVI_init' },
        { kind: 'block', type: 'BH1750FVI_GetLightIntensity' },
        { kind: 'block', type: 'ds18b20_init' },
        { kind: 'block', type: 'ds18b20_get_temperature', inputs: { device: shadowNum(0) } },
        { kind: 'block', type: 'ds18b20_get_temperature_f', inputs: { device: shadowNum(0) } },
        { kind: 'block', type: 'SHT31_Setup' },
        { kind: 'block', type: 'SHT31_readTemp' },
        { kind: 'block', type: 'SHT31_readHumid' },
      ],
    },
    {
      kind: 'category',
      name: 'Display',
      colour: CATEGORY_COLORS.display,
      contents: [
        { kind: 'block', type: 'oled_clear' },
        { kind: 'block', type: 'oled_println', inputs: { TEXT: shadowText('Hello') } },
        { kind: 'block', type: 'oled_show' },
        { kind: 'block', type: 'serial_begin' },
        { kind: 'block', type: 'serial_println', inputs: { TEXT: shadowText('Hello') } },
        { kind: 'block', type: 'serial_print', inputs: { TEXT: shadowText('Val: ') } },
        { kind: 'block', type: 'serial_available' },
        { kind: 'block', type: 'serial_read_string' },
        { kind: 'block', type: 'nkp_text' },
        { kind: 'block', type: 'nkp_text_join', inputs: { A: shadowText('Value: '), B: shadowNum(0) } },
      ],
    },
    {
      kind: 'category',
      name: 'Motor',
      colour: CATEGORY_COLORS.motor,
      contents: [
        { kind: 'block', type: 'nkp_motor', inputs: { SPEED: shadowNum(50) } },
        { kind: 'block', type: 'nkp_motor_forward', inputs: { SPEED: shadowNum(50) } },
        { kind: 'block', type: 'nkp_motor_backward', inputs: { SPEED: shadowNum(50) } },
        { kind: 'block', type: 'nkp_motor_stop' },
        { kind: 'block', type: 'nkp_motor_stop_ch' },
        { kind: 'block', type: 'nkp_servo', inputs: { ANGLE: shadowNum(90) } },
      ],
    },
    {
      kind: 'category',
      name: 'GPIO',
      colour: CATEGORY_COLORS.gpio,
      contents: [
        { kind: 'block', type: 'nkp_pin_mode' },
        { kind: 'block', type: 'nkp_digital_write' },
        { kind: 'block', type: 'nkp_digital_read' },
        { kind: 'block', type: 'nkp_analog_read' },
        { kind: 'block', type: 'nkp_analog_write', inputs: { VAL: shadowNum(128) } },
      ],
    },
    {
      kind: 'category',
      name: 'Time',
      colour: CATEGORY_COLORS.time,
      contents: [
        { kind: 'block', type: 'nkp_delay', inputs: { MS: shadowNum(1000) } },
        { kind: 'block', type: 'nkp_millis' },
      ],
    },
    {
      kind: 'category',
      name: 'Music',
      colour: CATEGORY_COLORS.music,
      contents: [
        { kind: 'block', type: 'nkp_beep' },
        { kind: 'block', type: 'nkp_tone', inputs: { FREQ: shadowNum(1000), DUR: shadowNum(200) } },
      ],
    },
    {
      kind: 'category',
      name: 'Variables',
      colour: CATEGORY_COLORS.variables,
      contents: [
        { kind: 'block', type: 'nkp_var_decl', inputs: { VALUE: shadowNum(0) } },
        { kind: 'block', type: 'nkp_var_set', inputs: { VALUE: shadowNum(0) } },
        { kind: 'block', type: 'nkp_var_change', inputs: { DELTA: shadowNum(1) } },
        { kind: 'block', type: 'nkp_var_get' },
        { kind: 'block', type: 'nkp_global_var', inputs: { VALUE: shadowNum(0) } },
      ],
    },
    {
      kind: 'category',
      name: 'Math',
      colour: CATEGORY_COLORS.math,
      contents: [
        { kind: 'block', type: 'nkp_number' },
        { kind: 'block', type: 'nkp_math_op', inputs: { A: shadowNum(1), B: shadowNum(1) } },
        {
          kind: 'block',
          type: 'nkp_map',
          inputs: {
            VAL: shadowNum(0),
            IN_MIN: shadowNum(0),
            IN_MAX: shadowNum(4095),
            OUT_MIN: shadowNum(0),
            OUT_MAX: shadowNum(180),
          },
        },
        { kind: 'block', type: 'nkp_constrain', inputs: { VAL: shadowNum(0), LO: shadowNum(0), HI: shadowNum(180) } },
        { kind: 'block', type: 'nkp_random', inputs: { LO: shadowNum(0), HI: shadowNum(100) } },
      ],
    },
    {
      kind: 'category',
      name: 'Logic',
      colour: CATEGORY_COLORS.logic,
      contents: [
        { kind: 'block', type: 'nkp_if' },
        { kind: 'block', type: 'nkp_if_else' },
        { kind: 'block', type: 'nkp_compare', inputs: { A: shadowNum(0), B: shadowNum(0) } },
        { kind: 'block', type: 'nkp_logic_op' },
        { kind: 'block', type: 'nkp_not' },
        { kind: 'block', type: 'nkp_const' },
      ],
    },
    {
      kind: 'category',
      name: 'Loops',
      colour: CATEGORY_COLORS.loops,
      contents: [
        { kind: 'block', type: 'nkp_repeat', inputs: { TIMES: shadowNum(5) } },
        { kind: 'block', type: 'nkp_while' },
        { kind: 'block', type: 'nkp_for_count', inputs: { FROM: shadowNum(0), TO: shadowNum(10), STEP: shadowNum(1) } },
        { kind: 'block', type: 'nkp_break' },
      ],
    },
  ],
}

export function createDarkBlocklyTheme() {
  return Blockly.Theme.defineTheme('nkpDarkZelos', {
    base: Blockly.Themes.Zelos,
    componentStyles: {
      workspaceBackgroundColour: '#0b1120',
      toolboxBackgroundColour: '#0d1424',
      toolboxForegroundColour: '#f1f5f9',
      flyoutBackgroundColour: '#111a2e',
      flyoutForegroundColour: '#e2e8f0',
      flyoutOpacity: 0.96,
      scrollbarColour: '#334155',
      scrollbarOpacity: 0.65,
      insertionMarkerColour: '#38bdf8',
      insertionMarkerOpacity: 0.45,
      cursorColour: '#38bdf8',
    },
    fontStyle: {
      family: 'system-ui, "Noto Sans Thai", sans-serif',
      weight: '600',
      size: 12,
    },
  })
}
