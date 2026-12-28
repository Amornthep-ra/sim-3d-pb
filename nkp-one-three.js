import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { latheGeometry } from './mesh-batch.js'
import {
  BOARD_WIDTH, BOARD_HEIGHT, TOP, PITCH, MODULE_BASE, MODULE_TOP, SILVER, SOLDER, MONO, point, createBatch,
  roundedOutline, addHoles, artwork, addPcb, addDecal, print, disc, path, addPinHeader, addStack, addJoints,
  addChip, addIc, addTantalum, addSmdCapacitor, addTerminalBlock, addFlexTail, createOledPanel, controlGroup,
  LED_PROFILE,
} from './board-kit.js'
import { ESP, ESP_COLUMNS, ESP_PINS, addEsp32Module, addUsbCable } from './esp32-devkit.js'

// NKP_ONE V2.7, measured from product photos.
const YELLOW = '#f2c313'

// White silkscreen block with the text knocked out.
function tag(ctx, value, x0, y0, x1, y1, size, rot = 0) {
  ctx.fillStyle = '#eef3f0'
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  print(ctx, value, (x0 + x1) / 2, (y0 + y1) / 2 + (rot ? 0 : 0.3), size, { rot, color: '#1b3a30', weight: 600 })
}

function robotLogo(ctx, x, y, r, ink, paper) {
  disc(ctx, x, y, r, paper)
  ctx.strokeStyle = ink
  ctx.lineWidth = r * 0.1
  ctx.strokeRect(x - r * 0.58, y - r * 0.34, r * 1.16, r * 0.74)
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(x + side * r * 0.27, y + r * 0.02, r * 0.19, 0, Math.PI * 2)
    ctx.stroke()
    path(ctx, [[x + side * r * 0.7, y - r * 0.12], [x + side * r * 0.7, y + r * 0.18]], ink, r * 0.1)
  }
  path(ctx, [
    [x - r * 0.3, y - r * 0.44], [x - r * 0.36, y - r * 0.72], [x - r * 0.14, y - r * 0.56],
    [x, y - r * 0.82], [x + r * 0.14, y - r * 0.56], [x + r * 0.36, y - r * 0.72], [x + r * 0.3, y - r * 0.44],
  ], ink, r * 0.09)
  path(ctx, [[x - r * 0.36, y + r * 0.6], [x + r * 0.36, y + r * 0.6]], ink, r * 0.12)
}

const JST_ROWS = [55, 79.5, 104, 128.5]
const JST_PORTS = [
  ...JST_ROWS.flatMap(y => [[18.5, y], [40.5, y]]),
  [40.5, 153], [64.4, 24.5], [79.5, 24.5],
]
const MOUNTING_HOLES = [[8, 8], [242, 8], [8, 172], [242, 172]]
const TERMINAL_X = i => 139.4 + i * 14.42

