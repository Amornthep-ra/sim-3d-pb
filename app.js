import { createWaterLab, waterReading, waterSketch } from './water-ui.js'
import { createSoilLab, soilReading, soilSketch } from './soil-ui.js'
import { soilAdc } from './soil-simulation.js'
import { compileSketch, resolvePinName, parsePlotterLine, playBeepSound } from './arduino-runtime.js'
import { createLabScene } from './shared-scene.js'
import {
  initCamera, setTopView, cameraScale, visibleWorldBounds, getCameraState, isValidCameraState,
  resetCamera, fitView, zoomOutCamera, selectMode, handActive,
} from './camera.js'
import {initFold} from './fold.js'
import { nkpBoard, nkpSockets, portAliases } from './nkp-board.js'
import { drawNkp } from './nkp-model.js'
import { createNkp3d } from './nkp-three.js'
import {
  PRINCEBOT_PARTS,
  PRINCEBOT_CABLES,
  createPart3d,
  isPrinceBotPart,
  getPartMeta,
} from './parts-three.js'

const $ = id => document.getElementById(id)
const boards = [nkpBoard]
let activeBoard = 0
let openedBoard = -1
let activeBoardView = null
let inspectedPartType = null

const cards = boards.map((board, index) => {
  const button = document.createElement('button')
  button.className = 'card'
  button.type = 'button'
  button.innerHTML = `<span class="board-art"><span class="card-check" aria-hidden="true">✓</span><canvas aria-hidden="true"></canvas></span><span class="card-caption"><strong>${board.title}</strong><small>${board.chip}</small></span>`
  drawNkp(button.querySelector('canvas'))
  button.onclick = () => selectBoard(index)
  $('cards').append(button)
  return button
})

function selectBoard(index) {
  inspectedPartType = null
  activeBoard = index
  cards.forEach((card, i) => card.setAttribute('aria-pressed', i === index))
  const board = boards[index]
  const list = Object.entries(board.pins).map(([pin, role]) => `<li><b>${pin}</b><span>${role}</span></li>`).join('')
  $('board-title').textContent = board.title
  $('board-about').textContent = board.about
  $('board-specs').innerHTML = `<div><small>ไฟเลี้ยงบอร์ด</small><strong>${board.power}</strong></div><div><small>แรงดันลอจิก</small><strong>${board.logic}</strong></div>`
  $('board-pins').innerHTML = list
  $('board-pins').scrollTop = 0
  $('board-source').hidden = false
  $('board-source').href = board.source
  $('start').textContent = 'เริ่มทดลอง'
  activeBoardView?.dispose()
  activeBoardView = createModel(board)
  activeBoardView.setUsbConnected?.(true)
  $('board-model').replaceChildren(activeBoardView.element)
  $('view-front').onclick = () => activeBoardView?.setView(14, -12)
  $('view-back').onclick = () => activeBoardView?.setView(14, 168)
  $('reset-board').onclick = activeBoardView.reset
  $('board-dialog').showModal()
}

function inspectPart3d(type) {
  const meta = getPartMeta(type)
  if (!meta) return
  inspectedPartType = Object.hasOwn(PRINCEBOT_PARTS, type) ? type : null
  $('board-title').textContent = meta.label
  $('board-about').textContent = meta.description
  $('board-specs').innerHTML = `<div><small>ประเภทอุปกรณ์</small><strong>${meta.category}</strong></div><div><small>การเชื่อมต่อ</small><strong>${meta.pins.join(' / ')}</strong></div>`
  $('board-pins').innerHTML = (meta.pinDetails ?? meta.pins.map(p => [p, meta.shortLabel]))
    .map(([pin, desc]) => `<li><b>${pin}</b><span>${desc}</span></li>`).join('')
  $('board-pins').scrollTop = 0
  $('board-source').hidden = true
  $('start').textContent = $('lab').hidden
    ? (inspectedPartType ? 'เปิดห้องทดลองพร้อมอุปกรณ์นี้' : 'เปิดห้องทดลองเพื่อใช้งานสายนี้')
    : 'ปิดหน้าต่าง'
  activeBoardView?.dispose()
  activeBoardView = createModel(type)
  $('board-model').replaceChildren(activeBoardView.element)
  $('view-front').onclick = () => activeBoardView?.setView(12, -10)
  $('view-back').onclick = () => activeBoardView?.setView(12, 170)
  $('reset-board').onclick = activeBoardView.reset
  $('board-dialog').showModal()
}

$('board-dialog').addEventListener('close', () => {
  activeBoardView?.dispose()
  activeBoardView = null
})
$('start').onclick = () => {
  const partToAdd = inspectedPartType
  const wasInLab = !$('lab').hidden
  $('board-dialog').close()
  if (wasInLab) return
  openLab()
  if (partToAdd) {
    const unit = addUnit(partToAdd)
    renderSignals()
    unit.visual.focus()
  }
}
$('guide').onclick = () => $('help').showModal()
let manualReturn = 'picker'

function openManual() {
  manualReturn = !$('lab').hidden ? 'lab' : 'picker'
  $('picker').hidden = true
  $('lab').hidden = true
  $('manual').hidden = false
  document.querySelector('footer')?.setAttribute('hidden', '')
  window.scrollTo(0, 0)
  history.replaceState(null, '', '#manual')
  $('back-to-lab').focus()
}

function closeManual() {
  $('manual').hidden = true
  if (manualReturn === 'lab') $('lab').hidden = false
  else $('picker').hidden = false
  document.querySelector('footer')?.removeAttribute('hidden')
  history.replaceState(null, '', manualReturn === 'lab' ? '#lab' : '#')
}

$('open-manual').onclick = openManual
$('picker-open-manual').onclick = openManual
$('back-to-lab').onclick = closeManual

