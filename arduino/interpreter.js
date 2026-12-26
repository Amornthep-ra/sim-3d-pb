import { getBoardAliases, nkpBoard } from '../nkp-board.js'
import { checkSensorPin, resolvePinName } from './compiler.js'

// Cooperative execution: the browser owns scheduling and can stop between slices.
const MAX_STEPS = 400
const MAX_EXPRESSION_NODES = 4096
const MAX_DEPTH = 128

function numeric(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) throw Error('ต้องใช้ค่าตัวเลขที่อยู่ในช่วงที่รองรับ')
  return n
}

// Integer ranges on the ESP32: int and long are both 32-bit, plain char is unsigned.
const INTEGERS = {
  int: n => n | 0,
  long: n => n | 0,
  short: n => n << 16 >> 16,
  byte: n => n & 0xff,
  char: n => n & 0xff,
  'signed char': n => n << 24 >> 24,
  'unsigned char': n => n & 0xff,
  'unsigned short': n => n & 0xffff,
  'unsigned int': n => n >>> 0,
  'unsigned long': n => n >>> 0,
  'long long': Math.trunc,
}

// What Serial, OLED and String show for a value of this C++ type.
function text(value, type) {
  if (typeof value !== 'number') return String(value ?? '')
  if (type === 'char') return String.fromCharCode(value)
  return type === 'float' || type === 'double' ? value.toFixed(2) : String(value)
}

function convert(type, value, from) {
  if (type === 'String') return text(value, from)
  if (type === 'bool' || type === 'boolean') return Number(Boolean(value))
  if (Object.hasOwn(INTEGERS, type)) {
    // The motor channels on PrinceBot boards have symbolic addresses rather than GPIO numbers.
    if (value === 'M1' || value === 'M2' || value === 'M3' || value === 'M4') return value
    if (type === 'char' && typeof value === 'string') return value
    return INTEGERS[type](numeric(value))
  }
  return type === 'float' ? Math.fround(numeric(value)) : numeric(value)
}

// C++ usual arithmetic conversions: anything smaller than int is promoted to int.
function commonType(...types) {
  for (const type of ['double', 'float', 'long long']) if (types.includes(type)) return type
  return types.includes('unsigned long') || types.includes('unsigned int') ? 'unsigned long' : 'int'
}

const BUILTIN_TYPES = {
  millis: 'unsigned long', micros: 'unsigned long', map: 'long', random: 'long',
  sqrt: 'double', pow: 'double', isnan: 'int', String: 'String', int: 'int', float: 'float',
}
const READ_TYPES = {
  dhtReadTemp: 'float', dhtReadHumid: 'float', ds18b20Read: 'float',
  bh1750ReadLux: 'float', sht31ReadTemp: 'float', sht31ReadHumid: 'float',
  getTemperatureC: 'float', getTemperatureF: 'float', getTempCByIndex: 'float', getTempFByIndex: 'float',
  readTemperature: 'float', readHumidity: 'float',
  parseFloat: 'float', toFloat: 'float',
  readString: 'String', readStringUntil: 'String', trim: 'String', toUpperCase: 'String', toLowerCase: 'String',
}

