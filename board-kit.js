import * as THREE from 'three'
import { createBatch as createMeshBatch } from './mesh-batch.js'
import { drawOledFrame, isOledFrame } from './oled-frame.js'

// Parts shared by the NKP board models. One millimetre is about 2.85 units.
// Board coordinates: x to the right, y towards the USB edge, z up from the PCB core.
// NKP_ONE V2.7, measured from product photos. One millimetre is about 2.85 units.
// Board coordinates: x to the right, y towards the USB edge, z up from the PCB core.
export const BOARD_WIDTH = 250
export const BOARD_HEIGHT = 180
export const TOP = 2 // Carrier surface
export const PITCH = 7.2 // 2.54 mm pin pitch
export const MODULE_BASE = 33.5 // Underside of the boards plugged into the 8.5 mm headers
export const MODULE_TOP = 38 // Component side of those boards
export const SILVER = '#dcdedb'
export const SOLDER = '#c9ccca'
export const GOLD = '#d8b25c'
export const SANS = 'Arial, "Liberation Sans", sans-serif'
export const MONO = 'Consolas, "Lucida Console", "DejaVu Sans Mono", monospace'

export function point(x, y, z) {
  return new THREE.Vector3(x - BOARD_WIDTH / 2, BOARD_HEIGHT / 2 - y, z)
}

export const createBatch = group => createMeshBatch(group, point)

export function roundedOutline(x0, y0, x1, y1, r, holes = []) {
  const a = point(x0, y1, 0)
  const b = point(x1, y0, 0)
  const shape = new THREE.Shape()
  shape.moveTo(a.x + r, a.y)
  shape.lineTo(b.x - r, a.y)
  shape.absarc(b.x - r, a.y + r, r, -Math.PI / 2, 0)
  shape.lineTo(b.x, b.y - r)
  shape.absarc(b.x - r, b.y - r, r, 0, Math.PI / 2)
  shape.lineTo(a.x + r, b.y)
  shape.absarc(a.x + r, b.y - r, r, Math.PI / 2, Math.PI)
  shape.lineTo(a.x, a.y + r)
  shape.absarc(a.x + r, a.y + r, r, Math.PI, Math.PI * 1.5)
  addHoles(shape, holes)
  return shape
}

export function addHoles(shape, holes) {
  for (const [x, y, r] of holes) {
    const at = point(x, y, 0)
    shape.holes.push(new THREE.Path().absarc(at.x, at.y, r, 0, Math.PI * 2, true))
  }
}

// Drawn in board units, so artwork and geometry share coordinates.
export function artwork(x0, y0, x1, y1, scale, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((x1 - x0) * scale)
  canvas.height = Math.round((y1 - y0) * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.translate(-x0, -y0)
  draw(ctx)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

// A PCB with real holes: artwork on the component side, laminate edges, and below either
// a plain mask or its own artwork. Both are drawn in board coordinates, seen from above.
export function addPcb(group, batch, shape, bounds, base, top, { mask, edge, map, underside }) {
  const body = new THREE.ExtrudeGeometry(shape, { depth: top - base, bevelEnabled: false, curveSegments: 10 })
  body.translate(0, 0, base)
  const { position, normal } = body.attributes
  const faces = { top: [], bottom: [], side: [] }
  for (let i = 0; i < position.count; i += 3) {
    const nz = normal.getZ(i)
    faces[nz > 0.5 ? 'top' : nz < -0.5 ? 'bottom' : 'side'].push(i, i + 1, i + 2)
  }
  const pick = indices => {
    const geometry = new THREE.BufferGeometry()
    for (const [name, attribute] of [['position', position], ['normal', normal]]) {
      const values = new Float32Array(indices.length * 3)
      indices.forEach((from, to) => values.set(attribute.array.subarray(from * 3, from * 3 + 3), to * 3))
      geometry.setAttribute(name, new THREE.BufferAttribute(values, 3))
    }
    return geometry
  }
  // The pieces are already in place, so cancel the batch's board-origin offset.
  if (!underside) batch.add('plastic', mask, pick(faces.bottom), BOARD_WIDTH / 2, BOARD_HEIGHT / 2)
  batch.add('matte', edge, pick(faces.side), BOARD_WIDTH / 2, BOARD_HEIGHT / 2)

  const [x0, y0, x1, y1] = bounds
  const origin = point(x0, y1, 0)
  const printed = (indices, texture) => {
    const face = pick(indices)
    const uv = new Float32Array(indices.length * 2)
    for (let i = 0; i < indices.length; i++) {
      uv[i * 2] = (face.attributes.position.getX(i) - origin.x) / (x1 - x0)
      uv[i * 2 + 1] = (face.attributes.position.getY(i) - origin.y) / (y1 - y0)
    }
    face.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    const mesh = new THREE.Mesh(face, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.82 }))
    mesh.receiveShadow = true
    group.add(mesh)
  }
  printed(faces.top, map)
  if (underside) printed(faces.bottom, underside)
  body.dispose()
}

