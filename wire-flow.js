import { contactEdges } from './circuit-power.js'

const GROUND = ['GND', 'AGND']
const POWER = ['5V', '3V3', 'VBUS']

// Steps from the nearest start pin to every pin that conductors lead to.
function distances(starts, edges) {
  const found = new Map(starts.map(pin => [pin, 0]))
  const queue = [...starts]
  for (const current of queue) {
    for (const [a, b] of edges) {
      const next = current === a ? b : current === b ? a : null
      if (next && !found.has(next)) {
        found.set(next, found.get(current) + 1)
        queue.push(next)
      }
    }
  }
  return found
}

// What a running wire carries, and which way: `reverse` means from conn.b to conn.a.
export function wireFlows(conn, { units, connections, modes, level, isRelayEnergized }) {
  const board = units[0]
  if (conn.kind === 'jst' || conn.kind === 'servo') {
    const boardPin = conn.a.unit === board ? conn.a : conn.b.unit === board ? conn.b : null
    if (!boardPin) return []
    const out = boardPin === conn.b // true when "board to device" runs b to a
    const flows = [{ role: 'power', reverse: out }, { role: 'ground', reverse: !out }]
    if (conn.kind === 'servo') flows.splice(1, 0, { role: 'signal', reverse: out })
    else if (modes[boardPin.name] !== 'OUTPUT') flows.splice(1, 0, { role: 'signal', reverse: !out })
    else if (level(boardPin) === 1) flows.splice(1, 0, { role: 'signal', reverse: out })
    return flows
  }

  const value = level(conn.a) ?? level(conn.b)
  if (value === undefined) return []
  const edges = contactEdges(units, connections, isRelayEnergized).map(({ a, b }) => [a, b])
  for (const unit of units) {
    if (unit.type === 'resistor') edges.push([unit.pins['1'], unit.pins['2']])
  }
  const net = [...distances([conn.a], edges).keys()]
  const boardPins = net.filter(pin => pin.unit === board)
  const grounds = boardPins.filter(pin => GROUND.includes(pin.name))
  const supplies = boardPins.filter(pin => POWER.includes(pin.name))

  // A motor terminal powers its load; on two-terminal channels the other one takes it back.
  const motors = boardPins.filter(pin => /^M\d/.test(pin.name))
  const returns = motors.filter(pin => {
    const other = board.pins[pin.name.endsWith('-') ? pin.name.slice(0, -1) : pin.name + '-']
    return other && level(other) === 1
  })

  let role = 'signal'
  if (value === 0 && (grounds.length || returns.length)) role = 'ground'
  else if (value === 1 && (supplies.length || motors.length)) role = 'power'
  else if (value === 0) return []

  // The battery sits upstream of 5V and downstream of GND.
  const battery = net.filter(pin => pin.unit.type === 'battery')
  const supply = battery.length ? battery : supplies
  const sinks = battery.length ? battery : [...grounds, ...returns]
  const driven = boardPins.filter(pin => modes[pin.name] === 'OUTPUT')
  const sources = role === 'power' ? [...supply, ...motors] : role === 'signal' ? driven : []
  // Without a source on the board, the flow heads for the board: ground return or sensor output.
  const far = distances(sources.length ? sources : role === 'ground' ? sinks : boardPins, edges)
  const a = far.get(conn.a), b = far.get(conn.b)
  return [{ role, reverse: sources.length ? b < a : a < b }]
}

// Shifts a screen path sideways, so the three cores of a cable can be told apart.
export function offsetPath(points, distance) {
  if (!distance) return points
  return points.map((point, i) => {
    const before = points[Math.max(i - 1, 0)]
    const after = points[Math.min(i + 1, points.length - 1)]
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1
    return {
      x: point.x - (after.y - before.y) / length * distance,
      y: point.y + (after.x - before.x) / length * distance,
    }
  })
}
