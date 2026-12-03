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
 *
 * v2.3.6963 (card LIT, PR 4): AND THE GROUND AND THE WATER.  `ground`:
 * BroTown's ground lit by its own colours (the probe's `grounds`: pieces made
 * to be lit, no shape) and the commons' water at the nearest fishing spot
 * (`__btWaves.probe().lit`: the swell lit), each by day, the same instant with
 * no light (the flat picture through the lit programs) and by night (the
 * lever); the day against the unlit picture: the ground's pixels change, the
 * lighter ones on the sun's side of an edge (brighter below-right of them in
 * the flat picture: the colour read as a height), the water's change.
 * `ground-off`: `?lit=0`, no ground piece marked, the flat water program.
 * Pictures: litlook-ground{,-off}-{town,water}*.png.
 *
 * v2.3.6964 (card LIT, PR 5): `monster` also reads the hot rows (the
 * goblins' fire and the Flame Fields' ground marked to glow), none for
 * `monster-off`.
 *
 * v2.3.6965 (card LIT, PR 6): A COMPUTER'S CHARACTERS.  `desk`: a computer's
 * whole window (`wide: true`, 1280 x 800, a mouse), its characters drawn as
 * a Windows or Mac computer draws them -- full-colour sheets, the three
 * programs, no look program (`?lookpalette=0`: this Linux box would build the
 * look program; its software chip keeps the three) -- by the figure
 * program's lit form (src/rendering/litDesk.js): the probe's frames packed
 * lit, the bro's crop changed by the sun against the same instant with no
 * light, lighter on his left; by night (the lever).  `desk-off`:
 * `?litdesk=0`, the flat program, nothing fetched.
 * Pictures: litlook-desk-{day,unlit,night}{,-crop}.png, litlook-desk-off-day.png.
 *
 * v2.3.6966 (card LIT, PR 7): THE PLAYER'S OWN LIVE SPRITE.  The owner,
 * 2026-12-02, on the iPhone: "I don't see lit 2d effect on my bro character
 * yet" -- his look (the One Eye style, checked boots) was drawn from a
 * full-colour copy, and `bro` only ever lit sheets off screen
 * (__btLitLookAB), never asked what the bro on screen IS drawn with.  Now
 * `bro` asks it of the default look (the body a look sheet), and `bro-look`
 * dresses the owner's look before the page loads (a red monkey, a white afro,
 * no shirt, blue jeans, blue checked boots, One Eye): the body drawn by the
 * look program with its drawings laid over it (`_lookMarks`,
 * __btLookMarks()), and the bro's crop changed by the sun (lit against the
 * same instant unlit).  It also reads the hair in its Default colour, which
 * is still a full-colour sheet (named in docs/plan/census/LIT-7.md).
 * `bro-look-off`: `?lit=0`, the old copy exactly, nothing laid over it.
 * Pictures: litlook-bro-look{,-off}-*.png.
 *
 * v2.3.6974 (card LIT, PR 15): A COMPUTER'S FACE PIECE AND STAND-INS.
 * `desk-kit2`: the owner's look (a monkey) on a computer's whole window,
 * standing (the face piece's copy told its sheet in 'species', packed lit),
 * then the shield up facing east (the whole figure the bow's stand-in, told
 * its sheet in 'standin', packed lit); each by day against the same instant
 * with no light.  `desk-kit2-off`: `?litspecies=0&litdeskkit=0`, nothing
 * told.  Pictures: litlook-desk-kit2{,-off}-{stand,block}-{day,unlit}.png.
 *
 * v2.3.6975 (card LIT, PR 15b): A COMPUTER'S ARMOUR.  `desk-armour`: the
 * owner's look in iron plate and greaves on a computer: the walking layers
 * told their sheet and drawn by the shine's program's lit form, the bro by
 * day against the same instant unlit.  `desk-armour-off`:
 * `?litdeskarmour=0`.  Pictures: litlook-desk-armour{,-off}-{day,unlit}.png.
 *
 * v2.3.6978 (card LIT, PR 18): A COMPUTER'S GATHERING FIGURES.  `desk-skills`:
 * the owner's look chopping a tree on a computer: the woodcutter told his
 * sheet in 'skills' and packed lit.  `desk-skills-off`: `?litdeskskills=0`.
 * Pictures: litlook-desk-skills{,-off}-{day,unlit}.png (the woodcutter is
 * drawn to the right of the bro's place: the whole window, not the crop).
 *
 * v2.3.6979 (card LIT, PR 19): A COMPUTER'S FIRE-LIGHTER.  `desk-fire`: the
 * owner's look lighting a fire, his figure told its sheet in his own set
 * 'fire' and packed lit; `desk-fire-off`: `?litdeskskills=0`.  And
 * `desk-shield` / `desk-shield-off` (`?lit=0`): the shield slung and raised
 * on a computer, a finding.
 *
 * v2.3.7122 (card LIT, PR 21): THE CAPE.  `cape`: the owner's look on a
 * phone, the crimson cape worn on the page (capeCatalog.js __btSetCape): facing south
 * (the hood in front, the panels behind him) and north (the back view, the
 * whole garment over him), each by day against the same instant with no
 * light and by night (the lever); then walking east (the jog's tilt).  Every
 * still from the set 'cape' (`bt-look:cape/...`), `__btCapeLit().served`.
 * `cape-off` (`?litcape=0`): the pictures, the set never loaded.
 * `desk-cape` / `desk-cape-off`: the same on a computer, each still's
 * picture told its sheet (`_btLitD`, `__btLitDesk().capeTagged`).
 * Pictures: litlook-{,desk-}cape{,-off}-{south,north,jog}-{day,unlit,night}.png.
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
  /* v2.3.6966: the owner's own look, lit and flat */
  { name: 'bro-look', query: 'lit=1', lit: true, ownLook: true },
  { name: 'bro-look-off', query: 'lit=0', lit: false, ownLook: true },
  /* v2.3.6963: the ground and the water, lit and flat */
  { name: 'ground', query: 'lit=1', lit: true, ground: true },
  { name: 'ground-off', query: 'lit=0', lit: false, ground: true },
  /* v2.3.6965: a computer's characters, lit and flat */
  { name: 'desk', query: 'lit=1&lookpalette=0', lit: true, desk: true },
  { name: 'desk-off', query: 'lit=1&lookpalette=0&litdesk=0', lit: false, desk: true },
  /* v2.3.6968: the head pieces in their own colours (the owner's look, a cowboy hat in its own colours), lit and flat; on a computer */
  { name: 'heads', query: 'lit=1', lit: true, heads: true },
  { name: 'heads-off', query: 'lit=1&litheads=0', lit: false, heads: true },
  { name: 'desk-heads', query: 'lit=1&lookpalette=0', lit: true, desk: true, heads: true },
  /* v2.3.6968: the owner's look with the hat, iron armour and a sword: pictures only, asked by name */
  { name: 'kit', query: 'lit=1', lit: true, heads: true, kit: true, asked: true },
  { name: 'kit-off', query: 'lit=0', lit: false, heads: true, kit: true, asked: true },
  { name: 'desk-kit', query: 'lit=1&lookpalette=0', lit: true, desk: true, heads: true, kit: true, asked: true },
  { name: 'desk-kit-off', query: 'lit=0&lookpalette=0', lit: false, desk: true, heads: true, kit: true, asked: true },
  /* v2.3.6971 (card LIT, PR 12): the owner's look in iron plate and greaves, his body under them lit with his drawings over it; `?litmarks=0` its off-ramp */
  { name: 'armour-look', query: 'lit=1', lit: true, heads: true, kit: true, marksCheck: true },
  { name: 'armour-look-off', query: 'lit=1&litmarks=0', lit: true, heads: true, kit: true, marksCheck: true, marksOff: true },
  /* v2.3.6976 (card LIT, PR 17): the same, `?litcopies=0`: the armour's readiness pass bakes his full-colour copies again
     (never drawn while lit): measured against armour-look (copies:), the MB the part saves */
  { name: 'armour-look-copies', query: 'lit=1&litcopies=0', lit: true, heads: true, kit: true, marksCheck: true, copiesOn: true },
  /* v2.3.6972 (card LIT, PR 13): the owner's monkey face piece (muzzle and ears, its fur in his red skin) drawn from the
     numbers and lit, standing and walking; `?litspecies=0` its off-ramp (the recoloured copy, flat, as before) */
  { name: 'species', query: 'lit=1', lit: true, species: true },
  { name: 'species-off', query: 'lit=1&litspecies=0', lit: false, species: true },
  /* v2.3.6974 (card LIT, PR 15): on a computer, the owner's monkey face piece standing, then his shield up (the
     whole figure the bow's stand-in: body, torso, legs), lit; `?litspecies=0&litdeskkit=0` their off-ramps */
  { name: 'desk-kit2', query: 'lit=1&lookpalette=0', lit: true, desk: true, deskKit: true },
  { name: 'desk-kit2-off', query: 'lit=1&lookpalette=0&litspecies=0&litdeskkit=0', lit: false, desk: true, deskKit: true },
  /* v2.3.6975 (card LIT, PR 15b): on a computer, the owner's look in iron plate and greaves (drawn by the shine's
     program): lit; `?litdeskarmour=0` its off-ramp */
  { name: 'desk-armour', query: 'lit=1&lookpalette=0', lit: true, desk: true, deskArmour: true },
  { name: 'desk-armour-off', query: 'lit=1&lookpalette=0&litdeskarmour=0', lit: false, desk: true, deskArmour: true },
  /* v2.3.6978 (card LIT, PR 18): on a computer, the owner's look chopping a tree (the woodcutter's figure); `?litdeskskills=0` its off-ramp */
  { name: 'desk-skills', query: 'lit=1&lookpalette=0', lit: true, desk: true, deskSkills: true },
  { name: 'desk-skills-off', query: 'lit=1&lookpalette=0&litdeskskills=0', lit: false, desk: true, deskSkills: true },
  /* v2.3.6979 (card LIT, PR 19): on a computer, the owner's look lighting a fire (the fire-lighter's figure, his own set
     'fire'); `?litdeskskills=0` its off-ramp.  And the shield on his back (standing, jogging) and raised: found flat
     (three plain pictures nothing told a sheet), now its own set 'shield'; `?litdeskkit=0` its off-ramp */
  { name: 'desk-fire', query: 'lit=1&lookpalette=0', lit: true, desk: true, deskFire: true },
  { name: 'desk-fire-off', query: 'lit=1&lookpalette=0&litdeskskills=0', lit: false, desk: true, deskFire: true },
  { name: 'desk-shield', query: 'lit=1&lookpalette=0', lit: true, desk: true, deskShield: true },
  { name: 'desk-shield-off', query: 'lit=1&lookpalette=0&litdeskkit=0', lit: false, desk: true, deskShield: true },
  /* v2.3.7122 (card LIT, PR 21): the cosmetic cape and its hood (the owner's look, the crimson cape worn), lit and
     flat, on a phone and a computer; `?litcape=0` its off-ramp */
  { name: 'cape', query: 'lit=1', lit: true, cape: true },
  { name: 'cape-off', query: 'lit=1&litcape=0', lit: false, cape: true },
  { name: 'desk-cape', query: 'lit=1&lookpalette=0', lit: true, desk: true, cape: true },
  { name: 'desk-cape-off', query: 'lit=1&lookpalette=0&litcape=0', lit: false, desk: true, cape: true },
  /* v2.3.7121 (card LIT, PR 20): what he carries, lit: a sword carried at rest and the shield slung on his back, then
     raised (the owner's look).  On a phone each picture read as its 256-colour twin with its shape (p256.js
     `lit-kit`), `?litfx=0` its off-ramp (the pictures, flat, as found); on a computer told its sheet in 'held' or
     'shield' (litDesk.js), `?litdeskkit=0` its off-ramp */
  { name: 'held', query: 'lit=1', lit: true, held: true },
  { name: 'held-off', query: 'lit=1&litfx=0', lit: false, held: true },
  { name: 'desk-held', query: 'lit=1&lookpalette=0', lit: true, desk: true, held: true },
  { name: 'desk-held-off', query: 'lit=1&lookpalette=0&litdeskkit=0', lit: false, desk: true, held: true },
  /* v2.3.6969 (card LIT, PR 10): a pet beside the bro (the owner's look), lit and flat; `?litpets=0` its off-ramp */
  { name: 'pet', query: 'lit=1', lit: true, pet: true },
  { name: 'pet-off', query: 'lit=1&litpets=0', lit: false, pet: true },
  /* v2.3.6970 (card LIT, PR 11): the world's pieces part 10 left flat -- the slime's orb and splat lit, and the Flame
     Fields' own glow at night; `?litfx=0` their off-ramp */
  { name: 'world', query: 'lit=1&tod=night', lit: true, worldBits: true },
  { name: 'world-off', query: 'lit=1&litfx=0&tod=night', lit: false, worldBits: true },
  /* v2.3.6977 (card LIT, PR 16): the farm's ground and a Wheel dungeon's floor (the Great Cave), lit by their own
     colours; `?litfx=0` their off-ramp (the farm's ground flat, the floor the picture as before) */
  { name: 'floors', query: 'lit=1', lit: true, floors: true },
  { name: 'floors-off', query: 'lit=1&litfx=0', lit: false, floors: true },
];
const DESK = { width: 1280, height: 800 };

/* v2.3.6965: the bro's crop, two pictures of the same instant: how many of
   its solid pixels the light changed, and the lighter share on his left half */
function deskCompare(lit, flat, at, k) {
  const L = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
  const x0 = Math.round(at.x - 40 * k), x1 = Math.round(at.x + 40 * k), y0 = Math.round(at.y - 70 * k), y1 = Math.round(at.y);
  let n = 0, changed = 0, left = 0, right = 0;
  for (let y = Math.max(0, y0); y < y1; y++) {
    for (let x = Math.max(0, x0); x < x1; x++) {
      const d = L(lit, x, y) - L(flat, x, y);
      n++;
      if (Math.abs(d) < 3) continue;
      changed++;
      if (d > 0) { if (x < at.x) left++; else right++; }
    }
  }
  return { n, changed, left, right };
}

/* v2.3.6963: two pictures of the same instant set side by side over a crop
   (screen px): how many pixels the light changed, and of those made lighter,
   how many lie on the sun's side of an edge -- the flat picture brighter
   below-right of them than above-left (the colour read as a height rises
   that way, so the pixel faces the sun at the upper left) */
function abCompare(lit, flat, crop, flat2) {
  const L = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
  const D = 4;
  let n = 0, changed = 0, up = 0, upRight = 0, down = 0, downRight = 0;
  for (let y = crop.y + D; y < crop.y + crop.h - D; y++) {
    for (let x = crop.x + D; x < crop.x + crop.w - D; x++) {
      const a = L(lit, x, y), b = L(flat, x, y);
      /* a pixel that changed between two flat pictures (a hint popping up, a
         townsperson walking) is not the light's: left out */
      if (flat2 && Math.abs(L(flat2, x, y) - b) >= 3) continue;
      n++;
      if (Math.abs(a - b) < 3) continue;
      changed++;
      const rise = L(flat, x + D, y + D) - L(flat, x - D, y - D);
      if (a > b) { up++; if (rise > 0) upRight++; } else { down++; if (rise < 0) downRight++; }
    }
  }
  return { n, changed, share: +(100 * changed / Math.max(1, n)).toFixed(2), up, down,
    upSunSide: +(upRight / Math.max(1, up)).toFixed(3), downShadeSide: +(downRight / Math.max(1, down)).toFixed(3) };
}

/* v2.3.6963: the ground and the water: BroTown, then the commons' nearest fishing spot */
async function groundShots(P, s, OUT, rec) {
  await P.page.waitForTimeout(6000);
  const here = await P.page.evaluate(() => {
    const t = document.body.innerText || '';
    return { brotown: /BroTown/.test(t), oldTown: /(^|\n)Town(\n|$)/.test(t) };
  });
  rec.ok(s.name + ': BroTown, not the old map', here.brotown && !here.oldTown, here);
  const lit = await P.page.evaluate(() => (window.__btLit ? window.__btLit() : null));
  if (s.lit) rec.ok(s.name + ': lit on, the ground\'s pieces made to be lit by their colours (no shape)', !!(lit && lit.on && lit.grounds > 0), lit);
  else rec.ok(s.name + ': lit off, no ground piece marked', !!(lit && !lit.on && lit.grounds === 0), lit);
  const W = 390 * 3, Hh = 844 * 3;
  /* above the bro, across the screen: the town's ground and its buildings
     (the HUD's band lies below the bro, from about 0.55 of the height) */
  const crop = { x: 30, y: Math.round(Hh * 0.12), w: W - 60, h: Math.round(Hh * 0.24) };
  const shoot = async (name) => {
    const buf = await P.page.screenshot({ path: join(OUT, 'litlook-' + name + '.png') });
    return H.decodePng(buf);
  };
  /* the flat picture before and after the lit one: only what holds still
     between the two flat ones is compared (abCompare's flat2) */
  const unlit = async () => {
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(800);
  };
  const flatTown = s.lit ? (await unlit(), await shoot(s.name + '-town-unlit')) : null;
  if (s.lit) { await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null)); await P.page.waitForTimeout(800); }
  const dayTown = await shoot(s.name + '-town');
  if (s.lit) {
    await unlit();
    const flatTown2 = H.decodePng(await P.page.screenshot());
    const ab = abCompare(dayTown, flatTown, crop, flatTown2);
    console.log('    BroTown\'s ground, lit against unlit (the crop above the bro): ' + JSON.stringify(ab));
    rec.ok(s.name + ': BroTown\'s ground changes under the sun, its lighter pixels on the sun\'s side of their edges',
      ab.share > 1 && ab.upSunSide > 0.55 && ab.downShadeSide > 0.55, ab);
    await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), { sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.42, r: 260, a: 1 }] });
    await P.page.waitForTimeout(800);
    await shoot(s.name + '-town-night');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
  }
  /* the water: the commons' nearest fishing spot (the angler's seat, on the bank) */
  const { WHEEL_NODES } = await import(H.REPO + '/server/src/wheelspawns.js');
  const home = await P.page.evaluate(() => { const S = window._gameState && window._gameState.current; return S && S.player ? { x: S.player.x, y: S.player.y } : null; });
  const spots = (WHEEL_NODES.commons || []).filter((n) => n[0] === 'f').map((n) => ({ x: n[1], y: n[2] }));
  if (home) spots.sort((p, q) => Math.hypot(p.x - home.x, p.y - home.y) - Math.hypot(q.x - home.x, q.y - home.y));
  rec.ok(s.name + ': a fishing spot near town to stand at (guard)', !!(home && spots[0]), { n: spots.length });
  if (!home || !spots[0]) return;
  /* on the bank a little east of the seat (its water lies west): standing,
     not swimming, so the camera holds still between the pictures */
  await H.glideTo(P, Math.round(spots[0].x) + 70, Math.round(spots[0].y)).catch(() => null);
  await P.page.waitForTimeout(6000);
  await P.page.evaluate(() => { if (window.__btWaves) window.__btWaves.hold(41.5); });
  await P.page.waitForTimeout(800);
  const wv = await P.page.evaluate(() => (window.__btWaves ? window.__btWaves.probe() : null));
  const wpick = wv && { ok: wv.ok, lit: wv.lit, litFallback: wv.litFallback, litWhy: wv.litWhy, meshes: wv.meshes, still: wv.still, linkError: wv.linkError };
  console.log('    the water: ' + JSON.stringify(wpick));
  if (s.lit) rec.ok(s.name + ': the moving water is drawn by its lit program', !!(wpick && wpick.ok && wpick.lit === true && wpick.meshes > 0 && !wpick.litFallback), wpick);
  else rec.ok(s.name + ': lit off, the flat water program', !!(wpick && wpick.ok && wpick.lit === false && wpick.meshes > 0), wpick);
  const whole = { x: 30, y: Math.round(Hh * 0.10), w: W - 60, h: Math.round(Hh * 0.44) };
  const dayWater = await shoot(s.name + '-water');
  if (s.lit) {
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(800);
    const flatWater = await shoot(s.name + '-water-unlit');
    /* the floor: the same unlit picture again (whatever moves on its own
       between two pictures: a leaf, a ring, the camera's settling) */
    await P.page.waitForTimeout(800);
    const floor = abCompare(H.decodePng(await P.page.screenshot()), flatWater, whole);
    const ab = abCompare(dayWater, flatWater, whole);
    console.log('    the water\'s edge, lit against unlit: ' + JSON.stringify(ab) + '  unlit against itself: ' + floor.share + '%');
    rec.ok(s.name + ': the water and its bank change under the sun (more than the unlit picture changes against itself)', ab.share > floor.share + 2, { ab, floor: floor.share });
    await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), { sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.42, r: 260, a: 1 }] });
    await P.page.waitForTimeout(800);
    await shoot(s.name + '-water-night');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
  }
  await P.page.evaluate(() => { if (window.__btWaves) window.__btWaves.hold(null); });
}

