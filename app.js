import { hasBoardPower, hasSupply, NEEDS_BATTERY, batteryFeed, jstPowered, contactEdges, createSignalNetwork } from './circuit-power.js'
import { wireFlows, offsetPath } from './wire-flow.js'
import { connectFan } from './house-fans.js'
import { houseBuilder } from './house-builder.js'
import { createEnvironment } from './environment.js'
import { integrate, transfer, evaporation, chamberStep } from './environment-physics.js'
import { SCENARIOS } from './scenarios.js'
import { inspectSketch, runReadiness } from './arduino/run-diagnostics.js'
import { createInterpreter } from './arduino/interpreter.js'
import { SKETCH_PRESETS } from './arduino/presets.js'
import { parsePlotterLine, playBeepSound } from './arduino/extras.js'
import {
  initUiClickSounds,
  isSoundMuted,
  playSfx,
  stopAllContinuousSounds,
  syncActuatorSounds,
  toggleSoundMuted,
} from './sound-fx.js'
import { batteryPlugError, createPinGuide } from './pin-guide.js'
import { createMissionsPanel } from './missions.js'
import { markSketchError } from './editor.js'
import { createWaterLab, waterReading } from './water-ui.js'
import { storageTankWaterDistanceCm } from './storage-tank.js'
import { createSoilLab, soilReading } from './soil-ui.js'
import { soilAdc } from './soil-simulation.js'
import { createLabScene } from './shared-scene.js'
import { renderLabModelPreview } from './lab-models.js'
import { emptySketch, initBlocksEditor, isEmptySketch } from './blocks-editor.js'
import { drawOledFrame, isOledFrame, oledText } from './oled-frame.js'
import {
  initCamera, setTopView, cameraScale, visibleWorldBounds, getCameraState, isValidCameraState,
  resetCamera, fitView, zoomOutCamera, selectMode, handActive,
} from './camera.js'
import {initFold} from './fold.js'
import { ALL_BOARDS, getBoardAliases, getBoardSockets, motorOutputs } from './nkp-board.js'
import { drawBoardPreview } from './nkp-model.js'
import { createNkp3d } from './nkp-three.js'
import {
  PRINCEBOT_PARTS,
  PRINCEBOT_CABLES,
  createPart3d,
  isPrinceBotPart,
  getPartMeta,
} from './parts-three.js'

const $ = id => document.getElementById(id)
initUiClickSounds()
function syncSoundToggleUi() {
  const btn = $('sound-toggle')
  if (!btn) return
  const muted = isSoundMuted()
  btn.setAttribute('aria-pressed', String(muted))
  btn.textContent = muted ? '🔇  ปิดเสียง' : '🔊  เสียง'
  btn.title = muted ? 'เสียงเอฟเฟกต์ปิดอยู่ (คลิกเพื่อเปิด)' : 'เสียงเอฟเฟกต์เปิดอยู่ (คลิกเพื่อปิด)'
}
syncSoundToggleUi()
$('sound-toggle')?.addEventListener('click', () => {
  toggleSoundMuted()
  syncSoundToggleUi()
})
const boards = ALL_BOARDS
let activeBoard = 0
let openedBoard = -1
let activeBoardView = null
let inspectedPartType = null
if ($('boards-count')) $('boards-count').textContent = `${boards.length} บอร์ด`

const cards = boards.map((board, index) => {
  const button = document.createElement('button')
  button.className = 'card'
  button.type = 'button'
  button.innerHTML = `<span class="board-art"><span class="card-check" aria-hidden="true">✓</span><canvas aria-hidden="true"></canvas></span><span class="card-caption"><strong>${board.title}</strong><small>${board.chip}</small></span>`
  drawBoardPreview(button.querySelector('canvas'), board)
  button.onclick = () => selectBoard(index)
  $('cards').append(button)
  return button
})

function selectBoard(index) {
  inspectedPartType = null
  activeBoard = index
  cards.forEach((card, i) => card.setAttribute('aria-pressed', i === index))
  const board = boards[index]
  const list = Object.entries(board.pins).map(([pin, role]) => `<li><b>${pin}</b><span>${role}</span></li>`).join('')
  $('board-title').textContent = board.title
  $('board-about').textContent = board.about
  $('board-specs').innerHTML = `<div><small>ไฟเลี้ยงบอร์ด</small><strong>${board.power}</strong></div><div><small>แรงดันลอจิก</small><strong>${board.logic}</strong></div>`
  $('board-pins').innerHTML = list
  $('board-pins').scrollTop = 0
  $('board-source').hidden = false
  $('board-source').href = board.source
  $('start').textContent = 'เริ่มทดลอง'
  activeBoardView?.dispose()
  activeBoardView = createModel(board)
  activeBoardView.setSupplied?.(true)
  activeBoardView.setUsbConnected?.(true)
  activeBoardView.setBoardCallbacks?.({
    onSw1Change: pressed => { if (pressed) playSfx('tactile') },
    onPowerChange: on => playSfx(on ? 'switchOn' : 'switchOff'),
    onReset: () => {
      playSfx('tactile')
      activeBoardView?.setOledLines?.([`${board.title} RESET`, 'Booting ESP32...', 'Ready'])
    },
    onBoot: () => {
      playSfx('tactile')
      activeBoardView?.setOledLines?.(['BOOT (IO0) HELD', `${board.title} OK`])
    },
  })
  $('board-model').replaceChildren(activeBoardView.element)
  $('view-front').onclick = () => activeBoardView?.setView(14, -12)
  $('view-back').onclick = () => activeBoardView?.setView(14, 168)
  $('reset-board').onclick = activeBoardView.reset
  $('board-dialog').showModal()
}

function inspectPart3d(type) {
  const meta = getPartMeta(type)
  if (!meta) return
  inspectedPartType = Object.hasOwn(PRINCEBOT_PARTS, type) ? type : null
  $('board-title').textContent = meta.label
  $('board-about').textContent = meta.description
  $('board-specs').innerHTML = `<div><small>ประเภทอุปกรณ์</small><strong>${meta.category}</strong></div><div><small>การเชื่อมต่อ</small><strong>${meta.pins.join(' / ')}</strong></div>`
  $('board-pins').innerHTML = (meta.pinDetails ?? meta.pins.map(p => [p, meta.shortLabel]))
    .map(([pin, desc]) => `<li><b>${pin}</b><span>${desc}</span></li>`).join('')
  $('board-pins').scrollTop = 0
  $('board-source').hidden = true
  $('start').textContent = $('lab').hidden
    ? (inspectedPartType ? 'เปิดห้องทดลองพร้อมอุปกรณ์นี้' : 'เปิดห้องทดลองเพื่อใช้งานสายนี้')
    : 'ปิดหน้าต่าง'
  activeBoardView?.dispose()
  activeBoardView = createModel(type)
  $('board-model').replaceChildren(activeBoardView.element)
  $('view-front').onclick = () => activeBoardView?.setView(12, -10)
  $('view-back').onclick = () => activeBoardView?.setView(12, 170)
  $('reset-board').onclick = activeBoardView.reset
  $('board-dialog').showModal()
}

$('board-dialog').addEventListener('close', () => {
  activeBoardView?.dispose()
  activeBoardView = null
})
$('start').onclick = () => {
  const partToAdd = inspectedPartType
  const wasInLab = !$('lab').hidden
  $('board-dialog').close()
  if (wasInLab) return
  // Returning from the teacher workspace must not overwrite a student's saved circuit.
  const saved = readSavedState()
  openLab(saved?.openedBoard === activeBoard ? saved : null)
  if (partToAdd) {
    const unit = addUnit(partToAdd)
    renderSignals()
    unit.visual.focus()
  }
}
let manualReturn = 'picker'
let manualKind = 'lab'

function syncTopActions(context) {
  const smart = context === 'smart'
  const lab = context === 'lab'
  $('missions-toggle').hidden = !lab
  $('sound-toggle').hidden = context === 'picker'
  $('open-manual').hidden = context === 'picker'
  $('guide').hidden = context === 'picker'
  $('open-manual').textContent = smart ? '📖  คู่มือ Smart Home' : '📖  คู่มือเริ่มต้น'
}

function openManual() {
  const manualOpen = !$('manual').hidden || !$('house-manual').hidden || !$('guide-chooser').hidden
  if (manualOpen) return
  const smart = !$('lab').hidden && $('lab').classList.contains('building')
  // Preserve the real source page once. Reopening the same guide must not turn
  // a valid Lab/Smart Home return route into the picker route.
  manualReturn = smart ? 'house' : (!$('lab').hidden || openedBoard >= 0 ? 'lab' : 'picker')
  manualKind = manualReturn === 'house' ? 'house' : 'lab'
  $('picker').hidden = true
  $('lab').hidden = true
  $('manual').hidden = true
  $('house-manual').hidden = true
  $('guide-chooser').hidden = false
  document.querySelector('footer')?.setAttribute('hidden', '')
  window.scrollTo(0, 0)
  history.replaceState(null, '', manualKind === 'house' ? '#house-manual' : '#manual')
  syncTopActions(manualReturn === 'house' ? 'smart' : manualReturn)
  $('guide-chooser-close').focus()
}

function closeManual() {
  $('guide-chooser').hidden = true
  $('manual').hidden = true
  $('house-manual').hidden = true
  if (manualReturn === 'house' || manualReturn === 'lab') $('lab').hidden = false
  else $('picker').hidden = false
  document.querySelector('footer')?.removeAttribute('hidden')
  history.replaceState(null, '', manualReturn === 'picker' ? '#' : '#lab')
  syncTopActions(manualReturn === 'house' ? 'smart' : manualReturn)
  requestAnimationFrame(() => { labScene?.resize?.(); labScene?.invalidate?.() })
}

function startLabFromManual() {
  const wasHouse = manualReturn === 'house'
  $('manual').hidden = true
  $('house-manual').hidden = true
  document.querySelector('footer')?.removeAttribute('hidden')
  if (wasHouse) home.close()
  if (openedBoard >= 0) {
    $('picker').hidden = true
    $('lab').hidden = false
    syncTopActions('lab')
    history.replaceState(null, '', '#lab')
    requestAnimationFrame(() => { labScene?.resize?.(); labScene?.invalidate?.() })
  } else openLab(null)
}

$('open-manual').onclick = openManual
$('picker-open-manual').onclick = openManual
$('guide').onclick = openManual
$('back-to-lab').onclick = closeManual
$('back-to-house').onclick = closeManual
$('guide-chooser-close').onclick = closeManual
function showGuideChoice() {
  $('manual').hidden = true
  $('house-manual').hidden = true
  $('guide-chooser').hidden = false
  $('guide-chooser-close').focus()
}
document.querySelectorAll('.guide-change').forEach(button => button.addEventListener('click', showGuideChoice))
document.querySelectorAll('[data-guide-choice]').forEach(button => button.addEventListener('click', () => {
  manualKind = button.dataset.guideChoice
  $('guide-chooser').hidden = true
  $('manual').hidden = manualKind !== 'lab'
  $('house-manual').hidden = manualKind !== 'house'
  history.replaceState(null, '', manualKind === 'house' ? '#house-manual' : '#manual')
  ;(manualKind === 'house' ? $('back-to-house') : $('back-to-lab')).focus()
  window.scrollTo(0, 0)
}))
$('manual-start-lab')?.addEventListener('click', startLabFromManual)
$('manual-start-house')?.addEventListener('click', () => {
  $('manual').hidden = true
  $('house-manual').hidden = true
  document.querySelector('footer')?.removeAttribute('hidden')
  if (openedBoard < 0) openLab(null)
  else {
    $('picker').hidden = true
    $('lab').hidden = false
  }
  if (!home.open()) $('house-toggle')?.click()
  syncTopActions('smart')
  history.replaceState(null, '', '#lab')
  requestAnimationFrame(() => { labScene?.resize?.(); labScene?.invalidate?.() })
})
$('help-open-manual')?.addEventListener('click', () => {
  $('help')?.close?.()
  openManual()
})

document.querySelectorAll('[data-house-guide]').forEach(button => button.addEventListener('click', () => {
  const key = button.dataset.houseGuide
  document.querySelectorAll('[data-house-guide]').forEach(node => node.classList.toggle('active', node === button))
  document.querySelectorAll('[data-house-panel]').forEach(panel => {
    panel.hidden = panel.dataset.housePanel !== key
    panel.classList.toggle('active', panel.dataset.housePanel === key)
  })
}))

syncTopActions('picker')

drawBoardPreview($('guide-choice-board'), ALL_BOARDS.find(board => board.id === 'nkp_one'), true)

const MANUAL_POINT_DETAILS = {
  1: {
    title: 'สวิตช์ POWER',
    tag: 'ON / OFF',
    img: './guide/nkp-one/02-power.svg',
    flow: ['⏻ เลื่อน ON', '🔴 PWR ติด', '📺 OLED ติด'],
  },
  2: {
    title: 'ปุ่มแดง SW1',
    tag: 'IO15',
    img: './guide/nkp-one/08-sw1-knob.svg',
    flow: ['🔴 กดปุ่มแดง', '▶ เริ่ม wait()'],
  },
  3: {
    title: 'จอ OLED 0.96"',
    tag: '128×64 I2C',
    img: './guide/nkp-one/07-code-run.svg',
    flow: ['📺 แสดงค่าสด', '⤢ คลิกขยายใหญ่'],
  },
  4: {
    title: 'ลูกบิด KNOB 36',
    tag: '0–4095',
    img: './guide/nkp-one/08-sw1-knob.svg',
    flow: ['🎛️ หมุนซ้าย/ขวา', '📊 _Knob()'],
  },
  5: {
    title: 'ช่องเซนเซอร์ JST',
    tag: 'A0–A8',
    img: './guide/nkp-one/03-wire-jst.svg',
    flow: ['🔌 กดปุ่ม JST', '🔴⚪⚫ เสียบ 3 เส้น'],
  },
  6: {
    title: 'ขั้วมอเตอร์ & แบตเตอรี่',
    tag: 'M1 · M2 · GND · 5V',
    img: './guide/nkp-one/11-battery-power.svg',
    flow: ['🔋 แบต +→5V / −→GND', '⚙️ ปั๊มเข้า M1/M2'],
  },
  7: {
    title: 'USB-C & ไฟ PWR',
    tag: '3.3V USB · 7.4V แบต',
    img: './guide/nkp-one/01-usb.svg',
    flow: ['🔌 USB อัปโหลดโค้ด', '🔋 5V ต่อแบต 7.4V'],
  },
  8: {
    title: 'ช่อง Servo',
    tag: 'SERVO 1–4',
    img: './guide/nkp-one/04-wire-servo.svg',
    flow: ['🟡🔴⚫ เสียบสาย Servo', '🔋 ใช้แบต 7.4V'],
  },
}

const guideLightbox = $('guide-lightbox')
const guideLightboxImg = $('guide-lightbox-img')
const guideLightboxTitle = $('guide-lightbox-title')
function openGuideLightbox(src, title) {
  if (!guideLightbox || !guideLightboxImg || !src) return
  guideLightboxImg.src = src
  guideLightboxImg.alt = title || 'ภาพประกอบคู่มือ NKP_ONE'
  if (guideLightboxTitle) guideLightboxTitle.textContent = title || 'ภาพประกอบ'
  if (!guideLightbox.open) guideLightbox.showModal()
}
$('guide-lightbox-close')?.addEventListener('click', () => guideLightbox?.close())
guideLightbox?.addEventListener('click', event => {
  if (event.target === guideLightbox) guideLightbox.close()
})
document.addEventListener('click', event => {
  const trigger = event.target.closest?.('.vguide-zoomable')
  if (!trigger) return
  const src = trigger.dataset.zoomSrc || trigger.querySelector('img')?.getAttribute('src')
  const title = trigger.dataset.zoomTitle || trigger.querySelector('img')?.getAttribute('alt') || ''
  if (src) openGuideLightbox(src, title)
})

function activateManualPoint(number) {
  const key = String(number)
  document.querySelectorAll('[data-guide]').forEach(element => {
    element.classList.toggle('active', element.dataset.guide === key)
  })
  const info = MANUAL_POINT_DETAILS[key]
  const detailEl = $('manual-point-detail')
  if (info && detailEl) {
    const flowHtml = info.flow.map((step, i) => `${i > 0 ? '<i>→</i>' : ''}<span>${step}</span>`).join('')
    detailEl.innerHTML = `
      <button type="button" class="vguide-point-img-btn vguide-zoomable" data-zoom-src="${info.img}" data-zoom-title="จุดที่ ${key}: ${info.title}">
        <img src="${info.img}" alt="${info.title}">
      </button>
      <div class="vguide-point-head">
        <h3>${key}. ${info.title}</h3>
        <span class="vguide-port-tag">${info.tag}</span>
      </div>
      <div class="vguide-point-flow">${flowHtml}</div>
    `
  }
}
document.querySelectorAll('[data-guide]').forEach(element => {
  element.addEventListener('click', event => {
    event.stopPropagation()
    activateManualPoint(element.dataset.guide)
  })
})

// Tab 1: Interactive 5-Step Visual Storyboard
const QUICK_VISUAL_STEPS = [
  { img: './guide/nkp-one/01-usb.svg', pill: 'ขั้นที่ 1', title: 'เสียบสาย USB-C', cue: '🔌 อัปโหลดโค้ด · ไฟ 3.3V' },
  { img: './guide/nkp-one/11-battery-power.svg', pill: 'ขั้นที่ 2', title: 'ต่อแบตเตอรี่ 7.4V', cue: '🔋 +→5V · −→GND (สำหรับอุปกรณ์ 5V)' },
  { img: './guide/nkp-one/02-power.svg', pill: 'ขั้นที่ 3', title: 'เลื่อนสวิตช์ POWER ON', cue: '🔴 ไฟแดง + 📺 OLED ติด' },
  { img: './guide/nkp-one/03-wire-jst.svg', pill: 'ขั้นที่ 4', title: 'เสียบสายอุปกรณ์', cue: '🟢 Smart Pin Guide สีเขียว' },
  { img: './guide/nkp-one/07-code-run.svg', pill: 'ขั้นที่ 5', title: 'ต่อบล็อก แล้วกด ▷ Run', cue: '▶ ดูเส้นกระแสไหล 3 สี & OLED' },
]
let quickStepIdx = 0
function setQuickVisualStep(index) {
  quickStepIdx = Math.max(0, Math.min(QUICK_VISUAL_STEPS.length - 1, index))
  const step = QUICK_VISUAL_STEPS[quickStepIdx]
  const img = $('vguide-quick-hero-img')
  const heroBtn = $('vguide-quick-hero-btn')
  if (img) {
    img.src = step.img
    img.alt = `${step.pill} ${step.title}`
  }
  if (heroBtn) {
    heroBtn.dataset.zoomSrc = step.img
    heroBtn.dataset.zoomTitle = `${step.pill}: ${step.title}`
  }
  if ($('vguide-quick-counter')) $('vguide-quick-counter').textContent = `ภาพ ${quickStepIdx + 1} / ${QUICK_VISUAL_STEPS.length}`
  if ($('vguide-quick-pill')) $('vguide-quick-pill').textContent = step.pill
  if ($('vguide-quick-title')) $('vguide-quick-title').textContent = step.title
  if ($('vguide-quick-cue')) $('vguide-quick-cue').textContent = step.cue
  if ($('vguide-quick-prev')) $('vguide-quick-prev').disabled = quickStepIdx === 0
  if ($('vguide-quick-next')) $('vguide-quick-next').disabled = quickStepIdx === QUICK_VISUAL_STEPS.length - 1
  document.querySelectorAll('[data-quick-step]').forEach(btn => {
    const active = Number(btn.dataset.quickStep) === quickStepIdx
    btn.classList.toggle('active', active)
    btn.setAttribute('aria-pressed', String(active))
  })
}
document.querySelectorAll('[data-quick-step]').forEach(btn => {
  btn.addEventListener('click', () => setQuickVisualStep(Number(btn.dataset.quickStep)))
})
$('vguide-quick-prev')?.addEventListener('click', () => setQuickVisualStep(quickStepIdx - 1))
$('vguide-quick-next')?.addEventListener('click', () => setQuickVisualStep(quickStepIdx + 1))
setQuickVisualStep(0)

const MANUAL_TABS = ['quick', 'board', 'wiring', 'coding', 'camera', 'faq']
let activeManualTab = 'quick'
function setManualTab(tabId) {
  if (!MANUAL_TABS.includes(tabId)) return
  activeManualTab = tabId
  document.querySelectorAll('[data-manual-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.manualTab === tabId)
  })
  MANUAL_TABS.forEach(id => {
    const panel = $(`manual-tab-${id}`)
    if (panel) panel.hidden = id !== tabId
  })
  const idx = MANUAL_TABS.indexOf(tabId)
  if ($('manual-prev-tab')) $('manual-prev-tab').disabled = idx === 0
  if ($('manual-next-tab')) $('manual-next-tab').disabled = idx === MANUAL_TABS.length - 1
}
document.querySelectorAll('[data-manual-tab]').forEach(btn => {
  btn.addEventListener('click', () => setManualTab(btn.dataset.manualTab))
})
$('manual-prev-tab')?.addEventListener('click', () => {
  const idx = MANUAL_TABS.indexOf(activeManualTab)
  if (idx > 0) setManualTab(MANUAL_TABS[idx - 1])
})
$('manual-next-tab')?.addEventListener('click', () => {
  const idx = MANUAL_TABS.indexOf(activeManualTab)
  if (idx < MANUAL_TABS.length - 1) setManualTab(MANUAL_TABS[idx + 1])
})
setManualTab('quick')

// Tab 1 (Smart Home): Interactive 4-Step Visual Storyboard
const HOUSE_VISUAL_STEPS = [
  { img: './guide/smart-home/01-build-room.svg', pill: 'ขั้นที่ 1', title: 'ลากสร้างห้อง', cue: '📐 ลากมุม → มุม (≥ 3×3)' },
  { img: './guide/smart-home/02-place-devices.svg', pill: 'ขั้นที่ 2', title: 'วางอุปกรณ์ IoT ในบ้าน', cue: '💡 ไฟ · 🌀 พัดลม · DHT11 · LDR01' },
  { img: './guide/smart-home/03-wire-circuit.svg', pill: 'ขั้นที่ 3', title: 'เชื่อมเข้าบอร์ด NKP_ONE', cue: '🔌 กดเสียบ JST (A0–A8)' },
  { img: './guide/smart-home/04-env-run.svg', pill: 'ขั้นที่ 4', title: 'ปรับค่าแล้วกด ▷ Run', cue: '💾 บันทึกโค้ด → ไฟติด พัดลมหมุน!' },
]
let houseStepIdx = 0
function setHouseVisualStep(index) {
  houseStepIdx = Math.max(0, Math.min(HOUSE_VISUAL_STEPS.length - 1, index))
  const step = HOUSE_VISUAL_STEPS[houseStepIdx]
  const img = $('hguide-quick-hero-img')
  const heroBtn = $('hguide-quick-hero-btn')
  if (img) {
    img.src = step.img
    img.alt = `${step.pill} ${step.title}`
  }
  if (heroBtn) {
    heroBtn.dataset.zoomSrc = step.img
    heroBtn.dataset.zoomTitle = `${step.pill}: ${step.title}`
  }
  if ($('hguide-quick-counter')) $('hguide-quick-counter').textContent = `ภาพ ${houseStepIdx + 1} / ${HOUSE_VISUAL_STEPS.length}`
  if ($('hguide-quick-pill')) $('hguide-quick-pill').textContent = step.pill
  if ($('hguide-quick-title')) $('hguide-quick-title').textContent = step.title
  if ($('hguide-quick-cue')) $('hguide-quick-cue').textContent = step.cue
  if ($('hguide-quick-prev')) $('hguide-quick-prev').disabled = houseStepIdx === 0
  if ($('hguide-quick-next')) $('hguide-quick-next').disabled = houseStepIdx === HOUSE_VISUAL_STEPS.length - 1
  document.querySelectorAll('[data-house-step]').forEach(btn => {
    const active = Number(btn.dataset.houseStep) === houseStepIdx
    btn.classList.toggle('active', active)
    btn.setAttribute('aria-pressed', String(active))
  })
}
document.querySelectorAll('[data-house-step]').forEach(btn => {
  btn.addEventListener('click', () => setHouseVisualStep(Number(btn.dataset.houseStep)))
})
$('hguide-quick-prev')?.addEventListener('click', () => setHouseVisualStep(houseStepIdx - 1))
$('hguide-quick-next')?.addEventListener('click', () => setHouseVisualStep(houseStepIdx + 1))
setHouseVisualStep(0)

// Pin buttons follow the coordinates of the simulator's flat NKP_ONE rendering.
const boardVisual = document.querySelector('#manual-tab-board .manual-board')
if (boardVisual) {
  const oldDiagram = boardVisual.querySelector('svg')
  if (oldDiagram) oldDiagram.setAttribute('hidden', '')
  const photo = document.createElement('div')
  photo.className = 'guide-board-photo'
  const canvas = document.createElement('canvas')
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'ภาพจำลองบอร์ด NKP_ONE แสดงตำแหน่งอุปกรณ์และหัวต่อ')
  drawBoardPreview(canvas, ALL_BOARDS.find(board => board.id === 'nkp_one'), true)
  photo.append(canvas)
  const points = [
    [1, 94, 79], [2, 91, 55], [3, 70, 20], [4, 14, 9],
    [5, 11, 50], [6, 68, 88], [7, 37, 86], [8, 91, 24],
  ]
  points.forEach(([number, x, y]) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'guide-board-point'
    button.style.left = x + '%'
    button.style.top = y + '%'
    button.textContent = String(number)
    button.setAttribute('aria-label', MANUAL_POINT_DETAILS[number].title)
    button.addEventListener('click', () => {
      activateManualPoint(number)
      photo.querySelectorAll('.guide-board-point').forEach(node => {
        node.classList.toggle('active', node === button)
        node.setAttribute('aria-pressed', String(node === button))
      })
    })
    photo.append(button)
  })
  boardVisual.append(photo)
  document.querySelectorAll('.manual-point-chip').forEach((chip, index) => {
    chip.addEventListener('click', () => {
      const point = photo.querySelectorAll('.guide-board-point')[index]
      if (point) point.click()
      else photo.querySelectorAll('.guide-board-point').forEach(node => {
        node.classList.remove('active')
        node.setAttribute('aria-pressed', 'false')
      })
    })
  })
  photo.querySelector('.guide-board-point')?.click()
}
const houseGuideButtons = [...document.querySelectorAll('[data-house-guide]')]
const housePager = document.createElement('div')
housePager.className = 'manual-pager'
housePager.innerHTML = '<button type="button" class="outline" data-house-prev>← หมวดก่อนหน้า</button><span aria-live="polite" data-house-progress></span><button type="button" class="outline" data-house-next>หมวดถัดไป →</button>'
document.querySelector('#house-manual .manual-main')?.append(housePager)
function updateHousePager() {
  const index = houseGuideButtons.findIndex(button => button.classList.contains('active'))
  housePager.querySelector('[data-house-prev]').disabled = index <= 0
  housePager.querySelector('[data-house-next]').disabled = index >= houseGuideButtons.length - 1
  housePager.querySelector('[data-house-progress]').textContent = (index + 1) + ' / ' + houseGuideButtons.length
}
houseGuideButtons.forEach(button => button.addEventListener('click', updateHousePager))
housePager.querySelector('[data-house-prev]').addEventListener('click', () => {
  const index = houseGuideButtons.findIndex(button => button.classList.contains('active'))
  if (index > 0) houseGuideButtons[index - 1].click()
})
housePager.querySelector('[data-house-next]').addEventListener('click', () => {
  const index = houseGuideButtons.findIndex(button => button.classList.contains('active'))
  if (index < houseGuideButtons.length - 1) houseGuideButtons[index + 1].click()
})
updateHousePager()

document.querySelectorAll('[data-wire-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    const filter = btn.dataset.wireFilter
    document.querySelectorAll('[data-wire-filter]').forEach(b => b.classList.toggle('active', b === btn))
    document.querySelectorAll('#vguide-wiring-grid .vguide-wire-card').forEach(card => {
      const types = (card.dataset.wire || '').split(' ')
      card.hidden = filter !== 'all' && !types.includes(filter)
    })
  })
})
$('oled-close')?.addEventListener('click', () => $('oled-dialog').close())
$('oled-clear')?.addEventListener('click', () => {
  oledBuffer = []
  units[0]?.model.setOledLines?.([])
  updateOledPopup()
})
function openKnobDialog() {
  updateOledPopup()
  const dialog = $('knob-dialog')
  if (!dialog) return
  if (!dialog.open) dialog.show()
  dialog.style.zIndex = '30'
}
function toggleKnobDialog() {
  const dialog = $('knob-dialog')
  if (!dialog) return
  if (dialog.open) {
    dialog.close()
    return
  }
  openKnobDialog()
}
$('knob-close')?.addEventListener('pointerdown', event => event.stopPropagation())
$('knob-close')?.addEventListener('click', event => {
  event.stopPropagation()
  $('knob-dialog')?.close?.()
})

function setupKnobDialogDrag() {
  const dialog = $('knob-dialog')
  const head = dialog?.querySelector('.knob-dialog-head')
  const stage = dialog?.closest('.viewport-stage')
  if (!dialog || !head || !stage) return

  const safeInset = 16
  let drag = null
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))

  const moveDialog = event => {
    if (!drag || event.pointerId !== drag.pointerId) return
    event.preventDefault()
    event.stopPropagation()
    const bounds = stage.getBoundingClientRect()
    const width = dialog.offsetWidth
    const height = dialog.offsetHeight
    const left = clamp(event.clientX - bounds.left - drag.offsetX, safeInset, bounds.width - width - safeInset)
    const top = clamp(event.clientY - bounds.top - drag.offsetY, safeInset, bounds.height - height - safeInset)
    dialog.style.left = `${left}px`
    dialog.style.top = `${top}px`
    dialog.style.right = 'auto'
    dialog.style.bottom = 'auto'
  }

  const stopDrag = event => {
    if (!drag || event.pointerId !== drag.pointerId) return
    event.preventDefault()
    event.stopPropagation()
    head.releasePointerCapture?.(event.pointerId)
    head.classList.remove('is-dragging')
    drag = null
  }

  head.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('#knob-close')) return
    const dialogBounds = dialog.getBoundingClientRect()
    event.preventDefault()
    event.stopPropagation()
    drag = {
      pointerId: event.pointerId,
      offsetX: event.clientX - dialogBounds.left,
      offsetY: event.clientY - dialogBounds.top
    }
    head.setPointerCapture?.(event.pointerId)
    head.classList.add('is-dragging')
  })
  head.addEventListener('pointermove', moveDialog)
  head.addEventListener('pointerup', stopDrag)
  head.addEventListener('pointercancel', stopDrag)
}
setupKnobDialogDrag()
$('oled-knob-status')?.addEventListener('click', openKnobDialog)
$('knob-slider')?.addEventListener('input', event => {
  const val = Number(event.target.value)
  knobValue = val
  units[0]?.model?.setKnobValue?.(val)
  updateOledPopup()
})
document.querySelectorAll('[data-knob-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    const val = Number(btn.dataset.knobPreset)
    knobValue = val
    units[0]?.model?.setKnobValue?.(val)
    updateOledPopup()
  })
})
setTimeout(() => $('welcome').remove(), 1400)

