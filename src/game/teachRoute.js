/* ═══ v2.3.7191 (card PERF PR 12): HOW LONG THE TEACHING KEEPS THE QUEST ROAD'S ANSWER ═══
 *
 * The first-time teaching (ui/deskTeach.js: the gold rings on a quest's
 * resource, the arrow on the screen's edge, the minimap's pulsing marks)
 * asks the quest road where it leads (questRoute.js questRoutePoint) five
 * times a second.  v2.3.7182 kept the answer while "zone | the player's
 * 48 px cell | quests | the nodes' count" and the node list stayed the same.
 * Its quests term read `S.rpg.quests.active`, a shape nothing writes (the
 * quests are `rpg._quests`, id to status), so it was always empty, and the
 * answer was kept for as long as the player stood in one cell.  Read from
 * the code, not seen on a phone: a new player who lands the fish of "fish,
 * then a log" keeps the rings on the water and the fishing marks pulsing
 * until he walks a cell, and a quest taken, tracked or made ready while
 * standing changes nothing either.
 *
 * What the road's answer depends on cannot all be named: each quest's own
 * `check(rpg, S)` and each step's `done(inv, S)` are any function of the
 * character and the state (a trap set, a campfire lit), a node's `alive`
 * flag flips in place, and "you are there" is a 160 px line that crosses a
 * cell.  So the rule is two things together:
 *   1. a KEY of what can be named: the zone, the 48 px cell, the nodes'
 *      count, the quests' statuses, the worker's quest counters, the tracked
 *      quest, the level (a quest above yours leads last), whether the
 *      worker's record is in, and the bag (a step is most often "hold N of
 *      something").  A change of any is asked at once, on the next look;
 *   2. a LIFE: a kept answer is used for TEACH_ROUTE_LIFE_MS at most.  What
 *      no key names is then a second late at the worst, where v2.3.7182 left
 *      it until a walk.
 * At rest that is one ask a second where there were five before v2.3.7182:
 * the saving stays (the minimap and the ground ask the same road every frame
 * and are not this file's to change).
 *
 * No imports: server/test/teach-route.test.mjs reads it in node.  The caller
 * keeps the answer; these only say what its key is and whether it still
 * holds.
 */

/** The longest a kept answer is used, in ms (the teaching looks every 200). */
export const TEACH_ROUTE_LIFE_MS = 1000;

/* a table of id to value (a count, or a quest's status word), as text: every
   id that holds one */
function marks(o) {
  let s = '';
  if (o) { for (const k in o) { if (o[k]) s += k + ':' + o[k] + ';'; } }
  return s;
}

/** The key of what the quest road's answer can be named by.  `S` the game's
 *  state; `tracked` the tracked quest's id (trackedQuest.js trackedQuestId). */
export function teachRouteKey(S, tracked) {
  const R = (S && S.rpg) || null;
  const P = (S && S.player) || null;
  return ((S && S.currentZone) || '')
    + '|' + (P ? ((P.x / 48) | 0) + ',' + ((P.y / 48) | 0) : '-')
    + '|' + ((S && S.gatherNodes) ? S.gatherNodes.length : 0)
    + '|' + (tracked || '')
    + '|' + ((R && R.level) || 0) + ((S && S._rpgFromServer === false) ? 'w' : '')
    + '|' + marks(R && R._quests)
    + '|' + marks(R && R._questKills)
    + '|' + marks(R && R.inventory);
}

/** Is the kept answer `c` ({ key, nodes, at }) still the one to use at `now`?
 *  Only with the same key, the same node list, and younger than its life (a
 *  clock set back asks again). */
export function teachRouteKept(c, key, nodes, now) {
  if (!c || c.key !== key || c.nodes !== nodes) return false;
  const age = now - c.at;
  return age >= 0 && age < TEACH_ROUTE_LIFE_MS;
}

/** v2.3.7198: 4-cell ring cache (TRAPS §343, mirroring hereCells.js) for 60 Hz
 *  minimap callers of questRoutePoint. Holds up to 4 recent keys so sub-pixel
 *  shifts between passes or cell corners stay O(1) while expiring after
 *  TEACH_ROUTE_LIFE_MS (1 s) or any quest/bag/node change. */
export function teachRoute4(ring, S, tracked, now, computeFn) {
  const key = teachRouteKey(S, tracked);
  const nodes = S ? S.gatherNodes : null;
  for (let i = 0; i < ring.length; i++) {
    const e = ring[i];
    if (e.key === key && e.nodes === nodes) {
      const age = now - e.at;
      if (age >= 0 && age < TEACH_ROUTE_LIFE_MS) return e.pt;
      e.pt = computeFn();
      e.at = now;
      return e.pt;
    }
  }
  const pt = computeFn();
  if (ring.length >= 4) ring.shift();
  ring.push({ key, nodes, at: now, pt });
  return pt;
}

