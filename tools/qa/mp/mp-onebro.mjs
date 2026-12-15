/* ═══ v2.3.6924: ONE BRO TAB, PLAYED (card OG part 3; src/game/oneBro.js, dash/OneBroCard.jsx) ═══
 *
 * The owner, 2026-12-01: "I really like the system prototyped here where
 * "bro" is consolidated into one menu ... Also the tab to change views to life
 * skills. The 3 primary skills beneath the character are also good."
 * Plays the game's default (`lookDefault`: the former look, `?ui2=0`):
 *   1. UPRIGHT (390 x 844, touch): the row has no separate Bro button, its
 *      first button says Bro; the card is Info with the three chips; a chip
 *      opens its weapon's page, back returns; Skills is the ten; a skill opens
 *      its page; the Pet bar under the nine; More holds Achievements and
 *      Homestead;
 *   2. SIDEWAYS (844 x 390): the card still Info with its chips.
 *   3. (v2.3.6929, card OG part 8) the bag's next row peeking under the third,
 *      no empty strip; the nine centred between "Equipped" and the Pet bar;
 *      every worn slot green, empty ones plain, upright and sideways
 *      (v2.3.6935, card OG part 15: the green ground, the one look).
 *   4. (v2.3.6935, card OG part 15) ELO, ATK and DEF are badges ON the bro's
 *      preview (sideways, a row beside it); a tap on ATK lights the held
 *      weapon's cell and dims the rest, the lit points stand in the chips'
 *      place, no Points opened; DEF switches it; a second tap, or a tap
 *      elsewhere, puts it out; the lit points open Points.
 *   5. (v2.3.7113, the owner's mockup of 2026-12-08) upright the three are a
 *      column at the card's left, the bro at their right, no name line; the
 *      weapons each a picture and its level, no bar (src/game/midCard.js).
 * v2.3.7116 (card OG part 42): the showcase card (src/game/broShow.js) is the
 * default and is played by mp-broshow; this scenario plays the card before it,
 * which stays under `?broshow=0` (every page here passes it: BEFORE below).
 * Pictures (deviceScaleFactor 1): tools/qa/out/onebro-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'onebro-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const card = q('[data-onebro-card]');
  return {
    navs: Array.from(document.querySelectorAll('.bt-navrail [data-nav]')).map((el) => el.getAttribute('data-nav') + ':' + el.getAttribute('aria-label')),
    card: card ? card.getAttribute('data-onebro-card') : null,
    open: card ? card.getAttribute('data-onebro-open') : null,
    chips: Array.from(document.querySelectorAll('[data-onebro-chip]')).map((el) => el.getAttribute('data-onebro-chip')),
    skills: document.querySelectorAll('[data-onebro-skill]').length,
    /* v2.3.6928: the picture tiles: across, side, every tile a loaded picture, its words only its level, inside the card */
    tiles: (() => {
      const g = q('[data-onebro-life]');
      if (!g) return null;
      const ts = Array.from(g.querySelectorAll('[data-onebro-skill]'));
      const box = g.getBoundingClientRect();
      return {
        cols: Number(g.getAttribute('data-onebro-cols')), side: Number(g.getAttribute('data-onebro-tile')),
        pics: ts.filter((t) => { const i = t.querySelector('img'); return i && i.complete && i.naturalWidth > 0; }).length,
        words: ts.filter((t) => !/^[0-9-]+$/.test((t.textContent || '').trim())).map((t) => t.textContent),
        named: ts.filter((t) => t.getAttribute('title') && t.getAttribute('aria-label')).length,
        inside: ts.every((t) => { const r = t.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 1 && r.left >= box.left - 1 && r.right <= box.right + 1; }),
      };
    })(),
    pet: !!q('[data-onebro-pet]'),
    weapon: q('[data-onebro-weapon]') ? q('[data-onebro-weapon]').getAttribute('data-onebro-weapon') : null,
    life: q('[data-onebro-life-skill]') ? q('[data-onebro-life-skill]').getAttribute('data-onebro-life-skill') : null,
    stats: document.querySelectorAll('[data-onebro-stats] [data-bro-stat]').length,
    more: Array.from(document.querySelectorAll('[data-more-id], .bt-more-card')).map((el) => el.getAttribute('data-more-id') || el.getAttribute('data-tile') || '').filter(Boolean),
  };
});

