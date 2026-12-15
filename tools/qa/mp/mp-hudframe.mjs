/* v2.3.7240: keep exercising the previous layout. mp-ringranks covers the default. */
/* ═══ v2.3.6930: NO TOP BAR; THE FRAMED HUD; YOUR NAME PLATE BACK (card OG, part 9) ═══
 *
 * The owner, 2026-12-01: "remove the whole top bar and move its controls into
 * More ... Use this for the player HUD and just fill the resource bars. Put
 * the player name and level back as the name plate below your character".
 * Plays the game's default (`lookDefault`: the former look):
 *   1. UPRIGHT (390 x 844, touch): no top bar; the owner's frame at the top
 *      left, its three fills HP, MP, EN (their numbers on them) matching the worker's numbers, and
 *      following a change; clear of the minimap; your plate under your bro
 *      with your name; More holds Settings, Account's Log out and (a new
 *      character has one) the Free daily spin, which opens the wheel; a 1.2 s
 *      hold on the HUD opens the Test panel;
 *   2. `?topbar=1`: the bar back, v2.3.6923's HUD, no plate under you;
 *      `?hudshort=0` (v2.3.6946): the long bars, the face in its window;
 *   3. SIDEWAYS (844 x 390, touch) and a COMPUTER (1280 x 800, wide): no bar,
 *      the frame drawn, clear of the minimap.
 * v2.3.6946 (card OG part 26; the owner: "Shorten HUD resource bar and
 * container areas by 50% lengthwise. Make character portrait not get cut off
 * by container"): upright, sideways and on a computer the bars are half of
 * v2.3.6934's at the same scale and room (topBar.js barsGroup, read here in
 * node), their numbers inside the HUD; the portrait is not in the window (no
 * clip there), its top above the window's inner top, its bottom on it.
 * v2.3.6950 (card OG part 30; the owner: "anchor HUD to top left corner of
 * screen so there's no screen gap"): everywhere the frame on the play
 * column's left edge and on the notch's edge (upright a 47 px notch emulated),
 * its backing up to the screen's top taking no tap; `?hudflush=0` the 8 px.
 * v2.3.6957 (card OG part 36; the owner: "Shrink the portrait of character in
 * HUD by about 15%"): everywhere the face's frame and the head 0.85 of
 * today's (topBar.js barsGroup, read here in node) from the frame's top left,
 * the bars today's size and as near the frame as before; `?headsize=0`
 * today's face.
 * v2.3.6959 (card OG part 38; the owner: "keep everything the size it was ... but process it to make the lines
 * look cleaner"; "I lost the ability to bring the admin mode when top bar left"): the face full size again
 * (`?headsize=1` the 0.85), the head the crisp 288 px picture drawn pixelated at 3x, lit on the 3x grid; the
 * Test panel's hold made by a REAL touch (the browser's input, hit-tested, drifting 8 px), not an event fired
 * at the element.
 * Pictures: tools/qa/out/hudframe-*.png (upright at deviceScaleFactor 2, v2.3.6957; the others 1).
 */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
