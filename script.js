// Peekaboo! - sender page (screen 1) and link page (screen 2)
const $ = s => document.querySelector(s);
const L = 800;                                   // the card is 800x800 "logical" pixels, scaled to fit
const COL = ['#FDF3D2', '#FBEDB5', '#FFDAE0', '#F3D9FE', '#FDDBB6', '#EBF6C2']; // cream first = default
const S = { font: 'Fredoka', id: '', name: '', msg: '', bg: COL[0], diff: 'easy', reveal: 'confetti', els: [], sel: null };
const IMG = {};                                  // image id -> { blob, url }
let uid = 0, hist = [], fut = [], drag = null, sc = 1;
const card = $('#card');

function toast(t, ms = 2200) {
  const e = $('#toast'); e.textContent = t; e.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms);
}

/* ---------- history (undo / redo) ---------- */
const snap = () => JSON.stringify({ e: S.els, bg: S.bg, m: S.msg });
function commit() { S.els.forEach(e => e.home = e.home || { x: e.x, y: e.y, w: e.w, h: e.h, rot: e.rot }); hist.push(snap()); if (hist.length > 60) hist.shift(); fut = []; draw(); }
function restore(j) {
  const d = JSON.parse(j); S.els = d.e; S.bg = d.bg; S.msg = d.m; S.sel = null; closeMenu();
  $('#msg').value = d.m; $('#cnt').textContent = d.m.length + ' / 250'; draw();
}
$('#undo').onclick = () => { if (hist.length < 2) return; fut.push(hist.pop()); restore(hist[hist.length - 1]); };
$('#redo').onclick = () => { if (!fut.length) return; const j = fut.pop(); hist.push(j); restore(j); };

/* ---------- drawing the composition ---------- */
function fitText(d) {                            // biggest font size that still fits the box
  let lo = 14, hi = 280;
  while (hi - lo > 2) {
    const m = (lo + hi) / 2; d.style.fontSize = m + 'px';
    (d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1) ? hi = m : lo = m;
  }
  d.style.fontSize = lo + 'px';
}
function place(d, e) {
  Object.assign(d.style, { left: e.x + 'px', top: e.y + 'px', width: e.w + 'px', height: e.h + 'px', transform: `rotate(${e.rot}deg)` });
}
function makeEl(e) {
  const d = document.createElement('div'); d.className = 'el'; d.dataset.id = e.id; place(d, e);
  if (e.type === 'text') {
    d.textContent = S.msg;
    Object.assign(d.style, { color: e.color, fontFamily: e.font, textAlign: e.align, fontWeight: e.bold ? 700 : 500, fontStyle: e.italic ? 'italic' : 'normal', textDecoration: e.under ? 'underline' : 'none' });
  } else {
    d.classList.add('im');
    d.style.backgroundImage = `url(${IMG[e.img].url})`;
    d.style.borderRadius = e.shape === 'circle' ? '50%' : '18px';
  }
  return d;
}
function makeBox(e) {                            // dashed selection box with 4 corner handles
  const b = document.createElement('div'); b.className = 'box'; place(b, e);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => {
    const h = document.createElement('i'); h.dataset.h = x + ',' + y;
    h.style[x < 0 ? 'left' : 'right'] = '-13px'; h.style[y < 0 ? 'top' : 'bottom'] = '-13px'; b.append(h);
  });
  return b;
}
function drawCard() {
  card.innerHTML = ''; card.style.background = S.bg;
  S.els.forEach(e => card.append(makeEl(e)));
  card.querySelectorAll('.el:not(.im)').forEach(fitText);   // fit after they are in the page
  const s = S.els.find(x => x.id === S.sel); if (s) card.append(makeBox(s));
}
function drawThumbs() {
  const t = $('#thumbs'); t.innerHTML = '';
  S.els.filter(x => x.type === 'image').forEach(x => {
    const d = document.createElement('div'); d.className = 'th';
    d.style.backgroundImage = `url(${IMG[x.img].url})`;
    const b = document.createElement('button'); b.textContent = '×'; b.setAttribute('aria-label', 'Remove image');
    b.onclick = () => { S.els = S.els.filter(y => y !== x); if (S.sel === x.id) S.sel = null; commit(); };
    d.append(b); t.append(d);
  });
  const tx = S.els.find(x => x.type === 'text'), cur = tx ? tx.font : S.font;
  document.querySelectorAll('#fonts .fb').forEach(b => b.classList.toggle('on', b.dataset.f === cur));
  document.querySelectorAll('#sw button').forEach((b, i) => b.classList.toggle('on', COL[i] === S.bg));
}
function draw() { drawCard(); drawThumbs(); }

