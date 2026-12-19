import * as THREE from 'three'

export const VOXEL_SIZE = 20
export const MAX_VOXEL_LAYER = 11

export const VOXEL_MATERIALS = [
  { id: 'brick', label: 'ผนังอิฐ', icon: '🧱', color: '#b95c44', accent: '#d8c7b8', roughness: 0.78 },
  { id: 'wood', label: 'พื้นไม้', icon: '🪵', color: '#b9854e', accent: '#8c5d30', roughness: 0.72 },
  { id: 'glass', label: 'กระจกใส', icon: '🪟', color: '#9be7ff', accent: '#e0f7ff', roughness: 0.14, transparent: true, opacity: 0.36 },
  { id: 'roof', label: 'หลังคา', icon: '🏠', color: '#c44936', accent: '#8e2d1e', roughness: 0.65 },
  { id: 'grass', label: 'หญ้า/ดิน', icon: '🌿', color: '#58a84a', accent: '#7c5335', roughness: 0.85 },
  { id: 'concrete', label: 'คอนกรีต', icon: '⬜', color: '#8a9aad', accent: '#68788a', roughness: 0.82 },
]

export const VOXEL_MATERIAL_IDS = new Set(VOXEL_MATERIALS.map(m => m.id))

export function voxelKey(gx, gy, gz) {
  return `${gx},${gy},${gz}`
}

export function worldToVoxelCell(wx, wy, wz = 0) {
  return {
    gx: Math.floor(wx / VOXEL_SIZE),
    gy: Math.floor(wy / VOXEL_SIZE),
    gz: Math.max(0, Math.min(MAX_VOXEL_LAYER, Math.floor(wz / VOXEL_SIZE))),
  }
}

export function voxelCellCenter(gx, gy, gz) {
  return new THREE.Vector3(
    (gx + 0.5) * VOXEL_SIZE,
    (gy + 0.5) * VOXEL_SIZE,
    (gz + 0.5) * VOXEL_SIZE,
  )
}

/**
 * Pure height resolver: finds the Z height where an IoT device should rest at (wx, wy).
 * - If inside a hollow room (floor at gz=0, >=2 empty air layers above, roof above), lands on the room floor!
 * - If on a solid table/pedestal, lands cleanly on top of the stack.
 * - If empty ground, returns 0.
 */
export function computeSupportHeight(voxelMap, wx, wy, maxLayer = MAX_VOXEL_LAYER) {
  const gx = Math.floor(wx / VOXEL_SIZE)
  const gy = Math.floor(wy / VOXEL_SIZE)
  const limit = Number.isInteger(maxLayer) ? Math.min(MAX_VOXEL_LAYER, maxLayer) : MAX_VOXEL_LAYER

  let highest = -1
  const occupied = new Set()
  for (let gz = 0; gz <= limit; gz++) {
    if (voxelMap.has(voxelKey(gx, gy, gz))) {
      occupied.add(gz)
      highest = gz
    }
  }
  if (highest === -1) return 0

  // Prefer the lowest interior floor that has at least 2 clear air layers above it (headroom for IoT parts).
  for (let gz = 0; gz <= highest; gz++) {
    if (!occupied.has(gz)) continue
    if (!occupied.has(gz + 1) && !occupied.has(gz + 2)) {
      return (gz + 1) * VOXEL_SIZE
    }
  }
  return (highest + 1) * VOXEL_SIZE
}

