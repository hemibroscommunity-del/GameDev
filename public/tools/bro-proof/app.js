/* ═══ v2.3.7081: THE BRO PROOF (card ART, part 2) ═══
 *
 * The bro standing, facing the camera, five ways on the same BroTown grass
 * (A today, B1 / B2 today's sprite cleaned by tools/art/bro-proof.py, C / D
 * redrawn by the owner in ChatGPT), at the size a phone shows him in play,
 * and those same phone pixels blown up.  Why, and what each costs: the cards
 * below and docs/plan/census/ART-proof.md.
 *
 * DRAWN THE GAME'S WAY (src/rendering/spriteScale.js, sharpPixels.js): the
 * game holds a character's 256 px frame at half size (DISPLAY_DS 2, the
 * iPhone memory fix) and samples it "sharp bilinear" -- every texel a flat
 * square, a one-screen-pixel blend at each seam.  A 2D canvas has no such
 * filter, so it is done the standard way: blow the texture up by a whole
 * number with no blending, then shrink that smoothly to the size on screen.
 *
 * Nothing here enters the game.  A picture the owner chooses is keyed out
 * (../style/process.js, the studios' own key) and kept in this browser
 * (IndexedDB); nothing is uploaded.
 */
import { HD_STYLE, KEY_MATCH, PIXEL, objectBackground } from '../style/bible.js';
import { blobToCanvas, keyOut, trim, mk } from '../style/process.js';

const $ = (id) => document.getElementById(id);

/* The bro's height crown to boots, in CSS px, on a 390 x 844 phone in play in
   BroTown: the game's own measurements say 53 to 67 (src/game/worldViewport.js:
   FIGURE_SCALE_FLOOR's table, and VIEW_OUT's "64 CSS px ... with the
   dashboard folded"), so the middle.  Not measured live: this box's phone
   runs did not join on 2026-12-02 (docs/plan/census/ART-proof.md).
   PIXEL.personGamePx is the same figure in game px. */
const PLAY_CSS = 60;
/* today's texture: the 256 px frame held at half size */
const TODAY_DS = 2;
/* the world's art law (bible.js PIXEL.gamePxPerArtPx 0.5): 2 picture px a game px */
const SHARP_TEX_H = Math.round(PIXEL.personGamePx / PIXEL.gamePxPerArtPx);   /* 212 */

const SPRITE = '../../sprites/player/stand-south.png';
const GROUND = '../../world/ground/commons-A.png';   /* "keep" in ART part 1's check */
const GROUND_GAME_PX = 512;                          /* a ground picture covers 512 game px */

const WAYS = [
  { id: 'A', short: 'Today', file: SPRITE },
  { id: 'B1', short: 'Tidied', file: './tidy.png' },
  { id: 'B2', short: 'Rounded', file: './smooth.png' },
  { id: 'C', short: 'HD pixel', pick: true },
  { id: 'D', short: 'Painted', pick: true },
];

const S = {
  ground: null,
  tex: Object.create(null),      /* id -> { c: canvas texture, box: {x,y,w,h} of the figure in it } */
  picked: Object.create(null),   /* id -> keyed, trimmed canvas of the owner's picture */
  hold: 'sharp',
  scene: null, dpr: 1, places: [],
};

/* ── pictures ── */
function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('could not load ' + src));
    im.src = src;
  });
}

function alphaBox(c) {
  const g = c.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] > 24) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/* smooth shrink in halves (a one-step shrink of more than 2x skips pixels) */
function shrinkTo(src, w, h) {
  let cur = src;
  while (cur.width / 2 >= w && cur.height / 2 >= h) {
    const n = mk(cur.width / 2, cur.height / 2);
    const g = n.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, n.width, n.height);
    cur = n;
  }
  const out = mk(w, h);
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, out.width, out.height);
  return out;
}

/* today's texture of a 256 px sprite frame: half size, as the game holds it */
function todayTexture(im) {
  const full = mk(im.width, im.height);
  full.getContext('2d').drawImage(im, 0, 0);
  const c = shrinkTo(full, im.width / TODAY_DS, im.height / TODAY_DS);
  return { c, box: alphaBox(c) };
}

/* the owner's picture as a texture: the figure at SHARP_TEX_H (the world's
   own sharpness) or at today's figure height (today's memory) */
