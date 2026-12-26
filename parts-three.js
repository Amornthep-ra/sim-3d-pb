import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createBatch, latheGeometry } from './mesh-batch.js'

export const PRINCEBOT_PARTS = {
  light_source: {
    label: 'ไฟฉาย',
    shortLabel: 'Flashlight',
    category: 'Environment 3D',
    pins: [],
    description: 'โมเดลไฟฉายสำหรับจับคู่กับเซนเซอร์ LDR01 และปรับความสว่างจำลอง',
  },
  climate_chamber: {
    label: 'ห้องจำลองสภาพอากาศ',
    shortLabel: 'Climate Chamber',
    category: 'Environment 3D',
    pins: [],
    description: 'ตู้จำลองสภาพอากาศสำหรับจับคู่กับ DHT11/DHT22',
  },
  ir_object: {
    label: 'วัตถุจำลองการตรวจจับ',
    shortLabel: 'IR Target',
    category: 'Environment 3D',
    pins: [],
    description: 'กล่องวัตถุจำลองสำหรับจับคู่กับเซนเซอร์ IR Sensor',
  },
  ldr01: {
    label: 'LDR01 วัดความเข้มแสง',
    shortLabel: 'LDR01',
    category: 'Sensor (JST 2.0)',
    connector: 'jst',
    pins: ['JST 2.0'],
    pinDetails: [
      ['JST 2.0 (VCC)', 'ไฟเลี้ยง 3.3V–5V จากพอร์ต A0–A8'],
      ['JST 2.0 (S)', 'สัญญาณแอนะล็อก 0–4095 (สว่างมากค่าสูง)'],
      ['JST 2.0 (GND)', 'กราวด์ร่วม'],
    ],
    description: 'เซนเซอร์วัดความเข้มแสง หัวต่อ JST 2.0 3-pin ใช้สาย JST เสียบเข้าพอร์ต A0–A8 ของ NKP_ONE และปรับความสว่างจำลองได้จริง',
  },
  soil01: {
    label: 'Soil01 วัดความชื้นในดิน',
    shortLabel: 'Soil01',
    category: 'Sensor (JST 2.0)',
    connector: 'jst',
    pins: ['JST 2.0'],
    pinDetails: [
      ['JST 2.0 (VCC)', 'ไฟเลี้ยง 3.3V–5V จากพอร์ต A0–A8'],
      ['JST 2.0 (S)', 'สัญญาณแอนะล็อก 0–4095 (ความชื้นในดิน)'],
      ['JST 2.0 (GND)', 'กราวด์ร่วม'],
    ],
    description: 'เซนเซอร์วัดความชื้นในดิน (Analog Only) หัวต่อ JST 2.0 เสียบตรงพอร์ต A0–A8 ปรับระดับความชื้นจำลองได้จริง',
  },
  dht11: {
    label: 'DHT11 อุณหภูมิ/ความชื้น',
    shortLabel: 'DHT11',
    category: 'Sensor (JST 2.0)',
    connector: 'jst',
    pins: ['JST 2.0'],
    pinDetails: [
      ['JST 2.0 (VCC)', 'ไฟเลี้ยง 3.3V–5V จากพอร์ต A0–A8'],
      ['JST 2.0 (S)', 'สัญญาณดิจิทัลอ่านอุณหภูมิ (°C) และความชื้น (%)'],
      ['JST 2.0 (GND)', 'กราวด์ร่วม'],
    ],
    description: 'โมดูลเซนเซอร์วัดอุณหภูมิและความชื้น DHT11 หัวต่อ JST 2.0 ปรับค่าอุณหภูมิและความชื้นจำลองได้จริง',
  },
  ds18b20: {
    label: 'DS18B20 วัดอุณหภูมิในน้ำ',
    shortLabel: 'DS18B20',
    category: 'Sensor (JST 2.0)',
    connector: 'jst',
    pins: ['JST 2.0'],
    pinDetails: [
      ['JST 2.0 (VCC)', 'ไฟเลี้ยง 3.3V–5V จากพอร์ต A0–A8'],
      ['JST 2.0 (S)', 'สัญญาณดิจิทัล 1-Wire (WT02 Digital Only)'],
      ['JST 2.0 (GND)', 'กราวด์ร่วม'],
    ],
    description: 'โมดูลวัดอุณหภูมิในน้ำ WT02 พร้อมหัวโพรบสแตนเลสกันน้ำ DS18B20 และหัวต่อ JST 2.0 ปรับอุณหภูมิน้ำจำลองได้จริง',
  },
  ir_sensor: {
    label: 'IR Infrared Sensor',
    shortLabel: 'IR Sensor',
    category: 'Sensor (4-Pin)',
    connector: 'header',
    pins: ['VCC', 'GND', 'DO', 'AO'],
    pinDetails: [
      ['VCC', 'ไฟเลี้ยง 3.3V / 5V'],
      ['GND', 'กราวด์'],
      ['DO', 'เอาต์พุตดิจิทัล (LOW เมื่อตรวจพบวัตถุ/เปลวไฟตามเกณฑ์ Trimpot 3362)'],
      ['AO', 'เอาต์พุตแอนะล็อก 0–4095'],
    ],
    description: 'โมดูลเซนเซอร์อินฟราเรด MH-Sensor-Series (ครบทั้งด้านหน้า–หลัง) ปรับระยะตรวจจับและหมุน Trimpot 3362 ได้จริง',
  },
  water_pump: {
    label: 'ปั๊มน้ำขนาดเล็ก 3-6V',
    shortLabel: 'Pump 3-6V',
    category: 'Actuator (DC 3–6V)',
    connector: 'wires',
    pins: ['+', '-'],
    pinDetails: [
      ['+ (แดง)', 'ขั้วบวก ต่อเข้าพินเอาต์พุต (เช่น M1 / GPIO) หรือ 5V'],
      ['- (ดำ)', 'ขั้วลบ ต่อเข้า GND'],
    ],
    description: 'ปั๊มน้ำจุ่มขนาดเล็ก DC 3–6V พร้อมขั้วสายแดง/ดำ เมื่อได้รับไฟจะแสดงแอนิเมชันสูบน้ำพุ่งจากท่อจริง',
  },
  relay01: {
    label: 'Relay Module RM01 (JST 2.0)',
    shortLabel: 'Relay RM01',
    category: 'Actuator (JST 2.0)',
    connector: 'jst',
    pins: ['JST 2.0', 'NO', 'C', 'NC'],
    pinDetails: [
      ['JST 2.0 (VCC·S·GND)', 'ต่อสาย JST 2.0 เข้าพอร์ต A2/A4–A8 (GPIO ที่สั่ง OUTPUT ได้)'],
      ['NO (Normally Open)', 'ปกติเปิด — เชื่อมกับ C เมื่อรีเลย์ทำงาน (HIGH)'],
      ['C (Common)', 'ขั้วร่วม ต่อไฟเลี้ยงหรือวงจรที่ต้องการตัดต่อ'],
      ['NC (Normally Closed)', 'ปกติปิด — เชื่อมกับ C เมื่อรีเลย์หยุดทำงาน (LOW)'],
    ],
    description: 'โมดูลรีเลย์ 1 ช่อง PrinceBot RM01 (HKE HRS4H-S-DC3V) หัวต่อ JST 2.0 3-pin พร้อมขั้วสกรู NO / C / NC สำหรับตัดต่อปั๊มน้ำหรือโหลดได้จริง',
  },
  buzzer: {
    label: 'Buzzer ลำโพงเสียงเตือน',
    shortLabel: 'Buzzer',
    category: 'Actuator (Audio)',
    connector: 'header',
    pins: ['+', '-'],
    pinDetails: [
      ['+ (บวก)', 'ต่อเข้าพินเอาต์พุต (เช่น GPIO23 / M1 / Relay NO)'],
      ['- (ลบ)', 'ต่อเข้า GND'],
    ],
    description: 'ลำโพง Buzzer แจ้งเตือน ส่งเสียงปิ๊บจริงผ่านเบราว์เซอร์พร้อมวงคลื่นเสียง 3D ปรับความถี่เสียง (Hz) ได้',
  },
  ultrasonic: {
    label: 'Ultrasonic HC-SR04 วัดระยะ',
    shortLabel: 'HC-SR04',
    category: 'Sensor (4-Pin)',
    connector: 'header',
    pins: ['VCC', 'TRIG', 'ECHO', 'GND'],
    pinDetails: [
      ['VCC', 'ไฟเลี้ยง 5V'],
      ['TRIG', 'ขาส่งคลื่นอัลตราโซนิก (ต่อ GPIO ใดก็ได้)'],
      ['ECHO', 'ขารับคลื่นสะท้อน (อ่านระยะด้วย readDistance(trig, echo))'],
      ['GND', 'กราวด์ร่วม'],
    ],
    description: 'เซนเซอร์วัดระยะอัลตราโซนิก HC-SR04 วัดระยะสิ่งกีดขวาง 2–400 cm พร้อมคลื่นโซนาร์ 3D และสไลเดอร์ปรับระยะจำลอง',
  },
  dc_motor: {
    label: 'DC Gear Motor + ล้อเหลือง',
    shortLabel: 'DC Motor',
    category: 'Actuator (DC 3–6V)',
    connector: 'wires',
    pins: ['+', '-'],
    pinDetails: [
      ['+ (แดง)', 'ขั้วบวก ต่อ M1 / M2 หรือ Relay NO (หมุนเดินหน้า)'],
      ['- (ดำ)', 'ขั้วลบ ต่อ GND (สลับขั้วเพื่อหมุนถอยหลังได้จริง)'],
    ],
    description: 'มอเตอร์เกียร์ DC TT สีเหลืองพร้อมล้อยาง 5 ก้าน หมุนเดินหน้า–ถอยหลังจริงตามขั้วไฟและความเร็ว PWM / motor()',
  },
  mini_fan: {
    label: 'พัดลม 5V จิ๋ว (Cooling Fan)',
    shortLabel: 'Mini Fan 5V',
    category: 'Actuator (DC 5V)',
    connector: 'wires',
    pins: ['+', '-'],
    pinDetails: [
      ['+ (แดง)', 'ขั้วบวก ต่อ M1 / M2 หรือขั้ว NO ของ Relay RM01'],
      ['- (ดำ)', 'ขั้วลบ ต่อ GND'],
    ],
    description: 'พัดลมระบายความร้อน 5V ขนาดจิ๋ว ใบพัดหมุนจริงพร้อมแนวลม 3D เหมาะใช้คู่กับ Relay RM01 หรือระบบ Smart Farm',
  },
  line_sensor: {
    label: 'แถบเซนเซอร์จับเส้น 5 ช่อง (Line Tracker)',
    shortLabel: 'Line 5-CH',
    category: 'Sensor (JST 2.0 · NKP_V2)',
    connector: 'jst',
    pins: ['JST 2.0'],
    pinDetails: [
      ['JST 2.0 (VCC)', 'ไฟเลี้ยง 3.3V–5V จากพอร์ต JST บนบอร์ด NKP_V2 / NKP_ONE'],
      ['JST 2.0 (S)', 'สัญญาณตำแหน่งเส้น 0–4095 (ใช้กับ analog() หรือ readline())'],
      ['JST 2.0 (GND)', 'กราวด์ร่วม'],
    ],
    description: 'แถบเซนเซอร์อินฟราเรดจับเส้น 5 ช่อง (TCRT5000) สำหรับหุ่นยนต์เดินตามเส้น PID และระบบนำทางใน Smart Home พร้อมไฟ LED 5 ดวงแสดงตำแหน่งเส้นแบบเรียลไทม์',
  },
  color_sensor: {
    label: 'เซนเซอร์ตรวจจับสี RGB (TCS34725)',
    shortLabel: 'Color RGB',
    category: 'Sensor (JST 2.0 · NKP_V2)',
    connector: 'jst',
    pins: ['JST 2.0'],
    pinDetails: [
      ['JST 2.0 (VCC)', 'ไฟเลี้ยง 3.3V–5V'],
      ['JST 2.0 (S)', 'สัญญาณอ่านสี RGB ด้วย Read_Color_TCS(0/1/2) หรือความสว่างด้วย analogRead()'],
      ['JST 2.0 (GND)', 'กราวด์ร่วม'],
    ],
    description: 'โมดูลเซนเซอร์ตรวจจับสี RGB (TCS34725) พร้อมหลอดไฟ LED สีขาวส่องพื้นผิวและวงแสงแสดงสีที่ตรวจจับได้จริง ใช้ได้ทั้งหุ่นยนต์แยกสีและ Smart Home',
  },
  imu_sensor: {
    label: 'เซนเซอร์ไจโรวัดมุมเอียง 6 แกน (MPU6050 IMU)',
    shortLabel: 'IMU Gyro',
    category: 'Sensor (JST 2.0 · NKP_V2)',
    connector: 'jst',
    pins: ['JST 2.0'],
    pinDetails: [
      ['JST 2.0 (VCC)', 'ไฟเลี้ยง 3.3V–5V'],
      ['JST 2.0 (S)', 'อ่านมุมเอียง Pitch/Roll/Yaw ด้วย Read_angle(0/1/2) หรือ analogRead()'],
      ['JST 2.0 (GND)', 'กราวด์ร่วม'],
    ],
    description: 'โมดูลไจโรสโคปและมาตรวัดความเร่ง MPU6050 วัดมุม Pitch (X), Roll (Y), Yaw (Z) พร้อมแกนเอียง 3D แสดงองศาสด ใช้ทำหุ่นยนต์เลี้ยวตามองศาหรือตรวจจับการเอียง/สั่นใน Smart Home',
  },
}

export const PRINCEBOT_CABLES = {
  jst_cable: {
    label: 'สายไฟ JST 2.0 3pin',
    shortLabel: 'JST 3pin',
    category: 'Cable (3-Wire)',
    pins: ['VCC (แดง)', 'S (ขาว)', 'GND (ดำ)'],
    pinDetails: [
      ['สีแดง (VCC)', 'จ่ายไฟเลี้ยง 3.3V–5V จากบอร์ดไปเซนเซอร์'],
      ['สีขาว (S)', 'สายสัญญาณเชื่อมตรงกับพอร์ต A0–A8'],
      ['สีดำ (GND)', 'กราวด์ร่วม'],
    ],
    description: 'ใช้เครื่องมือ "สาย JST 2.0" ในห้องทดลอง คลิกพอร์ต A0–A8 ของบอร์ดแล้วคลิกช่อง JST 2.0 ของเซนเซอร์เพื่อเสียบต่อสาย 3 เส้นทันที',
  },
  servo_cable: {
    label: 'สายไฟ Servo Motor 3pin',
    shortLabel: 'Servo 3pin',
    category: 'Cable (3-Wire)',
    pins: ['SIG (เหลือง)', '5V (แดง)', 'GND (ดำ)'],
    pinDetails: [
      ['สีเหลือง (SIG)', 'สัญญาณ PWM ควบคุมมุม 0°–180° เข้าแถวเหลือง SERVO 1–4'],
      ['สีแดง (5V)', 'ไฟเลี้ยง 5V เข้าแถวแดง SERVO 1–4'],
      ['สีดำ (GND)', 'กราวด์ร่วม เข้าแถวดำ SERVO 1–4'],
    ],
    description: 'สายแพ 3 เส้น (เหลือง–แดง–ดำ) หัวปลั๊ก DuPont 3-pin เสียบตรงเข้าช่อง SERVO 1–4 บนบอร์ด NKP_ONE ได้ทันทีในคลิกเดียว',
  },
  usb_c_cable: {
    label: 'สาย USB Type-C',
    shortLabel: 'USB-C',
    category: 'Cable (Power & Data)',
    pins: ['USB-A (คอมพิวเตอร์)', 'USB-C (พอร์ต NKP_ONE)'],
    pinDetails: [
      ['USB-A', 'เชื่อมต่อคอมพิวเตอร์สำหรับอัปโหลดโค้ดและ Serial Monitor'],
      ['USB-C', 'เสียบตรงเข้าพอร์ต USB ด้านล่างของบอร์ด NKP_ONE'],
    ],
    description: 'กดปุ่ม "สาย USB Type-C" ในห้องทดลองเพื่อเสียบหรือถอดสาย USB เข้ากับพอร์ต ESP32 ของบอร์ด NKP_ONE โดยตรง',
  },
}

// ---------- Material & Texture Helpers ----------

function stdMat(color, roughness = 0.5, metalness = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
}

// Steel, tin and copper. The lab has no environment map to reflect, so a higher
// metalness turns bright parts almost black.
function bareMetal(color, extra = {}) {
  return stdMat(color, 0.3, 0.42, extra)
}

function physMat(color, options = {}) {
  return new THREE.MeshPhysicalMaterial({ color, ...options })
}

function makeCanvasTexture(width, height, drawFn) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  drawFn(ctx, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function addPlane(group, width, height, x, y, z, material, rotY = 0) {
  if (material.transparent) {
    material.depthWrite = false
    material.polygonOffset = true
    material.polygonOffsetFactor = -1
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  mesh.position.set(x, y, z)
  mesh.rotation.y = rotY
  group.add(mesh)
  return mesh
}

function marking(group, text, width, height, x, y, z, color = '#eef2f5') {
  const map = makeCanvasTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = color
    ctx.font = 'bold 36px system-ui, "Noto Sans Thai", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, w / 2, h / 2)
  })
  return addPlane(group, width, height, x, y, z, new THREE.MeshBasicMaterial({ map, transparent: true }))
}

function addPinAnchor(group, name, x, y, z, meta = null) {
  const anchor = new THREE.Object3D()
  anchor.position.set(x, y, z)
  if (meta) anchor.userData.socketMeta = meta
  group.add(anchor)
  group.userData.pinAnchors ??= {}
  group.userData.pinAnchors[name] = anchor
  return anchor
}

function addBox(group, w, h, d, x, y, z, material, bevel = 0.15) {
  const r = Math.max(0.02, Math.min(bevel, w * 0.4, h * 0.4, d * 0.4))
  const geo = bevel > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d)
  const mesh = new THREE.Mesh(geo, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function addCyl(group, rTop, rBot, len, x, y, z, material, axis = 'z', segments = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, segments), material)
  if (axis === 'z') mesh.rotation.x = Math.PI / 2
  else if (axis === 'x') mesh.rotation.z = -Math.PI / 2
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function addSolderBlob(group, x, y, z, radius = 0.85, side = -1) {
  const geo = new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)
  const mesh = new THREE.Mesh(geo, bareMetal('#d6dce2'))
  mesh.position.set(x, y, z)
  mesh.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2
  mesh.scale.set(1, 0.65, 1)
  group.add(mesh)
  return mesh
}

function createChamferedShape(w, h, chamfer = 2.2) {
  const hw = w / 2
  const hh = h / 2
  const c = Math.min(chamfer, hw * 0.4, hh * 0.4)
  const shape = new THREE.Shape()
  shape.moveTo(-hw + c, -hh)
  shape.lineTo(hw - c, -hh)
  shape.lineTo(hw, -hh + c)
  shape.lineTo(hw, hh - c)
  shape.lineTo(hw - c, hh)
  shape.lineTo(-hw + c, hh)
  shape.lineTo(-hw, hh - c)
  shape.lineTo(-hw, -hh + c)
  shape.closePath()
  return shape
}

