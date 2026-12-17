/* ═══ v2.3.7420: THE LOGIN KEY, MASKED UNTIL ASKED (card ACC PR 1; screen 132) ═══
 * The 2026-12-15 menu review: the Account page showed the eight-word Login Key in
 * plain view, so anyone looking at the phone, or at a screenshot, had the
 * character.  The key is the whole credential (server/src/loginkeys.js), so the
 * page now opens with it MASKED: eight numbered cells, no word in the page.  A
 * deliberate Reveal shows the words; leaving the page, folding the band or the
 * app going to the background masks them again.
 *
 * SHOWN DIFFERENTLY, NEVER KEPT DIFFERENTLY: this module only decides what the
 * card DRAWS.  The key is read, stored, copied and sent exactly as before (Copy
 * works while masked: copying is not looking).
 *
 * ONE FIELD, ONE TRANSITION (CLAUDE.md section 5): `revealed` is the only state;
 * `keyReveal` the only thing that moves it.  Everything that is not a Reveal
 * puts it back to false, so a new way to leave is a name in MASKING_EVENTS, never
 * a second boolean beside it. */

/* what a hidden word looks like: four dots, the length of none of the words */
export const MASK_TEXT = '••••';

/* every event the card SENDS that masks the key again while it stays mounted: the app going to the
   background ('background', AccountKeyCard's visibilitychange and pagehide) and the band folded
   ('fold', dashMinBus).  Leaving the page needs no event: the card unmounts and opens masked
   (v2.3.7420: the first list named 'hide', 'leave' and 'unmount' too, which nothing sent). */
export const MASKING_EVENTS = Object.freeze(['background', 'fold']);

/* the page's own events, as the card hears them: which masking event each one is, or null (the page
   coming BACK to the front masks nothing and reveals nothing) */
export function keyMaskOnPage(type, visibilityState) {
  if (type === 'pagehide') return 'background';
  if (type === 'visibilitychange' && visibilityState === 'hidden') return 'background';
  return null;
}

/* the one transition: only 'reveal' (or the toggle from masked) shows; every
   masking event masks */
export function keyReveal(revealed, event) {
  if (event === 'reveal') return true;
  if (event === 'toggle') return !revealed;
  return false;   /* a masking event, or a name nobody knows: masked (a stray event never reveals) */
}

/* the eight cells the card draws: `word` is null while masked, so a masked key
   puts no word anywhere in the page (a test reads the page's text for them) */
export function keyCells(phrase, revealed) {
  const words = String(phrase || '').split('-').filter((w) => w.length > 0);
  return words.map((w, i) => ({ n: i + 1, word: revealed ? w : null, text: revealed ? w : MASK_TEXT }));
}

/* v2.3.7420: the fallback may throw or refuse the copy. Never leave the eight
   words in the field, or report a failed copy as a saved Login Key. */
export function copyKeyFromField(el, phrase, masked, copy) {
  if (!el) return false;
  try {
    if (masked) el.value = phrase;
    el.focus();
    el.select();
    return copy() === true;
  } catch {
    return false;
  } finally {
    if (masked) {
      el.value = '';
      try { el.blur(); } catch { /* already cleared */ }
    }
  }
}
