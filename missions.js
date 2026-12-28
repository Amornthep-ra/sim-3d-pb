// Optional Guided Missions / Interactive Lessons for Circuit By Prince Bot.
// Pure check functions + lightweight floating UI controller. Closed by default so sandbox stays uncluttered.

const COMPLETED_STORAGE_KEY = 'sim3d-missions-completed'

const MOTOR_PORTS = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6']
const MOTOR_PORT_HINT = 'ถ้าใช้ช่อง M1 ต้องพิมพ์ motor(1, 100); ใน loop() แล้วบันทึกโค้ดก่อนกด Run เพราะ M1 จ่ายไฟเมื่อโค้ดสั่งเท่านั้น ส่วนช่อง 5V จ่ายไฟตลอด ไม่ต้องเขียนโค้ด'

function hasUnit(ctx, type) {
  return ctx.units.some(u => u.type === type)
}

function hasAnyUnit(ctx, types) {
  return ctx.units.some(u => types.includes(u.type))
}

function isUnitConnectedToBoard(ctx, unitType, kind = null) {
  return ctx.connections.some(c => {
    if (kind && c.kind !== kind) return false
    const aType = c.a?.unit?.type
    const bType = c.b?.unit?.type
    return (aType === unitType && bType === 'board') || (bType === unitType && aType === 'board')
  })
}

function isPinConnectedToBoardPin(ctx, unitType, pinName, boardPinNames) {
  return ctx.connections.some(c => {
    const a = c.a
    const b = c.b
    if (!a || !b) return false
    const match = (partEnd, boardEnd) =>
      partEnd.unit?.type === unitType &&
      partEnd.name === pinName &&
      boardEnd.unit?.type === 'board' &&
      boardPinNames.includes(boardEnd.port || boardEnd.name)
    return match(a, b) || match(b, a)
  })
}

function isActuatorRunning(ctx, types) {
  return ctx.units.some(u =>
    types.includes(u.type) &&
    (u.element?.classList?.contains('pump-active') || u.visual?.classList?.contains('lit')),
  )
}

