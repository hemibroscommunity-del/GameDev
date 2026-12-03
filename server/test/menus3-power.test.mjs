/* ═══ v2.3.6862: BRO · POWER'S RULES (card MN step 5; src/game/menus3Power.js) ═══
 *
 * The owner's Power draft, its rules played on the module itself.  This
 * suite imports nothing from server/src: it tests the page's own rules and
 * does not deploy.  The worker's spend it mirrors (server/src/prog3.js
 * _handleProg3Allocate) is READ, never imported: §3 plays the same cases a
 * worker would see and says what it would do.
 *
 *   1. THE LANES: four, in the owner's order; a forged lane is none; the
 *      weapon in hand's lane; what waits in each (a spare counts in all);
 *      where Power opens (the bar always the hand; else the hand unless it
 *      has nothing and another lane has);
 *   2. A STAGE: added only when the worker would take it (points, cap, a
 *      stat of that lane); a minus takes back the LAST of that stat only;
 *      the reset arrow clears; the counts;
 *   3. THE WORKER'S ORDER: a weapon point first, then a spare; a shared
 *      point first, then a spare; a weapon point never buys the body nor
 *      another weapon; a shared point never a weapon; the spare shared
 *      between lanes in the staged order; the pools left;
 *   4. THE PRUNE: a draft the game moved under keeps only what would still
 *      land, in order; an unchanged one is the same draft;
 *   5. APPLY: the game's existing payloads, one a point, in the draft's order
 *      (a weapon its cat; the body the named cat); a refused stage is never
 *      sent; the queue's steps (landed, refused, done);
 *   6. THE STEPS on a card: filled of the cap, staged after them; no cap, no
 *      false cap;
 *   7. THE ROAD: the face and the weapon bar open the built Power in the
 *      panel; the bar names the hand's lane;
 *   8. v2.3.6866, THE QUEUE ITSELF (the page's one copy, the gatekeeper's
 *      sitting 75): a run sends one point at a time and moves on when its
 *      stat rose; a point that lands AFTER the wait counts as landed and its
 *      stage leaves the draft (it was kept and sent twice: two spent for one
 *      staged); while it is unanswered one stage of its kind is held from
 *      Apply; a later landing proves an earlier silence a refusal; a reset
 *      ends a watch; leaving sends nothing more;
 *      v2.3.6879 (sitting 76): a watch ENDS -- its honest time after the
 *      send, a reconnect, leaving the page -- and the point is never sent
 *      again by it (8v-8z). */
import {
  POWER_LANES, powerLane, laneOfHeld, powerPools, powerWaiting, powerStartLane, draftOf, draftReplay, draftStage,
  draftUnstage, draftClear, draftCount, draftPrune, draftDraws, draftSends, draftLeft, sendLanded, queueStep, statSteps, POWER_DRAFT_MAX,
  queueFresh, queueBegin, queueSend, queueRead, queueEnd, queueCut, queueSendable, queueHeld, QUEUE_LATE_MAX,
} from '../../src/game/menus3Power.js';
/* v2.3.6879: the watch's end (read as a namespace, so on a main without it the cases fail, not the import) */
import * as POWER from '../../src/game/menus3Power.js';
const QUEUE_WATCH_MS = POWER.QUEUE_WATCH_MS;
const queueSync = POWER.queueSync || ((q) => ({ q, ended: 0 }));
const queueWatchEnds = POWER.queueWatchEnds || (() => undefined);
import { MENUS3_BUILT, menus3Route } from '../../src/game/menus3Router.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}

