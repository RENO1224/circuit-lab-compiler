#!/usr/bin/env node
/* A stand-in for arduino-cli, for testing the server without the 2 GB ESP32 core.
   It answers like the real tool: a missing semicolon gives a gcc error with the sketch line. */
const fs = require('fs'), path = require('path');
const a = process.argv.slice(2);
if (a[0] === 'core') { process.stdout.write(JSON.stringify({ platforms: [{ id: 'esp32:esp32', installed_version: '3.3.13-mock' }] })); process.exit(0); }
const sk = a[a.length - 1], code = fs.readFileSync(path.join(sk, 'sketch.ino'), 'utf8').split('\n');
const bad = code.findIndex((l) => /^\s*int \w+ = \d+\s*$/.test(l));
if (bad >= 0) { process.stderr.write(`${sk}/sketch.ino: In function 'void setup()':\n${sk}/sketch.ino:${bad + 2}:1: error: expected ',' or ';' before '}' token\n${sk}/sketch.ino:3:7: warning: unused variable 'a' [-Wunused-variable]\nexit status 1\n`); process.exit(1); }
const und = code.findIndex((l) => /pinMod\(/.test(l));
if (und >= 0) { process.stderr.write(`${sk}/sketch.ino:${und + 1}:3: error: 'pinMod' was not declared in this scope; did you mean 'pinMode'?\n`); process.exit(1); }
process.stdout.write('Sketch uses 912345 bytes (69%) of program storage space. Maximum is 1310720 bytes.\nGlobal variables use 38212 bytes (11%) of dynamic memory, leaving 289468 bytes for local variables. Maximum is 327680 bytes.\n');
