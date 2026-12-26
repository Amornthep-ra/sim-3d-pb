import { getBoardAliases, nkpBoard } from '../nkp-board.js'

const dataTypes = new Set(['int', 'float', 'long', 'double', 'bool', 'boolean', 'byte', 'char', 'short', 'String'])
const typeModifiers = new Set(['unsigned', 'signed', 'static'])
const unsignedTypes = new Set(['int', 'long', 'short', 'char'])
const modes = new Set(['OUTPUT', 'INPUT', 'INPUT_PULLUP'])
const levels = new Map([['HIGH', 1], ['LOW', 0], ['true', 1], ['false', 0]])
const dhtTypes = new Map([
  ['DHT11', 11],
  ['DHT12', 12],
  ['DHT21', 21],
  ['DHT22', 22],
  ['AM2301', 21],
  ['AM2302', 22],
  ['RHT03', 22],
])
const dhtReadMethods = new Map([
  ['readTemperature', [0, 2]],
  ['readHumidity', [0, 1]],
  ['read', [0, 1]],
  ['convertCtoF', [1, 1]],
  ['convertFtoC', [1, 1]],
  ['computeHeatIndex', [0, 3]],
])
const allowedIncludes = new Set(['Servo', 'NKP_ONE', 'NKP_V2', 'DHT', 'DHT_U', 'Adafruit_Sensor', 'DallasTemperature', 'OneWire', 'Arduino',
  'BH1750FVI', 'Adafruit_SHT31', 'Wire', 'NKP_ONE_IMU', 'NKP_ONE_TurnPID'])
// Objects of the libraries PBIDE ships for NKP_ONE: method → [min, max] argument count.
const objectMethods = {
  OneWire: {},
  DallasTemperature: {
    begin: [0, 0], requestTemperatures: [0, 0], getDeviceCount: [0, 0], setResolution: [1, 1],
    getTemperatureC: [1, 1], getTemperatureF: [1, 1], getTempCByIndex: [1, 1], getTempFByIndex: [1, 1],
  },
  BH1750FVI: { begin: [0, 0], GetLightIntensity: [0, 0] },
  Adafruit_SHT31: { begin: [0, 1], readTemperature: [0, 0], readHumidity: [0, 0] },
  // NKP_ONE.h declares the OLED itself: SSD1306Wire display.
  display: {
    clear: [0, 0], display: [0, 0], setFont: [1, 1], setTextAlignment: [1, 1], setColor: [1, 1],
    drawString: [3, 3], setPixel: [2, 2], drawLine: [4, 4], drawHorizontalLine: [3, 3], drawVerticalLine: [3, 3],
    drawRect: [4, 4], fillRect: [4, 4], drawCircle: [3, 3], fillCircle: [3, 3], drawProgressBar: [5, 5],
    getStringWidth: [1, 1], getWidth: [0, 0], getHeight: [0, 0],
  },
}
const displayConstants = new Map(Object.entries({
  ArialMT_Plain_10: 10, ArialMT_Plain_16: 16, ArialMT_Plain_24: 24,
  BLACK: 0, WHITE: 1, INVERSE: 2,
  TEXT_ALIGN_LEFT: 0, TEXT_ALIGN_RIGHT: 1, TEXT_ALIGN_CENTER: 2, TEXT_ALIGN_CENTER_BOTH: 3,
}))
const imuAxes = new Map([['getPitch', 0], ['getRoll', 1], ['getYaw', 2], ['getContinuousYaw', 2]])
const imuSetup = new Set(['initIMU', 'updateIMU', 'updateIMU_fine_offset_Yaw', 'resetGyro', 'resetContinuousYaw'])
// fd/bk/sl/sr(speed): direction of M1 and M2, 1 = forward, 2 = backward.
const driveCommands = { fd: [1, 1], bk: [2, 2], sl: [2, 1], sr: [1, 2] }
const serialReadMethods = new Map([
  ['available', 0],
  ['read', 0],
  ['readString', 0],
  ['readStringUntil', 1],
  ['parseInt', 0],
  ['parseFloat', 0],
])
const stringMethods = new Set(['length', 'trim', 'toInt', 'toFloat', 'toUpperCase', 'toLowerCase'])
const builtinArities = new Map([
  ['millis', [0, 0]],
  ['micros', [0, 0]],
  ['abs', [1, 1]],
  ['min', [2, 2]],
  ['max', [2, 2]],
  ['constrain', [3, 3]],
  ['map', [5, 5]],
  ['sqrt', [1, 1]],
  ['pow', [2, 2]],
  ['round', [1, 1]],
  ['isnan', [1, 1]],
  ['random', [1, 2]],
  ['String', [1, 2]],
  ['int', [1, 1]],
  ['float', [1, 1]],
])
const compoundOps = new Map([['+=', '+'], ['-=', '-'], ['*=', '*'], ['/=', '/'], ['%=', '%']])
const precedence = new Map([
  ['||', 1], ['&&', 2], ['==', 3], ['!=', 3],
  ['<', 4], ['>', 4], ['<=', 4], ['>=', 4],
  ['+', 5], ['-', 5], ['*', 6], ['/', 6], ['%', 6],
])

export function resolvePinName(raw, board = nkpBoard, fn) {
  const aliases = getBoardAliases(board)
  const name = Object.hasOwn(aliases, raw) ? aliases[raw]
    : /^\d+$/.test(raw) ? board.prefix + Number(raw) : String(raw)
  if (name === 'GND' || name === '5V') throw Error(name + ' เป็นขาไฟเลี้ยง ใช้เป็น GPIO ไม่ได้')
  const buttonPin = board.buttonPin ?? 'GPIO15'
  if (!Object.hasOwn(board.pins, name) &&
      !(fn === 'digitalRead' && (name === buttonPin || name === 'GPIO0')) &&
      !(fn === 'analogRead' && name === 'GPIO36')) {
    throw Error('ไม่พบพิน ' + raw)
  }
  return name
}

