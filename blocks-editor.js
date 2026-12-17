// Block Code Editor for Circuit By Prince Bot (NKP_ONE & Smart_Farm)
// Compiles visual blocks directly into Arduino-style code in #code

import { SKETCH_PRESETS } from './arduino/presets.js';

export const EMPTY_SKETCH = `void setup() {

}

void loop() {

}`;

const BLOCK_CATEGORIES = [
  {
    group: 'NKP_ONE',
    id: 'nkp-display',
    label: 'OLED',
    color: '#7c3aed',
    blocks: [
      {
        type: 'oled_clear',
        label: 'ล้างจอ OLED',
        hint: 'i2c128x64_display_clear · ล้างหน้าจอ OLED',
        section: 'loop',
        params: [],
        compile: () => 'oled.clear();',
      },
      {
        type: 'oled_print',
        label: 'พิมพ์ข้อความบน OLED',
        hint: 'i2c128x64_display_print · แสดงข้อความ/ตัวแปรบน OLED',
        section: 'loop',
        params: [
          { key: 'mode', label: 'แบบ', type: 'select', options: ['println', 'print'], default: 'println' },
          { key: 'text', label: 'ค่า', type: 'text', default: '"Hello NKP"' },
        ],
        compile: p => `oled.${p.mode}(${p.text || '""'});`,
      },
      {
        type: 'oled_display',
        label: 'อัปเดตจอ OLED',
        hint: 'i2c128x64_display_display · อัปเดตภาพขึ้นจอ OLED',
        section: 'loop',
        params: [],
        compile: () => 'oled.show();',
      },
    ],
  },
  {
    group: 'NKP_ONE',
    id: 'nkp-sensor',
    label: 'Sensor',
    color: '#0d9488',
    blocks: [
      {
        type: 'sw1_press',
        label: 'รอจนกว่ากดปุ่ม SW1',
        hint: 'sw1_press · รอจนกว่าปุ่ม SW1 จะถูกกด',
        section: 'loop',
        params: [],
        compile: () => 'while (digitalRead(15) == HIGH) { delay(10); }',
      },
      {
        type: 'button_1_status',
        label: 'อ่านสถานะปุ่ม SW1',
        hint: 'button_1_status · อ่านสถานะปุ่ม SW1 เก็บในตัวแปร',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'sw1' },
        ],
        compile: p => `int ${p.varName || 'sw1'} = digitalRead(15);`,
      },
      {
        type: 'sw1_count',
        label: 'นับครั้งที่กด SW1',
        hint: 'นับเฉพาะตอนเปลี่ยนจากปล่อยเป็นกด',
        section: 'loop',
        params: [{ key: 'value', label: 'สถานะ SW1', type: 'text', default: 'sw1' }],
        globals: 'int count = 0;\nint lastButton = HIGH;',
        compile: p => `if (${p.value} == LOW && lastButton == HIGH) {\n  count = count + 1;\n}\nlastButton = ${p.value};`,
      },
      {
        type: 'knob_status',
        label: 'อ่านค่า Knob (VR)',
        hint: 'Knob_status · อ่านค่า Knob 0-4095',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'knobVal' },
          { key: 'pin', label: 'ขา', type: 'text', default: '36' },
        ],
        compile: p => `int ${p.varName || 'knobVal'} = analogRead(${p.pin || '36'});`,
      },
      {
        type: 'ultrasonic_sensor',
        label: 'วัดระยะ Ultrasonic',
        hint: 'Ultrasonic_Sensor · อ่านระยะทาง (cm)',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'dist' },
          { key: 'trig', label: 'Trig', type: 'text', default: '5' },
          { key: 'echo', label: 'Echo', type: 'text', default: '17' },
        ],
        compile: p => `long ${p.varName || 'dist'} = readUltrasonic(${p.trig || '5'}, ${p.echo || '17'});`,
      },
      {
        type: 'nkp_beep',
        label: 'ส่งเสียง Beep',
        hint: 'NKP_beep · ส่งเสียงบัซเซอร์',
        section: 'loop',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '12' },
          { key: 'ms', label: 'ms', type: 'number', default: '150' },
        ],
        compile: p => `tone(${p.pin || '12'}, 1000, ${p.ms || '150'});`,
      },
    ],
  },
  {
    group: 'NKP_ONE',
    id: 'nkp-gpio',
    label: 'GPIO',
    color: '#2563eb',
    blocks: [
      {
        type: 'io_setpin',
        label: 'ตั้งค่าขา (pinMode)',
        hint: 'io_setpin · กำหนดโหมดขา GPIO',
        section: 'setup',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '2' },
          { key: 'mode', label: 'โหมด', type: 'select', options: ['OUTPUT', 'INPUT', 'INPUT_PULLUP'], default: 'OUTPUT' },
        ],
        compile: p => `pinMode(${p.pin || '2'}, ${p.mode});`,
      },
      {
        type: 'io_digital_write',
        label: 'เขียน Digital (HIGH/LOW)',
        hint: 'io_digital_write · สั่งงาน Digital',
        section: 'loop',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '2' },
          { key: 'val', label: 'ค่า', type: 'select', options: ['HIGH', 'LOW'], default: 'HIGH' },
        ],
        compile: p => `digitalWrite(${p.pin || '2'}, ${p.val});`,
      },
      {
        type: 'io_digital_read',
        label: 'อ่านค่า Digital',
        hint: 'io_digital_read · อ่านค่า Digital',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'dVal' },
          { key: 'pin', label: 'ขา', type: 'text', default: '18' },
        ],
        compile: p => `int ${p.varName || 'dVal'} = digitalRead(${p.pin || '18'});`,
      },
      {
        type: 'io_analog_read',
        label: 'อ่านค่า Analog',
        hint: 'io_analog_read · อ่านค่า Analog',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'aVal' },
          { key: 'pin', label: 'ขา', type: 'text', default: '34' },
        ],
        compile: p => `int ${p.varName || 'aVal'} = analogRead(${p.pin || '34'});`,
      },
      {
        type: 'io_analog_write',
        label: 'เขียน Analog (PWM)',
        hint: 'io_analog_write · ส่งสัญญาณ PWM (0-255)',
        section: 'loop',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '25' },
          { key: 'val', label: 'ค่า', type: 'text', default: '128' },
        ],
        compile: p => `analogWrite(${p.pin || '25'}, ${p.val || '128'});`,
      },
    ],
  },
  {
    group: 'NKP_ONE',
    id: 'nkp-time',
    label: 'Time',
    color: '#d97706',
    blocks: [
      {
        type: 'time_delay',
        label: 'หน่วงเวลา (delay)',
        hint: 'time_delay · หน่วงเวลา (มิลลิวินาที)',
        section: 'loop',
        params: [
          { key: 'ms', label: 'ms', type: 'number', default: '500' },
        ],
        compile: p => `delay(${p.ms || '500'});`,
      },
      {
        type: 'time_millis',
        label: 'อ่านเวลา millis()',
        hint: 'time_millis · เวลาตั้งแต่เปิดเครื่อง (ms)',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'nowMs' },
        ],
        compile: p => `unsigned long ${p.varName || 'nowMs'} = millis();`,
      },
    ],
  },
  {
    group: 'NKP_ONE',
    id: 'nkp-motor',
    label: 'Motor',
    color: '#c026d3',
    blocks: [
      {
        type: 'nkp_servo',
        label: 'หมุน Servo (0-180°)',
        hint: 'NKP_servo · หมุนเซอร์โวมอเตอร์',
        section: 'loop',
        params: [
          { key: 'ch', label: 'ช่อง', type: 'select', options: ['1', '2', '3', '4'], default: '1' },
          { key: 'angle', label: 'องศา', type: 'number', default: '90' },
        ],
        compile: p => `servo(${p.ch}, ${p.angle || '90'});`,
      },
      {
        type: 'nkp_motor_forward',
        label: 'มอเตอร์เดินหน้า',
        hint: 'NKP_motor_forward · ขับมอเตอร์เดินหน้า',
        section: 'loop',
        params: [
          { key: 'ch', label: 'ช่อง', type: 'select', options: ['1', '2'], default: '1' },
          { key: 'speed', label: 'เร็ว', type: 'number', default: '80' },
        ],
        compile: p => `motor(${p.ch}, ${p.speed || '80'});`,
      },
      {
        type: 'nkp_motor_backward',
        label: 'มอเตอร์ถอยหลัง',
        hint: 'NKP_motor_backward · ขับมอเตอร์ถอยหลัง',
        section: 'loop',
        params: [
          { key: 'ch', label: 'ช่อง', type: 'select', options: ['1', '2'], default: '1' },
          { key: 'speed', label: 'เร็ว', type: 'number', default: '80' },
        ],
        compile: p => `motor(${p.ch}, -${Math.abs(Number(p.speed || 80))});`,
      },
      {
        type: 'nkp_motor_stop',
        label: 'หยุดมอเตอร์',
        hint: 'NKP_motor_stop · หยุดมอเตอร์',
        section: 'loop',
        params: [
          { key: 'ch', label: 'ช่อง', type: 'select', options: ['1', '2'], default: '1' },
        ],
        compile: p => `motor(${p.ch}, 0);`,
      },
    ],
  },
  {
    group: 'NKP_ONE',
    id: 'nkp-logic',
    label: 'Logic',
    color: '#65a30d',
    blocks: [
      {
        type: 'logic_if',
        label: 'ถ้า (if)',
        hint: 'ตรวจสอบเงื่อนไข 1 ทาง',
        section: 'loop',
        params: [
          { key: 'cond', label: 'เงื่อนไข', type: 'text', default: 'soil < 2000' },
          { key: 'body', label: 'ทำ', type: 'text', default: 'digitalWrite(26, HIGH);' },
        ],
        compile: p => `if (${p.cond || 'true'}) {\n  ${p.body || ''}\n}`,
      },
      {
        type: 'logic_if_else',
        label: 'ถ้า / ไม่งั้น (if-else)',
        hint: 'ตรวจสอบเงื่อนไข 2 ทาง',
        section: 'loop',
        params: [
          { key: 'cond', label: 'เงื่อนไข', type: 'text', default: 'soil < 2000' },
          { key: 'thenBody', label: 'จริง', type: 'text', default: 'digitalWrite(26, HIGH);' },
          { key: 'elseBody', label: 'เท็จ', type: 'text', default: 'digitalWrite(26, LOW);' },
        ],
        compile: p => `if (${p.cond || 'true'}) {\n  ${p.thenBody || ''}\n} else {\n  ${p.elseBody || ''}\n}`,
      },
      {
        type: 'logic_for',
        label: 'วนซ้ำ (for)',
        hint: 'วนซ้ำตามจำนวนรอบ',
        section: 'loop',
        params: [
          { key: 'count', label: 'รอบ', type: 'number', default: '5' },
          { key: 'body', label: 'ทำ', type: 'text', default: 'delay(200);' },
        ],
        compile: p => `for (int i = 0; i < ${p.count || '5'}; i++) {\n  ${p.body || ''}\n}`,
      },
      {
        type: 'logic_while',
        label: 'วนซ้ำเมื่อจริง (while)',
        hint: 'วนซ้ำตราบเท่าที่เงื่อนไขเป็นจริง',
        section: 'loop',
        params: [
          { key: 'cond', label: 'เงื่อนไข', type: 'text', default: 'digitalRead(15) == LOW' },
          { key: 'body', label: 'ทำ', type: 'text', default: 'delay(50);' },
        ],
        compile: p => `while (${p.cond || 'true'}) {\n  ${p.body || ''}\n}`,
      },
      {
        type: 'serial_begin',
        label: 'เปิด Serial Monitor',
        hint: 'Serial.begin · เปิดใช้งาน Serial',
        section: 'setup',
        params: [
          { key: 'baud', label: 'Baud', type: 'select', options: ['115200', '9600'], default: '115200' },
        ],
        compile: p => `Serial.begin(${p.baud});`,
      },
      {
        type: 'serial_println',
        label: 'พิมพ์ออก Serial',
        hint: 'Serial.println · พิมพ์ค่าออก Serial Monitor',
        section: 'loop',
        params: [
          { key: 'text', label: 'ค่า', type: 'text', default: '"OK"' },
        ],
        compile: p => `Serial.println(${p.text || '""'});`,
      },
    ],
  },
  {
    group: 'Smart_Farm',
    id: 'sf-actuators',
    label: 'Farm Out',
    color: '#10b981',
    blocks: [
      {
        type: 'sf_relay',
        label: 'เปิด/ปิด Relay ปั๊มน้ำ',
        hint: 'Relay_module · สั่งเปิด/ปิดรีเลย์',
        section: 'loop',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '26' },
          { key: 'status', label: 'สถานะ', type: 'select', options: ['HIGH', 'LOW'], default: 'HIGH' },
        ],
        compile: p => `pinMode(${p.pin || '26'}, OUTPUT); digitalWrite(${p.pin || '26'}, ${p.status});`,
      },
      {
        type: 'sf_led',
        label: 'เปิด/ปิด LED โมดูล',
        hint: 'LED_module · สั่งเปิด/ปิดโมดูล LED',
        section: 'loop',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '2' },
          { key: 'status', label: 'สถานะ', type: 'select', options: ['HIGH', 'LOW'], default: 'HIGH' },
        ],
        compile: p => `pinMode(${p.pin || '2'}, OUTPUT); digitalWrite(${p.pin || '2'}, ${p.status});`,
      },
    ],
  },
  {
    group: 'Smart_Farm',
    id: 'sf-sensors',
    label: 'Farm In',
    color: '#059669',
    blocks: [
      {
        type: 'sf_soil',
        label: 'อ่านความชื้นดิน (Soil)',
        hint: 'soil_Read_analog · อ่านค่าความชื้นในดิน',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'soil' },
          { key: 'pin', label: 'ขา', type: 'text', default: '34' },
        ],
        compile: p => `int ${p.varName || 'soil'} = analogRead(${p.pin || '34'});`,
      },
      {
        type: 'sf_ldr',
        label: 'อ่านความเข้มแสง (LDR)',
        hint: 'LDR_Read_analog · อ่านค่าความเข้มแสง',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'lightVal' },
          { key: 'pin', label: 'ขา', type: 'text', default: '35' },
        ],
        compile: p => `int ${p.varName || 'lightVal'} = analogRead(${p.pin || '35'});`,
      },
      {
        type: 'sf_dht_setup',
        label: 'ตั้งค่าเซ็นเซอร์ DHT',
        hint: 'DHT_ESP32_Setup · ตั้งค่าเซ็นเซอร์ DHT',
        section: 'setup',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '4' },
          { key: 'type', label: 'รุ่น', type: 'select', options: ['DHT11', 'DHT22'], default: 'DHT11' },
        ],
        compile: p => `dhtSetup(${p.pin || '4'}, ${p.type});`,
      },
      {
        type: 'sf_dht_temp',
        label: 'อ่านอุณหภูมิ DHT (°C)',
        hint: 'DHT_ESP32_readTemp · อ่านค่าอุณหภูมิ',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'tempC' },
          { key: 'pin', label: 'พอร์ต', type: 'text', default: 'A0' },
        ],
        compile: p => `float ${p.varName || 'tempC'} = dhtReadTemp(${p.pin || 'A0'});`,
      },
      {
        type: 'sf_dht_humid',
        label: 'อ่านความชื้น DHT (%)',
        hint: 'DHT_ESP32_readHumid · อ่านค่าความชื้นสัมพัทธ์',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'humid' },
          { key: 'pin', label: 'พอร์ต', type: 'text', default: 'A0' },
        ],
        compile: p => `float ${p.varName || 'humid'} = dhtReadHumid(${p.pin || 'A0'});`,
      },
      {
        type: 'sf_ds18_init',
        label: 'เริ่มวัดอุณหภูมิน้ำ DS18B20',
        hint: 'ds18b20_init · เริ่มต้น DS18B20',
        section: 'setup',
        params: [
          { key: 'pin', label: 'ขา', type: 'text', default: '15' },
        ],
        compile: p => `ds18b20Init(${p.pin || '15'});`,
      },
      {
        type: 'sf_ds18_temp',
        label: 'อ่านอุณหภูมิน้ำ DS18B20',
        hint: 'ds18b20_get_temperature · อ่านค่าอุณหภูมิน้ำ',
        section: 'loop',
        params: [
          { key: 'varName', label: 'ตัวแปร', type: 'text', default: 'waterTemp' },
          { key: 'pin', label: 'พอร์ต', type: 'text', default: 'A0' },
        ],
        compile: p => `float ${p.varName || 'waterTemp'} = ds18b20Read(${p.pin || 'A0'});`,
      },
    ],
  },
];