export const MISSIONS = [
  {
    id: 'm1-led',
    badge: 'เริ่มต้น',
    title: 'บทที่ 1: ต่อไฟ LED อย่างปลอดภัย',
    summary: 'เรียนรู้การต่อหลอด LED ผ่านตัวต้านทาน 220 Ω ให้สว่างโดยไม่ขาด',
    partsToSpawn: ['led', 'resistor'],
    hint: 'ต่อสายจาก 5V → ตัวต้านทาน 220 Ω → ขา A (+) ของ LED และต่อขา K (-) ของ LED → GND จากนั้นเสียบ USB-C เปิดสวิตช์ Power แล้วกด ▷ Run',
    steps: [
      {
        label: 'วางหลอด LED และตัวต้านทาน 220 Ω ลงบนโต๊ะ',
        check: ctx => hasUnit(ctx, 'led') && hasUnit(ctx, 'resistor'),
      },
      {
        label: 'ต่อสายไฟเชื่อมวงจรระหว่างบอร์ด, ตัวต้านทาน และ LED (อย่างน้อย 3 เส้น)',
        check: ctx => ctx.connections.length >= 3 && hasUnit(ctx, 'led') && hasUnit(ctx, 'resistor'),
      },
      {
        label: 'เสียบ USB-C, เปิด Power แล้วกด Run จนหลอด LED ติดสว่าง',
        check: ctx => ctx.running && isActuatorRunning(ctx, ['led']),
      },
    ],
  },
  {
    id: 'm2-ldr',
    badge: 'เซนเซอร์',
    title: 'บทที่ 2: ต่อเซนเซอร์วัดแสง LDR01',
    summary: 'ฝึกเสียบสาย JST 2.0 เข้าพอร์ต A0–A8 ของบอร์ด NKP_ONE',
    partsToSpawn: ['ldr01', 'light_source'],
    hint: 'คลิกที่ช่อง JST 2.0 บน LDR01 แล้วคลิกพอร์ต A0–A8 ที่เรืองแสงสีเขียวบนบอร์ด (ลาก LDR01 ไปวางคู่กับไฟฉายเพื่อปรับความสว่างได้)',
    steps: [
      {
        label: 'วางเซนเซอร์วัดแสง LDR01 ลงบนโต๊ะ',
        check: ctx => hasUnit(ctx, 'ldr01'),
      },
      {
        label: 'เสียบสาย JST 2.0 จาก LDR01 เข้าพอร์ต A0–A8 บนบอร์ด',
        check: ctx => isUnitConnectedToBoard(ctx, 'ldr01', 'jst'),
      },
      {
        label: 'เปิดไฟเลี้ยง + เสียบ USB-C แล้วกด Run เพื่อเริ่มอ่านค่าแสง',
        check: ctx => ctx.running && ctx.powerOn && ctx.usbConnected && isUnitConnectedToBoard(ctx, 'ldr01', 'jst'),
      },
    ],
  },
  {
    id: 'm3-fan',
    badge: 'เอาต์พุต',
    title: 'บทที่ 3: ขับพัดลม 5V หรือมอเตอร์ DC',
    summary: 'ต่ออุปกรณ์เอาต์พุตเข้าช่องจ่ายไฟหรือช่องมอเตอร์แล้วสั่งให้หมุน',
    partsToSpawn: ['battery', 'mini_fan'],
    hint: 'ต่อขั้ว + ของพัดลม/มอเตอร์ เข้าช่อง 5V หรือ M1 และต่อขั้ว - เข้าช่อง GND ต่อแบตเตอรี่ (+ → 5V, − → GND) เปิด Power แล้วกด ▷ Run · ' + MOTOR_PORT_HINT,
    steps: [
      {
        label: 'ต่อแบตเตอรี่ (+ เข้า 5V, − เข้า GND) เพราะไฟ USB มีแค่ 3.3V',
        check: ctx => ctx.battery,
      },
      {
        label: 'วางพัดลม 5V (Mini Fan) หรือ DC Motor ลงบนโต๊ะ',
        check: ctx => hasAnyUnit(ctx, ['mini_fan', 'dc_motor']),
      },
      {
        label: 'ต่อสายขั้ว + และ - เข้ากับบอร์ด NKP_ONE',
        check: ctx =>
          (isPinConnectedToBoardPin(ctx, 'mini_fan', '+', ['5V', ...MOTOR_PORTS]) && isPinConnectedToBoardPin(ctx, 'mini_fan', '-', ['GND', ...MOTOR_PORTS.map(port => port + '-')])) ||
          (isPinConnectedToBoardPin(ctx, 'dc_motor', '+', ['5V', ...MOTOR_PORTS]) && isPinConnectedToBoardPin(ctx, 'dc_motor', '-', ['GND', ...MOTOR_PORTS.map(port => port + '-')])),
      },
      {
        label: 'กด Run ให้พัดลมหรือมอเตอร์ทำงานหมุนได้จริง',
        check: ctx => ctx.running && isActuatorRunning(ctx, ['mini_fan', 'dc_motor']),
      },
    ],
  },
  {
    id: 'm4-smart-farm',
    badge: 'Smart Farm',
    title: 'บทที่ 4: ระบบปั๊มรดน้ำจากถังเก็บน้ำ',
    summary: 'ประกอบชุดถังเก็บน้ำ + ปั๊มน้ำ + กระถางต้นไม้ เพื่อจำลองการรดน้ำ',
    partsToSpawn: ['battery', 'storage_tank', 'pot', 'water_pump'],
    hint: 'ต่อแบตเตอรี่ก่อน แล้วลากปั๊มน้ำไปวางจุ่มในถังเก็บน้ำ (จะมีวงแหวนสีเขียวขึ้น) แล้วต่อสาย + เข้า 5V/M1 และ - เข้า GND จากนั้นกด ▷ Run เพื่อดูสายยางสูบน้ำรดกระถาง · ' + MOTOR_PORT_HINT,
    steps: [
      {
        label: 'ต่อแบตเตอรี่ (+ เข้า 5V, − เข้า GND) เพราะไฟ USB มีแค่ 3.3V',
        check: ctx => ctx.battery,
      },
      {
        label: 'วางถังเก็บน้ำ, กระถางต้นไม้ และปั๊มน้ำ',
        check: ctx => hasUnit(ctx, 'storage_tank') && hasUnit(ctx, 'pot') && hasUnit(ctx, 'water_pump'),
      },
      {
        label: 'ลากปั๊มน้ำไปวางจุ่มในถังเก็บน้ำ (หรือติดขอบกระถาง)',
        check: ctx => ctx.units.some(u => u.type === 'water_pump' && (u.dockedTank || u.dockedPot)),
      },
      {
        label: 'ต่อสายไฟให้ปั๊มน้ำและกด Run จนปั๊มเริ่มสูบน้ำ',
        check: ctx => ctx.running && isActuatorRunning(ctx, ['water_pump']),
      },
    ],
  },
  {
    id: 'm5-water-level',
    badge: 'IoT ถังน้ำ',
    title: 'บทที่ 5: วัดระดับน้ำด้วย Ultrasonic',
    summary: 'ติดเซนเซอร์ Ultrasonic บนขอบถังเก็บน้ำเพื่อวัดระยะผิวน้ำอัตโนมัติ',
    partsToSpawn: ['battery', 'storage_tank', 'ultrasonic'],
    hint: 'ต่อแบตเตอรี่ก่อน แล้วลาก Ultrasonic HC-SR04 ไปวางเกาะขอบบนของถังเก็บน้ำ ต่อ VCC → 5V และ GND → GND แล้วลองปรับแถบระดับน้ำดูค่าระยะ (cm) เปลี่ยนตามจริง',
    steps: [
      {
        label: 'ต่อแบตเตอรี่ (+ เข้า 5V, − เข้า GND) เพราะไฟ USB มีแค่ 3.3V',
        check: ctx => ctx.battery,
      },
      {
        label: 'วางถังเก็บน้ำและ Ultrasonic HC-SR04',
        check: ctx => hasUnit(ctx, 'storage_tank') && hasUnit(ctx, 'ultrasonic'),
      },
      {
        label: 'ลาก Ultrasonic ไปเกาะบนถังเก็บน้ำ',
        check: ctx => ctx.units.some(u => u.type === 'ultrasonic' && u.mountedOnStorageTank?.type === 'storage_tank'),
      },
      {
        label: 'ต่อไฟเลี้ยง VCC (5V) + GND ให้ Ultrasonic และกด Run',
        check: ctx =>
          ctx.running &&
          isPinConnectedToBoardPin(ctx, 'ultrasonic', 'VCC', ['5V']) &&
          isPinConnectedToBoardPin(ctx, 'ultrasonic', 'GND', ['GND']),
      },
    ],
  },
]

