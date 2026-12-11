const $ = id => document.getElementById(id)
const numbered = (prefix, numbers, describe) => Object.fromEntries(numbers.map(n => [prefix + n, describe(n)]))
const range = length => Array.from({length}, (_, n) => n)

const boards = [
  {
    title: 'Arduino Uno R3', chip: 'ATmega328P', color: '#087e9d', power: 'VIN 7–12 V', logic: '5 V', blink: 13, prefix: 'D',
    about: 'บอร์ดเริ่มต้นสำหรับทดลองวงจรดิจิทัล แอนะล็อก และ PWM', source: 'https://docs.arduino.cc/hardware/uno-rev3/',
    pins: {
      ...numbered('D', range(14), n => ['ดิจิทัล I/O', ({0:'UART RX',1:'UART TX',10:'SPI SS',11:'SPI MOSI',12:'SPI MISO',13:'SPI SCK · LED บนบอร์ด'})[n], [3,5,6,9,10,11].includes(n) && 'PWM'].filter(Boolean).join(' · ')),
      ...numbered('A', range(6), n => 'อินพุตแอนะล็อก' + (n === 4 ? ' · I²C SDA' : n === 5 ? ' · I²C SCL' : '')),
      '5V':'ไฟเลี้ยง 5 V','3V3':'ไฟออก 3.3 V', GND:'กราวด์', VIN:'ไฟเข้าแนะนำ 7–12 V', RESET:'รีเซ็ตเมื่อเป็น LOW', AREF:'แรงดันอ้างอิง ADC', IOREF:'อ้างอิงลอจิก 5 V', SDA:'I²C (ร่วมกับ A4)', SCL:'I²C (ร่วมกับ A5)', NC:'ไม่เชื่อมต่อ'
    }
  },
  {
    title: 'ESP32 DevKitC V4', chip: 'ESP32-WROOM-32E', color: '#252d35', power: 'USB / 5 V / 3V3', logic: '3.3 V', blink: 23, prefix: 'GPIO',
    about: 'บอร์ดสำหรับโปรเจกต์ IoT ที่ใช้ Wi-Fi และ Bluetooth', source: 'https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html',
    pins: {
      ...numbered('GPIO',[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,21,22,23,25,26,27,32,33,34,35,36,39],n => {
        if (n >= 6 && n <= 11) return 'เชื่อมต่อ SPI Flash ของโมดูล ควรหลีกเลี่ยง'
        const roles = {0:'เลือกโหมดบูต',1:'UART0 TX',2:'พินกำหนดโหมดบูต',3:'UART0 RX',5:'พินกำหนดโหมดบูต',12:'พินกำหนดแรงดัน Flash ตอนบูต',15:'พินกำหนดโหมดบูต',21:'I²C SDA ที่ใช้ทั่วไป',22:'I²C SCL ที่ใช้ทั่วไป',25:'DAC1',26:'DAC2',36:'VP',39:'VN'}
        return [n >= 34 ? 'อินพุตเท่านั้น' : 'ดิจิทัล I/O', [32,33,34,35,36,39].includes(n) && 'ADC1', [0,2,4,12,13,14,15,25,26,27].includes(n) && 'ADC2', roles[n]].filter(Boolean).join(' · ')
      }),
      GND:'กราวด์', '5V':'ไฟเข้า 5 V', '3V3':'ไฟเลี้ยง 3.3 V', EN:'เปิดใช้งานชิป / รีเซ็ตเมื่อเป็น LOW'
    }
  },
  {
    title: 'Raspberry Pi Pico', chip: 'RP2040', color: '#117b5b', power: 'VSYS 1.8–5.5 V', logic: '3.3 V', blink: 15, prefix: 'GP',
    about: 'บอร์ด RP2040 สำหรับวงจรขนาดเล็กที่ต้องการ GPIO หลายขา', source: 'https://pip-assets.raspberrypi.com/categories/610-raspberry-pi-pico/documents/RP-008309-DS-1-Pico-R3-A4-Pinout.pdf?disposition=inline',
    pins: {
      ...numbered('GP',[...range(23),26,27,28],n => 'ดิจิทัล I/O · PWM' + (n >= 26 ? ' · ADC' + (n - 26) : '')),
      VBUS:'ไฟ 5 V จาก USB', VSYS:'ไฟเข้าระบบ 1.8–5.5 V', '3V3_EN':'เปิดตัวควบคุมแรงดัน', '3V3':'ไฟออก 3.3 V', GND:'กราวด์', AGND:'กราวด์แอนะล็อก', ADC_VREF:'แรงดันอ้างอิง ADC', RUN:'รีเซ็ตเมื่อเป็น LOW', SWCLK:'สัญญาณนาฬิกาสำหรับดีบัก', SWDIO:'ข้อมูลสำหรับดีบัก'
    }
  }
]

