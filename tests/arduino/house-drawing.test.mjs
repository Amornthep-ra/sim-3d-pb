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

test('erase counts only changed cells and skips linked devices in a mixed 5 × 5 area',()=>{
  const plan = emptyPlan()
  for (const i of [0,1,2,3,4]) plan[i].item = 'wall'
  for (const i of [20,21,22]) Object.assign(plan[i], {item:'chair',floor:'wood'})
  Object.assign(plan[84],{item:'fan',unitId:7,floor:'tile'})
  const before = structuredClone(plan)
  const stroke = draw(plan,'erase',84,0)
  assert.match(stroke.message,/ลบวัตถุ 8 ชิ้น · ข้ามอุปกรณ์ที่เชื่อมวงจร 1 ชิ้น/)
  assert.deepEqual(plan,before)
  assert.ok(stroke.apply())
  assert.deepEqual(plan[84],before[84])
  assert.equal(plan.filter(c=>c.item).length,1)
  assert.equal(draw(plan,'erase',0,84).apply(),false)
  const floor = draw(plan,'erase',20,22)
  assert.ok(floor.apply())
  assert.equal(plan[20].floor,'grass')
})

test('erase rejects protected-only and blank strokes and does not count empty cells',()=>{
  const plan = emptyPlan()
  Object.assign(plan[0],{item:'board',unitId:0,floor:'wood'})
  const before = structuredClone(plan)
  for (const end of [0,42]) {
    const stroke = draw(plan,'erase',0,end)
    assert.match(stroke.message,/ข้ามอุปกรณ์ที่เชื่อมวงจร 1 ชิ้น/)
    assert.equal(stroke.apply(),false)
  }
  assert.deepEqual(plan,before)
  const blank = draw(plan,'erase',1,43)
  assert.equal(blank.apply(),false)
  assert.doesNotMatch(blank.message,/ข้าม/)
  plan[21].floor = 'wood'
  const floor = draw(plan,'erase',1,43)
  assert.equal(floor.message,'คืนพื้นเป็นหญ้า 1 ช่อง')
  assert.ok(floor.apply())
  assert.equal(plan[21].floor,'grass')
})