function activateManualPoint(number) {
  document.querySelectorAll('[data-guide]').forEach(element => {
    element.classList.toggle('active', element.dataset.guide === String(number))
  })
  document.querySelector(`.manual-point[data-guide="${number}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
document.querySelectorAll('[data-guide]').forEach(element => {
  element.addEventListener('click', event => {
    event.stopPropagation()
    activateManualPoint(element.dataset.guide)
  })
})
$('oled-close')?.addEventListener('click', () => $('oled-dialog').close())
$('oled-clear')?.addEventListener('click', () => {
  oledBuffer = []
  units[0]?.model.setOledLines?.([])
  updateOledPopup()
})
setTimeout(() => $('welcome').remove(), 1400)

const world = $('world')
let labScene
const components = {
  tank: { label: 'ถังน้ำ', pins: [] },
  pot: { label: 'กระถางต้นไม้', pins: [] },
  light_source: { label: 'ไฟฉาย', pins: [] },
  climate_chamber: { label: 'ห้องจำลองสภาพอากาศ', pins: [] },
  ir_object: { label: 'วัตถุจำลองการตรวจจับ', pins: [] },
  ...Object.fromEntries(
    Object.entries(PRINCEBOT_PARTS).map(([key, part]) => [key, {
      label: part.label,
      shortLabel: part.shortLabel,
      pins: part.pins,
      connector: part.connector,
      princebot: true,
    }]),
  ),
  led: { label: 'LED', pins: ['A', 'K'] },
  resistor: { label: 'ตัวต้านทาน 220 Ω', pins: ['1', '2'] },
  switch: { label: 'สวิตช์', pins: ['1', '2'] },
  sensor: { label: 'DHT22', pins: ['VCC', 'DATA', 'NC', 'GND'] },
  servo: { label: 'Servo Motor', shortLabel: 'Servo', pins: ['SERVO'], connector: 'servo', hint: 'สาย Servo 3-pin (SERVO 1–4)' },
  ic: { label: 'IC 74HC00', pins: ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC'] },
  home: { label: 'Home', shortLabel: 'Home', pins: [], prop: true, hint: 'โมเดลบ้าน 3D' },
}

const SKETCH_PRESETS = [
  {
    name: 'ตัวอย่างโค้ด: ปุ่ม SW1 + Knob บน OLED',
    code: `int count = 0;
int lastButton = 0;

void setup() {
  oled.clear();
  oled.println("SW1 & KNOB READY");
}

void loop() {
  int now = digitalRead(15);
  if (now == 1 && lastButton == 0) {
    count = count + 1;
  }
  lastButton = now;
  oled.clear();
  oled.println("SW1 Press: " + count);
  oled.println("Knob: " + knobRead());
  delay(50);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: ไฟกะพริบ (Blink GPIO13)',
    code: `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: สวิตช์คุม LED',
    code: `// ต่อสวิตช์ระหว่าง GPIO13 กับ GND และ LED ผ่านตัวต้านทานที่ GPIO23
void setup() {
  pinMode(13, INPUT_PULLUP);
  pinMode(23, OUTPUT);
}

void loop() {
  digitalWrite(23, !digitalRead(13));
  delay(20);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: หมุน Servo 0°–180° (SERVO1 / GPIO23)',
    code: `// เสียบสาย Servo 3-pin (เหลือง–แดง–ดำ) จาก Servo Motor เข้าช่อง SERVO1 (GPIO23)
#include <Servo.h>
Servo myServo;

void setup() {
  myServo.attach(23);
}

void loop() {
  myServo.write(0);
  delay(500);
  myServo.write(90);
  delay(500);
  myServo.write(180);
  delay(500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: ควบคุม Relay RM01 (A2) ตัดต่ออุปกรณ์',
    code: `// ต่อสาย JST 2.0: Relay RM01 ↔ พอร์ต A2 (GPIO32)
// ต่อสายจัมเปอร์: 5V ↔ C, NO ↔ ขั้วบวก (+) ปั๊มน้ำ/LED, ขั้วลบ (-) ↔ GND
void setup() {
  Serial.begin(115200);
  pinMode(A2, OUTPUT);
}

void loop() {
  digitalWrite(A2, HIGH);
  Serial.println("Relay ON (C <-> NO)");
  delay(1500);
  digitalWrite(A2, LOW);
  Serial.println("Relay OFF (C <-> NC)");
  delay(1500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: อ่านค่า DHT22 แสดงผล Serial',
    code: `// ต่อ VCC, GND และ DATA ของ DHT22 เข้ากับบอร์ด (ตัวอย่างใช้ DATA ที่ GPIO13)
void setup() {
  Serial.begin(115200);
}

void loop() {
  Serial.print("อุณหภูมิ: ");
  Serial.println(dhtReadTemp(13));
  Serial.print("ความชื้น: ");
  Serial.println(dhtReadHumid(13));
  delay(1000);
}`,
  },
  {
    probeType: 'soil01',
    name: 'ตัวอย่างโค้ด: รดน้ำอัตโนมัติ (Soil01 A0 → ปั๊มน้ำ M1)',
    code: `// ต่อสาย JST 2.0: Soil01 ↔ พอร์ต A0
// ต่อสายจัมเปอร์: ปั๊มน้ำ (+) ↔ M1, (-) ↔ GND
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
}

void loop() {
  int soil = analogRead(A0);
  Serial.println(soil);
  if (soil < 1800) {
    digitalWrite(M1, HIGH);
    Serial.println("ดินแห้ง -> เปิดปั๊มน้ำ");
  } else {
    digitalWrite(M1, LOW);
    Serial.println("ดินชื้น -> ปิดปั๊มน้ำ");
  }
  delay(800);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: วัดแสงอัตโนมัติ (LDR01 A0 → GPIO23)',
    code: `// ต่อสาย JST 2.0: LDR01 ↔ พอร์ต A0
// ต่อ LED ผ่านตัวต้านทานเข้ากับ GPIO23 และ GND
void setup() {
  Serial.begin(115200);
  pinMode(23, OUTPUT);
}

void loop() {
  int light = analogRead(A0);
  Serial.println(light);
  if (light < 1500) {
    digitalWrite(23, HIGH);
    Serial.println("มืด -> เปิดไฟ");
  } else {
    digitalWrite(23, LOW);
    Serial.println("สว่าง -> ปิดไฟ");
  }
  delay(600);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: IR Sensor ตรวจจับวัตถุ (DO → A2)',
    code: `// ต่อสายจัมเปอร์: IR VCC↔5V, GND↔GND, DO↔GPIO32(A2)
void setup() {
  Serial.begin(115200);
  pinMode(A2, INPUT);
  pinMode(23, OUTPUT);
}

void loop() {
  int detected = digitalRead(A2);
  if (detected == 0) {
    digitalWrite(23, HIGH);
    Serial.println("ตรวจพบวัตถุ/เปลวไฟ!");
  } else {
    digitalWrite(23, LOW);
    Serial.println("ปกติ");
  }
  delay(500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: อ่านค่า DHT11 (JST → A0)',
    code: `// ต่อสาย JST 2.0: DHT11 ↔ พอร์ต A0
void setup() {
  Serial.begin(115200);
}

void loop() {
  float temp = dhtReadTemp(A0);
  float humid = dhtReadHumid(A0);
  Serial.println(temp);
  Serial.println(humid);
  delay(1000);
}`,
  },
  {
    probeType: 'ds18b20',
    name: 'ตัวอย่างโค้ด: วัดอุณหภูมิในน้ำ DS18B20 (JST → A0)',
    code: `// ต่อสาย JST 2.0: DS18B20 (WT02) ↔ พอร์ต A0
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
}

void loop() {
  float waterTemp = ds18b20Read(A0);
  Serial.println(waterTemp);
  if (waterTemp > 35) {
    digitalWrite(M1, HIGH);
    Serial.println("น้ำร้อน -> เปิดปั๊มระบาย");
  } else {
    digitalWrite(M1, LOW);
  }
  delay(800);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: คำสั่ง NKP_ONE แท้ (knob + servo + for + beep)',
    code: `#include <NKP_ONE.h>
#define SERVO_CH 1

void sweepServo(int stepDeg) {
  for (int deg = 0; deg <= 180; deg += stepDeg) {
    servo(SERVO_CH, deg);
    oled.clear();
    oled.println("NKP_ONE Sweep");
    oled.println("Angle: " + deg);
    oled.println("Knob : " + knob(100) + "%");
    Serial.println("Angle:" + deg + " Knob:" + knob(100));
    delay(250);
  }
}

void setup() {
  NKP_ONE();
  beep(880, 120);
}

void loop() {
  int val = knob(180);
  servo(SERVO_CH, val);
  oled.clear();
  oled.println("Knob -> Servo1");
  oled.println("Angle: " + val + " deg");
  oled.println("Press SW1 to Sweep");
  Serial.println("Knob:" + knob() + " Angle:" + val);
  if (SW1() == 1) {
    beep(1200, 100);
    sweepServo(45);
  }
  delay(200);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: Serial Monitor 2 ทาง + กราฟสด (Plotter)',
    code: `// พิมพ์ ON หรือ OFF ในช่องส่งข้อความใต้ Serial Monitor
// แล้วสลับไปแท็บ "กราฟสด" เพื่อดูกราฟค่า A0 และ Knob แบบเรียลไทม์
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
  Serial.println("พิมพ์ ON / OFF หรือ BEEP เพื่อสั่งบอร์ด");
}

void loop() {
  if (Serial.available() > 0) {
    String cmd = Serial.readString();
    cmd.trim();
    if (cmd == "ON" || cmd == "on") {
      digitalWrite(M1, HIGH);
      beep(1000, 120);
      Serial.println("รับคำสั่ง ON -> เปิด M1 แล้ว");
    } else if (cmd == "OFF" || cmd == "off") {
      digitalWrite(M1, LOW);
      beep(520, 120);
      Serial.println("รับคำสั่ง OFF -> ปิด M1 แล้ว");
    } else if (cmd == "BEEP" || cmd == "beep") {
      beep(1320, 160);
      Serial.println("BEEP!");
    } else {
      Serial.println("ได้รับข้อความ: " + cmd);
    }
  }
  int a0 = analog(0);
  int k = knob();
  Serial.println("A0:" + a0 + " Knob:" + k);
  delay(350);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: Ultrasonic HC-SR04 วัดระยะ + Buzzer แจ้งเตือน',
    code: `// ต่อ HC-SR04: VCC -> 5V, GND -> GND, TRIG -> GPIO23, ECHO -> GPIO19
// ต่อ Buzzer: (+) -> M1, (-) -> GND
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
}

void loop() {
  int dist = ultrasonicRead(23, 19);
  Serial.println("Distance:" + dist);
  oled.clear();
  oled.println("HC-SR04 SONAR");
  oled.println("Dist: " + dist + " cm");
  if (dist > 0 && dist < 25) {
    digitalWrite(M1, HIGH);
    oled.println("ALERT: ใกล้เกิน 25cm!");
  } else {
    digitalWrite(M1, LOW);
    oled.println("STATUS: ปลอดภัย");
  }
  delay(350);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: Relay RM01 (A2) คุมพัดลม 5V / มอเตอร์ DC',
    code: `// ต่อ Relay RM01 (JST 2.0) -> A2
// ต่อไฟผ่านรีเลย์: 5V -> C, NO -> พัดลม 5V หรือ DC Motor (+), (-) -> GND
void setup() {
  Serial.begin(115200);
  pinMode(A2, OUTPUT);
}

void loop() {
  int k = knob(100);
  oled.clear();
  oled.println("Knob: " + k + "%");
  if (k >= 50) {
    digitalWrite(A2, HIGH);
    oled.println("RELAY ON -> FAN/MOTOR");
  } else {
    digitalWrite(A2, LOW);
    oled.println("RELAY OFF");
  }
  Serial.println("Knob:" + k);
  delay(300);
}`,
  },
]

SKETCH_PRESETS.push({ ...soilSketch, probeType:'soil01' }, { ...waterSketch, probeType:'ds18b20' })
const presetSelect = $('sketch-preset')
let presetWiring = null
const availableSketches = new Map()

function refreshSketches(ports) {
  const signature = JSON.stringify(ports)
  if (!presetSelect || signature === presetWiring) return
  presetWiring = signature
  const previous = presetSelect.value
  availableSketches.clear()
  const options = []
  SKETCH_PRESETS.forEach((preset, idx) => {
    const connected = ports[preset.probeType]
    for (const port of connected?.length ? connected : [null]) {
      // Substitute only the pin in built-in templates, never the open editor.
      const format = text => port ? text.replace(/\bA[0-8]\b/g, port) : text
      const key = port ? idx + '-' + port : String(idx)
      availableSketches.set(key, format(preset.code))
      options.push(new Option(format(preset.name), key))
    }
  })
  if (presetSelect.options.length && !availableSketches.has(previous)) {
    const prompt = new Option(presetSelect.getAttribute('aria-label'), '')
    prompt.disabled = true
    prompt.selected = true
    options.unshift(prompt)
  }
  presetSelect.replaceChildren(...options)
  if (availableSketches.has(previous)) presetSelect.value = previous
}
refreshSketches({soil01:[], ds18b20:[]})
if (presetSelect) {
  presetSelect.onchange = () => {
    const code = availableSketches.get(presetSelect.value)
    if (!code) return
    $('code').value = code
    $('code').dispatchEvent(new Event('input'))
  }
}

let units = []
let connections = [] // Array of { a, b, kind: 'wire' | 'jst', color?: string, points?: Array<{x:number,y:number}> }
const environmentState = { light:55, temp:26, humid:60, distance:15 }
let nextUnit = 0
let pendingPin = null
let movingWire = null
let pendingWaypoints = []
let pendingCursor = null
let jstMode = false
let servoMode = false
let usbConnected = true
let selectedUnit = null
let selectedWire = -1
let timer = null
let running = false
let ledSafetyWarningShown = false
let modes = {}
let outputs = {}
let oledBuffer = []
let sw1Pressed = false
let knobValue = 2048
let powerOn = true
let ioWaitConsoleShown = false

function drawFittedOledLine(ctx, rawText, x, y, maxWidth, baseSize = 26, minSize = 14) {
  const text = String(rawText ?? '')
  let size = baseSize
  ctx.font = `bold ${size}px monospace`
  const measured = ctx.measureText(text).width
  if (measured > maxWidth) {
    size = Math.max(minSize, Math.floor(size * (maxWidth / measured)))
    ctx.font = `bold ${size}px monospace`
    while (size > minSize && ctx.measureText(text).width > maxWidth) {
      size -= 1
      ctx.font = `bold ${size}px monospace`
    }
  }
  ctx.fillText(text, x, y, maxWidth)
}

function drawOledToCanvas(canvas) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#071525'
  ctx.fillRect(0, 0, w, h)
  if (!powerOn || !usbConnected) return
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#57dfbd'
  ctx.font = 'bold 30px monospace'
  ctx.fillText('NKP_ONE OLED', 20, 34)
  ctx.strokeStyle = '#1f536e'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(18, 56)
  ctx.lineTo(w - 18, 56)
  ctx.stroke()
  ctx.fillStyle = '#e0f7ff'
  const lines = oledBuffer.length ? oledBuffer.slice(-3) : ['USB-C: READY', 'JST A0-A8 OK', 'Press Run']
  const maxWidth = w - 40
  lines.forEach((text, index) => {
    drawFittedOledLine(ctx, text, 20, 102 + index * 52, maxWidth, 26, 13)
  })
}

function updateOledPopup() {
  drawOledToCanvas($('oled-popup-canvas'))
  drawOledToCanvas($('oled-mini-canvas'))
  if ($('oled-power-status')) $('oled-power-status').textContent = `Power: ${powerOn ? 'ON' : 'OFF'}`
  if ($('oled-usb-status')) $('oled-usb-status').textContent = `USB: ${usbConnected ? 'เสียบอยู่' : 'ถอดอยู่'}`
  if ($('oled-sw1-status')) $('oled-sw1-status').textContent = `SW1: ${sw1Pressed ? 'กด' : 'ปล่อย'}`
  if ($('oled-knob-status')) $('oled-knob-status').textContent = `Knob: ${knobValue}`
  if ($('oled-run-status')) $('oled-run-status').textContent = `Run: ${running ? 'กำลังรัน' : 'พร้อม'}`
  if ($('oled-inline-meta')) {
    $('oled-inline-meta').textContent = `Power: ${powerOn ? 'ON' : 'OFF'} · USB: ${usbConnected ? 'เสียบอยู่' : 'ถอดอยู่'} · SW1: ${sw1Pressed ? 'กด' : 'ปล่อย'} · Knob: ${knobValue}`
  }
}

function openLargeOled() {
  updateOledPopup()
  if ($('oled-dialog') && !$('oled-dialog').open) $('oled-dialog').showModal()
}
$('open-oled-top')?.addEventListener('click', openLargeOled)
$('expand-oled-inline')?.addEventListener('click', openLargeOled)
$('oled-mini-canvas')?.addEventListener('click', openLargeOled)

let activeOutputTab = 'console'
let serialRxBuffer = ''
const PLOTTER_COLORS = ['#57dfbd', '#38bdf8', '#facc15', '#fb7185', '#c084fc', '#fb923c']
const PLOTTER_MAX_POINTS = 80
const plotterSeries = new Map()

function clearPlotter() {
  plotterSeries.clear()
  drawPlotter()
}

function pushPlotterSample(text) {
  const sample = parsePlotterLine(text)
  if (!sample) return
  for (const [label, value] of Object.entries(sample)) {
    if (!plotterSeries.has(label)) {
      if (plotterSeries.size >= PLOTTER_COLORS.length) continue
      plotterSeries.set(label, {
        color: PLOTTER_COLORS[plotterSeries.size % PLOTTER_COLORS.length],
        values: [],
      })
    }
    const series = plotterSeries.get(label)
    series.values.push(value)
    if (series.values.length > PLOTTER_MAX_POINTS) series.values.shift()
  }
  if (activeOutputTab === 'plotter') drawPlotter()
}

function drawPlotter() {
  const canvas = $('plotter-canvas')
  const legend = $('plotter-legend')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#071322'
  ctx.fillRect(0, 0, w, h)

  if (!plotterSeries.size) {
    if (legend) legend.textContent = 'รอข้อมูลตัวเลขจาก Serial.println(...)'
    ctx.fillStyle = '#64748b'
    ctx.font = 'bold 16px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('ยังไม่มีข้อมูลกราฟ · กด Run แล้วพิมพ์ค่าตัวเลขใน Serial', w / 2, h / 2)
    return
  }

  let minVal = Infinity
  let maxVal = -Infinity
  let maxLen = 1
  for (const s of plotterSeries.values()) {
    maxLen = Math.max(maxLen, s.values.length)
    for (const v of s.values) {
      if (v < minVal) minVal = v
      if (v > maxVal) maxVal = v
    }
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return
  if (minVal === maxVal) {
    minVal -= 10
    maxVal += 10
  } else {
    const pad = (maxVal - minVal) * 0.12
    minVal -= pad
    maxVal += pad
  }

  const padL = 52
  const padR = 14
  const padT = 14
  const padB = 18
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  // Horizontal grid + Y-axis labels
  ctx.strokeStyle = '#182b44'
  ctx.lineWidth = 1
  ctx.fillStyle = '#7b93b0'
  ctx.font = 'bold 12px monospace'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4
    const y = padT + frac * plotH
    const val = maxVal - frac * (maxVal - minVal)
    ctx.beginPath()
    ctx.moveTo(padL, y)
    ctx.lineTo(w - padR, y)
    ctx.stroke()
    ctx.fillText(Math.abs(val) >= 100 ? String(Math.round(val)) : val.toFixed(1), padL - 6, y)
  }

  // Draw series lines & latest value dot (right-aligned to live edge)
  for (const s of plotterSeries.values()) {
    const vals = s.values
    if (!vals.length) continue
    const offset = maxLen - vals.length
    ctx.strokeStyle = s.color
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.beginPath()
    vals.forEach((v, idx) => {
      const x = padL + (maxLen === 1 ? plotW : ((offset + idx) / (maxLen - 1)) * plotW)
      const y = padT + (1 - (v - minVal) / (maxVal - minVal)) * plotH
      if (idx === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    const lastV = vals[vals.length - 1]
    const lastX = padL + plotW
    const lastY = padT + (1 - (lastV - minVal) / (maxVal - minVal)) * plotH
    ctx.fillStyle = s.color
    ctx.beginPath()
    ctx.arc(lastX, lastY, 4, 0, Math.PI * 2)
    ctx.fill()
  }

  if (legend) {
    legend.replaceChildren()
    for (const [label, s] of plotterSeries.entries()) {
      const last = s.values.at(-1)
      const tag = document.createElement('span')
      tag.className = 'plotter-tag'
      const sw = document.createElement('span')
      sw.className = 'plotter-swatch'
      sw.style.background = s.color
      const txt = document.createElement('span')
      txt.textContent = `${label}: ${Number.isInteger(last) ? last : last.toFixed(1)}`
      tag.append(sw, txt)
      legend.append(tag)
    }
  }
}

function sendSerialInput() {
  const input = $('serial-input')
  if (!input) return
  const text = input.value
  if (!text.length) return
  input.value = ''
  serialRxBuffer += text + '\n'
  const output = $('console')
  if (output) {
    output.textContent = [...output.textContent.split('\n').slice(-24), '> ' + text].join('\n')
    output.scrollTop = output.scrollHeight
  }
}
$('serial-send')?.addEventListener('click', sendSerialInput)
$('serial-input')?.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault()
    sendSerialInput()
  }
})
$('plotter-clear')?.addEventListener('click', clearPlotter)

function setOutputTab(tab) {
  activeOutputTab = tab
  const isConsole = tab === 'console'
  const isOled = tab === 'oled'
  const isPlotter = tab === 'plotter'
  $('out-tab-console')?.setAttribute('aria-selected', String(isConsole))
  $('out-tab-oled')?.setAttribute('aria-selected', String(isOled))
  $('out-tab-plotter')?.setAttribute('aria-selected', String(isPlotter))
  if ($('out-pane-console')) $('out-pane-console').hidden = !isConsole
  if ($('out-pane-oled')) $('out-pane-oled').hidden = !isOled
  if ($('out-pane-plotter')) $('out-pane-plotter').hidden = !isPlotter
  if (isOled) updateOledPopup()
  if (isPlotter) drawPlotter()
}
$('out-tab-console')?.addEventListener('click', () => setOutputTab('console'))
$('out-tab-oled')?.addEventListener('click', () => setOutputTab('oled'))
$('out-tab-plotter')?.addEventListener('click', () => setOutputTab('plotter'))
let restoringState = false
let editorExpanded = true
let saveTimer = null
let activeWireColor = '#38bdf8'
let pendingWireColor = '#38bdf8'
let shortedWireIndices = new Set()
let currentDiagnostics = []
const WIRE_COLORS = [
  { hex: '#ef4444', label: 'แดง (VCC / 5V)' },
  { hex: '#1f2937', label: 'ดำ (GND)' },
  { hex: '#38bdf8', label: 'ฟ้า (สัญญาณ)' },
  { hex: '#22c55e', label: 'เขียว' },
  { hex: '#eab308', label: 'เหลือง' },
  { hex: '#f97316', label: 'ส้ม' },
  { hex: '#a855f7', label: 'ม่วง' },
  { hex: '#e2e8f0', label: 'ขาว' },
]
const historyStack = []
let historyIndex = -1
const MAX_HISTORY = 40
const STORAGE_KEY = 'circuit-by-prince-bot-lab-v1'

function reportPersistenceError(error) {
  console.error('Unable to access the saved circuit lab state.', error)
  $('run-state').title = 'ไม่สามารถอ่านหรือบันทึกสถานะห้องทดลองได้'
}

function validateSavedState(state) {
  if (!state || state.version !== 1 ||
      !Number.isInteger(state.openedBoard) || state.openedBoard < 0 ||
      state.openedBoard >= boards.length ||
      typeof state.code !== 'string' || state.code.length > 20000 ||
      typeof state.editorExpanded !== 'boolean' ||
      !Array.isArray(state.units) || !Array.isArray(state.connections)) {
    throw new Error('รูปแบบไฟล์วงจรไม่ถูกต้องหรือไม่รองรับ')
  }
  const camera = state.camera ?? null
  if (camera !== null && !isValidCameraState(camera)) {
    throw new Error('ตำแหน่งกล้องในไฟล์ไม่ถูกต้อง')
  }

  const ids = new Set()
  const savedUnits = state.units.map(unit => {
    if (!unit || !Number.isSafeInteger(unit.id) || unit.id < 0 || ids.has(unit.id) ||
        (unit.type !== 'board' && !Object.hasOwn(components, unit.type)) ||
        !Number.isFinite(unit.left) || !Number.isFinite(unit.top) ||
        typeof unit.closed !== 'boolean' ||
        (unit.type === 'servo' && unit.servoAngle !== undefined &&
          (!Number.isInteger(unit.servoAngle) || unit.servoAngle < 0 || unit.servoAngle > 180))) {
      throw new Error('พบข้อมูลอุปกรณ์ไม่ถูกต้อง')
    }
    ids.add(unit.id)
    const sim = unit.sim && typeof unit.sim === 'object' ? { ...unit.sim } : {}
    const rotation = unit.rotation && typeof unit.rotation === 'object' &&
      Number.isFinite(unit.rotation.pitch) &&
      Number.isFinite(unit.rotation.yaw) &&
      Number.isFinite(unit.rotation.roll)
      ? { pitch: unit.rotation.pitch, yaw: unit.rotation.yaw, roll: unit.rotation.roll }
      : null
    return {
      id: unit.id,
      type: unit.type,
      left: unit.left,
      top: unit.top,
      closed: unit.closed,
      sim,
      ...(rotation ? { rotation } : {}),
      ...(unit.type === 'servo' ? {servoAngle: unit.servoAngle ?? 90} : {}),
    }
  })

  if (savedUnits.filter(unit => unit.type === 'board').length !== 1) {
    throw new Error('วงจรต้องมีบอร์ดหนึ่งตัว')
  }
  savedUnits.sort((a, b) => a.type === 'board' ? -1 : b.type === 'board' ? 1 : a.id - b.id)

  const pinNames = new Map(savedUnits.map(unit => [
    unit.id,
    new Set(unit.type === 'board'
      ? [...Object.keys(boards[state.openedBoard].pins), ...Object.keys(portAliases)]
      : components[unit.type].pins),
  ]))
  const occupied = new Set()
  const occupiedPumpHost = new Set()
  for (const unit of savedUnits) {
    if (unit.type === 'ds18b20' && unit.sim.tankId != null) {
      const {tankId} = unit.sim
      if (occupied.has(tankId) || !savedUnits.some(u => u.type === 'tank' && u.id === tankId)) {
        throw new Error('ไม่พบถังน้ำหรือมีหัววัดซ้ำ')
      }
      occupied.add(tankId)
    }
    if (unit.type === 'soil01' && unit.sim.potId != null) {
      const potId = unit.sim.potId
      if (occupied.has(potId) || !savedUnits.some(u => u.type === 'pot' && u.id === potId)) {
        throw new Error('ไม่พบกระถางหรือมีหัววัดซ้ำ')
      }
      occupied.add(potId)
    }
    if (unit.type === 'water_pump') {
      if (unit.sim.pumpPotId != null) {
        const pid = unit.sim.pumpPotId
        if (occupiedPumpHost.has(pid) || !savedUnits.some(u => u.type === 'pot' && u.id === pid)) {
          delete unit.sim.pumpPotId
        } else {
          occupiedPumpHost.add(pid)
        }
      }
      if (unit.sim.pumpTankId != null) {
        const tid = unit.sim.pumpTankId
        if (occupiedPumpHost.has(tid) || !savedUnits.some(u => u.type === 'tank' && u.id === tid)) {
          delete unit.sim.pumpTankId
        } else {
          occupiedPumpHost.add(tid)
        }
      }
    }
  }
  const savedConnections = state.connections.map(connection => {
    const rawPair = Array.isArray(connection) ? connection : [connection?.a, connection?.b]
    const kind = !Array.isArray(connection) && ['jst', 'servo'].includes(connection?.kind) ? connection.kind : 'wire'
    if (rawPair.length !== 2) {
      throw new Error('Saved circuit lab contains an invalid wire.')
    }
    const endpoints = rawPair.map(endpoint => {
      if (!endpoint || !Number.isSafeInteger(endpoint.unitId) ||
          typeof endpoint.name !== 'string' ||
          !pinNames.get(endpoint.unitId)?.has(endpoint.name)) {
        throw new Error('สายไฟเชื่อมกับพินที่ไม่มีอยู่')
      }
      return { unitId: endpoint.unitId, name: endpoint.name }
    })
    if (endpoints[0].unitId === endpoints[1].unitId &&
        endpoints[0].name === endpoints[1].name) {
      throw new Error('สายไฟเชื่อมปลายเดียวกัน')
    }
    const color = !Array.isArray(connection) && typeof connection?.color === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(connection.color)
      ? connection.color
      : undefined
    const points = !Array.isArray(connection) && Array.isArray(connection?.points)
      ? connection.points
        .filter(pt => pt && Number.isFinite(pt.x) && Number.isFinite(pt.y))
        .slice(0, 24)
        .map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) }))
      : []
    return { a: endpoints[0], b: endpoints[1], kind, ...(color ? { color } : {}), points }
  })

  return {
    openedBoard: state.openedBoard,
    units: savedUnits,
    connections: savedConnections,
    code: state.code,
    editorExpanded: state.editorExpanded,
    usbConnected: typeof state.usbConnected === 'boolean' ? state.usbConnected : true,
    environment: state.environment && typeof state.environment === 'object' ? state.environment : null,
    camera,
  }
}

function readSavedState() {
  let raw
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    reportPersistenceError(error)
    return null
  }
  if (raw === null) return null
  try {
    return validateSavedState(JSON.parse(raw))
  } catch (error) {
    reportPersistenceError(error)
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
    return null
  }
}

function serializeState() {
  return {
    version: 1,
    openedBoard,
    units: units.map(unit => ({
      id: unit.id,
      type: unit.type,
      left: unit.element.offsetLeft,
      top: unit.element.offsetTop,
      closed: unit.closed,
      sim: unit.type === 'water_pump'
        ? {
            ...(unit.sim ?? {}),
            ...(unit.dockedPot ? { pumpPotId: unit.dockedPot.id } : {}),
            ...(unit.dockedTank ? { pumpTankId: unit.dockedTank.id } : {}),
          }
        : unit.boundTank ? { ...unit.sim, tankId: unit.boundTank.id }
        : unit.boundPot ? { ...unit.sim, potId: unit.boundPot.id }
        : unit.boundLightSource ? { ...unit.sim, lightSourceId: unit.boundLightSource.id }
        : unit.boundClimateChamber ? { ...unit.sim, climateChamberId: unit.boundClimateChamber.id }
        : unit.boundIrTarget ? { ...unit.sim, irTargetId: unit.boundIrTarget.id }
        : unit.boundLdr ? { ...unit.sim, ldrId: unit.boundLdr.id }
        : unit.boundDht ? { ...unit.sim, dhtId: unit.boundDht.id }
        : unit.boundIrSensor ? { ...unit.sim, irSensorId: unit.boundIrSensor.id }
        : unit.sim ?? {},
      rotation: unit.model.getAngles?.(),
      ...(unit.type === 'servo' ? {servoAngle: unit.servoAngle} : {}),
    })),
    connections: connections.map(conn => ({
      a: { unitId: conn.a.unit.id, name: conn.a.name },
      b: { unitId: conn.b.unit.id, name: conn.b.name },
      kind: conn.kind,
      ...(conn.color ? { color: conn.color } : {}),
      ...(conn.points?.length ? { points: conn.points.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) } : {}),
    })),
    code: $('code').value,
    editorExpanded,
    usbConnected,
    environment: { ...environmentState },
    camera: getCameraState(),
  }
}

function updateHistoryButtons() {
  const undoBtn = $('undo-btn')
  const redoBtn = $('redo-btn')
  if (undoBtn) undoBtn.disabled = historyIndex <= 0
  if (redoBtn) redoBtn.disabled = historyIndex < 0 || historyIndex >= historyStack.length - 1
}

function pushHistory() {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  const snapshot = JSON.stringify(serializeState())
  if (historyStack[historyIndex] === snapshot) return
  historyStack.splice(historyIndex + 1)
  historyStack.push(snapshot)
  if (historyStack.length > MAX_HISTORY) historyStack.shift()
  historyIndex = historyStack.length - 1
  updateHistoryButtons()
}

function applyHistorySnapshot(rawSnapshot) {
  if (!rawSnapshot) return
  let parsed
  try {
    parsed = validateSavedState(JSON.parse(rawSnapshot))
  } catch {
    return
  }
  stop()
  cancelPin()
  restoringState = true
  try {
    applyEnvironmentState(parsed.environment)
    for (const unit of units) disposeUnit(unit)
    units = []
    connections = []
    syncControlsPanel()
    clearSelection()
    nextUnit = 0
    for (const savedUnit of parsed.units) addUnit(savedUnit.type, savedUnit)
    nextUnit = Math.max(...units.map(unit => unit.id)) + 1
    soilLab.restore()
    waterLab.restore()
    restorePumpDocks()
    restoreEnvironmentBindings()
    const unitsById = new Map(units.map(unit => [unit.id, unit]))
    connections = parsed.connections.map(({ a, b, kind, color, points }) => {
      const first = unitsById.get(a.unitId)?.pins[a.name]
      const second = unitsById.get(b.unitId)?.pins[b.name]
      if (!first || !second) throw new Error('Unable to restore wire.')
      return { a: first, b: second, kind, ...(color ? { color } : {}), points: points ?? [] }
    })
    usbConnected = parsed.usbConnected
    updateUsbUi()
    $('code').value = parsed.code
    $('code').dispatchEvent(new Event('input'))
    drawWires()
    syncEnvironmentUnits()
    renderSignals()
  } finally {
    restoringState = false
  }
  saveState()
  updateHistoryButtons()
}

function undo() {
  if (historyIndex <= 0) return
  historyIndex--
  applyHistorySnapshot(historyStack[historyIndex])
}

function redo() {
  if (historyIndex < 0 || historyIndex >= historyStack.length - 1) return
  historyIndex++
  applyHistorySnapshot(historyStack[historyIndex])
}

$('undo-btn')?.addEventListener('click', undo)
$('redo-btn')?.addEventListener('click', redo)

function saveState(recordHistory = true) {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  const state = serializeState()
  if (recordHistory) pushHistory()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    reportPersistenceError(error)
  }
}

function scheduleSave() {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveState, 180)
}

function clearSavedState() {
  clearTimeout(saveTimer)
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (error) {
    reportPersistenceError(error)
  }
}

window.addEventListener('pagehide', saveState)

function updateUsbUi() {
  const btn = $('usb-toggle')
  if (btn) {
    btn.setAttribute('aria-pressed', String(usbConnected))
    btn.textContent = usbConnected ? 'USB Type-C: เสียบอยู่' : 'USB Type-C: ถอดออก'
  }
  const boardUnit = units[0]
  boardUnit?.model.setUsbConnected?.(usbConnected)
  if (!usbConnected && running) {
    stop()
    log('ถอดสาย USB Type-C แล้ว — หยุดการจำลอง')
  }
  renderSignals()
  updateOledPopup()
}

$('usb-toggle').onclick = () => {
  usbConnected = !usbConnected
  updateUsbUi()
  $('circuit-tip').textContent = usbConnected
    ? 'เสียบสาย USB Type-C เข้าพอร์ต NKP_ONE แล้ว (จ่ายไฟ + เชื่อม Serial พร้อมใช้งาน)'
    : 'ถอดสาย USB Type-C ออกแล้ว — กดปุ่ม USB Type-C อีกครั้งเพื่อเสียบกลับ'
  scheduleSave()
}

function setJstMode(active) {
  jstMode = active
  world.classList.toggle('jst-mode', active)
  $('jst-toggle').setAttribute('aria-pressed', String(active))
  if (active) {
    setServoMode(false)
    $('wire-toggle').setAttribute('aria-pressed', 'false')
    $('circuit-tip').textContent = 'โหมดสาย JST 2.0 3-pin: คลิกพอร์ต A0–A8 ของบอร์ด และคลิกช่อง JST 2.0 ของเซนเซอร์เพื่อเสียบสาย 3 เส้น'
  }
}

$('jst-toggle').onclick = () => {
  selectMode()
  if (jstMode) {
    cancelPin()
  } else {
    cancelPin()
    setJstMode(true)
  }
}

function setServoMode(active) {
  servoMode = active
  world.classList.toggle('servo-mode', active)
  $('servo-cable-toggle')?.setAttribute('aria-pressed', String(active))
  if (active) {
    if (jstMode) {
      jstMode = false
      world.classList.remove('jst-mode')
      $('jst-toggle').setAttribute('aria-pressed', 'false')
    }
    $('wire-toggle').setAttribute('aria-pressed', 'false')
    $('circuit-tip').textContent = 'โหมดสาย Servo 3-pin (เหลือง–แดง–ดำ): คลิกช่อง SERVO 1–4 บนบอร์ด และคลิกหัวต่อ SERVO ของ Servo Motor'
  }
}

$('servo-cable-toggle')?.addEventListener('click', () => {
  selectMode()
  if (servoMode) {
    cancelPin()
  } else {
    cancelPin()
    setServoMode(true)
  }
})

function disposeUnit(unit) {
  unit.model.dispose()
  unit.element.remove()
  unit.controlCard?.remove()
}

function openLab(restoredState = null) {
  const board = boards[activeBoard]
  $('lab').inert = false
  const controlsPanel = $('controls-panel')
  if (controlsPanel) {
    controlsPanel.inert = false
  }
  const isNewLab = openedBoard !== activeBoard
  if (isNewLab) {
    units.forEach(disposeUnit)
    units = []
    connections = []
    syncControlsPanel()
    openedBoard = activeBoard
    clearSelection()
    nextUnit = 0
  }
  $('lab-board').textContent = board.title
  $('picker').hidden = true
  $('lab').hidden = false
  setControlsFolded(true)
  if (!labScene) {
    labScene = createLabScene(world)
    new ResizeObserver(drawWires).observe(world.parentElement)
  }
  updateViewToggle()

  if (isNewLab) {
    if (!restoredState) resetCamera()
    if (restoredState) {
      try {
        applyEnvironmentState(restoredState.environment)
        for (const savedUnit of restoredState.units) addUnit(savedUnit.type, savedUnit)
        nextUnit = Math.max(...units.map(unit => unit.id)) + 1
        soilLab.restore()
        waterLab.restore()
        restoreEnvironmentBindings()
        const unitsById = new Map(units.map(unit => [unit.id, unit]))
        connections = restoredState.connections.map(({ a, b, kind, color, points }) => {
          const first = unitsById.get(a.unitId)?.pins[a.name]
          const second = unitsById.get(b.unitId)?.pins[b.name]
          if (!first || !second) throw new Error('Unable to restore a wire to its saved pins.')
          return { a: first, b: second, kind, ...(color ? { color } : {}), points: points ?? [] }
        })
        usbConnected = restoredState.usbConnected
        updateUsbUi()
        $('code').value = restoredState.code
        syncEnvironmentUnits()
      } catch (error) {
        console.error('Unable to restore the saved Lab state. Starting with a fresh board.', error)
        try { localStorage.removeItem(STORAGE_KEY) } catch {}
        for (const unit of units) disposeUnit(unit)
        units = []
        connections = []
        syncControlsPanel()
        clearSelection()
        nextUnit = 0
        addUnit('board')
        usbConnected = true
        updateUsbUi()
        $('code').value = SKETCH_PRESETS[0].code
        if (presetSelect) presetSelect.value = '0'
      }
    } else {
      addUnit('board')
      usbConnected = true
      updateUsbUi()
      $('code').value = SKETCH_PRESETS[0].code
      if (presetSelect) presetSelect.value = '0'
    }
    $('code').dispatchEvent(new Event('input'))
    $('console').textContent = 'เพิ่มเซนเซอร์แล้วกด "สาย JST 2.0" เพื่อเสียบเข้าพอร์ต A0–A8 หรือใช้สายจัมเปอร์ จากนั้นกด Run'
    renderSignals()
  }
  syncControlsPanel()
  updateOledPopup()
  window.scrollTo(0, 0)
  requestAnimationFrame(() => fitView())
  drawWires()
  $('run').focus()
  if (!restoringState) {
    historyStack.length = 0
    historyIndex = -1
    saveState()
  }
}

$('back').onclick = () => {
  const dialog = $('confirm-back-dialog')
  if (dialog && !dialog.open) dialog.showModal()
}

$('confirm-back-cancel')?.addEventListener('click', () => {
  $('confirm-back-dialog')?.close()
})

$('confirm-back-ok')?.addEventListener('click', () => {
  $('confirm-back-dialog')?.close()
  stop()
  activePumpStreams = []
  labScene?.setPumpStreams([])
  updatePumpWaterTimer()
  cancelPin()
  saveState(false)
  $('lab').hidden = true
  $('picker').hidden = false
  clearSavedState()
  openedBoard = -1
  cards[activeBoard]?.focus()
})

function updateViewToggle() {
  const tilted = !getCameraState().topView
  world.classList.toggle('tilted', tilted)
  $('view-toggle').textContent = tilted ? 'มุมมอง 3D' : 'มุมมองด้านบน'
  $('view-toggle').setAttribute('aria-pressed', tilted)
}
$('view-toggle').onclick = () => {
  setTopView(!getCameraState().topView)
  updateViewToggle()
}

let labelsVisible = true
function setLabelsVisible(visible) {
  labelsVisible = visible
  world.classList.toggle('hide-labels', !visible)
  const btn = $('labels-toggle')
  if (btn) {
    btn.setAttribute('aria-pressed', String(visible))
    btn.textContent = visible ? 'ป้ายชื่อ: เปิด' : 'ป้ายชื่อ: ปิด'
  }
}
$('labels-toggle')?.addEventListener('click', () => {
  setLabelsVisible(!labelsVisible)
})

$('wire-toggle').onclick = () => {
  selectMode()
  if ($('wire-toggle').getAttribute('aria-pressed') === 'true') {
    cancelPin()
  } else {
    cancelPin()
    $('wire-toggle').setAttribute('aria-pressed', 'true')
    $('circuit-tip').textContent = 'โหมดสายจัมเปอร์: เลือกพินต้นทางและพินปลายทาง'
  }
}

// Populate Left Smart Drawer component catalog (PrinceBot sensors & pump + basic parts)
let addedBasicDivider = false
let addedPropDivider = false
const pbHeader = document.createElement('div')
pbHeader.className = 'part-menu-divider'
pbHeader.textContent = 'PRINCEBOT 3D PARTS'
$('part-buttons').append(pbHeader)
for (const [type, part] of Object.entries(components)) {
  if (type === 'pot' || type === 'tank' || type === 'light_source' || type === 'climate_chamber' || type === 'ir_object') continue
  if (part.prop && !addedPropDivider) {
    addedPropDivider = true
    const divider = document.createElement('div')
    divider.className = 'part-menu-divider'
    divider.textContent = '3D PROPS'
    $('part-buttons').append(divider)
  } else if (!part.princebot && !part.prop && !addedBasicDivider) {
    addedBasicDivider = true
    const divider = document.createElement('div')
    divider.className = 'part-menu-divider'
    divider.textContent = 'BASIC PARTS'
    $('part-buttons').append(divider)
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'drawer-part-card'
  const pinHint = part.hint || (part.isJst ? 'JST 2.0 (A0–A8)' : (part.pins?.length ? part.pins.join(' · ') : '3D Model'))
  const meta = document.createElement('span')
  meta.className = 'drawer-part-meta'
  const strong = document.createElement('strong')
  strong.textContent = part.label
  const small = document.createElement('small')
  small.textContent = pinHint
  meta.append(strong, small)
  const plus = document.createElement('span')
  plus.className = 'drawer-part-plus'
  plus.setAttribute('aria-hidden', 'true')
  plus.textContent = '+'
  button.append(meta, plus)
  button.onclick = () => {
    selectMode()
    cancelPin()
    const unit = addUnit(type)
    renderSignals()
    unit.visual.focus({preventScroll:true})
  }
  $('part-buttons').append(button)
}

// Populate landing-page 3D Component Showcase (6 hardware + 2 straight ready-to-plug cable previews)
const partCardsEl = $('part-cards')
if (partCardsEl) {
  const showcaseEntries = [
    ...Object.entries(PRINCEBOT_PARTS),
    ...Object.entries(PRINCEBOT_CABLES),
  ]
  if ($('parts-count')) $('parts-count').textContent = `${showcaseEntries.length} อุปกรณ์`
  for (const [type, part] of showcaseEntries) {
    const button = document.createElement('button')
    button.className = 'card'
    button.type = 'button'
    button.innerHTML = `<span class="board-art"><span class="part-card-preview"></span></span><span class="card-caption"><strong>${part.label}</strong><small>${part.category}</small></span>`
    const previewModel = createModel(type)
    previewModel.element.tabIndex = -1
    previewModel.setView(16, -16)
    button.querySelector('.part-card-preview').append(previewModel.element)
    button.onclick = () => inspectPart3d(type)
    partCardsEl.append(button)
  }
}

function attachBoardPins(unit, board) {
  const overlay = unit.visual.querySelector('.model-object')
  for (const { name, port, isJst = false, isServo = false, x, y, z = 8 } of nkpSockets()) {
    const pin = document.createElement('button')
    const classes = ['pin', 'board-pin']
    if (isJst) classes.push('jst-socket')
    if (isServo) classes.push('servo-socket')
    pin.className = classes.join(' ')
    const displayLabel = port ? `${port} (${name})` : name
    pin.dataset.name = displayLabel
    pin.type = 'button'
    pin.textContent = displayLabel
    pin.setAttribute('aria-label', board.title + ' ' + displayLabel)
    pin.title = displayLabel + ' · ' + board.pins[name]
    pin.style.transform = 'translate(-50%,-50%)'
    const socket = { unit, name, port, isJst, isServo, element: pin, x, y, z }
    unit.pins[name] ??= socket
    if (port) unit.pins[port] = socket
    unit.sockets.push(socket)
    pin.onclick = () => connect(socket)
    overlay.append(pin)
  }
  unit.model.setOnUpdate(() => {
    for (const socket of unit.sockets) {
      const position = unit.model.projectPoint(socket)
      socket.element.style.left = position.x + 'px'
      socket.element.style.top = position.y + 'px'
    }
  })
}

function createRangeRow(labelText, min, max, step, value, formatValue, onInput) {
  const row = document.createElement('label')
  row.className = 'sensor-row'
  const top = document.createElement('div')
  top.className = 'sensor-row-top'
  const nameSpan = document.createElement('span')
  nameSpan.textContent = labelText
  const valEl = document.createElement('b')
  valEl.textContent = formatValue(value)
  top.append(nameSpan, valEl)

  const input = document.createElement('input')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.value = String(value)
  input.addEventListener('pointerdown', e => e.stopPropagation())
  input.addEventListener('input', () => {
    const num = Number(input.value)
    valEl.textContent = formatValue(num)
    onInput(num)
  })
  row.append(top, input)
  return { row, valEl, input }
}

let controlsFolded = true
let drawerTab = 'parts'

const tabs = ['parts', 'controls', 'environment']
function setDrawerTab(tab) {
  drawerTab = tab
  for (const id of tabs) {
    $('drawer-tab-' + id).setAttribute('aria-selected', String(tab === id))
    $('drawer-pane-' + id).hidden = tab !== id
  }
}
for (const id of tabs) $('drawer-tab-' + id).onclick = () => setDrawerTab(id)

const soilLab = createSoilLab({
  all: () => units, range: createRangeRow, changed: renderSignals,
  save: scheduleSave, redraw: drawWires, persistTick: () => saveState(false),
  syncPanel: () => syncControlsPanel(),
})

const waterLab = createWaterLab({
  all: () => units, range: createRangeRow, changed: renderSignals, save: scheduleSave,
  syncPanel: () => syncControlsPanel(),
})

function clampEnvValue(value, min, max, fallback) {
  const num = Number(value)
  return Number.isFinite(num) ? Math.min(max, Math.max(min, Math.round(num))) : fallback
}

function redrawEnvironmentBindings() {
  for (const unit of units) {
    if (unit.boundLightSource && !units.includes(unit.boundLightSource)) unit.boundLightSource = null
    if (unit.boundIrTarget && !units.includes(unit.boundIrTarget)) unit.boundIrTarget = null
    if (unit.type === 'dht11' || unit.type === 'sensor') {
      if (!units.includes(unit.boundClimateChamber)) unit.boundClimateChamber = null
      unit.element.classList.toggle('dht-in-chamber', !!unit.boundClimateChamber)
    }
    if (unit.boundLdr && !units.includes(unit.boundLdr)) unit.boundLdr = null
    if (unit.boundDht && !units.includes(unit.boundDht)) unit.boundDht = null
    if (unit.boundIrSensor && !units.includes(unit.boundIrSensor)) unit.boundIrSensor = null
    if (unit.irStatusBadge) unit.irStatusBadge.hidden = !unit.boundIrSensor
  }
  syncControlsPanel()
  renderSignals()
  drawWires()
}

function restoreEnvironmentBindings() {
  for (const unit of units) {
    if (unit.type === 'ldr01' && unit.sim.lightSourceId != null) {
      const source = units.find(u => u.type === 'light_source' && u.id === unit.sim.lightSourceId)
      if (source) { unit.boundLightSource = source; source.boundLdr = unit }
      delete unit.sim.lightSourceId
    }
    if ((unit.type === 'dht11' || unit.type === 'sensor') && unit.sim.climateChamberId != null) {
      const chamber = units.find(u => u.type === 'climate_chamber' && u.id === unit.sim.climateChamberId)
      if (chamber) { unit.boundClimateChamber = chamber; chamber.boundDht = unit }
      delete unit.sim.climateChamberId
    }
    if (unit.type === 'ir_sensor' && unit.sim.irTargetId != null) {
      const target = units.find(u => u.type === 'ir_object' && u.id === unit.sim.irTargetId)
      if (target) { unit.boundIrTarget = target; target.boundIrSensor = unit }
      delete unit.sim.irTargetId
    }
  }
  for (const unit of units) {
    if (unit.type === 'light_source' && unit.sim.ldrId != null) {
      const sensor = units.find(u => u.type === 'ldr01' && u.id === unit.sim.ldrId)
      if (sensor) { unit.boundLdr = sensor; sensor.boundLightSource = unit }
      delete unit.sim.ldrId
    }
    if (unit.type === 'climate_chamber' && unit.sim.dhtId != null) {
      const sensor = units.find(u => (u.type === 'dht11' || u.type === 'sensor') && u.id === unit.sim.dhtId)
      if (sensor) { unit.boundDht = sensor; sensor.boundClimateChamber = unit }
      delete unit.sim.dhtId
    }
    if (unit.type === 'ir_object' && unit.sim.irSensorId != null) {
      const sensor = units.find(u => u.type === 'ir_sensor' && u.id === unit.sim.irSensorId)
      if (sensor) { unit.boundIrSensor = sensor; sensor.boundIrTarget = unit }
      delete unit.sim.irSensorId
    }
  }
  redrawEnvironmentBindings()
}

function applyEnvironmentState(saved) {
  if (!saved) return
  environmentState.light = clampEnvValue(saved.light, 0, 100, 55)
  environmentState.temp = clampEnvValue(saved.temp, 0, 50, 26)
  environmentState.humid = clampEnvValue(saved.humid, 0, 100, 60)
  environmentState.distance = clampEnvValue(saved.distance, 0, 30, 15)
  updateEnvironmentCards()
}

function applyLightUi(unit) {
  if (!unit) return
  const v = clampEnvValue(unit.sim.light, 0, 100, 55)
  unit.sim.light = v
  if (unit.envLightInput) {
    unit.envLightInput.input.value = String(v)
    unit.envLightInput.valEl.textContent = `${v}% (ADC ${Math.round(v / 100 * 4095)})`
  }
}

function applyClimateUi(unit) {
  if (!unit) return
  const t = clampEnvValue(unit.sim.temp, 0, 50, 26)
  const h = clampEnvValue(unit.sim.humid, 0, 100, 60)
  unit.sim.temp = t
  unit.sim.humid = h
  if (unit.envTempInput) {
    unit.envTempInput.input.value = String(t)
    unit.envTempInput.valEl.textContent = unit.type === 'climate_chamber' ? `${t} °C` : `${t}°C`
  }
  if (unit.envHumidInput) {
    unit.envHumidInput.input.value = String(h)
    unit.envHumidInput.valEl.textContent = unit.type === 'climate_chamber' ? `${h}% RH` : unit.type === 'dht11' ? `${h}%RH` : `${h}%`
  }
}

function applyIrUi(unit) {
  if (!unit) return
  const d = clampEnvValue(unit.sim.distance, 0, 30, 15)
  unit.sim.distance = d
  if (unit.type === 'ir_sensor') {
    unit.sim.irLevel = Math.round((30 - d) / 30 * 100)
    unit.sim.threshold = 67
  }
  if (unit.envDistanceInput) {
    unit.envDistanceInput.input.value = String(d)
    unit.envDistanceInput.valEl.textContent = `${d} cm`
  }
  const label = d <= 10 ? 'ตรวจพบวัตถุ (0 / LOW)' : 'ไม่พบวัตถุ (1 / HIGH)'
  if (unit.irBadge) unit.irBadge.textContent = label
  if (unit.irStatusBadge) unit.irStatusBadge.textContent = label
}

function syncLightPair(unit, light) {
  unit.sim.light = clampEnvValue(light, 0, 100, 55)
  applyLightUi(unit)
  const partner = unit.type === 'light_source' ? unit.boundLdr : unit.boundLightSource
  if (partner) {
    partner.sim.light = unit.sim.light
    applyLightUi(partner)
  }
  renderSignals()
  scheduleSave()
}

function syncClimatePair(unit, temp, humid) {
  unit.sim.temp = clampEnvValue(temp, 0, 50, 26)
  unit.sim.humid = clampEnvValue(humid, 0, 100, 60)
  applyClimateUi(unit)
  const partner = unit.type === 'climate_chamber' ? unit.boundDht : unit.boundClimateChamber
  if (partner) {
    partner.sim.temp = unit.sim.temp
    partner.sim.humid = unit.sim.humid
    applyClimateUi(partner)
  }
  renderSignals()
  scheduleSave()
}

function syncIrPair(unit, distance) {
  unit.sim.distance = clampEnvValue(distance, 0, 30, 15)
  applyIrUi(unit)
  const partner = unit.type === 'ir_object' ? unit.boundIrSensor : unit.boundIrTarget
  if (partner) {
    partner.sim.distance = unit.sim.distance
    applyIrUi(partner)
  }
  renderSignals()
  scheduleSave()
}

function syncEnvironmentUnits() {
  for (const unit of units) {
    if (unit.type === 'light_source') {
      applyLightUi(unit)
      if (unit.boundLdr) {
        unit.boundLdr.sim.light = unit.sim.light
        applyLightUi(unit.boundLdr)
      }
    } else if (unit.type === 'ldr01' && !unit.boundLightSource) {
      applyLightUi(unit)
    } else if (unit.type === 'climate_chamber') {
      applyClimateUi(unit)
      if (unit.boundDht) {
        unit.boundDht.sim.temp = unit.sim.temp
        unit.boundDht.sim.humid = unit.sim.humid
        applyClimateUi(unit.boundDht)
      }
    } else if ((unit.type === 'dht11' || unit.type === 'sensor') && !unit.boundClimateChamber) {
      applyClimateUi(unit)
    } else if (unit.type === 'ir_object') {
      applyIrUi(unit)
      if (unit.boundIrSensor) {
        unit.boundIrSensor.sim.distance = unit.sim.distance
        applyIrUi(unit.boundIrSensor)
      }
    } else if (unit.type === 'ir_sensor' && !unit.boundIrTarget) {
      applyIrUi(unit)
    }
  }
  renderSignals()
}

function updateEnvironmentCards() {
  const ldrCount = units.filter(unit => unit.type === 'ldr01').length
  const dhtCount = units.filter(unit => unit.type === 'dht11' || unit.type === 'sensor').length
  const irCount = units.filter(unit => unit.type === 'ir_sensor').length
}

updateEnvironmentCards()

function addProbeLab(type, withProbe) {
  const soil = type === 'pot'
  const name = soil ? 'Soil01' : 'DS18B20'
  const hostName = soil ? 'กระถางต้นไม้' : 'ถังน้ำ'
  const help = $(soil ? 'soil-help' : 'water-help')
  const port = withProbe ? findAvailableAnalogPort() : null
  if (withProbe && !port) {
    const message = 'พอร์ต A0–A8 เต็มแล้ว ถอดสายออกหนึ่งพอร์ตหรือเพิ่มเฉพาะ' + hostName
    help.textContent = message
    $('circuit-tip').textContent = message
    return
  }
  selectMode()
  cancelPin()
  const host = addUnit(type)
  if (withProbe) {
    const probe = addUnit(soil ? 'soil01' : 'ds18b20')
    const lab = soil ? soilLab : waterLab
    lab.bind(probe, host)
    connections.push({ a:probe.sockets[0], b:port, kind:'jst', points:[] })
  }
  setDrawerTab('controls')
  clearSelection()
  host.controlCard.scrollIntoView({block:'nearest'})
  help.textContent = 'มี ' + name + ' อยู่แล้ว? เลือกหัววัดในการ์ด' + hostName
  renderSignals()
  saveState()
  $('circuit-tip').textContent = withProbe
    ? `ต่อ ${name} ที่ ${port.port} แล้ว เลือกตัวอย่าง “${hostName} • ${name} (${port.port})” แล้วกด Run`
    : `เปิดการ์ด${hostName}เพื่อเลือก ${name} หรือใช้โหมดมือ กด Shift แล้วลากหัววัดลง${soil ? 'ดิน' : 'น้ำ'}`
}
$('add-tank').onclick = () => addProbeLab('tank', false)
$('kit-ds18b20').onclick = () => addProbeLab('tank', true)
$('add-pot').onclick = () => addProbeLab('pot', false)
$('add-soil-kit').onclick = () => addProbeLab('pot', true)

function findAvailableAnalogPort() {
  for (let index = 0; index <= 8; index++) {
    const portName = 'A' + index
    const port = units[0]?.pins[portName]
    if (port && !connections.some(connection => connection.a === port || connection.b === port)) return port
  }
  return null
}

function addLightSource(withSensor) {
  selectMode()
  cancelPin()
  const source = addUnit('light_source')
  if (withSensor) {
    const port = findAvailableAnalogPort()
    if (!port) {
      $('ldr-help').textContent = 'ทุกพอร์ต A0–A8 ถูกใช้งานอยู่ เพิ่มเฉพาะไฟฉาย แล้วต่อ LDR01 ที่พอร์ตว่าง'
      setDrawerTab('controls')
      source.controlCard?.scrollIntoView({block:'nearest'})
      return
    }
    const sensor = addUnit('ldr01')
    sensor.boundLightSource = source
    source.boundLdr = sensor
    connections.push({a:sensor.sockets[0], b:port, kind:'jst', points:[]})
  }
  setDrawerTab('controls')
  clearSelection()
  syncEnvironmentUnits()
  redrawEnvironmentBindings()
  source.controlCard?.scrollIntoView({block:'nearest'})
  saveState()
  $('circuit-tip').textContent = withSensor
    ? 'ต่อ LDR01 พร้อมไฟฉายแล้ว เลื่อนความสว่างในแท็บปรับค่า'
    : 'เพิ่มเฉพาะไฟฉายแล้ว ใช้แท็บปรับค่าเพื่อเปลี่ยนความสว่าง'
}
$('add-light-source').onclick = () => addLightSource(false)
$('kit-ldr01').onclick = () => addLightSource(true)

function addClimateChamber(withSensor) {
  selectMode()
  cancelPin()
  const chamber = addUnit('climate_chamber')
  if (withSensor) {
    const port = findAvailableAnalogPort()
    if (!port) {
      $('dht-help').textContent = 'ทุกพอร์ต A0–A8 ถูกใช้งานอยู่ เพิ่มเฉพาะห้องจำลอง แล้วต่อ DHT11/DHT22 ที่พอร์ตว่าง'
      setDrawerTab('controls')
      chamber.controlCard?.scrollIntoView({block:'nearest'})
      return
    }
    const sensor = addUnit('dht11')
    sensor.boundClimateChamber = chamber
    chamber.boundDht = sensor
    connections.push({a:sensor.sockets[0], b:port, kind:'jst', points:[]})
  }
  setDrawerTab('controls')
  clearSelection()
  syncEnvironmentUnits()
  redrawEnvironmentBindings()
  chamber.controlCard?.scrollIntoView({block:'nearest'})
  saveState()
  $('circuit-tip').textContent = 'ปรับอุณหภูมิและความชื้นในแท็บปรับค่าอุปกรณ์'
}
$('add-climate-chamber').onclick = () => addClimateChamber(false)
$('kit-dht11').onclick = () => addClimateChamber(true)

function addIrObject(withSensor) {
  selectMode()
  cancelPin()
  const objectUnit = addUnit('ir_object')
  if (withSensor) {
    const sensor = addUnit('ir_sensor')
    sensor.boundIrTarget = objectUnit
    objectUnit.boundIrSensor = sensor
    const port = findAvailableAnalogPort()
    if (port) connections.push({a:sensor.pins.DO, b:port, kind:'wire', points:[]})
    const board = units[0]
    if (board?.pins['5V']) connections.push({a:sensor.pins.VCC, b:board.pins['5V'], kind:'wire', points:[]})
    if (board?.pins.GND) connections.push({a:sensor.pins.GND, b:board.pins.GND, kind:'wire', points:[]})
  }
  setDrawerTab('controls')
  clearSelection()
  redrawEnvironmentBindings()
  objectUnit.controlCard?.scrollIntoView({block:'nearest'})
  saveState()
  $('circuit-tip').textContent = withSensor
    ? 'เพิ่มวัตถุจำลองและ IR Sensor พร้อมเชื่อมไฟเลี้ยงและสัญญาณแล้ว'
    : 'เพิ่มเฉพาะวัตถุจำลอง เลื่อนระยะในแท็บปรับค่า'
}
$('add-ir-object').onclick = () => addIrObject(false)
$('kit-ir-object').onclick = () => addIrObject(true)

function setControlsFolded(folded) {
  controlsFolded = folded
  const stage = $('controls-panel')?.closest('.viewport-stage')
  const toggle = $('toggle-controls')
  const topToggle = $('toggle-left-drawer')
  const panel = $('controls-panel')
  if (stage) stage.classList.toggle('controls-folded', folded)
  if (panel) {
    panel.inert = folded
    panel.setAttribute('aria-hidden', String(folded))
  }
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(!folded))
    toggle.title = folded ? 'เปิดแผงอุปกรณ์และปรับค่า' : 'พับแผงอุปกรณ์และปรับค่า'
    toggle.setAttribute('aria-label', toggle.title)
  }
  if (topToggle) {
    topToggle.setAttribute('aria-expanded', String(!folded))
    topToggle.textContent = folded ? '◧ เปิดอุปกรณ์' : '◧ อุปกรณ์'
  }
  requestAnimationFrame(drawWires)
  let finishTimer = null
  const finish = () => {
    if (finishTimer) clearTimeout(finishTimer)
    drawWires()
    stage?.removeEventListener('transitionend', finish)
  }
  stage?.addEventListener('transitionend', finish)
  finishTimer = setTimeout(finish, 320)
}

$('toggle-controls')?.addEventListener('click', () => {
  setControlsFolded(!controlsFolded)
})
$('toggle-left-drawer')?.addEventListener('click', () => {
  setControlsFolded(!controlsFolded)
})

// The environment owns the controls while paired. Independent sensors keep
// their manual controls and are never grouped by type alone.
const LAB_SENSORS = {
  pot: { soil01:'Soil01' },
  tank: { ds18b20:'DS18B20' },
  light_source: { ldr01:'LDR01' },
  climate_chamber: { dht11:'DHT11', sensor:'DHT22' },
  ir_object: { ir_sensor:'IR Sensor' },
}

function findControlParent(unit) {
  const parent = unit.boundPot ?? unit.boundTank ?? unit.boundLightSource ??
    unit.boundClimateChamber ?? unit.boundIrTarget
  return parent && units.includes(parent) ? parent : null
}

function syncControlGroups() {
  for (const unit of units) {
    const card = unit.controlCard
    if (!card) continue
    const parent = findControlParent(unit)
    card.hidden = !!parent
    if (!parent) card.classList.toggle('selected', selectedUnit === unit)
    unit.element.classList.toggle('paired-probe', !!parent)
    for (const input of card.querySelectorAll('input[type=range]')) input.disabled = !!parent
    const types = LAB_SENSORS[unit.type]
    if (!types || !unit.source) continue
    const probe = units.find(u => findControlParent(u) === unit)
    const menu = unit.source
    menu.replaceChildren(new Option(probe ? 'ถอดเซ็นเซอร์' : 'เลือกเซ็นเซอร์', ''))
    for (const sensor of units.filter(u => Object.hasOwn(types, u.type))) {
      const option = new Option(types[sensor.type] + ' #' + sensor.id, String(sensor.id))
      option.disabled = !!findControlParent(sensor) && sensor !== probe
      menu.add(option)
    }
    menu.value = String(probe?.id ?? '')
    const dockedPump = (unit.type === 'pot' || unit.type === 'tank') ? pumpOwner(unit) : null
    const parts = [unit.titleEl.textContent]
    if (probe) parts.push(types[probe.type])
    if (dockedPump) parts.push('ปั๊มน้ำ')
    unit.captionEl.textContent = parts.join(' · ')
    unit.dotEl.hidden = !probe
    card.classList.toggle('powered', !!probe?.controlCard?.classList.contains('powered'))
    card.classList.toggle('selected', selectedUnit === unit || (!!probe && selectedUnit === probe))
  }
}

function attachProbeMenu(unit, box, lab) {
  const menu = document.createElement('select')
  unit.source = menu
  menu.setAttribute('aria-label', 'เลือกหัววัดสำหรับ' + unit.titleEl.textContent)
  menu.onchange = () => {
    const current = lab.owner(unit)
    const next = units.find(u => String(u.id) === menu.value && Object.hasOwn(LAB_SENSORS[unit.type], u.type))
    if (next && findControlParent(next)) return syncControlsPanel()
    if (current) lab.bind(current, null)
    if (next) lab.bind(next, unit)
  }
  box.prepend(menu)
}

function pumpOwner(host) {
  if (!host) return null
  return units.find(u => u.type === 'water_pump' && (u.dockedPot === host || u.dockedTank === host)) ?? null
}

function dockPump(pump, host, { silent = false } = {}) {
  if (!pump || pump.type !== 'water_pump') return false
  if (host && pumpOwner(host) && pumpOwner(host) !== pump) return false
  const prevPot = pump.dockedPot
  if (prevPot && prevPot !== host) {
    prevPot.model.setSimState?.({ pumpDocked: false })
  }
  pump.dockedPot = host?.type === 'pot' ? host : null
  pump.dockedTank = host?.type === 'tank' ? host : null
  if (pump.dockedPot) {
    pump.dockedPot.model.setSimState?.({ pumpDocked: true })
  }
  const isDocked = Boolean(pump.dockedPot || pump.dockedTank)
  pump.element.classList.toggle('in-pump-dock', isDocked)
  if (!silent) {
    syncControlsPanel()
    renderSignals()
    drawWires()
    saveState()
  }
  return true
}

function restorePumpDocks() {
  for (const unit of units) {
    if (unit.type !== 'water_pump') continue
    const pot = unit.sim.pumpPotId != null ? units.find(u => u.type === 'pot' && u.id === unit.sim.pumpPotId) : null
    const tank = unit.sim.pumpTankId != null ? units.find(u => u.type === 'tank' && u.id === unit.sim.pumpTankId) : null
    delete unit.sim.pumpPotId
    delete unit.sim.pumpTankId
    if (pot && !pumpOwner(pot)) dockPump(unit, pot, { silent: true })
    else if (tank && !pumpOwner(tank)) dockPump(unit, tank, { silent: true })
    else unit.element.classList.remove('in-pump-dock')
  }
  refreshPumpTargets()
}

function refreshPumpTargets() {
  const pots = units.filter(u => u.type === 'pot')
  const tanks = units.filter(u => u.type === 'tank')
  for (const unit of units) {
    if (unit.type !== 'water_pump') continue
    if (unit.dockedPot && !units.includes(unit.dockedPot)) unit.dockedPot = null
    if (unit.dockedTank && !units.includes(unit.dockedTank)) unit.dockedTank = null
    const isDocked = Boolean(unit.dockedPot || unit.dockedTank)
    unit.element.classList.toggle('in-pump-dock', isDocked)

    if (unit.dockSelect) {
      const sel = unit.dockSelect
      sel.replaceChildren(new Option('จุดวาง: อิสระบนโต๊ะ', 'free'))
      for (const pot of pots) {
        const opt = new Option(`จุดวาง: ขอบกระถาง #${pot.id}`, `pot:${pot.id}`)
        const occ = pumpOwner(pot)
        opt.disabled = Boolean(occ && occ !== unit)
        sel.add(opt)
      }
      for (const tank of tanks) {
        const opt = new Option(`จุดวาง: จุ่มในถังน้ำ #${tank.id}`, `tank:${tank.id}`)
        const occ = pumpOwner(tank)
        opt.disabled = Boolean(occ && occ !== unit)
        sel.add(opt)
      }
      sel.value = unit.dockedPot ? `pot:${unit.dockedPot.id}`
        : unit.dockedTank ? `tank:${unit.dockedTank.id}`
        : 'free'
      sel.hidden = pots.length === 0 && tanks.length === 0
    }

    if (unit.undockBtn) {
      unit.undockBtn.hidden = !isDocked
    }

    if (!unit.targetPotSelect) continue
    if (unit.targetPotMode && unit.targetPotMode !== 'auto' && unit.targetPotMode !== 'none') {
      if (!pots.some(p => String(p.id) === String(unit.targetPotMode))) {
        unit.targetPotMode = 'auto'
      }
    }
    const sel = unit.targetPotSelect
    sel.replaceChildren(
      new Option(unit.dockedTank ? 'สายยางรด: กระถางใกล้สุดอัตโนมัติ' : 'รดน้ำอัตโนมัติ (กระถางใกล้สุด)', 'auto'),
      ...pots.map(p => new Option(unit.dockedTank ? `สายยางรด: กระถาง #${p.id}` : `รดน้ำ กระถาง #${p.id}`, String(p.id))),
      new Option('ไม่รดลงกระถาง', 'none'),
    )
    sel.value = String(unit.targetPotMode ?? 'auto')
    sel.hidden = Boolean(unit.dockedPot) || pots.length === 0
  }
}

function resolvePumpTargetPot(pump) {
  if (pump.dockedPot && units.includes(pump.dockedPot)) return pump.dockedPot
  const pots = units.filter(u => u.type === 'pot')
  if (!pots.length) return null
  const mode = pump.targetPotMode ?? 'auto'
  if (mode === 'none') return null
  if (mode !== 'auto') {
    return pots.find(p => String(p.id) === String(mode)) ?? null
  }
  const originEl = pump.dockedTank ? pump.dockedTank.element : pump.element
  const px = originEl.offsetLeft + originEl.offsetWidth / 2
  const py = originEl.offsetTop + originEl.offsetHeight / 2
  let nearest = null
  let bestDist = Infinity
  for (const pot of pots) {
    const cx = pot.element.offsetLeft + pot.element.offsetWidth / 2
    const cy = pot.element.offsetTop + pot.element.offsetHeight / 2
    const d = Math.hypot(px - cx, py - cy)
    if (d < bestDist) {
      bestDist = d
      nearest = pot
    }
  }
  if (pump.dockedTank) return nearest
  const maxRange = pots.length === 1 ? 520 : 380
  return bestDist <= maxRange ? nearest : null
}

let pumpWaterTimer = null
let activePumpStreams = []

function updatePumpWaterTimer() {
  if (activePumpStreams.length > 0 && !pumpWaterTimer) {
    pumpWaterTimer = setInterval(() => {
      let watered = false
      for (const { pump, pot } of activePumpStreams) {
        if (!units.includes(pump) || !units.includes(pot)) continue
        if (soilLab.addMoisture(pot, 3)) watered = true
      }
      if (!watered && activePumpStreams.length === 0) {
        clearInterval(pumpWaterTimer)
        pumpWaterTimer = null
      }
    }, 350)
  } else if (activePumpStreams.length === 0 && pumpWaterTimer) {
    clearInterval(pumpWaterTimer)
    pumpWaterTimer = null
  }
}

function syncControlsPanel() {
  const list = $('controls-list')
  const count = $('controls-count')
  const empty = $('controls-empty')
  if (!list) return
  syncControlGroups()
  refreshPumpTargets()
  const cardsCount = list.querySelectorAll(':scope > .control-card:not([hidden])').length
  if (count) count.textContent = cardsCount ? String(cardsCount) : ''
  if (empty) empty.hidden = cardsCount > 0
}

function attachSensorControls(unit) {
  const type = unit.type
  const hasControls = ['tank', 'pot', 'light_source', 'climate_chamber', 'ir_object', 'ldr01', 'soil01', 'dht11', 'sensor', 'ds18b20', 'ir_sensor', 'water_pump', 'relay01', 'buzzer', 'ultrasonic', 'dc_motor', 'mini_fan', 'switch'].includes(type)
  if (!hasControls) return

  const card = document.createElement('div')
  card.className = 'control-card'
  unit.controlCard = card

  const head = document.createElement('button')
  head.type = 'button'
  head.className = 'control-card-head'
  const title = document.createElement('strong')
  title.textContent = components[type].label
  const rightMeta = document.createElement('span')
  rightMeta.className = 'control-card-right'
  const dot = document.createElement('span')
  dot.className = 'control-dot'
  dot.title = 'สถานะไฟเลี้ยง / การทำงาน'
  const portLabel = document.createElement('span')
  portLabel.className = 'control-port'
  unit.portLabel = portLabel
  rightMeta.append(portLabel, dot)
  unit.titleEl = title
  unit.dotEl = dot
  head.append(title, rightMeta)
  card.append(head)
  const box = document.createElement('div')
  box.className = 'sensor-controls'
  const foldable = !['water_pump', 'relay01', 'buzzer', 'dc_motor', 'mini_fan', 'switch'].includes(type)
  if (foldable) {
    box.id = 'sensor-settings-' + unit.id
    box.hidden = true
    head.setAttribute('aria-controls', box.id)
    head.setAttribute('aria-expanded', 'false')
  }
  head.onclick = () => {
    if (foldable) {
      box.hidden = !box.hidden
      head.setAttribute('aria-expanded', String(!box.hidden))
      if (box.hidden) return
    }
    selectUnit(unit)
  }

  if (type === 'water_pump') {
    unit.targetPotMode = unit.sim.targetPotMode ?? 'auto'
    const dockSel = document.createElement('select')
    dockSel.className = 'lab-source'
    dockSel.setAttribute('aria-label', 'เลือกจุดวางปั๊มน้ำ')
    dockSel.onchange = () => {
      const val = dockSel.value
      if (val === 'free') {
        if (unit.dockedPot || unit.dockedTank) {
          const pos = labScene?.probePosition(unit)
          if (pos) {
            unit.element.style.left = Math.max(0, Math.min(world.clientWidth - unit.element.offsetWidth, pos.left)) + 'px'
            unit.element.style.top = Math.max(0, Math.min(world.clientHeight - unit.element.offsetHeight, pos.top)) + 'px'
          }
          dockPump(unit, null)
          $('circuit-tip').textContent = 'หยิบปั๊มน้ำออกมาวางอิสระบนโต๊ะแล้ว'
        }
        return
      }
      const [kind, idStr] = val.split(':')
      const host = units.find(u => u.type === kind && String(u.id) === idStr)
      if (host && !pumpOwner(host)) {
        dockPump(unit, host)
        $('circuit-tip').textContent = kind === 'pot'
          ? `ติดตั้งปั๊มน้ำบนขอบกระถาง #${host.id} แล้ว (ลากออกเพื่อหยิบออก)`
          : `วางปั๊มน้ำจุ่มในถังน้ำ #${host.id} แล้ว (ต่อสายยางรดกระถางอัตโนมัติ)`
      }
    }
    unit.dockSelect = dockSel

    const targetSel = document.createElement('select')
    targetSel.className = 'lab-source'
    targetSel.setAttribute('aria-label', 'เลือกกระถางที่ปั๊มน้ำรด')
    targetSel.onchange = () => {
      unit.targetPotMode = targetSel.value
      unit.sim.targetPotMode = targetSel.value
      renderSignals()
      scheduleSave()
    }
    unit.targetPotSelect = targetSel

    const undockBtn = document.createElement('button')
    undockBtn.type = 'button'
    undockBtn.className = 'soil-action'
    undockBtn.textContent = 'หยิบปั๊มออก'
    undockBtn.hidden = true
    undockBtn.onclick = () => {
      const pos = labScene?.probePosition(unit)
      if (pos) {
        unit.element.style.left = Math.max(0, Math.min(world.clientWidth - unit.element.offsetWidth, pos.left)) + 'px'
        unit.element.style.top = Math.max(0, Math.min(world.clientHeight - unit.element.offsetHeight, pos.top)) + 'px'
      }
      dockPump(unit, null)
      $('circuit-tip').textContent = 'หยิบปั๊มน้ำออกมาวางอิสระบนโต๊ะแล้ว'
    }
    unit.undockBtn = undockBtn

    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'หยุดทำงาน (OFF)'
    unit.statusEl = status
    box.append(dockSel, targetSel, undockBtn, status)
  } else if (type === 'relay01') {
    const toggle = document.createElement('button')
    toggle.className = 'switch-control'
    toggle.type = 'button'
    toggle.textContent = unit.sim.manualOn ? 'ทดสอบรีเลย์: ON' : 'ทดสอบรีเลย์: OFF'
    toggle.setAttribute('aria-pressed', String(Boolean(unit.sim.manualOn)))
    toggle.onclick = () => {
      unit.sim.manualOn = !unit.sim.manualOn
      toggle.textContent = unit.sim.manualOn ? 'ทดสอบรีเลย์: ON' : 'ทดสอบรีเลย์: OFF'
      toggle.setAttribute('aria-pressed', String(Boolean(unit.sim.manualOn)))
      renderSignals()
      scheduleSave()
    }
    unit.relayToggleBtn = toggle
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'ปิด (OFF · C↔NC)'
    unit.statusEl = status
    box.append(toggle, status)
  } else if (type === 'buzzer') {
    unit.sim.freq = clampEnvValue(unit.sim.freq, 300, 3000, 1000)
    const freqRow = createRangeRow('ความถี่เสียง', 300, 3000, 50, unit.sim.freq, v => `${v} Hz`, v => {
      unit.sim.freq = v
      scheduleSave()
    })
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'เงียบ (OFF)'
    unit.statusEl = status
    box.append(freqRow.row, status)
  } else if (type === 'ultrasonic') {
    title.textContent = `HC-SR04 #${unit.id} · วัดระยะ`
    unit.sim.distance = clampEnvValue(unit.sim.distance, 2, 400, 45)
    const distRow = createRangeRow('ระยะสิ่งกีดขวาง', 2, 400, 1, unit.sim.distance, v => `${v} cm`, v => {
      unit.sim.distance = v
      renderSignals()
      scheduleSave()
    })
    const presets = document.createElement('div')
    presets.className = 'water-presets'
    for (const [label, val] of [['ใกล้ 10', 10], ['กลาง 50', 50], ['ไกล 200', 200]]) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'soil-action'
      btn.textContent = label
      btn.onclick = () => {
        unit.sim.distance = val
        distRow.input.value = String(val)
        distRow.valEl.textContent = `${val} cm`
        renderSignals()
        scheduleSave()
      }
      presets.append(btn)
    }
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = `ระยะ: ${unit.sim.distance} cm`
    unit.statusEl = status
    box.append(distRow.row, presets, status)
  } else if (type === 'dc_motor') {
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'หยุดหมุน (OFF)'
    unit.statusEl = status
    box.append(status)
  } else if (type === 'mini_fan') {
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'หยุดหมุน (OFF)'
    unit.statusEl = status
    box.append(status)
  } else if (type === 'switch') {
    const toggle = document.createElement('button')
    toggle.className = 'switch-control'
    toggle.type = 'button'
    toggle.textContent = unit.closed ? 'ON' : 'OFF'
    toggle.setAttribute('aria-pressed', String(unit.closed))
    unit.model.setSimState({closed: unit.closed})
    card.classList.toggle('powered', unit.closed)
    toggle.onclick = () => {
      unit.closed = !unit.closed
      toggle.textContent = unit.closed ? 'ON' : 'OFF'
      toggle.setAttribute('aria-pressed', String(unit.closed))
      unit.model.setSimState({closed: unit.closed})
      card.classList.toggle('powered', unit.closed)
      renderSignals()
      scheduleSave()
    }
    box.append(toggle)
  } else if (type === 'light_source') {
    dot.hidden = true
    title.textContent = `ไฟฉาย #${unit.id}`
    unit.sim.light = clampEnvValue(unit.sim.light, 0, 100, 55)
    unit.source = document.createElement('select')
    unit.source.setAttribute('aria-label', 'จับคู่แหล่งแสงกับ LDR01')
    unit.source.onchange = () => {
      const next = units.find(u => u.type === 'ldr01' && String(u.id) === unit.source.value)
      if (unit.boundLdr) unit.boundLdr.boundLightSource = null
      unit.boundLdr = next ?? null
      if (next) next.boundLightSource = unit
      redrawEnvironmentBindings()
      syncLightPair(unit, unit.sim.light)
    }
    const row = createRangeRow('ความสว่าง', 0, 100, 1, unit.sim.light,
      v => `${v}% (ADC ${Math.round(v / 100 * 4095)})`,
      v => syncLightPair(unit, v))
    unit.envLightInput = row
    box.append(unit.source, row.row)
  } else if (type === 'climate_chamber') {
    dot.hidden = true
    title.textContent = `ห้องจำลองสภาพอากาศ #${unit.id}`
    unit.sim.temp = clampEnvValue(unit.sim.temp, 0, 50, 26)
    unit.sim.humid = clampEnvValue(unit.sim.humid, 0, 100, 60)
    unit.source = document.createElement('select')
    unit.source.setAttribute('aria-label', 'จับคู่ห้องสภาพอากาศกับ DHT11/DHT22')
    unit.source.onchange = () => {
      const next = units.find(u => (u.type === 'dht11' || u.type === 'sensor') && String(u.id) === unit.source.value)
      if (unit.boundDht) unit.boundDht.boundClimateChamber = null
      unit.boundDht = next ?? null
      if (next) next.boundClimateChamber = unit
      redrawEnvironmentBindings()
      syncClimatePair(unit, unit.sim.temp, unit.sim.humid)
    }
    const temp = createRangeRow('อุณหภูมิ', 0, 50, 1, unit.sim.temp, v => `${v} °C`,
      v => syncClimatePair(unit, v, unit.sim.humid))
    const humid = createRangeRow('ความชื้นสัมพัทธ์', 0, 100, 1, unit.sim.humid, v => `${v}% RH`,
      v => syncClimatePair(unit, unit.sim.temp, v))
    unit.envTempInput = temp
    unit.envHumidInput = humid
    box.append(unit.source, temp.row, humid.row)
  } else if (type === 'ir_object') {
    dot.hidden = true
    title.textContent = `วัตถุจำลอง #${unit.id}`
    unit.sim.distance = clampEnvValue(unit.sim.distance, 0, 30, 15)
    unit.source = document.createElement('select')
    unit.source.setAttribute('aria-label', 'จับคู่วัตถุกับ IR Sensor')
    unit.source.onchange = () => {
      const next = units.find(u => u.type === 'ir_sensor' && String(u.id) === unit.source.value)
      if (unit.boundIrSensor) unit.boundIrSensor.boundIrTarget = null
      unit.boundIrSensor = next ?? null
      if (next) next.boundIrTarget = unit
      redrawEnvironmentBindings()
      syncIrPair(unit, unit.sim.distance)
    }
    const distance = createRangeRow('ระยะห่างวัตถุ', 0, 30, 1, unit.sim.distance, v => `${v} cm`,
      v => syncIrPair(unit, v))
    unit.envDistanceInput = distance
    const actions = document.createElement('div')
    actions.className = 'ir-actions'
    const near = document.createElement('button')
    near.type = 'button'
    near.textContent = 'วางวัตถุใกล้'
    near.onclick = () => syncIrPair(unit, 3)
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.textContent = 'นำวัตถุออก'
    remove.onclick = () => syncIrPair(unit, 30)
    const irBadge = document.createElement('div')
    irBadge.className = 'pump-status'
    irBadge.textContent = unit.sim.distance <= 10 ? 'ตรวจพบวัตถุ (0 / LOW)' : 'ไม่พบวัตถุ (1 / HIGH)'
    irBadge.hidden = !unit.boundIrSensor
    unit.irStatusBadge = irBadge
    actions.append(near, remove)
    box.append(unit.source, distance.row, actions, irBadge)
  } else if (type === 'ldr01') {
    title.textContent = `LDR01 #${unit.id} · ความเข้มแสง`
    unit.sim.light = clampEnvValue(unit.sim.light, 0, 100, 55)
    const lightRow = createRangeRow('แสง', 0, 100, 1, unit.sim.light,
      v => `${v}% (ADC ${Math.round((v / 100) * 4095)})`,
      v => syncLightPair(unit, v))
    unit.envLightInput = lightRow
    box.append(lightRow.row)
  } else if (type === 'soil01' || type === 'pot') {
    soilLab.attach(unit, box, title)
    if (type === 'pot') dot.hidden = true
  } else if (type === 'dht11') {
    title.textContent = `DHT11 #${unit.id} · อุณหภูมิ/ความชื้น`
    unit.sim.temp = clampEnvValue(unit.sim.temp, 0, 50, 26)
    unit.sim.humid = clampEnvValue(unit.sim.humid, 0, 100, 60)
    const r1 = createRangeRow('อุณหภูมิ', 0, 50, 1, unit.sim.temp, v => `${v}°C`,
      v => syncClimatePair(unit, v, unit.sim.humid))
    const r2 = createRangeRow('ความชื้น', 0, 100, 1, unit.sim.humid, v => `${v}%RH`,
      v => syncClimatePair(unit, unit.sim.temp, v))
    unit.envTempInput = r1
    unit.envHumidInput = r2
    box.append(r1.row, r2.row)
  } else if (type === 'sensor') {
    title.textContent = `DHT22 #${unit.id} · อุณหภูมิ/ความชื้น`
    unit.sim.temp = clampEnvValue(unit.sim.temp, 0, 50, 26)
    unit.sim.humid = clampEnvValue(unit.sim.humid, 0, 100, 60)
    const r1 = createRangeRow('อุณหภูมิ', 0, 50, 1, unit.sim.temp, v => `${v}°C`,
      v => syncClimatePair(unit, v, unit.sim.humid))
    const r2 = createRangeRow('ความชื้น', 0, 100, 1, unit.sim.humid, v => `${v}%`,
      v => syncClimatePair(unit, unit.sim.temp, v))
    unit.envTempInput = r1
    unit.envHumidInput = r2
    box.append(r1.row, r2.row)
  } else if (type === 'ds18b20' || type === 'tank') {
    waterLab.attach(unit, box, title)
    if (type === 'tank') dot.hidden = true
  } else if (type === 'ir_sensor') {
    title.textContent = `IR Sensor #${unit.id}`
    unit.sim.distance = clampEnvValue(unit.sim.distance, 0, 30, 15)
    unit.sim.irLevel = Math.round((30 - unit.sim.distance) / 30 * 100)
    unit.sim.threshold = 67
    const r1 = createRangeRow('ระยะห่างวัตถุ', 0, 30, 1, unit.sim.distance, v => `${v} cm`,
      v => syncIrPair(unit, v))
    const badge = document.createElement('div')
    badge.className = 'pump-status'
    unit.irBadge = badge
    unit.envDistanceInput = r1
    applyIrUi(unit)
    box.append(r1.row, badge)
  }

  card.append(box)
  if (type === 'pot' || type === 'tank') attachProbeMenu(unit, box, type === 'pot' ? soilLab : waterLab)
  if (LAB_SENSORS[type]) unit.source.classList.add('lab-source')
  $('controls-list')?.append(card)
  syncControlsPanel()
  redrawEnvironmentBindings()
}

function updateServoDisplay(unit) {
  unit.model.setSimState({angle: unit.servoAngle})
  unit.servoAngleLabel.textContent = `${unit.servoAngle}°`
}

function setServoAngle(unit, angle) {
  unit.servoAngle = Math.max(0, Math.min(180, angle))
  updateServoDisplay(unit)
  scheduleSave()
}

function placeUnitInView(unit, zoomOutAttempts = 0) {
  const bounds = visibleWorldBounds()
  const zoom = cameraScale()
  // The drawers overlay the world. Keep new models in the unobscured area.
  const view = world.closest('.world-wrap').getBoundingClientRect()
  const surface = world.getBoundingClientRect()
  const left = view.left + (controlsFolded ? 0 : ($('controls-panel')?.offsetWidth ?? 0))
  const right = view.right - (editorExpanded ? ($('code-panel')?.offsetWidth ?? 0) : 0)
  if (right - left >= 120) {
    bounds.left = Math.max(bounds.left, (left - surface.left) / zoom)
    bounds.right = Math.min(bounds.right, (right - surface.left) / zoom)
  }
  const width = unit.element.offsetWidth
  const height = unit.element.offsetHeight
  const gap = 20 / zoom
  const worldMaxLeft = Math.max(0, world.clientWidth - width)
  const worldMaxTop = Math.max(0, world.clientHeight - height)
  const requestedMinLeft = Math.max(0, bounds.left + gap)
  const requestedMaxLeft = Math.min(worldMaxLeft, bounds.right - width - gap)
  const requestedMinTop = Math.max(0, bounds.top + gap)
  const requestedMaxTop = Math.min(worldMaxTop, bounds.bottom - height - gap)
  const centerX = (bounds.left + bounds.right) / 2
  const centerY = (bounds.top + bounds.bottom) / 2
  const minLeft = requestedMinLeft <= requestedMaxLeft
    ? requestedMinLeft
    : Math.max(0, Math.min(worldMaxLeft, centerX - width / 2))
  const maxLeft = requestedMinLeft <= requestedMaxLeft ? requestedMaxLeft : minLeft
  const minTop = requestedMinTop <= requestedMaxTop
    ? requestedMinTop
    : Math.max(0, Math.min(worldMaxTop, centerY - height / 2))
  const maxTop = requestedMinTop <= requestedMaxTop ? requestedMaxTop : minTop
  const board = units.find(existing => existing.type === 'board')
  const boardX = board?.element.offsetLeft ?? centerX
  const boardY = board?.element.offsetTop ?? centerY
  const boardIsVisible = boardX >= bounds.left && boardX <= bounds.right &&
    boardY >= bounds.top && boardY <= bounds.bottom
  const anchorX = boardIsVisible ? boardX : centerX
  const anchorY = boardIsVisible ? boardY : centerY
  const maxOffsetX = Math.max(0, (bounds.right - bounds.left - width - gap * 2) / 2)
  const maxOffsetY = Math.max(0, (bounds.bottom - bounds.top - height - gap * 2) / 2)
  const offsetX = Math.min((board?.element.offsetWidth ?? 0) / 2 + width / 2 + gap, maxOffsetX)
  const offsetY = Math.min((board?.element.offsetHeight ?? 0) / 2 + height / 2 + gap, maxOffsetY)
  const isClearOfBoard = (left, top) => {
    if (!board) return true
    const boardLeft = board.element.offsetLeft - board.element.offsetWidth / 2
    const boardTop = board.element.offsetTop - board.element.offsetHeight / 2
    return left + width + gap <= boardLeft ||
      boardLeft + board.element.offsetWidth + gap <= left ||
      top + height + gap <= boardTop ||
      boardTop + board.element.offsetHeight + gap <= top
  }
  const inView = (left, top) => {
    const p = labScene.projectPlane(left + width / 2, top + height / 2)
    if (LAB_SENSORS[unit.type] ||
        (unit.type === 'ds18b20' && units.some(u => u.type === 'tank')) ||
        (unit.type === 'soil01' && units.some(u => u.type === 'pot'))) {
      // Leave space for the projected foliage and the floating tool dock.
      const padding = unit.type === 'pot' ? 200 : height / 2
      if (p.y < bounds.top + padding || p.y + height/2 > bounds.bottom - 118 / zoom) return false
    }
    return p.x >= bounds.left + width / 2 && p.x <= bounds.right - width / 2 &&
      p.y >= bounds.top + height / 2 && p.y <= bounds.bottom - height / 2
  }
  const isClear = (left, top) => inView(left, top) && isClearOfBoard(left, top) && units.every(existing => {
    if (existing === unit || existing.type === 'board' || findControlParent(existing)) return true
    const otherLeft = existing.element.offsetLeft
    const otherTop = existing.element.offsetTop
    return left + width + gap <= otherLeft || otherLeft + existing.element.offsetWidth + gap <= left ||
      top + height + gap <= otherTop || otherTop + existing.element.offsetHeight + gap <= top
  })
  const tryPosition = (cx, cy) => {
    const left = Math.max(minLeft, Math.min(maxLeft, cx - width / 2))
    const top = Math.max(minTop, Math.min(maxTop, cy - height / 2))
    return isClear(left, top) ? { left, top } : null
  }
  const nearby = [
    [-offsetX, 0], [offsetX, 0], [0, -offsetY], [0, offsetY],
    [-offsetX, -offsetY], [-offsetX, offsetY], [offsetX, -offsetY], [offsetX, offsetY],
  ]
  for (const [dx, dy] of nearby) {
    const position = tryPosition(anchorX + dx, anchorY + dy)
    if (position) return position
  }

  const search = (areaMinLeft, areaMaxLeft, areaMinTop, areaMaxTop, available = isClear) => {
    const positions = []
    const stepX = Math.max(40, width + gap)
    const stepY = Math.max(40, height + gap)
    for (let top = areaMinTop; top <= areaMaxTop; top += stepY) {
      for (let left = areaMinLeft; left <= areaMaxLeft; left += stepX) {
        positions.push({
          left,
          top,
          distance: (left + width / 2 - anchorX) ** 2 + (top + height / 2 - anchorY) ** 2,
        })
      }
    }
    positions.sort((a, b) => a.distance - b.distance)
    return positions.find(position => available(position.left, position.top)) ?? null
  }
  const position = search(minLeft, maxLeft, minTop, maxTop)
  if (position) return position
  // After orbiting, visible circuit coordinates can lie outside the unrotated bounds.
  const visible = search(0, worldMaxLeft, 0, worldMaxTop)
  if (visible) return visible
  if (zoomOutAttempts < 20 && zoomOutCamera()) {
    return placeUnitInView(unit, zoomOutAttempts + 1)
  }
  return {left: minLeft, top: minTop}
}

function attachPartPins(unit, type, captionText) {
  const overlay = unit.visual.querySelector('.model-object')
  unit.sockets = []
  for (const name of components[type].pins) {
    const isJstPin = name === 'JST 2.0'
    const isServoPin = name === 'SERVO'
    const pin = document.createElement('button')
    const classes = ['pin', 'part-pin']
    if (isJstPin) classes.push('jst-socket')
    if (isServoPin) classes.push('servo-socket')
    if (name === '+') classes.push('pin-pos')
    if (name === '-') classes.push('pin-neg')
    pin.className = classes.join(' ')
    pin.type = 'button'
    pin.dataset.name = isJstPin ? 'JST 2.0 (VCC·S·GND)'
      : isServoPin ? 'SERVO (SIG·5V·GND)'
      : name
    pin.textContent = name
    pin.title = isJstPin
      ? `${captionText} · คลิกเพื่อเสียบสาย JST 2.0 3-pin เข้าพอร์ต A0–A8`
      : isServoPin
        ? `${captionText} · คลิกเพื่อเสียบสาย Servo 3-pin (เหลือง–แดง–ดำ) เข้าช่อง SERVO 1–4`
        : `${captionText} · ขั้ว ${name}`
    pin.setAttribute('aria-label', `${captionText} ${name}`)
    pin.style.transform = 'translate(-50%,-50%)'
    const socket = { unit, name, isJst: isJstPin, isServo: isServoPin, element: pin }
    unit.pins[name] = socket
    unit.sockets.push(socket)
    pin.onclick = () => connect(socket)
    overlay.append(pin)
  }
  unit.model.setOnUpdate(() => {
    for (const socket of unit.sockets) {
      const position = unit.model.projectPoint({ name: socket.name })
      socket.element.style.left = position.x + 'px'
      socket.element.style.top = position.y + 'px'
    }
    const projected = unit.model.getProjectedBounds?.()
    if (projected) {
      if (unit.captionEl) {
        const top = Math.max(8, Math.min(unit.visual.clientHeight - 4, projected.bottom + 6))
        unit.captionEl.style.top = top + 'px'
      }
      if (unit.rotateGizmo) {
        unit.rotateGizmo.style.top = Math.max(-4, projected.top - 6) + 'px'
      }
    }
  })
}

function normalizeDeg(deg) {
  return ((Math.round(deg) % 360) + 360) % 360
}

function attachRotateGizmo(unit) {
  const gizmo = document.createElement('div')
  gizmo.className = 'rotate-gizmo'
  gizmo.setAttribute('role', 'group')
  gizmo.setAttribute('aria-label', 'หมุนจัดแนวอุปกรณ์')
  gizmo.addEventListener('pointerdown', e => e.stopPropagation())
  gizmo.addEventListener('dblclick', e => e.stopPropagation())

  const updateDialLabel = () => {
    const { roll } = unit.model.getAngles()
    dial.textContent = normalizeDeg(roll) + '°'
  }

  const makeBtn = (text, title, onClick) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = text
    btn.title = title
    btn.setAttribute('aria-label', title)
    btn.onclick = e => {
      e.stopPropagation()
      onClick()
      updateDialLabel()
      scheduleSave()
    }
    return btn
  }

  const ccwBtn = makeBtn('↺', 'หมุนซ้าย 90° (Shift+R)', () => unit.model.rotateBy(-90))
  const cwBtn = makeBtn('↻', 'หมุนขวา 90° (R)', () => unit.model.rotateBy(90))
  const flipBtn = makeBtn('⇄', 'พลิกด้านหน้า/ด้านหลัง (F)', () => unit.model.flipSide())
  const resetBtn = makeBtn('⟳', 'คืนมุมเริ่มต้น', () => unit.model.reset())

  const dial = document.createElement('button')
  dial.type = 'button'
  dial.className = 'rotate-dial'
  dial.title = 'ลากซ้าย–ขวาเพื่อหมุนอิสระ (ทีละ 15°, กด Shift ค้างเพื่อปรับทีละ 1°) หรือคลิกเพื่อหมุน +45°'
  dial.textContent = '0°'

  let dialDrag = null
  dial.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    const { roll } = unit.model.getAngles()
    dialDrag = { id: e.pointerId, startX: e.clientX, startRoll: roll, moved: false }
    dial.setPointerCapture(e.pointerId)
    dial.classList.add('dragging')
  })
  dial.addEventListener('pointermove', e => {
    if (dialDrag?.id !== e.pointerId) return
    const dx = e.clientX - dialDrag.startX
    if (!dialDrag.moved && Math.abs(dx) < 4) return
    dialDrag.moved = true
    const raw = dialDrag.startRoll + dx * 1.4
    const snapped = e.shiftKey ? Math.round(raw) : Math.round(raw / 15) * 15
    unit.model.setRoll(snapped)
    dial.textContent = normalizeDeg(snapped) + '°'
  })
  const endDialDrag = e => {
    if (dialDrag?.id !== e.pointerId) return
    const wasMoved = dialDrag.moved
    dialDrag = null
    dial.classList.remove('dragging')
    if (!wasMoved) {
      unit.model.rotateBy(45)
      updateDialLabel()
    }
    scheduleSave()
  }
  dial.addEventListener('pointerup', endDialDrag)
  dial.addEventListener('pointercancel', endDialDrag)
  dial.addEventListener('lostpointercapture', () => {
    dialDrag = null
    dial.classList.remove('dragging')
  })

  const tumbleBtn = document.createElement('button')
  tumbleBtn.type = 'button'
  tumbleBtn.className = 'rotate-3d-handle'
  tumbleBtn.title = 'ลากเพื่อหมุนตัวโมเดลนี้แบบ 3D อิสระทุกทิศ (หรือใช้ปุ่มลูกศร ↑↓←→)'
  tumbleBtn.setAttribute('aria-label', 'ลากเพื่อหมุนโมเดล 3D อิสระ')
  tumbleBtn.textContent = '3D'

  let tumbleDrag = null
  tumbleBtn.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    tumbleDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    tumbleBtn.setPointerCapture(e.pointerId)
    tumbleBtn.classList.add('dragging')
  })
  tumbleBtn.addEventListener('pointermove', e => {
    if (tumbleDrag?.id !== e.pointerId) return
    const dx = e.clientX - tumbleDrag.x
    const dy = e.clientY - tumbleDrag.y
    tumbleDrag.x = e.clientX
    tumbleDrag.y = e.clientY
    unit.model.rotate3dBy(-dy * 0.6, dx * 0.6)
  })
  const endTumble = e => {
    if (tumbleDrag?.id !== e.pointerId) return
    tumbleDrag = null
    tumbleBtn.classList.remove('dragging')
    scheduleSave()
  }
  tumbleBtn.addEventListener('pointerup', endTumble)
  tumbleBtn.addEventListener('pointercancel', endTumble)
  tumbleBtn.addEventListener('lostpointercapture', () => {
    tumbleDrag = null
    tumbleBtn.classList.remove('dragging')
  })

  gizmo.append(ccwBtn, dial, cwBtn, tumbleBtn, flipBtn, resetBtn)
  unit.rotateGizmo = gizmo
  unit.updateRotateDial = updateDialLabel
  unit.element.append(gizmo)
  updateDialLabel()
}

