/* Circuit Lab ESP32 compiler: compiles a sketch for the ESP32-C3 or ESP32-S3 Super Mini with the
   official arduino-esp32 core (3.x) through arduino-cli, exactly like the Arduino IDE does.
   Each board keeps one sketch folder and one build folder, so after the first compile only the
   sketch itself is rebuilt (the core is built into the container image ahead of time). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFile } = require('child_process');

const CLI = process.env.ARDUINO_CLI || 'arduino-cli';
const WORK = process.env.WORK_DIR || '/app/work';
const BOARDS = {
  c3: { name: 'ESP32-C3 Super Mini', fqbn: 'esp32:esp32:esp32c3:CDCOnBoot=cdc', flash: 1310720, ram: 327680 },
  s3: { name: 'ESP32-S3 Super Mini', fqbn: 'esp32:esp32:esp32s3:USBMode=hwcdc,CDCOnBoot=cdc', flash: 1310720, ram: 327680 }
};
const TIMEOUT = +process.env.COMPILE_TIMEOUT || 240000;

const run = (args, opts) => new Promise((res) => {
  execFile(CLI, args, Object.assign({ timeout: TIMEOUT, maxBuffer: 16 << 20 }, opts || {}), (err, stdout, stderr) =>
    res({ code: err ? (err.code || 1) : 0, out: String(stdout || ''), err: String(stderr || ''), killed: !!(err && err.killed) }));
});
/* one compile at a time per board: they share a build folder */
const locks = {};
function withLock(b, fn) { const prev = locks[b] || Promise.resolve(); const p = prev.then(fn, fn); locks[b] = p.catch(() => {}); return p; }

/* gcc messages for the sketch: errors and warnings, with the sketch's own line numbers */
function parse(text) {
  const errors = [], warnings = [], seen = new Set();
  text.split('\n').forEach((l) => {
    const m = /sketch\.ino:(\d+):(?:(\d+):)?\s*(fatal error|error|warning):\s*(.*)$/.exec(l);
    if (m) {
      const item = { line: +m[1], col: m[2] ? +m[2] : 0, msg: m[4].trim() }, k = m[3] + item.line + item.msg;
      if (seen.has(k)) return; seen.add(k);
      (m[3] === 'warning' ? warnings : errors).push(item); return;
    }
    const u = /undefined reference to `([^'`(]+)/.exec(l);
    if (u && !errors.some((x) => x.msg.includes(u[1]))) errors.push({ line: 0, col: 0, msg: `undefined reference to '${u[1]}'` });
  });
  return { errors, warnings };
}
/* "Sketch uses 912345 bytes (69%) of program storage space..." and the RAM line */
function sizes(text) {
  const f = /Sketch uses (\d+) bytes/.exec(text), r = /Global variables use (\d+) bytes/.exec(text);
  return { flash: f ? +f[1] : null, ram: r ? +r[1] : null };
}
const cache = new Map();
function remember(key, r) { cache.set(key, r); if (cache.size > 60) cache.delete(cache.keys().next().value); return r; }

async function compile(code, board) {
  const B = BOARDS[board];
  if (!B) return { ok: false, errors: [{ line: 0, msg: 'Pick a board: c3 or s3.' }] };
  if (typeof code !== 'string' || !code.trim()) return { ok: false, errors: [{ line: 0, msg: 'The sketch is empty.' }] };
  if (code.length > 80000) return { ok: false, errors: [{ line: 0, msg: 'This sketch is too long to compile here.' }] };
  const key = board + ':' + crypto.createHash('sha256').update(code).digest('hex');
  if (cache.has(key)) return Object.assign({ cached: true }, cache.get(key));
  return withLock(board, async () => {
    const t0 = Date.now();
    const sk = path.join(WORK, board, 'sketch'), bp = path.join(WORK, board, 'build');
    fs.mkdirSync(sk, { recursive: true }); fs.mkdirSync(bp, { recursive: true });
    fs.writeFileSync(path.join(sk, 'sketch.ino'), code);
    const r = await run(['compile', '--fqbn', B.fqbn, '--build-path', bp, '--warnings', 'default', '--no-color', sk]);
    const text = r.out + '\n' + r.err, p = parse(text), ms = Date.now() - t0;
    if (r.killed) return { ok: false, errors: [{ line: 0, msg: 'Compiling took too long. Try again in a moment.' }], ms };
    if (r.code) {
      if (!p.errors.length) p.errors.push({ line: 0, col: 0, msg: (r.err.trim().split('\n').filter(Boolean).pop() || 'The compiler stopped.').slice(0, 300) });
      return remember(key, { ok: false, board: B.name, errors: p.errors, warnings: p.warnings, raw: text.slice(-4000), ms });
    }
    return remember(key, { ok: true, board: B.name, warnings: p.warnings, size: sizes(text), max: { flash: B.flash, ram: B.ram }, ms });
  });
}
/* compile an empty sketch for both boards, so the core is already built */
async function warm() {
  for (const b of Object.keys(BOARDS)) { const r = await compile('void setup() {}\nvoid loop() {}\n', b); if (!r.ok) throw new Error(`warm-up for ${b} failed: ${JSON.stringify(r.errors)}`); }
}
async function version() { const r = await run(['core', 'list', '--format', 'json']); try { const j = JSON.parse(r.out); const list = j.platforms || j; const e = list.find((x) => (x.id || '').startsWith('esp32:esp32')); return e ? (e.installed_version || e.installed || '') : ''; } catch (e) { return ''; } }
module.exports = { compile, warm, version, parse, sizes, BOARDS };
