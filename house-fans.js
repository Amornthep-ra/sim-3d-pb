// NKP_ONE output-capable JST sockets only. A0, A1 and A3 are input-only.
const outputs = ['A2', 'A4', 'A5', 'A6', 'A7', 'A8']
const at = (wire, pin) => wire.a === pin || wire.b === pin
const other = (wire, pin) => wire.a === pin ? wire.b : wire.a

export function fanOptions(units, wires, fan) {
  const board = units.find(u => u.type === 'board')
  if (!board?.pins['5V'] || !board.pins.GND) return []
  const edges = pin => wires.filter(w => at(w, pin))
  const single = (pin, target) => {
    const links = edges(pin)
    return links.length === 1 && links[0].kind === 'wire' && other(links[0], pin) === target
  }
  const shared = []
  const available = []
  for (const port of outputs) {
    const socket = board.pins[port]
    if (!socket) continue
    // Count jumpers too, including a second board socket for the same GPIO.
    const occupied = pin => pin === socket || (pin.unit === board && pin.name === socket.name)
    const links = wires.filter(w => occupied(w.a) || occupied(w.b))
    if (!links.length) {
      available.push({key:'new:' + port, port, label:'รีเลย์ใหม่ · ' + port + ' (' + socket.name + ')'})
      continue
    }
    if (links.length !== 1 || links[0].kind !== 'jst' || !at(links[0], socket)) continue
    const jst = other(links[0], socket)
    const relay = jst.unit
    if (relay.type !== 'relay01' || !units.includes(relay) || relay.pins['JST 2.0'] !== jst || edges(jst).length !== 1) continue
    const {C, NO, NC} = relay.pins
    if (!NO || !single(C, board.pins['5V']) || edges(NC).length) continue
    const loads = edges(NO)
    if (!loads.every(w => {
      const load = other(w, NO).unit
      return load.type === 'mini_fan' && units.includes(load) &&
        single(load.pins['+'], NO) && single(load.pins['-'], board.pins.GND)
    })) continue
    shared.push({key:'relay:' + relay.id, relay, port,
      label:'รีเลย์ #' + relay.id + ' · ' + port + ' (' + socket.name + ')'})
  }
  if (fan) {
    if (fan.type !== 'mini_fan' || !units.includes(fan)) return []
    const plus = fan.pins['+'], minus = fan.pins['-']
    if (!plus || !minus) return []
    // Never disconnect a manually wired load, including an incomplete circuit.
    if ((edges(plus).length || edges(minus).length) &&
        !shared.some(({relay}) => single(plus, relay.pins.NO))) return []
  }
  return [...shared, ...available]
}

export function connectFan(units, wires, fan, key, createRelay) {
  const option = fan && fanOptions(units, wires, fan).find(o => o.key === key)
  if (!option) throw Error('ตรวจสอบพอร์ตและสายพัดลมก่อนเชื่อมต่ออีกครั้ง')
  const board = units.find(u => u.type === 'board')
  const relay = option.relay ?? createRelay()
  const plus = fan.pins['+'], minus = fan.pins['-']
  const existing = wires.find(w => at(w, plus))
  if (existing && at(existing, relay.pins.NO)) return [...wires]
  const next = wires.filter(w => w !== existing)
  if (!option.relay) {
    next.push({a:relay.pins['JST 2.0'], b:board.pins[option.port], kind:'jst', points:[]},
      {a:board.pins['5V'], b:relay.pins.C, kind:'wire', color:'#ef4444', points:[]})
  }
  next.push({a:plus, b:relay.pins.NO, kind:'wire', color:'#ef4444', points:[]})
  if (!existing) next.push({a:minus, b:board.pins.GND, kind:'wire', color:'#1f2937', points:[]})
  return next
}
