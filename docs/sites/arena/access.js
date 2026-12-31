// Everything that lets somebody in: making an account with two one-time codes, signing in, one open window for each
// account, and the link that takes a place in line to another device. There is no server and nothing is ever sent.
//   openAccount({ host, account, mode: 'create' | 'signin' | 'verify', reason: '' | 'line' | 'link' | 'seat', reduced, check, go, picture, onDone(account), onLook, onBack }) -> { destroy(), state() }
//     check(account) -> Promise<true or a sentence>: asked after the details, before any code (a queue link uses it). go: words on the last button.
//   isVerified(account), CHECK, tidyMobile(text), tidyEmail(text)
//   session({ account, state(), onTaken(state), onLost(why) }) -> { active, ready, takeOver(), save(), lock(ms), release(), destroy() }
//   makeLink({ account, event, queue: {s, t, in}, cart: ['203/J-10'], holdUntil }) -> Promise<url>, readLink(hash, account) -> Promise<{ ok, reason, event, queue, cart, holdUntil, until }>
//   openLinkPanel({ host, url, reduced, onClose }), openNotice({ host, kind, name, session, onUse, onOther })
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const here = f => new URL(f, import.meta.url).href, wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get(b, k) { try { return JSON.parse(window[b].getItem(k)) } catch { return null } }, set(b, k, v) { try { window[b].setItem(k, JSON.stringify(v)); return true } catch { return false } }, cut(b, k) { try { window[b].removeItem(k) } catch { /* nothing was kept */ } } };
const hovers = () => matchMedia('(hover:hover)').matches;
const I = {
  back: '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l-6 6 6 6"/></svg>',
  shut: '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>',
  tick: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.3 3.3L13 5"/></svg>',
  text: '<svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden="true"><path d="M5.5 3h11A3.5 3.5 0 0 1 20 6.5v5a3.5 3.5 0 0 1-3.5 3.5H11l-4.3 3.7c-.5.4-1.2.1-1.2-.6V15A3.5 3.5 0 0 1 2 11.5v-5A3.5 3.5 0 0 1 5.5 3z"/></svg>',
  mail: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="2" y="4" width="18" height="14" rx="3.5" fill="currentColor"/><path d="M5 8l6 4.5L17 8" fill="none" stroke="var(--a-cut)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  // two windows, the front one lit; and a phone beside a window
  two: '<svg viewBox="0 0 132 84" aria-hidden="true"><rect width="92" height="62" rx="12" fill="#262a33"/><rect x="10" y="10" width="30" height="6" rx="3" fill="#4a505d"/><rect x="40" y="22" width="92" height="62" rx="12" fill="#8ccbff"/><rect x="50" y="32" width="30" height="6" rx="3" fill="#04121f"/><rect x="50" y="62" width="44" height="12" rx="6" fill="#04121f" fill-opacity=".25"/></svg>',
  link: '<svg viewBox="0 0 132 84" aria-hidden="true"><rect width="104" height="68" rx="13" fill="#262a33"/><rect x="11" y="11" width="34" height="6" rx="3" fill="#4a505d"/><rect x="86" y="8" width="46" height="76" rx="12" fill="#8ccbff"/><rect x="101" y="15" width="16" height="4" rx="2" fill="#04121f"/><rect x="95" y="62" width="28" height="12" rx="6" fill="#04121f" fill-opacity=".25"/></svg>',
};

// ---- what an account is made of -----------------------------------------------------------------------------------
export const tidyEmail = v => String(v ?? '').trim();
export function tidyMobile(v) { const d = String(v ?? '').normalize('NFKC').replace(/[\s().\u2010-\u2015-]/g, ''); if (!/^(?:(?:\+|00)?63)?0?9\d{9}$/.test(d)) return ''; const n = d.slice(-10); return `+63 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` }
export const CHECK = {
  name: v => String(v ?? '').trim().length < 2 || !/\p{L}/u.test(v) ? 'Write the name to put on your tickets.' : '',
  email: v => !tidyEmail(v) ? 'Write your email.' : /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(tidyEmail(v)) ? '' : 'This email looks incomplete.',
  mobile: v => !String(v ?? '').trim() ? 'Write your mobile number.' : tidyMobile(v) ? '' : 'Use a Philippine mobile number, like 0917 123 4567.',
};
const same = { email: v => tidyEmail(v).toLowerCase(), mobile: tidyMobile, name: v => String(v ?? '').trim().replace(/\s+/g, ' ') };
const whole = a => !!a && ['name', 'email', 'mobile'].every(k => !CHECK[k](a[k]));
const proved = (a, k) => !!a?.verified && !CHECK[k](a[k]) && a.verified[k] === same[k](a[k]);      // the verified value itself is kept, so a changed number asks again
export const isVerified = a => proved(a, 'mobile') && proved(a, 'email');
const who = a => `${same.email(a?.email)}|${same.mobile(a?.mobile)}`;

