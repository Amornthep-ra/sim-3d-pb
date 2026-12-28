import { WATER_LEVEL, WATER_RADIUS, TANK_PUMP_SLOT } from './water-lab.js'
import {
  STORAGE_TANK_RADIUS,
  STORAGE_TANK_RIM_Z,
  STORAGE_TANK_PUMP_SLOT,
  getStorageTankMountSpec,
} from './storage-tank.js'
import * as THREE from 'three'
import { SOIL_TARGET, POT_PUMP_SLOT } from './soil-pot.js'
import { buildLabModel } from './lab-models.js'
import { createLabWires } from './lab-wires.js'
import { getOrbit } from './camera.js'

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
  // Keep the WebGL canvas in the same transformed coordinate space as pins,
  // captions and SVG wires.  camera.js transforms #world as one unit.
  world.prepend(canvas)
  let contextLost = false
  let recoveryNotice = null
  const showRecoveryNotice = message => {
    recoveryNotice ??= Object.assign(document.createElement('button'), {
      type: 'button', className: 'lab-scene-recovery', textContent: message,
      title: 'ลองกู้คืนฉาก 3D อีกครั้ง',
    })
    recoveryNotice.textContent = message
    recoveryNotice.onclick = () => requestAnimationFrame(() => {
      if (resize()) invalidate()
      else showRecoveryNotice('พื้นที่ฉาก 3D ยังไม่พร้อม — กดเพื่อทดลองใหม่')
    })
    if (!recoveryNotice.isConnected) surface.append(recoveryNotice)
  }
  const clearRecoveryNotice = () => recoveryNotice?.remove()
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    contextLost = true
    showRecoveryNotice('ฉาก 3D กำลังกู้คืน…')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false
    canvas.dataset.ready = ''
    requestAnimationFrame(() => {
      if (resize()) { clearRecoveryNotice(); invalidate() }
      else showRecoveryNotice('กู้คืนฉาก 3D ไม่สำเร็จ — กดเพื่อลองใหม่')
    })
  })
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
  let frame = 0
  let pumpStreamPairs = []
  const streamGroup = new THREE.Group()
  streamGroup.renderOrder = 25
  scene.add(streamGroup)
  const streamRendered = new Map()
  const streamOuterMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.72,
    roughness: 0.08,
    clearcoat: 1.0,
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.45,
    depthWrite: false,
  })
  const streamCoreMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  })
  const hoseMat = new THREE.MeshPhysicalMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.38,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.9,
    depthWrite: false,
  })
  const hoseClipMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.45,
    metalness: 0.35,
  })
  const dropGeo = new THREE.SphereGeometry(2.4, 10, 10)
  const hosePulseGeo = new THREE.SphereGeometry(2.05, 8, 8)
  const hoseClipGeo = new THREE.CylinderGeometry(5.2, 5.2, 11, 16)
  const rippleGeo = new THREE.RingGeometry(4.5, 7.2, 32)

  function clearStream(key) {
    const entry = streamRendered.get(key)
    if (!entry) return
    streamGroup.remove(entry.group)
    entry.disposables.forEach(geo => geo.dispose())
    entry.ripples.forEach(r => r.material.dispose())
    streamRendered.delete(key)
  }

  function syncPumpStreams() {
    const activeKeys = new Set()
    for (const { pump, pot, active = false, fromTank = false } of pumpStreamPairs) {
      if (!active && !fromTank) continue
      const pumpModel = models.get(pump)?.model
      const potModel = models.get(pot)?.model
      if (!pumpModel || !potModel) continue
      const key = `${pump.id}:${pot.id}`
      activeKeys.add(key)

      pumpModel.group.updateMatrixWorld(true)
      potModel.group.updateMatrixWorld(true)
      const nozzleWorld = pumpModel.group.localToWorld(pumpModel.pinPoint('__nozzle'))
      const nozzleDir = new THREE.Vector3(0, 1, 0).transformDirection(pumpModel.group.matrixWorld).normalize()
      const soilWorld = potModel.group.localToWorld(new THREE.Vector3(0, 0, SOIL_TARGET.z + 2))
      const potUp = new THREE.Vector3(0, 0, 1).transformDirection(potModel.group.matrixWorld).normalize()
      const tankModel = fromTank && pump.dockedTank ? models.get(pump.dockedTank)?.model : null
      const tankUp = tankModel
        ? new THREE.Vector3(0, 0, 1).transformDirection(tankModel.group.matrixWorld).normalize()
        : new THREE.Vector3(0, 0, 1)

      const sig = [
        active ? 1 : 0,
        fromTank ? 1 : 0,
        ...nozzleWorld.toArray(),
        ...nozzleDir.toArray(),
        ...soilWorld.toArray(),
        ...potModel.group.quaternion.toArray(),
      ].map(v => Math.round(v * 10)).join('|')

      let entry = streamRendered.get(key)
      if (!entry || entry.sig !== sig) {
        clearStream(key)
        const g = new THREE.Group()
        const disposables = []
        const drops = []
        const hosePulses = []
        const ripples = []
        let hoseCurve = null
        let jetCurve = null
        let outer = null

        if (fromTank) {
          // 3D translucent silicone hose rising out of the water tank and clipping onto the pot rim
          const riseHeight = pump.dockedTank?.type === 'storage_tank' ? 84 : 58
          const tankExit = nozzleWorld.clone().addScaledVector(tankUp, riseHeight)
          const potRimOver = potModel.group.localToWorld(new THREE.Vector3(10, 96, 126))
          const potNozzleTip = potModel.group.localToWorld(new THREE.Vector3(4, 72, 114))
          const archMid = tankExit.clone().lerp(potRimOver, 0.5)
          archMid.z = Math.max(archMid.z, Math.max(tankExit.z, potRimOver.z) + 28)

          hoseCurve = new THREE.CatmullRomCurve3([nozzleWorld, tankExit, archMid, potRimOver, potNozzleTip])
          const hoseGeo = new THREE.TubeGeometry(hoseCurve, 48, 3.8, 12, false)
          disposables.push(hoseGeo)
          g.add(new THREE.Mesh(hoseGeo, hoseMat))

          // Rim clip collar holding the hose tip neatly onto the pot rim
          const clipMesh = new THREE.Mesh(hoseClipGeo, hoseClipMat)
          clipMesh.position.copy(potNozzleTip)
          const tipTangent = hoseCurve.getTangent(1).normalize()
          clipMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipTangent)
          g.add(clipMesh)

          if (active) {
            const hoseWaterGeo = new THREE.TubeGeometry(hoseCurve, 48, 2.25, 10, false)
            disposables.push(hoseWaterGeo)
            outer = new THREE.Mesh(hoseWaterGeo, streamOuterMat)
            g.add(outer)

            for (let i = 0; i < 8; i++) {
              const bead = new THREE.Mesh(hosePulseGeo, streamCoreMat)
              g.add(bead)
              hosePulses.push(bead)
            }

            // Falling jet from the rim hose tip down onto the pot soil
            const fallMid = potNozzleTip.clone().lerp(soilWorld, 0.45)
            fallMid.addScaledVector(potUp, 12)
            jetCurve = new THREE.CatmullRomCurve3([potNozzleTip, fallMid, soilWorld])
            const jetOuterGeo = new THREE.TubeGeometry(jetCurve, 24, 2.7, 10, false)
            const jetCoreGeo = new THREE.TubeGeometry(jetCurve, 24, 1.3, 8, false)
            disposables.push(jetOuterGeo, jetCoreGeo)
            g.add(new THREE.Mesh(jetOuterGeo, streamOuterMat))
            g.add(new THREE.Mesh(jetCoreGeo, streamCoreMat))

            for (let i = 0; i < 8; i++) {
              const drop = new THREE.Mesh(dropGeo, streamCoreMat)
              g.add(drop)
              drops.push(drop)
            }
          }
        } else {
          const dist = nozzleWorld.distanceTo(soilWorld)
          const exitPt = nozzleWorld.clone().addScaledVector(nozzleDir, Math.min(30, dist * 0.28))
          const entryPt = soilWorld.clone().addScaledVector(potUp, Math.min(30, dist * 0.24))
          const midPt = exitPt.clone().lerp(entryPt, 0.5)
          midPt.z = Math.max(midPt.z, Math.max(nozzleWorld.z, soilWorld.z) + Math.min(26, dist * 0.14))
          jetCurve = new THREE.CatmullRomCurve3([nozzleWorld, exitPt, midPt, entryPt, soilWorld])

          const outerGeo = new THREE.TubeGeometry(jetCurve, 36, 3.0, 10, false)
          const coreGeo = new THREE.TubeGeometry(jetCurve, 36, 1.4, 8, false)
          disposables.push(outerGeo, coreGeo)
          outer = new THREE.Mesh(outerGeo, streamOuterMat)
          g.add(outer, new THREE.Mesh(coreGeo, streamCoreMat))

          for (let i = 0; i < 10; i++) {
            const drop = new THREE.Mesh(dropGeo, streamCoreMat)
            g.add(drop)
            drops.push(drop)
          }
        }

        if (active) {
          for (let i = 0; i < 2; i++) {
            const mat = new THREE.MeshBasicMaterial({
              color: '#7dd3fc',
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.7,
              depthWrite: false,
            })
            const ripple = new THREE.Mesh(rippleGeo, mat)
            ripple.position.copy(soilWorld)
            ripple.quaternion.copy(potModel.group.quaternion)
            g.add(ripple)
            ripples.push(ripple)
          }
        }

        streamGroup.add(g)
        entry = { group: g, outer, hoseCurve, jetCurve, hosePulses, drops, ripples, disposables, active, sig }
        streamRendered.set(key, entry)
      }
    }
    for (const key of [...streamRendered.keys()]) {
      if (!activeKeys.has(key)) clearStream(key)
    }
  }

  function tickPumpStreams(now) {
    if (!streamRendered.size) return false
    const t = now * 0.0018
    let anyActive = false
    for (const entry of streamRendered.values()) {
      if (!entry.active) continue
      anyActive = true
      const pulse = 0.88 + Math.sin(t * 14) * 0.12
      if (entry.outer) entry.outer.material.opacity = 0.62 + Math.sin(t * 10) * 0.12
      if (entry.hoseCurve && entry.hosePulses.length) {
        entry.hosePulses.forEach((bead, i) => {
          const u = (t * 0.95 + i / entry.hosePulses.length) % 1
          bead.position.copy(entry.hoseCurve.getPoint(u))
          bead.scale.setScalar((0.7 + Math.sin(u * Math.PI) * 0.4) * pulse)
        })
      }
      if (entry.jetCurve) {
        entry.drops.forEach((drop, i) => {
          const u = (t * 1.35 + i / entry.drops.length) % 1
          const p = entry.jetCurve.getPoint(u)
          drop.position.set(
            p.x + Math.sin(t * 8 + i * 2.1) * 1.4,
            p.y + Math.cos(t * 7 + i * 1.7) * 1.4,
            p.z,
          )
          const s = (0.55 + Math.sin(u * Math.PI) * 0.65) * pulse
          drop.scale.setScalar(s)
        })
      }
      entry.ripples.forEach((ripple, i) => {
        const u = (t * 1.15 + i * 0.5) % 1
        ripple.scale.setScalar(0.55 + u * 2.6)
        ripple.material.opacity = (1 - u) * 0.72
      })
    }
    return anyActive
  }

  function setPumpStreams(pairs) {
    pumpStreamPairs = pairs ?? []
    syncPumpStreams()
    invalidate()
  }

  function cameraIsFinite() {
    return [...camera.position.toArray(), camera.rotation.x, camera.rotation.y, camera.rotation.z,
      camera.left, camera.right, camera.top, camera.bottom].every(Number.isFinite)
  }
  function resize() {
    if (contextLost) return false
    const width = Math.floor(world.clientWidth), height = Math.floor(world.clientHeight)
    if (width < 2 || height < 2) return false
    center.set(width / 2, -height / 2, 0)
    if (canvas.width !== Math.round(width * renderer.getPixelRatio()) || canvas.height !== Math.round(height * renderer.getPixelRatio()) || !canvas.dataset.ready) {
      renderer.setSize(width, height, false)
      canvas.dataset.ready = 'true'
    }
    return true
  }
  function render() {
    if (contextLost || !resize()) return false
    if (!cameraIsFinite()) {
      camera.rotation.set(0.72, 0, 0, 'ZXY')
      camera.position.set(0, 0, 3600).applyQuaternion(camera.quaternion).add(center)
      camera.left = -1; camera.right = 1; camera.top = 1; camera.bottom = -1
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
    renderer.render(scene, camera)
    return true
  }
  function invalidate() {
    if (frame || contextLost) return
    frame = requestAnimationFrame(now => {
      frame = 0
      let more = false
      for (const { model } of models.values()) if (model.tick(now)) more = true
      if (tickPumpStreams(now)) more = true
      if (more) invalidate()
      render()
    })
  }
  const stage = surface.closest('.viewport-stage') ?? surface
  const resizeObserver = new ResizeObserver(() => requestAnimationFrame(() => { if (resize()) invalidate() }))
  resizeObserver.observe(stage)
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
    for (const [unit, { model }] of models.entries()) {
      const hit = model.hitControl?.(ray)
      if (hit) return { unit, model, hit, ray }
    }
    return null
  }
  canvas.addEventListener('pointermove', event => {
    if (activeBoardControl?.hit.name === 'knob' && event.buttons) {
      return
    }
    const found = hitBoardControl(event)
    canvas.style.cursor = found ? 'pointer' : ''
    const isV2 = found?.unit?.boardId === 'nkp_v2'
    canvas.title = found?.hit.name === 'knob'
      ? `Potentiometer: ${found.model.getHardwareState?.()?.knobValue ?? 0}`
      : found?.hit.name === 'sw1'
        ? (isV2 ? 'SW OK / GPIO13' : 'SW1 / GPIO15')
        : found?.hit.name === 'oled'
          ? 'เปิดหน้าจอ OLED'
          : found?.hit.name === 'power'
            ? 'สวิตช์ Power ON/OFF'
            : found?.hit.name === 'en'
              ? 'EN / Reset'
              : found?.hit.name === 'boot'
                ? 'BOOT / GPIO0'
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
    if (activeBoardControl && ['sw1', 'en', 'boot'].includes(activeBoardControl.hit.name)) {
      activeBoardControl.model.releaseControl(activeBoardControl.hit.name)
    }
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
      isServoHeader: Boolean(meta.isServoHeader),
      pinPitch: (meta.pinPitch ?? 2.0) * scale,
      plug: meta.plug && Object.fromEntries(Object.entries(meta.plug).map(([key, value]) => [key, value * scale])),
      lead: (meta.lead ?? 0) * scale,
      bareWire: Boolean(meta.bareWire),
      xh: meta.xh,
      scale,
    }
  }
  // Local pot coordinates stay stable under both model and camera rotations.
  const soilPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -SOIL_TARGET.z)
  const soilRadius = 85
  const waterPlane = new THREE.Plane(new THREE.Vector3(0,0,1), -WATER_LEVEL)
  const waterRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.96, 0))
  const isEnvironment = unit => ['tank','storage_tank','pot','light_source','climate_chamber','ir_object'].includes(unit.type)
  const isContainer = unit => unit?.type === 'tank' || unit?.type === 'storage_tank' || unit?.type === 'pot'
  const insertAt = new THREE.Vector3().copy(SOIL_TARGET)
  // Soil01 has the two tines in +X and the JST connector in -X.
  const insertRotation = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(0, Math.PI * 0.28, Math.PI * 0.86, 'ZYX')
  )
  // Water pump docked on pot rim: nozzle (+Y) aims inward/down toward soil, wires (-X) stick cleanly outward (+X).
  const potPumpAt = new THREE.Vector3().copy(POT_PUMP_SLOT)
  const potPumpRotation = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(0.22, 0, Math.PI, 'ZYX')
  )
  // Water pump submerged in tank: nozzle (+Y) points straight UP (+Z) for the 3D silicone hose, wires (-X) angle cleanly toward back-right rim.
  const tankPumpAt = new THREE.Vector3().copy(TANK_PUMP_SLOT)
  const storageTankPumpAt = new THREE.Vector3().copy(STORAGE_TANK_PUMP_SLOT)
  const tankPumpRotation = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI * 0.65)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2))
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(soilRadius - 4, soilRadius, 80),
    new THREE.MeshBasicMaterial({
      color: 0x34d399, side: THREE.DoubleSide, toneMapped: false,
      transparent: true, depthTest: false, depthWrite: false,
    })
  )
  ring.visible = false
  ring.renderOrder = 50
  scene.add(ring)
  let highlightedTarget = null
  function highlightTarget(unit) {
    if (unit === highlightedTarget) return
    highlightedTarget = unit && isEnvironment(unit) && models.has(unit) ? unit : null
    ring.visible = !!highlightedTarget
    if (highlightedTarget) positionRing(models.get(highlightedTarget).model.group)
    invalidate()
  }
  function positionRing(group) {
    const t = highlightedTarget.type
    if (t === 'tank' || t === 'pot') {
      const water = t === 'tank'
      ring.position.set(0, 0, (water ? WATER_LEVEL : SOIL_TARGET.z) + 1).applyMatrix4(group.matrixWorld)
      ring.quaternion.copy(group.quaternion)
      ring.scale.copy(group.scale).multiplyScalar(water ? WATER_RADIUS / soilRadius : 1)
    } else if (t === 'storage_tank') {
      ring.position.set(0, 0, STORAGE_TANK_RIM_Z + 3).applyMatrix4(group.matrixWorld)
      ring.quaternion.copy(group.quaternion)
      ring.scale.copy(group.scale).multiplyScalar((STORAGE_TANK_RADIUS + 8) / soilRadius)
    } else if (t === 'climate_chamber') {
      ring.position.set(16, 8, 10).applyMatrix4(group.matrixWorld)
      ring.quaternion.copy(group.quaternion)
      ring.scale.copy(group.scale).multiplyScalar(0.95)
    } else if (t === 'light_source') {
      ring.position.set(59, 23, 4).applyMatrix4(group.matrixWorld)
      ring.quaternion.copy(group.quaternion)
      ring.scale.copy(group.scale).multiplyScalar(0.85)
    } else if (t === 'ir_object') {
      ring.position.set(57, 4, 4).applyMatrix4(group.matrixWorld)
      ring.quaternion.copy(group.quaternion)
      ring.scale.copy(group.scale).multiplyScalar(0.85)
    }
  }
  const envMountPoint = {
    light_source: new THREE.Vector3(59, 23, 0),
    climate_chamber: new THREE.Vector3(16, 8, 25),
    ir_object: new THREE.Vector3(57, 4, 0),
  }
  function targetAt(clientX, clientY, type) {
    const { ray } = controlRay({ clientX, clientY })
    let result = null
    let nearest = Infinity
    for (const [unit, {model}] of models) {
      if (type === 'pump_host') {
        if (unit.type !== 'pot' && unit.type !== 'tank' && unit.type !== 'storage_tank') continue
      } else if (Array.isArray(type)) {
        if (!type.includes(unit.type)) continue
      } else if (unit.type !== type) {
        continue
      }
      if (unit.type === 'pot' || unit.type === 'tank') {
        const isTank = unit.type === 'tank'
        const plane = isTank ? waterPlane : soilPlane
        const radius = isTank ? WATER_RADIUS + 8 : soilRadius + 16
        const matrix = model.group.matrixWorld
        const localRay = ray.clone().applyMatrix4(matrix.clone().invert())
        // Only the exposed side of the surface can accept the probe or pump.
        if (localRay.direction.z >= 0) continue
        const point = localRay.intersectPlane(plane, new THREE.Vector3())
        if (!point || Math.hypot(point.x, point.y) > radius) continue
        const distance = point.applyMatrix4(matrix).distanceToSquared(ray.origin)
        if (distance < nearest) {
          result = unit
          nearest = distance
        }
      } else if (unit.type === 'storage_tank') {
        const box = new THREE.Box3().setFromObject(model.group)
        box.expandByScalar(24)
        const hit = ray.intersectBox(box, new THREE.Vector3())
        if (!hit) continue
        const distance = hit.distanceToSquared(ray.origin)
        if (distance < nearest) {
          result = unit
          nearest = distance
        }
      } else {
        const box = new THREE.Box3().setFromObject(model.group)
        const mount = envMountPoint[unit.type]
        if (mount) box.expandByPoint(mount.clone().applyMatrix4(model.group.matrixWorld))
        box.expandByScalar(22)
        const hit = ray.intersectBox(box, new THREE.Vector3())
        if (!hit) continue
        const distance = hit.distanceToSquared(ray.origin)
        if (distance < nearest) {
          result = unit
          nearest = distance
        }
      }
    }
    return result
  }
  // Rebase the elevated probe onto the work plane when it is dragged out.
  function probePosition(unit) {
    const screen = project(models.get(unit).model.group.position)
    const p = unproject(screen.x, screen.y, 0)
    const visual = unit.visual
    return {
      left: p.x - visual.offsetLeft - visual.clientWidth / 2,
      top: p.y - visual.offsetTop - visual.clientHeight / 2,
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
    const unitOf = hit => {
      for (let node = hit.object; node?.visible; node = node.parent) {
        if (roots.has(node)) return roots.get(node)
      }
      return null
    }
    let firstHit = null
    for (const hit of ray.intersectObjects([...roots.keys()])) {
      const hitUnit = unitOf(hit)
      if (!hitUnit) continue
      if (!firstHit) firstHit = hitUnit
      // Allow grabbing a submerged/docked water pump or mounted device directly through translucent tank glass/water or pot leaves.
      if (hitUnit.type === 'water_pump' && (hitUnit.dockedTank === firstHit || hitUnit.dockedPot === firstHit)) {
        return hitUnit
      }
      if (hitUnit.mountedOnStorageTank === firstHit) {
        return hitUnit
      }
      if (hitUnit !== firstHit) break
    }
    if (firstHit) return firstHit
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
    const model = buildLabModel(unit.type, unit.boardId)
    const { group } = model
    scene.add(group)
    const board = unit.type === 'board'
    const pot = unit.type === 'pot'
    const freeRotation = group.quaternion.clone()
    // Keep the same scale for the PrinceBot module family, limited by the card bounds.
    const moduleScale = 2.85
    const size = board ? new THREE.Vector3(250, 180, 24) : (model.size ?? new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3()))
    let update, origin, width, height
    function layout() {
      const el = unit.element
      width = element.clientWidth
      height = element.clientHeight
      const x = el.offsetLeft + (board ? 0 : element.offsetLeft + width / 2)
      const y = el.offsetTop + (board ? 0 : element.offsetTop + height / 2)
      const fit = Math.min(width / size.x, height / size.y) * (board ? .88 : .93)
      const holder = unit.type === 'soil01' && models.get(unit.boundPot)?.model.group
      const scale = el.classList.contains('webgl-part-unit') ? Math.min(moduleScale, fit) : fit
      const tank = models.get(unit.boundTank)?.model.group
      const lightHolder = unit.type === 'ldr01' ? models.get(unit.boundLightSource)?.model.group : null
      const climateHolder = (unit.type === 'dht11' || unit.type === 'sensor') ? models.get(unit.boundClimateChamber)?.model.group : null
      const irHolder = unit.type === 'ir_sensor' ? models.get(unit.boundIrTarget)?.model.group : null
      const pumpPotHolder = unit.type === 'water_pump' ? models.get(unit.dockedPot)?.model.group : null
      const pumpTankHolder = unit.type === 'water_pump' ? models.get(unit.dockedTank)?.model.group : null
      const storageHolder = unit.mountedOnStorageTank ? models.get(unit.mountedOnStorageTank)?.model.group : null
      group.scale.setScalar(pot ? 1.3 : (unit.type === 'tank' || unit.type === 'storage_tank' || unit.type === 'home') ? 1 : scale)
      if (tank) {
        // Anchor the stainless tip under water and leave the JST plug above the rim.
        group.quaternion.copy(tank.quaternion).multiply(waterRotation)
        group.position.set(40, 0, 52).applyMatrix4(tank.matrixWorld)
        group.translateX(-31 * scale)
      } else if (holder) {
        group.quaternion.copy(holder.quaternion).multiply(insertRotation)
        group.position.copy(insertAt).applyMatrix4(holder.matrixWorld)
        // Six units along the tines sit at the surface. The head stays exposed.
        group.translateX(-6 * scale)
      } else if (pumpPotHolder) {
        group.quaternion.copy(pumpPotHolder.quaternion).multiply(potPumpRotation)
        group.scale.setScalar(Math.min(scale, pumpPotHolder.scale.x * 1.48))
        group.position.copy(potPumpAt).applyMatrix4(pumpPotHolder.matrixWorld)
      } else if (pumpTankHolder) {
        const isStorage = unit.dockedTank?.type === 'storage_tank'
        group.quaternion.copy(pumpTankHolder.quaternion).multiply(tankPumpRotation)
        group.scale.setScalar(Math.min(scale, pumpTankHolder.scale.x * 1.38))
        group.position.copy(isStorage ? storageTankPumpAt : tankPumpAt).applyMatrix4(pumpTankHolder.matrixWorld)
      } else if (storageHolder) {
        const spec = getStorageTankMountSpec(unit.type, unit.storageMountSlot ?? 0)
        group.quaternion.copy(storageHolder.quaternion).multiply(spec.quaternion)
        group.scale.setScalar(Math.min(scale, storageHolder.scale.x * spec.scaleFactor))
        group.position.copy(spec.position).applyMatrix4(storageHolder.matrixWorld)
        if (spec.translateX) group.translateX(spec.translateX * group.scale.x)
      } else if (lightHolder) {
        group.quaternion.copy(lightHolder.quaternion)
        group.scale.setScalar(lightHolder.scale.x * 2)
        group.position.set(59, 23, 0).applyMatrix4(lightHolder.matrixWorld)
      } else if (climateHolder) {
        group.quaternion.copy(climateHolder.quaternion)
        // Keep DHT11/DHT22 inside the transparent chamber dock, above the
        // base and clear of the JST connector and the built-in name area.
        group.scale.setScalar(Math.min(scale, climateHolder.scale.x * (unit.type === 'sensor' ? .56 : 1.05)))
        group.position.set(16, 8, 25).applyMatrix4(climateHolder.matrixWorld)
      } else if (irHolder) {
        group.quaternion.copy(irHolder.quaternion)
        group.scale.setScalar(irHolder.scale.x * 1.16)
        group.position.set(57, 4, 0).applyMatrix4(irHolder.matrixWorld)
      } else {
        group.quaternion.copy(freeRotation)
        group.position.set(x, -y, 0)
      }
      group.updateMatrixWorld(true)
      if (unit === highlightedTarget) positionRing(group)
      origin = project(group.position)
      el.style.translate = (origin.x - x) + 'px ' + (origin.y - y) + 'px'
      update?.()
    }
    models.set(unit, { model, layout })
    model.onReady?.(() => {
      layout()
      invalidate()
    })
    function local(point) {
      const p = project(point)
      return { x:p.x - origin.x + width / 2, y:p.y - origin.y + height / 2 }
    }
    return {
      setRotation(pitch, yaw, roll = 0) {
        freeRotation.setFromEuler(new THREE.Euler(...[pitch, yaw, -roll].map(THREE.MathUtils.degToRad)))
        if (origin) layout()
        if (pumpStreamPairs.length) syncPumpStreams()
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
      setSupplied(value) { model.setSupplied(value); invalidate() },
      setUsbConnected(value) { model.setUsbConnected(value); invalidate() },
      setOledLines(lines) { model.setOledLines(lines); invalidate() },
      setBoardCallbacks(callbacks) { model.setBoardCallbacks(callbacks); invalidate() },
      setKnobValue(value) { model.setKnobValue?.(value); invalidate() },
      getHardwareState() { return model.getHardwareState() },
      pressControl(name, ray) { model.pressControl(name, ray); invalidate() },
      releaseControl(name) { model.releaseControl(name); invalidate() },
      dispose() {
        if (highlightedTarget === unit) highlightTarget(null)
        models.delete(unit)
        scene.remove(group)
        model.dispose()
        syncPumpStreams()
        invalidate()
      },
    }
  }
  function sync(connections, selected, preview, shorts) {
    if (contextLost) return
    if (!resize()) return
    const { pitch, yaw } = getOrbit()
    camera.rotation.set(Number.isFinite(pitch) ? pitch : 0.72, 0, Number.isFinite(yaw) ? yaw : 0, 'ZXY')
    camera.position.set(0,0,3600).applyQuaternion(camera.quaternion).add(center)
    // Do not apply cameraScale here: CSS transforms the shared #world once.
    camera.left = -center.x
    camera.top = -center.y
    camera.right = center.x
    camera.bottom = center.y
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // A saved sensor may precede its pot in insertion order.
    for (const [unit, entry] of models) if (isEnvironment(unit)) entry.layout()
    for (const [unit, entry] of models) if (!isEnvironment(unit)) entry.layout()
    const obstacles = [...models.values()]
      .filter(({ model }) => model.tallBlocks?.length)
      .map(({ model }) => ({ matrix: model.group.matrixWorld, blocks: model.tallBlocks }))
    wires.update(connections, selected, pinSocket, preview && {...preview, b:waypoint(preview.b)}, shorts, obstacles)
    syncPumpStreams()
    // Camera, pins and hotspots are now projected in this same frame.
    render()
  }
  function resume() {
    if (!resize()) return false
    invalidate()
    return true
  }
  const waypoint = p => new THREE.Vector3(p.x,-p.y,12)
  return { createUnit, pick, targetAt, highlightTarget, probePosition, setPumpStreams, sync, resize, render, invalidate, resume, unproject, projectPlane: (x,y) => project(new THREE.Vector3(x,-y,0)),
    pinOnPlane(pin) {
      const p = pinPosition(pin)
      return { x:p.x, y:-p.y }
    },
    projectWaypoint: p => project(waypoint(p)),
    path: i => wires.path(i).map(project),
    mid(i,j) { const p = wires.mid(i,j); return p && project(p) },
  }
}
