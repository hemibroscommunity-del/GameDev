import React from 'react';
import { useModalGuard } from '../mobile/modalGuardBus.js'; /* v2.3.2276 */
import { BT_AUDIO, PVP_THREAT_BASE_COUNTDOWN, PVP_THREAT_COOLDOWN, REPUTATION, ZONES } from '@/data/index.js';
import { _toConsumableArray } from '@/lib/babelHelpers.js';

import { pushDmgPopup } from '@/game/combatHelpers.js';
import { clanPartyOn } from '@/game/alliance.js';   /* v2.3.3321 */
/* v2.3.1981: server-backed mute + the report send (server/src/chatmod.js).
   setMuted still writes the localStorage list this panel's mutedList prop
   is built from, so nothing here changed shape — it just persists now. */
import { setMuted, reportPlayer, chatMuteSettled, isBlockedId } from '@/game/chatMute.js'; /* v2.3.3391: + blockedIdOf; v2.3.4365: isBlockedId, the stored list */
import { setBlock, unblockPlayer } from '../mobile/sheet/friendsModel.js'; /* v2.3.4365: the one writer of the block list */
/* v2.3.1235: Checkpoint B — real pixel-portrait generator + the color-id →
   RGB target transforms it expects (same set the BottomDashboard player
   card uses). */
import { portraitDataUrl, portraitOptsFromPeer, portraitHasSubject } from '../../rendering/characterPortrait.js'; /* v2.3.2193: one shared recipe */
import { hairColorTarget } from '../../rendering/traits/hairColorCatalog.js';
import { hatColorTarget } from '../../rendering/traits/hatColorCatalog.js';
import { facialHairColorTarget } from '../../rendering/traits/facialHairColorCatalog.js';
import { shirtColorTarget } from '../../rendering/traits/shirtColorCatalog.js';
import { PlayerProfilePanel, Lens } from './PlayerProfilePanel.jsx'; /* v2.3.2926 */
import { profileFromPeer, profileFromSelf } from './playerProfile.js'; /* v2.3.2926: the Inspect card's data */
import { dashboardPanelBus } from '../mobile/dashboardPanelBus.js'; /* v2.3.2926: its leaderboard / codex buttons */

/* v2.3.3527: the Achievements page belongs to More (its tile, and the
   "◂ ACHIEVEMENTS" header that carries the AP and the title since the owner's
   ChatGPT review): from a card's title chip or rarest box it opens UNDER More,
   as Life Skills' AP button does.  Opened as a root page it had no header --
   no name on it and no way back to More. */
function openFromCard(id) {
  if (id === 'achievements') {
    dashboardPanelBus.open('more');
    dashboardPanelBus.push('achievements');
    return;
  }
  dashboardPanelBus.open(id);
}
import { portraitSrc } from '../mobile/sheet/portraitStore.js'; /* v2.3.2926: your own portrait, for your own card */
import { act } from '@/game/actions.js';   /* v2.3.5190: the page's requests leave through the action door (card K PR 7) */
import { skullTo } from '@/game/skullDoor.js';   /* v2.3.5533: the fight's page door (card L) */
import { drawAvatar, drawColor } from '@/game/lookForm.js';   /* v2.3.5807 (card RV, S2): another player's avatar and colour only in the game's own forms */
import { SAY } from '@/data/say/inspectPlayer.js';   /* v2.3.6345: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */
import { profileItemSource } from '@/game/gearShowcase.js';   /* v2.3.6689 (card UI2-gear PR 3): the equipment row's road */
import { openItemPage } from '../mobile/dash/itemPageOpen.js';   /* v2.3.6689: the one item page */
import { useDashInspectServe } from '../mobile/dash/dashInspectServe.js';   /* v2.3.6926: the band shows the player (card OG part 5) */

/* v2.3.1917: mirrors GameRoom.OPEN_PVP (server/src/index.js).  While it is
   false the worker refuses pvp_threat and every non-consensual hit, so the
   Threat button below is not rendered.  One constant on each side, named
   the same, so re-enabling is two edits and a search finds both. */
var PVP_OPEN = false;
/* === InspectPlayerPanel — the inspectPlayer modal === */
/* v2.3.887: extracted verbatim from the inspectPlayer JSX subtree in
   BroTown.jsx (the player-inspect / social-actions popup: view another
   player's gear and reputation, friend / mute / block them, or open a
   trade). Behavior-frozen UI decomposition; the `inspectPlayer &&` gate
   stays in BroTown. 13 props: stateRef, inspectPlayer/blockedList/
   clanData/friendsList/mutedList (state) and setBlockedList/
   setFriendsList/setInspectPlayer/setMutedList/setShowTrade/
   setTradeOffer/setTradeTarget (setters). Data imports verified real
   exports; slice/spread-array babel helpers imported; the hoisted
   optional-chaining temp set declared locally. */
/* v2.3.1232: Lantern Slate restyle (docs/LANTERN-SLATE-SPEC.md) —
   presentation only: every social/trade/duel/threat handler and every
   caps gate is unchanged. */
