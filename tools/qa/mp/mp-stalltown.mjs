/* v2.3.7060: THE STALL TOWN, MEASURED ON AN UPRIGHT PHONE (card STL).
 *
 * The owner, about 14:47 UTC 2026-12-02, "Yes" to a preview of a small
 * BroTown of vendor stalls (`?stalltown`, src/game/stallTown.js) "and a
 * phone measurement of all 21 on one screen".  This is that measurement, on
 * the test box (never yet on the owner's phone):
 *
 *   1. the preview opens in BroTown (the world, its short preview Wheel) and
 *      all 21 townsfolk stand at their places (the 20 of WHEEL_TOWNSFOLK and
 *      Mayor Bro), still, 16 drawn with a picture behind him (v2.3.7163: the
 *      five who keep no building stand free, with none; v2.3.7164: four
 *      buildings and two tents at the market's edge, 2c);
 *   2. standing in the middle of the square on an upright iPhone-sized
 *      screen (390 x 844 CSS px): how many of the 21 are WHOLLY on the play
 *      area (figure and name plate, inside the canvas and above the band at
 *      the bottom) -- the owner's number, reported whatever it is, the check
 *      reported, not asked (the layout is
 *      the market's rule's, src/game/stallTown.js);
 *      ...and how many of those nothing of the page covers (the top bar, the
 *      hero's card, the minimap, the controls over the canvas): reported;
 *   3. how many of them have a tap target (BroTown.jsx npcAtCss: 44 CSS px
 *      round a point 26 above his feet) that overlaps another's -- asked 0;
 *   2b. (v2.3.7096, card ART part 11) Blacksmith Bro's own stall, the forge,
 *      160 game px wide, its banner hung and moving in the wind;
 *   4. a real tap on two of them lands on the one tapped: Sterling opens the
 *      Bank's window (his stall is its counter), Ace his coin flip -- each
 *      from in front of his stall: a tap answers from 300 game px
 *      (NPC_TAP_REACH), and from the square's middle that is the Mayor only
 *      (reported, `inReachFromMiddle`, not asked);
 *   5. no page errors.
 * ONE picture for the owner, at deviceScaleFactor 2:
 * tools/qa/mp/out/stalltown-phone.png.  Run after `npm run build`.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const OUT = join(H.REPO, 'tools/qa/mp/out');
const TAP_R = 44, TAP_RISE = 26;   /* BroTown.jsx npcAtCss, CSS px */

