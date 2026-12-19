import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Z is up. Industrial/household vertical water storage tank with a clear front level window
// and an open top mounting rail that accepts pumps, sensors, and any other lab component.
export const STORAGE_TANK_RADIUS = 76
export const STORAGE_TANK_RIM_Z = 114
export const STORAGE_TANK_WATER_MIN_Z = 10
export const STORAGE_TANK_WATER_MAX_Z = 102
export const STORAGE_TANK_PUMP_SLOT = Object.freeze({ x: -16, y: 18, z: 42 })

// Radial mounting angles around the top rail for universal component attachment (8 well-spaced slots).
const UNIVERSAL_RIM_ANGLES = [
  Math.PI * 0.18,
  Math.PI * 0.82,
  -Math.PI * 0.22,
  -Math.PI * 0.78,
  Math.PI * 0.42,
  Math.PI * 0.58,
  -Math.PI * 0.02,
  Math.PI * 1.02,
]

export function storageTankWaterDistanceCm(level) {
  const fill = THREE.MathUtils.clamp(Number(level) || 0, 0, 100)
  // Top rim ultrasonic sensor reads ~4 cm when 100% full, ~40 cm when 0% empty.
  return Math.round(4 + ((100 - fill) / 100) * 36)
}

export function getStorageTankMountSpec(unitType, slotIndex = 0) {
  if (unitType === 'ultrasonic') {
    return {
      position: new THREE.Vector3(0, 62, STORAGE_TANK_RIM_Z + 12),
      quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI * 0.42, 0, Math.PI, 'ZYX')),
      scaleFactor: 1.35,
    }
  }
  if (unitType === 'ds18b20') {
    return {
      position: new THREE.Vector3(54, -6, 70),
      quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.02, 0, 'ZYX')),
      scaleFactor: 1.35,
      translateX: -28,
    }
  }
  if (unitType === 'soil01') {
    return {
      position: new THREE.Vector3(-54, -8, 70),
      quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.15, Math.PI, 'ZYX')),
      scaleFactor: 1.35,
      translateX: -18,
    }
  }
  if (unitType === 'ir_sensor') {
    return {
      position: new THREE.Vector3(44, 58, STORAGE_TANK_RIM_Z + 6),
      quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI * 0.28, 0, -Math.PI * 0.65, 'ZYX')),
      scaleFactor: 1.25,
    }
  }
  const idx = ((slotIndex % UNIVERSAL_RIM_ANGLES.length) + UNIVERSAL_RIM_ANGLES.length) % UNIVERSAL_RIM_ANGLES.length
  const angle = UNIVERSAL_RIM_ANGLES[idx]
  const radius = STORAGE_TANK_RADIUS + 12
  return {
    position: new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, STORAGE_TANK_RIM_Z + 4),
    quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, angle - Math.PI / 2, 'ZYX')),
    scaleFactor: 1.18,
  }
}

