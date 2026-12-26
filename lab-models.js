import { SCENARIOS, buildScenario } from './scenarios.js'
import { buildWaterLab } from './water-lab.js'
import { buildStorageTank } from './storage-tank.js'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { buildSoilPot } from './soil-pot.js'
import { buildBoardById } from './nkp-three.js'
import { getBoardSockets } from './nkp-board.js'
import {
  addBox, addCyl, addPinAnchor, addPlane, makeCanvasTexture, stdMat, disposeScene,
  buildPartGroup, centerPartGroup, isPrinceBotPart, renderSceneSnapshot,
} from './parts-three.js'

function marking(group, text, width, height, y, z, color = '#eef2f5', x = 0) {
  const map = makeCanvasTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = color
    ctx.font = 'bold 50px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, w / 2, h / 2)
  })
  addPlane(group, width, height, x, y, z, new THREE.MeshBasicMaterial({ map, transparent: true }))
}

// Ordinary components previously made from CSS faces. Pin anchors sit on the
// exposed lead tips and follow the geometry through centering and rotation.
function buildBasicPart(type) {
  const root = new THREE.Group()
  const steel = stdMat('#c5ccd3', 0.27, 0.64)
  const black = stdMat('#222a32')
  const white = stdMat('#e7edf2')
  const pin = (name, x, y, z = 0, exitDir = [0, 0, 1]) =>
    addPinAnchor(root, name, x, y, z, { exitDir, rowAxis: [1, 0, 0], sideEntry: true, pinPitch: 0 })
  function lead(name, x, start, end, width = 3) {
    addBox(root, width, Math.abs(end - start), width, x, (start + end) / 2, 0, steel)
    pin(name, x, end, 0, [0, end >= start ? 1 : -1, 0])
  }

  if (type === 'led') {
    lead('A', -9, -8, -52, 4)
    lead('K', 9, -8, -47, 4)
    const lens = stdMat('#c52655', 0.16, 0.05)
    // The original lens has a flared base and four tapered, faceted bands.
    const radii = [17, 17, 16, 13, 8]
    for (let i = 0; i < 4; i++) {
      addCyl(root, radii[i+1], radii[i], 6, 0, -7 + 6*i, 0, lens, 'y', 12)
    }
    addCyl(root, 7, 8, 2, 0, 15, 0, lens, 'y', 12)
    root.userData.updateSim = ({ lit }) => {
      lens.color.set(lit ? '#54efad' : '#c52655')
      lens.emissive.set(lit ? '#34d399' : '#000000')
    }
  } else if (type === 'resistor') {
    addCyl(root, 2, 2, 124, 0, 0, 0, steel, 'x')
    pin('1', -62, 0, 0, [-1, 0, 0])
    pin('2', 62, 0, 0, [1, 0, 0])
    const ceramic = stdMat('#e1c99b')
    addCyl(root, 10, 10, 57, 0, 0, 0, ceramic, 'x', 12)
    // Red, red, brown, gold for the 220 Ω component listed in the picker.
    for (const [x, color] of [[-17, '#a12e34'], [-4, '#a12e34'], [10, '#8f543d'], [22, '#baa050']]) {
      addCyl(root, 10.15, 10.15, 4, x, 0, 0, stdMat(color), 'x', 12)
    }
  } else if (type === 'switch') {
    lead('1', -13, -14, -39, 5)
    lead('2', 13, -14, -39, 5)
    addBox(root, 47, 33, 21, 0, 0, 0, black, 2)
    addBox(root, 38, 17, 1, 0, 0, 10.6, stdMat('#080c10'))
    const slider = addBox(root, 15, 14, 14, -10, 0, 17, stdMat('#626e76'), 1)
    const rim = addBox(root, 17, 16, 1, -10, 0, 11.3, stdMat('#34d399'))
    rim.visible = false
    root.userData.updateSim = ({ closed }) => {
      slider.position.x = closed ? 10 : -10
      rim.position.x = slider.position.x
      rim.visible = closed
    }
  } else if (type === 'sensor') {
    const names = ['VCC', 'DATA', 'NC', 'GND']
    names.forEach((name, i) => lead(name, i * 10 - 15, -25, -49))
    addBox(root, 57, 57, 21, 0, 0, 0, stdMat('#dae2e6'), 2)
    const vent = stdMat('#8e9ca5')
    for (let i = -4; i <= 4; i++) {
      for (const y of [-16, 16]) addBox(root, 2, 19, 0.5, i * 6, y, 10.5, vent)
    }
    marking(root, 'DHT22', 38, 10, 0, 10.6, '#27333d')
  } else if (type === 'ic') {
    addBox(root, 91, 41, 15, 0, 0, 5, black, 2)
    const names = ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC']
    for (let i = 0; i < 7; i++) {
      lead(names[i], (i - 3) * 12, -18, -34, 4)
      lead(names[13 - i], (i - 3) * 12, 18, 34, 4)
    }
    addCyl(root, 2.5, 2.5, 0.5, -36, -12, 12.5, stdMat('#75808a'))
    marking(root, '74HC00', 55, 13, 0, 12.6)
  } else if (type === 'servo') {
    addBox(root, 66, 35, 31, 0, 0, 3, stdMat('#1f73b9'), 2)
    marking(root, 'SERVO', 25, 8, -6, 18.6, '#eef2f5', -17)
    addBox(root, 16, 9, 8, 0, 21, 17, white, 1)
    // Single-ended horn makes the difference between 0° and 180° visible.
    const rotor = new THREE.Group()
    rotor.position.set(0, 16, 23)
    rotor.rotation.z = -Math.PI / 2
    root.add(rotor)
    addBox(rotor, 48, 8, 4, 24, 0, 0, white, 2)
    addCyl(rotor, 6, 6, 8, 0, 0, 0, stdMat('#f3cb4d'))
    addCyl(rotor, 2, 2, 1, 0, 0, 4, steel)
    for (const x of [16, 23, 30, 37, 44]) addCyl(rotor, 1.4, 1.4, 0.5, x, 0, 2, black)
    // Realistic 3-wire Servo ribbon stub (Yellow SIG, Red 5V, Black GND) + black 3-pin housing
    const wireColors = ['#eab308', '#dc2626', '#1e293b']
    wireColors.forEach((col, i) => {
      const wx = (i - 1) * 4.2
      addBox(root, 2.8, 12, 2.8, wx, -21, 0, stdMat(col, 0.45, 0.04), 0.5)
    })
    addBox(root, 15.6, 8.2, 5.2, 0, -29.5, 0, black, 0.8)
    for (const i of [-1, 0, 1]) {
      addBox(root, 2.0, 3.2, 0.6, i * 4.2, -29.8, 2.7, steel, 0.1)
    }
    addPinAnchor(root, 'SERVO', 0, -33.6, 0, {
      exitDir: [0, -1, 0],
      rowAxis: [1, 0, 0],
      sideEntry: true,
      pinPitch: 4.2,
    })
    root.userData.updateSim = ({ angle = 90 }) => { rotor.rotation.z = -THREE.MathUtils.degToRad(angle) }
  } else {
    throw new Error('Unknown lab component: ' + type)
  }
  return centerPartGroup(root)
}

