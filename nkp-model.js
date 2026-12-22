// Dimensions are model coordinates measured from the carrier's upper-left corner.
const width = 250
const height = 180
const parts = []
function part(x,y,w,h,d,top,edge,detail,base=2,shape='box') {
  parts.push({x,y,w,h,d,top,edge,detail,base,shape})
}
function text(c,value,x,y,size=3,color='#edf5ec') {
  c.font = 'bold ' + size + 'px monospace'
  c.fillStyle = color
  c.fillText(value,x,y)
}
function rect(c,x,y,w,h,fill) {
  c.fillStyle=fill
  c.fillRect(x,y,w,h)
}
function circle(c,x,y,r,fill) {
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fillStyle=fill
  c.fill()
}
function trace(c,points,color) {
  c.strokeStyle=color
  c.lineWidth=.6
  c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.stroke()
}
function mount(c,x,y) {
  circle(c,x,y,6.1,'#bcc5af')
  circle(c,x,y,4.9,'#dfdfce')
  circle(c,x,y,3.2,'#25313a')
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    circle(c,x+4.9*Math.cos(a),y+4.9*Math.sin(a),.52,'#8b9384')
  }
}
function carrier(c) {
  const coat=c.createLinearGradient(0,0,width,height)
  coat.addColorStop(0,'#26804e')
  coat.addColorStop(.55,'#086538')
  coat.addColorStop(1,'#064328')
  rect(c,0,0,width,height,coat)
  for(let i=0;i<31;i++){
    const y=13+(i*7)%154
    const x=20+(i*31)%172
    trace(c,[[x,y],[x+10,y],[x+17,y+7],[Math.min(x+51,246),y+7]],'#65b27375')
    circle(c,x,y,.85,'#c4ad72')
  }
  for(const [x,y] of [[8,8],[242,8],[8,172],[242,172]]) mount(c,x,y)
  text(c,'KNOB 36',1,29,3.3)
  text(c,'SCL   SDA',53,6,3.5)
  text(c,'NKP_ONE',58,21,6)
  text(c,'PRINCE BOT',59,26,3)
  const labels=[['A1 34','A0 39'],['A3 35','A2 32'],['A5 33','A4 25'],['A7 26','A6 27']]
  labels.forEach(([a,b],i)=>{
    text(c,a,4,56+i*24)
    text(c,b,34,56+i*24)
  })
  text(c,'A8 13',32,155)
  for (let i=0;i<4;i++) text(c,'S'+(i+1)+' IO'+[23,19,18,5][i],219,57+i*4,3.1)
  text(c,'IO15 SW1',215,119)
  text(c,'M1    M2    − POWER +',138,172,4)
  text(c,'PWR',18,174)
}
function socket(x,y){
  part(x-5.7,y-7,11.4,14,5,'#e2dfc9','#989e8d',(c,w,h)=>{
    rect(c,.7,.8,w-1.4,h-1.6,'#767e70')
    rect(c,1.5,1.5,w-3,h-3,'#d7d9c8')
    rect(c,2.3,2.3,w-4.6,h-4.6,'#aeb4a3')
    for(const cy of [3.4,7,10.6]){
      rect(c,w/2-1.25,cy-.8,2.5,1.6,'#5d655b')
      rect(c,w/2-.65,cy-.45,1.3,.9,'#292f2c')
    }
  })
}
for(const y of [44,68,92,116]) for(const x of [13,43])socket(x,y)
socket(43,144)
socket(61,11)
socket(77,11)
part(21,1,28,23,4,'linear-gradient(145deg,#d0d0c0,#848a7e 65%,#686e65)','#626a62')
part(26,0,18,18,11,'#272a28','#111513',(c)=>{
  for(let a=0;a<14;a++){
    const r=a*Math.PI/7
    trace(c,[[9+7*Math.cos(r),9+7*Math.sin(r)],[9+8.5*Math.cos(r),9+8.5*Math.sin(r)]],'#777b72')
  }
  circle(c,9,9,6.4,'#222725')
  trace(c,[[9,9],[5,3]],'#d0cbb4')
},6,'round')

