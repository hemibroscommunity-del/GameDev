/* ═══ v2.3.6930: WHAT STANDS WHERE THE TOP BAR WAS (card OG, part 9) ═══
 *
 * The owner, 2026-12-01: "remove the whole top bar and move its controls into
 * More" (game/topBar.js).  ZoneHeader.jsx still runs (the "+12 gold" and
 * "+5 AP" words, the Test panel, the spin's state) but, with no bar, draws
 * only this:
 *   - THE TOP EDGE: an empty strip as tall as the phone's notch or island
 *     (env(safe-area-inset-top); 0 on a computer), across the play column, that
 *     the minimap and the "You died" strip measure where they measured the bar
 *     (`[data-top-edge]`): nothing is drawn under the island.  It takes no touch;
 *   - THE ZONE'S NAME, off the Wheel only (a dungeon, a room: no minimap plate
 *     names it there), small at the top's middle: the zone banner's dock
 *     (`data-zone-title`), and a Test panel door (`data-dev-door`) as the
 *     bar's title was;
 *   - TEST MODE, while the owner's switch has the honesty checks off for this
 *     character (v2.3.3430: "a test character is never taken for a real one");
 *   - the Test panel itself, opened by a 1.2 s hold on the HUD (devDoor.js).
 * Everything placed against the bar's height follows html[data-notopbar="1"]
 * (game.css: the HUD's base is the notch's edge, not the bar's foot).
 */
import React, { useEffect, useMemo } from 'react';
import { devHold } from './devDoor.js';

export default function NoTopBar({ title, testTag, testWhy, dev }) {
  useEffect(() => {
    try { document.documentElement.setAttribute('data-notopbar', '1'); } catch (e) { /* no page */ }
    return () => { try { document.documentElement.removeAttribute('data-notopbar'); } catch (e) { /* no page */ } };
  }, []);
  const hold = useMemo(() => devHold(), []);
  useEffect(() => hold.stop, [hold]);
  return (
    <>
      <div className="bt-topedge" data-top-edge="1" aria-hidden="true" />
      {title || testTag ? (
        <div className="bt-notopbar">
          {title ? (
            <div className="bt-notopbar__title" data-zone-title="1" data-dev-door="1"
              onPointerDown={hold.onPointerDown} onPointerMove={hold.onPointerMove} onPointerUp={hold.onPointerUp} onPointerLeave={hold.onPointerLeave}
              onPointerCancel={hold.onPointerCancel} onTouchMove={hold.onTouchMove} onTouchEnd={hold.onTouchEnd} onTouchCancel={hold.onTouchCancel}
              onContextMenu={hold.onContextMenu}>{title}</div>
          ) : null}
          {testTag ? <span className="bt-notopbar__test" data-test-mode-tag="1" aria-label={testWhy}>{testTag}</span> : null}
        </div>
      ) : null}
      {dev}
    </>
  );
}