export async function run({ browser, wsPort, webPort, rec }) {
  mkdirSync(OUT, { recursive: true });
  const errors = [];
  const P = await H.newPlayer(browser, { name: 'Stallphone', wsPort, webPort, world: 'wheel', query: 'stalltown', viewport: { width: 390, height: 844 }, dpr: 2, touch: true });
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  const stop = H.keepAlive(P);
  try {
    await H.enterWorld(P);
    const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, n: (S.npcs || []).length }),
      (v) => v.zone === 'wheel' && !v.loading && v.n >= 21, { timeout: 150000, label: 'in the stall town, 21 townsfolk' }).catch((e) => ({ err: String(e) }));
    rec.ok('1. the stall town opens in BroTown with 21 townsfolk', !!inW && inW.n >= 21, inW);
    const id = await H.readState(P, (S) => S.myId);
    await H.devOp(wsPort, 'vitals', id, { god: true, godMinutes: 30 });
    await P.page.evaluate(() => { setInterval(() => { const S = window._gameState && window._gameState.current; if (S) S._isDesktop = false; }, 120); });

    /* the square's middle */
    const folk = await H.readState(P, (S) => (S.npcs || []).map((n) => ({ id: n.id, name: n.name, x: n.x, y: n.y, stall: !!n.stall })));
    const stalls = folk.filter((n) => n.stall);
    /* v2.3.7164 (card ART, part 14): from the Mayor, who stands half a row
       north of it (stallTown.js STALL_MAYOR, STALL_ROW 190): the average of
       those with a picture leaned east and south once the buildings and
       tents stood at the market's edge (three east, two west) */
    const mayorAt = folk.find((n) => n.name === 'Mayor Bro');
    const mid = mayorAt ? { x: mayorAt.x, y: mayorAt.y + 95 } : null;
    /* v2.3.7163 (card ART, part 13): fifteen stalls -- the five who keep no
       building stand free in the square (stallTownRows.js STALL_FREE) */
    const FREE = ['Beastmaster Bro', 'Lil Bro', 'Bean', 'Tourist Terry', 'Old Man Reel'];
    /* v2.3.7164 (card ART, part 14): ...and the four buildings and two tents
       at the market's edge, each behind its keeper (the Mayor's Town Hall
       north of the market): sixteen pictures */
    rec.ok(`1. sixteen stand before a picture (ten stalls, four buildings, two tents; the Mayor's the Town Hall), the five who keep no building free in the square (${stalls.length} with one)`,
      stalls.length === 16 && folk.some((n) => n.name === 'Mayor Bro' && n.stall) && FREE.every((w) => folk.some((n) => n.name === w && !n.stall)), folk.map((n) => [n.name, n.stall]));
    if (mid) await H.hopTo(P, mid.x, mid.y, { step: 100, gap: 260, tries: 90 });
    /* the camera settled on him (this box draws a few frames a second) */
    let prevCam = null;
    for (let i = 0; i < 40; i++) {
      const cam = await H.readState(P, (S) => (S.camera ? { x: Math.round(S.camera.x), y: Math.round(S.camera.y) } : null));
      if (cam && prevCam && Math.abs(cam.x - prevCam.x) < 2 && Math.abs(cam.y - prevCam.y) < 2) break;
      prevCam = cam;
      await P.page.waitForTimeout(250);
    }
    await P.page.waitForTimeout(800);
    const top = await P.page.evaluate(() => {
      const hud = document.querySelector('.bt-topbar, [data-topbar]');
      return document.body.innerText.includes('BroTown') || !!hud;
    });
    rec.ok('1. the top bar says BroTown (the world, never the retired map)', top);

    /* still: where they stand two seconds apart */
    const later = await H.readState(P, (S) => (S.npcs || []).map((n) => ({ id: n.id, x: n.x, y: n.y })));
    const moved = later.filter((n) => { const a = folk.find((f) => f.id === n.id); return a && Math.hypot(a.x - n.x, a.y - n.y) > 2; }).map((n) => n.id);
    rec.ok('1. they stand still at their stalls', moved.length === 0, moved);
    const stallDrawn = await P.page.evaluate(() => {
      const S = window._gameState.current; return (S.npcs || []).filter((n) => n.stall).length;
    });

    /* ── 2-3. the measurement ── */
    let m = null;
    for (let i = 0; i < 6 && !(m && m.ok); i++) {
      m = await P.page.evaluate(({ R, RISE }) => {
        const S = window._gameState.current, c = document.querySelector('.brotown-wrap canvas') || document.querySelector('canvas');
        if (!S || !S.camera || !c) return { ok: false };
        const r = c.getBoundingClientRect(), sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
        const band = window.__btOneBand ? window.__btOneBand().band : null;
        const view = { x0: Math.max(0, r.left), y0: Math.max(0, r.top), x1: Math.min(window.innerWidth, r.right),
          y1: Math.min(window.innerHeight, r.bottom, band && band.h > 0 ? band.y : Infinity) };
        const drawn = window.__btNpcSprites ? window.__btNpcSprites() : [];
        const out = (S.npcs || []).map((n) => {
          const d = drawn.find((q) => q.id === n.id) || {};
          const h = d.height || 90, w = d.width || 50, plate = d.plate && isFinite(d.plate.dy) ? d.plate.dy + 14 : 50;
          const fx = r.left + (n.x - S.camera.x) * sx, fy = r.top + (n.y - S.camera.y) * sy;
          const box = { x0: fx - (w / 2) * sx, x1: fx + (w / 2) * sx, y0: fy - h * sy, y1: fy + plate * sy };
          const whole = box.x0 >= view.x0 && box.x1 <= view.x1 && box.y0 >= view.y0 && box.y1 <= view.y1;
          return { name: n.name, fx: Math.round(fx), fy: Math.round(fy), tap: { x: fx, y: fy - RISE }, whole, box };
        });
        const over = out.filter((a) => out.some((b) => b !== a && Math.hypot(a.tap.x - b.tap.x, a.tap.y - b.tap.y) < 2 * R)).map((a) => a.name);
        let nearest = Infinity;
        for (const a of out) for (const b of out) if (a !== b) nearest = Math.min(nearest, Math.hypot(a.tap.x - b.tap.x, a.tap.y - b.tap.y));
        const P0 = S.player, reach = (S.npcs || []).filter((n) => Math.hypot(n.x - P0.x, n.y - P0.y) <= 300).length;   /* BroTown NPC_TAP_REACH */
        return { ok: out.length >= 21, n: out.length, reach, boxes: out.map((o) => ({ name: o.name, whole: o.whole, box: o.box })), whole: out.filter((o) => o.whole).length, notWhole: out.filter((o) => !o.whole).map((o) => o.name),
          over, nearestCss: Math.round(nearest), view, scale: sx, people: out.map((o) => [o.name, o.fx, o.fy]) };
      }, { R: TAP_R, RISE: TAP_RISE });
      if (!(m && m.ok)) await P.page.waitForTimeout(500);
    }
    /* seen: nothing of the page drawn over him (the top bar, the hero's card,
       the minimap, the controls, a coach's note).  The page's own layers
       over the canvas do not all take touches, so no point test finds them:
       the frame is photographed as it is and again with everything but the
       canvas hidden, and a figure box whose pixels differ (more than a
       quarter of them, strongly) is covered */
    if (m && m.boxes) {
      const withPage = await P.page.screenshot();
      await P.page.evaluate(() => { const c = document.querySelector('.brotown-wrap canvas') || document.querySelector('canvas'); c.setAttribute('data-stall-measure', '1'); });
      const st = await P.page.addStyleTag({ content: 'body * { visibility: hidden !important; } [data-stall-measure] { visibility: visible !important; }' });
      await P.page.waitForTimeout(150);
      const bare = await P.page.screenshot();
      await st.evaluate((el) => el.remove()).catch(() => {});
      const seen = await P.page.evaluate(async ({ a, b, boxes }) => {
        const px = async (b64) => {
          const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
          const cv = new OffscreenCanvas(bm.width, bm.height), g = cv.getContext('2d');
          g.drawImage(bm, 0, 0);
          return g.getImageData(0, 0, bm.width, bm.height);
        };
        const A = await px(a), B = await px(b), k = window.devicePixelRatio || 1;
        return boxes.map((o) => {
          const x0 = Math.max(0, Math.floor(o.box.x0 * k)), x1 = Math.min(A.width, Math.ceil(o.box.x1 * k));
          const y0 = Math.max(0, Math.floor(o.box.y0 * k)), y1 = Math.min(A.height, Math.ceil(o.box.y1 * k));
          let n = 0, d = 0;
          for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
            const i = 4 * (y * A.width + x);
            n++;
            if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 90) d++;
          }
          return { name: o.name, clear: o.whole && n > 0 && d / n < 0.25, share: n ? Math.round((100 * d) / n) : 100 };
        });
      }, { a: withPage.toString('base64'), b: bare.toString('base64'), boxes: m.boxes });
      m.clear = seen.filter((q) => q.clear).length;
      m.covered = seen.filter((q) => !q.clear).map((q) => `${q.name} ${q.share}%`);
      delete m.boxes;
    }
    console.log('STALLTOWN MEASURE ' + JSON.stringify({ n: m && m.n, whole: m && m.whole, clear: m && m.clear, covered: m && m.covered, inReachFromMiddle: m && m.reach, notWhole: m && m.notWhole, overlapping: m && m.over && m.over.length, nearestCss: m && m.nearestCss, view: m && m.view, scale: m && m.scale, stallDrawn }));
    rec.ok(`2. THE OWNER'S NUMBER: ${m && m.whole} of ${m && m.n} townsfolk wholly on an upright phone's play area at once (the canvas above the band; a measurement: reported, not asked)`,
      !!m && m.n >= 21 && Number.isFinite(m.whole), m && { notWhole: m.notWhole, view: m.view });
    rec.ok(`2. ...and of those, ${m && m.clear} with nothing of the page over them (the top bar, the hero's card, the minimap, the controls); covered: ${m && m.covered ? m.covered.join(', ') : '?'} (a measurement: reported, not asked)`,
      !!m && Number.isFinite(m.clear), m && m.covered);
    rec.ok(`3. ${m && m.over ? m.over.length : '?'} of them with a tap target overlapping another's (the nearest two tap points ${m && m.nearestCss} CSS px apart; 88 is touching)`,
      !!m && Array.isArray(m.over) && m.over.length === 0, m && m.over);

    await P.page.screenshot({ path: join(OUT, 'stalltown-phone.png') }).catch(() => {});

    /* ── 2b. v2.3.7096 (card ART, part 11): a keeper's own stall -- the forge
       behind Blacksmith Bro (stallTown.js STALL_ART: stand-ins until the
       owner's picture), its banner hung from its beam and moving in the
       gusts (rendering/stallArt.js; v2.3.7147: the materials table's cloth rule, matterTable.js hangSway; `?materials=0` holds it still) ── */
    const forge = async () => P.page.evaluate(() => (window.__btStallArt ? window.__btStallArt() : null));
    const f1 = await forge();
    await P.page.waitForTimeout(1500);
    const f2 = await forge();
    console.log('    the forge stall: ' + JSON.stringify(f1) + ' -> banner ' + JSON.stringify(f2 && f2.own && f2.own.banner));
    const o1 = f1 && f1.own, o2 = f2 && f2.own;
    rec.ok(`2b. Blacksmith Bro's own stall, the forge, ${o1 && o1.w} game px wide, with its banner hung (${o1 && o1.banner && o1.banner.h} game px), moving in the wind`,
      !!o1 && o1.key === 'forge' && o1.w === 87 && o1.h === 143 && !!o1.banner && o1.banner.h >= 38 && o1.banner.h <= 42 && !!o2 && !!o2.banner && o2.banner.rot !== o1.banner.rot, { f1, f2 });

    /* ── 2c. v2.3.7164 (card ART, part 14): the four buildings and two tents,
       today's pictures as stand-ins, loaded behind the loading screen as
       colour numbers (paletteLoad.js `stall=1`) and drawn behind their
       keepers at the market's edge ── */
    const EDGE = ['townhall-1', 'guildhall-1', 'bank-1', 'saloon-1', 'gambling-1', 'hotel-1'];
    const edge = await P.page.evaluate((keys) => {
      const a = window.__btStallArt ? window.__btStallArt('townhall-1') : null;
      const pl = window.__btPaletteLoad ? window.__btPaletteLoad() : null;
      return { loaded: a && a.loaded, drawn: a && a.drawn, hall: a && a.own, pages: pl && pl.pages, asPictures: pl && pl.asPictures,
        missing: keys.filter((k) => !(a && a.loaded.includes(k === 'guildhall-1' || k === 'gambling-1' ? 'booths' : k))) };
    }, EDGE);
    console.log('    the market\'s edge: ' + JSON.stringify(edge));
    rec.ok(`2c. the four buildings and two tents loaded behind the loading screen (${EDGE.length - (edge.missing ? edge.missing.length : EDGE.length)} of 6), the Town Hall drawn ${edge.hall && edge.hall.w} game px wide behind the Mayor`,
      !!edge.missing && edge.missing.length === 0 && !!edge.hall && edge.hall.w === 406, edge);
    /* as colour numbers where the renderer draws pictures so (paletteLoad.js
       `stall=1`; server/test/stall-town.test.mjs §7 holds the road): this
       box's software renderer reads none so, on main too -- reported */
    console.log(`    read as colour numbers here: ${edge.pages} sheet pages (as pictures: ${edge.asPictures})`);
    await P.page.screenshot({ path: join(OUT, 'stalltown-edge.png') }).catch(() => {});

    /* ── 4. two real taps, each from a few steps in front of his stall (a tap
       answers from NPC_TAP_REACH, 300 game px: the square's middle reaches
       the Mayor only) ── */
    const idOf = (name) => P.page.evaluate((who) => { const n = (window._gameState.current.npcs || []).find((q) => q.name === who); return n ? n.id : null; }, name);
    const tapOn = async (name) => {
      const id = await idOf(name);
      const t0 = await P.page.evaluate(() => Date.now());
      if (id) await H.approachNpc(P, id).catch(() => false);
      for (let k = 0; k < 2 && id; k++) {   /* a tap this slow box drew as a hold: once more */
        const got = await P.page.evaluate((t) => { const r = window.__btNpcTap; return !!(r && r.ts >= t - 50); }, t0);
        if (got) break;
        await H.talkToNpc(P, id, { waitMs: 6000 }).catch(() => false);
      }
      await P.page.waitForTimeout(600);
      return P.page.evaluate((t) => { const r = window.__btNpcTap; return r && r.ts >= t - 50 ? { npc: r.npc, result: r.result } : null; }, t0);
    };
    const close = async () => {
      await P.page.evaluate(() => {
        const card = document.querySelector('[data-building-panel]');
        const b = card && card.querySelector('.bt-inspect-close');
        if (b) b.click(); else if (card && card.parentElement) card.parentElement.click();   /* the backdrop closes it (setBuildingPanel(null)) */
        if (window.__btBuildingWindow) window.__btBuildingWindow.open(null);
      });
      await H.waitFor(P, () => !document.querySelector('[data-building-panel]'), (v) => v, { timeout: 4000, label: 'closed' }).catch(() => null);
      await P.page.waitForTimeout(800);
    };
    const ster = await tapOn('Sterling');
    const panel = await H.waitFor(P, () => { const c = document.querySelector('[data-building-panel]'); return c ? c.getAttribute('data-building-panel') : null; },
      (v) => !!v, { timeout: 4000, label: 'the bank' }).catch(() => null);
    rec.ok(`4. a tap on Sterling lands on him and opens his window (${panel})`, !!ster && ster.npc === 'Sterling' && ster.result === 'opens' && !!panel, { ster, panel });
    await close();
    /* v2.3.7063 (card STL): Ace from BESIDE his stall.  In ?stalltown his feet
       are his Gambling Den's door, and H.approachNpc stands the bro 34 game px
       in front of him, inside the door's reach: the "Enter GAMBLING DEN"
       prompt (doorPrompt.js placeOverHead, over the bro's head) then sat over
       Ace's torso at the phone's scale, and the tap opened the Den's window
       instead -- the check passed only when the tap beat the prompt's first
       frame.  The screen is right (the door's Enter and a tap on the keeper
       open the same window); the TEST stands aside: the first spot, within
       the 90 px that makes him the one you stand with (BroTown S._nearNpc),
       where the door's prompt is not over the point the finger lands on. */
    const besideAce = async () => {
      const id = await idOf('Ace');
      if (!id) return null;
      await H.leaveNpc(P, id).catch(() => false);
      for (const [dx, dy] of [[-70, 0], [70, 0], [-60, -40], [60, -40], [-80, 30], [80, 30]]) {
        await P.page.evaluate(({ who, ox, oy }) => {
          const S = window._gameState.current, n = (S.npcs || []).find((q) => q.id === who);
          if (n && S.player) { S.player.x = n.x + ox; S.player.y = n.y + oy; }
        }, { who: id, ox: dx, oy: dy });
        await P.page.waitForTimeout(1200);   /* the camera's slide and the prompt's placing (a frame later) */
        const clear = await P.page.evaluate((who) => {
          const S = window._gameState.current, n = (S.npcs || []).find((q) => q.id === who);
          const cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('canvas');
          if (!n || !cv || !S.camera) return { no: 'npc' };
          if (!S._nearNpc || S._nearNpc.id !== who) return { near: S._nearNpc ? S._nearNpc.name : null };
          const r = cv.getBoundingClientRect();
          const x = Math.round(r.left + (n.x - S.camera.x) * (S._worldScaleX || 1));
          const y = Math.round(r.top + (n.y - 30 - S.camera.y) * (S._worldScaleY || 1));   /* harness _npcOnPage's point */
          const pr = document.querySelector('button.bt-interact-prompt');   /* the door's prompt (doorPrompt.js) */
          const b = pr && pr.style.visibility !== 'hidden' ? pr.getBoundingClientRect() : null;
          const over = !!b && b.width > 0 && x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 4 && y <= b.bottom + 4;
          return over ? { x, y, prompt: [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)] } : true;
        }, id);
        console.log('   [besideAce] ' + JSON.stringify({ dx, dy, clear }));
        if (clear === true) return { dx, dy };
      }
      return null;
    };
    const aceSpot = await besideAce();
    const ace = aceSpot ? await (async () => {
      const id = await idOf('Ace');
      const t0 = await P.page.evaluate(() => Date.now());
      await H.talkToNpc(P, id, { waitMs: 6000 }).catch(() => false);
      await P.page.waitForTimeout(600);
      return P.page.evaluate((t) => { const r = window.__btNpcTap; return r && r.ts >= t - 50 ? { npc: r.npc, result: r.result } : null; }, t0);
    })() : null;
    const why = ace && ace.npc === 'Ace' ? null : await P.page.evaluate(() => {
      const S = window._gameState.current, a = (S.npcs || []).find((q) => q.name === 'Ace');
      const pc = document.querySelector('[data-building-panel]');
      return { near: S._nearNpc ? S._nearNpc.name : null, busy: !!S._uiBusy, panel: pc ? pc.getAttribute('data-building-panel') || true : false, ui: S._uiBusy || null,
        dist: a ? Math.round(Math.hypot(a.x - S.player.x, a.y - S.player.y)) : null, last: window.__btNpcTap || null };
    }).then((w) => ({ ...w, spot: aceSpot }));
    if (why) await P.page.screenshot({ path: join(OUT, 'stalltown-ace.png') }).catch(() => {});
    rec.ok('4. a tap on Ace lands on him: his coin flip', !!ace && ace.npc === 'Ace' && ace.result === 'flip', { ace, why });
    await close();
  } finally {
    stop();
    await P.ctx.close().catch(() => {});
  }
  rec.ok('5. no page errors', errors.length === 0, errors.slice(0, 5));
}
