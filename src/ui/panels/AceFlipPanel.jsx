import { useRoomShell } from '@/ui/kit/WindowShell.jsx';
import { coinArtFor, COIN_ONE } from '@/game/coinArt.js';   /* v2.3.3734: the owner's coin piles */
import React from 'react';
import { aceFlipBus } from '@/ui/mobile/aceFlipBus.js';
import { ACE_FLIP_MIN_STAKE, ACE_FLIP_RISK_MULT, ACE_FLIP_WIN_CHANCE, aceFlipMaxStake, BT_AUDIO } from '@/data/index.js';
import { portraitDataUrl, portraitOptsFromPeer, portraitHasSubject } from '@/rendering/characterPortrait.js';
import { thumbFor, ITEM_NAMES, TICKET_KEY_PREFIX } from '@/ui/mobile/dash/InventoryPanel.jsx';
import { peerCosmeticsFromWire } from '@/networking/peerCosmetics.js';
import { LitHeadImg } from './useLitHead.js';   /* v2.3.7126: his head lit (card LIT, PR 24) */
import { npcArtUrl } from '@/rendering/npcSprites.js';   /* v2.3.3580: his head, a Hemi Bros portrait now, at the townsfolk's cache-bust */
import { act } from '@/game/actions.js';   /* v2.3.5190: the page's requests leave through the action door (card K PR 7) */
import { SAY } from '@/data/say/aceFlip.js';   /* v2.3.6352: its words, in the one table (docs/specs/player-words.md, W1) */
import { say, sayPieces } from '@/game/say.js';

/* ═══ v2.3.2618: ACE'S COIN FLIP ═══
 *
 * Owner: "Add a new dialog for him.  You can triple your money or lose 3x of
 * your bag (you can only bet what you can lose 3x of).  The odds are 55% him
 * winning, 45% you winning."
 *
 * WHAT THIS FILE IS NOT ALLOWED TO DO: roll, or pay.  It sends a stake and
 * draws whatever comes back.  The coins move on the authoritative
 * player_state echo (ARCHITECTURE-HANDOFF rule 20); `ace_flip_result` only
 * says which way the coin fell so the right strip can play.  The Gamble Hall
 * shipped the other way round once -- the player's own Math.random with a
 * local self-credit -- and gamble.js's header keeps that as the reason this
 * one never will.
 *
 * THE STAKE SLIDER IS CLAMPED BY THE LOSS, NOT THE STAKE.  aceFlipMaxStake is
 * coins/3, because a stake of S risks 3S.  The server re-checks it and simply
 * ignores anything over; the clamp here exists so the player is never offered
 * a bet that would be silently dropped, which reads as a broken button.
 *
 * THE COIN IS A CSS SPRITE WALK over an 11-frame strip, not a GIF and not a
 * per-frame <img> swap: one background-position step per frame off one
 * already-warm image (npcSprites.js NPC_DIALOG_FX; v2.3.5247: warm in the
 * HTTP cache at the address asked for here, decoded when the window shows
 * it, a few ms for one strip, not held decoded for good), so the landing frame
 * cannot arrive late.  It stops ON the last frame rather than looping -- the
 * last frame IS the answer (blue head, or red skull), so looping past it
 * would throw away the only thing the animation is for.
 */
var LS = {
  txt1: '#F4F0E7', txt2: '#B6C1BE', txt3: '#8D9B98', dis: '#667875',
  panel: '#1E2E34', strip: '#27393F', raised: '#293B41', well: '#111E23',
  border: 'rgba(229,237,233,.11)', borderStrong: 'rgba(229,237,233,.20)',
  brass: '#D8AA58', brassFill: 'rgba(216,170,88,.15)', onBrass: '#172126',
  win: '#59BF91', lose: '#D95C54',
  /* v2.3.2622 (owner: "a big YOU LOST! in bold red font ... conversely, if you
     win, a big YOU WON! in bold blue font").  BLUE for the win and RED for the
     loss is not an arbitrary pairing -- it is the coin's own two faces: the win
     strip lands on a BLUE head and the loss strip on a RED skull, so the banner
     and the picture above it agree.
     Both are SAMPLED from the landing frames and then lifted for contrast: the
     raw skull red is #A20B00, which scores 1.73:1 on this panel and is
     unreadable, and the raw head blue #2583C7 only makes 3.44:1.  These score
     5.73:1 and 4.03:1 against the #1E2E34 panel -- the blue clears normal-text
     AA and the red clears the 3:1 bar that large bold text is held to, which is
     what this banner is. */
  bannerWin: '#57ADEA', bannerLose: '#EF5446',
};
var FRAME_W = 128, FRAME_H = 192, FRAMES = 11, STEP_MS = 55;
/* ═══ v2.3.2621: THE COIN GIVES UP ROOM TO THE WORDS ═══
 * Owner: "make the texter larger in the dialog window. Shrink the area of coin
 * flip if need be."  The type went up across the panel and the coin came down
 * to 72% -- 128x192 becomes 92x138, roughly the 54px the larger text needed.
 *
 * SCALED WITH backgroundSize, NOT width/height.  The coin is one frame of an
 * 11-frame STRIP seen through a window, so shrinking the window alone would
 * CROP the frame instead of scaling it: the whole strip has to scale with the
 * window, and the per-frame offset with the strip.  That is why all three
 * numbers are derived here rather than typed at the style site. */
