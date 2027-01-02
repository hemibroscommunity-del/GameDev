import { plainSource } from '@/rendering/bronze/plain.mjs';
import React from 'react';
import { BT_AUDIO } from '@/data/index.js';
import { nextSplashPhase } from '@/game/splashScene.js';
import { MainBackgroundScene } from '../splash/MainBackgroundScene.jsx';
import { BUILD_INFO } from '../BuildBadge.jsx';
import { CharacterPicker } from './CharacterPicker.jsx';                 /* v2.3.1923 */
import { rosterFull, rosterCount, ROSTER_MAX } from '@/networking/charRoster.js';  /* v2.3.1923, v2.3.2111 */
import { SAY } from '@/data/say/loginScreen.js';   /* v2.3.6331: its words, in the one table (docs/specs/player-words.md, W1) */
import { say, sayPieces } from '@/game/say.js';

/* ═══ v2.3.1814: THE LOGIN SCREEN ═══
 *
 * Owner: "a new login screen needs to be made (re use the same splash
 * screen).  It should have button for Login (put in key) or create new
 * character.  The button for create new character launches the splash
 * screen where you do the trait picker."
 *
 * Before this, the character creator WAS the front door: every load dropped
 * you straight into the trait picker with an "Already have a character?"
 * link tucked underneath.  That ordering only made sense while a character
 * was something you re-made every session.  Now that name and traits are
 * permanent (server/src/join.js, `char:<id>`), creating one is the rarer
 * act of the two and returning is the common one, so the two get equal
 * billing and the creator sits behind a deliberate choice.
 *
 * SAME SPLASH, deliberately.  This reuses the creator's background art and
 * the `.bt-cc-*` button system rather than introducing a second pre-game
 * look — the owner asked for the same splash screen, and a login door that
 * looks like a different app is the exact complaint that got the account
 * modal restyled in v2.3.1576.
 *
 * Note there is no third "continue as this device's character" button: when
 * this device's key already has a character, the player never reaches this
 * screen at all — they go straight into the game, which is the other half
 * of the owner's ask.
 *
 * ═══ v2.3.1861: ...EXCEPT AFTER A LOGOUT ═══
 * That note was true of every road here but one.  Logging out (v2.3.1840)
 * lands on this screen deliberately, and it KEEPS the key — the passphrase
 * is the character.  So there is exactly one way to stand here holding a
 * character, and from there "Create Character" was a promise the game could
 * not keep: the creator ran, and the worker handed back the stored record
 * anyway (charLock).  The player got their old character wearing a new
 * character's ceremony — which is how a "brand new" character turns up with
 * combat points already on it (mp-freshpoints).
 *
 * Owner: "when you try to create a new character and there's already one
 * just have a pop up notification appear that you already have a character
 * and ask to continue otherwise it'll be overwritten with the new
 * character."  So the button asks first, and both answers now do what they
 * say.
 *
 * ═══ v2.3.1923: ...AND THEN THERE WAS NO OVERWRITING LEFT TO WARN ABOUT ═══
 * Owner: "'Continue' is a better button for launching a window that allows
 * you to enter your passkey if you have a specific character you want to play
 * on another device.  Otherwise it makes sense to just present you with a
 * list of characters you've made (in order of most recent at the top) to
 * choose from to continue playing. ... Up to 10 characters per device.
 * Otherwise it won't let you create new ones."
 *
 * Two things change on this screen, and the second is a consequence of the
 * first.
 *
 * THE KEY BUTTON BECOMES "CONTINUE".  It was named after its mechanism
 * because its mechanism was all it had: the only way back in was to type a
 * Login Key.  Now the device keeps a roster of the characters it has made
 * (src/networking/charRoster.js), so the common road back is picking one off
 * a list and the key box is the road for a character that lives somewhere
 * else.  "Continue" is the name of the thing the player wants; the window
 * behind it holds both ways to get it.
 *
 * THE v2.3.1861 OVERWRITE WARNING IS RETIRED.  It existed because a device
 * held exactly one character and making another replaced it — the dialog was
 * honest about a genuinely destructive act.  With up to ten per device,
 * creating a character no longer costs you one, so the warning would be
 * describing something that does not happen.  What replaces it is the cap:
 * at ten, Create says why it cannot and points at the picker, where deleting
 * a character is how a slot is freed.
 */
