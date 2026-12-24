import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { buildNkpV2Board } from './nkp-v2-three.js'

const BOARD_WIDTH = 250
const BOARD_HEIGHT = 180
const HALF_WIDTH = BOARD_WIDTH / 2
const HALF_HEIGHT = BOARD_HEIGHT / 2

function point(x, y, z) {
  return new THREE.Vector3(x - HALF_WIDTH, HALF_HEIGHT - y, z)
}

function standard(color, roughness = 0.55, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function roundedBox(group, x, y, width, height, depth, base, material, radius = 1) {
  const bevel = Math.max(0.05, Math.min(radius, width * 0.45, height * 0.45, depth * 0.45))
  const geometry = new RoundedBoxGeometry(width, height, depth, 3, bevel)
  const mesh = new THREE.Mesh(geometry, material)
  const center = point(x + width / 2, y + height / 2, base + depth / 2)
  mesh.position.copy(center)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function box(group, x, y, width, height, depth, base, color, options = {}) {
  const material = options.material ?? standard(color, options.roughness, options.metalness)
  return roundedBox(group, x, y, width, height, depth, base, material, options.radius ?? 0.5)
}

function cylinder(group, x, y, radius, depth, base, color, options = {}) {
  const geometry = new THREE.CylinderGeometry(radius, radius, depth, options.segments ?? 28)
  const mesh = new THREE.Mesh(geometry, options.material ?? standard(color, options.roughness, options.metalness))
  mesh.rotation.x = Math.PI / 2
  mesh.position.copy(point(x, y, base + depth / 2))
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function horizontalCylinder(group, x, y, z, radius, length, color) {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 40)
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.z = Math.PI / 2
  mesh.position.copy(point(x, y, z))
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function line(group, points, color = '#6eae83', opacity = 0.5, z = 2.12) {
  const geometry = new THREE.BufferGeometry().setFromPoints(
    points.map(([x, y]) => point(x, y, z)),
  )
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  const mesh = new THREE.Line(geometry, material)
  group.add(mesh)
  return mesh
}

function label(group, value, x, y, width, height, options = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const context = canvas.getContext('2d')
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = options.color ?? '#d6e0d4'
  context.font = `700 ${(options.size ?? 42) * 2}px Arial, sans-serif`
  context.lineJoin = 'round'
  context.textAlign = options.align ?? 'center'
  context.textBaseline = 'middle'
  context.fillText(value, canvas.width / 2, canvas.height / 2, canvas.width - 24)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  mesh.position.copy(point(x + width / 2, y + height / 2, options.z ?? 2.15))
  group.add(mesh)
  return mesh
}

function addMountingHoles(group) {
  for (const [x, y] of [[8, 8], [242, 8], [8, 172], [242, 172]]) {
    cylinder(group, x, y, 4.5, 0.35, 2.03, '#d7d9c9', { metalness: 0.62, roughness: 0.34 })
    cylinder(group, x, y, 3.2, 0.42, 2.16, '#101b1a', { roughness: 0.88 })
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.55, 6, 28),
      standard('#c2c7b9', 0.3, 0.7),
    )
    ring.position.copy(point(x, y, 2.47))
    ring.castShadow = true
    group.add(ring)
  }
}

function addCarrierDetails(group) {
  for (let i = 0; i < 27; i++) {
    const y = 13 + (i * 7) % 154
    const x = 20 + (i * 31) % 172
    line(group, [[x, y], [x + 10, y], [x + 17, y + 7], [Math.min(x + 48, 246), y + 7]], '#89c99c', 0.26)
  }

  label(group, 'NKP ONE V2.7', 14, 169, 60, 7, { z: 2.18, color: '#f5f8e9', size: 145 })
  label(group, 'PRINCE BOT', 51, 20, 52, 4, { z: 2.18, size: 120 })
  label(group, 'EXT1', 55, 18, 12, 2, { z: 2.2, size: 100 })
  label(group, 'EXT2', 71, 18, 12, 2, { z: 2.2, size: 100 })
  label(group, 'KNOB 36', 0, 25, 20, 4, { z: 2.18, size: 96 })

  const sensorLabels = [
    ['A1 34', 'A0 39'],
    ['A3 35', 'A2 32'],
    ['A5 33', 'A4 25'],
    ['A7 26', 'A6 27'],
  ]
  sensorLabels.forEach(([left, right], index) => {
    const y = 53 + index * 24
    label(group, left, 1, y, 26, 4, { z: 2.2, size: 100 })
    label(group, right, 30, y, 26, 4, { z: 2.2, size: 100 })
  })
}

function addSockets(group) {
  const positions = []
  for (const y of [44, 68, 92, 116]) {
    for (const x of [13, 43]) positions.push([x, y])
  }
  positions.push([43, 144], [61, 11], [77, 11])

  for (const [x, y] of positions) {
    roundedBox(group, x - 5.7, y - 7, 11.4, 14, 5.5, 2.1, standard('#e1e0cf', 0.5), 1.1)
    for (const offset of [-3.6, 0, 3.6]) {
      roundedBox(group, x - 1.35, y + offset - 0.85, 2.7, 1.7, 0.55, 7.05, standard('#252b2a', 0.82), 0.2)
      roundedBox(group, x - 0.65, y + offset - 0.4, 1.3, 0.8, 0.18, 7.15, standard('#a79a70', 0.38, 0.55), 0.1)
    }
  }
}

function addPotentiometer(group) {
  const base = roundedBox(group, 21, 1, 28, 23, 4, 2.2, standard('#a8aca2', 0.38, 0.28), 1.3)
  base.userData.control = 'knob'
  const collar = cylinder(group, 35, 9, 9, 10, 6.1, '#161b1b', { roughness: 0.78 })
  collar.userData.control = 'knob'

  const pivot = new THREE.Group()
  pivot.position.set(collar.position.x, collar.position.y, 0)
  pivot.userData.control = 'knob'
  pivot.userData.tooltip = 'KNOB 36'

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(8.7, 8.7, 1.3, 24), standard('#222827', 0.76))
  cap.rotation.x = Math.PI / 2
  cap.position.set(0, 0, 16.1 + 0.65)
  pivot.add(cap)

  const ridgeGeo = new THREE.BoxGeometry(1.0, 1.5, 7.5)
  const ridgeMat = standard('#434a47', 0.78)
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat)
    ridge.position.set(Math.cos(angle) * 8.8, Math.sin(angle) * 8.8, 11.25)
    ridge.rotation.z = angle
    pivot.add(ridge)
  }

  const indicator = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.4, 0.6), standard('#ffffff', 0.35))
  indicator.position.set(0, 4.5, 17.65)
  pivot.add(indicator)

  pivot.traverse(obj => {
    if (obj.isMesh) obj.userData.control = 'knob'
  })
  group.add(pivot)
  return pivot
}

