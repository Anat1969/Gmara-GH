// שרת מקומי לבדיקות: dist, ואותה לוגיקה של היומן מעל אחסון בזיכרון
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { check, pathOf, sync } from '../lib/journal.mjs';
export const memory = () => { const m = new Map(); let n = 0; const tick = () => new Promise(r => setTimeout(r, 1)); return {
  map: m,
  async read(p) { await tick(); return m.has(p) ? structuredClone(m.get(p)) : null; },
  async write(p, docs, etag) { await tick(); if (m.get(p)?.etag != etag) return false; m.set(p, structuredClone({ docs, etag: String(++n) })); return true; } }; };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export const serve = (store = memory()) => new Promise(done => { const state = { down: false, store };
  const s = createServer(async (q, r) => { const u = new URL(q.url, 'http://x');
    if (u.pathname == '/api/journal') { const out = (c, b) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(b)); };
      if (state.down) return out(503, {});
      try { const p = pathOf(q.headers.authorization); if (q.method == 'GET') return out(200, { docs: (await store.read(p))?.docs || {} });
        let b = ''; for await (const c of q) b += c; return out(200, { docs: await sync(store, p, check(JSON.parse(b).docs)) }); } catch (e) { return out(e.status || 500, { error: e.message }); } }
    try { const f = u.pathname == '/' ? '/index.html' : u.pathname; const b = await readFile('dist' + f); r.writeHead(200, { 'content-type': T[extname(f)] || 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  s.listen(0, () => done({ url: `http://localhost:${s.address().port}/`, state, close: () => s.close() })); });
