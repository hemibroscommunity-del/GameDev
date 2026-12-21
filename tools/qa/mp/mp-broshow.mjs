/* ═══ v2.3.7116: THE BRO TAB'S SHOWCASE CARD, PLAYED (card OG part 42; src/game/broShow.js, dash/OneBroCard.jsx) ═══
 *
 * The owner, 2026-12-11, with ChatGPT's mockups of the whole game: "I like how
 * this mockup looks" ("Enlarge the character ... Remove the redundant
 * character name and combat level ... one compact, illustrated row ... a
 * subtle illuminated backdrop ... Move detailed attributes and point
 * allocation into Skills").  Plays the game's default (`lookDefault`: the
 * former look, the one Bro tab, the showcase on):
 *   1. UPRIGHT (390 x 844, touch), a character wearing the three weapons:
 *      - the pill: Info lit gold, Skills not; the bro on his stage, his
 *        square larger than the card before drew it (112 px), his drawn body
 *        inside the card and above the weapons, the glow behind him; no name;
 *        no heading (the owner: "Skip adding the "weapon levels" text to just
 *        enlargen the 3 primary weapon skill icons"): the three pictures
 *        with level badges, no XP bar. A tap opens that weapon's Points;
 *      - ELO, ATK and DEF a column at his left (the owner's next mockup, the
 *        same day: "Putting elo, attack, and def on the left hand side"): the
 *        worker's numbers for the weapon in hand, each word and number whole
 *        and at least 11 px, the column clear of his body; ATK lights the held
 *        weapon's cell and shows its points in the weapons' place;
 *      - Skills: five doors (Character, Sword, Bow, Staff, Life skills), each
 *        inside the card, its picture loaded, its words whole;
 *      - Character: the body's stats, not the three again; Points opens the
 *        shared lane;
 *      - Sword: its page, stats, ON Skills; back: the list;
 *      - Life skills: the ten tiles (pictures, no words); a skill's page; back:
 *        the ten; back: the list; the pill's Info: the bro again;
 *   2. SIDEWAYS (844 x 390): Info is the bro, the three a row (the worker's),
 *      and the weapons' row; Skills is the five as squares inside the card; a
 *      door opens its page.
 *   3. v2.3.7281 (card UIF, lane BDG; the owner, 2026-12-16, on #2669: "I
 *      want the change with tweaks: remove the visible separators and turn
 *      all of the icons horizontal so there's more room for the number"):
 *      at levels 12, 100 and 1, on the upright phone, 320 px, the sideways
 *      left panel, a tablet, the short sideways band, a computer and a
 *      laptop: nothing drawn between or around the three (no element, border
 *      or ground; no room between two; no line over them), each weapon's
 *      art lying level, its number's plate clear of the art's box, inside
 *      the one button, never cut, the dot clear of it;
 *   4. BEFORE: `?flatlevels=0` is #2669 (its badges, its lines), pictured
 *      upright, sideways and on a tablet beside the after-* pictures.
 * Pictures: tools/qa/out/broshow-*.png (and *-card.png, the card alone). */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'broshow-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
/* v2.3.7281: the card alone, for looking at the three closely (the full screen beside it) */
async function shotCard(P, name) {
  await shot(P, name);
  try { await P.page.locator('[data-onebro-card]').first().screenshot({ path: path.join(OUT, 'broshow-' + name + '-card.png') }); } catch (e) { /* a picture only */ }
}
/* v2.3.7281 (card UIF, lane BDG; the owner, 2026-12-16, on #2669: "I want the change with tweaks: remove the
   visible separators and turn all of the icons horizontal so there's more room for the number"): the three
   lying level -- each art loaded and drawn level (wider than tall but the bow, near square), its number's plate
   clear of it and inside the one button, the number whole and at least `font` px, the dot clear of the number,
   a tap on the number reaching the button; nothing drawn between or around them */
