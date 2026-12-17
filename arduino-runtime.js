// Safe Arduino & NKP_ONE Compiler, Plotter Parser, and Web Audio Beep Helper

const SUPPORTED_LIBRARIES = new Set([
  'Servo.h',
  'NKP_ONE.h',
  'DHT.h',
  'DallasTemperature.h',
  'OneWire.h',
  'Arduino.h',
])

const TYPE_KEYWORDS = new Set([
  'int', 'float', 'double', 'long', 'short', 'byte', 'char', 'bool', 'boolean', 'String',
])

const QUALIFIER_KEYWORDS = new Set(['const', 'unsigned', 'signed', 'static'])

export function resolvePinName(raw, board, portAliases = {}) {
  const key = String(raw).trim()
  if (Object.hasOwn(portAliases, key)) return portAliases[key]
  const name = /^\d+$/.test(key) ? board.prefix + Number(key) : key
  if (!Object.hasOwn(board.pins, name)) throw Error('ไม่พบพิน ' + raw)
  return name
}

export function preprocessSource(code) {
  const defines = new Map()
  // Strip comments while preserving line count & string literals so #define doesn't touch comments/strings
  let stripped = ''
  let i = 0
  while (i < code.length) {
    const ch = code[i]
    const next = code[i + 1]
    if (ch === '"' || ch === "'") {
      const quote = ch
      stripped += ch
      i++
      while (i < code.length) {
        if (code[i] === '\\' && i + 1 < code.length) {
          stripped += code[i] + code[i + 1]
          i += 2
          continue
        }
        stripped += code[i]
        if (code[i] === quote) { i++; break }
        i++
      }
      continue
    }
    if (ch === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n') i++
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') stripped += '\n'
        i++
      }
      i += 2
      continue
    }
    stripped += ch
    i++
  }

  const lines = stripped.split(/\r?\n/)
  const outLines = []
  for (const line of lines) {
    const inc = line.match(/^[ \t]*#include[ \t]*[<"]([^>"\r\n]+)[>"][ \t]*$/)
    if (inc) {
      if (!SUPPORTED_LIBRARIES.has(inc[1])) throw Error('ยังไม่รองรับไลบรารี ' + inc[1])
      outLines.push('')
      continue
    }
    const def = line.match(/^[ \t]*#define[ \t]+([A-Za-z_]\w*)(?:[ \t]+(.*))?$/)
    if (def) {
      defines.set(def[1], (def[2] ?? '1').trim())
      outLines.push('')
      continue
    }
    outLines.push(line)
  }

  let result = outLines.join('\n')
  if (defines.size > 0) {
    // Substitute #define macros outside string/char literals
    const parts = result.split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g)
    const entries = [...defines.entries()].sort((a, b) => b[0].length - a[0].length)
    for (let p = 0; p < parts.length; p += 2) {
      let chunk = parts[p]
      for (const [name, val] of entries) {
        chunk = chunk.replace(new RegExp(`\\b${name}\\b`, 'g'), val)
      }
      parts[p] = chunk
    }
    result = parts.join('')
  }
  return result
}

