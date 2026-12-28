import * as THREE from 'three'
import { buildNkpOneBoard } from './nkp-one-three.js'
import { buildNkpV2Board } from './nkp-v2-three.js'

const BOARD_WIDTH = 250
const BOARD_HEIGHT = 180
const HALF_WIDTH = BOARD_WIDTH / 2
const HALF_HEIGHT = BOARD_HEIGHT / 2

function point(x, y, z) {
  return new THREE.Vector3(x - HALF_WIDTH, HALF_HEIGHT - y, z)
}

export function buildBoardById(group, boardId = 'nkp_one') {
  return boardId === 'nkp_v2' ? buildNkpV2Board(group) : buildNkpOneBoard(group)
}

export function createNkp3d(element, overlay, boardId = 'nkp_one') {
  element.classList.add('webgl-model')
  overlay.classList.add('model-object')

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  element.append(renderer.domElement, overlay)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(36, 1, 5, 4000)
  scene.add(new THREE.HemisphereLight('#f0f5ff', '#183326', 2.1))

  const keyLight = new THREE.DirectionalLight('#fff0d7', 3.2)
  keyLight.position.set(-140, 220, 280)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 2048)
  keyLight.shadow.camera.left = -180
  keyLight.shadow.camera.right = 180
  keyLight.shadow.camera.top = 150
  keyLight.shadow.camera.bottom = -150
  keyLight.shadow.bias = -0.0004
  keyLight.shadow.normalBias = 0.35
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight('#9cc8ff', 1.15)
  fillLight.position.set(190, -100, 160)
  scene.add(fillLight)

  const board = new THREE.Group()
  scene.add(board)
  const screen = buildBoardById(board, boardId)
  const { usbCable } = screen
  // Include the attached USB-C plug & cord in fitRadius so rotating 360° never clips the board or USB plug
  usbCable.visible = true
  board.updateMatrixWorld(true)
  const cameraTarget = board.getWorldPosition(new THREE.Vector3())
  // The farthest vertex from the pivot is the exact radius the model sweeps.
  let fitRadius = 0
  const vertex = new THREE.Vector3()
  board.traverse(object => {
    const position = object.geometry?.attributes.position
    for (let i = 0; i < (position?.count ?? 0); i++) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld)
      fitRadius = Math.max(fitRadius, vertex.distanceTo(cameraTarget))
    }
  })
  usbCable.visible = false

  let width = 0
  let height = 0
  let baseDistance = 400
  let minimumZoomFactor = 1
  let zoomFactor = 1
  let onUpdate = () => {}
  let disposed = false

  function fitCamera() {
    const halfFovY = THREE.MathUtils.degToRad(camera.fov / 2)
    const halfFovX = Math.atan(Math.tan(halfFovY) * camera.aspect)
    const limitingHalfFov = Math.min(halfFovY, halfFovX)
    const distanceForMargin = margin => Math.max(
      (fitRadius * margin) / Math.sin(limitingHalfFov),
      1,
    )
    baseDistance = distanceForMargin(1.18)
    const minDistance = distanceForMargin(1.04)
    minimumZoomFactor = minDistance / baseDistance
    zoomFactor = Math.max(zoomFactor, minimumZoomFactor)
    camera.position.copy(cameraTarget)
    camera.position.z += Math.max(baseDistance * zoomFactor, minDistance)
    camera.lookAt(cameraTarget)
    camera.updateProjectionMatrix()
  }

  function render() {
    if (disposed || width < 2 || height < 2 || ![camera.position.x, camera.position.y, camera.position.z, camera.aspect].every(Number.isFinite)) return
    renderer.render(scene, camera)
    onUpdate()
  }

  function resize() {
    if (disposed) return
    const nextWidth = element.clientWidth
    const nextHeight = element.clientHeight
    if (nextWidth < 2 || nextHeight < 2) return
    width = nextWidth
    height = nextHeight

    renderer.setSize(width, height, false)
    camera.aspect = width / height
    fitCamera()
    render()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(element)
  let activeControl = null

  function boardRay(event) {
    const rect = renderer.domElement.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera({
      x: 2 * (event.clientX - rect.left) / rect.width - 1,
      y: 1 - 2 * (event.clientY - rect.top) / rect.height,
    }, camera)
    return ray
  }

  renderer.domElement.addEventListener('pointermove', event => {
    if (activeControl?.name === 'knob' && event.buttons) {
      return
    }
    const control = screen.hitControl(boardRay(event))
    renderer.domElement.style.cursor = control ? 'pointer' : 'default'
    renderer.domElement.title = control?.name === 'knob'
      ? `Potentiometer: ${screen.getHardwareState().knobValue}`
      : control?.name === 'sw1'
        ? (boardId === 'nkp_v2' ? 'SW OK / GPIO13' : 'SW1 / GPIO15')
        : control?.name === 'oled'
          ? 'เปิดหน้าจอ OLED'
          : control?.name === 'power'
            ? 'สวิตช์ Power'
            : control?.name === 'en'
              ? 'Reset / EN'
              : control?.name === 'boot'
                ? 'BOOT'
                : ''
  })
  renderer.domElement.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    const ray = boardRay(event)
    const control = screen.hitControl(ray)
    if (!control) return
    event.preventDefault()
    event.stopPropagation()
    activeControl = control
    screen.pressControl(control.name, ray)
    render()
  })
  window.addEventListener('pointerup', event => {
    if (activeControl?.name === 'sw1' || activeControl?.name === 'en' || activeControl?.name === 'boot') {
      screen.releaseControl(activeControl.name)
      render()
    }
    activeControl = null
  })

  return {
    hitsBoard(event) {
      const rect = element.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      ray.setFromCamera({
        x: 2 * (event.clientX - rect.left) / rect.width - 1,
        y: 1 - 2 * (event.clientY - rect.top) / rect.height,
      }, camera)
      return ray.intersectObject(board, true).length > 0
    },
    setRotation(pitch, yaw, roll = 0) {
      board.rotation.order = 'XYZ'
      board.rotation.x = THREE.MathUtils.degToRad(pitch)
      board.rotation.y = THREE.MathUtils.degToRad(yaw)
      board.rotation.z = THREE.MathUtils.degToRad(-roll)
      render()
    },
    zoomBy(deltaY) {
      const currentZoom = Math.max(zoomFactor, minimumZoomFactor)
      zoomFactor = THREE.MathUtils.clamp(currentZoom * Math.exp(deltaY * 0.0015), minimumZoomFactor, 2.5)
      fitCamera()
      render()
    },
    projectPoint({ x, y, z }) {
      if (width === 0 || height === 0) return { x: 0, y: 0 }
      const projected = point(x, y, z)
      board.localToWorld(projected)
      projected.project(camera)
      return {
        x: (projected.x * 0.5 + 0.5) * width,
        y: (0.5 - projected.y * 0.5) * height,
      }
    },
    setOnUpdate(callback) {
      onUpdate = callback
      callback()
      render()
    },
    setSupplied(value) {
      screen.setSupplied(value)
      render()
    },
    setUsbConnected(connected) {
      screen.setUsbConnected(connected)
      render()
    },
    setOledLines(lines) {
      screen.setOledLines(lines)
      render()
    },
    setBoardCallbacks(callbacks) {
      screen.setBoardCallbacks(callbacks)
    },
    getHardwareState() {
      return screen.getHardwareState()
    },
    dispose() {
      disposed = true
      observer.disconnect()
      scene.traverse(object => {
        if (!object.isMesh && !object.isLine) return
        object.geometry?.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach(material => {
          material?.map?.dispose()
          material?.dispose()
        })
      })
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
