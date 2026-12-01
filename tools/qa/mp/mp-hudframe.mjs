/* ═══ v2.3.6930: NO TOP BAR; THE FRAMED HUD; YOUR NAME PLATE BACK (card OG, part 9) ═══
 *
 * The owner, 2026-12-01: "remove the whole top bar and move its controls into
 * More ... Use this for the player HUD and just fill the resource bars. Put
 * the player name and level back as the name plate below your character".
 * Plays the game's default (`lookDefault`: the former look):
 *   1. UPRIGHT (390 x 844, touch): no top bar; the owner's frame at the top
 *      left, its three fills HP, MP, EN (their numbers on them) matching the worker's numbers, and
 *      following a change; clear of the minimap; your plate under your bro
 *      with your name; More holds Settings, Account's Log out and (a new
 *      character has one) the Free daily spin, which opens the wheel; a 1.2 s
 *      hold on the HUD opens the Test panel;
 *   2. `?topbar=1`: the bar back, v2.3.6923's HUD, no plate under you;
 *   3. SIDEWAYS (844 x 390, touch) and a COMPUTER (1280 x 800, wide): no bar,
 *      the frame drawn, clear of the minimap.
 * Pictures (deviceScaleFactor 1): tools/qa/out/hudframe-*.png.
 */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'hudframe-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: Math.round(b.left), y: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) } : null; };
  const S = window._gameState && window._gameState.current;
  const rpg = S && S.rpg;
  const m = window.__btWheelMini || null;
  return {
    bar: r(q('.bt-zone-header')), edge: !!q('[data-top-edge]'), notopbar: document.documentElement.getAttribute('data-notopbar'),
    frame: r(q('[data-hudframe]')), face: r(q('[data-hudframe-face]')), below: !!q('.bt-hudart--below'),
    fills: Array.from(document.querySelectorAll('[data-hudframe-vital]')).map((el) => el.getAttribute('data-hudframe-vital')),
    probe: window.__btHudFrame ? window.__btHudFrame() : null,
    want: rpg ? { hp: rpg.maxHp ? rpg.hp / rpg.maxHp : null, mana: rpg.maxMana ? rpg.mana / rpg.maxMana : null, stamina: rpg.maxStamina ? rpg.stamina / rpg.maxStamina : null } : null,
    words: Array.from(document.querySelectorAll('[data-hudframe] *')).map((el) => (el.children.length ? '' : (el.textContent || '').trim())).filter(Boolean),
    mini: m ? { x: Math.round(m.left), y: Math.round(m.top), r: Math.round(m.left + m.width), b: Math.round(m.top + m.height) } : null,
    name: S ? S.myName : null,
    vw: window.innerWidth, vh: window.innerHeight,
  };
});
const plate = (P) => P.page.evaluate(() => { const o = window.__btOwnPlate ? window.__btOwnPlate() : null; return o ? { pill: o.pill, inLayer: o.inLayer, words: o.words } : null; });
const apart = (a, b) => !a || !b || a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y;
const inView = (b, L) => !!b && b.x >= 0 && b.y >= 0 && b.r <= L.vw && b.b <= L.vh;

async function framedChecks(P, rec, who) {
  const L = await look(P);
  rec.ok(`${who}: no top bar (the stand-in's top edge instead)`, !L.bar && L.edge && L.notopbar === '1', { bar: L.bar, edge: L.edge });
  rec.ok(`${who}: the owner's frame at the top left, in view, clear of the minimap`, !!L.frame && L.frame.x < L.vw / 3 && inView(L.frame, L) && apart(L.frame, L.mini), { frame: L.frame, mini: L.mini });
  rec.ok(`${who}: its three slots filled HP, MP, EN, each with its numbers (${L.words.join(' ')})`, L.fills.join(',') === 'hp,mana,stamina' && L.words.length === 3 && L.words.every((w) => /^\d+\/\d+$/.test(w)), { fills: L.fills, words: L.words });
  return L;
}

