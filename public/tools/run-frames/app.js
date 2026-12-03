/* === v2.3.7088: THE RUN FRAMES PAGE (card ART, part 6) ===
 *
 * The owner: "I still want to redo some of the run frames since some of them
 * are blurry (it came extracted from a grok imagine video)".  This page shows
 * every run frame (public/sprites/player/jog-<dir>.png: 128 x 128 cells, left
 * to right; tables.js, made by tools/art/runframes-sync.mjs, says how many and
 * which facing each also serves mirrored), lets the owner mark the blurry
 * ones, hands each one's picture and prompt, takes ChatGPT's remake back,
 * judges it (judge.js: the bro test page's checks) and shows it in his armour
 * (the steel set's greaves, belt and plate, fitted per frame: the same cell of
 * gear/<slot>/<piece>/jog-<dir>.png) and inside his run.  "Download for the
 * game" packs the frames the owner chose (frames.js checkPack's form) for
 * tools/art/runframes-layin.mjs.
 *
 * Kept in this browser only: the marks, the look and the chosen frames in
 * localStorage, the remade pictures in IndexedDB (`bt-runframes`), every call
 * wrapped (a private window just forgets them).  No layout is read in a
 * frame; the run plays on one requestAnimationFrame loop only while a frame
 * is open.
 */
import { blobToCanvas, keyOut, mk } from '../style/process.js';
import { HD_STYLE, objectBackground } from '../style/bible.js';
import { SKIN_CATALOG, PANTS_CATALOG, SHOES_CATALOG, COPIED as RECOLOUR_COPIED } from '../bro-test/game/tables.js';
import { SHEETS, CELL } from './tables.js';
import { cellOf, sigBytes, blockDown, mendPixels, holdToOutline, lockColours, PACK_KIND, PACK_V } from './frames.js';
import { analyse, compare, doubled, fitOf, recolour, unexplainedCells, BAR, ROLE_NAME } from './judge.js';

const $ = (id) => document.getElementById(id);
const SPR = '../../sprites/player/';
const GEAR_DIR = '../../sprites/gear/';
const KEY = (sheet, i) => `${sheet}:${i}`;
const FACING = {
  south: 'South (towards you)', southwest: 'Southwest', east: 'East (side on)', northeast: 'Northeast', north: 'North (away)',
};
const MIRROR_WORD = { southeast: 'southeast', west: 'west', northwest: 'northwest' };

