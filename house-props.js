import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Y-up, front toward +Z. Each instance owns its geometry and materials.
export function makeProp(type, color) {
  const root = new THREE.Group()
  const palette = new Map()
  const oak = '#ad7049', cream = '#fff1d8', dark = '#263549', brass = '#e7b363'
  const accent = color || '#469f99'
  function mesh(geometry, paint, x,y,z, parent=root) {
    if (!palette.has(paint)) palette.set(paint,new THREE.MeshStandardMaterial({color:paint,roughness:.73}))
    const obj = new THREE.Mesh(geometry,palette.get(paint))
    obj.castShadow = obj.receiveShadow = true
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  const box = (x,y,z,w,h,d,c,r=0,p) =>
    mesh(r ? new RoundedBoxGeometry(w,h,d,1,r) : new THREE.BoxGeometry(w,h,d),c,x,y,z,p)
  const cyl = (x,y,z,r,h,c,b=r,p) =>
    mesh(new THREE.CylinderGeometry(r,b,h,16),c,x,y,z,p)
  function oval(x,y,z,w,h,d,c) {
    const item = mesh(new THREE.IcosahedronGeometry(1,1),c,x,y,z)
    item.scale.set(w,h,d)
    return item
  }
  function feet(dx,dz,h) {
    for (const i of [-1,1]) for(const k of [-1,1]) cyl(dx*i,h/2,dz*k,.036,h,oak,.026)
  }
  function glow(obj, litColor, power=1) {
    obj.material = obj.material.clone()
    root.userData.update = state => {
      obj.material.emissive.set(state.on ? litColor : 0)
      obj.material.emissiveIntensity = state.on ? power : 0
    }
  }
  if (type==='tree' || type==='shrub') {
    const tree = type==='tree'
    const y=tree ? .88 : .2
    if (tree) {
      cyl(0,.42,0,.064,.84,oak,.106)
      cyl(-.09,.56,0,.04,.34,oak).rotation.z=.65
    }
    oval(-.17,y,-.04,.29,tree ? .35:.22,.3,accent)
    oval(.19,y,.08,.25,tree ? .33:.2,.28,'#49895a')
    oval(0,y+(tree ? .26:.095),0,.31,tree ? .34:.23,.32,'#87bf60')
    oval(-.09,y,.23,.18,.18,.2,'#67ac60')
  } else if (type==='plant') {
    cyl(0,.13,0,.2,.26,accent,.14)
    cyl(0,.25,0,.21,.05,cream)
    cyl(0,.28,0,.18,.012,'#4f3628')
    for (let i=0;i<10;i++) {
      const a=i*2.4
      const leaf=oval(.11*Math.sin(a),.44+.04*(i%3),.11*Math.cos(a),.078,.23,.043,['#6cab53','#91c359','#277b59'][i%3])
      leaf.rotation.set(.5+i%3*.2,a,0,'YXZ')
    }
  } else if (type==='sofa') {
    feet(.35,.2,.11)
    box(0,.16,0,.94,.15,.62,accent,.04)
    box(0,.355,-.237,.91,.415,.16,accent,.065)
    for (const side of [-1,1]) {
      box(side*.41,.3,.04,.124,.23,.55,accent,.05)
      box(side*.174,.263,.07,.34,.116,.46,accent,.04)
      const cushion = box(side*.23,.405,-.078,.19,.19,.105,side>0?brass:cream,.045)
      cushion.rotation.set(-.22,0,.21*side)
    }
  } else if (type==='bed') {
    feet(.31,.389,.09)
    box(0,.165,0,.78,.18,.94,oak,.03)
    box(0,.3,-.45,.79,.48,.085,oak,.024)
    box(0,.28,0,.748,.14,.86,cream,.044)
    box(0,.335,.145,.767,.09,.603,accent,.027)
    box(0,.385,-.112,.77,.049,.12,accent,.018)
    box(0,.384,.316,.75,.015,.036,cream)
    for(const i of [-1,1]) box(.176*i,.39,-.298,.328,.107,.19,cream,.046)
  } else if (type==='table' || type==='chair') {
    const chair=type==='chair'
    feet(chair ? .176:.34,chair ? .167:.254,chair ? .31:.51)
    if(chair) {
      box(0,.32,0,.46,.08,.45,accent,.025)
      box(0,.51,-.201,.45,.377,.06,oak,.024)
    } else {
      box(0,.535,0,.88,.071,.68,accent,.032)
      for (const i of [-1,1]) cyl(i*.23,.58,0,.12,.018,cream)
      cyl(0,.611,0,.062,.08,brass,.088)
    }
  } else if(type==='rug') {
    box(0,.01,0,.94,.018,.78,accent,.008)
    for(const i of [-1,1]) for (const dz of [.299,.341]) box(0,.022,i*dz,.917,.004,.017,cream)
    box(0,.022,0,.27,.004,.27,cream).rotation.y=Math.PI/4
    box(0,.025,0,.196,.004,.196,accent).rotation.y=Math.PI/4
  } else if(type==='car') {
    box(0,.206,0,.571,.211,.94,accent,.085)
    box(0,.34,-.044,.493,.215,.51,'#354d61',.076)
    box(0,.438,-.044,.47,.052,.383,accent,.043)
    for(const side of [-1,1]) {
      box(.171*side,.21,.467,.118,.053,.03,cream,.01)
      box(.171*side,.215,-.467,.127,.059,.03,'#f65749',.01)
      for(const end of [-1,1]) {
        cyl(side*.269,.11,end*.28,.11,.071,dark).rotation.z=Math.PI/2
        cyl(side*.308,.11,end*.28,.057,.012,'#c7ced5').rotation.z=Math.PI/2
      }
    }
    box(0,.151,.475,.25,.045,.021,dark)
  } else if(type==='door' || type==='window') {
    const door=type==='door'
    const low=door?0:.43
    const frame=door ? dark : accent
    for(const side of [-1,1]) box(side*.46,(low+1.25)/2,0,.08,1.25-low,.115,frame)
    box(0,1.213,0,.9,.074,.115,frame)
    if(door) {
      const pivot=new THREE.Group()
      pivot.position.x=-.42
      root.add(pivot)
      box(.42,.586,0,.833,1.165,.056,accent,.01,pivot)
      for(const y of [.305,.865]) box(.41,y,.032,.647,.406,.021,accent,.009,pivot)
      box(.74,.58,.061,.117,.027,.079,brass,.01,pivot)
      root.userData.update = state => {
        pivot.rotation.y=-THREE.MathUtils.degToRad(THREE.MathUtils.clamp(state.angle ?? (state.on?90:0),0,180))
      }
    } else {
      // Keep the original wall material below and around the opening so a
      // window replacement never leaves a see-through gap in the wall.
      box(0,low/2,0,1,low,.14,accent)
      box(0,low,0,1,.065,.165,frame)
      box(0,.815,0,.038,.735,.075,frame)
      const glass=box(0,.815,0,.84,.729,.022,'#a9e5ef')
      Object.assign(glass.material,{transparent:true,opacity:.36,depthWrite:false})
    }
  } else if(type==='lamp') {
    cyl(0,.032,0,.164,.064,dark)
    cyl(0,.462,0,.025,.864,brass)
    cyl(0,.899,0,.114,.28,accent,.252)
    glow(oval(0,.789,0,.157,.095,.157,cream),'#ffb349',2)
    const bulb = root.userData.update
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.4,3.4),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`varying vec2 pos;
        void main(){pos=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 pos;
        void main(){float a=1.-smoothstep(0.,1.,length(pos));
          gl_FragColor=vec4(1.,.66,.12,a*.78);}`,
    }))
    spill.rotation.x = -Math.PI/2
    spill.position.y = .027
    spill.raycast = () => {}
    root.add(spill)
    root.userData.update = state => {
      bulb(state)
      spill.visible = !!state.on
    }
  } else if(type==='fan') {
    cyl(0,.042,0,.203,.084,accent)
    cyl(0,.337,0,.038,.61,dark)
    mesh(new THREE.TorusGeometry(.344,.021,8,48),dark,0,.654,.079)
    const blades=new THREE.Group()
    blades.position.set(0,.654,.079)
    root.add(blades)
    for(let i=0;i<3;i++) {
      const a=i*Math.PI*2/3
      box(.175*Math.cos(a),.175*Math.sin(a),0,.277,.117,.05,accent,.045,blades).rotation.z=a
    }
    cyl(0,.654,.116,.072,.074,cream).rotation.x=Math.PI/2
    const breeze = new THREE.Group()
    root.add(breeze)
    for (const side of [-1,0,1]) {
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side*.15,.65,.2),
        new THREE.Vector3(side*.26,.63,.8),
        new THREE.Vector3(side*.45,.78,side===0?1.7:1.45),
      ])
      const line = new THREE.Mesh(new THREE.TubeGeometry(path,12,.034,5,false),
        new THREE.MeshBasicMaterial({color:0x6deaff,transparent:true,depthWrite:false}))
      line.raycast = () => {}
      breeze.add(line)
    }
    root.userData.update = (state, dt = 0) => {
      const speed = state.on ? state.speed ?? 1 : 0
      blades.rotation.z -= speed * dt * 13
      breeze.visible = speed > 0
      breeze.position.z = .18 + .18 * Math.sin(blades.rotation.z*.45)
      return speed > 0
    }
  } else if(type==='television') {
    box(0,.213,0,.91,.426,.303,oak,.019)
    box(0,.451,0,.388,.068,.15,dark,.018)
    box(0,.747,0,.923,.54,.068,dark,.022)
    glow(box(0,.747,.039,.87,.479,.018,'#152234'),'#4dcafa')
  } else if(type==='line_sensor') {
    // Floor-mounted smart path / robot 5-channel line tracking bar
    box(0,.025,0,.86,.03,.32,'#e2e8f0',.008)
    box(0,.042,0,.18,.006,.32,'#111827')
    box(0,.105,0,.74,.09,.24,'#142540',.02)
    const leds = []
    for (let i = 0; i < 5; i++) {
      const lx = -.24 + i * .12
      box(lx,.075,.07,.065,.04,.06,'#0f172a',.008)
      const led = cyl(lx,.165,0,.028,.025,'#1e3a2f')
      led.material = led.material.clone()
      leds.push(led)
    }
    root.userData.update = state => {
      const norm = THREE.MathUtils.clamp((state.linePos ?? 50) / 100, 0, 1) * 4
      leds.forEach((led, i) => {
        const hit = Boolean(state.on) && Math.abs(norm - i) < 0.85
        led.material.emissive.set(hit ? '#22c55e' : 0)
        led.material.emissiveIntensity = hit ? 2.4 : 0
      })
    }
  } else if(type==='color_sensor') {
    // Smart RGB color detector node with live colored optical ring
    box(0,.095,0,.46,.17,.46,'#2d1c5a',.035)
    cyl(0,.19,0,.14,.045,'#111827')
    const lens = cyl(0,.22,0,.095,.03,'#7dd3fc')
    lens.material = lens.material.clone()
    const halo = mesh(new THREE.TorusGeometry(.16,.024,10,24),'#ef4444',0,.215,0)
    halo.rotation.x = Math.PI / 2
    halo.material = halo.material.clone()
    root.userData.update = state => {
      const c = new THREE.Color(
        THREE.MathUtils.clamp((state.r ?? 220) / 255, 0, 1),
        THREE.MathUtils.clamp((state.g ?? 60) / 255, 0, 1),
        THREE.MathUtils.clamp((state.b ?? 60) / 255, 0, 1),
      )
      halo.material.color.copy(c)
      halo.material.emissive.copy(c)
      halo.material.emissiveIntensity = state.on ? 2.2 : 0.35
      lens.material.emissive.set(state.on ? '#e0f2fe' : 0)
      lens.material.emissiveIntensity = state.on ? 1.4 : 0
    }
  } else if(type==='imu_sensor') {
    // Smart 6-axis Gyro / tilt sensor with live tilting gimbal indicator
    box(0,.085,0,.48,.15,.48,'#1550a8',.035)
    box(0,.17,0,.16,.04,.16,'#111827',.01)
    const led = cyl(.15,.175,.12,.032,.025,'#1e3a2f')
    led.material = led.material.clone()
    const gimbal = new THREE.Group()
    gimbal.position.set(0,.34,0)
    root.add(gimbal)
    const ring = mesh(new THREE.TorusGeometry(.15,.02,10,24),'#38bdf8',0,0,0,gimbal)
    ring.rotation.x = Math.PI / 2
    const pointer = mesh(new THREE.ConeGeometry(.045,.15,12),'#f97316',0,0,.15,gimbal)
    pointer.rotation.x = Math.PI / 2
    root.userData.update = state => {
      gimbal.rotation.set(
        THREE.MathUtils.degToRad(state.pitch ?? 0),
        THREE.MathUtils.degToRad(-(state.yaw ?? 0)),
        THREE.MathUtils.degToRad(state.roll ?? 0),
        'YXZ',
      )
      led.material.emissive.set(state.on ? '#22c55e' : 0)
      led.material.emissiveIntensity = state.on ? 2.2 : 0
    }
  } else {
    const board=type==='board'
    box(0,.107,0,board ? .79:.455,.215,board ? .56:.444,accent,.032)
    box(-.06,.237,0,.211,.08,.237,dark,.008)
    if(board) for(let i=0;i<8;i++) for(const j of [-1,1]) box(-.311+i*.087,.24,j*.21,.043,.053,.054,brass)
    glow(cyl(.132,.238,0,.048,.044,'#184943'),'#47ffac',2)
  }
  return root
}