const world = $('world')
let labScene
const components = {
  ...Object.fromEntries(Object.entries(SCENARIOS).map(([type,label]) => [type, {label, pins:[], prop:true}])),
  tank: { label: 'ถังน้ำ', pins: [] },
  storage_tank: { label: 'ถังเก็บน้ำ', pins: [] },
  pot: { label: 'กระถางต้นไม้', pins: [] },
  light_source: { label: 'ไฟฉาย', pins: [] },
  climate_chamber: { label: 'ห้องจำลองสภาพอากาศ', pins: [] },
  ir_object: { label: 'วัตถุจำลองการตรวจจับ', pins: [] },
  ...Object.fromEntries(
    Object.entries(PRINCEBOT_PARTS).map(([key, part]) => [key, {
      label: part.label,
      shortLabel: part.shortLabel,
      pins: part.pins,
      connector: part.connector,
      isJst: part.connector === 'jst',
      category: part.category,
      description: part.description,
      princebot: true,
    }]),
  ),
  battery: { label: 'แบตเตอรี่ 7.4V', pins: ['+', '-'] },
  led: { label: 'LED', pins: ['A', 'K'] },
  resistor: { label: 'ตัวต้านทาน 220 Ω', pins: ['1', '2'] },
  switch: { label: 'สวิตช์', pins: ['1', '2'] },
  sensor: { label: 'DHT22', pins: ['VCC', 'DATA', 'NC', 'GND'] },
  servo: { label: 'Servo Motor', shortLabel: 'Servo', pins: ['SERVO'], connector: 'servo', hint: 'สาย Servo 3-pin (SERVO 1–4)' },
  ic: { label: 'IC 74HC00', pins: ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC'] },
  home: { label: 'Home', shortLabel: 'Home', pins: [], prop: true, hint: 'โมเดลบ้าน 3D' },
}

// Classroom UI gate only. The browser always starts in Student Mode.
let devMode = false
const presetSelect = $('sketch-preset')
function updateModeTools() {
  $('mode-button').hidden = devMode
  for (const element of document.querySelectorAll('[data-dev-only]')) {
    element.hidden = !devMode
    element.disabled = !devMode
  }
  presetSelect.replaceChildren()
  if (!devMode) return
  const prompt = new Option('เลือกชุดทดลองพร้อมต่อวงจร', '', true, true)
  prompt.disabled = true
  presetSelect.append(prompt, ...SKETCH_PRESETS.map(({ name, id }) => new Option(name, id)))
}
updateModeTools()
presetSelect.onchange = () => {
  const preset = SKETCH_PRESETS.find(p => p.id === presetSelect.value)
  presetSelect.value = '' // Allow reloading the same example after editing it.
  if (preset) loadExample(preset)
}

function loadExample(preset) {
  if (!devMode) return
  const board = units[0]
  if (!board) return
  const isHome = preset.id === 'home'
  const hasWork = (isHome && home.snapshot().length) || running || units.length > 1 || connections.length ||
    !isEmptySketch($('code').value)
  if (hasWork && !window.confirm('เปิดชุด “' + preset.name + '” และแทนที่' + (isHome ? 'ผังบ้าน วงจร และโค้ด' : 'วงจรกับโค้ด') + 'ปัจจุบันหรือไม่?\nกดเลิกทำเพื่อย้อนกลับได้')) return

  clearTimeout(saveTimer)
  pushHistory()
  const previous = historyStack[historyIndex]
  restoringState = true // Commit the complete kit as one undo step.
  try {
    if (home.open()) home.close()
    clearCircuit()
    selectMode()
    board.element.style.left = '50%'
    board.element.style.top = '50%'
    board.model.setAngles?.({ pitch: 0, yaw: 0, roll: 0 }, false)
    if (!powerOn) board.model.pressControl('power')
    usbConnected = true
    updateUsbUi()
    const left = board.element.offsetLeft - board.element.offsetWidth / 2 - 110
    const center = board.element.offsetTop
    function place(type, y, right = left) {
      const part = addUnit(type)
      part.element.style.left = (right - part.element.offsetWidth) + 'px'
      part.element.style.top = (y - part.element.offsetHeight / 2) + 'px'
      return part
    }
    function wire(a, b, kind = 'wire') {
      if (!a || !b) throw Error('ไม่พบพินของชุดทดลอง')
      connections.push({ a, b, kind, ...(kind === 'wire' ? {color: smartWireColor(a)} : {}), points: [] })
    }
    const battery = place('battery', center + 210)
    wire(battery.pins['+'], board.pins['5V'])
    wire(battery.pins['-'], board.pins.GND)
    if (isHome) {
      const temp = place('dht11', center - 180)
      const torch = place('light_source', center - 180, left - 225)
      const light = place('ldr01', torch.element.offsetTop, left - 225)
      if (!bindSensorToEnvironment(light, torch)) throw Error('จับคู่เซ็นเซอร์ไม่ได้')
      const relay = place('relay01', center)
      const fan = place('mini_fan', center, left - 225)
      const resistor = place('resistor', center + 175)
      const lamp = place('led', center + 175, left - 225)
      wire(temp.pins['JST 2.0'], board.pins.A5, 'jst')
      wire(light.pins['JST 2.0'], board.pins.A1, 'jst')
      wire(relay.pins['JST 2.0'], board.pins.A2, 'jst')
      wire(board.pins['5V'], relay.pins.C)
      wire(fan.pins['+'], relay.pins.NO)
      wire(fan.pins['-'], board.pins.GND)
      wire(board.pins.A4, resistor.pins['1'])
      wire(resistor.pins['2'], lamp.pins.A)
      wire(lamp.pins.K, board.pins.GND)
      syncClimatePair(temp, 33, 60)
      syncLightPair(torch, 20)
      syncEnvironmentUnits()
      home.setupDemo({board, temp, light, relay, fan, lamp})
      setDrawerTab('controls')
    } else if (preset.host) {
      const farm = preset.host === 'pot'
      const host = place(preset.host, center - (farm || preset.relay ? 165 : 0))
      const sensor = place(preset.sensor, host.element.offsetTop)
      const paired = host.type === 'storage_tank'
        ? mountOnStorageTank(sensor, host, { silent: true })
        : bindSensorToEnvironment(sensor, host)
      if (!paired) throw Error('จับคู่เซ็นเซอร์ไม่ได้')
      const sensorPort = board.pins[{ dht11: 'A5', ds18b20: 'A2' }[preset.sensor] ?? 'A0']
      wire(sensor.pins['JST 2.0'], sensorPort, 'jst')
      let supply = board.pins.M1
      if (preset.relay) {
        const relay = place('relay01', center + 130)
        wire(relay.pins['JST 2.0'], board.pins.A2, 'jst')
        wire(board.pins['5V'], relay.pins.C)
        supply = relay.pins.NO
      }
      if (farm) {
        const tank = place('storage_tank', center + 150, left - (preset.relay ? 270 : 0))
        const pump = place('water_pump', tank.element.offsetTop)
        dockPump(pump, tank, { silent: true })
        wire(pump.pins['+'], supply)
        wire(pump.pins['-'], board.pins.GND)
      } else if (preset.id === 'fan') {
        const fan = place('mini_fan', center + 130, left - 265)
        wire(fan.pins['+'], supply)
        wire(fan.pins['-'], board.pins.GND)
        syncClimatePair(host, 35, 60)
      } else if (preset.id === 'lighting') {
        const resistor = place('resistor', center + 145, left - 240)
        const led = place('led', center - 65, left - 305)
        wire(supply, resistor.pins['1'])
        wire(resistor.pins['2'], led.pins.A)
        wire(led.pins.K, board.pins.GND)
        syncLightPair(host, 15)
      }
      setDrawerTab('controls')
    }
    $('code').value = preset.code
    $('code').dispatchEvent(new Event('input'))
    blocksEditor.applyTemplate(preset.id)
    restoreSketch(false)
    syncControlsPanel()
    renderSignals()
    resetCamera()
    drawWires()
    setOutputTab('console')
    const hint = preset.name + ' · พร้อมทดลอง กด Run ' + preset.hint
    $('console').textContent = hint
    $('circuit-tip').textContent = hint
  } catch (error) {
    console.error(error)
    applyHistorySnapshot(previous)
    $('circuit-tip').textContent = 'เปิดชุดทดลองไม่สำเร็จ คืนค่าวงจรเดิมแล้ว'
    return
  } finally {
    restoringState = false
  }
  saveState()
}

let units = []
let connections = [] // Array of { a, b, kind: 'wire' | 'jst', color?: string, points?: Array<{x:number,y:number}> }
const environmentState = { light:55, temp:26, humid:60, distance:15 }
let nextUnit = 0
let pendingPin = null
let movingWire = null
const pinGuide = createPinGuide({
  getContext: () => ({
    board: boards[openedBoard >= 0 ? openedBoard : activeBoard],
    pendingPin,
    jstMode,
    servoMode,
    movingWire,
    connections,
    getLabel: unit => unit?.type === 'board'
      ? (boards[openedBoard >= 0 ? openedBoard : activeBoard]?.title ?? 'NKP_ONE')
      : (components[unit?.type]?.label ?? unit?.type ?? ''),
  }),
})
const missionsPanel = createMissionsPanel({
  panelEl: $('missions-panel'),
  toggleBtn: $('missions-toggle'),
  getContext: () => ({
    units,
    connections,
    running,
    powerOn,
    usbConnected,
    battery: hasBattery(),
  }),
  onSpawnMissingParts: partTypes => {
    selectMode()
    cancelPin()
    const added = []
    for (const partType of partTypes) {
      if (!units.some(u => u.type === partType)) {
        addUnit(partType)
        added.push(components[partType]?.label ?? partType)
      }
    }
    if (added.length) {
      renderSignals()
      drawWires()
      saveState()
      $('circuit-tip').textContent = `วางอุปกรณ์สำหรับบทเรียนแล้ว: ${added.join(', ')}`
    } else {
      $('circuit-tip').textContent = 'อุปกรณ์ของบทเรียนนี้วางครบอยู่บนโต๊ะแล้วครับ'
    }
  },
  onMissionComplete: () => {
    playSfx('missionComplete')
  },
})
$('missions-toggle')?.addEventListener('click', () => {
  if ($('lab').hidden) {
    if (!$('manual').hidden || !$('house-manual').hidden || !$('guide-chooser').hidden) closeManual()
    if ($('lab').hidden) {
      const saved = readSavedState()
      openLab(saved?.openedBoard === activeBoard ? saved : null)
    }
    missionsPanel.setOpen(true)
  }
})
let pendingWaypoints = []
let pendingCursor = null
let jstMode = false
let servoMode = false
let usbConnected = true
let uploadedSketch = null // what the board's flash holds
let latchedShort = null // wiring that burnt the board while running
let selectedUnit = null
let selectedWire = -1
let timer = null
let running = false
// The saved source is the latest explicit revision, even if it fails to compile.
let savedSketch = emptySketch()
let inspection = inspectSketch(savedSketch)
let runtimeError = null
let previousChecks = null
let ledSafetyWarningShown = false
let modes = {}
let outputs = {}
let oledBuffer = []
let sw1Pressed = false
let bootPressed = false
let sw1LatchUntil = 0
let sw1LatchTimer = null
let knobValue = 2048
let powerOn = true

function drawFittedOledLine(ctx, rawText, x, y, maxWidth, baseSize = 26, minSize = 14) {
  const text = String(rawText ?? '')
  let size = baseSize
  ctx.font = `bold ${size}px monospace`
  const measured = ctx.measureText(text).width
  if (measured > maxWidth) {
    size = Math.max(minSize, Math.floor(size * (maxWidth / measured)))
    ctx.font = `bold ${size}px monospace`
    while (size > minSize && ctx.measureText(text).width > maxWidth) {
      size -= 1
      ctx.font = `bold ${size}px monospace`
    }
  }
  ctx.fillText(text, x, y, maxWidth)
}

function drawOledToCanvas(canvas) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#071525'
  ctx.fillRect(0, 0, w, h)
  if (!boardPowered()) return
  if (isOledFrame(oledBuffer)) return drawOledFrame(ctx, oledBuffer, { ink: '#e0f7ff', paper: '#071525' })
  const currentBoard = boards[openedBoard >= 0 ? openedBoard : activeBoard]
  const isV2 = currentBoard?.id === 'nkp_v2'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = isV2 ? '#60a5fa' : '#57dfbd'
  ctx.font = 'bold 30px monospace'
  ctx.fillText(`${currentBoard?.title ?? 'NKP_ONE'} OLED`, 20, 34)
  ctx.strokeStyle = isV2 ? '#1d4ed8' : '#1f536e'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(18, 56)
  ctx.lineTo(w - 18, 56)
  ctx.stroke()
  ctx.fillStyle = '#e0f7ff'
  const lines = oledBuffer.length ? oledBuffer.slice(-3) : ['BOARD: READY', isV2 ? 'M1-M6 · S1-S5' : 'JST A0-A8 OK', 'Press Run']
  const maxWidth = w - 40
  lines.forEach((text, index) => {
    drawFittedOledLine(ctx, text, 20, 102 + index * 52, maxWidth, 26, 13)
  })
}

function updateOledPopup() {
  drawOledToCanvas($('oled-popup-canvas'))
  drawOledToCanvas($('oled-mini-canvas'))
  if ($('oled-power-status')) $('oled-power-status').textContent = `Power: ${powerOn ? 'ON' : 'OFF'}`
  if ($('oled-usb-status')) $('oled-usb-status').textContent = `USB: ${usbConnected ? 'เสียบอยู่' : 'ถอดอยู่'}`
  if ($('oled-sw1-status')) $('oled-sw1-status').textContent = `SW1: ${sw1Pressed ? 'กด' : 'ปล่อย'}`
  if ($('oled-knob-status')) $('oled-knob-status').textContent = `Knob: ${knobValue}`
  if ($('knob-slider') && Number($('knob-slider').value) !== knobValue) $('knob-slider').value = String(knobValue)
  if ($('knob-dialog-value')) $('knob-dialog-value').textContent = `${knobValue} (${Math.round((knobValue / 4095) * 100)}%)`
  if ($('knob-dial-needle')) {
    const deg = ((knobValue / 4095) * 2 - 1) * 135
    $('knob-dial-needle').setAttribute('transform', `rotate(${deg.toFixed(1)} 60 60)`)
  }
  if ($('oled-run-status')) $('oled-run-status').textContent = `Run: ${running ? 'กำลังรัน' : 'พร้อม'}`
  if ($('oled-inline-meta')) {
    $('oled-inline-meta').textContent = `Power: ${powerOn ? 'ON' : 'OFF'} · USB: ${usbConnected ? 'เสียบอยู่' : 'ถอดอยู่'} · SW1: ${sw1Pressed ? 'กด' : 'ปล่อย'} · Knob: ${knobValue}`
  }
}

function openLargeOled() {
  updateOledPopup()
  if ($('oled-dialog') && !$('oled-dialog').open) $('oled-dialog').showModal()
}
$('open-oled-top')?.addEventListener('click', openLargeOled)
$('expand-oled-inline')?.addEventListener('click', openLargeOled)
$('oled-mini-canvas')?.addEventListener('click', openLargeOled)

let activeOutputTab = 'console'
let serialRxBuffer = ''
const PLOTTER_COLORS = ['#57dfbd', '#38bdf8', '#facc15', '#fb7185', '#c084fc', '#fb923c']
const PLOTTER_MAX_POINTS = 80
const plotterSeries = new Map()

function clearPlotter() {
  plotterSeries.clear()
  drawPlotter()
}

function pushPlotterSample(text) {
  const sample = parsePlotterLine(text)
  if (!sample) return
  for (const [label, value] of Object.entries(sample)) {
    if (!plotterSeries.has(label)) {
      if (plotterSeries.size >= PLOTTER_COLORS.length) continue
      plotterSeries.set(label, {
        color: PLOTTER_COLORS[plotterSeries.size % PLOTTER_COLORS.length],
        values: [],
      })
    }
    const series = plotterSeries.get(label)
    series.values.push(value)
    if (series.values.length > PLOTTER_MAX_POINTS) series.values.shift()
  }
  if (activeOutputTab === 'plotter') drawPlotter()
}

function drawPlotter() {
  const canvas = $('plotter-canvas')
  const legend = $('plotter-legend')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#071322'
  ctx.fillRect(0, 0, w, h)

  if (!plotterSeries.size) {
    if (legend) legend.textContent = 'รอข้อมูลตัวเลขจาก Serial.println(...)'
    ctx.fillStyle = '#64748b'
    ctx.font = 'bold 16px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('ยังไม่มีข้อมูลกราฟ · กด Run แล้วพิมพ์ค่าตัวเลขใน Serial', w / 2, h / 2)
    return
  }

  let minVal = Infinity
  let maxVal = -Infinity
  let maxLen = 1
  for (const s of plotterSeries.values()) {
    maxLen = Math.max(maxLen, s.values.length)
    for (const v of s.values) {
      if (v < minVal) minVal = v
      if (v > maxVal) maxVal = v
    }
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return
  if (minVal === maxVal) {
    minVal -= 10
    maxVal += 10
  } else {
    const pad = (maxVal - minVal) * 0.12
    minVal -= pad
    maxVal += pad
  }

  const padL = 52
  const padR = 14
  const padT = 14
  const padB = 18
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  // Horizontal grid + Y-axis labels
  ctx.strokeStyle = '#182b44'
  ctx.lineWidth = 1
  ctx.fillStyle = '#7b93b0'
  ctx.font = 'bold 12px monospace'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4
    const y = padT + frac * plotH
    const val = maxVal - frac * (maxVal - minVal)
    ctx.beginPath()
    ctx.moveTo(padL, y)
    ctx.lineTo(w - padR, y)
    ctx.stroke()
    ctx.fillText(Math.abs(val) >= 100 ? String(Math.round(val)) : val.toFixed(1), padL - 6, y)
  }

  // Draw series lines & latest value dot (right-aligned to live edge)
  for (const s of plotterSeries.values()) {
    const vals = s.values
    if (!vals.length) continue
    const offset = maxLen - vals.length
    ctx.strokeStyle = s.color
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.beginPath()
    vals.forEach((v, idx) => {
      const x = padL + (maxLen === 1 ? plotW : ((offset + idx) / (maxLen - 1)) * plotW)
      const y = padT + (1 - (v - minVal) / (maxVal - minVal)) * plotH
      if (idx === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    const lastV = vals[vals.length - 1]
    const lastX = padL + plotW
    const lastY = padT + (1 - (lastV - minVal) / (maxVal - minVal)) * plotH
    ctx.fillStyle = s.color
    ctx.beginPath()
    ctx.arc(lastX, lastY, 4, 0, Math.PI * 2)
    ctx.fill()
  }

  if (legend) {
    legend.replaceChildren()
    for (const [label, s] of plotterSeries.entries()) {
      const last = s.values.at(-1)
      const tag = document.createElement('span')
      tag.className = 'plotter-tag'
      const sw = document.createElement('span')
      sw.className = 'plotter-swatch'
      sw.style.background = s.color
      const txt = document.createElement('span')
      txt.textContent = `${label}: ${Number.isInteger(last) ? last : last.toFixed(1)}`
      tag.append(sw, txt)
      legend.append(tag)
    }
  }
}

function sendSerialInput() {
  const input = $('serial-input')
  if (!input) return
  const text = input.value
  if (!text.length) return
  if (!usbConnected) {
    log('ส่ง Serial ไม่ได้ · เสียบสาย USB Type-C ก่อน', { mirrorOled: false, plot: false })
    return
  }
  input.value = ''
  serialRxBuffer += text + '\n'
  const output = $('console')
  if (output) {
    output.textContent = [...output.textContent.split('\n').slice(-24), '> ' + text].join('\n')
    output.scrollTop = output.scrollHeight
  }
}
$('serial-send')?.addEventListener('click', sendSerialInput)
$('serial-input')?.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault()
    sendSerialInput()
  }
})
$('plotter-clear')?.addEventListener('click', clearPlotter)

function setOutputTab(tab) {
  activeOutputTab = tab
  const isConsole = tab === 'console'
  const isOled = tab === 'oled'
  const isPlotter = tab === 'plotter'
  $('out-tab-console')?.setAttribute('aria-selected', String(isConsole))
  $('out-tab-oled')?.setAttribute('aria-selected', String(isOled))
  $('out-tab-plotter')?.setAttribute('aria-selected', String(isPlotter))
  if ($('out-pane-console')) $('out-pane-console').hidden = !isConsole
  if ($('out-pane-oled')) $('out-pane-oled').hidden = !isOled
  if ($('out-pane-plotter')) $('out-pane-plotter').hidden = !isPlotter
  if (isOled) updateOledPopup()
  if (isPlotter) drawPlotter()
}
$('out-tab-console')?.addEventListener('click', () => setOutputTab('console'))
$('out-tab-oled')?.addEventListener('click', () => setOutputTab('oled'))
$('out-tab-plotter')?.addEventListener('click', () => setOutputTab('plotter'))
let restoringState = false
let editorExpanded = true
let saveTimer = null
let activeWireColor = '#38bdf8'
let pendingWireColor = '#38bdf8'
let shortedWireIndices = new Set()
let currentDiagnostics = []
const WIRE_COLORS = [
  { hex: '#ef4444', label: 'แดง (VCC / 5V)' },
  { hex: '#1f2937', label: 'ดำ (GND)' },
  { hex: '#38bdf8', label: 'ฟ้า (สัญญาณ)' },
  { hex: '#22c55e', label: 'เขียว' },
  { hex: '#eab308', label: 'เหลือง' },
  { hex: '#f97316', label: 'ส้ม' },
  { hex: '#a855f7', label: 'ม่วง' },
  { hex: '#e2e8f0', label: 'ขาว' },
]
const historyStack = []
let historyIndex = -1
const MAX_HISTORY = 40
// Pre-mode work may contain solutions. Keep it available only in the teaching workspace.
const storageKey = () => devMode ? 'circuit-by-prince-bot-lab-v1' : 'circuit-by-prince-bot-student-v1'
const unsaved = new Map()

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
    const sim = unit.sim && typeof unit.sim === 'object' ? { ...unit.sim } : {}
    const rotation = unit.rotation && typeof unit.rotation === 'object' &&
      Number.isFinite(unit.rotation.pitch) &&
      Number.isFinite(unit.rotation.yaw) &&
      Number.isFinite(unit.rotation.roll)
      ? { pitch: unit.rotation.pitch, yaw: unit.rotation.yaw, roll: unit.rotation.roll }
      : null
    return {
      id: unit.id,
      type: unit.type,
      left: unit.left,
      top: unit.top,
      closed: unit.closed,
      sim,
      ...(rotation ? { rotation } : {}),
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
      ? [...Object.keys(boards[state.openedBoard].pins), ...Object.keys(getBoardAliases(boards[state.openedBoard]))]
      : components[unit.type].pins),
  ]))
  const occupied = new Set()
  const occupiedPumpHost = new Set()
  for (const unit of savedUnits) {
    if (unit.type === 'ds18b20' && unit.sim.tankId != null) {
      const {tankId} = unit.sim
      if (occupied.has(tankId) || !savedUnits.some(u => u.type === 'tank' && u.id === tankId)) {
        throw new Error('ไม่พบถังน้ำหรือมีหัววัดซ้ำ')
      }
      occupied.add(tankId)
    }
    if (unit.type === 'soil01' && unit.sim.potId != null) {
      const potId = unit.sim.potId
      if (occupied.has(potId) || !savedUnits.some(u => u.type === 'pot' && u.id === potId)) {
        throw new Error('ไม่พบกระถางหรือมีหัววัดซ้ำ')
      }
      occupied.add(potId)
    }
    if (unit.type === 'water_pump') {
      if (unit.sim.pumpPotId != null) {
        const pid = unit.sim.pumpPotId
        if (occupiedPumpHost.has(pid) || !savedUnits.some(u => u.type === 'pot' && u.id === pid)) {
          delete unit.sim.pumpPotId
        } else {
          occupiedPumpHost.add(pid)
        }
      }
      if (unit.sim.pumpTankId != null) {
        const tid = unit.sim.pumpTankId
        if (occupiedPumpHost.has(tid) || !savedUnits.some(u => (u.type === 'tank' || u.type === 'storage_tank') && u.id === tid)) {
          delete unit.sim.pumpTankId
        } else {
          occupiedPumpHost.add(tid)
        }
      }
    }
    if (unit.sim.storageTankId != null) {
      const stid = unit.sim.storageTankId
      if (!savedUnits.some(u => u.type === 'storage_tank' && u.id === stid)) {
        delete unit.sim.storageTankId
        delete unit.sim.storageMountSlot
      }
    }
  }
  const savedConnections = state.connections.map(connection => {
    const rawPair = Array.isArray(connection) ? connection : [connection?.a, connection?.b]
    const kind = !Array.isArray(connection) && ['jst', 'servo'].includes(connection?.kind) ? connection.kind : 'wire'
    if (rawPair.length !== 2) {
      throw new Error('Saved circuit lab contains an invalid wire.')
    }
    const endpoints = rawPair.map(endpoint => {
      if (!endpoint || !Number.isSafeInteger(endpoint.unitId) ||
          typeof endpoint.name !== 'string' ||
          !pinNames.get(endpoint.unitId)?.has(endpoint.name)) {
        throw new Error('สายไฟเชื่อมกับพินที่ไม่มีอยู่')
      }
      return { unitId: endpoint.unitId, name: endpoint.name }
    })
    if (endpoints[0].unitId === endpoints[1].unitId &&
        endpoints[0].name === endpoints[1].name) {
      throw new Error('สายไฟเชื่อมปลายเดียวกัน')
    }
    const color = !Array.isArray(connection) && typeof connection?.color === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(connection.color)
      ? connection.color
      : undefined
    const points = !Array.isArray(connection) && Array.isArray(connection?.points)
      ? connection.points
        .filter(pt => pt && Number.isFinite(pt.x) && Number.isFinite(pt.y))
        .slice(0, 24)
        .map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) }))
      : []
    return { a: endpoints[0], b: endpoints[1], kind, ...(color ? { color } : {}), points }
  })

  return {
    openedBoard: state.openedBoard,
    house: state.house,
    units: savedUnits,
    connections: savedConnections,
    code: state.code,
    sketchPending: state.sketchPending === true,
    blocks: state.blocks,
    editorExpanded: state.editorExpanded,
    usbConnected: typeof state.usbConnected === 'boolean' ? state.usbConnected : true,
    uploadedSketch: typeof state.uploadedSketch === 'string' ? state.uploadedSketch : null,
    environment: state.environment && typeof state.environment === 'object' ? state.environment : null,
    camera,
  }
}

function readSavedState() {
  if (unsaved.has(storageKey())) return unsaved.get(storageKey())
  let raw
  try {
    raw = localStorage.getItem(storageKey())
  } catch (error) {
    reportPersistenceError(error)
    return null
  }
  if (raw === null) return null
  try {
    return validateSavedState(JSON.parse(raw))
  } catch (error) {
    reportPersistenceError(error)
    try { localStorage.removeItem(storageKey()) } catch {}
    return null
  }
}

function serializeState() {
  return {
    version: 1,
    house: home.snapshot(),
    openedBoard,
    units: units.map(unit => ({
      id: unit.id,
      type: unit.type,
      left: unit.element.offsetLeft,
      top: unit.element.offsetTop,
      closed: unit.closed,
      sim: unit.type === 'water_pump'
        ? {
            ...(unit.sim ?? {}),
            ...(unit.dockedPot ? { pumpPotId: unit.dockedPot.id } : {}),
            ...(unit.dockedTank ? { pumpTankId: unit.dockedTank.id } : {}),
          }
        : unit.mountedOnStorageTank ? { ...unit.sim, storageTankId: unit.mountedOnStorageTank.id, storageMountSlot: unit.storageMountSlot ?? 0 }
        : unit.boundTank ? { ...unit.sim, tankId: unit.boundTank.id }
        : unit.boundPot ? { ...unit.sim, potId: unit.boundPot.id }
        : unit.boundLightSource ? { ...unit.sim, lightSourceId: unit.boundLightSource.id }
        : unit.boundClimateChamber ? { ...unit.sim, climateChamberId: unit.boundClimateChamber.id }
        : unit.boundIrTarget ? { ...unit.sim, irTargetId: unit.boundIrTarget.id }
        : unit.boundLdr ? { ...unit.sim, ldrId: unit.boundLdr.id }
        : unit.boundDht ? { ...unit.sim, dhtId: unit.boundDht.id }
        : unit.boundIrSensor ? { ...unit.sim, irSensorId: unit.boundIrSensor.id }
        : unit.sim ?? {},
      rotation: unit.model.getAngles?.(),
      ...(unit.type === 'servo' ? {servoAngle: unit.servoAngle} : {}),
    })),
    connections: connections.map(conn => ({
      // The battery header shares its pin names with the screw terminals, so save it by port.
      a: { unitId: conn.a.unit.id, name: conn.a.isBattery ? conn.a.port : conn.a.name },
      b: { unitId: conn.b.unit.id, name: conn.b.isBattery ? conn.b.port : conn.b.name },
      kind: conn.kind,
      ...(conn.color ? { color: conn.color } : {}),
      ...(conn.points?.length ? { points: conn.points.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) } : {}),
    })),
    code: $('code').value,
    sketchPending: sketchDirty(),
    blocks: blocksEditor.serializeBlocks(),
    editorExpanded,
    usbConnected,
    uploadedSketch,
    environment: { ...environmentState, clock: weather.serialize() },
    camera: getCameraState(),
  }
}

function updateHistoryButtons() {
  $('hb-undo').disabled = historyIndex <= 0
  $('hb-redo').disabled = historyIndex < 0 || historyIndex >= historyStack.length - 1
  const undoBtn = $('undo-btn')
  const redoBtn = $('redo-btn')
  if (undoBtn) undoBtn.disabled = historyIndex <= 0
  if (redoBtn) redoBtn.disabled = historyIndex < 0 || historyIndex >= historyStack.length - 1
}

function pushHistory() {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  // Undo edits the project; it cannot un-flash the board.
  const snapshot = JSON.stringify({ ...serializeState(), uploadedSketch: undefined })
  if (historyStack[historyIndex] === snapshot) return
  historyStack.splice(historyIndex + 1)
  historyStack.push(snapshot)
  if (historyStack.length > MAX_HISTORY) historyStack.shift()
  historyIndex = historyStack.length - 1
  updateHistoryButtons()
}

function applyHistorySnapshot(rawSnapshot) {
  if (!rawSnapshot) return
  let parsed
  try {
    parsed = validateSavedState(JSON.parse(rawSnapshot))
  } catch {
    return
  }
  stop()
  cancelPin()
  restoringState = true
  try {
    applyEnvironmentState(parsed.environment)
    for (const unit of units) disposeUnit(unit)
    units = []
    connections = []
    syncControlsPanel()
    clearSelection()
    nextUnit = 0
    for (const savedUnit of parsed.units) addUnit(savedUnit.type, savedUnit)
    nextUnit = Math.max(...units.map(unit => unit.id)) + 1
    soilLab.restore()
    waterLab.restore()
    restorePumpDocks()
    restoreStorageTankMounts()
    restoreEnvironmentBindings()
    const unitsById = new Map(units.map(unit => [unit.id, unit]))
    connections = parsed.connections.map(({ a, b, kind, color, points }) => {
      const first = unitsById.get(a.unitId)?.pins[a.name]
      const second = unitsById.get(b.unitId)?.pins[b.name]
      if (!first || !second) throw new Error('Unable to restore wire.')
      return { a: first, b: second, kind, ...(color ? { color } : {}), points: points ?? [] }
    })
    home.restore(parsed.house)
    usbConnected = parsed.usbConnected
    updateUsbUi()
    $('code').value = parsed.code
    $('code').dispatchEvent(new Event('input'))
    blocksEditor.restoreBlocks(parsed.blocks)
    restoreSketch(parsed.sketchPending)
    $('console').textContent = restoredSketchMessage()
    drawWires()
    syncEnvironmentUnits()
    renderSignals()
  } finally {
    restoringState = false
  }
  saveState()
  updateHistoryButtons()
}

function undo() {
  if (historyIndex <= 0) return
  historyIndex--
  applyHistorySnapshot(historyStack[historyIndex])
}

function redo() {
  if (historyIndex < 0 || historyIndex >= historyStack.length - 1) return
  historyIndex++
  applyHistorySnapshot(historyStack[historyIndex])
}

$('undo-btn')?.addEventListener('click', undo)
$('redo-btn')?.addEventListener('click', redo)

function saveState(recordHistory = true) {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  const state = serializeState()
  if (recordHistory) pushHistory()
  try {
    localStorage.setItem(storageKey(), JSON.stringify(state))
    unsaved.delete(storageKey())
  } catch (error) {
    unsaved.set(storageKey(), state)
    reportPersistenceError(error)
  }
}

function scheduleSave() {
  if (restoringState || openedBoard < 0 || $('lab').hidden) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveState, 180)
}

function clearSavedState() {
  unsaved.delete(storageKey())
  clearTimeout(saveTimer)
  try {
    localStorage.removeItem(storageKey())
  } catch (error) {
    reportPersistenceError(error)
  }
}

window.addEventListener('pagehide', saveState)

function updateUsbUi() {
  const btn = $('usb-toggle')
  if (btn) {
    btn.setAttribute('aria-pressed', String(usbConnected))
    btn.textContent = usbConnected ? 'USB Type-C: เสียบอยู่' : 'USB Type-C: ถอดออก'
  }
  const boardUnit = units[0]
  boardUnit?.model.setUsbConnected?.(usbConnected)
  if (!usbConnected && running && hasBattery()) log('ถอดสาย USB Type-C แล้ว — บอร์ดยังรันโค้ดที่อัปโหลดไว้ด้วยแบตเตอรี่ แต่ Serial Monitor จะไม่รับข้อความ')
  renderSignals()
  updateOledPopup()
}

$('usb-toggle').onclick = () => {
  usbConnected = !usbConnected
  updateUsbUi()
  $('circuit-tip').textContent = usbConnected
    ? 'เสียบสาย USB Type-C แล้ว — อัปโหลดโค้ดได้ และจ่ายไฟ 3.3V ให้บอร์ด'
    : 'ถอดสาย USB Type-C ออกแล้ว — กดปุ่ม USB Type-C อีกครั้งเพื่อเสียบกลับ'
  scheduleSave()
}

function setJstMode(active) {
  jstMode = active
  world.classList.toggle('jst-mode', active)
  $('jst-toggle').setAttribute('aria-pressed', String(active))
  if (active) {
    setServoMode(false)
    $('wire-toggle').setAttribute('aria-pressed', 'false')
    $('circuit-tip').textContent = 'โหมดสาย JST 2.0 3-pin: คลิกพอร์ต A0–A8 ของบอร์ด และคลิกช่อง JST 2.0 ของเซนเซอร์เพื่อเสียบสาย 3 เส้น'
  }
  pinGuide.refreshHighlights(units)
}

$('jst-toggle').onclick = () => {
  selectMode()
  if (jstMode) {
    cancelPin()
  } else {
    cancelPin()
    setJstMode(true)
  }
}

function setServoMode(active) {
  servoMode = active
  world.classList.toggle('servo-mode', active)
  $('servo-cable-toggle')?.setAttribute('aria-pressed', String(active))
  if (active) {
    if (jstMode) {
      jstMode = false
      world.classList.remove('jst-mode')
      $('jst-toggle').setAttribute('aria-pressed', 'false')
    }
    $('wire-toggle').setAttribute('aria-pressed', 'false')
    $('circuit-tip').textContent = 'โหมดสาย Servo 3-pin (เหลือง–แดง–ดำ): คลิกช่อง SERVO 1–4 บนบอร์ด และคลิกหัวต่อ SERVO ของ Servo Motor'
  }
  pinGuide.refreshHighlights(units)
}

$('servo-cable-toggle')?.addEventListener('click', () => {
  selectMode()
  if (servoMode) {
    cancelPin()
  } else {
    cancelPin()
    setServoMode(true)
  }
})

function disposeUnit(unit) {
  unit.model.dispose()
  unit.element.remove()
  unit.controlCard?.remove()
}

function openLab(restoredState = null) {
  const board = boards[activeBoard]
  $('lab').inert = false
  const controlsPanel = $('controls-panel')
  if (controlsPanel) {
    controlsPanel.inert = false
  }
  const isNewLab = openedBoard !== activeBoard
  if (isNewLab) {
    units.forEach(disposeUnit)
    units = []
    connections = []
    syncControlsPanel()
    openedBoard = activeBoard
    clearSelection()
    nextUnit = 0
  }
  $('lab-board').textContent = board.title
  $('picker').hidden = true
  $('lab').hidden = false
  syncTopActions('lab')
  setControlsFolded(true)
  if (!labScene) {
    labScene = createLabScene(world)
    new ResizeObserver(drawWires).observe(world.parentElement)
  }
  requestAnimationFrame(() => {
    labScene?.resize?.()
    labScene?.invalidate?.()
  })
  updateViewToggle()

  if (isNewLab) {
    if (!restoredState) { restoreWeather(null); resetCamera() }
    if (restoredState) {
      try {
        applyEnvironmentState(restoredState.environment)
        for (const savedUnit of restoredState.units) addUnit(savedUnit.type, savedUnit)
        nextUnit = Math.max(...units.map(unit => unit.id)) + 1
        soilLab.restore()
        waterLab.restore()
        restorePumpDocks()
        restoreStorageTankMounts()
        restoreEnvironmentBindings()
        const unitsById = new Map(units.map(unit => [unit.id, unit]))
        connections = restoredState.connections.map(({ a, b, kind, color, points }) => {
          const first = unitsById.get(a.unitId)?.pins[a.name]
          const second = unitsById.get(b.unitId)?.pins[b.name]
          if (!first || !second) throw new Error('Unable to restore a wire to its saved pins.')
          return { a: first, b: second, kind, ...(color ? { color } : {}), points: points ?? [] }
        })
        usbConnected = restoredState.usbConnected
        uploadedSketch = restoredState.uploadedSketch
        updateUsbUi()
        $('code').value = restoredState.code
        syncEnvironmentUnits()
      } catch (error) {
        console.error('Unable to restore the saved Lab state. Starting with a fresh board.', error)
        try { localStorage.removeItem(storageKey()) } catch {}
        for (const unit of units) disposeUnit(unit)
        units = []
        connections = []
        syncControlsPanel()
        clearSelection()
        nextUnit = 0
        addUnit('board')
        usbConnected = true
        uploadedSketch = null
        updateUsbUi()
        $('code').value = emptySketch(boards[openedBoard])
      }
    } else {
      addUnit('board')
      usbConnected = true
      uploadedSketch = null
      updateUsbUi()
      $('code').value = emptySketch(boards[openedBoard])
    }
    $('code').dispatchEvent(new Event('input'))
    blocksEditor.restoreBlocks(restoredState?.blocks)
    restoreSketch(restoredState?.sketchPending)
    $('console').textContent = restoredState
      ? restoredSketchMessage()
      : devMode ? 'เลือกชุดทดลองเพื่อต่อวงจรอัตโนมัติ แล้วกด Run'
        : 'ต่อวงจรและเขียนโค้ดด้วย Code หรือ Block Code แล้วกด Run'
    renderSignals()
  }
  if (isNewLab) home.restore(restoredState?.house)
  syncControlsPanel()
  updateOledPopup()
  window.scrollTo(0, 0)
  requestAnimationFrame(() => {
    labScene?.resume?.()
    fitView()
    drawWires()
  })
  $('run').focus()
  if (!restoringState) {
    historyStack.length = 0
    historyIndex = -1
    saveState()
  }
}

$('back').onclick = () => {
  const dialog = $('confirm-back-dialog')
  if (dialog && !dialog.open) dialog.showModal()
}

$('confirm-back-cancel')?.addEventListener('click', () => {
  $('confirm-back-dialog')?.close()
})

$('confirm-back-ok')?.addEventListener('click', () => {
  $('confirm-back-dialog')?.close()
  home.close()
  stop()
  activePumpStreams = []
  labScene?.setPumpStreams([])
  cancelPin()
  saveState(false)
  $('lab').hidden = true
  $('picker').hidden = false
  syncTopActions('picker')
  if (!devMode) clearSavedState()
  else clearTimeout(saveTimer)
  resetWorkspace(false)
  cards[activeBoard]?.focus()
})

function updateViewToggle() {
  const tilted = !getCameraState().topView
  world.classList.toggle('tilted', tilted)
  $('view-toggle').textContent = tilted ? 'มุมมอง 3D' : 'มุมมองด้านบน'
  $('view-toggle').setAttribute('aria-pressed', tilted)
}
$('view-toggle').onclick = () => {
  setTopView(!getCameraState().topView)
  updateViewToggle()
}

let labelsVisible = true
function setLabelsVisible(visible) {
  labelsVisible = visible
  world.classList.toggle('hide-labels', !visible)
  const btn = $('labels-toggle')
  if (btn) {
    btn.setAttribute('aria-pressed', String(visible))
    btn.textContent = visible ? 'ป้ายชื่อ: เปิด' : 'ป้ายชื่อ: ปิด'
  }
}
$('labels-toggle')?.addEventListener('click', () => {
  setLabelsVisible(!labelsVisible)
})

$('wire-toggle').onclick = () => {
  selectMode()
  if ($('wire-toggle').getAttribute('aria-pressed') === 'true') {
    cancelPin()
  } else {
    cancelPin()
    $('wire-toggle').setAttribute('aria-pressed', 'true')
    $('circuit-tip').textContent = 'โหมดสายจัมเปอร์: เลือกพินต้นทางและพินปลายทาง'
  }
}

// Populate Left Smart Drawer component catalog (PrinceBot sensors & pump + basic parts)
const partPreviewCache = new Map()
const partPreviewUnavailable = new Set()
const partHoverPreview = $('part-hover-preview')
const partHoverImage = partHoverPreview.querySelector('.part-hover-preview-image')
const partHoverPlaceholder = partHoverPreview.querySelector('.part-hover-preview-placeholder')
const partHoverTitle = partHoverPreview.querySelector('strong')
const partHoverDescription = partHoverPreview.querySelector('.part-hover-preview-description')
const partHoverPins = partHoverPreview.querySelector('.part-hover-preview-pins')
let partHoverTimer = 0
let hoveredPartCard = null

function hidePartHoverPreview() {
  clearTimeout(partHoverTimer)
  partHoverTimer = 0
  hoveredPartCard = null
  partHoverPreview.hidden = true
  partHoverPreview.setAttribute('aria-hidden', 'true')
}

function positionPartHoverPreview(button) {
  const drawer = $('controls-panel')
  const buttonRect = button.getBoundingClientRect()
  const drawerRect = drawer.getBoundingClientRect()
  const cardRect = partHoverPreview.getBoundingClientRect()
  const margin = 8
  let left = drawerRect.right + 10
  if (left + cardRect.width > window.innerWidth - margin) {
    left = Math.max(margin, window.innerWidth - cardRect.width - margin)
  }
  const top = Math.max(margin, Math.min(buttonRect.top, window.innerHeight - cardRect.height - margin))
  partHoverPreview.style.left = `${left}px`
  partHoverPreview.style.top = `${top}px`
}

async function createPartPreviewSnapshot(type) {
  try {
    return await renderLabModelPreview(type, { width: 360, height: 240, pitch: 16, yaw: -16 })
  } catch (error) {
    console.warn(`ไม่สามารถสร้างภาพพรีวิวอุปกรณ์ ${type} ได้`, error)
    return null
  }
}

async function loadPartPreview(type) {
  if (partPreviewCache.has(type) || partPreviewUnavailable.has(type)) return
  const dataUrl = await createPartPreviewSnapshot(type)
  if (dataUrl) partPreviewCache.set(type, dataUrl)
  else partPreviewUnavailable.add(type)
}

