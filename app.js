import {
  initCamera, cameraScale, visibleWorldBounds, getCameraState, isValidCameraState,
  resetCamera, zoomOutCamera, selectMode, handActive,
} from './camera.js'
import {initFold} from './fold.js'
import { nkpBoard, nkpSockets } from './nkp-board.js'
import { drawNkp } from './nkp-model.js'
import { createNkp3d } from './nkp-three.js'

const $ = id => document.getElementById(id)
const boards = [nkpBoard]
let activeBoard = 0
let openedBoard = -1
let activeBoardView = null
const cards = boards.map((board, index) => {
  const button = document.createElement('button')
  button.className = 'card'
  button.type = 'button'
  button.innerHTML = `<span class="board-art"><span class="card-check" aria-hidden="true">✓</span><canvas aria-hidden="true"></canvas></span><span class="card-caption"><strong>${board.title}</strong><small>${board.chip}</small></span>`
  drawNkp(button.querySelector('canvas'))
  button.onclick = () => selectBoard(index)
  $('cards').append(button)
  return button
})
function selectBoard(index) {
  activeBoard = index
  cards.forEach((card,i) => card.setAttribute('aria-pressed',i===index))
  const board = boards[index]
  const list = Object.entries(board.pins).map(([pin, role]) => `<li><b>${pin}</b><span>${role}</span></li>`).join('')
  $('board-title').textContent = board.title
  $('board-about').textContent = board.about
  $('board-specs').innerHTML = `<div><small>ไฟเลี้ยงบอร์ด</small><strong>${board.power}</strong></div><div><small>แรงดันลอจิก</small><strong>${board.logic}</strong></div>`
  $('board-pins').innerHTML = list
  $('board-pins').scrollTop = 0
  $('board-source').href = board.source
  activeBoardView?.dispose()
  activeBoardView = createModel(board)
  $('board-model').replaceChildren(activeBoardView.element)
  $('reset-board').onclick = activeBoardView.reset
  $('board-dialog').showModal()
}
$('board-dialog').addEventListener('close',() => {
  activeBoardView?.dispose()
  activeBoardView = null
})
$('start').onclick = () => {
  $('board-dialog').close()
  openLab()
}
$('guide').onclick = () => $('help').showModal()
setTimeout(() => $('welcome').remove(),1400)

const world = $('world')
const components = {
  led:{label:'LED', pins:['A','K']},
  resistor:{label:'ตัวต้านทาน 220 Ω',pins:['1','2']},
  switch:{label:'สวิตช์',pins:['1','2']},
  sensor:{label:'DHT22',pins:['VCC','DATA','NC','GND']},
  servo:{label:'Servo Motor',pins:['SIG','VCC','GND']},
  ic:{label:'IC 74HC00',pins:['1A','1B','1Y','2A','2B','2Y','GND','3Y','3A','3B','4Y','4A','4B','VCC']}
}
let units = []
let connections = []
let nextUnit = 0
let pendingPin = null
let selectedUnit = null
let selectedWire = -1
let timer = null
let running = false
let ledSafetyWarningShown = false
let modes = {}
let outputs = {}
let restoringState = false
let editorExpanded = true
let saveTimer = null
const STORAGE_KEY = 'circuit-by-prince-bot-lab-v1'

function reportPersistenceError(error) {
  console.error('Unable to access the saved circuit lab state.', error)
  $('run-state').title = 'ไม่สามารถอ่านหรือบันทึกสถานะห้องทดลองได้'
}

function validateSavedState(state) {
  if (!state || state.version !== 1 ||
      !Number.isInteger(state.openedBoard) || state.openedBoard < 0 ||
      state.openedBoard >= boards.length ||
      typeof state.code !== 'string' || state.code.length > 20000 ||
      typeof state.editorExpanded !== 'boolean' ||
      !Array.isArray(state.units) || !Array.isArray(state.connections)) {
    throw new Error('รูปแบบไฟล์วงจรไม่ถูกต้องหรือไม่รองรับ')
  }
  const camera = state.camera ?? null
  if (camera !== null && !isValidCameraState(camera)) {
    throw new Error('ตำแหน่งกล้องในไฟล์ไม่ถูกต้อง')
  }

  const ids = new Set()
  const savedUnits = state.units.map(unit => {
    if (!unit || !Number.isSafeInteger(unit.id) || unit.id < 0 || ids.has(unit.id) ||
        (unit.type !== 'board' && !Object.hasOwn(components, unit.type)) ||
        !Number.isFinite(unit.left) || !Number.isFinite(unit.top) ||
        typeof unit.closed !== 'boolean' ||
        (unit.type === 'servo' && unit.servoAngle !== undefined &&
          (!Number.isInteger(unit.servoAngle) || unit.servoAngle < 0 || unit.servoAngle > 180))) {
      throw new Error('พบข้อมูลอุปกรณ์ไม่ถูกต้อง')
    }
    ids.add(unit.id)
    return {
      id: unit.id,
      type: unit.type,
      left: unit.left,
      top: unit.top,
      closed: unit.closed,
      ...(unit.type === 'servo' ? {servoAngle: unit.servoAngle ?? 90} : {}),
    }
  })

  if (savedUnits.filter(unit => unit.type === 'board').length !== 1) {
    throw new Error('วงจรต้องมีบอร์ดหนึ่งตัว')
  }
  savedUnits.sort((a, b) => a.type === 'board' ? -1 : b.type === 'board' ? 1 : a.id - b.id)

  const pinNames = new Map(savedUnits.map(unit => [
    unit.id,
    new Set(unit.type === 'board'
      ? Object.keys(boards[state.openedBoard].pins)
      : components[unit.type].pins),
  ]))
  const savedConnections = state.connections.map(connection => {
    if (!Array.isArray(connection) || connection.length !== 2) {
      throw new Error('พบข้อมูลสายไฟไม่ถูกต้อง')
    }
    const endpoints = connection.map(endpoint => {
      if (!endpoint || !Number.isSafeInteger(endpoint.unitId) ||
          typeof endpoint.name !== 'string' ||
          !pinNames.get(endpoint.unitId)?.has(endpoint.name)) {
        throw new Error('สายไฟเชื่อมกับพินที่ไม่มีอยู่')
      }
      return {unitId: endpoint.unitId, name: endpoint.name}
    })
    if (endpoints[0].unitId === endpoints[1].unitId &&
        endpoints[0].name === endpoints[1].name) {
      throw new Error('สายไฟเชื่อมปลายเดียวกัน')
    }
    return endpoints
  })

  return {
    openedBoard: state.openedBoard,
    units: savedUnits,
    connections: savedConnections,
    code: state.code,
    editorExpanded: state.editorExpanded,
    camera,
  }
}

