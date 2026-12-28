import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const colors = ['#38bdf8', '#34d399', '#f8a960', '#bc9cfc']
const strands = ['#ef4444', '#f1f5f9', '#1e293b']
const selectedStrands = ['#fca5a5', '#ffffff', '#cbd5e1']
// Red, white and black sit at VCC, signal and GND. On every JST socket VCC is on the
// positive side of the row axis, which is where the modules print it.
const strandSides = [1, 0, -1]
const ribbonGap = 2.5
const servoStrands = ['#eab308', '#ef4444', '#1e293b']
const selectedServoStrands = ['#fef08a', '#fca5a5', '#cbd5e1']

function makeSocketBasis(rowAxis, exitDir) {
  const y = exitDir.clone().normalize()
  let x = rowAxis.clone().normalize()
  if (Math.abs(x.dot(y)) > 0.96) {
    x = Math.abs(y.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)
  }
  const z = new THREE.Vector3().crossVectors(x, y).normalize()
  x = new THREE.Vector3().crossVectors(y, z).normalize()
  return { x, y, z }
}

// Where the straight part of a wire ends. Without a `lead` it bends right at the socket.
const leaveSocket = socket => socket.pos.clone().addScaledVector(socket.exitDir, socket.lead ?? 0)

// Lift the span a-b over the tall modules of a board, so the wire stays visible.
function overpass(a, b, { matrix, blocks }) {
  const inverse = matrix.clone().invert()
  const from = a.clone().applyMatrix4(inverse)
  const to = b.clone().applyMatrix4(inverse)
  const delta = to.clone().sub(from)
  let enter = Infinity
  let leave = -Infinity
  let height = -Infinity
  for (const block of blocks) {
    let near = 0
    let far = 1
    for (const [axis, min, max] of [['x', block.minX, block.maxX], ['y', block.minY, block.maxY]]) {
      if (Math.abs(delta[axis]) < 1e-6) {
        if (from[axis] < min || from[axis] > max) far = -1
        continue
      }
      const t1 = (min - from[axis]) / delta[axis]
      const t2 = (max - from[axis]) / delta[axis]
      near = Math.max(near, Math.min(t1, t2))
      far = Math.min(far, Math.max(t1, t2))
    }
    if (near >= far) continue
    const lowest = Math.min(from.z + delta.z * near, from.z + delta.z * far)
    if (lowest > block.height) continue
    enter = Math.min(enter, near)
    leave = Math.max(leave, far)
    height = Math.max(height, block.height)
  }
  if (enter > leave) return []
  const margin = 4 / Math.max(Math.hypot(delta.x, delta.y), 1)
  return [Math.max(enter - margin, 0), Math.min(leave + margin, 1)].map(t => {
    const lifted = from.clone().addScaledVector(delta, t)
    lifted.z = height
    return lifted.applyMatrix4(matrix)
  })
}

// Returns the anchors between both ends, plus the midpoint of every original span.
function routeAround(anchors, obstacles) {
  const via = []
  const mids = []
  for (let i = 0; i < anchors.length - 1; i++) {
    const lifted = obstacles.flatMap(obstacle => overpass(anchors[i], anchors[i + 1], obstacle))
    const [start, end] = lifted.length ? [lifted[0], lifted.at(-1)] : [anchors[i], anchors[i + 1]]
    mids.push(start.clone().lerp(end, 0.5))
    via.push(...lifted)
    if (i < anchors.length - 2) via.push(anchors[i + 1])
  }
  return { via, mids }
}

