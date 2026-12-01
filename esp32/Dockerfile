# Circuit Lab ESP32 compile server: ESP32-C3 and ESP32-S3 sketches in, compiler messages out.
# Built and run by Google Cloud Run (see README.md). The image holds the official arduino-esp32 core
# and a warm build for both boards, so a compile after a cold start takes seconds, not minutes.
FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl nodejs python3 \
 && rm -rf /var/lib/apt/lists/*

# arduino-cli, the same tool the Arduino IDE uses underneath
RUN curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR=/usr/local/bin sh

# The official ESP32 core. Pinned so every build is the same; falls back to the newest 3.x if that
# exact version is ever withdrawn.
ARG ESP32_CORE=3.3.13
ENV ARDUINO_DIRECTORIES_DATA=/opt/arduino15 ARDUINO_DIRECTORIES_USER=/opt/arduino-user ARDUINO_BUILD_CACHE_PATH=/app/cache
RUN arduino-cli config init --overwrite \
 && arduino-cli config set board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json \
 && arduino-cli core update-index \
 && (arduino-cli core install esp32:esp32@${ESP32_CORE} || arduino-cli core install esp32:esp32) \
 && arduino-cli core list

# Keep only what the C3 and S3 need: the prebuilt libraries for other chips, and the debuggers,
# are several gigabytes nobody uses here.
RUN set -e; L=$(ls -d /opt/arduino15/packages/esp32/tools/esp32-arduino-libs/*/ 2>/dev/null | head -1); \
    if [ -n "$L" ]; then for d in "$L"*/; do n=$(basename "$d"); case "$n" in esp32c3|esp32s3) ;; *) [ -d "$d" ] && case "$n" in esp32*) rm -rf "$d";; esac;; esac; done; fi; \
    rm -rf /opt/arduino15/packages/esp32/tools/*gdb* /opt/arduino15/packages/esp32/tools/openocd-esp32 /opt/arduino15/staging; \
    du -sh /opt/arduino15

WORKDIR /app
COPY package.json compile.js server.js ./
COPY test ./test
ENV WORK_DIR=/app/work NODE_ENV=production
# Build the core for both boards now, then prove the truck and remote sketches compile.
RUN node -e "require('./compile').warm().then(()=>console.log('warm ok'),(e)=>{console.error(e);process.exit(1)})" \
 && node test/smoke.js
RUN useradd -r -u 10001 -m builder && chown -R builder /app /opt/arduino15 /opt/arduino-user
USER builder
ENV HOME=/home/builder
EXPOSE 8080
CMD ["node", "server.js"]