import * as TB from '../../../src/game/topBar.js';   /* v2.3.6946: main's long bars, for the half */
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'hudframe-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: Math.round(b.left), y: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) } : null; };
  const S = window._gameState && window._gameState.current;
  const rpg = S && S.rpg;
  const m = window.__btWheelMini || null;
  return {
    bar: r(q('.bt-zone-header')), edge: !!q('[data-top-edge]'), notopbar: document.documentElement.getAttribute('data-notopbar'),
    frame: r(q('[data-hudframe]')), face: r(q('[data-hudframe-face]')), below: !!q('.bt-hudart--below'),
    head: r(q('[data-hudframe-head]')), headInWindow: !!q('[data-hudframe-face] img'),
    facePic: r(q('[data-hudframe] .bt-hudframe__pic')),   /* v2.3.6957: the face's frame as drawn */
    nums: Array.from(document.querySelectorAll('[data-hudframe-num]')).map((el) => { const rg = document.createRange(); rg.selectNodeContents(el); const t = rg.getBoundingClientRect(); const b = el.getBoundingClientRect(); return { x: Math.round(t.left), r: Math.round(t.right), bx: Math.round(b.left), br: Math.round(b.right), fs: parseFloat(getComputedStyle(el).fontSize) }; }),
    fills: Array.from(document.querySelectorAll('[data-hudframe-vital]')).map((el) => el.getAttribute('data-hudframe-vital')),
    probe: window.__btHudFrame ? window.__btHudFrame() : null,
    want: rpg ? { hp: rpg.maxHp ? rpg.hp / rpg.maxHp : null, mana: rpg.maxMana ? rpg.mana / rpg.maxMana : null, stamina: rpg.maxStamina ? rpg.stamina / rpg.maxStamina : null } : null,
    words: Array.from(document.querySelectorAll('[data-hudframe] *')).map((el) => (el.children.length ? '' : (el.textContent || '').trim())).filter(Boolean),
    mini: m ? { x: Math.round(m.left), y: Math.round(m.top), r: Math.round(m.left + m.width), b: Math.round(m.top + m.height) } : null,
    name: S ? S.myName : null,
    vw: window.innerWidth, vh: window.innerHeight,
    /* v2.3.6950: hard in the corner -- the mark, the play column's box, the notch's inset, the backing */
    flush: document.documentElement.getAttribute('data-hudflush'),
    col: (() => { const f = q('[data-hudframe]'); return f && f.offsetParent ? r(f.offsetParent) : null; })(),
    sat: (() => { const e = document.getElementById('bt-sab-probe'); return e ? parseFloat(getComputedStyle(e).paddingTop) || 0 : null; })(),
    back: (() => { const f = q('[data-hudframe]'); if (!f) return null; const c = getComputedStyle(f, '::before'); return { content: c.content, top: parseFloat(c.top), h: parseFloat(c.height), w: parseFloat(c.width), pe: c.pointerEvents }; })(),
  };
});
const plate = (P) => P.page.evaluate(() => { const o = window.__btOwnPlate ? window.__btOwnPlate() : null; return o ? { pill: o.pill, inLayer: o.inLayer, words: o.words } : null; });
const apart = (a, b) => !a || !b || a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y;
const inView = (b, L) => !!b && b.x >= 0 && b.y >= 0 && b.r <= L.vw && b.b <= L.vh;

