import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const colors = ['#38bdf8', '#34d399', '#f8a960', '#bc9cfc']
const strands = ['#ef4444', '#f1f5f9', '#1e293b']
const selectedStrands = ['#fca5a5', '#ffffff', '#cbd5e1']

// Shape the cable in world space, so its slack follows the work plane as
// the camera orbits. Each span passes through its exact editing handles.
function cablePath(points) {
  const controls = [points[0]]
  const mids = []
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const span = Math.hypot(b.x - a.x, b.y - a.y)
    const lift = Math.min(58, span * 0.22)
    const mid = a.clone().lerp(b, 0.5)
    const start = a.clone().lerp(b, 0.14)
    const end = a.clone().lerp(b, 0.86)
    // Leave the sockets high and ease back down toward the plane. Interior
    // waypoints rest on the plane and do not act as additional sockets.
    if (i === 1) start.z += lift
    if (i === points.length - 1) end.z += lift
    if (points.length === 2) {
      mid.z += lift * 0.38
      // A little sideways slack makes the bend visible from above as well.
      const bow = Math.min(0.075, 36 / (span || 1))
      mid.x += (b.y - a.y) * bow
      mid.y -= (b.x - a.x) * bow
    } else {
      mid.z += lift * 0.12
    }
    controls.push(start, mid, end, b)
    mids.push(mid)
  }
  const curve = new THREE.CatmullRomCurve3(controls)
  curve.arcLengthDivisions = Math.max(200, controls.length * 8)
  return { curve, mids }
}

function offsetPoints(points, offset) {
  if (!offset) return points
  return points.map((p, i) => {
    const prev = points[i - 1] ?? p
    const next = points[i + 1] ?? p
    const dx = next.x - prev.x
    const dy = next.y - prev.y
    const scale = offset / (Math.hypot(dx, dy) || 1)
    return new THREE.Vector3(p.x + dy * scale, p.y - dx * scale, p.z)
  })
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
  const plug = new RoundedBoxGeometry(11, 14, 6, 2, 1.2)
  const contact = new THREE.BoxGeometry(1.6, 5, 0.6)

  function material(color) {
    if (!materials.has(color)) {
      materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.55 }))
    }
    return materials.get(color)
  }

  function addPlug(group, pin, tangent, selected) {
    const cap = new THREE.Mesh(plug, material(selected ? '#57dfbd' : '#f1f1e8'))
    cap.position.copy(pin)
    cap.position.z += 3
    // Align the row of three contacts across the outgoing ribbon.
    cap.rotation.z = Math.atan2(-tangent.x, tangent.y)
    for (const x of [-3, 0, 3]) {
      const window = new THREE.Mesh(contact, material('#94a3b8'))
      window.position.set(x, 0, 3)
      cap.add(window)
    }
    group.add(cap)
  }

  function remove(key) {
    const entry = rendered.get(key)
    if (!entry) return
    scene.remove(entry.group)
    for (const mesh of entry.group.children) {
      if (mesh.geometry !== plug) mesh.geometry.dispose()
    }
    rendered.delete(key)
  }

  function update(connections, selectedWire, pinPosition, preview, shortedWireIndices) {
    const active = new Set()
    const draw = (wire, key, pending) => {
      const a = pinPosition(wire.a)
      const b = pending ? wire.b : pinPosition(wire.b)
      if (!a || !b) return
      const waypoints = (pending ? wire.waypoints : wire.points) ?? []
      const anchors = [a.clone(), ...waypoints.map(p => new THREE.Vector3(p.x, -p.y, 12)), b.clone()]
      const points = []
      const spanIndex = []
      for (const p of anchors) {
        const repeated = points.length && p.distanceToSquared(points.at(-1)) < 1e-8
        if (points.length) spanIndex.push(repeated ? -1 : points.length - 1)
        if (!repeated) points.push(p)
      }
      if (points.length < 2) return
      const selected = !pending && key === selectedWire
      const shorted = !pending && shortedWireIndices?.has(key)
      const jst = wire.kind === 'jst'
      const signature = [wire.color, selected, shorted, jst, ...anchors.flatMap(p => p.toArray())].join('|')
      active.add(key)
      if (rendered.get(key)?.signature === signature) return
      remove(key)

      const group = new THREE.Group()
      const { curve: center, mids } = cablePath(points)
      const addCable = (route, color, radius) => {
        const geometry = cableGeometry(route === points ? center : cablePath(route).curve, radius, pending)
        group.add(new THREE.Mesh(geometry, material(color)))
      }
      if (pending) {
        addCable(points, jst ? '#57dfbd' : wire.color ?? colors[0], jst ? 2 : 1.5)
      } else if (jst) {
        const palette = selected ? selectedStrands : strands
        palette.forEach((color, i) => {
          addCable(offsetPoints(points, (i - 1) * 3.2), shorted ? '#ff3b5c' : color, selected ? 1.6 : 1.15)
        })
        addPlug(group, a, points[1].clone().sub(a), selected)
        addPlug(group, b, b.clone().sub(points.at(-2)), selected)
      } else {
        const color = shorted ? '#ff3b5c' : selected ? '#ffffff' : wire.color ?? colors[key % colors.length]
        addCable(points, color, selected || shorted ? 2.25 : 1.5)
      }
      scene.add(group)
      rendered.set(key, { group, signature, center, mids: spanIndex.map(i => mids[i]) })
    }

    connections.forEach((wire, index) => draw(wire, index, false))
    if (preview) draw(preview, 'preview', true)
    for (const key of rendered.keys()) {
      if (!active.has(key)) remove(key)
    }
  }

  function dispose() {
    for (const key of rendered.keys()) remove(key)
    plug.dispose()
    contact.dispose()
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
