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

export const portAliases = {
  ...Object.fromEntries(sensorPorts.map(({ port, gpio }) => [port, 'GPIO' + gpio])),
  SERVO1: 'GPIO23',
  SERVO2: 'GPIO19',
  SERVO3: 'GPIO18',
  SERVO4: 'GPIO5',
  M1: 'M1',
  M2: 'M2',
}

export const nkpBoard = {
  title: 'NKP_ONE',
  chip: 'ESP32 Dev Module',
  color: '#187240',
  power: '6–12 V DC / USB-C 5V',
  logic: '3.3 V',
  prefix: 'GPIO',
  blink: 23,
  about: 'บอร์ดควบคุมหุ่นยนต์ PrinceBot พร้อมจอ OLED ช่องต่อเซนเซอร์ JST 2.0 (A0–A8), เซอร์โว, พอร์ตมอเตอร์/ปั๊ม และ USB Type-C',
  source: 'https://www.princebotshop.com/product/บอร์ด-nkp_one-gyro-sensor/11000585830000032',
  pins: {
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

export function nkpSockets() {
  return [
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