async function framedChecks(P, rec, who) {
  const L = await look(P);
  rec.ok(`${who}: no top bar (the stand-in's top edge instead)`, !L.bar && L.edge && L.notopbar === '1', { bar: L.bar, edge: L.edge });
  rec.ok(`${who}: the owner's frame at the top left, in view, clear of the minimap`, !!L.frame && L.frame.x < L.vw / 3 && inView(L.frame, L) && apart(L.frame, L.mini), { frame: L.frame, mini: L.mini });
  rec.ok(`${who}: its three slots filled HP, MP, EN, each with its numbers (${L.words.join(' ')})`, L.fills.join(',') === 'hp,mana,stamina' && L.words.length === 3 && L.words.every((w) => /^\d+(\/\d+)?$/.test(w)), { fills: L.fills, words: L.words });
  /* v2.3.6946: half as long as main's at the same scale and room; the face whole, over the frame */
  const pr = L.probe;
  const long = pr && pr.bars ? TB.barsGroup({ k: pr.kIn, avail: pr.avail == null ? Infinity : pr.avail }) : null;
  rec.ok(`${who}: the bars half as long as main's (${long && long.bars[0].w} -> ${pr && pr.bars && pr.bars[0].w} px), the HUD narrower`,
    !!long && pr.short === true && Math.abs(pr.bars[0].w - long.bars[0].w / 2) <= 0.5 && pr.w < long.w, { probe: pr && { bars: pr.bars, w: pr.w, kIn: pr.kIn, avail: pr.avail }, long: long && { w: long.w, bar: long.bars[0].w } });
  rec.ok(`${who}: each number inside its bar, 11 px or more (${L.nums.map((n) => n.x + '-' + n.r + ' in ' + n.bx + '-' + n.br + ' at ' + n.fs).join('; ')})`, L.nums.length === 3 && L.nums.every((n) => n.x >= n.bx - 1 && n.r <= n.br + 1 && n.fs >= 11), L.nums);
  rec.ok(`${who}: the portrait out of the window (not clipped by it), its top above the window's (${L.head && L.head.y} < ${L.face && L.face.y}), its bottom on the window's`,
    !L.headInWindow && !!L.head && !!L.face && L.head.y < L.face.y && L.head.y >= L.frame.y - 1 && L.head.x < L.face.x && L.head.r > L.face.r && L.head.r < (pr && pr.bars ? L.frame.x + pr.bars[0].x : Infinity), { head: L.head, face: L.face, frame: L.frame });
  /* v2.3.6957 (card OG part 36): the face's frame 0.85 of today's from the frame's top left; the bars today's, as near it.
     v2.3.6959 (card OG part 38; the owner: "keep everything the size it was"): the full size again by default (HS 1),
     the 0.85 under ?headsize=1 (2d below) */
  const HS = 1;
  const today = pr && pr.bars ? TB.barsGroup({ k: pr.kIn, avail: pr.avail == null ? Infinity : pr.avail, short: true }) : null;
  rec.ok(`${who}: the face's frame ${L.facePic && L.facePic.w + ' x ' + L.facePic.h} is the size before v2.3.6957 (${today && today.faceW + ' x ' + today.faceH}), at the HUD's top left; the bars today's (${pr && pr.bars && pr.bars[0].w} x ${pr && pr.bars && pr.bars[0].h}) and as near it (${today && Math.round((today.bars[0].x - today.faceW) * 10) / 10} px)`,
    !!today && !!L.facePic && !!L.frame && Math.abs(L.facePic.w - today.faceW * HS) <= 1 && Math.abs(L.facePic.h - today.faceH * HS) <= 1 && Math.abs(L.facePic.x - L.frame.x) <= 1 && Math.abs(L.facePic.y - L.frame.y) <= 1
      && pr.bars.every((b, i) => b.w === today.bars[i].w && b.h === today.bars[i].h && Math.abs((b.x - pr.faceW) - (today.bars[i].x - today.faceW)) <= 0.05) && Math.abs(pr.h - today.h) <= 0.01,
    { facePic: L.facePic, frame: L.frame, today: today && { faceW: today.faceW, faceH: today.faceH, bars: today.bars }, probe: pr && { bars: pr.bars, faceW: pr.faceW, h: pr.h } });
  /* v2.3.6950 (card OG part 30; the owner: "anchor HUD to top left corner of screen so there's no screen gap"):
     the frame on the play column's left edge and on the notch's edge; its backing up to the screen's top */
  const backing = L.frame?.h - TB.HUD_FACE.SLICE / 2 * (pr?.k || 1);
  rec.ok(`${who}: the HUD hard in the corner (frame at ${L.frame && L.frame.x},${L.frame && L.frame.y}; the column's left ${L.col && L.col.x}, the notch ${L.sat})`,
    L.flush === '1' && !!L.frame && !!L.col && Math.abs(L.frame.x - L.col.x) <= 1 && Math.abs(L.frame.y - Math.max(0, L.col.y) - (L.sat || 0)) <= 1, { frame: L.frame, col: L.col, sat: L.sat, flush: L.flush });
  rec.ok(`${who}: its backing covers the notch and outer steel corner (${L.back && L.back.top}, ${L.back && L.back.h} px) and takes no tap`,
    !!L.back && L.back.content !== 'none' && L.back.pe === 'none' && Math.abs(L.back.top + (L.sat || 0)) <= 1 && Math.abs(L.back.h - (L.sat || 0) - backing) <= 1.5, L.back);
  return L;
}

