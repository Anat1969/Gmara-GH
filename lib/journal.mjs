// היומן: מסמך JSON אחד לכל מפתח פרטי. המפתח עצמו לא נשמר בענן, רק ה-sha256 שלו.
import { createHash } from 'node:crypto';

export const LIMITS = { body: 250_000, store: 1_500_000, docs: 3000, doc: 20_000 };
const KEY = /^[a-z2-7]{32}$/;
const ID = /^[\w-]{1,80}$/;

const fail = (status, error) => Object.assign(new Error(error), { status });

export function pathOf(auth) {
  const key = /^Bearer (.+)$/.exec(auth || '')?.[1];
  if (!key || !KEY.test(key)) throw fail(401, 'bad key');
  return `journals/${createHash('sha256').update(key).digest('hex')}.json`;
}

export function check(docs, now = Date.now()) {
  if (!docs || typeof docs !== 'object' || Array.isArray(docs)) throw fail(400, 'bad docs');
  const out = {};
  for (const [id, d] of Object.entries(docs)) {
    if (!ID.test(id) || id === '__proto__' || !d || typeof d !== 'object' || Array.isArray(d)) throw fail(400, 'bad doc');
    if (!Number.isFinite(d.at) || d.at < 0) throw fail(400, 'bad time');
    if (JSON.stringify(d).length > LIMITS.doc) throw fail(413, 'doc too large');
    // שעון מכשיר שרץ קדימה לא ינעל את הרשומה לעריכות הבאות
    out[id] = { ...d, at: Math.min(d.at, now + 60_000) };
  }
  return out;
}

// לכל רשומה העדכון המאוחר מנצח, כך ששני מכשירים לא דורסים זה את זה
export function merge(old, inc) {
  const docs = { ...old };
  let changed = false;
  for (const [id, d] of Object.entries(inc)) {
    if (docs[id] && docs[id].at >= d.at) continue;
    docs[id] = d; changed = true;
  }
  return { docs, changed };
}

// store: read(path) => {docs, etag} | null, write(path, docs, etag) => true, או false אם מישהו כתב בינתיים
export async function sync(store, path, inc) {
  for (let i = 0; i < 4; i++) {
    const cur = await store.read(path);
    const { docs, changed } = merge(cur?.docs || {}, inc);
    if (!changed) return docs;
    if (Object.keys(docs).length > LIMITS.docs || JSON.stringify(docs).length > LIMITS.store) throw fail(413, 'journal full');
    if (await store.write(path, docs, cur?.etag)) return docs;
  }
  throw fail(409, 'busy');
}
