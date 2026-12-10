/* ═══ v2.3.7165: ?newbro=1, THE NEW BRO'S RUN IN PLACE OF TODAY'S (card ART) ═══
 *
 * The proof of the character remake (docs/CHARACTER-REMAKE-PLAN.md part 5,
 * step 5; src/rendering/newBro.js).  On an upright phone opened with
 * ?newbro=1, in BroTown:
 *   1. his run's five sheets were fetched (public/sprites/newbro/);
 *   2. today's run was NOT (the memory law: never loaded beside it): no
 *      jog-<dir> body sheet, its colour numbers, its head overlays, the
 *      walking armour's jog sheets or the knight figure (the swing's legs,
 *      jog-<dir>-legs, are the swing's own: not counted);
 *   3. walking in each of the five facings he is on the run pose, its frame
 *      one of that facing's sheet's (src/rendering/newBroRun.js FRAMES:
 *      8 or 12 a drawn facing, 12 a rendered one), and moving;
 *   4. a picture of him running in each facing (for the owner), in
 *      test-results/newbro/, and one of him standing after it (stand-<dir>);
 *   5. in a hat (v2.3.7165, the owner: "East run still looks a little weird
 *      I think objects like hats sit a little small on it?"), the hat sits on
 *      his running head as it sits on his standing head, in every facing:
 *      the hat's size running over standing, against his heads' (newBroRun.js
 *      HEAD_FIT over newBroStand.js HEAD_FIT: both fitted to today's standing
 *      head), within 3% (it was 13% small running right, 23% big running
 *      down-left: newBro.js traitPose, newBroHeadFit);
 *   6. v2.3.7165, his STANDING (the owner: "yes let's do standing next";
 *      Gemini's five, "How about this"): its five sheets fetched
 *      (public/sprites/newbro/stand-<dir>.png), and today's standing NOT by
 *      the world's figure: no stand-<dir> body sheet (its .webp twin, as
 *      playerSprites and the skin bakes ask), its colour numbers, its shirt,
 *      the standing armour's sheets or the bare figure; and standing after
 *      each run, the frame drawn is his (the body sprite's picture is his:
 *      playerSprites marks his frames).
 *   7. v2.3.7165, the menus' figure (characterPortrait.js: the login
 *      screen's creator, the Bro window, the Equipment screen; the owner,
 *      offered it or the next motion: "Go recommended"): drawn in each of
 *      the five facings in a hat, beard and hair, a greatsword in his fist, it is
 *      his standing (the canvas's mark), from the menus' 256 copy
 *      (public/sprites/newbro/portrait/stand-<dir>.png, five fetched), as
 *      tall as his rows say; and today's standing is fetched by NOTHING now,
 *      the menus included (6 counts its .png files too).  Its pictures, for
 *      the owner: test-results/newbro/menu-<dir>.png.
 *   8. v2.3.7165, his BEARD (the owner: "Beard needs replaced to fit new
 *      character and be occluded in frame 4 and 5 (just doesn't exist)"):
 *      wearing the beard, once his is laid in (newBroBeard.js FACINGS has a
 *      facing; tools/art/figure-render/newbro-beard.py), its pictures and
 *      meta fetched from public/sprites/newbro/beard/ (the menus' from its
 *      hi/), and running and standing he wears HIS (the beard's anchor is
 *      his meta's: today's sits elsewhere) in each facing it has, and in a
 *      facing it has not (his back) none, hidden by design.  Before it is
 *      laid in: today's beard is worn, as before (said, not failed).
 */
import fs from 'node:fs';
import path from 'node:path';
import * as H from './harness.mjs';
import { FRAMES, HEAD_FIT } from '../../../src/rendering/newBroRun.js';   /* v2.3.7165: a facing's count (no imports) */
import { HEAD_FIT as STAND_HEAD_FIT } from '../../../src/rendering/newBroStand.js';   /* v2.3.7165: his standing head (no imports) */
import { FACINGS as BEARD_FACINGS } from '../../../src/rendering/newBroBeard.js';   /* v2.3.7165: his beard's facings (no imports) */
export const lane = 'full';