// The bevel is taken out of the thickness, so the faces sit exactly at
// +-thickness / 2 and printed layers placed just above them stay visible.
function addPcb(group, shape, thickness, color, bevel = 0.08) {
  const depth = thickness - bevel * 2
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 20,
  })
  geo.translate(0, 0, -depth / 2)
  // Solder mask on both faces, bare fibreglass on the cut edges and in the holes.
  const mesh = new THREE.Mesh(geo, [stdMat(color, 0.6), stdMat('#8b918c', 0.85)])
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function addChamferedPcb(group, w, h, thickness, chamfer, color, holes = [], holeRadius = 1.65) {
  const shape = createChamferedShape(w, h, chamfer)
  for (const [hx, hy] of holes) {
    const hole = new THREE.Path()
    hole.absarc(hx, hy, holeRadius, 0, Math.PI * 2, true)
    shape.holes.push(hole)
  }
  return addPcb(group, shape, thickness, color)
}

// Silkscreen on one face of a board. The pen works in board units, and coordinates are
// the same on both faces: the back is mirrored here so its text still reads correctly.
const SILK = '#f2f5f7'

function addSilkscreen(group, width, height, thickness, draw, { side = 1, x = 0, y = 0 } = {}) {
  const scale = 32
  const map = makeCanvasTexture(Math.round(width * scale), Math.round(height * scale), (ctx, cw, ch) => {
    const at = (px, py) => [cw / 2 + (px - x) * side * scale, ch / 2 - (py - y) * scale]
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    draw({
      // `cap` is the height of a capital letter, `turn` is counter-clockwise in degrees.
      text(value, px, py, cap, { turn = 0, align = 'center', weight = 'bold', color = SILK } = {}) {
        ctx.save()
        ctx.translate(...at(px, py))
        ctx.rotate(-turn * Math.PI / 180)
        ctx.fillStyle = color
        ctx.font = `${weight} ${cap / 0.716 * scale}px Arial, sans-serif`
        ctx.textAlign = align
        ctx.fillText(value, 0, cap / 2 * scale)
        ctx.restore()
      },
      line(points, lineWidth, color = SILK) {
        ctx.beginPath()
        points.forEach(([px, py], i) => i ? ctx.lineTo(...at(px, py)) : ctx.moveTo(...at(px, py)))
        ctx.strokeStyle = color
        ctx.lineWidth = lineWidth * scale
        ctx.stroke()
      },
      frame(px, py, w, h, lineWidth = 0.18) {
        const [left, top] = at(px - side * w / 2, py + h / 2)
        ctx.strokeStyle = SILK
        ctx.lineWidth = lineWidth * scale
        ctx.strokeRect(left, top, w * scale, h * scale)
      },
      disc(px, py, radius, color = SILK) {
        ctx.beginPath()
        ctx.arc(...at(px, py), radius * scale, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
      },
      ring(px, py, radius, lineWidth) {
        ctx.beginPath()
        ctx.arc(...at(px, py), radius * scale, 0, Math.PI * 2)
        ctx.strokeStyle = SILK
        ctx.lineWidth = lineWidth * scale
        ctx.stroke()
      },
    })
  })
  map.anisotropy = 8
  const material = new THREE.MeshBasicMaterial({ map, transparent: true })
  return addPlane(group, width, height, x, y, side * (thickness / 2 + 0.04), material, side < 0 ? Math.PI : 0)
}

function roundHole(x, y, radius) {
  return new THREE.Path().absarc(x, y, radius, 0, Math.PI * 2, true)
}

function outlineShape(points, holes = []) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  shape.holes = holes
  return shape
}

// JST PH side-entry socket (S3B-PH-K), after the product photos: open mouth towards
// +y, slotted roof with two windows, side walls that run back past the bent leads.
const JST_WIDTH = 8.4
const JST_LENGTH = 7.4
const JST_HEIGHT = 5.4
const JST_WALL = 0.95
const JST_WHITE = '#f3f2ec'
const JST_TIN = '#dfe2e2'

function extrudeOutline(points, depth, holes = []) {
  const toPath = (path, list) => {
    list.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y))
    path.closePath()
    return path
  }
  const shape = toPath(new THREE.Shape(), points)
  shape.holes = holes.map(hole => toPath(new THREE.Path(), hole))
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
}

// Outline given as [y, z], extruded along x and centred on it.
function extrudeAcross(points, width) {
  return extrudeOutline(points, width).rotateY(Math.PI / 2).rotateX(Math.PI / 2).translate(-width / 2, 0, 0)
}

function addJst20Connector(group, x, y, baseZ, rotZ = 0) {
  const jst = new THREE.Group()
  jst.position.set(x, y, baseZ)
  jst.rotation.z = rotZ

  const batch = createBatch(jst)
  const half = JST_WIDTH / 2
  const back = -JST_LENGTH / 2
  const front = JST_LENGTH / 2
  const roof = JST_HEIGHT - 0.95

  batch.box('plastic', JST_WHITE, 0, 0, JST_WIDTH - 0.2, JST_LENGTH, 0, 0.85)
  batch.box('plastic', JST_WHITE, 0, back + 0.6, JST_WIDTH - 0.2, 1.2, 0, roof)
  const wall = [
    [front, 0], [front, JST_HEIGHT - 0.15], [back, JST_HEIGHT - 0.15],
    [back, JST_HEIGHT - 0.7], [back - 0.9, JST_HEIGHT - 0.7], [back - 1.75, JST_HEIGHT - 1.7], [back - 1.75, 0],
  ]
  for (const side of [-1, 1]) {
    batch.add('plastic', JST_WHITE, extrudeAcross(wall, JST_WALL), side * (half - JST_WALL / 2), 0, 0)
  }
  const roofWindow = centre => [
    [centre - 0.5, -0.5], [centre - 0.5, 1.9], [centre + 0.5, 1.9], [centre + 0.5, -0.5],
  ]
  const roofHalf = half - 0.25
  batch.add('plastic', JST_WHITE, extrudeOutline([
    [-roofHalf, back], [roofHalf, back], [roofHalf, front], [1.25, front],
    [1.25, -1.3], [-1.25, -1.3], [-1.25, front], [-roofHalf, front],
  ], 0.95, [roofWindow(-2.45), roofWindow(2.45)]), 0, 0, roof)

  // Lead: contact blade inside, then out of the back wall and down into its hole.
  const lead = [
    [front - 1.5, 2.3], [front - 1.5, 2.8], [back - 0.75, 2.8], [back - 1.14, 2.66], [back - 1.3, 2.25],
    [back - 1.3, 0], [back - 0.8, 0], [back - 0.8, 2.1], [back - 0.92, 2.3],
  ]
  for (const px of [-2, 0, 2]) {
    batch.add('metal', JST_TIN, extrudeAcross(lead, 0.52), px, 0, 0)
    batch.lathe('metal', JST_TIN, px, back - 1.05, 0, [[0.92, 0], [0.88, 0.12], [0.5, 0.32], [0.36, 0.62], [0, 0.66]], 14)
  }
  batch.flush()

  group.add(jst)
  return jst
}

// Solder fillet that climbs from the board to the end cap of a chip part.
function addChipEnds(batch, half, width) {
  for (const side of [-1, 1]) {
    batch.box('metal', '#d4dade', side * (half - 0.21), 0, 0.42, width, 0.08, 0.58)
    const fillet = extrudeAcross([[0, 0], [0, 0.5], [0.16, 0.3], [0.62, 0.08], [0.66, 0]], width * 1.04)
    batch.add('metal', '#cfd5d9', fillet.rotateZ(-side * Math.PI / 2), side * half, 0, 0)
  }
}

function addSmdResistor(group, x, y, baseZ, rotZ = 0, code = '103', scale = 1) {
  const res = new THREE.Group()
  res.position.set(x, y, baseZ)
  res.rotation.z = rotZ
  res.scale.setScalar(scale)

  const batch = createBatch(res)
  batch.box('plastic', '#e8e8e2', 0, 0, 2, 1.32, 0.08, 0.5)
  batch.box('gloss', '#1c2026', 0, 0, 1.46, 1.3, 0.56, 0.08)
  addChipEnds(batch, 1.15, 1.36)
  batch.flush()

  if (code) {
    const tex = makeCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#edf2f7'
      ctx.font = 'bold 42px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(code, w / 2, h / 2 + 2)
    })
    addPlane(res, 1.45, 0.72, 0, 0, 0.67, new THREE.MeshBasicMaterial({ map: tex, transparent: true }))
  }

  group.add(res)
  return res
}

function addSmdLed(group, x, y, baseZ, rotZ = 0, tint = '#f4d35e', scale = 1) {
  const led = new THREE.Group()
  led.position.set(x, y, baseZ)
  led.rotation.z = rotZ
  led.scale.setScalar(scale)

  const batch = createBatch(led)
  batch.box('plastic', '#eceee8', 0, 0, 1.9, 1.3, 0.06, 0.46)
  addChipEnds(batch, 1.12, 1.3)
  batch.flush()

  const lensMat = physMat(tint, {
    roughness: 0.16,
    metalness: 0.02,
    clearcoat: 0.9,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  })
  const lens = addBox(led, 1.2, 1.1, 0.5, 0, 0, 0.72, lensMat, 0.12)
  led.userData.lensMat = lensMat
  led.userData.lensMesh = lens

  group.add(led)
  return led
}

function addSmdCapacitor(group, x, y, baseZ, rotZ = 0, scale = 1) {
  const cap = new THREE.Group()
  cap.position.set(x, y, baseZ)
  cap.rotation.z = rotZ
  cap.scale.setScalar(scale)
  const batch = createBatch(cap)
  batch.box('plastic', '#b0906a', 0, 0, 2, 1.3, 0.08, 0.66)
  addChipEnds(batch, 1.12, 1.36)
  batch.flush()
  group.add(cap)
  return cap
}

// Solder joint of a through-hole pin, seen from the back of the board.
function addBackJoint(batch, x, y, thickness, radius = 0.72) {
  const joint = latheGeometry([[radius, 0], [radius * 0.92, 0.12], [radius * 0.5, 0.42], [0, 0.5]], 12)
  batch.add('metal', '#d6dce2', joint.rotateX(Math.PI), x, y, -thickness / 2)
}

function addSot23(group, x, y, baseZ, rotZ = 0) {
  const pkg = new THREE.Group()
  pkg.position.set(x, y, baseZ)
  pkg.rotation.z = rotZ

  const batch = createBatch(pkg)
  batch.box('plastic', '#1b1f24', 0, 0, 2.9, 1.5, 0.12, 1.02, { r: 0.12 })
  // Gull-wing legs, each standing in its own solder.
  const leg = [[0.6, 0.5], [0.6, 0.66], [1.02, 0.66], [1.2, 0.2], [1.72, 0.2], [1.72, 0], [1.05, 0], [0.9, 0.5]]
  for (const [lx, turn] of [[-0.95, Math.PI], [0.95, Math.PI], [0, 0]]) {
    batch.add('metal', '#cfd6dc', extrudeAcross(leg, 0.46), lx, 0, 0, turn)
    batch.box('metal', '#c6cdd2', lx, turn ? -1.5 : 1.5, 0.8, 0.95, 0, 0.1)
  }
  batch.flush()

  group.add(pkg)
  return pkg
}


function addSoic8(group, x, y, baseZ, rotZ = 0, marking = 'LM393') {
  const ic = new THREE.Group()
  ic.position.set(x, y, baseZ)
  ic.rotation.z = rotZ

  const legMat = bareMetal('#d2d8de')
  addBox(ic, 5.2, 4.1, 1.45, 0, 0, 0.82, stdMat('#1c2026', 0.48, 0.12), 0.12)
  addCyl(ic, 0.35, 0.35, 0.1, -1.8, -1.2, 1.56, stdMat('#2b313a', 0.7), 'z', 12)

  for (let i = 0; i < 4; i++) {
    const px = -1.9 + i * 1.27
    for (const sy of [-1, 1]) {
      addBox(ic, 0.46, 1.05, 0.26, px, sy * 2.4, 0.18, legMat, 0.04)
      addBox(ic, 0.46, 0.35, 0.65, px, sy * 2.02, 0.46, legMat, 0.04)
    }
  }

  const tex = makeCanvasTexture(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#aeb7c2'
    ctx.font = 'bold 44px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(marking, w / 2, h / 2 - 12)
    ctx.font = '28px monospace'
    ctx.fillText('24M9E', w / 2, h / 2 + 34)
  })
  addPlane(ic, 4.4, 2.8, 0, 0, 1.57, new THREE.MeshBasicMaterial({ map: tex, transparent: true }))

  group.add(ic)
  return ic
}

// ---------- 1. LDR01 Light Sensor Module (Interactive Light Glow) ----------

