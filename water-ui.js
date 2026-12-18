export const waterReading = probe => (probe.boundTank ?? probe).sim.waterTemp

const format = t => t.toFixed(1) + '°C'
const clampLevel = value => Math.max(0, Math.min(100, value))
const formatLevel = value => value > 0 && value < 1 ? '<1%' : Math.floor(value) + '%'
const name = tank => 'ถังน้ำ #' + tank.id

export function createWaterLab({ all, range, changed, save, syncPanel }) {
  const tanks = () => all().filter(u => u.type === 'tank')
  const probes = () => all().filter(u => u.type === 'ds18b20')
  const owner = tank => probes().find(p => p.boundTank === tank)

  function updateLevel(tank) {
    const { level } = tank.sim
    tank.levelControl.input.value = level
    tank.levelControl.valEl.textContent = formatLevel(level)
    tank.refill.disabled = level >= 100
    tank.emptyWarning.hidden = level > 0
    tank.model.setSimState({ level })
  }

  // Simulation ticks update geometry and readouts, without triggering nested
  // signal calculations or saving a history entry for each drop.
  function addLevel(tank, delta) {
    if (!tank || !tanks().includes(tank) || !Number.isFinite(delta)) return false
    const next = clampLevel(tank.sim.level + delta)
    if (tank.sim.level === next) return false
    tank.sim.level = next
    updateLevel(tank)
    return true
  }

  function update(unit) {
    const t = waterReading(unit)
    unit.slider.input.value = t
    unit.slider.valEl.textContent = format(t)
    if (unit.type === 'tank') {
      const showThermometer = unit.sim.showThermometer !== false
      unit.model.setSimState({ waterTemp: t, showThermometer })
      if (unit.thermoToggle) {
        unit.thermoToggle.textContent = showThermometer ? 'ถอดหลอดอุณหภูมิ' : 'ใส่หลอดอุณหภูมิ'
        unit.thermoToggle.setAttribute('aria-pressed', String(!showThermometer))
      }
      const probe = owner(unit)
      if (probe) update(probe)
    }
  }

  function refresh() {
    for (const probe of probes()) {
      if (!all().includes(probe.boundTank)) probe.boundTank = null
      probe.element.classList.toggle('in-water', !!probe.boundTank)
      update(probe)
    }
    syncPanel?.()
  }

  function bind(probe, tank) {
    if (tank && owner(tank) && owner(tank) !== probe) return
    probe.boundTank = tank
    refresh()
    changed()
    save()
  }

  function restore() {
    for (const probe of probes()) {
      const tank = tanks().find(t => t.id === probe.sim.tankId)
      if (tank && !owner(tank)) probe.boundTank = tank
      delete probe.sim.tankId
    }
    refresh()
  }

  function attach(unit, box, title) {
    unit.titleEl = title
    const t = unit.sim.waterTemp
    unit.sim.waterTemp = Number.isFinite(t) ? Math.min(100, Math.max(0, Math.round(t*2)/2)) : 26.5
    function setTemp(value) {
      if (unit.boundTank) return
      unit.sim.waterTemp = value
      update(unit)
      changed()
      save()
    }
    unit.slider = range('อุณหภูมิน้ำ', 0, 100, 0.5, unit.sim.waterTemp, format, setTemp)
    box.classList.add('soil-controls')
    if (unit.type === 'tank') {
      title.textContent = name(unit)
      unit.sim.level = Number.isFinite(unit.sim.level) ? clampLevel(unit.sim.level) : 100
      const setLevel = value => {
        if (!addLevel(unit, value - unit.sim.level)) return
        changed()
        save()
      }
      unit.levelControl = range('ระดับน้ำ', 0, 100, 0.1, unit.sim.level, formatLevel, setLevel)
      unit.refill = document.createElement('button')
      unit.refill.type = 'button'
      unit.refill.className = 'soil-action'
      unit.refill.textContent = 'เติมน้ำให้เต็มถัง'
      unit.refill.onclick = () => setLevel(100)
      unit.emptyWarning = document.createElement('small')
      unit.emptyWarning.className = 'tank-empty-warning'
      unit.emptyWarning.setAttribute('role', 'status')
      unit.emptyWarning.textContent = 'น้ำหมด ปั๊มส่งน้ำไม่ได้'
      box.append(unit.levelControl.row, unit.emptyWarning, unit.refill)
      updateLevel(unit)
      unit.sim.showThermometer = unit.sim.showThermometer !== false
      const actions = document.createElement('div')
      actions.className = 'water-presets'
      for (const [label, value] of [['เย็น',5], ['ปกติ',26.5], ['ร้อน',75]]) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'soil-action'
        button.textContent = label
        button.title = format(value)
        button.onclick = () => setTemp(value)
        actions.append(button)
      }
      const thermoToggle = document.createElement('button')
      thermoToggle.type = 'button'
      thermoToggle.className = 'soil-action'
      thermoToggle.title = 'ถอดหรือใส่หลอดวัดอุณหภูมิบนถังน้ำ'
      thermoToggle.onclick = () => {
        unit.sim.showThermometer = unit.sim.showThermometer === false
        update(unit)
        changed()
        save()
      }
      unit.thermoToggle = thermoToggle
      box.append(unit.slider.row, actions, thermoToggle)
      update(unit)
    } else {
      title.textContent = 'DS18B20 #' + unit.id + ' · อุณหภูมิน้ำ'
      box.append(unit.slider.row)
    }
    refresh()
  }
  return { attach, bind, owner, restore, refresh, addLevel }
}