/* v2.3.1235: owner-approved design correction (§7) — presentation only,
   every handler/state read/send byte-identical. Real pixel portrait
   (letter tile only as fallback), Trade the single gold primary, Threat a
   danger OUTLINE. */
/* ═══ v2.3.2926: REBUILT FROM THE OWNER'S MOCKUP ═══
   Owner, first: "Assess the structure of the menu ... a layout and
   representation that would take the least amount of time to make the other
   player understand pertinent information and in the smallest arrangement
   that is still clear and legible."  Then, with a mockup and an icon sheet:
   "Change of plans. like this better."  And for the stats the mockup leaves
   out: "Tapping the character profile picture will bring up a new menu that
   shows stats and equipment.  Don't build it out completely but leave a
   placeholder."
   What the assessment measured, on a real worker with two clients at 390x844
   (the owner's phone) -- the owner's own screenshots showed the SHORT card,
   a peer whose 2s track relay had not landed:
   - with the relay landed (an active player) the old card was 584px, 69% of
     the screen, and hid 88px more under its own fold: Add Friend, Mute, Block
     and Report were all off screen until you scrolled a body with no
     scrollbar; a clan leader lost the clan invite too.  In landscape it was
     257px of card with 415px hidden.
   - actions lived in three places (party top, friend/mute/block and report
     mid-scroll, trade/duel bottom), and "are we friends" existed only as a
     button's wording.
   The mockup, top to bottom:
     head    68px portrait (now the door to the Inspect card), name, an LV pill,
             and the relationship as a badge beside it (🙂 Friend / In party)
     ─ ◆ ─
     tiles   2x2: Invite to Party · Trade / Friend · Duel, the owner's icons
             (public/icons/ui/soc-*.webp, cut by tools/ui/slice-social-icons.mjs)
             -- all four the same weight: the mockup has no gold primary
     ─ ◆ ─
     safety  Mute · Block · Report, outlined, icon + word
   The card no longer carries Equipment / Tier 1 Stats / Record at all; a
   player's gear and record belong to the Inspect card behind the portrait
   (PlayerProfilePanel, built to the owner's second mockup -- a placeholder
   stood there first).  With the sheet gone there is no scroll body, so the
   v2.3.1235 fade and the v2.3.1743 four-row grid it needed are gone with it.
   Corner brackets and the ◆ dividers are the mockup's, drawn in CSS; they are
   the owner's deliberate exception to Lantern Slate's "no decorative
   corners" (recorded in docs/LANTERN-SLATE-SPEC.md, do-not-drift list).
   Presentation only: every click handler below is the code it replaces,
   verbatim; every caps gate is the same gate; every wire send is the same
   send.  Every control carries a stable data-act (TRAPS §29): the mp
   scenarios select by that id, not by the display copy. */

/* v2.3.2926: one of the owner's icons, with the emoji the card used before
   as the fallback if the webp fails (the pattern PartyHUD / TradePanel use).
   A SPAN, not a bare text node, so the fallback keeps the icon's box. */
function socIcon(name, glyph) {
  return /*#__PURE__*/React.createElement("img", {
    className: "bt-pcard-ic",
    src: assetUrl('/icons/ui/soc-' + name + '.webp'),
    alt: "",
    draggable: false,
    onError: function onError(e) {
      var s = document.createElement('span');
      s.className = 'bt-pcard-ic bt-pcard-glyph';
      s.textContent = glyph;
      e.currentTarget.replaceWith(s);
    }
  });
}

