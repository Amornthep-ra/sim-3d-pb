import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HOUSE_GRID_SIZE,
  HOUSE_CELL_SIZE,
  cellToWorld,
  worldToCell,
  lineCells,
  rectCells,
  buildHouseTemplate,
} from '../../house-design.js'

test('house cell coordinates round-trip cleanly across the 16x16 lot', () => {
  assert.equal(HOUSE_GRID_SIZE, 16)
  assert.equal(HOUSE_CELL_SIZE, 40)
  for (const [cx, cy] of [[0, 0], [7, 8], [15, 15]]) {
    const w = cellToWorld(cx, cy)
    assert.deepEqual(worldToCell(w.x, w.y), { cx, cy })
  }
  assert.equal(worldToCell(-5000, 0), null)
})

test('lineCells and rectCells generate contiguous drag-draw spans', () => {
  const row = lineCells({ cx: 2, cy: 5 }, { cx: 6, cy: 5 })
  assert.equal(row.length, 5)
  assert.deepEqual(row.map(c => c.cx), [2, 3, 4, 5, 6])

  const rect = rectCells({ cx: 3, cy: 3 }, { cx: 5, cy: 6 })
  assert.equal(rect.length, 3 * 4)
})

test('starter house templates include spacious floors, walls, doors, and IoT fixtures', () => {
  for (const kind of ['studio', 'two_room', 'greenhouse']) {
    const t = buildHouseTemplate(kind)
    assert.ok(Object.keys(t.floors).length >= 50)
    assert.ok(Object.keys(t.structures).length >= 20)
    assert.ok(Object.values(t.structures).includes('door'))
    assert.ok(Object.keys(t.fixtures).length >= 3)
  }
})