/* v2.3.6929 (card OG part 8): the bag's peek row, the nine centred, green for worn -- read off the page */
const gearMarks = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const r = (el) => (el ? el.getBoundingClientRect() : null);
  const inv = r(q('[data-gear-pane="inv"]')), bag = r(q('[data-gear-bag]'));
  const head = r(q('[data-gear-eqhead]')), room = q('[data-gear-eqroom]');
  const grid = room ? r(room.querySelector('div[style*="grid"]') || room.firstElementChild) : null;
  const pet = r(q('[data-onebro-pet]'));
  const cells = Array.from(document.querySelectorAll('[data-gear-cell]')).map((el) => {
    const cs = getComputedStyle(el);
    return { id: el.getAttribute('data-gear-cell'), filled: el.getAttribute('data-gear-filled'), worn: el.getAttribute('data-gear-worn'), tile: !!el.querySelector('img[src*="/icons/bag/equip-"]'), border: cs.borderTopColor, bg: cs.backgroundColor, hand: el.getAttribute('data-gear-active') };
  });
  return {
    peek: q('[data-gear-peek]') ? Number(q('[data-gear-peek]').getAttribute('data-gear-peek')) : 0,
    strip: inv && bag ? Math.round(inv.bottom - bag.bottom) : null,
    above: head && grid ? Math.round(grid.top - head.bottom) : null,
    below: grid && pet ? Math.round(pet.top - grid.bottom) : null,
    cells,
  };
});
function checkMarks(rec, who, m, upright) {
  const green = 'rgb(85, 185, 138)';
  const worn = m.cells.filter((c) => c.filled === '1' && !c.tile);
  const plain = m.cells.filter((c) => !(c.filled === '1' && !c.tile));
  rec.ok(`${who}: at least one worn slot to mark`, worn.length > 0, m.cells);
  rec.ok(`${who}: every worn slot on the green ground`, worn.every((c) => c.worn === 'fill' && c.bg.indexOf('rgba(85, 185, 138') === 0 && c.border !== green), worn);
  rec.ok(`${who}: empty slots plain`, plain.every((c) => !c.worn), plain);
  if (upright) {
    rec.ok(`${who}: the bag's next row peeks (no empty strip under it)`, m.peek >= 6 && m.strip !== null && m.strip <= 6, m);
    rec.ok(`${who}: the nine centred between the title and the Pet bar`, m.above !== null && m.below !== null && Math.abs(m.above - m.below) <= 3, m);
  }
}

/* the weapons worn and a shield (devtools.js kits), so there are worn slots to mark (mp-equipgreen's seed) */
async function wearSome(P, wsPort) {
  const id = await H.readState(P, (S) => S.myId);
  await H.armWorker(P, wsPort, id, ['bow', 'staff']).catch(() => null);
  await H.devOp(wsPort, 'kit', id, { what: 'weapons' }).catch(() => null);
  await P.page.waitForTimeout(1200);
  const r0 = await P.page.evaluate(() => !!(window._gameState.current.rpg || {}).weapon);
  if (!r0) { await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null); await P.page.waitForTimeout(1500); }
  await H.devOp(wsPort, 'kit', id, { what: 'shield' }).catch(() => null);
  await P.page.waitForTimeout(2500);
}

/* v2.3.6933 (card OG part 13): your ELO, ATK and DEF on Info, and the worker's own numbers beside them;
   v2.3.6935 (card OG part 15): read off the badges, and where they sit */
