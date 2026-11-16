/* Circuit Lab compile server: turns an Arduino Uno sketch into a .hex file.
   It does what the Arduino IDE does for an Uno, with the same avr-gcc compiler and the
   official Arduino core: add #include <Arduino.h>, add function prototypes, compile, link.
   No arduino-cli and no outside services: everything it needs is installed in the container. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFile } = require('child_process');

const ARD = process.env.ARDUINO_DIR || '/opt/arduino';
const CORE = path.join(ARD, 'ArduinoCore-avr');
const BUILD = process.env.BUILD_DIR || path.join(os.tmpdir(), 'cl-build');
const LIBS = {
  'Servo.h': { name: 'Servo', dir: path.join(ARD, 'Servo', 'src'), sub: ['avr'] },
  'LiquidCrystal.h': { name: 'LiquidCrystal', dir: path.join(ARD, 'LiquidCrystal', 'src') },
  'LiquidCrystal_I2C.h': { name: 'LiquidCrystal_I2C', dir: path.join(__dirname, 'libraries', 'LiquidCrystal_I2C'), needs: ['Wire.h'] },
  'Wire.h': { name: 'Wire', dir: path.join(CORE, 'libraries', 'Wire', 'src'), sub: ['utility'] },
  'SPI.h': { name: 'SPI', dir: path.join(CORE, 'libraries', 'SPI', 'src') },
  'EEPROM.h': { name: 'EEPROM', dir: path.join(CORE, 'libraries', 'EEPROM', 'src') },
  'SoftwareSerial.h': { name: 'SoftwareSerial', dir: path.join(CORE, 'libraries', 'SoftwareSerial', 'src') },
  /* modules (Nov 2026): DHT11/DHT22, IR remote, NeoPixel LEDs, 8x8 LED matrix (MAX7219), 4x4 keypad */
  'DHT.h': { name: 'DHT', dir: path.join(ARD, 'DHT'), needs: ['Adafruit_Sensor.h'] },
  'DHT_U.h': { name: 'DHT', dir: path.join(ARD, 'DHT'), needs: ['Adafruit_Sensor.h'] },
  'Adafruit_Sensor.h': { name: 'Adafruit_Sensor', dir: path.join(ARD, 'Adafruit_Sensor') },
  'IRremote.hpp': { name: 'IRremote', dir: path.join(ARD, 'IRremote', 'src'), headerOnly: true },
  'IRremote.h': { name: 'IRremote', dir: path.join(ARD, 'IRremote', 'src'), headerOnly: true },
  'TinyIRReceiver.hpp': { name: 'IRremote', dir: path.join(ARD, 'IRremote', 'src'), headerOnly: true },
  'Adafruit_NeoPixel.h': { name: 'Adafruit_NeoPixel', dir: path.join(ARD, 'Adafruit_NeoPixel') },
  'LedControl.h': { name: 'LedControl', dir: path.join(ARD, 'LedControl', 'src') },
  'Keypad.h': { name: 'Keypad', dir: path.join(ARD, 'Keypad', 'src') },
  /* stepper motor and the 0.96" OLED (Nov 2026) */
  'Stepper.h': { name: 'Stepper', dir: path.join(ARD, 'Stepper', 'src') },
  'Adafruit_SSD1306.h': { name: 'Adafruit_SSD1306', dir: path.join(ARD, 'Adafruit_SSD1306'), needs: ['Adafruit_GFX.h', 'Wire.h', 'SPI.h'] },
  'Adafruit_GFX.h': { name: 'Adafruit_GFX', dir: path.join(ARD, 'Adafruit_GFX'), needs: ['Adafruit_I2CDevice.h', 'Wire.h', 'SPI.h'] },
  'Adafruit_I2CDevice.h': { name: 'Adafruit_BusIO', dir: path.join(ARD, 'Adafruit_BusIO'), needs: ['Wire.h', 'SPI.h'] },
  'Adafruit_SPIDevice.h': { name: 'Adafruit_BusIO', dir: path.join(ARD, 'Adafruit_BusIO'), needs: ['Wire.h', 'SPI.h'] },
  'Adafruit_BusIO_Register.h': { name: 'Adafruit_BusIO', dir: path.join(ARD, 'Adafruit_BusIO'), needs: ['Wire.h', 'SPI.h'] }
};
const MCU = ['-mmcu=atmega328p', '-DF_CPU=16000000L', '-DARDUINO=10819', '-DARDUINO_AVR_UNO', '-DARDUINO_ARCH_AVR'];
const INC = ['-I' + path.join(CORE, 'cores', 'arduino'), '-I' + path.join(CORE, 'variants', 'standard')];
const CXX = ['-c', '-g', '-Os', '-w', '-std=gnu++11', '-fpermissive', '-fno-exceptions', '-ffunction-sections', '-fdata-sections', '-fno-threadsafe-statics', '-Wno-error=narrowing', '-flto', '-MMD'];
const CC = ['-c', '-g', '-Os', '-w', '-std=gnu11', '-ffunction-sections', '-fdata-sections', '-flto', '-fno-fat-lto-objects'];
const ASM = ['-c', '-g', '-x', 'assembler-with-cpp', '-flto'];
const FLASH_MAX = 32256, RAM_MAX = 2048;

