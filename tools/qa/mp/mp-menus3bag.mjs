/* ═══ v2.3.6861: BRO · BAG IN THE NEW PANEL, PLAYED (card MN step 4) ═══
 *
 * The owner's Bag (docs/design/menus3/; the card's step "Bro · Bag"): the Bro
 * button opens the new panel on the Bag, always; its rail and grid are the
 * game's real bag, spare weapons and spare armour; a tile opens the one Item
 * page with the game's actions; Equip is two taps from the closed bag; Gear
 * is a tab of the rail (nine slots and the pet out); a slot's page lists
 * what fits with a direct Equip; a pet opens its page; Back goes one page
 * and gives back the rail; the tap on the world that closes it is
 * swallowed (no walk, no swing).
 *
 *   1. UPRIGHT (390 x 844, touch), a character seeded on the worker (a weapon
 *      in hand and a spare, rare armour, fish, ore, a potion, a pet): Bro
 *      opens the panel on the Bag (All, its count the bag's own); the rail's
 *      seven, each 44+ tall; the grid four across, its tiles 44+; the fight
 *      controls hidden and the world's view moved up (the camera's aim, the
 *      bro above the panel); Armor's filter only armour; Pets not in All; a
 *      tile -> the Item page (its facts, Pin, Drop, the counter's actions
 *      greyed with where) -> Back to the grid on Armor; Equip two taps from
 *      the closed bag (Bro, the armour's tile... is three: the rail's place
 *      is the bag's own; from All: tile, Equip); Gear's nine slots and the
 *      pet row; a slot's page with its candidates' Equip; the Pets filter ->
 *      a pet's page with Take out; the world tap closes and is swallowed
 *      (the bro does not move);
 *   2. SIDEWAYS (844 x 390): the drawer 40% on the right; the fight controls
 *      NOT hidden, and the attack disc left of the drawer, uncovered;
 *   3. A COMPUTER (1280 x 800, `wide: true`): the drawer; the grid four or
 *      more across; Esc closes it; a click on the world that closes it is no
 *      swing.
 *
 * v2.3.6878 (the owner re-decided on their iPhone, 2026-11-29): Bro's tabs
 * Bag | Gear | Power | Skills (Gear its own tab: tapped as one); the row
 * the Bag's six short filters, the count said once under it; the grid three
 * across, the picture 48 with no dark box, no name cut (the bag's, and the
 * owner's own names set into a tile), a count in its tile's corner; the three
 * tiers (dock, tabs, filters) look different.
 *
 * Measured from OUTSIDE the game (this test's evaluate).  Pictures
 * (deviceScaleFactor 1): tools/qa/out/menus3bag-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

const box = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null; }, sel);
const boxes = (P, sel) => P.page.evaluate((s) => Array.from(document.querySelectorAll(s)).map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((r) => r.w > 0), sel);
const attrs = (P, sel, a) => P.page.evaluate(([s, n]) => Array.from(document.querySelectorAll(s)).map((el) => el.getAttribute(n)), [sel, a]);
const pstate = (P) => P.page.evaluate(() => { const s = window.__btMenus3.panelState(); const t = window.__btMenus3.top(); return { open: s.open, menu: s.menu, section: s.section, depth: s.nav ? s.nav.length : 0, page: t ? t.page : null, rail: t ? t.rail : null, arg: t ? t.arg : null }; });
const rpg = (P) => H.readState(P, (S) => { const r = S.rpg || {}; return { armor: r.armor ? (r.armor.name || 'worn') : null, stashArmor: (r.armorStash || []).filter(Boolean).length, legs: (r.legsStash || []).filter(Boolean).length, weapons: (r.weaponStash || []).filter(Boolean).length, inv: Object.keys(r.inventory || {}).length, pets: (S._petBook && S._petBook.list) ? S._petBook.list.length : -1, active: S._petBook ? S._petBook.active : null }; });

async function tap(P, sel, touch) {
  /* v2.3.7420 (card ACC PR 1): Account's Log out now sits under the Login Key card, so a control further down a page is scrolled to first */
  await P.page.evaluate((s) => { const el = document.querySelector(s); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }, sel).catch(() => {});
  await P.page.waitForTimeout(120);
  const b = await box(P, sel);
  if (!b) return false;
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  if (touch) await P.page.touchscreen.tap(x, y); else await P.page.mouse.click(x, y);
  await P.page.waitForTimeout(500);
  return true;
}
async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'menus3bag-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!(window.__btMenus3 && window.__btMenus3.on()), null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2000);
  return true;
}
/* the worker seeds the character (its own levers: the kit, a grant, the trapping lever's pet) */
async function seed(P, wsPort, rec, who) {
  const id = await H.readState(P, (S) => S.myId);
  await H.armWorker(P, wsPort, id, ['bow', 'staff']).catch(() => null);
  await H.devOp(wsPort, 'kit', id, { what: 'weapons' }).catch(() => null);
  await P.page.waitForTimeout(1200);
  await H.devOp(wsPort, 'kit', id, { what: 'weapons' }).catch(() => null);
  await P.page.waitForTimeout(1200);
  const r0 = await P.page.evaluate(() => !!(window._gameState.current.rpg || {}).weapon);
  if (!r0) { await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null); await P.page.waitForTimeout(1500); }
  await H.devOp(wsPort, 'kit', id, { what: 'armor', quality: 'rare' }).catch(() => null);
  await H.grant(wsPort, id, 'item', { invKey: 'fish_minnow', count: 2 }).catch(() => null);
  await H.grant(wsPort, id, 'item', { invKey: 'ore_copper_ore', count: 3 }).catch(() => null);
  await H.grant(wsPort, id, 'item', { invKey: 'manaShard', count: 2 }).catch(() => null);
  await H.devOp(wsPort, 'trapping', id, { pet: { home: 'frost', level: 3 } }).catch(() => null);
  await P.page.waitForTimeout(2500);
  const r = await rpg(P);
  rec.ok(`${who}: seeded (spare armour, a spare weapon, items, a pet)`, (r.stashArmor + r.legs) > 0 && r.inv >= 3, r);
  return r;
}
async function openBag(P, touch) {
  await tap(P, '[data-menus3-dock="bro"]', touch);
  await P.page.waitForTimeout(400);
  return pstate(P);
}

