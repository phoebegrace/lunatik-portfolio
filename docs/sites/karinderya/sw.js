// Written by tools/build.mjs: the version is a hash of every file, so any change makes a new cache beside the old one.
const VERSION = '0edc9c739c94';
const SCOPE = new URL('./', self.location).pathname, NAME = `karinderya ${SCOPE} ${VERSION}`, mine = k => k.startsWith(`karinderya ${SCOPE} `);
const abs = u => new URL(u, self.location).href;
let filling = null;
async function list() { const c = await caches.open(NAME); let r = await c.match(abs('files.json')); if (!r) { r = await fetch(abs('files.json'), { cache: 'no-store' }); if (!r.ok) throw Error('list'); const j = await r.clone().json(); if (j.version !== VERSION) throw Error('old list'); await c.put(abs('files.json'), r.clone()); } return (await r.json()).files; }
async function get(f, c, old) {
  const url = abs(f.u), have = await c.match(url); if (have && (await have.blob()).size === f.s) return;
  for (const o of old) { const h = o.map[f.u]; if (h === f.h) { const r = await o.c.match(url); if (r) { await c.put(url, r); return; } } } // unchanged since the last version
  const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw Error(f.u); const b = await r.blob(); if (b.size !== f.s) throw Error('size ' + f.u);
  await c.put(url, new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
}
async function fill(all) {
  const fs = (await list()).filter(f => all || f.g === 'first'), c = await caches.open(NAME), old = []; for (const k of await caches.keys()) if (mine(k) && k !== NAME) { const o = await caches.open(k), r = await o.match(abs('files.json')); if (r) old.push({ c: o, map: Object.fromEntries((await r.json()).files.map(f => [f.u, f.h])) }); }
  let i = 0, bad = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < fs.length) { const f = fs[i++]; try { await get(f, c, old); } catch (e) { bad++; } } })); if (bad) throw Error(bad + ' files missing');
}
self.addEventListener('install', e => e.waitUntil(fill(false)));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (mine(k) && k !== NAME) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'version') e.ports[0].postMessage(VERSION); if (e.data === 'take') e.waitUntil(fill(true).then(() => self.skipWaiting(), () => { /* not complete: the old version stays */ })); if (e.data === 'fill') e.waitUntil(filling ||= fill(true).catch(() => { }).finally(() => filling = null)); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(SCOPE)) return;
  e.respondWith((async () => { const c = await caches.open(NAME), page = e.request.mode === 'navigate' && (u.pathname === SCOPE || u.pathname === SCOPE + 'index.html'), key = page ? abs('./index.html') : u.origin + u.pathname; const r = await c.match(key); return r || fetch(e.request); })());
});