function addUnit(type, restoredUnit = null) {
  const board = boards[openedBoard]
  const element = document.createElement('div')
  element.className = 'unit'
  const unit = {
    type,
    element,
    id: restoredUnit?.id ?? nextUnit++,
    pins: {},
    closed: restoredUnit?.closed ?? false,
    sim: restoredUnit?.sim ? { ...restoredUnit.sim } : {},
    ...(type === 'servo' ? {servoAngle: restoredUnit?.servoAngle ?? 90} : {}),
  }
  if (!restoredUnit) {
    if (type === 'ldr01') unit.sim = { light: environmentState.light }
    if (type === 'dht11' || type === 'sensor') {
      unit.sim = { temp: environmentState.temp, humid: environmentState.humid }
    }
    if (type === 'ir_sensor') {
      unit.sim = {
        distance: environmentState.distance,
        irLevel: Math.round((30 - environmentState.distance) / 30 * 100),
        threshold: 67,
      }
    }
  }
  nextUnit = Math.max(nextUnit, unit.id + 1)
  units.push(unit)
  const isBoard = type === 'board'
  if (isBoard) {
    element.style.left = '50%'
    element.style.top = '50%'
  } else if (restoredUnit) {
    element.style.left = restoredUnit.left + 'px'
    element.style.top = restoredUnit.top + 'px'
  }
  const model = createModel(isBoard ? board : type, unit)
  unit.model = model
  unit.visual = model.element
  if (isBoard) {
    model.setBoardCallbacks({
      onSw1Change: pressed => {
        sw1Pressed = pressed
        updateOledPopup()
      },
      onKnobChange: value => {
        knobValue = value
        updateOledPopup()
      },
      onPowerChange: on => {
        powerOn = on
        if (!powerOn && running) {
          stop()
          oledBuffer = []
          unit.model.setOledLines?.([])
          $('console').textContent = 'สวิตช์ไฟเลี้ยงถูกปิด — หยุดการทำงานชั่วคราว'
        }
        updateOledPopup()
        if (typeof powerHotspot !== 'undefined') {
          powerHotspot.dataset.state = on ? 'on' : 'off'
          powerHotspot.title = on
            ? 'สวิตช์ไฟเลี้ยง: ON (คลิกเพื่อปิด)'
            : 'สวิตช์ไฟเลี้ยง: OFF (คลิกเพื่อเปิด)'
        }
      },
      onUsbChange: connected => {
        usbConnected = connected
        updateOledPopup()
      },
      onOledClick: () => {
        updateOledPopup()
        $('oled-dialog').showModal()
      },
      onReset: () => {
        if (running) {
          stop()
          setTimeout(() => start(), 30)
        } else if (usbConnected) {
          start()
        }
      },
      onBoot: () => {
        oledBuffer = ['BOOT: HOLD', ...oledBuffer].slice(-3)
        unit.model.setOledLines?.(oledBuffer)
        updateOledPopup()
      },
    })
    const sw1Hotspot = document.createElement('button')
    sw1Hotspot.type = 'button'
    sw1Hotspot.className = 'nkp-board-hotspot nkp-sw1-hotspot'
    sw1Hotspot.title = 'SW1 (IO15) — กดปุ่ม'
    sw1Hotspot.setAttribute('aria-label', 'SW1 IO15')

    const powerHotspot = document.createElement('button')
    powerHotspot.type = 'button'
    powerHotspot.className = 'nkp-board-hotspot nkp-power-hotspot'
    powerHotspot.dataset.state = powerOn ? 'on' : 'off'
    powerHotspot.title = powerOn
      ? 'สวิตช์ไฟเลี้ยง: ON (คลิกเพื่อปิด)'
      : 'สวิตช์ไฟเลี้ยง: OFF (คลิกเพื่อเปิด)'
    powerHotspot.setAttribute('aria-label', 'สวิตช์ไฟเลี้ยง Power ON OFF')

    const stopSw1 = event => {
      event?.stopPropagation?.()
      model.pressControl?.('sw1')
      sw1Hotspot.classList.add('pressed')
    }
    sw1Hotspot.addEventListener('pointerdown', event => {
      event.preventDefault()
      event.stopPropagation()
      sw1Hotspot.setPointerCapture?.(event.pointerId)
      stopSw1(event)
    })
    const releaseSw1 = event => {
      event?.stopPropagation?.()
      model.releaseControl?.('sw1')
      sw1Hotspot.classList.remove('pressed')
    }
    sw1Hotspot.addEventListener('pointerup', releaseSw1)
    sw1Hotspot.addEventListener('pointercancel', releaseSw1)
    sw1Hotspot.addEventListener('lostpointercapture', releaseSw1)
    sw1Hotspot.addEventListener('click', event => event.stopPropagation())

    powerHotspot.addEventListener('pointerdown', event => {
      event.preventEventDefault?.()
      event.preventDefault()
      event.stopPropagation()
    })
    powerHotspot.addEventListener('click', event => {
      event.stopPropagation()
      model.pressControl?.('power')
    })

    const oledHotspot = document.createElement('button')
    oledHotspot.type = 'button'
    oledHotspot.className = 'nkp-board-hotspot nkp-oled-hotspot'
    oledHotspot.title = 'เปิดหน้าจอ OLED ขนาดใหญ่'
    oledHotspot.setAttribute('aria-label', 'เปิดหน้าจอ OLED ขนาดใหญ่')
    oledHotspot.addEventListener('pointerdown', event => {
      event.preventDefault()
      event.stopPropagation()
    })
    oledHotspot.addEventListener('click', event => {
      event.stopPropagation()
      model.pressControl?.('oled')
    })

    model.element.append(sw1Hotspot, powerHotspot, oledHotspot)
    const positionHotspots = () => {
      const sw1 = model.projectPoint({ x: 229, y: 97, z: 21.3 })
      const power = model.projectPoint({ x: 236.5, y: 142, z: 10.9 })
      const oledCenter = model.projectPoint({ x: 174.5, y: 35, z: 9.92 })
      const oledTopLeft = model.projectPoint({ x: 145.5, y: 18.5, z: 9.92 })
      const oledBottomRight = model.projectPoint({ x: 203.5, y: 51.5, z: 9.92 })
      if ([sw1, power, oledCenter, oledTopLeft, oledBottomRight].some(p => !Number.isFinite(p?.x) || !Number.isFinite(p?.y))) return

      sw1Hotspot.style.left = `${sw1.x}px`
      sw1Hotspot.style.top = `${sw1.y}px`
      powerHotspot.style.left = `${power.x}px`
      powerHotspot.style.top = `${power.y}px`
      oledHotspot.style.left = `${oledTopLeft.x}px`
      oledHotspot.style.top = `${oledTopLeft.y}px`
      oledHotspot.style.width = `${Math.max(28, Math.abs(oledBottomRight.x - oledTopLeft.x))}px`
      oledHotspot.style.height = `${Math.max(24, Math.abs(oledBottomRight.y - oledTopLeft.y))}px`
      oledHotspot.style.margin = '0'
      oledHotspot.style.borderRadius = '5px'
    }
    model.setOnUpdate?.(positionHotspots)
    const trackHotspots = () => {
      positionHotspots()
      if (sw1Hotspot.isConnected) requestAnimationFrame(trackHotspots)
    }
    requestAnimationFrame(trackHotspots)
  }
  element.append(unit.visual)
  element.addEventListener('pointerdown', event => {
    if (!handActive() && !event.target.closest('button, input, select, label')) selectUnit(unit)
  })
  unit.visual.addEventListener('focus', () => {
    if (!handActive()) selectUnit(unit)
  })
  const caption = document.createElement('div')
  caption.className = 'unit-caption'
  caption.textContent = isBoard ? board.title : components[type].label
  unit.captionEl = caption
  if (!isBoard) element.append(caption)
  if (type === 'servo') {
    unit.servoAngleLabel = document.createElement('span')
    unit.servoAngleLabel.className = 'servo-angle-readout'
    element.append(unit.servoAngleLabel)
    updateServoDisplay(unit)
  }
  if (type === 'home') {
    element.classList.add('home-unit')
    attachRotateGizmo(unit)
  } else if (type === 'pot' || type === 'tank') {
    element.classList.add(type + '-unit')
    caption.textContent = (type === 'pot' ? 'กระถาง #' : 'ถังน้ำ #') + unit.id
    attachRotateGizmo(unit)
    attachSensorControls(unit)
  } else if (type === 'climate_chamber') {
    element.classList.add('climate-chamber-unit', 'webgl-part-unit')
    caption.textContent = 'ห้องจำลองสภาพอากาศ #' + unit.id
    attachRotateGizmo(unit)
    attachSensorControls(unit)
  } else if (isBoard) {
    element.classList.add('board-unit')
    unit.sockets = []
    attachBoardPins(unit, board)
  } else {
    if (type === 'dht11' || type === 'sensor') element.classList.add('dht-sensor-unit')
    if (isPrinceBotPart(type)) {
      element.classList.add('webgl-part-unit')
      element.dataset.part = type
      element.addEventListener('dblclick', event => {
        if (!event.target.closest('button, input, label')) inspectPart3d(type)
      })
      attachPartPins(unit, type, caption.textContent)
    } else {
      element.classList.add('basic-unit')
      attachPartPins(unit, type, caption.textContent)
    }
    attachRotateGizmo(unit)
    attachSensorControls(unit)
  }
  if (restoredUnit?.rotation) {
    unit.model.setAngles(restoredUnit.rotation, false)
    unit.updateRotateDial?.()
  }
  world.append(element)
  if (!isBoard && !restoringState) {
    const position = placeUnitInView(unit)
    element.style.left = position.left + 'px'
    element.style.top = position.top + 'px'
    selectUnit(unit)
  }
  scheduleSave()
  updateEnvironmentCards()
  return unit
}

