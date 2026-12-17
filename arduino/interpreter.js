import { nkpBoard, portAliases } from '../nkp-board.js'
import { resolvePinName } from './compiler.js'

// Cooperative execution: the browser owns scheduling and can stop between slices.
const MAX_STEPS = 400
const MAX_SYNC_STEPS = 2000
const MAX_EXPRESSION_NODES = 4096
const MAX_DEPTH = 128
const servoPins = new Set([portAliases.SERVO1, portAliases.SERVO2, portAliases.SERVO3, portAliases.SERVO4])

function numeric(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) throw Error('ต้องใช้ค่าตัวเลขที่อยู่ในช่วงที่รองรับ')
  return n
}

function convert(type, value) {
  if (type === 'String') return String(value ?? '')
  if (type === 'bool' || type === 'boolean') return Number(Boolean(value))
  // The motor channels on NKP_ONE have symbolic addresses rather than GPIO numbers.
  if (type === 'int' || type === 'long' || type === 'short' || type === 'byte' || type === 'char') {
    if (value === 'M1' || value === 'M2') return value
    if (type === 'char' && typeof value === 'string') return value
    return Math.trunc(numeric(value))
  }
  return numeric(value)
}

function frame(stmts, extra = {}) {
  return { stmts, index: 0, locals: new Map(), ...extra }
}

