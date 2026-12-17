import { nkpBoard, portAliases } from '../nkp-board.js'

const dataTypes = new Set(['int', 'float', 'long', 'double', 'bool'])
const modes = new Set(['OUTPUT', 'INPUT', 'INPUT_PULLUP'])
const servoPins = new Set(['GPIO23', 'GPIO19', 'GPIO18', 'GPIO5'])
const levels = new Map([['HIGH', 1], ['LOW', 0], ['true', 1], ['false', 0]])
const precedence = new Map([
  ['||', 1], ['&&', 2], ['==', 3], ['!=', 3],
  ['<', 4], ['>', 4], ['<=', 4], ['>=', 4],
  ['+', 5], ['-', 5], ['*', 6], ['/', 6],
])

export function resolvePinName(raw, board = nkpBoard, fn) {
  const name = Object.hasOwn(portAliases, raw) ? portAliases[raw]
    : /^\d+$/.test(raw) ? board.prefix + Number(raw) : String(raw)
  if (name === 'GND' || name === '5V') throw Error(name + ' เป็นขาไฟเลี้ยง ใช้เป็น GPIO ไม่ได้')
  if (!Object.hasOwn(board.pins, name) &&
      !(fn === 'digitalRead' && name === 'GPIO15') &&
      !(fn === 'analogRead' && name === 'GPIO36')) {
    throw Error('ไม่พบพิน ' + raw)
  }
  return name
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
  const pattern = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|#[ \t]*(?:include|define)\b|\+\+|--|<=|>=|==|!=|&&|\|\||\d+(?:\.\d+)?|[A-Za-z_]\w*|[{}();,=<>!+\-*/.]/gy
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
      tokens.push({ kind:'string', value, line })
    } else if (/^\d/.test(raw)) {
      const value = Number(raw)
      if (!Number.isFinite(value)) fail(line, 'ตัวเลขเกินช่วงที่รองรับ')
      tokens.push({ kind:'number', value, line })
    } else if (raw.startsWith('#')) {
      if (tokens.at(-1)?.line === line) fail(line, 'ให้ขึ้นบรรทัดใหม่ก่อน #')
      tokens.push({ kind:'directive', value:raw.replace(/[ \t]/g, ''), line })
    } else {
      tokens.push({ kind:/^[A-Za-z_]/.test(raw) ? 'id' : 'symbol', value:raw, line })
    }
  }
  tokens.push({ kind:'end', value:'จบโค้ด', line })
  return tokens
}