function pickedTexture(fig) {
  const todayH = S.tex.A ? S.tex.A.box.h : 94;
  const h = S.hold === 'sharp' ? SHARP_TEX_H : todayH;
  const w = Math.max(1, Math.round(fig.width * h / fig.height));
  const c = fig.height > h ? shrinkTo(fig, w, h) : (() => {
    const o = mk(w, h); const g = o.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(fig, 0, 0, w, h); return o;
  })();
  return { c, box: { x: 0, y: 0, w: c.width, h: c.height } };
}

/* sharp bilinear, the game's character filter: whole-number blow-up with no
   blending, then a smooth shrink to the size on screen */
function drawSharp(g, tex, dx, dy, dw, dh) {
  const { c, box } = tex;
  const k = Math.max(1, Math.ceil(dh / box.h));
  let src = c, sx = box.x, sy = box.y, sw = box.w, sh = box.h;
  if (k > 1) {
    const big = mk(box.w * k, box.h * k);
    const bg = big.getContext('2d');
    bg.imageSmoothingEnabled = false;
    bg.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, big.width, big.height);
    src = big; sx = 0; sy = 0; sw = big.width; sh = big.height;
  }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
}

/* ── the scene: the grass and the five, at play size, in the phone's own pixels ── */
function drawScene() {
  const cv = $('scene');
  const cssW = cv.parentElement.clientWidth;   /* read once a draw, never in a loop */
  const cssH = Math.round(PLAY_CSS + 64);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  S.dpr = dpr;
  cv.width = Math.round(cssW * dpr);
  cv.height = Math.round(cssH * dpr);
  cv.style.height = cssH + 'px';
  const g = cv.getContext('2d');
  /* the ground, at the game's scale: a person is PLAY_CSS CSS px = personGamePx game px */
  const gamePx = (PLAY_CSS / PIXEL.personGamePx) * dpr;        /* device px per game px */
  const tile = GROUND_GAME_PX * gamePx;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (S.ground) {
    for (let y = -tile * 0.3; y < cv.height; y += tile) for (let x = -tile * 0.2; x < cv.width; x += tile) g.drawImage(S.ground, x, y, tile, tile);
  } else { g.fillStyle = '#4c7a3a'; g.fillRect(0, 0, cv.width, cv.height); }
  const figH = Math.round(PLAY_CSS * dpr);
  const feet = Math.round(cv.height - 26 * dpr);
  S.places = [];
  WAYS.forEach((w, i) => {
    const cx = Math.round(((i + 0.5) / WAYS.length) * cv.width);
    S.places.push({ cx, cy: feet - figH / 2, figH });
    const tex = w.pick ? (S.picked[w.id] ? pickedTexture(S.picked[w.id]) : null) : S.tex[w.id];
    if (!tex) {
      /* "your picture goes here": a dashed space the bro's size */
      const bw = Math.round(figH * 0.62);
      g.save();
      g.setLineDash([4 * dpr, 3 * dpr]); g.lineWidth = 1.5 * dpr; g.strokeStyle = 'rgba(255,255,255,.85)';
      g.fillStyle = 'rgba(0,0,0,.28)';
      g.beginPath(); g.rect(cx - bw / 2, feet - figH, bw, figH); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `600 ${Math.round(8.5 * dpr)}px system-ui, sans-serif`;
      ['your', 'picture', 'goes', 'here'].forEach((t, j) => g.fillText(t, cx, feet - figH + (14 + j * 11) * dpr));
      g.restore();
      return;
    }
    const dw = Math.round(tex.box.w * figH / tex.box.h);
    drawSharp(g, tex, Math.round(cx - dw / 2), feet - figH, dw, figH);
  });
  S.scene = cv;
  $('sizeNote').textContent = `He is drawn ${PLAY_CSS} points tall here: in play in BroTown an iPhone shows him about 53 to 67 points tall, depending on the menus. Drawn in your screen's own pixels (${dpr} to a point).`;
  drawZooms();
}