// Printing on top of a component.
export function addDecal(group, x0, y0, x1, y1, z, scale, draw, options = {}) {
  const material = new THREE.MeshStandardMaterial({
    map: artwork(x0, y0, x1, y1, scale, draw),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    roughness: 0.5,
    ...options,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), material)
  mesh.position.copy(point((x0 + x1) / 2, (y0 + y1) / 2, z + 0.12))
  group.add(mesh)
  return mesh
}

export function print(ctx, value, x, y, size, { rot = 0, color = '#eef3ee', weight = 700, font = SANS, align = 'center', width, mirror = false } = {}) {
  ctx.save()
  ctx.translate(x, y)
  if (mirror) ctx.scale(-1, 1) // Reads correctly from below the board
  ctx.rotate(rot)
  ctx.fillStyle = color
  ctx.font = `${weight} ${size}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(value, 0, 0, width)
  ctx.restore()
}

export function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

export function path(ctx, points, color, width) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
}

export function addPinHeader(batch, xs, ys, { base = TOP, height = 7.1, tip = 24, color = '#1b1d20', colors } = {}) {
  xs.forEach((x, column) => ys.forEach(y => {
    batch.box('plastic', colors?.[column] ?? color, x, y, PITCH - 0.5, PITCH - 0.5, base, height, { r: 1.2 })
    batch.box('metal', GOLD, x, y, 1.75, 1.75, base + height, tip - base - height, { r: 0.35 })
  }))
}

// Female header on the carrier, male header under the module, solder joints on top.
export function addStack(batch, x, ys, { male = '#1b1d20', surface = MODULE_TOP, underside = MODULE_BASE } = {}) {
  const length = ys.length * PITCH
  const middle = (ys[0] + ys.at(-1)) / 2
  batch.box('plastic', '#141619', x, middle, PITCH, length, TOP - 0.2, 24.4, { r: 0.4 })
  for (const y of ys) {
    batch.box('plastic', male, x, y, PITCH - 0.4, PITCH - 0.5, 26.6, underside - 26.6, { r: 1.3 })
    batch.cylinder('metal', SOLDER, x, y, 2.3, surface - 0.1, 1.9, { top: 0.95, seg: 10 })
    batch.box('metal', SILVER, x, y, 1.5, 1.5, surface + 1.5, 2.1, { r: 0.4 })
  }
}

// Solder joints on the underside of the carrier
export function addJoints(batch, points) {
  for (const [x, y] of points) batch.cylinder('metal', SOLDER, x, y, 0.8, -3.9, 2, { top: 2.2, seg: 8 })
}

export function addChip(batch, x, y, w, h, z, { body = '#1c1d20', height = 1.6, vertical = h > w } = {}) {
  batch.box('matte', body, x, y, vertical ? w : w * 0.52, vertical ? h * 0.52 : h, z - 0.1, height + 0.1)
  for (const side of [-1, 1]) {
    const dx = vertical ? 0 : side * w * 0.38
    const dy = vertical ? side * h * 0.38 : 0
    batch.box('metal', SILVER, x + dx, y + dy, vertical ? w : w * 0.26, vertical ? h * 0.26 : h, z - 0.1, height + 0.2, { r: 0.25 })
  }
}

// Gull-wing package. `sides` is the axis the leads leave along.
export function addIc(batch, x, y, w, h, z, pins, pitch, sides = 'x', height = 4) {
  batch.box('matte', '#1f2023', x, y, w, h, z + 0.5, height, { r: 0.45 })
  for (let i = 0; i < pins; i++) {
    const along = (i - (pins - 1) / 2) * pitch
    for (const side of [-1, 1]) {
      const reach = (sides === 'x' ? w : h) / 2
      const place = (offset, length, base, depth) => {
        const out = side * (reach + offset)
        const size = [length, pitch * 0.42]
        if (sides === 'x') batch.box('metal', SILVER, x + out, y + along, ...size, base, depth)
        else batch.box('metal', SILVER, x + along, y + out, ...size.toReversed(), base, depth)
      }
      place(0.5, 1.2, z + height * 0.45, 0.55)
      place(1.1, 0.55, z, height * 0.45 + 0.55)
      place(2, 1.8, z - 0.1, 0.65)
    }
  }
}

export function addTantalum(batch, x, y, w, h, z, { body = '#dc9c2c', band = '#c07f1a' } = {}) {
  batch.box('metal', SOLDER, x, y, w + 4.6, h * 0.74, z - 0.1, 1.5, { r: 0.4 })
  batch.box('plastic', body, x, y, w, h, z + 0.4, 5, { r: 0.7 })
  batch.box('plastic', band, x + w * 0.36, y, w * 0.16, h - 0.5, z + 0.8, 4.75)
}

// SMD electrolytic can. `turn` rotates the printing, whose polarity band faces the top edge at 0.
export function addSmdCapacitor(group, batch, x, y, { r, height, marks, band = '#1d1e21', turn = 0 }) {
  batch.box('plastic', '#1a1b1e', x, y, 2 * r + 0.6, 2 * r + 0.6, TOP, 3, { r: 0.8 })
  batch.lathe('metal', '#d3d5d3', x, y, TOP + 2.8, [
    [r - 0.3, 0], [r, 0.6], [r, 2.2], [r - 0.7, 3], [r, 3.8], [r, height - 1.6],
    [r - 0.6, height - 0.4], [r - 1.3, height], [0, height],
  ], 40)
  const face = r - 1.1
  const line = r / 8.9
  addDecal(group, x - r + 0.5, y - r + 0.5, x + r - 0.5, y + r - 0.5, TOP + 2.8 + height, 14, ctx => {
    ctx.translate(x, y)
    ctx.rotate(turn)
    disc(ctx, 0, 0, face, '#f0f2f1')
    ctx.fillStyle = band
    ctx.beginPath()
    ctx.arc(0, 0, face, Math.PI * 1.17, Math.PI * 1.83)
    ctx.fill()
    marks.forEach((value, i) => {
      print(ctx, value, (-4.4 + i * 4.3) * line, 1.6 * line, 4.4 * line, { rot: Math.PI / 2, color: '#1d1e21', weight: 600 })
    })
  }, { roughness: 0.4, metalness: 0.15 })
}

// Screw terminal with 5.08 mm pitch. The wires enter from the USB side, and `y` is the screw line.
export function addTerminalBlock(batch, xs, y, turnFrom = 0) {
  const green = '#43a066'
  const [back, front, roof] = [y - 9.2, y + 11.8, 30]
  const left = xs[0] - 7.1
  const right = xs.at(-1) + 7.1
  const middle = (left + right) / 2
  // Screw wells are real holes through the roof slab.
  const roofSlab = roundedOutline(left, back, right, front - 2.4, 0.3, xs.map(x => [x, y, 5.5]))
  batch.add('plastic', green, new THREE.ExtrudeGeometry(roofSlab, { depth: 7, bevelEnabled: false, curveSegments: 14 })
    .translate(0, 0, roof - 7), BOARD_WIDTH / 2, BOARD_HEIGHT / 2)
  batch.box('plastic', green, middle, (back + front) / 2, right - left, front - back, 17, 6.2)
  // Sloped brow above the wire entries
  const brow = new THREE.Shape([[0, 0], [2.6, 0], [2.6, 6.4], [0.2, 13], [0, 13]].map(([y, z]) => new THREE.Vector2(y, z)))
  const slope = new THREE.ExtrudeGeometry(brow, { depth: right - left, bevelEnabled: false })
  slope.applyMatrix4(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0),
  ))
  batch.add('plastic', green, slope, right, front - 2.6, 17)
  batch.box('plastic', green, middle, back + 3.4, right - left, 6.8, TOP - 0.2, 15.4)
  for (const [i, x] of [left + 0.9, middle, right - 0.9].entries()) {
    batch.box('plastic', green, x, (back + front) / 2, i === 1 ? 2.6 : 1.8, front - back, TOP - 0.2, 15.4)
    batch.box('plastic', '#368a56', x + (1 - i) * 1.2, front - 1, i === 1 ? 7 : 4.4, 3.4, TOP - 0.2, 2.2)
  }
  for (const i of [0, 1]) {
    const x = xs[i]
    batch.box('metal', '#d6d7d3', x, y + 4, 9.6, 11.6, 10.6, 5.8, { r: 0.6 })
    batch.box('metal', '#b8bab6', x, y + 4, 9.6, 11.6, 3, 2, { r: 0.6 })
    for (const side of [-1, 1]) batch.box('metal', '#c4c6c2', x + side * 4.3, y + 4, 1, 11.6, 3.4, 8.6)
    batch.box('matte', '#0c0d0e', x, y + 3, 7.8, 10.6, 4.6, 6.4)
    batch.lathe('metal', '#eceeeb', x, y, 22.6, [[5, 0], [4.9, 2.6], [3.4, 3.9], [0, 4.3]], 26)
    const turn = 0.5 + (turnFrom + i) * 0.47
    for (const angle of [turn, turn + Math.PI / 2]) batch.box('matte', '#6f7775', x, y, 6.4, 0.95, 25.9, 1.2, { rz: angle })
  }
}

// Flex tail of an OLED glass, following `bend` ([y, z] points) over the edge of its PCB.
export function addFlexTail(batch, centre, bend, { outer = 27.6, inner = 20 } = {}) {
  const ribbon = (width, lift, tint, finish) => {
    const strip = new THREE.PlaneGeometry(width, 1, 1, bend.length - 1)
    bend.forEach(([y, z], row) => {
      for (const column of [0, 1]) strip.attributes.position.setXYZ(row * 2 + column, (column - 0.5) * width, -y, z + lift)
    })
    strip.computeVertexNormals()
    batch.add(finish, tint, strip, centre, 0, 0)
  }
  ribbon(outer, 0.1, '#b87a1e', 'plastic')
  ribbon(inner, 0.55, '#3b3c42', 'matte')
}

// The lit area of an OLED module: a plane to place on the glass, and what draws on it.
export function createOledPanel(width, height, { title, idle, ink, paper, accent, rule }) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const oledCtx = canvas.getContext('2d')
  const oledTexture = new THREE.CanvasTexture(canvas)
  oledTexture.colorSpace = THREE.SRGBColorSpace
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: oledTexture, transparent: true, depthWrite: false }),
  )
  screen.renderOrder = 1
  screen.userData.control = 'oled'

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
      drawOledFrame(oledCtx, lines, { ink, paper })
      oledTexture.needsUpdate = true
      return
    }
    oledCtx.fillStyle = paper
    oledCtx.fillRect(0, 0, 512, 256)
    oledCtx.textAlign = 'left'
    oledCtx.textBaseline = 'middle'
    oledCtx.fillStyle = accent
    oledCtx.font = 'bold 30px monospace'
    oledCtx.fillText(title, 20, 34)
    oledCtx.strokeStyle = rule
    oledCtx.lineWidth = 3
    oledCtx.beginPath()
    oledCtx.moveTo(18, 56)
    oledCtx.lineTo(494, 56)
    oledCtx.stroke()
    oledCtx.fillStyle = ink
    const display = lines.length ? lines.slice(-3) : idle
    display.forEach((txt, idx) => {
      drawFittedLine(txt, 20, 102 + idx * 52, 472, 26, 13)
    })
    oledTexture.needsUpdate = true
  }
  drawOled([], false)
  return { screen, drawOled }
}

export function controlGroup(group, control, x, y) {
  const holder = new THREE.Group()
  holder.userData.control = control
  // Geometry is authored in board coordinates; `inner` makes x, y the pivot.
  const inner = new THREE.Group()
  if (x !== undefined) {
    const at = point(x, y, 0)
    holder.position.copy(at)
    inner.position.copy(at).negate()
  }
  holder.add(inner)
  group.add(holder)
  return { holder, batch: createBatch(inner) }
}

export const LED_PROFILE = [[5.2, 0], [5.2, 2.6], [4.3, 2.8], [4.2, 9.6], [3.8, 11.6], [2.9, 13], [1.5, 13.8], [0, 14]]
