# Circuit Lab compile server: Arduino Uno sketches in, .hex files out.
FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends gcc-avr avr-libc binutils-avr nodejs git ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# The official Arduino core and libraries, pinned to exact versions so every build is the same.
WORKDIR /opt/arduino
RUN set -e; get() { mkdir "$1"; cd "$1"; git init -q; git fetch -q --depth 1 "https://github.com/$2.git" "$3"; git checkout -q FETCH_HEAD; rm -rf .git; cd ..; }; \
    get ArduinoCore-avr arduino/ArduinoCore-avr 11b9130371e8447920edb65a75706a6c951e51fc; \
    get Servo           arduino-libraries/Servo 440b319ec11ea2664df8ce201c271c935de28a2d; \
    get LiquidCrystal   arduino-libraries/LiquidCrystal 42022e0bb7e11829317467bab28ed42af23e0ee5; \
    get DHT               adafruit/DHT-sensor-library f7d625462e6033f373e51f8c67f88fc429535b47; \
    get Adafruit_Sensor   adafruit/Adafruit_Sensor 0a9127a1e886ff1adb4c1b6f5958b24108d55aa6; \
    get IRremote          Arduino-IRremote/Arduino-IRremote 498dc591b255d8ba2e239c875804bdab2ab0fe91; \
    get Adafruit_NeoPixel adafruit/Adafruit_NeoPixel d514fc3beae85dd4c2b19781b93faa47bd6e996f; \
    get LedControl        wayoda/LedControl 2714e8b1ca1a8fcc7f6b6d5e77025cb5eb702c3e; \
    get Keypad            Chris--A/Keypad d04fa7c44d783f356de9dc8227e98fa034600700

WORKDIR /app
COPY package.json builder.js server.js ./
COPY libraries ./libraries
ENV ARDUINO_DIR=/opt/arduino BUILD_DIR=/app/build NODE_ENV=production
# Build the Arduino core and libraries now, so the first compile after a wake-up is quick.
RUN node builder.js --warm
RUN useradd -r -u 10001 builder && chown -R builder /app/build
USER builder
EXPOSE 10000
CMD ["node", "server.js"]
