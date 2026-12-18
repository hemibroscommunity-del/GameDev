import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { COL, panelStyle } from './common.js';
import { AccountKeyCard } from '../../account/AccountKeyCard.jsx';
import { AccountLoginForm } from '../../account/AccountLoginForm.jsx';
import { rosterCount } from '../../../networking/charRoster.js';   /* v2.3.4172: one bro or more, as the top bar's door asks */
import { keptQuery } from '../../keepSwitches.js';                 /* v2.3.4172: the door's address, as GameApp's */
import { accountDoorKind } from '../../../game/menus3Settings.js';   /* v2.3.6878 */
import { swallowTapClick } from '../../swallowTapClick.js';
import { SAY } from '@/data/say/accountPanel.js';   /* v2.3.6354: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { hudFrameNow } from '../../../game/topBar.js';   /* v2.3.6930: no top bar, Account's door always logs out (card OG part 9) */

/* v2.3.1143: Account panel (More -> Account).  Two jobs: show this
   device's Login Key so the player can save it, and accept a key from
   another device to continue that character here.  All the actual
   logic lives in the shared account components + the networking
   helpers (see docs/specs/account-login.md). */
/* v2.3.1232: Lantern Slate pass — the two flows read as separate
   modules via spacing + the spec divider token, not cards
   (docs/LANTERN-SLATE-SPEC.md: no full cards around groupable
   content).  The shared account components own their own copy. */

/* ═══ v2.3.4172: LOG OUT / SWITCH CHARACTER, AT THE TOP OF ACCOUNT ═══
   The owner, adopting the review of his dashboard: "Switch character /
   logout: More → Account".  The top bar's door (ZoneHeader.jsx) does this
   today and comes off the bar once this is on main (the top-bar lane), so
   this is the same door: the same words, the same confirm window and the
   same "more than one bro" rule (v2.3.2421: "Switch Bro" when this device
   holds more than one, "Log Out" when it holds one), the same dim and
   spinner, the same one-shot note that opens the list of bros (v2.3.2447),
   and the same address GameApp hands the door (noresume + login, the page's
   switches kept: v2.3.1840, v2.3.3888).  Copied rather than imported because
   ZoneHeader is the other lane's file and its door is about to go. */
const manyBros = () => { try { return rosterCount() > 1; } catch (e) { return false; } };

function leaveTheWorld(many) {
  try {
    const dim = document.createElement('div');
    dim.className = 'bt-exit-dim';
    const sp = document.createElement('div');
    sp.className = 'bt-exit-loading';
    const lbl = document.createElement('div');
    lbl.className = 'bt-exit-label';
    lbl.textContent = say(SAY, 'accountPanel.reloading');
    dim.appendChild(sp);
    dim.appendChild(lbl);
    document.body.appendChild(dim);
  } catch (e) { /* no document: the navigation below still goes */ }
  if (many) { try { sessionStorage.setItem('bt_open_list', '1'); } catch (e) { /* private window */ } }
  requestAnimationFrame(() => setTimeout(() => {
    window.location.href = '/' + keptQuery(undefined, [['noresume', '1'], ['login', '1']]);
  }, 30));
}

const LogoutConfirm = ({ many, onCancel }) => (
  <div
    data-account-confirm={many ? 'switch' : 'logout'}
    onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); onCancel(); }}
    style={{
      position: 'fixed', inset: 0, zIndex: 9500,
      background: 'rgba(5, 9, 12, 0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={say(SAY, many ? 'accountPanel.askSwitch' : 'accountPanel.askLeave')}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        width: 'min(280px, calc(100vw - 48px))',
        background: COL.bg,
        border: `1px solid ${COL.borderStrong}`,
        borderRadius: 12,
        padding: '14px 14px 12px',
        boxShadow: '0 14px 30px rgba(4,7,9,.38)',
        fontFamily: 'Source Sans 3, sans-serif',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: 15, fontWeight: 700, color: COL.text }}>{say(SAY, many ? 'accountPanel.askSwitch' : 'accountPanel.askLeave')}</div>
      <div style={{ fontSize: 12, color: COL.text2, marginTop: 4 }}>
        {say(SAY, many ? 'accountPanel.whySwitch' : 'accountPanel.whyLeave')}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button
          type="button"
          data-esc=""
          className="bt-chisel bt-chisel--chip"
          style={{ flex: 1, minHeight: 44, fontSize: 13, fontWeight: 700, color: COL.text2, touchAction: 'manipulation' }}
          onPointerUp={(e) => { e.stopPropagation(); swallowTapClick(e); onCancel(); }}
          onClick={(e) => { if (e.detail === 0) onCancel(); }}
        >
          {say(SAY, 'accountPanel.cancel')}
        </button>
        <button
          type="button"
          data-enter=""
          data-account-leave={many ? 'switch' : 'logout'}
          /* v2.3.2421's rule: the destroy red only when it reads as an exit */
          className={many ? 'bt-chisel bt-chisel--chip' : 'bt-chisel bt-chisel--danger'}
          style={{ flex: 1, minHeight: 44, fontSize: 13, fontWeight: 800, color: many ? COL.text : undefined, touchAction: 'manipulation' }}
          onClick={() => leaveTheWorld(many)}
        >
          {say(SAY, many ? 'accountPanel.goSwitch' : 'accountPanel.goLogout')}
        </button>
      </div>
    </div>
  </div>
);

