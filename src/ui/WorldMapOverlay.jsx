/* ═══ v2.3.2966: THE WORLD MAP — the whole Wheel, labelled ═══
 *
 * Owner, 2026-10-01: "Maybe tapping it brings up an overlay of a labelled
 * world map.  It would probably help to have areas labelled so players can
 * start memorizing the territory."
 *
 * Only in the Wheel (`?trial=wheel`), where the minimap is the Wheel's own
 * (src/rendering/systems/wheelMinimap.js).  Two parts:
 *
 *   - a see-through button laid exactly over that minimap (its place is
 *     published as window.__btWheelMini), so tapping the box opens the map --
 *     a DOM button, as the minimap is drawn in the game's WebGL canvas, which
 *     takes no taps;
 *   - the map: the whole Wheel from the worker's overview (its own ground
 *     colours), the roads, the river and the railway as clean lines, and
 *     labels that grow with the zoom -- the eight lands and their levels
 *     first, then each land's four stages, the gates and where they lead,
 *     then the camps and the passes with their levels, the landmarks, and
 *     the roads' names -- every label kept clear of the ones before it, so
 *     it never turns to mush.  You are an arrow the way you face, in a
 *     pulsing ring.  Drag to look round, pinch or + / - to zoom, the target
 *     button to come back to you.
 *
 * Everything it draws comes from public/tools/world/core/wheelmap.js (built
 * by the worker from the plan) and the overview the ground already uses, so
 * it never disagrees with the ground under your feet.  Nothing is loaded.
 *
 * QA: window.__btWorldMap (tools/qa/mp/mp-wheelmap.mjs).
 *
 * ═══ v2.3.3057: ZOOM IN, AND THERE IS MORE TO SEE ═══
 * Owner, 2026-10-05: "Make it so if you tap the minimap and zoom in you can
 * see more details."  It zooms twice as far (ZOOM_MAX 28: a building ~100
 * CSS px on a phone), and what the minimap knows and the map did not draw
 * comes in as the room grows (AT):
 *   - always: the quest's gold road and star (questRoutePoint, as the
 *     minimap's), so the map answers "where do I go" at a glance;
 *   - the other bros, then the monsters near you (S.others, S.monsters);
 *   - each land's LEVEL BANDS -- a tick across the spoke every five levels,
 *     then "Lv 6–10" in each band (the worker's `ticks`, wheelmap.js);
 *   - the resources: ore, trees and fish where they grow, tinted by tier as on
 *     the minimap, faint where you have no tool for them;
 *   - the bridges and Bro Pond, named;
 *   - in town, every building at its door, named (wheelTownDoors), a shut one
 *     dim and marked "shut".
 */
import React, { useEffect, useRef, useState } from 'react';
import { menus3On } from './menus3/menus3Switch.js';   /* v2.3.6860 */
import { Menus3Gear } from './menus3/Menus3Gear.jsx';   /* v2.3.6860 */
import { AlertsBell, ZoomToggleButton } from './hud/TapAway.jsx';   /* v2.3.6923 (card OG PR 2): bell under minimap; v2.3.7391: +/- zoom toggle */
import { menus3Go } from './menus3/menus3Wire.js';   /* v2.3.6867: the minimap is the new menus' Map entry (card MN step 8) */
import { mapLit, mapEdge, MENUS3_MAP } from '../game/menus3Map.js';   /* v2.3.6867: the tracked quest lit on opening */
import { createPortal } from 'react-dom';
import { isWheelTrialZone, WHEELS } from '../game/worldTrial.js';
import { wheelMapInfo, wheelOverviewLands, wheelHere, wheelLocalLands } from '../game/wheelTrial.js';
import { ZONES } from '../data/zones.js';   /* v2.3.3039: the world's name (BroTown) */
import { questRoutePoint } from '../game/questRoute.js';          /* v2.3.3057: the quest's way, as the minimap's */
import { wheelTownDoors } from '../game/wheelTownDoors.js';       /* v2.3.3057: the buildings, named */
import { hasGatherTool } from '../data/lifeSkills.js';            /* v2.3.3057: faint where you have no tool */
import { sendMapWatch, PRESENCE2_CLIENT } from '../game/presence2.js';   /* v2.3.3250: far players come while the map is open */
import { peerDotAt } from '../game/peerDot.js';                    /* v2.3.3243: a far player's dot glides between rosters */
import { PARTY_MARK, partyIdsOf } from '../game/partyMarks.js';    /* v2.3.3277: your party, blue, at every zoom */
import { mapDetailFor, freeMapDetail } from './worldMapDetail.js';   /* v2.3.3319: the long Wheel's lands up close */
import { folkDisplayName } from '../data/folkNames.js';          /* v2.3.4048: a pin's name is his nickname */
import { questPinsOf, MAP_PIN } from '../game/questPins.js';       /* v2.3.3525: the townsfolk's quest pins */
import { QUEST_PIN } from '../data/ownerIcons.js';                 /* v2.3.3525: ...in the owner's own pictures */
import { mapFrameOn, frameCss, worldUpSince, miniPressOk, QUEST_LINE, roundDash, questLineEnds, questArrowPoints } from '../game/mapFrame.js';   /* v2.3.7101: on a phone the map opens in a frame (card OG part 39) */
import { fineInput } from '../game/deviceProfile.js';
import { sw } from '../game/switches.js';
import { playVw, playVh } from './mobile/playViewport.js';
import { deskBigActive } from './deskWide.js';                     /* v2.3.3830: the key sized from the column on a computer; v2.3.4152: either computer layout */
import { GLYPHS, drawGlyph, glyphDetailColor } from './mapGlyphs.js';   /* v2.3.3780: each mark a little picture of what it is, the key the same */
import { wheelBuildingIconCanvas } from '../rendering/wheelBuildingIcons.js';   /* v2.3.3522: each building's picture at its door */
/* v2.3.4045: the two pins, blue and red -- the board's and the ones dropped
   with a tap, one store (game/pinSlots.js); drawn with a line to each
   (worldMapPins.js); the cards that ask (PinCards.jsx) */
import { loadPins, PIN, PIN_SLOTS, PIN_CSS, PIN_NAME, pinsUp, freePinSlot, dropPin, liftPin, mapPinsOn, isMapTap, miniPinAt, pinAskOpen } from '../game/pinSlots.js';
import { drawMapPins } from './worldMapPins.js';
/* v2.3.7400: the pin changes in the map's header, zoom on its own rail (card PIN; the review's screens 176 to 178) */
import { pinBarOn, pinBarItems, pinBarPlace, pinBarKeepsRow, sideShort, capGap, settled, railGap, PIN_BAR } from '../game/mapPinBar.js';
import { PinAskCard, PinReplaceCard, PinMark } from './PinCards.jsx';
import { deskWords } from '../game/deskWords.js';   /* v2.3.3879: the pin hint says "Click" on a computer */
import { SAY } from '@/data/say/worldMap.js';   /* v2.3.6346: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { boardPinnable } from '../data/townBoard.js';
import { AFTER_PAINT } from './afterPaint.js';   /* v2.3.6290: a label that cannot reach the screen is not measured (card HB2 PR 11) */
import { wheelDungeonOpen, wheelDungeonLevelsLine } from '../game/wheelDungeons.js';                  /* v2.3.3540: which landmarks are dungeons this worker opens; v2.3.3573: + a party dungeon's level and players */

/* ═══ v2.3.3525: THE QUEST PINS' PICTURES ═══
   The owner's pins from over the townsfolk's heads (data/ownerIcons.js
   QUEST_PIN), drawn on the map's canvas: loaded as the map opens, as a window
   loads its pictures, and let go of as it closes (three 72 x 86 pictures); a
   drawn gold, grey or green disc until one is in (the loop redraws every
   120 ms). */
let _pinImgs = null;
function pinImg(state) {
  if (typeof Image === 'undefined' || !QUEST_PIN[state]) return null;
  if (!_pinImgs) _pinImgs = Object.create(null);
  let img = _pinImgs[state];
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = QUEST_PIN[state];
    _pinImgs[state] = img;
  }
  return img.complete && img.naturalWidth ? img : null;
}

const FACING = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
/* v2.3.3057: 12 -> 28, so the town's buildings can be read by name */
const ZOOM_MAX = 28;
/* v2.3.3315: zoom 1 is still the whole Wheel on screen, but the long Wheel
   (src/game/wheelSize.js) is ~4x as wide, so the zoom goes ~4x as far.  `rel`
   is the zoom the short Wheel would need to draw the world this big. */
function spanK(map) { return Math.max(1, Math.max(map.worldW, map.worldH) / WHEELS[1].worldW); }
/* what is labelled from which zoom (1 = the whole Wheel on screen).
   v2.3.3315: what lies ALONG the lands -- their names, stages, level bands,
   camps, passes, gates, landmarks and roads -- is as far apart as the lands
   are long, so it comes in at the map's own zoom, as it did; what is the
   size it is whichever Wheel it is -- the commons, the town's buildings, a
   bridge or a pond, a resource, a monster, a bro's name (commons, town,
   bridge, node, monster, otherName) -- at the short Wheel's (`rel`), so the
   town's buildings still come in at the same size on screen.  (All at `rel`
   left the long Wheel nine zoom-ins of the eight lands' names and nothing
   else.) */
/* v2.3.3522: a building's picture at its door up close, CSS px (the
   minimap's own, rendering/wheelBuildingIcons.js) */
const TOWN_ICON_PX = 20;
const AT = { landSub: 1.5, stage: 2.2, commons: 1.8, gateName: 1.6, camp: 3, pass: 3, site: 3.6, road: 4.6,
  /* v2.3.3057: the details that come in as you zoom */
  others: 1.5, tier: 2.6, node: 3, monster: 3, bridge: 3.6, tierLv: 4.2, town: 6, otherName: 6 };
/* v2.3.3057: the resources' tints, the minimap's (wheelMinimap.js C_NODE) */
const NODE_TINT = {   /* v2.3.3094: + 16, 21, the second stage's */
  oreVein: { 1: '#E08A45', 6: '#C65F45', 11: '#8E9AB8', 16: '#C8D0DC', 21: '#7A55B5' },
  tree: { 1: '#58B85A', 6: '#C6DC6C', 11: '#A08C52', 16: '#C0786A', 21: '#F09A40' },
  /* v2.3.3780: the first tier's fish a water blue, not near-white (the
     owner: "fish is white dot"); the rest as the minimap tints them */
  fishSpot: { 1: '#79C4F2', 6: '#FF8A3A', 11: '#C4B46A', 16: '#F09080', 21: '#8AAA50' },
};
/* v2.3.3780: which glyph a resource wears (mapGlyphs.js) */
const NODE_GLYPH = { oreVein: 'ore', tree: 'tree', fishSpot: 'fish' };
const C_STAR = '#F5CE3C';   /* v2.3.3780: the bros' and monsters' colours are their glyphs' (mapGlyphs.js) */
const INK = '#F4F0E7', BRASS = '#EAC675', HALO = 'rgba(11,22,27,0.92)';
/* v2.3.3780: the places' marks and colours are mapGlyphs.js's GLYPHS now */

/* v2.3.3258: the Town Hall's "World map" row opens the map from outside the
   minimap's button (BroTown.jsx onMap).  The overlay hands its opener to this
   module while it is mounted; false when it is not (nothing to open). */
let _openMap = null;
/* v2.3.6860: the land plate's top, the minimap's map square's foot, kept by the
   minimap beside its box (wheelMinimap.js __btWheelPlate; a field, no measuring) */
function plateTop() {
  try { const p = window.__btWheelPlate; return p && p.top > 0 ? p.top : 0; } catch (e) { return 0; }
}

/* v2.3.6923: the plate's whole kept box (a field, no measuring), for the bell under it */
function plateBox() {
  try { const p = window.__btWheelPlate; return p && p.height > 0 ? p : null; } catch (e) { return null; }
}

export function openWorldMap() {
  if (!_openMap) return false;
  _openMap();
  return true;
}
/* v2.3.3407: M on a computer (game/deskKeys.js MAP_KEY) opens it, and closes
   it again -- only where it is, the Wheel (false elsewhere: no map to open) */
let _toggleMap = null;
export function toggleWorldMap() {
  if (!_toggleMap) return false;
  return _toggleMap();
}