/* ---------- message text ---------- */
function syncText() {                            // one text element, only while there is a message
  const t = S.els.find(e => e.type === 'text');
  if (S.msg.trim() && !t) S.els.unshift({ id: 't', type: 'text', x: 60, y: 250, w: 440, h: 300, rot: 0, font: S.font, color: '#2f6b2f', align: 'left', bold: true });
  if (!S.msg.trim() && t) S.els = S.els.filter(e => e !== t);
}
$('#name').oninput = e => S.name = e.target.value.trim();
$('#msg').oninput = e => { S.msg = e.target.value; $('#cnt').textContent = S.msg.length + ' / 250'; syncText(); drawCard(); };
$('#msg').onchange = () => commit();

['Fredoka', 'Caveat', 'Pacifico', 'Nunito'].forEach(n => {   // font picker under the message box
  const b = document.createElement('button'); b.className = 'fb'; b.dataset.f = n; b.textContent = n; b.style.fontFamily = n;
  b.onclick = () => { S.font = n; const t = S.els.find(x => x.type === 'text'); if (t) t.font = n; commit(); };
  $('#fonts').append(b);
});

/* ---------- images (up to 7, shrunk in the browser) ---------- */
async function addFiles(files) {
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const n = S.els.filter(e => e.type === 'image').length;
    if (n >= 7) { toast('You can add up to 7 images'); break; }
    const b = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(b.width, b.height));
    const c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)), id = 'i' + (++uid);
    IMG[id] = { blob, url: URL.createObjectURL(blob) };
    S.els.push({ id, type: 'image', img: id, shape: 'square', x: 470 - n * 18, y: 110 + n * 34, w: 260, h: 260, rot: 0 });
  }
  commit();
}
$('#file').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
const dz = $('#drop');
dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
dz.ondragleave = () => dz.classList.remove('over');
dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); addFiles([...e.dataTransfer.files]); };

/* ---------- moving and resizing (pointer events work for mouse and touch) ---------- */
card.onpointerdown = ev => {
  closeMenu();
  const h = ev.target.dataset.h, el = ev.target.closest('.el');
  const sel = S.els.find(x => x.id === S.sel);
  if (h && sel) {
    const [hx, hy] = h.split(',').map(Number);
    drag = { m: 'rs', e: sel, hx, hy, px: ev.clientX, py: ev.clientY, x: sel.x, y: sel.y, w: sel.w, h: sel.h };
  } else if (el) {
    const e = S.els.find(x => x.id === el.dataset.id); S.sel = e.id;
    drag = { m: 'mv', e, px: ev.clientX, py: ev.clientY, x: e.x, y: e.y };
    if (S.els[S.els.length - 1] !== e) { S.els = S.els.filter(x => x !== e).concat(e); drag.reordered = true; drawCard(); }   // tapping an item brings it to the front
  } else { S.sel = null; drawCard(); return; }  // empty area = deselect
  card.setPointerCapture(ev.pointerId);
};
card.onpointermove = ev => {
  if (!drag) return;
  const dx = (ev.clientX - drag.px) / sc, dy = (ev.clientY - drag.py) / sc, e = drag.e;
  drag.moved = true;
  if (drag.m === 'mv') { e.x = drag.x + dx; e.y = drag.y + dy; }
  else {
    e.w = Math.max(60, drag.w + drag.hx * dx);
    e.h = e.type === 'image' ? e.w * drag.h / drag.w : Math.max(60, drag.h + drag.hy * dy);
    e.x = drag.hx < 0 ? drag.x + drag.w - e.w : drag.x;
    e.y = drag.hy < 0 ? drag.y + drag.h - e.h : drag.y;
  }
  drawCard();
};
card.onpointerup = ev => {
  if (!drag) return; const m = drag.moved, r = drag.reordered; drag = null; (m || r) ? commit() : drawCard();
  if (!m && ev.pointerType === 'touch') openMenu();   // phones: tap shows the menu
};
card.oncontextmenu = ev => {                      // desktop: right-click shows the menu
  ev.preventDefault(); const el = ev.target.closest('.el');
  if (el) { S.sel = el.dataset.id; drawCard(); openMenu(); } else closeMenu();
};

