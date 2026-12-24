// Phoebe Dental Studio. Everything on the page is drawn from the lists below, so the words are easy to change.
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
const G = window.gsap, anim = !!G && !calm;         // motion is an extra: the page works the same without it

/* ---------- what the studio offers (sample prices). time is what we tell people, mins is the length of the visit you book ---------- */
const TOOTH = 'M7 3C4.5 3 3 4.8 3 7.5c0 2 .8 3.4 1.2 5.5.4 2.2.3 7 2.3 7 1.6 0 1.4-4.2 2.5-4.2S10 20 11.5 20c2 0 1.9-4.8 2.3-7 .4-2.1 1.2-3.5 1.2-5.5C15 4.8 13.5 3 11 3c-1.2 0-1.5.6-2 .6S8.2 3 7 3z';
const icon = extra => `<svg viewBox="-1 0 26 24" aria-hidden="true"><path d="${TOOTH}"/><path d="${extra}"/></svg>`;
const T = [
  { id: 'check', name: 'Check-up and clean', time: '45 minutes', mins: 45, from: 1500, extra: 'M17 6l2 2 4-4',
    blurb: 'A full look at your teeth and gums, then a scale and polish. The best place to start.',
    steps: ['We ask what you have noticed lately', 'We check every tooth and take photos', 'We clean, polish and show you what we found'] },
  { id: 'white', name: 'Whitening', time: '60 minutes', mins: 60, from: 8500, extra: 'M20 1v6M17 4h6',
    blurb: 'A professional gel under a cool light, finished in one visit.',
    steps: ['We note your starting shade together', 'Gel goes on in three short rounds', 'You leave with a tray for touch-ups at home'] },
  { id: 'align', name: 'Clear aligners', time: '6 to 18 months', mins: 45, from: 95000, extra: 'M4 10.5q5 3 10 0',
    blurb: 'Nearly invisible trays that move your teeth a little at a time.',
    steps: ['A 3D scan, with no putty', 'You see the planned result before you decide', 'A new set of trays every few weeks'] },
  { id: 'fill', name: 'Tooth-coloured fillings', time: '30 minutes', mins: 30, from: 1800, extra: 'M7.4 8.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0',
    blurb: 'We repair a cavity with a filling matched to your tooth.',
    steps: ['Numbing gel first, so you barely feel a thing', 'We clear the decay and shape the tooth', 'The filling is set with light and polished'] },
  { id: 'kids', name: 'Children’s visits', time: '30 minutes', mins: 30, from: 800, extra: 'M20 8c-2.2-1.7-3.3-2.8-3.3-4.1a1.65 1.65 0 0 1 3.3-.4a1.65 1.65 0 0 1 3.3.4c0 1.3-1.1 2.4-3.3 4.1z',
    blurb: 'Short, friendly visits that make the chair feel normal.',
    steps: ['A ride in the chair and a look at the tools', 'We count teeth together', 'A gentle clean, and a sticker to take home'] },
  { id: 'crown', name: 'Crowns and veneers', time: '2 visits', mins: 60, from: 15000, extra: 'M16.5 7.5l.8-4.5 2.7 2.6L22.7 3l.8 4.5z',
    blurb: 'A new surface for a worn, chipped or heavily filled tooth.',
    steps: ['We shape the tooth and scan it', 'You wear a temporary for about a week', 'The final piece is fitted and checked for bite'] },
  { id: 'root', name: 'Root canal care', time: '60 to 90 minutes', mins: 90, from: 9000, extra: 'M9 9v7',
    blurb: 'We save a tooth with an infected nerve, and the ache goes with it.',
    steps: ['The tooth is fully numbed', 'We clean and seal the canals', 'A crown usually follows to protect it'] },
  { id: 'out', name: 'Gentle extractions', time: '30 minutes', mins: 30, from: 1500, extra: 'M20 8V2M17.5 4.5L20 2l2.5 2.5',
    blurb: 'When a tooth has to go, we take our time and keep you comfortable.',
    steps: ['An X-ray to plan it', 'Plenty of numbing, then steady pressure', 'Clear aftercare notes and a check-in call'] },
];
const byId = id => T.find(t => t.id === id);

