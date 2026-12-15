import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Local units: base at z=0, rim diameter 200, soil at z=100.
export const SOIL_TARGET = Object.freeze({ x: 50, y: -18, z: 100 })
// Pump rim mount sits on the back rim (+Y), clear of Soil01 (+50,-18) and the plant (-30,+15).
export const POT_PUMP_SLOT = Object.freeze({ x: 24, y: 92, z: 126 })

const V = THREE.Vector3
const color = value => new THREE.Color(value)
function mesh(group, geometry, options) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85, ...options })
  group.add(new THREE.Mesh(geometry, material))
  return material
}

function clay(group) {
  // Revolve the full profile, including the curved lip and inner surface.
  const profile = [
    [0, 0], [67, 0], [70, 1], [72, 4], [89, 83], [90, 85],
    [97, 85], [99, 86], [100, 89], [100, 106], [99, 109],
    [97, 110], [88, 110], [86, 109], [85, 107], [85, 98],
    [64, 10], [0, 10],
  ]
  const pot = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 96)
  pot.rotateX(Math.PI / 2)
  const colors = []
  const shades = [0.35,0.48,0.55,0.76,0.51,0.32,0.43,0.68,0.94,1,1.12,1.25,1.2,0.82,0.56,0.27,0.24,0.15]
  for (let i = 0; i < pot.attributes.position.count; i++) {
    const tone = shades[i % profile.length]
    colors.push(tone, tone, tone)
  }
  pot.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  mesh(group, pot, { color:'#bb5932', vertexColors:true })
  // Fine wheel-thrown ridges follow the taper without widening the lip.
  const bands = [9, 12, 71, 74, 77].map(z =>
    new THREE.TorusGeometry(72 + (z - 4) * 17 / 79, 0.7, 6, 96).translate(0, 0, z))
  mesh(group, mergeGeometries(bands), { color:'#a84929' })
  bands.forEach(g => g.dispose())
  for (const height of [91, 95]) {
    const ridge = new THREE.TorusGeometry(99.85, 0.65, 6, 96)
    mesh(group, ridge.translate(0, 0, height), { color:'#eca369' })
  }
}

function topsoil(group) {
  // Deterministic grain and perlite pattern, stable across saves.
  let seed = 408
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296)
  const bed = new THREE.CylinderGeometry(85.2, 64.5, 90, 96, 1, false)
  bed.rotateX(Math.PI / 2).translate(0, 0, 55)
  const grains = [bed.toNonIndexed()]
  bed.dispose()
  const stones = []
  for (let i = 0; i < 740; i++) {
    const r = 83 * Math.sqrt(rand())
    const theta = rand() * Math.PI * 2
    const radius = 0.7 + rand() ** 2 * 2.4
    const piece = new THREE.IcosahedronGeometry(radius)
    piece.scale(1, 0.45 + rand() * 0.55, 0.6).rotateZ(theta * 3)
    piece.translate(r * Math.cos(theta), r * Math.sin(theta), SOIL_TARGET.z - 0.1)
    if (i % 16 === 0) stones.push(piece)
    else grains.push(piece)
  }
  const earth = mergeGeometries(grains)
  const tints = []
  for (const grain of grains) {
    const value = grain === grains[0] ? 0.76 : 0.3 + rand() * 1.07
    const pos = grain.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j), y = pos.getY(j)
      const edge = THREE.MathUtils.smoothstep(Math.hypot(x, y), 67, 85)
      const shade = Math.exp(-((x + 30) ** 2 + (y - 15) ** 2) / 980)
      const tone = value * (1 - 0.34 * edge) * (1 - 0.55 * shade)
      tints.push(tone, tone, tone)
    }
    grain.dispose()
  }
  earth.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3))
  const soil = mesh(group, earth, { vertexColors:true, flatShading:true })
  mesh(group, mergeGeometries(stones), { color:'#d2b896', flatShading:true })
  stones.forEach(g => g.dispose())
  // Small glints on saturated soil, away from the probe landing area.
  const beads = []
  for (let i = 0; i < 26; i++) {
    const angle = rand() * Math.PI * 2
    const r = 36 + 40 * rand()
    const x = r * Math.cos(angle), y = r * Math.sin(angle)
    if (Math.hypot(x - SOIL_TARGET.x, y - SOIL_TARGET.y) < 24) continue
    const bead = new THREE.SphereGeometry(1.5 + rand() * 2.5, 10, 6)
    beads.push(bead.scale(1, .78, .42).rotateZ(angle).translate(x, y, SOIL_TARGET.z + .35))
  }
  const sheen = mesh(group, mergeGeometries(beads), {
    color:'#b7e1ee', roughness:.08, transparent:true, depthWrite:false,
  })
  beads.forEach(g => g.dispose())
  const dry = color('#aa7145')
  const wet = color('#301910')
  return ({moisture} = {}) => {
    if (!Number.isFinite(moisture)) return
    const t = THREE.MathUtils.clamp(moisture / 100, 0, 1)
    soil.color.lerpColors(dry, wet, 1 - (1 - t) ** 2)
    soil.roughness = 1 - 0.66 * t
    sheen.opacity = .68 * THREE.MathUtils.smoothstep(t, .73, 1)
    sheen.visible = sheen.opacity > 0
  }
}