const WALK = [['south', ['s']], ['southwest', ['s', 'a']], ['east', ['d']], ['northeast', ['w', 'd']], ['north', ['w']]];
const OUT = path.resolve('test-results/newbro');
const HAT = 'cowboy-hat';   /* v2.3.7165: a hat of the common kind (0.87 of its standing fit running right, before) */
const INIT = `try { localStorage.setItem('bt-headwear', '${HAT}'); localStorage.setItem('bt-hatcolor', 'default'); localStorage.setItem('bt-facialhair', 'beard'); } catch (e) {}`;   /* v2.3.7165: + the beard (8) */
const MENU_LOOK = { headwear: HAT, hair: 'flat-top', facialHair: 'beard', weapon: { type: 'greatsword' } };   /* v2.3.7165: the menus' figure dressed (7) */
const MENU_DIRS = ['south', 'southwest', 'east', 'northeast', 'north'];

const fetched = (P) => P.page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name.replace(/^https?:\/\/[^/]+/, '').split('?')[0]));
const figure = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer;
  const d = R && R.playerDisplayRaw && R.playerDisplayRaw();
  const h = d && d._headwearSprite, b = d && d._spriteBody, fh = d && d._facialHairSprite;
  return d ? { pose: d._animPose, dir: d._animDir, frame: d._animFrame != null ? d._animFrame : null, hat: h && h.visible ? Math.abs(h.scale.y) : null,
    body: (b && b.visible && b.texture && b.texture._btNewBro) || null,   /* v2.3.7165: his frame's mark (playerSprites) */
    beard: fh ? (fh.visible ? { y: +fh.anchor.y.toFixed(4) } : { hid: fh._btHide || 'hidden' }) : null } : null;   /* v2.3.7165: the beard drawn (8) */
});
/* a picture round HIM (the camera does not hold him in the middle) */
async function shoot(P, file) {
  const at = await P.page.evaluate(() => {
    const R = window._pixiRenderer, d = R && R.playerDisplayRaw && R.playerDisplayRaw();
    const c = document.querySelector('canvas');
    if (!d || !c) return null;
    const g = d.getGlobalPosition(), r = c.getBoundingClientRect();
    const k = r.width / (R.app && R.app.screen ? R.app.screen.width : r.width);
    return { x: r.left + g.x * k, y: r.top + g.y * k };
  }).catch(() => null);
  const vp = P.page.viewportSize();
  const cx = at ? at.x : vp.width / 2, cy = at ? at.y : vp.height / 2;
  await P.page.screenshot({ path: path.join(OUT, file), clip: { x: Math.max(0, cx - 75), y: Math.max(0, cy - 110), width: 150, height: 150 } }).catch(() => {});
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Newbro', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, dpr: 2, query: 'newbro=1', init: INIT });
  /* v2.3.7165: the requests too, a worker's among them (a skin bake fetches its sheet off the page) */
  const asked = [];
  P.page.on('request', (r) => { try { asked.push(r.url().replace(/^https?:\/\/[^/]+/, '').split('?')[0]); } catch (e) { /* gone */ } });
  try {
    /* v2.3.7165: four minutes, not 90 s: on this box the page sometimes stops for about 125 s at the door
       (a 125,420 ms frame, all of it outside the game's own work), with ?newbro=0 as with 1 */
    await H.enterWorld(P, 240000);
    const inW = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
    rec.ok('in the world (guard)', !!inW, inW);
    if (!inW) return;
    await P.page.waitForTimeout(7000);   /* the WELCOME banner gone */
    fs.mkdirSync(OUT, { recursive: true });
    const seen = [];
    for (const [dir, keys] of WALK) {
      for (const k of keys) await P.page.keyboard.down(k);
      await P.page.waitForTimeout(900);
      const a = await figure(P);
      await P.page.waitForTimeout(250);
      const b = await figure(P);
      await shoot(P, `run-${dir}.png`);
      /* v2.3.7165: a diagonal's keys let go in one go (desktopControls onKeyUp reads e.key), so no frame
         sees one held alone and he stands facing the way he ran; then Playwright's own, already up */
      await P.page.evaluate((ks) => { for (const k of ks) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase() })); }, keys).catch(() => {});
      for (const k of keys) await P.page.keyboard.up(k);
      await P.page.waitForTimeout(900);
      const c = await figure(P);   /* v2.3.7165: standing, the same facing */
      await shoot(P, `stand-${dir}.png`);
      seen.push({ dir, a, b, c });
    }
    /* v2.3.7165: the menus' figure, each facing (7) */
    const menu = [];
    for (const dir of MENU_DIRS) {
      const m = await P.page.evaluate((o) => (window.__btPortraitFigure ? window.__btPortraitFigure(o) : null), { ...MENU_LOOK, dir }).catch((e) => ({ err: String(e) }));
      if (m && m.url) fs.writeFileSync(path.join(OUT, `menu-${dir}.png`), Buffer.from(m.url.split(',')[1], 'base64'));
      menu.push({ dir, newBro: m && m.newBro, drew: m && m.dir, bodyPx: m && m.figure && Math.round(m.figure.bodyPx), err: m && m.err });
    }
    const got = [...new Set([...(await fetched(P)), ...asked])];
    const runs = got.filter((u) => /^\/sprites\/newbro\/run-[a-z]+\.png$/.test(u));
    rec.ok(`1. his run's sheets fetched (${runs.length} of 5)`, new Set(runs).size === 5, runs);
    const old = got.filter((u) => /\/jog-[a-z]+(-head)?\.(png|webp)$/.test(u) || /\/look\/(bodyheads\/|shirt\/)?jog-/.test(u) || /\/gearwalk\/.*-jog-/.test(u) || /\/fullset\//.test(u) || /\/gear\/[^?]*\/jog-/.test(u));
    rec.ok(`2. today's run not fetched (${old.length} of its sheets)`, old.length === 0, old.slice(0, 12));
    /* v2.3.7165: his standing in place of today's */
    const stands = got.filter((u) => /^\/sprites\/newbro\/stand-[a-z]+\.png$/.test(u));
    rec.ok(`6. his standing's sheets fetched (${stands.length} of 5)`, new Set(stands).size === 5, stands);
    const oldStand = got.filter((u) => /\/sprites\/player\/stand-[a-z]+(-head)?\.webp$/.test(u) || /\/sprites\/player-naked\/stand-/.test(u) || /\/look\/(bodyheads\/|shirt\/)?stand-/.test(u) || /\/gearwalk\/.*-stand-/.test(u) || /\/gear\/[^?]*\/stand-/.test(u));
    /* v2.3.7165: and the menus' (its .png files): by nothing now */
    const oldMenu = got.filter((u) => /\/sprites\/player\/stand-[a-z]+\.png$/.test(u));
    rec.ok(`6. today's standing not fetched (${oldStand.length} of the world's sheets, ${oldMenu.length} of the menus')`, oldStand.length === 0 && oldMenu.length === 0, { oldStand: oldStand.slice(0, 12), oldMenu });
    const menuArt = got.filter((u) => /^\/sprites\/newbro\/portrait\/stand-[a-z]+\.png$/.test(u));
    rec.ok(`7. the menus' copy of his standing fetched (${menuArt.length} of 5)`, new Set(menuArt).size === 5, menuArt);
    /* his body 187 rows (newBroStand.js ROWS), zoomed 1.06 x 1.03 and by PORTRAIT_FIT: about 175 to 205 px of the 256 */
    rec.ok(`7. the menus' figure is his in every facing (${menu.map((m) => m.dir + ' ' + m.bodyPx).join(', ')})`, menu.every((m) => m.newBro === true && m.drew === m.dir && m.bodyPx >= 150 && m.bodyPx <= 215), menu);
    rec.ok(`7. pictures of the menus' figure in ${OUT}`, MENU_DIRS.every((d) => fs.existsSync(path.join(OUT, `menu-${d}.png`))));
    const his = seen.filter((s) => s.c && s.c.pose === 'stand' && /^stand-/.test(s.c.body || ''));
    rec.ok(`6. standing, the frame drawn is his (${his.map((s) => s.dir).join(', ')})`, his.length === WALK.length, seen.map((s) => [s.dir, s.c && s.c.pose, s.c && s.c.body]));
    const moving = seen.filter((s) => s.a && s.a.pose === 'jog' && s.b && s.b.pose === 'jog');
    rec.ok(`3. on the run in every facing (${moving.map((s) => s.a.dir).join(', ')})`, moving.length === WALK.length, seen);
    const frames = seen.flatMap((s) => [s.a && s.a.frame, s.b && s.b.frame]).filter((n) => n != null);
    /* v2.3.7165: a facing's own count (a drawn strip has its own); a mirrored facing reads the most */
    const most = (d) => (typeof FRAMES === 'number' ? FRAMES : (FRAMES[d] || Math.max(...Object.values(FRAMES))));
    const inSheet = seen.every((s) => [s.a, s.b].every((f) => !f || f.frame == null || (f.frame >= 0 && f.frame < most(f.dir))));
    rec.ok(`3. the frames are their facing's sheet's and they move (${frames.join(' ')})`, frames.length > 0 && inSheet && new Set(frames).size > 2, seen.map((s) => [s.dir, s.a && s.a.frame, s.b && s.b.frame]));
    rec.ok(`4. pictures of him running and standing in ${OUT}`, fs.readdirSync(OUT).filter((f) => /^(run|stand)-[a-z]+\.png$/.test(f)).length === 2 * WALK.length);
    /* v2.3.7165: the hat's size running over standing, over his heads': 1 is the hat sitting on his running head as standing
       (both his, at his one scale: his running head over his standing head) */
    const fit = seen.map((s) => {
      const run = s.b && s.b.pose === 'jog' ? s.b.hat : null, stand = s.c && s.c.pose === 'stand' ? s.c.hat : null;
      const head = (HEAD_FIT[s.dir] || 1) / (STAND_HEAD_FIT[s.dir] || 1);
      return { dir: s.dir, standing: s.c && s.c.dir, run, stand, fit: run && stand ? +(run / stand / head).toFixed(3) : null };
    });
    rec.ok(`5. a ${HAT} sits on his running head as standing (${fit.map((f) => f.dir + ' ' + f.fit).join(', ')})`, fit.every((f) => f.standing === f.dir && f.fit != null && Math.abs(f.fit - 1) <= 0.03), fit);
    /* v2.3.7165: his beard (8): his where it has a facing, none from behind; or, not laid in yet, today's worn as before */
    const beards = seen.map((s) => ({ dir: s.dir, run: s.b && s.b.pose === 'jog' ? s.b.beard : 'not running', stand: s.c && s.c.pose === 'stand' ? s.c.beard : 'not standing' }));
    if (!BEARD_FACINGS.length) {
      rec.ok('8. his beard not laid in yet (newBroBeard.js FACINGS empty): today\'s worn standing facing you, as before', !!(beards[0].stand && beards[0].stand.y), beards);
    } else {
      const meta = JSON.parse(fs.readFileSync(path.resolve('public/sprites/newbro/beard/meta.json'), 'utf8'));
      const art = got.filter((u) => /^\/sprites\/newbro\/beard\/(hi\/)?[a-z]+\.png$/.test(u) || u === '/sprites/newbro/beard/meta.json');
      const want = ['/sprites/newbro/beard/meta.json', ...BEARD_FACINGS.flatMap((d) => [`/sprites/newbro/beard/${d}.png`, `/sprites/newbro/beard/hi/${d}.png`])];
      rec.ok(`8. his beard's art fetched (${want.filter((u) => art.includes(u)).length} of ${want.length}: its meta, the world's and the menus' each facing)`, want.every((u) => art.includes(u)), { art, missing: want.filter((u) => !art.includes(u)) });
      const ok = (b, d) => (BEARD_FACINGS.includes(d) ? !!(b && b.y != null && Math.abs(b.y - meta.anchors[d][1] / 256) < 0.002) : !!(b && b.hid === 'design'));
      rec.ok(`8. he wears his beard running and standing where it has a facing, none from behind (${beards.map((b) => b.dir + (BEARD_FACINGS.includes(b.dir) ? '' : ' none')).join(', ')})`,
        beards.every((b) => ok(b.run, b.dir) && ok(b.stand, b.dir)), beards);
    }
  } finally { await P.ctx.close().catch(() => {}); }
}
