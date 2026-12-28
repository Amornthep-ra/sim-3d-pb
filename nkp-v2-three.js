import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createBatch as createMeshBatch, latheGeometry } from './mesh-batch.js'
import {
  BOARD_WIDTH, BOARD_HEIGHT, TOP, PITCH, MODULE_TOP, SILVER, SOLDER, SANS, point, createBatch,
  roundedOutline, addHoles, artwork, addPcb, addDecal, print, disc, path, addPinHeader, addStack, addJoints,
  addChip, addIc, addTantalum, addSmdCapacitor, addTerminalBlock, addFlexTail, createOledPanel, controlGroup,
} from './board-kit.js'
import { ESP, ESP_COLUMNS, ESP_PINS, addEsp32Module, addUsbCable } from './esp32-devkit.js'

// NKP_V2, measured from product photos: the solder side gives the positions, and matching
// points in the two top views give the heights.
const SERIF = 'Cambria, "Times New Roman", "Liberation Serif", serif'
const INK = '#e9eff8'
const WHITE = '#efefea'

const MOUNTING_HOLES = [[9.5, 9.6], [240.5, 9.6], [9.5, 170.4], [240.5, 170.4]]
// The DevKit sits a little left of and above its place on NKP_ONE.
const ESP_SHIFT = [-2.3, -4.7]
const JST_PITCH = 5.75 // 2.0 mm
const ANALOG_INNER = [10, 23.6, 37.4, 51.1, 64.9, 79, 92.6, 106.7, 120.5, 134.8, 148.9] // A1 to A11
const ANALOG_OUTER = [30.9, 54.8, 78.7, 102, 126.1, 149.9] // A12 to A17
const ANALOG_OUTER_NAMES = ['A12', 'A13(33)', 'A14(27)', 'A15', 'A16', 'A17']
const INNER_X = 31.8
const OUTER_X = 11
const I2C_PORTS = [[62.7, 'SCL(22)'], [86.2, 'SDA(21)']]
const I2C_Y = 11
const BUS_PINS = [109.6, 116.8, 124, 131.2, 138.5]
const BUS_LABELS = ['GND', 'SDA', 'SCL', '3V3', '5V']
const BUS_Y = 9.9
const SERVO_X = [160, 167.2, 174.4, 181.6, 188.8]
const SERVO_ROWS = [[18.7, '#f2c313'], [11.4, '#d22f45'], [4.4, '#1f2125']] // Signal, 5V, GND
const MOTORS = [
  // Driver, LED and terminal pins of each channel, from the USB edge up. Labels that the
  // photos do not resolve stay empty.
  { name: 'M1', chip: 'U13', driver: 128, led: 124.5, pins: [133.1, 122.9] },
  { name: 'M2', chip: 'U12', driver: 107.9, led: 103.6, pins: [112.8, 103.1] },
  { name: 'M3', chip: 'U11', driver: 88.3, led: 83.9, pins: [93.2, 83.4] },
  { name: 'M4', chip: 'U8', driver: 68.7, led: 64.2, pins: [73.4, 63.6] },
  { name: 'M5', chip: 'U14', driver: 48.9, led: 44.5, pins: [53.7, 43.9] },
  { name: 'M6', chip: '', driver: 29.3, led: 24.5, pins: [34, 24.1] },
]
const MOTOR_X = 241
const LED_X = 222.4
const POWER_X = [207.9, 222.3]
const POWER_Y = 167
const SWITCH = { x0: 161.8, y0: 163.4, x1: 196.8, y1: 177.8 }
const BUTTON = [35.4, 170.8]
const LED1 = [243.2, 144.5]
const LED2 = [231.8, 144.5]
const TEST_HOLES = [[205.3, 126.2], [206, 25], [206, 32], [226.6, 5.4], [34.3, 175.6]]

// Tracks sit in darker clearance channels cut from the ground pour.
function drawTracks(ctx, tracks, gap, copper) {
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const [points, width] of tracks) path(ctx, points, gap, width + 1.3)
  for (const [points, width] of tracks) path(ctx, points, copper, width)
}

function drawVias(ctx, gap, copper) {
  for (let i = 0; i < 52; i++) {
    const x = 5 + (i * 61.7) % 240
    const y = 4 + (i * 37.3) % 172
    disc(ctx, x, y, 0.72, gap)
    disc(ctx, x, y, 0.36, copper)
  }
}

