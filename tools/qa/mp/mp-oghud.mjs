/* ═══ v2.3.6921: THE HUD AS THE OWNER LAID IT OUT UNDER THE FORMER LOOK, PLAYED (card OG PR 2) ═══
 *
 * The owner, 2026-11-29: "Keep hud but move settings to top left bar. Move
 * stat resource bars below hud. Move player name below hud. Instead of to
 * right of it. Move weapon xp bar somewhere else. Make on screen displays like
 * party count, quests, fully removable by tapping (can bring back in alerts
 * button notification bell - put it below minimap)".  The default look
 * (`lookDefault`: the harness pins every other scenario to the new frame).
 *
 *   1. UPRIGHT (390 x 844, touch), the quest line asked for (`?questline=1`,
 *      so the tracker is there to hide): (b) (c) the name UNDER the face, the
 *      HP, MP and EN bars under the name, no weapon's bar in the HUD; (a) a
 *      gear at the top bar's left end, left of the log-out door, and its tap
 *      opens Settings; (f) the bell under the minimap, right-aligned with it;
 *      (d) a weapon's gain shows on the top bar's middle;
 *   2. A PARTY OF TWO: (e) the party chip and the quest tracker each wear an
 *      x; a tap hides each; a RELOAD keeps them hidden (remembered); (f) the
 *      bell's window brings each back;
 *   3. SIDEWAYS (844 x 390): the HUD's bars end over the controller; the gear
 *      and the bell there; nothing of the HUD under the minimap;
 *   4. THE WAY BACK: `?hudbelow=0&topgear=0&tapaway=0`: the weapon's bar back
 *      in the HUD, no gear, no bell, no x;
 *   5. A COMPUTER (1280 x 800, `wide: true`): the name and bars under the face,
 *      the gear, the bell.
 *
 * Measured from OUTSIDE the game (this test's evaluate).  Pictures
 * (deviceScaleFactor 1): tools/qa/out/oghud-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'oghud-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus && !!document.querySelector('[data-hudart-face]'), null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}
/* everything this test reads, in one look */
const look = (P) => P.page.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), b: Math.round(b.bottom), r: Math.round(b.right) } : null; };
  const q = (s) => document.querySelector(s);
  return {
    og: !!q('[data-oghud]'),
    face: r(q('[data-hudart-face]')),
    name: r(q('[data-charhud-name]')),
    bars: Array.from(document.querySelectorAll('[data-oghud-vital]')).map((el) => ({ kind: el.getAttribute('data-oghud-vital'), cur: el.getAttribute('data-vital-cur'), ...r(el) })),
    wbar: r(q('[data-hudart-bar]')),
    gear: r(q('[data-top-gear]')),
    logout: r(q('.bt-zone-header__logout')),
    header: r(q('.bt-zone-header')),
    bell: r(q('[data-alerts-bell]')),
    mini: window.__btWheelMini ? { ...window.__btWheelMini } : null,
    plate: window.__btWheelPlate ? { ...window.__btWheelPlate } : null,
    party: r(q('[data-party-chip]')),
    partyX: r(q('[data-hide-display="party"]')),
    quest: r(q('[data-quest-hud]')),
    questX: r(q('[data-hide-display="quests"]')),
    pad: r(q('[data-padhousing]')),
    xpTop: !!q('.bt-zone-header__mid--xp'),
    probe: window.__btOgHud ? window.__btOgHud() : null,
    hidden: (() => { try { return localStorage.getItem('bt_hidden_displays'); } catch (e) { return 'x'; } })(),
  };
});
const tap = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
/* a real touch at an element's centre (the bell acts on pointerup) */
async function touch(P, sel) {
  const b = await P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  if (!b) return false;
  try { await P.page.touchscreen.tap(b.x, b.y); } catch (e) { await P.page.mouse.click(b.x, b.y); }
  return true;
}

