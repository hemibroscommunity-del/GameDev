/* ═══ THE ATTACK BUTTON AT A TREE, A STAFF IN HAND (v2.3.6952, card OG part 32) ═══
 *
 * The owner, 2026-12-02 (an iPhone): "Fix attack button's contextual resource
 * gathering icon and button depression depending on status of harvested
 * resource. Tree cutting showed depressed button without pushing it yet and
 * switched to sword icon though I was wielding staff".
 *
 * On an upright phone (390 x 844, 3x) in the world, a staff in hand and an axe
 * in the bag, at a tier-1 tree on the commons, five moments, each read off the
 * button itself (the face picture the page SHOWS, the pressed twin, the tool's
 * picture) and the rule's probe (window.__btGatherFace):
 *   1. walking up, out of reach: the staff's face, raised;
 *   2. at the tree, no thumb on it: the axe's picture on a RAISED face (not the
 *      empty well, which reads as pressed in), never the sword;
 *   3. the first press: pressed (the thumb is down);
 *   4. cutting (the thumb up, the hits landing, then the gesture): never the
 *      sword, not pressed while no thumb is on it;
 *   5. the tree down (waiting to come back), and walking away: the staff's
 *      face again, raised.
 * The picture: tools/qa/mp/out/gatherbtn-<moment>.png (the button's corner).
 * `?toolface=0` is the old look (the empty well, the sword while cutting).
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };

/* mp-harvestbar's walk: H.hopTo's 100 px a hop, checked against the worker */
async function travel(P, wsPort, myId, tx, ty) {
  const worker = async () => {
    const a = await H.adminPlayer(wsPort, myId).catch(() => null);
    return (a && a.live) || {};
  };
  const here = () => H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
  const apart = (L, c) => typeof L.x === 'number' && Math.hypot(L.x - c.x, L.y - c.y) > 60;
  for (let leg = 0; leg < 300; leg++) {
    const L = await worker();
    const c = await here();
    if (apart(L, c)) {
      await P.page.waitForTimeout(900);
      const L2 = await worker();
      const c2 = await here();
      if (apart(L2, c2) && Math.hypot(L2.x - L.x, L2.y - L.y) < 2) {
        await P.page.evaluate(({ x, y }) => { const S = window._gameState.current; S.player.x = x; S.player.y = y; S.player.vx = 0; S.player.vy = 0; }, { x: L2.x, y: L2.y });
        await P.page.waitForTimeout(500);
      }
      continue;
    }
    if (Math.hypot(tx - c.x, ty - c.y) < 6) return true;
    await H.hopTo(P, tx, ty, { tries: 4 });
  }
  return false;
}

/* a townsperson's window, if one opened on the way: its scrim (a class, never a label) */
async function closeTalk(P) {
  for (let i = 0; i < 6; i++) {
    await P.page.waitForTimeout(300);
    const scrim = P.page.locator('.bt-npcdlg-scrim').first();
    if (!(await scrim.isVisible().catch(() => false))) return;
    await scrim.click({ position: { x: 20, y: 300 } }).catch(() => {});
  }
}

/* What the button shows, read off the page: its attributes, every face picture
   drawn (display and visibility both), the pressed twins among them, the cap
   over the weapon's glyph, and the tool's picture.  Two frames first, so the
   resolver has stamped this moment. */
const LOOK = (P) => P.page.evaluate(async () => {
  for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
  const el = document.querySelector('.bt-rjoy-base');
  if (!el) return { err: 'no disc' };
  const shown = (n) => { const cs = getComputedStyle(n); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.01; };
  const faces = [...el.querySelectorAll('.bt-pad-face>img')].filter(shown)
    .map((i) => i.getAttribute('data-pic') + (i.hasAttribute('data-down') ? '-down' : ''));
  const icons = [...el.querySelectorAll('.bt-rjoy-icon')].filter(shown)
    .map((i) => i.getAttribute('data-ricon-img') || (i.classList.contains('bt-rjoy-strike') ? 'strike' : i.classList.contains('bt-rjoy-aim') ? 'aim' : '?'));
  const cap = el.querySelector('.bt-pad-cap');
  const S = window._gameState.current;
  return {
    pad: el.hasAttribute('data-pad'), art: (el.querySelector('.bt-pad') || { getAttribute: () => null }).getAttribute('data-art'),
    ricon: el.getAttribute('data-ricon'), pressed: el.getAttribute('data-pressed'), latch: el.getAttribute('data-latch'),
    rstate: el.getAttribute('data-rstate'), held: (el.querySelector('.bt-pad') || { getAttribute: () => null }).getAttribute('data-held'),
    weapon: el.getAttribute('data-rweapon'), tool: el.getAttribute('data-rtool'),
    faces, icons, cap: !!cap && shown(cap),
    slot: S.rpg && S.rpg.activeSlot, ex: S._extraction ? S._extraction.status : null,
    rule: window.__btGatherFace ? window.__btGatherFace() : null,
  };
});