function drawBoard(canvas, board, flat = false) {
  const c = canvas.getContext('2d')
  const {w,h} = boardDimensions(board)
  canvas.width = flat ? w * 2 : 620
  canvas.height = flat ? h * 2 : 460
  c.scale(2, 2)
  const box = (x,y,w,h,color,r=0) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fill()
  }
  function metal(x,y,w,h) {
    const gradient = c.createLinearGradient(x,y,x+w,y+h)
    gradient.addColorStop(0,'#e6eef1')
    gradient.addColorStop(.3,'#778491')
    gradient.addColorStop(.54,'#e5edf1')
    gradient.addColorStop(1,'#5d6b77')
    box(x,y+3,w,h,'#263846',3)
    box(x,y,w,h,gradient,3)
  }
  function label(value,x,y,size=7,color='#e0eeed') {
    c.font = '700 ' + size + 'px monospace'
    c.fillStyle = color
    c.fillText(value,x,y)
  }
  function chip(x,y,w,h,pins) {
    for (let i=0;i<pins;i++) {
      box(x+3+i*(w-6)/pins,y-4,2.4,h+8,'#baad8c',.5)
    }
    box(x,y+2,w,h,'#040909',3)
    box(x,y,w,h,'#242b30',2)
    box(x+3,y+3,3,3,'#555e62',2)
  }
  function headers(x,y,count,holes) {
    if (holes) box(x-3,y-3,count*7+4,13,'#14191d',2)
    for (let i=0;i<count;i++) {
      box(x+i*7,y,5.5,6,'#d8bb77',holes?1:3)
      box(x+1+i*7,y+1,3.5,4,'#13191b',1.5)
    }
  }
  const uno = board.prefix === 'D'
  const pico = board.prefix === 'GP'
  if (!flat) {
    c.translate(155,114)
    c.rotate(-.29)
    c.transform(1,0,-.22,.88,0,0)
    c.translate(-w/2,-h/2)
  }
  box(0,6,w,h,uno?'#064861':pico?'#094736':'#11151b',9)
  box(0,1,w,h,board.color,9)
  const sheen = c.createLinearGradient(0,0,w,h)
  sheen.addColorStop(0,'#8ce6ff30')
  sheen.addColorStop(.48,'#00000000')
  sheen.addColorStop(1,'#00000045')
  box(0,1,w,h,sheen,9)
  for (let i=0;i<19;i++) {
    const x=14+i*11, y=23+(i*17)%(h-42)
    c.strokeStyle = i%3 ? '#91dfc549' : '#aaeef05b'
    c.lineWidth = .65
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x+9,y)
    c.lineTo(x+15,y+6)
    c.lineTo(Math.min(w-9,x+31),y+6)
    c.stroke()
    if (i%2) box(x-2,y-2,3,3,'#b4bc8d',2)
  }
  for (const [x,y] of [[8,8],[w-16,8],[8,h-15],[w-16,h-15]]) {
    box(x,y,8,8,'#d9bd77',6)
    box(x+1,y+1,6,6,'#101b26',5)
  }
  if (uno) {
    headers(64,11,10,true)
    headers(142,11,8,true)
    headers(76,115,8,true)
    headers(150,115,6,true)
    metal(-10,30,44,34)
    box(-11,32,10,30,'#5b6671',2)
    box(-10,36,7,21,'#161c1d',2)
    box(-7,90,33,27,'#171e24',3)
    box(-9,94,10,18,'#080d13',2)
    chip(109,79,65,22,13)
    chip(42,38,18,18,4)
    metal(72,80,15,7)
    metal(43,78,12,14)
    metal(60,78,12,14)
    label('∞',80,65,23)
    label('ARDUINO',106,57,11)
    label('UNO',108,68,10)
    label('DIGITAL   PWM ~',82,28)
    label('POWER       ANALOG IN',75,109)
    box(184,57,5,3,'#baff8f',1)
  } else {
    headers(42,9,pico?20:19,!pico)
    headers(42,h-14,pico?20:19,!pico)
    metal(-9,h/2-11,28,22)
    box(-9,h/2-7,5,14,'#29333b',1)
    chip(55,h/2-9,20,19,5)
    if (pico) {
      chip(112,25,29,28,8)
      label('RP2040',115,42,5)
      label('Raspberry Pi',146,35,7)
      label('Pico',146,48,10)
      metal(40,25,13,13)
      box(42,27,9,9,'#e6d9b9',3)
      box(28,58,4,3,'#aeec90',1)
    } else {
      box(139,17,83,61,'#122128',3)
      metal(137,18,60,59)
      label('ESPRESSIF',143,33,8,'#34434d')
      label('ESP32-WROOM',141,49,7,'#34434d')
      label('CE   Wi-Fi',146,65,8,'#34434d')
      c.strokeStyle='#bb9b60'
      c.lineWidth=1.2
      c.beginPath()
      c.moveTo(201,67)
      for(let i=0;i<5;i++){ c.lineTo(201+i*4,26); c.lineTo(203+i*4,26); c.lineTo(203+i*4,67) }
      c.stroke()
      metal(23,22,10,8)
      metal(23,65,10,8)
      box(38,57,4,3,'#ff8c75',1)
    }
  }
}