const ATK = ['range', 'dmg', 'aspd', 'luck', 'special', 'elem'];
const BODY = ['hp', 'def', 'mana', 'stam', 'dodge', 'move', 'eres'];
/* a character: points held per lane|stat, a cap per stat, the pools */
function C(pools, held, caps) {
  const h = held || {}, cp = caps || {};
  return {
    pools: powerPools(pools),
    pts: (l, s) => h[l + '|' + s] || 0,
    cap: (l, s) => (Object.prototype.hasOwnProperty.call(cp, s) ? cp[s] : Infinity),
    known: (l, s) => (l === 'body' ? BODY.includes(s) : ATK.includes(s)),
  };
}
const stageAll = (ctx, list) => { let d = draftClear(); const why = []; for (const [l, s] of list) { const r = draftStage(d, ctx, l, s); d = r.draft; why.push(r.no); } return { d, why }; };
const froms = (d, ctx) => draftReplay(d, ctx).map((s) => s.from);

/* ── 1. the lanes ── */
{
  check('1a four lanes, the owner\'s order', POWER_LANES.join() === 'sword,bow,staff,body');
  check('1b a lane is one of the four', powerLane('bow') === 'bow' && powerLane('Bow') === null && powerLane('__proto__') === null && powerLane(3) === null);
  check('1c the hand\'s lane', laneOfHeld('melee') === 'sword' && laneOfHeld('ranged') === 'bow' && laneOfHeld('staff') === 'staff' && laneOfHeld('bow') === 'bow' && laneOfHeld(undefined) === 'sword' && laneOfHeld('toString') === 'sword');
  const w = powerWaiting({ by: { sword: 2, bow: 0, staff: 1 }, shared: 3, spare: 1 });
  check('1d what waits: own + spare, the body shared + spare', w.sword === 3 && w.bow === 1 && w.staff === 2 && w.body === 4, w);
  const p = powerPools({ by: { sword: -3, bow: 'x', staff: 2.9 }, shared: NaN, spare: 1.5 });
  check('1e the pools read whole and never below 0', p.by.sword === 0 && p.by.bow === 0 && p.by.staff === 2 && p.shared === 0 && p.spare === 1, p);
  check('1f the bar opens the hand\'s lane, points or not', powerStartLane('ranged', { sword: 5, bow: 0 }, true) === 'bow');
  check('1g another entry: the hand while it has points', powerStartLane('ranged', { sword: 5, bow: 1 }, false) === 'bow');
  check('1h ...else the first lane with points', powerStartLane('ranged', { sword: 0, bow: 0, staff: 2, body: 4 }, false) === 'staff');
  check('1i ...the body when only it has', powerStartLane('melee', { body: 1 }, false) === 'body');
  check('1j ...and the hand when none has', powerStartLane('staff', {}, false) === 'staff' && powerStartLane('staff', null, false) === 'staff');
}

