const world = document.getElementById('world')
const surface = world.closest('.world-wrap')
const minScale = 0.15
const maxScale = 4
const initialPitch = 0.35
const maxPitch = Math.PI * 5 / 12
let pitch = initialPitch
let yaw = 0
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
    (state.pitch === undefined || (Number.isFinite(state.pitch) && Math.abs(state.pitch) <= maxPitch)) &&
    (state.yaw === undefined || (Number.isFinite(state.yaw) && Math.abs(state.yaw) <= Math.PI)) &&
    (state.topView === undefined || typeof state.topView === 'boolean')
}

function applyCameraState(state) {
  panX = state.panX
  panY = state.panY
  scale = state.scale
  pitch = state.pitch ?? initialPitch
  yaw = state.yaw ?? 0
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

function setHand(active) {
  if (drag) surface.releasePointerCapture(drag.id)
  drag = null
  surface.classList.remove('panning')
  surface.classList.toggle('hand-mode', active)
  document.getElementById('tool-hand').setAttribute('aria-pressed', active)
  document.getElementById('tool-select').setAttribute('aria-pressed', !active)
}

export function selectMode() {
  setHand(false)
}

function updateZoomControls() {
  const zoomInBtn = document.getElementById('tool-zoom-in')
  const zoomOutBtn = document.getElementById('tool-zoom-out')
  const zoomLabel = document.getElementById('camera-zoom-pct')
  if (zoomInBtn) zoomInBtn.disabled = scale >= maxScale - 1e-6
  if (zoomOutBtn) zoomOutBtn.disabled = scale <= minScale + 1e-6
  if (zoomLabel) {
    const pct = Math.round(scale * 100)
    zoomLabel.textContent = `${pct}%`
    zoomLabel.title = `ระดับซูมปัจจุบัน ${pct}%`
  }
}

function updateView() {
  resetSurfaceScroll()
  world.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`
  const gridStep = Math.max(10, 16 * scale)
  surface.style.backgroundSize = `${gridStep}px ${gridStep}px`
  surface.style.backgroundPosition = `${panX}px ${panY}px`
  updateZoomControls()
}

function centerView(targets) {
  panX = 0
  panY = 0
  updateView()

  const viewBounds = surface.getBoundingClientRect()
  const board = world.querySelector('.board-unit')
  // Frame environment models alongside the board, including after a resize or reload.
  const hosts = [...world.querySelectorAll('.pot-unit, .tank-unit, .climate-chamber-unit, .scenario-unit, [data-part=light_source], [data-part=relay01], [data-part=mini_fan], .basic-unit')]
  const framed = targets ?? (board && hosts.length ? [board, ...hosts] : null)
  const bounds = () => {
    const rects = framed.map(el => el.getBoundingClientRect())
    const left = Math.min(...rects.map(r => r.left))
    const top = Math.min(...rects.map(r => r.top))
    return { left, top, width: Math.max(...rects.map(r => r.right)) - left,
      height: Math.max(...rects.map(r => r.bottom)) - top }
  }
  const group = framed ? bounds() : null
  const boardWidth = group ? group.width / scale : board?.offsetWidth || 250
  const boardHeight = group ? group.height / scale : board?.offsetHeight || 180
  const bottomReserve = 72
  const horizontalPadding = 56
  const verticalPadding = 56
  const availableWidth = Math.max(200, viewBounds.width - horizontalPadding)
  const availableHeight = Math.max(180, viewBounds.height - bottomReserve - verticalPadding)
  const fitScale = Math.min(
    availableWidth / boardWidth,
    availableHeight / boardHeight,
    maxScale,
  )
  scale = Math.max(minScale, fitScale * (group ? 0.88 : 0.72))
  updateView()

  const boardRect = group ? bounds() : board?.getBoundingClientRect()
  if (boardRect) {
    panX += viewBounds.left + viewBounds.width / 2 - (boardRect.left + boardRect.width / 2)
    panY += viewBounds.top + viewBounds.height / 2 - (boardRect.top + boardRect.height / 2)
  } else {
    const worldRect = world.getBoundingClientRect()
    panX += viewBounds.left + viewBounds.width / 2 - (worldRect.left + worldRect.width / 2)
    panY += viewBounds.top + viewBounds.height / 2 - (worldRect.top + worldRect.height / 2)
  }
  updateView()
}

export function fitView(targets) {
  centerView(targets)
  onViewChange()
}

export function resetCamera() {
  topView = false
  pitch = initialPitch
  yaw = 0
  centerView()
  onViewChange()
}

export function zoomInCamera() {
  if (scale >= maxScale - 1e-6) return false
  const bounds = surface.getBoundingClientRect()
  zoom(1.2, {
    clientX: bounds.left + bounds.width / 2,
    clientY: bounds.top + bounds.height / 2,
  })
  onViewChange()
  return true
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

export function initCamera(onChange, startMove, initialState = null, onCameraChange = () => {}, onReset = () => {}) {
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
  addButton('tool-select', 'เลือกอุปกรณ์และต่อสาย (ล็อกการหมุนบอร์ด)', () => { selectMode(); onChange() }, 'M4 3l16 10-7 1 4 6-3 2-4-7-5 5z')
  addButton('tool-hand', 'เลื่อนฉาก · ลากย้ายอุปกรณ์ · หมุนบอร์ด 360°', () => { setHand(true); onChange() },
    'M7 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-13 4l-4-6c-1-2 1-3 3-2l2 2Z')
  addButton('tool-reset', 'รีเซ็ตมุมกล้องและจัดบอร์ดให้ตรงกลาง', () => {
    resetCamera()
    onReset()
  }, 'M12 3v4m0 10v4M3 12h4m10 0h4M6.3 6.3l2.8 2.8m5.8 5.8 2.8 2.8m0-11.4-2.8 2.8m-5.8 5.8-2.8 2.8')
  addButton('tool-zoom-out', 'ซูมออก (-)', zoomOutCamera, 'M5 12h14')
  const zoomPct = document.createElement('span')
  zoomPct.id = 'camera-zoom-pct'
  zoomPct.className = 'camera-zoom-pct'
  zoomPct.setAttribute('aria-live', 'polite')
  tools.append(zoomPct)
  addButton('tool-zoom-in', 'ซูมเข้า (+)', zoomInCamera, 'M12 5v14M5 12h14')
  ;(surface.querySelector('#camera-dock-slot') || surface).append(tools)
  selectMode()
  updateView()

  const initialViewObserver = new ResizeObserver(() => {
    const bounds = surface.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    centerView()
    initialViewObserver.disconnect()
    onViewChange()
  })
  initialViewObserver.observe(surface)

  let resizeFitTimer = null
  window.addEventListener('resize', () => {
    clearTimeout(resizeFitTimer)
    resizeFitTimer = setTimeout(() => {
      centerView()
      onViewChange()
    }, 180)
  })

  surface.addEventListener('wheel', event => {
    if (!(event.deltaX || event.deltaY)) return
    event.preventDefault()
    event.stopPropagation()
    if (!event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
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

  const inUiChrome = target => tools.contains(target) || Boolean(target?.closest?.('.lab-dock, .context-bar, .missions-panel, .nkp-knob-popup'))
  surface.addEventListener('contextmenu', event => {
    if (handActive() && !inUiChrome(event.target)) event.preventDefault()
  })
  surface.addEventListener('pointerdown', event => {
    if (inUiChrome(event.target)) return
    if (event.target.closest('.rotate-gizmo') && event.button === 0) return
    if (!handActive()) {
      if (event.button !== 0 || drag) return
      if (world.classList.contains('wiring-active')) return
      if (event.target.closest('.pin, .unit, .model-control, button, #wires path, #wires circle, .wire-waypoint, .wire-mid-handle, [data-index]')) return
      surface.setPointerCapture(event.pointerId)
      drag = {id:event.pointerId, x:event.clientX, y:event.clientY, pan:true}
      surface.classList.add('panning')
      return
    }
    if ((event.button !== 0 && event.button !== 2) || drag) return
    event.stopPropagation()
    event.preventDefault()
    if (event.button === 0 && startMove(event)) return
    if (event.button === 2 && topView) {
      topView = false
      onViewChange()
    }
    surface.setPointerCapture(event.pointerId)
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, pan:event.button === 0}
    surface.classList.add('panning')
  }, true)
  surface.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    drag.x = event.clientX
    drag.y = event.clientY
    if (drag.pan) {
      panX += dx
      panY += dy
      updateView()
    } else {
      const angle = yaw - dx * 0.008
      yaw = Math.atan2(Math.sin(angle), Math.cos(angle))
      pitch = Math.max(-maxPitch, Math.min(maxPitch, pitch + dy * 0.008))
    }
    onViewChange()
  })
  function finishPan(event) {
    if (drag?.id !== event.pointerId) return
    drag = null
    surface.classList.remove('panning')
  }
  surface.addEventListener('pointerup', finishPan)
  surface.addEventListener('pointercancel', finishPan)
  surface.addEventListener('lostpointercapture', finishPan)
  surface.addEventListener('click', event => {
    if (surface.classList.contains('hand-mode') && !inUiChrome(event.target) && !event.target.closest('.rotate-gizmo')) {
      event.stopPropagation()
    }
  }, true)
}
