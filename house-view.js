import * as THREE from 'three'
import { makeProp } from './house-props.js'
import { size as SIDE } from './house-plan.js'
import { shapeTool } from './house-drawing.js'

const HALF = SIDE / 2
const blank = '#3e5264'
const palette = { grass:'#8cb469', wood:'#dcab77', tile:'#ede8d6', stone:'#a1abba', water:'#42bbd0' }
const clamp = THREE.MathUtils.clamp

// Tileable surface details baked once. No external assets or texture downloads.
function surfaceMap(type) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  c.fillStyle = palette[type] ?? blank
  c.fillRect(0, 0, 128, 128)
  let seed = 32
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  if (type === 'wood') {
    for (let row = 0; row < 5; row++) {
      const y = row * 25.6
      c.fillStyle = 'rgba(70,35,13,' + (random() * .13) + ')'
      c.fillRect(0, y, 128, 25.6)
      c.fillStyle = '#703d2055'
      c.fillRect(0, y, 128, 1.5)
      c.fillRect(row % 2 ? 32 : 96, y, 1.4, 25.6)
    }
  }
  if (type === 'tile' || type === 'stone') {
    c.strokeStyle = '#36455240'
    c.lineWidth = 2
    c.strokeRect(0, 0, 128, 128)
    if (type === 'tile') {
      c.strokeRect(0, 0, 64, 64)
      c.strokeRect(64, 64, 64, 64)
    }
  }
  const samples = type === 'water' ? 22 : type === 'grass' ? 200 : 520
  for (let i = 0; type && i < samples; i++) {
    c.fillStyle = random() < .5 ? '#ffffff20' : '#27311712'
    const x = random() * 128, y = random() * 128
    if (type === 'grass') c.fillRect(x,y,3,6)
    else if (type === 'water') c.fillRect(x,y,10 + random()*18,3)
    else c.fillRect(x,y,type === 'wood' ? 24 : 2,1)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function createHouseView(container, { paint, endStroke, inspect, preview: onPreview, finishShape, moveItem, canMove = () => true }) {
  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const canvas = renderer.domElement
  Object.assign(canvas.style, { width:'100%', height:'100%', display:'block', touchAction:'none' })
  canvas.setAttribute('aria-label','พื้นที่สร้างบ้าน 3 มิติ')
  container.append(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,120)
  const sun = new THREE.DirectionalLight(0xffefda, 2.15)
  sun.position.set(-12,21,8)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left:-16, right:16, top:16, bottom:-16, near:1, far:60 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias = .012
  sun.shadow.bias = -.00022
  scene.add(sun, new THREE.HemisphereLight(0xecf7ff,0xffdfc7,1.85))

  const box = (w,h,d,color) => new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
    new THREE.MeshStandardMaterial({ color, roughness:.82 }))
  const base = box(20.16,.38,20.16,0x263e51)
  base.position.y = -.215
  const trim = box(20.04,.045,20.04,0x60cbbf)
  trim.position.y = -.417
  scene.add(base,trim)
  const grid = new THREE.GridHelper(SIDE,SIDE,0xe1f8ff,0xe1f8ff)
  grid.position.y = .007
  grid.material.transparent = true
  grid.material.opacity = .22
  grid.material.depthWrite = false
  scene.add(grid)

  // Batch the entire plot in at most six draw calls, independent of tile count.
  const plane = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI / 2)
  const floors = new Map()
  for (const type of [null, ...Object.keys(palette)]) {
    const layer = new THREE.InstancedMesh(plane, new THREE.MeshStandardMaterial({
      map:surfaceMap(type), roughness:type === 'water' ? .23 : .9,
    }), SIDE*SIDE)
    layer.count = 0
    layer.receiveShadow = true
    layer.frustumCulled = false
    floors.set(type,layer)
    scene.add(layer)
  }
  const xOf = i => i % SIDE - HALF + .5
  const zOf = i => Math.floor(i / SIDE) - HALF + .5
  function marker(color, opacity) {
    const part = new THREE.Mesh(new THREE.PlaneGeometry(.98,.98),
      new THREE.MeshBasicMaterial({color, transparent:true, opacity, depthTest:false, depthWrite:false}))
    part.rotation.x = -Math.PI / 2
    part.visible = false
    part.renderOrder = 10
    scene.add(part)
    return part
  }
  const selection = marker(0x42e8ca,.46)
  const hover = marker(0x8be4ff,.36)
  function mark(part, i) {
    part.visible = i >= 0 && i < SIDE*SIDE
    if (part.visible) part.position.set(xOf(i), .015, zOf(i))
  }

  const entries = new Map()
  let frame = 0, last = 0, disposed = false
  function invalidate() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw)
  }
  function draw(now) {
    frame = 0
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0
    last = now
    let active = false
    for (const {group,state} of entries.values()) {
      const update = group.userData.update
      if (update && update(state,dt)) active = true
    }
    renderer.render(scene,camera)
    if (active) invalidate()
    else last = 0
  }

  function disposeTree(root) {
    const assets = new Set()
    root.traverse(obj => {
      if (obj.geometry) assets.add(obj.geometry)
      if (obj.isInstancedMesh) obj.dispose()
      for (const mat of [obj.material].flat()) {
        if (!mat) continue
        assets.add(mat)
        if (mat.map) assets.add(mat.map)
      }
    })
    for (const asset of assets) asset.dispose()
  }

  const tileMatrix = new THREE.Matrix4()
  const ghost = new THREE.InstancedMesh(new THREE.PlaneGeometry(.94,.94).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({transparent:true,opacity:.55,depthTest:false,depthWrite:false}), SIDE*SIDE)
  ghost.frustumCulled = false
  ghost.count = 0
  ghost.renderOrder = 9
  scene.add(ghost)
  const marquee = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({
    color:0xff5454, transparent:true, opacity:.78, depthTest:false, depthWrite:false,
  }))
  marquee.visible = false
  marquee.renderOrder = 10
  scene.add(marquee)
  function preview(cells,valid,danger=false) {
    ghost.material.color.set(danger || !valid ? 0xff5454 : 0x38efc0)
    ghost.count = cells.length
    cells.forEach((i,k)=>ghost.setMatrixAt(k,tileMatrix.makeTranslation(xOf(i),.02,zOf(i))))
    ghost.instanceMatrix.needsUpdate = true
    if (danger && cells.length) {
      const cols=cells.map(i=>i%SIDE), rows=cells.map(i=>Math.floor(i/SIDE))
      const left=Math.min(...cols)-HALF, right=Math.max(...cols)-HALF+1
      const top=Math.min(...rows)-HALF, bottom=Math.max(...rows)-HALF+1
      const points=[[left,.035,top],[right,.035,top],[right,.035,bottom],[left,.035,bottom],[left,.035,top]].map(p=>new THREE.Vector3(...p))
      marquee.geometry.dispose()
      marquee.geometry = new THREE.BufferGeometry().setFromPoints(points)
      marquee.visible=true
    } else marquee.visible=false
    invalidate()
  }
  function clearPreview() {
    ghost.count = 0
    marquee.visible = false
    invalidate()
  }
  let floorLayout = ''
  const off = {on:false,speed:0,angle:0}
  const connected = cell => ['wall','door','window'].includes(cell?.item)
  function wallShape(color, links) {
    const group = new THREE.Group()
    // The centre post closes the tiny diagonal gaps that separate rotated tiles.
    const add = (w,d,x=0,z=0) => {
      const part = box(w,1.25,d,color)
      part.position.set(x,.625,z)
      group.add(part)
    }
    add(.14,.14)
    if (links.north) add(.14,.5,0,-.25)
    if (links.south) add(.14,.5,0,.25)
    if (links.west) add(.5,.14,-.25,0)
    if (links.east) add(.5,.14,.25,0)
    return group
  }
  function render(plan,selected,states) {
    if (disposed) return
    const nextFloorLayout = plan.map(cell=>cell.floor+'|'+cell.item).join(',')
    if (nextFloorLayout !== floorLayout) {
      floorLayout = nextFloorLayout
      for (const layer of floors.values()) layer.count = 0
      plan.forEach(({floor,item},i) => {
        const batch = floors.get(floor) ?? floors.get(null)
        let width=1, depth=1, offsetX=0, offsetZ=0
        if (['wood','tile'].includes(floor) && connected({item})) {
          const x=i%SIDE, z=Math.floor(i/SIDE)
          const indoor = n => ['wood','tile'].includes(plan[n]?.floor)
          const west=x>0 && indoor(i-1), east=x<SIDE-1 && indoor(i+1)
          const north=z>0 && indoor(i-SIDE), south=z<SIDE-1 && indoor(i+SIDE)
          if (west !== east) { width=.5; offsetX=west ? -.25 : .25 }
          if (north !== south) { depth=.5; offsetZ=north ? -.25 : .25 }
        }
        tileMatrix.makeScale(width,1,depth).setPosition(xOf(i)+offsetX,0,zOf(i)+offsetZ)
        batch.setMatrixAt(batch.count++,tileMatrix)
      })
      for (const layer of floors.values()) layer.instanceMatrix.needsUpdate = true
    }
    plan.forEach(({ item,color,turn,unitId },i) => {
      const x = i % SIDE, z = Math.floor(i / SIDE)
      const links = item === 'wall' ? {
        north: z > 0 && connected(plan[i-SIDE]),
        south: z < SIDE-1 && connected(plan[i+SIDE]),
        west: x > 0 && connected(plan[i-1]),
        east: x < SIDE-1 && connected(plan[i+1]),
      } : null
      const join = links && Object.entries(links).filter(([,value]) => value).map(([key]) => key).join(',')
      let entry = entries.get(i)
      if (entry && (entry.item !== item || entry.color !== color || entry.join !== join)) {
        scene.remove(entry.group)
        disposeTree(entry.group)
        entries.delete(i)
        entry = null
      }
      if (!item) return
      if (!entry) {
        const group = item === 'wall' && join ? wallShape(color,links) :
          item === 'wall' ? box(1,1.25,.14,color) : makeProp(item,color)
        group.position.set(xOf(i),item === 'wall' && !join ? .625 : 0,zOf(i))
        group.traverse(child => {
          if (child.isMesh) {
            child.castShadow = !child.material.transparent
            child.receiveShadow = true
          }
        })
        scene.add(group)
        entry = {item,color,join,group}
        entries.set(i,entry)
      }
      // Joined walls follow their neighbours; isolated walls retain the chosen heading.
      entry.group.rotation.y = item === 'wall' && join ? 0 : turn * Math.PI/2
      entry.movable = unitId == null && !['wall','door','window','fan'].includes(item)
      entry.state = states?.get(unitId) ?? off
    })
    mark(selection,selected)
    invalidate()
  }

  let tool = 'select', heading = Math.PI/4, overhead = false, mag = 1
  const center = new THREE.Vector3()
  function position() {
    const width = container.clientWidth || 1, height = container.clientHeight || 1
    const unit = (overhead ? Math.min(width,height)/21.6 : Math.min(width/30,height/27)) * mag
    camera.left = -width/(2*unit)
    camera.right = -camera.left
    camera.top = height/(2*unit)
    camera.bottom = -camera.top
    const angle = overhead ? Math.PI/2 : .85
    camera.position.set(Math.sin(heading)*Math.cos(angle),Math.sin(angle),Math.cos(heading)*Math.cos(angle))
      .multiplyScalar(55).add(center)
    camera.up.set(-Math.sin(heading)*Math.sin(angle),Math.cos(angle),-Math.cos(heading)*Math.sin(angle))
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    invalidate()
  }
  function resize() {
    if (disposed) return
    const width = container.clientWidth, height = container.clientHeight
    if (width < 2 || height < 2) return
    renderer.setSize(width,height,false)
    position()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  const ray = new THREE.Raycaster()
  const ground = new THREE.Plane(new THREE.Vector3(0,1,0),0)
  function planeAt(event) {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera({x:2*(event.clientX-r.left)/r.width-1,y:1-2*(event.clientY-r.top)/r.height},camera)
    return ray.ray.intersectPlane(ground,new THREE.Vector3())
  }
  function indexAt(event) {
    const p = planeAt(event)
    if (['select','door','window','paint','erase'].includes(tool)) {
      const hits = ray.intersectObjects([...entries.values()].map(x => x.group),true)
      if (hits.length) {
        let obj = hits[0].object
        while (obj.parent && obj.parent !== scene) obj = obj.parent
        return Math.floor(obj.position.z+HALF)*SIDE+Math.floor(obj.position.x+HALF)
      }
    }
    if (!p || p.x < -HALF || p.z < -HALF || p.x >= HALF || p.z >= HALF) return -1
    return Math.floor(p.z+HALF)*SIDE+Math.floor(p.x+HALF)
  }
  function translate(by) {
    center.add(by).clampScalar(-HALF,HALF)
    position()
  }
  function zoom(factor,event) {
    const anchor = event && planeAt(event)
    mag = clamp(mag * factor,.55,7)
    position()
    if (anchor) translate(anchor.sub(planeAt(event)))
  }
  function reset() {
    mag = 1
    center.set(0,0,0)
    overhead = false
    heading = Math.PI/4
    position()
  }
  function top() {
    overhead = true
    heading = 0
    position()
  }
  function rotate(dir) {
    heading += Math.sign(dir)*Math.PI/2
    position()
  }

  let drag = null
  function finish(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return
    const stroke = drag
    drag = null
    if (canvas.hasPointerCapture(stroke.id)) canvas.releasePointerCapture(stroke.id)
    if (stroke.moving) {
      clearPreview()
      if (event?.type === 'pointerup') {
        const dest = indexAt(event)
        if (dest === stroke.start || Math.hypot(event.clientX-stroke.x,event.clientY-stroke.y)<5) inspect(stroke.start)
        else if (dest >= 0) moveItem(stroke.start,dest)
      }
    } else if (stroke.shape) {
      clearPreview()
      if (event?.type === 'pointerup') finishShape(stroke.start,indexAt(event))
    } else if (!stroke.pan) endStroke()
    canvas.style.cursor = tool === 'pan' ? 'grab' : tool === 'select' ? 'pointer' : tool === 'erase' ? 'not-allowed' : 'crosshair'
  }
  function setTool(value) {
    finish()
    clearPreview()
    tool = value
    canvas.style.cursor = tool === 'pan' ? 'grab' : tool === 'select' ? 'pointer' : tool === 'erase' ? 'not-allowed' : 'crosshair'
    hover.visible = false
    invalidate()
  }
  function move(event) {
    if (drag && drag.id !== event.pointerId) return
    if (drag?.pan) {
      translate(drag.anchor.clone().sub(planeAt(event)))
      return
    }
    const i = indexAt(event)
    if (drag?.moving) {
      if (drag.last !== i) {
        drag.last = i
        preview(i<0?[]:[i],i===drag.start || !entries.has(i))
      }
      return
    }
    if (drag?.shape) {
      if (drag.last === i) return
      drag.last = i
      onPreview(drag.start,i)
      return
    }
    mark(hover,i)
    invalidate()
    if (!drag || drag.last === i) return
    const from = drag.last
    drag.last = i
    if (i < 0) return
    // Interpolate across skipped pointer samples on fast brush strokes.
    if (from >= 0) {
      const x = from % SIDE, y = Math.floor(from / SIDE)
      const dx = i % SIDE - x, dy = Math.floor(i / SIDE) - y
      const n = Math.max(Math.abs(dx),Math.abs(dy))
      for (let k=1;k<n;k++) paint(Math.round(y+dy*k/n)*SIDE+Math.round(x+dx*k/n))
    }
    paint(i)
  }
  canvas.onpointerdown = event => {
    if (drag) return
    event.preventDefault()
    const pan = tool === 'pan' || event.button !== 0
    const selecting = !pan && tool === 'select'
    const shape = !pan && shapeTool(tool)
    const start = shape || selecting ? indexAt(event) : -1
    if (selecting && (!moveItem || !entries.get(start)?.movable || !canMove(start))) return inspect(start)
    if (shape && start < 0) return
    if (shape || selecting) hover.visible = false
    canvas.setPointerCapture(event.pointerId)
    drag = {id:event.pointerId, pan, shape, start, moving:selecting, x:event.clientX, y:event.clientY, anchor:planeAt(event), last:-1}
    if (pan || selecting) canvas.style.cursor = 'grabbing'
    else move(event)
  }
  canvas.onpointermove = move
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finish
  canvas.onpointerleave = () => { hover.visible = false; invalidate() }
  canvas.oncontextmenu = event => event.preventDefault()
  canvas.onwheel = event => {
    event.preventDefault()
    zoom(Math.exp(-clamp(event.deltaY,-200,200)*.0018),event)
  }
  function dispose() {
    if (disposed) return
    disposed = true
    observer.disconnect()
    cancelAnimationFrame(frame)
    disposeTree(scene)
    entries.clear()
    sun.shadow.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
  return {render,preview,clearPreview,setTool,zoom,rotate,reset,top,resize,dispose}
}
