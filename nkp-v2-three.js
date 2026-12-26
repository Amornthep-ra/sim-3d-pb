import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { drawOledFrame, isOledFrame } from './oled-frame.js'

const BOARD_WIDTH = 250
const BOARD_HEIGHT = 180
const HALF_WIDTH = BOARD_WIDTH / 2
const HALF_HEIGHT = BOARD_HEIGHT / 2

function point(x, y, z) {
  return new THREE.Vector3(x - HALF_WIDTH, HALF_HEIGHT - y, z)
}

function standard(color, roughness = 0.52, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function roundedBox(group, x, y, width, height, depth, base, material, radius = 1) {
  const bevel = Math.max(0.05, Math.min(radius, width * 0.45, height * 0.45, depth * 0.45))
  const geometry = new RoundedBoxGeometry(width, height, depth, 3, bevel)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.copy(point(x + width / 2, y + height / 2, base + depth / 2))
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
  const geometry = new THREE.CylinderGeometry(radius, radius, depth, options.segments ?? 24)
  const mesh = new THREE.Mesh(geometry, options.material ?? standard(color, options.roughness, options.metalness))
  mesh.rotation.x = Math.PI / 2
  mesh.position.copy(point(x, y, base + depth / 2))
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function line(group, points, color = '#76b4ff', opacity = 0.38, z = 2.12) {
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
  context.fillStyle = options.color ?? '#e8f1ff'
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
  mesh.position.copy(point(x + width / 2, y + height / 2, options.z ?? 2.16))
  group.add(mesh)
  return mesh
}

function addMountingHoles(group) {
  for (const [x, y] of [[8, 8], [242, 8], [8, 172], [242, 172]]) {
    cylinder(group, x, y, 4.5, 0.35, 2.03, '#d7d9c9', { metalness: 0.65, roughness: 0.32 })
    cylinder(group, x, y, 3.1, 0.44, 2.16, '#0b1526', { roughness: 0.88 })
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.55, 6, 28),
      standard('#c8cdd3', 0.28, 0.72),
    )
    ring.position.copy(point(x, y, 2.47))
    ring.castShadow = true
    group.add(ring)
  }
}

function addCarrierDetails(group) {
  for (let i = 0; i < 24; i++) {
    const y = 16 + (i * 8) % 146
    const x = 44 + (i * 29) % 156
    line(group, [[x, y], [x + 12, y], [x + 18, y + 6], [Math.min(x + 44, 212), y + 6]], '#8ac2ff', 0.25)
  }

  label(group, 'NKP_V2', 132, 140, 34, 7, { z: 2.2, color: '#f4f8ff', size: 150 })
  label(group, 'PRINCE BOT', 131, 148, 36, 4, { z: 2.2, color: '#cfe2ff', size: 105 })
  label(group, 'SW OK', 33, 162, 18, 4.5, { z: 2.2, color: '#eef5ff', size: 105 })
  label(group, 'IO13', 33, 167, 15, 3.8, { z: 2.2, color: '#bfd8ff', size: 92 })
  label(group, 'SERVO 1-5', 148, 19.5, 42, 3.6, { z: 2.2, color: '#e2eeff', size: 96 })
  label(group, '5V', 210, 173, 10, 4.2, { z: 2.2, color: '#f5f9ff', size: 105 })
  label(group, 'GND', 225, 173, 12, 4.2, { z: 2.2, color: '#f5f9ff', size: 105 })

  const outerLabels = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7']
  outerLabels.forEach((txt, i) => {
    label(group, txt, 0, 29 + i * 19, 8.5, 3.4, { z: 2.22, color: '#eef5ff', size: 95 })
  })
  label(group, 'A12', 41.5, 48, 11, 3.4, { z: 2.22, color: '#cfe4ff', size: 92 })
  label(group, 'A13', 41.5, 86, 11, 3.4, { z: 2.22, color: '#cfe4ff', size: 92 })
  label(group, 'A14', 41.5, 124, 11, 3.4, { z: 2.22, color: '#cfe4ff', size: 92 })

  for (const [mLabel, y] of [['M4', 29], ['M3', 59], ['M2', 89], ['M1', 119]]) {
    label(group, mLabel, 200, y, 12, 4.2, { z: 2.22, color: '#f0f7ff', size: 112 })
  }
}

