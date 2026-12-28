import { getPartMeta } from './parts-three.js'

const POWER_POS_PINS = new Set(['5V', '3V3', 'VCC', 'VIN', 'VBUS', 'VSYS', '+'])
const POWER_NEG_PINS = new Set(['GND', 'AGND', '-'])
const MOTOR_OUT_PIN = /^M[1-6]$/
const MOTOR_RETURN_PIN = /^M[1-6]-$/

const BASIC_PIN_HINTS = {
  battery: {
    '+': { badge: 'ขั้วบวก (+)', tone: 'power', desc: 'ไฟจากแบตเตอรี่ · ต่อเข้าช่อง 5V (+) ของบอร์ดเท่านั้น' },
    '-': { badge: 'ขั้วลบ (-)', tone: 'gnd', desc: 'ขั้วลบแบตเตอรี่ · ต่อเข้าช่อง GND ของบอร์ดเท่านั้น' },
  },
  led: {
    A: { badge: 'ขั้วบวก (+)', tone: 'signal', desc: 'ขาแอโนด (+) · ต่อผ่านตัวต้านทาน 220Ω เข้าขาสัญญาณหรือ 5V' },
    K: { badge: 'ขั้วลบ (-)', tone: 'gnd', desc: 'ขาแคโทด (-) · ต่อเข้าขั้ว GND ของบอร์ด' },
  },
  resistor: {
    '1': { badge: 'ขาตัวต้านทาน', tone: 'neutral', desc: 'ขาที่ 1 (ไม่มีขั้ว) · ต่ออนุกรมกับ LED เพื่อจำกัดกระแส' },
    '2': { badge: 'ขาตัวต้านทาน', tone: 'neutral', desc: 'ขาที่ 2 (ไม่มีขั้ว) · ต่ออนุกรมกับ LED เพื่อจำกัดกระแส' },
  },
  switch: {
    '1': { badge: 'ขาสวิตช์', tone: 'neutral', desc: 'ขาที่ 1 · เชื่อมต่อกับขา 2 เมื่อสลับสวิตช์เป็นปิดวงจร (ON)' },
    '2': { badge: 'ขาสวิตช์', tone: 'neutral', desc: 'ขาที่ 2 · เชื่อมต่อกับขา 1 เมื่อสลับสวิตช์เป็นปิดวงจร (ON)' },
  },
  sensor: {
    VCC: { badge: 'ไฟเลี้ยง (+)', tone: 'power', desc: 'ไฟเลี้ยง 3.3–5V · ต่อเข้าช่อง 5V ของบอร์ด' },
    DATA: { badge: 'สัญญาณข้อมูล', tone: 'signal', desc: 'ขาส่งค่าอุณหภูมิและความชื้น · ต่อเข้าขา GPIO ที่รองรับ' },
    NC: { badge: 'ไม่ใช้งาน', tone: 'neutral', desc: 'ขาว่าง (Not Connected) · ไม่ต้องต่อสาย' },
    GND: { badge: 'กราวด์ (-)', tone: 'gnd', desc: 'ขั้วลบ · ต่อเข้าช่อง GND ของบอร์ด' },
  },
  servo: {
    SERVO: { badge: 'Servo 3-pin', tone: 'servo', desc: 'หัวต่อ Servo 3 สาย (SIG·5V·GND) · เสียบเข้าช่อง SERVO 1–4 บนบอร์ด' },
  },
  relay01: {
    COM: { badge: 'หน้าสัมผัสร่วม', tone: 'signal', desc: 'ขา Common · ต่อไฟเลี้ยงหรือสายเข้าที่ต้องการให้รีเลย์ตัดต่อ' },
    NO: { badge: 'ปกติเปิด (NO)', tone: 'signal', desc: 'Normally Open · จะต่อถึง COM เมื่อรีเลย์ทำงาน (ON)' },
    NC: { badge: 'ปกติปิด (NC)', tone: 'neutral', desc: 'Normally Closed · จะต่อถึง COM เมื่อรีเลย์หยุดทำงาน (OFF)' },
  },
}

export function classifyPinRole(pin) {
  if (!pin) return 'neutral'
  const name = String(pin.name ?? '').trim().toUpperCase()
  if (pin.isJst) return 'jst'
  if (pin.isServo) return 'servo'
  if (POWER_POS_PINS.has(name)) return 'power'
  if (POWER_NEG_PINS.has(name)) return 'gnd'
  if (MOTOR_OUT_PIN.test(name)) return 'motor'
  if (MOTOR_RETURN_PIN.test(name)) return 'motor-return'
  if (pin.unit?.type === 'led' && name === 'K') return 'gnd'
  if (pin.unit?.type === 'led' && name === 'A') return 'signal'
  return 'signal'
}

