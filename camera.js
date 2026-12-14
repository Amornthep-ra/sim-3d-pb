const world = document.getElementById('world')
const surface = world.closest('.world-wrap')
const minScale = 0.15
const maxScale = 4
const initialPitch = -0.34
const initialYaw = 0.24
let pitch = initialPitch
let yaw = initialYaw
const wrapAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
let topView = false
let scale = 1
let panX = 0
let panY = 0
let drag = null
let onViewChange = () => {}

export function cameraScale() {
  return scale
}

export function getCameraState() {
  return {panX, panY, scale, pitch, yaw, topView}
}

export function getOrbit() {
  return topView ? {pitch: 0, yaw: 0} : {pitch, yaw}
}

export function setTopView(active) {
  if (active === topView) return
  topView = active
  onViewChange()
}

function resetSurfaceScroll() {
  surface.scrollLeft = 0
  surface.scrollTop = 0
}

export function isValidCameraState(state) {
  return state && Number.isFinite(state.panX) && Number.isFinite(state.panY) &&
    Number.isFinite(state.scale) && state.scale >= minScale && state.scale <= maxScale &&
    (state.pitch === undefined || (Number.isFinite(state.pitch) && Math.abs(state.pitch) <= Math.PI + 1e-6)) &&
    (state.yaw === undefined || (Number.isFinite(state.yaw) && Math.abs(state.yaw) <= Math.PI + 1e-6)) &&
    (state.topView === undefined || typeof state.topView === 'boolean')
}

function applyCameraState(state) {
  panX = state.panX
  panY = state.panY
  scale = state.scale
  pitch = state.pitch ?? initialPitch
  yaw = state.yaw ?? initialYaw
  topView = state.topView ?? false
  updateView()
}

function currentVisibleWorldBounds() {
  const viewBounds = surface.getBoundingClientRect()
  const worldBounds = world.getBoundingClientRect()
  return {
    left: Math.max(0, (viewBounds.left - worldBounds.left) / scale),
    top: Math.max(0, (viewBounds.top - worldBounds.top) / scale),
    right: Math.min(world.clientWidth, (viewBounds.right - worldBounds.left) / scale),
    bottom: Math.min(world.clientHeight, (viewBounds.bottom - worldBounds.top) / scale),
  }
}

export function visibleWorldBounds() {
  resetSurfaceScroll()
  let bounds = currentVisibleWorldBounds()
  if (bounds.right <= bounds.left || bounds.bottom <= bounds.top) {
    centerView()
    bounds = currentVisibleWorldBounds()
  }
  return bounds
}

export function handActive() {
  return surface.classList.contains('hand-mode')
}

export function orbitActive() {
  return surface.classList.contains('orbit-mode')
}

function setToolMode(mode) {
  if (drag) {
    try {
      if (surface.hasPointerCapture(drag.id)) surface.releasePointerCapture(drag.id)
    } catch {}
  }
  drag = null
  surface.classList.remove('panning', 'orbiting')
  surface.classList.toggle('hand-mode', mode === 'hand')
  surface.classList.toggle('orbit-mode', mode === 'orbit')
  document.getElementById('tool-select')?.setAttribute('aria-pressed', String(mode === 'select'))
  document.getElementById('tool-hand')?.setAttribute('aria-pressed', String(mode === 'hand'))
  document.getElementById('tool-orbit')?.setAttribute('aria-pressed', String(mode === 'orbit'))
}

export function selectMode() {
  setToolMode('select')
}

