import React from 'react';
import { keyCells } from '@/game/keyMask.js';
import { SAY } from '@/data/say/accountKey.js';
import { say, sayPieces } from '@/game/say.js';

/* ═══ v2.3.7420: WHAT THE LOGIN KEY CARD DRAWS, AND NOTHING ELSE (card ACC PR 1; screen 132) ═══
   The card's drawing, with no hooks: AccountKeyCard.jsx holds the state (revealed, copied) and the
   listeners and hands them in, so server/test/key-mask.test.mjs draws THIS file in node
   (tools/guards/lib/jsxText.mjs) and reads what a player would read, never the source's spelling.

   THE ACTIONS FIRST, ONE COMPACT ROW (the audit of #2673): [Reveal key] [Copy] and, set apart at the
   row's far end, the page's door (`door`: Log out, from AccountPanel.jsx).  Sideways in the game's
   default look the Account page's window is 50 px tall (the band's page under its nav), and the
   first version put the key's heading and cells above Reveal and Log out below the whole card: the
   first view held "YOUR LOGIN KEY" and the tops of four cells, Log out 192 px below the fold, and in
   that look Account's Log out is the only way out of the world.  Now the row is the page's first
   44 px on every device; the heading and the eight cells follow it.  Reveal comes first in the DOM,
   so the page's first focus is Reveal, never Log out.

   `isNew`: an eight-word key (masked until Reveal, cells, its field hidden); an old key keeps its
   one-line field under the row, unmasked (an old key works only on the devices it is played on,
   server/src/devicelock.js, so a look over a shoulder gives nobody the character). */
const BTN = {
  minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 700, borderRadius: 8,
  touchAction: 'manipulation', cursor: 'pointer', whiteSpace: 'nowrap',
};

