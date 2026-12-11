/* ═══ v2.3.7117: A PHONE ON ITS SIDE, THE BAND OPEN: THE TWO SIDE PANELS, PLAYED (card OG part 43) ═══
 *
 * The owner, 2026-12-11, with two mockups of the sideways screen: "Make
 * landscape look like this".  Plays the game's default (`lookDefault`) on a
 * phone on its side (844 x 390, touch), a character wearing the three weapons
 * (mp-broshow's seed), the band open on its resting columns:
 *   1. THE PANELS: html.bt-side-panels, the probe live; the left panel in the
 *      world's left bar, the right in its right bar, neither over the world
 *      nor the band;
 *   2. LEFT: the bro on his glow, his HP, MP and EN bars, ELO, Attack and
 *      Defense a row each agreeing with the worker's sheet, the three weapons'
 *      pictures loaded; nothing past the panel, no word under 11 px; the
 *      Info | Skills pill kept (Skills opens its list in the panel);
 *   3. RIGHT: "Quest", the quest line with its giver's face ("Talk to Mayor
 *      Bro" for a new bro), the bell in the panel's head;
 *   4. THE WORLD: the HUD and the coach's mayor card aside;
 *   5. THE BAND: "Inventory" and "Equipped" share its width (no card between),
 *      the five buttons its bottom row, the fold at their right;
 *   6. A PICK: a bag piece tapped is a bar in the buttons' row: its name, its
 *      stats against what you wear, Equip and the ✕; the bro stays on the
 *      left; the ✕ puts it down;
 *   7. FOLDED: the panels go, the HUD comes back; a page (Quests) open: the
 *      panels go too.
 * Pictures (deviceScaleFactor 1): tools/qa/out/sidepanels-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'sidepanels-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);

/* the weapons worn and a shield (devtools.js kits): mp-broshow's seed */
async function wearSome(P, wsPort) {
  const id = await H.readState(P, (S) => S.myId);
  await H.armWorker(P, wsPort, id, ['bow', 'staff']).catch(() => null);
  await H.devOp(wsPort, 'kit', id, { what: 'weapons' }).catch(() => null);
  await P.page.waitForTimeout(1200);
  const r0 = await P.page.evaluate(() => !!(window._gameState.current.rpg || {}).weapon);
  if (!r0) { await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null); await P.page.waitForTimeout(1500); }
  await H.devOp(wsPort, 'kit', id, { what: 'shield' }).catch(() => null);
  await P.page.waitForTimeout(2500);
}
const holdSlot = (P, slot) => P.page.evaluate((sl) => {
  const S = window._gameState.current; S.channel.send({ type: 'set_active_slot', payload: { slot: sl } }); S.rpg.activeSlot = sl; S._userCycledSlot = true;
}, slot);

