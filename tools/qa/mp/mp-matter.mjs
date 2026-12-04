/* ═══ v2.3.7140: THE MATTER TABLE, PLAYED (card MAT, PR 1) ═══
 *
 * The owner, 2026-12-03: one table for how things behave (hair, cloth,
 * leaf ...; src/game/matterTable.js, docs/ART-REMAKE-PLAN.md part 12).  Each
 * PR of card MAT proves its matter here on an upright phone in the world's
 * BroTown, moving by the table's rule (and, from PR 2, still with its switch
 * off).
 *
 * PR 1, CLOTH: the owner's look with the crimson cape worn on the page
 * (capeCatalog.js __btSetCape), standing south (the panels behind him, the
 * hood in front, neither tilted), then jogging east and west: the panels'
 * tilt read off the sprite each time is the cloth rule's for that facing
 * (east +0.75 rad, mirrored west -0.75: the shipped table, tables/look.js),
 * the hood's 0 (it rides the skull); and stopping, the tilt back to 0.  The
 * numbers are pinned against the old inline code by matter-table.test §3;
 * this is the drawn sprite agreeing on a real phone page.
 * Pictures: tools/qa/mp/out/matter-cape-{stand,east,west}.png.
 *
 * v2.3.7141 (PR 2), HAIR: the owner's afro, no hat, by default (on since
 * the owner liked it) (hairShots): running east and north the spring's offset moves off 0 and
 * stays within its 6 px; standing it is exactly 0; and with `?materials=0`
 * no spring exists.  The cape's page plays the switch off.
 *
 * v2.3.7142 (PR 3), LEAF: the Wheel's objects near him in BroTown (leafShots):
 * every one the world sways is leaf by the table, of its kind, no other
 * sways, and the swaying ones lean in the wind with their foot put.
 *
 * v2.3.7145, WALKING THROUGH (walkShots): with `?walkbend=1` the nearest bush
 * leans away from him standing either side of it; off, the wind's alone.
 *
 * v2.3.7149, HAIR WIND (hairWindShots): with `?hairwind=1`, standing, the
 * afro leans with the wind; off, it does not.
 *
 * v2.3.7148, CAPE WIND (capeWindShots): with `?capewind=1`, standing, the
 * cape's panels lean with the wind and the hood stays at 0.
 *
 * v2.3.7146, FLICKER (flickerShots): at night, with `?flicker=1` the light
 * fires cast flickers by the fire rule; off, the old slow breath.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';
import { leafSwayKind, WALK_BEND, FIRE_FLICKER } from '../../../src/game/matterTable.js';   /* v2.3.7142: the leaf rule, asked here of each object's id */

export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const OWNER_LOOK = `try {
  localStorage.setItem('bt-species', 'monkey'); localStorage.setItem('bt-skin', 'red');
  localStorage.setItem('bt-hair', 'afro'); localStorage.setItem('bt-haircolor', 'white');
  localStorage.setItem('bt-shirt', 'none'); localStorage.setItem('bt-gear-v3-shirt', 'none');
  localStorage.setItem('bt-pants', 'blue'); localStorage.setItem('bt-shoes', 'blue');
} catch (e) {}
/* this box can sit minutes on the loading screen untouched, and the page's idle logout then logs the bro out
   ("You were away") before the world is up: the test counts as input from the page's first moment */
setInterval(() => { const S = window._gameState && window._gameState.current; if (S) S._lastInputAt = Date.now(); }, 2000);`;

