export const waterReading = probe => (probe.boundTank ?? probe).sim.waterTemp

const format = t => t.toFixed(1) + '°C'
const name = tank => 'ถังน้ำ #' + tank.id

export function createWaterLab({ all, range, changed, save, syncPanel }) {
  const tanks = () => all().filter(u => u.type === 'tank')
  const probes = () => all().filter(u => u.type === 'ds18b20')
  const owner = tank => probes().find(p => p.boundTank === tank)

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
  return { attach, bind, owner, restore, refresh }
}