function showPartHoverPreview(button, type, part) {
  hoveredPartCard = button
  const meta = getPartMeta(type)
  partHoverTitle.textContent = part.label
  partHoverDescription.textContent = part.category || meta?.category || meta?.description || part.description || 'อุปกรณ์ 3D'
  partHoverPins.textContent = part.hint || (part.isJst
    ? 'JST 2.0 (A0–A8)'
    : (part.pins?.length ? part.pins.join(' · ') : 'ไม่มีพินเชื่อมต่อ'))
  const cachedImage = partPreviewCache.get(type)
  partHoverImage.hidden = !cachedImage
  partHoverPlaceholder.hidden = Boolean(cachedImage)
  partHoverPlaceholder.textContent = type === 'home' && !cachedImage ? 'กำลังโหลดโมเดล...' : part.label
  if (cachedImage) partHoverImage.src = cachedImage
  partHoverPreview.hidden = false
  partHoverPreview.setAttribute('aria-hidden', 'false')
  positionPartHoverPreview(button)
  if (!cachedImage) {
    void loadPartPreview(type).then(() => {
      if (hoveredPartCard !== button || partHoverPreview.hidden) return
      const dataUrl = partPreviewCache.get(type)
      if (!dataUrl) {
        partHoverPlaceholder.textContent = 'โหลดโมเดลไม่สำเร็จ'
        return
      }
      partHoverImage.src = dataUrl
      partHoverImage.hidden = false
      partHoverPlaceholder.hidden = true
    })
  }
}

let addedBasicDivider = false
let addedPropDivider = false
const pbHeader = document.createElement('div')
pbHeader.className = 'part-menu-divider'
pbHeader.textContent = 'PRINCEBOT 3D PARTS'
$('part-buttons').append(pbHeader)
for (const [type, part] of Object.entries(components)) {
  if (type === 'pot' || type === 'tank' || type === 'storage_tank' || type === 'light_source' || type === 'climate_chamber' || type === 'ir_object') continue
  if (part.prop && !Object.hasOwn(SCENARIOS, type) && !addedPropDivider) {
    addedPropDivider = true
    const divider = document.createElement('div')
    divider.className = 'part-menu-divider'
    divider.textContent = '3D PROPS'
    $('part-buttons').append(divider)
  } else if (!part.princebot && !part.prop && !addedBasicDivider) {
    addedBasicDivider = true
    const divider = document.createElement('div')
    divider.className = 'part-menu-divider'
    divider.textContent = 'BASIC PARTS'
    $('part-buttons').append(divider)
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'drawer-part-card'
  const pinHint = part.hint || (part.isJst ? 'JST 2.0 (A0–A8)' : (part.pins?.length ? part.pins.join(' · ') : '3D Model'))
  const meta = document.createElement('span')
  meta.className = 'drawer-part-meta'
  const strong = document.createElement('strong')
  strong.textContent = part.label
  const small = document.createElement('small')
  small.textContent = pinHint
  meta.append(strong, small)
  const plus = document.createElement('span')
  plus.className = 'drawer-part-plus'
  plus.setAttribute('aria-hidden', 'true')
  plus.textContent = '+'
  button.append(meta, plus)
  button.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return
    clearTimeout(partHoverTimer)
    hoveredPartCard = button
    partHoverTimer = window.setTimeout(() => {
      partHoverTimer = 0
      showPartHoverPreview(button, type, part)
    }, 180)
  })
  button.addEventListener('pointerleave', hidePartHoverPreview)
  button.onclick = () => {
    hidePartHoverPreview()
    selectMode()
    cancelPin()
    const unit = addUnit(type)
    renderSignals()
    unit.visual.focus({preventScroll:true})
  }
  if (Object.hasOwn(SCENARIOS, type)) {
    small.textContent = {
      scene_home: 'LED · พัดลม',
      scene_greenhouse: 'ความชื้นดิน · แสง · พัดลม',
      scene_door: 'เซอร์โว · ระยะวัตถุ',
      scene_parking: 'ระยะวัตถุ · เซอร์โว · LED',
      scene_traffic: 'LED 3 ดวง ตามลำดับแดง เหลือง เขียว',
      scene_water: 'ระดับน้ำในถัง · ปั๊มน้ำ',
      scene_factory: 'มอเตอร์ · ระยะวัตถุ',
      scene_security: 'ระยะวัตถุ · Buzzer · LED',
    }[type]
    $('scenario-list').append(button)
  } else $('part-buttons').append(button)
}
$('drawer-pane-parts').addEventListener('scroll', hidePartHoverPreview, { passive: true })

// Populate landing-page 3D Component Showcase (6 hardware + 2 straight ready-to-plug cable previews)
const partCardsEl = $('part-cards')
if (partCardsEl) {
  const showcaseEntries = [
    ...Object.entries(PRINCEBOT_PARTS),
    ...Object.entries(PRINCEBOT_CABLES),
  ]
  if ($('parts-count')) $('parts-count').textContent = `${showcaseEntries.length} อุปกรณ์`
  for (const [type, part] of showcaseEntries) {
    const button = document.createElement('button')
    button.className = 'card'
    button.type = 'button'
    button.innerHTML = `<span class="board-art"><span class="part-card-preview"></span></span><span class="card-caption"><strong>${part.label}</strong><small>${part.category}</small></span>`
    const previewModel = createModel(type)
    previewModel.element.tabIndex = -1
    previewModel.setView(16, -16)
    button.querySelector('.part-card-preview').append(previewModel.element)
    button.onclick = () => inspectPart3d(type)
    partCardsEl.append(button)
  }
}

function attachBoardPins(unit, board) {
  const overlay = unit.visual.querySelector('.model-object')
  for (const { name, port, isJst = false, isServo = false, battery: isBattery = false, x, y, z = 8 } of getBoardSockets(board)) {
    const pin = document.createElement('button')
    const classes = ['pin', 'board-pin']
    if (isJst) classes.push('jst-socket')
    if (isServo) classes.push('servo-socket')
    pin.className = classes.join(' ')
    const displayLabel = port ? `${port} (${name})` : name
    pin.dataset.name = displayLabel
    pin.type = 'button'
    pin.textContent = displayLabel
    pin.setAttribute('aria-label', board.title + ' ' + displayLabel)
    pin.title = displayLabel + ' · ' + board.pins[name]
    pin.style.transform = 'translate(-50%,-50%)'
    const socket = { unit, name, port, isJst, isServo, isBattery, element: pin, x, y, z }
    unit.pins[name] ??= socket
    if (port) unit.pins[port] = socket
    unit.sockets.push(socket)
    pin.onclick = () => connect(socket)
    pinGuide.bindPin(socket)
    overlay.append(pin)
  }
  unit.model.setOnUpdate(() => {
    for (const socket of unit.sockets) {
      const position = unit.model.projectPoint(socket)
      socket.element.style.left = position.x + 'px'
      socket.element.style.top = position.y + 'px'
    }
  })
}

function createRangeRow(labelText, min, max, step, value, formatValue, onInput) {
  const row = document.createElement('label')
  row.className = 'sensor-row'
  const top = document.createElement('div')
  top.className = 'sensor-row-top'
  const nameSpan = document.createElement('span')
  nameSpan.textContent = labelText
  const valEl = document.createElement('b')
  valEl.textContent = formatValue(value)
  top.append(nameSpan, valEl)

  const input = document.createElement('input')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.value = String(value)
  input.addEventListener('pointerdown', e => e.stopPropagation())
  input.addEventListener('input', () => {
    const num = Number(input.value)
    valEl.textContent = formatValue(num)
    onInput(num)
  })
  row.append(top, input)
  return { row, valEl, input }
}

let controlsFolded = true
let drawerTab = 'parts'

const tabs = ['parts', 'controls', 'environment']
function setDrawerTab(tab) {
  drawerTab = tab
  for (const id of tabs) {
    $('drawer-tab-' + id).setAttribute('aria-selected', String(tab === id))
    $('drawer-pane-' + id).hidden = tab !== id
  }
}
for (const id of tabs) $('drawer-tab-' + id).onclick = () => setDrawerTab(id)

const soilLab = createSoilLab({
  all: () => units, range: createRangeRow, changed: renderSignals,
  save: scheduleSave, redraw: drawWires, persistTick: () => saveState(false),
  syncPanel: () => syncControlsPanel(),
})

const waterLab = createWaterLab({
  all: () => units, range: createRangeRow, changed: renderSignals, save: scheduleSave,
  syncPanel: () => syncControlsPanel(),
})

function clampEnvValue(value, min, max, fallback) {
  const num = Number(value)
  return Number.isFinite(num) ? Math.min(max, Math.max(min, Math.round(num))) : fallback
}

function redrawEnvironmentBindings() {
  for (const unit of units) {
    if (unit.boundLightSource && !units.includes(unit.boundLightSource)) unit.boundLightSource = null
    if (unit.boundIrTarget && !units.includes(unit.boundIrTarget)) unit.boundIrTarget = null
    if (unit.type === 'dht11' || unit.type === 'sensor') {
      if (!units.includes(unit.boundClimateChamber)) unit.boundClimateChamber = null
      unit.element.classList.toggle('dht-in-chamber', !!unit.boundClimateChamber)
    }
    if (unit.boundLdr && !units.includes(unit.boundLdr)) unit.boundLdr = null
    if (unit.boundDht && !units.includes(unit.boundDht)) unit.boundDht = null
    if (unit.boundIrSensor && !units.includes(unit.boundIrSensor)) unit.boundIrSensor = null
    if (unit.irStatusBadge) unit.irStatusBadge.hidden = true
  }
  syncControlsPanel()
  renderSignals()
  drawWires()
}

function restoreEnvironmentBindings() {
  for (const unit of units) {
    if (unit.type === 'ldr01' && unit.sim.lightSourceId != null) {
      const source = units.find(u => u.type === 'light_source' && u.id === unit.sim.lightSourceId)
      if (source) { unit.boundLightSource = source; source.boundLdr = unit }
      delete unit.sim.lightSourceId
    }
    if ((unit.type === 'dht11' || unit.type === 'sensor') && unit.sim.climateChamberId != null) {
      const chamber = units.find(u => u.type === 'climate_chamber' && u.id === unit.sim.climateChamberId)
      if (chamber) { unit.boundClimateChamber = chamber; chamber.boundDht = unit }
      delete unit.sim.climateChamberId
    }
    if (unit.type === 'ir_sensor' && unit.sim.irTargetId != null) {
      const target = units.find(u => u.type === 'ir_object' && u.id === unit.sim.irTargetId)
      if (target) { unit.boundIrTarget = target; target.boundIrSensor = unit }
      delete unit.sim.irTargetId
    }
  }
  for (const unit of units) {
    if (unit.type === 'light_source' && unit.sim.ldrId != null) {
      const sensor = units.find(u => u.type === 'ldr01' && u.id === unit.sim.ldrId)
      if (sensor) { unit.boundLdr = sensor; sensor.boundLightSource = unit }
      delete unit.sim.ldrId
    }
    if (unit.type === 'climate_chamber' && unit.sim.dhtId != null) {
      const sensor = units.find(u => (u.type === 'dht11' || u.type === 'sensor') && u.id === unit.sim.dhtId)
      if (sensor) { unit.boundDht = sensor; sensor.boundClimateChamber = unit }
      delete unit.sim.dhtId
    }
    if (unit.type === 'ir_object' && unit.sim.irSensorId != null) {
      const sensor = units.find(u => u.type === 'ir_sensor' && u.id === unit.sim.irSensorId)
      if (sensor) { unit.boundIrSensor = sensor; sensor.boundIrTarget = unit }
      delete unit.sim.irSensorId
    }
  }
  redrawEnvironmentBindings()
}

function applyEnvironmentState(saved) {
  restoreWeather(saved?.clock)
  if (!saved) return
  environmentState.light = clampEnvValue(saved.light, 0, 100, 55)
  environmentState.temp = clampEnvValue(saved.temp, 0, 50, 26)
  environmentState.humid = clampEnvValue(saved.humid, 0, 100, 60)
  environmentState.distance = clampEnvValue(saved.distance, 0, 30, 15)
  updateEnvironmentCards()
}

function applyLightUi(unit) {
  if (!unit) return
  const v = clampEnvValue(unit.sim.light, 0, 100, 55)
  unit.sim.light = v
  if (unit.envLightInput) {
    unit.envLightInput.input.value = String(v)
    unit.envLightInput.valEl.textContent = `${v}% (ADC ${Math.round(v / 100 * 4095)})`
  }
}

function applyClimateUi(unit) {
  if (!unit) return
  const t = clampEnvValue(unit.sim.temp, 0, 50, 26)
  const h = clampEnvValue(unit.sim.humid, 0, 100, 60)
  unit.sim.temp = t
  unit.sim.humid = h
  if (unit.envTempInput) {
    unit.envTempInput.input.value = String(t)
    unit.envTempInput.valEl.textContent = unit.type === 'climate_chamber' ? `${t} °C` : `${t}°C`
  }
  if (unit.envHumidInput) {
    unit.envHumidInput.input.value = String(h)
    unit.envHumidInput.valEl.textContent = unit.type === 'climate_chamber' ? `${h}% RH` : unit.type === 'dht11' ? `${h}%RH` : `${h}%`
  }
}

function applyIrUi(unit) {
  if (!unit) return
  const d = clampEnvValue(unit.sim.distance, 0, 30, 15)
  unit.sim.distance = d
  if (unit.type === 'ir_sensor') {
    unit.sim.irLevel = Math.round((30 - d) / 30 * 100)
    unit.sim.threshold = 67
  }
  if (unit.envDistanceInput) {
    unit.envDistanceInput.input.value = String(d)
    unit.envDistanceInput.valEl.textContent = `${d} cm`
  }
  const label = d <= 10 ? 'ตรวจพบวัตถุ (0 / LOW)' : 'ไม่พบวัตถุ (1 / HIGH)'
  if (unit.irBadge) unit.irBadge.textContent = label
  if (unit.irStatusBadge) unit.irStatusBadge.textContent = label
}

function syncLightPair(unit, light) {
  if (findControlParent(unit)) return
  unit.sim.light = clampEnvValue(light, 0, 100, 55)
  applyLightUi(unit)
  const partner = unit.type === 'light_source' ? unit.boundLdr : null
  if (partner) {
    partner.sim.light = unit.sim.light
    applyLightUi(partner)
  }
  renderSignals()
  scheduleSave()
}

function syncClimatePair(unit, temp, humid) {
  if (findControlParent(unit)) return
  unit.sim.temp = clampEnvValue(temp, 0, 50, 26)
  unit.sim.humid = clampEnvValue(humid, 0, 100, 60)
  applyClimateUi(unit)
  const partner = unit.type === 'climate_chamber' ? unit.boundDht : null
  if (partner) {
    partner.sim.temp = unit.sim.temp
    partner.sim.humid = unit.sim.humid
    applyClimateUi(partner)
  }
  renderSignals()
  scheduleSave()
}

function syncIrPair(unit, distance) {
  if (findControlParent(unit)) return
  unit.sim.distance = clampEnvValue(distance, 0, 30, 15)
  applyIrUi(unit)
  const partner = unit.type === 'ir_object' ? unit.boundIrSensor : null
  if (partner) {
    partner.sim.distance = unit.sim.distance
    applyIrUi(partner)
  }
  renderSignals()
  scheduleSave()
}

function syncEnvironmentUnits() {
  for (const unit of units) {
    if (unit.type === 'light_source') {
      applyLightUi(unit)
      if (unit.boundLdr) {
        unit.boundLdr.sim.light = unit.sim.light
        applyLightUi(unit.boundLdr)
      }
    } else if (unit.type === 'ldr01' && !unit.boundLightSource) {
      applyLightUi(unit)
    } else if (unit.type === 'climate_chamber') {
      applyClimateUi(unit)
      if (unit.boundDht) {
        unit.boundDht.sim.temp = unit.sim.temp
        unit.boundDht.sim.humid = unit.sim.humid
        applyClimateUi(unit.boundDht)
      }
    } else if ((unit.type === 'dht11' || unit.type === 'sensor') && !unit.boundClimateChamber) {
      applyClimateUi(unit)
    } else if (unit.type === 'ir_object') {
      applyIrUi(unit)
      if (unit.boundIrSensor) {
        unit.boundIrSensor.sim.distance = unit.sim.distance
        applyIrUi(unit.boundIrSensor)
      }
    } else if (unit.type === 'ir_sensor' && !unit.boundIrTarget) {
      applyIrUi(unit)
    }
  }
  renderSignals()
}

function updateEnvironmentCards() {
  const ldrCount = units.filter(unit => unit.type === 'ldr01').length
  const dhtCount = units.filter(unit => unit.type === 'dht11' || unit.type === 'sensor').length
  const irCount = units.filter(unit => unit.type === 'ir_sensor').length
}

updateEnvironmentCards()

function addProbeLab(type, withProbe) {
  const soil = type === 'pot'
  const name = soil ? 'Soil01' : 'DS18B20'
  const hostName = soil ? 'กระถางต้นไม้' : 'ถังน้ำ'
  const help = $(soil ? 'soil-help' : 'water-help')
  // On NKP_ONE a real DS18B20 needs an I/O port: A0, A1 and A3 are input-only.
  const oneWire = !soil && boards[openedBoard]?.id !== 'nkp_v2'
  const port = withProbe ? findAvailableAnalogPort(oneWire ? ['A2', 'A4', 'A5', 'A6', 'A7', 'A8'] : undefined) : null
  if (withProbe && !port) {
    const message = 'พอร์ต ' + (oneWire ? 'I/O สำหรับ DS18B20 (A2, A4–A8)' : 'A0–A8') + ' เต็มแล้ว ถอดสายออกหนึ่งพอร์ตหรือเพิ่มเฉพาะ' + hostName
    help.textContent = message
    $('circuit-tip').textContent = message
    return
  }
  selectMode()
  cancelPin()
  const host = addUnit(type)
  if (withProbe) {
    const probe = addUnit(soil ? 'soil01' : 'ds18b20')
    const lab = soil ? soilLab : waterLab
    lab.bind(probe, host)
    connections.push({ a:probe.sockets[0], b:port, kind:'jst', points:[] })
  }
  setDrawerTab('controls')
  clearSelection()
  host.controlCard.scrollIntoView({block:'nearest'})
  help.textContent = 'มี ' + name + ' อยู่แล้ว? เลือกหัววัดในการ์ด' + hostName
  renderSignals()
  saveState()
  $('circuit-tip').textContent = withProbe
    ? `ต่อ ${name} ที่ ${port.port} แล้ว ใช้ ${oneWire ? `OneWire oneWire(${port.port}) กับ DallasTemperature` : `${soil ? 'analogRead' : 'ds18b20Read'}(${port.port})`} ในโค้ดเพื่ออ่านค่า`
    : `เปิดการ์ด${hostName}เพื่อเลือก ${name} หรือใช้โหมดมือ กด Shift แล้วลากหัววัดลง${soil ? 'ดิน' : 'น้ำ'}`
}
$('add-tank').onclick = () => addProbeLab('tank', false)
$('add-storage-tank')?.addEventListener('click', () => {
  selectMode()
  cancelPin()
  const tank = addUnit('storage_tank')
  setDrawerTab('controls')
  clearSelection()
  tank.controlCard?.scrollIntoView({ block: 'nearest' })
  saveState()
  $('circuit-tip').textContent = `เพิ่มถังเก็บน้ำ #${tank.id} แล้ว — ลากปั๊มน้ำ, Ultrasonic หรืออุปกรณ์ใดก็ได้มาวางเพื่อเกาะบนถังได้เลย`
})
$('kit-ds18b20').onclick = () => addProbeLab('tank', true)
$('add-pot').onclick = () => addProbeLab('pot', false)
$('add-soil-kit').onclick = () => addProbeLab('pot', true)

function findAvailableAnalogPort(preferredPorts = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8']) {
  for (const portName of preferredPorts) {
    const port = units[0]?.pins[portName]
    if (port && !connections.some(connection => connection.a === port || connection.b === port)) return port
  }
  return null
}

function addLightSource(withSensor) {
  selectMode()
  cancelPin()
  const source = addUnit('light_source')
  if (withSensor) {
    const port = findAvailableAnalogPort()
    if (!port) {
      $('ldr-help').textContent = 'ทุกพอร์ต A0–A8 ถูกใช้งานอยู่ เพิ่มเฉพาะไฟฉาย แล้วต่อ LDR01 ที่พอร์ตว่าง'
      setDrawerTab('controls')
      source.controlCard?.scrollIntoView({block:'nearest'})
      return
    }
    const sensor = addUnit('ldr01')
    sensor.boundLightSource = source
    source.boundLdr = sensor
    connections.push({a:sensor.sockets[0], b:port, kind:'jst', points:[]})
  }
  setDrawerTab('controls')
  clearSelection()
  syncEnvironmentUnits()
  redrawEnvironmentBindings()
  source.controlCard?.scrollIntoView({block:'nearest'})
  saveState()
  $('circuit-tip').textContent = withSensor
    ? 'ต่อ LDR01 พร้อมไฟฉายแล้ว เลื่อนความสว่างในแท็บปรับค่า'
    : 'เพิ่มเฉพาะไฟฉายแล้ว ใช้แท็บปรับค่าเพื่อเปลี่ยนความสว่าง'
}
$('add-light-source').onclick = () => addLightSource(false)
$('kit-ldr01').onclick = () => addLightSource(true)

function addClimateChamber(withSensor) {
  selectMode()
  cancelPin()
  const chamber = addUnit('climate_chamber')
  if (withSensor) {
    // DHT_ESP32 requires a bidirectional ESP32 GPIO (exclude input-only A0/39, A1/34, A3/35).
    const port = findAvailableAnalogPort(['A5', 'A2', 'A4', 'A6', 'A7', 'A8'])
    if (!port) {
      $('dht-help').textContent = 'ทุกพอร์ต I/O สำหรับ DHT (A2, A4–A8) ถูกใช้งานอยู่ เพิ่มเฉพาะห้องจำลอง แล้วต่อ DHT11/DHT22 ที่พอร์ตว่าง'
      setDrawerTab('controls')
      chamber.controlCard?.scrollIntoView({block:'nearest'})
      return
    }
    const sensor = addUnit('dht11')
    sensor.boundClimateChamber = chamber
    chamber.boundDht = sensor
    connections.push({a:sensor.sockets[0], b:port, kind:'jst', points:[]})
  }
  setDrawerTab('controls')
  clearSelection()
  syncEnvironmentUnits()
  redrawEnvironmentBindings()
  chamber.controlCard?.scrollIntoView({block:'nearest'})
  saveState()
  $('circuit-tip').textContent = 'ปรับอุณหภูมิและความชื้นในแท็บปรับค่าอุปกรณ์'
}
$('add-climate-chamber').onclick = () => addClimateChamber(false)
$('kit-dht11').onclick = () => addClimateChamber(true)

function addIrObject(withSensor) {
  selectMode()
  cancelPin()
  const objectUnit = addUnit('ir_object')
  if (withSensor) {
    const sensor = addUnit('ir_sensor')
    sensor.boundIrTarget = objectUnit
    objectUnit.boundIrSensor = sensor
    const port = findAvailableAnalogPort()
    if (port) connections.push({a:sensor.pins.DO, b:port, kind:'wire', points:[]})
    const board = units[0]
    if (board?.pins['5V']) connections.push({a:sensor.pins.VCC, b:board.pins['5V'], kind:'wire', points:[]})
    if (board?.pins.GND) connections.push({a:sensor.pins.GND, b:board.pins.GND, kind:'wire', points:[]})
  }
  setDrawerTab('controls')
  clearSelection()
  redrawEnvironmentBindings()
  objectUnit.controlCard?.scrollIntoView({block:'nearest'})
  saveState()
  $('circuit-tip').textContent = withSensor
    ? 'เพิ่มวัตถุจำลองและ IR Sensor พร้อมเชื่อมไฟเลี้ยงและสัญญาณแล้ว'
    : 'เพิ่มเฉพาะวัตถุจำลอง เลื่อนระยะในแท็บปรับค่า'
}
$('add-ir-object').onclick = () => addIrObject(false)
$('kit-ir-object').onclick = () => addIrObject(true)

function setControlsFolded(folded) {
  controlsFolded = folded
  const stage = $('controls-panel')?.closest('.viewport-stage')
  const toggle = $('toggle-controls')
  const panel = $('controls-panel')
  if (stage) stage.classList.toggle('controls-folded', folded)
  if (panel) {
    panel.inert = folded
    panel.setAttribute('aria-hidden', String(folded))
  }
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(!folded))
    toggle.title = folded ? 'เปิดแผงอุปกรณ์และปรับค่า' : 'พับแผงอุปกรณ์และปรับค่า'
    toggle.setAttribute('aria-label', toggle.title)
  }
  requestAnimationFrame(() => { labScene?.resize?.(); labScene?.invalidate?.(); drawWires() })
  let finishTimer = null
  const finish = () => {
    if (finishTimer) clearTimeout(finishTimer)
    labScene?.resize?.()
    labScene?.invalidate?.()
    drawWires()
    stage?.removeEventListener('transitionend', finish)
  }
  stage?.addEventListener('transitionend', finish)
  finishTimer = setTimeout(finish, 320)
}

$('toggle-controls')?.addEventListener('click', () => {
  setControlsFolded(!controlsFolded)
})

// The environment owns the controls while paired. Independent sensors keep
// their manual controls and are never grouped by type alone.
const LAB_SENSORS = {
  pot: { soil01:'Soil01' },
  tank: { ds18b20:'DS18B20' },
  light_source: { ldr01:'LDR01' },
  climate_chamber: { dht11:'DHT11', sensor:'DHT22' },
  ir_object: { ir_sensor:'IR Sensor' },
}

const SENSOR_ENV_CONFIG = {
  soil01: {
    envType: 'pot',
    envName: 'กระถางต้นไม้',
    sensorName: 'Soil01',
    verb: 'เสียบ',
    owner: env => soilLab.owner(env),
  },
  ds18b20: {
    envType: 'tank',
    envName: 'ถังน้ำ',
    sensorName: 'DS18B20',
    verb: 'จุ่ม',
    owner: env => waterLab.owner(env),
  },
  ldr01: {
    envType: 'light_source',
    envName: 'ไฟฉาย',
    sensorName: 'LDR01',
    verb: 'จับคู่',
    owner: env => env?.boundLdr ?? null,
  },
  dht11: {
    envType: 'climate_chamber',
    envName: 'ห้องจำลองสภาพอากาศ',
    sensorName: 'DHT11',
    verb: 'วาง',
    owner: env => env?.boundDht ?? null,
  },
  sensor: {
    envType: 'climate_chamber',
    envName: 'ห้องจำลองสภาพอากาศ',
    sensorName: 'DHT22',
    verb: 'วาง',
    owner: env => env?.boundDht ?? null,
  },
  ir_sensor: {
    envType: 'ir_object',
    envName: 'วัตถุจำลอง',
    sensorName: 'IR Sensor',
    verb: 'จับคู่',
    owner: env => env?.boundIrSensor ?? null,
  },
}

function findControlParent(unit) {
  const parent = unit.boundPot ?? unit.boundTank ?? unit.boundLightSource ??
    unit.boundClimateChamber ?? unit.boundIrTarget
  return parent && units.includes(parent) ? parent : null
}

function formatSensorReadout(sensor) {
  if (!sensor) return ''
  if (sensor.type === 'soil01') {
    const wet = soilReading(sensor)
    return `ความชื้นที่วัดได้: ${wet}% (ADC ${soilAdc(wet)})`
  }
  if (sensor.type === 'ds18b20') {
    if (sensor.boundTank?.sim.level === 0) return 'ถังน้ำว่าง ไม่มีน้ำให้วัดอุณหภูมิ'
    return `อุณหภูมิน้ำที่วัดได้: ${waterReading(sensor).toFixed(1)}°C`
  }
  if (sensor.type === 'ldr01') {
    const v = clampEnvValue((sensor.boundLightSource ?? sensor).sim.light, 0, 100, 55)
    return `ความเข้มแสงที่วัดได้: ${v}% (ADC ${Math.round((v / 100) * 4095)})`
  }
  if (sensor.type === 'dht11' || sensor.type === 'sensor') {
    const src = sensor.boundClimateChamber ?? sensor
    const t = clampEnvValue(src.sim.temp, 0, 50, 26)
    const h = clampEnvValue(src.sim.humid, 0, 100, 60)
    return `ค่าที่วัดได้: ${t}°C · ${h}% RH`
  }
  if (sensor.type === 'ir_sensor') {
    const d = clampEnvValue((sensor.boundIrTarget ?? sensor).sim.distance, 0, 30, 15)
    const state = d <= 10 ? 'ตรวจพบวัตถุ (0 / LOW)' : 'ไม่พบวัตถุ (1 / HIGH)'
    return `ระยะที่วัดได้: ${d} cm · ${state}`
  }
  return ''
}

function rebaseDetachedSensor(sensor) {
  const pos = labScene?.probePosition?.(sensor)
  if (!pos) return
  const el = sensor.element
  const maxLeft = Math.max(0, world.clientWidth - el.offsetWidth)
  const maxTop = Math.max(0, world.clientHeight - el.offsetHeight)
  el.style.left = Math.max(0, Math.min(maxLeft, pos.left + 68)) + 'px'
  el.style.top = Math.max(0, Math.min(maxTop, pos.top + 24)) + 'px'
}

function bindSensorToEnvironment(sensor, env) {
  if (!sensor || !env) return false
  const cfg = SENSOR_ENV_CONFIG[sensor.type]
  if (!cfg || env.type !== cfg.envType) return false
  const existing = cfg.owner(env)
  if (existing && existing !== sensor) return false
  const prev = findControlParent(sensor)
  if (prev && prev !== env) detachSensorFromEnvironment(sensor, { rebase: false, silent: true })

  if (sensor.type === 'soil01') {
    soilLab.bind(sensor, env)
  } else if (sensor.type === 'ds18b20') {
    waterLab.bind(sensor, env)
  } else if (sensor.type === 'ldr01') {
    if (env.boundLdr) env.boundLdr.boundLightSource = null
    env.boundLdr = sensor
    sensor.boundLightSource = env
    redrawEnvironmentBindings()
    syncLightPair(env, env.sim.light)
  } else if (sensor.type === 'dht11' || sensor.type === 'sensor') {
    if (env.boundDht) env.boundDht.boundClimateChamber = null
    env.boundDht = sensor
    sensor.boundClimateChamber = env
    redrawEnvironmentBindings()
    syncClimatePair(env, env.sim.temp, env.sim.humid)
  } else if (sensor.type === 'ir_sensor') {
    if (env.boundIrSensor) env.boundIrSensor.boundIrTarget = null
    env.boundIrSensor = sensor
    sensor.boundIrTarget = env
    redrawEnvironmentBindings()
    syncIrPair(env, env.sim.distance)
  }
  return true
}

function detachSensorFromEnvironment(sensor, { rebase = false, silent = false } = {}) {
  if (!sensor) return false
  const parent = findControlParent(sensor)
  if (!parent) return false
  if (rebase) rebaseDetachedSensor(sensor)

  if (sensor.type === 'soil01') {
    sensor.sim.moisture = soilReading(sensor)
    soilLab.bind(sensor, null)
  } else if (sensor.type === 'ds18b20') {
    sensor.sim.waterTemp = waterReading(sensor)
    waterLab.bind(sensor, null)
  } else if (sensor.type === 'ldr01') {
    sensor.sim.light = parent.sim.light
    if (parent.boundLdr === sensor) parent.boundLdr = null
    sensor.boundLightSource = null
    applyLightUi(sensor)
    redrawEnvironmentBindings()
  } else if (sensor.type === 'dht11' || sensor.type === 'sensor') {
    sensor.sim.temp = parent.sim.temp
    sensor.sim.humid = parent.sim.humid
    if (parent.boundDht === sensor) parent.boundDht = null
    sensor.boundClimateChamber = null
    applyClimateUi(sensor)
    redrawEnvironmentBindings()
  } else if (sensor.type === 'ir_sensor') {
    sensor.sim.distance = parent.sim.distance
    if (parent.boundIrSensor === sensor) parent.boundIrSensor = null
    sensor.boundIrTarget = null
    applyIrUi(sensor)
    redrawEnvironmentBindings()
  }

  if (!silent) {
    const cfg = SENSOR_ENV_CONFIG[sensor.type]
    if (cfg && parent.titleEl) {
      $('circuit-tip').textContent = `ถอด ${cfg.sensorName} ออกจาก ${parent.titleEl.textContent} แล้ว — กลับมาใช้โหมดปรับค่าเอง`
    }
    renderSignals()
    drawWires()
    saveState()
  }
  return true
}

function refreshPairedSensorReadouts() {
  for (const unit of units) {
    const panel = unit.pairedPanel
    if (!panel) continue
    const types = LAB_SENSORS[unit.type]
    const probe = types ? units.find(u => findControlParent(u) === unit) : null
    panel.root.hidden = !probe
    if (!probe) continue
    panel.nameEl.textContent = `${types[probe.type]} #${probe.id}`
    panel.portEl.textContent = probe.portLabel?.textContent ?? ''
    panel.dotEl.classList.toggle('active', !!probe.controlCard?.classList.contains('powered'))
    panel.sourceEl.textContent = `🔗 กำลังอ่านค่าจาก: ${unit.titleEl?.textContent ?? ''}`
    panel.valueEl.textContent = formatSensorReadout(probe)
    panel.detachBtn.onclick = () => {
      detachSensorFromEnvironment(probe, { rebase: true })
      const sensorBox = probe.controlCard?.querySelector('.sensor-controls')
      const sensorHead = probe.controlCard?.querySelector('.control-card-head')
      if (sensorBox && sensorHead) {
        sensorBox.hidden = false
        sensorHead.setAttribute('aria-expanded', 'true')
      }
      selectUnit(probe)
      probe.controlCard?.scrollIntoView({ block: 'nearest' })
    }
  }
}

function attachPairedSensorPanel(unit, box) {
  const root = document.createElement('div')
  root.className = 'paired-sensor-panel'
  root.hidden = true

  const head = document.createElement('div')
  head.className = 'paired-sensor-head'
  const titleWrap = document.createElement('span')
  titleWrap.className = 'paired-sensor-title'
  const nameEl = document.createElement('span')
  const portEl = document.createElement('span')
  portEl.className = 'control-port'
  const dotEl = document.createElement('span')
  dotEl.className = 'control-dot'
  titleWrap.append(nameEl, portEl, dotEl)

  const detachBtn = document.createElement('button')
  detachBtn.type = 'button'
  detachBtn.className = 'paired-detach-btn'
  detachBtn.textContent = 'ถอดออก'
  head.append(titleWrap, detachBtn)

  const sourceEl = document.createElement('div')
  sourceEl.className = 'sensor-source-badge paired'

  const valueEl = document.createElement('div')
  valueEl.className = 'paired-sensor-value'

  const noteEl = document.createElement('p')
  noteEl.className = 'paired-sensor-note'
  noteEl.textContent = 'แสดงค่าที่วัดได้อย่างเดียว · ลากเซ็นเซอร์ออกหรือกด "ถอดออก" เพื่อกลับมาปรับค่าเอง'

  root.append(head, sourceEl, valueEl, noteEl)
  box.append(root)
  unit.pairedPanel = { root, nameEl, portEl, dotEl, sourceEl, valueEl, detachBtn }
}

function syncControlGroups() {
  for (const unit of units) {
    const card = unit.controlCard
    if (!card) continue
    const parent = findControlParent(unit)
    card.hidden = !!parent
    if (!parent) card.classList.toggle('selected', selectedUnit === unit)
    unit.element.classList.toggle('paired-probe', !!parent)
    for (const input of card.querySelectorAll('input[type=range]')) input.disabled = !!parent
    const types = LAB_SENSORS[unit.type]
    if (!types || !unit.source) continue
    const probe = units.find(u => findControlParent(u) === unit)
    const menu = unit.source
    menu.replaceChildren(new Option(probe ? 'ถอดเซ็นเซอร์' : 'เลือกเซ็นเซอร์ (หรือลากมาวาง)', ''))
    for (const sensor of units.filter(u => Object.hasOwn(types, u.type))) {
      const option = new Option(types[sensor.type] + ' #' + sensor.id, String(sensor.id))
      option.disabled = !!findControlParent(sensor) && sensor !== probe
      menu.add(option)
    }
    menu.value = String(probe?.id ?? '')
    const dockedPump = (unit.type === 'pot' || unit.type === 'tank') ? pumpOwner(unit) : null
    const parts = [unit.titleEl.textContent]
    if (probe) parts.push(types[probe.type])
    if (dockedPump) parts.push('ปั๊มน้ำ')
    unit.captionEl.textContent = parts.join(' · ')
    unit.dotEl.hidden = !probe
    card.classList.toggle('powered', !!probe?.controlCard?.classList.contains('powered'))
    card.classList.toggle('selected', selectedUnit === unit || (!!probe && selectedUnit === probe))
  }
  refreshPairedSensorReadouts()
}

function attachProbeMenu(unit, box, lab) {
  const menu = document.createElement('select')
  unit.source = menu
  menu.setAttribute('aria-label', 'เลือกหัววัดสำหรับ' + unit.titleEl.textContent)
  menu.onchange = () => {
    const current = lab.owner(unit)
    const next = units.find(u => String(u.id) === menu.value && Object.hasOwn(LAB_SENSORS[unit.type], u.type))
    if (next && findControlParent(next) && findControlParent(next) !== unit) return syncControlsPanel()
    if (current && current !== next) detachSensorFromEnvironment(current, { rebase: true })
    if (next) bindSensorToEnvironment(next, unit)
  }
  box.prepend(menu)
}

function pumpOwner(host) {
  if (!host) return null
  return units.find(u => u.type === 'water_pump' && (u.dockedPot === host || u.dockedTank === host)) ?? null
}

function isAttachableToStorageTank(unit) {
  if (!unit) return false
  if (unit.type === 'board' || unit.type === 'storage_tank') return false
  if (['tank', 'pot', 'light_source', 'climate_chamber', 'ir_object', 'home'].includes(unit.type)) return false
  if (Object.hasOwn(SCENARIOS, unit.type)) return false
  return true
}

