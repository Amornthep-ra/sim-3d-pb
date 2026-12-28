import * as THREE from 'three'
import { createBatch } from './mesh-batch.js'
import { addPinAnchor, addPlane, centerPartGroup, makeCanvasTexture, stdMat } from './parts-three.js'

// Ordinary components. Every part keeps two fixed values: `origin`, the point it turns
// around, and `size`, the box the lab scales to the card. Changing either one, or a pin
// position, moves the wires of circuits people have already saved.
const TIN = '#d9dcdc'
const TIN_DARK = '#a9afb2'
const BLACK = '#1b1e22'

const vec = (x, y, z) => new THREE.Vector3(x, y, z)

function shapeOf(points, holes = []) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  shape.holes = holes
  return shape
}

function circleHole(x, y, radius) {
  return new THREE.Path().absarc(x, y, radius, 0, Math.PI * 2, true)
}

function rectHole(x, y, w, h) {
  return new THREE.Path([
    [x - w / 2, y - h / 2], [x - w / 2, y + h / 2], [x + w / 2, y + h / 2], [x + w / 2, y - h / 2],
  ].map(([px, py]) => new THREE.Vector2(px, py)))
}

function roundedRect(x, y, w, h, r) {
  const shape = new THREE.Shape()
  const [x0, x1, y0, y1] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2]
  shape.moveTo(x0 + r, y0)
  shape.lineTo(x1 - r, y0)
  shape.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0)
  shape.lineTo(x1, y1 - r)
  shape.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2)
  shape.lineTo(x0 + r, y1)
  shape.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI)
  shape.lineTo(x0, y0 + r)
  shape.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5)
  return shape
}

// Plate with bevelled edges that starts at z = 0 and is exactly `depth` thick.
function plate(shape, depth, bevel = 0, curveSegments = 14) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments,
  }).translate(0, 0, bevel)
}

// Lathe profile [radius, height] turned around the y axis or the x axis.
function turned(profile, axis = 'y', seg = 40) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg)
  return axis === 'x' ? geometry.rotateZ(-Math.PI / 2) : geometry
}

function printed(group, width, height, x, y, z, draw, scale = 12) {
  const map = makeCanvasTexture(Math.round(width * scale), Math.round(height * scale), draw)
  map.anisotropy = 8
  return addPlane(group, width, height, x, y, z, new THREE.MeshBasicMaterial({ map, transparent: true }))
}

function centredText(ctx, text, x, y, font, color) {
  ctx.fillStyle = color
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y)
}

// ---------- LED, 5 mm ----------