let activeBoard = 0
let openedBoard = -1
const cards = boards.map((board, index) => {
  const button = document.createElement('button')
  button.className = 'card'
  button.type = 'button'
  button.innerHTML = `<span class="board-art"><span class="card-check" aria-hidden="true">✓</span><canvas aria-hidden="true"></canvas></span><span class="card-caption"><strong>${board.title}</strong><small>${board.chip}</small></span>`
  drawBoard(button.querySelector('canvas'),board)
  button.onclick = () => selectBoard(index)
  $('cards').append(button)
  return button
})
function selectBoard(index) {
  activeBoard = index
  cards.forEach((card,i) => card.setAttribute('aria-pressed',i===index))
  const board = boards[index]
  const list = Object.entries(board.pins).map(([pin, role]) => `<li><b>${pin}</b><span>${role}</span></li>`).join('')
  $('board-title').textContent = board.title
  $('board-about').textContent = board.about
  $('board-specs').innerHTML = `<div><small>ไฟเลี้ยงบอร์ด</small><strong>${board.power}</strong></div><div><small>แรงดันลอจิก</small><strong>${board.logic}</strong></div>`
  $('board-pins').innerHTML = list
  $('board-pins').scrollTop = 0
  $('board-source').href = board.source
  const view = createModel(board)
  $('board-model').replaceChildren(view.element)
  $('reset-board').onclick = view.reset
  $('board-dialog').showModal()
}
$('start').onclick = () => {
  $('board-dialog').close()
  openLab()
}
$('guide').onclick = () => $('help').showModal()
setTimeout(() => $('welcome').remove(),1400)

const world = $('world')
const components = {
  led:{label:'LED', pins:['A','K']},
  resistor:{label:'ตัวต้านทาน 220 Ω',pins:['1','2']},
  switch:{label:'สวิตช์',pins:['1','2']},
  sensor:{label:'DHT22',pins:['VCC','DATA','NC','GND']},
  ic:{label:'IC 74HC00',pins:['1A','1B','1Y','2A','2B','2Y','GND','3Y','3A','3B','4Y','4A','4B','VCC']}
}
let units = []
let connections = []
let nextUnit = 0
let pendingPin = null
let selectedUnit = null
let selectedWire = -1
let timer = null
let running = false
let modes = {}
let outputs = {}

function openLab() {
  const board = boards[activeBoard]
  if (openedBoard !== activeBoard) {
    units.forEach(unit => unit.element.remove())
    units = []
    connections = []
    openedBoard = activeBoard
    clearSelection()
    nextUnit = 0
    addUnit('board')
    $('code').value = `void setup() {
  pinMode(${board.blink}, OUTPUT);
}

void loop() {
  digitalWrite(${board.blink}, HIGH);
  delay(500);
  digitalWrite(${board.blink}, LOW);
  delay(500);
}`
    $('code').dispatchEvent(new Event('input'))
    $('console').textContent = 'ต่อ LED ผ่านตัวต้านทานเข้ากับ ' + board.prefix + board.blink + ' และ GND แล้วกด Run'
  }
  $('lab-board').textContent = board.title
  $('picker').hidden = true
  $('lab').hidden = false
  window.scrollTo(0,0)
  drawWires()
  $('run').focus()
}
$('back').onclick = () => {
  stop()
  cancelPin()
  $('lab').hidden = true
  $('picker').hidden = false
  cards[activeBoard].focus()
}
$('view-toggle').onclick = event => {
  const tilted = world.classList.toggle('tilted')
  event.currentTarget.textContent = tilted ? 'มุมมอง 3D' : 'มุมมองด้านบน'
  event.currentTarget.setAttribute('aria-pressed',tilted)
  drawWires()
}
$('wire-toggle').onclick = () => {
  if ($('wire-toggle').getAttribute('aria-pressed') === 'true') {
    cancelPin()
  } else {
    $('wire-toggle').setAttribute('aria-pressed','true')
    $('circuit-tip').textContent = 'เลือกพินต้นทางและพินปลายทาง'
  }
}
for (const [type,part] of Object.entries(components)) {
  const button = document.createElement('button')
  button.className = 'outline'
  button.textContent = '+ ' + part.label
  button.onclick = () => {
    const unit = addUnit(type)
    renderSignals()
    $('part-buttons').parentElement.open = false
    unit.visual.focus()
  }
  $('part-buttons').append(button)
}
// Coordinates follow the header pitch used by drawBoard, with USB on the left.
function boardSockets(board) {
  const {h} = boardDimensions(board)
  const row = (x,y,pins) => pins.split(' ').map((name,i) => ({name,x:x+7*i,y}))
  if (board.prefix === 'D') return [
    ...row(67,14,'SCL SDA AREF GND D13 D12 D11 D10 D9 D8'),
    ...row(145,14,'D7 D6 D5 D4 D3 D2 D1 D0'),
    ...row(79,118,'NC IOREF RESET 3V3 5V GND GND VIN'),
    ...row(153,118,'A0 A1 A2 A3 A4 A5')
  ]
  if (board.prefix === 'GPIO') return [
    ...row(45,12,'5V GPIO11 GPIO10 GPIO9 GPIO13 GND GPIO12 GPIO14 GPIO27 GPIO26 GPIO25 GPIO33 GPIO32 GPIO35 GPIO34 GPIO39 GPIO36 EN 3V3'),
    ...row(45,h-11,'GPIO6 GPIO7 GPIO8 GPIO15 GPIO2 GPIO0 GPIO4 GPIO16 GPIO17 GPIO5 GPIO18 GPIO19 GND GPIO21 GPIO3 GPIO1 GPIO22 GPIO23 GND')
  ]
  return [
    ...row(45,12,'VBUS VSYS GND 3V3_EN 3V3 ADC_VREF GP28 AGND GP27 GP26 RUN GP22 GND GP21 GP20 GP19 GP18 GND GP17 GP16'),
    ...row(45,h-11,'GP0 GP1 GND GP2 GP3 GP4 GP5 GND GP6 GP7 GP8 GP9 GND GP10 GP11 GP12 GP13 GND GP14 GP15'),
    ...row(218,h/2-7,'SWCLK'), ...row(218,h/2,'GND'), ...row(218,h/2+7,'SWDIO')
  ]
}

