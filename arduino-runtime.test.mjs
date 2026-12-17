import test from 'node:test'
import assert from 'node:assert/strict'
import { compileSketch, parsePlotterLine, preprocessSource, resolvePinName } from './arduino-runtime.js'
import { nkpBoard, portAliases } from './nkp-board.js'

test('preprocessSource handles #include and #define without touching strings or comments', () => {
  const src = `
#include <NKP_ONE.h>
#include <Servo.h>
#define THRESHOLD 1500
#define MSG "THRESHOLD stays literal"
// THRESHOLD in comment
int x = THRESHOLD;
String s = MSG;
`
  const out = preprocessSource(src)
  assert.match(out, /int x = 1500;/)
  assert.match(out, /String s = "THRESHOLD stays literal";/)
  assert.doesNotMatch(out, /#define/)
})

test('compileSketch supports globals, arrays, for/while/do-while, break/continue, and user functions', () => {
  const code = `
#include <NKP_ONE.h>
#define MAX_STEPS 4
const int LED_PIN = 23;
int vals[4] = {10, 20, 30, 40};

int calcAvg(int a, int b) {
  return (a + b) / 2;
}

void blinkTimes(int n) {
  for (int i = 0; i < n; i++) {
    if (i == 2) continue;
    digitalWrite(LED_PIN, HIGH);
    delay(100);
    digitalWrite(LED_PIN, LOW);
    if (i >= MAX_STEPS) break;
  }
}

void setup() {
  pinMode(LED_PIN, OUTPUT);
  NKP_ONE();
  beep(880, 120);
}

void loop() {
  int avg = calcAvg(vals[0], vals[3]);
  int mapped = map(knob(), 0, 4095, 0, 180);
  int clamped = constrain(mapped, 0, 180);
  int dist = ultrasonicRead(23, 19);
  servo(1, clamped);
  motor(1, 80);
  ao();
  analogWrite(LED_PIN, 128);
  unsigned long t = millis();
  if (Serial.available() > 0) {
    String cmd = Serial.readString();
    cmd.trim();
    Serial.println("Cmd:" + cmd + " T:" + t + " Avg:" + avg);
  }
  int k = 0;
  do {
    k++;
  } while (k < 2);
  blinkTimes(3);
  delay(200);
}
`
  const prog = compileSketch(code, nkpBoard, portAliases)
  assert.equal(prog.globals.length, 2)
  assert.ok(prog.functions.has('calcAvg'))
  assert.ok(prog.functions.has('blinkTimes'))
  assert.ok(prog.setup.length >= 3)
  assert.ok(prog.loop.length >= 8)
})

test('compileSketch rejects unknown functions and unsupported libraries cleanly', () => {
  assert.throws(
    () => compileSketch('#include <UnknownLib.h>\nvoid setup(){}\nvoid loop(){}', nkpBoard, portAliases),
    /ยังไม่รองรับไลบรารี/,
  )
  assert.throws(
    () => compileSketch('void setup(){ fooBar(); }\nvoid loop(){}', nkpBoard, portAliases),
    /ไม่พบฟังก์ชันที่รองรับ: fooBar/,
  )
})

test('resolvePinName maps numeric, port alias, and servo alias pins', () => {
  assert.equal(resolvePinName('23', nkpBoard, portAliases), 'GPIO23')
  assert.equal(resolvePinName('A0', nkpBoard, portAliases), 'GPIO39')
  assert.equal(resolvePinName('SERVO1', nkpBoard, portAliases), 'GPIO23')
  assert.equal(resolvePinName('M1', nkpBoard, portAliases), 'M1')
})

test('parsePlotterLine parses labeled multi-series, CSV, single numbers, and ignores plain text', () => {
  assert.deepEqual(parsePlotterLine('Soil:1420 Light:2800'), { Soil: 1420, Light: 2800 })
  assert.deepEqual(parsePlotterLine('Soil=1200 | Water=26.5C | Light=800'), { Soil: 1200, Water: 26.5, Light: 800 })
  assert.deepEqual(parsePlotterLine('1200, 2400, 30.5'), { CH1: 1200, CH2: 2400, CH3: 30.5 })
  assert.deepEqual(parsePlotterLine('1515'), { CH1: 1515 })
  assert.equal(parsePlotterLine('ดินแห้ง -> เปิดปั๊มน้ำ'), null)
})
