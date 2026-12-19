// Pure data model, drag-to-draw geometry helpers, and starter house templates
// for the standalone Smart House Designer & Live Circuit Simulator.

export const HOUSE_GRID_SIZE = 16 // 16x16 spacious architectural cells
export const HOUSE_CELL_SIZE = 40 // 40 units per cell -> 640x640 total lot
export const HOUSE_WALL_HEIGHT = 112

export const FLOOR_TOOLS = [
  { id: 'floor_wood', label: 'ไม้', icon: '🪵', color: '#b7834e', title: 'ปูพื้นไม้ (ลากคลุมได้)' },
  { id: 'floor_tile', label: 'กระเบื้อง', icon: '⬜', color: '#cbd5e1', title: 'ปูพื้นกระเบื้อง (ลากคลุมได้)' },
  { id: 'floor_grass', label: 'หญ้า', icon: '🌿', color: '#4ea347', title: 'ปูสนามหญ้า (ลากคลุมได้)' },
]

export const STRUCTURE_TOOLS = [
  { id: 'wall', label: 'ผนัง', icon: '🧱', color: '#e2d9cb', title: 'ผนังบ้าน (ลากเป็นเส้นตรงได้)' },
  { id: 'window', label: 'กระจก', icon: '🪟', color: '#7dd3fc', title: 'ผนังกระจก (ลากเป็นเส้นตรงได้)' },
  { id: 'door', label: 'ประตู', icon: '🚪', color: '#c08457', title: 'ประตูอัตโนมัติ (เชื่อม Servo)' },
]

export const FIXTURE_TOOLS = [
  { id: 'lamp', label: 'โคมไฟ', icon: '💡', color: '#facc15', title: 'โคมไฟห้อง (เชื่อม LED / Relay)' },
  { id: 'fan', label: 'พัดลม', icon: '🌀', color: '#38bdf8', title: 'พัดลมห้อง (เชื่อม Fan / Motor)' },
  { id: 'alarm', label: 'กันขโมย', icon: '🚨', color: '#ef4444', title: 'สัญญาณกันขโมย (เชื่อม Buzzer)' },
  { id: 'garden', label: 'แปลงผัก', icon: '🪴', color: '#22c55e', title: 'แปลงต้นไม้รดน้ำ (เชื่อม Water Pump)' },
]

export const ALL_CELL_TOOLS = new Set([
  ...FLOOR_TOOLS.map(t => t.id),
  ...STRUCTURE_TOOLS.map(t => t.id),
  ...FIXTURE_TOOLS.map(t => t.id),
])

export function cellKey(cx, cy) {
  return `${cx},${cy}`
}

export function isValidCell(cx, cy) {
  return Number.isInteger(cx) && Number.isInteger(cy) &&
    cx >= 0 && cx < HOUSE_GRID_SIZE &&
    cy >= 0 && cy < HOUSE_GRID_SIZE
}

export function cellToWorld(cx, cy) {
  const half = (HOUSE_GRID_SIZE * HOUSE_CELL_SIZE) / 2
  return {
    x: (cx + 0.5) * HOUSE_CELL_SIZE - half,
    y: (cy + 0.5) * HOUSE_CELL_SIZE - half,
  }
}

export function worldToCell(wx, wy) {
  const half = (HOUSE_GRID_SIZE * HOUSE_CELL_SIZE) / 2
  const cx = Math.floor((wx + half) / HOUSE_CELL_SIZE)
  const cy = Math.floor((wy + half) / HOUSE_CELL_SIZE)
  return isValidCell(cx, cy) ? { cx, cy } : null
}

/**
 * Orthogonal line cells for smooth drag-drawing walls/windows without gaps.
 */
export function lineCells(a, b) {
  if (!a || !b) return []
  const dx = b.cx - a.cx
  const dy = b.cy - a.cy
  const cells = []
  if (Math.abs(dx) >= Math.abs(dy)) {
    const step = dx >= 0 ? 1 : -1
    for (let x = a.cx; x !== b.cx + step; x += step) {
      if (isValidCell(x, a.cy)) cells.push({ cx: x, cy: a.cy })
    }
  } else {
    const step = dy >= 0 ? 1 : -1
    for (let y = a.cy; y !== b.cy + step; y += step) {
      if (isValidCell(a.cx, y)) cells.push({ cx: a.cx, cy: y })
    }
  }
  return cells
}

/**
 * Filled rectangle cells for fast drag-painting floors & yards.
 */
