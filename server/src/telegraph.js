/* ═══ v2.3.1730: TELEGRAPHED ATTACKS FOR STANDARD-ZONE MONSTERS ═══
 *
 * Owner, after judging: "Monsters are also 'dumb' in that they just walk
 * over to you and attack or shoot projectiles.  There's no strategy.  No
 * timed blocking, no dodging, etc."
 *
 * They were describing _tickMonsters exactly: chase to 45px, swing every
 * 1500ms, repeat, for every archetype in the game.  The only monsters that
 * ever wound up were dungeon bosses.
 *
 * ARCHITECTURE-HANDOFF Item I names this as the next step in as many words
 * ("telegraph variety ... and standard-zone minibosses"), and it names the
 * seam too: _dungeonTickBossAbilities.  This is that driver's shape lifted
 * for open-world monsters — ready -> telegraph -> execute -> cooldown, with
 * the wind-up freezing the monster through `_attackingUntil`/`atkCd`, the
 * two fields the core AI already honours.  No core-AI fork; the hook in
 * _tickMonsters is one call that returns "I handled this monster".
 *
 * WHY NOT SHARE dungeon.js's DRIVER OUTRIGHT.  It is welded to an instance
 * (`inst.zone`, arena clamping, enrage, the minion cap) and its cast list
 * is a fixed rotation per boss.  Extracting a common core would touch every
 * dungeon test to prove a refactor nobody asked for; this is ~120 lines
 * that reads the same and leaves that suite untouched.  If a third caller
 * ever appears, THEN unify.
 *
 * WHAT MAKES IT FAIR (all four are load-bearing):
 *   1. The wind-up is long and the monster is frozen during it, so the tell
 *      is readable rather than a coin flip.
 *   2. Execute RE-CHECKS the player's position.  Walking or dodging out of
 *      the radius makes the attack whiff, which is what makes movement a
 *      real answer and needs no new i-frame plumbing.
 *   3. Blocking uses the same directional arc as everything else
 *      (_blockArcCovers, v2.3.1726) — face it and it is negated.
 *   4. MAX_HIT_PCT clamps every telegraphed hit to half of max HP BEFORE
 *      mitigation, so a 2x slam can never one-shot a child who was still
 *      reading the word "SLAM".  Same rule, same reason, as the boss kit.
 *
 * FODDER AND SWARM GET NOTHING ON PURPOSE.  They are the monsters a new
 * player meets first and the ones they out-level; free hits have to exist
 * somewhere or the early game becomes homework.  Brutes and stalkers are
 * already the "careful now" archetypes, so they are where a tell pays off.
 *
 *   ── v2.3.1812: FODDER GETS A LIGHT TELL AFTER ALL (owner: "Yes give
 *   fodder a tell").  The paragraph above was right about the risk and
 *   wrong about the cost, and the thing that changed the answer is WHERE
 *   the tell was missing.  Mayor Bro's chain sends a new player through
 *   four zones to learn blocking, and three of them have nothing that
 *   telegraphs: frost is snowmen (deferred, below), meadow and ember are
 *   fodder.  Only sky has a stalker.  So blocking was being TAUGHT in the
 *   exact zones where nothing tells you when to block — the lesson had no
 *   worked example.
 *
 *   What keeps the "free hits" promise intact is the cooldown, not the
 *   absence of a kit.  `lunge` fires once every 9s against a basic swing
 *   every 1.5s, so roughly five of every six fodder attacks are still the
 *   unannounced swing they always were, and the tell is the occasional
 *   punctuation a beginner can practise against.  It also carries NO
 *   damage spike (dmgMult 1.0, where brute is 2.0) — it is a teaching
 *   cue, not a threat.  The long windup (1200ms, the longest kit) is the
 *   other half: a beginner's tell has to be readable at a beginner's
 *   reaction time, so fodder winds up SLOWER than the brute, not faster.
 *
 *   THE TRAP THIS WALKED INTO ONCE.  A first attempt at this failed the
 *   server suite twelve times over on parry/block, because a telegraphed
 *   hit resolves through _telegraphHitPlayer and the basic swing resolves
 *   through _tickMonsters — two paths, and only one of them charged block
 *   stamina.  Giving fodder a kit without closing that gap would have
 *   quietly handed players a free turtle against the very archetype the
 *   stamina cost exists to police.  _telegraphHitPlayer now pays the same
 *   BLOCK_STAMINA_COST and puts the same staminaDrain on the wire; parry
 *   was already wired (v2.3.1731).  The suite pins the parity both ways.
 *
 * SWARM still gets nothing: they arrive several at once, and N simultaneous
 * wind-ups is noise, not a tell.
 *
 * SNOWMAN'S VOLLEY IS DEFERRED, not forgotten: it wants the existing
 * ranged/snowball path (travelMs, aim point, per-projectile block at
 * impact) rather than this melee-shaped resolve, which is a different
 * enough shape to deserve its own change.
 *
 *   ── v2.3.4011: BUILT, as one of the tiers' moves (monstermoves.js: the
 *   Snow Volley from tier 3, its balls landing where its fan drew them, each
 *   through the door's `volley` row).  The kits here are untouched; the
 *   moves come on top from tier 2, and an elder's (tiers 7-8) cooldowns,
 *   kits' too, are shorter (_moveCdK).
 */

/* v2.3.3296: the block costs and the safe ground moved to the one door with
   the hits that read them (hits.js) */

/* Per-archetype kits.  `radius` is the execute-time hit radius, and it is
   deliberately WIDER than MONSTER_ATTACK_RANGE: a telegraphed attack you
   could escape by standing still would teach nothing.
   v2.3.2482: that ring moved 45 -> 72 (the player's own melee reach), so the
   radii moved with it at the SAME ratios they were authored at -- brute
   55/45 = 1.22x -> 88, fodder 50/45 = 1.11x -> 80.  Leaving them at 55 and
   50 would have put every kit INSIDE the ring the monster now stops at,
   i.e. a signature cast that whiffs by construction every single time. */
