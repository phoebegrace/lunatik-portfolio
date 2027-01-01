// The entrance: one short film from the street into the empty hall, over an arena that is opened for the first time. app.js decides
// when, and loads this file only then. The film may never keep anybody waiting: if its first picture is not there after `limit`, if it
// stops on the way or the browser will not play it, the arena is shown at once. It tells its host and keeps nothing itself.
const V = '?v=1', here = p => new URL(p, import.meta.url).href, WORDS = 'Entrance film: from the street through the lobby and the tunnel into the empty hall';
const OUT = 700, END = .66;   // ms to melt into the arena, and how many seconds before its end the film starts to do so

/** host: an element over the whole page. behind: what may not be reached meanwhile. limit: ms until the first picture, `spent` of them gone.
 *  loading() -> 0 to 1 while the arena still loads, else null. busy() -> something more important opened.
 *  past() -> the host has already faded by itself.
 *  onSeen(): it plays, or was skipped. onLeave(keyboard): it starts to melt away; true if the page should take the keyboard. onEnd(why): 'end', 'skip', or 'late', 'stall', 'refused', 'busy' */
export function openEntrance({ host, behind = [], limit = 1500, spent = 0, loading = () => null, busy = () => false, past = () => false, onSeen, onLeave, onEnd }) {
  const off = new AbortController(), on = (e, t, f, o) => e.addEventListener(t, f, { signal: off.signal, ...o }), file = 'entrance/' + (innerWidth < innerHeight ? 'tall' : 'wide');
  let gone = false, leaving = false, started = false, last = -1, still = 0, held = 0, at = performance.now(), t = 0;
  host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-label', WORDS);
  host.innerHTML = '<div class="e-film"><img alt=""><video muted playsinline preload="auto" disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"></video></div><p class="e-load" role="status" hidden><span>3D is loading</span><i><b></b></i></p><button class="e-skip" type="button">Skip</button>';
  const film = host.firstElementChild, [img, video] = film.children, sign = host.children[1], skip = host.lastElementChild; video.muted = true;
  const shut = behind.filter(e => e && !e.inert), free = () => shut.splice(0).forEach(e => e.inert = false); shut.forEach(e => e.inert = true); skip.focus({ preventScroll: true });

  // the first picture stands there until the film moves
  img.src = here(file + '.webp') + V; const show = () => film.classList.add('e-on'), play = () => video.play().catch(e => { if (!gone && e.name !== 'AbortError') leave('refused') });
  on(video, 'playing', () => { if (gone) return; if (!started) { if (past()) return leave('late'); started = true; still = 0; onSeen?.() } show() });
  on(video, 'error', () => leave(started ? 'stall' : 'late'));
  img.decode().then(show, () => { });
  video.src = here(file + '.mp4') + V; if (!document.hidden) play();

  // time counts only while somebody is looking; a busy moment of the device is not the network's fault
  const clock = setInterval(() => {
    const now = performance.now(), d = Math.min(400, now - at); at = now; if (leaving) return; if (busy()) return leave('busy'); if (document.hidden) return;
    if (!started) { if ((t += d) + spent >= limit) leave('late'); return }
    if (video.ended || video.duration - video.currentTime < END) { const p = loading(); if (p === null || held > 6000) return leave('end'); if (video.ended) { held += d; sign.hidden = false; sign.querySelector('b').style.transform = `scaleX(${Math.max(.04, p)})` } return }
    if (video.currentTime !== last) { last = video.currentTime; still = 0 } else if ((still += d) > 1500) leave('stall'); else if (video.paused) play();
  }, 100);

  function leave(why) {
    if (leaving || gone) return; leaving = true; const ms = why === 'end' ? OUT : why === 'busy' ? 0 : 320; if (why === 'skip') onSeen?.(); const mine = host.contains(document.activeElement);
    host.style.pointerEvents = 'none'; host.removeAttribute('aria-modal'); free(); onLeave?.(why !== 'busy' && (mine || document.activeElement === document.body)); skip.hidden = sign.hidden = true;
    host.style.transition = `opacity ${ms}ms cubic-bezier(.4,0,.5,1)`; host.style.opacity = 0; setTimeout(() => { if (gone) return; destroy(); onEnd?.(why) }, ms);
  }
  function destroy() { if (gone) return; gone = true; clearInterval(clock); off.abort(); free(); video.pause(); video.removeAttribute('src'); video.load(); host.remove() }   // letting go of the file stops a download that is still on its way

  on(skip, 'click', () => leave('skip'));
  on(document, 'keydown', e => {
    if (leaving || e.ctrlKey || e.metaKey || e.altKey) return; host.classList.add('e-keys');
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); leave('skip') }
    else if (e.key === 'Tab') { e.preventDefault(); skip.focus({ preventScroll: true }) }   // there is nothing else to go to
    // the key that opened the arena may still be down; and nothing scrolls under the film
    else if (e.repeat || (e.key === ' ' ? e.target !== skip : /^(Arrow|Page|Home|End)/.test(e.key))) { e.preventDefault(); e.stopImmediatePropagation() }
  }, { capture: true });
  on(host, 'pointerdown', e => { if (e.target !== skip) e.preventDefault() }); on(host, 'mousedown', e => { if (e.target !== skip) e.preventDefault() });
  for (const n of ['wheel', 'touchmove']) on(host, n, e => e.preventDefault(), { passive: false });
  on(document, 'visibilitychange', () => { if (leaving) return; if (document.hidden) video.pause(); else { last = -1; if (!video.ended) play() } });
  return { destroy, skip: () => leave('skip') };
}