function startModelRotate(unit, e) {
  selectUnit(unit)
  const element = unit.element
  let lastX = e.clientX
  let lastY = e.clientY
  let rotated = false
  function rotateUnit(move) {
    if (move.pointerId !== e.pointerId) return
    const dx = move.clientX - lastX
    const dy = move.clientY - lastY
    if (!rotated && Math.hypot(dx, dy) < 3) return
    if (!rotated) {
      rotated = true
      element.classList.add('rotating')
    }
    lastX = move.clientX
    lastY = move.clientY
    unit.model.rotate3dBy(-dy * 0.45, dx * 0.45)
  }
  function finish(event) {
    if (event.type !== 'blur' && event.pointerId !== e.pointerId) return
    window.removeEventListener('pointermove', rotateUnit)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    window.removeEventListener('blur', finish)
    element.classList.remove('rotating')
    if (rotated) scheduleSave()
  }
  window.addEventListener('pointermove', rotateUnit)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  window.addEventListener('blur', finish)
  return true
}

function startMove(e) {
  const caption = e.target.closest('.unit-caption, .servo-angle-readout')
  const unit = caption ? units.find(item => item.element.contains(caption)) : labScene?.pick(e)
  if (!unit) return false
  if (handActive() && !caption && !e.shiftKey) {
    return startModelRotate(unit.dockedPot ?? unit.dockedTank ?? findControlParent(unit) ?? unit, e)
  }
  const element = unit.element
  const isBoard = unit.type === 'board'
  selectUnit(unit)
  const trash = $('remove')
  // Store the unbound position separately so detaching returns the probe or pump to the bench.
  const water = unit.type === 'ds18b20'
  const isPump = unit.type === 'water_pump'
  const lab = water ? waterLab : soilLab
  const targetType = isPump ? 'pump_host' : water ? 'tank' : 'pot'
  const freePosition = isPump || water || unit.type === 'soil01' ? {left:element.style.left, top:element.style.top} : null
  const start = { x: e.clientX, y: e.clientY, left: element.offsetLeft, top: element.offsetTop }
  let moved = false
  const overTrash = event => {
    const bounds = trash.getBoundingClientRect()
    return !isBoard && event.clientX >= bounds.left && event.clientX <= bounds.right &&
      event.clientY >= bounds.top && event.clientY <= bounds.bottom
  }
  function moveUnit(move) {
    if (move.pointerId !== e.pointerId) return
    const dx = move.clientX - start.x
    const dy = move.clientY - start.y
    if (!moved && Math.hypot(dx, dy) < 3) return
    if (!moved) {
      moved = true
      element.classList.add('dragging')
      if (unit.boundPot || unit.boundTank) {
        Object.assign(start, labScene.probePosition(unit))
        lab.bind(unit, null)
      } else if (unit.dockedPot || unit.dockedTank) {
        Object.assign(start, labScene.probePosition(unit))
        dockPump(unit, null)
      }
    }
    const scale = cameraScale()
    const a = labScene.unproject(0, 0)
    const b = labScene.unproject(dx / scale, dy / scale)
    const left = start.left + b.x - a.x
    const top = start.top + b.y - a.y
    const offsetX = isBoard ? element.offsetWidth / 2 : 0
    const offsetY = isBoard ? element.offsetHeight / 2 : 0
    element.style.left = Math.max(offsetX, Math.min(world.clientWidth - element.offsetWidth + offsetX, left)) + 'px'
    element.style.top = Math.max(offsetY, Math.min(world.clientHeight - element.offsetHeight + offsetY, top)) + 'px'
    if (freePosition) {
      const target = labScene.targetAt(move.clientX, move.clientY, targetType)
      const occupied = isPump ? pumpOwner(target) : lab.owner(target)
      labScene.highlightTarget(target && !occupied ? target : null)
    }
    trash.classList.toggle('drop-target', overTrash(move))
    if (unit.type === 'water_pump' || unit.type === 'pot' || unit.type === 'tank') renderSignals()
    else drawWires()
    scheduleSave()
  }
  function finish(event) {
    if (event.type !== 'blur' && event.pointerId !== e.pointerId) return
    window.removeEventListener('pointermove', moveUnit)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    window.removeEventListener('blur', finish)
    element.classList.remove('dragging')
    trash.classList.remove('drop-target')
    labScene.highlightTarget(null)
    if (moved && freePosition && event.type === 'pointerup' && !overTrash(event)) {
      const target = labScene.targetAt(event.clientX, event.clientY, targetType)
      if (isPump) {
        if (target && !pumpOwner(target)) {
          Object.assign(element.style, freePosition)
          dockPump(unit, target)
          clearSelection()
          $('circuit-tip').textContent = target.type === 'pot'
            ? `ติดตั้งปั๊มน้ำบนขอบกระถาง #${target.id} แล้ว (ลากออกเพื่อหยิบออก)`
            : `วางปั๊มน้ำจุ่มในถังน้ำ #${target.id} แล้ว (ต่อสายยางรดกระถางอัตโนมัติ)`
        } else if (target) {
          $('circuit-tip').textContent = (target.type === 'tank' ? 'ถังน้ำ' : 'กระถาง') + 'นี้มีปั๊มน้ำติดตั้งอยู่แล้ว'
        }
      } else if (target && !lab.owner(target)) {
        Object.assign(element.style, freePosition)
        lab.bind(unit, target)
        clearSelection()
        $('circuit-tip').textContent = (water ? 'จุ่ม DS18B20 ในถังน้ำ #' : 'เสียบ Soil01 ในกระถาง #') + target.id + ' แล้ว'
      } else if (target) {
        $('circuit-tip').textContent = (water ? 'ถังน้ำ' : 'กระถาง') + 'นี้มีหัววัดอยู่แล้ว'
      }
    }
    if (moved && event.type === 'pointerup' && overTrash(event)) {
      selectUnit(unit)
      trash.click()
    }
    if (moved) scheduleSave()
  }
  window.addEventListener('pointermove', moveUnit)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  window.addEventListener('blur', finish)
  return true
}