function addJstBank(group) {
  const outerMat = standard('#eef0eb', 0.42)
  const innerMat = standard('#e6e9e4', 0.44)
  const slotMat = standard('#242a2e', 0.82)
  const pinMat = standard('#c9b272', 0.32, 0.65)

  const ys = [31, 50, 69, 88, 107, 126, 145]
  // Outer column (A1-A7)
  for (const y of ys) {
    roundedBox(group, 14 - 5.8, y - 7.4, 11.6, 14.8, 6.2, 2.1, outerMat, 1.0)
    for (const offset of [-3.6, 0, 3.6]) {
      roundedBox(group, 14 - 1.35, y + offset - 0.85, 2.7, 1.7, 0.55, 7.85, slotMat, 0.2)
      roundedBox(group, 14 - 0.65, y + offset - 0.4, 1.3, 0.8, 0.18, 7.95, pinMat, 0.1)
    }
  }
  // Inner column (A12-A14 + I2C/expansion sockets matching NKP_V2.jpg)
  for (const y of ys) {
    roundedBox(group, 35 - 5.8, y - 7.4, 11.6, 14.8, 6.8, 2.1, innerMat, 1.0)
    for (const offset of [-3.6, 0, 3.6]) {
      roundedBox(group, 35 - 1.35, y + offset - 0.85, 2.7, 1.7, 0.55, 8.45, slotMat, 0.2)
      roundedBox(group, 35 - 0.65, y + offset - 0.4, 1.3, 0.8, 0.18, 8.55, pinMat, 0.1)
    }
  }
  // Top-edge white I2C / expansion JST sockets above ESP32
  for (const x of [76, 102]) {
    roundedBox(group, x - 9, 4, 18, 11, 6.2, 2.1, outerMat, 1.0)
    for (const dx of [-5, -1.7, 1.7, 5]) {
      roundedBox(group, x + dx - 0.8, 8.2, 1.6, 2.4, 0.5, 7.85, slotMat, 0.15)
    }
  }
}

function addTactileSwitch(group) {
  // Bottom-left tactile push button SW OK (GPIO13) matching NKP_V2.jpg
  const base = roundedBox(group, 17.5, 156.5, 13, 13, 3.2, 2.2, standard('#252a30', 0.58), 0.9)
  const bezel = roundedBox(group, 18.8, 157.8, 10.4, 10.4, 0.9, 5.2, standard('#cfd6dc', 0.28, 0.72), 0.7)
  base.userData.control = 'sw1'
  bezel.userData.control = 'sw1'
  for (const [cx, cy] of [[20.2, 159.2], [27.8, 159.2], [20.2, 166.8], [27.8, 166.8]]) {
    const rivet = cylinder(group, cx, cy, 0.95, 0.55, 5.9, '#1c2026', { roughness: 0.7, segments: 12 })
    rivet.userData.control = 'sw1'
  }
  const cap = cylinder(group, 24, 163, 3.6, 4.4, 5.8, '#1b2027', { roughness: 0.35 })
  cap.userData.control = 'sw1'
  return cap
}