export async function run({ browser, wsPort, webPort, rec }) {
  /* ── 1. upright ── */
  const P = await H.newPlayer(browser, { name: 'Bagphone', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, query: 'menus3=1' });
  try {
    if (await inWorld(P, rec, 'upright')) {
      await seed(P, wsPort, rec, 'upright');
      const cam0 = await H.readState(P, (S) => ({ cy: S.camera.y, py: S.player.y }));
      let ps = await openBag(P, true);
      rec.ok('upright: Bro opens the new panel on the Bag (All)', ps.open && ps.section === 'bag' && ps.page === 'root' && (ps.rail == null || ps.rail === 'all'), ps);
      await P.page.waitForTimeout(1800);
      const cam1 = await H.readState(P, (S) => ({ cy: S.camera.y, py: S.player.y }));
      const moved = (cam1.cy - cam1.py) - (cam0.cy - cam0.py);
      rec.ok('upright: the world\'s view moved so the bro stands higher (the camera\'s aim, not its scale)', moved > 20, { cam0, cam1, moved });
      rec.ok('upright: the fight controls hidden while it is open', await P.page.evaluate(() => document.documentElement.classList.contains('bt-menus3-hide-ctl')), null);
      const rail = await attrs(P, '[data-m3-rail]', 'data-m3-rail');
      const railB = await boxes(P, '[data-m3-rail]');
      /* v2.3.6878 (the owner's look, 2026-11-29): Gear left the row for Bro's own tab; short words, no count in a filter */
      rec.ok('upright: the Bag\'s six filters, in order, no Gear, each 44+ tall', rail.join() === 'all,weapons,armor,consumables,materials,pets' && railB.every((b) => b.h >= 44), { rail, railB: railB.slice(0, 2) });
      const words = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-m3-rail]')).map((el) => el.textContent.trim()));
      rec.ok('upright: the filters\' short words, no count in one', words.join() === 'All,Weapons,Armor,Use,Mats,Pets', words);
      const tabs = await attrs(P, '[data-menus3-tab]', 'data-menus3-tab');
      const tabB = await boxes(P, '[data-menus3-tab]');
      const xB = await box(P, '[data-menus3-x]');
      rec.ok('upright: Bro\'s tabs Bag, Gear, Power, Skills and the X, each 44+ and on the screen', tabs.join() === 'bag,gear,power,skills' && tabB.length === 4 && tabB.every((b) => b.w >= 44 && b.h >= 44 && b.x >= 0 && b.x + b.w <= 390) && !!xB && xB.w >= 44 && xB.x + xB.w <= 390, { tabs, tabB, xB });
      const note = await P.page.evaluate(() => (document.querySelector('[data-m3-railnote]') || {}).textContent || '');
      const tiles = await boxes(P, '[data-m3-tile]');
      const cnt = await P.page.evaluate(() => Number((document.querySelector('[data-m3-grid]') || {}).getAttribute && document.querySelector('[data-m3-grid]').getAttribute('data-m3-grid')));
      rec.ok('upright: the bag\'s own count said once, quietly, under the row (no cap)', note.trim() === cnt + ' in your bag', { note, cnt });
      const rowY = tiles.length ? tiles[0].y : 0;
      const perRow = tiles.filter((t) => t.y === rowY).length;
      rec.ok('upright: the grid three across, its tiles 44+', perRow === Math.min(3, tiles.length) && tiles.every((t) => t.h >= 44 && t.w >= 44), { perRow, n: tiles.length, t0: tiles[0] });
      /* the tile: the picture 48 straight on it (no dark well), the name on two lines, the count in its corner */
      const look = await P.page.evaluate(() => {
        const t = document.querySelector('[data-m3-tile]');
        const art = t && t.querySelector('.m3-tile-art');
        const slot = art && art.querySelector('.u2-slot');
        const img = art && art.querySelector('img');
        const r = art ? art.getBoundingClientRect() : null;
        const cs = slot ? getComputedStyle(slot) : null;
        return { w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0, bg: cs ? cs.backgroundImage : null, shadow: cs ? cs.boxShadow : null, crisp: img ? getComputedStyle(img).imageRendering : null };
      });
      rec.ok('upright: the picture 48 straight on the tile, no dark box, crisp', look.w >= 44 && look.w <= 52 && look.bg === 'none' && look.shadow === 'none' && /pixelated|crisp/.test(String(look.crisp)), look);
      const counts = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-m3-count]')).map((c) => {
        const t = c.closest('[data-m3-tile]').getBoundingClientRect(), r = c.getBoundingClientRect(), a = c.closest('[data-m3-tile]').querySelector('.m3-tile-art').getBoundingClientRect();
        return { right: Math.round(t.right - r.right), top: Math.round(r.top - t.top), overArt: r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top };
      }));
      rec.ok('upright: a count sits in its tile\'s top-right corner, off the picture', counts.length > 0 && counts.every((c) => c.right <= 8 && c.top <= 8 && !c.overArt), counts.slice(0, 4));
      const cut = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-m3-tile-name]')).filter((el) => el.scrollHeight > el.clientHeight + 1).map((el) => el.textContent));
      rec.ok('upright: no name in the bag is cut (two lines hold each)', cut.length === 0, cut);
      /* the owner's own bag's names (their picture, 2026-11-29), set into a tile of the real page and measured */
      const OWNER = ['Albino Minnow', 'Raw Water Gem', 'Raw Venom Gem', 'Raw Frost Gem', 'Fire Goblin Remains', 'Snowman Remains', 'Slime Remains', 'Black Steel Ore', 'Black Steel Bars', 'Black Steel Greaves', 'Woodcutting Axe', 'Mining Pickaxe', 'Test Greatsword', 'Copper Ore', 'Fishing Pole', 'Pine Staff', 'Pine Log'];
      const ownerCut = await P.page.evaluate((names) => {
        const el = document.querySelector('[data-m3-tile-name]');
        if (!el) return ['(no tile)'];
        const was = el.textContent, out = [];
        for (const n of names) { el.textContent = n; if (el.scrollHeight > el.clientHeight + 1) out.push(n); }
        el.textContent = was;
        return out;
      }, OWNER);
      rec.ok('upright: none of the owner\'s bag\'s names is cut at 390 wide (' + OWNER.length + ' names)', ownerCut.length === 0, ownerCut);
      /* the three tiers look different: the dock's Bro lit, the chosen tab filled, the chosen filter flat */
      const tiers = await P.page.evaluate(() => {
        const bg = (el) => (el ? getComputedStyle(el).backgroundImage + '|' + getComputedStyle(el).backgroundColor : null);
        const on = document.querySelector('[data-menus3-tab="bag"]'), off = document.querySelector('[data-menus3-tab="power"]');
        const f = document.querySelector('[data-m3-rail="all"]');
        return { dock: !!document.querySelector('[data-menus3-dock="bro"][data-menus3-dock-on]'), tabOn: bg(on), tabOff: bg(off), tabColor: on ? getComputedStyle(on).color : null, filterBorder: f ? getComputedStyle(f).borderTopWidth : null, filterRadius: f ? getComputedStyle(f).borderTopLeftRadius : null };
      });
      rec.ok('upright: three tiers: the dock\'s Bro lit, the Bag tab filled (dark words), the filter flat', tiers.dock && tiers.tabOn !== tiers.tabOff && tiers.tabColor === 'rgb(20, 29, 34)' && tiers.filterBorder === '0px' && tiers.filterRadius === '0px', tiers);
      const kindsAll = await attrs(P, '[data-m3-tile]', 'data-m3-kind');
      rec.ok('upright: All holds no pet', !(await box(P, '[data-m3-grid] [data-m3-pet]')), kindsAll);
      await shot(P, 'upright-bag');

      /* Armor's filter, a tile, the Item page, Back */
      await tap(P, '[data-m3-rail="armor"]', true);
      const kinds = await attrs(P, '[data-m3-tile]', 'data-m3-kind');
      rec.ok('upright: Armor shows only armour', kinds.length > 0 && kinds.every((k) => ['chest', 'legs', 'cape', 'shield', 'amulet'].includes(k)), kinds);
      const firstArm = (await attrs(P, '[data-m3-tile]', 'data-m3-tile'))[0];
      await tap(P, `[data-m3-tile="${firstArm}"]`, true);
      ps = await pstate(P);
      const acts = (await attrs(P, '[data-m3-act]', 'data-m3-act'));
      rec.ok('upright: a tile opens the Item page, Back in the header', ps.page === 'item' && ps.arg === firstArm && !!(await box(P, '[data-menus3-back]')), { ps, acts });
      rec.ok('upright: the Item page has its facts and the game\'s actions (Equip, Pin, Drop or Reveal)', !!(await box(P, '[data-m3-item-name]')) && acts.includes('lock') && (acts.includes('equip') || acts.includes('reveal')), acts);
      const counters = await attrs(P, '[data-m3-counter]', 'data-m3-counter');
      rec.ok('LISTED upright: the counter actions shown greyed with where: ' + counters.join(' '), true, null);
      await shot(P, 'upright-item');
      await tap(P, '[data-m3-act="lock"]', true);
      const pinned = await P.page.evaluate(() => (document.querySelector('[data-m3-act="lock"]') || {}).textContent || '');
      rec.ok('upright: Pin on the Item page pins (its word turns to Unpin)', /Unpin/.test(pinned), pinned);
      await tap(P, '[data-m3-act="lock"]', true);
      await tap(P, '[data-menus3-back]', true);
      ps = await pstate(P);
      rec.ok('upright: Back goes one page, to the grid, Armor still lit', ps.page === 'root' && ps.rail === 'armor' && !(await box(P, '[data-menus3-back]')), ps);

      /* Equip: two taps from the closed bag (the X; Bro; the tile; Equip -- the tile and Equip are the two) */
      await tap(P, '[data-menus3-x]', true);
      ps = await openBag(P, true);
      rec.ok('upright: Bro opens on All again, never where it was left', ps.page === 'root' && (ps.rail == null || ps.rail === 'all'), ps);
      const before = await rpg(P);
      const allTiles = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-m3-tile]')).map((el) => ({ id: el.getAttribute('data-m3-tile'), k: el.getAttribute('data-m3-kind') })));
      const arm = allTiles.find((t) => t.k === 'chest' || t.k === 'legs');
      if (arm) {
        await tap(P, `[data-m3-tile="${arm.id}"]`, true);
        const lead = await P.page.evaluate(() => (document.querySelector('[data-m3-lead]') || {}).getAttribute ? document.querySelector('[data-m3-lead]').getAttribute('data-m3-lead') : null);
        await tap(P, `[data-m3-lead] [data-m3-act]`, true);
        await P.page.waitForTimeout(2500);
        const after = await rpg(P);
        rec.ok(`upright: Equip (or Reveal) in two taps from the bag (${lead}): the worker moved the piece`, (lead === 'equip' || lead === 'reveal') && (after.stashArmor + after.legs !== before.stashArmor + before.legs || after.armor !== before.armor), { lead, before, after });
      } else rec.ok('upright: an armour tile in All', false, allTiles.slice(0, 6));

      /* Gear: nine slots and the pet row; a slot's page */
      ps = await pstate(P);
      if (ps.page !== 'root') await tap(P, '[data-menus3-back]', true);
      await tap(P, '[data-menus3-tab="gear"]', true);   /* v2.3.6878: Bro's own tab (was the Bag's rail) */
      ps = await pstate(P);
      rec.ok('upright: the Gear tab opens Bro\'s Gear', ps.open && ps.menu === 'bro' && ps.section === 'gear' && ps.page === 'root', ps);
      const slots = await attrs(P, '[data-m3-slot]', 'data-m3-slot');
      const slotB = await boxes(P, '[data-m3-slot]');
      rec.ok('upright: Gear\'s nine slots, 44+, and the pet row', slots.join() === 'sword,bow,staff,chest,legs,cape,shield,amulet,gem' && slotB.every((b) => b.h >= 44) && !!(await box(P, '[data-m3-petrow]')), slots);
      /* the lines each name needs, counted on an unclamped copy of the same width (the clamped box's own
         scrollHeight reads one px over in a flex column even for "Empty") */
      const slotCut = await P.page.evaluate(() => Array.from(document.querySelectorAll('.m3-slot-name')).filter((el) => {
        const c = el.cloneNode(true);
        c.style.cssText = 'display:block;-webkit-line-clamp:unset;line-clamp:none;position:absolute;visibility:hidden;white-space:normal;width:' + el.getBoundingClientRect().width + 'px';
        el.parentNode.appendChild(c);
        const lines = c.scrollHeight / parseFloat(getComputedStyle(el).lineHeight);
        c.remove();
        el.__l = { t: el.textContent, lines: Math.round(lines * 100) / 100 };
        return lines > 2.5;   /* two lines read about 2.1 (the box rounds up a px), three about 3.1 */
      }).map((el) => el.__l));
      rec.ok('upright: no worn piece\'s name is cut (two lines)', slotCut.length === 0, slotCut);
      await shot(P, 'upright-gear');
      await tap(P, '[data-m3-slot="sword"]', true);
      ps = await pstate(P);
      const cands = await attrs(P, '[data-m3-cand]', 'data-m3-cand');
      const eqs = await boxes(P, '[data-m3-equip]');
      rec.ok('upright: a slot opens its page: what is worn, and the candidates each with Equip', ps.page === 'slot' && ps.arg === 'sword' && !!(await box(P, '[data-m3-wornrow="sword"]')) && (cands.length === 0 || eqs.length === cands.length), { ps, cands, eqs: eqs.length });
      await shot(P, 'upright-slot');
      await tap(P, '[data-menus3-back]', true);
      ps = await pstate(P);
      rec.ok('upright: Back from the slot to Gear', ps.page === 'root' && ps.section === 'gear', ps);
      await tap(P, '[data-menus3-tab="bag"]', true);

      /* Pets: a pet opens its page (today's, with Take out) */
      /* the rail's last place sits past the screen's edge: the rail scrolls it in, as a thumb would */
      await P.page.evaluate(() => { const el = document.querySelector('[data-m3-rail="pets"]'); if (el) el.scrollIntoView({ inline: 'end', block: 'nearest' }); });
      await P.page.waitForTimeout(400);
      await tap(P, '[data-m3-rail="pets"]', true);
      const pets = await attrs(P, '[data-m3-pet]', 'data-m3-pet');
      if (pets.length) {
        await tap(P, `[data-m3-pet="${pets[0]}"]`, true);
        ps = await pstate(P);
        const petActs = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-m3-petpage] button')).map((b) => b.textContent.trim()).filter(Boolean));
        rec.ok('upright: a pet opens its page (take out or put away, rename, release)', ps.page === 'pet' && petActs.some((t) => /Take out|Put away/i.test(t)) && petActs.some((t) => /Rename/i.test(t)), { ps, petActs });
        await shot(P, 'upright-pet');
        await tap(P, '[data-menus3-back]', true);
      } else rec.ok('upright: the seeded pet is listed', false, await rpg(P));

      /* v2.3.6878 (the owner, 03:00 UTC 11-29: "Yes", Log out off the top bar into Settings): no door on the bar;
         Settings · Account holds the game's own door (the same address, its confirm), 44+ tall */
      ps = await pstate(P);
      if (ps.open) await tap(P, '[data-menus3-x]', true);
      rec.ok('upright: the top bar has no Log out under the new menus', !(await box(P, '.bt-zone-header__logout')), null);
      /* two bros on the phone (mp-switchbro's fixture): Settings' door still logs out, never "Switch Bro" (sitting 77) */
      await P.page.evaluate(() => { try { const now = Date.now(); localStorage.setItem('bt_chars', JSON.stringify({ v: 1, list: [0, 1].map((i) => ({ phrase: 'bl-key-' + i, id: 'bp_bl' + i, name: 'Bro' + i, level: 3, at: now - i * 1000, looked: true })) })); } catch (e) { /* the check says */ } });
      const bros = await P.page.evaluate(() => { try { return (window.__btRoster.read() || []).length; } catch (e) { return -1; } });
      await P.page.evaluate(() => window.__btMenus3.go('hud.gear'));
      /* Settings is its own script, loaded when first opened: wait for its rail, then its Account page */
      await P.page.waitForSelector('[data-m3-srail="account"]', { timeout: 15000 }).catch(() => {});
      await tap(P, '[data-m3-srail="account"]', true);
      await P.page.waitForSelector('[data-account-door]', { timeout: 15000 }).catch(() => {});
      const door = await box(P, '[data-account-door]');
      rec.ok('upright: Settings \u00b7 Account holds Log out, 44+ tall', !!door && door.h >= 44, door);
      const doorKind = await P.page.evaluate(() => { const d = document.querySelector('[data-account-door]'); return d ? d.getAttribute('data-account-door') : null; });
      rec.ok('upright: ...a true Log out with ' + bros + ' bros on the phone (never Switch Bro)', bros >= 2 && doorKind === 'logout', { bros, doorKind });
      if (door) {
        await tap(P, '[data-account-door]', true);
        rec.ok('upright: ...and it asks first (its confirm, Log out\'s)', (await P.page.evaluate(() => { const c = document.querySelector('[data-account-confirm]'); return c ? c.getAttribute('data-account-confirm') : null; })) === 'logout', null);
        await shot(P, 'upright-logout');
        await P.page.evaluate(() => { const c = document.querySelector('[data-account-confirm]'); if (c) c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
        await P.page.waitForTimeout(400);
      }
      await tap(P, '[data-menus3-x]', true);
      await openBag(P, true);

      /* the world's tap closes, swallowed: the bro does not walk */
      const at = await P.page.evaluate(() => { const x = 195, y = 200; const el = document.elementFromPoint(x, y); return { x, y, tag: el ? el.tagName : null }; });
      const p0 = await H.readState(P, (S) => ({ x: Math.round(S.player.x), y: Math.round(S.player.y), sw: S._swingCount || 0 }));
      if (at.tag === 'CANVAS') {
        await P.page.touchscreen.tap(at.x, at.y);
        await P.page.waitForTimeout(1500);
        const p1 = await H.readState(P, (S) => ({ x: Math.round(S.player.x), y: Math.round(S.player.y), sw: S._swingCount || 0 }));
        ps = await pstate(P);
        rec.ok('upright: a tap on the world closes the panel', !ps.open && (await P.page.evaluate(() => window.__btMenus3.why())) === 'world', ps);
        rec.ok('upright: ...and is swallowed (the bro did not move)', Math.abs(p1.x - p0.x) <= 2 && Math.abs(p1.y - p0.y) <= 2, { p0, p1 });
      } else rec.ok(`LISTED upright: the world tap not played: ${at.tag} at ${at.x},${at.y}`, true, null);

      /* v2.3.6878 (the gatekeeper's sitting 77): where the gear is not drawn (the farm), the bar keeps Log out */
      const until = async (fn, pred, ms) => { const t0 = Date.now(); let v = null; while (Date.now() - t0 < ms) { v = await fn().catch(() => null); if (v && pred(v)) return v; await P.page.waitForTimeout(400); } return null; };
      await P.page.evaluate(() => { try { window._uiPanels.building('farm'); } catch (e) { /* the check says */ } });
      const visit = await until(() => P.page.evaluate(() => { const b = document.querySelector('[data-farm-visit]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }), (v) => !!v, 8000);
      if (visit) await P.page.touchscreen.tap(visit.x, visit.y);
      const onFarm = await until(() => H.readState(P, (S) => ({ zone: S.currentZone, veil: !!document.querySelector('.bt-zone-loading') })), (v) => v.zone === 'farm_home' && !v.veil, 30000);
      await P.page.waitForTimeout(1200);
      const farmBar = { farm: !!onFarm, gear: !!(await box(P, '[data-menus3-gear]')), logout: !!(await box(P, '.bt-zone-header__logout')) };
      rec.ok('upright: on the farm (no gear) the top bar keeps Log out', farmBar.farm && !farmBar.gear && farmBar.logout, farmBar);
      await shot(P, 'upright-farm');
    }
  } finally { await P.page.context().close().catch(() => {}); }

  /* ── 2. sideways ── */
  const Q = await H.newPlayer(browser, { name: 'Bagside', wsPort, webPort, world: 'wheel', viewport: { width: 844, height: 390 }, touch: true, query: 'menus3=1' });
  try {
    if (await inWorld(Q, rec, 'sideways')) {
      const ps = await openBag(Q, true);
      const pb = await box(Q, '[data-menus3-panel="drawer"]');
      rec.ok('sideways: Bro opens the drawer, 40% wide on the right', ps.open && !!pb && Math.abs(pb.w - Math.round(844 * 0.4)) <= 3 && Math.abs(pb.x + pb.w - 844) <= 3, { ps, pb });
      rec.ok('sideways: the fight controls are not hidden', !(await Q.page.evaluate(() => document.documentElement.classList.contains('bt-menus3-hide-ctl'))), null);
      const disc = await Q.page.evaluate(() => { const el = document.querySelector('.bt-rjoy-zone'); if (!el) return null; const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const hit = document.elementFromPoint(cx, cy); return { x: Math.round(r.left), r: Math.round(r.right), vis: getComputedStyle(el).visibility, under: !!(hit && hit.closest && hit.closest('[data-menus3-panel]')), hit: hit ? (hit.getAttribute('data-joyzone') || hit.className || hit.tagName) : null }; });
      /* idle the disc is see-through and lets a tap fall to the right zone under it (TouchControls v2.3.2246): "uncovered" is no drawer over it */
      rec.ok('sideways: the attack disc stands left of the drawer, uncovered', !!disc && !!pb && disc.r <= pb.x + 2 && disc.vis !== 'hidden' && !disc.under, { disc, pb });
      const qt = await boxes(Q, '[data-menus3-tab]');
      rec.ok('sideways: Bro\'s four tabs fit the drawer, each 44+', qt.length === 4 && qt.every((b) => b.w >= 44 && b.h >= 44 && b.x >= pb.x - 1 && b.x + b.w <= 845), qt);
      await shot(Q, 'sideways-bag');
      await tap(Q, '[data-menus3-x]', true);
      const disc2 = await Q.page.evaluate(() => { const el = document.querySelector('.bt-rjoy-zone'); if (!el) return null; const r = el.getBoundingClientRect(); return Math.round(r.right); });
      rec.ok('sideways: shut, the disc is back at its place', disc2 != null && disc2 > 844 * 0.6, disc2);
    }
  } finally { await Q.page.context().close().catch(() => {}); }

  /* ── 3. a computer ── */
  const D = await H.newPlayer(browser, { name: 'Bagdesk', wsPort, webPort, world: 'wheel', viewport: { width: 1280, height: 800 }, wide: true, query: 'menus3=1' });
  try {
    if (await inWorld(D, rec, 'computer')) {
      const ps = await openBag(D, false);
      const pb = await box(D, '[data-menus3-panel="drawer"]');
      rec.ok('computer: Bro opens the drawer on the Bag', ps.open && ps.section === 'bag' && !!pb, { ps, pb });
      const tiles = await boxes(D, '[data-m3-tile]');
      const perRow = tiles.length ? tiles.filter((t) => t.y === tiles[0].y).length : 0;
      rec.ok('computer: the grid three or more across', tiles.length === 0 || perRow >= Math.min(3, tiles.length), { perRow, n: tiles.length });
      const dtabs = await attrs(D, '[data-menus3-tab]', 'data-menus3-tab');
      rec.ok('computer: Bro\'s tabs Bag, Gear, Power, Skills', dtabs.join() === 'bag,gear,power,skills', dtabs);
      await shot(D, 'computer-bag');
      /* a click on the world closes it, and is no swing */
      const sw0 = await H.readState(D, (S) => ({ a: S.isSwinging ? 1 : 0, t: S.swingTimer || 0 }));
      await D.page.mouse.click(300, 300);
      await D.page.waitForTimeout(800);
      const sw1 = await H.readState(D, (S) => ({ a: S.isSwinging ? 1 : 0, t: S.swingTimer || 0 }));
      const st = await pstate(D);
      rec.ok('computer: a click on the world closes it', !st.open, st);
      rec.ok('computer: ...and is no swing', sw1.t === sw0.t && !sw1.a, { sw0, sw1 });
      await openBag(D, false);
      await D.page.keyboard.press('Escape');
      await D.page.waitForTimeout(500);
      rec.ok('computer: Esc closes it', (await pstate(D)).open === false, null);
    }
  } finally { await D.page.context().close().catch(() => {}); }
}
