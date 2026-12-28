import { SCENARIOS, buildScenario } from './scenarios.js'
import { buildWaterLab } from './water-lab.js'
import { buildStorageTank } from './storage-tank.js'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { buildSoilPot } from './soil-pot.js'
import { buildBoardById } from './nkp-three.js'
import { getBoardSockets } from './nkp-board.js'
import { buildBasicPart } from './basic-parts.js'
import { disposeScene, buildPartGroup, isPrinceBotPart, renderSceneSnapshot } from './parts-three.js'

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
    setSupplied() {},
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

// Plugs that fill the headers of NKP_V2, in board units. `seat` runs from the socket point to
// the middle of the plug, and `lead` to where the wires may start to bend.
const V2_JST_PLUG = { plug: { row: 19, length: 15.2, thick: 9.8, seat: -4.2 }, lead: 9 }
const V2_SERVO_PLUG = { plug: { row: 21.2, length: 16.2, thick: 6.4, seat: -1.7 }, lead: 12 }
// The housings of NKP_ONE sit beside the pin row, with the slotted wall on the other side.
const ONE_JST_PLUG = { plug: { row: 20.6, length: 18.3, thick: 11.4, seat: -4.15, shift: 0.6, contactSide: -1 }, lead: 9 }
const ONE_SERVO_PLUG = { plug: { row: 21.2, length: 17.2, thick: 5.8, seat: -2.1 }, lead: 12 }
const TERMINAL_LEAD = 12
// One white JST XH housing covers both battery pins, from the header base to above the tips.
const BATTERY_PLUG = { plug: { length: 16, seat: -3 } }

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
  if (board) {
    for (const { name, port, isJst, isServo, battery, x, y, z, rowAxis = [0, 1, 0], entry } of getBoardSockets(boardId)) {
      const point = board.point(x, y, z)
      const meta = isJst
        ? { exitDir: [0, 0, 1], rowAxis, sideEntry: false, pinPitch: isV2 ? 5.75 : 7.1, ...(isV2 ? V2_JST_PLUG : ONE_JST_PLUG) }
        : isServo
          ? {
              exitDir: [0, 0, 1],
              rowAxis: isV2 ? [0, 1, 0] : [1, 0, 0],
              sideEntry: false,
              pinPitch: 7.2,
              isServoHeader: true,
              ...(isV2 ? V2_SERVO_PLUG : ONE_SERVO_PLUG),
            }
          : battery
            // The header runs along y; BAT+ draws the housing, centred towards BAT- at +y.
            ? { exitDir: [0, 0, 1], rowAxis: [0, 1, 0], sideEntry: false, pinPitch: 0, ...BATTERY_PLUG, xh: port === 'BAT+' ? 'body' : 'mate' }
          : entry
            ? { exitDir: entry, rowAxis: [0, 0, 1], sideEntry: true, pinPitch: 0, bareWire: true, lead: TERMINAL_LEAD }
            : { exitDir: [0, 0, 1], rowAxis: [1, 0, 0], sideEntry: false, pinPitch: 0 }
      if (!pins.has(name)) {
        pins.set(name, point)
        pinMetas.set(name, meta)
      }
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
    size: group.userData.size,
    tallBlocks: board?.tallBlocks,
    pinPoint(pin) {
      if (board && Number.isFinite(pin.x) && Number.isFinite(pin.y)) {
        return board.point(pin.x, pin.y, pin.z ?? 7.4)
      }
      const name = typeof pin === 'string' ? pin : pin.name
      return pins.get(name)?.clone() ?? new THREE.Vector3()
    },
    pinMeta(pin) {
      const name = typeof pin === 'string' ? pin : (pin?.port || pin?.name)
      return pinMetas.get(name) ?? pinMetas.get(pin?.name) ?? { exitDir: [0, 0, 1], rowAxis: [1, 0, 0], sideEntry: false, pinPitch: 2.0 }
    },
    setSimState,
    setServoAngle: angle => setSimState({ angle }),
    setOledLines: lines => board?.setOledLines(lines),
    setSupplied: value => board?.setSupplied(value),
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
    const camera = new THREE.PerspectiveCamera(34, width / height, radius * 0.2, radius * 20)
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
