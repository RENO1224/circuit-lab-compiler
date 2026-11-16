/* Circuit Lab compile server. POST /compile {code} -> {ok, hex} or {ok:false, errors}. GET /health. */
'use strict';
const http = require('http');
const { build, warm } = require('./builder');
const PORT = +process.env.PORT || 10000;
const MAX_JOBS = +process.env.MAX_JOBS || 2;
const ALLOW = (process.env.ALLOW_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean);
let ready = false, active = 0; const waiting = [];
const started = Date.now();
warm().then(() => { ready = true; console.log('ready'); }).catch((e) => console.error('warm-up failed:', e.message));

/* a small queue, so a whole class pressing Compile at once takes turns instead of crashing */
const slot = () => new Promise((res) => { if (active < MAX_JOBS) { active++; res(); } else waiting.push(res); });
const free = () => { const n = waiting.shift(); if (n) n(); else active--; };
/* 20 compiles a minute for each device is plenty for a student. A whole classroom usually shares
   one school internet address, so that address gets a much bigger allowance (PER_SCHOOL). */
const PER_DEVICE = +process.env.PER_DEVICE || 20, PER_SCHOOL = +process.env.PER_SCHOOL || 400;
const hits = new Map();
const count = (key, max) => { const now = Date.now(), h = (hits.get(key) || []).filter((t) => now - t < 60000); h.push(now); hits.set(key, h); return h.length > max; };
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (!h.length || now - h[h.length - 1] > 60000) hits.delete(k); }, 60000).unref();
const tooMany = (ip, dev) => count('ip:' + ip, PER_SCHOOL) || (dev ? count('dev:' + ip + ':' + dev, PER_DEVICE) : false);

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
  if (req.method === 'GET' && (url === '/health' || url === '/')) return send(res, 200, { ok: true, ready, queue: waiting.length, busy: active, up: Math.round((Date.now() - started) / 1000), board: 'Arduino Uno' });
  if (req.method !== 'POST' || url !== '/compile') return send(res, 404, { ok: false, error: 'not found' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  let body = '', size = 0;
  req.on('data', (c) => { size += c.length; if (size > 100000) { send(res, 413, { ok: false, errors: [{ line: 0, msg: 'This sketch is too long to compile here.' }] }); req.destroy(); } else body += c; });
  req.on('end', async () => {
    let code, dev; try { const j = JSON.parse(body); code = j.code; dev = String(j.device || '').slice(0, 40); } catch (e) { return send(res, 400, { ok: false, errors: [{ line: 0, msg: 'Bad request.' }] }); }
    if (tooMany(ip, dev)) return send(res, 429, { ok: false, errors: [{ line: 0, msg: 'Too many compiles in a minute. Wait a moment and try again.' }] });
    await slot();
    try { const r = await build(code); send(res, 200, r); }
    catch (e) { console.error(e); send(res, 500, { ok: false, errors: [{ line: 0, msg: 'The compile server had a problem: ' + e.message }] }); }
    finally { free(); }
  });
}).listen(PORT, () => console.log('Circuit Lab compile server on port', PORT));