function storageTankAttachments(tank) {
  if (!tank || tank.type !== 'storage_tank') return []
  return units.filter(u => u.mountedOnStorageTank === tank || u.dockedTank === tank)
}

function nextStorageTankSlot(tank, excludeUnit = null) {
  const used = new Set(
    units
      .filter(u => u !== excludeUnit && u.mountedOnStorageTank === tank && Number.isInteger(u.storageMountSlot))
      .map(u => u.storageMountSlot),
  )
  for (let i = 0; i < 8; i++) {
    if (!used.has(i)) return i
  }
  return used.size
}

function syncStorageTankSensors(tank) {
  if (!tank || tank.type !== 'storage_tank') return
  const fill = clampEnvValue(tank.sim.level, 0, 100, 70)
  const distCm = storageTankWaterDistanceCm(fill)
  for (const unit of units) {
    if (unit.mountedOnStorageTank !== tank) continue
    if (unit.type === 'ultrasonic') {
      unit.sim.distance = distCm
      if (unit.distRow) {
        unit.distRow.input.value = String(distCm)
        unit.distRow.valEl.textContent = `${distCm} cm`
      }
    } else if (unit.type === 'soil01') {
      unit.sim.moisture = fill >= 20 ? 95 : 5
    } else if (unit.type === 'ds18b20') {
      const temp = Number.isFinite(tank.sim.waterTemp) ? tank.sim.waterTemp : 26.5
      unit.sim.waterTemp = fill > 0 ? temp : 25
      if (unit.slider) {
        unit.slider.input.value = String(unit.sim.waterTemp)
        unit.slider.valEl.textContent = `${unit.sim.waterTemp.toFixed(1)}°C`
      }
    } else if (unit.type === 'ir_sensor') {
      unit.sim.distance = fill >= 85 ? 5 : 24
      unit.sim.irLevel = Math.round(((30 - unit.sim.distance) / 30) * 100)
      applyIrUi(unit)
    } else if (unit.type === 'dht11' || unit.type === 'sensor') {
      unit.sim.humid = fill > 0 ? 78 : 55
      if (unit.envHumidInput) {
        unit.envHumidInput.input.value = String(unit.sim.humid)
        unit.envHumidInput.valEl.textContent = `${unit.sim.humid}%`
      }
    }
  }
}

function refreshStorageTankUi(tank) {
  if (!tank || tank.type !== 'storage_tank') return
  const fill = clampEnvValue(tank.sim.level, 0, 100, 70)
  const distCm = storageTankWaterDistanceCm(fill)
  if (tank.levelRow) {
    tank.levelRow.input.value = String(Math.round(fill))
    tank.levelRow.valEl.textContent = `${Math.round(fill)}%`
  }
  if (tank.statusEl) {
    tank.statusEl.textContent = fill <= 0
      ? 'ถังว่าง (0% · ผิวน้ำ 40 cm)'
      : `ระดับน้ำ ${Math.round(fill)}% · ระยะผิวน้ำ ${distCm} cm`
  }
  if (tank.mountsListEl) {
    const attached = storageTankAttachments(tank)
    tank.mountsListEl.replaceChildren()
    if (!attached.length) {
      const empty = document.createElement('p')
      empty.className = 'sensor-pair-hint'
      empty.textContent = 'ยังไม่มีอุปกรณ์เกาะ — ลากปั๊มน้ำ, Ultrasonic, เซนเซอร์ หรืออุปกรณ์ใดก็ได้มาวางบนถังนี้ได้เลย'
      tank.mountsListEl.append(empty)
    } else {
      for (const item of attached) {
        const chip = document.createElement('div')
        chip.className = 'storage-tank-mount-chip'
        const label = document.createElement('span')
        label.textContent = `🧲 ${components[item.type]?.label ?? item.type} #${item.id}`
        const detachBtn = document.createElement('button')
        detachBtn.type = 'button'
        detachBtn.textContent = 'ถอดออก'
        detachBtn.onclick = () => {
          unmountFromStorageTank(item, { rebase: true })
          $('circuit-tip').textContent = `ถอด ${components[item.type]?.label ?? item.type} ออกจากถังเก็บน้ำ #${tank.id} แล้ว`
        }
        chip.append(label, detachBtn)
        tank.mountsListEl.append(chip)
      }
    }
  }
}

function refreshAllStorageTankUi() {
  for (const unit of units) {
    if (unit.type === 'storage_tank') refreshStorageTankUi(unit)
  }
}

function setStorageTankLevel(tank, nextLevel, { persist = true } = {}) {
  if (!tank || tank.type !== 'storage_tank') return
  const clamped = Math.max(0, Math.min(100, Number(nextLevel) || 0))
  tank.sim.level = clamped
  tank.model.setSimState?.({ level: clamped })
  syncStorageTankSensors(tank)
  refreshStorageTankUi(tank)
  renderSignals()
  if (persist) scheduleSave()
}

function mountOnStorageTank(unit, tank, { silent = false, slot = null } = {}) {
  if (!unit || !tank || tank.type !== 'storage_tank' || !isAttachableToStorageTank(unit)) return false
  if (unit.type === 'water_pump') return dockPump(unit, tank, { silent })
  if (findControlParent(unit)) detachSensorFromEnvironment(unit, { rebase: false, silent: true })
  const prevTank = unit.mountedOnStorageTank
  unit.mountedOnStorageTank = tank
  unit.storageMountSlot = Number.isInteger(slot) ? slot : nextStorageTankSlot(tank, unit)
  unit.element.classList.add('in-pump-dock')
  syncStorageTankSensors(tank)
  if (prevTank && prevTank !== tank) refreshStorageTankUi(prevTank)
  refreshStorageTankUi(tank)
  if (!silent) {
    syncControlsPanel()
    renderSignals()
    drawWires()
    saveState()
  }
  return true
}

function unmountFromStorageTank(unit, { rebase = false, silent = false } = {}) {
  if (!unit) return false
  if (unit.type === 'water_pump' && unit.dockedTank?.type === 'storage_tank') {
    if (rebase) rebaseDetachedSensor(unit)
    return dockPump(unit, null, { silent })
  }
  const prevTank = unit.mountedOnStorageTank
  if (!prevTank) return false
  if (rebase) rebaseDetachedSensor(unit)
  unit.mountedOnStorageTank = null
  unit.storageMountSlot = null
  unit.element.classList.remove('in-pump-dock')
  refreshStorageTankUi(prevTank)
  if (!silent) {
    syncControlsPanel()
    renderSignals()
    drawWires()
    saveState()
  }
  return true
}

function restoreStorageTankMounts() {
  for (const unit of units) {
    if (unit.sim?.storageTankId == null) continue
    const tank = units.find(u => u.type === 'storage_tank' && u.id === unit.sim.storageTankId)
    const slot = unit.sim.storageMountSlot
    delete unit.sim.storageTankId
    delete unit.sim.storageMountSlot
    if (tank && isAttachableToStorageTank(unit)) {
      mountOnStorageTank(unit, tank, { silent: true, slot })
    }
  }
  refreshAllStorageTankUi()
}

function dockPump(pump, host, { silent = false } = {}) {
  if (!pump || pump.type !== 'water_pump') return false
  if (host && pumpOwner(host) && pumpOwner(host) !== pump) return false
  const prevPot = pump.dockedPot
  const prevTank = pump.dockedTank
  if (prevPot && prevPot !== host) {
    prevPot.model.setSimState?.({ pumpDocked: false })
  }
  pump.dockedPot = host?.type === 'pot' ? host : null
  pump.dockedTank = (host?.type === 'tank' || host?.type === 'storage_tank') ? host : null
  if (pump.dockedPot) {
    pump.dockedPot.model.setSimState?.({ pumpDocked: true })
  }
  const isDocked = Boolean(pump.dockedPot || pump.dockedTank)
  pump.element.classList.toggle('in-pump-dock', isDocked)
  if (prevTank?.type === 'storage_tank') refreshStorageTankUi(prevTank)
  if (pump.dockedTank?.type === 'storage_tank') refreshStorageTankUi(pump.dockedTank)
  if (!silent) {
    syncControlsPanel()
    renderSignals()
    drawWires()
    saveState()
  }
  return true
}

function restorePumpDocks() {
  for (const unit of units) {
    if (unit.type !== 'water_pump') continue
    const pot = unit.sim.pumpPotId != null ? units.find(u => u.type === 'pot' && u.id === unit.sim.pumpPotId) : null
    const tank = unit.sim.pumpTankId != null ? units.find(u => (u.type === 'tank' || u.type === 'storage_tank') && u.id === unit.sim.pumpTankId) : null
    delete unit.sim.pumpPotId
    delete unit.sim.pumpTankId
    if (pot && !pumpOwner(pot)) dockPump(unit, pot, { silent: true })
    else if (tank && !pumpOwner(tank)) dockPump(unit, tank, { silent: true })
    else unit.element.classList.remove('in-pump-dock')
  }
  refreshPumpTargets()
}

function refreshPumpTargets() {
  const pots = units.filter(u => u.type === 'pot')
  const tanks = units.filter(u => u.type === 'tank' || u.type === 'storage_tank')
  for (const unit of units) {
    if (unit.type !== 'water_pump') continue
    if (unit.dockedPot && !units.includes(unit.dockedPot)) unit.dockedPot = null
    if (unit.dockedTank && !units.includes(unit.dockedTank)) unit.dockedTank = null
    const isDocked = Boolean(unit.dockedPot || unit.dockedTank)
    unit.element.classList.toggle('in-pump-dock', isDocked)

    if (unit.dockSelect) {
      const sel = unit.dockSelect
      sel.replaceChildren(new Option('จุดวาง: อิสระบนโต๊ะ', 'free'))
      for (const pot of pots) {
        const opt = new Option(`จุดวาง: ขอบกระถาง #${pot.id}`, `pot:${pot.id}`)
        const occ = pumpOwner(pot)
        opt.disabled = Boolean(occ && occ !== unit)
        sel.add(opt)
      }
      for (const tank of tanks) {
        const label = tank.type === 'storage_tank' ? `ถังเก็บน้ำ #${tank.id}` : `ถังน้ำ #${tank.id}`
        const opt = new Option(`จุดวาง: จุ่มใน${label}`, `${tank.type}:${tank.id}`)
        const occ = pumpOwner(tank)
        opt.disabled = Boolean(occ && occ !== unit)
        sel.add(opt)
      }
      sel.value = unit.dockedPot ? `pot:${unit.dockedPot.id}`
        : unit.dockedTank ? `${unit.dockedTank.type}:${unit.dockedTank.id}`
        : 'free'
      sel.hidden = pots.length === 0 && tanks.length === 0
    }

    if (unit.undockBtn) {
      unit.undockBtn.hidden = !isDocked
    }

    if (!unit.targetPotSelect) continue
    if (unit.targetPotMode && unit.targetPotMode !== 'auto' && unit.targetPotMode !== 'none') {
      if (!pots.some(p => String(p.id) === String(unit.targetPotMode))) {
        unit.targetPotMode = 'auto'
      }
    }
    const sel = unit.targetPotSelect
    sel.replaceChildren(
      new Option(unit.dockedTank ? 'สายยางรด: กระถางใกล้สุดอัตโนมัติ' : 'รดน้ำอัตโนมัติ (กระถางใกล้สุด)', 'auto'),
      ...pots.map(p => new Option(unit.dockedTank ? `สายยางรด: กระถาง #${p.id}` : `รดน้ำ กระถาง #${p.id}`, String(p.id))),
      new Option('ไม่รดลงกระถาง', 'none'),
    )
    sel.value = String(unit.targetPotMode ?? 'auto')
    sel.hidden = Boolean(unit.dockedPot) || pots.length === 0
  }
}

function resolvePumpTargetPot(pump) {
  if (pump.dockedPot && units.includes(pump.dockedPot)) return pump.dockedPot
  const pots = units.filter(u => u.type === 'pot')
  if (!pots.length) return null
  const mode = pump.targetPotMode ?? 'auto'
  if (mode === 'none') return null
  if (mode !== 'auto') {
    return pots.find(p => String(p.id) === String(mode)) ?? null
  }
  const originEl = pump.dockedTank ? pump.dockedTank.element : pump.element
  const px = originEl.offsetLeft + originEl.offsetWidth / 2
  const py = originEl.offsetTop + originEl.offsetHeight / 2
  let nearest = null
  let bestDist = Infinity
  for (const pot of pots) {
    const cx = pot.element.offsetLeft + pot.element.offsetWidth / 2
    const cy = pot.element.offsetTop + pot.element.offsetHeight / 2
    const d = Math.hypot(px - cx, py - cy)
    if (d < bestDist) {
      bestDist = d
      nearest = pot
    }
  }
  if (pump.dockedTank) return nearest
  const maxRange = pots.length === 1 ? 520 : 380
  return bestDist <= maxRange ? nearest : null
}

let activePumpStreams = []
let environmentTimer = null
let lastTick = 0
let lastPersist = 0
let fanSpeed = 0
let sceneSeconds = 0
const weather = createEnvironment({
  container: $('environment-clock'),
  onChange(resetTime) {
    lastTick = performance.now()
    if (resetTime) sceneSeconds = weather.serialize().time
    advanceEnvironment(0, resetTime)
    saveState()
  },
})

function restoreWeather(snapshot) {
  weather.setDevMode(devMode)
  weather.restore(snapshot)
  sceneSeconds = weather.serialize().time
}

function startEnvironment() {
  clearInterval(environmentTimer)
  lastTick = lastPersist = performance.now()
  advanceEnvironment(0)
  environmentTimer = setInterval(() => {
    const now = performance.now()
    const elapsed = Math.min(0.5, (now - lastTick) / 1000)
    lastTick = now
    if (!running || document.hidden || $('lab').hidden) return
    advanceEnvironment(elapsed)
    if (now - lastPersist >= 1500) {
      saveState(false)
      lastPersist = now
    }
  }, 200)
}

function advanceEnvironment(delta, resetTime = false) {
  const air = weather.tick(delta)
  const dt = air.seconds
  if (delta && !dt) return
  sceneSeconds += dt
  if (delta && !activePumpStreams.length && !units.some(u =>
    u.type === 'pot' || u.type === 'climate_chamber' || (air.auto && u.type === 'light_source') ||
    (u.type === 'ir_object' && u.sim.moving) || Object.hasOwn(SCENARIOS, u.type))) return
  const water = new Map()
  if (dt) {
    for (const {pump, pot} of activePumpStreams) {
      const tank = pump.dockedTank
      const {used, delivered} = transfer(tank?.sim.level ?? Infinity, dt)
      if (tank?.type === 'storage_tank') setStorageTankLevel(tank, (tank.sim.level ?? 70) - used, { persist: false })
      else if (tank) waterLab.addLevel(tank, -used)
      if (pot) water.set(pot, (water.get(pot) ?? 0) + delivered)
    }
  }
  const illuminated = units.some(u => u.type === 'led' && u.visual.classList.contains('lit'))
  for (const unit of units) {
    const sim = unit.sim
    if (unit.type === 'pot' && dt) {
      const change = (water.get(unit) ?? 0) - evaporation(air) * dt
      const step = integrate(unit, 'wetFraction', change, 1, sim.moisture, 100)
      if (step) soilLab.addMoisture(unit, step, {persist:false})
    } else if (unit.type === 'climate_chamber') {
      if (air.auto) {
        if (!unit.trackingWeather || resetTime) sim.temp = air.temp
        sim.humid = air.humid
      }
      unit.trackingWeather = air.auto
      if (dt) sim.temp = chamberStep(unit, air, fanSpeed)
    } else if (unit.type === 'light_source' && air.auto) {
      // The lamp contributes only in deep shade, avoiding oscillation at dusk.
      sim.light = air.light + (illuminated && air.light < 25 ? 10 : 0)
    } else if (unit.type === 'ir_object' && sim.moving && dt) {
      sim.distance = Math.round(16 + 14 * Math.sin(sceneSeconds * Math.PI / 5))
    }
  }
  syncEnvironmentUnits()
}

function updateSceneModels(motor, fan, pump) {
  const props = units.filter(u => Object.hasOwn(SCENARIOS, u.type))
  if (!props.length) return
  const first = type => units.find(u => u.type === type)
  const active = type => units.some(u => u.type === type && u.element.classList.contains('pump-active'))
  const air = weather.tick(0)
  const chamber = first('climate_chamber')?.sim
  const leds = units.filter(u => u.type === 'led').map(u => u.visual.classList.contains('lit'))
  const distance = first('ultrasonic')?.sim.distance ?? first('ir_object')?.sim.distance ?? first('ir_sensor')?.sim.distance ?? 100
  const state = {
    seconds:sceneSeconds, rain:air.auto && air.rain, temp:chamber?.temp ?? (air.auto ? air.temp : 26),
    humid:chamber?.humid ?? (air.auto ? air.humid : 60),
    light:first('light_source')?.sim.light ?? (air.auto ? air.light : 55),
    moisture:first('pot')?.sim.moisture ?? 30, level:first('storage_tank')?.sim.level ?? first('tank')?.sim.level ?? 0,
    angle:first('servo')?.servoAngle ?? 0, fan, motor, pump, leds, led:leds.some(Boolean),
    distance, detected:distance <= 10, buzzer:active('buzzer'),
  }
  for (const prop of props) prop.model.setSimState(state)
}

function syncControlsPanel() {
  const list = $('controls-list')
  const count = $('controls-count')
  const empty = $('controls-empty')
  if (!list) return
  syncControlGroups()
  refreshPumpTargets()
  refreshAllStorageTankUi()
  const cardsCount = list.querySelectorAll(':scope > .control-card:not([hidden])').length
  if (count) count.textContent = cardsCount ? String(cardsCount) : ''
  if (empty) empty.hidden = cardsCount > 0
}

function attachSensorControls(unit) {
  const type = unit.type
  const hasControls = ['tank', 'storage_tank', 'pot', 'light_source', 'climate_chamber', 'ir_object', 'ldr01', 'soil01', 'dht11', 'sensor', 'ds18b20', 'ir_sensor', 'line_sensor', 'color_sensor', 'imu_sensor', 'water_pump', 'relay01', 'buzzer', 'ultrasonic', 'dc_motor', 'mini_fan', 'switch'].includes(type)
  if (!hasControls) return

  const card = document.createElement('div')
  card.className = 'control-card'
  unit.controlCard = card

  const head = document.createElement('button')
  head.type = 'button'
  head.className = 'control-card-head'
  const title = document.createElement('strong')
  title.textContent = components[type].label
  const rightMeta = document.createElement('span')
  rightMeta.className = 'control-card-right'
  const dot = document.createElement('span')
  dot.className = 'control-dot'
  dot.title = 'สถานะไฟเลี้ยง / การทำงาน'
  const portLabel = document.createElement('span')
  portLabel.className = 'control-port'
  unit.portLabel = portLabel
  rightMeta.append(portLabel, dot)
  unit.titleEl = title
  unit.dotEl = dot
  head.append(title, rightMeta)
  card.append(head)
  const box = document.createElement('div')
  box.className = 'sensor-controls'
  const foldable = !['water_pump', 'relay01', 'buzzer', 'dc_motor', 'mini_fan', 'switch'].includes(type)
  if (foldable) {
    box.id = 'sensor-settings-' + unit.id
    box.hidden = true
    head.setAttribute('aria-controls', box.id)
    head.setAttribute('aria-expanded', 'false')
  }
  head.onclick = () => {
    if (foldable) {
      box.hidden = !box.hidden
      head.setAttribute('aria-expanded', String(!box.hidden))
      if (box.hidden) return
    }
    selectUnit(unit)
  }

  if (type === 'water_pump') {
    unit.targetPotMode = unit.sim.targetPotMode ?? 'auto'
    const dockSel = document.createElement('select')
    dockSel.className = 'lab-source'
    dockSel.setAttribute('aria-label', 'เลือกจุดวางปั๊มน้ำ')
    dockSel.onchange = () => {
      const val = dockSel.value
      if (val === 'free') {
        if (unit.dockedPot || unit.dockedTank) {
          const pos = labScene?.probePosition(unit)
          if (pos) {
            unit.element.style.left = Math.max(0, Math.min(world.clientWidth - unit.element.offsetWidth, pos.left)) + 'px'
            unit.element.style.top = Math.max(0, Math.min(world.clientHeight - unit.element.offsetHeight, pos.top)) + 'px'
          }
          dockPump(unit, null)
          $('circuit-tip').textContent = 'หยิบปั๊มน้ำออกมาวางอิสระบนโต๊ะแล้ว'
        }
        return
      }
      const [kind, idStr] = val.split(':')
      const host = units.find(u => u.type === kind && String(u.id) === idStr)
      if (host && !pumpOwner(host)) {
        dockPump(unit, host)
        $('circuit-tip').textContent = kind === 'pot'
          ? `ติดตั้งปั๊มน้ำบนขอบกระถาง #${host.id} แล้ว (ลากออกเพื่อหยิบออก)`
          : `วางปั๊มน้ำจุ่มใน${kind === 'storage_tank' ? 'ถังเก็บน้ำ' : 'ถังน้ำ'} #${host.id} แล้ว (ต่อสายยางรดกระถางอัตโนมัติ)`
      }
    }
    unit.dockSelect = dockSel

    const targetSel = document.createElement('select')
    targetSel.className = 'lab-source'
    targetSel.setAttribute('aria-label', 'เลือกกระถางที่ปั๊มน้ำรด')
    targetSel.onchange = () => {
      unit.targetPotMode = targetSel.value
      unit.sim.targetPotMode = targetSel.value
      renderSignals()
      scheduleSave()
    }
    unit.targetPotSelect = targetSel

    const undockBtn = document.createElement('button')
    undockBtn.type = 'button'
    undockBtn.className = 'soil-action'
    undockBtn.textContent = 'หยิบปั๊มออก'
    undockBtn.hidden = true
    undockBtn.onclick = () => {
      const pos = labScene?.probePosition(unit)
      if (pos) {
        unit.element.style.left = Math.max(0, Math.min(world.clientWidth - unit.element.offsetWidth, pos.left)) + 'px'
        unit.element.style.top = Math.max(0, Math.min(world.clientHeight - unit.element.offsetHeight, pos.top)) + 'px'
      }
      dockPump(unit, null)
      $('circuit-tip').textContent = 'หยิบปั๊มน้ำออกมาวางอิสระบนโต๊ะแล้ว'
    }
    unit.undockBtn = undockBtn

    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'หยุดทำงาน (OFF)'
    unit.statusEl = status
    box.append(dockSel, targetSel, undockBtn, status)
  } else if (type === 'relay01') {
    const toggle = document.createElement('button')
    toggle.className = 'switch-control'
    toggle.type = 'button'
    toggle.textContent = unit.sim.manualOn ? 'ทดสอบรีเลย์: ON' : 'ทดสอบรีเลย์: OFF'
    toggle.setAttribute('aria-pressed', String(Boolean(unit.sim.manualOn)))
    toggle.onclick = () => {
      unit.sim.manualOn = !unit.sim.manualOn
      toggle.textContent = unit.sim.manualOn ? 'ทดสอบรีเลย์: ON' : 'ทดสอบรีเลย์: OFF'
      toggle.setAttribute('aria-pressed', String(Boolean(unit.sim.manualOn)))
      renderSignals()
      scheduleSave()
    }
    unit.relayToggleBtn = toggle
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'ปิด (OFF · C↔NC)'
    unit.statusEl = status
    box.append(toggle, status)
  } else if (type === 'buzzer') {
    unit.sim.freq = clampEnvValue(unit.sim.freq, 300, 3000, 1000)
    const freqRow = createRangeRow('ความถี่เสียง', 300, 3000, 50, unit.sim.freq, v => `${v} Hz`, v => {
      unit.sim.freq = v
      scheduleSave()
    })
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'เงียบ (OFF)'
    unit.statusEl = status
    box.append(freqRow.row, status)
  } else if (type === 'ultrasonic') {
    title.textContent = `HC-SR04 #${unit.id} · วัดระยะ`
    unit.sim.distance = clampEnvValue(unit.sim.distance, 2, 400, 45)
    const distRow = createRangeRow('ระยะสิ่งกีดขวาง', 2, 400, 1, unit.sim.distance, v => `${v} cm`, v => {
      unit.sim.distance = v
      renderSignals()
      scheduleSave()
    })
    unit.distRow = distRow
    const presets = document.createElement('div')
    presets.className = 'water-presets'
    for (const [label, val] of [['ใกล้ 10', 10], ['กลาง 50', 50], ['ไกล 200', 200]]) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'soil-action'
      btn.textContent = label
      btn.onclick = () => {
        unit.sim.distance = val
        distRow.input.value = String(val)
        distRow.valEl.textContent = `${val} cm`
        renderSignals()
        scheduleSave()
      }
      presets.append(btn)
    }
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = `ระยะ: ${unit.sim.distance} cm`
    unit.statusEl = status
    box.append(distRow.row, presets, status)
  } else if (type === 'dc_motor') {
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'หยุดหมุน (OFF)'
    unit.statusEl = status
    box.append(status)
  } else if (type === 'mini_fan') {
    const status = document.createElement('div')
    status.className = 'pump-status'
    status.textContent = 'หยุดหมุน (OFF)'
    unit.statusEl = status
    box.append(status)
  } else if (type === 'switch') {
    const toggle = document.createElement('button')
    toggle.className = 'switch-control'
    toggle.type = 'button'
    toggle.textContent = unit.closed ? 'ON' : 'OFF'
    toggle.setAttribute('aria-pressed', String(unit.closed))
    unit.model.setSimState({closed: unit.closed})
    card.classList.toggle('powered', unit.closed)
    toggle.onclick = () => {
      unit.closed = !unit.closed
      toggle.textContent = unit.closed ? 'ON' : 'OFF'
      toggle.setAttribute('aria-pressed', String(unit.closed))
      unit.model.setSimState({closed: unit.closed})
      card.classList.toggle('powered', unit.closed)
      renderSignals()
      scheduleSave()
    }
    box.append(toggle)
  } else if (type === 'light_source') {
    dot.hidden = true
    title.textContent = `ไฟฉาย #${unit.id}`
    unit.sim.light = clampEnvValue(unit.sim.light, 0, 100, 55)
    unit.source = document.createElement('select')
    unit.source.setAttribute('aria-label', 'จับคู่แหล่งแสงกับ LDR01')
    unit.source.onchange = () => {
      const next = units.find(u => u.type === 'ldr01' && String(u.id) === unit.source.value)
      if (next && findControlParent(next) && findControlParent(next) !== unit) return syncControlsPanel()
      if (unit.boundLdr && unit.boundLdr !== next) detachSensorFromEnvironment(unit.boundLdr, { rebase: true })
      if (next) bindSensorToEnvironment(next, unit)
    }
    const row = createRangeRow('ความสว่าง', 0, 100, 1, unit.sim.light,
      v => `${v}% (ADC ${Math.round(v / 100 * 4095)})`,
      v => syncLightPair(unit, v))
    unit.envLightInput = row
    box.append(unit.source, row.row)
  } else if (type === 'climate_chamber') {
    dot.hidden = true
    title.textContent = `ห้องจำลองสภาพอากาศ #${unit.id}`
    unit.sim.temp = clampEnvValue(unit.sim.temp, 0, 50, 26)
    unit.sim.humid = clampEnvValue(unit.sim.humid, 0, 100, 60)
    unit.source = document.createElement('select')
    unit.source.setAttribute('aria-label', 'จับคู่ห้องสภาพอากาศกับ DHT11/DHT22')
    unit.source.onchange = () => {
      const next = units.find(u => (u.type === 'dht11' || u.type === 'sensor') && String(u.id) === unit.source.value)
      if (next && findControlParent(next) && findControlParent(next) !== unit) return syncControlsPanel()
      if (unit.boundDht && unit.boundDht !== next) detachSensorFromEnvironment(unit.boundDht, { rebase: true })
      if (next) bindSensorToEnvironment(next, unit)
    }
    const temp = createRangeRow('อุณหภูมิ', 0, 50, 1, unit.sim.temp, v => `${v} °C`,
      v => syncClimatePair(unit, v, unit.sim.humid))
    const humid = createRangeRow('ความชื้นสัมพัทธ์', 0, 100, 1, unit.sim.humid, v => `${v}% RH`,
      v => syncClimatePair(unit, unit.sim.temp, v))
    unit.envTempInput = temp
    unit.envHumidInput = humid
    box.append(unit.source, temp.row, humid.row)
  } else if (type === 'ir_object') {
    dot.hidden = true
    title.textContent = `วัตถุจำลอง #${unit.id}`
    unit.sim.distance = clampEnvValue(unit.sim.distance, 0, 30, 15)
    unit.source = document.createElement('select')
    unit.source.setAttribute('aria-label', 'จับคู่วัตถุกับ IR Sensor')
    unit.source.onchange = () => {
      const next = units.find(u => u.type === 'ir_sensor' && String(u.id) === unit.source.value)
      if (next && findControlParent(next) && findControlParent(next) !== unit) return syncControlsPanel()
      if (unit.boundIrSensor && unit.boundIrSensor !== next) detachSensorFromEnvironment(unit.boundIrSensor, { rebase: true })
      if (next) bindSensorToEnvironment(next, unit)
    }
    const distance = createRangeRow('ระยะห่างวัตถุ', 0, 30, 1, unit.sim.distance, v => `${v} cm`,
      v => syncIrPair(unit, v))
    unit.envDistanceInput = distance
    const actions = document.createElement('div')
    actions.className = 'ir-actions'
    const near = document.createElement('button')
    near.type = 'button'
    near.textContent = 'วางวัตถุใกล้'
    near.onclick = () => syncIrPair(unit, 3)
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.textContent = 'นำวัตถุออก'
    remove.onclick = () => syncIrPair(unit, 30)
    const irBadge = document.createElement('div')
    irBadge.className = 'pump-status'
    irBadge.textContent = unit.sim.distance <= 10 ? 'ตรวจพบวัตถุ (0 / LOW)' : 'ไม่พบวัตถุ (1 / HIGH)'
    irBadge.hidden = !unit.boundIrSensor
    unit.irStatusBadge = irBadge
    actions.append(near, remove)
    const motion = document.createElement('label')
    const moving = document.createElement('input')
    moving.type = 'checkbox'
    moving.checked = unit.sim.moving === true
    moving.onchange = () => {
      unit.sim.moving = moving.checked
      renderSignals()
      scheduleSave()
    }
    motion.append(moving, ' เคลื่อนวัตถุเข้า–ออกเมื่อ Run')
    box.append(unit.source, distance.row, actions, motion, irBadge)
  } else if (type === 'ldr01') {
    title.textContent = `LDR01 #${unit.id} · ความเข้มแสง`
    unit.sim.light = clampEnvValue(unit.sim.light, 0, 100, 55)
    const lightRow = createRangeRow('แสง', 0, 100, 1, unit.sim.light,
      v => `${v}% (ADC ${Math.round((v / 100) * 4095)})`,
      v => syncLightPair(unit, v))
    unit.envLightInput = lightRow
    box.append(lightRow.row)
  } else if (type === 'soil01' || type === 'pot') {
    soilLab.attach(unit, box, title)
    if (type === 'pot') dot.hidden = true
  } else if (type === 'dht11') {
    title.textContent = `DHT11 #${unit.id} · อุณหภูมิ/ความชื้น`
    unit.sim.temp = clampEnvValue(unit.sim.temp, 0, 50, 26)
    unit.sim.humid = clampEnvValue(unit.sim.humid, 0, 100, 60)
    const r1 = createRangeRow('อุณหภูมิ', 0, 50, 1, unit.sim.temp, v => `${v}°C`,
      v => syncClimatePair(unit, v, unit.sim.humid))
    const r2 = createRangeRow('ความชื้น', 0, 100, 1, unit.sim.humid, v => `${v}%RH`,
      v => syncClimatePair(unit, unit.sim.temp, v))
    unit.envTempInput = r1
    unit.envHumidInput = r2
    box.append(r1.row, r2.row)
  } else if (type === 'sensor') {
    title.textContent = `DHT22 #${unit.id} · อุณหภูมิ/ความชื้น`
    unit.sim.temp = clampEnvValue(unit.sim.temp, 0, 50, 26)
    unit.sim.humid = clampEnvValue(unit.sim.humid, 0, 100, 60)
    const r1 = createRangeRow('อุณหภูมิ', 0, 50, 1, unit.sim.temp, v => `${v}°C`,
      v => syncClimatePair(unit, v, unit.sim.humid))
    const r2 = createRangeRow('ความชื้น', 0, 100, 1, unit.sim.humid, v => `${v}%`,
      v => syncClimatePair(unit, unit.sim.temp, v))
    unit.envTempInput = r1
    unit.envHumidInput = r2
    box.append(r1.row, r2.row)
  } else if (type === 'ds18b20' || type === 'tank') {
    waterLab.attach(unit, box, title)
    if (type === 'tank') dot.hidden = true
  } else if (type === 'storage_tank') {
    dot.hidden = true
    title.textContent = `ถังเก็บน้ำ #${unit.id}`
    unit.sim.level = clampEnvValue(unit.sim.level, 0, 100, 70)
    const levelRow = createRangeRow('ระดับน้ำ', 0, 100, 1, Math.round(unit.sim.level), v => `${v}%`, v => {
      setStorageTankLevel(unit, v)
    })
    unit.levelRow = levelRow
    const presets = document.createElement('div')
    presets.className = 'water-presets'
    for (const [label, fn] of [
      ['ว่าง 0%', () => setStorageTankLevel(unit, 0)],
      ['50%', () => setStorageTankLevel(unit, 50)],
      ['เต็ม 100%', () => setStorageTankLevel(unit, 100)],
      ['+20%', () => setStorageTankLevel(unit, (unit.sim.level ?? 70) + 20)],
    ]) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'soil-action'
      btn.textContent = label
      btn.onclick = fn
      presets.append(btn)
    }
    const status = document.createElement('div')
    status.className = 'pump-status'
    unit.statusEl = status
    const mountsList = document.createElement('div')
    mountsList.className = 'storage-tank-mounts'
    unit.mountsListEl = mountsList
    box.append(levelRow.row, presets, status, mountsList)
    unit.model.setSimState?.({ level: unit.sim.level })
    refreshStorageTankUi(unit)
  } else if (type === 'ir_sensor') {
    title.textContent = `IR Sensor #${unit.id}`
    unit.sim.distance = clampEnvValue(unit.sim.distance, 0, 30, 15)
    unit.sim.irLevel = Math.round((30 - unit.sim.distance) / 30 * 100)
    unit.sim.threshold = 67
    const r1 = createRangeRow('ระยะห่างวัตถุ', 0, 30, 1, unit.sim.distance, v => `${v} cm`,
      v => syncIrPair(unit, v))
    const badge = document.createElement('div')
    badge.className = 'pump-status'
    unit.irBadge = badge
    unit.envDistanceInput = r1
    applyIrUi(unit)
    box.append(r1.row, badge)
  } else if (type === 'line_sensor') {
    title.textContent = `Line 5-CH #${unit.id} · เซนเซอร์จับเส้น`
    unit.sim.linePos = clampEnvValue(unit.sim.linePos, 0, 100, 50)
    const dots = pos => {
      const idx = (clampEnvValue(pos, 0, 100, 50) / 100) * 4
      return [0, 1, 2, 3, 4].map(i => (Math.abs(idx - i) < 0.85 ? '●' : '○')).join(' ')
    }
    const lineBadge = document.createElement('div')
    lineBadge.className = 'pump-status'
    lineBadge.textContent = `S1–S5: ${dots(unit.sim.linePos)} · readline() = ${Math.round(unit.sim.linePos * 4)}`
    const r1 = createRangeRow('ตำแหน่งเส้นดำ', 0, 100, 1, unit.sim.linePos, v => `${v}%`, v => {
      unit.sim.linePos = v
      lineBadge.textContent = `S1–S5: ${dots(v)} · readline() = ${Math.round(v * 4)}`
      renderSignals()
      saveState()
    })
    const presets = document.createElement('div')
    presets.className = 'water-presets'
    for (const [label, val] of [['ซ้าย', 10], ['กลาง', 50], ['ขวา', 90]]) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'soil-action'
      b.textContent = label
      b.onclick = () => {
        r1.input.value = String(val)
        r1.input.dispatchEvent(new Event('input'))
      }
      presets.append(b)
    }
    unit.linePosRow = r1
    unit.lineBadge = lineBadge
    box.append(r1.row, presets, lineBadge)
  } else if (type === 'color_sensor') {
    title.textContent = `Color RGB #${unit.id} · TCS34725`
    unit.sim.r = clampEnvValue(unit.sim.r, 0, 255, 220)
    unit.sim.g = clampEnvValue(unit.sim.g, 0, 255, 60)
    unit.sim.b = clampEnvValue(unit.sim.b, 0, 255, 60)
    const swatch = document.createElement('div')
    swatch.className = 'pump-status'
    const updateSwatch = () => {
      const { r, g, b } = unit.sim
      swatch.textContent = `สีปัจจุบัน: RGB(${r}, ${g}, ${b})`
      swatch.style.borderLeft = `12px solid rgb(${r}, ${g}, ${b})`
    }
    updateSwatch()
    const rRow = createRangeRow('แดง (R)', 0, 255, 1, unit.sim.r, v => String(v), v => {
      unit.sim.r = v; updateSwatch(); renderSignals(); saveState()
    })
    const gRow = createRangeRow('เขียว (G)', 0, 255, 1, unit.sim.g, v => String(v), v => {
      unit.sim.g = v; updateSwatch(); renderSignals(); saveState()
    })
    const bRow = createRangeRow('น้ำเงิน (B)', 0, 255, 1, unit.sim.b, v => String(v), v => {
      unit.sim.b = v; updateSwatch(); renderSignals(); saveState()
    })
    const presets = document.createElement('div')
    presets.className = 'water-presets'
    for (const [label, rgb] of [
      ['แดง', [235, 40, 40]],
      ['เขียว', [35, 210, 80]],
      ['น้ำเงิน', [40, 100, 240]],
      ['เหลือง', [245, 210, 35]],
      ['ขาว', [245, 245, 245]],
    ]) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'soil-action'
      b.textContent = label
      b.onclick = () => {
        ;[unit.sim.r, unit.sim.g, unit.sim.b] = rgb
        rRow.input.value = String(rgb[0]); rRow.valEl.textContent = String(rgb[0])
        gRow.input.value = String(rgb[1]); gRow.valEl.textContent = String(rgb[1])
        bRow.input.value = String(rgb[2]); bRow.valEl.textContent = String(rgb[2])
        updateSwatch()
        renderSignals()
        saveState()
      }
      presets.append(b)
    }
    unit.colorRows = { r: rRow, g: gRow, b: bRow, updateSwatch }
    box.append(swatch, presets, rRow.row, gRow.row, bRow.row)
  } else if (type === 'imu_sensor') {
    title.textContent = `IMU Gyro #${unit.id} · MPU6050`
    unit.sim.pitch = clampEnvValue(unit.sim.pitch, -90, 90, 0)
    unit.sim.roll = clampEnvValue(unit.sim.roll, -90, 90, 0)
    unit.sim.yaw = clampEnvValue(unit.sim.yaw, 0, 360, 0)
    const pRow = createRangeRow('Pitch (X)', -90, 90, 1, unit.sim.pitch, v => `${v}°`, v => {
      unit.sim.pitch = v; renderSignals(); saveState()
    })
    const rRow = createRangeRow('Roll (Y)', -90, 90, 1, unit.sim.roll, v => `${v}°`, v => {
      unit.sim.roll = v; renderSignals(); saveState()
    })
    const yRow = createRangeRow('Yaw (Z)', 0, 360, 1, unit.sim.yaw, v => `${v}°`, v => {
      unit.sim.yaw = v; renderSignals(); saveState()
    })
    const resetBtn = document.createElement('button')
    resetBtn.type = 'button'
    resetBtn.className = 'soil-action'
    resetBtn.textContent = 'รีเซ็ตมุม 0°'
    resetBtn.onclick = () => {
      unit.sim.pitch = 0; unit.sim.roll = 0; unit.sim.yaw = 0
      pRow.input.value = '0'; pRow.valEl.textContent = '0°'
      rRow.input.value = '0'; rRow.valEl.textContent = '0°'
      yRow.input.value = '0'; yRow.valEl.textContent = '0°'
      renderSignals()
      saveState()
    }
    unit.imuRows = { pitch: pRow, roll: rRow, yaw: yRow }
    box.append(pRow.row, rRow.row, yRow.row, resetBtn)
  }

  card.append(box)
  if (type === 'pot' || type === 'tank') attachProbeMenu(unit, box, type === 'pot' ? soilLab : waterLab)
  if (LAB_SENSORS[type]) {
    unit.source.classList.add('lab-source')
    attachPairedSensorPanel(unit, box)
  }
  if (SENSOR_ENV_CONFIG[type]) {
    const cfg = SENSOR_ENV_CONFIG[type]
    const modeBadge = document.createElement('div')
    modeBadge.className = 'sensor-source-badge manual'
    modeBadge.textContent = '🎛️ โหมดปรับค่าเอง (อิสระ)'
    const pairHint = document.createElement('p')
    pairHint.className = 'sensor-pair-hint'
    pairHint.textContent = `ลากไปวางบน${cfg.envName}เพื่อจับคู่อัตโนมัติ`
    box.prepend(modeBadge)
    box.append(pairHint)
  }
  $('controls-list')?.append(card)
  syncControlsPanel()
  redrawEnvironmentBindings()
}

