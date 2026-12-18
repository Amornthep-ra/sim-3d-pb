import test from 'node:test'
import assert from 'node:assert/strict'
import { createWaterLab } from '../../water-ui.js'
import { buildWaterLab, WATER_LEVEL } from '../../water-lab.js'
import { buildSoilPot } from '../../soil-pot.js'

test('tank level stays clamped, drives geometry and refills without tick feedback', t => {
  const old = globalThis.document
  const element = () => ({
    classList: { add() {} }, append() {}, setAttribute() {},
    getContext: () => ({ fillRect() {}, fillText() {} }),
  })
  globalThis.document = { createElement: element }
  t.after(() => {
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  })
  const tank = { type: 'tank', id: 1, sim: {}, model: buildWaterLab() }
  t.after(() => tank.model.dispose())
  let changes = 0
  let saves = 0
  const lab = createWaterLab({
    all: () => [tank],
    changed: () => changes++,
    save: () => saves++,
    range: () => ({ input: {}, valEl: {}, row: element() }),
  })
  lab.attach(tank, element(), element())
  const water = tank.model.group.getObjectByName('tank-water')
  assert.equal(tank.sim.level, 100)
  assert.ok(tank.refill.disabled)
  assert.equal(lab.addLevel(tank, -62.5), true)
  assert.equal(tank.sim.level, 37.5)
  assert.equal(water.scale.z, 0.375)
  assert.equal(water.position.z + water.scale.z * 6, 6)
  assert.equal(water.position.z + water.scale.z * WATER_LEVEL, 6 + (WATER_LEVEL - 6) * 0.375)
  assert.equal(lab.addLevel(tank, -100), true)
  assert.equal(tank.sim.level, 0)
  assert.equal(water.visible, false)
  assert.equal(tank.emptyWarning.hidden, false)
  assert.equal(lab.addLevel(tank, -2), false)
  assert.equal(lab.addLevel(tank, NaN), false)
  assert.equal(changes, 0)
  assert.equal(saves, 0)
  tank.refill.onclick()
  assert.equal(tank.sim.level, 100)
  assert.equal(water.visible, true)
  assert.ok(tank.emptyWarning.hidden)
  assert.equal(changes, 1)
  assert.equal(saves, 1)
})

test('dry leaves and veins recover together after watering', t => {
  const pot = buildSoilPot()
  t.after(() => pot.dispose())
  const foliage = pot.group.children.filter(child => child.morphTargetInfluences?.length)
  assert.equal(foliage.length, 2)
  for (const [moisture, wilt] of [[0, 1], [45, 0], [100, 0], [0, 1]]) {
    pot.setSimState({ moisture })
    for (const part of foliage) assert.equal(part.morphTargetInfluences[0], wilt)
  }
})