function buildLed(root, pin) {
  const batch = createBatch(root)
  // Formed legs: close together inside the lens, at the breadboard pitch below it.
  const leg = (name, side, tip) => {
    const outline = [
      [-1.3, tip], [1.3, tip], [1.3, -27], [-side * 2.6 + 1.3, -22], [-side * 2.6 + 1.3, -12],
      [-side * 2.6 - 1.3, -12], [-side * 2.6 - 1.3, -22], [-1.3, -27],
    ]
    batch.add('metal', TIN, plate(shapeOf(outline), 2.6), side * 9, 0, -1.3)
    pin(name, side * 9, tip, 0, [0, -1, 0])
  }
  leg('A', -1, -52)
  leg('K', 1, -47)
  // Inside the lens: a thin post on the anode, the wide anvil with its cup on the cathode.
  batch.add('metal', TIN, plate(shapeOf([[-7.7, -12], [-4.6, -12], [-4.6, -2], [-2.6, 1], [-2.6, 2.6], [-7.7, 2.6]]), 2.4), 0, 0, -1.2)
  batch.add('metal', TIN, plate(shapeOf([[4, -12], [7.8, -12], [8.4, -3], [8.4, 2.6], [-0.9, 2.6], [-0.9, 0], [3, -4]]), 2.4), 0, 0, -1.2)
  batch.add('metal', TIN_DARK, turned([[1.5, 0], [3.4, 2.4], [2.9, 2.4], [1.3, 0.5], [0, 0.5]], 'y', 20), 3.2, 2.6, 0)
  batch.flush()

  const die = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 1.7), stdMat('#f5e6b0', 0.5))
  die.position.set(3.2, 3.8, 0)
  root.add(die)

  const radius = 13
  const dome = 4.6
  const profile = [[0, -18.6], [15.4, -18.6], [15.4, -14.6], [radius + 0.4, -14.2], [radius, -13.4]]
  for (let i = 0; i <= 14; i++) {
    const angle = i / 14 * Math.PI / 2
    profile.push([radius * Math.cos(angle), dome + radius * Math.sin(angle)])
  }
  profile[profile.length - 1][0] = 0
  const lens = new THREE.MeshPhysicalMaterial({
    color: '#d3202c', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08,
    transparent: true, opacity: 0.68, emissive: '#000000',
  })
  const body = new THREE.Mesh(turned(profile, 'y', 48), lens)
  body.castShadow = true
  root.add(body)

  // Soft light around the lens. Made on first use so it never widens the part's bounds.
  let halo = null
  function addHalo() {
    const map = makeCanvasTexture(128, 128, (ctx, w, h) => {
      const light = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      light.addColorStop(0, 'rgba(255, 60, 48, 0.95)')
      light.addColorStop(0.45, 'rgba(255, 34, 26, 0.42)')
      light.addColorStop(1, 'rgba(255, 0, 0, 0)')
      ctx.fillStyle = light
      ctx.fillRect(0, 0, w, h)
    })
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, blending: THREE.AdditiveBlending }))
    halo.position.set(0, 1, 0)
    halo.scale.set(78, 78, 1)
    halo.renderOrder = 1
    halo.raycast = () => {}
    root.add(halo)
  }

  root.userData.updateSim = ({ lit }) => {
    lens.color.set(lit ? '#f01418' : '#d3202c')
    lens.emissive.set(lit ? '#ff0000' : '#000000')
    lens.emissiveIntensity = lit ? 0.9 : 0
    lens.opacity = lit ? 0.93 : 0.68
    if (lit && !halo) addHalo()
    if (halo) halo.visible = Boolean(lit)
  }
}

// ---------- Carbon film resistor, 220 ohm ----------

function buildResistor(root, pin) {
  const batch = createBatch(root)
  batch.add('metal', TIN, turned([[0, -62], [1.7, -62], [1.7, 62], [0, 62]], 'x', 16))
  pin('1', -62, 0, 0, [-1, 0, 0])
  pin('2', 62, 0, 0, [1, 0, 0])

  // Dog-bone body: end caps under the coating are wider than the middle.
  const half = 28.5
  const radiusAt = x => {
    const t = Math.abs(x)
    if (t > half - 6) return 10 * Math.sqrt(Math.max(0, 1 - ((t - (half - 6)) / 6.6) ** 2))
    if (t > 16) return 10
    if (t > 10.5) return 8.3 + 1.7 * (0.5 - 0.5 * Math.cos((t - 10.5) / 5.5 * Math.PI))
    return 8.3
  }
  const bands = [
    [-half, -20.6, '#d8bd8a'], [-20.6, -16.2, '#b3221f'], [-16.2, -8.6, '#d8bd8a'], [-8.6, -4.4, '#b3221f'],
    [-4.4, 0.8, '#d8bd8a'], [0.8, 5, '#6d3a1c'], [5, 16.4, '#d8bd8a'], [16.4, 20.8, '#c19a3a'], [20.8, half, '#d8bd8a'],
  ]
  for (const [from, to, tint] of bands) {
    const steps = Math.max(2, Math.ceil((to - from) / 1.1))
    const profile = Array.from({ length: steps + 1 }, (_, i) => {
      const x = from + (to - from) * i / steps
      return [radiusAt(x), x]
    })
    batch.add('gloss', tint, turned(profile, 'x', 36))
  }
  // Coating that creeps along the wire
  for (const side of [-1, 1]) {
    const profile = [[4.4, half - 0.4], [2.7, half + 1.1], [1.7, half + 3.2]].map(([r, x]) => [r, x * side])
    batch.add('gloss', '#d8bd8a', turned(side > 0 ? profile : profile.reverse(), 'x', 20))
  }
  batch.flush()
}

