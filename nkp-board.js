// Carrier coordinates in the reference top view, with USB at the bottom.
// JST ports are placed at their middle pin.
export const sensorPorts = [
  { port: 'A0', gpio: 39, x: 39.9, y: 55 },
  { port: 'A1', gpio: 34, x: 17.9, y: 55 },
  { port: 'A2', gpio: 32, x: 39.9, y: 79.5 },
  { port: 'A3', gpio: 35, x: 17.9, y: 79.5 },
  { port: 'A4', gpio: 25, x: 39.9, y: 104 },
  { port: 'A5', gpio: 33, x: 17.9, y: 104 },
  { port: 'A6', gpio: 27, x: 39.9, y: 128.5 },
  { port: 'A7', gpio: 26, x: 17.9, y: 128.5 },
  { port: 'A8', gpio: 13, x: 39.9, y: 153 },
]
const servoGpios = [23, 19, 18, 5]

// TODO: Replace these temporary names with the actual PCB pin assignments when verified.
export const extPorts = [
  { name: 'EXT1', x: 63.8, y: 24.5, z: 20.5 },
  { name: 'EXT2', x: 78.9, y: 24.5, z: 20.5 },
]

// NKP_V2 sensor ports (direct ESP32 GPIO JST 2.0 channels from NKP_V2.h).
// The inner column lies across the board and the outer one along its edge. `rowAxis` points
// to the VCC pin of each, which the solder side joins to the pin marked 3V3.
const acrossBoard = [1, 0, 0]
const alongBoard = [0, -1, 0]
export const nkpV2SensorPorts = [
  { port: 'A1', gpio: 36, x: 31.8, y: 8.3, rowAxis: acrossBoard },
  { port: 'A2', gpio: 39, x: 31.8, y: 21.9, rowAxis: acrossBoard },
  { port: 'A3', gpio: 34, x: 31.8, y: 35.7, rowAxis: acrossBoard },
  { port: 'A4', gpio: 32, x: 31.8, y: 49.4, rowAxis: acrossBoard },
  { port: 'A5', gpio: 25, x: 31.8, y: 63.2, rowAxis: acrossBoard },
  { port: 'A6', gpio: 26, x: 31.8, y: 77.3, rowAxis: acrossBoard },
  { port: 'A7', gpio: 14, x: 31.8, y: 90.9, rowAxis: acrossBoard },
  { port: 'A12', gpio: 35, x: 12.7, y: 30.9, rowAxis: alongBoard },
  { port: 'A13', gpio: 33, x: 12.7, y: 54.8, rowAxis: alongBoard },
  { port: 'A14', gpio: 27, x: 12.7, y: 78.7, rowAxis: alongBoard },
]
const nkpV2ServoGpios = [2, 4, 5, 18, 19]
// Each motor channel is an H-bridge with two terminals: `y` is the (+) one and `returnY` the (−) one.
// The photos do not show which of the two drives forwards, so (+) is taken to be the square pad.
const nkpV2Motors = [
  { name: 'M1', y: 133.1, returnY: 122.9 },
  { name: 'M2', y: 112.8, returnY: 103.1 },
  { name: 'M3', y: 93.2, returnY: 83.4 },
  { name: 'M4', y: 73.4, returnY: 63.6 },
  { name: 'M5', y: 53.7, returnY: 43.9 },
  { name: 'M6', y: 34, returnY: 24.1 },
]

export const portAliases = {
  ...Object.fromEntries(sensorPorts.map(({ port, gpio }) => [port, 'GPIO' + gpio])),
  ...Object.fromEntries(extPorts.map(({ name }) => [name, name])),
  SERVO1: 'GPIO23',
  SERVO2: 'GPIO19',
  SERVO3: 'GPIO18',
  SERVO4: 'GPIO5',
  M1: 'M1',
  M2: 'M2',
  'BAT+': '5V',
  'BAT-': 'GND',
}

export const nkpV2PortAliases = {
  ...Object.fromEntries(nkpV2SensorPorts.map(({ port, gpio }) => [port, 'GPIO' + gpio])),
  SERVO1: 'GPIO2',
  SERVO2: 'GPIO4',
  SERVO3: 'GPIO5',
  SERVO4: 'GPIO18',
  SERVO5: 'GPIO19',
  ...Object.fromEntries(nkpV2Motors.map(({ name }) => [name, name])),
}