export function createInterpreter(program, hardware, board = nkpBoard) {
  const aliases = getBoardAliases(board)
  const servoPins = new Set(board.servoPins ?? ['GPIO23', 'GPIO19', 'GPIO18', 'GPIO5'])
  const motorChannels = board.motorChannels ?? ['M1', 'M2']
  const globals = { locals: new Map(), parent: null }
  let scope = globals
  const modes = new Map()
  const dhtInstances = new Map()
  // Drawing state of SSD1306Wire. Nothing reaches the screen before display.display().
  const oled = {}
  function resetOled() {
    Object.assign(oled, { font: 10, align: 0, color: 1, frame: [] })
  }
  resetOled()
  const startTime = performance.now()
  let done = false
  let line = 1
  let expressionNodes = 0
  let nesting = 0
  let calls = 0

  function lookup(name) {
    for (let env = scope; env; env = env.parent) {
      const entry = env.locals.get(name)
      if (entry) return entry
    }
    throw Error('ยังไม่ได้ประกาศตัวแปร ' + name)
  }

  function* pinName(pin, depth = 0, fn) {
    if (typeof pin === 'string') return pin
    return resolvePinName(String(yield* evaluate(pin, depth + 1)), board, fn)
  }

  function drawOled(method, args) {
    const [a, b, c, d, e] = args.map(value => typeof value === 'number' ? Math.trunc(value) : value)
    const draw = op => {
      oled.frame.push({ ...op, color: oled.color })
      if (oled.frame.length > 500) oled.frame.shift() // A sketch that never calls clear() draws forever.
    }
    switch (method) {
      case 'clear': oled.frame = []; break
      case 'display': hardware.oledDraw?.([{ op: 'clear' }, ...oled.frame]); break
      case 'setFont': oled.font = [10, 16, 24].includes(a) ? a : 10; break
      case 'setTextAlignment': oled.align = [0, 1, 2, 3].includes(a) ? a : 0; break
      case 'setColor': oled.color = a; break
      case 'drawString': draw({ op: 'text', x: a, y: b, text: String(c), font: oled.font, align: oled.align }); break
      case 'setPixel': draw({ op: 'rect', x: a, y: b, w: 1, h: 1, fill: true }); break
      case 'drawLine': draw({ op: 'line', x0: a, y0: b, x1: c, y1: d }); break
      case 'drawHorizontalLine': draw({ op: 'rect', x: a, y: b, w: c, h: 1, fill: true }); break
      case 'drawVerticalLine': draw({ op: 'rect', x: a, y: b, w: 1, h: c, fill: true }); break
      case 'drawRect':
      case 'fillRect': draw({ op: 'rect', x: a, y: b, w: c, h: d, fill: method === 'fillRect' }); break
      case 'drawCircle':
      case 'fillCircle': draw({ op: 'circle', x: a, y: b, r: c, fill: method === 'fillCircle' }); break
      case 'drawProgressBar': draw({ op: 'progress', x: a, y: b, w: c, h: d, value: Math.max(0, Math.min(100, e)) }); break
      case 'getStringWidth': return Math.round(String(a).length * oled.font * 0.55) // Close to ArialMT.
      case 'getWidth': return 128
      case 'getHeight': return 64
    }
    return 0
  }

  // Library objects read the same simulated sensors as the older one-line commands.
  function* objectCall(expr, depth) {
    const args = yield* argumentsOf(expr.args, depth)
    if (expr.device === 'display') {
      return drawOled(expr.method, expr.method === 'drawString' || expr.method === 'getStringWidth'
        ? [...args.slice(0, -1), text(args.at(-1), expr.args.at(-1).type)] : args)
    }
    if (expr.device === 'BH1750FVI') return expr.method === 'begin' ? 0 : numeric(hardware.read('bh1750ReadLux', ''))
    if (expr.device === 'Adafruit_SHT31') {
      if (expr.method === 'begin') return 1
      return numeric(hardware.read(expr.method === 'readTemperature' ? 'sht31ReadTemp' : 'sht31ReadHumid', ''))
    }
    const pin = yield* pinName(expr.pin, depth)
    checkSensorPin(pin, 'DS18B20', board)
    if (expr.method === 'getDeviceCount') return 1
    if (!args.length || expr.method === 'setResolution') return 0
    // One probe per bus: the library reports -127 °C for an index with no sensor.
    const celsius = args[0] === 0 ? numeric(hardware.read('ds18b20Read', pin)) : -127
    return /F/.test(expr.method) ? celsius * 1.8 + 32 : celsius
  }

  function* evalBuiltin(fn, args, depth) {
    if (fn === 'millis') return Math.floor(performance.now() - startTime)
    if (fn === 'micros') return Math.floor((performance.now() - startTime) * 1000)
    const vals = yield* argumentsOf(args, depth)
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
        // Same 32-bit integer steps as map() in the ESP32 Arduino core.
        const [x, inMin, inMax, outMin, outMax] = vals.map(value => convert('long', value))
        const run = (inMax - inMin) | 0
        if (run === 0) return outMin
        return Math.trunc(Math.imul(x - inMin, outMax - outMin) / run) + outMin
      }
      case 'sqrt': return Math.sqrt(Math.max(0, numeric(vals[0])))
      case 'pow': return Math.pow(numeric(vals[0]), numeric(vals[1]))
      case 'round': { // std::round: halves go away from zero.
        const x = numeric(vals[0])
        return Math.sign(x) * Math.round(Math.abs(x))
      }
      case 'isnan': return Number(Number.isNaN(Number(vals[0])))
      case 'random': {
        if (vals.length === 1) return Math.floor(Math.random() * Math.max(1, numeric(vals[0])))
        const lo = numeric(vals[0])
        const hi = numeric(vals[1])
        return Math.floor(lo + Math.random() * Math.max(1, hi - lo))
      }
      case 'String': return vals.length > 1 && typeof vals[0] === 'number'
        ? numeric(vals[0]).toFixed(Math.max(0, Math.min(10, Math.trunc(numeric(vals[1])))))
        : text(vals[0], args[0].type)
      case 'int': return numeric(vals[0])
      case 'float': return numeric(vals[0])
    }
    throw Error('ฟังก์ชันที่ยังไม่รองรับ ' + fn)
  }

  function* argumentsOf(args, depth) {
    const values = []
    for (const arg of args) values.push(yield* evaluate(arg, depth + 1))
    return values
  }

  // A call suspends its caller, including partially evaluated expressions.
  // Only parameters and globals are visible at the root of a function.
  function* call(node, depth) {
    const fn = program.functions?.get(node.name)
    if (!fn) throw Error('ไม่พบฟังก์ชัน ' + node.name)
    const values = yield* argumentsOf(node.args, depth)
    if (++calls > 32) throw Error('เรียกฟังก์ชันซ้อนกันลึกเกินไป: ' + node.name)
    const locals = new Map()
    fn.params.forEach((param, i) => {
      locals.set(param.name, {
        value: convert(param.dataType, values[i] ?? (param.dataType === 'String' ? '' : 0), node.args[i]?.type),
        type: param.dataType,
        constant: param.constant,
      })
    })
    const result = yield* block(fn.body, { locals, parent: globals })
    calls--
    if (fn.returnType === 'void') return 0
    return convert(fn.returnType, result?.value ?? (fn.returnType === 'String' ? '' : 0), result?.type)
  }

  // Runs after the operands were evaluated, so their types are already known.
  function typeOf(expr) {
    switch (expr.kind) {
      case 'lit': return typeof expr.value === 'string' ? 'String' : 'int'
      case 'var':
      case 'index': return lookup(expr.name).type
      case 'callExpr': return program.functions.get(expr.name).returnType
      case 'hwRead': return READ_TYPES[expr.fn] ?? 'int'
      case 'dhtMethod': return expr.method === 'read' ? 'int' : 'float'
      case 'object': return READ_TYPES[expr.method] ?? 'int'
      case 'imu': return 'float'
      case 'serialRead':
      case 'strMethod': return READ_TYPES[expr.method] ?? 'int'
      case 'unary': return expr.op === '!' ? 'int' : commonType(expr.arg.type)
      case 'builtin':
        if (expr.fn === 'round') return expr.args[0].type === 'float' ? 'float' : 'double'
        return BUILTIN_TYPES[expr.fn] ?? commonType(...expr.args.map(arg => arg.type))
      case 'bin':
        if (!['+', '-', '*', '/', '%'].includes(expr.op)) return 'int'
        if (expr.op === '+' && (expr.left.type === 'String' || expr.right.type === 'String')) return 'String'
        return commonType(expr.left.type, expr.right.type)
    }
    return 'int'
  }

  function* evaluate(expr, depth = 0) {
    const callerLine = line
    line = expr.line ?? line
    if (depth > MAX_DEPTH) throw Error('นิพจน์ซับซ้อนเกินไป')
    if (++expressionNodes > MAX_EXPRESSION_NODES) yield 16
    let value = yield* expression(expr, depth)
    // C++ types are static, so the first evaluation settles the type of this node.
    expr.type ??= typeOf(expr)
    if (typeof value === 'number') value = convert(expr.type, value)
    // On failure leave the innermost source location for advance().
    line = callerLine
    return value
  }

  function* expression(expr, depth) {
    if (expr.kind === 'lit') return expr.value
    if (expr.kind === 'var') return lookup(expr.name).value
    if (expr.kind === 'index') {
      const entry = lookup(expr.name)
      const i = Math.trunc(numeric(yield* evaluate(expr.index, depth + 1)))
      if (!Array.isArray(entry.value) || i < 0 || i >= entry.value.length) return 0
      return entry.value[i]
    }
    if (expr.kind === 'hwRead') {
      const pin = yield* pinName(expr.pin, depth, expr.fn)
      if (expr.mode) {
        modes.set(pin, expr.mode)
        hardware.mode(pin, expr.mode)
      }
      if (expr.fn === 'analogRead' && pin === 'GPIO36' && board.hasKnob !== false) {
        return hardware.read('knobRead', '36')
      }
      return hardware.read(expr.fn, pin)
    }
    if (expr.kind === 'dhtMethod') {
      const inst = dhtInstances.get(expr.name)
      if (!inst) throw Error('ยังไม่ได้ประกาศ DHT ' + expr.name)
      const vals = yield* argumentsOf(expr.args, depth)
      const cToF = c => c * 1.8 + 32
      const fToC = f => (f - 32) * 0.55555
      const calcHeatIndex = (temperature, percentHumidity, isFahrenheit) => {
        let t = isFahrenheit ? temperature : cToF(temperature)
        let hi = 0.5 * (t + 61.0 + ((t - 68.0) * 1.2) + (percentHumidity * 0.094))
        if (hi > 79) {
          hi = -42.379 + 2.04901523 * t + 10.14333127 * percentHumidity +
            -0.22475541 * t * percentHumidity +
            -0.00683783 * Math.pow(t, 2) +
            -0.05481717 * Math.pow(percentHumidity, 2) +
            0.00122874 * Math.pow(t, 2) * percentHumidity +
            0.00085282 * t * Math.pow(percentHumidity, 2) +
            -0.00000199 * Math.pow(t, 2) * Math.pow(percentHumidity, 2)
          if (percentHumidity < 13 && t >= 80.0 && t <= 112.0) {
            hi -= ((13.0 - percentHumidity) * 0.25) * Math.sqrt((17.0 - Math.abs(t - 95.0)) * 0.05882)
          } else if (percentHumidity > 85.0 && t >= 80.0 && t <= 87.0) {
            hi += ((percentHumidity - 85.0) * 0.1) * ((87.0 - t) * 0.2)
          }
        }
        return isFahrenheit ? hi : fToC(hi)
      }
      switch (expr.method) {
        case 'readTemperature': {
          const tempC = numeric(hardware.read('dhtReadTemp', inst.pin))
          return vals.length >= 1 && Boolean(vals[0]) ? cToF(tempC) : tempC
        }
        case 'readHumidity':
          return numeric(hardware.read('dhtReadHumid', inst.pin))
        case 'read':
          hardware.read('dhtReadTemp', inst.pin)
          return 1
        case 'convertCtoF':
          return cToF(numeric(vals[0]))
        case 'convertFtoC':
          return fToC(numeric(vals[0]))
        case 'computeHeatIndex': {
          if (vals.length <= 1) {
            const isF = vals.length === 1 ? Boolean(vals[0]) : true
            const t = numeric(hardware.read('dhtReadTemp', inst.pin))
            const h = numeric(hardware.read('dhtReadHumid', inst.pin))
            return calcHeatIndex(isF ? cToF(t) : t, h, isF)
          }
          const isF = vals.length >= 3 ? Boolean(vals[2]) : true
          return calcHeatIndex(numeric(vals[0]), numeric(vals[1]), isF)
        }
      }
      throw Error('ไม่รองรับ DHT.' + expr.method)
    }
    if (expr.kind === 'object') return yield* objectCall(expr, depth)
    if (expr.kind === 'imu') return numeric(hardware.read('readAngle', String(expr.axis))) - 1000
    if (expr.kind === 'nkpKnob') {
      const args = yield* argumentsOf(expr.args, depth)
      const raw = Number(hardware.read('knobRead', '36')) || 0
      if (!args.length) return raw
      if (args.length === 1) return Math.round((raw / 4095) * numeric(args[0]))
      const [lo, hi] = args.map(numeric)
      return Math.round(lo + (raw / 4095) * (hi - lo))
    }
    if (expr.kind === 'nkpAnalog') {
      const ch = Math.trunc(numeric(yield* evaluate(expr.arg, depth + 1)))
      const pin = aliases['A' + ch]
      if (!Number.isInteger(ch) || !pin) {
        throw Error(board.id === 'nkp_v2'
          ? 'analog() บน NKP_V2 รองรับช่อง A1–A7 และ A12–A14'
          : 'analog() รองรับช่อง A0–A8 (ระบุเลข 0 ถึง 8)')
      }
      return hardware.read('analogRead', pin)
    }
    if (expr.kind === 'nkpColor') {
      const ch = Math.trunc(numeric(yield* evaluate(expr.arg, depth + 1)))
      return hardware.read('readColor', String(ch))
    }
    if (expr.kind === 'nkpAngle') {
      const axis = Math.trunc(numeric(yield* evaluate(expr.arg, depth + 1)))
      return hardware.read('readAngle', String(axis))
    }
    if (expr.kind === 'ultrasonicRead') {
      const trig = yield* pinName(expr.trigPin, depth, 'ultrasonicRead')
      const echo = expr.echoPin === expr.trigPin ? trig : yield* pinName(expr.echoPin, depth, 'ultrasonicRead')
      if (hardware.ultrasonicRead) return hardware.ultrasonicRead(trig, echo)
      return hardware.read('ultrasonicRead', trig)
    }
    if (expr.kind === 'serialRead') {
      const args = (yield* argumentsOf(expr.args, depth)).map(value => text(convert('char', value), 'char'))
      if (hardware.serialRead) return hardware.serialRead(expr.method, args)
      if (expr.method === 'read') return -1
      if (expr.method === 'readString' || expr.method === 'readStringUntil') return ''
      return 0
    }
    if (expr.kind === 'strMethod') {
      const s = String(expr.expr ? text(yield* evaluate(expr.expr, depth + 1), expr.expr.type) : lookup(expr.target).value ?? '')
      if (expr.method === 'length') return s.length
      if (expr.method === 'trim') return s.trim()
      if (expr.method === 'toInt') return parseInt(s, 10) || 0
      if (expr.method === 'toFloat') return parseFloat(s) || 0
      if (expr.method === 'toUpperCase') return s.toUpperCase()
      if (expr.method === 'toLowerCase') return s.toLowerCase()
      throw Error('ไม่รองรับเมธอด ' + expr.method)
    }
    if (expr.kind === 'builtin') {
      return yield* evalBuiltin(expr.fn, expr.args, depth)
    }
    if (expr.kind === 'callExpr') return yield* call(expr, depth)
    if (expr.kind === 'unary') {
      const value = yield* evaluate(expr.arg, depth + 1)
      return expr.op === '!' ? Number(!value) : -numeric(value)
    }
    if (expr.kind === 'bin') {
      let a = yield* evaluate(expr.left, depth + 1)
      // An unneeded RHS must never perform a hardware read.
      if (expr.op === '&&' && !a) return 0
      if (expr.op === '||' && a) return 1
      let b = yield* evaluate(expr.right, depth + 1)
      const type = commonType(expr.left.type, expr.right.type)
      if (typeof a === 'string' || typeof b === 'string') {
        if (expr.op === '+' || expr.left.type === 'char') a = text(a, expr.left.type)
        if (expr.op === '+' || expr.right.type === 'char') b = text(b, expr.right.type)
      } else if (expr.op !== '&&' && expr.op !== '||') {
        a = convert(type, a)
        b = convert(type, b)
      }
      switch (expr.op) {
        case '&&':
        case '||': return Number(Boolean(b))
        case '+':
          if (typeof a === 'string' || typeof b === 'string') {
            const joined = a + b
            if (joined.length > 20000) throw Error('ข้อความยาวเกินไป')
            return joined
          }
          return numeric(a + b)
        case '-': return numeric(a - b)
        case '*': return type === 'int' || type === 'unsigned long' ? Math.imul(a, b) : numeric(a * b)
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

  function* block(stmts, env = { locals: new Map(), parent: scope }) {
    if (++nesting > MAX_DEPTH) throw Error('บล็อกคำสั่งซ้อนกันมากเกินไป')
    const previous = scope
    scope = env
    for (const stmt of stmts) {
      const signal = yield* execute(stmt)
      if (signal) {
        scope = previous
        nesting--
        return signal
      }
    }
    scope = previous
    nesting--
  }

  function* loop(stmt) {
    const previous = scope
    scope = { locals: new Map(), parent: previous }
    if (stmt.init) yield* execute(stmt.init)
    let first = stmt.kind === 'doWhile'
    while (first || (yield* evaluate(stmt.cond))) {
      first = false
      yield // Even an empty loop must give the scheduler a checkpoint.
      const signal = yield* block(stmt.body)
      if (signal?.kind === 'return') {
        scope = previous
        return signal
      }
      if (signal?.kind === 'break') break
      if (stmt.step) yield* execute(stmt.step)
    }
    scope = previous
  }

  function* execute(stmt) {
    yield
    line = stmt.line ?? line
    switch (stmt.kind) {
      case 'noop':
      case 'objectDecl': break
      case 'sequence':
        for (const part of stmt.body) yield* execute(part)
        break
      case 'exprStmt':
        yield* evaluate(stmt.expr)
        break
      case 'declare': {
        if (scope.locals.has(stmt.name)) throw Error('ประกาศตัวแปรซ้ำ ' + stmt.name)
        const value = convert(stmt.dataType, yield* evaluate(stmt.expr), stmt.expr.type)
        scope.locals.set(stmt.name, { value, type: stmt.dataType, constant: stmt.constant })
        break
      }
      case 'arrayDecl': {
        if (scope.locals.has(stmt.name)) throw Error('ประกาศตัวแปรซ้ำ ' + stmt.name)
        const vals = []
        for (const element of stmt.elements) vals.push(convert(stmt.dataType, yield* evaluate(element), element.type))
        const len = stmt.sizeExpr ? Math.max(vals.length, Math.trunc(numeric(yield* evaluate(stmt.sizeExpr)))) : vals.length
        if (len < 0 || len > 1024) throw Error('ขนาดอาร์เรย์ต้องอยู่ระหว่าง 0 ถึง 1024')
        const fillVal = stmt.dataType === 'String' ? '' : 0
        while (vals.length < len) vals.push(fillVal)
        scope.locals.set(stmt.name, { value: vals, type: stmt.dataType, constant: stmt.constant, isArray: true })
        break
      }
      case 'assign': {
        const entry = lookup(stmt.name)
        if (entry.constant) throw Error('เปลี่ยนค่าคงที่ไม่ได้ ' + stmt.name)
        entry.value = convert(entry.type, yield* evaluate(stmt.expr), stmt.expr.type)
        break
      }
      case 'arrayAssign': {
        const entry = lookup(stmt.name)
        if (entry.constant) throw Error('เปลี่ยนค่าคงที่ไม่ได้ ' + stmt.name)
        const idx = Math.trunc(numeric(yield* evaluate(stmt.index)))
        if (Array.isArray(entry.value) && idx >= 0 && idx < entry.value.length) {
          entry.value[idx] = convert(entry.type, yield* evaluate(stmt.expr), stmt.expr.type)
        }
        break
      }
      case 'if': {
        const branch = (yield* evaluate(stmt.cond)) ? stmt.thenBody : stmt.elseBody
        return yield* block(branch)
      }
      case 'while':
      case 'doWhile':
      case 'for':
        return yield* loop(stmt)
      case 'break':
      case 'continue':
        return stmt
      case 'callStmt':
        yield* call(stmt, 0)
        break
      case 'return':
        return { kind: 'return', value: stmt.expr ? yield* evaluate(stmt.expr) : undefined, type: stmt.expr?.type }
      case 'mode': {
        const pin = yield* pinName(stmt.pin)
        if (stmt.value === 'OUTPUT' && (board.pins[pin]?.startsWith('อินพุตเท่านั้น'))) {
          throw Error(pin + ' เป็นอินพุตเท่านั้น')
        }
        modes.set(pin, stmt.value)
        hardware.mode(pin, stmt.value)
        hardware.render?.()
        break
      }
      case 'write': {
        const pin = yield* pinName(stmt.pin)
        if (stmt.setMode) {
          if (board.pins[pin]?.startsWith('อินพุตเท่านั้น')) throw Error(pin + ' เป็นอินพุตเท่านั้น')
          modes.set(pin, 'OUTPUT')
          hardware.mode(pin, 'OUTPUT')
        }
        if (modes.get(pin) !== 'OUTPUT') throw Error('ตั้ง pinMode ของ ' + pin + ' เป็น OUTPUT ก่อนใช้ digitalWrite')
        hardware.write(pin, Number(Boolean(yield* evaluate(stmt.expr))))
        hardware.render?.()
        break
      }
      case 'pwmWrite': {
        const pin = yield* pinName(stmt.pin)
        if (board.pins[pin]?.startsWith('อินพุตเท่านั้น')) {
          throw Error(pin + ' เป็นอินพุตเท่านั้น')
        }
        modes.set(pin, 'OUTPUT')
        const duty = Math.max(0, Math.min(255, convert('int', yield* evaluate(stmt.expr))))
        if (hardware.pwmWrite) hardware.pwmWrite(pin, duty)
        else {
          hardware.mode(pin, 'OUTPUT')
          hardware.write(pin, duty > 0 ? 1 : 0)
        }
        hardware.render?.()
        break
      }
      case 'servoAttach': {
        const pin = yield* pinName(stmt.pin)
        if (!servoPins.has(pin)) {
          throw Error(`Servo รองรับพอร์ต SERVO 1–${servoPins.size} (${[...servoPins].join(', ')}) เท่านั้น`)
        }
        hardware.servoAttach(stmt.name, pin)
        break
      }
      case 'servoWrite':
        hardware.servoWrite(stmt.name, Math.max(0, Math.min(180, convert('int', yield* evaluate(stmt.expr)))))
        hardware.render?.()
        break
      case 'dhtDecl': {
        const pin = yield* pinName(stmt.pin, 0, 'DHT')
        checkSensorPin(pin, 'DHT', board)
        const sensorType = convert('int', yield* evaluate(stmt.sensorType), stmt.sensorType.type)
        dhtInstances.set(stmt.name, { pin, sensorType, began: false })
        break
      }
      case 'dhtBegin': {
        const inst = dhtInstances.get(stmt.name)
        if (!inst) throw Error('ยังไม่ได้ประกาศ DHT ' + stmt.name)
        if (stmt.args?.length) yield* argumentsOf(stmt.args, 0)
        inst.began = true
        modes.set(inst.pin, 'INPUT_PULLUP')
        hardware.mode(inst.pin, 'INPUT_PULLUP')
        hardware.render?.()
        break
      }
      case 'nkpServo': {
        const ch = Math.round(numeric(yield* evaluate(stmt.channelExpr)))
        if (ch < 1 || ch > servoPins.size) throw Error(`servo() รองรับช่อง 1 ถึง ${servoPins.size} เท่านั้น`)
        const angle = Math.max(0, Math.min(180, convert('int', yield* evaluate(stmt.angleExpr))))
        hardware.nkpServo?.(ch, angle)
        hardware.render?.()
        break
      }
      case 'nkpMotor': {
        const ch = Math.round(numeric(yield* evaluate(stmt.channelExpr)))
        if (ch < 1 || ch > motorChannels.length) {
          throw Error(`motor() รองรับช่อง 1 ถึง ${motorChannels.length} (${motorChannels.join(', ')}) เท่านั้น`)
        }
        const pin = motorChannels[ch - 1]
        const direction = stmt.dirExpr ? numeric(yield* evaluate(stmt.dirExpr)) : 0
        let spd = Math.max(-100, Math.min(100, numeric(yield* evaluate(stmt.speedExpr))))
        // motor(channel, direction, speed): 1 = forward, 2 = backward, anything else stops.
        if (stmt.dirExpr) spd = direction === 1 ? Math.abs(spd) : direction === 2 ? -Math.abs(spd) : 0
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
        const ch = stmt.channelExpr ? Math.round(numeric(yield* evaluate(stmt.channelExpr))) : 0
        const targets = ch >= 1 && ch <= motorChannels.length ? [motorChannels[ch - 1]] : motorChannels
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
        const freq = numeric(yield* evaluate(stmt.freqExpr))
        const dur = numeric(yield* evaluate(stmt.durExpr))
        hardware.beep?.(freq, dur)
        if (stmt.wait) yield Math.max(10, Math.min(60000, dur))
        break
      }
      case 'print': {
        const chunk = text(yield* evaluate(stmt.expr), stmt.expr.type)
        if (stmt.newline === false && hardware.printRaw) hardware.printRaw(chunk)
        else hardware.print(chunk)
        break
      }
      case 'oledPrint': hardware.oledPrint(text(yield* evaluate(stmt.expr), stmt.expr.type)); break
      case 'oledClear': hardware.oledClear(); break
      case 'nkpInit':
        resetOled()
        hardware.nkpInit()
        break
      case 'readWait': hardware.read('sw1', ''); break
      case 'ioWait':
        while (!hardware.ioWait()) yield 40
        resetOled() // wait() leaves a blank screen and the 10 pt font.
        break
      case 'delay':
        yield Math.max(10, Math.min(60000, numeric(yield* evaluate(stmt.expr))))
        break
      default: throw Error('ไม่รองรับคำสั่ง ' + stmt.kind)
    }
  }

  function* run() {
    yield* block(program.globals, globals)
    yield* block(program.setup)
    while (program.loop.length) {
      yield 40
      yield* block(program.loop)
    }
  }

  const execution = run()
  function advance() {
    if (done) return null
    try {
      expressionNodes = 0
      const deadline = performance.now() + 12
      for (let steps = 0; steps < MAX_STEPS; steps++) {
        if (hardware.isRunning?.() === false) {
          done = true
          return null
        }
        const next = execution.next()
        if (next.done) {
          done = true
          return null
        }
        if (next.value !== undefined) return next.value
        if (performance.now() >= deadline) return 16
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
