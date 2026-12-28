import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { ALL_BOARDS, nkpBoard, nkpV2Board, getBoardSockets, getBoardAliases, motorOutputs } from '../../nkp-board.js'
import { buildNkpV2Board } from '../../nkp-v2-three.js'
import { buildPartGroup, isPrinceBotPart } from '../../parts-three.js'
import { devices, emptyPlan, install, packPlan, readPlan } from '../../house-plan.js'
import { makeProp } from '../../house-props.js'
import { createSignalNetwork } from '../../circuit-power.js'
import { compile } from '../../arduino/compiler.js'
import { createInterpreter } from '../../arduino/interpreter.js'

function mockCanvasDocument() {
  return {
    createElement() {
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          lineJoin: 'round',
          font: '',
          textAlign: '',
          textBaseline: '',
          clearRect() {},
          fillRect() {},
          fillText() {},
          measureText: text => ({ width: String(text).length * 10 }),
          beginPath() {},
          closePath() {},
          moveTo() {},
          lineTo() {},
          stroke() {},
          strokeRect() {},
          arc() {},
          fill() {},
          save() {},
          restore() {},
          translate() {},
          rotate() {},
          scale() {},
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
        }),
      }
    },
  }
}

test('NKP_V2 board registers alongside NKP_ONE with full JST, 5 servo, and 6 two-terminal motor sockets', () => {
  assert.equal(ALL_BOARDS.length, 2)
  assert.equal(ALL_BOARDS[0].id, 'nkp_one')
  assert.equal(ALL_BOARDS[1].id, 'nkp_v2')

  const sockets = getBoardSockets('nkp_v2')
  const jstPorts = sockets.filter(s => s.isJst).map(s => s.port)
  const servoPorts = sockets.filter(s => s.isServo).map(s => s.port)
  const powerAndMotors = sockets.filter(s => !s.isJst && !s.isServo).map(s => s.name)

  assert.deepEqual(jstPorts, ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A12', 'A13', 'A14'])
  assert.deepEqual(servoPorts, ['SERVO1', 'SERVO2', 'SERVO3', 'SERVO4', 'SERVO5'])
  assert.deepEqual(powerAndMotors, [
    'M1', 'M1-', 'M2', 'M2-', 'M3', 'M3-', 'M4', 'M4-', 'M5', 'M5-', 'M6', 'M6-', '5V', 'GND',
  ])

  const aliases = getBoardAliases(nkpV2Board)
  assert.equal(aliases.A1, 'GPIO36')
  assert.equal(aliases.A7, 'GPIO14')
  assert.equal(aliases.SERVO5, 'GPIO19')
  assert.equal(aliases.M4, 'M4')
  assert.notEqual(getBoardAliases(nkpBoard).SERVO1, aliases.SERVO1)
})

test('NKP_V2 sketch compiles and executes 4 motors, 5 servos, analog(1..14), and IO13 button', () => {
  const sketch = `
#include <NKP_V2.h>
#include <Servo.h>

Servo arm;

void setup() {
  NKP_V2();
  arm.attach(SERVO5);
  arm.write(120);
  servo(5, 135);
  motor(3, 80);
  motor(4, -60);
  int s1 = analog(1);
  int s7 = analog(7);
  int s14 = analog(14);
  int btn = digitalRead(13);
  int boot = digitalRead(0);
  Serial.println(s1 + s7 + s14 + btn + boot);
  ao();
}

void loop() {}
`
  const program = compile(sketch, nkpV2Board)
  const events = []
  const hw = {
    mode(pin, val) { events.push(['mode', pin, val]) },
    write(pin, val) { events.push(['write', pin, val]) },
    read(fn, pin) {
      events.push(['read', fn, pin])
      if (fn === 'analogRead' && pin === 'GPIO36') return 100
      if (fn === 'analogRead' && pin === 'GPIO14') return 200
      if (fn === 'analogRead' && pin === 'GPIO27') return 300
      if (fn === 'digitalRead' && pin === 'GPIO13') return 1
      if (fn === 'digitalRead' && pin === 'GPIO0') return 0
      return 0
    },
    servoAttach(name, pin) { events.push(['servoAttach', name, pin]) },
    servoWrite(name, angle) { events.push(['servoWrite', name, angle]) },
    nkpServo(ch, angle) { events.push(['nkpServo', ch, angle]) },
    nkpMotor(ch, spd) { events.push(['nkpMotor', ch, spd]) },
    nkpMotorStop(ch) { events.push(['nkpMotorStop', ch]) },
    print(line) { events.push(['print', line]) },
    nkpInit() { events.push(['nkpInit']) },
    oledPrint() {},
    oledClear() {},
    ioWait: () => true,
  }

  const interp = createInterpreter(program, hw, nkpV2Board)
  while (interp.advance() !== null) {}

  assert.ok(events.some(e => e[0] === 'nkpInit'))
  assert.ok(events.some(e => e[0] === 'servoAttach' && e[2] === 'GPIO19'))
  assert.ok(events.some(e => e[0] === 'nkpServo' && e[1] === 5 && e[2] === 135))
  assert.ok(events.some(e => e[0] === 'nkpMotor' && e[1] === 3 && e[2] === 80))
  assert.ok(events.some(e => e[0] === 'nkpMotor' && e[1] === 4 && e[2] === -60))
  assert.ok(events.some(e => e[0] === 'read' && e[1] === 'analogRead' && e[2] === 'GPIO36'))
  assert.ok(events.some(e => e[0] === 'print' && e[1] === '601'))
  assert.ok(events.some(e => e[0] === 'nkpMotorStop' && e[1] === 0))
})

test('NKP_V2 motors turn both ways between their two terminals', () => {
  const unit = (type, names) => {
    const made = { type, pins: {}, sockets: [] }
    for (const name of names) made.pins[name] = { name, unit: made }
    return made
  }
  // Which way a motor between two board pins turns: 1, -1, or 0 when it stands still.
  function turn(def, channel, speed, plus, minus) {
    const board = unit('board', Object.keys(def.pins))
    const motor = unit('dc_motor', ['+', '-'])
    const modes = {}
    const outputs = {}
    let direction = 1
    for (const { pin, duty, dir } of motorOutputs(def, channel, speed)) {
      modes[pin] = 'OUTPUT'
      outputs[pin] = duty > 0 ? 1 : 0
      direction *= dir
    }
    const level = createSignalNetwork({
      units: [board, motor], powered: true, modes, outputs, isRelayEnergized: () => false,
      connections: [
        { kind: 'wire', a: board.pins[plus], b: motor.pins['+'] },
        { kind: 'wire', a: board.pins[minus], b: motor.pins['-'] },
      ],
    })
    return (level(motor.pins['+']) - level(motor.pins['-'])) * direction || 0
  }

  for (const channel of nkpV2Board.motorChannels) {
    const other = channel + '-'
    assert.equal(turn(nkpV2Board, channel, 60, channel, other), 1)
    assert.equal(turn(nkpV2Board, channel, -60, channel, other), -1)
    assert.equal(turn(nkpV2Board, channel, 0, channel, other), 0)
    assert.equal(turn(nkpV2Board, channel, 60, other, channel), -1, 'swapped wires')
    assert.equal(turn(nkpV2Board, channel, 60, channel, 'GND'), 1)
    assert.equal(turn(nkpV2Board, channel, -60, channel, 'GND'), 0, 'no reverse through GND')
  }
  assert.equal(turn(nkpBoard, 'M1', 60, 'M1', 'GND'), 1)
  assert.equal(turn(nkpBoard, 'M1', -60, 'M1', 'GND'), -1)
})

test('NKP_V2 motor() reaches M6 and rejects M7', () => {
  const run = channel => {
    const calls = []
    const program = compile(`void setup() { NKP_V2(); motor(${channel}, -40); }\nvoid loop() {}`, nkpV2Board)
    const interp = createInterpreter(program, { mode() {}, nkpInit() {}, nkpMotor: (...args) => calls.push(args) }, nkpV2Board)
    while (interp.advance() !== null) {}
    return calls
  }
  assert.deepEqual(run(6), [[6, -40]])
  assert.throws(() => run(7), /M6/)
})

test('NKP_V2 3D board builds geometry, controls, OLED, and 4-channel motor LEDs cleanly', () => {
  globalThis.document = mockCanvasDocument()
  const group = new THREE.Group()
  const board = buildNkpV2Board(group)

  assert.ok(group.children.length > 0)
  assert.equal(board.getPowerState(), false)

  board.setUsbConnected(true)
  assert.equal(board.getPowerState(), false) // USB alone does not power it
  board.setSupplied(true)
  assert.equal(board.getPowerState(), true)

  let swState = null
  let pwrState = null
  let resetCount = 0
  let bootState = null
  board.setBoardCallbacks({
    onSw1Change: v => { swState = v },
    onPowerChange: v => { pwrState = v },
    onReset: () => { resetCount++ },
    onBootChange: v => { bootState = v },
  })

  board.pressControl('sw1')
  assert.equal(swState, true)
  board.releaseControl('sw1')
  assert.equal(swState, false)

  board.pressControl('en')
  assert.equal(resetCount, 1)
  assert.equal(board.getHardwareState().enPressed, true)
  board.releaseControl('en')
  assert.equal(board.getHardwareState().enPressed, false)

  board.pressControl('boot')
  assert.equal(bootState, true)
  assert.equal(board.getHardwareState().bootPressed, true)
  board.releaseControl('boot')
  assert.equal(bootState, false)
  assert.equal(board.getHardwareState().bootPressed, false)

  board.setOledLines(['NKP_V2 TEST', 'M1..M4 OK'])
  board.setRunning(true)
  board.setMotorStates({
    M1: { active: true, dir: 1 },
    M2: { active: true, dir: -1 },
    M3: { active: true, dir: 1 },
    M4: { active: false, dir: 1 },
  })
  board.updateLedBlink(500)

  board.pressControl('power')
  assert.equal(pwrState, false)
  assert.equal(board.getPowerState(), false)
})

test('NKP_V2 sockets and controls sit on the modelled connectors', () => {
  globalThis.document = mockCanvasDocument()
  const group = new THREE.Group()
  const board = buildNkpV2Board(group)
  group.updateMatrixWorld(true)
  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, 0, -1)
  const surface = position => {
    ray.set(position.setZ(300), down)
    return ray.intersectObject(group, true).find(hit => hit.object.visible)?.point.z ?? -Infinity
  }
  const near = (value, wanted, slack, label) =>
    assert.ok(Math.abs(value - wanted) <= slack, `${label}: ${value.toFixed(1)} is not within ${slack} of ${wanted}`)

  for (const { name, port, isJst, x, y, z, rowAxis, entry } of getBoardSockets('nkp_v2')) {
    const at = board.point(x, y, z)
    if (entry) {
      // The wire goes in from the side: nothing in front of the opening, clamp and housing around it.
      const out = new THREE.Vector3(...entry)
      const along = new THREE.Vector3(-out.y, out.x, 0)
      const depth = (side, up) => {
        const from = at.clone().addScaledVector(out, 40).addScaledVector(along, side)
        from.z += up
        ray.set(from, out.clone().negate())
        return 40 - (ray.intersectObject(group, true).find(hit => hit.object.visible)?.distance ?? Infinity)
      }
      near(depth(0, 0), 0.9, 0.3, `${name} opening`)
      assert.ok(depth(0, 11) > -5, `${name} has its housing above the opening`)
      continue
    }
    if (!isJst) {
      // Header pins lie just under the plug or in it.
      near(surface(at.clone()), z, 5.5, port ?? name)
      continue
    }
    // The plug goes into the opening, with a wall of the shroud on all four sides.
    const row = new THREE.Vector3(...rowAxis)
    const across = new THREE.Vector3(-row.y, row.x, 0)
    assert.ok(surface(at.clone()) < z, `${port} is open in the middle`)
    for (const side of [-1, 1]) {
      near(surface(at.clone().addScaledVector(row, side * 10.6)), 19, 0.3, `${port} end wall`)
      near(surface(at.clone().addScaledVector(across, side * 6).addScaledVector(row, 4)), 19, 0.3, `${port} side wall`)
    }
  }

  for (const [name, { x, y, z }] of Object.entries(nkpV2Board.controls).filter(([, at]) => at?.z)) {
    ray.set(board.point(x, y, 300), down)
    assert.equal(board.hitControl(ray)?.name, name)
    near(surface(board.point(x, y, z)), z, 3, name)
  }
})

