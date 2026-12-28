import test from 'node:test'
import assert from 'node:assert/strict'
import { nkpBoard } from '../../nkp-board.js'
import { classifyPinRole, describePin, evaluatePinCompatibility } from '../../pin-guide.js'

test('describePin produces clear Thai descriptions for board and component pins', () => {
  const boardUnit = { type: 'board' }
  const a0 = { unit: boardUnit, name: 'GPIO39', port: 'A0', isJst: true }
  const info = describePin(a0, { board: nkpBoard })
  assert.equal(info.title, 'A0 (GPIO39)')
  assert.equal(info.tone, 'jst')
  assert.match(info.desc, /A0/)

  const ledUnit = { type: 'led' }
  const ledA = { unit: ledUnit, name: 'A' }
  const ledInfo = describePin(ledA, { componentLabel: 'LED' })
  assert.equal(ledInfo.tone, 'signal')
  assert.match(ledInfo.desc, /220Ω/)
})

test('evaluatePinCompatibility highlights valid JST, Servo, Power/GND, and flags shorts', () => {
  const board = { type: 'board' }
  const sensor = { type: 'ldr01' }
  const servo = { type: 'servo' }
  const pump = { type: 'water_pump' }

  const pinA0 = { unit: board, name: 'GPIO39', port: 'A0', isJst: true }
  const pinJst = { unit: sensor, name: 'JST 2.0', isJst: true }
  const pinServoBoard = { unit: board, name: 'GPIO23', port: 'SERVO1', isServo: true }
  const pinServoPart = { unit: servo, name: 'SERVO', isServo: true }
  const pin5v = { unit: board, name: '5V' }
  const pinGnd = { unit: board, name: 'GND' }
  const pinM1 = { unit: board, name: 'M1' }
  const pinPumpPos = { unit: pump, name: '+' }
  const pinPumpNeg = { unit: pump, name: '-' }

  assert.equal(evaluatePinCompatibility(pinJst, pinA0).status, 'recommended')
  assert.equal(evaluatePinCompatibility(pinJst, pin5v).status, 'incompatible')
  assert.equal(evaluatePinCompatibility(pinServoPart, pinServoBoard).status, 'recommended')
  assert.equal(evaluatePinCompatibility(pinServoPart, pinA0).status, 'incompatible')
  assert.equal(evaluatePinCompatibility(pin5v, pinGnd).status, 'danger')
  assert.equal(evaluatePinCompatibility(pinM1, pinPumpPos).status, 'recommended')
  assert.equal(evaluatePinCompatibility(pinGnd, pinPumpNeg).status, 'recommended')
  assert.equal(classifyPinRole(pinM1), 'motor')
  const pinM6Return = { unit: board, name: 'M6-' }
  assert.equal(classifyPinRole(pinM6Return), 'motor-return')
  assert.equal(evaluatePinCompatibility(pinM6Return, pinPumpNeg).status, 'recommended')
})

test('hover advice follows the battery header rules that connect() enforces', () => {
  const pin = (type, name, extra = {}) => ({ name, unit: { type }, ...extra })
  const header = pin('board', '5V', { isBattery: true })
  const status = (a, b, options) => evaluatePinCompatibility(a, b, options).status
  assert.equal(status(pin('fan', '+'), header), 'incompatible')
  assert.equal(status(pin('battery', '+'), pin('board', 'GPIO32', { isJst: true })), 'incompatible')
  assert.equal(status(pin('battery', '+'), header), 'recommended')
  assert.equal(status(pin('battery', '-'), header), 'recommended')
  const movingWire = { end: 'b', wire: { kind: 'wire', a: pin('battery', '+'), b: header } }
  assert.equal(status(pin('battery', '+'), pin('board', '5V'), { movingWire }), 'incompatible')
})
