import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { SCENARIOS, buildScenario } from '../../scenarios.js'

function snapshot(group) {
  const bounds = new THREE.Box3().setFromObject(group)
  assert.ok(!bounds.isEmpty())
  const meshes = []
  group.traverse(node => {
    if (!node.isMesh) return
    assert.ok(node.matrixWorld.elements.every(Number.isFinite))
    meshes.push([node.visible, ...node.matrixWorld.elements, node.material.color.getHex(), node.material.emissive.getHex()])
  })
  assert.ok(meshes.length >= 10)
  return meshes
}

for (const type of Object.keys(SCENARIOS)) {
  test(type + ' responds to the simulation and releases its geometry', () => {
    const scene = buildScenario(type)
    const before = snapshot(scene.group)
    scene.setSimState({
      temp: 38, humid: 72, light: 80, rain: true, moisture: 10, level: 0,
      fan: 1, pump: true, led: true, leds: [false, false, true], angle: 165,
      distance: 3, detected: true, motor: 1, buzzer: true, seconds: 4.5,
    })
    const after = snapshot(scene.group)
    assert.equal(after.length, before.length)
    assert.notDeepEqual(after, before)
    let disposed = 0
    scene.group.traverse(node => {
      node.geometry?.addEventListener('dispose', () => disposed++)
    })
    scene.dispose()
    assert.equal(disposed, before.length)
  })
}