function drawCarrier(ctx) {
  const mask = ctx.createLinearGradient(0, 0, BOARD_WIDTH, BOARD_HEIGHT)
  mask.addColorStop(0, '#12935f')
  mask.addColorStop(0.55, '#0d8755')
  mask.addColorStop(1, '#0a7a4c')
  ctx.fillStyle = mask
  ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // Tracks sit in darker clearance channels cut from the ground pour.
  const tracks = [
    [[[3.5, 118], [3.5, 156], [8, 161.5], [51, 161.5]], 1.1],
    [[[9, 38], [9, 34.5], [16, 34.5]], 0.8],
    [[[27, 143], [23, 147], [23, 157], [27, 161.5]], 0.8],
    [[[225, 31.5], [214, 31.5], [206, 23.5], [132, 23.5]], 1.1],
    [[[225, 38.7], [212, 38.7], [208, 34.7], [208, 28], [203, 26], [132, 26]], 1.1],
    [[[225, 46], [216, 46], [210, 52], [210, 62], [204, 68], [196, 68]], 1.1],
    [[[225, 52.8], [219, 52.8], [213, 58.8], [213, 65], [207, 71], [196, 71]], 1.1],
    [[[214, 98], [207, 98], [203, 94], [203, 80], [196, 74]], 1.1],
    [[[206, 126], [206, 112], [198, 104], [198, 84], [193, 79]], 4],
    [[[236, 126], [230, 120], [212, 120]], 3],
    [[[224, 141], [224, 166], [214, 170]], 3],
    [[[146, 150], [146, 142], [152, 136]], 3],
    [[[176, 150], [176, 142], [182, 136]], 3],
    [[[133, 60], [133, 120], [137, 126], [137, 148]], 1.1],
    [[[60, 171], [128, 171], [131, 168], [131, 152]], 1.1],
    [[[218, 8], [212, 14], [212, 20], [218, 26], [224, 26]], 1.4],
    [[[92, 22], [92, 28], [86, 34]], 1.1],
    [[[107, 22], [107, 30], [111, 34]], 1.1],
    [[[56, 10], [52, 14], [52, 28]], 1.1],
  ]
  for (const [points, width] of tracks) path(ctx, points, '#0a6843', width + 1.7)
  for (const [points, width] of tracks) path(ctx, points, '#1aa06c', width)
  path(ctx, [[131.5, 147], [131.5, 178.5]], '#0a6843', 0.9)
  path(ctx, [[193.5, 82], [193.5, 124], [197, 127.5]], '#0a6843', 0.9)
  for (let i = 0; i < 46; i++) {
    const x = 6 + (i * 61.7) % 238
    const y = 20 + (i * 37.3) % 150
    disc(ctx, x, y, 0.75, '#0a6843')
    disc(ctx, x, y, 0.42, '#24a876')
  }

  for (const [x, y] of MOUNTING_HOLES) {
    disc(ctx, x, y, 7.8, '#e6e9e4')
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4
      disc(ctx, x + 6.1 * Math.cos(angle), y + 6.1 * Math.sin(angle), 0.75, '#7f8d84')
    }
  }

  // Test pads beside the display
  disc(ctx, 217, 9, 3.2, '#e4e8e2')
  ctx.fillStyle = '#e4e8e2'
  ctx.fillRect(214, 17, 6, 3.6)
  ctx.fillRect(214, 22.2, 6, 3.6)

  ctx.lineJoin = 'miter'
  ctx.strokeStyle = '#e4ebe5'
  ctx.lineWidth = 0.5
  for (const [x0, y0, x1, y1] of [
    [224.2, 26.6, 246.4, 57.6], [209.7, 83.4, 243.6, 118.4], [89.4, 10.6, 126.6, 19.6],
    [220.6, 142.8, 229.8, 162.8], [25.6, 168, 32.4, 178.4], [63, 104, 119.4, 168.8],
  ]) ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
  path(ctx, [
    [195.4, 126], [195.4, 141], [199.4, 145.8], [212.2, 145.8], [216.2, 141], [216.2, 126], [195.4, 126],
  ], '#e4ebe5', 0.5)
  path(ctx, [[19.6, 33.4], [49, 33.4]], '#e4ebe5', 0.5)

  ctx.fillStyle = '#eef3f0'
  ctx.fillRect(1.2, 20.8, 17.8, 12.6)
  print(ctx, 'Knob', 10.1, 24.6, 6, { color: '#1b3a30', weight: 600 })
  print(ctx, '36', 10.1, 30.4, 5.4, { color: '#1b3a30', weight: 600 })

  const ports = [
    ['34', 'A1', 4.8, 55], ['35', 'A3', 4.8, 79.5], ['33', 'A5', 4.8, 104], ['26', 'A7', 4.8, 128.5],
    ['39', 'A0', 29.2, 55], ['32', 'A2', 29.2, 79.5], ['25', 'A4', 29.2, 104], ['27', 'A6', 29.2, 128.5],
    ['13', 'A8', 29.2, 153],
  ]
  for (const [gpio, port, x, y] of ports) {
    print(ctx, gpio, x, y - 6.4, 6.4, { rot: Math.PI / 2, weight: 400, width: 9 })
    tag(ctx, port, x - 2.9, y - 1, x + 2.9, y + 9.6, 6.2, Math.PI / 2)
  }
  print(ctx, 'SCL', 64.4, 8, 5)
  print(ctx, 'SDA', 79.5, 8, 5)
  ;['Servo1/23', 'Servo2/19', 'Servo3/18', 'Servo4/5'].forEach((value, i) => {
    print(ctx, value, 246.6, 61.8 + i * 5.9, 5.9, { align: 'right' })
  })
  ;['GND', '3v3', 'IO4', 'IO2', '3v3', '16', '17'].forEach((value, i) => {
    print(ctx, value, 135.6, 85.5 + i * 7.2, 3.9, { font: MONO, weight: 400, color: '#cfe0d6' })
  })
  print(ctx, 'IO15', 217.6, 121.6, 5.6, { font: MONO, weight: 400 })
  tag(ctx, 'SW1', 231.4, 119, 246.6, 124.8, 5.4)
  print(ctx, 'C1', 198.4, 123.6, 2.8)
  print(ctx, 'POW', 19.4, 176.6, 4.6, { font: MONO })
    print(ctx, 'NKP ONE V2.7', 90, 176.6, 7, { font: MONO, weight: 400, color: '#d3e2d9', width: 53 })
  tag(ctx, 'M1', 138, 173.6, 155, 179.6, 6)
  tag(ctx, 'M2', 166.6, 173.6, 183.6, 179.6, 6)
  tag(ctx, '-/6-12V/+', 185.4, 173.6, 222.4, 179.6, 6)

  // Annular rings around the exposed through-hole pins
  const ring = (x, y, r = 2.4) => disc(ctx, x, y, r, '#cdd2cc')
  for (const y of [94, 108.6]) for (const x of [208.8, 245.2]) ring(x, y, 2.3)
  for (const x of [28, 35.2, 42.4]) ring(x, 35.6)
}