export function describePin(pin, { board, componentLabel } = {}) {
  if (!pin) return null
  const name = String(pin.name ?? '')
  const unitType = pin.unit?.type ?? ''
  const isBoard = unitType === 'board'
  const role = classifyPinRole(pin)

  if (isBoard) {
    const title = pin.port ? `${pin.port} (${name})` : name
    const owner = board?.title ?? 'NKP_ONE'
    const desc = board?.pins?.[name] ?? `พิน ${title} บนบอร์ด ${owner}`
    const badgeMap = {
      jst: 'JST 2.0 · เซนเซอร์/รีเลย์',
      servo: 'Servo 3-pin',
      power: 'ไฟเลี้ยง 5V (+)',
      gnd: 'กราวด์ (GND)',
      motor: 'ขับมอเตอร์ / ปั๊ม (+)',
      'motor-return': 'ขับมอเตอร์ / ปั๊ม (−)',
      signal: 'GPIO สัญญาณ',
    }
    const tipMap = {
      jst: 'เสียบสาย JST 2.0 เข้ากับเซนเซอร์ (LDR01, Soil01, DHT11, DS18B20) หรือรีเลย์ RM01',
      servo: 'เสียบสาย Servo 3-pin (เหลือง–แดง–ดำ) เข้ากับ Servo Motor',
      power: 'จ่ายไฟ +5V ให้เซนเซอร์, ปั๊มน้ำ, มอเตอร์ หรือรีเลย์ (ห้ามต่อตรงเข้า GND)',
      gnd: 'ต่อเข้าขั้วลบ (-) หรือ GND ของอุปกรณ์ทุกตัวให้ครบวงจร',
      motor: 'ต่อเข้าขั้วบวก (+) ของปั๊มน้ำ, พัดลม 5V, DC Motor หรือ Buzzer',
      'motor-return': 'ต่อเข้าขั้วลบ (-) ของมอเตอร์ตัวเดียวกัน เพื่อให้สั่งเดินหน้าและถอยหลังได้',
      signal: 'ใช้รับส่งสัญญาณดิจิทัลหรือ PWM กับอุปกรณ์ภายนอก',
    }
    return {
      title,
      owner,
      badge: badgeMap[role] ?? 'พินบอร์ด',
      tone: role === 'motor-return' ? 'motor' : role,
      desc,
      tip: tipMap[role] ?? '',
    }
  }

  const owner = componentLabel || getPartMeta(unitType)?.label || unitType
  const basic = BASIC_PIN_HINTS[unitType]?.[name]
  if (basic) {
    return {
      title: name,
      owner,
      badge: basic.badge,
      tone: basic.tone,
      desc: basic.desc,
      tip: '',
    }
  }

  const meta = getPartMeta(unitType)
  const detailMatch = meta?.pinDetails?.find(([k]) => k === name || k.includes(name))
  const badgeMap = {
    jst: 'JST 2.0 (3-pin)',
    servo: 'Servo 3-pin',
    power: 'ขั้วบวก / ไฟเลี้ยง (+)',
    gnd: 'ขั้วลบ / กราวด์ (-)',
    signal: 'ขาสัญญาณ',
    neutral: 'ขั้วต่อสาย',
  }
  const tipMap = {
    jst: 'คลิกเพื่อเสียบสาย JST 2.0 เข้าพอร์ต A0–A8 บนบอร์ด NKP_ONE',
    servo: 'คลิกเพื่อเสียบสาย Servo 3-pin เข้าช่อง SERVO 1–4 บนบอร์ด NKP_ONE',
    power: 'ต่อเข้าช่อง 5V (จ่ายไฟตลอด) หรือ M1, M2 และขาเอาต์พุต (จ่ายไฟเมื่อโค้ดสั่ง)',
    gnd: 'ต่อเข้าช่อง GND บนบอร์ด NKP_ONE',
    signal: 'ต่อเข้าขา GPIO หรือพอร์ตควบคุมบนบอร์ด',
  }

  return {
    title: name,
    owner,
    badge: badgeMap[role] ?? 'ขั้วต่อสาย',
    tone: role,
    desc: detailMatch ? detailMatch[1] : `ขั้ว ${name} ของ ${owner}`,
    tip: tipMap[role] ?? '',
  }
}

