/* ═══ v2.3.3136: THE BED YOU STAND AT, AS A BUTTON ═══
 *
 * On your farm the bed your boots are in reach of offers its next step --
 * "Dig", "Plant Carrot", "Water", "Fertilize", "Harvest" -- in the interact
 * prompt's own slot (the Wheel's doors' Enter), the same step the right
 * stick's picture shows and E takes (game/farmWalk.js).  One tap of it and
 * you kneel there.  Planting with more than one kind of seed in the bag puts
 * the seeds' own pictures over it, the one it will plant lit: a tap picks
 * another -- the only choice farming asks of you, made where you stand (the
 * owner: "I don't want the game to just be reading a bunch of boring
 * menus").
 *
 * v2.3.7005 (card FRM PR 5): AND A PLOT OF THE TOWN.  In BroTown and its
 * commons the plot your work is aimed at (S._nearPlot, game/townWork.js)
 * offers the same: Dig on grass you may dig, its next step on a plot of
 * yours, and beside it "Fill in" on one not planted (the plot back to grass,
 * free again).  A step the shovel is missing for says so on the button, and a
 * press says where to get one.  E presses the step (its `data-key`, drawn
 * only under a mouse: game/deskKeys.js's rule); Fill in is a press only.
 *
 * onClick only, the Enter button's rule (BroTown v2.3.3032): a touchstart
 * that hides the button lets the phone's follow-up click land on whatever is
 * under it.  Reads the game state on a short timer, like the other prompts.
 *
 * v2.3.7300 (card PRM PR 1; the menu review's 31, 149, 150, 151, 183, 188,
 * 189): ITS PLACE AND ITS HIDING ARE THE PROMPT LAYER'S (game/promptLayer.js).
 * It stood 24 px over the band, 24 px right of the middle, on the weapon
 * wells (and on a computer across the third weapon cell), and stayed up over
 * a player's card, your Inspect card and a trade request.  Now it stands 6 px
 * over the centre weapon well, risen over the controller where it would meet
 * a control or a thumb's lobe, from the controller's own geometry (padSpot.js
 * padNow; a computer's pill, ShieldButton.jsx weaponPillAnchor) and its own
 * size (a ResizeObserver on itself: docs/specs/layout-reads.md way 5); and it
 * stands aside while any card, trade or window is up (BroTown hands what is
 * open as `hide`), taking no press for a moment when it comes back.
 * `?promptlayer=0` the old place and the old hiding (a building, the pet
 * house).
 */
import React from 'react';
import { FARM } from '@/data/farmCrops.js';
import { farmArtUrl } from '@/data/farmArtUrl.js';
import { startFarmStep, farmSeedToPlant, farmSeedsInHand, pickFarmSeed } from '@/game/farmWalk.js';
import { startTownStep } from '@/game/townWork.js';   /* v2.3.7005 */
import { SAY } from '@/data/say/townPlot.js';
import { say } from '@/game/say.js';
import { USE_KEY } from '@/game/deskKeys.js';   /* v2.3.7005: E, worn by the town's step */
import { controlBoxes, placePrompt, promptCeil, promptHidden, promptArmed } from '@/game/promptLayer.js';   /* v2.3.7300: the prompt layer (card PRM) */
import { padNow, usePadWidth } from '@/ui/panels/padSpot.js';   /* v2.3.7300: the controller's wells, computed (never measured) */
import { weaponPillAnchor, ctlBottom } from '@/ui/panels/ShieldButton.jsx';   /* v2.3.7300: the pill with no controller (a computer) */
import { playVh, playIsLandscape, winVw } from '@/ui/mobile/playViewport.js';   /* v2.3.7300: kept sizes, no layout read */
import { inspectCardBus } from './inspectCardBus.js';   /* v2.3.7300: the Inspect card's own store (read only) */
import { sw } from '@/game/switches.js';

const WORDS = { dig: 'Dig', plant: 'Plant', water: 'Water', feed: 'Fertilize', harvest: 'Harvest' };
const ICON = (step) => '/ui/controls/farm-' + step + '.webp?v=2.3.3279';   /* v2.3.3279: the owner's pictures (were SVG) */
const POLL_MS = 150;

function read(S) {
  const town = readTown(S);
  if (town) return town;
  const near = S && S.currentZone === 'farm_home' && S._nearBed && S._nearBed.step
    && !S._farmWork && !S._farmArtHold && !S._dying ? S._nearBed : null;
  if (!near) return null;
  const seed = near.step === 'plant' ? farmSeedToPlant(S) : null;
  const seeds = near.step === 'plant' ? farmSeedsInHand(S) : [];
  return { key: near.i + '|' + near.step + '|' + seed + '|' + seeds.join(',') + '|' + (S._isDesktop ? 1 : 0),
    i: near.i, step: near.step, seed, seeds, desktop: !!S._isDesktop };
}

