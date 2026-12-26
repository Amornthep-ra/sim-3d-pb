// Finds code this simulator runs but PBIDE cannot compile, or that behaves differently on a real NKP_ONE.
// PBIDE compiles the sketch as C++ exactly as written, with ESP32 core 3.x, NKP_ONE.h and its installed plugins.
import { isPbideName } from './pbide-names.js'

// Commands that exist only in this web app → what to write instead.
const WEB_ONLY = {
  IO15: 'wait()', OK: 'wait()',
  SW1: 'digitalRead(15) == LOW', sw1: 'digitalRead(15) == LOW', buttonRead: 'digitalRead(15) == LOW',
  knobRead: '_Knob()', knob: 'map(_Knob(), 0, 4095, 0, 100)',
  ultrasonicRead: 'readDistance(TRIG, ECHO)',
  dhtReadTemp: 'DHT dht(33, DHT11); แล้ว dht.readTemperature()',
  dhtReadHumid: 'DHT dht(33, DHT11); แล้ว dht.readHumidity()',
  ds18b20Read: 'DallasTemperature แล้ว .getTemperatureC(0)',
  bh1750Begin: 'BH1750FVI แล้ว .begin()', bh1750ReadLux: 'BH1750FVI แล้ว .GetLightIntensity()',
  sht31Begin: 'Adafruit_SHT31 แล้ว .begin(0x44)', sht31ReadTemp: 'Adafruit_SHT31 แล้ว .readTemperature()',
  sht31ReadHumid: 'Adafruit_SHT31 แล้ว .readHumidity()',
  oled: 'display.clear(), display.drawString(x, y, ข้อความ) และ display.display()',
  motor_stop: 'motor(ช่อง, 0) หรือ ao()', sound: 'tone(12, ความถี่, เวลา)',
  set_IMU: 'initIMU()', IMU_begin: 'initIMU()', Read_angle: 'getPitch(), getRoll() หรือ getYaw()',
  NKP_V2: 'NKP_ONE()', AM2302: 'DHT22', RHT03: 'DHT22',
}
WEB_ONLY.OLED = WEB_ONLY.oled

// Declared by NKP_ONE.h, NKP_ONE_IMU.h and the plugins.
const BOARD_NAMES = new Set(['NKP_ONE', 'display', 'Servo', '_Knob', 'in', 'in_pullup', 'out', 'analog', 'readline',
  'readDistance', 'Read_Color_TCS', 'wait', 'servo', 'motor', 'ao', 'aot', 'MT', 'fd', 'bk', 'sl', 'sr',
  'beep', 'beep_on', 'beep_off', 'voltage_sensor'])
const IMU_NAMES = new Set(['initIMU', 'updateIMU', 'updateIMU_fine_offset_Yaw', 'resetGyro', 'resetContinuousYaw',
  'getYaw', 'getPitch', 'getRoll', 'getContinuousYaw'])
const OBJECT_HEADERS = {
  OneWire: 'OneWire', DallasTemperature: 'DallasTemperature', BH1750FVI: 'BH1750FVI', Adafruit_SHT31: 'Adafruit_SHT31',
}

const NUMBER_TYPES = {
  analogRead: 'unsigned short', readDistance: 'long', map: 'long', random: 'long',
  millis: 'unsigned long', micros: 'unsigned long', toInt: 'long', parseInt: 'long', length: 'unsigned int',
  dhtReadTemp: 'float', dhtReadHumid: 'float', ds18b20Read: 'float', bh1750ReadLux: 'float',
  sht31ReadTemp: 'float', sht31ReadHumid: 'float', GetLightIntensity: 'unsigned short',
  getTemperatureC: 'float', getTemperatureF: 'float', getTempCByIndex: 'float', getTempFByIndex: 'float',
  readTemperature: 'float', readHumidity: 'float', toFloat: 'float', parseFloat: 'float',
  float: 'float', int: 'int', digitalRead: 'int', knobRead: 'int', readLine: 'int',
}
const STRING_TYPES = new Set(['readString', 'readStringUntil', 'String'])
const RANK = ['int', 'unsigned int', 'long', 'unsigned long', 'float', 'double']
const promote = type => ['bool', 'boolean', 'byte', 'char', 'signed char', 'unsigned char', 'short', 'unsigned short'].includes(type) ? 'int' : type
const isText = type => type === 'text' || type === 'String' // text: a "literal", which is no String in C++
const isNumber = type => Boolean(type) && !isText(type) && type !== 'void'
const isFraction = type => type === 'float' || type === 'double'
const sameType = { boolean: 'bool', byte: 'unsigned char' }