/* ---------- treatments ---------- */
let pick = 0;
$('#treatGrid').innerHTML = T.map((t, i) => `<button class="tcard" role="tab" aria-controls="treatDetail" data-i="${i}">${icon(t.extra)}<b>${t.name}</b><span>From ${peso(t.from)}</span></button>`).join('');
function showTreat(i, focus) {
  pick = (i + T.length) % T.length; const t = T[pick];
  $$('.tcard').forEach((b, j) => { b.setAttribute('aria-selected', j === pick); b.tabIndex = j === pick ? 0 : -1; });
  $('#treatDetail').innerHTML = `<img src="img/molar2.webp" alt="" loading="lazy"><h3>${t.name}</h3><div class="meta"><span>${t.time}</span><span>From ${peso(t.from)}</span></div><p>${t.blurb}</p><ol>${t.steps.map(s => `<li>${s}</li>`).join('')}</ol><a class="btn" href="#book" data-book="${t.id}">Book this</a>`;
  if (focus) { const both = fits(); $$('.tcard')[pick].focus({ preventScroll: both }); if (both) reveal($('.treat')); }
  if (anim) { G.from('#treatDetail > :not(img)', { y: 16, opacity: 0, duration: .45, stagger: .05, ease: 'back.out(1.6)' }); G.from('#treatDetail img', { scale: .3, rotate: -30, duration: .9, ease: 'elastic.out(1,.55)' }); }
}
const fits = () => matchMedia('(min-width: 901px)').matches && $('.treat').offsetHeight <= innerHeight - 96;      // the list and the panel are side by side and fit the frame together
const reveal = el => el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
$('#treatGrid').onclick = e => { const card = e.target.closest('.tcard'); if (!card) return; showTreat(+card.dataset.i);
  if (matchMedia('(max-width: 900px)').matches) reveal($('#treatDetail')); else if (fits()) reveal($('.treat')); };      // on a phone the details sit below the list. On a wide frame the panel's title must not stay under the top bar
$('#treatGrid').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 2, ArrowLeft: -1, ArrowUp: -2 }[e.key]; if (d) { e.preventDefault(); showTreat(pick + d, true); } };
$('#treatDetail').onclick = e => { const a = e.target.closest('[data-book]'); if (a) { b.treat = a.dataset.book; b.also = ''; b.step = 1; drawBooking(); } };

/* ---------- smile studio ---------- */
const stage = $('#stage'), cmp = $('#cmp'), shade = $('#shade'), al = $('#aligner');
['#sA', '#sAW'].forEach(s => $(s).removeAttribute('hidden'));
function studio() {
  stage.style.setProperty('--x', cmp.value + '%');
  const w = shade.value / 100, on = al.checked;
  $('#sW').style.opacity = on ? 0 : w; $('#sA').style.opacity = on ? 1 : 0; $('#sAW').style.opacity = on ? w : 0;
  $('#shadeName').textContent = w < .12 ? 'No whitening yet' : w < .5 ? 'A little brighter' : w < .88 ? 'Brighter' : 'Brightest';
  shade.setAttribute('aria-valuetext', $('#shadeName').textContent);
}
[cmp, shade, al].forEach(e => e.addEventListener('input', studio)); al.addEventListener('change', studio);
// the divider follows a mouse at once. A finger has to drag sideways or tap, so a swipe up or down scrolls the page and leaves the divider alone.
let grab = null;
const slide = e => { const r = stage.getBoundingClientRect(); cmp.value = (e.clientX - r.left) / r.width * 100; cmp.dispatchEvent(new Event('input', { bubbles: true })); };
stage.addEventListener('pointerdown', e => { if (e.button) return; grab = { id: e.pointerId, from: cmp.value, x: e.clientX, y: e.clientY, go: e.pointerType !== 'touch' };
  try { stage.setPointerCapture(e.pointerId); } catch (no) { /* the drag still works inside the picture */ }
  if (grab.go) { e.preventDefault(); stage.classList.add('held', 'mouse'); cmp.focus({ preventScroll: true }); slide(e); } });      // the mouse gives the slider focus, as a click on it used to, without the keyboard ring
stage.addEventListener('pointermove', e => { if (!grab || grab.id !== e.pointerId) return; const dx = Math.abs(e.clientX - grab.x);
  if (!grab.go && dx > 6 && dx > Math.abs(e.clientY - grab.y)) { grab.go = true; stage.classList.add('held'); } if (grab.go) slide(e); });
const drop = e => { if (!grab || grab.id !== e.pointerId) return;
  if (e.type === 'pointercancel') { if (grab.go) { cmp.value = grab.from; studio(); } }      // the browser took the gesture for scrolling
  else if (!grab.go && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 10) slide(e);      // a tap
  grab = null; stage.classList.remove('held'); };
stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
['keydown', 'blur'].forEach(ev => cmp.addEventListener(ev, () => stage.classList.remove('mouse')));

