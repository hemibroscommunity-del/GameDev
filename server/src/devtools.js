/* ═══ v2.3.2240: THE OWNER'S TEST KIT ═══
 *
 * Owner: "Is there a test suite you can build that allows me to test features
 * directly without needing to play through the quest line?  Having to play
 * through slows down development greatly."
 *
 * The problem is real and measurable.  The fire trail (v2.3.2238) lives in
 * ember; ember is gated behind tut_4; tut_4 is the fourth link of a chain
 * that runs through three other zones.  So the only way to LOOK at a new
 * ember mechanic on a phone was to replay the tutorial, and a feature you
 * cannot look at is a feature you cannot judge.  The headless harness could
 * reach it, but the harness reports to a session, not to the owner's hand.
 *
 * ── WHAT THIS IS, AND WHAT IT DELIBERATELY IS NOT ────────────────────────
 * It is FOUR operations on the EXISTING operator HTTP surface (admin.js):
 * unlock the zone gates, hand over a kit, top the bars up, and stop taking
 * damage.  Nothing else.
 *
 * IT ADDS NO NEW CLIENT->SERVER WEBSOCKET MESSAGE, and that is the whole
 * security argument rather than a detail.  The socket is deny-by-default
 * (CLAUDE.md wire section) precisely because anything a client can SAY, a
 * cheater can say too; a `dev_warp` message would be exactly the forgeable
 * lever that list exists to prevent.  These are HTTP calls carrying the
 * ADMIN_KEY bearer token, so the panel in the client bundle is inert
 * scaffolding for anyone who does not have the owner's secret -- the same
 * posture as every other admin route, including the fail-closed 404 when no
 * key is configured at all.
 *
 * THERE IS NO WARP ENDPOINT, on purpose.  A server-side teleport was the
 * obvious shape and it is the wrong one twice over: the zone-entry sequence
 * (spawn monsters, spawn nodes, re-scale population, stamp the entry grace,
 * send the snapshot on both protocol versions, replay the fire trail, clear
 * stale entities for a safe zone) lives inside _handleMove, so a second
 * caller means either duplicating eight obligations or refactoring a
 * load-bearing path for a dev tool; and the CLIENT owns `S.currentZone`, so
 * a server that moved the player without being asked would leave the browser
 * rendering the zone it thinks it is still in.  Once the gate is open, the
 * ORDINARY move the client already sends does all of it correctly.  So
 * "warp" is: unlock here, then let the client walk through the front door.
 *
 * GOD MODE IS IN-MEMORY AND EXPIRES.  It rides `ps._godUntil`, a timestamp
 * on playerState and never on the persisted rpg blob (handoff rule 1), so it
 * dies on reconnect, on a deploy, and on its own timer.  There is no way to
 * leave it on by accident and no way for it to end up in a save file.  It
 * reuses the exact short-circuit shape `_zoneEntryGraceUntil` already has in
 * _applyDamage rather than inventing a second immunity mechanism.
 */
import { ACHV_KEY, achvAp } from './achievements.js'; /* v2.3.4354: /dev/apinfo */
import { QUEST_TOUR, GUILD_QUESTS } from './data.js'; /* v2.3.3525: the tour's steps; v2.3.4354: + a guild rung's AP (/dev/apinfo) */
import { GEM_ELEMENTS, gemGive, gemCount } from './gems.js'; /* v2.3.3516: the kit's gems, in the bag */
import { SHARD_CRACK } from './shardcrack.js'; /* v2.3.3516: the kit's shards */
import { LIFE_SKILL_KEYS } from './migrations.js'; /* v2.3.3229: the life skills a level can be set on */
import { GATHER_HITS } from './gathering.js'; /* v2.3.3229: 'hits' -- the skills whose harvests and cooks are hits */
import { PROG3, prog3RespecPoints } from './prog3.js'; /* v2.3.3313: the combat skills a level can be set on; v2.3.3541: + the deal (/dev/combat `deal`) */
import { bagGive, bagSet } from './bag.js'; /* v2.3.4810: the bag door */
import { GOLD_LOG, goldLogOf } from './gold.js'; /* v2.3.4903: the gold log (/dev/goldlog) */
import { bookRead } from './daybook.js'; /* v2.3.5125: the day's book's one reader (/dev/daybook) */
import { econCardRead } from './econcard.js'; /* v2.3.5093: the owner's card's other read (/dev/econcard) */
import { questStateSet, questCountSet, questForget, questKeptTake } from './queststate.js';   /* v2.3.5284: quest state's door (card R PR 5) */
import { xpMake } from './xp.js';   /* v2.3.5289: experience and levels' door (card R PR 10) */
import { ownerCursor } from './liveops.js';   /* v2.3.5607: the owner's reads, a page at a time (/dev/apinfo) */

export const DEVKIT = {
  /* The tutorial's own starter weapons -- copper/pine/pine.  Deliberately
     the literals data.js already grants rather than invented ones: a
     weaponType or tierKey this repo does not have would be sanitised into
     something subtly wrong, and a dev tool that hands you a broken item is
     worse than one that hands you nothing. */
  WEAPONS: [
    { kind: 'weapon', weaponType: 'greatsword', tierKey: 'copper', name: 'Test Great Sword' },
    { kind: 'weapon', weaponType: 'bow', tierKey: 'pine', name: 'Test Bow' },
    { kind: 'weapon', weaponType: 'staff', tierKey: 'pine', name: 'Test Staff' },
  ],
  /* ═══ v2.3.2875: AND ARMOUR ═══
     Owner: "add armor to the admin button (in the give weapons) so I can
     actually test it."  The two sets the game really mints -- the quest's
     copper (data.js tut quests) and the drop table's iron (data.js
     ARMOR_DROPS) -- with their own names, metals and tiers, for the same
     reason as the weapons above: a made-up piece is a piece no player can
     have.  Iron is tier 2, the last one ARMOR_FREE_TIERS lets anyone wear, so
     every piece here can be put on straight away. */
  ARMOR: [
    { kind: 'armor', name: 'Copper Torso', mat: 'copper', tierMult: 1.0 },
    { kind: 'legs', name: 'Copper Greaves', mat: 'copper', tierMult: 1.0 },
    { kind: 'armor', name: 'Iron Torso', mat: 'iron', tierMult: 2.0 },
    { kind: 'legs', name: 'Iron Greaves', mat: 'iron', tierMult: 2.0 },
  ],
  /* Levels are awarded through _prog3AwardXp with {flat:true} -- the SAME
     path a real kill uses, so the level-ups mint allocation points, cross
     milestones, recompute maxes and notify the client exactly as earned ones
     do.  Writing prog3 internals by hand would have produced a character in
     a state the real game can never reach, which is the classic way a dev
     tool starts reporting bugs that do not exist. */
  XP_PER_PRESS: 40000,
  GOD_MINUTES_MAX: 120,
  GOD_MINUTES_DEFAULT: 20,
};