function updateContextBar() {
  const bar = $('context-bar')
  const unitActions = $('context-unit-actions')
  const unitName = $('context-unit-name')
  const hasWire = selectedWire !== -1 && Boolean(connections[selectedWire])
  const hasUnit = Boolean(selectedUnit)
  if (unitActions) unitActions.hidden = !hasUnit
  if (hasUnit && unitName) {
    unitName.textContent = selectedUnit.type === 'board'
      ? boards[activeBoard].title
      : (components[selectedUnit.type]?.shortLabel ?? components[selectedUnit.type]?.label ?? selectedUnit.type)
  }
  if (bar) bar.hidden = !hasUnit && !hasWire
}

function updateWirePalette() {
  const palette = $('wire-palette')
  const swatchesEl = $('wire-swatches')
  const straightenBtn = $('wire-straighten')
  if (!palette) return
  const conn = selectedWire !== -1 ? connections[selectedWire] : null
  palette.hidden = !conn
  updateContextBar()
  if (!conn) return
  if (swatchesEl) {
    for (const end of ['a', 'b']) {
      const pin = conn[end]
      $('move-wire-' + end).textContent = (end === 'a' ? 'ย้ายต้นสาย ' : 'ย้ายปลายสาย ') + (pin.port || pin.name)
    }
    swatchesEl.hidden = conn.kind !== 'wire'
    const currentColor = conn.color ?? activeWireColor
    for (const btn of swatchesEl.querySelectorAll('.wire-swatch')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.color === currentColor))
    }
  }
  if (straightenBtn) {
    straightenBtn.hidden = !(conn.points?.length)
  }
}

const wireSwatchesEl = $('wire-swatches')
if (wireSwatchesEl) {
  for (const { hex, label } of WIRE_COLORS) {
    const swatch = document.createElement('button')
    swatch.type = 'button'
    swatch.className = 'wire-swatch'
    swatch.dataset.color = hex
    swatch.style.background = hex
    swatch.title = 'เปลี่ยนสีสายไฟ: ' + label
    swatch.setAttribute('aria-label', 'เปลี่ยนสีสายไฟ ' + label)
    swatch.setAttribute('aria-pressed', String(hex === activeWireColor))
    swatch.onclick = () => {
      activeWireColor = hex
      if (pendingPin && !jstMode && !servoMode) {
        pendingWireColor = hex
        drawWires()
      }
      if (selectedWire !== -1 && connections[selectedWire]?.kind === 'wire') {
        connections[selectedWire].color = hex
        updateWirePalette()
        drawWires()
        saveState()
      }
    }
    wireSwatchesEl.append(swatch)
  }
}

$('wire-straighten')?.addEventListener('click', () => {
  if (selectedWire === -1 || !connections[selectedWire]) return
  connections[selectedWire].points = []
  updateWirePalette()
  drawWires()
  saveState()
})

// Commit only when a valid replacement pin is picked. Esc retains the old connection.
for (const end of ['a', 'b']) {
  $('move-wire-' + end).onclick = () => {
    const wire = connections[selectedWire]
    if (!wire) return
    cancelPin()
    clearSelection()
    const anchor = wire[end === 'a' ? 'b' : 'a']
    if (wire.kind === 'jst') setJstMode(true)
    if (wire.kind === 'servo') setServoMode(true)
    connect(anchor)
    movingWire = {wire, end}
    pendingWaypoints = [...(wire.points ?? [])]
    if (end === 'a') pendingWaypoints.reverse()
    $('circuit-tip').textContent = 'คลิกพินใหม่เพื่อย้ายสาย หรือกด Esc เพื่อใช้พินเดิม'
  }
}

function selectWireAt(index) {
  cancelPin()
  clearSelection()
  selectedWire = index
  $('remove').disabled = false
  updateWirePalette()
  drawWires()
}

function selectUnit(unit) {
  clearSelection()
  selectedUnit = unit
  unit.element.classList.add('selected')
  const card = (findControlParent(unit) ?? unit).controlCard
  card?.classList.add('selected')
  if (drawerTab === 'controls') card?.scrollIntoView({ block: 'nearest' })
  $('remove').disabled = unit.type === 'board'
  $('inspect-part').disabled = !isPrinceBotPart(unit.type)
  $('rotate-ccw').disabled = false
  $('rotate-cw').disabled = false
  $('flip-part').disabled = false
  unit.updateRotateDial?.()
  updateWirePalette()
  drawWires()
}

function clearSelection() {
  selectedUnit?.element.classList.remove('selected')
  if (selectedUnit) (findControlParent(selectedUnit) ?? selectedUnit).controlCard?.classList.remove('selected')
  selectedUnit = null
  selectedWire = -1
  $('remove').disabled = true
  $('inspect-part').disabled = true
  $('rotate-ccw').disabled = true
  $('rotate-cw').disabled = true
  $('flip-part').disabled = true
  updateWirePalette()
}

function rotateSelected(deltaRoll) {
  if (!selectedUnit) return
  selectedUnit.model.rotateBy(deltaRoll)
  selectedUnit.updateRotateDial?.()
  scheduleSave()
}

function flipSelected() {
  if (!selectedUnit) return
  selectedUnit.model.flipSide()
  selectedUnit.updateRotateDial?.()
  scheduleSave()
}

$('rotate-ccw').onclick = () => rotateSelected(-90)
$('rotate-cw').onclick = () => rotateSelected(90)
$('flip-part').onclick = () => flipSelected()

window.addEventListener('keydown', event => {
  if ($('lab').hidden) return
  if (event.target.closest('textarea, input, select, [contenteditable]')) return
  if (event.key === 'Escape' && pendingPin) {
    event.preventDefault()
    cancelPin()
    return
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    if (event.key === 'z' || event.key === 'Z') {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
      return
    }
    if (event.key === 'y' || event.key === 'Y') {
      event.preventDefault()
      redo()
      return
    }
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if ((event.key === 'Delete' || event.key === 'Backspace') && (selectedWire !== -1 || (selectedUnit && selectedUnit.type !== 'board'))) {
    event.preventDefault()
    $('remove').click()
    return
  }
  if (!selectedUnit) return
  if (event.key === 'r' || event.key === 'R') {
    event.preventDefault()
    rotateSelected(event.shiftKey ? -90 : 90)
  } else if (event.key === 'f' || event.key === 'F') {
    event.preventDefault()
    flipSelected()
  } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault()
    const deltas = { ArrowUp: [-15, 0], ArrowDown: [15, 0], ArrowLeft: [0, -15], ArrowRight: [0, 15] }
    const [dp, dy] = deltas[event.key]
    selectedUnit.model.rotate3dBy(dp, dy)
    scheduleSave()
  }
})

$('inspect-part').onclick = () => {
  if (selectedUnit && isPrinceBotPart(selectedUnit.type)) inspectPart3d(selectedUnit.type)
}

$('remove').onclick = () => {
  pushHistory()
  if (selectedWire !== -1) connections.splice(selectedWire, 1)
  if (selectedUnit && selectedUnit.type !== 'board') {
    connections = connections.filter(conn => conn.a.unit !== selectedUnit && conn.b.unit !== selectedUnit)
    if (movingWire || pendingPin?.unit === selectedUnit) cancelPin()
    if (selectedUnit.type === 'pot') {
      const probe = soilLab.owner(selectedUnit)
      if (probe) probe.boundPot = null
      const dockedPump = pumpOwner(selectedUnit)
      if (dockedPump) {
        dockedPump.dockedPot = null
        dockedPump.element.classList.remove('in-pump-dock')
      }
    }
    if (selectedUnit.type === 'tank') {
      const probe = waterLab.owner(selectedUnit)
      if (probe) probe.boundTank = null
      const dockedPump = pumpOwner(selectedUnit)
      if (dockedPump) {
        dockedPump.dockedTank = null
        dockedPump.element.classList.remove('in-pump-dock')
      }
    }
    if (selectedUnit.type === 'water_pump' && selectedUnit.dockedPot) {
      selectedUnit.dockedPot.model.setSimState?.({ pumpDocked: false })
      selectedUnit.dockedPot = null
    }
    if (selectedUnit.type === 'light_source' && selectedUnit.boundLdr) selectedUnit.boundLdr.boundLightSource = null
    if (selectedUnit.type === 'ldr01' && selectedUnit.boundLightSource) selectedUnit.boundLightSource.boundLdr = null
    if (selectedUnit.type === 'climate_chamber' && selectedUnit.boundDht) selectedUnit.boundDht.boundClimateChamber = null
    if ((selectedUnit.type === 'dht11' || selectedUnit.type === 'sensor') && selectedUnit.boundClimateChamber) selectedUnit.boundClimateChamber.boundDht = null
    if (selectedUnit.type === 'ir_object' && selectedUnit.boundIrSensor) selectedUnit.boundIrSensor.boundIrTarget = null
    if (selectedUnit.type === 'ir_sensor' && selectedUnit.boundIrTarget) selectedUnit.boundIrTarget.boundIrSensor = null
    disposeUnit(selectedUnit)
    units = units.filter(unit => unit !== selectedUnit)
    soilLab.refresh()
    waterLab.refresh()
    redrawEnvironmentBindings()
    syncControlsPanel()
  }
  clearSelection()
  drawWires()
  renderSignals()
  updateEnvironmentCards()
  saveState()
}
$('clear-circuit').onclick = () => {
  stop()
  activePumpStreams = []
  labScene?.setPumpStreams([])
  updatePumpWaterTimer()
  cancelPin()
  const board = units.find(unit => unit.type === 'board')
  for (const unit of units) {
    if (unit !== board) disposeUnit(unit)
  }
  units = board ? [board] : []
  syncControlsPanel()
  connections = []
  nextUnit = board ? board.id + 1 : 0
  clearSelection()
  drawWires()
  renderSignals()
  updateEnvironmentCards()
  $('circuit-tip').textContent = 'ล้างอุปกรณ์และสายไฟแล้ว'
  saveState()
}
function cancelPin() {
  movingWire = null
  pendingPin?.element.classList.remove('active')
  pendingPin = null
  pendingWaypoints = []
  pendingCursor = null
  setJstMode(false)
  setServoMode(false)
  $('wire-toggle').setAttribute('aria-pressed', 'false')
  $('circuit-tip').textContent = handActive()
    ? 'โหมดมือ: ลากบนตัวโมเดลเพื่อหมุน 3D 360° · Shift+ลากหรือลากชื่อเพื่อย้าย · ลากพื้นเพื่อเลื่อน · ล้อเมาส์เพื่อซูม'
    : 'ลากบอร์ดหรือใช้ปุ่ม 3D เหนืออุปกรณ์เพื่อหมุน 360° · ลากอุปกรณ์เพื่อย้าย · คลิกพินเพื่อต่อสาย · Delete เพื่อลบ'
  drawWires()
}

function defaultColorForPins(pinA, pinB) {
  const names = [pinA.name, pinB.name]
  if (names.some(n => ['5V', '3V3', 'VBUS', 'VCC', '+'].includes(n))) return '#ef4444'
  if (names.some(n => ['GND', 'AGND', '-'].includes(n))) return '#1f2937'
  return pendingWireColor
}

function smartWireColor(sourcePin) {
  const name = String(sourcePin?.name ?? '').trim().toUpperCase()
  if (['5V', '3V3', 'VCC', 'VIN', 'VBUS', 'VSYS', '+'].includes(name)) return '#ef4444'
  if (['GND', 'AGND', '-'].includes(name)) return '#1f2937'
  const signalColors = ['#38bdf8', '#22c55e', '#eab308', '#f97316', '#a855f7']
  const signalWireCount = connections.filter(conn => conn.kind !== 'jst').length
  return signalColors[signalWireCount % signalColors.length]
}

function clientToWorldPoint(clientX, clientY, snap = true) {
  const origin = $('wires').getBoundingClientRect()
  const scale = cameraScale()
  let {x,y} = labScene.unproject((clientX - origin.left) / scale, (clientY - origin.top) / scale)
  if (snap) {
    x = Math.round(x / 16) * 16
    y = Math.round(y / 16) * 16
  }
  return {
    x: Math.max(8, Math.min(world.clientWidth - 8, x)),
    y: Math.max(8, Math.min(world.clientHeight - 8, y)),
  }
}

function snapOrthogonalPoint(point, reference) {
  if (!reference) return point
  return Math.abs(point.x - reference.x) >= Math.abs(point.y - reference.y)
    ? { x: point.x, y: reference.y }
    : { x: reference.x, y: point.y }
}

