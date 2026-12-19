/* ═══ v2.3.7021: SETTINGS' SPRINT -- THREE WAYS TO ASK (card SPR part 2) ═══
 *
 * The owner, 2026-12-02: "I don't like the automatic sprint but I also don't
 * love a sprint button ... I'd like other convenient options too"; offered a
 * Sprint choice in Settings (Full push, Tap then push, Button): "Go on both".
 * Played with touches on the stick's own zone (in the page, on its clock: this
 * box handles a CDP touch a frame or more late, TRAPS 200) in the Wheel's
 * BroTown on a phone, upright 390 x 844 (and sideways 844 x 390 for the new
 * gesture), a bow in the second slot so two taps have somewhere to swap:
 *
 *   p. FULL PUSH (explicit choice): two quick taps on the stick swap the
 *      weapon and start no sprint; a tap then a short push walks and sprints
 *      nothing; a full push sprints (how 'rim');
 *   s. SETTINGS: the Sprint row on a touch screen, three chips, Full push
 *      chosen; a tap on "Tap, then push" picks it, its one line of help under
 *      it, kept on the phone; after a RELOAD the row still says it;
 *   t. TAP, THEN PUSH: a full push walks and sprints nothing; a tap, then a
 *      push held: a sprint (the rim's request), eased back to the centre it
 *      ends; two quick taps swap the weapon and sprint nothing, and the first
 *      tap's weapon preview is not drawn; near the screen's south-west
 *      corner (20 px in from the zone's left and the band's top) a tap then a
 *      14 px push south-west sprints; sideways the same gesture sprints;
 *   b. BUTTON: the Sprint button is drawn; a full push and a tap then push
 *      sprint nothing; two quick taps still swap; a tap on the button
 *      sprints (how 'tap');
 *   e. no page errors.
 * The choice's rule and its address are server/test/stick-zones.test.mjs 13.
 */
import * as H from './harness.mjs';
import { TAP_PUSH } from '../../../src/game/stickZones.js';

export const lane = 'full';

const DISC = (P) => P.page.evaluate(() => {
  const el = document.querySelector('.bt-joystick-base');
  const z = document.querySelector('[data-joyzone="L"]');
  if (!el || !z) return null;
  const b = el.getBoundingClientRect(), zb = z.getBoundingClientRect();
  return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2), w: b.width, bandTop: zb.bottom, zoneLeft: zb.left };
});
const SPR = (P) => H.readState(P, (S) => {
  const sp = S._sprint || {};
  const b = window.__btSprintBtn ? window.__btSprintBtn() : null;
  return { on: !!sp.on, how: sp.how || null, why: sp.why || null, slot: (S.rpg && S.rpg.activeSlot) || 'melee', preview: S._lJoyPreviewUntil || 0,
    sx: S.stickX || 0, st: S.rpg ? S.rpg.stamina : null, btn: b && { shown: b.shown, rim: b.rim, supported: b.supported }, stored: localStorage.getItem('bt_sprint') };
});

