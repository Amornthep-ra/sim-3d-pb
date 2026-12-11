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
function carrier(c,rear=false) {
  const coat=c.createLinearGradient(0,0,width,height)
  coat.addColorStop(0,rear?'#186445':'#26804e')
  coat.addColorStop(.55,rear?'#0b5138':'#086538')
  coat.addColorStop(1,'#064328')
  rect(c,0,0,width,height,coat)
  for(let i=0;i<31;i++){
    const y=13+(i*7)%154
    const x=20+(i*31)%172
    trace(c,[[x,y],[x+10,y],[x+17,y+7],[Math.min(x+51,246),y+7]],'#65b27375')
    circle(c,x,y,.85,'#c4ad72')
  }
  for(const [x,y] of [[8,8],[242,8],[8,172],[242,172]]) mount(c,x,y)
  if(rear){
    text(c,'NKP_ONE',85,87,10)
    text(c,'PrinceBot',94,97,5)
    for(let i=0;i<15;i++)for(const x of [width-62,width-122])circle(c,x,60+i*5.4,1.2,'#b9b9a9')
    return
  }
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
    rect(c,1.4,1.5,w-2.8,h-3,'#8f9784')
    rect(c,2.4,2.3,w-4.8,h-4.6,'#ced0bd')
    for(const cy of [3.4,7,10.6])rect(c,w/2-1,cy-.5,2,1.1,'#737966')
  })
}
for(const y of [44,68,92,116]) for(const x of [13,43])socket(x,y)
socket(43,144)
socket(61,11)
socket(77,11)
part(21,1,28,23,4,'#b1b1a2','#6d756e')
part(26,0,18,18,11,'#272a28','#111513',(c)=>{
  for(let a=0;a<14;a++){
    const r=a*Math.PI/7
    trace(c,[[9+7*Math.cos(r),9+7*Math.sin(r)],[9+8.5*Math.cos(r),9+8.5*Math.sin(r)]],'#66685b')
  }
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
part(139,-1,71,73,2,'#184665','#11364d',(c,w,h)=>{
  for(const [x,y] of [[4,4],[w-4,4],[4,h-4],[w-4,h-4]])circle(c,x,y,2.4,'#c7baa0')
  for(let i=0;i<4;i++)circle(c,25+i*7,5,1.3,'#bcc6c6')
  text(c,'GND VDD SCK SDA',18,11,3)
},4)
part(140,13,69,44,3,'#0d171f','#222a30',(c,w,h)=>{
  const glass=c.createLinearGradient(0,0,w,h)
  glass.addColorStop(0,'#202e36')
  glass.addColorStop(.32,'#111b25')
  glass.addColorStop(1,'#071018')
  rect(c,2,2,w-4,h-4,glass)
},6)
part(151,58,25,12,1,'#8c622e','#765327',undefined,6)
part(143,76,49,58,3,'#a23837','#632323',(c,w,h)=>{
  for(let i=0;i<8;i++)for(const x of [3,w-3])circle(c,x,4+i*6.7,1.6,'#d0c5aa')
  for(let i=0;i<8;i++)for(const x of [15,31])rect(c,x,16+i*2,3,1,'#c7c6ad')
  rect(c,18,14,13,21,'#25292a')
  text(c,'DRIVER',17,45,3)
},4)
for(let col=0;col<3;col++)for(let row=0;row<4;row++){
  const x=228+col*7,y=29+row*7
  part(x-3,y-3,6,6,3,['#dda62c','#bf463d','#222931'][col],'#38392d')
  part(x-.9,y-.9,1.8,1.8,4,'#d9c080','#95815a',undefined,5)
}
part(215,83,28,28,7,'#191c20','#121418',(c,w)=>circle(c,w/2,w/2,11,'#303338'),2,'round')
part(230,129,13,26,6,'#a6a9a5','#626965',(c)=>rect(c,3,3,7,14,'#25292a'))
for(let i=0;i<6;i++){
  part(136.5+i*13,149,13,18,8,'#86bc87','#4a7855',(c)=>{
    circle(c,6.5,9,4.4,'#375948')
    circle(c,6.5,9,3.8,'#bbcac0')
    trace(c,[[4,11],[9,7]],'#555e5b')
  })
}
part(27,164,6,6,2,'#b62d31','#70232b',undefined,2,'round')

function texture(w,h,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=Math.ceil(w*3)
  canvas.height=Math.ceil(h*3)
  const c=canvas.getContext('2d')
  c.scale(canvas.width/w,canvas.height/h)
  draw(c,w,h)
  return canvas
}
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
export function buildNkp(model,board,{cuboid,face}) {
  const front=cuboid(model,{w:width,h:height,d:4,paint:'#11633c',edge:'#787545',rear:texture(width,height,c=>carrier(c,true))})
  front.append(texture(width,height,c=>carrier(c)))
  for(const p of parts){
    const x=p.x+p.w/2-width/2,y=p.y+p.h/2-height/2
    let surface
    if(p.shape==='round'){
      const sides=16,r=p.w/2
      for(let i=0;i<sides;i++){
        face(model,2*r*Math.tan(Math.PI/sides)+.25,p.d,
          `translate3d(${x}px,${y}px,${p.base+p.d/2}px) rotateZ(${i*360/sides}deg) translateY(${-r}px) rotateX(90deg) translate(-50%,-50%)`,p.edge)
      }
      surface=face(model,p.w,p.h,`translate3d(${x}px,${y}px,${p.base+p.d}px) translate(-50%,-50%)`,p.top)
      surface.style.borderRadius='50%'
    }else{
      surface=cuboid(model,{x,y,z:p.base+p.d/2,w:p.w,h:p.h,d:p.d,paint:p.top,edge:p.edge})
    }
    if(p.detail)surface.append(texture(p.w,p.h,c=>renderPart(c,p)))
  }
}