function updateView() {
  resetSurfaceScroll()
  world.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`
}

function centerView() {
  scale = 1
  panX = 0
  panY = 0
  updateView()

  const viewBounds = surface.getBoundingClientRect()
  const worldBounds = world.getBoundingClientRect()
  panX = viewBounds.left + viewBounds.width / 2 - (worldBounds.left + worldBounds.width / 2)
  panY = viewBounds.top + viewBounds.height / 2 - (worldBounds.top + worldBounds.height / 2)
  updateView()
}

export function resetCamera() {
  pitch = initialPitch
  yaw = initialYaw
  topView = false
  centerView()
  onViewChange()
}

export function zoomOutCamera() {
  if (scale <= minScale) return false
  const bounds = surface.getBoundingClientRect()
  zoom(0.8, {
    clientX: bounds.left + bounds.width / 2,
    clientY: bounds.top + bounds.height / 2,
  })
  onViewChange()
  return true
}

function zoom(factor, point) {
  const next = Math.min(maxScale, Math.max(minScale, scale * factor))
  const current = world.getBoundingClientRect()
  const x = point.clientX
  const y = point.clientY
  panX += (x - current.left) * (1 - next / scale)
  panY += (y - current.top) * (1 - next / scale)
  scale = next
  updateView()
}

export function initCamera(onChange, startMove, initialState = null, onCameraChange = () => {}, canDragOrbit = () => false) {
  resetSurfaceScroll()
  const restoreInitialState = isValidCameraState(initialState)
  onViewChange = onCameraChange
  if (restoreInitialState) applyCameraState(initialState)
  const tools = document.createElement('div')
  tools.className = 'camera-tools'
  tools.setAttribute('role', 'group')
  tools.setAttribute('aria-label', 'เครื่องมือพื้นที่ต่อวงจร')
  function addButton(id, label, action, path) {
    const button = document.createElement('button')
    button.id = id
    button.type = 'button'
    button.title = label
    button.setAttribute('aria-label', label)
    if (path) {
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
    }
    button.addEventListener('click', action)
    tools.append(button)
  }
  addButton('tool-select', 'เลือกอุปกรณ์และต่อสาย (คลิกขวาลากเพื่อหมุนฉาก 3D)', () => { setToolMode('select'); onChange() }, 'M4 3l16 10-7 1 4 6-3 2-4-7-5 5z')
  addButton('tool-hand', 'ลากอุปกรณ์เพื่อย้าย · ลากพื้นเพื่อเลื่อน · คลิกขวาลากเพื่อหมุนฉาก · ล้อเมาส์เพื่อซูม', () => { setToolMode('hand'); onChange() },
    'M7 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-13 4l-4-6c-1-2 1-3 3-2l2 2Z')
  addButton('tool-orbit', 'หมุนมุมมอง 3D (ลากซ้ายเพื่อหมุนฉากรอบทิศ · ล้อเมาส์เพื่อซูม)', () => { setToolMode('orbit'); onChange() },
    'M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5M12 7v5l3 2')
  addButton('tool-reset', 'คืนมุมมอง 3D และจัดกึ่งกลาง', resetCamera,
    'M12 3v4m0 10v4M3 12h4m10 0h4M6.3 6.3l2.8 2.8m5.8 5.8 2.8 2.8m0-11.4-2.8 2.8m-5.8 5.8-2.8 2.8')
  surface.append(tools)
  selectMode()
  updateView()

  const initialViewObserver = new ResizeObserver(() => {
    const bounds = surface.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    if (restoreInitialState) applyCameraState(initialState)
    else centerView()
    initialViewObserver.disconnect()
    onViewChange()
  })
  initialViewObserver.observe(surface)

  surface.addEventListener('wheel', event => {
    const canZoom = handActive() || orbitActive() || event.ctrlKey
    if (!canZoom || !(event.deltaX || event.deltaY)) return
    event.preventDefault()
    event.stopPropagation()
    if (!event.ctrlKey && !orbitActive() && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      panX -= event.deltaX
      panY -= event.deltaY
      updateView()
      onViewChange()
      return
    }
    const delta = event.deltaMode === 0 ? event.deltaY : event.deltaY * 16
    zoom(Math.exp(-Math.max(-250, Math.min(250, delta)) * 0.002), event)
    onViewChange()
  }, {capture:true, passive:false})

  let suppressContextMenu = false
  surface.addEventListener('contextmenu', event => {
    if ((handActive() || orbitActive() || suppressContextMenu) && !tools.contains(event.target)) {
      event.preventDefault()
      suppressContextMenu = false
    }
  })
  surface.addEventListener('pointerdown', event => {
    if (tools.contains(event.target)) return
    if (event.target.closest('.rotate-gizmo') && event.button === 0 && !event.altKey) return
    if (drag) return

    const wantDirectOrbit =
      (orbitActive() && (event.button === 0 || event.button === 2)) ||
      event.button === 1 ||
      (event.button === 0 && event.altKey) ||
      (event.button === 2 && (handActive() || !event.target.closest('button, input, select')))
    const wantDeferredOrbit =
      !wantDirectOrbit && !handActive() && !orbitActive() && event.button === 0 && canDragOrbit(event)

    if (wantDirectOrbit || wantDeferredOrbit) {
      // Allow quick click (without dragging) to still select/deselect or cancel pending wire
      const deferPrevent = wantDeferredOrbit || (event.button === 2 && !handActive() && !orbitActive())
      if (!deferPrevent) {
        event.stopPropagation()
        event.preventDefault()
        surface.setPointerCapture(event.pointerId)
        surface.classList.add('orbiting')
      }
      drag = { id: event.pointerId, button: event.button, x: event.clientX, y: event.clientY, pan: false, moved: !deferPrevent }
      return
    }

    if (!handActive()) return
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    if (startMove(event)) return
    surface.setPointerCapture(event.pointerId)
    drag = { id: event.pointerId, button: event.button, x: event.clientX, y: event.clientY, pan: true, moved: true }
    surface.classList.add('panning')
  }, true)
  window.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    if (!drag.moved) {
      drag.moved = true
      if (drag.button === 2) suppressContextMenu = true
      try { surface.setPointerCapture(event.pointerId) } catch {}
      surface.classList.add('orbiting')
    }
    drag.x = event.clientX
    drag.y = event.clientY
    if (drag.pan) {
      panX += dx
      panY += dy
      updateView()
    } else {
      if (topView) topView = false
      const dir = Math.cos(pitch) < 0 ? -1 : 1
      yaw = wrapAngle(yaw - dx * 0.0085 * dir)
      pitch = wrapAngle(pitch - dy * 0.0085)
    }
    onViewChange()
  })
  function finishPan(event) {
    if (drag?.id !== event.pointerId) return
    if (drag.moved && !drag.pan && drag.button === 2) suppressContextMenu = true
    try {
      if (surface.hasPointerCapture(event.pointerId)) surface.releasePointerCapture(event.pointerId)
    } catch {}
    drag = null
    surface.classList.remove('panning', 'orbiting')
  }
  window.addEventListener('pointerup', finishPan)
  window.addEventListener('pointercancel', finishPan)
  surface.addEventListener('lostpointercapture', finishPan)
  surface.addEventListener('click', event => {
    if ((surface.classList.contains('hand-mode') || surface.classList.contains('orbit-mode')) && !tools.contains(event.target) && !event.target.closest('.rotate-gizmo')) {
      event.stopPropagation()
    }
  }, true)
}
