import test from 'node:test'
import assert from 'node:assert/strict'
import { nkpBoard } from '../../nkp-board.js'
import { inspectSketch, runReadiness } from '../../arduino/run-diagnostics.js'

const ready = {
  usbConnected: true, powerOn: true, hasPower: true, needsUpload: false, issues: [], dirty: false,
  running: false, compileError: null, runtimeError: null,
}

function check(overrides, blocked, tone) {
  const state = runReadiness({ ...ready, ...overrides })
  assert.equal(state.blocked, blocked)
  assert.equal(state.tone, tone)
  assert.ok(state.label.trim())
  return state.label
}

test('empty, comment-only and empty setup/loop sketches support circuit-only runs', () => {
  for (const source of ['', '  // note\n /* sample */ ', 'void setup() {}\nvoid loop() {}']) {
    const result = inspectSketch(source, nkpBoard)
    assert.ok(!result.error)
    assert.equal(result.circuitOnlyMode, true)
  }
})

test('inspection compiles without executing the sketch and retains syntax error locations', () => {
  const good = inspectSketch('void setup() { Serial.println(1 / 0); } void loop() {}', nkpBoard)
  assert.ok(!good.error)
  assert.ok(good.program)
  assert.equal(good.circuitOnlyMode, false)
  const bad = inspectSketch('void setup() {\n  unknownFn();\n}\nvoid loop() {}', nkpBoard)
  assert.equal(bad.error.line, 2)
  assert.ok(!bad.program)
  check({ compileError: bad.error }, true, 'error')
})

test('incomplete and duplicate empty entry points still fail compilation', () => {
  for (const source of ['void setup() {}', 'void setup() {} void loop() {} void loop() {}']) {
    assert.ok(inspectSketch(source, nkpBoard).error)
  }
})

test('drafts supersede an older error and cannot start a new run until saved', () => {
  const clean = check({}, false, 'ok')
  const compileError = new Error('previous revision')
  check({ dirty: true, compileError }, true, 'warn')
  const draft = check({ dirty: true }, true, 'warn')
  assert.notEqual(draft, clean)
  const running = check({ running: true }, false, 'ok')
  assert.notEqual(check({ running: true, dirty: true }, true, 'warn'), running)
})

test('no supply or power off blocks Run, missing USB only blocks an upload, shorts always block', () => {
  check({ hasPower: false }, true, 'warn')
  check({ usbConnected: false }, false, 'ok')
  check({ usbConnected: false, needsUpload: true }, true, 'warn')
  check({ powerOn: false }, true, 'warn')
  check({ issues: [{ severity: 'warn' }, { severity: 'error' }] }, true, 'error')
})

test('wiring warnings and runtime errors permit retry without disabling other protections', () => {
  const runtimeError = Object.assign(new Error('division by zero'), { line: 5 })
  check({ issues: [{ severity: 'warn' }] }, false, 'warn')
  check({ runtimeError }, false, 'error')
  check({ runtimeError, issues: [{ severity: 'error' }] }, true, 'error')
})