/* v2.3.6878: `alwaysLogout` (the new menus' Settings, where it is the only door off the top bar): a true
   Log out with today's confirm and address, never "Switch Bro" (the owner, 11-03: "logout ... not switch
   character"); without it today's rule stands (src/game/menus3Settings.js accountDoorKind) */
export const AccountPanel = ({ alwaysLogout = false } = {}) => {
  const [confirming, setConfirming] = useState(false);
  /* v2.3.6930 (card OG part 9): with no top bar this is the only door off the world, as under the new menus */
  const many = accountDoorKind(alwaysLogout || hudFrameNow(), manyBros()) === 'switch';
  return (
    <div style={panelStyle}>
      {/* ═══ v2.3.7420 (card ACC PR 1; screen 132): THE KEY MASKED; LOG OUT SET APART AT THE END OF ITS ROW ═══
          The 2026-12-15 menu review: Log out was the page's first control, in the same raised chip as the
          key's buttons, and the key in plain view under it.  Now the card (AccountKeyCard.jsx) opens on
          one compact row, [Reveal key] [Copy] and, at its far end after a gap, this door; the eight
          words masked under it.  The first version put Log out below the whole card, which sideways in
          the default look (a 50 px page) left it 192 px below the fold, and there it is the only way out
          of the world (the audit of #2673): the row is the page's first 44 px on every device.  Reveal
          comes first in the DOM, so the page's first focus is never Log out; Log out is the destroy red
          (the confirm's rule, v2.3.2421: red only when it reads as an exit, so "Switch character" with
          several bros stays the plain chip) with its icon, Reveal a plain outline: they never look
          alike.  The door itself, its words, its confirm and its address are as v2.3.4172 made them. */}
      <AccountKeyCard door={
        <button
          type="button"
          data-account-door={many ? 'switch' : 'logout'}
          className={many ? 'bt-chisel bt-chisel--chip' : 'bt-chisel bt-chisel--chip bt-chisel--danger'}
          aria-label={say(SAY, many ? 'accountPanel.doorSwitchLabel' : 'accountPanel.doorLogoutLabel')}
          onClick={(e) => { e.stopPropagation(); setConfirming(true); }}
          style={{
            minHeight: 44, padding: '0 14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            fontSize: 14, fontWeight: 800, whiteSpace: 'nowrap', color: many ? COL.text : undefined, touchAction: 'manipulation', cursor: 'pointer',
          }}
        >
          <img src="/icons/ui/logout-door-icon.svg?v=2.3.1333c" alt="" draggable={false}
            style={{ width: 18, height: 18, objectFit: 'contain', pointerEvents: 'none' }} />
          {say(SAY, many ? 'accountPanel.doorSwitch' : 'accountPanel.doorLogout')}
        </button>
      } />
      <div style={{ height: 1, background: COL.divider, margin: '14px 0 16px' }} />
      <AccountLoginForm />
      {/* v2.3.7422: the scroll fade in panelStyle masks even fixed children.
          Keep the entire prompt, including its backdrop, outside the dashboard. */}
      {confirming ? createPortal(
        <LogoutConfirm many={many} onCancel={() => setConfirming(false)} />, document.body
      ) : null}
    </div>
  );
};
