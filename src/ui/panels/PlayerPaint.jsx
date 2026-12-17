import React from 'react';
import {
  ART_W, ART_H, ART_PALETTE, emptyArt, artColorAt,
  getArt,
} from '@/rendering/traits/playerArt.js';
import {
  TOOLS, toolById, lineCells, expandCells, mirrorCells,
  BRUSH_SIZES, LETTERS, LETTER_W, LETTER_H,
} from '@/rendering/traits/artTools.js';   /* v2.3.1948; v2.3.1949 mirror, back v2.3.2004 */
import {
  getDoc, saveDoc, appendToDoc, copyDoc, replay, opCells,
  BOX_LO, BOX_HI_X, BOX_HI_Y,   /* v2.3.2463 */
  copyOfOp, sameOp, recolorDesign,   /* v2.3.4167: many designs, Copy, Delete */
} from '@/rendering/traits/artOps.js';   /* v2.3.1967: the canvas is an op list */
/* v2.3.2444: the ready-made designs, and the gallery that picks one. */
import { designOps } from '@/rendering/traits/designCatalog.js';
import { drawGrabHandle, HANDLE_R, HANDLE_HIT } from '@/rendering/traits/artHandle.js';   /* v2.3.2463 */
import DesignGallery from '@/ui/panels/DesignGallery.jsx';
import {
  patternsFor, getPattern, setPattern, parsePattern, formatPattern, patternInk,
} from '@/rendering/traits/patternCatalog.js';   /* v2.3.1941 */
import { drawCharacterPortrait } from '@/rendering/characterPortrait.js';   /* v2.3.1947 */
import { SHIRT_CATALOG } from '@/rendering/traits/shirtCatalog.js';   /* v2.3.2416 */
/* v2.3.2414: the ink colour and the brush width are shared with the creator's
   inline tool row -- see paintTools.js for why they live outside this panel. */
import { getInk as getToolInk, getBrush as getToolBrush, setInk as setToolInk, setBrush as setToolBrush } from './paintTools.js';
import BodyInk from '@/ui/panels/BodyInk.jsx';   /* v2.3.1965 */
import { heightMul, PORTRAIT_FIT, getBuildHeight } from '@/rendering/traits/buildCatalog.js';   /* v2.3.1953 */
import { SAY } from '@/data/say/paint.js';   /* v2.3.6322: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';

/* ═══ v2.3.1938: DRAW YOUR OWN SHIRT ═══
 *
 * Owner: "allowing people to customize their own t shirts ... a drawing feature
 * with your finger (or mouse if on desktop)", then "It actually makes sense to
 * have a front and back custom t shirt".
 *
 * ── WHY POINTER EVENTS AND NOT touchstart/mousedown ──
 * One code path covers finger, stylus and mouse, and `setPointerCapture` keeps
 * the stroke alive when the finger slides off the grid and back on — which is
 * most strokes on a 16-cell target. The alternative is two listener sets that
 * drift apart, and a stroke that dies the moment you leave the edge.
 *
 * ── WHY THE GRID IS ONE ELEMENT AND NOT 256 ──
 * A cell per <div> is 256 nodes re-rendering on every pointermove. This paints
 * to a canvas and hit-tests arithmetically from the pointer's offset, so a
 * stroke costs one draw. It also makes the preview honest: the canvas IS the
 * drawing at 1:1, scaled up, which is exactly what the shirt will show.
 *
 * The primary platform is iPhone Safari, so the grid is sized in `min(vw,vh)`
 * units to stay square and thumb-reachable in landscape, and touch-action is
 * none so a drawing stroke never scrolls the page underneath it.
 *
 * ═══ v2.3.1940: THE SAME PANEL DRAWS PANTS AND TATTOOS ═══
 * Owner: "allow drawing on pants too.  Also allow drawing in the form of
 * tattoos on the character skin."  The three targets differ only in WHICH
 * drawing they edit and what the caption says, so this takes a `target` prop
 * rather than being copied twice — the grid, the palette, the stroke handling
 * and the live-preview wiring are all one implementation.
 *
 * Only the shirt gets front/back tabs.  Pants and tattoos are one drawing each
 * (see playerArt.js for why), so their tab strip would be a row with one
 * button in it, and it is simply not rendered.
 */

const CELL_PX = 18;            /* on-screen size of one cell at rest */

/* Per-target copy.  `note` is the one thing a player cannot work out by looking
   at the grid: WHERE the drawing ends up and what can hide it. */
/* v2.3.2416: `title` names the SCREEN.  Owner: "Once in the editors find room
   to make a title label somewhere so users know what editor they're in."
   Distinct from `label`, which is a noun dropped into a sentence ("a shirt
   covers it") and reads wrong as a heading.  Only the four targets the creator
   can actually open need one; the back/face/arm entries are reached by the
   mode strip INSIDE a screen, not by opening one, so they inherit the title of
   the screen that reaches them (see `cfg` below). */
const TARGETS = {
  shirt: {
    title: say(SAY, 'paint.shirtTitle'),
    label: say(SAY, 'paint.shirtLabel'),
    /* v2.3.1941: `pattern` names the garment slot this target can pattern, or
       null when it cannot be patterned (a tattoo is not clothing). */
    pattern: 'shirt',
    note: say(SAY, 'paint.shirtNote'),
  },
  pants: {
    title: say(SAY, 'paint.pantsTitle'),
    label: say(SAY, 'paint.pantsLabel'),
    pattern: 'pants',
    note: say(SAY, 'paint.pantsNote'),
  },
  tattoo: {
    title: say(SAY, 'paint.tattooTitle'),
    label: say(SAY, 'paint.tattooLabel'),
    pattern: null,
    /* v2.3.1994: the Body screen reaches the arms as well now, so the caption
       says where a stroke will land before you make it.
       v2.3.3481: the 2026-10-19 UI review -- "Chest and arms. Draw straight on
       either -- ..." read awkwardly.  Same two facts, plainer, and still the
       exact rule (a shirt or breastplate covers the chest; sleeves the upper
       arm, as tattooArm says) and still under the 120px the caption cell
       reserves (game.css .bt-paint-note). */
    note: say(SAY, 'paint.tattooNote'),
  },
  /* v2.3.1949 (owner: "Allow tattoos on the face and arms too").  Three skin
     canvases rather than one drawing stretched over three very differently
     shaped regions. */
  /* v2.3.2148 (owner: "make it so that the back and front of the character
     body have separate tattoos areas so body and face should have a front and
     back now").  The torso's other side, worded like the shirt's and the back
     of the head's -- it is the same idea a third time, and a player who has met
     either of those should recognise this one. */
  /* v2.3.2428 (owner: "Do front and back on the pants and make sure they're
     separate").  The trousers were the last drawn surface still wrapping one
     design all the way round -- the fourth instance of the same idea, worded
     like the other three so a player who has met any of them recognises it. */
  pantsBack: {
    label: say(SAY, 'paint.pantsBackLabel'),
    pattern: null,
    note: say(SAY, 'paint.pantsBackNote'),
  },
  tattooBack: {
    label: say(SAY, 'paint.tattooBackLabel'),
    pattern: null,
    note: say(SAY, 'paint.tattooBackNote'),
  },
  tattooFace: {
    label: say(SAY, 'paint.tattooFaceLabel'),
    pattern: null,
    note: say(SAY, 'paint.tattooFaceNote'),
  },
  tattooArm: {
    label: say(SAY, 'paint.tattooArmLabel'),
    pattern: null,
    note: say(SAY, 'paint.tattooArmNote'),
  },
  /* v2.3.2043 (owner: "front back for face and back of head area").  The face
     canvas's other side, exactly as shirtBack is to shirtFront -- and worded
     the same way the shirt's note is, because it is the same idea and a player
     who has met one should recognise the other. */
  tattooHeadBack: {
    label: say(SAY, 'paint.tattooHeadBackLabel'),
    pattern: null,
    note: say(SAY, 'paint.tattooHeadBackNote'),
  },
  /* v2.3.1944: shoes are pattern-ONLY.  A boot is about eight screen pixels, so
     there is nothing to draw on -- and the four tiles offered are the ones that
     survive at that size (see patternCatalog). */
  shoes: {
    title: say(SAY, 'paint.shoesTitle'),
    label: say(SAY, 'paint.shoesLabel'),
    pattern: 'shoes',
    drawing: false,
    note: say(SAY, 'paint.shoesNote'),
  },
};

/* Which canvas each tattoo mode paints. */
/* v2.3.1978: TWO TATTOO SCREENS, BODY AND FACE.
   Owner: "For the tattoos just do two options: body and face."  The chest /
   face / arms split plus the v2.3.1965 free-roaming Body tab was four tabs for
   what is really one decision — which half of you are you drawing on.
   The ARM canvas keeps rendering and keeps its data; it simply has no editor
   any more.  Nothing is deleted: a player who inked their arms before this
   still wears them, and the wire, the renderer and both server gates are
   untouched.  Say the word if it should be cleared instead. */
/* ═══ v2.3.2150: FRONT AND BACK, AND WHY THIS IS A TABLE OF FOUR ═══
   Owner: "I don't see a menu option that toggles tattooing the back."

   They were right, and the gap was older and wider than the canvas added in
   v2.3.2148. The tattoo screens do not have a canvas PICKER: the tab frames a
   view and your FINGER chooses the canvas (BodyInk's regionAt, v2.3.1994), and
   the figure it frames faces the camera. So a back canvas is unreachable by
   construction -- there is no back to touch. That applied to the back of the
   HEAD too, which has been in TAB_SPOTS since v2.3.2043 with no way to select
   it either.

   The fix is the shirt's own idiom (it has had front/back since v2.3.1939):
   one Front/Back switch, applying to whichever tab you are on, so two tabs
   times two sides reach all four canvases without a four-tab strip. */
const TATTOO_SPOT = { body: 'tattoo', face: 'tattooFace' };
const TATTOO_SPOT_BACK = { body: 'tattooBack', face: 'tattooHeadBack' };
/* v2.3.2428: the trousers' two sides.  A table rather than a ternary at the use
   site, so the pants read like the tattoo screens above and a fifth surface
   with two sides has somewhere obvious to go. */
const PANTS_SPOT = { front: 'pants', back: 'pantsBack' };
/* v2.3.1994: and which canvases each of those two screens can REACH — the tab
   frames a view now rather than fencing one canvas off, so Body covers the
   torso and both arms.  Beside TATTOO_SPOT because the two are one table read
   two ways: the default, and the whole set. */
/* v2.3.2043: the Face screen reaches the BACK of the head too. Adding a spot
   to this table rather than a bespoke front/back switch: the Body screen has
   picked between two canvases this way since v2.3.1994, so the control, the
   caption and the undo history all already work for it. */
/* v2.3.2148: Body reaches the BACK canvas too, exactly as Face has reached the
   back of the head since v2.3.2043 -- one more entry in this table rather than
   a bespoke front/back switch, so the control, the caption and the undo history
   all work for it already. */
/* Which canvases each tab reaches, per side. Arms appear on BOTH: an arm is
   the same arm from behind, which is why artForFacing leaves the arm canvas
   alone (playerSkins, v2.3.2148) -- so a stroke on an arm from the back view
   belongs on the one arm drawing rather than a second one that does not
   exist. */
const TAB_SPOTS = {
  body: ['tattoo', 'tattooArm'],
  face: ['tattooFace'],
};
const TAB_SPOTS_BACK = {
  body: ['tattooBack', 'tattooArm'],
  face: ['tattooHeadBack'],
};

/* ═══ v2.3.2503: TAP THE PART OF YOURSELF YOU WANT TO DRAW ON ═══
 *
 * Owner, with a mockup of the finished screen
 * (docs/triage-2026-09-14/assets/tattoo-editor-mock.png) and a sheet of UI art
 * (tools/gear/src-art/creator/tattoo-zone-ui.png): the little character beside
 * the editor gets tappable frames over the head and the torso, a flip button
 * turns him round, and a label under him names the side and the zone.
 *
 * ── WHAT THIS REPLACES, AND WHAT IT DELIBERATELY DOES NOT ──
 * It replaces the two CONTROLS that chose a canvas: the tattoo screen's
 * body/face mode strip (v2.3.1978) and the Front/Back switch (v2.3.2150). It
 * does NOT touch the canvases themselves. TATTOO_SPOT, TATTOO_SPOT_BACK,
 * PANTS_SPOT, BodyInk's BACK_TARGET / FRONT_OF and every stored drawing are
 * exactly as they were -- the same four tattoo canvases, reached by tapping the
 * part of the figure they are drawn on instead of by reading two rows of words.
 * A zone here is a POINTER at an existing spot; if adding one ever seems to
 * need a new canvas id, the model has been misread.
 *
 * Why it is a better control than the two it replaces, in one line each: the
 * mode strip named the canvas ("body", "face") where the picker SHOWS it, and
 * the Front/Back switch was a pair of words about a figure that was already
 * standing there and could simply be turned round.
 *
 * ── ONE TABLE, THREE SCREENS ──
 * The shirt and the trousers get the same picker with one zone, because their
 * two sides are the same question the tattoo screens ask ("which way round am I
 * drawing?") and answering it two different ways is what v2.3.2431 had to come
 * back and fix. So the shirt's front/back stops being a MODE: its strip is
 * pattern/drawing now, like the trousers', and every drawing screen resolves
 * its side through `inkBack` alone.
 *
 * `region` is the key the composite reports its geometry under (playerDecal's
 * grids, via WornPreview's `onZones`) -- NOT a canvas name. The head's canvas is
 * `tattooFace` and the region it is drawn on is `face`, which is exactly the
 * distinction BodyInk's keyForTarget exists for.
 */
const ZONE_ART = '/ui/paint/';
/* The frames' aperture -- the hole that has to land on the body part -- as a
   fraction of each PNG. Written by tools/ui/slice-zone-picker.mjs, which
   normalises all four frames onto it so that tapping a zone cannot make its
   frame jump; the two numbers are a pair and the tool prints its own. */
const ZONE_APERTURE = 0.581;
/* A frame is a TOUCH TARGET on a preview about 178px wide, so a zone whose art
   is small (a head at a short build) would otherwise be a 30px tap. Grown about
   its own centre to this, which is the floor Apple's own guidance puts a
   control at and the reason this is stated in CSS px rather than as a fraction
   of a pane that changes size. */
const ZONE_MIN_PX = 44;
/* ═══ v2.3.2503: A HEAD ZONE NEEDS THE WHOLE HEAD IN SHOT ═══
   FOCUS.tattooFace is {cy .43, h .45}, a window over the UPPER BODY chosen at
   v2.3.1978 when the pane's whole job was "what does it look like ON you" and
   the face screen's own editor was already the head at full zoom. That window
   opens at canvas y .205 and a bare head starts at .152, so it deliberately
   crops the crown -- which is invisible when the pane is a picture and wrong
   the moment a FRAME is drawn round the head: measured at 414x896, the top
   11px of the face frame's aperture, and both its upper corners, fell outside
   the pane.
   So the picker's screens get a taller window, through the `focus` override
   WornPreview already carries for the creator's ink card (v2.3.2414) -- which
   means it still goes through the same feet-anchored build correction every
   entry in FOCUS does, and no other caller of that pane changes. Only the
   tattoo screens are listed: they are the only ones with a head zone, and the
   shirt's and the trousers' single frames sit well inside their own windows.
   The top edge is MEASURED back from the frame, not from the head: a frame is
   its aperture plus 36% of it on every side (ZONE_APERTURE), so clearing the
   crown is not enough -- at a .13 top the head fitted and the frame's two upper
   corners still hung 8px over the pane's edge. .0985 is that 8px converted back
   through the window (8/133 of a pane is .0315 of a .525 window) and taken off.
   The bottom is where FOCUS already put it (.655). */
const ZONE_FOCUS = { tattoo: { cy: 0.377, h: 0.557 } };
const ZONES = {
  tattoo: [
    { key: 'face', region: 'face', size: 'sm', mode: 'face',
      name: { front: say(SAY, 'paint.zoneFace'), back: say(SAY, 'paint.zoneHeadBack') } },
    { key: 'body', region: 'tattoo', size: 'lg', mode: 'body',
      /* "Chest + Arms", not "Chest": the Body screen reaches both and your
         finger picks (v2.3.1994), so the label has to promise what the frame
         actually opens. */
      name: { front: say(SAY, 'paint.zoneChest'), back: say(SAY, 'paint.zoneBack') } },
  ],
  shirt: [
    { key: 'shirt', region: 'shirt', size: 'lg', mode: null,
      name: { front: say(SAY, 'paint.zoneShirt'), back: say(SAY, 'paint.zoneShirt') } },
  ],
  pants: [
    { key: 'pants', region: 'pants', size: 'lg', mode: null,
      name: { front: say(SAY, 'paint.zonePants'), back: say(SAY, 'paint.zonePants') } },
  ],
};

/* ── the toolbar's icons ──
   Drawn inline rather than shipped as art, for the reason the creator's pencil
   is (v2.3.1946): they are a handful of strokes, they inherit the button's own
   colour, they stay crisp at any pixel density, and an asset that is never
   fetched cannot hitch on first use — which the animation-preload law exists to
   prevent.  One 24x24 viewBox for all of them so they sit on the same optical
   size. */
/* v2.3.6322: each tip a function, read where the button is drawn -- three
   of them say "tap", and say()'s deskWords has to ask the device then, not at
   load (docs/specs/player-words.md, W1). */
const TOOL_HINT = {
  pen: () => say(SAY, 'paint.toolPen'),
  line: () => say(SAY, 'paint.toolLine'),
  rect: () => say(SAY, 'paint.toolRect'),
  ellipse: () => say(SAY, 'paint.toolEllipse'),
  fill: () => say(SAY, 'paint.toolFill'),
  letter: () => say(SAY, 'paint.toolLetter'),
  /* v2.3.1967 (owner: "add a hand shape to tap the existing shape to reselect
     and edit it").  The hint says TAP, because nothing about a hand icon tells
     you that the thing under it is still an object rather than pixels. */
  select: () => say(SAY, 'paint.toolSelect'),   /* v2.3.2427 */
};

function ToolIcon({ id }) {
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const kids = {
    pen: [
      <path key="a" d="M4 20.5h4.2L20 8.7a2 2 0 0 0 0-2.8l-1.9-1.9a2 2 0 0 0-2.8 0L3.5 15.8V20a.5.5 0 0 0 .5.5Z" {...stroke} />,
      <path key="b" d="M14.6 5.7 18.9 10" {...stroke} />,
    ],
    line: [<path key="a" d="M4.5 19.5 19.5 4.5" {...stroke} />],
    rect: [<rect key="a" x="4.5" y="5.5" width="15" height="13" rx="1.5" {...stroke} />],
    ellipse: [<circle key="a" cx="12" cy="12" r="7.5" {...stroke} />],
    /* a drop, because a tilted bucket is unreadable at 20px */
    fill: [<path key="a" d="M12 3.5c0 0-5.8 6.7-5.8 10.2a5.8 5.8 0 0 0 11.6 0C17.8 10.2 12 3.5 12 3.5Z"
      fill="currentColor" stroke="none" />],
    letter: [<text key="a" x="12" y="17.6" textAnchor="middle" fontSize="16" fontWeight="700"
      fill="currentColor" stroke="none" fontFamily="inherit">A</text>],
    /* v2.3.1967: the owner asked for "a hand shape", so it is a hand — a
       tapping hand with the index finger out, drawn in the same one-viewBox
       stroke style as its five neighbours rather than shipped as an asset (an
       asset that is never fetched cannot hitch on first use, which is what the
       animation-preload law exists to prevent). */
    select: [
      <path key="a" d="M9.6 13.2V6.1a1.75 1.75 0 0 1 3.5 0v5.3" {...stroke} />,
      <path key="b" d="M13.1 11.4v-1a1.75 1.75 0 0 1 3.5 0v1.3" {...stroke} />,
      <path key="c" d="M16.6 11.7a1.75 1.75 0 0 1 3.5 0v3.4a5.6 5.6 0 0 1-5.6 5.6h-1.2a5 5 0 0 1-3.5-1.5l-3.1-3.1a1.75 1.75 0 0 1 2.5-2.5l1.4 1.4" {...stroke} />,
    ],
  };
  return (
    <svg className="bt-paint-tool-icon" viewBox="0 0 24 24" width="20" height="20"
      aria-hidden="true" focusable="false">{kids[id] || kids.pen}</svg>
  );
}

