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

// Lights an SMD LED in `color`, or turns it off. The lens darkens under its own light,
// otherwise the lit colour washes out to white.
function lightSmdLed(led, color, intensity = 1.1) {
  const { lensMat } = led.userData
  lensMat.userData.unlit ??= lensMat.color.clone()
  if (color) lensMat.color.set(color).multiplyScalar(0.3)
  else lensMat.color.copy(lensMat.userData.unlit)
  lensMat.emissive.set(color || '#000000')
  lensMat.emissiveIntensity = color ? intensity : 0
}

// Gull-wing chip with its pins along the top and bottom edges.
function addSoic(group, x, y, baseZ, rotZ = 0, { pins = 8, marking = '', code = '' } = {}) {
  const ic = new THREE.Group()
  ic.position.set(x, y, baseZ)
  ic.rotation.z = rotZ
  const perSide = pins / 2
  const width = perSide * 1.27 + 0.1

  const batch = createBatch(ic)
  batch.box('plastic', '#1d2024', 0, 0, width, 4, 0.12, 1.4, { r: 0.12 })
  batch.cylinder('matte', '#0f1114', 0.55 - width / 2, -1.35, 0.3, 1.5, 0.03, { seg: 14 })
  const leg = [[1.9, 0.75], [1.9, 0.95], [2.3, 0.95], [2.5, 0.22], [3, 0.22], [3, 0], [2.36, 0], [2.18, 0.75]]
  for (let i = 0; i < perSide; i++) {
    const lx = (i - (perSide - 1) / 2) * 1.27
    for (const turn of [0, Math.PI]) {
      batch.add('metal', '#d2d8de', extrudeAcross(leg, 0.44), lx, 0, 0, turn)
      batch.box('metal', '#c6cdd2', lx, turn ? -2.75 : 2.75, 0.62, 1.1, 0, 0.09)
    }
  }
  batch.flush()

  if (marking) {
    const map = makeCanvasTexture(256, 160, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#aeb7c2'
      ctx.font = 'bold 44px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(marking, w / 2, h / 2)
      ctx.font = '28px monospace'
      ctx.fillText(code, w / 2, h / 2 + 42)
    })
    addPlane(ic, 4.4, 2.75, 0, 0, 1.55, new THREE.MeshBasicMaterial({ map, transparent: true }))
  }
  group.add(ic)
  return ic
}

function circleOutline(x, y, radius, segments = 28) {
  return Array.from({ length: segments }, (_, i) => {
    const angle = i / segments * Math.PI * 2
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)]
  })
}