const sheetLook = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const box = q('[data-onebro-card] [data-stat-badges]');
  const e = q('[data-onebro-card] [data-stat-badge="elo"]'), a = q('[data-onebro-card] [data-stat-badge="atk"]'), d = q('[data-onebro-card] [data-stat-badge="def"]');
  const fig = box ? box.querySelector('[data-gear-figure]') : null;
  const r = (el) => (el ? el.getBoundingClientRect() : null);
  const fr = r(fig);
  const inside = !!fr && [e, a, d].every((el) => { const b = r(el); return b && b.left >= fr.left - 1 && b.right <= fr.right + 1 && b.top >= fr.top - 1 && b.bottom <= fr.bottom + 1; });
  /* v2.3.7113 (the owner's mockup, 2026-12-08): upright the three are a COLUMN at the card's left, the bro at their
     right: each row inside the card, left of the bro, none cut; ELO is its word, ATK and DEF their pictures */
  const colEl = q('[data-onebro-card] [data-stat-column]');
  const cardR = r(q('[data-onebro-card]'));
  const figC = q('[data-onebro-card] [data-gear-figure]');
  const fcr = r(figC);
  const column = !!colEl && !!cardR && !!fcr && colEl.scrollWidth <= colEl.clientWidth + 1 && [e, a, d].every((el) => {
    const b = r(el);
    /* v2.3.7115: the bro's box passes under the column by its clear quarter (midCard.js BODY_SPAN): each row
       ends before the bro's own body, the box's right three quarters */
    return b && b.left >= cardR.left - 1 && b.right <= fcr.right - 0.75 * fcr.width + 1 && b.top >= cardR.top - 1 && b.bottom <= cardR.bottom + 1 && parseFloat(getComputedStyle(el).fontSize) >= 11;
  });
  /* v2.3.7115 (the owner, the live card beside the mockup): the bro as tall as the room above the line */
  const tall = !!figC && !!fcr && Number(figC.getAttribute('data-size')) >= fcr.height - 2;
  const pics = (colEl ? [a, d] : [e, a, d]).every((el) => { const im = el && el.querySelector('img'); return !!(im && im.complete && im.naturalWidth > 0); });
  const lv = q('[data-onebro-card] [data-onebro-levels]');
  const levels = lv ? Array.from(lv.querySelectorAll('[data-onebro-chip]')).map((el) => {
    const im = el.querySelector('img');
    return { cat: el.getAttribute('data-onebro-chip'), lv: el.getAttribute('data-lv'), pic: !!(im && im.complete && im.naturalWidth > 0), words: el.textContent.trim() };
  }) : null;
  const S = window._gameState.current;
  return {
    column, tall, figH: fcr ? Math.round(fcr.height) : null, figSize: figC ? Number(figC.getAttribute('data-size')) : null, levels, bar: lv ? lv.querySelectorAll('span[aria-hidden="true"] > span').length : null,
    elo: e ? Number(e.getAttribute('data-n')) : null, style: box ? box.getAttribute('data-stat-badges') : null,
    atk: a ? Number(a.getAttribute('data-n')) : null, def: d ? Number(d.getAttribute('data-n')) : null,
    inside, pics, words: [e, a, d].map((el) => (el ? el.textContent : '')).join('|'),
    name: !!q('[data-onebro-card] [data-gear-who]'),
    short: !!q('[data-onebro-card] [data-stat-badges][data-inline]'),
    own: window.__btSheet ? window.__btSheet().own : null, slot: S && S.rpg ? S.rpg.activeSlot : null,
  };
});
/* v2.3.6935: what is lit */
const litLook = (P) => P.page.evaluate(() => {
  const cells = {};
  for (const el of document.querySelectorAll('[data-gear-cell]')) cells[el.getAttribute('data-gear-cell')] = el.getAttribute('data-stat-light') || '';
  const pts = document.querySelector('[data-stat-points]');
  return {
    cells, pts: pts ? pts.getAttribute('data-stat-points') : null, lane: pts ? pts.getAttribute('data-lane') : null,
    chips: document.querySelectorAll('[data-onebro-chip]').length,
    atk: !!document.querySelector('[data-stat-badge="atk"][data-lit]'), def: !!document.querySelector('[data-stat-badge="def"][data-lit]'),
    share: Array.from(document.querySelectorAll('[data-stat-share]')).map((el) => el.getAttribute('data-stat-share') + ':' + el.textContent),
    shown: window.__btHeroSection ? window.__btHeroSection.shown : null,
  };
});
async function waitSheet(P, ok, ms = 8000) {
  let v = await sheetLook(P);
  for (let t = 0; t < ms && !ok(v); t += 400) { await P.page.waitForTimeout(400); v = await sheetLook(P); }
  return v;
}
const agrees = (v, style) => !!v.own && !!v.own[style] && v.style === style && v.elo === v.own[style].elo && v.atk === v.own[style].atk && v.def === v.own[style].def && v.elo > 0;
const holdSlot = (P, slot) => P.page.evaluate((sl) => {
  const S = window._gameState.current; S.channel.send({ type: 'set_active_slot', payload: { slot: sl } }); S.rpg.activeSlot = sl; S._userCycledSlot = true;
}, slot);

async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}

/* v2.3.7241: keep playing the old five-button bar and weapon detail route.
   mp-broshow and mp-pointstraining exercise the current shortcuts. */