function attachBoardPins(unit,board) {
  const {w,h} = boardDimensions(board)
  const model = unit.visual.querySelector('.model-object')
  for (const {name,x,y} of boardSockets(board)) {
    const pin = document.createElement('button')
    pin.className = 'pin board-pin'
    pin.dataset.name = name
    pin.type = 'button'
    pin.textContent = name
    pin.setAttribute('aria-label', board.title + ' ' + name)
    pin.title = name + ' · ' + board.pins[name]
    pin.style.transform = `translate3d(${x-w/2}px,${y-h/2}px,${board.prefix === 'D' ? 11 : 3}px) translate(-50%,-50%)`
    const socket = {unit,name,element:pin}
    unit.pins[name] ??= socket
    unit.sockets.push(socket)
    pin.onclick = () => connect(socket)
    model.append(pin)
  }
}

function addUnit(type) {
  const board = boards[openedBoard]
  const element = document.createElement('div')
  element.className = 'unit'
  const unit = {type,element,id:nextUnit++,pins:{},closed:false}
  units.push(unit)
  const isBoard = type === 'board'
  element.style.left = isBoard ? 'calc(50% - 155px)' : (105 + ((unit.id - 1) % 2) * 110) + 'px'
  element.style.top = (isBoard ? 104 : 34 + (Math.floor((unit.id - 1)/2) % 5) * 67) + 'px'
  const model = createModel(isBoard ? board : type)
  unit.visual = model.element
  element.append(unit.visual)
  unit.visual.addEventListener('pointerdown',() => selectUnit(unit))
  unit.visual.addEventListener('focus',() => selectUnit(unit))
  const caption = document.createElement('div')
  caption.className = 'unit-caption'
  caption.textContent = isBoard ? board.title : components[type].label
  if (!isBoard) element.append(caption)
  if (type === 'switch') {
    const toggle = document.createElement('button')
    toggle.className = 'switch-control'
    toggle.textContent = 'OFF'
    toggle.setAttribute('aria-pressed',false)
    toggle.onclick = () => {
      unit.closed = !unit.closed
      toggle.textContent = unit.closed ? 'ON' : 'OFF'
      toggle.setAttribute('aria-pressed',unit.closed)
      unit.visual.classList.toggle('closed',unit.closed)
      renderSignals()
    }
    element.append(toggle)
  }
  if (isBoard) {
    element.classList.add('board-unit')
    unit.sockets = []
    attachBoardPins(unit,board)
  } else {
    const pinRow = document.createElement('div')
    pinRow.className = 'pins'
    for (const name of components[type].pins) {
      const pin = document.createElement('button')
      pin.className = 'pin'
      pin.textContent = name
      pin.title = name
      pin.setAttribute('aria-label', caption.textContent + ' ' + name)
      const connectionPoint = {unit,name,element:pin}
      unit.pins[name] = connectionPoint
      pin.onclick = () => connect(connectionPoint)
      pinRow.append(pin)
    }
    element.append(pinRow)
  }
  world.append(element)
  if (!isBoard) selectUnit(unit)
  enableDrag(unit)
  return unit
}
function enableDrag(unit) {
  const element = unit.element
  element.onpointerdown = e => {
    if (e.button !== 0 || e.target.closest('button')) return
    if (e.target.closest('.model-control') && !(unit.type === 'board' && e.shiftKey)) return
    selectUnit(unit)
    element.setPointerCapture(e.pointerId)
    const start = {x:e.clientX,y:e.clientY,left:element.offsetLeft,top:element.offsetTop}
    element.onpointermove = move => {
      element.style.left = Math.max(0,Math.min(world.clientWidth-element.offsetWidth,start.left+move.clientX-start.x)) + 'px'
      element.style.top = Math.max(0,Math.min(world.clientHeight-element.offsetHeight,start.top+move.clientY-start.y)) + 'px'
      drawWires()
    }
    element.onlostpointercapture = () => { element.onpointermove = null }
  }
}
function selectUnit(unit) {
  clearSelection()
  selectedUnit = unit
  unit.element.classList.add('selected')
  $('remove').disabled = unit.type === 'board'
  drawWires()
}
function clearSelection() {
  selectedUnit?.element.classList.remove('selected')
  selectedUnit = null
  selectedWire = -1
  $('remove').disabled = true
}
$('remove').onclick = () => {
  if (selectedWire !== -1) connections.splice(selectedWire,1)
  if (selectedUnit && selectedUnit.type !== 'board') {
    connections = connections.filter(pair => pair.every(pin => pin.unit !== selectedUnit))
    if (pendingPin?.unit === selectedUnit) cancelPin()
    selectedUnit.element.remove()
    units = units.filter(unit => unit !== selectedUnit)
  }
  clearSelection()
  drawWires()
  renderSignals()
}
function cancelPin() {
  pendingPin?.element.classList.remove('active')
  pendingPin = null
  $('wire-toggle').setAttribute('aria-pressed','false')
  $('circuit-tip').textContent = 'ลากบอร์ดเพื่อหมุน · กด Shift ค้างแล้วลากเพื่อย้ายบอร์ด · คลิกพินสองจุดเพื่อต่อสาย'
}
function connect(pin) {
  if (!pendingPin) {
    pendingPin = pin
    pin.element.classList.add('active')
    $('wire-toggle').setAttribute('aria-pressed','true')
    $('circuit-tip').textContent = 'เลือกพินปลายทางสำหรับ ' + pin.name
    return
  }
  if (pendingPin !== pin && !connections.some(pair => pair.includes(pin) && pair.includes(pendingPin))) {
    connections.push([pendingPin,pin])
  }
  cancelPin()
  drawWires()
  renderSignals()
}
function pinCenter(pin) {
  const rect = pin.element.getBoundingClientRect()
  const origin = $('wires').getBoundingClientRect()
  return [rect.left + rect.width/2 - origin.left, rect.top + rect.height/2 - origin.top]
}
function drawWires() {
  const svg = $('wires')
  svg.replaceChildren()
  connections.forEach(([a,b],index) => {
    const [x1,y1] = pinCenter(a)
    const [x2,y2] = pinCenter(b)
    const path = document.createElementNS('http://www.w3.org/2000/svg','path')
    const lift = Math.max(20,Math.abs(x1-x2)*.2)
    path.setAttribute('d',`M${x1} ${y1} C${x1} ${y1-lift} ${x2} ${y2-lift} ${x2} ${y2}`)
    path.setAttribute('stroke',index === selectedWire ? '#fff' : ['#38bdf8','#34d399','#f8a960','#bc9cfc'][index%4])
    path.setAttribute('fill','none')
    path.setAttribute('stroke-width',index === selectedWire ? '5' : '3')
    path.dataset.index = index
    path.onclick = event => {
      // A wire ends at the socket center. Keep occupied sockets available
      // for a second lead while allowing selection along the wire body.
      const socket = document.elementsFromPoint(event.clientX,event.clientY)
        .find(element => element.matches('.pin'))
      if (socket) {
        socket.click()
        return
      }
      clearSelection()
      selectedWire = index
      $('remove').disabled = false
      drawWires()
    }
    svg.append(path)
  })
}
window.addEventListener('resize',drawWires)

