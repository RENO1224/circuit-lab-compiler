module.exports = {
blink: `void setup() {
  pinMode(13, OUTPUT);
}
void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`,
button: `// button on pin 2 with a pull-down, LED on 9
const int BTN = 2;
void setup() { pinMode(BTN, INPUT); pinMode(9, OUTPUT); Serial.begin(9600); }
void loop() {
  if (isPressed()) { digitalWrite(9, HIGH); } else { digitalWrite(9, LOW); }
}
bool isPressed() { return digitalRead(BTN) == HIGH; }`,
serial: `int n = 0;
void setup() { Serial.begin(9600); Serial.println("Hello, class!"); }
void loop() { Serial.print("count "); Serial.println(n++); int v = analogRead(A0); Serial.println(v); delay(200); }`,
servo: `#include <Servo.h>
Servo s;
void setup() { s.attach(9); }
void loop() { for (int a = 0; a <= 180; a += 10) { s.write(a); delay(50); } s.write(90); delay(300); }`,
lcd: `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() { lcd.init(); lcd.backlight(); lcd.setCursor(0, 0); lcd.print("Circuit Lab"); lcd.setCursor(0, 1); lcd.print("Hi Grade 8!"); }
void loop() {}`,
lcd4: `#include <LiquidCrystal.h>
LiquidCrystal lcd(12, 11, 5, 4, 3, 2);
void setup() { lcd.begin(16, 2); lcd.print("Parallel LCD"); }
void loop() {}`,
tone: `void setup() { pinMode(8, OUTPUT); }
void loop() { tone(8, 440); delay(300); noTone(8); delay(300); beep(880); }
void beep(int f) { tone(8, f, 100); delay(200); }`,
pwm: `void setup() { pinMode(9, OUTPUT); }
void loop() { for (int i = 0; i < 256; i += 5) { analogWrite(9, i); delay(10); } }`,
ultra: `const int TRIG = 7, ECHO = 6;
void setup() { Serial.begin(9600); pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT); }
void loop() { digitalWrite(TRIG, LOW); delayMicroseconds(2); digitalWrite(TRIG, HIGH); delayMicroseconds(10); digitalWrite(TRIG, LOW);
  long d = pulseIn(ECHO, HIGH); Serial.println(d / 58); delay(100); }`,
err_semi: `void setup() {
  pinMode(13, OUTPUT)
}
void loop() {}`,
err_undecl: `void setup() { pinMode(13, OUTPUT); }
void loop() {
  digitalWrite(led, HIGH);
}`,
err_lib: `#include <FastLED.h>
void setup() {}
void loop() {}`,
err_case: `void setup() { pinmode(13, OUTPUT); }
void loop() {}`,
};
