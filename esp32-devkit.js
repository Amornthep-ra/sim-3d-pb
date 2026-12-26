import * as THREE from 'three'
import {
  BOARD_WIDTH, BOARD_HEIGHT, MODULE_BASE, MODULE_TOP, SILVER, SOLDER, GOLD, point, createBatch, roundedOutline,
  artwork, addPcb, addDecal, print, disc, path, addStack, addChip, addIc, addTantalum, controlGroup,
} from './board-kit.js'

// The 30-pin ESP32 DevKit with USB-C that both NKP boards carry. Coordinates are its place
// on NKP_ONE; another board shifts the group it is built in.
export const ESP = { x0: 51.9, y0: 33.8, x1: 131.5, y1: 180.7 }
export const ESP_PINS = Array.from({ length: 15 }, (_, i) => 53.3 + i * 7.107)
export const ESP_COLUMNS = [55.9, 127.5]
const ESP_LABELS = [
  ['EN', 'VP', 'VN', 'D34', 'D35', 'D32', 'D33', 'D25', 'D26', 'D27', 'D14', 'D12', 'D13', 'GND', 'VIN'],
  ['D23', 'D22', 'TX0', 'RX0', 'D21', 'D19', 'D18', 'D5', 'D17', 'D16', 'D4', 'D2', 'D15', 'GND', '3V3'],
]

function drawEsp32(ctx) {
  ctx.fillStyle = '#111317'
  ctx.fillRect(ESP.x0, ESP.y0, 80, 147)
  ctx.lineJoin = 'round'
  for (let i = 0; i < 13; i++) {
    const x = 64 + i * 4.2
    path(ctx, [[x, 106], [x, 112 + (i % 4) * 2], [x + 3, 116 + (i % 4) * 2], [x + 3, 158 - (i % 3) * 5]], '#1d2026', 0.7)
  }
  path(ctx, [[60.6, 60], [60.6, 160], [66, 166]], '#1d2026', 0.8)
  path(ctx, [[122.6, 60], [122.6, 158], [118, 163]], '#1d2026', 0.8)
  for (let i = 0; i < 34; i++) disc(ctx, 63 + (i * 23.7) % 57, 109 + (i * 17.9) % 68, 0.45, '#08090a')

  for (const [side, x] of ESP_COLUMNS.entries()) {
    ESP_PINS.forEach((y, i) => {
      if (i) disc(ctx, x, y, 2.5, '#b9bdb9')
      else {
        ctx.fillStyle = '#b9bdb9'
        ctx.fillRect(x - 2.4, y - 2.4, 4.8, 4.8)
      }
      print(ctx, ESP_LABELS[side][i], side ? x - 4.7 : x + 4.7, y, 4, { rot: -Math.PI / 2, weight: 600, width: 6.9 })
    })
  }
  print(ctx, 'PWR', 89.7, 111.2, 4, { weight: 400 })
  print(ctx, 'D2', 105.9, 111.2, 4, { weight: 400 })
  print(ctx, 'EN', 75.9, 170, 3.4, { rot: -Math.PI / 2, weight: 400 })
  print(ctx, 'BOOT', 106, 170, 3.2, { rot: -Math.PI / 2, weight: 400 })
  ctx.strokeStyle = '#d9dcd9'
  ctx.lineWidth = 0.4
  for (const x of [69.2, 112]) {
    path(ctx, [[x - 5, 166], [x - 5, 163], [x - 3, 163]], '#d9dcd9', 0.4)
    path(ctx, [[x + 5, 173.4], [x + 5, 176.6], [x + 3, 176.6]], '#d9dcd9', 0.4)
  }
  ctx.strokeRect(65.2, 113.6, 15, 8)
}