function signalNetwork() {
  const board = units[0]
  const direct = [...connections]
  for (const pin of board.sockets) {
    if (pin !== board.pins[pin.name]) direct.push([pin,board.pins[pin.name]])
  }
  const edges = [...direct]
  for (const unit of units) {
    if (unit.type === 'resistor' || (unit.type === 'switch' && unit.closed)) {
      edges.push([unit.pins['1'],unit.pins['2']])
    }
  }
  const drives = new Map()
  for (const [name,pin] of Object.entries(board.pins)) {
    if (['GND','AGND'].includes(name)) drives.set(pin,0)
    if (['5V','3V3','VBUS'].includes(name)) drives.set(pin,1)
    if (modes[name] === 'OUTPUT') drives.set(pin,outputs[name] ?? 0)
  }
  function level(pin, omitResistors = false) {
    if (!pin) return undefined
    const seen = new Set([pin])
    const queue = [pin]
    for (const current of queue) {
      for (const [a,b] of omitResistors ? direct : edges) {
        const next = current === a ? b : current === b ? a : null
        if (next && !seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    const levels = new Set(queue.filter(p => drives.has(p)).map(p => drives.get(p)))
    if (levels.size > 1) return undefined
    if (levels.size === 1) return levels.values().next().value
    return queue.some(p => p.unit === board && modes[p.name] === 'INPUT_PULLUP') ? 1 : undefined
  }
  const gates = units.filter(unit => unit.type === 'ic')
  for (let pass=0;pass<gates.length*4;pass++) {
    let changed = false
    for (const {pins} of gates) {
      const powered = level(pins.VCC) === 1 && level(pins.GND) === 0
      for (let n=1;n<=4;n++) {
        const a = level(pins[n+'A']), b = level(pins[n+'B']), out = pins[n+'Y']
        const value = powered && a !== undefined && b !== undefined ? Number(!(a && b)) : undefined
        if (value !== drives.get(out)) {
          changed = true
          if (value === undefined) drives.delete(out)
          else drives.set(out,value)
        }
      }
    }
    if (!changed) break
  }
  return level
}
function renderSignals() {
  if (!units.length) return
  const level = running ? signalNetwork() : () => undefined
  for (const unit of units) {
    if (unit.type === 'led') {
      unit.visual.classList.toggle('lit',level(unit.pins.A) === 1 && level(unit.pins.K) === 0 &&
        (level(unit.pins.A,true) !== 1 || level(unit.pins.K,true) !== 0))
    }
  }
}
function compile(code) {
  if (code.length > 20000) throw Error('โค้ดต้องมีความยาวไม่เกิน 20,000 ตัวอักษร')
  const clean = code.replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, token => token.startsWith('"') ? token : '')
  const blocks = [...clean.matchAll(/void\s+(setup|loop)\s*\(\s*\)\s*\{((?:"(?:[^"\\]|\\.)*"|[^"{}])*)\}/g)]
  if (blocks.length !== 2 || blocks[0][1] === blocks[1][1] || clean.replace(/void\s+(setup|loop)\s*\(\s*\)\s*\{(?:"(?:[^"\\]|\\.)*"|[^"{}])*\}/g,'').trim()) {
    throw Error('ต้องมี void setup() และ void loop() อย่างละหนึ่งชุด')
  }
  const board = boards[openedBoard]
  function translatePin(raw) {
    const name = /^\d+$/.test(raw) ? board.prefix + Number(raw) : raw
    if (!Object.hasOwn(board.pins,name) || !/^(D\d|A\d|GP(?:IO)?\d)/.test(name)) throw Error('ไม่พบพินดิจิทัล ' + name)
    return name
  }
  function parse(block) {
    const commands = []
    const statements = block.trim().match(/(?:"(?:[^"\\]|\\.)*"|[^";])+;/g) ?? []
    if (statements.length > 500) throw Error('รองรับสูงสุด 500 คำสั่งต่อฟังก์ชัน')
    if (statements.join('').trim() !== block.trim()) throw Error('ตรวจสอบเครื่องหมาย ; หลังคำสั่ง')
    for (const statement of statements) {
      const command = statement.trim().slice(0,-1).trim()
      let m
      if (!command) continue
      if ((m = command.match(/^pinMode\(\s*(\w+)\s*,\s*(OUTPUT|INPUT|INPUT_PULLUP)\s*\)$/))) {
        const pin = translatePin(m[1])
        if (m[2] === 'OUTPUT' && board.pins[pin].startsWith('อินพุตเท่านั้น')) throw Error(pin + ' เป็นอินพุตเท่านั้น')
        commands.push({kind:'mode',pin,value:m[2]})
      } else if ((m = command.match(/^digitalWrite\(\s*(\w+)\s*,\s*(HIGH|LOW|0|1)\s*\)$/))) {
        commands.push({kind:'write',pin:translatePin(m[1]),value:Number(['HIGH','1'].includes(m[2]))})
      } else if ((m = command.match(/^delay\(\s*(\d+)\s*\)$/))) {
        commands.push({kind:'delay',value:Math.min(2147483647,Number(m[1]))})
      } else if (/^Serial\.begin\(\s*\d+\s*\)$/.test(command)) {
        continue
      } else if ((m = command.match(/^Serial\.println\(\s*digitalRead\(\s*(\w+)\s*\)\s*\)$/))) {
        commands.push({kind:'read',pin:translatePin(m[1])})
      } else if ((m = command.match(/^Serial\.println\(\s*("(?:[^"\\]|\\.)*"|-?\d+)\s*\)$/))) {
        commands.push({kind:'print',value:m[1].startsWith('"') ? JSON.parse(m[1]) : m[1]})
      } else {
        throw Error('คำสั่งที่ยังไม่รองรับ: ' + command)
      }
    }
    return commands
  }
  return Object.fromEntries(blocks.map(([,name,body]) => [name,parse(body)]))
}
function log(message) {
  const output = $('console')
  output.textContent = [...output.textContent.split('\n').slice(-14),message].join('\n')
  output.scrollTop = output.scrollHeight
}
function stop() {
  clearTimeout(timer)
  running = false
  $('run-state').classList.remove('running')
  $('run-state').textContent = 'พร้อมทดลอง'
  $('run').textContent = '▷  Run'
  renderSignals()
}
function start() {
  let program
  try { program = compile($('code').value) } catch (error) {
    $('console').textContent = error.message
    return
  }
  modes = {}
  outputs = {}
  running = true
  $('run-state').classList.add('running')
  $('run-state').textContent = 'กำลังรัน'
  $('run').textContent = '■  Stop'
  $('console').textContent = 'เริ่มจำลอง ' + boards[openedBoard].title
  if (units.some(unit => unit.type === 'sensor')) log('DHT22 วางและต่อสายได้ การอ่านอุณหภูมิและความชื้นยังไม่รองรับ')
  let phase = 'setup'
  let step = 0
  function advance() {
    const instructions = program[phase]
    while (step < instructions.length) {
      const {kind,pin,value} = instructions[step++]
      if (kind === 'delay') {
        timer = setTimeout(advance,Math.max(1,value))
        return
      }
      if (kind === 'mode') modes[pin] = value
      if (kind === 'write') {
        if (modes[pin] !== 'OUTPUT') {
          log('ตั้ง pinMode ของ ' + pin + ' เป็น OUTPUT ก่อนใช้ digitalWrite')
          stop()
          return
        }
        outputs[pin] = value
      }
      if (kind === 'read') log(String(signalNetwork()(units[0].pins[pin]) ?? 0))
      if (kind === 'print') log(String(value))
      renderSignals()
    }
    phase = 'loop'
    step = 0
    if (program.loop.length) timer = setTimeout(advance,16)
    else {
      stop()
      log('จำลอง setup() เสร็จแล้ว')
    }
  }
  advance()
}
$('run').onclick = () => {
  if (running) {
    stop()
    log('หยุดการจำลองแล้ว')
  } else start()
}