var COIN_SCALE = 0.72;
var COIN_W = Math.round(FRAME_W * COIN_SCALE);
var COIN_H = Math.round(FRAME_H * COIN_SCALE);

/* ═══ v2.3.2621: THE COIN'S OWN SOUND ═══
 * v2.3.2620 had no coin-flip clip to use -- the sfx tree held exactly one coin
 * sample, `coin-pickup`, the jingle for gold being credited -- so the toss
 * borrowed it pitched up as a stand-in.  The owner has now supplied the real
 * thing ("You can use this"), and this is the two-line swap that note promised.
 *
 * TRIMMED AT THE CALL, NOT ON DISK.  The clip is 1.224s but everything audible
 * lands in the first ~0.70s (measured: the strike peaks in the 0.05-0.10s
 * block, the tail is gone by 0.70, the rest is digital silence).  offset skips
 * the few ms of lead-in so the strike is instant on the tap; duration drops the
 * dead tail.  Same technique as the manifest's footstep and mine-strike rows,
 * and it leaves the source file untouched for anyone re-cutting it later.
 * (v2.3.5006: the file's own silence after 0.77 s -- under -80 dBFS -- is now
 * cut on disk too, losslessly at an mp3 frame, to 0.792 s: it was held
 * decoded for good, a pinned sound.  The 0.03 + 0.72 s here ends inside it.)
 *
 * NO pitchVar override is set, so play() applies its own +/-6% wobble -- which
 * is wanted here: this sound fires repeatedly in one sitting, and an identical
 * waveform every time is what makes a repeated sample start to sound fake. */
var TOSS_SFX = 'coin-flip';
var TOSS_OPTS = { vol: 0.5, offset: 0.03, duration: 0.72 };

/* ═══ v2.3.2622: THE VERDICT, SAID LOUDLY ═══
   Owner wanted the outcome to read from across the room rather than as the
   one-line receipt it was ("Heads -- you take 30").  So: the verdict at 34px
   900-weight in the coin's own colour, then what it cost or paid underneath.
   Shared by the gold tab and the items tab so the two can never drift into
   describing the same event differently. */
function verdict(won, detail) {
  return React.createElement('div', {
    style: { textAlign: 'center', margin: '2px 0 13px' },
  },
    React.createElement('div', {
      style: {
        fontSize: 34, fontWeight: 900, letterSpacing: '.04em', lineHeight: 1.05,
        color: won ? LS.bannerWin : LS.bannerLose,
        textShadow: '0 2px 0 rgba(0,0,0,.35)',
      },
    }, say(SAY, won ? 'aceFlip.youWon' : 'aceFlip.youLost')),
    React.createElement('div', {
      style: { marginTop: 5, fontSize: 16, fontWeight: 700, color: won ? LS.bannerWin : LS.bannerLose },
    }, detail));
}

/* v2.3.2622: what actually moved, named.  The owner asked to "list the minus
   of whatever was taken", and for an item wager a bare count ("6 items") does
   not say WHICH six -- the result carries the staked map, so it is spelled out
   and only falls back to a count if the map is somehow missing. */
function itemTally(r) {
  var sign = r.won ? '+' : '−';
  var m = r && r.items;
  var keys = m ? Object.keys(m) : [];
  if (!keys.length) return say(SAY, r.won ? 'aceFlip.itemsWon' : 'aceFlip.itemsLost', { count: r.total || 0 });
  return keys.map(function (k) { return sign + m[k] + ' ' + labelFor(k); }).join(', ');
}

/* v2.3.3734: `have` -- an amount had or won shows the owner's pile for it;
   without it the amount is a stake or a price and shows the one coin */
function gold(amount, size, color, have) {
  return React.createElement('span', {
    style: { display: 'inline-flex', alignItems: 'center', gap: 4, color: color || LS.brass, fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: size || 14 },
  }, React.createElement('img', {
    src: have != null ? coinArtFor(have) : COIN_ONE, alt: '', draggable: false,
    style: { width: 15, height: 15, objectFit: 'contain' },
    onError: function (e) { e.currentTarget.replaceWith(document.createTextNode('🪙')); },
  }), amount);
}

/* The bag's keys are identifiers, not labels ('cooked_fish_bass').  Same
   shape as TradeWindowPanel's own labelFor -- panel-local by precedent,
   because the one shared prettyName is private to ItemDetailPopup. */
function labelFor(k) {
  if (ITEM_NAMES[k]) return ITEM_NAMES[k];
  return String(k || '')
    .replace(/^(fish|cooked_fish|wood|ore|herb|remnants)_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, function (c) { return c.toUpperCase(); });
}