function addEsp32Module(group) {
  roundedBox(group, 59, 30, 66, 138, 3, 2.3, standard('#11191c', 0.58), 1.5)

  for (let i = 0; i < 15; i++) {
    const y = 33 + i * 6.1
    for (const x of [62, 122]) {
      cylinder(group, x, y, 1.55, 0.45, 5.35, '#d6b66e', { metalness: 0.66, roughness: 0.34, segments: 12 })
      cylinder(group, x, y, 0.65, 0.5, 5.55, '#343a35', { roughness: 0.75, segments: 12 })
    }
  }

  for (let i = 0; i < 7; i++) {
    const y = 34 + i * 2.1
    line(group, [[72, y], [110, y], [113, y + 1.2]], '#bd9a57', 0.82, 5.45)
  }
  label(group, 'ESP32', 72, 36, 39, 5, { z: 5.5, color: '#f0e5c7', size: 125 })

  roundedBox(group, 69, 53, 46, 48, 2.3, 8.1, standard('#b8c2be', 0.3, 0.72), 1.5)
  roundedBox(group, 71, 55, 42, 44, 0.45, 10.42, standard('#d2d7d1', 0.3, 0.58), 0.6)
  label(group, 'ESPRESSIF', 73, 60, 37, 7, { z: 10.92, color: '#182322', size: 140 })
  label(group, 'ESP32-WROOM', 72, 70, 40, 7, { z: 10.92, color: '#202a29', size: 132 })
  label(group, 'Wi-Fi + BT', 74, 80, 36, 6, { z: 10.92, color: '#293432', size: 112 })
  label(group, 'CE', 74, 89, 12, 7, { z: 10.92, color: '#182322', size: 140 })

  roundedBox(group, 83, 113, 16, 16, 2.3, 7.5, standard('#20262a', 0.57), 1)
  roundedBox(group, 84, 114, 14, 14, 0.5, 9.75, standard('#11171b', 0.8), 0.6)
  horizontalCylinder(group, 86, 119, 14, 8.5, 30, '#101518')
  label(group, '220uF', 79, 115, 14, 3.5, { z: 22.45, color: '#c4c9c4', size: 90 })
  const espButtons = {}
  for (const x of [73, 105]) {
    const controlName = x === 73 ? 'en' : 'boot'
    const housing = roundedBox(group, x, 138, 7, 8, 2, 7.1, standard('#97a5a0', 0.34, 0.48), 0.6)
    housing.userData.control = controlName
    const cap = cylinder(group, x + 3.5, 142, 2.2, 0.65, 9.2, '#20262a', { roughness: 0.82 })
    cap.userData.control = controlName
    espButtons[controlName] = cap
  }

  roundedBox(group, 82, 151, 20, 21, 6, 7.1, standard('#aab7b9', 0.3, 0.64), 1.5)
  roundedBox(group, 85, 155, 14, 10, 2.3, 12.6, standard('#252c30', 0.5, 0.3), 0.9)
  roundedBox(group, 86.5, 157, 11, 6, 0.6, 14.8, standard('#080d11', 0.88), 0.5)
  return espButtons
}