function boardDimensions(board) {
  return board.prefix === 'D' ? {w:202,h:133} : {w:232,h:board.prefix === 'GP' ? 83 : 95}
}

function face(parent, width, height, transform, paint) {
  const element = document.createElement('div')
  element.className = 'model-face'
  Object.assign(element.style,{width:width+'px',height:height+'px',transform,background:paint})
  parent.append(element)
  return element
}

function cuboid(parent, {w,h,d,x=0,y=0,z=0,paint,edge=paint,back=paint,rear}) {
  const center = `translate3d(${x}px,${y}px,${z}px)`
  const create = (width,height,rotation,depth,color) =>
    face(parent,width,height,center + ` ${rotation} translateZ(${depth}px) translate(-50%,-50%)`,color)
  const front = create(w,h,'rotateY(0deg)',d/2,paint)
  const underside = create(w,h,'rotateY(180deg)',d/2,back)
  create(d,h,'rotateY(90deg)',w/2,edge)
  create(d,h,'rotateY(-90deg)',w/2,edge)
  create(w,d,'rotateX(90deg)',h/2,edge)
  create(w,d,'rotateX(-90deg)',h/2,edge)
  if (rear) underside.append(rear)
  return front
}

function drawBack(board,w,h) {
  const canvas = document.createElement('canvas')
  canvas.width = w * 2
  canvas.height = h * 2
  const ctx = canvas.getContext('2d')
  ctx.scale(2,2)
  ctx.fillStyle = board.color
  ctx.fillRect(0,0,w,h)
  const uno = board.prefix === 'D'
  const pinPoints = uno ? [[w-68,14,18],[w-80,h-15,14]] : [[w-45,12,board.prefix === 'GP' ? 20 : 19],[w-45,h-11,board.prefix === 'GP' ? 20 : 19]]
  for (const [x,y,count] of pinPoints) {
    for (let i=0;i<count;i++) {
      const px = x - i*7
      ctx.beginPath()
      ctx.arc(px,y,2.1,0,Math.PI*2)
      ctx.fillStyle = '#bbc1c1'
      ctx.fill()
      ctx.strokeStyle = '#d4b477'
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(px,y+3)
      ctx.lineTo(px,y+(y<h/2?12:-12))
      ctx.lineTo(px+5,y+(y<h/2?17:-17))
      ctx.strokeStyle = '#9bdfc758'
      ctx.stroke()
    }
  }
  ctx.fillStyle = '#e6f0e8'
  ctx.font = 'bold 10px monospace'
  ctx.fillText(board.chip,15,h/2)
  ctx.font = '6px monospace'
  ctx.fillText('PCB  •  Circuit By Prince Bot',15,h/2+13)
  return canvas
}

