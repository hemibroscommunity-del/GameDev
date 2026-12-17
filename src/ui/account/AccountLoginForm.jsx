import React, { useState } from 'react';
import { normalizeLoginKey, normalizeNewKey, isNewKey, checkAccountLogin, applyAccountLogin, getBtPassphrase } from '@/networking/index.js';
import { rememberChar } from '@/networking/charRoster.js'; /* v2.3.1923 */
import { SAY } from '@/data/say/accountLogin.js';   /* v2.3.6354: its words, in the one table (docs/specs/player-words.md, W1) */
import { say, sayPieces } from '@/game/say.js';

/* v2.3.1143: Login Key entry flow (see docs/specs/account-login.md).
   State machine: idle -> checking -> confirm | error -> switching.
   The typed key is validated by POST /api/account/login BEFORE anything
   is written to localStorage -- a blind write+reload would either
   destroy this device's current key (join_rejected auto-regen) or
   silently first-join-lock a fresh character on a typo.  The switch
   only happens after the server confirms exists:true AND the player
   taps Continue on the preview. */

/* v2.3.6354: the words from the one table, read once at load (no "tap" in
   them); the codes are the worker's and stay.  `device` stays written here:
   server/test/device-words.test.mjs reads it from this file. */
const ERROR_COPY = {
  notfound: say(SAY, 'accountLogin.errNotFound'),
  auth: say(SAY, 'accountLogin.errAuth'),
  locked: say(SAY, 'accountLogin.errLocked'),
  rate: say(SAY, 'accountLogin.errRate'),
  unavailable: say(SAY, 'accountLogin.errUnavailable'),
  bad_request: say(SAY, 'accountLogin.errBadRequest'),
  same: say(SAY, 'accountLogin.errSame'),
  /* v2.3.3344: the right key, from a device the character was never played on
     (server/src/devicelock.js) -- the code is the player's id, for the owner */
  /* v2.3.6020 (card RV): an old key is never let in on a new device now
     (`oldkeyheld`); a new Login Key is the way (DeviceScreen.js says why) */
  device: 'This character can only be played on a device it was played on before, or with its new Login Key. Use the Login Key on the Account card of a device you play it on, or ask the game\u2019s owner for one and give them this code:',
  /* v2.3.3355: an old key whose character has a new one now (a new character's
     first key, or the owner's "Give it a new key"; server/src/loginkeys.js) */
  keychanged: say(SAY, 'accountLogin.errKeyChanged'),
};

/* ═══ v2.3.1823: THE LOGIN DOOR DOES NOT ASK TWICE ═══
 *
 * Owner: "make it so that when you enter your character key you just
 * immediately join the game.  Right now it's broken and does nothing after
 * you enter it."
 *
 * The confirm step below (v2.3.1143) exists to protect something real: from
 * the IN-GAME Account panel, entering another character's key signs THIS
 * device's character out, and its key is gone unless you wrote it down.  The
 * preview + Continue is what stops that being a one-tap accident.
 *
 * None of that is true on the login screen.  You are standing there
 * BECAUSE this device has no character — there is nothing to sign out and
 * nothing to lose, so the second tap is pure friction, and (the owner's
 * report) it reads as the form having done nothing at all: you type the key,
 * the button says "Checking…", and then the same modal is still sitting
 * there with a question in it rather than a game.
 *
 * So the guard follows the risk instead of the form: `immediate` skips
 * straight to the switch, and only the login door passes it.  The in-game
 * panel is untouched.
 */
/* ═══ v2.3.1923: A KEY THAT WORKS JOINS THE ROSTER ═══
   applyAccountLogin RELOADS the page, so this has to happen before it or it
   does not happen at all.  The preview the server just returned carries the
   name and level, which is why a character brought over by key arrives in
   the picker already labelled instead of needing its own lookup.

   This is also what retires the old one-in-one-out behaviour: before the
   roster, switching keys stashed the outgoing one in `bt_passphrase_prev`
   and the NEXT switch overwrote that stash, losing the first character for
   anyone who had not written its key down.  Both keys are now rows in a
   list. */
function _remember(key, preview, id) {
  try {
    /* v2.3.3355: and a new key's id, as the door said (it is not made from the key) */
    rememberChar(key, { name: (preview && preview.name) || '', level: (preview && preview.level) || 0, id: id || undefined });
  } catch (e) { /* a roster write must never block a login that already worked */ }
}