/* ── 2. a stage ── */
{
  const ctx = C({ by: { sword: 2 }, shared: 1 }, { 'sword|range': 3 }, { range: 5 });
  let r = draftStage(draftClear(), ctx, 'sword', 'range');
  check('2a a stage the worker takes is added', r.no === null && r.draft.length === 1 && r.draft[0].lane === 'sword' && r.draft[0].stat === 'range');
  r = draftStage(r.draft, ctx, 'sword', 'range');
  check('2b ...again up to its cap', r.no === null && draftCount(r.draft, 'sword', 'range') === 2);
  const r3 = draftStage(r.draft, ctx, 'sword', 'dmg');
  check('2c out of the weapon\'s points: refused with "points", the draft as it was', r3.no === 'points' && r3.draft.length === 2, r3);
  const ctx2 = C({ by: { sword: 9 } }, { 'sword|range': 3 }, { range: 5 });
  const a = stageAll(ctx2, [['sword', 'range'], ['sword', 'range'], ['sword', 'range']]);
  check('2d a stat at its cap is refused with "cap"', a.why.join() === ',,cap' && a.d.length === 2, a.why);
  check('2e a stat of another lane is refused ("stat")', draftStage(draftClear(), ctx, 'body', 'range').no === 'stat' && draftStage(draftClear(), ctx, 'sword', 'hp').no === 'stat');
  check('2f a forged lane or stat is refused', draftStage(draftClear(), ctx, 'axe', 'range').no === 'lane' && draftStage(draftClear(), ctx, 'sword', '').no === 'lane' && draftStage(draftClear(), ctx, 'sword', null).no === 'lane');
  const b = stageAll(C({ by: { sword: 5 }, shared: 5 }), [['sword', 'range'], ['body', 'hp'], ['sword', 'dmg'], ['sword', 'range'], ['body', 'hp']]).d;
  const u = draftUnstage(b, 'sword', 'range');
  check('2g the minus takes back the LAST of that stat', u.length === 4 && u.map((s) => s.stat).join() === 'range,hp,dmg,hp', u);
  check('2h ...only that lane\'s', draftUnstage(b, 'bow', 'range').length === 5);
  check('2i ...none staged: no change', draftUnstage(draftClear(), 'sword', 'range').length === 0);
  check('2j the reset arrow clears', draftClear().length === 0 && Object.isFrozen(draftClear()));
  check('2k the counts: all, a lane, a stat', draftCount(b) === 5 && draftCount(b, 'sword') === 3 && draftCount(b, 'body', 'hp') === 2 && draftCount(b, null, 'dmg') === 1);
  check('2l a draft is frozen', Object.isFrozen(b) && Object.isFrozen(b[0]));
  const forged = draftOf([{ lane: 'sword', stat: 'range' }, { lane: 'nope', stat: 'x' }, null, { lane: 'body' }, 'x']);
  check('2m a forged draft keeps only well-formed stages', forged.length === 1, forged);
  check('2n a draft has a bound', draftOf(Array.from({ length: POWER_DRAFT_MAX + 50 }, () => ({ lane: 'sword', stat: 'range' }))).length === POWER_DRAFT_MAX);
  check('2o nothing staged with no points', draftStage(draftClear(), C({}), 'sword', 'range').no === 'points' && draftStage(draftClear(), C({}), 'body', 'hp').no === 'points');
}

/* ── 3. the worker's order (server/src/prog3.js _handleProg3Allocate) ── */
{
  /* a weapon point first, then a spare */
  const c1 = C({ by: { sword: 1 }, spare: 1 });
  const d1 = stageAll(c1, [['sword', 'range'], ['sword', 'dmg']]).d;
  check('3a a weapon upgrade draws its weapon\'s point first, then a spare', froms(d1, c1).join() === 'weapon,spare', froms(d1, c1));
  /* a shared point first, then a spare */
  const c2 = C({ shared: 1, spare: 1 });
  const d2 = stageAll(c2, [['body', 'hp'], ['body', 'def']]).d;
  check('3b a body upgrade draws a shared point first, then a spare', froms(d2, c2).join() === 'shared,spare', froms(d2, c2));
  /* a weapon point never buys the body, nor another weapon */
  const c3 = C({ by: { sword: 3 } });
  check('3c a weapon\'s point never buys the body', draftStage(draftClear(), c3, 'body', 'hp').no === 'points');
  check('3d ...nor another weapon', draftStage(draftClear(), c3, 'bow', 'range').no === 'points');
  /* a shared point never buys a weapon */
  check('3e a shared point never buys a weapon', draftStage(draftClear(), C({ shared: 4 }), 'sword', 'range').no === 'points');
  /* the spare is shared between lanes, in the staged order */
  const c4 = C({ by: { sword: 0 }, shared: 0, spare: 1 });
  const a4 = stageAll(c4, [['sword', 'range'], ['body', 'hp']]);
  check('3f one spare: the first stage takes it, the second is refused', a4.why.join() === ',points' && froms(a4.d, c4).join() === 'spare', a4.why);
  const b4 = stageAll(c4, [['body', 'hp'], ['sword', 'range']]);
  check('3g ...the other order, the other way', b4.why.join() === ',points' && b4.d[0].lane === 'body', b4.why);
  /* the order matters: own points are kept for their own lane */
  const c5 = C({ by: { sword: 1 }, shared: 1, spare: 1 });
  const d5 = stageAll(c5, [['sword', 'range'], ['sword', 'range'], ['body', 'hp']]).d;
  check('3h own first, spare next, the body\'s shared untouched', froms(d5, c5).join() === 'weapon,spare,shared', froms(d5, c5));
  const L = draftLeft(d5, c5);
  check('3i the pools left after the draft', L.by.sword === 0 && L.shared === 0 && L.spare === 0, L);
  const dr = draftDraws(d5, c5);
  check('3j what each kind gives', dr.weapon.sword === 1 && dr.shared === 1 && dr.spare === 1 && dr.weapon.bow === 0, dr);
  /* a minus that frees an own point moves a later stage off the spare */
  const c6 = C({ by: { sword: 1 }, spare: 1 });
  const d6 = stageAll(c6, [['sword', 'range'], ['sword', 'dmg']]).d;
  const u6 = draftUnstage(d6, 'sword', 'range');
  check('3k unstaging replays: the later stage now draws the weapon\'s own', froms(u6, c6).join() === 'weapon', froms(u6, c6));
  /* the cap counts held + staged */
  const c7 = C({ by: { sword: 5 } }, { 'sword|luck': 4 }, { luck: 5 });
  const a7 = stageAll(c7, [['sword', 'luck'], ['sword', 'luck']]);
  check('3l the cap counts what is held and what is staged', a7.why.join() === ',cap', a7.why);
  check('3m a cap of 0 refuses', draftStage(draftClear(), C({ by: { sword: 5 } }, {}, { range: 0 }), 'sword', 'range').no === 'cap');
}

