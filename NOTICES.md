# What is inside, and whose it is

| Part | Where it comes from | License |
|---|---|---|
| builder.js, server.js, libraries/LiquidCrystal_I2C | Written for Circuit Lab | MIT (see LICENSE) |
| Arduino AVR core (downloaded during the build) | github.com/arduino/ArduinoCore-avr @ 11b9130 | LGPL 2.1 |
| Servo library (downloaded during the build) | github.com/arduino-libraries/Servo @ 440b319 | LGPL 2.1 |
| LiquidCrystal library (downloaded during the build) | github.com/arduino-libraries/LiquidCrystal @ 42022e0 | LGPL 2.1 |
| Wire, SPI, EEPROM, SoftwareSerial | inside the Arduino AVR core | LGPL 2.1 |
| avr-gcc, avr-libc, binutils (installed from Ubuntu) | Ubuntu 24.04 packages | GPL / modified BSD |

This server uses no Wokwi code and never contacts Wokwi or any other outside service.
The Arduino code is downloaded unchanged from Arduino's own GitHub pages while the server is built.
