import test from 'node:test'
import assert from 'node:assert/strict'
import { hasBoardPower, jstPowered, createSignalNetwork } from '../../circuit-power.js'

function part(type, names) {
  const unit = {type, pins:{}, sockets:[]}
  for (const name of names) unit.pins[name] = {name, unit}
  return unit
}

const wire = (a,b) => ({kind:'wire', a, b})

test('Power and USB jointly gate direct loads, JST, outputs and pullups', () => {
  const board = part('board', ['5V','3V3','VBUS','GND','GPIO1','GPIO2'])
  const pump = part('water_pump', ['+','-'])
  const fan = part('mini_fan', ['+','-'])
  const sensor = part('dht11', ['S'])
  const connections = [{kind:'jst', a:board.pins.GPIO1, b:sensor.pins.S}]
  for (const load of [pump,fan]) connections.push(wire(board.pins['5V'], load.pins['+']), wire(board.pins.GND, load.pins['-']))
  for (const [on, usb, expected] of [[true,true,true],[false,true,false],[true,false,false],[false,false,false]]) {
    const powered = hasBoardPower(on, usb)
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