function drawShield(ctx) {
  const steel = ctx.createLinearGradient(69, 53, 114, 103)
  steel.addColorStop(0, '#dddcd6')
  steel.addColorStop(0.45, '#cac9c2')
  steel.addColorStop(0.6, '#d5d4cd')
  steel.addColorStop(1, '#bbbab3')
  ctx.fillStyle = steel
  ctx.fillRect(69, 52, 46, 52)
  const engraved = { color: '#8f8e87', weight: 400 }
  print(ctx, 'ESP32-WROOM-32', 91.7, 60.5, 3.9, { ...engraved, weight: 600 })
  ctx.strokeStyle = '#8f8e87'
  ctx.lineWidth = 0.7
  for (const x of [88.4, 94.8]) {
    ctx.beginPath()
    ctx.arc(x, 68.4, 2.5, Math.PI * 0.38, Math.PI * 1.62)
    ctx.stroke()
  }
  path(ctx, [[92.4, 68.4], [94.8, 68.4]], '#8f8e87', 0.7)
  ctx.lineWidth = 0.4
  ctx.beginPath()
  ctx.arc(78, 78, 4.2, 0, Math.PI * 2)
  ctx.stroke()
  path(ctx, [[74.6, 76.6], [81.4, 76.6]], '#8f8e87', 0.4)
  path(ctx, [[75.6, 79.4], [81, 79.4]], '#8f8e87', 0.4)
  path(ctx, [[78, 74.4], [78, 79.4]], '#8f8e87', 0.4)
  ctx.strokeRect(84.4, 76.2, 4.4, 3.6)
  print(ctx, 'R', 86.6, 78.2, 2.8, engraved)
  print(ctx, '211-161007', 99.6, 78.2, 3.4, engraved)
  print(ctx, 'FCC ID:2AC7Z-ESPWROOM32', 91.7, 88, 2.9, { ...engraved, width: 38 })
  disc(ctx, 74.8, 97.2, 0.95, '#1d1d1c')
}

