/* ═══ v2.3.6920: THE FORMER DASHBOARD IS THE DEFAULT (card OG PR 1; src/game/formerLook.js) ═══
 *
 * The owner, 2026-11-29: "I just want to restore the original dashboard (3
 * panel and shorter) with the navigation buttons on top."; "Only revert the
 * menu style to what you showed but keep new features like controller etc".
 * A phone with nothing remembered plays `?ui2=0`; the controller, the big
 * sizes, the rim sprint and the controls keep today's defaults.  This suite
 * imports nothing from server/src: it tests the page's own rules (as
 * stick-zones.test does) and does not deploy.
 *
 *   1. THE ADDRESS: nothing remembered reads ui2=0; the address's own words
 *      first and never doubled; `?ui2=1` chosen new and remembered; `?ui2=0`
 *      forgets; a stored word not a turned switch is ignored;
 *   2. WHAT IT PLAYS: through the switch reader the old frame, the new menus
 *      off with it, and every other new feature as today (the controller,
 *      its steel, the big sizes, the HUD, the rim sprint); through the
 *      page's own reader (a document, location and localStorage) the same; a
 *      node suite's address (no document) reads as written; the frame's own
 *      read follows;
 *   3. NOT TURNED: the big HUD's and the controls' reads untouched;
 *   4. THE HARNESS pins the scenarios to the new frame in its one place, the
 *      names this module turns. */
import { readFileSync } from 'node:fs';
import { FORMER_LOOK, formerAddress, newLookChosen } from '../../src/game/formerLook.js';
import { readerFor } from '../../src/game/switches.js';
import { bigHudWanted } from '../../src/game/bigHud.js';
import { manualMode } from '../../src/game/manualCombat.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
function mem() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

/* ── 1. the address ── */
{
  const st = mem();
  check('1a nothing remembered: ui2=0', formerAddress('', st) === '?ui2=0', formerAddress('', st));
  check('1b nothing written by a plain visit', st.m.size === 0);
  check('1c the address\'s own words first', formerAddress('?guest=1', st) === '?guest=1&ui2=0');
  check('1d a named switch is never doubled', formerAddress('?ui2=0&x=1', st) === '?ui2=0&x=1');
  check('1e ?ui2=1 chosen new', formerAddress('?ui2=1', st) === '?ui2=1' && st.m.get(FORMER_LOOK.KEY) === 'ui2');
  check('1f remembered', formerAddress('', st) === '' && newLookChosen('', st).join() === 'ui2');
  check('1g ?ui2=0 forgets: the key goes', formerAddress('?ui2=0', st) === '?ui2=0' && !st.m.has(FORMER_LOOK.KEY));
  check('1h and stays forgotten', formerAddress('', st) === '?ui2=0');
  const junk = mem(); junk.setItem(FORMER_LOOK.KEY, 'menus3,__proto__,padskin');
  check('1i a stored word not turned is ignored', formerAddress('', junk) === '?ui2=0');
  check('1j no storage: ui2=0', formerAddress('', null) === '?ui2=0');
  check('1k the menu style only (the owner\'s fourth message)', FORMER_LOOK.TURNED.join() === 'ui2');
}

/* ── 2. what it plays ── */
{
  const r = readerFor(formerAddress('', mem()));
  check('2a the old frame', r.sw('ui2') === true);
  check('2b the menus switch untouched (menus3On needs the frame)', r.sw('menus3') === false && /return menus3Wanted\(\) && ui2FrameOn\(\);/.test(src('src/ui/menus3/menus3Switch.js')));
  check('2c the controller, its steel and the big sizes as today', r.sw('padskin') === false && r.sw('padgold') === false && r.sw('bighud') === false);
  check('2d the HUD and the rim sprint as today', r.sw('hud') === false && r.sw('hudart') === false && r.sw('rimsprint') === false);
  check('2e ?ui2=1 plays the new frame', readerFor(formerAddress('?ui2=1', mem())).sw('ui2') === false);
  /* the page's own reader */
  const st = mem();
  globalThis.localStorage = st; globalThis.location = { search: '' };
  const mod1 = await import('../../src/game/switches.js?page1');
  check('2f a node address (no document) reads as written', mod1.switchAddress() === '' && mod1.sw('ui2') === false);
  globalThis.document = {};
  const mod = await import('../../src/game/switches.js?page2');
  check('2g a page reads the former frame', mod.sw('ui2') === true && mod.sw('padskin') === false && mod.switchAddress() === '?ui2=0');
  check('2h pageAddress stays as written', mod.pageAddress() === '');
  globalThis.location = { search: '?ui2=1' };
  check('2i ?ui2=1 on the page', mod.sw('ui2') === false && st.m.get(FORMER_LOOK.KEY) === 'ui2');
  globalThis.location = { search: '' };
  check('2j remembered on the page', mod.sw('ui2') === false);
  const f = await import('../../src/ui/mobile/ui2Frame.js?page3');
  check('2k the frame\'s own read follows: wanted', f.ui2Wanted() === true);
  st.m.clear(); globalThis.location = { search: '?x=1' };
  const g = await import('../../src/ui/mobile/ui2Frame.js?page4');
  check('2l a fresh phone: the frame not wanted', g.ui2Wanted() === false);
  delete globalThis.document; delete globalThis.location; delete globalThis.localStorage;
}

/* ── 3. not turned ── */
{
  const st = mem();
  check('3a the big sizes on by default, as today', bigHudWanted(formerAddress('', st), st) === true);
  const t = mem(); t.setItem('bt_manual', '5');
  check('3b a remembered two-button choice kept', manualMode('', t) === 5 && t.m.get('bt_manual') === '5');
  check('3c nothing remembered: the default controls', manualMode('', mem()) === 4);
}

/* ── 4. the harness ── */
{
  const h = src('tools/qa/mp/harness.mjs');
  const m = /const _newLook = lookDefault \? '' : \[([^\]]*)\]/.exec(h);
  const names = m ? m[1].replace(/['\s]/g, '').split(',') : [];
  check('4a the harness pins the turned names, =1', names.join() === FORMER_LOOK.TURNED.join() && /\.map\(\(n\) => n \+ '=1'\)/.test(h), names);
  check('4b in the page\'s address', /_oldMenus, _newLook\]/.test(h));
}

console.log(`former-look: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
