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
 *   9. v2.3.7165, his GETTING HIT (the mannequin page's step 7; the owner's
 *      five Gemini strips, tools/art/figure-render/newbro-hit.py): its five
 *      sheets fetched (public/sprites/newbro/hit-<dir>.png) and today's hit
 *      NOT (its body sheets, head overlays, colour numbers, armour); after
 *      standing in each facing, a hit (the page's clock held on each of its
 *      six frames, as mp-ghostaudit plays it): the frame drawn is his, the
 *      one the clock says, and his hat and beard are carried with his head,
 *      turned as it turns (newBroHit.js HEAD; entityRenderer _placeTrait);
 *      a picture of each frame for the owner (hit-<dir>-<i>.png).
 *  10. v2.3.7165, his FIST OVER THE GRIP (the owner, of his greatsword: "It's
 *      just resting on top of his wrist"): a greatsword in hand, standing in
 *      each facing he holds it in front (south, south-west, east, south-east:
 *      south-west's left hand, mirrored), its handle is cut by HIS fist's own
 *      hole (newBroStand.js FISTS; entityRenderer's grip hole), and facing up
 *      by none (it is behind him); in the menus his fist is drawn again over
 *      the grip facing you, down-left and right (FISTS_HI), not from behind;
 *      a picture of each (sword-<dir>.png, menu-<dir>.png).
 *  11. v2.3.7165, his SWORD SWING (the owner: "I want it in all 8
 *      directions"; the mannequin page's step 8, the owner's five Gemini
 *      strips, tools/art/figure-render/newbro-swing.py): its body and sword
 *      fetched (public/sprites/newbro/swing-<dir>.png and -sword.png) and
 *      the 15 matching equipment strips (v2.3.7169). Exclude the original
 *      swing (its body, torso and blade strips, their colour
 *      numbers, the swing's armour and shirt); the greatsword in hand, facing
 *      each of the EIGHT ways and swinging (the page's clock held on each of
 *      its 8 frames, 300 ms): the figure drawn is his, from the facing's own
 *      sheet (the five drawn, the three mirrored), the frame the clock says,
 *      the sword drawn over him, his hat and beard on; the sword over his
 *      head pieces in the frames whose strip has it before his face or beard
 *      and under them in the rest (newBroSwing.js FRONT; the owner: "Sword
 *      needs to be in front of beard"); a picture of each frame for the
 *      owner (swing-<dir>-<i>.png).
 *  12. v2.3.7165, his ARMOUR AND TEE standing (the owner: "This is an
 *      opportunity to much improve the armor (and shirt)"; the mannequin
 *      page's step 10, the owner's three Gemini edits of his standing,
 *      tools/art/figure-render/newbro-gear.py): their pictures fetched
 *      (public/sprites/newbro/gear/<layer>/<dir>.png, the menus' from hi/);
 *      wearing a tee and steel greaves, then a steel plate over them, then
 *      the copper set, standing in each facing (west: east's mirrored) the
 *      pieces drawn are HIS (newBroGearSheets.js marks them), on his body's
 *      own place and scale, the tee hidden under the plate (the owner's rule
 *      for today's), the copper a tint the steel is not; running, in a facing
 *      his run's armour is cut in (v2.3.7165, step 11: newbro-gear.py --run,
 *      newBroGear.js RUN_FACINGS), his run's pieces of the very frame his body
 *      is on (<layer>/run-<dir>.png), on his body's place and scale, his arms
 *      over the plate; in the others none (nor today's); and today's chain belt (painted
 *      into a run's masked bake, beltHold.js) not fetched; the menus' figure
 *      draws his pieces too; a picture of each (gear-<set>-<dir>.png,
 *      menu-gear-<dir>.png).  v2.3.7166: and, standing or running in it, no
 *      copy of his bare body drawn over it (the hand cap at a sword's grip,
 *      the arm capsule: the owner, "a big reddish blob by his hand where he
 *      holds sword"; newBro.js newBroDressed).
 */
import fs from 'node:fs';
import path from 'node:path';
import * as H from './harness.mjs';
import { newBroSize } from '../../../src/rendering/newBro.js';
import { FRAMES, HEAD_FIT } from '../../../src/rendering/newBroRun.js';   /* v2.3.7165: a facing's count (no imports) */
import { HEAD_FIT as STAND_HEAD_FIT } from '../../../src/rendering/newBroStand.js';   /* v2.3.7165: his standing head (no imports) */
import { FACINGS as BEARD_FACINGS } from '../../../src/rendering/newBroBeard.js';   /* v2.3.7165: his beard's facings (no imports) */
import { FACINGS as HIT_FACINGS, HEAD as HIT_HEAD } from '../../../src/rendering/newBroHit.js';   /* v2.3.7165: his getting hit (no imports) */
import { FISTS, FISTS_HI } from '../../../src/rendering/newBroStand.js';   /* v2.3.7165: his fists' holes (10) */
import { FACINGS as SWING_FACINGS, SHEET as SWING_SHEET, FRONT as SWING_FRONT } from '../../../src/rendering/newBroSwing.js';   /* v2.3.7165: his sword swing (11; no imports) */
import { FACINGS as GEAR_FACINGS, RUN_FACINGS as GEAR_RUN } from '../../../src/rendering/newBroGear.js';   /* v2.3.7165: his armour and tee (12; no imports); and on his run */
export const lane = 'full';

const WALK = [['south', ['s']], ['southwest', ['s', 'a']], ['east', ['d']], ['northeast', ['w', 'd']], ['north', ['w']]];
const OUT = path.resolve('test-results/newbro');
const HAT = 'cowboy-hat';   /* v2.3.7165: a hat of the common kind (0.87 of its standing fit running right, before) */
const INIT = `try { localStorage.setItem('bt-headwear', '${HAT}'); localStorage.setItem('bt-hatcolor', 'default'); localStorage.setItem('bt-facialhair', 'beard'); } catch (e) {}`;   /* v2.3.7165: + the beard (8) */
const MENU_LOOK = { headwear: HAT, hair: 'flat-top', facialHair: 'beard', weapon: { type: 'greatsword' } };   /* v2.3.7165: the menus' figure dressed (7) */
const MENU_DIRS = ['south', 'southwest', 'east', 'northeast', 'north'];
/* v2.3.7165: a greatsword held, the facings and the hole each cuts (10): south-east is south-west's left hand */
const SWORD = [['south', ['s'], 'stand-south'], ['southwest', ['s', 'a'], 'stand-southwest'], ['east', ['d'], 'stand-east'], ['southeast', ['s', 'd'], 'stand-southwest-l'], ['north', ['w'], null]];
const held = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer, d = R && R.playerDisplayRaw && R.playerDisplayRaw();
  const w = d && d._weaponSprite, h = w && w._gripHoleGfx;
  return d ? { pose: d._animPose, dir: d._animDir, weapon: !!(w && w.visible), on: !!(w && w._gripHoleOn && h && h.visible),
    kind: h && h._btGripKey ? String(h._btGripKey).slice(0, 1) : null, px: h && h._btGripFr ? h._btGripFr.length / 2 : 0 } : null;
});

/* v2.3.7165: the eight ways he swings (11): the facing, its keys, its angle (y down), the sheet and mirror it draws */
const SWING8 = [['south', ['s'], 90, 'south', false], ['southwest', ['s', 'a'], 135, 'southwest', false], ['west', ['a'], 180, 'east', true],
  ['northwest', ['w', 'a'], -135, 'northeast', true], ['north', ['w'], -90, 'north', false], ['northeast', ['w', 'd'], -45, 'northeast', false],
  ['east', ['d'], 0, 'east', false], ['southeast', ['s', 'd'], 45, 'southwest', true]];
const fetched = (P) => P.page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name.replace(/^https?:\/\/[^/]+/, '').split('?')[0]));
/* v2.3.7165: his armour and tee (12): what each gear sprite draws, its place and scale beside his body's */
const ARMOUR = [['tee', { shirt: 'tshirt', legs: 'steelgreaves', chest: 'none' }], ['plate', { chest: 'steelplate' }], ['copper', { chest: 'copperplate', legs: 'coppergreaves' }]];
const ARMOUR_WAYS = [...WALK, ['west', ['a']]];
const BACK = { w: 's', s: 'w', a: 'd', d: 'a' };   /* the keys that walk him back where he was (12: kept in the open) */
const pieces = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer, d = R && R.playerDisplayRaw && R.playerDisplayRaw();
  const sb = d && d._spriteBody;
  if (!d || !sb) return null;
  const one = (k) => { const s = d[k]; return s && s.visible && s.texture ? { his: s.texture._btNewBroGear || null, tint: s.tint, sx: +s.scale.x.toFixed(4), sy: +s.scale.y.toFixed(4), x: +s.x.toFixed(2), y: +s.y.toFixed(2),
    look: s.texture._btNewBroLook || null, at: d.getChildIndex(s) } : null; };   /* v2.3.7165: + its look and place in the stack (his arms) */
  return { pose: d._animPose, dir: d._animDir, frame: d._animFrame, body: (sb.visible && sb.texture && sb.texture._btNewBro) || null,   /* v2.3.7165: + the body's frame (his run's pieces) */
    worn: window.__btGearCatalog ? window.__btGearCatalog().worn : null,
    sb: { sx: +sb.scale.x.toFixed(4), sy: +sb.scale.y.toFixed(4), x: +sb.x.toFixed(2), y: +sb.y.toFixed(2), look: (sb.texture && sb.texture._btNewBroLook) || null },
    shirt: one('_gearShirt'), legs: one('_gearLegs'), chest: one('_gearChest'), arms: one('_gearArms'),   /* v2.3.7165: + his arms over his plate */
    copy: !!((d._handCapSprite && d._handCapSprite.visible) || (d._handArmSprite && d._handArmSprite.visible)) };   /* v2.3.7166: a copy of his bare body drawn (the hand cap, the arm capsule) */
});
const figure = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer;
  const d = R && R.playerDisplayRaw && R.playerDisplayRaw();
  const h = d && d._headwearSprite, b = d && d._spriteBody, fh = d && d._facialHairSprite;
  return d ? { pose: d._animPose, dir: d._animDir, frame: d._animFrame != null ? d._animFrame : null, hat: h && h.visible ? Math.abs(h.scale.y) : null,
    hatTurn: h && h.visible ? +h.rotation.toFixed(3) : null, beardTurn: fh && fh.visible ? +fh.rotation.toFixed(3) : null,   /* v2.3.7165: carried with his head (9) */
    body: (b && b.visible && b.texture && b.texture._btNewBro) || null,   /* v2.3.7165: his frame's mark (playerSprites) */
    beard: fh ? (fh.visible ? { y: +fh.anchor.y.toFixed(4) } : { hid: fh._btHide || 'hidden' }) : null } : null;   /* v2.3.7165: the beard drawn (8) */
});
/* a picture round HIM (the camera does not hold him in the middle) */
async function shoot(P, file) {
  const at = await P.page.evaluate(() => {
    const R = window._pixiRenderer, d = R && R.playerDisplayRaw && R.playerDisplayRaw();
    const c = document.querySelector('canvas');
    if (!d || !c) return null;
    const r = c.getBoundingClientRect();
    const k = r.width / (R.app && R.app.screen ? R.app.screen.width : r.width);
    /* v2.3.7165: the middle of his drawn body (its bounds), not the display's point: north's hit sat on the edge */
    const b = d._spriteBody && d._spriteBody.visible ? d._spriteBody.getBounds() : null;
    if (b && b.width > 0) return { x: r.left + (b.x + b.width / 2) * k, y: r.top + (b.y + b.height / 2) * k };
    const g = d.getGlobalPosition();
    return { x: r.left + g.x * k, y: r.top + g.y * k - 35 };
  }).catch(() => null);
  const vp = P.page.viewportSize();
  const cx = at ? at.x : vp.width / 2, cy = at ? at.y : vp.height / 2;
  await P.page.screenshot({ path: path.join(OUT, file), clip: { x: Math.max(0, cx - 75), y: Math.max(0, cy - 75), width: 150, height: 150 } }).catch(() => {});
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
      /* v2.3.7165: a hit, the clock held on each of its six frames (250 ms; the renderer's clock is Date.now) (9) */
      const hits = [];
      const T = await P.page.evaluate(() => { window.__nbNow = window.__nbNow || Date.now; const T = window.__nbNow.call(Date); window._gameState.current._hitFlash = T; return T; });
      for (let i = 0; i < 6; i++) {
        await P.page.evaluate((t) => { Date.now = () => t; }, T + Math.round((i + 0.5) * 250 / 6));
        await P.page.waitForTimeout(450);
        hits.push(await figure(P));
        await shoot(P, `hit-${dir}-${i}.png`);
      }
      await P.page.evaluate(() => { Date.now = window.__nbNow; });
      await P.page.waitForTimeout(300);
      seen.push({ dir, a, b, c, hits });
    }
    /* v2.3.7165: a greatsword in hand, standing in each facing (10) */
    const swords = [];
    const myId = await H.readState(P, (S) => S.myId).catch(() => null);
    let inBag = [];
    for (let i = 0; i < 4 && myId && !inBag.includes('greatsword'); i++) {
      await H.devOp(wsPort, 'kit', myId, { what: 'weapons' }).catch(() => null);
      for (let j = 0; j < 40 && !(inBag = await H.readState(P, (S) => ((S.rpg && S.rpg.weaponStash) || []).map((w) => w && w.type)).catch(() => [])).includes('greatsword'); j++) await P.page.waitForTimeout(250);
    }
    await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null);
    let inHand = await H.waitFor(P, (S) => (S.rpg && S.rpg.weapon ? S.rpg.weapon.type : null), (v) => v === 'greatsword', { timeout: 30000, label: 'a greatsword in hand' }).catch(() => null);
    if (inHand !== 'greatsword') {   /* the worker slow or refusing: in hand on the page alone (all the drawing reads) */
      inHand = await P.page.evaluate(() => {
        const S = window._gameState.current, R = S.rpg, w = (R.weaponStash || []).find((x) => x && x.type === 'greatsword');
        if (!w) return null;
        R.weapon = Object.assign({}, w); R.activeSlot = 'melee'; S._userCycledSlot = true;
        return R.weapon.type;
      });
    }
    for (const [dir, keys, key] of SWORD) {
      for (const k of keys) await P.page.keyboard.down(k);
      await P.page.waitForTimeout(500);
      await P.page.evaluate((ks) => { for (const k of ks) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase() })); }, keys).catch(() => {});
      for (const k of keys) await P.page.keyboard.up(k);
      await P.page.waitForTimeout(1200);
      swords.push({ dir, key, ...(await held(P)) });
      await shoot(P, `sword-${dir}.png`);
    }
    /* v2.3.7165: his sword swing, each of the eight ways, the clock held on each frame (11) */
    const swings = [];
    if (SWING_FACINGS.length === 5) {
      for (const [dir, keys, deg] of SWING8) {
        for (const k of keys) await P.page.keyboard.down(k);
        await P.page.waitForTimeout(500);
        await P.page.evaluate((ks) => { for (const k of ks) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase() })); }, keys).catch(() => {});
        for (const k of keys) await P.page.keyboard.up(k);
        await P.page.waitForTimeout(900);
        const T = await P.page.evaluate((a) => {
          window.__nbNow = window.__nbNow || Date.now;
          const T = window.__nbNow.call(Date), S = window._gameState.current;
          window.__btNewBroSwing = null;
          // v2.3.6228. Reproduce a released, directed cut so the next
          // combat tick keeps the diagonal even after the keys are up.
          S._directedSwordAt = T; S._directedSwordAngle = a;
          S._swingAng = a; S.isSwinging = true; S.swingTimer = T;
          return T;
        }, deg * Math.PI / 180);
        const frames = [];
        const plate = swings.length % 2 === 0;
        for (let i = 0; i < 8; i++) {
          await P.page.evaluate(({ t, plate }) => {
            Date.now = () => t;
            window.__btSetGear('shirt', 'tshirt');
            window.__btSetGear('legs', 'steelgreaves');
            window.__btSetGear('chest', plate ? 'steelplate' : 'none');
          }, { t: T + Math.round((i + 0.5) * 300 / 8), plate });
          await P.page.waitForTimeout(450);
          frames.push(await P.page.evaluate(async (plate) => {
            // v2.3.6228. As in the standing check, a server snapshot can
            // undo the test outfit. Only restore a changed input. Always
            // check the sprites actually drawn at the held instant.
            const chest = plate ? 'steelplate' : 'none';
            if (window.__btGetGear('legs') !== 'steelgreaves' || window.__btGetGear('chest') !== chest) {
              window.__btSetGear('legs', 'steelgreaves');
              window.__btSetGear('chest', chest);
              await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
            }
            return window.__btNewBroSwing ? {
              ...window.__btNewBroSwing, ray: window.__btSightBeam?.()?.angle, pieces: window.__btWeaponMatter?.()?.pieces,
            } : null;
          }, plate));
          await shoot(P, `swing-${dir}-${i}.png`);
        }
        await P.page.evaluate(() => {
          Date.now = window.__nbNow;
          const S = window._gameState.current;
          S._directedSwordAt = S._directedSwordAngle = null;
          S._aimAngle = null; S.isSwinging = false;
        });
        await P.page.waitForTimeout(400);
        swings.push({ dir, frames, plate });
      }
    }
    /* v2.3.7165: his armour and tee standing, each set and facing; and running, his run's pieces where they are cut (12) */
    const dressed = [];
    if (GEAR_FACINGS.chest && GEAR_FACINGS.chest.length) {
      /* the layers are the worn stat pieces' (gearCatalog.js syncArmorLayers): a stats echo from the
         worker sets them back to the character's, so each set is put on again before each facing */
      let wearing = {};
      for (const [set, wear] of ARMOUR) {
        wearing = { ...wearing, ...wear };
        for (const [dir, keys] of ARMOUR_WAYS) {
          await P.page.evaluate((w) => { for (const [s, i] of Object.entries(w)) if (window.__btSetGear) window.__btSetGear(s, i); }, wearing);
          for (const k of keys) await P.page.keyboard.down(k);
          await P.page.waitForTimeout(450);
          const run = await pieces(P);
          /* v2.3.7165: a picture of him running in it, where his run has its pieces (the owner's proof);
             the time it took walked back too, so he stays in the open */
          let extra = 0;
          if (Object.values(GEAR_RUN || {}).some((ds) => ds.includes(dir === 'west' ? 'east' : dir))) {
            const t0 = Date.now();
            await shoot(P, `gear-run-${set}-${dir}.png`);
            extra = Math.min(1500, Date.now() - t0);
          }
          await P.page.evaluate((ks) => { for (const k of ks) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase() })); }, keys).catch(() => {});
          for (const k of keys) await P.page.keyboard.up(k);
          await P.page.waitForTimeout(1000);
          let stand = await pieces(P);
          /* v2.3.7165: a full snapshot landing in the wait sets the layers back to the character's
             (wsClient's syncArmorLayers: the test's put-on is not in his bag), seen on the first
             facing twice; put the set on again and read once more, standing still */
          const off = (s) => Object.entries(wearing).some(([k, v]) => ((s && s.worn) || {})[k] !== v);
          if (off(stand)) {
            await P.page.evaluate((w) => { for (const [s, i] of Object.entries(w)) if (window.__btSetGear) window.__btSetGear(s, i); }, wearing);
            await P.page.waitForTimeout(600);
            stand = { ...(await pieces(P)), again: true };
          }
          dressed.push({ set, dir, wearing: { ...wearing }, run, stand });
          await shoot(P, `gear-${set}-${dir}.png`);
          const back = keys.map((k) => BACK[k]);   /* back where he was, so he stays in the open */
          for (const k of back) await P.page.keyboard.down(k);
          await P.page.waitForTimeout(450 + extra);
          await P.page.evaluate((ks) => { for (const k of ks) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase() })); }, back).catch(() => {});
          for (const k of back) await P.page.keyboard.up(k);
          await P.page.waitForTimeout(300);
        }
      }
    }
    const menuGear = [];
    for (const dir of MENU_DIRS) {
      const m = await P.page.evaluate((o) => (window.__btPortraitFigure ? window.__btPortraitFigure(o) : null),
        { ...MENU_LOOK, dir, shirt: 'tshirt', gear: { legs: 'steelgreaves', chest: dir === 'south' || dir === 'east' ? 'copperplate' : 'none' } }).catch((e) => ({ err: String(e) }));
      if (m && m.url) fs.writeFileSync(path.join(OUT, `menu-gear-${dir}.png`), Buffer.from(m.url.split(',')[1], 'base64'));
      menuGear.push({ dir, newBro: m && m.newBro, gear: m && m.gear, err: m && m.err, chest: dir === 'south' || dir === 'east' });
    }
    await P.page.evaluate(() => { if (window.__btSetGear) { window.__btSetGear('chest', 'none'); window.__btSetGear('legs', 'none'); } });
    /* v2.3.7165: the menus' figure, each facing (7) */
    const menu = [];
    for (const dir of MENU_DIRS) {
      const m = await P.page.evaluate((o) => (window.__btPortraitFigure ? window.__btPortraitFigure(o) : null), { ...MENU_LOOK, dir }).catch((e) => ({ err: String(e) }));
      if (m && m.url) fs.writeFileSync(path.join(OUT, `menu-${dir}.png`), Buffer.from(m.url.split(',')[1], 'base64'));
      menu.push({ dir, newBro: m && m.newBro, drew: m && m.dir, bodyPx: m && m.figure && Math.round(m.figure.bodyPx), fist: m && m.fist, err: m && m.err });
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
      const head = (HEAD_FIT[s.dir] || 1) / (STAND_HEAD_FIT[s.dir] || 1)
        * newBroSize('jog', s.dir) / newBroSize('stand', s.dir);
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
    /* v2.3.7165: his armour and tee (12) */
    if (!(GEAR_FACINGS.chest && GEAR_FACINGS.chest.length)) {
      rec.ok('12. his armour not laid in yet (newBroGear.js FACINGS empty): none worn over his standing, as before', true);
    } else {
      /* the world's, behind the loading screen; the menus', those it drew (its pieces load as drawn, as today's) */
      const want = Object.entries(GEAR_FACINGS).flatMap(([l, ds]) => ds.map((d) => `/sprites/newbro/gear/${l}/${d}.png`))
        .concat(Object.entries(GEAR_RUN || {}).flatMap(([l, ds]) => ds.map((d) => `/sprites/newbro/gear/${l}/run-${d}.png`)))   /* v2.3.7165: his run's, behind the loading screen too */
        .concat(HIT_FACINGS.flatMap(d => ['arms', 'chest', 'legs', 'shirt'].map(l => `/sprites/newbro/gear/${l}/hit-${d}.png`)))
        .concat(menuGear.flatMap((m) => (m.chest ? ['legs', 'chest'].concat(GEAR_FACINGS.arms ? ['arms'] : []) : ['shirt', 'legs']).map((l) => `/sprites/newbro/gear/${l}/hi/${m.dir}.png`)));
      rec.ok(`12. his armour's and tee's pictures fetched (${want.filter((u) => got.includes(u)).length} of ${want.length}: the world's standing and running, the menus' drawn)`, want.every((u) => got.includes(u)), want.filter((u) => !got.includes(u)));
      const oldBelt = got.filter((u) => /\/gear\/belt\//.test(u));
      rec.ok(`12. today's chain belt not fetched in his armour (${oldBelt.length} of its sheets)`, oldBelt.length === 0, oldBelt);
      const src = (d) => (d === 'west' ? 'east' : d);
      /* on him: his piece for the facing, at his body's place, its scale his body's (a 128 piece: x 256/128 / DISPLAY_DS 2) */
      const on = (p, sb, layer, d) => !!(p && p.his === `${layer}-${src(d)}` && Math.abs(p.x - sb.x) < 0.01 && Math.abs(p.y - sb.y) < 0.01 && Math.abs(p.sx - sb.sx) < 1e-3 && Math.abs(p.sy - sb.sy) < 1e-3);
      /* v2.3.7165: his arms over his plate (the owner: "Arms look too skinny"), wherever it is: above
         it, untinted (skin), in the look his body is drawn in */
      const ARMS = !!(GEAR_FACINGS.arms && GEAR_FACINGS.arms.length);
      const wears = { tee: ['shirt', 'legs'], plate: ['legs', 'chest'].concat(ARMS ? ['arms'] : []), copper: ['legs', 'chest'].concat(ARMS ? ['arms'] : []) };
      const rows = dressed.map((r) => {
        const s = r.stand || {};
        const bad = [];
        const w = s.worn || {};
        if (Object.entries(r.wearing).some(([k, v]) => w[k] !== v)) bad.push(`worn ${JSON.stringify(w)}, put on ${JSON.stringify(r.wearing)}`);
        if (s.pose !== 'stand' || !/^stand-/.test(s.body || '')) bad.push(`not his standing: ${s.pose}/${s.body}`);
        for (const layer of ['shirt', 'legs', 'chest', 'arms']) {
          const p = s[layer];
          if (wears[r.set].includes(layer)) { if (!on(p, s.sb || {}, layer, r.dir)) bad.push(`${layer}: ${JSON.stringify(p)}`); }
          else if (p) bad.push(`${layer} drawn: ${JSON.stringify(p)}`);
        }
        if (s.arms && !(s.chest && s.arms.at > s.chest.at && s.arms.tint === 0xffffff && s.arms.look === ((s.sb || {}).look || null))) bad.push(`arms not over the plate, untinted, in his body's look: ${JSON.stringify({ arms: s.arms, chest: s.chest && s.chest.at, body: (s.sb || {}).look })}`);
        return { set: r.set, dir: r.dir, bad };
      });
      rec.ok(`12. standing, the pieces drawn are his, on his body (${ARMOUR.map(([set]) => set + ': ' + wears[set].join('+')).join('; ')}; the tee hidden under the plate${ARMS ? '; his arms over the plate, untinted, in his look' : ''}) in ${ARMOUR_WAYS.map(([d]) => d).join(', ')}`,
        rows.length === ARMOUR.length * ARMOUR_WAYS.length && rows.every((r) => !r.bad.length), rows.filter((r) => r.bad.length).concat(rows.length ? [] : ['none']));
      const tints = ['plate', 'copper'].map((set) => ({ set, chest: [...new Set(dressed.filter((r) => r.set === set && r.stand && r.stand.chest).map((r) => r.stand.chest.tint))], legs: [...new Set(dressed.filter((r) => r.set === set && r.stand && r.stand.legs).map((r) => r.stand.legs.tint))] }));
      /* v2.3.7166: standing in it too, no copy of his bare body over it */
      const copied = dressed.filter((r) => r.stand && r.stand.copy && (r.stand.legs || r.stand.chest || r.stand.arms)).map((r) => r.set + ' ' + r.dir);
      rec.ok(`12. standing in his armour, no copy of his bare body over it (the hand cap): ${copied.length ? copied.join(', ') : 'none'}`, copied.length === 0, copied);
      rec.ok(`12. the copper set a tint the steel is not (${tints.map((t) => t.set + ' ' + t.chest.map((n) => n.toString(16)).join('/')).join(', ')})`,
        tints.every((t) => t.chest.length === 1 && t.legs.length === 1) && tints[0].chest[0] !== tints[1].chest[0] && tints[0].legs[0] !== tints[1].legs[0], tints);
      const running = dressed.filter((r) => r.run && r.run.pose === 'jog');
      /* v2.3.7165: running, in a facing his run's armour is cut in (step 11; the owner: "Run"), the pieces of
         the frame his body is on, on his body; in the others, none, as before */
      const ran = (layer, d) => ((GEAR_RUN || {})[layer] || []).includes(src(d));
      const runRows = running.map((r) => {
        const s = r.run, bad = [], n = FRAMES[src(r.dir)] || 8, f = (((s.frame | 0) % n) + n) % n;
        for (const layer of ['shirt', 'legs', 'chest', 'arms']) {
          const p = s[layer], sb = s.sb || {};
          if (wears[r.set].includes(layer) && ran(layer, r.dir)) {
            if (!(p && p.his === `${layer}-run-${src(r.dir)}-${f}` && Math.abs(p.x - sb.x) < 0.01 && Math.abs(p.y - sb.y) < 0.01 && Math.abs(p.sx - sb.sx) < 1e-3 && Math.abs(p.sy - sb.sy) < 1e-3)) bad.push(`${layer} (frame ${f}): ${JSON.stringify(p)}`);
          } else if (p) bad.push(`${layer} drawn: ${JSON.stringify(p)}`);
        }
        if (s.arms && !(s.chest && s.arms.at > s.chest.at && s.arms.tint === 0xffffff && s.arms.look === ((s.sb || {}).look || null))) bad.push(`arms not over the plate, untinted, in his body's look: ${JSON.stringify({ arms: s.arms, chest: s.chest && s.chest.at })}`);
        /* v2.3.7166: no copy of his bare body over his armour (the owner, his south run, a greatsword out:
           "a big reddish blob by his hand where he holds sword"; newBro.js newBroDressed) */
        if (s.copy && (s.legs || s.chest || s.arms)) bad.push('a copy of his bare body over his armour (the hand cap or the arm capsule)');
        return { set: r.set, dir: r.dir, frame: f, dressed: ['shirt', 'legs', 'chest', 'arms'].filter((l) => s[l]).join('+') || 'none', bad };
      });
      const runDirs = [...new Set(Object.values(GEAR_RUN || {}).flat())];
      rec.ok(`12. running, his run's pieces of the frame his body is on, on his body${runDirs.length ? ' (' + runDirs.join(', ') + ')' : ''}, none in the facings not cut yet (${running.length} of ${dressed.length} read running: ${runRows.map((r) => r.set + ' ' + r.dir + ' ' + r.dressed + (r.dressed === 'none' ? '' : ' f' + r.frame)).join('; ')})`,
        running.length >= dressed.length - 3 && runRows.every((r) => !r.bad.length)
          && (!runDirs.length || runRows.some((r) => r.dressed !== 'none')), runRows.filter((r) => r.bad.length));
      rec.ok(`12. the menus' figure wears his greaves, his tee or his plate (${menuGear.map((m) => m.dir + ' ' + (m.gear ? ['shirt', 'legs', 'chest'].filter((l) => m.gear[l]).join('+') : '?')).join(', ')})`,
        menuGear.every((m) => m.newBro === true && m.gear && m.gear.his && m.gear.legs && (m.chest ? m.gear.chest && !m.gear.shirt : m.gear.shirt && !m.gear.chest)
          && !!m.gear.arms === (m.chest && !!(GEAR_FACINGS.arms && GEAR_FACINGS.arms.includes(m.dir)))), menuGear);   /* v2.3.7165: his arms with his plate */
      rec.ok(`12. pictures of him dressed in ${OUT} (and running, where his run has its pieces)`, ARMOUR.every(([set]) => ARMOUR_WAYS.every(([d]) => fs.existsSync(path.join(OUT, `gear-${set}-${d}.png`))
        && (!Object.values(GEAR_RUN || {}).some((ds) => ds.includes(d === 'west' ? 'east' : d)) || fs.existsSync(path.join(OUT, `gear-run-${set}-${d}.png`))))) && MENU_DIRS.every((d) => fs.existsSync(path.join(OUT, `menu-gear-${d}.png`))));
    }
    /* v2.3.7165: his sword swing (11) */
    if (SWING_FACINGS.length !== 5) {
      rec.ok(`11. his swing not laid in yet (newBroSwing.js FACINGS: ${SWING_FACINGS.length} of 5): today's, as before`, true);
    } else {
      const want = SWING_FACINGS.flatMap((d) => [`/sprites/newbro/swing-${d}.png`, `/sprites/newbro/swing-${d}-sword.png`]);
      rec.ok(`11. his swing's sheets fetched (${want.filter((u) => got.includes(u)).length} of 10)`, want.every((u) => got.includes(u)), want.filter((u) => !got.includes(u)));
      const gear = SWING_FACINGS.flatMap(d => ['shirt', 'legs', 'chest'].map(slot => `/sprites/newbro/gear/${slot}/swing-${d}.png`));
      rec.ok('11. all 15 painted swing equipment sheets loaded', gear.length === 15 && gear.every(u => got.includes(u)), gear.filter(u => !got.includes(u)));
      const missed = swings.flatMap(({ dir, frames, plate }) => frames.flatMap((f, i) =>
        f && f.legs && f.chest === plate && f.shirt === !plate ? [] : [dir + '/' + i]));
      rec.ok('11. greaves and either plate or tee stay on throughout all eight swings', !missed.length, missed);
      const oldSwing = got.filter((u) => /\/sprites\/player\/sword-[a-z]+(-body|-torso|-weapon|-armored)?\.(png|webp)$/.test(u) || /\/look\/standin\/sword-/.test(u) || /\/look\/weapons\/swing-/.test(u) || /\/look\/gear\/[a-z]+-swing-/.test(u) || (!u.startsWith('/sprites/newbro/gear/') && /\/gear\/[^?]*\/swing-/.test(u)));
      rec.ok(`11. today's swing not fetched (${oldSwing.length} of its sheets)`, oldSwing.length === 0, oldSwing.slice(0, 12));
      const drawn = swings.map((w) => {
        const row = SWING8.find((r) => r[0] === w.dir);
        return { dir: w.dir, want: row[3] + (row[4] ? ' mirrored' : ''), got: w.frames.map((f, i) => (f && f.sheet === row[3] && f.mirror === row[4] && f.frame === i && f.body && f.sword && f.swordAbove
          ? i : (f ? `${f.sheet}${f.mirror ? '/m' : ''}/${f.frame}/${f.body ? 'b' : '-'}${f.sword ? 's' : '-'}${f.swordAbove ? '^' : 'v'}` : 'none'))) };
      });
      rec.ok(`11. swinging, the frames drawn are his, one by one, from the facing's sheet, the sword over him (${drawn.map((d) => d.dir).join(', ')})`, drawn.length === 8 && drawn.every((d) => d.got.every((g, i) => g === i)), drawn);
      const contacts = swings.map(({ dir, frames }) => {
        const aim = SWING8.find(([name]) => name === dir)[2] * Math.PI / 180;
        const f = frames[3];
        return { dir, aim, ray: f?.ray, pieces: f?.pieces };
      });
      rec.ok('11. a visible weapon effect and the correct aim marker at contact after lift in all eight directions',
        contacts.length === 8 && contacts.every(c => c.pieces > 0 && Number.isFinite(c.ray) && Math.cos(c.ray - c.aim) > .99999), contacts);
      const worn = swings.map((w) => ({ dir: w.dir, hat: w.frames.filter((f) => f && f.hat).length, beard: w.frames.filter((f) => f && f.beard).length }));
      rec.ok(`11. his hat on in every frame of every swing, his beard where it has a facing (${worn.map((w) => w.dir + ' ' + w.hat + '/' + w.beard).join(', ')})`,
        worn.every((w) => w.hat === 8 && (BEARD_FACINGS.includes(SWING8.find((r) => r[0] === w.dir)[3]) ? w.beard === 8 : true)), worn);
      /* his size: the sprite's scale is his standing's, 2 x his standing height in world px over standH (newBroSwing.js SHEET) */
      const scales = swings.map((w) => ({ dir: w.dir, s: w.frames[0] && +(w.frames[0].scale / newBroSize('swing', w.dir)).toFixed(4) }));
      const heads = swings.map((w) => {
        const row = SWING8.find((r) => r[0] === w.dir);
        return { dir: w.dir, got: w.frames.map((f, i) => (f && f.head === (SWING_FRONT[row[3]][i] ? 'over' : 'under') ? 'ok' : `${i}:${f ? f.head : 'none'}`)) };
      });
      rec.ok(`11. the sword over his head pieces where the strip has it before his face or beard (${Object.entries(SWING_FRONT).map(([d, f]) => d + ' ' + f.map((v, i) => (v ? i : null)).filter((v) => v !== null).join('')).join(', ')}), under them in the rest`,
        heads.length === 8 && heads.every((h) => h.got.every((g) => g === 'ok')), heads);
      rec.ok(`11. consistent swing scale after profile correction (${scales.map((x) => x.dir + ' ' + x.s).join(', ')})`, scales.every((x) => x.s > 0) && Math.max(...scales.map((x) => x.s)) / Math.min(...scales.map((x) => x.s)) < 1.15, { scales, standH: Object.fromEntries(Object.entries(SWING_SHEET).map(([k, v]) => [k, v.standH])) });
      rec.ok(`11. pictures of him swinging in ${OUT}`, SWING8.every(([d]) => [0, 1, 2, 3, 4, 5, 6, 7].every((i) => fs.existsSync(path.join(OUT, `swing-${d}-${i}.png`)))));
    }
    /* v2.3.7165: his getting hit (9) */
    if (HIT_FACINGS.length < 5) {
      rec.ok(`9. his getting hit not laid in yet (newBroHit.js FACINGS: ${HIT_FACINGS.length} of 5): today's, as before`, true);
    } else {
      const hitArt = got.filter((u) => /^\/sprites\/newbro\/hit-[a-z]+\.png$/.test(u));
      rec.ok(`9. his getting hit's sheets fetched (${hitArt.length} of 5)`, new Set(hitArt).size === 5, hitArt);
      // v2.3.6228. The 20 newbro/gear hit sheets are required by check 12.
      const oldHit = got.filter((u) => /\/sprites\/player\/hit-[a-z]+(-head)?\.(png|webp)$/.test(u) || /\/look\/(bodyheads\/|shirt\/)?hit-/.test(u) || /\/gearwalk\/.*-hit-/.test(u) || /\/sprites\/gear\/[^?]*\/hit-/.test(u));
      rec.ok(`9. today's hit not fetched (${oldHit.length} of its sheets)`, oldHit.length === 0, oldHit.slice(0, 12));
      const drawn = seen.map((s) => ({ dir: s.dir, got: (s.hits || []).map((h, i) => (h && h.pose === 'hit' && h.frame === i && h.body === `hit-${s.dir}` ? i : `${h && h.pose}/${h && h.frame}/${h && h.body}`)) }));
      rec.ok(`9. getting hit, the frames drawn are his, one by one (${drawn.map((d) => d.dir).join(', ')})`, drawn.every((d) => d.got.every((g, i) => g === i)), drawn);
      /* his hat and beard turned as his head (none of these five facings is drawn mirrored) */
      const carried = seen.map((s) => ({ dir: s.dir, turns: (s.hits || []).map((h, i) => {
        const want = HIT_HEAD[s.dir].frames[i][2];
        return { want, hat: h && h.hatTurn, beard: h && h.beardTurn };
      }) }));
      const near = (v, w) => v != null && Math.abs(v - w) < 0.01;
      rec.ok(`9. his hat and beard carried with his head, turned as it turns (${carried.map((c) => c.dir + ' ' + Math.round(Math.max(...c.turns.map((t) => Math.abs(t.want)))* 180 / Math.PI) + '\u00b0').join(', ')})`,
        carried.every((c) => c.turns.every((t) => near(t.hat, t.want) && (!BEARD_FACINGS.includes(c.dir) || near(t.beard, t.want)))), carried);
      rec.ok(`9. pictures of him getting hit in ${OUT}`, WALK.every(([d]) => [0, 1, 2, 3, 4, 5].every((i) => fs.existsSync(path.join(OUT, `hit-${d}-${i}.png`)))));
    }
    /* v2.3.7165: his fist over the grip (10) */
    rec.ok(`10. a greatsword in hand (guard): ${inHand || 'none'}`, inHand === 'greatsword', { inBag });
    if (inHand === 'greatsword') {
      const want = (key) => (key ? FISTS[key].frames[0].length / 2 : 0);
      rec.ok(`10. standing, its handle cut by his own fist (${swords.map((w) => w.dir + (w.key ? ' ' + w.px + ' px' : ' none')).join(', ')})`,
        swords.every((w) => w.pose === 'stand' && w.weapon && (w.key ? w.on && w.kind === 'f' && w.px === want(w.key) : !w.on)), swords);
      const fists = menu.map((m) => ({ dir: m.dir, fist: m.fist, want: FISTS_HI[`stand-${m.dir}`] ? FISTS_HI[`stand-${m.dir}`].frames[0].length / 2 : 0 }));
      rec.ok(`10. the menus draw his fist over the grip (${fists.map((f) => f.dir + ' ' + (f.fist || 0)).join(', ')})`, fists.every((f) => f.fist === f.want), fists);
      rec.ok(`10. pictures of him holding it in ${OUT}`, SWORD.every(([d]) => fs.existsSync(path.join(OUT, `sword-${d}.png`))));
    }
  } finally { await P.ctx.close().catch(() => {}); }
}