export function checkPbide(program) {
  const issues = new Map()
  const report = (line, message) => {
    if (!issues.has(message)) issues.set(message, { line, message })
  }
  const { includes, uses, names, functions } = program
  const usesBoard = uses.find(({ name }) => BOARD_NAMES.has(name) || Object.hasOwn(WEB_ONLY, name))

  // ── headers and NKP_ONE() ──
  if (!includes.has('NKP_ONE') && (usesBoard || !includes.has('Arduino'))) {
    report(1, 'เพิ่ม #include <Arduino.h> และ #include "NKP_ONE.h" ที่ต้นโค้ด')
  }
  if (includes.has('Servo')) report(includes.get('Servo'), 'ลบ #include <Servo.h> ออก เพราะ NKP_ONE.h มี Servo ให้แล้ว')
  if (includes.has('NKP_V2')) report(includes.get('NKP_V2'), 'เปลี่ยน NKP_V2.h เป็น NKP_ONE.h')
  for (const node of program.globals) {
    if (node.kind === 'dhtDecl' && !includes.has('DHT')) report(node.line, 'เพิ่ม #include "DHT.h"')
    const header = node.kind === 'objectDecl' && OBJECT_HEADERS[node.type]
    if (header && !includes.has(header) && !(header === 'OneWire' && includes.has('DallasTemperature'))) {
      report(node.line, `เพิ่ม #include <${header}.h>`)
    }
  }
  const imu = uses.find(({ name }) => IMU_NAMES.has(name))
  if (imu && !includes.has('NKP_ONE_IMU')) report(imu.line, 'เพิ่ม #include "NKP_ONE_IMU.h"')
  if (usesBoard && !program.setup.some(stmt => stmt.kind === 'nkpInit')) {
    report(usesBoard.line, 'เรียก NKP_ONE(); เป็นคำสั่งแรกใน setup() เพื่อเปิดจอ ปุ่ม และมอเตอร์')
  }

  // ── names ──
  for (const { name, line, args } of uses) {
    if (Object.hasOwn(WEB_ONLY, name)) report(line, `${name} มีเฉพาะในเว็บนี้ ให้ใช้ ${WEB_ONLY[name]}`)
    else if (name === 'beep' && args > 1) report(line, 'beep(ความถี่, เวลา) มีเฉพาะในเว็บนี้ ให้ใช้ tone(12, ความถี่, เวลา)')
    else if (name === 'ao' && args) report(line, 'ao() หยุดมอเตอร์ทุกช่องและไม่รับค่า ให้ใช้ motor(ช่อง, 0)')
    else if (args === undefined && /^M\d$/.test(name)) report(line, `${name} ไม่ใช่ขา GPIO ให้ใช้ motor(${name[1]}, 100) เพื่อเปิด และ motor(${name[1]}, 0) เพื่อปิด`)
    else if (args === undefined && /^(GPIO|IO)\d+$/i.test(name)) report(line, `ชื่อขา ${name} มีเฉพาะในเว็บนี้ ให้ใช้เลขขา ${name.replace(/\D/g, '')}`)
    else if (args === undefined && !BOARD_NAMES.has(name) && !/^(A\d|DHT\d+|AM2301)$/.test(name)) report(line, `ชื่อขา ${name} มีเฉพาะในเว็บนี้ ให้ใช้เลขขา GPIO`)
  }
  for (const { name, line, kind } of names) {
    if (isPbideName(name, kind)) report(line, `ชื่อ ${name} ซ้ำกับชื่อที่ PBIDE ใช้อยู่ ให้เปลี่ยนชื่อ เช่น ${name}_1`)
  }

  // ── types ──
  let scopes = [new Map()]
  const variable = name => scopes.findLast(scope => scope.has(name))?.get(name)
  const declare = (name, type) => scopes.at(-1).set(name, sameType[type] ?? type)

  function common(a, b) {
    if (!isNumber(a) || !isNumber(b)) return null
    const [x, y] = [promote(a), promote(b)]
    if (x === 'unsigned int' && y === 'long' || x === 'long' && y === 'unsigned int') return 'unsigned long'
    return RANK[Math.max(RANK.indexOf(x), RANK.indexOf(y))]
  }

  // Initialising, passing or returning a value. ESP32 core 3.x has no implicit String(number) there.
  function checkValue(expr, to, line) {
    const from = typeOf(expr)
    if (to === 'String' && isNumber(from)) report(line, 'เก็บหรือแสดงตัวเลขเป็นข้อความต้องครอบด้วย String(...)')
    else if (isNumber(to) && isText(from)) {
      report(line, `แปลงข้อความเป็นตัวเลขต้องใช้ ${isFraction(to) ? '.toFloat()' : '.toInt()'}`)
    }
  }

  // text = 5 works: String has an assignment for numbers.
  function checkAssignment({ name, expr, line }) {
    if (variable(name) === 'String') typeOf(expr)
    else checkValue(expr, variable(name), line)
  }

  function binary({ op, left, right, line }) {
    const [a, b] = [typeOf(left), typeOf(right)]
    if (op === '&&' || op === '||') return 'bool'
    if (op === '+' && (isText(a) || isText(b))) {
      if (a !== 'String' && b !== 'String') report(line, 'ต่อข้อความกับค่าอื่นต้องเริ่มด้วย String เช่น String("ค่า: ") + x')
      return 'String'
    }
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
      if (isText(a) !== isText(b) && a && b) report(line, 'เปรียบเทียบข้อความกับตัวเลขไม่ได้ ให้แปลงตัวเลขด้วย String(...) ก่อน')
      else if (a === 'text' && b === 'text') report(line, 'เปรียบเทียบข้อความต้องครอบด้านแรกด้วย String(...)')
      return 'bool'
    }
    if (isText(a) || isText(b)) report(line, `ใช้ ${op} กับข้อความไม่ได้`)
    if (op === '%' && (isFraction(a) || isFraction(b))) report(line, 'ใช้ % กับเลขทศนิยมไม่ได้ ให้ครอบด้วย int(...)')
    return common(a, b)
  }

  function typeOf(expr) {
    switch (expr?.kind) {
      case 'lit': return typeof expr.value === 'string' ? 'text' : expr.type === 'float' ? 'double' : expr.type ?? 'int'
      case 'var': return variable(expr.name)
      case 'index': typeOf(expr.index); return variable(expr.name)
      case 'bin': return binary(expr)
      case 'unary': {
        const type = typeOf(expr.arg)
        return expr.op === '!' ? 'bool' : promote(type)
      }
      case 'callExpr': return callType(expr)
      case 'hwRead': return NUMBER_TYPES[expr.fn] ?? 'int'
      case 'ultrasonicRead': return 'long'
      case 'nkpKnob': return 'long'
      case 'nkpColor':
      case 'imu': return 'float'
      case 'dhtMethod': return expr.method === 'read' ? 'bool' : 'float'
      case 'serialRead':
        return STRING_TYPES.has(expr.method) ? 'String' : NUMBER_TYPES[expr.method] ?? 'int'
      case 'object':
        expr.args.forEach((arg, i) => {
          if ((expr.method === 'drawString' && i === 2) || expr.method === 'getStringWidth') checkValue(arg, 'String', expr.line)
          else typeOf(arg)
        })
        return NUMBER_TYPES[expr.method] ?? 'int'
      case 'strMethod': {
        if (expr.expr) typeOf(expr.expr)
        if (['trim', 'toUpperCase', 'toLowerCase'].includes(expr.method)) {
          report(expr.line, `${expr.method}() แก้ตัวแปรเดิมและไม่คืนค่า ให้เรียกเป็นบรรทัดแยก เช่น s.${expr.method}();`)
          return 'String'
        }
        return NUMBER_TYPES[expr.method] ?? 'int'
      }
      case 'builtin': return builtinType(expr)
    }
    walk(expr)
    return null
  }

  function builtinType({ fn, args, line }) {
    const types = args.map(typeOf)
    if (fn === 'String') return 'String'
    if (fn === 'isnan') return 'bool'
    if (isText(types[0])) {
      report(line, `แปลงข้อความเป็นตัวเลขต้องใช้ ${fn === 'float' ? '.toFloat()' : '.toInt()'}`)
    }
    if (fn === 'min' || fn === 'max') {
      if (isNumber(types[0]) && isNumber(types[1]) && types[0] !== types[1]) {
        report(line, `${fn}(a, b) ต้องเป็นชนิดเดียวกันทั้งสองค่า เช่น ${fn}(int(a), int(b))`)
      }
      return types[0]
    }
    if (fn === 'constrain') return common(types[0], common(types[1], types[2]))
    if (fn === 'abs') return promote(types[0])
    if (['sqrt', 'pow', 'round'].includes(fn)) return types.every(type => type === 'float') ? 'float' : 'double'
    return NUMBER_TYPES[fn] ?? null
  }

  function callType({ name, args, line }) {
    const fn = functions.get(name)
    if (line < fn.declaredAt) {
      report(line, `ย้ายฟังก์ชัน ${name} ไปไว้เหนือบรรทัดที่เรียกใช้ หรือประกาศ ${fn.returnType} ${name}(${fn.params.map(p => p.dataType).join(', ')}); ไว้ก่อน`)
    }
    args.forEach((arg, i) => checkValue(arg, fn.params[i].dataType, line))
    return sameType[fn.returnType] ?? fn.returnType
  }

  // ── statements ──
  const modes = new Set()
  const reads = new Map()
  let returnType = 'void'

  function scoped(body) {
    scopes.push(new Map())
    walk(body)
    scopes.pop()
  }

  function walk(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    switch (node.kind) {
      case 'declare':
        checkValue(node.expr, node.dataType, node.line)
        declare(node.name, node.dataType)
        return
      case 'arrayDecl':
        typeOf(node.sizeExpr)
        node.elements.forEach(value => checkValue(value, node.dataType, node.line))
        declare(node.name, node.dataType)
        return
      case 'assign':
        if (!node.inPlace) checkAssignment(node)
        return
      case 'arrayAssign':
        typeOf(node.index)
        checkAssignment(node)
        return
      case 'callStmt': callType(node); return
      case 'return': if (node.expr) checkValue(node.expr, returnType, node.line); return
      case 'if':
        typeOf(node.cond)
        scoped(node.thenBody)
        scoped(node.elseBody)
        return
      case 'while':
      case 'doWhile':
        typeOf(node.cond)
        scoped(node.body)
        return
      case 'for':
        scopes.push(new Map())
        walk(node.init)
        typeOf(node.cond)
        walk(node.step)
        scoped(node.body)
        scopes.pop()
        return
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) walk(value)
      else if (value?.kind) typeOf(value)
    }
  }

  // Pins are plain names after compile() unless the sketch computes them.
  function collectPins(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(collectPins); return }
    if (node.kind === 'mode' || node.setMode || node.mode) modes.add(typeof node.pin === 'string' ? node.pin : '*')
    else if (node.kind === 'hwRead' && node.fn === 'digitalRead' && typeof node.pin === 'string') {
      if (!reads.has(node.pin)) reads.set(node.pin, node.line)
    }
    Object.values(node).forEach(collectPins)
  }

  walk(program.globals)
  const bodies = [
    { body: program.setup, returnType: 'void', params: [] },
    { body: program.loop, returnType: 'void', params: [] },
    ...functions.values(),
  ]
  for (const fn of bodies) {
    returnType = fn.returnType
    scopes = [scopes[0], new Map()]
    for (const param of fn.params) declare(param.name, param.dataType)
    walk(fn.body)
    collectPins(fn.body)
  }
  if (!modes.has('*')) {
    for (const [pin, line] of reads) {
      const number = pin.replace('GPIO', '')
      if (/^\d+$/.test(number) && number !== '15' && !modes.has(pin)) {
        report(line, `ตั้ง pinMode(${number}, INPUT); ใน setup() ก่อนใช้ digitalRead(${number})`)
      }
    }
  }
  return [...issues.values()].sort((a, b) => a.line - b.line)
}