export async function run({ browser, wsPort, webPort, rec }) {
  /* ── 1. upright ── */
  const P = await H.newPlayer(browser, { name: 'Framed', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
  try {
    if (await inWorld(P, rec, 'upright')) {
      await P.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
      const L = await framedChecks(P, rec, 'upright');
      const near = (k) => L.probe && L.want && L.want[k] != null && Math.abs(L.probe.fills.find((f) => f.kind === k).frac - Math.min(1, L.want[k])) < 0.03;
      rec.ok('upright: each fill is the worker\'s value\'s share', near('hp') && near('mana') && near('stamina'), { probe: L.probe && L.probe.fills, want: L.want });
      /* a change: the mana a third (the page's copy; the worker's next word may put it back) */
      await P.page.evaluate(() => { const S = window._gameState.current; S.rpg.mana = Math.round((S.rpg.maxMana || 100) * 0.3); });
      const moved = await P.page.waitForFunction(() => { const o = window.__btHudFrame && window.__btHudFrame(); const f = o && o.fills.find((x) => x.kind === 'mana'); return !!f && f.frac < 0.6; }, null, { timeout: 12000 }).then(() => true).catch(() => false);
      rec.ok('upright: the MP fill follows its value', moved);
      const pl = await P.page.waitForFunction(() => { const o = window.__btOwnPlate && window.__btOwnPlate(); return !!(o && o.pill && o.inLayer); }, null, { timeout: 8000 }).then(() => plate(P)).catch(() => plate(P));
      rec.ok(`upright: your name plate under your bro ("${pl && pl.words}")`, !!(pl && pl.pill && pl.inLayer && pl.words && pl.words.indexOf(L.name) >= 0), pl);
      await shot(P, 'upright');
      /* More: Settings, Account (its Log out), the spin */
      await P.page.evaluate(() => { try { window.__broDashPanelBus.open('more'); } catch (e) { /* none */ } });
      await P.page.waitForTimeout(1200);
      const tiles = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-more-tile]')).map((el) => el.getAttribute('data-more-tile')));
      rec.ok(`upright: More holds Settings, Account and the Free daily spin (${tiles.join(',')})`, tiles.includes('settings') && tiles.includes('account') && tiles.includes('spin'), tiles);
      const badge = await P.page.evaluate(() => { const el = document.querySelector('[data-more-tile="spin"] [data-more-badge]'); return el ? el.getAttribute('data-more-badge') : null; });
      rec.ok('upright: the spin\'s tile wears its mark', badge === '1', badge);
      await shot(P, 'more');
      await P.page.evaluate(() => { const el = document.querySelector('[data-more-tile="spin"]'); if (el) el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
      const wheel = await P.page.waitForFunction(() => !!document.querySelector('[data-login-spin]'), null, { timeout: 6000 }).then(() => true).catch(() => false);
      rec.ok('upright: the spin\'s tile opens the wheel', wheel);
      await P.page.evaluate(() => { const b = document.querySelector('[data-login-spin-close]'); if (b) b.click(); });
      await P.page.waitForTimeout(800);
      await P.page.evaluate(() => { try { window.__broDashPanelBus.open('more'); } catch (e) { /* none */ } });
      await P.page.waitForTimeout(1000);
      await P.page.evaluate(() => { const el = document.querySelector('[data-more-tile="account"]'); if (el) el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
      const leave = await P.page.waitForFunction(() => { const d = document.querySelector('[data-account-door]'); return !!d && d.getAttribute('data-account-door') === 'logout'; }, null, { timeout: 6000 }).then(() => true).catch(() => false);
      rec.ok('upright: Account holds Log out (never Switch Bro: the only door now)', leave);
      await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
      await P.page.waitForTimeout(800);
      /* the Test panel: a 1.2 s hold on the HUD */
      await P.page.evaluate(async () => {
        const el = document.querySelector('[data-dev-door]');
        const b = el.getBoundingClientRect();
        const o = { bubbles: true, cancelable: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, pointerId: 1, pointerType: 'touch' };
        el.dispatchEvent(new PointerEvent('pointerdown', o));
        await new Promise((res) => setTimeout(res, 1400));
        el.dispatchEvent(new PointerEvent('pointerup', o));
      });
      const dev = await P.page.waitForFunction(() => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'), null, { timeout: 8000 }).then(() => true).catch(() => false);
      rec.ok('upright: a 1.2 s hold on the HUD opens the Test panel', dev);

      /* ── 2. ?topbar=1 ── */
      const u = new URL(P.page.url()); u.searchParams.set('topbar', '1');
      await P.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
      if (await inWorld(P, rec, '?topbar=1')) {
        await P.page.waitForTimeout(2000);
        const T = await look(P);
        const tp = await plate(P);
        rec.ok('?topbar=1: the bar, v2.3.6923\'s HUD, no plate under you', !!T.bar && T.below && !T.frame && !(tp && tp.pill), { bar: T.bar, below: T.below, frame: T.frame, plate: tp });
        await shot(P, 'topbar1');
      }
    }
  } finally { await P.ctx?.close?.().catch(() => {}); }

  /* ── 3. sideways and a computer ── */
  for (const who of ['sideways', 'computer']) {
    const Q = who === 'sideways'
      ? await H.newPlayer(browser, { name: 'Framedside', wsPort, webPort, world: 'wheel', lookDefault: true, viewport: { width: 844, height: 390 }, touch: true })
      : await H.newPlayer(browser, { name: 'Frameddesk', wsPort, webPort, world: 'wheel', lookDefault: true, viewport: { width: 1280, height: 800 }, wide: true });
    try {
      if (await inWorld(Q, rec, who)) {
        await Q.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
        await framedChecks(Q, rec, who);
        await shot(Q, who);
      }
    } finally { await Q.ctx?.close?.().catch(() => {}); }
  }
}