function addEsp32Module(group) {
  // Underlying green IMU / gyro daughterboard visible under ESP32 in NKP_V2.jpg
  roundedBox(group, 67, 132, 42, 30, 3.2, 2.2, standard('#1d7446', 0.48), 1.0)
  roundedBox(group, 74, 146, 28, 12, 1.6, 5.3, standard('#1a2228', 0.62), 0.5)

  // Female header risers supporting the black ESP32 DevKit
  for (const x of [56, 115]) {
    roundedBox(group, x, 24, 5.2, 124, 5.2, 2.2, standard('#15191e', 0.65), 0.5)
  }

  // Black ESP32 DevKit PCB
  roundedBox(group, 55, 22, 66, 134, 2.8, 7.2, standard('#14191f', 0.52), 1.6)

  // Dual 15-pin gold headers
  for (let i = 0; i < 15; i++) {
    const y = 27 + i * 7.8
    for (const x of [58.5, 117.5]) {
      cylinder(group, x, y, 1.5, 0.48, 10.0, '#d8b96f', { metalness: 0.7, roughness: 0.3, segments: 12 })
      cylinder(group, x, y, 0.65, 0.52, 10.18, '#2d3236', { roughness: 0.75, segments: 12 })
    }
  }

  // PCB Wi-Fi antenna traces at top
  for (let i = 0; i < 6; i++) {
    const y = 24.5 + i * 1.7
    line(group, [[70, y], [106, y], [108, y + 0.9]], '#c5a15a', 0.85, 10.15)
  }

  // Brushed silver ESP32-WROOM RF shield
  roundedBox(group, 65, 36, 46, 48, 2.8, 10.0, standard('#bec7c4', 0.28, 0.76), 1.5)
  roundedBox(group, 67, 38, 42, 44, 0.45, 12.82, standard('#d8ddd9', 0.26, 0.62), 0.6)
  label(group, 'ESPRESSIF', 69, 43, 38, 6.5, { z: 13.34, color: '#1b2425', size: 138 })
  label(group, 'ESP32-WROOM', 68, 53, 40, 6.5, { z: 13.34, color: '#222d2e', size: 130 })
  label(group, 'Wi-Fi + BT', 70, 63, 36, 5.5, { z: 13.34, color: '#2f3a3b', size: 110 })
  label(group, 'CE', 70, 72, 12, 6.5, { z: 13.34, color: '#1b2425', size: 138 })

  // USB-UART IC & voltage regulator on ESP32 DevKit
  roundedBox(group, 82, 95, 13, 21, 1.8, 10.0, standard('#1c2227', 0.58), 0.5)
  roundedBox(group, 67, 106, 10, 10, 2.0, 10.0, standard('#181d22', 0.62), 0.5)
  // Small SMD LEDs (PWR / D2) on ESP32
  roundedBox(group, 79, 88, 3.2, 2.0, 0.8, 10.0, standard('#f1f5f9', 0.35), 0.2)
  roundedBox(group, 94, 88, 3.2, 2.0, 0.8, 10.0, standard('#93c5fd', 0.35), 0.2)

  // EN & BOOT micro-tactile buttons flanking USB-C
  const espButtons = {}
  for (const x of [63, 105]) {
    const controlName = x === 63 ? 'en' : 'boot'
    const housing = roundedBox(group, x, 134, 8, 8, 2.0, 10.0, standard('#b6bfc2', 0.3, 0.58), 0.6)
    housing.userData.control = controlName
    const cap = cylinder(group, x + 4, 138, 2.2, 0.95, 12.0, '#1d2228', { roughness: 0.78 })
    cap.userData.control = controlName
    espButtons[controlName] = cap
  }

  // USB Type-C metallic port at bottom center of ESP32
  roundedBox(group, 78, 139, 20, 19, 5.8, 10.0, standard('#bfc8cd', 0.25, 0.78), 1.6)
  roundedBox(group, 81, 144, 14, 10, 2.3, 15.2, standard('#252c31', 0.48, 0.32), 0.9)
  roundedBox(group, 82.5, 146, 11, 6, 0.6, 17.3, standard('#080d11', 0.88), 0.5)
  return espButtons
}

function addServoHeaders(group) {
  // 5-channel Servo header (S1–S5: IO2, IO4, IO5, IO18, IO19) above OLED
  const rowColors = ['#dfb12f', '#c9433e', '#1f262d']
  for (let ch = 0; ch < 5; ch++) {
    const x = 149 + ch * 9.5
    for (let row = 0; row < 3; row++) {
      const y = 6.5 + row * 4.8
      roundedBox(group, x - 2.3, y - 2.1, 4.6, 4.2, 3.2, 2.2, standard(rowColors[row], 0.45), 0.4)
      cylinder(group, x, y, 0.78, 5.4, 5.0, '#d8c382', { metalness: 0.72, roughness: 0.28, segments: 10 })
    }
  }
}

