import test from 'node:test'
import assert from 'node:assert/strict'
import { hasBoardPower, batteryFeed, jstPowered, createSignalNetwork } from '../../circuit-power.js'
import { getBoardSockets } from '../../nkp-board.js'

function part(type, names) {
  const unit = {type, pins:{}, sockets:[]}
  for (const name of names) unit.pins[name] = {name, unit}
  return unit
}

const wire = (a,b) => ({kind:'wire', a, b})

test('Power switch and USB jointly gate direct loads, JST, outputs and pullups', () => {
  const board = part('board', ['5V','3V3','VBUS','GND','GPIO1','GPIO2'])
  const pump = part('water_pump', ['+','-'])
  const fan = part('mini_fan', ['+','-'])
  const sensor = part('dht11', ['S'])
  const connections = [{kind:'jst', a:board.pins.GPIO1, b:sensor.pins.S}]
  for (const load of [pump,fan]) connections.push(wire(board.pins['5V'], load.pins['+']), wire(board.pins.GND, load.pins['-']))
  for (const [on, usb, expected] of [[true,true,true],[false,true,false],[true,false,false],[false,false,false]]) {
    const powered = hasBoardPower(on, 'none', usb)
    const level = createSignalNetwork({units:[board,pump,fan,sensor], connections, powered,
      modes:{GPIO1:'INPUT_PULLUP', GPIO2:'OUTPUT'}, outputs:{GPIO2:1}})
    assert.equal(jstPowered(sensor,connections,powered), expected)
    assert.equal(jstPowered(sensor,[],powered), false)
    for (const pin of Object.values(board.pins)) {
      assert.equal(level(pin), expected ? (pin.name==='GND' ? 0 : 1) : undefined)
    }
    for (const load of [pump,fan]) assert.equal(level(load.pins['+'])===1 && level(load.pins['-'])===0, expected)
  }
})

test('LED safety path follows closed switches and active relay contacts and excludes only resistors', () => {
  const board = part('board', ['5V','GND'])
  const sw = part('switch', ['1','2'])
  const relay = part('relay01', ['C','NO','NC'])
  const led = part('led', ['A','K'])
  const resistor = part('resistor', ['1','2'])
  const connections = [wire(board.pins['5V'], sw.pins[1]), wire(sw.pins[2], led.pins.A),
    wire(led.pins.K, relay.pins.C), wire(relay.pins.NO, board.pins.GND)]
  const read = energized => {
    const level = createSignalNetwork({units:[board,sw,relay,led,resistor], connections,
      modes:{}, outputs:{}, powered:true, isRelayEnergized:()=>energized})
    return [level(led.pins.A)===1 && level(led.pins.K)===0, level(led.pins.A,true)===1 && level(led.pins.K,true)===0]
  }
  assert.deepEqual(read(true), [false,false])
  sw.closed = true
  assert.deepEqual(read(false), [false,false])
  assert.deepEqual(read(true), [true,true])
  connections.pop()
  connections.push(wire(relay.pins.NC, resistor.pins[1]),wire(resistor.pins[2],board.pins.GND))
  assert.deepEqual(read(false), [true,false])
  connections.push(wire(relay.pins.NC,board.pins.GND))
  assert.deepEqual(read(false), [true,true])
})

test('A battery feeds the board only when + reaches 5V and - reaches GND', () => {
  const board = part('board', ['5V','GND','M1'])
  board.sockets = []
  const battery = part('battery', ['+','-'])
  const feed = (plus, minus, extra = []) => batteryFeed([board, battery], [
    ...(plus ? [wire(battery.pins['+'], plus)] : []),
    ...(minus ? [wire(battery.pins['-'], minus)] : []),
    ...extra,
  ]).state
  const {'5V': vcc, GND: gnd, M1: motor} = board.pins
  assert.equal(feed(), 'none')
  assert.equal(feed(vcc), 'none')
  assert.equal(feed(vcc, gnd), 'ok')
  assert.equal(feed(gnd, vcc), 'short') // reversed
  assert.equal(feed(gnd), 'short')
  assert.equal(feed(motor, gnd), 'short')
  assert.equal(feed(vcc, gnd, [wire(vcc, gnd)]), 'short')
  assert.equal(feed(null, null, [wire(battery.pins['+'], battery.pins['-'])]), 'short')
})

test('Buttons to 5V or GND do not short a good battery, a lead on the wrong terminal does', () => {
  const board = part('board', ['5V','GND','GPIO1'])
  const battery = part('battery', ['+','-'])
  const button = Object.assign(part('switch', ['1','2']), {closed:true})
  const {'5V': vcc, GND: gnd, GPIO1: gpio} = board.pins
  const {'+': plus, '-': minus} = battery.pins
  const state = connections => batteryFeed([board, battery, button], connections).state
  const good = [wire(plus, vcc), wire(minus, gnd)]
  const press = from => [wire(from, button.pins['1']), wire(button.pins['2'], gpio)]
  assert.equal(state([...good, ...press(gnd)]), 'ok')
  assert.equal(state([...good, ...press(minus)]), 'ok')
  assert.equal(state([...good, ...press(vcc)]), 'ok')
  assert.equal(state([...good, ...press(plus)]), 'short') // 7.4V straight into a GPIO
  assert.equal(state([wire(plus, vcc), wire(minus, gpio)]), 'short')
  assert.equal(state([...good, wire(vcc, button.pins['1']), wire(button.pins['2'], gnd)]), 'short')
})

test('USB or a good battery powers the board, a miswired battery never does', () => {
  assert.equal(hasBoardPower(true, 'none', true), true)
  assert.equal(hasBoardPower(true, 'ok', false), true)
  assert.equal(hasBoardPower(true, 'none', false), false)
  assert.equal(hasBoardPower(true, 'short', true), false)
  assert.equal(hasBoardPower(false, 'ok', true), false)
})

test('the battery header powers like the screw terminals, and using both is flagged', () => {
  const unit = { type: 'board', pins: {} }
  unit.sockets = getBoardSockets('nkp_one').map(meta => ({ unit, name: meta.name, isBattery: meta.battery }))
  for (const socket of unit.sockets) unit.pins[socket.name] ??= socket
  const header = name => unit.sockets.find(s => s.isBattery && s.name === name)
  const battery = () => {
    const b = { type: 'battery', pins: {} }
    for (const name of ['+', '-']) b.pins[name] = { unit: b, name }
    return b
  }
  const wire = (a, b) => ({ a, b, kind: 'wire' })
  const [one, two] = [battery(), battery()]
  const plug = [wire(one.pins['+'], header('5V')), wire(one.pins['-'], header('GND'))]
  const plugged = batteryFeed([unit, one], plug)
  assert.deepEqual([plugged.state, plugged.dual], ['ok', false])
  const both = batteryFeed([unit, one, two],
    [...plug, wire(two.pins['+'], unit.pins['5V']), wire(two.pins['-'], unit.pins.GND)])
  assert.deepEqual([both.state, both.dual], ['ok', true])
})
