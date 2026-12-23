/* ═══ v2.3.6641: THE CONTROLLER, ONE SHELL, PLAYED ON A PHONE (card PAD part 3; `?padskin=0` today's look) ═══
 *
 * Check the permanent Block, Jump and Attack controls through combat with
 * real touches in the Wheel, at 430 x 775 upright and 844 x 390 sideways.
 *
 *   0. `&padskin=0` is today's look: no shell, no painted face, the pill;
 *   1. THE SHELL: one, as wide as the play column, its bottom edge ON the
 *      band's top edge (0 px) with the band open and folded, its height the
 *      layout's both times;
 *   2. Each mounted action has a fixed well and a matching painted face.
 *   3. Touch boxes are at least 44 px and never overlap.
 *   4. Vacant action positions pass touches through to the world.
 *   5. Real touches switch the active weapon and light the equipped slot.
 *   5b/c. With manual=5 a rider turns toward and away from a monster.
 *      Charge and Skate appear in distinct positions.
 *   6. Equipping a shield enables Block before combat. A tap raises the
 *      guard, a second tap or Attack lowers it. Block, Jump and Attack
 *      keep the same positions approaching a monster and returning home.
 *   7. no page errors;
 *   8. (part 6) Whirlwind and Shield Bash beside a monster; 8g (part 11) the
 *      steel in a fight at 390 x 844, 375 x 667 and 844 x 390;
 *   9. (v2.3.6646, part 11) `&padgold=1`: the gold for one phone.
 *  10. (v2.3.6941, card OG part 21) the owner's art of 2026-12-02: the plate and
 *      the faces off the owner's sheet; a held thumb shows Jump's PRESSED twin.
 *      (8g: a tier button under it wears the sheet's blank, `padart`.)
 *  11. (v2.3.6945, card OG part 25) a face stays PRESSED while what it does is active (Jump through its
 *      cycle, Skate while riding); Attack full colour and up at rest for every weapon; nothing orange
 *      left on the left stick after a push.  PAD_ONLY=hold: this alone.
 *   PAD_SHOTS=<dir>: the pictures of the PR (town, the fight with the shield
 *   up, the band folded, sideways).
 *
 *   node tools/qa/mp/run.mjs padskin
 */
import * as H from './harness.mjs';
export const lane = 'full';

const UPRIGHT = { width: 430, height: 775 };
const SIDEWAYS = { width: 844, height: 390 };   /* v2.3.6641 (part 4): an iPhone's sideways, where the one band's bars narrow the world (it was 775 x 430, which has none) */
const SEL = {
  jump: '[data-jump]', skate: '[data-ride]', attack: '.bt-rjoy-base', block: '[data-shield]', special: '[data-special]', charge: '[data-charge]',
  whirl: '[data-ability="whirl"]', bash: '[data-ability="bash"]', sprint: '[data-sprint]',
  w1: '[data-pad-well="w1"]', w2: '[data-pad-well="w2"]', w3: '[data-pad-well="w3"]', stick: '[data-well-pic="stick"]',
};
const FACE = { whirl: '[data-ability-face]', bash: '[data-ability-face]', jump: '.bt-pad-face', skate: '.bt-pad-face', attack: '.bt-pad-face', block: '.bt-pad-face', special: '.bt-pad-face', charge: '.bt-pad-face', w1: 'img', w2: 'img', w3: 'img', stick: null };

/* the page as the test reads it: the shell, each control's box and face, the band's top */
const LOOK = (P, extra = {}) => P.page.evaluate(([sel, face]) => {
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, l: r.left, r: r.right, t: r.top, b: r.bottom }; };
  const vis = (el) => { if (!el) return false; let e = el; while (e && e !== document.body) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; e = e.parentElement; } return true; };
  const cs = getComputedStyle(document.documentElement);
  const band = parseFloat(cs.getPropertyValue('--sheet-h')) || parseFloat(cs.getPropertyValue('--dash-h')) || 0;
  const out = { vw: window.innerWidth, vh: window.innerHeight, pad: window.__btPad ? window.__btPad.layout : null, c: {} };
  out.shell = rect(document.querySelector('[data-padhousing="shell"]'));
  const plate = document.querySelector('.bt-pad-plate');
  const rim = plate?.querySelector('path[stroke="url(#btPadSteel)"]');
  out.abilities = window.__btPad?.tier || null;
  out.plate = vis(plate) ? rect(plate) : null;
  out.rise = plate ? Number(plate.dataset.rise) : null;
  out.ledge = plate?.dataset.padhousing === 'tier';
  out.closed = /z$/i.test(rim?.getAttribute('d') || '');
  out.shellShown = vis(document.querySelector('[data-padhousing="shell"]'));
  out.bandTop = window.innerHeight - band;
  out.pill = !!document.querySelector('[data-weapon-pill]:not([data-pad])');
  for (const k of Object.keys(sel)) {
    const el = document.querySelector(sel[k]);
    if (!el || !vis(el)) { out.c[k] = null; continue; }
    const f = face[k] ? el.querySelector(face[k]) : el;
    out.c[k] = { contextual: !!el.dataset.targetSkill, docked: !!el.dataset.dockedSkill, box: rect(el), face: rect(f), pic: el.querySelector('img[data-pic]') ? el.querySelector('img[data-pic]').getAttribute('data-pic') : null };
  }
  out.faces = document.querySelectorAll('.bt-pad').length;
  return out;
}, [{ ...SEL, ...extra }, FACE]);

/* a well's centre on the page: x from the column's left (the shell's), y up from the band */
const WELL = (L, k) => {
  const w = L.pad?.wells?.[k];
  return w && L.shell ? { x: L.shell.l + w.x, y: L.bandTop - w.y, d: w.d } : null;
};
const placed = (v, k) => near(v.c[k]?.face, WELL(v, k === 'jump' ? 'big' : k), 1.5);
const moved = (a, b) => Object.keys(SEL).filter(k => a.c[k] && b.c[k] && !a.c[k].contextual && !b.c[k].contextual && !near(a.c[k].box, b.c[k].box, 0.5));
const plateFits = v => {
  const lip = v.pad?.tray?.ledge, rise = lip?.rise || 0;
  const needsLip = v.shell?.w < 710 && !!(v.c.sprint || v.pad?.wells?.whirl || v.pad?.wells?.bash || v.pad?.wells?.special);
  return !!v.plate && !!v.shell && v.closed && v.ledge === needsLip && !!lip === needsLip
    && v.rise === rise && Math.abs(v.plate.t - v.shell.t + rise) <= 0.5
    && Math.abs(v.plate.b - v.bandTop) <= 0.5 && Math.abs(v.plate.l - v.shell.l) <= 0.5
    && Math.abs(v.plate.r - v.shell.r) <= 0.5;
};
const SAFE_R = 2937;   /* zones.js wheel.safeR, the town's safe ground (mp-skateboard's); the centre is wheelGeom's */
const near = (a, b, tol) => !!a && !!b && Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;
/* v2.3.6642: a real touch's tap (CDP), and the worker's own stamina */
const tapAt = async (P, b, id) => {
  const cdp = P.__cdp || (P.__cdp = await P.page.context().newCDPSession(P.page));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y, id }] });
  await P.page.waitForTimeout(70);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const srvStamina = async (wsPort, id) => { const v = await H.serverPlayer(wsPort, id).catch(() => null); return v && typeof v.stamina === 'number' ? Math.round(v.stamina) : null; };
const overlap = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.5 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.5;