/* --- kept in this browser --- */
const local = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* not remembered */ } },
};
const store = {
  db: null,
  open() {
    return new Promise((res) => {
      try {
        const r = indexedDB.open('bt-runframes', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('pics');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  },
  put(id, v) { try { if (this.db) this.db.transaction('pics', 'readwrite').objectStore('pics').put(v, id); } catch (e) { /* */ } },
  del(id) { try { if (this.db) this.db.transaction('pics', 'readwrite').objectStore('pics').delete(id); } catch (e) { /* */ } },
  get(id) {
    return new Promise((res) => {
      try {
        if (!this.db) return res(null);
        const r = this.db.transaction('pics').objectStore('pics').get(id);
        r.onsuccess = () => res(r.result || null);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  },
};

const S = {
  dir: local.get('bt-runframes-dir', 'south'),
  look: local.get('bt-runframes-look', 'pixel'),
  marks: new Set(local.get('bt-runframes-marks', [])),
  use: new Set(local.get('bt-runframes-use', [])),
  verdicts: Object.assign(Object.create(null), local.get('bt-runframes-verdicts', {})),
  sheets: Object.create(null),   /* dir -> { meta, frames: [canvas], gear: [[canvas]], crop } */
  tops: null, anchors: null,
  orig: Object.create(null),     /* key -> today's analysis */
  remakes: Object.create(null),  /* key -> { small, an, res, fit, mended, notes, lineUp } */
  blobs: Object.create(null),    /* key -> the picture as chosen (kept in IndexedDB too, for a reload) */
  view: null,                    /* { dir, i } */
  seq: 0,                        /* remakes judged so far (QA waits on it) */
  play: { speed: 4, armour: false, raf: 0, t0: 0 },
};
const saveMarks = () => local.set('bt-runframes-marks', [...S.marks]);
const saveUse = () => local.set('bt-runframes-use', [...S.use]);
const saveVerdicts = () => local.set('bt-runframes-verdicts', S.verdicts);

/* --- pictures --- */
function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('could not load ' + src));
    im.src = src;
  });
}
const ctxOf = (c) => c.getContext('2d', { willReadFrequently: true });
const imgOf = (c) => { const d = ctxOf(c).getImageData(0, 0, c.width, c.height); return { w: c.width, h: c.height, data: d.data }; };
function canvasFrom(img) {
  const c = mk(img.w, img.h);
  const id = new ImageData(new Uint8ClampedArray(img.data.buffer.slice(img.data.byteOffset, img.data.byteOffset + img.data.byteLength)), img.w, img.h);
  ctxOf(c).putImageData(id, 0, 0);
  return c;
}
function cutFrames(im, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = mk(CELL, CELL);
    ctxOf(c).drawImage(im, i * CELL, 0, CELL, CELL, 0, 0, CELL, CELL);
    out.push(c);
  }
  return out;
}

/* the figure's box over every frame of a facing (and its armour), so the
   tiles show him large and every frame of a facing at the same place */
function cropOf(list) {
  let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1;
  for (const c of list) {
    const d = ctxOf(c).getImageData(0, 0, CELL, CELL).data;
    for (let p = 0; p < CELL * CELL; p++) if (d[p * 4 + 3] > 16) { const x = p % CELL, y = (p / CELL) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return { x: 0, y: 0, w: CELL, h: CELL };
  const m = 4;
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(CELL - 1, x1 + m); y1 = Math.min(CELL - 1, y1 + m);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/* a picture drawn large, nearest neighbour (each frame pixel a block) */
function zoomed(src, crop, zoom, bg) {
  const c = mk(crop.w * zoom, crop.h * zoom);
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.imageSmoothingEnabled = false;
  g.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
  return c;
}
function redraw(c, src, crop) {
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = false;
  g.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
}

/* the frame with the steel set over it: greaves, belt, plate (the gear's
   own cell for this frame: each piece is fitted to it) */
function armoured(frame, dirSheets, i) {
  const c = mk(CELL, CELL); const g = c.getContext('2d');
  g.drawImage(frame, 0, 0);
  for (const piece of dirSheets.gear) if (piece[i]) g.drawImage(piece[i], 0, 0);
  return c;
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const pic = (canvas, label, cls) => { const b = el('div', 'pic' + (cls ? ' ' + cls : '')); b.append(canvas); if (label) b.append(el('span', null, label)); return b; };
const pct = (x, dp = 0) => (100 * x).toFixed(dp) + '%';
const pf = (ok) => (ok ? '<span class="p">pass</span>' : '<span class="f">fail</span>');
const li = (ul, html) => { const l = el('li'); l.innerHTML = html; ul.append(l); };

function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 3500);
}

/* --- the prompts: the bro test page's words, for one run frame --- */
/* bible.js HD_STYLE's grid sentences, found as the bro test page finds them */
const bibleSentence = (start) => (HD_STYLE.match(/[^.]+[.:][^.]*?\./g) || []).map((s) => s.trim()).find((s) => s.startsWith(start)) || '';
const GRID_WORDS = [bibleSentence('BroTown HD pixel art'), bibleSentence('Every pixel is a hard-edged square')].filter(Boolean).join(' ');
/* his colours: the bro test page's item 5, word for word (measured on his
   sheets there: docs/plan/census/ART-brotest.md) */
const COLOURS = '5. His colours, because the game recolours by them: SKIN a warm orange tan: middle tone #C68048 (the game\'s reference tan is #CD864B), lit #D58B4D, shadow #A66E3C, deepest shadow #6B4628. Always clearly orange: red well above green, green above blue; never pink, grey, yellow or pale. TROUSERS olive green: middle #66724E, lit #787843, shadow #5F6037, deepest #232413; green at least as strong as red, never blue or grey. BOOTS a dark neutral grey: lit #4C4C4C, middle #464646, shadow #2F2E2E, deepest #151415, with no colour cast. Shade each one by making that colour lighter or darker, never by changing its hue.';
const FACING_WORDS = {
  south: 'running towards the viewer, down the screen',
  southwest: 'running down the screen and to the left, half towards the viewer',
  east: 'running to the right, seen side on',
  northeast: 'running up the screen and to the right, half away from the viewer',
  north: 'running away from the viewer, up the screen, his back to us',
};
function keepWords(meta, i) {
  return [
    `Attached is one frame of the running animation of the player character in my game, BroTown, a 2D action RPG: ${FACING_WORDS[meta.dir]}, frame ${i + 1} of the ${meta.frames} in his run. It is the exact frame the game uses, 128 x 128 pixels, blown up eight times to 1024 x 1024 (every pixel an 8 x 8 block) on flat magenta. It was cut out of a video, so it is BLURRY.`,
    'Make it SHARP: the same picture, cleaned up, and nothing else changes. The frames before and after it are not being redrawn, armour is drawn over him at exactly this outline, and the game recolours his skin, trousers and boots by their colours, so these must stay exactly as they are:',
    '1. The canvas: one square picture, 1024 x 1024, with him in exactly the same place and at exactly the same size as in the attached picture. The top of his head, his hands and the soles of his boots land on the same spots. Do not centre him again, zoom in or add space.',
    '2. The pose: exactly this moment of his stride. Every arm, hand, leg and boot exactly where it is and at the same angle. Do not straighten, tidy or change the pose.',
    '3. His outline: the same silhouette, pixel for pixel, with a crisp near-black outline round him. Do not make him taller, shorter, wider, slimmer or more muscular, and do not change the size or shape of his head.',
    '4. His face, where it shows: the eyes, brows, nose and mouth in the same places and the same sizes.',
    COLOURS,
    '6. Nothing added: no shirt, hair, hat, jewellery, tattoo or weapon, no ground, no shadow under him, no motion lines, speed lines or blur, no text, letters or labels. One figure only.',
  ];
}
const BACKGROUND = objectBackground('magenta');
function promptFor(meta, i, look) {
  const style = look === 'painted'
    ? 'The style: digitally painted, a crisp, high-definition hand-painted 2D game character with a pixel-art feel: clean, confident shapes with sharp edges (his outline stays a hard edge, never soft or blurred), painted shading in 3 to 5 clear steps for each colour using the colours above, small crisp highlights, soft even daylight from the upper left. It must still read clearly when shrunk small on a phone: no fine noise, no blur, no glow, no texture brushes. The only change is sharpness and quality, all inside the same outline.'
    : `The style: ${GRID_WORDS} Each colour shaded in 3 to 5 flat tones, in clusters of pixels rather than single stray ones, using the colours above. The only change is sharpness: every edge hard, every smear and blur gone, drawn on the same 8 x 8 grid so each block is one solid colour.`;
  return [...keepWords(meta, i), style, BACKGROUND].join('\n\n');
}

async function copyText(ta) {
  try { await navigator.clipboard.writeText(ta.value); toast('Prompt copied. Paste it into the ChatGPT chat.'); return; } catch (e) { /* fall through */ }
  try {
    ta.removeAttribute('readonly'); ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy'); ta.setAttribute('readonly', '');
    toast(ok ? 'Prompt copied. Paste it into the ChatGPT chat.' : 'Copy did not work here: press and hold the prompt to copy it.');
  } catch (e) { toast('Copy did not work here: press and hold the prompt to copy it.'); }
}

async function shareBlob(blob, name, type) {
  const file = new File([blob], name, { type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  /* no share sheet: a download (Safari puts it in Files), or the picture by itself to press and hold */
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/* --- the page: directions, the grid, the list --- */
function metaOf(dir) { return SHEETS.find((s) => s.dir === dir); }

function buildDirs() {
  const seg = $('dirSeg');
  seg.textContent = '';
  for (const m of SHEETS) {
    const b = el('button', 'btn' + (m.dir === S.dir ? ' sel' : ''), `${FACING[m.dir].replace(/ \(.*/, '')} ${m.frames}`);
    b.type = 'button';
    b.addEventListener('click', () => { S.dir = m.dir; local.set('bt-runframes-dir', S.dir); buildDirs(); buildGrid(); });
    seg.append(b);
  }
  const m = metaOf(S.dir);
  $('dirNote').textContent = `${FACING[m.dir]}: ${m.frames} frames, played in order, ${(m.cycleMs / 1000).toFixed(2)} s a loop at a walk.` + (m.mirror ? ` The same pictures, flipped, are his run ${MIRROR_WORD[m.mirror]}: a remake here fixes both.` : '');
}

function badges(key) {
  const out = [];
  if (S.marks.has(key)) out.push(['blur', 'blurry']);
  const v = S.verdicts[key];
  if (S.use.has(key)) out.push(['use', 'for the game']);
  else if (v === 'pass') out.push(['pass', 'remake passes']);
  else if (v === 'fail') out.push(['fail', 'remake fails']);
  return out;
}
function labelInto(lab, meta, i) {
  const key = KEY(meta.sheet, i);
  lab.innerHTML = `<b>${i + 1}</b> of ${meta.frames}`;
  for (const [cls, t] of badges(key)) lab.append(' ', el('span', 'badge ' + cls, t));
}

function shownFrame(meta, i) {
  const key = KEY(meta.sheet, i);
  const r = S.remakes[key];
  return r && S.use.has(key) ? r.small : S.sheets[meta.dir].frames[i];
}

function buildGrid() {
  const host = $('grid');
  host.textContent = '';
  const meta = metaOf(S.dir), D = S.sheets[S.dir];
  for (let i = 0; i < meta.frames; i++) {
    const key = KEY(meta.sheet, i);
    const tile = el('div', 'tile' + (S.marks.has(key) ? ' marked' : ''));
    tile.id = 'tile-' + key;
    const c = zoomed(D.frames[i], D.crop, 4);
    c.setAttribute('aria-label', `Frame ${i + 1}: tap to mark it blurry`);
    c.addEventListener('click', () => { toggleMark(key); });
    const bar = el('div', 'tbar');
    const lab = el('span', 'lab');
    labelInto(lab, meta, i);
    const open = el('button', 'btn', 'Look closer'); open.type = 'button';
    open.addEventListener('click', () => openViewer(S.dir, i));
    bar.append(lab, open);
    tile.append(c, bar);
    host.append(tile);
  }
}

function refreshTile(key) {
  const [sheet, si] = key.split(':');
  const meta = SHEETS.find((s) => s.sheet === sheet);
  const t = $('tile-' + key);
  if (!t || !meta) return;
  t.classList.toggle('marked', S.marks.has(key));
  labelInto(t.querySelector('.lab'), meta, +si);
}

function toggleMark(key) {
  if (S.marks.has(key)) S.marks.delete(key); else S.marks.add(key);
  saveMarks();
  refreshTile(key);
  buildList();
  if (S.view) renderViewerHead();
}

function listKeys() {
  const keys = new Set([...S.marks, ...S.use, ...Object.keys(S.verdicts)]);
  const order = (k) => { const [sheet, i] = k.split(':'); return SHEETS.findIndex((s) => s.sheet === sheet) * 1000 + (+i); };
  return [...keys].filter((k) => SHEETS.some((s) => s.sheet === k.split(':')[0])).sort((a, b) => order(a) - order(b));
}

function buildList() {
  const host = $('list');
  host.textContent = '';
  const keys = listKeys();
  $('listNote').textContent = keys.length ? `${S.marks.size} marked blurry. Open one to remake it.` : 'No frames marked yet.';
  for (const key of keys) {
    const [sheet, si] = key.split(':'); const i = +si;
    const meta = SHEETS.find((s) => s.sheet === sheet), D = S.sheets[meta.dir];
    const row = el('div', 'item');
    row.append(zoomed(D.frames[i], D.crop, 1));
    const what = el('div', 'what');
    what.innerHTML = `<b>${FACING[meta.dir].replace(/ \(.*/, '')}</b>, frame ${i + 1}`;
    for (const [cls, t] of badges(key)) what.append(' ', el('span', 'badge ' + cls, t));
    if (!S.verdicts[key]) what.append(el('div', 'mut', 'No remake yet.'));
    const b = el('button', 'btn small', 'Open'); b.type = 'button';
    b.addEventListener('click', () => openViewer(meta.dir, i));
    row.append(what, b);
    host.append(row);
  }
  const n = S.use.size;
  $('readyLine').textContent = n ? `${n} remade frame${n === 1 ? '' : 's'} chosen for the game.` : 'No remakes chosen yet.';
  $('download').disabled = !n;
}

/* --- one frame, open --- */
function renderViewerHead() {
  const { dir, i } = S.view;
  const meta = metaOf(dir), key = KEY(meta.sheet, i);
  $('vTitle').innerHTML = '';
  $('vTitle').append(`${FACING[dir]}: frame ${i + 1} of ${meta.frames}`);
  const small = el('small', null, (meta.mirror ? `Also his run ${MIRROR_WORD[meta.mirror]}, flipped. ` : '') + (S.marks.has(key) ? 'Marked blurry.' : 'Not marked.'));
  $('vTitle').append(small);
  const mb = $('vMark');
  if (mb) { mb.textContent = S.marks.has(key) ? 'Marked blurry (tap to unmark)' : 'Mark it blurry'; mb.classList.toggle('on', S.marks.has(key)); }
}

function openViewer(dir, i) {
  S.view = { dir, i };
  $('viewer').hidden = false;
  document.body.classList.add('locked');
  $('viewer').scrollTop = 0;
  renderViewer();
}
function closeViewer() {
  S.view = null;
  stopPlay();
  $('viewer').hidden = true;
  document.body.classList.remove('locked');
  $('vBody').textContent = '';
  buildGrid();
  buildList();
}

function renderViewer() {
  const { dir, i } = S.view;
  const meta = metaOf(dir), D = S.sheets[dir], key = KEY(meta.sheet, i);
  const n = meta.frames, prev = (i + n - 1) % n, next = (i + 1) % n;
  const body = $('vBody');
  body.textContent = '';
  stopPlay();
  renderViewerHead();

  /* look */
  const big = el('div', 'big');
  big.append(zoomed(D.frames[i], D.crop, 6));
  body.append(big);
  const nav = el('div', 'row');
  const bp = el('button', 'btn small', 'Before'); bp.type = 'button'; bp.addEventListener('click', () => openViewer(dir, prev));
  const mk1 = el('button', 'btn small', ''); mk1.type = 'button'; mk1.id = 'vMark'; mk1.style.flex = '1';
  mk1.addEventListener('click', () => toggleMark(key));
  const bn = el('button', 'btn small', 'After'); bn.type = 'button'; bn.addEventListener('click', () => openViewer(dir, next));
  nav.append(bp, mk1, bn);
  body.append(nav);
  renderViewerHead();

  body.append(el('h3', null, 'Beside the frames before and after it'));
  const trio = el('div', 'trio');
  trio.append(pic(zoomed(D.frames[prev], D.crop, 3), `${prev + 1} before`), pic(zoomed(D.frames[i], D.crop, 3), `${i + 1} this one`, 'here'), pic(zoomed(D.frames[next], D.crop, 3), `${next + 1} after`));
  body.append(trio);
  body.append(el('p', 'mut', 'Blur shows against the sharp ones: compare the outline and the face with its neighbours.'));

  /* the run, played */
  body.append(el('h3', null, 'In his run'));
  const playHost = el('div'); playHost.id = 'vPlay';
  body.append(playHost);
  const speed = el('div', 'seg');
  for (const [k, t] of [[8, 'Very slow'], [4, 'Slow'], [1, 'Real speed']]) {
    const b = el('button', 'btn' + (S.play.speed === k ? ' sel' : ''), t); b.type = 'button';
    b.addEventListener('click', () => { S.play.speed = k; for (const x of speed.children) x.classList.toggle('sel', x === b); });
    speed.append(b);
  }
  const arm = el('button', 'btn' + (S.play.armour ? ' sel' : ''), 'In armour'); arm.type = 'button';
  arm.addEventListener('click', () => { S.play.armour = !S.play.armour; arm.classList.toggle('sel', S.play.armour); });
  speed.append(arm);
  body.append(speed);
  body.append(el('p', 'mut', 'A brass edge shows while this frame is on screen.'));

  /* remake it */
  body.append(el('h3', null, 'Remake it'));
  const st = el('ol', 'steps');
  st.innerHTML = '<li>Start a <b>new chat</b> in ChatGPT and attach <b>this frame\'s picture</b> (save it with the button).</li><li>Press <b>Copy</b> under a prompt, paste it into the chat and send.</li><li>Save ChatGPT\'s picture to Photos, then <b>Load the remade picture</b>.</li>';
  body.append(st);
  const prevC = zoomed(D.frames[i], { x: 0, y: 0, w: CELL, h: CELL }, 8, '#FF00FF');
  const thumb = el('div', 'pic');
  prevC.style.maxWidth = '160px';
  thumb.append(prevC, el('span', null, 'Eight times bigger, on flat magenta (each pixel an 8 x 8 block, none changed)'));
  body.append(thumb);
  const r1 = el('div', 'row');
  const save = el('button', 'btn brass', "Save this frame's picture"); save.type = 'button';
  save.addEventListener('click', async () => {
    const blob = await new Promise((r) => prevC.toBlob(r, 'image/png'));
    await shareBlob(blob, `bro-run-${dir}-frame${String(i + 1).padStart(2, '0')}-x8-magenta.png`, 'image/png');
  });
  r1.append(save);
  body.append(r1);
  const looks = S.look === 'painted' ? ['painted', 'pixel'] : ['pixel', 'painted'];
  for (const look of looks) {
    const title = look === 'pixel' ? 'HD pixel art (keeps him as today)' : 'Digitally painted (not decided yet)';
    body.append(el('h3', null, title));
    const det = el('details');
    const ta = el('textarea'); ta.readOnly = true; ta.value = promptFor(meta, i, look); ta.dataset.look = look;
    det.append(el('summary', null, 'Read the prompt'), ta);
    const b = el('button', 'btn' + (look === looks[0] ? ' brass' : ''), 'Copy the prompt'); b.type = 'button';
    b.addEventListener('click', () => copyText(ta));
    const row = el('div', 'row'); row.append(b);
    body.append(det, row);
  }
  const r2 = el('div', 'row');
  const lab = el('label', 'btn brass', 'Load the remade picture');
  const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
  inp.addEventListener('change', () => { if (inp.files && inp.files[0]) choose(key, inp.files[0]); inp.value = ''; });
  lab.append(inp);
  r2.append(lab);
  body.append(r2);
  const stat = el('p', 'status', 'No remake loaded yet.'); stat.id = 'vStat';
  body.append(stat);
  const vh = el('div'); vh.id = 'vVerdict';
  body.append(vh);

  startPlay();
  /* a remake kept from before */
  if (S.remakes[key]) renderVerdict(key);
  else if (S.verdicts[key]) store.get(key).then((v) => { if (v) S.blobs[key] = v.blob; if (v && S.view && KEY(metaOf(S.view.dir).sheet, S.view.i) === key) process(key, v.blob, !!v.lineUp).catch(() => { $('vStat').textContent = 'The picture kept here could not be read: load it again.'; }); });
}

/* --- the run, played: today's, and with the remake in its place --- */
function playFrames(meta, withRemake) {
  const D = S.sheets[meta.dir];
  return D.frames.map((f, k) => {
    const key = KEY(meta.sheet, k);
    const r = S.remakes[key];
    const use = withRemake ? (k === S.view.i && r) || (r && S.use.has(key)) : false;
    const src = use ? r.small : f;
    return { src, arm: null, k };
  });
}
function startPlay() {
  const host = $('vPlay');
  if (!host || !S.view) return;
  host.textContent = '';
  const meta = metaOf(S.view.dir), D = S.sheets[meta.dir];
  const key = KEY(meta.sheet, S.view.i);
  const has = !!S.remakes[key];
  const lanes = has ? [['Today', false], ['With the remake', true]] : [['Today', false]];
  const grid = el('div', has ? 'pair' : 'pair');
  const runs = lanes.map(([label, withR]) => {
    const c = mk(D.crop.w * 4, D.crop.h * 4);
    const p = pic(c, label);
    grid.append(p);
    return { c, p, frames: playFrames(meta, withR) };
  });
  host.append(grid);
  let last = -1, lastArm = null;
  S.play.t0 = performance.now();
  const tick = (now) => {
    if (!S.view) return;
    const per = (meta.cycleMs * S.play.speed) / meta.frames;
    /* a frame's clock can read a moment before t0 (requestAnimationFrame
       stamps the frame's start), so never below 0 */
    const k = Math.floor(Math.max(0, now - S.play.t0) / per) % meta.frames;
    if (k !== last || lastArm !== S.play.armour) {
      for (const r of runs) {
        const f = r.frames[k];
        let src = f.src;
        if (S.play.armour) { if (!f.arm) f.arm = armoured(f.src, D, k); src = f.arm; }
        redraw(r.c, src, D.crop);
        r.p.classList.toggle('here', k === S.view.i);
      }
      last = k; lastArm = S.play.armour;
    }
    S.play.raf = requestAnimationFrame(tick);
  };
  S.play.raf = requestAnimationFrame(tick);
}
function stopPlay() { if (S.play.raf) cancelAnimationFrame(S.play.raf); S.play.raf = 0; }

/* --- a remade picture: cut out, brought to the frame, judged --- */
function todayOf(meta, i) {
  const key = KEY(meta.sheet, i);
  if (!S.orig[key]) S.orig[key] = analyse(doubled(S.sheets[meta.dir].frames[i]), meta.eyes[i]);
  return S.orig[key];
}

function squareOf(c) {
  if (Math.abs(c.width - c.height) <= 2) return { c, note: null };
  const s = Math.min(c.width, c.height);
  const sq = mk(s, s);
  sq.getContext('2d').drawImage(c, (c.width - s) / 2, (c.height - s) / 2, s, s, 0, 0, s, s);
  return { c: sq, note: `Your picture was ${c.width} x ${c.height}, not square: its middle square was used.` };
}

/* a 128 frame pixel's role, read off its doubled analysis (the top-left of its 2 x 2) */
const roleReader = (an) => (p) => an.roles.role[(((p / CELL) | 0) * 2) * 256 + (p % CELL) * 2];
/* the colours today's run sheet of this facing uses, by role (kept, skin,
   trousers, boots, iris), made once a facing */
function runPalettes(meta) {
  const D = S.sheets[meta.dir];
  if (D.palettes) return D.palettes;
  const sets = [new Set(), new Set(), new Set(), new Set(), new Set()];
  for (let k = 0; k < meta.frames; k++) {
    const an = todayOf(meta, k), roleAt = roleReader(an);
    const d = imgOf(D.frames[k]).data;
    for (let p = 0; p < CELL * CELL; p++) {
      if (d[p * 4 + 3] < 255) continue;
      const r = roleAt(p);
      if (r >= 0 && r <= 4) sets[r].add((d[p * 4] << 16) | (d[p * 4 + 1] << 8) | d[p * 4 + 2]);
    }
  }
  D.palettes = sets.map((x) => [...x]);
  return D.palettes;
}

async function process(key, blob, lineUp) {
  const [sheet, si] = key.split(':'); const i = +si;
  const meta = SHEETS.find((s) => s.sheet === sheet);
  const stat = $('vStat');
  if (stat) stat.textContent = 'Cutting it out and checking it...';
  await new Promise((r) => setTimeout(r, 30));
  const c = await blobToCanvas(blob, 2048);
  const keyed = keyOut(c);
  const { c: sq, note } = squareOf(keyed.canvas);
  const notes = [];
  if (note) notes.push(note);
  if (!keyed.keyed) notes.push('Its background was already see-through: nothing was cut away.');
  const mode = S.look === 'painted' ? 'smooth' : 'majority';
  const o = todayOf(meta, i);
  const crown = S.tops[`${sheet}-${i}`] || null;
  let src = imgOf(sq);
  let small = blockDown(src, CELL, CELL, mode);
  let an = analyse(doubled(canvasFrom(small)), meta.eyes[i], o);
  if (!an.head) {
    if (stat) stat.textContent = 'Nothing was left after the background was cut away: is he on one flat magenta background?';
    return null;
  }
  const fit = fitOf(an, o);
  if (lineUp && fit) {
    /* the fit, applied to the big picture before it is brought down, so the
       frame stays as crisp as without it */
    const k = sq.width / 256;
    const moved = mk(sq.width, sq.height); const g = moved.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.setTransform(fit.s, 0, 0, fit.s, fit.tx * k, fit.ty * k);
    g.drawImage(sq, 0, 0);
    src = imgOf(moved);
    small = blockDown(src, CELL, CELL, mode);
    an = analyse(doubled(canvasFrom(small)), meta.eyes[i], o);
    notes.push(`Lined up by the page: moved ${fit.dx} px across and ${fit.dy} px down, at ${Math.round(fit.s * 100)}% of its size.`);
  }
  /* pixels the recolour cannot read take a neighbour's colour (role-bake
     fails a sheet on one) */
  const mend = (img) => {
    let n = 0, a = analyse(doubled(canvasFrom(img)), meta.eyes[i], o);
    for (let pass = 0; pass < 4; pass++) {
      const { bad, n: nb } = unexplainedCells(a);
      if (!nb) break;
      const m = mendPixels(img, bad);
      if (!m) break;
      n += m;
      a = analyse(doubled(canvasFrom(img)), meta.eyes[i], o);
    }
    return { an: a, n };
  };
  let mm = mend(small);
  an = mm.an;
  let mended = mm.n;
  const res = compare(o, an, crown);
  /* a remake whose shape passed is HELD to today's outline (frames.js
     holdToOutline, ART 4's rule): what goes in the game keeps his armour's,
     his layers' and his hats' fit exactly.  The verdict above judged the
     remake as it came; the recolour is checked again on the held frame */
  let out = small, held = null, unexplained = an.roles.unexplained;
  let locked = null;
  if (res.a.pass) {
    held = holdToOutline(small, imgOf(S.sheets[meta.dir].frames[i]));
    mm = mend(held.img);
    out = held.img; mended += mm.n; unexplained = mm.an.roles.unexplained;
    notes.push(`Held to today's outline, so his armour and hats fit exactly as today: ${held.filled} edge pixel${held.filled === 1 ? '' : 's'} filled from the remake, ${held.dropped} dropped (${held.farthest} px at most).`);
    /* his colours locked to the ones his run already uses, role by role
       (frames.js lockColours), so the recolour treats him as the frames
       beside him; then read once more */
    const roleAt = roleReader(mm.an);
    locked = lockColours(out, roleAt, runPalettes(meta));
    mm = mend(out);
    mended += mm.n; unexplained = mm.an.roles.unexplained;
    notes.push(`His colours locked to the ones his ${meta.dir} run already uses, skin to skin, trousers to trousers, boots to boots: ${locked.changed} pixel${locked.changed === 1 ? '' : 's'} moved to the nearest of them (on average ${locked.shift.toFixed(1)} of 441), ${locked.colours} colours in all.`);
  }
  if (mended) notes.push(`${mended} pixel${mended === 1 ? '' : 's'} the game's recolour could not read took the colour of the pixel beside ${mended === 1 ? 'it' : 'them'}.`);
  const smallC = canvasFrom(out);
  S.remakes[key] = { small: smallC, raw: canvasFrom(small), an, res, fit, lineUp: !!lineUp, notes, mended, unexplained, held: held && { filled: held.filled, dropped: held.dropped, farthest: held.farthest }, locked };
  S.verdicts[key] = res.pass && !unexplained ? 'pass' : 'fail';
  if (S.verdicts[key] !== 'pass' && S.use.has(key)) { S.use.delete(key); saveUse(); }
  saveVerdicts();
  S.seq++;
  if (S.view && KEY(metaOf(S.view.dir).sheet, S.view.i) === key) { renderVerdict(key); startPlay(); }
  return S.remakes[key];
}

async function choose(key, file) {
  S.blobs[key] = file;
  store.put(key, { blob: file, lineUp: false });
  try { await process(key, file, false); } catch (e) {
    const s = $('vStat'); if (s) s.textContent = 'That picture could not be read here. Try saving it to Photos again.';
  }
  buildList();
}

async function lineUp(key) {
  const blob = S.blobs[key] || ((await store.get(key)) || {}).blob;
  if (!blob) { const s = $('vStat'); if (s) s.textContent = 'The picture is not kept here any more: load it again.'; return; }
  S.blobs[key] = blob;
  store.put(key, { blob, lineUp: true });
  try { await process(key, blob, true); } catch (e) { const s = $('vStat'); if (s) s.textContent = 'Lining it up did not work: ' + (e && e.message ? e.message : e); }
  buildList();
}

function removeRemake(key) {
  delete S.remakes[key]; delete S.verdicts[key]; delete S.blobs[key];
  S.use.delete(key);
  store.del(key);
  saveUse(); saveVerdicts();
  renderViewer();
  buildList();
}

/* how much of him now shows past the armour where today's frame did not */
function pokeOut(today, remake, D, i) {
  const gearA = new Uint8Array(CELL * CELL);
  for (const piece of D.gear) {
    if (!piece[i]) continue;
    const d = ctxOf(piece[i]).getImageData(0, 0, CELL, CELL).data;
    for (let p = 0; p < CELL * CELL; p++) if (d[p * 4 + 3] > 16) gearA[p] = 1;
  }
  const a = ctxOf(today).getImageData(0, 0, CELL, CELL).data, b = ctxOf(remake).getImageData(0, 0, CELL, CELL).data;
  let out = 0, gone = 0;
  for (let p = 0; p < CELL * CELL; p++) {
    if (gearA[p]) continue;
    const x = a[p * 4 + 3] > 32, y = b[p * 4 + 3] > 32;
    if (y && !x) out++;
    if (x && !y) gone++;
  }
  return { out, gone };
}

function differencePicture(o, r) {
  const F = 256;
  const c = mk(F, F); const g = c.getContext('2d');
  const id = g.createImageData(F, F); const d = id.data;
  for (let p = 0; p < F * F; p++) {
    const a = o.m[p], b = r.m[p], i = p * 4;
    let col = null;
    if (a && b) col = (o.edge[p] || r.edge[p]) ? [200, 200, 200] : [92, 98, 96];
    else if (a) col = [255, 77, 77];
    else if (b) col = [56, 217, 245];
    if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; }
  }
  g.putImageData(id, 0, 0);
  const half = mk(CELL, CELL); const h = half.getContext('2d');
  h.imageSmoothingEnabled = false; h.drawImage(c, 0, 0, CELL, CELL);
  return half;
}

const tgt = (cat, id) => { const e = cat.find((x) => x.id === id); return e ? e.target : null; };

function renderVerdict(key) {
  const host = $('vVerdict');
  if (!host) return;
  const R = S.remakes[key];
  const [sheet, si] = key.split(':'); const i = +si;
  const meta = SHEETS.find((s) => s.sheet === sheet), D = S.sheets[meta.dir];
  const o = todayOf(meta, i), res = R.res;
  host.textContent = '';
  const ok = res.pass && !R.unexplained;
  $('vStat').textContent = ok ? 'It passes. The verdict is below. It stays on this phone.' : 'It does not pass yet. The verdict is below.';
  for (const n of R.notes) host.append(el('p', 'mut', n));
  const v = el('div', 'verdict ' + (ok ? 'ok' : 'bad'));
  if (ok) {
    v.textContent = 'This remake would work.';
    v.append(el('small', null, `Head within ${res.a.headMax} px, feet within ${res.a.feetMax} px, ${pct(res.a.outline.share)} of the outline in place; skin ${pct(res.b.dice[1])}, trousers ${pct(res.b.dice[2])}, boots ${pct(res.b.dice[3])} recolour the same. Look at him in his armour and in his run below before you use it.`));
  } else {
    v.textContent = 'It would not, because:';
    const ul = el('ul');
    for (const w of res.why) ul.append(el('li', null, w));
    if (R.unexplained && !res.why.some((w) => /recolour's rules/.test(w))) ul.append(el('li', null, `${R.unexplained} of his pixels change colour in a way the recolour's rules do not expect (the game's bake refuses any)`));
    v.append(ul);
    if (!res.a.pass && R.fit && !R.lineUp) v.append(el('small', null, `Where he stands on the picture may be all that is off: the page can move him ${R.fit.dx} px across and ${R.fit.dy} px down at ${Math.round(R.fit.s * 100)}% of his size to line him up (the button below).`));
  }
  host.append(v);
  const acts = el('div', 'row');
  if (ok) {
    const u = el('button', 'btn ' + (S.use.has(key) ? 'on' : 'brass'), S.use.has(key) ? 'Used for the game (tap to undo)' : 'Use this one for the game'); u.type = 'button';
    u.addEventListener('click', () => { if (S.use.has(key)) S.use.delete(key); else S.use.add(key); saveUse(); renderVerdict(key); buildList(); startPlay(); });
    acts.append(u);
  }
  if (!res.a.pass && R.fit && !R.lineUp) {
    const l = el('button', 'btn brass', 'Line him up'); l.type = 'button';
    l.addEventListener('click', () => lineUp(key));
    acts.append(l);
  }
  const rm = el('button', 'btn', 'Remove the remake'); rm.type = 'button';
  rm.addEventListener('click', () => removeRemake(key));
  acts.append(rm);
  host.append(acts);

  /* (a) */
  host.append(el('h3', null, '(a) Does he line up?'));
  const pa = el('div', 'trio');
  pa.append(pic(zoomed(D.frames[i], D.crop, 3), 'Today'), pic(zoomed(R.raw, D.crop, 3), 'Remake'), pic(zoomed(differencePicture(o, R.an), D.crop, 3), 'Difference'));
  host.append(pa);
  const key2 = el('p', 'key');
  key2.innerHTML = 'Difference: <span class="sw" style="background:#ff4d4d"></span>only today\'s <span class="sw" style="background:#38d9f5"></span>only the remake <span class="sw" style="background:#5c6260"></span>both';
  host.append(key2);
  const ua = el('ul', 'nums');
  const mv = (x) => (x ? Object.entries(x).map(([k, n]) => `${k} ${n > 0 ? '+' : ''}${n}`).join(', ') : 'not found');
  li(ua, `Head (as the game finds it, ${o.head ? `${o.head.width} x ${o.head.height}` : '?'} px of the 256 frame): moved ${mv(res.a.head)}. ${pf(res.a.headMax <= BAR.headPx)} (bar: ${BAR.headPx} px, one pixel of the sheet)`);
  li(ua, `Feet: moved ${mv(res.a.feet)}. ${pf(res.a.feetMax <= BAR.feetPx)} (bar: ${BAR.feetPx} px)`);
  li(ua, `Outline: ${pct(res.a.outline.share)} within ${BAR.outlineNear} px of today's. ${pf(res.a.outline.share >= BAR.outlineShare)} (bar: ${pct(BAR.outlineShare)})`);
  li(ua, `Where hats and hair are pinned: ${res.c.cOff} px further off than today's head. ${pf(res.c.pass)} (bar: ${BAR.headPx} px; head ${res.c.dW > 0 ? '+' : ''}${res.c.dW} px wider, bar ${BAR.widthPx})`);
  host.append(ua);

  /* (b) */
  host.append(el('h3', null, '(b) Does he still recolour?'));
  const eyes = meta.eyes[i];
  const looks = [['as drawn', {}], ['pale', { 1: tgt(SKIN_CATALOG, 'pale') }], ['ebony', { 1: tgt(SKIN_CATALOG, 'ebony') }],
    ['red / white', { 2: tgt(PANTS_CATALOG, 'red'), 3: tgt(SHOES_CATALOG, 'white') }]];
  for (const [lab, src] of [['Today', D.frames[i]], ['Remake', R.small]]) {
    host.append(el('div', 'rowlab', lab));
    const row = el('div', 'four');
    const dbl = doubled(src);
    for (const [name, T] of looks) {
      const rc = recolour(dbl, T, eyes);
      const half = mk(CELL, CELL); const h = half.getContext('2d'); h.imageSmoothingEnabled = false; h.drawImage(rc, 0, 0, CELL, CELL);
      row.append(pic(zoomed(half, D.crop, 2), name));
    }
    host.append(row);
  }
  const ub = el('ul', 'nums');
  for (const k of [1, 2, 3]) li(ub, `${ROLE_NAME[k][0].toUpperCase() + ROLE_NAME[k].slice(1)}: ${pct(res.b.dice[k])} of the same pixels recolour as ${ROLE_NAME[k]}. ${pf(res.b.dice[k] >= BAR.roleMatch)} (bar: ${pct(BAR.roleMatch)})`);
  li(ub, res.b.eyeCheck ? `Eyes: ${pct(res.b.irisShare)} of what the eye-colour picker paints lands on his pupils. ${pf(res.b.irisShare >= BAR.irisOnPupil)} (bar: ${pct(BAR.irisOnPupil)})` : 'Eyes: the game paints no eye colour on this frame (his eyes do not show), so there is nothing to check.');
  li(ub, `Pixels the recolour cannot read: ${R.unexplained}. ${pf(!R.unexplained)} (the game's bake refuses any)`);
  host.append(ub);

  /* (c) the armour */
  host.append(el('h3', null, '(c) Does his armour still fit?'));
  host.append(el('p', 'mut', 'The steel greaves, belt and chest plate are drawn to fit each frame exactly as it is today. Here they are over today\'s frame and over the remake: look at the edges, the neck and the boots.'));
  const pc = el('div', 'pair');
  pc.append(pic(zoomed(armoured(D.frames[i], D, i), D.crop, 4), 'Today, in armour'), pic(zoomed(armoured(R.small, D, i), D.crop, 4), 'Remake, in armour'));
  host.append(pc);
  const po = pokeOut(D.frames[i], R.raw, D, i);
  const uc = el('ul', 'nums');
  li(uc, po.out || po.gone
    ? `As ChatGPT drew it, ${po.out} pixel${po.out === 1 ? '' : 's'} of him showed past the armour where today's frame does not, and ${po.gone} that show were gone.`
    : 'As ChatGPT drew it, outside the armour he covered exactly the same pixels as today.');
  if (R.held) li(uc, 'What goes in the game (drawn here) is held to today\'s outline, so his outline under and around the armour is exactly today\'s: look at what shows through it, the face, the hands and the boots.');
  host.append(uc);
  host.append(el('p', 'mut', 'His run with the remake in place plays above, beside today\'s (In his run). Try it in armour too.'));
}

/* --- the download --- */
async function sha256Hex(bytes) {
  const h = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function download() {
  const st = $('dlStatus');
  st.textContent = 'Packing...';
  const frames = [];
  const skipped = [];
  for (const key of listKeys()) {
    if (!S.use.has(key)) continue;
    const [sheet, si] = key.split(':'); const i = +si;
    const meta = SHEETS.find((s) => s.sheet === sheet);
    let R = S.remakes[key];
    if (!R) { const v = await store.get(key); if (v) { S.blobs[key] = v.blob; R = await process(key, v.blob, !!v.lineUp); } }
    if (!R || !R.res.pass || R.unexplained) { skipped.push(`${meta.dir} frame ${i + 1}`); continue; }
    const was = await sha256Hex(sigBytes(imgOf(S.sheets[meta.dir].frames[i])));
    frames.push({ sheet, frame: i, dir: meta.dir, alsoFor: meta.mirror, was, png: R.small.toDataURL('image/png'),
      /* the report the remake plan asks for (docs/ART-REMAKE-PLAN.md): how it was held and locked */
      report: { held: R.held, locked: R.locked && { changed: R.locked.changed, colours: R.locked.colours, shift: +R.locked.shift.toFixed(1) }, mended: R.mended, lineUp: R.lineUp } });
  }
  if (!frames.length) { st.textContent = 'Nothing to pack: choose a passing remake with "Use this one for the game" first.'; return; }
  const pack = { kind: PACK_KIND, v: PACK_V, made: new Date().toISOString(), look: S.look, frames, leftOut: skipped };
  const blob = new Blob([JSON.stringify(pack)], { type: 'application/json' });
  const stamp = pack.made.slice(0, 16).replace(/[-:T]/g, '');
  await shareBlob(blob, `brotown-run-frames-${stamp}.json`, 'application/json');
  st.textContent = `Packed ${frames.length} frame${frames.length === 1 ? '' : 's'}` + (skipped.length ? ` (left out, could not be held to his outline or no longer passing: ${skipped.join(', ')})` : '') + '. Attach this file in a chat with Claude and ask for it to be laid into the game.';
}

/* --- start --- */
async function start() {
  const [anchors, tops] = await Promise.all([fetch(SPR + 'body-anchors.json').then((r) => r.json()), fetch(SPR + 'body-tops.json').then((r) => r.json())]);
  S.anchors = anchors; S.tops = tops;
  if (!SHEETS.some((s) => s.dir === S.dir)) S.dir = 'south';
  await Promise.all(SHEETS.map(async (m) => {
    const im = await loadImage(SPR + m.sheet + '.png');
    const frames = cutFrames(im, m.frames);
    const gear = await Promise.all(m.gear.map((g) => loadImage(GEAR_DIR + g + '/' + m.sheet + '.png').then((gi) => cutFrames(gi, m.frames)).catch(() => [])));
    S.sheets[m.dir] = { meta: m, frames, gear, crop: cropOf([...frames, ...gear.flat()]) };
  }));
  const total = SHEETS.reduce((n, s) => n + s.frames, 0);
  $('frameCount').textContent = total;
  $('countLine').textContent = `His run: ${total} pictures in five directions (${SHEETS.map((s) => `${s.dir} ${s.frames}`).join(', ')}).`;
  $('copiedOn').textContent = Object.entries(RECOLOUR_COPIED).slice(0, 2).map(([f, h]) => f.replace(/^.*\//, '') + ' ' + h.slice(0, 8)).join(', ');
  for (const b of $('lookSeg').children) {
    b.classList.toggle('sel', b.dataset.look === S.look);
    b.addEventListener('click', () => {
      S.look = b.dataset.look; local.set('bt-runframes-look', S.look);
      for (const x of $('lookSeg').children) x.classList.toggle('sel', x === b);
    });
  }
  $('vClose').addEventListener('click', closeViewer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.view) closeViewer(); });
  $('download').addEventListener('click', () => download().catch((e) => { $('dlStatus').textContent = 'The download did not work: ' + (e && e.message ? e.message : e); }));
  buildDirs();
  buildGrid();
  await store.open();
  buildList();
  window.__btRunFrames = {
    ready: true,
    total,
    sheets: SHEETS.map((s) => ({ dir: s.dir, frames: s.frames, mirror: s.mirror })),
    marks: () => [...S.marks],
    seq: () => S.seq,
    use: () => [...S.use],
    result: (key) => { const R = S.remakes[key]; return R ? { pass: R.res.pass && !R.unexplained, why: R.res.why, a: R.res.a, b: { dice: R.res.b.dice, eyeCheck: R.res.b.eyeCheck, irisShare: R.res.b.irisShare }, c: R.res.c, mended: R.mended, unexplained: R.unexplained, held: R.held, locked: R.locked, lineUp: R.lineUp, fit: R.fit && { dx: R.fit.dx, dy: R.fit.dy, s: R.fit.s } } : null; },
    palettes: (dir) => runPalettes(SHEETS.find((s) => s.dir === dir)).map((x) => x.length),
    control: (key) => { const [sheet, si] = key.split(':'); const meta = SHEETS.find((s) => s.sheet === sheet); const o = todayOf(meta, +si); const res = compare(o, o, S.tops[key.replace(':', '-')]); return { pass: res.pass, unexplained: o.roles.unexplained, iris: o.roles.iris }; },
    prompt: (key, look) => { const [sheet, si] = key.split(':'); return promptFor(SHEETS.find((s) => s.sheet === sheet), +si, look); },
    frameSig: async (key) => { const [sheet, si] = key.split(':'); const meta = SHEETS.find((s) => s.sheet === sheet); return sha256Hex(sigBytes(imgOf(S.sheets[meta.dir].frames[+si]))); },
    frameCell: (key) => { const [sheet, si] = key.split(':'); const meta = SHEETS.find((s) => s.sheet === sheet); return cellOf(imgOf(S.sheets[meta.dir].frames[+si]), 0); },
  };
}

start().catch((e) => {
  const s = $('countLine');
  if (s) s.textContent = 'The page could not start: ' + (e && e.message ? e.message : e);
});