export function InspectPlayerPanel(props) {
  /* v2.3.2276: stand the transient world chrome down while this is up.  The
     guard had only ever been pushed by the three trade panels, so the chat
     composer's full-play-area dismiss layer stayed live over a PLAYER menu --
     which is one of the two the owner named. */
  /* ═══ v2.3.6926: THE BAND SHOWS THEM, NOT A WINDOW (card OG part 5; `?dashinspect=0`) ═══
     The owner, 2026-12-01: ""inspect" players just changes the dashboard instead of a new
     overlay menu".  With `inspectDash` (BroTown: src/game/dashInspect.js dashInspectLive) this
     panel draws nothing over the world: it serves the band (dash/dashInspectServe.js) its
     handlers below, unchanged, and the band's panels call them (dash/DashInspect.jsx).  The
     band's "..." sets `popup`: then this is today's whole pop-up again, and its close comes
     back to the band.  Your own card (`self`) is always the window. */
  var _dashOn = !!props.inspectDash && !!props.inspectPlayer && !props.inspectPlayer.self;
  var _popped = !!(props.inspectPlayer && props.inspectPlayer.popup);
  useModalGuard(React, !_dashOn || _popped);
  var stateRef = props.stateRef,
    inspectPlayer = props.inspectPlayer,
    blockedList = props.blockedList,
    clanData = props.clanData,
    friendsList = props.friendsList,
    mutedList = props.mutedList,
    setBlockedList = props.setBlockedList,
    setFriendsList = props.setFriendsList,
    setInspectPlayer = props.setInspectPlayer,
    setMutedList = props.setMutedList,
    setShowTrade = props.setShowTrade,
    setTradeOffer = props.setTradeOffer,
    setTradeTarget = props.setTradeTarget;
  /* v2.3.1235: Checkpoint B — generate the game's REAL pixel portrait of
     the inspected player.  NOTE: inspectPlayer.bro is a verified Hemi Bro
     token id, NOT appearance — the inspected player's live cosmetics are
     the flat fields on stateRef.current.others[id]
     (skin/hair/hairColor/facialhair/facialHairColor/headwear/hatColor/
     shirt/shirtColor/pants/shoes, filled at player_join/state_sync from
     the wire's sk/hr/hc/fh/fhc/hw/htc/st/stc/pt/sh).  These are the SAME
     fields entityRenderer draws, so the portrait matches the in-game
     figure.  portraitDataUrl is ASYNC (Promise of a data URL).  Fallback
     chain when the others entry is gone (player left / placeholder peer)
     or generation fails: inspectPlayer.avatar img → letter tile. */
  var _pp = React.useState(null);
  var genPortrait = _pp[0],
    setGenPortrait = _pp[1];
  /* v2.3.1981: the report row's two states — collapsed to one line, or
     open showing the reason chips.  Kept in the panel (not in S) because
     it is pure UI and must reset when the card closes, which it does:
     BroTown unmounts this component with `inspectPlayer &&`. */
  var _rp = React.useState(false);
  var reportOpen = _rp[0],
    setReportOpen = _rp[1];
  var _rs = React.useState(false);
  var reportSent = _rs[0],
    setReportSent = _rs[1];
  /* v2.3.2926: the Inspect card the portrait opens.  Panel
     state for the same reason as the report row: it resets when the card
     closes, so the next player you tap opens on their card, not on a menu
     left over from the last one. */
  var _pv = React.useState(false);
  var showProfile = _pv[0],
    setShowProfile = _pv[1];
  React.useEffect(function () {
    var alive = true;
    setGenPortrait(null);
    if (_dashOn && !_popped) return undefined;   /* v2.3.6926: the band draws their whole bro instead */
    var o = null;
    try {
      o = inspectPlayer && stateRef.current && stateRef.current.others ? stateRef.current.others[inspectPlayer.id] : null;
    } catch (e) {}
    /* v2.3.2193: the mapping moved to characterPortrait's portraitOptsFromPeer
       so the character picker draws its rows through the identical recipe --
       the long note there says why a second hand-written copy is the shape
       this repo keeps paying for.  The guard moved with it: a tick-created
       placeholder peer carries all-null cosmetics, and drawing one produces a
       default body rather than a person, so the avatar / letter-tile fallbacks
       show instead. */
    if (portraitHasSubject(o)) {
      try {
        portraitDataUrl(portraitOptsFromPeer(o), true).then(function (url) {
          if (alive && url) setGenPortrait(url);
        }).catch(function () {});
      } catch (e) {}
    }
    return function () {
      alive = false;
    };
  }, [inspectPlayer]);
  var _REPUTATION$inspectPl, _REPUTATION$inspectPl2, _S$rpg26, _ZONES$stateRef$curre, _inspectPlayer$rpgDat, _stateRef$current39;
  /* v2.3.1743: is this person already on my roster?  The party action at
     the top of the card reads as an invite otherwise, and inviting someone
     you are already partied with just earns an 'already partied' error from
     the worker — which is a confusing thing to hand the owner now that
     tapping a teammate opens this card (v2.3.1742). */
  var _partyMate = false;
  try {
    var _pmL = stateRef.current && stateRef.current._party && stateRef.current._party.members;
    if (_pmL && _pmL.length) {
      for (var _pmJ = 0; _pmJ < _pmL.length; _pmJ++) {
        if (_pmL[_pmJ] && String(_pmL[_pmJ].id) === String(inspectPlayer.id)) { _partyMate = true; break; }
      }
    }
  } catch (e) { _partyMate = false; }
  /* v2.3.2926: the four relationship reads, hoisted out of the IIFEs each
     button used to compute its own in -- same expressions, same names, so
     the handlers below that read them are the old handlers verbatim.  They
     are up here because the header now shows them too (the mockup's
     "🙂 Friend" badge beside the level). */
  var isFriend = friendsList.some(function (f) {
    return f.id === inspectPlayer.id;
  });
  var isMuted = mutedList.includes(inspectPlayer.id);
  /* v2.3.3391: either shape of the block list (chatMute.js): one made from
     the friends list is {id, name} and read as "not blocked" here */
  /* v2.3.4365: the stored list, read fresh (the one the filters read), not
     BroTown's copy: a block made on the Friends page shows here at once */
  var isBlocked = isBlockedId(inspectPlayer.id);
  var isLawless = (_ZONES$stateRef$curre = ZONES[(_stateRef$current39 = stateRef.current) === null || _stateRef$current39 === void 0 ? void 0 : _stateRef$current39.currentZone]) === null || _ZONES$stateRef$curre === void 0 ? void 0 : _ZONES$stateRef$curre.lawless;
  /* v2.3.1743: caps-gated exactly as before (v2.3.1185: an old worker would
     rebroadcast party_invite as an unknown type instead of validating it),
     so a worker without parties shows no party tile at all. */
  var hasPartyCap = !!(stateRef.current && stateRef.current._serverCaps && stateRef.current._serverCaps.party);
  /* v2.3.1981: hidden entirely against a worker that cannot store a report --
     a report button that quietly does nothing is worse than no button. */
  var canReport = chatMuteSettled(stateRef.current);
  /* v2.3.1743: the CLAN invite only appears when you lead a clan the target
     isn't in.  v2.3.2926: and not while the report reasons are up, which
     would otherwise stack a fifth row onto a landscape phone's 257px card. */
  var showClanInvite = clanData && !((_inspectPlayer$rpgDat = inspectPlayer.rpgData) !== null && _inspectPlayer$rpgDat !== void 0 && _inspectPlayer$rpgDat.clanTag) && !reportOpen
    && !clanPartyOn(stateRef.current);   /* v2.3.3321: clans are parties now -- Invite to Party is the way in */
  var closeCard = function onClick() {
    /* v2.3.6926: the band's "..." pop-up closes back to the band */
    if (_dashOn) return setInspectPlayer(Object.assign({}, inspectPlayer, { popup: false }));
    return setInspectPlayer(null);
  };
  /* v2.3.6689 (card UI2-gear PR 3): a worn slot of the card's equipment row opens the ONE item page
     (dash/itemPageOpen.js; the source by src/game/gearShowcase.js profileItemSource: yours by Gear's
     own cell, with its actions; another player's read-only, as their card knows it), and the card
     closes so the page is seen, as the card's other doors do (openFromCard) */
  var openCardItem = function openCardItem(p, slot) {
    var S = stateRef.current;
    var src = profileItemSource(p, slot, p && p.isSelf ? S && S.rpg : null);
    if (!src) return;
    openItemPage(src);
    setInspectPlayer(null);
  };
  /* v2.3.2926: Party, Trade and Duel are on the Inspect card too (its
     command dock), so their handlers are hoisted out of the tiles into these
     three names and BOTH run the same function -- a dock Trade and a tile
     Trade cannot drift.  The bodies are the tiles' own handlers, moved
     verbatim, not rewritten. */
  var sendPartyInvite = function onClick() {
    var S = stateRef.current;
    if (S.channel) act('party_invite', {   /* v2.3.5190: through the action door (actions.js) */
      target: inspectPlayer.id
    });
    pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'inspectPlayer.partySent'), '#fbbf24');
    setInspectPlayer(null);
  };
  var openTrade = function onClick() {
    /* v2.3.1132: two-sided trade window when the worker supports it
       (trade2_open handshake; both stage, both confirm, server swaps
       atomically).  The one-directional gift panel stays for old
       workers. */
    var _St2 = stateRef.current;
    if (_St2._serverCaps && _St2._serverCaps.trade2 && _St2.channel) {
      try {
        act('trade2_open', { target: inspectPlayer.id });   /* v2.3.5190: through the action door (actions.js) */
      } catch (e) {}
      setInspectPlayer(null);
      return;
    }
    setTradeTarget({
      id: inspectPlayer.id,
      name: inspectPlayer.name
    });
    setTradeOffer({});
    setShowTrade(true);
    setInspectPlayer(null);
  };
  var sendDuel = function onClick() {
    var S = stateRef.current;
    if (S.channel) act('duel_wager_request', {   /* v2.3.5190: through the action door (actions.js) */
      target: inspectPlayer.id,
      from: S.myId,
      fromName: S.myName,
      wager: 0
    });
    pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'inspectPlayer.duelSent'), '#a78bfa');
    setInspectPlayer(null);
  };
  /* v2.3.6926: the Friend tile's handler, hoisted verbatim (the tile and the band's Add friend run it) */
  var toggleFriend = function onClick() {
    if (isFriend) {
      var updated = friendsList.filter(function (f) {
        return f.id !== inspectPlayer.id;
      });
      setFriendsList(updated);
      try {
        localStorage.setItem('bt_friends', JSON.stringify(updated));
      } catch (e) {}
      pushDmgPopup(stateRef.current, stateRef.current.player.x, stateRef.current.player.y - 30, say(SAY, 'inspectPlayer.friendRemoved'), '#D95C54');
    } else {
      var _updated = [].concat(_toConsumableArray(friendsList), [{
        id: inspectPlayer.id,
        name: inspectPlayer.name,
        color: inspectPlayer.color,
        addedAt: Date.now()
      }]);
      setFriendsList(_updated);
      try {
        localStorage.setItem('bt_friends', JSON.stringify(_updated));
      } catch (e) {}
      /* v2.3.1324: with a friends-capable server this ALSO sends a
         real friend_request — accepted requests become mutual
         server friendships (requests + DMs).  The local write above
         stays as the legacy-path fallback (rule 19). */
      try {
        var _S9 = stateRef.current;
        if (_S9 && _S9._serverCaps && _S9._serverCaps.friends && _S9.channel) {
          act('friend_request', { target: inspectPlayer.id, name: inspectPlayer.name });   /* v2.3.5190: through the action door (actions.js) */
        }
      } catch (e) {}
      pushDmgPopup(stateRef.current, stateRef.current.player.x, stateRef.current.player.y - 30, say(SAY, 'inspectPlayer.friendSent'), '#59BF91');
      BT_AUDIO.beep(600, 0.06, 0.08, 'sine');
    }
  };
  /* v2.3.6926 (card OG part 5): the band's panels call these, by name; nothing else changes */
  useDashInspectServe(React, _dashOn, { ip: inspectPlayer, rel: { friend: isFriend, party: _partyMate }, partyCap: hasPartyCap }, {
    party: sendPartyInvite, trade: openTrade, duel: sendDuel, friend: toggleFriend,
    more: function () { setInspectPlayer(Object.assign({}, inspectPlayer, { popup: true })); },
    close: function () { setInspectPlayer(null); },
  }, String(inspectPlayer.id) + '|' + isFriend + '|' + _partyMate + '|' + hasPartyCap);
  /* v2.3.1235: Checkpoint B — portrait chain: generated pixel portrait →
     inspectPlayer.avatar img → letter tile.  v2.3.2926: built once and
     shown by both the card and the Inspect card. */
  var face = genPortrait ? /*#__PURE__*/React.createElement("img", {
    src: genPortrait,
    alt: "",
    draggable: false
  }) : drawAvatar(inspectPlayer.avatar) ? /*#__PURE__*/React.createElement("img", {   /* v2.3.5807 (card RV, S2): src/game/lookForm.js */
    src: drawAvatar(inspectPlayer.avatar),
    alt: "",
    draggable: false,
    onError: function onError(e) {
      /* v2.3.1235: broken avatar URL → swap in the letter tile */
      var el = document.createElement('div');
      el.className = 'bt-pcard-letter';
      el.style.background = drawColor(inspectPlayer.color, '#293B41');   /* v2.3.5807 */
      el.textContent = inspectPlayer.name.charAt(0).toUpperCase();
      e.currentTarget.replaceWith(el);
    }
  }) : /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-letter",
    style: {
      background: drawColor(inspectPlayer.color, undefined)   /* v2.3.5807 (card RV, S2) */
    }
  }, inspectPlayer.name.charAt(0).toUpperCase());
  if (_dashOn && !_popped) return null;   /* v2.3.6926: the band shows them (dash/DashInspect.jsx) */
  return React.createElement("div", {
    className: "bt-inspect",
    style: {
      background: 'rgba(4,9,12,0.38)' /* v2.3.1235: ordinary modal scrim */
    },
    onClick: closeCard
  },
  /* ═══ v2.3.2926: THE INSPECT CARD (owner's mockup 2) ═══
     The portrait opens it; its own portrait comes back.  Your OWN card
     (inspectPlayer.self, opened by window.__broInspectSelf -- the owner: "I
     plan to add somewhere you can view this screen for your character too")
     is the Inspect card alone: no player card behind it, no dock. */
  inspectPlayer.self ? /*#__PURE__*/React.createElement(PlayerProfilePanel, {
    getProfile: function getProfile() {
      return profileFromSelf(stateRef.current);
    },
    face: /*#__PURE__*/React.createElement("img", {
      src: portraitSrc(stateRef.current),
      alt: "",
      draggable: false
    }),
    onClose: closeCard,
    onOpen: function onOpen(id) {
      openFromCard(id);
      setInspectPlayer(null);
    },
    onItem: openCardItem,
    dock: null
  }) : showProfile ? /*#__PURE__*/React.createElement(PlayerProfilePanel, {
    getProfile: function getProfile() {
      var _live = null;
      try {
        _live = stateRef.current && stateRef.current.others ? stateRef.current.others[inspectPlayer.id] || null : null;
      } catch (e) {}
      return profileFromPeer(inspectPlayer, _live, { friend: isFriend, party: _partyMate });
    },
    face: face,
    onPortrait: function onPortrait() {
      setShowProfile(false);
    },
    onClose: closeCard,
    onOpen: function onOpen(id) {
      openFromCard(id);
      setInspectPlayer(null);
    },
    onItem: openCardItem,
    /* the same caps gates as the tiles: no party tile, no party command */
    dock: {
      party: hasPartyCap ? { state: _partyMate ? 'member' : 'invite', onClick: sendPartyInvite } : null,
      trade: openTrade,
      duel: sendDuel
    }
  }) : /*#__PURE__*/React.createElement("div", {
    /* v2.3.2926: the whole look is game.css `.bt-pcard` -- the mockup's
       gradient, brackets and dividers, the pressed states, and the landscape
       phone's one-row tiles, none of which an inline style can say.
       ls-scrollbody: the card only scrolls as a last resort, on a screen too
       short for it, and then without a bar (TRAPS §64 -- a clipped card is
       still a scroll container, just one a finger cannot move). */
    className: "bt-inspect-card bt-pcard ls-scrollbody",
    onClick: function onClick(e) {
      return e.stopPropagation();
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "bt-inspect-close",
    "aria-label": say(SAY, 'inspectPlayer.close'),
    onClick: closeCard   /* v2.3.6926: the same as the scrim (the band's "..." comes back to the band) */
  }, /*#__PURE__*/React.createElement("img", {
    src: "/icons/ui/soc-close.webp",
    alt: "",
    draggable: false
  })),
  /* ═══ HEAD ═══
     The portrait is a BUTTON now -- the owner's door to the Inspect card. */
  /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-head"
  }, /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-face",
    "data-act": "profile",
    "aria-label": say(SAY, 'inspectPlayer.inspectLabel', { name: inspectPlayer.name }),
    title: say(SAY, 'inspectPlayer.inspectTitle'),
    onClick: function onClick() {
      setShowProfile(true);
    }
  }, face, /*#__PURE__*/React.createElement(Lens, null) /* v2.3.2926: the mockup's magnifier -- this picture is a door */), /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-who"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-name" /* v2.3.1235: Checkpoint B — text token always, never a per-player tint */
  }, inspectPlayer.clanTag && /*#__PURE__*/React.createElement("span", {
    style: {
      color: inspectPlayer.clanColor1 || '#9A76D3'
    }
  }, "[", inspectPlayer.clanTag, "] "), inspectPlayer.name), /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-meta"
  }, inspectPlayer.rpgLv && /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lv"
  }, say(SAY, 'inspectPlayer.level', { lv: inspectPlayer.rpgLv })),
  /* v2.3.2926: the relationship, where the eye lands first -- the mockup's
     "🙂 Friend" beside the level, and the party membership the same way. */
  _partyMate && /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-rel",
    "data-rel": "party"
  }, socIcon('party', '🎟️'), say(SAY, 'inspectPlayer.inParty')), isFriend && /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-rel",
    "data-rel": "friend"
  }, socIcon('friend', '🙂'), say(SAY, 'inspectPlayer.friend')), inspectPlayer.rep && inspectPlayer.rep !== 'neutral' && /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-rep",
    style: {
      color: ((_REPUTATION$inspectPl = REPUTATION[inspectPlayer.rep]) === null || _REPUTATION$inspectPl === void 0 ? void 0 : _REPUTATION$inspectPl.color) || '#8D9B98'
    }
  }, ((_REPUTATION$inspectPl2 = REPUTATION[inspectPlayer.rep]) === null || _REPUTATION$inspectPl2 === void 0 ? void 0 : _REPUTATION$inspectPl2.label) || inspectPlayer.rep), inspectPlayer.pet && /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-pet"
  }, inspectPlayer.pet)))), /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-rule",
    "aria-hidden": true
  }),
  /* ═══ TILES ═══
     v2.3.1743: THE PARTY ACTION LIVES AT THE TOP.  Owner: "party should be
     moved to the top part of the modal" -- it used to sit below the whole
     stat block, off the bottom of a phone.  v2.3.2926: it is the first tile,
     top left, as the mockup draws it.  A worker without parties draws three
     tiles; game.css stretches an odd last tile across both columns. */
  /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-tiles"
  }, hasPartyCap && (_partyMate
  /* v2.3.1743: someone already on your roster is not invitable -- the tile
     says so and takes no tap. */
  ? /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-tile is-static",
    "data-act": "party",
    "data-state": "member",
    "aria-disabled": "true"
  }, socIcon('party', '🎟️'), /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lb"
  }, say(SAY, 'inspectPlayer.inParty')))
  : /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-tile",
    "data-act": "party",
    "data-state": "invite",
    onClick: sendPartyInvite
  }, socIcon('party', '🎟️'), /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lb"
  }, say(SAY, 'inspectPlayer.invite')))),
  /* v2.3.1744: TP is GONE (owner: "remove it", after asking what it did).
     It wrote your own x/y to the inspected player's + 40 and closed the
     card — no cost, no cooldown, no gate, and no server call at all.  The
     worker's anti-teleport speed cap (movement.js, 500 px/s + 80 px burst)
     then refused any jump long enough to be worth taking, so it worked over
     a few tiles and rubber-banded over a screen.  A convenience button whose
     behaviour depends on distance is worse than no button.
     v2.3.2926: Trade is no longer the gold primary -- the mockup draws the
     four actions at one weight. */
  /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-tile",
    "data-act": "trade",
    onClick: openTrade
  }, socIcon('trade', '🤝'), /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lb"
  }, say(SAY, 'inspectPlayer.trade'))),
  /* v2.3.2926: Friend is a tile now (it was the most-hidden control -- the
     old card's social row sat below the fold).  Tapping it when you are
     already friends still removes the friend, as the old "💚 Friend" button
     did; the header badge is what says you are friends. */
  /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-tile",
    "data-act": "friend",
    "aria-pressed": isFriend ? "true" : "false",
    title: isFriend ? say(SAY, 'inspectPlayer.friendsTitle') : say(SAY, 'inspectPlayer.addFriendTitle'),
    onClick: toggleFriend   /* v2.3.6926: hoisted, verbatim, so the band's Add friend runs the same */
  }, socIcon('friend', isFriend ? '💚' : '🙂'), /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lb"
  }, say(SAY, isFriend ? 'inspectPlayer.friendTile' : 'inspectPlayer.addFriend'))), /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-tile",
    "data-act": "duel",
    onClick: sendDuel
  }, socIcon('duel', '⚔️'), /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lb"
  }, say(SAY, 'inspectPlayer.duel'))),
  /* ═══ v2.3.1917: THREAT IS GONE FROM THE CARD ═══
    Owner: "Also remove the option to kill other players for now."  Threat
    was the button that started a non-consensual fight: ignore it (or let
    the countdown run out) and the pair could damage each other anywhere.
    The worker refuses pvp_threat outright now (GameRoom.OPEN_PVP, and
    server/src/threat.js), so leaving the button would post a message into
    a void and light a red skull over a head nobody can act on.  Duel is
    the remaining way to fight someone, which is the point — it needs their
    yes.  The handler is kept below the flag rather than deleted so turning
    the system back on is one constant.  v2.3.2926: it would come back as a
    tile in the danger outline. */
  false && /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-tile is-danger",
    "data-act": "threat",
    onClick: function onClick() {
      var _S$rpg26;
      var S = stateRef.current;
      if (S._pvpThreatCdUntil && Date.now() < S._pvpThreatCdUntil) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'inspectPlayer.threatCooldown'), '#D95C54');
        setInspectPlayer(null);
        return;
      }
      if (S.channel) act('pvp_threat', {   /* v2.3.5190: through the action door (actions.js) */
        target: inspectPlayer.id,
        from: S.myId,
        fromName: S.myName,
        fromLevel: ((_S$rpg26 = S.rpg) === null || _S$rpg26 === void 0 ? void 0 : _S$rpg26.level) || 1
      });
      /* v2.3.1193: no longer orphaned — entityRenderer draws my own red
         skull from these anchors.  This write is OPTIMISTIC (base
         countdown, instant feedback); the relayed pvp_threat echo
         replaces it with the server's authoritative level-scaled
         countdown, or — if the server drops the threat (cooldown/
         forged) — nothing arrives and the base window just ages out. */
      skullTo(S, 'red', Date.now() + PVP_THREAT_BASE_COUNTDOWN, 'issue');   /* v2.3.5533: the fight's page door */
      S._pvpThreatCdUntil = Date.now() + PVP_THREAT_COOLDOWN;
      pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'inspectPlayer.threatIssued'), '#D95C54');
      BT_AUDIO.beep(150, 0.15, 0.2, 'sawtooth');
      setInspectPlayer(null);
    }
  }, /*#__PURE__*/React.createElement("img", {
    className: "bt-pcard-ic",
    src: "/icons/ui/evt-threat.webp",
    alt: "",
    draggable: false
  }), /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lb"
  }, say(SAY, 'inspectPlayer.threat'))),
  /* v2.3.1743: the CLAN invite -- the rarer action, only when you lead a
     clan the target isn't in.  v2.3.2926: a fifth tile after the mockup's
     four (full width under them on a phone held upright, one more in the row
     sideways).  The owner's sheet has no clan icon, so it keeps the painted
     clan shield from the older set. */
  showClanInvite && /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-tile is-clan",
    "data-act": "clan",
    onClick: function onClick() {
      var S = stateRef.current;
      if (S.channel) act('clan_invite', {   /* v2.3.5190: through the action door (actions.js) */
        target: inspectPlayer.id,
        from: S.myId,
        fromName: S.myName,
        clanName: clanData.name,
        clanTag: clanData.tag
      });
      pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'inspectPlayer.clanSent'), '#a78bfa');
      setInspectPlayer(null);
    }
  }, /*#__PURE__*/React.createElement("img", {
    className: "bt-pcard-ic",
    src: "/icons/ui/panel-clan.webp",
    alt: "",
    draggable: false
  }), /*#__PURE__*/React.createElement("span", {
    className: "bt-pcard-lb"
  }, say(SAY, 'inspectPlayer.clanInvite', { tag: clanData.tag })))), /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-rule",
    "aria-hidden": true
  }),
  /* ═══ SAFETY ═══
     Mute · Block · Report, outlined, under their own divider -- apart from
     the tiles, so a thumb aimed at Duel does not land on Block.  The
     on-states keep the colours the old buttons used: Muted amber, Blocked
     the red danger outline. */
  /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-safe" + (reportOpen ? " is-report" : "")
  }, !reportOpen && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-q" + (isMuted ? " is-warn" : ""),
    "data-act": "mute",
    "aria-pressed": isMuted ? "true" : "false",
    onClick: function onClick() {
      /* v2.3.1981: the mute goes to the WORKER now (chatMute.js
         setMuted), which writes it to Durable Object storage against
         this player's `bp_` identity and stops fanning the muted
         player's chat out to this socket at all.  setMuted still
         writes the localStorage list first — that is the prediction,
         the legacy fallback against a worker without caps.chatMute,
         and what this panel's `mutedList` prop is built from — so the
         button behaves identically either way, it just no longer
         forgets on the next device. */
      var _mS = stateRef.current;
      var _mNext = setMuted(_mS, inspectPlayer.id, !isMuted, inspectPlayer.name);
      setMutedList(_mNext);
      var _mDurable = chatMuteSettled(_mS);
      pushDmgPopup(_mS, _mS.player.x, _mS.player.y - 30,
        isMuted ? say(SAY, 'inspectPlayer.unmuted') : (_mDurable ? say(SAY, 'inspectPlayer.mutedStored') : say(SAY, 'inspectPlayer.mutedLocal')), '#D8A94D');
    }
  }, socIcon('mute', '🔇'), say(SAY, isMuted ? 'inspectPlayer.muted' : 'inspectPlayer.mute')), /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-q" + (isBlocked ? " is-danger" : ""),
    "data-act": "block",
    "aria-pressed": isBlocked ? "true" : "false",
    style: {
      opacity: !isBlocked && isLawless ? 0.3 : 1
    },
    onClick: function onClick() {
      /* v2.3.4365: through friendsModel's one writer (chatMute.js
         setBlockedId), which reads the stored list fresh: writing back this
         card's copy, as it did, erased every block made on the Friends page
         since the page loaded (the sweep's V12 P2-19). */
      if (isBlocked) {
        setBlockedList(unblockPlayer(stateRef.current, inspectPlayer.id));
        pushDmgPopup(stateRef.current, stateRef.current.player.x, stateRef.current.player.y - 30, say(SAY, 'inspectPlayer.unblocked'), '#59BF91');
      } else {
        if (isLawless) {
          pushDmgPopup(stateRef.current, stateRef.current.player.x, stateRef.current.player.y - 30, say(SAY, 'inspectPlayer.noBlockLawless'), '#D95C54');
          return;
        }
        setBlockedList(setBlock(stateRef.current, inspectPlayer.id, true, inspectPlayer.name));
        /* v2.3.3526: and their duel, trade and party requests (gameEvents.js) */
        pushDmgPopup(stateRef.current, stateRef.current.player.x, stateRef.current.player.y - 30, say(SAY, 'inspectPlayer.blockedNote'), '#D95C54');
      }
    }
  }, socIcon('block', '🚫'), say(SAY, isBlocked ? 'inspectPlayer.blocked' : 'inspectPlayer.block')),
  /* ═══ v2.3.1981: REPORT ═══
    Until now a player being harassed on a public server had exactly one
    tool — hide it from themselves — and no way to tell the operator
    anything at all.  This sends a report the WORKER writes to storage
    with its own copy of what the reported player said (chatmod.js): the
    payload carries only who and why, so nothing typed here can end up
    as evidence against somebody else.
    Two taps by design (row opens -> reason chip commits): a one-tap
    report next to Mute would be mis-fired constantly on a 390px phone,
    and the reason is what makes the record actionable.  Hidden entirely
    against a worker that cannot store it, for the reason in
    chatMute.js — a report button that quietly does nothing is worse
    than no button.  v2.3.2926: "Report", the mockup's word. */
  canReport && /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-q",
    "data-act": "report",
    disabled: reportSent,
    onClick: function onClick() {
      if (!reportSent) setReportOpen(true);
    }
  }, socIcon('report', '⚑'), say(SAY, reportSent ? 'inspectPlayer.reported' : 'inspectPlayer.report'))), reportOpen && /*#__PURE__*/React.createElement(React.Fragment, null,
  /* v2.3.2926: the reasons replace the safety row in place.  That row is
     never scrolled away now, so the v2.3.1981 scrollIntoView that fetched
     the old in-body report row from below the fold has nothing to fetch.
     On a phone held sideways game.css lays the question, the four reasons
     and Cancel out as ONE row, so the card does not grow. */
  /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-rq"
  }, /*#__PURE__*/React.createElement("span", null, say(SAY, 'inspectPlayer.reportWhy', { name: inspectPlayer.name })), /*#__PURE__*/React.createElement("button", {
    className: "bt-pcard-cancel",
    "data-act": "report-cancel",
    onClick: function onClick() {
      setReportOpen(false);
    }
  }, say(SAY, 'inspectPlayer.reportCancel'))), /*#__PURE__*/React.createElement("div", {
    className: "bt-pcard-reasons"
  }, [['spam', say(SAY, 'inspectPlayer.reasonSpam')], ['abuse', say(SAY, 'inspectPlayer.reasonAbuse')], ['harassment', say(SAY, 'inspectPlayer.reasonHarassment')], ['cheating', say(SAY, 'inspectPlayer.reasonCheating')]].map(function (r) {
    return /*#__PURE__*/React.createElement("button", {
      key: r[0],
      className: "bt-pcard-q bt-pcard-reason",
      "data-act": "report-" + r[0],
      onClick: function onClick() {
        var _rS = stateRef.current;
        /* The ack (chat_report_ack -> gameEvents.js) is the real
           confirmation; this only closes the row so the card can't be
           used to fire a second one on the same tap-through. */
        reportPlayer(_rS, inspectPlayer.id, r[0]);
        setReportOpen(false);
        setReportSent(true);
      }
    }, r[1]);
  }))))));
}