function connect(pin) {
  const clickedSensorJst = pin.isJst && pin.unit.type !== 'board'
  const clickedServoPart = pin.isServo && pin.unit.type !== 'board'
  const wantJst = jstMode || clickedSensorJst || (pendingPin?.isJst && pendingPin.unit.type !== 'board')
  const wantServo = !wantJst && (servoMode || clickedServoPart || (pendingPin?.isServo && pendingPin.unit.type !== 'board'))

  if (!pendingPin) {
    if (selectedWire !== -1) clearSelection()
    if (jstMode && !pin.isJst) {
      $('circuit-tip').textContent = 'สาย JST 2.0 ใช้ต่อเฉพาะพอร์ต A0–A8 บนบอร์ดกับช่อง JST 2.0 ของเซนเซอร์/รีเลย์'
      return
    }
    if (servoMode && !pin.isServo) {
      $('circuit-tip').textContent = 'สาย Servo 3-pin ใช้ต่อเฉพาะช่อง SERVO 1–4 บนบอร์ดกับหัวต่อ SERVO ของ Servo Motor'
      return
    }
    pendingPin = pin
    pendingWireColor = wantServo ? '#eab308' : jstMode ? '#57dfbd' : smartWireColor(pin)
    pendingWaypoints = []
    pendingCursor = null
    pin.element.classList.add('active')
    if (wantJst) {
      setJstMode(true)
      $('circuit-tip').textContent = pin.unit.type === 'board'
        ? `เลือกช่อง JST 2.0 ของเซนเซอร์/รีเลย์เพื่อเสียบเข้ากับ ${pin.port} (${pin.name}) · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
        : `เลือกพอร์ต JST 2.0 (A0–A8) บนบอร์ด NKP_ONE เพื่อเสียบสายจาก ${components[pin.unit.type].shortLabel} · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
    } else if (wantServo) {
      setServoMode(true)
      $('circuit-tip').textContent = pin.unit.type === 'board'
        ? `เลือกหัวต่อ SERVO ของ Servo Motor เพื่อเสียบเข้ากับ ${pin.port} (${pin.name}) · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
        : `เลือกช่อง SERVO 1–4 (เหลือง–แดง–ดำ) บนบอร์ด NKP_ONE เพื่อเสียบสายจาก Servo Motor · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
    } else {
      $('wire-toggle').setAttribute('aria-pressed', 'true')
      $('circuit-tip').textContent = `เลือกพินปลายทางสำหรับ ${pin.name} · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม (Esc ยกเลิก)`
    }
    drawWires()
    return
  }

  if (pendingPin === pin) {
    cancelPin()
    return
  }

  if (movingWire) {
    const { wire, end } = movingWire
    if (wire.kind === 'jst') {
      if (!pin.isJst || (pin.unit.type === 'board') === (pendingPin.unit.type === 'board') ||
          connections.some(c => c !== wire && c.kind === 'jst' && (c.a === pin || c.b === pin))) {
        $('circuit-tip').textContent = 'เลือกพอร์ต JST ที่ว่างและตรงกับชนิดปลายสายเดิม หรือกด Esc เพื่อยกเลิก'
        return
      }
    } else if (wire.kind === 'servo') {
      if (!pin.isServo || (pin.unit.type === 'board') === (pendingPin.unit.type === 'board') ||
          connections.some(c => c !== wire && c.kind === 'servo' && (c.a === pin || c.b === pin))) {
        $('circuit-tip').textContent = 'เลือกช่อง SERVO 1–4 ที่ว่างและตรงกับชนิดปลายสายเดิม หรือกด Esc เพื่อยกเลิก'
        return
      }
    } else if ((pin.isJst && pin.unit.type !== 'board') || (pin.isServo && pin.unit.type !== 'board') || connections.some(c =>
        c !== wire && [c.a,c.b].includes(pin) && [c.a,c.b].includes(pendingPin))) {
      $('circuit-tip').textContent = 'เลือกพินจัมเปอร์ที่ไม่ซ้ำกับสายเดิม หรือกด Esc เพื่อยกเลิก'
      return
    }
    wire[end] = pin
    wire.points = end === 'b' ? pendingWaypoints : [...pendingWaypoints].reverse()
  } else if (wantJst) {
    const validJstPair = pendingPin.isJst && pin.isJst &&
      ((pendingPin.unit.type === 'board' && pin.unit.type !== 'board') ||
       (pendingPin.unit.type !== 'board' && pin.unit.type === 'board'))
    if (!validJstPair) {
      $('circuit-tip').textContent = 'สาย JST 2.0 ต้องเสียบคู่ระหว่างพอร์ต A0–A8 บนบอร์ด กับช่อง JST 2.0 บนเซนเซอร์/รีเลย์'
      return
    }
    // Replace any existing JST cable already plugged into either socket (just like a physical JST plug!)
    connections = connections.filter(c => !(c.kind === 'jst' && (c.a === pendingPin || c.b === pendingPin || c.a === pin || c.b === pin)))
    connections.push({ a: pendingPin, b: pin, kind: 'jst', points: [...pendingWaypoints] })
  } else if (wantServo) {
    const validServoPair = pendingPin.isServo && pin.isServo &&
      ((pendingPin.unit.type === 'board' && pin.unit.type !== 'board') ||
       (pendingPin.unit.type !== 'board' && pin.unit.type === 'board'))
    if (!validServoPair) {
      $('circuit-tip').textContent = 'สาย Servo 3-pin ต้องเสียบคู่ระหว่างช่อง SERVO 1–4 บนบอร์ด กับหัวต่อ SERVO ของ Servo Motor'
      return
    }
    // Replace any existing Servo cable already plugged into either socket
    connections = connections.filter(c => !(c.kind === 'servo' && (c.a === pendingPin || c.b === pendingPin || c.a === pin || c.b === pin)))
    connections.push({ a: pendingPin, b: pin, kind: 'servo', points: [...pendingWaypoints] })
  } else {
    if (pin.isJst && pin.unit.type !== 'board') {
      $('circuit-tip').textContent = 'ช่องนี้ใช้หัวต่อ JST 2.0 3-pin กรุณาต่อเข้าพอร์ต A0–A8 ด้วยสาย JST 2.0'
      return
    }
    if (pin.isServo && pin.unit.type !== 'board') {
      $('circuit-tip').textContent = 'Servo Motor ใช้สาย Servo 3-pin กรุณาเสียบเข้าช่อง SERVO 1–4 บนบอร์ด'
      return
    }
    const exists = connections.some(c =>
      (c.a === pendingPin && c.b === pin) || (c.a === pin && c.b === pendingPin))
    if (!exists) {
      connections.push({
        a: pendingPin,
        b: pin,
        kind: 'wire',
        color: defaultColorForPins(pendingPin, pin),
        points: [...pendingWaypoints],
      })
    }
  }
  cancelPin()
  renderSignals()
  drawWires()
  saveState()
}

// Live wire preview + click empty workspace to add wire bend waypoints
const worldSurface = world.closest('.world-wrap')
worldSurface.addEventListener('pointermove', event => {
  if (!pendingPin || handActive()) return
  const point = clientToWorldPoint(event.clientX, event.clientY, !event.shiftKey)
  if (event.shiftKey) {
    const reference = pendingWaypoints.at(-1) ?? labScene.pinOnPlane(pendingPin)
    pendingCursor = snapOrthogonalPoint(point, reference)
  } else {
    pendingCursor = point
  }
  drawWires()
})
worldSurface.addEventListener('pointerdown', event => {
  if (handActive()) return
  if (!pendingPin) {
    if (event.button === 0 && !event.target.closest('.pin, button, .camera-tools, .lab-dock, .context-bar, .rotate-gizmo, .wire-waypoint, .wire-mid-handle, [data-index]')) {
      const caption = event.target.closest('.unit-caption, .servo-angle-readout')
      const hitUnit = caption ? units.find(item => item.element.contains(caption)) : labScene?.pick(event)
      if (hitUnit && hitUnit.type !== 'board') {
        event.preventDefault()
        if (event.altKey) startModelRotate(hitUnit, event)
        else startMove(event)
        return
      }
      if (hitUnit) {
        event.preventDefault()
        startModelRotate(hitUnit, event)
        return
      }
      if (selectedUnit || selectedWire !== -1) {
        clearSelection()
        drawWires()
      }
    }
    return
  }
  if (event.button === 2) {
    event.preventDefault()
    cancelPin()
    return
  }
  if (event.button !== 0) return
  if (event.target.closest('.pin, button, .camera-tools, .lab-dock, .context-bar, .rotate-gizmo')) return
  if (event.target.closest('.unit:not(.board-unit)')) return
  let pt = clientToWorldPoint(event.clientX, event.clientY, !event.shiftKey)
  if (event.shiftKey) {
    const reference = pendingWaypoints.at(-1) ?? labScene.pinOnPlane(pendingPin)
    pt = snapOrthogonalPoint(pt, reference)
  }
  pendingWaypoints.push(pt)
  pendingCursor = pt
  drawWires()
})
worldSurface.addEventListener('contextmenu', event => {
  if (pendingPin) {
    event.preventDefault()
    cancelPin()
  }
})

function startWaypointDrag(event, conn, wpIndex) {
  event.stopPropagation()
  event.preventDefault()
  const move = e => {
    if (e.pointerId !== event.pointerId) return
    let point = clientToWorldPoint(e.clientX, e.clientY, !e.shiftKey)
    if (e.shiftKey) {
      let reference
      if (wpIndex > 0) {
        reference = conn.points[wpIndex - 1]
      } else {
        reference = labScene.pinOnPlane(conn.a)
      }
      point = snapOrthogonalPoint(point, reference)
    }
    conn.points[wpIndex] = point
    drawWires()
  }
  const finish = e => {
    if (e.type !== 'blur' && e.pointerId !== event.pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    window.removeEventListener('blur', finish)
    updateWirePalette()
    saveState()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  window.addEventListener('blur', finish)
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

function wirePinLabel(pin) {
  if (pin.unit?.type === 'board') return `NKP_ONE (${pin.name})`
  const label = components[pin.unit?.type]?.shortLabel ?? components[pin.unit?.type]?.label ?? pin.unit?.type ?? 'อุปกรณ์'
  return `${label} (${pin.name})`
}

function drawWires() {
  world.querySelectorAll('.wire-pin-highlight').forEach(pin => pin.classList.remove('wire-pin-highlight'))
  world.querySelectorAll('.pin.connected').forEach(pin => pin.classList.remove('connected'))
  for (const conn of connections) {
    conn.a?.element?.classList.add('connected')
    conn.b?.element?.classList.add('connected')
  }
  const svg = $('wires')
  svg.replaceChildren()
  if (!labScene || $('lab').hidden) return
  const preview = pendingPin && pendingCursor ? {
    a:pendingPin, b:pendingCursor, waypoints:pendingWaypoints,
    kind: servoMode ? 'servo' : jstMode ? 'jst' : 'wire',
    color:movingWire?.wire.color ?? pendingWireColor,
  } : null
  labScene.sync(connections, selectedWire, preview, shortedWireIndices)
  // Project signal indicators and editing controls onto the same 3D cable path.
  const level = running && usbConnected && units.length ? signalNetwork() : () => undefined
  connections.forEach((conn, index) => {
    const path = labScene.path(index)
    if (!path.length) return
    const dMain = 'M' + path.map(p => p.x + ' ' + p.y).join(' L')
    const onWireClick = event => {
      const socket = document.elementsFromPoint(event.clientX, event.clientY)
        .find(element => element.matches('.pin'))
      if (socket) {
        socket.click()
        return
      }
      selectWireAt(index)
    }

    const hit = svgEl('path', {
      d:dMain, stroke:'transparent', 'stroke-width':16, fill:'none', 'data-index':index,
    })
    const title = svgEl('title')
    title.textContent = wirePinLabel(conn.a) + ' ↔ ' + wirePinLabel(conn.b)
    hit.append(title)
    const highlight = active => {
      for (const pin of [conn.a, conn.b]) pin.element.classList.toggle('wire-pin-highlight', active)
    }
    hit.addEventListener('pointerenter', () => highlight(true))
    hit.addEventListener('pointerleave', () => highlight(false))
    hit.addEventListener('contextmenu', event => {
      if (handActive() || pendingPin) return
      event.preventDefault()
      pushHistory()
      clearSelection()
      connections.splice(index, 1)
      drawWires()
      renderSignals()
      scheduleSave()
    })
    hit.onclick = onWireClick
    if (pendingPin) hit.style.pointerEvents = 'none'
    if (conn.kind === 'wire') {
      svg.append(svgEl('path', {
        d:dMain, class:'wire-shadow', fill:'none', stroke:'#000', 'stroke-width':3,
        'pointer-events':'none',
      }))
    }
    svg.append(hit)
    if (!shortedWireIndices.has(index) && (level(conn.a) > 0 || level(conn.b) > 0)) {
      svg.append(svgEl('path', {
        d:dMain, class:'wire-flow', fill:'none', stroke:'#fff7b2',
        'stroke-width': (conn.kind === 'jst' || conn.kind === 'servo') ? 3 : 2.4, 'stroke-linecap':'round',
        'stroke-dasharray':'5 10', 'pointer-events':'none',
      }))
    }
    if (conn.kind === 'wire') {
      for (const point of [path[0], path.at(-1)]) {
        svg.append(svgEl('rect', {
          x:point.x-3.5, y:point.y-3.5, width:7, height:7, rx:2,
          fill:'#263746', stroke:'#0b111b', class:'wire-jumper-boot', 'pointer-events':'none',
        }))
      }
    }
    if (index === selectedWire) {
      conn.points ??= []
      for (let i = 0; i <= conn.points.length; i++) {
        const point = labScene.mid(index, i)
        if (!point) continue
        const { x:mx, y:my } = point
        const mid = svgEl('circle', {
          cx: mx, cy: my, r: 5,
          fill: '#0f1d33',
          stroke: '#57dfbd',
          'stroke-width': 1.6,
          class: 'wire-mid-handle',
        })
        mid.addEventListener('pointerdown', e => {
          if (e.button !== 0) return
          conn.points.splice(i, 0, labScene.unproject(mx, my))
          startWaypointDrag(e, conn, i)
          drawWires()
        })
        svg.append(mid)
      }
      conn.points.forEach((point, wpIdx) => {
        const wp = labScene.projectWaypoint(point)
        const dot = svgEl('circle', {
          cx: wp.x, cy: wp.y, r: 6.5,
          fill: '#57dfbd',
          stroke: '#071422',
          'stroke-width': 2,
          class: 'wire-waypoint',
        })
        dot.addEventListener('pointerdown', e => {
          if (e.button !== 0) return
          startWaypointDrag(e, conn, wpIdx)
        })
        dot.addEventListener('dblclick', e => {
          e.stopPropagation()
          conn.points.splice(wpIdx, 1)
          updateWirePalette()
          drawWires()
          saveState()
        })
        svg.append(dot)
      })
    }
  })

  // Live preview wire while user is routing a new wire
  if (pendingPin && pendingCursor) {
    for (const point of pendingWaypoints) {
      const wp = labScene.projectWaypoint(point)
      const dot = svgEl('circle', { cx: wp.x, cy: wp.y, r: 4.5, fill: '#57dfbd', stroke: '#071422', 'stroke-width': 1.5 })
      dot.style.pointerEvents = 'none'
      svg.append(dot)
    }
  }
}
window.addEventListener('resize', drawWires)

// Find any JST sensor plugged directly into a given board pin name (e.g. 'GPIO39')
function findJstSensorOnPin(pinName) {
  const board = units[0]
  if (!board) return null
  const socket = board.pins[pinName]
  if (!socket) return null
  for (const conn of connections) {
    if (conn.kind !== 'jst') continue
    if (conn.a === socket && conn.b.unit !== board) return conn.b.unit
    if (conn.b === socket && conn.a.unit !== board) return conn.a.unit
  }
  return null
}

function isJstUnitPowered(unit) {
  if (!usbConnected) return false
  return connections.some(c => c.kind === 'jst' && (c.a.unit === unit || c.b.unit === unit))
}

function getRelayBoardPin(unit) {
  const board = units[0]
  if (!board || !unit) return null
  for (const c of connections) {
    if (c.kind !== 'jst') continue
    if (c.a.unit === unit && c.b.unit === board) return c.b
    if (c.b.unit === unit && c.a.unit === board) return c.a
  }
  return null
}

function isRelayEnergized(unit) {
  if (!usbConnected || !unit || unit.type !== 'relay01') return false
  const boardPin = getRelayBoardPin(unit)
  if (!boardPin) return false
  if (running && modes[boardPin.name] === 'OUTPUT') {
    return outputs[boardPin.name] === 1
  }
  return Boolean(unit.sim.manualOn)
}

function signalNetwork() {
  const board = units[0]
  const direct = connections.filter(c => c.kind === 'wire').map(c => [c.a, c.b])
  for (const pin of board.sockets) {
    if (pin !== board.pins[pin.name]) direct.push([pin, board.pins[pin.name]])
  }
  for (const unit of units) {
    if (unit.type === 'relay01') {
      const contact = isRelayEnergized(unit) ? unit.pins.NO : unit.pins.NC
      if (unit.pins.C && contact) direct.push([unit.pins.C, contact])
    }
  }
  const edges = [...direct]
  for (const unit of units) {
    if (unit.type === 'resistor' || (unit.type === 'switch' && unit.closed)) {
      edges.push([unit.pins['1'], unit.pins['2']])
    }
  }
  const drives = new Map()
  if (usbConnected) {
    for (const [name, pin] of Object.entries(board.pins)) {
      if (['GND', 'AGND'].includes(name)) drives.set(pin, 0)
      if (['5V', '3V3', 'VBUS'].includes(name)) drives.set(pin, 1)
      if (modes[name] === 'OUTPUT') drives.set(pin, outputs[name] ?? 0)
    }
  }

  function level(pin, omitResistors = false) {
    if (!pin) return undefined
    const seen = new Set([pin])
    const queue = [pin]
    for (const current of queue) {
      for (const [a, b] of omitResistors ? direct : edges) {
        const next = current === a ? b : current === b ? a : null
        if (next && !seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    const levels = new Set(queue.filter(p => drives.has(p)).map(p => drives.get(p)))
    if (levels.size > 1) return undefined
    if (levels.size === 1) return levels.values().next().value
    return queue.some(p => p.unit === board && modes[p.name] === 'INPUT_PULLUP') ? 1 : undefined
  }

  // Evaluate IR Sensor DO output (active-LOW when object/flame >= trimpot threshold!)
  for (const unit of units) {
    if (unit.type === 'ir_object' && unit.irStatusBadge) {
      const d = unit.sim.distance ?? 15
      unit.irStatusBadge.textContent = d <= 10
        ? 'ตรวจพบวัตถุ (0 / LOW)'
        : 'ไม่พบวัตถุ (1 / HIGH)'
    }
    if (unit.type === 'ir_sensor') {
      const powered = level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0
      if (powered) {
        const detected = (unit.sim.distance ?? 15) <= 10
        drives.set(unit.pins.DO, detected ? 0 : 1)
      }
    }
  }

  const gates = units.filter(unit => unit.type === 'ic')
  for (let pass = 0; pass < gates.length * 4; pass++) {
    let changed = false
    for (const { pins } of gates) {
      const powered = level(pins.VCC) === 1 && level(pins.GND) === 0
      for (let n = 1; n <= 4; n++) {
        const a = level(pins[n + 'A']), b = level(pins[n + 'B']), out = pins[n + 'Y']
        const value = powered && a !== undefined && b !== undefined ? Number(!(a && b)) : undefined
        if (value !== drives.get(out)) {
          changed = true
          if (value === undefined) drives.delete(out)
          else drives.set(out, value)
        }
      }
    }
    if (!changed) break
  }
  return level
}

function directlyConnected(first, second) {
  if (!first || !second) return false
  const board = units.find(unit => unit.type === 'board')
  const edges = connections.filter(connection => connection.kind === 'wire')
    .map(connection => [connection.a, connection.b])
  for (const pin of board?.sockets ?? []) {
    const boardPin = board.pins[pin.name]
    if (pin !== boardPin) edges.push([pin, boardPin])
  }
  const seen = new Set([first])
  const queue = [first]
  for (const current of queue) {
    if (current === second) return true
    for (const [a, b] of edges) {
      const next = current === a ? b : current === b ? a : null
      if (next && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return false
}

function readAnalogValue(pinName) {
  const jstSensor = findJstSensorOnPin(pinName)
  if (jstSensor && isJstUnitPowered(jstSensor)) {
    if (jstSensor.type === 'ldr01') return Math.round(((jstSensor.sim.light ?? 50) / 100) * 4095)
    if (jstSensor.type === 'soil01') return soilAdc(soilReading(jstSensor))
  }
  // Check wired IR sensor AO pin
  const board = units[0]
  const boardPin = board?.pins[pinName]
  if (boardPin) {
    const level = signalNetwork()
    const seen = new Set([boardPin])
    const queue = [boardPin]
    for (const cur of queue) {
      for (const c of connections) {
        if (c.kind !== 'wire') continue
        const nxt = cur === c.a ? c.b : cur === c.b ? c.a : null
        if (nxt && !seen.has(nxt)) { seen.add(nxt); queue.push(nxt) }
      }
    }
    for (const p of queue) {
      if (p.unit.type === 'ir_sensor' && p.name === 'AO') {
        const powered = level(p.unit.pins.VCC) === 1 && level(p.unit.pins.GND) === 0
        if (powered) return Math.round(((30 - (p.unit.sim.distance ?? 15)) / 30) * 4095)
      }
    }
    const digital = level(boardPin)
    if (digital === 1) return 4095
    if (digital === 0) return 0
  }
  return 0
}

function diagnoseCircuit(level) {
  const issues = []
  const nextShorted = new Set()
  const board = units[0]

  // Clear previous unit warning/error classes
  for (const unit of units) {
    unit.element.classList.remove('diag-warn-unit', 'diag-error-unit')
  }

  if (board && usbConnected) {
    // 1. Detect zero-resistance direct short circuits (5V/HIGH <-> GND/LOW or conflicting OUTPUTs)
    const directEdges = []
    connections.forEach((c, idx) => {
      if (c.kind === 'wire') directEdges.push({ a: c.a, b: c.b, idx })
    })
    for (const pin of board.sockets) {
      if (pin !== board.pins[pin.name]) directEdges.push({ a: pin, b: board.pins[pin.name], idx: -1 })
    }
    for (const unit of units) {
      if (unit.type === 'switch' && unit.closed) {
        directEdges.push({ a: unit.pins['1'], b: unit.pins['2'], idx: -1 })
      } else if (unit.type === 'relay01') {
        const contact = isRelayEnergized(unit) ? unit.pins.NO : unit.pins.NC
        if (unit.pins.C && contact) directEdges.push({ a: unit.pins.C, b: contact, idx: -1 })
      }
    }

    const drives = new Map()
    for (const [name, pin] of Object.entries(board.pins)) {
      if (['GND', 'AGND'].includes(name)) drives.set(pin, { v: 0, name })
      if (['5V', '3V3', 'VBUS'].includes(name)) drives.set(pin, { v: 1, name })
      if (modes[name] === 'OUTPUT') drives.set(pin, { v: outputs[name] ?? 0, name })
    }

    const visited = new Set()
    for (const [startPin] of drives) {
      if (visited.has(startPin)) continue
      const compPins = new Set([startPin])
      const compWireIdxs = new Set()
      const queue = [startPin]
      visited.add(startPin)
      for (const cur of queue) {
        for (const edge of directEdges) {
          const nxt = cur === edge.a ? edge.b : cur === edge.b ? edge.a : null
          if (nxt) {
            if (edge.idx >= 0) compWireIdxs.add(edge.idx)
            if (!compPins.has(nxt)) {
              compPins.add(nxt)
              visited.add(nxt)
              queue.push(nxt)
            }
          }
        }
      }
      const highs = []
      const lows = []
      for (const p of compPins) {
        const d = drives.get(p)
        if (!d) continue
        if (d.v === 1) highs.push(d.name)
        else lows.push(d.name)
      }
      if (highs.length && lows.length) {
        for (const wi of compWireIdxs) nextShorted.add(wi)
        const firstWire = [...compWireIdxs][0] ?? -1
        issues.push({
          severity: 'error',
          title: `⚡ ลัดวงจร (Short Circuit): ${highs[0]} ↔ ${lows[0]}`,
          detail: 'ห้ามต่อไฟเลี้ยง/เอาต์พุต HIGH ตรงเข้า GND หรือ LOW โดยไม่ผ่านโหลด/ตัวต้านทาน',
          wireIndex: firstWire,
        })
      }
    }
  }

  const hasWireOnPin = pin => connections.some(c => c.a === pin || c.b === pin)

  for (const unit of units) {
    if (unit.type === 'board') continue
    if (unit.type === 'led') {
      const directShort = level(unit.pins.A, true) === 1 && level(unit.pins.K, true) === 0
      if (directShort) {
        unit.element.classList.add('diag-error-unit')
        issues.push({
          severity: 'warn',
          title: '💡 LED ต่อตรงไม่ผ่านตัวต้านทาน',
          detail: 'ควรต่อตัวต้านทาน 220 Ω อนุกรมกับขา A หรือ K เพื่อป้องกันหลอดขาด',
          unit,
        })
      }
    } else if (unit.type === 'water_pump' || unit.type === 'buzzer' || unit.type === 'mini_fan') {
      if (level(unit.pins['+']) === 0 && level(unit.pins['-']) === 1) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: `⚠ ${components[unit.type].shortLabel} ต่อขั้วกลับด้าน (+ / -)`,
          detail: 'สลับสายให้ขั้ว + (แดง) รับไฟบวก/M1 และขั้ว - (ดำ) ต่อ GND',
          unit,
        })
      }
    } else if (['ldr01', 'soil01', 'dht11', 'ds18b20', 'relay01'].includes(unit.type)) {
      const hasJst = connections.some(c => c.kind === 'jst' && (c.a.unit === unit || c.b.unit === unit))
      if (!hasJst) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: `🔌 ${components[unit.type].shortLabel} ยังไม่ได้เสียบสาย JST 2.0`,
          detail: 'คลิกช่อง JST 2.0 บนตัวอุปกรณ์ แล้วคลิกพอร์ต A0–A8 บนบอร์ด NKP_ONE',
          unit,
        })
      }
    } else if (unit.type === 'servo') {
      const hasServoCable = connections.some(c => c.kind === 'servo' && (c.a.unit === unit || c.b.unit === unit))
      if (!hasServoCable) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: '🔌 Servo Motor ยังไม่ได้เสียบสาย Servo 3-pin',
          detail: 'คลิกหัวต่อ SERVO บน Servo Motor แล้วคลิกช่อง SERVO 1–4 บนบอร์ด NKP_ONE',
          unit,
        })
      }
    } else if (['ir_sensor', 'sensor', 'ic', 'ultrasonic'].includes(unit.type)) {
      const anyConnected = Object.values(unit.pins).some(hasWireOnPin)
      const vccOk = level(unit.pins.VCC) === 1
      const gndOk = level(unit.pins.GND) === 0
      if (anyConnected && (!vccOk || !gndOk)) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: `🔋 ${components[unit.type].label} ไฟเลี้ยงยังไม่ครบ`,
          detail: `ตรวจสอบสาย ${!vccOk ? 'VCC → 5V' : ''}${!vccOk && !gndOk ? ' และ ' : ''}${!gndOk ? 'GND → GND' : ''}`,
          unit,
        })
      }
    }
  }

  const prevShortKey = [...shortedWireIndices].join(',')
  shortedWireIndices = nextShorted
  currentDiagnostics = issues
  if (prevShortKey !== [...shortedWireIndices].join(',')) drawWires()

  const badge = $('diag-badge')
  const list = $('diag-list')
  if (badge && list) {
    const errors = issues.filter(i => i.severity === 'error')
    badge.classList.remove('diag-ok', 'diag-warn', 'diag-error')
    if (errors.length) {
      badge.classList.add('diag-error')
      badge.textContent = `✕ ลัดวงจร (${errors.length})`
    } else if (issues.length) {
      badge.classList.add('diag-warn')
      badge.textContent = `⚠ ${issues.length} คำเตือน`
    } else {
      badge.classList.add('diag-ok')
      badge.textContent = '✓ วงจรปกติ'
    }
    list.replaceChildren()
    if (!issues.length) {
      const ok = document.createElement('div')
      ok.className = 'diag-empty'
      ok.textContent = '✓ ไม่พบจุดลัดวงจรหรือการต่อไฟผิดพลาด'
      list.append(ok)
    } else {
      for (const issue of issues) {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = `diag-item ${issue.severity}`
        btn.innerHTML = `<strong>${issue.title}</strong><span>${issue.detail}</span>`
        btn.onclick = () => {
          $('diag-menu').open = false
          if (issue.unit) selectUnit(issue.unit)
          else if (issue.wireIndex >= 0) selectWireAt(issue.wireIndex)
        }
        list.append(btn)
      }
    }
  }

  if (running && shortedWireIndices.size > 0) {
    stop()
    log('⚡ หยุดอัตโนมัติ: ตรวจพบการลัดวงจร (Short Circuit) กรุณาแก้ไขสายสีแดงก่อนรันใหม่')
  }
}