addEventListener('keydown', ev => {              // arrows nudge, Shift = bigger steps, Delete removes
  if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const e = S.els.find(x => x.id === S.sel); if (!e) return;
  const st = ev.shiftKey ? 12 : 2, d = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[ev.key];
  if (ev.key === 'Delete' || ev.key === 'Backspace') {
    S.els = S.els.filter(x => x !== e); S.sel = null;
    if (e.type === 'text') { S.msg = ''; $('#msg').value = ''; $('#cnt').textContent = '0 / 250'; }
    commit();
  } else if (d) { ev.preventDefault(); e.x += d[0]; e.y += d[1]; commit(); }
});

new ResizeObserver(() => { sc = $('#zoomer').clientWidth / L; card.style.transform = `scale(${sc})`; }).observe($('#zoomer'));

/* ---------- options ---------- */
COL.forEach(c => {
  const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', 'Background ' + c);
  b.onclick = () => { S.bg = c; commit(); }; $('#sw').append(b);
});
function pick(sel, key) {
  const bs = document.querySelectorAll(sel + ' .opt');
  bs.forEach(b => b.onclick = () => { S[key] = b.dataset.v; bs.forEach(x => x.classList.toggle('on', x === b)); });
}
pick('#diff', 'diff'); pick('#rev', 'reveal');

/* ---------- create link + link page ---------- */
const toDataUrl = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
function show(w) {
  closeMenu();                                  // the edit menu never follows you to another screen
  ['create', 'linked', 'play'].forEach(s => $('#' + s).classList.toggle('hidden', s !== w));
  $('#how').classList.toggle('hidden', w !== 'create');
  if (w === 'linked') { $('#url').textContent = location.href.split('#')[0] + '#/s/' + S.id; $('#who').textContent = S.name || 'friend'; }
  scrollTo(0, 0);
}
const CFG = window.PEEKABOO || {}, ONLINE = !!(CFG.url && CFG.key);   // no keys in config.js => local test mode (this browser only)
function explain(err) {                          // turns a technical error into something you can act on
  if (err.status === 401 || err.status === 403) return 'Supabase refused the request (' + err.status + '). Open the peekaboo function > Settings, turn OFF Verify JWT and save.';
  if (err.status === 404) return 'The peekaboo function was not found. It must be deployed with exactly that name.';
  if (err.name === 'TypeError') return "Couldn't reach the Supabase function. Check your internet, that it is deployed, and that Verify JWT is off.";
  return err.message;
}
async function api(body) {                       // talks to the Peekaboo function on Supabase
  const r = await fetch(CFG.url + '/functions/v1/peekaboo', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'request failed (' + r.status + ')'), { status: r.status });
  return j;
}
$('#make').onclick = async () => {
  closeMenu(); S.sel = null;
  if (!S.els.length) return toast('Add a message or an image first');
  const btn = $('#make'), label = btn.textContent; btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const ids = S.els.filter(e => e.type === 'image').map(e => e.img);
    if (ONLINE) {                                // 1) save text + layout, 2) upload each image with its own one-time link
      const data = { name: S.name, msg: S.msg, bg: S.bg, diff: S.diff, reveal: S.reveal, imgIds: ids, els: S.els.map(({ home, ...e }) => e) };
      const r = await api({ action: 'create', data, imageCount: ids.length });
      await Promise.all(r.uploads.map((u, i) => {
        const f = new FormData(); f.append('cacheControl', '3600'); f.append('', IMG[ids[i]].blob);
        return fetch(u, { method: 'PUT', headers: { apikey: CFG.key, 'x-upsert': 'false' }, body: f })
          .then(x => { if (!x.ok) throw new Error('image upload failed (' + x.status + ')'); });
      }));
      S.id = r.id;
    } else {                                     // local test mode
      const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', imgs = {};
      const id = [...crypto.getRandomValues(new Uint8Array(8))].map(n => abc[n % abc.length]).join('');
      for (const k of ids) imgs[k] = await toDataUrl(IMG[k].blob);
      localStorage.setItem('pk_' + id, JSON.stringify({ name: S.name, msg: S.msg, bg: S.bg, diff: S.diff, reveal: S.reveal, els: S.els, imgs, exp: Date.now() + 7 * 864e5 }));
      S.id = id;
    }
    show('linked');
  } catch (err) { console.error(err); toast("Couldn't save your surprise: " + explain(err), 9000); }
  finally { btn.disabled = false; btn.textContent = label; }
};
function copyText(t) {                           // works on https/localhost and also when opened as a plain file
  const old = () => { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); toast(ok ? 'Link copied!' : 'Select the link and copy it'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast('Link copied!'), old); else old();
}
$('#copy').onclick = () => copyText($('#url').textContent);
$('#share').onclick = () => navigator.share
  ? navigator.share({ title: 'Peekaboo!', text: 'I have a little surprise for you!', url: $('#url').textContent }).catch(() => {})
  : $('#copy').click();