function drawCarrier(ctx) {
  const mask = ctx.createLinearGradient(0, 0, BOARD_WIDTH, BOARD_HEIGHT)
  mask.addColorStop(0, '#265fb1')
  mask.addColorStop(0.55, '#2157a5')
  mask.addColorStop(1, '#1e4f97')
  ctx.fillStyle = mask
  ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT)

  const tracks = [
    [[[138, 165.7], [146, 165.7], [168.5, 143.2], [174, 143.2]], 4.4],
    [[[238, 150.6], [243.4, 150.6], [247.2, 146.8]], 1.6],
    [[[205.3, 126.2], [211, 133], [211, 136]], 1.4],
    [[[45, 178.9], [118, 178.9]], 0.8],
  ]
  for (let i = 0; i < 6; i++) {
    tracks.push([[[126, 31 + i * 1.9], [195 - i * 2, 31 + i * 1.9], [203 - i * 2, 39 + i * 1.9], [203 - i * 2, 112 - i * 4]], 0.8])
    tracks.push([[[46.5 + i * 1.9, 150], [46.5 + i * 1.9, 157], [57 + i * 1.6, 168]], 0.7])
  }
  for (const { led } of MOTORS) {
    tracks.push([[[216, led + 3], [220, led + 3.6]], 1.2])
    tracks.push([[[224, led - 3.6], [228, led - 3.6]], 1.2])
  }
  drawTracks(ctx, tracks, '#1a468c', '#2f6ec4')
  drawVias(ctx, '#174080', '#4a86da')
  for (const [x, y] of MOUNTING_HOLES) disc(ctx, x, y, 7.2, '#3b78c9')
  for (const [x, y] of TEST_HOLES) {
    disc(ctx, x, y, 2.6, '#5f97de')
    disc(ctx, x, y, 1.4, '#071227')
  }

  // Outlines of connectors and modules
  ctx.strokeStyle = INK
  ctx.lineWidth = 0.5
  ctx.lineJoin = 'miter'
  for (const [x0, y0, x1, y1] of [
    ...ANALOG_INNER.map(y => [20.2, y - 8.7, 43.8, y + 5.2]),
    ...ANALOG_OUTER.map(y => [5.7, y - 11.9, 19.8, y + 11.9]),
    ...I2C_PORTS.map(([x]) => [x - 11.8, I2C_Y - 5.4, x + 11.8, I2C_Y + 8.8]),
    [102.4, 0.8, 145.8, 17.2], [127, 19, 153.4, 28.6], [155.6, 0.8, 193.2, 22.6],
    [50, 29, 129.8, 177.6], [59.6, 20.4, 124, 68], [154.6, 34.8, 184.2, 42.4],
    [229.3, 18.4, 249.4, 138.8], [200.4, 154.6, 230.2, 179], [161.2, 162.6, 197.4, 178.6],
    [44.4, 155.2, 49.2, 161.4],
    ...[160.4, 166.6, 172.8].map(x => [x - 2.9, 120.2, x + 2.9, 131.8]),
    [134, 142.6, 143.4, 149.2], [142.9, 100.6, 153.4, 116.2],
  ]) ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
  for (const [x, y, r] of [[186.8, 143.5, 11.8], [197.8, 105.5, 11.8], [130.4, 165.8, 9.3], [206.2, 12.2, 9.3]]) {
    path(ctx, [
      [x - r - 1, y - r - 1], [x + r + 1, y - r - 1], [x + r + 1, y + r - 4], [x + r - 4, y + r + 1],
      [x - r + 4, y + r + 1], [x - r - 1, y + r - 4], [x - r - 1, y - r - 1],
    ], INK, 0.5)
  }
  for (const [x, y] of [LED1, LED2]) {
    path(ctx, [
      [x + 4.8, y - 2.8], [x - 2.6, y - 2.8], [x - 4.8, y - 1], [x - 4.8, y + 1], [x - 2.6, y + 2.8], [x + 4.8, y + 2.8],
      [x + 4.8, y - 2.8],
    ], INK, 0.5)
  }

  const serif = { font: SERIF, weight: 400, color: INK }
  const small = { font: SANS, weight: 600, color: INK }
  const down = Math.PI / 2
  ANALOG_OUTER_NAMES.forEach((name, i) => print(ctx, name, 2.9, ANALOG_OUTER[i], 4.6, { ...serif, rot: down }))
  ANALOG_INNER.forEach((y, i) => print(ctx, 'A' + (i + 1), 46.9, y - 1.8, 4.2, { ...serif, rot: down }))
  for (const [x, name] of I2C_PORTS) print(ctx, name, x, 2.7, 4.4, { ...serif, rot: Math.PI })
  BUS_LABELS.forEach((name, i) => print(ctx, name, 130.4 + i * 4.9, 23.8, 4.7, { ...serif, rot: down, width: 8.8 }))
  SERVO_X.forEach((x, i) => print(ctx, 'S' + (i + 1), x, 27, 6, { ...serif, rot: down }))
  for (const { name, led } of MOTORS) print(ctx, name, LED_X, led + 7.9, 6.2, serif)
  print(ctx, 'NKP_V2', 154.3, 154.6, 8.8, { ...serif, width: 29.5 })
  print(ctx, 'VIN', 238.6, 156.8, 6.4, serif)
  print(ctx, 'LED1', 244.4, 140, 2.9, small)
  print(ctx, 'LED2', 231.8, 140, 2.9, small)
  print(ctx, 'U7', 152.6, 141, 3.2, small)
  print(ctx, 'C20', 147.4, 146.2, 3.6, small)
  print(ctx, 'C7', 171.4, 147.6, 3.4, { ...small, rot: -down })
  print(ctx, 'D13', 21.6, 170.6, 4.8, { ...serif, rot: down })
  ;['C21', 'C26', 'C25'].forEach((name, i) => print(ctx, name, 160.4 + i * 6.2, 135, 3.2, { ...small, rot: -down }))
}

// Copper on the solder side, in the same coordinates as the component side
const UNDERSIDE_TRACKS = [
  [[[74.3, 162.6], [74.5, 174.5], [76.8, 177.1], [88.9, 177.4], [96.6, 170.9], [96.6, 105.8], [99.4, 102.6], [127.3, 102.6], [134.8, 94.7], [134.9, 86.4], [136.7, 84.2], [162.3, 84.1]], 1.1],
  [[[89.8, 175.2], [94.7, 169.8], [94.8, 104.5], [101.5, 97.6], [129.3, 96.1], [133.4, 90.9], [133.5, 86.4]], 1.1],
  [[[89.4, 172.7], [92.7, 168.6], [92.9, 103.4], [102.6, 93.3], [116.0, 93.0], [123.6, 85.5], [123.8, 81.8], [133.9, 81.3]], 1.1],
  [[[89.0, 168.1], [90.8, 166.1], [91.1, 101.9], [102.2, 90.6], [114.6, 90.1], [121.4, 82.9], [121.8, 78.7], [131.7, 77.2]], 1.1],
  [[[133.8, 78.1], [135.8, 75.4], [165.5, 75.5], [169.5, 79.3], [169.6, 91.3], [166.9, 94.4], [141.1, 94.5], [136.1, 100.9], [136.5, 109.4], [146.0, 120.4], [170.0, 120.4]], 1.1],
  [[[141.3, 102.2], [171.4, 102.4], [174.7, 106.7], [175.5, 127.1], [179.7, 131.1], [198.3, 132.2]], 1.1],
  [[[87.3, 150.6], [87.6, 100.3], [111.8, 78.6], [112.0, 22.1]], 3],
  [[[125.5, 77.0], [121.4, 76.5], [117.2, 72.0], [116.9, 10.3]], 2.4],
  [[[125.4, 55.6], [120.3, 50.4], [120.4, 37.1], [124.4, 33.5], [124.0, 10.4]], 2.4],
  [[[117.6, 174.5], [128.5, 174.0], [139.2, 165.8], [166.0, 166.2], [170.6, 171.6]], 2.4],
  [[[39.6, 9.8], [37.4, 37.1], [36.4, 149.0], [36.5, 163.6], [40.5, 168.3], [57.0, 168.2]], 3.2],
  [[[37.8, 37.4], [61.8, 37.3], [66.0, 43.0], [65.4, 62.6]], 3.2],
  [[[41.2, 159.6], [42.0, 143.5], [51.4, 133.3], [53.6, 134.7]], 1.4],
  [[[56.2, 127.7], [58.5, 72.8], [61.5, 72.4]], 1.2],
  [[[10.9, 36.9], [17.0, 35.5], [18.1, 22.1], [22.7, 16.6], [37.2, 16.3]], 3.2],
  [[[56.8, 10.9], [58.9, 4.8], [128.3, 4.5], [131.2, 9.7]], 2.4],
  [[[80.4, 11.0], [80.5, 4.7]], 2.4],
  [[[55.8, 160.7], [68.8, 149.8], [85.9, 150.1]], 3],
  [[[174.7, 35.4], [178.3, 114.6], [176.3, 119.2]], 1.1],
  [[[177.5, 35.4], [180.9, 109.9], [183.1, 111.5], [191.5, 111.6], [194.9, 108.2]], 1.1],
  [[[168.9, 75.5], [164.9, 71.0], [164.3, 57.0], [167.9, 51.2]], 1.1],
]
const SENSE_PADS = [
  ['R12', 179.8, 124.8], ['R10', 179.8, 119.9], ['R15', 176.9, 102.5], ['R16', 176.9, 97.7], ['R21', 176.9, 93],
  ['R22', 176.9, 88.4], ['R19', 176.9, 73.7], ['', 176.9, 68.9], ['', 175.8, 52.1], ['R24', 175.8, 47.5],
  ['R26', 181, 33.4], ['R27', 181, 28.2],
]
const DRIVER_X = 205.4
const BUCK_PINS = [174.4, 167.2, 160, 152.8, 143.2, 136, 128.8, 121.6]
const DISPLAY_PINS = [158.5, 165.7, 172.9, 180.1]
const GYRO_PINS = [65.4, 72.6, 79.8, 87]