const DRIVER = { x0: 139.3, y0: 79.3, x1: 191.7, y1: 139.3 }
const DRIVER_PINS = Array.from({ length: 8 }, (_, i) => 83.1 + i * PITCH)
const DRIVER_COLUMNS = [143.5, 187.5]

function drawDriver(ctx) {
  ctx.fillStyle = '#131418'
  ctx.fillRect(DRIVER.x0, DRIVER.y0, 53, 61)
  for (let i = 0; i < 6; i++) {
    path(ctx, [[148, 86 + i * 7.2], [156, 86 + i * 7.2], [160, 90 + i * 6]], '#212328', 0.8)
    path(ctx, [[176, 88 + i * 7], [181, 88 + i * 7], [184, 91 + i * 7]], '#212328', 0.8)
  }
  for (const x of DRIVER_COLUMNS) {
    DRIVER_PINS.forEach((y, i) => {
      if (x > 180 && i === 7) {
        ctx.fillStyle = '#b9bdb9'
        ctx.fillRect(x - 2.4, y - 2.4, 4.8, 4.8)
      } else disc(ctx, x, y, 2.5, '#b9bdb9')
    })
  }
  print(ctx, 'GND', 150.6, 82.6, 2.9, { rot: Math.PI })
  print(ctx, 'GND', 180.8, 82.6, 2.9, { rot: Math.PI })
  print(ctx, 'NC', 148.2, 112, 3, { rot: Math.PI / 2 })
  print(ctx, 'NC', 147.6, 136.8, 3, { rot: Math.PI })
  print(ctx, 'GND', 182.4, 119, 3, { rot: -Math.PI / 2 })
  print(ctx, 'NC', 182.4, 126.6, 3, { rot: -Math.PI / 2 })
  print(ctx, 'VM', 182.4, 133.6, 3, { rot: -Math.PI / 2 })
  // Mode-select solder jumpers
  ctx.strokeStyle = '#eef0ee'
  ctx.lineWidth = 0.6
  ctx.strokeRect(148.6, 86.4, 5.4, 11.2)
  ctx.fillStyle = '#eef0ee'
  for (const y of [87.8, 93.2, 99.4, 104.6]) ctx.fillRect(149.7, y, 3.2, 3)
  robotLogo(ctx, 153.6, 130.6, 5.6, '#1b1c1f', '#f2f3f1')
}

const OLED = { x0: 134.2, y0: 3.6, x1: 206, y1: 77.6 }
const OLED_HOLES = [[140.6, 9.4], [199.6, 9.4], [140.6, 71.8], [199.6, 71.8]]

function drawOledPcb(ctx) {
  ctx.fillStyle = '#1b57a8'
  ctx.fillRect(OLED.x0, OLED.y0, 72, 74)
  path(ctx, [[146, 6], [156, 6]], '#2768bd', 1)
  path(ctx, [[186, 12], [194, 6]], '#2768bd', 1)
  ctx.fillStyle = '#2768bd'
  ctx.fillRect(146, 70.6, 5, 5)
  ctx.fillRect(188.6, 70.6, 5, 5)
  path(ctx, [[146, 68.8], [194, 68.8]], '#dfe7f2', 0.3)
  for (const [x, y] of OLED_HOLES) disc(ctx, x, y, 4.7, '#e8ebe8')
  ;['GND', 'VCC', 'SCL', 'SDA'].forEach((value, i) => {
    disc(ctx, 159.3 + i * PITCH, 7.4, 2.3, '#c3c7c3')
    print(ctx, value, 159.3 + i * PITCH, 11.7, 3, { width: 6.6 })
  })
  print(ctx, '1', 154.6, 7.6, 3)
  print(ctx, '4', 185.8, 7.6, 3)
}

function drawGlass(ctx) {
  const film = ctx.createLinearGradient(134, 14, 206, 54)
  film.addColorStop(0, '#2b2547')
  film.addColorStop(0.5, '#231f3d')
  film.addColorStop(1, '#2d2749')
  ctx.fillStyle = '#121119'
  ctx.fillRect(134, 13, 73, 55)
  ctx.fillStyle = film
  ctx.fillRect(134, 13, 73, 38.6)
  path(ctx, [[134, 51.8], [207, 51.8]], '#77758a', 0.35)
  ctx.fillStyle = '#4a4a58'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(170.1 + side * 34, 52.4)
    ctx.lineTo(170.1 + side * 13, 52.4)
    ctx.lineTo(170.1 + side * 13, 60)
    ctx.fill()
  }
  print(ctx, 'NK12864-96', 142, 64.6, 1.9, { weight: 400, color: '#a9a8b8' })
  for (const [x, y] of [[149, 60], [153, 62], [188, 60], [192, 63]]) disc(ctx, x, y, 0.4, '#c8c7d6')
}