$('#prev').onclick = () => { location.hash = '#/s/' + S.id; };
$('#again').onclick = () => {
  Object.assign(S, { name: '', msg: '', bg: COL[0], els: [], sel: null });
  $('#name').value = ''; $('#msg').value = ''; $('#cnt').textContent = '0 / 250';
  hist = [snap()]; fut = []; draw(); show('create');
};

/* ---------- contextual menu, zoom, reset layout ---------- */
const menu = $('#menu'), SH = { square: 1, circle: 1, portrait: 4 / 3, landscape: 3 / 4 };
const closeMenu = () => menu.classList.add('hidden');
addEventListener('scroll', closeMenu, { passive: true });
addEventListener('hashchange', closeMenu);
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
function remove(e) {
  S.els = S.els.filter(x => x !== e); S.sel = null;
  if (e.type === 'text') { S.msg = ''; $('#msg').value = ''; $('#cnt').textContent = '0 / 250'; }
}
function mbtn(label, fn, on, tip) {              // a menu button: apply the change, save it, refresh the menu
  const b = document.createElement('button'); b.innerHTML = label; if (on) b.classList.add('on');
  if (tip) { b.title = tip; b.setAttribute('aria-label', tip); }
  b.onclick = () => { const r = fn(); commit(); openMenu(); if (typeof r === 'string') toast(r); }; return b;
}
function openMenu() {
  const e = S.els.find(x => x.id === S.sel), n = e && card.querySelector(`.el[data-id="${e.id}"]`);
  if (!n) return closeMenu();
  menu.innerHTML = '';
  if (e.type === 'text') {
    const c = document.createElement('input'); c.type = 'color'; c.value = e.color; c.title = 'Text colour';
    c.oninput = () => { e.color = c.value; drawCard(); }; c.onchange = () => commit();
    menu.append(mbtn('<b>B</b>', () => e.bold = !e.bold, e.bold, 'Bold'), mbtn('<i>I</i>', () => e.italic = !e.italic, e.italic, 'Italic'),
      mbtn('<u>U</u>', () => e.under = !e.under, e.under, 'Underline'), mbtn('⇤', () => e.align = 'left', e.align === 'left', 'Align left'),
      mbtn('↔', () => e.align = 'center', e.align === 'center', 'Centre'), mbtn('⇥', () => e.align = 'right', e.align === 'right', 'Align right'), c);
  } else {
    Object.entries({ square: '▢', portrait: '▯', landscape: '▭', circle: '◯' }).forEach(([k, ic]) =>
      menu.append(mbtn(ic, () => { e.shape = k; e.h = e.w * SH[k]; }, e.shape === k, k[0].toUpperCase() + k.slice(1) + ' shape')));
    menu.append(mbtn('↻', () => e.rot = (e.rot + 90) % 360, false, 'Rotate 90°'));
  }
  menu.append(mbtn('🗑', () => remove(e), false, 'Delete'));
  menu.classList.remove('hidden');
  const r = n.getBoundingClientRect(), w = menu.offsetWidth;
  menu.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px';
  menu.style.top = Math.max(6, r.top - menu.offsetHeight - 10) + 'px';
}
let zoom = 1;
function setZoom(z) { zoom = Math.min(2.5, Math.max(.5, z)); $('#zoomer').style.width = zoom * 100 + '%'; $('#zv').textContent = Math.round(zoom * 100) + '%'; closeMenu(); }
$('#zo').onclick = () => setZoom(zoom - .25); $('#zi').onclick = () => setZoom(zoom + .25); $('#zf').onclick = () => setZoom(1);
$('#rl').onclick = () => {                       // back to the original place, size and turn; keeps text, styles and colours
  S.els.forEach(e => { if (e.home) Object.assign(e, e.home); if (e.type === 'image') e.h = e.w * SH[e.shape]; });
  closeMenu(); commit();
};

hist = [snap()]; draw();
document.fonts.ready.then(drawCard);             // refit text once the fonts have loaded
const hm = $('#howm');                          // How it works popup
$('#how').onclick = () => hm.classList.remove('hidden');
$('#hx').onclick = () => hm.classList.add('hidden');
hm.onclick = e => { if (e.target === hm) hm.classList.add('hidden'); };
addEventListener('keydown', e => { if (e.key === 'Escape') hm.classList.add('hidden'); });