function solderPoints() {
  const around = [-JST_PITCH, 0, JST_PITCH]
  return [
    ...ESP_COLUMNS.flatMap(x => ESP_PINS.map(y => [x + ESP_SHIFT[0], y + ESP_SHIFT[1]])),
    ...ANALOG_INNER.flatMap(y => around.map(dx => [INNER_X + dx, y])),
    ...ANALOG_OUTER.flatMap(y => around.map(dy => [OUTER_X, y + dy])),
    ...I2C_PORTS.flatMap(([x]) => around.map(dx => [x + dx, I2C_Y])),
    ...BUS_PINS.map(x => [x, BUS_Y]),
    ...SERVO_ROWS.flatMap(([y]) => SERVO_X.map(x => [x, y])),
    ...BUCK_PINS.map(y => [113.3, y]),
    ...GYRO_PINS.map(x => [x, 63.3]),
    ...DISPLAY_PINS.map(x => [x, 38.6]),
    ...[67.9, 62.6, 57].map(y => [168.8, y]),
    ...[160.3, 170.7, 178.9, 187.4, 197].map(x => [x, 172]),
    ...POWER_X.map(x => [x, 169.4]),
    ...MOTORS.flatMap(({ led, pins }) => [
      ...pins.map(y => [240.4, y]), ...[-1, 1].map(side => [LED_X, led + side * PITCH / 2, 2]),
    ]),
  ]
}

function drawUnderside(ctx) {
  ctx.fillStyle = '#3673c8'
  ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT)
  const tracks = [...UNDERSIDE_TRACKS]
  for (const { driver, pins, led } of MOTORS) {
    // Each driver output runs past its LED to one screw terminal
    tracks.push([[[212, driver + 4.4], [231, driver + 4.4], [236, pins[0]], [240.4, pins[0]]], 3.4])
    tracks.push([[[212, driver - 4.4], [219, driver - 9], [230, driver - 9], [235, pins[1]], [240.4, pins[1]]], 3.4])
    for (const dy of [1.8, -1.8]) tracks.push([[[198.5, driver + dy], [193, driver + dy], [190.5, driver + dy - 1.6]], 1.1])
    tracks.push([[[LED_X, led + PITCH / 2], [216, led + PITCH / 2]], 1.1])
  }
  drawTracks(ctx, tracks, '#24539f', '#3d7bcf')
  drawVias(ctx, '#122f63', '#2b5fae')
  for (const [x, y] of MOUNTING_HOLES) disc(ctx, x, y, 6.4, '#4180d2')
  for (const [x, y] of [[34.3, 175.6], [226.6, 5.4], ...MOTORS.map(({ driver }) => [191, driver - 6.2])]) {
    disc(ctx, x, y, 2.4, '#74bfe0')
    disc(ctx, x, y, 1.7, '#06101f')
  }

  ctx.strokeStyle = '#eef3fa'
  ctx.lineWidth = 0.6
  ctx.lineJoin = 'miter'
  for (const [y0, y1] of [[117, 147.8], [148.6, 178.4]]) {
    ctx.strokeRect(59.8, y0, 57.6, y1 - y0)
    path(ctx, [[108.8, y0], [108.8, y1]], '#eef3fa', 0.6)
    path(ctx, [[108.8, y1 - 8.2], [117.4, y1 - 8.2]], '#eef3fa', 0.6)
  }
  const label = { mirror: true, weight: 600, color: '#eef3fa' }
  for (const [name, x, y] of SENSE_PADS) {
    for (const at of [x, x + 4.4]) {
      ctx.strokeStyle = '#eef3fa'
      ctx.lineWidth = 0.4
      ctx.strokeRect(at - 1.9, y - 1.9, 3.8, 3.8)
      ctx.fillStyle = '#f4f5f2'
      ctx.fillRect(at - 1.3, y - 1.4, 2.6, 2.8)
    }
    if (name) print(ctx, name, x - 5.3, y, 2.9, label)
  }
  const upright = { ...label, rot: -Math.PI / 2 }
  for (const { chip, driver } of MOTORS) if (chip) print(ctx, chip, 216.3, driver - 1.6, 3.2, upright)
  print(ctx, 'U2', 119.4, 161.3, 3, upright)
  print(ctx, 'U4', 119.4, 131.1, 3, upright)
  print(ctx, '2332825A_Y636_230903', 30.4, 162.6, 3.6, { ...label, weight: 400, width: 43 })

  const square = [[113.3, 174.4], [113.3, 143.2], [168.8, 51.2], [160, 18.7], [188.8, 11.4], ...MOTORS.map(m => [240.4, m.pins[0]])]
  for (const [x, y, r = 2.7] of solderPoints()) disc(ctx, x, y, r, '#ccd0d2')
  ctx.fillStyle = '#ccd0d2'
  for (const [x, y] of square) ctx.fillRect(x - 2.8, y - 2.8, 5.6, 5.6)
  disc(ctx, 168.8, 51.2, 1.4, '#06101f')
}