function addJst(batch, x, y) {
  const shell = '#eceae0'
  const wall = (dx, dy, w, h, top) => batch.box('plastic', shell, x + dx, y + dy, w, h, TOP - 0.2, top - TOP + 0.2, { r: 0.35 })
  batch.box('plastic', '#bdbbae', x, y, 14, 23.4, TOP - 0.2, 5)
  wall(6.9, 0, 1.5, 24.2, 22)
  wall(-6.9, 0, 1.5, 9.6, 22)
  for (const side of [-1, 1]) {
    // Low keying slots either side of the centre wall, and a notch in each end wall
    wall(-6.9, side * 6.6, 1.5, 3.8, 11.5)
    wall(-6.9, side * 10.3, 1.5, 3.8, 22)
    wall(-4.7, side * 11.4, 5.2, 1.5, 22)
    wall(4.2, side * 11.4, 6.2, 1.5, 22)
    wall(-0.4, side * 11.4, 4, 1.5, 14)
  }
  for (const offset of [-7.1, 0, 7.1]) {
    batch.box('metal', SILVER, x - 0.6, y + offset, 1.7, 1.7, 6.8, 13.4, { r: 0.4 })
  }
}

function gearOutline(radius, depth, teeth, side = 0) {
  const points = []
  for (let i = 0; i < teeth * 4; i++) {
    const angle = (i / (teeth * 4)) * Math.PI * 2
    const r = i % 4 < 2 ? radius : radius - depth
    points.push([Math.cos(angle) * r, Math.sin(angle) * r])
  }
  if (!side) return new THREE.Shape(points.map(p => new THREE.Vector2(...p)))
  // One half of the shaft end, beside the screwdriver slot
  const gap = 1
  const half = points.filter(([px]) => px * side > gap)
    .sort((a, b) => Math.atan2(a[1], a[0] * side) - Math.atan2(b[1], b[0] * side))
  const end = Math.sqrt((radius - depth) ** 2 - gap ** 2)
  const outline = [[gap * side, -end], ...half, [gap * side, end]]
  return new THREE.Shape(outline.map(p => new THREE.Vector2(...p)))
}

function addPotentiometer(group) {
  const { batch: body } = controlGroup(group, 'knob')
  body.box('plastic', '#1a1b1e', 35.2, 16, 26.6, 28.6, TOP, 9.4, { r: 0.6 })
  body.box('metal', '#d2d2cb', 35.2, 15.6, 28.4, 30, 9.6, 12, { r: 0.9, seg: 2 })
  for (const [x, y] of [[25.4, 4.6], [45.4, 27.2]]) body.cylinder('matte', '#1b1c1e', x, y, 1.6, 21.3, 0.6, { seg: 14 })
  body.lathe('metal', '#c4c4bd', 35.2, 16, 21.4, [[10.8, 0], [10.4, 1], [9.4, 1.6], [0, 1.6]])
  for (const x of [28, 35.2, 42.4]) {
    body.box('metal', SILVER, x, 32.6, 2.6, 6.4, 8, 0.9)
    body.box('metal', SILVER, x, 35.6, 2.6, 0.9, TOP - 0.3, 7.2)
    body.cylinder('metal', SOLDER, x, 35.6, 2.6, TOP - 0.1, 1.9, { top: 1.2, seg: 12 })
  }
  for (const x of [18.4, 52]) {
    body.lathe('metal', SOLDER, x, 17, TOP - 0.1, [[3.2, 0], [1.8, 2.3], [0, 2.6]], 16)
    body.box('metal', SILVER, x + (x < 35 ? 1.6 : -1.6), 17, 1.2, 6, TOP - 0.2, 12)
  }
  body.flush()

  const { holder: pivot, batch: shaft } = controlGroup(group, 'knob', 35.2, 16)
  const black = '#212327'
  shaft.cylinder('plastic', black, 35.2, 16, 8.3, 22, 12.4, { seg: 36 })
  const knurl = (shape, z, depth) => shaft.add(
    'plastic', black, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), 35.2, 16, z,
  )
  knurl(gearOutline(8.6, 0.9, 20), 34, 19.6)
  knurl(gearOutline(8.6, 0.9, 20, 1), 53.4, 3.4)
  knurl(gearOutline(8.6, 0.9, 20, -1), 53.4, 3.4)
  // A painted tick keeps the direction readable, because the slot itself is symmetrical.
  shaft.box('matte', '#f4f5f2', 35.2, 9.6, 1.7, 3.4, 53.5, 3.6)
  shaft.flush()
  pivot.userData.tooltip = 'KNOB 36'
  return pivot
}