export const TELEGRAPH = {
  MAX_HIT_PCT: 0.5,       /* mirrors BOSS_ABILITIES.MAX_HIT_PCT — no one-shots */
  CAST_RANGE: 150,        /* start a cast only with the target this close */
  KITS: {
    brute: {
      kind: 'slam', windupMs: 900, cooldownMs: 5000, dmgMult: 2.0, radius: 88, /* v2.3.2482: was 55 */
    },
    /* ═══ v2.3.2482: THE STALKER'S POUNCE IS GONE (owner ask) ═══
       Was: `stalker: { kind: 'pounce', windupMs: 700, cooldownMs: 6000,
       dmgMult: 1.5, radius: 46, leap: 140 }` (v2.3.1730).  Stalkers spawn
       in exactly one place -- sky / Desert Winds -- and are re-skinned as
       MUMMIES there (ZONE_VARIANT_MAP), so the move read as a mummy
       teleporting 140px onto the player with no art to explain it.
       Removing the KIT is the whole change: stalkers keep the universal
       basic wind-up swing (BASIC_WINDUP.MS.stalker 400ms) and simply stop
       having a signature cast.  The client's `pounce` label is left in
       place -- mirror-audit requires every SERVER kit to have a client
       label, not the reverse -- so re-adding the kit later needs no client
       deploy.  Nothing persists: a worker deploy restarts the DO and
       respawns every monster (handoff rule 11), so no stalker can come back
       mid-cast with a kit that no longer exists. */
    /* v2.3.1812: the beginner's tell.  Slowest wind-up, longest cooldown,
       no damage multiplier — every number here is tuned to teach rather
       than to threaten.  See the header for why the cooldown is the part
       that keeps early-game free hits. */
    fodder: {
      kind: 'lunge', windupMs: 1200, cooldownMs: 9000, dmgMult: 1.0, radius: 80, /* v2.3.2482: was 50 */
    },
  },
  /* ═══ v2.3.3621: THE MUMMY'S ROAR ═══
     The owner's list of 2026-10-26: "Mummies: today a 48 px shove when they
     hit.  Then: a roar, wound up so you can see it coming, that blows you
     back from a few steps away."
     A kit by ELEMENT, not by archetype: the Wind Dunes' mummies are three
     archetypes (stalker, hexer, volatile, re-skinned), and a hexer in the
     Workshop's dungeon is no mummy.  Read through _kitFor, an archetype's own
     kit first.  The roar is the mummies' wind made a move:
       - wound up `windupMs` (a ring on the ground at `radius`, ROAR!, the
         gust swirling round it -- the element wind-up -- and its roar);
       - then EVERY player within `radius` of it, not only the one it chose,
         takes `dmgMult` of a hit through the kit's row of the hit door (a
         shield facing it blocks it, a roll or a rock is a miss, the safe
         ground and the harvest shield as ever);
       - and each one it lands on is blown `shove` px straight away from it
         over `shoveMs` (the gust's own machinery, monsterstatus.js: the
         worker grants the room for it), where its swing's gust is 48.
     Kill switch `mummyroar: false`: the mummies swing as before. */
  ELEM_KITS: {
    wind: { kind: 'roar', windupMs: 1000, cooldownMs: 8000, dmgMult: 0.5, radius: 150, shove: 130, shoveMs: 420, aoe: true },
  },
};

/* ═══ v2.3.2215: EVERY BASIC ATTACK HAS A WIND-UP ═══
 *
 * Owner: combat feels "floaty".  The telegraphed kits above cover three
 * archetypes on a multi-second cooldown; the ORDINARY swing every monster
 * throws every 1.5s had no anticipation at all -- `attackDist <= range &&
 * now > atkCd` resolved the decision AND the damage inside the same 22ms
 * tick, so a hit arrived with nothing before it.  That instantaneity is
 * most of what "floaty" means from the receiving end: damage out of
 * nowhere cannot be read, blocked on reaction, or learned from.
 *
 * This is the same stamp-then-resolve shape as the kits, deliberately:
 * one state machine, one set of fairness properties (no damage during the
 * wind-up, moving out whiffs, blocking and parrying are evaluated at
 * IMPACT), and one place a future ability can hook.
 *
 * DURATIONS are per archetype and all sit in a band with two hard edges:
 *   - ABOVE PARRY_WINDOW_MS (250), or the parry window would be wider than
 *     the tell and "react in time" would mean nothing.
 *   - BELOW the kits' 700-1200ms, so a signature move still reads as the
 *     bigger event.  A brute's slam must not feel like his jab.
 * Ordered by fantasy inside that band: swarm jabs, brute heaves.
 *
 * THE CYCLE DOES NOT GROW.  atkCd is stamped when the wind-up STARTS, not
 * when it lands, so the wind-up is spent INSIDE the existing 1500ms
 * cadence rather than added to it -- monsters telegraph without losing
 * damage over time.  Getting this backwards would nerf every monster in
 * the game by a third while looking like a pure presentation change.
 *
 * WHIFF_GRACE is the honest half of the trade: the resolve re-measures
 * against where the player is NOW, but through a ring 1.3x the contact
 * range.  At 1.0 every micro-step out of the contact ring (45px when this
 * was written, 72px since v2.3.2482) would whiff and
 * monsters would look broken; unbounded, walking away would never work
 * and the tell would be decoration.  1.3 means deliberate kiting escapes
 * and jitter does not.
 */
export const BASIC_WINDUP = {
  WHIFF_GRACE: 1.3,
  THROW_MS: 350,          /* pre-throw cue; the ball's travel time is the rest of the tell */
  MS: {
    swarm: 350,
    snowman: 350,         /* his melee poke; the SNOWBALL uses THROW_MS */
    volatile: 400,
    stalker: 400,
    fodder: 500,
    hexer: 500,
    sentinel: 550,
    brute: 600,
    DEFAULT: 450,
  },
};

/* ═══ v2.3.2221: THE SNOWMAN'S SNOW PILE ═══
 * The signature mechanic from docs/specs/snowman-snow-pile.md, built on the
 * _monsterDamageable gate that landed with it.  He collapses into a mound of
 * churned snow, grinds toward his target, and reassembles.
 *
 * The shape that makes it fair: he trades ALL of his offence for ALL of his
 * defence.  Untouchable AND harmless (owner: "The snowman can't attack you
 * in this form either"), so it is a repositioning tool, not a damage window,
 * and it cannot be spammed into a stalemate.  Entering and leaving both cost
 * him -- dig and emerge are vulnerable, and emerging does NOT grant a free
 * hit: the first attack after surfacing still plays its ordinary wind-up.
 *
 * ARRIVE_PX ends the pile early when he reaches you, so closing the distance
 * is the whole point of the move rather than an accident of the timer. */