// White shrouded header. Its slotted wall faces the USB edge at turn 0, the left edge at 1
// and the top edge at 2. `u` runs along the pins and `v` towards the slotted wall.
function addShroud(batch, x, y, turn, { count, pitch, width, front, back, top, pin, slots, window }) {
  const [c, s] = [[1, 0], [0, 1], [-1, 0]][turn]
  const block = (finish, tint, u0, v0, u1, v1, z0, z1, r = 0) => {
    const [u, v, w, h] = [(u0 + u1) / 2, (v0 + v1) / 2, u1 - u0, v1 - v0]
    batch.box(finish, tint, x + u * c - v * s, y + u * s + v * c, s ? h : w, s ? w : h, z0, z1 - z0, { r })
  }
  const wall = (...at) => block('plastic', WHITE, ...at)
  const half = width / 2
  const low = TOP - 0.2
  block('plastic', '#d3d3cc', -half + 0.4, -back + 0.4, half - 0.4, front - 0.4, low, 5.4)
  wall(-half, -back, half, 1.3 - back, low, top)
  for (const side of [-1, 1]) {
    const [u0, u1] = side < 0 ? [-half, 1.3 - half] : [half - 1.3, half]
    wall(u0, 1.3 - back, u1, -1.4, low, top)
    wall(u0, -1.4, u1, 1.4, low, top - 5.5)
    wall(u0, 1.4, u1, front - 1.3, low, top)
  }
  let from = -half
  for (const [u0, u1] of [...slots, [half, half]]) {
    if (window && from < window[0] && u0 > window[1]) {
      wall(from, front - 1.3, window[0], front, low, top)
      wall(window[0], front - 1.3, window[1], front, low, 8.6)
      wall(window[0], front - 1.3, window[1], front, 12.2, top)
      from = window[1]
    }
    wall(from, front - 1.3, u0, front, low, top)
    if (u1 > u0) wall(u0, front - 1.3, u1, front, low, 6.4)
    from = u1
  }
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * pitch
    block('metal', '#e4dfc2', u - pin / 2, -pin / 2, u + pin / 2, pin / 2, 4, top - 1.6, 0.3)
  }
}

const SENSOR_PORT = {
  count: 3, pitch: JST_PITCH, width: 22.4, front: 5, back: 8.3, top: 19, pin: 1.45, slots: [[-1.7, 1.7]], window: [6, 8.8],
}
const BUS_PORT = {
  count: 5, pitch: PITCH, width: 42.4, front: 6.8, back: 9.3, top: 21.5, pin: 1.8, slots: [[-16.6, -13], [13, 16.6]],
}

function addConnectors(batch) {
  for (const y of ANALOG_INNER) addShroud(batch, INNER_X, y, 0, SENSOR_PORT)
  for (const y of ANALOG_OUTER) addShroud(batch, OUTER_X, y, 1, SENSOR_PORT)
  for (const [x] of I2C_PORTS) addShroud(batch, x, I2C_Y, 2, SENSOR_PORT)
  addShroud(batch, BUS_PINS[2], BUS_Y, 0, BUS_PORT)
  for (const [y, color] of SERVO_ROWS) addPinHeader(batch, SERVO_X, [y], { color, tip: 24 })
}

function drawGyro(ctx) {
  ctx.fillStyle = '#1d5f93'
  ctx.fillRect(60, 22, 62, 47)
  for (let i = 0; i < 6; i++) path(ctx, [[70 + i * 7, 40], [70 + i * 7, 48], [74 + i * 6, 58]], '#17507d', 0.8)
  for (const [x, y] of GYRO_HOLES) disc(ctx, x, y, 5.3, '#cda75a')
  const white = { color: '#e6eef5', weight: 600 }
  print(ctx, 'ITG/MPU6050', 90, 25.4, 3.4, { ...white, rot: Math.PI, width: 26 })
  ctx.strokeStyle = '#e6eef5'
  ctx.lineWidth = 0.4
  ctx.strokeRect(85, 27.4, 15, 6.6)
  print(ctx, '+', 102.6, 28.4, 3.6, white)
  ;['C13', 'R201'].forEach((name, i) => print(ctx, name, 102.4 + i * 3.6, 33.6, 2.5, { ...white, rot: -Math.PI / 2 }))
  ;['C10', 'C14', 'C102'].forEach((name, i) => print(ctx, name, 76 + i * 3.4, 32.4, 2.5, { ...white, rot: -Math.PI / 2 }))
}

const GYRO_HOLES = [[67.6, 28.9], [112.6, 28.9]]
const LOW_BASE = 9.1 // Underside of the modules soldered on plain pin headers
const LOW_TOP = 13.6

function addLowHeader(batch, points) {
  for (const [x, y] of points) {
    batch.box('plastic', '#1b1d20', x, y, PITCH - 0.4, PITCH - 0.4, TOP - 0.1, LOW_BASE - TOP + 0.1, { r: 1.2 })
    batch.cylinder('metal', SOLDER, x, y, 2.3, LOW_TOP - 0.1, 2, { top: 0.9, seg: 10 })
    batch.box('metal', SILVER, x, y, 1.6, 1.6, LOW_TOP + 1.6, 2.6, { r: 0.4 })
  }
}

// MPU6050 breakout, whose far edge shows beyond the antenna of the ESP32
function addGyro(group, batch) {
  const bounds = [60.5, 22.8, 120, 68]
  addPcb(group, batch, roundedOutline(...bounds, 0.6, GYRO_HOLES.map(([x, y]) => [x, y, 4.3])), bounds, LOW_BASE, LOW_TOP,
    { mask: '#1d5f93', edge: '#8fa39a', map: artwork(...bounds, 12, drawGyro) })
  addTantalum(batch, 92.6, 30.7, 9, 5.2, LOW_TOP, { body: '#d99a26', band: '#8a5a12' })
  batch.box('matte', '#1b1c1f', 90, 48, 11.4, 11.4, LOW_TOP, 2.6, { r: 0.3 })
  addIc(batch, 72, 46, 8, 5, LOW_TOP, 3, 2.7, 'y', 3)
  for (const [x, y] of [[104, 44], [104, 50], [80, 58], [98, 58]]) addChip(batch, x, y, 5, 2.6, LOW_TOP)
  addLowHeader(batch, GYRO_PINS.map(x => [x, 63.3]))
}