export function evaluateMission(mission, ctx) {
  const results = mission.steps.map(step => ({
    label: step.label,
    done: Boolean(step.check(ctx)),
  }))
  const completedCount = results.filter(r => r.done).length
  return {
    id: mission.id,
    steps: results,
    completedCount,
    totalCount: results.length,
    allDone: results.length > 0 && completedCount === results.length,
  }
}

function readCompletedSet() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(COMPLETED_STORAGE_KEY) : null
    const parsed = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

function writeCompletedSet(set) {
  try {
    localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify([...set]))
  } catch {
    // Ignore private mode / storage errors
  }
}

export function createMissionsPanel({
  panelEl,
  toggleBtn,
  getContext,
  onSpawnMissingParts,
  onMissionComplete,
}) {
  let open = false
  let activeId = MISSIONS[0].id
  let showHint = false
  const completed = readCompletedSet()

  function setOpen(next) {
    open = Boolean(next)
    if (panelEl) panelEl.hidden = !open
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', String(open))
    if (open) render()
  }

  function render() {
    if (!panelEl) return
    const ctx = getContext()
    const evaluations = new Map(MISSIONS.map(m => [m.id, evaluateMission(m, ctx)]))

    let newlyCompleted = false
    for (const [id, ev] of evaluations) {
      if (ev.allDone && !completed.has(id)) {
        completed.add(id)
        newlyCompleted = true
      }
    }
    if (newlyCompleted) {
      writeCompletedSet(completed)
      onMissionComplete?.()
    }

    if (!open) return

    const activeMission = MISSIONS.find(m => m.id === activeId) ?? MISSIONS[0]
    const activeEval = evaluations.get(activeMission.id)
    const totalDone = completed.size

    panelEl.innerHTML = `
      <div class="missions-head">
        <div>
          <strong>🎯 บทเรียนฝึกทำ</strong>
          <small>ผ่านแล้ว ${totalDone}/${MISSIONS.length} บท</small>
        </div>
        <button class="missions-close" type="button" aria-label="ปิดแผงบทเรียน">✕</button>
      </div>
      <div class="missions-progress">
        <span style="width:${Math.round((totalDone / MISSIONS.length) * 100)}%"></span>
      </div>
      <div class="missions-tabs" role="tablist" aria-label="เลือกบทเรียน">
        ${MISSIONS.map((m, idx) => {
          const isDone = completed.has(m.id) || evaluations.get(m.id)?.allDone
          const isActive = m.id === activeMission.id
          return `<button type="button" class="mission-tab${isActive ? ' active' : ''}${isDone ? ' done' : ''}" data-mission-id="${m.id}" role="tab" aria-selected="${isActive}">${isDone ? '✓ ' : ''}${idx + 1}</button>`
        }).join('')}
      </div>
      <div class="mission-body">
        <div class="mission-meta">
          <span class="mission-badge">${activeMission.badge}</span>
          ${activeEval.allDone ? '<span class="mission-passed">🎉 ผ่านบทเรียนนี้แล้ว!</span>' : ''}
        </div>
        <h3 class="mission-title">${activeMission.title}</h3>
        <p class="mission-summary">${activeMission.summary}</p>
        <ul class="mission-steps">
          ${activeEval.steps.map(step => `
            <li class="${step.done ? 'done' : ''}">
              <span class="step-check" aria-hidden="true">${step.done ? '✓' : '○'}</span>
              <span>${step.label}</span>
            </li>
          `).join('')}
        </ul>
        <div class="mission-actions">
          <button type="button" class="outline mission-btn-spawn">＋ วางอุปกรณ์ที่ขาด</button>
          <button type="button" class="outline mission-btn-hint" aria-pressed="${showHint}">💡 ${showHint ? 'ซ่อนคำใบ้' : 'ดูคำใบ้'}</button>
        </div>
        ${showHint ? `<div class="mission-hint">${activeMission.hint}</div>` : ''}
      </div>
    `

    panelEl.querySelector('.missions-close')?.addEventListener('click', () => setOpen(false))
    panelEl.querySelectorAll('.mission-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeId = btn.dataset.missionId
        showHint = false
        render()
      })
    })
    panelEl.querySelector('.mission-btn-hint')?.addEventListener('click', () => {
      showHint = !showHint
      render()
    })
    panelEl.querySelector('.mission-btn-spawn')?.addEventListener('click', () => {
      onSpawnMissingParts?.(activeMission.partsToSpawn)
      render()
    })
  }

  toggleBtn?.addEventListener('click', () => setOpen(!open))

  return {
    setOpen,
    isOpen: () => open,
    refresh: render,
  }
}