export async function run({ browser, wsPort, webPort, rec }) {
  const players = [];
  const errs = [];
  const keeps = [];
  const shots = process.env.PAD_SHOTS || null;
  try {
    /* PAD_ONLY=rider: the rider's page alone (5b/5c), for a quick look */
    for (const [label, viewport] of (process.env.PAD_ONLY ? [] : [['upright', UPRIGHT], ['sideways', SIDEWAYS]])) {
      /* ── 0: today's look, on a page with the switch thrown ── */
      const O = await H.newPlayer(browser, { name: label === 'upright' ? 'Padoff' : 'Padoffs', wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel', query: 'padskin=0' });
      players.push(O);
      O.page.on('pageerror', (e) => errs.push(label + ' off: ' + String((e && e.message) || e).slice(0, 200)));
      await H.enterWorld(O);
      const inO = await H.waitFor(O, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
      rec.ok(`${label}: the page with \`&padskin=0\` is in the Wheel (guard)`, !!inO, inO);
      await O.page.waitForTimeout(2500);
      const off = await LOOK(O);
      rec.ok(`0. ${label}: \`&padskin=0\` is today's look: no shell, no painted face, the weapon pill`, !off.shell && off.faces === 0 && off.pill && !off.c.w1, { shell: off.shell, faces: off.faces, pill: off.pill });
      await O.ctx.close().catch(() => {});

      /* ── the controller ── `tapms`: this box hands the page a touch's start
         and end about a second apart (70 ms sent; part 4 measured 1036 ms
         between the two events' stamps), past the weapon pill's 600 ms tap,
         so the well's tap read as a hold and never swapped (5, qa.taps 0):
         the window stretched as mp-weaponswap and mp-swaphint stretch it.
         No player's tap is touched (WeaponPill tapMaxMs, tapJump.js). */
      const P = await H.newPlayer(browser, { name: label === 'upright' ? 'Padbro' : 'Padside', wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel', query: 'padskin=1&manual=4&wheelwhole&tapms=4000' });
      players.push(P);
      P.page.on('pageerror', (e) => errs.push(label + ': ' + String((e && e.message) || e).slice(0, 200)));
      await H.enterWorld(P);
      const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
      rec.ok(`${label}: in the Wheel (guard)`, !!inW, inW);
      if (!inW) continue;
      const me = await H.readState(P, (S) => S.myId);
      /* the bow and staff owned (armed the worker's way: harness armWorker, TRAPS 207),
         the sword in hand (5 swaps between them) */
      const armed = await H.armWorker(P, wsPort, me, ['bow', 'staff']).catch(() => []);
      const eqS = await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch((e) => ({ ok: false, why: String(e) }));
      rec.ok(`${label}: bow and staff owned and the sword in hand (guard)`, armed.includes('bow') && armed.includes('staff') && !!(eqS && eqS.ok), { armed, eqS });
      await H.unfoldBand(P).catch(() => null);
      await P.page.waitForTimeout(2500);
      const O1 = await LOOK(P);

      /* 1 */
      rec.ok(`1a. ${label}: one shell, as wide as the column, its bottom on the band's top (${O1.shell && (O1.shell.b - O1.bandTop).toFixed(1)} px)`,
        !!O1.shell && !!O1.pad && Math.abs(O1.shell.b - O1.bandTop) <= 0.5 && Math.abs(O1.shell.w - O1.pad.shell.w) <= 0.5 && Math.abs(O1.shell.h - O1.pad.shell.h) <= 0.5,
        { shell: O1.shell, bandTop: O1.bandTop, pad: O1.pad && O1.pad.shell });
      if (!O1.shell || !O1.pad) continue;
      if (shots && label === 'upright') await P.page.screenshot({ path: shots + '/pad3-town.png' });
      const folded = await H.foldBand(P).catch(() => null);
      await P.page.waitForTimeout(800);
      const F = await LOOK(P);
      if (shots) await P.page.screenshot({ path: shots + '/pad3-' + (label === 'upright' ? 'folded' : 'sideways') + '.png' });
      rec.ok(`1b. ${label}: the band folded (${folded && folded.now}), the shell still on its top edge (${F.shell && (F.shell.b - F.bandTop).toFixed(1)} px), the same height`,
        !!F.shell && Math.abs(F.shell.b - F.bandTop) <= 0.5 && Math.abs(F.shell.h - O1.shell.h) <= 0.5 && F.bandTop !== O1.bandTop, { folded, F: F.shell, bandTop: [O1.bandTop, F.bandTop] });
      /* upright the controls ride the band with the shell; sideways the open
         band is a page over the world and every control (the shell too) steps
         aside under it, as today (game.css html.bt-band-side-open) */
      const KS = ['attack', 'w1', 'w2', 'w3', 'stick'];
      const near2 = label === 'upright'
        ? KS.filter((k) => !F.c[k] || !O1.c[k] || Math.abs((F.c[k].face.y - F.bandTop) - (O1.c[k].face.y - O1.bandTop)) > 1)
        : KS.filter((k) => !F.c[k] || O1.c[k] || O1.shellShown);
      rec.ok(`1c. ${label}: ${label === 'upright' ? 'the controls ride the band with the shell (no Jump button)' : 'the open band hides the shell and the controls, the folded one shows them (no Jump button)'}`, near2.length === 0 && !F.c.jump && !O1.c.jump && !O1.pad.wells.big, { near2, jump: [!!O1.c.jump, !!F.c.jump] });
      /* the rest on the band as a player plays: upright open, sideways folded */
      if (label === 'upright') { await H.unfoldBand(P).catch(() => null); await P.page.waitForTimeout(800); }
      const L = label === 'upright' ? await LOOK(P) : F;

      /* 2 */
      const equipped = await H.readState(P, S => !!S.rpg?.shield && !S._wheelSwim?.on);
      rec.ok(`2. ${label}: Block in town matches shield eligibility`, !!L.c.block === equipped && !!L.pad.wells.block === equipped, { equipped, block: !!L.c.block });
      const miss = Object.keys(SEL).filter(k => (KS.includes(k) || L.c[k]) && !placed(L, k));
      rec.ok(`2a. ${label}: each control sits in its own well`, !miss.length, miss);
      const outside = Object.keys(L.c).filter(k => {
        const face = L.c[k]?.face;
        if (face && (k === 'skate' || (k === 'charge' && L.shell.w >= 360 && L.shell.w < 710))) {
          const b = L.c[k].box;
          return Math.abs(L.shell.t - b.b - 8) > 1 || b.l < L.shell.l || b.r > L.shell.r
            || (k === 'skate' && Math.abs(b.x - L.c.attack.box.x) > 1);
        }
        return face && (!L.plate || face.l < L.plate.l - 0.5 || face.r > L.plate.r + 0.5 || face.t < L.plate.t - 0.5 || face.b > L.plate.b + 0.5);
      });
      rec.ok(`2b. ${label}: fixed keys inside the plate and floating mobility keys 8 px above`, plateFits(L) && !outside.length, { outside, plate: L.plate });
      rec.ok(`2c. ${label}: Skate and Charge have no shared socket`, !L.pad.wells.mobility && !(L.c.skate && L.c.charge));
      rec.ok(`2d. ${label}: the weapon in hand's well lit, its icon in it`, !!L.c.w1 && L.c.w1.pic === 'slot-on', [L.c.w1 && L.c.w1.pic, L.c.w2 && L.c.w2.pic]);

      /* 3 */
      const shown = Object.keys(L.c).filter((k) => L.c[k] && k !== 'stick');
      const small = shown.filter((k) => L.c[k].box.w < 43.5 || L.c[k].box.h < 43.5).map((k) => [k, L.c[k].box.w]);
      const over = [];
      for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) if (overlap(L.c[shown[i]].box, L.c[shown[j]].box)) over.push([shown[i], shown[j]]);
      rec.ok(`3. ${label}: every touch box 44 px or more, none over another`, small.length === 0 && over.length === 0, { small, over });

      /* v2.3.6654. No target means no skill buttons or dead spots on
         the controller. The inactive shield still consumes its own tap. */
      const shield = await P.page.evaluate(() => {
        const el = document.querySelector('[data-pad-inactive="block"]');
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return [[.5,.5],[.5,.08],[.5,.92],[.1,.5],[.9,.5]].every(([x,y]) =>
          el.contains(document.elementFromPoint(r.left+x*r.width, r.top+y*r.height)));
      });
      rec.ok(`4. ${label}: no combat specials in town, Block keeps its target`,
        ['special','whirl','bash'].every(k => !L.c[k] && !L.pad.wells[k]) && (equipped ? !!L.c.block : shield), {shield, equipped});

      /* 10 (v2.3.6658): Version 2 brushed silver-steel console plate with three
         raised 3D joysticks (move, shield, weapon), matched Shield/Weapon sizes
         and symmetric spacing around Shield, engraved EQUIP header, no Jump
         button, working mode-4 Active Weapon touch+drag, and screen-tap jump
         isolation (tapping the game screen jumps without activating Weapon). */
      const ART = await P.page.evaluate(() => {
        const sh = document.querySelector('[data-padhousing="shell"]');
        const w = document.querySelector('[data-pad-well="w1"] img.bt-pad-wellpic');
        const w3 = document.querySelector('[data-pad-well="w3"]');
        const atk = document.querySelector('.bt-rjoy-base[data-joystick="weapon"]');
        const blk = document.querySelector('[data-joystick="shield"]');
        const mv = document.querySelector('[data-well-pic="stick"][data-joystick="move"]');
        const ar = atk ? atk.getBoundingClientRect() : null;
        const br = blk ? blk.getBoundingClientRect() : null;
        const wr = w3 ? w3.getBoundingClientRect() : null;
        const gap = ar && br ? Math.round(ar.left - br.right) : null;
        const eqGap = br && wr ? Math.round(br.left - wr.right) : null;
        return {
          metal: !!sh?.querySelector('path[fill="url(#btPadMetal)"]'),
          brush: !!sh?.querySelector('path[fill="url(#btPadBrush)"]'),
          equip: !!sh?.querySelector('[data-weapon-tray] span'),
          jumpBtn: !!document.querySelector('[data-jump]'),
          probe: window.__btJumpBtn ? window.__btJumpBtn() : null,
          move: !!mv, shield: !!blk, weapon: !!atk, gap, eqGap,
          sameSize: !!(ar && br && Math.abs(ar.width - br.width) <= 1),
          well: w ? w.getAttribute('src') : null,
        };
      });
      const evenGap = label === 'sideways' || (ART.eqGap != null && Math.abs(ART.eqGap - ART.gap) <= 2);
      rec.ok(`10a. ${label}: Version 2 brushed-steel plate, raised 3D joysticks (EQUIP<->Shield ${ART.eqGap}px, Shield<->Weapon ${ART.gap}px), no Jump button`,
        ART.metal && ART.brush && ART.equip && !ART.jumpBtn && ART.probe && ART.probe.screenTap === true && ART.move && ART.shield && ART.weapon && ART.sameSize && evenGap && ART.gap >= 24 && /\/ui\/padart\/slot-on\.png/.test(String(ART.well)), ART);
      if (L.c.attack) {
        const pcdp = await P.ctx.newCDPSession(P.page);
        const downSeen = () => P.page.evaluate(() => {
          const b = document.querySelector('.bt-rjoy-base'), d = b && b.querySelector('img[data-pic="on"][data-down]');
          const S = window._gameState && window._gameState.current;
          return {
            pressed: !!(b && (b.getAttribute('data-pressed') === '1' || b.closest('[data-pressed="1"]'))),
            aimPost: !!(b && b.hasAttribute('data-aim-post')),
            down: d ? getComputedStyle(d).visibility : null,
            autoAttack: !!(S && S.autoAttack),
            aiming: !!(S && S._aiming),
            jumps: (S && S._jumpCount) || 0,
          };
        });
        /* 10b/c/d: touch + drag Active Weapon joystick in town in default mode 4 */
        await pcdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: L.c.attack.box.x, y: L.c.attack.box.y, id: 9 }] });
        await P.page.waitForTimeout(250);
        const held = await downSeen();
        const pressed = await LOOK(P);
        rec.ok(`10c. ${label}: pressing Active Weapon leaves the face and hit area in place`,
          !moved(L, pressed).length && placed(pressed, 'attack') && Math.abs(pressed.c.attack.face.w - L.c.attack.face.w) < .5, pressed.c.attack);
        await pcdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: L.c.attack.box.x - 26, y: L.c.attack.box.y - 14, id: 9 }] });
        await P.page.waitForTimeout(160);
        const dragged = await downSeen();
        if (shots && label === 'upright') await P.page.screenshot({ path: shots + '/pad3-weapon-tilt.png' });
        await pcdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await P.page.waitForFunction(() => {
          const d = document.querySelector('.bt-rjoy-base img[data-pic="on"][data-down]');
          return d && getComputedStyle(d).visibility === 'hidden';
        }, null, { timeout: 5000 }).catch(() => null);
        const lifted = await downSeen();
        rec.ok(`10b. ${label}: holding Active Weapon in mode 4 activates (${held.pressed}/${held.down}), drags 3D tilt (${dragged.aimPost}), and lifts cleanly (${lifted.down})`,
          held.pressed && held.down === 'visible' && dragged.aimPost && !lifted.pressed && !lifted.aimPost && lifted.down === 'hidden', { held, dragged, lifted });

        /* 10d: tapping the right game screen in mode 4 jumps AND NEVER activates Active Weapon */
        const beforeTap = await downSeen();
        const scrPt = { x: Math.round(L.vw * 0.62), y: Math.max(90, Math.round(L.shell.t - 38)) };
        await pcdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: scrPt.x, y: scrPt.y, id: 10 }] });
        await P.page.waitForTimeout(120);
        const midScreenTap = await downSeen();
        await pcdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await P.page.waitForTimeout(220);
        const afterScreenTap = await downSeen();
        rec.ok(`10d. ${label}: tapping the right game screen in mode 4 jumps (${beforeTap.jumps}->${afterScreenTap.jumps}) without ever activating the rightmost joystick`,
          !midScreenTap.pressed && !midScreenTap.autoAttack && !afterScreenTap.pressed && !afterScreenTap.autoAttack && afterScreenTap.jumps > beforeTap.jumps,
          { beforeTap, midScreenTap, afterScreenTap, scrPt });
        if (shots) await P.page.screenshot({ path: shots + '/padart-' + label + '.png' });
      }

      /* 5 */
      const tap = (box, id) => tapAt(P, box, id);
      if (!L.c.w1 || !L.c.w2) { await P.ctx.close().catch(() => {}); continue; }
      const under = await P.page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el ? String(el.getAttribute('data-pad-well') || el.className || el.tagName).slice(0, 50) : null; }, [L.c.w2.box.x, L.c.w2.box.y]);
      await tap(L.c.w2.box, 3);
      const bow = await H.waitFor(P, (S) => S.rpg && S.rpg.activeSlot, (v) => v === 'ranged', { timeout: 6000, label: 'bow in hand' }).catch(() => null);
      await P.page.waitForTimeout(400);
      const B = await LOOK(P);
      await tap(L.c.w1.box, 4);
      const sword = await H.waitFor(P, (S) => S.rpg && S.rpg.activeSlot, (v) => v === 'melee', { timeout: 6000, label: 'sword in hand' }).catch(() => null);
      rec.ok(`5. ${label}: the bow's well puts the bow in hand and lights (${B.c.w2 && B.c.w2.pic}), the sword's puts it back`,
        bow === 'ranged' && B.c.w2 && B.c.w2.pic === 'slot-on' && B.c.w1 && B.c.w1.pic === 'slot' && sword === 'melee',
        { bow, sword, under, qa: await P.page.evaluate(() => { const q = window.__btWeaponPill; return q ? { taps: q.taps, last: q.last, notes: q.notes } : null; }),
          held: await H.readState(P, (S) => S.rpg ? { r: !!S.rpg.rangedWeapon, slot: S.rpg.activeSlot } : null) });

      /* 6: a fight, the band folded as in the owner's mockup.  The kit's
         shield lands in the stash: worn the bag's way (mp-twobuttons 3's) */
      await H.foldBand(P).catch(() => null);
      await H.devOp(wsPort, 'kit', me, { what: 'shield' }).catch(() => null);
      const wear = () => P.page.evaluate(() => {
        const S = window._gameState && window._gameState.current, R = S && S.rpg;
        if (!R) return false;
        if (R.shield) return true;
        if (!Array.isArray(R.shieldStash) || !R.shieldStash.length) return false;
        const sh = R.shieldStash.shift();
        R.shield = sh;
        if (S.channel && S._serverCaps && S._serverCaps.shieldwear) {
          const payload = (typeof sh.gid === 'string' && sh.gid) ? { gid: sh.gid } : { sig: [sh.name || '', sh.gearBase || '', sh.tierMult == null ? '' : sh.tierMult, sh.tier || ''].join('|') };
          try { S.channel.send({ type: 'shield_wear', payload }); } catch (e) { /* the next change reports it */ }
        }
        return true;
      });
      let shieldOn = false;
      for (let k = 0; k < 60 && !shieldOn; k++) { shieldOn = await wear(); if (!shieldOn) await P.page.waitForTimeout(250); }
      rec.ok(`6. ${label}: a shield in hand (guard)`, !!shieldOn);
      await P.page.waitForFunction(() => !!document.querySelector('[data-shield]'), null, { timeout: 8000 }).catch(() => null);
      const T = await LOOK(P);
      const fixed = (view) => [['block', 'block'], ['attack', 'attack']].every(([key, name]) => {
        const c = view.c[key], initial = T.c[key];
        if (!c || !initial) return false;
        const well = WELL(view, name);
        return near(c.face, well, 1.5) && Math.abs(c.face.w - well.d) <= 1.5
          && near(c.box, initial.box, 1) && Math.abs(c.box.w - initial.box.w) <= 0.5;
      });
      rec.ok(`6. ${label}: equipping the shield in town makes Block available immediately with generous space before Attack`,
        fixed(T) && !T.c.jump && T.c.block.box.r + 24 <= T.c.attack.box.l, T.c);
      /* On safe ground an incoming hit cannot lower the shield between taps. */
      const up = () => H.readState(P, (S) => !!S._shieldUp);
      let u1 = null, u2 = null, u3 = null, u4 = null, u5 = null;
      if (T.c.block) {
        await tap(T.c.block.box, 5);
        await P.page.waitForTimeout(1200);   /* no finger on it */
        u1 = await up();
        const guarding = await LOOK(P);
        rec.ok(`6. ${label}: raising Block without a target keeps Bash hidden`, !guarding.c.bash && fixed(guarding) && !moved(T, guarding).length, guarding.c.bash);
        if (shots && label === 'upright') await P.page.screenshot({ path: shots + '/pad3-town-shield-up.png' });
        await tap(T.c.block.box, 6);
        await P.page.waitForTimeout(600);
        u2 = await up();
        const lowered = await LOOK(P);
        rec.ok(`6. ${label}: lowering Block clears Bash and keeps Block available`, !lowered.c.bash && !lowered.pad?.wells.bash && fixed(lowered), lowered.c);
        await tap(T.c.block.box, 7);
        await P.page.waitForTimeout(600);
        u3 = await up();
        const A = (await LOOK(P)).c.attack;
        if (A) { await tap(A.box, 8); await P.page.waitForTimeout(600); u4 = await up(); }
        u5 = await H.readState(P, (S) => S._shieldDroppedWhy || null);
      }
      rec.ok(`6b. ${label}: a tap raises the guard and it stays up with no finger on it (${u1})`, u1 === true);
      rec.ok(`6c. ${label}: a second tap lowers it (${u2})`, u1 === true && u2 === false);
      rec.ok(`6d. ${label}: a tap on Attack lowers it (${u3} then ${u4}, why ${u5})`, u3 === true && u4 === false && u5 === 'attack', { u5 });
      const home = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
      const mon = await H.readState(P, (S) => {
        const p = S.player; let best = null;
        for (const m of S.monsters || []) {
          if (!m?.alive || m.curHp <= 0) continue;
          const d = Math.hypot(m.x - p.x, m.y - p.y);
          if (!best || d < best.d) best = { id: m.id, x: m.x, y: m.y, d: Math.round(d) };
        }
        return best;
      });
      rec.ok(`6. ${label}: a live monster known (guard)`, !!mon, mon);
      if (!mon) { await P.ctx.close().catch(() => {}); continue; }
      await H.hopTo(P, Math.round(mon.x - 130), Math.round(mon.y), { tries: 260 }).catch(() => null);
      const fight = await H.waitFor(P, S => !!S.lockedTarget || S._thumbPhase === 'threat' || S._thumbPhase === 'reach',
        v => v === true, { timeout: 20000, label: 'near the monster' }).catch(() => false);
      await P.page.waitForTimeout(600);
      const G = await LOOK(P);
      rec.ok(`6a. ${label}: Block and Attack stay in their own wells during combat`,
        !!fight && fixed(G) && !G.c.jump, { fight, block: G.c.block, attack: G.c.attack });
      await H.hopTo(P, home.x, home.y, { tries: 260 }).catch(() => null);
      const calm = await H.waitFor(P, S => !S.lockedTarget && (!S._thumbPhase || S._thumbPhase === 'calm') && !S._shieldUp,
        v => v === true, { timeout: 30000, label: 'out of combat' }).catch(() => false);
      await P.page.waitForTimeout(600);
      const C = await LOOK(P);
      rec.ok(`6e. ${label}: back in town the equipped Block stays put spaced from Attack`,
        !!calm && fixed(C) && !C.c.jump, { calm, block: C.c.block, attack: C.c.attack });
      await P.ctx.close().catch(() => {});
    }

    /* ── 5b/5c. Sight changes which button is available. Skate and
       Charge each have a separate fixed location in the tray. On the
       board in town (a click: the button's mouse way; a touch here lasts
       past its 600 ms tap), hopped out on the line to the monster nearest
       the safe ground's edge, to 250 px from it (inside the sight's 440 and
       the view), its back to it; turned TO it, then away.  The turn is
       written, the body's (S._facingAngle, what a still bro is drawn by: the
       sight takes the DRAWN facing, sight.js drawnFace), held while the well
       is read: a board's stick would roll the rider off the safe ground. ── */
    for (const [label, viewport] of (process.env.PAD_ONLY && process.env.PAD_ONLY !== 'rider' ? [] : [['upright', UPRIGHT], ['sideways', SIDEWAYS]])) {
      const P = await H.newPlayer(browser, { name: label === 'upright' ? 'Padride' : 'Padrides', wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel', query: 'padskin=1&manual=5&wheelwhole&tapms=4000' });
      players.push(P);
      P.page.on('pageerror', (e) => errs.push(label + ' rider: ' + String((e && e.message) || e).slice(0, 200)));
      await H.enterWorld(P);
      const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
      const me = inW ? await H.readState(P, (S) => S.myId) : null;
      if (me) await H.armWorker(P, wsPort, me, ['bow']).catch(() => []);   /* the weapons owned, the worker's way (step 0's) */
      const eqS = me ? await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch((e) => ({ ok: false, why: String(e) })) : null;
      if (label === 'sideways') await H.foldBand(P).catch(() => null);   /* sideways the open band is a page over the controls */
      await P.page.waitForTimeout(2000);
      rec.ok(`5b. ${label} rider: in the Wheel with the two buttons, the sword in hand (guard)`, !!inW && !!(eqS && eqS.ok), { inW, eqS });
      if (!inW || !(eqS && eqS.ok)) continue;
      const G5 = await H.wheelGeom();
      const K0 = await LOOK(P);
      if (K0.c.skate) await P.page.mouse.click(K0.c.skate.box.x, K0.c.skate.box.y);
      const rideOn = await H.waitFor(P, (S) => !!(S._ride && S._ride.on), (v) => v, { timeout: 8000, label: 'on the board' }).catch(() => null);
      const pick5 = await P.page.evaluate(([cx, cy, R]) => {
        const S = window._gameState.current; let best = null;
        for (const m of S.monsters || []) {
          if (!m || !m.alive) continue;
          const d = Math.hypot(m.x - cx, m.y - cy) - R;
          if (d > 0 && (!best || d < best.d)) best = { id: String(m.id), x: m.x, y: m.y, d: Math.round(d) };
        }
        return best;
      }, [G5.cx, G5.cy, SAFE_R]);
      rec.ok(`5b. ${label} rider: on the board in town (the board in the Skate well), a monster within 230 px of the safe ground's edge (${pick5 && pick5.d}; guard)`,
        !!rideOn && !!K0.c.skate && near(K0.c.skate.face, WELL(K0, 'skate'), 1.5) && !!pick5 && pick5.d <= 230, { rideOn, skate: K0.c.skate && K0.c.skate.face, pick5 });
      if (!rideOn || !pick5 || pick5.d > 230) continue;
      /* face the monster (`to` true) or turn the back on it, every 100 ms */
      const turn5 = (to) => P.page.evaluate(([id, to]) => {
        const S = window._gameState.current;
        const face = () => { const m = (S.monsters || []).find((x) => x && String(x.id) === id); if (m && S.player) S._facingAngle = Math.atan2(m.y - S.player.y, m.x - S.player.x) + (to ? 0 : Math.PI); };
        face(); clearInterval(window.__padFace); window.__padFace = setInterval(face, 100);
      }, [pick5.id, to]);
      const where5 = () => P.page.evaluate((id) => {
        const S = window._gameState.current, m = (S.monsters || []).find((x) => x && String(x.id) === id);
        return { riding: !!(S._ride && S._ride.on), sight: S._sightPhase || 'none', thumb: S._thumbPhase || 'calm', d: m && S.player ? Math.round(Math.hypot(m.x - S.player.x, m.y - S.player.y)) : null };
      }, pick5.id);
      const a = Math.atan2(pick5.y - G5.cy, pick5.x - G5.cx);
      await turn5(false);
      await H.hopTo(P, Math.round(pick5.x - 250 * Math.cos(a)), Math.round(pick5.y - 250 * Math.sin(a)), { tries: 260 }).catch(() => null);
      await P.page.waitForTimeout(1000);
      await turn5(true);
      const ch = await P.page.waitForFunction(() => !!document.querySelector('[data-charge]'), null, { timeout: 10000 }).then(() => true).catch(() => false);
      await P.page.waitForTimeout(800);   /* several of the board's polls (120 ms) */
      const I = await LOOK(P);
      const inS = { ch, charge: !!I.c.charge, skate: !!I.c.skate, inWell: !!I.c.charge && near(I.c.charge.face, WELL(I, 'charge'), 1.5), at: await where5() };
      if (shots) await P.page.screenshot({ path: shots + '/pad3-rider-sighted-' + label + '.png' });
      rec.ok(`5b. ${label}: a rider with a sword sighted (${inS.at.d} px): Charge appears in its own well and Skate clears`,
        inS.ch && inS.at.riding && inS.charge && inS.inWell && !inS.skate && !I.pad?.wells.skate
        && !!K0.c.skate && !overlap(K0.c.skate.box, I.c.charge.box) && !moved(K0, I).length, inS);
      await turn5(false);
      const gone = await P.page.waitForFunction(() => !document.querySelector('[data-charge]'), null, { timeout: 15000 }).then(() => true).catch(() => false);
      await P.page.waitForTimeout(800);
      const Q = await LOOK(P);
      const outS = { gone, charge: !!Q.c.charge, skate: !!Q.c.skate, inWell: !!Q.c.skate && near(Q.c.skate.face, WELL(Q, 'skate'), 1.5), at: await where5() };
      rec.ok(`5c. ${label}: turned away, the sighting gone, still riding: Skate returns to its previous position, Charge clears`,
        outS.gone && outS.at.riding && outS.skate && outS.inWell && !outS.charge && !Q.pad?.wells.charge && !moved(K0, Q).length, outS);
      await P.page.evaluate(() => clearInterval(window.__padFace));
      await P.ctx.close().catch(() => {});
    }

    /* 8. Test live ability visibility, alignment, touch targets, steel art
       and worker responses. Extra actions have a raised shoulder.
       PAD_ONLY=specials runs just these fights. */
    const SPEC_VIEWS = [['upright', { width: 390, height: 844 }], ['small', { width: 375, height: 667 }], ['compact', { width: 350, height: 690 }], ['sideways', SIDEWAYS]];
    const SPEC_NAME = { upright: 'Padspec', small: 'Padspecm', compact: 'Padspecc', sideways: 'Padspecs' };
    for (const [label, viewport] of (process.env.PAD_ONLY && process.env.PAD_ONLY !== 'specials' ? [] : SPEC_VIEWS)) {
      const P = await H.newPlayer(browser, { name: SPEC_NAME[label], wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel', query: 'padskin=1&manual=4&wheelwhole&tapms=4000' });
      players.push(P);
      P.page.on('pageerror', (e) => errs.push(label + ' specials: ' + String((e && e.message) || e).slice(0, 200)));
      /* v2.3.6642: a real keystroke every 20 s.  The page hangs itself up after two minutes without
         real input (wsClient idleLogout, v2.3.1913); this page waits that long for the shield, the
         hop and the fight on the slow box, and sideways the first tap was then only "I'm back"
         (v2.3.3034): the worker had no player, nothing heard Whirlwind (stamina null, no answer). */
      keeps.push(H.keepAlive(P));
      await H.enterWorld(P);
      const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
      const me = inW ? await H.readState(P, (S) => S.myId) : null;
      if (me) await H.armWorker(P, wsPort, me, ['bow']).catch(() => []);
      const eqS = me ? await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch((e) => ({ ok: false, why: String(e) })) : null;
      if (me) await H.devOp(wsPort, 'kit', me, { what: 'shield' }).catch(() => null);
      let shieldOn = false;
      for (let k = 0; k < 60 && !shieldOn && me; k++) {
        shieldOn = await P.page.evaluate(() => {
          const S = window._gameState && window._gameState.current, R = S && S.rpg;
          if (!R) return false;
          if (R.shield) return true;
          if (!Array.isArray(R.shieldStash) || !R.shieldStash.length) return false;
          const sh = R.shieldStash.shift();
          R.shield = sh;
          if (S.channel && S._serverCaps && S._serverCaps.shieldwear) {
            const payload = (typeof sh.gid === 'string' && sh.gid) ? { gid: sh.gid } : { sig: [sh.name || '', sh.gearBase || '', sh.tierMult == null ? '' : sh.tierMult, sh.tier || ''].join('|') };
            try { S.channel.send({ type: 'shield_wear', payload }); } catch (e) { /* the next change reports it */ }
          }
          return true;
        });
        if (!shieldOn) await P.page.waitForTimeout(250);
      }
      await H.foldBand(P).catch(() => null);
      await P.page.waitForTimeout(1500);
      rec.ok(`8. ${label}: the sword in hand and a shield worn (guard)`, !!inW && !!(eqS && eqS.ok) && shieldOn, { inW, eqS, shieldOn });
      if (!inW || !shieldOn) continue;
      /* v2.3.6948 (card OG part 28): the controller before the tier (the NORMAL tray), beside pad6-specials (the EXTENDED) */
      if (shots) await P.page.screenshot({ path: shots + '/pad6-before-' + label + '.png' });
      /* the requests the page sends, kept (the old button's is `ability`) */
      await P.page.evaluate(() => {
        const S = window._gameState.current; window.__padSent = [];
        const ch = S.channel; if (!ch || ch.__padSpy) return;
        const send = ch.send.bind(ch); ch.__padSpy = true;
        ch.send = (m) => { try { if (m && m.type === 'ability') window.__padSent.push(String(m.payload && m.payload.kind)); } catch (e) { /* kept */ } return send(m); };
      });
      const mon = await H.readState(P, (S) => {
        const p = S.player; let best = null;
        for (const m of S.monsters || []) {
          if (!m?.alive || m.curHp <= 0) continue;
          const d = Math.hypot(m.x - p.x, m.y - p.y);
          if (!best || d < best.d) best = { id: m.id, x: m.x, y: m.y, d: Math.round(d) };
        }
        return best;
      });
      if (!mon) { rec.ok(`8. ${label}: a live monster known (guard)`, false); continue; }
      await H.hopTo(P, Math.round(mon.x - 130), Math.round(mon.y), { tries: 260 }).catch(() => null);
      const fight = await P.page.waitForFunction(() => !!document.querySelector('[data-shield]') && !!document.querySelector('[data-ability="whirl"]')?.getClientRects().length, null, { timeout: 20000 }).then(() => true).catch(() => false);
      await P.page.waitForTimeout(600);
      const LOOK8 = () => LOOK(P, { eat: '[data-quickeat]', burst: '.bt-burst-btn', trap: '[data-trap-round]' });
      const D = await LOOK8();   /* the guard down: Whirlwind alone */
      const up = () => H.readState(P, (S) => !!S._shieldUp);
      /* the presses: the worker's stamina full first, then the button's tap
         (a raised guard spends stamina a tick, so Whirlwind first, the guard
         down, then Bash with it up) */
      const press = async (k, id) => {
        /* v2.3.6642: a press waits for the page's link to read 'connected' AND the worker to hold
           the player (a stamina to read) before it tops the stamina up: a page that has gone idle
           (see the keystroke above) has no player there, and its detail says so */
        const ready = async () => {
          const t = Date.now(); let st = null, v = null;
          while (Date.now() - t < 45000) {
            st = await H.readState(P, (S) => ({ link: S._realtimeStatus || null, dead: !!(S.player && S.player.dead), id: S.myId })).catch(() => null);
            v = await srvStamina(wsPort, me);
            if (st && st.link === 'connected' && !st.dead && v != null) break;
            await P.page.waitForTimeout(500);
          }
          return { st, v, waited: Date.now() - t };
        };
        const rd = await ready();
        await H.devOp(wsPort, 'vitals', me, { stamina: 100 }).catch(() => null);
        await H.waitFor(P, (S) => (S.rpg ? S.rpg.stamina : 0), (v) => v >= 90, { timeout: 15000, label: 'stamina full' }).catch(() => null);
        const s0 = await srvStamina(wsPort, me);
        await P.page.evaluate(() => { window.__padSent = []; });
        const t0 = await P.page.evaluate(() => Date.now());   /* a refusal after the tap (the page's field is read, never written) */
        const L9 = await LOOK8();
        if (L9.c[k]) await tapAt(P, L9.c[k].box, id);
        const sent0 = Date.now();
        /* the worker's answer: its stamina spent (the press pays at once, and a guard-down pool
           fills again within a second on this box, so the lowest reading since the tap counts), or
           its refusal of that cast (ability_rejected: it heard it).  Up to 8 s of the renderer's
           clock, never a 60 fps window (TRAPS section 200). */
        let s1 = null, nope = null, heard = null, low = s0;
        while (Date.now() - sent0 < 8000) {
          s1 = await srvStamina(wsPort, me);
          if (s1 != null && (low == null || s1 < low)) low = s1;
          nope = await H.readState(P, (S) => S._lastAbilityReject || null);
          heard = (s0 != null && low != null && low < s0 - 2) ? 'spent' : (nope && nope.kind === k && nope.at >= t0 ? 'refused: ' + nope.reason : null);
          if (heard && Date.now() - sent0 > 1500) break;
          await P.page.waitForTimeout(150);
        }
        const sent = await P.page.evaluate(() => window.__padSent.slice());
        return { shown: !!L9.c[k], sent, s0, s1, low, heard, ready: rd };
      };
      /* Check both actions before casting. Whirlwind can kill the target
         and remove its own button, even while the shield remains raised. */
      if (D.c.block) await tapAt(P, D.c.block.box, 21);
      const raised = await P.page.waitForFunction(() => !!document.querySelector('[data-ability="bash"]')?.getClientRects().length, null, { timeout: 8000 }).then(() => true).catch(() => false);
      await P.page.waitForTimeout(600);
      /* v2.3.6643 (card PAD part 8): the read waits for Attack's socket first.
         8c was red one run in three upright (part 22's runs on e1467159: its
         list lacked `attack`): the Attack button was not yet seated (shown,
         its face in the attack well) when the step read, after the guard's
         tap.  Up to 8 s; a button that never seats still fails 8c below. */
      await P.page.waitForFunction(() => {
        const el = document.querySelector('.bt-rjoy-base');
        const f = el && el.querySelector('.bt-pad-face');
        const sh = document.querySelector('[data-padhousing="shell"]');
        const L = window.__btPad && window.__btPad.layout;
        if (!f || !sh || !L || !L.wells || !L.wells.attack) return false;
        for (let e = el; e && e !== document.body; e = e.parentElement) {
          const cs = getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
        }
        const cs = getComputedStyle(document.documentElement);
        const band = parseFloat(cs.getPropertyValue('--sheet-h')) || parseFloat(cs.getPropertyValue('--dash-h')) || 0;
        const r = f.getBoundingClientRect(), s = sh.getBoundingClientRect(), w = L.wells.attack;
        return Math.abs(r.left + r.width / 2 - (s.left + w.x)) <= 1.5 && Math.abs(r.top + r.height / 2 - (window.innerHeight - band - w.y)) <= 1.5;
      }, null, { timeout: 8000, polling: 100 }).catch(() => null);
      const G = await LOOK8();
      if (shots) await P.page.screenshot({ path: shots + '/pad6-specials-' + label + '.png' });
      const guarded = await up();
      const byEnemy = (v,k) => {
        const c = v.c[k];
        return c?.contextual && !v.pad?.wells[k] && c.box.b < v.shell.t
          && c.box.l >= v.shell.l && c.box.r <= v.shell.r;
      };
      rec.ok(`8. ${label}: the controller stays fixed during a guard`,
        plateFits(D) && plateFits(G) && near(G.shell, D.shell, .5), {plate:G.plate, shell:G.shell});
      rec.ok(`8a. ${label}: sword lock offers Whirlwind and guard adds Bash beside the monster`,
        fight && raised && guarded && byEnemy(D,'whirl') && !D.c.bash
        && byEnemy(G,'whirl') && byEnemy(G,'bash') && !G.c.special,
        { fight, raised, guarded, whirl: G.c.whirl, bash: G.c.bash, abilities: G.abilities });
      const boxes = Object.keys(G.c).filter((k) => G.c[k] && G.c[k].box && k !== 'stick').map((k) => [k, G.c[k].box]);
      const small8 = boxes.filter(([k, b]) => b.w < 44 - 0.5 || b.h < 44 - 0.5).map(([k, b]) => [k, b.w, b.h]);
      const over8 = [];
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (overlap(boxes[i][1], boxes[j][1])) over8.push([boxes[i][0], boxes[j][0]]);
      rec.ok(`8b. ${label}: every touch box shown 44 px at least, none over another (${boxes.map((b) => b[0]).join(' ')})`, small8.length === 0 && over8.length === 0, { small8, over8 });
      const offWells = v => Object.keys(SEL).filter(k => {
        const c = v.c[k];
        if (c?.docked) return k !== 'special' || Math.abs(c.box.x - v.c.attack.box.x) > 1 || Math.abs(v.shell.t - c.box.b - 8) > 1;
        return c && !c.contextual && !placed(v, k);
      });
      const off8 = offWells(G), shifted = moved(D, G);
      rec.ok(`8c. ${label}: mounting Bash keeps every other action in its own well`,
        !off8.length && !shifted.length && !!G.c.attack && !!G.c.block && !G.c.jump, { off8, shifted });
      /* v2.3.6646 (card PAD part 11; the owner: "Turn steel"): in this fight
         the three places wear the steel sheet's colours, never the gold:
         8g. Whirlwind's and Shield Bash's ring the steel gradient (data-metal,
             the ring's computed stroke; its cooldown's grey as before); Attack's ready glow, and Special's,
             the cold light DEEBF6 (its --pad-acc and the glow's box-shadow);
             the energy strip loaded is the steel one, the gold never asked */
      const ST = await P.page.evaluate(() => {
        const ring = (k) => { const e = document.querySelector('[data-ability="' + k + '"] .bt-skin'); const c = e && e.querySelector('.bt-skin-ringc');
          return e ? { metal: e.getAttribute('data-metal'), stroke: c ? getComputedStyle(c).stroke : null } : null; };
        const acc = (k) => { const e = document.querySelector('.bt-pad[data-pad="' + k + '"]'); const g = e && e.querySelector('.bt-pad-glow');
          return e ? { acc: (e.style.getPropertyValue('--pad-acc') || '').trim().toUpperCase(), shadow: g ? getComputedStyle(g).boxShadow : null } : null; };
        /* the strip is read off the page's thread (p256.js, stripRead.js), in
           no resource list: fxStrips.js's probe names the one asked for */
        const bb = window.__btBlockBars ? window.__btBlockBars() : null;
        return { whirl: ring('whirl'), bash: ring('bash'), attack: acc('attack'), special: acc('special'), strip: bb };
      });
      /* a ring in the tier is steel, or the grey its cooldown or Disabled
         wears as before (btSkinDim, btSkinGrey), never a gold gradient */
      const steelRing = (r) => (!!r && r.metal === 'padart') || (!!r && r.metal === 'steel' && /btSkin(Steel|Dim|Grey|Quiet)/.test(String(r.stroke)) && !/btSkin(Gold|Lit|Press)\b/.test(String(r.stroke)));   /* v2.3.6941: under the owner's art a tier button wears the sheet's blank */
      const coldGlow = (a) => !a || (a.acc === '#DEEBF6' && /rgb\(222, 235, 246\)/.test(String(a.shadow)));
      rec.ok(`8g. ${label}: steel, not gold: the tier's rings (${ST.whirl && ST.whirl.metal}, ${ST.bash && ST.bash.metal}), Attack's glow ${ST.attack && ST.attack.acc}, Special's ${ST.special ? ST.special.acc : 'not shown'}, the energy strip ${ST.strip ? ST.strip.stamina.replace(/^.*\//, '') + (ST.strip.cut ? ' (cut)' : ' (not cut)') : 'none'}`,
        steelRing(ST.whirl) && steelRing(ST.bash) && !!ST.attack && coldGlow(ST.attack) && coldGlow(ST.special)
        && !!ST.strip && /\/blocks-stam-steel\.webp\b/.test(ST.strip.stamina) && ST.strip.cut, ST);
      /* Lower the guard to avoid billing its drain as Whirlwind's cost. */
      if (await up() && G.c.block) await tapAt(P, G.c.block.box, 26);
      await P.page.waitForFunction(() => !document.querySelector('[data-ability="bash"]'), null, { timeout: 5000 }).catch(() => null);
      const pw = await press('whirl', 23);
      rec.ok(`8e. ${label}: tapping Whirlwind sends a request and the worker answers`,
        pw.shown && pw.sent.includes('whirl') && !!pw.heard, pw);
      if (!await up() && G.c.block) await tapAt(P, G.c.block.box, 27);
      await P.page.waitForFunction(() => !!document.querySelector('[data-ability="bash"]')?.getClientRects().length, null, { timeout: 8000 }).catch(() => null);
      const pb = await press('bash', 22);
      rec.ok(`8d. ${label}: a tap on Shield Bash sends the old button's request (${pb.sent.join(',')}) and the worker answers it (${pb.heard}; stamina ${pb.s0} -> ${pb.s1})`,
        pb.shown && pb.sent.includes('bash') && !!pb.heard, pb);
      /* the bow, the guard down */
      if (await up()) { const B0 = await LOOK8(); if (B0.c.block) await tapAt(P, B0.c.block.box, 24); await P.page.waitForTimeout(800); }
      const B1 = await LOOK8();
      if (B1.c.w2) await tapAt(P, B1.c.w2.box, 25);
      const bow = await H.waitFor(P, (S) => S.rpg && S.rpg.activeSlot, (v) => v === 'ranged', { timeout: 8000, label: 'bow in hand' }).catch(() => null);
      await P.page.waitForTimeout(1200);
      const W = await LOOK8();
      const bowUp = await up();
      /* A bow can guard without a lock. Block and Attack keep their wells. */
      const offW = offWells(W), movedW = moved(G, W);
      rec.ok(`8f. ${label}: switching to bow with guard down removes both abilities and preserves the other controls`,
        bow === 'ranged' && !bowUp && !!W.c.block && !W.c.jump && !!W.c.attack && !W.c.whirl && !W.c.bash && (!W.c.special || W.c.special.docked)
        && !W.abilities && !W.pad?.wells.whirl && !W.pad?.wells.bash && plateFits(W) && !offW.length && !movedW.length,
        { bow, bowUp, whirl: !!W.c.whirl, bash: !!W.c.bash, abilities: W.abilities, offW, movedW });
      await P.ctx.close().catch(() => {});
    }
    /* ── 9 (v2.3.6646, card PAD part 11): `&padgold=1`, the gold for one
       phone: Attack's accent the gold of 2026-11-25 (FFB347), the energy
       strip the owner's gold one, the controller otherwise as without it.
       PAD_ONLY=gold: this alone. ── */
    for (const [label, viewport] of (process.env.PAD_ONLY && process.env.PAD_ONLY !== 'gold' ? [] : [['upright', { width: 390, height: 844 }]])) {
      const P = await H.newPlayer(browser, { name: 'Padgold', wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel', query: 'padskin=1&wheelwhole&padgold=1&padart=0' });   /* v2.3.6941: the gold is the steel set's; `padart=0` it */
      players.push(P);
      P.page.on('pageerror', (e) => errs.push(label + ' gold: ' + String((e && e.message) || e).slice(0, 200)));
      await H.enterWorld(P);
      await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
      await P.page.waitForTimeout(1500);
      const GD = await P.page.evaluate(() => {
        const e = document.querySelector('.bt-pad[data-pad="attack"]');
        const sh = document.querySelector('[data-padhousing="shell"]');
        return { steel: !!sh?.querySelector('.bt-pad-plate path[stroke="url(#btPadSteel)"][fill="#242b34"]'), shell: !!document.querySelector('[data-padhousing]'), acc: e ? (e.style.getPropertyValue('--pad-acc') || '').trim().toUpperCase() : null,
          strip: window.__btBlockBars ? window.__btBlockBars() : null };
      });
      rec.ok(`9. ${label}: &padgold=1 (with &padart=0, v2.3.6941: the steel set ${GD.steel}) gives the gold back: the controller drawn (${GD.shell}), Attack's accent ${GD.acc}, the energy strip ${GD.strip && GD.strip.stamina.replace(/^.*\//, '')}`,
        GD.shell && GD.steel && GD.acc === '#FFB347' && !!GD.strip && /\/blocks-stam\.webp\b/.test(GD.strip.stamina), GD);
      await P.ctx.close().catch(() => {});
    }
    /* ── 11 (v2.3.6945, card OG part 25; the owner, 2026-12-02: "New beveled buttons should stay depressed
       while active. All primary weapon type attack buttons are darkened when they should be in full color and
       beveled by default. Skateboarding button depressed while skateboard active. Jump button depressed until
       jump cycle is complete ... also there's a strange orangish effect after I use the left joystick remove
       that"), upright, the owner's art, the two buttons (`manual=5`, where the orange was: the sprint's ring):
         11a. Attack at rest, nothing in reach, for the sword, the bow and the staff: the weapon's own face, full
              colour (the disc, its face and the picture at opacity 1), UP (its PRESSED twin hidden);
         11b. Jump tapped: its PRESSED twin shown with no thumb on it through the air, and UP again once the
              jump's cycle is over (a press may jump again);
         11c. Skate: on the board, its PRESSED twin shown with no thumb on it; off it, UP;
         11d. the left stick pushed to its rim and let go: nothing orange left on the stick (the sprint's
              colour on the turn ring, the groove's warm edge, the rod's gold) a moment after.
       PAD_ONLY=hold: this alone. ── */
    for (const [label, viewport] of (process.env.PAD_ONLY && process.env.PAD_ONLY !== 'hold' ? [] : [['upright', UPRIGHT]])) {
      const P = await H.newPlayer(browser, { name: 'Padhold', wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel', query: 'padskin=1&manual=5&wheelwhole&tapms=4000&jumpms=3000' + (process.env.PAD_HOLD_Q ? '&' + process.env.PAD_HOLD_Q : '') });   /* PAD_HOLD_Q: more of the address (manual=5, the two buttons), by hand; jumpms: a 3 s jump, so this slow box reads it in the air */
      players.push(P);
      P.page.on('pageerror', (e) => errs.push(label + ' hold: ' + String((e && e.message) || e).slice(0, 200)));
      await H.enterWorld(P);
      const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
      const me = inW ? await H.readState(P, (S) => S.myId) : null;
      const armed = me ? await H.armWorker(P, wsPort, me, ['bow', 'staff']).catch(() => []) : [];
      const eqS = me ? await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch((e) => ({ ok: false, why: String(e) })) : null;
      await H.unfoldBand(P).catch(() => null);
      await P.page.waitForTimeout(2000);
      rec.ok(`11. ${label}: in the Wheel, a sword, a bow and a staff owned (${armed.join(' ')}; guard)`, !!inW && !!(eqS && eqS.ok) && armed.includes('bow') && armed.includes('staff'), { inW, eqS, armed });
      if (!inW) continue;
      const cdp = await P.ctx.newCDPSession(P.page);
      const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
      const tap = async (b, id) => { await touch('touchStart', [{ x: b.x, y: b.y, id }]); await P.page.waitForTimeout(70); await touch('touchEnd', []); };
      /* a face's look: which picture shows, its PRESSED twin's visibility, and every opacity on the way up */
      const FACEOF = (sel) => P.page.evaluate((sel) => {
        const b = document.querySelector(sel);
        if (!b) return null;
        const pad = b.querySelector('.bt-pad');
        const up = [...b.querySelectorAll('.bt-pad-face>img:not([data-down])')].find((i) => getComputedStyle(i).display !== 'none');
        const dn = up ? b.querySelector('.bt-pad-face>img[data-down][data-pic="' + up.getAttribute('data-pic') + '"]') : null;
        let op = 1;
        for (let e = up; e && e !== document.body; e = e.parentElement) op *= +getComputedStyle(e).opacity;
        return { pic: up ? up.getAttribute('src').replace(/^.*\/ui\//, '').replace(/\?.*$/, '') : null, held: pad ? pad.getAttribute('data-held') : null,
          down: dn ? getComputedStyle(dn).visibility : null, op: Math.round(op * 100) / 100, pressed: !!b.closest('[data-pressed="1"]') || b.getAttribute('data-pressed') === '1',
          rstate: b.getAttribute('data-rstate') };
      }, sel);

      /* 11a: the three weapons at rest */
      const A = {};
      for (const [k, slot, well] of [['sword', 'melee', 'w1'], ['bow', 'ranged', 'w2'], ['staff', 'staff', 'w3']]) {
        const L0 = await LOOK(P);
        if (L0.c[well]) await tap(L0.c[well].box, 20);
        await H.waitFor(P, (S) => S.rpg && S.rpg.activeSlot, (v) => v === slot, { timeout: 6000, label: k + ' in hand' }).catch(() => null);
        await P.page.waitForTimeout(700);
        A[k] = await FACEOF('.bt-rjoy-base');
      }
      const okA = (k) => A[k] && A[k].pic === 'padart/attack-' + k + '.png' && A[k].op === 1 && A[k].down === 'hidden';
      rec.ok(`11a. ${label}: Attack at rest is the weapon's own face, full colour and up: sword ${A.sword && A.sword.pic} ${A.sword && A.sword.op}, bow ${A.bow && A.bow.pic} ${A.bow && A.bow.op}, staff ${A.staff && A.staff.pic} ${A.staff && A.staff.op} (${A.sword && A.sword.rstate})`,
        okA('sword') && okA('bow') && okA('staff'), A);
      if (shots) await P.page.screenshot({ path: shots + '/padhold-rest.png' });
      { const L0 = await LOOK(P); if (L0.c.w1) await tap(L0.c.w1.box, 21); await P.page.waitForTimeout(500); }

      /* 11b (v2.3.6657): tapping the game screen above the Version 2 controller
         jumps (and tapping again mid-air performs the double-jump flip), while
         tapping the brushed-metal gap between Shield & Active Weapon does NOT jump. */
      const L1 = await LOOK(P);
      const screenY = Math.max(90, Math.round((L1.shell ? L1.shell.t : L1.bandTop - 90) - 120));
      const j0 = await P.page.evaluate(() => ({ j: window.__btJumpBtn(), s: { c: window._gameState.current._jumpCount || 0, f: window._gameState.current._flipCount || 0 } }));
      await tap({ x: Math.round(L1.vw * 0.78), y: screenY }, 22);
      const jumped = await H.waitFor(P, (S) => ({ c: S._jumpCount || 0, air: !!(S._jump && Date.now() - S._jump.t0 < S._jump.dur) }),
        (v) => v.c > j0.s.c && v.air, { timeout: 4000, label: 'screen tap jump' }).catch(() => null);
      /* Wait until inside the flip window (FLIP_FROM..FLIP_TO of jumpms=3000 -> ~1000ms), then tap left game screen to flip. */
      await P.page.waitForTimeout(950);
      await tap({ x: Math.round(L1.vw * 0.22), y: screenY }, 23);
      const flipped = await H.waitFor(P, (S) => S._flipCount || 0, (v) => v > j0.s.f, { timeout: 3000, label: 'screen tap flip' }).catch(() => null);
      await H.waitFor(P, (S) => !(S._jump && Date.now() - S._jump.t0 < S._jump.dur), (v) => v === true, { timeout: 6000, label: 'landed' }).catch(() => null);
      await P.page.waitForTimeout(250);
      /* Tap the brushed-metal gap between Shield and Active Weapon inside the controller bar -> must NOT jump. */
      const barGap = await P.page.evaluate(() => {
        const blk = document.querySelector('[data-joystick="shield"]'), atk = document.querySelector('.bt-rjoy-base[data-joystick="weapon"]');
        if (!blk || !atk) return null;
        const br = blk.getBoundingClientRect(), ar = atk.getBoundingClientRect();
        return { x: Math.round((br.right + ar.left) / 2), y: Math.round((br.top + br.bottom) / 2) };
      });
      const cBeforeGap = await H.readState(P, (S) => S._jumpCount || 0);
      if (barGap) { await tap(barGap, 24); await P.page.waitForTimeout(450); }
      const cAfterGap = await H.readState(P, (S) => S._jumpCount || 0);
      rec.ok(`11b. ${label}: tapping game screen jumps (${j0.s.c} -> ${jumped && jumped.c}), mid-air tap flips (${j0.s.f} -> ${flipped}), metal bar gap does not jump (${cBeforeGap} -> ${cAfterGap})`,
        !L1.c.jump && !!jumped && jumped.c > j0.s.c && flipped > j0.s.f && !!barGap && cAfterGap === cBeforeGap,
        { j0, jumped, flipped, barGap, cBeforeGap, cAfterGap });

      /* 11c: Skate (a click: the button's mouse way, as 5b) */
      const L2 = await LOOK(P);
      let rideOn = null, rideDown = null, rideOff = null, rideUp = null;
      if (L2.c.skate) {
        await P.page.mouse.click(L2.c.skate.box.x, L2.c.skate.box.y);
        rideOn = await H.waitFor(P, (S) => !!(S._ride && S._ride.on), (v) => v, { timeout: 8000, label: 'on the board' }).catch(() => null);
        /* the button's own redraw (its 120 ms poll; this box draws late): its data-ride says it is ridden */
        await P.page.waitForFunction(() => !!document.querySelector('[data-ride="on"]'), null, { timeout: 8000 }).catch(() => null);
        await P.page.waitForTimeout(300);
        rideDown = (await FACEOF('[data-ride]')) || {};
        rideDown.ride = await P.page.evaluate(() => { const b = document.querySelector('[data-ride]'); return b ? b.getAttribute('data-ride') : null; });
        if (shots) await P.page.screenshot({ path: shots + '/padhold-riding.png' });
        await P.page.mouse.click(L2.c.skate.box.x, L2.c.skate.box.y);
        rideOff = await H.waitFor(P, (S) => !(S._ride && S._ride.on), (v) => v, { timeout: 8000, label: 'off the board' }).catch(() => null);
        await P.page.waitForFunction(() => !document.querySelector('[data-ride="on"]'), null, { timeout: 8000 }).catch(() => null);
        await P.page.waitForTimeout(300);
        rideUp = await FACEOF('[data-ride]');
      }
      rec.ok(`11c. ${label}: Skate stays pressed while riding (${rideDown && rideDown.down}, held ${rideDown && rideDown.held}), up off the board (${rideUp && rideUp.down})`,
        !!rideOn && !!rideDown && rideDown.down === 'visible' && !rideDown.pressed && !!rideOff && !!rideUp && rideUp.down === 'hidden', { skate: !!L2.c.skate, rideOn, rideDown, rideOff, rideUp });

      /* 11d: the left stick pushed to its rim, held, let go */
      const ORANGE = () => P.page.evaluate(() => {
        const z = document.querySelector('.bt-joystick-zone');
        if (!z) return { none: true };
        const zr = z.getBoundingClientRect();
        const warm = (str) => { const out = []; String(str || '').replace(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/g, (m, r, g, b, a) => { if (+r >= 200 && +g >= 100 && +g <= 215 && +b <= 140 && (a == null || +a > 0.15)) out.push(m); return m; }); return out; };
        const hits = [];
        for (const el of [z, ...z.querySelectorAll('*')]) {
          let op = 1, shown = true;
          for (let e = el; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') { shown = false; break; } op *= +c.opacity; }
          if (!shown || op < 0.05) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || r.height < 1 || r.right < zr.left || r.left > zr.right) continue;
          const c = getComputedStyle(el);
          const w = [...warm(c.borderTopColor && parseFloat(c.borderTopWidth) > 0 ? c.borderTopColor : ''), ...warm(c.boxShadow), ...warm(c.backgroundColor), ...warm(c.backgroundImage), ...warm(el.textContent && el.children.length === 0 ? c.textShadow : ''), ...warm(el.textContent && el.children.length === 0 ? c.color : '')];
          if (w.length) hits.push({ el: (el.getAttribute('data-rod') ? 'rod' : '') + (el.getAttribute('data-rimsprint') ? 'rimsprint' : '') + (el.className && el.className.baseVal == null ? String(el.className) : el.tagName), op: Math.round(op * 100) / 100, w: w.slice(0, 2) });
        }
        return { hits };
      });
      const L3 = await LOOK(P);
      let O0 = null, Ohold = null, Oafter = [];
      if (L3.c.stick) {
        const sx = L3.c.stick.box.x, sy = L3.c.stick.box.y, R0 = L3.c.stick.box.w / 2;
        O0 = await ORANGE();
        await touch('touchStart', [{ x: sx, y: sy, id: 30 }]);
        for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: sx + R0 * 1.3 * i / 8, y: sy - 4, id: 30 }]); await P.page.waitForTimeout(40); }
        await P.page.waitForTimeout(1400);
        Ohold = await ORANGE();
        if (shots) await P.page.screenshot({ path: shots + '/padhold-stick-held.png' });
        await touch('touchEnd', []);
        for (const ms of [80, 400, 1500]) {
          await P.page.waitForTimeout(ms === 80 ? 80 : ms - 80);
          Oafter.push(Object.assign({ ms }, await ORANGE()));
          if (shots) await P.page.screenshot({ path: shots + '/padhold-stick-after-' + ms + '.png' });
        }
        /* ...and a TAP on it (a double tap's first: the weapon-swap window) */
        await P.page.waitForTimeout(1200);
        await tap({ x: sx, y: sy }, 31);
        for (const ms of [150, 600]) {
          await P.page.waitForTimeout(ms === 150 ? 150 : 450);
          Oafter.push(Object.assign({ ms: 'tap+' + ms }, await ORANGE()));
          if (shots) await P.page.screenshot({ path: shots + '/padhold-stick-tap-' + ms + '.png' });
        }
      }
      rec.ok(`11d. ${label}: the left stick pushed to its rim and let go leaves nothing orange on it (held: ${Ohold && Ohold.hits ? Ohold.hits.length : '?'}; after: ${Oafter.map((o) => o.hits ? o.hits.length : '?').join(' ')})`,
        !!O0 && Oafter.length === 5 && Oafter.every((o) => o.hits && o.hits.length === 0) && !!Ohold && Ohold.hits && Ohold.hits.length === 0, { O0, Ohold, Oafter });
      await P.ctx.close().catch(() => {});
    }
  } finally {
    for (const stop of keeps) { try { stop(); } catch (e) { /* the page's own end */ } }
    for (const P of players) await P.ctx.close().catch(() => {});
  }
  rec.ok('7. no page errors', errs.length === 0, errs.slice(0, 5));
}