// Step-down converter; `front` is its edge on the USB side
function addBuck(batch, front, pins) {
  const middle = front - 14.7
  batch.box('plastic', '#15603f', 89.8, middle, 55.8, 29.4, LOW_BASE, LOW_TOP - LOW_BASE)
  for (const side of [-1, 1]) batch.box('matte', '#9db3a2', 89.8, middle + side * 14.6, 55.8, 0.4, LOW_BASE + 0.3, 3.7)
  for (const y of [-12.2, -7.7, -3.2]) {
    batch.box('matte', '#c8d5cb', 66.2, front + y, 9.6, 4, LOW_TOP - 0.1, 0.18)
    addChip(batch, 66.2, front + y, 7, 2.8, LOW_TOP, { body: '#141518' })
  }
  addIc(batch, 76.4, front - 15.4, 6.4, 11.4, LOW_TOP, 4, 2.9, 'x', 3.6)
  batch.box('matte', '#c8d5cb', 76, front - 3.2, 9, 4.2, LOW_TOP - 0.1, 0.18)
  addChip(batch, 76, front - 3.2, 6.6, 2.8, LOW_TOP, { body: '#141518' })
  // Shielded inductor
  batch.box('plastic', '#dcdbd4', 91.8, front - 11.4, 18.2, 18.2, LOW_TOP, 3.8, { r: 0.7 })
  batch.box('matte', '#24262b', 91.8, front - 11.4, 17.6, 17.6, LOW_TOP + 3.6, 5.4, { r: 1.4, seg: 2 })
  batch.box('metal', SILVER, 91.8, front - 2, 8.2, 1.6, LOW_TOP - 0.1, 2.4, { r: 0.4 })
  addChip(batch, 105.4, front - 6, 6.6, 8.4, LOW_TOP, { body: '#a07a4e', height: 4.6, vertical: true })
  addChip(batch, 105.4, front - 18, 6.6, 8.4, LOW_TOP, { body: '#a07a4e', height: 4.6, vertical: true })
  addLowHeader(batch, pins.map(y => [113.3, y]))
}

const OLED = { x0: 131, y0: 34.2, x1: 207.2, y1: 112.8 }
const OLED_HOLES = [[136.2, 39.4], [202.2, 39.4], [136.2, 107.1], [202.2, 107.1]]
const OLED_TOP = MODULE_TOP - 0.2
const GLASS = { x: 169.1, y: 73.2, width: 75, height: 55.6, depth: 4.4 }

function drawOledPcb(ctx) {
  ctx.fillStyle = '#1c5db4'
  ctx.fillRect(OLED.x0, OLED.y0, 77, 79)
  ctx.fillStyle = '#2f74cc'
  for (const [x, y, w, h] of [[142, 103, 6, 8], [190, 103, 6, 8], [142, 36, 10, 2]]) ctx.fillRect(x, y, w, h)
  path(ctx, [[131, 44.6], [207.2, 44.6]], '#dfe7f2', 0.4)
  path(ctx, [[131, 101.8], [150, 101.8]], '#dfe7f2', 0.3)
  path(ctx, [[188, 101.8], [207.2, 101.8]], '#dfe7f2', 0.3)
  for (const [x, y] of OLED_HOLES) disc(ctx, x, y, 5.1, '#eceeea')
  ;['GND', 'VCC', 'SCL', 'SDA'].forEach((value, i) => {
    const x = DISPLAY_PINS[i]
    if (i) disc(ctx, x, 38.6, 2.4, '#c3c7c3')
    else {
      ctx.fillStyle = '#e8ebe8'
      ctx.fillRect(x - 2.6, 36, 5.2, 5.2)
    }
    print(ctx, value, x, 42.7, 2.9, { width: 6.4 })
  })
}

function drawGlass(ctx) {
  const x0 = GLASS.x - GLASS.width / 2
  const x1 = GLASS.x + GLASS.width / 2
  const y0 = GLASS.y - GLASS.height / 2
  const y1 = GLASS.y + GLASS.height / 2
  ctx.fillStyle = '#14131c'
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  ctx.fillStyle = '#232846'
  ctx.fillRect(x0, y0, x1 - x0, 87.6 - y0)
  const film = ctx.createLinearGradient(x0, y0, x1, 87)
  film.addColorStop(0, '#2c2656')
  film.addColorStop(1, '#2a2f6c')
  ctx.fillStyle = film
  ctx.fillRect(137.4, 51.8, 63.4, 33)
  // Bare glass beside the driver chip
  ctx.fillStyle = '#7f8b84'
  ctx.fillRect(x0, 87.6, x1 - x0, 1.5)
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(GLASS.x + side * 35, 89)
    ctx.lineTo(GLASS.x + side * 20.6, 89)
    ctx.lineTo(GLASS.x + side * 20.6, 94.4)
    ctx.fill()
  }
  // Black tape over the driver chip, embossed by its part number
  ctx.fillStyle = '#25262d'
  ctx.fillRect(147, 90, 42.4, 10.6)
  print(ctx, '8201 1306', 168.2, 95.2, 6, { color: '#30313a', width: 36 })
  const mark = { weight: 400, color: '#b9b8ca' }
  print(ctx, 'NK12864-96', 138.4, 98.8, 1.8, mark)
  print(ctx, 'TOP', 138.8, 94.8, 1.7, mark)
  print(ctx, '9-2', 200, 98.4, 2, mark)
  for (const [x, y] of [[144.6, 98.8], [193.6, 98.4]]) disc(ctx, x, y, 0.4, '#c8c7d6')
}