const metalPaint = 'linear-gradient(145deg,#dce7eb,#718491 55%,#b0bec5 70%,#667882)'
const chipPaint = 'linear-gradient(145deg,#455057,#171d24 47%,#303a43)'

function makeBoardModel(model,board) {
  const {w,h} = boardDimensions(board)
  const front = cuboid(model,{w,h,d:4,paint:board.color,edge:'#70715a',rear:drawBack(board,w,h)})
  const canvas = document.createElement('canvas')
  drawBoard(canvas,board,true)
  front.append(canvas)
  const place = (left,top,width,height,depth,paint,edge) => cuboid(model,{
    w:width,h:height,d:depth,x:left+width/2-w/2,y:top+height/2-h/2,z:2+depth/2,paint,edge
  })
  const usb = board.prefix === 'D' ? place(-10,30,44,34,14,metalPaint,metalPaint) : place(-8,h/2-11,26,22,7,metalPaint,metalPaint)
  usb.classList.add('usb-face')
  if (board.prefix === 'D') {
    place(109,79,65,22,5,chipPaint,'#15171a').textContent = 'ATMEGA328P'
    place(-7,90,33,27,13,chipPaint,'#0b1015')
    for (const [x,y,width] of [[61,8,70],[139,8,55],[73,112,57],[147,112,43]]) {
      place(x,y,width,12,8,'repeating-linear-gradient(90deg,#151a1d 0 3px,#b99d65 3px 5px,#171c1f 5px 7px)','#10151b')
    }
  } else if (board.prefix === 'GPIO') {
    place(137,18,60,59,5,metalPaint,'#5b666a').textContent = 'ESP32-WROOM'
  } else {
    place(112,25,29,28,5,chipPaint,'#15171a').textContent = 'RP2040'
  }
}