export const BURROW = {
  HP_FRAC: 0.5,        /* triggers the first time hp drops to half */
  /* ═══ v2.3.2251: 12000 -> 20000, AND IT IS STAMPED AT BOTH ENDS ═══
     Owner: "at least 20 seconds before the same snowman can do it again."
     Stamped at the START (below, _startBurrow) as the re-entry guard it has
     always been, AND re-stamped when the emerge finishes (_resolveBurrow), so
     the 20s is a floor on DOWNTIME rather than on start-to-start spacing.
     The start-stamp alone was defensible while the move was 9.2s of a 12s
     cooldown; with the move now 4.2s it would have delivered 15.8s of quiet
     and the owner would have reported it again. */
  CD_MS: 20000,
  /* v2.3.2223 (owner: "Burrow needs to last longer").  Every phase grew.
     400ms across an 8-frame strip is 50ms a frame -- the dig and emerge
     animations were over before they read as anything; 600 gives them 75. */
  /* v2.3.2225 (owner: "double burrow time").  The DOUBLING is on the pile —
     the phase he is actually burrowed for.  Dig and emerge are the entry and
     exit animations, and they are left alone deliberately: at 600ms an
     8-frame strip already runs at 75ms a frame, and stretching them to 1200
     would both drag the animation and hand out free hits, since those are
     the two windows he can be hurt in.  Say the word if the whole move was
     meant. */
  DIG_MS: 600,         /* vulnerable */
  /* The pile ends on whichever comes FIRST: this cap, or reaching the
     player.  So a raised cap alone would have changed nothing in the case
     that actually felt short -- a player standing close when he burrows,
     where arrival ends it almost at once.  Hence the floor: the pile is a
     phase you can see even when the geometry is against it.  A long pile
     costs the player nothing but time, because it cannot hurt them. */
  /* ═══ v2.3.2251: WAY SHORTER ═══
     Owner: "Change snowman burrow to be way shorter.  Maybe 3 seconds."
     Read as the PILE, which is the phase he is actually burrowed for and the
     one v2.3.2225 doubled when the owner said "double burrow time" -- that
     note asked "say the word if the whole move was meant" and nobody did, so
     the same reading is kept here.  Total move is DIG 600 + 3000 + EMERGE 600
     = 4200ms.  One word flips it: PILE_MAX_MS 1800 makes the whole move 3s.
     The floor comes down with the cap (2400 would have exceeded it, so the
     pile could never end early on arrival again -- the case v2.3.2223 added
     the floor for). */
  PILE_MIN_MS: 1200,   /* v2.3.2225: 1200 -> 2400; v2.3.2251: back to 1200 under the shorter cap */
  PILE_MAX_MS: 3000,   /* invulnerable. v2.3.2225: 4000 -> 8000; v2.3.2251: 8000 -> 3000 */
  EMERGE_MS: 600,      /* vulnerable — the punish window */
  /* ═══ v2.3.2244: THE PILE CHASES AGAIN, AT HALF THE PACE IT FLED, AND IT HURTS TO TOUCH ═══
     Owner (control redesign): "Snowman burrow speed will decrease by 50% and
     target to the player again (move towards them) but this time when the
     snowman touches you you will take damage (at a max rate of 1 time being
     damaged per second you remain in contact with it)."

     TWO DIRECTIVES, ONE WORD BETWEEN THEM.  v2.3.2236 (PR #543, a parallel
     session, the same day) turned the pile into an ESCAPE: AWAY from the
     player at FLEE_PX_S 190 px/s, ended by ESCAPE_PX 420.  This directive
     was given against that build -- "target to the player AGAIN" -- and
     turns him back round.  So "decrease by 50%" is read against the speed
     the owner was watching him flee at: 190 / 2 = 95 px/s, kept in
     v2.3.2236's px/s-against-the-room-clock form rather than the older
     m.spd x SPEED_MULT (v2.3.2223's fallback bug is why that form is gone).
     Half of the ORIGINAL 54 px/s crawl (27 px/s) is the other reading; it
     would leave the contact rule below nearly unreachable against anyone
     who moves, which is the tell that it is not the one meant.  Recorded as
     §5.15 in docs/specs/control-redesign.md for the owner's review;
     PILE_PX_S is the one number to change.

     95 is under a default character's 150 px/s (SPEED 2.5 px/frame at
     60fps), so you can always walk away from him -- and now must, because:

     CONTACT_PX is the touch ring, measured on the same dy x 1.5 ellipse the
     snowman's melee ring uses (index.js _yScale), so "touching" means the
     same thing standing beside him as it does standing below him.  40 is
     under his 70 melee reach on purpose: the pile is a mound, not an arm.
     CONTACT_CD_MS is the owner's "1 time per second".

     NEITHER ARRIVAL NOR ESCAPE ENDS THE PILE.  ESCAPE_PX was the end of a
     fleeing pile and cannot be reached by one that chases.  ARRIVE_PX (60)
     used to surface him the moment he reached you (after the floor), which
     was right while the pile was harmless -- arrival was the move's whole
     point.  A pile that damages on contact cannot end on contact, or the
     rule could fire at most once and only by accident; so the pile now runs
     to PILE_MAX_MS (or until the target is gone, after the floor) and the
     "arrive" is the hurt.  Spec §5.8 in docs/specs/control-redesign.md
     records this as a judgement call for the owner to review. */
  PILE_PX_S: 95,       /* v2.3.2244: half of v2.3.2236's FLEE_PX_S 190, TOWARD the player */
  CONTACT_PX: 40,
  CONTACT_Y_SCALE: 1.5,
  CONTACT_CD_MS: 1000,
  /* ═══ v2.3.2700: A SHIELD IN THE WAY BONKS HIM UP ═══
     Owner: "if shield is up during snowman burrow ... it makes the snowman pop
     up early with a little powder and a second of confusion for the enemy like
     it just slammed into your shield."
     The confusion is AFTER he is up: the emerge (600ms, already his punish
     window) plays, then this.  Carried to the client as one duration on the
     emerge event, so the client never needs the constant. */
  BONK_DAZE_MS: 1000,
};

/* ═══ v2.3.2224: THE BLUE SLIME GOES OFF ═══
 * Owner: "Once it reaches 0 health it goes to 3x or 4x its size and explodes
 * in a blast radius. 60 damage if caught in the radius."
 *
 * So death is not the end of the fight -- it is the start of a two-second
 * problem.  The swell IS the telegraph: nothing else warns you, and nothing
 * else needs to, because a slime tripling in size in front of you is not
 * subtle.  Walking out is always available; the radius is deliberately
 * smaller than the distance a player covers in SWELL_MS, so getting caught
 * is a choice (greed for the next kill) rather than a tax.
 *
 * DMG is FLAT, not a multiple of the slime's own damage: the owner named a
 * number, and a fodder slime's dmg is small enough that a multiplier big
 * enough to reach 60 would have swung wildly with monster level.  It still
 * passes through MAX_HIT_PCT, so it cannot one-shot a fresh character --
 * the same no-one-shots rail every telegraphed hit rides.
 */
export const SLIME_BURST = {
  VARIANTS: { blueSlime: 1 },   /* a table: the next exploder is one line */
  SWELL_MS: 1600,               /* grow, then go.  v2.3.2226: 800 -> 1600 (owner) --
                                   and it is now the ONLY warning, since the
                                   drawn ring is gone, so the extra second is
                                   carrying real weight rather than padding. */
  SCALE: 3.5,                   /* owner: "3x or 4x" */
  RADIUS: 110,                  /* ~the swollen body, so the ring matches the art */
  DMG: 60,
  /* v2.3.3747: THE BLOWBACK.  The owner, 2026-10-28: "if you take damage
     from a slime explosion I want the character to be blown back a bit".
     A blast that lands blows you SHOVE px straight away from where it went
     off, over SHOVE_MS -- "a bit": between the swing's gust (48) and the
     mummy's roar (130).  The gust's way (monsterstatus.js _grantShove): the
     worker grants the room, the phone carries it out.  `slimeshove: false`
     in the live flags: none. */
  SHOVE: 90,
  SHOVE_MS: 300,
};

/* Which archetypes own the move.  A table rather than an `=== 'snowman'`
 * so the next monster to get a burrow is one line, and so mirror-audit can
 * check the client's cue whitelist against something real. */
export const BURROW_ARCH = { snowman: 1 };

export function basicWindupMs(arch) {
  return Object.prototype.hasOwnProperty.call(BASIC_WINDUP.MS, arch)
    ? BASIC_WINDUP.MS[arch]
    : BASIC_WINDUP.MS.DEFAULT;
}

