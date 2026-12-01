/*
  RC DUMP TRUCK  -  RECEIVER (goes inside the truck)
  Board : ESP32-C3 Super Mini
  IDE   : Arduino IDE, "esp32 by Espressif" core version 3.x
          Tools > Board > ESP32C3 Dev Module
          Tools > USB CDC On Boot > Enabled   (so Serial Monitor works over USB)

  What it does
    - Listens for ESP-NOW packets from the transmitter (50 per second)
    - Steering servo (MG996R)  : holds an angle, follows the right stick
    - Bed servo (360 degree)   : spins up / down while you hold a button,
                                 stops at the limit switches
    - Two TT gear motors       : TB6612FNG, speed + direction, gentle ramp
    - FAILSAFE: no packet for 300 ms -> motors stop, bed stops, wheels center

  First time: open Serial Monitor at 115200. Copy the line that says
  "Paste into transmitter" into the transmitter sketch.
*/

#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>

#if ESP_ARDUINO_VERSION_MAJOR < 3
#error "Please install the esp32 core version 3.x (Boards Manager > esp32 by Espressif)"
#endif

// ===================== PINS =====================
// Left side of the board
const int PIN_STEER    = 4;   // steering servo signal (orange wire)
const int PIN_BED      = 3;   // 360 servo signal (orange wire)
const int PIN_LIM_UP   = 1;   // limit switch, closes when bed is fully UP   (other leg to GND)
const int PIN_LIM_DOWN = 0;   // limit switch, closes when bed is fully DOWN (other leg to GND)
// Right side of the board -> TB6612FNG
const int PIN_PWMA = 5;       // motor A speed
const int PIN_AIN1 = 6;       // motor A direction
const int PIN_AIN2 = 7;       // motor A direction
const int PIN_PWMB = 10;      // motor B speed
const int PIN_BIN1 = 20;      // motor B direction
const int PIN_BIN2 = 21;      // motor B direction
// TB6612 STBY is wired straight to 3V3 (always enabled). GPIO 2, 8, 9 are left free on purpose.

// ===================== SETTINGS =====================
const int  WIFI_CHANNEL = 1;        // must match the transmitter
const bool LOW_TX_POWER = true;     // helps C3 Super Mini boards with weak antennas

// Servo signal: 50 pulses per second, each pulse 1000 to 2000 microseconds
const int SERVO_HZ   = 50;
const int SERVO_BITS = 14;          // duty steps 0..16383 over 20 ms

// Motor signal: 20 kHz (too high to hear), duty 0..1023
const int MOTOR_HZ   = 20000;
const int MOTOR_BITS = 10;

// Steering (tune these on the bench)
const int  STEER_CENTER_US = 1500;  // change until the wheels point straight
const int  STEER_RANGE_US  = 400;   // how far the wheels turn each way
const bool STEER_REVERSED  = false; // flip if the wheels turn the wrong way

// Dump bed (360 servo)
const int  BED_STOP_US  = 1500;     // "stop" pulse
const int  BED_SPEED_US = 300;      // bigger = faster bed movement
const bool BED_REVERSED = false;    // flip if "up" makes the bed go down

// Drive motors
const int  MOTOR_MIN_DUTY = 250;    // below this the TT motors just hum, so we skip it
const int  MOTOR_MAX_DUTY = 716;    // about 70% of 1023: TT motors see about 6 V from an 8.4 V pack
const int  RAMP_STEP      = 40;     // biggest throttle change per 10 ms (softer starts, fewer resets)
const bool MOTOR_A_REVERSED = false;
const bool MOTOR_B_REVERSED = false; // flip whichever motor spins backwards

const unsigned long FAILSAFE_MS = 300;

// ===================== PACKET (must match the transmitter exactly) =====================
typedef struct __attribute__((packed)) {
  uint8_t  magic;     // always 0xA5, so we ignore stray packets
  int16_t  throttle;  // -1000 (full reverse) .. +1000 (full forward)
  int16_t  steering;  // -1000 (full left)    .. +1000 (full right)
  int8_t   bed;       // -1 down, 0 stop, +1 up
  uint8_t  armed;     // 1 = arm switch is ON
  uint16_t seq;       // counts up every packet
} ControlPacket;