function readSavedState() {
  let raw
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    reportPersistenceError(error)
    return null
  }
  if (raw === null) return null
  try {
    return validateSavedState(JSON.parse(raw))
  } catch (error) {
    reportPersistenceError(error)
    return null
  }
}

function serializeState() {
  return {
    version: 1,
    openedBoard,
    units: units.map(unit => ({
      id: unit.id,
      type: unit.type,
      left: unit.element.offsetLeft,
      top: unit.element.offsetTop,
      closed: unit.closed,
      ...(unit.type === 'servo' ? {servoAngle: unit.servoAngle} : {}),
    })),
    connections: connections.map(([a, b]) => [
      {unitId: a.unit.id, name: a.name},
      {unitId: b.unit.id, name: b.name},
    ]),
    code: $('code').value,
    editorExpanded,
    camera: getCameraState(),
  }
}

function saveState() {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  const state = serializeState()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    reportPersistenceError(error)
  }
}

function scheduleSave() {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveState, 180)
}

function clearSavedState() {
  clearTimeout(saveTimer)
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (error) {
    reportPersistenceError(error)
  }
}

window.addEventListener('pagehide', saveState)

function openLab(restoredState = null) {
  const board = boards[activeBoard]
  const isNewLab = openedBoard !== activeBoard
  if (isNewLab) {
    units.forEach(unit => {
      unit.model.dispose()
      unit.element.remove()
    })
    units = []
    connections = []
    openedBoard = activeBoard
    clearSelection()
    nextUnit = 0
  }
  $('lab-board').textContent = board.title
  $('picker').hidden = true
  $('lab').hidden = false

  if (isNewLab) {
    if (!restoredState) resetCamera()
    if (restoredState) {
      for (const savedUnit of restoredState.units) addUnit(savedUnit.type, savedUnit)
      nextUnit = Math.max(...units.map(unit => unit.id)) + 1
      const unitsById = new Map(units.map(unit => [unit.id, unit]))
      connections = restoredState.connections.map(([a, b]) => {
        const first = unitsById.get(a.unitId)?.pins[a.name]
        const second = unitsById.get(b.unitId)?.pins[b.name]
        if (!first || !second) throw new Error('Unable to restore a wire to its saved pins.')
        return [first, second]
      })
      $('code').value = restoredState.code
    } else {
      addUnit('board')
      $('code').value = `void setup() {
  pinMode(${board.blink}, OUTPUT);
}

void loop() {
  digitalWrite(${board.blink}, HIGH);
  delay(500);
  digitalWrite(${board.blink}, LOW);
  delay(500);
}`
    }
    $('code').dispatchEvent(new Event('input'))
    $('console').textContent = 'ต่อ LED ผ่านตัวต้านทานเข้ากับ ' + board.prefix + board.blink + ' และ GND แล้วกด Run'
    renderSignals()
  }
  window.scrollTo(0,0)
  drawWires()
  $('run').focus()
  if (!restoringState) saveState()
}
$('back').onclick = () => {
  stop()
  cancelPin()
  $('lab').hidden = true
  $('picker').hidden = false
  clearSavedState()
  openedBoard = -1
  cards[activeBoard].focus()
}
$('view-toggle').onclick = event => {
  const tilted = world.classList.toggle('tilted')
  event.currentTarget.textContent = tilted ? 'มุมมอง 3D' : 'มุมมองด้านบน'
  event.currentTarget.setAttribute('aria-pressed',tilted)
  drawWires()
}
$('wire-toggle').onclick = () => {
  selectMode()
  $('part-buttons').parentElement.open = false
  if ($('wire-toggle').getAttribute('aria-pressed') === 'true') {
    cancelPin()
  } else {
    $('wire-toggle').setAttribute('aria-pressed','true')
    $('circuit-tip').textContent = 'เลือกพินต้นทางและพินปลายทาง'
  }
}
for (const [type,part] of Object.entries(components)) {
  const button = document.createElement('button')
  button.className = 'outline'
  button.textContent = '+ ' + part.label
  button.onclick = () => {
    selectMode()
    cancelPin()
    const unit = addUnit(type)
    renderSignals()
    $('part-buttons').parentElement.open = false
    unit.visual.focus({preventScroll:true})
  }
  $('part-buttons').append(button)
}
function attachBoardPins(unit,board) {
  const overlay = unit.visual.querySelector('.model-object')
  for (const {name,x,y,z = 8} of nkpSockets()) {
    const pin = document.createElement('button')
    pin.className = 'pin board-pin'
    pin.dataset.name = name
    pin.type = 'button'
    pin.textContent = name
    pin.setAttribute('aria-label', board.title + ' ' + name)
    pin.title = name + ' · ' + board.pins[name]
    pin.style.transform = 'translate(-50%,-50%)'
    const socket = {unit,name,element:pin,x,y,z}
    unit.pins[name] ??= socket
    unit.sockets.push(socket)
    pin.onclick = () => connect(socket)
    overlay.append(pin)
  }
  unit.model.setOnUpdate(() => {
    for (const socket of unit.sockets) {
      const position = unit.model.projectPoint(socket)
      socket.element.style.left = position.x + 'px'
      socket.element.style.top = position.y + 'px'
    }
    if (unit.element.isConnected) drawWires()
  })
}

function updateServoDisplay(unit) {
  unit.servoArm.style.transform = `translate3d(0,-16px,23px) rotateZ(${unit.servoAngle}deg)`
  unit.servoAngleLabel.textContent = `${unit.servoAngle}°`
}

function setServoAngle(unit, angle) {
  unit.servoAngle = Math.max(0, Math.min(180, angle))
  updateServoDisplay(unit)
  scheduleSave()
}

