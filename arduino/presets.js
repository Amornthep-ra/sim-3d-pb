export const SKETCH_PRESETS = [
  {
    id: 'climate',
    host: 'climate_chamber', sensor: 'dht11', hint: 'แล้วปรับค่าในห้องจำลอง',
    name: 'วัดอุณหภูมิและความชื้น · DHT11',
    code: `// DHT11 → A5 (GPIO33)
#include <Arduino.h>
#include "NKP_ONE.h"
#include "DHT.h"

DHT DhtSensor1(33, DHT11);

void setup() {
  NKP_ONE();
  display.setFont(ArialMT_Plain_16);
  Serial.begin(115200);
  DhtSensor1.begin();
}

void loop() {
  float temp = DhtSensor1.readTemperature();
  float humid = DhtSensor1.readHumidity();
  Serial.println(String("Air C: ") + temp + ", Humidity: " + humid + "%");
  display.clear();
  display.drawString(0, 0, String("Air: ") + temp + " C");
  display.drawString(0, 16, String("Humidity: ") + humid + "%");
  display.display();
  delay(1000);
}`,
  },
  {
    id: 'water',
    host: 'tank', sensor: 'ds18b20', hint: 'แล้วปรับอุณหภูมิที่ถังน้ำ',
    name: 'วัดอุณหภูมิน้ำ · DS18B20',
    code: `// DS18B20 → A2 (GPIO32)
#include <Arduino.h>
#include "NKP_ONE.h"
#include <OneWire.h>
#include <DallasTemperature.h>

OneWire oneWire_A2(A2);
DallasTemperature ds18b20_A2(&oneWire_A2);

void setup() {
  NKP_ONE();
  display.setFont(ArialMT_Plain_16);
  ds18b20_A2.begin();
  Serial.begin(115200);
}

void loop() {
  float waterTemp = ds18b20_A2.getTemperatureC(0);
  Serial.println(String("Water C: ") + waterTemp);
  display.clear();
  display.drawString(0, 0, String("Water: ") + waterTemp + " C");
  display.display();
  delay(1000);
}`,
  },
  {
    id: 'fan', relay: true, host: 'climate_chamber', sensor: 'dht11',
    name: 'Smart Fan · พัดลม',
    hint: 'แล้วปรับอุณหภูมิสูงกว่า 30°C เพื่อเปิดพัดลม หรือต่ำกว่า 28°C เพื่อปิด',
    code: `// DHT11 → A5 (GPIO33), Relay RM01 → A2 (GPIO32)
#include <Arduino.h>
#include "NKP_ONE.h"
#include "DHT.h"

DHT DhtSensor1(33, DHT11);
int fanOn = 0;

void setup() {
  NKP_ONE();
  display.setFont(ArialMT_Plain_16);
  Serial.begin(115200);
  DhtSensor1.begin();
  pinMode(A2, OUTPUT);
}

void loop() {
  float temp = DhtSensor1.readTemperature();
  Serial.println(String("Air C: ") + temp);
  display.clear();
  display.drawString(0, 0, String("Air C: ") + temp);
  if (temp > 30) {
    fanOn = 1;
  }
  if (temp < 28) {
    fanOn = 0;
  }
  if (fanOn == 1) {
    digitalWrite(A2, HIGH);
    Serial.println("Fan ON");
    display.drawString(0, 16, "Fan ON");
  } else {
    digitalWrite(A2, LOW);
    Serial.println("Fan OFF");
    display.drawString(0, 16, "Fan OFF");
  }
  display.display();
  delay(800);
}`,
  },
  {
    id: 'farm-relay', relay: true, host: 'pot', sensor: 'soil01',
    name: 'Smart Farm',
    hint: 'เพื่อดูรีเลย์ A2 เปิดปั๊มเมื่อความชื้นดินต่ำกว่า 1800 ADC',
    code: `// Soil01 → A0, Relay RM01 → A2 ควบคุมปั๊มผ่าน C และ NO
#include <Arduino.h>
#include "NKP_ONE.h"

void setup() {
  NKP_ONE();
  display.setFont(ArialMT_Plain_16);
  Serial.begin(115200);
  pinMode(A2, OUTPUT);
}

void loop() {
  int soil = analogRead(A0);
  Serial.println(String("Soil ADC: ") + soil);
  display.clear();
  display.drawString(0, 0, String("Soil ADC: ") + soil);
  if (soil < 1800) {
    digitalWrite(A2, HIGH);
    Serial.println("ดินแห้ง เปิดปั๊มน้ำ");
    display.drawString(0, 16, "Pump ON");
  } else {
    digitalWrite(A2, LOW);
    Serial.println("ดินชื้น ปิดปั๊มน้ำ");
    display.drawString(0, 16, "Pump OFF");
  }
  display.display();
  delay(800);
}`,
  },
  {
    id: 'lighting', relay: true, host: 'light_source', sensor: 'ldr01',
    name: 'Smart Lighting · ไฟอัตโนมัติ',
    hint: 'แล้วปรับแสงให้ต่ำกว่า 40% เพื่อเปิดไฟ',
    code: `// LDR01 → A0, Relay RM01 → A2
#include <Arduino.h>
#include "NKP_ONE.h"

void setup() {
  NKP_ONE();
  display.setFont(ArialMT_Plain_16);
  Serial.begin(115200);
  pinMode(A2, OUTPUT);
}

void loop() {
  int light = analogRead(A0);
  Serial.println(String("Light ADC: ") + light);
  display.clear();
  display.drawString(0, 0, String("Light ADC: ") + light);
  if (light < 1638) {
    digitalWrite(A2, HIGH);
    Serial.println("LED ON");
    display.drawString(0, 16, "LED ON");
  } else {
    digitalWrite(A2, LOW);
    Serial.println("LED OFF");
    display.drawString(0, 16, "LED OFF");
  }
  display.display();
  delay(800);
}`,
  },
  {
    id: 'home', relay: true,
    name: 'Smart Home · ไฟและพัดลมอัตโนมัติ',
    hint: 'แล้วปรับอุณหภูมิและแสงในแท็บวงจรของบ้าน',
    code: `// DHT11 → A5 (GPIO33), Relay RM01 → A2 (GPIO32)
// LDR01 → A1 (GPIO34), LED → A4 (GPIO25)
#include <Arduino.h>
#include "NKP_ONE.h"
#include "DHT.h"

DHT DhtSensor1(33, DHT11);
int fanOn = 0;

void setup() {
  NKP_ONE();
  display.setFont(ArialMT_Plain_16);
  Serial.begin(115200);
  DhtSensor1.begin();
  pinMode(A2, OUTPUT);
  pinMode(A4, OUTPUT);
}

void loop() {
  float temp = DhtSensor1.readTemperature();
  Serial.println(String("Air C: ") + temp);
  display.clear();
  display.drawString(0, 0, String("Air C: ") + temp);
  if (temp > 30) {
    fanOn = 1;
  }
  if (temp < 28) {
    fanOn = 0;
  }
  if (fanOn == 1) {
    digitalWrite(A2, HIGH);
    Serial.println("Fan ON");
    display.drawString(0, 16, "Fan ON");
  } else {
    digitalWrite(A2, LOW);
    Serial.println("Fan OFF");
    display.drawString(0, 16, "Fan OFF");
  }
  int light = analogRead(A1);
  Serial.println(String("Light ADC: ") + light);
  display.drawString(0, 32, String("Light ADC: ") + light);
  if (light < 1638) {
    digitalWrite(A4, HIGH);
    Serial.println("LED ON");
    display.drawString(0, 48, "LED ON");
  } else {
    digitalWrite(A4, LOW);
    Serial.println("LED OFF");
    display.drawString(0, 48, "LED OFF");
  }
  display.display();
  delay(800);
}`,
  },
]