// Why the battery header rules refuse this pair, or '' if they allow it. connect() uses it too.
export function batteryPlugError(a, b, movingWire = null) {
  const ends = [a, b]
  const battery = ends.some(p => p.unit?.type === 'battery')
  if (battery && ends.some(p => p.unit?.type === 'board' && p.isJst)) {
    return 'สายแบตเตอรี่เสียบพอร์ต JST (A0–A8, EXT) ไม่ได้ ใช้ช่องข้างสวิตช์หรือช่องขันสกรู'
  }
  const header = ends.some(p => p.isBattery) || movingWire?.wire.a.isBattery || movingWire?.wire.b.isBattery
  if (header && movingWire) return 'หัวเสียบแบตย้ายทีละขาไม่ได้ ลบแล้วเสียบใหม่'
  if (header && !battery) return 'ช่องข้างสวิตช์เสียบได้เฉพาะหัวแบตเตอรี่'
  return ''
}

export function evaluatePinCompatibility(sourcePin, targetPin, {
  jstMode = false,
  servoMode = false,
  movingWire = null,
  connections = [],
} = {}) {
  if (!targetPin) return { status: 'neutral', reason: '' }

  // Cable mode selected before picking the first pin
  if (!sourcePin) {
    if (jstMode) {
      return targetPin.isJst
        ? { status: 'recommended', reason: 'ช่อง JST 2.0 พร้อมเริ่มต่อสาย' }
        : { status: 'incompatible', reason: 'โหมดสาย JST 2.0 ใช้ได้เฉพาะพอร์ต A0–A8 และช่อง JST 2.0' }
    }
    if (servoMode) {
      return targetPin.isServo
        ? { status: 'recommended', reason: 'ช่อง Servo 3-pin พร้อมเริ่มต่อสาย' }
        : { status: 'incompatible', reason: 'โหมดสาย Servo ใช้ได้เฉพาะช่อง SERVO 1–4 และ Servo Motor' }
    }
    return { status: 'neutral', reason: '' }
  }

  if (sourcePin === targetPin) {
    return { status: 'source', reason: 'จุดเริ่มต้นของสาย (คลิกซ้ำเพื่อยกเลิก)' }
  }

  const refused = batteryPlugError(sourcePin, targetPin, movingWire)
  if (refused) return { status: 'incompatible', reason: refused }
  if (sourcePin.isBattery || targetPin.isBattery) {
    return { status: 'recommended', reason: 'แนะนำ — เสียบหัวแบตครบทั้งสองขั้วในครั้งเดียว' }
  }

  const wantJst = movingWire
    ? movingWire.wire.kind === 'jst'
    : (jstMode || (sourcePin.isJst && sourcePin.unit?.type !== 'board'))
  const wantServo = movingWire
    ? movingWire.wire.kind === 'servo'
    : (!wantJst && (servoMode || (sourcePin.isServo && sourcePin.unit?.type !== 'board')))

  if (wantJst) {
    const oppositeSides = (sourcePin.unit?.type === 'board') !== (targetPin.unit?.type === 'board')
    if (!targetPin.isJst || !oppositeSides) {
      return {
        status: 'incompatible',
        reason: sourcePin.unit?.type === 'board'
          ? 'สาย JST 2.0 ต้องเสียบเข้าช่อง JST 2.0 บนเซนเซอร์หรือรีเลย์'
          : 'สาย JST 2.0 ต้องเสียบเข้าพอร์ต A0–A8 บนบอร์ด NKP_ONE',
      }
    }
    const occupied = connections.some(c =>
      c !== movingWire?.wire && c.kind === 'jst' && (c.a === targetPin || c.b === targetPin))
    if (movingWire && occupied) {
      return { status: 'incompatible', reason: 'พอร์ต JST นี้มีสายเสียบอยู่แล้ว' }
    }
    return {
      status: occupied ? 'compatible' : 'recommended',
      reason: occupied ? 'เสียบแทนสาย JST เดิมในช่องนี้ได้' : 'แนะนำ — ช่อง JST 2.0 ว่าง พร้อมเสียบคู่กัน',
    }
  }

  if (wantServo) {
    const oppositeSides = (sourcePin.unit?.type === 'board') !== (targetPin.unit?.type === 'board')
    if (!targetPin.isServo || !oppositeSides) {
      return {
        status: 'incompatible',
        reason: sourcePin.unit?.type === 'board'
          ? 'สาย Servo 3-pin ต้องเสียบเข้าหัวต่อ SERVO ของ Servo Motor'
          : 'สาย Servo 3-pin ต้องเสียบเข้าช่อง SERVO 1–4 บนบอร์ด NKP_ONE',
      }
    }
    const occupied = connections.some(c =>
      c !== movingWire?.wire && c.kind === 'servo' && (c.a === targetPin || c.b === targetPin))
    if (movingWire && occupied) {
      return { status: 'incompatible', reason: 'ช่อง SERVO นี้มีสายเสียบอยู่แล้ว' }
    }
    return {
      status: occupied ? 'compatible' : 'recommended',
      reason: occupied ? 'เสียบแทนสาย Servo เดิมในช่องนี้ได้' : 'แนะนำ — ช่อง Servo ว่าง พร้อมเสียบคู่กัน',
    }
  }

  // Standard jumper wire rules
  if (targetPin.isJst && targetPin.unit?.type !== 'board') {
    return { status: 'incompatible', reason: 'ช่องนี้ใช้สาย JST 2.0 3-pin (ต่อกับพอร์ต A0–A8)' }
  }
  if (targetPin.isServo && targetPin.unit?.type !== 'board') {
    return { status: 'incompatible', reason: 'Servo ใช้สาย Servo 3-pin (ต่อกับช่อง SERVO 1–4)' }
  }
  const duplicate = connections.some(c =>
    c !== movingWire?.wire &&
    ((c.a === sourcePin && c.b === targetPin) || (c.a === targetPin && c.b === sourcePin)))
  if (duplicate) {
    return { status: 'incompatible', reason: 'มีสายเชื่อมต่อระหว่างสองขานี้อยู่แล้ว' }
  }

  const srcRole = classifyPinRole(sourcePin)
  const dstRole = classifyPinRole(targetPin)
  const sameUnit = sourcePin.unit === targetPin.unit

  // Direct 5V <-> GND short circuit warning
  const isBoardPowerShort =
    sourcePin.unit?.type === 'board' &&
    targetPin.unit?.type === 'board' &&
    ((srcRole === 'power' && dstRole === 'gnd') || (srcRole === 'gnd' && dstRole === 'power'))
  if (isBoardPowerShort) {
    return { status: 'danger', reason: 'ระวังลัดวงจร! ห้ามต่อ 5V เข้า GND โดยตรง' }
  }

  if (sameUnit) {
    return { status: 'compatible', reason: 'อยู่บนอุปกรณ์เดียวกัน (ต่อข้ามขาได้หากต้องการ)' }
  }

  // Smart recommendations for matching electrical roles
  if (srcRole === 'gnd' && dstRole === 'gnd') {
    return { status: 'recommended', reason: 'แนะนำ — ต่อขั้วลบ / GND เข้าด้วยกันให้ครบวงจร' }
  }
  if ((srcRole === 'motor-return' && dstRole === 'gnd') ||
      (srcRole === 'gnd' && dstRole === 'motor-return')) {
    return { status: 'recommended', reason: 'แนะนำ — ขั้วลบ (-) ของช่องมอเตอร์ตรงกัน' }
  }
  if ((srcRole === 'power' && dstRole === 'power') ||
      (srcRole === 'motor' && dstRole === 'power') ||
      (srcRole === 'power' && dstRole === 'motor')) {
    return { status: 'recommended', reason: 'แนะนำ — คู่ไฟเลี้ยง / ขั้วบวก (+) ตรงกัน' }
  }
  if ((srcRole === 'signal' && (dstRole === 'signal' || dstRole === 'jst' || dstRole === 'servo')) ||
      ((srcRole === 'jst' || srcRole === 'servo') && dstRole === 'signal')) {
    return { status: 'recommended', reason: 'แนะนำ — ขาสัญญาณพร้อมเชื่อมต่อ' }
  }

  return { status: 'compatible', reason: 'สามารถต่อสายจัมเปอร์ได้' }
}