/* a touch on the disc itself (bS / bE are its listeners) */
const DISC = (P, kind) => P.page.evaluate((k) => {
  const el = document.querySelector('.bt-rjoy-base');
  const b = el.getBoundingClientRect();
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const t = new Touch({ identifier: 41, target: el, clientX: x, clientY: y });
  el.dispatchEvent(new TouchEvent(k, { bubbles: true, cancelable: true, touches: k === 'touchend' ? [] : [t], changedTouches: [t] }));
  return { x, y };
}, kind);

/* the button's corner, for the eye */
async function shot(P, OUT, name) {
  const box = await P.page.evaluate(() => {
    const b = document.querySelector('.bt-rjoy-base').getBoundingClientRect();
    return { x: b.left, y: b.top, w: b.width, h: b.height };
  });
  const pad = 30;
  const x = Math.max(0, Math.round(box.x - pad)), y = Math.max(0, Math.round(box.y - pad));
  await P.page.screenshot({ path: join(OUT, `gatherbtn-${name}.png`),
    clip: { x, y, width: Math.min(PHONE.width - x, Math.round(box.w + pad * 2)), height: Math.min(PHONE.height - y, Math.round(box.h + pad * 2)) } }).catch(() => {});
}

const noSword = (L) => !!L && L.faces.indexOf('on') < 0 && L.faces.indexOf('on-down') < 0 && L.icons.indexOf('strike') < 0;
const staffUp = (L) => !!L && L.faces.indexOf('staff') >= 0 && L.faces.every((f) => !/-down$/.test(f)) && !L.pressed && noSword(L);

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const P = await H.newPlayer(browser, { name: 'Staffbro', wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel' });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  let stopAlive = false;
  (async () => {
    while (!stopAlive) {
      await P.page.keyboard.press('Control').catch(() => {});
      for (let i = 0; i < 40 && !stopAlive; i++) await P.page.waitForTimeout(500).catch(() => {});
    }
  })();
  try {
    await H.enterWorld(P);
    const myId = await H.readState(P, (S) => S.myId);
    const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, n: (S.gatherNodes || []).length }),
      (v) => v.zone === 'wheel' && !v.loading && v.n > 0, { timeout: 120000, label: 'into the world, its trees in' }).catch(() => null);
    rec.ok('in the world, with its trees (guard)', !!inW, inW);
    if (!inW) return;
    await P.page.addStyleTag({ content:
      '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});
    await H.grant(wsPort, myId, 'item', { invKey: 'woodcutting_axe', count: 1 }).catch(() => {});
    await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 30 });
    const armed = await H.armWorker(P, wsPort, myId, ['staff']);
    await H.waitFor(P, (S) => (((S.rpg || {}).inventory || {}).woodcutting_axe || 0), (n) => n > 0, { timeout: 20000, label: 'the axe' }).catch(() => 0);
    await closeTalk(P);
    const held = await H.readState(P, (S) => ({ slot: S.rpg.activeSlot, staff: !!(S.rpg.staffWeapon && S.rpg.staffWeapon.type === 'staff') }));
    rec.ok('a staff in hand and an axe in the bag (guard)', armed.indexOf('staff') >= 0 && held.slot === 'staff' && held.staff, { armed, held });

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
    rec.ok('a tier-1 tree on the commons (guard)', !!tree, tree);
    if (!tree) return;
    const quiet = () => P.page.evaluate(() => { const S = window._gameState.current; S._monstersStash = S._monstersStash || S.monsters; S.monsters = []; S.lockedTarget = null; });

    /* 1. walking up: out of reach, then in reach with no thumb */
    await travel(P, wsPort, myId, tree.x, tree.y - 330);
    await closeTalk(P); await quiet();
    const far = await LOOK(P);
    rec.ok(`1 walking up, out of reach: the staff's face, raised (faces ${far.faces}, ricon ${far.ricon})`, staffUp(far), far);
    await travel(P, wsPort, myId, tree.x, tree.y - 130);
    await closeTalk(P); await quiet();
    const near = await H.waitFor(P, (S) => !!S._nearNode && S._nearNode.nodeType === 'tree', (v) => v, { timeout: 8000, label: 'the tree in reach' }).catch(() => false);
    const at = await LOOK(P);
    await shot(P, OUT, '2-at-tree');
    rec.ok(`2 at the tree, no thumb: the axe's picture (ricon ${at.ricon}, tool ${at.icons})`, !!near && at.ricon === 'woodcutting' && at.icons.indexOf('woodcutting') >= 0, at);
    rec.ok(`2b ...on a RAISED face, never the empty well nor a pressed twin (faces ${at.faces})`,
      !at.pressed && at.faces.indexOf('socket') < 0 && at.faces.every((f) => !/-down$/.test(f)) && at.latch !== 'auto' && at.held !== '1', at);
    rec.ok('2c ...never the sword with a staff in hand: the staff\'s face under its cap', noSword(at) && at.faces.indexOf('staff') >= 0 && at.cap === true, at);

    /* 3. the first press */
    await DISC(P, 'touchstart');
    const down = await LOOK(P);
    await shot(P, OUT, '3-pressed');
    rec.ok(`3 the first press: pressed (data-pressed ${down.pressed}, faces ${down.faces})`, down.pressed === '1' && down.faces.some((f) => /-down$/.test(f)) && noSword(down), down);
    await P.page.waitForTimeout(200);
    await DISC(P, 'touchend');
    const started = await H.waitFor(P, (S) => (S._extraction ? S._extraction.skill : null), (v) => v === 'woodcutting', { timeout: 8000, label: 'the chop starts' }).catch(() => null);
    rec.ok('3b the press starts the chop (guard)', started === 'woodcutting', { started });
    if (started !== 'woodcutting') return;

    /* 4. cutting, the thumb up: the hits land */
    await P.page.waitForTimeout(600);
    const cut = await LOOK(P);
    await shot(P, OUT, '4-cutting');
    rec.ok(`4 cutting, the thumb up: never the sword (faces ${cut.faces}, icons ${cut.icons})`, noSword(cut) && cut.faces.indexOf('staff') >= 0, cut);
    rec.ok('4b ...and not pressed with no thumb on it', !cut.pressed && cut.faces.every((f) => !/-down$/.test(f)), cut);
    const opened = await H.waitFor(P, (S) => (S._extraction ? S._extraction.status : null), (v) => v === 'ready', { timeout: 70000, label: 'the window opens' }).catch(() => null);
    const ready = await LOOK(P);
    rec.ok(`4c the gesture's window open: still never the sword (faces ${ready.faces})`, opened === 'ready' && noSword(ready), ready);
    /* the chop's gesture (mp-harvestbar's), sampling the face mid-stroke */
    const cue = await P.page.evaluate(() => (window.__btHarvest ? window.__btHarvest().cue : null));
    const g = await P.page.evaluate(async ([cx, cy]) => {
      const S = window._gameState.current;
      const el = document.querySelector('.bt-rjoy-base');
      const ev = (t, x, y) => window.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: x, clientY: y, pointerType: 'touch', bubbles: true, cancelable: true, isPrimary: true }));
      ev('pointerdown', cx, cy);
      const t0 = performance.now();
      let step = 0, next = t0, mid = null;
      while (performance.now() - t0 < 12000) {
        while (performance.now() < next) { /* the phone's 16 ms */ }
        next += 16;
        const k = step % 12, v = k < 6 ? -26 + 52 * k / 6 : 26 - 52 * (k - 6) / 6;
        ev('pointermove', cx + v, cy + Math.sin(step) * 3);
        step++;
        if (step === 8) {
          await new Promise((r) => requestAnimationFrame(r));
          const shown = (n) => { const cs = getComputedStyle(n); return cs.display !== 'none' && cs.visibility !== 'hidden'; };
          mid = [...el.querySelectorAll('.bt-pad-face>img')].filter(shown).map((i) => i.getAttribute('data-pic') + (i.hasAttribute('data-down') ? '-down' : ''));
        }
        const ex = S._extraction;
        if (!ex || ex.status !== 'ready' || (ex.progress || 0) >= 1) break;
      }
      ev('pointerup', cx, cy);
      return { mid, ms: Math.round(performance.now() - t0) };
    }, [cue ? cue.x : 200, cue ? cue.y : 700]);
    rec.ok(`4d mid-stroke: never the sword (faces ${g.mid})`, Array.isArray(g.mid) && g.mid.indexOf('on') < 0 && g.mid.indexOf('on-down') < 0, g);

    /* 5. the tree down, waiting to come back; then walking away */
    await P.page.evaluate((id) => { window._gameState.current.__gbTree = id; }, tree.id);
    const fell = await H.waitFor(P, (S) => {
      const n = (S.gatherNodes || []).find((x) => x.id === S.__gbTree);
      return { gone: !S._extraction, alive: n ? !!n.alive : null, respawn: n ? !!(n.respawnAt && n.respawnAt > Date.now()) : null };
    }, (v) => v.gone, { timeout: 15000, label: 'the chop ends' }).catch(() => null);
    const treeNow = await H.readState(P, (S) => { const n = (S.gatherNodes || []).find((x) => x.id === S.__gbTree); return n ? { alive: !!n.alive, respawnAt: n.respawnAt || 0, now: Date.now() } : null; });
    await P.page.waitForTimeout(400);
    const after = await LOOK(P);
    await shot(P, OUT, '5-tree-down');
    rec.ok(`5 the chop over (tree alive ${treeNow && treeNow.alive}): the staff's face, raised (faces ${after.faces}, ricon ${after.ricon})`,
      !!fell && (after.ricon === 'woodcutting'
        ? after.faces.indexOf('socket') < 0 && !after.pressed && after.faces.every((f) => !/-down$/.test(f)) && noSword(after) : staffUp(after)), { fell, treeNow, after });
    await travel(P, wsPort, myId, tree.x, tree.y - 360);
    await quiet();
    const away = await LOOK(P);
    rec.ok(`5b walking away: the staff's face, raised (faces ${away.faces}, ricon ${away.ricon})`, staffUp(away), away);
    rec.ok('no page errors', errors.length === 0, errors.slice(0, 5));
  } finally {
    stopAlive = true;
    await P.ctx.close().catch(() => {});
  }
}