const uint8_t PACKET_MAGIC = 0xA5;

// Shared between the radio callback and loop()
ControlPacket latest = {};
volatile unsigned long lastPacketMs = 0;
volatile bool everReceived = false;
portMUX_TYPE packetLock = portMUX_INITIALIZER_UNLOCKED;

// ===================== RADIO CALLBACK =====================
// Runs automatically every time a packet arrives. Keep it short: copy and leave.
void onReceive(const esp_now_recv_info_t *info, const uint8_t *data, int len) {
  if (len != sizeof(ControlPacket)) return;
  ControlPacket p;
  memcpy(&p, data, sizeof(p));
  if (p.magic != PACKET_MAGIC) return;

  portENTER_CRITICAL(&packetLock);
  latest = p;
  lastPacketMs = millis();
  everReceived = true;
  portEXIT_CRITICAL(&packetLock);
}

// ===================== HELPERS =====================
// Turn a pulse width in microseconds into a LEDC duty value
void writeServoUs(int pin, int us) {
  uint32_t duty = (uint32_t)us * ((1 << SERVO_BITS) - 1) / 20000;  // 20000 us = one 50 Hz period
  ledcWrite(pin, duty);
}

// speed: -1000..+1000
void driveMotor(int pwmPin, int in1, int in2, int speed, bool reversed) {
  if (reversed) speed = -speed;

  int duty = 0;
  if (speed != 0) duty = map(abs(speed), 1, 1000, MOTOR_MIN_DUTY, MOTOR_MAX_DUTY);

  if (speed > 0)      { digitalWrite(in1, HIGH); digitalWrite(in2, LOW);  }
  else if (speed < 0) { digitalWrite(in1, LOW);  digitalWrite(in2, HIGH); }
  else                { digitalWrite(in1, LOW);  digitalWrite(in2, LOW);  }  // coast

  ledcWrite(pwmPin, duty);
}