function buildLdr01() {
  const group = new THREE.Group()
  const W = 24
  const H = 34
  const T = 1.6

  addChamferedPcb(group, W, H, T, 2.3, '#14171c', [[-8.2, 0.55], [8.2, 0.55]], 1.95)

  // Like the real board, the labels read upright with the socket pointing down.
  const flipped = { turn: 180 }
  addSilkscreen(group, W, H, T, pen => {
    pen.text('LDR01', 10.4, 10, 1.65, { turn: -90 })
    pen.text('Light Module', 7.7, 10, 0.95, { turn: -90 })
    pen.text('Gnd', -4.2, 5.7, 0.9, flipped)
    pen.text('VCC', 1.1, 5.7, 0.9, flipped)

    pen.line([[-8.1, -5.5], [8.4, -5.5]], 0.5)
    pen.line([[-6.7, -4], [-8.2, -5.5], [-6.7, -7]], 0.55)
    pen.line([[7, -4], [8.5, -5.5], [7, -7]], 0.55)
    pen.text('Bright', -4.2, -4.4, 0.85, flipped)
    pen.text('Dark', 5, -4.4, 0.85, flipped)
    pen.text('%', -10, -4.6, 0.95, flipped)
    pen.text('100', -10, -6.2, 1.15, flipped)
    pen.text('%', 10, -4.6, 0.95, flipped)
    pen.text('0', 10, -6.2, 1.15, flipped)

    // Light bulb with its rays
    const glow = '#e7fbf7'
    pen.disc(7.8, -12, 2.15, glow)
    pen.line([[7.8, -11], [7.8, -8.7]], 1.7, glow)
    for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [-0.74, 0.7], [0.74, 0.7], [-0.74, -0.7], [0.74, -0.7]]) {
      pen.line([[7.8 + x * 2.75, -12 + y * 2.75], [7.8 + x * 3.6, -12 + y * 3.6]], 0.36, glow)
    }

    pen.ring(0.4, -12.5, 3.95, 0.28)
    pen.frame(-6.7, -11.7, 2.7, 4.7)
    pen.text('R1', -6.7, -15, 0.85, flipped)
  })

  addSilkscreen(group, W, H, T, pen => {
    const trace = '#23292e'
    pen.line([[-3.6, 7.4], [-5.2, 5.6], [-5.2, -8.4]], 0.4, trace)
    pen.disc(-5.2, -8.4, 0.45, '#8f979c')
    pen.line([[-1.6, 7.4], [-1.6, -11.6], [-1.2, -12.5]], 0.4, trace)
    pen.line([[0.4, 7.4], [2, 5.6], [2, -12.5]], 0.4, trace)
    pen.text('LDR01', 0, 1.6, 1.8)
    pen.text('PRINCE BOT', 0, -1.1, 0.95)
    pen.text('GND', -4.2, 9.6, 0.8)
    pen.text('S', -1.6, 9.6, 0.8)
    pen.text('VCC', 0.9, 9.6, 0.8)
  }, { side: -1 })

  addJst20Connector(group, -1.6, 12.2, T / 2, 0)
  addSmdResistor(group, -6.7, -11.7, T / 2, Math.PI / 2, '103', 1.15)
  const pwrLed = addSmdLed(group, -4, -15.6, T / 2, 0, '#9bf5a8', 0.7)

  // Photoresistor: a disc with two flat sides on short leads.
  const ldrGroup = new THREE.Group()
  ldrGroup.position.set(0.4, -12.5, T / 2)
  const radius = 3.25
  const flat = 2.75
  const corner = Math.asin(flat / radius)
  const cell = new THREE.Shape()
  cell.absarc(0, 0, radius, -corner, corner)
  cell.absarc(0, 0, radius, Math.PI - corner, Math.PI + corner)
  const batch = createBatch(ldrGroup)
  for (const x of [-1.6, 1.6]) batch.cylinder('metal', '#d0d6dc', x, 0, 0.26, 0, 1.3, { seg: 10 })
  batch.add('gloss', '#8a4634', new THREE.ExtrudeGeometry(cell, {
    depth: 1.7, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelOffset: -0.15, bevelSegments: 2, curveSegments: 20,
  }), 0, 0, 1.35)
  for (const x of [-2.3, 2.3]) batch.lathe('metal', '#e2e2da', x, 0, 3.22, [[0.4, 0], [0.32, 0.1], [0, 0.16]], 12)
  batch.flush()

  const faceTex = makeCanvasTexture(256, 256, (ctx, cw) => {
    const unit = cw / 6.6
    ctx.translate(cw / 2, cw / 2)
    ctx.scale(unit, unit)
    ctx.beginPath()
    ctx.arc(0, 0, radius - 0.12, -corner, corner)
    ctx.arc(0, 0, radius - 0.12, Math.PI - corner, Math.PI + corner)
    ctx.closePath()
    ctx.fillStyle = '#b3aa8c'
    ctx.fill()
    ctx.clip()
    // Light-sensitive track winding between the two electrodes
    ctx.fillStyle = '#c4b99a'
    ctx.fillRect(-1.5, -3, 3, 6)
    ctx.strokeStyle = '#7c2d1f'
    ctx.lineWidth = 0.3
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const y = -2.38 + i * 0.68
      const from = i % 2 ? 1.4 : -1.4
      ctx.lineTo(from, y)
      ctx.lineTo(-from, y)
    }
    ctx.stroke()
  })
  addPlane(ldrGroup, 6.6, 6.6, 0, 0, 3.23, physMat('#ffffff', {
    map: faceTex, transparent: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1,
  }))

  // Light falling on the cell, stronger with the ambient light level
  const beamGeo = new THREE.ConeGeometry(4.6, 8.5, 32, 1, true)
  const fade = new Float32Array(beamGeo.attributes.position.count * 3)
  for (let i = 0; i < beamGeo.attributes.position.count; i++) {
    fade.fill(beamGeo.attributes.position.getY(i) > 0 ? 1 : 0, i * 3, i * 3 + 3)
  }
  beamGeo.setAttribute('color', new THREE.BufferAttribute(fade, 3))
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffe066',
    vertexColors: true,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
  const beam = new THREE.Mesh(beamGeo, beamMat)
  beam.rotation.x = -Math.PI / 2
  beam.position.set(0, 0, 7.6)
  ldrGroup.add(beam)
  group.add(ldrGroup)

  for (const sx of [-3.6, -1.6, 0.4]) addSolderBlob(group, sx, 7.45, -T / 2, 0.72, -1)
  for (const sx of [-1.2, 2]) addSolderBlob(group, sx, -12.5, -T / 2, 0.75, -1)
  addPinAnchor(group, 'JST 2.0', -1.6, 14.8, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.frame = { origin: new THREE.Vector3(0, 0, 5.48125), size: new THREE.Vector3(24.16, 34.16, 13.5375) }
  group.userData.updateSim = ({ light = 50, powered = false }) => {
    const t = THREE.MathUtils.clamp(light / 100, 0, 1)
    beam.visible = t > 0.06
    beamMat.opacity = t * 0.42
    beam.scale.set(0.65 + t * 0.55, 0.7 + t * 0.5, 0.65 + t * 0.55)
    pwrLed.userData.lensMat.emissive.set(powered ? '#22c55e' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 2.2 : 0
  }

  return group
}

// ---------- 2. Soil01 Soil Moisture Module (Interactive Moisture Level) ----------

function buildSoil01() {
  const group = new THREE.Group()
  const T = 1.6
  const LEFT = -31.6
  const TIP = 27.6
  const HALF = 11
  const GAP = 3.3
  const SEAM = -7.9
  const PAD_X = -9.3
  const tineY = (HALF + GAP) / 2

  // Black head with the end of the slot, then two tines of bare fibreglass.
  addPcb(group, outlineShape([
    [LEFT + 1.4, -HALF], [SEAM, -HALF], [SEAM, -GAP], [-9.1, -GAP], [-10.7, -1.6],
    [-10.7, 1.6], [-9.1, GAP], [SEAM, GAP], [SEAM, HALF], [LEFT + 1.4, HALF],
    [LEFT, HALF - 1.4], [LEFT, -HALF + 1.4],
  ], [
    roundHole(-16.5, 7.4, 1.85), roundHole(-16.5, -7.4, 1.85),
    roundHole(PAD_X, tineY, 1.15), roundHole(PAD_X, -tineY, 1.15),
  ]), T, '#15191e', 0.07)

  const tine = (y, left, inset) => {
    const [low, high, tip] = [y - (HALF - GAP) / 2 + inset, y + (HALF - GAP) / 2 - inset, TIP - inset]
    return [[left, low], [tip - 2.5, low], [tip, low + 2.5], [tip, high - 2.5], [tip - 2.5, high], [left, high]]
  }
  const batch = createBatch(group)
  for (const y of [tineY, -tineY]) {
    addPcb(group, outlineShape(tine(y, SEAM, 0)), T, '#7f7a34', 0.07)

    // Tinned electrode: round pad at the head, then a flat strip with plated holes.
    const outline = tine(y, -9.1, 0.38)
    const reach = Math.sqrt(2.45 ** 2 - (-9.1 - PAD_X) ** 2)
    const from = Math.atan2(reach, -9.1 - PAD_X)
    for (let i = 0; i <= 20; i++) {
      const angle = from + (Math.PI * 2 - from * 2) * i / 20
      outline.push([PAD_X + 2.45 * Math.cos(angle), y + 2.45 * Math.sin(angle)])
    }
    const holes = []
    for (let row = -1; row <= 1; row++) {
      for (let column = row ? 0 : 1; column < 14; column++) holes.push([-6.8 + column * 2.36, y + row * 2.4])
    }
    for (const side of [1, -1]) {
      const flat = (geometry, x, py, z) => {
        if (side < 0) geometry.rotateX(Math.PI)
        return [geometry, x, py, side * (T / 2 + z)]
      }
      const plated = new THREE.ShapeGeometry(outlineShape(
        outline.map(([x, py]) => [x, (py - y) * side]), [roundHole(PAD_X, 0, 1.15)],
      ))
      batch.add('metal', '#dcdcd4', ...flat(plated, 0, y, 0.05))
      for (const [x, py] of holes) {
        batch.add('matte', '#23262a', ...flat(new THREE.CircleGeometry(0.29, 10), x, py, 0.09))
      }
    }
  }
  batch.flush()

  // Translucent cyan water-film overlay rising along probe tips with moisture %
  const wetMat = physMat('#38bdf8', {
    transparent: true,
    opacity: 0.38,
    roughness: 0.1,
    clearcoat: 1.0,
    depthWrite: false,
  })
  const wetEnd = TIP + 0.4
  const wetLength = 32
  const wetOverlay = new THREE.Mesh(new THREE.BoxGeometry(wetLength, HALF * 2 + 0.4, T + 0.9), wetMat)
  group.add(wetOverlay)

  addSilkscreen(group, 23, 22, T, pen => {
    const trace = '#23292e'
    pen.line([[-19.6, -1.2], [-18.8, -2.5], [-13.8, -2.5], [-11, -5]], 0.22, trace)
    pen.line([[-14.4, -1], [-12.4, -1], [-11.8, -0.2], [-11.8, 3.8], [-10.8, 5.2]], 0.22, trace)
    pen.line([[-23, 2.3], [-19.4, 2.3]], 0.22, trace)
    pen.text('Soil01', -30.6, 9.5, 1.5, { align: 'left' })
    pen.text('moisture', -30.6, 7.2, 1.45, { align: 'left' })
    pen.text('VCC', -22.3, 2.9, 0.95, { turn: 90 })
    pen.text('GND', -22.3, -2.4, 0.95, { turn: 90 })
    pen.text('Analog Only', -21.3, -7.2, 0.95, { turn: 90 })
    pen.text('Q1', -20.3, 3, 0.85, { turn: 90 })
    pen.disc(-20.5, -1.1, 0.25)
    pen.text('R2', -12.1, 3.4, 0.85, { turn: 90 })
    pen.frame(-14.4, 1, 2.3, 4.4)
    pen.frame(-29.1, -7.6, 2.3, 4.4)
    pen.frame(-23.6, -7.6, 2.3, 4.4)
  }, { x: -20.1 })
  addSilkscreen(group, 23, 22, T, pen => {
    const trace = '#23292e'
    pen.line([[-24.6, 2.2], [-20.5, 5], [-11.5, 5.4]], 0.3, trace)
    pen.line([[-24.6, -1.8], [-20.5, -4.6], [-11.5, -5.4]], 0.3, trace)
    pen.text('Soil01', -17.2, 1.2, 1.5)
    pen.text('PRINCE BOT', -17.2, -1.2, 0.85)
  }, { side: -1, x: -20.1 })

  addJst20Connector(group, -29.2, 0.2, T / 2, Math.PI / 2)
  addSot23(group, -18.1, 1, T / 2)
  addSmdResistor(group, -14.4, 1, T / 2, Math.PI / 2, '100', 1.05)
  addSmdResistor(group, -29.1, -7.6, T / 2, Math.PI / 2, '100', 1.05)
  const pwrLed = addSmdLed(group, -26.4, -7.6, T / 2, Math.PI / 2, '#f5d96b', 1.05)
  addSmdResistor(group, -23.6, -7.6, T / 2, Math.PI / 2, '1001', 1.05)

  for (const sy of [-1.8, 0.2, 2.2]) addSolderBlob(group, -24.5, sy, -T / 2, 0.7, -1)
  addPinAnchor(group, 'JST 2.0', -31.8, 0.2, T / 2 + 2.55, {
    exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.frame = { origin: new THREE.Vector3(0, 0, 2.4725), size: new THREE.Vector3(66.14, 20.14, 7.455) }
  group.userData.updateSim = ({ moisture = 35, powered = false }) => {
    const t = THREE.MathUtils.clamp(moisture / 100, 0, 1)
    wetOverlay.visible = t > 0.04
    wetOverlay.scale.x = Math.max(0.05, t)
    wetOverlay.position.x = wetEnd - (wetLength * t) / 2
    wetMat.opacity = 0.14 + t * 0.34
    pwrLed.userData.lensMat.emissive.set(powered ? '#22c55e' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 2.2 : 0
  }
  group.userData.updateSim({})

  return group
}

// ---------- 3. Mini Submersible Water Pump 3-6V (Clean Connectable Leads + Live Water Stream!) ----------

function buildWaterPump() {
  const group = new THREE.Group()
  const cream = '#e8dfb4'
  const batch = createBatch(group)
  // Profiles are [radius, distance], listed so that faces point out.
  const alongX = (profile, seg = 48) => latheGeometry(profile, seg).rotateY(Math.PI / 2)
  const alongY = (profile, seg = 32) => latheGeometry(profile, seg).rotateX(-Math.PI / 2)

  // Rear cap, sealed around the cable, and the pump head at the other end
  batch.add('gloss', cream, alongX([
    [0, -21.9], [10, -21.9], [10.1, -22.4], [11.1, -22.5], [11.6, -22.1], [11.6, -18.8], [11.1, -18.5], [10.6, -18.5],
  ]))
  batch.add('gloss', '#ddd3a6', alongX([[0, -23], [1.7, -23], [2.1, -22.6], [2.4, -21.8]], 20), 0, -1.2, 0)
  batch.add('gloss', cream, alongX([
    [10.6, 10], [11.3, 10], [11.9, 10.4], [11.9, 18.7], [11.3, 19.4], [4.9, 19.4], [4.5, 19], [4.5, 15.4], [0, 15.4],
  ]))
  batch.add('matte', '#4a4a42', alongX([[4.45, 15.45], [0, 15.5]], 24))
  for (const [y, z] of [[4.2, 8.6], [-8.6, 4.2]]) {
    batch.add('gloss', cream, alongX([[0.85, 19.2], [0.75, 21], [0.5, 21.3], [0, 21.3]], 14), 0, y, z)
  }

  // Outlet pipe
  batch.add('gloss', cream, alongY([
    [5.2, 10.2], [4.4, 11.6], [3.9, 12.8], [3.35, 21.5], [3.1, 22], [2.35, 22], [2.3, 17], [0, 17],
  ]), 14, 0, 0)
  batch.add('matte', '#4a4a42', alongY([[2.3, 17.05], [0, 17.1]], 20), 14, 0, 0)

  // Flat mounting plate along one side
  batch.box('gloss', cream, -4.2, -6.6, 28, 14.6, 10.7, 2, { r: 0.35 })
  batch.box('gloss', '#ddd3a6', -4.2, -5.2, 28, 6, 8, 3)

  // Motor inside the milky housing, whose far wall is drawn as an inward-facing surface
  batch.add('plastic', '#dcd8bd', alongX([[10.9, 10.2], [10.9, -18.6]]))
  batch.add('plastic', '#4f5d66', alongX([[0, -15.6], [8.6, -15.6], [9.2, -15], [9.2, 5.4], [8.6, 6], [0, 6]], 40))
  batch.add('plastic', '#2c3a47', alongX([[9.3, -16.4], [9.4, -16.2], [9.4, -12.6], [9.3, -12.4]], 40))
  batch.add('plastic', '#2c3a47', alongX([[0, -16.4], [9.3, -16.4]], 40))
  batch.add('metal', '#c9ced0', alongX([[3, 5.9], [3, 7.4], [0.9, 7.5], [0.9, 10], [0, 10]], 24))

  // Cable: black sheath that splits into a red and a black lead with bare ends
  const tube = (points, radius, tint) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)))
    batch.add('plastic', tint, new THREE.TubeGeometry(curve, 24, radius, 12))
  }
  tube([[-22.4, -1.2], [-24.4, -1.3], [-27, -1.7], [-29.4, -1.3]], 1.15, '#1b1e22')
  batch.add('plastic', '#1b1e22', alongX([[0, -29.42], [1.15, -29.4]], 14), 0, -1.3, 0)
  tube([[-28.6, -1.1], [-31, 0.6], [-33.2, 2.2], [-35.4, 2.4]], 0.62, '#d3222b')
  tube([[-28.6, -1.6], [-31, -3], [-33.2, -4.6], [-35.4, -4.8]], 0.62, '#1b1e22')
  for (const y of [2.4, -4.8]) {
    batch.add('metal', '#d4955e', new THREE.CylinderGeometry(0.34, 0.34, 3, 10).rotateZ(Math.PI / 2), -36.5, y, 0)
  }
  batch.flush()

  const housing = new THREE.Mesh(
    alongX([[11.1, -18.6], [11.1, 10.2]]),
    physMat('#e3e3cf', {
      roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25, transparent: true, opacity: 0.74, depthWrite: false,
    }),
  )
  housing.castShadow = true
  group.add(housing)

  // Impeller, seen through the intake in the pump head
  const impeller = new THREE.Group()
  const blades = createBatch(impeller)
  blades.add('plastic', '#f0efe8', alongX([[1.5, 15.6], [1.5, 17.6], [1, 18.1], [0, 18.1]], 18))
  for (let i = 0; i < 6; i++) {
    blades.add('plastic', '#f0efe8', new THREE.BoxGeometry(1.7, 3.1, 0.5).translate(16.5, 2.6, 0).rotateX(i * Math.PI / 3))
  }
  blades.flush()
  group.add(impeller)

  addPinAnchor(group, '+', -37.2, 2.4, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })
  addPinAnchor(group, '-', -37.2, -4.8, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })
  addPinAnchor(group, '__nozzle', 14.0, 22.0, 0, { exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })

  // Live animated water jet shooting out of top nozzle when pump is ON!
  const waterGroup = new THREE.Group()
  waterGroup.position.set(14.0, 22.0, 0)
  waterGroup.visible = false
  const waterMat = physMat('#38bdf8', {
    transparent: true,
    opacity: 0.78,
    roughness: 0.08,
    clearcoat: 1.0,
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.45,
  })
  const jetArc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1.5, 7.5, 0),
    new THREE.Vector3(7.2, 11.2, 0),
    new THREE.Vector3(13.5, 6.2, 0),
  ])
  const jetMesh = new THREE.Mesh(new THREE.TubeGeometry(jetArc, 24, 1.65, 12, false), waterMat)
  waterGroup.add(jetMesh)

  const droplets = []
  for (let i = 0; i < 6; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 10), waterMat)
    waterGroup.add(drop)
    droplets.push(drop)
  }
  group.add(waterGroup)

  group.userData.frame = {
    origin: new THREE.Vector3(-4.73704, 11.26518, 0.3), size: new THREE.Vector3(66.526, 47.13, 25.2),
  }
  group.userData.updateSim = ({ active = false, pouringToPot = false, phase = 0 }) => {
    waterGroup.visible = active && !pouringToPot
    if (active) {
      impeller.rotation.x = phase * 10
      if (!pouringToPot) {
        const pulse = 0.92 + Math.sin(phase * 14) * 0.1
        jetMesh.scale.set(1, pulse, 1)
        droplets.forEach((drop, i) => {
          const u = (phase * 1.4 + i / droplets.length) % 1
          const p = jetArc.getPoint(u)
          drop.position.set(p.x, p.y + Math.sin(u * Math.PI) * 1.1, Math.sin(i * 2.1 + phase * 8) * 1.2)
          const s = 0.55 + Math.sin(u * Math.PI) * 0.65
          drop.scale.setScalar(s)
        })
      }
    }
  }

  return group
}

// ---------- 4. DHT11 Module (Interactive Power LED & Thermal Glow) ----------