function addDaughterModule(batch) {
  // Low board soldered flat to the carrier, half hidden under the ESP32
  batch.box('matte', '#15161a', 91.2, 136, 55, 61, TOP, 4.2)
  batch.box('matte', '#8d8a72', 91.2, 166.4, 55, 0.5, TOP + 0.3, 3.4)
  for (const x of [65.6, 116.8]) batch.lathe('metal', SOLDER, x, 165.4, TOP, [[3.2, 0], [1.8, 4.8], [0, 5.4]], 14)
  addIc(batch, 82, 155, 12, 7, 6.2, 4, 3, 'y', 3)
  addChip(batch, 97, 160, 5, 3, 6.2)
  addChip(batch, 106, 157, 5, 3, 6.2, { body: '#8a6a45' })
}

// The electrolytic soldered across VIN and GND lies over the regulator.
function addBulkCapacitor(group, batch) {
  const [x, y, z, r, length] = [76, 142.6, MODULE_TOP + 15.6, 13.8, 41]
  const sleeve = new THREE.CanvasTexture(sleeveArtwork())
  sleeve.colorSpace = THREE.SRGBColorSpace
  sleeve.anisotropy = 8
  const side = -length / 2
  const profile = [
    [r - 1.6, side], [r - 0.3, side + 0.5], [r, side + 1.6], [r, side + 4], [r - 0.9, side + 5], [r, side + 6],
    [r, -side - 1.6], [r - 0.3, -side - 0.5], [r - 1.6, -side],
  ]
  const lathe = new THREE.LatheGeometry(profile.map(([pr, h]) => new THREE.Vector2(pr, h)), 44)
  // Lathe v follows the point index; the artwork needs it to follow the length.
  for (let i = 0; i < lathe.attributes.uv.count; i++) {
    lathe.attributes.uv.setY(i, lathe.attributes.position.getY(i) / length + 0.5)
  }
  const can = new THREE.Mesh(lathe, new THREE.MeshPhysicalMaterial({
    map: sleeve, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide,
  }))
  const tilt = 0.07
  can.rotation.set(0, 0, -Math.PI / 2 + tilt)
  can.position.copy(point(x, y, z))
  can.castShadow = true
  can.receiveShadow = true
  group.add(can)

  const end = offset => {
    const reach = side * -offset
    return [x + reach * Math.cos(tilt), y - reach * Math.sin(tilt)]
  }
  const cap = tint => new THREE.CylinderGeometry(r - 1.5, r - 1.5, 0.6, 32).rotateZ(Math.PI / 2 + tilt)
  batch.add('metal', '#b4b9bf', cap(), ...end(0.985), z)
  batch.add('matte', '#1a1b1d', cap(), ...end(-0.985), z)
  for (const angle of [0.3, 0.3 + Math.PI / 2]) {
    const score = new THREE.BoxGeometry(0.5, 1, (r - 3) * 2).rotateX(angle)
    batch.add('matte', '#7d838a', score, ...end(1.0), z, tilt)
  }
  const [lx, ly] = end(-1)
  for (const [dy, pin] of [[-3.4, ESP_PINS[13]], [3.4, ESP_PINS[14]]]) {
    const lead = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-3.6, 0, -1.4),
      new THREE.Vector3(ESP_COLUMNS[0] - lx - 1.2, ly + dy - pin, -9), new THREE.Vector3(ESP_COLUMNS[0] - lx, ly + dy - pin, -13.4),
    ])
    batch.add('metal', SILVER, new THREE.TubeGeometry(lead, 14, 0.75, 7), lx, ly + dy, z)
  }
}

function sleeveArtwork() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1a1d25'
  ctx.fillRect(0, 0, 1024, 512)
  for (const x of [120, 460, 800]) {
    print(ctx, 'SAMXON', x, 256, 84, { rot: Math.PI / 2, color: '#aeb6c6', weight: 600, width: 400 })
  }
  ctx.fillStyle = '#aeb6c6'
  ctx.fillRect(610, 0, 70, 512)
  for (const y of [100, 256, 412]) {
    ctx.fillStyle = '#1a1d25'
    ctx.fillRect(638, y - 34, 14, 68)
  }
  return canvas
}

