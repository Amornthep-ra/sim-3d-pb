import test from 'node:test'
import assert from 'node:assert/strict'
import { traceWiring } from '../../house-routing.js'

function fixture() {
  const units = []
  const wires = []
  function add(type, ...names) {
    const unit = { type, id: units.length, pins: {} }
    for (const name of names) unit.pins[name] = { unit, name }
    units.push(unit)
    return unit.pins
  }
  function wire(a, b, kind = 'wire') {
    wires.push({ a, b, kind })
  }
  const board = add('board', 'GPIO32', 'GPIO23', '5V', 'GND')
  board.GPIO32.port = 'A2'
  board.GPIO23.port = 'SERVO1'
  return { add, wire, board, wires, trace: pins => traceWiring(Object.values(pins)[0].unit, units, wires) }
}

test('direct routes use socket names, port aliases and cable indexes regardless of direction', () => {
  const { add, wire, board, trace } = fixture()
  const soil = add('soil01', 'JST 2.0')
  const servo = add('servo', 'SERVO')
  const sensor = add('ir_sensor', 'AO', 'GND')
  wire(board.GPIO32, soil['JST 2.0'], 'jst')
  wire(servo.SERVO, board.GPIO23, 'servo')
  wire(board.GND, sensor.GND)
  wire(sensor.AO, board.GPIO32)
  assert.match(trace(soil)[0].label, /A2 .*GPIO32/)
  assert.match(trace(servo)[0].label, /SERVO1 .*GPIO23/)
  assert.deepEqual(trace(servo)[0].wires, [1])
  assert.deepEqual(trace(sensor).map(p => p.pin), ['GPIO32', 'GND'])
  assert.deepEqual(trace(board), [])
})

test('NO and NC loads identify the relay input without crossing to the opposite contact', () => {
  const { add, wire, board, wires, trace } = fixture()
  const relay = add('relay01', 'JST 2.0', 'C', 'NC', 'NO')
  const pump = add('water_pump', '+', '-')
  const fan = add('mini_fan', '+', '-')
  wire(board['5V'], relay.C)
  wire(pump['-'], board.GND)
  wire(relay.NO, pump['+'])
  wire(fan['+'], relay.NC)
  wire(relay['JST 2.0'], board.GPIO32, 'jst')
  const path = trace(pump)[0]
  assert.deepEqual(path.units, [2, 1, 0])
  assert.deepEqual(path.wires, [2, 4])
  assert.match(path.label, /รีเลย์ #1 .*NO.*A2 .*GPIO32/)
  assert.deepEqual(trace(fan)[0].wires, [3, 4])
  assert.match(trace(fan)[0].label, /NC/)
  wires.pop()
  assert.deepEqual(trace(pump).map(p => p.pin), ['GND'])
  assert.deepEqual(trace(fan), [])
})

test('LED routes through a resistor, tolerates loops, and never jumps across the board', () => {
  const { add, wire, board, trace } = fixture()
  const led = add('led', 'A', 'K')
  const resistor = add('resistor', '1', '2')
  assert.deepEqual(trace(led), [])
  wire(led.A, resistor[2])
  wire(board.GPIO23, resistor[1])
  wire(resistor[2], led.A)
  wire(led.K, board.GND)
  const paths = trace(led)
  assert.deepEqual(paths.map(p => p.pin), ['GPIO23', 'GND'])
  assert.deepEqual(paths[0].wires, [0, 1])
  assert.deepEqual(paths[0].units, [1, 2, 0])
  assert.match(paths[0].label, /ตัวต้านทาน #2/)
})