function placeUnitInView(unit, zoomOutAttempts = 0) {
  const bounds = visibleWorldBounds()
  const zoom = cameraScale()
  const width = unit.element.offsetWidth
  const height = unit.element.offsetHeight
  const gap = 20 / zoom
  const worldMaxLeft = Math.max(0, world.clientWidth - width)
  const worldMaxTop = Math.max(0, world.clientHeight - height)
  const requestedMinLeft = Math.max(0, bounds.left + gap)
  const requestedMaxLeft = Math.min(worldMaxLeft, bounds.right - width - gap)
  const requestedMinTop = Math.max(0, bounds.top + gap)
  const requestedMaxTop = Math.min(worldMaxTop, bounds.bottom - height - gap)
  const centerX = (bounds.left + bounds.right) / 2
  const centerY = (bounds.top + bounds.bottom) / 2
  const minLeft = requestedMinLeft <= requestedMaxLeft
    ? requestedMinLeft
    : Math.max(0, Math.min(worldMaxLeft, centerX - width / 2))
  const maxLeft = requestedMinLeft <= requestedMaxLeft ? requestedMaxLeft : minLeft
  const minTop = requestedMinTop <= requestedMaxTop
    ? requestedMinTop
    : Math.max(0, Math.min(worldMaxTop, centerY - height / 2))
  const maxTop = requestedMinTop <= requestedMaxTop ? requestedMaxTop : minTop
  const board = units.find(existing => existing.type === 'board')
  const boardX = board?.element.offsetLeft ?? centerX
  const boardY = board?.element.offsetTop ?? centerY
  const boardIsVisible = boardX >= bounds.left && boardX <= bounds.right &&
    boardY >= bounds.top && boardY <= bounds.bottom
  const anchorX = boardIsVisible ? boardX : centerX
  const anchorY = boardIsVisible ? boardY : centerY
  const maxOffsetX = Math.max(0, (bounds.right - bounds.left - width - gap * 2) / 2)
  const maxOffsetY = Math.max(0, (bounds.bottom - bounds.top - height - gap * 2) / 2)
  const offsetX = Math.min((board?.element.offsetWidth ?? 0) / 2 + width / 2 + gap, maxOffsetX)
  const offsetY = Math.min((board?.element.offsetHeight ?? 0) / 2 + height / 2 + gap, maxOffsetY)
  const isClearOfBoard = (left, top) => {
    if (!board) return true
    const boardLeft = board.element.offsetLeft - board.element.offsetWidth / 2
    const boardTop = board.element.offsetTop - board.element.offsetHeight / 2
    return left + width + gap <= boardLeft ||
      boardLeft + board.element.offsetWidth + gap <= left ||
      top + height + gap <= boardTop ||
      boardTop + board.element.offsetHeight + gap <= top
  }
  const isClear = (left, top) => isClearOfBoard(left, top) && units.every(existing => {
    if (existing === unit || existing.type === 'board') return true
    const otherLeft = existing.element.offsetLeft
    const otherTop = existing.element.offsetTop
    return left + width + gap <= otherLeft || otherLeft + existing.element.offsetWidth + gap <= left ||
      top + height + gap <= otherTop || otherTop + existing.element.offsetHeight + gap <= top
  })
  const tryPosition = (centerX, centerY) => {
    const left = Math.max(minLeft, Math.min(maxLeft, centerX - width / 2))
    const top = Math.max(minTop, Math.min(maxTop, centerY - height / 2))
    return isClear(left, top) ? {left, top} : null
  }
  const nearby = [
    [offsetX, 0], [-offsetX, 0], [0, offsetY], [0, -offsetY],
    [offsetX, offsetY], [-offsetX, offsetY], [offsetX, -offsetY], [-offsetX, -offsetY],
  ]
  for (const [dx, dy] of nearby) {
    const position = tryPosition(anchorX + dx, anchorY + dy)
    if (position) return position
  }

  const search = (areaMinLeft, areaMaxLeft, areaMinTop, areaMaxTop, available = isClear) => {
    const positions = []
    const stepX = width + gap
    const stepY = height + gap
    for (let top = areaMinTop; top <= areaMaxTop; top += stepY) {
      for (let left = areaMinLeft; left <= areaMaxLeft; left += stepX) {
        positions.push({left, top, distance: (left + width / 2 - anchorX) ** 2 +
          (top + height / 2 - anchorY) ** 2})
      }
    }
    positions.sort((a, b) => a.distance - b.distance)
    return positions.find(position => available(position.left, position.top)) ?? null
  }
  const position = search(minLeft, maxLeft, minTop, maxTop)
  if (position) return position
  if (zoomOutAttempts < 20 && zoomOutCamera()) {
    return placeUnitInView(unit, zoomOutAttempts + 1)
  }
  return {left: minLeft, top: minTop}
}