async function enter(browser, wsPort, webPort, rec, name, query, OUT) {
  const P = await H.newPlayer(browser, { name, wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', init: OWNER_LOOK, query });
  await H.enterWorld(P, 240000);   /* this box can take minutes to join (the loading screen's preloads) */
  /* v2.3.7148: a cold box can sit so long on the loading screen that the worker's idle sweep logs the session out
     ("You were away", worker side: the page's own keep-alive above cannot reach it); press "I'm back" (the banner's
     button, wsClient.js showResumeBanner) while waiting, as a player would */
  const comeBack = setInterval(() => { P.page.evaluate(() => { const b = document.querySelector('#bt-resume-banner button'); if (b) b.click(); }).catch(() => {}); }, 4000);
  const inWorld = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
    { timeout: 300000, label: 'into the world' }).catch(() => null);
  clearInterval(comeBack);
  if (!inWorld) writeFileSync(join(OUT, 'matter-stuck.png'), await P.page.screenshot());
  if (!inWorld) console.log('    not in the world: ' + JSON.stringify(await H.readState(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, myId: S.myId })).catch((e) => String(e))));
  rec.ok(name + ': in the world (guard)', !!inWorld, inWorld);
  if (!inWorld) return P;
  await P.page.waitForTimeout(5000);
  await H.closeNpcDialogue(P).catch(() => {});
  await P.page.evaluate(() => { const S = window._gameState.current; S.monsters = []; });
  P.inWorld = true;
  return P;
}
const stickOf = (P) => (x, y) => P.page.evaluate(([x, y]) => { const S = window._gameState.current; S.stickX = x; S.stickY = y; }, [x, y]);

/* ═══ v2.3.7141 (card MAT, PR 2): HAIR BOUNCES ═══
   The owner's afro (no hat, no cape) jogging east, then north, then standing: by default the spring's offset
   (display._matterSpring.o, in the art's 256 px) moves off 0 while he runs and comes back to exactly 0 standing, and
   the hair sprite's y is the placement's plus it; with `?materials=0` there is no spring at all (the hair placed as
   before).  Pictures: matter-hair-{on,off}-{east,stand}.png. */
async function hairShots(P, OUT, rec, on) {
  const tag = on ? 'on' : 'off';
  const read = () => P.page.evaluate(() => {
    const R = window._pixiRenderer;
    const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
    const h = d && d._hairSprite;
    const sp = d && d._matterSpring;
    return { hair: !!(h && h.visible), y: h ? +h.y.toFixed(3) : null, sy: h ? +Math.abs(h.scale.y).toFixed(4) : null,
      spring: sp ? { o: +sp.o.toFixed(3), v: +sp.v.toFixed(2) } : null, k: d && d._matterMemo && d._matterMemo.hair ? d._matterMemo.hair.k : null };
  });
  const stick = stickOf(P);
  const seen = [];
  await stick(1, 0);
  for (let i = 0; i < 16; i++) { await P.page.waitForTimeout(150); seen.push(await read()); }
  writeFileSync(join(OUT, 'matter-hair-' + tag + '-east.png'), await P.page.screenshot());
  await stick(0, -1);
  for (let i = 0; i < 8; i++) { await P.page.waitForTimeout(150); seen.push(await read()); }
  await stick(0, 0);
  await P.page.waitForTimeout(2500);
  const rest = await read();
  writeFileSync(join(OUT, 'matter-hair-' + tag + '-stand.png'), await P.page.screenshot());
  console.log('    hair (' + tag + ') running: ' + JSON.stringify(seen.map((r) => r.spring && r.spring.o)) + '; standing ' + JSON.stringify(rest));
  rec.ok('hair ' + tag + ': the afro drawn (guard)', seen.some((r) => r.hair), seen[0]);
  if (on) {
    rec.ok('hair on: the afro\'s strength read from the table (1, the owner\'s pick)', rest.k === 1, rest.k);
    rec.ok('hair on: running, the hair lags the head on its spring (its offset off 0)', seen.some((r) => r.spring && Math.abs(r.spring.o) > 0.05), seen.map((r) => r.spring));
    rec.ok('hair on: the offset held within the spring\'s 6 px of the art, running east and north', seen.every((r) => !r.spring || Math.abs(r.spring.o) <= 6 + 1e-6), seen.map((r) => r.spring));
    rec.ok('hair on: standing, the spring back to exactly 0 (nothing written)', !!(rest.spring && rest.spring.o === 0 && rest.spring.v === 0), rest);
  } else {
    rec.ok('hair off (?materials=0): no spring at all, the hair placed as before', seen.every((r) => r.spring === null) && rest.spring === null, rest);
  }
}

