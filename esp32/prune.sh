#!/bin/sh
# Shrinks the image: moves out the ESP32 libraries for chips Truck Lab doesn't use, and the
# debuggers, then compiles both sketches again. If that compile fails, everything goes back.
T=${ESP_TOOLS:-/opt/arduino15/packages/esp32/tools}
SMOKE=${SMOKE:-node test/smoke.js}
HOLD=/tmp/pruned; mkdir -p "$HOLD"
du -sh "$T" 2>/dev/null
for d in "$T"/*; do
  n=$(basename "$d")
  case "$n" in
    esp32c3-libs|esp32s3-libs|esp32-libs|esp32-arduino-libs) ;;  # the C3, the S3, the shared files (the old layout is sorted below)
    esp32*-libs|*gdb*|openocd-esp32) mv "$d" "$HOLD/" ;;         # other chips, debuggers
  esac
done
# the older layout kept every chip in one folder: esp32-arduino-libs/<version>/<chip>
for v in "$T"/esp32-arduino-libs/*/; do
  [ -d "$v" ] || continue
  for c in "$v"*/; do
    n=$(basename "$c")
    case "$n" in esp32c3|esp32s3) ;; esp32*) mkdir -p "$HOLD/old/$(basename "$v")"; mv "$c" "$HOLD/old/$(basename "$v")/" ;; esac
  done
done
if COMPILE_TIMEOUT=1200000 $SMOKE; then
  echo "pruned: $(du -sh "$HOLD" | cut -f1) removed"; rm -rf "$HOLD"
else
  echo "pruning broke a compile: putting everything back"
  for d in "$HOLD"/*; do [ "$(basename "$d")" = old ] || mv "$d" "$T/"; done
  for v in "$HOLD"/old/*; do [ -d "$v" ] && mv "$v"/* "$T/esp32-arduino-libs/$(basename "$v")/"; done
  rm -rf "$HOLD"
  $SMOKE || exit 1
fi
du -sh "$T" 2>/dev/null