function updateServoDisplay(unit) {
  unit.model.setSimState({angle: unit.servoAngle})
  unit.servoAngleLabel.textContent = `${unit.servoAngle}°`
}

function setServoAngle(unit, angle) {
  const next = Math.max(0, Math.min(180, angle))
  if (next !== unit.servoAngle) playSfx('servoMove')
  unit.servoAngle = next
  updateServoDisplay(unit)
  scheduleSave()
}

function placeUnitInView(unit, zoomOutAttempts = 0) {
  const bounds = visibleWorldBounds()
  const zoom = cameraScale()
  // The drawers overlay the world. Keep new models in the unobscured area.
  const view = world.closest('.world-wrap').getBoundingClientRect()
  const surface = world.getBoundingClientRect()
  const left = view.left + (controlsFolded ? 0 : ($('controls-panel')?.offsetWidth ?? 0))
  const right = view.right - (editorExpanded ? ($('code-panel')?.offsetWidth ?? 0) : 0)
  if (right - left >= 120) {
    bounds.left = Math.max(bounds.left, (left - surface.left) / zoom)
    bounds.right = Math.min(bounds.right, (right - surface.left) / zoom)
  }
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
  const inView = (left, top) => {
    const p = labScene.projectPlane(left + width / 2, top + height / 2)
    if (LAB_SENSORS[unit.type] ||
        (unit.type === 'ds18b20' && units.some(u => u.type === 'tank')) ||
        (unit.type === 'soil01' && units.some(u => u.type === 'pot'))) {
      // Leave space for the projected foliage and the floating tool dock.
      const padding = unit.type === 'pot' ? 200 : height / 2
      if (p.y < bounds.top + padding || p.y + height/2 > bounds.bottom - 118 / zoom) return false
    }
    return p.x >= bounds.left + width / 2 && p.x <= bounds.right - width / 2 &&
      p.y >= bounds.top + height / 2 && p.y <= bounds.bottom - height / 2
  }
  const isClear = (left, top) => inView(left, top) && isClearOfBoard(left, top) && units.every(existing => {
    if (existing === unit || existing.type === 'board' || findControlParent(existing)) return true
    const otherLeft = existing.element.offsetLeft
    const otherTop = existing.element.offsetTop
    return left + width + gap <= otherLeft || otherLeft + existing.element.offsetWidth + gap <= left ||
      top + height + gap <= otherTop || otherTop + existing.element.offsetHeight + gap <= top
  })
  const tryPosition = (cx, cy) => {
    const left = Math.max(minLeft, Math.min(maxLeft, cx - width / 2))
    const top = Math.max(minTop, Math.min(maxTop, cy - height / 2))
    return isClear(left, top) ? { left, top } : null
  }
  const nearby = [
    [-offsetX, 0], [offsetX, 0], [0, -offsetY], [0, offsetY],
    [-offsetX, -offsetY], [-offsetX, offsetY], [offsetX, -offsetY], [offsetX, offsetY],
  ]
  for (const [dx, dy] of nearby) {
    const position = tryPosition(anchorX + dx, anchorY + dy)
    if (position) return position
  }

  const search = (areaMinLeft, areaMaxLeft, areaMinTop, areaMaxTop, available = isClear) => {
    const positions = []
    const stepX = Math.max(40, width + gap)
    const stepY = Math.max(40, height + gap)
    for (let top = areaMinTop; top <= areaMaxTop; top += stepY) {
      for (let left = areaMinLeft; left <= areaMaxLeft; left += stepX) {
        positions.push({
          left,
          top,
          distance: (left + width / 2 - anchorX) ** 2 + (top + height / 2 - anchorY) ** 2,
        })
      }
    }
    positions.sort((a, b) => a.distance - b.distance)
    return positions.find(position => available(position.left, position.top)) ?? null
  }
  const position = search(minLeft, maxLeft, minTop, maxTop)
  if (position) return position
  // After orbiting, visible circuit coordinates can lie outside the unrotated bounds.
  const visible = search(0, worldMaxLeft, 0, worldMaxTop)
  if (visible) return visible
  if (zoomOutAttempts < 20 && zoomOutCamera()) {
    return placeUnitInView(unit, zoomOutAttempts + 1)
  }
  return {left: minLeft, top: minTop}
}

function attachPartPins(unit, type, captionText) {
  const overlay = unit.visual.querySelector('.model-object')
  unit.sockets = []
  for (const name of components[type].pins) {
    const isJstPin = name === 'JST 2.0'
    const isServoPin = name === 'SERVO'
    const pin = document.createElement('button')
    const classes = ['pin', 'part-pin']
    if (isJstPin) classes.push('jst-socket')
    if (isServoPin) classes.push('servo-socket')
    if (name === '+') classes.push('pin-pos')
    if (name === '-') classes.push('pin-neg')
    pin.className = classes.join(' ')
    pin.type = 'button'
    pin.dataset.name = isJstPin ? 'JST 2.0 (VCC·S·GND)'
      : isServoPin ? 'SERVO (SIG·5V·GND)'
      : name
    pin.textContent = name
    pin.title = isJstPin
      ? `${captionText} · คลิกเพื่อเสียบสาย JST 2.0 3-pin เข้าพอร์ต A0–A8`
      : isServoPin
        ? `${captionText} · คลิกเพื่อเสียบสาย Servo 3-pin (เหลือง–แดง–ดำ) เข้าช่อง SERVO 1–4`
        : `${captionText} · ขั้ว ${name}`
    pin.setAttribute('aria-label', `${captionText} ${name}`)
    pin.style.transform = 'translate(-50%,-50%)'
    const socket = { unit, name, isJst: isJstPin, isServo: isServoPin, element: pin }
    unit.pins[name] = socket
    unit.sockets.push(socket)
    pin.onclick = () => connect(socket)
    pinGuide.bindPin(socket)
    overlay.append(pin)
  }
  unit.model.setOnUpdate(() => {
    for (const socket of unit.sockets) {
      const position = unit.model.projectPoint({ name: socket.name })
      socket.element.style.left = position.x + 'px'
      socket.element.style.top = position.y + 'px'
    }
    const projected = unit.model.getProjectedBounds?.()
    if (projected) {
      if (unit.captionEl) {
        const top = Math.max(8, Math.min(unit.visual.clientHeight - 4, projected.bottom + 6))
        unit.captionEl.style.top = top + 'px'
      }
      if (unit.rotateGizmo) {
        unit.rotateGizmo.style.top = Math.max(-4, projected.top - 6) + 'px'
      }
    }
  })
}

function normalizeDeg(deg) {
  return ((Math.round(deg) % 360) + 360) % 360
}

function attachRotateGizmo(unit) {
  const gizmo = document.createElement('div')
  gizmo.className = 'rotate-gizmo'
  gizmo.setAttribute('role', 'group')
  gizmo.setAttribute('aria-label', 'หมุนจัดแนวอุปกรณ์')
  gizmo.addEventListener('pointerdown', e => e.stopPropagation())
  gizmo.addEventListener('dblclick', e => e.stopPropagation())

  const updateDialLabel = () => {
    const { roll } = unit.model.getAngles()
    dial.textContent = normalizeDeg(roll) + '°'
  }

  const makeBtn = (text, title, onClick) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = text
    btn.title = title
    btn.setAttribute('aria-label', title)
    btn.onclick = e => {
      e.stopPropagation()
      onClick()
      updateDialLabel()
      scheduleSave()
    }
    return btn
  }

  const ccwBtn = makeBtn('↺', 'หมุนซ้าย 90° (Shift+R)', () => unit.model.rotateBy(-90))
  const cwBtn = makeBtn('↻', 'หมุนขวา 90° (R)', () => unit.model.rotateBy(90))
  const flipBtn = makeBtn('⇄', 'พลิกด้านหน้า/ด้านหลัง (F)', () => unit.model.flipSide())
  const resetBtn = makeBtn('⟳', 'คืนมุมเริ่มต้น', () => unit.model.reset())

  const dial = document.createElement('button')
  dial.type = 'button'
  dial.className = 'rotate-dial'
  dial.title = 'ลากซ้าย–ขวาเพื่อหมุนอิสระ (ทีละ 15°, กด Shift ค้างเพื่อปรับทีละ 1°) หรือคลิกเพื่อหมุน +45°'
  dial.textContent = '0°'

  let dialDrag = null
  dial.addEventListener('pointerdown', e => {
    if (!handActive()) return
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    const { roll } = unit.model.getAngles()
    dialDrag = { id: e.pointerId, startX: e.clientX, startRoll: roll, moved: false }
    dial.setPointerCapture(e.pointerId)
    dial.classList.add('dragging')
  })
  dial.addEventListener('pointermove', e => {
    if (dialDrag?.id !== e.pointerId) return
    const dx = e.clientX - dialDrag.startX
    if (!dialDrag.moved && Math.abs(dx) < 4) return
    dialDrag.moved = true
    const raw = dialDrag.startRoll + dx * 1.4
    const snapped = e.shiftKey ? Math.round(raw) : Math.round(raw / 15) * 15
    unit.model.setRoll(snapped)
    dial.textContent = normalizeDeg(snapped) + '°'
  })
  const endDialDrag = e => {
    if (dialDrag?.id !== e.pointerId) return
    const wasMoved = dialDrag.moved
    dialDrag = null
    dial.classList.remove('dragging')
    if (!wasMoved) {
      unit.model.rotateBy(45)
      updateDialLabel()
    }
    scheduleSave()
  }
  dial.addEventListener('pointerup', endDialDrag)
  dial.addEventListener('pointercancel', endDialDrag)
  dial.addEventListener('lostpointercapture', () => {
    dialDrag = null
    dial.classList.remove('dragging')
  })

  const tumbleBtn = document.createElement('button')
  tumbleBtn.type = 'button'
  tumbleBtn.className = 'rotate-3d-handle'
  tumbleBtn.title = 'ลากเพื่อหมุนตัวโมเดลนี้แบบ 3D อิสระทุกทิศ (หรือใช้ปุ่มลูกศร ↑↓←→)'
  tumbleBtn.setAttribute('aria-label', 'ลากเพื่อหมุนโมเดล 3D อิสระ')
  tumbleBtn.textContent = '3D'

  let tumbleDrag = null
  tumbleBtn.addEventListener('pointerdown', e => {
    if (!handActive()) return
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    tumbleDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    tumbleBtn.setPointerCapture(e.pointerId)
    tumbleBtn.classList.add('dragging')
  })
  tumbleBtn.addEventListener('pointermove', e => {
    if (tumbleDrag?.id !== e.pointerId) return
    const dx = e.clientX - tumbleDrag.x
    const dy = e.clientY - tumbleDrag.y
    tumbleDrag.x = e.clientX
    tumbleDrag.y = e.clientY
    unit.model.rotate3dBy(-dy * 0.6, dx * 0.6)
  })
  const endTumble = e => {
    if (tumbleDrag?.id !== e.pointerId) return
    tumbleDrag = null
    tumbleBtn.classList.remove('dragging')
    scheduleSave()
  }
  tumbleBtn.addEventListener('pointerup', endTumble)
  tumbleBtn.addEventListener('pointercancel', endTumble)
  tumbleBtn.addEventListener('lostpointercapture', () => {
    tumbleDrag = null
    tumbleBtn.classList.remove('dragging')
  })

  gizmo.append(ccwBtn, dial, cwBtn, tumbleBtn, flipBtn, resetBtn)
  unit.rotateGizmo = gizmo
  unit.updateRotateDial = updateDialLabel
  unit.element.append(gizmo)
  updateDialLabel()
}

function addUnit(type, restoredUnit = null) {
  const board = boards[openedBoard]
  const element = document.createElement('div')
  element.className = 'unit'
  const unit = {
    type,
    ...(type === 'board' ? { boardId: board.id } : {}),
    element,
    id: restoredUnit?.id ?? nextUnit++,
    pins: {},
    closed: restoredUnit?.closed ?? false,
    sim: restoredUnit?.sim ? { ...restoredUnit.sim } : {},
    // Preserve the chamber's simulated temperature when resuming an automatic climate.
    ...(type === 'climate_chamber' && Number.isFinite(restoredUnit?.sim?.temp)
      ? { trackingWeather: weather.auto } : {}),
    ...(type === 'servo' ? {servoAngle: restoredUnit?.servoAngle ?? 90} : {}),
  }
  if (!restoredUnit) {
    if (type === 'ldr01') unit.sim = { light: environmentState.light }
    if (type === 'dht11' || type === 'sensor') {
      unit.sim = { temp: environmentState.temp, humid: environmentState.humid }
    }
    if (type === 'ir_sensor') {
      unit.sim = {
        distance: environmentState.distance,
        irLevel: Math.round((30 - environmentState.distance) / 30 * 100),
        threshold: 67,
      }
    }
    if (type === 'line_sensor') unit.sim = { linePos: 50 }
    if (type === 'color_sensor') unit.sim = { r: 220, g: 60, b: 60 }
    if (type === 'imu_sensor') unit.sim = { pitch: 0, roll: 0, yaw: 0 }
  }
  nextUnit = Math.max(nextUnit, unit.id + 1)
  units.push(unit)
  const isBoard = type === 'board'
  if (!restoredUnit && !isBoard) playSfx('place')
  if (isBoard) {
    element.style.left = '50%'
    element.style.top = '50%'
  } else if (restoredUnit) {
    element.style.left = restoredUnit.left + 'px'
    element.style.top = restoredUnit.top + 'px'
  }
  const model = createModel(isBoard ? board : type, unit)
  unit.model = model
  unit.visual = model.element
  if (isBoard) {
    model.setBoardCallbacks({
      onSw1Change: pressed => {
        if (pressed) {
          playSfx('tactile')
          clearTimeout(sw1LatchTimer)
          sw1LatchUntil = performance.now() + 260
          sw1Pressed = true
          updateOledPopup()
        } else {
          const remaining = sw1LatchUntil - performance.now()
          if (remaining > 16) {
            clearTimeout(sw1LatchTimer)
            sw1LatchTimer = setTimeout(() => {
              sw1Pressed = false
              updateOledPopup()
            }, remaining)
          } else {
            sw1Pressed = false
            updateOledPopup()
          }
        }
      },
      onKnobChange: value => {
        knobValue = value
        updateOledPopup()
      },
      onOpenKnob: () => openKnobDialog(),
      onPowerChange: on => {
        playSfx(on ? 'switchOn' : 'switchOff')
        powerOn = on
        if (!powerOn && running) {
          stop()
          oledBuffer = []
          unit.model.setOledLines?.([])
          $('console').textContent = 'สวิตช์ไฟเลี้ยงถูกปิด — หยุดการทำงานชั่วคราว'
        } else {
          renderSignals()
        }
        updateOledPopup()
        if (typeof powerHotspot !== 'undefined') {
          powerHotspot.dataset.state = on ? 'on' : 'off'
          powerHotspot.title = on
            ? 'สวิตช์ไฟเลี้ยง: ON (คลิกเพื่อปิด)'
            : 'สวิตช์ไฟเลี้ยง: OFF (คลิกเพื่อเปิด)'
        }
      },
      onUsbChange: connected => {
        playSfx(connected ? 'usbPlug' : 'usbUnplug')
        usbConnected = connected
        updateOledPopup()
      },
      onOledClick: () => {
        playSfx('click')
        updateOledPopup()
        $('oled-dialog').showModal()
      },
      onReset: () => {
        playSfx('tactile')
        if (running) stop()
        oledBuffer = [`${board.title} RESET`, 'Restarting...']
        unit.model.setOledLines?.(oledBuffer)
        updateOledPopup()
        if (boardPowered()) start(true)
      },
      onBootChange: pressed => {
        bootPressed = Boolean(pressed)
      },
      onBoot: () => {
        playSfx('tactile')
        oledBuffer = ['BOOT (IO0): HOLD', ...oledLines()].slice(-3)
        unit.model.setOledLines?.(oledBuffer)
        updateOledPopup()
      },
    })
    const ctrl = board.controls ?? {}
    const sw1Hotspot = document.createElement('button')
    sw1Hotspot.type = 'button'
    sw1Hotspot.className = 'nkp-board-hotspot nkp-sw1-hotspot'
    sw1Hotspot.title = ctrl.sw1?.label ?? `${board.buttonLabel ?? 'SW1 (IO15)'} — กดปุ่ม`
    sw1Hotspot.setAttribute('aria-label', ctrl.sw1?.label ?? (board.buttonLabel ?? 'SW1 IO15'))

    const powerHotspot = document.createElement('button')
    powerHotspot.type = 'button'
    powerHotspot.className = `nkp-board-hotspot nkp-power-hotspot${ctrl.power?.horizontal ? ' horizontal' : ''}`
    powerHotspot.dataset.state = powerOn ? 'on' : 'off'
    powerHotspot.title = powerOn
      ? 'สวิตช์ไฟเลี้ยง: ON (คลิกเพื่อปิด)'
      : 'สวิตช์ไฟเลี้ยง: OFF (คลิกเพื่อเปิด)'
    powerHotspot.setAttribute('aria-label', 'สวิตช์ไฟเลี้ยง Power ON OFF')

    const bindMomentaryHotspot = (hotspot, controlName) => {
      const press = event => {
        event.preventDefault()
        event.stopPropagation()
        hotspot.setPointerCapture?.(event.pointerId)
        model.pressControl?.(controlName)
        hotspot.classList.add('pressed')
        labScene?.invalidate?.()
      }
      const release = event => {
        event?.stopPropagation?.()
        if (!hotspot.classList.contains('pressed')) return
        model.releaseControl?.(controlName)
        hotspot.classList.remove('pressed')
        labScene?.invalidate?.()
      }
      hotspot.addEventListener('pointerdown', press)
      hotspot.addEventListener('pointerup', release)
      hotspot.addEventListener('pointercancel', release)
      hotspot.addEventListener('lostpointercapture', release)
      hotspot.addEventListener('click', event => event.stopPropagation())
    }
    bindMomentaryHotspot(sw1Hotspot, 'sw1')

    const enHotspot = document.createElement('button')
    enHotspot.type = 'button'
    enHotspot.className = 'nkp-board-hotspot nkp-tactile-hotspot'
    enHotspot.title = ctrl.en?.label ?? 'EN (Reset) — กดรีเซ็ตบอร์ด'
    enHotspot.setAttribute('aria-label', enHotspot.title)
    bindMomentaryHotspot(enHotspot, 'en')

    const bootHotspot = document.createElement('button')
    bootHotspot.type = 'button'
    bootHotspot.className = 'nkp-board-hotspot nkp-tactile-hotspot'
    bootHotspot.title = ctrl.boot?.label ?? 'BOOT (IO0) — กดปุ่ม BOOT'
    bootHotspot.setAttribute('aria-label', bootHotspot.title)
    bindMomentaryHotspot(bootHotspot, 'boot')

    powerHotspot.addEventListener('pointerdown', event => {
      event.preventDefault()
      event.stopPropagation()
    })
    powerHotspot.addEventListener('click', event => {
      event.stopPropagation()
      model.pressControl?.('power')
      labScene?.invalidate?.()
    })

    const oledHotspot = document.createElement('button')
    oledHotspot.type = 'button'
    oledHotspot.className = 'nkp-board-hotspot nkp-oled-hotspot'
    oledHotspot.title = 'เปิดหน้าจอ OLED ขนาดใหญ่'
    oledHotspot.setAttribute('aria-label', 'เปิดหน้าจอ OLED ขนาดใหญ่')
    oledHotspot.addEventListener('pointerdown', event => {
      event.preventDefault()
      event.stopPropagation()
    })
    oledHotspot.addEventListener('click', event => {
      event.stopPropagation()
      model.pressControl?.('oled')
    })

    let knobHotspot = null
    if (ctrl.knob) {
      knobHotspot = document.createElement('button')
      knobHotspot.type = 'button'
      knobHotspot.className = 'nkp-board-hotspot nkp-knob-hotspot'
      knobHotspot.title = 'คลิกเพื่อปรับค่า KNOB 36'
      knobHotspot.setAttribute('aria-label', 'คลิกเพื่อปรับค่า KNOB 36')
      knobHotspot.addEventListener('pointerdown', event => {
        event.preventDefault()
        event.stopPropagation()
      })
      knobHotspot.addEventListener('click', event => {
        event.stopPropagation()
        toggleKnobDialog()
      })
    }

    model.element.append(
      sw1Hotspot,
      powerHotspot,
      enHotspot,
      bootHotspot,
      oledHotspot,
      ...(knobHotspot ? [knobHotspot] : []),
    )
    const positionHotspots = () => {
      const sw1 = model.projectPoint(ctrl.sw1 ?? { x: 229, y: 97, z: 21.3 })
      const power = model.projectPoint(ctrl.power ?? { x: 236.5, y: 142, z: 10.9 })
      const en = model.projectPoint(ctrl.en ?? { x: 76.5, y: 142, z: 9.6 })
      const boot = model.projectPoint(ctrl.boot ?? { x: 108.5, y: 142, z: 9.6 })
      const oledTopLeft = model.projectPoint(ctrl.oled?.tl ?? { x: 145.5, y: 18.5, z: 9.92 })
      const oledBottomRight = model.projectPoint(ctrl.oled?.br ?? { x: 203.5, y: 51.5, z: 9.92 })
      const knob = ctrl.knob ? model.projectPoint(ctrl.knob) : null
      const points = [sw1, power, en, boot, oledTopLeft, oledBottomRight, ...(knob ? [knob] : [])]
      if (points.some(p => !Number.isFinite(p?.x) || !Number.isFinite(p?.y))) return

      sw1Hotspot.style.left = `${sw1.x}px`
      sw1Hotspot.style.top = `${sw1.y}px`
      powerHotspot.style.left = `${power.x}px`
      powerHotspot.style.top = `${power.y}px`
      enHotspot.style.left = `${en.x}px`
      enHotspot.style.top = `${en.y}px`
      bootHotspot.style.left = `${boot.x}px`
      bootHotspot.style.top = `${boot.y}px`
      if (knobHotspot && knob) {
        knobHotspot.style.left = `${knob.x}px`
        knobHotspot.style.top = `${knob.y}px`
      }
      oledHotspot.style.left = `${Math.min(oledTopLeft.x, oledBottomRight.x)}px`
      oledHotspot.style.top = `${Math.min(oledTopLeft.y, oledBottomRight.y)}px`
      oledHotspot.style.width = `${Math.max(28, Math.abs(oledBottomRight.x - oledTopLeft.x))}px`
      oledHotspot.style.height = `${Math.max(24, Math.abs(oledBottomRight.y - oledTopLeft.y))}px`
      oledHotspot.style.margin = '0'
      oledHotspot.style.borderRadius = '5px'
    }
    model.setOnUpdate?.(positionHotspots)
    const trackHotspots = () => {
      positionHotspots()
      if (sw1Hotspot.isConnected) requestAnimationFrame(trackHotspots)
    }
    requestAnimationFrame(trackHotspots)
  }
  element.append(unit.visual)
  element.addEventListener('pointerdown', event => {
    if (!handActive() && !event.target.closest('button, input, select, label')) selectUnit(unit)
  })
  unit.visual.addEventListener('focus', () => {
    if (!handActive()) selectUnit(unit)
  })
  const caption = document.createElement('div')
  caption.className = 'unit-caption'
  caption.textContent = isBoard ? board.title : components[type].label
  unit.captionEl = caption
  if (!isBoard) element.append(caption)
  if (type === 'servo') {
    unit.servoAngleLabel = document.createElement('span')
    unit.servoAngleLabel.className = 'servo-angle-readout'
    element.append(unit.servoAngleLabel)
    updateServoDisplay(unit)
  }
  if (Object.hasOwn(SCENARIOS, type)) {
    element.classList.add('scenario-unit')
    attachRotateGizmo(unit)
  } else if (type === 'home') {
    element.classList.add('home-unit')
    attachRotateGizmo(unit)
  } else if (type === 'pot' || type === 'tank') {
    element.classList.add(type + '-unit')
    caption.textContent = (type === 'pot' ? 'กระถาง #' : 'ถังน้ำ #') + unit.id
    attachRotateGizmo(unit)
    attachSensorControls(unit)
  } else if (type === 'storage_tank') {
    element.classList.add('storage-tank-unit')
    caption.textContent = 'ถังเก็บน้ำ #' + unit.id
    attachRotateGizmo(unit)
    attachSensorControls(unit)
  } else if (type === 'climate_chamber') {
    element.classList.add('climate-chamber-unit', 'webgl-part-unit')
    caption.textContent = 'ห้องจำลองสภาพอากาศ #' + unit.id
    attachRotateGizmo(unit)
    attachSensorControls(unit)
  } else if (isBoard) {
    element.classList.add('board-unit')
    unit.sockets = []
    attachBoardPins(unit, board)
  } else {
    if (type === 'dht11' || type === 'sensor') element.classList.add('dht-sensor-unit')
    if (isPrinceBotPart(type)) {
      element.classList.add('webgl-part-unit')
      element.dataset.part = type
      element.addEventListener('dblclick', event => {
        if (!event.target.closest('button, input, label')) inspectPart3d(type)
      })
      attachPartPins(unit, type, caption.textContent)
    } else {
      element.classList.add('basic-unit')
      attachPartPins(unit, type, caption.textContent)
    }
    attachRotateGizmo(unit)
    attachSensorControls(unit)
  }
  if (restoredUnit?.rotation) {
    unit.model.setAngles(restoredUnit.rotation, false)
    unit.updateRotateDial?.()
  }
  world.append(element)
  if (!isBoard && !restoringState) {
    const position = placeUnitInView(unit)
    element.style.left = position.left + 'px'
    element.style.top = position.top + 'px'
    selectUnit(unit)
  }
  scheduleSave()
  updateEnvironmentCards()
  return unit
}

function startModelRotate(unit, e) {
  if (!handActive()) return
  selectUnit(unit)
  const element = unit.element
  let lastX = e.clientX
  let lastY = e.clientY
  let rotated = false
  function rotateUnit(move) {
    if (!handActive()) return
    if (move.pointerId !== e.pointerId) return
    const dx = move.clientX - lastX
    const dy = move.clientY - lastY
    if (!rotated && Math.hypot(dx, dy) < 3) return
    if (!rotated) {
      rotated = true
      element.classList.add('rotating')
    }
    lastX = move.clientX
    lastY = move.clientY
    unit.model.rotate3dBy(-dy * 0.45, dx * 0.45)
  }
  function finish(event) {
    if (event.type !== 'blur' && event.pointerId !== e.pointerId) return
    window.removeEventListener('pointermove', rotateUnit)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    window.removeEventListener('blur', finish)
    element.classList.remove('rotating')
    if (rotated) scheduleSave()
  }
  window.addEventListener('pointermove', rotateUnit)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  window.addEventListener('blur', finish)
  return true
}

function startMove(e) {
  const caption = e.target.closest('.unit-caption, .servo-angle-readout')
  const unit = caption ? units.find(item => item.element.contains(caption)) : labScene?.pick(e)
  if (!unit) return false
  if (handActive() && !caption && !e.shiftKey) {
    return startModelRotate(unit.dockedPot ?? unit.dockedTank ?? unit.mountedOnStorageTank ?? findControlParent(unit) ?? unit, e)
  }
  const element = unit.element
  const isBoard = unit.type === 'board'
  selectUnit(unit)
  const trash = $('remove')
  // Store the unbound position separately so detaching returns the sensor or pump to the bench.
  const sensorCfg = SENSOR_ENV_CONFIG[unit.type] ?? null
  const isPump = unit.type === 'water_pump'
  const canMountStorage = isAttachableToStorageTank(unit)
  const targetType = isPump
    ? 'pump_host'
    : sensorCfg
      ? [sensorCfg.envType, 'storage_tank']
      : canMountStorage
        ? 'storage_tank'
        : null
  const freePosition = (isPump || sensorCfg || canMountStorage) ? { left: element.style.left, top: element.style.top } : null
  const start = { x: e.clientX, y: e.clientY, left: element.offsetLeft, top: element.offsetTop }
  let moved = false
  const overTrash = event => {
    const bounds = trash.getBoundingClientRect()
    return !isBoard && event.clientX >= bounds.left && event.clientX <= bounds.right &&
      event.clientY >= bounds.top && event.clientY <= bounds.bottom
  }
  function moveUnit(move) {
    if (move.pointerId !== e.pointerId) return
    const dx = move.clientX - start.x
    const dy = move.clientY - start.y
    if (!moved && Math.hypot(dx, dy) < 3) return
    if (!moved) {
      moved = true
      element.classList.add('dragging')
      const parent = sensorCfg ? findControlParent(unit) : null
      if (parent) {
        Object.assign(start, labScene.probePosition(unit))
        detachSensorFromEnvironment(unit, { rebase: false })
      } else if (unit.dockedPot || unit.dockedTank) {
        Object.assign(start, labScene.probePosition(unit))
        dockPump(unit, null)
      } else if (unit.mountedOnStorageTank) {
        Object.assign(start, labScene.probePosition(unit))
        unmountFromStorageTank(unit, { rebase: false })
      }
    }
    const scale = cameraScale()
    const a = labScene.unproject(0, 0)
    const b = labScene.unproject(dx / scale, dy / scale)
    const left = start.left + b.x - a.x
    const top = start.top + b.y - a.y
    const offsetX = isBoard ? element.offsetWidth / 2 : 0
    const offsetY = isBoard ? element.offsetHeight / 2 : 0
    element.style.left = Math.max(offsetX, Math.min(world.clientWidth - element.offsetWidth + offsetX, left)) + 'px'
    element.style.top = Math.max(offsetY, Math.min(world.clientHeight - element.offsetHeight + offsetY, top)) + 'px'
    if (freePosition && targetType) {
      const target = labScene.targetAt(move.clientX, move.clientY, targetType)
      const occupied = !target
        ? false
        : target.type === 'storage_tank'
          ? (isPump ? pumpOwner(target) : false)
          : isPump
            ? pumpOwner(target)
            : sensorCfg?.owner(target)
      labScene.highlightTarget(target && !occupied ? target : null)
    }
    trash.classList.toggle('drop-target', overTrash(move))
    if (unit.type === 'water_pump' || unit.type === 'pot' || unit.type === 'tank' || unit.type === 'storage_tank') renderSignals()
    else drawWires()
    scheduleSave()
  }
  function finish(event) {
    if (event.type !== 'blur' && event.pointerId !== e.pointerId) return
    window.removeEventListener('pointermove', moveUnit)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    window.removeEventListener('blur', finish)
    element.classList.remove('dragging')
    trash.classList.remove('drop-target')
    labScene.highlightTarget(null)
    if (moved && freePosition && targetType && event.type === 'pointerup' && !overTrash(event)) {
      const target = labScene.targetAt(event.clientX, event.clientY, targetType)
      if (isPump) {
        if (target && !pumpOwner(target)) {
          Object.assign(element.style, freePosition)
          dockPump(unit, target)
          clearSelection()
          $('circuit-tip').textContent = target.type === 'pot'
            ? `ติดตั้งปั๊มน้ำบนขอบกระถาง #${target.id} แล้ว (ลากออกเพื่อหยิบออก)`
            : `วางปั๊มน้ำจุ่มใน${target.type === 'storage_tank' ? 'ถังเก็บน้ำ' : 'ถังน้ำ'} #${target.id} แล้ว (ต่อสายยางรดกระถางอัตโนมัติ)`
        } else if (target) {
          $('circuit-tip').textContent = (target.type === 'storage_tank' ? 'ถังเก็บน้ำ' : target.type === 'tank' ? 'ถังน้ำ' : 'กระถาง') + 'นี้มีปั๊มน้ำติดตั้งอยู่แล้ว'
        }
      } else if (target?.type === 'storage_tank' && canMountStorage) {
        Object.assign(element.style, freePosition)
        mountOnStorageTank(unit, target)
        const targetBox = target.controlCard?.querySelector('.sensor-controls')
        const targetHead = target.controlCard?.querySelector('.control-card-head')
        if (targetBox && targetHead) {
          targetBox.hidden = false
          targetHead.setAttribute('aria-expanded', 'true')
        }
        clearSelection()
        $('circuit-tip').textContent = `ติดตั้ง ${components[unit.type]?.label ?? unit.type} เกาะบนถังเก็บน้ำ #${target.id} แล้ว (ลากออกเพื่อหยิบออก)`
      } else if (sensorCfg && target && !sensorCfg.owner(target)) {
        Object.assign(element.style, freePosition)
        bindSensorToEnvironment(unit, target)
        const targetBox = target.controlCard?.querySelector('.sensor-controls')
        const targetHead = target.controlCard?.querySelector('.control-card-head')
        if (targetBox && targetHead) {
          targetBox.hidden = false
          targetHead.setAttribute('aria-expanded', 'true')
        }
        clearSelection()
        $('circuit-tip').textContent = `${sensorCfg.verb} ${sensorCfg.sensorName} เข้ากับ ${target.titleEl.textContent} แล้ว — ปรับค่าที่สภาพแวดล้อมได้เลย (เซ็นเซอร์แสดงค่าที่วัดได้อย่างเดียว)`
      } else if (sensorCfg && target) {
        $('circuit-tip').textContent = `${target.titleEl.textContent} มีเซ็นเซอร์จับคู่อยู่แล้ว`
      }
    }
    if (moved && event.type === 'pointerup' && overTrash(event)) {
      selectUnit(unit)
      trash.click()
    } else if (moved && event.type === 'pointerup') {
      playSfx('place')
    }
    if (moved) scheduleSave()
  }
  window.addEventListener('pointermove', moveUnit)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  window.addEventListener('blur', finish)
  return true
}

function updateContextBar() {
  const bar = $('context-bar')
  const unitActions = $('context-unit-actions')
  const unitName = $('context-unit-name')
  const hasWire = selectedWire !== -1 && Boolean(connections[selectedWire])
  const hasUnit = Boolean(selectedUnit)
  if (unitActions) unitActions.hidden = !hasUnit
  if (hasUnit && unitName) {
    unitName.textContent = selectedUnit.type === 'board'
      ? boards[activeBoard].title
      : (components[selectedUnit.type]?.shortLabel ?? components[selectedUnit.type]?.label ?? selectedUnit.type)
  }
  if (bar) bar.hidden = !hasUnit && !hasWire
}