function buildDht11() {
  const group = new THREE.Group()
  const W = 22
  const H = 42
  const T = 1.6

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', [[-7.5, -7], [7.5, -7]], 1.85)

  const legs = [-4.95, -1.8, 1.35, 4.5]
  addSilkscreen(group, W, H, T, pen => {
    const thin = { turn: 90, align: 'left', weight: 'normal' }
    pen.text('DHT', -9.7, -17.8, 1.7, thin)
    pen.text('Sensor', -7.3, -17.8, 1.6, thin)
    pen.text('Temp', 6.1, -17, 0.85, { ...thin, align: 'center', weight: '600' })
    pen.text('Humidity', 7.5, -17, 0.85, { ...thin, align: 'center', weight: '600' })
    pen.text('Sensor', 8.9, -17, 0.85, { ...thin, align: 'center', weight: '600' })
    pen.text('VCC', -3.1, -10, 0.75)
    pen.text('S', -0.5, -10, 0.75)
    pen.text('GND', 2.1, -10, 0.75)

    pen.frame(-0.2, -1.95, 4.4, 2.4)
    pen.frame(-0.2, -7.95, 4.4, 2.4)
    pen.text('R1', 3.3, -2.1, 0.85)
    pen.text('D1', 3.3, -5, 0.85)
    pen.text('R2', 3.3, -8.1, 0.85)

    // Thermometer: solid bulb, half filled tube and its scale
    pen.disc(8.8, 11.9, 1.2)
    pen.line([[8.8, 12], [8.8, 16.6]], 1.5)
    pen.line([[8.8, 14.6], [8.8, 16.6]], 0.75, '#14171c')
    for (let i = 0; i < 8; i++) pen.line([[9.95, 13.4 + i * 0.5], [10.5, 13.4 + i * 0.5]], 0.16)
  })

  addSilkscreen(group, W, H, T, pen => {
    const trace = '#23292e'
    pen.line([[-2.5, -11.4], [-5, -8.8], [-5, 0.8]], 0.4, trace)
    pen.line([[-0.5, -11.4], [-0.5, -1.4], [-1.8, 0.8]], 0.4, trace)
    pen.line([[1.5, -11.4], [4.5, -8.4], [4.5, 0.8]], 0.4, trace)
    pen.text('DHT11', 0, 7.4, 1.8)
    pen.text('PRINCE BOT', 0, 4.6, 0.95)
    pen.text('VCC', -2.9, -13.4, 0.8)
    pen.text('S', -0.5, -13.4, 0.8)
    pen.text('GND', 1.9, -13.4, 0.8)
  }, { side: -1 })

  addJst20Connector(group, -0.5, -16.2, T / 2, Math.PI)
  addSmdResistor(group, -0.2, -1.95, T / 2, 0, '102', 1.05)
  const pwrLed = addSmdLed(group, -0.2, -4.9, T / 2, 0, '#eef5e0', 1.05)
  addSmdResistor(group, -0.2, -7.95, T / 2, 0, '102', 1.05)

  // Sensor case: 3 x 5 windows, with slots cut through both sides and the top end.
  const batch = createBatch(group, (x, y, z) => new THREE.Vector3(x, y, z + T / 2))
  const blue = '#1187e2'
  const cx = -0.3
  const foot = 2
  const half = 7.3
  const length = 18.7
  const rows = [2.7, 5.7, 8.7, 11.7, 14.7]
  const columns = [-2.85, 0, 2.85]
  const slots = [rows[0], rows[2], rows[3]]

  const sideSlot = (v, side) => {
    const points = [[half, -0.85]]
    for (let i = 0; i <= 8; i++) {
      const angle = Math.PI * (1.5 - i / 8)
      points.push([5.6 + 0.85 * Math.cos(angle), 0.85 * Math.sin(angle)])
    }
    points.push([half, 0.85])
    return points.map(([x, y]) => [side * x, v + side * y])
  }
  const outline = [[-half, 0], [half, 0]]
  for (const v of slots) outline.push(...sideSlot(v, 1))
  outline.push([half, length])
  for (const x of [...columns].reverse()) {
    outline.push([x + 0.8, length], [x + 0.8, 16.8], [x - 0.8, 16.8], [x - 0.8, length])
  }
  outline.push([-half, length])
  for (const v of [...slots].reverse()) outline.push(...sideSlot(v, -1))

  const windows = rows.flatMap(v => columns.map(x => new THREE.Path([
    [x - 0.72, v - 0.72], [x - 0.72, v + 0.72], [x + 0.72, v + 0.72], [x + 0.72, v - 0.72],
  ].map(([px, py]) => new THREE.Vector2(px, py)))))
  const bevel = 0.2
  batch.add('plastic', blue, new THREE.ExtrudeGeometry(outlineShape(outline, windows), {
    depth: 4.2 - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
  }), cx, foot, 2.4 + bevel)
  batch.box('plastic', blue, cx, foot + length / 2, half * 2, length, 0.2, 2.6)
  // Dark inside of the case below the slots and windows, with the sensing element
  batch.box('matte', '#0c1a24', cx, foot + length / 2, half * 2 - 0.4, length - 0.4, 2.8, 0.04)
  batch.box('matte', '#0c1a24', cx, foot + 8.7, 7.8, 14, 2.84, 2.5)
  batch.box('matte', '#1d5f46', cx + 1.4, foot + 8.2, 4.6, 8, 5.34, 0.06)
  batch.box('metal', '#c9b27a', cx + 2.9, foot + 8.6, 1, 6.4, 5.4, 0.04)

  const lead = [
    [2.4, 2.95], [1.35, 2.95], [0.85, 2.7], [0.55, 2.1], [0.55, 0],
    [1.05, 0], [1.05, 2], [1.2, 2.3], [1.45, 2.45], [2.4, 2.45],
  ]
  legs.forEach((x, i) => {
    batch.add('metal', '#d9dcdc', extrudeAcross(lead, 0.6), x, 0, 0)
    if (i === 0) batch.box('metal', '#d3d7d8', x, 0.8, 1.9, 1.9, 0, 0.08)
    batch.lathe('metal', '#d9dcdc', x, 0.8, 0, [[0.95, 0], [0.9, 0.14], [0.55, 0.36], [0.4, 0.7], [0, 0.75]], 14)
    addSolderBlob(group, x, 0.8, -T / 2, 0.75, -1)
  })
  batch.flush()

  for (const sx of [-2.5, -0.5, 1.5]) addSolderBlob(group, sx, -11.4, -T / 2, 0.72, -1)
  addPinAnchor(group, 'JST 2.0', -0.5, -18.8, T / 2 + 2.55, {
    exitDir: [0, -1, 0], rowAxis: [-1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.frame = { origin: new THREE.Vector3(0, 0, 2.966), size: new THREE.Vector3(22.16, 42.16, 8.468) }
  group.userData.updateSim = ({ powered = false }) => {
    pwrLed.userData.lensMat.emissive.set(powered ? '#22c55e' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 2.2 : 0
  }

  return group
}

// ---------- 5. DS18B20 / WT02 Water Temp Module (With Real Waterproof Stainless Probe!) ----------

function buildDs18b20() {
  const group = new THREE.Group()
  const W = 34
  const H = 24
  const T = 1.6
  const holes = [[-2.0, 7.2], [-2.0, -7.2]]

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', holes, 1.75)

  const frontTex = makeCanvasTexture(725, 512, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.fillStyle = '#f2f5f7'
    ctx.font = 'bold 46px Arial, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('WT02', px(-14.2), py(8.0))
    ctx.font = 'bold 30px Arial, sans-serif'
    ctx.fillText('water temp', px(-15.5), py(5.2))
    ctx.fillText('module', px(-15.5), py(2.8))

    ctx.font = 'bold 22px Arial, sans-serif'
    ctx.fillText('Digital Only', px(-15.8), py(-7.8))
    ctx.font = 'bold 32px Arial, sans-serif'
    ctx.fillText('DS18B20', px(-13.8), py(-10.5))

    ctx.save()
    ctx.translate(px(-7.4), py(0.5))
    ctx.rotate(Math.PI / 2)
    ctx.font = 'bold 22px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('VCC', -66, 0)
    ctx.fillText('GND', 68, 0)
    ctx.restore()

    ctx.font = 'bold 20px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('R1', px(-4.8), py(-4.2))
    ctx.fillText('D1', px(-2.0), py(-4.2))
    ctx.fillText('R2', px(0.8), py(-4.2))

    ctx.save()
    ctx.translate(px(15.2), py(0))
    ctx.rotate(-Math.PI / 2)
    ctx.font = 'bold 28px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('GND', -140, 0)
    ctx.fillText('VCC', 0, 0)
    ctx.fillText('Signal', 138, 0)
    ctx.restore()
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  const backTex = makeCanvasTexture(725, 512, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.strokeStyle = 'rgba(72,82,95,0.65)'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(cw * 0.3, ch * 0.42)
    ctx.lineTo(cw * 0.72, ch * 0.25)
    ctx.moveTo(cw * 0.3, ch * 0.5)
    ctx.lineTo(cw * 0.72, ch * 0.5)
    ctx.moveTo(cw * 0.3, ch * 0.58)
    ctx.lineTo(cw * 0.72, ch * 0.75)
    ctx.stroke()

    ctx.fillStyle = '#dde5ee'
    ctx.font = 'bold 38px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('WT02 · DS18B20', cw * 0.48, ch * 0.48)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('PRINCE BOT', cw * 0.48, ch * 0.57)
  })
  addPlane(group, W, H, 0, 0, -T / 2 - 0.04, new THREE.MeshBasicMaterial({ map: backTex, transparent: true }), Math.PI)

  addJst20Connector(group, -13.2, -0.5, T / 2, Math.PI / 2)
  addSmdResistor(group, -4.8, -0.5, T / 2, Math.PI / 2, '102', 1.15)
  const pwrLed = addSmdLed(group, -2.0, -0.5, T / 2, Math.PI / 2, '#f2f5dc', 1.15)
  addSmdResistor(group, 0.8, -0.5, T / 2, Math.PI / 2, '472', 1.15)

  const term = new THREE.Group()
  term.position.set(8.6, 0, T / 2)
  const greenMat = stdMat('#2ea84e', 0.4, 0.04)
  const darkGreen = stdMat('#1f7535', 0.55, 0.04)
  const screwMat = bareMetal('#ced5dc')
  const slotMat = stdMat('#3c444c', 0.7, 0.4)

  addBox(term, 9.4, 19.8, 9.6, 0, 0, 4.8, greenMat, 0.35)
  addBox(term, 1.4, 19.8, 8.2, -4.7, 0, 4.1, darkGreen, 0.2)
  addBox(term, 2.2, 1.2, 4.0, 1.0, 10.2, 4.8, greenMat, 0.15)

  for (const sy of [6.0, 0, -6.0]) {
    addCyl(term, 2.65, 2.65, 0.7, 0, sy, 9.5, darkGreen, 'z', 22)
    addCyl(term, 2.2, 2.2, 0.85, 0, sy, 9.45, screwMat, 'z', 20)
    addBox(term, 2.8, 0.55, 0.35, 0, sy, 9.9, slotMat, 0.04)
    addBox(term, 0.55, 2.8, 0.35, 0, sy, 9.9, slotMat, 0.04)
    addBox(term, 0.6, 3.4, 3.4, 4.65, sy, 3.4, stdMat('#1a221d', 0.85), 0.05)
  }
  group.add(term)

  // 3 colored wires converging into waterproof heat-shrink sleeve + real stainless DS18B20 probe!
  const wireDefs = [
    {
      color: '#f5c518',
      pts: [
        new THREE.Vector3(13.0, 6.0, T / 2 + 3.4),
        new THREE.Vector3(19.0, 4.0, T / 2 + 3.0),
        new THREE.Vector3(24.0, 0.6, T / 2 + 2.6),
      ],
    },
    {
      color: '#dc2626',
      pts: [
        new THREE.Vector3(13.0, 0.0, T / 2 + 3.4),
        new THREE.Vector3(19.0, 0.0, T / 2 + 3.0),
        new THREE.Vector3(24.0, 0.0, T / 2 + 2.6),
      ],
    },
    {
      color: '#1b1f25',
      pts: [
        new THREE.Vector3(13.0, -6.0, T / 2 + 3.4),
        new THREE.Vector3(19.0, -4.0, T / 2 + 3.0),
        new THREE.Vector3(24.0, -0.6, T / 2 + 2.6),
      ],
    },
  ]
  for (const w of wireDefs) {
    const curve = new THREE.CatmullRomCurve3(w.pts)
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.72, 10, false), stdMat(w.color, 0.36, 0.04))
    mesh.castShadow = true
    group.add(mesh)
  }

  // Black waterproof heat-shrink & stainless-steel DS18B20 probe cylinder
  addCyl(group, 1.9, 1.6, 6.5, 26.8, 0, T / 2 + 2.6, stdMat('#16191f', 0.55), 'x', 20)
  addCyl(group, 2.35, 2.35, 16.5, 38.0, 0, T / 2 + 2.6, bareMetal('#d4dce3'), 'x', 28)
  // Rounded stainless tip
  const tip = new THREE.Mesh(new THREE.SphereGeometry(2.35, 20, 12), bareMetal('#d4dce3'))
  tip.position.set(46.2, 0, T / 2 + 2.6)
  group.add(tip)

  // Live thermal glow collar on the stainless probe tip reflecting water temp °C
  const thermalMat = stdMat('#38bdf8', 0.25, 0.2, {
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.85,
  })
  const thermalRing = addCyl(group, 2.52, 2.52, 2.6, 43.2, 0, T / 2 + 2.6, thermalMat, 'x', 24)

  for (const sy of [-2.5, -0.5, 1.5]) addSolderBlob(group, -8.4, sy, -T / 2, 0.72, -1)
  for (const sy of [6.0, 0, -6.0]) addSolderBlob(group, 8.6, sy, -T / 2, 1.05, -1)
  addPinAnchor(group, 'JST 2.0', -15.8, -0.5, T / 2 + 2.55, {
    exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.updateSim = ({ waterTemp = 26, powered = false }) => {
    const t = THREE.MathUtils.clamp((waterTemp - 5) / 85, 0, 1)
    const color = new THREE.Color().setHSL(0.58 - t * 0.56, 0.9, 0.55)
    thermalMat.color.copy(color)
    thermalMat.emissive.copy(color)
    thermalRing.visible = true
    pwrLed.userData.lensMat.emissive.set(powered ? '#22c55e' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 2.2 : 0
  }

  return group
}

// ---------- 6. IR Infrared Sensor (MH-Sensor-Series — Front & Back, Interactive Trimpot + LEDs!) ----------

function buildIrSensor() {
  const group = new THREE.Group()
  const W = 32
  const H = 14.5
  const T = 1.6
  const holes = [[9.4, 0]]

  addChamferedPcb(group, W, H, T, 0.25, '#0b4e8c', holes, 1.55)

  const frontTex = makeCanvasTexture(768, 348, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.strokeStyle = '#f2f6fa'
    ctx.fillStyle = '#f2f6fa'
    ctx.lineWidth = 4

    ctx.strokeRect(px(-14.6), py(2.8), 2.5 * sx, 2.5 * sy)
    ctx.strokeRect(px(-14.6), py(-0.3), 2.5 * sx, 2.5 * sy)
    ctx.font = 'bold 34px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('+', px(-13.4), py(3.5))
    ctx.fillText('-', px(-13.4), py(-5.2))

    ctx.strokeRect(px(-3.6), py(6.9), 7.6 * sx, 7.6 * sy)

    ctx.strokeRect(px(6.8), py(4.8), 4.6 * sx, 2.2 * sy)
    ctx.strokeRect(px(6.8), py(-2.6), 4.6 * sx, 2.2 * sy)
    ctx.font = 'bold 26px Arial, sans-serif'
    ctx.fillText('PWR-LED', px(9.2), py(5.4))
    ctx.fillText('DO-LED', px(9.2), py(-6.6))

    ctx.save()
    ctx.translate(px(12.2), py(0))
    ctx.rotate(Math.PI / 2)
    ctx.font = 'bold 24px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('VCC GND DO AO', 0, 0)
    ctx.restore()
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  const backTex = makeCanvasTexture(768, 348, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.strokeStyle = '#1b6cb8'
    ctx.lineWidth = 9
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.beginPath()
    ctx.moveTo(px(-14.2), py(3.8))
    ctx.lineTo(px(-11.0), py(3.8))
    ctx.lineTo(px(-8.0), py(5.8))
    ctx.lineTo(px(5.0), py(5.8))
    ctx.lineTo(px(11.5), py(2.0))
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(px(-14.2), py(1.3))
    ctx.lineTo(px(-12.2), py(1.3))
    ctx.lineTo(px(-12.2), py(-3.4))
    ctx.lineTo(px(-3.2), py(-3.4))
    ctx.lineTo(px(-0.2), py(-0.2))
    ctx.lineTo(px(4.2), py(-4.2))
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(px(-14.2), py(-1.3))
    ctx.lineTo(px(-10.8), py(-1.3))
    ctx.lineTo(px(-7.4), py(-5.2))
    ctx.lineTo(px(1.5), py(-5.2))
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(px(-14.2), py(-3.8))
    ctx.lineTo(px(-8.5), py(-3.8))
    ctx.lineTo(px(-5.5), py(-1.0))
    ctx.lineTo(px(11.5), py(-1.4))
    ctx.stroke()

    ctx.fillStyle = '#f2f6fa'
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('MH-Sensor-Series', px(0.5), py(0.8))

    ctx.save()
    ctx.translate(px(-11.6), py(0))
    ctx.rotate(Math.PI / 2)
    ctx.font = 'bold 23px monospace'
    ctx.fillText('VCC GND DO AO', 0, 0)
    ctx.restore()

    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(px(-9.4), py(0), 1.65 * sx, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  })
  addPlane(group, W, H, 0, 0, -T / 2 - 0.04, new THREE.MeshBasicMaterial({ map: backTex, transparent: true }), Math.PI)

  // Black glossy IR photodiode LED
  const irLed = new THREE.Group()
  irLed.position.set(-16.0, 0, T / 2 + 2.2)
  const blackLens = physMat('#0d1014', {
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  })
  const leadMat = bareMetal('#d4dade')

  addCyl(irLed, 2.85, 2.85, 1.0, -1.8, 0, 0, blackLens, 'x', 28)
  addCyl(irLed, 2.5, 2.5, 5.4, -4.8, 0, 0, blackLens, 'x', 28)
  const domeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    blackLens,
  )
  domeMesh.rotation.z = Math.PI / 2
  domeMesh.position.set(-7.5, 0, 0)
  domeMesh.castShadow = true
  irLed.add(domeMesh)

  // Detection wave rings in front of IR dome when object/flame detected!
  const waveMat = new THREE.MeshBasicMaterial({
    color: '#fb7185',
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const irWave = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.0, 24), waveMat)
  irWave.rotation.y = Math.PI / 2
  irWave.position.set(-11.2, 0, 0)
  irWave.visible = false
  irLed.add(irWave)

  for (const ly of [1.4, -1.4]) {
    addBox(irLed, 3.6, 0.5, 0.5, 0.8, ly, 0, leadMat, 0.04)
    addBox(irLed, 0.5, 0.5, 2.4, 2.55, ly, -1.1, leadMat, 0.04)
    addSolderBlob(group, -13.4, ly, T / 2, 0.72, 1)
  }
  group.add(irLed)

  for (const vy of [5.4, -5.4]) {
    addCyl(group, 1.05, 1.05, 0.14, -13.4, vy, T / 2 + 0.05, leadMat, 'z', 14)
    addSolderBlob(group, -13.4, vy, -T / 2, 0.85, -1)
  }

  for (let i = 0; i < 4; i++) {
    addSmdResistor(group, -7.8, 4.3 - i * 2.85, T / 2, 0, '102', 0.95)
  }

  // Blue 3362 Trimpot with rotatable rotor dial!
  const pot = new THREE.Group()
  pot.position.set(0.2, 3.0, T / 2)
  addBox(pot, 7.0, 7.0, 4.6, 0, 0, 2.3, stdMat('#197ad4', 0.36, 0.04), 0.25)

  const potTex = makeCanvasTexture(256, 256, (ctx, cw, ch) => {
    ctx.fillStyle = '#197ad4'
    ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#0e4c8a'
    ctx.font = 'bold 34px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('3362', cw / 2, 42)
    ctx.strokeStyle = '#6db6f5'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(cw / 2, ch * 0.57, 68, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#dbe5ef'
    ctx.beginPath()
    ctx.arc(cw / 2, ch * 0.57, 50, 0, Math.PI * 2)
    ctx.fill()
  })
  addPlane(pot, 6.6, 6.6, 0, 0, 4.64, new THREE.MeshStandardMaterial({ map: potTex, roughness: 0.35 }))

  const rotor = new THREE.Group()
  rotor.position.set(0, -0.45, 4.68)
  addBox(rotor, 2.4, 0.58, 0.2, 0, 0, 0, stdMat('#272e36', 0.7), 0.04)
  addBox(rotor, 0.58, 2.4, 0.2, 0, 0, 0, stdMat('#272e36', 0.7), 0.04)
  pot.add(rotor)
  group.add(pot)

  addSoic8(group, 0.2, -3.9, T / 2, 0, 'LM393')
  addSmdResistor(group, 5.2, 3.2, T / 2, Math.PI / 2, '102', 0.9)
  addSmdResistor(group, 5.2, -3.4, T / 2, Math.PI / 2, '102', 0.9)

  const pwrLed = addSmdLed(group, 9.1, 3.7, T / 2, 0, '#f7e07e', 0.95)
  const doLed = addSmdLed(group, 9.1, -3.7, T / 2, 0, '#9bf5a8', 0.95)

  const hdr = new THREE.Group()
  hdr.position.set(14.7, 0, T / 2)
  addBox(hdr, 2.6, 10.4, 2.6, 0, 0, 1.3, stdMat('#1b1f25', 0.5, 0.05), 0.14)
  for (let i = 0; i < 4; i++) {
    const py = 3.81 - i * 2.54
    addBox(hdr, 9.2, 0.64, 0.64, 5.6, py, 1.3, leadMat, 0.04)
    addBox(hdr, 0.64, 0.64, 1.6, -0.2, py, 0.6, leadMat, 0.04)
    addSolderBlob(group, 14.5, py, -T / 2, 0.85, -1)
  }
  group.add(hdr)

  addSolderBlob(group, -1.8, 3.0, -T / 2, 0.78, -1)
  addSolderBlob(group, 2.2, 3.0, -T / 2, 0.78, -1)
  addSolderBlob(group, 0.2, 0.6, -T / 2, 0.78, -1)
  addSolderBlob(group, -13.4, 1.4, -T / 2, 0.82, -1)
  addSolderBlob(group, -13.4, -1.4, -T / 2, 0.82, -1)
  const irPinNames = ['VCC', 'GND', 'DO', 'AO']
  irPinNames.forEach((pinName, i) => {
    addPinAnchor(group, pinName, 24.4, 3.81 - i * 2.54, T / 2 + 1.3, {
      exitDir: [1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0,
    })
  })

  group.userData.updateSim = ({ irLevel = 25, threshold = 50, powered = false }) => {
    const detected = irLevel >= threshold
    rotor.rotation.z = ((threshold - 50) / 50) * 2.1
    pwrLed.userData.lensMat.emissive.set(powered ? '#ef4444' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 2.4 : 0
    doLed.userData.lensMat.emissive.set(powered && detected ? '#22c55e' : '#000000')
    doLed.userData.lensMat.emissiveIntensity = powered && detected ? 2.6 : 0
    irWave.visible = detected
    waveMat.opacity = 0.22 + (irLevel / 100) * 0.45
  }

  return group
}

// ---------- 7 & 8. Straight, Usable Cable Previews (For Inspector & R3F) ----------

function addJstPlugEnd(group, x, y, z, rotZ = 0) {
  const plug = new THREE.Group()
  plug.position.set(x, y, z)
  plug.rotation.z = rotZ

  const nylon = stdMat('#f1f1ea', 0.4, 0.02)
  const slotDark = stdMat('#272c33', 0.8)
  const crimpMat = bareMetal('#cfd6dd')

  addBox(plug, 7.2, 8.2, 4.6, 0, 0, 0, nylon, 0.28)
  addBox(plug, 1.1, 7.6, 0.7, -2.9, 0, 2.45, nylon, 0.12)
  addBox(plug, 1.1, 7.6, 0.7, 2.9, 0, 2.45, nylon, 0.12)
  addBox(plug, 8.2, 1.6, 5.2, 0, 3.5, 0, nylon, 0.2)

  for (const px of [-2.0, 0, 2.0]) {
    addBox(plug, 1.15, 0.6, 1.4, px, -4.05, 0, slotDark, 0.05)
    addBox(plug, 0.6, 1.4, 0.6, px, -3.6, 0, crimpMat, 0.05)
    addBox(plug, 1.0, 2.4, 0.45, px, -0.8, 2.25, slotDark, 0.04)
    addBox(plug, 0.75, 1.5, 0.35, px, -0.9, 2.15, crimpMat, 0.04)
  }

  group.add(plug)
  return plug
}

// Straight, ready-to-plug 3-wire JST 2.0 cable (NOT coiled!)
function buildJstCable() {
  const group = new THREE.Group()
  const colors = ['#dc2626', '#f2f4f7', '#1a1e24'] // Red (VCC), White (S), Black (GND)
  const offsets = [2.0, 0, -2.0]

  for (let i = 0; i < 3; i++) {
    const off = offsets[i]
    const pts = [
      new THREE.Vector3(-25, off, 0),
      new THREE.Vector3(-12, off + 2.4, 1.0),
      new THREE.Vector3(0, off + 3.2, 1.4),
      new THREE.Vector3(12, off + 2.4, 1.0),
      new THREE.Vector3(25, off, 0),
    ]
    const curve = new THREE.CatmullRomCurve3(pts)
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.78, 10, false), stdMat(colors[i], 0.36, 0.04))
    tube.castShadow = true
    group.add(tube)
  }

  addJstPlugEnd(group, -28.6, 0, 0, -Math.PI / 2)
  addJstPlugEnd(group, 28.6, 0, 0, Math.PI / 2)
  return group
}

// Straight, ready-to-plug USB-A to USB Type-C cable (NOT coiled!)
function buildUsbCCable() {
  const group = new THREE.Group()
  const jacketMat = stdMat('#1a1d23', 0.34, 0.08)
  const bootMat = stdMat('#1f232a', 0.42, 0.06)
  const steelMat = bareMetal('#d2d8df')
  const cavityMat = stdMat('#111419', 0.85, 0.05)
  const goldMat = bareMetal('#d9b252')

  // Smooth open arch connecting USB-A (left) to USB-C (right)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-22, 0, 0),
    new THREE.Vector3(-10, 4.5, 1.5),
    new THREE.Vector3(0, 5.5, 2.0),
    new THREE.Vector3(10, 4.5, 1.5),
    new THREE.Vector3(22, 0, 0),
  ])
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 1.65, 14, false), jacketMat)
  cable.castShadow = true
  group.add(cable)

  // Left: USB-A Male Plug facing outward (-X)
  const usbA = new THREE.Group()
  usbA.position.set(-28.5, 0, 0)
  usbA.rotation.z = Math.PI / 2
  addCyl(usbA, 2.2, 1.8, 4.2, 0, -8.4, 0, bootMat, 'y', 14)
  addBox(usbA, 11.2, 12.2, 6.2, 0, -1.2, 0, bootMat, 0.75)
  addBox(usbA, 9.8, 10.6, 3.8, 0, 9.5, 0, steelMat, 0.25)
  for (const side of [-1, 1]) {
    addBox(usbA, 2.2, 2.0, 0.2, -2.2, 10.6, side * 1.88, cavityMat, 0.03)
    addBox(usbA, 2.2, 2.0, 0.2, 2.2, 10.6, side * 1.88, cavityMat, 0.03)
  }
  addBox(usbA, 8.6, 0.5, 2.8, 0, 14.65, 0, cavityMat, 0.05)
  addBox(usbA, 8.0, 1.2, 1.0, 0, 14.2, -0.6, stdMat('#e4e6e9', 0.4), 0.05)
  for (const gx of [-2.6, -0.9, 0.9, 2.6]) {
    addBox(usbA, 0.9, 0.8, 0.25, gx, 14.55, 0.0, goldMat, 0.02)
  }
  group.add(usbA)

  // Right: USB-C Male Plug facing outward (+X)
  const usbC = new THREE.Group()
  usbC.position.set(27.0, 0, 0)
  usbC.rotation.z = -Math.PI / 2
  addCyl(usbC, 1.9, 1.6, 4.0, 0, -6.5, 0, bootMat, 'y', 14)
  addBox(usbC, 6.8, 9.6, 4.6, 0, -0.6, 0, bootMat, 1.2)
  addBox(usbC, 6.6, 6.2, 2.2, 0, 6.8, 0, steelMat, 0.95)
  addBox(usbC, 5.4, 0.5, 1.3, 0, 9.75, 0, cavityMat, 0.35)
  addBox(usbC, 4.6, 0.8, 0.35, 0, 9.55, 0, stdMat('#3c414a', 0.5), 0.05)
  group.add(usbC)

  return group
}

function solid(group, geometry, color, metalness = 0, roughness = 0.65) {
  const material = new THREE.MeshStandardMaterial({ color, metalness, roughness })
  group.add(new THREE.Mesh(geometry, material))
  return material
}

function join(pieces) {
  const geometry = mergeGeometries(pieces)
  for (const piece of pieces) piece.dispose()
  return geometry
}

// Lamp axis runs parallel to the bench. Local X=65 is the lens face.
function buildLightSource() {
  const group = new THREE.Group()
  const profile = points => new THREE.LatheGeometry(
    points.map(([x, r]) => new THREE.Vector2(r, x)), 64
  ).rotateZ(-Math.PI / 2).translate(0, 0, 27)
  const ring = (x, radius, depth) => new THREE.TorusGeometry(radius, depth, 8, 48)
    .rotateY(Math.PI / 2).translate(x, 0, 27)
  const band = (x, radius, len) => profile([
    [x, radius - 2], [x, radius], [x + len, radius], [x + len, radius - 2],
  ])
  solid(group, profile([
    [-65,0],[-65,15],[-63,18],[-57,18],[-54,16],[14,16],[18,19],
    [27,19],[37,25],[42,26],[58,26],[63,27],[65,25],[65,21],[62,20],
  ]), '#334860', 0.52, 0.37)
  const grip = [band(-53,17,54), band(34,25,4)]
  for (let i = 0; i < 12; i++) grip.push(ring(-51 + i * 4.4,17,1.2))
  for (let i = 0; i < 4; i++) grip.push(ring(41 + i * 4,26,1))
  solid(group, join(grip), '#162436', 0.14)
  solid(group, join([band(-61,18.4,4), band(1,17.6,6), band(56,26.6,5)]), '#ed8722', 0.25)
  solid(group, profile([[61,5],[48,6],[50,11],[54,16],[62,20],[65,21],[65,22]]), '#cedde2', 0.62, 0.22)
  solid(group, new THREE.CylinderGeometry(8,9,4,32).rotateX(Math.PI/2).translate(16,0,45), '#152335')
  solid(group, new THREE.CylinderGeometry(6.5,7,2,32).rotateX(Math.PI/2).translate(16,0,48), '#ff952d')
  solid(group, new THREE.TorusGeometry(3.3,0.65,6,32,5.1).rotateZ(0.59).translate(16,0,49.1), '#34251a')
  solid(group, new THREE.BoxGeometry(4,1.22,0.7).translate(18.8,0,49.3), '#34251a')
  const lens = solid(group, profile([[62,21],[63,14],[64,0]]), '#758991', 0.15, 0.18)
  lens.emissive.set('#ffe59d')

  // Fade to the beam edge in view space so orbiting does not reveal a flat plane.
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(43,21,130,64,1,true).rotateZ(-Math.PI/2).translate(130,0,27),
    new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      uniforms: { intensity:{ value:1 } },
      vertexShader: `
        varying float distanceRatio;
        varying float facing;
        void main() {
          distanceRatio = uv.y;
          facing = abs((normalMatrix * normal).z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying float distanceRatio;
        varying float facing;
        uniform float intensity;
        void main() {
          float fade = pow(1.0 - clamp(distanceRatio, 0.0, 1.0), 1.6);
          float core = 0.16 + 0.68 * smoothstep(0.0, 1.0, facing);
          gl_FragColor = vec4(1.0, 0.83, 0.43, intensity * fade * core);
        }
      `,
    })
  )
  beam.raycast = () => {}
  group.add(beam)
  function setSimState({light = 100}) {
    const brightness = THREE.MathUtils.clamp(light / 100, 0, 1)
    beam.visible = brightness > 0
    beam.material.uniforms.intensity.value = brightness
    lens.emissiveIntensity = 2.2 * brightness
  }
  setSimState({})
  group.userData.updateSim = setSimState
  return group
}