/* v2.3.6966: the owner's look, 2026-12-02 (docs/design/owner-2026-12-02-lit-bro), saved before the page loads */
const OWNER_LOOK = `try {
  localStorage.setItem('bt-species', 'monkey'); localStorage.setItem('bt-skin', 'red');
  localStorage.setItem('bt-hair', 'afro'); localStorage.setItem('bt-haircolor', 'white');
  localStorage.setItem('bt-shirt', 'none'); localStorage.setItem('bt-gear-v3-shirt', 'none');
  localStorage.setItem('bt-pants', 'blue'); localStorage.setItem('bt-shoes', 'blue');
  localStorage.setItem('bt-shoespat', 'check:9'); localStorage.setItem('bt-eyestyle', 'one-eye');
} catch (e) {}`;
/* v2.3.6968: + a cowboy hat (no colour of its own: drawn as drawn) */
const OWNER_HAT = OWNER_LOOK + `
try { localStorage.setItem('bt-headwear', 'cowboy-hat'); localStorage.setItem('bt-hatcolor', 'default'); localStorage.setItem('bt-haircolor', 'default'); } catch (e) {}`;
/* v2.3.6966: what the bro on screen is drawn with: each visible piece's name
   and picture (a look sheet reads 'bt-look:...'), and the drawings' counts */
const ownSprites = (P) => P.page.evaluate(() => {
  const list = window.__btSelfSprites ? (window.__btSelfSprites() || []) : [];
  const body = list.find((x) => /^bt-look:[a-z]+-[a-z]+$/.test(x.url)) || null;
  return { list: list.map((x) => x.name + ' ' + x.url.slice(-40)), bodyLook: body ? body.url : null,
    marks: list.some((x) => x.name === '_lookMarks'), hair: (list.find((x) => x.name === '_hairSprite') || {}).url || null,
    stats: window.__btLookMarks ? window.__btLookMarks() : null };
});
/* v2.3.6966: two crops of the same instant, how much of the bro changed
   (pixels a few levels apart), in a box round him (crop px: his middle cx,
   cy; the ground round him is lit too, so the box is his width), and the
   mean change on his left half against his right */
function cropChange(a, b, cx, cy) {
  let n = 0, ch = 0, left = 0, nl = 0, right = 0, nr = 0;
  const x0 = Math.max(0, Math.round(cx - 33)), x1 = Math.min(a.width, b.width, Math.round(cx + 33));
  const y0 = Math.max(0, Math.round(cy - 75)), y1 = Math.min(a.height, b.height, Math.round(cy + 75));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const p = a.at(x, y), q = b.at(x, y);
    const d = (p[0] + p[1] + p[2]) - (q[0] + q[1] + q[2]);
    n++;
    if (Math.abs(d) >= 9) ch++;
    if (x < cx) { left += d; nl++; } else { right += d; nr++; }
  }
  return { n, changed: ch, share: +(100 * ch / Math.max(1, n)).toFixed(2), leftLift: +(left / Math.max(1, nl)).toFixed(2), rightLift: +(right / Math.max(1, nr)).toFixed(2) };
}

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
  const clip = { x: Math.max(0, Math.round(at.x - 60)), y: Math.max(0, Math.round(at.y - 90)), width: 120, height: 160 };
  const buf = await P.page.screenshot({ path: join(OUT, 'litlook-' + name + '-crop.png'), clip });
  /* v2.3.6966: + the crop, decoded, and his middle in it (device px) */
  return Object.assign({}, at, { crop: H.decodePng(buf), cx: (at.x - clip.x) * 3, cy: (at.y - clip.y) * 3 });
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

/* v2.3.6968 (card LIT, PR 9): the head pieces in their own colours on a
   phone: the afro, the cowboy hat and the One Eye drawn from the numbers as
   drawn (lit); `?litheads=0`: their full-colour pictures, flat, as before */