const run = (cmd, args, opts) => new Promise((res) => {
  execFile(cmd, args, Object.assign({ timeout: 30000, maxBuffer: 4 << 20 }, opts || {}), (err, stdout, stderr) => res({ code: err ? (err.code || 1) : 0, out: String(stdout || ''), err: String(stderr || ''), killed: !!(err && err.killed) }));
});
const sources = (dir, sub) => {
  const out = [];
  const walk = (d, deep) => { if (!fs.existsSync(d)) return; fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p = path.join(d, e.name); if (e.isDirectory()) { if (deep || (sub || []).includes(e.name)) walk(p, true); } else if (/\.(c|cpp|S)$/.test(e.name)) out.push(p); }); };
  walk(dir, false); return out;
};
async function compileFile(src, obj, extraInc) {
  const ext = path.extname(src), inc = INC.concat((extraInc || []).map((d) => '-I' + d));
  const args = ext === '.cpp' ? CXX.concat(MCU, inc, [src, '-o', obj]) : ext === '.c' ? CC.concat(MCU, inc, [src, '-o', obj]) : ASM.concat(MCU, inc, [src, '-o', obj]);
  return run(ext === '.cpp' ? 'avr-g++' : 'avr-gcc', args);
}
/* the core and each library are compiled once, then reused for every sketch */
const archives = new Map();
async function archive(name, dir, sub, extraInc) {
  if (archives.has(name)) return archives.get(name);
  const p = (async () => {
    const outDir = path.join(BUILD, 'lib-' + name), a = path.join(outDir, name + '.a');
    if (fs.existsSync(a)) return a;
    fs.mkdirSync(outDir, { recursive: true });
    const objs = [];
    for (const src of sources(dir, sub)) {
      const obj = path.join(outDir, path.basename(src) + '.o');
      const r = await compileFile(src, obj, extraInc);
      if (r.code) throw new Error(`Building ${name} failed: ${r.err.slice(0, 400)}`);
      objs.push(obj);
    }
    const r = await run('avr-gcc-ar', ['rcs', a].concat(objs));
    if (r.code) throw new Error(`Packing ${name} failed: ${r.err}`);
    return a;
  })();
  archives.set(name, p);
  p.catch(() => archives.delete(name));
  return p;
}
const coreArchive = () => archive('core', path.join(CORE, 'cores', 'arduino'));
function libsFor(code) {
  const want = new Set();
  const add = (h) => { const L = LIBS[h]; if (!L || want.has(h)) return; want.add(h); (L.needs || []).forEach(add); };
  (code.match(/#\s*include\s*[<"]([^>"]+)[>"]/g) || []).forEach((m) => add(m.replace(/#\s*include\s*[<"]|[>"]/g, '').trim()));
  /* one entry per library, even when a sketch includes two of its headers */
  const seen = new Set();
  return Array.from(want).map((h) => LIBS[h]).filter((L) => (seen.has(L.name) ? false : (seen.add(L.name), true)));
}

/* ---------- .ino to .cpp, the way the Arduino IDE does it ---------- */
/* blank out comments and strings, keeping every newline, so line numbers stay true */
function blankOut(src) {
  let out = '', i = 0;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && n === '*') { out += '  '; i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i += 2; continue; }
    if (c === '"' || c === "'") { const q = c; out += ' '; i++; while (i < src.length && src[i] !== q && src[i] !== '\n') { if (src[i] === '\\') { out += ' '; i++; } out += ' '; i++; } out += ' '; i++; continue; }
    out += c; i++;
  }
  return out;
}
/* top-level function definitions: "type name(args) {" at brace depth 0 */
function prototypes(src) {
  const b = blankOut(src), protos = []; let depth = 0, firstLine = 0, stmtStart = 0;
  for (let i = 0; i < b.length; i++) {
    const c = b[i];
    if (c === '{') {
      if (depth === 0) {
        const head = b.slice(stmtStart, i).replace(/\s+/g, ' ').trim();
        const m = /^((?:[A-Za-z_][\w:<>,*&\s]*?\s+[*&]*)|(?:[A-Za-z_][\w:<>]*[*&]+\s*))([A-Za-z_]\w*)\s*\(([^()]*)\)\s*(const)?$/.exec(head);
        if (m && !/^(if|else|for|while|switch|do|return|struct|class|enum|union|typedef|namespace)\b/.test(head) && !/\b(struct|class|enum|union)\b/.test(m[1])) {
          const line = src.slice(0, stmtStart).split('\n').length + (src.slice(stmtStart, i).match(/^\s*/)[0].split('\n').length - 1);
          if (!firstLine) firstLine = line;
          protos.push(`${m[1].trim()} ${m[2]}(${m[3].trim()});`);
        }
      }
      depth++;
    } else if (c === '}') { depth = Math.max(0, depth - 1); if (depth === 0) stmtStart = i + 1; }
    else if (c === ';' && depth === 0) stmtStart = i + 1;
    else if (c === '#' && depth === 0) { const e = b.indexOf('\n', i); stmtStart = e < 0 ? b.length : e + 1; i = stmtStart - 1; }
  }
  return { protos, firstLine };
}
function inoToCpp(code) {
  const { protos, firstLine } = prototypes(code);
  const lines = code.split('\n');
  if (!protos.length || !firstLine) return '#include <Arduino.h>\n#line 1 "sketch.ino"\n' + code + '\n';
  const before = lines.slice(0, firstLine - 1).join('\n'), after = lines.slice(firstLine - 1).join('\n');
  return `#include <Arduino.h>\n#line 1 "sketch.ino"\n${before}\n${protos.join('\n')}\n#line ${firstLine} "sketch.ino"\n${after}\n`;
}

