/* ═══ QUESTS — accept / turn-in transition logic ═══ */
/* v2.3.782: moved verbatim from the quest panel's Accept/Turn-In onClick
   bodies in src/ui/BroTown.jsx (REBUILD-PLAN Phase 3, behavior-frozen).
   The quest *data* and gating already live in the data layer
   (QUESTS/QUEST_STATUS/getNpcQuest in src/data/gameSystems.js); the quest
   panel JSX and the NPC-tap open-panel wiring stay in BroTown — this module
   owns the state transitions.
   `questPanel` is the open panel descriptor { npc, quest, status, npcRef };
   deps = { setRpgState, setQuestPanel }. S is stateRef.current (the
   original code read stateRef.current at click time; callers pass it at
   click time — identical semantics). Imports are explicit per the
   extracted-module rule. */
import { QUEST_STATUS, QUEST_AP_REWARD, createDefaultCompStats, BT_AUDIO, getNpcQuest } from '@/data/index.js';
import { sendQuestMsg } from './questKept.js';   /* v2.3.4641: a quest tap made while the connection is down is kept */
import { noteHandIn } from './questHandIn.js';   /* v2.3.4940: a refused hand-in taken back, counters and all */
import { _objectSpread } from '@/lib/babelHelpers.js';

import { pushDmgPopup } from '@/game/combatHelpers.js';
import { pushHudPopup } from '@/ui/XpFlyOverlay.jsx'; /* v2.3.1874: quest XP flies to its skill card */
import { flyQuestRewards } from '@/game/questFly.js'; /* v2.3.3030: the coins and items fly home */
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: a quest taken, heard */
import { questAction } from '@/game/tour.js'; /* v2.3.4166: a giver with something to do at once keeps his window on Accept */
import { starterPetAvailable } from '@/game/petBook.js'; /* v2.3.7386: starter pet choice after talking to Mayor Bro */
import { gestureTutorialBus } from '@/ui/mobile/gestureTutorialBus.js';
import { starterPetBus } from '@/ui/mobile/starterPetBus.js';
import { tutorialSkipped } from '@/ui/onboardingPace.js';
export function acceptQuest(S, questPanel, deps) {
  var setRpgState = deps.setRpgState,
    setQuestPanel = deps.setQuestPanel;
  var R = S.rpg;
  if (!R._quests) R._quests = {};
  R._quests[questPanel.quest.id] = QUEST_STATUS.active;
  /* Server-authoritative quest state in MP -- worker tracks the
     _quests transitions so a cheater can't activate a quest they
     haven't been offered.  Local mutation stays as snappy UI
     feedback; player_state arrives with authoritative _quests. */
  {
    var _Sqa = S;
    /* ═══ v2.3.1684: THE GATE WAS `_serverMonsters`, AND IT IS FALSE IN TOWN ═══
       Owner: "The character never receives the sword and shield ... I tried on
       a fresh character using a private browser."
       `_serverMonsters` means "this zone's monsters are server-driven"; it is
       set from `zone_state.monsters.length > 0` (wsClient) and TOWN HAS NO
       MONSTERS, so it is false there.  Every quest giver in the tutorial arc
       stands in town -- so accepting from the IN-WORLD dialogue set the quest
       active on the client and told the worker NOTHING.  The worker therefore
       never ran grantOnAccept, and the sword and shield were never minted at
       all: not misplaced, never created.
       It read as a multiplayer check because it usually coincides with one,
       which is exactly the legacy client-local remnant rule zero warns about
       (ARCHITECTURE-HANDOFF: a "SP mode" proxy is never a reason to skip a
       server message).  The quest-log path (QuestDetailPanel) always sent
       unconditionally, which is why the Quests panel worked and tapping the
       Mayor did not -- the same button, two code paths, one of them mute.
       Gate on the CHANNEL only, like the panel does. */
    if (_Sqa.channel) {
      /* v2.3.4641: kept for the rejoin when the channel drops it (game/questKept.js, TRAPS §287) */
      sendQuestMsg(_Sqa, { type: 'quest_accept', payload: { questId: questPanel.quest.id } });
    }
  }
  setRpgState(_objectSpread({}, R));
  try {
    localStorage.setItem('bt_rpg', JSON.stringify(R));
  } catch (e) {}
  /* ═══ v2.3.4166: ACCEPTING CLOSES THE DIALOGUE ═══
     The owner, 2026-11-03: "after accepting the quest mayor bro says again to
     kill the slimes (this message is unnecessary they already know they just
     accepted his quest)".  The card flipped to `active` here (v2.3.1828: "so
     he can answer you rather than the screen going blank"), which drew his
     "I still need ..." progress line the instant you took the quest.  Now
     the window closes on Accept -- QUEST ACCEPTED! says it, over the world --
     and the progress line is his answer only when you talk to him again. */
  /* ...unless the giver has something for this quest to do AT ONCE (Lil Bro's
     Race!, "Open the forge": game/tour.js questAction) -- an Accept must not
     cost a tap for that, so the window stays with that button alone, no
     "I still need ..." above it (QuestPanel `justAccepted`) */
  var _actNow = null;
  try { _actNow = questAction(questPanel.quest, QUEST_STATUS.active, S, questPanel.npcRef); } catch (e) { _actNow = null; }
  setQuestPanel(_actNow ? _objectSpread(_objectSpread({}, questPanel), {}, { status: 'active', justAccepted: true }) : null);
  pushDmgPopup(S, S.player.x, S.player.y - 40, 'Quest Accepted: ' + questPanel.quest.title, '#5b52ff');
  /* v2.3.3343: the old fanfare's first bars -- collect() is a beep(), silent,
     though the note below calls it the one thing the player could get */
  cue('questAccept');
  /* v2.3.1745: ...and the screen-space banner over the dialogue.  The world
     popup above is drawn in the Pixi world, UNDER the modal's scrim — at the
     moment you accept, the dialogue is still open and covering it, so the
     one piece of feedback the player could actually see was the sound. */
  showQuestBanner('accepted', questPanel.quest.title);
  /* v2.3.7386: after accepting Mayor Bro's first quest (which grants all 3
     weapons), show the brief skippable gesture combat tutorial once, then
     offer the 8-element Lv 1 starter pet choice (if not yet claimed). */
  if (questPanel.quest && questPanel.quest.id === 'tut_1') {
    var _openStarter = function () {
      try {
        if (starterPetAvailable(S)) starterPetBus.open(S);
      } catch (_e) {}
    };
    try {
      setTimeout(function () {
        if (!tutorialSkipped() && !gestureTutorialBus.hasSeen()) {
          gestureTutorialBus.open({ onClose: _openStarter });
        } else {
          _openStarter();
        }
      }, 220);
    } catch (_e) {}
  }
}

