import { createSoilClock, soilAdc } from './soil-simulation.js'

export const soilReading = probe => (probe.boundPot ?? probe).sim.moisture
export const soilSketch = {
  name: 'กระถางต้นไม้ • Soil01 (A0)',
  code: `// Soil01 → JST A0
void setup() {
  Serial.begin(115200);
}

void loop() {
  int soil = analogRead(A0);
  Serial.println("Soil ADC: " + soil);
  delay(500);
}`,
}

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
  function update(pot) {
    const wet = pot.sim.moisture
    pot.model.setSimState({ moisture: wet })
    pot.slider.input.value = wet
    pot.slider.valEl.textContent = wet + '%'
    pot.water.disabled = wet >= 100
    const probe = owner(pot)
    if (probe) showReading(probe)
    changed()
  }
  function showReading(probe) {
    const wet = soilReading(probe)
    probe.slider.input.value = wet
    probe.slider.input.disabled = false
    probe.slider.valEl.textContent = wet + '% (ADC ' + soilAdc(wet) + ')'
    if (probe.potWater) probe.potWater.disabled = wet >= 100
  }
  function refresh() {
    const list = pots()
    for (const pot of list) {
      const probe = owner(pot)
      pot.status.textContent = probe ? 'เสียบ Soil01 #' + probe.id + ' แล้ว' : 'ยังไม่ได้เสียบหัววัด'
      if (pot.controlCard) pot.controlCard.hidden = Boolean(probe)
    }
    for (const probe of probes()) {
      const menu = probe.source
      menu.replaceChildren(new Option('กำหนดเอง', ''))
      for (const pot of list) {
        const busy = owner(pot)
        const option = new Option(name(pot), String(pot.id))
        option.disabled = !!busy && busy !== probe
        menu.add(option)
      }
      menu.value = String(probe.boundPot?.id ?? '')
      if (probe.titleEl) {
        probe.titleEl.textContent = probe.boundPot
          ? `Soil01 #${probe.id} + ${name(probe.boundPot)}`
          : `Soil01 #${probe.id} · ความชื้นดิน`
      }
      if (probe.potActions) probe.potActions.hidden = !probe.boundPot
      probe.detach.hidden = !probe.boundPot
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
    const slider = range('ความชื้นดิน', 0, 100, 1, unit.sim.moisture, v => v + '%', v => {
      if (pot) {
        unit.sim.moisture = v
        update(unit)
      } else if (unit.boundPot) {
        unit.boundPot.sim.moisture = v
        update(unit.boundPot)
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
      unit.status = document.createElement('small')
      unit.water = button('รดน้ำ +15%', () => { clock.water(unit); save() })
      const actions = document.createElement('div')
      actions.className = 'soil-actions'
      actions.append(unit.water, button('รีเซ็ต', () => {
        unit.sim.moisture = 30
        update(unit)
        save()
      }))
      box.append(unit.status, slider.row, actions)
      unit.model.setSimState({moisture:unit.sim.moisture})
      unit.water.disabled = unit.sim.moisture >= 100
    } else {
      title.textContent = 'Soil01 #' + unit.id + ' · ความชื้นดิน'
      unit.source = document.createElement('select')
      unit.source.setAttribute('aria-label', 'แหล่งความชื้น Soil01 #' + unit.id)
      unit.source.onchange = () => bind(unit, pots().find(p => String(p.id) === unit.source.value) ?? null)
      unit.potWater = button('รดน้ำ +15%', () => {
        if (!unit.boundPot) return
        clock.water(unit.boundPot)
        save()
      })
      unit.potActions = document.createElement('div')
      unit.potActions.className = 'soil-actions'
      unit.potActions.hidden = true
      unit.potActions.append(unit.potWater, button('รีเซ็ต', () => {
        if (!unit.boundPot) return
        unit.boundPot.sim.moisture = 30
        update(unit.boundPot)
        save()
      }))
      unit.detach = button('ถอดหัววัด', () => bind(unit, null))
      box.append(unit.source, slider.row, unit.potActions, unit.detach)
    }
    refresh()
  }
  return { attach, bind, refresh, restore, clock, owner }
}