/* ================= receiver: intro, game, failure, reveal, closing ================= */
const N = 20, TILES = 20, FR = ['apple', 'banana', 'grapes', 'strawberry', 'orange', 'cherry', 'watermelon', 'pineapple', 'blueberry', 'pear', 'pomegranate', 'peach'], STEP = 210;
const FIMG = {}; FR.forEach(n => FIMG[n] = Object.assign(new Image(), { src: 'assets/f_' + n + '.png' }));   // your fruit pictures
let D = null, G = {};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const stage = n => ['intro', 'game', 'fail', 'win', 'gone'].forEach(s => $('#' + s).classList.toggle('hidden', s !== n));
async function fade(el, t) { el.style.opacity = 0; await sleep(350); el.textContent = t; el.style.opacity = t ? 1 : 0; }   // text fades out, then in
const say = t => fade($('#say'), t);
function paint(box) {                            // draw the sender's composition (same code as the editor)
  const keep = S.msg; S.msg = D.msg; box.innerHTML = ''; box.style.background = D.bg;
  D.els.forEach(e => box.append(makeEl(e))); S.msg = keep;
  box.querySelectorAll('.el:not(.im)').forEach(fitText);
}
function fitCards() { [['#board', '#gcard'], ['#wbox', '#wcard']].forEach(([w, c]) => { const e = $(w).clientWidth; if (e) $(c).style.transform = `scale(${e / L})`; }); }
['#board', '#wbox'].forEach(s => new ResizeObserver(fitCards).observe($(s)));
const tiles = $('#tiles'); for (let i = 0; i < TILES; i++) tiles.append(document.createElement('i'));

