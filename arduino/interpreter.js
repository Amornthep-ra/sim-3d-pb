import { nkpBoard, portAliases } from '../nkp-board.js'
import { resolvePinName } from './compiler.js'

// Cooperative execution: the browser owns scheduling and can stop between slices.
const MAX_STEPS = 400
const MAX_EXPRESSION_NODES = 4096
const MAX_DEPTH = 128
const servoPins = new Set([portAliases.SERVO1, portAliases.SERVO2, portAliases.SERVO3, portAliases.SERVO4])

function numeric(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) throw Error('ต้องใช้ค่าตัวเลขที่อยู่ในช่วงที่รองรับ')
  return n
}

function convert(type, value) {
  if (type === 'bool') return Number(Boolean(value))
  // The motor channels on NKP_ONE have symbolic addresses rather than GPIO numbers.
  if (type === 'int' || type === 'long') {
    if (value === 'M1' || value === 'M2') return value
    return Math.trunc(numeric(value))
  }
  return numeric(value)
}

function frame(stmts) {
  return { stmts, index: 0, locals: new Map() }
}

export function createInterpreter(program, hardware, board = nkpBoard) {
  const globals = frame(program.globals)
  const stack = [globals]
  const modes = new Map()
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

  function evaluate(expr, depth = 0) {
    if (depth > MAX_DEPTH || ++expressionNodes > MAX_EXPRESSION_NODES) {
      throw Error('นิพจน์ซับซ้อนเกินไป')
    }
    if (expr.kind === 'lit') return expr.value
    if (expr.kind === 'var') return lookup(expr.name).value
    if (expr.kind === 'hwRead') {
      const pin = pinName(expr.pin, depth, expr.fn)
      if (expr.fn === 'analogRead' && pin === 'GPIO36') return hardware.read('knobRead', '36')
      return hardware.read(expr.fn, pin)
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
      case 'declare': {
        if (current.locals.has(stmt.name)) throw Error('ประกาศตัวแปรซ้ำ ' + stmt.name)
        const value = convert(stmt.dataType, evaluate(stmt.expr))
        current.locals.set(stmt.name, { value, type:stmt.dataType, constant:stmt.constant })
        break
      }
      case 'assign': {
        const entry = lookup(stmt.name)
        if (entry.constant) throw Error('เปลี่ยนค่าคงที่ไม่ได้ ' + stmt.name)
        entry.value = convert(entry.type, evaluate(stmt.expr))
        break
      }
      case 'if': {
        const branch = evaluate(stmt.cond) ? stmt.thenBody : stmt.elseBody
        if (branch.length) stack.push(frame(branch))
        break
      }
      case 'while':
        if (evaluate(stmt.cond)) {
          // Revisit the test in the enclosing scope after discarding the body's locals.
          current.index--
          stack.push(frame(stmt.body))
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
      case 'print': hardware.print(String(evaluate(stmt.expr))); break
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
