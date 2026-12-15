import test from 'node:test'
import assert from 'node:assert/strict'
import { createSoilClock, soilAdc } from './soil-simulation.js'

test('ADC clipping and full conversion', () => {
  for (let p = 0; p <= 100; p++) assert.equal(soilAdc(p), Math.round((p / 100) * 4095))
  assert.deepEqual([-10,0,49,100,114].map(soilAdc),[0,0,2007,4095,4095])
})
test('manual watering saturates and notifies only on change', () => {
  const pot = {sim:{moisture:80}}
  const events = []
  const clock = createSoilClock({getPots:()=>[pot], onChange:p=>events.push(p.sim.moisture)})
  clock.water(pot)
  clock.water(pot)
  clock.water(pot)
  assert.deepEqual(events,[95,100])
})
test('clock ticks with dynamic binding, no duplicates, background freeze, safe restart', t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const a={sim:{moisture:1}},b={sim:{moisture:20}}
  let pots=[a,b]
  const events=[]
  const clock=createSoilClock({getPots:()=>pots,onChange:p=>events.push(p)})
  clock.stop()
  clock.start()
  clock.start()
  t.mock.timers.tick(4999)
  assert.equal(events.length,0)
  t.mock.timers.tick(1)
  assert.deepEqual(events,[a,b])
  assert.equal(b.sim.moisture,19)
  globalThis.document={hidden:true}
  t.after(()=>{delete globalThis.document})
  t.mock.timers.tick(60000)
  assert.equal(b.sim.moisture,19)
  globalThis.document.hidden=false
  t.mock.timers.tick(5000)
  assert.equal(b.sim.moisture,18)
  assert.equal(a.sim.moisture,0)
  assert.deepEqual(events,[a,b,b])
  pots=[]
  t.mock.timers.tick(10000)
  assert.equal(b.sim.moisture,18)
  pots=[b]
  clock.stop()
  clock.stop()
  t.mock.timers.tick(5000)
  assert.equal(b.sim.moisture,18)
  clock.start()
  t.mock.timers.tick(5000)
  assert.equal(b.sim.moisture,17)
  clock.stop()
})