async function loadSurprise(id) {               // returns the surprise, null if expired/unknown, throws if offline
  if (ONLINE) {
    try {
      const r = await api({ action: 'get', id }), d = r.data; d.imgs = {};
      (d.imgIds || []).forEach((k, i) => { if (r.images[i]) d.imgs[k] = r.images[i]; });
      return d;
    } catch (e) { if (e.status === 404) return null; throw e; }
  }
  try { const d = JSON.parse(localStorage.getItem('pk_' + id)); return d && d.exp > Date.now() ? d : null; } catch (e) { return null; }
}
let openId = 0;
async function openSurprise(id) {
  const my = ++openId; show('play'); stage('intro'); $('#masw').style.visibility = 'hidden'; $('#how2').classList.add('hidden');
  $('#say').style.opacity = 1; $('#say').textContent = 'Opening your surprise…';
  try { D = await loadSurprise(id); } catch (e) { if (my === openId) $('#say').textContent = "Couldn't open this surprise. Check your connection and try again."; return; }
  if (my !== openId) return;                     // the person already went somewhere else
  if (!D) return stage('gone');
  D.els = D.els.filter(e => !e.img || D.imgs[e.img]);
  D.els.forEach(e => { if (e.img) e.img = 'r_' + e.img; });
  Object.entries(D.imgs).forEach(([k, v]) => IMG['r_' + k] = { url: v });
  G = { shown: new Set() };         // which tiles are uncovered
  intro();
}
function route() { const m = location.hash.match(/^#\/s\/(.+)$/); m ? openSurprise(m[1]) : show('create'); }
addEventListener('hashchange', route);

/* the snake in the intro: pictures cross-fade into each other and the snake glides closer, nothing snaps */
['s_fall', 's_landed', 's_hello', 's_secret', 's_hehe', 's_feed', 's_oops', 's_wall', 's_free'].forEach(n => new Image().src = 'assets/' + n + '.png');   // preload
let front = $('#mas'), back = $('#mas2');
function act(p, near, anim, cut) {              // swap picture; resolves once the cross-fade has finished
  return new Promise(res => {
    const nx = back, pv = front; let done = false; nx.className = '';
    const go = () => {
      if (done) return; done = true;
      if (cut) [nx, pv].forEach(e => e.style.transition = 'none');   // first picture: no fade
      nx.className = anim || 'enter'; nx.style.opacity = 1; pv.style.opacity = 0; void nx.offsetWidth;
      if (cut) [nx, pv].forEach(e => e.style.transition = '');
      $('#masw').style.visibility = 'visible'; front = nx; back = pv; $('#masw').classList.toggle('near', !!near);
      setTimeout(res, cut ? 0 : 1100);
    };
    nx.onload = go; nx.src = 'assets/' + p + '.png'; if (nx.complete && nx.naturalWidth) go(); setTimeout(go, 4000);
  });
}
$('#masw').addEventListener('animationend', e => { if (e.animationName !== 'idle') e.target.className = 'idle'; });
async function intro() {                         // each step: picture settles first, then the line, then a pause to read it
  $('#masw').style.visibility = 'hidden'; stage('intro'); $('#how2').classList.add('hidden'); await say('');
  act('s_fall', false, 'drop', true); await sleep(2900);                     // falls, bounces, lands
  await act('s_landed'); await sleep(2200);                                  // lies there, dazed
  await act('s_hello'); say('Helloooo! Is that my special visitor? 💕'); await sleep(3400);
  await act('s_secret', true); say(`I've got a secret message from ${D.name || 'a friend'}!`); await sleep(3400);
  await act('s_hehe', true); say("But I'm not giving it away just yet. Hehe!"); await sleep(3200);
  await act('s_feed', true, 'hop'); say("You'll have to feed me some yummy fruits first. Once I'm full, the secret is all yours!"); await sleep(4200);
  $('#how2').classList.remove('hidden');
}
$('#go').onclick = () => { stage('game'); paint($('#gcard')); fitCards(); sizeCv(); run(); };

/* ---------- the snake game ---------- */
function sizeCv() { const c = $('#cv'); c.width = c.height = Math.round($('#board').clientWidth * (devicePixelRatio || 1)); }
function spawn() {                               // a fruit always sits inside a tile that is still hidden
  const open = [...Array(TILES).keys()].filter(t => !G.shown.has(t));
  for (let n = 0; n < 80; n++) {
    const t = open[Math.floor(Math.random() * open.length)], p = { x: t % 5 * 4 + Math.floor(Math.random() * 4), y: Math.floor(t / 5) * 5 + Math.floor(Math.random() * 5), t };
    if (!G.sn.some(s => s.x === p.x && s.y === p.y)) { G.f = FR[Math.floor(Math.random() * FR.length)]; return p; }
  }
  const t = open[0]; G.f = FR[0]; return { x: t % 5 * 4, y: Math.floor(t / 5) * 5, t };
}
function progress() {
  const n = G.shown.size, pct = Math.round(n / TILES * 100);
  tiles.querySelectorAll('i').forEach((t, i) => t.classList.toggle('r', G.shown.has(i)));
  $('#bar i').style.width = pct + '%'; $('#fe').textContent = n + '/' + TILES; $('#rp').textContent = pct + '%';
}
async function countdown() {
  const c = $('#cd'); c.classList.remove('hidden');
  for (const t of ['3', '2', '1', 'GO!']) { c.textContent = t; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; await sleep(700); }
  c.classList.add('hidden');
}
async function run() {
  clearInterval(G.t); G.t = 0; const id = G.id = (G.id || 0) + 1;
  G.sn = [{ x: 6, y: 10 }, { x: 5, y: 10 }, { x: 4, y: 10 }]; G.dir = G.nd = { x: 1, y: 0 }; G.fruit = spawn();
  G.old = null; progress(); drawGame(); await countdown();
  if (id === G.id) G.t = setInterval(tick, STEP);
}
function tick() {                                // constant speed: one step every STEP ms
  G.dir = G.nd; const h = { x: G.sn[0].x + G.dir.x, y: G.sn[0].y + G.dir.y };
  const wall = h.x < 0 || h.y < 0 || h.x >= N || h.y >= N;          // hit the wall, or the snake's own body?
  if (wall || G.sn.slice(0, -1).some(s => s.x === h.x && s.y === h.y)) return lose(wall ? 'wall' : 'self');
  G.old = G.sn.slice(); G.tt = performance.now(); G.sn.unshift(h);
  if (h.x === G.fruit.x && h.y === G.fruit.y) { G.shown.add(G.fruit.t); progress(); if (G.shown.size >= TILES) return win(); G.fruit = spawn(); } else G.sn.pop();   // eating uncovers the tile the fruit was in; otherwise the tail follows
}
function turn(x, y) { if (!(x === -G.dir.x && y === -G.dir.y)) G.nd = { x, y }; }
addEventListener('keydown', e => {
  const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
  if (d && G.t) { e.preventDefault(); turn(d[0], d[1]); }
});
let sw = null;
$('#board').addEventListener('touchstart', e => { sw = e.touches[0]; }, { passive: true });
$('#board').addEventListener('touchend', e => {
  if (!sw || !G.t) return; const t = e.changedTouches[0], dx = t.clientX - sw.clientX, dy = t.clientY - sw.clientY; sw = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  Math.abs(dx) > Math.abs(dy) ? turn(dx > 0 ? 1 : -1, 0) : turn(0, dy > 0 ? 1 : -1);
});
function drawGame(f = 1) {                       // f = how far the snake has moved between two steps (0..1)
  const c = $('#cv'), x = c.getContext('2d'), u = c.width / N; x.clearRect(0, 0, c.width, c.height);
  x.fillStyle = 'rgba(255,255,255,.24)';          // soft checkerboard
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) if ((i + k) % 2) x.fillRect(i * u, k * u, u, u);
  const fx = (G.fruit.x + .5) * u, fy = (G.fruit.y + .5) * u, pl = 1 + Math.sin(performance.now() / 260) * .05, fi = FIMG[G.f];
  if (fi && fi.complete && fi.naturalWidth) {     // the fruit picture with a soft shadow
    const k = Math.min(u * 1.25 * pl / fi.naturalWidth, u * 1.25 * pl / fi.naturalHeight), w = fi.naturalWidth * k, h = fi.naturalHeight * k;
    x.save(); x.shadowColor = 'rgba(40,80,40,.4)'; x.shadowBlur = u * .25; x.shadowOffsetY = u * .08; x.drawImage(fi, fx - w / 2, fy - h / 2, w, h); x.restore();
  }
  const old = G.old || G.sn;                      // each body piece glides from its old cell to its new one
  const P = G.sn.map((s, i) => { const o = old[Math.min(i, old.length - 1)]; return [(o.x + (s.x - o.x) * f + .5) * u, (o.y + (s.y - o.y) * f + .5) * u]; });
  x.lineJoin = x.lineCap = 'round';
  const path = () => { x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); };
  [['#2f6b2f', .98], ['#86cf62', .82], ['#f6ebbd', .3]].forEach(([col, w]) => { path(); x.strokeStyle = col; x.lineWidth = u * w; x.stroke(); });
  const h = P[0], d = G.dir, px = -d.y, py = d.x;
  x.beginPath(); x.arc(h[0], h[1], u * .6, 0, 7); x.fillStyle = '#86cf62'; x.fill(); x.strokeStyle = '#2f6b2f'; x.lineWidth = u * .09; x.stroke();
  [-1, 1].forEach(s => {
    x.beginPath(); x.arc(h[0] - d.x * u * .02 + px * s * u * .36, h[1] - d.y * u * .02 + py * s * u * .36, u * .09, 0, 7); x.fillStyle = 'rgba(255,140,155,.75)'; x.fill();
    x.beginPath(); x.arc(h[0] + d.x * u * .14 + px * s * u * .2, h[1] + d.y * u * .14 + py * s * u * .2, u * .12, 0, 7); x.fillStyle = '#1b1b1b'; x.fill();
    x.beginPath(); x.arc(h[0] + d.x * u * .17 + px * s * u * .22 - u * .03, h[1] + d.y * u * .17 + py * s * u * .22 - u * .03, u * .035, 0, 7); x.fillStyle = '#fff'; x.fill();
  });
}
function gameLoop(now) { if (G.t && G.sn) drawGame(Math.min(1, (now - G.tt) / STEP)); requestAnimationFrame(gameLoop); }
requestAnimationFrame(gameLoop);
$('#pz').onclick = () => { if (!G.t) return; clearInterval(G.t); G.t = 0; $('#pause').classList.remove('hidden'); };
$('#resume').onclick = () => { G.old = null; $('#pause').classList.add('hidden'); G.t = setInterval(tick, STEP); };
$('#restart').onclick = () => { $('#pause').classList.add('hidden'); if (D.diff === 'hard') G.shown.clear(); run(); };