function addDisplay(group, batch) {
  const { x0, y0, x1, y1 } = OLED
  const outline = new THREE.Shape([
    [x0, y0], [x1, y0], [x1, y1], [189.4, y1], [188, 108.8], [150.2, 108.8], [148.8, y1], [x0, y1],
  ].map(([x, y]) => { const at = point(x, y, 0); return new THREE.Vector2(at.x, at.y) }))
  addHoles(outline, OLED_HOLES.map(([x, y]) => [x, y, 3.1]))
  addPcb(group, batch, outline, [x0, y0, x1, y1], 34.4, OLED_TOP,
    { mask: '#1c5db4', edge: '#93a893', map: artwork(x0, y0, x1, y1, 10, drawOledPcb) })
  for (const x of DISPLAY_PINS) addStack(batch, x, [38.6], { surface: OLED_TOP, underside: 34.4 })

  const glass = new THREE.Mesh(
    new RoundedBoxGeometry(GLASS.width, GLASS.height, GLASS.depth, 2, 0.35),
    new THREE.MeshPhysicalMaterial({ color: '#15141d', roughness: 0.3, specularIntensity: 0.35 }),
  )
  glass.position.copy(point(GLASS.x, GLASS.y, OLED_TOP + 0.2 + GLASS.depth / 2))
  glass.castShadow = true
  glass.receiveShadow = true
  group.add(glass)
  const surface = OLED_TOP + 0.2 + GLASS.depth
  addDecal(group, GLASS.x - GLASS.width / 2 + 0.4, GLASS.y - GLASS.height / 2 + 0.4,
    GLASS.x + GLASS.width / 2 - 0.4, GLASS.y + GLASS.height / 2 - 0.4, surface, 9, drawGlass, { roughness: 0.6 })
  // Folds over the glass edge and back through the PCB cut-out
  addFlexTail(batch, 168.2, [
    [97, surface + 0.3], [101.4, surface + 0.3], [106, surface - 0.4], [109.8, surface - 2.2], [112, surface - 5],
    [111.4, 33.4], [106, 31.8],
  ], { outer: 34.4, inner: 29 })

  const { screen, drawOled } = createOledPanel(62, 31, {
    title: 'NKP_V2 OLED',
    idle: ['USB-C: READY', 'M1-M6 · S1-S5', 'Press Run'],
    ink: '#e0f2fe', paper: '#07152a', accent: '#60a5fa', rule: '#1d4ed8',
  })
  screen.position.copy(point(GLASS.x, 68.3, surface + 0.3))
  group.add(screen)
  return drawOled
}

// Twelve terminals with 3.5 mm pitch in four blocks. The wires enter from the board edge.
function addMotorTerminals(batch) {
  const green = '#3f9d5b'
  const pitch = 9.9
  const pins = MOTORS.flatMap(({ pins }) => pins).reverse()
  // Shapes are drawn across the terminal (x, z) and extruded towards the USB edge.
  const along = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0))
  const prism = (outline, y, length) => batch.add('plastic', green, new THREE.ExtrudeGeometry(
    new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x - MOTOR_X, z))), { depth: length, bevelEnabled: false },
  ).applyMatrix4(along), MOTOR_X, y, 0)
  for (let block = 0; block < 4; block++) {
    const wells = pins.slice(block * 3, block * 3 + 3)
    const y0 = wells[0] - pitch / 2 + 0.12
    const length = 3 * pitch - 0.24
    prism([[230.6, TOP - 0.2], [249, TOP - 0.2], [250, 15], [248.7, 18.6], [233.6, 18.6], [232.6, 15]], y0, length)
    prism([[233.4, 18.4], [236.6, 18.4], [236.6, 26.5], [235.6, 26.5]], y0, length)
    prism([[245.6, 18.4], [248.8, 18.4], [246.2, 26.5], [245.6, 26.5]], y0, length)
    // Screw wells are real holes through the roof.
    const roof = roundedOutline(236.4, y0, 245.8, y0 + length, 0.05, wells.map(y => [MOTOR_X, y, 4.1]))
    batch.add('plastic', green, new THREE.ExtrudeGeometry(roof, { depth: 8, bevelEnabled: false, curveSegments: 14 })
      .translate(0, 0, 18.5), BOARD_WIDTH / 2, BOARD_HEIGHT / 2)
    for (const [i, y] of wells.entries()) {
      batch.lathe('metal', '#eceeeb', MOTOR_X, y, 19.6, [[3.9, 0], [3.8, 2], [2.6, 3.1], [0, 3.4]], 24)
      const turn = 0.4 + (block * 3 + i) * 0.53
      for (const angle of [turn, turn + Math.PI / 2]) batch.box('matte', '#6f7775', MOTOR_X, y, 5, 0.8, 22.2, 1, { rz: angle })
      // Wire entry with its clamp
      batch.box('matte', '#0c0d0e', 248.6, y, 2.6, 7.2, 3.2, 9.6)
      batch.box('metal', '#c4c6c2', 248.8, y, 2.4, 6.4, 3.8, 1.5)
      batch.box('metal', '#d6d7d3', 248.8, y, 2.4, 6.4, 9.8, 2.2)
    }
  }
  const end = pins.at(-1) + pitch / 2
  batch.box('plastic', green, 244.6, end + 0.3, 1.5, 0.9, 13.4, 12.6)
  batch.box('plastic', '#2f7c47', 234.4, end - 0.05, 1.6, 0.3, TOP, 12)
}

const LED_SHAPE = [[4.9, 0], [4.9, 2.4], [4.3, 2.8], [4.1, 7.4], [3.8, 10.2], [3, 12.4], [1.6, 13.5], [0, 13.8]]

// One two-colour LED per channel: green forwards, amber in reverse
function addMotorLeds(group, batch) {
  const shape = latheGeometry(LED_SHAPE, 24)
  return Object.fromEntries(MOTORS.map(({ name, led }) => {
    const lens = new THREE.MeshPhysicalMaterial({
      color: '#d9dcdb', roughness: 0.3, transparent: true, opacity: 0.86,
      emissive: new THREE.Color('#000000'), emissiveIntensity: 0,
    })
    const mesh = new THREE.Mesh(shape, lens)
    mesh.position.copy(point(LED_X, led, TOP))
    mesh.castShadow = true
    group.add(mesh)
    for (const side of [-1, 1]) batch.box('metal', '#b9bcb8', LED_X, led + side * 1.5, 0.9, 1.3, TOP, 6.4)
    addChip(batch, 214.3, led - 0.4, 2.8, 5.6, TOP)
    return [name, lens]
  }))
}

