/* ═══ v2.3.1173 (P4 decomposition): JOIN BOOTSTRAP extracted from
 * index.js ═══
 *
 * Behavior-frozen hoist of the webSocketMessage `case 'join'` body --
 * the largest single block left in the router -- plus the v2.3.1116
 * persistent-identity pair it gates on (_phraseHash /
 * _verifyJoinAuth; auth records live in their own 'auth:<id>' key,
 * never inside the rpg blob).  Everything verbatim: the auth +
 * operator-freeze gates, the v2.3.702 same-id session eviction, the
 * stored-wins/bootstrap-caps rpg load (strict weapon sanitize on
 * client blobs), the v2.3.1152 boundary heal, inbox drain, dungeon
 * re-attach, and the state_sync/zone snapshot + caps advertisement
 * (the deploy-order safety surface -- see docs/WIRE-PROTOCOL.md).
 * The switch case now delegates: `await this._handleJoin(...)`. */

import { healLifeSkills, healLifeSkillLevels /* v2.3.3041 */, freshLifeSkills /* v2.3.3138 */, econClean /* v2.3.5084 */, ECON /* v2.3.6481 */ } from './migrations.js';
import { trapBootstrapGuard } from './trapping.js'; /* v2.3.3120: no pets or Trapping level from a first connect */
import { t2ReplayFlat, COOKING_RECIPES } from './data.js';   /* v2.3.3130: caps.cookRows */
import { FARM_CROP_IDS } from './farm.js';   /* v2.3.3131: caps.farmCrops */
import { WHEEL_DUNGEON_LAND_IDS } from './wheeldungeon.js';   /* v2.3.3540: caps.dungeonLands */
import { bossSplitWire } from './slimeboss.js';   /* v2.3.3558: the giant slime's splits on the join's wire */
import { prog3FromLegacy } from './prog3.js';
import { pointsSet } from './skillpoints.js';   /* v2.3.5283: the skill points' door (the old grid's two counts, loaded) */
import { LINGER } from './linger.js'; /* v2.3.3260: the refusal's close code */
import { cleanWheelSizes } from './wheeltables.js'; /* v2.3.3315: the Wheel sizes a phone draws */
import { DEVICE_LOCK, cleanDevice } from './devicelock.js'; /* v2.3.3344: a key on its character's devices */
import { LOGIN_KEYS, newKeyOf } from './loginkeys.js'; /* v2.3.3355: new Login Keys, made by the worker */
import { stashGive, stashTake, stashSet, weaponIdsAll } from './stash.js';   /* v2.3.5281: the stashes' door (card R PR 2); v2.3.5282: a weapon's own id */
import { rfNote, rfRetryMs } from './rfspread.js';   /* v2.3.5604: a waiting crowd knocks more slowly (card OPS PR 5) */
import { requestIp } from './flood.js';   /* v2.3.5604 (mend): a refusal counted once an address a second */
import { questLoad } from './queststate.js';   /* v2.3.5284: quest state's door (card R PR 5) */
import { xpSet } from './xp.js';   /* v2.3.5289: experience and levels' door (card R PR 10) */
import { tidyCharName } from './charname.js';   /* v2.3.5622: a name with no record held to the rule (the sitting 19 review) */
import { actorSocket, actorOff, stintNext } from './actor.js';   /* v2.3.6480: the actor, made once at the join (card WHO PR 1) */
import { sitOpen, sitOff, sitForget } from './sitting.js';   /* v2.3.6481: the sitting's card, opened or carried on (card WHO PR 2) */
import { traceBegin, traceOff } from './playtrace.js';   /* v2.3.6482: the owner's play recorded, the first human record (card WHO PR 3) */
import { lookColor, lookAvatar } from './lookform.js';   /* v2.3.5733 (card RV's S2, the join's half): a look's colour and avatar held to their forms */

/* ═══ v2.3.1627: the JOIN DATA ALLOWLIST ═══
 *
 * `_handleJoin` used to build authoritative state as
 * `{ ...defaults, ...msg.data }` and set `session.data = msg.data`.
 * The explicit ingest below re-assigns only the rpg*-derived keys, so
 * EVERY other field a client invented survived verbatim into
 * `playerState` -- and, because `getAllPlayerData()` (index.js) spreads
 * `...s.data` LAST, into the state_sync every other player receives,
 * where it shadowed the server's own values.
 *
 * That made `join` a bigger write primitive than `track` ever was.  The
 * worst instance: `_zoneEntryGraceUntil`, which `_applyDamage`
 * (combat.js -- "the ONE place player hp goes down") reads to
 * short-circuit damage to zero.  A single join carrying a far-future
 * stamp bought PERMANENT immunity to monsters, all PvP, duels, arena
 * matches and dungeon bosses, on an id needing no passphrase (rule 21's
 * legacy-client path).  It also forged `ps.bro`, the Hemi Bro ownership
 * badge that broverify.js documents in three places as server-owned.
 *
 * This is v2.3.1465's `track` remedy applied one message earlier, and
 * deliberately in the same SHAPE: an ALLOWLIST, iterated as a fixed set
 * rather than over the client's own keys.  An unreviewed field is
 * DROPPED, not trusted -- and '__proto__' can never be written, because
 * we never iterate a client-chosen key (TRAPS #6 avoided structurally,
 * not by a guard someone can forget).
 *
 * A denylist of today's known internals was rejected: it closes the
 * instances we happen to know about and re-opens the moment anyone adds
 * a new `ps` field, which is exactly the failure mode TRAPS #13 records.
 *
 * Contents mirror what the live client actually sends in join.data
 * (wsClient.js): presence + the cosmetic block.  The bootstrap values
 * all use the `rpg*` prefix and are admitted by pattern below -- that
 * namespace is DISJOINT from the authoritative one on purpose (the same
 * disjointness TRACK_COSMETIC_KEYS relies on: `rpgLv`/`rpgHp`, never
 * `level`/`hp`), so no rpg* key can collide with a real ps field.
 * Cosmetics overlap TRACK_COSMETIC_KEYS in index.js; join carries
 * `eqst` in addition, and does not carry mask/cape/pet. */
const JOIN_PRESENCE_KEYS = ['x', 'y', 'd', 'z'];
/* v2.3.3167: ids no player may have -- every own name of Object.prototype
   (constructor, __proto__, toString, valueOf, hasOwnProperty, ...) and
   'prototype'.  A plain-object map keyed by player id reads these as
   inherited members (handoff rule: Object.create(null) or Map for such maps;
   this gate is the backstop for the ones nobody audited). */
const MAGIC_IDS = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);
/* v2.3.5701 (card SEC PR 2): THE ID'S FORM.  MAGIC_IDS asked only of strings:
   a list, a number, a boolean or an object went on to write `auth:` and
   `rpg:` under its string form (`rpg:[object Object]`), two sessions could
   share one character ([1] and "1"), and the owner's kick, freeze and silence
   answered "not online".  Every id the game makes fits this (`bp_` ids, a
   guest's base-36 random, the bots' and the suites': the census in
   test/joinid.test.mjs).  Undefined and null are a join with no id (today's
   way, not this gate's).  KILL SWITCH `joinidform: false`. */
const JOIN_ID_FORM = /^[A-Za-z0-9_]{1,64}$/;
/* ═══ v2.3.5733: A JOIN'S COLOUR AND AVATAR HELD TO THEIR FORMS (card K2 PR
   14; card RV's review, S2, the join's half; `lookjoin`) ═══
 * `color` and `avatar` were any text, cut to length, sent to every phone and
 * drawn there as a CSS colour and an <img>: a player could make every phone
 * that drew them fetch from a server of theirs (lookform.js says how).  With
 * `lookjoin` on (the default; decided for the owner while away, the planning
 * session on the owner's words of 2026-11-17: "Go recommended on all"), a
 * join's `color` must be a hex colour and its `avatar` the page's own proxied
 * address (lookform.js lookColor, lookAvatar); a value off its form is
 * dropped, as a missing one is, and an empty one is left as it was.  A
 * character record's stored look is held to the same forms when it is laid
 * over the join (a look stored before this is not drawn).  An honest page
 * never sends another form.  `lookjoin: false`: as before. */
const LOOK_JOIN_FORMS = Object.freeze({ color: lookColor, avatar: lookAvatar });
function lookJoinBad(k, v) {
  const f = Object.prototype.hasOwnProperty.call(LOOK_JOIN_FORMS, k) ? LOOK_JOIN_FORMS[k] : null;
  return !!f && typeof v === 'string' && v !== '' && !f(v);
}
function joinIdMalformed(flags, id) {
  if (id === undefined || id === null) return joinGuardOn(flags);   /* v2.3.5730: a join with no id (SEC-F1), behind `joinguard` */
  if (flags && typeof flags === 'object' && Object.prototype.hasOwnProperty.call(flags, 'joinidform') && !flags.joinidform) return false;
  return typeof id !== 'string' || !JOIN_ID_FORM.test(id);
}
/* ═══ v2.3.5730: A JOIN TAKES ONLY WHAT IS ITS OWN (card K2 PR 11; card RV's
   review, docs/plan/census/RV-review.md: ACC-1, ACC-2, SEC-F1, ACC-3) ═══
 * With `joinguard` on (the default; a kill switch `joinguard: false`):
 *   - SEC-F1: a join with NO id is refused as a malformed one ('auth',
 *     4003): it was let in as `session.id` undefined, one body and one
 *     `cadence:login:undefined` row shared by every such join.  Every phone
 *     of the game sends its id;
 *   - ACC-1: a key may register only an id with nothing behind it.  A
 *     guest's id (not `bp_`: a guest's is base-36 random) with a record on
 *     file, or ANY id a keyless session is playing now, is refused 'key'
 *     (never 'auth', which makes a phone throw its key away; TRAPS §209):
 *     a stranger with a key of its own took the guest's record and then
 *     locked the guest out of it.  An honest phone's key names its own
 *     `bp_` id, made from that key;
 *   - ACC-2: a guest's join (no key, no record of one) makes no `char:`
 *     row: a made-up `bp_` id with no key wrote one, kept for good;
 *   - ACC-3 is seathold.js's (`_seatGate`): the newest socket naming a held
 *     seat takes its claim.
 * Nothing new is written or sent: each refusal is one a phone already reads. */
function joinGuardOn(flags) {
  return !(flags && typeof flags === 'object' && Object.prototype.hasOwnProperty.call(flags, 'joinguard') && !flags.joinguard);
}
/* v2.3.2445: EXPORTED so the suites can be driven off it rather than off a
   literal copy.  Two literal arrays in anticheat and thirteen hand-written
   checks in identity had drifted from this list -- `sb` was never asserted at
   all in the seven years since it shipped, and `tr`/`pb` were added to the
   gates without either suite noticing, including by the very commit whose
   subject was that incident class. */

export const JOIN_COSMETIC_KEYS = [
  'name', 'color', 'avatar',
  'bt', 'bl', 'hw', 'fh', 'hr', 'sk', 'hc', 'htc', 'fhc', 'st', 'stc',
  'ec',   /* v2.3.1930: eye colour -- see the note in index.js */
  'ew',   /* v2.3.2361: eyewear -- a short catalog id like hw/fh; see the note in index.js */
  'ewc',  /* v2.3.2424: the eyewear COLOUR.  On this gate AND TRACK_COSMETIC_KEYS in
             index.js, together: one without the other is the v2.3.1939 shape, and here
             it would be glasses that join the right colour and revert on the first relay. */
  'es',   /* v2.3.2643: the eye STYLE -- a short catalog id like hw/fh/ew, and a
             different thing from 'ec' above, which is the colour of the eyes the
             body sheets paint.  Both gates in the same change, for the reason the
             'ewc' note gives. */
  'sc',   /* v2.3.2682: the SPECIES -- a short catalog id like es (none or
             monkey; docs/specs/SPECIES-PLAN.md).  Both gates in the same
             change, for the reason the 'ewc' note gives: a monkey that joined as
             one and turned human on the first two-second relay. */
  /* v2.3.1939: the player's drawn shirt, front and back.  Exactly 256 hex
     characters each (16x16, one char per cell) -- see the cap below, which has
     to admit them: the flat 64 would truncate a drawing into an invalid string
     and the print would silently never appear. */
  /* v2.3.1940: the drawn pants print (`pa`) and the chest tattoo (`ta`).  Same
     shape, same cap, same reasoning. */
  /* v2.3.1949: the face (`tf`) and arm (`tm`) tattoos.  Same shape and cap
     again.  `tm` rather than `ta`+suffix because these are two-letter keys by
     convention and `ta` was taken by the chest. */
  /* v2.3.2043: `tb` is the BACK OF THE HEAD -- the face canvas's other side,
     matching what `sb` is to `sa`. Same 256-char shape, same cap. */
  /* v2.3.2148: `tr` is the BACK OF THE BODY -- the chest/torso canvas's other
     side, exactly as `sb` is to `sa` and `tb` is to `tf`. NOT `tb`: that is
     already the back of the HEAD (v2.3.2043), so the obvious letter was taken
     and `tr` (tattoo, rear) is the next unambiguous one. Same 256-char shape,
     same cap, and added to BOTH gates and DRAWING_KEYS in this one change --
     v2.3.1939 put a drawing key in one gate and not the other and the print
     appeared on join then vanished on the first relay. */
  /* v2.3.2428: `pb` is the BACK OF THE TROUSERS -- the pants print's other
     side, the same relation `sb` has to `sa`, `tb` to `tf` and `tr` to `ta`.
     Same 256-char shape, same cap, and added to BOTH gates and DRAWING_KEYS in
     this one change, for the reason stated three notes up. */
  'sa', 'sb', 'pa', 'pb', 'ta', 'tf', 'tm', 'tb', 'tr',
  /* v2.3.1941: clothing patterns -- a tile id and a palette index, e.g.
     "stripe-v:3".  Short, so unlike the drawings above they sit inside the flat
     64-char cap with room to spare and need no special case. */
  'sp', 'pp', 'fp',
  /* v2.3.1953: height and frame -- short catalog ids, well inside the flat cap.
     See the note in index.js's TRACK_COSMETIC_KEYS for why a forged value is
     inert. */
  'hg', 'fr',
  'eqc', 'eql', 'eqs', 'eqst', 'pt', 'sh', 'bs', 'wpnMat', /* v2.3.1760 */
];
/* v2.3.1940: THE DRAWING KEYS, IN ONE PLACE.  These are the cosmetics whose
   value is a fixed 256-character grid rather than a short id, so they need the
   larger cap in BOTH gates -- the join sanitiser here and the `track` handler in
   index.js.  v2.3.1939 shipped with those two caps spelled out separately and
   the second one was missed, which truncated every drawing to 64 characters on
   the live-update path: the client's sanitiser rejects anything that is not
   exactly 256 hex characters, so peers saw the print appear on join and vanish
   two seconds later.  index.js imports this rather than repeating it. */
export const DRAWING_KEYS = new Set(['sa', 'sb', 'pa', 'pb', 'ta', 'tf', 'tm', 'tb', 'tr']);   /* v2.3.2043: +tb; v2.3.2148: +tr, the back of the body; v2.3.2428: +pb, the back of the trousers */
/** Cap for one cosmetic key: drawings and avatars get the large bound. */
export function cosmeticCap(k) { return (k === 'avatar' || DRAWING_KEYS.has(k)) ? 512 : 64; }
/* ═══ v2.3.2690: THE STORED RECORD IS THE WHOLE LOOK, BLANKS INCLUDED ═══
   Owner: "every saved character has same face tattoo as one."  A device holds
   up to ten characters and ONE set of look stores (the drawing canvases, the
   patterns, the species, the eye style...), so a client can carry the last
   character's look into the next one's join frame and relay.  "Stored look
   wins" (_handleJoin) only overrode the keys a record HAS, and a record can
   lack a key two ways, both of which mean "blank":
     - a DRAWING or PATTERN the character does not have.  The join frame
       omits a blank drawing, so a plain character has no `tf` at all, and a
       leaked face tattoo walked straight through on to every player's screen.
     - a TRAIT newer than the character.  A record is written once, at
       creation, from the keys the join carried then -- so a character made
       before eye colour (v2.3.1930), eyewear (2361), its colour (2424), eye
       styles (2643) or species (2682) has no such key.  On a device that has
       since made a monkey, every older character walked in as a monkey.
   Either way the device is describing some OTHER character, and nothing is
   lost by ignoring it: the look is made only in the creator, the creator
   only makes new characters, and the creator's join is exactly what writes
   the record -- so a record holds everything its character has.

   RECORD_LOOK_KEYS is that look: a key in it that the record lacks is DROPPED
   from the join frame and from every relay (_stampRecordLook).  Must equal
   LOOK_SETTERS in src/game/characterRecord.js, the client half of the same
   rule; precheck's look-blank check holds the two lists together.  Not in it,
   deliberately: identity and body colours (name, color, avatar, bt, bl) and
   the keys that are live rather than the record's (armour layers, body size,
   weapon metal, the retired hg/fr) -- see LOOK_UNRESTORED beside
   LOOK_SETTERS.

   RECORD_OWNED_KEYS -- the drawings and patterns -- are also FORCED to the
   record's value on the relay.  The traits are not: the shirt (`st`) can be
   taken off and put back mid-session (ItemDetailPopup), so a trait the record
   HAS rides the relay as the client sends it, exactly as before.  Nothing can
   change a drawing after creation. */
export const RECORD_OWNED_KEYS = new Set([...DRAWING_KEYS, 'sp', 'pp', 'fp']);
export const RECORD_LOOK_KEYS = new Set([
  'hw', 'fh', 'hr', 'sk', 'hc', 'htc', 'fhc', 'ec', 'ew', 'ewc', 'es', 'sc', 'st', 'stc', 'pt', 'sh',
  'sa', 'sb', 'pa', 'pb', 'ta', 'tf', 'tm', 'tb', 'tr', 'sp', 'pp', 'fp',
]);
/* ═══ v2.3.1970: THE TOP-LEVEL `name` WAS THE ONE THAT GOT AWAY ═══
 *
 * A join carries the display name TWICE: `msg.data.name`, which goes
 * through _sanitizeJoinData and is capped at cosmeticCap('name') = 64,
 * and the top-level `msg.name`, which went straight into
 * `session.name = msg.name || 'Anon'` with no type check, no cap and no
 * control-char strip.  That is the copy the room actually publishes:
 *   - getAllPlayerData() (index.js) builds every state_sync entry as
 *     `{...playerState, name: s.name, ...s.data}`, so an attacker who
 *     simply OMITS data.name leaves the raw one standing;
 *   - _reportToLeaderboard PREFERS it (`session.name || session.data?.name`),
 *     so it is the name on the global hiscores board unconditionally;
 *   - the death-drop pile's ownerName and the party/friends name
 *     fallbacks read it too.
 * The client renders a peer's name into a PIXI Text nameplate with no
 * wrap and no clamp (entityRenderer `display._nameText.text = nextName`),
 * so an unbounded name is not cosmetic: it is a texture wider than any
 * iOS GPU will allocate, painted over that player's head on EVERY other
 * screen in the room, and it persists — unlike a chat bubble it does not
 * age out after 5 s.  The creator's own input has maxLength 20, so
 * nothing honest is anywhere near this bound; the gap was purely that
 * the wire field nobody re-read was trusted (TRAPS #13: audit by what a
 * handler WRITES, not by which era it came from).
 *
 * Same shape as every other text lane in this server — clamp the RAW
 * length first so padding cannot smuggle a long line past the trim,
 * strip control chars (a newline in a name breaks the leaderboard row
 * and the nameplate alike), and fall back rather than admit empty. */
export function sanitizeDisplayName(v) {
  if (typeof v !== 'string') return 'Anon';
  const s = v.slice(0, cosmeticCap('name')).replace(/[\x00-\x1f\x7f]/g, ' ').trim();
  return s || 'Anon';
}
/* rpg* bootstrap seeds: admitted by prefix, then re-read and clamped by
 * the explicit ingest in _handleJoin (stored-wins on every reconnect).
 * Anchored + capitalised so a crafted 'rpg' or 'rpgo' can't sneak in. */
const JOIN_RPG_PREFIX_RE = /^rpg[A-Z][A-Za-z0-9]*$/;
/* ═══ v2.3.3138: A NEW CHARACTER'S STARTING PURSE ═══
 * The coins the client's own new character holds (gameSystems.js
 * createDefaultRpg; mirror-audit pins the two).  The first join no longer
 * takes `rpgCoins` from the payload (_handleJoin), so the worker says it. */
export const NEW_CHARACTER_COINS = 50;
/* A join payload without its claims to progress: every key named rpg* (the
 * character), and nothing else (where you stand, the look, the name).
 * NO PROTOTYPE, and that is the point (TRAPS §6's '__proto__'): JSON.parse
 * makes a frame's "__proto__" an OWN key, which is not rpg* and so is
 * copied -- and copied onto a plain `{}` it SETS the copy's prototype, so
 * `msg.data.rpgCoins` and every other claim read through it again.  The
 * review proved it on a real join: 1,999 coins, 100 made-up bars sold to
 * Diego for 392,500.  On an object with no prototype it is an ordinary key
 * nothing reads.  (Every reader below reads by name, never a method.) */
function _withoutRpgClaims(data) {
  const out = Object.create(null);
  if (!data || typeof data !== 'object') return out;
  for (const k of Object.keys(data)) if (!/^rpg/.test(k)) out[k] = data[k];
  return out;
}
/* v2.3.1629: ceiling on a single rpg* container value.
 * SIZED AGAINST THE FRAME GATE, deliberately.  v2.3.1618 caps the whole
 * inbound frame at MAX_INBOUND_BYTES = 16 KB (index.js), which is the
 * primary bound and already makes a megabyte-scale join impossible --
 * this guard was first written at 64 KB, which no frame can ever reach,
 * i.e. dead code.  At 8 KB it actually binds: it stops ONE rpg* key
 * eating the entire frame budget, and it is still generous next to the
 * real payloads (a full weaponStash at cap plus inventory plus the quest
 * maps sit in the low kilobytes).  Defence in depth, not the main gate:
 * if MAX_INBOUND_BYTES is ever raised, this keeps a single value from
 * scaling with it. */
const JOIN_RPG_MAX_BYTES = 8 * 1024;
/* ═══ v2.3.2523: SEEDS THE EXPLICIT INGEST READS AND NOBODY ELSE ═══
 *
 * Every other rpg* seed is copied into cleanJoinData, which is spread
 * onto playerState -- and getAllPlayerData() spreads that into the
 * state_sync EVERY other player receives.  That is already true of
 * rpgWeaponStash and is left alone (behaviour-frozen), but the four
 * gear stashes this version adds would put a fifth to eighth copy of
 * one player's whole wardrobe on a room-wide broadcast, for fields no
 * peer renders and no handler reads.
 *
 * So they are INGEST-ONLY: _handleJoin reads them straight off
 * `msg.data` (which is the raw message and unaffected by this set) and
 * hands them to _gearStashAdoptOnJoin, where they are sanitized, merged
 * and stored; they never reach playerState and never reach the wire.
 * Skipping the copy also skips the per-key size guard below, which is
 * safe for exactly one reason: that guard is defence in depth over
 * MAX_INBOUND_BYTES (16 KB for the WHOLE frame, index.js), and the
 * frame gate is what actually bounds these.  The adoption path bounds
 * them again by entry count (GEAR_STASH_CAP, gearstash.js).
 *
 * v2.3.2527 (review finding 3): `rpgAmuletStash` stays in this set but
 * is now read by NOBODY -- gearstash.js deliberately has no seed key for
 * the amulet list, because that list has no client stash to adopt from
 * and a claim for it could only ever be forged (up to 32 validated,
 * therefore legitimate, top-tier amulets).  It is listed here so that
 * dropping the ear for it does not hand it the other fate: without the
 * exclusion the key would fall through to cleanJoinData, onto
 * playerState, and out on the room-wide state_sync.  Named, excluded,
 * and read by nothing is the safe corner of that square. */
const JOIN_RPG_INGEST_ONLY = new Set([
  'rpgArmorStash', 'rpgLegsStash', 'rpgShieldStash', 'rpgGearStash',
  'rpgAmuletStash',   /* excluded AND unread -- see above */
]);

/* ═══ v2.3.1982: THE ROOM-FULL REFUSAL ═══
 *
 * Measured by the headless capacity campaign and left unfixed: at the
 * MAX_PLAYERS ceiling the 61st player's socket got a bare `503 Room
 * full` from the DO's fetch(), BEFORE the WebSocket upgrade.  A failed
 * handshake carries no body a browser will show and no close code, so
 * wsClient saw it as an ordinary connection failure, fell into the
 * generic reconnect backoff, and retried every 10s forever behind a
 * loading screen that never said why.  The player cannot tell a full
 * world from a broken game, and cannot tell whether waiting helps.
 *
 * So the refusal becomes a real answer on the wire, in the same shape
 * every other join refusal already uses (`join_rejected` + a 4xxx close
 * code, below): a `room_full` message carrying the numbers, then close
 * 4009.  BOTH halves are the signal on purpose -- if the message is lost
 * the close code alone still says "full", and if the close code is
 * mangled the message alone does.
 *
 * DEPLOY-ORDER SAFETY (handoff rule 19), and why the gate is a QUERY
 * PARAM rather than a caps flag.  caps ride in `state_sync`, which a
 * refused joiner by definition never receives -- there is no session to
 * advertise into.  The client therefore opts IN on the URL (`?rf=1`,
 * wsClient.js) and the two directions come out safe:
 *   - NEW client + OLD worker: the param is ignored, the handshake fails
 *     as it always did, and the client falls back to today's silent
 *     retry (it only paints the screen on an explicit signal).
 *   - OLD client + NEW worker: no `rf=1`, so it gets the byte-identical
 *     503 it got before.  This half is not cosmetic: an old client that
 *     received `join_rejected` with an unknown reason would set
 *     `_joinRejectedFatal` and stop retrying ALTOGETHER (v2.3.1181),
 *     which is strictly worse than the silent loop.  That is exactly why
 *     this is a NEW type on an opt-in channel and not a new
 *     `join_rejected` reason.
 *
 * v2.3.3205: the cap is 120 (index.js MAX_PLAYERS, the owner's call).
 * The note that stood here -- "sixty is a bandwidth number", ~4 KB/s per
 * moving peer -- counted the download UNZIPPED; on the wire it is about a
 * thirteenth (v2.3.3199).  What binds is the room's one thread: smooth to
 * about 145 players since #887-#891 (docs/specs/load-test.md).          */
const ROOM_FULL = {
  /* What we ask the client to wait between attempts.  Sent on the wire so
     a future worker can slow the herd down without a client deploy; the
     client clamps it (never trust a wire number).  FIXED, not exponential
     -- see the client's _roomFullRetry for the reasoning. */
  RETRY_MS: 5000,
  CLOSE_CODE: 4009,
};