async function headsShots(P, s, OUT, rec) {
  await P.page.waitForTimeout(8000);
  const own = await ownSprites(P);
  const of = (k) => ((own.list || []).find((x) => x.indexOf(k + ' ') === 0) || '').slice(k.length + 1);
  const got = { hair: of('_hairSprite'), hat: of('_headwearSprite'), eye: of('_eyeStyleSprite') };
  const hl = await P.page.evaluate(() => (window.__btHeadLook ? window.__btHeadLook() : null));
  console.log('    the head pieces: ' + JSON.stringify(got) + ' ' + JSON.stringify(hl));
  const fromNumbers = (u) => /^bt-look:heads\//.test(u || '');
  if (s.lit) {
    rec.ok(s.name + ': the afro, the cowboy hat and the One Eye in their own colours drawn from the numbers (lit)', fromNumbers(got.hair) && fromNumbers(got.hat) && fromNumbers(got.eye), { got, list: own.list });
    const day = await shotBro(P, OUT, s.name + '-day', rec);
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(800);
    const flat = await shotBro(P, OUT, s.name + '-unlit', rec);
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
    const ab = cropChange(day.crop, flat.crop, day.cx, day.cy);
    console.log('    the bro\'s crop, lit against unlit: ' + JSON.stringify(ab));
    rec.ok(s.name + ': the bro changes under the sun, lighter on his left than his right', ab.share > 3 && ab.leftLift > ab.rightLift, ab);
  } else {
    rec.ok(s.name + ': `?litheads=0`: the afro, the hat and the One Eye from their full-colour pictures, as before', !fromNumbers(got.hair) && !fromNumbers(got.hat) && !fromNumbers(got.eye) && !!(hl && hl.litHeads === false && hl.drawnServed === 0), { got, hl });
    await shotBro(P, OUT, s.name + '-day', rec);
  }
}

/* v2.3.6972 (card LIT, PR 13): the monkey's face piece on a phone, the
   owner's look: standing, the piece from the species' numbers
   ('bt-look:species/monkey') and the bro's crop changed by the sun; walking,
   the jog's per-frame overlays from their strips' numbers
   ('bt-look:species/monkey@jog-...').  `?litspecies=0`: the recoloured
   copy, the set never loaded */
async function speciesShots(P, s, OUT, rec) {
  await P.page.waitForTimeout(8000);
  const piece = async () => {
    const own = await ownSprites(P);
    return ((own.list || []).find((x) => x.indexOf('_speciesSprite ') === 0) || '').slice('_speciesSprite '.length);
  };
  const stand = await piece();
  const sa = await P.page.evaluate(() => (window.__btSpeciesArt ? window.__btSpeciesArt() : null));
  console.log('    the face piece standing: ' + stand + ' ' + JSON.stringify(sa));
  /* walking (the stick held, mp-bodyfacing's way: a glide moves him without the jog pose): the jog's
     overlays, read a few times along the way, south then southwest */
  const stick = (x, y) => P.page.evaluate(([x, y]) => { const S = window._gameState.current; S.stickX = x; S.stickY = y; }, [x, y]);
  const seen = [];
  for (const [x, y] of [[0, 1], [-0.7, 0.7]]) {
    await stick(x, y);
    for (let i = 0; i < 6; i++) { await P.page.waitForTimeout(350); const u = await piece(); if (u && !seen.includes(u)) seen.push(u); }
  }
  await stick(0, 0);
  await P.page.waitForTimeout(900);
  console.log('    the face piece walking: ' + JSON.stringify(seen));
  const fromNumbers = (u) => /bt-look:species\/monkey/.test(u || '');
  if (s.lit) {
    rec.ok(s.name + ': the monkey\'s face piece standing drawn from the species\' numbers (lit)', fromNumbers(stand) && !!(sa && sa.litOn && sa.litSet && sa.served > 0), { stand, sa });
    rec.ok(s.name + ': walking, the jog\'s overlays drawn from their strips\' numbers (lit)', seen.some((u) => /bt-look:species\/monkey@jog-/.test(u)) && !seen.some((u) => u && !fromNumbers(u)), seen);
    await P.page.waitForTimeout(1500);
    const day = await shotBro(P, OUT, s.name + '-day', rec);
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(800);
    const flat = await shotBro(P, OUT, s.name + '-unlit', rec);
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
    const ab = cropChange(day.crop, flat.crop, day.cx, day.cy);
    console.log('    the bro\'s crop, lit against unlit: ' + JSON.stringify(ab));
    rec.ok(s.name + ': the bro changes under the sun, lighter on his left than his right', ab.share > 3 && ab.leftLift > ab.rightLift, ab);
  } else {
    rec.ok(s.name + ': `?litspecies=0`: the face piece from its recoloured copy, the set never loaded, as before', !!stand && !fromNumbers(stand) && !seen.some(fromNumbers) && !!(sa && sa.litOn === false && !sa.litSet && sa.served === 0), { stand, seen, sa });
    await P.page.waitForTimeout(1500);
    await shotBro(P, OUT, s.name + '-day', rec);
  }
}

/* v2.3.6976 (card LIT, PR 17): the armour's copies in memory (above), after
   the pass has run (the coverage stops climbing, or five minutes: the slow box) */
async function armourCopies(P) {
  const read = () => P.page.evaluate(() => {
    const src = window.__btMaskedSources ? window.__btMaskedSources() : [];
    let b = 0;
    for (const x of src) b += (x.pixelWidth || x.width || 0) * (x.pixelHeight || x.height || 0) * 4;
    const lm = window.__btLookMarks ? window.__btLookMarks() : null;
    return { cov: window.__btMaskedCoverage ? window.__btMaskedCoverage() : null, maskedN: src.length, maskedMB: +(b / 1048576).toFixed(2),
      sheetsMB: lm ? lm.copiesMB : null, marksMB: lm ? lm.gpuMB : null,
      lookBookKB: window.__btLookArmour ? window.__btLookArmour().bookKB : null };   /* the lit body's masks: rows of a shared R8 atlas */
  });
  let r = await read(), last = -1, still = 0;
  for (let i = 0; i < 100 && still < 3; i++) {
    await P.page.waitForTimeout(3000);
    r = await read();
    const n = (r.cov ? r.cov.have : 0) * 10000 + r.maskedN;
    still = (n === last && (!r.cov || r.cov.have === r.cov.want)) ? still + 1 : (n === last ? still + 0.5 : 0);
    last = n;
  }
  if (r.cov) { r.cov.missingAll = r.cov.missing || []; r.cov.missing = r.cov.missingAll.slice(0, 6); }
  return r;
}

/* v2.3.6968: the owner's look with the hat, the kit's iron plate and greaves
   (worn the real way, mp-ghostaudit's) and a sword in hand: a picture */