export const telegraphMethods = {
  /* Resolve a wind-up already in flight.  Called UNCONDITIONALLY, before
     target acquisition — deliberately NOT inside the aggro branch, which is
     where the first version of this lived and was wrong: a player who ran
     away mid-cast dropped the monster out of aggro, so this never ran
     again and the monster sat in a pending telegraph forever, primed to
     fire a stale aim point at whoever wandered past next.  The whiff test
     caught it.  A cast therefore remembers its own target (`_tgTarget`)
     rather than borrowing whatever the AI is looking at now.
     Returns TRUE when it owns the monster this tick. */
  /* v2.3.3621: a monster's kit -- its archetype's, else its element's (the
     mummies' roar), else none */
  _kitFor(m) {
    if (!m) return null;
    if (Object.prototype.hasOwnProperty.call(TELEGRAPH.KITS, m.arch)) return TELEGRAPH.KITS[m.arch];
    /* v2.3.3634: SWARM still gets nothing, the element's kit included (the
       header's rule: they come several at once, and N wind-ups at once is
       noise, not a tell) -- a Workshop wave of eight wind swarm roared
       together (found by the review of v2.3.3621) */
    if (m.arch === 'swarm') return null;
    const e = m.element;
    if (typeof e === 'string' && Object.prototype.hasOwnProperty.call(TELEGRAPH.ELEM_KITS, e) && this._roarOn()) return TELEGRAPH.ELEM_KITS[e];
    return null;
  },
  _roarOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'mummyroar') && !f.mummyroar);
  },

  _resolveMonsterTelegraph(zoneId, m, now) {
    const kit = this._kitFor(m);
    /* v2.3.3621: a cast whose kit went away under it (the roar's switch
       thrown mid-roar) ends quietly, never leaving the monster planted */
    if (!kit && m._tgPhase === 'telegraph') {
      m._tgPhase = null; m._tgUntil = 0; m._tgAim = null; m._tgTarget = null; m._tgRadius = 0;
      return false;
    }
    if (!kit || m._tgPhase !== 'telegraph') return false;
    /* v2.3.4403: a body with no life left in it casts nothing -- the move
       resolver's own guard (monstermoves.js).  A blue slime killed during
       its 1.2 s lunge wind-up swells for 1.6 s, and this resolver runs
       ahead of the swell's, so the corpse landed its lunge; the Goo
       Grotto's giant did the same through a split mark's swell (`_split
       .until`, at hp above 0).  The cast ends quietly, as one whose kit
       went away above. */
    if (m._burstUntil || !(m.hp > 0) || (m._split && m._split.until)) {
      m._tgPhase = null; m._tgUntil = 0; m._tgAim = null; m._tgTarget = null; m._tgRadius = 0;
      return false;
    }
    {
      if (now < (m._tgUntil || 0)) {
        /* Freeze exactly the way the boss driver does: the core AI treats
           _attackingUntil as a movement stop, so the monster plants itself
           for the whole tell instead of walking through it. */
        m._attackingUntil = Math.max(m._attackingUntil || 0, now + 100);
        return true;
      }
      const targetId = m._tgTarget;
      const _tgR = m._tgRadius || kit.radius;   /* v2.3.2790: the ring it drew */
      const _tgAt = m._tgAim;                   /* v2.3.3634: and where it drew it */
      m._tgRadius = 0;
      m._tgPhase = null;
      m._tgUntil = 0;
      m._tgAim = null;
      m._tgTarget = null;
      /* v2.3.4011: an elder's cooldowns are shorter (monstermoves.js
         _moveCdK: 1 below tier 7), and the next move waits its gap */
      m._tgNextAt = now + Math.round(kit.cooldownMs * this._moveCdK(m));
      this._noteSpecialEnded(m, now);
      m.atkCd = now + this.MONSTER_ATTACK_CD;   /* no free basic swing after a cast */
      m._attackingUntil = now + 400;

      /* v2.3.2482: the `kit.kind === 'pounce'` leap that stood here went
         with the stalker kit above -- no kit declares that kind any more, so
         the branch was unreachable.  It was a teleport-to-contact capped at
         `kit.leap`, deliberately NOT the boss driver's per-tick _chargeUntil
         dash (borrowing that would have meant owning its arena clamping
         too).  Restore both halves together if a leap kit ever returns. */

      /* v2.3.3621: THE ROAR reaches everyone in its ring, measured where
         each one is NOW, and blows back each one it lands on */
      if (kit.aoe) {
        let n = 0;
        const r2 = _tgR * _tgR;
        /* v2.3.3634: from the ring's own centre (where the caster stood as it
           wound up: the start above), so what the ring shows is what it
           reaches even if a blow nudged the caster mid-cast */
        const cx = _tgAt ? _tgAt.x : m.x, cy = _tgAt ? _tgAt.y : m.y;
        for (const pid of Object.keys(this.playerState)) {
          const p = this.playerState[pid];
          if (!p || p.dead || p.dying || p.disconnected || p.z !== zoneId || p._spar) continue;
          const ddx = p.x - cx, ddy = p.y - cy;
          if (ddx * ddx + ddy * ddy > r2) continue;
          if (this._hitMissed('kit', zoneId, p, m, now)) continue;
          /* v2.3.3634: REACHED counts, as a single-target cast's `hit` does:
             a roar every shield in range blocked is no "MISS" (the blocker
             reads "Blocked!" under it) */
          n++;
          m._gustPx = kit.shove; m._gustMs = kit.shoveMs;
          try { this._telegraphHitPlayer(zoneId, m, pid, kit); }
          finally { m._gustPx = 0; m._gustMs = 0; }
        }
        this._monsterAbilityEvent(zoneId, m, kit.kind, 'execute', { radius: _tgR, hit: n > 0 });
        return true;
      }

      /* THE WHIFF.  Re-measured at execute against where the player is NOW,
         not where they were when the wind-up started — this single check is
         what makes dodging and walking away work. */
      const ps = targetId ? this.playerState[targetId] : null;
      let hit = false;
      if (ps && !ps.dead && !ps.dying && ps.z === zoneId) {
        const ddx = ps.x - m.x, ddy = ps.y - m.y;
        hit = (ddx * ddx + ddy * ddy) <= _tgR * _tgR;
        /* v2.3.3300: a roll that slipped it, or a rock in the way, is the
           MISS a whiff is -- "I got out of the way" reads as a win -- not a
           shake with no number (the door keeps the blow off you either way:
           hits.js _hitMissed, hit-door.md decisions 4 and 7) */
        if (hit && this._hitMissed('kit', zoneId, ps, m, now)) hit = false;
        else if (hit) this._telegraphHitPlayer(zoneId, m, targetId, kit);
      }
      this._monsterAbilityEvent(zoneId, m, kit.kind, 'execute', { radius: _tgR, hit });
      return true;
    }
  },

  /* Start a cast.  Called from inside the aggro branch, where a target and
     its distance are already in hand. */
  _maybeStartTelegraph(zoneId, m, nearest, attackDist, now) {
    const kit = this._kitFor(m);   /* v2.3.3621: an archetype's kit, else an element's */
    if (!kit || m._tgPhase) return false;
    if (now < (m._tgNextAt || 0)) return false;
    /* v2.3.4011: never over a move in flight, nor straight after one */
    if (m._mvPhase || now < (m._mvGapAt || 0)) return false;
    if (now <= m.atkCd) return false;              /* respect the basic-swing cadence */
    /* v2.3.2790: the cast range and the ring shrink with the caster on a
       depth zone (Wind Dunes' north); 1 everywhere else.  The ring is
       REMEMBERED (_tgRadius) so the execute measures the circle the
       telegraph drew, even if a shove moved the caster up or down the
       curve during the wind-up. */
    const _dk = 1;   /* v2.3.4851: depth.js is gone (the old map's dunes); every live zone is flat */
    if (attackDist > TELEGRAPH.CAST_RANGE * _dk) return false;
    if (nearest.extracting) return false;          /* harvesters are left alone (v2.3.1690) */

    const ps = this.playerState[nearest.id];
    if (!ps || ps.dead || ps.dying) return false;

    /* v2.3.3634: AN AREA CAST'S RING IS ROUND THE CASTER.  The phone draws
       every kit's warning ring at (ax, ay), and the roar's was sent at its
       TARGET's feet while it reached everyone round the MUMMY: a bystander
       outside the drawn ring took it, and one inside it stood clear (found by
       the review of v2.3.3621).  So an `aoe` kit aims where it stands, and
       its execute measures from that very point (below). */
    const aim = kit.aoe ? { x: m.x, y: m.y } : { x: ps.x, y: ps.y };   /* proto-ok: fixed-field point */
    m._tgPhase = 'telegraph';
    m._tgUntil = now + kit.windupMs;
    m._tgAim = aim;
    m._tgTarget = nearest.id;                     /* the cast owns its target */
    if (typeof this._sigOnWindup === 'function') this._sigOnWindup(nearest.id, m, now);   /* v2.3.3731: the reflex clock starts (botsig.js) */
    m._tgRadius = kit.radius * _dk;               /* v2.3.2790 */
    m._attackingUntil = Math.max(m._attackingUntil || 0, now + 100);
    this._monsterAbilityEvent(zoneId, m, kit.kind, 'telegraph', {
      radius: m._tgRadius, ms: kit.windupMs, ax: Math.round(aim.x), ay: Math.round(aim.y),
    });
    return true;
  },

  /* Display-only notice.  Damage never rides this event — it arrives on the
     authoritative monster_attack, exactly like the boss kit, so an old
     client that ignores this type still takes the right damage and simply
     does not see the warning.  That is what makes it deploy-order safe with
     no caps flag (the monster_projectile precedent). */
  _monsterAbilityEvent(zoneId, m, kind, phase, extra) {
    // Broadcast a heading only. No target identity or player coordinates.
    if (phase === 'windup' || phase === 'telegraph') {
      const id = phase === 'windup' ? m._bwTarget : (m._mvTarget || m._tgTarget);
      const aim = id && this.playerState[id];
      if (aim && aim.z === zoneId) {
        const face8 = (8 + Math.round(Math.atan2(aim.y - m.y, aim.x - m.x) * 4 / Math.PI)) % 8;
        // v2.3.6210: a rejoining observer gets the original heading even if
        // the target has since moved, changed zones or gone offline.
        if (kind === 'combo' && extra.beats) m._mvAim.face8 = face8;
        extra = { ...extra, face8 };
      }
    }
    this.eventBuffer.push({
      type: 'monster_ability',
      payload: {
        zone: zoneId, monsterId: m.id, ability: kind, phase,
        x: Math.round(m.x), y: Math.round(m.y), ...extra,
      },
    });
    this._markMonsterDirty(zoneId, m.id);
  },

  /* One telegraphed hit vs one player.
     v2.3.3296: through the one door (hits.js): the kit's row for a slam or a
     lunge, the burst's for a blue slime going off -- the directional shield
     and its parry and cost (v2.3.1731/1812: turtling through a cast costs on
     the same terms as a swing), the no-one-shot rail before the dice, and
     everything after.  What stays here is who can be hit and the blow before
     its rail.  No old-thorns reflect, for the boss kit's reason: the reflect
     surface stays pinned to one per basic swing, and an AoE that also
     triggered it would multiply thorns output per cast. */
  _telegraphHitPlayer(zoneId, m, pid, kit) {
    const ps = this.playerState[pid];
    if (!ps || ps.dead || ps.dying) return 0;
    if (ps._spar) return 0;   /* v2.3.3265: no monster sees a sparring clone (spar.js) */
    /* v2.3.2224: `kit.flat` is a FIXED amount (the slime burst's 60) rather
       than a multiple of the monster's own damage -- a fodder slime's dmg is
       small enough that a multiplier big enough to reach 60 would swing
       wildly with monster level.  It still meets the rail (MAX_HIT_PCT), so a
       flat number can never become a one-shot on a fresh character.
       v2.3.3260: ONE FORMULA -- a flat amount is scaled with the players' bars
       as every monster's own `dmg` is (oneformula.js), or the slime's burst
       would shrink to a fifth of what it was against them.
       v2.3.2512: the burst is an ELEMENTAL blast (its row says so) and ELEM
       RESIST reads it; a slam and a lunge are ordinary untyped hits. */
    const raw = kit.flat ? Math.ceil(kit.flat * this._monsterHitK(m.level)) : Math.ceil(m.dmg * kit.dmgMult);
    /* v2.3.3747: a blast that lands blows you back (SLIME_BURST.SHOVE): the
       blue slime's burst and a splitting boss's alike, both this kit.  Set
       for this one blow as the roar's is, so a wind slime's own gust is the
       blast's 90 px rather than a second shove on top */
    const shove = kit.kind === 'burst' && this._slimeShoveOn();
    if (shove) { m._gustPx = SLIME_BURST.SHOVE; m._gustMs = SLIME_BURST.SHOVE_MS; }
    try {
    return this._monsterHit({
      src: kit.kind === 'burst' ? 'burst' : 'kit', zoneId, pid, m, mid: m.id, lvl: m.level, raw,
      at: { x: m.x, y: m.y },
      /* ═══ v2.3.2235: SAY THAT THIS ONE WAS RESOLVED HERE ═══
         The phone drops a monster_attack whose attacker is not in its monster
         snapshot, or is more than 160 px from where the player is NOW -- both
         written against melee "ghost hits", and both the wrong question for a
         hit resolved where you stood at DETONATION by a slime that is dying
         (measured: tools/qa/mp/mp-burstdmg.mjs).  The kit's kind tells it. */
      ability: (kit && kit.kind) || undefined,
      /* v2.3.3747: the blowback for any element but the wind's, whose gust
         above already carries it (st 'gust'); a block, a dodge, the grace
         and a blow that took nothing shove nothing, as the roar's */
      extra: shove ? (res) => this._blastShove(zoneId, m, ps, res) : undefined,
    });
    } finally { if (shove) { m._gustPx = 0; m._gustMs = 0; } }
  },

  /* v2.3.3747: `slimeshove: false` in the live flags turns the blowback off */
  _slimeShoveOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'slimeshove') && !f.slimeshove);
  },

  /* v2.3.3747: a slime blast's blowback on `ps`, the fields its
     monster_attack carries ({kb, kbMs}), or null.  Away from the blast's
     centre (m: the slime that went off, or the splitting boss), the length
     the gust's own _gustShove gives it (m._gustPx, x the zone's depth); the
     room granted as a gust's.  The phone carries a `kb` without a gust's
     `st` as a blow's shove (elemHits.js applyHitShove), over `kbMs`. */
  _blastShove(zoneId, m, ps, res) {
    if (!res || res.dodged || !(res.dmgTaken > 0)) return null;
    if (!ps || ps.dead || ps.dying || !(ps.hp > 0)) return null;
    /* a wind slime's own gust carried it (monsterstatus.js _elemOnHit) */
    if (this._elemGusts && this._elemGusts(m)) return null;
    const kb = this._gustShove(zoneId, m, ps, 1);
    if (!kb) return null;
    this._grantShove(ps, kb, Date.now());
    return { kb, kbMs: SLIME_BURST.SHOVE_MS };
  },
  /* ═══ v2.3.2215: basic-attack wind-up ═══ */

  /* The melee contact ring, in ONE place.  The tick loop and the wind-up
     resolve must measure with the same geometry or a swing could start
     from inside a ring it then whiffs against by construction (the
     snowman's relaxed 70/1.5 ring is exactly the case that would break). */
  /* v2.3.2790: `zoneId` (optional) folds in the zone's depth at the
     monster's feet -- the tick loop's _atkRange carries the same factor, so
     the stop ring and the whiff ring stay one ring on Wind Dunes' north edge.
     Omitted (the tick.test pairing probe), it is the flat geometry. */
  _basicAtkGeom(m, zoneId) {
    const _dk = 1;   /* v2.3.4851: depth.js is gone; every live zone is flat */
    /* v2.3.2482: the snowman's 70 was a RELAXATION of the old 45px default;
       with the default now 72 (GS_OUTER_RADIUS) it would be a tightening, so
       take whichever is larger.  His 1.5 Y-scale still does its own job.
       This is the reach the wind-up re-measures against -- it MUST track
       MONSTER_ATTACK_RANGE or monsters stop outside their own swing. */
    return m.arch === 'snowman'
      ? { range: Math.max(70, this.MONSTER_ATTACK_RANGE) * _dk, yScale: 1.5 }
      : { range: this.MONSTER_ATTACK_RANGE * _dk, yScale: 3.0 };
  },

  /* Stamp a wind-up instead of swinging.  Called from the aggro branch
     where a live target and its distance are already in hand, BELOW the
     telegraph kits (a signature cast outranks a jab) and above the old
     swing site it replaces.  `kind` is 'swing' or 'throw'. */
  _startBasicWindup(zoneId, m, targetId, now, kind, cdMs) {
    const ms = kind === 'throw' ? BASIC_WINDUP.THROW_MS : basicWindupMs(m.arch);
    m._bwUntil = now + ms;
    m._bwTarget = targetId;
    m._bwKind = kind;
    if (typeof this._sigOnWindup === 'function') this._sigOnWindup(targetId, m, now);   /* v2.3.3731: the reflex clock starts (botsig.js) */
    /* Inside the cycle, not added to it — see the header. */
    m.atkCd = now + cdMs;
    /* Plant him for the tell AND the follow-through, the way the kits do.
       Without this he walks through his own wind-up and the cue reads as
       an unrelated shimmer. */
    m._attackingUntil = Math.max(m._attackingUntil || 0, now + ms + 300);
    this._monsterAbilityEvent(zoneId, m, kind, 'windup', { ms });
    return true;
  },

  /* Resolve a wind-up in flight.  Called UNCONDITIONALLY before target
     acquisition for the reason spelled out on _resolveMonsterTelegraph: a
     player who runs away must not strand a pending swing that fires stale
     at whoever wanders past next.  Returns TRUE when it owns the tick. */
  _resolveBasicWindup(zoneId, m, now) {
    if (!m._bwUntil) return false;
    if (now < m._bwUntil) {
      m._attackingUntil = Math.max(m._attackingUntil || 0, now + 100);
      return true;
    }
    const targetId = m._bwTarget;
    const kind = m._bwKind;
    m._bwUntil = 0;
    m._bwTarget = null;
    m._bwKind = null;
    m._attackingUntil = Math.max(m._attackingUntil || 0, now + 300);

    const ps = targetId ? this.playerState[targetId] : null;
    if (!ps || ps.dead || ps.dying || ps.z !== zoneId) return true;   /* target gone: silent whiff */
    /* v2.3.1690/1704: a harvester is left alone even if they started the
       swipe DURING the wind-up — the gate has to be re-checked here, not
       only at stamp time. */
    if (this._extractionShielded(targetId, now)) return true;

    if (kind === 'throw') {
      const cfg = Object.prototype.hasOwnProperty.call(this.MONSTER_RANGED_BY_ARCH, m.arch)
        ? this.MONSTER_RANGED_BY_ARCH[m.arch] : null;
      /* One ball at a time still holds — a wind-up that started before an
         earlier ball landed resolves into nothing rather than doubling up. */
      if (!cfg || m._projImpactAt) return true;
      m._projImpactAt = now + cfg.travelMs;
      m._projTargetId = targetId;
      /* Aimed where they are at RELEASE, frozen there: the ball flies to a
         point, not to the player, which is what makes travelMs dodgeable
         (the v2.3.1686 rule, unchanged). */
      m._projTx = ps.x;
      m._projTy = ps.y;
      /* v2.3.2657: ...and frozen the same way, where it was thrown FROM.
         The ball's flight line is release -> aim point, and BOTH ends have to
         be remembered for anything to test it later: the monster keeps walking
         during the ~900ms flight, so m.x/m.y at impact is not where the ball
         left his hand.  Used by the prop line-of-sight check at the impact
         tick (index.js) -- the ball is committed to the line it was thrown on,
         exactly as the aim point is already frozen against the target moving. */
      m._projFromX = m.x;
      m._projFromY = m.y;
      this.eventBuffer.push({
        type: 'monster_projectile',
        payload: {
          monsterId: m.id,
          kind: m.arch === 'snowman' ? 'snowball' : 'slime',
          zone: zoneId, x: m.x, y: m.y, tx: ps.x, ty: ps.y, travelMs: cfg.travelMs,
        },
      });
      this._markMonsterDirty(zoneId, m.id);
      return true;
    }

    /* THE WHIFF — re-measured against where they are NOW, through the
       grace ring, with the same ellipse the tick loop uses. */
    const geom = this._basicAtkGeom(m, zoneId);
    const reach = geom.range * BASIC_WINDUP.WHIFF_GRACE;
    const dx = ps.x - m.x, dy = (ps.y - m.y) * geom.yScale;
    if (Math.sqrt(dx * dx + dy * dy) > reach) return true;   /* they left: no damage, no event */

    this._resolveBasicSwingHit(zoneId, m, targetId, now);
    return true;
  },

  /* ═══ v2.3.2224: THE BLUE SLIME'S DEATH BURST ═══
     Does this monster answer death with an explosion rather than a corpse? */
  _burstsOnDeath(m) {
    return !!(m && m.variant && Object.prototype.hasOwnProperty.call(SLIME_BURST.VARIANTS, m.variant));
  },

  /* Called from the TOP of _resolveMonsterKill, which is the one place every
     way of killing a monster funnels through -- melee, a damage-over-time
     tick, an Element Burst, a stamina ability.  Intercepting there rather
     than at each damage site is what stops "it only explodes when you kill
     it with a sword".

     Returns true if the kill is DEFERRED: the slime stays alive with 0 hp
     while it swells, and the real kill runs when it goes off.  Nothing can
     hurt it in the meantime -- _monsterDamageable already denies hp <= 0 --
     so the window cannot be extended or cut short by more damage. */
  _startSlimeBurst(zoneId, m, killerId, slot, now) {
    if (!this._burstsOnDeath(m) || m._burstUntil) return false;
    m._burstUntil = now + SLIME_BURST.SWELL_MS;
    /* v2.3.2790: the blast is as wide as the swollen body LOOKS -- x the
       zone's depth at the slime's feet (1 off Wind Dunes), remembered so the
       detonation measures the ring the swell drew. */
    m._burstR = SLIME_BURST.RADIUS;   /* v2.3.4851: the depth factor went with depth.js */
    /* The killer is replayed into the real kill after the blast, so credit,
       loot and XP land exactly as they would have. */
    m._burstKiller = killerId || null;
    m._burstSlot = slot || null;
    m._attackingUntil = 0;
    m._bwUntil = 0; m._bwTarget = null; m._bwKind = null;   /* no swing out of a corpse */
    this.eventBuffer.push({
      type: 'monster_ability',
      payload: {
        monsterId: m.id, zone: zoneId, ability: 'burst', phase: 'swell',
        ms: SLIME_BURST.SWELL_MS, radius: m._burstR,
        scale: SLIME_BURST.SCALE,
        ax: Math.round(m.x), ay: Math.round(m.y),
      },
    });
    this._markMonsterDirty(zoneId, m.id);
    return true;
  },

  /* Advance a swelling slime.  Runs in the tick beside the other phase
     resolves, unconditionally and before aggro, so a player who runs away
     still gets the explosion resolved rather than leaving a 0-hp slime
     standing in the zone forever. */
  _resolveSlimeBurst(zoneId, m, now) {
    if (!m._burstUntil) return false;
    if (now < m._burstUntil) return true;          /* still swelling */

    /* EVERY player in the radius, not just the killer: it is an explosion. */
    const _bR = m._burstR || SLIME_BURST.RADIUS;   /* v2.3.2790 */
    const r2 = _bR * _bR;
    const kit = { kind: 'burst', radius: _bR, dmgMult: 1, flat: SLIME_BURST.DMG };
    let anyHit = false;
    for (const pid of Object.keys(this.playerState)) {
      const ps = this.playerState[pid];
      if (!ps || ps.dead || ps.dying || ps.z !== zoneId) continue;
      if (ps._spar) continue;   /* v2.3.3265: a sparring clone (spar.js) */
      const dx = (ps.x || 0) - m.x, dy = (ps.y || 0) - m.y;
      if (dx * dx + dy * dy > r2) continue;
      this._telegraphHitPlayer(zoneId, m, pid, kit);
      anyHit = true;
      if (pid === m._burstKiller) m._burstHitKiller = true;   /* v2.3.3600: see combat.js */
    }
    this.eventBuffer.push({
      type: 'monster_ability',
      payload: {
        monsterId: m.id, zone: zoneId, ability: 'burst', phase: 'execute',
        radius: _bR, hit: anyHit,
        ax: Math.round(m.x), ay: Math.round(m.y),
      },
    });

    /* Now it actually dies -- with the credit it earned before it swelled. */
    const killerId = m._burstKiller;
    const slot = m._burstSlot;
    m._burstUntil = 0; m._burstKiller = null; m._burstSlot = null; m._burstR = 0;
    m._burstDone = true;                     /* so the kill is not deferred twice */
    this._resolveMonsterKill(zoneId, m, killerId, killerId ? this.playerState[killerId] : null, slot);
    m._burstDone = false;
    m._burstHitKiller = false;
    return true;
  },

  /* ═══ v2.3.2221: START THE BURROW ═══
     Called from the tick when a snowman crosses half health.  Returns true
     if the move began, so the caller can skip the rest of his AI this tick.

     The dig is NOT invulnerable — _invulnUntil is stamped when the pile
     begins, not here — because entering has to cost something.  Cancelling
     any pending wind-up is deliberate: a swing stamped a moment ago must
     not resolve out of a body that no longer has arms. */
  _startBurrow(zoneId, m, targetId, now) {
    if (!Object.prototype.hasOwnProperty.call(BURROW_ARCH, m.arch)) return false;
    if (m._burPhase) return false;                     /* already mid-move */
    if (m._burCd && now < m._burCd) return false;
    if (!m.maxHp || m.hp / m.maxHp > BURROW.HP_FRAC) return false;
    if (!targetId) return false;
    m._burPhase = 'dig';
    m._burUntil = now + BURROW.DIG_MS;
    m._burTarget = targetId;
    m._burContactNextAt = 0;   /* v2.3.2244: a fresh pile may hurt at once */
    m._burCd = now + BURROW.CD_MS;    /* from the START, like the wind-up cooldown:
                                         stamping it at the end would make the
                                         move's own duration part of its downtime */
    m._bwUntil = 0; m._bwTarget = null; m._bwKind = null;
    m._attackingUntil = 0;
    this.eventBuffer.push({
      type: 'monster_ability',
      payload: { monsterId: m.id, zone: zoneId, ability: 'burrow',
                 phase: 'dig', ms: BURROW.DIG_MS },
    });
    this._markMonsterDirty(zoneId, m.id);
    return true;
  },

  /* ═══ ADVANCE THE BURROW ═══
     Returns true while he is busy with it, which is what keeps him from
     attacking, acquiring targets or being moved by ordinary chase logic --
     the harmlessness of the pile is this return value, not a separate flag.

     Runs BEFORE aggro and unconditionally, the same placement and for the
     same reason as the wind-up resolve: a player who walks away must not
     strand him mid-phase forever. */
  _resolveBurrow(zoneId, m, now) {
    if (!m._burPhase) return false;
    const ps = m._burTarget ? this.playerState[m._burTarget] : null;
    const gone = !ps || ps.dead || ps.dying || ps.z !== zoneId;

    if (m._burPhase === 'pile') {
      /* Grind toward where they are NOW (not a frozen point): the pile is
         slow-motion pursuit, and freezing the aim would make walking aside
         beat it every time with no counterplay needed.  v2.3.2236 flipped
         this sign to flee; v2.3.2244 flips it back (see BURROW) and keeps
         v2.3.2236's px/s form and its edge clamp. */
      /* v2.3.2223: the floor -- nothing ends the pile before it. */
      const _canEnd = now >= (m._burFloor || 0);
      if (!gone) {
        const dx = (ps.x || 0) - m.x, dy = (ps.y || 0) - m.y;   /* TOWARD again (v2.3.2244; v2.3.2236 had it AWAY) */
        const d = Math.hypot(dx, dy);
        /* v2.3.2244: CONTACT.  Touching the pile hurts, at most once a
           second while you stay in it.  Measured on the snowman's own melee
           ellipse so the ring reads the same from every side.  Routed
           through _monsterStrikePlayer -- the one choke point every
           monster->player hit funnels through -- so the block arc (at
           impact), the harvest shield, thorns, the hexer curse, defense XP
           and the monster_attack event all apply with no second damage
           path to keep honest.  The client needs nothing new: the pile
           stays intangible to the PLAYER's attacks (isIntangible), and the
           hit it deals arrives as an ordinary monster_attack from within
           the 160px guard.  (v2.3.3296: _monsterStrikePlayer is the pile's
           row of the one door now, hits.js -- every monster hit goes
           through that door, each with its own row.) */
        const _cdx = dx, _cdy = dy * BURROW.CONTACT_Y_SCALE;
        const touching = Math.sqrt(_cdx * _cdx + _cdy * _cdy) <= BURROW.CONTACT_PX;
        /* ═══ v2.3.2700: THE BONK ═══
           Touching a raised shield that FACES him ends the pile on the spot:
           the slam lands on the shield, he pops up early, and he is dazed.

           WHICH SHIELD.  _blockArcCovers, the same 120-degree test every other
           block in the game uses, measured from the pile -- so "shield up"
           means one thing whether it is a swing, a thrown ball or this.  A
           shield facing away does not bonk, and the pile's touch lands as it
           always has.

           THE SLAM IS AN ORDINARY BLOCKED TOUCH, routed through the one choke
           point.  Before this, a shield facing the pile already blocked its
           touch there (burrow.test.mjs section 4): 0 damage, the block's
           stamina cost, and a `blocked` monster_attack that draws "Blocked!"
           and the shield clang.  The bonk keeps all of that by calling the
           same thing, and ADDS the early surface -- so the feedback is the
           game's existing block, not a second copy of it.  Called before the
           surface on purpose: while he is still a pile he is invulnerable, so
           thorns or anything else that answers an attack meets exactly the
           body it always met.  Not gated on _burContactNextAt either: raising
           the shield while he is already grinding into you bonks him at once,
           rather than waiting out the touch's one-second clock.

           THE FLOOR DOES NOT APPLY.  PILE_MIN_MS exists so the pile is visible
           when the geometry would end it at once (v2.3.2223); a shield is a
           player's answer to it, and ending it early is the whole point. */
        if (touching && this._blockArcCovers(ps, m.x, m.y)) {
          this._monsterStrikePlayer(zoneId, m, m._burTarget, m.x, m.y);
          const daze = BURROW.EMERGE_MS + BURROW.BONK_DAZE_MS;
          this._burrowSurface(zoneId, m, now, {
            bonk: true, targetId: m._burTarget, dazeMs: daze,
            /* Where the snow flies: between him and the shield he hit. */
            px: Math.round(m.x + ((ps.x || 0) - m.x) * 0.5),
            py: Math.round(m.y + ((ps.y || 0) - m.y) * 0.5),
          });
          /* THE CONFUSION IS A STUN, the one Shield Bash already stamps
             (abilities.js).  _tickMonsters folds _stunUntil into ccMoveMult, so
             it inherits every gate that owns: no chase, no swing, no snowball,
             no telegraph start.  And tick.js already puts it on the wire as
             `st`, which the client draws as the painted star ring -- so every
             client, including one from before this change, shows him dazed.
             Stamped from NOW over the emerge as well, so the stars come up with
             him rather than appearing 600ms later.  atkCd moves with it, the
             bash rule: a stun must not bank a swing that lands the instant it
             ends. */
          m._stunUntil = Math.max(m._stunUntil || 0, now + daze);
          m.atkCd = Math.max(m.atkCd || 0, now + daze);
          m._attackingUntil = 0;
          return true;
        }
        if (touching && now >= (m._burContactNextAt || 0)) {
          m._burContactNextAt = now + BURROW.CONTACT_CD_MS;
          this._monsterStrikePlayer(zoneId, m, m._burTarget, m.x, m.y);
        }
        if (!touching && d > 0) {
          /* px/s -> px/tick against the room's own clock (v2.3.2236), so
             the speed is a comparison with the PLAYER (150 px/s) rather
             than a multiple of the monster's walk.  v2.3.2223's incident
             is the argument: the old form read `m.speed`, a field that
             does not exist, and silently ran at 2.5x its design speed
             because the fallback looked reasonable. */
          const step = BURROW.PILE_PX_S * (this.TICK_RATE / 1000);
          m.x += (dx / d) * step;
          m.y += (dy / d) * step;
          /* v2.3.2236's clamp, kept: a target hugging the edge would draw
             him onto it -- the same box the knockback clamp uses
             (v2.3.3573: dungeon.js _monsterBox, a dungeon's arena too). */
          this._keepMonsterIn(zoneId, m);
          this._markMonsterDirty(zoneId, m.id);
        }
      }
      /* v2.3.2244: neither arrival nor escape ends the pile (see BURROW). */
      if ((gone && _canEnd) || now >= m._burUntil) {
        this._burrowSurface(zoneId, m, now, null);
      }
      return true;
    }

    if (now < m._burUntil) return true;   /* dig or emerge still playing */

    if (m._burPhase === 'dig') {
      m._burPhase = 'pile';
      m._burUntil = now + BURROW.PILE_MAX_MS;
      m._burFloor = now + BURROW.PILE_MIN_MS;   /* v2.3.2223 */
      /* The immunity is a TIMESTAMP that outlives the phase by nothing:
         _monsterDamageable reads only this, so even if a transition is ever
         dropped the worst case is a window he had already earned. */
      m._invulnUntil = m._burUntil;
      this.eventBuffer.push({
        type: 'monster_ability',
        payload: { monsterId: m.id, zone: zoneId, ability: 'burrow',
                   phase: 'pile', ms: BURROW.PILE_MAX_MS },
      });
      this._markMonsterDirty(zoneId, m.id);
      return true;
    }

    /* emerge finished — back to ordinary behaviour.  atkCd is left alone, so
       his next swing still pays its own wind-up: surfacing is not a free hit. */
    /* v2.3.2251: re-stamp the cooldown from HERE, the end of the move.  The
       start-stamp in _startBurrow stays (it is the re-entry guard while the
       move is running); this one is what makes the owner's "at least 20
       seconds before the same snowman can do it again" a floor on the quiet
       between burrows.  Without it a 4.2s move inside a 20s start-to-start
       cooldown leaves only 15.8s, and "at least 20" would be false. */
    m._burCd = now + BURROW.CD_MS;
    m._burPhase = null;
    m._burUntil = 0;
    m._burTarget = null;
    m._invulnUntil = 0;
    this._markMonsterDirty(zoneId, m.id);
    return false;
  },

  /* ═══ v2.3.2700: THE ONE WAY HE COMES UP ═══
     Shared by the pile running out and by a shield bonk, so the phase, the
     immunity and the event cannot drift between the two -- the bonk is the
     ordinary emerge with extra fields, and a client that has never heard of
     it plays the ordinary emerge animation from the same event.  `extra`
     rides on the payload (the bonk's position, duration and target). */
  _burrowSurface(zoneId, m, now, extra) {
    m._burPhase = 'emerge';
    m._burUntil = now + BURROW.EMERGE_MS;
    m._invulnUntil = 0;            /* surfacing ends the immunity immediately */
    this.eventBuffer.push({
      type: 'monster_ability',
      payload: Object.assign({ monsterId: m.id, zone: zoneId, ability: 'burrow',
        phase: 'emerge', ms: BURROW.EMERGE_MS }, extra || null),
    });
    this._markMonsterDirty(zoneId, m.id);
  },

  /* One basic swing vs one player, at IMPACT time.
     v2.3.2215: moved verbatim out of the _tickMonsters aggro branch so the
     wind-up resolve (which runs before aggro) can reach it.  Behaviour is
     unchanged with one deliberate consequence: block, parry, stamina and
     thorns are now evaluated when the blow LANDS rather than when it was
     decided, which is what makes a shield raised during the tell work —
     and it matches how the kits and the snowball impact already resolved.
     atkCd/_attackingUntil are NOT stamped here: the wind-up already paid
     them (see the header on why the cycle must not grow).
     v2.3.3296: through the one door (hits.js, the swing's row): the safe
     ground (v2.3.3056: ahead of the shield, which charged a sheltered blocker
     for a swing wound up before they stepped on it), the shield and its parry
     and cost and the old thorns, a rock -- asked only of a blow the shield
     let past -- and everything after. */
  _resolveBasicSwingHit(zoneId, m, targetId, now) {
    this._monsterHit({ src: 'swing', zoneId, pid: targetId, m, mid: m.id, lvl: m.level, raw: m.dmg, at: { x: m.x, y: m.y }, now });
  },
};