function addDisplay(group) {
  roundedBox(group, 139, -1, 71, 73, 2.6, 4.2, standard('#15527a', 0.42, 0.16), 2)

  for (const [x, y] of [[143, 3], [206, 3], [143, 68], [206, 68]]) {
    cylinder(group, x, y, 2.5, 0.7, 6.55, '#c7c9b9', { metalness: 0.5, roughness: 0.4 })
    cylinder(group, x, y, 1, 0.75, 6.78, '#17232a', { roughness: 0.78 })
  }

  roundedBox(group, 140, 13, 69, 44, 2.8, 6.7, standard('#111b2b', 0.45, 0.22), 1.8)
  roundedBox(group, 143, 16, 63, 38, 0.5, 9.35, new THREE.MeshPhysicalMaterial({
    color: '#172748',
    roughness: 0.18,
    metalness: 0.25,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  }), 1.3)
  const oledCanvas = document.createElement('canvas')
  oledCanvas.width = 512
  oledCanvas.height = 256
  const oledCtx = oledCanvas.getContext('2d')
  const oledTexture = new THREE.CanvasTexture(oledCanvas)
  oledTexture.colorSpace = THREE.SRGBColorSpace
  const oledScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 33),
    new THREE.MeshBasicMaterial({ map: oledTexture, transparent: true, depthWrite: false }),
  )
  oledScreen.position.copy(point(174.5, 35, 9.92))
  group.add(oledScreen)

  function drawFittedLine(rawText, x, y, maxWidth, baseSize = 26, minSize = 13) {
    const text = String(rawText ?? '')
    let size = baseSize
    oledCtx.font = `bold ${size}px monospace`
    const measured = oledCtx.measureText(text).width
    if (measured > maxWidth) {
      size = Math.max(minSize, Math.floor(size * (maxWidth / measured)))
      oledCtx.font = `bold ${size}px monospace`
      while (size > minSize && oledCtx.measureText(text).width > maxWidth) {
        size -= 1
        oledCtx.font = `bold ${size}px monospace`
      }
    }
    oledCtx.fillText(text, x, y, maxWidth)
  }

  function drawOled(lines = [], powered = true) {
    oledCtx.clearRect(0, 0, 512, 256)
    if (!powered) {
      oledTexture.needsUpdate = true
      return
    }
    oledCtx.fillStyle = '#071525'
    oledCtx.fillRect(0, 0, 512, 256)
    oledCtx.textAlign = 'left'
    oledCtx.textBaseline = 'middle'
    oledCtx.fillStyle = '#57dfbd'
    oledCtx.font = 'bold 30px monospace'
    oledCtx.fillText('NKP_ONE OLED', 20, 34)
    oledCtx.strokeStyle = '#1f536e'
    oledCtx.lineWidth = 3
    oledCtx.beginPath()
    oledCtx.moveTo(18, 56)
    oledCtx.lineTo(494, 56)
    oledCtx.stroke()
    oledCtx.fillStyle = '#e0f7ff'
    const display = lines.length ? lines.slice(-3) : ['USB-C: READY', 'JST A0-A8 OK', 'Press Run']
    display.forEach((txt, idx) => {
      drawFittedLine(txt, 20, 102 + idx * 52, 472, 26, 13)
    })
    oledTexture.needsUpdate = true
  }
  drawOled([], false)

  roundedBox(group, 151, 58, 25, 12, 1.5, 6.8, standard('#997141', 0.38, 0.44), 0.6)
  for (let i = 0; i < 10; i++) {
    box(group, 153 + i * 2.2, 60, 0.8, 8, 0.25, 8.35, '#d2ad60', { radius: 0.1 })
  }
  oledScreen.userData.control = 'oled'
  return { drawOled, oledScreen }
}