// ---------- Slide switch ----------

function buildSwitch(root, pin) {
  const batch = createBatch(root)
  for (const [name, x] of [['1', -13], ['2', 13]]) {
    batch.add('metal', TIN, plate(shapeOf(
      [[-2.4, -14], [-2.4, -36], [-1.4, -39], [1.4, -39], [2.4, -36], [2.4, -14]],
      [circleHole(0, -31, 1.1)],
    ), 1.6), x, 0, -0.8)
    pin(name, x, -39, 0, [0, -1, 0])
  }
  batch.box('plastic', BLACK, 0, 0, 44, 30, -10.5, 16.5, { r: 1 })
  batch.box('plastic', '#0b0d10', 0, 0, 38, 15, 5.6, 1)

  // Steel cover: a slotted face folded down over the black base, held by four tabs.
  const face = roundedRect(0, 0, 47, 33, 2.2)
  face.holes = [rectHole(0, 0, 36, 12.6)]
  batch.add('metal', TIN, plate(face, 1.6, 0.4), 0, 0, 9)
  batch.box('metal', TIN, 0, 15.6, 43, 1.4, -4.5, 14)
  batch.box('metal', TIN, 0, -15.6, 43, 1.4, -4.5, 14)
  batch.box('metal', TIN, 22.6, 0, 1.4, 29, 1, 8.5)
  batch.box('metal', TIN, -22.6, 0, 1.4, 29, 1, 8.5)
  for (const x of [-15, 15]) {
    for (const y of [-15.6, 15.6]) batch.box('metal', TIN_DARK, x, y, 6, 1.6, -9.5, 5.2)
  }
  batch.flush()

  // Marker in the channel, uncovered once the knob slides across.
  const marker = new THREE.Mesh(new THREE.BoxGeometry(15, 11, 0.5), stdMat('#22c55e', 0.5))
  marker.position.set(-9.2, 0, 6.8)
  root.add(marker)

  const slider = new THREE.Group()
  const knob = createBatch(slider)
  knob.box('plastic', '#23272c', 0, 0, 17, 12, 6.9, 5, { r: 0.4 })
  knob.box('plastic', '#2d3238', 0, 0, 14, 11, 10.6, 13, { r: 0.8, seg: 2 })
  for (let i = -2; i <= 2; i++) knob.box('plastic', '#3d444b', i * 2.5, 0, 1.1, 10.4, 23.2, 0.8, { r: 0.3 })
  knob.flush()
  slider.position.x = -9.2
  root.add(slider)

  printed(root, 42, 5.4, 0, -10.8, 10.66, (ctx, w, h) => {
    centredText(ctx, 'OFF', w * 0.27, h / 2, 'bold 46px Arial, sans-serif', '#30363c')
    centredText(ctx, 'ON', w * 0.73, h / 2, 'bold 46px Arial, sans-serif', '#30363c')
  })

  root.userData.updateSim = ({ closed }) => {
    slider.position.x = closed ? 9.2 : -9.2
    marker.material.emissive.set(closed ? '#16a34a' : '#000000')
  }
}

// ---------- DHT22 / AM2302 ----------