function buildClimateChamber() {
  const group = new THREE.Group()
  const metalDark = stdMat('#3f4b55', .38, .72)
  const metalEdge = stdMat('#71808a', .28, .82)
  const glass = stdMat('#b9ecf1', .08, .12, {
    transparent: true, opacity: .28, depthWrite: false,
  })

  // Frame hardware and ventilation slots on the face visible from above.
  for (const x of [-54,54]) {
    for (const y of [-45,36]) {
      addCyl(group, 2.3, 2.3, 1.2, x, y, 38.5, metalEdge, 'z', 16)
      addBox(group, 2.8, .6, .4, x, y, 39.2, metalDark)
    }
  }
  for (let i = 0; i < 5; i++) {
    addBox(group, 8, 1.2, 1, -47, -52 - i*2.7, 41, stdMat('#152435'), .4)
  }
  // Heavy rounded base and visible side vents.
  addBox(group, 112, 16, 82, 0, -58, 0, metalDark, 5)
  addBox(group, 104, 4, 74, 0, -48.5, 0, metalEdge, 2)
  for (let i = -3; i <= 3; i++) {
    addBox(group, 4, 1.2, 18, 58, -58, i * 7, stdMat('#1e2932'), 1)
  }
  addBox(group, 112, 4, 82, 0, -66, 0, stdMat('#252f37'), 3)

  // Digital readout panel on the front of the base.
  const displayTexture = makeCanvasTexture(320, 88, (ctx, w, h) => {
    ctx.fillStyle = '#082b31'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#57dfbd'
    ctx.lineWidth = 4
    ctx.strokeRect(3, 3, w - 6, h - 6)
  })
  const displayMat = new THREE.MeshBasicMaterial({ map: displayTexture })
  addPlane(group, 76, 20, 0, -58, 42, displayMat)

  // Transparent chamber and thin frame.
  addBox(group, 104, 82, 72, 0, -5, 0, glass, 3)
  const frame = stdMat('#93abb2', .22, .58)
  addBox(group, 108, 3, 76, 0, 36, 0, frame, 1)
  addBox(group, 108, 5, 76, 0, -46, 0, frame, 2)
  addBox(group, 5, 82, 76, -54, -4, 0, frame, 2)
  addBox(group, 5, 82, 76, 54, -4, 0, frame, 2)

  // Atmosphere tint shown inside the chamber.
  const atmosphere = addBox(
    group, 98, 76, 66, 0, -5, 1,
    stdMat('#78bfe6', .18, .05, { transparent:true, opacity:.10, depthWrite:false }),
    3,
  )

  // Sensor dock is a flat, clearly visible landing slot at the back center.
  addBox(group, 38, 7, 24, 18, -38, 25, stdMat('#6f7f86', .38, .55), 3)
  addBox(group, 30, 3, 18, 18, -33, 25, stdMat('#263840'), 2)
  addBox(group, 24, 4, 3, 18, -28, 34, stdMat('#57dfbd', .25, .35), 1)

  // Thermometer with a tube, scale lines, round bulb and moving red mercury.
  addBox(group, 11, 48, 7, -24, -8, 34, stdMat('#dcebed', .12, .05, { transparent:true, opacity:.82 }), 3)
  addBox(group, 5, 42, 3, -24, -6, 38, stdMat('#f0f7f7', .08, .05), 2)
  const mercury = addCyl(
    group, 2.2, 2.2, 18, -24, -20, 39.5,
    stdMat('#de4a45', .18, .05, { emissive:'#c72f2a', emissiveIntensity:.28 }),
    'y', 12,
  )
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(7, 18, 12),
    stdMat('#d94a45', .18, .05, { emissive:'#b52f2b', emissiveIntensity:.35 }),
  )
  bulb.position.set(-24, -35, 39)
  group.add(bulb)
  for (let i = 0; i <= 5; i++) {
    const y = -27 + i * 9
    addBox(group, i % 2 === 0 ? 8 : 5, 1.2, 2, -18, y, 39.5, metalEdge, .2)
  }

  // Gentle water droplets on the front glass at high humidity.
  const droplets = []
  for (const [x, y, scale] of [
    [-43,-28,.8],[-36,8,1],[42,16,.7],[35,-18,1],[28,29,.55],
    [-46,25,.65],[8,25,.7],[-10,-20,.55],[46,-5,.8],
  ]) {
    const drop = new THREE.Mesh(
      new THREE.SphereGeometry(1.7 * scale, 10, 8),
      stdMat('#d8f6ff', .05, .05, { transparent:true, opacity:.72 }),
    )
    drop.scale.y = 1.5
    drop.position.set(x, y, 38)
    drop.visible = false
    group.add(drop)
    droplets.push(drop)
  }

  const status = addCyl(
    group, 4, 4, 2, 43, -54, 42,
    stdMat('#57dfbd', .2, .1, { emissive:'#57dfbd', emissiveIntensity:.7 }),
    'z', 16,
  )

  let previousTemp, previousHumidity
  group.userData.updateSim = ({ temp = 26, humid = 60 } = {}) => {
    if (temp === previousTemp && humid === previousHumidity) return
    previousTemp = temp
    previousHumidity = humid
    const ratio = Math.max(0, Math.min(1, temp / 50))
    const mercuryLength = 8 + ratio * 40
    mercury.scale.y = mercuryLength / 18
    mercury.position.y = -38 + mercuryLength / 2
    mercury.material.color.set(temp >= 35 ? '#ff6659' : temp <= 15 ? '#64aef1' : '#de4a45')
    mercury.material.emissive.copy(mercury.material.color)

    const warm = temp >= 35
    const cold = temp <= 15
    atmosphere.material.color.set(warm ? '#f6a45e' : cold ? '#74b9ef' : '#8ecfc4')
    atmosphere.material.opacity = warm ? .28 : cold ? .24 : .12

    status.material.color.set(warm ? '#ff7968' : cold ? '#64aef1' : humid >= 75 ? '#73c9f3' : '#57dfbd')
    status.material.emissive.copy(status.material.color)
    status.material.emissiveIntensity = .9

    const icon = warm ? '☀️ ร้อน' : cold ? '❄️ เย็น' : humid >= 75 ? '💧 ชื้น' : '● ปกติ'
    const ctx = displayTexture.image.getContext('2d')
    ctx.fillStyle = warm ? '#3a241d' : cold ? '#102f49' : '#082b31'
    ctx.fillRect(0, 0, 320, 88)
    ctx.strokeStyle = warm ? '#ff9a72' : cold ? '#78c8ff' : '#57dfbd'
    ctx.lineWidth = 4
    ctx.strokeRect(3, 3, 314, 82)
    ctx.fillStyle = '#f1fbf7'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 30px system-ui, "Noto Sans Thai", sans-serif'
    ctx.fillText(`${Math.round(temp)}°C | ${Math.round(humid)}%`, 160, 38)
    ctx.font = 'bold 18px system-ui, "Noto Sans Thai", sans-serif'
    ctx.fillStyle = warm ? '#ffb58f' : cold ? '#94d5ff' : humid >= 75 ? '#82daf8' : '#57dfbd'
    ctx.fillText(icon, 160, 68)
    displayTexture.needsUpdate = true

    droplets.forEach((drop, i) => {
      drop.visible = humid >= 60 + (i / droplets.length) * 38
    })
  }
  group.userData.updateSim({ temp:26, humid:60 })
  return centerPartGroup(group)
}

function buildIrTarget() {
  const group = new THREE.Group()
  const railMat = stdMat('#596873', .32, .68)
  addBox(group, 164, 9, 30, 0, -43, 0, railMat, 3)
  addBox(group, 156, 2, 22, 0, -38, 0, stdMat('#26343d'), 1)
  for (let i = -5; i <= 5; i++) {
    addBox(group, 1.2, i % 5 ? 4 : 8, 2, i * 8 - 25, -43, 16, stdMat('#d7e2e5'), .3)
  }
  // The IR diodes point toward -X. The box slides away to the left.
  const indicator = stdMat('#57dfbd', .22, .3)
  addBox(group, 30, 3, 2, 57, -43, 16, indicator, 1)
  addBox(group, 48, 26, 4, 57, -4, -7, railMat, 2)
  addBox(group, 6, 32, 4, 57, -26, -7, railMat, 1)

  const parcel = new THREE.Group()
  parcel.position.set(-25, -2, 4)
  const carton = stdMat('#b8793e', .48, .08)
  addBox(parcel, 58, 52, 58, 0, 0, 0, carton, 4)
  addBox(parcel, 60, 8, 60, 0, 27, 0, stdMat('#d09a58', .42, .06), 2)

  // Tape and visible folded-flap seams on the brown carton.
  addBox(parcel, 10, 9, 62, 0, 27.5, 0, stdMat('#f0cf78', .38, .04), 1)
  addBox(parcel, 62, 1.5, 8, 0, 30.5, -18, stdMat('#80522f', .52, .03), .5)
  addBox(parcel, 62, 1.5, 8, 0, 30.5, 18, stdMat('#80522f', .52, .03), .5)
  addBox(parcel, 8, 1.5, 62, -18, 30.5, 0, stdMat('#80522f', .52, .03), .5)
  addBox(parcel, 8, 1.5, 62, 18, 30.5, 0, stdMat('#80522f', .52, .03), .5)

  addBox(parcel, 18, 12, 1.2, 0, -5, 30, stdMat('#e7c46f', .42, .04), 1)
  marking(parcel, 'FRAGILE', 34, 7, 0, -7, 31.1, '#70462b')
  group.add(parcel)

  group.userData.updateSim = ({ distance = 15 }) => {
    const ratio = Math.max(0, Math.min(1, distance / 30))
    parcel.position.x = -2 - ratio * 48
    indicator.color.set(distance <= 10 ? 0x57dfbd : 0x697989)
    parcel.position.y = -2
    parcel.position.z = 4
    parcel.rotation.z = 0
  }
  return centerPartGroup(group)
}

