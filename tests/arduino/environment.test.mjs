import test from 'node:test'
import assert from 'node:assert/strict'
import { createEnvironment } from '../../environment.js'

test('clock defaults to manual, scales seconds, wraps at midnight and freezes on pause', () => {
  const clock = createEnvironment()
  assert.equal(clock.tick().auto, false)
  assert.equal(clock.tick(1).seconds, 1)
  for (const speed of [1, 5, 10, 60]) {
    clock.restore({ speed, time: 86400 - speed })
    const result = clock.tick(1)
    assert.equal(result.seconds, speed)
    assert.equal(result.hour, 0)
    assert.equal(result.light, 0)
  }
  clock.restore({ speed: 60, paused: true })
  assert.equal(clock.tick(30).seconds, 0)
  assert.equal(clock.tick().hour, 8)
})

test('rain reduces light and temperature and raises relative humidity at noon', () => {
  const clock = createEnvironment()
  clock.restore({ auto: true, time: 43200 })
  const clear = clock.tick()
  clock.restore({ ...clock.serialize(), weather: 'rain' })
  const wet = clock.tick()
  assert.ok(wet.rain && wet.light < clear.light && wet.temp < clear.temp && wet.humid > clear.humid)
})

test('teacher event fires once after scaled delay, private scenarios excluded in student mode', () => {
  const clock = createEnvironment()
  clock.setDevMode(true)
  clock.restore({ auto: true, speed: 10, event: { weather: 'heatwave', remaining: 30 } })
  assert.equal(clock.tick(2).weather, 'sun')
  const saved = clock.serialize()
  assert.equal(clock.tick(1).weather, 'heatwave')
  assert.equal(saved.event.remaining, 10)
  assert.equal(clock.serialize().event, null)
  clock.setDevMode(false)
  assert.equal(clock.tick().weather, 'sun')
  clock.restore(saved)
  assert.equal(clock.tick(10).weather, 'sun')
  clock.restore({ weather:'__proto__', speed:0, time:-1 })
  assert.equal(clock.tick(1).seconds, 1)
  assert.equal(clock.tick().weather, 'sun')
})