const serialBegin = { type: 'serial_begin', params: { baud: '115200' } };
const serial = text => ({ type: 'serial_println', params: { text } });
const oledClear = { type: 'oled_clear', params: {} };
const oled = text => ({ type: 'oled_print', params: { mode: 'println', text } });
const delay = ms => ({ type: 'time_delay', params: { ms } });

export const BLOCK_TEMPLATES = [
  {
    id: 'board',
    setup: [oledClear, oled('"SW1 & KNOB READY"')],
    loop: [
      { type: 'button_1_status', params: { varName: 'now' } },
      { type: 'sw1_count', params: { value: 'now' } },
      { type: 'knob_status', params: { varName: 'knobVal', pin: '36' } },
      oledClear,
      oled('"SW1 Press: " + count'),
      oled('"Knob: " + knobVal'),
      delay('50'),
    ],
  },
  {
    id: 'farm',
    setup: [
      serialBegin,
      { type: 'io_setpin', params: { pin: 'M1', mode: 'OUTPUT' } },
    ],
    loop: [
      { type: 'sf_soil', params: { varName: 'soil', pin: 'A0' } },
      serial('"Soil ADC: " + soil'),
      oledClear,
      oled('"Soil ADC: " + soil'),
      {
        type: 'logic_if_else',
        params: {
          cond: 'soil < 1800',
          thenBody: 'digitalWrite(M1, HIGH); Serial.println("ดินแห้ง เปิดปั๊มน้ำ"); oled.println("Pump ON");',
          elseBody: 'digitalWrite(M1, LOW); Serial.println("ดินชื้น ปิดปั๊มน้ำ"); oled.println("Pump OFF");',
        },
      },
      delay('800'),
    ],
  },
  {
    id: 'climate',
    setup: [serialBegin],
    loop: [
      { type: 'sf_dht_temp', params: { varName: 'temp', pin: 'A0' } },
      { type: 'sf_dht_humid', params: { varName: 'humid', pin: 'A0' } },
      serial('"Air C: " + temp + ", Humidity: " + humid + "%"'),
      oledClear,
      oled('"Air: " + temp + " C"'),
      oled('"Humidity: " + humid + "%"'),
      delay('1000'),
    ],
  },
  {
    id: 'water',
    setup: [serialBegin],
    loop: [
      { type: 'sf_ds18_temp', params: { varName: 'waterTemp', pin: 'A0' } },
      serial('"Water C: " + waterTemp'),
      oledClear,
      oled('"Water: " + waterTemp + " C"'),
      delay('1000'),
    ],
  },
];

