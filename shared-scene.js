import * as THREE from 'three'
import { buildLabModel } from './lab-models.js'
import { createLabWires } from './lab-wires.js'
import { getOrbit, cameraScale } from './camera.js'

// Circuit coordinates use CSS pixels with Y down. The common work plane is Z=0.
export function createLabScene(world) {
  const surface = world.parentElement
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.14
  const canvas = renderer.domElement
  canvas.className = 'lab-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  surface.prepend(canvas)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 8000)
  const key = new THREE.DirectionalLight(0xfff3de, 2.7)
  key.position.set(-220, 320, 420)
  const fill = new THREE.DirectionalLight(0x9cc8ff, 1.25)
  fill.position.set(280, -180, 240)
  const backLight = new THREE.DirectionalLight(0xf2f7ff, 2.15)
  backLight.position.set(120, -140, -420)
  scene.add(key, fill, backLight, new THREE.HemisphereLight(0xf5f9ff, 0x263f57, 1.85))
  const wires = createLabWires(scene)
  const models = new Map()
  const center = new THREE.Vector3(world.clientWidth / 2, -world.clientHeight / 2, 0)
  const dots = []
  for (let x = 8; x < world.clientWidth; x += 16)
    for (let y = 8; y < world.clientHeight; y += 16) dots.push(x, -y, -16)
  const grid = new THREE.BufferGeometry()
  grid.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3))
  scene.add(new THREE.Points(grid, new THREE.PointsMaterial({color:0x354e67, size:1.6})))
  let frame = 0
  function invalidate() {
    if (frame) return
    frame = requestAnimationFrame(now => {
      frame = 0
      for (const { model } of models.values()) if (model.tick(now)) invalidate()
      renderer.render(scene, camera)
    })
  }
  let activeBoardControl = null
  function controlRay(event) {
    const bounds = canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera({
      x: 2 * (event.clientX - bounds.left) / bounds.width - 1,
      y: 1 - 2 * (event.clientY - bounds.top) / bounds.height,
    }, camera)
    return ray
  }
  function hitBoardControl(event) {
    const ray = controlRay(event)
    for (const { model } of models.values()) {
      const hit = model.hitControl?.(ray)
      if (hit) return { model, hit, ray }
    }
    return null
  }
  canvas.addEventListener('pointermove', event => {
    if (activeBoardControl?.hit.name === 'knob' && event.buttons) {
      activeBoardControl.ray = controlRay(event)
      activeBoardControl.model.pressControl('knob', activeBoardControl.ray)
      invalidate()
      return
    }
    const found = hitBoardControl(event)
    canvas.style.cursor = found ? 'pointer' : ''
    canvas.title = found?.hit.name === 'knob'
      ? `Potentiometer: ${found.model.getHardwareState?.()?.knobValue ?? 0}`
      : found?.hit.name === 'sw1'
        ? 'SW1 / GPIO15'
        : found?.hit.name === 'oled'
          ? 'เปิดหน้าจอ OLED'
          : found?.hit.name === 'power'
            ? 'สวิตช์ Power'
            : found?.hit.name === 'en'
              ? 'Reset / EN'
              : found?.hit.name === 'boot'
                ? 'BOOT'
                : ''
  })
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    const found = hitBoardControl(event)
    if (!found) return
    event.preventDefault()
    event.stopPropagation()
    activeBoardControl = found
    found.model.pressControl(found.hit.name, found.ray)
    invalidate()
  })
  window.addEventListener('pointerup', () => {
    if (activeBoardControl?.hit.name === 'sw1') activeBoardControl.model.releaseControl('sw1')
    activeBoardControl = null
    invalidate()
  })
  function project(point) {
    const p = point.clone().applyMatrix4(camera.matrixWorldInverse)
    return { x: p.x + center.x, y: -p.y - center.y }
  }
  function unproject(x, y, z = 12) {
    const p = new THREE.Vector3(x - center.x, -y - center.y, 0).applyMatrix4(camera.matrixWorld)
    const direction = camera.getWorldDirection(new THREE.Vector3())
    const dz = Math.abs(direction.z) < 0.08 ? (direction.z < 0 ? -0.08 : 0.08) : direction.z
    p.addScaledVector(direction, (z - p.z) / dz)
    return { x:p.x, y:-p.y }
  }
  function pinPosition(pin) {
    const model = models.get(pin.unit)?.model
    return model && model.group.localToWorld(model.pinPoint(pin))
  }
  function pinSocket(pin) {
    const model = models.get(pin.unit)?.model
    if (!model) return null
    const pos = model.group.localToWorld(model.pinPoint(pin))
    const meta = model.pinMeta?.(pin) ?? { exitDir: [0, 0, 1], rowAxis: [1, 0, 0], sideEntry: false, pinPitch: 2.0 }
    const exitDir = new THREE.Vector3(...meta.exitDir).transformDirection(model.group.matrixWorld).normalize()
    const rowAxis = new THREE.Vector3(...meta.rowAxis).transformDirection(model.group.matrixWorld).normalize()
    const scale = model.group.scale.x || 1
    return {
      pos,
      exitDir,
      rowAxis,
      sideEntry: Boolean(meta.sideEntry),
      pinPitch: (meta.pinPitch ?? 2.0) * scale,
      scale,
    }
  }
  // Pick the nearest visible mesh, even beyond its unrotated HTML bounds.
  function pick(event) {
    const bounds = canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera({
      x: 2 * (event.clientX - bounds.left) / bounds.width - 1,
      y: 1 - 2 * (event.clientY - bounds.top) / bounds.height,
    }, camera)
    const roots = new Map()
    for (const [unit, {model}] of models) roots.set(model.group, unit)
    for (const hit of ray.intersectObjects([...roots.keys()])) {
      for (let node = hit.object; node?.visible; node = node.parent) {
        if (roots.has(node)) return roots.get(node)
      }
    }
    // A narrow grab area bridges gaps between prongs on fork-shaped sensors.
    for (const [unit] of models) {
      if (unit.type === 'board') continue
      const r = unit.visual.getBoundingClientRect()
      if (Math.hypot(event.clientX-r.left-r.width/2, event.clientY-r.top-r.height/2) < 10) return unit
    }
    return null
  }
  function createUnit(unit, element, overlay) {
    element.classList.add('webgl-model')
    element.append(overlay)
    const model = buildLabModel(unit.type)
    const { group } = model
    scene.add(group)
    const board = unit.type === 'board'
    // Keep the same scale for the PrinceBot module family, limited by the card bounds.
    const moduleScale = 2.85
    const size = board ? new THREE.Vector3(250, 180, 24) : new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3())
    let update, origin, width, height
    function layout() {
      const el = unit.element
      width = element.clientWidth
      height = element.clientHeight
      const x = el.offsetLeft + (board ? 0 : element.offsetLeft + width / 2)
      const y = el.offsetTop + (board ? 0 : element.offsetTop + height / 2)
      group.position.set(x, -y, 0)
      const fit = Math.min(width / size.x, height / size.y) * (board ? .88 : .93)
      group.scale.setScalar(el.classList.contains('webgl-part-unit') ? Math.min(moduleScale, fit) : fit)
      group.updateMatrixWorld(true)
      origin = project(group.position)
      el.style.translate = (origin.x - x) + 'px ' + (origin.y - y) + 'px'
      update?.()
    }
    models.set(unit, { model, layout })
    function local(point) {
      const p = project(point)
      return { x:p.x - origin.x + width / 2, y:p.y - origin.y + height / 2 }
    }
    return {
      setRotation(pitch, yaw, roll = 0) {
        group.rotation.order = 'XYZ'
        group.rotation.set(...[pitch, yaw, -roll].map(THREE.MathUtils.degToRad))
        if (origin) layout()
        invalidate()
      },
      setOnUpdate(fn) {
        update = fn
        if (origin) fn?.()
      },
      projectPoint(pin) { return local(group.localToWorld(model.pinPoint(pin))) },
      getProjectedBounds() {
        let top = Infinity
        let bottom = -Infinity
        const hz = Math.max(size.z || 4, 4) / 2
        for (const x of [-1, 1]) {
          for (const y of [-1, 1]) {
            for (const z of [-1, 1]) {
              const py = local(group.localToWorld(new THREE.Vector3(x * size.x / 2, y * size.y / 2, z * hz))).y
              if (py < top) top = py
              if (py > bottom) bottom = py
            }
          }
        }
        return { top, bottom }
      },
      setSimState(state) { model.setSimState(state); invalidate() },
      setUsbConnected(value) { model.setUsbConnected(value); invalidate() },
      setOledLines(lines) { model.setOledLines(lines); invalidate() },
      setBoardCallbacks(callbacks) { model.setBoardCallbacks(callbacks); invalidate() },
      getHardwareState() { return model.getHardwareState() },
      pressControl(name, ray) { model.pressControl(name, ray); invalidate() },
      releaseControl(name) { model.releaseControl(name); invalidate() },
      dispose() {
        models.delete(unit)
        scene.remove(group)
        model.dispose()
        invalidate()
      },
    }
  }
  function sync(connections, selected, preview, shorts) {
    const view = surface.getBoundingClientRect()
    const origin = world.querySelector('#wires').getBoundingClientRect()
    if (!view.width || !view.height) return
    const scale = cameraScale()
    if (canvas.clientWidth !== surface.clientWidth || canvas.clientHeight !== surface.clientHeight || !canvas.dataset.ready) {
      renderer.setSize(surface.clientWidth, surface.clientHeight)
      canvas.dataset.ready = 'true'
    }
    const { pitch, yaw } = getOrbit()
    camera.rotation.set(pitch, 0, yaw, 'ZXY')
    camera.position.set(0,0,3600).applyQuaternion(camera.quaternion).add(center)
    camera.left = (view.left - origin.left) / scale - center.x
    camera.top = (origin.top - view.top) / scale - center.y
    camera.right = camera.left + view.width / scale
    camera.bottom = camera.top - view.height / scale
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    for (const entry of models.values()) entry.layout()
    wires.update(connections, selected, pinSocket, preview && {...preview, b:waypoint(preview.b)}, shorts)
    invalidate()
  }
  const waypoint = p => new THREE.Vector3(p.x,-p.y,12)
  return { createUnit, pick, sync, unproject, projectPlane: (x,y) => project(new THREE.Vector3(x,-y,0)),
    pinOnPlane(pin) {
      const p = pinPosition(pin)
      return { x:p.x, y:-p.y }
    },
    projectWaypoint: p => project(waypoint(p)),
    path: i => wires.path(i).map(project),
    mid(i,j) { const p = wires.mid(i,j); return p && project(p) },
  }
}