export const AccountLoginForm = ({ immediate = false }) => {
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | checking | confirm | switching
  const [error, setError] = useState('');
  const [found, setFound] = useState(null);   // { key, preview }

  const submit = async () => {
    if (phase === 'checking' || phase === 'switching') return;
    /* v2.3.3355: a new key (eight words) in its own spelling -- any spaces,
       dashes or capitals -- an old key exactly as before (its id is made from
       its exact text) */
    const _nk = normalizeNewKey(input);
    const key = isNewKey(_nk) ? _nk : normalizeLoginKey(input);
    if (!key) return;
    setError('');
    if (key === getBtPassphrase()) { setError(ERROR_COPY.same); return; }
    setPhase('checking');
    const res = await checkAccountLogin(key);
    /* v2.3.3344: a key this device could not play -- say so, and switch
       nothing (its join would only be refused) */
    if (res.ok && res.exists && res.device === 'unknown') {
      setPhase('idle');
      setError(ERROR_COPY.device + ' ' + (res.id || ''));
      return;
    }
    if (res.ok && res.exists) {
      /* v2.3.1823: on the login door, a key that checks out IS the answer.
         setPhase before applying so the button reads "Switching…" for the
         moment before the reload — applyAccountLogin reloads the page, and
         a button still saying "Checking…" while the screen sits there is the
         exact "it does nothing" the owner reported. */
      if (immediate) {
        setFound({ key, preview: res.preview || {}, id: res.kv === 2 ? res.id : null });
        setPhase('switching');
        _remember(key, res.preview, res.kv === 2 ? res.id : null);
        applyAccountLogin(key, res.kv === 2 ? res.id : undefined);
        return;
      }
      setFound({ key, preview: res.preview || {}, id: res.kv === 2 ? res.id : null });
      setPhase('confirm');
      return;
    }
    setPhase('idle');
    if (res.ok && res.exists === false) setError(ERROR_COPY.notfound);
    else setError(ERROR_COPY[res.reason] || ERROR_COPY.unavailable);
  };

  const confirm = () => {
    if (!found) return;
    setPhase('switching');
    _remember(found.key, found.preview, found.id);
    applyAccountLogin(found.key, found.id || undefined); // stashes the old key, writes, reloads
  };

  /* v2.3.1823: in immediate mode 'switching' must NOT render the confirm
     view — the page is already reloading, and flashing a "Continue as your
     Lv 3 character?" card on the way out is the same double-ask by another
     name.  Show the plain form with a working label instead. */
  if (phase === 'confirm' || (phase === 'switching' && !immediate)) {
    const lvl = (found && found.preview && found.preview.level) || 1;
    const created = found && found.preview && found.preview.createdAt
      ? new Date(found.preview.createdAt).toLocaleDateString() : null;
    const curKey = getBtPassphrase();
    /* v2.3.1235: batch-1 rollout — confirm view still wore the retired
       navy theme (#3ddc97 filled-green Continue, white-alpha Cancel,
       #ffb84d amber, a ✓ glyph in chrome).  Now on the locked sheet:
       Continue is THE one gold primary on this surface (it commits the
       device switch), Cancel is the standard secondary, the found line
       uses the approved positive token as text only, and the sign-out
       warning is 12px secondary copy.  All three handlers + the state
       machine are byte-identical. */
    return (
      <div>
        <div style={{ fontSize: 16, color: '#55B98A', fontWeight: 700, marginBottom: 6 }}>
          {say(SAY, 'accountLogin.found')}
        </div>
        <div style={{ fontSize: 13, color: 'var(--ui-text)', lineHeight: 1.45, marginBottom: 8 }}>
          {sayPieces(SAY, 'accountLogin.continueAs', { level: <b key="level">{say(SAY, 'accountLogin.level', { lvl })}</b>,
            created: created ? say(SAY, 'accountLogin.created', { date: created }) : '' })}
        </div>
        {curKey && curKey !== (found && found.key) && (
          <div style={{ fontSize: 12, color: 'var(--ui-text-secondary)', lineHeight: 1.4, marginBottom: 10 }}>
            {/* v2.3.7420 (card ACC; the audit of #2673): no longer prints this character's whole key while the card above masks it */}
            {say(SAY, 'accountLogin.signOutWarn')}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={confirm}
            disabled={phase === 'switching'}
            className="button-primary"
            style={{
              flex: 1, minHeight: 44, padding: '11px 0', fontSize: 15,
              opacity: phase === 'switching' ? 0.6 : 1,
            }}
          >
            {say(SAY, phase === 'switching' ? 'accountLogin.switching' : 'accountLogin.continue')}
          </button>
          <button
            onClick={() => { setPhase('idle'); setFound(null); }}
            disabled={phase === 'switching'}
            className="button-secondary"
            style={{
              flex: 1, minHeight: 44, padding: '11px 0', fontSize: 15,
            }}
          >
            {say(SAY, 'accountLogin.cancel')}
          </button>
        </div>
      </div>
    );
  }

  /* v2.3.1235: batch-1 rollout — idle view off the retired navy theme
     (#5b52ff Log in, #E8EAF8/#ff5e6c text): 11/700 uppercase module
     header, key input in a well trough (16px stays — iOS zoom floor),
     Log in as a 44px secondary button (the gold primary of this flow
     is Continue on the confirm step — one gold per surface), errors in
     the approved danger token as text only.  Handlers byte-identical. */
  return (
    <div>
      <div style={{
        fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
        letterSpacing: '.14em', color: 'var(--ui-text-muted)', marginBottom: 4,
      }}>
        {say(SAY, 'accountLogin.head')}
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          placeholder={say(SAY, 'accountLogin.placeholder')}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          style={{
            flex: 1, minWidth: 0,
            /* 16px floor: iOS Safari auto-zooms inputs with smaller fonts. */
            fontSize: 16,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            color: 'var(--ui-text)',
            background: 'var(--ui-well)',
            border: '1px solid var(--ui-line-strong)',
            borderRadius: 8,
            padding: '10px 10px',
            minHeight: 44,
          }}
        />
        <button
          onClick={submit}
          disabled={phase === 'checking' || phase === 'switching'}
          className="button-secondary"
          style={{
            flexShrink: 0, minHeight: 44,
            fontSize: 15, padding: '0 14px',
            opacity: phase === 'checking' ? 0.6 : 1,
          }}
        >
          {say(SAY, phase === 'switching' ? 'accountLogin.joining' : phase === 'checking' ? 'accountLogin.checking' : 'accountLogin.logIn')}
        </button>
      </div>
      {error && (
        <div style={{ fontSize: 12, color: '#D8635D', marginTop: 6, lineHeight: 1.4 }}>
          {error}
        </div>
      )}
    </div>
  );
};
