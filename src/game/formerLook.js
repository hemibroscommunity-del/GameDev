/* ═══ v2.3.6920: THE FORMER LOOK IS THE DEFAULT (card OG PR 1) ═══
 *
 * The owner, 2026-11-29, about 12:40 to 13:10 UTC: "I just want to restore
 * the original dashboard (3 panel and shorter) with the navigation buttons
 * on top."  "Also the former contextual gestures for resource harvesting
 * were better and the buttons".  Shown
 * https://brotown.net/?ui2=0&menus3=0&padskin=0&bighud=0&manual=4 and asked
 * what is right, the owner answered about the HUD only ("Keep hud but ...":
 * card OG PR 2).  So a phone with nothing remembered plays what that link
 * plays:
 *   - `ui2=0`     the old dashboard frame: the nav row on top (Close, Gear,
 *                 Bro, Quests, Codex, More, Ranks), Gear in three panels;
 *                 the new menus (menus3On needs ui2FrameOn) go with it;
 *   - `padskin=0` the older gold-ringed buttons, each in its own place (and
 *                 through the switch table's NEEDS, `padgold` and `bighud`);
 *   - `bighud=0`  the HUD and Attack at their old sizes;
 *   - `manual=4`  the default controls (two sticks; at a node Attack turns
 *                 into the skill's tool): a phone that remembered the
 *                 two-button trial (`?manual=5`) is put back ONCE
 *                 (trialBackOnce, below; manualCombat.js manualMode).
 * The character HUD stays (`?hud` is not touched).
 *
 * HOW: the switches' reader (switches.js page()) and the big HUD's
 * (bigHud.js bigHudOn) read the page's address with `name=0` added for
 * each TURNED switch the address does not name and the phone has not chosen
 * new.  Nothing of the new frame, menus or controller is deleted: each
 * comes back on its own with `?name=1`, remembered on that phone (this
 * module's KEY), and `?name=0` forgets the choice.  `?ui2=1` gives the new
 * frame and the new menus; `?padskin=1` the controller's look; `?bighud=1`
 * (with `?padskin=1`: bighud needs padskin) the big sizes.
 *
 * Pure (no imports): `search` the page's own address, `store` a
 * localStorage or null; the suite is server/test/former-look.test.mjs. */

export const FORMER_LOOK = Object.freeze({
  /* the switches whose default is turned round, in the link's order */
  TURNED: Object.freeze(['ui2', 'padskin', 'bighud']),
  /* the turned switches this phone chose new (`?name=1`), comma-separated */
  KEY: 'bt_newlook',
  /* set once the two-button trial's memory was put back (or chosen again) */
  TRIAL_BACK_KEY: 'bt_manual5back',
});

function params(search) {
  try { return new URLSearchParams(String(search || '')); } catch (e) { return new URLSearchParams(''); }
}

function chosenOf(store) {
  let v = null;
  try { v = store ? store.getItem(FORMER_LOOK.KEY) : null; } catch (e) { v = null; }
  return String(v || '').split(',').filter((n) => FORMER_LOOK.TURNED.includes(n));
}

/** The turned switches this phone has chosen new, after the address's own
 *  `?name=1` (remembered) and `?name=0` (forgotten).  Writes `store` only
 *  when the choice changed. */
export function newLookChosen(search, store) {
  const p = params(search);
  const was = chosenOf(store);
  const now = was.slice();
  for (const n of FORMER_LOOK.TURNED) {
    if (!p.has(n)) continue;
    const i = now.indexOf(n);
    if (p.get(n) === '1') { if (i < 0) now.push(n); } else if (i >= 0) now.splice(i, 1);
  }
  if (now.join(',') !== was.join(',')) {
    try { if (store) { if (now.length) store.setItem(FORMER_LOOK.KEY, now.join(',')); else store.removeItem(FORMER_LOOK.KEY); } } catch (e) { /* a private window: the address still decides this visit */ }
  }
  return now;
}

/** The address the switches read: `search` with `name=0` added for each
 *  turned switch it does not name and the phone has not chosen new.  The
 *  address's own words come first, so a reader of the first value reads
 *  them. */
export function formerAddress(search, store) {
  const s = String(search || '');
  const p = params(s);
  const chosen = newLookChosen(s, store);
  const add = FORMER_LOOK.TURNED.filter((n) => !p.has(n) && !chosen.includes(n)).map((n) => n + '=0');
  if (!add.length) return s;
  const body = s.replace(/^\?/, '');
  return '?' + (body ? body + '&' : '') + add.join('&');
}

/** The two-button trial put back once: a phone that remembers `5` (the
 *  `bt_manual` value `stored`) and was never put back is answered `true`
 *  (forget it: the default controls) and marked, so a later deliberate
 *  `?manual=5` stays remembered.  `chosen5` an address that names
 *  `manual=5` now (marks, answers false). */
export function trialBackOnce(stored, chosen5, store) {
  let done = false;
  try { done = !!(store && store.getItem(FORMER_LOOK.TRIAL_BACK_KEY) === '1'); } catch (e) { done = false; }
  if (done) return false;
  if (!chosen5 && stored !== '5') return false;   /* nothing to put back, nothing to mark */
  try { if (store) store.setItem(FORMER_LOOK.TRIAL_BACK_KEY, '1'); } catch (e) { /* no storage: nothing remembered either */ }
  return !chosen5;
}
