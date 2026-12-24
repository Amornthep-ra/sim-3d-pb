// Carrier coordinates in the reference top view, with USB at the bottom.
export const sensorPorts = [
  { port: 'A0', gpio: 39, x: 43, y: 44 },
  { port: 'A1', gpio: 34, x: 13, y: 44 },
  { port: 'A2', gpio: 32, x: 43, y: 68 },
  { port: 'A3', gpio: 35, x: 13, y: 68 },
  { port: 'A4', gpio: 25, x: 43, y: 92 },
  { port: 'A5', gpio: 33, x: 13, y: 92 },
  { port: 'A6', gpio: 27, x: 43, y: 116 },
  { port: 'A7', gpio: 26, x: 13, y: 116 },
  { port: 'A8', gpio: 13, x: 43, y: 144 },
]
const servoGpios = [23, 19, 18, 5]

// TODO: Replace these temporary names with the actual PCB pin assignments when verified.
export const extPorts = [
  { name: 'EXT1', x: 61, y: 11, z: 7.4 },
  { name: 'EXT2', x: 77, y: 11, z: 7.4 },
]

// NKP_V2 sensor ports (direct ESP32 GPIO JST 2.0 channels from NKP_V2.h)
export const nkpV2SensorPorts = [
  { port: 'A1', gpio: 36, x: 14, y: 31 },
  { port: 'A2', gpio: 39, x: 14, y: 50 },
  { port: 'A3', gpio: 34, x: 14, y: 69 },
  { port: 'A4', gpio: 32, x: 14, y: 88 },
  { port: 'A5', gpio: 25, x: 14, y: 107 },
  { port: 'A6', gpio: 26, x: 14, y: 126 },
  { port: 'A7', gpio: 14, x: 14, y: 145 },
  { port: 'A12', gpio: 35, x: 35, y: 50 },
  { port: 'A13', gpio: 33, x: 35, y: 88 },
  { port: 'A14', gpio: 27, x: 35, y: 126 },
]
const nkpV2ServoGpios = [2, 4, 5, 18, 19]

export const portAliases = {
  ...Object.fromEntries(sensorPorts.map(({ port, gpio }) => [port, 'GPIO' + gpio])),
  ...Object.fromEntries(extPorts.map(({ name }) => [name, name])),
  SERVO1: 'GPIO23',
  SERVO2: 'GPIO19',
  SERVO3: 'GPIO18',
  SERVO4: 'GPIO5',
  M1: 'M1',
  M2: 'M2',
}