// ---------- 9. PrinceBot Relay Module RM01 (JST 2.0 + HKE HRS4H-S-DC3V + NO/C/NC) ----------

function buildRelay01() {
  const group = new THREE.Group()
  const W = 46
  const H = 27
  const T = 1.6
  const holes = [[-19.2, -9.8], [19.2, -9.8], [-19.2, 9.8], [19.2, 9.8]]

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', holes, 1.65)

  const frontTex = makeCanvasTexture(1024, 600, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.fillStyle = '#f2f5f7'
    ctx.textAlign = 'center'
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.fillText('GND', px(-18.2), py(-4.2))
    ctx.font = 'bold 26px Arial, sans-serif'
    ctx.fillText('K1', px(-11.4), py(7.4))

    ctx.font = 'bold 24px monospace'
    ctx.fillText('R2', px(-12.2), py(-7.0))
    ctx.fillText('R3', px(-9.0), py(-7.0))
    ctx.fillText('Q1', px(-2.2), py(-7.8))

    ctx.textAlign = 'left'
    ctx.font = 'bold 30px Arial, sans-serif'
    ctx.fillText('Relay Module', px(-0.2), py(-8.2))
    ctx.font = 'bold 44px Arial, sans-serif'
    ctx.fillText('RM01', px(2.4), py(-11.4))

    // Small PrinceBot mascot emblem between relay & green screw block
    ctx.strokeStyle = '#f2f5f7'
    ctx.lineWidth = 4
    ctx.strokeRect(px(6.4) - 18, py(8.6) - 14, 36, 26)
    ctx.beginPath()
    ctx.arc(px(6.4) - 7, py(8.6), 4, 0, Math.PI * 2)
    ctx.arc(px(6.4) + 7, py(8.6), 4, 0, Math.PI * 2)
    ctx.stroke()

    // Vertical NO / C / NC silkscreen on the right edge matching the green terminal block
    ctx.save()
    ctx.translate(px(20.6), py(0.5))
    ctx.rotate(-Math.PI / 2)
    ctx.font = 'bold 38px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('NO', -132, 0)
    ctx.fillText('C', 0, 0)
    ctx.fillText('NC', 132, 0)
    ctx.restore()
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  const backTex = makeCanvasTexture(1024, 600, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.strokeStyle = 'rgba(78,90,104,0.68)'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(cw * 0.16, ch * 0.42)
    ctx.lineTo(cw * 0.46, ch * 0.42)
    ctx.moveTo(cw * 0.56, ch * 0.28)
    ctx.lineTo(cw * 0.80, ch * 0.28)
    ctx.moveTo(cw * 0.56, ch * 0.50)
    ctx.lineTo(cw * 0.80, ch * 0.50)
    ctx.moveTo(cw * 0.56, ch * 0.72)
    ctx.lineTo(cw * 0.80, ch * 0.72)
    ctx.stroke()

    ctx.fillStyle = '#dde5ee'
    ctx.font = 'bold 42px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Relay Module RM01', cw * 0.5, ch * 0.46)
    ctx.font = 'bold 26px monospace'
    ctx.fillText('PRINCE BOT · JST 2.0', cw * 0.5, ch * 0.56)
  })
  addPlane(group, W, H, 0, 0, -T / 2 - 0.04, new THREE.MeshBasicMaterial({ map: backTex, transparent: true }), Math.PI)

  // Left white 3-pin JST 2.0 right-angle socket facing -X
  addJst20Connector(group, -18.2, 2.4, T / 2, Math.PI / 2)
  addPinAnchor(group, 'JST 2.0', -21.9, 2.4, T / 2 + 2.7, {
    exitDir: [-1, 0, 0],
    rowAxis: [0, 1, 0],
    sideEntry: true,
    pinPitch: 2.0,
  })

  // Center black HKE HRS4H-S-DC3V relay cube with crisp top laser marking
  const relayMat = stdMat('#16191e', 0.36, 0.08)
  addBox(group, 19.2, 15.6, 15.2, -1.6, 2.6, T / 2 + 7.6, relayMat, 0.45)
  const relayTopTex = makeCanvasTexture(512, 416, (ctx, cw, ch) => {
    ctx.fillStyle = '#181c22'
    ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#c8d1dc'
    ctx.strokeStyle = '#c8d1dc'
    ctx.lineWidth = 4
    ctx.font = 'italic bold 44px Arial, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('HKE', 34, 62)
    ctx.font = 'bold 34px monospace'
    ctx.fillText('HRS4H-S-DC3V', 34, 114)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('NO: 10A 250V~   10A 120VAC', 34, 184)
    ctx.fillText('NC:  5A 250V~   10A  24VDC', 34, 224)
    ctx.strokeRect(34, 274, 96, 42)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('R.C.', 52, 304)
    ctx.fillText('23K3K1', 152, 304)
  })
  addPlane(group, 18.4, 14.8, -1.6, 2.6, T / 2 + 15.24, new THREE.MeshBasicMaterial({ map: relayTopTex }))

  // Bottom-left SMD resistors R2, R3, SOT-23 transistor Q1, and live status LED
  addSmdResistor(group, -12.2, -10.0, T / 2, Math.PI / 2, '102', 1.15)
  addSmdResistor(group, -9.0, -10.0, T / 2, Math.PI / 2, '102', 1.15)
  // SOT-23 transistor Q1
  addBox(group, 2.8, 1.5, 1.0, -5.0, -10.0, T / 2 + 0.5, stdMat('#1b1f26', 0.4, 0.1), 0.1)
  for (const [tx, ty] of [[-5.8, -10.9], [-4.2, -10.9], [-5.0, -9.1]]) {
    addBox(group, 0.55, 0.65, 0.35, tx, ty, T / 2 + 0.18, bareMetal('#d4dade'), 0.04)
  }
  const statusLed = addSmdLed(group, -1.2, -10.2, T / 2, 0, '#9cf5c4', 1.05)

  // Right green 3-way screw terminal block (NO / C / NC)
  const term = new THREE.Group()
  term.position.set(13.8, 0.5, T / 2)
  const greenMat = stdMat('#25a149', 0.38, 0.05)
  const darkGreen = stdMat('#1a7033', 0.55, 0.05)
  const screwMat = bareMetal('#ced5dc')
  const slotMat = stdMat('#3c444c', 0.7, 0.4)

  addBox(term, 9.2, 19.6, 9.6, 0, 0, 4.8, greenMat, 0.35)
  addBox(term, 1.3, 19.6, 8.2, -4.6, 0, 4.1, darkGreen, 0.2)
  for (const sy of [-5.8, 0, 5.8]) {
    addCyl(term, 2.65, 2.65, 0.7, 0, sy, 9.5, darkGreen, 'z', 22)
    addCyl(term, 2.2, 2.2, 0.85, 0, sy, 9.45, screwMat, 'z', 20)
    addBox(term, 2.8, 0.55, 0.35, 0, sy, 9.9, slotMat, 0.04)
    addBox(term, 0.55, 2.8, 0.35, 0, sy, 9.9, slotMat, 0.04)
    addBox(term, 0.6, 3.4, 3.4, 4.55, sy, 3.4, stdMat('#1a221d', 0.85), 0.05)
  }
  group.add(term)

  // Clickable screw terminal electrical pins: NO (bottom), C (middle), NC (top)
  for (const [pinName, py] of [['NO', -5.3], ['C', 0.5], ['NC', 6.3]]) {
    addPinAnchor(group, pinName, 18.6, py, T / 2 + 3.4, {
      exitDir: [1, 0, 0],
      rowAxis: [0, 1, 0],
      sideEntry: true,
      pinPitch: 0,
    })
  }

  group.userData.updateSim = ({ active = false, powered = false }) => {
    const lensMat = statusLed.userData.lensMat
    if (!lensMat) return
    if (active) {
      lensMat.color.set('#34d399')
      lensMat.emissive.set('#22c55e')
      lensMat.emissiveIntensity = 2.4
    } else if (powered) {
      lensMat.color.set('#f59e0b')
      lensMat.emissive.set('#b45309')
      lensMat.emissiveIntensity = 0.45
    } else {
      lensMat.color.set('#475569')
      lensMat.emissive.set('#000000')
      lensMat.emissiveIntensity = 0
    }
  }

  return group
}

function buildServoCable() {
  const group = new THREE.Group()
  const housingMat = stdMat('#1c222a', 0.42, 0.08)
  const metalMat = bareMetal('#d4dce4')
  const wireColors = ['#eab308', '#dc2626', '#1e293b']

  // Black 3-pin female DuPont servo plug on left & right ends
  for (const sx of [-24, 24]) {
    addBox(group, 10.5, 9.4, 3.2, sx, 0, 0, housingMat, 0.3)
    for (const i of [-1, 0, 1]) {
      addBox(group, 3.2, 1.3, 0.5, sx + (sx < 0 ? -1.4 : 1.4), i * 2.54, 1.65, metalMat, 0.05)
    }
  }
  wireColors.forEach((col, i) => {
    const oy = (i - 1) * 2.54
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-18.8, oy, 0),
      new THREE.Vector3(-6, oy + 1.4, 1.5),
      new THREE.Vector3(6, oy - 1.4, -1.2),
      new THREE.Vector3(18.8, oy, 0),
    ])
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.88, 10, false), stdMat(col, 0.45, 0.04)))
  })
  return group
}

// ---------- 10. Active Buzzer Module (3D Sound Wave Rings + Live Audio!) ----------

function buildBuzzer() {
  const group = new THREE.Group()
  const W = 24
  const H = 28
  const T = 1.6
  const holes = [[-8.6, 10.5], [8.6, 10.5]]

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', holes, 1.55)

  const frontTex = makeCanvasTexture(512, 600, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.fillStyle = '#f2f5f7'
    ctx.textAlign = 'center'
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.fillText('BZ01', px(0), py(12.3))
    ctx.font = 'bold 36px monospace'
    ctx.fillStyle = '#f87171'
    ctx.fillText('+', px(-4.0), py(-9.6))
    ctx.fillStyle = '#cbd5e1'
    ctx.fillText('-', px(4.0), py(-9.6))
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  // Cylindrical black piezo buzzer housing + top acoustic aperture
  const buzzerMat = stdMat('#181c22', 0.34, 0.1)
  addCyl(group, 8.2, 8.2, 9.6, 0, 1.5, T / 2 + 4.8, buzzerMat, 'z', 32)
  addCyl(group, 2.3, 2.3, 1.0, 0, 1.5, T / 2 + 9.4, stdMat('#090b0f', 0.9), 'z', 20)
  addCyl(group, 1.2, 1.2, 0.5, 0, 1.5, T / 2 + 9.1, bareMetal('#d4af37'), 'z', 16)

  // Crisp top buzzer ring sticker
  const topTex = makeCanvasTexture(256, 256, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.strokeStyle = '#64748b'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(cw / 2, ch / 2, 108, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#e2e8f0'
    ctx.font = 'bold 42px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('+', cw * 0.26, ch * 0.34)
    ctx.font = 'bold 26px monospace'
    ctx.fillText('5V BUZZER', cw / 2, ch * 0.84)
  })
  addPlane(group, 15.6, 15.6, 0, 1.5, T / 2 + 9.65, new THREE.MeshBasicMaterial({ map: topTex, transparent: true }))

  const activeLed = addSmdLed(group, 8.4, -9.2, T / 2, 0, '#facc15', 1)

  // Two bottom male pins: + (red base) and - (black base)
  addBox(group, 4.0, 3.6, 2.8, -4.0, -12.6, T / 2 + 1.4, stdMat('#dc2626', 0.4), 0.3)
  addBox(group, 4.0, 3.6, 2.8, 4.0, -12.6, T / 2 + 1.4, stdMat('#1f2937', 0.4), 0.3)
  addCyl(group, 0.45, 0.45, 5.4, -4.0, -16.6, T / 2 + 1.4, bareMetal('#d6dce2'), 'y', 10)
  addCyl(group, 0.45, 0.45, 5.4, 4.0, -16.6, T / 2 + 1.4, bareMetal('#d6dce2'), 'y', 10)
  addPinAnchor(group, '+', -4.0, -19.2, T / 2 + 1.4, { exitDir: [0, -1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })
  addPinAnchor(group, '-', 4.0, -19.2, T / 2 + 1.4, { exitDir: [0, -1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })

  // 3 expanding translucent 3D sound wave rings
  const waveGroup = new THREE.Group()
  waveGroup.position.set(0, 1.5, T / 2 + 10.6)
  waveGroup.visible = false
  const waves = []
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.4, 32), mat)
    waveGroup.add(ring)
    waves.push(ring)
  }
  group.add(waveGroup)

  group.userData.updateSim = ({ active = false, phase = 0 }) => {
    waveGroup.visible = active
    const lensMat = activeLed.userData.lensMat
    if (lensMat) {
      lensMat.emissive.set(active ? '#facc15' : '#000000')
      lensMat.emissiveIntensity = active ? 2.4 : 0
    }
    if (active) {
      waves.forEach((ring, i) => {
        const u = (phase * 1.1 + i / waves.length) % 1
        ring.scale.setScalar(0.55 + u * 2.15)
        ring.position.z = u * 11
        ring.material.opacity = (1 - u) * 0.82
      })
    }
  }
  return group
}

// ---------- 11. Ultrasonic Distance Sensor HC-SR04 (2–400 cm + 3D Sonar Pulses!) ----------

function buildUltrasonic() {
  const group = new THREE.Group()
  const W = 45
  const H = 20
  const T = 1.6
  const holes = [[-20.5, -8.0], [20.5, -8.0], [-20.5, 8.0], [20.5, 8.0]]

  addChamferedPcb(group, W, H, T, 1.6, '#1554a6', holes, 1.1)

  const frontTex = makeCanvasTexture(1024, 460, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.fillStyle = '#f8fafc'
    ctx.textAlign = 'center'
    ctx.font = 'bold 40px Arial, sans-serif'
    ctx.fillText('HC-SR04', px(0), py(-2.5))
    ctx.font = 'bold 34px monospace'
    ctx.fillText('T', px(-19.5), py(0))
    ctx.fillText('R', px(19.5), py(0))

    ctx.font = 'bold 24px monospace'
    ctx.fillText('VCC', px(-5.7), py(-8.2))
    ctx.fillText('Trig', px(-1.9), py(-8.2))
    ctx.fillText('Echo', px(1.9), py(-8.2))
    ctx.fillText('GND', px(5.7), py(-8.2))
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  // Twin brushed silver metallic ultrasonic transducer cans
  const metalMat = bareMetal('#d5dde6')
  const meshDark = stdMat('#1c2430', 0.72, 0.35)
  const meshGrid = bareMetal('#94a3b8')
  for (const cx of [-13.0, 13.0]) {
    addCyl(group, 7.6, 7.6, 11.4, cx, 0.4, T / 2 + 5.7, metalMat, 'z', 32)
    addCyl(group, 6.4, 6.4, 0.8, cx, 0.4, T / 2 + 11.2, meshDark, 'z', 28)
    // Cross-hatch protective grille
    for (let g = -4.2; g <= 4.2; g += 2.1) {
      addBox(group, 11.0, 0.45, 0.35, cx, 0.4 + g, T / 2 + 11.65, meshGrid, 0.05)
      addBox(group, 0.45, 11.0, 0.35, cx + g, 0.4, T / 2 + 11.65, meshGrid, 0.05)
    }
    addCyl(group, 2.2, 2.2, 0.5, cx, 0.4, T / 2 + 11.55, bareMetal('#64748b'), 'z', 16)
  }

  // Top metallic quartz crystal oscillator (4.000 MHz)
  addBox(group, 8.8, 3.6, 3.2, 0, 6.4, T / 2 + 1.6, metalMat, 1.2)

  // Bottom 4-pin right-angle header: VCC, TRIG, ECHO, GND
  const headerBlack = stdMat('#1a1f28', 0.48, 0.06)
  const pinMetal = bareMetal('#d8dee6')
  addBox(group, 15.6, 3.0, 2.8, 0, -10.8, T / 2 + 1.4, headerBlack, 0.25)
  for (const [name, hx] of [['VCC', -5.7], ['TRIG', -1.9], ['ECHO', 1.9], ['GND', 5.7]]) {
    addBox(group, 0.65, 6.2, 0.65, hx, -14.2, T / 2 + 1.4, pinMetal, 0.08)
    addPinAnchor(group, name, hx, -17.4, T / 2 + 1.4, { exitDir: [0, -1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })
  }

  // Animated cyan 3D sonar pulse rings radiating forward from Transmitter (T)
  const sonarGroup = new THREE.Group()
  sonarGroup.position.set(-13.0, 0.4, T / 2 + 12.2)
  sonarGroup.visible = false
  const pulses = []
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.8, 32), mat)
    sonarGroup.add(ring)
    pulses.push(ring)
  }
  group.add(sonarGroup)

  group.userData.updateSim = ({ powered = false, distance = 45, phase = 0 }) => {
    sonarGroup.visible = powered
    if (powered) {
      const reach = THREE.MathUtils.clamp(distance / 120, 0.35, 1.5)
      pulses.forEach((ring, i) => {
        const u = (phase * 0.85 + i / pulses.length) % 1
        ring.scale.setScalar(0.6 + u * 1.9)
        ring.position.z = u * 18 * reach
        ring.material.opacity = (1 - u) * 0.78
      })
    }
  }
  return group
}

// ---------- 12. Yellow TT DC Gear Motor + 5-Spoke Wheel (Spins Forward/Reverse!) ----------