function updateWirePalette() {
  const palette = $('wire-palette')
  const swatchesEl = $('wire-swatches')
  const straightenBtn = $('wire-straighten')
  if (!palette) return
  const conn = selectedWire !== -1 ? connections[selectedWire] : null
  palette.hidden = !conn
  updateContextBar()
  if (!conn) return
  if (swatchesEl) {
    for (const end of ['a', 'b']) {
      const pin = conn[end]
      $('move-wire-' + end).textContent = (end === 'a' ? 'ย้ายต้นสาย ' : 'ย้ายปลายสาย ') + (pin.port || pin.name)
    }
    swatchesEl.hidden = conn.kind !== 'wire'
    const currentColor = conn.color ?? activeWireColor
    for (const btn of swatchesEl.querySelectorAll('.wire-swatch')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.color === currentColor))
    }
  }
  if (straightenBtn) {
    straightenBtn.hidden = !(conn.points?.length)
  }
}

const wireSwatchesEl = $('wire-swatches')
if (wireSwatchesEl) {
  for (const { hex, label } of WIRE_COLORS) {
    const swatch = document.createElement('button')
    swatch.type = 'button'
    swatch.className = 'wire-swatch'
    swatch.dataset.color = hex
    swatch.style.background = hex
    swatch.title = 'เปลี่ยนสีสายไฟ: ' + label
    swatch.setAttribute('aria-label', 'เปลี่ยนสีสายไฟ ' + label)
    swatch.setAttribute('aria-pressed', String(hex === activeWireColor))
    swatch.onclick = () => {
      activeWireColor = hex
      if (pendingPin && !jstMode && !servoMode) {
        pendingWireColor = hex
        drawWires()
      }
      if (selectedWire !== -1 && connections[selectedWire]?.kind === 'wire') {
        connections[selectedWire].color = hex
        updateWirePalette()
        drawWires()
        saveState()
      }
    }
    wireSwatchesEl.append(swatch)
  }
}

$('wire-straighten')?.addEventListener('click', () => {
  if (selectedWire === -1 || !connections[selectedWire]) return
  connections[selectedWire].points = []
  updateWirePalette()
  drawWires()
  saveState()
})

// Commit only when a valid replacement pin is picked. Esc retains the old connection.
for (const end of ['a', 'b']) {
  $('move-wire-' + end).onclick = () => {
    const wire = connections[selectedWire]
    if (!wire) return
    cancelPin()
    clearSelection()
    const anchor = wire[end === 'a' ? 'b' : 'a']
    if (wire.kind === 'jst') setJstMode(true)
    if (wire.kind === 'servo') setServoMode(true)
    connect(anchor)
    movingWire = {wire, end}
    pendingWaypoints = [...(wire.points ?? [])]
    if (end === 'a') pendingWaypoints.reverse()
    pinGuide.refreshHighlights(units)
    $('circuit-tip').textContent = 'คลิกพินใหม่เพื่อย้ายสาย หรือกด Esc เพื่อใช้พินเดิม'
  }
}

function selectWireAt(index) {
  cancelPin()
  clearSelection()
  selectedWire = index
  $('remove').disabled = false
  updateWirePalette()
  drawWires()
}

function selectUnit(unit) {
  clearSelection()
  selectedUnit = unit
  unit.element.classList.add('selected')
  const card = (findControlParent(unit) ?? unit).controlCard
  card?.classList.add('selected')
  if (drawerTab === 'controls') card?.scrollIntoView({ block: 'nearest' })
  $('remove').disabled = unit.type === 'board'
  $('inspect-part').disabled = !isPrinceBotPart(unit.type)
  $('rotate-ccw').disabled = false
  $('rotate-cw').disabled = false
  $('flip-part').disabled = false
  unit.updateRotateDial?.()
  updateWirePalette()
  drawWires()
}

function clearSelection() {
  homeRoute = null
  selectedUnit?.element.classList.remove('selected')
  if (selectedUnit) (findControlParent(selectedUnit) ?? selectedUnit).controlCard?.classList.remove('selected')
  selectedUnit = null
  selectedWire = -1
  $('remove').disabled = true
  $('inspect-part').disabled = true
  $('rotate-ccw').disabled = true
  $('rotate-cw').disabled = true
  $('flip-part').disabled = true
  updateWirePalette()
}

function rotateSelected(deltaRoll) {
  if (!selectedUnit) return
  selectedUnit.model.rotateBy(deltaRoll)
  selectedUnit.updateRotateDial?.()
  scheduleSave()
}

function flipSelected() {
  if (!selectedUnit) return
  selectedUnit.model.flipSide()
  selectedUnit.updateRotateDial?.()
  scheduleSave()
}

$('rotate-ccw').onclick = () => rotateSelected(-90)
$('rotate-cw').onclick = () => rotateSelected(90)
$('flip-part').onclick = () => flipSelected()

window.addEventListener('keydown', event => {
  if ($('lab').hidden || $('mode-dialog').open) return
  if (event.target.closest('textarea, input, select, [contenteditable]')) return
  if (event.key === 'Escape' && pendingPin) {
    event.preventDefault()
    cancelPin()
    return
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    if (home.open() && event.key.toLowerCase()==='d') {
      event.preventDefault()
      home.duplicate()
      return
    }
    if (event.key === 'z' || event.key === 'Z') {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
      return
    }
    if (event.key === 'y' || event.key === 'Y') {
      event.preventDefault()
      redo()
      return
    }
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (home.open()) return home.key(event)
  if ((event.key === 'Delete' || event.key === 'Backspace') && (selectedWire !== -1 || (selectedUnit && selectedUnit.type !== 'board'))) {
    event.preventDefault()
    $('remove').click()
    return
  }
  if (!selectedUnit) return
  if (event.key === 'r' || event.key === 'R') {
    event.preventDefault()
    rotateSelected(event.shiftKey ? -90 : 90)
  } else if (event.key === 'f' || event.key === 'F') {
    event.preventDefault()
    flipSelected()
  } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault()
    const deltas = { ArrowUp: [-15, 0], ArrowDown: [15, 0], ArrowLeft: [0, -15], ArrowRight: [0, 15] }
    const [dp, dy] = deltas[event.key]
    selectedUnit.model.rotate3dBy(dp, dy)
    scheduleSave()
  }
})

$('inspect-part').onclick = () => {
  if (selectedUnit && isPrinceBotPart(selectedUnit.type)) inspectPart3d(selectedUnit.type)
}

$('remove').onclick = () => {
  pushHistory()
  const hadWire = selectedWire !== -1
  const hadUnit = Boolean(selectedUnit && selectedUnit.type !== 'board')
  if (hadWire) removeConnection(selectedWire)
  if (hadWire) playSfx('wireDisconnect')
  else if (hadUnit) playSfx('remove')
  if (selectedUnit && selectedUnit.type !== 'board') {
    connections = connections.filter(conn => conn.a.unit !== selectedUnit && conn.b.unit !== selectedUnit)
    if (movingWire || pendingPin?.unit === selectedUnit) cancelPin()
    if (selectedUnit.type === 'pot') {
      const probe = soilLab.owner(selectedUnit)
      if (probe) probe.boundPot = null
      const dockedPump = pumpOwner(selectedUnit)
      if (dockedPump) {
        dockedPump.dockedPot = null
        dockedPump.element.classList.remove('in-pump-dock')
      }
    }
    if (selectedUnit.type === 'tank') {
      const probe = waterLab.owner(selectedUnit)
      if (probe) probe.boundTank = null
      const dockedPump = pumpOwner(selectedUnit)
      if (dockedPump) {
        dockedPump.dockedTank = null
        dockedPump.element.classList.remove('in-pump-dock')
      }
    }
    if (selectedUnit.type === 'storage_tank') {
      for (const attached of storageTankAttachments(selectedUnit)) {
        if (attached.dockedTank === selectedUnit) {
          attached.dockedTank = null
          attached.element.classList.remove('in-pump-dock')
        }
        if (attached.mountedOnStorageTank === selectedUnit) {
          attached.mountedOnStorageTank = null
          attached.storageMountSlot = null
          attached.element.classList.remove('in-pump-dock')
        }
      }
    }
    if (selectedUnit.mountedOnStorageTank) {
      const prevStorage = selectedUnit.mountedOnStorageTank
      selectedUnit.mountedOnStorageTank = null
      selectedUnit.storageMountSlot = null
      refreshStorageTankUi(prevStorage)
    }
    if (selectedUnit.type === 'water_pump' && selectedUnit.dockedPot) {
      selectedUnit.dockedPot.model.setSimState?.({ pumpDocked: false })
      selectedUnit.dockedPot = null
    }
    if (selectedUnit.type === 'light_source' && selectedUnit.boundLdr) selectedUnit.boundLdr.boundLightSource = null
    if (selectedUnit.type === 'ldr01' && selectedUnit.boundLightSource) selectedUnit.boundLightSource.boundLdr = null
    if (selectedUnit.type === 'climate_chamber' && selectedUnit.boundDht) selectedUnit.boundDht.boundClimateChamber = null
    if ((selectedUnit.type === 'dht11' || selectedUnit.type === 'sensor') && selectedUnit.boundClimateChamber) selectedUnit.boundClimateChamber.boundDht = null
    if (selectedUnit.type === 'ir_object' && selectedUnit.boundIrSensor) selectedUnit.boundIrSensor.boundIrTarget = null
    if (selectedUnit.type === 'ir_sensor' && selectedUnit.boundIrTarget) selectedUnit.boundIrTarget.boundIrSensor = null
    disposeUnit(selectedUnit)
    units = units.filter(unit => unit !== selectedUnit)
    home.remove(selectedUnit.id)
    soilLab.refresh()
    waterLab.refresh()
    redrawEnvironmentBindings()
    syncControlsPanel()
  }
  clearSelection()
  drawWires()
  renderSignals()
  updateEnvironmentCards()
  saveState()
}
$('clear-circuit').onclick = clearCircuit
function clearCircuit() {
  home.close()
  restoreWeather(null)
  if (units.length > 1 || connections.length > 0) playSfx('remove')
  stop()
  activePumpStreams = []
  labScene?.setPumpStreams([])
  cancelPin()
  const board = units.find(unit => unit.type === 'board')
  for (const unit of units) {
    if (unit !== board) disposeUnit(unit)
  }
  units = board ? [board] : []
  home.remove()
  syncControlsPanel()
  connections = []
  nextUnit = board ? board.id + 1 : 0
  clearSelection()
  drawWires()
  renderSignals()
  updateEnvironmentCards()
  $('circuit-tip').textContent = 'ล้างอุปกรณ์และสายไฟแล้ว'
  saveState()
}
const isPlugWire = c => c.a.isBattery || c.b.isBattery

// Pulling either lead of the 2-pin battery plug pulls both.
function removeConnection(index) {
  if (!connections[index]) return
  if (isPlugWire(connections[index])) connections = connections.filter(c => !isPlugWire(c))
  else connections.splice(index, 1)
}

function cancelPin() {
  movingWire = null
  pendingPin?.element.classList.remove('active')
  pendingPin = null
  world.classList.remove('wiring-active')
  pendingWaypoints = []
  pendingCursor = null
  setJstMode(false)
  setServoMode(false)
  pinGuide.refreshHighlights(units)
  $('wire-toggle').setAttribute('aria-pressed', 'false')
  $('circuit-tip').textContent = handActive()
    ? 'โหมดมือ: ลากบนตัวโมเดลเพื่อหมุน 3D 360° · Shift+ลากหรือลากชื่อเพื่อย้าย · ลากพื้นเพื่อเลื่อน · ล้อเมาส์เพื่อซูม'
    : 'เลือกบอร์ดหรืออุปกรณ์แล้วกด ↺ ↻ เพื่อหมุน · ลากอุปกรณ์เพื่อย้าย · คลิกพินเพื่อต่อสาย · Delete เพื่อลบ'
  drawWires()
}

function defaultColorForPins(pinA, pinB) {
  const names = [pinA.name, pinB.name]
  if (names.some(n => ['5V', '3V3', 'VBUS', 'VCC', '+'].includes(n))) return '#ef4444'
  if (names.some(n => ['GND', 'AGND', '-'].includes(n))) return '#1f2937'
  return pendingWireColor
}

function smartWireColor(sourcePin) {
  const name = String(sourcePin?.name ?? '').trim().toUpperCase()
  if (['5V', '3V3', 'VCC', 'VIN', 'VBUS', 'VSYS', '+'].includes(name)) return '#ef4444'
  if (['GND', 'AGND', '-'].includes(name)) return '#1f2937'
  const signalColors = ['#38bdf8', '#22c55e', '#eab308', '#f97316', '#a855f7']
  const signalWireCount = connections.filter(conn => conn.kind !== 'jst').length
  return signalColors[signalWireCount % signalColors.length]
}

function clientToWorldPoint(clientX, clientY, snap = true) {
  const origin = $('wires').getBoundingClientRect()
  const scale = cameraScale()
  let {x,y} = labScene.unproject((clientX - origin.left) / scale, (clientY - origin.top) / scale)
  if (snap) {
    x = Math.round(x / 16) * 16
    y = Math.round(y / 16) * 16
  }
  return {
    x: Math.max(8, Math.min(world.clientWidth - 8, x)),
    y: Math.max(8, Math.min(world.clientHeight - 8, y)),
  }
}

function snapOrthogonalPoint(point, reference) {
  if (!reference) return point
  return Math.abs(point.x - reference.x) >= Math.abs(point.y - reference.y)
    ? { x: point.x, y: reference.y }
    : { x: reference.x, y: point.y }
}

