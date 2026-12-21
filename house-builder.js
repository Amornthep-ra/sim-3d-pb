import { fanName, fanPanel } from './house-fan-panel.js'
import { emptyPlan, examplePlan, readPlan, packPlan, floors, items, devices, install, removeItem } from './house-plan.js'
import { traceWiring } from './house-routing.js'
import { icon } from './house-icons.js'

export function houseBuilder({getUnits,getWires,create,save,goWire,wireFan,relayState,adjustSensor,boardPower,onOpen,onClose}) {
  const root = document.getElementById('house-builder')
  const toggle = document.getElementById('house-toggle')
  const q = selector => root.querySelector(selector)
  const btn = (text,fn,svg) => {
    const el = document.createElement('button')
    el.type = 'button'
    if (svg) el.innerHTML = icon(svg)
    el.append(document.createTextNode(text))
    el.onclick = fn
    return el
  }
  let plan = emptyPlan(), view, selected = -1, tool = 'select', turn = 0, tab = 'build'
  let pending = false, single = false, lastStatus = '', frame = 0
  const find = id => getUnits().find(u => u.id === id)
  const open = () => !root.hidden
  const say = text => { q('.hb-message').textContent = text }
  const name = u => u.type === 'mini_fan' ? fanName(u) : devices[u.type][1] + (u.type === 'board' ? '' : ' #' + u.id)
  const coord = i => String.fromCharCode(65 + i%20) + (1+Math.floor(i/20))
  const paths = u => traceWiring(u,getUnits(),getWires())
  function state(u) {
    const speed = u.houseSpeed ?? 1
    const on = u.type === 'board' ? boardPower() :
      u.type === 'led' ? u.visual.classList.contains('lit') :
      u.type === 'switch' ? u.closed :
      u.type === 'servo' ? u.servoAngle > 0 :
      u.element.classList.contains('pump-active') ||
      (!['relay01','mini_fan','dc_motor','water_pump','buzzer'].includes(u.type) && u.element.classList.contains('powered'))
    return {on:!!on, speed, angle:u.servoAngle ?? 0}
  }
  function render(force=true) {
    if (!view || !open()) return
    const states = new Map()
    for (const c of plan) {
      if (c.unitId == null) continue
      const unit = find(c.unitId)
      if (unit) states.set(unit.id,state(unit))
    }
    const key = JSON.stringify([...states])
    if (force || key !== lastStatus) view.render(plan,selected,states)
    lastStatus = key
    for (const control of q('.hb-tools').querySelectorAll('[data-reading]')) {
      const unit = find(Number(control.dataset.reading))
      if (!unit) continue
      const sensor = unit.type === 'dht11' || unit.type === 'ldr01'
      const value = unit.type === 'dht11' ? unit.sim.temp : unit.sim.light
      const active = states.get(unit.id)?.on
      const text = sensor ? value + (unit.type === 'dht11' ? ' °C' : '%') : active ? 'เปิด' : 'ปิด'
      const output = control.querySelector('output')
      if (output.textContent !== text) output.textContent = text
      if (sensor) control.querySelector('input').value = value
      else control.classList.toggle('active', !!active)
    }
    const test = q('#hb-fan-test')
    const relay = test && find(Number(test.dataset.relay))
    if (relay) {
      const status = relayState(relay)
      test.disabled = !status.manual
      const text = status.message || (status.active ? 'ทดสอบปิดรีเลย์' : 'ทดสอบเปิดรีเลย์')
      if (test.textContent !== text) test.textContent = text
    }
    const current = find(plan[selected]?.unitId)
    if (current) {
      const s = states.get(current.id)
      const sim = current.sim
      const value = current.type==='servo' ? s.angle+'°' : ['dht11','sensor'].includes(current.type) ? sim.temp+' °C · '+sim.humid+'%' :
        current.type==='ldr01' ? sim.light+'%' : current.type==='soil01' ? (current.boundPot ?? current).sim.moisture+'%' :
        ['ultrasonic','ir_sensor'].includes(current.type) ? sim.distance+' cm' : ''
      const text = (s.on ? 'ON' : 'OFF') + (value ? ' · '+value : '')
      const badge = q('.hb-live')
      badge.textContent = text
      badge.classList.toggle('on',s.on)
    }
  }
  function sync() {
    if (!open() || frame) return
    frame = requestAnimationFrame(() => { frame = 0; render(false) })
  }
  function inspector() {
    const c = plan[selected]
    const panel = q('.hb-card')
    panel.hidden = !c
    updateTurnButton()
    if (!c) return
    const u = find(c.unitId)
    const label = u ? name(u) : items[c.item] ?? floors[c.floor] ?? 'พื้นที่ว่าง'
    q('.hb-title').textContent = coord(selected)+' · '+label
    q('.hb-live').textContent = ''
    const info = q('.hb-info')
    info.replaceChildren()
    const actions = q('.hb-actions')
    actions.replaceChildren()
    if (c.item==='fan') {
      fanPanel({panel:info,unit:u,units:getUnits(),wires:getWires(),plan,button:btn,relayState,
        connect(target,key,title) {
          const fan = wireFan(target,key,title)
          c.unitId = fan.id
          tab = 'circuit'
          choose('select')
          commit()
          say(name(fan)+' · '+(paths(fan)[0]?.label ?? 'ยังไม่พบเส้นทางไปยังบอร์ด'))
        },
      })
    }
    if (u) {
      const list = paths(u)
      if (u.type === 'board') {
        info.textContent = 'อุปกรณ์ในบ้าน · เลือกเพื่อดูเส้นทางสาย'
        plan.forEach((cell,i) => {
          const linked = find(cell.unitId)
          if (!linked || linked === u) return
          const pins = [...new Set(paths(linked).map(route => route.pin))]
          info.append(btn(coord(i)+' · '+name(linked)+' → '+(pins.join(', ') || 'ยังไม่ต่อ'),()=>inspect(i)))
        })
      }
      else if (!list.length) info.append('ยังไม่พบเส้นทางไปยังบอร์ด')
      for (const route of list) {
        const path = btn(route.label,() => wire(u,route))
        path.title = 'เลือกเพื่อดูเส้นทางสายบนบอร์ด'
        info.append(path)
      }
      actions.append(btn('ดูวงจร',()=>wire(u,list[0])))
    } else if (['lamp','door'].includes(c.item)) {
      info.textContent = 'ของตกแต่ง • วาง '+({lamp:'LED',door:'Servo'})[c.item]+' จากแท็บวงจรทับช่องนี้เพื่อเชื่อมต่อ'
    }
    if (c.item) {
      const quick = document.createElement('div')
      quick.className = 'hb-quick-actions'
      quick.append(
        btn('↺ -90°',()=>rotateSelected(-1)),
        btn('↻ +90°',()=>rotateSelected(1)),
        btn('ลบ',()=>{ removeItem(c); commit() }),
      )
      actions.append(quick)
      actions.append(btn('ย้าย',()=>choose('move')))
      if (u) actions.append(btn('ถอดจากบ้าน',()=>{removeItem(c); commit()}))
    }
  }
  function wire(unit,route) {
    close()
    goWire(unit,route)
  }
  function inspect(i) {
    selected = i
    inspector()
    render()
  }
  function choose(key) {
    tool = key
    root.dataset.mode = key
    view?.setTool(key)
    for (const node of root.querySelectorAll('[data-tool]')) node.setAttribute('aria-pressed',String(node.dataset.tool===key))
    const prompt = {
      select:'เลือกช่องเพื่อดูรายละเอียด · เลื่อนล้อเพื่อซูม', pan:'ลากเพื่อเลื่อนแผนที่',
      move:'เลือกช่องว่างปลายทาง', erase:'โหมดลบ: คลิกหรือลากเพื่อลบวัตถุและพื้น',
      paint:'เลือกสีแล้วลากบนกำแพงที่สร้างไว้', wall:'ลากเพื่อสร้างกำแพง · กด R เพื่อเปลี่ยนแนว',
    }
    say(prompt[key] ?? (key.startsWith('unit-') || key.startsWith('new-') ?
      'แตะช่องที่จะติดตั้ง • ต่อสายจริงที่หน้าวงจร' : 'เลือกช่องหรือลากเพื่อวาง · กด R เพื่อหมุน'))
  }
  function palette() {
    const area = q('.hb-tools')
    area.replaceChildren()
    for (const node of root.querySelectorAll('[data-tab]')) node.setAttribute('aria-pressed',String(tab===node.dataset.tab))
    q('.hb-paint').hidden = tab !== 'build'
    function section(title) {
      const h=document.createElement('h4')
      h.textContent=title
      area.append(h)
    }
    function option(key,label,svg=key) {
      const b = btn(label,()=>choose(key),svg)
      b.dataset.tool = key
      area.append(b)
      return b
    }
    if (tab === 'build') {
      section('โครงสร้าง')
      for (const k of ['wall','door','window']) option(k,items[k])
      section('พื้นและสวน')
      for(const [k,label] of Object.entries(floors)) option(k,label)
      for(const k of ['tree','shrub','plant']) option(k,items[k])
      section('ตกแต่งบ้าน')
      for(const [k,label] of Object.entries(items)) if(!area.querySelector('[data-tool="'+k+'"]')) option(k,label)
    } else {
      const linked = plan.map(c=>find(c.unitId)).filter(Boolean)
      const sensors = linked.filter(u=>['dht11','ldr01'].includes(u.type))
      if (sensors.length || linked.some(u=>u.type==='mini_fan')) {
        section('ทดลองปรับค่า')
        for (const u of sensors) {
          const row = document.createElement('label')
          row.className = 'hb-reading'
          row.dataset.reading = u.id
          const temp = u.type === 'dht11'
          const input = document.createElement('input')
          Object.assign(input,{type:'range',min:0,max:temp?50:100})
          input.oninput = () => adjustSensor(u, input.valueAsNumber)
          row.append((temp?'อุณหภูมิ':'แสง')+' #'+u.id,document.createElement('output'),input)
          area.append(row)
        }
        for (const u of linked.filter(u=>['mini_fan','led'].includes(u.type))) {
          const row = btn(u.type==='led'?'ไฟ':name(u),()=>inspect(plan.findIndex(c=>c.unitId===u.id)))
          row.className = 'hb-reading'
          row.dataset.reading = u.id
          row.title = name(u)
          row.append(document.createElement('output'))
          area.append(row)
        }
        sync()
      }
      section('อุปกรณ์ในวงจร')
      for(const u of getUnits()) {
        if (!Object.hasOwn(devices,u.type)) continue
        const i=plan.findIndex(c=>c.unitId===u.id)
        const button=option('unit-'+u.id,name(u),devices[u.type][0])
        const note=document.createElement('small')
        note.textContent=(i<0?'ยังไม่วาง':coord(i)) + (u.type==='board'?'': ' · '+(paths(u)[0]?.pin ?? 'ยังไม่ต่อ'))
        button.append(note)
        if(i>=0) button.onclick=()=>{choose('select');inspect(i)}
      }
      section('เพิ่มเข้าวงจรแล้ววาง')
      for(const [type,[model,label]] of Object.entries(devices)) if(type!=='board') option('new-'+type,'+ '+label,model)
    }
    choose(tool)
  }
  function commit() {
    pending = false
    save()
    if (tab==='circuit') palette()
    inspector()
    render()
  }
  function paint(i) {
    const c = plan[i]
    if (!c || single) return
    const color = q('input[type=color]').value
    if (tool === 'move') {
      const old = plan[selected]
      if (!old?.item || c.item) return say('เลือกช่องว่างก่อนย้าย')
      Object.assign(c,{...old,floor:c.floor})
      removeItem(old)
      single = true
    } else if (tool.startsWith('unit-') || tool.startsWith('new-')) {
      const newType = tool.startsWith('new-') ? tool.slice(4) : null
      let unit = newType ? null : find(Number(tool.slice(5)))
      const type = newType ?? unit?.type
      if (!type || !devices[type]) return
      if (c.item && (c.item !== devices[type][0] || c.unitId != null)) return say('ช่องนี้มีของอยู่แล้ว เลือกช่องอื่นหรือย้ายของก่อน')
      if (newType) unit = create(newType)
      if (!install(plan,i,unit,c.item?c.turn:turn,color)) return
      single = true
    } else if (tool==='erase') {
      if (c.item) removeItem(c)
      else c.floor = null
    } else if (tool==='paint') {
      if (c.item!=='wall') return
      c.color = color
    } else if (Object.hasOwn(floors,tool)) c.floor = tool
    else if (Object.hasOwn(items,tool)) {
      if (c.unitId!=null) return say('ถอดอุปกรณ์ออกจากบ้านก่อนวางทับ')
      Object.assign(c,{item:tool,turn,color})
    } else return
    selected = i
    pending = true
    render()
  }
  function endStroke() {
    if (single) { single=false; choose('select') }
    if (pending) {
      if (tool === 'fan') choose('select')
      else if (tool !== 'select') selected = -1
      commit()
    }
  }
  function rotate() {
    rotateSelected(1)
  }
  function updateTurnButton() {
    const c = plan[selected]
    const value = tool === 'select' && c?.item ? c.turn : turn
    q('#hb-turn').textContent='หมุน '+value*90+'°'
  }
  function rotateSelected(direction) {
    if (tool==='select' && plan[selected]?.item) {
      const c=plan[selected]
      c.turn=(c.turn+direction+4)%4
      commit()
    } else {
      turn=(turn+direction+4)%4
      updateTurnButton()
    }
  }
  function replace(example) {
    if (plan.some(c=>c.item||c.floor) && !confirm('แทนที่ผังบ้านนี้หรือไม่? อุปกรณ์และสายไฟในวงจรจะยังอยู่')) return
    plan=example?examplePlan():emptyPlan()
    selected=-1
    choose('select')
    commit()
    view?.reset()
  }
  async function show() {
    onOpen()
    q('.hb-nav').hidden=true
    root.hidden=false
    toggle.setAttribute('aria-pressed','true')
    toggle.textContent='‹ กลับไปต่อวงจร'
    say('กำลังเปิดพื้นที่ 3D…')
    try {
      const {createHouseView}=await import('./house-view.js')
      if (!open()) return
      view ??= createHouseView(q('.hb-canvas'),{paint,endStroke,inspect})
      q('.hb-nav').hidden=false
      palette()
      inspector()
      render()
    } catch (err) {
      console.error(err)
      say('เปิดภาพ 3D ไม่สำเร็จ ลองปิดและเปิด Smart Home อีกครั้ง')
    }
  }
  function close() {
    if (!open()) return
    endStroke()
    root.hidden=true
    toggle.setAttribute('aria-pressed','false')
    toggle.textContent='Smart Home'
    view?.dispose()
    view=null
    onClose()
  }
  toggle.onclick=()=>open()?close():show()
  for (const b of root.querySelectorAll('[data-tab]')) b.onclick=()=>{tab=b.dataset.tab;tool='select';palette()}
  for (const b of root.querySelectorAll('[data-tool]')) {
    b.innerHTML=icon(b.dataset.tool)+b.textContent
    b.onclick=()=>choose(b.dataset.tool)
  }
  const picker=q('input[type=color]')
  for (const color of ['#f3ddbc','#cc735c','#61acac','#8098be','#36485e']) {
    const b=btn('',()=>{picker.value=color; if(tool!=='paint') choose('wall')})
    b.style.background=color
    b.setAttribute('aria-label','สีผนัง '+color)
    q('.hb-swatches').append(b)
  }
  picker.oninput=()=>{ if(tool!=='paint') choose('wall') }
  q('#hb-turn').onclick=rotate
  q('#hb-sample').onclick=()=>replace(true)
  q('#hb-clear').onclick=()=>replace(false)
  q('#hb-hide').onclick=()=>inspect(-1)
  q('#hb-reset').onclick=()=>view?.reset()
  q('#hb-top').onclick=()=>view?.top()
  q('#hb-left').onclick=()=>view?.rotate(-1)
  q('#hb-right').onclick=()=>view?.rotate(1)
  q('#hb-plus').onclick=()=>view?.zoom(1.22)
  q('#hb-minus').onclick=()=>view?.zoom(1/1.22)
  q('#hb-wire').onclick=()=>close()
  q('#hb-undo').onclick=()=>document.getElementById('undo-btn').click()
  q('#hb-redo').onclick=()=>document.getElementById('redo-btn').click()
  return {
    open,close,sync,show,
    setupDemo({board,temp,light,relay,fan,lamp}) {
      const demo = examplePlan()
      for (const [unit,x,z] of [[board,4,10],[relay,5,10],[temp,8,4],[light,5,4],[fan,8,6],[lamp,5,8]]) {
        if (!install(demo, z*20+x, unit, 0, unit === fan ? '#1486a8' : '#f3ddbc')) throw Error('ตำแหน่งอุปกรณ์ในบ้านไม่ว่าง')
      }
      plan = demo
      tab = 'circuit'
      tool = 'select'
      selected = -1
    },
    key(e) {
      if (e.key.toLowerCase()==='r') { e.preventDefault(); rotateSelected(e.shiftKey ? -1 : 1) }
      if (e.key==='Escape') { choose('select'); inspect(-1) }
      if (['Delete','Backspace'].includes(e.key) && selected>=0) {
        e.preventDefault()
        const c=plan[selected]
        if(c.item) removeItem(c)
        else c.floor=null
        commit()
      }
    },
    snapshot:()=>packPlan(plan,getUnits()),
    restore(rows) {
      plan=readPlan(rows,getUnits())
      selected=-1
      tool='select'
      pending=single=false
      if(open()){palette();inspector();render()}
    },
    remove(id) {
      for (const c of plan) if(c.unitId!=null && (id===c.unitId || id==null && c.unitId!==0)) removeItem(c)
      if(open()){selected=-1;tool='select';palette();inspector();render()}
    },
  }
}