function addMotorDriver(group) {
  roundedBox(group, 143, 76, 49, 58, 3, 4.2, standard('#132c32', 0.56), 1.4)
  line(group, [[147, 84], [158, 84], [161, 89], [181, 89], [186, 84]], '#8bb18a', 0.72, 7.28)
  line(group, [[150, 122], [159, 122], [164, 116], [181, 116], [187, 124]], '#8bb18a', 0.72, 7.28)

  for (const [x, y] of [[148, 91], [175, 91]]) {
    roundedBox(group, x, y, 12, 17, 1.8, 7.1, standard('#1b2227', 0.68), 0.6)
    roundedBox(group, x + 1, y + 1, 10, 15, 0.4, 8.85, standard('#252c32', 0.54), 0.3)
  }
  roundedBox(group, 162, 93, 10, 18, 2.1, 7.1, standard('#11171b', 0.62), 0.5)
  roundedBox(group, 163, 94, 8, 16, 0.5, 9.15, standard('#323638', 0.52), 0.3)

  for (const [x, y] of [[152, 84], [179, 84], [152, 116], [179, 116]]) {
    roundedBox(group, x, y, 5, 5, 2.2, 7.05, standard('#d3a447', 0.32, 0.35), 0.6)
    box(group, x + 1, y + 1, 3, 3, 0.35, 9.3, '#f2d078', { radius: 0.3 })
  }
  label(group, 'MOTOR DRIVER', 150, 128, 37, 3.5, { z: 7.3, size: 100 })
}

function addServoHeaders(group) {
  const colors = ['#d7ad34', '#bf4541', '#222a30']
  for (let column = 0; column < 3; column++) {
    for (let row = 0; row < 4; row++) {
      const x = 228 + column * 7
      const y = 29 + row * 7
      roundedBox(group, x - 2.7, y - 2.7, 5.4, 5.4, 3, 2.2, standard(colors[column], 0.48), 0.45)
      cylinder(group, x, y, 0.85, 5.1, 4.8, '#d6c38a', { metalness: 0.7, roughness: 0.29, segments: 10 })
    }
  }
  label(group, 'SERVO 1-4', 217, 58, 31, 4, { z: 2.18, size: 100 })
}

function addButton(group) {
  const base = cylinder(group, 229, 97, 15, 7, 2.3, '#111517', { roughness: 0.76 })
  const stem = cylinder(group, 229, 97, 11.5, 13, 8.5, '#d62c31', { roughness: 0.28 })
  const button = cylinder(group, 229, 97, 9.8, 0.5, 21.3, '#ed4a43', { roughness: 0.22 })
  base.userData.control = 'sw1'
  stem.userData.control = 'sw1'
  button.userData.control = 'sw1'
  return button
}