// Green screw terminal with its wire openings towards +x. `poles` are the screw y positions.
function addScrewTerminal(group, x, y, baseZ, poles, length) {
  const term = new THREE.Group()
  term.position.set(x, y, baseZ)
  const batch = createBatch(term)
  const green = '#2fa84c'
  const shade = '#1c7434'

  // Foot with a step on the wire side, then a slab with one well for each screw.
  const profile = [[-4.7, 0], [4.7, 0], [4.7, 5.9], [4.1, 6.4], [-4.7, 6.4]]
  batch.add('plastic', green, extrudeAcross(profile, length).rotateZ(-Math.PI / 2))
  batch.add('plastic', green, new THREE.ExtrudeGeometry(outlineShape([
    [-4.5, -length / 2], [4, -length / 2], [4, length / 2], [-4.5, length / 2],
  ], poles.map(py => roundHole(-0.2, py, 2.55))), {
    depth: 2.95, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelOffset: -0.2, bevelSegments: 2, curveSegments: 20,
  }), 0, 0, 6.4)
  batch.box('plastic', green, -1.6, length / 2 + 0.3, 2.2, 0.7, 2.4, 5.4)

  for (const py of poles) {
    batch.cylinder('matte', shade, -0.2, py, 2.5, 6.42, 0.05)
    batch.lathe('metal', '#c3ced6', -0.2, py, 6.45, [[2.2, 0], [2.2, 1.3], [1.9, 1.75], [0, 1.95]], 26)
    for (const turn of [0.5, 0.5 + Math.PI / 2]) {
      batch.box('matte', '#4b555d', -0.2, py, 2.7, 0.5, 7.9, 0.56, { rz: turn })
    }
    batch.box('matte', '#101712', 4.7, py, 0.12, 3.5, 1.3, 3.7)
    batch.box('metal', '#aeb8bf', 4.74, py, 0.12, 2.5, 1.5, 0.7)
  }
  for (let i = 1; i < poles.length; i++) {
    batch.box('matte', shade, 4.7, (poles[i - 1] + poles[i]) / 2, 0.1, 0.22, 0, 5.8)
  }
  batch.flush()
  group.add(term)
  return term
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

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', [[-2.0, 7.2], [-2.0, -7.2]], 1.75)

  addSilkscreen(group, W, H, T, pen => {
    pen.text('WT02', -10.6, 9.4, 1.9)
    pen.text('water temp', -15.7, 7, 1.2, { align: 'left' })
    pen.text('module', -15.7, 5, 1.2, { align: 'left' })
    pen.text('VCC', -6.7, 2.3, 0.85, { turn: -90 })
    pen.text('GND', -6.7, -3.2, 0.85, { turn: -90 })
    pen.frame(-4.8, -0.5, 2.2, 5, 0.16)
    pen.frame(0.8, -0.5, 2.2, 5, 0.16)
    pen.text('R1', -4.8, -4, 0.8)
    pen.text('D1', -2, -4, 0.8)
    pen.text('R2', 0.8, -4, 0.8)
    pen.text('Digital Only', -15.9, -6.4, 0.95, { align: 'left' })
    pen.text('DS18B20', -10.4, -10.2, 1.4)
    pen.text('Signal', 15.5, 6.6, 1.25, { turn: 90 })
    pen.text('VCC', 15.5, 0, 1.25, { turn: 90 })
    pen.text('GND', 15.5, -6.3, 1.25, { turn: 90 })
  })
  addSilkscreen(group, W, H, T, pen => {
    pen.text('WT02', 0.6, 2, 1.9)
    pen.text('DS18B20', 0.6, -0.8, 1.2)
    pen.text('PRINCE BOT', 0.6, -3, 0.85)
    pen.text('VCC', -11.2, 1.5, 0.8)
    pen.text('S', -11.2, -0.5, 0.8)
    pen.text('GND', -11.2, -2.5, 0.8)
    pen.text('Signal', 12.8, 6, 0.9)
    pen.text('VCC', 12.8, 0, 0.9)
    pen.text('GND', 12.8, -6, 0.9)
  }, { side: -1 })

  addJst20Connector(group, -13.2, -0.5, T / 2, Math.PI / 2)
  addSmdResistor(group, -4.8, -0.5, T / 2, Math.PI / 2, '102', 1.15)
  const pwrLed = addSmdLed(group, -2.0, -0.5, T / 2, Math.PI / 2, '#f2f5dc', 1.15)
  addSmdResistor(group, 0.8, -0.5, T / 2, Math.PI / 2, '103', 1.15)
  addScrewTerminal(group, 8.6, 0, T / 2, [6, 0, -6], 19.2)

  // Probe lead: three wires into the heat-shrink, then the sealed steel tube
  const batch = createBatch(group)
  const axis = T / 2 + 2.6
  for (const [tint, side] of [['#f5c518', 1], ['#dc2626', 0], ['#1b1f25', -1]]) {
    batch.add('plastic', tint, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(12.6, side * 6, T / 2 + 3.2),
      new THREE.Vector3(14.6, side * 5.8, T / 2 + 3.2),
      new THREE.Vector3(19.4, side * 3.4, axis + 0.3),
      new THREE.Vector3(24.4, side * 0.8, axis),
    ]), 24, 0.72, 10, false))
  }
  const along = (profile, seg) => latheGeometry(profile, seg).rotateY(Math.PI / 2)
  batch.add('matte', '#1b1e23', along([[0, 0], [1.75, 0], [1.95, 0.5], [1.95, 5.2], [2.5, 6.2], [2.5, 8.2], [2.35, 8.4]], 24), 22.6, 0, axis)
  const tube = [[2.35, 0], [2.35, 1.6], [2.18, 1.9], [2.18, 2.2], [2.35, 2.5], [2.35, 15.7]]
  for (let i = 1; i <= 7; i++) {
    const angle = i / 7 * Math.PI / 2
    tube.push([2.35 * Math.cos(angle), 15.7 + 2.3 * Math.sin(angle)])
  }
  tube.at(-1)[0] = 0
  batch.add('metal', '#d4dce3', along(tube, 32), 30.5, 0, axis)
  for (const sy of [-2.5, -0.5, 1.5]) addBackJoint(batch, -8.45, sy, T)
  for (const sy of [6, 0, -6]) addBackJoint(batch, 8.6, sy, T, 1.1)
  batch.flush()

  // Live thermal glow collar on the stainless probe tip reflecting water temp °C
  const thermalMat = stdMat('#38bdf8', 0.25, 0.2, {
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.85,
  })
  addCyl(group, 2.52, 2.52, 2.6, 43.2, 0, axis, thermalMat, 'x', 24)

  addPinAnchor(group, 'JST 2.0', -15.8, -0.5, T / 2 + 2.55, {
    exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 2.0,
  })

  group.userData.frame = { origin: new THREE.Vector3(15.735, 0, 4.69625), size: new THREE.Vector3(65.63, 24.16, 12.3575) }
  group.userData.updateSim = ({ waterTemp = 26, powered = false }) => {
    const t = THREE.MathUtils.clamp((waterTemp - 5) / 85, 0, 1)
    const color = new THREE.Color().setHSL(0.58 - t * 0.56, 0.9, 0.55)
    thermalMat.color.copy(color)
    thermalMat.emissive.copy(color)
    lightSmdLed(pwrLed, powered && '#22c55e')
  }

  return group
}

// ---------- 6. IR Infrared Sensor (MH-Sensor-Series — Front & Back, Interactive Trimpot + LEDs!) ----------