export function tokenizeCode(src) {
  const tokens = []
  const re = /\s*(?:("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])')|(<=|>=|==|!=|&&|\|\||\+\+|--|\+=|-=|\*=|\/=|%=)|(0x[0-9a-fA-F]+|\d+(?:\.\d+)?)|([A-Za-z_]\w*)|([{}()[\];,=<>!+\-*/%.]))/gy
  let pos = 0
  while (pos < src.length) {
    re.lastIndex = pos
    const m = re.exec(src)
    if (!m) {
      if (/^\s*$/.test(src.slice(pos))) break
      throw Error('ไวยากรณ์ไม่ถูกต้องใกล้: ' + src.slice(pos, pos + 18))
    }
    pos = re.lastIndex
    if (m[1]) tokens.push({ type: 'str', value: JSON.parse(m[1]) })
    else if (m[2]) {
      const inner = m[2].slice(1, -1)
      const ch = inner === '\\n' ? '\n' : inner === '\\r' ? '\r' : inner === '\\t' ? '\t' : inner === '\\0' ? '\0' : inner.slice(-1)
      tokens.push({ type: 'str', value: ch })
    } else if (m[3]) tokens.push({ type: 'op', value: m[3] })
    else if (m[4]) tokens.push({ type: 'num', value: m[4].startsWith('0x') ? parseInt(m[4], 16) : Number(m[4]) })
    else if (m[5]) tokens.push({ type: 'id', value: m[5] })
    else if (m[6]) tokens.push({ type: 'sym', value: m[6] })
  }
  return tokens
}

export function compileSketch(code, board, portAliases = {}) {
  if (code.length > 20000) throw Error('โค้ดต้องมีความยาวไม่เกิน 20,000 ตัวอักษร')
  const source = preprocessSource(code)
  const tokens = tokenizeCode(source)
  let idx = 0
  const servoNames = new Set()

  const peek = (offset = 0) => tokens[idx + offset]
  const consume = (type, value) => {
    const t = tokens[idx]
    if (!t || (type && t.type !== type) || (value !== undefined && t.value !== value)) {
      throw Error(`คาดหวัง '${value ?? type}' แต่พบ '${t ? t.value : 'จบโค้ด'}'`)
    }
    idx++
    return t
  }

  function isTypeStart(offset = 0) {
    const t = peek(offset)
    if (!t || t.type !== 'id') return false
    if (TYPE_KEYWORDS.has(t.value)) return true
    if (QUALIFIER_KEYWORDS.has(t.value)) return true
    return false
  }

  function consumeTypeSpec() {
    while (peek()?.type === 'id' && QUALIFIER_KEYWORDS.has(peek().value)) idx++
    if (peek()?.type === 'id' && TYPE_KEYWORDS.has(peek().value)) {
      const base = tokens[idx++].value
      // Handle `unsigned long int` or `long int`
      if (peek()?.type === 'id' && peek().value === 'int') idx++
      return base
    }
    return 'int'
  }

  function parseArgList() {
    consume('sym', '(')
    const args = []
    if (!(peek()?.type === 'sym' && peek().value === ')')) {
      args.push(parseExpr())
      while (peek()?.type === 'sym' && peek().value === ',') {
        consume('sym', ',')
        args.push(parseExpr())
      }
    }
    consume('sym', ')')
    return args
  }

  function parsePrimary() {
    const t = peek()
    if (!t) throw Error('นิพจน์ไม่สมบูรณ์')
    if (t.type === 'num') { idx++; return { kind: 'lit', value: t.value } }
    if (t.type === 'str') { idx++; return { kind: 'lit', value: t.value } }
    if (t.type === 'sym' && t.value === '(') {
      consume('sym', '(')
      const expr = parseExpr()
      consume('sym', ')')
      return expr
    }
    if (t.type === 'sym' && (t.value === '!' || t.value === '-' || t.value === '+')) {
      idx++
      return { kind: 'unary', op: t.value, arg: parsePrimary() }
    }
    if (t.type === 'op' && (t.value === '++' || t.value === '--')) {
      const op = tokens[idx++].value
      const name = consume('id').value
      return { kind: 'updateExpr', name, op, prefix: true }
    }
    if (t.type === 'id') {
      idx++
      if (t.value === 'HIGH' || t.value === 'true') return { kind: 'lit', value: 1 }
      if (t.value === 'LOW' || t.value === 'false') return { kind: 'lit', value: 0 }
      if (['OUTPUT', 'INPUT', 'INPUT_PULLUP'].includes(t.value)) return { kind: 'lit', value: t.value }
      if (Object.hasOwn(portAliases, t.value)) return { kind: 'pinLit', raw: t.value, resolved: portAliases[t.value] }

      // Object method call in expression (e.g. Serial.available(), Serial.readString(), Serial.parseInt())
      if (peek()?.type === 'sym' && peek().value === '.') {
        consume('sym', '.')
        const method = consume('id').value
        const args = parseArgList()
        if (t.value === 'Serial') {
          if (['available', 'read', 'readString', 'readStringUntil', 'parseInt', 'parseFloat'].includes(method)) {
            return { kind: 'serialRead', method, args }
          }
          throw Error('ไม่รองรับ Serial.' + method + ' ในนิพจน์')
        }
        if (method === 'length') return { kind: 'strMethod', target: t.value, method: 'length', args }
        if (method === 'trim') return { kind: 'strMethod', target: t.value, method: 'trim', args }
        if (method === 'toInt') return { kind: 'strMethod', target: t.value, method: 'toInt', args }
        if (method === 'toFloat') return { kind: 'strMethod', target: t.value, method: 'toFloat', args }
        if (method === 'toUpperCase') return { kind: 'strMethod', target: t.value, method: 'toUpperCase', args }
        if (method === 'toLowerCase') return { kind: 'strMethod', target: t.value, method: 'toLowerCase', args }
        throw Error(`ไม่รองรับ ${t.value}.${method}()`)
      }

      // Function call in expression
      if (peek()?.type === 'sym' && peek().value === '(') {
        const args = parseArgList()
        const fn = t.value
        if (['SW1', 'sw1', 'buttonRead', 'knobRead'].includes(fn)) {
          return { kind: 'hwRead', fn, args }
        }
        if (fn === 'knob') {
          return { kind: 'hwRead', fn: 'knob', args }
        }
        if (fn === 'analog') {
          if (args.length !== 1) throw Error('analog() ต้องระบุช่อง 0–8')
          return { kind: 'hwRead', fn: 'nkpAnalog', args }
        }
        if (fn === 'ultrasonicRead') {
          if (args.length < 1 || args.length > 2) throw Error('ultrasonicRead(trig, echo) ต้องระบุพิน 1 หรือ 2 ค่า')
          return { kind: 'hwRead', fn: 'ultrasonicRead', args }
        }
        if (['digitalRead', 'analogRead', 'dhtReadTemp', 'dhtReadHumid', 'ds18b20Read'].includes(fn)) {
          if (args.length !== 1) throw Error(fn + ' ต้องระบุพิน 1 ค่า')
          return { kind: 'hwRead', fn, args }
        }
        if (['millis', 'micros', 'map', 'constrain', 'abs', 'min', 'max', 'sqrt', 'pow', 'round', 'random', 'String', 'int', 'float'].includes(fn)) {
          return { kind: 'builtin', fn, args }
        }
        return { kind: 'callExpr', name: fn, args }
      }

      // Array element read: arr[idx]
      if (peek()?.type === 'sym' && peek().value === '[') {
        consume('sym', '[')
        const index = parseExpr()
        consume('sym', ']')
        return { kind: 'index', name: t.value, index }
      }

      // Postfix i++ / i--
      if (peek()?.type === 'op' && (peek().value === '++' || peek().value === '--')) {
        const op = tokens[idx++].value
        return { kind: 'updateExpr', name: t.value, op, prefix: false }
      }

      return { kind: 'var', name: t.value }
    }
    throw Error('ไม่สามารถอ่านนิพจน์ใกล้: ' + t.value)
  }

  function parseMul() {
    let left = parsePrimary()
    while (peek()?.type === 'sym' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = tokens[idx++].value
      left = { kind: 'bin', op, left, right: parsePrimary() }
    }
    return left
  }

  function parseAdd() {
    let left = parseMul()
    while (peek()?.type === 'sym' && (peek().value === '+' || peek().value === '-')) {
      const op = tokens[idx++].value
      left = { kind: 'bin', op, left, right: parseMul() }
    }
    return left
  }

  function parseCmp() {
    let left = parseAdd()
    while ((peek()?.type === 'sym' && (peek().value === '<' || peek().value === '>')) ||
           (peek()?.type === 'op' && ['<=', '>=', '==', '!='].includes(peek().value))) {
      const op = tokens[idx++].value
      left = { kind: 'bin', op, left, right: parseAdd() }
    }
    return left
  }

  function parseExpr() {
    let left = parseCmp()
    while (peek()?.type === 'op' && (peek().value === '&&' || peek().value === '||')) {
      const op = tokens[idx++].value
      left = { kind: 'bin', op, left, right: parseCmp() }
    }
    return left
  }

  function parseBlockOrSingle() {
    if (peek()?.type === 'sym' && peek().value === '{') return parseBlock()
    return [parseStmt()]
  }

  function parseBlock() {
    consume('sym', '{')
    const stmts = []
    while (peek() && !(peek().type === 'sym' && peek().value === '}')) {
      stmts.push(parseStmt())
    }
    consume('sym', '}')
    return stmts
  }

  function parseVarDecl(expectSemi = true) {
    const varType = consumeTypeSpec()
    const name = consume('id').value
    // Optional 1D array: int a[4] = {1, 2, 3, 4};
    if (peek()?.type === 'sym' && peek().value === '[') {
      consume('sym', '[')
      let sizeExpr = null
      if (!(peek()?.type === 'sym' && peek().value === ']')) sizeExpr = parseExpr()
      consume('sym', ']')
      let elements = []
      if (peek()?.type === 'sym' && peek().value === '=') {
        consume('sym', '=')
        consume('sym', '{')
        if (!(peek()?.type === 'sym' && peek().value === '}')) {
          elements.push(parseExpr())
          while (peek()?.type === 'sym' && peek().value === ',') {
            consume('sym', ',')
            if (peek()?.type === 'sym' && peek().value === '}') break
            elements.push(parseExpr())
          }
        }
        consume('sym', '}')
      }
      if (expectSemi) consume('sym', ';')
      return { kind: 'arrayDecl', name, sizeExpr, elements }
    }
    let expr = { kind: 'lit', value: varType === 'String' ? '' : 0 }
    if (peek()?.type === 'sym' && peek().value === '=') {
      consume('sym', '=')
      expr = parseExpr()
    }
    if (expectSemi) consume('sym', ';')
    return { kind: 'decl', name, expr }
  }

  function parseAssignOrStep(expectSemi = true) {
    const t = peek()
    // Prefix ++i / --i
    if (t?.type === 'op' && (t.value === '++' || t.value === '--')) {
      const op = tokens[idx++].value
      const name = consume('id').value
      if (expectSemi) consume('sym', ';')
      return { kind: 'assign', name, expr: { kind: 'bin', op: op === '++' ? '+' : '-', left: { kind: 'var', name }, right: { kind: 'lit', value: 1 } } }
    }
    const name = consume('id').value
    // Array element assignment: arr[i] = expr
    if (peek()?.type === 'sym' && peek().value === '[') {
      consume('sym', '[')
      const index = parseExpr()
      consume('sym', ']')
      const assignOp = peek()
      let expr
      if (assignOp?.type === 'sym' && assignOp.value === '=') {
        consume('sym', '=')
        expr = parseExpr()
      } else if (assignOp?.type === 'op' && ['+=', '-=', '*=', '/=', '%='].includes(assignOp.value)) {
        const op = tokens[idx++].value[0]
        expr = { kind: 'bin', op, left: { kind: 'index', name, index }, right: parseExpr() }
      } else {
        throw Error('คาดหวังเครื่องหมาย = หลัง ' + name + '[...]')
      }
      if (expectSemi) consume('sym', ';')
      return { kind: 'arrayAssign', name, index, expr }
    }
    // Postfix i++ / i--
    if (peek()?.type === 'op' && (peek().value === '++' || peek().value === '--')) {
      const op = tokens[idx++].value
      if (expectSemi) consume('sym', ';')
      return { kind: 'assign', name, expr: { kind: 'bin', op: op === '++' ? '+' : '-', left: { kind: 'var', name }, right: { kind: 'lit', value: 1 } } }
    }
    // Compound += -= *= /= %=
    if (peek()?.type === 'op' && ['+=', '-=', '*=', '/=', '%='].includes(peek().value)) {
      const op = tokens[idx++].value[0]
      const rhs = parseExpr()
      if (expectSemi) consume('sym', ';')
      return { kind: 'assign', name, expr: { kind: 'bin', op, left: { kind: 'var', name }, right: rhs } }
    }
    consume('sym', '=')
    const expr = parseExpr()
    if (expectSemi) consume('sym', ';')
    return { kind: 'assign', name, expr }
  }

  function parseStmt() {
    const t = peek()
    if (!t) throw Error('คำสั่งไม่สมบูรณ์')
    if (t.type === 'sym' && t.value === ';') { idx++; return { kind: 'noop' } }

    if (t.type === 'id' && t.value === 'for') {
      consume('id', 'for')
      consume('sym', '(')
      let init = null
      if (!(peek()?.type === 'sym' && peek().value === ';')) {
        init = isTypeStart() ? parseVarDecl(false) : parseAssignOrStep(false)
      }
      consume('sym', ';')
      let cond = { kind: 'lit', value: 1 }
      if (!(peek()?.type === 'sym' && peek().value === ';')) {
        cond = parseExpr()
      }
      consume('sym', ';')
      let step = null
      if (!(peek()?.type === 'sym' && peek().value === ')')) {
        step = parseAssignOrStep(false)
      }
      consume('sym', ')')
      const body = parseBlockOrSingle()
      return { kind: 'for', init, cond, step, body }
    }

    if (t.type === 'id' && t.value === 'while') {
      consume('id', 'while')
      consume('sym', '(')
      const cond = parseExpr()
      consume('sym', ')')
      const body = parseBlockOrSingle()
      return { kind: 'while', cond, body }
    }

    if (t.type === 'id' && t.value === 'do') {
      consume('id', 'do')
      const body = parseBlock()
      consume('id', 'while')
      consume('sym', '(')
      const cond = parseExpr()
      consume('sym', ')')
      consume('sym', ';')
      return { kind: 'doWhile', cond, body }
    }

    if (t.type === 'id' && t.value === 'break') {
      consume('id', 'break')
      consume('sym', ';')
      return { kind: 'break' }
    }
    if (t.type === 'id' && t.value === 'continue') {
      consume('id', 'continue')
      consume('sym', ';')
      return { kind: 'continue' }
    }
    if (t.type === 'id' && t.value === 'return') {
      consume('id', 'return')
      let expr = null
      if (!(peek()?.type === 'sym' && peek().value === ';')) {
        expr = parseExpr()
      }
      consume('sym', ';')
      return { kind: 'return', expr }
    }

    if (t.type === 'id' && t.value === 'if') {
      consume('id', 'if')
      consume('sym', '(')
      const cond = parseExpr()
      consume('sym', ')')
      const thenBody = parseBlockOrSingle()
      let elseBody = []
      if (peek()?.type === 'id' && peek().value === 'else') {
        consume('id', 'else')
        elseBody = peek()?.type === 'id' && peek().value === 'if' ? [parseStmt()] : parseBlockOrSingle()
      }
      return { kind: 'if', cond, thenBody, elseBody }
    }

    if (isTypeStart()) {
      return parseVarDecl(true)
    }

    // Prefix ++i; / --i;
    if (t.type === 'op' && (t.value === '++' || t.value === '--')) {
      return parseAssignOrStep(true)
    }

    // Serial.* statements
    if (t.type === 'id' && t.value === 'Serial') {
      consume('id', 'Serial')
      consume('sym', '.')
      const method = consume('id').value
      const args = parseArgList()
      consume('sym', ';')
      if (method === 'begin') return { kind: 'noop' }
      if (method === 'println' || method === 'print') {
        return { kind: 'print', expr: args[0] ?? { kind: 'lit', value: '' }, newline: method === 'println' }
      }
      if (['read', 'readString', 'readStringUntil', 'parseInt', 'parseFloat'].includes(method)) {
        return { kind: 'exprStmt', expr: { kind: 'serialRead', method, args } }
      }
      throw Error('ไม่รองรับ Serial.' + method)
    }

    // oled.* / OLED.* / OLED(...)
    if (t.type === 'id' && (t.value === 'oled' || t.value === 'OLED')) {
      consume('id', t.value)
      if (peek()?.type === 'sym' && peek().value === '.') {
        consume('sym', '.')
        const method = consume('id').value
        const args = parseArgList()
        consume('sym', ';')
        if (method === 'clear' || method === 'fill') return { kind: 'oledClear' }
        if (method === 'show') return { kind: 'noop' }
        if (method === 'print' || method === 'println') {
          return { kind: 'oledPrint', expr: args[0] ?? { kind: 'lit', value: '' } }
        }
        if (method === 'text') {
          // oled.text(x, y, "msg") or oled.text("msg")
          const msgExpr = args.length >= 3 ? args[2] : (args[0] ?? { kind: 'lit', value: '' })
          return { kind: 'oledPrint', expr: msgExpr }
        }
        throw Error('ไม่รองรับ OLED.' + method)
      }
      const args = parseArgList()
      consume('sym', ';')
      return { kind: 'oledPrint', expr: args[0] ?? { kind: 'lit', value: '' } }
    }

    // Object method call: myServo.attach(...) / myServo.write(...)
    if (t.type === 'id' && peek(1)?.type === 'sym' && peek(1).value === '.') {
      const name = consume('id').value
      consume('sym', '.')
      const method = consume('id').value
      const args = parseArgList()
      consume('sym', ';')
      if (servoNames.has(name)) {
        if (method === 'attach') {
          if (args.length !== 1) throw Error(name + '.attach() ต้องระบุพิน 1 ค่า')
          return { kind: 'servoAttach', name, pinExpr: args[0] }
        }
        if (method === 'write') {
          if (args.length !== 1) throw Error(name + '.write() ต้องระบุมุม 1 ค่า')
          return { kind: 'servoWrite', name, expr: args[0] }
        }
        throw Error('ไม่รองรับ Servo.' + method)
      }
      if (method === 'trim') {
        return { kind: 'assign', name, expr: { kind: 'strMethod', target: name, method: 'trim', args: [] } }
      }
      throw Error('ยังไม่ได้ประกาศออบเจกต์ ' + name)
    }

    // Variable / array assignment or ++ / -- / +=
    if (t.type === 'id' && (
      (peek(1)?.type === 'sym' && (peek(1).value === '=' || peek(1).value === '[')) ||
      (peek(1)?.type === 'op' && ['++', '--', '+=', '-=', '*=', '/=', '%='].includes(peek(1).value))
    )) {
      return parseAssignOrStep(true)
    }

    // Standalone function call statement
    if (t.type === 'id' && peek(1)?.type === 'sym' && peek(1).value === '(') {
      const fn = consume('id').value
      const args = parseArgList()
      consume('sym', ';')
      if (fn === 'NKP_ONE') return { kind: 'nkpInit' }
      if (fn === 'IO15' || fn === 'wait' || fn === 'OK') return { kind: 'ioWait' }
      if (fn === 'pinMode') {
        if (args.length !== 2) throw Error('pinMode ต้องมี 2 พารามิเตอร์')
        return { kind: 'mode', pinExpr: args[0], modeExpr: args[1] }
      }
      if (fn === 'digitalWrite') {
        if (args.length !== 2) throw Error('digitalWrite ต้องมี 2 พารามิเตอร์')
        return { kind: 'write', pinExpr: args[0], expr: args[1] }
      }
      if (fn === 'analogWrite') {
        if (args.length !== 2) throw Error('analogWrite ต้องมี 2 พารามิเตอร์')
        return { kind: 'pwmWrite', pinExpr: args[0], expr: args[1] }
      }
      if (fn === 'delay') {
        if (args.length !== 1) throw Error('delay ต้องมี 1 พารามิเตอร์')
        return { kind: 'delay', expr: args[0] }
      }
      if (fn === 'delayMicroseconds') {
        if (args.length !== 1) throw Error('delayMicroseconds ต้องมี 1 พารามิเตอร์')
        return { kind: 'delay', expr: { kind: 'bin', op: '/', left: args[0], right: { kind: 'lit', value: 1000 } } }
      }
      if (fn === 'servo') {
        if (args.length !== 2) throw Error('servo(ช่อง 1-4, มุม 0-180) ต้องมี 2 พารามิเตอร์')
        return { kind: 'nkpServo', channelExpr: args[0], angleExpr: args[1] }
      }
      if (fn === 'motor') {
        if (args.length !== 2) throw Error('motor(ช่อง 1-2, ความเร็ว) ต้องมี 2 พารามิเตอร์')
        return { kind: 'nkpMotor', channelExpr: args[0], speedExpr: args[1] }
      }
      if (fn === 'ao' || fn === 'motor_stop') {
        return { kind: 'nkpMotorStop', channelExpr: args[0] ?? null }
      }
      if (fn === 'beep' || fn === 'sound') {
        return { kind: 'beep', freqExpr: args[0] ?? { kind: 'lit', value: 880 }, durExpr: args[1] ?? { kind: 'lit', value: 140 } }
      }
      if (fn === 'tone') {
        if (args.length < 2) throw Error('tone(pin, freq, [ms]) ต้องระบุอย่างน้อย 2 ค่า')
        return { kind: 'beep', freqExpr: args[1], durExpr: args[2] ?? { kind: 'lit', value: 180 } }
      }
      if (fn === 'noTone') {
        return { kind: 'noop' }
      }
      // User-defined function call statement
      return { kind: 'callStmt', name: fn, args }
    }

    throw Error('คำสั่งที่ยังไม่รองรับใกล้: ' + t.value)
  }

  const globals = []
  const functions = new Map()
  const program = { globals, functions, setup: null, loop: null, servos: servoNames }

  while (idx < tokens.length) {
    if (peek()?.type === 'id' && peek().value === 'Servo') {
      consume('id', 'Servo')
      const name = consume('id').value
      consume('sym', ';')
      if (servoNames.has(name)) throw Error('ประกาศ Servo ซ้ำกัน: ' + name)
      servoNames.add(name)
      continue
    }

    // Function definition vs global variable declaration
    let look = 0
    while (peek(look)?.type === 'id' && QUALIFIER_KEYWORDS.has(peek(look).value)) look++
    const retTok = peek(look)
    const nameTok = peek(look + 1)
    const afterName = peek(look + 2)

    if (retTok?.type === 'id' && (retTok.value === 'void' || TYPE_KEYWORDS.has(retTok.value)) &&
        nameTok?.type === 'id' && afterName?.type === 'sym' && afterName.value === '(') {
      // Parse function declaration
      idx += look
      const returnType = tokens[idx++].value
      const fnName = consume('id').value
      consume('sym', '(')
      const params = []
      if (!(peek()?.type === 'sym' && peek().value === ')')) {
        while (true) {
          if (isTypeStart()) consumeTypeSpec()
          params.push(consume('id').value)
          if (peek()?.type === 'sym' && peek().value === ',') {
            consume('sym', ',')
            continue
          }
          break
        }
      }
      consume('sym', ')')
      const body = parseBlock()
      if (fnName === 'setup') program.setup = body
      else if (fnName === 'loop') program.loop = body
      else functions.set(fnName, { name: fnName, returnType, params, body })
      continue
    }

    if (isTypeStart()) {
      globals.push(parseVarDecl(true))
      continue
    }

    throw Error('ไม่รู้จักคำสั่งระดับบนสุดใกล้: ' + (peek()?.value ?? 'จบโค้ด'))
  }

  if (!program.setup || !program.loop) throw Error('ต้องมี void setup() และ void loop() อย่างละหนึ่งชุด')

  // Validate unknown user-function calls at compile time for clear Thai errors
  const validateNode = node => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(validateNode); return }
    if ((node.kind === 'callStmt' || node.kind === 'callExpr') && !functions.has(node.name)) {
      throw Error('ไม่พบฟังก์ชันที่รองรับ: ' + node.name + '()')
    }
    for (const val of Object.values(node)) {
      if (val && typeof val === 'object') validateNode(val)
    }
  }
  validateNode(program.globals)
  validateNode(program.setup)
  validateNode(program.loop)
  for (const fn of functions.values()) validateNode(fn.body)

  return program
}

