import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildStorageTank,
  storageTankWaterDistanceCm,
  getStorageTankMountSpec,
  STORAGE_TANK_RADIUS,
} from '../../storage-tank.js'

test('storage tank distance maps 100% full to 4cm and 0% empty to 40cm', () => {
  assert.equal(storageTankWaterDistanceCm(100), 4)
  assert.equal(storageTankWaterDistanceCm(50), 22)
  assert.equal(storageTankWaterDistanceCm(0), 40)
  assert.equal(storageTankWaterDistanceCm(150), 4)
  assert.equal(storageTankWaterDistanceCm(-10), 40)
})

test('storage tank provides distinct mount specs for sensors and universal rim slots', () => {
  const us = getStorageTankMountSpec('ultrasonic', 0)
  const ds = getStorageTankMountSpec('ds18b20', 0)
  const soil = getStorageTankMountSpec('soil01', 0)
  const led0 = getStorageTankMountSpec('led', 0)
  const led1 = getStorageTankMountSpec('led', 1)

  assert.ok(us.position.z > 110)
  assert.ok(ds.position.x > 0)
  assert.ok(soil.position.x < 0)
  assert.ok(Math.hypot(led0.position.x, led0.position.y) > STORAGE_TANK_RADIUS)
  assert.notDeepEqual(led0.position.toArray(), led1.position.toArray())
})

test('storage tank builds 3D geometry, updates level safely, and disposes cleanly', () => {
  globalThis.document = {
    createElement() {
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          fillStyle: '',
          font: '',
          textAlign: '',
          textBaseline: '',
          fillRect() {},
          fillText() {},
        }),
      }
    },
  }
  const tank = buildStorageTank()
  assert.ok(tank.group.children.length > 5)
  tank.setSimState({ level: 100 })
  tank.setSimState({ level: 0 })
  tank.setSimState({ level: 45 })
  assert.doesNotThrow(() => tank.dispose())
})