function buildDht22(root, pin) {
  const batch = createBatch(root)
  const shell = '#eeece2'
  ;['VCC', 'DATA', 'NC', 'GND'].forEach((name, i) => {
    const x = i * 10 - 15
    batch.add('metal', TIN, plate(shapeOf([
      [-1.5, -26], [-1.5, -45.5], [-0.8, -49], [0.8, -49], [1.5, -45.5], [1.5, -26],
    ]), 1.4), x, 0, -0.7)
    pin(name, x, -49, 0, [0, -1, 0])
  })

  // Shell: back, floor and lid around a hollow, with the grille cut right through the lid.
  const width = 42
  const top = 16.5
  const bottom = -28.5
  const middle = (top + bottom) / 2
  batch.box('plastic', shell, 0, middle, width, top - bottom, -10.5, 5, { r: 0.8 })
  batch.box('plastic', shell, 0, bottom + 5.6, width, 11.2, -7, 17.5, { r: 0.7 })
  batch.box('plastic', shell, 0, top - 1.4, width, 2.8, -7, 13)
  batch.box('matte', '#4c5344', 0, 0, width - 5, 32, -5.6, 1.4)
  batch.box('matte', '#d9843a', -4.5, 6.6, 13, 6.4, -4.2, 2)
  batch.box('matte', '#23272b', 11, 4, 8, 8, -4.2, 2)
  batch.box('matte', '#c9ccca', -3, -8, 15, 9, -4.2, 2.4)

  const columns = [-15.6, -7.8, 0, 7.8, 15.6]
  const rows = [-13.4, -7.8, -2.2, 3.4, 9]
  const lid = roundedRect(0, (top - 17.3) / 2, width, top + 17.3, 1)
  lid.holes = [
    ...columns.flatMap(x => rows.map(y => rectHole(x, y, 4.7, 3.7))),
    ...columns.slice(1, 4).map(x => rectHole(x, 13.7, 4.7, 2)),
  ]
  batch.add('plastic', shell, plate(lid, 4, 0.45), 0, 0, 6.5)
  // The outer openings wrap around the corner and run down the sides.
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.9)
    const edges = [-17.3, ...rows.flatMap(y => [y - 1.85, y + 1.85]), top]
    for (let i = 0; i < edges.length; i += 2) {
      batch.box('plastic', shell, x, (edges[i] + edges[i + 1]) / 2, 1.8, edges[i + 1] - edges[i], -6, 13)
    }
  }

  // Mounting ear
  batch.add('plastic', shell, plate(shapeOf(
    [[-20.5, 15], [20.5, 15], [20.5, 17.5], [13.5, 28.5], [-13.5, 28.5], [-20.5, 17.5]],
    [circleHole(0, 22.6, 3.9)],
  ), 5, 0.5, 24), 0, 0, -10.5)
  batch.flush()

  printed(root, 38, 9.6, 0, -22.9, 10.56, (ctx, w, h) => {
    centredText(ctx, 'DHT22', w / 2, h * 0.34, 'bold 54px Arial, sans-serif', '#4a4e50')
    centredText(ctx, 'AM2302', w / 2, h * 0.8, '34px Arial, sans-serif', '#6d7274')
  })
}

// ---------- 74HC00 in a DIP-14 package ----------

const IC_PINS = ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC']

function buildIc(root, pin) {
  const batch = createBatch(root)
  const body = roundedRect(0, 0, 91, 42, 0.8)
  batch.add('plastic', BLACK, plate(body, 9.1, 1.5), 0, 0, 1)
  // Upper half carries the key notch and the pin 1 dimple as real recesses.
  const lid = shapeOf([[-45.5, -21], [45.5, -21], [45.5, 21], [-45.5, 21], [-45.5, 5]])
  lid.absarc(-45.5, 0, 5, Math.PI / 2, -Math.PI / 2, true)
  lid.holes = [circleHole(-36.5, -13, 2.6)]
  batch.add('plastic', BLACK, plate(lid, 10.9, 1.5, 20), 0, 0, 7.1)
  batch.cylinder('matte', '#111316', -36.5, -13, 3, 14.8, 1.4)
  batch.box('matte', '#111316', -42, 0, 6, 11, 14.2, 1.2)

  // Lead frame: wide shoulder out of the parting line, then a narrow leg bent down.
  const slope = Math.atan2(7, 8)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 12
    for (const side of [-1, 1]) {
      const spin = side > 0 ? 0 : Math.PI
      batch.box('metal', TIN, x, side * 22.9, 6.4, 6.8, 6.4, 1.3)
      batch.add('metal', TIN, new THREE.BoxGeometry(6.4, 4.7, 1.3).rotateX(-slope).rotateZ(spin), x, side * 27.7, 5.55)
      batch.add('metal', TIN, new THREE.BoxGeometry(2.8, 5.6, 1.3).rotateX(-slope).rotateZ(spin), x, side * 31.4, 2.3)
      batch.box('metal', TIN, x, side * 33, 2.8, 2, -0.65, 1.3)
    }
    pin(IC_PINS[i], x, -34, 0, [0, -1, 0])
    pin(IC_PINS[13 - i], x, 34, 0, [0, 1, 0])
  }
  batch.flush()

  printed(root, 62, 24, 3, 0, 18.06, (ctx, w, h) => {
    centredText(ctx, '74HC00', w / 2, h * 0.36, 'bold 150px Arial, sans-serif', '#dfe3e5')
    centredText(ctx, 'QUAD NAND', w / 2, h * 0.79, '66px Arial, sans-serif', '#a9b0b4')
  })
}

