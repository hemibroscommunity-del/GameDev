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
 *      every worn slot green, empty ones plain: the outline (the default)
 *      and `?wornlook=fill`, upright and sideways.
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
function checkMarks(rec, who, m, lookWord, upright) {
  const green = 'rgb(85, 185, 138)';
  const worn = m.cells.filter((c) => c.filled === '1' && !c.tile);
  const plain = m.cells.filter((c) => !(c.filled === '1' && !c.tile));
  rec.ok(`${who}: at least one worn slot to mark`, worn.length > 0, m.cells);
  rec.ok(`${who}: every worn slot green (${lookWord})`, worn.every((c) => c.worn === lookWord && (lookWord === 'line' ? c.border === green : c.bg.indexOf('rgba(85, 185, 138') === 0)), worn);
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

/* v2.3.6933 (card OG part 13): your ELO, ATK and DEF on Info, and the worker's own numbers beside them */
const sheetLook = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const e = q('[data-onebro-card] [data-sheet-elo]'), a = q('[data-sheet-atk]'), d = q('[data-sheet-def]');
  const S = window._gameState.current;
  return {
    elo: e ? Number(e.getAttribute('data-sheet-elo')) : null, style: e ? e.getAttribute('data-sheet-style') : null,
    atk: a ? Number(a.getAttribute('data-sheet-atk')) : null, def: d ? Number(d.getAttribute('data-sheet-def')) : null,
    name: !!q('[data-onebro-card] [data-gear-name], [data-onebro-card] [data-hero-name]'),
    short: !!q('[data-sheet-short]'),
    own: window.__btSheet ? window.__btSheet().own : null, slot: S && S.rpg ? S.rpg.activeSlot : null,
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

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Onebro', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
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
    await click(P, '[data-sheet-atk]');
    await P.page.waitForTimeout(900);
    const shown = await P.page.evaluate(() => window.__btHeroSection && window.__btHeroSection.shown);
    rec.ok(`ATK opens Points (${shown})`, shown === 'Build', shown);
    await shot(P, 'sheet-atk-points');
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
    await holdSlot(P, 'melee');
    await P.page.waitForTimeout(900);
    checkMarks(rec, 'upright', await gearMarks(P), 'line', true);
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
  /* v2.3.6929: and the green ground (`?wornlook=fill`), upright and sideways (pictures onebro-fill*.png) */
  for (const [who, query, vp] of [['Onebroside', '', [844, 390]], ['Twotabside', 'onebro=0', [844, 390]], ['Onebrofill', 'wornlook=fill', [390, 844]], ['Onebrofillside', 'wornlook=fill', [844, 390]]]) {
    const Q = await H.newPlayer(browser, { name: who, wsPort, webPort, world: 'wheel', viewport: { width: vp[0], height: vp[1] }, touch: true, lookDefault: true, query });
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
        rec.ok(`sideways: ELO, ATK and DEF in the name line's row (${sv.elo}, ${sv.atk}, ${sv.def})`, sv.short && sv.elo > 0 && agrees(sv, sv.style), sv);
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
      if (query !== 'onebro=0') checkMarks(rec, who, await gearMarks(Q), query ? 'fill' : 'line', vp[0] < vp[1]);
      await shot(Q, query === 'onebro=0' ? 'sideways-off' : query ? (vp[0] < vp[1] ? 'fill' : 'fill-sideways') : 'sideways');
    } finally { await Q.ctx?.close?.().catch(() => {}); }
  }
}