function updateProbePorts() {
  const ports = { soil01:[], ds18b20:[] }
  const labels = new Map()
  for (const socket of units[0]?.sockets ?? []) {
    if (!socket.isJst) continue
    const probe = findJstSensorOnPin(socket.name)
    if (!probe) continue
    labels.set(findControlParent(probe) ?? probe, socket.port)
    ports[probe.type]?.push(socket.port)
  }
  for (const unit of units) {
    const port = labels.get(unit) ?? ''
    if (unit.portLabel && unit.portLabel.textContent !== port) unit.portLabel.textContent = port
  }
  refreshSketches(ports)
}

function renderSignals() {
  if (!units.length) {
    activePumpStreams = []
    labScene?.setPumpStreams([])
    updatePumpWaterTimer()
    return
  }
  updateProbePorts()
  const level = usbConnected ? signalNetwork() : () => undefined
  const nextPumpStreams = []
  const nextPumpVisuals = []
  for (const unit of units) {
    if (unit.type === 'led') {
      unit.visual.classList.toggle('lit', running && level(unit.pins.A) === 1 && level(unit.pins.K) === 0 &&
        (level(unit.pins.A, true) !== 1 || level(unit.pins.K, true) !== 0))
      unit.model.setSimState({lit: unit.visual.classList.contains('lit')})
      if (running && !ledSafetyWarningShown &&
          level(unit.pins.A, true) === 1 && level(unit.pins.K, true) === 0) {
        ledSafetyWarningShown = true
        log('⚠ หลอด LED ต้องต่อผ่านตัวต้านทาน 220Ω เพื่อป้องกันหลอดขาด')
      }
    } else if (unit.type === 'water_pump') {
      const active = usbConnected && level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0
      const targetPot = resolvePumpTargetPot(unit)
      const fromTank = Boolean(unit.dockedTank)
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        if (active && targetPot) {
          unit.statusEl.textContent = fromTank
            ? `💧 รดน้ำผ่านสายยาง → กระถาง #${targetPot.id} (${targetPot.sim.moisture}%)`
            : `💧 กำลังรดน้ำ กระถาง #${targetPot.id} (${targetPot.sim.moisture}%)`
        } else if (active) {
          unit.statusEl.textContent = '💧 กำลังสูบน้ำ (ON)'
        } else if (fromTank && targetPot) {
          unit.statusEl.textContent = `จุ่มถังน้ำ #${unit.dockedTank.id} · สายยาง → กระถาง #${targetPot.id} (OFF)`
        } else if (unit.dockedPot) {
          unit.statusEl.textContent = `ติดขอบกระถาง #${unit.dockedPot.id} · หยุดทำงาน (OFF)`
        } else if (fromTank) {
          unit.statusEl.textContent = `จุ่มถังน้ำ #${unit.dockedTank.id} · หยุดทำงาน (OFF)`
        } else {
          unit.statusEl.textContent = 'หยุดทำงาน (OFF)'
        }
      }
      unit.model.setSimState?.({ active, pouringToPot: Boolean(targetPot) })
      if (targetPot && (active || fromTank)) {
        nextPumpVisuals.push({ pump: unit, pot: targetPot, active, fromTank })
      }
      if (active && targetPot) nextPumpStreams.push({ pump: unit, pot: targetPot })
    } else if (unit.type === 'relay01') {
      const powered = isJstUnitPowered(unit)
      const active = isRelayEnergized(unit)
      unit.element.classList.toggle('powered', powered)
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        unit.statusEl.textContent = !powered
          ? 'ยังไม่เสียบสาย JST 2.0 (OFF · C↔NC)'
          : active
            ? '⚡ ทำงาน (ON · C↔NO)'
            : 'พร้อมใช้งาน (OFF · C↔NC)'
      }
      unit.model.setSimState?.({ active, powered })
    } else if (unit.type === 'buzzer') {
      const active = usbConnected && level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0
      const freq = unit.sim.freq ?? 1000
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        unit.statusEl.textContent = active ? `🔊 กำลังส่งเสียง (${freq} Hz)` : 'เงียบ (OFF)'
      }
      const now = performance.now()
      if (active && (!unit._wasBuzzerActive || now - (unit._lastBeepMs ?? 0) >= 650)) {
        unit._lastBeepMs = now
        playBeepSound(freq, 150)
      }
      unit._wasBuzzerActive = active
      unit.model.setSimState?.({ active })
    } else if (unit.type === 'ultrasonic') {
      const powered = usbConnected && level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0
      const dist = unit.sim.distance ?? 45
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      if (unit.statusEl) {
        unit.statusEl.textContent = powered ? `📡 กำลังวัดระยะ: ${dist} cm` : `ยังไม่จ่ายไฟ 5V/GND (${dist} cm)`
      }
      unit.model.setSimState?.({ powered, distance: dist })
    } else if (unit.type === 'dc_motor') {
      const fwd = usbConnected && level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0
      const rev = usbConnected && level(unit.pins['+']) === 0 && level(unit.pins['-']) === 1
      const active = fwd || rev
      const dir = rev ? -1 : 1
      let speed = active ? 1 : 0
      if (active) {
        const board = units[0]
        const hotPin = fwd ? unit.pins['+'] : unit.pins['-']
        for (const [bName, bPin] of Object.entries(board?.pins ?? {})) {
          if (pwmOutputs[bName] !== undefined && pwmOutputs[bName] > 0 && directlyConnected(bPin, hotPin)) {
            speed = pwmOutputs[bName]
            break
          }
        }
      }
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        const pct = Math.round(speed * 100)
        unit.statusEl.textContent = !active
          ? 'หยุดหมุน (OFF)'
          : dir > 0 ? `⚙️ หมุนเดินหน้า (${pct}%)` : `⚙️ หมุนถอยหลัง (${pct}%)`
      }
      unit.model.setSimState?.({ active, dir, speed })
    } else if (unit.type === 'mini_fan') {
      const active = usbConnected && level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0
      let speed = active ? 1 : 0
      if (active) {
        const board = units[0]
        for (const [bName, bPin] of Object.entries(board?.pins ?? {})) {
          if (pwmOutputs[bName] !== undefined && pwmOutputs[bName] > 0 && directlyConnected(bPin, unit.pins['+'])) {
            speed = pwmOutputs[bName]
            break
          }
        }
      }
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        unit.statusEl.textContent = active ? `🌀 กำลังหมุน (${Math.round(speed * 100)}%)` : 'หยุดหมุน (OFF)'
      }
      unit.model.setSimState?.({ active, speed })
    } else if (unit.type === 'light_source') {
      unit.model.setSimState?.({ light: unit.sim.light ?? 55 })
    } else if (unit.type === 'climate_chamber') {
      unit.model.setSimState?.({ temp: unit.sim.temp ?? 26, humid: unit.sim.humid ?? 60 })
    } else if (unit.type === 'ir_object') {
      unit.model.setSimState?.({ distance: unit.sim.distance ?? 15 })
    } else if (unit.type === 'ldr01') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ light: unit.sim.light, powered })
    } else if (unit.type === 'soil01') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ moisture: soilReading(unit), powered })
    } else if (unit.type === 'dht11') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ temp: unit.sim.temp, humid: unit.sim.humid, powered })
    } else if (unit.type === 'sensor') {
      const powered = level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ temp: unit.sim.temp, humid: unit.sim.humid, powered })
    } else if (unit.type === 'ds18b20') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ waterTemp: waterReading(unit), powered })
    } else if (unit.type === 'ir_sensor') {
      const powered = level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({
        distance: unit.sim.distance,
        irLevel: unit.sim.irLevel,
        threshold: unit.sim.threshold,
        powered,
      })
    }
  }
  activePumpStreams = nextPumpStreams
  labScene?.setPumpStreams(nextPumpVisuals)
  updatePumpWaterTimer()
  diagnoseCircuit(level)
  drawWires()
}

// ---------- Safe Arduino & NKP_ONE Runtime Executor ----------

let oledExplicitlyUsed = false
let pwmOutputs = {}

function log(message, { mirrorOled = true, plot = true } = {}) {
  const str = String(message)
  const output = $('console')
  if (output) {
    output.textContent = [...output.textContent.split('\n').slice(-24), str].join('\n')
    output.scrollTop = output.scrollHeight
  }
  if (plot) pushPlotterSample(str)
  if (mirrorOled && !oledExplicitlyUsed) {
    oledBuffer = [...oledBuffer.slice(-2), str]
    units[0]?.model.setOledLines?.(oledBuffer)
    updateOledPopup()
  }
}

function oledPrintLine(message) {
  oledExplicitlyUsed = true
  oledBuffer = [...oledBuffer.slice(-2), String(message)]
  units[0]?.model.setOledLines?.(oledBuffer)
  updateOledPopup()
}

function stop() {
  soilLab.clock.stop()
  clearTimeout(timer)
  running = false
  modes = {}
  outputs = {}
  pwmOutputs = {}
  oledExplicitlyUsed = false
  $('run-state').classList.remove('running')
  $('run-state').textContent = 'พร้อมทดลอง'
  $('run').textContent = '▷  Run'
  units[0]?.model.setOledLines?.(['USB-C: READY', 'STOPPED'])
  updateOledPopup()
  renderSignals()
}