/* ── 4. the prune ── */
{
  const ctxA = C({ by: { sword: 2 }, shared: 1 });
  const d = stageAll(ctxA, [['sword', 'range'], ['body', 'hp'], ['sword', 'dmg']]).d;
  check('4a an unchanged game: the same draft', draftPrune(d, ctxA) === d);
  const ctxB = C({ by: { sword: 1 }, shared: 1 });
  const p = draftPrune(d, ctxB);
  check('4b fewer points: what would still land stays, in order', p.length === 2 && p[0].stat === 'range' && p[1].stat === 'hp', p);
  check('4c no points: empty', draftPrune(d, C({})).length === 0);
}

/* ── 5. apply ── */
{
  const ctx = C({ by: { sword: 1, bow: 1 }, shared: 1 });
  const d = stageAll(ctx, [['bow', 'luck'], ['body', 'hp'], ['sword', 'range']]).d;
  const s = draftSends(d, ctx, 'staff');
  check('5a one payload a point, in the draft\'s order', s.length === 3 && s[0].stat === 'luck' && s[0].cat === 'bow' && s[1].stat === 'hp' && s[1].cat === 'staff' && s[2].stat === 'range' && s[2].cat === 'sword', s);
  check('5b a payload is the existing request\'s two fields only', Object.keys(s[0]).sort().join() === 'cat,stat');
  check('5c a body stage names a weapon cat even when asked for junk', draftSends(d, ctx, 'body')[1].cat === 'sword');
  /* a stage the worker would refuse is never sent (a forged draft past the points) */
  const forged = draftOf([{ lane: 'sword', stat: 'range' }, { lane: 'sword', stat: 'range' }]);
  check('5d a refused stage is never sent', draftSends(forged, C({ by: { sword: 1 } }), 'sword').length === 1);
  check('5e an empty draft sends nothing', draftSends(draftClear(), ctx, 'sword').length === 0);
  check('5f landed when the stat\'s points rose', sendLanded(3, 4) && !sendLanded(3, 3) && !sendLanded(4, 3) && !sendLanded(undefined, undefined));
  check('5g the queue: next when landed', queueStep({ waiting: true, landed: true, left: 2 }) === 'send');
  check('5h ...done after the last', queueStep({ waiting: true, landed: true, left: 0 }) === 'done' && queueStep({ left: 0 }) === 'done');
  check('5i ...a refusal (no answer in the wait) stops it', queueStep({ waiting: true, landed: false, timedOut: true, left: 3 }) === 'stop');
  check('5j ...still waiting', queueStep({ waiting: true, landed: false, left: 3 }) === 'wait');
  check('5k ...nothing out: send while some are left', queueStep({ left: 1 }) === 'send');
}

