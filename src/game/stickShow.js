/* ═══ v2.3.6927: THE LEFT STICK LEAVES NO GHOST WHEN THE THUMB STOPS (card OG part 39) ═══
 *
 * The owner, 23:03 UTC 2026-12-02, on their iPhone: *"the left joystick
 * makes a weird effect after using it then pausing there's an overlay of
 * some kind. Get rid of that effect."*
 *
 * What it was (photographed in mp-stickoverlay; docs/shots/og-stick-before.webp, -after.webp; the owner's own picture of it: "No it's double blur effect I want removed"):
 * the controller draws a RESTING stick always (PadHousings, the owner's UP
 * picture), and TouchControls draws a second, moving stick over it while a
 * thumb walks (the PRESSED picture since v2.3.6941, card OG part 21).  That
 * moving stick kept two habits from the days it was the only stick:
 *   - it stayed painted JOY_FADE_MS (2 s) after the thumb lifted (v2.3.2260,
 *     the owner then: "fade to disappearing after 2 seconds of no input"),
 *     and a controls-tour hold painted it too;
 *   - at HALF strength: the opacity ladder's .5 at rest (.92 under a thumb).
 * So for two seconds after every lift (and, faintly, under a thumb held
 * still) the pressed picture sat at half strength on the resting one: two
 * sticks a few pixels apart, the arrows and the rings doubled.  The two
 * pictures are not drawn to line up, and a half-strength one shows both.
 *
 * In the controller, now: the moving stick is drawn only while a thumb is on
 * it (and the weapon preview's moment), at FULL strength, and goes the
 * instant the thumb lifts -- no tail, no fade either way (a fade is the same
 * half-and-half for .22 s).  The resting stick under it is the stick at rest.
 * Off the controller (`?padskin=0`, or a computer) nothing changes: there the
 * moving stick is the only stick, and its 2-s tail is the owner's rule.
 * `?stickclean=0` brings yesterday's ghost back (tools/guards/lib/switches.mjs).
 *
 * No imports: node tests it (server/test/stick-show.test.mjs).
 */

/** whether the clean stick is in force: the controller drawn (`pad`) and the
 *  switch not thrown (`thrown`: sw('stickclean')) */
export function stickCleanOn(pad, thrown) {
  return pad === true && thrown !== true;
}

/** the moving stick's box shown (its opacity 1), from the facts:
 *  { held, recent, preview, coach } -- a thumb on it, input in the last
 *  JOY_FADE_MS, the weapon preview's window, a controls-tour hold. */
export function leftStickShown(f, clean) {
  const x = f || {};
  if (clean) return !!x.held || !!x.preview;
  return !!x.held || !!x.recent || !!x.preview || !!x.coach;
}

/** the moving stick's own opacity (the §10 ladder), engaged or at rest:
 *  full in the clean stick, so the resting picture never shows through */
export function leftStickOpacity(engaged, clean) {
  if (clean) return '1';
  return engaged ? '0.92' : '0.5';
}