/* ── up close: the scene's own pixels, made bigger with no smoothing ── */
function zoomInto(cv, i, cssW, cssH) {
  const dpr = S.dpr, p = S.places[i];
  if (!p || !S.scene) return;
  const wantW = Math.round(cssW * dpr), wantH = Math.round(cssH * dpr);
  const Z = Math.max(2, Math.floor((0.82 * wantH) / p.figH));
  const sw = Math.floor(wantW / Z), sh = Math.floor(wantH / Z);
  cv.width = sw * Z; cv.height = sh * Z;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const sx = Math.max(0, Math.min(S.scene.width - sw, Math.round(p.cx - sw / 2)));
  const sy = Math.max(0, Math.min(S.scene.height - sh, Math.round(p.cy - sh / 2)));
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(S.scene, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  return Z;
}

function drawZooms() {
  const box = $('zooms');
  if (!box.children.length) {
    WAYS.forEach((w, i) => {
      const b = document.createElement('button');
      b.className = 'zcell'; b.type = 'button';
      b.setAttribute('aria-label', `${w.id}: ${w.short}, bigger`);
      const c = document.createElement('canvas');
      const t = document.createElement('b'); t.textContent = `${w.id} ${w.short}`;
      b.append(c, t);
      b.addEventListener('click', () => openBig(i));
      box.append(b);
    });
  }
  const cellW = (box.clientWidth - 8) / 2;
  [...box.children].forEach((b, i) => zoomInto(b.querySelector('canvas'), i, cellW, cellW * 1.2));
}

function openBig(i) {
  const w = WAYS[i];
  const cssW = Math.min(520, window.innerWidth - 32);
  const cssH = Math.min(window.innerHeight - 140, cssW * 1.3);
  const cv = $('bigCanvas');
  const Z = zoomInto(cv, i, cssW, cssH);
  cv.style.width = cssW + 'px';
  $('bigText').textContent = `${w.id} ${w.short}. Each of your phone's pixels shown ${Z} times bigger.`;
  $('big').hidden = false;
}
function closeBig() { $('big').hidden = true; }

/* ── the prompts ── */
const BRO_WORDS = [
  'Who he is: the player character, a stocky, friendly young man. A round bald head, a little big for his body as game characters are, with small ears. Warm tan-brown skin. Shirtless: broad shoulders and chest, with simple lines for the chest and stomach muscles. Olive-green work trousers to the ankle. Chunky dark grey boots. His face: two eyes with whites and dark pupils, short straight brows, a small nose and a calm, straight mouth.',
  'His build: about four heads tall, shoulders almost twice as wide as his head, arms hanging straight down at his sides with relaxed, empty hands, feet a little apart.',
  'His pose: standing still, upright and relaxed, his whole body facing the viewer straight on (not turned to either side), seen from the same steep three-quarter top-down angle as the style key, so the top of his head and his shoulders show a little.',
  `Size: in the game he is ${PIXEL.personGamePx} game pixels tall, the size every other picture is measured by. Draw him large, filling the picture from the top of his head to his boots with a little space round him, so that he can be shrunk to about ${SHARP_TEX_H} pixels tall without losing a line.`,
  'He keeps a clear dark outline all round, in darker shades of his own colours, so he stands out from the ground. He is the brightest, clearest thing in the picture: characters are punchier than the calm ground they walk on.',
  'One figure only: no ground under him, no shadow, no props, no weapon, no text, letters or labels.',
];

function promptC() {
  return [
    KEY_MATCH,
    'Make ONE character picture for BroTown, a 2D action RPG: the player character, standing still, facing the camera.',
    HD_STYLE,
    `Draw him on a pixel grid about ${SHARP_TEX_H} pixels from the top of his head to the soles of his boots, every pixel a clean, hard-edged square block, his skin, cloth and boots each shaded in 3 to 5 flat tones.`,
    ...BRO_WORDS,
    objectBackground('magenta'),
  ].join('\n\n');
}

function promptD() {
  return [
    "Attached is the game's style key. Match its colours, its soft daylight from the upper left and the way it draws each material, but PAINT him smoothly instead of in square pixels, and do not copy its tiles.",
    'Make ONE character picture for BroTown, a 2D action RPG: the player character, standing still, facing the camera.',
    'BroTown, digitally painted: a crisp, high-definition hand-painted 2D game character with a pixel-art feel: clean, confident shapes with sharp edges, painted shading in 3 to 5 clear steps for each colour, shadows shifted toward cool blue-purple and highlights toward warm yellow, small crisp highlights, soft even daylight from the upper left. Skin, cloth and leather are each painted as themselves. It must still read clearly when shrunk small on a phone: a strong silhouette, big simple shapes, no fine noise, no blur, no glow, no texture brushes and no cast shadows.',
    ...BRO_WORDS,
    objectBackground('magenta'),
  ].join('\n\n');
}

/* ── the cards: what each is, and what it costs ── */
const CARDS = {
  A: {
    title: 'Today',
    what: 'The game\'s own standing picture of him, drawn the way the game draws it: held at half size to save memory, then crisped by the game\'s "sharp pixels" filter. In play he also wears his gear, his shirt and his skin colour; here he is bare, like the others.',
    cost: 'Costs nothing: it is what you have.',
  },
  B1: {
    title: 'Tidied by a tool',
    what: 'Today\'s picture, cleaned by a script (no new drawing): his colours snapped to 20 flat tones, the specks in his skin and trousers taken out, his edge made hard.',
    cost: 'Your hours: none: a script would do all his pictures. Memory: the same as today. It cannot add detail that was never drawn.',
  },
  B2: {
    title: 'Tidied, lines rounded',
    what: 'The tidied picture with its lines rounded by a pixel-art scaler (Scale2x): stair-steps become clean diagonals and curves, nothing is blurred.',
    cost: 'Your hours: none. Memory: the same as today. The lines come out thicker, and small details (ears, nose) can melt into blobs.',
  },
  C: {
    title: 'Redrawn: HD pixel art',
    what: 'Redrawn by you in ChatGPT, in the same HD pixel art as the world\'s ground and buildings.',
    cost: 'Your hours: one picture like this takes about 10 to 20 minutes. All of him is about 80 sheets of body poses (some 350 frames: walking, swinging, the bow, fishing, mining, in eight directions) plus 114 sheets of gear drawn on him, each redrawn to match: many weeks of evenings, and ChatGPT finds it hard to keep him the same from frame to frame. Memory: held at today\'s size (the button above) it costs no more, and is softer; held at the world\'s own sharpness it takes about five times the memory for his pictures, and the game already uses about 208 of the 216 MB an iPhone allows it, so something else would have to give.',
  },
  D: {
    title: 'Redrawn: digitally painted',
    what: 'Redrawn by you in ChatGPT as a painted character with a pixel-art feel.',
    cost: 'Your hours and memory: the same as C. And the world\'s ground and buildings are HD pixel art, so a painted bro is a change of look: worth seeing on the grass before deciding.',
  },
};

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 3500);
}