/* ═══ v2.3.7142 (card MAT, PR 3): LEAF SWAYS ═══
   The Wheel's objects within reach in BroTown: each one the world sways is one the matter table calls leaf, of the
   kind the table says (matterTable.js leafSwayKind, asked here of its id), and the others (stone, wood, buildings)
   carry no sway; the swaying ones lean in the wind (their skew moves over 3 s) and their foot stays put.  No switch:
   the same as before (matter-table.test §7 pins every catalog object). */
async function leafShots(P, rec) {
  await P.page.evaluate(() => { window.__btAmbienceOff = false; });
  await P.page.waitForTimeout(1500);
  const near = await P.page.evaluate(() => {
    const S = window._gameState.current, W = window.__btWheelObjects;
    if (!W) return null;
    return W.near(S.player.x, S.player.y, 1400).map((o) => ({ i: o.i, id: o.id, sway: (W.sprite(o.i) || {}).sway || null, drawn: !!W.sprite(o.i) })).filter((o) => o.drawn).slice(0, 80);
  });
  rec.ok('leaf: the Wheel\'s objects near him read (guard)', !!(near && near.length), near && near.length);
  if (!near || !near.length) return;
  const wrong = near.filter((o) => (o.sway || null) !== leafSwayKind(o.id));
  const leaf = near.filter((o) => o.sway);
  console.log('    leaf: ' + near.length + ' objects drawn near him, ' + leaf.length + ' sway: ' + JSON.stringify(leaf.slice(0, 8).map((o) => o.id + ':' + o.sway)) + '; disagreeing with the table: ' + JSON.stringify(wrong));
  rec.ok('leaf: every object that sways is leaf by the table, of the table\'s kind, and no other object sways', wrong.length === 0, wrong);
  const pick = leaf.slice(0, 6).map((o) => o.i);
  if (!pick.length) { rec.ok('leaf: a tree or bush in reach to watch (guard)', false, near.map((o) => o.id)); return; }
  const frames = [];
  for (let k = 0; k < 12; k++) {
    frames.push(await P.page.evaluate((ids) => ids.map((i) => { const s = window.__btWheelObjects.sprite(i); return s ? { skew: s.skew, x: s.x, y: s.y } : null; }), pick));
    await P.page.waitForTimeout(250);
  }
  const moved = pick.map((_, j) => { const v = frames.map((f) => f[j]).filter(Boolean); const sk = v.map((q) => q.skew);
    return { range: v.length ? Math.max(...sk) - Math.min(...sk) : 0, foot: v.length ? Math.max(...v.map((q) => Math.hypot(q.x - v[0].x, q.y - v[0].y))) : 0 }; });
  console.log('    leaf swaying: ' + JSON.stringify(moved.map((m) => ({ range: +m.range.toFixed(4), foot: +m.foot.toFixed(2) }))));
  rec.ok('leaf: the leaf leans in the wind (its skew moves), its foot stays put', moved.some((m) => m.range > 0.002) && moved.every((m) => m.foot < 0.5), moved);
}

/* ═══ v2.3.7145 (card MAT): A BUSH BENDS AS HE WALKS THROUGH IT ═══
   The nearest bush or flowers (the leaf rule's `shrub`): he stands just west of its foot, then just east, and its lean
   (the sprite's skew, a mean over 2.4 s) is read each time.  With `?walkbend=1` it leans away from him: east of the
   wind's lean when he is west, west when he is east (skew is minus the lean), so the two means differ by well over the
   wind's own swing; with the switch off the two are the wind's alone. */