export const joinMethods = {
  /* v2.3.1982: the live admission ceiling.  `max_players` is a live-ops
     value flag (liveops.js), clamped [1, MAX_PLAYERS] at READ time, so
     the operator can throttle a room DOWN for a demo -- or a headless
     test can drive it to 1 -- without ever being able to push it ABOVE
     the bandwidth-derived ceiling.  Synchronous like every other
     _flagNum read; fetch() awaits _liveFlagsEnsure before calling it. */
  _roomCap() {
    return this._flagNum('max_players', this.MAX_PLAYERS, 1, this.MAX_PLAYERS);
  },

  /* v2.3.5733: `lookjoin` -- on unless its own falsy value (as `swordswing`) */
  _lookJoinOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'lookjoin') && !f.lookjoin);
  },

  /* v2.3.5730: `joinguard`, read by seathold.js too (ACC-3) */
  _joinGuardOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'joinguard') && !f.joinguard);
  },

  /* v2.3.5730 (ACC-1, `joinguard`): something already behind an id no key
     holds -- a keyless session playing it now, or, for a guest's id (not
     `bp_`), its record on file.  A seeded `bp_` record with no key (a
     character from before keys, the suites' seeding) is not; a read that
     fails is taken as nothing behind it, as before. */
  async _joinGuardTaken(id) {
    for (const s of this.sessions.values()) {
      if (s && s.id === id && s.phase === 'joined') return true;   /* with no `auth:` on file, a keyless one */
    }
    if (typeof id === 'string' && id.indexOf('bp_') !== 0) {
      try { if (await this.state.storage.get('rpg:' + id)) return true; } catch (e) { /* as before */ }
    }
    return false;
  },

  /* The answer to a joiner we have no room for.  Returns a Response; the
     caller returns it straight out of fetch().  NOTE what it does NOT do:
     it never touches this.sessions, so a refused socket cannot itself
     push the room over the cap, and the DO's hibernation handlers
     (webSocketMessage/Close) are never wired to it -- `accept()` rather
     than `state.acceptWebSocket()` keeps this socket outside the room's
     bookkeeping entirely. */
  _roomFullRefusal(url, why, request) {
    const cap = this._roomCap();
    const _now = Date.now();
    /* Old clients (and anything that isn't our client) keep the exact
       refusal they have always had. */
    if (!url || url.searchParams.get('rf') !== '1') {
      return new Response('Room full', { status: 503 });
    }
    /* v2.3.5604: a refusal the game's phones obey is counted (rfspread.js),
       and the answer's `retryMs` follows the count.  Mended for sitting 19b:
       only these (`?rf=1`), never an old client's 503, and an address at most
       once a second -- one loud client set every waiter to 30 s */
    rfNote(this, _now, requestIp(request));
    const payload = {
      type: 'room_full',
      /* `reason` mirrors join_rejected's field so the client's refusal
         handling reads the same way for both. */
      reason: why || 'full',   /* v2.3.3274: 'ip' when it is the address's limit (flood.js) */
      /* SOCKETS, not getPlayerCount().  The cap counts sockets, and a
         connection that has not sent its `join` yet is a player walking
         through the door — it is holding the seat this joiner wants.
         getPlayerCount() (joined players only) would tell someone we
         just turned away that the world has 59 of 60 people in it, which
         reads as a bug in the refusal rather than as a full world. */
      count: this.sessions.size,
      cap,
      retryMs: rfRetryMs(this, _now),   /* v2.3.5604: ROOM_FULL.RETRY_MS (5 s) until the crowd knocks over 40 a second (rfspread.js); `rf_spread: false` keeps it */
    };
    const [client, server] = Object.values(new WebSocketPair());
    try {
      server.accept();
      this._send(server, payload);
      server.close(ROOM_FULL.CLOSE_CODE, 'room full');
    } catch (e) {
      /* If the upgrade could not be completed there is nothing to say on
         it; the 503 is still a truthful answer. */
      return new Response('Room full', { status: 503 });
    }
    return new Response(null, { status: 101, webSocket: client });
  },

  /* v2.3.1627: build a clean copy of join.data.  Never mutates the
     caller's object, never iterates client keys, and drops anything not
     named above.  `z` is additionally validated against the zone
     allowlist (_validZone, movement.js) -- an unlisted zone id here
     reaches _ensureZoneMonsters exactly as it does from `move`, so the
     room-wide monster-AI outage (v2.3.1625) is joinable too. */
  _sanitizeJoinData(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const k of JOIN_PRESENCE_KEYS) {
      const v = raw[k];
      if (v === undefined || v === null) continue;
      if (k === 'x' || k === 'y') {
        if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
      } else if (k === 'z') {
        /* v2.3.4675: never a retired land (zonejudge.js R3): the join then
           arrives in today's town, as one naming no place does */
        if (this._validZone(v) && !this._retiredLand(v)) out.z = v;
      } else if (typeof v === 'string' && v.length <= 16) {
        out[k] = v;
      }
    }
    for (const k of JOIN_COSMETIC_KEYS) {
      const v = raw[k];
      if (v === undefined || v === null) continue;
      /* Cosmetics are strings the client renders back at peers; cap the
         length so one join can't push an unbounded blob into every
         other player's state_sync.
         v2.3.1629: TRUNCATE, never drop -- and `avatar` gets its own
         much larger bound.  The flat 64-char DROP silently removed the
         avatar of every verified Hemi Bro holder, because S.myAvatar is
         a wsrv.nl proxy URL whose prefix and suffix alone are ~52 chars
         and which runs 150-250 in practice: they rendered as a generic
         body in the state_sync every joiner receives, until their first
         2 s `track` relay healed it.  A silent drop is the wrong shape
         for a cosmetic anyway -- a truncated string degrades visibly,
         a missing one looks like the feature is broken. */
      /* v2.3.1939: the drawings join `avatar` above the flat 64.  They are a
         fixed 256 chars and a truncated one is not a shorter drawing, it is an
         invalid one -- the client's sanitiser rejects any string that is not
         exactly 256 hex characters, so a 64-char cut means no print at all
         rather than a degraded one.  512 keeps them inside the same bound
         `avatar` already established. */
      /* v2.3.5733: a colour or avatar off its form is dropped (`lookjoin`) */
      if (lookJoinBad(k, v) && this._lookJoinOn()) continue;
      const _cap = cosmeticCap(k);
      if (typeof v === 'string') out[k] = v.length > _cap ? v.slice(0, _cap) : v;
      else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
    /* rpg* seeds: copy by pattern from the client's OWN keys, but only
       own properties, and never the magic names (belt to the regex's
       braces -- '__proto__' cannot match JOIN_RPG_PREFIX_RE anyway). */
    for (const k of Object.getOwnPropertyNames(raw)) {
      if (!JOIN_RPG_PREFIX_RE.test(k)) continue;
      if (JOIN_RPG_INGEST_ONLY.has(k)) continue;   /* v2.3.2523 -- see the set */
      const v = raw[k];
      if (v === undefined) continue;
      /* v2.3.1629: bound the VALUE, not just the key.  The pattern
         branch used to copy whatever the client sent, so a phraseless
         join (rule 21's legacy path, no passphrase) could park a
         multi-megabyte array on playerState under e.g. rpgWeaponStash
         -- and playerState is spread into the state_sync EVERY
         subsequent joiner receives, which is exactly the blob channel
         the cosmetic cap above exists to close.  The explicit ingest
         below re-reads and clamps each of these properly; this is only
         the size guard that stops the raw copy being a weapon.
         Cheap structural bound: scalars pass, containers are capped by
         serialized size. */
      const t = typeof v;
      if (v === null || t === 'number' || t === 'string' || t === 'boolean') {
        if (t === 'string' && v.length > 4096) continue;
        out[k] = v;
        continue;
      }
      if (t !== 'object') continue;             // functions/symbols: drop
      let approx = 0;
      try { approx = JSON.stringify(v).length; } catch { continue; } // cyclic: drop
      if (approx > JOIN_RPG_MAX_BYTES) continue;
      out[k] = v;
    }
    return out;
  },

  /* ═══ v2.3.1116: PERSISTENT IDENTITY (PR1 of the heavy-systems plan) ═══
   * The auth record lives in its OWN storage key ('auth:<id>'), NOT inside
   * the rpg blob -- _saveRpg rewrites the blob from a fixed field list and
   * would silently drop any extra field on the next save. */

  // SHA-256 hex of the passphrase, domain-separated with a version prefix
  // so the scheme can rotate ('btv2|...') without ambiguity.  The digest
  // is compared with === : a timing leak on a hash comparison doesn't help
  // recover a preimage, and the real online risk (join-spam brute force of
  // the ~6x10^8 phrase space) is handled by the lockout below.
  async _phraseHash(phrase) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('btv1|' + phrase));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  },

  /* v2.3.3372: in the record's queue (devicelock.js _authSerial): this
     reads `auth:<id>` and may write it -- a new character registered after
     the account check's fetch, a device remembered -- so a second join of the
     same id (two tabs, a reload mid-join) or the owner's Forget waits for it,
     and it for them. */
  _verifyJoinAuth(id, phrase, opts) {
    return this._authSerial(id, () => this._verifyJoinAuthNow(id, phrase, opts));
  },

  async _verifyJoinAuthNow(id, phrase, opts) {
    const now = Date.now();
    if (!this._authFails) this._authFails = new Map(); // in-memory: a deploy reset just clears lockouts
    const rec = this._authFails.get(id);
    /* ═══ v2.3.3355: A LOCKOUT IS 'locked', AND A NEW KEY GOES THROUGH IT ═══
       Five wrong keys lock an id out for a minute -- and ids are public, so
       anyone could lock a player out.  It answered 'auth', which makes the
       phone throw its key away for a fresh character: one minute of someone
       else's wrong guesses cost a player their character on that phone.  Now
       a lockout is its own reason ('locked': a new phone waits and tries
       again, an older one stops, neither makes a new character), and a NEW
       key (loginkeys.js) is checked anyway: 84 bits are not guessed, and its
       holder is never shut out by somebody else's tries. */
    const _nkLock = newKeyOf(phrase);
    if (rec && rec.until > now && !_nkLock) {
      /* v2.3.5582: ...but never the rightful holder of an OLD key: the right
         key from one of this character's devices, or the owner's pass
         (devicelock.js _oldKeyHolder; red team RT-1, N9) */
      if (!(await this._oldKeyHolder(id, phrase, opts && opts.device, now))) return 'locked'; // lockout window active
    }
    const auth = await this.state.storage.get('auth:' + id);
    if (!auth) {
      // Unregistered id.  Register when the client proves it owns a
      // phrase; otherwise allow as a legacy/guest throwaway.  Ids that
      // predate this slice (random per-pageload) are unknowable and
      // valueless, so grandfathering them unauthenticated is safe --
      // and every post-slice client sends a phrase, so real characters
      // get locked at their first join.
      /* v2.3.3275: a character that does not exist yet -- this id's first
         join, or a guest id, which never has a record -- proves a person is
         there first, when the room is configured to ask (verify.js).  Here,
         BEFORE the record is stamped, so a refused join writes nothing. */
      /* v2.3.3355: a NEW key (loginkeys.js) is only ever made by the worker,
         so one with no record is never registered from a phone: refused
         'key', never 'auth' (which makes the phone throw its key away) */
      if (newKeyOf(phrase)) return 'key';
      /* v2.3.5730 (ACC-1, `joinguard`): a key registers only an id with
         nothing behind it -- never a guest's id with a record, nor any id a
         keyless session is playing now ('key': the phone keeps its key) */
      if (phrase && this._joinGuardOn() && (await this._joinGuardTaken(id))) return 'key';
      if (opts && typeof opts.needVerify === 'function' && !(await opts.needVerify())) return 'verify';
      if (phrase) {
        /* v2.3.3344: ...with the device it was made on (devicelock.js) -- an
           empty list for a join that names none, so the one-time fill never
           has to look this character up */
        const rec = { pfHash: await this._phraseHash(phrase), createdAt: now };
        if (this._deviceLockOn()) { const d = opts && opts.device; rec.devs = d ? [{ d, at: now }] : []; }
        /* v2.3.5584: and while the lock is off, its device still (devicelock.js
           "WHILE THE LOCK IS OFF"): no list when it names none, never an
           empty one, which would hand the character to whoever comes first */
        else if (opts && opts.device && this._offDevsOn()) rec.devs = [{ d: opts.device, at: now }];
        await this.state.storage.put('auth:' + id, rec);
        /* v2.3.3355: a character made just now -- handed a new key once its
           join is in, and this first key retired at the new one's first use */
        if (opts && opts.out) opts.out.fresh = true;
      } else if (opts && opts.out) {
        /* v2.3.5610: no key and no record of one: a guest (guestlazy.js) */
        opts.out.guest = true;
      }
      return true;
    }
    /* v2.3.3355: a NEW key (loginkeys.js): good from any device, or 'key' */
    const _nk = _nkLock;
    if (_nk) {
      const _kr = await this._keyJoinCheck(id, auth, _nk, opts && opts.out);
      if (_kr === true) { this._authFails.delete(id); return true; }
      this._authFailCount(id, now);
      return 'key';
    }
    /* v2.3.3355: a key retired (a new character's first key, once its new
       one was used; the owner's "Give it a new key"): 'key', never 'auth' */
    if (auth.oldGone) { this._authFailCount(id, now); return 'key'; }
    if (phrase && (await this._phraseHash(phrase)) === auth.pfHash) {
      this._authFails.delete(id);
      /* v2.3.3344: the key matched -- and is it on one of this character's
         devices?  true, or 'device' (devicelock.js).  Never counted as a
         failed key: it was the right one. */
      const _dl = await this._deviceLockJoin(id, auth, opts && opts.device, now);
      /* v2.3.3355: in with the OLD key -- handed a new one once the join is in */
      if (_dl === true && opts && opts.out) opts.out.via = 'old';
      return _dl;
    }
    this._authFailCount(id, now);
    return false;
  },

  /* Failed verify: count toward the brute-force lockout (5 fails -> 60s).
     Keyed by target id, so an attacker hammering someone's id locks the
     ATTACK out; the owner's correct phrase clears it.  (v2.3.3355: one
     function, as a new key's refusal counts the same.) */
  _authFailCount(id, now) {
    const f = this._authFails.get(id) || { count: 0, until: 0 };
    f.count += 1;
    if (f.count >= 5) { f.until = now + 60000; f.count = 0; }
    this._authFails.set(id, f);
  },

  /* v2.3.2690: stamp the stored record's look onto an outbound cosmetic set
     -- the join's sanitized copy and every `track` relay.  A look key the
     record LACKS is dropped, because absence is how a record says "blank"
     (see RECORD_LOOK_KEYS).  A drawing or pattern the record HAS is forced to
     the record's value, when the set carries it at all: the relay is a delta,
     and adding keys would make every relay a full resend.  A session with no
     record (a guest, a nameless join) is left exactly as it was. */
  _stampRecordLook(session, data) {
    const look = session && session.char && session.char.look;
    if (!look || !data || typeof data !== 'object') return;
    for (const k of RECORD_LOOK_KEYS) {
      const v = look[k];
      if (v === undefined || v === null) {
        delete data[k];
      } else if (RECORD_OWNED_KEYS.has(k) && Object.prototype.hasOwnProperty.call(data, k)) {
        data[k] = v;
      }
    }
  },

  /* v2.3.1814: read the character record, or write it on first join.
     Split out as the test seam (the join handler is not callable in
     isolation), and deliberately tiny: this is the only place that decides
     whether a look is yours already or is being claimed now.

     Returns the record, or null when there is nothing to store — a join
     carrying no cosmetics at all (a v1/legacy client, or a reconnect that
     dropped them) must NOT lock an empty look in, because that would make a
     blank character permanent and there is no way back from permanent. */
  async _loadOrCreateCharacter(id, cleanJoinData) {
    const stored = await this.state.storage.get('char:' + id);
    if (stored && stored.look) return stored;
    const look = Object.create(null);   /* proto-safe: keys are OURS (the allowlist), but the map is id-adjacent */
    let any = false;
    for (const k of JOIN_COSMETIC_KEYS) {
      if (k === 'name') continue;       /* name is a top-level field, not part of the look */
      if (cleanJoinData[k] === undefined) continue;
      look[k] = cleanJoinData[k]; any = true;
    }
    if (!any) return null;
    /* v2.3.1814: A NAMELESS JOIN NEVER CREATES A CHARACTER.
       The `any` check above is not enough on its own and the reason is
       worth keeping: body colours are sent on every join, including one
       made before the player has chosen anything, so `any` is true for a
       connection that opened behind a pre-game screen.  The client no
       longer opens one (wsClient gates on `preGame`), and this is the
       second lock on the same door — because the failure it prevents is
       a blank character made permanent, and permanent means there is no
       way back from it.  Every real creation passes a name: joinTown
       falls back to 'Anon' rather than to empty. */
    const name = typeof cleanJoinData.name === 'string' ? cleanJoinData.name.trim() : '';
    if (!name) return null;
    const rec = { name, look, createdAt: Date.now() };
    await this.state.storage.put('char:' + id, rec);
    return rec;
  },

  async _handleJoin(session, ws, msg) {
    // v2.3.1202: prototype-pollution join-id gate.  session.id below is
    // CLIENT-CHOSEN, and it keys plain-object maps all over the room
    // (playerState, stateHistory, extractions, per-monster dmgByPlayer).
    // A join id of '__proto__' writes through Object.prototype and
    // corrupts the root player map -- the same bug family already fixed
    // three times downstream (duel.away v2.3.1175, party meta
    // v2.3.1185, amulet tiers v2.3.1192).  Kill it at the SOURCE: the
    // three magic own-property names are rejected outright, BEFORE the
    // auth gate so a magic id can never mint an 'auth:' storage record
    // either.  Legit ids are 'bp_<hash>' or legacy randoms -- no real
    // client ever generates these names, so reason:'auth' (which makes
    // the client regenerate its passphrase once) is the right answer.
    // Legacy phraseless joins on OTHER ids stay allowed (handoff rule
    // 21).  The maps themselves are Object.create(null) as of this
    // version too (defense-in-depth), but new plain-object maps keep
    // appearing -- the gate is what protects the ones nobody audited.
    /* v2.3.3167: EVERY name Object.prototype carries, not three of them.
       `toString` and `valueOf` were legal ids, and a plain-object map keyed
       by player id read their inherited FUNCTION as a value: the weekly
       jackpot added a deposit to it, stored the ticket count as the string
       "function toString() { [native code] }1", the draw's roll went NaN,
       and the week's FIRST depositor won the whole pool every time (1 ticket
       against 400: 40 of 40 draws, reproduced on main).  The gate protects
       the maps nobody audited, so it names them all (MAGIC_IDS). */
    if ((typeof msg.id === 'string' && MAGIC_IDS.has(msg.id))
        || joinIdMalformed(this._liveFlags, msg.id)) {   /* v2.3.5701: and an id not of the id's form, the same answer (card SEC PR 2) */
      try { this._send(ws, { type: 'join_rejected', reason: 'auth' }); } catch {}
      try { ws.close(4003, 'auth'); } catch {}
      this._playerLeaves(ws, 'refused');   /* v2.3.4830: the session door (leave.js) */
      return;
    }
    /* v2.3.5606: A SEAT HELD (seathold.js, `seathold: true`): once the free
       seats are gone, a join naming no held seat is refused with room_full,
       before the account, the device or any record is read or written */
    if (this._seatJoinRefused(ws, msg)) return;
    // v2.3.1116: identity auth gate.  Runs BEFORE the eviction loop
    // below on purpose -- player ids are broadcast to the whole room
    // (player_join / state_sync), so before this gate existed anyone
    // could read a victim's id off the wire, join with it, evict
    // their live session, AND own their stored progress.  Rules:
    //   - id with a stored auth record: the join must carry the
    //     matching passphrase or it's rejected without touching the
    //     existing session or playerState.
    //   - unregistered id: allowed through (v1 / legacy clients never
    //     send a phrase -- the deploy-order safety property), and the
    //     auth record is stamped when a phrase IS provided, locking
    //     the id from then on.
    /* v2.3.3355: what the key check saw, for the new key handed out (or
       first used) once this join is in (loginkeys.js _keysAfterJoin) */
    const _keyOut = {};
    if (msg.id) {
      /* v2.3.5621: a device a frozen character played on is frozen too, a new
         character on it included (silence.js, card MOD; before the key, so a
         refused join writes nothing) */
      if (await this._frozenDeviceRefuse(ws, cleanDevice(msg.device), typeof msg.id === 'string' ? msg.id : null)) return;   /* v2.3.5625: and the character it names (the owner's spare) */
      /* v2.3.5729: a guest's share of the places, and a full room's spare
         socket (seathold.js, `guestshare`; card K2 PR 10) -- BEFORE the key,
         whose check writes a new character's `auth:` row (sitting 43's F2) */
      if (await this._guestSharePre(ws, msg)) return;
      /* v2.3.3275: the account check (verify.js) -- asked only of a character
         that does not exist yet, and only when the owner has turned it on. */
      /* v2.3.3344: ...and the device the join came from (devicelock.js) */
      const _authOk = await this._verifyJoinAuth(msg.id, typeof msg.phrase === 'string' ? msg.phrase : null, {
        needVerify: (this._verifyConfigured && this._verifyConfigured()) ? () => this._verifyToken(msg.verify, session.ip) : null,
        device: cleanDevice(msg.device),
        out: _keyOut,
      });
      if (_authOk === 'verify') { this._verifyRefuse(ws); return; }
      /* v2.3.3731: a player the server's bot signals flagged passes the
         account check again, once -- only with `botsig_reverify` thrown and
         the check configured (botsig.js _sigReverifyOk); OFF by default */
      if (_authOk === true && !(await this._sigReverifyOk(msg.id, msg.verify, session.ip))) { this._verifyRefuse(ws); return; }
      /* v2.3.3355: a new-shaped key that is not this character's (taken
         back, or never made here), or an old key retired: its own reason and
         close (loginkeys.js), never 'auth' -- that makes the phone throw its
         key away for a fresh character */
      if (_authOk === 'key') {
        try { this._send(ws, { type: 'join_rejected', reason: 'key' }); } catch {}
        try { ws.close(LOGIN_KEYS.CLOSE, 'key'); } catch {}
        this._playerLeaves(ws, 'refused');   /* v2.3.4830: the session door (leave.js) */
        return;
      }
      /* v2.3.3355: a lockout (five wrong keys for this id in a minute) --
         'locked', never 'auth': it is somebody's guesses, not this phone's
         key that is wrong */
      if (_authOk === 'locked') {
        try { this._send(ws, { type: 'join_rejected', reason: 'locked', ms: 60000 }); } catch {}
        try { ws.close(LOGIN_KEYS.LOCKED_CLOSE, 'locked'); } catch {}
        this._playerLeaves(ws, 'refused');   /* v2.3.4830: the session door (leave.js) */
        return;
      }
      /* v2.3.3344: the right key from a device this character was never
         played on: its own reason (never 'auth', which makes the phone throw
         its key away), its own close, and the live session untouched -- this
         gate runs before the eviction below. */
      if (_authOk === 'device') {
        try { this._send(ws, { type: 'join_rejected', reason: 'device' }); } catch {}
        try { ws.close(DEVICE_LOCK.CLOSE, 'device'); } catch {}
        this._playerLeaves(ws, 'refused');   /* v2.3.4830: the session door (leave.js) */
        return;
      }
      if (!_authOk) {
        try { this._send(ws, { type: 'join_rejected', reason: 'auth' }); } catch {}
        try { ws.close(4003, 'auth'); } catch {}
        this._playerLeaves(ws, 'refused');   /* v2.3.4830: the session door (leave.js) */
        return;
      }
      // v2.3.1148: operator freeze gate.  Storage await keeps the
      // input gate closed (rule 9).  reason:'frozen' is load-bearing
      // on the client: 'auth' mints a fresh identity, 'frozen' must
      // NOT (wsClient.js join_rejected handler) or freezing would
      // just push the player onto a new character.
      const _frozen = await this.state.storage.get('frozen:' + msg.id);
      if (_frozen) {
        try { this._send(ws, { type: 'join_rejected', reason: 'frozen' }); } catch {}
        try { ws.close(4004, 'frozen'); } catch {}
        this._playerLeaves(ws, 'refused');   /* v2.3.4830: the session door (leave.js) */
        return;
      }
      /* v2.3.5622: a NEW character's name by the rule (charname.js, card MOD), before it is made */
      if (await this._charNameRefuse(ws, msg.id, msg.data, msg.name)) return;   /* v2.3.5622: the join's own name too, when its data has none */
      /* v2.3.5729: a played character's seat at a full room (seathold.js,
         `guestshare`; card K2 PR 10) -- after the key, so a wrong one moves
         no guest */
      if (this._guestShareRefused(ws, msg.id)) return;
    }
    /* ═══ v2.3.3260: YOUR BODY IS STILL IN THE FIGHT ═══
       A player who left within 10 s of a hit between players leaves their
       body behind for a while, hittable (linger.js).  Coming back from where
       it stands (a reconnect, the app brought back) takes it back at once,
       saved first, and this join goes on; coming back from anywhere else (a
       fresh launch starts in town) waits until it has gone -- or the join
       would carry the player out of the fight it was left in. */
    /* v2.3.4432: ...and a second login while the old socket is still OPEN
       (a second tab, a quick relaunch) is that same leave.  The eviction
       below skipped the close, so the linger never ran and this join built
       the body afresh where the new phone said -- a fresh page says town:
       the loser of a No man's land fight relaunched and walked off with the
       bag the winner had earned (state-machine sweep V3, S2-1).  So when the
       old session passes the linger's OWN test (_lingerWouldStay), it gets
       the real close now -- its body stays, as any leaver's -- and this join
       is judged as a return to it, just below: from where the body stands
       it resumes (a blip), from anywhere else it waits (`linger_wait`,
       4010).  The old phone hears what it always heard ("superseded").
       Outside a fight nothing changes.  `takeoverlinger: false` (or
       `linger: false`) in the live flags: the takeover as before. */
    /* v2.3.4455: ...unless this phone can be placed (`tb: 1`): then the
       join keeps the LIVE body -- its place, health, fight lock and bag --
       and tells the phone where it stands (bodytake.js; the owner: "So yes
       do the take over body message").  Nothing is rebuilt, judged or saved
       over below; the old socket is superseded as any takeover's. */
    let _body = null;
    if (msg.id && this._lingerWouldStay && !this._takeoverLingerOff()) {
      for (const [oldWs, oldS] of this.sessions) {
        if (oldWs === ws || oldS.id !== msg.id) continue;
        if (this._bodyTakeWants(msg, oldS, Date.now())) { _body = this.playerState[msg.id]; break; }
        if (!this._lingerWouldStay(oldS, Date.now())) continue;
        await this._playerLeaves(oldWs, 'takeoverFight');   /* v2.3.4830: the session door (leave.js) */
        try { oldWs.close(1000, 'superseded by reconnect'); } catch {}
        break;
      }
    }
    if (!_body && msg.id) _body = this._bodyTakeLingering(msg, Date.now());   /* v2.3.4455: ...or a lingering one (bodytake.js) */
    if (!_body && msg.id && this._lingerOnJoin) {
      const _lw = await this._lingerOnJoin(msg.id, msg.data, Date.now());
      if (_lw && typeof _lw === 'object' && _lw.wait > 0) {
        try { this._send(ws, { type: 'linger_wait', payload: { ms: Math.ceil(_lw.wait) } }); } catch {}
        try { ws.close(LINGER.CLOSE_CODE, 'linger'); } catch {}
        this._playerLeaves(ws, 'refused');   /* v2.3.4830: the session door (leave.js) */
        return;
      }
    }
    // v2.3.702: EVICT any lingering session with the same player id.
    // A reconnect (worker-deploy bounce, iOS tab suspend/resume)
    // re-joins with the same stable passphrase id while the old
    // socket can sit in this.sessions until TCP close or the 2-min
    // AFK sweep.  _wsBySessionId returned the FIRST match -- the
    // corpse -- so every direct-to-player send (lifesteal_credit,
    // combat_credit, harvest_credit, and the synchronous post-heal
    // player_state push) black-holed for up to two minutes.  This
    // is the thrice-recurring "lifesteal broke client-side /
    // missing id" incident (v2.3.462, v2.3.25x, v2.3.701).
    if (msg.id) {
      for (const [oldWs, oldS] of this.sessions) {
        if (oldS.id === msg.id && oldWs !== ws) {
          /* v2.3.3174 / v2.3.4377: the bot summary and the record's unsaved
             part, as a close writes them -- and ONLY those: the linger, the
             duel's away clock and the trade's cancel are not run on a
             takeover (an owner's decision; a trade must survive a phone's
             reconnect).  v2.3.4830: through the session door's `takeover`
             row (leave.js), where the reasons are kept. */
          await this._playerLeaves(oldWs, 'takeover', { kept: !!_body });
          try { oldWs.close(1000, 'superseded by reconnect'); } catch {}
        }
      }
    }
    session.id = msg.id;
    this._wsByIdCache = null;   /* v2.3.7183: session acquired an id; refresh O(1) index */
    session.phase = 'joined';   /* v2.3.4830: the session's life (leave.js) */
    /* v2.3.6480: the actor is made below, once the record is loaded (v2.3.6481) */
    /* v2.3.1970: see sanitizeDisplayName above -- this is the copy the
       state_sync nameplate and the hiscores row are built from. */
    session.name = sanitizeDisplayName(msg.name);
    /* v2.3.1627: sanitize ONCE, here, and use the clean copy for both
       consumers.  session.data must be the filtered object too, not
       just the playerState spread below: getAllPlayerData() (index.js)
       spreads `...s.data` LAST over playerState, so a field left in
       session.data would still override authoritative values in the
       state_sync every joiner receives -- the same three-consumer shape
       the v2.3.1465 `track` comment documents. */
    const cleanJoinData = this._sanitizeJoinData(msg.data);
    /* ═══ v2.3.1814: THE CHARACTER RECORD — NAME AND LOOK ARE PERMANENT ═══
       Owner: "character selections in terms of names and traits picked
       during login should be permanent.  When you load a character using the
       key it should just bring you into the game."

       Until now a character's appearance lived only in the CLIENT's trait
       catalogs and was re-sent on every join.  Two things followed from
       that, both of which the owner is asking to end: the look was reset by
       a reload (which is why the creator ran every single time), and it was
       never yours in any durable sense — the key restored your progress and
       left your face behind on the old device.

       So the look is stored server-side against the identity, exactly like
       `auth:`, and with the same first-write-wins posture:
         - a stored record WINS over whatever the client sends, which is
           what "permanent" has to mean on an authoritative server.  A hand-
           edited join payload cannot restyle a character.
         - no record yet means this join is the character's creation, and
           what it carries is locked in.
       Both branches go through the SAME allowlisted copy the wire already
       produces, so nothing new is trusted.

       Guests (no phrase, no bp_ id) are skipped: they are throwaways by
       definition and have nothing to make permanent. */
    /* v2.3.5730 (ACC-2, `joinguard`): ...and a guest's join (no key, no
       record of one) makes none, whatever its id */
    const _charId = (typeof msg.id === 'string' && msg.id.indexOf('bp_') === 0
      && !(_keyOut.guest === true && this._joinGuardOn())) ? msg.id : null;
    if (_charId) {
      session.char = await this._loadOrCreateCharacter(_charId, cleanJoinData);
      if (session.char) {
        /* Stored look wins.  Applied onto the sanitized copy so every
           downstream reader — playerState, peer broadcast, state_sync —
           sees one consistent character with no second code path. */
        const _lookOn = this._lookJoinOn();   /* v2.3.5733: a stored colour or avatar held to its form too */
        for (const k of JOIN_COSMETIC_KEYS) {
          if (session.char.look[k] !== undefined && !(_lookOn && lookJoinBad(k, session.char.look[k]))) cleanJoinData[k] = session.char.look[k];
        }
        /* v2.3.2690: ...and the record's ABSENCE wins too -- a look key it
           does not have is blank, whatever this device says (RECORD_LOOK_KEYS). */
        this._stampRecordLook(session, cleanJoinData);
        if (session.char.name) {
          cleanJoinData.name = session.char.name;
          /* v2.3.1970: and the SESSION name follows the record too.  The
             stored name already won for the nameplate (getAllPlayerData
             spreads `...s.data` last), but session.name is a separate
             copy and _reportToLeaderboard prefers it -- so a hand-edited
             join could stand on the board under one name while its
             nameplate showed the permanent one.  "Names are permanent"
             (v2.3.1814, owner directive) has to mean everywhere the name
             is published, not just the one reader that happened to be
             ordered correctly. */
          session.name = sanitizeDisplayName(session.char.name);
        }
      }
    }
    /* v2.3.4455: a kept body is where it stands, whatever this phone said:
       peers read the place from session.data (getAllPlayerData spreads it
       last) and from player_join */
    /* v2.3.5622 (the sitting 19 review, HIGH): a session with no character
       record -- a guest or a keyless id, or a join whose data names nobody --
       took its name as the join sent it (sanitizeDisplayName keeps a
       direction override and a zero-width space), and every peer, room chat
       and the board read it.  Held to the rule, both copies (tidied: what
       the rule refuses taken out, so "Bro<line break>killer" is "Bro
       killer"; a staff name stays out), or 'Anon'. */
    if (!(session.char && session.char.name) && this._nameRulesOn && this._nameRulesOn()) {
      session.name = tidyCharName(msg.name) || 'Anon';
      if (typeof cleanJoinData.name === 'string') cleanJoinData.name = tidyCharName(cleanJoinData.name) || session.name;
    }
    if (_body) { cleanJoinData.x = _body.x; cleanJoinData.y = _body.y; cleanJoinData.z = _body.z; cleanJoinData.d = _body.d; }
    session.data = cleanJoinData;
    // Protocol v2 opt-in.  v2 sessions get delta player_state emits,
    // per-entity monster/node tick deltas, and the merged zone_state
    // message on zone change.  Anything else (older clients) stays
    // on v1 full payloads.
    session.protocolVersion = msg.protocolVersion === 2 ? 2 : 1;
    /* v2.3.3250: presence v2 (presence2.js) -- this phone can do without far
       players while its world map is shut; a reconnect starts with it shut */
    session.pres2 = msg.pres === 2 && session.protocolVersion === 2;
    /* v2.3.3315: the Wheel sizes this phone draws (wheeltables.js _wheelInStep) */
    session.wheelSizes = cleanWheelSizes(msg.ws);
    /* v2.3.4012: this phone can show a mystery piece waiting in the bag
       (revealbag.js): only then does a pickup keep its grade unrevealed */
    session.revealBag = msg.rb === 1;
    /* v2.3.4520: this phone tries the free-swing trial with its sword (`fs: 1`;
       2 with the full-swing bonus): freeswing.js, read on every swing with the
       switch, so `freeswing: false` takes it back at once */
    session.freeSwing = (msg.fs === 1 || msg.fs === 2) ? msg.fs : 0;
    let _revealJoin = [];   /* v2.3.4012: the reveals this join opens, sent after player_state */
    session._mapWatchUntil = 0; session._mapWatchFresh = false; session._onlineAt = 0;
    /* v2.3.3276: and can take a snapshot of just the players around it, with
       a far player's look sent when they come around it (nearjoin.js) */
    session.nearJoin = this._nearJoinFor ? this._nearJoinFor(session, msg) : false;
    session._looks = null; session._snapSeq = 0; session._nearArrive = false;
    /* v2.3.3318: and can come into the Wheel with only the monsters around it,
       the rest sent whole as they come into reach (wheelnear.js) */
    session.wheelNear = this._wheelNearFor(session, msg);
    session._wheelWhole = null; session._wheelSeen = null;
    session.lastPlayerStateSent = {};
    session._stateWholeAt = 0;   /* v2.3.7191: nothing told yet, so no regen flush by the pools alone before the first whole send (persistence.js PS_FLUSH) */
    session._sheetSent = null;   /* v2.3.6925: a join sends your own ATK, DEF and ELO again (sheet.js) */
    // v2.3.1178: mint this session's HTTP economy-endpoint token
    // (delivered in state_sync below; validated by _httpAuthCheck --
    // see httpauth.js).  After the eviction loop above so exactly one
    // live token exists per player id.
    this._httpAuthMint(session, msg);
    /* v2.3.3430: is this character in test mode (testmode.js)?  One storage
       read (rule 9: the gate stays closed), before the place below is judged
       -- test mode is one of the things that skips it. */
    const _testMode = await this._testModeRead(msg.id);
    /* v2.3.3327: a session this join takes over (the eviction above) still
       has its state here: where it had them is what this join is judged
       from (lastplace.js) */
    const _livePlace = this.playerState[msg.id] ? this._placeOf(this.playerState[msg.id], Date.now()) : null;
    if (_body) this.playerState[msg.id] = _body;   /* v2.3.4455: the body kept as it is */
    else this.playerState[msg.id] = {
      x: 0, y: 0, d: 'down', z: 'town', vx: 0, vy: 0,
      dodging: false, blocking: false, dead: false, disconnected: false,
      /* v2.3.1627: the ALLOWLISTED copy, never the raw wire blob. */
      ...cleanJoinData
    };
    /* memory only, never the wire's (cleanJoinData is an allowlist, and this
       is set after it) and never the rpg blob's (rule 1) */
    this.playerState[msg.id]._testMode = _testMode;
    /* v2.3.4371: a rejoin into another zone from the duel's foe keeps the
       away clock running (duel.js _duelZoneMoved; _duelOnRejoin below) */
    this._duelZoneMoved(msg.id);
    /* v2.3.3315: and the Wheel sizes its phone draws (wheeltables.js _wheelInStep) */
    this.playerState[msg.id]._wheelSizes = session.wheelSizes;
    /* ═══ v2.3.3327: A RECONNECT STARTS WHERE THE SERVER LAST HAD YOU ═══
       The place this join names is judged from where the worker last had
       the player -- the session taken over, or the one that left -- at the
       fastest an honest phone goes while nothing is heard from it, and
       followed past that, never refused; and the first move after it is
       judged from where it puts them (lastplace.js). */
    this._placeOnJoin(msg.id, this.playerState[msg.id], _livePlace, Date.now(),
      !_body && typeof cleanJoinData.x === 'number' && typeof cleanJoinData.y === 'number');
    if (!_body) this.stateHistory[msg.id] = [];
    // v2.3.1146: capture join.device (sent by clients since v2.3.694,
    // never read until now) + hydrate the durable anti-bot summary so
    // reconnect-cycling resets neither the hour caps nor the replay
    // ring.  Await is input-gate-safe (rule 9).
    await this._botfpOnJoin(session, msg);
    session.device = cleanDevice(msg.device);   /* v2.3.4295: the account the login wheel counts (loginspin.js) */
    await this._ownerDeviceNote(session);   /* v2.3.5627: the owner's own devices, kept (silence.js; a freeze never holds one) */
    this._sigOnJoin(session);   /* v2.3.3731: the network, and a first judgement (botsig.js) */
    /* Load (or bootstrap) the player's server-authoritative
       coins + inventory.  Stored entry wins; if there's no
       record yet, the character is NEW and starts from the
       server's own defaults (v2.3.3138, below), persisted so
       every later connect uses the stored value.
       v2.3.4455: not for a kept body -- it IS the live record (bodytake.js) */
    /* ═══ v2.3.6481: THE SITTING'S CARD (sitting.js; card WHO PR 2) ═══
       Opened or carried on once the record is the live one, before the
       join's own save (no put of its own): a card touched inside the gap
       goes on with its stint, an older one -- cut by a deploy, a crash, a
       walk away -- is closed at its last saved moment.  A record whose
       `_econ` is a NEWER shape is left whole (null: the actor takes a stint
       of its own); `sitting: false` opens nothing. */
    let _sitStint = null;
    const _sitJoin = (ps) => {
      sitForget(this, ps);   /* v2.3.6481 (sitting 59): a card this join does not take counts nothing (sitting.js) */
      if (!ps || typeof ps !== 'object' || sitOff(this)) return null;
      if (!ps._econ || typeof ps._econ !== 'object') ps._econ = econClean(ps._econ);
      if (ps._econ.v !== ECON.V) return null;
      return sitOpen(this, ps, session, Date.now(), (t) => stintNext(this, t));
    };
    if (!_body) {
      /* ═══ v2.3.3138: A FAILED READ IS NOT A NEW CHARACTER ═══
         _loadRpg answered null for a read that threw as well as for no
         record, and this join took both as a brand-new character and SAVED
         the bootstrap over the real record.  Harmless-ish while the
         bootstrap copied the client's own claims; with a new character now
         starting from nothing (below), it would wipe a real one.  So a read
         that fails ends the join instead: the socket closes and the
         client's reconnect asks again.
         v2.3.3303: ...and so does a character a NEWER worker saved, on a
         rolled-back one (persistence.js _loadRpg, err.code 'newer'): the
         phone keeps asking until the newer worker is back. */
      let stored;
      try {
        stored = await this._loadRpg(msg.id, { throwOnError: true });
      } catch (e) {
        console.error('[join] could not read rpg:' + msg.id, e && e.message);
        /* v2.3.3327: the place this join was judged to: the retry is judged
           from it, as from any leave (lastplace.js) */
        this._placeRemember(msg.id, this.playerState[msg.id], Date.now());
        delete this.playerState[msg.id];
        delete this.stateHistory[msg.id];
        try { ws.close(1011, 'try again'); } catch (_e) { /* already gone */ }
        /* ...and the player LEAVES now, the AFK sweep's way (tick.js,
           v2.3.1621).  This join may already have replaced a live session
           of the same player -- the eviction above skips webSocketClose on
           purpose -- so this session is the one whose close runs the
           leaving: duel and party grace, player_leave, the botstat flush.
           Left to the runtime it lingered: webSocketClose fires only on a
           finished TCP close, and until then the room counted it and a
           joiner drew it (the review saw both).  Idempotent if the runtime
           fires it later: the session is gone by then. */
        await this._playerLeaves(ws, 'joinFailed');   /* v2.3.4830: the session door (leave.js) */
        return;
      }
      /* v2.3.4902: a record at 0 health may be a death still in its five
         seconds: its note (life.js _lifeNoteRead) is read only then -- an
         ordinary join reads nothing more.  A storage read: the input gate
         stays shut through it. */
      const _lifeLeft = await this._lifeNoteRead(msg.id, stored, Date.now());
      /* v2.3.5610: a FRESH guest (no key, no record of any kind): its join
         writes none of its rows (guestlazy.js; index.js clears the mark) */
      if (this._guestQuietEnd) this._guestQuietEnd(msg.id);   /* v2.3.5708: quiet is this join's to decide (a keyed join of the id never is); through the end, which gives the board's clock back */
      if (_keyOut.guest === true && !stored) await this._guestLazyCheck(msg.id);
      /* ═══ v2.3.3138: A NEW CHARACTER STARTS FROM THE SERVER'S DEFAULTS ═══
         Owner, on the farm's review: "Yes fix all of your recommended
         fixes.  Game is still a demo."  The first-join bootstrap below used
         to take the character from the join payload, capped: 2,000 coins,
         level 1,000, 100 item keys of 50 each WHATEVER their names, and the
         life skills wholesale -- uncapped.  A throwaway identity (free:
         rule 21) could claim level 150 in every skill and collect the whole
         guild ladder, ~50,600 coins, tradeable to a main; or claim 100 made-
         up keys Diego prices by substring ('bar_00' is a bar) and sell them
         for ~392,000 (both proved on main by the review).  The caps were
         there for "migrated single-player characters", and there are none:
         every character has begun at level 1 since v2.3.1676/v2.3.3041.

         So when there is NO record, every `rpg*` field -- all of the
         payload's claims to progress, and nothing else is named so -- is
         dropped here, before anything below reads it: from the raw message
         (the explicit ingest and every adoption read it), and from the
         allowlisted copy already spread onto the session and playerState.
         Each read below then finds nothing and lands on the default, which
         is the client's own new character (gameSystems.js createDefaultRpg /
         createDefaultLifeSkills; mirror-audit pins the two that are not
         zero or empty: NEW_CHARACTER_COINS and freshLifeSkills).  Where you
         stand, your name and your look are not rpg* and are untouched.  A
         character on file is untouched too. */
      if (!stored) {
        msg.data = _withoutRpgClaims(msg.data);
        for (const _k of Object.keys(session.data || {})) if (JOIN_RPG_PREFIX_RE.test(_k)) delete session.data[_k];
        for (const _k of Object.keys(this.playerState[msg.id] || {})) if (JOIN_RPG_PREFIX_RE.test(_k)) delete this.playerState[msg.id][_k];
      }
      /* ═══ v2.3.2534: WARM THE PROVENANCE LEDGER FIRST ═══
         `gear_prov:<playerId>` is one bounded storage GET (never a prefix
         list -- rule 9), and it has to land BEFORE any gear is resolved
         below, worn slots included.  A cold ledger resolves every piece as
         `legacy`, which would mark a genuinely minted wardrobe unsellable
         for the whole session and -- worse -- persist that reading on the
         next save.  So it is loaded here, at the top of the gear block,
         rather than beside the stash adoption that first needs it. */
      await this._gearProvLoadOnJoin(msg.id);
      // v2.3.1148: lazy daily snapshot of the PRE-join blob (the
      // state the player last logged out with) -- the rollback
      // parachute that never existed.  Throttled to one per ~20h
      // inside; never blocks the join (see admin.js).
      if (stored) await this._rpgSnapshotMaybe(msg.id, stored);
      /* v2.3.1576: restore a still-fresh Hemi Bro ownership link so a
         reconnect does not re-prompt the wallet.  Never re-checks the chain
         here — join is latency-sensitive and must not wait on an RPC; a link
         past RECHECK_MS is simply dropped and the player re-verifies when
         they next want the badge (broverify.js). */
      try { await this._restoreBroLink(msg.id); } catch { /* badge is cosmetic — never block a join */ }
      if (stored) {
        /* v2.3.5084: the character's running minted and burned (rule 1's second
           exception) come back with it, BEFORE any door runs: the doors count
           into it, and a blank here would be written over the stored counts
           (grand plan card E PR 5; the owner's yes of 2026-11-14) */
        this.playerState[msg.id]._econ = econClean(stored._econ);
        this._goldSet(this.playerState[msg.id], stored.coins || 0, 'join_stored'); /* v2.3.4670: the gold door */
        this.playerState[msg.id].inventory = stored.inventory || {};
        this.playerState[msg.id].lifeSkills = stored.lifeSkills || {};
        healLifeSkillLevels(this.playerState[msg.id]);   /* v2.3.3041: a stored level 0 reads 1 (migrations.js) */
        xpSet(this.playerState[msg.id], 'level', stored.level || 1, 'join_level');   /* v2.3.5289: the experience door */
        xpSet(this.playerState[msg.id], 'xp', stored.xp || 0, 'join_xp');
        pointsSet(this.playerState[msg.id], stored.unspentT2 || 0, 'join_stored_t2');   /* v2.3.5283: the skill points' door */
        pointsSet(this.playerState[msg.id], stored.buildPointsThisLvl || 0, 'join_stored_bp');
        this._hpSet(this.playerState[msg.id], typeof stored.hp === 'number' ? stored.hp : 100, 'join_stored'); /* v2.3.4820: the life door */
        this.playerState[msg.id].maxHp = typeof stored.maxHp === 'number' ? stored.maxHp : 100;
        this.playerState[msg.id].stamina = typeof stored.stamina === 'number' ? stored.stamina : 100;
        this.playerState[msg.id].maxStamina = typeof stored.maxStamina === 'number' ? stored.maxStamina : 100;
        this.playerState[msg.id].mana = typeof stored.mana === 'number' ? stored.mana : 100;
        this.playerState[msg.id].maxMana = typeof stored.maxMana === 'number' ? stored.maxMana : 100;
        this.playerState[msg.id]._buffs = (stored._buffs && typeof stored._buffs === 'object') ? { ...stored._buffs } : {};
        // Equipment from stored.  v2.3.1104: weapon blobs are
        // re-sanitized on load too -- records persisted before the
        // bootstrap clamp existed may carry forged tierMult values;
        // this heals them on the next reconnect.  Stash truncated
        // to cap.
        this.playerState[msg.id].weapon = this._sanitizeWeapon(stored.weapon);
        this.playerState[msg.id].rangedWeapon = this._sanitizeWeapon(stored.rangedWeapon);
        this.playerState[msg.id].staffWeapon = this._sanitizeWeapon(stored.staffWeapon);
        this.playerState[msg.id].activeSlot = stored.activeSlot || 'melee';
        // v2.3.249: Leather Armor removed from the game.
        // v2.3.1152: the every-load strip moved to migration v2
        // (migrations.js) -- `stored` arrived here through _loadRpg,
        // so it is already migrated.  The bootstrap branch below
        // KEEPS its strip (client payloads are unmigrated writers).
        /* v2.3.2534: the four worn slots are resolved against the
           provenance ledger on the way in (gearprov.js).  A stored piece
           carrying a gid we minted is REBUILT from the ledger's own copy;
           anything else keeps its fields and is marked `prov: 'legacy'`.
           Even the stored blob goes through it, for the same reason the
           amulet line below has always re-whitelisted a stored amulet: a
           record written before this version, or by a path that has since
           been closed, heals on the next reconnect rather than being
           trusted because it happens to be ours (v2.3.1104 posture). */
        this.playerState[msg.id].armor = this._gearProvResolve(msg.id, 'armor', stored.armor || null, null, true);
        /* v2.3.1679: the legs piece restores alongside the chest one.  Absent
           on every pre-v2.3.1679 record, which is correct — nobody had one. */
        this.playerState[msg.id].legsArmor = this._gearProvResolve(msg.id, 'legsArmor', stored.legsArmor || null, null, true);
        this.playerState[msg.id].shield = this._gearProvResolve(msg.id, 'shield', stored.shield || null, null, true);
        // v2.3.1180: amulet gem/tier feed the authoritative damage roll
        // (_computeAttackDamage) -- whitelist even the stored blob, so a
        // pre-slice forged amulet heals on this reconnect (gear.js).
        this.playerState[msg.id].amulet = this._gearProvResolve(msg.id, 'amulet', stored.amulet, (a) => this._sanitizeAmulet(a), true);
        stashSet(this.playerState[msg.id], 'weaponStash', this._sanitizeWeaponList(stored.weaponStash), 'join_stored');
        weaponIdsAll(this.playerState[msg.id]);   /* v2.3.5282: every weapon in hand and bag its own id, none shared */
        // v2.3.1192 (amulet forge): gold nugget/bar ledger.  Stored
        // wins; a record that predates the server ledger falls back to
        // the join payload ONCE (clamped -- the v2.3.1021 weaponSkills
        // capture posture) so legit legacy hoards migrate instead of
        // zeroing.  After that first save the typeof check always hits
        // the stored branch and the claim is ignored forever.
        this.playerState[msg.id].goldNuggets = (typeof stored.goldNuggets === 'number')
          ? Math.max(0, Math.floor(stored.goldNuggets))
          : this._amuletClampNuggets(msg.data && msg.data.rpgGoldNuggets);
        this.playerState[msg.id].goldBars = (typeof stored.goldBars === 'number')
          ? Math.max(0, Math.floor(stored.goldBars))
          : this._amuletClampBars(msg.data && msg.data.rpgGoldBars);
        /* v2.3.5284: the quest door (queststate.js), each map the caller's own copy as before */
        questLoad(this.playerState[msg.id], {
          _quests: (stored._quests && typeof stored._quests === 'object') ? { ...stored._quests } : {},
          _questFlags: (stored._questFlags && typeof stored._questFlags === 'object') ? { ...stored._questFlags } : {},
          _questKills: (stored._questKills && typeof stored._questKills === 'object') ? { ...stored._questKills } : {},
        }, 'join_stored');
        this.playerState[msg.id].achievementPoints = stored.achievementPoints || 0;
        /* v2.3.1664: server-verified kills.  MUST be restored here or a
           reconnect resets the counter to 0 and the next on-chain
           attestation would report fewer kills than the last one — which
           the contract's monotonic guard rejects, silently costing gas. */
        this.playerState[msg.id].svKills = Math.max(0, Math.floor(stored.svKills || 0));
        // Restore the perfect-claim history so the rate-limit
        // window survives reconnects.  Stale entries (>60s old)
        // get pruned on the next _ratedHarvestAccuracy call.
        this.playerState[msg.id]._perfectHistory = Array.isArray(stored._perfectHistory) ? stored._perfectHistory : [];
        this.playerState[msg.id]._cookHistory = Array.isArray(stored._cookHistory) ? stored._cookHistory : [];
        // v2.3.1021: weapon/defense skill track.  These were never
        // persisted before this slice, so an existing player's stored
        // record has none -- fall back to the join payload (their current
        // localStorage copy) the first time, so the migration CAPTURES
        // their trained levels instead of zeroing them.  Once stored, the
        // stored copy wins on every later reconnect.
        const _md = msg.data || {};
        this.playerState[msg.id].weaponSkills = (stored.weaponSkills && Object.keys(stored.weaponSkills).length)
          ? this._sanitizeWeaponSkills(stored.weaponSkills) : this._sanitizeWeaponSkills(_md.rpgWeaponSkills);
        this.playerState[msg.id].weaponUnspent = (stored.weaponUnspent && Object.keys(stored.weaponUnspent).length)
          ? this._sanitizeWeaponUnspent(stored.weaponUnspent) : this._sanitizeWeaponUnspent(_md.rpgWeaponUnspent);
        this.playerState[msg.id].weaponSpecs = (stored.weaponSpecs && Object.keys(stored.weaponSpecs).length)
          ? this._sanitizeWeaponSpecs(stored.weaponSpecs) : this._sanitizeWeaponSpecs(_md.rpgWeaponSpecs);
        this.playerState[msg.id].defenseSkill = (stored.defenseSkill && typeof stored.defenseSkill === 'object')
          ? this._sanitizeDefenseSkill(stored.defenseSkill) : this._sanitizeDefenseSkill(_md.rpgDefenseSkill);
        this.playerState[msg.id].defenseUnspent = (typeof stored.defenseUnspent === 'number')
          ? Math.max(0, Math.min(999, Math.floor(stored.defenseUnspent)))
          : Math.max(0, Math.min(999, Math.floor(Number(_md.rpgDefenseUnspent) || 0)));
        this.playerState[msg.id].defenseSpec = (stored.defenseSpec && Object.keys(stored.defenseSpec).length)
          ? this._sanitizeDefenseSpec(stored.defenseSpec) : this._sanitizeDefenseSpec(_md.rpgDefenseSpec);
      } else {
        // First-connect bootstrap caps.  Stored values (the
        // branch above) win on reconnect; this branch only runs
        // when a player has no DO storage entry yet.  Cheaters
        // who localStorage-tamper before their first ever connect
        // would otherwise inject huge values that then persist
        // forever.  Cap each field at "reasonable migrated SP
        // character" thresholds; legit new players are unaffected
        // (their values are tiny), legit veteran SP players see
        // some progression capped (acceptable trade — the user
        // can raise these caps if they hear complaints).
        // v2.3.910: combat level is now the sum of the build-skill levels
        // (up to 500), so the first-connect cap rises to match.  The level
        // is re-derived from the stat sum on the next stats_update anyway.
        // v2.3.1342: level = T2 points placed, cap 1000 (owner directive
        // 2026-07-16); still re-derived by _recomputeMaxes regardless of
        // what the bootstrap payload claims.
        const BOOTSTRAP_LEVEL_CAP = 1000;
        const BOOTSTRAP_XP_CAP = 50000;
        const BOOTSTRAP_UT2_CAP = 75;
        const BOOTSTRAP_COINS_CAP = 2000;
        const BOOTSTRAP_INV_PER_ITEM_CAP = 50;
        const BOOTSTRAP_INV_KEY_COUNT_CAP = 100;

        const _rawInv = (msg.data && msg.data.rpgInventory && typeof msg.data.rpgInventory === 'object') ? msg.data.rpgInventory : {};
        const _cappedInv = {};
        let _kc = 0;
        for (const [k, v] of Object.entries(_rawInv)) {
          if (_kc >= BOOTSTRAP_INV_KEY_COUNT_CAP) break;
          const n = Number(v);
          if (!Number.isFinite(n) || n <= 0) continue;
          _cappedInv[k] = Math.min(BOOTSTRAP_INV_PER_ITEM_CAP, Math.floor(n));
          _kc++;
        }

        /* v2.3.3138: no claim reaches here any more (the rpg* fields were
           dropped above), so these land on the client's own new character:
           NEW_CHARACTER_COINS and the default life skills, the rest zero or
           empty.  The caps stay as the second line. */
        this._goldSet(this.playerState[msg.id], Math.max(0, Math.min(BOOTSTRAP_COINS_CAP,
          (msg.data && typeof msg.data.rpgCoins === 'number') ? Math.floor(msg.data.rpgCoins) : NEW_CHARACTER_COINS)), 'join_new'); /* v2.3.4670: the gold door */
        this.playerState[msg.id].inventory = _cappedInv;
        this.playerState[msg.id].lifeSkills = (msg.data && msg.data.rpgLifeSkills && typeof msg.data.rpgLifeSkills === 'object') ? { ...msg.data.rpgLifeSkills } : freshLifeSkills();
        // v2.3.5097: only a character created here has known shard history.
        // Never infer eligibility from an empty bag on an older save.
        this.playerState[msg.id].lifeSkills.shardLesson = 'waiting';
        // v2.3.1152: boundary heal.  Migration v1 fixes STORED
        // blobs once, but a pre-v2.3.769 client can hand us a
        // freshly re-corrupted lifeSkills payload right here --
        // without this, the corruption gets saved into a blob
        // that is already stamped past migration v1 and never
        // heals.  healLifeSkills mutates in place; cheap no-op
        // on clean payloads.
        healLifeSkills(this.playerState[msg.id]);
        healLifeSkillLevels(this.playerState[msg.id]);   /* v2.3.3041 */
        /* v2.3.3120: never pets, and never a Trapping level, from the browser
           (trapping.js trapBootstrapGuard): the level decides what can be
           caught, and pets will trade.  v2.3.3138 (#830) stopped this whole
           bootstrap trusting the browser -- a first join's skills are
           freshLifeSkills() -- and this stays as the second line for those
           two. */
        trapBootstrapGuard(this.playerState[msg.id]);
        xpSet(this.playerState[msg.id], 'level', Math.max(1, Math.min(BOOTSTRAP_LEVEL_CAP,
          (msg.data && typeof msg.data.rpgLevel === 'number') ? Math.floor(msg.data.rpgLevel) : 1)), 'join_new_level');   /* v2.3.5289: the experience door */
        xpSet(this.playerState[msg.id], 'xp', Math.max(0, Math.min(BOOTSTRAP_XP_CAP,
          (msg.data && typeof msg.data.rpgXp === 'number') ? Math.floor(msg.data.rpgXp) : 0)), 'join_new_xp');
        pointsSet(this.playerState[msg.id], Math.max(0, Math.min(BOOTSTRAP_UT2_CAP,
          (msg.data && typeof msg.data.rpgUnspentT2 === 'number') ? Math.floor(msg.data.rpgUnspentT2) : 0)), 'join_new_t2');   /* v2.3.5283: the skill points' door */
        // build_point_earned dispatches own up to 4 in a flurry on
        // a multi-stat-threshold crossing -- cap at 4 on bootstrap
        // so a cheater can't seed a huge BP carry-over.
        pointsSet(this.playerState[msg.id], Math.max(0, Math.min(4,
          (msg.data && typeof msg.data.rpgBuildPointsThisLvl === 'number') ? Math.floor(msg.data.rpgBuildPointsThisLvl) : 0)), 'join_new_bp');   /* v2.3.5283: the skill points' door */
        this._hpSet(this.playerState[msg.id], (msg.data && typeof msg.data.rpgHp === 'number') ? msg.data.rpgHp : 100, 'join_new');
        this.playerState[msg.id].maxHp = (msg.data && typeof msg.data.rpgMaxHp === 'number') ? msg.data.rpgMaxHp : 100;
        this.playerState[msg.id].stamina = (msg.data && typeof msg.data.rpgStamina === 'number') ? msg.data.rpgStamina : 100;
        this.playerState[msg.id].maxStamina = (msg.data && typeof msg.data.rpgMaxStamina === 'number') ? msg.data.rpgMaxStamina : 100;
        this.playerState[msg.id].mana = (msg.data && typeof msg.data.rpgMana === 'number') ? msg.data.rpgMana : 100;
        this.playerState[msg.id].maxMana = (msg.data && typeof msg.data.rpgMaxMana === 'number') ? msg.data.rpgMaxMana : 100;
        this.playerState[msg.id]._buffs = {};
        // Equipment bootstrap.  v2.3.1104: weapon blobs are now
        // SANITIZED on entry (tierMult clamped to the legit forge
        // range) because server-computed damage (v2.3.912) and
        // sell value both multiply by tierMult -- the old "opaque
        // blobs are harmless" posture stopped being true.
        // Stash truncated to cap to prevent join-time inflation.
        // v2.3.1131: strict=true -- client-supplied blobs are
        // STRIPPED of quality/hardness/temper (they multiply the
        // anti-cheat damage ceiling; a forged godly would raise
        // its own cap).  Stored-blob loads keep the default clamp.
        this.playerState[msg.id].weapon = this._sanitizeWeapon(msg.data && msg.data.rpgWeapon, true);
        this.playerState[msg.id].rangedWeapon = this._sanitizeWeapon(msg.data && msg.data.rpgRangedWeapon, true);
        this.playerState[msg.id].staffWeapon = this._sanitizeWeapon(msg.data && msg.data.rpgStaffWeapon, true);
        this.playerState[msg.id].activeSlot = (msg.data && typeof msg.data.rpgActiveSlot === 'string') ? msg.data.rpgActiveSlot : 'melee';
        // v2.3.249: drop leather armor from the first-connect bootstrap too.
        /* ═══ v2.3.2534: THE BOOTSTRAP IS A CLAIM, NOT A MINT ═══
           This branch takes the worn gear a brand-new record asserts.  It
           is the widest client-trust surface in the game for gear and this
           version does NOT close it -- it labels it.  Every piece through
           here resolves against a ledger that, for a first connect, is
           empty, so every piece lands `prov: 'legacy'`: it works, it is
           worn, it protects, and the store will not list it.

           _gearProvResolve strips `gid` and `prov` from the claim before
           anything else reads it, so this path cannot be used to assert
           provenance -- which matters more here than anywhere, because a
           brand-new character is free to make. */
        {
          const _bootArmor = (msg.data && msg.data.rpgArmor && typeof msg.data.rpgArmor === 'object') ? msg.data.rpgArmor : null;
          this.playerState[msg.id].armor = (_bootArmor && _bootArmor.name === 'Leather Armor') ? null : this._gearProvResolve(msg.id, 'armor', _bootArmor, null);
        }
        /* No legs line here on purpose: the client has never sent an
           `rpgLegsArmor` seed (wsClient.js sends rpgArmor/rpgShield/rpgAmulet
           only), and adding one now would OPEN a client-trust surface in a
           change whose whole point is to close them.  A first-connect legs
           piece arrives the way it always has -- through stats_update once
           the player equips it (grids.js), where it is resolved and marked. */
        this.playerState[msg.id].shield = this._gearProvResolve(msg.id, 'shield', (msg.data && msg.data.rpgShield && typeof msg.data.rpgShield === 'object') ? msg.data.rpgShield : null, null);
        // v2.3.1180: whitelist the client-supplied amulet (gem/tier feed
        // the authoritative damage roll -- gear.js _sanitizeAmulet).
        this.playerState[msg.id].amulet = this._gearProvResolve(msg.id, 'amulet', msg.data && msg.data.rpgAmulet, (a) => this._sanitizeAmulet(a));
        // v2.3.1192 (amulet forge): first-connect capture of the
        // previously client-local nugget/bar ledger, clamped (amulet.js
        // bootstrap caps -- same rationale as BOOTSTRAP_COINS_CAP).
        this.playerState[msg.id].goldNuggets = this._amuletClampNuggets(msg.data && msg.data.rpgGoldNuggets);
        this.playerState[msg.id].goldBars = this._amuletClampBars(msg.data && msg.data.rpgGoldBars);
        stashSet(this.playerState[msg.id], 'weaponStash', this._sanitizeWeaponList(msg.data && msg.data.rpgWeaponStash, true), 'join_new');
        weaponIdsAll(this.playerState[msg.id]);   /* v2.3.5282: a new character's weapons, each its own id */
        // Quest state bootstrap (slice 17).  Trust shape but not
        // size -- a cheater could pass a 10000-entry _questKills
        // map to inflate storage.  Strip non-numeric values and
        // cap key count.
        const _qK = (msg.data && msg.data.rpgQuestKills && typeof msg.data.rpgQuestKills === 'object') ? msg.data.rpgQuestKills : {};
        const _qKclean = {};
        let _qKc = 0;
        for (const [k, v] of Object.entries(_qK)) {
          if (_qKc >= 50) break;
          const n = Number(v);
          if (Number.isFinite(n) && n >= 0) {
            _qKclean[k] = Math.min(99999, Math.floor(n));
            _qKc++;
          }
        }
        // Cap _quests + _questFlags key counts so a cheater
        // can't fill storage with a 100k-entry map at first
        // connect.  100 keys is well above the known
        // QUEST_CHAINS table size (25 quests) + a generous
        // buffer for flags + future expansion.
        const _capObjKeys = (src) => {
          const out = {};
          if (!src || typeof src !== 'object') return out;
          let n = 0;
          for (const [k, v] of Object.entries(src)) {
            if (n >= 100) break;
            out[k] = v;
            n++;
          }
          return out;
        };
        /* v2.3.5284: the quest door (queststate.js) */
        questLoad(this.playerState[msg.id], {
          _quests: _capObjKeys((msg.data && msg.data.rpgQuests) || null),
          _questFlags: _capObjKeys((msg.data && msg.data.rpgQuestFlags) || null),
          _questKills: _qKclean,
        }, 'join_new');
        this.playerState[msg.id].achievementPoints = Math.max(0, Math.min(99999,
          (msg.data && typeof msg.data.rpgAchievementPoints === 'number') ? Math.floor(msg.data.rpgAchievementPoints) : 0));
        this.playerState[msg.id]._perfectHistory = [];
        this.playerState[msg.id]._cookHistory = [];
        // v2.3.1021: weapon/defense skill track -- bootstrap from the join
        // payload on first connect (sanitized), then persisted below.
        {
          const _md = msg.data || {};
          this.playerState[msg.id].weaponSkills = this._sanitizeWeaponSkills(_md.rpgWeaponSkills);
          this.playerState[msg.id].weaponUnspent = this._sanitizeWeaponUnspent(_md.rpgWeaponUnspent);
          this.playerState[msg.id].weaponSpecs = this._sanitizeWeaponSpecs(_md.rpgWeaponSpecs);
          this.playerState[msg.id].defenseSkill = this._sanitizeDefenseSkill(_md.rpgDefenseSkill);
          this.playerState[msg.id].defenseUnspent = Math.max(0, Math.min(999, Math.floor(Number(_md.rpgDefenseUnspent) || 0)));
          this.playerState[msg.id].defenseSpec = this._sanitizeDefenseSpec(_md.rpgDefenseSpec);
        }
        /* v2.3.5610: a fresh guest's join saves no record (guestlazy.js) */
        if (!this._guestLazy(msg.id)) await this._saveRpg(msg.id, this.playerState[msg.id]);
      }
      // v2.3.1198 (gem income): adopt the previously client-local gem
      // economy.  Heals/clamps whatever gems map landed above (stored
      // blob, or the wholesale lifeSkills bootstrap capture -- which
      // used to ingest gems UNCLAMPED) and, when the stored record
      // predates the slice (no gemsCaptured stamp), max-merges the
      // client's claimed counts ONCE so legit mined+cut hoards migrate
      // instead of being deny-by-default'd at the amulet gem op
      // forever.  Stamp persists via the _saveRpg at the end of the
      // stats block below; stored wins on every later reconnect.
      this._gemsAdoptOnJoin(this.playerState[msg.id], stored,
        (msg.data && msg.data.rpgLifeSkills) || null);
      /* v2.3.2523 (gear stash): load the five server-held gear stashes
         and, for a record that predates the slice, adopt the client's
         local armour / legs / shield / cosmetic lists ONCE
         (gearstash.js).  Same seam and same reasons as the gems line
         above: stored wins on every reconnect, the claim is folded in
         by multiset union so a retry cannot duplicate a piece, and the
         stamp rides the _saveRpg at the end of the stats block below so
         data and stamp can never land apart.  Reads msg.data directly
         rather than the session copy -- these four seeds are ingest-only
         and never enter playerState (see _sanitizeJoinData). */
      /* v2.3.3058: No man's land's record first -- the skulls' time left,
         and the pieces this player forfeited there, which the adoption below
         must not take back from the client's claim (nomansland.js) */
      await this._nmlLoadOnJoin(msg.id, this.playerState[msg.id]);
      /* v2.3.3770: the locks this player is in, both ways (nomansland.js) */
      this._nmlLockOnJoin(msg.id);
      this._gearStashAdoptOnJoin(this.playerState[msg.id], stored, msg.data || null, msg.id);
      /* ═══ v2.3.2534: ONE MINT, ONE PIECE ═══
         Runs after the worn slots and all five lists are resolved, because
         it is the only pass that can see them together.  A `gid` may appear
         at most ONCE across a player's whole wardrobe: the first sighting
         (worn beats stashed) keeps its proof, and any later copy of the same
         id is DEMOTED to `legacy` -- kept, worn, usable, simply no longer
         provable.  Nothing is deleted, which is the difference between this
         and #643's reconciliation: that one guessed by name|base|tier that a
         stash entry was a stale duplicate and destroyed genuine spares.  An
         id is not a guess, and demotion is not destruction. */
      this._gearProvDedupe(this.playerState[msg.id]);
      // Session-only equipment-derived values.  Always read from join
      // — recomputed client-side on every recalcDerived.
      // v2.3.1306: upper-bound def at ingest too (2100 = the grids.js
      // stats_update defCap at level 100).  This path had NO cap, which
      // was harmless while def was inert (Phase 1) but became a live
      // PvP mitigation input at v2.3.1302 — the consumption-side
      // PVP_TUNING.DEF_CAP in combat.js is the real bound; this is
      // belt-and-braces so no unbounded number sits in playerState.
      this.playerState[msg.id].def = (msg.data && typeof msg.data.rpgDef === 'number') ? Math.max(0, Math.min(2100, msg.data.rpgDef)) : 0;
      /* v2.3.2372: ...and the two amulet regen mults get the SAME treatment,
         from the same argument one line up.  They had a floor and no ceiling,
         while grids.js's stats_update has clamped both to [0,100] since
         v2.3.1182 ("real amulets cap around 30% per tier; 100% is double, well
         above any realistic stack") -- so the whole bound was reachable simply
         by never sending stats_update and setting it once, on join.  That is
         not a theoretical gap: index.js's regen tick multiplies the stamina
         refill by (1 + amuletStaminaRegen/100) every 670 ms, so a large enough
         claim refills the WHOLE bar every tick and the pool stops being a rate
         limit at all.  It bought free dodges before v2.3.2361; with the lunge's
         damage leg landing it buys a sustained damage lane instead.  Same
         ceiling as the stats_update path on purpose -- two doors onto one field
         that disagree is how the ceiling gets forgotten.
         v2.3.2373: the ~0.4 lunges/s this comment used to quote for an honest
         bar was never measured.  Measured now, against a real GameRoom on a
         virtual clock: an honest fresh character sustains 0.600 lunges/s, and
         with amuletStaminaRegen at this clamped 100 AND endurance at its
         (also newly clamped) 1020, 3.367 lunges/s.  The clamp on this line was
         NOT what closed the lane -- see the measured table on LUNGE.cooldownMs
         in abilities.js for the two doors that actually did. */
      /* v2.3.3536: the regen tick no longer reads these claims
         (staminaregen.js works the amulet's bonus out from ps.amulet); they
         are taken in only so `amuletregen: false` can bring the old tick
         back mid-session.  Nothing reads amuletHpRegen at all. */
      this.playerState[msg.id].amuletHpRegen = (msg.data && typeof msg.data.rpgAmuletHpRegen === 'number') ? Math.max(0, Math.min(100, msg.data.rpgAmuletHpRegen)) : 0;
      this.playerState[msg.id].amuletStaminaRegen = (msg.data && typeof msg.data.rpgAmuletStaminaRegen === 'number') ? Math.max(0, Math.min(100, msg.data.rpgAmuletStaminaRegen)) : 0;
      this.playerState[msg.id].lastDamageAt = 0;
      this._lifeTo(this.playerState[msg.id], 'alive', 'join_new');   /* v2.3.4820: the life door */
      this.playerState[msg.id].respawnAt = 0;

      // Raw stats: prefer stored (already-clamped) values; bootstrap
      // from join payload otherwise, clamped to the per-level cap.
      // Cheater spoofing rpgVitality: 99999 on join gets clamped to
      // level * 10 + 20 -- bounded forever after, even on reconnect.
      {
        const _ps = this.playerState[msg.id];
        /* ═══ v2.3.2373: THE BOOTSTRAP LEVEL IS ALSO A STAT CAP ═══
           This one line is the whole of the bug.  BOOTSTRAP_LEVEL_CAP (1000,
           owner directive v2.3.1342) reads like a cap on a NUMBER; used here
           it is also a cap on a MULTIPLIER, because _statCap is level*10+20
           (grids.js).  A join claiming rpgLevel 9999 therefore bought a
           per-raw-stat ceiling of _statCap(1000) = 10020, and index.js's regen
           tick multiplies the stamina refill by (1 + endurance * 0.002) -- a
           21x refill mult chosen by the client, on a field that then never
           moves again.  Same shape as the amulet mults below: a bound that
           reads like a bound and is not one, because the number it feeds is
           consumed in another file.

           AND NOTHING DOWNSTREAM RE-CLAMPS IT.  Measured, not assumed: this
           branch installs prog3 on every first connect (prog3FromLegacy,
           below), and _handleStatsUpdate's T1 loop is `for (const s of
           (ps.prog3 ? [] : T1_STATS))` -- SKIPPED for a prog3 player, on
           purpose (v2.3.1659 froze the legacy stats rather than let a re-report
           clamp them down).  So for every character created from here on, this
           seeding is the ONLY writer ps.endurance ever has.  A cap applied here
           is the entire bound; a cap NOT applied here is never applied.

           100, and it is a raw-T1-stat ceiling rather than a level.  The
           legacy T1 track's own design ceiling is 100 -- combatHelpers.js pays
           endurance grid points only `if ((R.endurance || 0) <= 100)` -- and
           _statCap's comment describes its formula as "~2x the realistic
           per-stat ceiling", so _statCap(100) = 1020 leaves 10x headroom over
           anything a migrating character can honestly carry.
           NOT PROG3.CHAR_LEVEL_CAP (300): that is the ceiling on a prog3
           CHARACTER LEVEL, which is not what this number is, and it would
           leave _statCap at 3020 -- a 7.04x refill mult, still enough for the
           pool to stop being the thing that limits the lunge lane (see the
           measured table on LUNGE.cooldownMs in abilities.js).  A cap chosen
           because a constant was nearby, rather than because it bounds the
           thing being bounded, is how this got missed the first time.
           Applied to ps.level with Math.min rather than by lowering
           BOOTSTRAP_LEVEL_CAP: the level field itself is an owner directive
           and is re-derived by the _recomputeMaxes at the end of this join
           anyway, so narrowing it would move a number nobody keeps while
           leaving the one that matters wherever it was. */
        const BOOTSTRAP_STAT_CAP_LEVEL = 100;
        const _lvl = Math.min(BOOTSTRAP_STAT_CAP_LEVEL, _ps.level || 1);
        // v2.3.1155: T1 only.  The five retired T2 stats are gone
        // from this fallback — this line was the re-injection path
        // migrations.md warned about (a spoofed rpgFerocity in the
        // join payload used to persist forever).
        const RAW_STATS = ['power', 'vitality', 'endurance', 'agility', 'mind'];
        const _storedHasStats = stored && typeof stored.vitality === 'number';
        for (const s of RAW_STATS) {
          if (_storedHasStats && typeof stored[s] === 'number') {
            _ps[s] = stored[s];
          } else {
            const joinKey = 'rpg' + s.charAt(0).toUpperCase() + s.slice(1);
            const joinVal = (msg.data && typeof msg.data[joinKey] === 'number') ? msg.data[joinKey] : 0;
            _ps[s] = this._clampStat(joinVal, _lvl);
          }
        }
        // v2.3.1154: HP/Endurance grid track -- ingested HERE (after
        // the raw-stat loop above) because the budget clamp in
        // _sanitizeGridSpec reads the final clamped vitality/
        // endurance.  Stored wins; else the join payload seeds
        // (first connect / pre-grid stored records).  Absent unspent
        // pools BACKFILL to stat-level minus points-already-spent --
        // the boundary heal twin of the backfill-grid-points
        // migration (client payloads are unmigrated writers).
        {
          const _md2 = msg.data || {};
          _ps.hpSpec = (stored && stored.hpSpec && Object.keys(stored.hpSpec).length)
            ? this._sanitizeHpSpec(stored.hpSpec, _ps) : this._sanitizeHpSpec(_md2.rpgHpSpec, _ps);
          _ps.enduranceSpec = (stored && stored.enduranceSpec && Object.keys(stored.enduranceSpec).length)
            ? this._sanitizeEnduranceSpec(stored.enduranceSpec, _ps) : this._sanitizeEnduranceSpec(_md2.rpgEnduranceSpec, _ps);
          const _sumSpec = (o) => Object.values(o || {}).reduce((a, v) => a + (v || 0), 0);
          // v2.3.1157: backfill at the doubled earn rate (2/level,
          // 200 lifetime per skill) — mirror of the uniform-t2-pools
          // migration formula.
          _ps.hpUnspent = (stored && typeof stored.hpUnspent === 'number')
            ? Math.max(0, Math.min(999, Math.floor(stored.hpUnspent)))
            : (typeof _md2.rpgHpUnspent === 'number')
              ? Math.max(0, Math.min(999, Math.floor(_md2.rpgHpUnspent)))
              : Math.max(0, Math.min(200, 2 * (_ps.vitality || 0)) - _sumSpec(_ps.hpSpec));
          _ps.enduranceUnspent = (stored && typeof stored.enduranceUnspent === 'number')
            ? Math.max(0, Math.min(999, Math.floor(stored.enduranceUnspent)))
            : (typeof _md2.rpgEnduranceUnspent === 'number')
              ? Math.max(0, Math.min(999, Math.floor(_md2.rpgEnduranceUnspent)))
              : Math.max(0, Math.min(200, 2 * (_ps.endurance || 0)) - _sumSpec(_ps.enduranceSpec));
          // v2.3.1157: the 1000-point combat ceiling holds on the
          // join path too (a forged payload could otherwise seed
          // over-ceiling specs on first connect).
          this._clampBuildTotal(_ps);
          // v2.3.1451: bench-locked T2 accumulator.  Stored wins —
          // it was priced live at spend time (grids.js) or replayed
          // once by migration v9, and re-replaying would overwrite
          // the truth with an estimate.  Everything else (first
          // connect, pre-v9 blob whose migration fail-opened) gets
          // the boundary heal: replay the POST-CLAMP specs ingested
          // above.  The join payload itself is NEVER a source —
          // client-supplied flat values are ignored by construction
          // (the accumulator feeds the authoritative damage roll and
          // the anticheat ceiling; trusting it would let a forged
          // payload raise its own cap, the v2.3.1131 lesson).
          _ps.t2Flat = (stored && stored.t2Flat && typeof stored.t2Flat === 'object')
            ? this._sanitizeT2Flat(stored.t2Flat)
            : t2ReplayFlat(_ps);
          // v2.3.1659: prog3 trained-skill track.  Stored wins (the
          // v10 migration respecced it once; live trained levels are
          // the truth).  Everything else — first connect, pre-v10 blob
          // whose migration fail-opened — gets the boundary heal:
          // respec from the legacy tracks ingested above
          // (prog3FromLegacy, the same computation migration v10
          // runs).  The join payload is NEVER a source: prog3 feeds
          // the authoritative damage roll and the anticheat ceiling,
          // so a client-supplied copy would raise its own cap (the
          // t2Flat/v2.3.1131 rule).
          const _p3Adopted = !!(stored && stored.prog3 && typeof stored.prog3 === 'object');
          _ps.prog3 = _p3Adopted
            ? this._sanitizeProg3(stored.prog3)
            : prog3FromLegacy(_ps);
          // A freshly-derived respec tops off every pool after the
          // recompute below: the announced "full respec" moment, and
          // the pool formulas just changed under the player (a
          // carried hp of 100 against a prog3 maxHp of 106 would
          // otherwise leave every fresh character permanently
          // part-damaged until their first level-up).
          _ps._p3FreshRespec = !_p3Adopted;
          /* v2.3.6991: with `sixpoints: false` the free pot goes back to
             today's two pots (prog3.js prog3SixFold; `sixfold: false` keeps it) */
          if (typeof this._prog3SixFoldAtJoin === 'function') this._prog3SixFoldAtJoin(_ps);
        }
        // Server-owned max values: compute from clamped raw stats
        // (v2.3.1154: and the grid specs ingested just above --
        // vigor/stamina feed the pool formulas).
        // Persisted hp / stamina / mana already loaded above; clamp
        // them to the recomputed maxes here.
        /* v2.3.3260: a bar that changed size since it was saved -- the one
           formula's bigger health, or its switch thrown -- keeps how full it
           was (oneformula.js _keepBarFullness): logged out at full, back at
           full.  The saved max is the session's own last one, so this is a
           no-op on every ordinary join. */
        const _hp0 = Number(_ps.hp) || 0, _max0 = Number(_ps.maxHp) || 0;
        this._recomputeMaxes(_ps);
        if (typeof this._keepBarFullness === 'function') this._keepBarFullness(_ps, _hp0, _max0);
        /* v2.3.3538: the level other players see (session.data.rpgLv: the
           join's player_join, the snapshot, the near-join lists) is the
           worker's, never the phone's own word (prog3.js _levelStamp) */
        if (_ps.prog3 && session.data && typeof session.data === 'object') session.data.rpgLv = Number(_ps.level) || 1;
        /* v2.3.2662: the join-time milestone settle (v2.3.1733) is gone
           with the ladder -- see the tombstone in abilities.js. */
        // v2.3.1659: see _p3FreshRespec above — first prog3 adoption
        // restores the pools to the new maxes (in-memory flag only,
        // consumed here; never persisted — _saveRpg's field list
        // drops it by construction).
        if (_ps._p3FreshRespec) {
          delete _ps._p3FreshRespec;
          if (typeof _ps.maxHp === 'number') this._hpSet(_ps, _ps.maxHp, 'join_respec');
          if (typeof _ps.maxStamina === 'number') _ps.stamina = _ps.maxStamina;
          if (typeof _ps.maxMana === 'number') _ps.mana = _ps.maxMana;
        }
        /* ═══ v2.3.4374: A JOIN AT 0 HEALTH STANDS YOU UP ═══
           The owner (2026-11-10): "A player who closes the game in the 5
           seconds after dying comes back standing in BroTown at full health,
           and nothing is taken twice."  The dying window lives in memory only
           (index.js _handlePlayerDeath), and the death saved hp 0.  So a join
           in it -- the app closed, the signal lost, a deploy -- restored 0
           with nothing dying, and the stuck-at-zero sweep killed them AGAIN:
           a second death card, and the respawn wipe took a bag a dungeon
           death or a lost duel had kept (the keep lives in memory too), with
           no pile in town.  The death already happened; this is its respawn
           (index.js _tickPlayerRespawn), done here: full pools, today's town
           (the phone comes down its stairs to the Wheel's BroTown, whatever
           place its join named: the arrival judges the way in, lastplace.js),
           and NO wipe, pile or death -- the first death did all of that.
           The healed pools ride the save just below (no new write: cost-guard
           §7) and it goes before the join's player_state (rule 10), full on
           v1 and v2 alike.  Kill switch `joinstandup: false` in the live
           flags: the join restores 0 and the sweep kills again, as before
           (docs/specs/join-stands-up.md). */
        {
          const _lf = this._liveFlags;
          const _standOff = !!(_lf && typeof _lf === 'object' && Object.prototype.hasOwnProperty.call(_lf, 'joinstandup') && !_lf.joinstandup);
          /* ═══ v2.3.4902: ...UNLESS THE DEATH IS STILL IN ITS FIVE SECONDS ═══
             Its saved note (life.js, `life:<pid>`) says so: the join comes
             back as the SAME death -- dying for the seconds it had left, then
             the ordinary respawn (index.js _tickPlayerRespawn) stands them up
             in town.  The death already wiped the bag or kept it, and saved
             that; the respawn must not wipe again (the death's pickup shield
             is memory and gone), so it is told the bag is kept, whatever the
             death was.  The phone is told after its player_state (below,
             `_lifeResumed`).  `lifesave: false`: no note, the stand-up. */
          if (_lifeLeft) {
            this._lifeTo(_ps, 'dying', 'join_dying');
            _ps.respawnAt = _lifeLeft.until;
            _ps._deathKeepsBag = true;
            _ps._lifeResumed = _lifeLeft;
          } else if (!_standOff && stored && typeof stored.hp === 'number' && !(stored.hp > 0)) {
            this._hpSet(_ps, _ps.maxHp || 100, 'join_stand_up');
            _ps.stamina = _ps.maxStamina || 100;
            _ps.mana = _ps.maxMana || 100;
            this._zoneTo(_ps, 'town', 'standup');   /* v2.3.5537: the zone door (zonejudge.js) */
            if (cleanJoinData && typeof cleanJoinData === 'object' && typeof cleanJoinData.z === 'string') cleanJoinData.z = 'town';
            if (typeof this._moveRespawned === 'function') this._moveRespawned(_ps);
          }
        }
        _sitStint = _sitJoin(_ps);   /* v2.3.6481: before the join's own save, which carries it */
        if (!this._guestLazy(msg.id)) this._saveRpg(msg.id, _ps);   /* v2.3.5610: not a fresh guest's (guestlazy.js) */
      }
    } else {
      /* v2.3.4455: the kept body's locks told to this phone (the block above
         does it for a rebuilt one), and its wait for the phone begins */
      this._nmlLockOnJoin(msg.id);
      this._bodyTakeStart(msg.id, Date.now());
      _sitStint = _sitJoin(this.playerState[msg.id]);   /* v2.3.6481: the kept body's sitting goes on */
    }
    /* v2.3.6480 (card WHO PR 1): THE ACTOR, made once, here, where the join
       has the character (actor.js; docs/SHAPES.md part 1): a `person`, its
       character, its sitting's id (the worker's clock), by the socket.  Never
       from a field the phone sent.  Changed by nothing after.  v2.3.6481
       (card WHO PR 2): moved here from beside `session.phase = 'joined'`, so
       a sitting carried on across a reconnect or a deploy hands it its stint
       (sitting.js); a join that ended above has none, as before. */
    actorSocket(this, session, msg.id, Date.now(), _sitStint);
    /* v2.3.6482 (card WHO PR 3): a test-mode sitting's first ten active
       minutes recorded in memory (playtrace.js), from its beginning only.
       No put here. */
    try { traceBegin(this, this.playerState[msg.id], msg.id, _sitStint, Date.now()); } catch (e) { /* a recording never stops a join */ }
    /* v2.3.3120: the pets record (petbook.js) -- one storage GET, and a stored
       blob's old pets moved in once.  It replaces v2.3.1130's adoption, which
       took up to six pets from the BROWSER for anyone the server had none for.
       And an old 20-gold trap in the bag is a box trap now (trapping.js).
       v2.3.3122: loaded BEFORE the mail below, so a pet waiting in the mail (a
       sale, a refund: inbox.js `pet`) lands in it now rather than staying
       queued for want of a record. */
    if (this.playerState[msg.id]) {
      await this._petbookLoadOnJoin(msg.id, this.playerState[msg.id]);
      this._trapJoinConvert(this.playerState[msg.id]);
    }
    /* v2.3.3209: the monster codex's counts (codex.js), one storage GET -- its
       kills are counted from the first kill of this session on. */
    if (this.playerState[msg.id]) await this._codexLoadOnJoin(msg.id);
    /* v2.3.4036: the fish log -- catches still to weigh, the best of each
       species (fishlog.js), one storage GET */
    if (this.playerState[msg.id]) await this._fishlogLoadOnJoin(msg.id);
    /* v2.3.3488: the once-a-character prizes already paid (inbox.js AP_ONCE),
       one GET, BEFORE the mail below: a champion's prize waiting there pays
       its points only to a character never paid them.  v2.3.3527: and before
       the achievements record, whose Gladiator honours the same mark
       (achievements.js AP_ONCE_OF) -- in the mail and in the sweep */
    if (this.playerState[msg.id]) await this._apOnceLoadOnJoin(msg.id, this.playerState[msg.id]);
    /* v2.3.3527: the achievements record (achievements.js), one storage GET --
       BEFORE the mail, so the arena's achievement waiting there (an `achv`
       credit) finds its record rather than staying queued */
    if (this.playerState[msg.id]) await this._achvLoadOnJoin(msg.id);
    // v2.3.1117: drain offline mail (market refunds, trade payouts,
    // wager returns) into the freshly loaded state BEFORE state_sync
    // below, so the first snapshot the client renders already
    // includes the credits.
    await this._drainInbox(msg.id, ws);
    /* v2.3.3527: what this player had already done before achievements
       existed (a kill, a combat level, the story's ends, the codex's nine, a
       pet), granted quietly now, before state_sync, so the first snapshot
       carries the points; told to the phone as `retro` below */
    const _achvRetro = this.playerState[msg.id] ? this._achvSweep(msg.id, this.playerState[msg.id]) : [];
    /* v2.3.4012: nothing worn is a secret, and a phone that cannot show a "?"
       (or the `revealbag: false` switch) gets today's at-once reveal: those
       pieces are opened here (revealbag.js) -- after the achievements' record
       is loaded, so the grade's achievement is earned, and after the post, so
       a piece it brought is seen -- and their ceremonies sent once the phone
       has its world (below) */
    if (this.playerState[msg.id]) _revealJoin = this._revealBagOnJoin(msg.id, this.playerState[msg.id], session);
    // v2.3.1323: friends -- deliver the friend doc (list/requests) and
    // any offline DM backlog (friends.js _friendsOnJoin; backlog is
    // delivered-once, cleared after send).  After the inbox drain so
    // credit lines land first, before social chatter.
    await this._friendsOnJoin(msg.id, ws);
    /* v2.3.1981: load this player's chat-mute list into memory and echo
       it (chatmod.js _chatModOnJoin).  AWAITED and placed BEFORE the
       state_sync below on purpose -- the tick fan-out consults the
       in-memory Set synchronously, so a mute that loaded late would let
       the first lines after a reconnect through, which is exactly the
       moment a harassed player is most likely to be watching. */
    await this._chatModOnJoin(msg.id, ws);
    // v2.3.1149: cadence hooks -- daily login reward (per-player
    // lazy settlement) + the weekly jackpot's lazy draw resolution
    // (rule 12: a week that ended in an empty room settles on the
    // next join).  Both after the drain so the reward's own
    // inbox_delivered arrives as its own line.
    /* v2.3.3140: the login pays nothing now -- it settles the STREAK
       (freezes and all), which the Gambling Den's free spin reads -- and the
       daily rewards record is loaded and turned over to today: today's spin,
       today's three quests, and a season that ended while they were away
       mailing its unclaimed tiers (dailyrewards.js).  Its state is sent after
       player_state below. */
    await this._cadenceLoginReward(msg.id, this._drNow());
    await this._drOnJoin(msg.id);
    await this._jackpotMaybeResolve();
    this._jackpotSend(msg.id, { playerId: msg.id });
    /* v2.3.2619: Ace's hall of fame, on the same join push as the jackpot --
       the dialog opens straight onto a filled board instead of an empty one
       that fills a beat later. */
    this._aceBoardSend(msg.id);
    /* v2.3.3127: the farm, if this player has one -- how many beds are ripe,
       on the worker's clock, so the game can say so without the window being
       opened (farm.js _farmOnJoin; never creates a farm, never throws). */
    await this._farmOnJoin(msg.id);
    // v2.3.1150: sticky MOTD delivery + the lazy daily economy
    // snapshot (fire-and-forget; also runs from the tick slot so a
    // room that stays occupied across midnight still records).
    {
      const _motd = await this.state.storage.get('motd');
      if (_motd && _motd.text) {
        try { this._send(ws, { type: 'server_announce', payload: { text: _motd.text, motd: true, ts: _motd.ts } }); } catch (e) {}
      }
      /* v2.3.2438: the daily metric is NOT kicked here any more -- it is a
         paged job on the tick's housekeeping slot (liveops.js), and this
         join has just made sure the tick is running.  Fired from here it
         listed every rpg: blob, values included, inside the join. */
    }
    // v2.3.1121: duel bookkeeping on (re)join -- clear a reconnect
    // grace window if this player dropped mid-duel, and kick the
    // rate-limited orphaned-wager sweep (fire-and-forget; refunds
    // land via the inbox path above on the NEXT join).
    this._duelOnRejoin(msg.id);
    this._duelEscrowSweep();
    this._arenaEntrySweep(); // v2.3.1126: refund entries orphaned by a deploy
    this._arenaStakeSweep(); // v2.3.1128: same contract for sponsorship stakes
    this._bountySweep();     // v2.3.1211: delete orphaned guard-fine bounties (item C)
    this._trade2WpnSweep();  // v2.3.1213: refund weapons escrowed in a deploy-voided trade (item E)
    // v2.3.1129: load a surviving guard gear lock -- storage-backed
    // so relogging can't shed the punishment (threat.js).
    {
      const _gl = await this.state.storage.get('gearlock:' + msg.id);
      if (_gl && _gl > Date.now() && this.playerState[msg.id]) {
        this.playerState[msg.id]._gearLockUntil = _gl;
      }
    }
    /* v2.3.3058: your own No man's land skulls, loaded with the gear above
       (nomansland.js), told to you now that the world is yours */
    if (this.playerState[msg.id] && this._nmlSkullOf(this.playerState[msg.id])) this._nmlSend(msg.id, this.playerState[msg.id]);
    // v2.3.1125: authoritative clan tag -- the registry overrides
    // whatever the client stuffed in its cosmetics (msg.data is the
    // same object session.data / playerState spread / player_join
    // broadcast all read).  Also the lazy war-resolve hook, and the
    // clan snapshot echo so the client's panel has server truth.
    await this._clansEnsure();
    /* v2.3.1629: stamp the SANITIZED copy -- it is the object that now
       feeds both session.data and the player_join relay below. */
    this._clanStampTag(msg.id, cleanJoinData);
    this._clanStampTag(msg.id, this.playerState[msg.id]);
    /* v2.3.3527: and the AP on the inspect card's blob is the worker's
       (achievements.js _achvStamp): the phone's own number was what every
       other player, list and the leaderboard read */
    this._achvStamp(msg.id, cleanJoinData);
    this._achvStamp(msg.id, this.playerState[msg.id]);
    this._clanSendState(msg.id);
    /* v2.3.1629: the THIRD consumer.  v2.3.1627 claimed msg.data was
       "filtered once and used for BOTH consumers" -- it was three.  This
       relay still shipped the raw client blob to every peer, so a forged
       field reached other players' S.others[] even though playerState
       and session.data were clean (e.g. a z the server itself rejected,
       which peers would then use to filter that player out of the zone
       they are actually standing in).  No live exploit today -- the peer
       handler picks fields by name -- but it is the same shape as the
       one the allowlist exists to close, and it re-opens the moment any
       client merges player_join data wholesale, the way player_update
       already does for track relays. */
    /* v2.3.3244: and only the public part of it (index.js PEER_PUBLIC_KEYS):
       cleanJoinData also holds the join's rpg* claims -- the phone's coins,
       bag, life skills and weapons -- which no peer reads and nobody else
       should see */
    /* v2.3.3276: nobody holds this session's look yet (nearjoin.js) -- and a
       phone that took a near snapshot is told a joiner who is not around it
       as a list entry, the rest the whole look, as before */
    if (this._nearJoinFresh) this._nearJoinFresh(msg.id);
    {
      const pub = this._peerPublic ? this._peerPublic(null, { data: cleanJoinData }) : cleanJoinData;
      if (this._nearJoinJoinBroadcast) this._nearJoinJoinBroadcast(ws, msg.id, msg.name, pub, cleanJoinData);
      else this.broadcastExcept(ws, { type: 'player_join', id: msg.id, name: msg.name, data: pub });
    }
    // Send current state + monsters for player's zone
    /* v2.3.1627: read the zone off the SANITIZED state, not the raw
       wire blob -- _sanitizeJoinData already dropped an unlisted id, so
       this can no longer hand _ensureZoneMonsters a forged zone. */
    const joinZone = this.playerState[msg.id]?.z || 'town';
    const _joinInWorld = (joinZone !== 'town' && joinZone !== 'farm_home');
    if (_joinInWorld) {
      this._ensureZoneMonsters(joinZone);
      this._ensureZoneNodes(joinZone);
    }
    const _joinMonstersAll = _joinInWorld ? (this.monsters[joinZone] || []) : [];
    const zoneNodes = _joinInWorld ? (this.nodes[joinZone] || []) : [];
    /* v2.3.4384: the first join of a worker's life puts the saved death
       piles back on the ground before any zone list is built (deathpile.js:
       one bounded read, never again) */
    if (this._deathPilesEnsure) await this._deathPilesEnsure();
    const zoneLootForJoin = _joinInWorld ? this._zoneLootForWire(joinZone, session.id) : [];   /* v2.3.3473: their own drops too (itemdrop.js) */
    // v2.3.1150: warm the live-ops flag cache before anything gated
    // can run, and let operator flags OVERRIDE the baked caps
    // (spread last).  Empty flags = identity, so deploy-order
    // safety (rule 19) is untouched.  WARNING: forcing a cap to
    // false re-enables legacy client fallbacks for some systems --
    // the disable_* server switches are the normal kill lever
    // (docs/specs/liveops.md safety table).
    const _liveFlags = await this._liveFlagsEnsure();
    /* v2.3.3318: a join that lands in the Wheel, from a phone that takes it,
       is sent only the monsters around it (wheelnear.js) -- asked after the
       flags are warm, so `wheelnear: false` holds on a cold room's first join */
    const _joinNear = _joinInWorld && this._wheelNearArrival(session, this.playerState[msg.id]);
    const zoneMonsters = _joinNear
      ? this._wheelNearPick(session, this.playerState[msg.id], _joinMonstersAll) : _joinMonstersAll;
    /* v2.3.2026: warm the cape ledgers on the same await the flags use.  The
       ticket claim is deliberately SYNCHRONOUS (eventcapes.js), which means it
       cannot load its own ledger -- it refuses rather than guess when one is
       missing, so a cold ledger would silently award nothing all event. */
    /* ═══ v2.3.2026: WARM THE CAPE LEDGERS, BUT DO NOT AWAIT THEM HERE ═══
     * The ticket claim is deliberately SYNCHRONOUS (eventcapes.js) and refuses
     * rather than guess when its ledger is cold, so the ledger has to be warm
     * before the first kill -- which is a long way after this line.
     *
     * It is warmed UNAWAITED because awaiting it here breaks the join.
     * Measured, not assumed: with `await this._capeLedgersLoad()` on this line
     * the chainscore suite fails "svKills survives a reconnect" and echoes
     * svKills 0 -- a reconnecting player's kill count reset, which is exactly
     * the monotonicity that suite exists to protect. A bare
     * `await Promise.resolve()` in the same place is harmless, so it is not
     * yielding that does it; it is the extra STORAGE round-trip landing
     * between this handler's own load and save of the rpg blob.
     *
     * Unawaited, the warm completes in a microtask, long before any monster
     * dies, and the join path keeps exactly the storage ordering it had. */
    try {
      const _capeWarm = this._capeLedgersLoad();
      if (_capeWarm && _capeWarm.catch) _capeWarm.catch(() => {});
      /* v2.3.2101: and TELL THE PLAYER where the contest stands, once the warm
         lands. Sent as its own message rather than folded into state_sync
         below, because state_sync goes out now and the ledger is deliberately
         not awaited here (see above) -- a count read before the warm would be
         `null` on the join that matters most, the first one after a deploy.
         Chained off the warm instead, so it carries a real number. */
      if (_capeWarm && _capeWarm.then) {
        _capeWarm.then(() => {
          try {
            const w = this._wsBySessionId(session.id);
            if (w) this._send(w, { type: 'cape_status', payload: this._capePublicStatus() });
          } catch (e) { /* the player is gone; nothing to tell */ }
        }).catch(() => {});
      }
    } catch (e) { /* never block a join on a cosmetic */ }
    /* v2.3.7020 (card SPR): the sprint's pool, for state_sync below -- null
       when full, which is every join but a body kept across it */
    const _spw = this._poolWire(this.playerState[session.id], Date.now());
    /* v2.3.4545: the phone starts its shot counts again at every state_sync (src/game/accuracy.js accReset), so
       the worker's copy of them does too (accuracy.js) -- a reconnect never counts a shot twice */
    this._roomRowJoin(session.protocolVersion);   /* v2.3.5124: a join taken, by its protocol (roomrow.js) */
    if (this._accJoin) this._accJoin(session.id, Date.now());
    this._send(ws, {
      type: 'state_sync',
      // v2.3.1119: capability advertisement.  Clients gate their
      // legacy client-side settlement paths on these flags so old
      // workers keep old behavior (deploy-order safety).  WS-flow
      // capabilities go here; HTTP flows use per-response flags
      // (marketplace settled:true, v2.3.1118).
      // v2.3.1154: hpEndGrids -- the client gates HP/Endurance grid
      // spending AND its local vigor/stamina pool multipliers on this
      // flag, so a new client against an old worker shows the grids
      // as "Soon" instead of computing pools the worker's
      // player_state echo would stomp every flush (deploy-order
      // safety, the v2.3.1119 caps pattern).
      // v2.3.1156: t2uniform -- the client gates its 100-pt caps and
      // the build meter on this flag (an old worker clamps weapon
      // specs at 99 / defense+grid specs at 50, so spending past the
      // legacy caps against it would truncate on echo).
      // v2.3.1178: httpAuth -- the client attaches httpToken (below) to
      // mutating economy POSTs (market place/cancel, arena join/leave)
      // as the x-bt-auth header.  Old clients ignore both fields and
      // ride the enforcement grace window (httpauth.js).
      // v2.3.1185: party -- the client shows its party-invite surface
      // only when the worker owns the roster (old workers would
      // rebroadcast party_* commands as unknown types).
      // v2.3.1192: amuletForge -- the client sends amulet_forge_request
      // (smelt/craft/gem) and suppresses its local gold-nugget kill
      // roll only when the worker owns the amulet mint + nugget ledger
      // (amulet.js); old workers keep the legacy client-local flows.
      // v2.3.1200: petLoot -- the client routes the pet loot vacuum
      // through loot_pickup {viaPet:true} only when the worker
      // understands the flag (an old worker would reject the wider
      // vacuum range as out-of-range and the pile would sit unlootable
      // by the pet); absent, the legacy client-side self-credit vacuum
      // stays (harmless theatre -- the echo stomps it, as ever).
      // v2.3.1198: gems -- the client sends gem_cut_request and
      // suppresses its local raw-gem kill roll + local cut roll only
      // when the worker owns gem income (amulet.js _gemRawOnKill /
      // _handleGemCut).  Deliberately NOT folded into amuletForge: a
      // v2.3.1192 worker advertises amuletForge but silently denies
      // the unknown cut op, which would break cutting for new clients
      // against it (deploy-order safety, rule 19).
      // v2.3.1209: gemExtract -- the client sends amulet_forge_request
      // {op:'extract'} for the two ForgePanel Extract buttons only when
      // the worker owns extraction settlement (amulet.js).  A NARROW
      // flag, NOT folded into amuletForge or gems: a v2.3.1192/1198
      // worker advertises those but denies the unknown extract op, which
      // would strip the client's gear locally and stomp it right back on
      // the echo (the caps.gems lesson, TRAPS #9).  Absent, the legacy
      // client-local Extract path stays (broken settlement, no
      // regression -- echo-stomped as before).
      // v2.3.1451: t2bench -- the client gates ALL bench-locked reads
      // (its t2Flat adoption, the spend-time prediction, the 10 flat
      // channels' combat/pool/display mirrors) on this flag.  Against
      // an old worker the client keeps the full legacy t2Accel math so
      // its numbers keep matching that worker's authoritative rolls
      // and echoes (deploy-order safety, rule 19).
      /* v2.3.1814: the character record, echoed so a client that just logged
         in with a key on a NEW DEVICE can wear its own face.  The look lives
         nowhere on that device — that is the whole point of the key — so
         without this the character would arrive correct on every OTHER
         screen in the room and wrong on its own.
         Also the signal the pre-game screen needs: `char` present means this
         identity already has a character, so the creator must not run. */
      char: (session.char
        ? { name: session.char.name, look: session.char.look, createdAt: session.char.createdAt }
        : null),
      caps: { bodyTake: this._bodyTakeOn() ? 1 : undefined /* v2.3.4455: a join with `tb: 1` taking a session over mid-fight keeps the body and gets `body_place` (bodytake.js); un-advertised under `bodytake: false` */, loginspin: this._loginSpinOn() /* v2.3.4295: the login wheel (loginspin.js) */, risechest: this._riseChestOn() /* v2.3.4453: THE CHEST ON A RISE PAYS (risechest.js) -- `rise_chest_open` answers `rise_chest`: the Lagoon Ledge's prize, once a character, to feet at it.  Without it the phone's chest says "Empty for now".  `risechest: false` in the live flags un-advertises it and answers 'off'. */, boards2: this._boardsOn() /* v2.3.4393: THE LEADERBOARDS, WITH FACES (boards.js) -- `spin_board_request` answers `spin_board`, the daily spin's biggest wins and losses; every board's rows carry `lv` and `look` (the level and the face a record was set with), and a deleted character's rows stay as `gone` stand-ins.  The phone shows the Daily spin records only against a worker that says this.  `boards2: false` in liveflags un-advertises it, records no spin, stamps no face and retires no row. */, rejoinResend: this._rejoinResendCount() || undefined /* v2.3.4382: HOW MANY of the phone's slots this worker says again after state_sync (rejoinresend.js; 1 the duel, 2 the trade) -- a count that grows; un-advertised under `rejoinresend: false` */, bagWeapons: this._bagWeaponsNow() /* v2.3.4224: HOW MANY spare weapons the bag holds (140; 8 under disable_bigbags) -- a number, never a switch.  The gear lists' cap (48 / 32) is worker-only: no phone shows it. */, fishvariants: true /* v2.3.4036: THE RARE FISH (fishlog.js) -- each fish caught rolls 0.1% large, else 1% albino, its own bag key (`fish_trout_albino`); a large one heals double and the first of each eaten is an achievement.  `fishvariants: false` in liveflags un-advertises it AND rolls none (every fish plain; what was caught stays). */, fishweigh: true /* v2.3.4036: WEIGHING AND THE BIGGEST-FISH BOARDS (fishlog.js) -- `fish_inspect` weighs one catch once (`fish_weight`), `fish_board_request` answers `fish_board`; the phone offers Inspect and the Biggest fish tab only against a worker that says this.  `fishweigh: false` in liveflags un-advertises it AND counts, weighs and shows nothing (what was weighed stays). */, revealbag: true /* v2.3.4012: A MYSTERY PIECE WAITS IN THE BAG (revealbag.js) -- a rare-or-better pickup goes into the bag a "?" for a phone that said `rb: 1` at its join, and `reveal_item` opens it with its ceremony (item_reveal); the phone offers Reveal on its card only against a worker that says this.  `revealbag: false` in liveflags un-advertises it AND brings back the at-once reveal: pickups open on the spot, and every piece still unrevealed is opened at the holder's next join (a reveal always works). */, monstermoves: true /* v2.3.4011: MONSTER MOVES (monstermoves.js) -- from tier 2 (level 6) a Wheel monster has moves of its tier: a combo, a charge, a volley, a two-step slam, an area slam, enrage past tier 7; the phone draws their warnings (a lane, a fan, two rings) and pulses an enraged elder red only against a worker that says this.  `monstermoves: false` in liveflags un-advertises it AND every tier fights as tier 1; `monstercombo`, `monstercharge`, `monstervolley`, `monsterslam`, `monsterenrage` each turn one kind off (the flags ride these caps). */, onetoone: true /* v2.3.3981: ONE ORE A BAR, ONE LOG A HARDENED WOOD (smelting.js SMELT.RECIPES, hardenedwood.js; the owner: "I just want 5 raw to turn into 5 processed").  The game draws the Smelt and Harden rows, the item cards and its refusals from its one-to-one tables only against a worker that says this, and the five-to-one ones (SMELT_FIVE, HARDENED_WOOD_FIVE) otherwise -- an old worker still takes five.  `onetoone: false` in liveflags brings back five on both sides: the worker's costs, XP and Diego's two prices, and this cap (join.js spreads the flags over these caps). */, petfetch: true /* v2.3.3806: THE PET'S FETCH (pets.js _petPickupRange) -- a viaPet loot_pickup reaches PETS.FETCH_RANGE (600) for a monster pile you are a recipient of, so the phone's pet runs to a pile up to 450 px away and asks for it there; a death drop keeps the vacuum's 240.  `petfetch: false` in liveflags un-advertises it AND puts every pile back on the 240. */, nmllock: true /* v2.3.3770: BEATEN BY THEM, NOT AGAIN FOR HALF AN HOUR (nomansland.js _nmlLockSet) -- a red skull killed by the player they attacked may not attack them for 30 minutes unless that player lets them; the phone says so in its window, offers the "?" over the head (`nml_lock_ask`) and the one who beat them "Let <name> attack you again" (`nml_lock_allow`) only against a worker that says this.  `nmllock: false` in liveflags un-advertises it AND sets, enforces and passes on no lock, and a red skull stays at a death as before. */, nmlsteps: true /* v2.3.3767: NO MAN'S LAND A STEP A MONSTER LEVEL (nomansland.js nmlStepLevelAt) -- the number where you stand is the level of the monsters there (with nmlnear; one less five a tier skipped without), and the phone counts it the same way only against a worker that says this.  `nmlsteps: false` in liveflags un-advertises it AND puts the tier's number (one step every five levels) back on the worker. */, achievements: true /* v2.3.3527: ACHIEVEMENTS (achievements.js) -- the worker grants them and pays their AP; the phone shows the Achievements page, its banners and the arena's "500 AP the first time" only against a worker that says this.  `achievements: false` in liveflags un-advertises it AND grants nothing (what was earned stays). */, pointsreset: true /* v2.3.3541: THE FREE POINTS RESET (pointsreset.js) -- `points_reset` gives every placed point back, out of a fight, once a minute; the Points tab shows its Reset button only against a worker that says this.  `pointsreset: false` in liveflags un-advertises it AND refuses every reset. */, heapburn: true /* v2.3.3748: A BURNING HEAP SETS YOU ON FIRE (heapburn.js) -- the phone says `heap_burn` while you stand in a fallen building's burning heap, and draws the fire on you, only against a worker that says this.  `heapburn: false` in liveflags un-advertises it AND burns nobody. */, bank: true /* v2.3.3785: THE BANK'S VAULT (bank.js) -- `bank_deposit` / `bank_withdraw` move bag items and gold into and out of a vault the worker holds, at the Bank's door, and `bank_state` shows it; the Bank's window offers them only against a worker that says this.  `bank: false` in liveflags un-advertises it AND refuses every move (what is in a vault stays, and opening still shows it). */, rest: true /* v2.3.3539: A REAL REST (rest.js) -- the Hotel opens and the farm's bed asks the worker (`rest_request`) only against a worker that says this: full health, stamina and mana, and Well Rested, +10% of a fight's XP for 30 minutes.  `rest: false` in liveflags un-advertises it (the Hotel stays shut, the bed rests on the phone as before), rests nobody and pays no Well Rested XP. */, tour: true /* v2.3.3525: THE TOUR (data.js QUEST_REWARDS tut_1's header) -- the worker knows the tour's quests and their farm / craft / cook / race objectives; the phone spawns Woodworker Bro and Farmer Bro, the tour's two new givers, only against a worker that says this (WHEEL_TOWNSFOLK `cap`).  `tour: false` in liveflags un-advertises it (the two stay away; the quests stay the worker's). */, race: true /* v2.3.3525: LIL BRO'S RACE (race.js) -- the phone offers his Race! button and draws the course only against a worker that says this.  `race: false` in liveflags un-advertises it AND starts no race. */, ride: true /* v2.3.3776: THE SKATEBOARD (ride.js) -- `ride` {on} gets on and off on BroTown's safe ground, the walk's bound judged at RIDE.MULT while the worker has you on the board, `ride_state` the answer and the news when it puts you off, `brd: 1` on the tick for the others.  The phone shows its button only against a worker that says this.  `ride: false` in liveflags un-advertises it AND ends every ride. */, tourgear: true /* v2.3.3525: THE TOUR'S GEAR RULES (gear.js, data.js) -- a bow or staff is made from five of its tier's hardened wood (as a sword or a piece of armour from five bars), a sword at its bars' own Smithing level, the forge asks what WEARING the piece asks (_prog3EquipOk), and softwood is free to wear; the Woodworker's and Blacksmith's windows say so only against a worker that says this (an older one still takes logs and asks tier x 5).  No switch: these are the tables. */, itemdrop: true /* v2.3.3473: DROP AN ITEM (itemdrop.js) -- the phone offers Drop on a bag item only against a worker that says this, and draws a dropped pile as the item: yours alone for a minute, then anyone's, flashing at two, gone ten seconds after.  `itemdrop: false` in liveflags un-advertises it AND drops nothing. */, dice: true /* v2.3.3393: /roll AND /flip ROLLED BY THE WORKER (dice.js) -- the phone sends `dice {kind, max}` for "/roll", "/roll 20" and "/flip" only against a worker that says this, and shows the worker's `dice_roll` in the chat and over the roller's head; without it "/roll" is the plain chat line it always was.  `dice: false` in liveflags un-advertises it AND rolls nothing. */, emotemoves: true /* v2.3.3392: YOUR BRO MOVES (emotes.js EMOTE.MOVES, poses.js) -- the worker relays the moment moves ({move}) and keeps a held pose (`pose {id}`, the tick's `po`); the phone shows the Moves tab only against a worker that says this.  `emotes: false` in liveflags turns moves off with the emotes; `emotemoves: false` un-advertises them alone. */, emotes: true /* v2.3.3391: EMOTES YOU CAN SEE (emotes.js) -- the worker relays only the listed emotes and places them near the sender; the phone opens its picker (the chat box's smiley, B) unless this is false.  `emotes: false` in liveflags un-advertises it AND relays no emote. */, fishheal: true /* v2.3.3260: WHAT EACH FISH HEALS (data.js FISH_HEAL; cooking.js _fishHealAmount) -- the phone predicts and labels its heals by the new ladder only against a worker that says this; `fishheal: false` in liveflags un-advertises it AND puts the old 92 + 8 x level back (v2.3.3263: with the old Recovery bonus on top; on, a fish heals its fixed number). */, cropeat: true /* v2.3.3537: EVERY CROP IS FOOD (farm.js CROP_HEAL, cooking.js) -- the bag offers Eat on a crop, raw, for half what a fish heals at its level, only against a worker that says this; `cropeat: false` in liveflags un-advertises it AND refuses a crop's eat (_cropEatOff). */, onelevel: true /* v2.3.3538: ONE LEVEL (prog3.js header) -- the character level is the HIGHEST of the three weapon skills, not the three added up; the phone predicts its level, its bar (oneformula.js healthAt `oneLevel`: 200 + 50 a level) and its point caps by it only against a worker that says this.  `onelevel: false` in liveflags un-advertises it AND counts the sum again (_oneLevelOff); points already re-dealt stay. */, nostatcap: this._statCapFree() /* v2.3.3578: NO CAP ON A STAT (statcap.js) -- the worker takes every point a player has for a stat, up to its storage bound; the phone stops greying [+] at the old per-level bound only against a worker that says this.  `nostatcap: false` in liveflags un-advertises it AND brings the bound back (character level, twice it on the damage stats, 100 on the pools). */, gearlevel: this._gearOnLevel() /* v2.3.3544: ARMOUR, SHIELDS AND AMULETS ASK YOUR LEVEL (gear.js _gearOnLevel) -- the character level, not Defense points or Magic, at the same numbers (a Black Steel Torso "Level 5 to wear"); weapons keep their own skill.  The phone gates and labels so only against a worker that says this.  Only with one level; `gearlevel: false` (or `onelevel: false`) in liveflags un-advertises it AND asks Defense points and Magic again. */, oneformula: true /* v2.3.3260: ONE FORMULA FOR EVERY FIGHT (oneformula.js) -- max HP 100 + 50 a level + 40 a point, every monster's hit scaled with it (v2.3.3263: no cap of a player's own; one roll for a monster and a player, the level edge both ways), the sword's special 4.5x, the staff's big bolt worth 0.6 of its orbs, and one healing bite every 15 s in any fight.  The phone predicts its bar, a scene's monster, its specials and its bite with these only against a worker that says this.  `oneformula: false` in liveflags un-advertises it AND puts all of it back, the PvP resolver's old path included. */, pvpbalance: true /* v2.3.3260: PvP HITS ROLLED BY THE WORKER (pvpbalance.js) -- the worker rolls each hit between players itself (the claim's number ignored), the same roll a monster takes and nothing else, a special counts only after a paid swipe, a sword lands one hit a swing (`sw`).  The phone sends one sword claim a swing with `sw` and its specials' shapes (orbs, part) whatever this says (an older worker takes them as before); this cap tells it the worker's roll is in force, for what it predicts.  The worker rolls this way only with the one formula on (it needs its health), and the phone reads it only beside caps.oneformula; `pvpbalance: false` in liveflags un-advertises it AND puts the resolver back exactly as it was (_pvpBalanceOff). */, pvplunge: true /* v2.3.3262: THE SWORD'S OPENING LUNGE AT A PLAYER (pvplunge.js) -- a sworddash may name a player (`pid`): the worker checks the fight is allowed, puts you at contact, lands the hit through _resolvePvPAttack and dazes on a landed one. The phone lunges at a locked player only against a worker that says this (an older one would scan for a monster instead); `pvplunge: false` in liveflags un-advertises it AND refuses a lunge that names a player, and the dazed gates in the resolver are off. */, pvpextras: true /* v2.3.3264: WHAT A HIT DOES TO A MONSTER IT DOES TO A PLAYER (pvpextras.js) -- the weapon's element and its collision, the staff's splash and blast, the Element Burst, the bash, the whirlwind and the lunge, the kill's heal, the parry (not an ordinary hit's knockback or the bow volley's burn: the owner's call, one-formula.md "Not on players yet"); area moves hit only the players you are already fighting.  The phone names a player (its lock) as a bash's or a lunge's target only against a worker that says this (an older worker would whiff it); every other part is the worker's alone.  `pvpextras: false` in liveflags un-advertises it AND takes every extra off players at once, as `oneformula: false` and `pvpbalance: false` also do. */, bundle: true /* v2.3.3254: several messages in one frame (bundle.js) -- the phone sends a JSON array of what it has at one moment; `bundle: false` in liveflags un-advertises it (the worker always TAKES one) */, quiet: true /* v2.3.3254: the quiet phone (src/game/quietPhone.js) -- moves every 66 ms with nobody near, a steady walk held anywhere off a fight, keepalives and the look only when needed; `quiet: false` in liveflags un-advertises it, and each phone is as before from its next join */, presence2: true /* v2.3.3250: far players only while the world map is open (presence2.js) -- a phone that joined with `pres: 2` stops its 10 s ghost sweep and sends map_watch only against a worker that says this; `presence2: false` in liveflags un-advertises it AND puts every pres-2 phone back on the v2.3.3246 roster */, nearjoin: true /* v2.3.3276: A JOIN IS TOLD THE PLAYERS AROUND IT (nearjoin.js) -- a phone that joined with `nj: 1` (beside `pres: 2`) was sent the players around it whole and everyone else as a list entry (`fa`), and is sent a player's whole look (`pl` on the tick) when they come around it.  The phone handles `fa` and `pl` whenever they come; this says the worker sends them.  `nearjoin: false` in liveflags un-advertises it and gives new joins the whole snapshot again (a phone that already got a near one keeps its `pl`s) */, wheelnear: true /* v2.3.3318: INTO THE WHEEL WITH ONLY THE MONSTERS AROUND YOU (wheelnear.js) -- a phone that joined with `wn: 1` is sent, on the way into the Wheel, only the monsters within reach (`mnear: 1` on the zone_state, `monstersNear: 1` on a join's state_sync), and each monster that later comes into reach whole in its tick (`mw`); the phone reads the marks, not this, so it is for the record and the tests; `wheelnear: false` in liveflags un-advertises it and sends every later arrival the whole list again */, charLock: true /* v2.3.1814: name+look are stored server-side and a stored record WINS over the join payload.  The client gates BOTH halves of the permanent-character flow on this — skipping the creator, and trusting state_sync.char over its local trait catalogs.  Against an OLD worker the flag is absent, no record is ever stored, and the client keeps its old behaviour of picking a look every session; against a NEW worker an old client simply sends a look and has it locked in on first join, which is the intended migration either way (deploy-order safety, rule 19). */, trade: true, questTrack: true, gamble: true, aceFlip: true /* v2.3.2618: Ace's coin flip (gamble.js).  Its own narrow flag, NOT a widening of `gamble`: a v2.3.1124 worker advertises the Hall and has no case for ace_flip_request, so it would fall to the default branch and REBROADCAST the stake to the room while settling nothing -- the player would watch a coin land and never be paid.  So the client gates its Flip button and its send on this, and against an old worker Ace simply says he is not taking bets today.  Against a NEW worker an old client never sends one (deploy-order safety, rule 19). */, aceItems: true /* v2.3.2619: the item wager (double or nothing) and the hall-of-fame board.  Its own flag rather than a widening of `aceFlip`: a v2.3.2618 worker advertises the coin flip and has no case for ace_item_flip_request or ace_board, so it would fall to the default branch and REBROADCAST a bag full of item keys to the room while settling nothing.  The client gates its Items tab, its Records tab and both sends on this; against an old worker Ace only takes gold (deploy-order safety, rule 19). */, clans: true, arena: true, dungeon: true, sponsor: true, guilds: true, harden: true, trade2: true, weaponDrops: true, botfp: true, jackpot: true, hpEndGrids: true, t2uniform: true, httpAuth: true, party: true, partykeep: true /* v2.3.3284: A PARTY THAT LASTS (party.js, docs/specs/party.md) -- the worker stores the party, keeps offline members on it and lets it grow to PARTY.KEEP_MAX (50); the game shows offline members as offline and its strip at six rows only against a worker that says this.  `partykeep: false` in liveflags un-advertises it AND puts the in-memory party of four back (nothing read or written). */, amuletForge: true, gems: true, petLoot: true, gemExtract: true, partyChat: true, trade2Weapons: true, trade2Review: true /* v2.3.1754: the two-stage trade (ready -> review -> accept), its server-enforced accept cooldown, and the trade2_ready type.  The client gates its Ready button and its trade2_ready send on this: against an OLD worker the flag is absent, the window keeps the single-stage Confirm it has always had, and nothing is sent that the worker would relay as an unknown broadcast.  Against a NEW worker an old client simply never readies — and _handleTrade2Confirm would refuse it, so the pairing must be advertised (deploy-order safety, rule 19). */, laststand: true, friends: true /* v2.3.1323 */, t2simple: true /* v2.3.1342: level = T2 points placed (cap 1000); client gates its level derivation + spend celebration on this so an old worker's player_state echo can't stomp the new formula */, t2bench: true, broVerify: true /* v2.3.1576: Hemi Bro ownership. Gates the client's wallet control (broWallet.broVerifySupported) so it only appears against a worker that can settle it; an old client never sends the types. Safe in either deploy order (rule 19). */, broCount: true /* v2.3.3255: the WALLET check (broverify.js _broVerifyWallet) -- a bro_verify with `count: 1`, the worn Bro's id optional, answered with how many Hemi Bros the wallet holds.  The phone offers "Verify my Hemi Bros" only against a worker that says this (an older one refuses a verify with no token id as bad_token_id); `broCount: false` in liveflags un-advertises it and the phone falls back to the worn-Bro check */, prog3Chan: true /* v2.3.2176: points remember the combat skill that earned them (prog3.js poolBy).  The client gates its per-lane point counts AND its "you cannot buy Bow crit with a Melee point" affordance on this: against an OLD worker there is no poolBy, so the client shows the single shared total it always did and lets the server judge every spend as before.  Against a NEW worker an old client simply sends spends without naming a lane for body stats, and the worker picks the largest channel -- which is why that fallback exists (deploy-order safety, rule 19). */, prog3: true /* v2.3.1659: the trained-skill combat rebuild (prog3.js). The client gates its new Build UI, prog3_allocate sends, trained-level readouts, and the retirement of its local _buildProg/weapon-XP accrual on this flag — an old worker would relay prog3_allocate as an unknown type and its player_state echoes would stomp prog3-derived pools (deploy-order safety, rule 19). */, prog3x: true /* v2.3.2199: the 3-points economy expansion — POINTS_PER_LEVEL 3, the two new spendable stats (ATK dmg, BODY elem), and critDmg's flat→percent semantics.  The client gates DISPLAY on this, not sends: the new stat rows, the "+3 points" level banner, and the percent critDmg readout/DPS math.  Against an OLD worker the flag is absent, the rows hide, the banner says +1 and the DPS math predicts the flat +2 crits that worker actually rolls — nothing new is ever sent that it would drop.  Against a NEW worker an old client simply doesn't show the new rows; its prog3_allocate sends are unchanged and the worker accepts them (deploy-order safety, rule 19). */, prog3elem: true /* v2.3.2512: the attribute restructure -- elemental power moved from ONE global stat to an ATK channel PER combat type, and two new global stats arrived (Elem Resist, Max Mana).  The client gates DISPLAY on this, not sends: the three new stat rows, its elemental-power readouts (which keep reading the retired GLOBAL stat against an old worker, because that is what that worker actually rolls off) and its max-mana prediction (which keeps the pure Magic-level derivation an old worker computes).  Nothing new is ever SENT on this flag -- a prog3_allocate naming `elem` with a `cat` is shaped exactly like today's other per-type spends, and an old worker simply refuses it.  Against a NEW worker an old client never shows the rows and never spends on them (deploy-order safety, rule 19). */, prog3shared: true /* v2.3.2592: the four-column points redesign -- six stats per combat type (crit + critDmg folded into LUCK; RANGE and SPECIAL new), a seventh shared stat (MOVE SPEED), and a SECOND POOL: every level-up mints lane points AND shared points, and a lane point can no longer buy a shared stat.  The client gates DISPLAY on this, not sends: the new rows, the luck readouts and DPS math, and the per-column point counts (shared pool vs. lane pools).  Against an OLD worker the flag is absent, the client draws that worker's grid (crit/critDmg rows, no range/special/move) and its pools (lane points buy body stats), because that is what the worker will settle.  Nothing new is ever SENT: a prog3_allocate naming `luck` with a `cat` is shaped exactly like today's per-type spends and an old worker's whitelist refuses the name silently -- the same posture as a hidden row.  Against a NEW worker an old client keeps sending `cat` on a body spend, which _handleProg3Allocate now ignores (the point comes off the shared pool), and never offers a row it does not know (deploy-order safety, rule 19). */, prog3rel: true /* v2.3.2680: relative point value -- every curve stat (Power, Luck, Special, Element, Defense, Dodge, Resist, Move, Speed, Range) reads max x q/(q+k) instead of pts x per, the seven that change a hit fade against a stronger monster, Power multiplies instead of adding, the damage-stat per-level bound doubles, and an elemental hit meets Resist alone.  The client gates its READOUTS on this, not its sends: against an OLD worker it keeps predicting that worker's linear per-point math (PROG3_LINEAR in src/data/prog3.js) and its caps; against a NEW worker an old client just shows the old linear numbers while the worker rolls the new ones -- display drift only, since every prog3_allocate is shaped exactly as before and the worker is the authority either way (deploy-order safety, rule 19). */, gearq: true /* v2.3.2664: gear that matters -- a weapon's grade multiplies its WHOLE hit (normal 1 / rare 1.3 / elite 1.75 / godly 5, data.js QUALITY_GRADES) instead of its 10-point base, its tier factor is tierMult^1.5, armour becomes a five-tier ladder (+7.5 % / +5 % per whole tier) whose ceiling each piece's grade raises, and godly is 1 in 2,000,000.  The client gates its damage and armour READOUTS on this: against an OLD worker it keeps predicting that worker's math (QUALITY_MULTS_LEGACY on the base, tierMult straight, ARMOR_DR_LEGACY); against a NEW worker an old client just shows the old numbers while the worker rolls the new ones -- display drift only, nothing new is ever sent (deploy-order safety, rule 19). */, abil: true /* v2.3.1733: stamina abilities + the milestone unlock ladder (abilities.js). The client gates its ability BUTTONS and its `ability` sends on this, so against an old worker (which would relay the unknown type as a broadcast and never settle it) no button appears and nothing is sent — deploy-order safe in either order (rule 19). */, elemBurst: true /* v2.3.1734: Element Burst (burst.js). Gates the client's burst button, its desktop key and its element_burst send — against an old worker the button never appears and nothing is sent, and against a new worker an old client simply never casts it. ALSO gates the client's FLAT special-attack mana cost: the cost is charged by the worker (_abilityCost), so a new client against an old worker must keep predicting floor(maxMana/5) or its charge pie promises casts that worker will refuse (deploy-order safety, rule 19). */, blockScale: true /* v2.3.2302: the block COUNT grows with investment (5 at base, 10 fully invested; abilities.js blocksAt).  The client gates BOTH its cost prediction and its bar length on this: against an OLD worker the flag is absent, the client keeps predicting the FIFTHS that worker actually charges and keeps drawing five blocks, so the charge pie never promises a cast the worker refuses.  Against a NEW worker an old client simply keeps predicting fifths -- it under-counts its own casts but never over-promises, because the real cost only ever gets CHEAPER as the count grows (deploy-order safety, rule 19). */, areaChat: true /* v2.3.2136: zone-scoped chat (chatlanes.js).  The client gates its /a send on THIS narrow flag, not on any broader one: an older worker has no case for area_chat, so it would fall through to the default branch and REBROADCAST the line to the whole room -- the quiet lane made loud.  Against a NEW worker an old client simply never sends it (deploy-order safety, rule 19). */, whisper: true /* v2.3.2136: whisper-by-name (chatlanes.js).  Gated on its own flag for the same reason as areaChat and with worse stakes -- an un-upgraded worker would relay a PRIVATE line to everyone in the room.  So the client must never send /w to a worker that has not advertised this. */, chatMute: true /* v2.3.1981: server-side chat mute + reports (chatmod.js). The client gates its chat_mute/chat_report sends AND its "muted lines still arrive, shown as [muted]" fallback on this: against an OLD worker the flag is absent, nothing is sent (an unknown type would be REBROADCAST to the room -- a mute telling everyone who you muted), and the localStorage list keeps doing the filtering it always did. Against a NEW worker an old client simply keeps filtering locally over a stream the worker is already filtering, which is harmless (deploy-order safety, rule 19). */, potionBag: true /* v2.3.2127: potions are bought INTO the bag and drunk from it (shop.js _shopBuy staple branch, cooking.js _handleDrinkRequest). The client gates its Drink button and its potion_drink send on this: against an OLD worker a staple purchase still applies its effect on the spot, no bottle can be in the bag, and nothing is sent that the worker would relay to the room as an unknown broadcast. Against a NEW worker an old client simply buys a bottle it never learns to drink (deploy-order safety, rule 19). */, eventCapes: true /* v2.3.2026: the golden-ticket drop and cape_redeem (eventcapes.js). The client gates its Open button and its cape_redeem send on this: against an OLD worker the flag is absent, no ticket can exist to open, and nothing is sent that the worker would relay to the room as an unknown broadcast. Against a NEW worker an old client simply never opens a ticket it cannot have been given -- the drop is gated on the same event flag (deploy-order safety, rule 19). */, gearRef: true /* v2.3.2535: equipping NAMES a recorded piece instead of describing one (gearprov.js, gear-provenance.md).  The client gates its `armorRef`/`legsArmorRef` sends on this: against an OLD worker the flag is absent and it keeps sending the whole armour object on stats_update, which is what that worker understands -- a ref it could not resolve would be an unknown field and the piece would never be equipped at all.  Against a NEW worker an old client simply keeps describing, and the describe lane still accepts it (it has to: a piece minted before v2.3.2534 has no id to name).  Narrow on purpose and NOT folded into `store`: a v2.3.2475 worker advertises the store and knows nothing about refs (TRAPS #9, the caps.gems lesson).  Deploy-order safe both ways (rule 19). */, store: true /* v2.3.2475: the auction house (store.js) -- per-listing sales of stackables and stash weapons over /api/store.  The client gates its Sell button, its Store panel and its store fetches on this: against an OLD worker there is no /api/store route at all, so every call would 404 and the panel would show an empty shelf it could never fill -- worse than no button.  Against a NEW worker an old client simply never opens a store it does not know about (deploy-order safety, rule 19). */, storeGear: true /* v2.3.2531: GEAR listings in the auction house (storegear.js) -- armour, legs, shields, cosmetic layers and amulets, escrowed out of the server-side gear stashes that v2.3.2523 created.  Its own narrow flag rather than a widening of `caps.store`, for two separate reasons.  Deploy order (rule 19): against an OLD worker `kind: 'gear'` is an unknown listing kind and the request is refused, so a new client must not offer the Sell button on a gear card or the piece would look like it had vanished; against a NEW worker an old client simply never sends one.  And a KILL SWITCH: join.js spreads `..._liveFlags` last over the baked caps, so writing `storeGear: false` into the `liveflags` key un-advertises the surface AND (store.js `_stGearOff`) stops the route accepting a listing, with no deploy and without disturbing the rest of the store.  That lever is load-bearing here: being in a gear stash is not proof of ownership (gear-stash.md "What this does NOT solve"), and the risk was accepted deliberately rather than closed -- see storegear.js's header. */, storeGearRef: true /* v2.3.2551: a gear listing NAMES its piece by the server-assigned `gid` (gearprov.js) instead of describing it with a selector.  Its own narrow flag and deliberately NOT a widening of `caps.storeGear`, for the ordinary rule-19 reason plus the caps.gems lesson (TRAPS #9): a v2.3.2531 worker advertises `storeGear` and knows nothing about `gid` -- it would read `body.sel` off a request that carries none and answer "Invalid item", so a new client must keep describing until a worker says it can do better.  Against a NEW worker an old client's selector is still accepted and resolved against the server's own list, which it has to be: that is the path every browser is on until Pages redeploys.  The gate itself is NOT gated on this -- `_gearSellable` runs on both naming paths -- so the flag buys accuracy (an id reaches a minted piece our stash snapshot has not adopted yet), never permission.  Deploy-order safe both ways (rule 19). */, storeChat: true /* v2.3.2621: per-listing message threads in the auction house (storechat.js).  Its own narrow flag and MANDATORY, not a nicety: an older worker has no case for `store_dm` or `store_dm_open`, so both would fall through to the DEFAULT BRANCH and be REBROADCAST to the whole room -- a private haggle over a sword shouted at everybody, which is the same worst-case chatlanes.js argues for /w.  So a client must never send one to a worker that has not advertised this.  Against a NEW worker an old client simply never shows the chat icon (deploy-order safety, rule 19). */, milestonesRetired: true /* v2.3.2662: the milestone ladder is gone (abilities.js tombstone) -- no x1.25 max stamina at level 10, no level-6 gate on Element Burst.  The client gates its two PREDICTIONS on this, never a send: against an OLD worker the flag is absent and the client keeps predicting the x1.25 bar and hiding the Burst button below level 6, because that is what that worker still settles.  Against a NEW worker an old client over-predicts stamina at 10+ until the next player_state (which carries the server's maxStamina and wins) and hides a Burst button the worker would accept -- stale, never unsafe (deploy-order safety, rule 19). */, storeOffer: true /* v2.3.2623: escrowed offers on a listing (storeoffer.js) -- a buyer's gold is DEBITED when they offer and the seller's Yes settles on the spot.  Its own narrow flag and mandatory: an older worker has no case for `store_offer`, so the request would fall through to the default branch and be rebroadcast as chatter -- the buyer would see their offer 'sent', no gold would move, and no seller could ever accept it.  A money surface that silently does nothing is worse than an absent button, so the offer control must not exist against a worker that cannot settle it (deploy-order safety, rule 19). */, dailyChest: true /* v2.3.2820: the daily reward is a chest in the bag, opened from the bag (dailychest.js).  The client gates its Open button and its chest_open send on this: against an OLD worker the flag is absent, the day still pays plain gold and no chest can exist; against a NEW worker an old client simply holds a chest it cannot open until Pages redeploys it (the chest waits, it is never lost).  Kill switch: `dailyChest: false` in liveflags un-advertises this AND pays the day in gold again (cadence.js). */, smelting: true /* v2.3.2822: ore smelts into bars at the blacksmith (smelting.js).  The client gates its Smelting rows and its smelt_bar send on this: against an OLD worker the flag is absent and the rows never appear -- that worker has no case for smelt_bar, so it would fall to the default branch and REBROADCAST the request while settling nothing.  Against a NEW worker an old client simply never shows the rows (deploy-order safety, rule 19).  Kill switch: `smelting: false` in liveflags un-advertises this AND refuses every smelt (smelting.js _smeltOff). */, whirlWindup: true /* v2.3.2824: whirlwind arms on the press and strikes 2s later from wherever you are then (abilities.js windupMs); every client in the zone gets ability_windup and draws the ring.  The client gates its RING and its delayed local effect on this: against an OLD worker the flag is absent and the whirlwind fires on the press exactly as before (that worker strikes instantly).  Against a NEW worker an old client plays its effect on the press while the hit lands 2s later -- a visual mismatch until Pages redeploys, never a lost or doubled cast (deploy-order safety, rule 19).  Kill switch: `whirlWindup: false` in liveflags un-advertises this AND makes the worker strike instantly again (_abilWindupOff). */, bowvolley: true /* v2.3.2848: the bow special is THREE white-hot arrows from one shot (playerActions.js), each carrying `part: 3` on its monster_damage so the worker gives each a share of its own capped roll (combat.js; v2.3.2849: BOW_VOLLEY_WORTH / 3 -- two-thirds an arrow, and the client burns 2.5 s instead of 4) -- and there is no send-off blast: arrow_blast is refused as 'retired' while this is live (arrowblast.js _bowVolleyLive).  The client gates the whole volley on this flag, never a part of it: against an OLD worker the flag is absent and the special stays the one arrow with its burn and its blast, because that worker would roll every arrow at full strength.  Against a NEW worker an old client fires its one full-strength arrow (no `part`, so the worker rolls it whole, exactly as before) and its blast is refused -- it keeps the arrow and the burn and loses only the send-off (deploy-order safety, rule 19).  Kill switch: `bowvolley: false` in liveflags (POST /api/admin/flags -- the name is lower case so that route accepts it) un-advertises this AND lets the blast through again, so a client that joins after it gets the old special back whole. */, gatherhits: true /* v2.3.2956: gathering HITS (gathering.js GATHER_HITS) -- the wind-up before the gesture is a run of worker-rolled hits, 1..skill level each, against the node's HP (10 on the first tier), answered privately as gather_hits.  The client gates the whole thing on this flag: against an OLD worker it is absent, startExtraction sends no hitSeq and runs the computeOpenDelay timer it always has, because that worker would never send a plan and the harvest would wait on nothing.  Against a NEW worker an old client simply never sends hitSeq, so the worker keeps that client's timer window and validates it exactly as before -- it never holds a client to a plan it did not play (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `gatherhits: false` in liveflags un-advertises this AND answers any client that still asks with `off`, which drops that harvest back to the timer on the spot (_gatherHitsOff). */, wheelmonsters: true /* v2.3.2978: the Wheel is its own zone, 'wheel', with each element zone's monsters standing at the inner end of its spoke (wheelzone.js).  The client's `?trial=wheel` enters 'wheel' only when this is advertised: against an OLD worker the flag is absent and the trial keeps riding 'worldview', the safe empty hub, exactly as before -- that worker would refuse 'wheel' as an unknown zone and freeze the player at the town's door.  Against a NEW worker an old client never asks for 'wheel' at all (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `wheelmonsters: false` in liveflags un-advertises this, and a Wheel spawned after it is empty (_wheelMonstersOff). */, wheelnodes: true /* v2.3.3012: the Wheel grows resources again -- veins, trees and fishing spots baked from its plan (wheelzone.js _wheelSpawnNodes), tiered by how far from town they are: copper, pine and minnows round town, iron, softwood and clownfish at levels 1-10, black steel, hardwood and trout at 11-20.  The nodes themselves ride the zone snapshot like any zone's, so no client is ever SENT anything new it cannot read -- an old client draws them with its one zone-agnostic art and harvests them through the same extraction_start / node_strike as anywhere.  The client reads this flag only to know the Wheel HAS nodes (its distance culling and fish in the water are its own business either way).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `wheelnodes: false` in liveflags un-advertises this, and a Wheel whose nodes spawn after it has none (_wheelNodesOff). */, bigorb: true /* v2.3.2842: the staff special as ONE big bolt (playerActions.js) whose monster_damage carries `orbs: 3` -- the worker rolls three special hits and sums them into one monster_hit (combat.js).  v2.3.2849: ONE roll now, from the bolt's own wide band (STAFF_BOLT.BAND, 0.3-2.5) x the three orbs, and it EXPLODES -- every other monster within 90 px takes a third of it.  Lower case since v2.3.2849 (was bigOrb, never shipped) so it is a kill switch the admin flags route can throw (TRAPS §117): `bigorb: false` in liveflags un-advertises it, and a client that joins after that fires the old three orbs, each rolled and capped as before, with no blast.  A tab that joined earlier keeps its big bolt until it rejoins -- the worker honours `orbs` whatever the flag says, as it honours `part`.  The client gates the big bolt on this: against an OLD worker the flag is absent and the special stays the three-orb volley, because that worker ignores `orbs` and would roll one bolt as one orb, a third of the special.  Against a NEW worker an old client keeps firing three orbs with no `orbs` field, each rolled exactly as before (deploy-order safety, rule 19). */, sprint: true /* v2.3.3006: sprint (sprint.js) -- a move marked `sp: 1` is a sprint step the worker pays for in stamina and judges at 1.33x the walking bound.  The client shows its Sprint button and marks its moves only against a worker that advertises this: an OLD worker ignores `sp` and judges the faster moves at the walking bound, so every sprint would rubber-band.  Against a NEW worker an old client never marks a move and simply walks (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `sprint: false` in liveflags un-advertises this AND stops every sprint step (_sprintOff). */, nmlchoice: true /* v2.3.3530: THE WINDOW'S ATTACK IS THE ATTACK (nomansland.js _handleNmlAttack) -- the phone sends `nml_attack {target}` from the window's Attack, and the worker starts both skulls at once, before any blow (the attacker red unless hitting back, the one attacked white with the attacker's right to be hit back), only against a worker that says this.  `nmlchoice: false` in liveflags un-advertises it AND ignores every choice (the first blow starts the skulls, as before). */, nmlgroup: true /* v2.3.3530: A GROUP ATTACKS YOU, ONE WINDOW (nomansland.js _nmlHitsBack, pvpextras.js _pvpEngaged) -- the worker keeps every attacker's right to be hit back (no red skull for hitting back any of them, `bys` on nml_skull) and an area move of yours reaches the players who struck you once you are fighting; the phone makes your attackers foes, with no window of their own, only once you chose a fight (src/game/nmlAsk.js nmlJoinFight) and only against a worker that says this.  `nmlgroup: false` in liveflags un-advertises it AND keeps only the last attacker's right, as before. */, nomansland: true /* v2.3.3058: No man's land (nomansland.js) -- PvP in the Wheel's lands past their first tier, between players within its level of each other, with red and white skulls and the bag lost to the killer.  The client shows the banner, the skulls and the tap-to-attack only against a worker that advertises this: an OLD worker would refuse every hit there (its _pvpAllowed knows only the switched-off lawless zones), so a player would swing at another and nothing would land.  Against a NEW worker an old client never targets a player there -- it can still be hit, and its own death message still says who killed it (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `nomansland: false` in liveflags un-advertises this AND refuses every No man's land hit, starts no skull and takes nothing on a death (_nmlOff). */, nmlnear: true /* v2.3.3690: NO MAN'S LAND FROM THE FIRST TIER (nomansland.js NML.FIRST_TIER, _nmlFirstTier) -- the owner: "No man's land should begin just outside of town where you can fight the lvl 1 monsters": the Lv 1-5 ring is No man's land 1 from the safe ground's edge.  The phone counts the rings from there (noMansLand.js nmlFirst) only against a worker that says this; an older worker starts at the Lv 6-10 ring, and a phone counting from the first would show a badge and offer an Attack the worker refuses.  `nmlnear: false` in liveflags un-advertises this AND puts the old start back on the worker. */, wheeldungeons: true /* v2.3.3016: the Wheel's dungeons (wheeldungeon.js) -- a dungeon_start naming a mouth (`entrance`) opens the land's own monsters behind its landmark, and dungeon_started carries `back`, the way out.  The client shows a mouth and sends one only against a worker that advertises this: an OLD worker would read the mouth's name as an empty Workshop config and open a dungeon of level-1 fodder.  Against a NEW worker an old client never asks (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `wheeldungeons: false` in liveflags un-advertises this AND closes every mouth (_wheelDungeonsOff). */, partydungeon: true /* v2.3.3573: A DUNGEON BUILT FOR A PARTY (wheeldungeon.js WHEEL_DUNGEON.PARTY) -- the Goo Grotto is level 16 whoever comes in and its boss is sized for three; the phone shows "Lv 16 · 2–3 players" on the world map and at its mouth (its own copy, src/data/wheelDungeons.js WHEEL_DUNGEON_PARTY) only against a worker that says this.  `partydungeon: false` in liveflags un-advertises it AND plays the Grotto of v2.3.3540 (the place's levels, never above yours; the boss sized by who is inside). */, dungeonLands: WHEEL_DUNGEON_LAND_IDS.length /* v2.3.3540: HOW MANY of the Wheel's dungeons this worker opens (wheeldungeon.js WHEEL_DUNGEON.LANDS, in order; the phone's WHEEL_DUNGEON_HOMES the same list, mirror-audit) -- the phone draws a mouth and offers its Enter only for the first this many, so a newer page never offers an older worker the Goo Grotto it would refuse (TRAPS §9; absent: the three before it).  A number, never a switch: `wheeldungeons: false` closes them all. */, shieldwear: true /* v2.3.3091: the game says which shield is on the arm (shieldwear.js shield_wear {gid | sig | none}), so ps.shield is the shield WORN and ps.shieldStash the ones carried -- and No man's land's ordinary loss takes the spare shields, as it takes spare armour.  The client sends shield_wear only against a worker that advertises this: an OLD worker has no case for it and would REBROADCAST it to the room.  Against a NEW worker an old client never sends one, its arm stays unknown, and No man's land takes none of its shields, as before (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `shieldwear: false` in liveflags un-advertises this, ignores every report, and No man's land takes no shield on an ordinary loss (_shieldWearOff). */, elemup: true /* v2.3.3518: "UP" IS REAL (elemental.js ELEM_UP; combat.js _elemUpMult) -- a hit whose gem beats the monster's element lands 1.25x as hard, no penalty the other way, and its monster_hit says `up: 1`; the phone prints its "UP" from that flag against a worker that says this (its own guess, as before, otherwise), and never "DN".  `elemup: false` in liveflags un-advertises it AND takes the bonus away. */, soakhit: true /* v2.3.3518: A SOAKED MONSTER HITS 20% SOFTER (hits.js, the door's `soak` column) -- the phone says so on a water gem only against a worker that says this.  `soakhit: false` in liveflags un-advertises it AND puts its blows back. */, shockspark: true /* v2.3.3518: A HIT ON A SHOCKED MONSTER SPARKS to the nearest other monster within 150 px for a quarter of the hit (combat.js _shockSpark; monster_hit `spark`: the monster it leapt from) -- the phone says so on a storm gem only against a worker that says this.  `shockspark: false` in liveflags un-advertises it AND sparks nothing. */, shardcrack: true /* v2.3.3516: SHARDS INTO GEMS (shardcrack.js): shard_crack {land, count} cracks a land's shards, each holding its raw gem 1 time in 10 (more with Gem Cutting), and gem_combine {element} makes three raw gems -- or, with its Rare flag, one Rare Gem -- into an elemental gem; gems are bag items (gems.js); no raw gem off a kill and no one-gem cut while this is on -- the phone shows the crack and the combine only against a worker that says this.  `shardcrack: false` in liveflags un-advertises it, refuses both acts, and brings back the old cut and the kill's raw gem (into the bag). */, weapongem: true /* v2.3.3513: A GEM GOES INTO A WEAPON ON THE WORKER (weapongem.js weapon_gem {slot, gem} -> weapon_gem_result): one polished gem off the worker's own count into the weapon in that slot, 400 Enchanting XP once a gem, and every hit's element read from the worker's copy of the weapon, never the claim -- the phone's Enchanter asks and waits only against a worker that says this.  `weapongem: false` in liveflags un-advertises it (the phone's old local slot comes back), refuses every ask, and puts the fight back on the claimed element. */, monsterhold: true /* v2.3.3513: THE HOLD RULE (elemental.js HOLD): a freeze or root stops a monster 1.5 s (a boss half), then not again for 3 s; past the hold a freeze chills it to half speed and a root lets it walk while its poison ticks.  `monsterhold: false` in liveflags puts back the old lock (stopped for as long as the status lasts). */, shieldgem: true /* v2.3.3187: a polished gem goes into a shield ON THE WORKER (shieldgem.js shield_gem {gem, gid | sig} -> shield_gem_result): the gem comes off the worker's own count, the shield it holds for you takes it, and the gear ledger's row follows, so the Blacksmith's Take out finds it.  The client sends shield_gem only against a worker that advertises this: an OLD worker has no case for it and would REBROADCAST it to the room, so against one the Enchanter keeps its old local slot.  Against a NEW worker an old client keeps its local slot too (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `shieldgem: false` in liveflags un-advertises this and refuses every ask (_shieldGemOff). */, armorforge: true /* v2.3.3092: bars into armour at the blacksmith (armorforge.js) -- forge_armor {recipe} takes a metal's bars and mints a torso or greaves into the ledger, answered by forge_armor_result.  The client shows its Armour tab and sends forge_armor only against a worker that advertises this: an OLD worker has no case for it and would REBROADCAST the request to the room while forging nothing.  Against a NEW worker an old client simply never shows the tab (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `armorforge: false` in liveflags un-advertises this AND refuses every forge (_armorForgeOff). */, salvage: true /* v2.3.3141: salvage at the blacksmith (salvage.js) -- smith_salvage takes a carried copper, iron or black steel piece for two of its bars (and a Rare, Elite or Godly one's essence), and essence_apply raises a carried piece of the essence's metal to its grade.  The client shows its Salvage tab and sends either only against a worker that advertises this: an OLD worker has no case for them and would REBROADCAST the request to the room while settling nothing.  Against a NEW worker an old client simply never shows the tab (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `salvage: false` in liveflags un-advertises this AND refuses both acts (_salvageOff). */, gatherreq: true /* v2.3.3038: a resource's skill level is a real requirement (gathering.js GATHER_REQ_LVL: black steel Mining 5, clownfish Fishing 5, ...) -- the worker refuses extraction_start and node_strike below it.  The client gates its own refusal ("Need Mining Lv 5") and the level it draws over a node on this: against an OLD worker the flag is absent and every resource stays harvestable at level 1, as that worker allows -- refusing locally would only lock the player out of what the worker would pay.  Against a NEW worker an old client simply tries, and the worker refuses the harvest silently (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `gatherreq: false` in liveflags un-advertises this AND lifts the worker's gate (_gatherReqOff). */, hitladder: true /* v2.3.3229: THE HIT LADDER (gathering.js gatherHitRoll) -- the owner's "after the first level you get a 10% chance of hitting 1 number higher": each hit of a harvest or a cook is a ten-sided die read down from the skill level (level 3: 3 or 2 on 10% each, else 1; from level 11 the 1 is gone), where it was an even 1..level.  The worker rolls every hit either way and the client plays whatever plan it is sent, so nothing a harvest does reads this: the Skills panel's "Each hit" line does, to print the odds this worker rolls -- against an OLD worker (no flag) it prints 1..level, which is what that worker rolls, and an old client never asks (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `hitladder: false` in liveflags un-advertises this AND puts the dice back to 1..level for every plan rolled after it (_hitLadderOff). */, nodehp: true /* v2.3.3251: EACH TIER TWICE AS LONG AS THE ONE BEFORE (gathering.js GATHER_NODE_HP) -- a resource's HP by its type and tier (copper 10, iron 20, black steel 80, titanium 440, obsidian 1,680; pine and minnow 10, then 40, 220, 840, 2,480), where it was 5 x (tier + 1) for all. The worker sends every plan's own hp, so a harvest needs nothing of this; the game reads it only for the HP bar BEFORE a plan lands, on the timer and on a locked try (lifeSkills.js gatherNodeHp) -- against an OLD worker (no flag) it draws 5 x (tier + 1), which is what that worker rolls against, and an old client draws that anyway until the plan's hp replaces it one round trip later (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `nodehp: false` in liveflags un-advertises this AND puts every node back on 5 x (tier + 1) for each plan after it (_nodeHpOff). */, tierxp: !this._tierXpOff() /* v2.3.3251: EACH TIER PAYS TWICE THE XP OF THE ONE BEFORE (gathering.js GATHER_TIER_XP: 163, 326, 652, 1304, 2608 a harvest before its grade), as each now takes twice as long -- the owner's "Yes adjust the xp".  The worker pays it whatever the game shows; the game reads this only to predict the "+N Mining XP" a harvest pops (gameSystems.js harvestXpFor), and against an OLD worker (no flag) predicts that worker's old XP (deploy-order safety, rule 19).  Computed, not literal: `nodehp: false` turns it off too (_tierXpOff -- doubled XP for the old, quick HP would race a player through the top tiers), and `tierxp: false` in liveflags (lower case, TRAPS §117) un-advertises it AND puts every harvest back on the old XP. */, xpdecay: true /* v2.3.3251: XP FADES FOR WHAT IS 5+ LEVELS BELOW YOU (xpdecay.js) -- the owner's "make xp decay if you're trying to harvest lower level things.  This also applies to combat": a third of the XP at 5 levels below, 15% less each level past it, for a harvest (your skill against the resource's GATHER_REQ_LVL) and for a fight (the trained skill the XP goes into against the monster's level).  The worker applies it whatever the game shows; the game reads this only to predict a harvest's "+N Mining XP" and the Skills page's Full XP / Less XP lines, and against an OLD worker (no flag) predicts full XP (deploy-order safety, rule 19).  Lower case, a kill switch: `xpdecay: false` in liveflags un-advertises this AND pays full XP everywhere from the next harvest or hit (_xpDecayOff). */, farm: true /* v2.3.3127: the farm is the worker's (farm.js) -- the Feed & Seed window digs, plants, waters, fertilizes and harvests beds the worker owns, on its clock, and sells seeds and compost.  The client shows that window and sends farm_open / farm_act / farm_buy only against a worker that advertises this: an OLD worker has no case for them, so they would fall to the default branch and be REBROADCAST to the room while settling nothing -- and that worker's only farm is the browser-only panel, which the new window retires.  Against a NEW worker an old client keeps its old panel, whose plantings the echo undoes as they always did (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `farm: false` in liveflags un-advertises this AND answers every farm message with err 'off'; the beds keep their times (_farmOff). */, meals: true /* v2.3.3130: the Cookhouse makes a dish you CARRY (cooking.js, a cook_recipe with `carry` set) -- eaten (eat_request takes meal_* keys) or drunk (potion_drink takes brew_* keys) later, one meal and one brew at a time.  The client sends `carry` and stops predicting a buff only on this; against an OLD worker it cooks the old way (the buff at once, which that worker applies itself), and a new worker gives an old client's cook (no `carry`) the dish at once, so both orders work (rule 19).  `meals: false` in liveflags un-advertises it and refuses carry cooks (_mealsOff); dishes already in bags still eat and drink. */, cookRows: COOKING_RECIPES.length /* v2.3.3130: HOW MANY Cookhouse recipes this worker cooks (data.js COOKING_RECIPES; the index is the wire key).  The client offers a recipe, and Eat or Drink on the dish it makes, only below this number -- `meals` cannot say it: every worker from this one on advertises `meals`, and one with fewer recipes drops cook_recipe for a row it has not got (the review of the potato's dishes found a newer page offering an older worker's missing rows: the caps.gems lesson, TRAPS §9).  A number that only grows, never a kill switch: camelCase, so no live flag can be named it (TRAPS §117). */, farmCrops: FARM_CROP_IDS.length /* v2.3.3131: HOW MANY crops this worker grows (farm.js FARM_CROP_IDS, appended in the order they came).  The Feed & Seed window offers a crop's seeds and planting only below it -- caps.farm alone let a newer page offer an older worker's farm the potato and the pumpkin, whose buy then hung on "No answer yet" (review; TRAPS §9).  A number that only grows, never a kill switch. */, pvpbrew: true /* v2.3.3133: the damage brew is the WORKER's in a fight with a player too (combat.js _resolvePvPAttack): a PvP claim marked `nb: 1` is the hit WITHOUT the brew, and the worker multiplies the clamped claim by the brew it holds (_brewMul). The client claims that way only against a worker that advertises this; against an OLD worker it folds the brew into the claim as before, and an old client never sends `nb`, so nothing is ever multiplied twice or missed (deploy-order safety, rule 19).  Lowercase so it is a live flag: `pvpbrew: false` un-advertises it AND stops the multiplying (_pvpBrewOff). */, pvpheal: true /* v2.3.3133: one heal eaten at once (Garden Stew, cooked fish, the minnow bottle) per PVP_HEAL.GAP_MS while in a duel or within PVP_HEAL.WINDOW_MS of a hit with another player (cooking.js _pvpHealWait).  The worker refuses a bite early with the usual resend; the client holds its own bite back and says how long only against a worker that advertises this, so an old worker never sees a page refusing what it would allow.  `pvpheal: false` un-advertises it AND lifts the rule (_pvpHealOff). */, farmorders: true /* v2.3.3134: the Feed & Seed's order board (farmorders.js) -- three orders a day, farm_open carries the board as `orders` and farm_order {slot, day, id} delivers one for gold and Farming XP.  The client shows its Orders tab and sends farm_order only against a worker that advertises this: an OLD worker has no case for farm_order and would rebroadcast it to the room (deploy-order safety, rule 19).  Lowercase, a live flag: `farmorders: false` un-advertises it, answers farm_order with err 'off' and leaves the board out of farm_open (_farmOrdersOff). */, trapping: true /* v2.3.3120: pet trapping -- arm a trap on a Wheel monster, then kill it (trapping.js).  The client gates its TRAP pop-up, the mark and the shakes on this: against an OLD worker the flag is absent and none of it appears -- that worker has no case for trap_arm, so it would fall to the default branch and REBROADCAST the arm to the room while settling nothing.  Against a NEW worker an old client never sends one (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `trapping: false` in liveflags un-advertises this AND stops every arm and roll (_trappingOff). */, trapcraft: true /* v2.3.3120: box traps made from logs at the Woodworker (trapping.js make_traps).  The client gates its Traps tab and its send on this, for the same reason as `trapping`; `trapcraft: false` the kill switch (_trapcraftOff). */, petbook: true /* v2.3.3120: the pets record, pets:<pid> (petbook.js): pets_state at join and the Pets page's set active / name / release.  The client draws its pets from pets_state and gates the Pets page's actions on this; against an OLD worker the flag is absent, no pets_state comes, and the page shows the old lifeSkills.pets as before.  `petbook: false` the kill switch (_petbookOff): the page's actions stop, pets stay. */, codex: true /* v2.3.3209: the monster codex (codex.js): the worker counts each player's kills of each of the nine kinds, sends `codex_state` at join and `cx` on every combat_credit.  The Codex page's Monsters tab reads only that; against an old worker (no flag, no message) it says the codex opens after the next update.  `codex: false` in liveflags un-advertises this and stops the counting (_codexOff), what was learned staying readable (deploy-order safety, rule 19). */, killroll: true /* v2.3.3209: ONE ROLL A KILL (killroll.js) -- the owner: "Shouldn't these numbers not overlap each other?": a kill rolls one number, 1 to 10,000, and every drop that is not on every kill owns its own run of them, the rarest from 1, each at the chance it had.  Every recipient's combat_credit carries `roll` (and `rh`, the codex row id of the drop it landed on, when that drop is theirs).  The game shows the roll over the monster, and the codex's Roll column shows each drop's own numbers only against a worker that advertises this; an OLD worker rolls each drop on its own, so the column shows those (each drop 1 to its number).  `killroll: false` in liveflags un-advertises this AND puts every drop back on its own roll (_killRollOff), nothing sent (deploy-order safety, rule 19). */, petlevels: true /* v2.3.3121: pets earn XP while out with you, up to your Trapping level (petbook.js _petbookAddXp): a kill's combat_credit carries `pet: {id, lv, xp, gain, leveled, cap}`.  The client shows its pets' XP bars and the level-up line on this; against an OLD worker no pet earns anything and the bars stay hidden.  `petlevels: false` the kill switch (_petLevelsOff): no pet earns XP, levels kept. */, beastmaster: true /* v2.3.3121: Beastmaster Bro's quests (data.js beast_1..beast_4, the trapping objective types in quests.js _questObjectiveMet).  The client stands him by the Woodworker only on this (BroTown.jsx _spawnWheelNpcs): against an OLD worker his quests are unknown, an accept would be dropped and the hand-in never paid, so he is not there at all.  `beastmaster: false` un-advertises him (a joining client does not spawn him); quests already active still count and hand in. */, pettrade: true /* v2.3.3122: pets change hands -- the trade window's pet lane (trade2_pets), `kind: 'pet'` listings at the auction house (store.js), and the `pet` mail kind (inbox.js).  The client shows the lane and the Sell button on this; against an OLD worker a trade2_pets would be relayed as an unknown broadcast and a pet listing refused, so neither is offered.  `pettrade: false` the kill switch (petbook.js _petTradeOff): no new trade or listing; a pet already on its way still arrives. */, petwards: true /* v2.3.3123: the land ward (pet trapping, Phase 4) -- the pet out with you takes the edge off its own land's element on you (monsterstatus.js, petbook.js _petWard), and the hit's monster_attack says how much (`wd`).  The client shows the ward on the Pets page on this; the ward itself needs nothing from the client (an old one simply never says so).  `petwards: false` the kill switch: no ward anywhere. */, petshow: true /* v2.3.3123: the others see your pet (pet trapping, Phase 4) -- the pet out with each player rides their tick record as `pw` (tick.js playerWire, petbook.js petWireOf).  The client draws the others' pets only on this (entityRenderer _updatePeerPets), so the switch takes them off every screen at once; an old worker sends no `pw` and advertises nothing, so no one's pet is drawn.  `petshow: false` the kill switch (petbook.js _petShowOff): no `pw` on any record. */, pethouse: true /* v2.3.3123: more room in the Pet House for gold (pet trapping, Phase 4) -- pet_house_buy (petbook.js _handlePetHouseBuy).  The client shows the Pets page's "More room" button on this; against an OLD worker the message has no case and would be rebroadcast to the room, so it is never sent.  `pethouse: false` the kill switch (_petHouseOff): no more room sold. */, hardenmats: true /* v2.3.3139: hardening costs a MATERIAL and a doubling gold ladder (hardening.js HARDEN, hardenMaterialFor): the attempt at H(n) takes n of the weapon's own -- its metal's bars for a sword, its wood's hardened wood for a bow or a staff -- and 500 x 2^(n-1) gold.  The game shows those costs only against a worker that advertises this; against an OLD worker (or `hardenmats: false`, which un-advertises this AND puts the worker back on the old 500 x 4^H ladder, _hardenMatsOff) it shows the old ladder, which is what that worker charges. */, hardenedwood: true /* v2.3.3139: five logs into one hardened wood at the Woodworker (hardenedwood.js make_hardened_wood): the Woodworker's Harden tab, and with hardenmats a bow's or a staff's hardening.  `hardenedwood: false` un-advertises this, refuses every make, and puts bows and staffs back on hardening for gold alone. */, arenaap: true /* v2.3.3481: the Gladiator Arena's champion is paid ACHIEVEMENT POINTS (gladiator.js ARENA.CHAMPION_AP, 500) with the gold, in the same credit (inbox.js) -- the owner: "an arena winner should be included".  The arena's window promises the AP only against a worker that says this; `arenaap: false` in liveflags un-advertises it AND pays the champion gold alone (_arenaApOff). */, arenaapfirst: true /* v2.3.3488: THE CHAMPION'S POINTS ONCE A CHARACTER (inbox.js AP_ONCE, `aponce:<pid>`) -- the 500 AP are paid on a character's FIRST crown only; every later crown is the gold alone.  The arena's window says "for your first win" only against a worker that says this. */, hardenwoodskill: true /* v2.3.3481: a bow's or a staff's hardening asks for WOODWORKING, a sword's Blacksmithing (hardening.js _handleHardenWeapon) -- the owner: "Do woodworking".  The Woodworker's hardening line names the skill only against a worker that says this; `hardenwoodskill: false` in liveflags un-advertises it AND gates every weapon on Blacksmithing again (_hardenWoodSkillOff). */, hardenkeep: true /* v2.3.3529: A FAILED HARDENING KEEPS ITS LEVEL (hardening.js _handleHardenWeapon) -- the owner: "if you complete hardening 2 the worst that can happen is you just stay at hardening 2 and lose resources"; the gold and the bars or hardened wood are still taken.  The Blacksmith's and Woodworker's windows and the failure's words say "keep your level" only against a worker that says this (an older one still drops the weapon back).  `hardenkeep: false` in liveflags un-advertises it AND brings back the temper pity band (to H0 for the first 19 failures in a row). */, forgeladder: true /* v2.3.3524: THE FORGE'S LADDER (forgeladder.js) -- the owner's playtest notes: "'wood greatsword' is not an actual weapon in the game.  Make the beginning weapon a copper greatsword (requiring smithing lvl 1)", "Copper 1, iron 5, black steel 10 for smithing lvl req" and "Hardening should only require the same smithing level as it takes to smithing that item tier".  A worker that says this does not forge the wood tier, asks the table's new Smithing levels (copper 1, iron 5, black steel 10, five more a tier), asks of the forge's Melee what WEARING the blade asks, and asks of hardening the level that makes the weapon's tier; the game shows those numbers only against it, and the old ones against an older worker (src/data/forgeLadder.js, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `forgeladder: false` in liveflags un-advertises this AND puts all four back as they were (_forgeLadderOff). */, dailyspin: true /* v2.3.3140: the FREE DAILY SPIN at the Gambling Den (dailyrewards.js) -- daily_spin {opId} climbs a 50% ladder whose prize doubles each win, answered by rewards_state; the login pays nothing now (the owner found the chest window intrusive).  The client shows the spin and sends daily_spin only against a worker that advertises this: an OLD worker has no case for it and would REBROADCAST the request to the room while paying nothing.  Against a NEW worker an old client simply never sees a spin (deploy-order safety, rule 19).  Lower case so it is a kill switch the admin flags route can throw (TRAPS §117): `dailyspin: false` in liveflags un-advertises this AND refuses every spin (_spinOff). */, dailyquests: false /* v2.3.3140: three DAILY QUESTS and the SEASON track (dailyrewards.js) -- counted by the worker at the kill / gather / cook / smelt choke points and paid on completion; rewards_get, daily_reroll {i} and season_claim {tier|all} are the asks.  The client shows the Daily Rewards window and sends those only against a worker that advertises this (an OLD worker would rebroadcast them, rule 19).  v2.3.3400: PUT AWAY, the owner: "Remove the daily quests" -- false, so no page shows them; `dailyquests: true` in liveflags (spread below) brings them back, counting and all (_dqOff).  The season is no longer behind it: v2.3.3400, its own switch, `season`. */, season: false /* v2.3.3400: the SEASON track (dailyrewards.js) is DROPPED, the owner: "Yes drop the season" -- false, so no page shows its stars, tiers or claims, and the worker adds no star, takes no season_claim and mails every tier a player reached and never claimed the first time they are seen (_seOff, _seClose drop).  `season: true` in liveflags (spread below) brings it back where each player's record left it.  A page from before it shows the season it already drew, with nothing left to claim. */, clientoff: this._clientOffList() /* v2.3.3755: THE MEMORY SAVERS TURNED OFF for every phone (clientoff.js), as a comma list of their names ('' with none) -- one live flag a saver, `off_<name>: true`, set from the Test panel's Memory savers row; changed live, every phone is told at once (`client_off`).  A list, not a switch: an old phone ignores it and keeps its savers as its own address says. */, movepath: this._movePathOn() /* v2.3.3732: THE MESSAGE DIET (movepath.js) -- this worker glides any move marked `pd: 1` (its copy moved along the speed between a phone's moves), so a phone may send a steady walk about 5 times a second with its speed.  A phone marks its moves when caps.pathall below says so (v2.3.3744: by default) or its address asks (`?diet=1`).  Against an OLD worker the flag is absent and no phone marks a move; an old phone never marks one and is never glided (deploy-order safety, rule 19).  Lower case, the kill switch (TRAPS §117): `movepath: false` in liveflags un-advertises this, stops every glide from the next tick and tells every phone at once (`move_path`). */, pathall: this._movePathAll() /* v2.3.3732: the message diet for EVERY phone; v2.3.3744: ON by default (the owner: "Just turn the message diet on now I'll turn it off if I do not like"), off with `pathall: false` in liveflags (the Test panel's "Only ?diet=1 phones"), and never with `movepath: false`; changed live, every phone is told at once (`move_path`). */, movediet: true /* v2.3.3204: a steady walk on the Wheel's safe ground is sent every 66 ms, not 33 (src/game/moveDiet.js, wsClient.js moveDietOn): the rule is this worker's own steady hold (steadymovers.js), so what the phone keeps back is what the worker would have held -- and this worker never holds such a move a tick more (STEADY.SPACED_MS).  Against an OLD worker the phone sends every move as before.  Lower case, a kill switch: `movediet: false` in liveflags un-advertises this, and each phone sends every move again from its next join. */, spar: true /* v2.3.3265: SPARRING CLONES (spar.js) -- the test panel's /dev/spar brings clones of you (a sword, a bow, a staff) that fight you through the real PvP code; the panel shows its Sparring buttons only against a worker that says this, and the page lets you aim at a clone only from the worker's own spar_state.  `spar: false` in liveflags un-advertises this AND takes every live clone away on the next tick. */, alliance: true /* v2.3.3313: THE ALLIANCE (alliance.js, docs/specs/alliance.md) -- a party of 20 active members (played in the last 7 days, level 5+) is an alliance until it falls below 15: its leader names it and gives it a tag (alliance_name, once a day), declares 30-minute wars on another alliance fought in No man's land (alliance_war), and anyone asks for the board (alliance_board).  party_state carries `ally` and every member `act`.  The phone shows the alliance and sends those three only against a worker that says this.  `alliance: false` in liveflags un-advertises it and stops all of it; it needs `partykeep` (the stored party) as well, and the worker refuses with 'off' without it. */, clanparty: true /* v2.3.3321: CLANS ARE PARTIES NOW (clanparty.js) -- no new clans, every clan turned into a stored party once (its name and tag kept as a former clan's, worn below 20 too).  The phone points its clan windows to the Saloon only against a worker that says this (beside caps.partykeep); `clanparty: false` in liveflags un-advertises it AND leaves clans as they were. */, ..._liveFlags , ...(this._movePathOn() ? {} : { pathall: false }) /* v2.3.3732: the kill switch wins over `pathall: true` (movepath.js) */, ...(this._achvOff() ? { arenaap: false, arenaapfirst: false } : {}) /* v2.3.3527: the arena's AP are the Gladiator achievement's, so with `achievements: false` no crown pays them and its two caps say so, to a phone from before achievements too */, wheelsize: this._wheelLongNow() /* v2.3.3315: the Wheel this room plays, WHEEL_LONG times longer than one zone a tier (wheeltables.js): 5, or 1 under `wheel5x: false`.  AFTER the flags on purpose -- it says what the room spawned, which a flag of the same name must never contradict.  The phone draws the plan of this size (plan.js wheelSized); a worker that does not say it plays the short Wheel, as every worker before this one did (deploy-order safety, rule 19). */,
        /* v2.3.7468: ironwork beyond the three bars, shields and explicit
           late-game materials. Older pages continue sending recipe only. */
        armorforgefull: this._armorForgeFullOn() ? 1 : undefined,
        /* v2.3.7431: weapon_gem also accepts one shard for an empty weapon. */
        weaponshard: this._weaponGemOff() || this._weaponShardOff() ? undefined : 1,
        hardenlimit: this._hardenLimitOn() ? 1 : undefined,
        shardlesson: this._shardLessonOn() ? 1 : undefined,
        /* v2.3.4520: THE FREE-SWING TRIAL (freeswing.js): a phone that asked in its join (`fs`) swings its sword as often as it likes, each swing's damage its share of a full one; un-advertised under `freeswing: false` */
        freeSwing: this._freeSwingOn() ? 1 : undefined,
        /* v2.3.4615: THE PERFECT STRIKE (freeswing.js): on the trial, an attack timed to the full cycle is judged here (the sword's swing, the bow's arrow at its relay) and told as `pf: 1`; the phone draws its timing bar only against a worker that judges it */
        perfectStrike: this._freeSwingOn() ? 1 : undefined,
        /* v2.3.4801: THE BOW'S DRAW (drawgather.js): an arrow's relay may carry its draw (`dr`, ms) and its claims name it (`sw`); the worker lands its share of a full draw, bounded by its own clock, and judges the perfect draw.  Un-advertised under `bowdraw: false` (the phone plays today's bow) */
        bowDraw: this._bowDrawOn() ? 1 : undefined,
        /* v2.3.4801: THE STAFF'S GATHER (drawgather.js): a bolt's relay may carry its gather (`ga`, ms) and its claims name it (`sw`); its share, its stage (spark, orb, sphere: the splash and the ring of force).  Un-advertised under `staffgather: false` */
        staffGather: this._staffGatherOn() ? 1 : undefined,
        /* v2.3.5123: THE FIELD REPORT (report.js): the phone sends its smoothness (src/debug/report.js) only to a worker that says this; `report: false` in liveflags un-advertises it and drops what still comes -- lower case, a kill switch.  v2.3.5127: a count -- 2 takes the Speed test's card too (`reportspeed: false`: 1) */
        report: this._reportCap(),
        /* v2.3.5481: THE POWER INDEX ON THE BOARDS (power.js, card PW): every board row carries `powerIndex` {power, melee, bow, magic, v} and GET /api/leaderboard/top?category=power is the Power board.  The index's VERSION (POWER.V): the phone shows only rows of it.  `power: false` in liveflags un-advertises it and no report carries one. */
        power: this._powerCap(),
        /* v2.3.5484: THE STAT BOARDS (statboards.js, card PW): GET /api/leaderboard/top?category=pts_<stat> ranks the points allocated to each shared stat (and `pts_dmg` the weapons' damage points summed), from every board row's `statPoints`.  HOW MANY boards (STAT_BOARD_IDS, in order): a count that grows (TRAPS §9).  `statboards: false` in liveflags un-advertises it and no report carries the points. */
        statboards: this._statBoardsCap(),
        /* v2.3.6480 (card WHO PR 1): THE ACTOR (actor.js): the ledger's rows say who started them, and the day's book keeps test play apart.  Nothing a phone does changes; `actor: false` in the live flags un-advertises it and writes every row as before. */
        actor: actorOff(this) ? undefined : 1,
        /* v2.3.6481 (card WHO PR 2): THE SITTING'S CARD (sitting.js): a character's visit measured by the server and kept inside `_econ` (the last 32 closed); its `stint` carried across reconnects and deploys inside five quiet minutes.  Nothing a phone sees changes; `sitting: false` in the live flags un-advertises it and opens, closes and counts nothing. */
        sitting: sitOff(this) ? undefined : 1,
        /* v2.3.6482 (card WHO PR 3): THE OWNER'S PLAY RECORDED (playtrace.js): a test-mode sitting's first ten active minutes, one `play_trace:` row labelled human, in the league's trace form; test mode's checks run in shadow and say what they would refuse.  Nothing a player sees; needs the sitting's card; `playtrace: false` records nothing. */
        playtrace: (traceOff(this) || sitOff(this)) ? undefined : 1,
        /* v2.3.5546 (card K PR 9, 5194b): A REPEAT ACTS ONCE (reqonce.js): a value request carrying its request id (`reqId`) is answered once, a repeat getting the first answer again -- so the page may re-send a request it heard nothing back from with the same id (src/game/actions.js).  `reqonce: false` un-advertises it, and the page re-sends nothing */
        reqid: this._reqOnceOff() ? undefined : 1,
        /* v2.3.5196 (card K PR 11): A WEAPON NAMED BY ITS ID (gidnames.js): the nine requests that take a weapon from the stash read its `gid` beside its place, and refuse when the two disagree -- so the page sends it (src/game/actions.js GID_PLACE).  `gidnames: false` un-advertises it, and the place alone is read */
        gidnames: this._gidNamesOff() ? undefined : 1,
        /* v2.3.5900 (card K4 PR 1, step 4.2): THE HARVEST'S GRADE, JUDGED (harvestgrade.js): a perfect believed only after an honest gesture's time and at most 15 in any 20 strikes, else paid as good.  ON since v2.3.5906 (the owner's "Go recommended"; the live flag harvestgrade set false turns it off); advertised only while on.  The Test panel's "This worker" reads it, and (v2.3.5902) the phone says the grade paid when it differs from the one it showed (wsClient.js harvest_credit) */
        harvestGrade: this._harvestGradeOn() ? 1 : undefined,
        /* v2.3.5905 (card K4 PR 6): THE BOW'S PATH (bowshot.js, `bowpath`, ON since v2.3.5906; off with the live flag bowpath set false): a phone told this sends its arrow's relay at RELEASE with the line it flies, the line the worker then holds each claim to.  Advertised only while on */
        bowPath: this._bowPathOn() ? 1 : undefined,
        /* v2.3.6443 (card DG PR 4): THE WIRE DOOR HOLDS A FIELD TO ITS FORM (wire/door.js WIRE_FORM): a named field out of its form (`n: "5"`, `-5`, a 15,000-character id) is refused before any handler.  The page sends only fields in form, so it gates nothing on this: the Test panel reads it (CAP_GATES).  2 while the door only counts (`wireform: 'count'`), gone with `wireform: false` -- lower case, a kill switch */
        wireForm: this._wireFormMode() === 'on' ? 1 : (this._wireFormMode() === 'count' ? 2 : undefined),
        shieldshop: this._shieldShopOff() ? undefined : 1 /* v2.3.6800 (card SHOP): DIEGO SELLS A LOST PINE SHIELD (shop.js SHIELD_KEY) -- one, 100 coins, to a player a quest gave one who owns none; `shop_result` carries the piece.  `shieldshop: false` in the live flags un-advertises it, takes it off the shelf and refuses every buy. */,
        /* v2.3.6925 (card OG part 4): A PLAYER'S SHEET (sheet.js): your own ATK, DEF and ELO a style come as `power_sheet` (the join, then a build's change), and `sheet_ask {id}` answers `player_sheet` for one player in the world.  The index's version (POWER.V); `sheet: false` in the live flags un-advertises it -- lower case, a kill switch */
        sheet: this._sheetCap(),
        /* v2.3.7020 (card SPR PR 1): THE SPRINT'S OWN POOL (sprintpool.js): a sprint step comes off a pool of its own (SPRINT_POOL: 6 s of running, refilling in 6 s a second after the sprint ends, a quarter back after running dry), never off stamina, and holds stamina's regen off no longer.  The phone predicts the pool and stops predicting a stamina drain only against a worker that says this; `sprintpool: false` in the live flags un-advertises it and a sprint bills stamina as before.  Absent too with the sprint off whole (`sprint: false`). */
        sprintpool: this._sprintPoolOn() ? 1 : undefined,
        /* v2.3.7042 (card TRE part 4): THE PINES WHERE THE OAKS STOOD ARE SEEN BY ALL (card TRE parts 1-2; wheelzone.js _townPinesOn): the page draws the town's and the commons' pines for everyone, solid, and says "You need the axe" at one with no axe, only for a worker that says this; `townpines: false` in liveflags un-advertises it, refuses their cut and leaves them out of a Wheel spawned after -- lower case, a kill switch */
        townpines: this._townPinesOn() ? 1 : undefined,
        /* v2.3.6958 (card OG part 37): THE FISH WEIGHED AT THE CATCH (fishlog.js _fishWeighAtCatch): `harvest_credit.fish` carries `g`, `best` and `nb` (a personal best), and a fish caught since is never weighed again at Inspect.  The page shows the weight on its fish card only against it.  `fishcatchweigh: false` (or `fishweigh: false`) in the live flags: the catch is counted to weigh at Inspect, as before, and this is not advertised */
        fishcatchweigh: this._fishCatchWeighOn() ? 1 : undefined,
        /* v2.3.6981 (card PTS PR 2): SIX POINTS A LEVEL, ONE POT (prog3.js FREE_POINTS_PER_LEVEL): a level-up that raises your level mints six free points (`prog3.free`, `freeBy[cat]`), each for that weapon's stats or the character's; a weapon below your best mints its 3 as before.  The page shows one pot only to a worker that says this (card PTS PR 3); an older page shows the free points nowhere but still spends them (a character stat draws them after the shared pool).  `sixpoints: false` in the live flags (or `onelevel: false`) mints 3 + 3 again and un-advertises it; free points already minted stay spendable. */
        sixPoints: this._prog3SixOn() ? 1 : undefined,
        /* v2.3.6983 (card PTS PR 4): EVERY STAT HAS A PARTNER (partners.js STAT_PARTNERS): without its partner (a thing worn, or one pairing) a stat buys four fifths of what it buys with it -- in the worker's rolls, cuts and bars; the ceilings and honesty bounds read full strength.  The page shows each stat's partner only against a worker that says this (card PTS PR 6).  `partners: false` in the live flags puts every stat at full strength, as before, and un-advertises it. */
        partners: this._partnersOn() ? 1 : undefined,
        /* v2.3.6984 (card PTS PR 5): LUCK'S CRIT SIZE heads for x3.0, not x3.5 (ptsnumbers.js LUCK_DMG_MAX): the page's crit size (its Points window and its prediction) reads it only from a worker that says this.  `lucksize: false` in the live flags: x3.5 again, and un-advertised. */
        luckSize: this._luckSizeOn() ? 1 : undefined,
        /* v2.3.6984 (card PTS PR 5): A MAX MANA POINT COUNTS DOUBLE ON THE MANA LADDER (ptsnumbers.js MANA_POINT_WEIGHT: a block every 10 points; Magic levels every 20, as before): the page's blocks between echoes count it so only from a worker that says this.  `manarung: false`: every 20, and un-advertised. */
        manaRung: this._manaRungOn() ? 1 : undefined,
        /* v2.3.6984 (card PTS PR 5): THE BOW'S AND STAFF'S SHORT DEFAULT (ptsnumbers.js RANGED_PX 300, Range on those lanes to +150 %): the page flies its arrow and bolt that far only for a worker that says this; the worker's bounds allow either rule (hitproof.js _hitReachPx).  `shortranged: false`: 675 px and +55 %, and un-advertised. */
        shortRanged: this._shortRangedOn() ? 1 : undefined,
        /* v2.3.6987 (card PTS, part 9): A BLOCK COSTS STAMINA BY THE HIT (blockhit.js BLOCK_HIT): a blocked blow drains the bar by how hard it would have hit -- an ordinary hit of your level the old 10, at least 2, at most half the bar -- and a better shield loses less per point.  The page prices the Points window's guard and shows the shield's saving only from a worker that says this.  `blockbyhit: false` in the live flags: the flat 10 again, and this is off at the next join. */
        blockByHit: this._blockByHitOn() ? 1 : undefined,
        /* v2.3.6988 (card PTS, part 10): STAMINA MAKES A BLOCK CHEAPER (blockhit.js stamBlockMult): each Stamina point takes a little off every blocked hit (40 % at most, half of it by 10 points; with the shield's saving never below 35 % of the price).  The page's Points window prices its guard and says so only from a worker that says this.  `stamblock: false` in the live flags: part 9's price exactly, and this is off at the next join. */
        stamBlock: this._blockByHitOn() && this._stamBlockOn() ? 1 : undefined,
        /* v2.3.7002 (card FRM PR 2): FARMING ANYWHERE IN BROTOWN (farmspots.js, docs/specs/farm-anywhere.md): `farm_look` answers `farm_spots` (the town's plots, everyone's), and `farm_act` takes `spots` (the town's cells) beside `beds`, with `fill`.  A COUNT (TRAPS §9): 1 the town's plots; 2 (card FRM PR 3) the shovel sold at the Feed & Seed too.  `farmspots: false` in the live flags (or the farm off whole) un-advertises it, and every plot stays as it is in storage. */
        farmspots: this._farmSpotsCap(),
        furnish: this._furnishCap(),  /* v2.3.7471: the number of designs in the farmhouse */
        accuracy: this._accOn() /* v2.3.4545: ACCURACY (accuracy.js) -- the phone numbers its basic shots a weapon and sends the counts on `track` (`ac`) and each hit's shot (`sn`); `acc_request` answers `acc_state`; `accuracy: false` in liveflags un-advertises it and counts nothing -- lower case, a kill switch */ },
      // v2.3.1178: this session's private economy-endpoint token.
      // state_sync goes to the joining socket ONLY -- never broadcast.
      httpToken: session.httpToken,
      /* v2.3.1576: this player's verified Hemi Bro, restored above if the
         link is still fresh.  Sent on the joining socket so the badge
         survives a reconnect without re-prompting the wallet; peers learn it
         from the tick's playerWire instead.  ADDITIVE — an old client ignores
         the field. */
      bro: (this.playerState[session.id] && this.playerState[session.id].bro) || null,
      /* v2.3.3255: and how many Hemi Bros the linked wallet holds (the
         checkmark at 1 or more, the profile's number) -- 0 with no fresh link */
      broN: (this.playerState[session.id] && this.playerState[session.id].broN) || 0,
      /* v2.3.3430: this character is in test mode (testmode.js) -- the phone
         shows its tag.  Absent when off; an old phone ignores it. */
      testMode: this._testMode(this.playerState[session.id]) || undefined,
      players: this.getAllPlayerData(session),   /* v2.3.3276: a near-join session is told the players around it (nearjoin.js) */
      playerCount: this.getPlayerCount(),
      // v2.3.6210: an empty list clears spent or interrupted field combos.
      fieldWarnings: this._fieldWarnings(zoneMonsters, Date.now()),
      monsters: zoneMonsters.map(m => ({
        id: m.id, arch: m.arch, level: m.level, element: m.element,
        x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, dmg: m.dmg,
        xp: m.xp, gold: m.gold, spd: m.spd, emoji: m.emoji, color: m.color,
        alive: m.alive,
        /* v2.3.2295: who it is chasing at the moment you join -- the baseline
           the notice cue needs. Without it every monster already aggroed on
           you would read as having JUST noticed you the first time it moves.
           See tick.js. */
        tg: m.targetId || null,
        /* v2.3.1535: the variant this monster actually spawned as.  Until now
           the client re-derived it from ZONE_VARIANT_MAP, which maps a whole
           ARCHETYPE and so cannot express "7 green slimes and 1 blue one".
           The server already picks the variant per spawn, so it just says so.
           ADDITIVE and deploy-order safe both ways: an old client ignores the
           field, and a new client against an old worker sees it undefined and
           falls back to the archetype map exactly as before (every slime
           green -- degraded, never broken). */
        variant: m.variant || null,
        /* v2.3.2978: a Wheel monster's home zone (wheelzone.js) -- the client
           skins it by that zone, as in its own.  Absent everywhere else. */
        ...(m.home ? { home: m.home } : {}),
        /* v2.3.3556: a dungeon's boss says so (dungeon.js _dungeonSpawnBoss);
           v2.3.3558: a splitting one its splits done and in all (slimeboss.js) */
        ...(m._dungeonBoss ? { boss: 1, ...bossSplitWire(m) } : {}),
      })),
      /* v2.3.3318: only the monsters around this phone (wheelnear.js) -- so an
         empty list still means the worker runs this zone's monsters */
      ...(_joinNear ? { monstersNear: 1 } : {}),
      nodes: zoneNodes.map(n => ({
        id: n.id, nodeType: n.nodeType, x: n.x, y: n.y,
        tierLvl: n.tierLvl, alive: n.alive, respawnAt: n.respawnAt,
        /* v2.3.3012: a Wheel node's land (wheelzone.js).  Absent elsewhere. */
        ...(n.home ? { home: n.home } : {}),
      })),
      loot: zoneLootForJoin,
      monsterZone: joinZone,
      /* v2.3.4455: a body_place follows (bodytake.js): the phone holds its trip into the world for it */
      ...(_body ? { bodyPlace: 1 } : {}),
      /* v2.3.7020 (card SPR): the sprint's pool, only when it is not full
         (sprintpool.js _poolWire): a body taken back mid-fight keeps its
         player state and its pool with it; absent, the phone's is full */
      ...(_spw ? { sprintPool: _spw } : {}),
    });
    /* Authoritative rpg state sync -- the client overwrites its
       local R.coins / R.inventory with whatever's on the worker.
       Bootstrap-from-join (above) means this matches what the
       client just sent on the first connect, and matches the
       stored value on subsequent connects. */
    this._sendPlayerState(ws, msg.id);
    /* v2.3.4902: the same death, back inside its five seconds (life.js): the
       phone's death card, with the seconds left -- after its player_state, so
       the card lands on the body at 0.  The respawn tick does the rest. */
    {
      const _psJ = this.playerState[msg.id];
      const _lr = _psJ && _psJ._lifeResumed;
      if (_lr) {
        delete _psJ._lifeResumed;
        try { this._send(ws, { type: 'player_died', payload: { cause: _lr.cause, respawnInMs: _lr.ms, ...(_lr.keptBag ? { keptBag: 1 } : {}) } }); } catch (e) { /* the respawn's messages still stand it up */ }
      }
    }
    /* v2.3.4455: where the kept body stands, after its health (bodytake.js) */
    if (_body) this._bodyTakeSend(ws, msg.id);
    /* v2.3.4012: the reveals the join opened (revealbag.js), after the
       player's own state so they land on a bag that holds the pieces */
    this._revealBagSendJoin(ws, _revealJoin);
    /* v2.3.3140: the daily rewards (spin, quests, season), after the
       player's own state so the game draws them against the right purse */
    await this._drSendState(msg.id, null, ws);
    /* v2.3.3120: the pets record, after state_sync and player_state so it lands
       on a client that already has its caps (petbook.js). */
    this._petbookSend(msg.id);
    /* v2.3.3209: and the monster codex's counts, beside it (codex.js) */
    this._codexSend(msg.id);
    /* v2.3.3527: and the achievements, with what the sweep above granted */
    this._achvSend(msg.id, _achvRetro.length ? { retro: _achvRetro } : null);
    /* v2.3.1822's replay of a respawn the player was never told about stood
       here.  v2.3.4374: removed -- it read a flag off the state object this
       join had just built, which never carries it (index.js
       _tickPlayerRespawn). */
    /* v2.3.3713: an arena match this player is in, said again (gladiator.js
       _arenaOnRejoin) -- after state_sync */
    try { if (this._arenaOnRejoin) this._arenaOnRejoin(msg.id, ws); } catch (e) { /* the window's poll still shows the match */ }
    /* v2.3.4382: and a live duel and trade (rejoinresend.js) -- after
       state_sync for the party's reason below: a phone told
       caps.rejoinResend clears its copies there.  Sends only, no write. */
    try { this._rejoinResend(msg.id, ws); } catch (e) { /* the duel's and trade's own messages still reach it */ }
    // v2.3.1185: party roster re-send -- MUST stay after the state_sync
    // send above: clients clear their party HUD on every state_sync
    // (deploys wipe the in-memory roster; stale HUDs must not survive a
    // reconnect), so this echo is what restores a roster that DID
    // survive.  Also clears this member's 'away' grace flag.
    /* v2.3.3284: and reads a party that lasts from storage (party.js
       _partyLoad), so it is awaited: a storage read keeps the room's input
       gate shut, and nothing of this join waits on it but the lines below */
    try { await this._partyOnRejoin(msg.id); } catch (e) { /* the party shows at the next join */ }
    this.broadcastAll({ type: 'player_count', count: this.getPlayerCount() });
    /* v2.3.1620: force=true.  The `track` path is throttled now, so this
       is what guarantees a joining player shows on the board at once
       instead of waiting out the first interval -- and it primes
       session._lbSig, so the next track only writes if something really
       moved. */
    if (this._guestQuiet && this._guestQuiet(session.id)) session._lbAt = Infinity;   /* v2.3.5708: a quiet guest is not reported until it does something worth keeping (guestlazy.js) */
    else this.reportToLeaderboard(session, true);
    /* v2.3.3355: a new Login Key handed to a phone that came with the old
       one, or a new key's first use stamped (loginkeys.js) -- last, so the
       phone has its whole world before it is told; a failure here costs the
       join nothing (the next one tries again) */
    try { await this._keysAfterJoin(ws, msg.id, msg, _keyOut); } catch (e) { console.warn('[loginkeys] after join:', e && e.message); }
  },
};