function addDisplay(group, batch) {
  const centre = 170.1
  const outline = new THREE.Shape([
    [OLED.x0, OLED.y0], [OLED.x1, OLED.y0], [OLED.x1, OLED.y1], [189, OLED.y1], [186.4, 73],
    [153.8, 73], [151.2, OLED.y1], [OLED.x0, OLED.y1],
  ].map(([x, y]) => { const at = point(x, y, 0); return new THREE.Vector2(at.x, at.y) }))
  addHoles(outline, OLED_HOLES.map(([x, y]) => [x, y, 2.9]))
  const top = MODULE_TOP - 0.2
  addPcb(group, batch, outline, [OLED.x0, OLED.y0, OLED.x1, OLED.y1], 34.4, top,
    { mask: '#1b57a8', edge: '#8f9a86', map: artwork(OLED.x0, OLED.y0, OLED.x1, OLED.y1, 10, drawOledPcb) })
  addStack(batch, 159.3, [7.4], { surface: top, underside: 34.4 })
  for (const i of [1, 2, 3]) addStack(batch, 159.3 + i * PITCH, [7.4], { surface: top, underside: 34.4 })

  const glass = new THREE.Mesh(
    new RoundedBoxGeometry(71.4, 54, 4.4, 2, 0.35),
    new THREE.MeshPhysicalMaterial({ color: '#15141d', roughness: 0.3, specularIntensity: 0.35 }),
  )
  glass.position.copy(point(centre, 40.4, top + 2.4))
  glass.castShadow = true
  glass.receiveShadow = true
  group.add(glass)
  addDecal(group, 134.7, 13.7, 205.5, 67.1, top + 4.6, 9, drawGlass, { roughness: 0.72 })

  // Folds over the glass edge and back through the PCB cut-out
  addFlexTail(batch, centre, [[53, top + 4.9], [66, top + 4.9], [70, top + 4.5], [73.4, top + 2.6], [75.2, top - 0.8], [74, 33], [69, 31.6]])

  const { screen, drawOled } = createOledPanel(63, 31.5, {
    title: 'NKP_ONE OLED',
    idle: ['USB-C: READY', 'JST A0-A8 OK', 'Press Run'],
    ink: '#e0f7ff', paper: '#071525', accent: '#57dfbd', rule: '#1f536e',
  })
  screen.position.copy(point(centre, 32.6, top + 5.2))
  group.add(screen)
  return drawOled
}

function addMotorDriver(group, batch) {
  addPcb(group, batch, roundedOutline(DRIVER.x0, DRIVER.y0, DRIVER.x1, DRIVER.y1, 0.6),
    [DRIVER.x0, DRIVER.y0, DRIVER.x1, DRIVER.y1], MODULE_BASE, MODULE_TOP,
    { mask: '#131418', edge: '#4c5145', map: artwork(DRIVER.x0, DRIVER.y0, DRIVER.x1, DRIVER.y1, 14, drawDriver) })
  for (const x of DRIVER_COLUMNS) addStack(batch, x, DRIVER_PINS, { male: YELLOW })
  for (const y of [90.6, 116.2]) addIc(batch, 169.2, y, 10.4, 12.6, MODULE_TOP, 4, 3.6)
  for (const y of [103.2, 130]) {
    addTantalum(batch, 168.4, y, 11, 8.2, MODULE_TOP)
    addDecal(group, 163.6, y - 3.8, 171.6, y + 3.8, MODULE_TOP + 5.4, 16, ctx => {
      print(ctx, '100', 166.4, y, 3, { rot: Math.PI / 2, color: '#7b4a10' })
      print(ctx, '6.3V', 169.4, y, 2.6, { rot: Math.PI / 2, color: '#7b4a10' })
    })
  }
}

function addServoHeader(batch) {
  addPinHeader(batch, [228, 235.2, 242.4], [31.5, 38.7, 45.9, 53.1], { colors: [YELLOW, '#d22f45', '#1f2125'], tip: 25 })
}

function addSw1(group) {
  const { batch: base } = controlGroup(group, 'sw1')
  const [x, y] = [227, 101]
  base.box('plastic', '#1b1c1f', x, y, 33.6, 33.6, TOP, 9.6, { r: 1.6, seg: 2 })
  base.box('metal', '#d4d4cd', x, y, 27, 27, 11.2, 0.9, { r: 0.4 })
  base.box('plastic', '#1b1c1f', x, y, 25.6, 25.6, 11.4, 1, { r: 0.4 })
  for (const dx of [-10.6, 10.6]) for (const dy of [-10.6, 10.6]) base.cylinder('plastic', '#101113', x + dx, y + dy, 2.3, 12, 1.5, { seg: 16 })
  for (const dy of [-7.2, 7.2]) for (const side of [-1, 1]) {
    base.box('metal', SILVER, x + side * 17.4, y + dy, 1.2, 3, TOP - 0.2, 6.6)
    base.lathe('metal', SOLDER, x + side * 18.2, y + dy, TOP - 0.1, [[2.4, 0], [1.3, 2.3], [0, 2.7]], 14)
  }
  base.flush()

  const cap = new THREE.Group()
  cap.userData.control = 'sw1'
  const profile = [
    [0, 0], [16.2, 0], [16.9, 1], [16.9, 3.6], [16.6, 4.6], [15.5, 5.4], [15.2, 13.6], [14.8, 15.4], [13.4, 16.6], [10.6, 17], [0, 17],
  ]
  const button = new THREE.Mesh(latheGeometry(profile, 56), new THREE.MeshPhysicalMaterial({
    color: '#e02621', roughness: 0.46, specularIntensity: 0.6,
  }))
  button.position.copy(point(x, y, 19.6))
  button.castShadow = true
  button.receiveShadow = true
  cap.add(button)
  const stem = createBatch(cap)
  stem.cylinder('plastic', '#b81d1b', x, y, 9.6, 12, 8, { seg: 28 })
  stem.flush()
  group.add(cap)
  return cap
}

