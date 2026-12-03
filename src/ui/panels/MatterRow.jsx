import React, { useState } from 'react';
import { mattersOn, setMattersOn, strengthOverride, setStrengthOverride } from '../../game/matterTable.js';
/* ═══ v2.3.7141: THE TEST PANEL'S HAIR BOUNCE ROW (card MAT, PR 2) ═══
 *
 * The matter table (src/game/matterTable.js; the owner, 2026-12-03: "make a
 * rule about how they should animate automatically") moves hair on a spring
 * on the crown, behind `?materials=1`, off by default.  The installed app has
 * no address bar, so this row turns it on and off on the page, and sets the
 * worn hair's strength by eye (part 12c: "A slider on a tool page sets it by
 * eye on his phone"): chips rather than a slider, each a 44 px target a thumb
 * hits on an iPhone.  Until the page reloads; the number the owner picks goes
 * into the table's notes (PIECE_NOTES) in a PR.
 *
 * A box of the Test panel, not a window of its own.  Notes:
 * docs/UI-DESIGN-NOTES.md, "The Test panel's Hair bounce row".
 */
const STRENGTHS = [0.3, 0.6, 1, 1.5, 2];
export function MatterRow({ COL, btn, chip, label }) {
  const [, redraw] = useState(0);
  const on = mattersOn();
  const k = strengthOverride('hair');
  const pick = { background: COL.accentFill, color: COL.accent, borderColor: COL.accent };
  return (
    <>
      <div style={label}>Hair bounce (materials)</div>
      <div style={{ color: COL.muted, fontSize: 12, marginBottom: 7, lineHeight: 1.4 }}>
        {on ? 'Now: on. ' : 'Now: off. '}
        Hair bounces on the head as you run, land from a roll or jump, and get hit; never under a hat or the
        cape's hood. The strength is how much: "Its own" is each hair's number (the afro 1.5). Until the game reloads.
      </div>
      <button type="button" style={btn(on)} data-dev-matter={on ? 'on' : 'off'}
        onClick={() => { setMattersOn(!on); redraw((n) => n + 1); }}>
        {on ? 'Turn hair bounce off' : 'Turn hair bounce on'}
      </button>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
        <button type="button" style={{ ...chip, minHeight: 44, ...(k === null ? pick : null) }} data-dev-matter-k="own"
          onClick={() => { setStrengthOverride('hair', null); redraw((n) => n + 1); }}>Its own</button>
        {STRENGTHS.map((v) => (
          <button key={v} type="button" style={{ ...chip, minHeight: 44, ...(k === v ? pick : null) }} data-dev-matter-k={v}
            onClick={() => { setStrengthOverride('hair', v); if (!mattersOn()) setMattersOn(true); redraw((n) => n + 1); }}>{v}</button>
        ))}
      </div>
    </>
  );
}