export const nkpV2PortAliases = {
  ...Object.fromEntries(nkpV2SensorPorts.map(({ port, gpio }) => [port, 'GPIO' + gpio])),
  SERVO1: 'GPIO2',
  SERVO2: 'GPIO4',
  SERVO3: 'GPIO5',
  SERVO4: 'GPIO18',
  SERVO5: 'GPIO19',
  M1: 'M1',
  M2: 'M2',
  M3: 'M3',
  M4: 'M4',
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
    sw1: { x: 229, y: 97, z: 21.3, label: 'SW1 (IO15) — กดปุ่ม' },
    power: { x: 236.5, y: 142, z: 10.9, horizontal: false },
    en: { x: 76.5, y: 142, z: 9.6, label: 'EN (Reset) — กดรีเซ็ตบอร์ด' },
    boot: { x: 108.5, y: 142, z: 9.6, label: 'BOOT (IO0) — กดปุ่ม BOOT' },
    oled: { tl: { x: 145.5, y: 18.5, z: 9.92 }, br: { x: 203.5, y: 51.5, z: 9.92 } },
    knob: { x: 35, y: 9, z: 17.5 },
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
    sw1: { x: 24, y: 163, z: 10.2, label: 'SW OK (IO13) — กดปุ่ม' },
    power: { x: 178, y: 163, z: 10.2, horizontal: true },
    en: { x: 67, y: 138, z: 12.6, label: 'EN (Reset) — กดรีเซ็ตบอร์ด' },
    boot: { x: 109, y: 138, z: 12.6, label: 'BOOT (IO0) — กดปุ่ม BOOT' },
    oled: { tl: { x: 140.5, y: 40.5, z: 10.55 }, br: { x: 197.5, y: 73.5, z: 10.55 } },
    knob: null,
  },
  motorChannels: ['M1', 'M2', 'M3', 'M4'],
  servoPins: nkpV2ServoGpios.map(gpio => 'GPIO' + gpio),
  portAliases: nkpV2PortAliases,
  about: 'บอร์ดควบคุมหุ่นยนต์ PrinceBot NKP_V2 สีน้ำเงิน พร้อมจอ OLED 0.96", ช่องต่อเซนเซอร์ JST 2.0 (A1–A7, A12–A14), เซอร์โว 5 ช่อง (S1–S5), ขับมอเตอร์ 4 ช่อง (M1–M4) พร้อมไฟสถานะ, ปุ่ม SW OK (IO13) และ USB Type-C',
  source: 'http://www.shop.princebot.co.th/',
  pins: {
    ...Object.fromEntries(nkpV2SensorPorts.map(({ port, gpio }) => [
      'GPIO' + gpio,
      (gpio >= 34 ? 'อินพุตเท่านั้น (ADC)' : 'ดิจิทัล I/O + ADC') + ' · ช่อง JST 2.0 ' + port,
    ])),
    ...Object.fromEntries(nkpV2ServoGpios.map((gpio, i) => [
      'GPIO' + gpio, 'ขาสัญญาณ Servo' + (i + 1) + ' · ดิจิทัล I/O',
    ])),
    M1: 'ช่องเอาต์พุตมอเตอร์ M1 (+) · ขับมอเตอร์ 4WD / ปั๊มน้ำ 3–12V',
    M2: 'ช่องเอาต์พุตมอเตอร์ M2 (+) · ขับมอเตอร์ 4WD / ปั๊มน้ำ 3–12V',
    M3: 'ช่องเอาต์พุตมอเตอร์ M3 (+) · ขับมอเตอร์ 4WD / ปั๊มน้ำ 3–12V',
    M4: 'ช่องเอาต์พุตมอเตอร์ M4 (+) · ขับมอเตอร์ 4WD / ปั๊มน้ำ 3–12V',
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

export function nkpSockets() {
  return [
    ...extPorts.map(port => ({ ...port, isJst: true })),
    ...sensorPorts.map(({ port, gpio, x, y }) => ({
      name: 'GPIO' + gpio,
      port,
      isJst: true,
      x,
      y,
      z: 7.4,
    })),
    ...servoGpios.map((gpio, i) => ({
      name: 'GPIO' + gpio,
      port: 'SERVO' + (i + 1),
      isServo: true,
      x: 228,
      y: 29 + 7 * i,
      z: 9.6,
    })),
    { name: 'M1', x: 143, y: 158, z: 12.6 },
    { name: 'M2', x: 156, y: 158, z: 12.6 },
    { name: 'GND', x: 169, y: 158, z: 12.6 },
    { name: '5V', x: 195, y: 158, z: 12.6 },
  ]
}

export function nkpV2Sockets() {
  return [
    ...nkpV2SensorPorts.map(({ port, gpio, x, y }) => ({
      name: 'GPIO' + gpio,
      port,
      isJst: true,
      x,
      y,
      z: 8.2,
    })),
    ...nkpV2ServoGpios.map((gpio, i) => ({
      name: 'GPIO' + gpio,
      port: 'SERVO' + (i + 1),
      isServo: true,
      x: 149 + i * 9.5,
      y: 12,
      z: 10.0,
    })),
    { name: 'M4', x: 237, y: 31, z: 12.6 },
    { name: 'M3', x: 237, y: 61, z: 12.6 },
    { name: 'M2', x: 237, y: 91, z: 12.6 },
    { name: 'M1', x: 237, y: 121, z: 12.6 },
    { name: '5V', x: 215, y: 162, z: 12.6 },
    { name: 'GND', x: 231, y: 162, z: 12.6 },
  ]
}

export function getBoardSockets(boardOrId = nkpBoard) {
  const board = getBoardById(boardOrId)
  return board.id === 'nkp_v2' ? nkpV2Sockets() : nkpSockets()
}