function addUnit(type, restoredUnit = null) {
  const board = boards[openedBoard]
  const element = document.createElement('div')
  element.className = 'unit'
  const unit = {
    type,
    element,
    id: restoredUnit?.id ?? nextUnit++,
    pins: {},
    closed: restoredUnit?.closed ?? false,
    ...(type === 'servo' ? {servoAngle: restoredUnit?.servoAngle ?? 90} : {}),
  }
  nextUnit = Math.max(nextUnit, unit.id + 1)
  units.push(unit)
  const isBoard = type === 'board'
  if (restoredUnit) {
    element.style.left = restoredUnit.left + 'px'
    element.style.top = restoredUnit.top + 'px'
  } else if (isBoard) {
    element.style.left = '50%'
    element.style.top = '50%'
  }
  const model = createModel(isBoard ? board : type)
  unit.model = model
  unit.visual = model.element
  element.append(unit.visual)
  element.addEventListener('pointerdown', event => {
    if (!handActive() && !event.target.closest('button')) selectUnit(unit)
  })
  unit.visual.addEventListener('focus',() => {
    if (!handActive()) selectUnit(unit)
  })
  const caption = document.createElement('div')
  caption.className = 'unit-caption'
  caption.textContent = isBoard ? board.title : components[type].label
  if (!isBoard) element.append(caption)
  if (type === 'servo') {
    unit.servoArm = unit.visual.querySelector('.servo-rotor')
    unit.servoAngleLabel = document.createElement('span')
    unit.servoAngleLabel.className = 'servo-angle-readout'
    element.append(unit.servoAngleLabel)
    updateServoDisplay(unit)
  }
  if (type === 'switch') {
    const toggle = document.createElement('button')
    toggle.className = 'switch-control'
    toggle.textContent = unit.closed ? 'ON' : 'OFF'
    toggle.setAttribute('aria-pressed',unit.closed)
    unit.visual.classList.toggle('closed',unit.closed)
    toggle.onclick = () => {
      unit.closed = !unit.closed
      toggle.textContent = unit.closed ? 'ON' : 'OFF'
      toggle.setAttribute('aria-pressed',unit.closed)
      unit.visual.classList.toggle('closed',unit.closed)
      renderSignals()
      scheduleSave()
    }
    element.append(toggle)
  }
  if (isBoard) {
    element.classList.add('board-unit')
    unit.sockets = []
    attachBoardPins(unit,board)
  } else {
    const pinRow = document.createElement('div')
    pinRow.className = 'pins'
    for (const name of components[type].pins) {
      const pin = document.createElement('button')
      pin.className = 'pin'
      pin.textContent = name
      pin.title = name
      pin.setAttribute('aria-label', caption.textContent + ' ' + name)
      const connectionPoint = {unit,name,element:pin}
      unit.pins[name] = connectionPoint
      pin.onclick = () => connect(connectionPoint)
      pinRow.append(pin)
    }
    element.append(pinRow)
  }
  world.append(element)
  if (!isBoard && !restoringState) {
    const position = placeUnitInView(unit)
    element.style.left = position.left + 'px'
    element.style.top = position.top + 'px'
    selectUnit(unit)
  }
  enableDrag(unit)
  scheduleSave()
  return unit
}
function enableDrag(unit) {
  const element = unit.element
  element.onpointerdown = e => {
    if (!handActive() || e.button !== 0 || e.target.closest('button')) return
    if (e.target.closest('.model-control') && !(unit.type === 'board' && e.shiftKey)) return
    e.preventDefault()
    const trash = $('remove')
    const isBoard = unit.type === 'board'
    const start = {x:e.clientX,y:e.clientY,left:element.offsetLeft,top:element.offsetTop}
    const overTrash = event => {
      const bounds = trash.getBoundingClientRect()
      return !isBoard && event.clientX >= bounds.left && event.clientX <= bounds.right &&
        event.clientY >= bounds.top && event.clientY <= bounds.bottom
    }
    function moveUnit(move) {
      if (!handActive() || move.pointerId !== e.pointerId) return
      const scale = cameraScale()
      const left = start.left + (move.clientX - start.x) / scale
      const top = start.top + (move.clientY - start.y) / scale
      const offsetX = isBoard ? element.offsetWidth / 2 : 0
      const offsetY = isBoard ? element.offsetHeight / 2 : 0
      element.style.left = Math.max(offsetX,Math.min(world.clientWidth-element.offsetWidth+offsetX,left)) + 'px'
      element.style.top = Math.max(offsetY,Math.min(world.clientHeight-element.offsetHeight+offsetY,top)) + 'px'
      trash.classList.toggle('drop-target',overTrash(move))
      drawWires()
      scheduleSave()
    }
    function finish(event) {
      if (event.type !== 'blur' && event.pointerId !== e.pointerId) return
      window.removeEventListener('pointermove', moveUnit)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('blur', finish)
      trash.classList.remove('drop-target')
      if (handActive() && event.type === 'pointerup' && overTrash(event)) {
        selectUnit(unit)
        trash.click()
      }
      scheduleSave()
    }
    window.addEventListener('pointermove', moveUnit)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('blur', finish)
  }
}
function selectUnit(unit) {
  clearSelection()
  selectedUnit = unit
  unit.element.classList.add('selected')
  $('remove').disabled = unit.type === 'board'
  drawWires()
}
function clearSelection() {
  selectedUnit?.element.classList.remove('selected')
  selectedUnit = null
  selectedWire = -1
  $('remove').disabled = true
}
$('remove').onclick = () => {
  if (selectedWire !== -1) connections.splice(selectedWire,1)
  if (selectedUnit && selectedUnit.type !== 'board') {
    connections = connections.filter(pair => pair.every(pin => pin.unit !== selectedUnit))
    if (pendingPin?.unit === selectedUnit) cancelPin()
    selectedUnit.model.dispose()
    selectedUnit.element.remove()
    units = units.filter(unit => unit !== selectedUnit)
  }
  clearSelection()
  drawWires()
  renderSignals()
  scheduleSave()
}
$('clear-circuit').onclick = () => {
  stop()
  cancelPin()
  const board = units.find(unit => unit.type === 'board')
  for (const unit of units) {
    if (unit === board) continue
    unit.model.dispose()
    unit.element.remove()
  }
  units = board ? [board] : []
  connections = []
  nextUnit = board ? board.id + 1 : 0
  clearSelection()
  drawWires()
  renderSignals()
  $('circuit-tip').textContent = 'ล้างอุปกรณ์และสายไฟแล้ว'
  saveState()
}
function cancelPin() {
  pendingPin?.element.classList.remove('active')
  pendingPin = null
  $('wire-toggle').setAttribute('aria-pressed','false')
  $('circuit-tip').textContent = handActive()
    ? 'ลากพื้นเพื่อเลื่อน · ล้อเมาส์เพื่อซูม · ลากโมเดลเพื่อหมุน · ลากป้ายชื่อเพื่อย้าย · Shift + ลากเพื่อย้ายบอร์ด'
    : 'คลิกอุปกรณ์เพื่อเลือก · คลิกพินสองจุดเพื่อต่อสาย'
}
function connect(pin) {
  if (!pendingPin) {
    pendingPin = pin
    pin.element.classList.add('active')
    $('wire-toggle').setAttribute('aria-pressed','true')
    $('circuit-tip').textContent = 'เลือกพินปลายทางสำหรับ ' + pin.name
    return
  }
  if (pendingPin !== pin && !connections.some(pair => pair.includes(pin) && pair.includes(pendingPin))) {
    connections.push([pendingPin,pin])
  }
  cancelPin()
  drawWires()
  renderSignals()
  scheduleSave()
}
function pinCenter(pin) {
  const rect = pin.element.getBoundingClientRect()
  const origin = $('wires').getBoundingClientRect()
  const scale = cameraScale()
  return [(rect.left + rect.width/2 - origin.left) / scale,
          (rect.top + rect.height/2 - origin.top) / scale]
}
function drawWires() {
  const svg = $('wires')
  svg.replaceChildren()
  connections.forEach(([a,b],index) => {
    const [x1,y1] = pinCenter(a)
    const [x2,y2] = pinCenter(b)
    const path = document.createElementNS('http://www.w3.org/2000/svg','path')
    const lift = Math.max(20,Math.abs(x1-x2)*.2)
    path.setAttribute('d',`M${x1} ${y1} C${x1} ${y1-lift} ${x2} ${y2-lift} ${x2} ${y2}`)
    path.setAttribute('stroke',index === selectedWire ? '#fff' : ['#38bdf8','#34d399','#f8a960','#bc9cfc'][index%4])
    path.setAttribute('fill','none')
    path.setAttribute('stroke-width',index === selectedWire ? '5' : '3')
    path.dataset.index = index
    path.onclick = event => {
      // A wire ends at the socket center. Keep occupied sockets available
      // for a second lead while allowing selection along the wire body.
      const socket = document.elementsFromPoint(event.clientX,event.clientY)
        .find(element => element.matches('.pin'))
      if (socket) {
        socket.click()
        return
      }
      clearSelection()
      selectedWire = index
      $('remove').disabled = false
      drawWires()
    }
    svg.append(path)
  })
}
window.addEventListener('resize',drawWires)