async function kitShots(P, s, OUT, rec, wsPort) {
  await P.page.waitForTimeout(5000);
  const myId = await H.readState(P, (S) => S.myId);
  await H.devOp(wsPort, 'kit', myId, { what: 'armor' }).catch(() => {});
  await H.devOp(wsPort, 'kit', myId, { what: 'weapons' }).catch(() => {});
  await P.page.waitForFunction(() => {
    const R = window._gameState.current.rpg || {};
    return (R.armorStash || []).some((x) => x && x.mat === 'iron' && x.gid) && (R.weaponStash || []).some((w) => w && w.type === 'sword');
  }, null, { timeout: 15000, polling: 250 }).catch(() => null);
  const worn = await P.page.evaluate(() => {
    const S = window._gameState.current, R = S.rpg;
    const put = (stash, slot) => {
      if (R[slot]) { (R[stash] = R[stash] || []).push(R[slot]); R[slot] = null; }
      const i = (R[stash] || []).findIndex((x) => x && x.mat === 'iron' && x.gid);
      if (i < 0) return null;
      R[slot] = R[stash][i]; R[stash].splice(i, 1);
      return R[slot].gid;
    };
    const t = put('armorStash', 'armor'), l = put('legsStash', 'legsArmor');
    if (window.__btSyncArmorLayers) window.__btSyncArmorLayers(R);
    S.channel.send({ type: 'stats_update', payload: { armorRef: t, legsArmorRef: l } });
    return { t, l };
  });
  /* v2.3.6976: the worker's kit answered "player not online" on the test box
     (2026-12-02, a fresh character in the Wheel): the plate and greaves worn
     by the page's own lever then (__btGearSet, what the renderer reads), so
     the armoured pictures and the copies' MB are still taken */
  if (!worn.t) {
    const set = await P.page.evaluate(() => {
      if (!window.__btGearSet) return null;
      window.__btGearSet('chest', 'ironplate'); window.__btGearSet('legs', 'irongreaves');
      return window.__btGearCatalog ? window.__btGearCatalog().worn : null;
    });
    console.log('    ' + s.name + ': the kit did not land; worn by the page\'s lever: ' + JSON.stringify(set));
    if (set && set.chest === 'ironplate' && set.legs === 'irongreaves') { worn.t = 'page'; worn.l = 'page'; }
  }
  await H.equipWeapon(P, 'sword', 'weapon', 'melee');
  await P.page.waitForTimeout(6000);
  const own = await ownSprites(P);
  console.log('    ' + s.name + ': worn ' + JSON.stringify(worn) + '; the bro on screen: ' + JSON.stringify(own.list));
  rec.ok(s.name + ': the plate worn (guard)', !!worn.t, worn);
  if (!s.marksCheck) { await shotBro(P, OUT, s.name + '-day', rec); return; }
  /* v2.3.6971 (card LIT, PR 12): his body under the plate and greaves, from
     the numbers (a look frame, lit) with his drawings (the checks, the One
     Eye's erase) laid over it; `?litmarks=0`: the flat copy, nothing over it */
  const body = await P.page.evaluate(() => {
    const list = window.__btSelfSprites ? (window.__btSelfSprites() || []) : [];
    const sb = list.find((x) => x.name === '_spriteBody' || x.name === '_shadeRef'), mk = list.find((x) => x.name === '_lookMarks');
    const R = (window._gameState.current.rpg) || {};
    return { look: !!(sb && sb.look), body: sb ? sb.url : null, marks: !!(mk && mk.alpha > 0), armour: { t: !!R.armor, l: !!R.legsArmor } };
  });
  console.log('    ' + s.name + ': the body under the armour ' + JSON.stringify(body) + '; drawings ' + JSON.stringify(own.stats && { drawn: own.stats.drawn, notWanted: own.stats.notWanted, baking: own.stats.baking }));
  /* v2.3.6976 (card LIT, PR 17): what the armour's readiness pass (re-run by
     the equip above) left in memory once it has run its course: the body's
     full-colour sheets and the masked full-colour copies, in MB, and how many
     of the frames the renderer will ask for are ready */
  const copies = await armourCopies(P);
  console.log('    ' + s.name + ': copies: ' + JSON.stringify(copies));
  if (s.marksCheck && !s.marksOff && !s.copiesOn) {
    /* the pass runs pose by pose (stand, jog, hit, mine, dodge, pickup, fish): fishing, last, keeps its
       full copy (the lit body is never asked there) and is still baking on the slow box when measured */
    rec.ok(s.name + ': every armoured frame of his lit body is ready (decided behind the pass; only fishing\'s copies may still bake)', !!(copies.cov && copies.cov.want > 0 && copies.cov.missingAll.every((m) => /^fish\//.test(m))), copies.cov);
  }
  if (s.copiesOn) {
    rec.ok(s.name + ': `?litcopies=0`: the full-colour copies baked again, his body drawn lit all the same', copies.maskedN > 0 && body.look && body.marks, { copies, body });
    return;
  }
  if (s.marksOff) {
    rec.ok(s.name + ': `?litmarks=0`: under armour his body the old flat copy, nothing laid over it', !body.look && !body.marks, body);
    await shotBro(P, OUT, s.name + '-day', rec);
    return;
  }
  rec.ok(s.name + ': under the plate and greaves his body drawn from the numbers (lit), his drawings laid over it', body.look && body.marks, body);
  const day = await shotBro(P, OUT, s.name + '-day', rec);
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
  await P.page.waitForTimeout(800);
  const flat = await shotBro(P, OUT, s.name + '-unlit', rec);
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
  const ab = cropChange(day.crop, flat.crop, day.cx, day.cy);
  console.log('    the armoured bro\'s crop, lit against unlit: ' + JSON.stringify(ab));
  rec.ok(s.name + ': the armoured bro changes under the sun, lighter on his left than his right', ab.share > 3 && ab.leftLift > ab.rightLift, ab);
}

/* v2.3.6965: a computer's characters, lit and flat */
async function deskShots(P, s, OUT, rec) {
  await P.page.waitForTimeout(6000);
  const here = await P.page.evaluate(() => {
    const t = document.body.innerText || '';
    return { brotown: /BroTown/.test(t), oldTown: /(^|\n)Town(\n|$)/.test(t) };
  });
  rec.ok(s.name + ': BroTown, not the old map', here.brotown && !here.oldTown, here);
  const d = await P.page.evaluate(() => ({ desk: window.__btLitDesk ? window.__btLitDesk() : null,
    look: window.__btLookPalette ? window.__btLookPalette().on : null, sharp: window.__btSharp ? window.__btSharp() : null }));
  console.log('    the computer\'s characters: ' + JSON.stringify(d));
  /* v2.3.6968 (card LIT, PR 9): the head pieces too (the afro and its hat's facings told their sheet, packed lit) */
  if (s.heads) rec.ok(s.name + ': the head pieces (the afro, the hat) told their sheet and packed lit', !!(d.desk && d.desk.headsTagged > 0 && d.desk.headEntries > 0 && d.desk.sets >= 2), d.desk);
  if (s.lit) rec.ok(s.name + ': the look program not drawing, the figure program\'s lit form linked, its shapes in and the body\'s frames packed lit',
    !!(d.desk && d.desk.on && d.desk.linked && d.desk.ready && d.desk.entries > 0 && d.desk.lit > 0 && !d.look), d);
  else rec.ok(s.name + ': `?litdesk=0`: the flat program, no shape fetched', !!(d.desk && !d.desk.on && !d.desk.ready && d.desk.entries === 0 && !d.look), d);
  const shoot = async (name) => {
    const buf = await shotBro(P, OUT, name, rec);
    return buf;
  };
  const at = await shoot(s.name + '-day');
  if (!s.lit) return;
  const day = H.decodePng(await P.page.screenshot());
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
  await P.page.waitForTimeout(800);
  await shoot(s.name + '-unlit');
  const flat = H.decodePng(await P.page.screenshot());
  const w = await broOnScreen(P).catch(() => null);
  const ab = deskCompare(day, flat, at, (w && w.at && w.at.k) || 1);
  console.log('    the bro, lit against unlit: ' + JSON.stringify(ab));
  rec.ok(s.name + ': the bro changes under the sun, lighter on his left than his right', ab.changed > 40 && ab.left > ab.right, ab);
  await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), { sunK: 0, moonK: 1, lamps: [{ fx: 0.6, fy: 0.36, r: 260, a: 1 }] });
  await P.page.waitForTimeout(800);
  await shoot(s.name + '-night');
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
}

/* ═══ v2.3.6978 (card LIT, PR 18): A COMPUTER'S GATHERING FIGURES ═══
   The owner's look on a computer's whole window (`?lookpalette=0`): an axe granted, walked to the nearest tier-1 tree
   (mp-gatherposes' way: the woodcutter made as a tree comes in reach), a click on the tree, and while he chops his
   figure is told its sheet in 'skills' (`__btLitDesk().skillsTagged`) and packed lit (the entries grown).  His pose
   moves between two pictures, so the light is read by the probe; the pictures (by day, and the light held off) are
   for the eye.  `desk-skills-off` (`?litdeskskills=0`): nothing told.  Pictures: litlook-desk-skills{,-off}-{day,unlit}.png. */
async function deskSkillsShots(P, s, OUT, rec, wsPort) {
  await P.page.waitForTimeout(5000);
  const myId = await H.readState(P, (S) => S.myId);
  await H.grant(wsPort, myId, 'item', { invKey: 'woodcutting_axe', count: 1 }).catch(() => {});
  await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 30 }).catch(() => {});
  await H.waitFor(P, (S) => ((S.rpg || {}).inventory || {}).woodcutting_axe || 0, (n) => n > 0, { timeout: 20000, label: 'the axe' }).catch(() => 0);
  await H.closeNpcDialogue(P).catch(() => {});
  const tree = await P.page.evaluate(() => {
    const S = window._gameState.current, p = S.player;
    let best = null, d = Infinity;
    for (const n of S.gatherNodes || []) {
      if (n.nodeType !== 'tree' || !n.alive || (n.gatherLvl || 1) !== 1) continue;
      const dd = Math.hypot(n.x - p.x, n.y - p.y);
      if (dd < d) { d = dd; best = { id: n.id, x: n.x, y: n.y }; }
    }
    return best;
  });
  rec.ok(s.name + ': a tier-1 tree on the commons (guard)', !!tree, tree);
  if (!tree) return;
  await H.glideTo(P, tree.x, tree.y - 130);
  await H.closeNpcDialogue(P).catch(() => {});
  const made = await H.waitFor(P, () => (window.__btStandIns ? window.__btStandIns().chop.state : null), (v) => v === 'ready',
    { timeout: 40000, label: 'the woodcutter made' }).catch(() => null);
  rec.ok(s.name + ': the woodcutter made at the tree (guard)', made === 'ready', made);
  const d0 = await P.page.evaluate(() => (window.__btLitDesk ? window.__btLitDesk() : null));
  await P.page.evaluate(() => { const S = window._gameState.current; S._monstersStash = S.monsters; S.monsters = []; });
  let chopping = false;
  for (let i = 0; i < 8 && !chopping; i++) {
    const at = await P.page.evaluate((nid) => {
      const S = window._gameState.current;
      const n = (S.gatherNodes || []).find((g) => g.id === nid);
      const cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('canvas');
      if (!n || !cv) return null;
      const rc = cv.getBoundingClientRect();
      return { x: Math.round(rc.left + (n.x - S.camera.x) * (S._worldScaleX || 1)), y: Math.round(rc.top + (n.y - 24 - S.camera.y) * (S._worldScaleY || 1)) };
    }, tree.id);
    if (at) await P.page.mouse.click(at.x, at.y);
    await P.page.waitForTimeout(700);
    chopping = await H.readState(P, (S) => !!(S._extraction && S._extraction.skill === 'woodcutting'));
  }
  rec.ok(s.name + ': chopping (guard)', chopping, chopping);
  await P.page.waitForTimeout(1500);
  const d1 = await P.page.evaluate(() => (window.__btLitDesk ? window.__btLitDesk() : null));
  console.log('    chopping: ' + JSON.stringify(d1) + ' (entries before ' + (d0 && d0.entries) + ')');
  if (s.lit) rec.ok(s.name + ": the woodcutter told his sheet in 'skills', more frames packed lit", !!(d1 && d1.on && d1.skillsTagged > 0 && d1.sets >= 8 && d1.entries > d0.entries), { d0, d1 });
  else rec.ok(s.name + ': `?litdeskskills=0`: the woodcutter told nothing, the set not read', !!(d1 && d1.skillsTagged === 0 && d1.sets <= 7), d1);
  await shotBro(P, OUT, s.name + '-day', rec);
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
  await P.page.waitForTimeout(800);
  await shotBro(P, OUT, s.name + '-unlit', rec);
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
}

/* ═══ v2.3.6979 (card LIT, PR 19): A COMPUTER'S FIRE-LIGHTER ═══
   The owner's look on a computer's whole window (`?lookpalette=0`) lighting a fire (mp-firelog's way: his light held
   open, no campfire), his figure made: told its sheet in his own set 'fire' (`__btLitDesk().fireTagged`) and packed lit
   (the entries grown, the set read: 9 sets).  He is held on his fourth frame (kneeling at the log), read by day against
   the same instant with no light (the fire's own flames move and the ground is lit too: a reading, the probe the check).
   `desk-fire-off` (`?litdeskskills=0`): nothing told, the set not read.  Pictures: litlook-desk-fire{,-off}-{day,unlit}.png. */
async function deskFireShots(P, s, OUT, rec) {
  await P.page.waitForTimeout(5000);
  await H.closeNpcDialogue(P).catch(() => {});
  const d0 = await P.page.evaluate(() => (window.__btLitDesk ? window.__btLitDesk() : null));
  await P.page.evaluate(() => { const S = window._gameState.current; S._monstersStash = S.monsters; S.monsters = [];
    S._campfire = null; S._firemaking = { x: S.player.x, y: S.player.y + 6, startedAt: Date.now(), doneAt: Date.now() + 600000 }; });
  const made = await H.waitFor(P, () => (window.__btStandIns ? window.__btStandIns().fire.state : null), (v) => v === 'ready',
    { timeout: 40000, label: 'the fire-lighter made' }).catch(() => null);
  rec.ok(s.name + ': the fire-lighter made (guard)', made === 'ready', made);
  /* his light restarted now he is made, held open, and held on his fourth frame (kneeling at the log: the
     renderer's frame is the time since he began over FIRE_FRAME_MS, 67): his start read as the renderer reads it,
     always 3.5 frames ago (a clock of the page's own lagged the renderer on this box: the two pictures differed) */
  await P.page.evaluate(() => {
    const S = window._gameState.current;
    const f = { x: S.player.x, y: S.player.y + 6, doneAt: Date.now() + 600000 };
    Object.defineProperty(f, 'startedAt', { get: () => Date.now() - Math.round(3.5 * 67), enumerable: true });
    S._firemaking = f;
  });
  await P.page.waitForTimeout(2500);
  const d1 = await P.page.evaluate(() => (window.__btLitDesk ? window.__btLitDesk() : null));
  console.log('    lighting a fire: ' + JSON.stringify(d1) + ' (entries before ' + (d0 && d0.entries) + ')');
  if (s.lit) rec.ok(s.name + ": the fire-lighter told his sheet in 'fire', more frames packed lit", !!(d1 && d1.on && d1.fireTagged > 0 && d1.sets >= 9 && d1.entries > d0.entries), { d0, d1 });
  else rec.ok(s.name + ': `?litdeskskills=0`: the fire-lighter told nothing, the set not read', !!(d1 && d1.fireTagged === 0 && d1.skillsTagged === 0 && d1.sets <= 7), d1);
  const at = await shotBro(P, OUT, s.name + '-day', rec);
  const day = H.decodePng(await P.page.screenshot());
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
  await P.page.waitForTimeout(1200);
  await shotBro(P, OUT, s.name + '-unlit', rec);
  const flat = H.decodePng(await P.page.screenshot());
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
  const w = await broOnScreen(P).catch(() => null);
  const ab = deskCompare(day, flat, at, (w && w.at && w.at.k) || 1);
  console.log('    the fire-lighter, lit against unlit (a reading): ' + JSON.stringify(ab));
  await P.page.evaluate(() => { const S = window._gameState.current; S._firemaking = null; S._campfire = null; });
}

/* ═══ v2.3.6979 (card LIT, PR 19): THE SHIELD ON A COMPUTER ═══
   Never checked by a lit part, and found flat: its three views (shieldSprites.js) were plain pictures told no sheet.
   The owner's look with a shield (the pine shield, as deskKitShots): slung on his back standing and jogging
   (entityRenderer.js's on-back pair) and raised in hand (Q): each view's picture told its sheet in 'shield'
   (`_btLitD`, `__btLitDesk().shieldTagged`), each photographed by day against the same instant with no light, and the
   shield's own box read (the changed pixels: the ground round it is lit too, so against the off-ramp's).
   `desk-shield-off` (`?litdeskkit=0`): nothing told, the shield flat as found.  Pictures:
   litlook-desk-shield{,-off}-{back,jog,up}-{day,unlit}.png and their -crop.png. */
