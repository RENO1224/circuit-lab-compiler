/*
  RC DUMP TRUCK  -  TRANSMITTER (the handheld remote)
  Board : ESP32-S3 Super Mini
  IDE   : Arduino IDE, "esp32 by Espressif" core version 3.x
          Tools > Board > ESP32S3 Dev Module
          Tools > USB CDC On Boot > Enabled
          Tools > USB Mode > Hardware CDC and JTAG

  What it does
    - Reads 2 joysticks: left stick up/down = throttle, right stick left/right = steering
    - Reads 2 buttons (bed up, bed down) and an ARM toggle switch
    - Sends one small packet to the truck 50 times per second over ESP-NOW
    - Onboard RGB LED: blue = not armed, green = armed and truck answering, red = no answer

  Before uploading: paste the receiver's MAC address below (the receiver prints it).
  Leave both sticks untouched when you power on: the remote measures their center then.
*/

#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>

#if ESP_ARDUINO_VERSION_MAJOR < 3
#error "Please install the esp32 core version 3.x (Boards Manager > esp32 by Espressif)"
#endif

// ===================== PASTE THE RECEIVER MAC HERE =====================
uint8_t receiverMac[6] = {0x00, 0x00, 0x00, 0x00, 0x00, 0x00};

// ===================== PINS =====================
const int PIN_THROTTLE = 1;   // left joystick VRy  (ADC1, works while radio is on)
const int PIN_STEER    = 2;   // right joystick VRx (ADC1)
const int PIN_BED_UP   = 5;   // button to GND
const int PIN_BED_DOWN = 6;   // button to GND
const int PIN_ARM      = 7;   // toggle switch to GND (ON = closed = LOW)
const int PIN_RGB      = 48;  // onboard RGB LED on most S3 Super Mini boards
// Avoided on purpose: GPIO 0, 3, 45, 46 (strapping pins)

// ===================== SETTINGS =====================
const int  WIFI_CHANNEL      = 1;      // must match the receiver
const int  SEND_EVERY_MS     = 20;     // 50 packets per second
const int  DEADZONE          = 120;    // raw ADC counts around center that count as "zero"
const bool THROTTLE_REVERSED = true;   // KY-023 usually reads LOW when pushed up; flip if needed
const bool STEER_REVERSED    = false;
const int  LED_BRIGHTNESS    = 20;     // 0..255, the LED is very bright

// ===================== PACKET (must match the receiver exactly) =====================
typedef struct __attribute__((packed)) {
  uint8_t  magic;
  int16_t  throttle;
  int16_t  steering;
  int8_t   bed;
  uint8_t  armed;
  uint16_t seq;
} ControlPacket;

const uint8_t PACKET_MAGIC = 0xA5;

int throttleCenter = 2048;
int steerCenter    = 2048;
volatile int failStreak = 0;   // how many sends in a row got no answer