function signalNetwork() {
  const board = units[0]
  const direct = [...connections]
  for (const pin of board.sockets) {
    if (pin !== board.pins[pin.name]) direct.push([pin,board.pins[pin.name]])
  }
  const edges = [...direct]
  for (const unit of units) {
    if (unit.type === 'resistor' || (unit.type === 'switch' && unit.closed)) {
      edges.push([unit.pins['1'],unit.pins['2']])
    }
  }
  const drives = new Map()
  for (const [name,pin] of Object.entries(board.pins)) {
    if (['GND','AGND'].includes(name)) drives.set(pin,0)
    if (['5V','3V3','VBUS'].includes(name)) drives.set(pin,1)
    if (modes[name] === 'OUTPUT') drives.set(pin,outputs[name] ?? 0)
  }
  function level(pin, omitResistors = false) {
    if (!pin) return undefined
    const seen = new Set([pin])
    const queue = [pin]
    for (const current of queue) {
      for (const [a,b] of omitResistors ? direct : edges) {
        const next = current === a ? b : current === b ? a : null
        if (next && !seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    const levels = new Set(queue.filter(p => drives.has(p)).map(p => drives.get(p)))
    if (levels.size > 1) return undefined
    if (levels.size === 1) return levels.values().next().value
    return queue.some(p => p.unit === board && modes[p.name] === 'INPUT_PULLUP') ? 1 : undefined
  }
  const gates = units.filter(unit => unit.type === 'ic')
  for (let pass=0;pass<gates.length*4;pass++) {
    let changed = false
    for (const {pins} of gates) {
      const powered = level(pins.VCC) === 1 && level(pins.GND) === 0
      for (let n=1;n<=4;n++) {
        const a = level(pins[n+'A']), b = level(pins[n+'B']), out = pins[n+'Y']
        const value = powered && a !== undefined && b !== undefined ? Number(!(a && b)) : undefined
        if (value !== drives.get(out)) {
          changed = true
          if (value === undefined) drives.delete(out)
          else drives.set(out,value)
        }
      }
    }
    if (!changed) break
  }
  return level
}
function directlyConnected(first,second) {
  if (!first || !second) return false
  const board = units[0]
  const direct = [...connections]
  for (const socket of board?.sockets ?? []) {
    if (socket !== board.pins[socket.name]) direct.push([socket,board.pins[socket.name]])
  }
  const seen = new Set([first])
  const queue = [first]
  while (queue.length) {
    const current = queue.shift()
    if (current === second) return true
    for (const [a,b] of direct) {
      const next = current === a ? b : current === b ? a : null
      if (next && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return false
}
function renderSignals() {
  if (!units.length) return
  const level = running ? signalNetwork() : () => undefined
  if (running && !ledSafetyWarningShown && units.some(unit =>
    unit.type === 'led' && level(unit.pins.A,true) === 1 && level(unit.pins.K,true) === 0)) {
    ledSafetyWarningShown = true
    log('⚠ หลอด LED ต้องต่อผ่านตัวต้านทาน 220Ω จึงจะทำงานและป้องกันหลอดขาด')
  }
  for (const unit of units) {
    if (unit.type === 'led') {
      unit.visual.classList.toggle('lit',level(unit.pins.A) === 1 && level(unit.pins.K) === 0 &&
        (level(unit.pins.A,true) !== 1 || level(unit.pins.K,true) !== 0))
    }
  }
}
function compile(code) {
  if (code.length > 20000) throw Error('โค้ดต้องมีความยาวไม่เกิน 20,000 ตัวอักษร')
  const clean = code.replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, token => token.startsWith('"') ? token : '')
  const board = boards[openedBoard]
  function translatePin(raw) {
    const name = /^\d+$/.test(raw) ? board.prefix + Number(raw) : raw
    if (!Object.hasOwn(board.pins,name) || !/^(D\d|A\d|GP(?:IO)?\d)/.test(name)) throw Error('ไม่พบพินดิจิทัล ' + name)
    return name
  }

  let unsupportedLibrary = ''
  const withIncludes = clean.replace(/^[ \t]*#include[ \t]*<([^>\r\n]+)>[ \t]*;?[ \t]*$/gm, (line, library) => {
    if (library !== 'Servo.h' && library !== 'DHT.h') unsupportedLibrary = library
    return ''
  })
  if (unsupportedLibrary) throw Error('ยังไม่รองรับไลบรารี ' + unsupportedLibrary)

  const servoPattern = /\bServo\s+([A-Za-z_]\w*)\s*;/g
  const servoNames = [...withIncludes.matchAll(servoPattern)].map(match => match[1])
  if (new Set(servoNames).size !== servoNames.length) throw Error('ประกาศ Servo ซ้ำกัน')
  const dhtPattern = /\bDHT\s+([A-Za-z_]\w*)\s*\(\s*(\w+)\s*,\s*DHT22\s*\)\s*;/g
  const dhts = new Map([...withIncludes.matchAll(dhtPattern)]
    .map(([,name,pin]) => [name,translatePin(pin)]))
  const prepared = withIncludes.replace(servoPattern,'').replace(dhtPattern,'')

  const blocks = []
  const spans = []
  const functionHeader = /\bvoid\s+(setup|loop)\s*\(\s*\)\s*\{/g
  let functionMatch
  while ((functionMatch = functionHeader.exec(prepared))) {
    const open = functionHeader.lastIndex - 1
    let depth = 1
    let quote = ''
    let escaped = false
    let end = open + 1
    for (; end < prepared.length && depth; end++) {
      const character = prepared[end]
      if (quote) {
        if (escaped) escaped = false
        else if (character === '\\') escaped = true
        else if (character === quote) quote = ''
      } else if (character === '"' || character === "'") {
        quote = character
      } else if (character === '{') {
        depth++
      } else if (character === '}') {
        depth--
      }
    }
    if (depth) throw Error('วงเล็บปีกกาในฟังก์ชันไม่ครบ')
    const after = end
    blocks.push({name:functionMatch[1],body:prepared.slice(open + 1, end - 1)})
    spans.push([functionMatch.index,after])
    functionHeader.lastIndex = after
  }
  let remainder = ''
  let consumed = 0
  for (const [start,end] of spans) {
    remainder += prepared.slice(consumed,start)
    consumed = end
  }
  remainder += prepared.slice(consumed)
  if (blocks.length !== 2 || blocks[0].name === blocks[1].name || remainder.trim()) {
    throw Error('ต้องมี void setup() และ void loop() อย่างละหนึ่งชุด')
  }

  function readBraceBlock(source, openIndex) {
    let depth = 0
    let quote = ''
    let escaped = false
    for (let index = openIndex; index < source.length; index++) {
      const character = source[index]
      if (quote) {
        if (escaped) escaped = false
        else if (character === '\\') escaped = true
        else if (character === quote) quote = ''
      } else if (character === '"' || character === "'") {
        quote = character
      } else if (character === '{') {
        depth++
      } else if (character === '}') {
        depth--
        if (depth === 0) return {body:source.slice(openIndex + 1,index),end:index + 1}
      }
    }
    throw Error('วงเล็บปีกกาในเงื่อนไขไม่ครบ')
  }

  function parse(block,counter = {count:0}) {
    const commands = []
    let cursor = 0
    while (cursor < block.length) {
      while (/\s/.test(block[cursor] ?? '')) cursor++
      if (cursor >= block.length) break
      const ifMatch = block.slice(cursor).match(/^if\s*\(\s*(digitalRead\s*\(\s*\w+\s*\)\s*(?:==|!=)\s*(?:HIGH|LOW|0|1))\s*\)\s*\{/)
      if (ifMatch) {
        const condition = ifMatch[1].match(/^digitalRead\s*\(\s*(\w+)\s*\)\s*(==|!=)\s*(HIGH|LOW|0|1)$/)
        const open = cursor + ifMatch[0].lastIndexOf('{')
        const thenBlock = readBraceBlock(block,open)
        cursor = thenBlock.end
        while (/\s/.test(block[cursor] ?? '')) cursor++
        let otherwise = []
        const elseMatch = block.slice(cursor).match(/^else\b/)
        if (elseMatch) {
          cursor += elseMatch[0].length
          while (/\s/.test(block[cursor] ?? '')) cursor++
          if (block[cursor] !== '{') throw Error('else ต้องตามด้วยบล็อกคำสั่ง')
          const elseBlock = readBraceBlock(block,cursor)
          otherwise = parse(elseBlock.body,counter)
          cursor = elseBlock.end
        }
        counter.count++
        if (counter.count > 500) throw Error('รองรับสูงสุด 500 คำสั่งต่อฟังก์ชัน')
        commands.push({
          kind:'if',
          pin:translatePin(condition[1]),
          operator:condition[2],
          value:Number(['HIGH','1'].includes(condition[3])),
          then:parse(thenBlock.body,counter),
          otherwise,
        })
        continue
      }
      if (/^if\b/.test(block.slice(cursor))) throw Error('รองรับ if ที่ใช้ digitalRead() เปรียบเทียบ HIGH หรือ LOW เท่านั้น')

      let end = cursor
      let depth = 0
      let quote = ''
      let escaped = false
      for (; end < block.length; end++) {
        const character = block[end]
        if (quote) {
          if (escaped) escaped = false
          else if (character === '\\') escaped = true
          else if (character === quote) quote = ''
        } else if (character === '"' || character === "'") {
          quote = character
        } else if (character === '(') {
          depth++
        } else if (character === ')') {
          depth--
        } else if (character === ';' && depth === 0) {
          break
        } else if (character === '{' || character === '}') {
          throw Error('รูปแบบบล็อกคำสั่งไม่ถูกต้อง')
        }
      }
      if (end >= block.length) throw Error('ตรวจสอบเครื่องหมาย ; หลังคำสั่ง')
      const command = block.slice(cursor,end).trim()
      cursor = end + 1
      let m
      if (!command) continue
      if ((m = command.match(/^pinMode\(\s*(\w+)\s*,\s*(OUTPUT|INPUT|INPUT_PULLUP)\s*\)$/))) {
        const pin = translatePin(m[1])
        if (m[2] === 'OUTPUT' && board.pins[pin].startsWith('อินพุตเท่านั้น')) throw Error(pin + ' เป็นอินพุตเท่านั้น')
        commands.push({kind:'mode',pin,value:m[2]})
      } else if ((m = command.match(/^digitalWrite\(\s*(\w+)\s*,\s*(HIGH|LOW|0|1)\s*\)$/))) {
        commands.push({kind:'write',pin:translatePin(m[1]),value:Number(['HIGH','1'].includes(m[2]))})
      } else if ((m = command.match(/^delay\(\s*(\d+)\s*\)$/))) {
        commands.push({kind:'delay',value:Math.min(2147483647,Number(m[1]))})
      } else if ((m = command.match(/^(\w+)\.attach\(\s*(\w+)\s*\)$/))) {
        if (!servoNames.includes(m[1])) throw Error('ยังไม่ได้ประกาศ Servo ' + m[1])
        commands.push({kind:'servo-attach',servo:m[1],pin:translatePin(m[2])})
      } else if ((m = command.match(/^(\w+)\.write\(\s*(-?\d+)\s*\)$/))) {
        if (!servoNames.includes(m[1])) throw Error('ยังไม่ได้ประกาศ Servo ' + m[1])
        commands.push({kind:'servo-write',servo:m[1],angle:Math.max(0,Math.min(180,Number(m[2])))})
      } else if (/^Serial\.begin\(\s*\d+\s*\)$/.test(command)) {
        continue
      } else if ((m = command.match(/^Serial\.println\(\s*digitalRead\(\s*(\w+)\s*\)\s*\)$/))) {
        commands.push({kind:'read',pin:translatePin(m[1])})
      } else if ((m = command.match(/^Serial\.println\(\s*(\w+)\.read(Temperature|Humidity)\(\)\s*\)$/))) {
        if (!dhts.has(m[1])) throw Error('ยังไม่ได้ประกาศ DHT22 ' + m[1])
        commands.push({kind:'dht-read',sensor:m[1],measurement:m[2]})
      } else if ((m = command.match(/^Serial\.println\(\s*("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?)\s*\)$/))) {
        commands.push({kind:'print',value:m[1].startsWith('"') ? JSON.parse(m[1]) : m[1]})
      } else {
        throw Error('คำสั่งที่ยังไม่รองรับ: ' + command)
      }
      counter.count++
      if (counter.count > 500) throw Error('รองรับสูงสุด 500 คำสั่งต่อฟังก์ชัน')
    }
    return commands
  }
  const program = Object.fromEntries(blocks.map(({name,body}) => [name,parse(body)]))
  return {...program, dhts}
}
function log(message) {
  const output = $('console')
  output.textContent = [...output.textContent.split('\n').slice(-14),message].join('\n')
  output.scrollTop = output.scrollHeight
}
function stop() {
  clearTimeout(timer)
  running = false
  $('run-state').classList.remove('running')
  $('run-state').textContent = 'พร้อมทดลอง'
  $('run').textContent = '▷  Run'
  renderSignals()
}
function sensorValueFor(dhtName,measurement,dhts) {
  const dataPin = dhts.get(dhtName)
  const board = units[0]
  const connected = dataPin && units.some(unit =>
    unit.type === 'sensor' && directlyConnected(board.pins[dataPin],unit.pins.DATA))
  if (!connected) return NaN
  return measurement === 'Temperature' ? 24.5 : 60
}
function start() {
  let program
  try { program = compile($('code').value) } catch (error) {
    $('console').textContent = error.message
    return
  }
  modes = {}
  outputs = {}
  ledSafetyWarningShown = false
  running = true
  $('run-state').classList.add('running')
  $('run-state').textContent = 'กำลังรัน'
  $('run').textContent = '■  Stop'
  $('console').textContent = 'เริ่มจำลอง ' + boards[openedBoard].title
  let phase = 'setup'
  let stack = [{instructions:program.setup,index:0}]
  const servoAttachments = new Map()
  const servoWarnings = new Set()
  function nextInstruction() {
    while (stack.length) {
      const current = stack[stack.length - 1]
      if (current.index >= current.instructions.length) {
        stack.pop()
        continue
      }
      const instruction = current.instructions[current.index++]
      if (instruction.kind === 'if') {
        const currentLevel = signalNetwork()(units[0].pins[instruction.pin]) ?? 0
        const condition = instruction.operator === '=='
          ? currentLevel === instruction.value
          : currentLevel !== instruction.value
        stack.push({instructions:condition ? instruction.then : instruction.otherwise,index:0})
        continue
      }
      return instruction
    }
    return null
  }
  function warnServoOnce(key,message) {
    if (servoWarnings.has(key)) return
    servoWarnings.add(key)
    log(message)
  }
  function advance() {
    while (true) {
      const instruction = nextInstruction()
      if (!instruction) {
        if (phase === 'setup') {
          phase = 'loop'
          stack = [{instructions:program.loop,index:0}]
          if (program.loop.length) {
            timer = setTimeout(advance,16)
            return
          }
        } else if (program.loop.length) {
          stack = [{instructions:program.loop,index:0}]
          timer = setTimeout(advance,16)
          return
        }
        stop()
        log('จำลอง setup() เสร็จแล้ว')
        return
      }
      const {kind,pin,value} = instruction
      if (kind === 'delay') {
        timer = setTimeout(advance,Math.max(1,value))
        return
      }
      if (kind === 'mode') modes[pin] = value
      if (kind === 'write') {
        if (modes[pin] !== 'OUTPUT') {
          log('ตั้ง pinMode ของ ' + pin + ' เป็น OUTPUT ก่อนใช้ digitalWrite')
          stop()
          return
        }
        outputs[pin] = value
      }
      if (kind === 'read') log(String(signalNetwork()(units[0].pins[pin]) ?? 0))
      if (kind === 'print') log(String(value))
      if (kind === 'servo-attach') servoAttachments.set(instruction.servo,pin)
      if (kind === 'servo-write') {
        const attachedPin = servoAttachments.get(instruction.servo)
        if (!attachedPin) {
          warnServoOnce(instruction.servo,`เรียก ${instruction.servo}.attach(pin) ก่อน write()`)
        } else {
          const servo = units.find(unit => unit.type === 'servo' &&
            directlyConnected(units[0].pins[attachedPin],unit.pins.SIG))
          if (servo) setServoAngle(servo,instruction.angle)
          else warnServoOnce(instruction.servo,`เชื่อม ${attachedPin} เข้ากับขา SIG ของ Servo Motor ก่อน`)
        }
      }
      if (kind === 'dht-read') {
        log(String(sensorValueFor(instruction.sensor,instruction.measurement,program.dhts)))
      }
      renderSignals()
    }
  }
  advance()
}
$('run').onclick = () => {
  if (running) {
    stop()
    log('หยุดการจำลองแล้ว')
  } else start()
}

const codeExamples = {
  blink:`void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`,
  'switch-led':`void setup() {
  pinMode(13, OUTPUT);
  pinMode(19, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(19) == LOW) {
    digitalWrite(13, HIGH);
  } else {
    digitalWrite(13, LOW);
  }
  delay(20);
}`,
  servo:`#include <Servo.h>
Servo arm;

void setup() {
  arm.attach(23);
}

void loop() {
  arm.write(0);
  delay(500);
  arm.write(180);
  delay(500);
}`,
  dht22:`#include <DHT.h>
DHT weather(13, DHT22);

void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.println(weather.readTemperature());
  Serial.println(weather.readHumidity());
  delay(2000);
}`,
}
$('code-example').addEventListener('change', event => {
  const example = codeExamples[event.currentTarget.value]
  event.currentTarget.value = ''
  if (!example) return
  $('code').value = example
  $('code').dispatchEvent(new Event('input',{bubbles:true}))
  scheduleSave()
})

function face(parent, width, height, transform, paint) {
  const element = document.createElement('div')
  element.className = 'model-face'
  Object.assign(element.style,{width:width+'px',height:height+'px',transform,background:paint})
  parent.append(element)
  return element
}

function cuboid(parent, {w,h,d,x=0,y=0,z=0,paint,edge=paint,back=paint,rear}) {
  const center = `translate3d(${x}px,${y}px,${z}px)`
  const create = (width,height,rotation,depth,color) =>
    face(parent,width,height,center + ` ${rotation} translateZ(${depth}px) translate(-50%,-50%)`,color)
  const front = create(w,h,'rotateY(0deg)',d/2,paint)
  const underside = create(w,h,'rotateY(180deg)',d/2,back)
  create(d,h,'rotateY(90deg)',w/2,edge)
  create(d,h,'rotateY(-90deg)',w/2,edge)
  create(w,d,'rotateX(90deg)',h/2,edge)
  create(w,d,'rotateX(-90deg)',h/2,edge)
  if (rear) underside.append(rear)
  return front
}

const metalPaint = 'linear-gradient(145deg,#dce7eb,#718491 55%,#b0bec5 70%,#667882)'
const chipPaint = 'linear-gradient(145deg,#455057,#171d24 47%,#303a43)'

function makePartModel(model,type) {
  const add = config => cuboid(model,config)
  if (type === 'led') {
    for (const x of [-9,9]) add({w:4,h:x<0?44:34,d:4,x,y:30,paint:metalPaint})
    for (let step=0;step<12;step++) {
      const angle = step*30
      for (let band=0;band<4;band++) {
        const radius = [17,16,13,8][band]
        const side = face(model,2*radius*Math.tan(Math.PI/12)+.7,7,
          `translateY(${7-band*6}px) rotateY(${angle}deg) translateZ(${radius}px) translate(-50%,-50%)`,`hsl(342 74% ${39+Math.round(14*Math.cos(step*Math.PI/6))+band*3}%)`)
        side.classList.add('led-lens')
      }
    }
    const cap = add({w:14,h:14,d:2,y:-14,paint:'#ef759a'})
    cap.classList.add('led-lens')
    return
  }
  if (type === 'resistor') {
    add({w:124,h:4,d:4,paint:metalPaint})
    for (let step=0;step<12;step++) {
      face(model,57,6,`rotateX(${step*30}deg) translateZ(10px) translate(-50%,-50%)`,
        'linear-gradient(90deg,#a48464,#ead2a2 14%,#7f343a 17% 24%,#e1c99b 27% 38%,#302832 40% 47%,#d9b78b 49% 63%,#8f543d 65% 72%,#e0c091 74% 83%,#baa050 86% 91%,#ac8868 93%)')
    }
    return
  }
  if (type === 'ic') {
    for (const y of [-25,25]) for (let i=0;i<7;i++) add({w:4,h:17,d:4,x:(i-3)*12,y,paint:metalPaint})
    add({w:91,h:41,d:15,z:5,paint:chipPaint,edge:'#11161b'}).textContent = '74HC00'
  } else if (type === 'switch') {
    for (const x of [-13,13]) add({w:5,h:24,d:5,x,y:27,paint:metalPaint})
    add({w:47,h:33,d:21,paint:chipPaint,edge:'#161a21'})
    add({w:15,h:14,d:14,z:17,paint:'#626e76',edge:'#303c45'}).classList.add('switch-model-slider')
  } else if (type === 'servo') {
    add({w:66,h:35,d:31,z:3,paint:'linear-gradient(145deg,#3491df,#12518c)',edge:'#173d66'}).textContent = 'SERVO'
    add({w:16,h:9,d:8,y:-21,z:17,paint:'#e7edf2',edge:'#9ba7b1'})
    const rotor = document.createElement('div')
    rotor.className = 'servo-rotor'
    const horn = document.createElement('div')
    horn.className = 'servo-horn'
    const hub = document.createElement('div')
    hub.className = 'servo-hub'
    rotor.append(horn,hub)
    model.append(rotor)
  } else {
    for (const x of [-15,-5,5,15]) add({w:3,h:27,d:4,x,y:35,paint:metalPaint})
    add({w:57,h:57,d:21,paint:'repeating-linear-gradient(90deg,#dae2e6 0 4px,#8e9ca5 4px 6px)',edge:'#a5b0b9'}).textContent = 'DHT22'
  }
}

function createModel(item) {
  const element = document.createElement('div')
  const model = document.createElement('div')
  element.className = 'model-control'
  model.className = 'model-object'
  element.tabIndex = 0
  const isBoard = typeof item === 'object'
  const sceneModel = isBoard ? createNkp3d(element,model) : null
  element.setAttribute('role','group')
  element.setAttribute('aria-label', (isBoard ? item.title : components[item].label) + ' หมุนโมเดลด้วยการลากหรือปุ่มลูกศร')
  if (!isBoard) {
    element.append(model)
    makePartModel(model,item)
  }

  let pitch = 20
  let yaw = -8
  let targetPitch = pitch
  let targetYaw = yaw
  let drag = null
  let rotationFrame = 0
  let settleFrames = 0
  function render() {
    if (sceneModel) sceneModel.setRotation(pitch,yaw)
    else model.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`
    if (element.closest('.board-unit')) drawWires()
  }
  function animateRotation() {
    if (rotationFrame) return
    rotationFrame = requestAnimationFrame(() => {
      rotationFrame = 0
      const pitchDelta = targetPitch-pitch
      const yawDelta = targetYaw-yaw
      pitch += pitchDelta*.32
      yaw += yawDelta*.32
      if (Math.abs(pitchDelta)<.1) pitch = targetPitch
      if (Math.abs(yawDelta)<.1) yaw = targetYaw
      if (pitch !== targetPitch || yaw !== targetYaw) settleFrames = 8
      else if (settleFrames > 0) settleFrames--
      render()
      if (pitch !== targetPitch || yaw !== targetYaw || settleFrames > 0) animateRotation()
    })
  }
  const reset = () => {
    pitch = 20
    yaw = -8
    targetPitch = pitch
    targetYaw = yaw
    sceneModel?.setRotation(pitch,yaw)
    render()
  }
  reset()
  element.addEventListener('wheel',event => {
    if (!sceneModel || world.contains(element)) return
    event.preventDefault()
    sceneModel.zoomBy(event.deltaY)
  },{passive:false})
  element.addEventListener('pointerdown',event => {
    if (world.contains(element) && !handActive()) return
    if (event.button !== 0 || drag || event.target.closest('button')) return
    if (event.shiftKey && element.closest('.board-unit')) return
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY}
    element.setPointerCapture(event.pointerId)
    element.classList.add('rotating')
  })
  element.addEventListener('pointermove',event => {
    if (world.contains(element) && !handActive()) return
    if (drag?.id !== event.pointerId) return
    targetPitch -= (event.clientY-drag.y)*.45
    targetYaw += (event.clientX-drag.x)*.45
    drag.x = event.clientX
    drag.y = event.clientY
    animateRotation()
  })
  element.addEventListener('lostpointercapture',() => {
    drag = null
    element.classList.remove('rotating')
  })
  element.addEventListener('keydown',event => {
    if (world.contains(element) && !handActive()) return
    const angles = {ArrowUp:[-15,0],ArrowDown:[15,0],ArrowLeft:[0,-15],ArrowRight:[0,15]}
    const offset = angles[event.key]
    if (!offset) return
    event.preventDefault()
    targetPitch += offset[0]
    targetYaw += offset[1]
    animateRotation()
  })
  return {
    element,
    reset,
    dispose: () => sceneModel?.dispose(),
    hitsBoard: event => sceneModel?.hitsBoard(event),
    projectPoint: point => sceneModel?.projectPoint(point),
    setOnUpdate: callback => sceneModel?.setOnUpdate(callback),
  }
}

const savedState = readSavedState()
editorExpanded = savedState?.editorExpanded ?? true
$('code').addEventListener('input', scheduleSave)

initCamera(() => {
  clearSelection()
  cancelPin()
  drawWires()
}, event => units[0]?.model.hitsBoard(event), savedState?.camera, scheduleSave)
initFold(drawWires, editorExpanded, expanded => {
  editorExpanded = expanded
  scheduleSave()
})

if (savedState) {
  activeBoard = savedState.openedBoard
  cards.forEach((card, index) => card.setAttribute('aria-pressed', index === activeBoard))
  restoringState = true
  openLab(savedState)
  restoringState = false
  saveState()
}