export function WorldMapOverlay({ stateRef }) {
  const [inWheel, setInWheel] = useState(false);
  const [rect, setRect] = useState(null);
  const [open, setOpen] = useState(false);
  const inWheelRef = useRef(false);   /* v2.3.3407: M asks it (toggleWorldMap) */
  /* v2.3.7101 (card OG part 39): since when the world is up (connected, not loading), and whether the
     press on the minimap began then (game/mapFrame.js: the tap that brings you back opens no map) */
  const upSince = useRef(0);
  const pressOk = useRef(false);
  useEffect(() => {
    const id = setInterval(() => {
      const S = stateRef && stateRef.current;
      const on = !!(S && isWheelTrialZone(S.currentZone) && wheelMapInfo());
      upSince.current = worldUpSince(upSince.current, on && S._realtimeStatus === 'connected' && !S._zoneLoading, Date.now());
      inWheelRef.current = on;
      setInWheel(on);
      const r = on ? window.__btWheelMini || null : null;
      setRect((old) => (old && r && old.left === r.left && old.top === r.top && old.w === r.w && old.h === r.h ? old : r));
      if (!on) setOpen(false);
    }, 300);
    return () => clearInterval(id);
  }, [stateRef]);
  useEffect(() => {
    /* QA: open and close it without a tap */
    window.__btWorldMapOpen = (v) => setOpen(v !== false);
    const opener = () => setOpen(true);
    _openMap = opener;
    const toggler = () => {
      if (!inWheelRef.current) return false;
      setOpen((v) => !v);
      return true;
    };
    _toggleMap = toggler;
    return () => {
      if (_openMap === opener) _openMap = null;
      if (_toggleMap === toggler) _toggleMap = null;
      try { delete window.__btWorldMapOpen; } catch (e) { /* gone */ }
    };
  }, []);
  if (!inWheel) return null;
  /* into the page's body, not the game's tree: the bottom dashboard (z 30)
     sits above everything inside the game's wrapper, whatever its z-index,
     and would cover the map's buttons (caught by mp-wheelmap) */
  return createPortal(
    <>
      {rect && !open && (
        <button
          type="button"
          aria-label={say(SAY, 'worldMap.open')}
          title={say(SAY, 'worldMap.openTitle')}
          data-world-map-open=""
          /* v2.3.3407: on a computer its key, M, beside the minimap's "tap me"
             mark (game.css [data-key], drawn only under a mouse) */
          data-key="M"
          data-key-at="xy"
          onPointerDown={(e) => { pressOk.current = miniPressOk(upSince.current, Date.now()); e.stopPropagation(); }}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            /* v2.3.7101: a press that began while the world was coming back (the touch that said "I'm back",
               a tap as the loading screen lifted) opens nothing; a key's click (detail 0) always opens */
            if (e && e.detail !== 0 && !pressOk.current) return;
            pressOk.current = false;
            /* ═══ v2.3.4045: A TAP ON A PIN ASKS TO REMOVE IT ═══
               The owner: "To turn off the pin just tap it on minimap and
               choose remove pin."  The box's pins are where its probe says
               (wheelMinimap.js mapPins, the box's own px); a tap on one puts
               up "Remove the red pin?" (PinCards.jsx), anywhere else opens
               the map.  A click a key made (detail 0) opens the map. */
            if (e && e.detail !== 0 && e.clientX >= rect.left && mapPinsOn()) {
              let c = null;
              try { const mm = window.__btMinimap; c = miniPinAt(mm && mm.mapPins, e.clientX - rect.left, e.clientY - rect.top, rect.k || 1); } catch (er) { c = null; }
              if (c) { pinAskOpen('remove', c); return; }
            }
            /* v2.3.6867 (card MN step 8): under ?menus3 the minimap is the router's Map entry: the new
               panel shuts first (one menu at a time), then this map opens (menus3Wire.js road 'map') */
            if (menus3On() && menus3Go('hud.minimap')) return;
            setOpen(true);
          }}
          style={{ position: 'fixed', left: rect.left, top: rect.top, width: rect.w, height: rect.h, zIndex: 45,
            overflow: 'visible', WebkitAppearance: 'none',
            background: 'transparent', border: 0, padding: 0, margin: 0, cursor: 'pointer', touchAction: 'manipulation',
            '--key-x': ((rect.mark ? rect.mark.x + rect.mark.w : 26) + 3) + 'px',
            '--key-y': (rect.mark ? rect.mark.y : 73) + 'px' }}
        >
          {/* v2.3.7244: the location row moved, but still opens the map.
              The safety rules tap stays above it when the player is at risk. */}
          {rect.place ? <span data-map-place="" style={{ position: 'absolute',
            left: rect.place.left - rect.left, top: rect.place.top - rect.top,
            width: rect.place.width, height: rect.place.height }} /> : null}
        </button>
      )}
      {/* v2.3.6860 (card MN step 1): the owner's gear, Settings, beside the
          minimap as the wireframe draws it -- placed off the minimap's own
          kept box (no new measuring); under ?menus3 only */}
      {rect && !open && menus3On() ? <Menus3Gear left={rect.left} top={rect.top} h={rect.h} foot={plateTop()} /> : null}
      {/* v2.3.6923 (card OG PR 2; the owner, 2026-11-29: "can bring back in alerts button notification
          bell - put it below minimap"): under the former look the bell stands under the minimap, placed
          off its kept box and its plate's (no new measuring); `?tapaway=0` none */}
      {rect && !open ? <AlertsBell mini={rect} plate={plateBox()} stateRef={stateRef} /> : null}
      {rect && !open ? <ZoomToggleButton mini={rect} plate={plateBox()} /> : null}
      {open && <WorldMap stateRef={stateRef} onClose={() => setOpen(false)} />}
      <PinAskCard stateRef={stateRef} mapOpen={open} />{/* v2.3.4045: "You reached the blue pin", "Remove the red pin?" */}
    </>,
    document.body,
  );
}

