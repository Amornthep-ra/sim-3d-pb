import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyPlan, examplePlan, install, packPlan, readPlan, removeItem } from '../../house-plan.js'

const led = {id:5,type:'led'}
const color = '#12aabb'

test('20x20 plan preserves materials, wall colours and connections', () => {
  const plan = examplePlan()
  assert.equal(plan.length,400)
  assert.ok(install(plan,399,led,1,color))
  const rows = packPlan(plan,[led])
  assert.deepEqual(readPlan(rows,[led]),plan)
  assert.equal(readPlan(rows,[{id:5,type:'servo'}])[399].unitId,null)
  assert.equal(readPlan(rows,[])[399].floor,'grass')
})

test('moving an LED preserves floors and rejects occupied and out-of-bounds cells', () => {
  const plan = emptyPlan()
  plan[0].floor = 'wood'
  plan[4].item = 'lamp'
  plan[5].item = 'wall'
  assert.ok(install(plan,0,led,1,color))
  for (const i of [-1,400,5]) assert.equal(install(plan,i,led,1,color),false)
  assert.equal(plan[0].unitId,5)
  assert.ok(install(plan,4,led,0,color))
  assert.equal(plan[0].floor,'wood')
  assert.equal(plan[0].item,null)
  assert.equal(plan[4].unitId,5)
  removeItem(plan[4])
  assert.equal(plan[4].unitId,null)
})

test('ignore duplicate bindings, invalid coordinates and malformed imported data', () => {
  const row = [0,null,'lamp',color,0,5,'led']
  const plan = readPlan([row,[1,...row.slice(1)],[400,...row.slice(1)],
    [2,'__proto__','tree','red'],[3,null,null,color,0,9,{toString:0}]], [led])
  assert.equal(plan.length,400)
  assert.equal(plan.filter(c=>c.item || c.floor).length,1)
})
