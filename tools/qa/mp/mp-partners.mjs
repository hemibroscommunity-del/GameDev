/* ═══ v2.3.6985: EACH STAT'S PARTNER ON ITS POWER CARD, PLAYED (card PTS PR 6) ═══
 *
 * docs/specs/six-points.md (g) 5: "the owner sees on a phone, for each of
 * the 13, what completes it and that a stat jumps when they put it on."  The
 * owner's menus (`menus3=1`), the world (BroTown), an upright iPhone by touch:
 *
 *   1. the worker says caps.partners; Bro · Power opens on Sword: its six
 *      cards each say a partner ("Full · ..." or "4/5 · ..."), inside the card;
 *   2. the Body lane: its seven cards each say one; no shield yet, so Dodge
 *      reads Full and Stamina 4/5; a Stamina point placed through the draft
 *      and Apply; a card touched says its partner whole under the cards;
 *   3. THE JUMP: a shield put in the hand (the worker's own Test panel lever,
 *      the tutorial's Pine Shield into the bag, worn as the bag's Equip wears
 *      it, mp-shieldgem's way): Stamina turns Full,
 *      Dodge 4/5, and the stamina bar grows (the worker's number; the page's
 *      own prediction is held to it by mirror-audit's ONE_FORMULA and
 *      PARTNERS checks).
 *
 * Pictures (deviceScaleFactor 1): tools/qa/out/partners-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

const box = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null; }, sel);
/* every card: its stat, its partner line's answer and words, and whether the line sits inside the card */
const cards = (P) => P.page.evaluate(() => Array.from(document.querySelectorAll('[data-m3-stat]')).map((c) => {
  const l = c.querySelector('[data-m3-partner]');
  const add = c.querySelector('[data-m3-stage]');
  const a = add ? add.getBoundingClientRect() : null, b = l ? l.getBoundingClientRect() : null;
  return { stat: c.getAttribute('data-m3-stat'), partner: l ? l.getAttribute('data-m3-partner') : null, words: l ? l.textContent : '',
    inside: !!(a && b && b.width > 0 && b.left >= a.left - 1 && b.right <= a.right + 1 && b.bottom <= a.bottom + 1) };
}));
const of = (list, stat) => list.find((c) => c.stat === stat) || {};
async function tap(P, sel) {
  const b = await box(P, sel);
  if (!b) return false;
  await P.page.touchscreen.tap(b.x + b.w / 2, b.y + b.h / 2);
  await P.page.waitForTimeout(450);
  return true;
}
async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'partners-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
const until = (P, fn, ok, ms, label) => H.waitFor(P, fn, ok, { timeout: ms, label }).catch(() => null);

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Partnerphone', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, query: 'menus3=1' });
  try {
    await H.enterWorld(P);
    const w = await until(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, 150000, 'in the world');
    rec.ok('in the world (BroTown), never the old map', !!w, w);
    if (!w) return;
    await P.page.waitForFunction(() => !!(window.__btMenus3 && window.__btMenus3.on()), null, { timeout: 30000 }).catch(() => {});
    await P.page.waitForTimeout(1500);
    const cap = await H.readState(P, (S) => !!(S._serverCaps && S._serverCaps.partners));
    rec.ok('the worker says caps.partners', cap === true, cap);

    /* points waiting and a sword in hand (mp-menus3power's way: the worker's levers).
       v2.3.6992 (card PTS part 11): the deal as it is live, six points a level:
       Sword 5's 24 points in the one pot, which the Body lane spends (shared
       or free: src/data/prog3.js prog3PoolShared).  It threw `sixpoints: false`
       before the stack landed, to deal the old 3 + 3, and waited for shared
       points the live deal never makes: red at its seed, 3 checks with it. */
    const id = await H.readState(P, (S) => S.myId);
    for (let i = 0, k = null; i < 20 && !(k && k.ok); i++) {   /* v2.3.6992: the same gap as the deal's, below */
      if (i) await P.page.waitForTimeout(750);
      k = await H.devOp(wsPort, 'kit', id, { what: 'weapons' }).catch(() => null);
    }
    await P.page.waitForTimeout(1200);
    const hasW = await P.page.evaluate(() => !!(window._gameState.current.rpg || {}).weapon);
    if (!hasW) { await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null); await P.page.waitForTimeout(1500); }
    /* v2.3.6992: the lever retried until it answers ok: the page rejoins once
       soon after it enters the world, and a lever in that gap answers "player
       not online" (seen: the seed dealt nothing, ever, on this box) */
    let dealt = null;
    for (let i = 0; i < 20 && !(dealt && dealt.ok); i++) {
      if (i) await P.page.waitForTimeout(750);
      dealt = await H.devOp(wsPort, 'combat', id, { skill: 'sword', level: 5, deal: true }).catch((e) => ({ err: String(e) }));
    }
    const pts = await until(P, (S) => { const p = (S.rpg && S.rpg.prog3) || {}; return { body: (p.shared || 0) + (p.free || 0), shared: p.shared || 0, free: p.free || 0, shield: !!(S.rpg && S.rpg.shield) }; }, (v) => v.body > 0, 15000, 'points');
    const seenP3 = pts || await H.readState(P, (S) => { const p = (S.rpg && S.rpg.prog3) || {}; return { id: S.myId, shared: p.shared, free: p.free, freeBy: p.freeBy, pool: p.pool, sk: p.sk && p.sk.sword }; }).catch(() => null);
    rec.ok('points the Body can spend waiting (the six points\' pot), and no shield in hand', !!pts && !pts.shield, { pts, dealt, seen: seenP3 });

    /* 1. Sword's six */
    await P.page.evaluate(() => window.__btMenus3.go('hud.face'));
    await P.page.waitForTimeout(900);
    let list = await cards(P);
    rec.ok('Sword: six cards, each saying its partner ("Full · ..." or "4/5 · ..."), inside its card',
      list.length === 6 && list.every((c) => (c.partner === 'full' && /^Full · /.test(c.words)) || (c.partner === 'part' && /^4\/5 · /.test(c.words))) && list.every((c) => c.inside), list);
    rec.ok('Sword: Elemental says a gem, Speed a storm gem, Range a wind gem (none set: 4/5)',
      of(list, 'elem').partner === 'part' && /gem/.test(of(list, 'elem').words) && /storm gem/.test(of(list, 'aspd').words) && /wind gem/.test(of(list, 'range').words), list);
    await shot(P, 'sword');

    /* 2. the Body's seven */
    await tap(P, '[data-m3-lane="body"]');
    list = await cards(P);
    rec.ok('Body: seven cards, each saying its partner, inside its card', list.length === 7 && list.every((c) => c.partner === 'full' || c.partner === 'part') && list.every((c) => c.inside), list);
    rec.ok('Body, no shield: Dodge Full (a free off hand), Stamina 4/5 (a shield)', of(list, 'dodge').partner === 'full' && of(list, 'stam').partner === 'part' && /shield/.test(of(list, 'stam').words), { dodge: of(list, 'dodge'), stam: of(list, 'stam') });
    /* a Stamina point, through the draft and Apply */
    const st0 = await H.readState(P, (S) => ({ pts: ((S.rpg.prog3 || {}).alloc || {}).stam || 0, max: S.rpg.maxStamina }));
    await tap(P, '[data-m3-stage="stam"]');
    const focus = await P.page.evaluate(() => { const f = document.querySelector('[data-m3-partner-focus]'); return f ? { k: f.getAttribute('data-m3-partner-focus'), t: f.textContent } : null; });
    rec.ok('a touched card says its partner whole under the cards ("4/5 now: full with a shield.")', !!focus && focus.k === 'part' && /^4\/5 now: full with a shield/.test(focus.t), focus);
    await shot(P, 'body');
    await tap(P, '[data-m3-apply]');
    const st1 = await until(P, (S) => ({ pts: ((S.rpg.prog3 || {}).alloc || {}).stam || 0, max: S.rpg.maxStamina }), (v) => v.pts === st0.pts + 1, 15000, 'a stamina point');
    rec.ok('the Stamina point lands (the worker\'s), its bar at four fifths of a point', !!st1 && st1.max > st0.max, { st0, st1 });

    /* 3. the jump: a shield in the hand */
    /* the tutorial's Pine Shield into the bag (the worker's lever), worn as the
       bag's Equip wears it (mp-shieldgem's way: onto the arm, the worker told) */
    const kit = await H.devOp(wsPort, 'kit', id, { what: 'shield' }).catch(() => null);
    const pine = await until(P, (S) => ((S.rpg && S.rpg.shieldStash) || []).filter((p) => p && p.gid && /Pine Shield/.test(p.name || '')).map((p) => p.gid)[0] || null, (v) => !!v, 15000, 'the shield in the bag');
    if (pine) {
      await P.page.evaluate((gid) => {
        const S = window._gameState.current;
        const R = S.rpg;
        const i = R.shieldStash.findIndex((p) => p && p.gid === gid);
        if (R.shield) R.shieldStash.push(R.shield);
        R.shield = R.shieldStash.splice(i, 1)[0];
        S.channel.send({ type: 'shield_wear', payload: { gid } });
      }, pine);
    }
    const st2 = await until(P, (S) => ({ shield: !!S.rpg.shield, max: S.rpg.maxStamina }), (v) => v.shield && st1 && v.max > st1.max, 15000, 'the shield and the bar');
    rec.ok('a shield put in the hand: the stamina bar grows (the worker\'s number)', !!st2, { kit: kit && kit.shield, pine, st1, st2 });
    /* v2.3.6992: the OPEN page turns by itself (v2.3.6990: it reads the live
       character and looks once a second, menus3Power.js powerSeenKey): no tab,
       no leaving; 8 s of room for a slow box, the look being once a second */
    const turned = await until(P, () => { const c = document.querySelector('[data-m3-stat="stam"] [data-m3-partner]'); return c ? c.getAttribute('data-m3-partner') : null; }, (v) => v === 'full', 8000, 'the open page turned');
    rec.ok('the open page turns by itself, no tab and no leaving: Stamina Full (v2.3.6990)', turned === 'full', { turned });
    /* the owner's way: the shield is worn from Bro · Gear, then back to Power
       (the panel draws a section when it opens it; the Body lane is kept) */
    const tabs = [];
    for (let i = 0; i < 6; i++) {
      tabs.push([await tap(P, '[data-menus3-tab="gear"]'), await tap(P, '[data-menus3-tab="power"]')]);
      if (!(await box(P, '[data-m3-stat="stam"]'))) await tap(P, '[data-m3-lane="body"]');
      list = await cards(P);
      if (of(list, 'stam').partner === 'full') break;
      await P.page.waitForTimeout(800);
    }
    const seen = await H.readState(P, (S) => ({ shield: !!(S.rpg && S.rpg.shield), gid: S.rpg && S.rpg.shield ? S.rpg.shield.gid || null : null, max: S.rpg.maxStamina }));
    rec.ok('...and back on Power from the Gear tab the cards have turned: Stamina Full, Dodge 4/5', of(list, 'stam').partner === 'full' && /^Full · a shield/.test(of(list, 'stam').words) && of(list, 'dodge').partner === 'part', { stam: of(list, 'stam'), dodge: of(list, 'dodge'), tabs, seen });
    await shot(P, 'shield');
  } finally {
    await P.page.context().close().catch(() => {});
  }
}