function buildIrSensor() {
  const group = new THREE.Group()
  const W = 32
  const H = 14.5
  const T = 1.6
  const pinY = [3.81, 1.27, -1.27, -3.81]
  const pinNames = ['VCC', 'GND', 'DO', 'AO']
  const potHoles = [[-1.8, 3], [2.2, 3], [0.2, 0.6]]

  addChamferedPcb(group, W, H, T, 0.25, '#073763', [[9.4, 0]], 1.55)

  addSilkscreen(group, W, H, T, pen => {
    pen.frame(-13.4, 1.4, 2.5, 2.6)
    pen.frame(-13.4, -1.4, 2.5, 2.6)
    pen.text('+', -13.4, 3.5, 1.5)
    pen.text('-', -13.4, -3.5, 1.5)
    for (let i = 0; i < 4; i++) pen.frame(-7.8, 4.3 - i * 2.85, 4.6, 1.9, 0.14)
    pen.frame(0.2, 3, 7.5, 7.5)
    pen.frame(5.2, 3.2, 1.9, 4.4, 0.14)
    pen.frame(5.2, -3.4, 1.9, 4.4, 0.14)
    pen.frame(9.1, 3.7, 4.6, 2.1, 0.14)
    pen.frame(9.1, -3.7, 4.6, 2.1, 0.14)
    pen.text('PWR-LED', 9, 6, 0.95)
    pen.text('DO-LED', 9, -6, 0.95)
    pinNames.forEach((name, i) => pen.text(name, 12.3, pinY[i], 0.7, { turn: -90 }))
  })
  const trace = '#10508c'
  addSilkscreen(group, W, H, T, pen => {
    pen.line([[14.5, 3.81], [10.4, 3.81], [8.6, 5.6], [-10.6, 5.6], [-13.4, 1.4]], 0.34, trace)
    pen.line([[14.5, -3.81], [10.6, -3.81], [9, -5.5], [-3, -5.5], [-5, -3.6], [-11.2, -3.6], [-13.4, -1.4]], 0.34, trace)
    pen.line([[14.5, -1.27], [11.4, -2.4], [9.6, -4], [4.4, -4]], 0.34, trace)
    pen.line([[2.2, 3], [5.4, 3], [6.8, 1.7]], 0.34, trace)
    pen.disc(4.4, -4, 0.42, trace)
    pen.disc(6.8, 1.7, 0.42, trace)
    pen.text('MH-Sensor-Series', -1.6, -1.4, 1.25)
    pinNames.forEach((name, i) => pen.text(name, 12.3, pinY[i], 0.7, { turn: 90 }))
  }, { side: -1 })

  const batch = createBatch(group)
  const top = T / 2

  // Bent leads of the infrared receiver, soldered from the front
  for (const ly of [1.4, -1.4]) {
    batch.box('metal', '#d4dade', -15.4, ly, 4.4, 0.5, top + 1.95, 0.5)
    batch.box('metal', '#d4dade', -13.4, ly, 0.5, 0.5, top, 2.4)
    batch.lathe('metal', '#d6dce2', -13.4, ly, top, [[1, 0], [0.92, 0.14], [0.5, 0.5], [0, 0.7]], 14)
    addBackJoint(batch, -13.4, ly, T, 0.85)
  }
  for (const vy of [5.4, -5.4]) {
    batch.cylinder('metal', '#c9cfd4', -13.4, vy, 1.05, top, 0.06)
    batch.cylinder('metal', '#c9cfd4', -13.4, vy, 1.05, -top - 0.06, 0.06)
  }

  // Right-angle header: one plastic segment for each pin
  pinY.forEach(py => {
    batch.box('plastic', '#1b1f25', 14.7, py, 2.5, 2.5, top, 2.6, { r: 0.35 })
    batch.box('metal', '#d4dade', 20.2, py, 9, 0.64, top + 0.98, 0.64)
    addBackJoint(batch, 14.5, py, T, 0.9)
  })
  for (const [px, py] of potHoles) addBackJoint(batch, px, py, T, 0.8)

  // Trimmer: blue cube with a moulded dial
  batch.box('plastic', '#1b5fb8', 0.2, 3, 7, 7, top, 4.5, { r: 0.25, seg: 2 })
  batch.flush()

  for (let i = 0; i < 4; i++) addSmdResistor(group, -7.8, 4.3 - i * 2.85, top, 0, '102', 0.95)
  addSoic(group, 0.2, -4, top, 0, { marking: 'LM393', code: '24M9E' })
  addSmdResistor(group, 5.2, 3.2, top, Math.PI / 2, '102', 0.9)
  addSmdResistor(group, 5.2, -3.4, top, Math.PI / 2, '102', 0.9)
  const pwrLed = addSmdLed(group, 9.1, 3.7, top, 0, '#e8dfb4', 0.95)
  const doLed = addSmdLed(group, 9.1, -3.7, top, 0, '#b9dfc0', 0.95)

  const dial = makeCanvasTexture(256, 256, (ctx, cw) => {
    ctx.fillStyle = '#1b5fb8'
    ctx.fillRect(0, 0, cw, cw)
    ctx.strokeStyle = '#0c3c7c'
    ctx.fillStyle = '#0c3c7c'
    ctx.lineWidth = 6
    ctx.font = 'bold 32px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('3362', cw / 2, 34)
    for (let i = 0; i <= 20; i++) {
      const angle = (0.75 + i / 20 * 1.5) * Math.PI
      ctx.beginPath()
      ctx.moveTo(cw / 2 + 88 * Math.cos(angle), 138 + 88 * Math.sin(angle))
      ctx.lineTo(cw / 2 + 106 * Math.cos(angle), 138 + 106 * Math.sin(angle))
      ctx.stroke()
    }
  })
  addPlane(group, 6.5, 6.5, 0.2, 3, top + 4.53, stdMat('#ffffff', 0.45, 0, { map: dial }))
  const rotor = new THREE.Group()
  rotor.position.set(0.2, 2.75, top + 4.5)
  const dialBatch = createBatch(rotor)
  dialBatch.lathe('metal', '#d3d9de', 0, 0, 0, [[1.95, 0], [1.95, 0.24], [1.75, 0.36], [0, 0.36]], 28)
  dialBatch.box('matte', '#2b3238', 0, 0, 2.9, 0.6, 0.3, 0.1)
  dialBatch.box('matte', '#2b3238', 0, 0, 0.6, 2.9, 0.3, 0.1)
  dialBatch.flush()
  group.add(rotor)

  // Black epoxy receiver, pointing away from the board
  const lens = [[2.85, 0], [2.85, 1.05], [2.5, 1.15], [2.5, 6.2]]
  for (let i = 1; i <= 9; i++) {
    const angle = i / 9 * Math.PI / 2
    lens.push([2.5 * Math.cos(angle), 6.2 + 2.5 * Math.sin(angle)])
  }
  lens.at(-1)[0] = 0
  const receiver = new THREE.Mesh(latheGeometry([[0, 0], ...lens], 32).rotateY(-Math.PI / 2), physMat('#101318', {
    roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05,
  }))
  receiver.position.set(-17.3, 0, top + 2.2)
  receiver.castShadow = true
  group.add(receiver)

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
  irWave.position.set(-27.2, 0, top + 2.2)
  irWave.visible = false
  group.add(irWave)

  pinNames.forEach((name, i) => {
    addPinAnchor(group, name, 24.4, pinY[i], top + 1.3, {
      exitDir: [1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0,
    })
  })

  group.userData.frame = { origin: new THREE.Vector3(-1.15, 0, 2.32375), size: new THREE.Vector3(52.1, 14.66, 7.3525) }
  group.userData.updateSim = ({ irLevel = 25, threshold = 50, powered = false }) => {
    const detected = irLevel >= threshold
    rotor.rotation.z = ((threshold - 50) / 50) * 2.1
    lightSmdLed(pwrLed, powered && '#ef4444')
    lightSmdLed(doLed, powered && detected && '#22c55e')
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

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', [[-19.2, -9.8], [19.2, -9.8], [-19.2, 9.8], [19.2, 9.8]], 1.65)

  addSilkscreen(group, W, H, T, pen => {
    pen.text('GND', -17.6, -3.6, 1.4)
    pen.text('K1', -13.4, 8.6, 1.2)
    pen.text('R2', -12.2, -6.8, 0.95)
    pen.text('R3', -9, -6.8, 0.95)
    pen.text('Q1', -5.4, -7, 0.95)
    pen.text('Relay Module', 3.2, -7.3, 1.08)
    pen.text('RM01', 5.3, -10.5, 1.8)
    pen.text('NO', 20.6, -5.3, 1.6, { turn: 90 })
    pen.text('C', 20.6, 0.5, 1.6, { turn: 90 })
    pen.text('NC', 20.6, 6.3, 1.6, { turn: 90 })
  })
  const copper = '#2b323b'
  addSilkscreen(group, W, H, T, pen => {
    // Wide copper between the relay contacts and the screw terminal
    pen.line([[5.6, 8.4], [9, 6.3], [13, 6.3]], 2.6, copper)
    pen.line([[5.6, -3.2], [9, -5.3], [13, -5.3]], 2.6, copper)
    pen.line([[-9.6, 2.6], [-6, 0.5], [13, 0.5]], 2.6, copper)
    pen.text('Relay Module RM01', 0, -8.2, 1.5)
    pen.text('PRINCE BOT', 0, -10.8, 1)
    pen.text('VCC', -16.2, 4.4, 0.8)
    pen.text('S', -16.2, 2.4, 0.8)
    pen.text('GND', -16.2, 0.4, 0.8)
    pen.text('NC', 16.4, 6.3, 1.1)
    pen.text('C', 16.4, 0.5, 1.1)
    pen.text('NO', 16.4, -5.3, 1.1)
  }, { side: -1 })

  // Left white 3-pin JST 2.0 right-angle socket facing -X
  addJst20Connector(group, -18.2, 2.4, T / 2, Math.PI / 2)
  addPinAnchor(group, 'JST 2.0', -21.9, 2.4, T / 2 + 2.7, {
    exitDir: [-1, 0, 0],
    rowAxis: [0, 1, 0],
    sideEntry: true,
    pinPitch: 2.0,
  })

  // Black HKE relay: cover on its base plate, laser marking on top
  const batch = createBatch(group)
  batch.box('matte', '#0e1013', -1.6, 2.6, 18.6, 15, T / 2, 1.5)
  batch.box('plastic', '#1b1e23', -1.6, 2.6, 19.2, 15.6, T / 2 + 1.3, 13.9, { r: 0.45, seg: 2 })
  for (const sy of [-2.5, -0.5, 1.5]) addBackJoint(batch, -13.45, sy + 2.9, T)
  for (const [px, py] of [[-9.6, 2.6], [-7.6, 8.4], [-7.6, -3.2], [5.6, 8.4], [5.6, -3.2]]) addBackJoint(batch, px, py, T, 1.15)
  for (const py of [-5.3, 0.5, 6.3]) addBackJoint(batch, 13, py, T, 1.15)
  batch.flush()
  const relayTopTex = makeCanvasTexture(512, 416, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.fillStyle = '#9aa3ac'
    ctx.strokeStyle = '#9aa3ac'
    ctx.lineWidth = 4
    ctx.textAlign = 'left'
    ctx.font = 'italic 900 58px Arial, sans-serif'
    ctx.fillText('HKE', 34, 70)
    ctx.font = 'bold 38px Arial, sans-serif'
    ctx.fillText('HRS4H-S-DC3V', 34, 122)
    ctx.font = 'bold 26px Arial, sans-serif'
    ctx.fillText('NO:10A 250V~', 34, 226)
    ctx.fillText('10A 120VAC', 280, 226)
    ctx.fillText('NC: 5A 250V~', 34, 264)
    ctx.fillText('10A  24VDC', 280, 264)
    ctx.beginPath()
    ctx.moveTo(38, 184)
    ctx.lineTo(60, 146)
    ctx.lineTo(82, 184)
    ctx.lineTo(38, 184)
    ctx.moveTo(262, 200)
    ctx.lineTo(262, 272)
    ctx.stroke()
    ctx.strokeRect(34, 300, 92, 40)
    ctx.fillText('R.C.', 54, 330)
    ctx.fillText('23K3K1', 152, 330)
  })
  addPlane(group, 18.4, 14.8, -1.6, 2.6, T / 2 + 15.24, new THREE.MeshBasicMaterial({ map: relayTopTex, transparent: true }))

  // Driver parts along the lower edge, with the live status LED
  addSmdResistor(group, -12.2, -10.0, T / 2, Math.PI / 2, '102', 1.15)
  addSmdResistor(group, -9.0, -10.0, T / 2, Math.PI / 2, '102', 1.15)
  addSot23(group, -5.4, -10, T / 2)
  const statusLed = addSmdLed(group, -1.2, -10.2, T / 2, 0, '#5b6b7d', 1.05)

  addScrewTerminal(group, 13, 0.5, T / 2, [5.8, 0, -5.8], 17.2)

  // Clickable screw terminal electrical pins: NO (bottom), C (middle), NC (top)
  for (const [pinName, py] of [['NO', -5.3], ['C', 0.5], ['NC', 6.3]]) {
    addPinAnchor(group, pinName, 18.6, py, T / 2 + 3.4, {
      exitDir: [1, 0, 0],
      rowAxis: [0, 1, 0],
      sideEntry: true,
      pinPitch: 0,
    })
  }

  group.userData.frame = { origin: new THREE.Vector3(0, 0, 7.6), size: new THREE.Vector3(46.16, 27.16, 16.88) }
  group.userData.updateSim = ({ active = false, powered = false }) => {
    if (active) lightSmdLed(statusLed, '#22c55e')
    else lightSmdLed(statusLed, powered && '#f59e0b', 0.5)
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
  const top = T / 2

  addChamferedPcb(group, W, H, T, 2.2, '#14171c', [[-8.6, 10.5], [8.6, 10.5]], 1.55)

  addSilkscreen(group, W, H, T, pen => {
    pen.text('BZ01', 0, 12.1, 1.6)
    pen.ring(0, 1.5, 8.7, 0.2)
    pen.text('+', -4, -8.6, 1.7, { color: '#f87171' })
    pen.text('-', 4, -8.6, 1.7)
    pen.text('R1', -9, -6.3, 0.85)
    pen.text('D1', 8.6, -7.4, 0.85)
  })
  addSilkscreen(group, W, H, T, pen => {
    pen.ring(0, 1.5, 8.2, 0.2)
    pen.text('BZ01', 0, 5.4, 1.8)
    pen.text('BUZZER', 0, -2.4, 1.2)
    pen.text('PRINCE BOT', 0, -5, 0.85)
    pen.text('+', -4, -8.8, 1.5)
    pen.text('-', 4, -8.8, 1.5)
  }, { side: -1 })

  // Moulded case: soft top edge, sound hole with the brass disc at the bottom of it
  const batch = createBatch(group)
  batch.lathe('plastic', '#1b1e23', 0, 1.5, top, [
    [7.9, 0], [7.9, 0.7], [8.2, 0.9], [8.2, 8.7], [8.05, 9.2], [7.6, 9.6], [2.1, 9.6], [1.75, 9.35], [1.75, 7.4],
  ], 48)
  batch.cylinder('metal', '#c9a24a', 0, 1.5, 1.75, top + 7.3, 0.12, { seg: 28 })

  // Two-pin right-angle header, red for + and black for -
  for (const [px, tint] of [[-4, '#d02a2a'], [4, '#1d2228']]) {
    batch.box('plastic', tint, px, -12.4, 3.4, 2.6, top, 2.7, { r: 0.35 })
    batch.box('metal', '#d6dce2', px, -16.1, 0.7, 6.4, top + 1.05, 0.7)
    batch.box('metal', '#d6dce2', px, -10.7, 0.7, 0.7, top, 1.75)
    batch.lathe('metal', '#d6dce2', px, -10.7, top, [[0.95, 0], [0.88, 0.12], [0.5, 0.4], [0, 0.5]], 14)
    addBackJoint(batch, px, -10.7, T, 0.9)
    addBackJoint(batch, px * 0.95, 1.5, T, 0.95)
  }
  batch.flush()

  const topTex = makeCanvasTexture(320, 320, (ctx, cw) => {
    ctx.clearRect(0, 0, cw, cw)
    ctx.fillStyle = '#d5dbe1'
    ctx.textAlign = 'center'
    ctx.font = 'bold 60px Arial, sans-serif'
    ctx.fillText('+', cw * 0.24, cw * 0.4)
    ctx.font = 'bold 30px Arial, sans-serif'
    ctx.fillText('5V BUZZER', cw / 2, cw * 0.8)
  })
  addPlane(group, 15, 15, 0, 1.5, top + 9.64, new THREE.MeshBasicMaterial({ map: topTex, transparent: true }))

  addSmdResistor(group, -9, -9.2, top, Math.PI / 2, '102', 1)
  const activeLed = addSmdLed(group, 8.6, -9.2, top, 0, '#b99a3a', 1)

  addPinAnchor(group, '+', -4.0, -19.2, top + 1.4, { exitDir: [0, -1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })
  addPinAnchor(group, '-', 4.0, -19.2, top + 1.4, { exitDir: [0, -1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })

  // 3 expanding translucent 3D sound wave rings
  const waveGroup = new THREE.Group()
  waveGroup.position.set(0, 1.5, top + 10.6)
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

  group.userData.frame = { origin: new THREE.Vector3(0, -2.61, 5.3), size: new THREE.Vector3(24.16, 33.38, 12.2) }
  group.userData.updateSim = ({ active = false, phase = 0 }) => {
    waveGroup.visible = active
    lightSmdLed(activeLed, active && '#facc15')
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
  const top = T / 2
  const pins = [['VCC', -5.7], ['TRIG', -1.9], ['ECHO', 1.9], ['GND', 5.7]]

  addChamferedPcb(group, W, H, T, 1.6, '#114a94', [[-20.5, -8.0], [20.5, -8.0], [-20.5, 8.0], [20.5, 8.0]], 1.1)

  addSilkscreen(group, W, H, T, pen => {
    pen.text('HC-SR04', 0, -2.6, 1.4)
    pen.text('T', -20.6, -5.2, 1.5)
    pen.text('R', 20.6, -5.2, 1.5)
    for (const [name, x] of pins) pen.text(name[0] + name.slice(1).toLowerCase(), x, -6.6, 1)
    pen.frame(0, 6.4, 10.4, 4.8, 0.16)
  })
  addSilkscreen(group, W, H, T, pen => {
    pen.text('HC-SR04', 0, 7.6, 1.5)
    pen.text('T', -20.6, 0.4, 1.5)
    pen.text('R', 20.6, 0.4, 1.5)
    for (const [name, x] of pins) pen.text(name[0] + name.slice(1).toLowerCase(), x, -6.8, 0.9)
  }, { side: -1 })

  // Two transducer cans: rolled rim, dark cavity and the little horn in the middle
  const batch = createBatch(group)
  for (const cx of [-13, 13]) {
    batch.lathe('metal', '#d5dde4', cx, 0.4, top, [
      [7.9, 0], [7.9, 0.7], [7.6, 1], [7.6, 11], [7.4, 11.4], [7, 11.5], [6.7, 11.3], [6.7, 8.8],
    ], 48)
    batch.cylinder('matte', '#262b31', cx, 0.4, 6.7, top + 8.7, 0.12, { seg: 40 })
    batch.lathe('metal', '#6f7982', cx, 0.4, top + 8.8, [[2, 0], [3.9, 1.5], [3.6, 1.55], [1.5, 0.35], [0, 0.35]], 32)
    for (const dx of [-2.5, 2.5]) addBackJoint(batch, cx + dx, 0.4, T, 0.95)
  }
  // Crystal lying in front, and the right-angle header along the lower edge
  batch.box('metal', '#c9d0d6', 0, 6.4, 9.6, 4, top, 0.55, { r: 0.2 })
  batch.box('metal', '#d3dae0', 0, 6.4, 8.8, 3.3, top + 0.4, 2.8, { r: 1.3, seg: 4 })
  for (const [, px] of pins) {
    batch.box('plastic', '#1b1f25', px, -10.8, 3.8, 2.6, top, 2.7, { r: 0.4 })
    batch.box('metal', '#d8dee6', px, -14.8, 0.66, 5.6, top + 1.07, 0.66)
    batch.box('metal', '#d8dee6', px, -8.9, 0.66, 1.6, top + 1.07, 0.66)
    batch.box('metal', '#d8dee6', px, -8.4, 0.66, 0.66, top, 1.7)
    addBackJoint(batch, px, -8.4, T, 0.9)
  }
  for (const px of [-2.4, 2.4]) addBackJoint(batch, px, 5.2, T, 0.75)
  batch.flush()

  // Woven steel mesh over both openings
  const mesh = makeCanvasTexture(512, 512, (ctx, cw) => {
    ctx.clearRect(0, 0, cw, cw)
    ctx.beginPath()
    ctx.arc(cw / 2, cw / 2, cw / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.lineWidth = 9
    for (let i = 0; i <= cw; i += 26) {
      ctx.strokeStyle = '#aeb7bf'
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, cw)
      ctx.stroke()
      ctx.strokeStyle = '#c6cdd3'
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(cw, i)
      ctx.stroke()
    }
  })
  const meshMat = stdMat('#ffffff', 0.4, 0.2, { map: mesh, transparent: true })
  for (const cx of [-13, 13]) addPlane(group, 13.4, 13.4, cx, 0.4, top + 10.9, meshMat)

  // Driver, controller and amplifier chips on the back
  const back = new THREE.Group()
  back.rotation.y = Math.PI
  addSoic(back, -13.6, -4.7, top, 0, { pins: 14, marking: 'LM324', code: 'AMP' })
  addSoic(back, 0, -0.6, top, 0, { pins: 14, marking: 'SR04', code: 'MCU' })
  addSoic(back, 13.6, -4.7, top, 0, { pins: 16, marking: 'MAX232', code: 'DRV' })
  for (const [x, y, code] of [[-7.4, 3.6, '103'], [-4, 3.6, '102'], [4, 3.6, '472'], [7.4, 3.6, '103']]) {
    addSmdResistor(back, x, y, top, Math.PI / 2, code, 0.85)
  }
  addSmdCapacitor(back, -17, 6.2, top, 0, 0.9)
  addSmdCapacitor(back, 17, 6.2, top, 0, 0.9)
  group.add(back)

  for (const [name, px] of pins) {
    addPinAnchor(group, name, px, -17.4, top + 1.4, { exitDir: [0, -1, 0], rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })
  }

  // Animated cyan 3D sonar pulse rings radiating forward from Transmitter (T)
  const sonarGroup = new THREE.Group()
  sonarGroup.position.set(-13.0, 0.4, top + 12.2)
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

  group.userData.frame = { origin: new THREE.Vector3(0, -3.61, 6.1), size: new THREE.Vector3(45.16, 27.38, 13.8) }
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
  const YELLOW = '#e9b40c'
  const CREAM = '#ecefe8'
  const COPPER = '#d4955e'
  const axleX = 11
  const batch = createBatch(group)
  // Extruded along z and centred on it, with a soft edge
  const slab = (points, holes, depth, bevel = 0.45) => new THREE.ExtrudeGeometry(
    outlineShape(points, holes.map(([x, y, r]) => roundHole(x, y, r))),
    { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 18 },
  ).translate(0, 0, bevel - depth / 2)
  // Circle of radius r cut flat at +-flat along the second axis
  const flattened = (r, flat) => circleOutline(0, 0, r, 48).map(([a, b]) => [a, THREE.MathUtils.clamp(b, -flat, flat)])

  // Gearbox: two moulded halves around a dark seam, mounting holes and a nose tab
  const body = [
    [-13, -8.7], [-11.2, -10.5], [18.6, -10.5], [21, -8.1], [21, 8.1], [18.6, 10.5], [-11.2, 10.5], [-13, 8.7],
  ]
  const mounts = [[-9.6, 7.6, 1.5], [-9.6, -7.6, 1.5]]
  for (const side of [-1, 1]) batch.add('plastic', YELLOW, slab(body, mounts, 9.1), 0, 0, side * 4.7)
  batch.add('matte', '#8a6a08', slab(body.map(([x, y]) => [x * 0.985, y * 0.985]), mounts, 0.6, 0.02))
  batch.add('plastic', YELLOW, slab([
    [19, -5.4], [23.4, -5.4], [25.4, -4.4], [26.4, -2.4], [26.4, 2.4], [25.4, 4.4], [23.4, 5.4], [19, 5.4],
  ], [[23.3, 0, 1.5]], 5))
  for (const side of [-1, 1]) {
    const face = side > 0 ? 9.2 : -9.2
    const raise = (radius, height) => new THREE.CylinderGeometry(radius, radius, height, 28).rotateX(Math.PI / 2)
    batch.add('plastic', YELLOW, raise(4.6, 0.9), axleX, 0, face + side * 0.45)
    batch.add('plastic', YELLOW, raise(1.9, 2.2), 0, 0, face + side * 1)
    for (const [sx, sy] of [[-3.6, 7.4], [-3.6, -7.4], [17, 7.4], [17, -7.4]]) {
      batch.add('metal', '#bcc5cc', raise(1.6, 0.5), sx, sy, face + side * 0.2)
      batch.add('matte', '#4b545b', new THREE.BoxGeometry(2.2, 0.42, 0.1), sx, sy, face + side * 0.46, 0.6)
      batch.add('matte', '#4b545b', new THREE.BoxGeometry(0.42, 2.2, 0.1), sx, sy, face + side * 0.46, 0.6)
    }
  }
  // Double-flat axle right through the gearbox
  batch.add('plastic', CREAM, extrudeOutline(flattened(2.6, 1.85), 31), axleX, 0, -13.5)

  // Motor: steel can with two flat sides, end cap, bearing and brass tabs
  const across = (r, flat, length) => extrudeAcross(flattened(r, flat), length)
  batch.add('metal', '#cfd6de', across(9.3, 7.4, 16), -20.6)
  batch.add('metal', '#c4ccd4', across(8.9, 7.05, 17), -20.6)
  batch.add('plastic', '#2a2e34', across(8.7, 6.9, 2.6), -30)
  batch.add('metal', '#d5dbe1', new THREE.CylinderGeometry(1.9, 1.9, 1.2, 24).rotateZ(Math.PI / 2), -31.7)
  batch.add('metal', '#eef1f4', new THREE.CylinderGeometry(0.75, 0.75, 2.4, 14).rotateZ(Math.PI / 2), -31.9)
  for (const side of [1, -1]) {
    batch.box('metal', COPPER, -32, side * 4.8, 2, 0.5, -1.1, 2.2)
    batch.add('metal', '#d6dce2', new THREE.SphereGeometry(0.85, 14, 10), -32.4, side * 4.9, 0)
    batch.add('plastic', side > 0 ? '#d42525' : '#1b1f26', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-32.6, side * 4.9, 0),
      new THREE.Vector3(-37.5, side * 5.2, 0),
      new THREE.Vector3(-42.5, side * 5.2, 0),
    ]), 14, 0.72, 10, false))
    batch.add('metal', COPPER, new THREE.CylinderGeometry(0.38, 0.38, 3, 10).rotateZ(Math.PI / 2), -44, side * 5.2, 0)
  }
  batch.flush()

  // Clear strap that holds the motor in the gearbox
  const strap = new THREE.Mesh(
    extrudeAcross([[-12.4, -7.95], [-12.4, -7.55], [-31.45, -7.55], [-31.45, 7.55], [-12.4, 7.55], [-12.4, 7.95], [-31.9, 7.95], [-31.9, -7.95]], 5)
      .rotateZ(-Math.PI / 2),
    physMat('#eaf2f7', { roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
  )
  group.add(strap)

  addPinAnchor(group, '+', -45.2, 5.2, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })
  addPinAnchor(group, '-', -45.2, -5.2, 0, { exitDir: [-1, 0, 0], rowAxis: [0, 1, 0], sideEntry: true, pinPitch: 0 })

  // Wheel: ribbed rubber tyre on an open five-spoke rim
  const wheel = new THREE.Group()
  wheel.position.set(axleX, 0, 13.5)
  const rolling = createBatch(wheel)
  rolling.lathe('matte', '#22262c', 0, 0, 0, [
    [12.3, -3.1], [13.2, -3.6], [15.2, -3.6], [16.1, -2.8], [16.1, 2.8], [15.2, 3.6], [13.2, 3.6], [12.3, 3.1],
  ], 64)
  for (let i = 0; i < 40; i++) {
    const angle = i / 40 * Math.PI * 2
    const rib = new THREE.BoxGeometry(1.1, 1.25, 5.8).translate(16.1, 0, 0)
    rolling.add('matte', '#1a1d22', rib, 0, 0, 0, angle)
  }
  rolling.lathe('plastic', YELLOW, 0, 0, 0, [
    [11.1, -3.2], [12.4, -3.4], [12.4, 3.4], [11.1, 3.2], [11.1, -3.2],
  ], 64)
  // Dark backing, so the spokes stand out from the yellow gearbox and the turning is easy to see
  rolling.cylinder('matte', '#2b2f35', 0, 0, 11.3, -3.1, 0.3, { seg: 48 })
  const windows = Array.from({ length: 5 }, (_, i) => {
    const middle = i / 5 * Math.PI * 2 + Math.PI / 5
    const arc = (r, spread, steps, dir) => Array.from({ length: steps + 1 }, (_, k) => {
      const angle = middle + dir * spread * (k / steps * 2 - 1)
      return [r * Math.cos(angle), r * Math.sin(angle)]
    })
    return [...arc(10.6, 0.5, 8, 1), ...arc(5, 0.36, 4, -1)]
  })
  rolling.add('plastic', YELLOW, extrudeOutline(circleOutline(0, 0, 11.3, 64), 2.6, windows), 0, 0, 0.2)
  rolling.lathe('plastic', YELLOW, 0, 0, 0, [[4.2, -3.4], [4.2, 3.2], [3.8, 3.6], [0, 3.6]], 36)
  rolling.add('plastic', CREAM, extrudeOutline(flattened(2.6, 1.85), 0.5), 0, 0, 3.6)
  rolling.cylinder('metal', '#aeb7be', 0, 0, 1, 4.05, 0.2)
  rolling.flush()
  group.add(wheel)

  group.userData.frame = { origin: new THREE.Vector3(-8.6, 0, 3.55), size: new THREE.Vector3(73.8, 34.6, 28.1) }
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