export function AccountKeyView({ phrase, isNew, revealed, copied, door, inputRef, onReveal, onCopy }) {
  if (!phrase) {
    return (
      /* v2.3.1235: batch-1 rollout — empty state sits directly on the
         sheet: 13/700 secondary message + 12 muted support line, per
         the locked Lantern Slate correction sheet (no big container).
         v2.3.7420: a guest has no key, so nothing to Reveal: the door follows the words. */
      <div data-bt="account-keycard-guest" style={{ padding: '6px 0' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ui-text-secondary)' }}>
          {say(SAY, 'accountKey.guestTitle')}
        </div>
        <div style={{ fontSize: 12, color: 'var(--ui-text-muted)', marginTop: 2 }}>
          {say(SAY, 'accountKey.guestHow')}
        </div>
        {door ? <div data-bt="account-keycard-door" style={{ display: 'flex', marginTop: 10 }}>{door}</div> : null}
      </div>
    );
  }
  /* v2.3.7420: the field is CONTROLLED either way (a key that changes under a mounted card never
     leaves an old value behind): an eight-word key's is empty (a value there is readable from the
     page; Copy's fallback puts the key in for the copy and takes it out again); an old key's is
     the key, its one line the only place it shows. */
  const field = isNew ? (
    <input
      ref={inputRef}
      readOnly
      value=""
      tabIndex={-1}
      aria-hidden="true"
      style={{
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
        opacity: 0, pointerEvents: 'none',
        fontSize: 16, border: 0, padding: 0, margin: 0,
      }}
    />
  ) : (
    <input
      ref={inputRef}
      readOnly
      value={phrase}
      onFocus={(e) => { try { e.target.select(); } catch (err) {} }}
      style={{
        width: '100%', boxSizing: 'border-box', marginBottom: 6,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 16, fontWeight: 700, fontVariantNumeric: 'tabular-nums',
        color: '#EAC675',
        background: 'var(--ui-well)',
        border: '1px solid var(--ui-line-strong)',
        borderRadius: 8,
        padding: '10px 10px',
        minHeight: 44,
      }}
    />
  );
  return (
    /* v2.3.1823: a QA handle.  "The login door must not show this card" is a
       claim about a specific component being absent, and querying for its
       heading text would pass the moment someone rewords the heading. */
    <div data-bt="account-keycard">
      {/* the row: Reveal, Copy, then the door at the far end (wraps under them on a narrow phone) */}
      <div data-bt="account-keycard-row" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'stretch', position: 'relative' }}>
        {isNew ? field : null}
        {/* Reveal / Hide, the deliberate act: a plain outlined button with its own words, nothing like the
            red door.  Its label says the state ("Reveal key" / "Hide key"), so no aria-pressed beside it
            (a reader said "Hide key, pressed"); the game's brass focus ring (game.css .bt-keycard-btn). */}
        {isNew ? (
          <button
            type="button"
            data-bt="account-keycard-reveal"
            className="bt-keycard-btn"
            onClick={onReveal}
            style={{
              ...BTN,
              color: revealed ? '#EAC675' : 'var(--ui-text)',
              background: 'transparent',
              border: `1px solid ${revealed ? '#EAC675' : 'var(--ui-line-strong)'}`,
            }}
          >
            {say(SAY, revealed ? 'accountKey.hide' : 'accountKey.reveal')}
          </button>
        ) : null}
        <button
          type="button"
          data-bt="account-keycard-copy"
          onClick={onCopy}
          className="button-secondary bt-keycard-btn"
          aria-label={say(SAY, 'accountKey.copyKey')}
          style={{ ...BTN, minWidth: 74, color: copied ? '#55B98A' : 'var(--ui-text)' }}
        >
          {say(SAY, copied ? 'accountKey.copied' : 'accountKey.copy')}
        </button>
        {door ? (
          <div data-bt="account-keycard-door" style={{ marginLeft: 'auto', paddingLeft: 12, display: 'flex' }}>{door}</div>
        ) : null}
      </div>
      <div style={{
        fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
        letterSpacing: '.14em', color: 'var(--ui-text-muted)', margin: '10px 0 4px',
      }}>
        {say(SAY, 'accountKey.head')}
      </div>
      {/* ═══ v2.3.3355: A NEW KEY, AS EIGHT WORDS ═══ (server/src/loginkeys.js.)  Laid out
          numbered, the way they are typed.  v2.3.3481: four across where they fit (each cell
          at least 80 px and at least a quarter of the row less its gaps, never more than four:
          4 + 4 on a phone 350 px wide and up and on computers, 3 + 3 + 2 at 320, two by four
          sideways); the order is 1 to 8, row by row (mp-newkey reads it).
          v2.3.7420: drawn through keyCells, masked (four dots, no word) until Reveal. */}
      {isNew ? (
        <ol data-bt="account-keycard-words" data-keyshown={revealed ? '1' : '0'} aria-label={say(SAY, revealed ? 'accountKey.listShown' : 'accountKey.listHidden')} style={{
          listStyle: 'none', margin: '0 0 6px', padding: 0,
          display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(max(80px, calc((100% - 19px) / 4)), 1fr))', gap: '4px 6px',
        }}>
          {keyCells(phrase, revealed).map((c, i) => (
            <li key={i} style={{
              display: 'flex', alignItems: 'baseline', gap: 6, minHeight: 28,
              padding: '4px 6px', borderRadius: 6, background: 'var(--ui-well)',
              border: '1px solid var(--ui-line-strong)',
            }}>
              <span style={{ fontSize: 11, color: 'var(--ui-text-muted)', fontVariantNumeric: 'tabular-nums', minWidth: 12 }}>{c.n}</span>
              <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 16, fontWeight: 700, color: c.word ? '#EAC675' : 'var(--ui-text-muted)', letterSpacing: c.word ? undefined : '.08em' }}>{c.text}</span>
            </li>
          ))}
        </ol>
      ) : field}
      {isNew ? (
        <div data-bt="account-keycard-masknote" style={{ fontSize: 12, color: 'var(--ui-text-muted)', marginTop: 6, lineHeight: 1.4 }}>
          {say(SAY, revealed ? 'accountKey.noteShown' : 'accountKey.noteHidden')}
        </div>
      ) : null}
      <div style={{ fontSize: 12, color: 'var(--ui-text-secondary)', marginTop: 8, lineHeight: 1.4 }}>
        {sayPieces(SAY, 'accountKey.onlyWay', { only: <b key="only">{say(SAY, 'accountKey.only')}</b> })}
      </div>
      {/* v2.3.3344: an old key works only on the devices it is played on
          (server/src/devicelock.js) -- a new one also needs the owner.
          v2.3.3355: a NEW key works on any device (server/src/loginkeys.js) */}
      {isNew ? (
        <div data-bt="account-keycard-device" data-newkey="1" style={{ fontSize: 12, color: 'var(--ui-text-secondary)', marginTop: 6, lineHeight: 1.4 }}>
          {say(SAY, 'accountKey.newKeyAnywhere')}
        </div>
      ) : (
        <div data-bt="account-keycard-device" style={{ fontSize: 12, color: 'var(--ui-text-secondary)', marginTop: 6, lineHeight: 1.4 }}>
          {say(SAY, 'accountKey.oldKeyOwner')}
        </div>
      )}
    </div>
  );
}
