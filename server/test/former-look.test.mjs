/* ═══ v2.3.6920: THE FORMER LOOK IS THE DEFAULT (card OG PR 1; src/game/formerLook.js) ═══
 *
 * The owner, 2026-11-29: "I just want to restore the original dashboard (3
 * panel and shorter) with the navigation buttons on top."  "Also the former
 * contextual gestures for resource harvesting were better and the buttons".
 * A phone with nothing remembered plays what
 * ?ui2=0&menus3=0&padskin=0&bighud=0&manual=4 plays.  This suite imports
 * nothing from server/src: it tests the page's own rules (as stick-zones.test
 * does) and does not deploy.
 *
 *   1. THE ADDRESS: nothing remembered reads ui2=0, padskin=0, bighud=0;
 *      the address's own words first and never doubled; `?name=1` chosen new
 *      and remembered; `?name=0` forgets; a stored word not a turned switch
 *      is ignored;
 *   2. WHAT IT PLAYS: through the switch reader the old frame, the old
 *      buttons (and the gold through padgold's NEEDS), the old sizes, the HUD
 *      kept, the new menus off with the frame; through the page's own reader
 *      (a document, location and localStorage) the same; a node suite's
 *      address (no document) reads as written;
 *   3. THE BIG HUD: off by default; on again with ?padskin=1&bighud=1;
 *   4. THE TWO BUTTONS PUT BACK ONCE: a remembered 5 plays 4, once; a
 *      deliberate ?manual=5 is kept from then on; the other choices are
 *      untouched;
 *   5. THE HARNESS pins the scenarios to the new look in its one place, the
 *      names this module turns. */
import { readFileSync } from 'node:fs';
import { FORMER_LOOK, formerAddress, newLookChosen, trialBackOnce } from '../../src/game/formerLook.js';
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
  check('1a nothing remembered: the link\'s three', formerAddress('', st) === '?ui2=0&padskin=0&bighud=0', formerAddress('', st));
  check('1b nothing written by a plain visit', st.m.size === 0);
  check('1c the address\'s own words first', formerAddress('?guest=1', st) === '?guest=1&ui2=0&padskin=0&bighud=0');
  check('1d a named switch is never doubled', formerAddress('?ui2=0&bighud=0', st) === '?ui2=0&bighud=0&padskin=0');
  check('1e ?ui2=1 chosen new', formerAddress('?ui2=1', st) === '?ui2=1&padskin=0&bighud=0' && st.m.get(FORMER_LOOK.KEY) === 'ui2');
  check('1f remembered', formerAddress('', st) === '?padskin=0&bighud=0');
  check('1g ?padskin=1 too', formerAddress('?padskin=1', st) === '?padskin=1&bighud=0' && newLookChosen('', st).join() === 'ui2,padskin');
  check('1h ?ui2=0 forgets ui2 only', formerAddress('?ui2=0', st) === '?ui2=0&bighud=0' && st.m.get(FORMER_LOOK.KEY) === 'padskin');
  check('1i ?padskin=0 forgets the last: the key goes', (formerAddress('?padskin=0', st), !st.m.has(FORMER_LOOK.KEY)));
  const junk = mem(); junk.setItem(FORMER_LOOK.KEY, 'menus3,__proto__,hud');
  check('1j a stored word not turned is ignored', formerAddress('', junk) === '?ui2=0&padskin=0&bighud=0');
  check('1k no storage: the link\'s three', formerAddress('', null) === '?ui2=0&padskin=0&bighud=0');
  check('1l the turned names', FORMER_LOOK.TURNED.join() === 'ui2,padskin,bighud');
}

