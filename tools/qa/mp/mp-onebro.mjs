/* ═══ v2.3.6924: ONE BRO TAB, PLAYED (card OG part 3; src/game/oneBro.js, dash/OneBroCard.jsx) ═══
 *
 * The owner, 2026-12-01: "I really like the system prototyped here where
 * "bro" is consolidated into one menu ... Also the tab to change views to life
 * skills. The 3 primary skills beneath the character are also good."
 * Plays the game's default (`lookDefault`: the former look, `?ui2=0`):
 *   1. UPRIGHT (390 x 844, touch): the row has no separate Bro button, its
 *      first button says Bro; the card is Info with the three chips; a chip
 *      opens its weapon's page, back returns; Skills is the ten; a skill opens
 *      its page; the Pet bar under the nine; More holds Achievements and
 *      Homestead;
 *   2. SIDEWAYS (844 x 390): the card still Info with its chips.
 * Pictures (deviceScaleFactor 1): tools/qa/out/onebro-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'onebro-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const card = q('[data-onebro-card]');
  return {
    navs: Array.from(document.querySelectorAll('.bt-navrail [data-nav]')).map((el) => el.getAttribute('data-nav') + ':' + el.getAttribute('aria-label')),
    card: card ? card.getAttribute('data-onebro-card') : null,
    open: card ? card.getAttribute('data-onebro-open') : null,
    chips: Array.from(document.querySelectorAll('[data-onebro-chip]')).map((el) => el.getAttribute('data-onebro-chip')),
    skills: document.querySelectorAll('[data-onebro-skill]').length,
    /* v2.3.6928: the picture tiles: across, side, every tile a loaded picture, its words only its level, inside the card */
    tiles: (() => {
      const g = q('[data-onebro-life]');
      if (!g) return null;
      const ts = Array.from(g.querySelectorAll('[data-onebro-skill]'));
      const box = g.getBoundingClientRect();
      return {
        cols: Number(g.getAttribute('data-onebro-cols')), side: Number(g.getAttribute('data-onebro-tile')),
        pics: ts.filter((t) => { const i = t.querySelector('img'); return i && i.complete && i.naturalWidth > 0; }).length,
        words: ts.filter((t) => !/^[0-9-]+$/.test((t.textContent || '').trim())).map((t) => t.textContent),
        named: ts.filter((t) => t.getAttribute('title') && t.getAttribute('aria-label')).length,
        inside: ts.every((t) => { const r = t.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 1 && r.left >= box.left - 1 && r.right <= box.right + 1; }),
      };
    })(),
    pet: !!q('[data-onebro-pet]'),
    weapon: q('[data-onebro-weapon]') ? q('[data-onebro-weapon]').getAttribute('data-onebro-weapon') : null,
    life: q('[data-onebro-life-skill]') ? q('[data-onebro-life-skill]').getAttribute('data-onebro-life-skill') : null,
    stats: document.querySelectorAll('[data-onebro-stats] [data-bro-stat]').length,
    more: Array.from(document.querySelectorAll('[data-more-id], .bt-more-card')).map((el) => el.getAttribute('data-more-id') || el.getAttribute('data-tile') || '').filter(Boolean),
  };
});

async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Onebro', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
  try {
    if (!(await inWorld(P, rec, 'upright'))) return;
    await H.unfoldBand(P);
    await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
    await P.page.waitForTimeout(1500);
    let a = await look(P);
    rec.ok('the row: no separate Bro button ' + JSON.stringify(a.navs), a.navs.length === 5 && !a.navs.some((n) => n.indexOf('hero:') === 0), a.navs);
    rec.ok('the first button is Bro (Gear\'s id)', a.navs[0] === 'dashboard:Bro', a.navs[0]);
    rec.ok('the card is Info with Sword, Bow, Staff', a.card === 'info' && JSON.stringify(a.chips) === '["sword","bow","staff"]', a);
    rec.ok('the Pet bar under the nine', a.pet, a);
    await shot(P, 'info');
    await click(P, '[data-onebro-chip="sword"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('a chip opens its weapon\'s page, its stats', a.open === 'weapon' && a.weapon === 'sword' && a.stats > 5, a);
    await shot(P, 'sword');
    await click(P, '[data-onebro-back]');
    await P.page.waitForTimeout(500);
    a = await look(P);
    rec.ok('back: Info again', a.card === 'info' && !a.open, a);
    await click(P, '[data-onebro-tab="skills"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('Skills: the ten', a.card === 'skills' && a.skills === 10, a);
    rec.ok('upright: ten picture tiles, no words, named, inside the card ' + JSON.stringify(a.tiles),
      a.tiles && a.tiles.pics === 10 && a.tiles.words.length === 0 && a.tiles.named === 10 && a.tiles.inside && a.tiles.side >= 24, a.tiles);
    await shot(P, 'skills');
    await click(P, '[data-onebro-skill="fishing"]');
    await P.page.waitForTimeout(700);
    a = await look(P);
    rec.ok('a skill opens its page', a.open === 'life' && a.life === 'fishing', a);
    await shot(P, 'fishing');
    await click(P, '[data-onebro-back]');
    await click(P, '[data-onebro-tab="info"]');
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('more'); } catch (e) { /* none */ } });
    await P.page.waitForTimeout(1200);
    const more = await P.page.evaluate(() => Array.from(document.querySelectorAll('.bt-more-card')).map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20)));
    rec.ok('More holds Achievements and Homestead ' + JSON.stringify(more), more.some((t) => /Achiev/.test(t)) && more.some((t) => /Homestead/.test(t)), more);
    await shot(P, 'more');
    await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });

  } finally { await P.ctx?.close?.().catch(() => {}); }

  /* ── 2. sideways, from a fresh load; and `?onebro=0` beside it (a picture only) ── */
  for (const [who, query] of [['Onebroside', ''], ['Twotabside', 'onebro=0']]) {
    const Q = await H.newPlayer(browser, { name: who, wsPort, webPort, world: 'wheel', viewport: { width: 844, height: 390 }, touch: true, lookDefault: true, query });
    try {
      if (!(await inWorld(Q, rec, who))) continue;
      await H.unfoldBand(Q);
      await Q.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
      await Q.page.waitForTimeout(1500);
      const a = await look(Q);
      if (!query) {
        rec.ok('sideways: the card is Info with its chips', a.card === 'info' && a.chips.length === 3, a);
        await click(Q, '[data-onebro-tab="skills"]');
        await Q.page.waitForTimeout(900);
        const b = await look(Q);
        rec.ok('sideways: ten picture tiles, no words, inside the card ' + JSON.stringify(b.tiles),
          b.skills === 10 && b.tiles && b.tiles.pics === 10 && b.tiles.words.length === 0 && b.tiles.inside && b.tiles.side >= 20, b.tiles);
        await shot(Q, 'sideways-skills');
        await click(Q, '[data-onebro-tab="info"]');
        await Q.page.waitForTimeout(400);
      }
      else rec.ok('?onebro=0: Bro\'s own button back, no one-tab card', a.navs.some((n) => n.indexOf('hero:') === 0) && !a.card, a);
      await shot(Q, query ? 'sideways-off' : 'sideways');
    } finally { await Q.ctx?.close?.().catch(() => {}); }
  }
}