/* ---------- failure ---------- */
async function lose(kind) {
  clearInterval(G.t); G.t = 0; if (D.diff === 'hard') G.shown.clear();   // Hard: progress resets, Easy: tiles stay
  const my = G.lid = (G.lid || 0) + 1, ok = () => my === G.lid;
  stage('fail'); const m = $('#fm'); $('#try').classList.add('hidden'); fade($('#ft'), '');
  m.style.opacity = 0; m.className = ''; m.src = kind === 'wall' ? 'assets/s_wall.png' : 'assets/s_oops.png'; try { await m.decode(); } catch (e) {}
  m.style.opacity = 1; await sleep(1100); if (!ok()) return;                                   // picture is fully there first
  fade($('#ft'), kind === 'wall' ? "Oh dear! I guess I wasn't watching where I was going!" : 'Uh-oh! I think I got myself into a little pickle! 🤭'); await sleep(3400); if (!ok()) return;
  fade($('#ft'), "But your surprise isn't going anywhere. Come on, one more try!"); await sleep(3600); if (!ok()) return;
  fade($('#ft'), ''); m.style.opacity = 0; await sleep(800); if (!ok()) return;               // text and picture fade out together
  m.src = 'assets/s_free.png'; try { await m.decode(); } catch (e) {}
  m.style.opacity = 1; m.className = 'bounce'; await sleep(2200); if (!ok()) return;
  $('#try').classList.remove('hidden');
}
$('#try').onclick = () => { G.lid++; stage('game'); sizeCv(); run(); };