/* v2.3.1745: the QUEST ACCEPTED! / QUEST COMPLETED! banner.
   Same window bridge the level-up banner uses (BroTown sets
   window._setQuestMsg next to window._setLevelUpMsg) — this module is
   plain, non-React, and both accept and turn-in run from a button handler
   rather than from render.  Wrapped because a missing bridge must never
   cost the player their quest: the state transitions above have already
   run and been sent by the time we get here. */
/* v2.3.3030: `extra` rides along on the message -- the reward's gold and xp
   (the owner's banner draws them as the HUD's coin and XP figures, see
   QuestBannerLayer.jsx), `compact` (the claim's confirmation window is up:
   the thin banner, at the top) and `auto` (nothing was chosen: the laurel
   check on its crest).  The queue and hold times read only kind and ts. */
export function showQuestBanner(kind, title, sub, extra) {
  try {
    if (typeof window !== 'undefined' && window._setQuestMsg) {
      window._setQuestMsg(Object.assign({}, extra || {}, { kind: kind, title: title || '', sub: sub || '', ts: Date.now() }));
    }
  } catch (e) {}
}

/* v2.3.3030: the auto reward's flights leave from the banner itself -- there
   is no window to throw them from -- once it is drawn (QuestBannerLayer). */
function flyFromBanner(quest) {
  try {
    if (typeof document === 'undefined' || !quest) return;
    setTimeout(function () {
      var b = document.querySelector('.bt-quest-banner[data-quest-banner="completed"]');
      if (!b) return;
      var art = b.querySelector('.bt-qw-banner-art') || b;
      var goldEl = b.querySelector('[data-qw-gold] img') || b.querySelector('[data-qw-gold]') || art;
      flyQuestRewards({
        gold: (quest.reward && quest.reward.gold) || 0,
        goldFrom: goldEl,
        items: (quest.gives || []).filter(function (g) { return g && g.icon && g.when === 'complete'; })
          .map(function (g) { return { el: art, src: g.icon }; }),
      });
    }, 420);
  } catch (e) { /* feedback only */ }
}

/* v2.3.1685: `xpCat` — which trained skill this turn-in's XP goes into
   ('sword' | 'bow' | 'staff'), supplied by the dialogue's picker
   (QuestPanel's XpChooser). Optional so any caller for a quest that pays no
   XP, or a pre-prog3 character, can keep omitting it; the worker only
   requires it when it would otherwise have XP with nowhere to put it. */
/* v2.3.3030: `opts` -- { deferNext } hands his next panel back instead of
   opening it (QuestPanel opens it after the claim's confirmation), { compact,
   auto } choose the banner (see showQuestBanner).  Returns the next panel
   (or null when his chain is done) either way.  v2.3.3525: { trade }, the
   weapon a hand-in's trade takes. */