function cablePath(anchors) {
  const curve = new THREE.CurvePath()

  const addLine = (a, b) => {
    if (a.distanceToSquared(b) > 1e-8) {
      curve.add(new THREE.LineCurve3(a.clone(), b.clone()))
    }
  }

  let current = anchors[0].clone()
  for (let i = 1; i < anchors.length - 1; i++) {
    const previous = anchors[i - 1]
    const corner = anchors[i]
    const next = anchors[i + 1]
    const incoming = corner.clone().sub(previous)
    const outgoing = next.clone().sub(corner)
    const incomingLength = incoming.length()
    const outgoingLength = outgoing.length()
    if (incomingLength < 1e-4 || outgoingLength < 1e-4) continue

    incoming.normalize()
    outgoing.normalize()
    const alignment = incoming.dot(outgoing)
    if (alignment > 0.995) continue
    if (alignment < -0.95) {
      addLine(current, corner)
      current = corner.clone()
      continue
    }

    // Climbs over a module bend more gently than turns on the work plane.
    const bend = Math.max(Math.abs(incoming.z), Math.abs(outgoing.z)) > 0.5 ? 40 : 10
    const radius = Math.min(bend, incomingLength * 0.3, outgoingLength * 0.3)
    const entry = corner.clone().addScaledVector(incoming, -radius)
    const exit = corner.clone().addScaledVector(outgoing, radius)
    addLine(current, entry)
    curve.add(new THREE.CubicBezierCurve3(
      entry,
      entry.clone().addScaledVector(incoming, radius * 0.55),
      exit.clone().addScaledVector(outgoing, -radius * 0.55),
      exit,
    ))
    current = exit
  }
  if (anchors.length > 1) {
    addLine(current, anchors[anchors.length - 1])
  }
  return curve
}

// Points between both ends of a flat cable, each with the ribbon's turn in radians.
// Sockets that face opposite ways get half a twist on the longest span, so the strands
// pass over each other instead of swapping pins.
function ribbonSteps(centers, startTurn, endTurn) {
  const steps = centers.map(point => ({ point, turn: startTurn }))
  if (startTurn !== endTurn) {
    const spans = centers.slice(1).map((point, i) => point.distanceTo(centers[i]))
    const longest = spans.indexOf(Math.max(...spans))
    const reach = Math.min(0.3, 16 / Math.max(spans[longest], 1))
    const twist = [-1, -1 / 3, 1 / 3, 1].map((along, i) => ({
      point: centers[longest].clone().lerp(centers[longest + 1], 0.5 + along * reach),
      turn: THREE.MathUtils.lerp(startTurn, endTurn, i / 3),
    }))
    steps.forEach((step, i) => { if (i > longest) step.turn = endTurn })
    steps.splice(longest + 1, 0, ...twist)
  }
  return steps.slice(1, -1)
}

function cableGeometry(path, radius, preview) {
  const length = path.getLength()
  const segments = THREE.MathUtils.clamp(Math.ceil(length / (preview ? 1 : 4)), 32, 1024)
  const geometry = new THREE.TubeGeometry(path, segments, radius, 8, false)
  if (preview) {
    // Keep the dashed routing guide in a single draw call.
    const indices = geometry.index.array
    const visible = []
    const stride = indices.length / segments
    for (let i = 0; i < segments; i++) {
      if ((i * length / segments) % 12 < 7) {
        visible.push(...indices.subarray(i * stride, (i + 1) * stride))
      }
    }
    geometry.setIndex(visible)
  }
  return geometry
}