const glbLoader = new GLTFLoader()
const glbCache = new Map()

function loadGlbScene(url) {
  if (!glbCache.has(url)) {
    glbCache.set(url, new Promise((resolve, reject) => {
      glbLoader.load(url, gltf => resolve(gltf.scene), undefined, reject)
    }))
  }
  return glbCache.get(url)
}

function buildHomeModel() {
  const group = new THREE.Group()
  const targetFootprint = 190
  const size = new THREE.Vector3(targetFootprint, targetFootprint, 120)
  const readyCallbacks = []
  const errorCallbacks = []
  let loaded = false
  let loadError = null
  let disposed = false

  // Lightweight placeholder box while the GLB streams in
  const placeholder = new THREE.Mesh(
    new THREE.BoxGeometry(110, 110, 80),
    new THREE.MeshStandardMaterial({ color: '#3b5169', transparent: true, opacity: 0.35, wireframe: true }),
  )
  placeholder.position.set(0, 0, 40)
  group.add(placeholder)

  const houseMaterial = new THREE.MeshStandardMaterial({
    color: '#e8e1d5',
    roughness: 0.72,
    metalness: 0.05,
  })

  loadGlbScene('/models/home.glb')
    .then(template => {
      if (disposed) return
      const modelRoot = template.clone(true)
      modelRoot.traverse(node => {
        if (!node.isMesh) return
        node.geometry = node.geometry.clone()
        if (!node.geometry.attributes.normal) {
          node.geometry.computeVertexNormals()
        }
        const mat = node.material
        if (!mat || (!mat.map && !mat.vertexColors)) {
          node.material = houseMaterial
        } else {
          const cloneMaterial = source => {
            const clone = source.clone()
            for (const key of Object.keys(clone)) {
              if (clone[key]?.isTexture) clone[key] = clone[key].clone()
            }
            return clone
          }
          node.material = Array.isArray(mat) ? mat.map(cloneMaterial) : cloneMaterial(mat)
        }
        node.castShadow = true
        node.receiveShadow = true
      })

      // Stand +Y-up glTF upright on the Z=0 lab work plane
      modelRoot.rotation.x = Math.PI / 2
      modelRoot.updateMatrixWorld(true)

      const rawBox = new THREE.Box3().setFromObject(modelRoot)
      const rawSize = rawBox.getSize(new THREE.Vector3())
      const maxSpan = Math.max(rawSize.x, rawSize.y, 1e-4)
      const scaleFactor = targetFootprint / maxSpan
      modelRoot.scale.setScalar(scaleFactor)
      modelRoot.updateMatrixWorld(true)

      const scaledBox = new THREE.Box3().setFromObject(modelRoot)
      const center = scaledBox.getCenter(new THREE.Vector3())
      modelRoot.position.set(-center.x, -center.y, -scaledBox.min.z)
      modelRoot.updateMatrixWorld(true)

      const finalSize = new THREE.Box3().setFromObject(modelRoot).getSize(new THREE.Vector3())
      size.copy(finalSize)

      group.remove(placeholder)
      placeholder.geometry.dispose()
      placeholder.material.dispose()
      group.add(modelRoot)
      loaded = true
      for (const fn of readyCallbacks) fn()
      readyCallbacks.length = 0
      errorCallbacks.length = 0
    })
    .catch(err => {
      loadError = err
      console.error('Failed to load Home 3D model (/models/home.glb):', err)
      for (const fn of errorCallbacks) fn(err)
      errorCallbacks.length = 0
    })

  return {
    group,
    size,
    onReady(fn) {
      if (loaded) fn()
      else if (!loadError && !disposed) readyCallbacks.push(fn)
    },
    whenReady() {
      if (loaded) return Promise.resolve()
      if (loadError) return Promise.reject(loadError)
      if (disposed) return Promise.reject(new Error('Home model was disposed before loading completed'))
      return new Promise((resolve, reject) => {
        readyCallbacks.push(resolve)
        errorCallbacks.push(reject)
      })
    },
    pinPoint: () => new THREE.Vector3(),
    pinMeta: () => ({ exitDir: [0, 0, 1], rowAxis: [1, 0, 0], sideEntry: false, pinPitch: 0 }),
    setSimState() {},
    setServoAngle() {},
    setOledLines() {},
    setUsbConnected() {},
    setBoardCallbacks() {},
    getHardwareState: () => null,
    hitControl: () => null,
    pressControl() {},
    releaseControl() {},
    tick: () => false,
    dispose() {
      disposed = true
      if (!loaded && !loadError) {
        const error = new Error('Home model was disposed before loading completed')
        for (const fn of errorCallbacks) fn(error)
      }
      readyCallbacks.length = 0
      errorCallbacks.length = 0
      disposeScene(group)
    },
  }
}