void printMac() {
  uint8_t mac[6];
  esp_wifi_get_mac(WIFI_IF_STA, mac);
  Serial.printf("Receiver MAC: %02X:%02X:%02X:%02X:%02X:%02X\n",
                mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
  Serial.printf("Paste into transmitter:  uint8_t receiverMac[6] = {0x%02X, 0x%02X, 0x%02X, 0x%02X, 0x%02X, 0x%02X};\n",
                mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
}

// ===================== SETUP =====================
void setup() {
  // 1. Put the motor driver in a safe state before anything else
  pinMode(PIN_AIN1, OUTPUT); digitalWrite(PIN_AIN1, LOW);
  pinMode(PIN_AIN2, OUTPUT); digitalWrite(PIN_AIN2, LOW);
  pinMode(PIN_BIN1, OUTPUT); digitalWrite(PIN_BIN1, LOW);
  pinMode(PIN_BIN2, OUTPUT); digitalWrite(PIN_BIN2, LOW);

  // 2. Limit switches: pressed = LOW (active-LOW, internal pull-up)
  pinMode(PIN_LIM_UP, INPUT_PULLUP);
  pinMode(PIN_LIM_DOWN, INPUT_PULLUP);

  // 3. PWM outputs (core 3.x: ledcAttach picks a channel for us)
  ledcAttach(PIN_STEER, SERVO_HZ, SERVO_BITS);
  ledcAttach(PIN_BED,   SERVO_HZ, SERVO_BITS);
  ledcAttach(PIN_PWMA,  MOTOR_HZ, MOTOR_BITS);
  ledcAttach(PIN_PWMB,  MOTOR_HZ, MOTOR_BITS);

  writeServoUs(PIN_STEER, STEER_CENTER_US);  // wheels straight
  ledcWrite(PIN_BED, 0);                     // no pulses = 360 servo stopped
  ledcWrite(PIN_PWMA, 0);
  ledcWrite(PIN_PWMB, 0);

  Serial.begin(115200);
  delay(1500);  // time to open Serial Monitor

  // 4. Radio
  WiFi.mode(WIFI_STA);
  esp_wifi_set_channel(WIFI_CHANNEL, WIFI_SECOND_CHAN_NONE);
  if (LOW_TX_POWER) WiFi.setTxPower(WIFI_POWER_8_5dBm);

  if (esp_now_init() != ESP_OK) {
    Serial.println("ESP-NOW init failed. Restarting...");
    delay(1000);
    ESP.restart();
  }
  esp_now_register_recv_cb(onReceive);

  Serial.println("RC truck receiver ready.");
  printMac();
}

// ===================== LOOP (runs every 10 ms) =====================
void loop() {
  static unsigned long lastTick = 0;
  static unsigned long lastPrint = 0;
  static int currentThrottle = 0;

  unsigned long now = millis();
  if (now - lastTick < 10) return;
  lastTick = now;

  // Take a safe copy of the newest packet
  ControlPacket p;
  unsigned long gotAt;
  bool received;
  portENTER_CRITICAL(&packetLock);
  p = latest;
  gotAt = lastPacketMs;
  received = everReceived;
  portEXIT_CRITICAL(&packetLock);

  bool linkOk = received && (now - gotAt < FAILSAFE_MS);
  bool driveAllowed = linkOk && p.armed;

  // ---------- Targets ----------
  int targetThrottle = driveAllowed ? p.throttle : 0;
  int steering       = linkOk ? p.steering : 0;   // failsafe: wheels straight
  int bedCmd         = driveAllowed ? p.bed : 0;

  // ---------- Steering servo (holds an angle) ----------
  if (STEER_REVERSED) steering = -steering;
  int steerUs = STEER_CENTER_US + (long)steering * STEER_RANGE_US / 1000;
  writeServoUs(PIN_STEER, steerUs);

  // ---------- Dump bed (360 servo + limit switches) ----------
  bool atTop    = digitalRead(PIN_LIM_UP)   == LOW;
  bool atBottom = digitalRead(PIN_LIM_DOWN) == LOW;
  if (bedCmd > 0 && atTop)    bedCmd = 0;   // already fully up
  if (bedCmd < 0 && atBottom) bedCmd = 0;   // already fully down

  if (bedCmd == 0) {
    ledcWrite(PIN_BED, 0);                  // stop sending pulses: servo stops
  } else {
    int dir = BED_REVERSED ? -bedCmd : bedCmd;
    writeServoUs(PIN_BED, BED_STOP_US + dir * BED_SPEED_US);
  }

  // ---------- Drive motors with a ramp ----------
  // Instant failsafe stop; otherwise move toward the target a little each tick
  if (!driveAllowed) {
    currentThrottle = 0;
  } else if (targetThrottle > currentThrottle) {
    currentThrottle = min(targetThrottle, currentThrottle + RAMP_STEP);
  } else if (targetThrottle < currentThrottle) {
    currentThrottle = max(targetThrottle, currentThrottle - RAMP_STEP);
  }
  driveMotor(PIN_PWMA, PIN_AIN1, PIN_AIN2, currentThrottle, MOTOR_A_REVERSED);
  driveMotor(PIN_PWMB, PIN_BIN1, PIN_BIN2, currentThrottle, MOTOR_B_REVERSED);

  // ---------- Status every 250 ms ----------
  if (now - lastPrint >= 250) {
    lastPrint = now;
    if (!received) {
      Serial.println("Waiting for transmitter...");
      printMac();
    } else {
      Serial.printf("link:%s armed:%d thr:%5d steer:%5d bed:%2d top:%d bottom:%d seq:%u\n",
                    linkOk ? "OK  " : "LOST", p.armed, currentThrottle, steering,
                    bedCmd, atTop, atBottom, p.seq);
    }
  }
}
