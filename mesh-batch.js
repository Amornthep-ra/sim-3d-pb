import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The lab has no environment map, so a strongly metallic surface renders almost black.
const FINISHES = {
  matte: { roughness: 0.78, metalness: 0 },
  plastic: { roughness: 0.58, metalness: 0 },
  gloss: { roughness: 0.32, metalness: 0 },
  metal: { roughness: 0.3, metalness: 0.42 },
}

export function latheGeometry(profile, seg = 32) {
  return new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg).rotateX(Math.PI / 2)
}

// Collects small static pieces and draws them as one mesh per finish.
// `place` turns the caller's coordinates into the group's own.
export function createBatch(group, place = (x, y, z) => new THREE.Vector3(x, y, z)) {
  const pieces = Object.fromEntries(Object.keys(FINISHES).map(finish => [finish, []]))

  function add(finish, tint, source, x = 0, y = 0, z = 0, rz = 0) {
    const geometry = source.index ? source.toNonIndexed() : source
    if (geometry !== source) source.dispose()
    if (rz) geometry.rotateZ(rz)
    const at = place(x, y, z)
    geometry.translate(at.x, at.y, at.z)
    geometry.deleteAttribute('uv')
    const { r, g, b } = new THREE.Color(tint)
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i)
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    pieces[finish].push(geometry)
  }

  return {
    add,
    // Centred on x, y and standing on z.
    box(finish, tint, x, y, w, h, z, d, { r = 0, seg = 1, rz = 0 } = {}) {
      const geometry = r ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d)
      add(finish, tint, geometry, x, y, z + d / 2, rz)
    },
    cylinder(finish, tint, x, y, radius, z, d, { top = radius, seg = 20, open = false } = {}) {
      const geometry = new THREE.CylinderGeometry(top, radius, d, seg, 1, open).rotateX(Math.PI / 2)
      add(finish, tint, geometry, x, y, z + d / 2)
    },
    // Profile points are [radius, height], listed from the foot upwards so faces point out.
    lathe(finish, tint, x, y, z, profile, seg = 32) {
      add(finish, tint, latheGeometry(profile, seg), x, y, z)
    },
    flush() {
      for (const [finish, list] of Object.entries(pieces)) {
        if (!list.length) continue
        const mesh = new THREE.Mesh(
          mergeGeometries(list),
          new THREE.MeshStandardMaterial({ vertexColors: true, ...FINISHES[finish] }),
        )
        list.forEach(geometry => geometry.dispose())
        list.length = 0
        mesh.castShadow = true
        mesh.receiveShadow = true
        group.add(mesh)
      }
    },
  }
}
