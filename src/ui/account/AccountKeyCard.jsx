import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';   /* v2.3.7420: the mask on going to the background paints before the app switcher's snapshot */
import { getBtPassphrase, isNewKey } from '@/networking/index.js';
import { keyReveal, keyMaskOnPage } from '@/game/keyMask.js';   /* v2.3.7420: the key masked until Reveal (card ACC PR 1) */
import { dashMinBus } from '../mobile/dashMinBus.js';       /* v2.3.7420: folding the band masks it again */
import { AccountKeyView } from './AccountKeyView.jsx';   /* v2.3.7420: what it draws, hook-free (key-mask.test draws it) */

/* v2.3.1143: Login Key display card (see docs/specs/account-login.md).
   The silent passphrase IS the account credential; this card is the
   player-facing "save this somewhere" surface.  Clipboard write happens
   inside the tap handler (iOS Safari requires HTTPS + a user gesture);
   the readOnly input is the long-press-copy fallback for browsers where
   navigator.clipboard is unavailable. */
export const AccountKeyCard = ({ door = null } = {}) => {
  const [copied, setCopied] = useState(false);
  /* v2.3.7420 (card ACC PR 1, screen 132): the words are MASKED when the page opens and shown only after
     a Reveal; src/game/keyMask.js holds the one transition.  A page left unmounts this card (state gone,
     masked on return); the band folded and the app going to the background mask it while it stays up.
     `door`: the page's Log out (AccountPanel.jsx), drawn at the far end of the card's top row. */
  const [revealed, setRevealed] = useState(false);
  const inputRef = useRef(null);
  const phrase = getBtPassphrase();
  useEffect(() => {
    const mask = (why) => setRevealed((r) => keyReveal(r, why));
    /* v2.3.7420 (the audit of #2673): on iOS the app switcher snapshots the page as it goes; a plain state
       update paints after, so the snapshot could still hold the words.  flushSync commits the mask in this
       event, before it returns.  (Only here: the fold arrives from the bus, maybe inside React's own work.) */
    const onPage = (e) => {
      const why = keyMaskOnPage(e.type, document.visibilityState);
      if (!why) return;
      try { flushSync(() => mask(why)); } catch (err) { mask(why); }
    };
    document.addEventListener('visibilitychange', onPage);
    window.addEventListener('pagehide', onPage);
    const off = dashMinBus.subscribe((min) => { if (min) mask('fold'); });
    return () => {
      document.removeEventListener('visibilitychange', onPage);
      window.removeEventListener('pagehide', onPage);
      if (typeof off === 'function') off();
    };
  }, []);

  const isNew = !!phrase && isNewKey(phrase);

  const copy = () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(phrase).then(
          () => setCopied(true),
          () => selectFallback(),
        );
      } else {
        selectFallback();
      }
    } catch (e) { selectFallback(); }
    setTimeout(() => setCopied(false), 1600);
  };
  const selectFallback = () => {
    try {
      const el = inputRef.current;
      /* v2.3.7420: an eight-word key's field is EMPTY (a value there is readable from the page), so the
         key goes in for the copy and out again after it, in this one run */
      if (el) {
        if (isNew) el.value = phrase;
        el.focus(); el.select(); document.execCommand && document.execCommand('copy'); setCopied(true);
        if (isNew) { el.blur(); el.value = ''; }
      }
    } catch (e) {}
  };

  /* v2.3.1235: batch-1 rollout — the card still wore the retired navy
     theme.  Now on the locked Lantern Slate sheet: 11/700 uppercase module
     header, the key brass-highlight 16/700 mono in a well trough, Copy a
     44px-tall secondary button (routine/reversible — never gold; the copied
     flash the positive token as text).  Copy/select handlers byte-identical.
     v2.3.7420: the drawing moved to AccountKeyView.jsx. */
  return (
    <AccountKeyView
      phrase={phrase}
      isNew={isNew}
      revealed={revealed}
      copied={copied}
      door={door}
      inputRef={inputRef}
      onReveal={() => setRevealed((r) => keyReveal(r, 'toggle'))}
      onCopy={copy}
    />
  );
};