const flatOk = (a, font) => !!a.seps && a.seps.flat != null && a.seps.none && a.levels.length === 3 &&
  a.levels.every((x) => x.pic && !!x.art && x.art.h >= 6 && (x.cat === 'bow' || x.art.w > 2 * x.art.h) && x.apart && x.fits && x.dotApart && x.hit && x.font >= font && x.words === x.lv && x.inside);
const sizes = (a) => a.levels.map((x) => `${x.cat} ${x.words}: art ${x.art ? x.art.w + 'x' + x.art.h : '-'}, number ${x.font} px in ${x.num ? x.num.w + 'x' + x.num.h : '-'}${x.dot ? ', dot' : ''}`).join('; ');
/* levels 1, 12 and 100 on one row (the review's "Test levels 1, 12 and 100 with a point indicator") */
async function setLevels(P, wsPort) {
  const id = await H.readState(P, (S) => S.myId);
  for (const [skill, level] of [['sword', 12], ['bow', 100], ['staff', 1]]) await H.devOp(wsPort, 'combat', id, { skill, level, deal: true });
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
/* v2.3.7241: the editor mounts in the dashboard after its section changes.
   Wait for the visible control on each side of that transition. */
const visible = (P, sel) => P.page.locator(sel).waitFor({ state: 'visible', timeout: 20000 });

/* the card as a player sees it, read off the page */
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const r = (el) => (el ? el.getBoundingClientRect() : null);
  const card = q('[data-onebro-card]');
  const cr = r(card);
  const inside = (el) => { const b = r(el); return !!b && !!cr && b.left >= cr.left - 1 && b.right <= cr.right + 1 && b.top >= cr.top - 1 && b.bottom <= cr.bottom + 1; };
  const tabs = Array.from(document.querySelectorAll('[data-onebro-pill] [data-onebro-tab]')).map((el) => ({
    id: el.getAttribute('data-onebro-tab'), on: el.getAttribute('aria-selected') === 'true', bg: getComputedStyle(el).backgroundImage,
  }));
  const fig = q('[data-onebro-show="info"] [data-gear-figure]');
  const levels = Array.from(document.querySelectorAll('[data-onebro-levels] [data-onebro-chip]')).map((el) => {
    const im = el.querySelector('img');
    const number = el.querySelector('[data-onebro-lvtag]');
    const chip = r(el), icon = r(im), badge = r(number), dot = r(el.querySelector('[data-onebro-dot]'));
    /* v2.3.7281 (the owner: "turn all of the icons horizontal so there's more room for the number"): the turned
       art's drawn box (the rotated file's own box is larger and clear) and whether the number's plate meets it */
    const art = r(el.querySelector('[data-onebro-art]'));
    const meet = (x, y) => !!x && !!y && x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom;
    const flat = {
      art: art ? { w: Math.round(art.width), h: Math.round(art.height) } : null,
      apart: !!art && !!badge && !meet(art, badge),
      num: badge ? { w: Math.round(badge.width), h: Math.round(badge.height) } : null,
      dot: !!dot, dotApart: !dot || !meet(dot, badge),
    };
    return {
      ...flat,
      cat: el.getAttribute('data-onebro-chip'), lv: el.getAttribute('data-lv'), pic: !!(im && im.complete && im.naturalWidth > 0), words: el.textContent.trim(), inside: inside(el),
      size: im ? im.offsetWidth : 0, font: number ? parseFloat(getComputedStyle(number).fontSize) : 0,
      overlay: !!(badge && icon && badge.left < icon.right && badge.top < icon.bottom &&
        badge.right > icon.x + icon.width / 2 && badge.bottom > icon.y + icon.height / 2),
      hit: !!badge && document.elementFromPoint(badge.x + badge.width / 2, badge.y + badge.height / 2)?.closest('[data-onebro-chip]') === el,
      fits: !!(badge && badge.left >= chip.left && badge.right <= chip.right && badge.top >= chip.top && badge.bottom <= chip.bottom &&
        number.scrollWidth <= number.clientWidth + 1 && (!dot || dot.bottom < badge.top || dot.right < badge.left)),
    };
  });
  const doors = Array.from(document.querySelectorAll('[data-onebro-door]')).map((el) => {
    const im = el.querySelector('img');
    return { id: el.getAttribute('data-onebro-door'), pic: !!(im && im.complete && im.naturalWidth > 0), inside: inside(el), cut: el.scrollWidth > el.clientWidth + 1, h: Math.round(r(el).height) };
  });
  const tiles = Array.from(document.querySelectorAll('[data-onebro-skill]'));
  /* v2.3.7281 (the owner: "remove the visible separators"): anything drawn between or around the three -- an
     element in the row that is not one of the three buttons, a button's border or ground, room between two,
     the sideways panel's line over them */
  const row = q('[data-onebro-levels]');
  const seps = row ? (() => {
    const kids = Array.from(row.children);
    const drawn = (k) => { const cs = getComputedStyle(k); return ['Left', 'Right', 'Top', 'Bottom'].some((s) => parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none') || cs.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor); };
    const lines = kids.filter((k) => k.tagName !== 'BUTTON').length;
    const painted = kids.filter(drawn).length;
    const gaps = kids.slice(1).map((k, i) => Math.round(r(k).left - r(kids[i]).right));
    const line = !!q('[data-onebro-card] [data-onebro-line]');
    return { flat: row.getAttribute('data-onebro-flat'), lines, painted, gaps, line, none: lines === 0 && painted === 0 && gaps.every((g) => g <= 1) && !line };
  })() : null;
  return {
    seps,
    card: card ? card.getAttribute('data-onebro-card') : null, open: card ? card.getAttribute('data-onebro-open') : null,
    pill: !!q('[data-onebro-pill]'), tabs,
    figSize: fig ? Number(fig.getAttribute('data-size')) : null,
    square: Number(q('[data-onebro-show="info"]')?.getAttribute('data-onebro-figsize')),
    figInside: !!fig && inside(fig.parentElement.parentElement),
    figAboveRow: (() => { const f = r(q('[data-onebro-stage]')), h = r(q('[data-onebro-levels]')); return !!f && !!h && f.bottom <= h.top + 1; })(),
    glow: !!q('[data-onebro-glow]'),
    stats: !!q('[data-onebro-show="info"] [data-stat-badge]'), name: !!q('[data-onebro-card] [data-gear-who]'),
    head: !!q('[data-onebro-weaponhead]') || /Weapon levels/.test((q('[data-onebro-show="info"]') || {}).textContent || ''), levels, bar: q('[data-onebro-levels]') ? q('[data-onebro-levels]').querySelectorAll('span[aria-hidden="true"] > span').length : null,
    doors, list: q('[data-onebro-list]') ? q('[data-onebro-list]').getAttribute('data-onebro-list') : null,
    weapon: q('[data-onebro-weapon]') ? q('[data-onebro-weapon]').getAttribute('data-onebro-weapon') : null,
    rows: document.querySelectorAll('[data-onebro-stats] [data-bro-stat]').length,
    tiles: { n: tiles.length, pics: tiles.filter((t) => { const i = t.querySelector('img'); return i && i.complete && i.naturalWidth > 0; }).length, words: tiles.filter((t) => !/^[0-9-]+$/.test((t.textContent || '').trim())).length },
    life: q('[data-onebro-life-skill]') ? q('[data-onebro-life-skill]').getAttribute('data-onebro-life-skill') : null,
    /* v2.3.7116 (the left mockup): the three at his left -- each block whole, its sizes, the column against his box */
    col: (() => {
      const box = q('[data-onebro-show="info"] [data-stat-stack]');
      const f = r(q('[data-onebro-show="info"] [data-onebro-fig]'));
      if (!box) return null;
      const b = r(box);
      const rows = Array.from(box.querySelectorAll('[data-stat-badge]')).map((el) => {
        const sp = el.querySelectorAll('span');
        return {
          kind: el.getAttribute('data-stat-badge'), inside: inside(el),
          cut: Array.from(sp).some((x) => x.scrollWidth > x.clientWidth + 1) || el.scrollWidth > el.clientWidth + 1,
          word: sp[0] ? parseFloat(getComputedStyle(sp[0]).fontSize) : 0, num: sp[1] ? parseFloat(getComputedStyle(sp[1]).fontSize) : 0,
        };
      });
      return { right: Math.round(b.right), figLeft: f ? Math.round(f.left) : null, figW: f ? Math.round(f.width) : null, rows };
    })(),
  };
});

/* the weapons worn and a shield (devtools.js kits): mp-onebro's seed */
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
async function inWorld(P, rec, who) {
  /* the loading screen preloads every animation (the law): on this 4-vCPU box the second phone's took over the
     default 90 s twice in four runs; 240 s as mp-onebro's neighbours give it */
  await H.enterWorld(P, 240000);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}
const holdSlot = (P, slot) => P.page.evaluate((sl) => {
  const S = window._gameState.current; S.channel.send({ type: 'set_active_slot', payload: { slot: sl } }); S.rpg.activeSlot = sl; S._userCycledSlot = true;
}, slot);
/* Info's three against the worker's own sheet (mp-onebro's agrees) */
const sheetOf = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const n = (k) => { const el = q('[data-onebro-show="info"] [data-stat-badge="' + k + '"]'); return el ? Number(el.getAttribute('data-n')) : null; };
  const box = q('[data-onebro-show="info"] [data-stat-badges]');
  return { style: box ? box.getAttribute('data-stat-badges') : null, elo: n('elo'), atk: n('atk'), def: n('def'), own: window.__btSheet ? window.__btSheet().own : null };
});
const litOf = (P) => P.page.evaluate(() => {
  const cells = {};
  for (const el of document.querySelectorAll('[data-gear-cell]')) cells[el.getAttribute('data-gear-cell')] = el.getAttribute('data-stat-light') || '';
  const pts = document.querySelector('[data-stat-points]');
  return { cells, pts: pts ? pts.getAttribute('data-stat-points') : null, lane: pts ? pts.getAttribute('data-lane') : null, chips: document.querySelectorAll('[data-onebro-levels] [data-onebro-chip]').length };
});
const agrees = (v) => !!v.own && !!v.style && !!v.own[v.style] && v.elo === v.own[v.style].elo && v.atk === v.own[v.style].atk && v.def === v.own[v.style].def && v.elo > 0;

