const { build, inoToCpp } = require('../builder');
const S = require('./sketches');
(async () => {
  for (const [k, code] of Object.entries(S)) {
    const r = await build(code);
    console.log(k.padEnd(11), r.ok ? `OK flash ${r.flash} ram ${r.ram} ${r.ms}ms hex ${r.hex.length}b` : 'ERR ' + JSON.stringify(r.errors));
    if (r.ok) require('fs').writeFileSync(__dirname + '/' + k + '.hex', r.hex);
  }
  const t = Date.now(); const r = await build(S.blink); console.log('cached', r.cached, Date.now() - t, 'ms');
})();