export function createLabWires(scene) {
  const rendered = new Map()
  const materials = new Map()
  const unitPlug = new RoundedBoxGeometry(1, 1, 1, 2, 0.14)
  const unitContact = new THREE.BoxGeometry(1, 1, 1)
  const unitBoot = new RoundedBoxGeometry(1, 1, 1, 2, 0.18)

  function material(color) {
    if (!materials.has(color)) {
      materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.06 }))
    }
    return materials.get(color)
  }

  function addJstPlug(group, socket, selected) {
    const { x, y, z } = makeSocketBasis(socket.rowAxis, socket.exitDir)
    const pinPitch = Math.max(2.6, socket.pinPitch || 4.8)
    // Sockets with a `plug` say how large it is and how deep it sits.
    const { plug } = socket
    const plugRow = plug ? plug.row : socket.sideEntry ? Math.max(10, pinPitch * 3.5) : Math.max(11.5, pinPitch * 3.35)
    const plugLen = plug ? plug.length : socket.sideEntry ? Math.max(8.5, pinPitch * 2.8) : Math.max(6.2, pinPitch * 1.65)
    const plugThick = plug ? plug.thick : socket.sideEntry ? Math.max(6.5, pinPitch * 2.0) : Math.max(8.5, pinPitch * 2.55)
    const seatOffset = plug ? plug.seat : plugLen * 0.2
    const contactSide = Math.sign(plug?.contactSide ?? 1)

    const capGroup = new THREE.Group()
    capGroup.position.copy(socket.pos).addScaledVector(y, seatOffset).addScaledVector(z, plug?.shift ?? 0)
    capGroup.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))

    const body = new THREE.Mesh(unitPlug, material(selected ? '#57dfbd' : '#f1f1e8'))
    body.scale.set(plugRow, plugLen, plugThick)
    body.userData.shared = true
    capGroup.add(body)

    const contactW = Math.max(1.2, pinPitch * 0.34)
    const contactL = plugLen * 0.42
    for (const i of [-1, 0, 1]) {
      const win = new THREE.Mesh(unitContact, material('#94a3b8'))
      win.scale.set(contactW, contactL, 0.6)
      win.position.set(i * pinPitch, plugLen * 0.08, contactSide * (plugThick * 0.5 + 0.1))
      win.userData.shared = true
      capGroup.add(win)
    }

    group.add(capGroup)
    return {
      exitOffset: seatOffset + plugLen * 0.42,
      rowAxis: x,
      exitDir: y,
      pinPitch,
    }
  }

  function addServoPlug(group, socket, selected) {
    const { x, y, z } = makeSocketBasis(socket.rowAxis, socket.exitDir)
    const pinPitch = Math.max(2.6, socket.pinPitch || 4.2)
    // On NKP_ONE SERVO 1-4 headers, socket.pos sits on the Yellow (SIG) pin (x=228),
    // Red (5V) is +1*pinPitch (x=235.2), and Black (GND) is +2*pinPitch (x=242.4).
    const centerPos = socket.isServoHeader
      ? socket.pos.clone().addScaledVector(x, pinPitch)
      : socket.pos.clone()

    const { plug } = socket
    const plugRow = plug ? plug.row : socket.isServoHeader ? pinPitch * 2.95 : pinPitch * 3.1
    // Board headers scale with the board, so the plug has to cover the same pins.
    const size = Math.max(socket.scale ?? 1, 1)
    const plugLen = plug ? plug.length : socket.isServoHeader ? 9.5 * size : 5.2
    const plugThick = plug ? plug.thick : socket.isServoHeader ? 5.8 * size : 4.6
    const seatOffset = plug ? plug.seat : socket.isServoHeader ? plugLen * 0.25 : plugLen * 0.2

    const capGroup = new THREE.Group()
    capGroup.position.copy(centerPos).addScaledVector(y, seatOffset)
    capGroup.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))

    const body = new THREE.Mesh(unitPlug, material(selected ? '#57dfbd' : '#1b222c'))
    body.scale.set(plugRow, plugLen, plugThick)
    body.userData.shared = true
    capGroup.add(body)

    const contactW = Math.max(1.4, pinPitch * 0.28)
    const contactL = plugLen * 0.42
    for (const i of [-1, 0, 1]) {
      const win = new THREE.Mesh(unitContact, material('#cbd5e1'))
      win.scale.set(contactW, contactL, 0.5)
      win.position.set(i * pinPitch, plugLen * 0.06, plugThick * 0.5 + 0.12)
      win.userData.shared = true
      capGroup.add(win)
    }

    group.add(capGroup)
    const exitCenter = centerPos.clone().addScaledVector(y, seatOffset + plugLen * 0.45)
    return {
      exitCenter,
      exitOffset: seatOffset + plugLen * 0.45,
      rowAxis: x,
      exitDir: y,
      pinPitch,
    }
  }

  // White JST XH: a box with two ribs on one face and a wire window per pin.
  function addXhHousing(group, socket, { x, y, z }, selected) {
    const { plug, scale } = socket
    const half = 3.6 * scale
    const housing = new THREE.Group()
    housing.position.copy(socket.pos).addScaledVector(x, half).addScaledVector(y, plug.seat)
    housing.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    const part = (geometry, color, size, position) => {
      const mesh = new THREE.Mesh(geometry, material(color))
      mesh.scale.set(...size.map(v => v * scale))
      mesh.position.set(...position.map(v => v * scale))
      mesh.userData.shared = true
      housing.add(mesh)
    }
    const white = selected ? '#57dfbd' : '#f4f1e6'
    part(unitPlug, white, [17, plug.length / scale, 8.6], [0, 0, 0])
    for (const side of [-1, 1]) {
      part(unitContact, white, [1.6, plug.length / scale * 0.8, 1.4], [side * 5.4, -1, 4.8])
      part(unitContact, '#8a877c', [3, 0.6, 3], [side * 3.6, plug.length / scale * 0.5, 0])
    }
    group.add(housing)
  }

  function addJumperBoot(group, socket, selected) {
    // Screw terminals clamp the wire itself.
    if (socket.bareWire) return { exitOffset: 0, exitDir: socket.exitDir }
    const { x, y, z } = makeSocketBasis(socket.rowAxis, socket.exitDir)
    if (socket.xh) {
      const { plug, scale } = socket
      // Both wires use this; only one of them draws the shared 2-pin housing.
      if (socket.xh === 'body') addXhHousing(group, socket, { x, y, z }, selected)
      return { exitOffset: plug.seat + plug.length * 0.5, exitDir: y }
    }
    const { plug } = socket
    const bootLen = plug ? plug.length : 7.2
    const bootW = plug ? 5.4 * socket.scale : 3.2
    const seatOffset = plug ? plug.seat : bootLen * 0.32

    const boot = new THREE.Mesh(unitBoot, material(selected ? '#57dfbd' : '#1e293b'))
    boot.scale.set(bootW, bootLen, bootW)
    boot.position.copy(socket.pos).addScaledVector(y, seatOffset)
    boot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    boot.userData.shared = true
    group.add(boot)
    return { exitOffset: seatOffset + bootLen * 0.44, exitDir: y }
  }

  function remove(key) {
    const entry = rendered.get(key)
    if (!entry) return
    scene.remove(entry.group)
    entry.group.traverse(node => {
      if (node.isMesh && !node.userData.shared) node.geometry.dispose()
    })
    rendered.delete(key)
  }

  function update(connections, selectedWire, pinSocket, preview, shortedWireIndices, obstacles = []) {
    const active = new Set()
    const draw = (wire, key, pending) => {
      const sockA = pinSocket(wire.a)
      const sockB = pending ? {
        pos: wire.b.clone(),
        exitDir: new THREE.Vector3(0, 0, 1),
        rowAxis: new THREE.Vector3(1, 0, 0),
        sideEntry: false,
        pinPitch: 3.2,
        scale: 1,
      } : pinSocket(wire.b)
      if (!sockA || !sockB) return

      const waypoints = (pending ? wire.waypoints : wire.points) ?? []
      const waypointVecs = waypoints.map(p => new THREE.Vector3(p.x, -p.y, 12))
      const leaveA = leaveSocket(sockA)
      const leaveB = leaveSocket(sockB)
      const cleanWaypoints = []
      const spanIndex = []
      for (let wi = 0; wi <= waypointVecs.length; wi++) {
        const pt = wi < waypointVecs.length ? waypointVecs[wi] : leaveB
        const prev = cleanWaypoints.at(-1) ?? leaveA
        const repeated = pt.distanceToSquared(prev) < 1e-4
        spanIndex.push(repeated ? -1 : cleanWaypoints.length)
        if (!repeated && wi < waypointVecs.length) cleanWaypoints.push(pt)
      }
      const anchors = [leaveA, ...cleanWaypoints, leaveB]
      if (anchors.length < 2) return
      const { via, mids } = routeAround(anchors, obstacles)

      const selected = !pending && key === selectedWire
      const shorted = !pending && shortedWireIndices?.has(key)
      const jst = wire.kind === 'jst'
      const servo = wire.kind === 'servo'
      const sigParts = [
        wire.color, selected, shorted, jst, servo,
        ...sockA.pos.toArray(), ...sockA.exitDir.toArray(), ...sockA.rowAxis.toArray(), sockA.pinPitch, sockA.isServoHeader, sockA.lead,
        ...sockB.pos.toArray(), ...sockB.exitDir.toArray(), ...sockB.rowAxis.toArray(), sockB.pinPitch, sockB.isServoHeader, sockB.lead,
        ...waypointVecs.flatMap(p => p.toArray()),
        ...via.flatMap(p => p.toArray()),
      ].map(v => typeof v === 'number' ? Math.round(v * 100) / 100 : v)
      const signature = sigParts.join('|')
      active.add(key)
      if (rendered.get(key)?.signature === signature) return
      remove(key)

      const group = new THREE.Group()
      let centerCurve = null
      // The end of the straight part, seen from where a wire leaves its plug
      const leadFrom = (start, socket, plug) =>
        socket.lead ? [start.clone().addScaledVector(plug.exitDir, socket.lead - plug.exitOffset)] : []

      if (pending) {
        centerCurve = cablePath([sockA.pos, ...(sockA.lead ? [leaveA] : []), ...via, leaveB])
        const geo = cableGeometry(centerCurve, (jst || servo) ? 2 : 1.5, true)
        const pendingCol = servo ? '#facc15' : jst ? '#57dfbd' : (wire.color ?? colors[0])
        group.add(new THREE.Mesh(geo, material(pendingCol)))
      } else if (servo) {
        const plugA = addServoPlug(group, sockA, selected)
        const plugB = addServoPlug(group, sockB, selected)
        const startCenter = plugA.exitCenter
        const endCenter = plugB.exitCenter
        const straightA = leadFrom(startCenter, sockA, plugA)
        const straightB = leadFrom(endCenter, sockB, plugB)
        centerCurve = cablePath([startCenter, ...straightA, ...via, ...straightB, endCenter])

        const chord = endCenter.clone().sub(startCenter)
        const ribbonPerp = new THREE.Vector3(-chord.y, chord.x, 0)
        if (ribbonPerp.lengthSq() < 1e-4) ribbonPerp.set(0, 1, 0)
        else ribbonPerp.normalize()
        const midSign = plugA.rowAxis.dot(ribbonPerp) >= 0 ? 1 : -1

        // Keep exact Yellow (SIG) -> Red (5V) -> Black (GND) polarity on both ends!
        const palette = selected ? selectedServoStrands : servoStrands
        const wireRadius = selected ? 1.55 : 1.15
        palette.forEach((color, idx) => {
          const offsetIdx = idx - 1
          const strandStart = startCenter.clone().addScaledVector(plugA.rowAxis, offsetIdx * plugA.pinPitch)
          const strandEnd = endCenter.clone().addScaledVector(plugB.rowAxis, offsetIdx * plugB.pinPitch)
          const strandWaypoints = via.map(wp => wp.clone().addScaledVector(ribbonPerp, offsetIdx * midSign * 2.6))
          const strandAnchors = [
            strandStart, ...leadFrom(strandStart, sockA, plugA), ...strandWaypoints,
            ...leadFrom(strandEnd, sockB, plugB), strandEnd,
          ]
          const strandPath = cablePath(strandAnchors)
          const geo = cableGeometry(strandPath, wireRadius, false)
          group.add(new THREE.Mesh(geo, material(shorted ? '#ff3b5c' : color)))
        })
      } else if (jst) {
        const plugA = addJstPlug(group, sockA, selected)
        const plugB = addJstPlug(group, sockB, selected)
        const startCenter = sockA.pos.clone().addScaledVector(plugA.exitDir, plugA.exitOffset)
        const endCenter = sockB.pos.clone().addScaledVector(plugB.exitDir, plugB.exitOffset)
        const straightA = leadFrom(startCenter, sockA, plugA)
        const straightB = leadFrom(endCenter, sockB, plugB)
        centerCurve = cablePath([startCenter, ...straightA, ...via, ...straightB, endCenter])

        // Every strand enters its own pin hole at both ends.
        const chord = endCenter.clone().sub(startCenter)
        const ribbonPerp = new THREE.Vector3(-chord.y, chord.x, 0)
        if (ribbonPerp.lengthSq() < 1e-4) ribbonPerp.set(0, 1, 0)
        else ribbonPerp.normalize()
        const turnOf = plug => plug.rowAxis.dot(ribbonPerp) >= 0 ? 0 : Math.PI
        const steps = ribbonSteps([straightA[0] ?? startCenter, ...via, straightB[0] ?? endCenter], turnOf(plugA), turnOf(plugB))

        const palette = selected ? selectedStrands : strands
        const wireRadius = selected ? 1.55 : 1.1
        palette.forEach((color, idx) => {
          const side = strandSides[idx]
          const strandStart = startCenter.clone().addScaledVector(plugA.rowAxis, side * plugA.pinPitch)
          const strandEnd = endCenter.clone().addScaledVector(plugB.rowAxis, side * plugB.pinPitch)
          const strandWaypoints = steps.map(({ point, turn }) => {
            const strand = point.clone().addScaledVector(ribbonPerp, side * ribbonGap * Math.cos(turn))
            strand.z += side * ribbonGap * Math.sin(turn)
            return strand
          })
          const strandAnchors = [
            strandStart, ...leadFrom(strandStart, sockA, plugA), ...strandWaypoints,
            ...leadFrom(strandEnd, sockB, plugB), strandEnd,
          ]
          const strandPath = cablePath(strandAnchors)
          const geo = cableGeometry(strandPath, wireRadius, false)
          group.add(new THREE.Mesh(geo, material(shorted ? '#ff3b5c' : color)))
        })
      } else {
        const bootA = addJumperBoot(group, sockA, selected)
        const bootB = addJumperBoot(group, sockB, selected)
        const startPos = sockA.pos.clone().addScaledVector(bootA.exitDir, bootA.exitOffset)
        const endPos = sockB.pos.clone().addScaledVector(bootB.exitDir, bootB.exitOffset)
        centerCurve = cablePath([
          startPos, ...leadFrom(startPos, sockA, bootA), ...via, ...leadFrom(endPos, sockB, bootB), endPos,
        ])
        const color = shorted ? '#ff3b5c' : selected ? '#ffffff' : wire.color ?? colors[key % colors.length]
        const geo = cableGeometry(centerCurve, selected || shorted ? 2.2 : 1.5, false)
        group.add(new THREE.Mesh(geo, material(color)))
      }

      scene.add(group)
      rendered.set(key, { group, signature, center: centerCurve, mids: spanIndex.map(i => mids[i]) })
    }

    connections.forEach((wire, index) => draw(wire, index, false))
    if (preview) draw(preview, 'preview', true)
    for (const key of rendered.keys()) {
      if (!active.has(key)) remove(key)
    }
  }

  function dispose() {
    for (const key of rendered.keys()) remove(key)
    unitPlug.dispose()
    unitContact.dispose()
    unitBoot.dispose()
    for (const mat of materials.values()) mat.dispose()
    materials.clear()
  }

  function path(index) {
    const entry = rendered.get(index)
    if (!entry) return []
    entry.samples ??= entry.center.getSpacedPoints(
      THREE.MathUtils.clamp(Math.ceil(entry.center.getLength() / 6), 32, 1024)
    )
    return entry.samples
  }

  function mid(index, segmentIndex) {
    return rendered.get(index)?.mids[segmentIndex]?.clone() ?? null
  }

  return { update, dispose, path, mid }
}