export const devToolsMethods = {
  /* Every op needs the live player; some also need their socket. */
  _devTarget(playerId) {
    const ps = playerId ? this.playerState[playerId] : null;
    return ps ? { ps, ws: this._wsBySessionId(playerId) || null } : null;
  },

  /* Push the change to the player's own screen straight away.  Without this
     the panel says "done" and the game looks unchanged until the next tick
     that happens to mark them dirty, which reads as the button not working. */
  _devPush(playerId, ps) {
    this._saveRpg(playerId, ps);
    const ws = this._wsBySessionId(playerId);
    if (ws) this._sendPlayerState(ws, playerId);
    this.dirtyPlayers.add(playerId);
  },

  /* ═══ KIT + LEVELS ═══ */
  _devKit(playerId, opts) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const want = (opts && opts.what) || 'all';
    const out = { weapons: 0, armor: 0, levels: {} };

    if (want === 'all' || want === 'weapons') {
      for (const w of DEVKIT.WEAPONS) {
        try { if (this._grantQuestItem(ps, w, playerId)) out.weapons++; } catch (e) { /* a full stash is not fatal */ }
      }
      /* ═══ v2.3.2421: AND CLEAR WHAT DID NOT FIT ═══
         v2.3.2420 made _grantQuestItem park a weapon it cannot place on
         ps._questWeaponUnfit for the QUEST handlers to drain through
         _creditPlayer. This caller is not a quest handler and never drains,
         so on a full stash the dev kit would leave its rejects sitting on the
         scratch -- and the player's NEXT quest turn-in would drain them and
         pay them out as that quest's reward, under that quest's opIds. A dev
         tool would be minting real weapons into a real inbox, and shifting
         the quest's own occurrence counters while it did.

         Cleared rather than drained on purpose: "a full stash is not fatal"
         is this kit's existing contract, an operator can simply ask again
         after freeing a slot, and a debug affordance has no business writing
         to the idempotency journal that real payouts converge on. */
      questKeptTake(ps, '_questWeaponUnfit', 'dev_kit_weapons');   /* v2.3.5284: the quest door */
    }
    if (want === 'all' || want === 'armor') {
      /* v2.3.2875: through _grantQuestItem, the path a quest's armour reward
         takes -- minted into the provenance ledger (gear_prov:, src 'quest'),
         parked on `_questGrantOverflow`, and announced to the client as
         `quest_reward_stashed`, which puts each piece in the bag (armour
         stashes are client-held; the server adopts them on the next join).
         The scratch is DRAINED here and cleared, for the v2.3.2421 reason:
         left on it, the player's next quest turn-in would announce these
         pieces again as that quest's reward. */
      questKeptTake(ps, '_questGrantOverflow', 'dev_kit_armor_clear');   /* v2.3.5284 */
      /* v2.3.3142: `quality` -- the kit's armour in a grade, so the owner can
         wear and see each one's look (glint.js GRADE_LOOK).  Admin-only, like
         every /dev/ op, and minted into the ledger like the plain kit, so a
         godly piece counts as godly. */
      const q = opts && (opts.quality === 'rare' || opts.quality === 'elite' || opts.quality === 'godly') ? opts.quality : null;
      for (const a of DEVKIT.ARMOR) {
        try { this._grantQuestItem(ps, q ? { ...a, quality: q } : a, playerId); } catch (e) { /* one bad piece must not stop the rest */ }
      }
      const over = questKeptTake(ps, '_questGrantOverflow', 'dev_kit_armor') || [];   /* v2.3.5284: read and emptied in one */
      const ws = t.ws || this._wsBySessionId(playerId);
      for (const piece of over) {
        if (!ws) break;
        try { this._send(ws, { type: 'quest_reward_stashed', payload: { questId: 'devkit', item: piece } }); out.armor++; } catch (e) { /* best effort */ }
      }
    }
    /* ═══ v2.3.3187: A SHIELD, AND POLISHED GEMS ═══
       For the shield gem slot (shieldgem.js) and mp-shieldgem: the
       tutorial's own Pine Shield through _grantQuestItem -- minted into the
       ledger exactly as tut_1 mints it, and only into an empty ps.shield, the
       quest's own rule -- and polished gems onto the worker's own count, the
       elements the game has (v2.3.3516: gems.js GEM_ELEMENTS, into the bag), `count` each (3; 1-50).  Neither is
       part of 'all': the owner's kit button gives what it always gave. */
    if (want === 'shield') {
      try { out.shield = !!this._grantQuestItem(ps, { kind: 'shield', gearBase: 'wood', tierMult: 1.0, name: 'Pine Shield' }, playerId); } catch (e) { out.shield = false; }
    }
    if (want === 'gems') {
      const n = Math.max(1, Math.min(50, Math.floor(Number(opts && opts.count) || 3)));
      /* v2.3.3516: into the BAG (gems.js: gems live there now), every gem
         element -- the amulets' nine and Flora; `raw: true` for raw gems */
      const raw = !!(opts && opts.raw === true);
      out.gems = {};
      for (const g of GEM_ELEMENTS) {
        gemGive(ps, g, raw, n);
        /* the kit's elemental gems stand for gems the player made: their
           sets pay the Enchanting XP (weapongem.js "THE XP, ONCE A GEM") */
        if (!raw) this._gemMade(ps, g, n);
        out.gems[(raw ? 'gem_raw_' : 'gem_') + g] = gemCount(ps, g, raw);
      }
    }
    /* ═══ v2.3.3516: SHARDS, for the crack (shardcrack.js) ═══
       `count` (3; 1-200) of every land's shard that holds a gem -- the eight
       of SHARD_CRACK.LANDS.  Not part of 'all'. */
    if (want === 'shards') {
      const n = Math.max(1, Math.min(200, Math.floor(Number(opts && opts.count) || 3)));
      if (!ps.inventory || typeof ps.inventory !== 'object') ps.inventory = {};
      out.shards = {};
      for (const land of Object.keys(SHARD_CRACK.LANDS)) {
        const k = 'shard_' + land;
        bagGive(ps.inventory, k, n, 'dev_shards'); /* v2.3.4810: the bag door */
        out.shards[k] = ps.inventory[k];
      }
    }
    if (want === 'all' || want === 'levels') {
      /* Only for a prog3 character; a legacy save has no trained skills to
         award into and silently doing nothing is better than half-writing a
         progression shape this build does not own. */
      if (ps.prog3 && ps.prog3.sk) {
        for (const cat of ['sword', 'bow', 'staff']) {
          const before = ps.prog3.sk[cat] ? ps.prog3.sk[cat].level : 0;
          this._prog3AwardXp(playerId, ps, cat, DEVKIT.XP_PER_PRESS, { flat: true });
          const after = ps.prog3.sk[cat] ? ps.prog3.sk[cat].level : 0;
          out.levels[cat] = { before, after };
        }
      } else {
        out.levels = 'skipped: not a prog3 character';
      }
    }
    this._devPush(playerId, ps);
    return { ok: true, ...out };
  },

  /* ═══ v2.3.2277: FINISH EVERY QUEST ═══
   *
   * Owner: "starting fresh with new characters forces me to go through the
   * tutorial to access zones that I usually need to playtest in ... Having the
   * finish all quests button will be good in that mode."
   *
   * It has to be a SERVER op.  The worker is the only durable writer of
   * ps._quests and its player_state echo overwrites whatever the client
   * believes, so a client-side "mark them done" is undone by the next tick.
   * And it has to be on the /api/admin HTTP road rather than a websocket
   * message: server/test/mirror-audit.test.mjs asserts there is no
   * `case 'dev...':` in the message switch and no channel.send in DevPanel,
   * and devtools.test.mjs forges five such messages and asserts nothing
   * happens.  Those pins are the reason a dev tool cannot be forged by a
   * player in the shared room, so they are not obstacles to route around.
   *
   * THE QUEST IDS COME FROM THE SERVER'S OWN TABLE, never from the request
   * body.  A body-supplied id would be a client-supplied map key, which is
   * CLAUDE.md rule 4 and three separate '__proto__' incidents; iterating
   * QUEST_REWARDS sidesteps the question rather than guarding it.
   *
   * IT PAYS NO REWARDS, deliberately.  The point is to clear the gates and
   * empty the quest log, not to mint items -- and minting a full quest line's
   * worth of gear into a live shared economy from a debug button is a
   * different feature with different consequences.  /dev/kit is the one that
   * hands out equipment, and it says so. */
  _devFinishQuests(playerId, body) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const table = this._QUEST_REWARDS_DATA();
    const finished = [];
    /* v2.3.3121: `except`, a quest-id prefix left as it is -- 'beast_' keeps
       Beastmaster Bro's line for mp-beastmaster to play from its start */
    const except = body && typeof body.except === 'string' && body.except ? body.except : null;
    for (const qid of Object.keys(table)) {
      if (except && qid.startsWith(except)) continue;
      if (ps._quests && ps._quests[qid] === 'turnedIn') continue;
      questStateSet(ps, qid, 'turnedIn', 'dev_finish_all');   /* v2.3.5284: the quest door */
      finished.push(qid);
    }
    this._devPush(playerId, ps);
    /* 'turnedIn' satisfies the zone gate the same way 'active' does, so this
       opens the gated zones as a side effect -- reported rather than assumed,
       because "finish quests" and "open zones" are two different asks and the
       owner should not have to guess which button did what. */
    return { ok: true, finished: finished.length, quests: finished, total: Object.keys(table).length };
  },

  /* ═══ v2.3.3525: A COUNTED OBJECTIVE, SET ═══
     {quest, n}: what the worker has counted toward an ACTIVE quest whose
     objective it counts (quests.js QUEST_COUNTED: a kill, a farm act, a
     craft, a cook, a race, traps...) -- `_questKills[quest]`, 0 to 999.  The
     tour's phone scenario (mp-questline) seeds a counted step this way, as it
     seeds a collected one with an item: the beds, the forge, the Cookhouse
     and the race each have their own scenario.  Never a hand-in: the quest
     is still the player's to claim. */
  _devQuestCount(playerId, body) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const quest = body && typeof body.quest === 'string' ? body.quest : '';
    const table = this._QUEST_REWARDS_DATA();
    if (!quest || !Object.prototype.hasOwnProperty.call(table, quest)) return { ok: false, error: 'no such quest' };
    if (!ps._quests || ps._quests[quest] !== 'active') return { ok: false, error: 'quest not active' };
    const n = Math.max(0, Math.min(999, Math.floor(Number(body.n) || 0)));
    questCountSet(ps, quest, n, 'dev_count');   /* v2.3.5284: the quest door */
    this._devPush(playerId, ps);
    return { ok: true, quest, n };
  },

  /* ═══ v2.3.3525: JUMP THE TOUR TO A STEP ═══
     {at}: every step of the tour before `at` handed in (no rewards paid, as
     "Finish all quests"), `at` offered, and every step after it forgotten,
     its count too -- so the owner can rehearse any step before the exposé
     (the Test panel's "Tour: jump to"), and mp-race can start at Lil Bro.
     The tour's steps are QUEST_TOUR, in its suggested order (data.js; the
     town opens all at once after tut_1, so "before" is that order's).  The
     tools the steps before it
     hand over (the pickaxe, the axe, the rod) are given if missing; the
     starting kit is the Test panel's own "kit" button. */
  _devTour(playerId, body) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const table = this._QUEST_REWARDS_DATA();
    const tour = QUEST_TOUR.filter((q) => Object.prototype.hasOwnProperty.call(table, q));
    const at = body && typeof body.at === 'string' ? body.at : '';
    const i = tour.indexOf(at);
    if (i < 0) return { ok: false, error: 'not a step of the tour', tour };
    const tools = [];
    tour.forEach((q, k) => {
      if (k < i) {
        questStateSet(ps, q, 'turnedIn', 'dev_tour_done');   /* v2.3.5284: the quest door */
        for (const g of (Array.isArray(table[q].grantOnAccept) ? table[q].grantOnAccept : [])) {
          if (g && g.kind === 'inv' && g.max === 1 && this._grantQuestItem(ps, g, playerId)) tools.push(g.key);
        }
      } else {
        /* v2.3.5284: the quest door: state and progress gone, the chosen step opened */
        questForget(ps, q, 'dev_tour_reset');
        if (k === i) questStateSet(ps, q, 'available', 'dev_tour_open');
      }
    });
    this._devPush(playerId, ps);
    return { ok: true, at, step: i + 1, of: tour.length, tools };
  },

  /* ═══ VITALS: refill, and optionally stop taking damage ═══ */
  _devVitals(playerId, opts) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const o = opts || {};
    const out = {};

    if (o.heal !== false) {
      this._recomputeMaxes(ps);
      this._hpSet(ps, ps.maxHp, 'dev_heal');
      if (typeof ps.maxStamina === 'number') ps.stamina = ps.maxStamina;
      if (typeof ps.maxMana === 'number') ps.mana = ps.maxMana;
      this._lifeTo(ps, 'alive', 'dev_heal'); /* v2.3.4820: the life door */
      out.healed = { hp: ps.hp, stamina: ps.stamina, mana: ps.mana };
    }
    /* v2.3.3006: a stamina level to test against -- a sprint running dry
       (mp-sprint) in two seconds rather than nine.  After the heal, so
       `{ stamina: 20 }` alone is "healed, with 20 stamina". */
    if (typeof o.stamina === 'number' && Number.isFinite(o.stamina) && typeof ps.maxStamina === 'number') {
      ps.stamina = Math.max(0, Math.min(ps.maxStamina, o.stamina));
      out.stamina = ps.stamina;
    }
    /* v2.3.3058: an HP level the same way -- a No man's land kill (mp-nomansland)
       in one blow rather than a dozen.  Never 0: a death is the game's to
       make, through _handlePlayerDeath, not a number set here. */
    if (typeof o.hp === 'number' && Number.isFinite(o.hp) && typeof ps.maxHp === 'number') {
      this._hpSet(ps, Math.max(1, Math.min(ps.maxHp, Math.floor(o.hp))), 'dev_hp');
      out.hp = ps.hp;
    }

    if (o.god !== undefined) {
      if (o.god) {
        /* Bounded on purpose: a dev immunity with no end is the one that
           gets left on, and this one cannot be seen in any UI the owner
           looks at while playing. */
        const mins = Math.max(1, Math.min(DEVKIT.GOD_MINUTES_MAX,
          Number(o.godMinutes) || DEVKIT.GOD_MINUTES_DEFAULT));
        ps._godUntil = Date.now() + mins * 60000;
        out.god = { until: ps._godUntil, minutes: mins };
      } else {
        ps._godUntil = 0;
        out.god = false;
      }
    }
    this._devPush(playerId, ps);
    return { ok: true, ...out };
  },

  /* What the panel shows: the truth from the server, so a button that did
     nothing cannot look like it worked. */
  _devState(playerId) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    return {
      ok: true,
      zone: ps.z,
      hp: ps.hp, maxHp: ps.maxHp,
      god: !!(ps._godUntil && Date.now() < ps._godUntil),
      godMsLeft: ps._godUntil ? Math.max(0, ps._godUntil - Date.now()) : 0,
      /* v2.3.3430: test mode (testmode.js) -- on for this character, and
         whether the room allows it (the `testmode: false` kill switch) */
      testMode: ps._testMode === true,
      testModeAllowed: this._testModeAllowed(),
      /* v2.3.3538: the worker's own character level (prog3.js
         _prog3CharLevel: the highest skill, or the sum with `onelevel:
         false`) -- it was summed here inline, a copy of the old rule */
      charLevel: (ps.prog3 && ps.prog3.sk) ? this._prog3CharLevel(ps) : null,
      /* v2.3.3265: your sparring clones, their skill and the score (spar.js) */
      spar: this._sparSummary ? this._sparSummary(playerId) : null,
      /* v2.3.3321: the monsters the worker holds in your zone -- how many,
         how many alive, and how soon the next comes back.  mp-hitreal once
         found nothing to fight in ember for ten minutes with no way to say
         whether the worker had stopped respawning or the phone had lost its
         list; this is the worker's half of that answer. */
      monsters: this._devZoneMonsters(ps.z),
    };
  },

  _devZoneMonsters(z) {
    const list = (z && Array.isArray(this.monsters[z])) ? this.monsters[z] : null;
    if (!list) return null;
    const now = Date.now();
    let alive = 0, next = null;
    for (const m of list) {
      if (m.alive) { alive++; continue; }
      if (m.respawnAt > 0) {
        const d = m.respawnAt - now;
        if (next == null || d < next) next = d;
      }
    }
    return { n: list.length, alive, nextMs: next };
  },

  /* ═══ v2.3.3558: HURT A MONSTER, THE REAL WAY ═══
     For the QA scenario of the Goo Grotto's giant slime (mp-slimeboss): a
     fight to each of its marks takes minutes on a box drawing a few frames a
     second.  `dmg` of damage to a live monster of the player's zone -- its
     `id`, or the dungeon's boss with `boss: true` -- through _applyMonsterDot,
     the path a damage-over-time tick takes: a splitting boss's floor and the
     damageable gate hold (slimeboss.js), the credit is the player's, a kill
     resolves as any.  ADMIN_KEY-gated like every dev op. */
  _devHurt(playerId, body) {
    const ps = this.playerState[playerId];
    const z = ps && ps.z;
    const list = z ? this.monsters[z] : null;
    if (!Array.isArray(list)) return { ok: false, error: 'no monsters here' };
    const b = body || {};
    const m = b.boss === true
      ? list.find((x) => x && x.alive && x._dungeonBoss)
      : list.find((x) => x && x.alive && typeof b.id === 'string' && x.id === b.id);
    if (!m) return { ok: false, error: 'no such live monster in your zone' };
    const dmg = Math.max(1, Math.min(10000000, Math.floor(Number(b.dmg) || 1)));
    const dealt = this._applyMonsterDot(z, m, dmg, playerId, 'dev');
    return { ok: true, id: m.id, dealt, hp: m.hp, maxHp: m.maxHp, floor: this._monsterHpFloor(m) };
  },

  /* ═══ v2.3.3016: END THE WAVE YOU STAND IN ═══
     For the QA scenario of the Wheel's dungeons (mp-wheeldungeon): three
     waves and a boss of a land's monsters take a real fight minutes a run on
     a test box drawing a few frames a second.  Every live monster of the
     dungeon the player stands in dies where it is -- no kill credit, no loot:
     the run's own tick (dungeon.js _tickDungeons) brings the next wave, the
     boss or the clear exactly as a fight would.  ADMIN_KEY-gated like every
     dev op; nothing outside a dungeon: a player in no instance gets ok:false. */
  _devClearWave(playerId) {
    const ps = this.playerState[playerId];
    const z = ps && ps.z;
    if (!z || !/^dungeon:/.test(z) || !Array.isArray(this.monsters[z])) return { ok: false, error: 'not in a dungeon' };
    let cleared = 0;
    for (const m of this.monsters[z]) {
      if (!m.alive) continue;
      m.alive = false;
      m.hp = 0;
      m.respawnAt = 0;
      this._markMonsterDirty(z, m.id);
      cleared++;
    }
    return { ok: true, zone: z, cleared };
  },

  /* v2.3.3127: RIPEN MY FARM.  A Cloudpetal takes eight real hours, so
     neither the owner nor a phone test could ever see a harvest without
     waiting for one.  Every planted bed of this player's farm (farm.js) is
     made ripe NOW -- its readyAt set to the worker's clock -- and the farm is
     re-sent if they are online.  Nothing else moves: no crop is planted, no
     item is paid; the harvest still goes through the worker's own handler.
     The kit's posture (header): an operator HTTP call behind ADMIN_KEY, never
     a socket message a client could say. */
  async _devFarmRipe(playerId) {
    /* v2.3.7002 (card FRM PR 2): and the player's plots in the town
       (farmspots.js _farmSpotsRipe: their sectors put, the player and the
       others in sight told), counted in `ripened` and alone in `spots` */
    const spots = this._farmSpotsRipe ? await this._farmSpotsRipe(playerId) : 0;
    const stored = await this.state.storage.get('farm:' + playerId);
    /* ok with nothing done, not a 404: the panel reads every 404 as "is that
       character online?", which is not the question here. */
    if (!stored) return { ok: true, ripened: spots, spots, note: 'no farm yet' };
    /* v2.3.3127: never rewrite a newer worker's record (farm.js FARM.V) */
    if (this._farmNewer(stored)) return { ok: true, ripened: spots, spots, note: 'farm record from a newer worker' };
    const rec = this._farmHeal(stored);
    const now = Date.now();
    let ripened = 0;
    for (const p of rec.plots) {
      if (p.s === 'planted' && p.readyAt > now) { p.readyAt = now; ripened++; }
    }
    await this.state.storage.put('farm:' + playerId, rec);
    this._farmSend(playerId, this._farmView(rec, now));
    return { ok: true, ripened: ripened + spots, spots };
  },

  /* ═══ v2.3.3229: A LIFE SKILL AT ANY LEVEL, TO FEEL THE HIT LADDER ═══
     The hit ladder (gathering.js gatherHitRoll) is felt by the level: Mining
     3 hits 1 eight times in ten, Mining 11 never does.  Levels come slowly
     (half as fast since v2.3.3090), so the owner's test panel and the QA
     scenario (mp-hitladder) set one at once: `skill` a life skill's name, or
     'hits' for the four whose harvests and cooks are hits (mining,
     woodcutting, fishing, cooking -- GATHER_HITS.MS); `level` 1-120, its XP
     0.  The next plan rolled reads it.  The admin key's, like every lever
     here: no new socket message. */
  _devLifeSkill(playerId, body) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const b = body || {};
    const names = b.skill === 'hits' ? Object.keys(GATHER_HITS.MS) : [b.skill];
    if (!names.every((k) => typeof k === 'string' && LIFE_SKILL_KEYS.includes(k))) {
      return { ok: false, error: 'skill: one of ' + LIFE_SKILL_KEYS.join(', ') + ', or hits' };
    }
    const level = Math.max(1, Math.min(120, Math.floor(Number(b.level) || 1)));
    if (!ps.lifeSkills || typeof ps.lifeSkills !== 'object') ps.lifeSkills = {};
    for (const k of names) xpMake(ps.lifeSkills, k, level, 'dev_life');   /* v2.3.5289: the experience door */
    this._devPush(playerId, ps);
    return { ok: true, skills: names, level };
  },

  /* ═══ v2.3.3313: A COMBAT LEVEL TO TEST AGAINST ═══
     An alliance counts members at character level 5 or more (alliance.js
     ACTIVE_LEVEL) -- since v2.3.3538 a weapon at level 5 (the level is the
     highest skill, a new character 1), a while of fighting -- so its phone
     check (mp-alliance) sets them here, as
     /dev/lifeskill sets a life skill.  The trained level alone, xp 0: no
     points are minted, which the real road pays a level, so a character
     raised here has fewer points to spend than one that fought there. */
  _devCombatLevel(playerId, body) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const b = body || {};
    const names = b.skill === 'all' ? PROG3.SKILLS.slice() : [b.skill];
    if (!names.every((k) => typeof k === 'string' && PROG3.SKILLS.includes(k))) {
      return { ok: false, error: 'skill: one of ' + PROG3.SKILLS.join(', ') + ', or all' };
    }
    if (!ps.prog3 || !ps.prog3.sk || typeof ps.prog3.sk !== 'object') return { ok: false, error: 'no combat skills' };
    const level = Math.max(1, Math.min(PROG3.LEVEL_CAP, Math.floor(Number(b.level) || 1)));
    for (const k of names) xpMake(ps.prog3.sk, k, level, 'dev_skill');   /* v2.3.5289: the experience door */
    /* v2.3.3541: `deal: true` -- and the points those levels give, every
       placed one back (the free points reset's own deal, prog3RespecPoints):
       a level set by this lever alone left the pools where they were, so the
       Points tab had nothing to spend (mp-pointsreset) */
    if (b.deal === true) prog3RespecPoints(ps.prog3, typeof this._oneLevelOn === 'function' ? !this._oneLevelOn() : false, 'dev_deal', typeof this._prog3SixOn === 'function' && this._prog3SixOn());   /* v2.3.5283: the skill points' door; v2.3.6981: + six points */
    this._prog3Recompute(ps);
    this._devPush(playerId, ps);
    return { ok: true, skills: names, level, charLevel: ps.level, ...(b.deal === true ? { pool: ps.prog3.pool, shared: ps.prog3.shared, free: ps.prog3.free /* v2.3.6981 */ } : {}) };
  },

  /* ═══ v2.3.3120: PET TRAPPING'S TEST LEVERS (trapping.js) ═══
     At 1% at best, looking at a catch means a hundred kills -- so, for the
     owner's test kit and the QA scenario (mp-trapping), the levers a catch
     needs, on this same admin-key surface (no new socket message):
       level   set the player's Trapping level (1-120);
       traps   set the box traps in the bag; logs: pine logs, for the Traps tab;
       next    'catch' or 'miss': the player's NEXT roll is that, whatever the
               odds (in memory, one roll, gone on a deploy -- trapping.js
               `_trapForced`); never stored, never on the wire;
       kill    a monster id in the player's zone: killed with all of its damage
               the player's, through the real kill path (_resolveMonsterKill), so
               the trap springs exactly as a real kill springs it. */
  _devTrapping(playerId, body) {
    const t = this._devTarget(playerId);
    if (!t) return { ok: false, error: 'player not online' };
    const ps = t.ps;
    const b = body || {};
    const out = { ok: true };
    const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
    if (!ps.lifeSkills || typeof ps.lifeSkills !== 'object') ps.lifeSkills = {};
    if (!ps.inventory || typeof ps.inventory !== 'object') ps.inventory = {};
    if (b.level != null) { const L = clampInt(b.level, 1, 120); xpMake(ps.lifeSkills, 'trapping', L, 'dev_trapping'); out.level = L; }   /* v2.3.5289: the experience door */
    if (b.traps != null) { const n = clampInt(b.traps, 0, 999); bagSet(ps.inventory, 'trap_box', n, 'dev_traps'); out.traps = n; }
    if (b.logs != null) { const n = clampInt(b.logs, 0, 999); bagSet(ps.inventory, 'wood_pine_log', n, 'dev_logs'); /* v2.3.4810: the bag door (both lines) */ out.logs = n; }
    /* v2.3.3123: `look: {gold, size}` -- the NEXT pet made (a catch, or the
       `pet` lever below) comes out golden and/or this size, for the reveal's
       phone test (mp-petsmatter) and the owner's own look at one.  Never set
       by play and never stored, like `next`. */
    if (b.look && typeof b.look === 'object') {
      if (!(this._petLookForced instanceof Map)) this._petLookForced = new Map();
      const lk = {};
      if (typeof b.look.gold === 'boolean') lk.gold = b.look.gold;
      if (b.look.size != null && Number.isFinite(Number(b.look.size))) lk.size = Number(b.look.size);
      this._petLookForced.set(playerId, lk);
      out.look = lk;
    }
    /* v2.3.3122: `pet: {home, level, tradeable}` -- a pet in the record as a
       catch makes one (petbook.js _petbookAddCatch), for the trading phone
       test (mp-pettrade); `tradeable` puts its catch a day back, past the
       24-hour hold.  The admin key's, like every lever here. */
    if (b.pet && typeof b.pet === 'object') {
      const home = typeof b.pet.home === 'string' ? b.pet.home : 'frost';
      const lvl = clampInt(b.pet.level || 1, 1, 100);
      const T = Math.max(lvl, (ps.lifeSkills.trapping && ps.lifeSkills.trapping.level) || 1);
      const made = this._petbookAddCatch(playerId, ps, { home, level: lvl, arch: 'snowman' }, T, Date.now());
      if (!made) { out.ok = false; out.error = 'the pets record is not loaded'; }
      else {
        if (b.pet.tradeable) {
          const book = this._petbookOf(playerId);
          const rp = book && book.rec.list.find((q) => q.id === made.id);
          if (rp) { rp.tradeAfter = Date.now() - 1000; this._petbookSave(playerId, book); }
        }
        this._petbookSend(playerId);
        out.pet = made.id;
      }
    }
    if (b.next === 'catch' || b.next === 'miss') {
      if (!(this._trapForced instanceof Map)) this._trapForced = new Map();
      this._trapForced.set(playerId, b.next);
      out.next = b.next;
    }
    if (typeof b.kill === 'string' && b.kill) {
      const m = (this.monsters[ps.z] || []).find((x) => x && x.id === b.kill);
      if (!m || !m.alive) { out.ok = false; out.error = 'no such live monster in your zone'; }
      else {
        /* v2.3.3121: `xp`, what this one kill pays in combat XP -- a pet's
           level-up (a tenth of it) in one kill rather than twenty-five
           (mp-beastmaster).  Put back after, unless the death is deferred (a
           slime's swell pays at its blast). */
        const keepXp = m.xp;
        if (b.xp != null) m.xp = clampInt(b.xp, 1, 1000000);
        m.dmgByPlayer = Object.create(null);
        m.dmgByPlayer[playerId] = m.maxHp || 1;
        m.hp = 0;
        this._resolveMonsterKill(ps.z, m, playerId, ps, 'dev');
        if (b.xp != null && !(m._burstUntil > Date.now())) m.xp = keepXp;
        out.killed = m.id;
      }
    }
    this._devPush(playerId, ps);
    return out;
  },

  /* v2.3.4354: /dev/apinfo?name= -- every character of that name (any case),
     each with its AP split by source: quests (+5 a hand-in; no time is kept),
     the guild rungs (no time kept), the achievements (each with the time it
     was earned: achv.got), and the AP on each daily snapshot (rpgsnap:, the
     last 7 days the player joined: how the total grew day by day).  A scan of
     char: -- the owner's lever only, never on a player's path. */
  /* v2.3.5607: A PAGE AT A TIME (card OPS PR 8; red team RT-2 F9: it
     listed up to 20,000 `char:` records at once).  OWNER_PAGE characters a
     request, after the id `after`; `next` for the page after (null: the
     last).  A page with nobody of the name answers ok with none and its
     `next` (the panel follows it); 'no character named' only when one page
     was the whole list. */
  async _apInfo(nameIn, afterIn) {
    const want = String(nameIn || '').trim().toLowerCase();
    if (!want) return { ok: false, error: 'name required' };
    const after = ownerCursor(afterIn);
    const ids = [];
    let next = null;
    try {
      const pg = await this._ownerPage('char:', after);
      next = pg.next;
      for (const [k, c] of pg.page) {
        if (c && typeof c.name === 'string' && c.name.trim().toLowerCase() === want) ids.push([k.slice(5), c]);
      }
    } catch (e) { return { ok: false, error: 'could not read the characters' }; }
    if (!ids.length && after === null && next === null) return { ok: false, error: 'no character named ' + nameIn };
    const out = [];
    for (const [id, c] of ids.slice(0, 10)) {
      const rpg = (await this.state.storage.get('rpg:' + id)) || {};
      const achv = (await this.state.storage.get(ACHV_KEY(id))) || {};
      const claims = (await this.state.storage.get('guild_claims:' + id)) || {};
      const snaps = await this.state.storage.list({ prefix: 'rpgsnap:' + id + ':', limit: 31 });   /* v2.3.5607: two rings of SNAPSHOT.KEEP (7) are kept; bounded all the same */
      const q = rpg._quests || {};
      const handed = Object.keys(q).filter((k) => q[k] === 'turnedIn');
      const guild = [];
      for (const sk of Object.keys(claims)) {
        for (let i = 0; i < (claims[sk] | 0); i++) {
          const g = GUILD_QUESTS[i];
          if (g) guild.push({ skill: sk, level: g.checkLvl, ap: g.ap });
        }
      }
      const got = (achv && achv.got) || {};
      const achievements = Object.keys(got).map((a) => ({ id: a, ap: achvAp(a), at: got[a] || 0, times: (achv.n && achv.n[a]) || 1 }))
        .sort((a, b) => a.at - b.at);
      const ps = this.playerState[id];
      const total = Math.floor(Number((ps && ps.achievementPoints) ?? rpg.achievementPoints) || 0);
      const fromQuests = handed.length * (this.QUEST_AP_REWARD || 5);
      const fromGuild = guild.reduce((n, g) => n + g.ap, 0);
      const fromAchv = achievements.reduce((n, a) => n + (a.ap || 0), 0);
      out.push({
        id, name: c.name, createdAt: c.createdAt || null, online: !!ps,
        total, fromQuests, fromGuild, fromAchievements: fromAchv,
        unexplained: total - fromQuests - fromGuild - fromAchv,
        quests: handed, guild, achievements,
        playtime: (rpg && rpg.playtime) || null,
        daily: [...snaps.entries()].map(([k, b]) => ({ day: k.slice(('rpgsnap:' + id + ':').length), ap: (b && b.achievementPoints) || 0 })),
      });
    }
    return { ok: true, players: out, next };
  },

  /* Routed from _adminFetch, so auth, the fail-closed 404 and the audit log
     are all inherited rather than re-implemented.  Returns null when the
     path is not ours, so the caller falls through to its own 404. */
  async _devFetch(request, path, json) {
    if (!path.startsWith('/dev/')) return null;
    if (request.method === 'GET' && path === '/dev/state') {
      const url = new URL(request.url);
      const playerId = url.searchParams.get('id');
      if (!playerId) return json({ ok: false, error: 'id required' }, 400);
      const r = this._devState(playerId);
      return json(r, r.ok ? 200 : 404);
    }
    /* v2.3.4903: THE GOLD LOG (gold.js, the gold door's step 3): a live
       player's last moves of gold, oldest first -- when, the road, how much,
       the purse after.  Memory only; read-only. */
    if (request.method === 'GET' && path === '/dev/goldlog') {
      const id = new URL(request.url).searchParams.get('id');
      const ps = id && Object.prototype.hasOwnProperty.call(this.playerState, id) ? this.playerState[id] : null;
      if (!ps) return json({ ok: false, error: 'not here' }, 404);
      return json({ ok: true, id, coins: ps.coins, on: this._goldLogOn(), keep: GOLD_LOG.KEEP, log: goldLogOf(ps) });
    }
    /* v2.3.3323: every flagged player, for the Test panel's Bot flags
       section (botfp.js _botfpFlaggedList) -- the anti-bot review's fix 9 */
    if (request.method === 'GET' && path === '/dev/botflags') {
      /* v2.3.3723: the score in force (the hidden settings), not the placeholder */
      await this._hiddenEnsure();
      /* v2.3.5607: a page at a time (`after`, `next`: botfp.js _botfpFlaggedPage; red team RT-2 F9) */
      const pg = await this._botfpFlaggedPage(new URL(request.url).searchParams.get('after'));
      return json({ ok: true, flagged: pg.flagged, next: pg.next, flagAt: this._hid().FLAG_AT });
    }
    /* v2.3.3723: THE HIDDEN SETTINGS (hidden.js): GET the list, POST {name,
       value} one (null: its placeholder), DELETE ?name= one or all.  No
       playerId: they are the room's, not a character's */
    if (path === '/dev/hidden') return this._hiddenAdmin(request, new URL(request.url), json);
    /* v2.3.3430: every character in test mode (testmode.js), newest first */
    if (request.method === 'GET' && path === '/dev/testmodes') {
      const r = await this._testModeList();
      return json(r, r.ok ? 200 : 500);
    }
    /* v2.3.4354: WHERE A PLAYER'S ACHIEVEMENT POINTS CAME FROM, and when
       (the owner, 2026-11-08: a judge, "puzzlesolver", top of the AP board
       with 120 -- "which types total to the 120" and "one play session or
       multiple").  Read-only; the Test panel's "Player AP" box. */
    if (request.method === 'GET' && path === '/dev/apinfo') {
      const q = new URL(request.url).searchParams;
      const r = await this._apInfo(q.get('name'), q.get('after'));   /* v2.3.5607: + `after`, a page at a time */
      return json(r, r.ok ? 200 : 404);
    }
    /* v2.3.4545: WHAT PLAYERS DREW (charwatch.js): every character with a drawing, newest first, a page at a
       time -- the Test panel's "Player drawings" page.  Read-only. */
    if (request.method === 'GET' && path === '/dev/looks') {
      const r = await this._watchLooks(new URL(request.url).searchParams);
      return json(r, r.ok ? 200 : 500);
    }
    /* v2.3.5125: THE DAY'S BOOK (daybook.js), the newest `days` (1 to 60, 7 when not said): its parts as
       stored plus what waits to be written.  The ONE route the book is read by: the Test panel's "Copy table"
       (ReportTable.jsx) and card E's owner's card.  Read-only. */
    if (request.method === 'GET' && path === '/dev/daybook') {
      const r = await bookRead(this, new URL(request.url).searchParams.get('days') || 7);
      return json(r, r.ok ? 200 : 500);
    }
    /* v2.3.5093: THE OWNER'S CARD'S OTHER READ (econcard.js, card E PR 12): the daily snapshots' world sums
       and the transfer ledger's days, summed, for the economy card's numbers.  Read-only. */
    if (request.method === 'GET' && path === '/dev/econcard') {
      const r = await econCardRead(this, new URL(request.url).searchParams.get('days') || 1);
      return json(r, r.ok ? 200 : 500);
    }
    /* v2.3.6001: THE USAGE METER (usagemeter.js, card CS PR 2): the rows written and read and the messages
       sent since the room started and today (UTC), by kind, the six cost switches' named apart.  Memory only,
       read-only; the Test panel's "Usage" box (UsageMeter.jsx). */
    if (request.method === 'GET' && path === '/dev/usage') return json(this._usageRead(Date.now()));
    /* v2.3.4545: EVERY PLAYER'S ACCURACY, a day (accuracy.js) -- the Test panel's "Accuracy" box.  Read-only. */
    if (request.method === 'GET' && path === '/dev/accuracy') {
      const r = await this._accAdminDays(new URL(request.url).searchParams.get('days') || 14);
      return json(r, r.ok ? 200 : 500);
    }
    if (request.method !== 'POST') return null;

    const body = await request.json().catch(() => ({}));
    /* v2.3.4545: "I have looked at these" -- the room's mark, not a character's (charwatch.js) */
    if (path === '/dev/lookseen') {
      const r = await this._watchSeen();
      await this._adminLog({ op: 'lookseen', result: r });
      return json(r, 200);
    }
    const playerId = body && body.playerId;
    if (!playerId) return json({ ok: false, error: 'playerId required' }, 400);

    let result = null;
    if (path === '/dev/kit') result = this._devKit(playerId, body);
    else if (path === '/dev/vitals') result = this._devVitals(playerId, body);
    else if (path === '/dev/quests') result = this._devFinishQuests(playerId, body);   /* v2.3.2277; v2.3.3121: + except */
    else if (path === '/dev/tour') result = this._devTour(playerId, body);   /* v2.3.3525: {at} -- the tour jumped to that step (the Test panel's "Tour: jump to") */
    else if (path === '/dev/questcount') result = this._devQuestCount(playerId, body);   /* v2.3.3525: {quest, n} -- a counted objective's count (the tour's farm, craft, cook, race) */
    else if (path === '/dev/clearwave') result = this._devClearWave(playerId);   /* v2.3.3016 */
    else if (path === '/dev/hurt') result = this._devHurt(playerId, body);   /* v2.3.3558: {boss | id, dmg} -- a monster hurt the real way (the giant slime's marks hold) */
    else if (path === '/dev/daily') result = await this._drDev(playerId, body);   /* v2.3.3140: stars, bonus spins, a quest's count; v2.3.3400: a season tier from before the drop (seasonTier) */
    else if (path === '/dev/farmripe') result = await this._devFarmRipe(playerId);   /* v2.3.3127 */
    else if (path === '/dev/trapping') result = this._devTrapping(playerId, body);   /* v2.3.3120 */
    else if (path === '/dev/codex') result = this._codexDevSet(playerId, body);   /* v2.3.3209: {kind | all, n, n2} (codex.js) */
    else if (path === '/dev/fish') result = this._fishDev(playerId, body);   /* v2.3.4036: {next: albino|large|normal|null} the next fish's variant; {give: <fish key>, n} caught fish in the bag (fishlog.js) */
    else if (path === '/dev/achv') result = this._achvDev(playerId, body);   /* v2.3.3527: {id | all | clear}, no points (achievements.js) */
    else if (path === '/dev/killroll') result = this._killRollDev(playerId, body);   /* v2.3.3209: {next, kill} -- the next kill's roll (killroll.js) */
    else if (path === '/dev/lifeskill') result = this._devLifeSkill(playerId, body);   /* v2.3.3229: {skill | 'hits', level} -- the hit ladder at any level */
    else if (path === '/dev/combat') result = this._devCombatLevel(playerId, body);   /* v2.3.3313: {skill | 'all', level} -- a combat level (the alliance counts level 5+) */
    else if (path === '/dev/botflag') result = this._botfpTestFlag(playerId);   /* v2.3.3323: a TEST flag on a player who is here (botfp.js) */
    else if (path === '/dev/spar') result = this._sparDev(playerId, body);   /* v2.3.3265: {add | skill | clear} -- sparring clones of yourself (spar.js) */
    else if (path === '/dev/testmode') result = await this._testModeSet(playerId, body.on === true);   /* v2.3.3430: {on} -- the honesty checks off for this character (testmode.js) */
    else if (path === '/dev/dropage') result = this._dropDevAge(playerId, body);   /* v2.3.3473: {ms} -- this player's drops that much older (itemdrop.js) */
    else if (path === '/dev/revealbag') result = this._revealBagDev(playerId, body);   /* v2.3.4012: {grade} the next mystery drop's grade, or {grade, give} a "?" in the bag now (revealbag.js) */
    else if (path === '/dev/lookwipe') result = await this._watchWipe(playerId);   /* v2.3.4545: a character's drawings removed, for everyone and for good (charwatch.js) */
    else return null;

    /* Same audit trail as every other mutating admin op: the owner can see
       what a session did to a character from /api/admin/log. */
    await this._adminLog({ op: path.slice(1), playerId, payload: body, result });
    return json(result, result.ok ? 200 : 404);
  },
};
