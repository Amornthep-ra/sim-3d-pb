// On USB alone the board supplies 3.3V: enough for itself, 3.3V sensors and the relay.
// These are 5V parts, or motors that want more than that rail gives, so they need the battery.
export const NEEDS_BATTERY = new Set(['servo', 'mini_fan', 'dc_motor', 'water_pump', 'buzzer', 'ultrasonic'])

// A miswired battery takes the board down even while USB is plugged in.
export const hasSupply = (battery, usbConnected) => battery !== 'short' && (battery === 'ok' || usbConnected)
export const hasBoardPower = (powerOn, battery, usbConnected) => powerOn && hasSupply(battery, usbConnected)

// '+' belongs on the board's 5V terminal and '-' on GND. A lead on the wrong terminal, or
// the two leads joined together, is a short. `wires` lists what to paint red.
export function batteryFeed(units, connections) {
  const board = units[0]
  const batteries = units.filter(unit => unit.type === 'battery')
  if (!board?.sockets || !batteries.length) return { state: 'none', wires: new Set(), dual: false }
  const edges = contactEdges(units, connections, () => false)
  function reach(start, throughBoard) {
    const pins = new Set([start])
    const wires = new Set()
    for (const current of pins) {
      if (!throughBoard && current.unit === board) continue
      for (const { a, b, idx } of edges) {
        const next = current === a ? b : current === b ? a : null
        if (!next) continue
        if (idx >= 0) wires.add(idx)
        pins.add(next)
      }
    }
    return { pins, wires, names: [...pins].filter(pin => pin.unit === board).map(pin => pin.name) }
  }
  let state = 'none'
  const bad = new Set()
  const inlets = new Set() // battery header and/or screw terminal
  for (const battery of batteries) {
    // What hangs off the 5V terminal is not on the lead itself, such as a button to a GPIO.
    const plus = reach(battery.pins['+'], false)
    const minus = reach(battery.pins['-'], true)
    const shorted = minus.pins.has(battery.pins['+'])
    if (shorted || plus.names.some(name => name !== '5V')) plus.wires.forEach(i => bad.add(i))
    // Grounding a GPIO is how a pull-up button works, so only 5V or a missing GND is wrong.
    const misplaced = minus.names.length && (!minus.names.includes('GND') || minus.names.includes('5V'))
    if (shorted || misplaced) minus.wires.forEach(i => bad.add(i))
    if (state === 'none' && plus.names.length && minus.names.length) state = 'ok'
    for (const pin of plus.pins) if (pin.unit === board && pin.name === '5V') inlets.add(Boolean(pin.isBattery))
  }
  return { state: bad.size ? 'short' : state, wires: bad, dual: inlets.size > 1 }
}

export function jstPowered(unit, connections, powered) {
  return powered && connections.some(c => c.kind === 'jst' && (c.a.unit === unit || c.b.unit === unit))
}

// Keep closed contacts in both short-circuit checks and LED resistor checks.
export function contactEdges(units, connections, isRelayEnergized) {
  const board = units[0]
  const directEdges = []
  connections.forEach((c, idx) => {
    if (c.kind === 'wire') directEdges.push({ a: c.a, b: c.b, idx })
  })
  for (const pin of board.sockets) {
    if (pin !== board.pins[pin.name]) directEdges.push({ a: pin, b: board.pins[pin.name], idx: -1 })
  }
  for (const unit of units) {
    if (unit.type === 'switch' && unit.closed) {
      directEdges.push({ a: unit.pins['1'], b: unit.pins['2'], idx: -1 })
    } else if (unit.type === 'relay01') {
      const contact = isRelayEnergized(unit) ? unit.pins.NO : unit.pins.NC
      if (unit.pins.C && contact) directEdges.push({ a: unit.pins.C, b: contact, idx: -1 })
    }
  }
  return directEdges
}

export function createSignalNetwork({units, connections, modes, outputs, powered, isRelayEnergized}) {
  // No independent supply is modeled. Even INPUT_PULLUP needs board power.
  if (!powered) return () => undefined
  const board = units[0]
  const direct = contactEdges(units, connections, isRelayEnergized).map(({a, b}) => [a, b])
  const edges = [...direct]
  for (const unit of units) {
    if (unit.type === 'resistor') {
      edges.push([unit.pins['1'], unit.pins['2']])
    }
  }
  const drives = new Map()
  for (const [name, pin] of Object.entries(board.pins)) {
    if (['GND', 'AGND'].includes(name)) drives.set(pin, 0)
    if (['5V', '3V3', 'VBUS'].includes(name)) drives.set(pin, 1)
    if (modes[name] === 'OUTPUT') drives.set(pin, outputs[name] ?? 0)
  }

  function level(pin, omitResistors = false) {
    if (!pin) return undefined
    const seen = new Set([pin])
    const queue = [pin]
    for (const current of queue) {
      for (const [a, b] of omitResistors ? direct : edges) {
        const next = current === a ? b : current === b ? a : null
        if (next && !seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    const levels = new Set(queue.filter(p => drives.has(p)).map(p => drives.get(p)))
    if (levels.size > 1) return undefined
    if (levels.size === 1) return levels.values().next().value
    return queue.some(p => p.unit === board && modes[p.name] === 'INPUT_PULLUP') ? 1 : undefined
  }

  // Evaluate IR Sensor DO output (active-LOW when object/flame >= trimpot threshold!)
  for (const unit of units) {
    if (unit.type === 'ir_sensor') {
      const powered = level(unit.pins.VCC) === 1 && level(unit.pins.GND) === 0
      if (powered) {
        const detected = (unit.sim.distance ?? 15) <= 10
        drives.set(unit.pins.DO, detected ? 0 : 1)
      }
    }
  }

  const gates = units.filter(unit => unit.type === 'ic')
  for (let pass = 0; pass < gates.length * 4; pass++) {
    let changed = false
    for (const { pins } of gates) {
      const powered = level(pins.VCC) === 1 && level(pins.GND) === 0
      for (let n = 1; n <= 4; n++) {
        const a = level(pins[n + 'A']), b = level(pins[n + 'B']), out = pins[n + 'Y']
        const value = powered && a !== undefined && b !== undefined ? Number(!(a && b)) : undefined
        if (value !== drives.get(out)) {
          changed = true
          if (value === undefined) drives.delete(out)
          else drives.set(out, value)
        }
      }
    }
    if (!changed) break
  }
  return level
}
