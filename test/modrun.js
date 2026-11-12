const { build } = require('../builder');
const S = require('./modsketches');
(async () => {
  let bad = 0;
  for (const [k, code] of Object.entries(S)) {
    const r = await build(code);
    console.log(k.padEnd(8), r.ok ? `OK flash ${r.flash} ram ${r.ram} ${r.ms}ms` : 'ERR ' + JSON.stringify(r.errors).slice(0, 600) + '\n' + (r.raw || '').slice(0, 1500));
    if (r.ok) require('fs').writeFileSync(__dirname + '/' + k + '.hex', r.hex); else bad++;
  }
  process.exit(bad ? 1 : 0);
})();
