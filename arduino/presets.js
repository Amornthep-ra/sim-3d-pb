export const SKETCH_PRESETS = [
  {
    name: 'ตัวอย่างโค้ด: ปุ่ม SW1 + Knob บน OLED',
    code: `int count = 0;
int lastButton = HIGH;

void setup() {
  oled.clear();
  oled.println("SW1 & KNOB READY");
}

void loop() {
  int now = digitalRead(15);
  if (now == LOW && lastButton == HIGH) {
    count = count + 1;
  }
  lastButton = now;
  oled.clear();
  oled.println("SW1 Press: " + count);
  oled.println("Knob: " + knobRead());
  delay(50);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: ไฟกะพริบ (Blink GPIO13)',
    code: `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: สวิตช์คุม LED',
    code: `// ต่อสวิตช์ระหว่าง GPIO13 กับ GND และ LED ผ่านตัวต้านทานที่ GPIO23
void setup() {
  pinMode(13, INPUT_PULLUP);
  pinMode(23, OUTPUT);
}

void loop() {
  digitalWrite(23, !digitalRead(13));
  delay(20);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: หมุน Servo 0°–180° (SERVO1 / GPIO23)',
    code: `// เสียบสาย Servo 3-pin (เหลือง–แดง–ดำ) จาก Servo Motor เข้าช่อง SERVO1 (GPIO23)
#include <Servo.h>
Servo myServo;

void setup() {
  myServo.attach(23);
}

void loop() {
  myServo.write(0);
  delay(500);
  myServo.write(90);
  delay(500);
  myServo.write(180);
  delay(500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: ควบคุม Relay RM01 (A2) ตัดต่ออุปกรณ์',
    code: `// ต่อสาย JST 2.0: Relay RM01 ↔ พอร์ต A2 (GPIO32)
// ต่อสายจัมเปอร์: 5V ↔ C, NO ↔ ขั้วบวก (+) ปั๊มน้ำ/LED, ขั้วลบ (-) ↔ GND
void setup() {
  Serial.begin(115200);
  pinMode(A2, OUTPUT);
}

void loop() {
  digitalWrite(A2, HIGH);
  Serial.println("Relay ON (C <-> NO)");
  delay(1500);
  digitalWrite(A2, LOW);
  Serial.println("Relay OFF (C <-> NC)");
  delay(1500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: อ่านค่า DHT22 แสดงผล Serial',
    code: `// ต่อ VCC, GND และ DATA ของ DHT22 เข้ากับบอร์ด (ตัวอย่างใช้ DATA ที่ GPIO13)
void setup() {
  Serial.begin(115200);
}

void loop() {
  Serial.print("อุณหภูมิ: ");
  Serial.println(dhtReadTemp(13));
  Serial.print("ความชื้น: ");
  Serial.println(dhtReadHumid(13));
  delay(1000);
}`,
  },
  {
    probeType: 'soil01',
    name: 'ตัวอย่างโค้ด: รดน้ำอัตโนมัติ (Soil01 A0 → ปั๊มน้ำ M1)',
    code: `// ต่อสาย JST 2.0: Soil01 ↔ พอร์ต A0
// ต่อสายจัมเปอร์: ปั๊มน้ำ (+) ↔ M1, (-) ↔ GND
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
}

void loop() {
  int soil = analogRead(A0);
  Serial.println(soil);
  if (soil < 1800) {
    digitalWrite(M1, HIGH);
    Serial.println("ดินแห้ง -> เปิดปั๊มน้ำ");
  } else {
    digitalWrite(M1, LOW);
    Serial.println("ดินชื้น -> ปิดปั๊มน้ำ");
  }
  delay(800);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: วัดแสงอัตโนมัติ (LDR01 A0 → GPIO23)',
    code: `// ต่อสาย JST 2.0: LDR01 ↔ พอร์ต A0
// ต่อ LED ผ่านตัวต้านทานเข้ากับ GPIO23 และ GND
void setup() {
  Serial.begin(115200);
  pinMode(23, OUTPUT);
}

void loop() {
  int light = analogRead(A0);
  Serial.println(light);
  if (light < 1500) {
    digitalWrite(23, HIGH);
    Serial.println("มืด -> เปิดไฟ");
  } else {
    digitalWrite(23, LOW);
    Serial.println("สว่าง -> ปิดไฟ");
  }
  delay(600);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: IR Sensor ตรวจจับวัตถุ (DO → A2)',
    code: `// ต่อสายจัมเปอร์: IR VCC↔5V, GND↔GND, DO↔GPIO32(A2)
void setup() {
  Serial.begin(115200);
  pinMode(A2, INPUT);
  pinMode(23, OUTPUT);
}

void loop() {
  int detected = digitalRead(A2);
  if (detected == 0) {
    digitalWrite(23, HIGH);
    Serial.println("ตรวจพบวัตถุ/เปลวไฟ!");
  } else {
    digitalWrite(23, LOW);
    Serial.println("ปกติ");
  }
  delay(500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: อ่านค่า DHT11 (JST → A0)',
    code: `// ต่อสาย JST 2.0: DHT11 ↔ พอร์ต A0
void setup() {
  Serial.begin(115200);
}

void loop() {
  float temp = dhtReadTemp(A0);
  float humid = dhtReadHumid(A0);
  Serial.println(temp);
  Serial.println(humid);
  delay(1000);
}`,
  },
  {
    probeType: 'ds18b20',
    name: 'ตัวอย่างโค้ด: วัดอุณหภูมิในน้ำ DS18B20 (JST → A0)',
    code: `// ต่อสาย JST 2.0: DS18B20 (WT02) ↔ พอร์ต A0
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
}

void loop() {
  float waterTemp = ds18b20Read(A0);
  Serial.println(waterTemp);
  if (waterTemp > 35) {
    digitalWrite(M1, HIGH);
    Serial.println("น้ำร้อน -> เปิดปั๊มระบาย");
  } else {
    digitalWrite(M1, LOW);
  }
  delay(800);
}`,
  },
  {
    probeType: 'soil01',
    name: 'กระถางต้นไม้ • Soil01 (A0)',
    code: `// Soil01 → JST A0
void setup() {
  Serial.begin(115200);
}

void loop() {
  int soil = analogRead(A0);
  Serial.println("Soil ADC: " + soil);
  delay(500);
}`,
  },
  {
    probeType: 'ds18b20',
    name: 'ถังน้ำ • DS18B20 (A1)',
    code: `// DS18B20 → JST A1
void setup() {
  Serial.begin(115200);
}

void loop() {
  float waterTemp = ds18b20Read(A1);
  Serial.println("Water C: " + waterTemp);
  delay(500);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: คำสั่ง NKP_ONE แท้ (knob + servo + for + beep)',
    code: `#include <NKP_ONE.h>
#define SERVO_CH 1

void sweepServo(int stepDeg) {
  for (int deg = 0; deg <= 180; deg += stepDeg) {
    servo(SERVO_CH, deg);
    oled.clear();
    oled.println("NKP_ONE Sweep");
    oled.println("Angle: " + deg);
    oled.println("Knob : " + knob(100) + "%");
    Serial.println("Angle:" + deg + " Knob:" + knob(100));
    delay(250);
  }
}

void setup() {
  NKP_ONE();
  beep(880, 120);
}

void loop() {
  int val = knob(180);
  servo(SERVO_CH, val);
  oled.clear();
  oled.println("Knob -> Servo1");
  oled.println("Angle: " + val + " deg");
  oled.println("Press SW1 to Sweep");
  Serial.println("Knob:" + knob() + " Angle:" + val);
  if (SW1() == 1) {
    beep(1200, 100);
    sweepServo(45);
  }
  delay(200);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: Serial Monitor 2 ทาง + กราฟสด (Plotter)',
    code: `// พิมพ์ ON หรือ OFF ในช่องส่งข้อความใต้ Serial Monitor
// แล้วสลับไปแท็บ "กราฟสด" เพื่อดูกราฟค่า A0 และ Knob แบบเรียลไทม์
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
  Serial.println("พิมพ์ ON / OFF หรือ BEEP เพื่อสั่งบอร์ด");
}

void loop() {
  if (Serial.available() > 0) {
    String cmd = Serial.readString();
    cmd.trim();
    if (cmd == "ON" || cmd == "on") {
      digitalWrite(M1, HIGH);
      beep(1000, 120);
      Serial.println("รับคำสั่ง ON -> เปิด M1 แล้ว");
    } else if (cmd == "OFF" || cmd == "off") {
      digitalWrite(M1, LOW);
      beep(520, 120);
      Serial.println("รับคำสั่ง OFF -> ปิด M1 แล้ว");
    } else if (cmd == "BEEP" || cmd == "beep") {
      beep(1320, 160);
      Serial.println("BEEP!");
    } else {
      Serial.println("ได้รับข้อความ: " + cmd);
    }
  }
  int a0 = analog(0);
  int k = knob();
  Serial.println("A0:" + a0 + " Knob:" + k);
  delay(350);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: Ultrasonic HC-SR04 วัดระยะ + Buzzer แจ้งเตือน',
    code: `// ต่อ HC-SR04: VCC -> 5V, GND -> GND, TRIG -> GPIO23, ECHO -> GPIO19
// ต่อ Buzzer: (+) -> M1, (-) -> GND
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
}

void loop() {
  int dist = ultrasonicRead(23, 19);
  Serial.println("Distance:" + dist);
  oled.clear();
  oled.println("HC-SR04 SONAR");
  oled.println("Dist: " + dist + " cm");
  if (dist > 0 && dist < 25) {
    digitalWrite(M1, HIGH);
    oled.println("ALERT: ใกล้เกิน 25cm!");
  } else {
    digitalWrite(M1, LOW);
    oled.println("STATUS: ปลอดภัย");
  }
  delay(350);
}`,
  },
  {
    name: 'ตัวอย่างโค้ด: Relay RM01 (A2) คุมพัดลม 5V / มอเตอร์ DC',
    code: `// ต่อ Relay RM01 (JST 2.0) -> A2
// ต่อไฟผ่านรีเลย์: 5V -> C, NO -> พัดลม 5V หรือ DC Motor (+), (-) -> GND
void setup() {
  Serial.begin(115200);
  pinMode(A2, OUTPUT);
}

void loop() {
  int k = knob(100);
  oled.clear();
  oled.println("Knob: " + k + "%");
  if (k >= 50) {
    digitalWrite(A2, HIGH);
    oled.println("RELAY ON -> FAN/MOTOR");
  } else {
    digitalWrite(A2, LOW);
    oled.println("RELAY OFF");
  }
  Serial.println("Knob:" + k);
  delay(300);
}`,
  },
]
