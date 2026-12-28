import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { getBoardSockets } from '../../nkp-board.js'
import { buildLabModel } from '../../lab-models.js'
import { createLabWires } from '../../lab-wires.js'

// A canvas whose drawing calls do nothing.
const context = new Proxy({}, {
  get: (_, key) => key === 'measureText' ? text => ({ width: String(text).length * 10 })
    : /Gradient$/.test(String(key)) ? () => ({ addColorStop() {} })
    : () => {},
  set: () => true,
})
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) }

const model = buildLabModel('board', 'nkp_one')
model.group.updateMatrixWorld(true)
const ports = getBoardSockets('nkp_one')

function socketOf({ port, name }) {
  const meta = model.pinMeta(port ?? name)
  return {
    ...meta,
    pos: model.pinPoint(port ?? name),
    exitDir: new THREE.Vector3(...meta.exitDir),
    rowAxis: new THREE.Vector3(...meta.rowAxis),
    scale: 1,
  }
}

// Draws one wire from the port to a point high above it, and returns what sits at the port.
function plugIn(port, kind) {
  const scene = new THREE.Scene()
  const from = socketOf(port)
  const to = { ...from, plug: undefined, xh: undefined, lead: 0, exitDir: new THREE.Vector3(0, 0, 1), pos: from.pos.clone().setZ(400) }
  createLabWires(scene).update([{ a: from, b: to, kind }], null, end => end, null, new Set())
  scene.updateMatrixWorld(true)
  const solids = []
  const starts = []
  scene.traverse(node => {
    if (!node.isMesh) return
    if (node.geometry.type === 'TubeGeometry') starts.push(node.geometry.parameters.path.getPoint(0))
    else {
      const box = new THREE.Box3().setFromObject(node)
      if (box.max.z < 200) solids.push(box)
    }
  })
  const volume = box => box.getSize(new THREE.Vector3()).toArray().reduce((a, b) => a * b)
  solids.sort((a, b) => volume(b) - volume(a))
  return { from, body: solids[0], contacts: solids.slice(1), starts }
}

// Looks down from just under the ESP32 board, whose edge overhangs the EXT headers.
const ray = new THREE.Raycaster()
function surface(x, y) {
  ray.set(new THREE.Vector3(x, y, 32), new THREE.Vector3(0, 0, -1))
  return ray.intersectObject(model.group, true).find(hit => hit.object.visible)?.point.z ?? -Infinity
}
const near = (value, wanted, slack, label) =>
  assert.ok(Math.abs(value - wanted) <= slack, `${label}: ${value.toFixed(2)} is not within ${slack} of ${wanted}`)

test('NKP_ONE JST plugs sit inside their headers with every strand on a pin', () => {
  const jst = ports.filter(port => port.isJst)
  assert.equal(jst.length, 11)
  for (const port of jst) {
    const { from, body, contacts, starts } = plugIn(port, 'jst')
    const { x, y } = from.pos
    assert.equal(starts.length, 3)
    for (const start of starts) near(surface(start.x, start.y), 20.2, 0.3, `${port.port ?? port.name} pin under a strand`)

    // Just outside the housing and its contacts there is still open floor, then the wall.
    const all = contacts.reduce((box, contact) => box.union(contact), body.clone())
    const middle = (body.min.x + body.max.x) / 2
    for (const [px, py] of [[all.min.x, y + 3], [all.max.x, y + 3], [middle, all.min.y], [middle, all.max.y]]) {
      assert.ok(surface(px, py) < 7, `${port.port ?? port.name} plug touches the shroud at ${px.toFixed(1)}, ${py.toFixed(1)}`)
    }
    near(surface(body.min.x - 0.9, y + 3), 22, 0.3, `${port.port ?? port.name} left wall`)
    near(surface(body.max.x + 0.9, y + 3), 22, 0.3, `${port.port ?? port.name} right wall`)
    near(body.min.z, 6.8, 0.6, `${port.port ?? port.name} seat`)

    assert.equal(contacts.length, 3)
    for (const contact of contacts) assert.ok(contact.max.x < x, `${port.port ?? port.name} contacts face the slots`)
  }
})

test('NKP_ONE servo plugs rest on the header and cover its pins', () => {
  for (const port of ports.filter(port => port.isServo)) {
    const { body, starts } = plugIn(port, 'servo')
    near(body.min.z, 9.1, 0.4, `${port.port ?? port.name} seat`)
    for (const start of starts) {
      const pin = surface(start.x, start.y)
      near(pin, 25, 0.3, `${port.port ?? port.name} pin under a strand`)
      assert.ok(body.max.z > pin, `${port.port ?? port.name} covers its pins`)
    }
  }
})

test('NKP_ONE terminal wires enter from the USB edge and clear the board', () => {
  const terminals = ports.filter(port => !port.isJst && !port.isServo && !port.battery)
  assert.deepEqual(terminals.map(({ name }) => name), ['M1', 'M2', 'GND', '5V'])
  for (const port of terminals) {
    const { from, starts: [start] } = plugIn(port, 'wire')
    ray.set(new THREE.Vector3(from.pos.x, -150, from.pos.z), new THREE.Vector3(0, 1, 0))
    const back = ray.intersectObject(model.group, true).find(hit => hit.object.visible).point.y
    assert.ok(back > from.pos.y, `${port.name} opening is not blocked`)
    near(start.distanceTo(from.pos), 0, 0.01, `${port.name} wire starts in the opening`)
    assert.ok(from.exitDir.y < -0.99, `${port.name} leaves towards the USB edge`)
    assert.ok(from.pos.y - from.lead < -90, `${port.name} turns past the board edge`)
  }
})

test('the battery plug is one XH housing that covers both header pins', () => {
  const [minus, plus] = ['BAT-', 'BAT+'].map(port => socketOf({ port }))
  const { body, starts } = plugIn({ port: 'BAT+' }, 'wire')
  for (const pin of [minus, plus]) {
    const { x, y } = pin.pos
    near(surface(x, y), 23, 0.3, 'header pin under the plug')
    assert.ok(body.min.x < x && body.max.x > x && body.min.y < y && body.max.y > y, 'housing covers the pin')
    assert.ok(body.max.z > 23, 'housing reaches over the pin tip')
  }
  near((body.min.y + body.max.y) / 2, (minus.pos.y + plus.pos.y) / 2, 0.1, 'centred on the header')
  near(body.min.z, 9, 0.4, 'seated on the header base')
  near(starts[0].z, body.max.z, 0.1, 'wire leaves the top of the housing')
})
