// Physical routes only. A control lead identifies the relay's GPIO even while
// the contact is open. The simulator remains responsible for current and power.
export function traceWiring(unit, units, connections) {
  if (!unit || unit.type === 'board' || !units.includes(unit)) return []
  const members = new Set(units)
  const graph = new Map()
  function link(from, to, wire, via) {
    if (!from || !to) return
    if (!graph.has(from)) graph.set(from, [])
    graph.get(from).push({ to, wire, via })
  }
  connections.forEach(({ a, b, kind }, index) => {
    if (!members.has(a?.unit) || !members.has(b?.unit)) return
    if (!['wire', 'jst', 'servo'].includes(kind)) return
    link(a, b, index)
    link(b, a, index)
  })
  for (const part of units) {
    if (part === unit || !part.pins) continue
    const pins = part.pins
    if (part.type === 'resistor' || part.type === 'switch') {
      const label = (part.type === 'resistor' ? 'ตัวต้านทาน' : 'สวิตช์') + ' #' + part.id
      link(pins[1], pins[2], null, label)
      link(pins[2], pins[1], null, label)
    } else if (part.type === 'relay01') {
      // Never join NO and NC or imply a short between the coil and contacts.
      for (const terminal of ['NO', 'NC', 'C']) {
        link(pins[terminal], pins['JST 2.0'], null, 'รีเลย์ #' + part.id + ' (' + terminal + ') ควบคุมผ่าน JST')
      }
    }
  }
  const paths = []
  for (const source of graph.keys()) {
    if (source.unit !== unit) continue
    const seen = new Set([source])
    const queue = [{ at: source, ids: [unit.id], wires: [], labels: ['ขา ' + source.name] }]
    for (const { at, ids, wires, labels } of queue) {
      if (at.unit.type === 'board') {
        const socket = at.port ? at.port + ' (' + at.name + ')' : at.name
        paths.push({ label: [...labels, 'NKP_ONE ' + socket].join(' → '), units: ids, wires, pin: at.name })
        continue
      }
      for (const { to, wire, via } of graph.get(at) ?? []) {
        if (seen.has(to)) continue
        seen.add(to)
        queue.push({
          at: to,
          ids: ids.includes(to.unit.id) ? ids : [...ids, to.unit.id],
          wires: wire === null ? wires : [...wires, wire],
          labels: via ? [...labels, via] : labels,
        })
      }
    }
  }
  const supply = p => ['GND', '5V', '3V3', 'VBUS'].includes(p.pin)
  return paths.sort((a, b) => Number(supply(a)) - Number(supply(b)))
}