async function copyText(ta) {
  try { await navigator.clipboard.writeText(ta.value); toast('Prompt copied. Paste it into a new ChatGPT chat.'); return; } catch (e) { /* fall through */ }
  try {
    ta.removeAttribute('readonly'); ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy'); ta.setAttribute('readonly', '');
    toast(ok ? 'Prompt copied. Paste it into a new ChatGPT chat.' : 'Copy did not work here: press and hold the prompt to copy it.');
  } catch (e) { toast('Copy did not work here: press and hold the prompt to copy it.'); }
}

function buildCards() {
  const host = $('cards');
  WAYS.forEach((w) => {
    const info = CARDS[w.id];
    const card = el('section', 'card');
    card.id = 'card-' + w.id;
    const h = el('h2');
    h.append(el('span', 'tag', w.id), document.createTextNode(info.title));
    card.append(h, el('p', null, info.what), el('p', 'cost', info.cost));
    if (w.pick) card.append(...pickParts(w));
    host.append(card);
  });
}

function pickParts(w) {
  const parts = [];
  const steps = el('ol', 'steps');
  const li = (html) => { const l = el('li'); l.innerHTML = html; steps.append(l); };
  li('Have the <b>style key</b> in your Photos: the picture of nine squares of ground you made for the <a href="../world/" style="color:#F3D9A2">World Builder</a> (open it, find <b>Style key</b>, press and hold the picture, Save to Photos).');
  li('Start a <b>new chat</b> in ChatGPT and attach <b>only the style key</b>. Never attach a picture of the bro: ChatGPT copies what it sees, and he would come back as flat as he is now. (The Style Lab\'s "Save bro picture" was for an older test: not for this.)');
  li('Press <b>Copy</b>, paste the prompt into the chat and send.');
  li('Save the picture ChatGPT gives you to Photos, then press <b>Choose picture</b> here. It appears on the grass above at once.');
  parts.push(steps);
  const det = el('details');
  const sum = el('summary', null, 'Read the prompt');
  const ta = el('textarea');
  ta.readOnly = true;
  ta.value = w.id === 'C' ? promptC() : promptD();
  det.append(sum, ta);
  parts.push(det);
  const row = el('div', 'row');
  const copyBtn = el('button', 'btn', 'Copy');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', () => copyText(ta));
  const lab = el('label', 'btn brass', 'Choose picture');
  const inp = el('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
  inp.addEventListener('change', () => { if (inp.files && inp.files[0]) choose(w.id, inp.files[0]); inp.value = ''; });
  lab.append(inp);
  const rm = el('button', 'btn', 'Remove');
  rm.type = 'button'; rm.id = 'rm-' + w.id; rm.hidden = !S.picked[w.id];
  rm.addEventListener('click', () => removePick(w.id));
  row.append(copyBtn, lab, rm);
  parts.push(row);
  const st = el('p', 'mut', S.picked[w.id] ? 'Your picture is on the grass above.' : 'Your picture goes here. It stays on this phone: nothing is uploaded.');
  st.id = 'st-' + w.id;
  parts.push(st);
  return parts;
}

/* ── the owner's picture: keyed out with the studios' own key, kept in this browser ── */
async function choose(id, file) {
  try {
    $('st-' + id).textContent = 'Cutting your picture out of its background…';
    const c = await blobToCanvas(file, 1600);
    const keyed = keyOut(c);
    const fig = trim(keyed.canvas);
    if (!fig) { $('st-' + id).textContent = 'That picture came out empty: is the bro on one flat magenta background?'; return; }
    S.picked[id] = fig;
    $('st-' + id).textContent = keyed.keyed
      ? 'Your picture is on the grass above (its background cut away). It stays on this phone.'
      : 'Your picture is on the grass above. Its background was already see-through. It stays on this phone.';
    $('rm-' + id).hidden = false;
    store.put(id, fig);
    drawScene();
  } catch (e) {
    $('st-' + id).textContent = 'That picture could not be read here. Try saving it to Photos again.';
  }
}

function removePick(id) {
  delete S.picked[id];
  store.del(id);
  $('rm-' + id).hidden = true;
  $('st-' + id).textContent = 'Your picture goes here. It stays on this phone: nothing is uploaded.';
  drawScene();
}

/* IndexedDB, every call wrapped: a private window or blocked storage just
   means the picture is not remembered after a reload */
const store = {
  db: null,
  open() {
    return new Promise((res) => {
      try {
        const r = indexedDB.open('bt-bro-proof', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('pics');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  },
  async put(id, canvas) {
    try {
      if (!this.db) return;
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
      this.db.transaction('pics', 'readwrite').objectStore('pics').put(blob, id);
    } catch (e) { /* not remembered */ }
  },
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

/* ── start ── */
async function start() {
  const labels = $('labels');
  WAYS.forEach((w) => { const d = el('div', null, w.id); d.append(el('span', null, w.short)); labels.append(d); });
  try { S.ground = await loadImage(GROUND); } catch (e) { S.ground = null; }
  for (const w of WAYS) {
    if (w.pick) continue;
    try { S.tex[w.id] = todayTexture(await loadImage(w.file)); } catch (e) { /* left empty */ }
  }
  await store.open();
  for (const w of WAYS) {
    if (!w.pick) continue;
    const blob = await store.get(w.id);
    if (blob) { try { S.picked[w.id] = await blobToCanvas(blob, 4096); } catch (e) { /* */ } }
  }
  buildCards();
  drawScene();
  $('holdSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-hold]');
    if (!b) return;
    S.hold = b.dataset.hold;
    [...$('holdSeg').children].forEach((x) => x.classList.toggle('on', x === b));
    drawScene();
  });
  $('bigClose').addEventListener('click', closeBig);
  $('big').addEventListener('click', (e) => { if (e.target === $('big')) closeBig(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeBig(); });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawScene, 150); });
  window.__btBroProof = { ready: true, picked: () => Object.keys(S.picked), playCss: PLAY_CSS };
}

start();