function start() {
  if (!powerOn) {
    $('console').textContent = 'สวิตช์ไฟเลี้ยงปิดอยู่ — กรุณาเปิดสวิตช์ Power ก่อนกด Run'
    updateOledPopup()
    return
  }
  if (!usbConnected) {
    $('console').textContent = 'ยังไม่ได้เสียบสาย USB Type-C — กดปุ่ม "USB Type-C" ด้านบนเพื่อเสียบสายเข้าบอร์ด NKP_ONE ก่อนกด Run'
    return
  }
  renderSignals()
  if (shortedWireIndices.size > 0) {
    $('console').textContent = '⚡ ไม่สามารถเริ่มจำลองได้: ตรวจพบการลัดวงจร (Short Circuit) กรุณาแก้ไขสายสีแดงก่อนกด Run'
    $('diag-menu').open = true
    return
  }
  const board = boards[openedBoard]
  let program
  try {
    program = compileSketch($('code').value, board, portAliases)
  } catch (error) {
    $('console').textContent = error.message
    return
  }
  modes = {}
  outputs = {}
  pwmOutputs = {}
  ledSafetyWarningShown = false
  oledBuffer = []
  oledExplicitlyUsed = false
  ioWaitConsoleShown = false
  serialRxBuffer = ''
  let serialLineBuf = ''
  clearPlotter()
  const simStartTime = performance.now()
  const globalEnv = {}
  const scopeStack = [globalEnv]
  running = true
  soilLab.clock.start()
  $('run-state').classList.add('running')
  $('run-state').textContent = 'กำลังรัน'
  $('run').textContent = '■  Stop'
  $('console').textContent = 'อัปโหลดผ่าน USB-C และเริ่มจำลอง ' + board.title
  units[0]?.model.setOledLines?.(['RUNNING...'])
  updateOledPopup()

  const servoAttachments = new Map()
  const servoWarnings = new Set()
  const sensorWarnings = new Set()
  const SERVO_CHANNEL_PINS = ['GPIO23', 'GPIO19', 'GPIO18', 'GPIO5']

  function warnServoOnce(name, message) {
    if (servoWarnings.has(name)) return
    servoWarnings.add(name)
    log(message, { mirrorOled: false, plot: false })
  }

  function warnSensorOnce(name, message) {
    if (sensorWarnings.has(name)) return
    sensorWarnings.add(name)
    log(message, { mirrorOled: false, plot: false })
  }

  function readVar(name) {
    for (let i = scopeStack.length - 1; i >= 0; i--) {
      if (Object.hasOwn(scopeStack[i], name)) return scopeStack[i][name]
    }
    return 0
  }

  function writeVar(name, value, declareLocal = false) {
    if (declareLocal) {
      scopeStack[scopeStack.length - 1][name] = value
      return
    }
    for (let i = scopeStack.length - 1; i >= 0; i--) {
      if (Object.hasOwn(scopeStack[i], name)) {
        scopeStack[i][name] = value
        return
      }
    }
    scopeStack[scopeStack.length - 1][name] = value
  }

  function resolveExprPin(expr) {
    if (expr.kind === 'pinLit') return expr.resolved
    if (expr.kind === 'var') {
      if (Object.hasOwn(portAliases, expr.name)) return portAliases[expr.name]
      if (Object.hasOwn(board.pins, expr.name)) return expr.name
      const val = readVar(expr.name)
      return resolvePinName(val, board, portAliases)
    }
    const val = evalExpr(expr)
    return resolvePinName(val, board, portAliases)
  }

  function driveServoOnPin(pinName, angle, warnKey) {
    const boardPin = units[0]?.pins[pinName]
    const servo = units.find(unit => unit.type === 'servo' && (
      connections.some(c => c.kind === 'servo' &&
        ((c.a === boardPin && c.b.unit === unit) || (c.b === boardPin && c.a.unit === unit))) ||
      directlyConnected(boardPin, unit.pins.SIG)
    ))
    if (servo) {
      setServoAngle(servo, Math.round(Math.max(0, Math.min(180, Number(angle) || 0))))
    } else {
      warnServoOnce(warnKey, `เสียบสาย Servo จาก ${pinName} (SERVO 1–4) เข้ากับ Servo Motor ก่อน`)
    }
  }

  function readSerialMethod(method, args) {
    if (method === 'available') return serialRxBuffer.length
    if (method === 'read') {
      if (!serialRxBuffer.length) return -1
      const code = serialRxBuffer.charCodeAt(0)
      serialRxBuffer = serialRxBuffer.slice(1)
      return code
    }
    if (method === 'readString' || method === 'readStringUntil') {
      if (!serialRxBuffer.length) return ''
      const delim = method === 'readStringUntil' && args.length ? String(evalExpr(args[0])) : '\n'
      const idx = serialRxBuffer.indexOf(delim)
      if (idx >= 0) {
        const out = serialRxBuffer.slice(0, idx)
        serialRxBuffer = serialRxBuffer.slice(idx + delim.length)
        return out
      }
      const out = serialRxBuffer
      serialRxBuffer = ''
      return out
    }
    if (method === 'parseInt' || method === 'parseFloat') {
      const m = serialRxBuffer.match(/-?\d+(?:\.\d+)?/)
      if (!m) {
        serialRxBuffer = ''
        return 0
      }
      serialRxBuffer = serialRxBuffer.slice(m.index + m[0].length)
      return method === 'parseInt' ? parseInt(m[0], 10) : parseFloat(m[0])
    }
    return 0
  }

  function evalHwRead(fn, args) {
    if (fn === 'SW1' || fn === 'sw1' || fn === 'buttonRead') return sw1Pressed ? 1 : 0
    if (fn === 'knobRead') return knobValue
    if (fn === 'knob') {
      if (args.length === 0) return knobValue
      if (args.length === 1) {
        const maxOut = Number(evalExpr(args[0])) || 100
        return Math.round((knobValue / 4095) * maxOut)
      }
      const lo = Number(evalExpr(args[0])) || 0
      const hi = Number(evalExpr(args[1])) || 100
      return Math.round(lo + (knobValue / 4095) * (hi - lo))
    }
    if (fn === 'nkpAnalog') {
      const ch = Math.round(Number(evalExpr(args[0])))
      if (!Number.isInteger(ch) || ch < 0 || ch > 8) {
        warnSensorOnce('analog:' + ch, 'analog() รองรับช่อง A0–A8 (ระบุเลข 0 ถึง 8)')
        return 0
      }
      return evalHwRead('analogRead', [{ kind: 'pinLit', raw: 'A' + ch, resolved: portAliases['A' + ch] }])
    }
    if (fn === 'analogRead') {
      const rawArg = args[0]
      const rawVal = rawArg?.kind === 'lit' ? String(rawArg.value)
        : rawArg?.kind === 'var' && !Object.hasOwn(portAliases, rawArg.name) && !Object.hasOwn(board.pins, rawArg.name)
          ? String(readVar(rawArg.name))
          : rawArg?.kind === 'var' ? rawArg.name : null
      if (rawVal === '36' || rawVal === 'GPIO36') return knobValue
      const pin = resolveExprPin(rawArg)
      const analogSensor = findJstSensorOnPin(pin)
      const boardPin = units[0]?.pins[pin]
      const level = signalNetwork()
      let irSensorPowered = false
      if (boardPin) {
        const seen = new Set([boardPin])
        const queue = [boardPin]
        for (const cur of queue) {
          for (const c of connections) {
            if (c.kind !== 'wire') continue
            const nxt = cur === c.a ? c.b : cur === c.b ? c.a : null
            if (nxt && !seen.has(nxt)) { seen.add(nxt); queue.push(nxt) }
          }
        }
        irSensorPowered = queue.some(p => p.unit.type === 'ir_sensor' &&
          p.name === 'AO' && level(p.unit.pins.VCC) === 1 && level(p.unit.pins.GND) === 0)
      }
      const analogPowered = analogSensor && isJstUnitPowered(analogSensor) &&
        (analogSensor.type === 'ldr01' || analogSensor.type === 'soil01')
      if (!analogPowered && !irSensorPowered) {
        warnSensorOnce('analogRead:' + pin,
          `ต่อเซนเซอร์ LDR/Soil01 หรือจ่ายไฟให้เซนเซอร์ก่อนอ่าน analogRead(${pin})`)
      }
      return readAnalogValue(pin)
    }
    if (fn === 'digitalRead') {
      const rawArg = args[0]
      const rawVal = rawArg?.kind === 'lit' ? String(rawArg.value)
        : rawArg?.kind === 'var' && !Object.hasOwn(portAliases, rawArg.name) && !Object.hasOwn(board.pins, rawArg.name)
          ? String(readVar(rawArg.name))
          : rawArg?.kind === 'var' ? rawArg.name : null
      if (rawVal === '15' || rawVal === 'GPIO15') return sw1Pressed ? 0 : 1
      const pin = resolveExprPin(rawArg)
      return signalNetwork()(units[0].pins[pin]) ?? 0
    }
    if (fn === 'dhtReadTemp' || fn === 'dhtReadHumid') {
      const pin = resolveExprPin(args[0])
      const s = findJstSensorOnPin(pin)
      if (s?.type === 'dht11' && isJstUnitPowered(s)) {
        return fn === 'dhtReadTemp' ? s.sim.temp : s.sim.humid
      }
      const boardPin = units[0]?.pins[pin]
      const signalLevel = signalNetwork()
      const sensor = units.find(unit => unit.type === 'sensor' && directlyConnected(boardPin, unit.pins.DATA))
      if (sensor && signalLevel(sensor.pins.VCC) === 1 && signalLevel(sensor.pins.GND) === 0) {
        return fn === 'dhtReadTemp' ? sensor.sim.temp : sensor.sim.humid
      }
      if (sensor) {
        warnSensorOnce(fn + ':' + pin, `จ่ายไฟ VCC และต่อ GND ให้เซนเซอร์ DHT ก่อนเรียก ${fn}(${pin})`)
      } else if (s) {
        warnSensorOnce(fn + ':' + pin, `จ่ายไฟให้เซนเซอร์ DHT ก่อนเรียก ${fn}(${pin})`)
      } else {
        warnSensorOnce(fn + ':' + pin, `ต่อเซนเซอร์ DHT11/DHT22 ที่พิน ${pin} ก่อนเรียก ${fn}(${pin})`)
      }
      return 0
    }
    if (fn === 'ds18b20Read') {
      const pin = resolveExprPin(args[0])
      const s = findJstSensorOnPin(pin)
      if (s?.type === 'ds18b20' && isJstUnitPowered(s)) return waterReading(s)
      if (s?.type === 'ds18b20') {
        warnSensorOnce('ds18b20Read:' + pin, `จ่ายไฟให้เซนเซอร์ DS18B20 ก่อนเรียก ds18b20Read(${pin})`)
      } else {
        warnSensorOnce('ds18b20Read:' + pin, `ต่อเซนเซอร์ DS18B20 ที่พิน ${pin} ก่อนเรียก ds18b20Read(${pin})`)
      }
      return 0
    }
    if (fn === 'ultrasonicRead') {
      const trigPinName = resolveExprPin(args[0])
      const echoPinName = args.length >= 2 ? resolveExprPin(args[1]) : trigPinName
      const trigPin = units[0]?.pins[trigPinName]
      const echoPin = units[0]?.pins[echoPinName]
      const signalLevel = signalNetwork()
      const sensor = units.find(unit => unit.type === 'ultrasonic' && (
        args.length >= 2
          ? (directlyConnected(trigPin, unit.pins.TRIG) && directlyConnected(echoPin, unit.pins.ECHO))
          : (directlyConnected(echoPin, unit.pins.ECHO) || directlyConnected(trigPin, unit.pins.TRIG))
      ))
      if (sensor && signalLevel(sensor.pins.VCC) === 1 && signalLevel(sensor.pins.GND) === 0) {
        return Math.round(sensor.sim.distance ?? 45)
      }
      if (sensor) {
        warnSensorOnce('ultrasonic:' + trigPinName, 'จ่ายไฟ VCC (5V) และ GND ให้ HC-SR04 ก่อนอ่าน ultrasonicRead()')
      } else {
        warnSensorOnce('ultrasonic:' + trigPinName, `ต่อขา TRIG (${trigPinName}) และ ECHO (${echoPinName}) ของ HC-SR04 ก่อนเรียก ultrasonicRead()`)
      }
      return 0
    }
    return 0
  }

  function evalBuiltin(fn, args) {
    if (fn === 'millis') return Math.floor(performance.now() - simStartTime)
    if (fn === 'micros') return Math.floor((performance.now() - simStartTime) * 1000)
    const vals = args.map(evalExpr)
    if (fn === 'abs') return Math.abs(Number(vals[0]) || 0)
    if (fn === 'min') return Math.min(Number(vals[0]) || 0, Number(vals[1]) || 0)
    if (fn === 'max') return Math.max(Number(vals[0]) || 0, Number(vals[1]) || 0)
    if (fn === 'constrain') {
      const x = Number(vals[0]) || 0
      const lo = Number(vals[1]) || 0
      const hi = Number(vals[2]) || 0
      return Math.max(lo, Math.min(hi, x))
    }
    if (fn === 'map') {
      const [x, inMin, inMax, outMin, outMax] = vals.map(v => Number(v) || 0)
      if (inMax === inMin) return outMin
      return Math.round(((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin)
    }
    if (fn === 'sqrt') return Math.sqrt(Math.max(0, Number(vals[0]) || 0))
    if (fn === 'pow') return Math.pow(Number(vals[0]) || 0, Number(vals[1]) || 0)
    if (fn === 'round') return Math.round(Number(vals[0]) || 0)
    if (fn === 'random') {
      if (vals.length === 1) return Math.floor(Math.random() * Math.max(1, Number(vals[0]) || 1))
      const lo = Number(vals[0]) || 0
      const hi = Number(vals[1]) || 1
      return Math.floor(lo + Math.random() * Math.max(1, hi - lo))
    }
    if (fn === 'String') return String(vals[0] ?? '')
    if (fn === 'int') return Math.trunc(Number(vals[0]) || 0)
    if (fn === 'float') return Number(vals[0]) || 0
    return 0
  }

  // Synchronous evaluator for value-returning user functions inside expressions
  function runFunctionSync(fnDef, argValues, depth = 0) {
    if (depth > 32) throw Error('เรียกฟังก์ชันซ้อนกันลึกเกินไป: ' + fnDef.name)
    const localScope = {}
    fnDef.params.forEach((p, idx) => { localScope[p] = argValues[idx] ?? 0 })
    scopeStack.push(localScope)
    let retVal = 0
    let steps = 0
    const execBlockSync = stmts => {
      for (const s of stmts) {
        if (++steps > 2000) throw Error('ลูปในฟังก์ชัน ' + fnDef.name + ' ทำงานนานเกินไป')
        if (s.kind === 'noop') continue
        if (s.kind === 'return') { retVal = s.expr ? evalExpr(s.expr, depth + 1) : 0; return 'return' }
        if (s.kind === 'break') return 'break'
        if (s.kind === 'continue') return 'continue'
        if (s.kind === 'decl') writeVar(s.name, evalExpr(s.expr, depth + 1), true)
        else if (s.kind === 'assign') writeVar(s.name, evalExpr(s.expr, depth + 1), false)
        else if (s.kind === 'arrayDecl') {
          const vals = s.elements.map(e => evalExpr(e, depth + 1))
          const len = s.sizeExpr ? Math.max(vals.length, Number(evalExpr(s.sizeExpr, depth + 1)) || 0) : vals.length
          while (vals.length < len) vals.push(0)
          writeVar(s.name, vals, true)
        } else if (s.kind === 'arrayAssign') {
          const arr = readVar(s.name)
          const idx = Math.trunc(Number(evalExpr(s.index, depth + 1)) || 0)
          if (Array.isArray(arr) && idx >= 0) arr[idx] = evalExpr(s.expr, depth + 1)
        } else if (s.kind === 'if') {
          const sig = execBlockSync(evalExpr(s.cond, depth + 1) ? s.thenBody : s.elseBody)
          if (sig) return sig
        } else if (s.kind === 'for') {
          if (s.init) execBlockSync([s.init])
          while (evalExpr(s.cond, depth + 1)) {
            const sig = execBlockSync(s.body)
            if (sig === 'return') return 'return'
            if (sig === 'break') break
            if (s.step) execBlockSync([s.step])
          }
        } else if (s.kind === 'while') {
          while (evalExpr(s.cond, depth + 1)) {
            const sig = execBlockSync(s.body)
            if (sig === 'return') return 'return'
            if (sig === 'break') break
          }
        } else if (s.kind === 'doWhile') {
          do {
            const sig = execBlockSync(s.body)
            if (sig === 'return') return 'return'
            if (sig === 'break') break
          } while (evalExpr(s.cond, depth + 1))
        } else if (s.kind === 'exprStmt') {
          evalExpr(s.expr, depth + 1)
        }
      }
      return null
    }
    try {
      execBlockSync(fnDef.body)
    } finally {
      scopeStack.pop()
    }
    return retVal
  }

  function evalExpr(expr, depth = 0) {
    if (!expr) return 0
    if (expr.kind === 'lit') return expr.value
    if (expr.kind === 'pinLit') return expr.raw
    if (expr.kind === 'var') return readVar(expr.name)
    if (expr.kind === 'index') {
      const arr = readVar(expr.name)
      const i = Math.trunc(Number(evalExpr(expr.index, depth)) || 0)
      return Array.isArray(arr) && i >= 0 && i < arr.length ? arr[i] : 0
    }
    if (expr.kind === 'updateExpr') {
      const cur = Number(readVar(expr.name)) || 0
      const next = expr.op === '++' ? cur + 1 : cur - 1
      writeVar(expr.name, next, false)
      return expr.prefix ? next : cur
    }
    if (expr.kind === 'unary') {
      const v = evalExpr(expr.arg, depth)
      if (expr.op === '!') return Number(!v)
      if (expr.op === '+') return Number(v)
      return -Number(v)
    }
    if (expr.kind === 'bin') {
      const l = evalExpr(expr.left, depth)
      if (expr.op === '&&') return Number(Boolean(l) && Boolean(evalExpr(expr.right, depth)))
      if (expr.op === '||') return Number(Boolean(l) || Boolean(evalExpr(expr.right, depth)))
      const r = evalExpr(expr.right, depth)
      switch (expr.op) {
        case '+': return typeof l === 'string' || typeof r === 'string' ? String(l) + String(r) : Number(l) + Number(r)
        case '-': return Number(l) - Number(r)
        case '*': return Number(l) * Number(r)
        case '/': return Number(r) === 0 ? 0 : Number(l) / Number(r)
        case '%': return Number(r) === 0 ? 0 : Number(l) % Number(r)
        case '<': return Number(l < r)
        case '<=': return Number(l <= r)
        case '>': return Number(l > r)
        case '>=': return Number(l >= r)
        case '==': return Number(l == r)
        case '!=': return Number(l != r)
      }
    }
    if (expr.kind === 'strMethod') {
      const s = String(readVar(expr.target) ?? '')
      if (expr.method === 'length') return s.length
      if (expr.method === 'trim') return s.trim()
      if (expr.method === 'toInt') return parseInt(s, 10) || 0
      if (expr.method === 'toFloat') return parseFloat(s) || 0
      if (expr.method === 'toUpperCase') return s.toUpperCase()
      if (expr.method === 'toLowerCase') return s.toLowerCase()
    }
    if (expr.kind === 'serialRead') return readSerialMethod(expr.method, expr.args)
    if (expr.kind === 'hwRead') return evalHwRead(expr.fn, expr.args)
    if (expr.kind === 'builtin') return evalBuiltin(expr.fn, expr.args)
    if (expr.kind === 'callExpr') {
      const fnDef = program.functions.get(expr.name)
      if (!fnDef) throw Error('ไม่พบฟังก์ชัน ' + expr.name)
      return runFunctionSync(fnDef, expr.args.map(a => evalExpr(a, depth)), depth)
    }
    return 0
  }

  // Initialize global variables before running setup()
  try {
    for (const g of program.globals) {
      if (g.kind === 'decl') {
        globalEnv[g.name] = evalExpr(g.expr)
      } else if (g.kind === 'arrayDecl') {
        const vals = g.elements.map(e => evalExpr(e))
        const len = g.sizeExpr ? Math.max(vals.length, Number(evalExpr(g.sizeExpr)) || 0) : vals.length
        while (vals.length < len) vals.push(0)
        globalEnv[g.name] = vals
      }
    }
  } catch (err) {
    log('ผิดพลาด: ' + err.message, { plot: false })
    stop()
    return
  }

  let stack = [{ stmts: program.setup, i: 0 }]
  let phase = 'setup'

  function popFrame() {
    const popped = stack.pop()
    if (popped?.ownsScope && scopeStack.length > 1) scopeStack.pop()
    return popped
  }

  function advance() {
    if (!running) return
    let guard = 0
    try {
      while (stack.length && guard++ < 500) {
        const frame = stack[stack.length - 1]
        if (frame.i >= frame.stmts.length) {
          if (frame.loopKind === 'while' || frame.loopKind === 'doWhile') {
            if (evalExpr(frame.loopNode.cond)) {
              frame.i = 0
              continue
            }
          } else if (frame.loopKind === 'for') {
            if (frame.loopNode.step) {
              const step = frame.loopNode.step
              if (step.kind === 'assign') writeVar(step.name, evalExpr(step.expr), false)
              else if (step.kind === 'arrayAssign') {
                const arr = readVar(step.name)
                const idx = Math.trunc(Number(evalExpr(step.index)) || 0)
                if (Array.isArray(arr) && idx >= 0) arr[idx] = evalExpr(step.expr)
              }
            }
            if (evalExpr(frame.loopNode.cond)) {
              frame.i = 0
              continue
            }
          }
          popFrame()
          continue
        }
        const stmt = frame.stmts[frame.i++]
        if (stmt.kind === 'noop') continue
        if (stmt.kind === 'ioWait') {
          if (!sw1Pressed) {
            oledPrintLine('press sw1 to start')
            if (!ioWaitConsoleShown) {
              ioWaitConsoleShown = true
              log('กำลังรอการกดปุ่มแดง SW1 (IO15)', { mirrorOled: false, plot: false })
            }
            frame.i--
            timer = setTimeout(advance, 40)
            return
          }
          oledBuffer = []
          units[0]?.model.setOledLines?.([])
          updateOledPopup()
          ioWaitConsoleShown = false
          continue
        }
        if (stmt.kind === 'nkpInit') {
          oledExplicitlyUsed = true
          oledBuffer = ['NKP_ONE READY', 'Serial 115200']
          units[0]?.model.setOledLines?.(oledBuffer)
          updateOledPopup()
          continue
        }
        if (stmt.kind === 'delay') {
          const ms = Math.max(10, Math.min(60000, Number(evalExpr(stmt.expr)) || 10))
          renderSignals()
          timer = setTimeout(advance, ms)
          return
        }
        if (stmt.kind === 'mode') {
          const pin = resolveExprPin(stmt.pinExpr)
          const mode = String(evalExpr(stmt.modeExpr))
          if (!['OUTPUT', 'INPUT', 'INPUT_PULLUP'].includes(mode)) throw Error('โหมด pinMode ไม่ถูกต้อง: ' + mode)
          if (mode === 'OUTPUT' && board.pins[pin]?.startsWith('อินพุตเท่านั้น')) throw Error(pin + ' เป็นอินพุตเท่านั้น')
          modes[pin] = mode
        } else if (stmt.kind === 'write') {
          const pin = resolveExprPin(stmt.pinExpr)
          if (modes[pin] !== 'OUTPUT') {
            log('ตั้ง pinMode ของ ' + pin + ' เป็น OUTPUT ก่อนใช้ digitalWrite', { plot: false })
            stop()
            return
          }
          const v = Number(Boolean(evalExpr(stmt.expr)))
          outputs[pin] = v
          pwmOutputs[pin] = v ? 1 : 0
        } else if (stmt.kind === 'pwmWrite') {
          const pin = resolveExprPin(stmt.pinExpr)
          if (board.pins[pin]?.startsWith('อินพุตเท่านั้น')) throw Error(pin + ' เป็นอินพุตเท่านั้น')
          modes[pin] = 'OUTPUT'
          const duty = Math.max(0, Math.min(255, Math.round(Number(evalExpr(stmt.expr)) || 0)))
          outputs[pin] = duty > 0 ? 1 : 0
          pwmOutputs[pin] = duty / 255
        } else if (stmt.kind === 'decl') {
          writeVar(stmt.name, evalExpr(stmt.expr), true)
        } else if (stmt.kind === 'assign') {
          writeVar(stmt.name, evalExpr(stmt.expr), false)
        } else if (stmt.kind === 'arrayDecl') {
          const vals = stmt.elements.map(e => evalExpr(e))
          const len = stmt.sizeExpr ? Math.max(vals.length, Number(evalExpr(stmt.sizeExpr)) || 0) : vals.length
          while (vals.length < len) vals.push(0)
          writeVar(stmt.name, vals, true)
        } else if (stmt.kind === 'arrayAssign') {
          const arr = readVar(stmt.name)
          const idx = Math.trunc(Number(evalExpr(stmt.index)) || 0)
          if (Array.isArray(arr) && idx >= 0) arr[idx] = evalExpr(stmt.expr)
        } else if (stmt.kind === 'exprStmt') {
          evalExpr(stmt.expr)
        } else if (stmt.kind === 'servoAttach') {
          const pin = resolveExprPin(stmt.pinExpr)
          if (!SERVO_CHANNEL_PINS.includes(pin)) {
            throw Error('Servo รองรับพอร์ต SERVO 1–4 (GPIO23, GPIO19, GPIO18, GPIO5) เท่านั้น')
          }
          servoAttachments.set(stmt.name, pin)
        } else if (stmt.kind === 'servoWrite') {
          const pinName = servoAttachments.get(stmt.name)
          if (!pinName) {
            warnServoOnce(stmt.name, `เรียก ${stmt.name}.attach(pin) ก่อน write()`)
          } else {
            driveServoOnPin(pinName, evalExpr(stmt.expr), stmt.name)
          }
        } else if (stmt.kind === 'nkpServo') {
          const ch = Math.round(Number(evalExpr(stmt.channelExpr)))
          if (ch < 1 || ch > 4) throw Error('servo() รองรับช่อง 1 ถึง 4 เท่านั้น')
          driveServoOnPin(SERVO_CHANNEL_PINS[ch - 1], evalExpr(stmt.angleExpr), 'servo:' + ch)
        } else if (stmt.kind === 'nkpMotor') {
          const ch = Math.round(Number(evalExpr(stmt.channelExpr)))
          if (ch < 1 || ch > 2) throw Error('motor() รองรับช่อง 1 (M1) หรือ 2 (M2) เท่านั้น')
          const pin = ch === 1 ? 'M1' : 'M2'
          const spd = Math.max(-100, Math.min(100, Number(evalExpr(stmt.speedExpr)) || 0))
          modes[pin] = 'OUTPUT'
          outputs[pin] = spd !== 0 ? 1 : 0
          pwmOutputs[pin] = Math.abs(spd) / 100
        } else if (stmt.kind === 'nkpMotorStop') {
          const ch = stmt.channelExpr ? Math.round(Number(evalExpr(stmt.channelExpr))) : 0
          const targets = ch === 1 ? ['M1'] : ch === 2 ? ['M2'] : ['M1', 'M2']
          for (const pin of targets) {
            modes[pin] = 'OUTPUT'
            outputs[pin] = 0
            pwmOutputs[pin] = 0
          }
        } else if (stmt.kind === 'beep') {
          const freq = Number(evalExpr(stmt.freqExpr)) || 880
          const dur = Number(evalExpr(stmt.durExpr)) || 140
          playBeepSound(freq, dur)
        } else if (stmt.kind === 'print') {
          const chunk = String(evalExpr(stmt.expr))
          if (stmt.newline === false) {
            serialLineBuf += chunk
          } else {
            log(serialLineBuf + chunk)
            serialLineBuf = ''
          }
        } else if (stmt.kind === 'oledPrint') {
          oledPrintLine(String(evalExpr(stmt.expr)))
        } else if (stmt.kind === 'oledClear') {
          oledExplicitlyUsed = true
          oledBuffer = []
          units[0]?.model.setOledLines?.([])
          updateOledPopup()
        } else if (stmt.kind === 'if') {
          const branch = evalExpr(stmt.cond) ? stmt.thenBody : stmt.elseBody
          if (branch.length) stack.push({ stmts: branch, i: 0 })
        } else if (stmt.kind === 'while') {
          if (evalExpr(stmt.cond) && stmt.body.length) {
            stack.push({ stmts: stmt.body, i: 0, loopKind: 'while', loopNode: stmt })
          }
        } else if (stmt.kind === 'doWhile') {
          if (stmt.body.length) {
            stack.push({ stmts: stmt.body, i: 0, loopKind: 'doWhile', loopNode: stmt })
          }
        } else if (stmt.kind === 'for') {
          const ownsScope = stmt.init?.kind === 'decl'
          if (ownsScope) scopeStack.push({})
          if (stmt.init) {
            if (stmt.init.kind === 'decl') writeVar(stmt.init.name, evalExpr(stmt.init.expr), true)
            else if (stmt.init.kind === 'assign') writeVar(stmt.init.name, evalExpr(stmt.init.expr), false)
          }
          if (evalExpr(stmt.cond) && stmt.body.length) {
            stack.push({ stmts: stmt.body, i: 0, loopKind: 'for', loopNode: stmt, ownsScope })
          } else if (ownsScope) {
            scopeStack.pop()
          }
        } else if (stmt.kind === 'break') {
          while (stack.length) {
            const top = popFrame()
            if (top.loopKind) break
          }
        } else if (stmt.kind === 'continue') {
          while (stack.length && !stack[stack.length - 1].loopKind) popFrame()
          if (stack.length) stack[stack.length - 1].i = stack[stack.length - 1].stmts.length
        } else if (stmt.kind === 'callStmt') {
          const fnDef = program.functions.get(stmt.name)
          if (!fnDef) throw Error('ไม่พบฟังก์ชัน ' + stmt.name)
          if (scopeStack.length > 32) throw Error('เรียกฟังก์ชันซ้อนกันลึกเกินไป: ' + stmt.name)
          const argValues = stmt.args.map(a => evalExpr(a))
          const localScope = {}
          fnDef.params.forEach((p, idx) => { localScope[p] = argValues[idx] ?? 0 })
          scopeStack.push(localScope)
          stack.push({ stmts: fnDef.body, i: 0, isFunction: true, ownsScope: true })
        } else if (stmt.kind === 'return') {
          if (stmt.expr) evalExpr(stmt.expr)
          while (stack.length) {
            const top = popFrame()
            if (top.isFunction) break
          }
        }
        renderSignals()
      }
    } catch (runtimeErr) {
      log('ผิดพลาดขณะรัน: ' + runtimeErr.message, { plot: false })
      stop()
      return
    }
    if (!stack.length) {
      if (phase === 'setup') {
        phase = 'loop'
        if (!program.loop.length) {
          stop()
          log('จำลอง setup() เสร็จแล้ว', { plot: false })
          return
        }
      }
      stack = [{ stmts: program.loop, i: 0 }]
      timer = setTimeout(advance, 40)
    } else {
      timer = setTimeout(advance, 16)
    }
  }
  advance()
}

$('run').onclick = () => {
  if (running) {
    stop()
    log('หยุดการจำลองแล้ว')
  } else start()
}

// ---------- Basic CSS 3D fallback for simple parts (LED, resistor, switch, IC) ----------

function face(parent, width, height, transform, paint) {
  const element = document.createElement('div')
  element.className = 'model-face'
  Object.assign(element.style, { width: width + 'px', height: height + 'px', transform, background: paint })
  parent.append(element)
  return element
}

function cuboid(parent, { w, h, d, x = 0, y = 0, z = 0, paint, edge = paint, back = paint, rear }) {
  const center = `translate3d(${x}px,${y}px,${z}px)`
  const create = (width, height, rotation, depth, color) =>
    face(parent, width, height, center + ` ${rotation} translateZ(${depth}px) translate(-50%,-50%)`, color)
  const front = create(w, h, 'rotateY(0deg)', d / 2, paint)
  const underside = create(w, h, 'rotateY(180deg)', d / 2, back)
  create(d, h, 'rotateY(90deg)', w / 2, edge)
  create(d, h, 'rotateY(-90deg)', w / 2, edge)
  create(w, d, 'rotateX(90deg)', h / 2, edge)
  create(w, d, 'rotateX(-90deg)', h / 2, edge)
  if (rear) underside.append(rear)
  return front
}

const metalPaint = 'linear-gradient(145deg,#dce7eb,#718491 55%,#b0bec5 70%,#667882)'
const chipPaint = 'linear-gradient(145deg,#455057,#171d24 47%,#303a43)'

function makePartModel(model, type) {
  const add = config => cuboid(model, config)
  if (type === 'light_source') {
    add({w:60,h:8,d:60,x:0,y:24,z:0,paint:'#2c5a63',edge:'#87b9bd'}).textContent='LIGHT'
    add({w:34,h:34,d:34,x:0,y:-10,z:12,paint:'radial-gradient(circle,#fff4ac,#ffd166 58%,#c58a38)',edge:'#fff1b2'})
    add({w:22,h:18,d:12,x:0,y:52,z:5,paint:'#4d7477',edge:'#94b3b2'}).textContent='LDR'
    return
  }
  if (type === 'climate_chamber') {
    add({w:76,h:76,d:34,x:0,y:0,z:4,paint:'linear-gradient(135deg,#b8e2e4,#3f7d88)',edge:'#9bd1d3'})
    add({w:18,h:44,d:8,x:-20,y:0,z:23,paint:'#edf4ed',edge:'#7fa0a2'}).textContent='°C'
    add({w:18,h:18,d:8,x:18,y:-15,z:23,paint:'#57b7df',edge:'#b7e6f5'}).textContent='RH'
    add({w:38,h:18,d:8,x:18,y:20,z:23,paint:'#173a43',edge:'#73aeb1'}).textContent='DHT'
    return
  }
  if (type === 'ir_object') {
    add({w:58,h:58,d:58,x:18,y:8,z:4,paint:'linear-gradient(145deg,#d8a45e,#9b6631)',edge:'#efc77f'}).textContent='OBJECT'
    add({w:70,h:22,d:22,x:-40,y:-5,z:5,paint:'#17636a',edge:'#73aeb1'}).textContent='IR'
    return
  }
  if (type === 'led') {
    for (const x of [-9, 9]) add({ w: 4, h: x < 0 ? 44 : 34, d: 4, x, y: 30, paint: metalPaint })
    for (let step = 0; step < 12; step++) {
      const angle = step * 30
      for (let band = 0; band < 4; band++) {
        const radius = [17, 16, 13, 8][band]
        const side = face(model, 2 * radius * Math.tan(Math.PI / 12) + 0.7, 7,
          `translateY(${7 - band * 6}px) rotateY(${angle}deg) translateZ(${radius}px) translate(-50%,-50%)`,
          `hsl(342 74% ${39 + Math.round(14 * Math.cos(step * Math.PI / 6)) + band * 3}%)`)
        side.classList.add('led-lens')
      }
    }
    const cap = add({ w: 14, h: 14, d: 2, y: -14, paint: '#ef759a' })
    cap.classList.add('led-lens')
    return
  }
  if (type === 'resistor') {
    add({ w: 124, h: 4, d: 4, paint: metalPaint })
    for (let step = 0; step < 12; step++) {
      face(model, 57, 6, `rotateX(${step * 30}deg) translateZ(10px) translate(-50%,-50%)`,
        'linear-gradient(90deg,#a48464,#ead2a2 14%,#7f343a 17% 24%,#e1c99b 27% 38%,#302832 40% 47%,#d9b78b 49% 63%,#8f543d 65% 72%,#e0c091 74% 83%,#baa050 86% 91%,#ac8868 93%)')
    }
    return
  }
  if (type === 'ic') {
    for (const y of [-25, 25]) for (let i = 0; i < 7; i++) add({ w: 4, h: 17, d: 4, x: (i - 3) * 12, y, paint: metalPaint })
    add({ w: 91, h: 41, d: 15, z: 5, paint: chipPaint, edge: '#11161b' }).textContent = '74HC00'
  } else if (type === 'switch') {
    for (const x of [-13, 13]) add({ w: 5, h: 24, d: 5, x, y: 27, paint: metalPaint })
    add({ w: 47, h: 33, d: 21, paint: chipPaint, edge: '#161a21' })
    add({ w: 15, h: 14, d: 14, z: 17, paint: '#626e76', edge: '#303c45' }).classList.add('switch-model-slider')
  } else if (type === 'servo') {
    add({ w: 66, h: 35, d: 31, z: 3, paint: 'linear-gradient(145deg,#3491df,#12518c)', edge: '#173d66' }).textContent = 'SERVO'
    add({ w: 16, h: 9, d: 8, y: -21, z: 17, paint: '#e7edf2', edge: '#9ba7b1' })
    const rotor = document.createElement('div')
    rotor.className = 'servo-rotor'
    const horn = document.createElement('div')
    horn.className = 'servo-horn'
    const hub = document.createElement('div')
    hub.className = 'servo-hub'
    rotor.append(horn, hub)
    model.append(rotor)
  } else if (type === 'sensor') {
    for (const x of [-15, -5, 5, 15]) add({ w: 3, h: 27, d: 4, x, y: 35, paint: metalPaint })
    add({
      w: 57,
      h: 57,
      d: 21,
      paint: 'repeating-linear-gradient(90deg,#dae2e6 0 4px,#8e9ca5 4px 6px)',
      edge: '#a5b0b9',
    }).textContent = 'DHT22'
  }
}

function createModel(item, unit) {
  const element = document.createElement('div')
  const model = document.createElement('div')
  element.className = 'model-control'
  model.className = 'model-object'
  element.tabIndex = 0
  const isBoard = typeof item === 'object'
  const isPart3d = !isBoard && isPrinceBotPart(item)
  const sceneModel = unit ? labScene.createUnit(unit, element, model) : isBoard ? createNkp3d(element, model) : isPart3d ? createPart3d(element, model, item) : null
  const labelText = isBoard ? item.title : (components[item]?.label ?? getPartMeta(item)?.label ?? item)
  element.setAttribute('role', 'group')
  element.setAttribute('aria-label', labelText + (unit ? ' ใช้โหมดมือเพื่อลากย้าย' : ' หมุนโมเดลด้วยการลากหรือปุ่มลูกศร'))
  if (!sceneModel) {
    element.append(model)
    makePartModel(model, item)
  }

  let pitch = 20
  let yaw = -8
  let roll = 0
  let targetPitch = pitch
  let targetYaw = yaw
  let targetRoll = roll
  let drag = null
  let rotationFrame = 0
  let settleFrames = 0

  function render() {
    if (sceneModel) sceneModel.setRotation(pitch, yaw, roll)
    else model.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg) rotateZ(${roll}deg)`
    if (element.closest('.unit')) drawWires()
  }

  function animateRotation() {
    if (rotationFrame) return
    rotationFrame = requestAnimationFrame(() => {
      rotationFrame = 0
      const pitchDelta = targetPitch - pitch
      const yawDelta = targetYaw - yaw
      const rollDelta = targetRoll - roll
      pitch += pitchDelta * 0.32
      yaw += yawDelta * 0.32
      roll += rollDelta * 0.32
      if (Math.abs(pitchDelta) < 0.1) pitch = targetPitch
      if (Math.abs(yawDelta) < 0.1) yaw = targetYaw
      if (Math.abs(rollDelta) < 0.1) roll = targetRoll
      if (pitch !== targetPitch || yaw !== targetYaw || roll !== targetRoll) settleFrames = 8
      else if (settleFrames > 0) settleFrames--
      render()
      if (pitch !== targetPitch || yaw !== targetYaw || roll !== targetRoll || settleFrames > 0) animateRotation()
    })
  }

  const setView = (nextPitch, nextYaw, nextRoll = targetRoll) => {
    targetPitch = nextPitch
    targetYaw = nextYaw
    targetRoll = nextRoll
    animateRotation()
  }

  const setRoll = nextRoll => {
    targetRoll = nextRoll
    animateRotation()
  }

  const rotateBy = deltaRoll => {
    targetRoll += deltaRoll
    animateRotation()
  }

  const rotate3dBy = (deltaPitch, deltaYaw) => {
    targetPitch += deltaPitch
    targetYaw += deltaYaw
    animateRotation()
  }

  const flipSide = () => {
    targetYaw += 180
    animateRotation()
  }

  const setAngles = ({ pitch: p = 20, yaw: y = -8, roll: r = 0 }, animate = false) => {
    targetPitch = p
    targetYaw = y
    targetRoll = r
    if (animate) {
      animateRotation()
    } else {
      pitch = p
      yaw = y
      roll = r
      sceneModel?.setRotation(pitch, yaw, roll)
      render()
    }
  }

  const getAngles = () => ({ pitch: targetPitch, yaw: targetYaw, roll: targetRoll })

  const reset = () => {
    pitch = unit ? 0 : 20
    yaw = unit ? 0 : -8
    roll = 0
    targetPitch = pitch
    targetYaw = yaw
    targetRoll = roll
    sceneModel?.setRotation(pitch, yaw, roll)
    render()
  }
  reset()

  element.addEventListener('wheel', event => {
    if (!sceneModel || world.contains(element)) return
    event.preventDefault()
    sceneModel.zoomBy(event.deltaY)
  }, { passive: false })

  element.addEventListener('pointerdown', event => {
    if (unit) return
    if (event.button !== 0 || drag || event.target.closest('button')) return
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
    element.setPointerCapture(event.pointerId)
    element.classList.add('rotating')
  })

  element.addEventListener('pointermove', event => {
    if (unit) return
    if (drag?.id !== event.pointerId) return
    targetPitch -= (event.clientY - drag.y) * 0.45
    targetYaw += (event.clientX - drag.x) * 0.45
    drag.x = event.clientX
    drag.y = event.clientY
    animateRotation()
  })

  element.addEventListener('lostpointercapture', () => {
    drag = null
    element.classList.remove('rotating')
  })

  element.addEventListener('keydown', event => {
    if (unit) return
    const angles = { ArrowUp: [-15, 0], ArrowDown: [15, 0], ArrowLeft: [0, -15], ArrowRight: [0, 15] }
    const offset = angles[event.key]
    if (!offset) return
    event.preventDefault()
    targetPitch += offset[0]
    targetYaw += offset[1]
    animateRotation()
  })

  return {
    element,
    reset,
    setView,
    setRoll,
    rotateBy,
    rotate3dBy,
    flipSide,
    setAngles,
    getAngles,
    dispose: () => sceneModel?.dispose(),
    projectPoint: point => sceneModel?.projectPoint(point),
    getProjectedBounds: () => sceneModel?.getProjectedBounds?.() ?? null,
    setOnUpdate: callback => sceneModel?.setOnUpdate(callback),
    setSimState: state => sceneModel?.setSimState?.(state),
    setUsbConnected: connected => sceneModel?.setUsbConnected?.(connected),
    setOledLines: lines => sceneModel?.setOledLines?.(lines),
    setBoardCallbacks: callbacks => sceneModel?.setBoardCallbacks?.(callbacks),
    getHardwareState: () => sceneModel?.getHardwareState?.() ?? null,
    pressControl: (name, ray) => sceneModel?.pressControl?.(name, ray),
    releaseControl: name => sceneModel?.releaseControl?.(name),
  }
}

const savedState = readSavedState()
editorExpanded = window.matchMedia('(max-width:1280px)').matches
  ? false
  : (savedState?.editorExpanded ?? true)
$('code').addEventListener('input', scheduleSave)

initCamera(() => {
  clearSelection()
  cancelPin()
  drawWires()
}, startMove, savedState?.camera, () => { updateViewToggle(); drawWires(); scheduleSave() })
initFold(drawWires, editorExpanded, expanded => {
  editorExpanded = expanded
  scheduleSave()
})

window.addEventListener('lab-panels-transitionend', () => {
  drawWires()
})

if (savedState) {
  activeBoard = savedState.openedBoard
  cards.forEach((card, index) => card.setAttribute('aria-pressed', index === activeBoard))
  restoringState = true
  try {
    openLab(savedState)
  } catch (error) {
    console.error('Unable to open saved Lab. Starting a fresh Lab.', error)
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
    restoringState = false
    openedBoard = -1
    for (const unit of units) disposeUnit(unit)
    units = []
    connections = []
    activeBoard = 0
    try { openLab(null) } catch (freshError) {
      console.error('Unable to open fresh Lab.', freshError)
    }
  }
  restoringState = false
  saveState()
}