/* v2.3.1967: what the layer readout calls the thing you have picked up.  Named
   at all because "Layer 3 of 5" alone does not tell you WHICH of the five you
   are holding when two of them overlap — and named by what the player made
   ("circle", "letter A"), not by the op kind, which is an implementation
   detail they never chose.  A chain of comparisons rather than a lookup table:
   the key comes off a stored op, and a plain object indexed by a value that
   round-tripped through localStorage is the '__proto__' trap (TRAPS #6). */
function selName(op) {
  if (!op) return '';
  if (op.k === 's') return say(SAY, op.t === 'rect' ? 'paint.selBox' : op.t === 'ellipse' ? 'paint.selCircle' : 'paint.selLine');
  if (op.k === 't') return say(SAY, 'paint.selLetter', { g: op.g });
  if (op.k === 'f') return say(SAY, 'paint.selFill');
  /* v2.3.2463: a placed design said "brush stroke", because 'd' (v2.3.2455) was
     never given a case here and fell through to the catch-all.  The owner read
     that label off the layer row while reporting a design that would not move,
     which is exactly the confusion a wrong name causes: it names the one thing
     on the row that cannot be moved or resized at all. */
  if (op.k === 'd') return say(SAY, 'paint.selDesign');
  return say(SAY, 'paint.selStroke');
}

/* The four layer steps.  A table rather than four near-identical buttons in the
   markup, so the disabled rule and the chip styling are written once — and so
   the wording stays parallel, which is what makes a row of four read as one
   control with four strengths instead of four unrelated actions. */
const LAYER_MOVES = [
  { k: 'bb', d: 'back', label: say(SAY, 'paint.layerToBack'), tip: say(SAY, 'paint.layerToBackTip') },
  { k: 'b1', d: -1, label: say(SAY, 'paint.layerBack'), tip: say(SAY, 'paint.layerBackTip') },
  { k: 'f1', d: 1, label: say(SAY, 'paint.layerForward'), tip: say(SAY, 'paint.layerForwardTip') },
  { k: 'ff', d: 'front', label: say(SAY, 'paint.layerToFront'), tip: say(SAY, 'paint.layerToFrontTip') },
];

/* ═══ v2.3.2416: THE THREE DESIGN SLOTS AND THEIR SAVE BUTTON ARE GONE ═══
   Owner: "Remove the 'save' with the 4 slots everywhere: too confusing between
   saving load out vs saving your current work."

   The confusion was real and it was this panel's fault.  Save here meant
   "stash a copy of this drawing in one of three lockers", a few inches from a
   game whose other Save means "keep what I am wearing".  Two different
   promises behind one word, and nothing on the button to tell them apart.

   Nothing that mattered is lost: the drawing itself persists on EVERY stroke
   (the store effect below), Undo and Redo walk its history, and the copy
   button still moves a design between front and back.  What went is the stash,
   which is the part nobody could name.

   The slot STORE (playerArt's getSlots / setSlot / SLOT_COUNT) is deliberately
   left in place with no caller: it lives in src/rendering/traits, it costs
   nothing unused, and anything a player already stashed stays readable in
   localStorage if the feature is ever wanted back. */

/* ── the pattern swatch ──
   Drawn rather than shipped as art: the tile IS the picture, so rendering it
   here from the same table the character is patterned from means a swatch can
   never drift from what the garment actually shows.  Scaled up so a 4-cell tile
   reads at thumbnail size (the character wears it at 2-3px a cell). */
/* v2.3.2414: exported for the creator's shoes card, which shows these tiles
   inline -- shoes are pattern-only (v2.3.1944), so the tiles ARE that tab's
   drawing tools and a colour palette would be the wrong row entirely. */
export function PatternSwatch({ tile, color, on, onPick }) {
  const ref = React.useRef(null);
  const S = 6, N = 8;                          /* px per cell, cells shown */
  React.useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#e9eef2';
    ctx.fillRect(0, 0, cv.width, cv.height);
    if (!tile) {                               /* the "plain" swatch */
      ctx.strokeStyle = '#b33'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, cv.height - 4); ctx.lineTo(cv.width - 4, 4); ctx.stroke();
      return;
    }
    ctx.fillStyle = color;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (patternInk(tile, x, y)) ctx.fillRect(x * S, y * S, S, S);
      }
    }
  }, [tile, color]);
  return (
    <button type="button" onClick={onPick} title={tile ? tile.name : say(SAY, 'paint.plainSwatch')}
      style={{ padding: 0, lineHeight: 0, borderRadius: 7, cursor: 'pointer',
        border: on ? '2px solid #D8AA58' : '1px solid rgba(0,0,0,.4)', boxSizing: 'border-box' }}>
      {/* v2.3.1947: sizes off its grid column rather than a fixed 44px — the
          pattern pane shares the panel with the worn preview now. */}
      <canvas ref={ref} width={S * N} height={S * N}
        style={{ width: '100%', aspectRatio: '1 / 1', imageRendering: 'pixelated',
          borderRadius: 6, display: 'block' }} />
    </button>
  );
}

/* ═══ v2.3.1947: THE WORN PREVIEW ═══
 *
 * Owner: "can you also provide another pane of a preview of what it looks like
 * on character?"
 *
 * The designer is a full-screen scrim, so the creator's own live figure — which
 * has always updated stroke by stroke — is COVERED by the very panel you are
 * drawing in.  You were drawing blind and finding out when you closed it.  This
 * is that figure, brought inside the panel and pointed at the part you are
 * editing.
 *
 * ── WHY IT ZOOMS INSTEAD OF SHOWING THE WHOLE BODY ──
 * A print gets about 30x18 pixels of shirt, and a boot pattern about eight
 * pixels of boot.  A whole figure in a 125px box renders that print four pixels
 * tall, which tells you nothing.  So the camera points at the garment: chest for
 * a shirt or a tattoo, thighs for trousers, feet for boots.  Nearest-neighbour
 * on the way up, because the thing being previewed IS pixels and smoothing it
 * would be a lie about how it looks in the game.
 *
 * ── WHY THE DRAWING IS PASSED IN RATHER THAN READ FROM THE STORE ──
 * drawCharacterPortrait falls back to the live store for any drawing/pattern
 * the caller omits, which is how the creator's stage stays current for free.
 * It would NOT work here: this is a child component, and React flushes a
 * child's effects BEFORE its parent's, so the panel's own "persist to the
 * store" effect has not run yet when this one draws — every frame would be one
 * stroke stale.  Passing the value being edited explicitly sidesteps the
 * ordering question entirely; everything NOT being edited still comes from the
 * store, which is what you want.
 */

/* ── where to point the camera ──
   drawCharacterPortrait always composites into the same square (256, times a
   device-scale multiplier) and always puts the figure in the same place in it,
   so the crop is arithmetic rather than an alpha scan of a 600k-pixel canvas on
   every stroke.

   MEASURED (v2.3.1947, alpha bbox over four looks incl. a hatted afro and a
   north facing): the figure is centred at x 0.4975 and its FEET land at 0.977
   down the canvas every time.  The top does NOT: a bare head starts at 0.152
   and a cowboy hat over an afro at 0.055.  So these are stated against the
   canvas and anchored on the feet — hang them off the silhouette's top instead
   and putting a hat on would swing the camera a tenth of a frame.

   `cy`/`h` are the window's centre and height as canvas fractions. */
/* v2.3.2416: the first shirt that is not "none".  Read from the catalogue
   rather than hard-coding 'tshirt' so importing a second shirt cannot leave
   this pointing at one that was removed. */
const DEFAULT_SHIRT = (SHIRT_CATALOG.find((o) => o && o.id !== 'none') || {}).id || 'none';
const FIG_CX = 0.4975;
const FOCUS = {
  /* The shirt frame keeps the HEAD in shot on purpose: the figure stays
     recognisably yours, which a floating torso does not. */
  shirt: { cy: 0.43, h: 0.45 },
  tattoo: { cy: 0.43, h: 0.45 },
  tattooBack: { cy: 0.43, h: 0.45 },   /* v2.3.2148: same torso, other side */
  /* v2.3.1978: the face preview shows the WHOLE UPPER BODY, same frame as the
     body tab.  Owner: "If body, show full upper body including head in
     preview ... For face, same idea ... In the preview it shows the full upper
     body."  The v2.3.1949 frame went right in on the head (cy 0.255, h 0.20),
     which is the wrong job now: the editor beside it is already the head at
     full zoom, so a second close-up said nothing.  What the preview is for is
     the thing the editor cannot show you — what it looks like ON you.
     tattooArm keeps its frame: the arm canvas still renders, it just has no
     editor any more (see TATTOO_SPOT). */
  tattooFace: { cy: 0.43, h: 0.45 },
  tattooHeadBack: { cy: 0.43, h: 0.45 },   /* v2.3.2043: same head, other side */
  tattooArm: { cy: 0.46, h: 0.40 },
  /* Trousers, plus the boot tops.  Centring higher put a third of the pane on
     shirt hem. */
  pants: { cy: 0.69, h: 0.35 },
  pantsBack: { cy: 0.69, h: 0.35 },   /* v2.3.2428: same legs, other side */
  /* Down to 1.0, not to the boots: the feet sit at 0.977 and a frame that
     stopped at 0.947 sliced the soles off. */
  shoes: { cy: 0.865, h: 0.27 },
};
/* v2.3.1953: every frame above was measured against a figure drawn at full
   size and average build.  The composite now draws through PORTRAIT_FIT times
   the player's own height (buildCatalog), scaled about the FEET — so a tall
   bro's chest is higher up the canvas than a short one's, and a fixed frame
   would point at his stomach.  Same feet-anchored mapping the creator's camera
   uses: move the window's centre with the figure and scale the window by the
   same factor.  0.977 is the measured foot line quoted above. */
const FIG_BOT = 0.977;
/* v2.3.2414: `override` lets a caller supply its own {cy,h} window and still get
   the build correction below applied to it.  It exists for the creator's ink
   card, which is roughly twice the linear size of .bt-paint-pv: a frame chosen
   to fill a 125px square becomes a 2.5x blow-up of eight pixels of boot in a
   170x214 one.  The override is a WINDOW, not a zoom factor, so it goes through
   exactly the same feet-anchored scaling every entry in FOCUS does -- a raw
   window applied after the correction would point at a tall bro's shins. */
function focusFor(target, heightId, override) {
  const f = override || FOCUS[target] || FOCUS.shirt;
  const k = PORTRAIT_FIT * heightMul(heightId);
  if (k === 1) return f;
  return { cy: FIG_BOT + (f.cy - FIG_BOT) * k, h: f.h * k };
}

/* ═══ v2.3.2414: EXPORTED, BECAUSE THE CREATOR NEEDS THIS EXACT PANE ═══
   The creator's Design button is retired for a live preview card that IS the
   way in (NameModal, .bt-cc-ink).  That card wants precisely what this pane
   already does -- composite the player, point the camera at the garment being
   edited, nearest-neighbour on the way up -- so it takes this component rather
   than growing a second one that would drift from it the first time the camera
   table changed.

   Two props are new and both are for the card, not for this panel:
     `className`  the card's canvas is not square (.bt-paint-pv hard-codes
                  aspect-ratio:1/1), and blit() already derives its window from
                  cssW/cssH, so a different box needs nothing but a class.
     `label`      null makes the canvas aria-hidden.  In the card the canvas is
                  INSIDE a <button> that carries the accessible name, and a
                  role="img" with its own label there would announce twice.
   Callers that pass neither get byte-identical behaviour to v2.3.1947.

   Note `art`/`pat` are OPTIONAL for the card and must stay that way:
   drawCharacterPortrait's contract is `opts.tattooArt !== undefined ? ... :
   inkedArt('tattoo')` (characterPortrait.js:575), so leaving them undefined
   falls back to the LIVE STORE -- which is what the card wants and what the
   editor cannot use (a child's effects run before its parent's, so the panel's
   own persist-to-store effect has not run yet; see the header note above). */