function addTerminals(group) {
  for (let i = 0; i < 6; i++) {
    const x = 136.5 + i * 13
    roundedBox(group, x, 149, 13, 18, 8, 3.5, standard('#78a876', 0.5), 1)
    roundedBox(group, x + 1.2, 151, 10.6, 13.5, 0.55, 11.25, standard('#47754f', 0.62), 0.55)
    cylinder(group, x + 6.5, 158, 4.1, 1.1, 11.8, '#c3cabe', { metalness: 0.52, roughness: 0.34 })
    cylinder(group, x + 6.5, 158, 2.9, 0.28, 12.77, '#757f78', { metalness: 0.42, roughness: 0.4 })
    box(group, x + 4.5, 157.2, 4, 0.75, 0.22, 13.05, '#3a4542', { radius: 0.12 })
    label(group, ['M1', 'M2', '-', '6-12V', '+', ''][i], x + 1, 170, 11, 5, { z: 2.2, size: 100 })
  }
}

function addCapacitors(group) {
  for (const [x, y, color, text] of [
    [135.5, 136.5, '#3b4650', '220'],
    [204.5, 136.5, '#3e2c3b', '25V'],
  ]) {
    cylinder(group, x, y, 6.5, 11, 4.2, color, { roughness: 0.5 })
    cylinder(group, x, y, 5.7, 0.65, 15.05, '#c7cbc0', { metalness: 0.36, roughness: 0.4 })
    line(group, [[x - 2.3, y], [x + 2.3, y]], '#59625d', 0.9, 15.42)
    label(group, text, x - 4.5, y + 2, 9, 2.2, { z: 15.75, size: 86 })
  }
}

function addPowerSwitch(group) {
  const housing = roundedBox(group, 230, 129, 13, 26, 6, 3.5, standard('#858c88', 0.35, 0.4), 1)
  const slot = roundedBox(group, 233, 133, 7, 17, 2, 8.8, standard('#171d20', 0.46), 0.8)
  const lever = roundedBox(group, 234, 135, 5, 10, 1.4, 10.2, standard('#30383a', 0.37), 0.6)
  housing.userData.control = 'power'
  slot.userData.control = 'power'
  lever.userData.control = 'power'
  return lever
}

function addUsbCable(group) {
  const usb = new THREE.Group()
  const bootMat = standard('#1a1e24', 0.38, 0.08)
  const steelMat = standard('#cfd6dd', 0.22, 0.86)
  const cordMat = standard('#16191f', 0.36, 0.06)

  // Silver USB-C plug collar seated into ESP32 USB receptacle at (92, 172, 10.2)
  roundedBox(usb, 85.5, 169, 13, 8, 4.4, 8.0, steelMat, 1.2)
  // Black molded USB-C plug housing
  roundedBox(usb, 84.5, 176, 15, 17, 7.6, 6.4, bootMat, 1.8)
  // Strain relief ribs
  for (let i = 0; i < 3; i++) {
    roundedBox(usb, 87.5 + i * 0.4, 193 + i * 3.2, 9 - i * 0.8, 2.2, 5.8 - i * 0.4, 7.3 + i * 0.2, bootMat, 0.7)
  }
  // Smooth black USB cable exiting downward out of NKP_ONE
  const curve = new THREE.CatmullRomCurve3([
    point(92, 202, 10.2),
    point(92, 220, 8.5),
    point(95, 240, 5.5),
    point(104, 260, 3.0),
  ])
  const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 2.4, 12, false), cordMat)
  cord.castShadow = true
  usb.add(cord)

  // Subtle cyan LED indicator ring on USB-C plug showing active data/power link
  const linkLed = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 1.4, 0.6),
    new THREE.MeshStandardMaterial({
      color: '#57dfbd',
      emissive: new THREE.Color('#57dfbd'),
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  )
  linkLed.position.copy(point(92, 184, 14.1))
  usb.add(linkLed)

  usb.visible = false
  group.add(usb)
  return usb
}