const BEFORE = 'broshow=0&pointstraining=0';

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Onebro', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true, query: BEFORE });
  try {
    if (!(await inWorld(P, rec, 'upright'))) return;
    await wearSome(P, wsPort);
    await H.unfoldBand(P);
    await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
    await P.page.waitForTimeout(1500);
    let a = await look(P);
    rec.ok('the row: no separate Bro button ' + JSON.stringify(a.navs), a.navs.length === 5 && !a.navs.some((n) => n.indexOf('hero:') === 0), a.navs);
    rec.ok('the first button is Bro (Gear\'s id)', a.navs[0] === 'dashboard:Bro', a.navs[0]);
    rec.ok('the card is Info with Sword, Bow, Staff', a.card === 'info' && JSON.stringify(a.chips) === '["sword","bow","staff"]', a);
    rec.ok('the Pet bar under the nine', a.pet, a);
    /* v2.3.6933: ELO, ATK and DEF of the weapon in hand; a swap changes all three; ATK opens Points */
    await holdSlot(P, 'melee');
    let sv = await waitSheet(P, (x) => x.style === 'melee' && x.elo > 0);
    rec.ok(`your ELO ${sv.elo}, ATK ${sv.atk}, DEF ${sv.def} over the bro, the sword's, the worker's numbers`, agrees(sv, 'melee'), sv);
    await shot(P, 'sheet-melee');
    await holdSlot(P, 'ranged');
    sv = await waitSheet(P, (x) => x.style === 'bow');
    rec.ok(`a swap to the bow: ELO ${sv.elo}, ATK ${sv.atk}, DEF ${sv.def}, the bow's`, agrees(sv, 'bow'), sv);
    /* v2.3.6935: the three are picture badges on the bro, the name line back over him */
    /* v2.3.7113 (the owner's mockup, 2026-12-08): the three a column at the bro's left, no name line, the weapons
       each a picture and its level (no box, no bar); `?midcard=0` was v2.3.6935's badges on the bro */
    rec.ok(`upright: ELO, ATK and DEF a column at the bro's left, inside the card, none cut, 11 px or more (${sv.words})`, sv.column && sv.pics && !sv.short, sv);
    rec.ok(`upright: the bro as tall as the room above the line (${sv.figSize} px in ${sv.figH}; v2.3.7115)`, sv.tall, sv);
    rec.ok('upright: no name line (the mockup)', !sv.name, sv);
    rec.ok('upright: the weapons are three pictures with their levels, no XP bar ' + JSON.stringify(sv.levels),
      Array.isArray(sv.levels) && sv.levels.length === 3 && sv.levels.every((x) => x.pic && x.words === x.lv) && sv.bar === 0, sv.levels);
    /* v2.3.6935: a tap on ATK lights the bow's cell, dims the rest, the lit points in the chips' place, no Points */
    const shown0 = await P.page.evaluate(() => window.__btHeroSection && window.__btHeroSection.shown);
    await click(P, '[data-stat-badge="atk"]');
    await P.page.waitForTimeout(700);
    let lt = await litLook(P);
    rec.ok('ATK lights the held bow, dims the rest, its points in the chips\' place ' + JSON.stringify(lt),
      lt.atk && lt.cells.bow === 'lit' && lt.cells.sword === 'dim' && lt.cells.shield === 'dim' && lt.pts === 'atk' && lt.lane === 'bow' && lt.chips === 0 && lt.share.some((x) => x.indexOf('bow:') === 0), lt);
    rec.ok('ATK opens nothing (no Points)', lt.shown === shown0, { shown0, now: lt.shown });
    await shot(P, 'lit-atk');
    await click(P, '[data-stat-badge="def"]');
    await P.page.waitForTimeout(700);
    lt = await litLook(P);
    rec.ok('DEF switches it: no weapon, no shield lit, its points the shared ones ' + JSON.stringify(lt),
      lt.def && !lt.atk && lt.cells.bow === 'dim' && lt.cells.shield === 'dim' && lt.pts === 'def' && lt.lane === 'shared', lt);
    await shot(P, 'lit-def');
    await click(P, '[data-stat-badge="def"]');
    await P.page.waitForTimeout(600);
    lt = await litLook(P);
    rec.ok('a second tap puts it out, the chips back', !lt.def && !lt.atk && !lt.pts && lt.chips === 3 && Object.values(lt.cells).every((v) => !v), lt);
    await click(P, '[data-stat-badge="atk"]');
    await P.page.waitForTimeout(500);
    const away = await P.page.evaluate(() => { const el = document.querySelector('[data-gear-eqhead]'); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    if (away) await P.page.touchscreen.tap(away.x, away.y);
    await P.page.waitForTimeout(600);
    lt = await litLook(P);
    rec.ok('a tap elsewhere puts it out', !!away && !lt.atk && !lt.pts && lt.chips === 3, { away, lt });
    /* the lit points are the way to Points now */
    await click(P, '[data-stat-badge="atk"]');
    await P.page.waitForTimeout(500);
    await click(P, '[data-stat-points]');
    await P.page.waitForTimeout(900);
    const shown = await P.page.evaluate(() => window.__btHeroSection && window.__btHeroSection.shown);
    rec.ok(`the lit points open Points (${shown})`, shown === 'Build', shown);
    await shot(P, 'lit-points');
    /* out of Points by its x, a player's road (it closes back to the band), then the one tab again */
    await click(P, '[data-bro-popup-close="Build"]');
    await P.page.waitForTimeout(700);
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
    await holdSlot(P, 'melee');
    await P.page.waitForTimeout(900);
    checkMarks(rec, 'upright', await gearMarks(P), true);
    await shot(P, 'info');
    await click(P, '[data-onebro-chip="sword"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('a chip opens its weapon\'s page, its stats', a.open === 'weapon' && a.weapon === 'sword' && a.stats > 5, a);
    await shot(P, 'sword');
    await click(P, '[data-onebro-back]');
    await P.page.waitForTimeout(500);
    a = await look(P);
    rec.ok('back: Info again', a.card === 'info' && !a.open, a);
    await click(P, '[data-onebro-tab="skills"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('Skills: the ten', a.card === 'skills' && a.skills === 10, a);
    rec.ok('upright: ten picture tiles, no words, named, inside the card ' + JSON.stringify(a.tiles),
      a.tiles && a.tiles.pics === 10 && a.tiles.words.length === 0 && a.tiles.named === 10 && a.tiles.inside && a.tiles.side >= 24, a.tiles);
    await shot(P, 'skills');
    await click(P, '[data-onebro-skill="fishing"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('a skill opens its page', a.open === 'life' && a.life === 'fishing', a);
    await shot(P, 'fishing');
    await click(P, '[data-onebro-back]');
    await click(P, '[data-onebro-tab="info"]');
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('more'); } catch (e) { /* none */ } });
    await P.page.waitForTimeout(1200);
    const more = await P.page.evaluate(() => Array.from(document.querySelectorAll('.bt-more-card')).map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20)));
    rec.ok('More holds Achievements and Homestead ' + JSON.stringify(more), more.some((t) => /Achiev/.test(t)) && more.some((t) => /Homestead/.test(t)), more);
    await shot(P, 'more');
    await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });

  } finally { await P.ctx?.close?.().catch(() => {}); }

  /* ── 2. sideways, from a fresh load; and `?onebro=0` beside it (a picture only) ── */
  /* v2.3.6935: the green ground is the one look (`?wornlook` gone), so no second pair of runs */
  for (const [who, query, vp] of [['Onebroside', '', [844, 390]], ['Twotabside', 'onebro=0', [844, 390]]]) {
    const Q = await H.newPlayer(browser, { name: who, wsPort, webPort, world: 'wheel', viewport: { width: vp[0], height: vp[1] }, touch: true, lookDefault: true, query: [query, BEFORE].filter(Boolean).join('&') });
    try {
      if (!(await inWorld(Q, rec, who))) continue;
      if (query !== 'onebro=0') await wearSome(Q, wsPort);
      await H.unfoldBand(Q);
      await Q.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
      await Q.page.waitForTimeout(1500);
      const a = await look(Q);
      if (!query) {
        rec.ok('sideways: the card is Info with its chips', a.card === 'info' && a.chips.length === 3, a);
        const sv = await waitSheet(Q, (x) => x.elo > 0);   /* v2.3.6933 */
        rec.ok(`sideways: ELO, ATK and DEF a row of badges beside the bro (${sv.words})`, sv.short && sv.pics && sv.elo > 0 && agrees(sv, sv.style), sv);
        await click(Q, '[data-onebro-tab="skills"]');
        await Q.page.waitForTimeout(900);
        const b = await look(Q);
        rec.ok('sideways: ten picture tiles, no words, inside the card ' + JSON.stringify(b.tiles),
          b.skills === 10 && b.tiles && b.tiles.pics === 10 && b.tiles.words.length === 0 && b.tiles.inside && b.tiles.side >= 20, b.tiles);
        await shot(Q, 'sideways-skills');
        await click(Q, '[data-onebro-tab="info"]');
        await Q.page.waitForTimeout(400);
      }
      else if (query === 'onebro=0') rec.ok('?onebro=0: Bro\'s own button back, no one-tab card', a.navs.some((n) => n.indexOf('hero:') === 0) && !a.card, a);
      if (query !== 'onebro=0') checkMarks(rec, who, await gearMarks(Q), vp[0] < vp[1]);
      await shot(Q, query === 'onebro=0' ? 'sideways-off' : 'sideways');
    } finally { await Q.ctx?.close?.().catch(() => {}); }
  }
}
