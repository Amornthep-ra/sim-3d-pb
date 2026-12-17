export const SKETCH_PRESETS = [
  {
    id: 'board',
    hint: 'แล้วลองกด SW1 หรือหมุน Knob',
    name: 'ปุ่ม SW1 + Knob บน OLED',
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
    id: 'farm',
    host: 'pot', sensor: 'soil01', hint: 'เพื่อดูปั๊ม M1 รดน้ำเมื่อดินแห้ง',
    name: 'Smart Farm · รดน้ำอัตโนมัติ',
    code: `// Soil01 → A0, ปั๊มน้ำ → M1 และ GND
void setup() {
  Serial.begin(115200);
  pinMode(M1, OUTPUT);
}

void loop() {
  int soil = analogRead(A0);
  Serial.println("Soil ADC: " + soil);
  oled.clear();
  oled.println("Soil ADC: " + soil);
  if (soil < 1800) {
    digitalWrite(M1, HIGH);
    Serial.println("ดินแห้ง เปิดปั๊มน้ำ");
    oled.println("Pump ON");
  } else {
    digitalWrite(M1, LOW);
    Serial.println("ดินชื้น ปิดปั๊มน้ำ");
    oled.println("Pump OFF");
  }
  delay(800);
}`,
  },
  {
    id: 'climate',
    host: 'climate_chamber', sensor: 'dht11', hint: 'แล้วปรับค่าในห้องจำลอง',
    name: 'วัดอุณหภูมิและความชื้น · DHT11',
    code: `// DHT11 → A0
void setup() {
  Serial.begin(115200);
}

void loop() {
  float temp = dhtReadTemp(A0);
  float humid = dhtReadHumid(A0);
  Serial.println("Air C: " + temp + ", Humidity: " + humid + "%");
  oled.clear();
  oled.println("Air: " + temp + " C");
  oled.println("Humidity: " + humid + "%");
  delay(1000);
}`,
  },
  {
    id: 'water',
    host: 'tank', sensor: 'ds18b20', hint: 'แล้วปรับอุณหภูมิที่ถังน้ำ',
    name: 'วัดอุณหภูมิน้ำ · DS18B20',
    code: `// DS18B20 → A0
void setup() {
  Serial.begin(115200);
}

void loop() {
  float waterTemp = ds18b20Read(A0);
  Serial.println("Water C: " + waterTemp);
  oled.clear();
  oled.println("Water: " + waterTemp + " C");
  delay(1000);
}`,
  },
]
