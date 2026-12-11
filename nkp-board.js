// Carrier coordinates in the reference top view, with USB at the bottom.
// Only labeled external signals and the negative supply terminal are wired.
const sensorPorts = [
  {port:'A0',gpio:39,x:43,y:44},
  {port:'A1',gpio:34,x:14,y:44},
  {port:'A2',gpio:32,x:43,y:68},
  {port:'A3',gpio:35,x:14,y:68},
  {port:'A4',gpio:25,x:43,y:92},
  {port:'A5',gpio:33,x:14,y:92},
  {port:'A6',gpio:27,x:43,y:116},
  {port:'A7',gpio:26,x:14,y:116},
  {port:'A8',gpio:13,x:43,y:140}
]
const servoGpios = [23,19,18,5]

export const nkpBoard = {
  title:'NKP_ONE',
  chip:'ESP32 Dev Module',
  color:'#187240',
  power:'6–12 V DC',
  logic:'3.3 V',
  prefix:'GPIO',
  blink:23,
  about:'บอร์ดควบคุมหุ่นยนต์ PrinceBot พร้อมจอ OLED ช่องต่อเซนเซอร์และเซอร์โว',
  source:'https://www.princebotshop.com/product/บอร์ด-nkp_one-gyro-sensor/11000585830000032',
  pins:{
    ...Object.fromEntries(sensorPorts.map(({port,gpio}) => [
      'GPIO'+gpio,
      (gpio >= 34 ? 'อินพุตเท่านั้น' : 'ดิจิทัล I/O') + ' · ขาสัญญาณช่อง ' + port
    ])),
    ...Object.fromEntries(servoGpios.map((gpio,i) => [
      'GPIO'+gpio, 'ขาสัญญาณ Servo' + (i+1) + ' · ดิจิทัล I/O'
    ])),
    GND:'กราวด์ร่วม · ขั้วลบของช่องจ่ายไฟ'
  }
}

export function nkpSockets() {
  return [
    ...sensorPorts.map(({gpio,x,y}) => ({name:'GPIO'+gpio,x,y,z:12})),
    ...servoGpios.map((gpio,i) => ({name:'GPIO'+gpio,x:227,y:30+7*i,z:14})),
    {name:'GND',x:199,y:159,z:16}
  ]
}
