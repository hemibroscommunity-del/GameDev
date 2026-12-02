/* ═══ v2.3.6960: LIT 2D, LOOKED AT (card LIT, PR 1) ═══
 *
 * The world's things lit as if they had depth (src/rendering/litShape.js):
 * an upright phone (390 x 844 at 3x) in the world's BroTown, photographed by
 * day lit, by night lit, and with `?lit=0` (today's picture).  This box draws
 * in software, where lit stays flat by default (TRAPS §225), so the lit
 * pictures ask `?lit=1`.  Read off the probe: lit on, shapes laid under the
 * pages that loaded, their MB.
 * Pictures: tools/qa/mp/out/litlook-{day,night,off}.png.
 * BT_QA_LIT_ONLY=day|night|off takes one picture.
 *
 * v2.3.6961 (card LIT, PR 2): AND A MONSTER.  `monster`: at the Flame
 * Fields' inner end (mp-membudget's fight), the bro untouchable, its looks
 * loaded as it walks, beside the nearest monster: by day, by night (the
 * lever), and mid-hit (a swing landing: the flash and the chips over the
 * light); the probe's strips with their shape under them.  `monster-off`:
 * the same with `?lit=0`, no shape fetched.
 * Pictures: litlook-monster-{day,night,hit}.png, litlook-monster-off-day.png.
 *
 * v2.3.6962 (card LIT, PR 3): AND THE CHARACTERS.  `bro`: the bro standing
 * in BroTown with the townsfolk round him, by day, the same instant with no
 * light (every weight 0: the flat picture through the lit program), by night
 * (the lever), and walking; the look sheets made with their shape rows
 * (`__btLookPalette().litShaped`).  `bro-off`: `?lit=0`, no shape fetched, no
 * row added.  Each picture also cropped round the bro, 4x
 * (litlook-bro-*-crop.png).
 */
import * as H from './harness.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const SHOTS = [
  { name: 'day', query: 'lit=1&tod=day', lit: true },
  /* the world is held at daylight (timeOfDay.js setAlwaysDay): the night's
     light held by hand -- no sun, the moon, a lantern at the player */
  { name: 'night', query: 'lit=1', lit: true, hold: { sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.42, r: 260, a: 1 }] } },
  { name: 'off', query: 'lit=0&tod=day', lit: false },
  /* the woods (the commons' oaks and orchards): asked by BT_QA_LIT_ONLY=woods or woods-off only */
  { name: 'woods', query: 'lit=1', lit: true, woods: true, asked: true },
  { name: 'woods-off', query: 'lit=0', lit: false, woods: true, asked: true },
  /* v2.3.6961: a monster, lit and flat */
  { name: 'monster', query: 'lit=1', lit: true, monster: true },
  { name: 'monster-off', query: 'lit=0', lit: false, monster: true },
  /* v2.3.6962: the characters, lit and flat */
  { name: 'bro', query: 'lit=1', lit: true, bro: true },
  { name: 'bro-off', query: 'lit=0', lit: false, bro: true },
];

/* v2.3.6962: the bro's place on the screen (CSS px), for a crop round him */
const broOnScreen = (P) => P.page.evaluate(() => {
  const S = window._gameState && window._gameState.current;
  const c = window.__btCamSnap ? window.__btCamSnap() : null;
  const me = S && S.player ? { x: S.player.x, y: S.player.y } : null;
  /* the world's scale from the camera as drawn (worldContainer at -camera x scale) */
  const k = c && c.cx ? -c.rawX / c.cx : 0;
  const cv = document.querySelector('canvas');
  const b = cv ? cv.getBoundingClientRect() : { left: 0, top: 0 };
  return { me, at: me && k > 0 ? { x: b.left + c.x + me.x * k, y: b.top + c.y + me.y * k, k } : null };
});
async function shotBro(P, OUT, name, rec) {
  await P.page.screenshot({ path: join(OUT, 'litlook-' + name + '.png') });
  /* a crop round the bro (his feet at his place), at the phone's own 3x */
  const w = await broOnScreen(P).catch(() => null);
  const at = w && w.at ? w.at : { x: 195, y: 420 };
  const clip = { x: Math.max(0, Math.round(at.x - 60)), y: Math.max(0, Math.round(at.y - 130)), width: 120, height: 150 };
  await P.page.screenshot({ path: join(OUT, 'litlook-' + name + '-crop.png'), clip });
  return at;
}

