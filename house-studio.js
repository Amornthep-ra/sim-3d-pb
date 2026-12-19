import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  HOUSE_GRID_SIZE,
  HOUSE_CELL_SIZE,
  HOUSE_WALL_HEIGHT,
  FLOOR_TOOLS,
  STRUCTURE_TOOLS,
  FIXTURE_TOOLS,
  cellKey,
  cellToWorld,
  worldToCell,
  lineCells,
  rectCells,
  createEmptyHouseState,
  cloneHouseState,
  buildHouseTemplate,
} from './house-design.js'

const STORAGE_KEY = 'sim3d-house-design-v1'

function loadSavedHouse() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (!raw) return buildHouseTemplate('studio')
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.floors === 'object' && typeof parsed.structures === 'object' && typeof parsed.fixtures === 'object') {
      return cloneHouseState(parsed)
    }
  } catch {
    // Fallback to default starter house
  }
  return buildHouseTemplate('studio')
}

function saveHouse(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage errors
  }
}

export function createHouseStudio({
  rootEl,
  canvasHostEl,
  tipEl,
  onPlaySfx,
  getCircuitState,
  onToggleRun,
  onLoadDemoCircuit,
  onEnvironmentChange,
  onBack,
}) {
  let initialized = false
  let renderer, scene, camera, controls
  let hemiLight, sunLight, fillLight
  let houseGroup, previewGroup, visitorGroup
  let animFrame = 0
  let active = false
  let cutaway = false

  let activeTool = 'wall' // floor_*, wall, window, door, lamp, fan, alarm, garden, erase, orbit
  let state = loadSavedHouse()
  let undoStack = []
  let dragStartCell = null
  let dragCells = []
  let hoveredCell = null
  let rightDownPos = null
  const manualOverrides = {
    ledOn: false,
    fanOn: false,
    doorOpen: false,
    pumpOn: false,
    buzzerOn: false,
  }
  let simLight = 80
  let simTemp = 27
  let simDistance = 45
  let simMoisture = 40

  // Animated 3D refs rebuilt whenever the house layout changes
  let doorPivots = []
  let lampActors = []
  let fanRotors = []
  let alarmActors = []
  let gardenActors = []

  const workPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

  function pushUndo() {
    undoStack.push(cloneHouseState(state))
    if (undoStack.length > 35) undoStack.shift()
  }

  function undo() {
    if (!undoStack.length) return
    state = undoStack.pop()
    saveHouse(state)
    rebuildHouseMesh()
    onPlaySfx?.('click')
  }

  function disposeGroup(group) {
    while (group.children.length) {
      const child = group.children.pop()
      child.traverse(node => {
        if (node.isMesh) {
          node.geometry?.dispose()
          if (Array.isArray(node.material)) node.material.forEach(m => m.dispose())
          else node.material?.dispose()
        }
      })
    }
  }

  function makeMat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.65,
      metalness: opts.metalness ?? 0.08,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      depthWrite: opts.depthWrite ?? !opts.transparent,
    })
  }

  function buildFixtureMesh(type, wx, wy) {
    const g = new THREE.Group()
    g.position.set(wx, wy, 2)

    if (type === 'lamp') {
      // Sleek modern standing/ceiling smart lamp
      const base = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 4, 18).rotateX(Math.PI / 2), makeMat('#334155', { metalness: 0.5 }))
      base.position.z = 2
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 66, 12).rotateX(Math.PI / 2), makeMat('#64748b', { metalness: 0.6 }))
      pole.position.z = 35
      const shadeMat = makeMat('#fde68a', { roughness: 0.25, emissive: '#f59e0b', emissiveIntensity: 0 })
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(10, 15, 18, 20, 1, false).rotateX(Math.PI / 2), shadeMat)
      shade.position.z = 72
      const bulbMat = makeMat('#fffbeb', { roughness: 0.1, emissive: '#fbbf24', emissiveIntensity: 0 })
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(6.5, 16, 14), bulbMat)
      bulb.position.z = 66
      const light = new THREE.PointLight('#ffd27d', 0, 260, 1.4)
      light.position.set(0, 0, 68)
      g.add(base, pole, shade, bulb, light)
      lampActors.push({ shadeMat, bulbMat, light })
    } else if (type === 'fan') {
      // Modern 3D standing fan
      const base = new THREE.Mesh(new THREE.CylinderGeometry(12, 14, 4, 18).rotateX(Math.PI / 2), makeMat('#1e293b', { metalness: 0.4 }))
      base.position.z = 2
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 52, 12).rotateX(Math.PI / 2), makeMat('#94a3b8', { metalness: 0.5 }))
      stand.position.z = 28
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 12, 16), makeMat('#334155', { metalness: 0.4 }))
      motor.position.set(0, 4, 56)
      const cage = new THREE.Mesh(new THREE.TorusGeometry(17, 1.5, 8, 28).rotateX(Math.PI / 2), makeMat('#cbd5e1', { metalness: 0.5 }))
      cage.position.set(0, -3, 56)
      const rotor = new THREE.Group()
      rotor.position.set(0, -3, 56)
      const bladeMat = makeMat('#38bdf8', { roughness: 0.3 })
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.6, 14), bladeMat)
        const a = (i * Math.PI) / 2
        b.position.set(Math.cos(a) * 8, 0, Math.sin(a) * 8)
        b.rotation.y = -a
        rotor.add(b)
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 4, 14), makeMat('#e2e8f0'))
      rotor.add(hub)
      g.add(base, stand, motor, cage, rotor)
      fanRotors.push(rotor)
    } else if (type === 'alarm') {
      // Security beacon / siren
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(18, 18, 26), makeMat('#1e293b', { metalness: 0.4 }))
      pedestal.position.z = 13
      const domeMat = makeMat('#dc2626', { roughness: 0.2, transparent: true, opacity: 0.9, emissive: '#ef4444', emissiveIntensity: 0 })
      const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), domeMat)
      dome.position.z = 26
      const beacon = new THREE.PointLight('#ff3b30', 0, 200, 1.6)
      beacon.position.set(0, 0, 36)
      g.add(pedestal, dome, beacon)
      alarmActors.push({ domeMat, beacon })
    } else if (type === 'garden') {
      // Raised planter box with lush plants + animated water spray when pump is ON
      const box = new THREE.Mesh(new THREE.BoxGeometry(34, 34, 14), makeMat('#8d5a3b', { roughness: 0.8 }))
      box.position.z = 7
      const soil = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 3), makeMat('#4e3426', { roughness: 0.95 }))
      soil.position.z = 13.5
      const leafMat = makeMat('#4ade80', { roughness: 0.6 })
      const foliage = new THREE.Group()
      for (const [lx, ly, r] of [[-7, -5, 7], [7, 6, 8], [-6, 7, 6], [6, -6, 6.5], [0, 0, 9]]) {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), leafMat)
        bush.position.set(lx, ly, 21)
        foliage.add(bush)
      }
      const sprayGroup = new THREE.Group()
      sprayGroup.visible = false
      const dropMat = makeMat('#38bdf8', { roughness: 0.1, transparent: true, opacity: 0.85, emissive: '#0284c7', emissiveIntensity: 0.4 })
      const drops = []
      for (let i = 0; i < 8; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 8), dropMat)
        sprayGroup.add(d)
        drops.push(d)
      }
      g.add(box, soil, foliage, sprayGroup)
      gardenActors.push({ sprayGroup, drops, soilMat: soil.material })
    }

    return g
  }

  function rebuildHouseMesh() {
    if (!houseGroup) return
    disposeGroup(houseGroup)
    doorPivots = []
    lampActors = []
    fanRotors = []
    alarmActors = []
    gardenActors = []

    const wallH = cutaway ? Math.round(HOUSE_WALL_HEIGHT * 0.34) : HOUSE_WALL_HEIGHT
    const floorColors = {
      floor_wood: '#b7834e',
      floor_tile: '#cbd5e1',
      floor_grass: '#4ea347',
    }

    // 1) Floors
    for (const [key, type] of Object.entries(state.floors)) {
      const [cx, cy] = key.split(',').map(Number)
      const { x, y } = cellToWorld(cx, cy)
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(HOUSE_CELL_SIZE - 0.8, HOUSE_CELL_SIZE - 0.8, 3),
        makeMat(floorColors[type] ?? '#94a3b8', { roughness: type === 'floor_tile' ? 0.32 : 0.82 }),
      )
      slab.position.set(x, y, 1.5)
      houseGroup.add(slab)
    }

    // 2) Walls, Windows, and Hinged Automatic Doors
    for (const [key, type] of Object.entries(state.structures)) {
      const [cx, cy] = key.split(',').map(Number)
      const { x, y } = cellToWorld(cx, cy)

      if (type === 'wall') {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(HOUSE_CELL_SIZE, HOUSE_CELL_SIZE, wallH),
          makeMat('#e6dfd3', { roughness: 0.78 }),
        )
        wall.position.set(x, y, wallH / 2 + 2)
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(HOUSE_CELL_SIZE + 0.6, HOUSE_CELL_SIZE + 0.6, 5),
          makeMat('#64748b', { roughness: 0.5 }),
        )
        trim.position.set(x, y, 4.5)
        houseGroup.add(wall, trim)
      } else if (type === 'window') {
        const lowerH = Math.min(34, wallH)
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(HOUSE_CELL_SIZE, HOUSE_CELL_SIZE, lowerH),
          makeMat('#e6dfd3', { roughness: 0.78 }),
        )
        base.position.set(x, y, lowerH / 2 + 2)
        houseGroup.add(base)

        if (!cutaway) {
          const glassH = wallH - lowerH - 14
          const pane = new THREE.Mesh(
            new THREE.BoxGeometry(HOUSE_CELL_SIZE - 4, 8, glassH),
            makeMat('#93e2ff', { roughness: 0.1, transparent: true, opacity: 0.34, metalness: 0.1 }),
          )
          pane.position.set(x, y, lowerH + glassH / 2 + 2)
          const topBar = new THREE.Mesh(
            new THREE.BoxGeometry(HOUSE_CELL_SIZE, HOUSE_CELL_SIZE, 14),
            makeMat('#d8cfc0', { roughness: 0.72 }),
          )
          topBar.position.set(x, y, wallH - 7 + 2)
          houseGroup.add(pane, topBar)
        }
      } else if (type === 'door') {
        // Door frame + real hinged door leaf driven by Servo angle!
        const frameMat = makeMat('#475569', { roughness: 0.5, metalness: 0.3 })
        const leftPost = new THREE.Mesh(new THREE.BoxGeometry(5, 14, wallH), frameMat)
        leftPost.position.set(x - HOUSE_CELL_SIZE / 2 + 2.5, y, wallH / 2 + 2)
        const rightPost = new THREE.Mesh(new THREE.BoxGeometry(5, 14, wallH), frameMat)
        rightPost.position.set(x + HOUSE_CELL_SIZE / 2 - 2.5, y, wallH / 2 + 2)
        houseGroup.add(leftPost, rightPost)
        if (!cutaway) {
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(HOUSE_CELL_SIZE, 16, 16), makeMat('#e6dfd3'))
          lintel.position.set(x, y, wallH - 8 + 2)
          houseGroup.add(lintel)
        }

        const pivot = new THREE.Group()
        pivot.position.set(x - HOUSE_CELL_SIZE / 2 + 5, y, 2)
        const leafH = cutaway ? wallH - 2 : wallH - 16
        const leafW = HOUSE_CELL_SIZE - 10
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(leafW, 5, leafH),
          makeMat('#b46b3a', { roughness: 0.55 }),
        )
        leaf.position.set(leafW / 2, 0, leafH / 2)
        const handle = new THREE.Mesh(
          new THREE.SphereGeometry(2.6, 10, 10),
          makeMat('#facc15', { metalness: 0.7, roughness: 0.25 }),
        )
        handle.position.set(leafW - 5, -3.6, Math.min(44, leafH * 0.55))
        pivot.add(leaf, handle)
        houseGroup.add(pivot)
        doorPivots.push(pivot)
      }
    }

    // 3) Smart IoT Appliances inside / outside the house
    for (const [key, type] of Object.entries(state.fixtures)) {
      const [cx, cy] = key.split(',').map(Number)
      const { x, y } = cellToWorld(cx, cy)
      houseGroup.add(buildFixtureMesh(type, x, y))
    }

    updateStatsText()
  }

  function updateStatsText() {
    const statsEl = rootEl.querySelector('#studio-count')
    if (!statsEl) return
    const wCount = Object.keys(state.structures).length
    const fCount = Object.keys(state.fixtures).length
    statsEl.textContent = `ผนัง/ประตู: ${wCount} · อุปกรณ์ในบ้าน: ${fCount}`
  }

  function renderPreview(cells) {
    if (!previewGroup) return
    disposeGroup(previewGroup)
    if (!cells.length || activeTool === 'orbit') return
    const isErase = activeTool === 'erase'
    const mat = new THREE.MeshBasicMaterial({
      color: isErase ? '#ef4444' : '#34d399',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
    for (const { cx, cy } of cells) {
      const { x, y } = cellToWorld(cx, cy)
      const isStruct = ['wall', 'window', 'door'].includes(activeTool)
      const h = isStruct ? (cutaway ? 38 : HOUSE_WALL_HEIGHT) : 10
      const box = new THREE.Mesh(new THREE.BoxGeometry(HOUSE_CELL_SIZE - 1, HOUSE_CELL_SIZE - 1, h), mat)
      box.position.set(x, y, h / 2 + 2)
      previewGroup.add(box)
    }
  }

  function applyToolToCells(cells) {
    if (!cells.length) return
    pushUndo()
    let changed = false
    for (const { cx, cy } of cells) {
      const key = cellKey(cx, cy)
      if (activeTool === 'erase') {
        if (state.fixtures[key]) { delete state.fixtures[key]; changed = true }
        else if (state.structures[key]) { delete state.structures[key]; changed = true }
        else if (state.floors[key]) { delete state.floors[key]; changed = true }
      } else if (activeTool.startsWith('floor_')) {
        if (state.floors[key] !== activeTool) {
          state.floors[key] = activeTool
          changed = true
        }
      } else if (['wall', 'window', 'door'].includes(activeTool)) {
        if (state.structures[key] !== activeTool) {
          state.structures[key] = activeTool
          delete state.fixtures[key]
          changed = true
        }
      } else if (['lamp', 'fan', 'alarm', 'garden'].includes(activeTool)) {
        if (state.fixtures[key] !== activeTool) {
          delete state.structures[key]
          state.fixtures[key] = activeTool
          changed = true
        }
      }
    }
    if (changed) {
      saveHouse(state)
      rebuildHouseMesh()
      onPlaySfx?.(activeTool === 'erase' ? 'remove' : 'place')
    }
  }

  function setTool(tool) {
    activeTool = tool
    rootEl.querySelectorAll('[data-house-tool]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.houseTool === activeTool))
    })
    if (controls) {
      controls.mouseButtons.LEFT = activeTool === 'orbit' ? THREE.MOUSE.ROTATE : null
      controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE
      controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN
    }
    canvasHostEl.classList.toggle('studio-build-cursor', activeTool !== 'orbit')
    if (activeTool === 'orbit') renderPreview([])
    if (tipEl) {
      tipEl.textContent = activeTool === 'orbit'
        ? 'โหมดหมุนกล้อง: ลากเพื่อหมุน 360° · ล้อเมาส์ซูม · กด Shift+ลากเพื่อเลื่อน'
        : activeTool.startsWith('floor_')
          ? 'ลากเมาส์คลุมพื้นที่เพื่อปูพื้นทั้งห้องในครั้งเดียว · ลากคลิกขวาหมุนกล้อง 360°'
          : ['wall', 'window'].includes(activeTool)
            ? 'ลากเมาส์เป็นเส้นตรงเพื่อสร้างผนังยาวทีเดียว · ลากคลิกขวาหมุนกล้อง 360°'
            : activeTool === 'erase'
              ? 'คลิกหรือลากเพื่อลบอุปกรณ์/ผนัง/พื้น · กด Ctrl+Z เลิกทำ'
              : 'คลิกบนพื้นเพื่อวางจุดอุปกรณ์ IoT ในบ้าน — จะเชื่อมทำงานตามวงจรที่ต่อไว้ในหน้า Lab อัตโนมัติ!'
    }
  }

  function setCameraView(preset) {
    if (!camera || !controls) return
    controls.target.set(0, 10, 30)
    if (preset === 'top') camera.position.set(0, -10, 820)
    else if (preset === 'front') camera.position.set(0, -640, 210)
    else camera.position.set(420, -480, 410)
    controls.update()
  }

  function getCellFromEvent(event) {
    const rect = renderer.domElement.getBoundingClientRect()
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera({
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
    }, camera)
    const hit = raycaster.ray.intersectPlane(workPlane, new THREE.Vector3())
    return hit ? worldToCell(hit.x, hit.y) : null
  }

  function updateAtmosphere() {
    if (!scene || !hemiLight || !sunLight) return
    const dayFrac = THREE.MathUtils.clamp(simLight / 100, 0, 1)
    const nightBg = new THREE.Color('#070e1a')
    const dayBg = new THREE.Color('#132944')
    scene.background.copy(nightBg).lerp(dayBg, dayFrac)
    hemiLight.intensity = 0.25 + dayFrac * 1.45
    sunLight.intensity = 0.12 + dayFrac * 2.15
    fillLight.intensity = 0.15 + dayFrac * 0.9
  }

  function updateVisitorPosition() {
    if (!visitorGroup) return
    // Place visitor walking toward the front door along -Y based on simDistance (5..80 cm)
    const offset = THREE.MathUtils.clamp(simDistance, 5, 80) * 3.4
    visitorGroup.position.set(-20, -110 - offset, 0)
  }

  function eraseCell(cell) {
    if (!cell) return false
    const key = cellKey(cell.cx, cell.cy)
    const hasSomething = Boolean(state.fixtures[key] || state.structures[key] || state.floors[key])
    if (!hasSomething) return false
    pushUndo()
    if (state.fixtures[key]) delete state.fixtures[key]
    else if (state.structures[key]) delete state.structures[key]
    else if (state.floors[key]) delete state.floors[key]
    saveHouse(state)
    rebuildHouseMesh()
    onPlaySfx?.('remove')
    return true
  }

  function updateLiveCircuitVisuals(now) {
    const raw = getCircuitState?.() ?? {}
    const cs = {
      running: Boolean(raw.running),
      ledOn: Boolean(raw.ledOn || manualOverrides.ledOn),
      relayOn: Boolean(raw.relayOn),
      fanSpeed: Math.max(Number(raw.fanSpeed) || 0, manualOverrides.fanOn ? 1 : 0),
      servoAngle: manualOverrides.doorOpen ? 160 : (Number(raw.servoAngle) || 0),
      pumpOn: Boolean(raw.pumpOn || manualOverrides.pumpOn),
      buzzerOn: Boolean(raw.buzzerOn || manualOverrides.buzzerOn),
    }
    const t = now * 0.001

    // Sync Run/Stop button & status badges
    const runBtn = rootEl.querySelector('#studio-run-btn')
    if (runBtn) {
      runBtn.classList.toggle('is-running', Boolean(cs.running))
      runBtn.textContent = cs.running ? '■  Stop วงจร' : '▷  Run ทดลองวงจร'
    }
    const statusEl = rootEl.querySelector('#studio-circuit-badges')
    if (statusEl) {
      statusEl.innerHTML = `
        <span class="studio-pill${cs.ledOn || cs.relayOn ? ' on' : ''}">💡 ไฟ: ${cs.ledOn || cs.relayOn ? 'ON' : 'OFF'}</span>
        <span class="studio-pill${cs.fanSpeed > 0 ? ' on' : ''}">🌀 พัดลม: ${Math.round((cs.fanSpeed ?? 0) * 100)}%</span>
        <span class="studio-pill${(cs.servoAngle ?? 0) > 15 ? ' on' : ''}">🚪 ประตู: ${Math.round(cs.servoAngle ?? 0)}°</span>
        <span class="studio-pill${cs.pumpOn ? ' on' : ''}">💧 ปั๊ม: ${cs.pumpOn ? 'ON' : 'OFF'}</span>
        <span class="studio-pill${cs.buzzerOn ? ' warn' : ''}">🚨 เตือน: ${cs.buzzerOn ? 'ON' : 'OFF'}</span>
      `
    }

    // 1) Lamps glow with LED or Relay
    const lightOn = Boolean(cs.ledOn || cs.relayOn)
    for (const lamp of lampActors) {
      lamp.shadeMat.emissiveIntensity = lightOn ? 0.95 : 0
      lamp.bulbMat.emissiveIntensity = lightOn ? 1.4 : 0
      lamp.light.intensity = lightOn ? 1400 : 0
    }

    // 2) Fans spin smoothly with Mini Fan / DC Motor speed
    const fSpeed = Number(cs.fanSpeed) || 0
    if (fSpeed > 0.01) {
      for (const rotor of fanRotors) {
        rotor.rotation.y += 0.22 * fSpeed
      }
    }

    // 3) Doors swing open/closed smoothly following Servo angle (0..180 -> 0..95 deg)
    const targetRad = -THREE.MathUtils.degToRad(THREE.MathUtils.clamp((cs.servoAngle ?? 0) * 0.55, 0, 95))
    for (const pivot of doorPivots) {
      pivot.rotation.z += (targetRad - pivot.rotation.z) * 0.16
    }

    // 4) Alarm pulses red when Buzzer is active
    const alarmOn = Boolean(cs.buzzerOn)
    const pulse = alarmOn ? (0.5 + 0.5 * Math.sin(t * 14)) : 0
    for (const alarm of alarmActors) {
      alarm.domeMat.emissiveIntensity = alarmOn ? 0.6 + pulse * 1.1 : 0
      alarm.beacon.intensity = alarmOn ? 600 + pulse * 900 : 0
    }

    // 5) Garden watering spray when Water Pump is ON
    const pumpOn = Boolean(cs.pumpOn)
    for (const g of gardenActors) {
      g.sprayGroup.visible = pumpOn
      if (pumpOn) {
        g.drops.forEach((d, idx) => {
          const u = (t * 2.1 + idx / g.drops.length) % 1
          const angle = idx * 0.8 + t * 2
          const rad = u * 13
          d.position.set(Math.cos(angle) * rad, Math.sin(angle) * rad, 34 - u * 18)
        })
      }
    }
  }

  function resize() {
    if (!renderer || !camera || !canvasHostEl) return
    const w = Math.max(1, canvasHostEl.clientWidth)
    const h = Math.max(1, canvasHostEl.clientHeight)
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }

  function loop(now = performance.now()) {
    if (!active) {
      animFrame = 0
      return
    }
    animFrame = requestAnimationFrame(loop)
    updateLiveCircuitVisuals(now)
    controls.update()
    renderer.render(scene, camera)
  }

  function ensureInitialized() {
    if (initialized) return
    initialized = true

    scene = new THREE.Scene()
    scene.background = new THREE.Color('#132944')

    camera = new THREE.PerspectiveCamera(42, 16 / 9, 1, 5000)
    camera.up.set(0, 0, 1)

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    canvasHostEl.append(renderer.domElement)

    hemiLight = new THREE.HemisphereLight('#f5f9ff', '#25394f', 1.6)
    sunLight = new THREE.DirectionalLight('#fff5e4', 2.1)
    sunLight.position.set(340, -380, 560)
    fillLight = new THREE.DirectionalLight('#93c5fd', 0.95)
    fillLight.position.set(-320, 260, 280)
    scene.add(hemiLight, sunLight, fillLight)

    // Spacious lot ground + architectural grid
    const lotSpan = HOUSE_GRID_SIZE * HOUSE_CELL_SIZE
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(lotSpan + 120, lotSpan + 120),
      makeMat('#0f1f33', { roughness: 0.95 }),
    )
    ground.position.z = -0.5
    scene.add(ground)

    const grid = new THREE.GridHelper(lotSpan, HOUSE_GRID_SIZE, '#38bdf8', '#223850')
    grid.rotation.x = Math.PI / 2
    grid.position.z = 0.2
    scene.add(grid)

    houseGroup = new THREE.Group()
    previewGroup = new THREE.Group()
    scene.add(houseGroup, previewGroup)

    // Cute 3D Visitor figure outside the front door (for Ultrasonic / IR simulation!)
    visitorGroup = new THREE.Group()
    const body = new THREE.Mesh(new THREE.CylinderGeometry(8, 10, 32, 14).rotateX(Math.PI / 2), makeMat('#38bdf8', { roughness: 0.5 }))
    body.position.z = 18
    const head = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 14), makeMat('#fde68a', { roughness: 0.5 }))
    head.position.z = 42
    visitorGroup.add(body, head)
    scene.add(visitorGroup)
    updateVisitorPosition()

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.maxPolarAngle = Math.PI * 0.48
    controls.minDistance = 180
    controls.maxDistance = 1600
    setCameraView('iso')

    // Drag-to-draw & quick right-click delete interactions
    const dom = renderer.domElement
    dom.addEventListener('contextmenu', e => e.preventDefault())
    dom.addEventListener('pointerdown', event => {
      if (!active) return
      if (event.button === 2) {
        rightDownPos = { x: event.clientX, y: event.clientY }
        return
      }
      if (event.button !== 0 || activeTool === 'orbit') return
      const cell = getCellFromEvent(event)
      if (!cell) return
      dragStartCell = cell
      dragCells = [cell]
      renderPreview(dragCells)
    })
    dom.addEventListener('pointermove', event => {
      if (!active) return
      const cell = getCellFromEvent(event)
      hoveredCell = cell
      if (activeTool === 'orbit') return
      if (event.buttons & 2) {
        renderPreview([])
        return
      }
      if (!cell) {
        if (!dragStartCell) renderPreview([])
        return
      }
      if (dragStartCell) {
        if (activeTool.startsWith('floor_') || activeTool === 'erase') {
          dragCells = rectCells(dragStartCell, cell)
        } else if (['wall', 'window'].includes(activeTool)) {
          dragCells = lineCells(dragStartCell, cell)
        } else {
          dragCells = [cell]
        }
        renderPreview(dragCells)
      } else {
        renderPreview([cell])
      }
    })
    window.addEventListener('pointerup', event => {
      if (!active) return
      if (event.button === 2 && rightDownPos) {
        const moved = Math.hypot(event.clientX - rightDownPos.x, event.clientY - rightDownPos.y)
        rightDownPos = null
        if (moved <= 5) {
          eraseCell(getCellFromEvent(event))
        }
        return
      }
      if (event.button !== 0 || !dragStartCell) return
      const toApply = dragCells
      dragStartCell = null
      dragCells = []
      renderPreview([])
      applyToolToCells(toApply)
    })
    dom.addEventListener('pointerleave', () => {
      hoveredCell = null
      if (!dragStartCell) renderPreview([])
    })

    // Populate compact visual icon tiles
    const renderPalette = (containerId, list) => {
      const box = rootEl.querySelector(containerId)
      if (!box) return
      box.replaceChildren()
      for (const item of list) {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'studio-tile'
        btn.dataset.houseTool = item.id
        btn.title = item.title || item.label
        btn.setAttribute('aria-pressed', String(item.id === activeTool))
        btn.innerHTML = `<span class="studio-tile-icon">${item.icon}</span><span class="studio-tile-label">${item.label}</span>`
        btn.onclick = () => setTool(item.id)
        box.append(btn)
      }
    }
    renderPalette('#studio-struct-tools', STRUCTURE_TOOLS)
    renderPalette('#studio-floor-tools', FLOOR_TOOLS)
    renderPalette('#studio-fixture-tools', FIXTURE_TOOLS)

    // Sidebar 2-tab switcher (สร้างบ้าน / ทดลอง)
    rootEl.querySelectorAll('[data-studio-tab]').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.dataset.studioTab
        rootEl.querySelectorAll('[data-studio-tab]').forEach(b => {
          b.setAttribute('aria-selected', String(b === tabBtn))
        })
        const buildPane = rootEl.querySelector('#studio-pane-build')
        const simPane = rootEl.querySelector('#studio-pane-sim')
        if (buildPane) buildPane.hidden = target !== 'build'
        if (simPane) simPane.hidden = target !== 'sim'
      })
    })

    rootEl.querySelectorAll('[data-house-tool]').forEach(btn => {
      btn.addEventListener('click', () => setTool(btn.dataset.houseTool))
    })
    rootEl.querySelectorAll('[data-studio-cam]').forEach(btn => {
      btn.addEventListener('click', () => setCameraView(btn.dataset.studioCam))
    })

    rootEl.querySelector('#studio-cutaway')?.addEventListener('click', event => {
      cutaway = !cutaway
      event.currentTarget.setAttribute('aria-pressed', String(cutaway))
      event.currentTarget.textContent = cutaway ? '🧱 ผนังเต็ม' : '👁️ ในห้อง'
      rebuildHouseMesh()
    })

    rootEl.querySelectorAll('[data-house-template]').forEach(btn => {
      btn.addEventListener('click', () => {
        pushUndo()
        state = buildHouseTemplate(btn.dataset.houseTemplate)
        saveHouse(state)
        rebuildHouseMesh()
        onPlaySfx?.('place')
      })
    })

    rootEl.querySelector('#studio-undo')?.addEventListener('click', undo)
    rootEl.querySelector('#studio-clear')?.addEventListener('click', () => {
      pushUndo()
      state = createEmptyHouseState()
      saveHouse(state)
      rebuildHouseMesh()
      onPlaySfx?.('remove')
    })

    rootEl.querySelector('#studio-run-btn')?.addEventListener('click', () => {
      onToggleRun?.()
    })
    rootEl.querySelector('#studio-load-demo')?.addEventListener('click', () => {
      onLoadDemoCircuit?.()
    })
    rootEl.querySelector('#studio-toggle-code')?.addEventListener('click', event => {
      const panel = rootEl.querySelector('#studio-code-panel')
      const body = rootEl.querySelector('#studio-body')
      if (!panel || !body) return
      const nextHidden = !panel.hidden
      panel.hidden = nextHidden
      body.classList.toggle('code-hidden', nextHidden)
      event.currentTarget.setAttribute('aria-pressed', String(!nextHidden))
      resize()
    })
    rootEl.querySelectorAll('[data-manual-test]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.manualTest
        manualOverrides[key] = !manualOverrides[key]
        btn.setAttribute('aria-pressed', String(manualOverrides[key]))
        onPlaySfx?.(manualOverrides[key] ? 'switchOn' : 'switchOff')
      })
    })
    rootEl.querySelector('#studio-back')?.addEventListener('click', () => onBack?.())

    // Interactive house environment sliders -> feed real sensors in Lab circuit!
    const bindEnvRange = (id, valId, suffix, setter) => {
      const input = rootEl.querySelector(id)
      const valEl = rootEl.querySelector(valId)
      if (!input) return
      input.addEventListener('input', () => {
        const v = Number(input.value)
        if (valEl) valEl.textContent = `${v}${suffix}`
        setter(v)
        onEnvironmentChange?.({ light: simLight, temp: simTemp, distance: simDistance, moisture: simMoisture })
      })
    }
    bindEnvRange('#house-env-light', '#house-env-light-val', '%', v => { simLight = v; updateAtmosphere() })
    bindEnvRange('#house-env-temp', '#house-env-temp-val', '°C', v => { simTemp = v })
    bindEnvRange('#house-env-dist', '#house-env-dist-val', ' cm', v => { simDistance = v; updateVisitorPosition() })
    bindEnvRange('#house-env-soil', '#house-env-soil-val', '%', v => { simMoisture = v })

    window.addEventListener('resize', () => { if (active) resize() })
    window.addEventListener('keydown', event => {
      if (!active) return
      const inEditor = event.target?.matches?.('textarea, input, [contenteditable]')
      if (inEditor) return
      if ((event.ctrlKey || event.metaKey) && (event.key === 'z' || event.key === 'Z')) {
        event.preventDefault()
        undo()
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && hoveredCell) {
        event.preventDefault()
        eraseCell(hoveredCell)
      }
    })
    new ResizeObserver(() => { if (active) resize() }).observe(canvasHostEl)

    rebuildHouseMesh()
    updateAtmosphere()
    setTool('wall')
  }

  function open() {
    ensureInitialized()
    rootEl.hidden = false
    active = true
    resize()
    if (!animFrame) loop()
  }

  function close() {
    active = false
    if (animFrame) {
      cancelAnimationFrame(animFrame)
      animFrame = 0
    }
    renderPreview([])
    rootEl.hidden = true
  }

  return {
    open,
    close,
    isOpen: () => active,
  }
}
