/* Runs inside the image while it is built: the real compiler must accept the truck and remote
   sketches and point at the right line for a mistake. The build stops if any of this fails. */
'use strict';
const fs = require('fs'), path = require('path');
const { compile } = require('../compile');
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
(async () => {
  const fail = (m) => { console.error('SMOKE FAIL:', m); process.exit(1); };
  const rx = await compile(read('rc_truck_rx.ino'), 'c3'); if (!rx.ok) fail('truck sketch on the C3: ' + JSON.stringify(rx.errors));
  const tx = await compile(read('rc_truck_tx.ino').replace('{0x00, 0x00, 0x00, 0x00, 0x00, 0x00}', '{0x34, 0x85, 0x18, 0x7A, 0x2C, 0x41}'), 's3'); if (!tx.ok) fail('remote sketch on the S3: ' + JSON.stringify(tx.errors));
  const bad = await compile('void setup() {\n  int a = 5\n}\nvoid loop() {}\n', 'c3'); if (bad.ok || !bad.errors.length || ![2, 3].includes(bad.errors[0].line)) fail('missing semicolon not reported near line 2: ' + JSON.stringify(bad));
  console.log('smoke ok:', 'C3', rx.size, rx.ms + ' ms;', 'S3', tx.size, tx.ms + ' ms');
})();