export function generateRoomTemplateVoxels(originGx, originGy) {
  const out = []
  const w = 8
  const d = 6
  const h = 4
  for (let dx = 0; dx < w; dx++) {
    for (let dy = 0; dy < d; dy++) {
      const gx = originGx + dx
      const gy = originGy + dy
      // Wooden floor
      out.push([gx, gy, 0, 'wood'])
      const isLeft = dx === 0
      const isRight = dx === w - 1
      const isBack = dy === d - 1
      const isFront = dy === 0
      const isWall = isLeft || isRight || isBack || isFront
      if (isWall) {
        for (let gz = 1; gz <= h - 1; gz++) {
          // Leave a 2-block-wide open front doorway centered on front wall
          if (isFront && (dx === 3 || dx === 4) && gz <= 2) continue
          // Glass windows on side/back/front walls at gz=2
          const isWindow = gz === 2 && ((isBack && (dx === 2 || dx === 5)) || ((isLeft || isRight) && (dy === 2 || dy === 3)))
          out.push([gx, gy, gz, isWindow ? 'glass' : 'brick'])
        }
      }
      // Roof layer
      out.push([gx, gy, h, 'roof'])
    }
  }
  return out
}

function makeVoxelTexture(spec) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = spec.color
  ctx.fillRect(0, 0, 64, 64)

  if (spec.id === 'brick') {
    ctx.fillStyle = spec.accent
    for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 2)
    for (let row = 0; row < 4; row++) {
      const offset = (row % 2) * 16
      for (let x = offset; x < 64; x += 32) {
        ctx.fillRect(x, row * 16, 2, 16)
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.08)'
    ctx.fillRect(4, 4, 24, 10)
    ctx.fillRect(20, 20, 24, 10)
  } else if (spec.id === 'wood') {
    ctx.fillStyle = spec.accent
    for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 2)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    for (let y = 4; y < 64; y += 16) ctx.fillRect(0, y, 64, 3)
    ctx.fillStyle = 'rgba(0,0,0,0.09)'
    ctx.fillRect(22, 0, 2, 16)
    ctx.fillRect(46, 16, 2, 16)
    ctx.fillRect(14, 32, 2, 16)
    ctx.fillRect(38, 48, 2, 16)
  } else if (spec.id === 'glass') {
    ctx.clearRect(0, 0, 64, 64)
    ctx.fillStyle = 'rgba(155, 231, 255, 0.35)'
    ctx.fillRect(0, 0, 64, 64)
    ctx.strokeStyle = 'rgba(224, 247, 255, 0.92)'
    ctx.lineWidth = 4
    ctx.strokeRect(2, 2, 60, 60)
    ctx.beginPath()
    ctx.moveTo(14, 48)
    ctx.lineTo(28, 34)
    ctx.moveTo(24, 50)
    ctx.lineTo(44, 30)
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'
    ctx.lineWidth = 3
    ctx.stroke()
  } else if (spec.id === 'roof') {
    ctx.fillStyle = spec.accent
    for (let y = 0; y < 64; y += 12) ctx.fillRect(0, y, 64, 3)
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    for (let y = 4; y < 64; y += 12) ctx.fillRect(0, y, 64, 2)
  } else if (spec.id === 'grass') {
    ctx.fillStyle = '#48933c'
    for (let i = 0; i < 42; i++) {
      ctx.fillRect((i * 19) % 60, (i * 29) % 60, 4, 4)
    }
    ctx.fillStyle = '#73c761'
    for (let i = 0; i < 24; i++) {
      ctx.fillRect((i * 23 + 7) % 60, (i * 17 + 5) % 60, 4, 4)
    }
  } else if (spec.id === 'concrete') {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'
    ctx.lineWidth = 2
    ctx.strokeRect(1, 1, 62, 62)
    ctx.fillStyle = 'rgba(0,0,0,0.06)'
    for (let i = 0; i < 36; i++) {
      ctx.fillRect((i * 17) % 60, (i * 31) % 60, 3, 3)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.NearestFilter
  return tex
}

export function createVoxelBuilder(scene, invalidate) {
  const root = new THREE.Group()
  root.name = 'voxel-builder-root'
  scene.add(root)

  const voxels = new Map() // key -> { gx, gy, gz, mat }
  const boxGeo = new THREE.BoxGeometry(VOXEL_SIZE, VOXEL_SIZE, VOXEL_SIZE)
  const materials = new Map()
  const instancedMeshes = new Map() // matId -> { mesh, keys: string[] }
  let maxVisibleLayer = null // null = show all layers

  for (const spec of VOXEL_MATERIALS) {
    const map = makeVoxelTexture(spec)
    const material = new THREE.MeshStandardMaterial({
      color: spec.transparent ? '#ffffff' : '#f4f7fb',
      map,
      roughness: spec.roughness,
      metalness: spec.id === 'glass' ? 0.08 : 0.04,
      transparent: Boolean(spec.transparent),
      opacity: spec.opacity ?? 1,
      depthWrite: !spec.transparent,
    })
    materials.set(spec.id, material)
  }

  // Ghost preview box for crisp placement / erase feedback
  const ghostGeo = new THREE.BoxGeometry(VOXEL_SIZE + 0.6, VOXEL_SIZE + 0.6, VOXEL_SIZE + 0.6)
  const ghostFillMat = new THREE.MeshBasicMaterial({
    color: '#34d399',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  })
  const ghostMesh = new THREE.Mesh(ghostGeo, ghostFillMat)
  const ghostEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(ghostGeo),
    new THREE.LineBasicMaterial({ color: '#6ee7b7' }),
  )
  ghostMesh.add(ghostEdges)
  ghostMesh.visible = false
  ghostMesh.renderOrder = 40
  root.add(ghostMesh)

  const workPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const dummy = new THREE.Object3D()

  function rebuildMeshes() {
    for (const { mesh } of instancedMeshes.values()) {
      root.remove(mesh)
      mesh.dispose()
    }
    instancedMeshes.clear()

    const buckets = new Map()
    for (const [key, item] of voxels) {
      if (maxVisibleLayer !== null && item.gz > maxVisibleLayer) continue
      if (!buckets.has(item.mat)) buckets.set(item.mat, [])
      buckets.get(item.mat).push({ key, ...item })
    }

    for (const [matId, list] of buckets) {
      const mat = materials.get(matId)
      if (!mat || !list.length) continue
      const mesh = new THREE.InstancedMesh(boxGeo, mat, list.length)
      mesh.renderOrder = mat.transparent ? 12 : 4
      const keys = []
      list.forEach((item, idx) => {
        dummy.position.set(
          (item.gx + 0.5) * VOXEL_SIZE,
          (item.gy + 0.5) * VOXEL_SIZE,
          (item.gz + 0.5) * VOXEL_SIZE,
        )
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        mesh.setMatrixAt(idx, dummy.matrix)
        keys.push(item.key)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
      root.add(mesh)
      instancedMeshes.set(matId, { mesh, keys })
    }
    invalidate()
  }

  function raycastVoxels(ray) {
    const meshes = [...instancedMeshes.values()].map(e => e.mesh)
    if (!meshes.length) return null
    const raycaster = new THREE.Raycaster()
    raycaster.ray.copy(ray)
    const hits = raycaster.intersectObjects(meshes, false)
    if (!hits.length) return null
    const hit = hits[0]
    for (const { mesh, keys } of instancedMeshes.values()) {
      if (mesh === hit.object && hit.instanceId != null) {
        const key = keys[hit.instanceId]
        const voxel = voxels.get(key)
        if (!voxel) return null
        const normal = hit.face?.normal?.clone() ?? new THREE.Vector3(0, 0, 1)
        return { key, voxel, normal }
      }
    }
    return null
  }

  function resolveTarget(ray, mode = 'place') {
    const hit = raycastVoxels(ray)
    if (mode === 'erase') {
      return hit ? { mode: 'erase', ...hit.voxel, key: hit.key } : null
    }
    if (hit) {
      const gx = hit.voxel.gx + Math.round(hit.normal.x)
      const gy = hit.voxel.gy + Math.round(hit.normal.y)
      const gz = hit.voxel.gz + Math.round(hit.normal.z)
      if (gz < 0 || gz > MAX_VOXEL_LAYER) return null
      if (maxVisibleLayer !== null && gz > maxVisibleLayer) return null
      return { mode: 'place', gx, gy, gz, key: voxelKey(gx, gy, gz) }
    }
    const pt = ray.intersectPlane(workPlane, new THREE.Vector3())
    if (!pt) return null
    const gx = Math.floor(pt.x / VOXEL_SIZE)
    const gy = Math.floor(pt.y / VOXEL_SIZE)
    const gz = 0
    return { mode: 'place', gx, gy, gz, key: voxelKey(gx, gy, gz) }
  }

  function updatePreview(ray, mode = 'place') {
    if (!ray) {
      if (ghostMesh.visible) {
        ghostMesh.visible = false
        invalidate()
      }
      return null
    }
    const target = resolveTarget(ray, mode)
    if (!target) {
      if (ghostMesh.visible) {
        ghostMesh.visible = false
        invalidate()
      }
      return null
    }
    ghostMesh.position.copy(voxelCellCenter(target.gx, target.gy, target.gz))
    const isErase = target.mode === 'erase'
    ghostFillMat.color.set(isErase ? '#ef4444' : '#34d399')
    ghostEdges.material.color.set(isErase ? '#fca5a5' : '#6ee7b7')
    ghostMesh.visible = true
    invalidate()
    return target
  }

  function hidePreview() {
    if (!ghostMesh.visible) return
    ghostMesh.visible = false
    invalidate()
  }

  function setVoxel(gx, gy, gz, matId) {
    if (!Number.isInteger(gx) || !Number.isInteger(gy) || !Number.isInteger(gz)) return false
    if (gz < 0 || gz > MAX_VOXEL_LAYER || !VOXEL_MATERIAL_IDS.has(matId)) return false
    const key = voxelKey(gx, gy, gz)
    const existing = voxels.get(key)
    if (existing && existing.mat === matId) return false
    voxels.set(key, { gx, gy, gz, mat: matId })
    rebuildMeshes()
    return true
  }

  function removeVoxel(gx, gy, gz) {
    const key = voxelKey(gx, gy, gz)
    if (!voxels.has(key)) return false
    voxels.delete(key)
    rebuildMeshes()
    return true
  }

  function applyBatch(list, { clear = false } = {}) {
    if (clear) voxels.clear()
    let changed = clear
    for (const entry of list ?? []) {
      if (!Array.isArray(entry) || entry.length < 4) continue
      const [gx, gy, gz, mat] = entry
      if (!Number.isInteger(gx) || !Number.isInteger(gy) || !Number.isInteger(gz)) continue
      if (gz < 0 || gz > MAX_VOXEL_LAYER || !VOXEL_MATERIAL_IDS.has(mat)) continue
      voxels.set(voxelKey(gx, gy, gz), { gx, gy, gz, mat })
      changed = true
    }
    if (changed) rebuildMeshes()
    return changed
  }

  function clear() {
    if (!voxels.size) return false
    voxels.clear()
    rebuildMeshes()
    return true
  }

  function setMaxVisibleLayer(layer) {
    const next = layer === null || layer === undefined ? null : Math.max(0, Math.min(MAX_VOXEL_LAYER, Number(layer)))
    if (next === maxVisibleLayer) return
    maxVisibleLayer = next
    rebuildMeshes()
  }

  function getMaxVisibleLayer() {
    return maxVisibleLayer
  }

  function surfaceHeightAt(wx, wy) {
    return computeSupportHeight(voxels, wx, wy, maxVisibleLayer ?? MAX_VOXEL_LAYER)
  }

  function serialize() {
    return [...voxels.values()].map(v => [v.gx, v.gy, v.gz, v.mat])
  }

  function count() {
    return voxels.size
  }

  return {
    updatePreview,
    hidePreview,
    resolveTarget,
    setVoxel,
    removeVoxel,
    applyBatch,
    clear,
    setMaxVisibleLayer,
    getMaxVisibleLayer,
    surfaceHeightAt,
    serialize,
    count,
  }
}