export async function run({ browser, wsPort, webPort, rec }) {
  const errs = [];
  const P = await H.newPlayer(browser, { name: 'SprChoice', wsPort, webPort, viewport: { width: 390, height: 844 }, touch: true, dpr: 2, world: 'wheel',
    // Playwright runs the init script again on reload. Keep the player's new choice.
    init: () => {
      if (!sessionStorage.getItem('sprintChoiceSeeded')) {
        localStorage.setItem('bt_sprint', 'push');
        sessionStorage.setItem('sprintChoiceSeeded', '1');
      }
    } });
  P.page.on('pageerror', (e) => errs.push(String((e && e.message) || e).slice(0, 200)));
  /* a gesture played IN the page, its gaps on the page's own clock: this box handles a CDP touch
     a frame or more late (TRAPS 200), and the swap's 220 ms and the push's 250 ms are a person's
     timings.  Each step a touch on the stick's zone, or { spin: ms } */
  const G = (seq) => P.page.evaluate((seq) => {
    const z = document.querySelector('[data-joyzone="L"]');
    if (!z) return false;
    let last = null;
    for (const s of seq) {
      if (s.spin) { const u = Date.now() + s.spin; while (Date.now() < u) { /* the clock, not a timer */ } continue; }
      const p = s.type === 'touchend' && last ? last : s;
      const t = new Touch({ identifier: 7, target: z, clientX: p.x, clientY: p.y });
      const end = s.type === 'touchend';
      z.dispatchEvent(new TouchEvent(s.type, { bubbles: true, cancelable: true, touches: end ? [] : [t], targetTouches: end ? [] : [t], changedTouches: [t] }));
      last = p;
    }
    return true;
  }, seq);
  const T = (type, x, y) => ({ type, x, y });
  const tapSeq = (x, y) => [T('touchstart', x, y), { spin: 40 }, T('touchend', x, y)];
  const pushSeq = (x, y, d, a) => {
    const out = [T('touchstart', x, y)];
    for (let k = 3; k <= d; k += 3) out.push({ spin: 8 }, T('touchmove', x + Math.cos(a) * k, y + Math.sin(a) * k));
    out.push(T('touchmove', x + Math.cos(a) * d, y + Math.sin(a) * d));
    return out;
  };
  const inWheel = async () => {
    const v = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
      { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
    await P.page.waitForTimeout(1500);
    await P.page.waitForFunction(() => !!window.__btSprintBtn, null, { timeout: 20000 }).catch(() => null);
    return v;
  };
  const me = async () => H.readState(P, (S) => S.myId);
  const heal = async () => { await H.devOp(wsPort, 'vitals', await me(), { heal: true }).catch(() => null); await P.page.waitForTimeout(300); };
  /* two quick taps (90 ms apart, the swap's 220 ms window); a push from (x, y) to `d` px along `a`,
     3 px a step (never a swipe), held; a tap then that push (`gap` ms after the tap lifts); a lift */
  const twoTaps = (x, y) => G([...tapSeq(x, y), { spin: 90 }, ...tapSeq(x, y)]);
  const push = (x, y, d, a) => G(pushSeq(x, y, d, a));
  const tapPush = (x, y, d, a, gap) => G([...tapSeq(x, y), { spin: gap == null ? 90 : gap }, ...pushSeq(x, y, d, a)]);
  const lift = async () => { await G([{ type: 'touchend' }]); await P.page.waitForTimeout(250); };
  /* the sprint ended and the stick at rest between gestures, and a pause past the swap's window */
  const settle = async () => {
    await P.page.waitForTimeout(700);
  };
  const W = Math.PI, SW = (3 * Math.PI) / 4;
  try {
    await H.enterWorld(P);
    const in0 = await inWheel();
    rec.ok('in the Wheel (guard)', !!in0, in0);
    if (!in0) return;
    await heal();
    const armed = await H.armWorker(P, wsPort, await me(), ['bow']).catch(() => []);
    await H.readState(P, (S) => { if (S.rpg) S.rpg.activeSlot = 'melee'; return true; });
    rec.ok('a bow in the second slot, the sword in hand (guard: two taps have somewhere to swap)', armed.indexOf('bow') >= 0, armed);
    let D = await DISC(P);
    rec.ok('the left disc and its zone are drawn (guard)', !!D && D.w > 40, D);
    if (!D) return;

    /* ── p. Full push, saved explicitly ── */
    let v0 = await SPR(P);
    await twoTaps(D.x, D.y);
    await P.page.waitForTimeout(400);
    let v = await SPR(P);
    rec.ok(`p1. Full push (saved choice: ${v0.stored}): two quick taps swap the weapon (${v0.slot} -> ${v.slot}) and start no sprint`, v0.stored === 'push' && v.slot !== v0.slot && !v.on, { v0, v });
    await settle();
    await tapPush(D.x, D.y, 20, W);
    v = await SPR(P);
    rec.ok('p2. ...a tap, then a 20 px push: walks, sprints nothing', !v.on && v.sx < 0, v);
    await lift(); await settle();
    await push(D.x, D.y, 60, -Math.PI / 4);
    v = await SPR(P);
    rec.ok('p3. ...a full push: sprints (the rim\'s request)', v.on && v.how === 'rim', v);
    await lift(); await settle();

    /* ── s. the Settings row ── */
    await H.unfoldBand(P).catch(() => {});
    await H.dashOpen(P, 'settings');
    await P.page.waitForSelector('[data-sprintway="tap"]', { timeout: 10000 }).catch(() => null);
    const row = () => P.page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('[data-sprintway]'));
      const sel = b.find((x) => x.getAttribute('aria-pressed') === 'true');
      const box = b[0] && b[0].closest('div') && b[0].closest('div').parentElement;
      return { ids: b.map((x) => x.getAttribute('data-sprintway')), words: b.map((x) => x.textContent), sel: sel && sel.getAttribute('data-sprintway'),
        text: box ? box.textContent : '', touch: b.map((x) => getComputedStyle(x).touchAction) };
    });
    let r = await row();
    rec.ok(`s1. Settings has the Sprint row: ${r.words.join(' | ')}, Full push chosen, each chip touch-action manipulation`,
      r.ids.join() === 'push,tap,button' && r.sel === 'push' && /Push the stick all the way out/.test(r.text) && r.touch.every((t) => t === 'manipulation'), r);
    await P.page.tap('[data-sprintway="tap"]');
    await P.page.waitForTimeout(400);
    r = await row();
    v = await SPR(P);
    rec.ok('s2. a tap on "Tap, then push" picks it, its line of help under it, kept on the phone', r.sel === 'tap' && /Tap the stick, then push at once/.test(r.text) && v.stored == null, { r, stored: v.stored });
    // Hold the breathing Continue button still while Playwright re-enters the game.
    await P.page.emulateMedia({ reducedMotion: 'reduce' });
    await P.page.reload();
    await H.enterWorld(P);
    await P.page.emulateMedia({ reducedMotion: 'no-preference' });
    const in1 = await inWheel();
    rec.ok('in the Wheel again after a reload (guard)', !!in1, in1);
    if (!in1) return;
    await H.unfoldBand(P).catch(() => {});
    await H.dashOpen(P, 'settings');
    await P.page.waitForSelector('[data-sprintway="tap"]', { timeout: 10000 }).catch(() => null);
    r = await row();
    rec.ok('s3. after a reload the row still says "Tap, then push"', r.sel === 'tap', r);
    await H.closeDest(P).catch(() => {});
    await H.foldBand(P).catch(() => {});
    await P.page.waitForTimeout(600);
    await heal();
    D = await DISC(P);

    /* ── t. Tap, then push ── */
    await push(D.x, D.y, 60, -Math.PI / 4);
    v = await SPR(P);
    rec.ok('t1. Tap, then push: a full push walks and sprints nothing', !v.on && Math.abs(v.sx) > 0.5, v);
    await lift(); await settle();
    await tapPush(D.x, D.y, 24, -Math.PI / 4);
    v = await SPR(P);
    rec.ok('t2. ...a tap, then a push held: a sprint (the rim\'s request, the worker bills it)', v.on && v.how === 'rim', v);
    { const back = []; for (let k = 21; k >= 3; k -= 3) back.push({ spin: 8 }, T('touchmove', D.x + Math.cos(-Math.PI / 4) * k, D.y + Math.sin(-Math.PI / 4) * k)); await G(back); }
    v = await SPR(P);
    rec.ok('t3. ...eased back to the centre: it ends', !v.on, v);
    await lift(); await settle();
    v0 = await SPR(P);
    await G(tapSeq(D.x, D.y));
    const pv = await SPR(P);   /* read between the taps: the CDP round trip may outlast the swap's window, so the swap is the next check's two taps */
    await P.page.waitForTimeout(400);
    v0 = await SPR(P);
    await twoTaps(D.x, D.y);
    await P.page.waitForTimeout(400);
    v = await SPR(P);
    rec.ok(`t4. ...two quick taps swap the weapon (${v0.slot} -> ${v.slot}), sprint nothing, and the first tap draws no weapon preview`,
      v.slot !== v0.slot && !v.on && !(pv.preview > Date.now()) && pv.preview === 0, { v0, pv, v });
    await settle();
    const cx = Math.round((D.zoneLeft || 0) + 20), cy = Math.round(D.bandTop - 20);
    await tapPush(cx, cy, 14, SW);
    v = await SPR(P);
    rec.ok(`t5. ...in the south-west corner (${cx}, ${cy}): a tap, then a 14 px push south-west sprints`, v.on && v.how === 'rim', { v, cx, cy });
    await lift(); await settle();
    /* a tap, then a touch landing too late: a plain push */
    await tapPush(D.x, D.y, 30, -Math.PI / 4, TAP_PUSH.LAND_MS + 250);
    v = await SPR(P);
    rec.ok(`t6. ...a touch landing ${TAP_PUSH.LAND_MS + 250} ms after the tap: a plain push, no sprint`, !v.on, v);
    await lift(); await settle();
    /* sideways */
    await P.page.setViewportSize({ width: 844, height: 390 });
    await P.page.waitForTimeout(2500);
    const Ds = await DISC(P);
    if (Ds) {
      await tapPush(Ds.x, Ds.y, 24, -Math.PI / 4);
      v = await SPR(P);
      rec.ok('t7. sideways (844 x 390): a tap, then a push held sprints', v.on && v.how === 'rim', { v, Ds });
      await lift(); await settle();
    } else rec.ok('t7. sideways: the disc is drawn (guard)', false, Ds);
    await P.page.setViewportSize({ width: 390, height: 844 });
    await P.page.waitForTimeout(2000);

    /* ── b. Button ── */
    await H.unfoldBand(P).catch(() => {});
    await H.dashOpen(P, 'settings');
    await P.page.waitForSelector('[data-sprintway="button"]', { timeout: 10000 }).catch(() => null);
    await P.page.tap('[data-sprintway="button"]');
    await P.page.waitForTimeout(400);
    r = await row();
    await H.closeDest(P).catch(() => {});
    await H.foldBand(P).catch(() => {});
    await P.page.waitForTimeout(1200);
    await heal();
    D = await DISC(P);
    v = await SPR(P);
    rec.ok('b1. Button chosen: the Sprint button is drawn (the stick sprints nothing)', r.sel === 'button' && v.stored === 'button' && !!v.btn && v.btn.shown === true && v.btn.rim === false, { r: r.sel, v });
    await push(D.x, D.y, 60, -Math.PI / 4);
    v = await SPR(P);
    rec.ok('b2. ...a full push walks and sprints nothing', !v.on && Math.abs(v.sx) > 0.5, v);
    await lift(); await settle();
    await tapPush(D.x, D.y, 24, -Math.PI / 4);
    v = await SPR(P);
    rec.ok('b3. ...a tap, then a push sprints nothing', !v.on, v);
    await lift(); await settle();
    v0 = await SPR(P);
    await twoTaps(D.x, D.y);
    await P.page.waitForTimeout(400);
    v = await SPR(P);
    rec.ok(`b4. ...two quick taps still swap the weapon (${v0.slot} -> ${v.slot})`, v.slot !== v0.slot && !v.on, { v0, v });
    await settle();
    const bb = await P.page.evaluate(() => { const el = document.querySelector('[data-sprint-state]'); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
    /* the button's own tap (down and up inside its 600 ms, in the page: a CDP touch can outlast it here) */
    if (bb) await P.page.evaluate(({ x, y }) => {
      const el = document.querySelector('[data-sprint-state]');
      const t = new Touch({ identifier: 9, target: el, clientX: x, clientY: y });
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] }));
      el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t] }));
    }, bb);
    await P.page.waitForTimeout(300);
    v = await SPR(P);
    rec.ok('b5. ...a tap on the Sprint button sprints (how \'tap\')', !!bb && v.on && v.how === 'tap', { bb, v });
    await settle();
    /* the phone back to the game's default for whoever plays next on this box */
    await P.page.evaluate(() => { try { localStorage.removeItem('bt_sprint'); } catch (e) { /* none */ } });

    rec.ok('e. no page errors', errs.length === 0, errs.slice(0, 5));
  } finally {
    await P.ctx.close().catch(() => {});
  }
}