async function deskShieldShots(P, s, OUT, rec) {
  await P.page.waitForTimeout(6000);
  await H.closeNpcDialogue(P).catch(() => {});
  await P.page.evaluate(() => {
    const S = window._gameState.current, R = S.rpg;
    S._monstersStash = S.monsters; S.monsters = [];
    if (!R.shield) R.shield = (R.shieldStash || []).length ? R.shieldStash[0] : { name: 'Pine Shield', type: 'shield', gearBase: 'wood', tierMult: 1, def: 1 };
  });
  await P.page.waitForTimeout(1500);
  const read = () => P.page.evaluate(() => {
    const R = window._pixiRenderer;
    const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
    const one = (sp) => (sp && sp.visible ? { url: (sp.texture && sp.texture.source && sp.texture.source.label) || null, sheet: (sp.texture && sp.texture._btLitD) || null,
      x: Math.round(sp.getGlobalPosition().x), y: Math.round(sp.getGlobalPosition().y), w: Math.round(Math.abs(sp.width)), h: Math.round(sp.height) } : null);
    return { back: d ? (one(d._shieldBackLo) || one(d._shieldBackHi)) : null, held: d ? one(d._shieldSprite) : null,
      probe: window.__btBackShield || null, desk: window.__btLitDesk ? window.__btLitDesk() : null };
  });
  const shieldCompare = (a, b, box) => {
    if (!box) return null;
    const L = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
    let n = 0, changed = 0;
    for (let y = Math.max(0, box.y - (box.h >> 1)); y < box.y + (box.h >> 1); y++) for (let x = Math.max(0, box.x - (box.w >> 1)); x < box.x + (box.w >> 1); x++) {
      n++;
      if (Math.abs(L(a, x, y) - L(b, x, y)) >= 3) changed++;
    }
    return { n, changed };
  };
  const pair = async (tag, pick) => {
    const r = await read();
    await shotBro(P, OUT, s.name + '-' + tag + '-day', rec);
    const day = H.decodePng(await P.page.screenshot());
    {
      await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
      await P.page.waitForTimeout(1200);
      await shotBro(P, OUT, s.name + '-' + tag + '-unlit', rec);
      const flat = H.decodePng(await P.page.screenshot());
      await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
      await P.page.waitForTimeout(600);
      const sh = pick(r);
      /* the canvas is the page's CSS px at dpr 1 (a computer's window) */
      return { r, shield: sh, ab: shieldCompare(day, flat, sh) };
    }
  };
  const back = await pair('back', (r) => r.back);
  console.log('    the shield slung, standing: ' + JSON.stringify(back));
  rec.ok(s.name + ': the shield slung on his back, standing (guard)', !!back.shield, back.r);
  if (s.lit) rec.ok(s.name + ": the slung shield's view told its sheet in 'shield', the set read", !!(back.shield && /^shield\/(front|3q|side)$/.test(back.shield.sheet || '') && back.r.desk && back.r.desk.shieldTagged > 0 && back.r.desk.sets >= 10), { sheet: back.shield && back.shield.sheet, desk: back.r.desk });
  else rec.ok(s.name + ': `?litdeskkit=0`: the shield told nothing, flat as found', !!(back.shield && !back.shield.sheet && back.r.desk && back.r.desk.shieldTagged === 0), back.r.desk);
  /* jogging: held a step east */
  await P.page.keyboard.down('d');
  await P.page.waitForTimeout(700);
  const jog = await pair('jog', (r) => r.back);
  await P.page.keyboard.up('d');
  console.log('    the shield slung, jogging: ' + JSON.stringify({ r: jog.r && jog.r.back, ab: jog.ab }));
  await P.page.waitForTimeout(800);
  /* raised: the pointer to his east, Q (deskKitShots') */
  const w0 = await broOnScreen(P).catch(() => null);
  if (w0 && w0.at) { await P.page.mouse.move(Math.round(w0.at.x + 220), Math.round(w0.at.y - 30 * w0.at.k)); await P.page.waitForTimeout(500); }
  await P.page.keyboard.press('q');
  await P.page.waitForTimeout(3000);
  const up = await pair('up', (r) => r.held);
  console.log('    the shield raised: ' + JSON.stringify(up));
  rec.ok(s.name + ': the shield raised in hand (guard)', !!up.shield, up.r);
  if (s.lit) rec.ok(s.name + ": the raised shield's view told its sheet too", !!(up.shield && /^shield\//.test(up.shield.sheet || '')), up.shield);
}

/* ═══ v2.3.7121 (card LIT, PR 20): WHAT HE CARRIES, LIT, ON A PHONE AND A COMPUTER ═══
   Found flat by reading (LIT-15's "Left flat" items 1 and 3), and photographed here first with the off-ramps (`held-off`,
   `desk-held-off`: the weapon and the shield unchanged by the light).  The owner's look with a sword carried at rest
   (the kit's weapons, equipped the real way) and the pine shield slung on his back; then the shield raised (a phone:
   the block lever, `_shieldUp`; a computer: Q, deskShieldShots').  Each picture asked what it is drawn from: on a phone
   its 256-colour twin with its shape rows (`_btPal.shapeRows`; `__btP256().litKit`: every carried picture, 17), on a
   computer its sheet in 'held' or 'shield' (`_btLitD`; `__btLitDesk().heldTagged`).  Each photographed by day against
   the same instant with no light, and its own box read: the pixels changed, and the box's left half against its right
   (the sun at the upper left: lighter on the left).  Pictures: litlook-<name>-{rest,up}-{day,unlit}.png and their
   -crop.png. */
async function heldShots(P, s, OUT, rec, wsPort) {
  const K = s.desk ? 1 : 3;   /* the screenshot's px a CSS px (a phone at 3x) */
  await P.page.waitForTimeout(5000);
  await H.closeNpcDialogue(P).catch(() => {});
  await P.page.evaluate(() => {
    const S = window._gameState.current, R = S.rpg;
    /* a greatsword written into the page, what the renderer reads (a picture only: nothing is hit): 48 px and wide,
       where the 26 px sword is a line at his hip on a phone's picture (its twin and shape are counted all the same) */
    R.weapon = { name: 'Iron Greatsword', type: 'greatsword', gearBase: 'iron', tierMult: 1, atk: 1 };
    R.activeSlot = 'melee'; S._userCycledSlot = true;
    S._monstersStash = S.monsters; S.monsters = [];
    if (!R.shield) R.shield = (R.shieldStash || []).length ? R.shieldStash[0] : { name: 'Pine Shield', type: 'shield', gearBase: 'wood', tierMult: 1, def: 1 };
  });
  await P.page.waitForTimeout(3000);
  const read = () => P.page.evaluate(() => {
    const R = window._pixiRenderer;
    const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
    const one = (sp) => {
      if (!sp || !sp.visible || !sp.texture || sp.worldAlpha <= 0) return null;
      const src = sp.texture.source, b = sp.getBounds();
      return { url: (src && src.label) || null, numbers: !!(src && src._btPal), shapeRows: (src && src._btPal && src._btPal.shapeRows) || 0, sheet: sp.texture._btLitD || null,
        x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), w: Math.round(b.width), h: Math.round(b.height) };
    };
    return { weapon: d ? one(d._weaponSprite) : null, back: d ? (one(d._shieldBackLo) || one(d._shieldBackHi)) : null, held: d ? one(d._shieldSprite) : null,
      p256: window.__btP256 ? (({ litKit, litKitFlat, lit }) => ({ litKit, litKitFlat, lit }))(window.__btP256()) : null,
      desk: window.__btLitDesk ? (({ on, heldTagged, shieldTagged, sets }) => ({ on, heldTagged, shieldTagged, sets }))(window.__btLitDesk()) : null };
  });
  /* a box's pixels, lit against unlit (screenshot px): changed, and lighter on its left half or its right.  The
     middle half of the piece's box each way (the shield's disc, the blade's middle): mostly its own pixels, not the
     ground round it (lit too) */
  const boxCompare = (a, b, box) => {
    if (!box) return null;
    const L = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
    let n = 0, changed = 0, left = 0, right = 0;
    const x0 = Math.max(0, (box.x - (box.w >> 2)) * K), x1 = (box.x + (box.w >> 2)) * K, y0 = Math.max(0, (box.y - (box.h >> 2)) * K), y1 = (box.y + (box.h >> 2)) * K;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      n++;
      const dl = L(a, x, y) - L(b, x, y);
      if (Math.abs(dl) < 3) continue;
      changed++;
      if (dl > 0) { if (x < box.x * K) left++; else right++; }
    }
    return { n, changed, left, right };
  };
  const pair = async (tag) => {
    const r = await read();
    await shotBro(P, OUT, s.name + '-' + tag + '-day', rec);
    const day = H.decodePng(await P.page.screenshot());
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(1200);
    await shotBro(P, OUT, s.name + '-' + tag + '-unlit', rec);
    const flat = H.decodePng(await P.page.screenshot());
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
    await P.page.waitForTimeout(600);
    return { r, weapon: boxCompare(day, flat, r.weapon), back: boxCompare(day, flat, r.back), held: boxCompare(day, flat, r.held) };
  };
  const rest = await pair('rest');
  console.log('    at rest (a greatsword): ' + JSON.stringify(rest));
  rec.ok(s.name + ': a greatsword carried and the shield slung (guard)', !!(rest.r.weapon && rest.r.back), rest.r);
  const told = (x, set) => (s.desk ? !!(x && new RegExp('^' + set + '/').test(x.sheet || '')) : !!(x && x.numbers && x.shapeRows > 0));
  if (s.lit) {
    rec.ok(s.name + ': the carried greatsword and the slung shield ' + (s.desk ? "told their sheets in 'held' and 'shield'" : 'read as colour numbers with their shapes'),
      told(rest.r.weapon, 'held') && told(rest.r.back, 'shield'), rest.r);
    if (s.desk) rec.ok(s.name + ': every carried picture told (15: the softened blades, the bows, the staff)', !!(rest.r.desk && rest.r.desk.heldTagged >= 15 && rest.r.desk.sets >= 11), rest.r.desk);
    else rec.ok(s.name + ': every carried picture read with its shape (17: 14 weapons, 3 shield views)', !!(rest.r.p256 && rest.r.p256.litKit === 17 && !rest.r.p256.litKitFlat), rest.r.p256);
    rec.ok(s.name + ': (a reading) the greatsword under the sun against the same instant unlit (beside his lit body: the pictures say which side)', true, rest.weapon);
    rec.ok(s.name + ': the slung shield changes under the sun', !!(rest.back && rest.back.changed > 8), rest.back);
  } else {
    rec.ok(s.name + ': the off-ramp: the greatsword and the shield the pictures, told nothing', !!(rest.r.weapon && !rest.r.weapon.numbers && !rest.r.weapon.sheet && rest.r.back && !rest.r.back.numbers && !rest.r.back.sheet), rest.r);
  }
  /* raised */
  if (s.desk) {
    const w0 = await broOnScreen(P).catch(() => null);
    if (w0 && w0.at) { await P.page.mouse.move(Math.round(w0.at.x + 220), Math.round(w0.at.y - 30 * w0.at.k)); await P.page.waitForTimeout(500); }
    await P.page.keyboard.press('q');
  } else {
    await P.page.evaluate(() => { const S = window._gameState.current; S._shieldUp = true; });
  }
  await P.page.waitForTimeout(3000);
  const up = await pair('up');
  console.log('    raised: ' + JSON.stringify(up));
  rec.ok(s.name + ': the shield raised (guard)', !!up.r.held, up.r);
  if (s.lit) {
    rec.ok(s.name + ': the raised shield ' + (s.desk ? 'told its sheet' : 'read with its shape'), told(up.r.held, 'shield'), up.r.held);
    rec.ok(s.name + ': the raised shield changes under the sun', !!(up.held && up.held.changed > 8), up.held);
  }
}

/* ═══ v2.3.7122 (card LIT, PR 21): THE CAPE ═══
   The owner's look, the crimson cape worn on the page, on a phone (the look program draws
   the still from the set 'cape': `bt-look:cape/<cape>-<facing>`, the hood `-hood-`) or a computer (each still's
   picture told its sheet: `_btLitD`): facing south, then north, each by day against the same instant with no light,
   by night (the lever); then walking east.  The cape's own box read on each pair (the changed pixels; the ground
   round it is lit too).  The off-ramp: the pictures, nothing from the set, nothing told. */