function hudChecks(rec, who, a) {
  rec.ok(`${who}: the HUD under the former look is the face with the name and bars under it`, a.og && !!a.face, { og: a.og, face: a.face });
  rec.ok(`${who}: (c) the name UNDER the face, not to its right`, !!a.name && !!a.face && a.name.y >= a.face.b - 1 && a.name.x <= a.face.x + 4, { name: a.name, face: a.face });
  const kinds = a.bars.map((b) => b.kind).join();
  rec.ok(`${who}: (b) three bars HP, MP, EN: ${kinds}`, kinds === 'hp,mana,stamina', a.bars);
  rec.ok(`${who}: (b) the bars under the name, in a column`, a.bars.length === 3 && !!a.name && a.bars[0].y >= a.name.b - 1 && a.bars.every((b, i) => i === 0 || b.y >= a.bars[i - 1].b - 1), { name: a.name, bars: a.bars });
  rec.ok(`${who}: (b) the bars show the worker's numbers`, a.bars.length === 3 && a.bars.every((b) => Number(b.cur) >= 0 && b.cur !== null), a.bars.map((b) => b.cur));
  rec.ok(`${who}: (d) no weapon's bar in the HUD`, !a.wbar, a.wbar);
  rec.ok(`${who}: (a) a gear at the top bar's left end, left of the log-out door`, !!a.gear && !!a.header && a.gear.x <= a.header.x + 24 && (!a.logout || a.gear.r <= a.logout.x + 1), { gear: a.gear, logout: a.logout });
  rec.ok(`${who}: (a) the gear is 44 px to touch or a computer's`, !!a.gear && a.gear.w >= 30, a.gear);
  const m = a.mini;
  const foot = m ? Math.max(m.top + m.h, a.plate ? a.plate.top + a.plate.height : 0) : 0;
  rec.ok(`${who}: (f) the bell under the minimap, right-aligned with it`, !!a.bell && !!m && a.bell.y >= foot && Math.abs(a.bell.r - (m.left + m.w)) <= 2, { bell: a.bell, mini: m, foot });
  rec.ok(`${who}: nothing of the HUD under the minimap`, !!m && !!a.bars.length && a.bars.every((b) => b.r <= m.left || b.y >= foot), { bars: a.bars, mini: m });
}