const isInputOnly = (pin, board) => board.pins[pin]?.startsWith('อินพุตเท่านั้น')

// DHT and DS18B20 drive the data line themselves, so an input-only GPIO can never work.
export function checkSensorPin(pin, device, board = nkpBoard) {
  if (isInputOnly(pin, board)) {
    throw Error(`${device} ใช้ขา ${pin} ไม่ได้ (${pin} เป็นอินพุตเท่านั้น ต้องใช้ขา GPIO ที่เป็น I/O ได้ เช่น A5/33, A2/32, A4/25, A6/27, A7/26, A8/13)`)
  }
}

function fail(line, message) {
  const error = new SyntaxError(`บรรทัด ${line}: ${message}`)
  error.line = line
  throw error
}

function tokenize(code) {
  if (code.length > 20000) fail(1, 'โค้ดต้องมีความยาวไม่เกิน 20,000 ตัวอักษร')
  const source = code.replace(/\r\n?/g, '\n')
  const tokens = []
  const pattern = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'|#[ \t]*(?:include|define)\b|\+\+|--|\+=|-=|\*=|\/=|%=|<=|>=|==|!=|&&|\|\||::|0[xX][\da-fA-F]+|\d+(?:\.\d+)?|[A-Za-z_]\w*|[{}()[\];,=<>!+\-*/%.&]/gy
  let line = 1
  for (let pos = 0; pos < source.length;) {
    pattern.lastIndex = pos
    const match = pattern.exec(source)
    if (!match) fail(line, 'ไวยากรณ์ไม่ถูกต้องใกล้ ' + source.slice(pos, pos + 18))
    const raw = match[0]
    pos = pattern.lastIndex
    if (/^\s|^\/[/\*]/.test(raw)) {
      line += raw.split('\n').length - 1
    } else if (raw.startsWith('"')) {
      let value
      try { value = JSON.parse(raw) } catch { fail(line, 'ข้อความมีอักขระหลีกไม่ถูกต้อง') }
      tokens.push({ kind: 'string', value, line })
    } else if (raw.startsWith("'")) {
      const inner = raw.slice(1, -1)
      let value
      try { value = JSON.parse('"' + inner.replace(/"/g, '\\"') + '"') } catch { fail(line, 'อักขระไม่ถูกต้อง') }
      // Like C++, 'A' is the number 65. Non-ASCII does not fit a char, so keep it as text.
      const code = value.charCodeAt(0)
      tokens.push(code < 128 ? { kind: 'number', value: code, type: 'char', line } : { kind: 'string', value, line })
    } else if (/^\d/.test(raw)) {
      const value = Number(raw)
      if (!Number.isFinite(value)) fail(line, 'ตัวเลขเกินช่วงที่รองรับ')
      const type = raw.includes('.') ? 'double'
        : value <= 0x7fffffff ? 'int'
        : /^0x/i.test(raw) && value <= 0xffffffff ? 'unsigned long' : 'long long'
      tokens.push({ kind: 'number', value, type, line })
    } else if (raw.startsWith('#')) {
      if (tokens.at(-1)?.line === line) fail(line, 'ให้ขึ้นบรรทัดใหม่ก่อน #')
      tokens.push({ kind: 'directive', value: raw.replace(/[ \t]/g, ''), line })
    } else {
      tokens.push({ kind: /^[A-Za-z_]/.test(raw) ? 'id' : 'symbol', value: raw, line })
    }
  }
  tokens.push({ kind: 'end', value: 'จบโค้ด', line })
  return tokens
}

export function compile(code, board = nkpBoard) {
  const tokens = tokenize(code)
  // includes, names and uses are for arduino/pbide.js, which checks the sketch against PBIDE.
  const program = { globals: [], functions: new Map(), includes: new Map(), names: [], uses: [] }
  const scopes = [new Map()]
  const servos = new Set()
  const dhts = new Set()
  const objects = new Map() // name → { type, pin? }
  const defines = new Map()
  let index = 0
  let loopDepth = 0
  // A sketch may define its own helper with the name of a built-in command; C++ calls the helper.
  const ownFunctions = new Set()
  for (let i = 0, nesting = 0; i < tokens.length - 2; i++) {
    if (tokens[i].kind === 'symbol' && tokens[i].value === '{') nesting++
    else if (tokens[i].kind === 'symbol' && tokens[i].value === '}') nesting--
    else if (!nesting && tokens[i].kind === 'id' && (tokens[i].value === 'void' || dataTypes.has(tokens[i].value)) &&
      tokens[i + 1].kind === 'id' && tokens[i + 2].kind === 'symbol' && tokens[i + 2].value === '(') ownFunctions.add(tokens[i + 1].value)
  }
  // Built-in names the sketch uses. args is undefined for a name that is not called.
  const use = (name, line, args) => { program.uses.push({ name, line, args: args?.length }) }
  const declareName = (name, line, kind = 'variable') => { program.names.push({ name, line, kind }) }
  const peek = (offset = 0) => tokens[index + offset] ?? tokens[tokens.length - 1]
  const at = value => peek().kind !== 'string' && peek().value === value
  function take(value) {
    if (!at(value)) return false
    index++
    return true
  }
  function expect(value) {
    if (take(value)) return
    const last = tokens[index - 1]
    const line = value === ';' && last ? last.line : peek().line
    fail(line, `คาดหวัง '${value}' แต่พบ '${peek().value}'`)
  }
  function id() {
    if (peek().kind !== 'id') fail(peek().line, 'ต้องระบุชื่อ')
    return tokens[index++].value
  }
  function lookup(name, line) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) return scopes[i].get(name)
    }
    fail(line, 'ยังไม่ได้ประกาศตัวแปร ' + name)
  }
  const declared = name => scopes.some(scope => scope.has(name))
  const aliases = getBoardAliases(board)
  const boardServoPins = new Set(board.servoPins ?? ['GPIO23', 'GPIO19', 'GPIO18', 'GPIO5'])
  const boardMotorPins = new Set(board.motorChannels ?? ['M1', 'M2'])
  function pinValue(name) {
    const pin = Object.hasOwn(aliases, name) ? aliases[name] : name
    if (/^GPIO\d+$/.test(pin)) return Number(pin.slice(4))
    if (boardMotorPins.has(pin)) return pin
  }
  function freshName() {
    const { line } = peek()
    const name = id()
    if (defines.has(name) || scopes.at(-1).has(name) || servos.has(name) || dhts.has(name) || objects.has(name) ||
        (scopes.length === 1 && program.functions.has(name))) {
      fail(line, 'ประกาศชื่อซ้ำ ' + name)
    }
    if (pinValue(name) !== undefined || levels.has(name) || dhtTypes.has(name) || modes.has(name) ||
        dataTypes.has(name) || typeModifiers.has(name) ||
        ['void', 'setup', 'loop', 'if', 'else', 'while', 'for', 'do', 'break', 'continue', 'return',
          'const', 'Servo', 'DHT', 'Serial', 'OLED', 'oled', 'OneWire', 'DallasTemperature', 'BH1750FVI', 'Adafruit_SHT31'].includes(name)) {
      fail(line, 'ไม่สามารถใช้ชื่อนี้เป็นตัวแปร ' + name)
    }
    return name
  }
  function pinFor(expr, fn, line) {
    if (expr.kind !== 'lit') return expr
    let pin
    try { pin = resolvePinName(expr.value, board, fn) } catch (err) { fail(line, err.message) }
    if (fn === 'attach' && !boardServoPins.has(pin)) {
      fail(line, `Servo รองรับพอร์ต SERVO 1–${boardServoPins.size} เท่านั้น`)
    }
    return pin
  }
  function sensorPin(expr, device, line) {
    const pin = pinFor(expr, device, line)
    try { checkSensorPin(pin, device, board) } catch (err) { fail(line, err.message) }
    return pin
  }
  function objectCall(name, line) {
    const { type, pin } = objects.get(name) ?? { type: 'display' }
    if (type === 'display') use(name, line)
    const method = id()
    const args = argumentsList()
    if (!Object.hasOwn(objectMethods[type], method)) fail(line, 'ไม่รองรับ ' + name + '.' + method)
    arityRange(name + '.' + method, args, ...objectMethods[type][method], line)
    return { kind: 'object', device: type, method, args, pin, line }
  }
  const isObject = name => objects.has(name) || (name === 'display' && !declared(name))
  function argumentsList() {
    expect('(')
    const args = []
    if (!at(')')) {
      do { args.push(expression()) } while (take(','))
    }
    expect(')')
    return args
  }
  function arity(fn, args, count, line) {
    if (args.length !== count) fail(line, `${fn} ต้องระบุพารามิเตอร์ ${count} ค่า`)
  }
  function arityRange(fn, args, min, max, line) {
    if (args.length < min || args.length > max) {
      fail(line, min === max
        ? `${fn} ต้องระบุพารามิเตอร์ ${min} ค่า`
        : `${fn} ต้องระบุพารามิเตอร์ ${min} ถึง ${max} ค่า`)
    }
  }
  function isTypeStart(offset = 0) {
    let i = offset
    if (peek(i).kind === 'id' && peek(i).value === 'const') i++
    while (peek(i).kind === 'id' && typeModifiers.has(peek(i).value)) i++
    if (peek(i).kind !== 'id') return false
    const typeTok = peek(i).value
    if (!dataTypes.has(typeTok)) return false
    // Distinguish cast like `int(x)` / `String(x)` from declaration `int x`
    return peek(i + 1).kind === 'id'
  }
  function readTypeName() {
    const modifiers = []
    while (peek().kind === 'id' && typeModifiers.has(peek().value)) modifiers.push(id())
    const name = id()
    if (modifiers.includes('unsigned') && unsignedTypes.has(name)) return 'unsigned ' + name
    if (modifiers.includes('signed') && name === 'char') return 'signed char'
    return name
  }
  function readDataType(line) {
    const dataType = readTypeName()
    if (!dataTypes.has(dataType.split(' ').at(-1))) fail(line, 'ชนิดตัวแปรที่ยังไม่รองรับ ' + dataType)
    return dataType
  }

  function primary() {
    let node = atom()
    // A String result can be used directly, e.g. Serial.readString().toInt()
    while (at('.')) {
      const { line } = tokens[index++]
      const method = id()
      const args = argumentsList()
      if (!stringMethods.has(method)) fail(line, 'ไม่รองรับเมธอด .' + method)
      arity(method, args, 0, line)
      node = { kind: 'strMethod', expr: node, method, args, line }
    }
    return node
  }

  function atom() {
    const { kind, value, type, line } = peek()
    if (kind === 'number' || kind === 'string') {
      index++
      return { kind: 'lit', value, type, line }
    }
    if (take('(')) {
      const node = expression()
      expect(')')
      return node
    }
    if (take('!') || take('-') || take('+')) {
      const arg = expression(7)
      return value === '+' ? arg : { kind: 'unary', op: value, arg, line }
    }
    if (kind !== 'id') fail(line, 'ไม่สามารถอ่านนิพจน์ใกล้ ' + value)
    const name = id()
    if (name === 'Serial' && take('.')) {
      const method = id()
      const args = argumentsList()
      if (!serialReadMethods.has(method)) fail(line, 'ไม่รองรับ Serial.' + method + ' ในนิพจน์')
      arity('Serial.' + method, args, serialReadMethods.get(method), line)
      return { kind: 'serialRead', method, args, line }
    }
    if (at('(')) {
      const args = argumentsList()
      if (ownFunctions.has(name)) return { kind: 'callExpr', name, args, line }
      use(name, line, args)
      if (name === '_Knob') {
        arity(name, args, 0, line)
        return { kind: 'hwRead', fn: 'knobRead', pin: '', line }
      }
      if (name === 'in' || name === 'in_pullup') {
        arity(name, args, 1, line)
        return { kind: 'hwRead', fn: 'digitalRead', pin: pinFor(args[0], 'digitalRead', line), mode: name === 'in' ? 'INPUT' : 'INPUT_PULLUP', line }
      }
      if (imuAxes.has(name)) {
        arity(name, args, 0, line)
        return { kind: 'imu', axis: imuAxes.get(name), line }
      }
      if (['SW1', 'sw1', 'buttonRead', 'knobRead', 'bh1750Begin', 'sht31Begin', 'bh1750ReadLux', 'sht31ReadTemp', 'sht31ReadHumid'].includes(name)) {
        arity(name, args, 0, line)
        return { kind: 'hwRead', fn: name, pin: '', line }
      }
      if (name === 'knob') {
        arityRange(name, args, 0, 2, line)
        return { kind: 'nkpKnob', args, line }
      }
      if (name === 'analog') {
        arity(name, args, 1, line)
        return { kind: 'nkpAnalog', arg: args[0], line }
      }
      if (name === 'readline') {
        arity(name, args, 0, line)
        return { kind: 'hwRead', fn: 'readLine', pin: '', line }
      }
      if (name === 'Read_Color_TCS') {
        arity(name, args, 1, line)
        return { kind: 'nkpColor', arg: args[0], line }
      }
      if (name === 'Read_angle') {
        arity(name, args, 1, line)
        return { kind: 'nkpAngle', arg: args[0], line }
      }
      if (name === 'ultrasonicRead' || name === 'readDistance') {
        arityRange(name, args, name === 'readDistance' ? 2 : 1, 2, line)
        const trigPin = pinFor(args[0], name, line)
        const echoPin = args.length >= 2 ? pinFor(args[1], name, line) : trigPin
        return { kind: 'ultrasonicRead', trigPin, echoPin, line }
      }
      if (['digitalRead', 'analogRead', 'dhtReadTemp', 'dhtReadHumid', 'ds18b20Read'].includes(name)) {
        arity(name, args, 1, line)
        const pin = pinFor(args[0], name, line)
        const fn = board.hasKnob !== false && name === 'analogRead' && pin === 'GPIO36' ? 'knobRead' : name
        return { kind: 'hwRead', fn, pin, line }
      }
      if (builtinArities.has(name)) {
        const [min, max] = builtinArities.get(name)
        arityRange(name, args, min, max, line)
        return { kind: 'builtin', fn: name, args, line }
      }
      // Validated against program.functions after all top-level functions are parsed.
      return { kind: 'callExpr', name, args, line }
    }
    if (take('.')) {
      if (dhts.has(name)) {
        const method = id()
        const args = argumentsList()
        if (!dhtReadMethods.has(method)) fail(line, 'ไม่รองรับ DHT.' + method + ' ในนิพจน์')
        const [min, max] = dhtReadMethods.get(method)
        arityRange(name + '.' + method, args, min, max, line)
        return { kind: 'dhtMethod', name, method, args, line }
      }
      if (isObject(name)) return objectCall(name, line)
      lookup(name, line)
      const method = id()
      const args = argumentsList()
      if (!stringMethods.has(method)) fail(line, 'ไม่รองรับเมธอด ' + name + '.' + method)
      arity(name + '.' + method, args, 0, line)
      return { kind: 'strMethod', target: name, method, args, line }
    }
    if (take('[')) {
      lookup(name, line)
      const idx = expression()
      expect(']')
      return { kind: 'index', name, index: idx, line }
    }
    if (defines.has(name)) return { kind: 'lit', ...defines.get(name), line }
    if (levels.has(name)) return { kind: 'lit', value: levels.get(name), line }
    if (dhtTypes.has(name)) use(name, line)
    if (dhtTypes.has(name)) return { kind: 'lit', value: dhtTypes.get(name), type: 'int', line }
    const pin = pinValue(name)
    if (pin !== undefined) {
      use(name, line)
      return { kind: 'lit', value: pin, line }
    }
    if (displayConstants.has(name) && !declared(name)) return { kind: 'lit', value: displayConstants.get(name), type: 'int', line }
    lookup(name, line)
    return { kind: 'var', name, line }
  }

  // Bound both parser recursion and long flat chains before recursive evaluation.
  let depth = 0
  function expression(min = 1) {
    if (++depth > 96) fail(peek().line, 'นิพจน์ซ้อนกันมากเกินไป')
    let left = primary()
    let count = 0
    while (peek().kind === 'symbol' && precedence.get(peek().value) >= min) {
      const { value: op, line } = tokens[index++]
      if (++count > 128) fail(line, 'นิพจน์ยาวเกินไป')
      left = { kind: 'bin', op, left, right: expression(precedence.get(op) + 1), line }
    }
    depth--
    return left
  }

  function declaration(expectSemicolon = true) {
    const { line } = peek()
    const constant = take('const')
    const dataType = readDataType(line)
    const name = freshName()
    if (scopes.length === 1) declareName(name, line)
    if (take('[')) {
      const sizeExpr = at(']') ? null : expression()
      expect(']')
      const elements = []
      if (take('=')) {
        expect('{')
        if (!at('}')) {
          do { elements.push(expression()) } while (take(','))
        }
        expect('}')
      } else if (constant) {
        fail(line, 'ต้องกำหนดค่าเริ่มต้นให้ const ' + name)
      }
      if (expectSemicolon) expect(';')
      scopes.at(-1).set(name, { constant, isArray: true })
      return { kind: 'arrayDecl', dataType, constant, name, sizeExpr, elements, line }
    }
    const initialized = take('=')
    if (constant && !initialized) fail(line, 'ต้องกำหนดค่าเริ่มต้นให้ const ' + name)
    const defaultVal = dataType === 'String' ? '' : 0
    const expr = initialized ? expression() : { kind: 'lit', value: defaultVal, line }
    if (expectSemicolon) expect(';')
    scopes.at(-1).set(name, { constant })
    return { kind: 'declare', dataType, constant, name, expr, line }
  }

  function ensureMutable(name, line) {
    if (defines.has(name) || lookup(name, line).constant) {
      fail(line, 'แก้ไขค่าคงที่ไม่ได้ ' + name)
    }
  }

  function assignOrStep(expectSemicolon = true) {
    const { line } = peek()
    // Statement-only prefix ++x / --x (never allowed inside expressions)
    if (take('++') || take('--')) {
      const op = tokens[index - 1].value === '++' ? '+' : '-'
      const name = id()
      ensureMutable(name, line)
      if (expectSemicolon) expect(';')
      return {
        kind: 'assign',
        name,
        expr: { kind: 'bin', op, left: { kind: 'var', name, line }, right: { kind: 'lit', value: 1, line }, line },
        line,
      }
    }
    const name = id()
    if (take('[')) {
      ensureMutable(name, line)
      const idx = expression()
      expect(']')
      if (take('=')) {
        const expr = expression()
        if (expectSemicolon) expect(';')
        return { kind: 'arrayAssign', name, index: idx, expr, line }
      }
      if (peek().kind === 'symbol' && compoundOps.has(peek().value)) {
        const op = compoundOps.get(tokens[index++].value)
        const rhs = expression()
        if (expectSemicolon) expect(';')
        return {
          kind: 'arrayAssign',
          name,
          index: idx,
          expr: { kind: 'bin', op, left: { kind: 'index', name, index: idx, line }, right: rhs, line },
          line,
        }
      }
      fail(line, 'คาดหวังเครื่องหมายกำหนดค่าให้สมาชิกอาร์เรย์ ' + name)
    }
    if (take('=')) {
      ensureMutable(name, line)
      const expr = expression()
      if (expectSemicolon) expect(';')
      return { kind: 'assign', name, expr, line }
    }
    if (peek().kind === 'symbol' && compoundOps.has(peek().value)) {
      ensureMutable(name, line)
      const op = compoundOps.get(tokens[index++].value)
      const rhs = expression()
      if (expectSemicolon) expect(';')
      return {
        kind: 'assign',
        name,
        expr: { kind: 'bin', op, left: { kind: 'var', name, line }, right: rhs, line },
        line,
      }
    }
    if (take('++') || take('--')) {
      ensureMutable(name, line)
      const op = tokens[index - 1].value === '++' ? '+' : '-'
      if (expectSemicolon) expect(';')
      return {
        kind: 'assign',
        name,
        expr: { kind: 'bin', op, left: { kind: 'var', name, line }, right: { kind: 'lit', value: 1, line }, line },
        line,
      }
    }
    fail(line, 'คำสั่งกำหนดค่าไม่ถูกต้องใกล้ ' + name)
  }

  function methodCall(name, line) {
    if (isObject(name)) {
      const expr = objectCall(name, line)
      expect(';')
      return { kind: 'exprStmt', expr, line }
    }
    if (name === 'oled' || name === 'OLED') use(name, line)
    const method = id()
    const args = argumentsList()
    expect(';')
    if (name === 'Serial') {
      if (method === 'begin') return { kind: 'noop', line }
      if (method === 'print' || method === 'println') {
        if (args.length > 1) fail(line, 'Serial.' + method + ' รองรับค่าเดียว')
        return { kind: 'print', expr: args[0] ?? { kind: 'lit', value: '', line }, newline: method === 'println', line }
      }
      if (serialReadMethods.has(method)) {
        arity('Serial.' + method, args, serialReadMethods.get(method), line)
        return { kind: 'exprStmt', expr: { kind: 'serialRead', method, args, line }, line }
      }
      fail(line, 'ไม่รองรับ Serial.' + method)
    }
    if (name === 'Wire' && (method === 'begin' || method === 'setClock')) return { kind: 'noop', line }
    if (name === 'oled' || name === 'OLED') {
      if (method === 'clear' || method === 'fill') return { kind: 'oledClear', line }
      if (method === 'show') return { kind: 'noop', line }
      if (method === 'print' || method === 'println') {
        return { kind: 'oledPrint', expr: args[0] ?? { kind: 'lit', value: '', line }, line }
      }
      if (method === 'text') {
        const msgExpr = args.length >= 3 ? args[2] : (args[0] ?? { kind: 'lit', value: '', line })
        return { kind: 'oledPrint', expr: msgExpr, line }
      }
      fail(line, 'ไม่รองรับ ' + name + '.' + method)
    }
    if (servos.has(name)) {
      arity(name + '.' + method, args, 1, line)
      if (method === 'attach') return { kind: 'servoAttach', name, pin: pinFor(args[0], method, line), line }
      if (method === 'write') return { kind: 'servoWrite', name, expr: args[0], line }
      fail(line, 'ไม่รองรับ Servo.' + method)
    }
    if (dhts.has(name)) {
      if (method === 'begin') {
        arityRange(name + '.begin', args, 0, 1, line)
        return { kind: 'dhtBegin', name, args, line }
      }
      if (dhtReadMethods.has(method)) {
        const [min, max] = dhtReadMethods.get(method)
        arityRange(name + '.' + method, args, min, max, line)
        return { kind: 'exprStmt', expr: { kind: 'dhtMethod', name, method, args, line }, line }
      }
      fail(line, 'ไม่รองรับ DHT.' + method)
    }
    if (['trim', 'toUpperCase', 'toLowerCase'].includes(method)) {
      ensureMutable(name, line)
      arity(name + '.' + method, args, 0, line)
      return { kind: 'assign', name, inPlace: true, expr: { kind: 'strMethod', target: name, method, args: [], line }, line }
    }
    fail(line, 'ยังไม่ได้ประกาศออบเจกต์ ' + name)
  }

  function call(fn, line) {
    if (fn === 'pinMode') {
      expect('(')
      const pin = pinFor(expression(), fn, line)
      expect(',')
      const value = id()
      if (!modes.has(value)) fail(line, 'โหมด pinMode ไม่ถูกต้อง ' + value)
      expect(')')
      expect(';')
      if (typeof pin === 'string' && value === 'OUTPUT' && board.pins[pin].startsWith('อินพุตเท่านั้น')) {
        fail(line, pin + ' เป็นอินพุตเท่านั้น')
      }
      return { kind: 'mode', pin, value, line }
    }
    const args = argumentsList()
    expect(';')
    if (ownFunctions.has(fn)) return { kind: 'callStmt', name: fn, args, line }
    use(fn, line, args)
    if (fn === 'out') {
      arity(fn, args, 2, line)
      return { kind: 'write', pin: pinFor(args[0], fn, line), expr: args[1], setMode: true, line }
    }
    if (Object.hasOwn(driveCommands, fn)) {
      arity(fn, args, 1, line)
      return { kind: 'sequence', line, body: driveCommands[fn].map((dir, i) => ({
        kind: 'nkpMotor', line, speedExpr: args[0],
        channelExpr: { kind: 'lit', value: i + 1, line }, dirExpr: { kind: 'lit', value: dir, line },
      })) }
    }
    if (fn === 'digitalWrite') {
      arity(fn, args, 2, line)
      return { kind: 'write', pin: pinFor(args[0], fn, line), expr: args[1], line }
    }
    if (fn === 'analogWrite') {
      arity(fn, args, 2, line)
      const pin = pinFor(args[0], fn, line)
      if (typeof pin === 'string' && board.pins[pin].startsWith('อินพุตเท่านั้น')) {
        fail(line, pin + ' เป็นอินพุตเท่านั้น')
      }
      return { kind: 'pwmWrite', pin, expr: args[1], line }
    }
    if (fn === 'delay') {
      arity(fn, args, 1, line)
      return { kind: 'delay', expr: args[0], line }
    }
    if (fn === 'delayMicroseconds') {
      arity(fn, args, 1, line)
      return { kind: 'delay', expr: { kind: 'bin', op: '/', left: args[0], right: { kind: 'lit', value: 1000, line }, line }, line }
    }
    if (fn === 'oled' || fn === 'OLED') {
      return { kind: 'oledPrint', expr: args[0] ?? { kind: 'lit', value: '', line }, line }
    }
    if (fn === 'NKP_ONE' || fn === 'NKP_V2') {
      arity(fn, args, 0, line)
      return { kind: 'nkpInit', line }
    }
    if (fn === 'set_IMU' || fn === 'IMU_begin' || imuSetup.has(fn)) {
      arityRange(fn, args, 0, 1, line)
      return { kind: 'noop', line }
    }
    if (fn === 'IO15' || fn === 'wait' || fn === 'OK') {
      arity(fn, args, 0, line)
      return { kind: 'ioWait', line }
    }
    if (fn === 'sw1') {
      arity(fn, args, 0, line)
      return { kind: 'readWait', line }
    }
    if (fn === 'servo') {
      arity(fn, args, 2, line)
      return { kind: 'nkpServo', channelExpr: args[0], angleExpr: args[1], line }
    }
    if (fn === 'motor') {
      arityRange(fn, args, 2, 3, line)
      return { kind: 'nkpMotor', channelExpr: args[0], dirExpr: args.length === 3 ? args[1] : null, speedExpr: args.at(-1), line }
    }
    if (fn === 'ao' || fn === 'motor_stop') {
      arityRange(fn, args, 0, 1, line)
      return { kind: 'nkpMotorStop', channelExpr: args[0] ?? null, line }
    }
    if ((fn === 'beep' && args.length < 2) || fn === 'beep_on') {
      // The board waits until the sound ends. beep_on() is played as one short beep.
      return {
        kind: 'beep', wait: fn === 'beep', line,
        freqExpr: { kind: 'lit', value: 880, line },
        durExpr: args[0] ?? { kind: 'lit', value: 200, line },
      }
    }
    if (fn === 'beep_off') {
      arity(fn, args, 0, line)
      return { kind: 'noop', line }
    }
    if (fn === 'beep' || fn === 'sound') {
      arityRange(fn, args, 0, 2, line)
      return {
        kind: 'beep',
        freqExpr: args[0] ?? { kind: 'lit', value: 880, line },
        durExpr: args[1] ?? { kind: 'lit', value: 140, line },
        line,
      }
    }
    if (fn === 'tone') {
      arityRange(fn, args, 2, 3, line)
      return {
        kind: 'beep',
        freqExpr: args[1],
        durExpr: args[2] ?? { kind: 'lit', value: 180, line },
        line,
      }
    }
    if (fn === 'noTone') {
      arityRange(fn, args, 0, 1, line)
      return { kind: 'noop', line }
    }
    // Validated against program.functions after all top-level functions are parsed.
    return { kind: 'callStmt', name: fn, args, line }
  }

  function block() {
    expect('{')
    scopes.push(new Map())
    const body = []
    while (!take('}')) {
      if (peek().kind === 'end') fail(peek().line, 'ขาด } ปิดบล็อก')
      body.push(statement())
    }
    scopes.pop()
    return body
  }

  function statementOrBlock() {
    return at('{') ? block() : [statement()]
  }

  function statement() {
    const { line } = peek()
    if (++depth > 96) fail(line, 'คำสั่งซ้อนกันมากเกินไป')
    let node
    if (take(';')) {
      node = { kind: 'noop', line }
    } else if (at('if')) {
      id()
      expect('(')
      const cond = expression()
      expect(')')
      const thenBody = statementOrBlock()
      const elseBody = take('else') ? (at('if') ? [statement()] : statementOrBlock()) : []
      node = { kind: 'if', cond, thenBody, elseBody, line }
    } else if (at('while')) {
      id()
      expect('(')
      const cond = expression()
      expect(')')
      loopDepth++
      const body = statementOrBlock()
      loopDepth--
      node = { kind: 'while', cond, body, line }
    } else if (at('do')) {
      id()
      loopDepth++
      const body = statementOrBlock()
      loopDepth--
      expect('while')
      expect('(')
      const cond = expression()
      expect(')')
      expect(';')
      node = { kind: 'doWhile', cond, body, line }
    } else if (at('for')) {
      id()
      expect('(')
      scopes.push(new Map())
      let init = null
      if (!at(';')) {
        init = isTypeStart() ? declaration(false) : assignOrStep(false)
      }
      expect(';')
      const cond = at(';') ? { kind: 'lit', value: 1, line } : expression()
      expect(';')
      const step = at(')') ? null : assignOrStep(false)
      expect(')')
      loopDepth++
      const body = statementOrBlock()
      loopDepth--
      scopes.pop()
      node = { kind: 'for', init, cond, step, body, line }
    } else if (take('break')) {
      if (loopDepth === 0) fail(line, 'ใช้ break ได้เฉพาะในลูป for / while / do-while')
      expect(';')
      node = { kind: 'break', line }
    } else if (take('continue')) {
      if (loopDepth === 0) fail(line, 'ใช้ continue ได้เฉพาะในลูป for / while / do-while')
      expect(';')
      node = { kind: 'continue', line }
    } else if (take('return')) {
      const expr = at(';') ? null : expression()
      expect(';')
      node = { kind: 'return', expr, line }
    } else if (isTypeStart()) {
      node = declaration()
    } else if (at('++') || at('--')) {
      node = assignOrStep(true)
    } else if (peek().kind === 'id') {
      const next = peek(1)
      if (next.kind === 'symbol' && (next.value === '=' || next.value === '[' ||
          next.value === '++' || next.value === '--' || compoundOps.has(next.value))) {
        node = assignOrStep(true)
      } else {
        const name = id()
        if (take('.')) node = methodCall(name, line)
        else if (at('(')) {
          // These simulator-backed Smart Farm setup calls are valid as
          // statements as well as value expressions.
          if (!ownFunctions.has(name) &&
              ['bh1750Begin', 'sht31Begin', 'bh1750ReadLux', 'sht31ReadTemp', 'sht31ReadHumid'].includes(name)) {
            const args = argumentsList()
            use(name, line, args)
            arity(name, args, 0, line)
            expect(';')
            node = { kind: 'exprStmt', expr: { kind: 'hwRead', fn: name, pin: '', line }, line }
          } else node = call(name, line)
        }
        else fail(line, 'คำสั่งที่ยังไม่รองรับ ' + name)
      }
    } else {
      fail(line, 'คำสั่งที่ไม่ถูกต้องใกล้ ' + peek().value)
    }
    depth--
    return node
  }

  // Only literal object-like constants. Never evaluate or expand source text.
  function directive() {
    const { value, line } = tokens[index++]
    if (peek().line !== line) fail(line, 'คำสั่ง ' + value + ' ไม่สมบูรณ์')
    if (value === '#include') {
      if (take('<')) {
        const library = id()
        expect('.')
        expect('h')
        expect('>')
        if (!allowedIncludes.has(library)) fail(line, 'ยังไม่รองรับไลบรารี ' + library + '.h')
        program.includes.set(library, line)
      } else if (peek().kind === 'string') {
        const raw = tokens[index++].value
        const library = raw.replace(/\.h$/, '')
        if (!allowedIncludes.has(library)) fail(line, 'ยังไม่รองรับไลบรารี ' + raw)
        program.includes.set(library, line)
      } else {
        fail(line, 'รูปแบบ #include ไม่ถูกต้อง')
      }
    } else {
      const name = freshName()
      if (peek().line !== line || peek().kind === 'end') fail(line, 'ต้องระบุค่า #define ' + name)
      const literal = primary()
      if (literal.kind === 'lit') defines.set(name, { value: literal.value, type: literal.type })
      else if (literal.kind === 'unary' && literal.op === '-' && literal.arg.kind === 'lit' &&
               typeof literal.arg.value === 'number') defines.set(name, { value: -literal.arg.value, type: literal.arg.type })
      else fail(line, '#define รองรับค่าคงที่แบบง่ายเท่านั้น')
    }
    if (tokens[index - 1].line !== line || (peek().line === line && peek().kind !== 'end')) {
      fail(line, 'รูปแบบ ' + value + ' ไม่ถูกต้อง')
    }
  }

  function isFunctionHeader() {
    let i = 0
    while (peek(i).kind === 'id' && typeModifiers.has(peek(i).value)) i++
    if (peek(i).kind !== 'id') return false
    const ret = peek(i).value
    if (ret !== 'void' && !dataTypes.has(ret)) return false
    return peek(i + 1).kind === 'id' && peek(i + 2).kind === 'symbol' && peek(i + 2).value === '('
  }

  const prototypes = new Map()
  function parseFunction(line) {
    const returnType = readTypeName()
    const name = id()
    if (name === 'setup' || name === 'loop') {
      if (returnType !== 'void') fail(line, 'ฟังก์ชัน ' + name + ' ต้องเป็นชนิด void')
      if (Object.hasOwn(program, name)) fail(line, 'ประกาศฟังก์ชันซ้ำ ' + name)
      expect('(')
      expect(')')
      program[name] = block()
      return
    }
    if (program.functions.has(name) || defines.has(name) || scopes[0].has(name) || servos.has(name) || dhts.has(name) || objects.has(name)) {
      fail(line, 'ประกาศฟังก์ชันซ้ำ ' + name)
    }
    expect('(')
    const params = []
    const paramNames = new Set()
    if (!at(')')) {
      do {
        const pLine = peek().line
        const constant = take('const')
        const pType = readDataType(pLine)
        const pName = peek().kind === 'id' ? id() : 'param' + params.length // Prototypes may omit names.
        if (paramNames.has(pName)) fail(pLine, 'ชื่อพารามิเตอร์ซ้ำ ' + pName)
        paramNames.add(pName)
        params.push({ name: pName, dataType: pType, constant })
      } while (take(','))
    }
    expect(')')
    if (take(';')) { // Prototype: void show(int value);
      prototypes.set(name, prototypes.get(name) ?? line)
      return
    }
    scopes.push(new Map(params.map(p => [p.name, { constant: p.constant }])))
    expect('{')
    const body = []
    while (!take('}')) {
      if (peek().kind === 'end') fail(peek().line, 'ขาด } ปิดบล็อก')
      body.push(statement())
    }
    scopes.pop()
    declareName(name, line, 'function')
    program.functions.set(name, { name, returnType, params, body, line, declaredAt: prototypes.get(name) ?? line })
  }

  function objectDeclaration() {
    const { line } = peek()
    const type = id()
    const name = freshName()
    let pin
    if (type === 'OneWire') {
      const args = argumentsList()
      arity(type, args, 1, line)
      pin = sensorPin(args[0], 'DS18B20', line)
    } else if (type === 'DallasTemperature') {
      expect('(')
      expect('&')
      const bus = objects.get(id())
      if (bus?.type !== 'OneWire') fail(line, 'ต้องประกาศ OneWire ก่อน เช่น OneWire oneWire(A2);')
      pin = bus.pin
      expect(')')
    } else if (type === 'BH1750FVI') {
      expect('(')
      do {
        if (peek(1).value === '::') {
          if (id() !== type) fail(line, 'รูปแบบ BH1750FVI ไม่ถูกต้อง')
          expect('::')
          id()
        } else expression()
      } while (take(','))
      expect(')')
    } else if (take('=')) { // Adafruit_SHT31 sensor = Adafruit_SHT31();
      if (id() !== type) fail(line, 'รูปแบบ ' + type + ' ไม่ถูกต้อง')
      expect('(')
      expect(')')
    }
    expect(';')
    objects.set(name, { type, pin })
    declareName(name, line)
    program.globals.push({ kind: 'objectDecl', type, name, line })
  }

  while (peek().kind !== 'end') {
    const { line } = peek()
    if (peek().kind === 'directive') directive()
    else if (take('Servo')) {
      const name = freshName()
      expect(';')
      servos.add(name)
      use('Servo', line)
      declareName(name, line)
    } else if (take('DHT')) {
      const name = freshName()
      const args = argumentsList()
      expect(';')
      arityRange('DHT', args, 2, 3, line)
      const pin = sensorPin(args[0], 'DHT', line)
      dhts.add(name)
      declareName(name, line)
      program.globals.push({ kind: 'dhtDecl', name, pin, sensorType: args[1], line })
    } else if (peek().kind === 'id' && peek().value !== 'display' && Object.hasOwn(objectMethods, peek().value)) {
      objectDeclaration()
    } else if (isFunctionHeader()) {
      parseFunction(line)
    } else {
      program.globals.push(declaration())
    }
  }
  if (!program.setup || !program.loop) fail(peek().line, 'ต้องมี void setup() และ void loop() อย่างละหนึ่งชุด')

  // Validate all user-defined function calls with exact line numbers & parameter counts.
  function validateCalls(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(validateCalls); return }
    if (node.kind === 'callExpr' || node.kind === 'callStmt') {
      const fn = program.functions.get(node.name)
      if (!fn) {
        fail(node.line, (node.kind === 'callExpr' ? 'ฟังก์ชันที่ยังไม่รองรับ ' : 'คำสั่งที่ยังไม่รองรับ ') + node.name)
      }
      if (node.args.length !== fn.params.length) {
        fail(node.line, `${node.name} ต้องระบุพารามิเตอร์ ${fn.params.length} ค่า`)
      }
    }
    for (const val of Object.values(node)) {
      if (val && typeof val === 'object') validateCalls(val)
    }
  }
  validateCalls(program.globals)
  validateCalls(program.setup)
  validateCalls(program.loop)
  for (const fn of program.functions.values()) validateCalls(fn.body)

  return program
}