// Exposed development module with RF can, antenna, header solder and USB connector.
part(59,30,66,138,3,'#1e292b','#151b1b',(c,w)=>{
  text(c,'ESP32 Dev Module',8,124,4)
  text(c,'EN',6,132,3)
  text(c,'BOOT',48,132,3)
  for (let i=0;i<15;i++)for(const x of [3,w-3]){
    circle(c,x,30+i*5.4,1.7,'#bead70')
    circle(c,x,30+i*5.4,.82,'#4d5250')
  }
},5)
part(70,33,44,18,1,'#343731','#30302a',(c)=>{
  for(let i=0;i<6;i++)trace(c,[[3+i*6,15],[3+i*6,3],[6+i*6,3],[6+i*6,15],[9+i*6,15]],'#d9bc78')
},8)
part(69,53,46,48,2.8,'#b9c4c1','#949f9c',(c,w,h)=>{
  const silver=c.createLinearGradient(0,0,w,h)
  silver.addColorStop(0,'#edf1e9')
  silver.addColorStop(.4,'#a8b4b2')
  silver.addColorStop(.58,'#cfd9d4')
  silver.addColorStop(1,'#9ea8a6')
  rect(c,0,0,w,h,silver)
  text(c,'ESPRESSIF',5,12,5,'#46504f')
  text(c,'ESP32-WROOM',4,22,4.5,'#404b4a')
  text(c,'Wi-Fi + BT',5,29,3.6,'#626c69')
  text(c,'CE',5,41,6,'#46504f')
},8)
part(83,113,16,16,2,'#24272b','#17191b',(c)=>text(c,'USB',4,10,4,'#82908a'),8)
part(73,138,7,8,2,'#9daba6','#6a716e',(c)=>circle(c,3.5,4,2.6,'#282c30'),8)
part(105,138,7,8,2,'#9daba6','#6a716e',(c)=>circle(c,3.5,4,2.6,'#282c30'),8)
part(82,151,20,21,6,'#c1c9c9','#747f81',(c)=>rect(c,3,17,14,3,'#353d41'),8)

// Display glass and carrier, motor driver, servo header and screw terminals.
part(139,-1,71,73,3,'linear-gradient(145deg,#21638a,#123f60 56%,#0b304b)','#092c42',(c,w,h)=>{
  for(const [x,y] of [[4,4],[w-4,4],[4,h-4],[w-4,h-4]])circle(c,x,y,2.4,'#c7baa0')
  for(let i=0;i<4;i++)circle(c,25+i*7,5,1.3,'#bcc6c6')
  text(c,'GND VCC SCL SDA',17,11,3)
},4)
part(140,13,69,44,4,'linear-gradient(145deg,#242a4a,#151d37 48%,#10182d 78%,#273352)','#0b1725',(c,w,h)=>{
  const glass=c.createLinearGradient(0,0,w,h)
  glass.addColorStop(0,'#273354')
  glass.addColorStop(.32,'#18233b')
  glass.addColorStop(.7,'#111a30')
  glass.addColorStop(1,'#080f20')
  rect(c,2,2,w-4,h-4,glass)
  c.strokeStyle='#89b9c433'
  c.lineWidth=1
  c.beginPath()
  c.moveTo(5,5)
  c.lineTo(w-7,5)
  c.stroke()
},6)
part(151,58,25,12,2,'linear-gradient(180deg,#bd8d45,#74502b)','#583f25',undefined,6)
part(143,76,49,58,4,'linear-gradient(145deg,#1d3940,#12272f 58%,#0b1b22)','#08171d',(c,w,h)=>{
  trace(c,[[4,8],[15,8],[18,13],[37,13],[42,8]],'#638d7b')
  trace(c,[[7,46],[14,46],[19,40],[36,40],[43,48]],'#638d7b')
  for(let i=0;i<8;i++)for(const x of [3,w-3])circle(c,x,4+i*6.7,1.6,'#d0c5aa')
  rect(c,5,15,12,17,'#171c21')
  rect(c,6,16,10,14,'#252c31')
  rect(c,32,15,12,17,'#171c21')
  rect(c,33,16,10,14,'#252c31')
  rect(c,19,17,11,17,'#080e12')
  rect(c,20,18,9,15,'#252c2e')
  for(const [x,y] of [[9,8],[36,8],[9,39],[37,39]]){
    rect(c,x,y,5,5,'#d9a64c')
    rect(c,x+1,y+1,3,3,'#f3d37e')
  }
  for(let i=0;i<7;i++){
    rect(c,20+i*1.5,37,1,.8,'#d8cba8')
    rect(c,20+i*1.5,13,1,.8,'#d8cba8')
  }
  text(c,'MOTOR',15,49,3,'#d7dfd1')
},4)
for(let col=0;col<3;col++)for(let row=0;row<4;row++){
  const x=228+col*7,y=29+row*7
  part(x-3,y-3,6,6,3,['#dda62c','#bf463d','#222931'][col],'#38392d')
  part(x-.9,y-.9,1.8,1.8,4,'#d9c080','#95815a',undefined,5)
}
part(214,82,30,30,7,'linear-gradient(145deg,#272b2c,#111517)','#0a0e10',(c,w,h)=>{
  circle(c,w/2,h/2,12,'#111517')
  circle(c,w/2,h/2,10.5,'#8f2427')
},2,'round')
part(218,86,22,22,13,'linear-gradient(145deg,#ff6961 0%,#ed302d 48%,#b81720 100%)','#8c1119',(c,w,h)=>{
  const sheen=c.createLinearGradient(1,1,w-2,h-2)
  sheen.addColorStop(0,'#ffffff42')
  sheen.addColorStop(.38,'#ffffff0a')
  sheen.addColorStop(1,'#56080e35')
  circle(c,w/2,h/2,w*.43,sheen)
},7,'round')
part(230,129,13,26,6,'#a6a9a5','#626965',(c)=>rect(c,3,3,7,14,'#25292a'))
for(let i=0;i<6;i++){
  part(136.5+i*13,149,13,18,8,'#86bc87','#4a7855',(c)=>{
    circle(c,6.5,9,4.4,'#375948')
    circle(c,6.5,9,3.8,'#d4d7c8')
    circle(c,6.5,9,2.8,'#9aa499')
    trace(c,[[4,11],[9,7]],'#555e5b')
  })
}
part(129,130,13,13,11,'linear-gradient(145deg,#656a68,#2a3030 55%,#191e20)','#171c1e',(c,w,h)=>{
  circle(c,w/2,h/2,4.5,'#a6aaa1')
  circle(c,w/2,h/2,3.3,'#d0d1c6')
  text(c,'220',3,8,2.6,'#303738')
},4,'round')
part(198,130,13,13,11,'linear-gradient(145deg,#594253,#2d2231 60%,#1d1921)','#19151c',(c,w,h)=>{
  circle(c,w/2,h/2,4.3,'#b5b6aa')
  circle(c,w/2,h/2,3.1,'#e0dfd1')
  text(c,'25V',3,8,2.5,'#424347')
},4,'round')
part(27,164,6,6,2,'#b62d31','#70232b',undefined,2,'round')

