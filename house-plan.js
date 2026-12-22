export const size = 20
export const floors = { grass:'หญ้า', wood:'พื้นไม้', tile:'กระเบื้อง', stone:'ทางเดิน', water:'สระน้ำ' }
export const items = { wall:'ผนัง', door:'ประตู', window:'หน้าต่าง', tree:'ต้นไม้', shrub:'พุ่มไม้', plant:'ไม้กระถาง', sofa:'โซฟา', chair:'เก้าอี้', table:'โต๊ะ', bed:'เตียง', rug:'พรม', car:'รถยนต์', television:'ทีวี', lamp:'โคมไฟ', fan:'พัดลม' }
export const devices = {
  board:['board','NKP_ONE'], led:['lamp','หลอดไฟ LED'], servo:['door','ประตู Servo'],
  mini_fan:['fan','พัดลม'], relay01:['device','Relay RM01'], buzzer:['device','Buzzer'],
  ldr01:['device','LDR01'], dht11:['device','DHT11'], sensor:['device','DHT22'],
  ir_sensor:['device','IR Sensor'], ultrasonic:['device','HC-SR04'], switch:['device','สวิตช์'],
  soil01:['device','Soil01'], water_pump:['device','ปั๊มน้ำ'], dc_motor:['device','มอเตอร์'],
  line_sensor:['line_sensor','แถบจับเส้น 5-CH'], color_sensor:['color_sensor','เซนเซอร์สี RGB'],
  imu_sensor:['imu_sensor','ไจโร IMU'],
}
const validColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
export const emptyPlan = () => Array.from({length:size*size},() => ({
  floor:null,item:null,color:'#f5dec0',turn:0,unitId:null
}))

// Persist only occupied cells. Bind by id and type so an imported layout cannot
// silently attach to a different component that reused the same number.
export function packPlan(plan,units) {
  const types = new Map(units.map(u => [u.id,u.type]))
  const rows = []
  plan.forEach((c,i) => {
    if (c.floor || c.item) rows.push([i,c.floor,c.item,c.color,c.turn,c.unitId,types.get(c.unitId) ?? null])
  })
  return rows
}

export function readPlan(rows,units) {
  const plan = emptyPlan()
  const seen = new Set()
  if (!Array.isArray(rows)) return plan
  for (const row of rows.slice(0,400)) {
    if (!Array.isArray(row)) continue
    const [i,floor,item,color,turn,id,type] = row
    if (!Number.isInteger(i) || i<0 || i>=400) continue
    const c = plan[i]
    if (typeof floor==='string' && Object.hasOwn(floors,floor)) c.floor = floor
    if (c.item || !validColor(color)) continue
    c.turn = Number.isInteger(turn) ? turn & 3 : 0
    c.color = color
    if (id == null) {
      if (typeof item==='string' && Object.hasOwn(items,item)) c.item = item
    } else if (Number.isSafeInteger(id) && !seen.has(id) && typeof type === 'string' && Object.hasOwn(devices,type) &&
      units.some(u => u.id === id && u.type === type)) {
      seen.add(id)
      c.item = devices[type][0]
      c.unitId = id
    }
  }
  return plan
}

export function removeItem(cell) {
  cell.item = null
  cell.unitId = null
  cell.turn = 0
}

export function install(plan,index,unit,turn,color) {
  const dest = plan[index]
  if (!dest || !Object.hasOwn(devices,unit.type)) return false
  const item = devices[unit.type][0]
  if (dest.item && dest.unitId !== unit.id && (dest.unitId != null || dest.item !== item)) return false
  const prev = plan.find(c => c.unitId === unit.id)
  if (prev) removeItem(prev)
  Object.assign(dest,{item,unitId:unit.id,turn,color})
  return true
}

export function examplePlan() {
  const plan = emptyPlan()
  const at = (x,z) => plan[z*size+x]
  const put = (x,z,item,turn=0,color='#f3ddbc') => Object.assign(at(x,z), {item,turn,color})
  for (let x=0;x<20;x++) for (let z=0;z<20;z++) {
    const inside = x>=3 && x<=15 && z>=3 && z<=12
    at(x,z).floor = inside ? (x>=11 && z<8?'tile':'wood') :
      (x>=13 && x<=17 && z>=14 && z<=17 ? 'water' :
      ((x>=8 && x<=9 && z>12) || (x>=2 && x<=5 && z>13) ? 'stone':'grass'))
  }
  for(let x=3;x<=15;x++) {
    put(x,3,[5,6,12,13].includes(x)?'window':'wall')
    put(x,12,x===8?'door':[5,6,13,14].includes(x)?'window':'wall')
    if(x>10 && x!==12) put(x,8,'wall',0,'#78aeb8')
  }
  for(let z=4;z<12;z++) {
    for (const x of [3,15]) put(x,z,z===6||z===10?'window':'wall',1)
    if(z!==7 && z!==10) put(10,z,'wall',1,'#78aeb8')
  }
  for(const [x,z] of [[1,2],[1,8],[17,2],[18,6],[18,12],[11,16],[6,17]]) put(x,z,'tree')
  for(const [x,z] of [[1,3],[2,9],[16,8],[17,9],[7,14],[10,14],[10,15],[12,17]]) put(x,z,'shrub')
  for(const [x,z] of [[4,4],[9,11],[14,9],[11,4]]) put(x,z,'plant')
  put(6,5,'television'); put(6,8,'sofa',2,'#28a697'); put(6,7,'rug',0,'#ee9a59')
  put(5,8,'lamp'); put(8,6,'fan'); put(12,5,'bed',0,'#6796c2')
  put(13,10,'table'); put(12,10,'chair',1); put(14,10,'chair',3)
  put(3,16,'car',0,'#ee7657')
  return plan
}