/* v2.3.7005: the town's plot (game/townWork.js S._nearPlot) */
function readTown(S) {
  const p = S && S.currentZone === 'wheel' && S._nearPlot && !S._farmWork && !S._farmArtHold && !S._dying ? S._nearPlot : null;
  if (!p || (!p.step && !p.fill)) return null;
  const seed = p.step === 'plant' ? farmSeedToPlant(S) : null;
  const seeds = p.step === 'plant' ? farmSeedsInHand(S) : [];
  return { key: 't|' + p.c + '|' + p.step + '|' + (p.fill ? 1 : 0) + '|' + (p.why || '') + '|' + seed + '|' + seeds.join(','),
    town: true, c: p.c, step: p.step, fill: !!p.fill, why: p.why || null, seed, seeds, desktop: false };
}

/* v2.3.7300: QA (mp-promptlayer): where the layer last put the prompt, and why */
const qa = { on: null, hidden: null, place: null, size: null, pad: null, swallowed: 0 };
if (typeof window !== 'undefined') window.__btPromptLayer = qa;

/* v2.3.7300: the prompt's size before its ResizeObserver has said (one frame): a button's
   38 px and about 7 px a letter, the seed picker's 46 over it */
function guessSize(label, both, seeds) {
  return { w: Math.round(48 + 7 * String(label || '').length + (both ? 96 : 0)), h: 38 + (seeds > 1 ? 46 : 0) };
}