function addDisplay(group) {
  // Blue 0.96" OLED carrier PCB
  roundedBox(group, 134, 24, 70, 68, 2.6, 4.8, standard('#16549a', 0.4, 0.18), 2.0)
  for (const [x, y] of [[138, 28], [200, 28], [138, 88], [200, 88]]) {
    cylinder(group, x, y, 2.5, 0.75, 7.1, '#d3d6c8', { metalness: 0.55, roughness: 0.36 })
    cylinder(group, x, y, 1.05, 0.8, 7.35, '#122238', { roughness: 0.78 })
  }

  // Dark bezel + glossy blue-tinted OLED glass
  const bezel = roundedBox(group, 135.5, 35, 67, 44, 2.8, 7.3, standard('#0f1a2d', 0.42, 0.22), 1.8)
  const glass = roundedBox(group, 138.5, 38, 61, 38, 0.5, 9.95, new THREE.MeshPhysicalMaterial({
    color: '#1b2b63',
    roughness: 0.16,
    metalness: 0.22,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
  }), 1.2)
  bezel.userData.control = 'oled'
  glass.userData.control = 'oled'

  const oledCanvas = document.createElement('canvas')
  oledCanvas.width = 512
  oledCanvas.height = 256
  const oledCtx = oledCanvas.getContext('2d')
  const oledTexture = new THREE.CanvasTexture(oledCanvas)
  oledTexture.colorSpace = THREE.SRGBColorSpace
  const oledScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(57, 33),
    new THREE.MeshBasicMaterial({ map: oledTexture, transparent: true, depthWrite: false }),
  )
  oledScreen.position.copy(point(169, 57, 10.55))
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
    if (isOledFrame(lines)) {
      drawOledFrame(oledCtx, lines, { ink: '#e0f2fe', paper: '#07152a' })
      oledTexture.needsUpdate = true
      return
    }
    oledCtx.fillStyle = '#07152a'
    oledCtx.fillRect(0, 0, 512, 256)
    oledCtx.textAlign = 'left'
    oledCtx.textBaseline = 'middle'
    oledCtx.fillStyle = '#60a5fa'
    oledCtx.font = 'bold 30px monospace'
    oledCtx.fillText('NKP_V2 OLED', 20, 34)
    oledCtx.strokeStyle = '#1d4ed8'
    oledCtx.lineWidth = 3
    oledCtx.beginPath()
    oledCtx.moveTo(18, 56)
    oledCtx.lineTo(494, 56)
    oledCtx.stroke()
    oledCtx.fillStyle = '#e0f2fe'
    const display = lines.length ? lines.slice(-3) : ['USB-C: READY', 'M1-M4 · S1-S5', 'Press Run']
    display.forEach((txt, idx) => {
      drawFittedLine(txt, 20, 102 + idx * 52, 472, 26, 13)
    })
    oledTexture.needsUpdate = true
  }
  drawOled([], false)

  // Copper flex ribbon cable at bottom of OLED
  roundedBox(group, 155, 80, 28, 11, 1.4, 7.4, standard('#a4763c', 0.36, 0.45), 0.5)
  for (let i = 0; i < 10; i++) {
    box(group, 157 + i * 2.4, 81.5, 0.85, 8, 0.25, 8.85, '#d6b162', { radius: 0.1 })
  }
  oledScreen.userData.control = 'oled'
  return { drawOled, oledScreen }
}

function addMotorTerminalsAndLeds(group) {
  // Long green 8-pin screw terminal block on right edge (M4, M3, M2, M1)
  const blockGreen = standard('#3ea355', 0.46)
  const recessGreen = standard('#2a7a3d', 0.56)
  const screwMat = standard('#cfd6d1', 0.28, 0.65)
  const slotMat = standard('#3b4642', 0.72)

  for (let i = 0; i < 8; i++) {
    const y = 23 + i * 15
    roundedBox(group, 226, y, 21, 14.8, 9.2, 2.8, blockGreen, 0.9)
    roundedBox(group, 228, y + 1.4, 17, 12, 0.55, 11.75, recessGreen, 0.45)
    cylinder(group, 237, y + 7.4, 4.1, 1.0, 12.15, '#cfd6d1', { material: screwMat })
    box(group, 234.8, y + 6.9, 4.4, 0.85, 0.25, 13.1, '#3b4642', { material: slotMat, radius: 0.1 })
  }

  // 8 translucent 3mm motor direction LEDs (2 per channel: M4..M1)
  const channels = ['M4', 'M3', 'M2', 'M1']
  const motorLeds = {}
  channels.forEach((ch, idx) => {
    const yA = 23 + idx * 30 + 7.4
    const yB = 23 + idx * 30 + 22.4
    const matA = new THREE.MeshPhysicalMaterial({
      color: '#d8e6f2',
      roughness: 0.18,
      metalness: 0.05,
      transmission: 0.35,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    })
    const matB = new THREE.MeshPhysicalMaterial({
      color: '#d8e6f2',
      roughness: 0.18,
      metalness: 0.05,
      transmission: 0.35,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    })
    cylinder(group, 216, yA, 3.0, 4.6, 2.2, '#d8e6f2', { material: matA, segments: 18 })
    cylinder(group, 216, yB, 3.0, 4.6, 2.2, '#d8e6f2', { material: matB, segments: 18 })
    const domeGeo = new THREE.SphereGeometry(3.0, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)
    const domeA = new THREE.Mesh(domeGeo, matA)
    domeA.rotation.x = Math.PI / 2
    domeA.position.copy(point(216, yA, 6.8))
    const domeB = new THREE.Mesh(domeGeo, matB)
    domeB.rotation.x = Math.PI / 2
    domeB.position.copy(point(216, yB, 6.8))
    group.add(domeA, domeB)
    motorLeds[ch] = { fwd: matA, rev: matB }
  })

  return motorLeds
}

