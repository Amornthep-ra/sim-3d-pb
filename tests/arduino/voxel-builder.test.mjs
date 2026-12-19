import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  VOXEL_SIZE,
  VOXEL_MATERIALS,
  voxelKey,
  worldToVoxelCell,
  computeSupportHeight,
  generateRoomTemplateVoxels,
  createVoxelBuilder,
} from '../../voxel-builder.js'

test('voxel grid snaps to 20x20x20 cells cleanly', () => {
  assert.equal(VOXEL_SIZE, 20)
  assert.equal(VOXEL_MATERIALS.length, 6)
  assert.deepEqual(worldToVoxelCell(25, -15, 0), { gx: 1, gy: -1, gz: 0 })
  assert.deepEqual(worldToVoxelCell(40, 60, 45), { gx: 2, gy: 3, gz: 2 })
})

test('computeSupportHeight lands devices on interior room floor instead of roof', () => {
  const map = new Map()
  // Hollow house column: floor at gz=0, air at gz=1,2,3, roof at gz=4
  map.set(voxelKey(2, 2, 0), { gx: 2, gy: 2, gz: 0, mat: 'wood' })
  map.set(voxelKey(2, 2, 4), { gx: 2, gy: 2, gz: 4, mat: 'roof' })
  assert.equal(computeSupportHeight(map, 45, 45), 20)

  // Solid 2-block table at (5, 5): gz=0,1
  map.set(voxelKey(5, 5, 0), { gx: 5, gy: 5, gz: 0, mat: 'wood' })
  map.set(voxelKey(5, 5, 1), { gx: 5, gy: 5, gz: 1, mat: 'wood' })
  assert.equal(computeSupportHeight(map, 105, 105), 40)

  // Empty ground at (9, 9)
  assert.equal(computeSupportHeight(map, 185, 185), 0)
})

test('voxel builder places, removes, serializes, and generates 1-click room template', () => {
  const scene = new THREE.Scene()
  let invalidations = 0
  const builder = createVoxelBuilder(scene, () => { invalidations++ })

  assert.equal(builder.setVoxel(1, 2, 0, 'brick'), true)
  assert.equal(builder.setVoxel(1, 2, 1, 'glass'), true)
  assert.equal(builder.count(), 2)
  assert.equal(builder.surfaceHeightAt(25, 45), 40)

  const saved = builder.serialize()
  assert.equal(saved.length, 2)

  assert.equal(builder.removeVoxel(1, 2, 1), true)
  assert.equal(builder.count(), 1)
  assert.equal(builder.surfaceHeightAt(25, 45), 20)

  const room = generateRoomTemplateVoxels(0, 0)
  assert.ok(room.length > 80)
  builder.applyBatch(room, { clear: true })
  assert.equal(builder.count(), room.length)
  // Inside room center (gx=3, gy=2): floor at gz=0, roof at gz=4 -> device rests on interior floor z=20
  assert.equal(builder.surfaceHeightAt(70, 50), 20)

  builder.setMaxVisibleLayer(0)
  assert.equal(builder.getMaxVisibleLayer(), 0)
  assert.ok(invalidations > 0)
})