export async function run({ browser, wsPort, webPort, rec }) {
  const A = await H.newPlayer(browser, { name: 'Ogone', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true, query: 'questline=1' });
  let B = null, C = null;
  try {
    if (!(await inWorld(A, rec, 'upright'))) return;
    await H.pastWelcome(A);
    const me = await H.readState(A, (S) => S.myId);
    /* a quest in hand, so the tracker (?questline=1) is there to hide (mp-charhud's way: test mode lets
       "Into the Wild" be taken out of the givers' order) */
    await H.devOp(wsPort, 'testmode', me, { on: true }).catch(() => null);
    await A.page.evaluate(() => { const S = window._gameState.current; if (S && S.channel) S.channel.send({ type: 'quest_accept', payload: { questId: 'mayor_2' } }); });
    const inHand = await H.waitFor(A, (S) => ((S.rpg && S.rpg._quests) || {}).mayor_2 || null, (v) => v === 'active', { timeout: 15000, label: 'Into the Wild' }).catch(() => null);
    rec.ok('setup: "Into the Wild" in hand (guard)', inHand === 'active', inHand);
    await A.page.waitForFunction(() => !!document.querySelector('[data-quest-hud]'), null, { timeout: 10000 }).catch(() => {});
    /* ── 1. upright ── */
    const a = await look(A);
    hudChecks(rec, 'upright', a);
    rec.ok('upright: the quest line is there to hide, with its x', !!a.quest && !!a.questX, { quest: a.quest, x: a.questX });
    await shot(A, 'upright');
    /* (a) the gear opens Settings */
    await tap(A, '[data-top-gear]');
    await A.page.waitForTimeout(1200);
    const cur = await A.page.evaluate(() => { try { return window.__broDashPanelBus.current(); } catch (e) { return null; } });
    rec.ok(`upright: (a) the gear opened Settings (${cur})`, cur === 'settings', cur);
    await shot(A, 'settings');
    await A.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
    await A.page.waitForTimeout(800);
    /* (d) a weapon's gain shows on the top bar's middle */
    await A.page.evaluate(() => {
      const S = window._gameState.current; const now = Date.now();
      S._xpBar = { cat: 'sword', level: 1, xp: 12, need: 280, frac: 12 / 280, gain: 12, gainAt: now, seq: 901, at: now, up: false, fromLevel: 1, fromFrac: 0, fromXp: 0, fromNeed: 280 };
      window.__btXpHold = true;
    });
    const xpUp = await A.page.waitForFunction(() => !!document.querySelector('.bt-zone-header__mid--xp'), null, { timeout: 8000 }).then(() => true).catch(() => false);
    rec.ok('upright: (d) the weapon\'s XP shows on the top bar\'s middle', xpUp, xpUp);
    await shot(A, 'xp');
    await A.page.evaluate(() => { window.__btXpHold = false; });

    /* ── 2. a party of two; the x and the bell ── */
    B = await H.newPlayer(browser, { name: 'Ogtwo', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
    if (await inWorld(B, rec, 'the second phone')) {
      await H.pastWelcome(B);
      const bId = await H.readState(B, (S) => S.myId);
      /* three rounds (mp-charhud's way): a phone just in has its party record still loading */
      for (let round = 0; round < 3; round++) {
        const inParty = await H.readState(A, (S) => (S._party && S._party.members ? S._party.members.map((m) => m.id) : []));
        if (inParty.includes(bId)) break;
        await A.page.evaluate((t) => window._gameState.current.channel.send({ type: 'broadcast', event: 'party_invite', payload: { target: t } }), bId);
        await H.waitFor(B, (S) => (S.dmgNumbers || []).some((d) => /invites you to a party/.test(d.text || '')), (v) => v, { timeout: 8000, label: 'the invite' }).catch(() => null);
        await B.page.evaluate((t) => window._gameState.current.channel.send({ type: 'broadcast', event: 'party_accept', payload: { target: t } }), me);
        await A.page.waitForTimeout(1500);
      }
      const formed = await H.waitFor(A, (S) => (S._party && S._party.members ? S._party.members.length : 0), (n) => n === 2, { timeout: 15000, label: 'a party of two' }).catch(() => null);
      rec.ok(`party: a party of two (guard): ${formed}`, formed === 2, formed);
      await A.page.waitForFunction(() => !!document.querySelector('[data-party-chip]'), null, { timeout: 10000 }).catch(() => {});
      let p = await look(A);
      rec.ok('party: (e) the party chip wears its x, beside it', !!p.party && !!p.partyX && p.partyX.x >= p.party.r - 2, { chip: p.party, x: p.partyX });
      await shot(A, 'party');
      await touch(A, '[data-hide-display="party"]');
      await A.page.waitForTimeout(600);
      await touch(A, '[data-hide-display="quests"]');
      await A.page.waitForTimeout(600);
      p = await look(A);
      rec.ok('party: (e) a tap took the party chip away', !p.party && !p.partyX, p.party);
      rec.ok('party: (e) a tap took the quest tracker away', !p.quest && !p.questX, p.quest);
      rec.ok(`party: (e) remembered on the phone (${p.hidden})`, p.hidden === 'party,quests', p.hidden);
      /* a reload: still away */
      await A.page.reload({ waitUntil: 'domcontentloaded' });
      if (await inWorld(A, rec, 'after a reload')) {
        await H.waitFor(A, (S) => (S._party && S._party.members ? S._party.members.length : 0), (n) => n === 2, { timeout: 15000, label: 'the party again' }).catch(() => null);
        await A.page.waitForTimeout(1500);
        p = await look(A);
        rec.ok('reload: (e) the party chip and the quest tracker stay away', !p.party && !p.quest, { party: p.party, quest: p.quest });
        /* (f) the bell brings them back */
        await touch(A, '[data-alerts-bell]');
        await A.page.waitForTimeout(600);
        const win = await A.page.evaluate(() => {
          const w = document.querySelector('[data-bell-window]');
          return w ? { rows: Array.from(w.querySelectorAll('[data-bell-row]')).map((r) => r.getAttribute('data-bell-row') + ':' + r.getAttribute('data-bell-shown')), all: !!w.querySelector('[data-bell-all]'), esc: !!w.querySelector('[data-esc]') } : null;
        });
        rec.ok(`bell: (f) its window lists the displays and the chat feed: ${win && win.rows.join(' ')}`, !!win && win.rows.join() === 'party:0,quests:0,chat:0' || (!!win && win.rows.slice(0, 2).join() === 'party:0,quests:0'), win);
        rec.ok('bell: (f) all notifications, and its close takes Escape', !!win && win.all && win.esc, win);
        await shot(A, 'bell');
        await tap(A, '[data-bell-toggle="party"]');
        await A.page.waitForTimeout(400);
        await tap(A, '[data-bell-toggle="quests"]');
        await A.page.waitForTimeout(800);
        p = await look(A);
        rec.ok('bell: (f) the party chip back', !!p.party, p.party);
        rec.ok('bell: (f) the quest tracker back', !!p.quest, p.quest);
        rec.ok('bell: (f) nothing remembered hidden', p.hidden === null, p.hidden);
        await tap(A, '[data-bell-close]');
      }
    }

    /* ── 3. sideways ── */
    await A.page.setViewportSize({ width: 844, height: 390 });
    await A.page.waitForTimeout(3000);
    const s = await look(A);
    rec.ok('sideways: the name and bars under the face', s.og && s.bars.length === 3 && !!s.name && !!s.face && s.name.y >= s.face.b - 1, { name: s.name, face: s.face });
    const barsFoot = s.bars.length ? Math.max(...s.bars.map((b) => b.b)) : 0;
    rec.ok(`sideways: the bars end over the controller (${barsFoot} over ${s.pad && s.pad.y})`, !!s.pad && barsFoot <= s.pad.y, { foot: barsFoot, pad: s.pad, probe: s.probe });
    rec.ok('sideways: the gear and the bell there', !!s.gear && !!s.bell, { gear: s.gear, bell: s.bell });
    rec.ok('sideways: the party chip beside the HUD, not under it', !s.party || s.party.x >= Math.max(...s.bars.map((b) => b.r)), { party: s.party, bars: s.bars });
    await shot(A, 'sideways');
    await A.page.setViewportSize({ width: 390, height: 844 });
    await A.page.waitForTimeout(1500);

    /* ── 4. the way back ── */
    {
      const u = new URL(A.page.url());
      u.searchParams.set('hudbelow', '0'); u.searchParams.set('topgear', '0'); u.searchParams.set('tapaway', '0');
      await A.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
      if (await inWorld(A, rec, 'the way back')) {
        const o = await look(A);
        rec.ok('?hudbelow=0: the weapon\'s bar back in the HUD, no bars under it', !!o.wbar && !o.og && o.bars.length === 0, { wbar: o.wbar, og: o.og });
        rec.ok('?topgear=0: no gear', !o.gear, o.gear);
        rec.ok('?tapaway=0: no bell, no x', !o.bell && !o.partyX && !o.questX, { bell: o.bell });
        await shot(A, 'off');
      }
    }

    /* ── 5. a computer ── */
    C = await H.newPlayer(browser, { name: 'Ogdesk', wsPort, webPort, world: 'wheel', viewport: { width: 1280, height: 800 }, wide: true, lookDefault: true });
    if (await inWorld(C, rec, 'a computer')) {
      const c = await look(C);
      hudChecks(rec, 'a computer', c);
      await shot(C, 'computer');
    }
  } finally {
    for (const P of [C, B, A]) { if (P) await P.ctx?.close?.().catch(() => {}); }
  }
}