/* ── 6. the steps on a card ── */
{
  const a = statSteps(3, 2, 8, 10);
  check('6a filled of the cap, staged after them', a.filled === 3 && a.staged === 2 && a.steps === 8 && a.cap === 8, a);
  const b = statSteps(0, 0, null, 10);
  check('6b no cap: no steps drawn, no false cap', b.cap === null && b.steps === 10 && b.filled === 0, b);
  const c = statSteps(50, 10, 100, 10);
  check('6c a long cap drawn in ten steps', c.steps === 10 && c.filled === 5 && c.staged === 1, c);
  const d = statSteps(8, 0, 8, 10);
  check('6d full', d.filled === 8 && d.staged === 0, d);
}

/* ── 7. the road ── */
{
  check('7a Power is built', MENUS3_BUILT.includes('power'));
  const f = menus3Route('hud.face', { built: MENUS3_BUILT, held: 'ranged' });
  check('7b the face opens the new Power in the panel', f.road === 'panel' && f.section === 'power' && f.menu === 'bro' && f.lane === undefined, f);
  const b = menus3Route('hud.weaponBar', { built: MENUS3_BUILT, held: 'ranged' });
  check('7c the weapon bar opens it on the hand\'s lane', b.road === 'panel' && b.lane === 'bow', b);
  check('7d ...a sword, a staff, unknown', menus3Route('hud.weaponBar', { built: MENUS3_BUILT, held: 'sword' }).lane === 'sword'
    && menus3Route('hud.weaponBar', { built: MENUS3_BUILT, held: 'staff' }).lane === 'staff'
    && menus3Route('hud.weaponBar', { built: MENUS3_BUILT, held: '__proto__' }).lane === 'sword');
  check('7e not built (?menus3 step 1\'s road): today\'s weapon page', menus3Route('hud.weaponBar', { held: 'ranged' }).road === 'weapon');
}