export function addEsp32Module(group, batch) {
  const corners = [[58.6, 40.4], [124.8, 40.4], [58.6, 174.4], [124.8, 174.4]].map(([x, y]) => [x, y, 4.3])
  addPcb(group, batch, roundedOutline(ESP.x0, ESP.y0, ESP.x1, ESP.y1, 3.4, corners),
    [ESP.x0, ESP.y0, ESP.x1, ESP.y1], MODULE_BASE, MODULE_TOP,
    { mask: '#111317', edge: '#55564a', map: artwork(ESP.x0, ESP.y0, ESP.x1, ESP.y1, 12, drawEsp32) })
  for (const x of ESP_COLUMNS) addStack(batch, x, ESP_PINS)

  // WROOM-32: antenna board, shield can and castellated pads
  batch.box('matte', '#101114', 91.7, 70.2, 51.2, 72.8, MODULE_TOP - 0.1, 2.4)
  for (const [x, y, w, h] of [
    [72, 43, 1.1, 13], [77, 37, 11, 1.1], [82, 43, 1.1, 13], [86.5, 49, 10, 1.1], [91, 43, 1.1, 13],
    [95.5, 37, 10, 1.1], [100, 43, 1.1, 13], [105, 37, 11, 1.1], [110, 42, 1.1, 11],
  ]) batch.box('matte', '#24272c', x, y, w, h, MODULE_TOP + 2, 0.7)
  batch.box('metal', '#c4c4bd', 91.7, 78, 46.4, 52.2, MODULE_TOP + 2.2, 1.1, { r: 0.4 })
  batch.box('metal', '#d9d8d1', 91.7, 78, 44.6, 50.4, MODULE_TOP + 2.2, 6.6, { r: 1.1, seg: 2 })
  const shield = addDecal(group, 70, 53.6, 113.4, 102.4, MODULE_TOP + 8.8, 14, drawShield,
    { roughness: 0.5, metalness: 0.2 })
  shield.receiveShadow = true
  for (let i = 0; i < 14; i++) {
    const y = 54.4 + i * 3.74
    for (const side of [-1, 1]) {
      batch.box('metal', GOLD, 91.7 + side * 24.4, y, 2.7, 1.9, MODULE_TOP + 2, 0.55)
      batch.box('metal', SOLDER, 91.7 + side * 26.6, y, 2.6, 2.1, MODULE_TOP - 0.1, 1.8, { r: 0.5 })
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = 74.9 + i * 3.74
    batch.box('metal', GOLD, x, 105.2, 1.9, 2.7, MODULE_TOP + 2, 0.55)
    batch.box('metal', SOLDER, x, 107.6, 2.1, 2.8, MODULE_TOP - 0.1, 1.8, { r: 0.5 })
  }

  const z = MODULE_TOP
  // USB-serial bridge, 3.3 V regulator and auto-reset transistors
  addIc(batch, 97.3, 137.2, 11, 28.4, z, 8, 3.6)
  batch.cylinder('matte', '#111214', 94.4, 126, 1, z + 4.4, 0.25, { seg: 14 })
  batch.box('metal', SILVER, 72.6, 125.4, 8.4, 6, z - 0.1, 1.3, { r: 0.3 })
  batch.box('matte', '#1f2023', 72.6, 133.4, 18.6, 10, z + 0.3, 4.6, { r: 0.5 })
  for (const x of [66.2, 72.6, 79]) {
    batch.box('metal', SILVER, x, 138.8, 2.2, 1.6, z + 0.2, 2.6)
    batch.box('metal', SILVER, x, 141.2, 2.6, 4, z - 0.1, 0.9)
  }
  for (const y of [131.3, 147.4]) {
    batch.box('matte', '#1f2023', 114, y, 4, 8.6, z + 0.3, 3, { r: 0.35 })
    for (const [dx, dy] of [[-3, -2.8], [-3, 2.8], [3, 0]]) batch.box('metal', SILVER, 114 + dx, y + dy, 2.6, 1.5, z - 0.1, 1)
  }
  for (const [x, y] of [[72.4, 117.6], [71.6, 148.2]]) {
    addTantalum(batch, x, y, 9.4, 5.2, z, { body: '#22252c', band: '#6f9bd1' })
  }
  batch.box('matte', '#1c1d20', 79.2, 154.4, 9, 5, z, 3.4, { r: 0.4 })
  for (const side of [-1, 1]) batch.box('metal', SILVER, 79.2 + side * 5.2, 154.4, 2.4, 2.6, z - 0.1, 1.1)
  for (const [x, y] of [[96.3, 116.2], [100.1, 116.2], [112.1, 116.2], [116.4, 116.2], [110.6, 139.4], [117.4, 139.4]]) {
    addChip(batch, x, y, 2.6, 5, z)
  }
  for (const [x, y] of [[82.2, 118.6], [68.2, 158.6], [114.9, 159]]) addChip(batch, x, y, 5, 2.6, z)
  for (const [x, y] of [[70.1, 112.6], [77.8, 112.6], [113, 123.6], [83.4, 147.4], [76.3, 160], [85, 158.6]]) {
    addChip(batch, x, y, 5, 3, z, { body: '#8f6d47', height: 2.4 })
  }
  addChip(batch, 85.4, 136.5, 2.8, 5, z, { body: '#8f6d47', height: 2.4 })
  for (const x of [89.7, 105.9]) {
    addChip(batch, x, 116.2, 6, 3, z, { body: '#f5f4e4' })
    batch.box('plastic', '#b7e3bd', x, 116.2, 1.5, 1.5, z + 1.5, 0.35)
  }

  addUsbSocket(batch)

  const buttons = {}
  for (const [name, x] of [['en', 69.2], ['boot', 112]]) {
    const { batch: frame } = controlGroup(group, name)
    frame.box('metal', '#dfe0dc', x, 169.7, 8.4, 9.6, z, 3.6, { r: 0.5 })
    for (const side of [-1, 1]) frame.box('metal', SILVER, x, 169.7 + side * 5.8, 4.2, 2.6, z - 0.1, 1.1)
    for (const dx of [-3.1, 3.1]) for (const dy of [-3.7, 3.7]) frame.cylinder('metal', '#aeb0ab', x + dx, 169.7 + dy, 0.6, z + 3.4, 0.5, { seg: 8 })
    frame.flush()
    const { holder, batch: cap } = controlGroup(group, name)
    cap.lathe('plastic', '#26292e', x, 169.7, z + 3.4, [[2.5, 0], [2.4, 1.5], [1.9, 1.9], [0, 1.9]], 22)
    cap.flush()
    buttons[name] = holder
  }
  return buttons
}

function addUsbSocket(batch) {
  const slot = (halfWidth, halfHeight, r) => {
    const shape = new THREE.Shape()
    shape.moveTo(-halfWidth + r, -halfHeight)
    shape.lineTo(halfWidth - r, -halfHeight)
    shape.absarc(halfWidth - r, 0, halfHeight, -Math.PI / 2, Math.PI / 2)
    shape.lineTo(-halfWidth + r, halfHeight)
    shape.absarc(-halfWidth + r, 0, halfHeight, Math.PI / 2, Math.PI * 1.5)
    return shape
  }
  const shell = slot(12.7, 4.5, 4.5)
  shell.holes.push(slot(11.8, 3.6, 3.6))
  // Extrusion runs from the back of the socket to its mouth over the board edge.
  const along = shape => depth => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2)
  const z = MODULE_TOP + 4.7
  batch.add('metal', '#dedcd5', along(shell)(20.8), 91.8, 163.6, z)
  batch.add('matte', '#0d0e10', along(slot(12, 3.8, 3.8))(6), 91.8, 163.8, z)
  batch.box('plastic', '#17181b', 91.8, 175.4, 18.4, 14.6, z - 0.9, 1.8, { r: 0.3 })
  for (let i = 0; i < 8; i++) batch.box('metal', GOLD, 84.8 + i * 2, 178.4, 0.9, 7.6, z + 0.8, 0.25)
  for (const side of [-1, 1]) {
    batch.box('matte', '#4b4b49', 91.8 + side * 5.4, 169, 2.2, 1.3, z + 4.35, 0.3)
    batch.box('matte', '#4b4b49', 91.8 + side * 7.6, 165, 4.6, 0.9, z + 4.35, 0.3)
    for (const y of [168, 177]) batch.box('metal', SILVER, 91.8 + side * 12.9, y, 1.4, 4.6, MODULE_TOP - 0.2, 4.2, { r: 0.3 })
  }
}