function buildDcMotor() {
  const group = new THREE.Group()
  const yellowGear = stdMat('#eab308', 0.36, 0.05)
  const yellowDark = stdMat('#ca8a04', 0.48, 0.06)
  const metalCan = bareMetal('#cfd6de')
  const whiteCap = stdMat('#ecefe8', 0.44, 0.04)
  const tireMat = stdMat('#1c2026', 0.78, 0.04)
  const hubMat = stdMat('#facc15', 0.34, 0.08)
  const wireRed = stdMat('#dc2626', 0.42, 0.04)
  const wireBlk = stdMat('#191d24', 0.42, 0.04)
  const copperMat = bareMetal('#d4955e')

  // Yellow TT rectangular gearbox body
  addBox(group, 34, 21, 18.5, 4, 0, 0, yellowGear, 1.6)
  addBox(group, 7.5, 14, 15, 22.5, 0, 0, yellowDark, 1.0)
  // Mounting tabs with holes
  addBox(group, 5, 27, 4.5, -2, 0, 0, yellowGear, 0.6)
  addCyl(group, 2.6, 2.6, 21, 11, 0, 0, whiteCap, 'z', 18)

  // Rear brushed DC motor cylindrical metal can (-X)
  addCyl(group, 8.6, 8.6, 17, -21, 0, 0, metalCan, 'x', 28)
  addCyl(group, 8.4, 8.4, 3.0, -30.5, 0, 0, whiteCap, 'x', 24)
  addBox(group, 2.4, 2.4, 1.4, -32.2, 4.6, 0, copperMat, 0.1)
  addBox(group, 2.4, 2.4, 1.4, -32.2, -4.6, 0, copperMat, 0.1)

  // Clean Red (+) and Black (-) lead wires exiting -X
  const redLead = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-32.2, 4.6, 0),
    new THREE.Vector3(-37.5, 5.2, 0),
    new THREE.Vector3(-42.5, 5.2, 0),
  ])
  const blkLead = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-32.2, -4.6, 0),
    new THREE.Vector3(-37.5, -5.2, 0),
    new THREE.Vector3(-42.5, -5.2, 0),
  ])
  group.add(new THREE.Mesh(new THREE.TubeGeometry(redLead, 12, 0.72, 8, false), wireRed))
  group.add(new THREE.Mesh(new THREE.TubeGeometry(blkLead, 12, 0.72, 8, false), wireBlk))
  addCyl(group, 0.38, 0.38, 3.0, -44.0, 5.2, 0, copperMat, 'x', 8)
  addCyl(group, 0.38, 0.38, 3.0, -44.0, -5.2, 0, copperMat, 'x', 8)
  addPinAnchor(group, '+', -45.2, 5.2, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })
  addPinAnchor(group, '-', -45.2, -5.2, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })

  // Spinning 3D Yellow 5-Spoke Wheel with Black Rubber Tire on top shaft (+Z)
  const wheel = new THREE.Group()
  wheel.position.set(11, 0, 13.5)
  addCyl(wheel, 16.5, 16.5, 7.2, 0, 0, 0, tireMat, 'z', 36)
  // Tire tread ribs for super clear visible rotation!
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 7.6), stdMat('#111418', 0.9))
    tread.position.set(Math.cos(a) * 16.5, Math.sin(a) * 16.5, 0)
    tread.rotation.z = a
    wheel.add(tread)
  }
  addCyl(wheel, 12.2, 12.2, 7.5, 0, 0, 0, hubMat, 'z', 32)
  addCyl(wheel, 10.2, 10.2, 7.7, 0, 0, 0, stdMat('#1b212a', 0.6), 'z', 28)
  // 5 yellow spokes
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(11.2, 2.6, 7.85), hubMat)
    spoke.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0)
    spoke.rotation.z = a
    wheel.add(spoke)
  }
  addCyl(wheel, 3.4, 3.4, 8.2, 0, 0, 0, whiteCap, 'z', 18)
  group.add(wheel)

  let lastPhase = null
  group.userData.updateSim = ({ active = false, dir = 1, speed = 1, phase = 0 }) => {
    if (lastPhase === null) lastPhase = phase
    const dp = Math.min(0.25, Math.max(0, phase - lastPhase))
    lastPhase = phase
    if (active) {
      wheel.rotation.z -= dir * dp * (2.5 + speed * 7.5)
    }
  }
  return group
}

// ---------- 13. Mini 5V Cooling Fan (True Hollow Shroud + 7 Swept Blades + Airflow!) ----------

function buildMiniFan() {
  const group = new THREE.Group()
  const frameMat = stdMat('#1c2431', 0.42, 0.16)
  const rimAccent = stdMat('#334155', 0.34, 0.35)
  const strutMat = stdMat('#263244', 0.48, 0.15)
  const bladeMat = physMat('#38bdf8', {
    roughness: 0.2,
    metalness: 0.08,
    clearcoat: 0.9,
    emissive: new THREE.Color('#0369a1'),
    emissiveIntensity: 0.18,
  })
  const hubMat = stdMat('#141c28', 0.32, 0.28)
  const accentRing = stdMat('#57dfbd', 0.25, 0.3)
  const wireRed = stdMat('#dc2626', 0.42, 0.04)
  const wireBlk = stdMat('#191d24', 0.42, 0.04)
  const copperMat = bareMetal('#d4955e')

  // True hollow rounded-square fan frame with real circular through-hole & 4 corner screw holes!
  const S = 36
  const hs = S / 2
  const rCorner = 3.6
  const frameShape = new THREE.Shape()
  frameShape.moveTo(-hs + rCorner, -hs)
  frameShape.lineTo(hs - rCorner, -hs)
  frameShape.quadraticCurveTo(hs, -hs, hs, -hs + rCorner)
  frameShape.lineTo(hs, hs - rCorner)
  frameShape.quadraticCurveTo(hs, hs, hs - rCorner, hs)
  frameShape.lineTo(-hs + rCorner, hs)
  frameShape.quadraticCurveTo(-hs, hs, -hs, hs - rCorner)
  frameShape.lineTo(-hs, -hs + rCorner)
  frameShape.quadraticCurveTo(-hs, -hs, -hs + rCorner, -hs)

  // Large central circular aperture cut all the way through
  const centerHole = new THREE.Path()
  centerHole.absarc(0, 0, 15.2, 0, Math.PI * 2, true)
  frameShape.holes.push(centerHole)

  // 4 corner mounting holes
  for (const [hx, hy] of [[-14.2, -14.2], [14.2, -14.2], [-14.2, 14.2], [14.2, 14.2]]) {
    const hole = new THREE.Path()
    hole.absarc(hx, hy, 1.65, 0, Math.PI * 2, true)
    frameShape.holes.push(hole)
  }

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: 9.6,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.45,
    bevelSegments: 2,
    curveSegments: 36,
  })
  frameGeo.translate(0, 0, -4.8)
  const frameMesh = new THREE.Mesh(frameGeo, frameMat)
  frameMesh.castShadow = true
  frameMesh.receiveShadow = true
  group.add(frameMesh)

  // Metallic circular shroud rim on front & back so the circular opening pops crisply
  for (const rz of [5.1, -5.1]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(15.3, 0.55, 10, 48), rimAccent)
    bezel.position.z = rz
    group.add(bezel)
  }

  // Rear 4-spoke stator support struts holding the motor hub (authentic PC/5V fan back!)
  addCyl(group, 6.0, 6.0, 1.8, 0, 0, -4.2, strutMat, 'z', 24)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const strut = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.8, 1.2), strutMat)
    strut.position.set(Math.cos(a) * 10.4, Math.sin(a) * 10.4, -4.4)
    strut.rotation.z = a + 0.16
    group.add(strut)
  }

  // Sculpted curved airfoil fan blade shape (shared across 7 blades)
  const bladeShape = new THREE.Shape()
  bladeShape.moveTo(4.2, -1.6)
  bladeShape.quadraticCurveTo(9.8, -3.4, 14.2, -0.6)
  bladeShape.quadraticCurveTo(14.7, 1.6, 13.4, 3.4)
  bladeShape.quadraticCurveTo(8.8, 3.8, 4.2, 1.7)
  bladeShape.closePath()
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.85,
    bevelEnabled: true,
    bevelThickness: 0.15,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 12,
  })
  bladeGeo.translate(0, 0, -0.425)

  // Spinning 7-blade rotor sitting prominently inside the open hollow circular shroud
  const rotor = new THREE.Group()
  rotor.position.set(0, 0, 0.8)
  addCyl(rotor, 5.4, 5.4, 6.8, 0, 0, 0, hubMat, 'z', 28)
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.42, 8, 28), accentRing)
  ringMesh.position.z = 3.55
  rotor.add(ringMesh)

  // Crisp center hub label ("5V FAN")
  const hubTex = makeCanvasTexture(192, 192, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.arc(cw / 2, ch / 2, 84, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e0f2fe'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 42px Arial, sans-serif'
    ctx.fillText('5V', cw / 2, ch * 0.42)
    ctx.fillStyle = '#57dfbd'
    ctx.font = 'bold 30px monospace'
    ctx.fillText('FAN', cw / 2, ch * 0.68)
  })
  addPlane(rotor, 7.6, 7.6, 0, 0, 3.52, new THREE.MeshBasicMaterial({ map: hubTex, transparent: true }))

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const holder = new THREE.Group()
    holder.rotation.z = a
    const blade = new THREE.Mesh(bladeGeo, bladeMat)
    blade.rotation.x = 0.52 // Real angled fan pitch so blades catch the light!
    blade.position.z = 0.2
    holder.add(blade)
    rotor.add(holder)
  }
  group.add(rotor)

  // Translucent swirling airflow streaks in front of the fan when ON
  const windGroup = new THREE.Group()
  windGroup.position.set(0, 0, 7.5)
  windGroup.visible = false
  const windMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  })
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    const arc = new THREE.Mesh(new THREE.TorusGeometry(8.2 + (i % 2) * 3.2, 0.55, 6, 18, Math.PI * 0.52), windMat)
    arc.rotation.z = a
    arc.position.z = (i % 2) * 3.2
    windGroup.add(arc)
  }
  group.add(windGroup)

  // Clean Red (+) and Black (-) lead wires exiting -X
  const redLead = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-18.0, 3.2, 0),
    new THREE.Vector3(-23.5, 4.2, 0),
    new THREE.Vector3(-29.0, 4.2, 0),
  ])
  const blkLead = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-18.0, -3.2, 0),
    new THREE.Vector3(-23.5, -4.2, 0),
    new THREE.Vector3(-29.0, -4.2, 0),
  ])
  group.add(new THREE.Mesh(new THREE.TubeGeometry(redLead, 12, 0.72, 8, false), wireRed))
  group.add(new THREE.Mesh(new THREE.TubeGeometry(blkLead, 12, 0.72, 8, false), wireBlk))
  addCyl(group, 0.38, 0.38, 3.0, -30.5, 4.2, 0, copperMat, 'x', 8)
  addCyl(group, 0.38, 0.38, 3.0, -30.5, -4.2, 0, copperMat, 'x', 8)
  addPinAnchor(group, '+', -31.8, 4.2, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })
  addPinAnchor(group, '-', -31.8, -4.2, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })

  let lastPhase = null
  group.userData.updateSim = ({ active = false, speed = 1, phase = 0 }) => {
    windGroup.visible = active
    if (lastPhase === null) lastPhase = phase
    const dp = Math.min(0.25, Math.max(0, phase - lastPhase))
    lastPhase = phase
    if (active) {
      rotor.rotation.z -= dp * (6 + speed * 14)
      windGroup.rotation.z -= dp * 5.5
      windMat.opacity = 0.42 + Math.sin(phase * 8) * 0.2
    }
  }
  return group
}

// ---------- 12. Line Tracker 5-CH Sensor (NKP_V2 PID Line Follower) ----------

function buildLineSensor() {
  const group = new THREE.Group()
  const T = 1.6
  const [LEFT, RIGHT, TOP, BOTTOM, CUT] = [-27, 27, 9, -10.8, 2]
  const sensorX = [-16, -8, 0, 8, 16]
  const sensorY = -3.1

  addPcb(group, outlineShape([
    [LEFT + CUT, BOTTOM], [RIGHT - CUT, BOTTOM], [RIGHT, BOTTOM + CUT], [RIGHT, TOP - CUT],
    [RIGHT - CUT, TOP], [LEFT + CUT, TOP], [LEFT, TOP - CUT], [LEFT, BOTTOM + CUT],
  ], [roundHole(-23.5, 0, 1.55), roundHole(23.5, 0, 1.55)]), T, '#132138')

  const face = { y: (TOP + BOTTOM) / 2 }
  addSilkscreen(group, RIGHT - LEFT, TOP - BOTTOM, T, pen => {
    pen.text('LINE TRACKER', -14.6, 6.4, 1.65)
    pen.text('5-CH', -14.6, 3.8, 1.3)
    pen.text('NKP_V2', 14.6, 6.4, 1.65)
    pen.text('TCRT5000', 14.6, 3.8, 1.1)
    pen.text('GND', -4.9, 2.9, 0.7, { align: 'right' })
    pen.text('VCC', 4.9, 2.9, 0.7, { align: 'left' })
    sensorX.forEach((x, i) => {
      pen.frame(x, sensorY, 6.2, 10, 0.16)
      pen.text(`S${i + 1}`, x - 1.9, -9.4, 1)
    })
  }, face)
  addSilkscreen(group, RIGHT - LEFT, TOP - BOTTOM, T, pen => {
    pen.text('LINE TRACKER 5-CH', 0, -8.8, 1.3)
    pen.text('GND', -4.3, 2.85, 0.7)
    pen.text('S', 0, 1.2, 0.7)
    pen.text('VCC', 4.3, 2.85, 0.7)
    sensorX.forEach((x, i) => pen.text(`S${i + 1}`, x, sensorY, 1.1))
  }, { ...face, side: -1 })

  // TCRT5000: one housing with two wells, the blue emitter and the black detector
  const batch = createBatch(group, (x, y, z) => new THREE.Vector3(x, y, z + T / 2))
  const well = y => new THREE.Path([
    [-1.95, y - 1.95], [-1.95, y + 1.95], [1.95, y + 1.95], [1.95, y - 1.95],
  ].map(([px, py]) => new THREE.Vector2(px, py)))
  const dome = [[1.7, 0], [1.7, 1.7]]
  for (let i = 1; i <= 8; i++) {
    const angle = i / 8 * Math.PI / 2
    dome.push([1.7 * Math.cos(angle), 1.7 + 1.45 * Math.sin(angle)])
  }
  dome[dome.length - 1][0] = 0
  const ledMats = []
  for (const x of sensorX) {
    batch.add('plastic', '#16191e', new THREE.ExtrudeGeometry(outlineShape([
      [-2.75, -4.7], [2.75, -4.7], [2.75, -0.5], [2.45, -0.5], [2.45, 0.5], [2.75, 0.5],
      [2.75, 4.7], [-2.75, 4.7], [-2.75, 0.5], [-2.45, 0.5], [-2.45, -0.5], [-2.75, -0.5],
    ], [well(-2.3), well(2.3)]), {
      depth: 5.7, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelOffset: -0.15, bevelSegments: 2,
    }), x, sensorY, 0.2)
    batch.box('matte', '#0a0c0f', x, sensorY, 5, 9, 0.1, 2.6)
    for (const end of [-1, 1]) batch.box('plastic', '#16191e', x, sensorY + end * 4.8, 1.9, 0.5, 0, 3.2)
    batch.lathe('gloss', '#2b50d6', x, sensorY - 2.3, 2.6, dome, 24)
    batch.lathe('gloss', '#101216', x, sensorY + 2.3, 2.6, dome, 24)
    ledMats.push(addSmdLed(group, x + 1, -9.4, T / 2, 0, '#2f8f58', 0.75).userData.lensMat)
  }
  batch.flush()

  const joints = createBatch(group)
  for (const x of sensorX) {
    for (const [dx, dy] of [[-1.25, -2.4], [1.25, -2.4], [-1.25, 2.4], [1.25, 2.4]]) {
      addBackJoint(joints, x + dx, sensorY + dy, T, 0.65)
    }
  }
  for (const x of [-2, 0, 2]) addBackJoint(joints, x, 2.85, T)
  joints.flush()

  // JST 2.0 3-pin connector on top edge
  addJst20Connector(group, 0, 7.6, T / 2, 0)
  addPinAnchor(group, 'JST 2.0', 0, 10.2, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.frame = { origin: new THREE.Vector3(0, 1.11, 2.7), size: new THREE.Vector3(54.16, 20.38, 7) }
  group.userData.updateSim = ({ linePos = 50, powered = false }) => {
    const norm = THREE.MathUtils.clamp(linePos / 100, 0, 1) * 4
    ledMats.forEach((mat, i) => {
      const dist = Math.abs(norm - i)
      const hit = powered && dist < 0.85
      mat.emissive.set(hit ? '#22c55e' : '#000000')
      mat.emissiveIntensity = hit ? Math.max(0.6, 1.7 - dist * 1.2) : 0
    })
  }
  return group
}

// ---------- 13. TCS34725 RGB Color Sensor (NKP_V2) ----------

function buildColorSensor() {
  const group = new THREE.Group()
  const W = 26
  const H = 28
  const T = 1.6
  const eyeY = -2.5

  addChamferedPcb(group, W, H, T, 2.2, '#2d1c5a', [[-9.2, -9.8], [9.2, -9.8]], 1.5)

  addSilkscreen(group, W, H, T, pen => {
    pen.text('TCS34725', 0, -9.6, 1.55)
    pen.text('RGB COLOR', 0, -12, 0.95)
    pen.text('GND', -3, 3.3, 0.75)
    pen.text('S', 0, 3.3, 0.75)
    pen.text('VCC', 3, 3.3, 0.75)
    pen.frame(8.8, eyeY, 2.6, 5.2, 0.16)
    pen.text('LED', 8.8, eyeY - 3.6, 0.8)
    pen.frame(-8.8, eyeY, 2.5, 4.9, 0.16)
    pen.text('R1', -8.8, eyeY - 3.5, 0.8)
    pen.text('C1', -8.8, 1.6, 0.8)
    pen.text('U2', 8.8, 1.6, 0.8)
  })
  addSilkscreen(group, W, H, T, pen => {
    pen.text('TCS34725', 0, -1, 1.7)
    pen.text('RGB COLOR', 0, -3.6, 0.95)
    pen.text('GND', -2.8, 7, 0.8)
    pen.text('S', 0, 7, 0.8)
    pen.text('VCC', 2.8, 7, 0.8)
  }, { side: -1 })

  // Clear package: gold pads along two sides and the filtered photodiodes in the middle
  addBox(group, 3.6, 3, 0.9, 0, eyeY, T / 2 + 0.5, stdMat('#76766f', 0.3), 0.1)
  const chipTex = makeCanvasTexture(180, 150, (ctx, cw, ch) => {
    ctx.fillStyle = '#8b8a80'
    ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#d8b65a'
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(0, 14 + i * 46, 34, 28)
      ctx.fillRect(cw - 34, 14 + i * 46, 34, 28)
    }
    ctx.fillStyle = '#17151d'
    ctx.fillRect(46, 27, 88, 96)
    const filters = ['#b8323a', '#2f9b57', '#2c5fc4', '#a9adb3']
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 4; column++) {
        ctx.fillStyle = filters[(row * 2 + column) % 4]
        ctx.fillRect(56 + column * 17.5, 41 + row * 17.5, 14.5, 14.5)
      }
    }
  })
  addPlane(group, 3.4, 2.8, 0, eyeY, T / 2 + 0.96, physMat('#ffffff', {
    map: chipTex, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05,
  }))

  addSmdResistor(group, -8.8, eyeY, T / 2, Math.PI / 2, '103', 1.1)
  addSmdCapacitor(group, -8.8, 3.6, T / 2, 0, 1.05)
  addSot23(group, 8.8, 4.2, T / 2)
  // Warm-white illumination LED beside optical sensor
  const whiteLed = addSmdLed(group, 8.8, eyeY, T / 2, Math.PI / 2, '#fef9c3', 1.2)

  // Live sensed colour: a thin ring around the sensor and its light on the board
  const haloMat = stdMat('#ef4444', 0.25, 0, {
    emissive: new THREE.Color('#ef4444'), emissiveIntensity: 0.35, transparent: true, opacity: 0.92,
  })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.32, 14, 56), haloMat)
  ring.position.set(0, eyeY, T / 2 + 1.1)
  group.add(ring)
  const glowMat = new THREE.MeshBasicMaterial({
    map: makeCanvasTexture(128, 128, (ctx, cw) => {
      const light = ctx.createRadialGradient(cw / 2, cw / 2, 0, cw / 2, cw / 2, cw / 2)
      light.addColorStop(0, 'rgba(255, 255, 255, 0.75)')
      light.addColorStop(0.6, 'rgba(255, 255, 255, 0.4)')
      light.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = light
      ctx.fillRect(0, 0, cw, cw)
    }),
    color: '#ef4444',
    transparent: true,
    toneMapped: false,
  })
  addPlane(group, 13, 13, 0, eyeY, T / 2 + 0.07, glowMat)

  addJst20Connector(group, 0, 9.6, T / 2, 0)
  const joints = createBatch(group)
  for (const x of [-2, 0, 2]) addBackJoint(joints, x, 4.85, T)
  joints.flush()
  addPinAnchor(group, 'JST 2.0', 0, 12.2, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.frame = { origin: new THREE.Vector3(0, 0, 2.7), size: new THREE.Vector3(26.16, 28.16, 7) }
  group.userData.updateSim = ({ r = 220, g = 60, b = 60, powered = false }) => {
    const sensed = new THREE.Color().setRGB(
      THREE.MathUtils.clamp(r / 255, 0, 1),
      THREE.MathUtils.clamp(g / 255, 0, 1),
      THREE.MathUtils.clamp(b / 255, 0, 1),
      THREE.SRGBColorSpace,
    )
    haloMat.color.copy(sensed)
    haloMat.emissive.copy(sensed)
    haloMat.emissiveIntensity = powered ? 0.9 : 0.15
    glowMat.color.copy(sensed)
    glowMat.opacity = powered ? 1 : 0.25
    whiteLed.userData.lensMat.emissive.set(powered ? '#fef08a' : '#000000')
    whiteLed.userData.lensMat.emissiveIntensity = powered ? 2.4 : 0
  }
  group.userData.updateSim({})
  return group
}