/* ---------- the room and its dots ---------- */
const SPOTS = {
  chair: ['The chair', 'Soft cushions, a neck pillow and a blanket if you would like one. Raise a hand at any time and we stop.'],
  lamp: ['The lamp', 'A cool, bright light that we keep out of your eyes. You get tinted glasses anyway.'],
  screen: ['Your screen', 'X-rays and photos go up here, so you see what we see before we suggest anything.'],
  steriliser: ['Clean every time', 'Instruments are sealed and heat-sterilised between patients, and the pouch is opened in front of you.'],
  stool: ['Where we sit', 'At your eye level, to talk through the plan and the price before anything starts.'],
  light: ['Daylight', 'Every room has a wall of soft daylight, with curtains for privacy.'],
};
const keys = Object.keys(TOUR), pic = $('#tourPic'), pop = $('#pop'); let openSpot = null;
$('#dots').innerHTML = keys.map(k => `<button class="dot" data-k="${k}" aria-expanded="false" aria-label="${SPOTS[k][0]}"></button>`).join('');
$('#tourList').innerHTML = keys.map(k => `<button data-k="${k}" aria-pressed="false">${SPOTS[k][0]}</button>`).join('');
function spotAt(k) {                                  // where a dot lands once the picture is cropped to fit
  const im = pic.querySelector('img'), a = im.clientWidth / im.clientHeight, s = Math.min(1, a / (16 / 9)); return [(TOUR[k][0] - (1 - s)) / s, TOUR[k][1]];
}
function placeDots() {
  $$('.dot').forEach(d => { const [x, y] = spotAt(d.dataset.k); d.style.left = `clamp(28px, ${x * 100}%, calc(100% - 28px))`; d.style.top = y * 100 + '%'; d.hidden = x < .04 || x > .96; });
  if (openSpot) { const [x, y] = spotAt(openSpot); pop.style.left = Math.min(76, Math.max(24, x * 100)) + '%'; pop.style.top = y * 100 + '%'; pop.classList.toggle('up', y > .5); }
}
function showSpot(k) {
  openSpot = openSpot === k ? null : k;
  $$('.dot').forEach(d => d.setAttribute('aria-expanded', d.dataset.k === openSpot)); $$('#tourList button').forEach(d => d.setAttribute('aria-pressed', d.dataset.k === openSpot));
  pop.hidden = !openSpot; if (openSpot) pop.innerHTML = `<b>${SPOTS[openSpot][0]}</b><p>${SPOTS[openSpot][1]}</p>`;
  placeDots();
  if (openSpot && matchMedia('(max-width: 900px)').matches) pop.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });      // on a phone the note opens under the picture
  if (anim && openSpot) G.from(pop.children, { y: 10, opacity: 0, duration: .4, stagger: .07, ease: 'back.out(2)' });
}
$('#tour').addEventListener('click', e => { const d = e.target.closest('[data-k]'); if (d) showSpot(d.dataset.k); else if (openSpot && e.target.closest('#tourPic')) showSpot(openSpot); });      // a click on the note or the picture closes the note
addEventListener('keydown', e => { if (e.key === 'Escape' && openSpot) showSpot(openSpot); });
addEventListener('resize', placeDots);

/* ---------- brushing timer ---------- */
const ring = $('#ring'), N = 24, TOTAL = 120;
ring.insertAdjacentHTML('afterbegin', Array.from({ length: N }, (_, i) => `<i class="bub" style="--a:${i * 15}deg;transform:translate(-50%,-50%) rotate(${i * 15}deg) translateY(-430%)"></i>`).join(''));
const bubs = $$('.bub'), WHERE = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
const TIPS = ['Hold the brush at a slight angle to the gums and use small circles.', 'Outside surfaces first, then the inside ones.', 'Short strokes on the chewing surfaces now.', 'Nearly there. Finish with your tongue.'];
let tRun = false, tDone = 0, tFrom = 0, tTick = 0;
function timer() {
  const el = Math.min(TOTAL, tDone + (tRun ? (Date.now() - tFrom) / 1000 : 0)), left = Math.ceil(TOTAL - el);
  $('#tClock').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  bubs.forEach((b, i) => b.classList.toggle('gone', i < Math.floor(el / 5)));
  const q = Math.min(3, Math.floor(el / 30));
  if (el >= TOTAL) { tRun = false; tDone = TOTAL; clearInterval(tTick); $('#tWhere').textContent = 'All done. Rinse and smile.'; $('#tStart').textContent = 'Brush again'; $('#tTip').textContent = 'Twice a day, every day. Your teeth will thank you.'; }
  else if (el > 0) { $('#tWhere').textContent = WHERE[q]; $('#tTip').textContent = TIPS[q]; }
}
$('#tStart').onclick = () => {
  if (tDone >= TOTAL) tDone = 0;
  if (tRun) { tDone += (Date.now() - tFrom) / 1000; tRun = false; clearInterval(tTick); $('#tStart').textContent = 'Keep going'; }
  else { tRun = true; tFrom = Date.now(); tTick = setInterval(timer, 200); $('#tStart').textContent = 'Pause'; }
  timer();
};
$('#tReset').onclick = () => { tRun = false; tDone = 0; clearInterval(tTick); $('#tStart').textContent = 'Start brushing'; $('#tWhere').textContent = 'Ready when you are'; $('#tTip').textContent = TIPS[0]; timer(); };