function makePartModel(model,type) {
  const add = config => cuboid(model,config)
  if (type === 'led') {
    for (const x of [-9,9]) add({w:4,h:x<0?44:34,d:4,x,y:30,paint:metalPaint})
    for (let step=0;step<12;step++) {
      const angle = step*30
      for (let band=0;band<4;band++) {
        const radius = [17,16,13,8][band]
        const side = face(model,2*radius*Math.tan(Math.PI/12)+.7,7,
          `translateY(${7-band*6}px) rotateY(${angle}deg) translateZ(${radius}px) translate(-50%,-50%)`,`hsl(342 74% ${39+Math.round(14*Math.cos(step*Math.PI/6))+band*3}%)`)
        side.classList.add('led-lens')
      }
    }
    const cap = add({w:14,h:14,d:2,y:-14,paint:'#ef759a'})
    cap.classList.add('led-lens')
    return
  }
  if (type === 'resistor') {
    add({w:124,h:4,d:4,paint:metalPaint})
    for (let step=0;step<12;step++) {
      face(model,57,6,`rotateX(${step*30}deg) translateZ(10px) translate(-50%,-50%)`,
        'linear-gradient(90deg,#a48464,#ead2a2 14%,#7f343a 17% 24%,#e1c99b 27% 38%,#302832 40% 47%,#d9b78b 49% 63%,#8f543d 65% 72%,#e0c091 74% 83%,#baa050 86% 91%,#ac8868 93%)')
    }
    return
  }
  if (type === 'ic') {
    for (const y of [-25,25]) for (let i=0;i<7;i++) add({w:4,h:17,d:4,x:(i-3)*12,y,paint:metalPaint})
    add({w:91,h:41,d:15,z:5,paint:chipPaint,edge:'#11161b'}).textContent = '74HC00'
  } else if (type === 'switch') {
    for (const x of [-13,13]) add({w:5,h:24,d:5,x,y:27,paint:metalPaint})
    add({w:47,h:33,d:21,paint:chipPaint,edge:'#161a21'})
    add({w:15,h:14,d:14,z:17,paint:'#626e76',edge:'#303c45'}).classList.add('switch-model-slider')
  } else {
    for (const x of [-15,-5,5,15]) add({w:3,h:27,d:4,x,y:35,paint:metalPaint})
    add({w:57,h:57,d:21,paint:'repeating-linear-gradient(90deg,#dae2e6 0 4px,#8e9ca5 4px 6px)',edge:'#a5b0b9'}).textContent = 'DHT22'
  }
}

function createModel(item) {
  const element = document.createElement('div')
  const model = document.createElement('div')
  element.className = 'model-control'
  model.className = 'model-object'
  element.tabIndex = 0
  const isBoard = typeof item === 'object'
  element.setAttribute('role','group')
  element.setAttribute('aria-label', (isBoard ? item.title : components[item].label) + ' หมุนโมเดลด้วยการลากหรือปุ่มลูกศร')
  element.append(model)
  if (isBoard) makeBoardModel(model,item)
  else makePartModel(model,item)

  let pitch = 23
  let yaw = -24
  let drag = null
  function render() {
    model.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`
    if (element.closest('.board-unit')) drawWires()
  }
  const reset = () => { pitch = 23; yaw = -24; render() }
  reset()
  element.addEventListener('pointerdown',event => {
    if (event.button !== 0 || drag || event.target.closest('button')) return
    if (event.shiftKey && element.closest('.board-unit')) return
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,pitch,yaw}
    element.setPointerCapture(event.pointerId)
    element.classList.add('rotating')
  })
  element.addEventListener('pointermove',event => {
    if (drag?.id !== event.pointerId) return
    pitch = (drag.pitch - (event.clientY-drag.y)*.7)%360
    yaw = (drag.yaw + (event.clientX-drag.x)*.7)%360
    render()
  })
  element.addEventListener('lostpointercapture',() => {
    drag = null
    element.classList.remove('rotating')
  })
  element.addEventListener('keydown',event => {
    const angles = {ArrowUp:[-15,0],ArrowDown:[15,0],ArrowLeft:[0,-15],ArrowRight:[0,15]}
    const offset = angles[event.key]
    if (!offset) return
    event.preventDefault()
    pitch = (pitch+offset[0])%360
    yaw = (yaw+offset[1])%360
    render()
  })
  return {element,reset}
}
