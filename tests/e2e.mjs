// בדיקה בדפדפן מול dist: שמירה, מכשיר שני, פרטיות, נלמד, נפילת ענן וחיבור מחדש, הקלטה ונייד
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { serve } from './server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const s = await serve(), b = await chromium.launch(), SHOT = process.env.SHOTS; if (SHOT) mkdirSync(SHOT, { recursive: true });
const device = async (w = 1440, h = 900) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.route(/appofapp|googleapis|gstatic/, r => r.abort()); return p; };
const DAY = '#d-2027-01-02', saved = p => p.waitForFunction(() => document.getElementById('st').textContent == 'נשמר בענן.', null, { timeout: 9000 });
try {
  const a = await device(); await a.goto(s.url + DAY); await a.fill('#note', 'תשובה ראשונה'); await saved(a);
  if (SHOT) await a.screenshot({ path: SHOT + '/desktop.png' });
  const fit = await a.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]); console.log('גלישה במחשב', fit); assert(fit[0] <= 0);
  await a.reload(); await a.waitForFunction(() => document.getElementById('note').value == 'תשובה ראשונה');
  const key = await a.evaluate(() => localStorage.getItem('daf-key')); assert.match(key, /^[a-z2-7]{32}$/); assert(!a.url().includes(key));
  assert(![...s.state.store.map.keys()].join().includes(key), 'המפתח לא נשמר בשרת');

  const c = await device(390, 844); await c.goto(s.url + DAY); await c.waitForTimeout(500); assert.equal(await c.inputValue('#note'), '', 'מכשיר זר לא רואה את היומן');
  await c.goto(s.url + '#d-2027-01-03'); await c.reload(); await c.fill('#note', 'מהטלפון'); await saved(c);
  if (SHOT) await c.screenshot({ path: SHOT + '/mobile.png', fullPage: true });
  await c.click('#jr'); await c.fill('#kin', 'קצר'); await c.click('#kform button'); assert.match(await c.textContent('#kst'), /לא מפתח מלא/);
  if (SHOT) await c.screenshot({ path: SHOT + '/mobile-journal.png', fullPage: true });
  await c.fill('#kin', key); await Promise.all([c.waitForEvent('load'), c.click('#kform button')]);
  await c.waitForFunction(() => /תשובה ראשונה[\s\S]*מהטלפון/.test(document.getElementById('jl').textContent));
  assert(await c.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'נייד בלי גלילה אופקית');
  await a.reload(); await a.click('#jr'); await a.waitForFunction(() => /מהטלפון/.test(document.getElementById('jl').textContent));
  if (SHOT) await a.screenshot({ path: SHOT + '/journal.png' });

  // "נלמד" ביום אחר מהיום: מסומן במכשיר אחד, מופיע בשני, וביטול עובר חזרה
  const pressed = (p, v) => p.waitForFunction(v => document.getElementById('dn')?.getAttribute('aria-pressed') == v, v), F = '#d-2027-01-20';
  const sent = p => p.waitForResponse(r => r.url().endsWith('/api/journal') && r.request().method() == 'POST' && r.ok());
  for (const [x, y, v] of [[a, c, 'true'], [c, a, 'false']]) { await x.goto(s.url + F); await x.reload(); await x.waitForTimeout(300); await Promise.all([sent(x), x.click('#dn')]); await pressed(x, v); await y.goto(s.url + F); await y.reload(); await pressed(y, v); }
  assert.equal(await a.evaluate(() => DAYS.length), 31);

  s.state.down = true; const d = await device(); await d.clock.install(); await d.goto(s.url + DAY); await d.fill('#note', 'בלי ענן'); await d.waitForFunction(() => /בדפדפן/.test(document.getElementById('st').textContent));
  s.state.down = false; await d.clock.fastForward(21000); await d.waitForTimeout(300); await d.clock.fastForward(5000); await saved(d); // חיבור מחדש בלי רענון
  await d.reload(); await saved(d); assert.equal(await d.inputValue('#note'), 'בלי ענן');
  assert.equal(await a.locator('textarea').count(), await a.locator('.voice-btn').count(), 'הקלטה ליד כל שדה');
  for (const p of [a, c, d]) assert.deepEqual(p.errs, []);
  console.log('עבר: שמירה, רענון, מכשיר שני, איחוד יומנים, פרטיות, נלמד, נפילת ענן וחיבור מחדש, הקלטה, נייד');
} finally { await b.close(); s.close(); }