/* ---------- cost estimate ---------- */
const qty = { check: 1 };
function drawEst() {
  $('#estList').innerHTML = T.map(t => `<li><div><b>${t.name}</b><small>From ${peso(t.from)} each</small></div><div class="stepper"><button data-q="${t.id}" data-d="-1" aria-label="One fewer ${t.name}">−</button><output aria-label="${t.name} quantity">${qty[t.id] || 0}</output><button data-q="${t.id}" data-d="1" aria-label="One more ${t.name}">+</button></div></li>`).join('');
  totals();
}
const shown = { v: 0 };
function countTo(total) {                           // the total counts up or down to its new value
  if (!anim) { shown.v = total; $('#estTotal').textContent = peso(total); return; }
  G.to(shown, { v: total, duration: .7, ease: 'power2.out', overwrite: true, onUpdate: () => { $('#estTotal').textContent = peso(shown.v); } });
}
function totals() {
  const total = T.reduce((s, t) => s + (qty[t.id] || 0) * t.from, 0), m = +$('#months').value;
  countTo(total); $('#monthsName').textContent = m === 1 ? 'In one payment' : m + ' months'; $('#months').setAttribute('aria-valuetext', $('#monthsName').textContent);
  $('#estMonthly').textContent = !total ? 'Add a treatment to see a total.' : m === 1 ? 'Pay on the day by cash, card or GCash.' : total < 10000 ? 'Instalments are for plans of ₱10,000 or more.' : `${peso(total / m)} a month for ${m} months, with no interest.`;
  $('#estSay').textContent = `Estimated total ${peso(total)}. ${$('#estMonthly').textContent}`;      // read out once, while the number on screen counts up
}
$('#estList').onclick = e => { const b2 = e.target.closest('[data-q]'); if (!b2) return; const id = b2.dataset.q; qty[id] = Math.max(0, Math.min(9, (qty[id] || 0) + +b2.dataset.d));
  b2.parentNode.querySelector('output').textContent = qty[id]; totals(); };
$('#months').oninput = totals;
$('#estBook').onclick = () => { const on = T.filter(t => qty[t.id] > 0); if (!on.length) return;      // the visit is booked for the first one, and the summary lists the whole estimate
  b.treat = on[0].id; b.also = on.length > 1 || qty[on[0].id] > 1 ? on.map(t => qty[t.id] + ' × ' + t.name).join(', ') : ''; b.step = 1; drawBooking(); };

/* ---------- booking, one step at a time ---------- */
const b = { step: 0, treat: null, day: null, time: null, name: '', phone: '', note: '', also: '' };
const STEPS = ['Treatment', 'Day', 'Time', 'Your details'];
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const HOLIDAYS = ['12-25', '01-01'];               // closed on Christmas Day and New Year's Day, as well as Sundays
const DAYS = []; for (let i = 1; DAYS.length < 12; i++) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); if (d.getDay() && !HOLIDAYS.includes(iso(d).slice(5))) DAYS.push(d); }
const dayOf = k => DAYS.find(d => iso(d) === k);
const longDay = d => d.toLocaleDateString('en-PH', { weekday: 'long', day: 'numeric', month: 'long' });
const SLOTS = ['9:00 am', '10:00 am', '11:00 am', '1:00 pm', '2:00 pm', '3:00 pm', '4:00 pm', '5:00 pm'];
const slots = () => { const shut = HOURS[dayOf(b.day).getDay()][1], long = byId(b.treat).mins / 60;      // a visit has to finish by closing time
  return SLOTS.filter(t => parseInt(t) % 12 + (t.endsWith('pm') ? 12 : 0) + long <= shut); };