function connect(pin) {
  const clickedSensorJst = pin.isJst && pin.unit.type !== 'board'
  const clickedServoPart = pin.isServo && pin.unit.type !== 'board'
  const wantJst = jstMode || clickedSensorJst || (pendingPin?.isJst && pendingPin.unit.type !== 'board')
  const wantServo = !wantJst && (servoMode || clickedServoPart || (pendingPin?.isServo && pendingPin.unit.type !== 'board'))

  if (!pendingPin) {
    if (selectedWire !== -1) clearSelection()
    if (jstMode && !pin.isJst) {
      $('circuit-tip').textContent = 'สาย JST 2.0 ใช้ต่อเฉพาะพอร์ต A0–A8 บนบอร์ดกับช่อง JST 2.0 ของเซนเซอร์/รีเลย์'
      return
    }
    if (servoMode && !pin.isServo) {
      $('circuit-tip').textContent = 'สาย Servo 3-pin ใช้ต่อเฉพาะช่อง SERVO 1–4 บนบอร์ดกับหัวต่อ SERVO ของ Servo Motor'
      return
    }
    pendingPin = pin
    world.classList.add('wiring-active')
    pendingWireColor = wantServo ? '#eab308' : jstMode ? '#57dfbd' : smartWireColor(pin)
    pendingWaypoints = []
    pendingCursor = null
    pin.element.classList.add('active')
    if (wantJst) {
      setJstMode(true)
      $('circuit-tip').textContent = pin.unit.type === 'board'
        ? `เลือกช่อง JST 2.0 ของเซนเซอร์/รีเลย์เพื่อเสียบเข้ากับ ${pin.port} (${pin.name}) · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
        : `เลือกพอร์ต JST 2.0 (A0–A8) บนบอร์ด NKP_ONE เพื่อเสียบสายจาก ${components[pin.unit.type].shortLabel} · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
    } else if (wantServo) {
      setServoMode(true)
      $('circuit-tip').textContent = pin.unit.type === 'board'
        ? `เลือกหัวต่อ SERVO ของ Servo Motor เพื่อเสียบเข้ากับ ${pin.port} (${pin.name}) · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
        : `เลือกช่อง SERVO 1–4 (เหลือง–แดง–ดำ) บนบอร์ด NKP_ONE เพื่อเสียบสายจาก Servo Motor · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม`
    } else {
      $('wire-toggle').setAttribute('aria-pressed', 'true')
      $('circuit-tip').textContent = `เลือกพินปลายทางสำหรับ ${pin.name} · คลิกพื้นที่ว่างเพื่อวางจุดหักมุม (Esc ยกเลิก)`
    }
    pinGuide.refreshHighlights(units)
    drawWires()
    return
  }

  if (pendingPin === pin) {
    cancelPin()
    return
  }

  const refused = batteryPlugError(pendingPin, pin, movingWire)
  if (refused) {
    $('circuit-tip').textContent = refused
    return
  }
  const batteryPin = [pendingPin, pin].find(p => p.unit.type === 'battery')
  const usesHeader = pendingPin.isBattery || pin.isBattery

  if (usesHeader) {
    // One plug carries both leads; the header holds only one plug.
    const board = units[0]
    connections = connections.filter(c => !isPlugWire(c))
    for (const [lead, port, color] of [['+', 'BAT+', '#ef4444'], ['-', 'BAT-', '#1f2937']]) {
      connections.push({ a: batteryPin.unit.pins[lead], b: board.pins[port], kind: 'wire', color, points: [] })
    }
  } else if (movingWire) {
    const { wire, end } = movingWire
    if (wire.kind === 'jst') {
      if (!pin.isJst || (pin.unit.type === 'board') === (pendingPin.unit.type === 'board') ||
          connections.some(c => c !== wire && c.kind === 'jst' && (c.a === pin || c.b === pin))) {
        $('circuit-tip').textContent = 'เลือกพอร์ต JST ที่ว่างและตรงกับชนิดปลายสายเดิม หรือกด Esc เพื่อยกเลิก'
        return
      }
    } else if (wire.kind === 'servo') {
      if (!pin.isServo || (pin.unit.type === 'board') === (pendingPin.unit.type === 'board') ||
          connections.some(c => c !== wire && c.kind === 'servo' && (c.a === pin || c.b === pin))) {
        $('circuit-tip').textContent = 'เลือกช่อง SERVO 1–4 ที่ว่างและตรงกับชนิดปลายสายเดิม หรือกด Esc เพื่อยกเลิก'
        return
      }
    } else if ((pin.isJst && pin.unit.type !== 'board') || (pin.isServo && pin.unit.type !== 'board') || connections.some(c =>
        c !== wire && [c.a,c.b].includes(pin) && [c.a,c.b].includes(pendingPin))) {
      $('circuit-tip').textContent = 'เลือกพินจัมเปอร์ที่ไม่ซ้ำกับสายเดิม หรือกด Esc เพื่อยกเลิก'
      return
    }
    wire[end] = pin
    wire.points = end === 'b' ? pendingWaypoints : [...pendingWaypoints].reverse()
  } else if (wantJst) {
    const validJstPair = pendingPin.isJst && pin.isJst &&
      ((pendingPin.unit.type === 'board' && pin.unit.type !== 'board') ||
       (pendingPin.unit.type !== 'board' && pin.unit.type === 'board'))
    if (!validJstPair) {
      $('circuit-tip').textContent = 'สาย JST 2.0 ต้องเสียบคู่ระหว่างพอร์ต A0–A8 บนบอร์ด กับช่อง JST 2.0 บนเซนเซอร์/รีเลย์'
      return
    }
    // Replace any existing JST cable already plugged into either socket (just like a physical JST plug!)
    connections = connections.filter(c => !(c.kind === 'jst' && (c.a === pendingPin || c.b === pendingPin || c.a === pin || c.b === pin)))
    connections.push({ a: pendingPin, b: pin, kind: 'jst', points: [...pendingWaypoints] })
  } else if (wantServo) {
    const validServoPair = pendingPin.isServo && pin.isServo &&
      ((pendingPin.unit.type === 'board' && pin.unit.type !== 'board') ||
       (pendingPin.unit.type !== 'board' && pin.unit.type === 'board'))
    if (!validServoPair) {
      $('circuit-tip').textContent = 'สาย Servo 3-pin ต้องเสียบคู่ระหว่างช่อง SERVO 1–4 บนบอร์ด กับหัวต่อ SERVO ของ Servo Motor'
      return
    }
    // Replace any existing Servo cable already plugged into either socket
    connections = connections.filter(c => !(c.kind === 'servo' && (c.a === pendingPin || c.b === pendingPin || c.a === pin || c.b === pin)))
    connections.push({ a: pendingPin, b: pin, kind: 'servo', points: [...pendingWaypoints] })
  } else {
    if (pin.isJst && pin.unit.type !== 'board') {
      $('circuit-tip').textContent = 'ช่องนี้ใช้หัวต่อ JST 2.0 3-pin กรุณาต่อเข้าพอร์ต A0–A8 ด้วยสาย JST 2.0'
      return
    }
    if (pin.isServo && pin.unit.type !== 'board') {
      $('circuit-tip').textContent = 'Servo Motor ใช้สาย Servo 3-pin กรุณาเสียบเข้าช่อง SERVO 1–4 บนบอร์ด'
      return
    }
    const exists = connections.some(c =>
      (c.a === pendingPin && c.b === pin) || (c.a === pin && c.b === pendingPin))
    if (!exists) {
      connections.push({
        a: pendingPin,
        b: pin,
        kind: 'wire',
        color: defaultColorForPins(pendingPin, pin),
        points: [...pendingWaypoints],
      })
    }
  }
  cancelPin()
  playSfx('wireConnect')
  renderSignals()
  drawWires()
  saveState()
}

// Live wire preview + click empty workspace to add wire bend waypoints
const worldSurface = world.closest('.world-wrap')
worldSurface.addEventListener('pointermove', event => {
  if (!pendingPin || handActive()) return
  const point = clientToWorldPoint(event.clientX, event.clientY, !event.shiftKey)
  if (event.shiftKey) {
    const reference = pendingWaypoints.at(-1) ?? labScene.pinOnPlane(pendingPin)
    pendingCursor = snapOrthogonalPoint(point, reference)
  } else {
    pendingCursor = point
  }
  drawWires()
})
worldSurface.addEventListener('pointerdown', event => {
  if (handActive()) return
  if (!pendingPin) {
    if (event.button === 0 && !event.target.closest('.pin, button, .camera-tools, .lab-dock, .context-bar, .rotate-gizmo, .wire-waypoint, .wire-mid-handle, [data-index]')) {
      const caption = event.target.closest('.unit-caption, .servo-angle-readout')
      const hitUnit = caption ? units.find(item => item.element.contains(caption)) : labScene?.pick(event)
      if (hitUnit && hitUnit.type !== 'board') {
        event.preventDefault()
        if (event.altKey) startModelRotate(hitUnit, event)
        else startMove(event)
        return
      }
      if (hitUnit) {
        event.preventDefault()
        startModelRotate(hitUnit, event)
        return
      }
      if (selectedUnit || selectedWire !== -1) {
        clearSelection()
        drawWires()
      }
    }
    return
  }
  if (event.button === 2) {
    event.preventDefault()
    cancelPin()
    return
  }
  if (event.button !== 0) return
  if (event.target.closest('.pin, button, .camera-tools, .lab-dock, .context-bar, .rotate-gizmo')) return
  if (event.target.closest('.unit:not(.board-unit)')) return
  let pt = clientToWorldPoint(event.clientX, event.clientY, !event.shiftKey)
  if (event.shiftKey) {
    const reference = pendingWaypoints.at(-1) ?? labScene.pinOnPlane(pendingPin)
    pt = snapOrthogonalPoint(pt, reference)
  }
  pendingWaypoints.push(pt)
  pendingCursor = pt
  drawWires()
})
worldSurface.addEventListener('contextmenu', event => {
  if (pendingPin) {
    event.preventDefault()
    cancelPin()
  }
})

function startWaypointDrag(event, conn, wpIndex) {
  event.stopPropagation()
  event.preventDefault()
  const move = e => {
    if (e.pointerId !== event.pointerId) return
    let point = clientToWorldPoint(e.clientX, e.clientY, !e.shiftKey)
    if (e.shiftKey) {
      let reference
      if (wpIndex > 0) {
        reference = conn.points[wpIndex - 1]
      } else {
        reference = labScene.pinOnPlane(conn.a)
      }
      point = snapOrthogonalPoint(point, reference)
    }
    conn.points[wpIndex] = point
    drawWires()
  }
  const finish = e => {
    if (e.type !== 'blur' && e.pointerId !== event.pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    window.removeEventListener('blur', finish)
    updateWirePalette()
    saveState()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  window.addEventListener('blur', finish)
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

function wirePinLabel(pin) {
  if (pin.unit?.type === 'board') return `${boards[openedBoard]?.title ?? 'NKP_ONE'} (${pin.name})`
  const label = components[pin.unit?.type]?.shortLabel ?? components[pin.unit?.type]?.label ?? pin.unit?.type ?? 'อุปกรณ์'
  return `${label} (${pin.name})`
}

function drawWires() {
  world.querySelectorAll('.wire-pin-highlight').forEach(pin => pin.classList.remove('wire-pin-highlight'))
  world.querySelectorAll('.pin.connected').forEach(pin => pin.classList.remove('connected'))
  for (const conn of connections) {
    conn.a?.element?.classList.add('connected')
    conn.b?.element?.classList.add('connected')
  }
  const svg = $('wires')
  svg.replaceChildren()
  $('flow-legend').hidden = !running
  if (!labScene || $('lab').hidden) return
  const preview = pendingPin && pendingCursor ? {
    a:pendingPin, b:pendingCursor, waypoints:pendingWaypoints,
    kind: servoMode ? 'servo' : jstMode ? 'jst' : 'wire',
    color:movingWire?.wire.color ?? pendingWireColor,
  } : null
  labScene.sync(connections, selectedWire, preview, shortedWireIndices)
  // Project signal indicators and editing controls onto the same 3D cable path.
  const level = running && units.length ? signalNetwork() : null
  connections.forEach((conn, index) => {
    const path = labScene.path(index)
    if (!path.length) return
    const dMain = 'M' + path.map(p => p.x + ' ' + p.y).join(' L')
    const onWireClick = event => {
      const socket = document.elementsFromPoint(event.clientX, event.clientY)
        .find(element => element.matches('.pin'))
      if (socket) {
        socket.click()
        return
      }
      selectWireAt(index)
    }

    const hit = svgEl('path', {
      d:dMain, stroke:'transparent', 'stroke-width':16, fill:'none', 'data-index':index,
    })
    const title = svgEl('title')
    title.textContent = wirePinLabel(conn.a) + ' ↔ ' + wirePinLabel(conn.b)
    hit.append(title)
    const highlight = active => {
      for (const pin of [conn.a, conn.b]) pin.element.classList.toggle('wire-pin-highlight', active)
    }
    hit.addEventListener('pointerenter', () => highlight(true))
    hit.addEventListener('pointerleave', () => highlight(false))
    hit.addEventListener('contextmenu', event => {
      if (handActive() || pendingPin) return
      event.preventDefault()
      pushHistory()
      clearSelection()
      removeConnection(index)
      drawWires()
      renderSignals()
      scheduleSave()
    })
    hit.onclick = onWireClick
    if (pendingPin) hit.style.pointerEvents = 'none'
    if (conn.kind === 'wire') {
      svg.append(svgEl('path', {
        d:dMain, class:'wire-shadow', fill:'none', stroke:'#000', 'stroke-width':3,
        'pointer-events':'none',
      }))
    }
    if (homeRoute?.has(conn)) {
      svg.append(svgEl('path', { d:dMain, class:'home-trace', fill:'none', stroke:'#6ef8cd',
        'stroke-width':9, 'stroke-linecap':'round', 'pointer-events':'none' }))
      highlight(true)
    }
    svg.append(hit)
    if (level && !shortedWireIndices.has(index) && ![conn.a.unit, conn.b.unit].some(underPowered)) {
      const flows = wireFlows(conn, { units, connections, modes, level, isRelayEnergized })
      flows.forEach(({ role, reverse }, lane) => {
        const points = offsetPath(path, (lane - (flows.length - 1) / 2) * 4)
        const flow = reverse ? points.toReversed() : points
        const line = svgEl('path', {
          d:'M' + flow.map(p => p.x + ' ' + p.y).join(' L'), class:'wire-flow flow-' + role, fill:'none',
          'stroke-width':2.4, 'stroke-linecap':'round', 'stroke-dasharray':'5 10', 'pointer-events':'none',
        })
        // Redraws rebuild the SVG; keep the dashes where the clock says they are.
        line.style.animationDelay = -(performance.now() % 550) + 'ms'
        svg.append(line)
      })
    }
    if (conn.kind === 'wire') {
      for (const point of [path[0], path.at(-1)]) {
        svg.append(svgEl('rect', {
          x:point.x-3.5, y:point.y-3.5, width:7, height:7, rx:2,
          fill:'#263746', stroke:'#0b111b', class:'wire-jumper-boot', 'pointer-events':'none',
        }))
      }
    }
    if (index === selectedWire) {
      conn.points ??= []
      for (let i = 0; i <= conn.points.length; i++) {
        const point = labScene.mid(index, i)
        if (!point) continue
        const { x:mx, y:my } = point
        const mid = svgEl('circle', {
          cx: mx, cy: my, r: 5,
          fill: '#0f1d33',
          stroke: '#57dfbd',
          'stroke-width': 1.6,
          class: 'wire-mid-handle',
        })
        mid.addEventListener('pointerdown', e => {
          if (e.button !== 0 || handActive()) return
          pushHistory()
          conn.points.splice(i, 0, labScene.unproject(mx, my))
          startWaypointDrag(e, conn, i)
          drawWires()
        })
        svg.append(mid)
      }
      conn.points.forEach((point, wpIdx) => {
        const wp = labScene.projectWaypoint(point)
        const dot = svgEl('circle', {
          cx: wp.x, cy: wp.y, r: 6.5,
          fill: '#57dfbd',
          stroke: '#071422',
          'stroke-width': 2,
          class: 'wire-waypoint',
        })
        dot.addEventListener('pointerdown', e => {
          if (e.button !== 0 || handActive()) return
          pushHistory()
          startWaypointDrag(e, conn, wpIdx)
        })
        dot.addEventListener('dblclick', e => {
          e.stopPropagation()
          conn.points.splice(wpIdx, 1)
          updateWirePalette()
          drawWires()
          saveState()
        })
        svg.append(dot)
      })
    }
  })

  // Live preview wire while user is routing a new wire
  if (pendingPin && pendingCursor) {
    for (const point of pendingWaypoints) {
      const wp = labScene.projectWaypoint(point)
      const dot = svgEl('circle', { cx: wp.x, cy: wp.y, r: 4.5, fill: '#57dfbd', stroke: '#071422', 'stroke-width': 1.5 })
      dot.style.pointerEvents = 'none'
      svg.append(dot)
    }
  }
}
window.addEventListener('resize', drawWires)

// Find any JST sensor plugged directly into a given board pin name (e.g. 'GPIO39')
function findJstSensorOnPin(pinName) {
  const board = units[0]
  if (!board) return null
  const socket = board.pins[pinName]
  if (!socket) return null
  for (const conn of connections) {
    if (conn.kind !== 'jst') continue
    if (conn.a === socket && conn.b.unit !== board) return conn.b.unit
    if (conn.b === socket && conn.a.unit !== board) return conn.a.unit
  }
  return null
}

function boardPowered() {
  return hasBoardPower(powerOn, batteryFeed(units, connections).state, usbConnected)
}

const hasBattery = () => batteryFeed(units, connections).state === 'ok'
const underPowered = unit => NEEDS_BATTERY.has(unit.type) && !hasBattery()

function needsUpload() {
  return !inspection.circuitOnlyMode && savedSketch !== uploadedSketch
}

const wiringKey = () => JSON.stringify(connections.map(({ a, b }) => [a.unit.id, a.name, b.unit.id, b.name]))

function setShortEffect(active) {
  const board = units[0]?.element
  if (!board) return
  const shown = board.querySelector('.short-fx')
  if (!active) return shown?.remove()
  if (shown) return
  const fx = document.createElement('div')
  fx.className = 'short-fx'
  fx.setAttribute('role', 'alert')
  fx.innerHTML = '<b>⚡ บอร์ดช็อต!</b>' + '<i></i>'.repeat(5) + '<s></s>'.repeat(8)
  board.append(fx)
  playSfx('short')
}

function isJstUnitPowered(unit) {
  return jstPowered(unit, connections, boardPowered())
}

function getRelayBoardPin(unit) {
  const board = units[0]
  if (!board || !unit) return null
  for (const c of connections) {
    if (c.kind !== 'jst') continue
    if (c.a.unit === unit && c.b.unit === board) return c.b
    if (c.b.unit === unit && c.a.unit === board) return c.a
  }
  return null
}

function isRelayEnergized(unit) {
  if (!boardPowered() || !unit || unit.type !== 'relay01') return false
  const boardPin = getRelayBoardPin(unit)
  if (!boardPin) return false
  if (running && modes[boardPin.name] === 'OUTPUT') {
    return outputs[boardPin.name] === 1
  }
  return Boolean(unit.sim.manualOn)
}

function signalNetwork() {
  return createSignalNetwork({units, connections, modes, outputs, powered: boardPowered(), isRelayEnergized})
}

function directlyConnected(first, second) {
  if (!first || !second) return false
  const board = units.find(unit => unit.type === 'board')
  const edges = connections.filter(connection => connection.kind === 'wire')
    .map(connection => [connection.a, connection.b])
  for (const pin of board?.sockets ?? []) {
    const boardPin = board.pins[pin.name]
    if (pin !== boardPin) edges.push([pin, boardPin])
  }
  const seen = new Set([first])
  const queue = [first]
  for (const current of queue) {
    if (current === second) return true
    for (const [a, b] of edges) {
      const next = current === a ? b : current === b ? a : null
      if (next && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return false
}

function readAnalogValue(pinName) {
  const jstSensor = findJstSensorOnPin(pinName)
  if (jstSensor && isJstUnitPowered(jstSensor)) {
    if (jstSensor.type === 'ldr01') return Math.round(((jstSensor.sim.light ?? 50) / 100) * 4095)
    if (jstSensor.type === 'soil01') return soilAdc(soilReading(jstSensor))
    if (jstSensor.type === 'line_sensor') return Math.round(((jstSensor.sim.linePos ?? 50) / 100) * 4095)
    if (jstSensor.type === 'color_sensor') {
      const avg = ((jstSensor.sim.r ?? 220) + (jstSensor.sim.g ?? 60) + (jstSensor.sim.b ?? 60)) / 3
      return Math.round((avg / 255) * 4095)
    }
    if (jstSensor.type === 'imu_sensor') return Math.round(((jstSensor.sim.yaw ?? 0) / 360) * 4095)
  }
  // Check wired IR sensor AO pin
  const board = units[0]
  const boardPin = board?.pins[pinName]
  if (boardPin) {
    const level = signalNetwork()
    const seen = new Set([boardPin])
    const queue = [boardPin]
    for (const cur of queue) {
      for (const c of connections) {
        if (c.kind !== 'wire') continue
        const nxt = cur === c.a ? c.b : cur === c.b ? c.a : null
        if (nxt && !seen.has(nxt)) { seen.add(nxt); queue.push(nxt) }
      }
    }
    for (const p of queue) {
      if (p.unit.type === 'ir_sensor' && p.name === 'AO') {
        const powered = level(p.unit.pins.VCC) === 1 && level(p.unit.pins.GND) === 0
        if (powered) return Math.round(((30 - (p.unit.sim.distance ?? 15)) / 30) * 4095)
      }
    }
    const digital = level(boardPin)
    if (digital === 1) return 4095
    if (digital === 0) return 0
  }
  return 0
}

function diagnoseCircuit(level) {
  const issues = []
  const nextShorted = new Set()
  const board = units[0]

  // Clear previous unit warning/error classes
  for (const unit of units) {
    unit.element.classList.remove('diag-warn-unit', 'diag-error-unit')
  }

  const battery = batteryFeed(units, connections)
  if (battery.state === 'short') {
    battery.wires.forEach(index => nextShorted.add(index))
    issues.push({
      severity: 'error',
      title: '🔥 บอร์ดช็อต: ต่อแบตเตอรี่ผิด',
      detail: 'สายแดง (+) เข้าช่อง 5V และสายดำ (−) เข้าช่อง GND เท่านั้น',
      wireIndex: [...battery.wires][0],
    })
  }

  if (battery.dual) {
    issues.push({
      severity: 'warn',
      title: '⚠️ ต่อแบตเตอรี่สองช่องพร้อมกัน',
      detail: 'ใช้แหล่งไฟทางเดียว: เลือกช่องข้างสวิตช์ หรือช่องขันสกรู อย่างใดอย่างหนึ่ง',
    })
  }

  if (board && boardPowered()) {
    // 1. Detect zero-resistance direct short circuits (5V/HIGH <-> GND/LOW or conflicting OUTPUTs)
    const directEdges = contactEdges(units, connections, isRelayEnergized)
    const drives = new Map()
    for (const [name, pin] of Object.entries(board.pins)) {
      if (['GND', 'AGND'].includes(name)) drives.set(pin, { v: 0, name })
      if (['5V', '3V3', 'VBUS'].includes(name)) drives.set(pin, { v: 1, name })
      if (modes[name] === 'OUTPUT') drives.set(pin, { v: outputs[name] ?? 0, name })
    }

    const visited = new Set()
    for (const [startPin] of drives) {
      if (visited.has(startPin)) continue
      const compPins = new Set([startPin])
      const compWireIdxs = new Set()
      const queue = [startPin]
      visited.add(startPin)
      for (const cur of queue) {
        for (const edge of directEdges) {
          const nxt = cur === edge.a ? edge.b : cur === edge.b ? edge.a : null
          if (nxt) {
            if (edge.idx >= 0) compWireIdxs.add(edge.idx)
            if (!compPins.has(nxt)) {
              compPins.add(nxt)
              visited.add(nxt)
              queue.push(nxt)
            }
          }
        }
      }
      const highs = []
      const lows = []
      for (const p of compPins) {
        const d = drives.get(p)
        if (!d) continue
        if (d.v === 1) highs.push(d.name)
        else lows.push(d.name)
      }
      if (highs.length && lows.length) {
        for (const wi of compWireIdxs) nextShorted.add(wi)
        const firstWire = [...compWireIdxs][0] ?? -1
        issues.push({
          severity: 'error',
          title: `⚡ ลัดวงจร (Short Circuit): ${highs[0]} ↔ ${lows[0]}`,
          detail: 'ห้ามต่อไฟเลี้ยง/เอาต์พุต HIGH ตรงเข้า GND หรือ LOW โดยไม่ผ่านโหลด/ตัวต้านทาน',
          wireIndex: firstWire,
        })
      }
    }
  }

  const hasWireOnPin = pin => connections.some(c => c.a === pin || c.b === pin)

  for (const unit of units) {
    if (unit.type === 'board') continue
    if (unit.type === 'led') {
      const directShort = level(unit.pins.A, true) === 1 && level(unit.pins.K, true) === 0
      if (directShort) {
        unit.element.classList.add('diag-error-unit')
        issues.push({
          severity: 'warn',
          title: '💡 LED ต่อตรงไม่ผ่านตัวต้านทาน',
          detail: 'ควรต่อตัวต้านทาน 220 Ω อนุกรมกับขา A หรือ K เพื่อป้องกันหลอดขาด',
          unit,
        })
      }
    } else if (unit.type === 'water_pump' || unit.type === 'buzzer' || unit.type === 'mini_fan') {
      if (level(unit.pins['+']) === 0 && level(unit.pins['-']) === 1) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: `⚠ ${components[unit.type].shortLabel} ต่อขั้วกลับด้าน (+ / -)`,
          detail: 'สลับสายให้ขั้ว + (แดง) รับไฟบวก/M1 และขั้ว - (ดำ) ต่อ GND',
          unit,
        })
      }
    } else if (unit.type === 'dc_motor') {
      // Reversing powers the (−) terminal, so a motor returned to GND gets nothing.
      const reversed = (boards[openedBoard]?.motorChannels ?? []).find(ch =>
        outputs[ch + '-'] && directlyConnected(board?.pins[ch], unit.pins['+']))
      if (reversed && level(unit.pins['-']) === 0) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: `⚠ มอเตอร์ถอยหลังไม่ได้ เพราะขั้ว - ต่อกับ GND`,
          detail: `ย้ายสายขั้ว - ของมอเตอร์จาก GND ไปที่ช่อง ${reversed}- บนบอร์ด`,
          unit,
        })
      }
    } else if (['ldr01', 'soil01', 'dht11', 'ds18b20', 'relay01', 'line_sensor', 'color_sensor', 'imu_sensor'].includes(unit.type)) {
      const hasJst = connections.some(c => c.kind === 'jst' && (c.a.unit === unit || c.b.unit === unit))
      if (!hasJst) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: `🔌 ${components[unit.type].shortLabel} ยังไม่ได้เสียบสาย JST 2.0`,
          detail: `คลิกช่อง JST 2.0 บนตัวอุปกรณ์ แล้วคลิกพอร์ต JST บนบอร์ด ${boards[openedBoard]?.title ?? 'NKP_ONE'}`,
          unit,
        })
      }
    } else if (unit.type === 'servo') {
      const hasServoCable = connections.some(c => c.kind === 'servo' && (c.a.unit === unit || c.b.unit === unit))
      if (!hasServoCable) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: '🔌 Servo Motor ยังไม่ได้เสียบสาย Servo 3-pin',
          detail: 'คลิกหัวต่อ SERVO บน Servo Motor แล้วคลิกช่อง SERVO 1–4 บนบอร์ด NKP_ONE',
          unit,
        })
      }
    } else if (['ir_sensor', 'sensor', 'ic', 'ultrasonic'].includes(unit.type)) {
      const anyConnected = Object.values(unit.pins).some(hasWireOnPin)
      const vccOk = level(unit.pins.VCC) === 1
      const gndOk = level(unit.pins.GND) === 0
      if (boardPowered() && anyConnected && (!vccOk || !gndOk)) {
        unit.element.classList.add('diag-warn-unit')
        issues.push({
          severity: 'warn',
          title: `🔋 ${components[unit.type].label} ไฟเลี้ยงยังไม่ครบ`,
          detail: `ตรวจสอบสาย ${!vccOk ? 'VCC → 5V' : ''}${!vccOk && !gndOk ? ' และ ' : ''}${!gndOk ? 'GND → GND' : ''}`,
          unit,
        })
      }
    }
  }

  for (const unit of units) {
    if (!boardPowered() || !underPowered(unit)) continue
    if (!connections.some(c => c.a.unit === unit || c.b.unit === unit)) continue
    unit.element.classList.add('diag-warn-unit')
    issues.push({
      severity: 'warn',
      title: `🔋 ${components[unit.type].shortLabel ?? components[unit.type].label} ต้องใช้แบตเตอรี่`,
      detail: 'ไฟจาก USB มีแค่ 3.3V · ต่อแบตเตอรี่ + เข้าช่อง 5V และ − เข้าช่อง GND',
      unit,
    })
  }

  const prevShortKey = [...shortedWireIndices].join(',')
  shortedWireIndices = nextShorted
  currentDiagnostics = issues
  if (prevShortKey !== [...shortedWireIndices].join(',')) drawWires()

  refreshChecks()
  const shorted = issues.some(issue => issue.severity === 'error')
  if (running && shorted) latchedShort = wiringKey()
  setShortEffect(shorted || latchedShort === wiringKey())
  units[0]?.model.setSupplied?.(hasSupply(battery.state, usbConnected))
  if (running && !shorted && !boardPowered()) {
    stop()
    log('ไฟเลี้ยงบอร์ดหลุด — หยุดการจำลอง ตรวจแบตเตอรี่หรือสาย USB')
  }
  if (running && shortedWireIndices.size > 0) {
    stop()
    log('⚡ หยุดอัตโนมัติ: ตรวจพบการลัดวงจร (Short Circuit) กรุณาแก้ไขสายสีแดงก่อนรันใหม่')
  }
}

function readiness(overrides) {
  return runReadiness({ usbConnected, powerOn, issues: currentDiagnostics,
    hasPower: hasSupply(batteryFeed(units, connections).state, usbConnected), needsUpload: needsUpload(),
    dirty: sketchDirty(), running, compileError: inspection.error, runtimeError, ...overrides })
}

function goToSketch(line) {
  if (!editorExpanded) $('toggle-editor').click()
  blocksEditor.setMode('code')
  const code = $('code')
  code.focus()
  if (!line) return
  const rows = code.value.split('\n')
  const start = rows.slice(0, line - 1).reduce((n, row) => n + row.length + 1, 0)
  code.setSelectionRange(start, start + (rows[line - 1]?.length ?? 0))
  markSketchError(line)
}

function refreshChecks() {
  if (openedBoard < 0) return
  const issues = currentDiagnostics
  const dirty = sketchDirty()
  const error = dirty ? null : inspection.error ?? runtimeError
  const state = readiness()
  // Keep the focused action alive when the simulator repaints the same circuit.
  const key = JSON.stringify([usbConnected, powerOn, needsUpload(), boardPowered(), hasBattery(), dirty, running, state.label,
    inspection.circuitOnlyMode, error?.message, error?.line,
    issues.map(i => [i.title, i.detail, i.wireIndex])])
  const targets = issues.map(i => i.unit ?? connections[i.wireIndex])
  if (previousChecks?.key === key && targets.every((t, i) => t === previousChecks.targets[i])) return
  previousChecks = { key, targets }
  const badge = $('diag-badge')
  const list = $('diag-list')
  if (badge && list) {
    const usbOk = usbConnected || !needsUpload()
    const batteryOk = hasBattery()
    const powerOk = powerOn
    const hasButtonWait = /\b(IO15|SW1|wait)\s*\(/i.test(savedSketch ?? '')
    const wiringOk = !issues.length
    const codeDetail = dirty ? (running ? 'ยังไม่บันทึก · กำลังรันโค้ดเดิม' : 'บันทึกโค้ดก่อนกด Run')
      : error ? error.message + (runtimeError ? ' · ปรับค่าแล้วลองรันอีกครั้งได้' : '')
      : inspection.circuitOnlyMode ? 'ทดลองวงจรได้โดยไม่ต้องเขียนโค้ด' : 'ตรวจไวยากรณ์ผ่านแล้ว'
    const checklist = [
      {
        ok: batteryOk || (usbConnected && !units.some(underPowered)),
        title: 'แบตเตอรี่',
        detail: batteryOk ? 'จ่ายไฟให้บอร์ดแล้ว' : usbConnected ? 'ใช้ไฟ USB 3.3V อยู่ · อุปกรณ์ 5V ต้องต่อแบต' : boards[openedBoard]?.id === 'nkp_one' ? 'เสียบช่องข้างสวิตช์ หรือต่อ + เข้า 5V และ − เข้า GND' : 'ต่อ + เข้าช่อง 5V และ − เข้าช่อง GND',
        actionLabel: units.some(unit => unit.type === 'battery') ? null : 'เพิ่มแบตเตอรี่',
        action: () => { addUnit('battery'); renderSignals() },
      },
      {
        ok: usbOk,
        title: 'USB Type-C (อัปโหลด)',
        detail: usbConnected ? 'เสียบสาย USB อยู่' : usbOk ? 'ไม่ได้เสียบ · บอร์ดใช้โค้ดที่อัปโหลดไว้' : 'เสียบสาย USB เพื่ออัปโหลดโค้ดใหม่',
        actionLabel: usbOk ? null : 'เสียบ USB',
        action: () => $('usb-toggle')?.click(),
      },
      {
        ok: powerOk,
        title: 'สวิตช์ Power',
        detail: powerOk ? 'เปิดไฟเลี้ยง ON แล้ว' : 'สวิตช์ Power บนบอร์ดยัง OFF อยู่',
        actionLabel: powerOk ? null : 'เปิด Power',
        action: () => { if (!powerOn) units[0]?.model.pressControl('power') },
      },
      {
        ok: wiringOk,
        title: 'สายไฟ & ขาอุปกรณ์',
        detail: wiringOk ? (boardPowered() ? 'ไม่พบปัญหาการต่อสาย' : 'รอไฟเลี้ยงเพื่อตรวจสัญญาณ')
          : issues.some(i => i.severity === 'error') ? 'แก้สายที่ลัดวงจรก่อน Run' : 'มีคำเตือน แต่ยังทดลองได้',
        actionLabel: null,
      },
      {
        ok: !dirty && !error,
        title: runtimeError && !dirty ? 'ข้อผิดพลาดขณะรัน' : 'โค้ดโปรแกรม',
        detail: codeDetail,
        actionLabel: error?.line ? 'ไปบรรทัด ' + error.line : dirty || error ? 'ไปที่โค้ด' : null,
        action: () => goToSketch(error?.line),
      },
    ]
    // Advice only: the simulator still runs commands that PBIDE does not have.
    if (!dirty && !error && !inspection.circuitOnlyMode && boards[openedBoard]?.id !== 'nkp_v2') {
      const [first] = inspection.pbide
      checklist.push({
        ok: !first,
        title: 'ใช้ใน PBIDE',
        detail: !first ? 'คัดลอกโค้ดไปวางใน PBIDE ได้เลย'
          : `บรรทัด ${first.line}: ${first.message}` + (inspection.pbide.length > 1 ? ` · และอีก ${inspection.pbide.length - 1} จุด` : ''),
        actionLabel: first ? 'ไปบรรทัด ' + first.line : null,
        action: () => goToSketch(first.line),
      })
    }

    badge.classList.remove('diag-ok', 'diag-warn', 'diag-error')
    badge.classList.add('diag-' + state.tone)
    badge.textContent = state.label
    if (!running) {
      $('run-state').textContent = error?.line ? 'หยุดแล้ว · บรรทัด ' + error.line
        : state.blocked ? 'ยังไม่พร้อม' : runtimeError ? 'ลองรันอีกครั้งได้' : 'พร้อมทดลอง'
    }
    list.replaceChildren()
    const checkWrap = document.createElement('div')
    checkWrap.className = 'diag-checklist'
    for (const item of checklist.sort((a, b) => Number(a.ok) - Number(b.ok))) {
      const row = document.createElement('div')
      row.className = `diag-check-row ${item.ok ? 'is-pass' : 'is-fail'}`
      const text = document.createElement('div')
      text.className = 'diag-check-text'
      const title = document.createElement('strong')
      title.textContent = (item.ok ? '✓ ' : '! ') + item.title
      const detail = document.createElement('span')
      detail.textContent = item.detail
      text.append(title, detail)
      row.append(text)
      if (item.actionLabel && item.action) {
        const qBtn = document.createElement('button')
        qBtn.type = 'button'
        qBtn.className = 'diag-quick-btn'
        qBtn.textContent = item.actionLabel
        qBtn.onclick = () => {
          $('diag-menu').open = false
          item.action()
        }
        row.append(qBtn)
      }
      checkWrap.append(row)
    }
    if (hasButtonWait && (!dirty || running) && !error) {
      const tip = document.createElement('div')
      tip.className = 'diag-check-row is-tip'
      tip.innerHTML = '<div class="diag-check-text"><strong>ℹ คำแนะนำปุ่ม SW1</strong><span>โค้ดรอปุ่ม SW1 — หลังกด Run ให้กดปุ่มแดง SW1 บนบอร์ด</span></div>'
      checkWrap.append(tip)
    }
    list.append(checkWrap)

    for (const issue of issues) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `diag-item ${issue.severity}`
      const { unit, wireIndex } = issue
      const wire = connections[wireIndex]
      const title = document.createElement('strong')
      title.textContent = issue.title
      const detail = document.createElement('span')
      detail.textContent = issue.detail
      const action = document.createElement('strong')
      if (unit) action.textContent = 'ไปที่อุปกรณ์ #' + unit.id + ' →'
      else if (wire) action.textContent = 'ไปที่สาย ' + wirePinLabel(wire.a) + ' ↔ ' + wirePinLabel(wire.b)
      else btn.disabled = true
      btn.append(title, detail, action)
      btn.onclick = () => {
        $('diag-menu').open = false
        home.close()
        selectMode()
        if (unit) {
          cancelPin()
          selectUnit(unit)
          fitView([unit.element])
          unit.visual.focus({ preventScroll: true })
        } else if (wire) {
          selectWireAt(wireIndex)
          fitView([wire.a.unit.element, wire.b.unit.element])
          $('move-wire-a').focus({ preventScroll: true })
        }
        $('circuit-tip').textContent = issue.detail
      }
      list.append(btn)
    }
  }

}

function updateProbePorts() {
  const labels = new Map()
  for (const socket of units[0]?.sockets ?? []) {
    if (!socket.isJst) continue
    const probe = findJstSensorOnPin(socket.name)
    if (!probe) continue
    labels.set(findControlParent(probe) ?? probe, socket.port)
  }
  for (const unit of units) {
    const port = labels.get(unit) ?? ''
    if (unit.portLabel && unit.portLabel.textContent !== port) unit.portLabel.textContent = port
  }
}

function renderSignals() {
  if (!units.length) {
    activePumpStreams = []
    labScene?.setPumpStreams([])
    stopAllContinuousSounds()
    return
  }
  updateProbePorts()
  const auto = weather.auto
  for (const unit of units) {
    if (unit.type === 'ir_object' && unit.irStatusBadge) {
      const d = unit.sim.distance ?? 15
      unit.irStatusBadge.textContent = d <= 10
        ? 'ตรวจพบวัตถุ (0 / LOW)'
        : 'ไม่พบวัตถุ (1 / HIGH)'
    }
    if (unit.type === 'light_source') unit.envLightInput.input.disabled = auto
    if (unit.type === 'climate_chamber') {
      unit.envTempInput.input.disabled = auto
      unit.envHumidInput.input.disabled = auto
    }
    if (unit.type === 'ir_object') unit.envDistanceInput.input.disabled = !!unit.sim.moving
  }
  const level = signalNetwork()
  if (units[0]?.type === 'board') {
    const activeBoardDef = boards[openedBoard]
    const motorStates = {}
    for (const ch of activeBoardDef?.motorChannels ?? ['M1', 'M2']) {
      motorStates[ch] = {
        active: Boolean(running && hasBattery() && modes[ch] === 'OUTPUT' && (outputs[ch] || outputs[ch + '-'])),
        dir: outputs[ch + '-'] ? -1 : motorDirs[ch] ?? 1,
      }
    }
    units[0].model.setSimState?.({ motorStates })
  }
  const nextPumpStreams = []
  const nextPumpVisuals = []
  let maxMotorSpeed = 0
  let maxFanSpeed = 0
  let anyPumpActive = false
  let anyPumpPouring = false
  for (const unit of units) {
    if (unit.type === 'led') {
      unit.visual.classList.toggle('lit', level(unit.pins.A) === 1 && level(unit.pins.K) === 0 &&
        (level(unit.pins.A, true) !== 1 || level(unit.pins.K, true) !== 0))
      unit.model.setSimState({lit: unit.visual.classList.contains('lit')})
      if (running && !ledSafetyWarningShown &&
          level(unit.pins.A, true) === 1 && level(unit.pins.K, true) === 0) {
        ledSafetyWarningShown = true
        log('⚠ หลอด LED ต้องต่อผ่านตัวต้านทาน 220Ω เพื่อป้องกันหลอดขาด')
      }
    } else if (unit.type === 'water_pump') {
      const powered = level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0
      const active = powered && !underPowered(unit) && unit.dockedTank?.sim.level !== 0
      const targetPot = resolvePumpTargetPot(unit)
      const fromTank = Boolean(unit.dockedTank)
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        if (powered && underPowered(unit)) {
          unit.statusEl.textContent = 'ไฟไม่พอ · ต้องต่อแบตเตอรี่'
        } else if (powered && !active) {
          unit.statusEl.textContent = 'ถังน้ำหมด · เติมน้ำเพื่อสูบต่อ'
        } else if (active && targetPot) {
          unit.statusEl.textContent = fromTank
            ? `💧 รดน้ำผ่านสายยาง → กระถาง #${targetPot.id} (${targetPot.sim.moisture}%)`
            : `💧 กำลังรดน้ำ กระถาง #${targetPot.id} (${targetPot.sim.moisture}%)`
        } else if (active) {
          unit.statusEl.textContent = '💧 กำลังสูบน้ำ (ON)'
        } else if (fromTank && targetPot) {
          const tankLabel = unit.dockedTank?.type === 'storage_tank' ? 'ถังเก็บน้ำ' : 'ถังน้ำ'
          unit.statusEl.textContent = `จุ่ม${tankLabel} #${unit.dockedTank.id} · สายยาง → กระถาง #${targetPot.id} (OFF)`
        } else if (unit.dockedPot) {
          unit.statusEl.textContent = `ติดขอบกระถาง #${unit.dockedPot.id} · หยุดทำงาน (OFF)`
        } else if (fromTank) {
          const tankLabel = unit.dockedTank?.type === 'storage_tank' ? 'ถังเก็บน้ำ' : 'ถังน้ำ'
          unit.statusEl.textContent = `จุ่ม${tankLabel} #${unit.dockedTank.id} · หยุดทำงาน (OFF)`
        } else {
          unit.statusEl.textContent = 'หยุดทำงาน (OFF)'
        }
      }
      unit.model.setSimState?.({ active, pouringToPot: Boolean(targetPot) })
      if (active) {
        anyPumpActive = true
        if (targetPot) anyPumpPouring = true
      }
      if (targetPot && (active || fromTank)) {
        nextPumpVisuals.push({ pump: unit, pot: targetPot, active: active && !weather.paused, fromTank })
      }
      if (active && (targetPot || fromTank)) nextPumpStreams.push({ pump: unit, pot: targetPot })
    } else if (unit.type === 'relay01') {
      const powered = isJstUnitPowered(unit)
      const active = isRelayEnergized(unit)
      unit.element.classList.toggle('powered', powered)
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        unit.statusEl.textContent = !powered
          ? (boardPowered() ? 'ยังไม่เสียบสาย JST 2.0 (OFF · C↔NC)' : 'ไม่มีไฟเลี้ยง (OFF · C↔NC)')
          : active
            ? '⚡ ทำงาน (ON · C↔NO)'
            : 'พร้อมใช้งาน (OFF · C↔NC)'
      }
      if (unit._wasRelayActive !== undefined && unit._wasRelayActive !== active) {
        playSfx(active ? 'relayOn' : 'relayOff')
      }
      unit._wasRelayActive = active
      unit.model.setSimState?.({ active, powered })
    } else if (unit.type === 'buzzer') {
      const active = level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0 && !underPowered(unit)
      const freq = unit.sim.freq ?? 1000
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        unit.statusEl.textContent = active ? `🔊 กำลังส่งเสียง (${freq} Hz)` : 'เงียบ (OFF)'
      }
      const now = performance.now()
      if (active && (!unit._wasBuzzerActive || now - (unit._lastBeepMs ?? 0) >= 650)) {
        unit._lastBeepMs = now
        playBeepSound(freq, 150)
      }
      unit._wasBuzzerActive = active
      unit.model.setSimState?.({ active })
    } else if (unit.type === 'ultrasonic') {
      const powered = level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0 && !underPowered(unit)
      const dist = unit.sim.distance ?? 45
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      if (unit.statusEl) {
        unit.statusEl.textContent = powered ? `📡 กำลังวัดระยะ: ${dist} cm` : `ยังไม่จ่ายไฟ 5V/GND (${dist} cm)`
      }
      unit.model.setSimState?.({ powered, distance: dist })
    } else if (unit.type === 'dc_motor') {
      const fwd = level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0
      const rev = level(unit.pins['+']) === 0 && level(unit.pins['-']) === 1
      const active = (fwd || rev) && !underPowered(unit)
      let dir = rev ? -1 : 1
      let speed = active ? 1 : 0
      if (active) {
        const board = units[0]
        const hotPin = fwd ? unit.pins['+'] : unit.pins['-']
        for (const [bName, bPin] of Object.entries(board?.pins ?? {})) {
          if (pwmOutputs[bName] !== undefined && pwmOutputs[bName] > 0 && directlyConnected(bPin, hotPin)) {
            speed = pwmOutputs[bName]
            if (motorDirs[bName] === -1) dir *= -1
            break
          }
        }
      }
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        const pct = Math.round(speed * 100)
        unit.statusEl.textContent = !active
          ? 'หยุดหมุน (OFF)'
          : dir > 0 ? `⚙️ หมุนเดินหน้า (${pct}%)` : `⚙️ หมุนถอยหลัง (${pct}%)`
      }
      if (active) maxMotorSpeed = Math.max(maxMotorSpeed, speed)
      unit.model.setSimState?.({ active, dir, speed })
    } else if (unit.type === 'mini_fan') {
      const active = level(unit.pins['+']) === 1 && level(unit.pins['-']) === 0 && !underPowered(unit)
      let speed = active ? 1 : 0
      if (active) {
        const board = units[0]
        for (const [bName, bPin] of Object.entries(board?.pins ?? {})) {
          if (pwmOutputs[bName] !== undefined && pwmOutputs[bName] > 0 && directlyConnected(bPin, unit.pins['+'])) {
            speed = pwmOutputs[bName]
            break
          }
        }
      }
      unit.element.classList.toggle('pump-active', active)
      unit.controlCard?.classList.toggle('pump-active', active)
      if (unit.statusEl) {
        unit.statusEl.textContent = active ? `🌀 กำลังหมุน (${Math.round(speed * 100)}%)` : 'หยุดหมุน (OFF)'
      }
      unit.houseSpeed = active ? speed : 0
      if (active) maxFanSpeed = Math.max(maxFanSpeed, speed)
      unit.model.setSimState?.({ active, speed })
    } else if (unit.type === 'light_source') {
      unit.model.setSimState?.({ light: unit.sim.light ?? 55 })
    } else if (unit.type === 'climate_chamber') {
      unit.model.setSimState?.({ temp: unit.sim.temp ?? 26, humid: unit.sim.humid ?? 60 })
    } else if (unit.type === 'ir_object') {
      unit.model.setSimState?.({ distance: unit.sim.distance ?? 15 })
    } else if (unit.type === 'ldr01') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ light: unit.sim.light, powered })
    } else if (unit.type === 'soil01') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ moisture: soilReading(unit), powered })
    } else if (unit.type === 'dht11') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ temp: unit.sim.temp, humid: unit.sim.humid, powered })
    } else if (unit.type === 'sensor') {
      const powered = level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ temp: unit.sim.temp, humid: unit.sim.humid, powered })
    } else if (unit.type === 'ds18b20') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ waterTemp: waterReading(unit), powered })
    } else if (unit.type === 'ir_sensor') {
      const powered = level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      findControlParent(unit)?.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({
        distance: unit.sim.distance,
        irLevel: unit.sim.irLevel,
        threshold: unit.sim.threshold,
        powered,
      })
    } else if (unit.type === 'line_sensor') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({ linePos: unit.sim.linePos ?? 50, powered })
    } else if (unit.type === 'color_sensor') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({
        r: unit.sim.r ?? 220,
        g: unit.sim.g ?? 60,
        b: unit.sim.b ?? 60,
        powered,
      })
    } else if (unit.type === 'imu_sensor') {
      const powered = isJstUnitPowered(unit)
      unit.element.classList.toggle('powered', powered)
      unit.controlCard?.classList.toggle('powered', powered)
      unit.model.setSimState?.({
        pitch: unit.sim.pitch ?? 0,
        roll: unit.sim.roll ?? 0,
        yaw: unit.sim.yaw ?? 0,
        powered,
      })
    }
  }
  fanSpeed = maxFanSpeed
  updateSceneModels(maxMotorSpeed, fanSpeed, anyPumpActive)
  home.sync()
  activePumpStreams = nextPumpStreams
  labScene?.setPumpStreams(nextPumpVisuals)
  syncActuatorSounds({
    motorSpeed: maxMotorSpeed,
    fanSpeed: maxFanSpeed,
    pumpActive: anyPumpActive,
    pumpPouring: anyPumpPouring,
  })
  refreshPairedSensorReadouts()
  diagnoseCircuit(level)
  drawWires()
  missionsPanel.refresh()
}

// Arduino runtime bridge. Keep live circuit and UI state outside the interpreter.
let oledExplicitlyUsed = false
let pwmOutputs = {}
let motorDirs = {}

function reportSketchError(error) {
  if (!inspection.error) runtimeError = error
  if (running) stop()
  playSfx('error')
  setOutputTab('console')
  const location = Number.isInteger(error.line) ? 'บรรทัด ' + error.line : ''
  const detail = location && !error.message.includes(location) ? location + ': ' + error.message : error.message
  $('console').textContent = detail
  updateSketchStatus()
  // An older sketch may fail while the user is typing a different draft.
  if (!sketchDirty()) markSketchError(error.line)
}

function log(message, { mirrorOled = true, plot = true, toConsole = true } = {}) {
  const str = String(message)
  const output = $('console')
  if (output && toConsole) {
    output.textContent = [...output.textContent.split('\n').slice(-24), str].join('\n')
    output.scrollTop = output.scrollHeight
  }
  if (plot && toConsole) pushPlotterSample(str)
  if (mirrorOled && !oledExplicitlyUsed) {
    oledBuffer = [...oledLines().slice(-2), str]
    units[0]?.model.setOledLines?.(oledBuffer)
    updateOledPopup()
  }
}

// Text rows on the screen; a drawn frame has none.
function oledLines() {
  return isOledFrame(oledBuffer) ? [] : oledBuffer
}

function oledPrintLine(message) {
  oledExplicitlyUsed = true
  oledBuffer = [...oledLines().slice(-2), String(message)]
  units[0]?.model.setOledLines?.(oledBuffer)
  updateOledPopup()
}

function stop() {
  const wasRunning = running
  clearInterval(environmentTimer)
  environmentTimer = null
  clearTimeout(timer)
  timer = null
  running = false
  updateSketchStatus()
  stopAllContinuousSounds()
  if (wasRunning) playSfx('stop')
  modes = {}
  outputs = {}
  pwmOutputs = {}
  motorDirs = {}
  oledExplicitlyUsed = false
  $('run-state').classList.remove('running')
  $('run').classList.remove('is-running')
  $('run').textContent = '▷  Run'
  units[0]?.model.setSimState?.({ running: false })
  units[0]?.model.setOledLines?.(['BOARD: READY', 'STOPPED'])
  updateOledPopup()
  renderSignals()
}

function sketchDirty() {
  return savedSketch !== $('code').value
}

function updateSketchStatus() {
  const dirty = sketchDirty()
  const error = !dirty && (inspection.error ?? runtimeError)
  const message = error?.message
  const status = $('sketch-status')
  status.dataset.state = message ? 'error' : dirty ? 'pending' : 'saved'
  status.textContent = message || (dirty
    ? (running ? 'ยังไม่บันทึก · กำลังใช้โค้ดเดิม' : 'ยังไม่บันทึก · บันทึกก่อน Run')
    : (running ? (needsUpload() ? 'บันทึกแล้ว · ยังไม่อัปโหลด บอร์ดใช้โค้ดเดิม' : 'กำลังใช้โค้ดล่าสุด') : 'บันทึกแล้ว') +
      (inspection.pbide.length ? ` · ต้องแก้ ${inspection.pbide.length} จุดก่อนใช้ใน PBIDE` : ''))
  $('save-sketch').disabled = !dirty
  refreshChecks()
}

function restoredSketchMessage() {
  if (sketchDirty()) return 'คืนโค้ดที่ยังไม่บันทึกแล้ว · บันทึกก่อน Run'
  return inspection.error?.message ?? 'คืนค่าวงจรและโค้ดแล้ว'
}

function restoreSketch(pending) {
  savedSketch = pending ? null : $('code').value
  inspection = inspectSketch(savedSketch ?? '', boards[openedBoard])
  runtimeError = null
  previousChecks = null
  markSketchError(inspection.error?.line)
  updateSketchStatus()
}

function saveSketch() {
  if (!sketchDirty() || openedBoard < 0) return
  // Without USB the board cannot be flashed, so it carries on with its old program.
  const restart = running && (usbConnected || inspectSketch($('code').value, boards[openedBoard]).circuitOnlyMode)
  // Retire the old timer and outputs before evaluating the new revision.
  if (restart) stop()
  restoreSketch(false)
  saveState()
  if (inspection.error) return reportSketchError(inspection.error)
  if (restart) start()
  else {
    $('console').textContent = running ? 'บันทึกโค้ดแล้ว · เสียบ USB แล้ว Stop/Run เพื่ออัปโหลด' : 'บันทึกโค้ดแล้ว'
    renderSignals()
  }
}