/* ---------- reveal and closing ---------- */
function particles(kind) {                       // confetti bursts from the card's bottom corners; sparkles twinkle over it
  const c = document.createElement('canvas'); c.className = 'cf'; c.width = innerWidth; c.height = innerHeight; document.body.append(c);
  const x = c.getContext('2d'), r = $('#wbox').getBoundingClientRect(), COL = ['#ff8fb1', '#ffd36e', '#9bdc78', '#8ec9ff', '#c9a7ff', '#ffb38a'];
  const P = Array.from({ length: kind === 'confetti' ? 130 : 60 }, (_, i) => kind === 'confetti'
    ? { x: r.left + (i % 2 ? r.width : 0), y: r.bottom - 10, vx: (i % 2 ? -1 : 1) * (2 + Math.random() * 8), vy: -(9 + Math.random() * 13), s: 7 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - .5) * .4, c: COL[i % 6], h: i % 6 === 0 }
    : { x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height, vy: -.25 - Math.random() * .5, s: 7 + Math.random() * 15, t: Math.random() * 6, c: ['#ffd36e', '#fff3b0', '#ffffff'][i % 3] });
  const T0 = performance.now();
  (function f(now) {
    const k = (now - T0) / 1000; x.clearRect(0, 0, c.width, c.height);
    P.forEach(p => {
      x.save(); x.translate(p.x, p.y); x.globalAlpha = Math.max(0, Math.min(1, 4.2 - k)); x.fillStyle = p.c;
      if (kind === 'confetti') {
        p.vy += .38; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.va; x.rotate(p.a); x.scale(1, Math.cos(p.a * 2));
        if (p.h) { x.font = p.s * 2 + 'px serif'; x.textAlign = 'center'; x.fillText('♥', 0, 0); } else x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      } else {
        p.y += p.vy; p.t += .09; const z = p.s * (.55 + .45 * Math.sin(p.t)); x.globalAlpha *= .5 + .5 * Math.sin(p.t);
        x.beginPath(); for (let n = 0; n < 8; n++) { const rr = n % 2 ? z * .25 : z, an = n * Math.PI / 4; x.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } x.fill();
      }
      x.restore();
    });
    k < 4.2 ? requestAnimationFrame(f) : c.remove();
  })(T0);
}
function celebrate(type) {                       // the sender's chosen reveal animation
  if (type === 'envelope') {                      // an envelope opens, then drops away
    const e = document.createElement('div'); e.className = 'env'; e.innerHTML = '<i class="flap"></i><i class="pk">💗</i>'; $('#wbox').append(e);
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('open'))); setTimeout(() => e.remove(), 3600);
  } else particles(type === 'sparkle' ? 'sparkle' : 'confetti');
}
async function win() {
  clearInterval(G.t); G.t = 0; stage('win'); $('#wbox').classList.remove('glow'); paint($('#wcard')); fitCards(); $('#closing').classList.add('hidden');
  $('#wfx').className = 'blur'; $('#wsay').style.opacity = 0;
  await sleep(1200); fade($('#wsay'), "Yep! I'm full! Hehe! Here's the message for you!"); await sleep(3200); $('#wfx').className = 'clear'; $('#wbox').classList.add('glow'); celebrate(D.reveal); await sleep(2800); $('#closing').classList.remove('hidden');
}
['#again2', '#again3'].forEach(s => $(s).onclick = () => { location.hash = '#/'; show('create'); });
if (location.hash.startsWith('#/s/')) route();