const named = () => (b.name.match(/\p{L}/gu) || []).length > 1;      // a name has at least two letters
const err = $('#bErr');
const taken = (day, time) => { let h = 7; for (const c of day + time) h = (h * 31 + c.charCodeAt(0)) % 9973; return h % 7 < 2; };     // sample availability, the same every time
function drawBooking(focus) {
  const s = b.step, body = $('#stepBody');
  $('#progress').innerHTML = STEPS.map((n, i) => `<li class="${i < s ? 'done' : i === s ? 'now' : ''}"${i === s ? ' aria-current="step"' : ''}>${n}</li>`).join('');
  $('#bNext').before(err); err.textContent = ''; $('#bBack').hidden = s === 0 || s === 4; $('#bNext').hidden = s === 4; $('#bNext').textContent = s === 3 ? 'Confirm booking' : 'Next';
  if (s === 0) body.innerHTML = `<fieldset class="opts"><legend tabindex="-1">What would you like to come in for?</legend>${T.map(t => `<label class="opt"><input type="radio" name="treat" value="${t.id}"${b.treat === t.id ? ' checked' : ''}><span><b>${t.name}</b><small>${t.time}, from ${peso(t.from)}</small></span></label>`).join('')}</fieldset>`;
  if (s === 1) body.innerHTML = `<fieldset class="opts days"><legend tabindex="-1">Which day suits you?</legend>${DAYS.map(d => `<label class="opt"><input type="radio" name="day" value="${iso(d)}"${b.day === iso(d) ? ' checked' : ''} aria-label="${longDay(d)}"><span><small>${d.toLocaleDateString('en-PH', { weekday: 'short' })}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-PH', { month: 'short' })}</small></span></label>`).join('')}</fieldset>`;
  if (s === 2) { const d = dayOf(b.day), list = slots(); if (!list.includes(b.time)) b.time = null;
    body.innerHTML = `<fieldset class="opts times"><legend tabindex="-1">Pick a time on ${longDay(d)}</legend>${list.map(t => `<label class="opt"><input type="radio" name="time" value="${t}"${b.time === t ? ' checked' : ''}${taken(b.day, t) ? ' disabled aria-label="' + t + ', taken"' : ''}><span><b>${t}</b></span></label>`).join('')}</fieldset><p class="note">Crossed-out times are already taken.</p>`; }
  if (s === 3) { body.innerHTML = `<fieldset class="fields"><legend tabindex="-1">Who should we expect?</legend><label>Your name<input id="b-name" autocomplete="name"></label><label>Mobile number<input id="b-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0917 000 0000"></label><label class="wide">Anything we should know? Optional<textarea id="b-note" rows="2"></textarea></label></fieldset>`;
    $('#b-name').value = b.name; $('#b-phone').value = b.phone; $('#b-note').value = b.note; }
  if (s === 4) { const t = byId(b.treat), note = b.note.trim(), first = b.name.replace(/[<>&"]/g, ' ').split(/\s+/).find(w => /\p{L}/u.test(w));
    const text = `Phoebe Dental Studio\n${t.name}, ${/minutes$/.test(t.time) ? t.time : 'first visit, ' + t.mins + ' minutes'}\n${longDay(dayOf(b.day))} at ${b.time}\nName: ${b.name.trim()}\nMobile: ${b.phone.trim()}${note ? '\nNote: ' + note : ''}${b.also ? '\nFrom your estimate: ' + b.also : ''}\nPlease arrive 10 minutes early.`;
    body.innerHTML = `<div class="done-card"><img src="img/molar2.webp" alt=""><h3 tabindex="-1">You are all set${first ? ', ' + first : ''}.</h3><p>See you on ${longDay(dayOf(b.day))} at ${b.time}. This is a demo, so no appointment was made.</p><pre id="sum"></pre><div class="row"><button class="btn" id="bCopy">Copy the summary</button><button class="btn soft" id="bAgain">Book another visit</button></div></div>`;
    $('#sum').textContent = text; }
  $('#stepSay').textContent = s < 4 ? `Step ${s + 1} of 4: ${STEPS[s]}` : 'Booking confirmed';
  if (anim && focus) {
    if (s < 3) G.from('#stepBody .opt', { y: 16, opacity: 0, scale: .92, duration: .42, stagger: .022, ease: 'back.out(1.7)' });
    if (s === 3) G.from('#stepBody label', { y: 16, opacity: 0, duration: .45, stagger: .07, ease: 'power3.out' });
    if (s === 4) { G.from('.done-card > *', { y: 22, opacity: 0, scale: .94, duration: .6, stagger: .09, ease: 'back.out(1.5)' }); party(); }
  }
  if (focus) (body.querySelector('legend,h3'))?.focus({ preventScroll: false });
}
function party() {                                  // a burst of bubbles for a finished booking
  const box = document.createElement('div'); box.className = 'party'; $('#booking').append(box);
  box.innerHTML = Array.from({ length: 18 }, () => { const z = 14 + Math.random() * 34; return `<i style="left:${4 + Math.random() * 90}%;width:${z}px;height:${z}px"></i>`; }).join('');
  G.fromTo(box.children, { y: 0, scale: .2, opacity: 1 }, { y: () => -(240 + Math.random() * 380), x: () => (Math.random() - .5) * 90, scale: () => .7 + Math.random() * .8, opacity: 0, duration: () => 1.6 + Math.random() * 1.2, ease: 'power2.out', stagger: .045, onComplete: () => box.parentNode && box.parentNode.removeChild(box) });
}
$('#stepBody').addEventListener('change', e => { const t = e.target; if (t.name === 'treat') { b.treat = t.value; b.also = ''; } if (t.name === 'day') { b.day = t.value; b.time = null; } if (t.name === 'time') b.time = t.value; if (t.type === 'radio') err.textContent = ''; });
$('#stepBody').addEventListener('input', e => { const t = e.target; if (t.id === 'b-name') b.name = t.value; if (t.id === 'b-phone') b.phone = t.value; if (t.id === 'b-note') b.note = t.value; err.textContent = ''; });      // a message stays until you answer it
$('#stepBody').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input')) { e.preventDefault(); $('#bNext').click(); } });      // Enter in a field moves on, as a form would
$('#stepBody').addEventListener('click', async e => {
  if (e.target.id === 'bAgain') { Object.assign(b, { step: 0, treat: null, day: null, time: null, note: '', also: '' }); drawBooking(true); }
  if (e.target.id === 'bCopy') { const btn = e.target; try { await navigator.clipboard.writeText($('#sum').textContent); btn.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#sum')); getSelection().removeAllRanges(); getSelection().addRange(r); btn.textContent = 'Selected, now copy it'; } setTimeout(() => btn.textContent = 'Copy the summary', 2200); }
});
$('#bNext').onclick = () => {
  const need = [[!b.treat, 'Choose a treatment to continue.'], [!b.day, 'Choose a day to continue.'], [!b.time, 'Choose a time to continue.'],
    [!named() ? 'name' : b.phone.replace(/\D/g, '').length < 10 ? 'phone' : false, '']][b.step];
  if (b.step === 3 && need[0]) { const f = $('#b-' + need[0]); if (matchMedia('(max-width: 900px)').matches) f.after(err); else $('#bNext').before(err);      // on a phone the message sits right under the field, clear of the keyboard
    err.textContent = need[0] === 'name' ? 'Tell us your name so we know who to expect.' : 'Add a mobile number with at least 10 digits, so we can text your reminder.'; f.focus(); return; }
  if (b.step < 3 && need[0]) { err.textContent = need[1]; return; }
  b.step++; drawBooking(true);
};
$('#bBack').onclick = () => { b.step = Math.max(0, b.step - 1); drawBooking(true); };

/* ---------- hours, and whether we are open right now in Manila ---------- */
const HOURS = { 1: [9, 18], 2: [9, 18], 3: [9, 18], 4: [9, 18], 5: [9, 18], 6: [9, 16] }, NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clock = h => (h > 12 ? h - 12 : h) + ':00 ' + (h >= 12 ? 'pm' : 'am');
function openNow() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Manila' })), d = now.getDay(), h = now.getHours() + now.getMinutes() / 60;
  const hoursOn = x => HOLIDAYS.includes(iso(x).slice(5)) ? null : HOURS[x.getDay()];
  const t = hoursOn(now), open = !!t && h >= t[0] && h < t[1]; let text, long;
  if (open) { text = 'Open now'; long = `We are open now, until ${clock(t[1])} today.`; }
  else { const n = new Date(now); let k = 0; if (!(t && h < t[0])) do { n.setDate(n.getDate() + 1); k++; } while (!hoursOn(n));
    const when = k === 0 ? 'today' : k === 1 ? 'tomorrow' : 'on ' + NAMES[n.getDay()]; text = 'Closed now'; long = `We are closed right now. We open ${when} at ${clock(hoursOn(n)[0])}.`; }
  $('#openPill').classList.toggle('on', open); $('#openText').textContent = text; $('#openLong').textContent = long + ' Times are Manila time. Closed on 25 December and 1 January.';
  $('#hours').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i => `<div class="${i === d ? 'today' : ''}"><dt>${NAMES[i]}</dt><dd>${HOURS[i] ? clock(HOURS[i][0]) + ' to ' + clock(HOURS[i][1]) : 'Closed'}</dd></div>`).join('');
}

/* ---------- questions ---------- */
$('#faq').innerHTML = [
  ['Will it hurt?', 'We numb first, work slowly and stop whenever you raise a hand. If you are nervous, say so when you book and we will allow extra time and talk you through each step.'],
  ['Do you see children?', 'Yes, from their first tooth. First visits are short and playful, so the chair feels normal long before they need any treatment.'],
  ['Can I walk in without an appointment?', 'Yes, before 4:00 pm on any day we are open. Booked visits go first, so there may be a short wait.'],
  ['How do I pay?', 'Cash, cards and GCash. Plans of ₱10,000 or more can be spread over up to 12 months with no interest.'],
  ['How often should I come?', 'For most people, a check-up and clean every six months. We will tell you honestly if you can wait longer.'],
  ['What should I bring to a first visit?', 'A valid ID, any recent X-rays if you have them, and a list of medicines you take.'],
].map(q => `<details><summary>${q[0]}</summary><p>${q[1]}</p></details>`).join('');

/* ---------- bubbles you can pop ---------- */
const cv = $('#bubbles'), cx = cv.getContext('2d'); let B = [], rings = [], W = 0, H = 0, live = false, popped = 0;
const fresh = low => { const r = 13 + Math.random() * 30; return { x: Math.random() * W, y: low ? H + r + Math.random() * 80 : Math.random() * H, r, vy: .16 + Math.random() * .32, ph: Math.random() * 6.28, blue: Math.random() < .5 }; };
function sizeBubbles() { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
  const n = W < 700 ? 10 : 20; while (B.length < n) B.push(fresh(false)); B.length = n; paint(); }
function paint() {
  cx.clearRect(0, 0, W, H);
  for (const o of B) { const g = cx.createRadialGradient(o.x - o.r * .32, o.y - o.r * .36, o.r * .04, o.x, o.y, o.r);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.22, 'rgba(255,255,255,.2)'); g.addColorStop(.72, o.blue ? 'rgba(150,200,255,.2)' : 'rgba(255,170,210,.2)'); g.addColorStop(1, o.blue ? 'rgba(110,170,255,.6)' : 'rgba(255,130,190,.6)');
    cx.beginPath(); cx.arc(o.x, o.y, o.r, 0, 6.2832); cx.fillStyle = g; cx.fill(); cx.lineWidth = 1.2; cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.stroke(); }
  for (const p of rings) { cx.beginPath(); cx.arc(p.x, p.y, p.r * (1 + p.t * .9), 0, 6.2832); cx.lineWidth = 2.5 * (1 - p.t); cx.strokeStyle = `rgba(${p.blue ? '90,160,255' : '255,120,185'},${.8 * (1 - p.t)})`; cx.stroke();
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + .4; cx.beginPath(); cx.arc(p.x + Math.cos(a) * p.r * (1 + p.t * 1.5), p.y + Math.sin(a) * p.r * (1 + p.t * 1.5), 2.4 * (1 - p.t), 0, 6.2832); cx.fillStyle = cx.strokeStyle; cx.fill(); } }
}
let lastT = 0, looping = false;
function drift(t) {
  if (!live) { looping = false; return; } const dt = Math.min(50, t - lastT || 16) / 16; lastT = t;
  B.forEach((o, i) => { o.y -= o.vy * dt; o.ph += .012 * dt; o.x += Math.sin(o.ph) * .25 * dt; if (o.y < -o.r - 10) B[i] = fresh(true); });
  rings = rings.filter(p => (p.t += .045 * dt) < 1); paint(); requestAnimationFrame(drift);
}
const under = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return B.findIndex(o => Math.hypot(o.x - x, o.y - y) < o.r + 8); };
cv.addEventListener('pointermove', e => { cv.style.cursor = under(e) >= 0 ? 'pointer' : ''; });
cv.addEventListener('pointerdown', e => { const i = under(e); if (i < 0) return; const o = B[i]; rings.push({ x: o.x, y: o.y, r: o.r, t: 0, blue: o.blue }); B[i] = fresh(!calm); popped++;      // with reduced motion nothing drifts up, so the next bubble appears in view
  $('#popHint').textContent = popped === 1 ? 'Pop. There are plenty more.' : popped < 5 ? 'Keep going.' : 'That is the feeling we are going for.';
  if (calm) { rings = []; paint(); } });