// ---- one-time codes: made here, shown here, forgotten here ------------------------------------------------------------
const LASTS = 5 * 60e3, AGAIN = 30e3, TRIES = 5, DRAFT = 'pa-draft';
const six = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294e6); return String(a[0] % 1e6).padStart(6, '0') };
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
// a code pasted alone, with a space, or with the whole message around it
const digits = t => { t = String(t).normalize('NFKC'); return (t.match(/(?<!\d)\d{3}[\s-]?\d{3}(?!\d)/)?.[0] ?? t).replace(/\D/g, '').slice(0, 6) };

export function openAccount({ host, account = null, mode = 'create', reason = '', reduced = false, check = null, go = '', picture = '', onDone = () => {}, onLook = null, onBack = null }) {
  const draft = mode === 'create' ? store.get('sessionStorage', DRAFT) : null, seed = draft && typeof draft === 'object' ? draft : account || {};
  let me = { name: String(seed.name ?? ''), email: String(seed.email ?? ''), mobile: String(seed.mobile ?? ''), verified: { ...(seed.verified || {}) } }, step = '', codes = {}, need = [], gone = false, busy = false, timer = 0, told = '', known = whole(account) ? account : null, first = '';
  const just = {};     // what was verified on this screen: going back while signing in does not ask for it again
  const root = document.createElement('div'); root.className = 'a-root'; if (reduced) root.dataset.calm = '';
  root.innerHTML = `<div class="a-col"><div class="a-in"></div></div><div class="a-pic"><img src="${esc(picture || here('views/afterlight/205.webp'))}" alt=""><div class="a-msgs"></div></div><p class="a-live" role="status" aria-live="polite"></p>`;
  host.append(root); const $ = s => root.querySelector(s), box = $('.a-in'), tell = m => { $('.a-live').textContent = ''; setTimeout(() => { if (!gone) $('.a-live').textContent = m }, 60) };
  const keep = () => { if (mode === 'create') store.set('sessionStorage', DRAFT, me) };

  // ---- the words of each screen
  const WHY = { line: 'join the line', link: 'keep your place', seat: 'choose seats' }, forIt = WHY[reason] ? ` to ${WHY[reason]}` : '';
  const steps = now => `<ol class="a-steps">${[['details', 'Details'], ['mobile', 'Mobile'], ['email', 'Email']].map(([k, l]) => { const done = now === 'done' || k !== now && (k === 'details' || proved(me, k)); return `<li${done ? ' data-done' : ''}${k === now ? ' aria-current="step"' : ''}><i></i><span>${done ? I.tick : ''}${l}${done ? '<span class="a-vh">, done</span>' : ''}</span></li>` }).join('')}</ol>`;
  const field = ([k, l, type, ac, more]) => `<div class="a-f"><label for="a-${k}">${l}${k !== 'name' ? `<span class="a-ok"${proved(me, k) && mode !== 'signin' ? '' : ' hidden'}>${I.tick}Verified</span>` : ''}</label><input id="a-${k}" name="${k}" type="${type}" autocomplete="${ac}" ${more} required value="${esc(me[k])}" aria-describedby="a-e-${k}"><p class="a-er" id="a-e-${k}"></p></div>`;
  const FIELDS = [['name', 'Full name', 'text', 'name', 'autocapitalize="words" maxlength="80"'], ['email', 'Email', 'email', 'email', 'autocapitalize="none" spellcheck="false" maxlength="120"'], ['mobile', 'Mobile number', 'tel', 'tel', 'placeholder="0917 123 4567" maxlength="24"']];
  const backb = on => on ? `<button type="button" class="a-ic a-back" data-a="back" aria-label="Back">${I.back}</button>` : '';
  function details() {
    const inn = mode === 'signin', h = inn ? `Sign in${forIt}` : mode === 'verify' ? 'Check your details' : `Create ${reason ? 'an' : 'your'} account${forIt}`;
    const p = inn ? reason === 'link' ? 'Use the same email and mobile number as on your other device.' : 'Use the email and mobile number of your account.' : mode === 'verify' ? 'Your email and your mobile number are both needed.' : 'Your name goes on your tickets. Your email and mobile get a one-time code each.';
    paint('details', `${backb(onBack)}${inn ? '' : steps('details')}<h1 tabindex="-1">${h}</h1><p class="a-lead">${p}</p><form class="a-form" novalidate>${FIELDS.map(field).join('')}<p class="a-er a-all" role="alert"></p><button class="a-btn a-w">Continue</button><p class="a-fine">Sample site. Your details stay on this device.</p></form>
      <div class="a-more">${mode === 'create' ? '<button type="button" class="a-link" data-a="signin">I already have an account</button>' : inn ? '<button type="button" class="a-link" data-a="create">Create an account</button>' : ''}${onLook ? '<button type="button" class="a-link" data-a="look">Look around first</button>' : ''}</div>`);
  }
  function hello() {
    const [a, b] = [known.name.trim().split(/\s+/)[0], tidyMobile(known.mobile).slice(-4)];
    paint('hello', `${backb(onBack)}<h1 tabindex="-1">Welcome back, <span class="a-nm">${esc(a)}</span></h1><p class="a-lead">${reason ? `Sign in${forIt}. ` : ''}You get a one-time code for the mobile number ending in ${b}.</p><button type="button" class="a-btn a-w" data-a="again">Continue</button><p class="a-fine">Demo. No real email or text is sent.</p>
      <div class="a-more"><button type="button" class="a-link" data-a="other">Use another account</button>${onLook ? '<button type="button" class="a-link" data-a="look">Look around first</button>' : ''}</div>`);
  }
  function code(k) {
    const c = codes[k]?.to === same[k](me[k]) && codes[k].until > Date.now() && codes[k].tries < TRIES ? codes[k] : fresh(k), to = k === 'mobile' ? tidyMobile(me.mobile) : tidyEmail(me.email); first ||= k;
    paint(k, `${backb(true)}${mode === 'signin' ? '' : steps(k)}<h1 tabindex="-1">${k === 'mobile' ? 'Verify your mobile' : 'Verify your email'}</h1><p class="a-lead">Fill in the one-time code${first === k ? ' (OTP)' : ''} from the demo message for <b class="a-to">${esc(to)}</b>.</p>
      <form class="a-form a-code" novalidate><label class="a-vh" for="a-code">One-time code, 6 digits</label><div class="a-six"><input id="a-code" inputmode="numeric" autocomplete="off" autocapitalize="none" spellcheck="false" data-1p-ignore data-lpignore="true" aria-describedby="a-e-code a-demo"><div aria-hidden="true">${'<i></i>'.repeat(6)}</div></div>
      <p class="a-er" id="a-e-code" role="alert"></p><p class="a-left"><span class="a-ends"></span><button type="button" class="a-link" data-a="new"></button></p><p class="a-fine" id="a-demo">Demo. No real email or text is sent.</p></form>
      <div class="a-more"><button type="button" class="a-link" data-a="change">${k === 'mobile' ? 'Change number' : 'Change email'}</button></div>`);
    message(k, c, reduced ? 0 : 650); cells(); beat();
  }
  function finished() {
    paint('done', `${steps('done')}<h1 tabindex="-1">You’re all set, <span class="a-nm">${esc(same.name(me.name).split(' ')[0])}</span></h1><p class="a-lead">Your account is ready on this device.</p><ul class="a-proof">${['mobile', 'email'].map(k => `<li><span class="a-to">${esc(k === 'mobile' ? tidyMobile(me.mobile) : tidyEmail(me.email))}</span><span>${I.tick}Verified</span></li>`).join('')}</ul><button type="button" class="a-btn a-w" data-a="done">${esc(go || { line: 'Join the line', link: 'Go to your place', seat: 'Choose seats' }[reason] || 'Continue')}</button>`);
  }
  function paint(s, html) {
    const back = ['details', 'hello'].includes(s) && step; step = s; root.dataset.step = s; delete root.dataset.dead; clearInterval(timer); timer = ['mobile', 'email'].includes(s) ? setInterval(beat, 250) : 0; $('.a-msgs').replaceChildren(); told = '';
    box.innerHTML = html; root.scrollTop = 0; if (!reduced) box.animate([{ opacity: 0, transform: `translateX(${back ? -18 : 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
    (timer && hovers() ? $('#a-code') : $('h1')).focus({ preventScroll: true });
  }

  // ---- the two demo messages: a text and an email, both drawn on this page
  function fresh(k) { let v; do v = six(); while (Object.values(codes).some(c => c.v === v)); return codes[k] = { v, to: same[k](me[k]), at: Date.now(), until: Date.now() + LASTS, tries: 0 } }
  function message(k, c, late) {
    const v = `${c.v.slice(0, 3)} ${c.v.slice(3)}`, e = document.createElement('div'), old = [...$('.a-msgs').children]; e.className = 'a-msg'; e.dataset.kind = k;
    e.innerHTML = `<p class="a-by"><i>${k === 'mobile' ? I.text : I.mail}</i><span><b>Demo message</b><span>${k === 'mobile' ? 'Text' : 'Email'} from Phoebe’s Arena</span></span></p>${k === 'mobile' ? `<p class="a-bub"><span><b class="a-v">${v}</b> is your one-time code.</span><span>It lasts 5 minutes.</span></p>` : `<div class="a-let"><p class="a-sub">Your one-time code</p><p class="a-v">${v}</p><p>It lasts 5 minutes.</p></div>`}<button type="button" class="a-btn a-s" data-a="fill">Fill in code</button>`;
    setTimeout(() => {
      if (gone || step !== k || codes[k] !== c) return; old.forEach(o => o.remove()); $('.a-msgs').append(e); if (!reduced) e.animate([{ opacity: 0, transform: 'translateY(-40px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,1,.3,1)' }); tell(`Demo message. ${[...c.v].join(' ')} is your one-time code.`);
    }, late);
  }
  function cells() { const i = $('#a-code'); if (!i) return; const n = i.value.length, on = document.activeElement === i && !i.disabled; root.querySelectorAll('.a-six i').forEach((e, j) => { e.textContent = i.value[j] || ''; e.toggleAttribute('data-now', on && j === Math.min(n, 5)) }) }
  const fault = m => { const e = $('#a-e-code'); if (e && told !== m) { told = m; e.textContent = m; m ? $('#a-code').setAttribute('aria-invalid', 'true') : $('#a-code').removeAttribute('aria-invalid') } };
  const dead = c => c.tries >= TRIES ? 'Too many tries. Get a new code.' : c.until <= Date.now() ? 'This code has ended. Get a new one.' : '';
  function beat() {
    const c = codes[step]; if (!c || busy) return; const i = $('#a-code'), d = dead(c), b = $('[data-a=new]'), left = c.at + AGAIN - Date.now(); if (d) { fault(d); if (!i.disabled) { const had = document.activeElement === i || root.contains(document.activeElement); i.value = ''; i.disabled = true; cells(); root.dataset.dead = ''; $('[data-a=fill]')?.setAttribute('aria-disabled', 'true'); if (had) { b.setAttribute('aria-disabled', 'false'); b.focus({ preventScroll: true }) } } }
    const w = d ? '' : `Code ends in ${clock(c.until - Date.now())}`; if ($('.a-ends').textContent !== w) $('.a-ends').textContent = w;
    const off = !d && left > 0, t = off ? `New code in ${clock(left)}` : 'Get a new code'; if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-disabled', off);
  }
  async function tryCode() {
    const k = step, c = codes[k], i = $('#a-code'); if (busy || !c || i.disabled) return; if (dead(c)) return beat(); if (i.value.length < 6) return fault('The code has 6 digits.');
    if (i.value !== c.v) { c.tries++; i.value = ''; cells(); const n = TRIES - c.tries; if (!reduced) $('.a-six').animate([0, -7, 6, -4, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), 300); if (n) fault(`That is not the code. ${n} ${n === 1 ? 'try' : 'tries'} left.`); return beat() }
    busy = true; delete codes[k]; me.verified[k] = just[k] = same[k](me[k]); keep(); fault(''); $('.a-six').dataset.good = ''; i.readOnly = true; await wait(reduced ? 120 : 420); busy = false; if (gone) return;
    tell(k === 'mobile' ? 'Mobile verified.' : 'Email verified.'); next();
  }
  const next = () => { const k = need.find(k => !proved(me, k)); if (k) return code(k); if (mode === 'signin') return end(); finished() };
  function end() { const a = { ...(account && who(account) === who(me) ? account : {}), name: same.name(me.name), email: tidyEmail(me.email), mobile: tidyMobile(me.mobile), verified: { ...me.verified } }; store.cut('sessionStorage', DRAFT); destroy(); onDone(a) }

  // ---- hands
  const look = e => { const m = CHECK[e.name](e.value), p = $('#a-e-' + e.name); p.textContent = m; m ? e.setAttribute('aria-invalid', 'true') : e.removeAttribute('aria-invalid'); return !m };
  async function send(form) {
    const F = [...form.querySelectorAll('input')], wrong = F.filter(f => !look(f)); if (wrong.length) return wrong[0].focus(); if (busy) return;
    for (const f of F) me[f.name] = f.name === 'mobile' ? tidyMobile(f.value) : f.name === 'email' ? tidyEmail(f.value) : same.name(f.value);
    const all = $('.a-all'), b = form.querySelector('button'); all.textContent = ''; keep(); let linked = false;
    if (check) { busy = true; F.forEach(f => f.readOnly = true); b.textContent = 'Checking'; b.setAttribute('aria-disabled', 'true'); let r; try { r = await check({ ...me }) } catch { r = 'This link could not be checked. Try again.' } busy = false; if (gone) return; F.forEach(f => f.readOnly = false); b.textContent = 'Continue'; b.removeAttribute('aria-disabled'); if (r !== true) return void (all.textContent = r || 'These details do not match.'); linked = true }
    if (mode === 'signin') { const mine = known && who(known) === who(me); me.verified = linked ? { email: same.email(me.email) } : mine && proved(known, 'email') ? { email: known.verified.email } : {}; Object.assign(me.verified, just) }   // signing in asks for the mobile's code each time
    need = ['mobile', 'email']; next();
  }
  root.addEventListener('submit', e => { e.preventDefault(); e.target.classList.contains('a-code') ? tryCode() : send(e.target) });
  root.addEventListener('input', e => { const i = e.target; if (i.id === 'a-code') { i.value = digits(i.value); if (i.value) fault(''); cells(); if (i.value.length === 6) tryCode(); return } if (i.hasAttribute('aria-invalid')) look(i); me[i.name] = i.value; $('.a-all').textContent = ''; i.closest('.a-f').querySelector('.a-ok')?.toggleAttribute('hidden', mode === 'signin' || !proved(me, i.name)); keep() });
  root.addEventListener('paste', e => { const i = e.target, v = i.id === 'a-code' && !i.readOnly && digits(e.clipboardData?.getData('text') ?? ''); if (!v) return; e.preventDefault(); i.value = v; fault(''); cells(); if (v.length === 6) tryCode() });
  root.addEventListener('focusin', cells); root.addEventListener('focusout', e => { cells(); if (e.target.closest('.a-f') && e.target.value) look(e.target) });
  const caret = e => { if (e.target.id === 'a-code') { const n = e.target.value.length; e.target.setSelectionRange(n, n) } }; root.addEventListener('click', caret); root.addEventListener('keyup', caret);
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || busy || b.getAttribute('aria-disabled') === 'true') return;
    ({ look: () => { destroy(); onLook() }, done: end, signin: () => { mode = 'signin'; known && !check ? hello() : details() }, create: () => { mode = 'create'; details() }, other: () => { me = { name: '', email: '', mobile: '', verified: {} }; details() },
      again() { me = { ...known, verified: proved(known, 'email') ? { email: known.verified.email } : {} }; need = ['mobile', 'email']; next() },
      back: () => step === 'details' || step === 'hello' ? (destroy(), onBack()) : mode === 'signin' && known && !check && who(known) === who(me) ? hello() : details(),
      change() { const k = step; details(); $('#a-' + k).focus(); $('#a-' + k).select() },
      new() { const k = step, c = fresh(k), i = $('#a-code'); delete root.dataset.dead; i.disabled = false; i.value = ''; fault(''); cells(); message(k, c, reduced ? 0 : 250); beat(); if (hovers()) i.focus({ preventScroll: true }); else $('h1').focus({ preventScroll: true }) },
      fill() { const i = $('#a-code'), c = codes[step]; if (!c || i.disabled) return; i.value = c.v; fault(''); cells(); tryCode() } })[b.dataset.a]?.();
  });
  function destroy() { if (gone) return; gone = true; clearInterval(timer); codes = {}; root.remove() }
  if (mode === 'signin' && known && !check) hello(); else if (mode === 'verify' && whole(me) || draft && whole(me) && isVerified(me)) { need = ['mobile', 'email']; next() } else details();
  return { destroy, state: () => ({ step, mode, verified: ['mobile', 'email'].filter(k => proved(me, k)) }) };
}

// ---- one open window for each account --------------------------------------------------------------------------------
// Honest limit: without a server this covers one browser on one device. Nothing on the page claims more.
// The browser's own lock says who is open, so a closed or crashed window frees it by itself. Where locks are missing a
// written heartbeat does the same. If the browser allows neither, nobody is ever locked out.
//   state()          what has to exist once: line, cart, hold. Read each second, and when a window hands over.
//   onTaken(state)   this window is the open one now. Put the state in place before returning; null: nothing to carry.
//   onLost(why)      this window is not: 'elsewhere' (found another one open) or 'moved' (another window took over).
//   takeOver()       -> { ok } or { ok: false, until }: a payment is running there, at most 60 seconds.
//   release()        signing out: ends it and forgets the state. destroy() only lets go.
const STALE = 3000, OLD = 35 * 60e3, PAY = 60e3;
const mark = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36) };
function openBus(name, hear) {
  try { const c = new BroadcastChannel(name); c.onmessage = e => hear(e.data); return { say: m => { try { c.postMessage(m) } catch { /* closed */ } }, close: () => c.close() } } catch { /* the older way */ }
  const k = name + '-bus', f = e => { if (e.key === k && e.newValue) try { hear(JSON.parse(e.newValue).m) } catch { /* not ours */ } }; addEventListener('storage', f);
  return { say: m => store.set('localStorage', k, { m, r: Math.random() }), close: () => removeEventListener('storage', f) };
}
export function session({ account, state = () => null, onTaken = () => {}, onLost = () => {} }) {
  const name = 'pa-open-' + mark(same.email(account?.email)), me = Math.random().toString(36).slice(2) + Date.now().toString(36), rec = () => { const r = store.get('localStorage', name); return r && typeof r === 'object' ? r : null };
  let is = 'wait', let_go = null, bus = null, asks = {}, until = 0, from = 0, last = '', turn = 0, end = false, was = '', ready;
  const locks = () => { try { return !!navigator.locks?.request } catch { return false } };
  let useLocks = locks();
  function put(force) { if (is !== 'on') return; const r = rec(); if (r && r.o !== me && r.b && !force) return lose('moved'); const s = state() ?? null, t = JSON.stringify([s, until]); if (force || !useLocks || t !== last || Date.now() - (r?.b || 0) > 20e3) { last = t; store.set('localStorage', name, { o: me, b: Date.now(), l: until, s }) } }
  const free = () => { turn++; let_go?.(); let_go = null };
  function lose(why) { if (is === 'off' || end) return; is = 'off'; until = from = 0; free(); onLost(why) }
  function take(s, took) { is = 'on'; until = from = 0; onTaken(s ?? null); if (is !== 'on') return; put(true); bus?.say({ k: 'on', o: me, took }) }
  const ask = (k, ms) => new Promise(r => { const id = Math.random(); const t = setTimeout(() => { delete asks[id]; r(null) }, ms); asks[id] = m => { clearTimeout(t); delete asks[id]; r(m) }; bus?.say({ k, id, o: me }) });
  function hear(m) {
    if (!m || m.o === me || end) return; if (m.re) return asks[m.re]?.(m); if (is !== 'on') return;
    if (m.k === 'who') return bus.say({ re: m.id, o: me }); if (m.k === 'on') { if (m.took || m.o < me) lose(m.took ? 'moved' : 'elsewhere'); else bus.say({ k: 'on', o: me }); return }
    if (m.k === 'take') { if (until > Date.now()) return bus.say({ re: m.id, o: me, no: until }); put(); if (is !== 'on') return; const s = state() ?? null; free(); bus.say({ re: m.id, o: me, s, has: true }); lose('moved') }
  }
  // true: this window has it, false: another one does
  async function hold(steal) {
    if (useLocks) {
      const my = ++turn, r = await new Promise(done => { let got = false; try { navigator.locks.request(name, steal ? { steal: true } : { ifAvailable: true }, l => { if (!l || my !== turn || end) return done(false); got = true; done(true); return new Promise(f => let_go = f) }).then(null, () => { if (!got) done(null); else if (my === turn && is === 'on') lose('moved') }) } catch { done(null) } });
      if (r !== null) return r; useLocks = false;
    }
    const r = rec(); if (!steal) { if (await ask('who', 450)) return false; if (r && r.o !== me && Date.now() - r.b < STALE) return false }
    if (!store.set('localStorage', name, { ...(r || {}), o: me, b: Date.now() })) return true; await wait(160); return (rec()?.o ?? me) === me;
  }
  const carried = r => r && Date.now() - (r.b0 || r.b || 0) < OLD ? r.s ?? null : null;
  async function begin(again, quiet) {
    is = 'wait'; bus ??= openBus(name, hear); const before = rec(), t = Date.now(); let got = await hold(false);
    // a page being reloaded may still be letting go; a real window answers at once
    while (!got && !end && is === 'wait' && Date.now() - t < 1500) { if (await ask('who', 150)) break; got = await hold(false) }
    if (end || is !== 'wait') { if (got && end) free(); return is === 'on' }
    if (!got) { if (quiet) is = 'off'; else lose(again ? 'moved' : 'elsewhere'); return false }
    if (again && before?.o === me) { is = 'on'; put(true); return true } take(carried(before)); return is === 'on';
  }
  const beat = setInterval(() => put(), 1000), shown = () => { if (!document.hidden) put() }, seen = e => { if (e.key === name && is === 'on') { const r = rec(); if (r && r.o !== me && r.b) lose('moved') } };
  const bye = () => { was = is; if (is === 'on') { put(); if (is === 'on') { const r = rec(); if (r?.o === me) store.set('localStorage', name, { ...r, b: 0, b0: Date.now(), l: 0 }) } } is = 'away'; until = from = 0; free(); bus?.close(); bus = null };
  const back = e => { if (e.persisted && !end) ready = begin(was === 'on', was === 'off') };
  addEventListener('pagehide', bye); addEventListener('pageshow', back); addEventListener('storage', seen); document.addEventListener('visibilitychange', shown); document.addEventListener('resume', shown);
  ready = begin(false);
  return {
    get active() { return is === 'on' }, get ready() { return ready }, save: () => put(),
    async takeOver() {
      await ready; if (is === 'on') return { ok: true }; if (end) return { ok: false, until: 0 }; const a = await ask('take', 500); if (a?.no) return { ok: false, until: a.no };
      const r = rec(); if (!a && r?.l > Date.now() && !(await hold(false))) return { ok: false, until: r.l };
      is = 'wait'; if (!await hold(true)) { is = 'off'; return { ok: false, until: 0 } } take(a?.has ? a.s : carried(r), true); return { ok: is === 'on' };
    },
    lock(ms) { if (is !== 'on') return 0; if (!(ms > 0)) until = from = 0; else { from ||= Date.now(); until = Math.min(Date.now() + ms, from + PAY) } put(); return until },
    release() { if (end) return; const mine = is === 'on'; this.destroy(); if (mine && (rec()?.o ?? me) === me) store.cut('localStorage', name) },
    destroy() { if (end) return; if (is === 'on') bye(); end = true; is = 'end'; free(); bus?.close(); bus = null; clearInterval(beat); removeEventListener('pagehide', bye); removeEventListener('pageshow', back); removeEventListener('storage', seen); document.removeEventListener('visibilitychange', shown); document.removeEventListener('resume', shown) },
  };
}

// ---- a place in line, carried by a link --------------------------------------------------------------------------------
// The part after # never goes to a web server. It holds the event, the line's random number and clock, the seats in the
// cart and when their hold ends, random salt, and two marks made from email and mobile with a slow salted hash.
// Limit: with no server to ask, this check is a demo. It stops mistakes, not a determined person who edits the page.
const LIFE = 35 * 60e3, TURNS = 210000, V = 1, GO = 'go/', EV = /^[a-z0-9-]{1,24}$/, SEAT = /^[A-Za-z0-9/.-]{1,28}$/;
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const te = new TextEncoder(), sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
async function marks(a, salt, body) {
  const k = await crypto.subtle.importKey('raw', te.encode(who(a)), 'PBKDF2', false, ['deriveBits']), d = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: TURNS }, k, 512));
  const h = await crypto.subtle.importKey('raw', d.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [d.slice(0, 12), new Uint8Array(await crypto.subtle.sign('HMAC', h, body)).slice(0, 12)];
}
const equal = (a, b) => a.length === b.length && !a.reduce((s, v, i) => s | v ^ b[i], 0);
export async function makeLink({ account, event, queue, cart = [], holdUntil = 0 }) {
  if (!globalThis.crypto?.subtle) throw Error('unsupported'); if (!whole(account)) throw Error('account'); if (!EV.test(event) || !(queue?.s >= 0) || !(queue.t > 0)) throw Error('place');
  const now = Date.now(), seats = cart.map(q => typeof q === 'string' ? q : `${q.section}/${q.kind === 'stand' ? 'stand' : q.kind === 'suite' ? `suite-${q.guests || 1}` : `${q.row}-${q.n}`}`).filter(q => SEAT.test(q)).slice(0, 12), out = [V], n = (v, k) => { for (let i = k - 1; i >= 0; i--) out.push(Math.floor(v / 256 ** i) % 256) }, w = t => { const b = te.encode(t); out.push(b.length, ...b) };
  w(event); n(queue.s >>> 0, 4); n(Math.round(queue.t), 6); n(queue.in ? 1 : 0, 1); n(now, 6); n(Math.max(0, Math.round(seats.length ? +holdUntil || 0 : 0)), 6); n(seats.length, 1); seats.forEach(w);
  const salt = crypto.getRandomValues(new Uint8Array(16)), body = Uint8Array.from([...out, ...salt]), [a, m] = await marks(account, salt, body), all = Uint8Array.from([...body, ...a, ...m]);
  return `${location.origin}${location.pathname}#${GO}${b64(Uint8Array.from([...all, ...(await sha(all)).slice(0, 4)]))}`;
}
function unpack(b) {
  let i = 0; const n = k => { if (i + k > b.length) throw 0; let v = 0; while (k--) v = v * 256 + b[i++]; return v }, w = () => { const l = n(1); if (i + l > b.length) throw 0; return String.fromCharCode(...b.subarray(i, i += l)) };
  if (n(1) !== V) throw 0; const p = { event: w(), queue: { s: n(4), t: n(6), in: n(1) === 1 }, made: n(6), holdUntil: n(6), cart: [] }; for (let c = n(1); c--;) p.cart.push(w());
  if (!EV.test(p.event) || p.cart.length > 12 || p.cart.some(q => !SEAT.test(q))) throw 0; p.salt = b.slice(i, i += 16); p.body = b.slice(0, i); p.a = b.slice(i, i += 12); p.m = b.slice(i, i += 12); if (i + 4 !== b.length) throw 0; return p;
}
export const isLink = hash => String(hash).replace(/^[^#]*#/, '').startsWith(GO);
export async function readLink(hash, account) {
  const no = (reason, event = '') => ({ ok: false, reason, event }), t = String(hash ?? '').replace(/^[^#]*#/, '').trim(); if (!globalThis.crypto?.subtle) return no('unsupported'); let p;
  try { if (!t.startsWith(GO) || t.length > 1200) throw 0; const b = un64(t.slice(GO.length)); if (b64(b) !== t.slice(GO.length)) throw 0; p = unpack(b); if (!equal(b.slice(-4), (await sha(b.slice(0, -4))).slice(0, 4))) throw 0 } catch { return no('broken') }
  // this device's clock can be behind the other one: the link cannot come from the future, so the place moves back with it
  let now = Date.now(); const off = Math.min(0, now - p.made), at = v => v ? v + off : 0, until = Math.max(p.made + LIFE, p.holdUntil) + off; if (now > until) return no('ended', p.event); if (!whole(account)) return no('signin', p.event);
  const [a, m] = await marks(account, p.salt, p.body); if (!equal(a, p.a)) return no('account', p.event); if (!equal(m, p.m)) return no('broken');
  now = Date.now(); const over = p.cart.length > 0 && p.holdUntil > 0 && at(p.holdUntil) <= now; return { ok: true, reason: '', event: p.event, queue: { s: p.queue.s, t: at(p.queue.t), in: p.queue.in }, cart: over ? [] : p.cart, holdUntil: over ? 0 : at(p.holdUntil), cartEnded: over, until };
}

// ---- the panel with the link ----------------------------------------------------------------------------------------
export function openLinkPanel({ host, url, reduced = false, onClose = () => {} }) {
  const d = document.createElement('dialog'), from = document.activeElement; d.className = 'a-dlg'; if (reduced) d.dataset.calm = ''; d.setAttribute('aria-labelledby', 'a-lh'); const share = typeof navigator.share === 'function'; let gone = false, till = ''; try { till = new Date(unpack(un64(url.split('#' + GO)[1])).made + LIFE).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase().replace(/\s/, ' ') } catch { /* shown without a time */ }
  d.innerHTML = `<div class="a-sheet"><button type="button" class="a-ic a-x" data-a="close" aria-label="Close">${I.shut}</button><div class="a-qr"><canvas role="img" aria-label="QR code with your link"></canvas></div><div class="a-say"><h2 id="a-lh" tabindex="-1">Continue on another device</h2><p>Scan the code with your other device, or open the link there. Then sign in with the same email and mobile number.</p>
    <div class="a-url"><input readonly aria-label="Your link" value="${esc(url)}"><button type="button" class="a-btn a-s" data-a="copy">Copy</button>${share ? '<button type="button" class="a-btn a-s a-q" data-a="share">Share</button>' : ''}</div><p class="a-own"><b>Only works with your account. Don’t share it.</b>${till ? ` <span>Works until ${till}.</span>` : ''}</p><div class="a-stay"><p>You can continue on your other device.</p><button type="button" class="a-btn a-s a-q" data-a="close">Stay here</button></div></div><p class="a-live" role="status" aria-live="polite"></p></div>`;
  host.append(d); const $ = s => d.querySelector(s), tell = m => { $('.a-live').textContent = m };
  const close = () => { if (gone) return; gone = true; d.close?.(); d.remove(); if (from?.isConnected) from.focus({ preventScroll: true }); onClose() };
  import('./qr.js?v=1').then(q => { if (gone) return; const c = $('canvas'), n = q.qr(url).size + 8, k = Math.max(4, Math.ceil(c.clientWidth * Math.max(2, devicePixelRatio || 1) / n)); c.width = c.height = n * k; q.drawQr(c.getContext('2d'), url, 0, 0, n * k, { dark: '#07090d', light: '#f3f5f8' }); d.dataset.qr = '' }).catch(() => { if (!gone) $('.a-qr').hidden = true });
  async function copy(b) {
    const i = $('.a-url input'); let done = false; try { await navigator.clipboard.writeText(url); done = true } catch { i.focus(); i.select(); try { done = document.execCommand('copy') } catch { /* select it, the visitor copies */ } }
    if (gone) return; b.textContent = done ? 'Copied' : 'Copy'; tell(done ? 'Link copied.' : 'Press and hold the link to copy it.'); if (done) { b.focus({ preventScroll: true }); setTimeout(() => { if (!gone) b.textContent = 'Copy' }, 2200) }
  }
  let out = false; d.addEventListener('pointerdown', e => { out = e.target === d });     // marking the link with the mouse may end outside
  d.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (e.target === d && out || b?.dataset.a === 'close') return close(); if (b?.dataset.a === 'copy') copy(b); if (b?.dataset.a === 'share') navigator.share({ title: 'My place in line at Phoebe’s Arena', url }).catch(() => {}); if (e.target.matches('.a-url input')) e.target.select() });
  d.addEventListener('cancel', e => { e.preventDefault(); close() }); d.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } });
  if (d.showModal) d.showModal(); else d.setAttribute('open', ''); $('h2').focus({ preventScroll: true }); return { destroy: close };
}

// ---- full screens: open somewhere else, moved away, and links that do not lead on ------------------------------------------
const NOTES = {
  elsewhere: ['two', 'Your account is open somewhere else', () => 'It is open in another window of this browser, with your place in line and your seats.', 'Use it here', 'Look around without booking'],
  moved: ['two', 'You moved to another window', () => 'Your place in line and your seats went with you.', 'Use it here', 'Look around without booking'],
  account: ['link', 'This place in line belongs to another account', n => `Sign in with the account it was made with, or join the line${n} yourself.`, 'Switch account', 'Join the line yourself'],
  broken: ['link', 'This link doesn’t work', () => 'Part of it is missing or was changed. Open the waiting room on your other device and copy the link again.', 'See all events', ''],
  ended: ['link', 'This place in line has ended', n => `The link was not opened in time. You can join the line${n} again.`, 'Join the line', 'See all events'],
  unsupported: ['link', 'This browser can’t open the link', () => 'Try another browser, or join the line here.', 'Join the line', 'See all events'],
};
export function openNotice({ host, kind, name = '', session: s = null, onUse = () => {}, onOther = () => {} }) {
  const [pic, h, p, a, b] = NOTES[kind] || NOTES.broken, root = document.createElement('div'); let gone = false, t = 0, busy = false, until = 0; root.className = 'a-note'; root.dataset.kind = kind;
  root.innerHTML = `<div>${I[pic]}<h1 tabindex="-1">${h}</h1><p class="a-lead">${p(name ? ` for ${esc(name)}` : '')}</p><p class="a-hold" role="status"></p><div class="a-acts"><button type="button" class="a-btn" data-a="use">${a}</button>${b ? `<button type="button" class="a-btn a-q" data-a="other">${b}</button>` : ''}</div></div>`;
  host.append(root); const $ = q => root.querySelector(q), use = $('[data-a=use]'), destroy = () => { if (gone) return; gone = true; clearInterval(t); root.remove() };
  const count = () => { const n = Math.ceil((until - Date.now()) / 1000), on = n <= 0; use.setAttribute('aria-disabled', !on); const m = on ? 'You can use it here now.' : 'A payment is open in the other window. Wait until it ends, or for one minute at most.'; if ($('.a-hold').textContent !== m) $('.a-hold').textContent = m; use.textContent = on ? a : `${a} in ${n} s`; if (on) clearInterval(t) };
  use.addEventListener('click', async () => { if (busy || use.getAttribute('aria-disabled') === 'true') return; if (s) { busy = true; let r; try { r = await s.takeOver() } finally { busy = false } if (gone) return; if (!r.ok) { until = r.until || Date.now() + 1000; clearInterval(t); t = setInterval(count, 250); return count() } } destroy(); onUse() });
  $('[data-a=other]')?.addEventListener('click', () => { destroy(); onOther() }); $('h1').focus({ preventScroll: true }); return { destroy };
}