/* v2.3.6961: the nearest live monster, and where the player is (mp-membudget's) */
const near = (P) => P.page.evaluate(() => {
  const S = window._gameState.current;
  if (!S || !S.player) return null;
  let m = null, d = Infinity;
  for (const x of S.monsters || []) {
    if (!x || x.alive === false || x.dead) continue;
    const dd = Math.hypot(x.x - S.player.x, x.y - S.player.y);
    if (dd < d) { d = dd; m = { x: x.x, y: x.y, d: dd, type: x.type || x.kind || null }; }
  }
  return { px: S.player.x, py: S.player.y, m };
});
const tapSwing = (P) => P.page.evaluate(() => {
  const el = document.querySelector('[data-joyzone="R"]');
  if (!el) return false;
  const b = el.getBoundingClientRect(), x = b.left + b.width * 0.5, y = b.top + b.height * 0.4;
  const mk = (t) => new TouchEvent(t, { bubbles: true, cancelable: true,
    touches: t === 'touchend' ? [] : [new Touch({ identifier: 52, target: el, clientX: x, clientY: y })],
    changedTouches: [new Touch({ identifier: 52, target: el, clientX: x, clientY: y })] });
  el.dispatchEvent(mk('touchstart'));
  el.dispatchEvent(mk('touchend'));
  return true;
});

