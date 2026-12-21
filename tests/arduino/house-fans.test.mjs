import test from 'node:test'
import assert from 'node:assert/strict'
import { fanOptions, connectFan } from '../../house-fans.js'
import { traceWiring } from '../../house-routing.js'

function circuit() {
  const units = []
  function add(type, ...names) {
    const unit = { type, id:units.length, pins:{} }
    units.push(unit)
    for (const name of names) unit.pins[name] = {unit,name}
    return unit
  }
  const board = add('board','GND','5V')
  for (const [i,n] of [39,34,32,35,25,33,27,26,13].entries()) {
    const port = 'A' + i, name = 'GPIO' + n
    board.pins[port] = board.pins[name] = {unit:board,port,name}
  }
  const fan = () => add('mini_fan','+','-')
  const relay = () => add('relay01','JST 2.0','NO','C','NC')
  return {units,board:board.pins,fan,relay,add}
}

test('sharing and splitting fan groups preserve the old circuit, other fans and ground', () => {
  const {units,board,fan,relay} = circuit()
  const a = fan(), b = fan()
  const single = connectFan(units, [], a, 'new:A2', relay)
  const choice = fanOptions(units,single,null)[0]
  assert.equal(choice.port,'A2')
  const shared = connectFan(units,single,b,choice.key,relay)
  assert.equal(single.length,4)
  assert.equal(shared.length,6)
  assert.equal(units.length,4)
  assert.deepEqual(connectFan(units,shared,b,choice.key,relay),shared)
  const separate = connectFan(units,shared,b,'new:A5',relay)
  assert.equal(separate.length,8)
  assert.ok(separate.includes(shared.find(w=>w.a===b.pins['-'] && w.b===board.GND)))
  const gpio = (load,links) => traceWiring(load,units,links)[0].pin
  assert.equal(gpio(a,separate),'GPIO32')
  assert.equal(gpio(b,separate),'GPIO33')
  assert.equal(gpio(b,shared),'GPIO32')
})

test('only unused output sockets offered and stale or custom connections rejected before creation', () => {
  const {units,board,fan,relay,add} = circuit()
  const f = fan(), resistor = add('resistor','1','2')
  const links = [{a:resistor.pins[1], b:{...board.A4}, kind:'wire'}]
  assert.deepEqual(fanOptions(units,links,null).map(o=>o.port),['A2','A5','A6','A7','A8'])
  assert.throws(()=>connectFan(units,links,f,'new:A4',relay))
  links.push({a:board['5V'],b:f.pins['+'],kind:'wire'})
  assert.deepEqual(fanOptions(units,links,f),[])
  assert.throws(()=>connectFan(units,links,f,'new:A2',relay))
  assert.equal(units.length,3)
})

test('relay serving another appliance cannot be repurposed for fan groups', () => {
  const {units,fan,relay,add} = circuit()
  const f = fan(), pump = add('water_pump','+','-')
  const links = connectFan(units,[],f,'new:A2',relay)
  const option = fanOptions(units,links,null)[0]
  links.push({a:option.relay.pins.NO,b:pump.pins['+'],kind:'wire'})
  assert.ok(fanOptions(units,links,null).every(o=>o.port!=='A2'))
  assert.deepEqual(fanOptions(units,links,f),[])
})
