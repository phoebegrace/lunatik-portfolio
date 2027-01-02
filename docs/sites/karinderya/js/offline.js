// "Ready to play offline" is said only after every listed file was found in the cache with the right size.
export const offline = { state: 'none', pct: 0, on: () => { } };
let reg = null;
const tell = (s, p = 0) => { offline.state = s; offline.pct = p; offline.on(); };
export async function startOffline() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return tell('no');
  try {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && offline.mayReload?.()) location.reload(); });
    reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const late = () => { if (offline.mayReload?.()) update(); }, look = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') late(); });
    look(reg.installing); reg.addEventListener('updatefound', () => look(reg.installing)); late();
    await navigator.serviceWorker.ready; check();
    addEventListener('online', () => check());
  } catch (e) { tell('no'); }
}
// a waiting new version takes over only on the start screen, never during a day
export function update() { if (reg?.waiting) reg.waiting.postMessage('take'); }
export async function check(round = 0) {
  try {
    const list = await ours(); if (!list) { tell('wait'); return setTimeout(() => check(round), 1500); }
    const c = await caches.open(list.cache); let ok = 0; const miss = [];
    for (const f of list.files) { const r = await c.match(new URL(f.u, document.baseURI).href); if (r && r.ok && (await r.blob()).size === f.s) ok++; else miss.push(f.u); }
    if (!miss.length) return tell('ready', 100);
    tell('load', Math.floor(ok / list.files.length * 100)); reg?.active?.postMessage('fill'); setTimeout(() => check(round + 1), Math.min(20000, 1200 + round * 800));
  } catch (e) { tell('no'); }
}
async function ours() { // the list that belongs to the worker in charge now
  const keys = await caches.keys(), scope = new URL('./', document.baseURI).pathname, v = await ask(); const k = v && keys.find(k => k === `karinderya ${scope} ${v}`); if (!k) return null; const r = await (await caches.open(k)).match(new URL('files.json', document.baseURI).href); return r ? { cache: k, files: (await r.json()).files } : null;
}
function ask() { return new Promise(res => { const w = reg?.active; if (!w) return res(null); const m = new MessageChannel(); m.port1.onmessage = e => res(e.data); w.postMessage('version', [m.port2]); setTimeout(() => res(null), 3000); }); }