export function createInterpreter(program, hardware, board = nkpBoard) {
  const globals = frame(program.globals)
  const stack = [globals]
  const modes = new Map()
  const startTime = performance.now()
  let done = false
  let line = 1
  let expressionNodes = 0

  function lookup(name) {
    for (let i = stack.length - 1; i >= 0; i--) {
      const entry = stack[i].locals.get(name)
      if (entry) return entry
    }
    throw Error('ยังไม่ได้ประกาศตัวแปร ' + name)
  }

  function pinName(pin, depth = 0, fn) {
    if (typeof pin === 'string') return pin
    return resolvePinName(String(evaluate(pin, depth + 1)), board, fn)
  }

  function evalBuiltin(fn, args, depth) {
    if (fn === 'millis') return Math.floor(performance.now() - startTime)
    if (fn === 'micros') return Math.floor((performance.now() - startTime) * 1000)
    const vals = args.map(a => evaluate(a, depth + 1))
    switch (fn) {
      case 'abs': return Math.abs(numeric(vals[0]))
      case 'min': return Math.min(numeric(vals[0]), numeric(vals[1]))
      case 'max': return Math.max(numeric(vals[0]), numeric(vals[1]))
      case 'constrain': {
        const x = numeric(vals[0])
        const lo = numeric(vals[1])
        const hi = numeric(vals[2])
        return Math.max(lo, Math.min(hi, x))
      }
      case 'map': {
        const [x, inMin, inMax, outMin, outMax] = vals.map(numeric)
        if (inMax === inMin) return outMin
        return Math.round(((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin)
      }
      case 'sqrt': return Math.sqrt(Math.max(0, numeric(vals[0])))
      case 'pow': return Math.pow(numeric(vals[0]), numeric(vals[1]))
      case 'round': return Math.round(numeric(vals[0]))
      case 'random': {
        if (vals.length === 1) return Math.floor(Math.random() * Math.max(1, numeric(vals[0])))
        const lo = numeric(vals[0])
        const hi = numeric(vals[1])
        return Math.floor(lo + Math.random() * Math.max(1, hi - lo))
      }
      case 'String': return String(vals[0] ?? '')
      case 'int': return Math.trunc(numeric(vals[0]))
      case 'float': return numeric(vals[0])
    }
    throw Error('ฟังก์ชันที่ยังไม่รองรับ ' + fn)
  }

  function runFunctionSync(fnDef, argValues, depth) {
    if (depth > 32 || stack.length > MAX_DEPTH) throw Error('เรียกฟังก์ชันซ้อนกันลึกเกินไป: ' + fnDef.name)
    const fnFrame = frame(fnDef.body, { isFunction: true })
    fnDef.params.forEach((p, idx) => {
      fnFrame.locals.set(p.name, {
        value: convert(p.dataType, argValues[idx] ?? (p.dataType === 'String' ? '' : 0)),
        type: p.dataType,
        constant: p.constant,
      })
    })
    stack.push(fnFrame)
    let retVal = fnDef.returnType === 'String' ? '' : 0
    let steps = 0

    function execSync(stmts, scopeFrame) {
      for (const s of stmts) {
        if (++steps > MAX_SYNC_STEPS) throw Error('ลูปในฟังก์ชัน ' + fnDef.name + ' ทำงานนานเกินไป')
        line = s.line ?? line
        if (s.kind === 'noop') continue
        if (s.kind === 'return') {
          retVal = s.expr ? evaluate(s.expr, depth + 1) : (fnDef.returnType === 'String' ? '' : 0)
          return 'return'
        }
        if (s.kind === 'break') return 'break'
        if (s.kind === 'continue') return 'continue'
        if (s.kind === 'if') {
          const branch = evaluate(s.cond, depth + 1) ? s.thenBody : s.elseBody
          if (branch.length) {
            const sub = frame(branch)
            stack.push(sub)
            try {
              const sig = execSync(branch, sub)
              if (sig) return sig
            } finally {
              stack.pop()
            }
          }
          continue
        }
        if (s.kind === 'while') {
          while (evaluate(s.cond, depth + 1)) {
            if (++steps > MAX_SYNC_STEPS) throw Error('ลูปในฟังก์ชัน ' + fnDef.name + ' ทำงานนานเกินไป')
            const sub = frame(s.body)
            stack.push(sub)
            let sig = null
            try { sig = execSync(s.body, sub) } finally { stack.pop() }
            if (sig === 'return') return 'return'
            if (sig === 'break') break
          }
          continue
        }
        if (s.kind === 'doWhile') {
          do {
            if (++steps > MAX_SYNC_STEPS) throw Error('ลูปในฟังก์ชัน ' + fnDef.name + ' ทำงานนานเกินไป')
            const sub = frame(s.body)
            stack.push(sub)
            let sig = null
            try { sig = execSync(s.body, sub) } finally { stack.pop() }
            if (sig === 'return') return 'return'
            if (sig === 'break') break
          } while (evaluate(s.cond, depth + 1))
          continue
        }
        if (s.kind === 'for') {
          const loopFrame = frame(s.body)
          stack.push(loopFrame)
          try {
            if (s.init) execute(s.init, loopFrame)
            while (evaluate(s.cond, depth + 1)) {
              if (++steps > MAX_SYNC_STEPS) throw Error('ลูปในฟังก์ชัน ' + fnDef.name + ' ทำงานนานเกินไป')
              const sub = frame(s.body)
              stack.push(sub)
              let sig = null
              try { sig = execSync(s.body, sub) } finally { stack.pop() }
              if (sig === 'return') return 'return'
              if (sig === 'break') break
              if (s.step) execute(s.step, loopFrame)
            }
          } finally {
            stack.pop()
          }
          continue
        }
        if (s.kind === 'callStmt') {
          const target = program.functions?.get(s.name)
          if (!target) throw Error('ไม่พบฟังก์ชัน ' + s.name)
          runFunctionSync(target, s.args.map(a => evaluate(a, depth + 1)), depth + 1)
          continue
        }
        execute(s, scopeFrame)
      }
      return null
    }

    try {
      execSync(fnDef.body, fnFrame)
    } finally {
      stack.pop()
    }
    return fnDef.returnType === 'void' ? 0 : convert(fnDef.returnType, retVal)
  }

  function evaluate(expr, depth = 0) {
    if (depth > MAX_DEPTH || ++expressionNodes > MAX_EXPRESSION_NODES) {
      throw Error('นิพจน์ซับซ้อนเกินไป')
    }
    if (expr.kind === 'lit') return expr.value
    if (expr.kind === 'var') return lookup(expr.name).value
    if (expr.kind === 'index') {
      const entry = lookup(expr.name)
      const i = Math.trunc(numeric(evaluate(expr.index, depth + 1)))
      if (!Array.isArray(entry.value) || i < 0 || i >= entry.value.length) return 0
      return entry.value[i]
    }
    if (expr.kind === 'hwRead') {
      const pin = pinName(expr.pin, depth, expr.fn)
      if (expr.fn === 'analogRead' && pin === 'GPIO36') return hardware.read('knobRead', '36')
      return hardware.read(expr.fn, pin)
    }
    if (expr.kind === 'nkpKnob') {
      const raw = Number(hardware.read('knobRead', '36')) || 0
      if (expr.args.length === 0) return raw
      if (expr.args.length === 1) {
        const maxOut = numeric(evaluate(expr.args[0], depth + 1))
        return Math.round((raw / 4095) * maxOut)
      }
      const lo = numeric(evaluate(expr.args[0], depth + 1))
      const hi = numeric(evaluate(expr.args[1], depth + 1))
      return Math.round(lo + (raw / 4095) * (hi - lo))
    }
    if (expr.kind === 'nkpAnalog') {
      const ch = Math.trunc(numeric(evaluate(expr.arg, depth + 1)))
      if (!Number.isInteger(ch) || ch < 0 || ch > 8) {
        throw Error('analog() รองรับช่อง A0–A8 (ระบุเลข 0 ถึง 8)')
      }
      const pin = portAliases['A' + ch]
      return hardware.read('analogRead', pin)
    }
    if (expr.kind === 'ultrasonicRead') {
      const trig = pinName(expr.trigPin, depth, 'ultrasonicRead')
      const echo = pinName(expr.echoPin, depth, 'ultrasonicRead')
      if (hardware.ultrasonicRead) return hardware.ultrasonicRead(trig, echo)
      return hardware.read('ultrasonicRead', trig)
    }
    if (expr.kind === 'serialRead') {
      const args = expr.args.map(a => evaluate(a, depth + 1))
      if (hardware.serialRead) return hardware.serialRead(expr.method, args)
      if (expr.method === 'read') return -1
      if (expr.method === 'readString' || expr.method === 'readStringUntil') return ''
      return 0
    }
    if (expr.kind === 'strMethod') {
      const s = String(lookup(expr.target).value ?? '')
      if (expr.method === 'length') return s.length
      if (expr.method === 'trim') return s.trim()
      if (expr.method === 'toInt') return parseInt(s, 10) || 0
      if (expr.method === 'toFloat') return parseFloat(s) || 0
      if (expr.method === 'toUpperCase') return s.toUpperCase()
      if (expr.method === 'toLowerCase') return s.toLowerCase()
      throw Error('ไม่รองรับเมธอด ' + expr.method)
    }
    if (expr.kind === 'builtin') {
      return evalBuiltin(expr.fn, expr.args, depth)
    }
    if (expr.kind === 'callExpr') {
      const fnDef = program.functions?.get(expr.name)
      if (!fnDef) throw Error('ไม่พบฟังก์ชัน ' + expr.name)
      const argValues = expr.args.map(a => evaluate(a, depth + 1))
      return runFunctionSync(fnDef, argValues, depth + 1)
    }
    if (expr.kind === 'unary') {
      const value = evaluate(expr.arg, depth + 1)
      return expr.op === '!' ? Number(!value) : -numeric(value)
    }
    if (expr.kind === 'bin') {
      const a = evaluate(expr.left, depth + 1)
      // An unneeded RHS must never perform a hardware read.
      if (expr.op === '&&' && !a) return 0
      if (expr.op === '||' && a) return 1
      const b = evaluate(expr.right, depth + 1)
      switch (expr.op) {
        case '&&':
        case '||': return Number(Boolean(b))
        case '+':
          if (typeof a === 'string' || typeof b === 'string') {
            const joined = String(a) + String(b)
            if (joined.length > 20000) throw Error('ข้อความยาวเกินไป')
            return joined
          }
          return numeric(a + b)
        case '-': return numeric(a - b)
        case '*': return numeric(a * b)
        case '/':
          if (numeric(b) === 0) throw Error('ไม่สามารถหารด้วยศูนย์')
          return numeric(a / b)
        case '%':
          if (numeric(b) === 0) throw Error('ไม่สามารถหารด้วยศูนย์')
          return numeric(a % b)
        case '<': return Number(a < b)
        case '<=': return Number(a <= b)
        case '>': return Number(a > b)
        case '>=': return Number(a >= b)
        case '==': return Number(a === b)
        case '!=': return Number(a !== b)
      }
    }
    throw Error('ไม่รองรับนิพจน์นี้')
  }

  function execute(stmt, current) {
    switch (stmt.kind) {
      case 'noop': break
      case 'exprStmt':
        evaluate(stmt.expr)
        break
      case 'declare': {
        if (current.locals.has(stmt.name)) throw Error('ประกาศตัวแปรซ้ำ ' + stmt.name)
        const value = convert(stmt.dataType, evaluate(stmt.expr))
        current.locals.set(stmt.name, { value, type: stmt.dataType, constant: stmt.constant })
        break
      }
      case 'arrayDecl': {
        if (current.locals.has(stmt.name)) throw Error('ประกาศตัวแปรซ้ำ ' + stmt.name)
        const vals = stmt.elements.map(e => convert(stmt.dataType, evaluate(e)))
        const len = stmt.sizeExpr ? Math.max(vals.length, Math.trunc(numeric(evaluate(stmt.sizeExpr)))) : vals.length
        if (len < 0 || len > 1024) throw Error('ขนาดอาร์เรย์ต้องอยู่ระหว่าง 0 ถึง 1024')
        const fillVal = stmt.dataType === 'String' ? '' : 0
        while (vals.length < len) vals.push(fillVal)
        current.locals.set(stmt.name, { value: vals, type: stmt.dataType, constant: stmt.constant, isArray: true })
        break
      }
      case 'assign': {
        const entry = lookup(stmt.name)
        if (entry.constant) throw Error('เปลี่ยนค่าคงที่ไม่ได้ ' + stmt.name)
        entry.value = convert(entry.type, evaluate(stmt.expr))
        break
      }
      case 'arrayAssign': {
        const entry = lookup(stmt.name)
        if (entry.constant) throw Error('เปลี่ยนค่าคงที่ไม่ได้ ' + stmt.name)
        const idx = Math.trunc(numeric(evaluate(stmt.index)))
        if (Array.isArray(entry.value) && idx >= 0 && idx < entry.value.length) {
          entry.value[idx] = convert(entry.type, evaluate(stmt.expr))
        }
        break
      }
      case 'if': {
        const branch = evaluate(stmt.cond) ? stmt.thenBody : stmt.elseBody
        if (branch.length) stack.push(frame(branch))
        break
      }
      case 'while':
        if (evaluate(stmt.cond)) {
          stack.push(frame(stmt.body, { loopKind: 'while', loopNode: stmt }))
        }
        break
      case 'doWhile':
        stack.push(frame(stmt.body, { loopKind: 'doWhile', loopNode: stmt }))
        break
      case 'for': {
        const loopFrame = frame(stmt.body, { loopKind: 'for', loopNode: stmt, initNames: new Set() })
        stack.push(loopFrame)
        if (stmt.init) {
          execute(stmt.init, loopFrame)
          if (stmt.init.kind === 'declare') loopFrame.initNames.add(stmt.init.name)
        }
        if (!evaluate(stmt.cond)) {
          stack.pop()
        }
        break
      }
      case 'break':
        while (stack.length > 1) {
          const popped = stack.pop()
          if (popped.loopKind) break
        }
        break
      case 'continue':
        while (stack.length > 1 && !stack[stack.length - 1].loopKind) stack.pop()
        if (stack.length > 1) {
          const top = stack[stack.length - 1]
          top.index = top.stmts.length
        }
        break
      case 'callStmt': {
        const fnDef = program.functions?.get(stmt.name)
        if (!fnDef) throw Error('ไม่พบฟังก์ชัน ' + stmt.name)
        const argValues = stmt.args.map(a => evaluate(a))
        const fnFrame = frame(fnDef.body, { isFunction: true })
        fnDef.params.forEach((p, idx) => {
          fnFrame.locals.set(p.name, {
            value: convert(p.dataType, argValues[idx] ?? (p.dataType === 'String' ? '' : 0)),
            type: p.dataType,
            constant: p.constant,
          })
        })
        stack.push(fnFrame)
        break
      }
      case 'return':
        if (stmt.expr) evaluate(stmt.expr)
        while (stack.length > 1) {
          const popped = stack.pop()
          if (popped.isFunction) break
        }
        break
      case 'mode': {
        const pin = pinName(stmt.pin)
        if (stmt.value === 'OUTPUT' && (board.pins[pin]?.startsWith('อินพุตเท่านั้น'))) {
          throw Error(pin + ' เป็นอินพุตเท่านั้น')
        }
        modes.set(pin, stmt.value)
        hardware.mode(pin, stmt.value)
        hardware.render?.()
        break
      }
      case 'write': {
        const pin = pinName(stmt.pin)
        if (modes.get(pin) !== 'OUTPUT') throw Error('ตั้ง pinMode ของ ' + pin + ' เป็น OUTPUT ก่อนใช้ digitalWrite')
        hardware.write(pin, Number(Boolean(evaluate(stmt.expr))))
        hardware.render?.()
        break
      }
      case 'pwmWrite': {
        const pin = pinName(stmt.pin)
        if (board.pins[pin]?.startsWith('อินพุตเท่านั้น')) {
          throw Error(pin + ' เป็นอินพุตเท่านั้น')
        }
        modes.set(pin, 'OUTPUT')
        const duty = Math.max(0, Math.min(255, Math.round(numeric(evaluate(stmt.expr)))))
        if (hardware.pwmWrite) hardware.pwmWrite(pin, duty)
        else {
          hardware.mode(pin, 'OUTPUT')
          hardware.write(pin, duty > 0 ? 1 : 0)
        }
        hardware.render?.()
        break
      }
      case 'servoAttach': {
        const pin = pinName(stmt.pin)
        if (!servoPins.has(pin)) throw Error('Servo รองรับพอร์ต SERVO 1–4 (GPIO23, GPIO19, GPIO18, GPIO5) เท่านั้น')
        hardware.servoAttach(stmt.name, pin)
        break
      }
      case 'servoWrite':
        hardware.servoWrite(stmt.name, Math.round(Math.max(0, Math.min(180, numeric(evaluate(stmt.expr))))))
        hardware.render?.()
        break
      case 'nkpServo': {
        const ch = Math.round(numeric(evaluate(stmt.channelExpr)))
        if (ch < 1 || ch > 4) throw Error('servo() รองรับช่อง 1 ถึง 4 เท่านั้น')
        const angle = Math.round(Math.max(0, Math.min(180, numeric(evaluate(stmt.angleExpr)))))
        hardware.nkpServo?.(ch, angle)
        hardware.render?.()
        break
      }
      case 'nkpMotor': {
        const ch = Math.round(numeric(evaluate(stmt.channelExpr)))
        if (ch < 1 || ch > 2) throw Error('motor() รองรับช่อง 1 (M1) หรือ 2 (M2) เท่านั้น')
        const pin = ch === 1 ? 'M1' : 'M2'
        const spd = Math.max(-100, Math.min(100, numeric(evaluate(stmt.speedExpr))))
        modes.set(pin, 'OUTPUT')
        if (hardware.nkpMotor) hardware.nkpMotor(ch, spd)
        else {
          hardware.mode(pin, 'OUTPUT')
          hardware.write(pin, spd !== 0 ? 1 : 0)
        }
        hardware.render?.()
        break
      }
      case 'nkpMotorStop': {
        const ch = stmt.channelExpr ? Math.round(numeric(evaluate(stmt.channelExpr))) : 0
        const targets = ch === 1 ? ['M1'] : ch === 2 ? ['M2'] : ['M1', 'M2']
        for (const pin of targets) modes.set(pin, 'OUTPUT')
        if (hardware.nkpMotorStop) hardware.nkpMotorStop(ch)
        else {
          for (const pin of targets) {
            hardware.mode(pin, 'OUTPUT')
            hardware.write(pin, 0)
          }
        }
        hardware.render?.()
        break
      }
      case 'beep': {
        const freq = numeric(evaluate(stmt.freqExpr))
        const dur = numeric(evaluate(stmt.durExpr))
        hardware.beep?.(freq, dur)
        break
      }
      case 'print': {
        const chunk = String(evaluate(stmt.expr))
        if (stmt.newline === false && hardware.printRaw) hardware.printRaw(chunk)
        else hardware.print(chunk)
        break
      }
      case 'oledPrint': hardware.oledPrint(String(evaluate(stmt.expr))); break
      case 'oledClear': hardware.oledClear(); break
      case 'nkpInit': hardware.nkpInit(); break
      case 'readWait': hardware.read('sw1', ''); break
      case 'ioWait':
        if (!hardware.ioWait()) {
          current.index--
          return 40
        }
        break
      case 'delay': return Math.max(10, Math.min(60000, numeric(evaluate(stmt.expr))))
      default: throw Error('ไม่รองรับคำสั่ง ' + stmt.kind)
    }
  }

  function advance() {
    if (done) return null
    try {
      let work = 0
      const deadline = performance.now() + 12
      for (let steps = 0; steps < MAX_STEPS; steps++) {
        if (hardware.isRunning?.() === false) {
          done = true
          return null
        }
        const current = stack[stack.length - 1]
        if (current.index === current.stmts.length) {
          if (current === globals) {
            stack.push(frame(program.setup))
          } else if (current.loopKind === 'while' || current.loopKind === 'doWhile') {
            // Discard body locals before re-testing the loop condition.
            current.locals.clear()
            line = current.loopNode.line ?? line
            if (evaluate(current.loopNode.cond)) {
              current.index = 0
              work += expressionNodes
              if (work >= MAX_EXPRESSION_NODES || performance.now() >= deadline) return 16
              continue
            }
            stack.pop()
          } else if (current.loopKind === 'for') {
            // Discard body-scoped locals while keeping `for (int i = ...)` init vars alive.
            for (const key of [...current.locals.keys()]) {
              if (!current.initNames?.has(key)) current.locals.delete(key)
            }
            line = current.loopNode.line ?? line
            if (current.loopNode.step) execute(current.loopNode.step, current)
            if (evaluate(current.loopNode.cond)) {
              current.index = 0
              work += expressionNodes
              if (work >= MAX_EXPRESSION_NODES || performance.now() >= deadline) return 16
              continue
            }
            stack.pop()
          } else {
            stack.pop()
            if (stack.length === 1) {
              if (!program.loop.length) {
                done = true
                return null
              }
              stack.push(frame(program.loop))
              return 40
            }
          }
          continue
        }
        const stmt = current.stmts[current.index++]
        line = stmt.line ?? line
        if (stack.length > MAX_DEPTH) throw Error('บล็อกคำสั่งซ้อนกันมากเกินไป')
        expressionNodes = 0
        const delay = execute(stmt, current)
        if (delay !== undefined) return delay
        work += expressionNodes
        if (work >= MAX_EXPRESSION_NODES || performance.now() >= deadline) return 16
      }
      return 16
    } catch (cause) {
      done = true
      const error = new Error('บรรทัด ' + line + ': ' + cause.message, { cause })
      error.line = line
      throw error
    }
  }

  return { advance }
}