export const nkpBoard = {
  id: 'nkp_one',
  title: 'NKP_ONE',
  chip: 'ESP32 Dev Module',
  color: '#187240',
  power: '6–12 V DC / USB-C 5V',
  logic: '3.3 V',
  prefix: 'GPIO',
  blink: 23,
  buttonPin: 'GPIO15',
  buttonLabel: 'SW1 (IO15)',
  hasKnob: true,
  controls: {
    sw1: { x: 227, y: 101, z: 36.6, label: 'SW1 (IO15) — กดปุ่ม' },
    power: { x: 239.2, y: 145, z: 30, horizontal: false },
    en: { x: 69.2, y: 169.7, z: 43, label: 'EN (Reset) — กดรีเซ็ตบอร์ด' },
    boot: { x: 112, y: 169.7, z: 43, label: 'BOOT (IO0) — กดปุ่ม BOOT' },
    oled: { tl: { x: 138.6, y: 16.9, z: 43 }, br: { x: 201.6, y: 48.3, z: 43 } },
    knob: { x: 35.2, y: 16, z: 57 },
  },
  motorChannels: ['M1', 'M2'],
  servoPins: servoGpios.map(gpio => 'GPIO' + gpio),
  portAliases,
  about: 'บอร์ดควบคุมหุ่นยนต์ PrinceBot พร้อมจอ OLED ช่องต่อเซนเซอร์ JST 2.0 (A0–A8), เซอร์โว, พอร์ตมอเตอร์/ปั๊ม และ USB Type-C',
  source: 'https://www.princebotshop.com/product/บอร์ด-nkp_one-gyro-sensor/11000585830000032',
  pins: {
    ...Object.fromEntries(extPorts.map(({ name }) => [name, 'ช่องขยาย JST 2.0 · ยังไม่ยืนยันขา GPIO'])),
    ...Object.fromEntries(sensorPorts.map(({ port, gpio }) => [
      'GPIO' + gpio,
      (gpio >= 34 ? 'อินพุตเท่านั้น (ADC)' : 'ดิจิทัล I/O + ADC') + ' · ช่อง JST 2.0 ' + port,
    ])),
    ...Object.fromEntries(servoGpios.map((gpio, i) => [
      'GPIO' + gpio, 'ขาสัญญาณ Servo' + (i + 1) + ' · ดิจิทัล I/O',
    ])),
    M1: 'ช่องเอาต์พุต M1 (+) · ขับมอเตอร์หรือปั๊มน้ำ 3–6V',
    M2: 'ช่องเอาต์พุต M2 (+) · ขับมอเตอร์หรือปั๊มน้ำ 3–6V',
    '5V': 'ไฟเลี้ยง 5V DC (VCC สำหรับเซนเซอร์/ปั๊ม)',
    GND: 'กราวด์ร่วม · ขั้วลบของช่องจ่ายไฟ',
  },
}

export const nkpV2Board = {
  id: 'nkp_v2',
  title: 'NKP_V2',
  chip: 'ESP32 Dev Module · v2.1',
  color: '#1550a8',
  power: '6–12 V DC / USB-C 5V',
  logic: '3.3 V',
  prefix: 'GPIO',
  blink: 2,
  buttonPin: 'GPIO13',
  buttonLabel: 'SW OK (IO13)',
  hasKnob: false,
  controls: {
    sw1: { x: 35.4, y: 170.8, z: 17.4, label: 'SW OK (IO13) — กดปุ่ม' },
    power: { x: 179.3, y: 176, z: 15, horizontal: true },
    en: { x: 66.9, y: 165, z: 43, label: 'EN (Reset) — กดรีเซ็ตบอร์ด' },
    boot: { x: 109.7, y: 165, z: 43, label: 'BOOT (IO0) — กดปุ่ม BOOT' },
    oled: { tl: { x: 138.1, y: 52.8, z: 43 }, br: { x: 200.1, y: 83.8, z: 43 } },
    knob: null,
  },
  motorChannels: nkpV2Motors.map(({ name }) => name),
  servoPins: nkpV2ServoGpios.map(gpio => 'GPIO' + gpio),
  portAliases: nkpV2PortAliases,
  about: 'บอร์ดควบคุมหุ่นยนต์ PrinceBot NKP_V2 สีน้ำเงิน พร้อมจอ OLED 0.96", ช่องต่อเซนเซอร์ JST 2.0 (A1–A7, A12–A14), เซอร์โว 5 ช่อง (S1–S5), ขับมอเตอร์ 6 ช่อง (M1–M6) ช่องละ 2 ขั้ว พร้อมไฟสถานะ, ปุ่ม SW OK (IO13) และ USB Type-C',
  source: 'http://www.shop.princebot.co.th/',
  pins: {
    ...Object.fromEntries(nkpV2SensorPorts.map(({ port, gpio }) => [
      'GPIO' + gpio,
      (gpio >= 34 ? 'อินพุตเท่านั้น (ADC)' : 'ดิจิทัล I/O + ADC') + ' · ช่อง JST 2.0 ' + port,
    ])),
    ...Object.fromEntries(nkpV2ServoGpios.map((gpio, i) => [
      'GPIO' + gpio, 'ขาสัญญาณ Servo' + (i + 1) + ' · ดิจิทัล I/O',
    ])),
    ...Object.fromEntries(nkpV2Motors.flatMap(({ name }) => [
      [name, `ช่องมอเตอร์ ${name} ขั้ว (+) · ต่อคู่กับ ${name}- · ขับมอเตอร์ 4WD / ปั๊มน้ำ 3–12V`],
      [name + '-', `ช่องมอเตอร์ ${name} ขั้ว (−) · ต่อคู่กับ ${name} · จ่ายไฟแทนขั้ว (+) เมื่อสั่งถอยหลัง`],
    ])),
    '5V': 'ไฟเลี้ยง 5V DC (VCC สำหรับเซนเซอร์/อุปกรณ์)',
    GND: 'กราวด์ร่วม · ขั้วลบของช่องจ่ายไฟ',
  },
}