export function createPinGuide({ getContext }) {
  const tip = document.createElement('div')
  tip.className = 'pin-guide-tooltip'
  tip.setAttribute('role', 'tooltip')
  tip.hidden = true
  document.body.append(tip)

  let hoveredPin = null
  let lastPointer = { x: 0, y: 0 }

  function positionTooltip(x, y) {
    const pad = 14
    tip.style.left = '0px'
    tip.style.top = '0px'
    const rect = tip.getBoundingClientRect()
    let left = x + 16
    let top = y - rect.height - 14
    if (left + rect.width + pad > window.innerWidth) {
      left = Math.max(pad, x - rect.width - 16)
    }
    if (top < pad) {
      top = Math.min(window.innerHeight - rect.height - pad, y + 18)
    }
    tip.style.left = Math.round(left) + 'px'
    tip.style.top = Math.round(top) + 'px'
  }

  function renderTooltip(pin, x, y) {
    if (!pin) {
      tip.hidden = true
      return
    }
    const ctx = getContext()
    const info = describePin(pin, {
      board: ctx.board,
      componentLabel: ctx.getLabel?.(pin.unit),
    })
    if (!info) {
      tip.hidden = true
      return
    }
    const compat = evaluatePinCompatibility(ctx.pendingPin, pin, ctx)
    const statusLabels = {
      recommended: '✓ ',
      compatible: '• ',
      danger: '⚠ ',
      incompatible: '✕ ',
      source: '◉ ',
    }
    const statusHtml = compat.reason
      ? `<div class="pg-compat pg-compat-${compat.status}">${statusLabels[compat.status] ?? ''}${compat.reason}</div>`
      : ''
    const tipHtml = !compat.reason && info.tip
      ? `<div class="pg-hint">${info.tip}</div>`
      : ''

    tip.innerHTML = `
      <div class="pg-head">
        <strong class="pg-title">${info.title}</strong>
        <span class="pg-badge pg-tone-${info.tone}">${info.badge}</span>
      </div>
      <div class="pg-owner">${info.owner}</div>
      <div class="pg-desc">${info.desc}</div>
      ${statusHtml || tipHtml}
    `
    tip.hidden = false
    positionTooltip(x, y)
  }

  function bindPin(socket) {
    const el = socket?.element
    if (!el || el.dataset.pinGuideBound) return
    el.dataset.pinGuideBound = '1'
    el.removeAttribute('title')

    el.addEventListener('pointerenter', event => {
      hoveredPin = socket
      lastPointer = { x: event.clientX, y: event.clientY }
      renderTooltip(socket, lastPointer.x, lastPointer.y)
    })
    el.addEventListener('pointermove', event => {
      if (hoveredPin !== socket) return
      lastPointer = { x: event.clientX, y: event.clientY }
      if (!tip.hidden) positionTooltip(lastPointer.x, lastPointer.y)
    })
    el.addEventListener('pointerleave', () => {
      if (hoveredPin === socket) {
        hoveredPin = null
        tip.hidden = true
      }
    })
    el.addEventListener('focus', () => {
      hoveredPin = socket
      const rect = el.getBoundingClientRect()
      lastPointer = { x: rect.left + rect.width / 2, y: rect.top }
      renderTooltip(socket, lastPointer.x, lastPointer.y)
    })
    el.addEventListener('blur', () => {
      if (hoveredPin === socket) {
        hoveredPin = null
        tip.hidden = true
      }
    })
  }

  function refreshHighlights(units) {
    const ctx = getContext()
    const guiding = Boolean(ctx.pendingPin || ctx.jstMode || ctx.servoMode)
    const guideClasses = [
      'pin-guide-recommended',
      'pin-guide-compatible',
      'pin-guide-danger',
      'pin-guide-incompatible',
    ]

    for (const unit of units) {
      for (const socket of unit.sockets ?? []) {
        const el = socket.element
        if (!el) continue
        el.classList.remove(...guideClasses)
        if (!guiding) continue
        const { status } = evaluatePinCompatibility(ctx.pendingPin, socket, ctx)
        if (status === 'recommended') el.classList.add('pin-guide-recommended')
        else if (status === 'compatible') el.classList.add('pin-guide-compatible')
        else if (status === 'danger') el.classList.add('pin-guide-danger')
        else if (status === 'incompatible') el.classList.add('pin-guide-incompatible')
      }
    }

    if (hoveredPin && !tip.hidden) {
      renderTooltip(hoveredPin, lastPointer.x, lastPointer.y)
    }
  }

  function hide() {
    hoveredPin = null
    tip.hidden = true
  }

  return { bindPin, refreshHighlights, hide }
}