async function capeShots(P, s, OUT, rec, wsPort) {
  await P.page.waitForTimeout(6000);
  await H.closeNpcDialogue(P).catch(() => {});
  /* the crimson cape on this page (capeCatalog.js __btSetCape, a driven browser's lever): the worker's own gift (a
     ticket through the mailbox, a rejoin, a redeem) is minutes more of this box's loading screen, and what is
     photographed is the drawing, not the gift */
  const worn = await P.page.evaluate(() => { if (!window.__btSetCape) return false; window.__btSetCape('crimson'); const S = window._gameState.current; S._monstersStash = S.monsters; S.monsters = []; return true; });
  console.log('    the cape worn on this page: ' + worn);
  await P.page.waitForTimeout(3000);
  const read = () => P.page.evaluate(() => {
    const R = window._pixiRenderer;
    const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
    const one = (sp) => (sp && sp.visible && sp.texture ? { name: String(sp.texture._btLookName || (sp.texture.source && ((sp.texture.source.resource && (sp.texture.source.resource.src || sp.texture.source.resource.currentSrc)) || sp.texture.source.label)) || ''), look: !!sp.texture._btLook,
      sheet: sp.texture._btLitD || null, frame: [Math.round(sp.texture.frame.width), Math.round(sp.texture.frame.height)], orig: sp.texture.orig ? [sp.texture.orig.width, sp.texture.orig.height] : null,
      x: Math.round(sp.getGlobalPosition().x), y: Math.round(sp.getGlobalPosition().y), sx: +Math.abs(sp.scale.x).toFixed(4), b: (() => { const q = sp.getBounds(); return [Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)]; })() } : null);
    return { front: d ? one(d._capeSprite) : null, back: d ? one(d._capeBackSprite) : null,
      lit: window.__btCapeLit ? window.__btCapeLit() : null, desk: window.__btLitDesk ? window.__btLitDesk() : null };
  });
  const boxChange = (a, b, box) => {
    if (!box) return null;
    const L = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
    let n = 0, changed = 0, left = 0, right = 0;
    const [bx, by, bw, bh] = box, mid = bx + bw / 2;
    for (let y = Math.max(0, by); y < Math.min(a.height, by + bh); y++) for (let x = Math.max(0, bx); x < Math.min(a.width, bx + bw); x++) {
      n++;
      const dd = L(a, x, y) - L(b, x, y);
      if (Math.abs(dd) >= 3) { changed++; if (x < mid) left += dd; else right += dd; }
    }
    return { n, changed, left: Math.round(left), right: Math.round(right) };
  };
  const k = s.desk ? 1 : 3;   /* the screenshot's px a CSS px */
  const scaled = (q) => (q ? q.map((v) => Math.round(v * k)) : null);
  const pair = async (tag) => {
    const r = await read();
    await shotBro(P, OUT, s.name + '-' + tag + '-day', rec);
    const day = H.decodePng(await P.page.screenshot());
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(1200);
    await shotBro(P, OUT, s.name + '-' + tag + '-unlit', rec);
    const flat = H.decodePng(await P.page.screenshot());
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.42, r: 260, a: 1 }] }));
    await P.page.waitForTimeout(1200);
    await shotBro(P, OUT, s.name + '-' + tag + '-night', rec);
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
    await P.page.waitForTimeout(600);
    const cape = r.back || r.front;
    return { r, ab: boxChange(day, flat, scaled(cape && cape.b)) };
  };
  const face = async (x, y, key) => {
    if (s.desk) { await P.page.keyboard.down(key); await P.page.waitForTimeout(250); await P.page.keyboard.up(key); }
    else {
      await P.page.evaluate(([x, y]) => { const S = window._gameState.current; S.stickX = x; S.stickY = y; }, [x, y]);
      await P.page.waitForTimeout(250);
      await P.page.evaluate(() => { const S = window._gameState.current; S.stickX = 0; S.stickY = 0; });
    }
    await P.page.waitForTimeout(1500);
  };
  const fromSet = (c) => !!c && (s.desk ? /^cape\/crimson-/.test(c.sheet || '') : (c.look && /^(bt-look:)?cape\/crimson-/.test(c.name)));
  const flatPic = (c) => !!c && !c.look && !c.sheet && /traits\/cape\/crimson\//.test(c.name);
  await face(0, 1, 's');
  const south = await pair('south');
  console.log('    the cape facing south: ' + JSON.stringify({ front: south.r.front, back: south.r.back, lit: south.r.lit, ab: south.ab }));
  rec.ok(s.name + ': the cape worn, facing south: the hood in front, the panels behind him (guard)', !!(south.r.front && south.r.back), south.r);
  await face(0, -1, 'w');
  const north = await pair('north');
  console.log('    the cape facing north: ' + JSON.stringify({ front: north.r.front, back: north.r.back, ab: north.ab }));
  rec.ok(s.name + ': facing north, the whole garment over him (guard)', !!north.r.front, north.r);
  /* walking east: the jog's tilt, the stills read a few times along the way */
  const seen = [];
  if (s.desk) await P.page.keyboard.down('d');
  else await P.page.evaluate(() => { const S = window._gameState.current; S.stickX = 1; S.stickY = 0; });
  for (let i = 0; i < 5; i++) { await P.page.waitForTimeout(350); const r = await read(); for (const c of [r.front, r.back]) if (c) seen.push(c); }
  await shotBro(P, OUT, s.name + '-jog-day', rec);
  if (s.desk) await P.page.keyboard.up('d');
  else await P.page.evaluate(() => { const S = window._gameState.current; S.stickX = 0; S.stickY = 0; });
  await P.page.waitForTimeout(800);
  console.log('    the cape walking east: ' + JSON.stringify(seen.map((c) => c.sheet || c.name)));
  /* the MB: the look atlas's pages (a phone; the cape's sheets among them, lit) and a computer's shapes */
  const mb = await P.page.evaluate(() => { const L = window.__btLookPalette ? window.__btLookPalette() : null; const D = window.__btLitDesk ? window.__btLitDesk() : null;
    return { pageMB: L && L.atlas ? L.atlas.pageMB : null, pages: L && L.atlas ? L.atlas.pages : null, sheetMB: L ? L.sheetMB : null, sets: L ? L.sets : null, deskShapeBytes: D ? D.shapeBytes : null }; });
  console.log('    the MB: ' + JSON.stringify(mb));
  const all = [south.r.front, south.r.back, north.r.front, ...seen].filter(Boolean);
  if (s.lit) {
    rec.ok(s.name + ': every still of the cape and its hood ' + (s.desk ? 'told its sheet in \'cape\'' : 'drawn from the set \'cape\'\'s numbers (lit)') + ', standing and walking', all.length >= 4 && all.every(fromSet), all.map((c) => c.sheet || c.name));
    if (s.desk) rec.ok(s.name + ': the lit form read the set \'cape\' and packed its stills lit', !!(north.r.desk && north.r.desk.capeTagged > 0 && north.r.desk.sets >= 11), north.r.desk);
    else rec.ok(s.name + ': the asks served, none fell back', !!(north.r.lit && north.r.lit.litOn && north.r.lit.litDrawing && north.r.lit.served > 0 && north.r.lit.fellBack === 0), north.r.lit);
    rec.ok(s.name + ': the cape changes under the sun, facing north (its box against the same instant unlit), its lighter side the sun\'s (his left)', !!(north.ab && north.ab.changed > 20 && north.ab.left > north.ab.right), north.ab);
  } else {
    rec.ok(s.name + ': `?litcape=0`: every still the picture, as before, nothing from the set, nothing told', all.length >= 4 && all.every(flatPic) && !!(north.r.lit && north.r.lit.litOn === false && north.r.lit.served === 0) && (!s.desk || (north.r.desk && north.r.desk.capeTagged === 0)), { all: all.map((c) => c.name), lit: north.r.lit, desk: north.r.desk && north.r.desk.capeTagged });
  }
}

/* ═══ v2.3.6975 (card LIT, PR 15b): A COMPUTER'S ARMOUR ═══
   The owner's look on a computer's whole window (`?lookpalette=0`), in iron plate and greaves (kitShots' way: the
   kit lever, worn from the bag): the walking layers told their sheet in 'gearwalk' (`__btLitDesk().gearTagged`) and
   drawn by the shine's program's lit form (`sheenLit`, `__btSheenBatch().packed`); the bro by day against the same
   instant with no light, lighter on his left.  `desk-armour-off` (`?litdeskarmour=0`): nothing told, the shine flat.
   Pictures: litlook-desk-armour{,-off}-{day,unlit}.png and their -crop.png. */
async function deskArmourShots(P, s, OUT, rec, wsPort) {
  await P.page.waitForTimeout(5000);
  const myId = await H.readState(P, (S) => S.myId);
  await H.devOp(wsPort, 'kit', myId, { what: 'armor' }).catch(() => {});
  await P.page.waitForFunction(() => ((window._gameState.current.rpg || {}).armorStash || []).some((x) => x && x.mat === 'iron' && x.gid),
    null, { timeout: 15000, polling: 250 }).catch(() => null);
  const worn = await P.page.evaluate(() => {
    const S = window._gameState.current, R = S.rpg;
    const put = (stash, slot) => {
      if (R[slot]) { (R[stash] = R[stash] || []).push(R[slot]); R[slot] = null; }
      const i = (R[stash] || []).findIndex((x) => x && x.mat === 'iron' && x.gid);
      if (i < 0) return null;
      R[slot] = R[stash][i]; R[stash].splice(i, 1);
      return R[slot].gid;
    };
    const t = put('armorStash', 'armor'), l = put('legsStash', 'legsArmor');
    if (window.__btSyncArmorLayers) window.__btSyncArmorLayers(R);
    S.channel.send({ type: 'stats_update', payload: { armorRef: t, legsArmorRef: l } });
    return { t, l };
  });
  rec.ok(s.name + ': the iron plate and greaves worn (guard)', !!(worn.t && worn.l), worn);
  await P.page.waitForTimeout(6000);
  const d = await P.page.evaluate(() => ({ desk: window.__btLitDesk ? window.__btLitDesk() : null, sheen: window.__btSheenBatch ? window.__btSheenBatch() : null }));
  console.log('    the armour: ' + JSON.stringify(d));
  if (s.lit) rec.ok(s.name + ": the armour told its sheet and drawn by the shine's lit form", !!(d.desk && d.desk.on && d.desk.gearTagged > 0 && d.desk.sheenLit > 0 && d.desk.sets >= 7 && d.sheen && d.sheen.packed > 0), d);
  else rec.ok(s.name + ': `?litdeskarmour=0`: no armour told, the shine flat', !!(d.desk && d.desk.gearTagged === 0 && d.desk.sheenLit === 0 && d.desk.sets <= 5), d);
  const at = await shotBro(P, OUT, s.name + '-day', rec);
  const day = H.decodePng(await P.page.screenshot());
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
  await P.page.waitForTimeout(1200);
  await shotBro(P, OUT, s.name + '-unlit', rec);
  const flat = H.decodePng(await P.page.screenshot());
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
  const w = await broOnScreen(P).catch(() => null);
  const ab = deskCompare(day, flat, at, (w && w.at && w.at.k) || 1);
  console.log('    the armoured bro, lit against unlit: ' + JSON.stringify(ab));
  if (s.lit) rec.ok(s.name + ': the armoured bro changes under the sun, lighter on his left than his right', ab.changed > 40 && ab.left > ab.right, ab);
  else rec.ok(s.name + ': (a reading) the armoured bro with the armour\'s light off', true, ab);
}

/* ═══ v2.3.6974 (card LIT, PR 15): A COMPUTER'S FACE PIECE AND STAND-INS ═══
   The owner's look on a computer's whole window (`?lookpalette=0`, the figure program): standing, the monkey's face
   piece (speciesArt.js's copy) told its sheet in 'species' and packed lit (`__btLitDesk().speciesEntries`); then a
   shield on and raised (Q, mp-shieldtoggle's way): the whole figure is the bow's stand-in (its body, its torso over
   the jog's legs), told its sheet in 'standin' and packed lit (`kitTagged`, the entries grown).  Each by day against
   the same instant with no light: the bro changes, lighter on his left (the sun's side).  `desk-kit2-off`
   (`?litspecies=0&litdeskkit=0`): nothing told.  Pictures: litlook-desk-kit2{,-off}-{stand,block}-{day,unlit}.png. */
