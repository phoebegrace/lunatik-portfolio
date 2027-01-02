// Touch, mouse and keyboard. A tap does the next sensible thing; dragging is the extra way. Every finger is followed on its own.
const DRAG = /^(raw:|eggs$|rice$|rice_pot$|pipino$|atchara$|drink:|tub:|sack$|kawali|egg_pan$|burner3$|plate|waste$)/;
export class Input {
  constructor(stage, api) {
    this.api = api; this.stage = stage; this.p = new Map();
    stage.addEventListener('pointerdown', e => this.down(e)); stage.addEventListener('pointermove', e => this.move(e)); stage.addEventListener('pointerup', e => this.up(e)); stage.addEventListener('pointercancel', e => this.up(e, true));
    stage.addEventListener('click', e => { if (e.detail === 0) { const k = this.key(e.target); if (k) api.tap(k); } }); // keyboard and screen readers
    document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
    addEventListener('keydown', e => { this.byKey = true; this.kd(e); }); addEventListener('pointerdown', () => this.byKey = false, true); addEventListener('keyup', e => this.ku(e));
  }
  key(t) { return t?.closest?.('[data-k]')?.dataset.k || null; }
  under(x, y) { const e = document.elementFromPoint(x, y); return this.key(e); }
  down(e) {
    this.api.wake(); const k = this.key(e.target); if (!(e.button > 0) && !e.target.closest?.('#refv')) this.api.away(k); if (!k || e.button > 0) return; e.preventDefault(); try { this.stage.setPointerCapture(e.pointerId); } catch { }
    const q = { k, x: e.clientX, y: e.clientY, drag: null }; this.p.set(e.pointerId, q); this.api.press(k);
    if (this.api.pours(k)) { q.pour = this.api.pourStart(k); q.poured = true; return; }
    if (/^(kawali|egg_pan|burner3)/.test(k)) q.timer = setTimeout(() => { if (!q.drag) { q.done = true; this.api.low(k); } }, 480);
    if (/^plate/.test(k)) q.timer = setTimeout(() => { if (!q.drag) { q.done = true; this.api.clear(k); } }, 900);
  }
  move(e) {
    const q = this.p.get(e.pointerId); if (!q || q.pour || q.poured || q.done) return; const d = Math.hypot(e.clientX - q.x, e.clientY - q.y);
    if (!q.drag && d > 11 && DRAG.test(q.k)) { clearTimeout(q.timer); q.drag = this.api.dragStart(q.k, e.clientX, e.clientY); if (!q.drag) q.drag = { none: true }; }
    if (q.drag && !q.drag.none) { const b = e.pointerType === 'touch' ? 26 : 0; q.drag.style.transform = `translate(${e.clientX - q.drag._b}px,${e.clientY - q.drag._b - b}px)`; }
  }
  up(e, cancel) {
    const q = this.p.get(e.pointerId); if (!q) return; this.p.delete(e.pointerId); clearTimeout(q.timer); this.api.release(q.k); if (q.poured) { if (q.pour) this.api.pourEnd(); return; }
    if (q.drag && !q.drag.none) { q.drag.remove(); if (!cancel) this.api.drop(q.k, this.under(e.clientX, e.clientY) || this.under(e.clientX, e.clientY - 26), e.clientX, e.clientY); return; }
    if (!cancel && !q.done) { if (q.drag?.none && this.under(e.clientX, e.clientY) !== q.k) return; this.api.tap(q.k); }
  }
  release() { for (const q of this.p.values()) { clearTimeout(q.timer); q.drag?.remove?.(); } this.p.clear(); this.held = null; }
  kd(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; this.api.wake(); if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) this.api.esc(); return; } if (!this.api.playing()) return;
    if (c === 'KeyM' && !e.repeat) return this.api.tap('sound'); const inBtn = document.activeElement?.closest?.('#stage button');
    if ((c === 'Space' || c === 'Enter') && inBtn && inBtn.matches(':focus-visible')) { const k = this.key(inBtn); if (k && this.api.pours(k) && !e.repeat) { e.preventDefault(); this.held = c; this.api.pourStart(k); } else if (k && e.repeat) e.preventDefault(); return; }
    const k = this.api.bind(c, e.shiftKey); if (!k) return; e.preventDefault(); if (e.repeat) return;
    if (k.startsWith('low:')) return this.api.low(k.slice(4)); if (this.api.pours(k)) { this.held = c; return this.api.pourStart(k); } this.api.tap(k);
  }
  ku(e) { if (this.held === e.code) { this.held = null; e.preventDefault(); this.api.pourEnd(); } }
}
