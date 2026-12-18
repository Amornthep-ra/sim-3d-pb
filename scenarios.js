import * as THREE from 'three'
import { addBox, addCyl, stdMat, disposeScene } from './parts-three.js'

export const SCENARIOS = Object.freeze({
  scene_home: 'บ้านอัจฉริยะ',
  scene_greenhouse: 'โรงเรือนอัจฉริยะ',
  scene_door: 'ประตูอัตโนมัติ',
  scene_parking: 'ลานจอดรถ',
  scene_traffic: 'สี่แยกไฟจราจร',
  scene_water: 'สถานีสูบน้ำ',
  scene_factory: 'สายพานโรงงาน',
  scene_security: 'ระบบรักษาความปลอดภัย',
})

const clamp = THREE.MathUtils.clamp

// Z is up. Angle the miniature inside its pivot so the front is visible from above.
export function buildScenario(type) {
  if (!Object.hasOwn(SCENARIOS, type)) throw new Error('Unknown scenario: ' + type)
  const group = new THREE.Group()
  const stage = new THREE.Group()
  group.add(stage)
  stage.rotation.set(-0.62, 0, -0.15)
  const root = new THREE.Group()
  stage.add(root)
  root.position.z = -22
  const navy = stdMat('#16253b')
  const slate = stdMat('#40546b')
  const ivory = stdMat('#fff3d8')
  const amber = stdMat('#ffae37')
  const coral = stdMat('#ef5546')
  const aqua = stdMat('#19bcae')
  const blue = stdMat('#2f72b5')
  const steel = stdMat('#b5cbd2', 0.36, 0.55)
  const glass = new THREE.MeshStandardMaterial({
    color: '#9fe6f3', transparent: true, opacity: 0.23, depthWrite: false, roughness: 0.2,
  })
  const box = (x,y,z,w,d,h,m,r=0,parent=root) => addBox(parent,w,d,h,x,y,z,m,r)
  const cyl = (x,y,z,r,h,m,axis='z',parent=root) => addCyl(parent,r,r,h,x,y,z,m,axis)
  function pivot(x,y,z) {
    const node = new THREE.Group()
    node.position.set(x,y,z)
    root.add(node)
    return node
  }
  function lamp(color) {
    const material = stdMat(color)
    const bright = material.color.clone()
    return {
      material,
      set(on) {
        material.color.copy(bright).multiplyScalar(on ? 1 : 0.14)
        material.emissive.copy(bright).multiplyScalar(on ? 0.88 : 0)
      },
    }
  }
  function car(x,y,paint) {
    const body = pivot(x,y,0)
    box(0,0,10,46,24,11,paint,4,body)
    box(-2,0,17,24,21,10,navy,4,body)
    box(-2,0,22,16,20,2,paint,1,body)
    for (const side of [-1,1]) {
      box(23,side*7,11,1,6,3,ivory,0,body)
      for (const axle of [-14,14]) {
        cyl(axle,side*11,6,6,4,navy,'y',body)
        cyl(axle,side*13,6,3,1,steel,'y',body)
      }
    }
    return body
  }
  function rotor(x,y,z) {
    cyl(x,y,z,15,4,navy,'y')
    const hub = pivot(x,y-3,z)
    for (let i=0;i<3;i++) {
      const a = i*2*Math.PI/3
      box(7*Math.cos(a),0,7*Math.sin(a),12,2,5,aqua,1,hub).rotation.y = -a
    }
    cyl(0,-1,0,3,4,ivory,'y',hub)
    return hub
  }
  box(0,0,-5,160,102,10,navy,4)
  box(0,0,-1,156,98,2,slate,1)
  box(0,-51,-5,45,1,2,aqua)
  let update
  if (type === 'scene_home') {
    const windows = lamp('#ffcd63')
    box(-8,10,22,100,54,44,ivory,2)
    box(-8,10,44,112,62,4,coral,1)
    for (const side of [-1,1]) {
      box(-8,10+16*side,55,112,40,4,coral,1).rotation.x = -side*0.54
      box(-8,10+16*side,55,110,38,3,amber).rotation.x = -side*0.54
    }
    box(-8,10,65,113,4,4,coral,1)
    for (const x of [-40,24]) {
      box(x,-18,24,24,3,22,navy)
      box(x,-20,24,20,2,18,windows.material)
      box(x,-21,24,2,2,19,navy)
    }
    box(-8,-18,16,20,4,32,blue,1)
    cyl(-2,-21,15,2,2,amber,'y')
    for (let i=0;i<3;i++) box(-8,-24-i*9,1,22,7,2,steel)
    box(59,-7,13,29,18,26,steel,2)
    const fan = rotor(59,-16,16)
    update = s => {
      windows.set(s.led)
      fan.rotation.y = s.seconds*s.fan*6
    }
  } else if (type === 'scene_greenhouse') {
    const leaf = stdMat('#7cd363')
    const soil = stdMat('#945535')
    for (const y of [-21,19]) {
      box(0,y,7,130,32,14,amber,2)
      box(0,y,14,126,28,2,soil)
      for (let x=-50;x<=50;x+=25) {
        cyl(x,y,23,1.6,16,aqua)
        for (const side of [-1,1]) {
          const blade = new THREE.Mesh(new THREE.SphereGeometry(1,10,6),leaf)
          blade.scale.set(10,5,3)
          blade.position.set(x+side*6,y,27+side*2)
          blade.rotation.y = -side*0.55
          root.add(blade)
        }
      }
    }
    for (const side of [-1,1]) {
      box(0,side*40,23,139,1,46,glass)
      box(0,side*20,56,139,45,1,glass).rotation.x = -side*0.465
      for (const x of [-69,0,69]) {
        box(x,side*40,23,3,3,46,ivory)
        box(x,side*20,56,3,46,3,ivory).rotation.x = -side*0.465
      }
    }
    box(0,0,66,142,3,3,aqua)
    const fan = rotor(48,33,35)
    update = s => {
      soil.color.set(s.moisture < 30 ? '#bc8757' : '#644031')
      leaf.color.setHSL(0.08 + 0.22*clamp(s.moisture/50,0,1),0.63,0.32+s.light*0.002)
      fan.rotation.y = s.seconds*s.fan*6
    }
  } else if (type === 'scene_door') {
    for (const side of [-1,1]) {
      box(side*66,8,30,19,18,60,ivory,2)
      box(side*66,8,60,22,20,4,amber)
    }
    box(0,8,61,120,6,5,steel)
    const gate = pivot(-56,8,0)
    for (const z of [7,49]) box(55,0,z,110,5,5,aqua,1,gate)
    for (let i=0;i<10;i++) box(5+i*11,0,28,5,3,39,blue,0,gate)
    const signal = lamp('#63ffab')
    cyl(66,-3,43,5,4,signal.material,'y')
    update = s => {
      gate.rotation.z = -Math.PI*s.angle/360
      signal.set(s.detected || s.angle > 0)
    }
  } else if (type === 'scene_parking') {
    for (const y of [-30,28]) box(0,y,0.5,150,2,1,ivory)
    const auto = car(-20,0,amber)
    box(28,-34,15,13,13,30,coral,2)
    const arm = pivot(28,-30,28)
    box(0,32,0,4,64,5,ivory,0,arm)
    for (let i=0;i<4;i++) box(0,9+i*14,0,4.2,7,5.2,coral,0,arm)
    const sign = lamp('#64ffbd')
    cyl(28,-41,18,4,2,sign.material,'y')
    update = s => {
      auto.position.x = 0-clamp(s.distance,0,50)
      arm.rotation.x = Math.PI*s.angle/360
      sign.set(s.led || s.angle > 0)
    }
  } else if (type === 'scene_traffic') {
    for (const x of [-52,52]) {
      for (const y of [-36,36]) box(x,y,2,48,22,4,steel,1)
      for (const dx of [-13,0,13]) box(x+dx,0,0.6,9,2,1,amber)
    }
    for (let i=-2;i<=2;i++) box(-35,i*9,0.6,9,5,1,ivory)
    const lamps = ['#ff342d','#ffbe17','#38f387'].map(lamp)
    cyl(42,29,19,3,38,steel)
    box(42,29,52,20,10,45,navy,3)
    lamps.forEach((l,i)=>cyl(42,22,66-14*i,6,5,l.material,'y'))
    const auto = car(-55,-13,aqua)
    update = s => {
      lamps.forEach((l,i)=>l.set(s.leds[i] ?? (i===0 && s.led)))
      auto.position.x = s.leds[2] ? (s.seconds*14)%110-55 : -54
    }
  } else if (type === 'scene_water') {
    cyl(-25,0,4,36,8,navy)
    cyl(-25,0,37,33,60,glass)
    const fluid = cyl(-25,0,37,32,60,stdMat('#008ee7'))
    cyl(-25,0,68,35,4,steel)
    for (let i=0;i<=5;i++) box(-25,-33.5,9+11*i,i%5 ? 7 : 14,2,1,ivory)
    cyl(34,0,14,12,42,aqua,'x')
    cyl(49,0,14,14,8,amber,'x')
    cyl(51,0,43,4,58,steel)
    cyl(13,0,72,4,84,steel,'x')
    const status = lamp('#49ff99')
    cyl(34,-13,14,5,3,status.material,'y')
    update = s => {
      fluid.visible = s.level > 0
      fluid.scale.z = 1
      fluid.scale.y = Math.max(0.001,s.level/100)
      fluid.position.z = 7+30*fluid.scale.y
      status.set(s.pump)
    }
  } else if (type === 'scene_factory') {
    box(0,0,11,144,43,20,navy,4)
    for (const y of [-24,24]) box(0,y,13,150,6,13,amber,2)
    for (let i=-6;i<=6;i++) cyl(i*11,0,21,5,40,steel,'y')
    for (const y of [-28,28]) box(37,y,35,6,6,70,blue)
    box(37,0,68,9,62,7,blue)
    const status = lamp('#ff413b')
    cyl(37,0,75,4,7,status.material)
    const parcels = [-1,1].map(i=>{
      const parcel = pivot(i*30,0,26)
      box(0,0,11,24,22,22,stdMat('#dd9753'),1,parcel)
      box(0,0,11,5,22.3,22.3,ivory,0,parcel)
      return parcel
    })
    update = s => {
      status.set(s.detected)
      parcels.forEach((p,i)=>{p.position.x = (s.seconds*18*s.motor+i*60+30)%120-60})
    }
  } else {
    box(0,27,28,146,9,56,ivory,1)
    for (let i=-3;i<=3;i++) box(i*20,22,28,2,2,56,steel)
    box(0,17,36,45,15,32,navy,4)
    cyl(0,7,36,12,9,steel,'y')
    cyl(0,1,36,9,5,blue,'y')
    cyl(0,-2,36,5,2,navy,'y')
    const alarm = lamp('#ff2626')
    for (const x of [-52,52]) {
      cyl(x,0,12,5,24,slate)
      cyl(x,0,32,7,16,alarm.material)
    }
    const beam = box(0,0,30,100,1,1,alarm.material)
    const visitor = pivot(0,-30,0)
    cyl(0,0,12,7,24,amber,'z',visitor)
    cyl(0,0,30,6,12,ivory,'z',visitor)
    update = s => {
      visitor.position.y = -clamp(s.distance,0,36)
      beam.visible = !s.detected
      alarm.set(s.buzzer || s.detected || s.led)
    }
  }
  const state = { light:55, moisture:45, level:65, angle:0, distance:30, fan:0, motor:0, seconds:0, leds:[] }
  function setSimState(next) {
    Object.assign(state,next)
    update(state)
  }
  setSimState({})
  return {group, setSimState, tick:()=>false, dispose:()=>disposeScene(group)}
}