export const ALL_BOARDS = [nkpBoard, nkpV2Board]

export function getBoardById(boardOrId) {
  if (boardOrId && typeof boardOrId === 'object' && boardOrId.id) return boardOrId
  return ALL_BOARDS.find(b => b.id === boardOrId) ?? nkpBoard
}

export function getBoardAliases(board = nkpBoard) {
  return board?.portAliases ?? portAliases
}

// What each terminal of a motor channel puts out for a speed of -100 to 100.
// A channel with a (−) terminal reverses by swapping which side is powered. On NKP_ONE only
// the (+) terminal is modelled, so the direction comes along as `dir`.
export function motorOutputs(board, channel, speed) {
  const duty = Math.abs(speed) / 100
  const other = channel + '-'
  if (!Object.hasOwn(board.pins, other)) return [{ pin: channel, duty, dir: speed < 0 ? -1 : 1 }]
  return [
    { pin: channel, duty: speed > 0 ? duty : 0, dir: 1 },
    { pin: other, duty: speed < 0 ? duty : 0, dir: 1 },
  ]
}

export function nkpSockets() {
  return [
    ...extPorts.map(port => ({ ...port, isJst: true })),
    ...sensorPorts.map(({ port, gpio, x, y }) => ({
      name: 'GPIO' + gpio,
      port,
      isJst: true,
      x,
      y,
      z: 20.5,
    })),
    ...servoGpios.map((gpio, i) => ({
      name: 'GPIO' + gpio,
      port: 'SERVO' + (i + 1),
      isServo: true,
      x: 228,
      y: 31.5 + 7.2 * i,
      z: 20,
    })),
    { name: 'M1', x: 139.4, y: 169.8, z: 7.8, entry: [0, -1, 0] },
    { name: 'M2', x: 168.2, y: 169.8, z: 7.8, entry: [0, -1, 0] },
    { name: 'GND', x: 197.1, y: 169.8, z: 7.8, entry: [0, -1, 0] },
    { name: '5V', x: 211.5, y: 169.8, z: 7.8, entry: [0, -1, 0] },
    // 2-pin battery header beside the switch, electrically the same as the screw terminals.
    // Listed after them so the plain GND / 5V names keep meaning the terminals.
    { name: 'GND', port: 'BAT-', battery: true, x: 225.2, y: 150, z: 20 },
    { name: '5V', port: 'BAT+', battery: true, x: 225.2, y: 157.2, z: 20 },
  ]
}

// Screw terminals take the wire from the side: `entry` points out of the opening.
export function nkpV2Sockets() {
  return [
    ...nkpV2SensorPorts.map(({ port, gpio, x, y, rowAxis }) => ({
      name: 'GPIO' + gpio,
      port,
      isJst: true,
      x,
      y,
      z: 17.5,
      rowAxis,
    })),
    ...nkpV2ServoGpios.map((gpio, i) => ({
      name: 'GPIO' + gpio,
      port: 'SERVO' + (i + 1),
      isServo: true,
      x: 160 + 7.2 * i,
      y: 18.7,
      z: 19,
    })),
    ...nkpV2Motors.flatMap(({ name, y, returnY }) => [
      { name, x: 249, y, z: 7.5, entry: [1, 0, 0] },
      { name: name + '-', x: 249, y: returnY, z: 7.5, entry: [1, 0, 0] },
    ]),
    { name: '5V', x: 207.9, y: 174.5, z: 7.8, entry: [0, -1, 0] },
    { name: 'GND', x: 222.3, y: 174.5, z: 7.8, entry: [0, -1, 0] },
  ]
}

export function getBoardSockets(boardOrId = nkpBoard) {
  const board = getBoardById(boardOrId)
  return board.id === 'nkp_v2' ? nkpV2Sockets() : nkpSockets()
}
