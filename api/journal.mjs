import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { LIMITS, check, pathOf, sync } from '../lib/journal.mjs';

const store = {
  async read(path) {
    const r = await get(path, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return { docs: JSON.parse(await new Response(r.stream).text()).docs, etag: r.blob.etag.replace(/^W\//, '') };
  },
  async write(path, docs, etag) {
    try {
      await put(path, JSON.stringify({ v: 1, docs }), {
        access: 'private', contentType: 'application/json', cacheControlMaxAge: 60,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}),
      });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || /already exists/i.test(e.message)) return false;
      throw e;
    }
  },
};

const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const run = async (f) => {
  try { return json(200, { docs: await f() }); } catch (e) {
    if (e.status) return json(e.status, { error: e.message });
    console.error('journal', e.name, e.message); // בלי תוכן היומן ובלי המפתח
    return json(503, { error: 'storage' });
  }
};

export const GET = (req) => run(async () => (await store.read(pathOf(req.headers.get('authorization'))))?.docs || {});

export const POST = (req) => run(async () => {
  const path = pathOf(req.headers.get('authorization'));
  const body = await req.text();
  const bad = (status, m) => { throw Object.assign(new Error(m), { status }); };
  if (body.length > LIMITS.body) bad(413, 'too large');
  let docs;
  try { docs = JSON.parse(body).docs; } catch { bad(400, 'bad json'); }
  return sync(store, path, check(docs));
});