export function turnInQuest(S, questPanel, deps, xpCat, opts) {
  var o = opts || {};
  var setRpgState = deps.setRpgState,
    setQuestPanel = deps.setQuestPanel;
  var R = S.rpg;
  if (!R._quests) R._quests = {};
  /* Server-authoritative quest reward in MP -- worker validates
     the quest is 'active', looks up reward gold + xp from its
     own QUEST_REWARDS table, applies, unlocks next.  Local
     mutation stays as snappy popup feedback; player_state
     arrives with authoritative _quests + coins + xp + level. */
  {
    var _Sqt = S;
    /* v2.3.1684: same dead `_serverMonsters` gate as accept above (see the
       block there).  Turn-ins happen at the giver, and every giver in the
       tutorial arc stands in TOWN, so this message was mute exactly where it
       was needed -- the client self-credited the gold and XP locally and the
       worker never paid, so the reward evaporated on the next player_state.
       v2.3.1685 closes the other half: _handleQuestTurnIn refuses a turn-in
       that pays XP without an `xpCat` naming Melee/Bow/Magic, so fixing the
       gate alone only got the message REFUSED instead of unsent.  The
       dialogue now carries a picker (QuestPanel's XpChooser) and passes its
       choice through here, matching what the quest log has sent since
       v2.3.1669.  Never guessed on the player's behalf: with no choice the
       button does not fire at all. */
    /* v2.3.3335: a quest this page pays NO XP for (tut_1 since v2.3.3335) is
       handed in with no choice made (QuestPanel's AUTO REWARD), and a worker
       from before v2.3.3335 still pays tut_1 15 XP -- so it would refuse the
       hand-in for want of a skill, silently, and the bow and staff with it
       (during a deploy, or after a rollback of the worker).  So such a
       hand-in names Melee, the one skill a player has used by then.  A
       worker whose quest pays no XP ignores it (_needsCat is false); a
       quest that pays XP still never goes without the player's own choice. */
    var _sendCat = typeof xpCat === 'string' ? xpCat
      : (questPanel.quest.reward && questPanel.quest.reward.xp > 0 ? undefined : 'sword');
    if (_Sqt.channel) {
      /* v2.3.4641: kept for the rejoin when the channel drops it (game/questKept.js, TRAPS §287) */
      var _went = sendQuestMsg(_Sqt, { type: 'quest_turn_in', payload: {
        questId: questPanel.quest.id,
        xpCat: _sendCat,
        /* v2.3.3525: which weapon a hand-in's trade takes (wood_2: 'bow' or
           'staff', QuestPanel's TradeChooser) -- the worker picks the
           first it finds without one (quests.js _questTradePick) */
        trade: typeof o.trade === 'string' ? o.trade : undefined,
      } });
      /* v2.3.4940: settled by the worker's next quest map (game/questHandIn.js):
         a refusal takes back the counters below too */
      if (_went) noteHandIn(questPanel.quest.id, questPanel.quest.reward.gold);
    }
  }
  R._quests[questPanel.quest.id] = QUEST_STATUS.turnedIn;
  R.coins += questPanel.quest.reward.gold;
  R.xp += questPanel.quest.reward.xp;
  /* Achievement points for quest completion */
  R.achievementPoints = (R.achievementPoints || 0) + QUEST_AP_REWARD;
  if (!R._compStats) R._compStats = createDefaultCompStats();
  R._compStats.questsCompleted++;
  R._compStats.totalGoldEarned += questPanel.quest.reward.gold;
  /* Unlock next quest in chain */
  if (questPanel.quest.next && !R._quests[questPanel.quest.next]) {
    R._quests[questPanel.quest.next] = QUEST_STATUS.available;
  }
  setRpgState(_objectSpread({}, R));
  try {
    localStorage.setItem('bt_rpg', JSON.stringify(R));
  } catch (e) {}
  /* v2.3.3335: the XP only when there is some -- tut_1 pays none now, and
     "+0XP" over your head would say there was a reward you missed */
  pushDmgPopup(S, S.player.x, S.player.y - 40, 'Quest Complete! +' + questPanel.quest.reward.gold + 'G'
    + (questPanel.quest.reward.xp > 0 ? ' +' + questPanel.quest.reward.xp + 'XP' : ''), '#f5c542');
  /* ═══ v2.3.1874: the quest's XP flies to the skill it was banked into ═══
     Owner: "When you kill a monster OR COMPLETE A QUEST show the combat skill
     xp over the character then have the xp jump down into whatever combat
     skill earned the xp".
     `xpCat` is the skill the player picked at turn-in (QuestPanel's chooser),
     and it is the same value sent to the server as `quest_turn_in.xpCat` —
     so the label lands on the card the worker actually credits, rather than
     on the equipped weapon, which for a quest is usually not the same thing.
     Only when there IS xp: a gold-only quest would otherwise fly a "+0 XP". */
  if (questPanel.quest.reward.xp > 0) {
    try {
      pushHudPopup(S, {
        target: 'xpBar',
        text: '+' + questPanel.quest.reward.xp + ' XP',
        color: '#60a5fa',
        cat: (typeof xpCat === 'string' && xpCat) ? xpCat : undefined,
      });
    } catch (e) { /* feedback only — never break a turn-in */ }
  }
  /* ═══ v2.3.1746: the owner's quest fanfare ═══
     Owner: "play this sound upon quest completion."  It REPLACES the synth
     levelUp() arpeggio here rather than stacking with it — two fanfares at
     once is mush — but levelUp() stays as the fallback for the one frame
     before the sample is decoded, and for any browser that refuses it.
     BT_AUDIO.play returns null (not false) when the sample is not loaded;
     testing `!== false` would count "not loaded" as success and ship the
     turn-in silent, which is exactly how 19 SFX shipped mute before
     v2.3.1610. */
  var _qcSfx = null;
  /* v2.3.2637: the owner's NEW completion sound, superseding the v2.3.1746
     fanfare ("Level up sound is actually a sound that should play the moment
     you complete a quest"). The v2.3.1610 test below is kept exactly as it
     was and matters more now, not less: BT_AUDIO.play returns null when the
     sample is not decoded yet, and treating that as success is how 19 SFX
     once shipped mute. The old fanfare is the FALLBACK rather than deleted,
     so a cold cache still celebrates instead of going silent. */
  try { _qcSfx = BT_AUDIO.play('quest-complete-v2', { vol: 0.9 }); } catch (e) { _qcSfx = null; }
  if (!_qcSfx) { try { _qcSfx = BT_AUDIO.play('quest-complete', { vol: 0.9 }); } catch (e) { _qcSfx = null; } }
  if (!_qcSfx) BT_AUDIO.levelUp();
  /* v2.3.1745: the banner carries the REWARD on the completed side — it is
     the one moment the numbers are worth reading, and the world popup that
     used to carry them is behind the dialogue, which stays open through the
     hand-in (v2.3.1713 below). */
  showQuestBanner('completed', questPanel.quest.title,
    '+' + questPanel.quest.reward.gold + 'g'
    + (questPanel.quest.reward.xp ? '  ·  +' + questPanel.quest.reward.xp + ' XP' : ''),
    { gold: questPanel.quest.reward.gold || 0, xp: questPanel.quest.reward.xp || 0,
      compact: !!o.compact, auto: !!o.auto });
  if (o.auto) flyFromBanner(questPanel.quest);
  /* ═══ v2.3.1713: THE DIALOGUE SURVIVES THE HAND-IN ═══
     Owner: "make it so that turning in the quest after completion launches
     the quest dialog window (same behavior as when you first begin a quest)."
     acceptQuest above keeps the card up and just flips its status to active;
     this path closed it outright with setQuestPanel(null).  That left the
     giver's NEXT quest unoffered until the player walked 110px away and came
     back, because the proximity opener's latch (S._npcProxLatch in
     BroTown.jsx) is still armed from this same visit — standing right in
     front of him with a blank screen, which reads as "he has nothing for
     me".  So re-open on whatever he has next.
     getNpcQuest is the SAME lookup the proximity opener uses, deliberately:
     the card you get by standing still now matches the one you would have
     got by walking away and back, instead of being a second opinion about
     what he offers.  It reads the local R, which lines 99-110 above have
     already advanced (this quest turnedIn, the chain's next one made
     available), so it sees the post-hand-in world.
     Only close when the lookup comes back empty — his chain is genuinely
     finished, and an empty screen is then the truth rather than a dead end. */
  var _nextFromGiver = getNpcQuest(R, questPanel.npc);
  /* v2.3.4196: a hand-in whose last words send you to someone else ("Next, go
     see Mayor Bro") is the LAST thing he says then.  The owner, watching
     their kid: "the feed and seed guy immediately tells you the carrots are
     ready in a subsequent message after completing the quest and telling you
     mayor bro has a quest for you."  farm_2 (same giver, unlocked by farm_1
     AND fish_1) opened straight on top of farm_1's hand-in.  So a different
     quest of his, not this one's own `next`, waits for the next visit. */
  if (_nextFromGiver && _nextFromGiver.quest.id !== questPanel.quest.next
    && /\bnext, go see\b/i.test((questPanel.quest.dialogue && questPanel.quest.dialogue.complete) || '')) _nextFromGiver = null;
  var _nextPanel = _nextFromGiver
    ? _objectSpread(_objectSpread({}, questPanel), {}, {
      quest: _nextFromGiver.quest,
      status: _nextFromGiver.status
    })
    : null;
  if (!o.deferNext) setQuestPanel(_nextPanel);
  return _nextPanel;
}