/* ── 8. the queue itself (v2.3.6866) ── */
{
  const held = Object.create(null);   /* lane|stat -> points: the character the worker sends */
  const pts = (l, st) => held[l + '|' + st] || 0;
  const A = { lane: 'sword', stat: 'range', cat: 'sword' }, B = { lane: 'body', stat: 'hp', cat: 'sword' };
  let draft = draftOf([{ lane: 'sword', stat: 'range' }, { lane: 'body', stat: 'hp' }]);
  let q = queueBegin(queueFresh(), [A, B]);
  check('8a a run begins on', q.on && q.i === 0 && !q.out && q.items.length === 2, q);
  let r = queueSend(q, pts); q = r.q;
  check('8b the first point goes, its stat\'s points kept', r.step === 'send' && r.send.stat === 'range' && r.send.cat === 'sword' && Object.keys(r.send).sort().join() === 'cat,stat' && q.out.before === 0, r);
  check('8c ...one at a time: nothing more while it is out', queueSend(q, pts).step === 'wait');
  r = queueRead(q, draft, pts); q = r.q;
  check('8d a reading where it has not risen: still waiting, the draft as it was', r.step === 'wait' && r.draft === draft && !r.landed.length, r);
  held['sword|range'] = 1;
  r = queueRead(q, draft, pts); q = r.q; draft = r.draft;
  check('8e it rose: landed, its stage left, the next to send', r.step === 'send' && q.placed === 1 && q.i === 1 && !q.out && draft.length === 1 && draft[0].stat === 'hp', { r, q });
  r = queueSend(q, pts); q = r.q;
  /* the wait runs out on the second: the point is WATCHED, never refused for good */
  const e = queueEnd(q); q = e.q;
  check('8f the wait ran out: the run stops, the point watched', !q.on && !q.out && q.late.length === 1 && e.held.stat === 'hp', q);
  check('8g ...its stage is HELD: Apply does not send it again', queueSendable(draft, q).length === 0 && queueHeld(draft, q) === 1);
  /* THE BUG (main 46740533): the worker takes it after the wait */
  held['body|hp'] = 1;
  r = queueRead(q, draft, pts); q = r.q; draft = r.draft;
  check('8h a point that lands after the wait counts as landed', r.landed.length === 1 && r.landed[0].late && q.placed === 2 && q.late.length === 0, r);
  check('8i ...and its stage leaves the draft: nothing is sent twice', draft.length === 0 && queueSendable(draft, q).length === 0, draft);
  /* two staged on one stat, the first unanswered: one rise counts once, the earlier first */
  held['sword|range'] = 3;
  let d2 = draftOf([{ lane: 'sword', stat: 'range' }, { lane: 'sword', stat: 'range' }]);
  let q2 = queueBegin(queueFresh(), [A]);
  q2 = queueSend(q2, pts).q; q2 = queueEnd(q2).q;
  check('8j one of two held; the other may go', queueSendable(d2, q2).length === 1 && queueHeld(d2, q2) === 1);
  q2 = queueBegin(q2, [A]); q2 = queueSend(q2, pts).q;
  held['sword|range'] = 4;
  r = queueRead(q2, d2, pts); q2 = r.q; d2 = r.draft;
  check('8k one rise, two out: the earlier lands, the later still waits', r.landed.length === 1 && r.landed[0].late && q2.out && q2.out.before === 4 && d2.length === 1 && r.step === 'wait', { r, q2 });
  r = queueRead(q2, d2, pts);
  check('8l ...the same reading again lands nothing', r.landed.length === 0 && r.step === 'wait', r);
  held['sword|range'] = 5;
  r = queueRead(q2, d2, pts); q2 = r.q; d2 = r.draft;
  check('8m ...its own rise lands it', r.landed.length === 1 && !r.landed[0].late && r.step === 'done' && !q2.on && d2.length === 0, r);
  /* a later send landed while a watched one never rose: the worker refused that one (it answers in order) */
  let q3 = queueBegin(queueFresh(), [B]); q3 = queueSend(q3, pts).q; q3 = queueEnd(q3).q;
  const d3 = draftOf([{ lane: 'body', stat: 'hp' }, { lane: 'sword', stat: 'range' }]);
  check('8n the unanswered hp is held', queueSendable(d3, q3).length === 1 && queueSendable(d3, q3)[0].stat === 'range');
  q3 = queueBegin(q3, [A]); q3 = queueSend(q3, pts).q;
  held['sword|range'] = 6;
  r = queueRead(q3, d3, pts); q3 = r.q;
  check('8o a later point landed, the hp never rose: refused, its stage free again', q3.late.length === 0 && r.draft.length === 1 && queueSendable(r.draft, q3).length === 1 && r.draft[0].stat === 'hp', { r, q3 });
  /* a reset under a watch ends it, nothing counted */
  let q4 = queueBegin(queueFresh(), [B]); q4 = queueSend(q4, pts).q; q4 = queueEnd(q4).q;
  held['body|hp'] = 0;
  r = queueRead(q4, draftOf([{ lane: 'body', stat: 'hp' }]), pts);
  check('8p a reset ends the watch: nothing landed, the stage free', r.q.late.length === 0 && r.landed.length === 0 && r.draft.length === 1, r);
  /* leaving: the point out finishes, nothing more */
  held['body|hp'] = 1;
  let q5 = queueBegin(queueFresh(), [A, B, A]); q5 = queueSend(q5, pts).q; q5 = queueCut(q5);
  check('8q leaving keeps only the point out', q5.items.length === 1 && q5.on);
  held['sword|range'] = 7;
  r = queueRead(q5, draftClear(), pts);
  check('8r ...it lands into an empty draft: done, nothing more sent', r.step === 'done' && !r.q.on && r.q.placed === 1 && queueSend(r.q, pts).step === 'idle', r);
  check('8s a run going: a second Apply is no change; nothing to send: none', queueBegin(q5, [B]) === q5 && queueBegin(queueFresh(), []).on === false);
  /* the watches are bounded */
  let q6 = queueFresh();
  for (let i = 0; i < QUEUE_LATE_MAX + 10; i++) { q6 = queueBegin(q6, [A]); q6 = queueSend(q6, pts).q; q6 = queueEnd(q6).q; }
  check('8t the watches are bounded', q6.late.length === QUEUE_LATE_MAX);
  check('8u everything frozen', Object.isFrozen(q6) && Object.isFrozen(q6.late) && Object.isFrozen(q6.late[0]) && Object.isFrozen(r.draft));
}

