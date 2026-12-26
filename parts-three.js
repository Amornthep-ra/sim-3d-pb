import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createBatch } from './mesh-batch.js'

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

function addSmdResistor(group, x, y, baseZ, rotZ = 0, code = '103', scale = 1) {
  const res = new THREE.Group()
  res.position.set(x, y, baseZ)
  res.rotation.z = rotZ
  res.scale.setScalar(scale)

  addBox(res, 2.2, 1.35, 0.55, 0, 0, 0.28, stdMat('#e4e4de', 0.55, 0.05), 0.05)
  addBox(res, 1.55, 1.32, 0.62, 0, 0, 0.32, stdMat('#1c2026', 0.42, 0.1), 0.05)
  addBox(res, 0.5, 1.42, 0.66, -1.0, 0, 0.33, bareMetal('#d4dade'), 0.06)
  addBox(res, 0.5, 1.42, 0.66, 1.0, 0, 0.33, bareMetal('#d4dade'), 0.06)

  if (code) {
    const tex = makeCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#edf2f7'
      ctx.font = 'bold 42px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(code, w / 2, h / 2 + 2)
    })
    addPlane(res, 1.45, 0.72, 0, 0, 0.65, new THREE.MeshBasicMaterial({ map: tex, transparent: true }))
  }

  group.add(res)
  return res
}

function addSmdLed(group, x, y, baseZ, rotZ = 0, tint = '#f4d35e', scale = 1) {
  const led = new THREE.Group()
  led.position.set(x, y, baseZ)
  led.rotation.z = rotZ
  led.scale.setScalar(scale)

  addBox(led, 2.1, 1.35, 0.55, 0, 0, 0.28, stdMat('#eceee8', 0.45), 0.06)
  addBox(led, 0.45, 1.4, 0.62, -0.95, 0, 0.31, bareMetal('#d2d8de'), 0.05)
  addBox(led, 0.45, 1.4, 0.62, 0.95, 0, 0.31, bareMetal('#d2d8de'), 0.05)
  const lensMat = physMat(tint, {
    roughness: 0.16,
    metalness: 0.02,
    clearcoat: 0.9,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  })
  const lens = addBox(led, 1.05, 0.95, 0.48, 0, 0, 0.68, lensMat, 0.12)
  led.userData.lensMat = lensMat
  led.userData.lensMesh = lens

  group.add(led)
  return led
}