export const LoginScreen = ({ onCreateNew, onPlay, checking, fromCreator, onMenuMounted }) => {
  /* ═══ v2.3.2111: IF THIS DEVICE HAS CHARACTERS, THE LIST IS THE DOOR ═══
     Owner: "Can you actually provide a list of characters like you did before
     when people try to join the game ... People will probably have a bunch of
     them."

     Standing on this screen at all means the key this device holds has no
     character behind it — the boot check routes straight into the world when
     it does (BroTown.jsx).  So there are exactly three ways to be here, and
     the list is the right answer to all of them: a build whose origin restored
     a roster it cannot auto-adopt (v2.3.2110/2111), a logout, and a delete of
     the character that was active.  In every one the player is looking for a
     character they already have, and making them find the button that reveals
     the list first was a tap spent on the only thing they came to do.

     NOT WHILE `checking`, and that is not a nicety.  This screen is also what
     renders during the boot check, whose usual answer is "straight into the
     world" — opening the list under it would flash a list at someone who is
     already on their way in, and hand them a row to tap in the window before
     that resolves.  So the list waits for the check to settle into a real
     door, and opens on that edge.

     Once, tracked on a ref: a player who taps Back wanted this screen, and
     re-opening the list under them on the next render would be the screen
     arguing with them. */
  /* ═══ v2.3.2447: ...AND NOW THE LIST WAITS FOR CONTINUE ═══
     Owner: "Player should need to tap continue or create a character."
     v2.3.2111 above opened the list by itself whenever the device had
     characters; the owner has since asked for the opposite -- the door is
     the two buttons, and the list is what Continue does.  The reasoning
     above is kept because it is still true of what the list IS; what changed
     is who opens it.  (Straight-in on load went the same way in BroTown's
     boot check, same version.) */
  const [showPicker, setShowPicker] = React.useState(function () {
    /* One exception, one-shot: the in-world "Switch Bro" button promised the
       list (ZoneHeader set bt_open_list before it navigated here).  Consumed
       on read so the next plain landing is the plain door again.
       v2.3.4123: the in-world door always logs out now and sets nothing, so
       this is only ever false; a stale note left in the tab is still eaten. */
    var note = false;
    try {
      note = sessionStorage.getItem('bt_open_list') === '1';
      sessionStorage.removeItem('bt_open_list');
    } catch (e) { note = false; }
    try { return note && rosterCount() > 0; } catch (e) { return false; }
  });
  /* v2.3.1923: the "this device is full" gate — see the Create button. */
  const [warnFull, setWarnFull] = React.useState(false);
  /* No roster count is held here on purpose.  The picker owns the list while
     it is open and mutates it (delete); a second copy on this screen would
     only exist to go stale.  The one question this screen asks — is the
     device full — is asked at the moment Create is pressed. */

  /* ═══ v2.3.1818: WARM THE CHARACTER WHILE NOBODY IS WAITING ═══
     Owner: "loading character assets seems slow (no char in image)."

     The creator's portrait fetches the body sheet, body-tops.json and the
     trait art on its FIRST draw, and it composites offscreen and blits at
     the end so the previous frame survives a redraw.  On the very first
     draw there is no previous frame — so the stage sits EMPTY for as long
     as those fetches take, which is exactly the blank platform in the
     owner's screenshot.

     This screen is the fix's opportunity as much as its location: until
     v2.3.1814 the creator WAS the landing screen and there was no earlier
     moment to warm anything.  Now a player sits here deciding between two
     buttons, which is dead network time by definition.

     Fire-and-forget, and deliberately not awaited: nothing on this screen
     depends on it, and a slow phone must never have its login button
     gated on prefetching art for a path it might not take.  Everything
     lands in the same image cache drawCharacterPortrait reads, so a hit
     costs nothing and a miss is what we have today. */
  React.useEffect(() => {
    if (plainSource) return;
    let cancelled = false;
    /* Dynamic import so the portrait module is not pulled into the login
       screen's own critical path — the point is to spend IDLE time, not to
       make this screen heavier to show. */
    import('@/rendering/characterPortrait.js').then((m) => {
      if (cancelled || !m || typeof m.prewarmPortraitDirs !== 'function') return;
      /* Read the live catalogs rather than passing nothing: a returning
         player's stored look is already in them (v2.3.1814), so this warms
         the traits they will actually see instead of only the bare body. */
      Promise.all([
        import('@/rendering/traits/hairCatalog.js'),
        import('@/rendering/traits/facialHairCatalog.js'),
        import('@/rendering/traits/headwearCatalog.js'),
        import('@/rendering/traits/eyewearCatalog.js'),   /* v2.3.2361 */
        import('@/rendering/traits/eyeStyleCatalog.js'),   /* v2.3.2643 */
        import('@/rendering/traits/speciesCatalog.js'),   /* v2.3.2682 */
      ]).then(([hair, beard, hat, eyewear, eyeStyle, species]) => {
        if (cancelled) return;
        try {
          m.prewarmPortraitDirs({
            hair: hair.getHair(), facialHair: beard.getFacialHair(), headwear: hat.getHeadwear(),
            eyewear: eyewear.getEyewear(),   /* v2.3.2361 */
            eyeStyle: eyeStyle.getEyeStyle(),   /* v2.3.2643 */
            species: species.getSpecies(),   /* v2.3.2682 */
          });
        } catch (e) { /* a cold cache is the status quo, never an error */ }
      }).catch(() => {});
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  /* v2.3.7500: the roster, portrait and animation are independent. Only
     settling the five plates and the boot check exposes the entry tap. */
  const [phase, dispatch] = React.useReducer(nextSplashPhase, fromCreator || showPicker
    ? nextSplashPhase('SplashLoading', 'back') : 'SplashLoading');
  const [{ decoded, settled }, setProgress] = React.useState({ decoded: 0, settled: 0 });
  const hudRef = React.useRef(null);
  const keyboard = React.useRef(false);
  const inMenu = phase === 'MainMenu';
  React.useEffect(() => {
    if (fromCreator) onMenuMounted?.();
  }, [fromCreator, onMenuMounted]);
  React.useEffect(() => {
    if (!checking && settled === 5) dispatch('ready');
  }, [checking, settled]);
  React.useEffect(() => {
    if (inMenu && keyboard.current) hudRef.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [inMenu]);
  function enter(e) {
    keyboard.current = e.detail === 0;
    try { BT_AUDIO.init(); BT_AUDIO.unlock(); } catch { /* v2.3.7500: silent play */ }
    dispatch('enter');
  }
  return (
    <div className="bt-name-modal bt-login-modal">
      <MainBackgroundScene phase={phase} dispatch={dispatch} onProgress={setProgress}
        hudRef={hudRef} checking={checking} picker={showPicker} />
      {phase === 'SplashLoading' && (
        <div className="bt-splash-loading" role="status">
          {say(SAY, checking && decoded === 5 ? 'loginScreen.checking' : 'loginScreen.booting')}
          <progress max={5} value={decoded} aria-label={say(SAY, 'loginScreen.booting')} />
        </div>
      )}
      {phase === 'TapToStart' && (
        <button className="bt-splash-enter" type="button" data-tut="splash-tap" autoFocus onClick={enter}>
          <span>{say(SAY, 'loginScreen.tapToEnter')}</span>
        </button>
      )}
      {(phase === 'Transitioning' || inMenu) && (
      <div className="bt-login-shell" ref={hudRef}
        aria-hidden={showPicker || warnFull || !inMenu || undefined}
        inert={showPicker || warnFull || !inMenu ? '' : undefined}>
        <div className="bt-login-actions">
          <button
            type="button"
            className="bt-login-btn bt-login-btn--key"
            data-tut="login-key"
            disabled={checking || !inMenu}
            onClick={() => setShowPicker(true)}
          >
            <span>{say(SAY, 'loginScreen.continue')}</span>
          </button>

          <button
            type="button"
            className="bt-login-btn bt-login-btn--new"
            data-tut="login-create"
            disabled={checking || !inMenu}
            /* v2.3.1923: the cap, not the overwrite warning.  Creating a
               character costs nothing you already have until the tenth one,
               and at that point the answer is a real refusal with a way
               out — not a dialog asking permission to destroy something. */
            onClick={() => { if (rosterFull()) setWarnFull(true); else onCreateNew(); }}
          >
            <span>{say(SAY, 'loginScreen.create')}</span>
          </button>
        </div>

        {/* Said once, HERE, rather than after the fact: the key is the
            account, and a player who does not know that loses a character
            to a cleared browser.  The creator never had a good place for
            it — by then you are already halfway through making someone. */}
        <div className="bt-login-note" role="status">
          {say(SAY, checking
            ? 'loginScreen.checking'
            /* v2.3.1823: the owner's own wording, off their art sheet — the
               longer version ran to three lines at the bottom of a phone,
               which is a paragraph competing with the buttons rather than
               the "small unobtrusive text" the brief asked for. */
            : 'loginScreen.keyNote')}
        </div>

        {/* v2.3.2185 (owner: "add the version back to the home splash screen
            somewhere").  It was not deleted — v2.3.221 gated BuildBadge behind
            ?dev=1 so the player-facing build would not carry a debug HUD, and
            the version went with it.  That gate is right for the in-game badge
            and wrong for this screen: the splash is the one surface where
            "which build am I on?" is a QUESTION A PLAYER ASKS, because the
            home-screen icon can hand them a cached bundle (see buildWatch.js —
            a tab left open across a deploy keeps running the old code).
            The SHA, not the version, is what actually identifies a build:
            package.json's number moves by hand and had sat at 2.3.1201 for ~900
            tags, whereas __BUILD_SHA__ comes from `git rev-parse` in the same
            build that emits version.json, so it is the same string buildWatch
            compares.  Both are shown; the sha is the one to read out.
            v2.3.3481 (the 2026-10-19 UI review): and the number is now the
            GAME's -- the newest v2.3.N in the build's commit titles
            (BUILD_INFO.game, vite.config.js GAME_VERSION); it still read
            2.3.2324 on a v2.3.3439 build.  BUILD_INFO.version stays the art's
            `?v=` cache key, above. */}
        {/* v2.3.4333: the owner's mockup, one small white line just above the
            version: where the game runs and what it costs.  v2.3.6340: the
            U+2022 dots are written as themselves in its row
            (src/data/say/loginScreen.js); the build still writes the game's
            script in ASCII (vite.config.js, `charset: 'ascii'`). */}
        <div className="bt-login-tag" data-login-tag="">{say(SAY, 'loginScreen.tagline')}</div>
        <div className="bt-login-ver" title={BUILD_INFO.time ? say(SAY, 'loginScreen.builtAt', { time: BUILD_INFO.time }) : undefined}>
          {say(SAY, 'loginScreen.version', { game: BUILD_INFO.game, sha: BUILD_INFO.sha })}
        </div>
      </div>

      )}

      {warnFull && (
        <div
          className="bt-login-warn-scrim"
          data-tut="login-full-warn"
          onPointerDown={() => setWarnFull(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 9600,
            background: 'rgba(5, 9, 12, 0.62)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 24,
          }}
        >
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              width: 'min(320px, 100%)',
              background: '#1E2E34',
              border: '1px solid rgba(229, 237, 233, 0.16)',
              borderRadius: 12,
              padding: '16px 16px 14px',
              boxShadow: '0 16px 34px rgba(4,7,9,.45)',
              fontFamily: 'Source Sans 3, sans-serif',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 800, color: '#F4F0E7' }}>
              {say(SAY, 'loginScreen.fullTitle')}
            </div>
            <div style={{ fontSize: 13, color: '#B6C1BE', marginTop: 6, lineHeight: 1.35 }}>
              {/* v2.3.2193b: this used to say "Delete one under Continue to
                  make room", and the owner has since removed delete from that
                  window ("Remove the delete character button from this
                  menu").  Nothing else in the game deletes a character, so
                  the sentence was pointing at a control that no longer
                  exists — the one thing a dead end must not do is give
                  directions.  Says the cap plainly instead, until delete has
                  a home again.
                  v2.3.3481 (the 2026-10-19 UI review): it has one -- each
                  card's ••• menu holds "Remove from this device" (CharacterPicker,
                  v2.3.2194, behind a typed "yes"), which frees a slot and keeps
                  the bro behind their Login Key.  So the card gives the way
                  there in the menu's own words (not "Delete", which it does not
                  say); "Choose a bro" below opens that very list. */}
              {sayPieces(SAY, 'loginScreen.fullHow', { max: <b key="max" style={{ color: '#F4F0E7' }}>{ROSTER_MAX}</b> })}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
              {/* Somewhere to GO, not just a refusal.  It used to say
                  "Manage characters", because the picker was where a slot got
                  freed; since v2.3.2193b it cannot free one, so the button
                  offers the thing that screen CAN still do.  Same target, an
                  honest label. */}
              <button
                type="button"
                data-tut="login-full-manage"
                className="bt-chisel bt-chisel--chip"
                style={{ minHeight: 44, fontSize: 14, fontWeight: 800, color: '#F4F0E7' }}
                onClick={() => { setWarnFull(false); setShowPicker(true); }}
              >
                {say(SAY, 'loginScreen.fullChoose')}
              </button>
              <button
                type="button"
                className="bt-chisel bt-chisel--chip"
                style={{ minHeight: 44, fontSize: 13, fontWeight: 800, color: '#B6C1BE' }}
                onClick={() => setWarnFull(false)}
              >
                {say(SAY, 'loginScreen.fullNeverMind')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPicker && (
        <CharacterPicker
          onPlay={onPlay}
          onClose={() => setShowPicker(false)}
        />
      )}
    </div>
  );
};