/* ── 8v-8z. v2.3.6879: THE WATCH ENDS (the gatekeeper's sitting 76 on #2445).
   A point lost in the wait was watched for ever, and the page's queue outlives
   the page: that stat's stages held, Apply sent 0, until a reload.  A watch
   ends on its honest time, a reconnect and leaving -- and NEVER by sending the
   point again (sitting 75's bug: two spent for one staged). ── */
{
  const held = Object.create(null);
  const pts = (l, st) => held[l + '|' + st] || 0;
  const B = { lane: 'body', stat: 'hp', cat: 'sword' };
  const T0 = 1000000;
  const watched = () => { let q = queueBegin(queueFresh(), [B]); q = queueSend(q, pts, T0).q; return queueEnd(q).q; };
  const d = draftOf([{ lane: 'body', stat: 'hp' }, { lane: 'body', stat: 'hp' }]);
  /* its honest time: still held just before, freed after, and nothing sent */
  let q = watched();
  check('8v a lost point is held while its time runs', queueSendable(d, q, T0 + QUEUE_WATCH_MS - 1).length === 1 && queueRead(q, d, pts, T0 + QUEUE_WATCH_MS - 1).q.late.length === 1);
  let r = queueRead(q, d, pts, T0 + QUEUE_WATCH_MS);
  check('8w ...and past it the watch ends: its stage is free, the draft kept, nothing sent', r.q.late.length === 0 && queueSendable(r.draft, r.q, T0 + QUEUE_WATCH_MS).length === 2
    && queueSendable(d, q, T0 + QUEUE_WATCH_MS).length === 2 && r.landed.length === 0 && !r.q.on && !r.q.out && queueSend(r.q, pts, T0 + QUEUE_WATCH_MS).send === null, r);
  check('8w2 ...honest: past the connection\'s own watches on a spend (7 s silent, 15 s dead)', QUEUE_WATCH_MS >= 15000 && QUEUE_WATCH_MS <= 60000 && queueWatchEnds(q) === T0 + QUEUE_WATCH_MS && queueWatchEnds(queueFresh()) === null);
  /* a late landing inside its time still counts once (sitting 75's mend kept) */
  held['body|hp'] = 1;
  r = queueRead(q, d, pts, T0 + QUEUE_WATCH_MS - 1);
  check('8x a point landing inside its time still counts, its stage leaves', r.landed.length === 1 && r.draft.length === 1 && r.q.placed === 1 && r.q.late.length === 0, r);
  held['body|hp'] = 0;
  /* a reconnect: the worker's record is the truth */
  q = watched();
  let y = queueSync(q);
  check('8y a reconnect ends every watch: the stage free, nothing sent again', y.q.late.length === 0 && y.ended === 1 && queueSendable(d, y.q).length === 2 && queueSend(y.q, pts).send === null, y);
  let q7 = queueBegin(queueFresh(), [B, B]); q7 = queueSend(q7, pts, T0).q;
  y = queueSync(q7);
  check('8y2 ...a run going stops with its point out let go, never re-sent', !y.q.on && !y.q.out && y.ended === 1 && queueSend(y.q, pts).send === null && queueSync(queueFresh()).ended === 0, y);
  /* leaving the page */
  q = watched();
  const c = queueCut(q);
  check('8z leaving ends the watches: the next visit\'s stages are not held', c.late.length === 0 && queueSendable(d, c).length === 2 && queueHeld(d, c) === 0 && queueSend(c, pts).send === null, c);
  let q8 = queueBegin(queueFresh(), [B, B]); q8 = queueSend(q8, pts, T0).q; q8 = queueEnd(q8).q;
  q8 = queueBegin(q8, [B, B]); q8 = queueSend(q8, pts, T0 + 5).q;
  const c8 = queueCut(q8);
  check('8z2 ...a run going keeps only its point out (with its own time), the old watch ended', c8.on && c8.items.length === 1 && c8.out && c8.out.at === T0 + 5 && c8.late.length === 0, c8);
}