/* ═══ THE PFP BESIDE EACH RECORD ═══
   Owner: "Have it list the player pfp next to the record too."
   Rendered from the `look` the server snapshotted into the row, through the
   SAME recipe every other peer portrait uses (portraitOptsFromPeer ->
   portraitDataUrl, as InspectPlayerPanel and the trade window do) -- so a
   face on this board cannot drift from the same player's face anywhere else,
   and no image bytes had to be stored to get it.  portraitHasSubject rejects
   a row whose look is empty (a legacy record, or a player who joined before
   character records existed); those fall back to a letter tile, which is the
   honest answer rather than a default body that is nobody.

   THE LOOK ARRIVES IN WIRE KEYS AND MUST BE RENAMED FIRST.  char:<pid>.look is
   built from JOIN_COSMETIC_KEYS (join.js), which are the SHORT wire names --
   sk, hr, hw, fh, st -- while portraitOptsFromPeer and portraitHasSubject both
   read the LONG renderer fields (skin, hair, headwear, facialhair, shirt).
   Handing the stored look straight to them silently fails every test in
   portraitHasSubject, so EVERY row would have shown a letter tile forever and
   the feature would have looked simply broken rather than wrong.
   peerCosmeticsFromWire is the one rename table for exactly this (v2.3.1961,
   the same call the join snapshot and the 2s relay make), so it is used here
   rather than a second mapping that could drift from it. */
function useBoardFaces(rows) {
  var _s = React.useState({});
  var faces = _s[0], setFaces = _s[1];
  var sig = rows.map(function (r) { return r && r.pid; }).join(',');
  React.useEffect(function () {
    var alive = true;
    rows.forEach(function (r) {
      if (!r || !r.pid || !r.look) return;
      var cos = peerCosmeticsFromWire(r.look);
      if (!portraitHasSubject(cos)) return;
      try {
        portraitDataUrl(portraitOptsFromPeer(cos), true)
          .then(function (u) {
            if (alive && u) setFaces(function (m) { var n = Object.assign({}, m); n[r.pid] = u; return n; });
          })
          .catch(function () {});
      } catch (e) { /* a portrait is never worth taking the board down for */ }
    });
    return function () { alive = false; };
  }, [sig]);
  return faces;
}