export function compile(code, board = nkpBoard) {
  const tokens = tokenize(code)
  const program = { globals:[] }
  const scopes = [new Map()]
  const servos = new Set()
  const defines = new Map()
  let index = 0
  const peek = () => tokens[index]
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
  function pinValue(name) {
    const pin = Object.hasOwn(portAliases, name) ? portAliases[name] : name
    if (/^GPIO\d+$/.test(pin)) return Number(pin.slice(4))
    if (pin === 'M1' || pin === 'M2') return pin
  }
  function freshName() {
    const { line } = peek()
    const name = id()
    if (defines.has(name) || scopes.at(-1).has(name) || servos.has(name)) fail(line, 'ประกาศชื่อซ้ำ ' + name)
    if (pinValue(name) !== undefined || levels.has(name) || modes.has(name) || dataTypes.has(name) ||
        ['void','setup','loop','if','else','while','const','Servo','Serial','OLED','oled'].includes(name)) {
      fail(line, 'ไม่สามารถใช้ชื่อนี้เป็นตัวแปร ' + name)
    }
    return name
  }
  function pinFor(expr, fn, line) {
    if (expr.kind !== 'lit') return expr
    let pin
    try { pin = resolvePinName(expr.value, board, fn) } catch (err) { fail(line, err.message) }
    if (fn === 'attach' && !servoPins.has(pin)) fail(line, 'Servo รองรับพอร์ต SERVO 1–4 เท่านั้น')
    return pin
  }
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
  function primary() {
    const { kind, value, line } = peek()
    if (kind === 'number' || kind === 'string') {
      index++
      return { kind:'lit', value, line }
    }
    if (take('(')) {
      const node = expression()
      expect(')')
      return node
    }
    if (take('!') || take('-') || take('+')) {
      const arg = expression(7)
      return value === '+' ? arg : { kind:'unary', op:value, arg, line }
    }
    if (kind !== 'id') fail(line, 'ไม่สามารถอ่านนิพจน์ใกล้ ' + value)
    const name = id()
    if (at('(')) {
      const args = argumentsList()
      if (['SW1','sw1','buttonRead','knobRead'].includes(name)) {
        arity(name, args, 0, line)
        return { kind:'hwRead', fn:name, pin:'', line }
      }
      if (!['digitalRead','analogRead','dhtReadTemp','dhtReadHumid','ds18b20Read'].includes(name)) {
        fail(line, 'ฟังก์ชันที่ยังไม่รองรับ ' + name)
      }
      arity(name, args, 1, line)
      const pin = pinFor(args[0], name, line)
      const fn = name === 'analogRead' && pin === 'GPIO36' ? 'knobRead' : name
      return { kind:'hwRead', fn, pin, line }
    }
    if (defines.has(name)) return { kind:'lit', value:defines.get(name), line }
    if (levels.has(name)) return { kind:'lit', value:levels.get(name), line }
    const pin = pinValue(name)
    if (pin !== undefined) return { kind:'lit', value:pin, line }
    lookup(name, line)
    return { kind:'var', name, line }
  }
  // Bound both parser recursion and long flat chains before recursive evaluation.
  let depth = 0
  function expression(min = 1) {
    if (++depth > 96) fail(peek().line, 'นิพจน์ซ้อนกันมากเกินไป')
    let left = primary()
    let count = 0
    while (peek().kind === 'symbol' && precedence.get(peek().value) >= min) {
      const { value:op, line } = tokens[index++]
      if (++count > 128) fail(line, 'นิพจน์ยาวเกินไป')
      left = { kind:'bin', op, left, right:expression(precedence.get(op) + 1), line }
    }
    depth--
    return left
  }

  function declaration() {
    const { line } = peek()
    const constant = take('const')
    const dataType = id()
    if (!dataTypes.has(dataType)) fail(line, 'ชนิดตัวแปรที่ยังไม่รองรับ ' + dataType)
    const name = freshName()
    const initialized = take('=')
    if (constant && !initialized) fail(line, 'ต้องกำหนดค่าเริ่มต้นให้ const ' + name)
    const expr = initialized ? expression() : { kind:'lit', value:0, line }
    expect(';')
    scopes.at(-1).set(name, { constant })
    return { kind:'declare', dataType, constant, name, expr, line }
  }

  function methodCall(name, line) {
    const method = id()
    const args = argumentsList()
    expect(';')
    if (name === 'Serial' || name === 'oled' || name === 'OLED') {
      if (name === 'Serial' && method === 'begin') return { kind:'noop', line }
      if (name !== 'Serial' && method === 'clear') return { kind:'oledClear', line }
      if (method !== 'print' && method !== 'println') fail(line, 'ไม่รองรับ ' + name + '.' + method)
      if (name === 'Serial' && args.length > 1) fail(line, 'Serial.' + method + ' รองรับค่าเดียว')
      return { kind:name === 'Serial' ? 'print' : 'oledPrint', expr:args[0] ?? { kind:'lit', value:'', line }, line }
    }
    if (!servos.has(name)) fail(line, 'ยังไม่ได้ประกาศ Servo ' + name)
    arity(name + '.' + method, args, 1, line)
    if (method === 'attach') return { kind:'servoAttach', name, pin:pinFor(args[0], method, line), line }
    if (method === 'write') return { kind:'servoWrite', name, expr:args[0], line }
    fail(line, 'ไม่รองรับ Servo.' + method)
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
      return { kind:'mode', pin, value, line }
    }
    const args = argumentsList()
    expect(';')
    if (fn === 'digitalWrite') {
      arity(fn, args, 2, line)
      return { kind:'write', pin:pinFor(args[0], fn, line), expr:args[1], line }
    }
    if (fn === 'delay') {
      arity(fn, args, 1, line)
      return { kind:'delay', expr:args[0], line }
    }
    if (fn === 'oled' || fn === 'OLED') {
      return { kind:'oledPrint', expr:args[0] ?? { kind:'lit', value:'', line }, line }
    }
    arity(fn, args, 0, line)
    if (fn === 'NKP_ONE') return { kind:'nkpInit', line }
    if (fn === 'IO15') return { kind:'ioWait', line }
    if (fn === 'sw1') return { kind:'readWait', line }
    fail(line, 'คำสั่งที่ยังไม่รองรับ ' + fn)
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

  function statement() {
    const { line } = peek()
    if (++depth > 96) fail(line, 'คำสั่งซ้อนกันมากเกินไป')
    let node
    if (at('if') || at('while')) {
      const kind = id()
      expect('(')
      const cond = expression()
      expect(')')
      const body = block()
      if (kind === 'while') node = { kind, cond, body, line }
      else {
        const elseBody = take('else') ? (at('if') ? [statement()] : block()) : []
        node = { kind, cond, thenBody:body, elseBody, line }
      }
    } else if (at('const') || dataTypes.has(peek().value)) {
      node = declaration()
    } else {
      const name = id()
      if (take('=')) {
        if (defines.has(name) || lookup(name, line).constant) fail(line, 'แก้ไขค่าคงที่ไม่ได้ ' + name)
        node = { kind:'assign', name, expr:expression(), line }
        expect(';')
      } else if (take('.')) node = methodCall(name, line)
      else if (at('(')) node = call(name, line)
      else fail(line, 'คำสั่งที่ยังไม่รองรับ ' + name)
    }
    depth--
    return node
  }

  // Only literal object-like constants. Never evaluate or expand source text.
  function directive() {
    const { value, line } = tokens[index++]
    if (peek().line !== line) fail(line, 'คำสั่ง ' + value + ' ไม่สมบูรณ์')
    if (value === '#include') {
      expect('<')
      const library = id()
      expect('.')
      expect('h')
      expect('>')
      if (!['Servo','NKP_ONE'].includes(library)) fail(line, 'ยังไม่รองรับไลบรารี ' + library + '.h')
    } else {
      const name = freshName()
      if (peek().line !== line || peek().kind === 'end') fail(line, 'ต้องระบุค่า #define ' + name)
      const literal = primary()
      if (literal.kind === 'lit') defines.set(name, literal.value)
      else if (literal.kind === 'unary' && literal.op === '-' && literal.arg.kind === 'lit' &&
               typeof literal.arg.value === 'number') defines.set(name, -literal.arg.value)
      else fail(line, '#define รองรับค่าคงที่แบบง่ายเท่านั้น')
    }
    if (tokens[index - 1].line !== line || (peek().line === line && peek().kind !== 'end')) {
      fail(line, 'รูปแบบ ' + value + ' ไม่ถูกต้อง')
    }
  }

  while (peek().kind !== 'end') {
    const { line } = peek()
    if (peek().kind === 'directive') directive()
    else if (take('Servo')) {
      const name = freshName()
      expect(';')
      servos.add(name)
    } else if (take('void')) {
      const name = id()
      if (name !== 'setup' && name !== 'loop') fail(line, 'รองรับเฉพาะ void setup() และ void loop()')
      if (Object.hasOwn(program, name)) fail(line, 'ประกาศฟังก์ชันซ้ำ ' + name)
      expect('(')
      expect(')')
      program[name] = block()
    } else {
      program.globals.push(declaration())
    }
  }
  if (!program.setup || !program.loop) fail(peek().line, 'ต้องมี void setup() และ void loop() อย่างละหนึ่งชุด')
  return program
}
