/* ═══ v2.3.4011: A MONSTER MOVE'S OWN PARTS, ON THE PHONE ═══
 * (spec: docs/specs/monster-moves.md; the worker: server/src/monstermoves.js)
 *
 * gameEvents.js's `monster_ability` case draws every telegraphed attack the
 * same way: a warning on the ground that fills as the wind-up runs, the body
 * throbbing (and its element swirling, elemWindup), a wind-up sound; then a
 * ring and a shake where it lands, or MISS.  The moves of the tiers past the
 * first ride that, their warning's shape on the ring (moveGeometry,
 * telegraphShapes.js).  This handles the two parts that are not a warning or
 * a landing, and says so (true: the case is done with the event):
 *
 *   enrage   an elder under 30% of its bar: a growl and a small shake near
 *            it (the red pulse is the body's tint, worked out from its bar:
 *            src/game/monsterMoves.js enrageTint)
 *   volley   its release: each ball flown from the thrower to where it lands,
 *            on the same display-only path as a snowball (game/projectiles.js
 *            with `displayOnly`: the worker deals each ball's blow)
 *
 * Gated on the worker's cap: an event no worker of today sends draws nothing.
 * And `moveColor`: a move's warning is in its monster's element colour. */
import { noteSpines } from '../game/pufferCues.js';
import { earVol } from '../game/hitSounds.js';
import { BT_AUDIO } from '../data/gameDisplay.js';
import { markVolleyLandings, noteGroundWarning } from '../game/fieldWarnings.js';
import { noteFieldAim } from '../game/fieldFacing.js';
import { ELEMENTS } from '@/data/elements.js';
import { cueAt } from '@/game/eventSounds.js';
import { movesCapOn, volleyBalls, MOVE_KINDS } from '@/game/monsterMoves.js';
import { resetOn } from '@/game/resetOn.js';   /* v2.3.5207: the balls and the warnings stay in their place (card L) */
import { monsterById } from './entityIndex.js';

/* ═══ v2.3.5207: A PLACE'S HAZARDS STAY IN IT (card L) ═══
   Three lists filled from the worker's events (here, and gameEvents.js's
   monster_ability and hit cases), drawn in world pixels and carrying no
   place: the monsters' balls in flight, a monster's warning on the ground and
   the impact rings.  Some ways of changing place emptied the balls by hand (a
   dungeon's way in and out, zoneTransitions'); the respawn and the farm trip
   did not, and no way emptied the warnings or the rings, which ran out their
   own clocks on the new map.  The zone's door (resetOn.js) empties all
   three; the hand-written wipes stay.  `?wirereset=0` leaves them as before.
   (Here, not in gameEvents.js, which is at its line in four-lines.test.) */
function leavePlaceHazards(S) {
  S.slimeProjectiles = [];
  S._telegraphZones = [];
  S._impactRings = [];
}
resetOn('zone', leavePlaceHazards, 'wire');

function monsterOf(S, id) {
  return (S && S.monsters) ? monsterById(S.monsters, id) : null;
}

/** A move's warning colour: its monster's element's (ELEMENTS), else `dflt`. */
export function moveColor(S, payload, dflt) {
  if (!payload || MOVE_KINDS.indexOf(payload.ability) < 0 || !movesCapOn()) return dflt;
  const m = monsterOf(S, payload.monsterId);
  const e = m && m.element && Object.prototype.hasOwnProperty.call(ELEMENTS, m.element) ? ELEMENTS[m.element] : null;
  return (e && e.color) || dflt;
}

/** The parts of a move that are not its warning or its landing.  True when
 *  the event is handled (the case breaks). */
export function monsterMoveEvent(S, payload) {
  if (!payload) return false;
  /* this socket's worker (the noted caps are the same object, moveKindOn) */
  const can = !!(S && S._serverCaps && S._serverCaps.monstermoves === true) && movesCapOn();
  if (can && payload.quill && payload.ability === 'combo') {
    const m = monsterOf(S, payload.monsterId), now = Date.now();
    if (noteSpines(S, m, payload, now)) {
      const draw = payload.quill === 'draw';
      if (draw || payload.quill === 'fire') {
        const volume = earVol(S, payload.ax, payload.ay);
        const key = draw ? 'puffer-draw' : 'puffer-release';
        if (volume > 0 && !BT_AUDIO.muted) {
          // Only warm the pair inside earshot. Never replay a late tell.
          if (draw) BT_AUDIO.loadSample('puffer-release', '/sfx/monster/puffer-release.mp3');
          BT_AUDIO.loadSample(key, '/sfx/monster/' + key + '.mp3').then(() => {
            if (Date.now() - now < 145 && m.alive && S.currentZone === payload.zone)
              BT_AUDIO.play(key, { vol: volume * .72, rate: draw ? 1.12 : 1 });
          });
        }
      }
      // During a cold load retain the normal warning until art arrives.
      if (!draw || m._paintedLook === 'M026') return true;
    }
  }
  if (payload.phase === 'windup' || payload.phase === 'telegraph' || payload.ability === 'burst') {
    const m = monsterOf(S, payload.monsterId), now = Date.now();
    if (payload.ability !== 'burst') noteFieldAim(m, payload, now);
    if (S) noteGroundWarning(S, m, payload, now);
  }
  if (payload.ability === 'enrage') {
    if (!can || !S.player) return true;
    const m = monsterOf(S, payload.monsterId);
    const x = typeof payload.x === 'number' ? payload.x : (m ? m.x : S.player.x);
    const y = typeof payload.y === 'number' ? payload.y : (m ? m.y : S.player.y);
    const dx = x - S.player.x, dy = y - S.player.y;
    if (dx * dx + dy * dy < 500 * 500) S.screenShake = Math.max(S.screenShake || 0, 4);
    try { cueAt(S, 'bossEnrage', x, y); } catch (e) { /* sound only */ }
    return true;
  }
  if (payload.ability === 'volley' && payload.phase === 'execute' && payload.release) {
    const balls = can ? volleyBalls(payload) : [];
    if (!balls.length) return true;
    if (!S.slimeProjectiles) S.slimeProjectiles = [];
    const m = monsterOf(S, payload.monsterId);
    if (m) m._throwReleaseAt = Date.now();
    const ms = Math.max(1, Math.min(3000, Number(payload.travelMs) || 650));
    markVolleyLandings(S, payload, balls, ms);
    const frames = Math.max(1, Math.round((ms / 1000) * 60));
    const kind = payload.ball === 'slime' ? 'slime' : 'snowball';
    for (const b of balls) {
      const dx = b.tx - b.x, dy = b.ty - b.y;
      S.slimeProjectiles.push({
        x: b.x, y: b.y, ang: Math.atan2(dy, dx), speed: Math.sqrt(dx * dx + dy * dy) / frames, life: frames,
        propStopT: null, displayOnly: true, ownerId: payload.monsterId, rawDmg: 0, kind, ts: Date.now(),
        shooterArch: m ? (m.archetype || m.type || null) : null, _fxLife0: frames, _fxFrames: frames,
      });
    }
    try { cueAt(S, kind === 'snowball' ? 'throwSnow' : 'throwGoo', balls[0].x, balls[0].y); } catch (e) { /* sound only */ }
    return true;
  }
  return false;
}