// ---------- Serial Plotter Line Parser ----------
// Supports:
//  - "Soil:1420 Light:2800"
//  - "Soil=1420 | Water=26.5C | Light=800"
//  - "1200, 2400, 30"
//  - "1540"
export function parsePlotterLine(rawLine) {
  const line = String(rawLine ?? '').trim()
  if (!line) return null

  // 1) Labeled key:value or key=value pairs (supports English & Thai labels)
  const labeled = {}
  const pairRe = /([A-Za-zก-๙_][A-Za-zก-๙0-9_\s]{0,16}?)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g
  let m
  let count = 0
  while ((m = pairRe.exec(line)) !== null) {
    const label = m[1].trim()
    const num = Number(m[2])
    if (label && Number.isFinite(num)) {
      labeled[label] = num
      count++
    }
  }
  if (count > 0) return labeled

  // 2) Pure CSV or space-separated numbers
  if (/^-?\d+(?:\.\d+)?(?:[\s,;]+-?\d+(?:\.\d+)?)*$/.test(line)) {
    const nums = line.split(/[\s,;]+/).map(Number).filter(Number.isFinite)
    if (nums.length > 0) {
      const out = {}
      nums.forEach((n, idx) => { out[`CH${idx + 1}`] = n })
      return out
    }
  }
  return null
}

// ---------- Web Audio API Gentle Beep Helper ----------
let sharedAudioCtx = null

export function playBeepSound(freq = 880, durationMs = 140) {
  if (typeof window === 'undefined') return
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return
  try {
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx()
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume()
    const now = sharedAudioCtx.currentTime
    const dur = Math.max(0.03, Math.min(2.0, Number(durationMs) / 1000))
    const f = Math.max(120, Math.min(6000, Number(freq) || 880))
    const osc = sharedAudioCtx.createOscillator()
    const gain = sharedAudioCtx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f, now)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur)
    osc.connect(gain)
    gain.connect(sharedAudioCtx.destination)
    osc.start(now)
    osc.stop(now + dur + 0.02)
  } catch {
    // Gracefully ignore audio autoplay restrictions
  }
}