export function AceFlipPanel() {
  var bus = React.useSyncExternalStore(aceFlipBus.subscribe, function () { return aceFlipBus.open; });
  var _v = React.useState(0); var bump = _v[1];
  React.useEffect(function () { return aceFlipBus.subscribe(function () { bump(function (n) { return n + 1; }); }); }, []);

  /* The coin's current frame. Driven by a timer that starts when a flip is
     sent and is cleared on unmount -- a stray interval left running behind a
     closed panel is a leak that only shows up as a slow tab an hour later. */
  var _f = React.useState(0); var frame = _f[0], setFrame = _f[1];
  var spinning = aceFlipBus.pending;
  var settledAt = aceFlipBus.settled;
  React.useEffect(function () {
    if (!aceFlipBus.open) return undefined;
    var id = setInterval(function () {
      setFrame(function (n) {
        /* While the answer is in flight the coin spins through the EDGE-ON
           frames only (1..6): the face frames are the answer, and showing one
           before the server has spoken would be the panel guessing. */
        if (aceFlipBus.pending) return n >= 6 ? 1 : n + 1;
        if (aceFlipBus.result) return n < FRAMES - 1 ? n + 1 : FRAMES - 1;
        return 0;
      });
    }, STEP_MS);
    return function () { clearInterval(id); };
  }, [bus, settledAt, spinning]);
  React.useEffect(function () { if (aceFlipBus.pending) setFrame(1); }, [spinning]);

  /* ═══ THE SILENT-REFUSAL TIMEOUT ═══
     The server IGNORES an invalid request rather than answering it (gamble.js:
     answering would make the handler a probe oracle).  That is right, and it
     means a refused flip produces no event at all -- so without this the coin
     spins and the button reads "Flipping..." forever, which is the worst of
     both worlds: it looks like the bet was taken.  Caught in the v2.3.2618
     smoke test, where a stake the CLIENT thought was affordable was refused by
     the server whose coins are the real ones (rule 20, and exactly the drift
     this timeout has to survive).  Long enough that a slow round-trip is never
     mistaken for a refusal. */
  React.useEffect(function () {
    if (!aceFlipBus.pending) return undefined;
    var id = setTimeout(function () {
      if (!aceFlipBus.pending) return;
      aceFlipBus.setPending(false);
      /* v2.3.4025: Ace's words said plainly (docs/specs/plain-words.md) */
      aceFlipBus.setNote(say(SAY, 'aceFlip.noteRefused'));
    }, 6000);
    return function () { clearTimeout(id); };
  }, [spinning]);

  /* BEFORE the early return, and that is not style: this component returns
     null whenever the dialog is shut, so a hook called after that line runs on
     some renders and not others -- the Rules-of-Hooks crash TradeWindowPanel's
     own header records having hit five times. */
  var boardRows = (aceFlipBus.board.wins || []).concat(aceFlipBus.board.losses || []);
  var faces = useBoardFaces(boardRows);

  const mode = useRoomShell(aceFlipBus.open);
  if (!aceFlipBus.open) return null;

  var S = typeof window !== 'undefined' && window._gameState ? window._gameState.current : null;
  var coins = (S && S.rpg && S.rpg.coins) || 0;
  var maxStake = aceFlipMaxStake(coins);
  var stake = Math.min(aceFlipBus.stake, maxStake);
  var risk = stake * ACE_FLIP_RISK_MULT;
  var canFlip = stake >= ACE_FLIP_MIN_STAKE && risk <= coins && !aceFlipBus.pending;
  /* v2.3.3481: the 2026-10-19 UI review -- his window always opens at a stake
     of 0 (BroTown's tap and desktopControls' E both setStake(0)), so the Win
     and Lose boxes read a green "+0" and a red "-0" before anything was
     chosen.  Until a stake is picked they say "—" in the quiet grey. */
  var picked = stake >= ACE_FLIP_MIN_STAKE;
  /* ═══ THE ODDS ARE DERIVED, NOT TYPED ═══
     Owner asked Ace to say the split out loud.  Both numbers come off
     ACE_FLIP_WIN_CHANCE (the mirror of the server's own constant) rather than
     being written as "45" and "55" in three places, because a hardcoded
     percentage does not fail loudly when the constant is retuned -- it just
     quietly starts lying to the player about a bet they are about to take.
     The stat boxes below read the same two values for the same reason. */
  var youPct = Math.round(ACE_FLIP_WIN_CHANCE * 100);
  var acePct = 100 - youPct;
  var res = aceFlipBus.result;
  /* v2.3.5247: the address the loading screen warmed (npcSprites.js
     NPC_DIALOG_FX, through npcArtUrl): without its `?v=` the coin was
     fetched the first time it flew */
  var strip = npcArtUrl(res && res.won ? '/sprites/fx/coinflip-win.webp' : '/sprites/fx/coinflip-lose.webp');

  var close = function () { aceFlipBus.setOpen(false); };
  var send = function () {
    if (!canFlip) return;
    var st = S;
    if (!st || !st._serverCaps || !st._serverCaps.aceFlip) {
      /* Deploy-order safety (rule 19): a worker that has not advertised the
         flag has no case for ace_flip_request and would REBROADCAST the stake
         to the room while settling nothing. Say so rather than send. */
      aceFlipBus.setNote(say(SAY, 'aceFlip.noteClosed'));
      return;
    }
    aceFlipBus.setNote('');
    aceFlipBus.setPending(true);
    /* v2.3.5006: the win's marimba decoded while the coin is in the air (no
       longer held decoded for good: data/sfxCache.js AHEAD), asked for before
       the worker can answer */
    try { BT_AUDIO.sfxAhead('flip'); } catch (_a) { /* sound only */ }
    try {
      act('ace_flip_request', { stake: stake });   /* v2.3.5190: through the action door (actions.js) */
      try { BT_AUDIO.play(TOSS_SFX, TOSS_OPTS); } catch (_s) { /* never hold a bet on a sound */ }
    } catch (e) { aceFlipBus.setPending(false); }
  };

  /* ── v2.3.2619: the item wager ── */
  var bag = (S && S.rpg && S.rpg.inventory) || {};
  var bagKeys = Object.keys(bag).filter(function (k) {
    return (Number(bag[k]) || 0) > 0
      && k !== '__proto__' && k !== 'constructor' && k !== 'prototype'
      /* v2.3.3173: never a golden ticket -- the worker refuses one as a stake
         (gamble.js: a won wager doubled a capped prize), so offering it here
         only left a ticket-only bet spinning until the timeout. */
      && k.indexOf(TICKET_KEY_PREFIX) !== 0;
  }).sort();
  var staged = aceFlipBus.items;
  var stagedKeys = Object.keys(staged);
  var stagedTotal = stagedKeys.reduce(function (n, k) { return n + (staged[k] || 0); }, 0);
  var itemsOk = (S && S._serverCaps && S._serverCaps.aceItems);
  var canWager = stagedTotal > 0 && !aceFlipBus.pending;

  var sendItems = function () {
    if (!canWager) return;
    if (!itemsOk) {
      aceFlipBus.setNote(say(SAY, 'aceFlip.noteGoldOnly'));
      return;
    }
    var out = {};
    stagedKeys.forEach(function (k) { out[k] = staged[k]; });
    aceFlipBus.setNote('');
    aceFlipBus.setPending(true);
    try { BT_AUDIO.sfxAhead('flip'); } catch (_a) { /* sound only (v2.3.5006, as the gold flip's) */ }
    try {
      act('ace_item_flip_request', { items: out });   /* v2.3.5190: through the action door (actions.js) */
      try { BT_AUDIO.play(TOSS_SFX, TOSS_OPTS); } catch (_s) { /* never hold a bet on a sound */ }
    } catch (e) { aceFlipBus.setPending(false); }
  };

  var tab = function (id, label) {
    var on = aceFlipBus.mode === id;
    return React.createElement('button', {
      key: id, 'data-ace-tab': id, 'aria-pressed': on,
      onClick: function () {
        aceFlipBus.setMode(id);
        /* Ask for a fresh board when the Records tab is opened: it arrives on
           join and after each flip, so another player's record set while this
           dialog sat open would otherwise not be here. */
        if (id === 'records' && itemsOk && S && S.channel) {
          try { act('ace_board_request', {}); } catch (e) {}   /* v2.3.5190: through the action door (actions.js) */
        }
      },
      style: {
        flex: 1, padding: '9px 4px', border: 'none', cursor: 'pointer',
        background: on ? LS.panel : 'transparent',
        color: on ? LS.brass : LS.txt3,
        borderBottom: '2px solid ' + (on ? LS.brass : 'transparent'),
        fontSize: 13.5, fontWeight: 700, letterSpacing: '.10em', textTransform: 'uppercase',
      },
    }, label);
  };

  var itemRow = function (k) {
    var held = Math.floor(Number(bag[k]) || 0);
    var q = staged[k] || 0;
    var step = function (d) {
      return function () { aceFlipBus.stageItem(k, Math.max(0, Math.min(held, q + d))); };
    };
    return React.createElement('div', {
      key: k,
      style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 9, background: q > 0 ? LS.brassFill : 'transparent', border: '1px solid ' + (q > 0 ? LS.brass : LS.border), marginBottom: 5 },
    },
      React.createElement('img', {
        src: thumbFor(k), alt: '', draggable: false,
        style: { width: 26, height: 26, objectFit: 'contain', flexShrink: 0 },
        onError: function (e) { e.currentTarget.style.visibility = 'hidden'; },
      }),
      React.createElement('div', { style: { flex: 1, minWidth: 0 } },
        React.createElement('div', { style: { fontSize: 14, color: LS.txt1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, labelFor(k)),
        React.createElement('div', { style: { fontSize: 12, color: LS.txt3 } }, say(SAY, 'aceFlip.have', { held: held }))),
      React.createElement('button', { onClick: step(-1), disabled: q <= 0 || aceFlipBus.pending, style: { width: 26, height: 26, borderRadius: 7, border: '1px solid ' + LS.borderStrong, background: 'transparent', color: q > 0 ? LS.txt1 : LS.dis, fontSize: 15, lineHeight: 1, cursor: 'pointer' } }, '\u2212'),
      React.createElement('span', { style: { minWidth: 26, textAlign: 'center', fontSize: 13, fontWeight: 700, color: q > 0 ? LS.brass : LS.dis, fontVariantNumeric: 'tabular-nums' } }, q),
      React.createElement('button', { onClick: step(1), disabled: q >= held || aceFlipBus.pending, style: { width: 26, height: 26, borderRadius: 7, border: '1px solid ' + LS.borderStrong, background: 'transparent', color: q < held ? LS.txt1 : LS.dis, fontSize: 15, lineHeight: 1, cursor: 'pointer' } }, '+'),
      React.createElement('button', { onClick: function () { aceFlipBus.stageItem(k, held); }, disabled: q >= held || aceFlipBus.pending, style: { padding: '4px 7px', borderRadius: 7, border: '1px solid ' + LS.borderStrong, background: 'transparent', color: q < held ? LS.txt2 : LS.dis, fontSize: 10.5, fontWeight: 700, cursor: 'pointer' } }, say(SAY, 'aceFlip.all')));
  };

  var boardRow = function (r, i, isWin) {
    var face = r && faces[r.pid];
    return React.createElement('div', {
      key: (r && r.pid) || i,
      style: { display: 'flex', alignItems: 'center', gap: 9, padding: '6px 8px', borderRadius: 9, background: i % 2 ? 'transparent' : LS.raised, marginBottom: 3 },
    },
      React.createElement('span', { style: { width: 18, textAlign: 'right', fontSize: 13, fontWeight: 700, color: LS.txt3, fontVariantNumeric: 'tabular-nums' } }, i + 1),
      face
        ? React.createElement('img', { src: face, alt: '', draggable: false, style: { width: 30, height: 30, borderRadius: 7, objectFit: 'cover', background: LS.well, flexShrink: 0 } })
        : React.createElement('div', { style: { width: 30, height: 30, borderRadius: 7, background: LS.well, color: LS.txt3, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, flexShrink: 0 } }, String((r && r.name) || '?').slice(0, 1).toUpperCase()),
      React.createElement('div', { style: { flex: 1, minWidth: 0, fontSize: 14.5, color: LS.txt1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, (r && r.name) || say(SAY, 'aceFlip.noName')),
      gold((isWin ? '+' : '-') + ((r && r.amount) || 0), 14.5, isWin ? LS.win : LS.lose, (r && r.amount) || 0));
  };

  var boardList = function (rows, isWin, title) {
    return React.createElement('div', { style: { marginBottom: 14 } },
      React.createElement('div', { style: { fontSize: 12.5, fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', color: isWin ? LS.win : LS.lose, marginBottom: 7 } }, title),
      rows.length
        ? rows.map(function (r, i) { return boardRow(r, i, isWin); })
        : React.createElement('div', { style: { fontSize: 14, color: LS.txt3, padding: '8px 2px' } }, say(SAY, 'aceFlip.bookEmpty')));
  };

  var chip = function (label, value, active) {
    return React.createElement('button', {
      key: label, disabled: aceFlipBus.pending || value < ACE_FLIP_MIN_STAKE,
      onClick: function () { aceFlipBus.setStake(value); },
      style: {
        flex: 1, minWidth: 0, padding: '9px 4px', borderRadius: 9, cursor: 'pointer',
        border: '1px solid ' + (active ? LS.brass : LS.borderStrong),
        background: active ? LS.brassFill : 'transparent',
        color: value < ACE_FLIP_MIN_STAKE ? LS.dis : (active ? LS.brass : LS.txt2),
        fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums',
      },
    }, label);
  };

  return React.createElement('div', {
    onClick: close,
    'data-ace-layout': mode,
    'data-ace-flip': '',   /* v2.3.3407: the minimap's open button stands aside under it (game.css) */
    style: { position: 'fixed', inset: 0, zIndex: 4000, background: 'rgba(8,14,17,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 },
  }, React.createElement('div', {
    onClick: function (e) { e.stopPropagation(); },
    /* ═══ v2.3.3407: THE WINDOW FITS THE SCREEN, ITS BODY SCROLLS ═══
       The owner: "Make sure all actions/buttons can be completed in landscape
       mode."  On a phone held sideways (390px tall) this card is ~600px:
       centred on a scrim that does not scroll, its tabs ran off the top and
       its Flip button off the bottom, so the coin could not be flipped (the UI
       review's numbered pictures, tools/qa/ui-review).  Held to the screen
       now, a column: his header and the tabs stay, the face below them
       scrolls.  An upright phone has the room and looks as it did. */
    style: { width: '100%', maxWidth: 410, maxHeight: '100%', display: 'flex', flexDirection: 'column', background: LS.panel, borderRadius: 14, overflow: 'hidden', border: '1px solid ' + LS.border, boxShadow: '0 18px 48px rgba(0,0,0,.5)' },
  },
    /* ── header: his own portrait, so the face in the chip is the man outside ── */
    React.createElement('div', {
      style: { flex: 'none', display: 'flex', alignItems: 'center', gap: 11, padding: '11px 14px', background: LS.strip, borderBottom: '1px solid ' + LS.border },
    },
      React.createElement(LitHeadImg, {   /* v2.3.7126: lit */
        src: npcArtUrl('/sprites/npc/cardsharp-bro-head.webp'), alt: '', draggable: false,
        /* v2.3.2621 (owner: "map the joker profile picture bigger"): 42 -> 64.
           The file is 192px of real portrait art, so this shows more of what
           is already there rather than upscaling it. */
        /* v2.3.3580: a Hemi Bros portrait (tools/qa/nft_portraits.py), 32 x 32
           pixels: at 64 px two CSS px each, drawn pixelated -- crisp on any
           screen, where the browser's smoothing blurred every edge on all but
           a 3x phone */
        style: { width: 64, height: 64, borderRadius: 10, objectFit: 'cover', imageRendering: 'pixelated', background: LS.well, flexShrink: 0 },
        onError: function (e) { e.currentTarget.replaceWith(document.createTextNode('🃏')); },
      }),
      React.createElement('div', { style: { minWidth: 0, flex: 1 } },
        React.createElement('div', { style: { fontSize: 17, fontWeight: 700, letterSpacing: '.10em', textTransform: 'uppercase', color: LS.txt1 } }, say(SAY, 'aceFlip.name')),
        React.createElement('div', { style: { fontSize: 13.5, color: LS.txt3, marginTop: 2 } }, say(SAY, 'aceFlip.role'))),
      React.createElement('button', {
        onClick: close, 'aria-label': say(SAY, 'aceFlip.close'),
        /* v2.3.3481: the 2026-10-19 UI review -- the ✕ is 18 x 28, under the
           44 px touch floor: an invisible ring makes the press 44 x 44 with
           no change to how it looks (game.css .bt-ace-close; ::before, as
           ::after is the computer's Esc key cap).
           v2.3.3522: the owner, playtesting -- "Vendor menus need a more
           prominent escape icon in the corner": a bare grey "×" was the
           faintest of the three; it is the windows' one big ✕ now (game.css
           .bt-xclose, its own 44 px ring on ::before as this one's was) */
        className: 'bt-xclose',
        /* v2.3.3407: Esc presses it (game/deskKeys.js) */
        'data-esc': '', 'data-key': 'Esc', 'data-key-at': 'hang', 'data-ace-close': '',
      }, '✕')),

    /* ── v2.3.2619: three faces of the dialog ── */
    React.createElement('div', {
      style: { flex: 'none', display: 'flex', background: LS.strip, borderBottom: '1px solid ' + LS.border },
    }, tab('gold', say(SAY, 'aceFlip.tabGold')), tab('items', say(SAY, 'aceFlip.tabItems')), tab('records', say(SAY, 'aceFlip.tabRecords'))),

    aceFlipBus.mode === 'records' ? React.createElement('div', {
      style: { padding: '13px 14px 15px', maxHeight: '58vh', flex: '1 1 auto', minHeight: 0, overflowY: 'auto' },
    },
      React.createElement('div', { style: { fontSize: 15, color: LS.txt2, lineHeight: 1.5, marginBottom: 13 } },
        say(SAY, 'aceFlip.recordsIntro')),
      boardList(aceFlipBus.board.wins || [], true, say(SAY, 'aceFlip.biggestWins')),
      boardList(aceFlipBus.board.losses || [], false, say(SAY, 'aceFlip.biggestLosses')))

    : aceFlipBus.mode === 'items' ? React.createElement('div', {
      style: { padding: '13px 14px 15px', flex: '1 1 auto', minHeight: 0, overflowY: 'auto' },
    },
      React.createElement('div', { style: { fontSize: 15, color: LS.txt2, lineHeight: 1.5, marginBottom: 12 } },
        aceFlipBus.note
          ? aceFlipBus.note
          : say(SAY, 'aceFlip.itemsIntro', { acePct: acePct, youPct: youPct })),
      aceFlipBus.itemResult && !aceFlipBus.pending
        ? verdict(aceFlipBus.itemResult.won, itemTally(aceFlipBus.itemResult))
        : null,
      React.createElement('div', { style: { maxHeight: '38vh', overflowY: 'auto', marginBottom: 10 } },
        bagKeys.length
          ? bagKeys.map(itemRow)
          : React.createElement('div', { style: { fontSize: 14, color: LS.txt3, padding: '12px 2px', textAlign: 'center' } }, say(SAY, 'aceFlip.bagEmpty'))),
      stagedTotal > 0 ? React.createElement('div', {
        style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 14, color: LS.txt2 },
      },
        React.createElement('span', null, sayPieces(SAY, 'aceFlip.staked', { n: stagedTotal, count: React.createElement('strong', { key: 'count', style: { color: LS.brass } }, stagedTotal) })),
        React.createElement('button', { onClick: function () { aceFlipBus.clearItems(); }, disabled: aceFlipBus.pending, style: { border: 'none', background: 'transparent', color: LS.txt3, fontSize: 11.5, cursor: 'pointer', textDecoration: 'underline' } }, say(SAY, 'aceFlip.clear'))) : null,
      React.createElement('button', {
        onClick: sendItems, disabled: !canWager,
        style: {
          width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', cursor: canWager ? 'pointer' : 'default',
          background: canWager ? LS.brass : 'rgba(216,170,88,.18)', color: canWager ? LS.onBrass : LS.dis,
          fontSize: 16, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase',
        },
      }, aceFlipBus.pending ? say(SAY, 'aceFlip.flipping') : (stagedTotal > 0 ? say(SAY, 'aceFlip.itemsGo', { total: stagedTotal }) : say(SAY, 'aceFlip.stakeSomething'))))

    : React.createElement('div', { className: 'bt-ace-gold', style: { padding: '13px 14px 15px', flex: '1 1 auto', minHeight: 0, overflowY: 'auto' } },
      React.createElement('div', { className: 'bt-ace-stage' },
      React.createElement('div', { style: { fontSize: 15, color: LS.txt2, lineHeight: 1.5, marginBottom: 12 } },
        aceFlipBus.note
          ? aceFlipBus.note
          : say(SAY, 'aceFlip.goldIntro', { mult: ACE_FLIP_RISK_MULT, acePct: acePct, youPct: youPct })),

      /* ── the coin ── */
      React.createElement('div', {
        /* v2.3.3481: the 2026-10-19 UI review -- held sideways the 138 px well
           pushed the stake chips and the button below the first view.  The
           well is not empty space: it is the coin's toss (it climbs from y 117
           of its frame to y 10 and back), so a short screen shrinks the WHOLE
           coin, arc and all, rather than cropping the frame (game.css
           .bt-ace-coinwell / .bt-ace-coin). */
        className: 'bt-ace-coinwell',
        style: { display: 'flex', justifyContent: 'center', alignItems: 'center', height: COIN_H, background: LS.well, borderRadius: 11, border: '1px solid ' + LS.border, marginBottom: 12, overflow: 'hidden' },
      }, React.createElement('div', {
        className: 'bt-ace-coin',
        style: {
          width: COIN_W, height: COIN_H,
          backgroundImage: 'url(' + strip + ')',
          backgroundRepeat: 'no-repeat',
          /* the WHOLE strip scales, so the window still frames exactly one coin */
          backgroundSize: (COIN_W * FRAMES) + 'px ' + COIN_H + 'px',
          backgroundPosition: '-' + (frame * COIN_W) + 'px 0',
          imageRendering: 'auto',
        },
      })),

      res && !aceFlipBus.pending
        ? verdict(res.won, say(SAY, res.won ? 'aceFlip.goldWon' : 'aceFlip.goldLost', { amount: Math.abs(res.delta || 0) }))
        : null),

      /* ── stake ── */
      React.createElement('div', { className: 'bt-ace-stake' },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 } },
        React.createElement('span', { style: { fontSize: 12.5, fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', color: LS.txt3 } }, say(SAY, 'aceFlip.yourStake')),
        /* v2.3.3481: the 2026-10-19 UI review -- "Bag 2550" beside the top
           bar's "2,550": the balance takes the HUD's own call (ZoneHeader.jsx).
           The stake chips and "Flip for 90g" are amounts, not the balance. */
        React.createElement('span', { style: { fontSize: 12.5, color: LS.txt3 } }, sayPieces(SAY, 'aceFlip.bag', { gold: React.createElement(React.Fragment, { key: 'gold' }, gold(Number(coins).toLocaleString(), 13, undefined, coins)) }))),
      /* THE LADDER IS BUILT, NOT LISTED.  A fixed Min / quarter / half / Max
         row reads as broken on a small bag: at 105 gold the max stake is 35,
         so the quarter is 8 -- BELOW the 10 minimum -- and the row rendered
         "10, 8, 17, Max 35", one of them permanently dead and the whole thing
         out of order.  Filtering under the minimum, de-duplicating and sorting
         gives an honest ascending ladder at every bag size, and collapses to a
         single Max chip on the smallest one that can play at all. */
      React.createElement('div', { className: 'bt-ace-chips', style: { display: 'flex', gap: 6, marginBottom: 9 } },
        [ACE_FLIP_MIN_STAKE, Math.floor(maxStake / 4), Math.floor(maxStake / 2), maxStake]
          .filter(function (v) { return v >= ACE_FLIP_MIN_STAKE && v <= maxStake; })
          .filter(function (v, i, arr) { return arr.indexOf(v) === i; })
          .sort(function (a, b) { return a - b; })
          .map(function (v) { return chip(v === maxStake ? say(SAY, 'aceFlip.max', { stake: v }) : String(v), v, stake === v); })),

      /* The two numbers that matter, stated rather than implied: what you
         win, and what it costs if you don't. */
      React.createElement('div', {
        style: { display: 'flex', gap: 8, marginBottom: 12 },
      },
        React.createElement('div', { style: { flex: 1, background: LS.raised, border: '1px solid ' + LS.border, borderRadius: 9, padding: '8px 10px' } },
          React.createElement('div', { style: { fontSize: 11.5, letterSpacing: '.12em', textTransform: 'uppercase', color: LS.txt3, marginBottom: 3 } }, say(SAY, 'aceFlip.winOdds', { pct: youPct })),
          gold(picked ? '+' + risk : '—', 17, picked ? LS.win : LS.txt3)),
        React.createElement('div', { style: { flex: 1, background: LS.raised, border: '1px solid ' + LS.border, borderRadius: 9, padding: '8px 10px' } },
          React.createElement('div', { style: { fontSize: 11.5, letterSpacing: '.12em', textTransform: 'uppercase', color: LS.txt3, marginBottom: 3 } }, say(SAY, 'aceFlip.loseOdds', { pct: acePct })),
          gold(picked ? '-' + risk : '—', 17, picked ? LS.lose : LS.txt3))),

      maxStake < ACE_FLIP_MIN_STAKE ? React.createElement('div', {
        style: { fontSize: 14, color: LS.lose, textAlign: 'center', padding: '10px 0' },
      }, sayPieces(SAY, 'aceFlip.needGold', { gold: React.createElement(React.Fragment, { key: 'gold' }, gold(ACE_FLIP_MIN_STAKE * ACE_FLIP_RISK_MULT, 14, LS.lose)) }))
        : React.createElement('button', {
          'data-ace-go': '', onClick: send, disabled: !canFlip,
          style: {
            width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', cursor: canFlip ? 'pointer' : 'default',
            background: canFlip ? LS.brass : 'rgba(216,170,88,.18)', color: canFlip ? LS.onBrass : LS.dis,
            fontSize: 16, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase',
          },
        }, aceFlipBus.pending ? say(SAY, 'aceFlip.flipping') : (stake < ACE_FLIP_MIN_STAKE ? say(SAY, 'aceFlip.pickStake') : say(SAY, 'aceFlip.flipFor', { risk: risk })))))));
}
