import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyPlan, readPlan, packPlan } from '../../house-plan.js'
import { drawShape } from '../../house-drawing.js'

const draw = (plan,tool,start,end=start,floor='wood') =>
  drawShape(plan,tool,start,end,0,'#bb7755',floor)

test('reversed room preview is non-destructive and creates four walls plus flooring',()=>{
  const plan = emptyPlan()
  const room = draw(plan,'room',65,0)
  assert.equal(room.cells.length,24)
  assert.match(room.message,/6 × 4/)
  assert.deepEqual(plan,emptyPlan())
  assert.ok(room.apply())
  assert.equal(plan.filter(c=>c.item==='wall').length,16)
  assert.equal(plan.filter(c=>c.floor==='wood').length,24)
  assert.equal(plan[20].turn,1)
  assert.equal(plan[1].turn,0)
  assert.deepEqual(readPlan(packPlan(plan,[]),[]),plan)
})

test('walls align with the dominant drag direction, never wrapping at grid edges',()=>{
  const plan = emptyPlan()
  assert.deepEqual(draw(plan,'wall',39,16).cells,[39,38,37,36])
  assert.deepEqual(draw(plan,'wall',398,319).cells,[398,378,358,338,318])
  assert.equal(draw(plan,'room',0,399).cells.length,400)
  for(const i of [-1,400,4.2]) assert.equal(draw(plan,'wall',0,i).apply(),false)
})

test('door and window snap to straight walls; fill respects openings and room boundaries',()=>{
  const plan = emptyPlan()
  draw(plan,'room',0,65).apply()
  assert.equal(draw(plan,'door',0).apply(),false)
  assert.equal(draw(plan,'window',21).apply(),false)
  assert.ok(draw(plan,'door',20).apply())
  assert.ok(draw(plan,'window',1).apply())
  assert.equal(plan[20].turn,1)
  assert.equal(plan[1].turn,0)
  assert.equal(draw(plan,'fill',399).apply(),false)
  const fill=draw(plan,'fill',21,21,'tile')
  assert.equal(fill.cells.length,8)
  assert.ok(fill.apply())
  assert.equal(plan.filter(c=>c.floor==='tile').length,8)
  plan[2].item=null
  assert.equal(draw(plan,'fill',21).apply(),false)
})

test('objects block conflicting walls and rooms atomically; floor painting preserves devices',()=>{
  const plan = emptyPlan()
  Object.assign(plan[21],{item:'fan',unitId:7})
  for (const tool of ['room','wall']) assert.equal(draw(plan,tool,21,64).apply(),false)
  assert.equal(draw(plan,'room',0,22).apply(),false)
  assert.equal(plan.filter(c=>c.floor || c.item).length,1)
  draw(plan,'tile',0,42).apply()
  assert.equal(plan.filter(c=>c.floor==='tile').length,9)
  assert.equal(plan[21].unitId,7)
  assert.equal(plan[21].item,'fan')
})