async function deskKitShots(P, s, OUT, rec) {
  await P.page.waitForTimeout(8000);
  const desk = () => P.page.evaluate(() => (window.__btLitDesk ? window.__btLitDesk() : null));
  const pair = async (tag) => {
    const at = await shotBro(P, OUT, s.name + '-' + tag + '-day', rec);
    const day = H.decodePng(await P.page.screenshot());
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(1200);
    await shotBro(P, OUT, s.name + '-' + tag + '-unlit', rec);
    const flat = H.decodePng(await P.page.screenshot());
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
    await P.page.waitForTimeout(600);
    const w = await broOnScreen(P).catch(() => null);
    return deskCompare(day, flat, at, (w && w.at && w.at.k) || 1);
  };
  const d0 = await desk();
  const sa = await P.page.evaluate(() => (window.__btSpeciesArt ? window.__btSpeciesArt() : null));
  console.log('    standing: ' + JSON.stringify(d0) + ' species ' + JSON.stringify(sa && { builds: sa.builds, litBuilds: sa.litBuilds }));
  if (s.lit) rec.ok(s.name + ": the monkey's face piece (its copy) told its sheet in 'species' and packed lit", !!(d0 && d0.on && d0.speciesTagged > 0 && d0.speciesEntries > 0 && d0.sets >= 5), d0);
  else rec.ok(s.name + ': `?litspecies=0&litdeskkit=0`: the face piece and the stand-ins told nothing, their sets not read', !!(d0 && d0.speciesTagged === 0 && d0.kitTagged === 0 && d0.sets <= 2), d0);
  const st = await pair('stand');
  console.log('    standing, the bro lit against unlit: ' + JSON.stringify(st));
  /* the shield up: the whole figure the bow's stand-in */
  await H.closeNpcDialogue(P).catch(() => {});
  await P.page.evaluate(() => {
    const R = window._gameState.current.rpg;
    if (!R.shield) R.shield = (R.shieldStash || []).length ? R.shieldStash[0] : { name: 'Pine Shield', type: 'shield', gearBase: 'wood', tierMult: 1, def: 1 };
  });
  await P.page.waitForTimeout(1200);
  /* the pointer to his east (the shield follows it): facing south a raised shield keeps the walking body
     (entityRenderer.js v2.3.1805); any other way it borrows the bow's stand-in */
  const w0 = await broOnScreen(P).catch(() => null);
  if (w0 && w0.at) { await P.page.mouse.move(Math.round(w0.at.x + 220), Math.round(w0.at.y - 30 * w0.at.k)); await P.page.waitForTimeout(500); }
  await P.page.keyboard.press('q');
  await P.page.waitForTimeout(3000);
  const up = await H.readState(P, (S) => !!S._shieldUp);
  rec.ok(s.name + ': the shield up (guard)', up, up);
  const d1 = await desk();
  console.log('    the shield up: ' + JSON.stringify(d1));
  if (s.lit) rec.ok(s.name + ": the stand-in figure told its sheet in 'standin', more frames packed lit", !!(d1 && d1.kitTagged > 0 && d1.entries > d0.entries), { before: d0 && d0.entries, d1 });
  const bl = await pair('block');
  console.log('    the shield up, the bro lit against unlit: ' + JSON.stringify(bl));
  if (s.lit) rec.ok(s.name + ': the stand-in figure changes under the sun, lighter on his left than his right', bl.changed > 40 && bl.left > bl.right, bl);
  else rec.ok(s.name + ': (a reading) the stand-in figure with its light off', true, bl);
}

/* ═══ v2.3.6969 (card LIT, PR 10): A PET BESIDE THE BRO ═══
   A pet out (mp-petfetch's lever), standing in BroTown: the pet sheet read with its shape under it (`__btP256().lit`),
   the pet's crop by day against the same instant with no light (lighter on its left, the sun's side), by night;
   `pet-off`: `?litpets=0`, the sheet read with no shape.  Pictures: litlook-pet{,-off}-{day,unlit,night}.png and
   their -crop.png (the bro and his pet, 3x); the owner's look (OWNER_LOOK, part 7's). */
const petOnScreen = (P) => P.page.evaluate(() => {
  const S = window._gameState && window._gameState.current;
  const c = window.__btCamSnap ? window.__btCamSnap() : null;
  const k = c && c.cx ? -c.rawX / c.cx : 0;
  const cv = document.querySelector('canvas');
  const b = cv ? cv.getBoundingClientRect() : { left: 0, top: 0 };
  if (!S || typeof S._petX !== 'number' || !(k > 0)) return null;
  return { x: b.left + c.x + S._petX * k, y: b.top + c.y + S._petY * k, k,
    bro: S.player ? { x: b.left + c.x + S.player.x * k, y: b.top + c.y + S.player.y * k } : null };
});
async function petShots(P, s, OUT, rec, wsPort) {
  const me = await H.readState(P, (S) => S.myId);
  const made = await H.devOp(wsPort, 'trapping', me, { level: 5, pet: { home: 'frost', level: 1 } }).catch(() => null);
  const out = !!(made && made.pet) && await P.page.waitForFunction((id) => {
    const b = window._gameState.current._petBook;
    return !!(b && b.active === id);
  }, made.pet, { timeout: 10000 }).then(() => true).catch(() => false);
  rec.ok(s.name + ': a pet out with you (guard)', out, made);
  await P.page.waitForTimeout(5000);   /* it settles at your heels */
  const p = await P.page.evaluate(() => (window.__btP256 ? window.__btP256() : null));
  const pick = p ? { on: p.on, petSheet: p.petSheet, pictures: p.pictures, offPage: p.offPage, lit: p.lit, litPets: p.litPets } : null;
  console.log('    the pet sheet: ' + JSON.stringify(pick));
  if (s.lit) rec.ok(s.name + ': the pet sheet read with its shape under it', !!(pick && pick.litPets === 1), pick);
  else rec.ok(s.name + ': `?litpets=0`, the pet sheet read with no shape', !!(pick && pick.litPets === 0 && pick.petSheet), pick);
  const shoot = async (tag) => {
    const at = await petOnScreen(P).catch(() => null);
    await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-' + tag + '.png') });
    if (at) {
      const x0 = Math.min(at.x, at.bro ? at.bro.x : at.x) - 50, x1 = Math.max(at.x, at.bro ? at.bro.x : at.x) + 50;
      const y1 = Math.max(at.y, at.bro ? at.bro.y : at.y) + 15;
      const clip = { x: Math.max(0, Math.round(x0)), y: Math.max(0, Math.round(y1 - 150)), width: Math.round(x1 - x0), height: 150 };
      await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-' + tag + '-crop.png'), clip });
    }
    return at;
  };
  const at = await shoot('day');
  const day = s.lit ? H.decodePng(await P.page.screenshot()) : null;
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
  await P.page.waitForTimeout(800);
  await shoot('unlit');
  const flat = s.lit ? H.decodePng(await P.page.screenshot()) : null;
  if (s.lit && at && day && flat) {
    /* the pet's own box (its art about 30 game px each way, standing on its place) */
    const kk = at.k * 3;   /* the screenshot's px a game px (3x) */
    const L = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
    const cx = at.x * 3, cy = at.y * 3;
    let n = 0, changed = 0, left = 0, right = 0;
    for (let y = Math.round(cy - 30 * kk); y < Math.round(cy); y++) {
      for (let x = Math.round(cx - 16 * kk); x < Math.round(cx + 16 * kk); x++) {
        const d = L(day, x, y) - L(flat, x, y);
        n++;
        if (Math.abs(d) < 3) continue;
        changed++;
        if (d > 0) { if (x < cx) left++; else right++; }
      }
    }
    const ab = { n, changed, left, right };
    console.log('    the pet, lit against unlit: ' + JSON.stringify(ab));
    rec.ok(s.name + ': the pet changes under the sun, lighter on its left than its right', changed > n * 0.03 && left > right, ab);
  }
  await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), { sunK: 0, moonK: 1, lamps: [{ fx: 0.55, fy: 0.42, r: 260, a: 1 }] });
  await P.page.waitForTimeout(1500);
  await shoot('night');
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
}

/* ═══ v2.3.6970 (card LIT, PR 11): THE WORLD'S PIECES ═══
   The night held (`?tod=night`).  In BroTown: the slime's splat and orb read as colour numbers with their shape laid
   under them (`__btSlimeSingles`, loaded behind the first loading screen).  Then the Flame Fields (toMonsters): the
   night's light map puts a warm light over each of their pieces in view (`__btWorldFx().night.embers`).
   `world-off` (`?litfx=0`): the splat and the orb full-colour pictures as before, no ember light.
   Pictures: litlook-world{,-off}-{town,fields}.png. */
async function worldBitsShots(P, s, OUT, rec, wsPort) {
  await P.page.evaluate(() => { window.__btTod = 'night'; });   /* the harness holds the day (__btTod 'day'), over ?tod= */
  await P.page.waitForTimeout(4000);
  const ss = await P.page.evaluate(() => (window.__btSlimeSingles ? window.__btSlimeSingles() : null));
  console.log('    the slime\'s splat and orb: ' + JSON.stringify(ss));
  if (s.lit) rec.ok(s.name + ': the splat and the orb as colour numbers, their shapes under them', !!(ss && ss.splat.shaped && ss.orb.shaped), ss);
  else rec.ok(s.name + ': `?litfx=0`, the splat and the orb pictures as before', !!(ss && ss.splat.in && ss.orb.in && !ss.splat.numbers && !ss.orb.numbers), ss);
  /* v2.3.6973 (card LIT, PR 14): the pine arrow and the box trap, read whole as colour numbers with their shapes (p256.js
     `lit-pieces`); the white-hot special's frames read from the arrow's numbers; the trap's break still cut (from its
     numbers, kept in the page: never packed); each lit on the sun's side.  `?litfx=0`: the pictures, as before. */
  /* drawn once first (the A/B sends both to the chip), then, a pack's while later, the break cut: the trap's numbers
     must still be in the page (p256.js packs a picture once a chip has it; the trap's is never packed) */
  const lp = await P.page.evaluate(() => (window.__btLitPieces ? window.__btLitPieces({ ab: true, picture: true }) : null));
  await P.page.waitForTimeout(4000);
  const cutNow = await P.page.evaluate(() => ({ cut: window.__btLitPieces ? window.__btLitPieces({ cut: true }) : null, p256: window.__btP256 ? window.__btP256() : null }));
  if (lp && cutNow.cut) { lp.trapCut = cutNow.cut.trapCut; lp.cutError = cutNow.cut.cutError; }
  if (lp && cutNow.p256) lp.p256 = { kept: cutNow.p256.kept, litPiecesFlat: cutNow.p256.litPiecesFlat, packedNow: cutNow.p256.pack && cutNow.p256.pack.packedNow };
  const pics = {};
  for (const k of ['arrowAB', 'trapAB']) if (lp && lp[k] && lp[k].picture) { pics[k] = lp[k].picture; delete lp[k].picture; }
  console.log('    the arrow and the box trap: ' + JSON.stringify(lp));
  for (const k of Object.keys(pics)) writeFileSync(join(OUT, 'litlook-' + s.name + '-' + k.replace('AB', '') + '.png'), Buffer.from(pics[k].split(',')[1], 'base64'));
  if (s.lit) {
    rec.ok(s.name + ': the arrow and the box trap as colour numbers, their shapes under them', !!(lp && lp.arrow.shaped && lp.trap.shaped), lp);
    rec.ok(s.name + ': the white-hot special\'s frames read from the arrow\'s numbers', !!(lp && lp.hot.ready && lp.hot.fromNumbers), lp && lp.hot);
    rec.ok(s.name + ': a missed trap still breaks into pieces of the box, cut from its numbers (' + (lp && lp.trapCut) + ')', !!(lp && lp.trapCut > 2), lp);
    const lit = (r) => !!(r && r.changed > r.solid * 0.1 && r.upperLeft > r.lowerRight);
    rec.ok(s.name + ': the arrow and the box lit by the sun, lighter on their upper left than their lower right', !!(lp && lit(lp.arrowAB) && lit(lp.trapAB)), lp && { arrow: lp.arrowAB, trap: lp.trapAB });
  } else {
    rec.ok(s.name + ': `?litfx=0`, the arrow and the box trap pictures as before, the heat read from the picture', !!(lp && lp.arrow.in && lp.trap.in && !lp.arrow.numbers && !lp.trap.numbers && lp.hot.ready && !lp.hot.fromNumbers), lp);
    rec.ok(s.name + ': `?litfx=0`, a missed trap breaks as before (' + (lp && lp.trapCut) + ')', !!(lp && lp.trapCut > 2), lp);
  }
  await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-town.png') });
  await toMonsters(P, wsPort, rec, s.name);
  await P.page.waitForTimeout(3000);
  const fx = await P.page.evaluate(() => (window.__btWorldFx ? window.__btWorldFx() : null));
  const night = fx && fx.night;
  console.log('    the night\'s lights in the Flame Fields: ' + JSON.stringify({ lights: fx && fx.lights, night }));
  if (s.lit) rec.ok(s.name + ': the Flame Fields glow at night (a warm light over their pieces in view)', !!(night && night.embers > 0), night);
  else rec.ok(s.name + ': `?litfx=0`, no ember light', !!(night && !night.embers), night);
  await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '-fields.png') });
  await P.page.evaluate(() => clearInterval(window.__litGate));
}

/* ═══ v2.3.6977 (card LIT, PR 16): THE FARM'S GROUND AND A DUNGEON'S FLOOR ═══
   Onto the farm (Visit Your Farm, as mp-farmpalette): its ground lit by its own colours (__btPaletteLoad litCol), a
   picture lit and unlit (the light held off: __btLitHold) and their difference above the bro.  Back out by its gate,
   then to the Great Cave's mouth and in: its floor laid as colour numbers in a grid (__btArenaFloor), lit and unlit.
   `floors-off` (`?litfx=0`): the farm's ground flat, the floor the picture (a TilingSprite) as before.
   Pictures: litlook-floors{,-off}-{farm,cave}{,-unlit}.png. */