function renderPart(c,p) {
  c.save()
  if(p.shape==='round'){
    c.beginPath()
    c.ellipse(p.w/2,p.h/2,p.w/2,p.h/2,0,0,Math.PI*2)
    c.clip()
  }
  rect(c,0,0,p.w,p.h,p.top)
  p.detail?.(c,p.w,p.h)
  c.restore()
}
export function drawNkp(canvas,flat=false) {
  canvas.width=flat?750:620
  canvas.height=flat?540:460
  const c=canvas.getContext('2d')
  if(flat)c.scale(3,3)
  else {
    c.translate(310,230)
    c.rotate(-.17)
    c.scale(1.92,1.67)
    c.translate(-width/2,-height/2)
  }
  carrier(c)
  for(const p of parts){
    c.save()
    c.translate(p.x,p.y)
    renderPart(c,p)
    c.restore()
  }
}

export function drawNkpV2(canvas, flat = false) {
  canvas.width = flat ? 750 : 620
  canvas.height = flat ? 540 : 460
  const c = canvas.getContext('2d')
  c.save()
  if (flat) c.scale(3, 3)
  else {
    c.translate(310, 230)
    c.rotate(-.17)
    c.scale(1.92, 1.67)
    c.translate(-width / 2, -height / 2)
  }

  // Royal blue carrier PCB matching NKP_V2.jpg
  const coat = c.createLinearGradient(0, 0, width, height)
  coat.addColorStop(0, '#2265c8')
  coat.addColorStop(.55, '#1550a8')
  coat.addColorStop(1, '#0d3679')
  rect(c, 0, 0, width, height, coat)
  for (let i = 0; i < 28; i++) {
    const y = 14 + (i * 7) % 150
    const x = 38 + (i * 29) % 165
    trace(c, [[x, y], [x + 12, y], [x + 19, y + 6], [Math.min(x + 48, 224), y + 6]], '#6aa6ff55')
    circle(c, x, y, .8, '#d4c382')
  }
  for (const [x, y] of [[8, 8], [242, 8], [8, 172], [242, 172]]) mount(c, x, y)

  // Left dual columns of white JST 2.0 sockets
  const drawJst = (x, y) => {
    rect(c, x - 6.2, y - 7.5, 12.4, 15, '#e8e8e2')
    rect(c, x - 4.8, y - 6.1, 9.6, 12.2, '#cfd3ce')
    for (const dy of [-3.6, 0, 3.6]) rect(c, x - 1.4, y + dy - .8, 2.8, 1.6, '#434b4d')
  }
  for (const y of [31, 50, 69, 88, 107, 126, 145]) drawJst(14, y)
  for (const y of [31, 50, 69, 88, 107, 126, 145]) drawJst(35, y)
  // Bottom-left tactile SW OK button (IO13)
  rect(c, 18, 157, 14, 14, '#c7cbd1')
  circle(c, 25, 164, 4.4, '#1b2026')
  circle(c, 25, 164, 3.1, '#2f3740')

  // Center-left black ESP32 DevKit module with USB-C at bottom
  rect(c, 55, 22, 66, 134, '#1b2025')
  for (let i = 0; i < 15; i++) {
    for (const px of [58, 118]) {
      circle(c, px, 27 + i * 7.8, 1.6, '#d3b66f')
      circle(c, px, 27 + i * 7.8, .75, '#3b4144')
    }
  }
  const shield = c.createLinearGradient(65, 34, 111, 82)
  shield.addColorStop(0, '#eef1ee')
  shield.addColorStop(.45, '#b6bebc')
  shield.addColorStop(1, '#8f9897')
  rect(c, 65, 34, 46, 48, shield)
  text(c, 'ESP32', 74, 52, 6.5, '#3c4647')
  text(c, 'WROOM', 73, 62, 5.2, '#4c5758')
  rect(c, 81, 96, 14, 16, '#101418')
  rect(c, 64, 134, 8, 8, '#adb5b8')
  circle(c, 68, 138, 2.3, '#23272c')
  rect(c, 104, 134, 8, 8, '#adb5b8')
  circle(c, 108, 138, 2.3, '#23272c')
  rect(c, 77, 137, 22, 22, '#cfd6db')
  rect(c, 80, 151, 16, 6, '#394248')

  // Top-right 5-channel Servo header above OLED
  for (let i = 0; i < 5; i++) {
    const sx = 149 + i * 9.5
    rect(c, sx - 2.6, 5, 5.2, 4.5, '#d6a42b')
    rect(c, sx - 2.6, 9.5, 5.2, 4.5, '#c23f3c')
    rect(c, sx - 2.6, 14, 5.2, 4.5, '#1f252c')
  }

  // Blue 0.96" OLED display module
  rect(c, 134, 24, 70, 68, '#175498')
  for (const [hx, hy] of [[138, 28], [200, 28], [138, 88], [200, 88]]) circle(c, hx, hy, 2.6, '#d8d5c2')
  rect(c, 136, 36, 66, 43, '#0f1b38')
  rect(c, 139, 39, 60, 37, '#1d2d66')
  rect(c, 155, 80, 28, 10, '#a37238')

  // Right-edge 8-pin green motor terminal block (M4..M1) + 8 direction LEDs
  for (let i = 0; i < 8; i++) {
    const ly = 24 + i * 14.5
    circle(c, 217, ly + 4, 3.2, '#c8d6e4')
    circle(c, 217, ly + 4, 2.1, '#eef5fc')
    rect(c, 226, ly - 3, 21, 14.5, '#3b9b53')
    rect(c, 228, ly - 1.5, 17, 11.5, '#2b7d40')
    circle(c, 236.5, ly + 4.2, 3.7, '#d8ded6')
    trace(c, [[234, ly + 4.2], [239, ly + 4.2]], '#47524c')
  }

  // Silver electrolytic capacitors
  for (const [cx, cy, r] of [[190, 108, 9], [181, 131, 9.5], [132, 154, 7]]) {
    circle(c, cx, cy, r, '#c7cfd6')
    circle(c, cx, cy, r * .78, '#dfe5eb')
    trace(c, [[cx - r * .5, cy], [cx + r * .5, cy]], '#7b8792')
  }

  // Bottom-right silver slide power switch + 2-pin green POWER IN terminal
  rect(c, 161, 152, 34, 18, '#d2d8dd')
  rect(c, 174, 158, 9, 17, '#21262c')
  for (let i = 0; i < 2; i++) {
    const px = 207 + i * 16
    rect(c, px, 152, 16, 20, '#3b9b53')
    circle(c, px + 8, 162, 4.2, '#d8ded6')
    trace(c, [[px + 5, 162], [px + 11, 162]], '#47524c')
  }

  text(c, 'NKP_V2', 135, 149, 7.5, '#eef5ff')
  text(c, 'SW', 33, 173, 4.2, '#dbeafe')
  text(c, 'M1-M4', 206, 142, 4.2, '#dbeafe')
  c.restore()
}

export function drawBoardPreview(canvas, board, flat = false) {
  if (board?.id === 'nkp_v2') return drawNkpV2(canvas, flat)
  return drawNkp(canvas, flat)
}