export function buildLabModel(type, boardId = 'nkp_one') {
  if (Object.hasOwn(SCENARIOS, type)) return buildScenario(type)
  if (type === 'home') return buildHomeModel()
  if (type === 'tank') return buildWaterLab()
  if (type === 'storage_tank') return buildStorageTank()
  if (type === 'pot') return buildSoilPot()
  const group = type === 'board' ? new THREE.Group()
    : isPrinceBotPart(type) ? buildPartGroup(type) : buildBasicPart(type)
  const board = type === 'board' ? buildBoardById(group, boardId) : null
  const pins = new Map()
  const pinMetas = new Map()
  const isV2 = boardId === 'nkp_v2'
  const jstMeta = { exitDir: [0, 0, 1], rowAxis: [0, 1, 0], sideEntry: false, pinPitch: isV2 ? 3.6 : 5.4 }
  if (board) {
    for (const { name, port, isJst, isServo, x, y, z } of getBoardSockets(boardId)) {
      const point = board.point(x, y, z)
      const meta = isJst
        ? jstMeta
        : isServo
          ? {
              exitDir: [0, 0, 1],
              rowAxis: isV2 ? [0, -1, 0] : [1, 0, 0],
              sideEntry: false,
              pinPitch: isV2 ? 4.8 : 7.2,
              isServoHeader: true,
            }
          : { exitDir: [0, 0, 1], rowAxis: [1, 0, 0], sideEntry: false, pinPitch: 0 }
      pins.set(name, point)
      pinMetas.set(name, meta)
      if (port) {
        pins.set(port, point)
        pinMetas.set(port, meta)
      }
    }

  } else {
    // Cache in pivot coordinates before the scene applies its own transform.
    group.updateMatrixWorld(true)
    for (const [name, anchor] of Object.entries(group.userData.pinAnchors)) {
      pins.set(name, anchor.getWorldPosition(new THREE.Vector3()))
      if (anchor.userData.socketMeta) pinMetas.set(name, anchor.userData.socketMeta)
    }
  }

  const state = {}
  function setSimState(next) {
    Object.assign(state, next)
    if (board && 'running' in next) board.setRunning?.(Boolean(state.running))
    if (board && 'motorStates' in next) board.setMotorStates?.(state.motorStates)
    group.userData.updateSim?.({ ...state, phase: performance.now() * 0.004 })
  }
  return {
    group,
    tallBlocks: board?.tallBlocks,
    pinPoint(pin) {
      if (board && Number.isFinite(pin.x) && Number.isFinite(pin.y)) {
        return board.point(pin.x, pin.y, pin.z ?? 7.4)
      }
      const name = typeof pin === 'string' ? pin : pin.name
      return pins.get(name)?.clone() ?? new THREE.Vector3()
    },
    pinMeta(pin) {
      if (board && pin?.isJst) return jstMeta
      const name = typeof pin === 'string' ? pin : (pin?.port || pin?.name)
      return pinMetas.get(name) ?? pinMetas.get(pin?.name) ?? { exitDir: [0, 0, 1], rowAxis: [1, 0, 0], sideEntry: false, pinPitch: 2.0 }
    },
    setSimState,
    setServoAngle: angle => setSimState({ angle }),
    setOledLines: lines => board?.setOledLines(lines),
    setUsbConnected: connected => board?.setUsbConnected(connected),
    setBoardCallbacks: callbacks => board?.setBoardCallbacks(callbacks),
    setKnobValue: value => board?.setKnobValue(value),
    getHardwareState: () => board?.getHardwareState() ?? null,
    hitControl: ray => board?.hitControl(ray) ?? null,
    pressControl: (name, ray) => board?.pressControl(name, ray),
    releaseControl: name => board?.releaseControl(name),
    tick(now) {
      if (type === 'board' && state.running) {
        board?.updateLedBlink?.(now)
        return true
      }
      const animated = (type === 'water_pump' && state.active) ||
        (type === 'buzzer' && state.active) ||
        (type === 'ultrasonic' && state.powered) ||
        (type === 'dc_motor' && state.active) ||
        (type === 'mini_fan' && state.active)
      if (!animated) return false
      group.userData.updateSim?.({ ...state, phase: now * 0.004 })
      return true
    },
    dispose: () => disposeScene(group),
  }
}