function addTerminals(batch) {
  for (let block = 0; block < 3; block++) {
    addTerminalBlock(batch, [TERMINAL_X(block * 2), TERMINAL_X(block * 2 + 1)], 160.6, block * 2)
  }
}

function addPowerInput(group, batch) {
  // Bulk SMD capacitor C1
  addSmdCapacitor(group, batch, 205.8, 136, { r: 8.9, height: 19.6, marks: ['RVT', '16V', '220'] })

  // Power MOSFET and its bypass header
  addIc(batch, 223.8, 133.6, 12.6, 9.6, TOP, 4, 3.6, 'y')
  addPinHeader(batch, [225.2], [146.6, 153.8, 160.2], { height: 7, tip: 23 })

  const { batch: body } = controlGroup(group, 'power')
  const [sx, sy] = [239.2, 144.3]
  const housing = roundedOutline(sx - 6.9, sy - 17.4, sx + 6.9, sy + 17.4, 0.8)
  const a = point(sx - 3.9, sy + 8.4, 0)
  const b = point(sx + 3.9, sy - 8.4, 0)
  housing.holes.push(new THREE.Path([[a.x, a.y], [a.x, b.y], [b.x, b.y], [b.x, a.y]].map(p => new THREE.Vector2(...p))))
  body.add('metal', '#c3c1b8', new THREE.ExtrudeGeometry(housing, { depth: 13, bevelEnabled: false }).translate(0, 0, TOP + 0.6),
    BOARD_WIDTH / 2, BOARD_HEIGHT / 2)
  body.box('plastic', '#1a1b1e', sx, sy, 14.8, 33.6, TOP, 2.2)
  body.box('matte', '#3a1a16', sx, sy, 7.6, 16.6, TOP + 2, 5)
  for (const side of [-1, 1]) {
    body.box('metal', SILVER, sx, sy + side * 18.2, 7, 2.4, TOP - 0.2, 4.4, { r: 0.5 })
    body.lathe('metal', SOLDER, sx, sy + side * 19, TOP - 0.1, [[3.6, 0], [2.4, 1.8], [0, 2.3]], 14)
  }
  body.flush()

  const { holder: lever, batch: grip } = controlGroup(group, 'power')
  const ly = sy + 3.6
  grip.box('plastic', '#1d1f22', sx, ly, 7, 8.6, TOP + 5, 25, { r: 0.5 })
  for (const offset of [-3, -1, 1, 3]) grip.box('plastic', '#2b2e32', sx, ly + offset, 7, 1.1, TOP + 29.6, 1.1, { r: 0.3 })
  grip.flush()
  return lever
}

function addSmallParts(group, batch) {
  addPinHeader(batch, [93.6, 100.8, 108, 115.2, 122.4], [15], { tip: 26 })
  // Alternative motor outputs and direction LEDs behind the screw terminals
  addPinHeader(batch, [148.6, 155.8, 166.4, 173.6], [145.6], { tip: 24 })
  for (const x of [158.6, 176.6]) addChip(batch, x, 134.6, 6, 3.4, TOP)
  const lens = new THREE.MeshPhysicalMaterial({ color: '#e6e2d2', roughness: 0.32, transparent: true, opacity: 0.82 })
  for (const x of [138.4, 184]) {
    const led = new THREE.Mesh(latheGeometry(LED_PROFILE, 22), lens)
    led.position.copy(point(x, 145.4, TOP))
    led.castShadow = true
    group.add(led)
  }
  addChip(batch, 29, 173.2, 4.6, 8.4, TOP)

  // Shielded connector tucked under the display
  batch.box('plastic', '#1c1d20', 198, 60, 11, 21, TOP, 10, { r: 0.6 })
  for (const y of [47.6, 72.4]) batch.box('metal', SILVER, 200.6, y, 6, 5, TOP - 0.1, 5, { r: 0.9 })
}

// Footprints that wires have to pass over: x0, y0, x1, y1 and the height they need.
const TALL_BLOCKS = [
  [ESP.x0, ESP.y0, ESP.x1, ESP.y1, 52],
  [54, 127, 98, 159, 74],
  [OLED.x0, OLED.y0, OLED.x1, OLED.y1, 50],
  [DRIVER.x0, DRIVER.y0, DRIVER.x1, DRIVER.y1, 50],
  [209, 83, 245, 119, 44],
  [21, 0.6, 49, 31, 64],
  [132.2, 151.4, 218.7, 172.4, 36],
].map(([x0, y0, x1, y1, height]) => {
  const min = point(x0, y1, 0)
  const max = point(x1, y0, 0)
  return { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y, height }
})

