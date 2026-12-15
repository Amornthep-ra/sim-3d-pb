export const waterReading = probe => (probe.boundTank ?? probe).sim.waterTemp
export const waterSketch = {
  name: 'ถังน้ำ • DS18B20 (A1)',
  code: `// DS18B20 → JST A1
void setup() {
  Serial.begin(115200);
}

void loop() {
  float waterTemp = ds18b20Read(A1);
  Serial.println("Water C: " + waterTemp);
  delay(500);
}`,
}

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
      unit.model.setSimState({waterTemp:t})
      const probe = owner(unit)
      if (probe) update(probe)
    }
  }

  function refresh() {
    const list = tanks()
    for (const tank of list) {
      const probe = owner(tank)
      tank.status.textContent = probe ? 'จุ่ม DS18B20 #' + probe.id + ' แล้ว' : 'ยังไม่มีหัววัดในน้ำ'
      if (tank.controlCard) tank.controlCard.hidden = Boolean(probe)
    }
    for (const probe of probes()) {
      if (!list.includes(probe.boundTank)) probe.boundTank = null
      const menu = probe.source
      menu.replaceChildren(new Option('กำหนดเอง', ''))
      for (const tank of list) {
        const option = new Option(name(tank), String(tank.id))
        option.disabled = !!owner(tank) && owner(tank) !== probe
        menu.add(option)
      }
      menu.value = String(probe.boundTank?.id ?? '')
      if (probe.titleEl) {
        probe.titleEl.textContent = probe.boundTank
          ? `DS18B20 #${probe.id} + ${name(probe.boundTank)}`
          : `DS18B20 #${probe.id} · อุณหภูมิน้ำ`
      }
      if (probe.tankPresets) probe.tankPresets.hidden = !probe.boundTank
      if (probe.detach) probe.detach.hidden = !probe.boundTank
      probe.slider.input.disabled = false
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
      if (unit.type === 'ds18b20' && unit.boundTank) {
        unit.boundTank.sim.waterTemp = value
        update(unit.boundTank)
      } else {
        unit.sim.waterTemp = value
        update(unit)
      }
      changed()
      save()
    }
    unit.slider = range('อุณหภูมิน้ำ', 0, 100, 0.5, unit.sim.waterTemp, format, setTemp)
    box.classList.add('soil-controls')
    if (unit.type === 'tank') {
      title.textContent = name(unit)
      unit.status = document.createElement('small')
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
      box.append(unit.status, unit.slider.row, actions)
      update(unit)
    } else {
      title.textContent = 'DS18B20 #' + unit.id + ' · อุณหภูมิน้ำ'
      unit.source = document.createElement('select')
      unit.source.className = 'lab-source'
      unit.source.setAttribute('aria-label', 'แหล่งอุณหภูมิ ' + title.textContent)
      unit.source.onchange = () => bind(unit, tanks().find(t => String(t.id) === unit.source.value) ?? null)
      const presets = document.createElement('div')
      presets.className = 'water-presets'
      presets.hidden = true
      for (const [label, value] of [['เย็น',5], ['ปกติ',26.5], ['ร้อน',75]]) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'soil-action'
        button.textContent = label
        button.title = format(value)
        button.onclick = () => setTemp(value)
        presets.append(button)
      }
      unit.tankPresets = presets
      const detach = document.createElement('button')
      detach.type = 'button'
      detach.className = 'soil-action'
      detach.textContent = 'ถอดหัววัด'
      detach.hidden = true
      detach.onclick = () => bind(unit, null)
      unit.detach = detach
      box.append(unit.source, unit.slider.row, presets, detach)
    }
    refresh()
  }
  return { attach, bind, owner, restore, refresh }
}