function addRegulator(group, batch) {
  const [x, y] = [145.1, 132.8]
  batch.box('matte', '#1f2023', x, y, 8.8, 18.6, TOP + 0.3, 4.9, { r: 0.5 })
  for (const dy of [-6.4, 0, 6.4]) {
    batch.box('metal', '#e3e5e2', 135.4, y + dy, 5, 3.8, TOP - 0.1, 0.35)
    batch.box('metal', SILVER, 139.8, y + dy, 2.2, 2.3, TOP + 0.2, 2.8)
    batch.box('metal', SILVER, 137.2, y + dy, 4, 2.5, TOP - 0.1, 1, { r: 0.3 })
  }
  batch.box('metal', '#e3e5e2', 153.4, y, 6, 10.8, TOP - 0.1, 0.35)
  batch.box('metal', SILVER, 152, y, 5.6, 8.6, TOP - 0.1, 1.5, { r: 0.3 })
  addDecal(group, x - 4, y - 9, x + 4, y + 9, TOP + 5.2, 16, ctx => {
    const etched = { rot: -Math.PI / 2, color: '#777a7e', weight: 600 }
    print(ctx, 'AMS1117', x - 1.4, y, 3.4, etched)
    print(ctx, '3.3', x + 2.2, y + 3.6, 2.6, etched)
  })
}

function addSmallParts(group, batch) {
  addRegulator(group, batch)
  // Reservoir capacitors, by position: beside the terminal, under the display, by the ESP32 and top right
  const quarter = Math.PI / 2
  const large = { r: 11.3, height: 25.6, marks: ['16V', '470µ', 'VE'], band: '#c9cccd', turn: quarter }
  addSmdCapacitor(group, batch, 186.8, 143.5, large)
  addSmdCapacitor(group, batch, 197.8, 105.5, large)
  const medium = { r: 8.7, height: 19.2, marks: ['RVT', '10V', '470'] }
  addSmdCapacitor(group, batch, 130.4, 165.8, { ...medium, turn: Math.PI })
  addSmdCapacitor(group, batch, 206.2, 12.2, { ...medium, turn: quarter })

  for (const x of [160.4, 166.6, 172.8]) addChip(batch, x, 126, 4.6, 9.4, TOP, { body: '#8a6a47', height: 3 })
  addChip(batch, 138.7, 145.8, 8, 4.4, TOP, { body: '#8a6a47', height: 3 })
  batch.box('metal', SOLDER, 148.1, 108.6, 6.4, 14.4, TOP - 0.1, 1.5, { r: 0.4 })
  batch.box('plastic', '#c98f2e', 148.1, 108.4, 8.2, 10.6, TOP + 0.4, 5, { r: 0.7 })
  for (const x of [138.9, 157.2, 161.6, 165.8, 170.2]) addChip(batch, x, 111, 2.8, 5.4, TOP)
  addChip(batch, 46.8, 158.4, 3, 5.4, TOP)
  // Reverse-polarity MOSFET behind the power terminal
  addIc(batch, 213.4, 143, 10.6, 13.6, TOP, 4, 3.6, 'x', 4)
  batch.cylinder('matte', '#111214', 210.2, 138, 0.9, TOP + 4.4, 0.25, { seg: 14 })
  addChip(batch, ...LED2, 7, 3.4, TOP, { body: '#f0efe0' })
}

function addDrivers(group) {
  // Seen from below, so this group is turned over and mirrors x to compensate.
  const under = new THREE.Group()
  under.rotation.y = Math.PI
  group.add(under)
  const batch = createMeshBatch(under, (x, y, z) => point(BOARD_WIDTH - x, y, z))
  for (const { driver } of MOTORS) {
    batch.box('metal', '#e3e5e2', DRIVER_X, driver - 0.6, 6.4, 13.8, TOP - 0.1, 0.35)
    addIc(batch, DRIVER_X, driver, 11, 13.8, TOP, 4, 3.6, 'x', 4)
    batch.cylinder('matte', '#111214', DRIVER_X - 3.6, driver + 5, 1, TOP + 4.4, 0.25, { seg: 14 })
  }
  batch.flush()
}

// 6 mm tactile switch on GPIO13
function addButton(group) {
  const [x, y] = BUTTON
  const { batch: base } = controlGroup(group, 'sw1')
  base.box('plastic', '#1b1c1f', x, y, 17, 17, TOP, 8.8, { r: 0.5 })
  base.box('metal', '#e2e3df', x, y, 16.6, 16.6, 10.6, 1.3, { r: 0.5 })
  for (const dx of [-6.1, 6.1]) for (const dy of [-6.1, 6.1]) base.cylinder('plastic', '#1a1b1e', x + dx, y + dy, 1.9, 11.7, 1, { seg: 16 })
  for (const side of [-1, 1]) for (const dy of [-5.2, 5]) {
    base.box('metal', '#e3e5e2', x + side * 12.6, y + dy, 5, 3.6, TOP - 0.1, 0.35)
    base.box('metal', SILVER, x + side * 9.2, y + dy, 1.6, 2, TOP, 4.2, { r: 0.3 })
    base.box('metal', SILVER, x + side * 11.4, y + dy, 4, 2, TOP, 1.2, { r: 0.3 })
  }
  base.flush()
  const { holder, batch: cap } = controlGroup(group, 'sw1')
  cap.lathe('plastic', '#25272b', x, y, 11.6, [[4.9, 0], [4.7, 5], [4.3, 5.6], [0, 5.6]], 28)
  cap.flush()
  return holder
}

