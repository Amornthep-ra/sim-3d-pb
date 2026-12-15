function clampPercent(value) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0
}

export function soilAdc(percent) {
  return Math.round((clampPercent(percent) / 100) * 4095)
}

// Educational time scale. Each visible tick represents one point of evaporation.
// Read the current pots on every tick so clearing or restoring a lab needs no rebinding.
export function createSoilClock({ getPots, onChange }) {
  let timer = null

  function adjust(pot, delta) {
    const previous = pot.sim.moisture
    const next = clampPercent(clampPercent(previous) + delta)
    if (next === previous) return
    pot.sim.moisture = next
    onChange(pot)
  }

  function start() {
    if (timer !== null) return
    timer = setInterval(() => {
      // Never replay elapsed time after a suspended or background tab wakes up.
      if (typeof document !== 'undefined' && document.hidden) return
      for (const pot of getPots()) adjust(pot, -1)
    }, 5000)
  }

  function stop() {
    if (timer === null) return
    clearInterval(timer)
    timer = null
  }

  function water(pot) {
    adjust(pot, 15)
  }

  return { start, stop, water }
}
