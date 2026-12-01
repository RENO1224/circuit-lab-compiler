/* Tests the server with the stand-in compiler: node test/unit.js */
'use strict';
process.env.ARDUINO_CLI = require('path').join(__dirname, 'mock-cli.js');
process.env.WORK_DIR = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'esp-'));
process.env.PORT = '18089';
const fs = require('fs'), path = require('path');
require('../server');
const post = (body) => fetch('http://127.0.0.1:18089/compile', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://cdlb-circuitlab.johnreno25.workers.dev' }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, cors: r.headers.get('access-control-allow-origin'), j: await r.json() }));
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
(async () => {
  await new Promise((r) => setTimeout(r, 600));
  const h = await (await fetch('http://127.0.0.1:18089/health')).json();
  ok(h.ok && h.ready && h.core === '3.3.13-mock', 'health says ready with the core version');
  const rx = await post({ code: fs.readFileSync(path.join(__dirname, 'rc_truck_rx.ino'), 'utf8'), board: 'c3', device: 't1' });
  ok(rx.status === 200 && rx.j.ok && rx.j.size.flash === 912345 && rx.j.size.ram === 38212, 'truck sketch compiles with sizes');
  ok(rx.cors === '*', 'CORS header present');
  const e = await post({ code: 'void setup() {\n  int a = 5\n}\nvoid loop() {}\n', board: 'c3', device: 't1' });
  ok(!e.j.ok && e.j.errors[0].line === 3 && /expected/.test(e.j.errors[0].msg) && e.j.warnings.length === 1, 'error parsed with its line and a warning');
  const u = await post({ code: 'void setup() {\n  pinMod(4, OUTPUT);\n}\nvoid loop() {}\n', board: 's3', device: 't1' });
  ok(!u.j.ok && u.j.errors[0].line === 2 && /pinMode/.test(u.j.errors[0].msg), 'undeclared name with the hint');
  const again = await post({ code: fs.readFileSync(path.join(__dirname, 'rc_truck_rx.ino'), 'utf8'), board: 'c3', device: 't1' });
  ok(again.j.cached, 'same sketch is answered from the cache');
  const nb = await post({ code: 'x', board: 'uno', device: 't1' });
  ok(!nb.j.ok && /board/.test(nb.j.errors[0].msg), 'unknown board refused');
  const lim = []; for (let i = 0; i < 14; i++) lim.push(post({ code: 'void setup(){}\nvoid loop(){}\n//' + i, board: 'c3', device: 'spam' }));
  const rs = await Promise.all(lim); ok(rs.some((r) => r.status === 429), 'a device that sends too many is slowed down');
  console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
})();