// ---------- 14. MPU6050 6-Axis IMU / Gyro Sensor (NKP_V2) ----------

function buildImuSensor() {
  const group = new THREE.Group()
  const W = 28
  const H = 30
  const T = 1.6
  const chipY = -2.5

  addChamferedPcb(group, W, H, T, 2.2, '#144fa6', [[-10.2, -10.8], [10.2, -10.8]], 1.55)

  addSilkscreen(group, W, H, T, pen => {
    pen.text('MPU6050', 0, -10.3, 1.7)
    pen.text('IMU GYRO 6-AXIS', 0, -13, 0.9)
    pen.text('GND', -3, 4.2, 0.75)
    pen.text('S', 0, 4.2, 0.75)
    pen.text('VCC', 3, 4.2, 0.75)
    // Measuring axes
    pen.line([[-11.4, -2.6], [-11.4, -6.8], [-7.2, -6.8]], 0.3)
    pen.line([[-12.1, -3.5], [-11.4, -2.6], [-10.7, -3.5]], 0.3)
    pen.line([[-8.1, -6.1], [-7.2, -6.8], [-8.1, -7.5]], 0.3)
    pen.text('Y', -11.4, -1.5, 1)
    pen.text('X', -6.2, -6.8, 1)
    pen.text('R1', -9.8, 6.4, 0.8)
    pen.text('R2', -9.8, 0.8, 0.8)
    pen.text('U2', 9.8, 5.4, 0.8)
    pen.text('C1', 9.8, -0.2, 0.8)
    pen.text('PWR', 9.8, -7.5, 0.8)
  })
  addSilkscreen(group, W, H, T, pen => {
    pen.text('MPU6050', 0, -1, 1.8)
    pen.text('IMU GYRO 6-AXIS', 0, -3.8, 0.95)
    pen.text('GND', -2.8, 8, 0.8)
    pen.text('S', 0, 8, 0.8)
    pen.text('VCC', 2.8, 8, 0.8)
  }, { side: -1 })

  // 4 x 4 mm QFN package with six pads on each side
  const batch = createBatch(group, (x, y, z) => new THREE.Vector3(x, y, z + T / 2))
  batch.box('plastic', '#17191d', 0, chipY, 4.6, 4.6, 0.08, 1, { r: 0.08 })
  for (let i = 0; i < 6; i++) {
    const along = (i - 2.5) * 0.62
    for (const side of [-1, 1]) {
      batch.box('metal', '#d5d9da', along, chipY + side * 2.42, 0.34, 0.5, 0, 0.24)
      batch.box('metal', '#d5d9da', side * 2.42, chipY + along, 0.5, 0.34, 0, 0.24)
    }
  }
  batch.flush()
  const markTex = makeCanvasTexture(220, 220, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.fillStyle = '#b9bec4'
    ctx.font = 'bold 40px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('MPU-6050', cw / 2, ch * 0.56)
    ctx.beginPath()
    ctx.arc(32, 32, 11, 0, Math.PI * 2)
    ctx.fill()
  })
  addPlane(group, 4.4, 4.4, 0, chipY, T / 2 + 1.12, new THREE.MeshBasicMaterial({ map: markTex, transparent: true }))

  addSmdResistor(group, -9.8, 4.8, T / 2, 0, '472', 1.05)
  addSmdResistor(group, -9.8, 2.4, T / 2, 0, '472', 1.05)
  addSot23(group, 9.8, 2.8, T / 2)
  addSmdCapacitor(group, 9.8, -1.9, T / 2, 0, 1.05)
  const pwrLed = addSmdLed(group, 9.8, -5.8, T / 2, 0, '#2f8f58', 1.05)

  // Floating 3D attitude indicator gimbal tilting live with Pitch/Roll/Yaw
  const gimbal = new THREE.Group()
  gimbal.position.set(0, chipY, T / 2 + 4.4)
  const ringMat = stdMat('#38bdf8', 0.25, 0.2, { emissive: new THREE.Color('#0284c7'), emissiveIntensity: 0.7 })
  const needleMat = stdMat('#f97316', 0.3, 0.1, { emissive: new THREE.Color('#ea580c'), emissiveIntensity: 0.6 })
  gimbal.add(new THREE.Mesh(mergeGeometries([
    new THREE.TorusGeometry(4.4, 0.26, 12, 56),
    new THREE.CylinderGeometry(0.16, 0.16, 1.6, 10).rotateZ(Math.PI / 2).translate(-3.5, 0, 0),
    new THREE.CylinderGeometry(0.16, 0.16, 1.6, 10).rotateZ(Math.PI / 2).translate(3.5, 0, 0),
  ]), ringMat))
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.7, 24).scale(1, 1, 0.45), needleMat)
  pointer.position.set(0, 3.7, 0)
  gimbal.add(pointer)
  group.add(gimbal)

  addJst20Connector(group, 0, 10.6, T / 2, 0)
  const joints = createBatch(group)
  for (const x of [-2, 0, 2]) addBackJoint(joints, x, 5.85, T)
  joints.flush()
  addPinAnchor(group, 'JST 2.0', 0, 13.2, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.frame = { origin: new THREE.Vector3(0, 0, 2.8), size: new THREE.Vector3(28.16, 30.16, 7.2) }
  group.userData.updateSim = ({ pitch = 0, roll = 0, yaw = 0, powered = false }) => {
    gimbal.rotation.set(
      THREE.MathUtils.degToRad(pitch),
      THREE.MathUtils.degToRad(roll),
      THREE.MathUtils.degToRad(-yaw),
      'YXZ',
    )
    pwrLed.userData.lensMat.emissive.set(powered ? '#22c55e' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 1.6 : 0
    ringMat.emissiveIntensity = powered ? 1.2 : 0.25
  }
  return group
}

// ---------- Public Builder Registry ----------

const builders = {
  light_source: buildLightSource,
  climate_chamber: buildClimateChamber,
  ir_object: buildIrTarget,
  ldr01: buildLdr01,
  soil01: buildSoil01,
  water_pump: buildWaterPump,
  relay01: buildRelay01,
  buzzer: buildBuzzer,
  ultrasonic: buildUltrasonic,
  dc_motor: buildDcMotor,
  mini_fan: buildMiniFan,
  line_sensor: buildLineSensor,
  color_sensor: buildColorSensor,
  imu_sensor: buildImuSensor,
  dht11: buildDht11,
  ds18b20: buildDs18b20,
  ir_sensor: buildIrSensor,
  jst_cable: buildJstCable,
  servo_cable: buildServoCable,
  usb_c_cable: buildUsbCCable,
}

export function isPrinceBotPart(type) {
  return Object.hasOwn(builders, type)
}

export function isInspectablePart(type) {
  return Object.hasOwn(PRINCEBOT_PARTS, type) || Object.hasOwn(PRINCEBOT_CABLES, type)
}

export function getPartMeta(type) {
  return PRINCEBOT_PARTS[type] ?? PRINCEBOT_CABLES[type] ?? null
}

export function buildPartGroup(type) {
  const build = builders[type]
  if (!build) throw new Error('Unknown 3D part type: ' + type)
  const root = build()
  // Rebuilt parts keep the centre and size they had before, so saved wiring stays in place.
  const { origin, size } = root.userData.frame ?? {}
  const pivot = centerPartGroup(root, origin)
  if (size) pivot.userData.size = size
  return pivot
}

export function centerPartGroup(root, origin) {
  root.updateMatrixWorld(true)
  const center = origin ?? new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3())
  root.position.sub(center)
  const pivot = new THREE.Group()
  pivot.add(root)
  pivot.userData.updateSim = root.userData.updateSim
  pivot.userData.pinAnchors = root.userData.pinAnchors ?? {}
  return pivot
}

// ---------- Shared Offscreen WebGLRenderer ----------

let sharedRenderer = null

function getSharedRenderer() {
  if (sharedRenderer) return sharedRenderer
  sharedRenderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  sharedRenderer.setClearColor(0x000000, 0)
  sharedRenderer.outputColorSpace = THREE.SRGBColorSpace
  sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping
  sharedRenderer.toneMappingExposure = 1.15
  sharedRenderer.shadowMap.enabled = true
  sharedRenderer.shadowMap.type = THREE.PCFSoftShadowMap
  return sharedRenderer
}

export function renderSceneSnapshot(scene, camera, width, height) {
  const renderer = getSharedRenderer()
  const target = new THREE.WebGLRenderTarget(width, height)
  target.texture.colorSpace = THREE.SRGBColorSpace
  const previousTarget = renderer.getRenderTarget()
  try {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    const pixels = new Uint8Array(width * height * 4)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels)
    const flipped = new Uint8ClampedArray(pixels.length)
    const rowLength = width * 4
    for (let y = 0; y < height; y++) {
      const sourceStart = (height - y - 1) * rowLength
      flipped.set(pixels.subarray(sourceStart, sourceStart + rowLength), y * rowLength)
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not create a 2D context for the part preview')
    context.putImageData(new ImageData(flipped, width, height), 0, 0)
    return canvas.toDataURL('image/png')
  } finally {
    renderer.setRenderTarget(previousTarget)
    target.dispose()
  }
}

function disposeScene(scene) {
  scene.traverse(obj => {
    if (!obj.isMesh && !obj.isLine && !obj.isSprite) return
    obj.geometry?.dispose()
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      mat?.map?.dispose()
      mat?.dispose()
    }
  })
}

export function createPart3d(element, overlay, type) {
  element.classList.add('webgl-model', 'part-webgl-model')
  overlay.classList.add('model-object')

  const displayCanvas = document.createElement('canvas')
  const displayCtx = displayCanvas.getContext('2d')
  element.append(displayCanvas, overlay)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 1000)

  scene.add(new THREE.HemisphereLight('#f4f8ff', '#1c2b3a', 2.0))

  const keyLight = new THREE.DirectionalLight('#fff4e4', 2.9)
  keyLight.position.set(-45, 65, 95)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(512, 512)
  keyLight.shadow.camera.left = -60
  keyLight.shadow.camera.right = 60
  keyLight.shadow.camera.top = 60
  keyLight.shadow.camera.bottom = -60
  keyLight.shadow.bias = -0.001
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight('#9dc9ff', 1.35)
  fillLight.position.set(60, -35, 65)
  scene.add(fillLight)

  const backLight = new THREE.DirectionalLight('#d8eaff', 1.45)
  backLight.position.set(15, 25, -85)
  scene.add(backLight)

  const partGroup = buildPartGroup(type)
  scene.add(partGroup)

  let width = 0
  let height = 0
  let baseDistance = 80
  let minimumZoomFactor = 0.45
  let zoomFactor = 1
  let onUpdate = () => {}
  let disposed = false
  let animRaf = 0
  let simState = {}

  partGroup.updateMatrixWorld(true)
  const initialBounds = new THREE.Box3().setFromObject(partGroup)
  const initialSphere = initialBounds.getBoundingSphere(new THREE.Sphere())
  const fitRadius = Math.max(initialSphere.radius + initialSphere.center.length(), 8)
  const tightBounds = new THREE.Box3()
  partGroup.traverse(obj => {
    if (!obj.isMesh || !obj.visible) return
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material
    if (mat?.transparent && mat?.depthWrite === false) return
    tightBounds.expandByObject(obj)
  })
  if (tightBounds.isEmpty()) tightBounds.copy(initialBounds)
  const boundCorners = [
    new THREE.Vector3(tightBounds.min.x, tightBounds.min.y, tightBounds.min.z),
    new THREE.Vector3(tightBounds.min.x, tightBounds.min.y, tightBounds.max.z),
    new THREE.Vector3(tightBounds.min.x, tightBounds.max.y, tightBounds.min.z),
    new THREE.Vector3(tightBounds.min.x, tightBounds.max.y, tightBounds.max.z),
    new THREE.Vector3(tightBounds.max.x, tightBounds.min.y, tightBounds.min.z),
    new THREE.Vector3(tightBounds.max.x, tightBounds.min.y, tightBounds.max.z),
    new THREE.Vector3(tightBounds.max.x, tightBounds.max.y, tightBounds.min.z),
    new THREE.Vector3(tightBounds.max.x, tightBounds.max.y, tightBounds.max.z),
  ]

  function fitCamera() {
    if (width === 0 || height === 0) return
    const aspect = width / height
    camera.aspect = aspect
    const halfFovY = THREE.MathUtils.degToRad(camera.fov / 2)
    const halfFovX = Math.atan(Math.tan(halfFovY) * aspect)
    const limitingHalfFov = Math.min(halfFovY, halfFovX)
    const distanceForMargin = margin => Math.max((fitRadius * margin) / Math.sin(limitingHalfFov), 1)
    baseDistance = distanceForMargin(1.14)
    const minDistance = distanceForMargin(1.03)
    minimumZoomFactor = minDistance / baseDistance
    camera.position.set(0, 0, Math.max(baseDistance * zoomFactor, minDistance))
    camera.near = fitRadius * 0.4
    camera.far = camera.position.z + fitRadius * 2
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }

  function render() {
    if (disposed || width === 0 || height === 0) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
    const pw = Math.max(1, Math.round(width * dpr))
    const ph = Math.max(1, Math.round(height * dpr))
    if (displayCanvas.width !== pw || displayCanvas.height !== ph) {
      displayCanvas.width = pw
      displayCanvas.height = ph
    }

    const renderer = getSharedRenderer()
    renderer.setPixelRatio(1)
    renderer.setSize(pw, ph, false)
    renderer.render(scene, camera)

    displayCtx.clearRect(0, 0, pw, ph)
    displayCtx.drawImage(renderer.domElement, 0, 0, pw, ph)
    onUpdate()
  }

  function tickAnimation(now) {
    if (disposed || !simState.active) {
      animRaf = 0
      return
    }
    partGroup.userData.updateSim?.({ ...simState, phase: now * 0.004 })
    render()
    animRaf = requestAnimationFrame(tickAnimation)
  }

  function resize() {
    if (disposed) return
    const nextWidth = element.clientWidth
    const nextHeight = element.clientHeight
    if (nextWidth <= 0 || nextHeight <= 0) return
    width = nextWidth
    height = nextHeight
    fitCamera()
    render()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(element)

  return {
    hitsBoard() {
      return true
    },
    setRotation(pitch, yaw, roll = 0) {
      partGroup.rotation.order = 'XYZ'
      partGroup.rotation.x = THREE.MathUtils.degToRad(pitch)
      partGroup.rotation.y = THREE.MathUtils.degToRad(yaw)
      partGroup.rotation.z = THREE.MathUtils.degToRad(-roll)
      render()
    },
    setSimState(nextState) {
      simState = { ...simState, ...nextState }
      partGroup.userData.updateSim?.({ ...simState, phase: performance.now() * 0.004 })
      render()
      if (type === 'water_pump' && simState.active && !animRaf) {
        animRaf = requestAnimationFrame(tickAnimation)
      }
    },
    zoomBy(deltaY) {
      const current = Math.max(zoomFactor, minimumZoomFactor)
      zoomFactor = THREE.MathUtils.clamp(current * Math.exp(deltaY * 0.0015), minimumZoomFactor, 2.6)
      fitCamera()
      render()
    },
    getProjectedBounds() {
      if (width === 0 || height === 0) return null
      partGroup.updateMatrixWorld(true)
      let left = Infinity
      let right = -Infinity
      let top = Infinity
      let bottom = -Infinity
      const pt = new THREE.Vector3()
      for (const corner of boundCorners) {
        pt.copy(corner)
        partGroup.localToWorld(pt)
        pt.project(camera)
        const sx = (pt.x * 0.5 + 0.5) * width
        const sy = (0.5 - pt.y * 0.5) * height
        if (sx < left) left = sx
        if (sx > right) right = sx
        if (sy < top) top = sy
        if (sy > bottom) bottom = sy
      }
      return { left, right, top, bottom }
    },
    projectPoint({ name, x = 0, y = 0, z = 0 }) {
      if (width === 0 || height === 0) return { x: 0, y: 0 }
      partGroup.updateMatrixWorld(true)
      const anchor = name ? partGroup.userData.pinAnchors?.[name] : null
      const projected = new THREE.Vector3(x, y, z)
      if (anchor) anchor.getWorldPosition(projected)
      else partGroup.localToWorld(projected)
      projected.project(camera)
      return {
        x: (projected.x * 0.5 + 0.5) * width,
        y: (0.5 - projected.y * 0.5) * height,
      }
    },
    setOnUpdate(callback) {
      onUpdate = callback
      render()
    },
    dispose() {
      disposed = true
      if (animRaf) cancelAnimationFrame(animRaf)
      observer.disconnect()
      disposeScene(scene)
    },
  }
}

// Geometry helpers shared by the lab-only components.
export { addBox, addCyl, addPinAnchor, addPlane, makeCanvasTexture, stdMat, disposeScene }