export function buildBoard(group) {
  roundedBox(group, 0, 0, BOARD_WIDTH, BOARD_HEIGHT, 4, -2, standard('#087b4c', 0.48), 4)
  addCarrierDetails(group)
  addMountingHoles(group)
  addSockets(group)
  const knob = addPotentiometer(group)
  const espButtons = addEsp32Module(group)
  const oled = addDisplay(group)
  const drawOled = oled.drawOled
  addMotorDriver(group)
  addServoHeaders(group)
  const sw1Button = addButton(group)
  addTerminals(group)
  addCapacitors(group)
  const powerLever = addPowerSwitch(group)

  cylinder(group, 27, 164, 3.5, 2.8, 2.2, '#8e2228', { roughness: 0.3 })
  const pwrLedMat = new THREE.MeshStandardMaterial({
    color: '#e34a4e',
    roughness: 0.22,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  })
  cylinder(group, 27, 164, 2.6, 1.6, 4.8, '#e34a4e', { material: pwrLedMat })
  const pwrLedHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.5, 6.2, 24),
    new THREE.MeshBasicMaterial({
      color: '#ff3b3f',
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  pwrLedHalo.position.copy(point(27, 164, 5.15))
  pwrLedHalo.visible = false
  group.add(pwrLedHalo)

  const usbCable = addUsbCable(group)
  let usbConnected = false
  let powerOn = true
  let isRunning = false
  let sw1Pressed = false
  let enPressed = false
  let bootPressed = false
  let knobValue = 2048
  let oledLines = []
  let callbacks = {}
  const sw1BaseZ = sw1Button.position.z
  const enBaseZ = espButtons.en.position.z
  const bootBaseZ = espButtons.boot.position.z
  const knobBasePosition = knob.position.clone()

  function updateLedBlink(now = performance.now()) {
    const powered = powerOn && usbConnected
    if (!powered) {
      pwrLedMat.color.set('#6b1d20')
      pwrLedMat.emissive.set('#000000')
      pwrLedMat.emissiveIntensity = 0
      pwrLedHalo.visible = false
      return
    }
    if (!isRunning) {
      pwrLedMat.color.set('#e34a4e')
      pwrLedMat.emissive.set('#ff3b3f')
      pwrLedMat.emissiveIntensity = 2.0
      pwrLedHalo.visible = true
      pwrLedHalo.material.opacity = 0.28
      return
    }
    const blinkOn = Math.floor(now / 320) % 2 === 0
    if (blinkOn) {
      pwrLedMat.color.set('#ff8f92')
      pwrLedMat.emissive.set('#ff2429')
      pwrLedMat.emissiveIntensity = 3.4
      pwrLedHalo.visible = true
      pwrLedHalo.material.opacity = 0.65
    } else {
      pwrLedMat.color.set('#5a1619')
      pwrLedMat.emissive.set('#220506')
      pwrLedMat.emissiveIntensity = 0.1
      pwrLedHalo.visible = false
    }
  }

  function updatePower() {
    const powered = powerOn && usbConnected
    updateLedBlink()
    powerLever.position.y = powerOn ? 0 : 3
    drawOled(oledLines, powered)
  }

  function setKnobValue(value) {
    knobValue = Math.max(0, Math.min(4095, Math.round(value)))
    const norm = knobValue / 4095
    knob.rotation.z = -(norm * 2 - 1) * (Math.PI * 0.75)
    knob.userData.tooltip = `KNOB 36: ${knobValue}`
    callbacks.onKnobChange?.(knobValue)
  }

  function setSw1Pressed(pressed) {
    sw1Pressed = Boolean(pressed)
    sw1Button.scale.z = sw1Pressed ? 0.72 : 1
    sw1Button.position.z = sw1Pressed ? sw1BaseZ - 1.2 : sw1BaseZ
    callbacks.onSw1Change?.(sw1Pressed)
  }

  function setEnPressed(pressed) {
    enPressed = Boolean(pressed)
    espButtons.en.scale.z = enPressed ? 0.45 : 1
    espButtons.en.position.z = enPressed ? enBaseZ - 0.5 : enBaseZ
    if (enPressed) callbacks.onReset?.()
  }

  function setBootPressed(pressed) {
    bootPressed = Boolean(pressed)
    espButtons.boot.scale.z = bootPressed ? 0.45 : 1
    espButtons.boot.position.z = bootPressed ? bootBaseZ - 0.5 : bootBaseZ
    callbacks.onBootChange?.(bootPressed)
    if (bootPressed) callbacks.onBoot?.()
  }

  function pressControl(control, ray) {
    if (control === 'sw1') {
      setSw1Pressed(true)
    } else if (control === 'power') {
      powerOn = !powerOn
      updatePower()
      callbacks.onPowerChange?.(powerOn)
    } else if (control === 'oled') {
      callbacks.onOledClick?.()
    } else if (control === 'en') {
      setEnPressed(true)
    } else if (control === 'boot') {
      setBootPressed(true)
    } else if (control === 'knob') {
      callbacks.onOpenKnob?.()
    }
  }

  function hitControl(ray) {
    const hits = ray.intersectObject(group, true)
    for (const hit of hits) {
      let object = hit.object
      while (object) {
        if (object.userData.control) return { name: object.userData.control, hit }
        object = object.parent
      }
    }
    return null
  }

  return {
    usbCable,
    point,
    getPowerState() { return powerOn && usbConnected },
    getHardwareState() { return { powerOn, usbConnected, sw1Pressed, enPressed, bootPressed, knobValue } },
    setBoardCallbacks(next) {
      callbacks = next ?? {}
    },
    hitControl,
    pressControl,
    releaseControl(control) {
      if (control === 'sw1') setSw1Pressed(false)
      else if (control === 'en') setEnPressed(false)
      else if (control === 'boot') setBootPressed(false)
    },
    setSw1Pressed,
    setEnPressed,
    setBootPressed,
    setKnobValue,
    setPowerOn(value) {
      powerOn = Boolean(value)
      updatePower()
    },
    setOledPopupLines(lines) {
      oledLines = lines
      drawOled(oledLines, powerOn && usbConnected)
    },
    setUsbConnected(connected) {
      usbConnected = Boolean(connected)
      usbCable.visible = usbConnected
      updatePower()
      callbacks.onUsbChange?.(usbConnected)
    },
    setOledLines(lines) {
      oledLines = lines
      drawOled(oledLines, powerOn && usbConnected)
    },
    setRunning(active) {
      isRunning = Boolean(active)
      updateLedBlink()
    },
    updateLedBlink,
  }
}

export function buildBoardById(group, boardId = 'nkp_one') {
  return boardId === 'nkp_v2' ? buildNkpV2Board(group) : buildBoard(group)
}

export function createNkp3d(element, overlay, boardId = 'nkp_one') {
  element.classList.add('webgl-model')
  overlay.classList.add('model-object')

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  element.append(renderer.domElement, overlay)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 4000)
  scene.add(new THREE.HemisphereLight('#f0f5ff', '#183326', 2.1))

  const keyLight = new THREE.DirectionalLight('#fff0d7', 3.2)
  keyLight.position.set(-140, 220, 280)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1536, 1536)
  keyLight.shadow.camera.left = -180
  keyLight.shadow.camera.right = 180
  keyLight.shadow.camera.top = 150
  keyLight.shadow.camera.bottom = -150
  keyLight.shadow.bias = -0.0004
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight('#9cc8ff', 1.15)
  fillLight.position.set(190, -100, 160)
  scene.add(fillLight)

  const board = new THREE.Group()
  scene.add(board)
  const screen = buildBoardById(board, boardId)
  const { usbCable } = screen
  // Include the attached USB-C plug & cord in fitRadius so rotating 360° never clips the board or USB plug
  usbCable.visible = true
  board.updateMatrixWorld(true)
  const cameraTarget = board.getWorldPosition(new THREE.Vector3())
  const bounds = new THREE.Box3().setFromObject(board)
  const boundsSphere = bounds.getBoundingSphere(new THREE.Sphere())
  const fitRadius = boundsSphere.radius + boundsSphere.center.distanceTo(cameraTarget)
  usbCable.visible = false

  let width = 0
  let height = 0
  let baseDistance = 400
  let minimumZoomFactor = 1
  let zoomFactor = 1
  let onUpdate = () => {}
  let disposed = false

  function fitCamera() {
    const halfFovY = THREE.MathUtils.degToRad(camera.fov / 2)
    const halfFovX = Math.atan(Math.tan(halfFovY) * camera.aspect)
    const limitingHalfFov = Math.min(halfFovY, halfFovX)
    const distanceForMargin = margin => Math.max(
      (fitRadius * margin) / Math.sin(limitingHalfFov),
      1,
    )
    baseDistance = distanceForMargin(1.18)
    const minDistance = distanceForMargin(1.04)
    minimumZoomFactor = minDistance / baseDistance
    zoomFactor = Math.max(zoomFactor, minimumZoomFactor)
    camera.position.copy(cameraTarget)
    camera.position.z += Math.max(baseDistance * zoomFactor, minDistance)
    camera.lookAt(cameraTarget)
    camera.updateProjectionMatrix()
  }

  function render() {
    if (disposed || width < 2 || height < 2 || ![camera.position.x, camera.position.y, camera.position.z, camera.aspect].every(Number.isFinite)) return
    renderer.render(scene, camera)
    onUpdate()
  }

  function resize() {
    if (disposed) return
    const nextWidth = element.clientWidth
    const nextHeight = element.clientHeight
    if (nextWidth < 2 || nextHeight < 2) return
    width = nextWidth
    height = nextHeight

    renderer.setSize(width, height, false)
    camera.aspect = width / height
    fitCamera()
    render()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(element)
  let activeControl = null

  function boardRay(event) {
    const rect = renderer.domElement.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera({
      x: 2 * (event.clientX - rect.left) / rect.width - 1,
      y: 1 - 2 * (event.clientY - rect.top) / rect.height,
    }, camera)
    return ray
  }

  renderer.domElement.addEventListener('pointermove', event => {
    if (activeControl?.name === 'knob' && event.buttons) {
      return
    }
    const control = screen.hitControl(boardRay(event))
    renderer.domElement.style.cursor = control ? 'pointer' : 'default'
    renderer.domElement.title = control?.name === 'knob'
      ? `Potentiometer: ${screen.getHardwareState().knobValue}`
      : control?.name === 'sw1'
        ? (boardId === 'nkp_v2' ? 'SW OK / GPIO13' : 'SW1 / GPIO15')
        : control?.name === 'oled'
          ? 'เปิดหน้าจอ OLED'
          : control?.name === 'power'
            ? 'สวิตช์ Power'
            : control?.name === 'en'
              ? 'Reset / EN'
              : control?.name === 'boot'
                ? 'BOOT'
                : ''
  })
  renderer.domElement.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    const ray = boardRay(event)
    const control = screen.hitControl(ray)
    if (!control) return
    event.preventDefault()
    event.stopPropagation()
    activeControl = control
    screen.pressControl(control.name, ray)
    render()
  })
  window.addEventListener('pointerup', event => {
    if (activeControl?.name === 'sw1' || activeControl?.name === 'en' || activeControl?.name === 'boot') {
      screen.releaseControl(activeControl.name)
      render()
    }
    activeControl = null
  })

  return {
    hitsBoard(event) {
      const rect = element.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      ray.setFromCamera({
        x: 2 * (event.clientX - rect.left) / rect.width - 1,
        y: 1 - 2 * (event.clientY - rect.top) / rect.height,
      }, camera)
      return ray.intersectObject(board, true).length > 0
    },
    setRotation(pitch, yaw, roll = 0) {
      board.rotation.order = 'XYZ'
      board.rotation.x = THREE.MathUtils.degToRad(pitch)
      board.rotation.y = THREE.MathUtils.degToRad(yaw)
      board.rotation.z = THREE.MathUtils.degToRad(-roll)
      render()
    },
    zoomBy(deltaY) {
      const currentZoom = Math.max(zoomFactor, minimumZoomFactor)
      zoomFactor = THREE.MathUtils.clamp(currentZoom * Math.exp(deltaY * 0.0015), minimumZoomFactor, 2.5)
      fitCamera()
      render()
    },
    projectPoint({ x, y, z }) {
      if (width === 0 || height === 0) return { x: 0, y: 0 }
      const projected = point(x, y, z)
      board.localToWorld(projected)
      projected.project(camera)
      return {
        x: (projected.x * 0.5 + 0.5) * width,
        y: (0.5 - projected.y * 0.5) * height,
      }
    },
    setOnUpdate(callback) {
      onUpdate = callback
      callback()
      render()
    },
    setUsbConnected(connected) {
      screen.setUsbConnected(connected)
      render()
    },
    setOledLines(lines) {
      screen.setOledLines(lines)
      render()
    },
    setBoardCallbacks(callbacks) {
      screen.setBoardCallbacks(callbacks)
    },
    getHardwareState() {
      return screen.getHardwareState()
    },
    dispose() {
      disposed = true
      observer.disconnect()
      scene.traverse(object => {
        if (!object.isMesh && !object.isLine) return
        object.geometry?.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach(material => {
          material?.map?.dispose()
          material?.dispose()
        })
      })
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
