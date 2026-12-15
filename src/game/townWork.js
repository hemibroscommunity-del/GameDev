/* ═══ v2.3.7005: WORKING A PLOT IN TOWN (card FRM PR 5) ═══
 *
 * The owner, 2026-12-02: "I'm thinking of allowing farming anywhere in
 * Brotown just dig up wherever with a shovel and do normal planting
 * process."  docs/specs/farm-anywhere.md (part 1 how it plays, §7 and §8).
 *
 * Your farm's beds are worked where they lie (game/farmWalk.js); a town plot
 * is worked the same way, with the same moves, sounds and words:
 *
 *   - the cell your work is aimed at is the one a half cell in front of your
 *     boots (game/townPlots.js digAheadCell); what a press there would do is
 *     S._nearPlot ({ c, step, fill, why, square, x, y }, townPlots.js
 *     plotChoice): Dig on grass you may dig (the shovel in the bag, a plot to
 *     spare, the mask's bit), the next step on a plot of yours (farmWork.js
 *     bedNext, the farm's own order), Fill in beside it on one not planted;
 *     nothing on another's plot, a road, a door's steps;
 *   - worked out when the aimed cell, the town's copy, the shovel or the
 *     count of your plots changes, and once a second for a crop turning ripe
 *     (never a whole look a frame: TRAPS §343); the dig square
 *     (rendering/townPlots.js) and the Dig button (ui/mobile/FarmBedPrompt)
 *     draw from it;
 *   - the farm's button (FarmBedPrompt), the right stick's tap and E
 *     (desktopControls interactKind / runInteract), and a tap on your plot
 *     (BroTown's bed tap asks tapTownPlotAtCss) each call startTownStep;
 *   - you stand at the plot's back, facing us, as at a bed, and work it in the
 *     farmer's own moves; the first time in a session they are made behind a
 *     short hold (farmTrip.js holdTownTools, the owner's choice 8); when the
 *     step's time ends it goes to the worker (farmBus.actTown: farm_act with
 *     `spots`) and the plot changes when it answers -- nothing here changes a
 *     plot, the bag or the XP (the server is the authority);
 *   - move and the step is dropped, unsent.
 *
 * What a step needs is said BEFORE you kneel: the shovel, seeds, compost, the
 * town's farming switched off, the socket down.  The worker's refusals are
 * said by farmFeedback.js (FARM_ERR_TEXT: taken, full, theirs, shovel,
 * growing, where, newer).
 */
import { FARM } from '@/data/farmCrops.js';
import { FARM_BED_W, FARM_BED_H, FARM_KNEEL_DY, FARM_KNEEL_DX, FARM_ANIM_HEAD_WORLD, farmDigSpot } from '@/data/farmLayout.js';
import { FARM_ANIMS, FARM_ANIM_HEAD } from '@/data/farmAnims.js';
import { WHEEL_DIG } from '@/data/wheelDig.js';
import { NML_CENTRES } from '@/data/noMansLandRings.js';
import { ZONES } from '@/data/zones.js';
import { farmBus } from '@/ui/mobile/farmBus.js';
import { bedNext, farmClock, farmWorkBeats, FARM_WORK_MS, farmBeatPlay } from '@/game/farmWork.js';
import { digAheadCell, digCellAt, digCellCentre, plotChoice } from '@/game/townPlots.js';
import { farmSeedToPlant, tickFarmWalk } from '@/game/farmWalk.js';
/* v2.3.7005 (FRM part 8, TRE merged in): farmWalk.js's startFarmStep passed
   on, so BroTown.jsx takes the farm's step and the town's from one import (its
   four-lines line: TRE's statement and this card's import put it one over) */
export { startFarmStep } from '@/game/farmWalk.js';
import { FARM_ERR_TEXT } from '@/game/farmFeedback.js';
import { holdTownTools, warmTownTools } from '@/game/farmTrip.js';
import { farmToolsAtLogin, farmMovesZone, farmEarlyOn } from '@/game/farmTools.js';
export { farmMovesZone };   /* BroTown's one import of the town's work */
import { wheelLong } from '@/game/wheelSize.js';
import { pushDmgPopup, offlineRefused } from '@/game/combatHelpers.js';
import { jumpAirborne } from '@/game/jump.js';
import { BT_AUDIO } from '@/data/index.js';
import { playerGroundDy } from '@/rendering/systems/entityRenderer.js';
import { farmFigureReady } from '@/rendering/standIns.js';
import { SAY } from '@/data/say/townPlot.js';
import { say } from '@/game/say.js';

const WHEEL = 'wheel';
const FILL = 'fill';   /* the town's op (farm.js) */
let _lastS = null;
/* how far the seat may slide under you before a step counts as walked away
   from (farmWalk.js's) */
const LEAVE_PX = 10;
/* how often the aimed plot is looked at again while nothing else changed:
   a crop turning ripe (its step becomes Harvest) */
