import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Z is up. Leave the right side of the bath clear for a probe at (40, 0, 50).
export const WATER_LEVEL = 74
export const WATER_RADIUS = 81
// Submersible 3-6V water pump rests underwater in the open center-back zone.
export const TANK_PUMP_SLOT = Object.freeze({ x: -6, y: 22, z: 42 })

export function buildWaterLab() {
  const group = new THREE.Group()
  const add = (geometry, color, opacity = 1, order = 0) => {
    const material = new THREE.MeshStandardMaterial({
      color, roughness: 0.23, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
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
  const cylinder = (radius, height, z, open = false) =>
    new THREE.CylinderGeometry(radius, radius, height, 80, 1, open)
      .rotateX(Math.PI / 2).translate(0, 0, z)
  const rim = (radius, tube, z) =>
    new THREE.TorusGeometry(radius, tube, 10, 80).translate(0, 0, z)
  const block = (w, h, d, r, x, y, z) =>
    new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z)

  // Glass bath with a heavy base, rolled lip and two side grips.
  const base = add(cylinder(84, 6, 3), '#345976')
  base.material.metalness = 0.48
  add(combine([66, 70, 74].map(r => rim(r, 0.65, 6))), '#7094ab')
  add(rim(81, 3, 5), '#98cbe1')
  const glass = add(cylinder(85, 86, 49, true), '#bcecff', 0.18, 3)
  glass.material.side = THREE.DoubleSide
  add(rim(85, 3, 91), '#b4ecff', 0.76, 5)
  // Narrow specular strips follow the curved glass instead of facing the camera.
  const streaks = [[0.52, 0.06], [0.63, 0.15], [-0.94, 0.035], [-0.86, 0.09]]
    .map(([angle, arc]) => new THREE.CylinderGeometry(85.2, 85.2, 79, 8, 1, true, angle, arc)
      .rotateX(Math.PI / 2).translate(0, 0, 49))
  add(combine(streaks), '#edffff', 0.32, 4)
  const gripCollars = [-1, 1].flatMap(side => [-1, 1].map(end =>
    block(14, 4, 10, 1.8, side * 94, end * 20, 86)))
  add(combine(gripCollars), '#a6b9c9').material.metalness = 0.65
  add(combine([-1, 1].map(side => block(26, 48, 8, 4, side * 92, 0, 86))), '#284665')
  add(combine([-1, 1].map(side => block(8, 34, 2, 1, side * 98, 0, 90))), '#67dacc')
  const ticks = []
  for (let i = 0; i < 13; i++) {
    const length = i % 3 === 0 ? 18 : 8
    ticks.push(new THREE.BoxGeometry(length, 1.4, 1.6).translate(length / 2 - 9, -85, 13 + i * 6))
  }
  add(combine(ticks), '#deefff')

  const depth = WATER_LEVEL - 6
  const water = add(cylinder(WATER_RADIUS, depth, 6 + depth / 2), '#239ad7', 0.61, 1)
  water.name = 'tank-water'
  const meniscus = add(rim(WATER_RADIUS - 1, 1.3, WATER_LEVEL), '#c1faff', 0.56, 2)
  // Short glints trace the meniscus and the submerged probe.
  const ripples = [[72, 0.45, 1.15], [67, 0.8, 0.46], [74, 4.53, 0.92],
    [19, 1.2, 3.6], [25, 2.1, 1.15]].map(([r, a, sweep]) =>
    new THREE.TorusGeometry(r, 0.95, 6, 32, sweep)
      .rotateZ(a).translate(r < 30 ? 40 : 0, 0, WATER_LEVEL + 0.4))
  const glints = add(combine(ripples), '#e1faff', 0.65, 2)

  // A glass thermometer clipped across the left edge, graduated every 5 °C (removable).
  const thermometerGroup = new THREE.Group()
  const addThermo = (geometry, color, opacity = 1, order = 0) => {
    const material = new THREE.MeshStandardMaterial({
      color, roughness: 0.23, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.renderOrder = order
    thermometerGroup.add(mesh)
    return mesh
  }
  addThermo(block(23, 146, 6, 3, -48, 0, 97), '#eceddb')
  addThermo(block(5, 104, 2, 1, -51, 6, 100), '#99aaba')
  const scale = []
  for (let i = 0; i <= 20; i++) {
    scale.push(new THREE.BoxGeometry(i % 5 === 0 ? 8 : 4, 1.4, 1)
      .translate(-42, -45 + i * 5, 100.4))
  }
  addThermo(combine(scale), '#20354a')
  addThermo(new THREE.SphereGeometry(7, 16, 12).scale(1, 1, 0.54).translate(-51, -53, 101), '#e52f36')
  const mercury = addThermo(block(4, 100, 2, 1, -51, 50, 102), '#e52f36')
  mercury.position.y = -49
  group.add(thermometerGroup)

  // Clip a waterproof digital readout to the front rim, away from the probe.
  add(block(89, 32, 10, 4, 9, -71, 96), '#1b3446')
  add(block(83, 27, 3, 1.5, 9, -71, 101), '#587487').material.metalness = 0.42
  const display = document.createElement('canvas')
  display.width = 512
  display.height = 160
  const ctx = display.getContext('2d')
  const texture = new THREE.CanvasTexture(display)
  texture.colorSpace = THREE.SRGBColorSpace
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(79, 24),
    new THREE.MeshBasicMaterial({ map:texture, toneMapped:false }))
  screen.position.set(9, -71, 102.6)
  group.add(screen)
  function drawReadings(t, level) {
    ctx.fillStyle = '#041a24'
    ctx.fillRect(0, 0, display.width, display.height)
    ctx.fillStyle = t >= 50 ? '#ffa577' : t < 10 ? '#89e6ff' : '#68ffdf'
    ctx.font = 'bold 86px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(level ? t.toFixed(1) + '°C' : 'EMPTY', 256, 54, 480)
    ctx.fillStyle = '#143e53'
    ctx.fillRect(26, 110, 286, 30)
    ctx.fillStyle = level > 15 ? '#5ad9ff' : '#fdba74'
    ctx.fillRect(26, 110, 2.86 * level, 30)
    ctx.font = 'bold 54px monospace'
    ctx.fillText(level > 0 && level < 1 ? '<1%' : Math.floor(level) + '%', 409, 125, 152)
    texture.needsUpdate = true
  }

  const cubes = [[-13, 25, 29, 0.32], [4, -13, 26, -0.46], [23, 42, 18, 0.78]].map(
    ([x, y, size, angle]) => {
      const cube = add(new RoundedBoxGeometry(size, size, size, 3, 4), '#defbff', 0.88, 2)
      cube.position.set(x, y, WATER_LEVEL - 2)
      cube.rotation.set(0.2, -0.3, angle)
      return cube
    })
  const vapor = combine([-1, 0, 1].map(i => {
    const path = Array.from({length: 14}, (_, j) => {
      const t = j / 13
      return new THREE.Vector3(16 * i + 6 * Math.sin(t * 7 + i), -18 + t * 42,
        WATER_LEVEL + 4 + t * (i === 0 ? 68 : 53))
    })
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 24, 2, 7, false)
  }))
  // Fine bubbles collect near the base and on the side walls as the bath heats up.
  const bubbles = add(combine(Array.from({length: 38}, (_, i) => {
    const angle = i * 2.4
    const radius = 58 + 16 * Math.sin(i * 1.65) ** 2
    return new THREE.SphereGeometry(0.7 + i % 5 * 0.45, 10, 8)
      .translate(Math.cos(angle) * radius, Math.sin(angle) * radius, 10 + i * 17 % 61)
  })), '#e8faff', 0.5, 2)
  const steam = add(vapor, '#ffffff', 0.46, 4)
  const cold = new THREE.Color('#64dfff')
  const ambient = new THREE.Color('#167fca')
  const hot = new THREE.Color('#ec602e')
  let lastTemp, lastLevel = 100
  function setSimState({ waterTemp, showThermometer, level } = {}) {
    if (typeof showThermometer === 'boolean') {
      thermometerGroup.visible = showThermometer
    }
    const t = Number.isFinite(waterTemp) ? THREE.MathUtils.clamp(waterTemp, 0, 100) : lastTemp
    const fill = Number.isFinite(level) ? THREE.MathUtils.clamp(level, 0, 100) : lastLevel
    if (lastTemp === t && lastLevel === fill) return
    if (lastTemp !== t || Math.floor(lastLevel) !== Math.floor(fill) || (lastLevel === 0) !== (fill === 0)) {
      drawReadings(t, fill)
    }
    lastTemp = t
    lastLevel = fill
    // Anchor the water column at the glass base, moving only the surface details.
    const fraction = fill / 100
    water.visible = meniscus.visible = glints.visible = fill > 0
    water.scale.z = bubbles.scale.z = fraction
    water.position.z = bubbles.position.z = 6 * (1 - fraction)
    meniscus.position.z = glints.position.z = steam.position.z = depth * (fraction - 1)
    bubbles.visible = fill > 0 && t > 60
    bubbles.material.opacity = 0.76 * THREE.MathUtils.smoothstep(t, 60, 98)
    mercury.scale.y = (t + 4) / 100
    water.material.color.copy(cold).lerp(ambient, THREE.MathUtils.smoothstep(t, 0, 26))
      .lerp(hot, THREE.MathUtils.smoothstep(t, 30, 92))
    for (const cube of cubes) {
      cube.visible = fill > 0 && t < 10
      cube.position.z = Math.max(23, 6 + depth * fraction - 2)
      cube.scale.setScalar(1 - THREE.MathUtils.smoothstep(t, 0, 10))
    }
    steam.visible = fill > 0 && t > 50
    steam.material.opacity = 0.85 * THREE.MathUtils.smoothstep(t, 50, 95)
  }
  setSimState({ waterTemp: 26.5, showThermometer: true })
  return {
    group, setSimState, tick: () => false,
    dispose() {
      texture.dispose()
      group.traverse(child => {
        if (!child.isMesh) return
        child.geometry?.dispose()
        if (Array.isArray(child.material)) child.material.forEach(m => m?.dispose())
        else child.material?.dispose()
      })
    },
  }
}
