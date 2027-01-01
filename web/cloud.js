/* שמירה בענן בלי התחברות. מספק לדף את הממשק שהוא כבר מכיר (claude.use), מעל /api/journal.
   המפתח הפרטי נוצר במכשיר, נשמר בו בלבד, ולעולם לא מופיע בכתובת. */
if (!self.claude) {
  const LK = 'daf-key', ABC = 'abcdefghijklmnopqrstuvwxyz234567', OK = /^[a-z2-7]{32}$/;
  const make = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => ABC[b & 31]).join('');
  let key = null;
  try { key = localStorage.getItem(LK); if (!OK.test(key)) localStorage.setItem(LK, key = make()); if (localStorage.getItem(LK) != key) key = null; } catch { key = null; }
  navigator.storage?.persist?.().catch(() => {});

  const api = async (k, docs, keepalive) => {
    const r = await fetch('api/journal', { method: docs ? 'POST' : 'GET', cache: 'no-store', keepalive,
      headers: { Authorization: 'Bearer ' + k, ...(docs && { 'Content-Type': 'application/json' }) }, body: docs && JSON.stringify({ docs }) });
    if (!r.ok) throw new Error('journal ' + r.status);
    return (await r.json()).docs;
  };

  /* כתיבות קרובות נאספות לבקשה אחת. מעבר ללשונית אחרת או סגירה שולחים מיד */
  let queue = {}, waiting = [], timer, last = 0;
  const subs = new Set();
  const emit = docs => { last = Date.now(); const s = { docs: Object.entries(docs).map(([id, d]) => ({ id, exists: true, data: () => d })), metadata: { fromCache: false } }; subs.forEach(f => f(s)); };
  const flush = async keepalive => {
    clearTimeout(timer); timer = 0;
    if (!waiting.length) return;
    const docs = queue, w = waiting; queue = {}; waiting = [];
    try { const all = await api(key, docs, keepalive); w.forEach(p => p[0]()); emit(all); } catch (e) { w.forEach(p => p[1](e)); }
  };
  const put = (path, d) => new Promise((ok, no) => {
    queue[path.split('/').pop()] = { ...d, at: d.at ?? Date.now() }; waiting.push([ok, no]);
    timer ||= setTimeout(flush, 2500);
  });
  const db = {
    doc: path => ({ set: d => put(path, d) }),
    collection: () => ({ onSnapshot(next, error) {
      subs.add(next);
      api(key).then(emit, e => { subs.delete(next); error?.(e); });
      return () => subs.delete(next);
    } }),
  };
  addEventListener('visibilitychange', () => {
    if (document.visibilityState == 'hidden') flush(true);
    else if (subs.size && Date.now() - last > 30000) api(key).then(emit, () => {});
  });
  self.claude = { use: async n => !key ? null : n == 'db' ? db : n == 'user' ? { id: async () => 'me' } : null };

  /* מכשיר נוסף: בתחתית היומן */
  addEventListener('DOMContentLoaded', () => {
    const jour = document.getElementById('jour'); if (!jour || !key) return;
    const s = document.createElement('section'); s.id = 'dev';
    s.innerHTML = `<h3>אותו יומן במכשיר נוסף</h3>
<p>היומן נשמר בענן, ונפתח רק עם <b>המפתח הפרטי</b> שבמכשיר הזה. אין שם ואין סיסמה. מי שמחזיק במפתח יכול לקרוא את היומן, ובלי המפתח אי אפשר לשחזר אותו.</p>
<div><button type="button" id="kcopy">העתקת המפתח</button>
<form id="kform"><input id="kin" type="password" autocomplete="off" aria-label="מפתח ממכשיר אחר" placeholder="מפתח ממכשיר אחר"><button>חיבור</button></form></div><p class="by" role="status" id="kst"></p>`;
    jour.append(s);
    const $ = i => document.getElementById(i), say = t => { $('kst').textContent = t; };
    $('kcopy').onclick = async () => { try { await navigator.clipboard.writeText(key); say('המפתח הועתק. במכשיר השני: היומן, הדבקה, חיבור.'); } catch { prompt('המפתח להעתקה:', key); } };
    $('kform').onsubmit = async e => {
      e.preventDefault(); const k = $('kin').value.trim().toLowerCase();
      if (!OK.test(k)) return say('זה לא מפתח מלא. במכשיר הראשון לוחצים על "העתקת המפתח" ומדביקים כאן.');
      if (k == key) return say('המכשיר הזה כבר מחובר ליומן הזה.');
      say('מאחד את שני היומנים.');
      try { await flush(); const mine = await api(key); if (Object.keys(mine).length) await api(k, mine); else await api(k);
        localStorage.setItem(LK, k); location.reload();
      } catch { say('אין כרגע קשר לענן. דבר לא השתנה, אפשר לנסות שוב.'); }
    };
  });
}