function addSot23(group, x, y, baseZ, rotZ = 0) {
  const pkg = new THREE.Group()
  pkg.position.set(x, y, baseZ)
  pkg.rotation.z = rotZ

  const legMat = bareMetal('#cfd6dc')
  addBox(pkg, 2.9, 1.6, 1.05, 0, 0, 0.62, stdMat('#191d23', 0.45, 0.08), 0.1)
  addBox(pkg, 0.45, 0.85, 0.25, -0.95, -1.05, 0.16, legMat, 0.04)
  addBox(pkg, 0.45, 0.85, 0.25, 0.95, -1.05, 0.16, legMat, 0.04)
  addBox(pkg, 0.45, 0.85, 0.25, 0, 1.05, 0.16, legMat, 0.04)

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
  const holes = [[-7.2, 0.5], [7.2, 0.5]]

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', holes, 1.65)

  const frontTex = makeCanvasTexture(512, 725, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.fillStyle = '#f2f5f7'
    ctx.strokeStyle = '#f2f5f7'

    ctx.save()
    ctx.translate(px(7.4), py(9.8))
    ctx.rotate(Math.PI / 2)
    ctx.font = 'bold 46px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('LDR01', 0, -18)
    ctx.font = 'bold 26px Arial, sans-serif'
    ctx.fillText('Light Module', 0, 18)
    ctx.restore()

    ctx.font = 'bold 22px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('Gnd', px(-3.9), py(5.4))
    ctx.fillText('S', px(-1.6), py(5.4))
    ctx.fillText('VCC', px(0.9), py(5.4))

    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(px(-7.4), py(-5.6))
    ctx.lineTo(px(7.0), py(-5.6))
    ctx.moveTo(px(-5.4), py(-4.2))
    ctx.lineTo(px(-7.6), py(-5.6))
    ctx.lineTo(px(-5.4), py(-7.0))
    ctx.moveTo(px(5.0), py(-4.2))
    ctx.lineTo(px(7.2), py(-5.6))
    ctx.lineTo(px(5.0), py(-7.0))
    ctx.stroke()

    ctx.font = 'bold 24px Arial, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('Bright', px(-6.6), py(-4.1))
    ctx.textAlign = 'right'
    ctx.fillText('Dark', px(6.4), py(-4.1))

    ctx.font = 'bold 26px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('100%', px(-8.6), py(-8.6))
    ctx.fillText('0%', px(8.8), py(-8.6))

    const bx = px(6.6)
    const by = py(-10.8)
    ctx.beginPath()
    ctx.arc(bx, by, 26, 0, Math.PI * 2)
    ctx.fillStyle = '#e7fbf7'
    ctx.fill()
    ctx.fillRect(bx - 12, by + 18, 24, 16)
    ctx.strokeStyle = '#e7fbf7'
    ctx.lineWidth = 5
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.9 + (i / 5) * Math.PI * 1.1
      ctx.beginPath()
      ctx.moveTo(bx + Math.cos(a) * 34, by + Math.sin(a) * 34)
      ctx.lineTo(bx + Math.cos(a) * 46, by + Math.sin(a) * 46)
      ctx.stroke()
    }

    ctx.strokeStyle = '#f2f5f7'
    ctx.lineWidth = 4
    ctx.strokeRect(px(-8.4), py(-10.2), 3.6 * sx, 5.4 * sy)
    ctx.beginPath()
    ctx.arc(px(-0.2), py(-11.4), 3.5 * sx, 0, Math.PI * 2)
    ctx.stroke()
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  const backTex = makeCanvasTexture(512, 725, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.strokeStyle = 'rgba(72, 82, 95, 0.65)'
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cw * 0.5, ch * 0.28)
    ctx.lineTo(cw * 0.5, ch * 0.72)
    ctx.moveTo(cw * 0.41, ch * 0.28)
    ctx.lineTo(cw * 0.34, ch * 0.45)
    ctx.lineTo(cw * 0.34, ch * 0.74)
    ctx.moveTo(cw * 0.59, ch * 0.28)
    ctx.lineTo(cw * 0.66, ch * 0.45)
    ctx.lineTo(cw * 0.66, ch * 0.74)
    ctx.stroke()

    ctx.fillStyle = '#dce4ec'
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('LDR01', cw * 0.5, ch * 0.48)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('PRINCE BOT', cw * 0.5, ch * 0.55)
    ctx.fillText('VCC  S  GND', cw * 0.5, ch * 0.16)
  })
  addPlane(group, W, H, 0, 0, -T / 2 - 0.04, new THREE.MeshBasicMaterial({ map: backTex, transparent: true }), Math.PI)

  addJst20Connector(group, -1.6, 12.2, T / 2, 0)
  addSmdResistor(group, -6.6, -12.6, T / 2, Math.PI / 2, '103', 1.15)
  const pwrLed = addSmdLed(group, -3.8, -14.4, T / 2, 0, '#9bf5a8', 0.85)

  const ldrGroup = new THREE.Group()
  ldrGroup.position.set(-0.2, -11.4, T / 2)
  addCyl(ldrGroup, 0.28, 0.28, 1.4, -1.3, 0, 0.7, bareMetal('#d0d6dc'), 'z', 10)
  addCyl(ldrGroup, 0.28, 0.28, 1.4, 1.3, 0, 0.7, bareMetal('#d0d6dc'), 'z', 10)
  addCyl(ldrGroup, 2.75, 2.75, 2.1, 0, 0, 2.0, stdMat('#e8dfd1', 0.45, 0.05), 'z', 28)

  const ldrTex = makeCanvasTexture(256, 256, (ctx, cw, ch) => {
    ctx.fillStyle = '#e5dcd0'
    ctx.beginPath()
    ctx.arc(cw / 2, ch / 2, cw * 0.48, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#b9c0c7'
    ctx.beginPath()
    ctx.arc(cw / 2, ch / 2, cw * 0.44, -Math.PI * 0.35, Math.PI * 0.35)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cw / 2, ch / 2, cw * 0.44, Math.PI * 0.65, Math.PI * 1.35)
    ctx.fill()
    ctx.strokeStyle = '#8f3926'
    ctx.lineWidth = 14
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let r = 0; r < 5; r++) {
      const y = 52 + r * 38
      const x1 = r % 2 === 0 ? 52 : 204
      const x2 = r % 2 === 0 ? 204 : 52
      if (r === 0) ctx.moveTo(x1, y)
      else ctx.lineTo(x1, y)
      ctx.lineTo(x2, y)
    }
    ctx.stroke()
  })
  const ldrFace = new THREE.Mesh(
    new THREE.CircleGeometry(2.65, 28),
    new THREE.MeshStandardMaterial({ map: ldrTex, roughness: 0.25, metalness: 0.1 }),
  )
  ldrFace.position.set(0, 0, 3.08)
  ldrGroup.add(ldrFace)

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.72, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.35),
    physMat('#ffffff', {
      transparent: true,
      opacity: 0.28,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
  )
  dome.rotation.x = Math.PI / 2
  dome.position.set(0, 0, 1.9)
  ldrGroup.add(dome)

  // Dynamic ambient sun-beam halo reacting to light intensity slider!
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffe066',
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.6, 8.5, 24, 1, true), beamMat)
  beam.rotation.x = -Math.PI / 2
  beam.position.set(0, 0, 7.2)
  ldrGroup.add(beam)
  group.add(ldrGroup)

  for (const sx of [-3.6, -1.6, 0.4]) addSolderBlob(group, sx, 7.45, -T / 2, 0.72, -1)
  addSolderBlob(group, -1.5, -11.4, -T / 2, 0.75, -1)
  addSolderBlob(group, 1.1, -11.4, -T / 2, 0.75, -1)
  addPinAnchor(group, 'JST 2.0', -1.6, 14.8, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.updateSim = ({ light = 50, powered = false }) => {
    const t = THREE.MathUtils.clamp(light / 100, 0, 1)
    beam.visible = t > 0.06
    beamMat.opacity = t * 0.38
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
  const shape = new THREE.Shape()
  shape.moveTo(-31, -10)
  shape.lineTo(30.5, -10)
  shape.lineTo(33, -7.8)
  shape.lineTo(33, -4.4)
  shape.lineTo(30.5, -2.5)
  shape.lineTo(-9.5, -2.5)
  shape.quadraticCurveTo(-11.5, -2.5, -11.5, -0.5)
  shape.lineTo(-11.5, 0.5)
  shape.quadraticCurveTo(-11.5, 2.5, -9.5, 2.5)
  shape.lineTo(30.5, 2.5)
  shape.lineTo(33, 4.4)
  shape.lineTo(33, 7.8)
  shape.lineTo(30.5, 10)
  shape.lineTo(-31, 10)
  shape.lineTo(-33, 8)
  shape.lineTo(-33, -8)
  shape.closePath()

  const holes = [[-17.2, 6.2], [-17.2, -6.2]]
  for (const [hx, hy] of holes) {
    const hole = new THREE.Path()
    hole.absarc(hx, hy, 1.65, 0, Math.PI * 2, true)
    shape.holes.push(hole)
  }

  addPcb(group, shape, T, '#15191e', 0.07)

  const probeTex = makeCanvasTexture(768, 160, (ctx, cw, ch) => {
    const grad = ctx.createLinearGradient(0, 0, cw, ch)
    grad.addColorStop(0, '#dde3e9')
    grad.addColorStop(0.5, '#c6ced6')
    grad.addColorStop(1, '#d8dfe6')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, cw, ch)

    ctx.strokeStyle = 'rgba(255,255,255,0.22)'
    ctx.lineWidth = 2
    for (let i = 0; i < 16; i++) {
      ctx.beginPath()
      ctx.moveTo(0, i * 11)
      ctx.lineTo(cw, i * 11 + 8)
      ctx.stroke()
    }

    ctx.fillStyle = '#252b31'
    ctx.beginPath()
    ctx.arc(38, ch / 2, 24, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#9aa3ac'
    ctx.lineWidth = 4
    ctx.stroke()

    ctx.fillStyle = '#1c2127'
    for (let col = 0; col < 13; col++) {
      const vx = 104 + col * 48
      for (const vy of [ch * 0.28, ch * 0.72]) {
        ctx.beginPath()
        ctx.arc(vx, vy, 7.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  })
  const probeMat = new THREE.MeshStandardMaterial({
    map: probeTex,
    metalness: 0.42,
    roughness: 0.3,
    side: THREE.DoubleSide,
  })

  function makeProngShape(yOffset) {
    const ps = new THREE.Shape()
    ps.moveTo(-10.5, yOffset - 3.2)
    ps.lineTo(30.2, yOffset - 3.2)
    ps.lineTo(32.3, yOffset - 1.4)
    ps.lineTo(32.3, yOffset + 1.4)
    ps.lineTo(30.2, yOffset + 3.2)
    ps.lineTo(-10.5, yOffset + 3.2)
    ps.quadraticCurveTo(-12.2, yOffset + 3.2, -12.2, yOffset)
    ps.quadraticCurveTo(-12.2, yOffset - 3.2, -10.5, yOffset - 3.2)
    return ps
  }

  for (const yCenter of [6.25, -6.25]) {
    const pGeo = new THREE.ShapeGeometry(makeProngShape(yCenter))
    const pos = pGeo.attributes.position
    const uv = pGeo.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + 12.2) / 44.5, (pos.getY(i) - (yCenter - 3.2)) / 6.4)
    }
    const frontProng = new THREE.Mesh(pGeo, probeMat)
    frontProng.position.z = T / 2 + 0.06
    group.add(frontProng)

    const backMesh = new THREE.Mesh(pGeo, probeMat)
    backMesh.position.z = -T / 2 - 0.06
    group.add(backMesh)
  }

  // Translucent cyan water-film overlay rising along probe tips with moisture %
  const wetMat = physMat('#38bdf8', {
    transparent: true,
    opacity: 0.38,
    roughness: 0.1,
    clearcoat: 1.0,
    depthWrite: false,
  })
  const wetOverlay = new THREE.Mesh(new THREE.BoxGeometry(36, 18.2, T + 0.9), wetMat)
  wetOverlay.position.set(15, 0, 0)
  group.add(wetOverlay)

  const headW = 24
  const headH = 20
  const frontTex = makeCanvasTexture(512, 426, (ctx) => {
    ctx.clearRect(0, 0, 512, 426)
    ctx.fillStyle = '#f2f5f7'
    ctx.font = 'bold 42px Arial, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('Soil01', 28, 52)
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.fillText('moisture', 28, 92)

    ctx.save()
    ctx.translate(230, 345)
    ctx.rotate(-Math.PI / 2)
    ctx.font = 'bold 24px Arial, sans-serif'
    ctx.fillText('Analog Only', -55, 0)
    ctx.restore()

    ctx.save()
    ctx.translate(205, 195)
    ctx.rotate(-Math.PI / 2)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('GND', -100, 0)
    ctx.fillText('VCC', 22, 0)
    ctx.restore()

    ctx.font = 'bold 22px monospace'
    ctx.fillText('R2', 428, 170)
  })
  addPlane(group, headW, headH, -21, 0, T / 2 + 0.05, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  const backHeadTex = makeCanvasTexture(512, 426, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.strokeStyle = 'rgba(72,82,95,0.6)'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(cw * 0.35, ch * 0.5)
    ctx.lineTo(cw * 0.72, ch * 0.3)
    ctx.moveTo(cw * 0.35, ch * 0.62)
    ctx.lineTo(cw * 0.72, ch * 0.7)
    ctx.stroke()
    ctx.fillStyle = '#d8e0e8'
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Soil01', cw * 0.5, ch * 0.45)
    ctx.font = 'bold 22px monospace'
    ctx.fillText('PRINCE BOT', cw * 0.5, ch * 0.57)
  })
  addPlane(group, headW, headH, -21, 0, -T / 2 - 0.05, new THREE.MeshBasicMaterial({ map: backHeadTex, transparent: true }), Math.PI)

  addJst20Connector(group, -29.2, 0.2, T / 2, Math.PI / 2)
  addSot23(group, -19.2, 0.2, T / 2, 0)
  addSmdResistor(group, -14.8, 0.2, T / 2, Math.PI / 2, '103', 1.05)
  addSmdResistor(group, -30.0, -6.9, T / 2, Math.PI / 2, '103', 0.95)
  const pwrLed = addSmdLed(group, -27.5, -6.9, T / 2, Math.PI / 2, '#f5d96b', 0.95)
  addSmdResistor(group, -25.0, -6.9, T / 2, Math.PI / 2, '201', 0.95)

  for (const sy of [-1.8, 0.2, 2.2]) addSolderBlob(group, -24.5, sy, -T / 2, 0.7, -1)
  addPinAnchor(group, 'JST 2.0', -31.8, 0.2, T / 2 + 2.55, {
    exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.updateSim = ({ moisture = 35, powered = false }) => {
    const t = THREE.MathUtils.clamp(moisture / 100, 0, 1)
    wetOverlay.visible = t > 0.04
    wetOverlay.scale.x = Math.max(0.05, t)
    wetOverlay.position.x = 33 - (36 * t) / 2
    wetMat.opacity = 0.14 + t * 0.34
    pwrLed.userData.lensMat.emissive.set(powered ? '#22c55e' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 2.2 : 0
  }

  return group
}

// ---------- 3. Mini Submersible Water Pump 3-6V (Clean Connectable Leads + Live Water Stream!) ----------

function buildWaterPump() {
  const group = new THREE.Group()

  const creamPlastic = physMat('#ece6ce', {
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.42,
    clearcoatRoughness: 0.2,
    transparent: true,
    opacity: 0.91,
  })
  const solidCream = stdMat('#e4ddc2', 0.32, 0.02)
  const innerCoreMat = stdMat('#5d646b', 0.6, 0.35)
  const wireBlack = stdMat('#191c22', 0.42, 0.04)
  const wireRed = stdMat('#dc2626', 0.4, 0.04)
  const copperMat = bareMetal('#d4955e')

  // Inner spinning motor core visible softly through translucent housing
  const impellerCore = addCyl(group, 8.6, 8.6, 23, -2, 0, 0, innerCoreMat, 'x', 24)

  // Main cylindrical pump housing (along X axis)
  addCyl(group, 11.4, 11.4, 28, -3, 0, 0, creamPlastic, 'x', 36)
  addCyl(group, 12.1, 12.1, 9.5, 14.2, 0, 0, solidCream, 'x', 36)
  addCyl(group, 12.3, 12.3, 1.0, 9.6, 0, 0, solidCream, 'x', 36)
  addCyl(group, 11.6, 11.6, 1.1, -16.8, 0, 0, solidCream, 'x', 36)

  // Rear potted end cap (-X)
  addCyl(group, 10.6, 10.6, 0.8, -17.3, 0, 0, stdMat('#ded7bc', 0.38, 0.02), 'x', 32)
  addCyl(group, 2.2, 2.5, 1.8, -18.0, -1.2, 0, stdMat('#d5ceaf', 0.42), 'x', 16)

  // Front impeller end cap (+X) with intake hole & alignment nubs
  addCyl(group, 4.4, 4.4, 1.2, 19.0, 0, 0, stdMat('#c8c1a8', 0.55), 'x', 24)
  addCyl(group, 3.0, 3.0, 1.4, 19.2, 0, 0, stdMat('#3c403e', 0.85), 'x', 20)
  addBox(group, 1.4, 1.6, 1.6, 19.3, 8.8, 0, solidCream, 0.2)
  addBox(group, 1.4, 1.6, 1.6, 19.3, -8.8, 0, solidCream, 0.2)

  // Top outlet nozzle cylinder (+Y)
  addCyl(group, 3.7, 4.2, 12.5, 14.0, 16.0, 0, solidCream, 'y', 24)
  addCyl(group, 2.5, 2.5, 3.0, 14.0, 21.0, 0, stdMat('#333638', 0.9), 'y', 20)

  // Side mounting clip block
  addBox(group, 21.5, 10.5, 5.2, -2.5, -5.2, 9.8, solidCream, 0.55)
  addBox(group, 21.5, 2.2, 1.8, -2.5, -0.5, 12.0, stdMat('#d8d0b2', 0.38), 0.25)

  // Clean, straight usable lead-out cable splitting neatly to Red (+) and Black (-) terminals!
  const leadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-18.4, -1.2, 0),
    new THREE.Vector3(-24.5, -1.2, 0),
    new THREE.Vector3(-28.0, -1.2, 0),
  ])
  group.add(new THREE.Mesh(new THREE.TubeGeometry(leadCurve, 12, 1.1, 10, false), wireBlack))

  const redLead = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-27.8, -1.2, 0),
    new THREE.Vector3(-31.5, 1.8, 0),
    new THREE.Vector3(-35.0, 2.4, 0),
  ])
  const blkLead = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-27.8, -1.2, 0),
    new THREE.Vector3(-31.5, -4.2, 0),
    new THREE.Vector3(-35.0, -4.8, 0),
  ])
  group.add(new THREE.Mesh(new THREE.TubeGeometry(redLead, 14, 0.65, 8, false), wireRed))
  group.add(new THREE.Mesh(new THREE.TubeGeometry(blkLead, 14, 0.65, 8, false), wireBlack))
  addCyl(group, 0.34, 0.34, 3.0, -36.5, 2.4, 0, copperMat, 'x', 8)
  addCyl(group, 0.34, 0.34, 3.0, -36.5, -4.8, 0, copperMat, 'x', 8)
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

  group.userData.updateSim = ({ active = false, pouringToPot = false, phase = 0 }) => {
    waterGroup.visible = active && !pouringToPot
    if (active) {
      impellerCore.rotation.x = phase * 10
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
  const holes = [[-7.2, -3.2], [7.2, -3.2]]

  addChamferedPcb(group, W, H, T, 2.0, '#14171c', holes, 1.65)

  const frontTex = makeCanvasTexture(512, 978, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    const sx = cw / W
    const sy = ch / H
    const px = x => (x + W / 2) * sx
    const py = y => (H / 2 - y) * sy

    ctx.fillStyle = '#f2f5f7'
    ctx.save()
    ctx.translate(px(-7.4), py(-13.8))
    ctx.rotate(-Math.PI / 2)
    ctx.font = 'bold 42px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('DHT', 0, -14)
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.fillText('Sensor', 0, 22)
    ctx.restore()

    ctx.font = 'bold 24px Arial, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText('Temp', px(9.6), py(-14.6))
    ctx.fillText('Humidity', px(9.6), py(-16.4))
    ctx.fillText('Sensor', px(9.6), py(-18.2))

    ctx.font = 'bold 24px monospace'
    ctx.textAlign = 'left'
    ctx.fillText('R1', px(2.4), py(-1.2))
    ctx.fillText('D1', px(2.4), py(-4.2))
    ctx.fillText('R2', px(2.4), py(-7.2))

    const ix = px(8.0)
    const iy = py(15.2)
    ctx.fillStyle = '#f2f5f7'
    ctx.beginPath()
    ctx.arc(ix, iy + 20, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(ix - 8, iy - 30, 16, 46)
    ctx.fillStyle = '#14171c'
    ctx.beginPath()
    ctx.arc(ix, iy + 20, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(ix - 3, iy - 22, 6, 36)
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  const backTex = makeCanvasTexture(512, 978, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.strokeStyle = 'rgba(72,82,95,0.65)'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(cw * 0.38, ch * 0.38)
    ctx.lineTo(cw * 0.38, ch * 0.72)
    ctx.moveTo(cw * 0.5, ch * 0.38)
    ctx.lineTo(cw * 0.5, ch * 0.72)
    ctx.moveTo(cw * 0.62, ch * 0.38)
    ctx.lineTo(cw * 0.62, ch * 0.72)
    ctx.stroke()

    ctx.fillStyle = '#dde5ee'
    ctx.font = 'bold 38px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('DHT11', cw * 0.5, ch * 0.52)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('PRINCE BOT', cw * 0.5, ch * 0.57)
    ctx.fillText('VCC  S  GND', cw * 0.5, ch * 0.85)
  })
  addPlane(group, W, H, 0, 0, -T / 2 - 0.04, new THREE.MeshBasicMaterial({ map: backTex, transparent: true }), Math.PI)

  addJst20Connector(group, -0.5, -16.2, T / 2, Math.PI)
  addSmdResistor(group, -0.5, -1.2, T / 2, 0, '102', 1.1)
  const pwrLed = addSmdLed(group, -0.5, -4.2, T / 2, 0, '#eef5e0', 1.1)
  addSmdResistor(group, -0.5, -7.2, T / 2, 0, '102', 1.1)

  const dht = new THREE.Group()
  dht.position.set(-0.5, 11.4, T / 2)
  const blueMat = stdMat('#0e92e8', 0.34, 0.04)
  const darkInterior = stdMat('#11262e', 0.85, 0.05)
  const greenInner = stdMat('#1f6b4b', 0.65, 0.1)
  const legMat = bareMetal('#d4dade')

  const bw = 12.6
  const bh = 15.6
  const bd = 5.6

  addBox(dht, bw - 1.6, bh - 1.6, bd - 1.2, 0, 0, 0.8 + (bd - 1.2) / 2, darkInterior, 0.1)
  addBox(dht, bw - 3.6, bh - 4.2, 0.8, 0, 0, 2.8, greenInner, 0.05)
  addBox(dht, bw, bh, 1.3, 0, 0, 1.35, blueMat, 0.25)
  addBox(dht, 1.4, bh, bd, -bw / 2 + 0.7, 0, 0.8 + bd / 2, blueMat, 0.25)
  addBox(dht, 1.4, bh, bd, bw / 2 - 0.7, 0, 0.8 + bd / 2, blueMat, 0.25)
  addBox(dht, bw, 1.5, bd, 0, bh / 2 - 0.75, 0.8 + bd / 2, blueMat, 0.25)
  addBox(dht, bw, 1.5, bd, 0, -bh / 2 + 0.75, 0.8 + bd / 2, blueMat, 0.25)

  for (let i = 0; i < 3; i++) {
    addBox(dht, 1.25, bh - 1.0, 1.35, -3.15 + i * 3.15, 0, 0.8 + bd - 0.68, blueMat, 0.14)
  }
  for (let j = 0; j < 4; j++) {
    const gy = -4.6 + j * 3.05
    addBox(dht, bw - 0.8, 1.2, 1.35, 0, gy, 0.8 + bd - 0.68, blueMat, 0.14)
    addBox(dht, 0.24, 1.5, 2.2, -bw / 2 + 0.04, gy, 4.7, darkInterior, 0.02)
    addBox(dht, 0.24, 1.5, 2.2, bw / 2 - 0.04, gy, 4.7, darkInterior, 0.02)
  }

  for (let i = 0; i < 4; i++) {
    const lx = -3.81 + i * 2.54
    addBox(dht, 0.58, 2.2, 0.52, lx, -bh / 2 - 0.9, 2.45, legMat, 0.04)
    addBox(dht, 0.58, 0.55, 2.6, lx, -bh / 2 - 1.85, 1.3, legMat, 0.04)
    addCyl(dht, 0.82, 0.95, 0.32, lx, -bh / 2 - 1.85, 0.15, legMat, 'z', 12)
  }
  group.add(dht)

  for (const sx of [-2.5, -0.5, 1.5]) addSolderBlob(group, sx, -11.4, -T / 2, 0.72, -1)
  for (let i = 0; i < 4; i++) addSolderBlob(group, -4.31 + i * 2.54, 1.75, -T / 2, 0.72, -1)
  addPinAnchor(group, 'JST 2.0', -0.5, -18.8, T / 2 + 2.55, {
    exitDir: [0, -1, 0], rowAxis: [-1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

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
  const statusLed = addSmdLed(group, -1.6, -10.2, T / 2, 0, '#9cf5c4', 1.25)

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

  const activeLed = addSmdLed(group, 8.2, -9.2, T / 2, 0, '#facc15', 1.2)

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
  const W = 54
  const H = 18
  const T = 1.6
  const holes = [[-23.5, 0], [23.5, 0]]

  addChamferedPcb(group, W, H, T, 2.0, '#132138', holes, 1.55)

  const frontTex = makeCanvasTexture(768, 256, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.fillStyle = '#e2eeff'
    ctx.font = 'bold 28px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('LINE TRACKER 5-CH  ·  NKP_V2', cw * 0.5, 34)
    ctx.font = 'bold 22px monospace'
    for (let i = 0; i < 5; i++) {
      const x = cw * (0.2 + i * 0.15)
      ctx.fillText(`S${i + 1}`, x, ch - 18)
    }
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  // 5 reflective TCRT5000 IR emitter/receiver pairs + 5 live green indicator LEDs
  const irBodyMat = stdMat('#11161d', 0.45, 0.1)
  const irBlueMat = stdMat('#1d4ed8', 0.25, 0.15)
  const irBlackMat = stdMat('#070a0f', 0.2, 0.2)
  const ledMats = []
  for (let i = 0; i < 5; i++) {
    const sx = -16 + i * 8
    addBox(group, 5.4, 7.2, 3.6, sx, -1.6, T / 2 + 1.8, irBodyMat, 0.4)
    addCyl(group, 1.15, 1.15, 0.9, sx, -3.4, T / 2 + 3.8, irBlueMat, 'z', 14)
    addCyl(group, 1.15, 1.15, 0.9, sx, 0.2, T / 2 + 3.8, irBlackMat, 'z', 14)
    const led = addSmdLed(group, sx, 4.8, T / 2, 0, '#4ade80', 0.95)
    ledMats.push(led.userData.lensMat)
  }

  // JST 2.0 3-pin connector on top edge
  addJst20Connector(group, 0, 7.6, T / 2, 0)
  addPinAnchor(group, 'JST 2.0', 0, 10.2, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.updateSim = ({ linePos = 50, powered = false }) => {
    const norm = THREE.MathUtils.clamp(linePos / 100, 0, 1) * 4
    ledMats.forEach((mat, i) => {
      const dist = Math.abs(norm - i)
      const hit = powered && dist < 0.85
      mat.emissive.set(hit ? '#22c55e' : '#000000')
      mat.emissiveIntensity = hit ? Math.max(0.8, 2.8 - dist * 2) : 0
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
  const holes = [[-9.2, -9.8], [9.2, -9.8]]

  addChamferedPcb(group, W, H, T, 2.2, '#2d1c5a', holes, 1.5)

  const frontTex = makeCanvasTexture(512, 550, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.fillStyle = '#f3e8ff'
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('TCS34725', cw * 0.5, ch * 0.16)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('RGB COLOR', cw * 0.5, ch * 0.88)
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  // Optical glass RGB photodiode package in center
  addBox(group, 5.4, 5.4, 1.4, 0, -2.5, T / 2 + 0.7, stdMat('#1b1f27', 0.35, 0.25), 0.35)
  addBox(group, 3.6, 3.6, 0.5, 0, -2.5, T / 2 + 1.5, physMat('#7dd3fc', {
    roughness: 0.08, metalness: 0.15, clearcoat: 1,
  }), 0.15)

  // Warm-white illumination LED beside optical sensor
  const whiteLed = addSmdLed(group, 6.2, -2.5, T / 2, 0, '#fef9c3', 1.25)

  // Live sensed-color optical preview ring around the sensor
  const haloMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: new THREE.Color('#ef4444'),
    emissiveIntensity: 0.35,
    roughness: 0.25,
    transparent: true,
    opacity: 0.88,
  })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.75, 12, 28), haloMat)
  ring.position.set(0, -2.5, T / 2 + 1.4)
  group.add(ring)

  addJst20Connector(group, 0, 9.6, T / 2, 0)
  addPinAnchor(group, 'JST 2.0', 0, 12.2, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.updateSim = ({ r = 220, g = 60, b = 60, powered = false }) => {
    const hex = new THREE.Color(
      THREE.MathUtils.clamp(r / 255, 0, 1),
      THREE.MathUtils.clamp(g / 255, 0, 1),
      THREE.MathUtils.clamp(b / 255, 0, 1),
    )
    haloMat.color.copy(hex)
    haloMat.emissive.copy(hex)
    haloMat.emissiveIntensity = powered ? 1.8 : 0.25
    whiteLed.userData.lensMat.emissive.set(powered ? '#fef08a' : '#000000')
    whiteLed.userData.lensMat.emissiveIntensity = powered ? 2.4 : 0
  }
  return group
}

// ---------- 14. MPU6050 6-Axis IMU / Gyro Sensor (NKP_V2) ----------

function buildImuSensor() {
  const group = new THREE.Group()
  const W = 28
  const H = 30
  const T = 1.6
  const holes = [[-10.2, -10.8], [10.2, -10.8]]

  addChamferedPcb(group, W, H, T, 2.2, '#144fa6', holes, 1.55)

  const frontTex = makeCanvasTexture(512, 550, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.fillStyle = '#eff6ff'
    ctx.strokeStyle = '#eff6ff'
    ctx.font = 'bold 34px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('MPU6050', cw * 0.5, ch * 0.16)
    ctx.font = 'bold 22px monospace'
    ctx.fillText('IMU GYRO 6-AXIS', cw * 0.5, ch * 0.89)
    // X / Y axis arrows on silkscreen
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(cw * 0.24, ch * 0.64)
    ctx.lineTo(cw * 0.44, ch * 0.64)
    ctx.moveTo(cw * 0.24, ch * 0.64)
    ctx.lineTo(cw * 0.24, ch * 0.44)
    ctx.stroke()
    ctx.font = 'bold 26px monospace'
    ctx.fillText('X', cw * 0.48, ch * 0.66)
    ctx.fillText('Y', cw * 0.24, ch * 0.40)
  })
  addPlane(group, W, H, 0, 0, T / 2 + 0.04, new THREE.MeshBasicMaterial({ map: frontTex, transparent: true }))

  // Center QFN-24 MEMS Gyro IC
  addBox(group, 6.2, 6.2, 1.4, 0, -2.5, T / 2 + 0.7, stdMat('#161b22', 0.4, 0.22), 0.3)
  const pwrLed = addSmdLed(group, 7.6, -2.5, T / 2, 0, '#4ade80', 1.0)

  // Floating 3D attitude indicator gimbal tilting live with Pitch/Roll/Yaw
  const gimbal = new THREE.Group()
  gimbal.position.set(0, -2.5, T / 2 + 4.4)
  const ringMat = stdMat('#38bdf8', 0.25, 0.5, { emissive: new THREE.Color('#0284c7'), emissiveIntensity: 0.7 })
  const needleMat = stdMat('#f97316', 0.25, 0.3, { emissive: new THREE.Color('#ea580c'), emissiveIntensity: 0.6 })
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.45, 10, 28), ringMat)
  const arrowMesh = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.6, 12), needleMat)
  arrowMesh.position.set(0, 3.2, 0)
  gimbal.add(ringMesh, arrowMesh)
  group.add(gimbal)

  addJst20Connector(group, 0, 10.6, T / 2, 0)
  addPinAnchor(group, 'JST 2.0', 0, 13.2, T / 2 + 2.55, {
    exitDir: [0, 1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.updateSim = ({ pitch = 0, roll = 0, yaw = 0, powered = false }) => {
    gimbal.rotation.set(
      THREE.MathUtils.degToRad(pitch),
      THREE.MathUtils.degToRad(roll),
      THREE.MathUtils.degToRad(-yaw),
      'YXZ',
    )
    pwrLed.userData.lensMat.emissive.set(powered ? '#22c55e' : '#000000')
    pwrLed.userData.lensMat.emissiveIntensity = powered ? 2.4 : 0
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
  return centerPartGroup(build())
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