export function rectCells(a, b) {
  if (!a || !b) return []
  const minX = Math.max(0, Math.min(a.cx, b.cx))
  const maxX = Math.min(HOUSE_GRID_SIZE - 1, Math.max(a.cx, b.cx))
  const minY = Math.max(0, Math.min(a.cy, b.cy))
  const maxY = Math.min(HOUSE_GRID_SIZE - 1, Math.max(a.cy, b.cy))
  const cells = []
  for (let cx = minX; cx <= maxX; cx++) {
    for (let cy = minY; cy <= maxY; cy++) {
      cells.push({ cx, cy })
    }
  }
  return cells
}

export function createEmptyHouseState() {
  return {
    floors: {},     // "cx,cy" -> 'floor_wood' | 'floor_tile' | 'floor_grass'
    structures: {}, // "cx,cy" -> 'wall' | 'window' | 'door'
    fixtures: {},   // "cx,cy" -> 'lamp' | 'fan' | 'alarm' | 'garden'
  }
}

export function cloneHouseState(state) {
  return {
    floors: { ...(state?.floors ?? {}) },
    structures: { ...(state?.structures ?? {}) },
    fixtures: { ...(state?.fixtures ?? {}) },
  }
}

export function buildHouseTemplate(kind = 'studio') {
  const state = createEmptyHouseState()
  const setFloor = (x1, y1, x2, y2, type) => {
    for (let x = x1; x <= x2; x++) {
      for (let y = y1; y <= y2; y++) {
        if (isValidCell(x, y)) state.floors[cellKey(x, y)] = type
      }
    }
  }
  const setWallBox = (x1, y1, x2, y2, wallType = 'wall') => {
    for (let x = x1; x <= x2; x++) {
      state.structures[cellKey(x, y1)] = wallType
      state.structures[cellKey(x, y2)] = wallType
    }
    for (let y = y1; y <= y2; y++) {
      state.structures[cellKey(x1, y)] = wallType
      state.structures[cellKey(x2, y)] = wallType
    }
  }

  // Subtle green front lawn across bottom rows
  setFloor(1, 1, 14, 14, 'floor_grass')

  if (kind === 'greenhouse') {
    setFloor(3, 4, 12, 12, 'floor_tile')
    setWallBox(3, 4, 12, 12, 'window')
    // Door at front center
    state.structures[cellKey(7, 4)] = 'door'
    state.structures[cellKey(8, 4)] = 'door'
    // Corner pillars
    for (const [x, y] of [[3, 4], [12, 4], [3, 12], [12, 12]]) {
      state.structures[cellKey(x, y)] = 'wall'
    }
    // Smart farm fixtures inside
    state.fixtures[cellKey(5, 8)] = 'garden'
    state.fixtures[cellKey(10, 8)] = 'garden'
    state.fixtures[cellKey(7, 10)] = 'lamp'
    state.fixtures[cellKey(8, 10)] = 'fan'
    return state
  }

  if (kind === 'two_room') {
    setFloor(2, 4, 13, 12, 'floor_wood')
    setFloor(8, 4, 13, 12, 'floor_tile')
    setWallBox(2, 4, 13, 12, 'wall')
    // Interior divider wall with doorway
    for (let y = 5; y <= 11; y++) {
      if (y !== 7) state.structures[cellKey(8, y)] = 'wall'
    }
    // Windows
    for (const [x, y] of [[4, 12], [5, 12], [10, 12], [11, 12], [2, 7], [2, 8], [13, 7], [13, 8], [4, 4], [11, 4]]) {
      state.structures[cellKey(x, y)] = 'window'
    }
    // Automatic front door
    state.structures[cellKey(6, 4)] = 'door'
    // IoT fixtures in both rooms + yard
    state.fixtures[cellKey(5, 8)] = 'lamp'
    state.fixtures[cellKey(11, 8)] = 'lamp'
    state.fixtures[cellKey(4, 10)] = 'fan'
    state.fixtures[cellKey(10, 6)] = 'alarm'
    state.fixtures[cellKey(11, 2)] = 'garden'
    return state
  }

  // Default: spacious modern Smart Home (10x8 room + front yard)
  setFloor(3, 5, 12, 12, 'floor_wood')
  setFloor(6, 2, 9, 4, 'floor_tile') // Front porch walkway
  setWallBox(3, 5, 12, 12, 'wall')
  // Large bright windows
  for (const [x, y] of [[5, 12], [6, 12], [9, 12], [10, 12], [3, 8], [3, 9], [12, 8], [12, 9], [4, 5], [11, 5]]) {
    state.structures[cellKey(x, y)] = 'window'
  }
  // Front smart door
  state.structures[cellKey(7, 5)] = 'door'
  // Pre-placed Smart Home IoT devices ready to test with Lab circuit!
  state.fixtures[cellKey(7, 9)] = 'lamp'
  state.fixtures[cellKey(10, 9)] = 'fan'
  state.fixtures[cellKey(5, 7)] = 'alarm'
  state.fixtures[cellKey(4, 3)] = 'garden'
  return state
}