export function buildStorageTank() {
  const group = new THREE.Group()

  const add = (geometry, color, { roughness = 0.38, metalness = 0.08, opacity = 1, order = 0, side = THREE.FrontSide } = {}) => {
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      opacity,
      transparent: opacity < 1,
      depthWrite: opacity === 1,
      side,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.renderOrder = order
    group.add(mesh)
    return mesh
  }

  const combine = parts => {
    const geo = mergeGeometries(parts)
    parts.forEach(part => part.dispose())
    return geo
  }

  const cyl = (rTop, rBot, h, z, { open = false, segs = 64, thetaStart = 0, thetaLength = Math.PI * 2 } = {}) =>
    new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, open, thetaStart, thetaLength)
      .rotateX(Math.PI / 2)
      .translate(0, 0, z)

  const torus = (r, tube, z, { thetaLength = Math.PI * 2, rotZ = 0 } = {}) =>
    new THREE.TorusGeometry(r, tube, 10, 64, thetaLength).rotateZ(rotZ).translate(0, 0, z)

  const block = (w, d, h, r, x, y, z) =>
    new RoundedBoxGeometry(w, d, h, 2, r).translate(x, y, z)

  // 1) Heavy industrial base skirt & stabilization feet
  add(cyl(82, 85, 10, 5), '#1e2f42', { roughness: 0.52, metalness: 0.32 })
  add(torus(81, 2.2, 10.5), '#334e68', { roughness: 0.4, metalness: 0.4 })
  const feet = [0, 1, 2, 3].map(i => {
    const a = (i * Math.PI) / 2 + Math.PI / 4
    return block(18, 12, 8, 2, Math.cos(a) * 80, Math.sin(a) * 80, 4)
  })
  add(combine(feet), '#162333', { roughness: 0.55, metalness: 0.35 })

  // 2) Ribbed blue polyethylene storage tank shell with a front cutaway window (-Y faces viewer)
  // CylinderGeometry after rotateX(PI/2): angle 0 is -Y! So leave a ~76 deg clear window centered around -Y.
  const winHalf = 0.66
  const shellThetaStart = winHalf
  const shellThetaLen = Math.PI * 2 - winHalf * 2

  add(cyl(STORAGE_TANK_RADIUS + 2, STORAGE_TANK_RADIUS + 3, 102, 61, {
    open: true,
    thetaStart: shellThetaStart,
    thetaLength: shellThetaLen,
  }), '#1b6491', { roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide })

  // Inner tank liner wall (slightly darker blue-slate so depth reads cleanly from top)
  add(cyl(STORAGE_TANK_RADIUS - 0.5, STORAGE_TANK_RADIUS - 0.5, 101, 61, {
    open: true,
    thetaStart: shellThetaStart,
    thetaLength: shellThetaLen,
  }), '#123e5c', { roughness: 0.5, metalness: 0.05, side: THREE.BackSide })

  // Tank bottom floor
  add(cyl(STORAGE_TANK_RADIUS, STORAGE_TANK_RADIUS, 2, 10), '#154463', { roughness: 0.45 })

  // Structural horizontal reinforcement ribs wrapping around the solid shell
  const ribZ = [24, 46, 68, 90]
  const ribs = ribZ.map(z =>
    new THREE.TorusGeometry(STORAGE_TANK_RADIUS + 3.2, 2.6, 10, 56, shellThetaLen)
      .rotateZ(shellThetaStart - Math.PI / 2)
      .translate(0, 0, z),
  )
  add(combine(ribs), '#2479ad', { roughness: 0.35, metalness: 0.12 })

  // 3) Clear acrylic front level-viewing window + vertical frame + level ruler ticks
  add(cyl(STORAGE_TANK_RADIUS + 2.2, STORAGE_TANK_RADIUS + 2.2, 98, 61, {
    open: true,
    segs: 28,
    thetaStart: -winHalf,
    thetaLength: winHalf * 2,
  }), '#c9f2ff', { roughness: 0.12, metalness: 0.05, opacity: 0.22, order: 4, side: THREE.DoubleSide })

  // Window side trim pillars
  for (const sign of [-1, 1]) {
    const a = sign * winHalf - Math.PI / 2
    add(block(5, 5, 102, 1.5, Math.cos(a) * (STORAGE_TANK_RADIUS + 2), Math.sin(a) * (STORAGE_TANK_RADIUS + 2), 61),
      '#334e68', { roughness: 0.35, metalness: 0.45 })
  }

  // Front level scale ticks (0%..100%)
  const scaleTicks = []
  for (let i = 0; i <= 8; i++) {
    const major = i % 2 === 0
    const len = major ? 18 : 9
    const z = STORAGE_TANK_WATER_MIN_Z + (i / 8) * (STORAGE_TANK_WATER_MAX_Z - STORAGE_TANK_WATER_MIN_Z)
    scaleTicks.push(new THREE.BoxGeometry(len, 1.6, major ? 1.8 : 1.2).translate(-26 + len / 2, -(STORAGE_TANK_RADIUS + 3), z))
  }
  add(combine(scaleTicks), '#e2f6ff', { roughness: 0.25 })

  // 4) Top universal mounting rim collar + 8 mounting rail brackets
  add(torus(STORAGE_TANK_RADIUS + 2.5, 4.2, STORAGE_TANK_RIM_Z), '#2d4760', { roughness: 0.34, metalness: 0.48, order: 5 })
  add(torus(STORAGE_TANK_RADIUS + 6.5, 1.6, STORAGE_TANK_RIM_Z + 1.5), '#57dfbd', { roughness: 0.3, metalness: 0.35, order: 5 })
  const mountClips = UNIVERSAL_RIM_ANGLES.map(a =>
    block(12, 8, 5, 1.6, Math.cos(a) * (STORAGE_TANK_RADIUS + 7), Math.sin(a) * (STORAGE_TANK_RADIUS + 7), STORAGE_TANK_RIM_Z + 1)
      .rotateZ(0),
  )
  add(combine(mountClips), '#43627d', { roughness: 0.38, metalness: 0.5 })

  // Back top bracket specifically framing the Ultrasonic water-level mount
  add(block(36, 14, 5, 2, 0, STORAGE_TANK_RADIUS - 2, STORAGE_TANK_RIM_Z + 3), '#334e68', { roughness: 0.35, metalness: 0.5 })

  // 5) Side PVC outlet pipe + red manual drain valve wheel (+X lower side)
  const pipe = new THREE.CylinderGeometry(6, 6, 22, 18).rotateZ(Math.PI / 2).translate(STORAGE_TANK_RADIUS + 10, 0, 22)
  add(pipe, '#94a3b8', { roughness: 0.38, metalness: 0.45 })
  add(new THREE.CylinderGeometry(8.5, 8.5, 5, 18).rotateZ(Math.PI / 2).translate(STORAGE_TANK_RADIUS + 3, 0, 22),
    '#475569', { roughness: 0.4, metalness: 0.5 })
  add(new THREE.CylinderGeometry(2.5, 2.5, 10, 12).rotateX(Math.PI / 2).translate(STORAGE_TANK_RADIUS + 15, 0, 30),
    '#cbd5e1', { roughness: 0.3, metalness: 0.6 })
  add(torus(8, 2, 35).translate(STORAGE_TANK_RADIUS + 15, 0, 0), '#e11d48', { roughness: 0.35, metalness: 0.2 })

  // 6) Compact front-top level indicator plaque (Level % + Distance cm only — no temperature!)
  add(block(74, 24, 8, 3.5, 0, -(STORAGE_TANK_RADIUS - 4), STORAGE_TANK_RIM_Z + 4), '#102436', { roughness: 0.4, metalness: 0.25 })
  const display = document.createElement('canvas')
  display.width = 440
  display.height = 136
  const ctx = display.getContext('2d')
  const texture = new THREE.CanvasTexture(display)
  texture.colorSpace = THREE.SRGBColorSpace
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 20),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  )
  screen.position.set(0, -(STORAGE_TANK_RADIUS - 4), STORAGE_TANK_RIM_Z + 8.3)
  group.add(screen)

  function drawLevelBadge(fill) {
    ctx.fillStyle = '#071826'
    ctx.fillRect(0, 0, display.width, display.height)
    const pct = Math.round(fill)
    const distCm = storageTankWaterDistanceCm(fill)
    ctx.fillStyle = fill <= 15 ? '#fbbf24' : '#38bdf8'
    ctx.font = 'bold 58px monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(fill <= 0 ? 'EMPTY' : `${pct}%`, 22, 46)

    ctx.fillStyle = '#94d9ff'
    ctx.font = 'bold 34px monospace'
    ctx.textAlign = 'right'
    ctx.fillText(`${distCm} cm`, display.width - 22, 46)

    ctx.fillStyle = '#15344b'
    ctx.fillRect(22, 92, display.width - 44, 24)
    ctx.fillStyle = fill <= 15 ? '#f59e0b' : '#22d3ee'
    ctx.fillRect(22, 92, ((display.width - 44) * fill) / 100, 24)
    texture.needsUpdate = true
  }

  // 7) Live rising/falling water column inside the tank
  const maxDepth = STORAGE_TANK_WATER_MAX_Z - STORAGE_TANK_WATER_MIN_Z
  const water = add(cyl(STORAGE_TANK_RADIUS - 2.5, STORAGE_TANK_RADIUS - 2.5, maxDepth, STORAGE_TANK_WATER_MIN_Z + maxDepth / 2),
    '#0ea5e9', { roughness: 0.16, metalness: 0.05, opacity: 0.66, order: 1 })
  const meniscus = add(torus(STORAGE_TANK_RADIUS - 3.5, 1.4, STORAGE_TANK_WATER_MAX_Z),
    '#bae6fd', { roughness: 0.12, opacity: 0.68, order: 2 })
  const ripples = [
    [54, 0.35, 1.2],
    [36, 2.2, 1.0],
    [22, 4.1, 1.4],
  ].map(([r, a, sweep]) =>
    new THREE.TorusGeometry(r, 1.0, 6, 28, sweep).rotateZ(a).translate(0, 0, STORAGE_TANK_WATER_MAX_Z + 0.5),
  )
  const glints = add(combine(ripples), '#e0f2fe', { roughness: 0.1, opacity: 0.65, order: 2 })

  let lastLevel = -1
  function setSimState({ level = 70 } = {}) {
    const fill = THREE.MathUtils.clamp(Number.isFinite(level) ? level : 70, 0, 100)
    if (Math.abs(fill - lastLevel) < 0.05) return
    if (Math.round(fill) !== Math.round(lastLevel) || (fill === 0) !== (lastLevel === 0)) {
      drawLevelBadge(fill)
    }
    lastLevel = fill
    const frac = fill / 100
    water.visible = meniscus.visible = glints.visible = fill > 0.2
    water.scale.z = Math.max(0.001, frac)
    water.position.z = STORAGE_TANK_WATER_MIN_Z * (1 - frac)
    const offsetZ = maxDepth * (frac - 1)
    meniscus.position.z = offsetZ
    glints.position.z = offsetZ
  }

  setSimState({ level: 70 })

  return {
    group,
    size: new THREE.Vector3(190, 180, 128),
    setSimState,
    tick: () => false,
    dispose() {
      texture.dispose()
      group.traverse(node => {
        if (node.isMesh) {
          node.geometry?.dispose()
          if (Array.isArray(node.material)) node.material.forEach(m => m.dispose())
          else node.material?.dispose()
        }
      })
    },
  }
}