const AGAIN_MS = 1000;
/* a tap on your plot works it when its middle is this near your boots: inside
   the worker's reach (FARM.SPOT_REACH 200, from where IT has you) by a margin */
const TAP_REACH = 150;
const BAD = '#D8635D';
const WHITE = '#F4F0E7';

/* the Wheel this page plays: its grid and centre (never a coordinate here) */
function here() {
  const long = wheelLong();
  const dig = WHEEL_DIG[long] || null, centre = NML_CENTRES[long] || null;
  return dig && centre ? { long, dig, centre } : null;
}
/* on the town's safe ground (zones.js wheel.safeR from the Wheel's centre) */
function onTownGround(S, W) {
  const r = ZONES.wheel && ZONES.wheel.safeR;
  return !!(W && S.player && Number.isFinite(r) && Math.hypot(S.player.x - W.centre[0], S.player.y - W.centre[1]) <= r);
}
/* the cap is a COUNT (TRAPS §9): 1 the plots */
function townOn(S) {
  const c = S && S._serverCaps;
  return !!(c && c.farm && c.farmspots >= 1);
}
function bagHas(S, key) {
  const inv = S && S.rpg && S.rpg.inventory;
  return (inv && Math.floor(Number(inv[key]) || 0)) || 0;
}
/* a town plot's bed, the farm bed's size, in the middle of its cell (the
   soil's picture is drawn there: rendering/townPlots.js) */
function bedOf(dig, centre, c) {
  const [x, y] = digCellCentre(dig, centre, c);
  return { x: x - FARM_BED_W / 2, y: y - FARM_BED_H / 2, w: FARM_BED_W, h: FARM_BED_H, cx: x, cy: y };
}
function heldCount(T) {
  let n = 0;
  for (const p of T.cells.values()) if (p.mine) n++;
  return n;
}
function sayOverPlot(S, x, y, text, color) {
  if (!S) return;
  try { pushDmgPopup(S, x, y - 44, text, color || WHITE, { ttl: 1.8 }); } catch (e) { /* words only */ }
  if (typeof window !== 'undefined' && window.__btProbe) {
    const log = window.__btTownSaid || (window.__btTownSaid = []);
    log.push({ text, at: Date.now() });
    if (log.length > 40) log.shift();
  }
}
function beatSound(step, i) {
  const b = farmBeatPlay(step, i);
  if (!b) return;
  try { BT_AUDIO.play(b.key, b.offset != null ? { offset: b.offset, duration: b.duration, vol: b.vol, rate: b.rate } : { vol: b.vol, rate: b.rate }); } catch (e) { /* sound only */ }
}

/* what a press at cell `c` would do now (townPlots.js plotChoice), with the
   cell's middle; null for nothing */
function choiceAt(S, W, c) {
  const T = farmBus.town;
  if (T.long !== W.long) return null;
  const plot = T.cells.get(c);
  const ch = plotChoice(W.dig, c, plot, {
    shovel: bagHas(S, FARM.SHOVEL) >= 1, held: heldCount(T), free: FARM.SPOTS_FREE,
    next: plot && plot.mine ? bedNext(plot, farmBus.serverNow()) : null,
  });
  if (!ch || (!ch.step && !ch.fill && !(plot && plot.mine))) return null;
  const [x, y] = digCellCentre(W.dig, W.centre, c);
  ch.x = x; ch.y = y;
  return ch;
}
const same = (a, b) => (!a && !b) || (!!a && !!b && a.c === b.c && a.step === b.step && a.fill === b.fill && a.why === b.why && a.square === b.square);

/** v2.3.7005 (FRM part 8, main merged in): BroTown's frame step `farm`, one
 *  call -- the farm's beds (game/farmWalk.js tickFarmWalk), then the town's
 *  plots, in that order as before.  One statement in BroTown.jsx where there
 *  were two: with main's three new ones the file sat one over its four-lines
 *  line (6917 > 6916), and nobody raises a line. */
export function tickFarmGround(S, now) {
  tickFarmWalk(S, now);
  tickTownWork(S, now);
}

/** Per frame, from BroTown's loop (through tickFarmGround, after tickFarmWalk): the plot your work
 *  is aimed at (S._nearPlot), a step in progress (its sounds, its end, or its
 *  being walked away from), and the farmer's moves let go of off the safe
 *  ground. */
