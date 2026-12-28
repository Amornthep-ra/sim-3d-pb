import test from 'node:test'
import assert from 'node:assert/strict'
import { MISSIONS, evaluateMission } from '../../missions.js'

test('all 5 guided missions evaluate step progress cleanly', () => {
  assert.equal(MISSIONS.length, 5)
  const emptyCtx = { units: [], connections: [], running: false, powerOn: false, usbConnected: false }
  for (const mission of MISSIONS) {
    const res = evaluateMission(mission, emptyCtx)
    assert.equal(res.completedCount, 0)
    assert.equal(res.allDone, false)
  }
})

test('Mission 5 (water level ultrasonic) completes when mounted on storage_tank, powered, and running', () => {
  const m5 = MISSIONS.find(m => m.id === 'm5-water-level')
  const board = { type: 'board' }
  const tank = { type: 'storage_tank' }
  const us = { type: 'ultrasonic', mountedOnStorageTank: tank }
  const ctx = {
    units: [board, tank, us],
    connections: [
      { a: { unit: us, name: 'VCC' }, b: { unit: board, name: '5V' }, kind: 'wire' },
      { a: { unit: us, name: 'GND' }, b: { unit: board, name: 'GND' }, kind: 'wire' },
    ],
    running: true,
    powerOn: true,
    usbConnected: false,
    battery: true,
  }
  const res = evaluateMission(m5, ctx)
  assert.equal(res.completedCount, 4)
  assert.equal(res.allDone, true)
})

test('Mission 2 (light sensor) completes on battery power without USB', () => {
  const board = { type: 'board' }
  const ldr = { type: 'ldr01' }
  const res = evaluateMission(MISSIONS.find(m => m.id === 'm2-ldr'), {
    units: [board, ldr],
    connections: [{ a: { unit: ldr }, b: { unit: board }, kind: 'jst' }],
    running: true, powerOn: true, usbConnected: false, battery: true,
  })
  assert.equal(res.allDone, true)
})

test('hints that offer M1 also explain it needs motor() code', () => {
  for (const { id, hint } of MISSIONS.filter(m => m.hint.includes('M1'))) {
    assert.match(hint, /motor\(1, 100\)/, id)
  }
})
