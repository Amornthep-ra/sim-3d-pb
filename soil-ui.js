import { createSoilClock, soilAdc } from './soil-simulation.js'

const formatSoil = wet => wet + '% (ADC ' + soilAdc(wet) + ')'
export const soilReading = probe => (probe.boundPot ?? probe).sim.moisture

function button(text, action) {
  const node = document.createElement('button')
  node.type = 'button'
  node.className = 'soil-action'
  node.textContent = text
  node.onclick = action
  return node
}

export function createSoilLab({ all, range, changed, save, redraw, persistTick, syncPanel }) {
  const pots = () => all().filter(u => u.type === 'pot')
  const probes = () => all().filter(u => u.type === 'soil01')
  const owner = pot => probes().find(u => u.boundPot === pot)
  const name = pot => 'กระถาง #' + pot.id
  const clock = createSoilClock({
    getPots: pots,
    onChange(pot) {
      update(pot)
      persistTick()
    },
  })
  function updatePlantStatus(pot) {
    const wet = pot.sim.moisture
    pot.plantStatus.textContent = wet < 15 ? 'ดินแห้งมาก · ใบเหี่ยว' :
      wet < 45 ? 'ดินค่อนข้างแห้ง · ใบลู่ลง' : 'ดินชื้น · ใบกางเต็มที่'
  }
  function update(pot) {
    updatePlantStatus(pot)
    const wet = pot.sim.moisture
    pot.model.setSimState({ moisture: wet })
    pot.slider.input.value = wet
    pot.slider.valEl.textContent = formatSoil(wet)
    pot.water.disabled = wet >= 100
    const probe = owner(pot)
    if (probe) showReading(probe)
    changed()
  }
  function showReading(probe) {
    const wet = soilReading(probe)
    probe.slider.input.value = wet
    probe.slider.valEl.textContent = formatSoil(wet)
  }
  function refresh() {
    for (const probe of probes()) {
      probe.element.classList.toggle('in-soil', !!probe.boundPot)
      showReading(probe)
    }
    syncPanel?.()
  }
  function bind(probe, pot) {
    if (pot && owner(pot) && owner(pot) !== probe) return false
    probe.boundPot = pot
    refresh()
    redraw()
    changed()
    save()
    return true
  }
  function restore() {
    for (const probe of probes()) {
      const pot = pots().find(p => p.id === probe.sim.potId)
      probe.boundPot = pot && !owner(pot) ? pot : null
      delete probe.sim.potId
    }
    refresh()
  }
  function attach(unit, box, title) {
    const pot = unit.type === 'pot'
    unit.titleEl = title
    const initial = unit.sim.moisture
    unit.sim.moisture = Number.isFinite(initial) ? Math.min(100, Math.max(0, Math.round(initial))) : 30
    const slider = range('ความชื้นดิน', 0, 100, 1, unit.sim.moisture, formatSoil, v => {
      if (unit.boundPot) return
      if (pot) {
        unit.sim.moisture = v
        update(unit)
      } else {
        unit.sim.moisture = v
        showReading(unit)
        changed()
      }
      save()
    })
    unit.slider = slider
    box.classList.add('soil-controls')
    if (pot) {
      title.textContent = name(unit)
      unit.water = button('รดน้ำ +15%', () => { clock.water(unit); save() })
      const actions = document.createElement('div')
      actions.className = 'soil-actions'
      actions.append(unit.water, button('รีเซ็ต', () => {
        unit.sim.moisture = 30
        update(unit)
        save()
      }))
      unit.plantStatus = document.createElement('small')
      updatePlantStatus(unit)
      box.append(slider.row, unit.plantStatus, actions)
      unit.model.setSimState({moisture:unit.sim.moisture})
      unit.water.disabled = unit.sim.moisture >= 100
    } else {
      title.textContent = 'Soil01 #' + unit.id + ' · ความชื้นดิน'
      box.append(unit.slider.row)
    }
    refresh()
  }
  function addMoisture(pot, delta = 3, { persist = true } = {}) {
    if (!pot || !pots().includes(pot)) return false
    const next = Math.min(100, Math.max(0, Math.round(pot.sim.moisture + delta)))
    if (next === pot.sim.moisture) return false
    pot.sim.moisture = next
    update(pot)
    if (persist) persistTick()
    return true
  }
  return { attach, bind, refresh, restore, clock, owner, addMoisture }
}