export function tickTownWork(S, now) {
  if (!S) return;
  _lastS = S;   /* the QA probe's state: the one the loop hands here (never the open hand) */
  const W = S.currentZone === WHEEL && S.player ? here() : null;
  const onTown = !!W && onTownGround(S, W);
  /* off the safe ground the moves are let go of (effectsRenderer, through
     game/farmTools.js farmToolsWanted); the next town step holds again */
  if (S._townTools && !onTown) S._townTools = false;
  if (!W) {
    if (S._nearPlot) S._nearPlot = null;
    S._townAim = null;
    S._townKept = null;
    return;
  }
  const P = S.player;
  const w = S._farmWork;
  if (w && w.town) {
    if (S._dying || Math.hypot(P.x - w.x, P.y - w.y) > LEAVE_PX) {
      S._farmWork = null;   /* walked away, or fell: nothing is sent */
    } else {
      if (!w._beats) { w._beats = farmWorkBeats(w.step, w.doneAt - w.startedAt); w._sb = 0; }
      while (w._sb < w._beats.length && now - w.startedAt >= w._beats[w._sb]) {
        w._sb++;
        beatSound(w.step, w._sb - 1);
      }
      if (now >= w.doneAt) {
        S._farmWork = null;
        finishTownStep(S, w);
      }
    }
  }
  if (!onTown || !townOn(S)) {
    if (S._nearPlot) S._nearPlot = null;
    S._townAim = null;
    return;
  }
  /* the aimed cell is arithmetic; the plot's choice is looked at again only
     when the cell, the copy, the shovel or a second has changed */
  const fy = P.y + playerGroundDy(S.currentZone, P.x, P.y);
  /* the plot you last worked stays aimed at while you stand where the step
     left you: the hoe's spot sits low in a plot (farmLayout.js farmDigSpot),
     so a half cell in front of your boots there is the plot below (found by
     mp-farmanywhere 2i: after a dig, Fill in was offered for the next cell) */
  const kept = S._townKept;
  if (kept && Math.hypot(P.x - kept.x, P.y - kept.y) > LEAVE_PX) S._townKept = null;
  const c = S._townKept ? S._townKept.c : digAheadCell(W.dig, W.centre, P.x, fy);
  const T = farmBus.town;
  const shovel = bagHas(S, FARM.SHOVEL) >= 1;
  const a = S._townAim;
  if (a && a.c === c && a.rev === T.rev && a.shovel === shovel && a.long === W.long && now < a.at) return;
  S._townAim = { c, rev: T.rev, shovel, long: W.long, at: now + AGAIN_MS };
  const ch = c >= 0 ? choiceAt(S, W, c) : null;
  if (!same(ch, S._nearPlot)) S._nearPlot = ch;
  if (ch && ch.square && !S._townTools && farmEarlyOn()) warmTownTools(S);   /* v2.3.7011: `?farmearly=1` (off: today's) */
}

/** Take a step at the aimed plot (`what`: 'next', its next step; 'fill', Fill
 *  in), or at cell `cTap` (a tap on your plot).  True when the press was
 *  used -- a step begun (or its tools' hold), or a reason said. */
export function startTownStep(S, what, cTap, _afterHold) {
  if (!S || !S.player || S.currentZone !== WHEEL) return false;
  if (S._farmWork) return true;   /* one at a time: the press is used */
  if (S._farmArtHold) return true;   /* getting your tools: the step follows */
  if (S._extraction || S._firemaking) return false;
  if (jumpAirborne(S, Date.now())) return false;
  const W = here();
  if (!W) return false;
  const near = cTap != null ? choiceAt(S, W, cTap) : S._nearPlot;
  if (!near) return false;
  if (!townOn(S)) { sayOverPlot(S, near.x, near.y, FARM_ERR_TEXT.off, BAD); return true; }
  if (offlineRefused(S)) return true;   /* "Reconnecting..." */
  if (farmBus.pending) return true;     /* the last step's answer is on its way */
  const fill = what === FILL;
  if (fill && !near.fill) return false;
  if (!fill && near.why === 'shovel') { sayOverPlot(S, near.x, near.y, FARM_ERR_TEXT.shovel, BAD); return true; }
  const step = fill ? FILL : near.step;
  if (!step) {
    const p = farmBus.town.cells.get(near.c);
    const n = p ? bedNext(p, farmBus.serverNow()) : null;
    sayOverPlot(S, near.x, near.y, n && n.left != null ? say(SAY, 'townPlot.growingFor', { time: farmClock(n.left) }) : say(SAY, 'townPlot.nothingYet'), WHITE);
    return true;
  }
  let crop = null;
  if (step === 'plant') {
    crop = farmSeedToPlant(S);
    if (!crop) { sayOverPlot(S, near.x, near.y, say(SAY, 'townPlot.noSeeds'), BAD); return true; }
  }
  if (step === 'feed' && bagHas(S, FARM.COMPOST) <= 0) {
    sayOverPlot(S, near.x, near.y, say(SAY, 'townPlot.noCompost'), BAD);
    return true;
  }
  /* the farmer's moves, the first time a town step starts in a session:
     behind a short hold, then this step (farmTrip.js holdTownTools) */
  if (!_afterHold && !farmToolsAtLogin() && !farmFigureReady()) {
    const c = near.c;
    if (holdTownTools(S, () => { startTownStep(S, what, c, true); })) return true;
  } else S._townTools = true;
  /* at its back, facing us, as at a bed of the farm (farmWalk.js): the hoe's
     spot for a dig or a fill, the kneel's for the rest */
  const b = bedOf(W.dig, W.centre, near.c);
  const P = S.player;
  let bx = b.x + b.w / 2 + FARM_KNEEL_DX, by = b.y + FARM_KNEEL_DY;
  if (step === 'dig' || step === FILL) {
    const sp = farmDigSpot(b, FARM_ANIMS.hoe, FARM_ANIM_HEAD_WORLD / FARM_ANIM_HEAD);
    bx = sp.x; by = sp.y;
  }
  P.x = bx;
  P.y = by - playerGroundDy(S.currentZone, P.x, by);
  P.vx = 0; P.vy = 0;
  S._facingAngle = Math.PI / 2;
  S._targetFacingAngle = Math.PI / 2;
  S._facing = 'down';
  P.dir = 'down';
  const t0 = Date.now();
  S._farmSteps = ((S._farmSteps | 0) + 1) % 100;
  S._farmWork = { town: true, bed: -1, cell: near.c, cx: b.cx, cy: b.cy, step, crop, startedAt: t0, doneAt: t0 + FARM_WORK_MS[step], x: P.x, y: P.y, n: S._farmSteps };
  S._townAim = null;   /* where you stand now is looked at afresh */
  S._townKept = { c: near.c, x: P.x, y: P.y };   /* ...aimed at this plot until you step off (tickTownWork) */
  return true;
}

