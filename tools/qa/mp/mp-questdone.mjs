/* ═══ A QUEST'S TASKS DONE: THE CARD THAT STAYS AND THE QUESTS BUTTON'S FLASH (v2.3.6953, card OG part 33) ═══
 *
 * The owner, 2026-12-02: "quest completion messages appear briefly on the
 * screen then disappear and it's not effective ... longer pop up message
 * maybe even include npc thumbnail icon in pop up) and flash the quests
 * button."  Plays it on an iPhone in the world's BroTown (the rules:
 * src/game/questDone.js, server/test/quest-done.test.mjs):
 *   1. upright (390 x 844): Mayor Bro's "Into the Blue" taken, its four
 *      slime remains granted: the card comes up with "Quest Complete", the
 *      quest's name and "Return to Mayor Bro" beside his face, the face
 *      already loaded (the loading screen's copy); the Quests button wears
 *      the flash and its ring is animating;
 *   2. it is still up 6 s on, and gone by 10 s: the flash off, the Quests
 *      button's dot as before;
 *   3. sideways (844 x 390): the Blacksmith's quest
 *      ready brings the card with HIS face, and the Quests button flashes
 *      (where the rail is put away, the chip that opens the dashboard); a
 *      tap on the card puts it away and the flash with it;
 *   4. no page errors.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const lane = 'full';

const PHONE = { width: 390, height: 844 };

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const P = await H.newPlayer(browser, { name: 'Done', wsPort, webPort, viewport: PHONE, touch: true, dpr: 2, world: 'wheel', query: 'ui2=0' });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 300)));
  const stopAlive = H.keepAlive(P);
  try {
    await body({ P, wsPort, rec, OUT });
  } finally {
    stopAlive();
    rec.ok(`4. no page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3));
    await P.ctx.close().catch(() => {});
  }
}

const look = (P) => P.page.evaluate(() => {
  const layer = document.querySelector('[data-quest-done]');
  const card = layer && layer.querySelector('.bt-qdone');
  const img = card && card.querySelector('.bt-qdone-face');
  const lit = [...document.querySelectorAll('[data-qflash="1"]')].map((e) => e.getAttribute('data-nav') ? 'nav:' + e.getAttribute('data-nav')
    : e.hasAttribute('data-land-fold') ? 'landfold' : e.hasAttribute('data-dash-fold') ? 'dashfold' : e.tagName);
  const nav = document.querySelector('[data-nav="quests"]');
  const ring = nav ? getComputedStyle(nav, '::before').animationName : null;
  const cb = card ? card.getBoundingClientRect() : null;
  return {
    id: layer ? layer.getAttribute('data-quest-done') : null,
    text: card ? card.innerText.replace(/\s+/g, ' ').trim() : null,
    face: img ? { src: img.getAttribute('src'), done: img.complete, w: img.naturalWidth } : null,
    box: cb ? { l: Math.round(cb.left), t: Math.round(cb.top), w: Math.round(cb.width), h: Math.round(cb.height) } : null,
    lit, ring, vw: innerWidth,
  };
});

async function body({ P, wsPort, rec, OUT }) {
  const shot = (name) => P.page.screenshot({ path: join(OUT, `questdone-${name}.png`) }).catch(() => {});
  await H.enterWorld(P);
  const inWorld = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
    { timeout: 120000, label: 'into the world' }).catch(() => null);
  rec.ok('in the world\'s BroTown (guard)', !!inWorld, inWorld);
  if (!inWorld) return;
  await P.page.addStyleTag({ content: '[data-coach-card], [data-coach-ring] { visibility: hidden !important; }' }).catch(() => {});
  const me = await H.readState(P, (S) => S.myId);
  const accept = (q) => P.page.evaluate((qid) => { const S = window._gameState.current; if (S && S.channel) S.channel.send({ type: 'quest_accept', payload: { questId: qid } }); }, q);
  /* the probe runs in the page, so it names no variable of this file: it reads every quest and the check picks one */
  const active = (q) => H.waitFor(P, (S) => Object.assign({}, (S.rpg && S.rpg._quests) || {}), (v) => !!v && v[q] === 'active', { timeout: 15000, label: q + ' active' })
    .then((v) => v[q]).catch(() => null);

  /* ── 1. upright: the Mayor's first quest ready ── */
  await accept('tut_1');
  let q = await active('tut_1');
  if (q !== 'active') { await H.devOp(wsPort, 'testmode', me, { on: true }).catch(() => {}); await accept('tut_1'); q = await active('tut_1'); }
  rec.ok(`1. Into the Blue taken (tut_1 ${q}) (guard)`, q === 'active');
  if (q !== 'active') return;
  /* when the card comes and goes, stamped by the page's own clock (this box draws a few frames a second: TRAPS §200) */
  await P.page.evaluate(() => {
    const st = { on: null, off: null };
    window.__qdStamps = st;
    new MutationObserver(() => {
      const up = !!document.querySelector('[data-quest-done]');
      if (up && st.on === null) st.on = performance.now();
      if (!up && st.on !== null && st.off === null) st.off = performance.now();
    }).observe(document.body, { childList: true });
  });
  await H.grant(wsPort, me, 'item', { invKey: 'slime-remnants', count: 4 });
  const t0 = Date.now();
  const up = await H.waitFor(P, () => { const e = document.querySelector('[data-quest-done]'); return e ? e.getAttribute('data-quest-done') : null; },
    (v) => v === 'tut_1', { timeout: 15000, label: 'the card' }).catch(() => null);
  await P.page.waitForTimeout(500);
  await shot('upright');   /* first, while the card is surely up (this box takes a while to draw a picture) */
  let L = await look(P);
  rec.ok(`1. the card: "${L.text}"`, !!up && /Quest Complete/i.test(L.text || '') && /Into the Blue/.test(L.text || '') && /Return to Mayor Bro/.test(L.text || ''), L);
  rec.ok(`1. Mayor Bro's face in it, already loaded (${L.face && L.face.src}, ${L.face && L.face.w} px)`,
    !!L.face && /mayor-bro-head\.webp\?v=/.test(L.face.src) && L.face.done && L.face.w > 0, L.face);
  rec.ok(`1. the card on the screen, clear of its edges (${JSON.stringify(L.box)})`, !!L.box && L.box.l >= 8 && L.box.l + L.box.w <= L.vw - 8 && L.box.t > 40, L.box);
  rec.ok(`1. the Quests button flashes (${L.lit.join(', ')}; its ring "${L.ring}")`, L.lit.includes('nav:quests') && L.ring === 'bt-qflash', L);
  
  /* ── 2. it stays, then goes ── */
  const wait = async (ms) => { const left = ms - (Date.now() - t0); if (left > 0) await P.page.waitForTimeout(left); };
  await wait(6000);
  L = await look(P);
  rec.ok('2. still up 6 s on', L.id === 'tut_1', L);
  const gone = await H.waitFor(P, () => !document.querySelector('[data-quest-done]'), (v) => v === true, { timeout: 15000, label: 'the card gone' }).catch(() => null);
  const st = await P.page.evaluate(() => window.__qdStamps);
  const held = st && st.on !== null && st.off !== null ? st.off - st.on : -1;
  L = await look(P);
  const dot = await P.page.evaluate(() => { const n = document.querySelector('[data-nav="quests"]'); return n ? n.innerHTML.length : 0; });
  /* 8 s counted from the moment (the card's own `until`), so on this box,
     whose draw of the card lags the moment by a few hundred ms, it is on the
     screen a little under 8 s (7.7 and 8.0 seen), or over when a picture
     taken holds the page (9.1 with the screenshot inside the 8 s); never the
     14.7 s of a drawing that restarted its own timer */
  rec.ok(`2. on the screen ${(held / 1000).toFixed(1)} s (8 s from the moment, give or take this box's draw), then gone, the flash with it (${L.lit.join(', ') || 'none lit'})`,
    !!gone && held >= 7000 && held <= 10500 && L.id === null && L.lit.length === 0, { st, L });
  rec.ok('2. the Quests button still there for the dot (guard)', dot > 0);

  /* ── 3. sideways, folded: the Blacksmith's quest ── */
  await P.page.setViewportSize({ width: 844, height: 390 });
  await P.page.waitForTimeout(1200);
  await H.devOp(wsPort, 'testmode', me, { on: true }).catch(() => {});
  await accept('smith_1');
  q = await active('smith_1');
  rec.ok(`3. the Blacksmith's quest taken (smith_1 ${q}) (guard)`, q === 'active');
  if (q !== 'active') return;
  await H.grant(wsPort, me, 'item', { invKey: 'ore_copper_ore', count: 5 });
  const up2 = await H.waitFor(P, () => { const e = document.querySelector('[data-quest-done]'); return e ? e.getAttribute('data-quest-done') : null; },
    (v) => v === 'smith_1', { timeout: 15000, label: 'the second card' }).catch(() => null);
  await P.page.waitForTimeout(500);
  await shot('sideways');
  L = await look(P);
  rec.ok(`3. sideways the card: "${L.text}", the face ${L.face && L.face.src}`, !!up2 && /Return to Blacksmith Bro/.test(L.text || '')
    && !!L.face && /blacksmith-bro-head\.webp/.test(L.face.src) && L.face.w > 0, L);
  rec.ok(`3. sideways the card on the screen (${JSON.stringify(L.box)})`, !!L.box && L.box.l >= 8 && L.box.l + L.box.w <= L.vw - 8 && L.box.t >= 0, L.box);
  rec.ok(`3. sideways, the Quests button (or, put away, the chip that opens the dashboard) flashes (${L.lit.join(', ')})`, L.lit.includes('landfold') || L.lit.includes('nav:quests'), L);
  await P.page.tap('.bt-qdone').catch(() => {});
  await P.page.waitForTimeout(800);
  L = await look(P);
  rec.ok(`3. a tap puts it away, and the flash (${L.lit.join(', ') || 'none lit'})`, L.id === null && L.lit.length === 0, L);
}