function plant(group) {
  const stems = []
  const leaves = []
  const veins = []
  const dryLeaves = [], dryVeins = []
  // Dry leaves bend from the petiole. Apply the same curve to the vein mesh
  // and the blade so that their contact remains intact at any moisture level.
  const trunk = new THREE.CatmullRomCurve3([
    new V(-30, 15, 98), new V(-31, 13, 125), new V(-21, 11, 158), new V(-27, 13, 185),
  ])
  stems.push(new THREE.TubeGeometry(trunk, 20, 2.4, 7))
  const palette = ['#227240','#499934','#238345','#63a136','#87b640']
  // Curved midrib and folded sides with a raised central vein.
  for (let i = 0; i < 12; i++) {
    const angle = 2.39996 * i + 1.1
    const forward = new V(Math.cos(angle), Math.sin(angle), 0)
    const across = new V(-forward.y, forward.x, 0)
    const origin = trunk.getPoint(0.13 + i * 0.077)
    const base = origin.clone().addScaledVector(forward, 10)
    base.z += 7
    stems.push(new THREE.TubeGeometry(new THREE.LineCurve3(origin, base), 1, 1.1, 5))
    const length = (i < 5 ? 57 : 68 - i * 3.65) * (forward.x > 0.65 ? 0.82 : 1)
    const width = length * 0.315
    const firstVein = veins.length
    function recordDryShape(geometry, output) {
      const pos = geometry.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j)
        const progress = THREE.MathUtils.clamp(((x - base.x) * forward.x + (y - base.y) * forward.y) / length, 0, 1)
        const bend = Math.min(length * .51, base.z - 112) * progress ** 1.7
        output.push(x, y, z - bend)
      }
    }
    function point(t, side) {
      const edge = Math.sin(t * Math.PI) ** 0.78
      const v = base.clone().addScaledVector(forward, length * t)
      v.addScaledVector(across, width * side * edge)
      v.z += length * (0.32 * edge + (i * 0.062 - 0.14) * t) - width * 0.27 * side ** 2 * edge
      return v
    }
    const positions = [], colors = [], indices = []
    const green = color(palette[Math.floor(i / 3) + i % 2])
    for (let j = 0; j <= 16; j++) {
      for (let k = 0; k <= 6; k++) {
        const side = k / 3 - 1
        positions.push(...point(j / 16, side).toArray())
        colors.push(...green.clone().multiplyScalar(0.68 + j / 40 + side * 0.19).toArray())
        const a = j * 7 + k
        if (j && k) indices.push(a-8,a-1,a, a-8,a,a-7)
      }
    }
    const leaf = new THREE.BufferGeometry()
    leaf.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    leaf.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    leaf.setIndex(indices)
    leaf.computeVertexNormals()
    leaves.push(leaf)
    const rib = Array.from({length:16}, (_, j) => point(j/16, 0))
    veins.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 16, 0.52, 4))
    for (const side of [-1,1]) for (const t of [0.19,0.38,0.57]) {
      const curve = [point(t,0),point(t+0.08,side*0.43),point(t+0.18,side*0.86)]
      veins.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve), 5, 0.24, 3))
    }
    recordDryShape(leaf, dryLeaves)
    for (let v = firstVein; v < veins.length; v++) recordDryShape(veins[v], dryVeins)
  }
  mesh(group, mergeGeometries(stems), {color:'#588032'})
  function foliage(parts, dryShape, options) {
    const geometry = mergeGeometries(parts)
    geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(dryShape, 3)]
    const object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({roughness:.78, ...options}))
    group.add(object)
    return object
  }
  const blades = foliage(leaves, dryLeaves, {vertexColors:true, side:THREE.DoubleSide})
  const ribs = foliage(veins, dryVeins, {color:'#acd267'})
  for (const geo of [...stems, ...leaves, ...veins]) geo.dispose()
  const healthy = color('#ffffff')
  const wilting = color('#ffd297')
  return moisture => {
    const wilt = 1 - THREE.MathUtils.smoothstep(moisture, 0, 45)
    blades.morphTargetInfluences[0] = ribs.morphTargetInfluences[0] = wilt
    blades.material.color.lerpColors(healthy, wilting, wilt)
  }
}

function pumpRimClip(group) {
  const clip = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({ color: '#243746', roughness: 0.42, metalness: 0.35 })
  const accent = new THREE.MeshStandardMaterial({ color: '#57dfbd', roughness: 0.35, metalness: 0.2 })
  // U-shaped saddle clamp hugging the clay pot rim under the docked pump
  const outerWall = new THREE.Mesh(new THREE.BoxGeometry(36, 5, 22), mat)
  outerWall.position.set(16, 102, 102)
  const innerWall = new THREE.Mesh(new THREE.BoxGeometry(36, 5, 18), mat)
  innerWall.position.set(16, 83, 104)
  const topBridge = new THREE.Mesh(new THREE.BoxGeometry(40, 24, 5), mat)
  topBridge.position.set(16, 92.5, 113)
  const collar = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 6), accent)
  collar.position.set(16, 92.5, 117)
  clip.add(outerWall, innerWall, topBridge, collar)
  clip.visible = false
  group.add(clip)
  return {
    setDocked(docked) { clip.visible = Boolean(docked) },
    dispose() {
      for (const child of clip.children) child.geometry.dispose()
      mat.dispose()
      accent.dispose()
    },
  }
}

export function buildSoilPot() {
  const group = new THREE.Group()
  clay(group)
  const updateSoil = topsoil(group)
  const updatePlant = plant(group)
  const rimClip = pumpRimClip(group)
  function setSimState(state) {
    if (state && Object.hasOwn(state, 'pumpDocked')) {
      rimClip.setDocked(state.pumpDocked)
    }
    if (!Number.isFinite(state?.moisture)) return
    updateSoil(state)
    updatePlant(state.moisture)
  }
  setSimState({moisture:30})
  return {
    group,
    setSimState,
    tick: () => false,
    pinPoint: () => new V(SOIL_TARGET.x, SOIL_TARGET.y, SOIL_TARGET.z),
    dispose() {
      rimClip.dispose()
      for (const child of group.children) {
        child.geometry?.dispose()
        child.material?.dispose()
      }
    },
  }
}
