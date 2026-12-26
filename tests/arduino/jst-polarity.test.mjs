import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { createLabWires } from '../../lab-wires.js'

const RED = 'ef4444'
const WHITE = 'f1f5f9'
const BLACK = '1e293b'

const socket = (pos, exitDir, rowAxis, pinPitch) => ({
  pos: new THREE.Vector3(...pos),
  exitDir: new THREE.Vector3(...exitDir),
  rowAxis: new THREE.Vector3(...rowAxis),
  sideEntry: exitDir[2] === 0,
  pinPitch,
  scale: 1,
})

// Which side of the row axis each strand starts and ends on.
function strandSides(from, to, points = []) {
  const scene = new THREE.Scene()
  const wires = createLabWires(scene)
  const ends = { a: from, b: to }
  wires.update([{ a: 'a', b: 'b', kind: 'jst', points }], null, name => ends[name], null, new Set())
  const sides = {}
  scene.traverse(node => {
    if (node.geometry?.type !== 'TubeGeometry') return
    const { path } = node.geometry.parameters
    const side = (point, end) => Math.sign(Math.round(point.clone().sub(end.pos).dot(end.rowAxis) * 100))
    sides[node.material.color.getHexString()] = [side(path.getPoint(0), from), side(path.getPoint(1), to)]
  })
  wires.dispose()
  return sides
}

test('JST strands keep red on VCC and black on GND at both ends, whatever the route', () => {
  const board = socket([0, 0, 20], [0, 0, 1], [0, 1, 0], 5.4)
  const modules = {
    'socket up': [[0, 1, 0], [1, 0, 0]],
    'socket down': [[0, -1, 0], [-1, 0, 0]],
    'socket left': [[-1, 0, 0], [0, 1, 0]],
    'module turned half way': [[1, 0, 0], [0, -1, 0]],
  }
  for (const [label, [exitDir, rowAxis]] of Object.entries(modules)) {
    for (const [x, y] of [[-200, 0], [200, 30], [-150, -180], [40, 220]]) {
      for (const points of [[], [{ x: x / 2, y: 90 }, { x, y: 90 }]]) {
        const module = socket([x, y, 6], exitDir, rowAxis, 2)
        for (const [from, to] of [[board, module], [module, board]]) {
          assert.deepEqual(
            strandSides(from, to, points),
            { [RED]: [1, 1], [WHITE]: [0, 0], [BLACK]: [-1, -1] },
            `${label} at ${x}, ${y}`,
          )
        }
      }
    }
  }
})
