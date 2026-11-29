/* ═══ v2.3.6920: THE FORMER DASHBOARD IS THE DEFAULT (card OG PR 1) ═══
 *
 * The owner, 2026-11-29: "I just want to restore the original dashboard (3
 * panel and shorter) with the navigation buttons on top."  Then, narrowing
 * it (about 13:05 UTC): "Only revert the menu style to what you showed but
 * keep new features like controller etc".  So a phone with nothing
 * remembered plays `?ui2=0`: the old dashboard frame -- the nav row on top
 * (Close, Gear, Bro, Quests, Codex, More, Ranks), Gear in three panels, the
 * shorter band -- and the new menus (menus3On needs ui2FrameOn) go with it.
 * Everything else new stays the default: the controller look (`?padskin`),
 * the rim sprint, the big sizes (`?bighud`), the controls (`?manual`).
 *
 * HOW: the switches' reader (switches.js page(), through switchAddress)
 * reads the page's address with `name=0` added for each TURNED switch the
 * address does not name and the phone has not chosen new.  Nothing of the
 * new frame or menus is deleted: `?ui2=1` brings them back, remembered on
 * that phone (this module's KEY), and `?ui2=0` forgets the choice.  TURNED
 * is a list so a later turn is one word; today it is one.
 *
 * Pure (no imports): `search` the page's own address, `store` a
 * localStorage or null; the suite is server/test/former-look.test.mjs. */

export const FORMER_LOOK = Object.freeze({
  /* the switches whose default is turned round */
  TURNED: Object.freeze(['ui2']),
  /* the turned switches this phone chose new (`?name=1`), comma-separated */
  KEY: 'bt_newlook',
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