function finishTownStep(S, w) {
  const ok = farmBus.actTown(S, w.step, [w.cell], w.step === 'plant' ? w.crop : undefined);
  if (!ok) { sayOverPlot(S, w.cx, w.cy, say(SAY, 'townPlot.tryAgain'), BAD); return; }
  if (w.step === 'plant' && w.crop) S._farmLastSeed = w.crop;
  /* where a harvest's crop flies to the bag from (farmFeedback.js) */
  S._farmLastStep = { bed: -1, cell: w.cell, step: w.step, at: Date.now(), x: w.cx, y: w.cy - 16 };
  if (typeof window !== 'undefined' && window.__btProbe) {
    const log = window.__btTownSteps || (window.__btTownSteps = []);
    log.push({ cell: w.cell, step: w.step, crop: w.crop || null, at: Date.now() });
    if (log.length > 40) log.shift();
  }
}

/** A tap (or a computer's click) at (cssX, cssY) on a plot of yours in reach:
 *  its cell, or -1.  Nothing started (a computer's press asks first). */
export function townPlotAtCss(S, cssX, cssY) {
  if (!S || !S.player || !S.camera || S.currentZone !== WHEEL || !townOn(S)) return -1;
  const W = here();
  if (!W || farmBus.town.long !== W.long) return -1;
  const sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
  const x = S.camera.x + cssX / sx, y = S.camera.y + cssY / sy;
  /* the plot's box reaches up over a tall crop, as the farm's bed tap does */
  let c = digCellAt(W.dig, W.centre, x, y);
  let p = c >= 0 ? farmBus.town.cells.get(c) : null;
  if (!(p && p.mine)) {
    c = digCellAt(W.dig, W.centre, x, y + 44);
    p = c >= 0 ? farmBus.town.cells.get(c) : null;
  }
  if (!(p && p.mine)) return -1;
  const P = S.player;
  const fy = P.y + playerGroundDy(S.currentZone, P.x, P.y);
  const [cx, cy] = digCellCentre(W.dig, W.centre, c);
  return Math.hypot(cx - P.x, cy - fy) <= TAP_REACH ? c : -1;
}
/** ...and the tap itself: its plot's next step.  True when it took the tap. */
export function tapTownPlotAtCss(S, cssX, cssY) {
  const c = townPlotAtCss(S, cssX, cssY);
  if (c < 0) return false;
  const used = startTownStep(S, 'next', c);
  if (typeof window !== 'undefined' && window.__btProbe) window.__btPlotTap = { c, used: !!used, at: Date.now() };
  return true;
}

/** QA (mp-farmanywhere): the aimed plot, the step under way, the seed. */
if (typeof window !== 'undefined') {
  window.__btTownWork = () => {
    const S = _lastS;
    if (!S) return null;
    const w = S._farmWork;
    return {
      near: S._nearPlot ? { ...S._nearPlot } : null,
      work: w && w.town ? { cell: w.cell, step: w.step, crop: w.crop, left: w.doneAt - Date.now() } : null,
      tools: !!S._townTools, toolsReady: farmFigureReady(), hold: !!S._farmArtHold,
      seed: farmSeedToPlant(S),
    };
  };
}