function WornPreview({ look, target, side, art, pat, className, label, fit, focus, onZones }) {
  const boxRef = React.useRef(null);
  const offRef = React.useRef(null);
  const busyRef = React.useRef(false);
  const dirtyRef = React.useRef(false);
  /* v2.3.2503: the zone picker's frames are placed off the composite's OWN grid
     report, never off measured fractions of the pane. The alternative was a
     table of head/torso boxes beside FOCUS, and FOCUS's own history says why
     not: every window in it had to be re-derived when the build scaling landed
     (v2.3.1953), and a hat or a tall build moves a head exactly the way it
     moved those. The report is correct for this look, this build and this
     facing by construction, which no typed fraction can be.
     Held in a ref and reported from blit() rather than raised into state here:
     this component re-composites on every stroke, and a setState per frame
     would re-render the whole panel mid-gesture. */
  const zonesRef = React.useRef(null);
  const onZonesRef = React.useRef(onZones);
  onZonesRef.current = onZones;

  /* Blit the finished composite into the visible box, cropped to the garment. */
  /* The build the composite is being drawn at — explicit from the caller when
     it has one, this device's own store otherwise (which is the same rule
     drawCharacterPortrait itself follows for every drawing and pattern). */
  const buildH = (look && look.buildHeight) || getBuildHeight();
  const blit = React.useCallback(() => {
    const box = boxRef.current, off = offRef.current;
    if (!box || !off || !off.width) return;
    const cssW = box.clientWidth, cssH = box.clientHeight;
    if (!cssW || !cssH) return;
    const dpr = Math.min(2, Math.round((typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
    if (box.width !== w || box.height !== h) { box.width = w; box.height = h; }
    const ctx = box.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    const f = focusFor(target, buildH, focus);
    const S = off.width;                       /* the composite is square */
    /* ── how the frame meets a box that is not square ──
       Every window in FOCUS was measured as f.h TALL against .bt-paint-pv,
       which is aspect-ratio:1/1 -- so the window it describes is f.h x f.h.
       This pins the HEIGHT and derives the width from the box.  That is right
       for a square box and for any box WIDER than it is tall (the window simply
       opens sideways and shows more ground either side of the figure).
       It is wrong for a box TALLER than it is wide: the window narrows, and on
       the tattoo frame that crops the arms -- which are part of that canvas.
       `fit:'contain'` keeps the whole designed square in shot whatever the
       box's aspect, by growing the window on the box's LONG axis only.  A
       square box takes the identical path either way (both maxes are 1), so
       THIS panel is unchanged by it: the option exists for the creator's ink
       card, and specifically for that card's SHOES tab.
       Which tab needs it is not obvious and is worth writing down, because
       getting it wrong nearly deleted the option.  It turns on how tall the
       tab's tool block is: Skin, Shirt and Pants carry three rows of palette
       plus the brush widths, so their pane is about 168x169 -- square, where
       the two rules agree exactly.  Shoes carries one row of pattern tiles, so
       its pane is 168x247, firmly portrait.  Measured there: 13.4% of the
       canvas clear either side of the figure with contain, 0% without -- legs
       jammed edge to edge.
       A first mutation run reported this option dead, because the framing
       assertion only looked at the Skin tab where it genuinely changes
       nothing.  mp-ccink checks Shoes too now, which is what makes it
       testable. */
    const base = f.h * S;
    const contain = fit === 'contain';
    const winH = contain ? base * Math.max(1, cssH / cssW) : base;
    const winW = contain ? base * Math.max(1, cssW / cssH) : base * (cssW / cssH);
    const sx = FIG_CX * S - winW / 2, sy = f.cy * S - winH / 2;
    ctx.drawImage(off, sx, sy, winW, winH, 0, 0, w, h);

    /* ── v2.3.2503: where each body region landed, as fractions of THIS box ──
       Two hops, both taken from the code that owns them rather than re-derived:
       the composite reports the matrix it drew the body sheet through
       (__btGridXform, characterPortrait v2.3.1965), and the window above is the
       one this blit just used. Fractions, not pixels, so the caller can lay a
       DOM frame over the canvas without caring about devicePixelRatio -- and so
       a resize costs nothing but the next blit.
       The REGION bbox (lx/ty/rx/by), not the grid box: a grid is forced to a
       16px minimum and is wider than the arm it covers, which is the same
       distinction BodyInk's regionAt is built on. */
    const grids = off.__btGrids, m = off.__btGridXform;
    if (!grids || !m || !onZonesRef.current) return;
    const out = Object.create(null);
    for (const key in grids) {
      const g = grids[key] && grids[key][0];
      if (!g) continue;
      const pt = (px, py) => ({
        x: ((m.a * px + m.c * py + m.e) - sx) / winW,
        y: ((m.b * px + m.d * py + m.f) - sy) / winH,
      });
      const a = pt(g.lx, g.ty), b = pt(g.rx + 1, g.by + 1);
      out[key] = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
        w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    }
    /* Only when something actually moved: this runs on every stroke, and a new
       object each time would re-render the picker sixty times a second. */
    const sig = JSON.stringify(out);
    if (sig !== zonesRef.current) { zonesRef.current = sig; onZonesRef.current(out); }
  }, [target, buildH, fit, focus]);

  React.useEffect(() => {
    if (!look) return undefined;
    let alive = true;
    let raf = 0;
    const draw = () => {
      if (!offRef.current) offRef.current = document.createElement('canvas');
      const opts = Object.assign({}, look, {
        /* Face the side being edited.  A shirt BACK you cannot see is the one
           drawing in this panel that most needed a preview. */
        dir: side === 'back' ? 'north' : 'south',
        /* Half the creator stage's resolution: this box is ~125px, and the
           composite cost is paid on every stroke. */
        scale: Math.min(2, Math.round((typeof window !== 'undefined' && window.devicePixelRatio) || 1)),
        /* v2.3.2503: only when a caller is placing zone frames on this pane.
           The report makes the composite stamp every region whether it carries
           ink or not (playerDecal's `wantPantsArt` rule and its siblings), which
           is work the inspect card and the creator's ink card have no use for. */
        reportGrids: !!onZonesRef.current,
        /* v2.3.7165: ?newbro=1 -- today's body, the one the drawings are painted
           on (the new bro wears none: newBro.js newBroPortrait) */
        todaysBody: true,
      });
      if (target === 'shirt') {
        opts.shirtArt = art; opts.shirtPattern = pat;
        /* v2.3.2416: A PRINT NEEDS SOMETHING TO PRINT ON.  Owner: "Add shirt
           editor under shirt" -- on a fresh character no shirt is worn, so the
           Shirt tab had no card at all and the editor had no door.
           It has one now, and this is what makes it useful when it opens: with
           nothing worn, the preview puts the catalogue's first real shirt on so
           the design has a garment to sit on.  Otherwise this pane is a bare
           chest and every stroke you make lands nowhere visible, which reads as
           a broken editor rather than as "you are not wearing one".
           Exactly the mirror of the tattoo branch below, which takes a shirt
           OFF for the same reason -- each screen shows the surface it draws on. */
        if (!opts.shirt || opts.shirt === 'none') opts.shirt = DEFAULT_SHIRT;
      }
      else if (target === 'pants') { opts.pantsArt = art; opts.pantsPattern = pat; }
      /* v2.3.2428: the back of the trousers goes in the SAME slot -- the
         portrait path never runs artForFacing (TRAPS §70), so `pantsArt` means
         "the print to stamp on this sheet's legs", and on a north sheet those
         legs are the back ones. */
      else if (target === 'pantsBack') { opts.pantsArt = art; opts.pantsPattern = pat; }
      else if (target === 'shoes') { opts.shoesPattern = pat; }
      else if (target === 'tattoo') {
        opts.tattooArt = art;
        /* A tattoo is under the shirt, so with a shirt on this pane would be a
           blank chest — which reads as broken rather than as "covered".  The
           caption under it says a shirt hides it. */
        opts.shirt = 'none';
      } else if (target === 'tattooFace') {
        opts.faceTattooArt = art;
        /* v2.3.1949: a hat hides a face tattoo the same way, so the pane takes
           it off while you work.  The caption says so. */
        opts.headwear = 'none';
      } else if (target === 'tattooBack') {
        /* ═══ v2.3.2422: THE BACK SHOWS THE BACK'S OWN DRAWING ═══
           Owner: "the front copies its drawings onto the back (these should be
           separate)."  They ARE separate in the store and separate on the
           walking character (artForFacing, v2.3.2148) -- they were one only
           here, in the pane that is supposed to prove the difference.
           The two back canvases had no branch in this table, so `opts.tattooArt`
           was never set, and drawCharacterPortrait's caller contract
           (characterPortrait.js:575) reads an ABSENT value as "this device's
           own": inkedArt('tattoo'), the FRONT chest drawing.  Turned to face
           north by `side` above, the pane then stamped the front drawing on the
           back and never once showed a back stroke.  Every mark you made
           vanished and a mark you had made on the other side stared back.
           It is `tattooArt`, not some back-specific option, because the portrait
           path does not run artForFacing at all (see BodyInk's composite): the
           slot means "the drawing to stamp on this sheet's torso", and on a
           north sheet that torso is the back. */
        opts.tattooArt = art;
        /* Same reason as the chest: a shirt covers a back tattoo, and a pane
           showing a shirt while you draw under it reads as broken. */
        opts.shirt = 'none';
      } else if (target === 'tattooHeadBack') {
        /* v2.3.2422: and the back of the head, the same fix -- the face slot is
           where a north sheet's head drawing goes (artForFacing swaps the same
           way round). Without this the pane showed your FACE tattoo, mirrored
           onto the back of your head. */
        opts.faceTattooArt = art;
        opts.headwear = 'none';
      } else if (target === 'tattooArm') {
        opts.armTattooArt = art;
        /* Sleeves cover the upper arm; bare-chested you see the whole limb. */
        opts.shirt = 'none';
      }
      /* ═══ v2.3.2422: A NORTH-FACING PANE SHOWS NORTH-FACING DRAWINGS ═══
         The branches above set the ONE canvas this pane is editing.  Every
         other drawing on the figure is left undefined on purpose, because
         drawCharacterPortrait then reads it from the live store for free
         (characterPortrait.js:575) -- which is right facing south and wrong
         facing north, where the store's `tattoo` and `tattooFace` are the two
         drawings that specifically do NOT show.
         Without this the leak survives the branches above wherever the edited
         canvas is a THIRD one: with Back selected and an arm chosen (the Body
         screen lets your finger move the canvas, v2.3.1994), the pane turned
         round and stamped the front chest drawing on the back.
         It is the same swap artForFacing makes for the walking character
         (playerSkins v2.3.2148/2043) -- torso and head take their back canvas,
         the ARM is left alone because an arm is the same arm from behind -- and
         it is made here because the portrait path never calls that function. */
      if (side === 'back') {
        if (opts.tattooArt === undefined) opts.tattooArt = getArt('tattooBack');
        if (opts.faceTattooArt === undefined) opts.faceTattooArt = getArt('tattooHeadBack');
        if (opts.pantsArt === undefined) opts.pantsArt = getArt('pantsBack');   /* v2.3.2428 */
      }
      return drawCharacterPortrait(offRef.current, opts);
    };
    /* One composite in flight at a time, coalesced to a frame: a drag paints
       many cells per frame and each one would otherwise re-bake a sheet. */
    const run = () => {
      raf = 0;
      if (!alive || busyRef.current) { dirtyRef.current = true; return; }
      busyRef.current = true;
      Promise.resolve().then(draw).then(() => { if (alive) blit(); })
        .catch(() => { /* a missing sprite must not take the panel down */ })
        .then(() => {
          busyRef.current = false;
          if (alive && dirtyRef.current) { dirtyRef.current = false; kick(); }
        });
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
    kick();
    /* Rotating the phone resizes the box; the composite is still good. */
    const onResize = () => { try { blit(); } catch (e) { /* ignore */ } };
    window.addEventListener('resize', onResize);
    return () => {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [look, target, side, art, pat, blit]);

  if (!look) return null;
  const decorative = label === null;
  return (
    <canvas ref={boxRef} className={className || 'bt-paint-pv'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : (label || say(SAY, 'paint.previewLabel'))}
      role={decorative ? undefined : 'img'} />
  );
}
export { WornPreview };

/* ═══ v2.3.2503: THE ZONE PICKER ═══
 * The frames and the flip button, laid over the worn preview. See ZONES above
 * for what this replaces and why.
 *
 * DOM elements over the canvas, not shapes painted INTO it, and that is the
 * load-bearing choice here:
 *   - a real <button> is a real touch target, with the browser's own tap
 *     handling, focus ring and accessible name -- this is a phone control first
 *     and the mockup puts it on a pane about 178px wide;
 *   - the pane's pixels stay the composite's own. mp-bodyink reads
 *     `.bt-paint-pv` with getImageData and counts blue/green/pink to prove which
 *     canvas a stroke landed on; gold frames painted into that canvas would be
 *     new pixels in every one of those counts.
 */
function ZonePicker({ zones, boxes, activeKey, side, onPick, onFlip, label, hint, children }) {
  const box = boxes || null;
  return (
    <React.Fragment>
      <div className="bt-zonepick" data-ink-side={side}>
      {children}
      {zones.map((z) => {
        const r = box && box[z.region];
        const on = z.key === activeKey;
        const name = z.name[side] || z.name.front;
        /* ── THE BUTTON IS THE ZONE; THE ART HANGS OUTSIDE IT ──
           The frame's aperture is the hole that sits on the body part, and the
           drawing around it is 36% of that again on every side (ZONE_APERTURE).
           So the BUTTON is the region itself and the <img> is pushed out to the
           padded box around it, rather than the button being the padded box.
           That is a touch fix, not a tidiness one: the two padded boxes OVERLAP
           (measured at 414x896, the head's reaches 29px into the torso's) and
           the later button in the DOM wins a tap in the overlap -- so a thumb
           on the bottom of the head would have selected the torso. The two
           regions themselves do not overlap at all.
           Placed by its CENTRE so that ZONE_MIN_PX grows a small zone
           symmetrically: pinned at a corner, a head forced up to 44px would
           creep down and right of the head it frames. */
        const pad = (1 / ZONE_APERTURE - 1) / 2;
        /* v2.3.7380 (card TCH; the review's 13, "Move Flip just off the chest
           hit area"): the top and the height are CSS variables, so that under
           the touch floor (.bt-tf, game.css "THE BODY'S ZONES END ABOVE FLIP")
           a LOW frame -- one reaching the pane's lower 40%, where Flip hangs:
           the chest, the shirt, the legs; never the face -- ends its tap box
           just above Flip's top, Flip staying where the owner's mockup draws
           it.  It stays 44 tall by reaching UP, never past `--zceil`: the foot
           of every frame above it (the face's, grown to ZONE_MIN_PX about its
           centre as above), so no two boxes share a point.  The art frames
           the box as it always has (percentages of the button). */
        const low = !!r && r.y + r.h > 0.6;
        const above = (r && low) ? zones.filter((o) => o !== z && box[o.region]
          && box[o.region].y + box[o.region].h / 2 < r.y + r.h / 2).map((o) => {
          const q = box[o.region];
          return `calc(${(q.y + q.h / 2) * 100}% + max(${q.h * 100}%, ${ZONE_MIN_PX}px) / 2)`;
        }) : [];
        const style = r ? {
          left: ((r.x + r.w / 2) * 100) + '%',
          '--zcy': ((r.y + r.h / 2) * 100) + '%',
          '--zt': (r.y * 100) + '%',
          width: (r.w * 100) + '%',
          '--zh': (r.h * 100) + '%',
          '--zceil': above.length ? (above.length > 1 ? `max(${above.join(', ')})` : above[0]) : '0%',
          minWidth: ZONE_MIN_PX, minHeight: ZONE_MIN_PX,
        } : null;
        /* Percentages of the BUTTON, so the art keeps its ratio to the zone
           even where ZONE_MIN_PX has grown the button past the region. */
        const artStyle = { left: (-pad * 100) + '%', top: (-pad * 100) + '%',
          width: ((1 + pad * 2) * 100) + '%', height: ((1 + pad * 2) * 100) + '%' };
        return (
          <button key={z.key} type="button" className={'bt-zone-frame' + (on ? ' bt-zone-frame--on' : '') + (low ? ' bt-zone-frame--low' : '')}
            data-zone-btn={z.key} aria-pressed={on}
            /* The frame is a picture of a box with a hole in it, so the NAME is
               the whole of what a screen reader gets -- and it says the side
               too, because the same frame means two different canvases
               depending on which way the figure is facing. */
            aria-label={say(SAY, 'paint.zoneEdit', { name, side })}
            title={say(SAY, 'paint.zoneEdit', { name, side })}
            onClick={() => onPick(z)}
            /* Hidden rather than dropped while the composite is still baking:
               the buttons keep their place in the DOM, so the first report does
               not shift focus or re-order anything. */
            hidden={!style}
            style={style || undefined}>
            <img src={ZONE_ART + 'zone-frame-' + z.size + (on ? '-on' : '') + '.png'}
              alt="" draggable={false} style={artStyle} />
          </button>
        );
      })}
      <button type="button" className="bt-zone-flip" data-zone-flip={side}
        aria-label={say(SAY, side === 'back' ? 'paint.flipToFront' : 'paint.flipToBack')}
        title={say(SAY, side === 'back' ? 'paint.flipToFront' : 'paint.flipToBack')}
        onClick={onFlip}>
        <img src={ZONE_ART + 'zone-flip.png'} alt="" draggable={false} />
      </button>
      </div>
      {/* Live text, not the sheet's two label plates: those have their strings
          baked into the artwork ("Front • Chest + Arms") where this one changes
          with the side and the zone, and the owner's mockup draws both lines as
          plain text on the panel with no plate around them. */}
      <div className="bt-zone-label">{label}</div>
      <div className="bt-zone-hint">{hint}</div>
    </React.Fragment>
  );
}

export function PlayerPaint({ target = 'shirt', onClose, look = null }) {
  const cfg = TARGETS[target] || TARGETS.shirt;
  const isShirt = target === 'shirt';
  /* v2.3.1941: the panel has MODES now, not just shirt sides.  A garment can be
     patterned as well as drawn on, and the two are different jobs, so they get
     different screens rather than one crowded one.  Opening on 'pattern' is
     deliberate: picking a ready-made pattern is the thing most people want, and
     drawing freehand is the thing some people want. */
  const canDraw = cfg.drawing !== false;
  /* v2.3.1949: the skin tab now opens on THREE canvases (owner: "Allow tattoos
     on the face and arms too").  They ride the mode strip the shirt's front/back
     already uses rather than adding three buttons to the creator: same one way
     in, and the spot you are inking is the thing you switch, not the thing you
     navigate to. */
  const isTattoo = target === 'tattoo';
  /* v2.3.1965 (owner: "just allow the user to zoom in on any part of the
     character skin to tattoo it ... you're just making the tattoo on whatever
     zoomed in body part you want").  `body` is the FIRST tab and the one this
     panel opens on, because inking the character directly is what the owner
     asked for and what most people want.  The three per-region grids stay
     behind it rather than being deleted: a 16x16 grid is a better tool for a
     deliberate, symmetrical design than a finger on a zoomed limb, and
     throwing it away to answer the note would be a trade, not a fix. */
  /* ═══ v2.3.2503: THE STRIP IS "WHICH TOOL", NEVER "WHICH CANVAS" ═══
     Both of the canvas choices that used to live here are the zone picker's now
     (see ZONES): the tattoo screen's body/face pair became two frames on the
     figure, and the shirt's front/back became the flip button under it. What is
     left is the one choice that is genuinely a different JOB rather than a
     different surface -- tiling a pattern over the whole garment, or drawing on
     it -- so the shirt's strip is the trousers' strip now, and the tattoo screen
     has no strip at all.
     That also retires the four-tab sizing below: there have not been more than
     three since v2.3.1978 and there cannot be more than two now. */
  const MODES = (!isTattoo && cfg.pattern && canDraw) ? ['pattern', 'drawing'] : null;
  /* `mode` still carries the tattoo screen's body/face -- the picker SETS it
     rather than replacing it, so TATTOO_SPOT, TAB_SPOTS and the region BodyInk
     frames all keep working off the value they always have. */
  const [mode, setMode] = React.useState(isTattoo ? 'body' : (cfg.pattern ? 'pattern' : 'draw'));
  /* Read before `side` below, which is why it is not simply `mode ===
     'pattern'` inline down there -- see the temporal-dead-zone note on
     `inkBack`, which is the same hazard one variable over. */
  const onPatternMode = mode === 'pattern';
  /* Which skin canvas the body surface last touched.  It drives `spot`, so the
     palette, Undo, Clear and the caption all follow your finger from the chest
     to the face without you telling them you moved. */
  /* v2.3.2150: which SIDE of the character the tattoo screens are on.
     DECLARED HERE, above `side`, and that placement is the whole of a bug:
     it started life next to the other tattoo-spot state a couple of dozen
     lines further down, which put it AFTER the `side` that reads it -- a
     temporal dead zone, so every render of this panel threw
     "Cannot access 'inkBack' before initialization" and the designer simply
     never opened. mp-bodyink caught it as a timeout waiting for the canvas. */
  const [inkBack, setInkBack] = React.useState(false);
  /* v2.3.2428: which screens have a SIDE of their own -- a Front/Back switch
     rather than a mode in the strip.  The shirt does it with modes because its
     two sides are two whole screens with their own patterns; the tattoo screens
     and now the trousers do it with a switch, because the side applies to
     whichever region the tab is framed on.
     The PATTERN screen is excluded on purpose: a pattern tiles the entire
     garment, so it has no front and no back to choose between. */
  const isPants = target === 'pants';
  /* v2.3.2503: every screen you can DRAW on has two sides, and reaches them the
     same way -- the flip button under the figure. The shirt is the one that
     changed: its sides were two entries in the mode strip (v2.3.1939), which is
     why `side` needed the `mode === 'back'` fallback that is gone below.
     The PATTERN screen is still excluded, and still for v2.3.2428's reason: a
     pattern tiles the entire garment, so it has no front and no back to choose
     between. Shoes are excluded by `canDraw` -- a boot is eight screen pixels
     and is pattern-only (v2.3.1944). */
  const hasSides = canDraw && !onPatternMode;
  /* The drawing screens carry their own side, so the worn preview turns round
     with the flip button (WornPreview already faces north for 'back'). */
  const side = hasSides && inkBack ? 'back' : 'front';
  const onPattern = onPatternMode;
  /* WHERE on the body this panel is currently painting.  For everything but a
     tattoo that is just the target; for a tattoo the mode picks it, and the
     caption, the preview's camera and the Clear button all follow it. */
  /* Both tattoo screens are the draw-on-your-character surface now; the tab
     only says WHICH region it is framed on. */
  /* v2.3.2416: PANTS DRAW ON THE PANTS.  Owner: "On pants editor show the
     actual pants where you drawing drawing in the editor (similar to how the
     other editors work)."  The pants print was the last drawing still made on
     a bare 16x16 grid.
     `onPattern` forks BEFORE this, so the pattern screen is unaffected -- this
     only moves the DRAW screen onto the figure.  Shirts stay on the flat grid:
     the renderer reports a grid for pants, the tattoo canvases and the face,
     but a shirt print is stamped on a different sheet with no region report, so
     there is nothing for a touch to hit-test against there yet. */
  /* v2.3.2430: THE SHIRT DRAWS ON THE SHIRT.  Owner: "The shirt canvas should
     be a preview of the shirt you're drawing on (not just the blank drawing
     canvas)."  The note left at v2.3.2416 said this could not be done because
     the shirt print "is stamped on a different sheet with no region to
     hit-test against" -- which was true of the code and never of the sheet.
     stampShirtArt has always computed the exact box it fits the grid into; it
     reports it now (playerDecal, v2.3.2430) and the surface hit-tests it with
     the code it already had.
     `onPattern` still forks before this, so the pattern screen is untouched. */
  const onBody = isTattoo || target === 'pants' || isShirt;
  /* ═══ v2.3.1994: THE TAB FRAMES, THE FINGER CHOOSES ═══
     Owner: "Can you just make anywhere where skin is showing be tattooable?"

     v2.3.1978 pinned the surface to ONE canvas per tab, which left the ARMS
     with no editor on any screen — a whole pair of limbs of plainly visible
     skin that no gesture could reach.  The Body tab now frames the torso AND
     both arms (BodyInk's TAB_REGIONS) and a stroke lands on whichever it
     started over, so `spot` follows your finger again rather than the tab.

     `bodySpot` is what the surface last reported.  It is checked against the
     tab's own list rather than being reset by an effect: switching to Face
     with an arm selected simply stops matching, and the tab's default answers
     — no second render, and no window in which the panel is pointed at a
     canvas the surface cannot reach. */
  const [bodySpot, setBodySpot] = React.useState('tattoo');
  const tabSpot = isTattoo
    ? ((inkBack ? TATTOO_SPOT_BACK : TATTOO_SPOT)[mode] || 'tattoo')
    /* v2.3.2428: the trousers pick a side the same way, off the same switch.
       v2.3.2431: ...but only on a screen that HAS the switch.  `hasSides` hides
       it on the pattern screen (a pattern tiles the whole garment and has no
       sides), and this line went on reading `inkBack` anyway -- so drawing on
       the back and then tapping `pattern` left the panel pointed at pantsBack
       with `side` resolved to 'front', and the preview stamped the BACK print
       on a front-facing bro: a garment that does not exist. */
    : (isPants ? (PANTS_SPOT[(hasSides && inkBack) ? 'back' : 'front'] || 'pants') : target);
  const reachable = isTattoo ? ((inkBack ? TAB_SPOTS_BACK : TAB_SPOTS)[mode] || []) : [];
  const spot = (isTattoo && reachable.indexOf(bodySpot) >= 0) ? bodySpot : tabSpot;
  const scfg = TARGETS[spot] || cfg;
  /* v2.3.2445: what the gallery and its button CALL the thing they write.
     `cfg` is the SCREEN (Tattoos) and `scfg` is the canvas actually being
     inked (back of head, arm tattoo, back of the pants) -- and the Clear
     button two rows down already names the canvas.  Naming the screen instead
     put two controls on one screen giving different answers: on Face + Back,
     Clear said "the whole back of head" while the gallery offered to put a
     skull on "your tattoo".  Same expression as Clear's, so they cannot drift
     apart again. */
  const inkLabel = isShirt ? say(SAY, 'paint.inkLabelShirt', { side }) : scfg.label;

  /* ── v2.3.2503: the zone picker's state, all of it derived ───────────────
     There is no "which zone is selected" variable, on purpose. The selection IS
     `mode` on the tattoo screens and is the only zone anywhere else, so the
     frame that glows cannot drift from the canvas being inked -- which is the
     failure v2.3.2445 had to come back and fix for the gallery's label, one
     control over. */
  const zones = (hasSides && ZONES[target]) || [];
  const activeZone = zones.length > 1 ? mode : (zones[0] ? zones[0].key : null);
  const activeZoneName = (() => {
    const z = zones.find((q) => q.key === activeZone) || zones[0];
    return z ? (z.name[side] || z.name.front) : '';
  })();
  const sideWord = say(SAY, side === 'back' ? 'paint.sideBack' : 'paint.sideFront');
  /* Where each region sits on the worn preview, reported by the composite -- see
     WornPreview's blit. Null until the first bake lands, which is what the
     frames' `hidden` handles. */
  const [zoneBoxes, setZoneBoxes] = React.useState(null);
  /* Tapping a frame moves the MODE, which is what TATTOO_SPOT already reads;
     the side stays where the flip button put it. A zone with no mode (the shirt,
     the trousers) has nothing to set -- its screen has one canvas per side and
     the frame is there to show you which, and to be the thing the label names.
     `setBodySpot` goes with it: the Body screen lets your finger move the canvas
     (v2.3.1994), so a tap on the HEAD frame after inking an arm has to clear
     that or `spot` would keep answering `tattooArm` -- it stays in `reachable`
     across the switch, which is exactly the case the tab strip never had. */
  const pickZone = React.useCallback((z) => {
    if (!z.mode) return;
    setMode(z.mode);
    setBodySpot(TATTOO_SPOT[z.mode] || 'tattoo');
  }, []);

  /* Which stored drawing this panel is editing right now. */
  const artId = isShirt ? (side === 'back' ? 'shirtBack' : 'shirtFront') : spot;
  /* v2.3.1994: and the same answer for code that runs BETWEEN renders.  A body
     stroke can move the canvas on pointer DOWN, and every op mutator below
     fires during that same gesture — a render-state `artId` is one render
     behind at exactly that moment, which is how a stroke made on an arm would
     be appended to the chest's list.  Assigned during render like the other
     refs, and again, eagerly, by the region switch. */
  const artIdRef = React.useRef(artId); artIdRef.current = artId;
  /* v2.3.1994: the body surface's cell lookup (BodyInk's apiRef).  The panel
     owns the tools; the surface owns the mapping. */
  const bodyApiRef = React.useRef(null);

  /* ── the garment's pattern ── */
  const [pat, setPat] = React.useState(() => (cfg.pattern ? getPattern(cfg.pattern) : ''));
  const parsed = parsePattern(pat, cfg.pattern);
  const patId = parsed ? parsed.id : '';
  const patColor = parsed ? parsed.colorIdx : 1;
  React.useEffect(() => { if (cfg.pattern) setPattern(cfg.pattern, pat); }, [cfg.pattern, pat]);
  const pickTile = (id) => setPat(id ? formatPattern(id, patColor) : '');
  const pickPatColor = (i) => { if (patId && i > 0) setPat(formatPattern(patId, i)); };
  /* ═══ v2.3.1967: THE CANVAS IS AN OP LIST, AND THE ART IS DERIVED ═══
     Owner, play-testing: "During the tattoo editor can you add a hand shape to
     tap the existing shape to reselect and edit it? Also can you add an option
     to change layers?"

     Neither is possible against a flat 256-character string: a placed shape had
     stopped being a shape, and a flat string has exactly one layer.  So this
     panel no longer edits the string at all.  It holds {base, ops} (artOps.js)
     and REPLAYS it — every stroke, shape, letter and fill is an entry in an
     ordered list, the drawing is what that list renders to, re-selecting is
     finding an entry, and changing layers is moving one.

     `doc.id` is the canvas the doc belongs to.  It is on the object rather than
     tracked beside it because the persist effect below has to be able to tell
     that it is looking at the canvas we just LEFT: switching tabs re-renders
     once with the new artId and the old doc still in state, and a persist in
     that window writes the old drawing onto the new canvas. */
  const [doc, setDoc] = React.useState(() => ({ id: artId, ...getDoc(artId) }));
  /* The drawing, and — from the same pass — which cells each op painted.  The
     hit test and the selection outline both read that, so what you tap is
     exactly what you see. */
  const painted = React.useMemo(() => {
    const out = [];
    return { art: replay(doc.base, doc.ops, out), cells: out };
  }, [doc]);
  const art = painted.art;
  /* Pointer handlers must read the CURRENT doc: a value captured in a handler's
     closure is a render behind (the same reason the draft used to live in a
     ref).  Assigned during render, so they are never stale. */
  const docRef = React.useRef(doc); docRef.current = doc;
  const paintedRef = React.useRef(painted); paintedRef.current = painted;
  /* v2.3.2414: seeded FROM the shared store, so the colour the player tapped
     under the character in the creator is the colour this panel opens armed
     with.  The write-back effect below keeps the inline row honest the other
     way round.  Lazy initialiser, not `useState(getToolInk())`: the argument
     form would call the getter on every render for a value only the first one
     uses. */
  const [ink, setInk] = React.useState(() => getToolInk());        /* palette index; 0 = eraser */
  /* v2.3.1948 (owner: "any drawing tools like lines, shapes, eraser, fill?",
     then "a small eraser for erasing areas ... different brush size options ...
     perhaps letters you can place?"). */
  const [tool, setTool] = React.useState('pen');
  const [brush, setBrush] = React.useState(() => getToolBrush());
  /* Write-back.  An effect rather than wrapping the setters: `setInk` and
     `setBrush` have a dozen call sites between them (the palette, the tools
     row, the shape ops, the eraser shortcut), and a wrapper is one call site
     away from being bypassed by the next one added.  The store's own setters
     no-op on an unchanged value, so this costs nothing on unrelated renders. */
  React.useEffect(() => { setToolInk(ink); }, [ink]);
  React.useEffect(() => { setToolBrush(brush); }, [brush]);
  const [letter, setLetter] = React.useState('A');
  /* ═══ v2.3.2004: MIRROR IS BACK, ALONGSIDE FILL ═══
     Owner: "Mirror is actually a nice feature if you have room in ui add it
     back in."

     v2.3.1994 read "swap out the mirror for fill" as a trade, and it was not
     one.  The real problem then was that the skin editor showed no tool row at
     all, so Fill -- which had been in the TOOLS table since v2.3.1948 -- was
     unreachable there, and the only thing on that screen was Mirror.  The tool
     row is on every screen now, so Fill is where it belongs AND the cell
     Mirror held is free to hold Mirror again.  Both, not either.

     ROOM, since that was the owner's condition.  .bt-paint-opts is a flex row:
     the variable half (brush widths, or the alphabet, or the shape controls)
     flexes, and this is a fixed 62px cell beside it that never moves whichever
     tool is up -- the v2.3.1949 placement, restored rather than reinvented.
     Nothing else on the row loses a pixel it was using; the widths grid simply
     flexes 62px narrower, which is what it already does when the alphabet
     swaps in.

     The DATA never went away: an op has always carried `m`, artOps has always
     replayed it, and drawings made while it was unsettable kept their mirrored
     halves.  v2.3.1994 stopped this panel SETTING it; this sets it again. */
  const [mirror, setMirror] = React.useState(false);
  /* ── v2.3.1967: which op is selected ──
     An index into doc.ops, -1 for none.  ONE selection serves both halves of
     the owner's note: it is what the hand tool picks up, and it is what the
     layer buttons move. */
  const [sel, setSel] = React.useState(-1);
  const selRef = React.useRef(-1); selRef.current = sel;
  /* One entry per ACTION, not per cell: a drag paints dozens of cells and an
     undo that stepped back through them one at a time would be useless.  The
     pre-gesture drawing is pushed when the gesture starts (or, for a shape,
     when it commits), so one tap of Undo removes one thing you did.
     v2.3.1967: an entry is a whole {id, base, ops} snapshot now, id included —
     see `snapshot` for the two-canvas bug that fixes. */
  const histRef = React.useRef([]);
  const redoRef = React.useRef([]);                /* v2.3.1950 */
  const [undoN, setUndoN] = React.useState(0);
  const [redoN, setRedoN] = React.useState(0);
  /* A copy changes the side you are NOT looking at, so without a word of
     feedback the button appears to do nothing at all. */
  const [copied, setCopied] = React.useState(false);
  const [showDesigns, setShowDesigns] = React.useState(false);   /* v2.3.2444 */
  /* ═══ v2.3.1951: A SHAPE YOU CAN STILL RESIZE ═══
     Owner: "For shapes in editor it's helpful to have a drag handle on the
     corner so you can size it how you want (default is to keep shape ratio so
     proportions are consistent at each size but you can untick that option)."

     So a shape no longer commits when you lift your finger.  It becomes
     PENDING: still adjustable, with a handle on the free corner, until you
     place it.  `ratio` is the aspect it was drawn at, remembered so the lock
     preserves what you made rather than forcing a square.

     v2.3.1967: the geometry now lives in the OP, and this ref holds only what
     the op does not carry — the aspect it was drawn at, whether it is brand new
     (so Cancel knows whether to bin it or to put it back), the op object it
     looked like when it was picked up, and which undo entry was banked for this
     selection.  A re-selected shape and a freshly drawn one therefore land in
     exactly the same state, which is the point: one way to adjust a shape, not
     two.  The old draft-cells overlay is gone with it — a pending shape is a
     real op in the list now, so the grid already shows it where it will land,
     at its own layer, and there is nothing left to preview separately. */
  const pendRef = React.useRef(null);      /* {ratio, isNew, orig, hist} or null */
  const [lockRatio, setLockRatio] = React.useState(true);
  const dragHandleRef = React.useRef(false);
  /* ═══ v2.3.2455: DRAGGING WHAT YOU ARE HOLDING MOVES IT ═══
     Owner, of a placed design: "it's still selected (you can move it around)".
     The select tool could pick a thing up and resize it from the corner, but
     there was no gesture that moved it -- so a design that lands centred could
     only ever be centred.  A drag with the select tool now carries whatever it
     started on: {idx, from:[cx,cy], box} is where the finger went down and the
     box as it was THEN, so the move is computed from the gesture's own origin
     and cannot drift as it accumulates.  Every op with a box moves this way (a
     shape, a letter, a design); a freehand stroke and a fill have no box and
     keep the behaviour they had. */
  const moveRef = React.useRef(null);
  const cvRef = React.useRef(null);
  const paintingRef = React.useRef(false);
  const lastRef = React.useRef('');
  const prevCellRef = React.useRef(null);
  const anchorRef = React.useRef(null);
  /* The freehand stroke in flight: which op is collecting it, and the cells it
     has already taken (a drag re-crosses its own cells constantly). */
  const strokeRef = React.useRef(null);    /* {idx, seen:Set, hist} or null */
  /* v2.3.1965: the body surface re-reads the skin canvases through this. */
  const [bodyTick, setBodyTick] = React.useState(0);
  /* ── v2.3.1994: the op in flight, for the body surface's fast overlay ──
     Re-compositing the figure costs 7-12ms on desktop and several times that
     on the phone, so the truth arrives a frame or two behind the finger.  The
     surface paints THIS op's cells straight onto the glass in the meantime.
     An index rather than the cells: the cells are already computed once per
     render by `painted`, and a second copy of them in state would be a second
     thing that can disagree with the drawing. */
  const [liveIdx, setLiveIdx] = React.useState(-1);

  /* The selected op, and whether it is one with a handle.  Read from render
     state (not a ref) because the controls below are rendered from it; the
     bounds check matters because Undo can shorten the list under a selection. */
  const selOp = (doc.id === artId && sel >= 0 && sel < doc.ops.length) ? doc.ops[sel] : null;
  const selOpRef = React.useRef(null); selOpRef.current = selOp;

  const tdef = toolById(tool);
  /* The alphabet does not fit the strip's width, so re-opening the tool must
     bring the letter you last used back into view rather than showing A again
     while a Q is loaded. */
  const stripRef = React.useRef(null);
  React.useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const on = strip.querySelector('[data-on]');
    if (on && on.scrollIntoView) {
      try { on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* older Safari */ }
    }
  }, [tool]);

  /* Switching side (or opening on a different target) loads that drawing --
     and its history, which belongs to that canvas and not to this panel. */
  React.useEffect(() => {
    /* ── v2.3.1994: A CANVAS WE HAVE ALREADY MOVED TO IS NOT A TAB CHANGE ──
       A body stroke can change `artId` mid-gesture (a finger that starts on an
       arm), and `bodyRegion` does that switch SYNCHRONOUSLY — it loads the new
       canvas's doc before the first op is appended.  Without this guard this
       effect would then run on the very next commit and reload that canvas
       from the STORE, which has not been written yet, wiping the stroke that
       is still under the finger and clearing the history entry banked for it.
       Comparing what we HOLD against what is wanted says the difference: on a
       real tab change the held doc is the canvas we just left, and the whole
       reset below is right. */
    if (docRef.current.id === artId) return;
    setDoc({ id: artId, ...getDoc(artId) });
    histRef.current = [];
    redoRef.current = [];
    setUndoN(0);
    setRedoN(0);
    setCopied(false);
    pendRef.current = null;
    strokeRef.current = null;
    setSel(-1);
  }, [artId]);

  const HIST_MAX = 40;
  /* ── v2.3.1967: an undo entry knows which canvas it belongs to ──
     Two things in this panel change a canvas that is NOT the one on screen:
     Copy-to-back, and a body-surface stroke that lands on a different skin
     region.  Both used to bank the OTHER canvas's drawing onto THIS canvas's
     undo stack, so one tap of Undo after a copy pasted the back's old drawing
     onto the FRONT — losing the front and not restoring the back — and the
     body surface's cross-canvas stroke gave up and banked nothing at all.
     With the id on the entry, Undo puts each change back where it came from. */
  /* v2.3.1994: against artIdRef, not the render's artId — a body gesture can
     move the canvas between renders, and comparing to a stale id here would
     bank the wrong drawing for undo. */
  const snapshot = (id) => (id === artIdRef.current ? docRef.current : { id, ...getDoc(id) });
  const applySnap = (d) => {
    if (d.id === artIdRef.current) { docRef.current = d; setDoc(d); }
    else saveDoc(d.id, d.base, d.ops);
    pendRef.current = null;
    setSel(-1);
    setBodyTick((t) => t + 1);
  };
  const pushHist = (d) => {
    const h = histRef.current;
    if (h[h.length - 1] === d) return;     /* nothing changed since last time */
    h.push(d);
    if (h.length > HIST_MAX) h.shift();
    /* v2.3.1950: a NEW action discards the redo stack.  Undoing three strokes
       and then drawing a fourth means the three you undid are no longer a
       future you can return to -- keeping them would let Redo paste in work
       that never followed from what is now on the grid. */
    redoRef.current = [];
    setUndoN(h.length);
    setRedoN(0);
  };
  /* Take an entry back OFF the stack, for an action that turned out not to
     happen: a cancelled adjustment, or a stroke that touched no cell.  Leaving
     it there would cost the player a tap of Undo that visibly does nothing. */
  const unbank = (entry) => {
    const h = histRef.current;
    if (!entry || h[h.length - 1] !== entry) return;
    h.pop();
    setUndoN(h.length);
  };
  const undo = () => {
    const h = histRef.current;
    if (!h.length) return;
    const prev = h.pop();
    redoRef.current.push(snapshot(prev.id));
    if (redoRef.current.length > HIST_MAX) redoRef.current.shift();
    applySnap(prev);
    setUndoN(h.length);
    setRedoN(redoRef.current.length);
  };
  const redo = () => {
    const r = redoRef.current;
    if (!r.length) return;
    /* Straight onto the undo stack, WITHOUT pushHist -- that would wipe the
       rest of the redo stack and make a second Redo impossible. */
    const next = r.pop();
    const h = histRef.current;
    h.push(snapshot(next.id));
    if (h.length > HIST_MAX) h.shift();
    applySnap(next);
    setUndoN(h.length);
    setRedoN(r.length);
  };

  /* ── v2.3.1967: the three ways the op list changes ──
     None of them mutates.  Undo snapshots share these arrays and these op
     objects, so an in-place edit would quietly rewrite history as well as the
     drawing — which is the same class of bug as the flat string's, one level
     up. */
  const addOp = (op) => {
    /* Belt and braces: if a stroke somehow lands in the one render where the
       canvas has changed and the doc has not caught up yet (the body surface
       moves `spot` on pointer DOWN), take the target canvas's doc from the
       store rather than appending this op to the doc for a DIFFERENT canvas —
       which would write one skin region's whole drawing onto another.
       v2.3.1994: the id comes off the REF, which the region switch sets before
       the first op of a cross-canvas gesture is appended. */
    const id = artIdRef.current;
    const d = docRef.current.id === id ? docRef.current : { id, ...getDoc(id) };
    pushHist(d);
    const next = appendToDoc(d, op);
    const nd = { id, base: next.base, ops: next.ops };
    /* v2.3.1994: the ref moves NOW as well as at the next render.  A gesture
       calls addOp and then reads docRef in the same tick (the shape tools bank
       their pending state from it), and a ref that only caught up on render
       handed them the list without the op they had just made. */
    docRef.current = nd;
    setDoc(nd);
    return next.ops.length - 1;
  };
  const setOp = (i, next) => setDoc((d) => ({ ...d, ops: d.ops.map((o, k) => (k === i ? next : o)) }));
  const dropOp = (i) => setDoc((d) => ({ ...d, ops: d.ops.filter((o, k) => k !== i) }));

  /* ═══ v2.3.2444: PUTTING A READY-MADE DESIGN ON THE GRID ═══
     One op per colour on an empty base (designCatalog's designOps explains why
     that and not a flat base), banked as ONE undo entry -- pushHist snapshots
     the whole doc, so the count of ops it replaces never costs the player a
     second tap of Undo.
     It REPLACES rather than merging.  Merging sounds kinder and is not: the
     transparent cells of a design are most of it, so a merge would leave the
     old drawing showing through every gap and the result would be neither
     picture.  Replacing is what "choose a design" plainly means, and one tap
     of Undo puts the old drawing back.
     Anything held mid-gesture is dropped first: a pending shape and a
     selection both index into the op list that is about to be replaced, and
     carrying either across would point them at someone else's cells.

     ═══ v2.3.4167: IT ADDS NOW -- THE REPLACE ABOVE IS RETIRED ═══
     Owner: "I wasn't able to put two flames on the pants it would erase the
     previous one when I tried to add another one."  The reasoning above was
     about MERGING PIXELS into a flat drawing, and since v2.3.2455 a design is
     not pixels: it is one op with its own box, which the Select tool picks up,
     moves, resizes and re-layers on its own.  So a second design is simply
     another op on top of the list -- nothing under it is merged, erased or
     flattened, and each one stays separately selectable.  Still ONE undo entry
     (pushHist banks the whole doc), and Undo takes away just the new one.
     Whatever was held is PLACED first (left where it is) rather than dropped:
     it is the player's, and the new design goes on top of it.
     The append goes through appendToDoc, so the MAX_OPS collapse rule holds
     for designs as for every other op. */
  const applyDesign = (d) => {
    const id = artIdRef.current;
    /* v2.3.2445: no pieces means no ink, and writing that would put a blank
       op on the canvas rather than refuse.  The catalogue gate makes it
       unreachable today; the guard is here because the caller a share code or
       a "last design" restore would add is the one that could hand this an
       unvetted string.
       v2.3.4167: the v2.3.2445 "tapping the design already on the canvas is
       a no-op" guard is gone -- tapping Flame again is now exactly how you get
       a second flame. */
    const pieces = designOps(d.art);
    if (!pieces.length) { setShowDesigns(false); return; }
    const cur = docRef.current.id === id ? docRef.current : { id, ...getDoc(id) };
    /* ═══ v2.3.2455: IT LANDS IN YOUR HAND, NOT ON THE FLOOR ═══
       Owner: "after first placing the predesigns it's still selected (you can
       move it around) and also resize it with the corner grab handle."
       So it goes down as ONE design op covering the whole grid -- the same
       picture as v2.3.2442's colour-per-op version, and `designOps` above is
       still called first because its emptiness check is the guard that stops a
       blank design landing. */
    let op = { k: 'd', art: d.art, a: [0, 0, ART_W - 1, ART_H - 1] };
    /* v2.3.4167: the SAME design already lying exactly there (the second flame
       of the owner's report, before the first was moved) would land invisibly
       on top of it and read as "nothing happened".  It steps aside the way a
       Copy does, so the second one is plainly a second one. */
    const taken = (c) => cur.ops.some((o) => sameOp(o, c));
    if (taken(op)) op = copyOfOp(op, taken) || op;
    pushHist(cur);
    const next = appendToDoc(cur, op);
    const nd = { id, base: next.base, ops: next.ops };
    /* v2.3.2445: the reset effect clears BOTH of these together, and for the
       same reason it does: each one holds an INDEX into the op list.  A stroke
       still under a finger when the design lands would go on appending cells
       into whichever op it was collecting, and drop it on lift if it never
       registered a cell. */
    pendRef.current = null;
    strokeRef.current = null;
    setLiveIdx(-1);
    docRef.current = nd;
    setDoc(nd);
    /* Selected, with the same pend record a freshly dragged shape gets, so the
       handle, the ratio lock and Place/Cancel all mean what they already mean.
       `isNew` is true: Cancel on a design you just chose should take it away
       again, not put a previous version of it back.
       AND THE TOOL GOES TO SELECT.  The design is under your finger now, and
       the select tool is the one whose drag moves what is held -- landing armed
       with the pen would mean your first drag drew on the design instead of
       moving it.
       v2.3.4167: the selection is the NEW op -- the last one -- not index 0,
       which is now whatever was already on the canvas. */
    pendRef.current = { isNew: true, orig: null, ratio: ART_W / ART_H,
      hist: histRef.current[histRef.current.length - 1] };
    setTool('select');
    setSel(next.ops.length - 1);
    setBodyTick((t) => t + 1);
    setShowDesigns(false);
  };

  /* ═══ v2.3.4167: COPY WHAT YOU ARE HOLDING ═══
     Owner: "Also a copy button (for selected design) would be great".
     The held op is placed where it is, and a copy of it lands COPY_STEP cells
     away (artOps copyOfOp: the direction that keeps most of it on the grid,
     never on top of an identical one) at the TOP of the list, and becomes the
     selection -- so the next drag moves the copy, not the original, and the
     row under your thumb is the copy's.  One undo entry, banked like a new
     shape's, and `isNew`: Cancel takes the copy away again.
     Anything with a box copies -- a design, a shape, a letter.  A freehand
     stroke and a fill have no box to step aside with, so the button is not
     offered for them (`canCopy`). */
  const canCopy = (op) => !!(op && (op.k === 's' || op.k === 't' || op.k === 'd'));
  const copySel = () => {
    const i = selRef.current;
    const d = docRef.current;
    const op = i >= 0 ? d.ops[i] : null;
    if (!canCopy(op)) return;
    const c = copyOfOp(op, (x) => d.ops.some((o) => sameOp(o, x)));
    if (!c) return;
    pendRef.current = null;
    pushHist(d);
    const next = appendToDoc(d, c);
    const nd = { id: d.id, base: next.base, ops: next.ops };
    docRef.current = nd;
    setDoc(nd);
    const w = c.a ? Math.abs(c.a[2] - c.a[0]) + 1 : 1, h = c.a ? Math.abs(c.a[3] - c.a[1]) + 1 : 1;
    pendRef.current = { isNew: true, orig: null, ratio: w / h,
      hist: histRef.current[histRef.current.length - 1] };
    setSel(next.ops.length - 1);
    setBodyTick((t) => t + 1);
  };

  /* ═══ v2.3.4167: AND THROW AWAY THE ONE YOU ARE HOLDING ═══
     Once a canvas holds several designs, taking ONE of them off is the move
     you need, and nothing did it: Cancel removes a thing only while it is
     brand new, the eraser punches pixels through every layer under it, and the
     bin empties the whole canvas.  One undo entry; the rest of the list is
     untouched. */
  const deleteSel = () => {
    const i = selRef.current;
    const d = docRef.current;
    if (i < 0 || i >= d.ops.length) return;
    const p = pendRef.current;
    /* A pick-up that banked an entry for its own adjustments has already saved
       the doc as it was before them; reuse it rather than banking a second
       entry that Undo would step through with nothing visibly changing. */
    if (!(p && p.hist && histRef.current[histRef.current.length - 1] === p.hist)) pushHist(d);
    const nd = { ...d, ops: d.ops.filter((o, k) => k !== i) };
    pendRef.current = null;
    docRef.current = nd;
    setDoc(nd);
    setSel(-1);
    setBodyTick((t) => t + 1);
  };

  /* Persist as you draw: the character updates live behind the panel, which is
     the whole point of drawing on a character rather than in a vacuum.
     v2.3.1967: through saveDoc, which stores the op list AND the 256-character
     drawing it renders to — the drawing is still what every renderer, slot and
     wire path reads.  The `doc.id` guard is the fix for a real (if brief) bug:
     switching tabs renders once with the new artId and the previous canvas's
     doc still in state, and this effect used to write that stale drawing onto
     the canvas being opened before the reset effect's state landed. */
  React.useEffect(() => {
    if (doc.id !== artId) return;
    saveDoc(artId, doc.base, doc.ops, art);
  }, [artId, doc, art]);

  /* ── v2.3.1965: the body surface's two hooks ─────────────────────────────
     The surface shows all three skin canvases at once and `art` is only the one
     this panel has selected, so the other two come from the STORE.  `bodyTick`
     re-reads them after a stroke lands.
     v2.3.1967: the SELECTED one comes from the live doc instead.  The store is
     written by the effect above, which runs after this render, so reading it
     here showed the body surface a stroke-old picture of the canvas you were
     actually inking. */
  const liveArt = (id) => (id === artId ? art : getArt(id));
  const bodyArts = React.useMemo(() => ({
    tattoo: liveArt('tattoo'), tattooFace: liveArt('tattooFace'), tattooArm: liveArt('tattooArm'),
    /* v2.3.2150: the back canvases belong here too, and leaving them out was
       not cosmetic. The surface builds its per-region GRIDS from what it is
       given; with the Back switch on, `activeTarget` was a canvas this object
       had never heard of, so the composite pass bailed and the grids went
       stale -- every touch then reported a MISS and the stroke was dropped
       silently. The switch looked like it did nothing at all. */
    tattooBack: liveArt('tattooBack'), tattooHeadBack: liveArt('tattooHeadBack'),
    /* v2.3.2416: and the pants, for the same reason -- the surface builds its
       per-region grids from what it is handed, so a canvas missing from here
       is a canvas whose every touch reports a MISS and drops the stroke.
       v2.3.2428: both sides of them. */
    pants: liveArt('pants'), pantsBack: liveArt('pantsBack'),
    /* v2.3.2430: and the shirt's two sides, now that the print is made on the
       garment.  Same rule as every canvas above -- one missing from here is one
       whose every touch reports a MISS and drops the stroke. */
    shirtFront: liveArt('shirtFront'), shirtBack: liveArt('shirtBack'),
    /* liveArt reads only `art`/`artId` and the store; bodyTick is the store's
       own change signal.  (No react-hooks plugin in this repo's flat config —
       the deps are stated by hand and checked by hand.) */
  }), [bodyTick, art, artId]);
  /* ═══ v2.3.1994: THE BODY SURFACE MOVES THE CANVAS, THE PANEL DOES THE REST ═══
     The v2.3.1967 `inkFromBody` handover is gone with the surface's own pen.
     BodyInk no longer collects a stroke and hands over finished cells; it
     reports which cell of which skin canvas a pointer is on and forwards the
     raw events, so the panel's tool handlers — pen, line, box, circle, fill,
     letters, the hand — run on the body exactly as they run on the shirt.
     One implementation of each tool, which is what "the same as the shirt
     editor" has to mean if the two are not to drift.

     What is left for the panel to own is the one thing the surface CAN change
     under it: which canvas the gesture is on.  A finger that comes down on an
     arm has to move the whole editing context — doc, replayed cells, undo
     target — before the first op is appended, and synchronously, because the
     op is appended in this same tick.  Hence the three eager writes: React
     state alone is a render too late here, and the drawing would land on the
     canvas you were looking at a moment ago.

     The reset effect above knows to leave this alone; the undo entries carry
     their own canvas id (v2.3.1967), so a history that spans the chest and an
     arm puts each change back where it came from. */
  const bodyRegion = React.useCallback((tgt) => {
    if (!tgt || tgt === artIdRef.current) return;
    const d = { id: tgt, ...getDoc(tgt) };
    artIdRef.current = tgt;
    docRef.current = d;
    /* The hit test reads `paintedRef`, so it has to describe the canvas we
       just moved to — otherwise the hand tool would pick up an op by an index
       from the drawing we LEFT. */
    const out = [];
    paintedRef.current = { art: replay(d.base, d.ops, out), cells: out };
    pendRef.current = null;
    setDoc(d);
    setBodySpot(tgt);
    setSel(-1);
  }, []);

  /* v2.3.1967: where the drag handle sits for an op — the corner you dragged TO
     for a shape, the letter's own centre for a letter.  null for a freehand
     stroke or a fill: those have nothing to drag, so they get a selection
     outline and the layer buttons and no handle. */
  /* v2.3.1994: MEMOISED where it is handed to the body surface, and that is not
     tidiness.  It answers a fresh `[x, y]` every call, and BodyInk's blit —
     and therefore the effect that owns the composite loop — depends on it: an
     unmemoised handle would tear down and restart the composite on every
     render, which during a shape drag is every pointermove. */
  const handleCell = (op) => {
    if (!op) return null;
    if (op.k === 's') return [op.a[2], op.a[3]];
    /* v2.3.2427: a letter's handle is its box corner, like a shape's.  The
       legacy form (no box) keeps the centre it has always had, so a drawing
       made before this version still picks up where it always did. */
    if (op.k === 't') return op.a ? [op.a[2], op.a[3]] : [op.x, op.y];
    if (op.k === 'd') return [op.a[2], op.a[3]];   /* v2.3.2455 */
    return null;
  };
  /* ═══ v2.3.2463: THE HANDLE STAYS WHERE A FINGER CAN REACH IT ═══
     The corner above is the op's REAL far corner, and since v2.3.2463 a box may
     hang off the grid -- so that corner can be at cell 23 of a 16-cell grid,
     which is drawn nowhere and can be grabbed by nobody.  What is drawn and hit
     tested is therefore the corner PINNED ONTO THE GRID, and the difference
     between the two is carried through the drag as an offset (see `down`), so
     grabbing a pinned handle resizes from the real corner rather than snapping
     it to the edge first. */
  const handleAt = (op) => {
    const h = handleCell(op);
    if (!h) return null;
    return [Math.max(0, Math.min(ART_W - 1, h[0])), Math.max(0, Math.min(ART_H - 1, h[1]))];
  };
  /* ═══ v2.3.2427: HOW BIG A LETTER LANDS ═══
     Owner: "Letters need to default smaller on the pants they get cut off."
     The glyph is 5x7 and the canvas is 16x16, so a letter has always taken 44%
     of the height it is dropped into.  On the skin that is a chest piece and
     roughly what you want; on the TROUSERS the grid is stretched over a narrow,
     tapering region, so the outer columns of a 5-wide glyph land off the
     garment and are never painted -- "cut off", exactly as reported, with no
     size to reduce because a letter had no size.
     4x6 rather than 3x5: measured against the pants region, 3 columns loses the
     stem of an 'E' even with coverage sampling, and the point of shrinking it
     is that the letter still reads.  Anything can be resized from the handle
     afterwards, which is the real fix -- this is only where it starts. */
  /* v2.3.2463: a letter is still PLACED wholly on the grid -- deliberately.
     A box may leave the grid once you drag it (moveTo), but a tap near the edge
     meaning "put a letter half off the screen" is much more likely to be a tap
     near the edge, so this keeps yanking it inward and the drag is how you take
     it out. */
  const letterBox = (cx, cy) => {
    const isPants = artIdRef.current === 'pants' || artIdRef.current === 'pantsBack';
    const w = isPants ? 4 : LETTER_W, h = isPants ? 6 : LETTER_H;
    const x0 = Math.max(0, Math.min(ART_W - w, cx - (w >> 1)));
    const y0 = Math.max(0, Math.min(ART_H - h, cy - (h >> 1)));
    return [x0, y0, x0 + w - 1, y0 + h - 1];
  };
  const selHandle = React.useMemo(() => handleAt(selOp), [selOp]);   /* v2.3.1994; v2.3.2463 pinned */
  /* v2.3.2427: can the thing you are holding be RESIZED, as opposed to only
     moved or re-layered?  A shape always can; a letter can once it has a box.
     v2.3.2463: a function now, because the HANDLE GLYPH asks the same question
     -- two diagonal arrows on a handle that can only move the thing would be a
     lie about what the drag does (artHandle). */
  const canResize = (op) => !!(op && (op.k === 's' || op.k === 'd' || (op.k === 't' && op.a)));
  const selResizable = canResize(selOp);
  /* v2.3.2431: is the options row the ALPHABET right now?  True whenever the
     letter tool is chosen, held letter or not -- see the note on the row. */
  const onLetterStrip = tool === 'letter';

  /* v2.3.1941: `onPattern` is a DEPENDENCY, not decoration.  The grid canvas is
     unmounted on the pattern screen, so coming back to a drawing re-creates it
     blank -- and `art` has not changed, so nothing else here would repaint it. */
  React.useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const S = cv.width / ART_W;
    const checker = (x, y) => (((x + y) % 2) ? '#2b3640' : '#243039');
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < ART_H; y++) {
      for (let x = 0; x < ART_W; x++) {
        /* checkerboard under the art so transparent cells read as empty
           rather than as "black" — the palette contains a near-black. */
        ctx.fillStyle = checker(x, y);
        ctx.fillRect(x * S, y * S, S, S);
        const c = artColorAt(art, x, y);
        if (c) { ctx.fillStyle = c; ctx.fillRect(x * S, y * S, S, S); }
      }
    }
    /* v2.3.1948 drew the uncommitted shape as a separate overlay.  v2.3.1967
       does not need to: a shape being dragged is already an op in the list, so
       the loop above painted it — in its real colour, at its real layer, behind
       whatever is meant to be in front of it.  A preview that IS the drawing
       cannot disagree with the result.

       What is left to draw is the two things that are not part of the drawing:
       WHICH op is selected, and the handle that adjusts it. */
    const selCells = (sel >= 0 && sel < painted.cells.length) ? painted.cells[sel] : null;
    if (selCells && selCells.length) {
      /* An outline around the selection's own cells rather than a bounding box:
         a circle's box is mostly not the circle, and on a 16-cell grid a box
         drawn round one shape covers the three next to it.  Only the edges with
         no neighbour in the set are stroked, so the ring hugs the shape. */
      /* v2.3.2463: guarded, for the reason spelled out at BodyInk's twin of
         this loop -- an off-grid x aliases into the next row and blanks an edge
         that should be drawn. */
      const has = new Uint8Array(ART_W * ART_H);
      for (let i = 0; i < selCells.length; i++) {
        const hx = selCells[i][0], hy = selCells[i][1];
        if (hx >= 0 && hy >= 0 && hx < ART_W && hy < ART_H) has[hy * ART_W + hx] = 1;
      }
      ctx.save();
      ctx.lineWidth = Math.max(1.5, S * 0.11);
      ctx.strokeStyle = '#D8AA58';
      ctx.beginPath();
      for (let i = 0; i < selCells.length; i++) {
        const x = selCells[i][0], y = selCells[i][1];
        const px = x * S, py = y * S;
        if (y === 0 || !has[(y - 1) * ART_W + x]) { ctx.moveTo(px, py); ctx.lineTo(px + S, py); }
        if (y === ART_H - 1 || !has[(y + 1) * ART_W + x]) { ctx.moveTo(px, py + S); ctx.lineTo(px + S, py + S); }
        if (x === 0 || !has[y * ART_W + x - 1]) { ctx.moveTo(px, py); ctx.lineTo(px, py + S); }
        if (x === ART_W - 1 || !has[y * ART_W + x + 1]) { ctx.moveTo(px + S, py); ctx.lineTo(px + S, py + S); }
      }
      ctx.stroke();
      ctx.restore();
    }
    /* v2.3.1951: the resize handle, on the corner you dragged TO.  Drawn last
       so it is never hidden under the shape's own cells, and drawn as a ring
       rather than a blob so it does not read as part of the drawing.
       v2.3.1967: it sits on the selected OP now — the far corner of a shape, or
       a letter's own centre, since a letter has no size to drag and its handle
       moves it instead. */
    /* v2.3.2463: the pinned cell (handleAt), so a box dragged past the edge
       still shows its handle -- and the shared glyph, which now says what the
       drag does instead of only that something is there. */
    const hcell = handleAt(selOp);
    if (hcell) {
      const hx = (hcell[0] + 0.5) * S, hy = (hcell[1] + 0.5) * S;
      drawGrabHandle(ctx, hx, hy, HANDLE_R(S, 11), canResize(selOp));
    }
  }, [art, painted, onPattern, sel, selOp]);

  /* Which cell the pointer is over.  `clamp` pins a drag that has wandered off
     the grid to the nearest edge cell instead of dropping it: pointer capture
     keeps the events coming, and a shape whose corner you dragged past the edge
     should still have a corner. */
  const cellAt = (e, clamp) => {
    /* ── v2.3.1994: ONE QUESTION, TWO SURFACES ──
       Everything below this line works in cell space and does not care which
       glass the finger is on.  The flat grid answers it from its own bounding
       box; the body surface answers it by unprojecting the pointer through the
       composite's matrix onto the body sheet and asking the reported grid (see
       BodyInk).  Putting the fork HERE, in the one function every tool already
       calls, is what makes every tool work on the character without a second
       copy of any of them. */
    if (onBody) {
      const api = bodyApiRef.current;
      const c = api && api.cellAt(e, clamp);
      return c ? [c.gx, c.gy] : null;
    }
    const cv = cvRef.current;
    if (!cv) return null;
    const r = cv.getBoundingClientRect();
    let x = Math.floor(((e.clientX - r.left) / r.width) * ART_W);
    let y = Math.floor(((e.clientY - r.top) / r.height) * ART_H);
    /* v2.3.2463: 'extend' -- the cell the finger is on whether or not the grid
       reaches that far.  See the note on BodyInk's cellFor: a move needs a cell
       that keeps counting past the edge, and clamping is what made a drag stop
       following the finger there. */
    if (clamp === 'extend') {
      return [Math.max(-2 * ART_W, Math.min(3 * ART_W, x)),
        Math.max(-2 * ART_H, Math.min(3 * ART_H, y))];
    }
    if (clamp) {
      x = Math.max(0, Math.min(ART_W - 1, x));
      y = Math.max(0, Math.min(ART_H - 1, y));
      return [x, y];
    }
    return (x >= 0 && y >= 0 && x < ART_W && y < ART_H) ? [x, y] : null;
  };

  const paintPen = (e) => {
    const st = strokeRef.current;
    if (!st) return;
    const cell = cellAt(e, false);
    if (!cell) { prevCellRef.current = null; return; }
    const k = cell[0] + ',' + cell[1];
    if (k === lastRef.current) return;      /* same cell: nothing to redraw */
    /* v2.3.1948: JOIN UP THE SAMPLES.  A pointer event fires per frame at best,
       so a quick flick used to leave a dotted trail of the cells that happened
       to be sampled.  Bresenham between this sample and the last makes the pen
       draw the line your finger actually travelled. */
    const prev = prevCellRef.current;
    const path = (prev && (Math.abs(prev[0] - cell[0]) > 1 || Math.abs(prev[1] - cell[1]) > 1))
      ? lineCells(prev[0], prev[1], cell[0], cell[1])
      : [cell];
    lastRef.current = k;
    prevCellRef.current = cell;
    /* v2.3.1967: the cells go into the stroke's OWN op rather than into the
       string.  The op stores what the stroke FINISHED with — already widened by
       the brush and already mirrored — because the pen is the one tool with
       nothing left to adjust afterwards, and storing the result means a replay
       can never disagree with what appeared under the finger. */
    const cells = mirrorCells(expandCells(path, brush), mirror);   /* v2.3.2004: mirror stage back */
    const add = [];
    for (let i = 0; i < cells.length; i++) {
      const idx = cells[i][1] * ART_W + cells[i][0];
      if (st.seen.has(idx)) continue;       /* a drag re-crosses its own cells */
      st.seen.add(idx);
      add.push(idx);
    }
    if (!add.length) return;
    setDoc((d) => ({ ...d, ops: d.ops.map((o, i) => (i === st.idx ? { ...o, c: o.c.concat(add) } : o)) }));
  };

  /* ── v2.3.1967: selection ─────────────────────────────────────────────────
     Topmost first: the LAST op that painted the cell you tapped is the one on
     top of the pile there, which is the one you meant.  A box OUTLINE owns only
     its border cells, so a tap through the middle of one reaches whatever is
     behind it — which is right, because there is nothing of the box there. */
  const hitTest = (x, y) => {
    const cells = paintedRef.current.cells;
    for (let i = cells.length - 1; i >= 0; i--) {
      const list = cells[i];
      for (let k = 0; k < list.length; k++) {
        if (list[k][0] === x && list[k][1] === y) return i;
      }
    }
    return -1;
  };
  const selectOp = (i) => {
    if (i < 0) { pendRef.current = null; setSel(-1); return; }
    const op = docRef.current.ops[i];
    if (!op) return;
    /* A re-selected shape returns to EXACTLY the state a freshly drawn one is
       in — the same corner handle, the same Place/Cancel, the same ratio lock —
       so there is one way to adjust a shape and not two.  `orig` is what it
       looked like when it was picked up, which is what Cancel means here. */
    pendRef.current = {
      isNew: false,
      orig: op,
      hist: null,
      /* v2.3.2427: `op.a` rather than `op.k === 's'` -- a letter has a box now,
         and picking one up has to restore the proportions it was placed at or
         the ratio lock would square it up the first time you touched it. */
      ratio: op.a
        ? (Math.abs(op.a[2] - op.a[0]) + 1) / (Math.abs(op.a[3] - op.a[1]) + 1)
        : 1,
    };
    setSel(i);
  };
  /* Bank ONE undo entry per selection, on the first adjustment: picking a shape
     up and putting it down unchanged should not cost a tap of Undo. */
  const bankPend = () => {
    const p = pendRef.current;
    if (!p || p.hist) return;
    pushHist(docRef.current);
    p.hist = histRef.current[histRef.current.length - 1];
  };

  /* Finished with the selection.  Called by starting a new gesture, by Place,
     by switching tool, and by Done — anything that means "I am done with this
     one".  The op stays exactly where it is; there is nothing to commit any
     more, which is the whole difference v2.3.1967 makes. */
  const placePending = () => { pendRef.current = null; setSel(-1); };
  /* Cancel means "as it was".  For a shape you have just drawn, that is nothing
     at all, so it is removed; for one you picked up, it is the geometry it had
     when you picked it up.  Either way the undo entry banked for this selection
     comes back off the stack — the action did not happen. */
  const cancelPending = () => {
    const p = pendRef.current, i = selRef.current;
    if (p && i >= 0) {
      if (p.isNew) dropOp(i);
      else if (p.orig) setOp(i, p.orig);
      unbank(p.hist);
    }
    pendRef.current = null;
    setSel(-1);
  };

  /* Is this pointer on the handle?  Generous: the handle is drawn about
     two-thirds of a cell and a finger is a lot wider than that. */
  const onHandle = (e) => {
    const h = handleAt(selOpRef.current);   /* v2.3.2463: where it is DRAWN */
    if (!h) return false;
    /* v2.3.1994: the body surface knows where a cell landed on the glass after
       the zoom and the pan, so it is asked rather than second-guessed. */
    if (onBody) {
      const api = bodyApiRef.current;
      const c = api && api.cellCenter(artIdRef.current, h[0], h[1]);
      if (!c) return false;
      return Math.hypot(e.clientX - c.x, e.clientY - c.y) <= HANDLE_HIT(c.w, 26);
    }
    const cv = cvRef.current;
    if (!cv) return false;
    const r = cv.getBoundingClientRect();
    const cw = r.width / ART_W, ch = r.height / ART_H;
    const hx = r.left + (h[0] + 0.5) * cw, hy = r.top + (h[1] + 0.5) * ch;
    const dx = e.clientX - hx, dy = e.clientY - hy;
    return Math.hypot(dx, dy) <= HANDLE_HIT(cw, 26);
  };

  /* ── v2.3.1967: LAYERS ────────────────────────────────────────────────────
     Owner: "Also can you add an option to change layers?"  Moving an op in the
     list IS the layer change — everything after it in the list paints over it —
     so this is a splice, and the drawing re-renders from the new order.  The
     selection follows the op rather than the slot, so the readout above the
     buttons ("Layer 3 of 5") names where the thing you are holding ended up.

     `to` is 'front', 'back', or a signed step. */
  const moveSel = (to) => {
    const i = selRef.current;
    const d = docRef.current;
    if (i < 0 || i >= d.ops.length) return;
    const n = d.ops.length;
    const j = Math.max(0, Math.min(n - 1,
      to === 'front' ? n - 1 : to === 'back' ? 0 : i + to));
    if (j === i) return;
    pushHist(d);
    const ops = d.ops.slice();
    const moved = ops.splice(i, 1)[0];
    ops.splice(j, 0, moved);
    setDoc({ ...d, ops });
    setSel(j);
    /* The layer move is its own undo step and stands on its own: a later Cancel
       reverts the GEOMETRY it was picked up with, not the ordering. */
    if (pendRef.current) pendRef.current.hist = null;
  };

  /* ═══ v2.3.2427: PICK IT UP, THEN CHANGE ITS COLOUR ═══
     Owner: "You should be able to select something and recolor it. I wasn't
     able to do this from the pants editor on a letter."
     You could not, anywhere: the palette set `ink`, which is the colour the
     NEXT mark is made in, and nothing ever re-read a mark that was already
     down.  Every other property of a selected op could be changed -- its size,
     its position, its layer -- and the one you can see from across the room
     could not.
     One undo step per selection, banked the same way a resize is, so picking a
     letter up and trying three colours costs one tap of Undo rather than three.
     `i` is the whole change: the cells are re-derived from the op on every
     replay, so a colour swap is a one-field edit and the drawing follows. */
  const recolorSel = (idx) => {
    const i = selRef.current;
    const op = i >= 0 ? docRef.current.ops[i] : null;
    if (!op) return false;
    /* v2.3.4167: a design has no `i` -- it brings its own colours, and this
       used to set one that replay never read (a dead tap of Undo).  It swaps
       the design's main colour instead (artOps recolorDesign). */
    if (op.k === 'd') {
      const next = recolorDesign(op, idx);
      if (next === op) return false;
      bankPend();
      setOp(i, next);
      return true;
    }
    if (op.i === idx) return false;
    bankPend();
    setOp(i, { ...op, i: idx });
    return true;
  };

  /* v2.3.2431: change the GLYPH of the letter you are holding, the exact twin
     of recolorSel above.  Without it the alphabet is visible while a letter is
     held (which it must be, or you cannot spell) but tapping a key would only
     arm the next stamp, so the letter under your finger would be the one thing
     on screen the strip could not change. */
  const reletterSel = (ch) => {
    const i = selRef.current;
    const op = i >= 0 ? docRef.current.ops[i] : null;
    if (!op || op.k !== 't' || op.g === ch) return false;
    bankPend();
    setOp(i, { ...op, g: ch });
    return true;
  };

  /* Resize to a new far corner, honouring the ratio lock.  The lock keeps the
     aspect the shape was DRAWN at rather than forcing a square: a 2:1 oval
     stays a 2:1 oval at every size, which is what "proportions are consistent"
     means for a shape you made yourself. */
  const resizeTo = (cx, cy) => {
    const pend = pendRef.current;
    const i = selRef.current;
    if (!pend || i < 0) return;
    /* Read the op INSIDE the updater: two pointermoves can arrive between
       renders, and a shape resized from a render-old copy of itself snaps back
       a frame every time the finger moves fast. */
    setDoc((d) => {
      const op = d.ops[i];
      if (!op) return d;
      /* v2.3.2427: a letter WITH a box resizes exactly as a shape does -- it
         falls through to the shared code below.  Only the legacy form, which
         has no box to resize, keeps the v2.3.1967 behaviour where the handle
         moves it: there is nothing else its handle could do. */
      if (op.k === 't' && !op.a) {
        if (op.x === cx && op.y === cy) return d;
        return { ...d, ops: d.ops.map((o, k) => (k === i ? { ...o, x: cx, y: cy } : o)) };
      }
      if (op.k !== 's' && op.k !== 't' && op.k !== 'd') return d;   /* v2.3.2455: a design resizes like a shape */
      const x0 = op.a[0], y0 = op.a[1];
      let nx = cx, ny = cy;
      /* v2.3.2463: the corner this drag moves obeys the same two rules moveTo
         does -- inside the load gate's bounds, and leaving the box overlapping
         the grid.  The anchor may itself be off the grid now (a moved box keeps
         its near corner), and without the overlap half you can drag the far
         corner past it until the whole box is outside and the drawing is gone
         with nothing left to grab.  When the anchor IS on the grid the box
         overlaps whatever the far corner does, so these are no-ops there --
         which is every drawing anybody has made until now. */
      const fitCorner = (v, anchor, lo, hi, last) => {
        let n = Math.max(lo, Math.min(hi, v));
        if (anchor < 0) n = Math.max(0, n);
        else if (anchor > last) n = Math.min(last, n);
        return n;
      };
      if (lockRatio && pend.ratio > 0) {
        const sx = nx >= x0 ? 1 : -1, sy = ny >= y0 ? 1 : -1;
        const w = Math.abs(nx - x0) + 1, h = Math.abs(ny - y0) + 1;
        /* Follow whichever axis the finger moved further along, so the shape
           tracks the finger instead of fighting it. */
        const useW = w >= h * pend.ratio;
        const nw = useW ? w : Math.max(1, Math.round(h * pend.ratio));
        const nh = useW ? Math.max(1, Math.round(w / pend.ratio)) : h;
        nx = x0 + sx * (nw - 1);
        ny = y0 + sy * (nh - 1);
      }
      /* Applied to BOTH paths, locked ratio or not: the free path takes nx
         straight from the pointer, which the surface clamps to the grid, but
         the handle's grab offset (v2.3.2463) can carry it well past that. */
      nx = fitCorner(nx, x0, BOX_LO, BOX_HI_X, ART_W - 1);
      ny = fitCorner(ny, y0, BOX_LO, BOX_HI_Y, ART_H - 1);
      if (op.a[2] === nx && op.a[3] === ny) return d;
      /* ...and, as with a move, a resize that would leave nothing painted on
         the grid is not applied. */
      if (!opCells({ ...op, a: [x0, y0, nx, ny] }, '').length) return d;
      return { ...d, ops: d.ops.map((o, k) => (k === i ? { ...o, a: [x0, y0, nx, ny] } : o)) };
    });
  };

  /* ═══ v2.3.2463: IT MAY BE DRAGGED OFF THE EDGE ═══
     Owner: "the design is maximized to fit the area so when you go to move it
     nothing happens because it can't move outside the drawing area.  Can you
     make it so that any design can move away from the drawn area ... but just
     cut off the portion that's not on the drawable grid?"

     The old rule was "the box must stay wholly inside the grid", written when
     everything with a box was something you had just dragged out and therefore
     smaller than the grid.  A ready-made design is not: it lands covering all
     16x16, so `-bx0` and `ART_W - 1 - bx1` were both 0 and the clamp collapsed
     every drag to exactly no movement.  Not a stiff drag -- a dead one, which
     is what was reported.

     The rule is now an OVERLAP: at least KEEP_ON cells of the box stay on the
     grid, in each axis.  That is the invariant that actually matters, because
     it is the one that keeps the thing findable -- something dragged entirely
     off the grid would be invisible, unselectable once you tapped elsewhere,
     and still in the op list forever.  Everything outside the grid is simply
     clipped (artOps' clipCells), so what you see is what will print.

     KEEP_ON is 1 rather than something roomier on purpose: a maximised design
     is 16 wide, and any larger margin would take back the far end of exactly
     the travel the owner is asking for -- sliding it until only the far edge of
     the picture is over the garment is a legitimate thing to want. */
  const KEEP_ON = 1;
  /* A letter keeps its legacy anchor in step with its box: x/y is what the
     pre-v2.3.2427 form draws from, and leaving it behind would move the outline
     without moving the glyph on an older drawing. */
  const moveOp = (op, na) => (op.k === 't'
    ? { ...op, a: na, x: Math.min(na[0], na[2]), y: Math.min(na[1], na[3]) }
    : { ...op, a: na });
  const moveTo = (cx, cy) => {
    const mv = moveRef.current;
    const i = selRef.current;
    if (!mv || i < 0) return;
    bankPend();
    setDoc((d) => {
      const op = d.ops[i];
      if (!op || !Array.isArray(op.a)) return d;
      const b = mv.box;
      const bx0 = Math.min(b[0], b[2]), bx1 = Math.max(b[0], b[2]);
      const by0 = Math.min(b[1], b[3]), by1 = Math.max(b[1], b[3]);
      /* The furthest left the box may go still leaves KEEP_ON of its right-hand
         columns on the grid, and vice versa...
         ...AND every corner stays inside the bounds the LOAD GATE accepts.  Two
         rules, because they are two different things and they only coincide
         while the box is no wider than the grid: for a box wider than that the
         overlap rule alone would put a corner past BOX_HI, sanitizeOp would
         refuse the op on the next page load, and the drop rule would then throw
         away the whole canvas's op list -- the drawing surviving as flat pixels
         with every piece of it unselectable.  Silent, and three ordinary
         gestures away (drag off, grow it from the handle, drag again).
         Clamped as a TRANSLATION (one dx for both corners) rather than corner
         by corner, which would shear the box. */
      const dx = Math.max(
        Math.max(KEEP_ON - 1 - bx1, BOX_LO - bx0),
        Math.min(Math.min(ART_W - KEEP_ON - bx0, BOX_HI_X - bx1), cx - mv.from[0]));
      const dy = Math.max(
        Math.max(KEEP_ON - 1 - by1, BOX_LO - by0),
        Math.min(Math.min(ART_H - KEEP_ON - by0, BOX_HI_Y - by1), cy - mv.from[1]));
      const na = [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy];
      if (op.a[0] === na[0] && op.a[1] === na[1] && op.a[2] === na[2] && op.a[3] === na[3]) return d;
      /* ...and it must still PAINT something.  KEEP_ON keeps a cell of the BOX
         on the grid, which is not the same as keeping any INK there: a design
         is mostly transparent, so the one overlapping cell is very likely
         empty, and an op painting nothing has no cells -- no outline, nothing
         for the hit test to find, nothing on screen but the handle.  Refusing
         the move is the cheap half of the fix; the other half is that a press
         inside the held BOX still grabs it (BodyInk's heldBox branch), so even
         a nearly-empty overlap stays in your hand. */
      if (!opCells(moveOp(op, na), '').length) return d;
      return { ...d, ops: d.ops.map((o, k) => (k === i ? moveOp(op, na) : o)) };
    });
  };

  const down = (e, info) => {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
    /* v2.3.1951: the handle wins over everything — it is the only thing on the
       grid that is not a drawing gesture.
       v2.3.1994: on the body surface the answer arrives WITH the event.  The
       surface has to know whether this is a handle drag before it decides
       anything, because a handle that happens to sit over an arm must not
       re-target the canvas the shape lives on — so it asks once and tells us,
       rather than both of us testing the same circle and disagreeing. */
    if (info ? info.handle : onHandle(e)) {
      bankPend();
      /* v2.3.2463: carry the gap between where the handle is DRAWN and where
         the box's corner really is.  They differ only once a box has been
         dragged past the edge -- the glyph is pinned onto the grid so a finger
         can still reach it (handleAt) while the corner it controls sits
         outside.  Without this offset the first pointermove would slam the
         corner to wherever the finger happened to be, shrinking the drawing by
         however far off the grid it was hanging. */
      const hOp = selOpRef.current;
      const real = handleCell(hOp), shown = handleAt(hOp);
      dragHandleRef.current = (real && shown)
        ? { ox: real[0] - shown[0], oy: real[1] - shown[1] }
        : { ox: 0, oy: 0 };
      paintingRef.current = true;
      lastRef.current = '';
      return;
    }
    /* v2.3.1967: the hand tool picks up what is already there instead of
       putting anything down.  A tap on nothing clears the selection, which is
       the only way to say "never mind" without moving something. */
    if (tdef.drag === 'pick') {
      /* v2.3.2460: a press meant to pick a held piece up can land outside the
         grid -- that is the whole point of the change in BodyInk's `down` --
         and the plain unclamped read answers "nowhere" for exactly those
         presses, so the drag would have nothing to measure from.  It was
         clamped for those, which put the origin at the nearest EDGE cell
         rather than under the finger.
         v2.3.2463: 'extend' instead, for every press on this tool.  It answers
         the cell the finger is really on, so the move's origin and its samples
         are measured in the same space and the box travels exactly as far as
         the hand does.  Nothing else changes: a press that lands on nothing
         still finds no op (hitTest only matches painted cells, and nothing is
         painted off the grid), which is still "never mind". */
      const c = cellAt(e, 'extend');
      /* ═══ v2.3.2455: YOU GRAB WHAT YOU ARE HOLDING BY ITS BOX ═══
         A design is mostly transparent -- that is what makes it a design and
         not a rectangle -- so hit-testing its INK would mean the only way to
         pick a skull up is to land on one of its lines.  Anything already held
         is therefore grabbed anywhere inside its box, which is the rule every
         editor uses and the one the selection outline already draws.  Nothing
         held: the tap picks up whatever ink is under it, exactly as before. */
      const cur = selRef.current;
      const held = cur >= 0 ? docRef.current.ops[cur] : null;
      /* v2.3.2460: the surface can say this press missed every region while
         the panel was holding something (BodyInk's `down`).  There is no box
         test to make in that case -- the point is not on the grid at all --
         and the answer must not be "you tapped nothing, so let go": that is
         the deselect that made the owner's drag do nothing.  A held grab is a
         grab. */
      const offGrid = !!(info && info.held && held && Array.isArray(held.a));
      const inHeld = offGrid || !!(c && held && Array.isArray(held.a)
        && c[0] >= Math.min(held.a[0], held.a[2]) && c[0] <= Math.max(held.a[0], held.a[2])
        && c[1] >= Math.min(held.a[1], held.a[3]) && c[1] <= Math.max(held.a[1], held.a[3]));
      const idx = inHeld ? cur : (c ? hitTest(c[0], c[1]) : -1);
      if (!inHeld) selectOp(idx);
      /* ...and a drag from there moves it.  Only ops with a box: a freehand
         stroke stores the cells it finished with and a fill floods against the
         grid beneath it, so neither has a rectangle that could be translated
         without re-deriving the whole op. */
      if (idx >= 0 && c) {
        const op = docRef.current.ops[idx];
        if (op && Array.isArray(op.a)) {
          moveRef.current = { idx, from: c, box: op.a.slice() };
          paintingRef.current = true;
          lastRef.current = '';
        }
      }
      return;
    }
    /* Anywhere else means "done with that one". */
    if (selRef.current >= 0) placePending();
    if (tdef.drag === 'once') {
      /* Fill and Letters are a TAP, not a drag: they commit where you touch.
         A fill is stored as an op like everything else, and it is re-run in
         sequence on every replay rather than resolved once — it floods against
         the grid AS IT WAS at that point in the list, so re-ordering the ops
         above it genuinely changes what it fills. */
      const c = cellAt(e, false);
      if (!c) return;
      if (tool === 'fill') {
        setLiveIdx(addOp({ k: 'f', x: c[0], y: c[1], i: ink, m: mirror ? 1 : 0 }));   /* v2.3.2004 */
        return;
      }
      /* ═══ v2.3.2427: A PLACED LETTER STAYS IN YOUR HAND ═══
         Owner: "The letters aren't working correctly (not pasting onto the
         character and not scaling/resizing)."  It WAS pasting -- measured, 16
         cells landed in the store on the first tap -- and then it was let go
         of, immediately, because this branch never selected what it had just
         made.  So there was no handle to drag, no Place/Cancel, and no way to
         move it a cell over: the whole adjustment vocabulary the shapes have,
         missing on the one tool where you cannot preview the result before you
         commit it.
         It is set up exactly as a dragged shape is (see `drag === 'shape'`
         below) -- same pend record, same selection, same handle -- so a letter
         and a box are now adjusted with one gesture rather than two rules. */
      const box = letterBox(c[0], c[1]);
      const li = addOp({ k: 't', g: letter, x: c[0], y: c[1], a: box, i: ink, m: mirror ? 1 : 0 });
      setLiveIdx(li);
      pendRef.current = { isNew: true, orig: null,
        ratio: (Math.abs(box[2] - box[0]) + 1) / (Math.abs(box[3] - box[1]) + 1),
        hist: histRef.current[histRef.current.length - 1] };
      setSel(li);
      return;
    }
    paintingRef.current = true;
    lastRef.current = '';
    prevCellRef.current = null;
    if (tdef.drag === 'shape') {
      /* A drag is ONE undoable action, and `addOp` banks the drawing before the
         shape joins it.  The shape is a real op from the first frame — which is
         why there is no draft overlay any more: what you are dragging out IS
         the drawing, at its own layer. */
      const c = cellAt(e, true);
      /* v2.3.1994: the body surface can answer "nowhere" — before the first
         composite has reported its grids there is no cell under anything. */
      if (!c) { paintingRef.current = false; return; }
      anchorRef.current = c;
      const i = addOp({ k: 's', t: tool, a: [c[0], c[1], c[0], c[1]], i: ink, b: brush, m: mirror ? 1 : 0 });   /* v2.3.2004 */
      setLiveIdx(i);
      pendRef.current = { isNew: true, orig: null, ratio: 1, hist: histRef.current[histRef.current.length - 1] };
      setSel(i);
      return;
    }
    const idx = addOp({ k: 'c', c: [], i: ink });
    strokeRef.current = { idx, seen: new Set(), hist: histRef.current[histRef.current.length - 1] };
    setLiveIdx(idx);
    paintPen(e);
  };
  const move = (e) => {
    if (!paintingRef.current) return;
    /* v2.3.2455: carrying something takes precedence over every drawing
       gesture, exactly as the handle does -- the select tool paints nothing. */
    if (moveRef.current) {
      const c = cellAt(e, 'extend');   /* v2.3.2463: past the edge, too */
      if (!c) return;
      const k = c[0] + ',' + c[1];
      if (k === lastRef.current) return;
      lastRef.current = k;
      moveTo(c[0], c[1]);
      return;
    }
    if (dragHandleRef.current) {
      const c = cellAt(e, true);
      if (!c) return;
      /* v2.3.2463: +the grab offset, so the corner follows the finger instead
         of jumping to it when the handle was pinned onto the grid edge. */
      const off = dragHandleRef.current;
      const tx = c[0] + (off.ox || 0), ty = c[1] + (off.oy || 0);
      const k = tx + ',' + ty;
      if (k === lastRef.current) return;
      lastRef.current = k;
      resizeTo(tx, ty);
      return;
    }
    if (tdef.drag === 'shape') {
      const a = anchorRef.current;
      const i = selRef.current;
      if (!a || i < 0) return;
      const c = cellAt(e, true);
      if (!c) return;
      const k = c[0] + ',' + c[1];
      if (k === lastRef.current) return;
      lastRef.current = k;
      setDoc((d) => {
        const op = d.ops[i];
        if (!op || op.k !== 's') return d;
        return { ...d, ops: d.ops.map((o, n) => (n === i ? { ...o, a: [a[0], a[1], c[0], c[1]] } : o)) };
      });
      return;
    }
    paintPen(e);
  };
  const up = () => {
    /* v2.3.1994: the gesture is over, so the fast overlay the body surface
       paints ahead of the composite has nothing left to be ahead of. */
    setLiveIdx(-1);
    /* v2.3.2455: still selected after a move, for the same reason a resize
       leaves it selected -- you are usually placing, then nudging, then
       sizing, and dropping the selection between those would cost a re-tap
       each time. */
    if (moveRef.current) {
      moveRef.current = null;
      paintingRef.current = false;
      lastRef.current = '';
      return;
    }
    if (dragHandleRef.current) {
      /* Still selected — the whole point is that you can keep adjusting it. */
      dragHandleRef.current = false;
      paintingRef.current = false;
      lastRef.current = '';
      return;
    }
    if (paintingRef.current && tdef.drag === 'shape') {
      /* v2.3.1951: a shape does not land on release.  It stays selected, with
         its handle, until you place it.  Only the ASPECT is settled here —
         remembered from the anchor and the last cell rather than read back out
         of the doc, because the last move's state may not have flushed yet. */
      const a = anchorRef.current;
      if (a && pendRef.current) {
        const c = lastRef.current ? lastRef.current.split(',').map(Number) : [a[0], a[1]];
        const w = Math.abs(c[0] - a[0]) + 1, h = Math.abs(c[1] - a[1]) + 1;
        pendRef.current.ratio = w / h;
      }
    } else if (strokeRef.current) {
      /* A stroke that touched no cell at all (a press that started off the
         grid) leaves an empty op and a dead undo step behind it. */
      const st = strokeRef.current;
      if (!st.seen.size) { dropOp(st.idx); unbank(st.hist); }
      strokeRef.current = null;
    }
    paintingRef.current = false;
    anchorRef.current = null;
    lastRef.current = '';
    prevCellRef.current = null;
  };

  const size = ART_W * CELL_PX;
  return (
    <div className="bt-modal-scrim" role="dialog"
      /* v2.3.1944: shoes cannot be drawn on, so "Draw your shoes" was wrong for
         a screen reader as well as for the eye. */
      aria-label={say(SAY, canDraw ? 'paint.drawYour' : 'paint.patternYour', { what: cfg.label })}
      style={{ position: 'fixed', inset: 0, background: 'rgba(6,10,14,.72)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60 }}>
      {/* v2.3.1947: padding and gap live in the stylesheet, not here -- a short
          viewport (iPhone landscape) has to tighten them, and a media query
          cannot reach an inline style.
          v2.3.1948: and the panel is a GRID now, not a column.  The tool row,
          the tool-options row and the palette do not fit under the grid on a
          390px-tall phone held sideways, but that phone has 844px of WIDTH
          going spare -- so on a short, wide viewport the same DOM re-flows into
          three columns (preview | drawing | controls) via grid-template-areas.
          Regrouping like that is exactly what named areas are for; the
          alternative was a second copy of the markup. */}
      <div className="bt-paint"
        style={{ background: 'var(--ui-panel, #16202a)', border: '1px solid rgba(229,237,233,.26)',
          borderRadius: 12, maxHeight: '96vh', maxWidth: '98vw', overflow: 'auto' }}>

        {/* ═══ v2.3.2414: THE HEAD IS ONE GRID CELL, NOT TWO SIBLINGS ═══
            The tabs and the front/back switch are one block of "which screen,
            which way round", and until now only the tabs had a `grid-area`.
            .bt-paint is a GRID, so a child with no area auto-places into an
            IMPLICIT row after every named one -- measured at 390x664, the
            switch rendered at offsetTop 708 in a 738px content box: below the
            tool rows, below the palette, below DONE, and entirely below the
            panel's own 635px fold.  The control the owner asked for by name
            ("I don't see a menu option that toggles tattooing the back") was
            reachable only by discovering that the panel scrolls.
            Its own comment three lines down has always said it "sits under the
            tabs"; this is the markup finally doing that.  A wrapper rather than
            a fifth grid row because an empty declared row still costs its gaps
            on the three screens that have no switch (the v2.3.1950 finding),
            and because the two really are one control group.
            It also takes 36px + a 10px gap out of the panel, which is the whole
            of the landscape overflow. */}
        <div className="bt-paint-head">
        {/* ═══ v2.3.2416: WHICH EDITOR AM I IN ═══
            Owner: "Once in the editors find room to make a title label
            somewhere so users know what editor they're in."
            The panel had no heading at all: you arrived from a card, and once
            the card was behind the scrim the only clue was the shape of the
            thing in the preview.  A shirt print and a chest tattoo are the same
            16x16 grid beside the same palette.
            It goes in the head cell with the tabs rather than in a bar of its
            own -- "find room" is the ask, and a row costs 30px on a phone that
            is already tight -- so it is one line above the mode strip, in the
            same cell, and adds only its own text height. */}
        <h2 className="bt-paint-title">{cfg.title || say(SAY, 'paint.titleFallback')}</h2>
        {/* v2.3.2503: two entries at most, and never a canvas -- see MODES. The
            four-tab sizing this block used to carry went with the tattoo
            screen's body/face pair, which is the zone picker's job now. */}
        {MODES && (
          <div className="bt-paint-tabs" style={{ display: 'flex', gap: 6 }}>
            {MODES.map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)}
                className={'bt-cc-tab' + (mode === m ? ' bt-cc-tab--on' : '')}
                style={{ flex: 1, minHeight: 34, textTransform: 'capitalize' }}>
                <span className="bt-cc-tab-label">{say(SAY, m === 'pattern' ? 'paint.modePattern' : 'paint.modeDrawing')}</span>
              </button>
            ))}
          </div>
        )}
        </div>

        {/* v2.3.1947: the character wearing what you are making.
            v2.3.2503: ...and the thing you choose a canvas WITH. The front/back
            switch that used to sit up in the head cell is the flip button under
            the figure now, and the tattoo screen's mode strip is the two frames
            over him -- see ZONES. */}
        <div className="bt-paint-side">
          {zones.length ? (
            <ZonePicker zones={zones} boxes={zoneBoxes} activeKey={activeZone} side={side}
              onPick={pickZone} onFlip={() => setInkBack((v) => !v)}
              label={say(SAY, 'paint.zoneLabel', { side: sideWord, zone: activeZoneName })} hint={say(SAY, 'paint.zoneHint')}>
              <WornPreview look={look} target={spot} side={side} art={art} pat={pat}
                focus={ZONE_FOCUS[target]} onZones={setZoneBoxes} />
            </ZonePicker>
          ) : (
            <WornPreview look={look} target={spot} side={side} art={art} pat={pat} />
          )}
        </div>
        <div className="bt-paint-note">
          {onPattern ? say(SAY, 'paint.patternNote') : scfg.note}
          {/* v2.3.1950 (owner: "Copy front -> back for shirts.  One tap,
              obvious want.").  It sits under the caption rather than in the
              button row: that row is Undo/Redo/Clear/Done, and this is a
              once-per-design action, not one you reach for mid-stroke.  The
              copy is banked for undo like any other change, so a mis-tap does
              not cost you the side it overwrote -- and it SAYS it copied,
              because the thing it changes is the side you are not looking at. */}
          {isShirt && !onPattern && (
            <button type="button" className="bt-paint-copy"
              title={say(SAY, side === 'front' ? 'paint.copyToBackTip' : 'paint.copyToFrontTip')}
              onClick={() => {
                const from = side === 'front' ? 'shirtFront' : 'shirtBack';
                const to = side === 'front' ? 'shirtBack' : 'shirtFront';
                /* v2.3.1967: the OTHER side's whole doc, tagged with its id, so
                   Undo puts the back back rather than pasting it over the front
                   (which is what banking a bare string did).  And the copy
                   carries the op list, so the other side arrives with its
                   shapes still separable instead of as a flat print. */
                pushHist(snapshot(to));
                copyDoc(from, to);
                setCopied(true);
              }}>
              {copied ? say(SAY, 'paint.copied') : say(SAY, side === 'front' ? 'paint.copyToBack' : 'paint.copyToFront')}
            </button>
          )}
          {/* v2.3.2444 (owner: "a catalog of pre done designs to choose from").
              Here rather than in the button row for the reason the copy button
              gives just above: that row is Undo/Redo/Clear/Done, and picking a
              ready-made design is a once-per-design action, not one you reach
              for mid-stroke.  Not on the pattern screen -- a pattern tiles the
              whole garment and has no 16x16 grid for a design to land on. */}
          {canDraw && !onPattern && (
            <button type="button" className="bt-paint-copy"
              title={say(SAY, 'paint.designsTip', { what: inkLabel })}
              onClick={() => setShowDesigns(true)}>
              {say(SAY, 'paint.designs')}
            </button>
          )}
        </div>

        <div className="bt-paint-main">
          {onPattern ? (
            /* v2.3.1941: the pattern screen — a tile, then a colour for it.
               v2.3.1947: shoes offer five choices, not ten (only four tiles
               survive at boot size), and five in a 5-wide grid is one thin row
               against a two-row preview column.  Three wide gives them two
               rows, a bigger thumb target, and a balanced panel. */
            <div style={{ display: 'grid', gap: 6,
              gridTemplateColumns: 'repeat(' + (patternsFor(cfg.pattern).length + 1 <= 6 ? 3 : 5) + ', 1fr)' }}>
              <PatternSwatch tile={null} color={null} on={!patId} onPick={() => pickTile('')} />
              {patternsFor(cfg.pattern).map((t) => (
                <PatternSwatch key={t.id} tile={t} color={ART_PALETTE[patColor]}
                  on={patId === t.id} onPick={() => pickTile(t.id)} />
              ))}
            </div>
          ) : onBody ? (
            /* v2.3.1965: the character IS the canvas — see BodyInk.jsx.
               v2.3.1994: and the panel drives every tool on it.  The surface
               reports cells and forwards pointers; the three overlays are the
               same things the flat grid draws on itself (what is selected,
               where its handle is, and the ink that has not been baked yet). */
            <BodyInk look={look} arts={bodyArts} ink={ink}
              region={isShirt ? 'shirt' : (isPants ? 'pants' : (mode === 'face' ? 'face' : 'tattoo'))}
              apiRef={bodyApiRef} activeTarget={artId}
              /* v2.3.2422: the big canvas faces the side being inked, exactly as
                 the little worn preview beside it has since v2.3.2150.  Owner:
                 "the back button does not make the large canvas rotate to the
                 back."  It is `side` rather than `inkBack` so the two panes can
                 never disagree about which way round the character is -- they
                 read one value.  (`side` is 'front' on the pants screen, which
                 has no switch, so nothing there changes.) */
              dir={side === 'back' ? 'north' : 'south'}
              /* v2.3.2430: `side`, not `inkBack`.  The tattoo and pants screens
                 reach their far side through the Front/Back switch and the SHIRT
                 reaches its own through the mode strip (v2.3.1939), and `side`
                 is where those two already agree -- so the surface is told
                 which way round the character is, once, by the value both
                 controls resolve to. */
              backSide={side === 'back'}
              onRegion={bodyRegion} onDown={down} onMove={move} onUp={up}
              overlayCells={(liveIdx >= 0 && liveIdx < painted.cells.length) ? painted.cells[liveIdx] : null}
              selCells={(sel >= 0 && sel < painted.cells.length) ? painted.cells[sel] : null}
              handleCell={selHandle}
              handleResize={selResizable}   /* v2.3.2463 */
              /* v2.3.2460: what is in the panel's hand, so a press that lands
                 off the grid can still grab it (see BodyInk's `down`).  Only
                 ops with a BOX -- those are the ones a drag can translate. */
              heldTarget={(selOp && Array.isArray(selOp.a)) ? artId : null}
              heldBox={(selOp && Array.isArray(selOp.a)) ? selOp.a : null}   /* v2.3.2463 */ />
          ) : (
            /* v2.3.1967: a class, so a headless scenario can aim at the flat
               grid without guessing which canvas in the panel it is (the panel
               holds a worn preview and, on the body tab, the figure).
               ═══ v2.3.2430: NOTHING ROUTES HERE ANY MORE ═══
               The shirt was the last target that drew on a flat 16x16 grid and
               it moved onto the garment in this version, so every drawable
               target is now a body target and this branch has no way to be
               reached.  It is left standing rather than deleted, and that is a
               judgement call worth stating rather than hiding: it is the `else`
               of a two-branch ternary, it costs nothing to keep, and the next
               drawable surface that CANNOT report a region on the figure -- a
               garment with no sprite, an accessory drawn as a separate layer --
               needs exactly this.  Flagged for the owner rather than removed
               quietly; if drawing on the character is the answer everywhere,
               this and its paint effect above are a clean deletion. */
            <canvas ref={cvRef} width={size} height={size} className="bt-paint-grid"
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              style={{ width: '100%', aspectRatio: '1 / 1',
                imageRendering: 'pixelated', touchAction: 'none', cursor: 'crosshair',
                borderRadius: 8, border: '1px solid rgba(229,237,233,.28)', display: 'block' }} />
          )}
        </div>

        {/* v2.3.1948: a wrapper that is `display:contents` in the stacked layout —
            so these four take their own grid areas — and a real flex column in
            the three-column one.  Without it the controls share ROWS with the
            preview beside them, and the preview is 140px tall against a 44px
            tool row, so each control got stranded at the top of an oversized
            row with a gap under it. */}
        <div className="bt-paint-ctl">
        {/* ═══ v2.3.1994: THE SAME SEVEN TOOLS, ON EVERY SCREEN ═══
            Owner: "Oh I see the shirt editor is where the more complex editor
            is.  Make the skin tattoo editor be the same as that."

            v2.3.1965 hid this row on the body, reasoning that "rect/ellipse/
            line are dragged out in cell space, and on a zoomed limb the drag
            you make with your finger is a path across skin, not a box in a
            16x16".  That is simply not true, and the surface proves it: a body
            drag resolves to a cell at both ends exactly as a grid drag does
            (BodyInk reports the cell; `cellAt` forks on the surface and
            nothing below it knows the difference), so a box dragged on the
            chest is a box.  What was actually missing was the plumbing, and
            the reasoning grew up to justify its absence — which is how the
            owner ended up with a tattoo editor that had lost the fill, the
            letters, the shapes, the hand and the layer row he had asked for on
            the shirt.  THIS is the gate that mattered; the four below are the
            same gate wearing different clothes. */}
        {!onPattern && (
          <div className="bt-paint-tools">
            {TOOLS.map((t) => (
              <button key={t.id} type="button"
                onClick={() => {
                  /* v2.3.1951: a pending shape belongs to you -- reaching for
                     another tool places it rather than binning it. */
                  if (selRef.current >= 0) placePending();
                  setTool(t.id);
                }}
                className={'bt-paint-tool' + (tool === t.id ? ' bt-paint-tool--on' : '')}
                aria-pressed={tool === t.id} title={TOOL_HINT[t.id] ? TOOL_HINT[t.id]() : undefined}>
                <ToolIcon id={t.id} />
                <span className="bt-paint-tool-label">{t.name}</span>
              </button>
            ))}
          </div>
        )}

        {!onPattern && (
          /* ── the tool's own options ──
             One row that belongs to whichever tool is selected, rather than a
             row per tool: brush width for the four that draw a stroke, the
             alphabet for the one that stamps a letter.  Fill has no options, so
             the widths ghost the way the designer button on the creator does —
             the row keeps its height either way, so nothing below it jumps when
             you change tool. */
          <div className="bt-paint-opts">
            {/* ═══ v2.3.2431: A HELD LETTER KEEPS ITS ALPHABET ═══
                v2.3.2427 made a placed letter STAY selected, which is what gave
                it a handle to resize by -- and took the A-Z strip off the screen
                in the same stroke, because this row belongs to the selection the
                moment there is one.  So spelling "BRO" was: tap B, B lands and
                the alphabet vanishes, tap again for R and you get a second B,
                because there was no longer any way to say R.  One fix for one
                regression: while the LETTER tool is active the row stays the
                alphabet, and tapping a letter with one held re-stamps the held
                one rather than arming the next -- the same rule the palette
                follows for colour (recolorSel).  Place and Cancel are not lost:
                starting the next gesture places, and Undo takes it back. */}
            {(selOp && !onLetterStrip) ? (   /* v2.3.1994: a shape picked up on the body adjusts the same way */
              /* v2.3.1951: while a shape is pending the row belongs to IT.
                 Contextual rather than three more permanent buttons: the row
                 already swaps for the letter tool, the controls only mean
                 anything while there is a shape to adjust, and appearing
                 exactly when you make one is how you find out they exist.
                 v2.3.1967: the same row serves anything you PICK UP with the
                 hand now, so the column count follows what was picked: a box
                 can be resized, a letter can only be moved, and a brush stroke
                 or a fill can only be re-layered (the row under this one) — so
                 those get one wide Done rather than a Cancel with nothing to
                 cancel. */
              <div className="bt-paint-opts-main bt-paint-shapeops"
                /* v2.3.2427: a letter with a box is resizable, so it takes the
                   same three controls a shape does.  `selResizable` rather than
                   a key test, because the legacy letter form is NOT resizable
                   and would otherwise be offered a lock over a handle that only
                   moves it. */
                /* v2.3.4167: plus one column for Copy, on anything that copies.
                   minmax(0, 1fr) so a label wraps rather than pushing its
                   track wider; the row asks the panel for no width of its own
                   (.bt-paint-opts-main width:0 -- the reason is there), so
                   picking something up never resizes the panel. */
                style={{ gridTemplateColumns: 'repeat(' + ((selResizable ? 3 : selOp.k === 't' ? 2 : 1) + (canCopy(selOp) ? 1 : 0)) + ', minmax(0, 1fr))' }}>
                {selResizable && (
                  <button type="button" onClick={() => setLockRatio((v) => !v)}
                    aria-pressed={lockRatio}
                    className={'bt-paint-size' + (lockRatio ? ' bt-paint-size--on' : '')}
                    title={say(SAY, lockRatio ? 'paint.keepShapeTip' : 'paint.freeSizeTip')}>
                    <span className="bt-paint-tool-label">
                      {say(SAY, lockRatio ? 'paint.keepShape' : 'paint.freeSize')}
                    </span>
                  </button>
                )}
                {/* ═══ v2.3.4167: COPY (owner: "a copy button (for selected
                    design) would be great") ═══
                    Beside Place rather than in the layer row: it is a thing
                    you do to what you are holding, and it hands you the copy
                    to hold, so it belongs with the controls that appear
                    exactly when you are holding something.  copySel says
                    where the copy lands and why. */}
                {canCopy(selOp) && (
                  <button type="button" onClick={copySel} className="bt-paint-size"
                    data-paint-copy="1"
                    title={say(SAY, 'paint.copyTip')}>
                    <span className="bt-paint-tool-label">{say(SAY, 'paint.copy')}</span>
                  </button>
                )}
                <button type="button" onClick={placePending}
                  className="bt-paint-size bt-paint-size--on"
                  title={say(SAY, 'paint.placeTip')}>
                  <span className="bt-paint-tool-label">
                    {say(SAY, (selOp.k === 's' || selOp.k === 't' || selOp.k === 'd') ? 'paint.place' : 'paint.done')}
                  </span>
                </button>
                {(selOp.k === 's' || selOp.k === 't' || selOp.k === 'd') && (   /* v2.3.2455 */
                  <button type="button" onClick={cancelPending} className="bt-paint-size"
                    title={(pendRef.current && pendRef.current.isNew)
                      ? say(SAY, 'paint.cancelNewTip') : say(SAY, 'paint.cancelTip')}>
                    <span className="bt-paint-tool-label">{say(SAY, 'paint.cancel')}</span>
                  </button>
                )}
              </div>
            ) : onLetterStrip ? (   /* v2.3.1994 (owner: "Add the letters back") */
              <div className="bt-paint-letters" ref={stripRef}>
                {LETTERS.map((ch) => (
                  <button key={ch} type="button" onClick={() => { reletterSel(ch); setLetter(ch); }}
                    data-on={letter === ch ? '1' : undefined}
                    className={'bt-paint-letter' + (letter === ch ? ' bt-paint-letter--on' : '')}
                    aria-pressed={letter === ch} aria-label={say(SAY, 'paint.letterAria', { ch })}>{ch}</button>
                ))}
              </div>
            ) : (
              /* v2.3.1994: one rule on both surfaces -- the width belongs to the
                 tools that draw a stroke, and ghosts for Fill, Letters and the
                 hand.  The body used to force all three live because the only
                 tool it had WAS a brush. */
              <div className="bt-paint-opts-main">
                {BRUSH_SIZES.map((n) => (
                  <button key={n} type="button" disabled={!tdef.brush}
                    onClick={() => setBrush(n)} aria-pressed={brush === n}
                    aria-label={say(SAY, 'paint.brushAria', { w: n })}
                    style={tdef.brush ? undefined : { opacity: 0.38 }}
                    className={'bt-paint-size' + (brush === n && tdef.brush ? ' bt-paint-size--on' : '')}>
                    <span className="bt-paint-dot-well">
                      <span className="bt-paint-dot" style={{ width: 5 + (n - 1) * 6, height: 5 + (n - 1) * 6 }} />
                    </span>
                    <span className="bt-paint-tool-label">{say(SAY, n === 1 ? 'paint.brushFine' : n === 2 ? 'paint.brushMedium' : 'paint.brushThick')}</span>
                  </button>
                ))}
              </div>
            )}
            {/* v2.3.1949: Mirror keeps the SAME place whichever tool is up --
                a fixed cell beside the variable half, so it never moves under
                your thumb when the row swaps to the alphabet or the shape
                controls.  Restored v2.3.2004 (owner: "Mirror is actually a nice
                feature if you have room in ui add it back in"); it is NOT a
                second copy of Fill, which is a tool in the row above -- Mirror
                is a modifier that paints both halves of whatever tool is up. */}
            <button type="button" onClick={() => setMirror((m) => !m)}
              aria-pressed={mirror} title={say(SAY, 'paint.mirrorTip')}
              className={'bt-paint-size bt-paint-mirror' + (mirror ? ' bt-paint-size--on' : '')}>
              <span className="bt-paint-tool-label">{say(SAY, 'paint.mirror')}</span>
            </button>
          </div>
        )}

        {/* ═══ v2.3.1967: THE LAYER ROW ═══
            Owner: "Also can you add an option to change layers?"

            ALWAYS RENDERED, not conditional on having something picked up.
            The first cut showed it only while something was selected, and that
            is a reflow in the middle of a GESTURE: a shape is selected from its
            first cell, so pointer-down would have grown the panel by a row — and
            the panel is a centred flex child, so on any viewport where it fits,
            growing it re-centres it and slides the grid out from under the
            finger that is still drawing.  This is the same rule the brush-width
            row already follows a few lines up ("the row keeps its height either
            way, so nothing below it jumps"), and this is why it is a rule.
            mp-shapelayer pins the panel's height across a selection.

            Being always-on also makes the feature findable: the controls are
            visible before you have used the hand, with a caption that says what
            to do, rather than hiding until you have already guessed.

            The readout is not decoration.  The owner reads the RESULT, not the
            code, and two overlapping shapes of the same colour can swap order
            with very little visibly happening — so the row names which layer
            the thing you are holding is on and how many there are, and that
            sentence changes on every tap.  Four steps rather than two because
            "one step back" is the move you actually want when a drawing has
            five pieces in it and only one of them is in the way.

            v2.3.1994: and on the body too.  A tattoo made of a circle with a
            letter over it has layers whether or not the panel offers to move
            them, and hiding the row on the one screen where the pieces overlap
            a curved surface was the wrong screen to hide it on. */}
        {!onPattern && (
          <div className="bt-paint-layers">
            <div className="bt-paint-layer-at">
              {selOp
                ? say(SAY, 'paint.layerAt', { at: sel + 1, count: doc.ops.length, what: selName(selOp) })
                /* v2.3.2427: it says SELECT, because that is what the button
                   says.  Owner: "The select button doesn't seem to work on what
                   you've drawn" -- and it does work, on every surface, measured
                   both on the body and on the flat grid.  What did not work was
                   this sentence: the tool was renamed from the hand to Select at
                   v2.3.1967 and the only line on screen that tells you the
                   feature exists went on naming a control that is not there.
                   Someone who read it looked for a hand, found none, and
                   concluded the feature was broken -- which is the correct
                   conclusion from what the screen said.
                   It also names what picking something up is FOR, since the
                   answers are now recolour and resize as well as re-layer. */
                : (tool === 'select'
                  ? say(SAY, 'paint.selectHowTo')
                  : say(SAY, 'paint.selectFirst'))}
            </div>
            <div className="bt-paint-layer-btns">
              {LAYER_MOVES.map((m) => {
                const off = !selOp || (m.d === 'back' || m.d === -1 ? sel <= 0 : sel >= doc.ops.length - 1);
                return (
                  <button key={m.k} type="button" className="bt-paint-size" disabled={off}
                    style={off ? { opacity: 0.38, cursor: 'default' } : undefined}
                    onClick={() => moveSel(m.d)} title={m.tip}>
                    <span className="bt-paint-tool-label">{m.label}</span>
                  </button>
                );
              })}
              {/* v2.3.4167: Delete, the fifth -- taking one layer off is the
                  layer row's business, and with several designs on a canvas it
                  is the move you need (deleteSel).  Dimmed with nothing held,
                  for the same reason the four steps are. */}
              <button type="button" className="bt-paint-size" disabled={!selOp}
                data-paint-delete="1"
                style={!selOp ? { opacity: 0.38, cursor: 'default' } : undefined}
                onClick={deleteSel} title={say(SAY, 'paint.deleteTip')}>
                <span className="bt-paint-tool-label">{say(SAY, 'paint.delete')}</span>
              </button>
            </div>
          </div>
        )}

        {onPattern ? (
          <div className="bt-paint-pal" style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 5, opacity: patId ? 1 : .35 }}>
            {ART_PALETTE.map((c, i) => (i === 0 ? null : (
              <button key={i} type="button" title={say(SAY, 'paint.patternColour')} disabled={!patId}
                onClick={() => pickPatColor(i)}
                style={{ aspectRatio: '1 / 1', minHeight: 26, borderRadius: 6,
                  cursor: patId ? 'pointer' : 'default', background: c,
                  border: patColor === i && patId ? '2px solid #D8AA58' : '1px solid rgba(0,0,0,.4)',
                  boxSizing: 'border-box' }} />
            )))}
          </div>
        ) : (
          <div className="bt-paint-pal" style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 5 }}>
            {ART_PALETTE.map((c, i) => (
              <button key={i} type="button"
                title={i === 0 ? say(SAY, 'paint.eraserTip')
                  : say(SAY, selOp ? 'paint.recolourTip' : 'paint.colourTip')}
                aria-label={i === 0 ? say(SAY, 'paint.eraserAria') : say(SAY, 'paint.colourAria', { i })}
                /* v2.3.2427: with something picked up this repaints IT; with
                   nothing picked up it arms the next mark, as it always has.
                   The ink is set either way, so the colour you just chose is
                   also the one you carry on drawing in -- which is what a
                   palette tap means everywhere else. */
                /* v2.3.2431: `i > 0`.  Index 0 is the ERASER, not a colour --
                   this button's own title has always said so -- and recolouring
                   a held shape TO the eraser turns it into a hole punched
                   through everything under it.  Reaching for the eraser to
                   change tool is the ordinary way to hit that, and the shape it
                   destroys is the one you just drew. */
                onClick={() => { if (i > 0) recolorSel(i); setInk(i); }}
                style={{ aspectRatio: '1 / 1', minHeight: 26, borderRadius: 6, cursor: 'pointer',
                  background: c || 'transparent',
                  /* the eraser reads as a hole, not as a colour */
                  backgroundImage: c ? undefined : 'linear-gradient(45deg,#3a4650 25%,transparent 25%,transparent 75%,#3a4650 75%)',
                  backgroundSize: c ? undefined : '10px 10px',
                  border: ink === i ? '2px solid #D8AA58' : '1px solid rgba(0,0,0,.4)',
                  boxSizing: 'border-box' }} />
            ))}
          </div>
        )}

        <div className="bt-paint-btn" style={{ display: 'flex', gap: 8 }}>
          {/* v2.3.1950: DIMMED, not ghosted.  `.bt-cc-ghost` is visibility:hidden,
              which is right for the creator's design button (it holds a slot in
              a grid and must not make the rows jump) and wrong here: these two
              start disabled on every fresh canvas, so ghosting them means a
              player never learns the panel HAS an undo until they happen to
              draw something. Dim and unclickable says "here, but nothing to
              undo yet". */}
          {!onPattern && (
            <button type="button" className="bt-cc-tab"
              disabled={!undoN} onClick={undo}
              style={{ flex: 1, minHeight: 38, opacity: undoN ? 1 : 0.38,
                cursor: undoN ? 'pointer' : 'default' }}
              title={say(SAY, undoN ? 'paint.undoTip' : 'paint.undoNoneTip')}>
              <span className="bt-cc-tab-label">{say(SAY, 'paint.undo')}</span>
            </button>
          )}
          {!onPattern && (
            <button type="button" className="bt-cc-tab"
              disabled={!redoN} onClick={redo}
              style={{ flex: 1, minHeight: 38, opacity: redoN ? 1 : 0.38,
                cursor: redoN ? 'pointer' : 'default' }}
              title={say(SAY, redoN ? 'paint.redoTip' : 'paint.redoNoneTip')}>
              <span className="bt-cc-tab-label">{say(SAY, 'paint.redo')}</span>
            </button>
          )}
          <button type="button" className="bt-cc-tab" style={{ flex: 1, minHeight: 38 }}
            /* v2.3.1950: a bare "Clear" now that Redo makes four buttons in this
               row -- "Clear arm tattoo" does not fit a quarter of a phone.  The
               mode strip above says which canvas you are on, and the title
               carries the whole sentence. */
            title={onPattern ? say(SAY, 'paint.removePattern') : (isShirt ? say(SAY, 'paint.clearShirtSide', { side }) : say(SAY, 'paint.clearCanvas', { what: scfg.label }))}
            aria-label={onPattern ? say(SAY, 'paint.removePattern') : (isShirt ? say(SAY, 'paint.clearShirtSide', { side }) : say(SAY, 'paint.clearCanvas', { what: scfg.label }))}
            onClick={() => {
              if (onPattern) { pickTile(''); return; }
              placePending();       /* nothing is selected on an empty grid */
              pushHist(docRef.current);
              /* v2.3.1967: Clear empties the LIST as well as the drawing.
                 Leaving the ops behind and blanking the base would put every
                 shape straight back on the next replay. */
              setDoc({ id: artId, base: emptyArt(), ops: [] });
            }}>
            {/* ── v2.3.1994: a bin, not the word "Clear" ──
                Owner: "Change clear to a trash can icon."  Drawn inline in the
                same one-viewBox stroke style as the tool icons, for the reason
                every icon in this panel is (v2.3.1946): it inherits the
                button's colour, it stays crisp at any pixel density, and an
                asset that is never fetched cannot hitch on first use.  The
                sentence it replaces has not gone anywhere — it is the title and
                the aria-label, which is where "erase the whole face tattoo"
                could always fit and a quarter of a phone's width could not.
                The pattern screen keeps its words: "No pattern" is a state to
                return to, not a thing to throw away. */}
            {onPattern ? (
              <span className="bt-cc-tab-label">{say(SAY, 'paint.noPattern')}</span>
            ) : (
              <svg className="bt-paint-tool-icon" viewBox="0 0 24 24" width="20" height="20"
                aria-hidden="true" focusable="false" style={{ margin: '0 auto' }}>
                <g fill="none" stroke="currentColor" strokeWidth="1.8"
                  strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.4 6.6h15.2" />
                  <path d="M9.4 6.6V4.9a1.3 1.3 0 0 1 1.3-1.3h2.6a1.3 1.3 0 0 1 1.3 1.3v1.7" />
                  <path d="M6.4 6.6l.9 12a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5l.9-12" />
                  <path d="M10.4 10.2v6.4M13.6 10.2v6.4" />
                </g>
              </svg>
            )}
          </button>
          <button type="button" className="bt-cc-tab bt-cc-tab--on" style={{ flex: 1, minHeight: 38 }}
            onClick={() => { if (selRef.current >= 0) placePending(); onClose(); }}>
            <span className="bt-cc-tab-label">{say(SAY, 'paint.finish')}</span>
          </button>
        </div>
        </div>
      </div>
      {showDesigns && (
        <DesignGallery label={inkLabel}
          onPick={applyDesign} onClose={() => setShowDesigns(false)} />
      )}
    </div>
  );
}