export function FarmBedPrompt({ stateRef, hide }) {
  usePadWidth();   /* v2.3.7300: placed again when the world's width moves (a turn, the band folded) */
  const [v, setV] = React.useState(null);
  React.useEffect(() => {
    const t = setInterval(() => {
      const n = read(stateRef.current);
      setV((old) => ((old ? old.key : '') === (n ? n.key : '') ? old : n));
    }, POLL_MS);
    return () => clearInterval(t);
  }, []);
  /* v2.3.7300: the Inspect card's store (inspectCardBus), subscribed, never changed */
  const [cardOpen, setCardOpen] = React.useState(!!inspectCardBus.state.open);
  React.useEffect(() => { const off = inspectCardBus.subscribe(() => setCardOpen(!!inspectCardBus.state.open)); return () => { off(); }; }, []);
  const on = !sw('promptlayer');
  const hidden = promptHidden(Object.assign({}, hide, { inspectCard: cardOpen }), on);
  /* v2.3.7300: back after a hide, a moment with no press (promptLayer.js promptArmed): the
     lift of the tap that closed the card or drawer over it never digs */
  const backAt = React.useRef(0);
  const wasHidden = React.useRef(false);
  React.useLayoutEffect(() => {
    if (wasHidden.current && !hidden && on) backAt.current = Date.now();
    wasHidden.current = hidden;
  }, [hidden, on]);
  /* v2.3.7300: its own size, from a ResizeObserver on itself (the entry's box: no read) */
  const [el, setEl] = React.useState(null);
  const [size, setSize] = React.useState(null);
  React.useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((ents) => {
      const r = ents.length ? ents[ents.length - 1].contentRect : null;
      if (!r) return;
      const n = { w: Math.round(r.width), h: Math.round(r.height) };
      setSize((o) => (o && o.w === n.w && o.h === n.h ? o : n));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  qa.on = on; qa.hidden = !!(v && hidden);
  if (!v || hidden) return null;
  const crop = v.seed && FARM.CROPS[v.seed];
  const label = v.step === 'plant' ? (crop ? 'Plant ' + crop.name : 'Plant') : WORDS[v.step];
  /* v2.3.7300: a press in the moment after a hide is eaten (promptArmed) */
  const early = (e) => {
    if (!on || promptArmed(backAt.current, Date.now())) return false;
    if (e) { e.preventDefault(); e.stopPropagation(); }
    qa.swallowed++;
    return true;
  };
  const go = (e) => {
    if (early(e)) return;
    if (e) e.preventDefault();
    const S = stateRef.current;
    if (S && v.town) startTownStep(S, 'next');   /* v2.3.7005 */
    else if (S) startFarmStep(S, v.i);
    setV(read(stateRef.current));
  };
  /* v2.3.7005: Fill in, the town's alone */
  const fill = (e) => {
    if (early(e)) return;
    if (e) e.preventDefault();
    const S = stateRef.current;
    if (S) startTownStep(S, 'fill');
    setV(read(stateRef.current));
  };
  const BTN = { pointerEvents: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 16px 7px 10px',
    background: 'rgba(17,25,29,.94)', border: '1.5px solid #D8AA58', borderRadius: 10, color: '#fff',
    fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', cursor: 'pointer', touchAction: 'manipulation', fontFamily: 'inherit' };
  /* v2.3.7300 (151): Fill in undoes a plot, so it reads apart from the step: a plain rim, not the gold */
  const FILL_BTN = { ...BTN, border: '1.5px solid rgba(216,170,88,.45)', background: 'rgba(17,25,29,.86)', fontWeight: 600 };
  const pick = (id) => (e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const S = stateRef.current;
    if (S) pickFarmSeed(S, id);
    setV(read(stateRef.current));
  };
  /* ═══ v2.3.7300: WHERE IT STANDS (game/promptLayer.js placePrompt) ═══
     With the controller (a phone, a tablet) the frame is its shell: placed
     from the column's left, as WeaponPill places the wells; with none (a
     computer) the pill's, centred on the window as the pill is. */
  let place = null;
  let at = { left: 'calc(50% + 24px)', transform: 'translateX(-50%)', bottom: 'calc(var(--sheet-h, var(--dash-h)) + 24px)' };   /* ?promptlayer=0 */
  if (on) {
    const P = padNow(playIsLandscape());
    const frameW = P ? P.shell.w : (winVw() || 390);
    const cb = controlBoxes(P, P ? null : weaponPillAnchor(playIsLandscape()), frameW);
    const sz = size || guessSize(label, v.step && v.town && v.fill, v.seeds.length);
    place = placePrompt({ frameW, ceil: promptCeil(playVh()), center: cb.center, boxes: cb.boxes, size: sz });
    at = { left: P ? place.left : 'calc(50% + ' + Math.round(place.left - frameW / 2) + 'px)', bottom: ctlBottom(place.bottom), width: 'max-content',
      visibility: size || typeof ResizeObserver === 'undefined' ? 'visible' : 'hidden' };   /* one frame unseen till its size is known */
    qa.pad = !!P;
    qa.size = sz;
  }
  qa.place = place;
  return (
    <div ref={on ? setEl : undefined} data-farm-bed-prompt={v.step || 'fill'} data-farm-bed={v.town ? undefined : v.i} data-town-plot={v.town ? v.c : undefined}
      data-prompt-layer={on ? (place && place.clear ? 'clear' : 'held') : undefined}
      style={{ position: 'fixed', zIndex: 35, ...at,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, pointerEvents: 'none' }}>
      {v.seeds.length > 1 && (
        <div data-farm-seed-picker="1" style={{ display: 'flex', gap: 4, pointerEvents: 'auto' }}>
          {v.seeds.map((id) => (
            <button key={id} data-farm-seed-pick={id} data-on={id === v.seed ? 1 : 0} onClick={pick(id)} aria-label={FARM.CROPS[id].name}
              style={{ width: 40, height: 40, padding: 3, borderRadius: 10, cursor: 'pointer', touchAction: 'manipulation',
                background: id === v.seed ? 'rgba(42,54,62,.96)' : 'rgba(17,25,29,.86)',
                border: id === v.seed ? '2px solid #D8AA58' : '1px solid rgba(216,170,88,.35)' }}>
              <img src={farmArtUrl(id + '-ripe')} alt="" draggable={false}
                style={{ width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'auto', pointerEvents: 'none' }} />
            </button>
          ))}
        </div>
      )}
      {/* v2.3.7005: the town's step and Fill in side by side; the farm's button as it was.
          v2.3.7300 (151): one row over the selector, Fill in visibly apart (16 px, a quieter face) */}
      <div style={{ display: 'flex', gap: on ? 16 : 8, pointerEvents: 'none' }}>
        {v.step && (
          <button data-farm-step={v.step} data-town-why={v.why || undefined} data-key={v.town ? USE_KEY : undefined} onClick={go} style={BTN}>
            {v.desktop && <kbd style={{ background: 'rgba(255,255,255,.2)', padding: '1px 5px', borderRadius: 3, fontSize: 11 }}>E</kbd>}
            <img src={ICON(v.step)} alt="" draggable={false} style={{ width: 22, height: 22, pointerEvents: 'none', opacity: v.why ? 0.5 : 1 }} />
            {v.why === 'shovel' ? say(SAY, 'townPlot.needsShovel') : label}
          </button>
        )}
        {v.town && v.fill && (
          <button data-farm-step="fill" onClick={fill} style={on ? FILL_BTN : BTN}>
            <img src={ICON('dig')} alt="" draggable={false} style={{ width: 22, height: 22, pointerEvents: 'none' }} />
            {say(SAY, 'townPlot.fill')}
          </button>
        )}
      </div>
    </div>
  );
}
