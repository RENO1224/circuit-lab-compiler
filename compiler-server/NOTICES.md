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
| Stepper 1.1.3, for the 28BYJ-48 stepper motor (downloaded during the build) | github.com/arduino-libraries/Stepper @ cee62bb | LGPL 2.1 |
| Adafruit GFX Library 1.13.0, shapes and the 5x7 font for the OLED (downloaded during the build) | github.com/adafruit/Adafruit-GFX-Library @ 85ce269 | BSD 2-Clause |
| Adafruit SSD1306 2.5.17, for the 0.96" OLED (downloaded during the build) | github.com/adafruit/Adafruit_SSD1306 @ d94f699 | BSD 3-Clause |
| Adafruit BusIO 1.17.4, needed by Adafruit GFX (downloaded during the build) | github.com/adafruit/Adafruit_BusIO @ 3b83642 | MIT |
| Wire, SPI, EEPROM, SoftwareSerial | inside the Arduino AVR core | LGPL 2.1 |
| avr-gcc, avr-libc, binutils (installed from Ubuntu) | Ubuntu 24.04 packages | GPL / modified BSD |

This server uses no Wokwi code and never contacts Wokwi or any other outside service.
The Arduino code is downloaded unchanged from Arduino's own GitHub pages while the server is built.