// ===================== RADIO CALLBACK =====================
// Called after each send: tells us whether the truck acknowledged the packet.
// The function signature changed in ESP-IDF 5.5 (esp32 core 3.3+), so we handle both.
#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 5, 0)
void onSent(const wifi_tx_info_t *info, esp_now_send_status_t status) {
#else
void onSent(const uint8_t *mac, esp_now_send_status_t status) {
#endif
  if (status == ESP_NOW_SEND_SUCCESS) failStreak = 0;
  else if (failStreak < 1000) failStreak++;
}

// ===================== HELPERS =====================
int readAveraged(int pin) {
  long sum = 0;
  for (int i = 0; i < 4; i++) sum += analogRead(pin);
  return sum / 4;
}

int calibrateCenter(int pin) {
  long sum = 0;
  for (int i = 0; i < 32; i++) { sum += analogRead(pin); delay(2); }
  return sum / 32;
}

// Raw 0..4095 reading -> -1000..+1000, with a deadzone around the measured center
int readAxis(int pin, int center, bool reversed) {
  int diff = readAveraged(pin) - center;
  int out = 0;
  if (abs(diff) <= DEADZONE) {
    out = 0;
  } else if (diff > 0) {
    out = map(diff, DEADZONE, 4095 - center, 0, 1000);
  } else {
    out = map(diff, -DEADZONE, -center, 0, -1000);
  }
  out = constrain(out, -1000, 1000);
  return reversed ? -out : out;
}

void setLed(int r, int g, int b) {
  rgbLedWrite(PIN_RGB, r, g, b);
}

// ===================== SETUP =====================
void setup() {
  Serial.begin(115200);
  delay(1500);

  pinMode(PIN_BED_UP, INPUT_PULLUP);
  pinMode(PIN_BED_DOWN, INPUT_PULLUP);
  pinMode(PIN_ARM, INPUT_PULLUP);
  analogReadResolution(12);   // 0..4095

  // Measure where each stick rests (do not touch the sticks during power-on)
  throttleCenter = calibrateCenter(PIN_THROTTLE);
  steerCenter    = calibrateCenter(PIN_STEER);
  Serial.printf("Stick centers  throttle:%d  steering:%d\n", throttleCenter, steerCenter);

  // Radio
  WiFi.mode(WIFI_STA);
  esp_wifi_set_channel(WIFI_CHANNEL, WIFI_SECOND_CHAN_NONE);

  bool macMissing = true;
  for (int i = 0; i < 6; i++) if (receiverMac[i] != 0) macMissing = false;
  if (macMissing) {
    Serial.println("Paste the receiver MAC into receiverMac[] first, then upload again.");
    while (true) { setLed(LED_BRIGHTNESS, 0, 0); delay(200); setLed(0, 0, 0); delay(200); }
  }

  if (esp_now_init() != ESP_OK) {
    Serial.println("ESP-NOW init failed. Restarting...");
    delay(1000);
    ESP.restart();
  }
  esp_now_register_send_cb(onSent);

  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, receiverMac, 6);
  peer.channel = WIFI_CHANNEL;
  peer.ifidx   = WIFI_IF_STA;
  peer.encrypt = false;
  if (esp_now_add_peer(&peer) != ESP_OK) {
    Serial.println("Could not add the receiver as a peer. Check the MAC address.");
  }

  Serial.println("RC truck transmitter ready.");
}

// ===================== LOOP =====================
void loop() {
  static unsigned long lastSend = 0;
  static unsigned long lastPrint = 0;
  static uint16_t seq = 0;
  static bool armed = false;
  static bool seenSwitchOff = false;

  unsigned long now = millis();
  if (now - lastSend < SEND_EVERY_MS) return;
  lastSend = now;

  int throttle = readAxis(PIN_THROTTLE, throttleCenter, THROTTLE_REVERSED);
  int steering = readAxis(PIN_STEER,    steerCenter,    STEER_REVERSED);

  // Buttons are active-LOW: pressed = LOW
  bool upPressed   = digitalRead(PIN_BED_UP)   == LOW;
  bool downPressed = digitalRead(PIN_BED_DOWN) == LOW;
  int bed = 0;
  if (upPressed && !downPressed) bed = 1;
  if (downPressed && !upPressed) bed = -1;

  // ARM safety:
  //  - switch must be turned OFF at least once after power-on
  //  - you can only arm with the throttle stick centered
  bool switchOn = digitalRead(PIN_ARM) == LOW;
  if (!switchOn) { armed = false; seenSwitchOff = true; }
  else if (!armed && seenSwitchOff && throttle == 0) armed = true;

  ControlPacket pkt;
  pkt.magic    = PACKET_MAGIC;
  pkt.throttle = throttle;
  pkt.steering = steering;
  pkt.bed      = bed;
  pkt.armed    = armed ? 1 : 0;
  pkt.seq      = seq++;

  esp_now_send(receiverMac, (uint8_t *)&pkt, sizeof(pkt));

  // LED: blue = safe (not armed), green = armed + link good, red = truck not answering
  if (failStreak > 10)  setLed(LED_BRIGHTNESS, 0, 0);
  else if (!armed)      setLed(0, 0, LED_BRIGHTNESS);
  else                  setLed(0, LED_BRIGHTNESS, 0);

  if (now - lastPrint >= 250) {
    lastPrint = now;
    Serial.printf("thr:%5d steer:%5d bed:%2d armed:%d link:%s\n",
                  throttle, steering, bed, armed, failStreak > 10 ? "LOST" : "OK");
  }
}
