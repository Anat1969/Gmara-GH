import test from 'node:test';
import assert from 'node:assert/strict';
import { check, merge, pathOf, sync } from '../lib/journal.mjs';
import { memory } from './server.mjs';
const k = 'a'.repeat(32);
test('מפתח לא תקין נדחה, והמפתח לא מופיע בנתיב', () => {
  for (const a of [null, '', 'Bearer x', 'Bearer ' + 'A'.repeat(32), 'Bearer ../' + k]) assert.throws(() => pathOf(a), { status: 401 });
  assert.match(pathOf('Bearer ' + k), /^journals\/[0-9a-f]{64}\.json$/);
});
test('רשומות לא תקינות נדחות', () => {
  for (const d of [null, [], { 'a/b': { at: 1 } }, { a: { text: 'x' } }, { a: 3 }]) assert.throws(() => check(d), { status: 400 });
  assert.throws(() => check({ a: { at: 1, text: 'x'.repeat(30000) } }), { status: 413 });
  assert.equal(check({ a: { at: 9e15 } }, 1000).a.at, 61000);
});
test('העדכון המאוחר מנצח', () => assert.deepEqual(merge({ a: { at: 5 }, b: { at: 1 } }, { a: { at: 4 }, b: { at: 2 } }).docs, { a: { at: 5 }, b: { at: 2 } }));
test('כתיבה בו זמנית משני מכשירים שומרת את שתי הרשומות', async () => {
  const s = memory(), p = pathOf('Bearer ' + k);
  await Promise.all([sync(s, p, { a: { at: 1 } }), sync(s, p, { b: { at: 1 } })]);
  await Promise.all([sync(s, p, { c: { at: 1 } }), sync(s, p, { d: { at: 1 } })]);
  assert.deepEqual(Object.keys((await s.read(p)).docs).sort(), ['a', 'b', 'c', 'd']);
});