new IntersectionObserver(es => { const on = es[0].isIntersecting && !calm; live = on; if (on && !looping) { looping = true; lastT = performance.now(); requestAnimationFrame(drift); } }).observe(cv);
addEventListener('resize', sizeBubbles);

/* ---------- the book button that follows you on a phone ---------- */
const sticky = $('#stickyBook'), seen = { hero: true, book: false };
const watch = new IntersectionObserver(es => { es.forEach(e => seen[e.target.id] = e.isIntersecting); sticky.classList.toggle('show', !seen.hero && !seen.book); });
watch.observe($('#hero')); watch.observe($('#book'));

/* ---------- start, keeping what someone had chosen if the page is refreshed for them ---------- */
function start(saved) {
  if (saved && saved.b) Object.assign(b, saved.b); if (saved && saved.qty) Object.assign(qty, saved.qty); if (saved && saved.months) $('#months').value = saved.months;
  if (b.day && !dayOf(b.day)) b.day = b.time = null;                       // a saved day may have passed
  if (b.time && (!byId(b.treat) || !b.day || !slots().includes(b.time))) b.time = null;
  if (!byId(b.treat)) { b.treat = null; b.step = 0; } else if (!b.day) b.step = Math.min(b.step, 1); else if (!b.time) b.step = Math.min(b.step, 2);
  else if (b.step === 4 && (!named() || b.phone.replace(/\D/g, '').length < 10)) b.step = 3;
  b.step = Math.max(0, Math.min(4, b.step | 0));
  showTreat(0); studio(); placeDots(); timer(); drawEst(); drawBooking(); openNow(); sizeBubbles(); setInterval(openNow, 60000);
  try { motion(); } catch (err) { console.warn('Motion is off:', err); }
}