/* ── 2. what it plays ── */
{
  const r = readerFor(formerAddress('', mem()));
  check('2a the old frame', r.sw('ui2') === true);
  check('2b the old buttons', r.sw('padskin') === true);
  check('2c their gold (padgold needs padskin)', r.sw('padgold') === true);
  check('2d the old sizes', r.sw('bighud') === true);
  check('2e the HUD kept', r.sw('hud') === false && r.sw('hudart') === false);
  check('2f the menus switch untouched (menus3On needs the frame)', r.sw('menus3') === false && /return menus3Wanted\(\) && ui2FrameOn\(\);/.test(src('src/ui/menus3/menus3Switch.js')));
  const n = readerFor(formerAddress('?ui2=1&padskin=1&bighud=1', mem()));
  check('2g ?name=1 plays the new', !n.sw('ui2') && !n.sw('padskin') && !n.sw('padgold') && !n.sw('bighud'));
  /* the page's own reader */
  const st = mem();
  globalThis.localStorage = st; globalThis.location = { search: '' };
  let mod = await import('../../src/game/switches.js?page1');
  check('2h a node address (no document) reads as written', mod.switchAddress() === '' && mod.sw('ui2') === false);
  globalThis.document = {};
  mod = await import('../../src/game/switches.js?page2');
  check('2i a page reads the former look', mod.sw('ui2') === true && mod.sw('padskin') === true && mod.switchAddress() === '?ui2=0&padskin=0&bighud=0');
  check('2j pageAddress stays as written', mod.pageAddress() === '');
  globalThis.location = { search: '?ui2=1' };
  check('2k ?ui2=1 on the page', mod.sw('ui2') === false && st.m.get(FORMER_LOOK.KEY) === 'ui2');
  globalThis.location = { search: '' };
  check('2l remembered on the page', mod.sw('ui2') === false && mod.sw('padskin') === true);
  const f = await import('../../src/ui/mobile/ui2Frame.js?page3');
  check('2m the frame\'s own read follows (wanted)', f.ui2Wanted() === true);
  st.m.clear(); globalThis.location = { search: '?x=1' };
  const g = await import('../../src/ui/mobile/ui2Frame.js?page4');
  const mod2 = await import('../../src/game/switches.js?page4');
  check('2n a fresh phone: the frame not wanted', mod2.sw('ui2') === true && g.ui2Wanted() === false);
  delete globalThis.document; delete globalThis.location; delete globalThis.localStorage;
}

/* ── 3. the big HUD ── */
{
  const st = mem();
  check('3a off by default', bigHudWanted(formerAddress('', st), st) === false);
  const st2 = mem();
  check('3b on with ?padskin=1&bighud=1', bigHudWanted(formerAddress('?padskin=1&bighud=1', st2), st2) === true
    && bigHudWanted(formerAddress('', st2), st2) === true);
  const st3 = mem();
  check('3c ?bighud=1 alone stays off (it needs padskin)', bigHudWanted(formerAddress('?bighud=1', st3), st3) === false);
  check('3d the page asks the switches\' address', /const s = switchAddress\(\);/.test(src('src/game/bigHud.js')));
}

/* ── 4. the two buttons put back once ── */
{
  const a = mem(); a.setItem('bt_manual', '5');
  check('4a a remembered 5 plays 4', manualMode('', a) === 4 && !a.m.has('bt_manual') && a.m.get(FORMER_LOOK.TRIAL_BACK_KEY) === '1');
  check('4b and stays 4', manualMode('', a) === 4);
  check('4c ?manual=5 chosen again is kept', manualMode('?manual=5', a) === 5 && manualMode('', a) === 5 && manualMode('', a) === 5);
  const b = mem();
  check('4d a deliberate 5 on a fresh phone is kept', manualMode('?manual=5', b) === 5 && manualMode('', b) === 5);
  const c = mem(); c.setItem('bt_manual', '0');
  check('4e another choice untouched, nothing marked', manualMode('', c) === 0 && !c.m.has(FORMER_LOOK.TRIAL_BACK_KEY));
  check('4f nothing remembered: 4', manualMode('', mem()) === 4);
  check('4g the rule: nothing to put back', trialBackOnce(null, false, mem()) === false);
}

/* ── 5. the harness ── */
{
  const h = src('tools/qa/mp/harness.mjs');
  const m = /const _newLook = lookDefault \? '' : \[([^\]]*)\]/.exec(h);
  const names = m ? m[1].replace(/['\s]/g, '').split(',') : [];
  check('5a the harness pins the turned names, =1', names.join() === FORMER_LOOK.TURNED.join() && /\.map\(\(n\) => n \+ '=1'\)/.test(h), names);
  check('5b in the page\'s address', /_oldMenus, _newLook\]/.test(h));
}

console.log(`former-look: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