export async function run({ browser, wsPort, webPort, rec }) {
  /* ── 1. upright ── */
  /* v2.3.6959: at an iPhone's 3x (was 2), where the crisp head is drawn pixelated */
  const P = await H.newPlayer(browser, { name: 'Framed', wsPort, webPort, world: 'wheel', query: 'ui2=0&hudring=0', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true, dpr: 3 });
  /* v2.3.6950: an iPhone's notch (the page is drawn under the status bar, viewport-fit=cover): 47 px on top */
  const notch = await P.page.context().newCDPSession(P.page).then((c) => c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, left: 0, right: 0, bottom: 34 } })).then(() => true).catch(() => false);
  console.log(`upright: the notch emulated: ${notch}`);
  try {
    if (await inWorld(P, rec, 'upright')) {
      await P.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
      const L = await framedChecks(P, rec, 'upright');
      /* v2.3.6959 (card OG part 38; the owner: "process it to make the lines look cleaner"): the head is the crisp
         288 px picture, drawn pixelated at 3x (88.5 CSS px = 265 device px) */
      await P.page.waitForFunction(() => { const c = window.__btCrispHead && window.__btCrispHead(); const im = document.querySelector('[data-hudframe-head]'); return !!c && c.made > 0 && !!im && im.naturalWidth === 288; }, null, { timeout: 20000 }).catch(() => {});
      const CH = await P.page.evaluate(() => {
        const im = document.querySelector('[data-hudframe-head]');
        return { probe: window.__btCrispHead ? window.__btCrispHead() : null, nat: im ? im.naturalWidth : null, crisp: im ? im.getAttribute('data-hudframe-crisp') : null, ir: im ? getComputedStyle(im).imageRendering : null, lit: window.__btLitPortrait ? (window.__btLitPortrait().last || null) : null };
      });
      console.log('upright: the crisp head ' + JSON.stringify(CH));
      rec.ok(`upright: the head is the crisp ${CH.nat} px picture (made ${CH.probe && CH.probe.made}), drawn ${CH.ir} at 3x; its crop and PNG ${CH.probe && CH.probe.last && CH.probe.last.encodeMs} ms`,
        !!CH.probe && CH.probe.on && CH.probe.made > 0 && CH.nat === 288 && CH.crisp === '1' && CH.ir === 'pixelated', CH);
      rec.ok(`upright: the lit portrait lit on the 3x grid (art px ${CH.lit && CH.lit.artPx}, ${CH.lit && CH.lit.w} px)`, !!CH.lit && CH.lit.w === 768 && CH.lit.artPx > 5 && CH.lit.artPx < 6.5, CH.lit);
      const near = (k) => L.probe && L.want && L.want[k] != null && Math.abs(L.probe.fills.find((f) => f.kind === k).frac - Math.min(1, L.want[k])) < 0.03;
      rec.ok('upright: each fill is the worker\'s value\'s share', near('hp') && near('mana') && near('stamina'), { probe: L.probe && L.probe.fills, want: L.want });
      /* a change: the mana a third (the page's copy; the worker's next word may put it back) */
      await P.page.evaluate(() => { const S = window._gameState.current; S.rpg.mana = Math.round((S.rpg.maxMana || 100) * 0.3); });
      const moved = await P.page.waitForFunction(() => { const o = window.__btHudFrame && window.__btHudFrame(); const f = o && o.fills.find((x) => x.kind === 'mana'); return !!f && f.frac < 0.6; }, null, { timeout: 12000 }).then(() => true).catch(() => false);
      rec.ok('upright: the MP fill follows its value', moved);
      const pl = await P.page.waitForFunction(() => { const o = window.__btOwnPlate && window.__btOwnPlate(); return !!(o && o.pill && o.inLayer); }, null, { timeout: 8000 }).then(() => plate(P)).catch(() => plate(P));
      rec.ok(`upright: your name plate under your bro ("${pl && pl.words}")`, !!(pl && pl.pill && pl.inLayer && pl.words && pl.words.indexOf(L.name) >= 0), pl);
      await shot(P, 'upright');
      /* More: Settings, Account (its Log out), the spin */
      await P.page.evaluate(() => { try { window.__broDashPanelBus.open('more'); } catch (e) { /* none */ } });
      await P.page.waitForTimeout(1200);
      const tiles = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-more-tile]')).map((el) => el.getAttribute('data-more-tile')));
      rec.ok(`upright: More holds Settings, Account and the Free daily spin (${tiles.join(',')})`, tiles.includes('settings') && tiles.includes('account') && tiles.includes('spin'), tiles);
      const badge = await P.page.evaluate(() => { const el = document.querySelector('[data-more-tile="spin"] [data-more-badge]'); return el ? el.getAttribute('data-more-badge') : null; });
      rec.ok('upright: the spin\'s tile wears its mark', badge === '1', badge);
      await shot(P, 'more');
      await P.page.evaluate(() => { const el = document.querySelector('[data-more-tile="spin"]'); if (el) el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
      const wheel = await P.page.waitForFunction(() => !!document.querySelector('[data-login-spin]'), null, { timeout: 6000 }).then(() => true).catch(() => false);
      rec.ok('upright: the spin\'s tile opens the wheel', wheel);
      await P.page.evaluate(() => { const b = document.querySelector('[data-login-spin-close]'); if (b) b.click(); });
      await P.page.waitForTimeout(800);
      await P.page.evaluate(() => { try { window.__broDashPanelBus.open('more'); } catch (e) { /* none */ } });
      await P.page.waitForTimeout(1000);
      await P.page.evaluate(() => { const el = document.querySelector('[data-more-tile="account"]'); if (el) el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
      const leave = await P.page.waitForFunction(() => { const d = document.querySelector('[data-account-door]'); return !!d && d.getAttribute('data-account-door') === 'logout'; }, null, { timeout: 6000 }).then(() => true).catch(() => false);
      rec.ok('upright: Account holds Log out (never Switch Bro: the only door now)', leave);
      await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
      await P.page.waitForTimeout(800);
      /* the Test panel: a 1.2 s hold on the HUD.
         v2.3.6959 (card OG part 38; the owner: "I lost the ability to bring the admin mode when top bar left"):
         a REAL touch now (the browser's own input, hit-tested where the finger is, not an event fired at the
         element), on the face, the finger drifting a few px as a finger does, then lifted */
      const door = await P.page.evaluate(() => {
        const el = document.querySelector('[data-dev-door]');
        const hd = document.querySelector('[data-hudframe-head]') || el;
        const b = hd.getBoundingClientRect();
        const x = Math.round(b.left + b.width / 2), y = Math.round(b.top + b.height * 0.6);
        const hit = document.elementFromPoint(x, y);
        const cs = getComputedStyle(el);
        return { x, y, hit: !!hit && !!hit.closest('[data-dev-door]'), ta: cs.touchAction, us: cs.webkitUserSelect || cs.userSelect, callout: cs.webkitTouchCallout || null };
      });
      rec.ok(`upright: the face is the door under a finger (hit ${door.hit}), touch-action ${door.ta}, selection ${door.us}`, door.hit && door.ta === 'none' && door.us === 'none', door);
      const cdp = await P.page.context().newCDPSession(P.page);
      const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await touch('touchStart', door.x, door.y);
      await P.page.waitForTimeout(300);
      await touch('touchMove', door.x + 4, door.y + 3);
      await P.page.waitForTimeout(300);
      await touch('touchMove', door.x + 7, door.y - 2);
      await P.page.waitForTimeout(1000);
      await touch('touchEnd', door.x + 7, door.y - 2);
      const dev = await P.page.waitForFunction(() => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'), null, { timeout: 8000 }).then(() => true).catch(() => false);
      rec.ok('upright: a 1.2 s hold of a real finger on the HUD (drifting 8 px) opens the Test panel', dev);
      const broAfterHold = await P.page.evaluate(() => !!document.querySelector('[data-dash-panel="hero"], [data-hero-panel]'));
      console.log(`upright: after the hold, Bro open too: ${broAfterHold}`);
      await shot(P, 'devpanel');

      /* ── 2. ?topbar=1 ── */
      const u = new URL(P.page.url()); u.searchParams.set('topbar', '1');
      await P.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
      if (await inWorld(P, rec, '?topbar=1')) {
        await P.page.waitForTimeout(2000);
        const T = await look(P);
        const tp = await plate(P);
        rec.ok('?topbar=1: the bar, v2.3.6923\'s HUD, no plate under you', !!T.bar && T.below && !T.frame && !(tp && tp.pill), { bar: T.bar, below: T.below, frame: T.frame, plate: tp });
        await shot(P, 'topbar1');
      }
      /* ── 2b. v2.3.6946: ?hudshort=0, v2.3.6934's long bars and the face in its window ── */
      const u2 = new URL(P.page.url()); u2.searchParams.delete('topbar'); u2.searchParams.set('hudshort', '0');
      await P.page.goto(u2.toString(), { waitUntil: 'domcontentloaded' });
      if (await inWorld(P, rec, '?hudshort=0')) {
        await P.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
        const O = await look(P);
        const pr = O.probe;
        const long = pr && pr.bars ? TB.barsGroup({ k: pr.kIn, avail: pr.avail == null ? Infinity : pr.avail }) : null;
        rec.ok(`?hudshort=0: the long bars (${pr && pr.bars && pr.bars[0].w} px) and the face in its window`,
          !!long && pr.short === false && Math.abs(pr.bars[0].w - long.bars[0].w) <= 0.5 && O.headInWindow && !O.head, { probe: pr && { bars: pr.bars, short: pr.short }, head: O.head });
        await shot(P, 'hudshort0');
      }
      /* ── 2d. v2.3.6957: ?headsize=0, today's face.  v2.3.6959: ?headsize=1, v2.3.6957's 0.85 (the full size the default) ── */
      const u4 = new URL(P.page.url()); u4.searchParams.delete('hudshort'); u4.searchParams.set('headsize', '1');
      u4.searchParams.set('crisphead', '0');   /* v2.3.6959: with ?crisphead=0, the HUD as the owner saw it on main before card OG part 38 */
      await P.page.goto(u4.toString(), { waitUntil: 'domcontentloaded' });
      if (await inWorld(P, rec, '?headsize=1')) {
        await P.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
        const Z = await look(P);
        const pz = Z.probe;
        const today = pz && pz.bars ? TB.barsGroup({ k: pz.kIn, avail: pz.avail == null ? Infinity : pz.avail, short: true }) : null;
        rec.ok(`?headsize=1: the face's frame 0.85 (${Z.facePic && Z.facePic.w + ' x ' + Z.facePic.h}; full ${today && today.faceW + ' x ' + today.faceH}), the portrait ${Z.head && Z.head.w} wide (it is ${L.head && L.head.w})`,
          !!today && !!Z.facePic && Math.abs(Z.facePic.w - today.faceW * 0.85) <= 1 && Math.abs(Z.facePic.h - today.faceH * 0.85) <= 1 && !!Z.head && !!L.head && Z.head.w < L.head.w, { facePic: Z.facePic, head: Z.head, today: today && { faceW: today.faceW } });
        const soft = await P.page.evaluate(() => { const im = document.querySelector('[data-hudframe-head]'); return im ? { nat: im.naturalWidth, crisp: im.getAttribute('data-hudframe-crisp') } : null; });
        rec.ok(`?crisphead=0: the soft head again (${soft && soft.nat} px, not drawn pixelated)`, !!soft && soft.nat === 96 && soft.crisp === '0', soft);
        await shot(P, 'headsize1');
      }
      /* ── 2c. v2.3.6950: ?hudflush=0, the 8 px back and no backing ── */
      const u3 = new URL(P.page.url()); u3.searchParams.delete('headsize'); u3.searchParams.delete('crisphead'); u3.searchParams.set('hudflush', '0');
      await P.page.goto(u3.toString(), { waitUntil: 'domcontentloaded' });
      if (await inWorld(P, rec, '?hudflush=0')) {
        await P.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
        const F = await look(P);
        rec.ok(`?hudflush=0: the frame 8 px in and 8 px under the notch (${F.frame && F.frame.x},${F.frame && F.frame.y}), no backing`,
          F.flush == null && !!F.frame && !!F.col && Math.abs(F.frame.x - F.col.x - 8) <= 1 && Math.abs(F.frame.y - (F.sat || 0) - 8) <= 1 && !!F.back && (F.back.content === 'none' || F.back.content === 'normal'), { frame: F.frame, col: F.col, sat: F.sat, back: F.back });
        await shot(P, 'hudflush0');
      }
    }
  } finally { await P.ctx?.close?.().catch(() => {}); }

  /* ── 3. sideways and a computer ── */
  for (const who of ['sideways', 'computer']) {
    const Q = who === 'sideways'
      ? await H.newPlayer(browser, { name: 'Framedside', wsPort, webPort, world: 'wheel', query: 'ui2=0&hudring=0', lookDefault: true, viewport: { width: 844, height: 390 }, touch: true })
      : await H.newPlayer(browser, { name: 'Frameddesk', wsPort, webPort, world: 'wheel', query: 'ui2=0&hudring=0', lookDefault: true, viewport: { width: 1280, height: 800 }, wide: true });
    try {
      if (await inWorld(Q, rec, who)) {
        await Q.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
        await framedChecks(Q, rec, who);
        await shot(Q, who);
      }
    } finally { await Q.ctx?.close?.().catch(() => {}); }
  }
}