function addPowerSection(group) {
  // Brushed aluminum SMD electrolytic capacitors matching NKP_V2.jpg
  for (const [x, y, r, h] of [
    [189, 108, 9.2, 12],
    [180, 131, 9.8, 12.5],
    [131, 154, 6.8, 10],
  ]) {
    roundedBox(group, x - r - 0.6, y - r - 0.6, (r + 0.6) * 2, (r + 0.6) * 2, 1.5, 2.1, standard('#1c2229', 0.68), 0.7)
    cylinder(group, x, y, r, h, 3.4, '#c7cfd6', { metalness: 0.72, roughness: 0.28 })
    cylinder(group, x, y, r * 0.88, 0.5, 3.4 + h - 0.1, '#dfe5eb', { metalness: 0.62, roughness: 0.24 })
    line(group, [[x - r * 0.45, y], [x + r * 0.45, y]], '#5e6b78', 0.85, 3.4 + h + 0.45)
  }

  // Onboard piezo buzzer (IO12)
  cylinder(group, 148, 114, 7.6, 8.2, 2.2, '#181d22', { roughness: 0.55 })
  cylinder(group, 148, 114, 2.2, 0.8, 10.2, '#070a0d', { roughness: 0.9 })
  label(group, 'BZ', 143, 123, 10, 3.4, { z: 2.2, color: '#cfe4ff', size: 95 })

  // Silver slide Power Switch at bottom-right (matching NKP_V2.jpg)
  const swHousing = roundedBox(group, 161, 152, 34, 18, 9.2, 2.4, standard('#cfd6dc', 0.26, 0.78), 1.0)
  const swSlot = roundedBox(group, 166, 158, 24, 9, 2.2, 10.8, standard('#161b20', 0.55), 0.7)
  const lever = roundedBox(group, 174, 162, 8.5, 16, 4.6, 4.8, standard('#1f252c', 0.42), 0.9)
  swHousing.userData.control = 'power'
  swSlot.userData.control = 'power'
  lever.userData.control = 'power'

  // 2-pin green POWER IN screw terminal (5V / GND) at bottom-right corner
  const blockGreen = standard('#3ea355', 0.46)
  const recessGreen = standard('#2a7a3d', 0.56)
  for (let i = 0; i < 2; i++) {
    const x = 207 + i * 16
    roundedBox(group, x, 152, 15.8, 20, 9.2, 2.8, blockGreen, 0.9)
    roundedBox(group, x + 1.4, 153.8, 13, 16.4, 0.55, 11.75, recessGreen, 0.45)
    cylinder(group, x + 7.9, 162, 4.3, 1.0, 12.15, '#cfd6d1', { metalness: 0.65, roughness: 0.28 })
    box(group, x + 5.7, 161.5, 4.4, 0.85, 0.25, 13.1, '#3b4642', { radius: 0.1 })
  }

  return lever
}

