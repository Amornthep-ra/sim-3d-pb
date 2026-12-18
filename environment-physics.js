// Classroom rates in simulated seconds. Quantize only when writing integer sensor
// values. The unspent fraction belongs to the individual pot or chamber.
export function integrate(unit, key, rate, seconds, value, max) {
  const total = (unit[key] ?? 0) + rate * seconds
  const step = Math.trunc(total)
  unit[key] = (value + total <= 0 || value + total >= max) ? 0 : total - step
  return Math.max(0, Math.min(max, value + step)) - value
}

export function evaporation({auto, light, temp, humid, rain}) {
  if (!auto) return 0.2
  if (rain) return -0.8
  return Math.max(0.025, (0.08 + light * 0.002 + (temp - 22) * 0.01) * (1.5 - humid / 100))
}

// Each tank holds four full pots' worth of water. A free pump has an external
// supply, as in the original lab. Never deliver more than the tank contains.
export function transfer(level, seconds) {
  const delivered = Math.min(Math.max(0, level) * 4, seconds * 3 / 0.35)
  return { delivered, used: delivered / 4 }
}

export function chamberStep(unit, air, speed) {
  const temp = unit.sim.temp
  const outside = air.auto ? air.temp : 26
  const target = air.auto ? outside + Math.round(air.light * 0.06) : temp
  const difference = (speed ? outside : target) - temp
  const rate = speed && difference < 0 ? -2 * speed :
    air.auto && !speed ? Math.sign(difference) * 0.35 : 0
  const delta = integrate(unit, 'heatFraction', rate, air.seconds, temp, 50)
  return temp + Math.sign(delta) * Math.min(Math.abs(delta), Math.abs(difference))
}
