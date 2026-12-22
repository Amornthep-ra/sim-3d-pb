import { floors, items, size } from './house-plan.js'

const x = i => i % size
const z = i => Math.floor(i / size)
const validIndex = i => Number.isInteger(i) && i >= 0 && i < size * size
const structure = cell => ['wall','window','door'].includes(cell.item)

export function shapeTool(tool) {
  return ['wall','room','fill','door','window','erase'].includes(tool) || Object.hasOwn(floors,tool)
}

function neighbours(i) {
  return [x(i) > 0 ? i-1 : -1, x(i) < size-1 ? i+1 : -1, i-size, i+size].filter(validIndex)
}

// A preview never mutates the saved layout. Apply a complete stroke as one edit.
export function drawShape(plan, tool, start, index, turn, color, floor = 'wood') {
  const cells = []
  const invalid = message => ({cells,valid:false,message,apply:()=>false})
  const valid = (message,edit,targetCells = cells) => ({cells,valid:true,message,apply() {
    for (const i of targetCells) edit(plan[i],i)
    return true
  }})
  if (!shapeTool(tool) || !validIndex(start) || !validIndex(index)) return invalid('เลือกภายในพื้นที่ 20 × 20 ช่อง')
  if (!Object.hasOwn(floors,floor)) floor = 'wood'

  if (tool === 'erase') {
    const left = Math.min(x(index),x(start)), top = Math.min(z(index),z(start))
    const right = Math.max(x(index),x(start)), bottom = Math.max(z(index),z(start))
    for (let row=top;row<=bottom;row++) for (let col=left;col<=right;col++) cells.push(row*size+col)
    const removableItems = cells.filter(i => plan[i].item && plan[i].unitId == null)
    const protectedUnits = new Set(cells.filter(i => plan[i].unitId != null).map(i => plan[i].unitId))
    const skipped = protectedUnits.size
    const skipMessage = skipped ? ` · ข้ามอุปกรณ์ที่เชื่อมวงจร ${skipped} ชิ้น (ถอดจากบ้านก่อนลบ)` : ''

    // First pass removes only loose objects, preserving every floor tile.
    if (removableItems.length) {
      return valid(`ลบวัตถุ ${removableItems.length} ชิ้น${skipMessage}`, cell => {
        cell.item = null
        cell.turn = 0
      }, removableItems)
    }

    // A circuit device is still an object. Never erase its floor as fallback.
    if (cells.some(i => plan[i].item)) {
      return invalid(`ไม่มีวัตถุที่ลบได้ในกรอบนี้${skipMessage}`)
    }

    // With no objects, restore decorative floors to grass consistently.
    const floorCells = cells.filter(i => plan[i].unitId == null && plan[i].floor && plan[i].floor !== 'grass')
    if (!floorCells.length) return invalid(`ไม่มีพื้นตกแต่งให้ลบในกรอบนี้${skipMessage}`)
    return valid(`คืนพื้นเป็นหญ้า ${floorCells.length} ช่อง${skipMessage}`, cell => {
      cell.floor = 'grass'
    }, floorCells)
  }

  if (tool === 'door' || tool === 'window') {
    cells.push(index)
    const wall = plan[index]
    if (wall.item !== 'wall' || wall.unitId != null) return invalid('เลือกช่องผนังสำหรับติดตั้ง'+items[tool])
    const links = neighbours(index).filter(i=>structure(plan[i]))
    const vertical = links.some(i=>x(i)===x(index))
    const horizontal = links.some(i=>z(i)===z(index))
    if (vertical && horizontal) return invalid('เลือกช่วงผนังตรงที่ไม่ใช่มุมห้อง')
    return valid('ติดตั้ง'+items[tool]+' บนผนัง',cell=>{
      cell.item = tool
      if (links.length) cell.turn = vertical ? 1 : 0
    })
  }

  if (tool === 'fill') {
    cells.push(index)
    if (structure(plan[index])) return invalid('เลือกพื้นด้านในห้อง')
    // Doors and windows bound an enclosed room even when a door is open.
    const seen = new Set(cells)
    for (const i of cells) {
      const adjacent = neighbours(i)
      if (adjacent.length < 4) return invalid('ห้องยังไม่ปิดครบทุกด้าน')
      for (const n of adjacent) {
        if (seen.has(n) || structure(plan[n])) continue
        seen.add(n)
        cells.push(n)
      }
    }
    return valid('เติม'+floors[floor]+' · '+cells.length+' ช่อง',c=>{ c.floor=floor })
  }

  const dx = Math.abs(x(index)-x(start)), dz = Math.abs(z(index)-z(start))
  if (tool === 'wall') {
    const vertical = dz > dx
    const step = vertical ? size * Math.sign(z(index)-z(start)) : Math.sign(x(index)-x(start))
    for (let k=0;k<=Math.max(dx,dz);k++) cells.push(start+k*step)
    if (cells.some(i=>plan[i].item && !structure(plan[i]))) return invalid('มีสิ่งของขวางแนวผนัง')
    return valid('ผนัง · '+cells.length+' ช่อง', cell=>{
      if (!cell.item) Object.assign(cell,{item:'wall',color,turn:cells.length===1 ? turn : Number(vertical)})
    })
  }

  const left = Math.min(x(index),x(start)), top = Math.min(z(index),z(start))
  for (let row=top;row<=top+dz;row++) {
    for (let col=left;col<=left+dx;col++) cells.push(row*size+col)
  }
  const dimensions = (dx+1)+' × '+(dz+1)+' ช่อง'
  if (tool !== 'room') return valid(floors[tool]+' · '+dimensions,cell=>{cell.floor=tool})
  if (dx<2 || dz<2) return invalid(dimensions+' · ลากให้ได้อย่างน้อย 3 × 3 ช่อง')
  const side = i=>x(i)===left || x(i)===left+dx
  const border = i=>side(i) || z(i)===top || z(i)===top+dz
  if (cells.some(i=>border(i) && plan[i].item && !structure(plan[i]))) return invalid('มีสิ่งของขวางขอบห้อง')
  return valid('ห้อง · '+dimensions+' · '+floors[floor],(cell,i)=>{
    if (border(i) && !cell.item) Object.assign(cell,{item:'wall',turn:Number(side(i)),color})
    if (!structure(cell) || !cell.floor) cell.floor=floor
  })
}