// ---------- 9 g micro servo ----------

function buildServo(root) {
  const batch = createBatch(root)
  const y = 5
  const shaft = -11.5
  const blue = '#1667c4'
  const tower = '#2b80dc'
  const seam = '#0d458c'

  // Case in three sections with the mounting ears between the lower two.
  batch.box('gloss', blue, 0, y, 47, 25, -14, 8, { r: 0.9 })
  batch.box('gloss', seam, 0, y, 46.4, 24.4, -7, 2)
  batch.box('gloss', blue, 0, y, 47, 25, -5.8, 27.4, { r: 0.9 })
  batch.box('gloss', seam, 0, y, 46.4, 24.4, 20.6, 2)
  batch.box('gloss', blue, 0, y, 47, 25, 21.8, 7.2, { r: 0.9 })
  // Each ear has a screw hole that opens to the edge through a narrow slot.
  const ears = new THREE.Shape()
  const open = Math.asin(0.9 / 2.1)
  ears.moveTo(-33, y - 12.5)
  ears.lineTo(33, y - 12.5)
  ears.lineTo(33, y - 0.9)
  ears.absarc(28.4, y, 2.1, -open, open, true)
  ears.lineTo(33, y + 0.9)
  ears.lineTo(33, y + 12.5)
  ears.lineTo(-33, y + 12.5)
  ears.lineTo(-33, y + 0.9)
  ears.absarc(-28.4, y, 2.1, Math.PI - open, Math.PI + open, true)
  ears.lineTo(-33, y - 0.9)
  batch.add('gloss', '#135bb0', plate(ears, 4.6, 0.3), 0, 0, 12.4)

  // Gear housing: the tower under the horn and the smaller idler dome beside it.
  batch.cylinder('gloss', tower, shaft, y, 12, 28.4, 7.4, { seg: 40 })
  batch.cylinder('gloss', tower, shaft + 14.5, y, 5.4, 28.4, 7.4, { seg: 28 })
  batch.box('gloss', tower, shaft + 8, y, 10, 10.8, 28.4, 7.4)
  batch.cylinder('gloss', seam, shaft, y, 12.35, 28.8, 0.6, { seg: 40 })
  batch.cylinder('gloss', seam, shaft + 14.5, y, 5.75, 28.8, 0.6, { seg: 28 })
  batch.cylinder('gloss', seam, shaft, y, 6.4, 35.6, 0.5, { seg: 28 })
  batch.cylinder('metal', '#e2c26a', shaft, y, 4.6, 35.8, 2.6, { seg: 21 })

  // Case screws, visible from below
  for (const sx of [-20.4, 20.4]) {
    for (const sy of [-9.4, 9.4]) {
      batch.cylinder('metal', TIN_DARK, sx, y + sy, 1.7, -14.3, 0.5, { seg: 14 })
      batch.box('matte', '#3a3f44', sx, y + sy, 2.4, 0.5, -14.45, 0.3)
    }
  }

  // Three-wire lead out of the side of the case, into the 3-pin housing.
  ;['#eab308', '#dc2626', '#1e293b'].forEach((tint, i) => {
    const at = i - 1
    const path = new THREE.CatmullRomCurve3([
      vec(at * 2.9, -6, -3), vec(at * 2.9, -10, -2.6), vec(at * 3.6, -16, -0.9), vec(at * 4.2, -22, 0), vec(at * 4.2, -26.5, 0),
    ])
    batch.add('plastic', tint, new THREE.TubeGeometry(path, 14, 1.45, 10))
  })
  batch.box('matte', '#101216', 0, -7.8, 9.6, 1.6, -5, 4)
  batch.box('plastic', BLACK, 0, -29.4, 14.6, 8.4, -2.7, 5.4, { r: 0.5 })
  for (const at of [-1, 0, 1]) {
    batch.box('matte', '#08090b', at * 4.4, -28.6, 2.2, 3.4, 2.45, 0.35)
    batch.box('metal', TIN, at * 4.4, -28.8, 1.1, 2.4, 2.6, 0.35)
    batch.box('matte', '#050607', at * 4.4, -33.5, 2.4, 0.3, -1.2, 2.4)
  }
  batch.flush()
  addPinAnchor(root, 'SERVO', 0, -33.6, 0, {
    exitDir: [0, -1, 0],
    rowAxis: [1, 0, 0],
    sideEntry: true,
    pinPitch: 4.2,
  })

  // One-sided horn, so 0 and 180 degrees look different.
  const rotor = new THREE.Group()
  rotor.position.set(shaft, y, 37.6)
  rotor.rotation.z = -Math.PI / 2
  root.add(rotor)
  const horn = createBatch(rotor)
  const arm = new THREE.Shape()
  const tilt = 0.11
  arm.absarc(0, 0, 6.6, Math.PI / 2 - tilt, Math.PI * 1.5 + tilt, false)
  arm.absarc(29.4, 0, 3.1, -Math.PI / 2 + tilt, Math.PI / 2 - tilt, false)
  arm.holes = [12, 16.4, 20.8, 25.2, 29.4].map(x => circleHole(x, 0, 1))
  horn.add('plastic', '#f4f4f0', plate(arm, 3, 0.4, 20))
  horn.cylinder('plastic', '#f4f4f0', 0, 0, 6.6, -1.8, 5.6, { seg: 32 })
  horn.cylinder('metal', TIN, 0, 0, 2.9, 3.6, 1, { seg: 24 })
  horn.box('matte', '#30353a', 0, 0, 3.8, 0.8, 4.45, 0.25)
  horn.box('matte', '#30353a', 0, 0, 0.8, 3.8, 4.45, 0.25)
  horn.flush()

  printed(root, 13.6, 11.2, 16, y, 29.08, (ctx, w, h) => {
    centredText(ctx, 'SERVO', w / 2, h * 0.34, 'bold 84px Arial, sans-serif', '#e8f1fb')
    centredText(ctx, '9g', w / 2, h * 0.76, 'bold 72px Arial, sans-serif', '#b9d3f0')
  }, 24)
  // Maker's label on the long side
  const label = printed(root, 30, 17, 0, y - 12.58, 7.6, (ctx, w, h) => {
    ctx.fillStyle = '#15171a'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#d9b84a'
    ctx.lineWidth = 5
    ctx.strokeRect(9, 9, w - 18, h - 18)
    centredText(ctx, 'MICRO SERVO', w / 2, h * 0.36, 'bold 42px Arial, sans-serif', '#e6c65a')
    centredText(ctx, '9g   0-180°', w / 2, h * 0.7, 'bold 36px Arial, sans-serif', '#e6c65a')
  })
  label.rotation.x = Math.PI / 2

  root.userData.updateSim = ({ angle = 90 }) => { rotor.rotation.z = -THREE.MathUtils.degToRad(angle) }
}