export function buildNkpOneBoard(group) {
  const batch = createBatch(group)
  addPcb(group, batch,
    roundedOutline(0, 0, BOARD_WIDTH, BOARD_HEIGHT, 7.5, MOUNTING_HOLES.map(([x, y]) => [x, y, 4.3])),
    [0, 0, BOARD_WIDTH, BOARD_HEIGHT], -TOP, TOP,
    { mask: '#0c8152', edge: '#6f9a72', map: artwork(0, 0, BOARD_WIDTH, BOARD_HEIGHT, 9, drawCarrier) })
  for (const [x, y] of MOUNTING_HOLES) {
    batch.lathe('metal', '#c9cdc6', x, y, 0, [[4.2, 2.25], [4.2, -2.35], [7.4, -2.35]], 24)
  }
  for (const [x, y] of JST_PORTS) addJst(batch, x, y)
  const knob = addPotentiometer(group)
  addDaughterModule(batch)
  const espButtons = addEsp32Module(group, batch)
  addBulkCapacitor(group, batch)
  const drawOled = addDisplay(group, batch)
  addMotorDriver(group, batch)
  addServoHeader(batch)
  const sw1Button = addSw1(group)
  addTerminals(batch)
  const powerLever = addPowerInput(group, batch)
  addSmallParts(group, batch)
  addJoints(batch, [
    ...ESP_COLUMNS.flatMap(x => ESP_PINS.map(y => [x, y])),
    ...DRIVER_COLUMNS.flatMap(x => DRIVER_PINS.map(y => [x, y])),
    ...JST_PORTS.flatMap(([x, y]) => [-7.1, 0, 7.1].map(offset => [x - 0.6, y + offset])),
    ...[228, 235.2, 242.4].flatMap(x => [31.5, 38.7, 45.9, 53.1].map(y => [x, y])),
    ...[0, 1, 2, 3, 4, 5].map(i => [TERMINAL_X(i), 162]),
    ...[93.6, 100.8, 108, 115.2, 122.4].map(x => [x, 15]),
    ...[0, 1, 2, 3].map(i => [159.3 + i * PITCH, 7.4]),
    ...[28, 35.2, 42.4].map(x => [x, 35.6]),
    ...[208.8, 245.2].flatMap(x => [93.8, 108.2].map(y => [x, y])),
    ...[137.1, 144.3, 151.5].map(y => [239.2, y]),
    ...[18.4, 52].map(x => [x, 17]),
  ])
  batch.flush()

  // Power LED
  const pwrLedMat = new THREE.MeshPhysicalMaterial({
    color: '#c4232a',
    roughness: 0.2,
    clearcoat: 0.6,
    transparent: true,
    opacity: 0.94,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  })
  const pwrLed = new THREE.Mesh(latheGeometry(LED_PROFILE, 26), pwrLedMat)
  pwrLed.position.copy(point(39, 173.6, TOP))
  pwrLed.castShadow = true
  group.add(pwrLed)
  const pwrLedHalo = new THREE.Mesh(
    new THREE.RingGeometry(5.4, 10, 28),
    new THREE.MeshBasicMaterial({
      color: '#ff3b3f',
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  pwrLedHalo.position.copy(point(39, 173.6, TOP + 0.6))
  pwrLedHalo.visible = false
  group.add(pwrLedHalo)

  const usbCable = addUsbCable(group)
  let usbConnected = false
  let supplied = false // battery power
  let powerOn = true
  let isRunning = false
  let sw1Pressed = false
  let enPressed = false
  let bootPressed = false
  let knobValue = 2048
  let oledLines = []
  let callbacks = {}

  function updateLedBlink(now = performance.now()) {
    const powered = powerOn && supplied
    if (!powered) {
      pwrLedMat.color.set('#a81f26')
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
    updateLedBlink()
    powerLever.position.y = powerOn ? 0 : 7.2
    drawOled(oledLines, powerOn && supplied)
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
    sw1Button.position.z = sw1Pressed ? -3.2 : 0
    callbacks.onSw1Change?.(sw1Pressed)
  }

  function setEnPressed(pressed) {
    enPressed = Boolean(pressed)
    espButtons.en.position.z = enPressed ? -1 : 0
    if (enPressed) callbacks.onReset?.()
  }

  function setBootPressed(pressed) {
    bootPressed = Boolean(pressed)
    espButtons.boot.position.z = bootPressed ? -1 : 0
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

  function setOledLines(lines) {
    oledLines = lines
    drawOled(oledLines, powerOn && supplied)
  }

  return {
    usbCable,
    point,
    tallBlocks: TALL_BLOCKS,
    getPowerState() { return powerOn && supplied },
    getHardwareState() { return { powerOn, supplied, usbConnected, sw1Pressed, enPressed, bootPressed, knobValue } },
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
    setOledPopupLines: setOledLines,
    setSupplied(value) {
      supplied = Boolean(value)
      updatePower()
    },
    setUsbConnected(connected) {
      usbConnected = Boolean(connected)
      usbCable.visible = usbConnected
      updatePower()
      callbacks.onUsbChange?.(usbConnected)
    },
    setOledLines,
    setRunning(active) {
      isRunning = Boolean(active)
      updateLedBlink()
    },
    updateLedBlink,
  }
}