/* ---------- motion with GSAP and ScrollTrigger. Nothing is hidden in the stylesheet, so the page reads fine without it. ---------- */
function motion() {
  const ST = window.ScrollTrigger; if (!anim || !ST) return;
  G.registerPlugin(ST);
  // the opening: words arrive, the tooth bounces in
  G.timeline({ defaults: { ease: 'power3.out' } })
    .from('.hero h1', { y: 44, opacity: 0, duration: .9 })
    .from('.hero .lede', { y: 24, opacity: 0, duration: .7 }, '-=.55')
    .from('.hero .row .btn', { y: 20, opacity: 0, scale: .9, duration: .6, stagger: .08, ease: 'back.out(1.8)' }, '-=.45')
    .from('.hero .chips li', { y: 14, opacity: 0, duration: .5, stagger: .07 }, '-=.35')
    .from('.hero-art', { scale: .55, opacity: 0, duration: 1.2, ease: 'elastic.out(1,.6)' }, .15)
    .from('.nav', { y: -30, opacity: 0, duration: .7 }, .1);
  // the tooth drifts up and turns a little as the page moves on
  G.to('.hero-art', { yPercent: -14, rotate: 6, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: .6 } });
  // headings, panels and cards rise in as they arrive
  const rise = (sel, vars) => { const els = G.utils.toArray(sel); if (!els.length) return;
    G.set(els, { opacity: 0, y: 36, transition: 'none' });
    ST.batch(els, { start: 'top 90%', once: true, onEnter: set => G.to(set, Object.assign({ opacity: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .08, overwrite: true, onComplete: () => G.set(set, { clearProps: 'transform,transition,opacity' }) }, vars)) }); };
  rise('main .wrap > h2, main .wrap > .lede, main .wrap > .note, .visit h2, .visit .lede, .visit .phone, .brush h2, .brush .lede');
  rise('.studio, .tour-pic, .booking, .est-card, .hours, .urgent, #treatDetail, .ring, .steps-line', { duration: 1, ease: 'back.out(1.15)' });
  rise('.tcard, .steps li, .est-list li, #faq details, .tour-list button', { ease: 'back.out(1.6)', stagger: .06 });
  // decorative bubbles bob about, each at its own pace
  G.utils.toArray('.deco').forEach(d => G.to(d, { y: 'random(-28,28)', x: 'random(-16,16)', duration: 'random(3.2,6)', ease: 'sine.inOut', repeat: -1, yoyo: true }));
  // smile studio: the handle sweeps from before to after as the section arrives, until you take over
  const sweep = { v: 92 }; let mine = false;
  const tw = G.fromTo(sweep, { v: 92 }, { v: 50, ease: 'none', scrollTrigger: { trigger: '#stage', start: 'top 88%', end: 'top 22%', scrub: .5 }, onUpdate: () => { if (!mine) { cmp.value = sweep.v; studio(); } } });
  cmp.value = 92; studio();
  ['input', 'keydown'].forEach(ev => cmp.addEventListener(ev, () => { if (mine) return; mine = true; if (tw.scrollTrigger) tw.scrollTrigger.kill(); tw.kill(); }, { passive: true }));
  // first visit: a line fills across the four steps as you scroll past them
  G.fromTo('.steps-line i', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 82%', end: 'bottom 60%', scrub: .5 } });
  addEventListener('load', () => ST.refresh());
  if (window.ResizeObserver) new ResizeObserver(() => ST.refresh(true)).observe($('main'));      // the booking card and the treatment panel change height
  // a refresh can land in the middle of a glide to a section and stop it short, so remember where a link was heading and finish the trip
  let goal = null, goalAt = 0;
  addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'), to = a && document.getElementById(a.getAttribute('href').slice(1)); if (to) { goal = to; goalAt = performance.now(); } }, true);
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { goal = null; }, { passive: true, capture: true }));
  ST.addEventListener('refresh', () => { if (goal && performance.now() - goalAt < 6000 && Math.abs(goal.getBoundingClientRect().top - 90) > 4) goal.scrollIntoView({ behavior: 'smooth', block: 'start' }); goal = null; });
}
window.__dental = { b, qty, bubbles: () => B };      // a small window for the tests
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ b, qty, months: +$('#months').value }));
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
}
