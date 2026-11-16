/* one sketch per new module, written the way a student would from each library's own example */
module.exports = {
  dht: `#include <DHT.h>
DHT dht(2, DHT11);
void setup() {
  Serial.begin(9600);
  dht.begin();
}
void loop() {
  delay(2000);
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  if (isnan(h) || isnan(t)) { Serial.println("Failed to read from DHT sensor!"); return; }
  Serial.print("Humidity: "); Serial.print(h, 0); Serial.print(" %  Temperature: "); Serial.print(t, 1); Serial.println(" C");
}`,
  ir: `#include <IRremote.hpp>
void setup() {
  Serial.begin(9600);
  IrReceiver.begin(11, ENABLE_LED_FEEDBACK);
  pinMode(13, OUTPUT);
}
void loop() {
  if (IrReceiver.decode()) {
    Serial.print("Button code: ");
    Serial.println(IrReceiver.decodedIRData.command);
    if (IrReceiver.decodedIRData.command == 0x45) digitalWrite(13, !digitalRead(13));
    IrReceiver.resume();
  }
}`,
  neo: `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel ring(8, 6, NEO_GRB + NEO_KHZ800);
void setup() {
  ring.begin();
  ring.setBrightness(80);
}
void loop() {
  for (int i = 0; i < ring.numPixels(); i++) {
    ring.clear();
    ring.setPixelColor(i, ring.Color(0, 120, 255));
    ring.show();
    delay(120);
  }
}`,
  matrix: `#include <LedControl.h>
LedControl lc = LedControl(12, 11, 10, 1);   // DIN, CLK, CS, one matrix
byte heart[8] = {0x00, 0x66, 0xFF, 0xFF, 0x7E, 0x3C, 0x18, 0x00};
void setup() {
  lc.shutdown(0, false);
  lc.setIntensity(0, 6);
  lc.clearDisplay(0);
}
void loop() {
  for (int r = 0; r < 8; r++) lc.setRow(0, r, heart[r]);
  delay(500);
  lc.clearDisplay(0);
  delay(300);
}`,
  keypad: `#include <Keypad.h>
const byte ROWS = 4, COLS = 4;
char keys[ROWS][COLS] = {
  {'1','2','3','A'},
  {'4','5','6','B'},
  {'7','8','9','C'},
  {'*','0','#','D'}
};
byte rowPins[ROWS] = {9, 8, 7, 6};
byte colPins[COLS] = {5, 4, 3, 2};
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);
void setup() { Serial.begin(9600); }
void loop() {
  char key = keypad.getKey();
  if (key) Serial.println(key);
}`,
  both: `#include <DHT.h>
#include <LiquidCrystal_I2C.h>
DHT dht(2, DHT22);
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() { dht.begin(); lcd.init(); lcd.backlight(); }
void loop() { lcd.setCursor(0, 0); lcd.print(dht.readTemperature()); delay(2000); }`,
  stepper: `#include <Stepper.h>
const int stepsPerRevolution = 2048;   // 28BYJ-48 with its gearbox
Stepper motor(stepsPerRevolution, 8, 10, 9, 11);   // IN1, IN3, IN2, IN4
void setup() {
  motor.setSpeed(10);
}
void loop() {
  motor.step(512);    // a quarter turn
  delay(1000);
}`,
  oled: `#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 64, &Wire, -1);
int score = 0;
void setup() {
  Serial.begin(9600);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("no screen");
    for (;;);
  }
  Serial.println("ok");
}
void loop() {
  display.clearDisplay();
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("Score");
  display.setTextSize(3);
  display.setCursor(0, 30);
  display.print(score);
  display.drawRect(100, 2, 26, 26, SSD1306_WHITE);
  display.display();
  score++;
  delay(500);
}`,
  shift: `int dataPin = 4, latchPin = 5, clockPin = 6;
void setup() {
  pinMode(dataPin, OUTPUT); pinMode(latchPin, OUTPUT); pinMode(clockPin, OUTPUT);
}
void loop() {
  for (int i = 0; i < 256; i += 85) {
    digitalWrite(latchPin, LOW);
    shiftOut(dataPin, clockPin, MSBFIRST, 0b10100101);
    digitalWrite(latchPin, HIGH);
    delay(300);
  }
}`
};
