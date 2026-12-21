import { fanOptions } from './house-fans.js'

export const fanName = unit => typeof unit.sim?.roomName === 'string' && unit.sim.roomName.trim()
  ? unit.sim.roomName.trim().slice(0,32) : 'พัดลม #'+unit.id

export function fanPanel({panel, unit, units, wires, plan, connect, button, relayState}) {
  const box = document.createElement('div')
  box.className = 'hb-fan-panel'
  panel.append(box)
  function field(title, input) {
    const label = document.createElement('label')
    label.append(title,input)
    box.append(label)
    return input
  }
  const title = field('ชื่อพัดลม',document.createElement('input'))
  title.maxLength = 32
  title.placeholder = 'เช่น พัดลมห้องนอน'
  title.value = unit?.sim.roomName ?? ''
  const available = units.filter(u=>u.type==='mini_fan' && !plan.some(c=>c.unitId===u.id))
  let target = unit
  if (!unit && available.length) {
    const existing = field('พัดลมในวงจร',document.createElement('select'))
    for (const u of available) existing.add(new Option('ใช้ '+fanName(u)+' · #'+u.id, String(u.id)))
    existing.add(new Option('ใช้ตัวใหม่ที่วางในบ้าน',''))
    existing.onchange = () => {
      target = available.find(u=>String(u.id)===existing.value)
      title.value = target?.sim.roomName ?? ''
      refresh()
    }
    target = available[0]
    title.value = target.sim.roomName ?? ''
  }
  const select = field('การควบคุม',document.createElement('select'))
  select.id = 'hb-fan-relay'
  const note = document.createElement('small')
  const apply = button('เชื่อมต่อกับวงจร',()=>{
    const key = select.value
    if (!key) return
    try {
      connect(target,key,title.value.trim())
    } catch (error) {
      console.error(error)
      note.textContent = 'เชื่อมต่อไม่ได้ กรุณาตรวจสายและพอร์ตที่หน้าวงจร'
    }
  })
  apply.id = 'hb-fan-connect'
  box.append(note,apply)
  function refresh() {
    const options = fanOptions(units,wires,target)
    const used = target && wires.some(w=>w.a.unit===target || w.b.unit===target)
    const current = options.find(o=>o.relay && wires.some(w=>
      (w.a===target?.pins['+'] && w.b===o.relay.pins.NO) ||
      (w.b===target?.pins['+'] && w.a===o.relay.pins.NO)))
    select.replaceChildren()
    if (used && !current) select.add(new Option('คงสายที่ต่อไว้','keep'))
    for (const option of options) select.add(new Option(option.label,option.key))
    if (current) select.value = current.key
    apply.disabled = !select.value
    select.disabled = !options.length
    select.onchange = () => {
      const opt = options.find(o=>o.key===select.value)
      apply.textContent = !unit ? 'เชื่อมต่อกับวงจร' : opt === current ? 'บันทึกชื่อ' : 'เปลี่ยนการเชื่อมต่อ'
      note.textContent = !opt ? used ? 'เก็บวงจรเดิมไว้ แก้สายเองได้ในหน้าวงจร' : 'ไม่มีพอร์ตว่างหรือรีเลย์ที่ใช้ร่วมได้'
        : opt.relay ? 'พัดลมทุกตัวบน '+opt.port+' จะเปิดและปิดพร้อมกัน'
        : 'เพิ่มรีเลย์แยกที่ '+opt.port+' แล้วใช้โค้ดสั่งขานี้ หรือกดทดสอบรีเลย์'
    }
    select.onchange()
    if (current && unit) {
      const test = button('',()=>{
        if (relayState(current.relay).manual) current.relay.relayToggleBtn.click()
      })
      test.id = 'hb-fan-test'
      test.dataset.relay = current.relay.id
      box.append(test)
    }
  }
  refresh()
}
