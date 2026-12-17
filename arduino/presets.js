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
]