test('NKP_V2 3D sensors (line_sensor, color_sensor, imu_sensor) build in Lab and Smart Home', () => {
  globalThis.document = mockCanvasDocument()
  const sensorTypes = ['line_sensor', 'color_sensor', 'imu_sensor']
  const units = sensorTypes.map((type, idx) => ({ id: idx + 1, type }))
  const plan = emptyPlan()

  for (let i = 0; i < sensorTypes.length; i++) {
    const type = sensorTypes[i]
    assert.equal(isPrinceBotPart(type), true)
    const part = buildPartGroup(type)
    assert.ok(part.userData.pinAnchors['JST 2.0'], `${type} must have JST 2.0 pin anchor`)
    part.userData.updateSim?.({ powered: true, linePos: 75, r: 40, g: 200, b: 90, pitch: 15, roll: -10, yaw: 90 })

    // Smart Home registration, installation, persistence, and 3D prop update
    assert.ok(Object.hasOwn(devices, type))
    assert.equal(install(plan, 40 + i * 2, units[i], 0, '#1550a8'), true)
    const prop = makeProp(devices[type][0], '#1550a8')
    assert.ok(prop.children.length > 2)
    prop.userData.update?.({ on: true, linePos: 25, r: 230, g: 40, b: 40, pitch: 20, roll: 10, yaw: 180 })
  }

  const packed = packPlan(plan, units)
  const restored = readPlan(packed, units)
  assert.equal(restored[40].item, 'line_sensor')
  assert.equal(restored[42].item, 'color_sensor')
  assert.equal(restored[44].item, 'imu_sensor')
})

test('NKP_V2 sensor APIs (readline, Read_Color_TCS, Read_angle, set_IMU, analogRead A1) compile and run', () => {
  const sketch = `
#include <NKP_V2.h>
void setup() {
  NKP_V2();
  set_IMU();
  int line = readline();
  int red = Read_Color_TCS(0);
  int yaw = Read_angle(2);
  int a1 = analogRead(A1);
  Serial.println(line + red + yaw + a1);
}
void loop() {}
`
  const program = compile(sketch, nkpV2Board)
  const printed = []
  const hw = {
    mode() {},
    write() {},
    read(fn, pin) {
      if (fn === 'readLine') return 200
      if (fn === 'readColor' && pin === '0') return 180
      if (fn === 'readAngle' && pin === '2') return 1090
      if (fn === 'analogRead' && pin === 'GPIO36') return 500
      return 0
    },
    print(s) { printed.push(s) },
    nkpInit() {},
    oledPrint() {},
    oledClear() {},
  }
  const interp = createInterpreter(program, hw, nkpV2Board)
  while (interp.advance() !== null) {}
  assert.deepEqual(printed, ['1970'])
})