/* v2.3.6961: to the Flame Fields' monsters, untouchable, the commons' gate open (mp-membudget's way) */
async function toMonsters(P, wsPort, rec, name) {
  const myId = await H.readState(P, (S) => S.myId);
  await H.devOp(wsPort, 'quests', myId).catch(() => null);
  await P.page.evaluate(() => {
    const keep = () => {
      const S = window._gameState && window._gameState.current, R = S && S.rpg;
      if (!R) return;
      if (!R._quests || typeof R._quests !== 'object') R._quests = {};
      if (!R._quests.tut_1) R._quests.tut_1 = true;
    };
    keep();
    window.__litGate = setInterval(keep, 100);
  });
  await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 8 }).catch(() => null);
  const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
  const at = WHEEL_SPAWNS.ember.points[0];
  await H.glideTo(P, at[0], at[1] + 40);
  /* the looks in (wheelMonsterArt.js) */
  const t0 = Date.now();
  let looks = null;
  while (Date.now() - t0 < 120000) {
    looks = await P.page.evaluate(() => (window.__btWheelArt ? window.__btWheelArt() : null)).catch(() => null);
    if (looks && looks.ready > 0 && looks.loading === 0) break;
    await P.page.waitForTimeout(1000);
  }
  /* beside the nearest */
  let s = null;
  for (let i = 0; i < 6; i++) {
    s = await near(P).catch(() => null);
    if (!s || !s.m) { await P.page.waitForTimeout(1500); continue; }
    if (s.m.d < 160) break;
    await H.glideTo(P, s.m.x + 110, s.m.y + 30).catch(() => null);   /* to its right: the monster left of the bro, in the open */
  }
  await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 8 }).catch(() => null);
  rec.ok(name + ': a monster beside the bro (guard)', !!(s && s.m && s.m.d < 400), { looks, near: s });
  return !!(s && s.m);
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const only = process.env.BT_QA_LIT_ONLY || '';
  for (const s of SHOTS) {
    if (only ? !only.split(',').includes(s.name) : s.asked) continue;
    const P = await H.newPlayer(browser, { name: 'Lit' + s.name, wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', query: s.query });
    try {
      await H.enterWorld(P);
      const ok = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
        { timeout: 90000, label: 'into the world (' + s.name + ')' }).catch(() => null);
      rec.ok(s.name + ': in the world (guard)', !!ok, ok);
      if (!ok) continue;
      if (s.woods) {
        const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
        const at = WHEEL_SPAWNS.verdant.points[0];
        await H.glideTo(P, at[0], at[1]);
      }
      if (s.bro) {
        await P.page.waitForTimeout(6000);
        const lp = await P.page.evaluate(() => (window.__btLookPalette ? window.__btLookPalette() : null));
        const pick = lp ? { on: lp.on, ok: lp.ok, lit: lp.lit, litSheets: lp.litSheets, litShaped: lp.litShaped, litShapeSets: lp.litShapeSets,
          litShapeKB: +(lp.litShapeBytes / 1024).toFixed(1), litShapeMiss: lp.litShapeMiss, litFallback: lp.litFallback, litHeld: lp.litHeld, litWaitMs: lp.litWaitMs, looks: lp.looks, drawn: lp.drawn, sheets: lp.sheets, pageMB: lp.atlas && lp.atlas.pageMB, linkError: lp.linkError } : null;
        console.log('    the look sheets: ' + JSON.stringify(pick));
        if (s.lit) rec.ok(s.name + ': the look program lit, the character sheets made with their shapes', !!(pick && pick.ok && pick.lit === true && pick.litShaped > 100 && !pick.litShapeMiss), pick);
        else rec.ok(s.name + ': lit off, no character shape fetched or laid', !!(pick && pick.ok && !pick.lit && pick.litSheets === 0 && pick.litShapeSets === 0), pick);
        await shotBro(P, OUT, s.name + '-day', rec);
        if (s.lit) {
          /* one frame of each family, lit and flat in the same instant, off screen (lookPalette.js __btLitLookAB) */
          for (const [set, sheet, frame] of [['body', 'jog-south', 3], ['body', 'stand-east', 0], ['shirt', 'jog-south', 3], ['gearwalk', 'chest-jog-south', 3], ['heads', 'hair-afro', 3], ['standin', 'sword-east-torso', 4], ['skills', 'cook-south', 2], ['weapons', 'swing-east', 4]]) {
            const ab = await P.page.evaluate((q) => (window.__btLitLookAB ? window.__btLitLookAB(q) : null), { set, sheet, frame, picture: true }).catch((e) => ({ error: String(e) }));
            if (ab && ab.picture) { writeFileSync(join(OUT, 'litlook-ab-' + set + '-' + sheet + '.png'), Buffer.from(ab.picture.split(',')[1], 'base64')); delete ab.picture; }
            console.log('    ' + set + '/' + sheet + ', lit against flat: ' + JSON.stringify(ab));
            rec.ok(s.name + ': ' + set + '/' + sheet + ' changes under the sun, lighter on its left than its right',
              !!(ab && ab.ok && ab.changed > ab.solid * 0.1 && ab.left > ab.right), ab);
          }
          await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
          await P.page.waitForTimeout(800);
          await shotBro(P, OUT, s.name + '-unlit', rec);
          await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), { sunK: 0, moonK: 1, lamps: [{ fx: 0.62, fy: 0.36, r: 260, a: 1 }] });
          await P.page.waitForTimeout(800);
          await shotBro(P, OUT, s.name + '-night', rec);
          await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
          const me = await broOnScreen(P);
          if (me && me.me) {
            await H.glideTo(P, me.me.x + 30, me.me.y + 120).catch(() => null);
            await P.page.waitForTimeout(500);
            await shotBro(P, OUT, s.name + '-after-walk', rec);
          }
        }
        continue;
      }
      if (s.monster) {
        await toMonsters(P, wsPort, rec, s.name);
        await P.page.waitForTimeout(3000);
        const lit = await P.page.evaluate(() => (window.__btLit ? window.__btLit() : null));
        if (s.lit) rec.ok(s.name + ': lit on, the monsters\' strips made with their shape', !!(lit && lit.on && lit.strips > 0), lit);
        if (s.lit) {
          /* one frame lit and flat in the same instant: lit, and the right way out (the sun at the upper left) */
          const ab = await P.page.evaluate(() => (window.__btLitStripAB ? window.__btLitStripAB({ picture: true }) : null)).catch((e) => ({ error: String(e) }));
          if (ab && ab.picture) { writeFileSync(join(OUT, 'litlook-monster-ab.png'), Buffer.from(ab.picture.split(',')[1], 'base64')); delete ab.picture; }
          console.log('    a monster frame, lit against flat (litlook-monster-ab.png): ' + JSON.stringify(ab));
          rec.ok(s.name + ': a monster frame changes under the sun, lighter on its left than its right',
            !!(ab && ab.ok && ab.changed > ab.solid * 0.1 && ab.left > ab.right), ab);
        }
        else rec.ok(s.name + ': lit off, no shape fetched', !!(lit && !lit.on && lit.strips === 0), lit);
        await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-day.png') });
        if (s.lit) {
          /* the same moment with no light at all (the lit program, every weight 0: the flat picture), to set beside the day's */
          await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
          await P.page.waitForTimeout(700);
          await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-unlit.png') });
          await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), { sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.42, r: 260, a: 1 }] });
          await P.page.waitForTimeout(2500);
          await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-night.png') });
          await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
          /* mid-hit: a few swings, the picture a beat after one lands */
          for (let i = 0; i < 4; i++) {
            const m = await near(P).catch(() => null);
            if (m && m.m && m.m.d > 70) await H.glideTo(P, m.m.x - 40, m.m.y + 10).catch(() => null);
            await tapSwing(P);
            await P.page.waitForTimeout(260);
          }
          await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-hit.png') });
        }
        await P.page.evaluate(() => clearInterval(window.__litGate));
        continue;
      }
      if (s.hold) await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), s.hold);
      /* the town's pages in, a few frames drawn */
      await P.page.waitForTimeout(6000);
      const lit = await P.page.evaluate(() => (window.__btLit ? window.__btLit() : null));
      const here = await P.page.evaluate(() => {
        const t = document.body.innerText || '';
        return { brotown: /BroTown/.test(t), oldTown: /(^|\n)Town(\n|$)/.test(t) };
      });
      if (!s.woods) rec.ok(s.name + ': BroTown, not the old map', here.brotown && !here.oldTown, here);
      if (s.lit) {
        rec.ok(s.name + ': lit on, shapes laid under the pages', !!(lit && lit.on && lit.pages > 0), lit);
      } else {
        rec.ok(s.name + ': lit off, no shape fetched', !!(lit && !lit.on && lit.pages === 0 && lit.pictures === 0), lit);
      }
      await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '.png') });

    } finally {
      await P.ctx.close().catch(() => {});
    }
  }
}