async function walkShots(P, rec, on) {
  const tag = on ? 'on' : 'off';
  await P.page.evaluate(() => { window.__btAmbienceOff = false; });
  const near = await P.page.evaluate(() => {
    const S = window._gameState.current, W = window.__btWheelObjects;
    return W ? W.near(S.player.x, S.player.y, 1600).filter((o) => W.sprite(o.i)).map((o) => ({ i: o.i, id: o.id, x: o.x, y: o.y, d: Math.hypot(o.x - S.player.x, o.y - S.player.y) })) : [];
  });
  const bush = near.filter((o) => leafSwayKind(o.id) === 'shrub').sort((a, b) => a.d - b.d)[0];
  rec.ok('walk ' + tag + ': a bush or flowers near him (guard)', !!bush, near.slice(0, 10).map((o) => o.id));
  if (!bush) return;
  const side = async (dx) => {
    await H.glideTo(P, bush.x + dx, bush.y + 2, { timeoutMs: 30000 });
    await P.page.waitForTimeout(900);
    const at = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
    const sk = [];
    for (let k = 0; k < 12; k++) { sk.push(await P.page.evaluate((i) => { const s = window.__btWheelObjects.sprite(i); return s ? s.skew : null; }, bush.i)); await P.page.waitForTimeout(200); }
    const v = sk.filter((q) => typeof q === 'number');
    return { at: { dx: Math.round(at.x - bush.x), dy: Math.round(at.y - bush.y) }, mean: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
  };
  const west = await side(-22), east = await side(22);
  const diff = (west.mean != null && east.mean != null) ? west.mean - east.mean : null;
  console.log('    walk ' + tag + ' (' + bush.id + '): west ' + JSON.stringify(west) + ', east ' + JSON.stringify(east) + ', west - east ' + (diff == null ? null : diff.toFixed(4)));
  const placed = Math.abs(west.at.dx) < WALK_BEND.R && Math.abs(east.at.dx) < WALK_BEND.R && west.at.dx < 0 && east.at.dx > 0;
  rec.ok('walk ' + tag + ': he stood either side of it, within reach (guard)', placed, { west, east });
  if (!placed || diff == null) return;
  if (on) rec.ok('walk on (?walkbend=1): it leans away from him, the two sides differ well past the wind (west - east < -0.06 skew)', diff < -0.06, diff);
  else rec.ok('walk off: no bend, the two sides the wind\'s alone (|west - east| < 0.06)', Math.abs(diff) < 0.06, diff);
}

/* ═══ v2.3.7146 (card MAT): FIRE'S LIGHT FLICKERS AT NIGHT ═══
   At night (window.__btTod, over the harness's noon) beside BroTown's nearest lamp post, the first fire light the light map lays this frame (a lamp post's, worldFx.js;
   __btWorldFx().fire), read 16 times over 2.4 s: with `?flicker=1` it is the fire rule's flicker, inside 1 - DEPTH ..
   1 and moving by more than a few hundredths; without it, the old slow breath. */
async function flickerShots(P, rec, on) {
  const tag = on ? 'on' : 'off';
  /* the harness holds every page at noon (window.__btTod = 'day', over ?tod): night is set here, beside the nearest
     lamp post (a fire light the light map lays), and day put back after */
  const lamp = await P.page.evaluate(() => {
    const S = window._gameState.current, W = window.__btWheelObjects;
    const l = W ? W.near(S.player.x, S.player.y, 2400).filter((o) => /^lamp(-|$)/.test(String(o.id || ''))).sort((a, b) => Math.hypot(a.x - S.player.x, a.y - S.player.y) - Math.hypot(b.x - S.player.x, b.y - S.player.y))[0] : null;
    return l ? { x: l.x, y: l.y, id: l.id } : null;
  });
  if (lamp) await H.glideTo(P, lamp.x + 40, lamp.y + 30, { timeoutMs: 40000 });
  await P.page.evaluate(() => { window.__btTod = 'night'; });
  await P.page.waitForTimeout(2500);
  const seen = [];
  for (let k = 0; k < 16; k++) { seen.push(await P.page.evaluate(() => (window.__btWorldFx ? window.__btWorldFx().fire : null))); await P.page.waitForTimeout(150); }
  const night = await P.page.evaluate(() => (window.__btWorldFx ? window.__btWorldFx().night : null));
  await P.page.evaluate(() => { window.__btTod = 'day'; });
  console.log('    flicker ' + tag + ': by the lamp ' + JSON.stringify(lamp) + ', night ' + JSON.stringify(night));
  const v = seen.filter(Boolean);
  console.log('    flicker ' + tag + ': ' + JSON.stringify(v.map((f) => f.kind + ':' + f.fl.toFixed(3) + (f.flk ? '*' : ''))));
  rec.ok('flicker ' + tag + ': a fire\'s light at night near him (guard)', v.length >= 8, seen.slice(0, 3));
  if (v.length < 8) return;
  const fl = v.map((f) => f.fl), lo = Math.min(...fl), hi = Math.max(...fl);
  if (on) rec.ok('flicker on (?flicker=1): the fire rule\'s flicker, within its depth and moving', v.every((f) => f.flk) && lo >= 1 - FIRE_FLICKER.DEPTH - 1e-9 && hi <= 1 + 1e-9 && hi - lo > 0.03, { lo, hi });
  else rec.ok('flicker off: the old breath, no flicker', v.every((f) => !f.flk), v.slice(0, 3));
}

/* ═══ v2.3.7148 (card MAT): THE CAPE IN THE WIND ═══
   The crimson cape worn on the page, him standing facing south: the panels' (back sprite's) rotation read 16 times over
   3 s.  With `?capewind=1` it leans and moves with the wind, the hood (front sprite) at 0; without, both 0 (the cape's
   own checks on the off page). */
async function capeWindShots(P, rec) {
  await P.page.evaluate(() => { window.__btAmbienceOff = false; if (window.__btSetCape) window.__btSetCape('crimson'); });
  await P.page.evaluate(() => { const S = window._gameState.current; S.stickX = 0; S.stickY = 1; });
  await P.page.waitForTimeout(250);
  await P.page.evaluate(() => { const S = window._gameState.current; S.stickX = 0; S.stickY = 0; });
  await P.page.waitForTimeout(2500);
  const seen = [];
  for (let k = 0; k < 16; k++) {
    seen.push(await P.page.evaluate(() => { const R = window._pixiRenderer; const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
      const b = d && d._capeBackSprite, f = d && d._capeSprite;
      return { back: b && b.visible ? +b.rotation.toFixed(4) : null, front: f && f.visible ? +f.rotation.toFixed(4) : null }; }));
    await P.page.waitForTimeout(190);
  }
  console.log('    cape in the wind: ' + JSON.stringify(seen.map((r) => r.back)) + ' (hood ' + JSON.stringify(seen.map((r) => r.front).slice(0, 4)) + ')');
  const backs = seen.map((r) => r.back).filter((v) => typeof v === 'number');
  rec.ok('cape wind (guard): the cape worn, its panels drawn behind him', backs.length >= 8, seen.slice(0, 3));
  if (backs.length < 8) return;
  rec.ok('cape wind on (?capewind=1): standing, the panels lean with the wind and move, the hood stays at 0',
    backs.some((v) => Math.abs(v) > 0.003) && Math.max(...backs) - Math.min(...backs) > 0.002 && seen.every((r) => r.front === null || r.front === 0), { backs, front: seen.map((r) => r.front) });
}

/* ═══ v2.3.7149 (card MAT): HAIR IN THE WIND ═══
   The owner's afro (no hat, no cape: worn off first), him standing: the hair sprite's rotation read 16 times over 3 s.
   With `?hairwind=1` it leans and moves with the wind; the off page's hair stays at 0. */
async function hairWindShots(P, rec, on) {
  const tag = on ? 'on' : 'off';
  await P.page.evaluate(() => { window.__btAmbienceOff = false; if (window.__btSetCape) window.__btSetCape('none'); });
  await P.page.waitForTimeout(2500);
  const seen = [];
  for (let k = 0; k < 16; k++) {
    seen.push(await P.page.evaluate(() => { const R = window._pixiRenderer; const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
      const h = d && d._hairSprite; return h && h.visible ? +h.rotation.toFixed(4) : null; }));
    await P.page.waitForTimeout(190);
  }
  const v = seen.filter((x) => typeof x === 'number');
  console.log('    hair in the wind ' + tag + ': ' + JSON.stringify(seen));
  rec.ok('hair wind ' + tag + ' (guard): the afro drawn', v.length >= 8, seen);
  if (v.length < 8) return;
  if (on) rec.ok('hair wind on (?hairwind=1): standing, the afro leans with the wind and moves', v.some((x) => Math.abs(x) > 0.002) && Math.max(...v) - Math.min(...v) > 0.001, v);
  else rec.ok('hair wind off: the afro does not lean', v.every((x) => x === 0), v);
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  /* v2.3.7141: the hair with the switch on, on its own page */
  const Q = await enter(browser, wsPort, webPort, rec, 'MatterOn', 'walkbend=1&flicker=1&capewind=1&hairwind=1', OUT);   /* v2.3.7141: on by default (the owner liked it) */
  try { if (Q.inWorld) { await hairShots(Q, OUT, rec, true); await walkShots(Q, rec, true); await flickerShots(Q, rec, true); await capeWindShots(Q, rec); await hairWindShots(Q, rec, true); } } finally { await Q.ctx.close().catch(() => {}); }
  const P = await enter(browser, wsPort, webPort, rec, 'Matter', 'materials=0', OUT);   /* the off-ramp */
  try {
    if (!P.inWorld) return;
    await hairShots(P, OUT, rec, false);   /* v2.3.7141: the switch off: the hair as before */
    await leafShots(P, rec);   /* v2.3.7142: the trees and bushes by the leaf rule */
    await walkShots(P, rec, false);   /* v2.3.7145: no bend with the switch off */
    await flickerShots(P, rec, false);   /* v2.3.7146: the old breath with the switch off */
    await hairWindShots(P, rec, false);   /* v2.3.7149: no lean with the switch off */
    const worn = await P.page.evaluate(() => { if (!window.__btSetCape) return false; window.__btSetCape('crimson'); return true; });
    rec.ok('the crimson cape worn on the page (guard)', worn, worn);
    await P.page.waitForTimeout(3000);
    const read = () => P.page.evaluate(() => {
      const R = window._pixiRenderer;
      const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
      const one = (s) => (s && s.visible ? { rot: +s.rotation.toFixed(4), x: +s.x.toFixed(2) } : null);
      const S = window._gameState.current;
      return { front: d ? one(d._capeSprite) : null, back: d ? one(d._capeBackSprite) : null, pose: S._myPose || null, k: d && d._matterMemo && d._matterMemo.cape ? d._matterMemo.cape.k : null };
    });
    const stick = stickOf(P);
    const shot = async (tag) => { writeFileSync(join(OUT, 'matter-cape-' + tag + '.png'), await P.page.screenshot()); };
    /* standing south */
    await stick(0, 1); await P.page.waitForTimeout(250); await stick(0, 0); await P.page.waitForTimeout(1500);
    const stand = await read();
    await shot('stand');
    console.log('    standing south: ' + JSON.stringify(stand));
    rec.ok('standing south: the panels behind and the hood in front, neither tilted (cloth\'s rule: no swing standing)',
      !!(stand.front && stand.back && stand.front.rot === 0 && stand.back.rot === 0), stand);
    rec.ok('the cape\'s strength read once from the table (1: today\'s swing)', stand.k === 1, stand.k);
    /* jogging east, then west: the tilt the table gives */
    const jog = async (x, tag) => {
      await stick(x, 0);
      const seen = [];
      for (let i = 0; i < 6; i++) { await P.page.waitForTimeout(300); seen.push(await read()); }
      await shot(tag);
      await stick(0, 0);
      await P.page.waitForTimeout(1500);
      return { seen, after: await read() };
    };
    const tiltOf = (r) => (r.back || r.front || {}).rot;
    const east = await jog(1, 'east');
    console.log('    jogging east: ' + JSON.stringify(east.seen.map(tiltOf)) + '; stopped ' + JSON.stringify(east.after));
    rec.ok('jogging east: the panels swing +0.75 rad by cloth\'s rule (the shipped east tilt)', east.seen.some((r) => Math.abs(tiltOf(r) - 0.75) < 1e-3), east.seen);
    rec.ok('jogging east: the hood rides the skull (tilt 0)', east.seen.every((r) => !r.back || !r.front || r.front.rot === 0), east.seen);
    rec.ok('stopped: the swing back to 0', tiltOf(east.after) === 0, east.after);
    const west = await jog(-1, 'west');
    console.log('    jogging west: ' + JSON.stringify(west.seen.map(tiltOf)));
    rec.ok('jogging west (mirrored east): the panels swing -0.75 rad', west.seen.some((r) => Math.abs(tiltOf(r) + 0.75) < 1e-3), west.seen);
  } finally {
    await P.ctx.close().catch(() => {});
  }
}