/* ---------- errors, in the order they appear ---------- */
function parseErrors(text) {
  const out = [];
  text.split('\n').forEach((l) => {
    const m = /sketch\.ino:(\d+):(?:(\d+):)?\s*(fatal error|error):\s*(.*)$/.exec(l);
    if (m) out.push({ line: +m[1], col: m[2] ? +m[2] : 0, msg: m[4].trim() });
    const u = /undefined reference to `([^'`(]+)/.exec(l);
    if (u && !out.some((x) => x.msg.includes(u[1]))) out.push({ line: 0, col: 0, msg: `undefined reference to '${u[1]}'` });
  });
  return out;
}

/* ---------- the whole job ---------- */
const cache = new Map();
async function build(code) {
  if (typeof code !== 'string' || !code.trim()) return { ok: false, errors: [{ line: 0, msg: 'The sketch is empty.' }] };
  if (code.length > 60000) return { ok: false, errors: [{ line: 0, msg: 'This sketch is too long to compile here.' }] };
  const key = crypto.createHash('sha256').update(code).digest('hex');
  if (cache.has(key)) { const r = cache.get(key); cache.delete(key); cache.set(key, r); return Object.assign({ cached: true }, r); }
  const t0 = Date.now();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cl-sk-'));
  try {
    const libs = libsFor(code);
    const missing = (code.match(/#\s*include\s*<([^>]+)>/g) || []).map((m) => m.replace(/#\s*include\s*<|>/g, '').trim()).filter((h) => !LIBS[h] && !/^(Arduino|avr\/|util\/|math|stdlib|string|stdio|stdint|inttypes|ctype)/.test(h));
    if (missing.length) return { ok: false, errors: [{ line: lineOf(code, missing[0]), msg: `${missing[0]}: No such file or directory` }], missingLib: missing[0] };
    const core = await coreArchive();
    const libA = [];
    for (const L of libs) if (!L.headerOnly) libA.push(await archive(L.name, L.dir, L.sub, libs.map((x) => x.dir)));
    const cpp = path.join(dir, 'sketch.ino.cpp'); fs.writeFileSync(cpp, inoToCpp(code));
    const c = await run('avr-g++', CXX.concat(MCU, INC, libs.map((x) => '-I' + x.dir), [cpp, '-o', path.join(dir, 'sketch.o')]), { cwd: dir });
    if (c.killed) return { ok: false, errors: [{ line: 0, msg: 'Compiling took too long.' }] };
    if (c.code) return remember(key, { ok: false, errors: parseErrors(c.err), raw: c.err.slice(0, 3000) });
    const elf = path.join(dir, 'sketch.elf');
    const l = await run('avr-gcc', ['-w', '-Os', '-g', '-flto', '-fuse-linker-plugin', '-Wl,--gc-sections', '-mmcu=atmega328p', '-o', elf, path.join(dir, 'sketch.o'), '-Wl,--start-group'].concat(libA, [core, '-lm', '-Wl,--end-group']), { cwd: dir });
    if (l.code) return remember(key, { ok: false, errors: parseErrors(l.err).length ? parseErrors(l.err) : [{ line: 0, msg: (l.err.split('\n').find((x) => /error|undefined/.test(x)) || 'Linking failed.').replace(/^.*?:\s*/, '') }], raw: l.err.slice(0, 3000) });
    const hexf = path.join(dir, 'sketch.hex');
    await run('avr-objcopy', ['-O', 'ihex', '-R', '.eeprom', elf, hexf]);
    const sz = await run('avr-size', ['-A', elf]);
    const sec = (n) => { const m = new RegExp('^\\' + n + '\\s+(\\d+)', 'm').exec(sz.out); return m ? +m[1] : 0; };
    const flash = sec('.text') + sec('.data'), ram = sec('.data') + sec('.bss');
    if (flash > FLASH_MAX) return remember(key, { ok: false, errors: [{ line: 0, msg: `Sketch too big: ${flash} bytes of ${FLASH_MAX}.` }] });
    return remember(key, { ok: true, hex: fs.readFileSync(hexf, 'utf8'), flash, ram, ramWarn: ram > RAM_MAX * 0.85, ms: Date.now() - t0 });
  } finally { fs.rm(dir, { recursive: true, force: true }, () => {}); }
}
function lineOf(code, needle) { const i = code.indexOf(needle); return i < 0 ? 0 : code.slice(0, i).split('\n').length; }
function remember(key, r) { cache.set(key, r); if (cache.size > 300) cache.delete(cache.keys().next().value); return r; }
async function warm() {
  await coreArchive();
  for (const h of ['Servo.h', 'Wire.h', 'LiquidCrystal_I2C.h', 'LiquidCrystal.h', 'DHT.h', 'Adafruit_NeoPixel.h', 'LedControl.h', 'Keypad.h', 'Stepper.h', 'Adafruit_SSD1306.h']) {
    const libs = libsFor(`#include <${h}>`);
    for (const L of libs) if (!L.headerOnly) await archive(L.name, L.dir, L.sub, libs.map((x) => x.dir));
  }
}

module.exports = { build, warm, inoToCpp, prototypes, parseErrors, LIBS };
if (require.main === module && process.argv[2] === '--warm') warm().then(() => console.log('core and libraries built in', BUILD)).catch((e) => { console.error(e.message); process.exit(1); });