export async function run({ browser, wsPort, webPort, rec }) {
  /* ── 1. upright ── */
  const P = await H.newPlayer(browser, { name: 'Broshow', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
  try {
    if (!(await inWorld(P, rec, 'upright'))) return;
    await wearSome(P, wsPort);
    /* v2.3.7245: exercise all three badge widths on the same row; v2.3.7281: at 12, 100 and 1 */
    await setLevels(P, wsPort);
    await holdSlot(P, 'melee');
    await H.unfoldBand(P);
    await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
    await P.page.waitForTimeout(1500);
    const slots = await P.page.evaluate(() => {
      const bag = document.querySelector('[data-gear-bag]');
      const bounds = bag?.getBoundingClientRect();
      if (!bounds) return null;
      const squares = els => [...els].map(el => el.getBoundingClientRect());
      const visible = squares(bag.querySelectorAll('[data-bag-key],[data-gear-slot-empty]'))
        .filter(r => r.top >= bounds.top && r.bottom <= bounds.bottom && r.left >= bounds.left && r.right <= bounds.right);
      const gear = squares(document.querySelectorAll('[data-gear-cell]'));
      const count = document.querySelector('[data-gear-gold-badge]');
      return {
        bag: visible.length, gear: gear.length, scroll: bag.scrollHeight > bag.clientHeight,
        slot: Math.min(...visible.concat(gear).map(r => Math.min(r.width, r.height))),
        badge: count && parseFloat(getComputedStyle(count).fontSize),
      };
    });
    rec.ok('390 px upright keeps all nine slots per grid, larger squares, a legible count and a scrollable bag',
      !!slots && slots.bag === 9 && slots.gear === 9 && slots.scroll && slots.slot >= 39 && slots.badge >= 12, slots);
    let a = await look(P);
    rec.ok('the card opens on Info, Info and Skills one pill, Info lit gold ' + JSON.stringify(a.tabs),
      a.card === 'info' && a.pill && a.tabs.length === 2 && a.tabs[0].on && /gradient/.test(a.tabs[0].bg) && !a.tabs[1].on && a.tabs[1].bg === 'none', a.tabs);
    rec.ok(`the bro leaves headroom under Info (${a.figSize} of ${a.square} px), above the weapons and on his glow`,
      a.square >= 125 && a.figSize === Math.floor(a.square * .90) && a.figInside && a.figAboveRow && a.glow, a);
    rec.ok('no name on Info', !a.name, a);
    /* v2.3.7281: the three lying level, their numbers 18 px clear of the art, nothing between (broShowFlat) */
    rec.ok('upright 390 x 844: no line between or around the three, each weapon lying level, its number 17 px or more and clear of the art, no heading or XP bar (' + sizes(a) + ') ' + JSON.stringify(a.seps),
      !a.head && a.levels.map((x) => x.words).join(',') === '12,100,1' && flatOk(a, 17) && a.seps.flat === 'stack' && a.bar === 0,
      { levels: a.levels, seps: a.seps });
    await shotCard(P, 'after-upright');
    /* v2.3.7116 (the left mockup): ELO, ATK and DEF at his left */
    let sv = await sheetOf(P);
    for (let t = 0; t < 8000 && !agrees(sv); t += 400) { await P.page.waitForTimeout(400); sv = await sheetOf(P); }
    rec.ok(`Info: ELO ${sv.elo}, ATK ${sv.atk}, DEF ${sv.def} at his left, the worker's numbers for the sword in hand`, sv.style === 'melee' && agrees(sv), sv);
    a = await look(P);
    const c = a.col;
    rec.ok('the three a column, each word and number whole, inside the card, at least 11 px ' + JSON.stringify(c && c.rows),
      !!c && c.rows.length === 3 && JSON.stringify(c.rows.map((x) => x.kind)) === '["elo","atk","def"]' && c.rows.every((x) => x.inside && !x.cut && x.word >= 11 && x.num >= 11), c);
    rec.ok(`the column clear of his body (its right ${c && c.right}, his box ${c && c.figLeft} + ${c && c.figW})`,
      !!c && c.figLeft != null && c.right <= c.figLeft + Math.ceil(0.1 * c.figW) + 1, c);
    await shot(P, 'info');
    await click(P, '[data-onebro-show="info"] [data-stat-badge="atk"]');
    await P.page.waitForTimeout(700);
    let lit = await litOf(P);
    rec.ok('ATK lights the held sword, dims the rest, its points in the weapons\' place ' + JSON.stringify(lit),
      lit.cells.sword === 'lit' && lit.cells.bow === 'dim' && lit.pts === 'atk' && lit.lane === 'sword' && lit.chips === 0, lit);
    await shot(P, 'info-lit');
    await click(P, '[data-onebro-show="info"] [data-stat-badge="atk"]');
    await P.page.waitForTimeout(500);
    lit = await litOf(P);
    rec.ok('ATK again: the weapons back', !lit.pts && lit.chips === 3, lit);

    await click(P, '[data-onebro-tab="skills"]');
    await P.page.waitForTimeout(800);
    a = await look(P);
    rec.ok('Skills: five doors in the mockup\'s order ' + JSON.stringify(a.doors.map((d) => d.id)),
      a.card === 'skills' && a.list === 'rows' && JSON.stringify(a.doors.map((d) => d.id)) === '["character","sword","bow","staff","life"]', a.doors);
    rec.ok('each door inside the card, its picture loaded, its words whole, a thumb tall ' + JSON.stringify(a.doors),
      a.doors.every((d) => d.inside && d.pic && !d.cut && d.h >= 24), a.doors);
    await shot(P, 'skills');

    /* Character: the body's stats and the shared Points (the three are on Info) */
    await click(P, '[data-onebro-door="character"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    const three = await P.page.evaluate(() => document.querySelectorAll('[data-onebro-page="character"] [data-stat-badge]').length);
    rec.ok(`Character: the body's stats (${a.rows} rows), not the three again`, a.open === 'character' && a.rows >= 5 && three === 0, { rows: a.rows, three });
    await shot(P, 'character');
    await click(P, '[data-onebro-points="shared"]');
    await visible(P, '[data-point-training] [data-bro-popup-close="Build"]');
    const shown = await P.page.evaluate(() => window.__btHeroSection && window.__btHeroSection.shown);
    rec.ok(`Character's Points opens Body (${shown})`, shown === 'Build' &&
      await P.page.locator('[data-point-tab="shared"][aria-pressed=true]').count() === 1, shown);
    await click(P, '[data-bro-popup-close="Build"]');
    await visible(P, '[data-onebro-open="character"] [data-onebro-back]');
    a = await look(P);
    rec.ok('back from Points: Character still open', a.open === 'character', a.open);
    await click(P, '[data-onebro-back]');
    await visible(P, '[data-onebro-door="sword"]');
    a = await look(P);
    rec.ok('back: the list', a.card === 'skills' && !a.open && a.doors.length === 5, a);

    /* a weapon from the list stays on Skills */
    await click(P, '[data-onebro-door="sword"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('Sword: its page and stats, on Skills', a.card === 'skills' && a.open === 'weapon' && a.weapon === 'sword' && a.rows > 5, a);
    await click(P, '[data-onebro-back]');
    await P.page.waitForTimeout(500);
    a = await look(P);
    rec.ok('back: the list', a.card === 'skills' && !a.open, a);

    /* Life skills: the ten, a skill, back, back */
    await click(P, '[data-onebro-door="life"]');
    await P.page.waitForTimeout(900);
    a = await look(P);
    rec.ok('Life skills: the ten as pictures, no words ' + JSON.stringify(a.tiles), a.open === 'lifeskills' && a.tiles.n === 10 && a.tiles.pics === 10 && a.tiles.words === 0, a.tiles);
    await shot(P, 'lifeskills');
    await click(P, '[data-onebro-skill="fishing"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('a skill opens its page', a.open === 'life' && a.life === 'fishing', a);
    await click(P, '[data-onebro-back]');
    await P.page.waitForTimeout(500);
    a = await look(P);
    rec.ok('back: the ten', a.open === 'lifeskills', a.open);
    await click(P, '[data-onebro-back]');
    await P.page.waitForTimeout(500);
    a = await look(P);
    rec.ok('back again: the list', a.card === 'skills' && !a.open, a);
    await click(P, '[data-onebro-tab="info"]');
    await P.page.waitForTimeout(600);
    a = await look(P);
    rec.ok('the pill\'s Info: the bro again', a.card === 'info' && a.square >= 125 && a.figSize === Math.floor(a.square * .90), a);
    /* v2.3.7245: a tap on the number itself reaches the same Points shortcut. */
    const badge = await P.page.locator('[data-onebro-chip="bow"] [data-onebro-lvtag]').boundingBox();
    await P.page.touchscreen.tap(badge.x + badge.width / 2, badge.y + badge.height / 2);
    await visible(P, '[data-point-training] [data-bro-popup-close="Build"]');
    rec.ok('Tapping the Bow badge opens Bow points', await P.page.locator('[data-point-tab="bow"][aria-pressed=true]').count() === 1);
    await click(P, '[data-bro-popup-close="Build"]');
    await visible(P, '[data-onebro-levels] [data-onebro-chip="bow"]');
    rec.ok('closing Points returns to Info', (await look(P)).card === 'info');

    /* v2.3.7245: a small phone used to stack the entire card below the screen. */
    await P.page.setViewportSize({ width: 320, height: 568 });
    await P.page.waitForFunction(() => {
      const r = document.querySelector('[data-onebro-levels]')?.getBoundingClientRect();
      return r && r.width < 110 && r.bottom <= innerHeight;
    }, null, { timeout: 20000 });
    const narrow = await look(P);
    rec.ok('320 px: all three levels visible, clear of their art and tappable, no line (' + sizes(narrow) + ')',
      flatOk(narrow, 11), { levels: narrow.levels, seps: narrow.seps });
    await shotCard(P, 'after-320');

    /* v2.3.7281: the same phone on its side -- the default left panel (mp-sidepanels' card), its line over the
       weapons gone and its room theirs -- then a tablet's 820 x 1180 */
    await P.page.setViewportSize({ width: 844, height: 390 });
    await P.page.waitForTimeout(1800);
    await H.unfoldBand(P).catch(() => {});
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
    await P.page.waitForSelector('[data-onebro-show="side"] [data-onebro-levels]', { timeout: 20000 }).catch(() => null);
    await P.page.waitForTimeout(1200);
    const side = await look(P);
    rec.ok('sideways 844 x 390, the left panel: no line over or between the three, each lying level, its number 15 px or more clear of the art (' + sizes(side) + ') ' + JSON.stringify(side.seps),
      flatOk(side, 15), { levels: side.levels, seps: side.seps });
    await shotCard(P, 'after-sideways');
    await P.page.setViewportSize({ width: 820, height: 1180 });
    await P.page.waitForTimeout(1800);
    await H.unfoldBand(P).catch(() => {});
    await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
    await P.page.waitForSelector('[data-onebro-show="info"] [data-onebro-levels]', { timeout: 20000 }).catch(() => null);
    await P.page.waitForTimeout(1200);
    const tab = await look(P);
    rec.ok('tablet 820 x 1180: no line, each lying level, its number 17 px or more clear of the art (' + sizes(tab) + ')',
      flatOk(tab, 17), { levels: tab.levels, seps: tab.seps });
    await shotCard(P, 'after-tablet');
  } finally { await P.ctx?.close?.().catch(() => {}); }

  /* ── 2. sideways ── */
  /* v2.3.7117: the short band's card, as the side panels leave it (`?sidepanels=0`; a phone too narrow for them
     draws it too): mp-sidepanels plays the default */
  const Q = await H.newPlayer(browser, { name: 'Broshowside', wsPort, webPort, world: 'wheel', viewport: { width: 844, height: 390 }, touch: true, lookDefault: true, query: 'sidepanels=0' });
  try {
    if (!(await inWorld(Q, rec, 'sideways'))) return;
    /* the same weapons as upright: a new bro with none has a sheet of noughts, and the card draws no three for it */
    await wearSome(Q, wsPort);
    await holdSlot(Q, 'melee');
    await H.unfoldBand(Q);
    await Q.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
    await Q.page.waitForTimeout(1500);
    let a = await look(Q);
    /* v2.3.7281: lying level, no lines, the numbers clear of the art (broShowFlat) */
    rec.ok('sideways band: Info is the pill, the bro and the three weapons inside the card lying level, no line, their numbers clear of the art, no heading (' + sizes(a) + ')',
      a.card === 'info' && a.pill && !a.head && flatOk(a, 11), { levels: a.levels, seps: a.seps });
    await shotCard(Q, 'after-sideways-band');
    let sq = await sheetOf(Q);
    for (let t = 0; t < 8000 && !agrees(sq); t += 400) { await Q.page.waitForTimeout(400); sq = await sheetOf(Q); }
    rec.ok(`sideways: ELO ${sq.elo}, ATK ${sq.atk}, DEF ${sq.def} a row over the weapons, the worker's`, agrees(sq), sq);
    await shot(Q, 'sideways-info');
    await click(Q, '[data-onebro-tab="skills"]');
    await Q.page.waitForTimeout(800);
    a = await look(Q);
    rec.ok('sideways: Skills is the five as squares inside the card ' + JSON.stringify(a.doors),
      a.list === 'strip' && a.doors.length === 5 && a.doors.every((d) => d.inside && d.pic), a.doors);
    await shot(Q, 'sideways-skills');
    await click(Q, '[data-onebro-door="life"]');
    await Q.page.waitForTimeout(800);
    a = await look(Q);
    rec.ok('sideways: Life skills opens the ten', a.open === 'lifeskills' && a.tiles.n === 10, a.tiles);
    await click(Q, '[data-onebro-back]');
    await Q.page.waitForTimeout(500);
    a = await look(Q);
    rec.ok('sideways: back to the five', a.card === 'skills' && !a.open && a.doors.length === 5, a);
  } finally { await Q.ctx?.close?.().catch(() => {}); }

  /* ── 3. v2.3.7281: a computer playing wide (1440 x 900, then a laptop's 1366 x 768) ── */
  const D = await H.newPlayer(browser, { name: 'Broshowdesk', wsPort, webPort, world: 'wheel', viewport: { width: 1440, height: 900 }, wide: true, lookDefault: true });
  try {
    if (!(await inWorld(D, rec, 'computer'))) return;
    await wearSome(D, wsPort);
    await setLevels(D, wsPort);
    await holdSlot(D, 'melee');
    for (const [w, h, name] of [[1440, 900, 'desktop'], [1366, 768, 'laptop']]) {
      await D.page.setViewportSize({ width: w, height: h });
      await D.page.waitForTimeout(1500);
      await H.unfoldBand(D).catch(() => {});
      await D.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
      await D.page.waitForSelector('[data-onebro-levels] [data-onebro-chip]', { timeout: 20000 }).catch(() => null);
      await D.page.waitForTimeout(1200);
      const a = await look(D);
      rec.ok(`${name} ${w} x ${h}: no line, each weapon lying level, its number 17 px or more clear of the art (${sizes(a)})`,
        flatOk(a, 17) && a.levels.map((x) => x.words).join(',') === '12,100,1', { levels: a.levels, seps: a.seps });
      await shotCard(D, 'after-' + name);
    }
  } finally { await D.ctx?.close?.().catch(() => {}); }

  /* ── 4. v2.3.7281: BEFORE, #2669 as it was (`?flatlevels=0`): the pictures for the owner, and the switch ── */
  const B = await H.newPlayer(browser, { name: 'Broshowold', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true, query: 'flatlevels=0' });
  try {
    if (!(await inWorld(B, rec, 'before (?flatlevels=0)'))) return;
    await wearSome(B, wsPort);
    await setLevels(B, wsPort);
    await holdSlot(B, 'melee');
    await H.unfoldBand(B);
    await B.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
    await B.page.waitForSelector('[data-onebro-levels] [data-onebro-chip]', { timeout: 20000 }).catch(() => null);
    await B.page.waitForTimeout(1500);
    const a = await look(B);
    rec.ok('?flatlevels=0: #2669 again, its square pictures with corner badges and the lines between (' + sizes(a) + ')',
      !!a.seps && a.seps.flat == null && a.seps.lines === 2 && a.levels.length === 3 && a.levels.every((x) => x.pic && x.overlay && x.fits), { levels: a.levels, seps: a.seps });
    await shotCard(B, 'before-upright');
    await B.page.setViewportSize({ width: 844, height: 390 });
    await B.page.waitForTimeout(1800);
    await H.unfoldBand(B).catch(() => {});
    await B.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
    await B.page.waitForSelector('[data-onebro-show="side"] [data-onebro-levels]', { timeout: 20000 }).catch(() => null);
    await B.page.waitForTimeout(1200);
    await shotCard(B, 'before-sideways');
    await B.page.setViewportSize({ width: 820, height: 1180 });
    await B.page.waitForTimeout(1800);
    await H.unfoldBand(B).catch(() => {});
    await B.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
    await B.page.waitForTimeout(2000);
    await shotCard(B, 'before-tablet');
  } finally { await B.ctx?.close?.().catch(() => {}); }
}