function WorldMap({ stateRef, onClose }) {
  const cvRef = useRef(null);
  const view = useRef({ zoom: 1, cx: null, cy: null });
  const ptrs = useRef(new Map());
  const pinch = useRef(null);
  const dirty = useRef(true);
  const [where, setWhere] = useState(null);
  /* v2.3.3315: the map's zoom and the short Wheel's (`rel`), for the key */
  const [zoomShown, setZoomShown] = useState([1, 1]);
  /* v2.3.3277: the key says "party" while one of yours is on the map */
  const [partyShown, setPartyShown] = useState(false);
  /* v2.3.3525: ...and "has a quest" while a townsperson's pin is */
  const [pinsShown, setPinsShown] = useState(false);
  /* v2.3.3879: your own pin (game/dropPin.js): set or not, for the chip.
     v2.3.4045: the pins up, blue first ('blue,red'), for the chips and the key */
  const [pinsUpNow, setPinsUpNow] = useState(() => pinsUp(stateRef && stateRef.current).join(','));
  /* v2.3.4045: "Replace which pin?" -- the place tapped with both pins up */
  const [replaceAt, setReplaceAt] = useState(null);
  /* ...and where the pins were drawn last (a tap on one's head lifts it) */
  const drawnPins = useRef([]);
  const press = useRef(null);
  /* v2.3.3481: the canvas's size in CSS px, for the key's width (below);
     set by the draw loop, so a turn of the phone moves the key too */
  const [cvBox, setCvBox] = useState(null);
  /* v2.3.7101: in the phone's frame the key starts folded to a chip (it covered half the small map) */
  const [keyOpen, setKeyOpen] = useState(false);
  /* ═══ v2.3.7400: THE PIN HEADER (game/mapPinBar.js; card PIN) ═══
     The 2026-12-15 review: sideways "Remove red" sat on "Zoom in" (31 x 43 px), and "Replace which pin?" was a
     card over the map's controls.  Every pin change is in the header now, zoom and ◎ on the right edge's rail,
     which nothing else uses; replacing, the header asks with Blue, Red and Cancel.  On a computer the choice
     takes the keyboard's focus and gives it back to the map (Esc presses Cancel).  `?pinbar=0`: as before. */
  const bar = pinBarOn(sw('pinbar')) && mapPinsOn();
  const asking = !!(bar && replaceAt);
  const pickRef = useRef(null);
  const wasAsking = useRef(false);
  /* v2.3.7400 (the audit): when the header's buttons last changed (a pick, Cancel, a removal, a drop): after Blue,
     Red or Cancel the same spots read "Remove blue" and "Remove red", and a real double tap removed a pin (Red
     removed the BLUE pin).  A removal within PIN_BAR.SETTLE_MS of it is ignored (mapPinBar.js settled).  Both ends
     are the PRESSES' own times (the event's timeStamp: when the finger touched), never when the page got round to
     them: a busy phone handles the second tap of a double tap late, after the header has changed under it -- the
     very case -- and the handler's clock then read it as a deliberate press (mp-mappinbar on the slow test box). */
  const barAt = useRef(-Infinity);
  const evAt = (e) => {
    const t = e && typeof e.timeStamp === 'number' ? e.timeStamp : NaN;
    /* the page's clock where the event has none (a key's click on an old engine, the ?pinbar=0 card's call) */
    if (Number.isFinite(t) && t > 0 && t < 1e11) return t;
    try { return performance.now(); } catch (err) { return 0; }
  };
  const barMoved = (e) => { barAt.current = evAt(e); };
  useEffect(() => {
    if (!fineInput()) return;
    try {
      if (asking) { wasAsking.current = true; if (pickRef.current) pickRef.current.focus({ preventScroll: true }); }
      else if (wasAsking.current) { wasAsking.current = false; if (cvRef.current) cvRef.current.focus({ preventScroll: true }); }
    } catch (e) { /* no page */ }
  }, [asking]);

  /* v2.3.3250: presence v2 (src/game/presence2.js) -- the worker sends the far
     players only while this map is open: say so now, keep saying so, and say
     when it shuts.  A worker without presence2 is told nothing. */
  useEffect(() => {
    const S0 = stateRef && stateRef.current;
    sendMapWatch(S0, true);
    const id = setInterval(() => sendMapWatch(stateRef && stateRef.current, true), PRESENCE2_CLIENT.MAP_HEARTBEAT_MS);
    return () => { clearInterval(id); sendMapWatch(stateRef && stateRef.current, false); };
  }, [stateRef]);

  useEffect(() => {
    const cv = cvRef.current;
    const map = wheelMapInfo();
    if (!cv || !map) return undefined;
    const V = view.current;
    if (V.cx == null) {
      /* ═══ v2.3.3522: IN TOWN, THE MAP OPENS ON THE TOWN ═══
         The owner, playtesting: "When you're in town make the expanded map
         zoomed in on the town so you can see which building is labeled where
         on the map."  It always opened on the whole Wheel, where the town is
         a dot and its buildings are named only past zoom 6 (AT.town) -- and
         the ◎ button stopped short of that too.  Standing in BroTown it opens
         on the town's buildings instead, every one of them on the screen
         with its picture and its name (townView); anywhere else, the whole
         Wheel as before. */
      /* v2.3.3898: the first view is one rule, shared with ◎ (firstView):
         home (BroTown or its commons) is the town's buildings, anywhere else
         you up close -- never the whole Wheel at zoom 1, where the town is a
         ~6 px speck (the owner: a player "stuck on the old minimap that
         looked really zoomed out and didn't show the town") */
      applyView(V, firstView(map, cv, stateRef.current), map);
      setZoomShown([V.zoom, V.zoom / spanK(map)]);
    }
    let raf = 0, last = 0, lastP = '';
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        dirty.current = true;
      }
      return { w, h, dpr };
    };
    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      const S = stateRef.current;
      const P = S && S.player;
      const pk = P ? `${Math.round(P.x)},${Math.round(P.y)},${S._renderFacing}` : '';
      /* the ring pulses: a few frames a second is plenty */
      /* (v2.3.3057: the bros and monsters move too -- this 120 ms beat
         redraws them with the ring) */
      /* v2.3.4470: ...and YOUR OWN move is no reason to redraw the whole map every frame.  It was: `pk` changes on
         every frame you walk or ride, so the map was drawn again 60 to 120 times a second while it was open and you
         moved -- the sweep (mp-heldsweep) measured up to 16 ms a draw, the game running under it.  Your marker moves
         a pixel or less a frame at any zoom the map has: MAP_MOVE_MS between redraws is plenty.  A pan, a zoom or a
         resize still redraws at once (dirty). */
      if (!dirty.current && t - last < (pk === lastP ? 120 : MAP_MOVE_MS)) return;
      lastP = pk; last = t; dirty.current = false;
      /* v2.3.6867 (card MN step 8): under ?menus3 the tracked quest's star is lit from the first frame (menus3Map.js) */
      if (V.litAt == null) V.litAt = menus3On() ? t : -1;
      const { w, h, dpr } = size();
      /* v2.3.3898: opened at home before the worker named the buildings
         (the town's middle stood in): once their doors are known, and while
         the player has not moved the map, the town's view takes over */
      if (V.waitTown && !V.touched) {
        const tv = townView(map, w, h);
        if (tv) { V.waitTown = false; applyView(V, tv, map); setZoomShown([V.zoom, V.zoom / spanK(map)]); }
      }
      /* v2.3.3830: + the map's whole box (#root's on a computer), for the key's size */
      const ob = cv.closest('[data-world-map]');
      const ow = ob ? ob.clientWidth : w, oh = ob ? ob.clientHeight : h;
      setCvBox((o) => (o && o.w === w && o.h === h && o.ow === ow && o.oh === oh ? o : { w, h, ow, oh }));
      const out = draw(cv.getContext('2d'), w, h, dpr, map, V, P, S && S._renderFacing, t, S);
      drawnPins.current = (out && out.more && out.more.mapPins) || [];   /* v2.3.4045 */
      const up = pinsUp(S).join(',');
      setPinsUpNow((o) => (o === up ? o : up));
      const here = P ? wheelHere(P.x, P.y) : null;
      const words = here && here.words ? `${here.words.title}${here.words.sub ? ` · ${here.words.sub}` : ''}` : '';
      setWhere((o) => (o === words ? o : words));
      const ps = !!(out && out.more && out.more.party > 0);
      setPartyShown((o) => (o === ps ? o : ps));
      const qs = !!(out && out.more && out.more.questPins > 0);
      setPinsShown((o) => (o === qs ? o : qs));
      try { window.__btWorldMap = { open: true, zoom: V.zoom, rel: V.zoom / spanK(map), cx: Math.round(V.cx), cy: Math.round(V.cy), litShown: !!V.litShown, ...out }; } catch (e) { /* no page */ }
    };
    raf = requestAnimationFrame(loop);
    const onResize = () => { dirty.current = true; };
    window.addEventListener('resize', onResize);
    /* the trial's own readout (worldTrial.js) sits above everything: it
       steps aside while the map is open */
    const readout = document.getElementById('bt-world-trial');
    const was = readout ? readout.style.visibility : '';
    if (readout) readout.style.visibility = 'hidden';
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      if (readout) readout.style.visibility = was;
      try { window.__btWorldMap = { open: false }; } catch (e) { /* no page */ }
      /* v2.3.3070: the map's canvas is the whole screen at the device's
         pixels (390 x 844 at 3x: 11.3 MB) and goes with the map -- but its
         pixels went only when the garbage collector came round to it, so
         opening and closing the map a few times held a few dead copies.
         Emptied now, as it closes (docs/MEMORY-PLAN.md, freed on close;
         mp-worldmapfree). */
      try { cv.width = 0; cv.height = 0; } catch (e) { /* gone */ }
      /* v2.3.3319: and the lands' tiles it brought in up close go with it */
      freeMapDetail();
      /* v2.3.3525: and the quest pins' pictures */
      _pinImgs = null;
    };
  }, [stateRef]);

  /* zoom by `f` about a point on screen (CSS px) */
  const zoomAt = (f, sx, sy) => {
    const cv = cvRef.current, map = wheelMapInfo();
    if (!cv || !map) return;
    const V = view.current, k0 = baseScale(cv.clientWidth, cv.clientHeight, map) * V.zoom;
    const z = Math.max(1, Math.min(ZOOM_MAX * spanK(map), V.zoom * f));
    const k1 = baseScale(cv.clientWidth, cv.clientHeight, map) * z;
    /* the world point under (sx, sy) stays under it */
    const wx = V.cx + (sx - cv.clientWidth / 2) / k0, wy = V.cy + (sy - cv.clientHeight / 2) / k0;
    V.zoom = z; V.touched = true;   /* v2.3.3898: the player's own view now */
    V.cx = wx - (sx - cv.clientWidth / 2) / k1;
    V.cy = wy - (sy - cv.clientHeight / 2) / k1;
    clampView(V, map);
    setZoomShown((o) => (o[0] === z ? o : [z, z / spanK(map)]));
    dirty.current = true;
  };
  const onDown = (e) => {
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    /* v2.3.3879: a PRIMARY press means no other finger is down: a lift the map
       never heard (a finger let go off it) must not make this one a pinch --
       on a phone every other tap was read as a second finger and dropped
       nothing (mp-mappin) */
    if (e.isPrimary) { ptrs.current.clear(); pinch.current = null; }
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    /* v2.3.3879: a press that may be a tap (one finger, the main button) */
    press.current = ptrs.current.size === 1 && (e.button === undefined || e.button === 0)
      ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
    }
  };
  const onMove = (e) => {
    const p = ptrs.current.get(e.pointerId);
    if (!p) return;
    const map = wheelMapInfo(), cv = cvRef.current;
    if (!map || !cv) return;
    const V = view.current, k = baseScale(cv.clientWidth, cv.clientHeight, map) * V.zoom;
    if (ptrs.current.size === 1) {
      V.cx -= (e.clientX - p.x) / k; V.cy -= (e.clientY - p.y) / k;
      if (e.clientX !== p.x || e.clientY !== p.y) V.touched = true;   /* v2.3.3898: dragged */
      clampView(V, map);
      dirty.current = true;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.current.size === 2 && pinch.current) {
      const [a, b] = [...ptrs.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const r = cv.getBoundingClientRect();
      zoomAt(d / pinch.current.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      pinch.current.d = d;
    }
  };
  const onUp = (e) => {
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size < 2) pinch.current = null;
    /* ═══ v2.3.3879: A TAP DROPS YOUR PIN; A TAP ON IT LIFTS IT ═══
       The map did nothing on a tap before (a drag looks round, two fingers
       or the wheel zoom), so a tap is free: one finger that hardly moved, not
       long held (game/dropPin.js isMapTap).  A drag, a pinch or a long press
       drops nothing. */
    const pr = press.current;
    press.current = null;
    if (!pr || pr.id !== e.pointerId || ptrs.current.size > 0 || !mapPinsOn()) return;
    /* how long the finger was down, by the events' own clocks: a heavy map
       frame between the two handlers is not the player holding (mp-mappin:
       on a slow phone a quick tap read as a long press and dropped nothing) */
    if (!isMapTap(pr.x, pr.y, e.clientX, e.clientY, e.timeStamp - pr.t)) return;
    const cv = cvRef.current, map = wheelMapInfo(), S = stateRef && stateRef.current;
    if (!cv || !map || !S) return;
    const r = cv.getBoundingClientRect(), V = view.current;
    const k = baseScale(cv.clientWidth, cv.clientHeight, map) * V.zoom;
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    /* v2.3.4045: a tap on either pin's head lifts it (where it was drawn,
       not on the screen's edge; its head stands 22 px above its point) */
    let hitPin = null, hd = Infinity;
    for (const d of drawnPins.current) {
      if (d.edge) continue;
      const dd = Math.hypot(sx - d.x, sy - (d.y - 22));
      if (dd <= PIN.HIT_PX && dd < hd) { hd = dd; hitPin = d.color; }
    }
    if (hitPin) { liftPin(S, hitPin); setReplaceAt(null); V.ghost = null; setPinsUpNow(pinsUp(S).join(',')); barMoved(e); dirty.current = true; return; }
    const wx = V.cx + (sx - cv.clientWidth / 2) / k, wy = V.cy + (sy - cv.clientHeight / 2) / k;
    if (wx < 0 || wy < 0 || wx > map.worldW || wy > map.worldH) return;
    /* ═══ v2.3.4045: A FREE SLOT, OR "REPLACE WHICH PIN?" ═══
       A tap drops a pin in a free slot (blue first); with both up the map
       asks which one moves here (PinCards.jsx PinReplaceCard), a ghost pin
       on the spot meanwhile.  A tap while it asks moves the spot. */
    const free = freePinSlot(S);
    if (free) {
      if (dropPin(S, free, wx, wy)) { setPinsUpNow(pinsUp(S).join(',')); barMoved(e); dirty.current = true; }
      return;
    }
    V.ghost = { x: Math.round(wx), y: Math.round(wy) };
    setReplaceAt(V.ghost);
    barMoved(e);
    dirty.current = true;
  };
  /* v2.3.4045: the replace card's answer (v2.3.7400: `e` the press, for the header's settle; the card passes none) */
  const pickReplace = (color, e) => {
    const S = stateRef && stateRef.current, at = view.current.ghost;
    if (S && at) dropPin(S, color, at.x, at.y);
    view.current.ghost = null;
    setReplaceAt(null);
    setPinsUpNow(pinsUp(S).join(','));
    barMoved(e);
    dirty.current = true;
  };
  const cancelReplace = (e) => { view.current.ghost = null; setReplaceAt(null); barMoved(e); dirty.current = true; };
  const onCancel = (e) => { press.current = null; onUp({ pointerId: e.pointerId, clientX: NaN, clientY: NaN }); };
  /* "Remove pin": a click, on its own element, not the map's -- the map never
     sees the press, and it closes nothing */
  const removePin = (color) => (e) => {
    if (e) e.stopPropagation();
    /* v2.3.7400: under the pin header, not the second tap of a double tap on what was Blue, Red or Cancel (or on a
       removal that just slid into the spot of the one before it) */
    const now = evAt(e);
    if (bar && !settled(barAt.current, now)) return;
    const S = stateRef && stateRef.current;
    if (S && liftPin(S, color)) dirty.current = true;
    setPinsUpNow(pinsUp(S).join(','));
    barMoved(e);
  };
  /* v2.3.4045: the pins up, blue first */
  const upList = pinsUpNow ? pinsUpNow.split(',') : [];
  const onWheel = (e) => { const r = cvRef.current.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); };
  const centreOnMe = () => {
    const S = stateRef.current, map = wheelMapInfo();
    if (!S || !S.player || !map) return;
    const V = view.current;
    /* v2.3.3522: in town, ◎ is the town's view (every building named), as
       the map opens there -- 4x the short Wheel stopped short of the names.
       v2.3.3898: the same rule as the map's opening (firstView) */
    applyView(V, firstView(map, cvRef.current, S, V.zoom), map);
    V.touched = false;   /* v2.3.3898: a view of its own again (the late town view may follow) */
    clampView(V, map);
    setZoomShown([V.zoom, V.zoom / spanK(map)]);
    dirty.current = true;
  };
  const zoomBtn = (f) => { const cv = cvRef.current; if (cv) zoomAt(f, cv.clientWidth / 2, cv.clientHeight / 2); };

  /* v2.3.3481: the 2026-10-19 UI review -- sideways the key, one row ~490 px
     wide, ran on across the Wheel's south end and its gate: the Wheel is
     drawn square, 0.96 x the canvas's height, in the middle (baseScale), and
     the key sat on top of it.  On a canvas wider than tall the key keeps to
     the empty margin left of the Wheel (8 px clear of it, never under 150 px)
     and wraps into rows there; upright it is as it was. */
  /* ═══ v2.3.3830: ON A COMPUTER, THE KEY SIZED FROM THE PLAY COLUMN ═══
     The judges' pass (1440 x 900): the key, drawn at the phone's 11 px, was
     small on a big computer window, where the map takes the whole window.
     Its size comes from the play COLUMN, never the window (TRAPS §214): the
     column a computer gives the phone's layout, min(the width, 390/715 of
     the height) -- game.css's --cc-colw, the creator's own -- over the
     phone's 390.  1.26x at 1440 x 900, 1.51x at 1920 x 1080, as it was at
     1280 x 720 (the column is a phone's there), never past 2x.  `zoom`, so
     the words, the little pictures and the rows grow together and its
     layout is the size it is drawn; its widths are divided by it to stay
     where they were (the margin left of the Wheel sideways).  Phones never:
     the computer's wide layout only (deskWide.js). */
  let keyK = deskBigActive() && cvBox && cvBox.oh
    ? Math.max(1, Math.min(2, Math.min(cvBox.ow, cvBox.oh * 390 / 715) / 390))
    : 1;
  if (keyK < 1.05) keyK = 1;   /* a step too small to see only blurs the words */
  const keyMaxW = cvBox && cvBox.w > cvBox.h
    ? Math.max(150, Math.floor((cvBox.w - 0.96 * cvBox.h) / 2) - 18) / keyK
    : (keyK > 1 ? `calc((100% - 90px) / ${keyK.toFixed(3)})` : 'calc(100% - 90px)');
  const btn = { appearance: 'none', width: 46, height: 46, borderRadius: 10, border: '1px solid rgba(216,170,88,0.55)', background: 'rgba(17,30,35,0.92)',
    color: INK, fontSize: 22, fontWeight: 700, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'manipulation' };
  /* ═══ v2.3.7101: ON A PHONE, A FRAME, NOT THE WHOLE SCREEN (card OG part 39, job 2b) ═══
     The owner: "Reduce the size of the expanded minimap frame so it's less disorienting."  On a phone the
     map is a frame in the middle of the play area, about four fifths of its shorter side, the game dimmed
     round it; a tap outside it closes it, as its ✕ does (game/mapFrame.js; the play column's KEPT sizes, the
     band's height left to game.css's --dash-h: no layout read).  A computer keeps the whole window;
     `?mapframe=0` the whole screen on a phone too. */
  const fr = mapFrameOn(fineInput(), sw('mapframe')) ? frameCss(playVw(), playVh()) : null;
  const stop = (e) => e.stopPropagation();
  /* a press that began in the frame and ended outside it (a drag of the map) is no tap outside */
  const outDown = useRef(false);
  const inFrame = (e) => { outDown.current = false; stop(e); };
  /* v2.3.7400: where the header's buttons go (game/mapPinBar.js pinBarPlace): in the title's place on a sideways
     phone's frame (its old width: v2.3.7101 made the map SMALLER, and the draft's 452 px frame took 68% of a 667 x 375
     screen), beside the title on a wide header (a tablet, a computer), a row under it upright, kept there with no
     pin up ("Tap the map to drop a pin" in it), so the first drop never shrinks the map under the finger */
  const pb = bar ? pinBarItems(upList, asking, PIN_SLOTS) : null;
  const place = bar ? pinBarPlace(cvBox ? cvBox.ow : (fr ? fr.cap : playVw()), !!(fr && fr.wide)) : null;
  const pbAt = pb && pb.kind !== 'none' ? place : null;
  const hintInHead = !!(pb && pb.kind === 'none' && pinBarKeepsRow(place));
  const short = sideShort(pbAt);
  const pbBtn = { appearance: 'none', font: 'inherit', boxSizing: 'border-box', minHeight: PIN_BAR.CHIP_H, minWidth: 44, padding: short ? '0 8px' : '0 12px', borderRadius: 22,
    fontSize: short ? 13 : 14, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer', touchAction: 'manipulation', whiteSpace: 'nowrap' };
  /* the row's label in the title's place (sideways): shown whole where it fits beside the buttons, else not at all
     (a zero-wide first item and a line's height: a label too wide wraps to the hidden second line) -- never cut */
  const fitLabel = (text, attrs) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', alignContent: 'flex-start', height: 18, overflow: 'hidden' }}>
      <span aria-hidden="true" style={{ width: 0, height: 18 }} />
      <span {...attrs} style={{ color: BRASS, fontSize: 13, fontWeight: 800, lineHeight: '18px', whiteSpace: 'nowrap' }}>{text}</span>
    </div>
  );
  const pinBar = pbAt ? (
    <div data-world-map-pinbar={pb.kind} data-world-map-pinbar-at={pbAt}
      data-pin-replace={pb.kind === 'replace' ? '' : undefined} role={pb.kind === 'replace' ? 'group' : undefined}
      aria-label={pb.kind === 'replace' ? say(SAY, 'worldMap.replaceAsk') : undefined}
      style={{ display: 'flex', alignItems: 'center', gap: short ? 4 : 6, flex: pbAt === 'row' ? '1 0 100%' : '0 0 auto', order: pbAt === 'row' ? 3 : 1,
        /* v2.3.7400 (the audit): on a computer the ✕ wears its "Esc" cap to its LEFT (game.css, v2.3.3813); it sat 14 px
           over the last chip ("Remove re[Esc]"), so the chips keep its room (capGap) */
        marginRight: capGap(fineInput(), pbAt) - PIN_BAR.HEAD_GAP }}>
      {pb.items.map((it, i) => {
        const k = it.color, pin = k ? PIN_NAME[k].toLowerCase() : '';
        if (it.act === 'remove') {
          return (
            <button key={'r' + k} type="button" data-world-map-unpin={k} aria-label={say(SAY, 'worldMap.removeAria', { pin })} onClick={removePin(k)}
              style={{ ...pbBtn, border: `2px solid ${PIN_CSS[k]}`, background: 'rgba(17,30,35,0.94)', color: INK }}>
              <PinMark color={k} size={short ? 12 : 14} />{short ? PIN_NAME[k] /* "Remove" is the row's label */ : upList.length > 1 ? say(SAY, 'worldMap.removeOne', { pin }) : say(SAY, 'worldMap.removePin')}
            </button>
          );
        }
        if (it.act === 'pick') {
          return (
            <button key={'p' + k} ref={i === 0 ? pickRef : undefined} type="button" data-pin-replace-pick={k} aria-label={say(SAY, 'worldMap.pickAria', { pin })}
              data-enter={i === 0 ? '' : undefined} data-key={i === 0 ? 'Enter' : undefined} data-key-at={i === 0 ? 'inline' : undefined}
              onClick={(e) => { e.stopPropagation(); pickReplace(k, e); }}
              style={{ ...pbBtn, border: `2px solid ${PIN_CSS[k]}`, background: PIN_CSS[k], color: '#FFFFFF' }}>
              <PinMark color={k} size={short ? 12 : 14} />{PIN_NAME[k]}
            </button>
          );
        }
        return (
          <button key="cancel" type="button" data-pin-replace-cancel="" aria-label={say(SAY, 'worldMap.cancelAria')}
            data-esc="" data-key="Esc" data-key-at="inline"   /* Esc cancels the choice, not the map (it comes after the ✕) */
            onClick={(e) => { e.stopPropagation(); cancelReplace(e); }}
            style={{ ...pbBtn, border: '1px solid rgba(238,242,235,.24)', background: 'transparent', color: '#B9C1BF' }}>{say(SAY, 'worldMap.cancel')}</button>
        );
      })}
    </div>
  ) : null;
  const body = (
    <div
      data-world-map=""
      data-map-frame={fr ? (fr.wide ? 'wide' : 'square') : undefined}
      onPointerDown={inFrame}
      onTouchStart={stop}
      style={fr ? fr.frame : { position: 'fixed', inset: 0, zIndex: 9200, background: '#0B161B', display: 'flex', flexDirection: 'column', touchAction: 'none' }}
    >
      <div data-world-map-head="" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: PIN_BAR.HEAD_GAP, rowGap: 6, padding: fr ? '6px 8px 6px 12px' : 'calc(env(safe-area-inset-top, 0px) + 8px) 12px 8px', background: '#111E23', borderBottom: '1px solid rgba(216,170,88,0.35)' }}>
        {short ? (
          /* v2.3.7400: sideways, while the pin buttons are up they take the title's place ("BroTown" and "You are in ..."
             come back with no pin up); the row's label "Remove" or "Replace which pin?" where it fits */
          <div data-world-map-pinlabel="" style={{ flex: 1, minWidth: 0 }}>
            {asking ? fitLabel(say(SAY, 'worldMap.replaceAsk'), { 'data-world-map-ask': '' }) : fitLabel(say(SAY, 'worldMap.removeLabel'))}
          </div>
        ) : (
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: BRASS, fontWeight: 800, fontSize: 16, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(ZONES.wheel && ZONES.wheel.name) || say(SAY, 'worldMap.world') /* v2.3.3039: the name players see */}</div>
            {asking ? (
              <div data-world-map-ask="" style={{ color: BRASS, fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{say(SAY, 'worldMap.replaceAsk')}</div>
            ) : (
              <div data-world-map-where="" style={{ color: INK, fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{where ? say(SAY, 'worldMap.where', { where }) : say(SAY, 'worldMap.finding')}</div>
            )}
          </div>
        )}
        <button type="button" aria-label={say(SAY, 'worldMap.close')} data-world-map-close="" onClick={onClose}
          data-esc="" data-key={asking ? undefined : 'Esc'} data-key-at="hang"   /* v2.3.3407: Esc presses it (game/deskKeys.js) */
          style={{ ...btn, fontSize: 24, position: 'relative', order: 2 }}>×</button>
        {/* v2.3.7400: the pin header AFTER the ✕ in the page's order, though the screen shows it before (CSS order 1,
            the ✕ 2; upright its row is 3): Esc presses the LAST data-esc control in front in the page's order
            (deskKeys.js frontControl), so while the header asks Esc is its Cancel, not the map's ✕.  Kept so on
            purpose: a page order matching the screen would make Esc close the map mid-question. */}
        {pinBar}
        {hintInHead ? (
          /* v2.3.7400 (the audit): upright the row is kept with no pin up, the drop hint in it (it was hidden in the
             phone's frame, v2.3.7101): the first pin no longer grows the header and shrinks the map under the finger */
          <div data-world-map-pinhint="" data-world-map-pinrow="" style={{ flex: '1 0 100%', order: 3, minHeight: PIN_BAR.CHIP_H, display: 'flex', alignItems: 'center', gap: 6,
            color: INK, fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', pointerEvents: 'none' }}>
            <PinMark color={PIN_SLOTS[0]} />{deskWords('Tap the map to drop a pin')}
          </div>
        ) : null}
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <canvas
          ref={cvRef}
          data-world-map-canvas=""
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onWheel={onWheel}
          tabIndex={bar ? -1 : undefined}   /* v2.3.7400: the choice gives the keyboard's focus back to the map */
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none', outline: 'none' }}
        />
        {/* v2.3.3065: north, as on the minimap's frame -- the map never turns */}
        <svg data-world-map-north="" aria-label={say(SAY, 'worldMap.north')} role="img" viewBox="0 0 44 44" width="44" height="44"
          style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }}>
          <circle cx="22" cy="22" r="20.5" fill="rgba(17,30,35,0.92)" stroke="rgba(216,170,88,0.55)" strokeWidth="1" />
          <text x="22" y="15.5" textAnchor="middle" fill={BRASS} fontSize="11.5" fontWeight="900" fontFamily="Source Sans 3, sans-serif">N</text>
          <path d="M22 18 L26 29 L22 27 L18 29 Z" fill={BRASS} />
          <path d="M22 38 L26 29 L22 31 L18 29 Z" fill="#5E6B70" />
        </svg>
        {/* v2.3.7400: the rail, the map's right edge: zoom and ◎ only (game/mapPinBar.js railBox, railGap) */}
        <div data-world-map-rail="" style={{ position: 'absolute', right: fr ? PIN_BAR.RAIL_EDGE : PIN_BAR.RAIL_EDGE_FULL, bottom: fr ? PIN_BAR.RAIL_EDGE : 'calc(env(safe-area-inset-bottom, 0px) + 14px)', display: 'flex', flexDirection: 'column',
          gap: railGap(cvBox ? cvBox.h : null, !!fr) /* v2.3.7400: narrower where 46 px buttons 8 apart would poke out of a short map (667 x 375: ~161 px) */ }}>
          <button type="button" aria-label={say(SAY, 'worldMap.zoomIn')} data-world-map-zoom-in="" onClick={() => zoomBtn(1.6)} style={btn}>+</button>
          <button type="button" aria-label={say(SAY, 'worldMap.zoomOut')} data-world-map-zoom-out="" onClick={() => zoomBtn(1 / 1.6)} style={btn}>−</button>
          <button type="button" aria-label={say(SAY, 'worldMap.backToYou')} data-world-map-me="" onClick={centreOnMe} style={{ ...btn, fontSize: 18 }}>◎</button>
        </div>
        {/* ═══ v2.3.3879: YOUR PIN -- how to drop one, and how to lift it ═══
            v2.3.4045: a chip for each pin up, in its colour ("Remove pin"
            for one, "Remove blue" and "Remove red" for two).
            v2.3.7400: under the pin header they are in the header (above); here only under ?pinbar=0 */}
        {mapPinsOn() ? (upList.length ? (bar ? null : (
          <div style={{ position: 'absolute', left: '50%', top: 10, transform: 'translateX(-50%)', display: 'flex', gap: 8 }}>
            {upList.map((k) => (
              <button key={k} type="button" data-world-map-unpin={k} onClick={removePin(k)} onPointerDown={(e) => e.stopPropagation()}
                style={{ appearance: 'none', minHeight: 44, padding: '0 14px',   /* v2.3.4045: the 44 px touch guide (was 40) */
                  borderRadius: 20, border: `2px solid ${PIN_CSS[k]}`, background: 'rgba(17,30,35,0.94)', color: INK, fontSize: 14, fontWeight: 800,
                  display: 'flex', alignItems: 'center', gap: 2, cursor: 'pointer', touchAction: 'manipulation', whiteSpace: 'nowrap' }}>
                <PinMark color={k} />{upList.length > 1 ? say(SAY, 'worldMap.removeOne', { pin: PIN_NAME[k].toLowerCase() }) : say(SAY, 'worldMap.removePin')}
              </button>
            ))}
          </div>
        )) : hintInHead ? null : (
          <div data-world-map-pinhint="" style={{ position: 'absolute', left: '50%', top: 12, transform: 'translateX(-50%)', pointerEvents: 'none',
            padding: '6px 12px', borderRadius: 16, background: 'rgba(17,30,35,0.85)', color: INK, fontSize: 12.5, fontWeight: 700,
            display: fr ? 'none' : 'flex' /* v2.3.7101: not in the phone's small frame */, alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
            <PinMark color={PIN_SLOTS[0]} />{deskWords('Tap the map to drop a pin')}
          </div>
        )) : null}
        {replaceAt && mapPinsOn() && !bar ? <PinReplaceCard onPick={pickReplace} onCancel={cancelReplace} /> : null}
        {fr && !keyOpen ? (
          <button type="button" data-world-map-keychip="" onClick={() => setKeyOpen(true)}
            style={{ position: 'absolute', left: 8, bottom: 8, minHeight: 36, padding: '0 12px', borderRadius: 18, border: '1px solid rgba(216,170,88,0.55)',
              background: 'rgba(17,30,35,0.9)', color: INK, fontSize: 12.5, fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation' }}>{say(SAY, 'worldMap.keyChip')}</button>
        ) : null}
        <div data-world-map-legend="" onClick={fr ? () => setKeyOpen(false) : undefined} style={{ position: 'absolute', left: fr ? 8 : 10, bottom: fr ? 8 : 'calc(env(safe-area-inset-bottom, 0px) + 12px)', display: fr && !keyOpen ? 'none' : 'flex', flexWrap: 'wrap', gap: '4px 10px', maxWidth: keyMaxW,
          padding: '6px 9px', borderRadius: 8, background: 'rgba(17,30,35,0.85)', color: INK, fontSize: 11,
          ...(keyK > 1 ? { zoom: +keyK.toFixed(3) } : null) }}>
          {/* v2.3.3780: the map's own glyphs (mapGlyphs.js), not dots */}
          <Key glyph="town">{say(SAY, 'worldMap.keyTown')}</Key>
          <Key glyph="camp">{say(SAY, 'worldMap.keyCamp')}</Key>
          <Key glyph="pass">{say(SAY, 'worldMap.keyPass')}</Key>
          <Key glyph="gate">{say(SAY, 'worldMap.keyGate')}</Key>
          <Key glyph="landmark">{say(SAY, 'worldMap.keyLandmark')}</Key>
          <Key shape="line" color="#F2E4C2">{say(SAY, 'worldMap.keyRoad')}</Key>
          <Key shape="line" color="#5AAEE8">{say(SAY, 'worldMap.keyRiver')}</Key>
          <Key shape="star" color={C_STAR}>{say(SAY, 'worldMap.keyQuest')}</Key>
          {pinsShown ? <Key shape="pin">{say(SAY, 'worldMap.keyQuestPin')}</Key> : null}
          {upList.length && mapPinsOn() ? <span data-world-map-key="droppin" style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}>{upList.map((k) => <PinMark key={k} color={k} size={12} />)}{say(SAY, 'worldMap.keyPins', { n: upList.length })}</span> : null}
          {partyShown ? <Key shape="dot" color={PARTY_MARK.CSS}>party</Key> : null}
          {zoomShown[0] >= AT.others ? <Key glyph="bro">{say(SAY, 'worldMap.keyBro')}</Key> : null}
          {zoomShown[1] >= AT.monster ? <Key glyph="monster">{say(SAY, 'worldMap.keyMonster')}</Key> : null}
          {zoomShown[1] >= AT.node ? <Key glyph="ore">{say(SAY, 'worldMap.keyOre')}</Key> : null}
          {zoomShown[1] >= AT.node ? <Key glyph="tree">{say(SAY, 'worldMap.keyTree')}</Key> : null}
          {zoomShown[1] >= AT.node ? <Key glyph="fish">{say(SAY, 'worldMap.keyFish')}</Key> : null}
          {zoomShown[0] < AT.camp ? <span style={{ color: '#B6C1BE' }}>{say(SAY, 'worldMap.zoomMore')}</span> : null}
        </div>
      </div>
    </div>
  );
  if (!fr) return body;
  /* the game round the frame: a tap there (its own press, never one that began in the frame) closes the map */
  return (
    <div data-world-map-backdrop="" onPointerDown={(e) => { outDown.current = e.target === e.currentTarget; stop(e); }} onTouchStart={stop}
      onClick={(e) => { if (outDown.current && e.target === e.currentTarget) { outDown.current = false; onClose(); } }}
      style={fr.backdrop}>
      {body}
    </div>
  );
}

/* v2.3.3879's PinGlyph, the pin as the map draws it: v2.3.4045 PinCards.jsx PinMark, in either pin's colour */

function Key({ shape, color, glyph, children }) {
  /* v2.3.3780: a glyph, drawn from the very paths the map draws (mapGlyphs.js) */
  if (glyph && GLYPHS[glyph]) {
    const G = GLYPHS[glyph];
    return <span data-world-map-key={glyph} style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}>
      <svg viewBox="-1 -1 18 18" width="15" height="15" aria-hidden="true" style={{ marginRight: 4, flex: '0 0 auto' }}>
        <path d={G.body} fill={G.color} stroke="rgba(11,22,27,0.92)" strokeWidth="2.2" strokeLinejoin="round" style={{ paintOrder: 'stroke' }} />
        {G.detail ? <path d={G.detail} fill={glyphDetailColor(glyph)} /> : null}
      </svg>{children}</span>;
  }
  const s = { display: 'inline-block', width: 9, height: 9, marginRight: 4, verticalAlign: -1, background: color };
  if (shape === 'dot') Object.assign(s, { borderRadius: 9 });
  if (shape === 'diamond') Object.assign(s, { transform: 'rotate(45deg) scale(.8)' });
  if (shape === 'tri') Object.assign(s, { background: 'none', width: 0, height: 0, borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderBottom: `9px solid ${color}` });
  if (shape === 'line') Object.assign(s, { height: 3, width: 12, borderRadius: 2, verticalAlign: 2 });
  if (shape === 'star') return <span style={{ whiteSpace: 'nowrap' }}><span style={{ color, marginRight: 3, fontSize: 12, lineHeight: 1 }}>★</span>{children}</span>;
  /* v2.3.3525: the townsfolk's quest pin, the owner's picture */
  if (shape === 'pin') return <span data-world-map-key="pin" style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}><img src={QUEST_PIN.offer} alt="" draggable={false} style={{ width: 10, height: 12, marginRight: 4, flex: '0 0 auto' }} />{children}</span>;
  return <span style={{ whiteSpace: 'nowrap' }}><span style={s} />{children}</span>;
}

/* CSS px per game px at zoom 1: the whole Wheel fits, with a little room */
function baseScale(w, h, map) { return (Math.min(w, h) * 0.96) / Math.max(map.worldW, map.worldH); }
function clampView(V, map) {
  V.cx = Math.max(0, Math.min(map.worldW, V.cx));
  V.cy = Math.max(0, Math.min(map.worldH, V.cy));
}

/* ═══ v2.3.3522: THE TOWN'S VIEW (the first effect's note) ═══
   Every building's door on the screen with room round each for its picture
   above and its name below, and clear of the map's own furniture -- the
   compass (top left), the zoom buttons (right), the key (bottom).  The
   buildings' doors (the feet of their steps, game px) are where the names
   hang; the roofs above them are the picture's, not the names'.  Never under
   the zoom the buildings are named from (AT.town, at the short Wheel's
   scale), never past ZOOM_MAX.  Null before the worker has said where the
   doors are (the map then opens as it always did). */
const TOWN_PAD = { l: 52, r: 66, t: 64, b: 86 };   /* CSS px kept clear round the doors */
function townDoorsBox() {
  let doors = [];
  try { doors = wheelTownDoors(); } catch (e) { doors = []; }
  if (!doors.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const d of doors) { x0 = Math.min(x0, d.x); x1 = Math.max(x1, d.x); y0 = Math.min(y0, d.y); y1 = Math.max(y1, d.y); }
  return { x0, y0, x1, y1, n: doors.length };
}
function townView(map, w, h) {
  const b = townDoorsBox();
  if (!b || !map || !(w > 0) || !(h > 0)) return null;
  const aw = Math.max(40, w - TOWN_PAD.l - TOWN_PAD.r), ah = Math.max(40, h - TOWN_PAD.t - TOWN_PAD.b);
  const k = Math.min(aw / Math.max(1, b.x1 - b.x0), ah / Math.max(1, b.y1 - b.y0));
  const base = baseScale(w, h, map);
  const zoom = Math.max(AT.town * spanK(map), Math.min(ZOOM_MAX * spanK(map), k / base));
  const kz = base * zoom;
  /* the padded box's middle on the screen's middle */
  return { zoom,
    cx: (b.x0 + b.x1) / 2 + (TOWN_PAD.r - TOWN_PAD.l) / 2 / kz,
    cy: (b.y0 + b.y1) / 2 + (TOWN_PAD.b - TOWN_PAD.t) / 2 / kz };
}
/* At home: BroTown or its commons -- the top bar reads "BroTown" on both, the
   commons "safe" too (v2.3.3898: the commons counts; before it only region
   'town' did, so a player on the commons opened the whole Wheel).  The
   worker's word for the spot under you only when it is FRESH, for the cell
   you are in: its last answer can be where you died (wheelTrial.js
   wheelHere), so a respawn in town opened the whole Wheel.  With no fresh
   answer: within a short walk of the town's doors, or -- before the worker
   has named them -- within the safe ground round the town's middle. */
function inTownNow(P, map) {
  try {
    const here = wheelHere(P.x, P.y);
    if (here && here.fresh && here.region) return here.region === 'town' || here.region === 'commons';
  } catch (e) { /* no answer yet */ }
  const b = townDoorsBox();
  if (b && P.x >= b.x0 - 300 && P.x <= b.x1 + 300 && P.y >= b.y0 - 500 && P.y <= b.y1 + 300) return true;
  const T = map && map.hub && map.hub.town;
  const safeR = ZONES && ZONES.wheel && Number(ZONES.wheel.safeR);
  return !!(T && safeR > 0 && Math.hypot(P.x - T.x, P.y - T.y) <= safeR);
}
/* ═══ v2.3.3898: THE MAP'S FIRST VIEW (the opening and ◎) ═══
   At home: the town's view (every building on the screen, named); before
   the worker has named the buildings, the town's middle at the zoom they are
   named from (AT.town), marked `waitTown` so the town's view takes over when
   the doors come (unless the player has moved the map by then).  Anywhere
   else: you, up close (◎'s 4x the short Wheel, or nearer if already
   nearer).  Never zoom 1. */
function firstView(map, cv, S, zoomNow) {
  const P = S && S.player;
  const k = spanK(map);
  const near = Math.max(Number(zoomNow) || 1, 4 * k);
  if (!P) return { zoom: near, cx: map.hub && map.hub.town ? map.hub.town.x : map.worldW / 2, cy: map.hub && map.hub.town ? map.hub.town.y : map.worldH / 2 };
  if (inTownNow(P, map)) {
    const tv = cv ? townView(map, cv.clientWidth, cv.clientHeight) : null;
    if (tv) return { ...tv, waitTown: false };
    const T = map.hub && map.hub.town;
    if (T) return { zoom: AT.town * k, cx: T.x, cy: T.y, waitTown: true };
  }
  return { zoom: near, cx: P.x, cy: P.y, waitTown: false };
}
function applyView(V, v, map) {
  V.zoom = Math.max(1, Math.min(ZOOM_MAX * spanK(map), v.zoom));
  V.cx = v.cx; V.cy = v.cy;
  V.waitTown = !!v.waitTown;
  clampView(V, map);
}
/* A building's name in two lines, split at the space nearest its middle
   ("Auction" / "House"), for a street where one line would not fit */
function twoLines(name) {
  const s = String(name || '');
  const sp = [];
  for (let i = 0; i < s.length; i++) if (s[i] === ' ') sp.push(i);
  if (!sp.length) return null;
  let at = sp[0];
  for (const i of sp) if (Math.abs(i - s.length / 2) < Math.abs(at - s.length / 2)) at = i;
  return [s.slice(0, at), s.slice(at + 1)];
}

/* v2.3.3319: the long Wheel's lands up close (src/ui/worldMapDetail.js), the
   tiles over the view, each to whole pixels so two side by side never leave a
   hairline of the coarse picture between them -- how many were drawn, or null
   when there are none to draw (not zoomed in that far, or none baked) */
function drawMapDetail(g, ov, map, V, k, w, h, X, Y, t) {
  const view = { x0: V.cx - w / 2 / k, y0: V.cy - h / 2 / k, x1: V.cx + w / 2 / k, y1: V.cy + h / 2 / k };
  const tiles = mapDetailFor(view, (map.worldW / ov.width) * k, t);
  if (!tiles) return null;
  for (const T of tiles) {
    const x0 = Math.floor(X(T.x)), y0 = Math.floor(Y(T.y)), x1 = Math.ceil(X(T.x + T.w)), y1 = Math.ceil(Y(T.y + T.h));
    if (T.bm) g.drawImage(T.bm, x0, y0, x1 - x0, y1 - y0);
    else { g.fillStyle = T.fill; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
  }
  return tiles.length;
}

/* ── drawing ── */
/* v2.3.4470: the map's redraws while only you move: at most one every this many ms (ten a second) */
const MAP_MOVE_MS = 100;
function draw(g, w, h, dpr, map, V, P, facing, t, S) {
  /* v2.3.3315: `z` the map's own zoom, for what lies along the lands; `zr`
     the short Wheel's, for what is the same size on either (AT_REL) */
  const k = baseScale(w, h, map) * V.zoom, z = V.zoom, zr = V.zoom / spanK(map);
  const X = (x) => (x - V.cx) * k + w / 2, Y = (y) => (y - V.cy) * k + h / 2;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#16324A';
  g.fillRect(0, 0, w, h);
  /* the land, a touch darker for the labels -- v2.3.3024: each land one
     flat colour, as on the minimap (wheelTrial.js landsCanvas) */
  const ov = wheelOverviewLands();
  let detailN = null;
  if (ov && ov.width) {
    g.imageSmoothingEnabled = true;
    g.drawImage(ov, X(0), Y(0), map.worldW * k, map.worldH * k);
    /* v2.3.3319: zoomed in, the long Wheel's lands as fine everywhere as
       round you (src/ui/worldMapDetail.js) */
    detailN = drawMapDetail(g, ov, map, V, k, w, h, X, Y, t);
    /* v2.3.3315: the long Wheel's whole-map picture is a pixel every 16
       cells; round you the blocks' lands are four times finer, as the
       short Wheel's whole picture is (wheelTrial.js wheelLocalLands) */
    const L = P ? wheelLocalLands(P.x, P.y) : null;
    if (L && L.canvas && L.canvas.width) g.drawImage(L.canvas, X(L.x), Y(L.y), L.w * k, L.h * k);
    g.fillStyle = 'rgba(8, 14, 20, 0.16)';
    g.fillRect(0, 0, w, h);
  }
  /* the lines */
  const line = (want, width, color, dash) => {
    g.beginPath();
    for (const r of map.routes) {
      if (!want(r) || r.pts.length < 4) continue;
      g.moveTo(X(r.pts[0]), Y(r.pts[1]));
      for (let i = 2; i < r.pts.length; i += 2) g.lineTo(X(r.pts[i]), Y(r.pts[i + 1]));
    }
    g.lineWidth = width; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
    g.setLineDash(dash || []);
    g.stroke();
    g.setLineDash([]);
  };
  const lw = Math.min(4, 1 + z * 0.22);
  line((r) => r.kind === 'river', lw * 1.25, '#5AAEE8');
  line((r) => r.kind === 'rail', Math.max(1, lw * 0.6), 'rgba(43,35,32,0.9)', [4, 3]);
  line((r) => r.kind === 'road' && !r.trunk, Math.max(1, lw * 0.7), 'rgba(230,213,174,0.85)');
  line((r) => r.kind === 'road' && r.trunk, lw, 'rgba(242,228,194,0.95)');

  /* ── v2.3.3057: the details, under every label ── */
  const more = { ticks: 0, nodes: 0, others: 0, monsters: 0, quest: null, buildings: 0, buildingIcons: 0, buildingsAt: 0, bridges: 0, ponds: 0, tierLabels: 0, party: 0, partyNames: 0,
    questPins: 0, questPinNames: 0, pins: [],   /* v2.3.3525: the townsfolk's quest pins */
    mapPins: [],   /* v2.3.3766: the board's red and blue pins */
    dungeons: 0,   /* v2.3.3540: the dungeons' mouths named with their levels */
    glyphs: { town: 0, camp: 0, pass: 0, gate: 0, landmark: 0, monster: 0, fish: 0, tree: 0, ore: 0, bro: 0 },   /* v2.3.3780: each glyph drawn (the probe's) */
    dungeonLines: [],   /* v2.3.3573: ...and what each says (the probe's; a party dungeon says its players) */
    detail: detailN,   /* v2.3.3319: the lands' tiles drawn up close (null: none to draw) */
    labelsUnmeasured: 0 };   /* v2.3.6290: the labels refused off the screen before they were measured (the probe's) */
  const onScreen = (x, y, pad = 30) => x > -pad && y > -pad && x < w + pad && y < h + pad;
  /* each land's level bands: a tick across the spoke every five levels */
  if (z >= AT.tier && map.spokeHalf) {
    g.beginPath();
    for (const L of map.lands) {
      const T = L.ticks || [];
      for (let i = 2; i + 1 < T.length; i += 2) {   /* the first is the commons' edge */
        const hx = -L.uy * map.spokeHalf, hy = L.ux * map.spokeHalf;
        const x0 = X(T[i] - hx), y0 = Y(T[i + 1] - hy), x1 = X(T[i] + hx), y1 = Y(T[i + 1] + hy);
        if (!onScreen(x0, y0, w) && !onScreen(x1, y1, w)) continue;
        g.moveTo(x0, y0); g.lineTo(x1, y1);
        more.ticks++;
      }
    }
    g.lineWidth = 1; g.strokeStyle = 'rgba(244,240,231,0.32)'; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]);
  }
  /* the resources, where they grow: tinted by tier, faint without the tool */
  if (zr >= AT.node && S && Array.isArray(S.gatherNodes)) {
    const r = Math.max(4.2, Math.min(7, 2 + zr * 0.25));   /* v2.3.3780: 11 px across at least, a glyph to read */
    for (const n of S.gatherNodes) {
      if (!n || !n.alive || !NODE_TINT[n.nodeType]) continue;
      const x = X(n.x), y = Y(n.y);
      if (!onScreen(x, y)) continue;
      const lvl = n.gatherLvl || 1, tier = lvl >= 21 ? 21 : lvl >= 16 ? 16 : lvl >= 11 ? 11 : lvl >= 6 ? 6 : 1;   /* v2.3.3094: + 16, 21 */
      let tool = true;
      try { tool = hasGatherTool(S.rpg || null, n.nodeType); } catch (e) { tool = true; }
      g.globalAlpha = tool ? 1 : 0.45;
      /* v2.3.3780: a rock with its metal's fleck, a tree, a fish -- tinted by
         tier (the ore's fleck), as the dots were */
      const kind = NODE_GLYPH[n.nodeType], tint = NODE_TINT[n.nodeType][tier];
      if (kind === 'ore') drawGlyph(g, 'ore', x, y, r * 2.6, null, tint);
      else drawGlyph(g, kind, x, y, r * 2.6, tint);
      g.globalAlpha = 1;
      more.nodes++;
      more.glyphs[kind]++;
    }
  }
  /* the monsters near you (the only ones you are told about), then the bros */
  if (zr >= AT.monster && S && Array.isArray(S.monsters)) {
    for (const m of S.monsters) {
      if (!m || m.alive === false || m.dead || (m.hp != null && m.hp <= 0)) continue;
      const x = X(m.x), y = Y(m.y);
      if (!onScreen(x, y)) continue;
      drawGlyph(g, 'monster', x, y, 12);   /* v2.3.3780: a horned head, not a red dot */
      more.monsters++;
      more.glyphs.monster++;
    }
  }
  const othersAt = [];
  /* v2.3.3277: your party is drawn on its own, below, at every zoom */
  const party = partyIdsOf(S);
  if (z >= AT.others && S && S.others) {
    /* v2.3.3243: where each is now -- a far one is sent about once a second
       (src/game/peerDot.js) */
    const now = Date.now(), at = { x: 0, y: 0 };
    for (const id in S.others) {
      const o = S.others[id];
      if (party && party.has(id)) continue;
      if (!o || (o.zone || o.z) !== S.currentZone || typeof o.x !== 'number') continue;
      /* v2.3.3250: a parked copy is nowhere real (src/game/presence2.js); the
         watch this map opened brings them all, where they are, within a
         roster */
      if (o._away) continue;
      peerDotAt(o, now, at);
      const x = X(at.x), y = Y(at.y);
      if (!onScreen(x, y)) continue;
      drawGlyph(g, 'bro', x, y, 13);   /* v2.3.3780: a little person, not a green dot */
      more.glyphs.bro++;
      othersAt.push({ x, y, name: o.name || '' });
      more.others++;
    }
  }
  /* ═══ v2.3.3277: YOUR PARTY (src/game/partyMarks.js) ═══
     In the party's blue with a light rim, bigger than a bro and at every
     zoom (the bros only from AT.others), and named -- the worker sends your
     party wherever they are in the Wheel (presence2.js), so this is where
     they really are. */
  const partyAt = [];
  if (party && S && S.others) {
    const now = Date.now(), at = { x: 0, y: 0 };
    for (const id of party) {
      const o = Object.prototype.hasOwnProperty.call(S.others, id) ? S.others[id] : null;
      if (!o || o._away || (o.zone || o.z) !== S.currentZone || typeof o.x !== 'number') continue;
      peerDotAt(o, now, at);
      const x = X(at.x), y = Y(at.y);
      if (!onScreen(x, y)) continue;
      g.beginPath(); g.arc(x, y, 6.5, 0, Math.PI * 2);
      g.fillStyle = PARTY_MARK.CSS; g.fill();
      g.lineWidth = 2; g.strokeStyle = PARTY_MARK.RIM_CSS; g.stroke();
      g.beginPath(); g.arc(x, y, 8.4, 0, Math.PI * 2);
      g.lineWidth = 1.2; g.strokeStyle = HALO; g.stroke();
      partyAt.push({ x, y, name: o.name || '' });
      more.party++;
    }
  }
  /* the quest's way: the gold road from you to its star, cased dark */
  let quest = null;
  try { quest = S ? questRoutePoint(S.currentZone, S.rpg || null, S) : null; } catch (e) { quest = null; }
  if (quest && P && isFinite(quest.x) && isFinite(quest.y)) {
    const px = X(P.x), py = Y(P.y), qx = X(quest.x), qy = Y(quest.y);
    /* v2.3.7101 (card OG part 39): clear of you, short of the star, its dashes paid for their round ends
       (game/mapFrame.js questLineEnds, roundDash: it read as a stretched chain, 12 px of gold, 3 of gap) */
    const qe = questLineEnds(px, py, qx, qy);
    if (qe) {
      g.beginPath(); g.moveTo(qe.x0, qe.y0); g.lineTo(qe.x1, qe.y1);
      g.lineCap = 'round';
      g.setLineDash([]);
      g.lineWidth = QUEST_LINE.CASE_W; g.strokeStyle = 'rgba(11,22,27,0.55)'; g.stroke();
      g.lineWidth = QUEST_LINE.W; g.strokeStyle = C_STAR; g.setLineDash(roundDash(QUEST_LINE.DASH, QUEST_LINE.W)); g.stroke(); g.setLineDash([]);
      const arrow = questArrowPoints(px, py, qx, qy);
      if (arrow) {
        g.save();
        g.beginPath(); g.moveTo(arrow[0], arrow[1]);
        for (let i = 2; i < arrow.length; i += 2) g.lineTo(arrow[i], arrow[i + 1]);
        g.closePath(); g.fillStyle = C_STAR; g.fill();
        g.lineWidth = 1.2; g.lineJoin = 'round'; g.strokeStyle = HALO; g.stroke();
        g.restore();
      }
    }
    starAt(g, qx, qy, 9);
    more.quest = { x: Math.round(quest.x), y: Math.round(quest.y), qid: quest.qid || null, way: quest.way || null };   /* v2.3.3522: + whose road */
    /* v2.3.6867 (card MN step 8, "Decided" 7): the map LIGHTS the tracked quest's star as it opens -- a gold
       ring pulsing round it for its first seconds, at the map's edge toward it while it is off the screen
       (src/game/menus3Map.js).  Only under ?menus3 (V.litAt -1 otherwise): ?menus3=0 draws today's map */
    const lit = V && V.litAt >= 0 ? mapLit(V.litAt, t) : null;
    const at = lit ? mapEdge(qx, qy, w, h, MENUS3_MAP.EDGE) : null;
    if (lit && at) {
      g.save();
      g.globalAlpha = lit.alpha;
      g.beginPath(); g.arc(at.x, at.y, lit.r, 0, Math.PI * 2);
      g.lineWidth = 5; g.strokeStyle = HALO; g.stroke();
      g.lineWidth = 3; g.strokeStyle = C_STAR; g.stroke();
      if (at.edge) starAt(g, at.x, at.y, 7);
      g.restore();
      V.litShown = true;
      more.questLit = { x: Math.round(at.x), y: Math.round(at.y), edge: at.edge };
    }
  }
  /* ═══ v2.3.3766: THE BOARD'S PINS (game/mapPins.js) ═══
     ...and v2.3.3879's own pin, purple.  v2.3.4045: ONE pair of pins, blue
     and red, each a board row or a place (game/pinSlots.js), drawn with a
     dashed line from you to each (ui/worldMapPins.js): at every zoom, off the
     screen at its edge on the line from the middle.  Over the quest's road
     and star: they are where you chose to go. */
  if (S) {
    loadPins(S, null, boardPinnable);
    more.mapPins = drawMapPins(g, S, X, Y, w, h, P, V.ghost || null);
  }
  /* ═══ v2.3.3525: THE QUEST PINS (src/game/questPins.js) ═══
     Every townsperson with a quest for you, in the pin over his head -- the
     owner: "Make the quest icons appear on the minimap and map too".  At every
     zoom (the town's few in the middle of the Wheel, zoomed out), bigger once
     the buildings are named, then named themselves (below); its tip just over
     where he stands, so the quest's star there still shows.  Found here,
     drawn with the buildings (drawPins, below). */
  const pinsAt = [];
  const pinBig = zr >= AT.town;
  const pw = pinBig ? MAP_PIN.TOWN_W : MAP_PIN.WORLD_W, ph = pinBig ? MAP_PIN.TOWN_H : MAP_PIN.WORLD_H;
  for (const q of questPinsOf(S)) {
    const x = X(q.x), y = Y(q.y) - 4;
    if (!onScreen(x, y, 40)) continue;
    pinsAt.push({ x, y, name: q.name, state: q.state });
  }

  /* labels: placed in order of importance, each only where it clears the
     ones before it */
  const placed = [];
  const free = (x0, y0, x1, y1) => {
    if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) return false;
    for (const r of placed) if (x0 < r[2] && x1 > r[0] && y0 < r[3] && y1 > r[1]) return false;
    return true;
  };
  const counts = { lands: 0, stages: 0, camps: 0, passes: 0, gates: 0, sites: 0, roads: 0 };
  /* v2.3.7182: bounded measureText width cache (font + text -> px, max 512) so
     map pans and redraws do not re-shape identical static labels every frame */
  const _twCache = draw._twCache || (draw._twCache = new Map());
  /* a label of one or two lines centred on (x, y); `mark` draws its icon
     just above it */
  const label = (x, y, lines, opts = {}) => {
    const size = opts.size || 12, sub = opts.subSize || Math.max(10, size - 2);
    /* ═══ v2.3.6290: A LABEL THAT CANNOT REACH THE SCREEN IS NOT MEASURED (card HB2 PR 11; `?afterpaint`) ═══
       Every label was measured (measureText, the font's shaping) before `free` turned it away for lying off the
       screen: every stage, camp and land of the whole Wheel at every draw, most of them far outside the town's
       view.  The first draw after the map opens measured them all cold (mp-heldsweep, `windows`: one 73-137 ms
       hold, half of it measureText).  `free` refuses a box wholly off the screen, so such a label is refused here
       first, by what needs no measuring: its height (the lines and their sizes) and, across, a width no string
       reaches (two of its largest font's sizes a character).  Only refusals `free` would make: the same labels
       drawn in the same places.  A forced label is drawn wherever it is, so it is always measured.
       `?afterpaint=0`: measured first, as before. */
    if (AFTER_PAINT && !opts.force) {
      const bh0 = size + (lines[1] ? (opts.same ? size : sub) + 3 : 0);
      const top0 = opts.below ? y : y - bh0 / 2;
      const n = Math.max(String(lines[0]).length, lines[1] ? String(lines[1]).length : 0);   /* as measureText reads them */
      const half = n * Math.max(size, sub) + 3;   /* half of the widest the box can be, its 3 px pad included */
      if (top0 + bh0 + 2 < 0 || top0 - 2 > h || x + half < 0 || x - half > w) { more.labelsUnmeasured++; return false; }
    }
    const f0 = `${opts.weight || 700} ${size}px system-ui, -apple-system, sans-serif`;
    const k0 = f0 + '\0' + lines[0];
    let w0 = _twCache.get(k0);
    if (w0 === undefined) {
      g.font = f0;
      w0 = g.measureText(lines[0]).width;
      if (_twCache.size >= 512) _twCache.clear();
      _twCache.set(k0, w0);
    }
    /* v2.3.3522: `same` -- a name wrapped onto two lines keeps its own look */
    const f1 = opts.same ? f0 : `600 ${sub}px system-ui, -apple-system, sans-serif`;
    let w1 = 0;
    if (lines[1]) {
      const k1 = f1 + '\0' + lines[1];
      w1 = _twCache.get(k1);
      if (w1 === undefined) {
        g.font = f1;
        w1 = g.measureText(lines[1]).width;
        if (_twCache.size >= 512) _twCache.clear();
        _twCache.set(k1, w1);
      }
    }
    const bw = Math.max(w0, w1), bh = size + (lines[1] ? (opts.same ? size : sub) + 3 : 0);
    /* `below`: (x, y) is the label's top middle, under an icon */
    const top = opts.below ? y : y - bh / 2;
    if (!opts.force && !free(x - bw / 2 - 3, top - 2, x + bw / 2 + 3, top + bh + 2)) return false;
    placed.push([x - bw / 2 - 3, top - 2, x + bw / 2 + 3, top + bh + 2]);
    g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    g.font = `${opts.weight || 700} ${size}px system-ui, -apple-system, sans-serif`;
    g.lineWidth = 3.5; g.strokeStyle = HALO; g.strokeText(lines[0], x, top);
    g.fillStyle = opts.color || INK; g.fillText(lines[0], x, top);
    if (lines[1]) {
      g.font = opts.same ? `${opts.weight || 700} ${size}px system-ui, -apple-system, sans-serif` : `600 ${sub}px system-ui, -apple-system, sans-serif`;
      g.strokeText(lines[1], x, top + size + 3);
      g.fillStyle = opts.same ? (opts.color || INK) : (opts.subColor || BRASS); g.fillText(lines[1], x, top + size + 3);
    }
    return true;
  };
  /* v2.3.3780: a tent, two peaks and their gap, an arch, a flag (mapGlyphs.js);
     a place of note wears the landmark's flag */
  const icon = (kind, x, y, s = 1) => {
    const gk = kind === 'site' ? 'landmark' : kind;
    if (!GLYPHS[gk]) return;
    drawGlyph(g, gk, x, y, (gk === 'gate' ? 16 : 14) * s);
    more.glyphs[gk]++;
  };

  /* v2.3.3525: the quest pins, drawn once the buildings' pictures are -- a
     keeper stands at his own door, under his building's picture -- with
     their room kept, and once the buildings are named each named before
     them (he is who you are looking for) */
  let pinsDrawn = false;
  const drawPins = () => {
    if (pinsDrawn) return;
    pinsDrawn = true;
    for (const p of pinsAt) {
      const img = pinImg(p.state);
      if (img) g.drawImage(img, p.x - pw / 2, p.y - ph, pw, ph);
      else {
        g.beginPath(); g.arc(p.x, p.y - ph / 2, pw / 2, 0, Math.PI * 2);
        g.fillStyle = p.state === 'ready' ? '#58B97B' : p.state === 'waiting' ? '#B0B0B0' : '#D8AA58';
        g.fill(); g.lineWidth = 1.5; g.strokeStyle = HALO; g.stroke();
      }
      placed.push([p.x - pw / 2, p.y - ph, p.x + pw / 2, p.y]);
      more.questPins++;
      more.pins.push({ name: p.name, state: p.state, x: Math.round(p.x), y: Math.round(p.y), w: pw, h: ph, art: !!img });
    }
    if (pinBig) {
      for (const p of pinsAt) {
        if (p.name && label(p.x, p.y + 2, [folkDisplayName(p.name)], { size: 11, below: true, weight: 700, color: '#F2C14E' })) more.questPinNames++;
      }
    }
  };

  /* ═══ v2.3.3522: IN TOWN, THE BUILDINGS GO FIRST ═══
     The owner: "When you're in town make the expanded map zoomed in on the
     town so you can see which building is labeled where on the map", and of
     the minimap, "Have icons representing each building on each building".
     Up close (zr >= AT.town) each building wears its picture at its door --
     the minimap's (rendering/wheelBuildingIcons.js; v2.3.3057's little drawn
     house only while it has not loaded) -- and its name under it, placed
     BEFORE your own mark so a name keeps its room (your mark is drawn over,
     as it always is), and wrapped onto two lines (twoLines) where one line
     would run into its neighbour's.  A shut one is grey, "shut" under its
     name.
     Your mark's own room is kept first (you arrive just south of the Town
     Hall's door, where its name goes), and a name that finds no room under
     its picture goes over it: every building keeps its name. */
  if (zr >= AT.town) {
    if (P) placed.push([X(P.x) - 18, Y(P.y) - 18, X(P.x) + 18, Y(P.y) + 18]);
    let doors = [];
    try { doors = wheelTownDoors(); } catch (e) { doors = []; }
    const at = [];
    for (const d of doors) {
      const x = X(d.x), y = Y(d.y);
      if (!onScreen(x, y, 60)) continue;
      const pic = wheelBuildingIconCanvas(d.id, d.closed);
      const top = y - TOWN_ICON_PX - 2;
      if (pic) {
        g.save();
        if (d.closed) g.globalAlpha = 0.85;
        g.imageSmoothingEnabled = true;
        g.drawImage(pic, x - TOWN_ICON_PX / 2, top, TOWN_ICON_PX, TOWN_ICON_PX);
        g.restore();
        more.buildingIcons++;
      } else houseAt(g, x, y - 9, d.closed ? '#8D9B98' : '#E6D5AE');
      placed.push([x - TOWN_ICON_PX / 2, top, x + TOWN_ICON_PX / 2, y - 2]);
      at.push({ x, y, top, d });
    }
    more.buildingsAt = at.length;
    drawPins();   /* v2.3.3525: over the pictures, named before the buildings */
    for (const b of at) {
      const d = b.d;
      const opt = { size: 11, weight: 700, color: d.closed ? '#B6C1BE' : INK, subColor: '#8D9B98', subSize: 11 };
      /* one line, else two (a shut one is always its name over "shut");
         under the picture, else over it -- 11 px a line, 3 between */
      const two = d.closed ? null : twoLines(d.name);
      const tries = d.closed ? [[[d.name, say(SAY, 'worldMap.shut')], false]] : [[[d.name], false]].concat(two ? [[two, true]] : []);
      let ok = false;
      for (const [lines, same] of tries) {
        if (ok) break;
        ok = label(b.x, b.y, lines, Object.assign({}, opt, { below: true, same }));
      }
      for (const [lines, same] of tries) {
        if (ok) break;
        const bh = lines.length > 1 ? 25 : 11;
        ok = label(b.x, b.top - 3 - bh / 2, lines, Object.assign({}, opt, { same }));
        if (ok) more.buildingsOver = (more.buildingsOver || 0) + 1;
      }
      /* v2.3.3814: and if neither had room (lane A's judge pass: "names
         every building except the Town Hall" -- your mark, kept first, is
         just south of its door, and its neighbours' names took the rest):
         under your mark, then beside the picture, left or right; and at the
         last its name goes under its picture all the same.  Every building
         on the screen keeps its name, as v2.3.3522 meant (a picture just past
         the screen's edge, with no room on it for a name, is no building
         left unnamed). */
      if (!ok) {
        const lines = tries[0][0];
        const bFont = `${opt.weight} ${opt.size}px system-ui, -apple-system, sans-serif`;
        let maxW = 0;
        for (let li = 0; li < lines.length; li++) {
          const bk = bFont + '\0' + lines[li];
          let lw = _twCache.get(bk);
          if (lw === undefined) { g.font = bFont; lw = g.measureText(lines[li]).width; if (_twCache.size >= 512) _twCache.clear(); _twCache.set(bk, lw); }
          if (lw > maxW) maxW = lw;
        }
        const half = maxW / 2 + 4;
        const side = TOWN_ICON_PX / 2 + half + 6;   /* clear of its own picture's box */
        const mid = b.top + 8;   /* level with its picture's upper half: clear of your mark below the door */
        ok = label(b.x, b.y + 22, lines, Object.assign({}, opt, { below: true }))
          || label(b.x - side, mid, lines, opt)
          || label(b.x + side, mid, lines, opt);
        if (!ok && b.y - 2 >= 0 && b.top <= h) { label(b.x, b.y, lines, Object.assign({}, opt, { below: true, force: true })); ok = true; }
        more.buildingsMoved = (more.buildingsMoved || 0) + 1;
      }
      if (ok) more.buildings++;
      /* v2.3.3814: which were named, and which found no room on the screen (QA) */
      (ok ? (more.named || (more.named = [])) : (b.y - 2 >= 0 && b.top <= h) ? (more.unnamed || (more.unnamed = [])) : (more.offEdge || (more.offEdge = []))).push(d.id);
    }
  }
  drawPins();   /* v2.3.3525: farther out, where the buildings are not drawn */
  /* you, first, so nothing covers you (v2.3.3522: up close in town, after
     the buildings' names, above) */
  if (P) {
    const px = X(P.x), py = Y(P.y);
    const pulse = 10 + 6 * (0.5 + 0.5 * Math.sin(t / 260));
    g.beginPath(); g.arc(px, py, pulse, 0, Math.PI * 2);
    g.lineWidth = 2; g.strokeStyle = 'rgba(234,198,117,0.85)'; g.stroke();
    const f = FACING.indexOf(facing || 'south');
    const a = f >= 0 ? (f * Math.PI) / 4 : Math.PI / 2;
    g.save(); g.translate(px, py); g.rotate(a);
    g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); g.closePath();
    g.fillStyle = INK; g.fill(); g.lineWidth = 1.5; g.strokeStyle = HALO; g.stroke();
    g.restore();
    placed.push([px - 18, py - 18, px + 18, py + 18]);
    /* v2.3.3522: "You" under your mark where it clears what is placed (in
       town, the buildings' names), else over it, else under it anyway */
    const you = say(SAY, 'worldMap.you');
    if (!label(px, py + 12, [you], { size: 11, below: true, color: BRASS })
      && !label(px, py - 26.5, [you], { size: 11, color: BRASS })) {
      label(px, py + 12, [you], { size: 11, below: true, force: true, color: BRASS });
    }
  }
  /* v2.3.3057: the quest's star keeps its own room */
  if (more.quest) { const qx = X(more.quest.x), qy = Y(more.quest.y); placed.push([qx - 11, qy - 11, qx + 11, qy + 11]); }
  /* v2.3.3277: your party's names, next after yours (each under its mark,
     clear of the mark's own room: a label's box starts 2 px above its top) */
  for (const o of partyAt) {
    placed.push([o.x - 9, o.y - 9, o.x + 9, o.y + 9]);
    if (o.name && label(o.x, o.y + 12, [o.name], { size: 11, below: true, weight: 700, color: '#CFE0F7' })) more.partyNames++;
  }
  /* v2.3.3057: in town, every building at its door, named (a shut one dim)
     -- v2.3.3522: drawn first, above, with its picture */
  /* the town (v2.3.3522: its square only while its buildings are not drawn,
     as the minimap has it; its name where it clears theirs) */
  const T = map.hub.town;
  if (!more.buildingsAt) {
    drawGlyph(g, 'town', X(T.x), Y(T.y), 16);   /* v2.3.3780: a house, not a square */
    more.glyphs.town++;
  }
  label(X(T.x), Y(T.y) + 8, [T.name], { size: 13, below: true, color: INK });
  /* the lands, until their stages take over: one line while the whole
     Wheel is on a phone's screen (eight names round a 370 px wheel only fit
     that way, and every land is levels 1-80), their element and levels
     beneath once there is room */
  if (z < AT.stage) {
    for (const L of map.lands) {
      const lines = z < AT.landSub ? [L.name.toUpperCase()] : [L.name.toUpperCase(), L.element ? say(SAY, 'worldMap.landLevels', { element: L.element, lo: L.levels[0], hi: L.levels[1] }) : say(SAY, 'worldMap.levels', { lo: L.levels[0], hi: L.levels[1] })];
      if (label(X(L.x), Y(L.y), lines, { size: z < AT.landSub ? 12 : 14, subSize: 11 })) counts.lands++;
    }
  }
  /* the gates, and where they lead */
  for (const p of map.places) {
    if (p.kind !== 'gate') continue;
    icon('gate', X(p.x), Y(p.y));
    if (z >= AT.gateName && label(X(p.x), Y(p.y) + 8, [p.name, p.to ? say(SAY, 'worldMap.gateTo', { to: p.to }) : ''].filter(Boolean), { size: 11.5, below: true, subColor: '#D9B8FF' })) counts.gates++;
  }
  if (zr >= AT.commons) label(X(map.hub.commons.x), Y(map.hub.commons.y), [map.hub.commons.name, say(SAY, 'worldMap.commons')], { size: 11.5, weight: 600 });
  /* each land's stages */
  if (z >= AT.stage) {
    for (const st of map.stages) {
      const land = map.names[st.region] || '';
      if (label(X(st.x), Y(st.y), [st.name, say(SAY, 'worldMap.stageLevels', { land, lo: st.levels[0], hi: st.levels[1] })], { size: z < 3.4 ? 12 : 13.5, subSize: 10.5 })) counts.stages++;
    }
  }
  /* camps and passes, then the landmarks and other places */
  for (const p of map.places) {
    const x = X(p.x), y = Y(p.y);
    if (p.kind === 'camp' && z >= AT.camp) { icon('camp', x, y); if (label(x, y + 8, [p.name, say(SAY, 'worldMap.camp', { lv: p.level })], { size: 11, below: true })) counts.camps++; }
    else if (p.kind === 'pass' && z >= AT.pass) { icon('pass', x, y); if (label(x, y + 7, [p.name, say(SAY, 'worldMap.pass', { lv: p.level })], { size: 11, below: true, weight: 600 })) counts.passes++; }
    else if (p.kind === 'pass') icon('pass', x, y, 0.8);
    else if (p.kind === 'camp' && z >= 1.5) icon('camp', x, y, 0.8);
  }
  if (z >= AT.site) {
    for (const p of map.places) {
      if (p.kind !== 'landmark' && p.kind !== 'site' && p.kind !== 'falls') continue;
      const x = X(p.x), y = Y(p.y);
      icon(p.kind === 'falls' ? 'landmark' : p.kind, x, y);
      /* v2.3.3540: a dungeon's way in says what it is and its levels, as a
         camp and a pass do -- "the Goo Grotto / dungeon · Lv 1–5" (the
         owner: "I value SIMPLICITY and INTELLIGIBILITY") */
      const dungeon = p.kind === 'landmark' && Array.isArray(p.levels) && wheelDungeonOpen(S, p.region);
      /* v2.3.3573: a party dungeon (the Goo Grotto) says its own level and
         the players it is built for, not the place's levels */
      const lines = dungeon ? [p.name, wheelDungeonLevelsLine(S, p.region, p.levels)] : [p.name];
      if (label(x, y + 7, lines, { size: 11, below: true, weight: 600, color: '#CFF2DE' })) { counts.sites++; if (dungeon) { more.dungeons++; more.dungeonLines.push(lines[1]); } }
    }
  }
  /* v2.3.3057: the bridges and the ponds, named */
  if (zr >= AT.bridge) {
    for (const p of map.places) {
      if (p.kind !== 'bridge' && p.kind !== 'pond') continue;
      const x = X(p.x), y = Y(p.y);
      if (!onScreen(x, y)) continue;
      if (p.kind === 'bridge') {
        g.fillStyle = '#C9A46A'; g.fillRect(x - 6, y - 3, 12, 6);
        g.lineWidth = 1.2; g.strokeStyle = HALO; g.strokeRect(x - 6, y - 3, 12, 6);
        if (label(x, y + 6, [p.name.replace(/^the /, '').replace(/^a bridge$/, say(SAY, 'worldMap.bridge'))], { size: 10.5, below: true, weight: 600, color: '#F2E4C2' })) more.bridges++;
      } else if (label(x, y, [p.name], { size: 11, weight: 700, color: '#BFE3FF' })) more.ponds++;
    }
  }
  /* v2.3.3057: the bros' names, close in */
  if (zr >= AT.otherName) for (const o of othersAt) if (o.name) label(o.x, o.y + 7, [o.name], { size: 10.5, below: true, weight: 600, color: '#BFF0C8' });
  /* v2.3.3057: "Lv 6–10" in each band, the last thing placed (any label
     above wins its room) */
  if (z >= AT.tierLv) {
    for (const L of map.lands) {
      const T = L.ticks || [];
      for (let i = 0; i + 3 < T.length; i += 2) {
        const t = i / 2 + 1, x = X((T[i] + T[i + 2]) / 2), y = Y((T[i + 1] + T[i + 3]) / 2);
        if (!onScreen(x, y)) continue;
        const lo = (t - 1) * (map.levelsPerTier || 5) + 1, hi = t * (map.levelsPerTier || 5);
        if (label(x, y, [say(SAY, 'worldMap.levels', { lo, hi })], { size: 10.5, weight: 700, color: '#EAC675' })) more.tierLabels++;
      }
    }
  }
  /* the roads' names, along each at its middle */
  if (z >= AT.road) {
    for (const r of map.routes) {
      if (r.kind === 'rail' || r.pts.length < 4) continue;
      const n = r.pts.length / 2, i = Math.max(0, Math.min(n - 2, Math.floor(n / 2)));
      const x0 = X(r.pts[i * 2]), y0 = Y(r.pts[i * 2 + 1]), x1 = X(r.pts[i * 2 + 2]), y1 = Y(r.pts[i * 2 + 3]);
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      let a = Math.atan2(y1 - y0, x1 - x0);
      if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
      /* v2.3.6290: a name that cannot reach the screen is not measured: its box is at most its length in 11 px
         characters two wide, turned (above, `?afterpaint`) */
      if (AFTER_PAINT) {
        const E = String(r.name).length * 11 + 7;
        if (mx + E < 0 || mx - E > w || my + E < 0 || my - E > h) { more.labelsUnmeasured++; continue; }
      }
      const rFont = 'italic 600 11px system-ui, -apple-system, sans-serif';
      const rk = rFont + '\0' + r.name;
      let tw = _twCache.get(rk);
      g.font = rFont;
      if (tw === undefined) {
        tw = g.measureText(r.name).width;
        if (_twCache.size >= 512) _twCache.clear();
        _twCache.set(rk, tw);
      }
      const ext = Math.abs(Math.cos(a)) * tw / 2 + 7, eyt = Math.abs(Math.sin(a)) * tw / 2 + 7;
      if (!free(mx - ext, my - eyt, mx + ext, my + eyt)) continue;
      placed.push([mx - ext, my - eyt, mx + ext, my + eyt]);
      g.save(); g.translate(mx, my); g.rotate(a);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = HALO;
      g.strokeText(r.name, 0, 0); g.fillStyle = r.kind === 'river' ? '#BFE3FF' : '#F2E4C2'; g.fillText(r.name, 0, 0);
      g.restore();
      counts.roads++;
    }
  }
  return { labels: counts, k, more };
}

/* v2.3.3057: a five-pointed star, the quest's (the minimap's gold) */
function starAt(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
  g.fillStyle = C_STAR; g.fill(); g.lineWidth = 1.6; g.strokeStyle = HALO; g.stroke();
}
/* v2.3.3057: a little house, a building's mark in town */
function houseAt(g, x, y, color) {
  g.beginPath();
  g.moveTo(x - 6, y - 1); g.lineTo(x, y - 7); g.lineTo(x + 6, y - 1);
  g.lineTo(x + 5, y - 1); g.lineTo(x + 5, y + 5); g.lineTo(x - 5, y + 5); g.lineTo(x - 5, y - 1);
  g.closePath();
  g.fillStyle = color; g.fill(); g.lineWidth = 1.4; g.strokeStyle = HALO; g.stroke();
}