function findBlockDef(type) {
  for (const cat of BLOCK_CATEGORIES) {
    const found = cat.blocks.find(b => b.type === type);
    if (found) return { ...found, color: cat.color, group: cat.group, category: cat.label };
  }
  return null;
}

function createBlockInstance(type, customParams = null) {
  const def = findBlockDef(type);
  if (!def) return null;
  const params = {};
  for (const p of def.params) {
    params[p.key] = customParams && customParams[p.key] !== undefined ? customParams[p.key] : p.default;
  }
  return {
    id: `${type}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    params,
  };
}

function indentLines(code, spaces = 2) {
  const pad = ' '.repeat(spaces);
  return code
    .split('\n')
    .map(line => (line.trim() ? `${pad}${line}` : ''))
    .join('\n');
}

export function compileBlocksToCode(state) {
  if (!state.setup.length && !state.loop.length) return EMPTY_SKETCH;
  const globals = new Set([...state.setup, ...state.loop]
    .map(b => findBlockDef(b.type)?.globals).filter(Boolean));
  const setupLines = state.setup
    .map(b => {
      const def = findBlockDef(b.type);
      return def ? indentLines(def.compile(b.params), 2) : '';
    })
    .filter(Boolean)
    .join('\n');

  const loopLines = state.loop
    .map(b => {
      const def = findBlockDef(b.type);
      return def ? indentLines(def.compile(b.params), 2) : '';
    })
    .filter(Boolean)
    .join('\n');

  return [
    '// Generated by Block Code (NKP_ONE & Smart_Farm)',
    ...globals,
    'void setup() {',
    setupLines || '  // เพิ่มบล็อกใน setup()',
    '}',
    '',
    'void loop() {',
    loopLines || '  // เพิ่มบล็อกใน loop()',
    '}',
    '',
  ].join('\n');
}

export function initBlocksEditor({
  container,
  codeEl,
  modeCodeBtn,
  modeBlockBtn,
  sketchEditorEl,
  noticeEl,
  onCodeGenerated,
  isDevMode = () => false,
}) {
  if (!container || !codeEl) return null;

  let mode = 'code';
  let activeCategory = BLOCK_CATEGORIES[0].id;
  let targetSection = 'loop';
  let manualCodeDirty = false;
  let suppressCodeInput = false;

  const state = { setup: [], loop: [] };

  function syncCodeFromBlocks() {
    const generated = compileBlocksToCode(state);
    suppressCodeInput = true;
    codeEl.value = generated;
    codeEl.dispatchEvent(new Event('input', { bubbles: true }));
    suppressCodeInput = false;
    manualCodeDirty = false;
    if (typeof onCodeGenerated === 'function') onCodeGenerated(generated);
  }

  function showNotice(msg, isWarn = false) {
    if (!noticeEl) return;
    noticeEl.textContent = msg;
    noticeEl.hidden = !msg;
    noticeEl.classList.toggle('is-warn', Boolean(isWarn));
  }

  function setMode(nextMode, { restoring = false } = {}) {
    if (nextMode !== 'code' && nextMode !== 'blocks') return;
    if (nextMode === 'blocks' && !restoring && manualCodeDirty &&
        codeEl.value !== compileBlocksToCode(state) &&
        !window.confirm('สลับไป Block Code และแทนที่โค้ดที่พิมพ์เองด้วยโค้ดจากบล็อกหรือไม่?')) return;
    mode = nextMode;
    const isBlocks = mode === 'blocks';
    if (modeCodeBtn) modeCodeBtn.setAttribute('aria-pressed', String(!isBlocks));
    if (modeBlockBtn) modeBlockBtn.setAttribute('aria-pressed', String(isBlocks));
    if (sketchEditorEl) sketchEditorEl.hidden = isBlocks;
    const codeLabel = document.getElementById('code-label');
    if (codeLabel) codeLabel.hidden = isBlocks;
    container.hidden = !isBlocks;

    if (isBlocks) {
      if (manualCodeDirty) {
        showNotice('กำลังใช้บล็อกล่าสุด (การแก้ไขโค้ดด้วยตนเองในโหมด Code จะไม่ถูกแปลงกลับเป็นบล็อกอัตโนมัติ)', true);
      } else {
        showNotice('');
      }
      if (!restoring) syncCodeFromBlocks();
      render();
    } else {
      if (manualCodeDirty) {
        showNotice('โหมด Code: แก้ไขโค้ดด้วยตนเองได้อิสระ (อาจไม่ซิงก์กลับเป็นบล็อกอัตโนมัติ)', true);
      } else {
        showNotice('');
      }
    }
  }

  codeEl.addEventListener('input', () => {
    if (suppressCodeInput) return;
    if (mode === 'code') {
      manualCodeDirty = true;
      showNotice('แก้ไขโค้ดด้วยตนเองแล้ว — หากสลับไป Block Code โค้ดที่แก้เองอาจไม่ซิงก์กลับเป็นบล็อกอัตโนมัติ', true);
    }
  });

  if (modeCodeBtn) modeCodeBtn.addEventListener('click', () => setMode('code'));
  if (modeBlockBtn) modeBlockBtn.addEventListener('click', () => setMode('blocks'));

  function loadTemplate(tpl) {
    state.setup = tpl.setup.map(b => createBlockInstance(b.type, b.params));
    state.loop = tpl.loop.map(b => createBlockInstance(b.type, b.params));
    manualCodeDirty = false;
    showNotice('');
    if (mode === 'blocks') render();
  }

  function applyTemplate(templateId) {
    if (!isDevMode()) return;
    const tpl = BLOCK_TEMPLATES.find(t => t.id === templateId);
    if (!tpl) return;
    loadTemplate(tpl);
    if (mode === 'blocks') syncCodeFromBlocks();
  }

  function serializeBlocks() {
    const copy = ({ type, params }) => ({ type, params: { ...params } });
    return { mode, setup: state.setup.map(copy), loop: state.loop.map(copy) };
  }

  function validBlocks(list) {
    return Array.isArray(list) && list.length <= 1500 && list.every(block => {
      const def = findBlockDef(block?.type);
      if (!def || !block.params || typeof block.params !== 'object' || Array.isArray(block.params)) return false;
      return def.params.every(p => {
        const value = block.params[p.key];
        return typeof value === 'string' && value.length <= 20000 &&
          (p.type !== 'select' || p.options.includes(value));
      });
    });
  }

  // Undo, mode changes and reload restore the sketch separately. Never regenerate
  // code here or leave hidden block elements from the previous workspace.
  function restoreBlocks(snapshot) {
    container.replaceChildren();
    if (!validBlocks(snapshot?.setup) || !validBlocks(snapshot?.loop)) {
      return restoreTemplate(codeEl.value);
    }
    loadTemplate(snapshot);
    const matches = compileBlocksToCode(state) === codeEl.value;
    manualCodeDirty = !matches && !(isDevMode() && SKETCH_PRESETS.some(p => p.code === codeEl.value));
    setMode(snapshot.mode === 'blocks' && matches ? 'blocks' : 'code', { restoring: true });
  }

  // Legacy saved sketches have no block data. Only teachers can reconstruct
  // a template from a matching sketch.
  function restoreTemplate(code) {
    const preset = isDevMode() && SKETCH_PRESETS.find(p => p.code === code);
    const tpl = isDevMode() && BLOCK_TEMPLATES.find(t => t.id === preset?.id || compileBlocksToCode(t) === code);
    container.replaceChildren();
    loadTemplate(tpl || { setup: [], loop: [] });
    manualCodeDirty = !tpl && Boolean(code) && code !== EMPTY_SKETCH;
    setMode('code');
    return tpl ? tpl.id : null;
  }

  function addBlock(type) {
    const def = findBlockDef(type);
    const inst = createBlockInstance(type);
    if (!inst || !def) return;
    const sec = targetSection || def.section || 'loop';
    state[sec].push(inst);
    syncCodeFromBlocks();
    render();
  }

  function moveBlock(sec, index, dir) {
    const list = state[sec];
    const next = index + dir;
    if (next < 0 || next >= list.length) return;
    [list[index], list[next]] = [list[next], list[index]];
    syncCodeFromBlocks();
    render();
  }

  function removeBlock(sec, index) {
    state[sec].splice(index, 1);
    syncCodeFromBlocks();
    render();
  }

  function renderBlockList(sec, title) {
    const list = state[sec];
    const wrap = document.createElement('div');
    wrap.className = `blocks-section ${targetSection === sec ? 'is-target' : ''}`;

    const head = document.createElement('div');
    head.className = 'blocks-section-head';
    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'blocks-section-title';
    titleBtn.textContent = `${title} (${list.length})`;
    titleBtn.title = `คลิกเพื่อเลือกเพิ่มบล็อกใหม่ลงใน ${title}`;
    titleBtn.addEventListener('click', () => {
      targetSection = sec;
      render();
    });
    head.append(titleBtn);
    wrap.append(head);

    const items = document.createElement('div');
    items.className = 'blocks-list';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'blocks-empty';
      empty.textContent = `ยังไม่มีบล็อกใน ${title} — คลิกบล็อกด้านบนเพื่อเพิ่ม`;
      items.append(empty);
    } else {
      list.forEach((blk, idx) => {
        const def = findBlockDef(blk.type);
        if (!def) return;
        const card = document.createElement('div');
        card.className = 'block-card';
        card.style.setProperty('--block-color', def.color);

        const top = document.createElement('div');
        top.className = 'block-card-top';
        const badge = document.createElement('span');
        badge.className = 'block-badge';
        badge.textContent = def.label;
        badge.title = def.hint;
        top.append(badge);

        const actions = document.createElement('div');
        actions.className = 'block-actions';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.textContent = '↑';
        upBtn.title = 'เลื่อนขึ้น';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', () => moveBlock(sec, idx, -1));

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.textContent = '↓';
        downBtn.title = 'เลื่อนลง';
        downBtn.disabled = idx === list.length - 1;
        downBtn.addEventListener('click', () => moveBlock(sec, idx, 1));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'is-del';
        delBtn.textContent = '×';
        delBtn.title = 'ลบบล็อก';
        delBtn.addEventListener('click', () => removeBlock(sec, idx));

        actions.append(upBtn, downBtn, delBtn);
        top.append(actions);
        card.append(top);

        if (def.params.length) {
          const paramsRow = document.createElement('div');
          paramsRow.className = 'block-params';
          def.params.forEach(p => {
            const field = document.createElement('label');
            field.className = 'block-param';
            const span = document.createElement('span');
            span.textContent = p.label;
            field.append(span);

            if (p.type === 'select') {
              const sel = document.createElement('select');
              p.options.forEach(opt => {
                const o = document.createElement('option');
                o.value = opt;
                o.textContent = opt;
                if (blk.params[p.key] === opt) o.selected = true;
                sel.append(o);
              });
              sel.addEventListener('change', () => {
                blk.params[p.key] = sel.value;
                syncCodeFromBlocks();
              });
              field.append(sel);
            } else {
              const inp = document.createElement('input');
              inp.type = p.type === 'number' ? 'number' : 'text';
              inp.value = blk.params[p.key] ?? '';
              inp.addEventListener('input', () => {
                blk.params[p.key] = inp.value;
                syncCodeFromBlocks();
              });
              field.append(inp);
            }
            paramsRow.append(field);
          });
          card.append(paramsRow);
        }
        items.append(card);
      });
    }
    wrap.append(items);
    return wrap;
  }

  function render() {
    container.innerHTML = '';

    const toolbar = document.createElement('div');
    toolbar.className = 'blocks-toolbar';

    const targetInfo = document.createElement('span');
    targetInfo.className = 'blocks-target-pill';
    targetInfo.textContent = `เพิ่มลง: ${targetSection}()`;

    toolbar.append(targetInfo);
    container.append(toolbar);

    const catBar = document.createElement('div');
    catBar.className = 'blocks-categories';
    BLOCK_CATEGORIES.forEach(cat => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `blocks-cat-btn ${cat.id === activeCategory ? 'is-active' : ''}`;
      btn.style.setProperty('--cat-color', cat.color);
      btn.innerHTML = `<span class="blocks-cat-dot" aria-hidden="true"></span><span>${cat.label}</span>`;
      btn.title = `${cat.group} · ${cat.label}`;
      btn.addEventListener('click', () => {
        activeCategory = cat.id;
        render();
      });
      catBar.append(btn);
    });
    container.append(catBar);

    const palette = document.createElement('div');
    palette.className = 'blocks-palette';
    const currentCat = BLOCK_CATEGORIES.find(c => c.id === activeCategory) || BLOCK_CATEGORIES[0];
    currentCat.blocks.forEach(b => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'blocks-palette-item';
      btn.style.setProperty('--block-color', currentCat.color);
      btn.title = b.hint;
      btn.innerHTML = `<span class="blocks-palette-plus">+</span><span class="blocks-palette-label">${b.label}</span>`;
      btn.addEventListener('click', () => addBlock(b.type));
      palette.append(btn);
    });
    container.append(palette);

    const workspace = document.createElement('div');
    workspace.className = 'blocks-workspace';
    workspace.append(renderBlockList('setup', 'setup'));
    workspace.append(renderBlockList('loop', 'loop'));
    container.append(workspace);
  }

  return {
    setMode,
    getMode: () => mode,
    syncCodeFromBlocks,
    applyTemplate,
    restoreTemplate,
    serializeBlocks,
    restoreBlocks,
  };
}