export async function renderLabModelPreview(type, {
  width = 360,
  height = 240,
  pitch = 16,
  yaw = -16,
  roll = 0,
  zoom = 1,
} = {}) {
  const model = buildLabModel(type)
  const scene = new THREE.Scene()
  const modelRoot = new THREE.Group()
  modelRoot.add(model.group)
  scene.add(modelRoot)
  scene.add(
    new THREE.HemisphereLight('#f4f8ff', '#1c2b3a', 1.8),
    new THREE.AmbientLight('#ffffff', 0.45),
  )
  const key = new THREE.DirectionalLight('#fff4e4', 2.5)
  key.position.set(-1.2, -1.6, 2.2)
  const fill = new THREE.DirectionalLight('#9dc9ff', 1.4)
  fill.position.set(1.7, 0.8, 1.2)
  const back = new THREE.DirectionalLight('#d8eaff', 1.1)
  back.position.set(0.3, 1.5, -1.6)
  scene.add(key, fill, back)
  try {
    await model.whenReady?.()
    model.group.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(model.group)
    if (bounds.isEmpty()) throw new Error(`3D model "${type}" has no visible bounds`)
    const center = bounds.getCenter(new THREE.Vector3())
    const radius = Math.max(bounds.getBoundingSphere(new THREE.Sphere()).radius, 1)
    modelRoot.position.copy(center).negate()
    modelRoot.rotation.set(
      THREE.MathUtils.degToRad(pitch),
      THREE.MathUtils.degToRad(yaw),
      THREE.MathUtils.degToRad(-roll),
      'XYZ',
    )
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, radius * 100)
    camera.up.set(0, 0, 1)
    const direction = new THREE.Vector3(1, -1.25, 1.05).normalize()
    const safeZoom = THREE.MathUtils.clamp(zoom, 0.45, 2.6)
    const fov = THREE.MathUtils.degToRad(camera.fov / 2)
    camera.position.copy(direction.multiplyScalar(radius / Math.sin(fov) * 1.12 / safeZoom))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return renderSceneSnapshot(scene, camera, width, height)
  } finally {
    model.dispose()
  }
}
