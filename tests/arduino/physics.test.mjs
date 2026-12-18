import test from 'node:test'
import assert from 'node:assert/strict'
import { transfer, evaporation, integrate, chamberStep } from '../../environment-physics.js'

test('empty and paused tanks supply nothing, partial last flow is conserved', () => {
  assert.deepEqual(transfer(0, 1), { delivered: 0, used: 0 })
  assert.deepEqual(transfer(50, 0), { delivered: 0, used: 0 })
  assert.deepEqual(transfer(0.5, 60), { delivered: 2, used: 0.5 })
  assert.equal(transfer(80, 0.35).delivered.toFixed(2), '3.00')
})
test('dry sunny weather accelerates evaporation, rain reverses it', () => {
  const air = { auto:true, light:40, temp:26, humid:70 }
  assert.ok(evaporation({...air, light:100, temp:36}) > evaporation(air))
  assert.ok(evaporation({...air, rain:true}) < 0)
  const pot = {}
  let value = 50
  for(let i=0;i<40;i++) value += integrate(pot,'water',-0.2,0.25,value,100)
  assert.equal(value,48)
})
test('fan cools to ambient without overshoot or changing paused values', () => {
  const unit = {sim:{temp:35}}
  assert.equal(chamberStep(unit,{auto:false,seconds:0},1),35)
  assert.equal(chamberStep(unit,{auto:false,seconds:1},1),33)
  assert.equal(chamberStep(unit,{auto:false,seconds:60},1),26)
  assert.equal(chamberStep(unit,{auto:false,seconds:60},0),35)
})