// ---------- 7.4 V pack: two 18650 cells in a holder ----------

function buildBattery(root, pin) {
  const batch = createBatch(root)
  const holder = '#1b1e23'
  // Tray: floor, side rails, centre rib and both end walls
  batch.box('plastic', holder, 0, 0, 100, 54, -12, -6, { r: 4 })
  for (const y of [-25.5, 0, 25.5]) batch.box('plastic', holder, 0, y, 90, 3, -6, 2, { r: 1 })
  for (const x of [-47, 47]) batch.box('plastic', holder, x, 0, 6, 54, -6, 9, { r: 1.5 })

  // The cells sit head to tail, so the pair is in series.
  for (const [y, side] of [[-12.5, 1], [12.5, -1]]) {
    const cell = (color, finish, profile) =>
      batch.add(finish, color, turned(profile.map(([r, x]) => [r, x * side]).sort((a, b) => (a[1] - b[1]) || 0), 'x', 28).translate(0, y, 4))
    cell('#1668c7', 'gloss', [[10.6, -39], [11, -37], [11, 36], [10.4, 38]])
    cell('#f4f1e8', 'plastic', [[0, 38], [8.4, 38], [8.4, 39.2], [0, 39.2]])
    cell('#c8d0d6', 'metal', [[0, 39.2], [3.6, 39.2], [3.6, 42], [0, 42]])
    cell('#c8d0d6', 'metal', [[0, -41], [9, -41], [9, -39], [0, -39]])
    printed(root, 52, 11, -4 * side, y, 15.3, (ctx, w, h) => {
      centredText(ctx, '18650  3.7V', w / 2, h / 2, 'bold 44px Arial, sans-serif', '#ffffff')
    })
  }

  // Red and black leads out of the top edge
  for (const [name, x, color] of [['+', -18, '#e0262f'], ['-', 18, '#2b2f36']]) {
    batch.add('gloss', color, turned([[0, 25], [2.6, 25], [2.6, 38], [0, 38]], 'y', 14).translate(x, 0, -1))
    batch.add('metal', TIN, turned([[0, 38], [1.4, 38], [1.4, 43], [0, 43]], 'y', 10).translate(x, 0, -1))
    batch.box('plastic', color, x, 30, 11, 6, -6, 3, { r: 1.5 })
    printed(root, 8, 6, x, 30, 3.3, (ctx, w, h) => {
      centredText(ctx, name === '+' ? '+' : '−', w / 2, h / 2, 'bold 68px Arial, sans-serif', '#ffffff')
    })
    pin(name, x, 43, -1, [0, 1, 0])
  }
  batch.flush()
}

const PARTS = {
  battery: { build: buildBattery, origin: vec(0, 8, 1.6), size: vec(100, 70, 27.5) },
  led: { build: buildLed, origin: vec(0, -18, 0), size: vec(34, 68, 34) },
  resistor: { build: buildResistor, origin: vec(0, 0, 0), size: vec(124, 20.3, 20.3) },
  switch: { build: buildSwitch, origin: vec(0, -11.25, 6.75), size: vec(47, 55.5, 34.5) },
  sensor: { build: buildDht22, origin: vec(0, -10.25, 0.125), size: vec(57, 77.5, 21.25) },
  ic: { build: buildIc, origin: vec(0, 0, 5.125), size: vec(91, 68, 15.25) },
  servo: { build: buildServo, origin: vec(0, -4.05, 7.5), size: vec(66, 59.1, 40) },
}

export function buildBasicPart(type) {
  const part = PARTS[type]
  if (!part) throw new Error('Unknown lab component: ' + type)
  const root = new THREE.Group()
  part.build(root, (name, x, y, z, exitDir) =>
    addPinAnchor(root, name, x, y, z, { exitDir, rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 }))
  const pivot = centerPartGroup(root, part.origin)
  pivot.userData.size = part.size.clone()
  return pivot
}