/* the screen as a player sees it, read off the page */
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
  const inside = (a, b) => !!a && !!b && a.l >= b.l - 1 && a.r <= b.r + 1 && a.t >= b.t - 1 && a.b <= b.b + 1;
  const vis = (el) => !!el && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
  const wrap = r(q('.brotown-wrap'));
  const band = r(q('.bt-dashboard'));
  const L = q('[data-side-panel="left"]'), R = q('[data-side-panel="right"]');
  const lr = r(L), rr = r(R);
  /* every word drawn in a panel: its size, and whether it is whole */
  const words = (root) => (root ? Array.from(root.querySelectorAll('span, button')).filter((el) => {
    const t = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
    return t && el.getBoundingClientRect().width > 0;
  }).map((el) => ({ t: el.textContent.trim().slice(0, 24), px: parseFloat(getComputedStyle(el).fontSize), cut: el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'hidden', inside: inside(r(el), r(root)) })) : []);
  const stat = (k) => { const el = L && L.querySelector('[data-stat-rows] [data-stat-badge="' + k + '"]'); return el ? { n: Number(el.getAttribute('data-n')), text: el.textContent.trim() } : null; };
  /* the band's panels row: the resting row (cols), or the page box while the Bro page is open (the dashboard) */
  const invPane = q('[data-gear-pane="inv"]');
  const nav = r(q('[data-band-box="nav"]')), cols = r(invPane && invPane.closest('[data-band-box="cols"], [data-band-box="page"]'));
  const close = q('[data-band-box="nav"] .bt-band-close');
  const navBtns = Array.from(document.querySelectorAll('[data-band-box="nav"] [data-nav]')).map((el) => r(el));
  const inv = r(q('[data-gear-pane="inv"]')), eq = r(q('[data-gear-pane="equip"]'));
  const bar = q('[data-gear-bar="1"]');
  const bell = q('[data-alerts-bell]');
  const hud = q('.bt-hudart') || q('.bt-charhud');
  const coach = q('[data-coach-card="mayor"]');
  const sp = window.__btSidePanels ? window.__btSidePanels() : null;
  return {
    cls: document.documentElement.classList.contains('bt-side-panels'), live: sp ? sp.live : null, box: sp ? sp.box : null,
    wrap, band, left: lr, right: rr,
    leftShow: L ? (L.querySelector('[data-onebro-show]') || {}).getAttribute?.('data-onebro-show') || null : null,
    pill: !!(L && L.querySelector('[data-onebro-pill]')),
    fig: !!(L && L.querySelector('[data-onebro-fig] [data-gear-figure]')),
    figSize: L && L.querySelector('[data-onebro-show="side"]') ? Number(L.querySelector('[data-onebro-show="side"]').getAttribute('data-onebro-figsize')) : null,
    vitals: L ? Array.from(L.querySelectorAll('[data-vital]')).map((el) => el.getAttribute('data-vital')) : [],
    stats: { style: L && L.querySelector('[data-stat-rows]') ? L.querySelector('[data-stat-rows]').getAttribute('data-stat-badges') : null, elo: stat('elo'), atk: stat('atk'), def: stat('def') },
    own: window.__btSheet ? window.__btSheet().own : null,
    weapons: L ? Array.from(L.querySelectorAll('[data-onebro-levels] [data-onebro-chip]')).map((el) => { const im = el.querySelector('img'); return { cat: el.getAttribute('data-onebro-chip'), pic: !!(im && im.complete && im.naturalWidth > 0), inside: inside(r(el), lr) }; }) : [],
    leftOver: L ? L.scrollHeight > L.clientHeight + 1 : null,
    leftWords: words(L), rightWords: words(R),
    quest: R && R.querySelector('[data-side-quest-line]') ? { id: R.querySelector('[data-side-quest-line]').getAttribute('data-side-quest-line'), text: R.querySelector('[data-side-quest-text]').textContent.trim(),
      face: (() => { const im = R.querySelector('[data-quest-pill-face] img'); return !!(im && im.complete && im.naturalWidth > 0); })() } : null,
    questHead: R ? (R.querySelector('[data-side-quest-head]') || {}).textContent || '' : '',
    bell: bell ? { box: r(bell), inRight: inside(r(bell), rr) } : null,
    hudVisible: vis(hud), hud: !!hud, coach: coach ? vis(coach) : null,
    nav, cols, closeLast: !!close && navBtns.length > 0 && r(close).l >= Math.max(...navBtns.map((b) => b.l)),
    navBelowCols: !!nav && !!cols && nav.t >= cols.b - 1,
    invHead: (q('[data-gear-invhead]') || {}).textContent || '', eqHead: (q('[data-gear-eqhead]') || {}).textContent || '',
    inv, eq, bro: !!q('[data-band-box="cols"] [data-gear-pane="bro"]'),
    cells: { bag: Array.from(document.querySelectorAll('[data-gear-bag] [data-bag-key]')).length, gear: Array.from(document.querySelectorAll('[data-gear-pane="equip"] [data-gear-cell]')).map((el) => Math.round(el.getBoundingClientRect().width)) },
    bar: bar ? { box: r(bar), name: (bar.querySelector('[data-gear-art]') ? bar.textContent.trim().slice(0, 60) : ''), equip: !!bar.querySelector('[data-gear-act="equip"]'), x: !!bar.querySelector('[data-gear-card-close]'),
      pills: Array.from(bar.querySelectorAll('[data-gear-cmp], [data-gear-stat]')).map((el) => el.textContent.trim()) } : null,
  };
});
const agrees = (v) => !!v.own && !!v.stats.style && !!v.own[v.stats.style] && !!v.stats.elo && v.stats.elo.n === v.own[v.stats.style].elo
  && v.stats.atk.n === v.own[v.stats.style].atk && v.stats.def.n === v.own[v.stats.style].def && v.stats.elo.n > 0;

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Sidepanel', wsPort, webPort, world: 'wheel', viewport: { width: 844, height: 390 }, touch: true, lookDefault: true });
  try {
    await H.enterWorld(P, 240000);
    const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
    rec.ok('in the world (BroTown), on its side', !!w, w);
    if (!w) return;
    await P.page.waitForFunction(() => !!window.__broDashPanelBus && !!window.__btSidePanels, null, { timeout: 30000 }).catch(() => {});
    await P.page.waitForTimeout(2500);
    let a = await look(P);
    rec.ok('folded at rest (sideways rests folded): no panels, the HUD on the world', !a.cls && !a.left && a.hudVisible, { cls: a.cls, live: a.live, hud: a.hudVisible });
    await wearSome(P, wsPort);
    await holdSlot(P, 'melee');
    await H.unfoldBand(P);
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
    await P.page.waitForTimeout(2000);
    a = await look(P);
    for (let t = 0; t < 8000 && !agrees(a); t += 400) { await P.page.waitForTimeout(400); a = await look(P); }

    /* 1. the panels */
    rec.ok('the band open: html.bt-side-panels and the probe live', a.cls && a.live === true, { cls: a.cls, live: a.live, box: a.box });
    rec.ok('the left panel in the world\'s left bar, the right in its right bar, neither over the world nor the band',
      !!a.left && !!a.right && !!a.wrap && a.left.r <= a.wrap.l + 1 && a.right.l >= a.wrap.r - 1 && a.left.b <= a.band.t + 1 && a.right.b <= a.band.t + 1 && a.left.l >= 0 && a.right.r <= 844,
      { left: a.left, right: a.right, wrap: a.wrap, band: a.band });

    /* 2. left */
    rec.ok(`left: the bro on his stage (${a.figSize} px), the pill, the HP, MP and EN bars`,
      a.leftShow === 'side' && a.fig && a.figSize >= 40 && a.pill && a.vitals.join(',') === 'hp,mana,stamina', { show: a.leftShow, fig: a.fig, figSize: a.figSize, pill: a.pill, vitals: a.vitals });
    rec.ok(`left: ELO ${a.stats.elo && a.stats.elo.n}, Attack ${a.stats.atk && a.stats.atk.n}, Defense ${a.stats.def && a.stats.def.n}, the worker's ("${a.stats.atk && a.stats.atk.text}")`,
      agrees(a) && /Attack|ATK/.test(a.stats.atk.text) && /Defense|DEF/.test(a.stats.def.text), { stats: a.stats, own: a.own });
    rec.ok('left: the three weapons, their pictures loaded, inside the panel', a.weapons.length === 3 && a.weapons.every((x) => x.pic && x.inside), a.weapons);
    rec.ok('left: nothing past the panel, no word under 11 px or cut',
      a.leftOver === false && a.leftWords.length > 0 && a.leftWords.every((x) => x.px >= 11 && !x.cut && x.inside), a.leftWords.filter((x) => x.px < 11 || x.cut || !x.inside));

    /* 3. right */
    rec.ok(`right: "Quest" and the quest line with its giver's face ("${a.quest && a.quest.text}")`,
      /Quest/.test(a.questHead) && !!a.quest && a.quest.face && a.quest.text.length > 0, { head: a.questHead, quest: a.quest });
    rec.ok('right: a new bro is sent to Mayor Bro', !!a.quest && /Mayor Bro/.test(a.quest.text), a.quest);
    rec.ok('right: the bell in the panel\'s head', !!a.bell && a.bell.inRight, { bell: a.bell, right: a.right });
    rec.ok('right: no word under 11 px', a.rightWords.every((x) => x.px >= 11 && x.inside), a.rightWords.filter((x) => x.px < 11 || !x.inside));

    /* 4. the world */
    rec.ok('the world: the HUD aside, the coach\'s mayor card aside (where it shows)', a.hud && !a.hudVisible && a.coach !== true, { hud: a.hud, visible: a.hudVisible, coach: a.coach });

    /* 5. the band */
    rec.ok(`the band: "${a.invHead.trim()}" and "${a.eqHead.trim()}" share its width, no card between`,
      /Inventory/.test(a.invHead) && /Equipped/.test(a.eqHead) && !a.bro && !!a.inv && !!a.eq && a.inv.w >= 300 && a.eq.w >= 300 && a.inv.r <= a.eq.l + 1, { inv: a.inv, eq: a.eq, bro: a.bro });
    rec.ok(`the band: nine worn cells, ${a.cells.gear[0]} px each`, a.cells.gear.length === 9 && a.cells.gear.every((x) => x === a.cells.gear[0] && x >= 34), a.cells);
    rec.ok('the band: the five buttons its bottom row, the fold at their right', a.navBelowCols && a.closeLast && !!a.nav && a.nav.b >= 390 - 2, { nav: a.nav, cols: a.cols, closeLast: a.closeLast });
    await shot(P, 'open');

    /* 6. a pick */
    const picked = await P.page.evaluate(() => {
      const tiles = Array.from(document.querySelectorAll('[data-gear-bag] [data-bag-key]'));
      const t = tiles.find((el) => /^stashShield/.test(el.getAttribute('data-bag-key'))) || tiles.find((el) => /^stash/.test(el.getAttribute('data-bag-key'))) || tiles[0];
      if (!t) return null;
      const b = t.getBoundingClientRect();
      return { key: t.getAttribute('data-bag-key'), x: b.left + b.width / 2, y: b.top + b.height / 2 };
    });
    /* a bag tile selects on pointerup (InventoryPanel ItemTile/StashTile onSelect): a finger, not el.click() */
    if (picked) await P.page.touchscreen.tap(picked.x, picked.y);
    await P.page.waitForTimeout(1200);
    a = await look(P);
    rec.ok(`a pick (${picked && picked.key}): a bar in the buttons' row with its name, its stats and the ✕ (${a.bar && a.bar.pills.join(' | ')})`,
      !!picked && !!a.bar && !!a.nav && Math.abs(a.bar.box.b - a.nav.b) <= 2 && Math.abs(a.bar.box.h - a.nav.h) <= 2 && a.bar.x && a.bar.name.length > 0, { picked, bar: a.bar, nav: a.nav });
    rec.ok('a pick: a piece you can wear says Equip', !/^stash(Weapon|Shield|Armor|Legs)/.test((picked && picked.key) || '') || (a.bar && a.bar.equip), a.bar);
    rec.ok('a pick: the bro stays on the left', a.leftShow === 'side' && a.fig, { show: a.leftShow });
    await shot(P, 'item');
    await click(P, '[data-gear-bar="1"] [data-gear-card-close]');
    await P.page.waitForTimeout(800);
    a = await look(P);
    rec.ok('the ✕: the bar gone, the buttons back', !a.bar && a.cls, { bar: a.bar });

    /* Skills from the pill: its list in the panel */
    await click(P, '[data-side-panel="left"] [data-onebro-tab="skills"]');
    await P.page.waitForTimeout(800);
    const sk = await P.page.evaluate(() => { const L = document.querySelector('[data-side-panel="left"]'); return { doors: L ? L.querySelectorAll('[data-onebro-door]').length : 0, over: L ? L.scrollHeight > L.clientHeight + 1 : null }; });
    rec.ok(`left: Skills, its doors in the panel (${sk.doors})`, sk.doors >= 4 && sk.over === false, sk);
    await shot(P, 'skills');
    await click(P, '[data-side-panel="left"] [data-onebro-tab="info"]');
    await P.page.waitForTimeout(500);

    /* 7. folded, and a page */
    await H.foldBand(P);
    await P.page.waitForTimeout(1500);
    a = await look(P);
    rec.ok('folded: the panels gone, the HUD back', !a.cls && !a.left && !a.right && a.hudVisible, { cls: a.cls, hud: a.hudVisible });
    await shot(P, 'folded');
    await H.unfoldBand(P);
    await P.page.waitForTimeout(1000);
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('quests'); } catch (e) { /* none */ } });
    await P.page.waitForTimeout(1500);
    a = await look(P);
    rec.ok('a page (Quests) open: the panels gone', !a.cls && !a.left, { cls: a.cls });
  } finally { await P.ctx?.close?.().catch(() => {}); }
}