// ── 9. v2.3.6990: the open page keeps up (powerSeenKey; sitting 81's debt) ──
// Break: a worn piece, the hand, the mana blocks or a partner's answer left
// out of the key -> its check below FAILS (the page would stay stale).
{
  const base = () => ({ activeSlot: 'melee', manaBlocks: 2, weapon: { name: 'Copper Greatsword', type: 'greatsword', tierMult: 1.5, hardness: 0 },
    rangedWeapon: { name: 'Ash Bow', type: 'bow', tierMult: 1.5 }, staffWeapon: null, armor: { name: 'Iron Torso' }, legsArmor: null, shield: null, amulet: null });
  let world = { meal: false, pet: false };
  const has = (st, c) => (st === 'hp' ? world.meal : st === 'eres' ? world.pet : st === 'luck' ? !!(c === 'sword' && false) : false);
  const k0 = POWER.powerSeenKey(base(), has);
  const moved = (name, change) => { const r = base(); change(r); return check('9 the key moves: ' + name, POWER.powerSeenKey(r, has) !== k0); };
  check('9 the same character gives the same key (a look that draws nothing)', POWER.powerSeenKey(base(), has) === k0 && k0.length > 0, k0);
  moved('a sword put on', (r) => { r.weapon = { name: 'Iron Greatsword', type: 'greatsword', tierMult: 2.2 }; });
  moved('the sword taken off', (r) => { r.weapon = null; });
  moved('the sword hardened (Luck\'s partner)', (r) => { r.weapon.hardness = 1; });
  moved('a gem set in the bow (Elemental, Speed, Range)', (r) => { r.rangedWeapon.element1 = 'storm'; });
  moved('a shield on the arm (Stamina, Dodge)', (r) => { r.shield = { name: 'Pine Shield' }; });
  moved('the chest armour off (Defense)', (r) => { r.armor = null; });
  moved('legs on (Move Speed)', (r) => { r.legsArmor = { name: 'Black Steel Greaves' }; });
  moved('an amulet on (Max Mana)', (r) => { r.amulet = { name: 'Flame Amulet' }; });
  moved('the hand switched to the bow', (r) => { r.activeSlot = 'ranged'; });
  moved('the mana blocks grew (Special)', (r) => { r.manaBlocks = 4; });
  world = { meal: true, pet: false };
  check('9 the key moves: a meal began (Max HP\'s partner, read through has)', POWER.powerSeenKey(base(), has) !== k0);
  world = { meal: false, pet: true };
  check('9 the key moves: a pet came out (Resist\'s partner)', POWER.powerSeenKey(base(), has) !== k0);
  world = { meal: false, pet: false };
  check('9 no partner reader (no cap): the key is the gear alone, still steady', POWER.powerSeenKey(base()) === POWER.powerSeenKey(base()) && POWER.powerSeenKey(base()) !== POWER.powerSeenKey({ ...base(), weapon: null }));
  check('9 nothing to read: an empty key, never a throw', POWER.powerSeenKey(null, has) === '' && POWER.powerSeenKey(undefined) === '');
}

console.log(`menus3-power: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