function addUsbCable(group) {
  const usb = new THREE.Group()
  const bootMat = standard('#1a1e24', 0.38, 0.08)
  const steelMat = standard('#cfd6dd', 0.22, 0.86)
  const cordMat = standard('#16191f', 0.36, 0.06)

  // Silver USB-C plug collar seated into ESP32 USB receptacle at (88, 158, 12.8)
  roundedBox(usb, 81.5, 156, 13, 9, 4.4, 10.6, steelMat, 1.2)
  roundedBox(usb, 80.5, 164, 15, 17, 7.6, 9.0, bootMat, 1.8)
  for (let i = 0; i < 3; i++) {
    roundedBox(usb, 83.5 + i * 0.4, 181 + i * 3.2, 9 - i * 0.8, 2.2, 5.8 - i * 0.4, 9.9 + i * 0.2, bootMat, 0.7)
  }
  const curve = new THREE.CatmullRomCurve3([
    point(88, 190, 12.8),
    point(88, 212, 10.0),
    point(92, 236, 6.2),
    point(101, 258, 3.0),
  ])
  const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 2.4, 12, false), cordMat)
  cord.castShadow = true
  usb.add(cord)

  const linkLed = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 1.4, 0.6),
    new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: new THREE.Color('#60a5fa'),
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  )
  linkLed.position.copy(point(88, 172, 16.7))
  usb.add(linkLed)

  usb.visible = false
  group.add(usb)
  return usb
}

export function buildNkpV2Board(group) {
  // Royal blue carrier PCB
  roundedBox(group, 0, 0, BOARD_WIDTH, BOARD_HEIGHT, 4, -2, standard('#1450a6', 0.42, 0.08), 4)
  addCarrierDetails(group)
  addMountingHoles(group)
  addJstBank(group)
  const swOkButton = addTactileSwitch(group)
  const espButtons = addEsp32Module(group)
  addServoHeaders(group)
  const { drawOled } = addDisplay(group)
  const motorLeds = addMotorTerminalsAndLeds(group)
  const powerLever = addPowerSection(group)

  // Red Power LED near bottom-right power section
  cylinder(group, 152, 162, 3.2, 2.6, 2.2, '#8e2228', { roughness: 0.3 })
  const pwrLedMat = new THREE.MeshStandardMaterial({
    color: '#e34a4e',
    roughness: 0.22,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  })
  cylinder(group, 152, 162, 2.4, 1.5, 4.6, '#e34a4e', { material: pwrLedMat })
  const pwrLedHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 5.8, 24),
    new THREE.MeshBasicMaterial({
      color: '#ff3b3f',
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  pwrLedHalo.position.copy(point(152, 162, 5.0))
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
  const swBaseZ = swOkButton.position.z
  const enBaseZ = espButtons.en.position.z
  const bootBaseZ = espButtons.boot.position.z
  const leverBaseX = powerLever.position.x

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

  function setMotorStates(states = {}) {
    const powered = powerOn && usbConnected
    for (const [ch, pair] of Object.entries(motorLeds)) {
      const info = powered ? states[ch] : null
      const active = Boolean(info?.active)
      const dir = info?.dir ?? 1
      const fwdOn = active && dir >= 0
      const revOn = active && dir < 0
      pair.fwd.color.set(fwdOn ? '#4ade80' : '#d8e6f2')
      pair.fwd.emissive.set(fwdOn ? '#22c55e' : '#000000')
      pair.fwd.emissiveIntensity = fwdOn ? 2.4 : 0
      pair.rev.color.set(revOn ? '#fbbf24' : '#d8e6f2')
      pair.rev.emissive.set(revOn ? '#f59e0b' : '#000000')
      pair.rev.emissiveIntensity = revOn ? 2.4 : 0
    }
  }

  function updatePower() {
    const powered = powerOn && usbConnected
    updateLedBlink()
    powerLever.position.x = powerOn ? leverBaseX + 3.5 : leverBaseX - 3.5
    drawOled(oledLines, powered)
    if (!powered) setMotorStates({})
  }

  function setKnobValue(value) {
    knobValue = Math.max(0, Math.min(4095, Math.round(value)))
    callbacks.onKnobChange?.(knobValue)
  }

  function setSw1Pressed(pressed) {
    sw1Pressed = Boolean(pressed)
    swOkButton.scale.z = sw1Pressed ? 0.65 : 1
    swOkButton.position.z = sw1Pressed ? swBaseZ - 1.0 : swBaseZ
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

  function pressControl(control) {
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

  updatePower()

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
    setMotorStates,
    updateLedBlink,
  }
}
