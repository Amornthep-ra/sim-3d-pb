import test from 'node:test'
import assert from 'node:assert/strict'
import { createSignalNetwork } from '../../circuit-power.js'
import { wireFlows } from '../../wire-flow.js'

function part(type, names) {
  const unit = {type, pins:{}, sockets:[]}
  for (const name of names) unit.pins[name] = {name, unit}
  return unit
}

test('Flows leave the supply and outputs, and return to ground and inputs', () => {
  const board = part('board', ['5V','GND','GPIO1','GPIO2'])
  const resistor = part('resistor', ['1','2'])
  const led = part('led', ['A','K'])
  const sensor = part('dht11', ['S'])
  const out = {kind:'wire', a:resistor.pins['1'], b:board.pins.GPIO1} // drawn towards the board
  const mid = {kind:'wire', a:resistor.pins['2'], b:led.pins.A}
  const back = {kind:'wire', a:board.pins.GND, b:led.pins.K} // drawn from the board
  const cable = {kind:'jst', a:sensor.pins.S, b:board.pins.GPIO2}
  const connections = [out, mid, back, cable]
  const state = {units:[board,resistor,led,sensor], connections, modes:{GPIO1:'OUTPUT'}, isRelayEnergized: () => false}
  const flows = (conn, high) => wireFlows(conn, {...state,
    level: createSignalNetwork({...state, outputs:{GPIO1:high}, powered:true})})

  assert.deepEqual(flows(out, 1), [{role:'signal', reverse:true}])
  assert.deepEqual(flows(mid, 1), [{role:'signal', reverse:false}])
  assert.deepEqual(flows(back, 1), [{role:'ground', reverse:true}])
  assert.deepEqual(flows(out, 0), [])
  assert.deepEqual(flows(cable, 0), [
    {role:'power', reverse:true}, {role:'signal', reverse:false}, {role:'ground', reverse:false},
  ])
})

test('Motor terminals carry power out and take it back', () => {
  const board = part('board', ['GND','M1','M1-'])
  const fan = part('mini_fan', ['+','-'])
  const plus = {kind:'wire', a:board.pins.M1, b:fan.pins['+']}
  const minus = {kind:'wire', a:board.pins['M1-'], b:fan.pins['-']}
  const state = {units:[board,fan], connections:[plus,minus], modes:{M1:'OUTPUT', 'M1-':'OUTPUT'}, isRelayEnergized: () => false}
  const flows = (conn, on) => wireFlows(conn, {...state,
    level: createSignalNetwork({...state, outputs:{M1:on, 'M1-':0}, powered:true})})

  assert.deepEqual(flows(plus, 1), [{role:'power', reverse:false}])
  assert.deepEqual(flows(minus, 1), [{role:'ground', reverse:true}])
  assert.deepEqual(flows(minus, 0), [])
})

test('Battery leads carry power into the board and ground back out', () => {
  const board = part('board', ['5V','GND'])
  const battery = part('battery', ['+','-'])
  const plus = {kind:'wire', a:board.pins['5V'], b:battery.pins['+']}
  const minus = {kind:'wire', a:board.pins.GND, b:battery.pins['-']}
  const state = {units:[board,battery], connections:[plus,minus], modes:{}, isRelayEnergized: () => false}
  const level = createSignalNetwork({...state, outputs:{}, powered:true})
  assert.deepEqual(wireFlows(plus, {...state, level}), [{role:'power', reverse:true}])
  assert.deepEqual(wireFlows(minus, {...state, level}), [{role:'ground', reverse:false}])
})
