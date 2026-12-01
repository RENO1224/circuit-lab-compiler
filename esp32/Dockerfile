# Circuit Lab ESP32 compile server: ESP32-C3 and ESP32-S3 sketches in, compiler messages out.
# Built by Google Cloud Build (cloudbuild.yaml, up to 60 minutes) and run by Google Cloud Run
# (see README.md). The image holds the official arduino-esp32 core and a warm build for both boards,
# so a compile after a cold start takes seconds, not minutes.
FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl nodejs python3 \
 && rm -rf /var/lib/apt/lists/*

# arduino-cli, the same tool the Arduino IDE uses underneath
RUN curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR=/usr/local/bin sh

ARG ESP32_CORE=3.3.13
ENV ARDUINO_DIRECTORIES_DATA=/opt/arduino15 ARDUINO_DIRECTORIES_USER=/opt/arduino-user ARDUINO_BUILD_CACHE_PATH=/app/cache \
    WORK_DIR=/app/work NODE_ENV=production
WORKDIR /app
COPY package.json compile.js server.js prune.sh ./
COPY test ./test

# One step, so the parts removed at the end never reach the finished image:
# 1. install the official ESP32 core (pinned, so every build is the same; the newest 3.x if that
#    exact version is ever withdrawn),
# 2. build the core for both boards and prove the truck and remote sketches compile,
# 3. remove the libraries for chips we don't use (C5, C6, H2, P4, S2...) and the debuggers,
#    then compile again; if anything we removed was needed after all, it is put back.
RUN arduino-cli config init --overwrite \
 && arduino-cli config set board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json \
 && arduino-cli core update-index \
 && (arduino-cli core install esp32:esp32@${ESP32_CORE} || arduino-cli core install esp32:esp32) \
 && arduino-cli core list \
 && COMPILE_TIMEOUT=1200000 node -e "require('./compile').warm().then(()=>console.log('warm ok'),(e)=>{console.error(e);process.exit(1)})" \
 && COMPILE_TIMEOUT=1200000 node test/smoke.js \
 && sh prune.sh \
 && rm -rf /opt/arduino15/staging /root/.cache

# the server runs as an ordinary user, not root
RUN mkdir -p /opt/arduino-user /app/work /app/cache \
 && useradd -u 10001 -m builder \
 && chown -R builder /app /opt/arduino15 /opt/arduino-user
USER builder
ENV HOME=/home/builder
EXPOSE 8080
CMD ["node", "server.js"]