async function floorsShots(P, s, OUT, rec, wsPort) {
  const W = 390 * 3, Hh = 844 * 3;
  const crop = { x: 30, y: Math.round(Hh * 0.1), w: W - 60, h: Math.round(Hh * 0.28) };
  const shoot = async (name) => H.decodePng(await P.page.screenshot({ path: join(OUT, 'litlook-' + name + '.png') }));
  const hold = async (on) => { await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), on ? { sunK: 0, moonK: 0, lamps: [] } : null); await P.page.waitForTimeout(900); };
  const abHere = async (name) => {
    await hold(true); const flat = await shoot(name + '-unlit');
    await hold(false); const lit = await shoot(name);
    await hold(true); const flat2 = H.decodePng(await P.page.screenshot());
    await hold(false);
    return abCompare(lit, flat, crop, flat2);
  };
  let stopAlive = false;
  (async () => { while (!stopAlive) { await P.page.keyboard.press('Control').catch(() => {}); for (let i = 0; i < 20 && !stopAlive; i++) await P.page.waitForTimeout(500).catch(() => {}); } })();
  try {
    const id = await H.readState(P, (S) => S.myId);
    await H.devOp(wsPort, 'quests', id);
    await H.devOp(wsPort, 'vitals', id, { god: true, godMinutes: 30 });
    /* ── the farm ── */
    await P.page.evaluate(() => { try { window._uiPanels.building('farm'); } catch (e) { /* the check says */ } });
    let visit = null;
    for (let t0 = Date.now(); Date.now() - t0 < 10000 && !visit;) {
      visit = await P.page.evaluate(() => { const b = document.querySelector('[data-farm-visit]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      if (!visit) await P.page.waitForTimeout(200);
    }
    if (visit) await P.page.touchscreen.tap(visit.x, visit.y);
    const onFarm = await H.waitFor(P, (S) => ({ zone: S.currentZone, hold: !!S._farmArtHold, veil: !!document.querySelector('.bt-zone-loading') }),
      (v) => v.zone === 'farm_home' && !v.hold && !v.veil, { timeout: 60000, label: 'onto the farm' }).catch(() => null);
    rec.ok(s.name + ': onto the farm (guard)', !!onFarm, { visit: !!visit });
    if (onFarm) {
      await P.page.waitForTimeout(3000);
      const pl = await P.page.evaluate(() => (window.__btPaletteLoad ? window.__btPaletteLoad() : null));
      console.log('    the farm\'s pictures as numbers: ' + JSON.stringify(pl));
      if (s.lit) rec.ok(s.name + ': the farm\'s ground read as numbers and lit by its own colours', !!(pl && pl.ground > 0 && pl.litCol > 0), pl);
      else rec.ok(s.name + ': `?litfx=0`, the farm\'s ground as numbers, flat as before', !!(pl && pl.ground > 0 && pl.litCol === 0), pl);
      const ab = await abHere(s.name + '-farm');
      console.log('    the farm, lit against unlit: ' + JSON.stringify(ab));
      if (s.lit) rec.ok(s.name + ': the farm\'s ground changes under the sun, its lighter pixels on the sun\'s side of their edges', ab.share > 1 && ab.upSunSide > 0.5, ab);
      const { FARM_GATE } = await import(H.REPO + '/src/data/farmLayout.js');
      await H.hopTo(P, FARM_GATE.x, 1376 - 52, { step: 80, gap: 220, tries: 60 }).catch(() => {});
      await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
        { timeout: 60000, label: 'back in the Wheel' }).catch(() => null);
    }
    /* ── the Great Cave ── */
    const { WHEEL_DOORS } = await import(H.REPO + '/server/src/wheelspawns.js');
    const D = WHEEL_DOORS.hollows;
    await H.hopTo(P, D.at[0], D.at[1] + 300, { step: 100, gap: 260, tries: 260 }).catch(() => {});
    await H.hopTo(P, D.at[0], D.at[1] + 60, { step: 60, gap: 260, tries: 20 }).catch(() => {});
    let btn = false;
    for (let i = 0; i < 30 && !btn; i++) {
      btn = await P.page.evaluate(() => { const b = document.querySelector('[data-wheel-door]'); if (b) b.click(); return !!b; });
      if (!btn) await P.page.waitForTimeout(400);
    }
    const inCave = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => /^dungeon:/.test(v.zone || '') && !v.loading,
      { timeout: 60000, label: 'into the Great Cave' }).catch(() => null);
    rec.ok(s.name + ': into the Great Cave (guard)', !!inCave, { btn });
    if (inCave) {
      await P.page.waitForTimeout(3000);
      const fl = await P.page.evaluate(() => ({ floor: window.__btArenaFloor || null, load: window.__btPaletteLoad ? window.__btPaletteLoad() : null }));
      console.log('    the Great Cave\'s floor: ' + JSON.stringify(fl));
      if (s.lit) rec.ok(s.name + ': the cave\'s floor as colour numbers, a grid of sprites, lit by its own colours', !!(fl.floor && fl.floor.drawn && fl.floor.numbers && fl.floor.cells > 1 && fl.load && fl.load.floors > 0), fl);
      else rec.ok(s.name + ': `?litfx=0`, the cave\'s floor the picture, tiled as before', !!(fl.floor && fl.floor.drawn && !fl.floor.numbers && fl.load && fl.load.floors === 0), fl);
      const ab = await abHere(s.name + '-cave');
      console.log('    the Great Cave, lit against unlit: ' + JSON.stringify(ab));
      if (s.lit) rec.ok(s.name + ': the cave\'s floor changes under the sun, its lighter pixels on the sun\'s side of their edges', ab.share > 1 && ab.upSunSide > 0.5, ab);
    }
  } finally { stopAlive = true; }
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const only = process.env.BT_QA_LIT_ONLY || '';
  for (const s of SHOTS) {
    if (only ? !only.split(',').includes(s.name) : s.asked) continue;
    const P = s.desk   /* v2.3.6965: a computer's whole window */
      ? await H.newPlayer(browser, { name: 'Lit' + s.name, wsPort, webPort, viewport: DESK, wide: true, world: 'wheel', query: s.query, init: s.heads ? OWNER_HAT : (s.deskKit || s.deskArmour || s.deskSkills || s.deskFire || s.deskShield || s.held || s.cape) ? OWNER_LOOK : null })   /* v2.3.6974: + the owner's look (a monkey); v2.3.6975: + in armour; v2.3.6979: + lighting a fire, his shield; v2.3.7121: + what he carries */
      : await H.newPlayer(browser, { name: 'Lit' + s.name, wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', query: s.query,
        init: s.heads ? OWNER_HAT : (s.ownLook || s.pet || s.species || s.held || s.cape) ? OWNER_LOOK : null });   /* v2.3.7121: + what he carries; v2.3.7122: + the cape */   /* v2.3.6966: the owner's look, saved as his phone has it; v2.3.6969: + beside his pet; v2.3.6968: + the hat */
    try {
      await H.enterWorld(P);
      /* v2.3.7122: this box can sit over 2 minutes on the loading screen, untouched: the page's idle logout would log
         the bro out first ("You were away"), so the test counts as input (mp-stickoverlay's way) and waits longer */
      await P.page.evaluate(() => { setInterval(() => { const S = window._gameState && window._gameState.current; if (S) S._lastInputAt = Date.now(); }, 5000); }).catch(() => null);
      const ok = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
        { timeout: 300000, label: 'into the world (' + s.name + ')' }).catch(() => null);
      rec.ok(s.name + ': in the world (guard)', !!ok, ok);
      if (!ok) continue;
      if (s.ground) { await groundShots(P, s, OUT, rec); continue; }   /* v2.3.6963 */
      if (s.kit) { await kitShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.6968 */
      if (s.deskKit) { await deskKitShots(P, s, OUT, rec); continue; }   /* v2.3.6974 */
      if (s.deskArmour) { await deskArmourShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.6975 */
      if (s.deskSkills) { await deskSkillsShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.6978 */
      if (s.deskFire) { await deskFireShots(P, s, OUT, rec); continue; }   /* v2.3.6979 */
      if (s.deskShield) { await deskShieldShots(P, s, OUT, rec); continue; }   /* v2.3.6979 */
      if (s.cape) { await capeShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.7122 */
      if (s.held) { await heldShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.7121 */
      if (s.desk) { await deskShots(P, s, OUT, rec); continue; }   /* v2.3.6965 */
      if (s.heads) { await headsShots(P, s, OUT, rec); continue; }   /* v2.3.6968 */
      if (s.pet) { await petShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.6969 */
      if (s.species) { await speciesShots(P, s, OUT, rec); continue; }   /* v2.3.6972 */
      if (s.worldBits) { await worldBitsShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.6970 */
      if (s.floors) { await floorsShots(P, s, OUT, rec, wsPort); continue; }   /* v2.3.6977 */
      if (s.woods) {
        const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
        const at = WHEEL_SPAWNS.verdant.points[0];
        await H.glideTo(P, at[0], at[1]);
      }
      /* v2.3.6966: the owner's look: the bro on screen, lit, his drawings over him */
      if (s.ownLook) {
        await P.page.waitForTimeout(8000);
        const own = await ownSprites(P);
        console.log('    the bro on screen: ' + JSON.stringify(own));
        if (s.lit) {
          rec.ok(s.name + ': the bro\'s own body drawn by the lit look program (a look sheet), not a full-colour copy', !!own.bodyLook, own.list);
          rec.ok(s.name + ': his drawings (the checks, the eye\'s erase) laid over it', own.marks && !!(own.stats && own.stats.drawn > 0 && own.stats.lit), own.stats);
          const day = await shotBro(P, OUT, s.name + '-day', rec);
          await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
          await P.page.waitForTimeout(800);
          const flat = await shotBro(P, OUT, s.name + '-unlit', rec);
          await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
          const ab = cropChange(day.crop, flat.crop, day.cx, day.cy);
          console.log('    the bro\'s crop, lit against unlit: ' + JSON.stringify(ab));
          rec.ok(s.name + ': the bro changes under the sun by day, lighter on his left than his right', ab.share > 3 && ab.leftLift > ab.rightLift, ab);
          /* the hair in its Default colour: a reading (LIT-7 names it: still its full-colour sheet) */
          await P.page.evaluate(() => window.__btSetHairColor && window.__btSetHairColor('default'));
          await P.page.waitForTimeout(1500);
          const dh = await ownSprites(P);
          console.log('    the afro in its Default colour is drawn from: ' + dh.hair + (/^bt-look:/.test(dh.hair || '') ? ' (lit)' : ' (a full-colour sheet: flat)'));
          /* v2.3.6968 (card LIT, PR 9): a piece in its own colours drawn from the numbers as drawn, lit */
          rec.ok(s.name + ': the afro in its Default colour drawn from the numbers (lit), not its full-colour sheet', /^bt-look:heads\/hair-afro/.test(dh.hair || ''), dh.list);
          const es = (dh.list || []).find((x) => /^_eyeStyleSprite /.test(x)) || '';
          console.log('    the One Eye piece in its own colours is drawn from: ' + es);
          rec.ok(s.name + ': the One Eye piece in its own colours drawn from the numbers (lit)', /bt-look:heads\/eyestyle-one-eye/.test(es), dh.list);
          await shotBro(P, OUT, s.name + '-default-hair', rec);
        } else {
          rec.ok(s.name + ': lit off, the old copy exactly, nothing laid over it', !own.bodyLook && !own.marks && !!(own.stats && own.stats.drawn === 0 && own.stats.sheets.length === 0), own);
          await shotBro(P, OUT, s.name + '-day', rec);
        }
        continue;
      }
      if (s.bro) {
        await P.page.waitForTimeout(6000);
        /* v2.3.6966: the bro on screen, not only sheets off screen: his body a look sheet, lit or flat */
        const own = await ownSprites(P);
        rec.ok(s.name + ': the bro\'s own body drawn from a look sheet', !!own.bodyLook || !s.lit, own.list);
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
        /* v2.3.6964 (card LIT, PR 5): the Flame Fields hold fire -- the goblins' strips' row and the ground's pieces there
           marked hot (their fire's colours glow, litShape.js litLight); none while flat */
        if (s.lit) rec.ok(s.name + ': the Flame Fields\' fire marked to glow (hot rows of the colours\' atlas)', !!(lit && lit.hotRows > 0), lit && lit.hotRows);
        else rec.ok(s.name + ': lit off, no row marked hot', !!(lit && !lit.hotRows), lit && lit.hotRows);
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