function start(reset = false) {
  renderSignals()
  // Without USB, a reset boots what the board already holds, whatever the editor says.
  const fromFlash = reset && !usbConnected && uploadedSketch !== null && (needsUpload() || sketchDirty())
  if (readiness(fromFlash ? { dirty: false, needsUpload: false, compileError: null } : {}).blocked) {
    $('diag-menu').open = true
    if (!sketchDirty() && inspection.error) return reportSketchError(inspection.error)
    playSfx('error')
    setOutputTab('console')
    $('console').textContent = shortedWireIndices.size ? '⚡ แก้สายสีแดงที่ลัดวงจรก่อนกด Run'
      : !hasSupply(batteryFeed(units, connections).state, usbConnected) ? 'บอร์ดไม่มีไฟ · เสียบ USB หรือต่อแบตเตอรี่ (+ เข้า 5V, − เข้า GND)'
      : !powerOn ? 'เปิดสวิตช์ Power ก่อนกด Run'
      : sketchDirty() ? 'กรุณาบันทึกโค้ดก่อน Run' : 'เสียบสาย USB Type-C เพื่ออัปโหลดโค้ดลงบอร์ด'
    return
  }
  $('diag-menu').open = false
  runtimeError = null
  markSketchError()
  latchedShort = null
  if (usbConnected) {
    uploadedSketch = savedSketch
    scheduleSave()
  }
  const board = boards[openedBoard]
  const {program, circuitOnlyMode} = fromFlash ? inspectSketch(uploadedSketch, board) : inspection
  modes = {}
  outputs = {}
  pwmOutputs = {}
  motorDirs = {}
  ledSafetyWarningShown = false
  oledBuffer = []
  oledExplicitlyUsed = false
  let ioWaitConsoleShown = false
  serialRxBuffer = ''
  let serialLineBuf = ''
  clearPlotter()
  running = true
  updateSketchStatus()
  playSfx('run')
  startEnvironment()
  $('run-state').classList.add('running')
  $('run-state').textContent = 'กำลังรัน'
  $('run').classList.add('is-running')
  $('run').textContent = '■  Stop'
  $('console').textContent = circuitOnlyMode
    ? 'พร้อมทดลองวงจร (ไม่มีโค้ด) — ปรับค่าเซนเซอร์และดูสถานะไฟ/อุปกรณ์ได้ทันที'
    : usbConnected ? 'อัปโหลดผ่าน USB-C และเริ่มจำลอง ' + board.title
    : 'เริ่มจำลองด้วยโค้ดที่อัปโหลดไว้บน ' + board.title + ' · เสียบ USB เพื่อดู Serial Monitor'
  units[0]?.model.setSimState?.({ running: true })
  units[0]?.model.setOledLines?.(circuitOnlyMode ? ['NO CODE:', 'CIRCUIT MONITOR'] : ['RUNNING...'])
  updateOledPopup()
  if (circuitOnlyMode) {
    renderSignals()
    function idleTick() {
      if (!running) return
      timer = setTimeout(idleTick, 250)
    }
    idleTick()
    return
  }

  const servoAttachments = new Map()
  const servoWarnings = new Set()
  const sensorWarnings = new Set()
  const SERVO_CHANNEL_PINS = board.servoPins ?? ['GPIO23', 'GPIO19', 'GPIO18', 'GPIO5']
  const MOTOR_CHANNELS = board.motorChannels ?? ['M1', 'M2']

  function warnServoOnce(name, message) {
    if (servoWarnings.has(name)) return
    servoWarnings.add(name)
    log(message, { mirrorOled: false, plot: false })
  }

  function warnSensorOnce(name, message) {
    if (sensorWarnings.has(name)) return
    sensorWarnings.add(name)
    log(message, { mirrorOled: false, plot: false })
  }

  function driveServoOnPin(pinName, angle, warnKey) {
    const boardPin = units[0]?.pins[pinName]
    const servo = units.find(unit => unit.type === 'servo' && (
      connections.some(c => c.kind === 'servo' &&
        ((c.a === boardPin && c.b.unit === unit) || (c.b === boardPin && c.a.unit === unit))) ||
      directlyConnected(boardPin, unit.pins.SIG)
    ))
    if (servo && underPowered(servo)) {
      warnServoOnce(warnKey, 'Servo ต้องใช้ไฟ 5V · ต่อแบตเตอรี่ก่อน')
    } else if (servo) {
      setServoAngle(servo, Math.round(Math.max(0, Math.min(180, Number(angle) || 0))))
    } else {
      warnServoOnce(warnKey, `เสียบสาย Servo จาก ${pinName} (SERVO 1–4) เข้ากับ Servo Motor ก่อน`)
    }
  }

  function serialRead(method, args) {
    if (method === 'available') return serialRxBuffer.length
    if (method === 'read') {
      if (!serialRxBuffer.length) return -1
      const code = serialRxBuffer.charCodeAt(0)
      serialRxBuffer = serialRxBuffer.slice(1)
      return code
    }
    if (method === 'readString' || method === 'readStringUntil') {
      if (!serialRxBuffer.length) return ''
      const delim = method === 'readStringUntil' && args.length ? String(args[0]) : '\n'
      const idx = serialRxBuffer.indexOf(delim)
      if (idx >= 0) {
        const out = serialRxBuffer.slice(0, idx)
        serialRxBuffer = serialRxBuffer.slice(idx + delim.length)
        return out
      }
      const out = serialRxBuffer
      serialRxBuffer = ''
      return out
    }
    if (method === 'parseInt' || method === 'parseFloat') {
      const m = serialRxBuffer.match(/-?\d+(?:\.\d+)?/)
      if (!m) {
        serialRxBuffer = ''
        return 0
      }
      serialRxBuffer = serialRxBuffer.slice(m.index + m[0].length)
      return method === 'parseInt' ? parseInt(m[0], 10) : parseFloat(m[0])
    }
    return 0
  }

  function ultrasonicRead(trigPinName, echoPinName) {
    const trigPin = units[0]?.pins[trigPinName]
    const echoPin = units[0]?.pins[echoPinName]
    const signalLevel = signalNetwork()
    const sensor = units.find(unit => unit.type === 'ultrasonic' && (
      trigPinName !== echoPinName
        ? (directlyConnected(trigPin, unit.pins.TRIG) && directlyConnected(echoPin, unit.pins.ECHO))
        : (directlyConnected(echoPin, unit.pins.ECHO) || directlyConnected(trigPin, unit.pins.TRIG))
    ))
    if (sensor && underPowered(sensor)) {
      warnSensorOnce('ultrasonic:' + trigPinName, 'HC-SR04 ต้องใช้ไฟ 5V · ต่อแบตเตอรี่ก่อน')
      return 0
    }
    if (sensor && signalLevel(sensor.pins.VCC) === 1 && signalLevel(sensor.pins.GND) === 0) {
      return Math.round(sensor.sim.distance ?? 45)
    }
    if (sensor) {
      warnSensorOnce('ultrasonic:' + trigPinName, 'จ่ายไฟ VCC (5V) และ GND ให้ HC-SR04 ก่อนอ่านระยะ')
    } else {
      warnSensorOnce('ultrasonic:' + trigPinName, `ต่อขา TRIG (${trigPinName}) และ ECHO (${echoPinName}) ของ HC-SR04 ก่อนอ่านระยะ`)
    }
    return 0
  }

  function read(fn, pin) {
    if (fn === 'SW1' || fn === 'sw1' || fn === 'buttonRead') return sw1Pressed ? 1 : 0
    // I2C Smart Farm sensors share the existing environmental rigs.  This
    // keeps generated blocks runnable until a dedicated I2C wiring model is
    // added: BH1750 follows the powered LDR, SHT31 follows a powered DHT.
    if (fn === 'bh1750Begin' || fn === 'sht31Begin') return 1
    if (fn === 'bh1750ReadLux') {
      const sensor = units.find(unit => unit.type === 'ldr01' && isJstUnitPowered(unit))
      if (!sensor) {
        warnSensorOnce('bh1750ReadLux', 'ต่อและจ่ายไฟ LDR01 เพื่อจำลองค่าแสงของ BH1750')
        return 0
      }
      return Math.round(((sensor.sim.light ?? 50) / 100) * 1000)
    }
    if (fn === 'sht31ReadTemp' || fn === 'sht31ReadHumid') {
      const sensor = units.find(unit => (unit.type === 'dht11' || unit.type === 'sensor') &&
        (unit.type === 'dht11' ? isJstUnitPowered(unit) : (() => { const level = signalNetwork(); return level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0 })()))
      if (!sensor) {
        warnSensorOnce(fn, 'ต่อและจ่ายไฟ DHT11/DHT22 เพื่อจำลองค่า SHT31')
        return 0
      }
      return fn === 'sht31ReadTemp' ? sensor.sim.temp : sensor.sim.humid
    }
    if (fn === 'knobRead' || (fn === 'analogRead' && pin === 'GPIO36')) return knobValue
    if (fn === 'analogRead') {
      const analogSensor = findJstSensorOnPin(pin)
      const boardPin = units[0]?.pins[pin]
      const level = signalNetwork()
      let irSensorPowered = false
      if (boardPin) {
        const seen = new Set([boardPin])
        const queue = [boardPin]
        for (const cur of queue) {
          for (const c of connections) {
            if (c.kind !== 'wire') continue
            const nxt = cur === c.a ? c.b : cur === c.b ? c.a : null
            if (nxt && !seen.has(nxt)) { seen.add(nxt); queue.push(nxt) }
          }
        }
        irSensorPowered = queue.some(p => p.unit.type === 'ir_sensor' &&
          p.name === 'AO' && level(p.unit.pins.VCC) === 1 && level(p.unit.pins.GND) === 0)
      }
      const analogPowered = analogSensor && isJstUnitPowered(analogSensor) &&
        ['ldr01', 'soil01', 'line_sensor', 'color_sensor', 'imu_sensor'].includes(analogSensor.type)
      if (!analogPowered && !irSensorPowered) {
        warnSensorOnce('analogRead:' + pin,
          `ต่อเซนเซอร์อนาล็อกหรือจ่ายไฟให้เซนเซอร์ก่อนอ่าน analogRead(${pin})`)
      }
      return readAnalogValue(pin)
    }
    if (fn === 'readLine') {
      const lineUnit = units.find(u => u.type === 'line_sensor' && isJstUnitPowered(u))
      if (!lineUnit) {
        warnSensorOnce('readLine', 'ต่อแถบเซนเซอร์จับเส้น 5-CH เข้าพอร์ต JST ก่อนเรียก readline()')
        return 200
      }
      return Math.round(((lineUnit.sim.linePos ?? 50) / 100) * 400)
    }
    if (fn === 'readColor') {
      const colorUnit = units.find(u => u.type === 'color_sensor' && isJstUnitPowered(u))
      if (!colorUnit) {
        warnSensorOnce('readColor', 'ต่อเซนเซอร์สี RGB (TCS34725) เข้าพอร์ต JST ก่อนเรียก Read_Color_TCS()')
        return 0
      }
      const r = colorUnit.sim.r ?? 220
      const g = colorUnit.sim.g ?? 60
      const b = colorUnit.sim.b ?? 60
      const avg = Math.max(1, (r + g + b) / 3)
      const ch = Number(pin)
      if (ch === 0) return Math.round((r / avg) * 100)
      if (ch === 1) return Math.round((g / avg) * 100)
      if (ch === 2) return Math.round((b / avg) * 100)
      return 0
    }
    if (fn === 'readAngle') {
      const imuUnit = units.find(u => u.type === 'imu_sensor' && isJstUnitPowered(u))
      if (!imuUnit) {
        warnSensorOnce('readAngle', 'ต่อเซนเซอร์ไจโร IMU (MPU6050) เข้าพอร์ต JST ก่อนเรียก Read_angle()')
        return 1000
      }
      const axis = Number(pin)
      if (axis === 0) return 1000 + Math.round(imuUnit.sim.pitch ?? 0)
      if (axis === 1) return 1000 + Math.round(imuUnit.sim.roll ?? 0)
      if (axis === 2) return 1000 + Math.round(imuUnit.sim.yaw ?? 0)
      return 1000
    }
    if (fn === 'digitalRead') {
      if (pin === (board.buttonPin ?? 'GPIO15')) return sw1Pressed ? 0 : 1
      if (pin === 'GPIO0') return bootPressed ? 0 : 1
      return signalNetwork()(units[0].pins[pin]) ?? 0
    }
    if (fn === 'dhtReadTemp' || fn === 'dhtReadHumid') {
      const s = findJstSensorOnPin(pin)
      if (s?.type === 'dht11' && isJstUnitPowered(s)) {
        return fn === 'dhtReadTemp' ? s.sim.temp : s.sim.humid
      }
      const boardPin = units[0]?.pins[pin]
      const signalLevel = signalNetwork()
      const sensor = units.find(unit => unit.type === 'sensor' && directlyConnected(boardPin, unit.pins.DATA))
      if (sensor && signalLevel(sensor.pins.VCC) === 1 && signalLevel(sensor.pins.GND) === 0) {
        return fn === 'dhtReadTemp' ? sensor.sim.temp : sensor.sim.humid
      }
      if (sensor) {
        warnSensorOnce(fn + ':' + pin,
          `จ่ายไฟ VCC และต่อ GND ให้เซนเซอร์ DHT ก่อนอ่านค่าที่พิน ${pin}`)
      } else if (s) {
        warnSensorOnce(fn + ':' + pin,
          `จ่ายไฟให้เซนเซอร์ DHT ก่อนอ่านค่าที่พิน ${pin}`)
      } else {
        warnSensorOnce(fn + ':' + pin,
          `ต่อเซนเซอร์ DHT11/DHT22 ที่พิน ${pin} ก่อนอ่านค่า`)
      }
      return 0
    }
    if (fn === 'ds18b20Read') {
      const s = findJstSensorOnPin(pin)
      if (s?.type === 'ds18b20' && isJstUnitPowered(s)) {
        if (s.boundTank?.sim.level === 0) {
          warnSensorOnce('empty:' + pin, 'ถังน้ำว่าง ไม่มีน้ำให้วัดอุณหภูมิ')
          return -127
        }
        return waterReading(s)
      }
      if (s?.type === 'ds18b20') {
        warnSensorOnce('ds18b20Read:' + pin,
          `จ่ายไฟให้เซนเซอร์ DS18B20 ก่อนอ่านค่าที่พิน ${pin}`)
      } else {
        warnSensorOnce('ds18b20Read:' + pin,
          `ต่อเซนเซอร์ DS18B20 ที่พิน ${pin} ก่อนอ่านค่า`)
      }
      return 0
    }
    throw new Error('ไม่รู้จักคำสั่งอ่านค่า ' + fn)
  }

  function servoWrite(name, angle) {
    const pinName = servoAttachments.get(name)
    if (!pinName) {
      warnServoOnce(name, `เรียก ${name}.attach(pin) ก่อน write()`)
      return
    }
    driveServoOnPin(pinName, angle, name)
  }

  function oledClear() {
    oledExplicitlyUsed = true
    oledBuffer = []
    units[0]?.model.setOledLines?.([])
    updateOledPopup()
  }

  // display.display(): a frame of draw operations, see oled-frame.js.
  function oledDraw(frame) {
    oledExplicitlyUsed = true
    const missing = frame.find(op => op.op === 'text' && oledText(op.text) !== op.text)
    if (missing) warnSensorOnce('oledFont', `จอ OLED ของบอร์ดไม่มีฟอนต์ไทย ข้อความ "${missing.text}" จะแสดงไม่ครบ ให้ใช้ภาษาอังกฤษ`)
    oledBuffer = frame
    units[0]?.model.setOledLines?.(oledBuffer)
    updateOledPopup()
  }

  function driveMotor(channel, speed) {
    for (const { pin, duty, dir } of motorOutputs(board, channel, speed)) {
      modes[pin] = 'OUTPUT'
      outputs[pin] = duty > 0 ? 1 : 0
      pwmOutputs[pin] = duty
      motorDirs[pin] = dir
    }
  }

  const hardware = {
    read, ultrasonicRead, serialRead, servoWrite, oledClear, oledDraw,
    isRunning: () => running,
    render: renderSignals,
    mode(pin, value) { modes[pin] = value },
    write(pin, value) {
      if (MOTOR_CHANNELS.includes(pin)) return driveMotor(pin, value ? 100 : 0)
      outputs[pin] = value
      pwmOutputs[pin] = value ? 1 : 0
      motorDirs[pin] = 1
    },
    pwmWrite(pin, duty) {
      if (MOTOR_CHANNELS.includes(pin)) return driveMotor(pin, duty / 2.55)
      modes[pin] = 'OUTPUT'
      outputs[pin] = duty > 0 ? 1 : 0
      pwmOutputs[pin] = duty / 255
      motorDirs[pin] = 1
    },
    servoAttach(name, pin) { servoAttachments.set(name, pin) },
    nkpServo(ch, angle) {
      const targetPin = SERVO_CHANNEL_PINS[ch - 1]
      if (targetPin) driveServoOnPin(targetPin, angle, 'servo:' + ch)
    },
    nkpMotor(ch, spd) {
      const pin = MOTOR_CHANNELS[ch - 1]
      if (pin) driveMotor(pin, spd)
    },
    nkpMotorStop(ch) {
      const targets = ch >= 1 && ch <= MOTOR_CHANNELS.length ? [MOTOR_CHANNELS[ch - 1]] : MOTOR_CHANNELS
      for (const pin of targets) driveMotor(pin, 0)
    },
    beep(freq, dur) { playBeepSound(freq, dur) },
    printRaw(chunk) { serialLineBuf += chunk },
    print(chunk) {
      // Serial travels over USB; the on-board OLED mirror keeps working on battery.
      log(serialLineBuf + chunk, { toConsole: usbConnected })
      serialLineBuf = ''
    },
    oledPrint: oledPrintLine,
    nkpInit() {
      oledExplicitlyUsed = true
      oledBuffer = [`${board.title} READY`, 'Serial 115200']
      units[0]?.model.setOledLines?.(oledBuffer)
      updateOledPopup()
    },
    ioWait() {
      if (!sw1Pressed) {
        if (!ioWaitConsoleShown) {
          ioWaitConsoleShown = true
          oledPrintLine(board.id === 'nkp_v2' ? 'press SW OK' : 'press sw1 to start')
          log(`กำลังรอการกดปุ่ม ${board.buttonLabel ?? 'SW1 (IO15)'}`, { mirrorOled: false, plot: false })
        }
        return false
      }
      oledClear()
      ioWaitConsoleShown = false
      return true
    },
  }

  let interpreter
  function advance() {
    if (!running) return
    try {
      interpreter ??= createInterpreter(program, hardware, board)
      const delay = interpreter.advance()
      if (!running) return // Circuit diagnostics may have stopped the sketch.
      if (delay === null) {
        stop()
        log('จำลอง setup() เสร็จแล้ว', { plot: false })
        return
      }
      timer = setTimeout(advance, delay)
    } catch (error) {
      reportSketchError(error)
    }
  }
  renderSignals()
  advance()
}

$('run').onclick = () => {
  if (running) {
    stop()
    log('หยุดการจำลองแล้ว')
    return
  }
  start()
}

// ---------- Basic CSS 3D fallback for simple parts (LED, resistor, switch, IC) ----------

function face(parent, width, height, transform, paint) {
  const element = document.createElement('div')
  element.className = 'model-face'
  Object.assign(element.style, { width: width + 'px', height: height + 'px', transform, background: paint })
  parent.append(element)
  return element
}

function cuboid(parent, { w, h, d, x = 0, y = 0, z = 0, paint, edge = paint, back = paint, rear }) {
  const center = `translate3d(${x}px,${y}px,${z}px)`
  const create = (width, height, rotation, depth, color) =>
    face(parent, width, height, center + ` ${rotation} translateZ(${depth}px) translate(-50%,-50%)`, color)
  const front = create(w, h, 'rotateY(0deg)', d / 2, paint)
  const underside = create(w, h, 'rotateY(180deg)', d / 2, back)
  create(d, h, 'rotateY(90deg)', w / 2, edge)
  create(d, h, 'rotateY(-90deg)', w / 2, edge)
  create(w, d, 'rotateX(90deg)', h / 2, edge)
  create(w, d, 'rotateX(-90deg)', h / 2, edge)
  if (rear) underside.append(rear)
  return front
}

const metalPaint = 'linear-gradient(145deg,#dce7eb,#718491 55%,#b0bec5 70%,#667882)'
const chipPaint = 'linear-gradient(145deg,#455057,#171d24 47%,#303a43)'

function makePartModel(model, type) {
  const add = config => cuboid(model, config)
  if (type === 'light_source') {
    add({w:60,h:8,d:60,x:0,y:24,z:0,paint:'#2c5a63',edge:'#87b9bd'}).textContent='LIGHT'
    add({w:34,h:34,d:34,x:0,y:-10,z:12,paint:'radial-gradient(circle,#fff4ac,#ffd166 58%,#c58a38)',edge:'#fff1b2'})
    add({w:22,h:18,d:12,x:0,y:52,z:5,paint:'#4d7477',edge:'#94b3b2'}).textContent='LDR'
    return
  }
  if (type === 'climate_chamber') {
    add({w:76,h:76,d:34,x:0,y:0,z:4,paint:'linear-gradient(135deg,#b8e2e4,#3f7d88)',edge:'#9bd1d3'})
    add({w:18,h:44,d:8,x:-20,y:0,z:23,paint:'#edf4ed',edge:'#7fa0a2'}).textContent='°C'
    add({w:18,h:18,d:8,x:18,y:-15,z:23,paint:'#57b7df',edge:'#b7e6f5'}).textContent='RH'
    add({w:38,h:18,d:8,x:18,y:20,z:23,paint:'#173a43',edge:'#73aeb1'}).textContent='DHT'
    return
  }
  if (type === 'ir_object') {
    add({w:58,h:58,d:58,x:18,y:8,z:4,paint:'linear-gradient(145deg,#d8a45e,#9b6631)',edge:'#efc77f'}).textContent='OBJECT'
    add({w:70,h:22,d:22,x:-40,y:-5,z:5,paint:'#17636a',edge:'#73aeb1'}).textContent='IR'
    return
  }
  if (type === 'led') {
    for (const x of [-9, 9]) add({ w: 4, h: x < 0 ? 44 : 34, d: 4, x, y: 30, paint: metalPaint })
    for (let step = 0; step < 12; step++) {
      const angle = step * 30
      for (let band = 0; band < 4; band++) {
        const radius = [17, 16, 13, 8][band]
        const side = face(model, 2 * radius * Math.tan(Math.PI / 12) + 0.7, 7,
          `translateY(${7 - band * 6}px) rotateY(${angle}deg) translateZ(${radius}px) translate(-50%,-50%)`,
          `hsl(342 74% ${39 + Math.round(14 * Math.cos(step * Math.PI / 6)) + band * 3}%)`)
        side.classList.add('led-lens')
      }
    }
    const cap = add({ w: 14, h: 14, d: 2, y: -14, paint: '#ef759a' })
    cap.classList.add('led-lens')
    return
  }
  if (type === 'resistor') {
    add({ w: 124, h: 4, d: 4, paint: metalPaint })
    for (let step = 0; step < 12; step++) {
      face(model, 57, 6, `rotateX(${step * 30}deg) translateZ(10px) translate(-50%,-50%)`,
        'linear-gradient(90deg,#a48464,#ead2a2 14%,#7f343a 17% 24%,#e1c99b 27% 38%,#302832 40% 47%,#d9b78b 49% 63%,#8f543d 65% 72%,#e0c091 74% 83%,#baa050 86% 91%,#ac8868 93%)')
    }
    return
  }
  if (type === 'ic') {
    for (const y of [-25, 25]) for (let i = 0; i < 7; i++) add({ w: 4, h: 17, d: 4, x: (i - 3) * 12, y, paint: metalPaint })
    add({ w: 91, h: 41, d: 15, z: 5, paint: chipPaint, edge: '#11161b' }).textContent = '74HC00'
  } else if (type === 'switch') {
    for (const x of [-13, 13]) add({ w: 5, h: 24, d: 5, x, y: 27, paint: metalPaint })
    add({ w: 47, h: 33, d: 21, paint: chipPaint, edge: '#161a21' })
    add({ w: 15, h: 14, d: 14, z: 17, paint: '#626e76', edge: '#303c45' }).classList.add('switch-model-slider')
  } else if (type === 'servo') {
    add({ w: 66, h: 35, d: 31, z: 3, paint: 'linear-gradient(145deg,#3491df,#12518c)', edge: '#173d66' }).textContent = 'SERVO'
    add({ w: 16, h: 9, d: 8, y: -21, z: 17, paint: '#e7edf2', edge: '#9ba7b1' })
    const rotor = document.createElement('div')
    rotor.className = 'servo-rotor'
    const horn = document.createElement('div')
    horn.className = 'servo-horn'
    const hub = document.createElement('div')
    hub.className = 'servo-hub'
    rotor.append(horn, hub)
    model.append(rotor)
  } else if (type === 'sensor') {
    for (const x of [-15, -5, 5, 15]) add({ w: 3, h: 27, d: 4, x, y: 35, paint: metalPaint })
    add({
      w: 57,
      h: 57,
      d: 21,
      paint: 'repeating-linear-gradient(90deg,#dae2e6 0 4px,#8e9ca5 4px 6px)',
      edge: '#a5b0b9',
    }).textContent = 'DHT22'
  }
}

function createStandaloneThreeModel(type, element) {
  const canvas = document.createElement('canvas')
  canvas.width = 360
  canvas.height = 240
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not create a 2D context for the 3D model preview')
  element.classList.add('webgl-model')
  element.append(canvas)

  let pitch = 20
  let yaw = -8
  let roll = 0
  let zoom = 1
  let version = 0
  let disposed = false
  let ready = Promise.resolve()

  function render() {
    const renderVersion = ++version
    ready = renderLabModelPreview(type, {
      width: canvas.width,
      height: canvas.height,
      pitch,
      yaw,
      roll,
      zoom,
    }).then(dataUrl => new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => {
        if (!disposed && renderVersion === version) {
          context.clearRect(0, 0, canvas.width, canvas.height)
          context.drawImage(image, 0, 0, canvas.width, canvas.height)
        }
        resolve()
      }
      image.onerror = () => reject(new Error(`Could not load the ${type} model preview image`))
      image.src = dataUrl
    })).catch(error => {
      console.error(`Could not render the ${type} Three.js model`, error)
      throw error
    })
    ready.catch(() => {})
    return ready
  }

  render()
  return {
    get ready() { return ready },
    setRotation(nextPitch, nextYaw, nextRoll = 0) {
      if (pitch === nextPitch && yaw === nextYaw && roll === nextRoll) return
      pitch = nextPitch
      yaw = nextYaw
      roll = nextRoll
      render()
    },
    zoomBy(deltaY) {
      zoom = Math.max(0.45, Math.min(2.6, zoom * Math.exp(-deltaY * 0.0015)))
      render()
    },
    dispose() {
      disposed = true
      version++
    },
  }
}

function createModel(item, unit) {
  const element = document.createElement('div')
  const model = document.createElement('div')
  element.className = 'model-control'
  model.className = 'model-object'
  element.tabIndex = 0
  const isBoard = typeof item === 'object'
  const isPart3d = !isBoard && isPrinceBotPart(item)
  const sceneModel = unit
    ? labScene.createUnit(unit, element, model)
    : isBoard
      ? createNkp3d(element, model, item.id)
      : isPart3d
        ? createPart3d(element, model, item)
        : createStandaloneThreeModel(item, element)
  const labelText = isBoard ? item.title : (components[item]?.label ?? getPartMeta(item)?.label ?? item)
  element.setAttribute('role', 'group')
  element.setAttribute('aria-label', labelText + (unit ? ' ใช้โหมดมือเพื่อลากย้าย' : ' หมุนโมเดลด้วยการลากหรือปุ่มลูกศร'))
  if (!sceneModel) {
    element.append(model)
    makePartModel(model, item)
  }

  let pitch = 20
  let yaw = -8
  let roll = 0
  let targetPitch = pitch
  let targetYaw = yaw
  let targetRoll = roll
  let drag = null
  let rotationFrame = 0
  let settleFrames = 0

  function render() {
    if (sceneModel) sceneModel.setRotation(pitch, yaw, roll)
    else model.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg) rotateZ(${roll}deg)`
    if (element.closest('.unit')) drawWires()
  }

  function animateRotation() {
    if (rotationFrame) return
    rotationFrame = requestAnimationFrame(() => {
      rotationFrame = 0
      const pitchDelta = targetPitch - pitch
      const yawDelta = targetYaw - yaw
      const rollDelta = targetRoll - roll
      pitch += pitchDelta * 0.32
      yaw += yawDelta * 0.32
      roll += rollDelta * 0.32
      if (Math.abs(pitchDelta) < 0.1) pitch = targetPitch
      if (Math.abs(yawDelta) < 0.1) yaw = targetYaw
      if (Math.abs(rollDelta) < 0.1) roll = targetRoll
      if (pitch !== targetPitch || yaw !== targetYaw || roll !== targetRoll) settleFrames = 8
      else if (settleFrames > 0) settleFrames--
      render()
      if (pitch !== targetPitch || yaw !== targetYaw || roll !== targetRoll || settleFrames > 0) animateRotation()
    })
  }

  const setView = (nextPitch, nextYaw, nextRoll = targetRoll) => {
    targetPitch = nextPitch
    targetYaw = nextYaw
    targetRoll = nextRoll
    animateRotation()
  }

  const setRoll = nextRoll => {
    targetRoll = nextRoll
    animateRotation()
  }

  // Buttons and shortcuts are deliberate, so only drag rotation is limited to hand mode.
  const rotateBy = deltaRoll => {
    targetRoll += deltaRoll
    animateRotation()
  }

  const rotate3dBy = (deltaPitch, deltaYaw) => {
    if (!handActive()) return
    targetPitch += deltaPitch
    targetYaw += deltaYaw
    animateRotation()
  }

  const flipSide = () => {
    targetYaw += 180
    animateRotation()
  }

  const setAngles = ({ pitch: p = 20, yaw: y = -8, roll: r = 0 }, animate = false) => {
    targetPitch = p
    targetYaw = y
    targetRoll = r
    if (animate) {
      animateRotation()
    } else {
      pitch = p
      yaw = y
      roll = r
      sceneModel?.setRotation(pitch, yaw, roll)
      render()
    }
  }

  const getAngles = () => ({ pitch: targetPitch, yaw: targetYaw, roll: targetRoll })

  const reset = () => {
    pitch = unit ? 0 : 20
    yaw = unit ? 0 : -8
    roll = 0
    targetPitch = pitch
    targetYaw = yaw
    targetRoll = roll
    sceneModel?.setRotation(pitch, yaw, roll)
    render()
  }
  reset()

  element.addEventListener('wheel', event => {
    if (!sceneModel || world.contains(element)) return
    event.preventDefault()
    sceneModel.zoomBy(event.deltaY)
  }, { passive: false })

  element.addEventListener('pointerdown', event => {
    if (unit) return
    if (event.button !== 0 || drag || event.target.closest('button')) return
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
    element.setPointerCapture(event.pointerId)
    element.classList.add('rotating')
  })

  element.addEventListener('pointermove', event => {
    if (unit) return
    if (drag?.id !== event.pointerId) return
    targetPitch -= (event.clientY - drag.y) * 0.45
    targetYaw += (event.clientX - drag.x) * 0.45
    drag.x = event.clientX
    drag.y = event.clientY
    animateRotation()
  })

  element.addEventListener('lostpointercapture', () => {
    drag = null
    element.classList.remove('rotating')
  })

  element.addEventListener('keydown', event => {
    if (unit) return
    const angles = { ArrowUp: [-15, 0], ArrowDown: [15, 0], ArrowLeft: [0, -15], ArrowRight: [0, 15] }
    const offset = angles[event.key]
    if (!offset) return
    event.preventDefault()
    targetPitch += offset[0]
    targetYaw += offset[1]
    animateRotation()
  })

  return {
    element,
    get ready() { return sceneModel?.ready ?? Promise.resolve() },
    reset,
    setView,
    setRoll,
    rotateBy,
    rotate3dBy,
    flipSide,
    setAngles,
    getAngles,
    dispose: () => sceneModel?.dispose(),
    projectPoint: point => sceneModel?.projectPoint(point),
    getProjectedBounds: () => sceneModel?.getProjectedBounds?.() ?? null,
    setOnUpdate: callback => sceneModel?.setOnUpdate(callback),
    setSimState: state => sceneModel?.setSimState?.(state),
    setSupplied: value => sceneModel?.setSupplied?.(value),
    setUsbConnected: connected => sceneModel?.setUsbConnected?.(connected),
    setOledLines: lines => sceneModel?.setOledLines?.(lines),
    setBoardCallbacks: callbacks => sceneModel?.setBoardCallbacks?.(callbacks),
    setKnobValue: value => sceneModel?.setKnobValue?.(value),
    getHardwareState: () => sceneModel?.getHardwareState?.() ?? null,
    pressControl: (name, ray) => sceneModel?.pressControl?.(name, ray),
    releaseControl: name => sceneModel?.releaseControl?.(name),
  }
}

let homeRoute = null
function sensorIsAutomatic(unit) {
  const host = findControlParent(unit)
  return weather.auto && (host?.type === 'climate_chamber' || host?.type === 'light_source')
}

const home = houseBuilder({
  sensorIsAutomatic,
  getUnits: () => units, getWires: () => connections,
  relayState(relay) {
    const pin = getRelayBoardPin(relay)
    const automatic = pin && running && modes[pin.name] === 'OUTPUT'
    return {manual:boardPowered() && !automatic, active:isRelayEnergized(relay),
      message: !hasSupply(batteryFeed(units, connections).state, usbConnected) ? 'เสียบ USB หรือต่อแบตเตอรี่ก่อนทดสอบ' : !powerOn ? 'เปิดสวิตช์ Power ก่อนทดสอบ' : automatic ? 'โค้ดกำลังควบคุม '+pin.port : ''}
  },
  wireFan(existing, key, roomName) {
    pushHistory()
    const before = historyStack[historyIndex]
    try {
      const fan = existing ?? addUnit('mini_fan')
      if (key !== 'keep') {
        connections = connectFan(units,connections,fan,key,()=>addUnit('relay01'))
      }
      fan.sim.roomName = roomName
      clearSelection()
      syncControlsPanel()
      renderSignals()
      drawWires()
      return fan
    } catch (error) {
      applyHistorySnapshot(before)
      throw error
    }
  },
  adjustSensor(unit, value, field = 'temp') {
    if (sensorIsAutomatic(unit)) return
    const source = findControlParent(unit) ?? unit
    if (unit.type === 'dht11' || unit.type === 'sensor') {
      syncClimatePair(source, field === 'humid' ? source.sim.temp : value,
        field === 'humid' ? value : source.sim.humid)
    }
    if (unit.type === 'ldr01') syncLightPair(source, value)
    if (unit.type === 'line_sensor') {
      unit.sim.linePos = clampEnvValue(value, 0, 100, 50)
      if (unit.linePosRow) {
        unit.linePosRow.input.value = String(unit.sim.linePos)
        unit.linePosRow.valEl.textContent = `${unit.sim.linePos}%`
      }
      renderSignals()
      saveState()
    }
    if (unit.type === 'color_sensor' && ['r', 'g', 'b'].includes(field)) {
      unit.sim[field] = clampEnvValue(value, 0, 255, 0)
      const row = unit.colorRows?.[field]
      if (row) {
        row.input.value = String(unit.sim[field])
        row.valEl.textContent = String(unit.sim[field])
      }
      unit.colorRows?.updateSwatch?.()
      renderSignals()
      saveState()
    }
    if (unit.type === 'imu_sensor' && ['pitch', 'roll', 'yaw'].includes(field)) {
      unit.sim[field] = field === 'yaw'
        ? clampEnvValue(value, 0, 360, 0)
        : clampEnvValue(value, -90, 90, 0)
      const row = unit.imuRows?.[field]
      if (row) {
        row.input.value = String(unit.sim[field])
        row.valEl.textContent = `${unit.sim[field]}°`
      }
      renderSignals()
      saveState()
    }
  },
  boardPower: boardPowered,
  create(type) {
    const unit = addUnit(type)
    renderSignals()
    return unit
  },
  save: () => saveState(),
  plugSensor(unit, pin) {
    const jst = unit.pins['JST 2.0']
    if (!units.includes(unit) || !jst || !pin?.isJst || pin.unit !== units[0]) return false
    if (connections.some(w => [w.a,w.b].some(p=>p===jst || (p.unit===units[0] && p.name===pin.name)))) return false
    pushHistory()
    connections.push({a:jst,b:pin,kind:'jst',points:[]})
    renderSignals()
    drawWires()
    playSfx('wireConnect')
    return true
  },
  onOpen() {
    cancelPin()
    clearSelection()
    selectMode()
    $('lab').classList.add('building')
    syncTopActions('smart')
    $('controls-panel').closest('.viewport-stage').inert = true
    requestAnimationFrame(() => { labScene?.resize?.(); labScene?.invalidate?.() })
  },
  onClose() {
    $('lab').classList.remove('building')
    syncTopActions('lab')
    $('controls-panel').closest('.viewport-stage').inert = false
    requestAnimationFrame(() => { labScene?.resize?.(); labScene?.invalidate?.(); drawWires() })
  },
  goWire(unit, route) {
    selectMode()
    setControlsFolded(true)
    if (editorExpanded) $('toggle-editor').click()
    selectUnit(unit)
    $('circuit-tip').textContent = route?.label ?? 'เลือกพินที่อุปกรณ์และบอร์ดเพื่อต่อสาย'
    if (route) homeRoute = new Set(route.wires.map(index => connections[index]))
    fitView()
    drawWires()
  },
})
$('hb-demo').onclick = () => loadExample(SKETCH_PRESETS.find(p => p.id === 'home'))
const savedState = readSavedState()
editorExpanded = window.matchMedia('(max-width:1280px)').matches
  ? false
  : (savedState?.editorExpanded ?? true)
$('code').addEventListener('input', () => {
  markSketchError(sketchDirty() ? null : (inspection.error ?? runtimeError)?.line)
  updateSketchStatus()
  scheduleSave()
})
$('save-sketch').onclick = saveSketch
window.addEventListener('keydown', event => {
  if (!(event.metaKey || event.ctrlKey) || event.code !== 'KeyS' || event.altKey || event.shiftKey ||
      $('lab').hidden || $('lab').inert || document.querySelector('dialog[open]')) return
  event.preventDefault()
  if (!event.repeat) saveSketch()
})
const blocksEditor = initBlocksEditor({
  isDevMode: () => devMode,
  getBoard: () => boards[openedBoard],
  container: $('blocks-editor'),
  codeEl: $('code'),
  modeCodeBtn: $('mode-code'),
  modeBlockBtn: $('mode-blocks'),
  sketchEditorEl: $('sketch-editor'),
  noticeEl: $('editor-sync-notice'),
})

function resetBoardAngles() {
  for (const unit of units) {
    unit.model?.setAngles?.({ pitch: 0, yaw: 0, roll: 0 }, false)
  }
  drawWires()
  scheduleSave()
}

$('reset-board-angles')?.addEventListener('click', resetBoardAngles)

initCamera(() => {
  clearSelection()
  cancelPin()
  drawWires()
}, startMove, savedState?.camera, () => {
  updateViewToggle()
  drawWires()
  // drawWires -> labScene.sync renders the matching WebGL camera immediately.
  labScene?.invalidate?.()
  scheduleSave()
}, resetBoardAngles)
initFold(drawWires, editorExpanded, expanded => {
  editorExpanded = expanded
  scheduleSave()
  requestAnimationFrame(() => { labScene?.resize?.(); labScene?.invalidate?.() })
})

window.addEventListener('lab-panels-transitionend', () => {
  labScene?.resize?.()
  labScene?.invalidate?.()
  drawWires()
})

function restoreWorkspace(savedState) {
  activeBoard = savedState?.openedBoard ?? 0
  cards.forEach((card, index) => card.setAttribute('aria-pressed', index === activeBoard))
  restoringState = true
  try {
    openLab(savedState)
  } catch (error) {
    console.error('Unable to open saved Lab. Starting a fresh Lab.', error)
    try { localStorage.removeItem(storageKey()) } catch {}
    restoringState = false
    openedBoard = -1
    for (const unit of units) disposeUnit(unit)
    units = []
    connections = []
    activeBoard = 0
    try { openLab(null) } catch (freshError) {
      console.error('Unable to open fresh Lab.', freshError)
    }
  }
  restoringState = false
  saveState()
}

if (savedState) restoreWorkspace(savedState)

function switchWorkspace(nextMode) {
  if (devMode === nextMode) return
  if (restoringState || !$('manual').hidden || document.querySelector('dialog[open]')) return
  if (!$('house-manual').hidden) closeManual()
  const smartTab = home.open() ? home.getTab() : null

  // Finish any paint stroke and persist it under the outgoing role's key.
  home.close()
  if (openedBoard >= 0) {
    saveState(false)
    stop()
    cancelPin()
  }
  clearTimeout(saveTimer)
  resetWorkspace(nextMode)
  restoreWorkspace(readSavedState())
  // Only carry the tab across roles, never the scene, sketch or undo stack.
  if (smartTab && openedBoard >= 0) home.show(smartTab)
  requestAnimationFrame(() => {
    labScene?.resume?.()
    drawWires()
  })
  if (devMode && !editorExpanded) $('toggle-editor').click()
}

function resetWorkspace(nextMode) {
  home.close()
  home.restore([])
  homeRoute = null
  clearTimeout(sw1LatchTimer)
  devMode = nextMode
  updateModeTools()
  // Never expose an answer through Undo, the output panes or a pending action.
  historyStack.length = 0
  historyIndex = -1
  updateHistoryButtons()
  openedBoard = -1
  activeBoard = 0
  powerOn = true
  sw1Pressed = false
  knobValue = 2048
  oledBuffer = []
  serialRxBuffer = ''
  $('serial-input').value = ''
  clearPlotter()
  setOutputTab('console')
  $('diag-menu').open = false
  selectMode()
  blocksEditor.setMode('code')
  applyEnvironmentState({})
  $('console').textContent = ''
}

$('exit-dev').onclick = () => switchWorkspace(false)

const modeDialog = $('mode-dialog')
const modeForm = $('mode-form')
const modeError = $('mode-error')
let modeAttempt = 0

function resetModeForm() {
  modeAttempt++
  modeForm.reset()
  modeError.textContent = ''
  $('mode-submit').disabled = false
}

$('mode-button').onclick = () => {
  if (devMode || modeDialog.open) return
  resetModeForm()
  modeDialog.showModal()
}
$('mode-cancel').onclick = () => modeDialog.close()
modeDialog.addEventListener('close', () => {
  // A queued close event can arrive after the dialog has been reopened.
  if (!modeDialog.open) resetModeForm()
})
modeForm.oninput = () => {
  modeAttempt++
  modeError.textContent = ''
  $('mode-submit').disabled = false
}

// FIPS 180-4 SHA-256 fallback for non-HTTPS LAN origins where Web Crypto's crypto.subtle is unavailable.
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function sha256FallbackHex(bytes) {
  const len = bytes.length
  const totalLen = ((len + 9 + 63) >> 6) << 6
  const buf = new Uint8Array(totalLen)
  buf.set(bytes)
  buf[len] = 0x80
  const view = new DataView(buf.buffer)
  const bitLen = len * 8
  view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false)
  view.setUint32(totalLen - 4, bitLen >>> 0, false)

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19
  const w = new Uint32Array(64)

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false)
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3)
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
      const ch = (e & f) ^ ((~e) & g)
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0
      h = g; g = f; f = e; e = (d + temp1) >>> 0
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(v => v.toString(16).padStart(8, '0')).join('')
}

async function sha256Hex(bytes) {
  if (globalThis.crypto?.subtle?.digest) {
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  }
  return sha256FallbackHex(bytes)
}

modeForm.onsubmit = async event => {
  event.preventDefault()
  if (!modeDialog.open || devMode || $('mode-submit').disabled) return
  const attempt = ++modeAttempt
  const user = $('mode-user').value
  const password = $('mode-password')
  $('mode-submit').disabled = true
  let valid = false
  try {
    // Compare the fixed pair locally. Never send or persist the form values.
    const bytes = new TextEncoder().encode(user + ':' + password.value)
    const hex = await sha256Hex(bytes)
    valid = hex === '98af586a3011238ea5de0b298595a134dc2ed019cd663282983006736e71d2cb'
  } catch {
    if (attempt === modeAttempt) modeError.textContent = 'ไม่สามารถตรวจสอบรหัสผ่านได้ กรุณาลองใหม่อีกครั้ง'
    return
  } finally {
    if (attempt === modeAttempt) $('mode-submit').disabled = false
  }
  if (!modeDialog.open || attempt !== modeAttempt) return
  password.value = ''
  if (!valid) {
    modeError.textContent = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'
    password.focus()
    return
  }
  modeDialog.close()
  if (!$('manual').hidden) closeManual()
  switchWorkspace(true)
}