// Side-actuated slide switch: a steel can with the lever leaving over the board edge
function addPowerSwitch(group) {
  const { x0, y0, x1, y1 } = SWITCH
  const [x, y, width, depth] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0]
  const steel = '#bdbbb4'
  const { batch: body } = controlGroup(group, 'power')
  body.box('plastic', '#1b1c1f', x, y, width - 0.8, depth - 0.6, TOP, 2.2)
  body.box('metal', steel, x, y, width, depth, 15.4, 1.7, { r: 0.5 })
  body.box('metal', steel, x, y0 + 0.5, width, 1, 2.8, 13)
  for (const side of [-1, 1]) {
    body.box('metal', steel, x + side * (width / 2 - 0.5), y, 1, depth, 2.8, 13)
    // Front wall either side of the lever window
    body.box('metal', steel, x + side * (width / 2 + 8.8) / 2, y1 - 0.5, width / 2 - 8.8, 1, 2.8, 13)
    body.box('metal', SILVER, x + side * (width / 2 + 0.6), 172, 1, 4.6, TOP - 0.2, 5, { r: 0.4 })
    body.lathe('metal', SOLDER, x + side * (width / 2 + 1.4), 172, TOP - 0.1, [[2.9, 0], [1.9, 1.5], [0, 2]], 16)
  }
  body.box('metal', steel, x, y1 - 0.5, 17.6, 1, 13.4, 2.4)
  body.box('matte', '#47201b', x, y1 - 5, 20, 7, 3, 11.4)
  body.flush()

  const { holder: lever, batch: grip } = controlGroup(group, 'power')
  const on = x + 4.2
  grip.box('plastic', '#25272c', on, 183.6, 7.3, 21, 5.4, 7.2, { r: 0.4 })
  for (const dx of [-2.8, -0.95, 0.95, 2.8]) grip.box('plastic', '#33363c', on + dx, 194.4, 0.9, 1.4, 5.6, 6.8, { r: 0.3 })
  grip.flush()
  return lever
}

// Footprints that wires have to pass over: x0, y0, x1, y1 and the height they need.
const TALL_BLOCKS = [
  [ESP.x0 + ESP_SHIFT[0], ESP.y0 + ESP_SHIFT[1], ESP.x1 + ESP_SHIFT[0], ESP.y1 + ESP_SHIFT[1], 52],
  [OLED.x0, OLED.y0, OLED.x1, OLED.y1, 50],
  [230.6, 19, 250, 138.2, 32],
  [200.8, 157.8, 229.4, 178.8, 36],
  [175, 131.8, 198.4, 155.2, 36],
  [197, 3, 215.4, 21.4, 30],
].map(([x0, y0, x1, y1, height]) => {
  const min = point(x0, y1, 0)
  const max = point(x1, y0, 0)
  return { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y, height }
})

export function buildNkpV2Board(group) {
  const batch = createBatch(group)
  addPcb(group, batch,
    roundedOutline(0, 0, BOARD_WIDTH, BOARD_HEIGHT, 8.5, MOUNTING_HOLES.map(([x, y]) => [x, y, 4.5])),
    [0, 0, BOARD_WIDTH, BOARD_HEIGHT], -TOP, TOP,
    {
      edge: '#84855a',
      map: artwork(0, 0, BOARD_WIDTH, BOARD_HEIGHT, 9, drawCarrier),
      underside: artwork(0, 0, BOARD_WIDTH, BOARD_HEIGHT, 7, drawUnderside),
    })
  addConnectors(batch)
  addGyro(group, batch)
  addBuck(batch, 148, BUCK_PINS.slice(4))
  addBuck(batch, 178.1, BUCK_PINS.slice(0, 4))
  const devkit = new THREE.Group()
  devkit.position.set(ESP_SHIFT[0], -ESP_SHIFT[1], 0)
  group.add(devkit)
  const devkitBatch = createBatch(devkit)
  const espButtons = addEsp32Module(devkit, devkitBatch)
  devkitBatch.flush()
  const drawOled = addDisplay(group, batch)
  addMotorTerminals(batch)
  const motorLeds = addMotorLeds(group, batch)
  addTerminalBlock(batch, POWER_X, POWER_Y)
  batch.box('plastic', '#43a066', 215.1, 156.2, 28.4, 1.8, TOP - 0.2, 18)
  addSmallParts(group, batch)
  addDrivers(group)
  addJoints(batch, solderPoints())
  const swOkButton = addButton(group)
  const powerLever = addPowerSwitch(group)

  // LED1 shows the supply
  for (const side of [-1, 1]) batch.box('metal', SILVER, LED1[0] + side * 2.7, LED1[1], 1.8, 3.2, TOP - 0.1, 1.5, { r: 0.25 })
  batch.flush()
  const pwrLedMat = new THREE.MeshStandardMaterial({
    color: '#d6a63a', roughness: 0.3, emissive: new THREE.Color('#000000'), emissiveIntensity: 0,
  })
  const pwrLed = new THREE.Mesh(new RoundedBoxGeometry(4, 3.2, 1.8, 2, 0.4), pwrLedMat)
  pwrLed.position.copy(point(...LED1, TOP + 0.9))
  group.add(pwrLed)
  const pwrLedHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 6.4, 28),
    new THREE.MeshBasicMaterial({
      color: '#ff3b3f', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    }),
  )
  pwrLedHalo.position.copy(point(...LED1, TOP + 0.6))
  pwrLedHalo.visible = false
  group.add(pwrLedHalo)

  const usbCable = addUsbCable(devkit, '#60a5fa')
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
      pwrLedMat.color.set('#d6a63a')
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
    const powered = powerOn && supplied
    for (const [ch, lens] of Object.entries(motorLeds)) {
      const info = powered ? states[ch] : null
      const active = Boolean(info?.active)
      const lit = (info?.dir ?? 1) >= 0 ? '#22c55e' : '#f59e0b'
      // The lens darkens under its own light, otherwise the colour washes out to white.
      if (active) lens.color.set(lit).multiplyScalar(0.35)
      else lens.color.set('#d9dcdb')
      lens.emissive.set(active ? lit : '#000000')
      lens.emissiveIntensity = active ? 1.1 : 0
    }
  }

  function updatePower() {
    const powered = powerOn && supplied
    updateLedBlink()
    powerLever.position.x = powerOn ? 0 : -8.4
    drawOled(oledLines, powered)
    if (!powered) setMotorStates({})
  }

  function setKnobValue(value) {
    knobValue = Math.max(0, Math.min(4095, Math.round(value)))
    callbacks.onKnobChange?.(knobValue)
  }

  function setSw1Pressed(pressed) {
    sw1Pressed = Boolean(pressed)
    swOkButton.position.z = sw1Pressed ? -1.6 : 0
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
    setOledPopupLines(lines) {
      oledLines = lines
      drawOled(oledLines, powerOn && supplied)
    },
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
    setOledLines(lines) {
      oledLines = lines
      drawOled(oledLines, powerOn && supplied)
    },
    setRunning(active) {
      isRunning = Boolean(active)
      updateLedBlink()
    },
    setMotorStates,
    updateLedBlink,
  }
}