export function addUsbCable(group, linkColor = '#57dfbd') {
  const usb = new THREE.Group()
  const batch = createBatch(usb)
  const z = MODULE_TOP + 4.7
  const boot = '#1a1e24'
  batch.box('metal', '#cfd6dd', 91.8, 184.5, 21.4, 12, z - 2.9, 5.8, { r: 2.6, seg: 3 })
  batch.box('plastic', boot, 91.8, 201, 26, 24, z - 5.4, 10.8, { r: 3.4, seg: 3 })
  for (let i = 0; i < 4; i++) {
    const size = 11.6 - i * 1.3
    batch.box('plastic', boot, 91.8, 214.6 + i * 3.2, size, 2.2, z - size / 2 + 0.6, size - 1.2, { r: 0.8 })
  }
  const curve = new THREE.CatmullRomCurve3([
    point(91.8, 212, z), point(92, 222, z - 3), point(94, 234, z - 17), point(98, 243, 11), point(103, 252, 3),
  ])
  batch.add('plastic', '#16191f', new THREE.TubeGeometry(curve, 36, 2.9, 12, false), BOARD_WIDTH / 2, BOARD_HEIGHT / 2)
  batch.flush()

  // Shows the active data and power link
  const linkLed = new THREE.Mesh(
    new THREE.BoxGeometry(7, 1.8, 0.8),
    new THREE.MeshStandardMaterial({
      color: linkColor, emissive: new THREE.Color(linkColor), emissiveIntensity: 1.8, roughness: 0.2,
    }),
  )
  linkLed.position.copy(point(91.8, 201, z + 5.5))
  usb.add(linkLed)
  usb.visible = false
  group.add(usb)
  return usb
}
