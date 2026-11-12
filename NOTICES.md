# What is inside, and whose it is

| Part | Where it comes from | License |
|---|---|---|
| builder.js, server.js, libraries/LiquidCrystal_I2C | Written for Circuit Lab | MIT (see LICENSE) |
| Arduino AVR core (downloaded during the build) | github.com/arduino/ArduinoCore-avr @ 11b9130 | LGPL 2.1 |
| Servo library (downloaded during the build) | github.com/arduino-libraries/Servo @ 440b319 | LGPL 2.1 |
| LiquidCrystal library (downloaded during the build) | github.com/arduino-libraries/LiquidCrystal @ 42022e0 | LGPL 2.1 |
| DHT sensor library 1.4.7 (downloaded during the build) | github.com/adafruit/DHT-sensor-library @ f7d6254 | MIT |
| Adafruit Unified Sensor 1.1.15 (needed by the DHT library) | github.com/adafruit/Adafruit_Sensor @ 0a9127a | Apache 2.0 |
| IRremote 4.7.1 (downloaded during the build) | github.com/Arduino-IRremote/Arduino-IRremote @ 498dc59 | MIT |
| Adafruit NeoPixel 1.15.5 (downloaded during the build) | github.com/adafruit/Adafruit_NeoPixel @ d514fc3 | LGPL 3.0 |
| LedControl 1.0.6, for the MAX7219 8x8 matrix (downloaded during the build) | github.com/wayoda/LedControl @ 2714e8b | MIT |
| Keypad 3.1.1 (downloaded during the build) | github.com/Chris--A/Keypad @ d04fa7c | GPL 3.0 |
| Wire, SPI, EEPROM, SoftwareSerial | inside the Arduino AVR core | LGPL 2.1 |
| avr-gcc, avr-libc, binutils (installed from Ubuntu) | Ubuntu 24.04 packages | GPL / modified BSD |

This server uses no Wokwi code and never contacts Wokwi or any other outside service.
The Arduino code is downloaded unchanged from Arduino's own GitHub pages while the server is built.
