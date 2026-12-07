/* Circuit Lab ESP32 compile server. POST /compile {code, board: 'c3'|'s3'} ->
   {ok, warnings, size} or {ok:false, errors, warnings}. GET /health. Runs on Google Cloud Run. */
'use strict';
const http = require('http');
const { compile, warm, version } = require('./compile');
const PORT = +process.env.PORT || 8080;
const ALLOW = (process.env.ALLOW_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean);
const started = Date.now();
let ready = false, core = '', warmErr = '';
/* The image already holds a warm build for both boards (made while the image was built), so the
   server is ready at once. Cloud Run gives a server almost no CPU between requests, so warming up
   again here would only hold the boards busy for minutes. Set WARM_ON_START=1 to do it anyway. */
if (process.env.WARM_ON_START === '1') warm().then(async () => { ready = true; core = await version(); console.log('ready, core', core); }).catch((e) => { warmErr = e.message; console.error(e.message); });
else { ready = true; version().then((v) => { core = v; console.log('ready, core', core); }); }

/* one board compiles one sketch at a time; a short queue in front, and a limit per device */
const PER_DEVICE = +process.env.PER_DEVICE || 12;
const hits = new Map();
const tooMany = (key) => { const now = Date.now(), h = (hits.get(key) || []).filter((t) => now - t < 60000); h.push(now); hits.set(key, h); return h.length > PER_DEVICE; };
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (!h.length || now - h[h.length - 1] > 60000) hits.delete(k); }, 60000).unref();
let waiting = 0; const MAX_WAIT = +process.env.MAX_WAIT || 6;

function cors(req, res) {
  const o = req.headers.origin || '';
  const ok = ALLOW.includes('*') || ALLOW.includes(o) || ALLOW.some((a) => a.startsWith('*.') && o.endsWith(a.slice(1)));
  res.setHeader('Access-Control-Allow-Origin', ALLOW.includes('*') ? '*' : ok ? o : 'null');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('Vary', 'Origin');
}
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

http.createServer((req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && (url === '/health' || url === '/')) return send(res, 200, { ok: true, ready, core, boards: ['c3', 's3'], waiting, up: Math.round((Date.now() - started) / 1000), error: warmErr || undefined });
  if (req.method !== 'POST' || url !== '/compile') return send(res, 404, { ok: false, error: 'not found' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  let body = '', size = 0;
  req.on('data', (c) => { size += c.length; if (size > 120000) { send(res, 413, { ok: false, errors: [{ line: 0, msg: 'This sketch is too long to compile here.' }] }); req.destroy(); } else body += c; });
  req.on('end', async () => {
    if (res.writableEnded) return;
    let code, board, dev;
    try { const j = JSON.parse(body); code = j.code; board = String(j.board || ''); dev = String(j.device || '').slice(0, 40); } catch (e) { return send(res, 400, { ok: false, errors: [{ line: 0, msg: 'Bad request.' }] }); }
    if (tooMany(ip + ':' + dev)) return send(res, 429, { ok: false, errors: [{ line: 0, msg: 'Too many compiles in a minute. Wait a moment and try again.' }] });
    if (waiting >= MAX_WAIT) return send(res, 503, { ok: false, errors: [{ line: 0, msg: 'The ESP32 compiler is busy. Try again in a minute.' }] });
    waiting++;
    try { send(res, 200, await compile(code, board)); }
    catch (e) { console.error(e); send(res, 500, { ok: false, errors: [{ line: 0, msg: 'The compile server had a problem: ' + e.message }] }); }
    finally { waiting--; }
  });
}).listen(PORT, () => console.log('Circuit Lab ESP32 compile server on port', PORT));
