import React from 'react';
import { usePadButtons } from './padTier.js';
import { metalIconPath, weaponMaterial } from '../../rendering/traits/materialTints.js';
import { pageAddress, sw } from '../../game/switches.js';   /* v2.3.5311: the page's one read of its address (card T); v2.3.6646: sw, `?padgold` */
import { TALK_PILL_DATA } from '../../data/talkPill.js';   /* v2.3.6552: TALK_PILL_URL, below */
import { padFace, padPictures, padAccent, padMetal, PAD_STEEL_RING, padArtSet } from '../../game/padSkin.js';   /* v2.3.6640: the controller's faces (card PAD); v2.3.6646: its steel */

/* ═══ v2.3.3018: ONE SKIN FOR EVERY TOUCH CONTROL ═══
 *
 * Owner, 2026-10-04, with a mockup of the play screen in two halves --
 * CURRENT and IMPROVED -- and a sheet of every button in five states: "Make
 * the on screen buttons look more like the improved mockup".
 *
 * What the IMPROVED half changes, read off the picture:
 *   - every control is a ROUND button with a thick, bevelled GOLD ring and a
 *     dark face (the attack disc's face is warm brown);
 *   - each one is a PICTURE, not a word: a sword on Attack, a whirlwind on
 *     Whirl, a starburst on Spec, the winged boot on Sprint -- no labels;
 *   - five states, drawn on the sheet: Normal, Pressed (darker, pushed in),
 *     Cooldown (dark, the picture greyed, a blue arc running round the ring),
 *     Ready / Charged (the ring lit and glowing), Disabled (all grey).
 *
 * So the look lives HERE, once, and every button wears it: SprintButton,
 * SpecialButton, AbilityButtons, ShieldButton, ElementBurstButton,
 * WeaponSwapButton, JumpButton (v2.3.3017's; v2.3.3721: JumpGlyph below) and the attack
 * disc in TouchControls.  Seven files each drawing their own ring is how they
 * came to look like seven different kits (four slate radial gradients, one
 * sprite, one rounded square, one emoji glyph) -- the same reason
 * ShieldButton.jsx keeps every control's LAYOUT in one place.  Nothing here moves a button or changes what a press does.
 *
 * ═══ HOW IT IS DRAWN, AND WHAT IT MUST NEVER USE ═══
 * Stacked spans with CSS gradients for the face, the sheen and the glow
 * (game.css, ".bt-skin"), and one small SVG for the ring and the arcs on it.
 * NO CSS `filter`, backdrop-filter or mask, at any state: a
 * filter on a DOM overlay compositing over the WebGL canvas is the documented
 * iOS grain (v2.3.948's charge pie, v2.3.1236's joystick bases, TRAPS §42) --
 * which is why the greyed picture of the mockup's Cooldown and Disabled states
 * is NOT a grayscale() filter: the pictures drawn here in SVG (whirlwind,
 * starburst, burst) switch to a grey palette instead, and the painted ones
 * (sword, boot, shield) dim with opacity on the grey face.  The glow of the
 * Ready state is a radial GRADIENT, not a blurred shadow, for the same reason.
 *
 * Brass round every button is, by the letter of Lantern Slate, the one thing
 * that system forbids ("brass is never a default border").  It is licensed the
 * way the player card's brackets are -- the owner drew it -- and recorded as
 * that document's sixth exception, bounded to these controls. */

/* The ring's thickness, as a share of the button: 4px on a 48px button, 8px on
   the 96px attack disc -- the mockup's proportions. */
export function skinRing(size) {
  return Math.max(3, Math.round(size * 0.085));
}

/* The cooldown arc, the sheet's blue.  It is NOT the mana blue (#4D86D5): a
   special's cooldown is a clock, not a mana bar, and the two sit side by side
   in a fight. */
export const SKIN_CD = '#5CC0F5';

/* Fixed-point, never exponent notation: a dasharray like "9.4e-7 120" is
   invalid and an invalid dasharray falls back to a SOLID stroke (the v2.3.10
   charge-pie incident, SprintButton's rim, ElementBurstButton's sweep). */
function fx(n) { return (Math.round(n * 100) / 100).toFixed(2); }

/* ═══ THE RING IS A RING, NOT A DISC ═══
 * The first cut drew the gold ring as a filled circle with the face laid over
 * its middle -- and the attack disc's face is the layer that goes see-through
 * over a monster (v2.3.2263: 0.45 in a fight, 0.08 with a monster under it).
 * Faded, it showed the gold disc behind it instead of the monster: caught by
 * mp-btnskin's ghost picture.  So the ring is an SVG STROKE, hollow, and its
 * bevel is a gradient the stroke paints with.  The gradients are defined ONCE
 * for the page, in a 0x0 SVG on <body> (not display:none, which stops some
 * engines painting what is defined inside it), and game.css picks one per
 * state: `stroke: url(#btSkinGold)`.  No mask, no filter. */
const RING_GRADIENTS = {
  btSkinGold: [['0', '#FFF1C2'], ['.18', '#F7D27A'], ['.44', '#E6AE52'], ['.72', '#BC812F'], ['1', '#7C4F19']],
  btSkinLit: [['0', '#FFFBE3'], ['.2', '#FFE494'], ['.46', '#F8BF55'], ['.74', '#D78B2F'], ['1', '#985B1A']],
  btSkinPress: [['0', '#DDAA5E'], ['.44', '#B67C35'], ['1', '#784B17']],
  btSkinDim: [['0', '#646A70'], ['.48', '#464B50'], ['1', '#26292D']],
  btSkinGrey: [['0', '#B9BEC2'], ['.42', '#8A9095'], ['1', '#585D62']],
  btSkinQuiet: [['0', '#78808A'], ['.48', '#545B63'], ['1', '#30353A']],
  /* v2.3.6646 (card PAD part 11, the owner: "Turn steel"): the ring of a
     button in the controller's tier (Whirlwind, Shield Bash) in the steel
     sheet's rim, its light at the top to its dark at the bottom, every stop
     measured (padSkin.js PAD_STEEL_RING); pressed, the same a step darker */
  btSkinSteel: PAD_STEEL_RING.ring,
  btSkinSteelPress: PAD_STEEL_RING.press,
};
const SVG_NS = 'http://www.w3.org/2000/svg';
export function ensureSkinDefs() {
  if (typeof document === 'undefined' || !document.body) return;
  /* Looked up every time (a hash lookup, a few dozen a second at most) rather
     than remembered in a flag: if anything ever takes the node off the page,
     the next render puts it back instead of every ring falling to its flat
     fallback colour for the rest of the session. */
  if (document.getElementById('btSkinDefs')) return;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('id', 'btSkinDefs');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  const defs = document.createElementNS(SVG_NS, 'defs');
  Object.keys(RING_GRADIENTS).forEach(function (id) {
    const g = document.createElementNS(SVG_NS, 'linearGradient');
    g.setAttribute('id', id);
    g.setAttribute('x1', '0'); g.setAttribute('y1', '0'); g.setAttribute('x2', '0'); g.setAttribute('y2', '1');
    RING_GRADIENTS[id].forEach(function (st) {
      const s = document.createElementNS(SVG_NS, 'stop');
      s.setAttribute('offset', st[0]);
      s.setAttribute('stop-color', st[1]);
      g.appendChild(s);
    });
    defs.appendChild(g);
  });
  svg.appendChild(defs);
  document.body.appendChild(svg);
}

/* A four-point sparkle, centred on (x, y), arm length s. */
function sparklePath(x, y, s) {
  var k = s * 0.26;
  return 'M' + fx(x) + ' ' + fx(y - s) + 'L' + fx(x + k) + ' ' + fx(y - k) + 'L' + fx(x + s) + ' ' + fx(y)
    + 'L' + fx(x + k) + ' ' + fx(y + k) + 'L' + fx(x) + ' ' + fx(y + s) + 'L' + fx(x - k) + ' ' + fx(y + k)
    + 'L' + fx(x - s) + ' ' + fx(y) + 'L' + fx(x - k) + ' ' + fx(y - k) + 'Z';
}

/**
 * The button's face: glow, ring, face, sheen, arcs, picture.
 *
 *   size      the button's width in px (it is round)
 *   tone      'slate' (the dark face of the small buttons), 'ember' (the
 *             attack disc's brown), 'warm' (a toggle that is ON)
 *   state     'normal' | 'cooldown' | 'disabled' | 'ready' | 'on' | 'quiet'
 *             ('ready' and 'on' both glow; 'ready' is the sheet's
 *             Ready / Charged, 'on' a latched toggle -- the shield up, the
 *             sprint on; 'quiet' a slate ring: something shown, nowhere for a
 *             tap to go -- the weapon button with one weapon)
 *   progress  0..1, how far a cooldown has run: the blue arc grows round the
 *             ring from twelve o'clock and the button is ready when it closes
 *   meter     0..1 or null: the ring IS a meter (the sprint's stamina) -- the
 *             spent share goes dark, anticlockwise from twelve
 *   flash     true for a moment when a cooldown ends: the glow swells once
 *             (a finite alert, which is what Lantern Slate's motion rule
 *             allows -- never a pulse that keeps going)
 *   faceRef / faceProps   a ref and attributes for the face layer (the attack
 *             disc's rBodyRef)
 *   children  the picture, centred
 *   pad / face  v2.3.6640: the action's name and its socket's size, when the
 *             button sits in the controller (PadSkin above): the painted face
 *             instead, and no children (the face holds the picture)
 */
/* ═══ v2.3.6640: THE CONTROLLER'S FACE (card PAD; `?padskin=0` today's) ═══
 * A button in a socket of the controller (padSpot.js padAnchor gave it a
 * `face`) wears the owner's painted face instead of the drawn ring: ONE
 * picture an action (public/ui/pad/<name>.png, cut by tools/art/cut-pad.mjs)
 * and its grey twin for Disabled, both in the DOM and warmed on the loading
 * screen (controlsPreload.js), CSS showing the one the state asks
 * (game.css .bt-pad).  Pressed (the face pushed in and a dark wash), the
 * cooldown (the wash and an arc in the action's colour round the rim) and the
 * ready glow (a ring of box-shadow) are drawn over it: no CSS filter (an
 * iPhone pays a layer for one).  The face is the socket's size, centred in
 * the button's box (which keeps today's size when that is bigger).  What a
 * state wears is padSkin.js padFace's. */
/* v2.3.6646 (card PAD part 11): the ring's metal for an older button in the
   controller's tier, the switch read here (padSkin.js padMetal) */
export function tierMetal(inTier) {
  /* v2.3.6941 (card OG part 21): under the owner's art of 2026-12-02 a tier button has no picture of
     its own on the sheet, so it wears the sheet's BLANK button (up, and pressed under a thumb) with
     its own glyph over it (game.css .bt-skin[data-metal="padart"]) */
  if (inTier && padArtOn()) return 'padart';
  return padMetal(!!inTier, sw('padgold')) || undefined;
}
export const PAD_ART_VER = '2.3.6641';   /* v2.3.6641: part 3's pieces (one shell) */
/* v2.3.6941 (card OG part 21): the owner's controller of 2026-12-02 (the leather plate and the
   button sheet, public/ui/padart/, cut by tools/art/cut-padart.mjs): the steel set's names and
   sizes, and a `-down` twin a press shows.  `?padart=0` the steel set of 2026-11-26, whole; only
   the set in use is warmed (controlsPreload.js), never both */
export const PAD_ART2_VER = '2.3.6948';   /* v2.3.6948: the tray's plate and its well (card OG part 28): a new name for the phone's cache */
export function padArtOn() { return !sw('padart'); }
export function padArtUrl(name) { return padArtOn() ? '/ui/padart/' + name + '.png?v=' + PAD_ART2_VER : '/ui/pad/' + name + '.png?v=' + PAD_ART_VER; }
export const PAD_ART_URLS = padPictures(padArtOn()).map(padArtUrl);
/* v2.3.6641 (card PAD part 3): one picture an action, unavailable the same
   picture dimmed (CSS opacity: game.css .bt-pad[data-state]), the sword's
   own dimmed face for Attack; the cooldown a DARK SECTOR over the face
   inside its ring (never the rim: the card's reading 6), drawn as a circle
   of half the radius stroked a radius wide; a raised guard, a ridden
   board, the active ring (opacity only).  Attack wears every weapon's face
   and the empty well, CSS showing the one data-ricon asks (game.css
   .bt-rjoy-base[data-pad]; padSkin.js attackFace). */
function PadSkin(props) {
  var name = props.pad, face = props.face;
  var f = padFace(name, props.state || 'normal', props.progress);
  var attack = name === 'attack';
  var acc = padAccent(name, sw('padgold'));   /* v2.3.6646 (card PAD part 11): Attack's and Special's ready glow the steel's cold light; `?padgold=1` the gold */
  var c = face / 2, r = face * 0.37 / 2, circ = 2 * Math.PI * r;
  var art2 = padArtOn() ? padArtSet(true) : null;   /* v2.3.6941: the owner's art of 2026-12-02 */
  /* Attack can fade out without unmounting. Its well follows its own
     visibility, so the world never acquires a hole in the empty spot. */
  const seat = attack && art2 ? Math.round(face * art2.well.k) : 0;
  var pics = attack ? [['on', 'attack-sword'], ['off', 'attack-off'], ['bow', 'attack-bow'], ['staff', 'attack-staff'], ['socket', 'socket']] : [['on', f.pic]];
  return React.createElement('span', {
    className: 'bt-skin bt-pad', 'data-pad': name, 'data-state': props.state || 'normal', 'data-art': art2 ? '2' : undefined,
    /* v2.3.6945 (card OG part 25): the PRESSED twin shown while what the button does is active (padHeld.js) */
    'data-held': props.held === 'down' ? '1' : undefined,
    'data-glow': f.glow ? '1' : '0', 'data-ring': f.ring ? '1' : '0', 'data-flash': props.flash ? '1' : undefined,
    /* v2.3.6641 (part 4): `dy`, the art drawn that much lower in a box risen off it, or a rounding's tenth higher (padSkin.js padSpot): the box's inset moved, no layer */
    style: props.dy ? { '--pad-face': face + 'px', '--pad-acc': acc, top: props.dy + 'px', bottom: -props.dy + 'px' } : { '--pad-face': face + 'px', '--pad-acc': acc },
  },
  seat ? React.createElement('img', {
    src: padArtUrl('well'), alt: '', draggable: false, width: seat, height: seat, 'data-well-pic': 'attack',
    style: { position: 'absolute', left: '50%', top: '50%', margin: -seat / 2, pointerEvents: 'none' },
  }) : null,
  React.createElement('span', { className: 'bt-pad-glow' }),
  React.createElement('span', Object.assign({ className: 'bt-pad-face', ref: props.faceRef || undefined }, props.faceProps || null),
    pics.map(function (p) {
      return React.createElement('img', { key: p[0], 'data-pic': p[0], src: padArtUrl(p[1]), alt: '', draggable: false, width: face, height: face });
    }),
    /* v2.3.6941 (card OG part 21): each face's PRESSED twin from the owner's sheet, over it and
       hidden until a thumb is on the button (game.css img[data-down]: shown by the same
       data-pressed the 0.96 push read; its own data-pic, so every rule choosing the face chooses it) */
    art2 ? pics.filter(function (p) { return !!art2[p[1] + '-down']; }).map(function (p) {
      return React.createElement('img', { key: p[0] + '-down', 'data-pic': p[0], 'data-down': '1', src: padArtUrl(p[1] + '-down'), alt: '', draggable: false, width: face, height: face });
    }) : null,
    /* v2.3.6952 (card OG part 32): Attack's cap over its weapon's glyph, shown only while a tool is the
       picture or a chop runs (game.css [data-rtool]; game/gatherFace.js): the weapon in hand's RAISED face,
       never the empty well that read as pressed in */
    attack ? React.createElement('span', { className: 'bt-pad-cap', 'aria-hidden': 'true' }) : null,
    React.createElement('span', { className: 'bt-pad-shade' })),
  f.sweep > 0.001 ? React.createElement('svg', {
    className: 'bt-pad-arc', 'aria-hidden': 'true', 'data-skin-arc': fx(f.sweep),
    viewBox: '0 0 ' + face + ' ' + face, width: face, height: face,
  }, React.createElement('circle', {
    cx: c, cy: c, r: r, fill: 'none', stroke: 'rgba(5,8,11,.62)', strokeWidth: 2 * r, strokeLinecap: 'butt',
    strokeDasharray: fx(f.sweep * circ) + ' ' + fx(circ), transform: 'rotate(-90 ' + c + ' ' + c + ')',
  })) : null);
}

export function Skin(props) {
  usePadButtons(props.pad);
  if (props.pad && props.face > 0) return PadSkin(props);   /* v2.3.6640: in a socket of the controller */
  var size = props.size;
  var tone = props.tone || 'slate';
  var state = props.state || 'normal';
  var ring = props.ring || skinRing(size);
  var progress = typeof props.progress === 'number' ? Math.max(0, Math.min(1, props.progress)) : null;
  var meter = typeof props.meter === 'number' ? Math.max(0, Math.min(1, props.meter)) : null;
  var c = size / 2;
  /* The arcs ride the middle of the ring band, a hair inside its outline. */
  var r = c - ring / 2;
  var circ = 2 * Math.PI * r;
  ensureSkinDefs();   /* the ring's gradients, once per page (see above) */
  var arcs = [
    /* the ring itself, hollow, painted by the state's gradient (game.css) */
    React.createElement('circle', { key: 'ring', className: 'bt-skin-ringc', cx: c, cy: c, r: r, fill: 'none', strokeWidth: ring }),
    /* its dark outer edge, and the thin line where it meets the face */
    React.createElement('circle', { key: 'edge', className: 'bt-skin-edge', cx: c, cy: c, r: c - 0.75, fill: 'none', strokeWidth: 1.5 }),
    React.createElement('circle', { key: 'in', className: 'bt-skin-edge', cx: c, cy: c, r: c - ring, fill: 'none', strokeWidth: 1 }),
    /* the bevel's light on top and its shade underneath, inside the band */
    React.createElement('path', {
      key: 'hi', className: 'bt-skin-bevel-hi',
      d: 'M' + fx(c - (c - 1.8) * 0.82) + ' ' + fx(c - (c - 1.8) * 0.57) + ' A' + fx(c - 1.8) + ' ' + fx(c - 1.8) + ' 0 0 1 ' + fx(c + (c - 1.8) * 0.82) + ' ' + fx(c - (c - 1.8) * 0.57),
      fill: 'none', strokeWidth: 1, strokeLinecap: 'round',
    }),
  ];
  if (state === 'cooldown' && progress != null && progress > 0.001) {
    arcs.push(React.createElement('circle', {
      key: 'cd', 'data-skin-arc': fx(progress),
      cx: c, cy: c, r: r, fill: 'none', stroke: SKIN_CD, strokeWidth: Math.max(2, ring - 1),
      strokeLinecap: 'butt',
      strokeDasharray: fx(progress * circ) + ' ' + fx(circ),
      transform: 'rotate(-90 ' + c + ' ' + c + ')',
    }));
  }
  if (meter != null && meter < 0.999) {
    /* The SPENT share, dark over the gold, so the lit part is the gold ring
       itself running down -- a separate lit arc over a dark ring would leave
       the ring looking spent whenever the meter is full. */
    arcs.push(React.createElement('circle', {
      key: 'spent', 'data-skin-spent': fx(1 - meter),
      cx: c, cy: c, r: r, fill: 'none', stroke: 'rgba(16,20,24,.86)', strokeWidth: Math.max(2, ring - 1),
      strokeLinecap: 'butt',
      strokeDasharray: fx((1 - meter) * circ) + ' ' + fx(circ),
      transform: 'rotate(' + fx(meter * 360 - 90) + ' ' + c + ' ' + c + ')',
    }));
  }
  if (state === 'ready' || state === 'on') {
    /* The sheet's Ready / Charged sparkles: two, still, on the ring's top
       right.  Static on purpose -- the glow already says "lit". */
    arcs.push(React.createElement('path', {
      key: 'sp1', d: sparklePath(size * 0.84, size * 0.13, Math.max(2.5, size * 0.09)), fill: '#FFF6D6',
    }));
    arcs.push(React.createElement('path', {
      key: 'sp2', d: sparklePath(size * 0.97, size * 0.36, Math.max(1.6, size * 0.05)), fill: '#FFE7A8',
    }));
  }
  return React.createElement('span', {
    className: 'bt-skin',
    'data-tone': tone,
    'data-state': state,
    /* v2.3.6646: `metal: 'steel'`, the ring in the controller's steel (game.css .bt-skin[data-metal]) */
    'data-metal': props.metal || undefined,
    'data-flash': props.flash ? '1' : undefined,
    'data-held': props.held === 'down' ? '1' : undefined,   /* v2.3.6945: a tier button (Whirlwind, Shield Bash) held down while active (padHeld.js) */
    style: props.metal === 'padart'
      ? { '--ring': ring + 'px', '--pa-up': 'url(' + padArtUrl('slot') + ')', '--pa-down': 'url(' + padArtUrl('slot-down') + ')' }   /* v2.3.6941 */
      : { '--ring': ring + 'px' },
  },
  React.createElement('span', { className: 'bt-skin-glow' }),
  /* faceRef: the attack disc hands its rBodyRef in here, because the face is
     the layer BroTown's resolver fades over a monster (v2.3.2263) */
  React.createElement('span', Object.assign({ className: 'bt-skin-face', ref: props.faceRef || undefined }, props.faceProps || null)),
  React.createElement('span', { className: 'bt-skin-sheen' }),
  React.createElement('svg', {
    className: 'bt-skin-arcs', 'aria-hidden': 'true',
    viewBox: '0 0 ' + size + ' ' + size, width: size, height: size,
    /* overflow visible: the sparkles sit on the ring's outer edge */
    style: { overflow: 'visible' },
  }, arcs),
  props.children != null ? React.createElement('span', { className: 'bt-skin-icon' }, props.children) : null);
}

/* ═══ PRESSED: THE SHEET'S SECOND STATE ═══
 * Most of these buttons act on touchstart and re-render on a 200ms poll, so a
 * React state for "a finger is down" would arrive after the press it is
 * showing.  The attribute is written straight onto the element the finger is
 * on, and game.css darkens and pushes in the face under it.  React never
 * renders `data-pressed`, so a re-render cannot clear it mid-press. */
export function pressOn(e) {
  var el = e && e.currentTarget;
  if (el && el.setAttribute) el.setAttribute('data-pressed', '1');
}
export function pressOff(e) {
  var el = e && e.currentTarget;
  if (el && el.removeAttribute) el.removeAttribute('data-pressed');
}

/* ═══ A COOLDOWN THAT ENDS SAYS SO ONCE ═══
 * The flash is kept for FLASH_MS after the moment a cooldown is seen to end,
 * read on the buttons' own poll.  A button that mounts already ready does not
 * flash: nothing ended. */
export const FLASH_MS = 700;
/* The bookkeeping, for a component that draws several buttons from one
   render (AbilityButtons): `store` is its own Object.create(null) map, keyed
   by button. */
export function readyFlash(store, key, coolingNow, now) {
  var e = store[key];
  if (!e) e = store[key] = { was: !!coolingNow, at: 0 };
  if (e.was && !coolingNow) e.at = now;
  e.was = !!coolingNow;
  return e.at > 0 && now - e.at < FLASH_MS;
}
/* ...and the hook for a component that draws one.  Call it ABOVE any early
   return, like every hook. */
export function useReadyFlash(coolingNow) {
  var ref = React.useRef(null);
  if (!ref.current) ref.current = Object.create(null);
  return readyFlash(ref.current, 'one', coolingNow, Date.now());
}

/* A small word on a button, for the two states where a word is an
   INSTRUCTION rather than a name (the bow's held special says AIM).  Every
   other state is the picture alone, as the mockup draws them. */
export function SkinTag(props) {
  return React.createElement('span', {
    className: 'bt-skin-tag', 'data-skin-tag': '1',
  }, props.children);
}

/* ═══ THE PICTURES ═══
 * The painted ones are the game's own icons, already drawn in the mockup's
 * style (pixel art, a dark outline): the hero sheet's sword, bow and staff
 * (the Character sheet's Melee / Bow / Magic tiles), the winged boot (Move
 * Speed), the wood shield.  Same URLs and ?v= as their other users, so the
 * browser holds one copy of each.
 *
 * The whirlwind and the starburst had no picture in the game -- Whirl wore the
 * 🌀 emoji, which every phone draws differently, and Spec a ✶ character -- so
 * they were drawn here in SVG, flat colour bands under a dark outline like the
 * painted icons, with a grey palette for the greyed states.  v2.3.3279: the
 * owner drew all five ability pictures (abilityArt, below). */
/* v2.3.3522: `shield` (the world's 64 px wood-shield sprite) is gone from this
   list -- the Block button wears the owner's own painted shield now
   (blockArtUrl, below), and nothing else drew the sprite as a control. */
export const ICON_URL = {
  melee: '/icons/ui/hero/melee.webp?v=2.3.1311',
  ranged: '/icons/ui/hero/bow.webp?v=2.3.1311',
  staff: '/icons/ui/hero/magic.webp?v=2.3.1311',
  boot: '/icons/ui/hero/move-speed.webp?v=2.3.3006',
  /* v2.3.4130: the owner's "different icons for jump, sprint": our own
     drawings of their references (tools/ui/draw-control-icons.py, 256
     colours), a light figure on the dark button */
  jump: '/ui/controls/ctl-jump.webp?v=2.3.4130',
  sprint: '/ui/controls/ctl-sprint.webp?v=2.3.4130',
};
/* v2.3.4130: the weapon pill's pictures (WeaponPill.jsx): the Character
   sheet's own sword, bow and staff in colour for the weapon in hand, and
   their baked grey copies for the others (draw-control-icons.py; never a CSS
   filter, TRAPS §42), all 96 px (36 KB decoded each, MEMORY-MAP's UI icon;
   the sheet's own are 256 px).  Warmed on the loading screen (controlsPreload.js). */
export const WPN_PILL_ICONS = {
  melee: { on: '/ui/controls/wpn-melee.webp?v=2.3.4130', off: '/ui/controls/wpn-melee-grey.webp?v=2.3.4130' },
  ranged: { on: '/ui/controls/wpn-ranged.webp?v=2.3.4130', off: '/ui/controls/wpn-ranged-grey.webp?v=2.3.4130' },
  staff: { on: '/ui/controls/wpn-staff.webp?v=2.3.4130', off: '/ui/controls/wpn-staff-grey.webp?v=2.3.4130' },
};
/* v2.3.6552: the owner's TALK pill (card CT part 19; "Your talk button is
   intrusive use the left icon I attached here instead"): the button under a
   townsperson in the two buttons (ContextButton.jsx, game/contextButton.js
   ctxLook).  132 x 91 on 48 colours, 3.4 kB, written by
   tools/ui/cut-talk-pill.mjs as a data address in data/talkPill.js: it rides
   in the script, nothing to fetch.  Warmed (decoded) on the loading screen
   with the rest (controlsPreload.js). */
export const TALK_PILL_URL = TALK_PILL_DATA;
/* The pictures the attack disc can wear (TouchControls), all in the DOM from
   the start and warmed on the loading screen (controlsPreload.js), so a
   change of context never waits on a download -- BroTown's stamp only says
   which one shows.  Here rather than in TouchControls so the preload can read
   it without importing the controls themselves. */
var WEAPON_ART = ['sword', 'sword-copper', 'sword-iron', 'sword-blacksteel',
  'great-sword', 'great-sword-copper', 'great-sword-iron', 'great-sword-blacksteel', 'bow', 'staff'];
var WEAPON_KEYS = Object.create(null);
WEAPON_ART.forEach(function (f) { WEAPON_KEYS['w-' + f] = 1; });

/**
 * v2.3.3105: the disc's picture for an attack with this slot's weapon
 * ({ type, gearBase } as the bag holds it): the weapon's own bag picture,
 * by the same rule as InventoryPanel's thumb (metalIconPath) -- or the
 * slot's plain picture when the slot is empty or its art is not one of ours.
 */
export function weaponDiscIcon(slot, weapon) {
  var plain = (slot === 'ranged' || slot === 'staff') ? slot : 'melee';
  if (!weapon) return plain;
  var t = String(weapon.type || '');
  var base = t === 'bow' ? 'bow' : t === 'staff' ? 'staff'
    : t === 'greatsword' ? 'great-sword' : t === 'sword' ? 'sword' : null;
  if (!base) return plain;
  var file = metalIconPath('/icons/items/' + base + '.webp', weaponMaterial(t, weapon.gearBase));
  var name = String(file);
  name = name.slice(name.lastIndexOf('/') + 1);
  var key = 'w-' + (name.slice(-5) === '.webp' ? name.slice(0, -5) : name);
  return WEAPON_KEYS[key] ? key : (WEAPON_KEYS['w-' + base] ? 'w-' + base : plain);
}

/* v2.3.3920: no weapon pictures on the disc any more: an attack (data-ricon
   melee / ranged / staff / w-*, still the weapon in hand, weaponDiscIcon) wears
   the aiming reticle drawn in code (AimReticle), and the weapon in hand is the
   weapon pill's lit well (WeaponPill.jsx, v2.3.4130; it was v2.3.3921's
   weapon triangle).  Their eleven
   pictures are no longer put in the DOM or warmed for the disc. */
export const RDISC_WEAPON_KEYS = ['melee', 'ranged', 'staff'].concat(WEAPON_ART.map(function (f) { return 'w-' + f; }));
export const RDISC_ICONS = [
  ['mining', '/icons/ui/skill-mining.webp?v=2.3.1224'],
  ['woodcutting', '/icons/ui/skill-woodcutting.webp?v=2.3.1224'],
  ['fishing', '/icons/ui/skill-fishing.webp?v=2.3.1224'],
  ['cooking', '/icons/ui/skill-cooking.webp?v=2.3.1224'],
  /* v2.3.3105: while a tap would jump, the arrow and the word from the
     owner's JUMP button, cut off its red face and gold ring
     (public/ui/controls/jump-glyph.webp) and laid over the disc as it is --
     the owner: the whole button on the stick was "way too intense ... it
     should just be a semi transparent overlay on the existing disc" */
  /* v2.3.3721: gone -- since v2.3.3712 a tap never jumps, so the stick never
     wears it; its picture was still put in the DOM and warmed for nothing */
  /* v2.3.3105: and what a tap does instead beside a character, at a door or
     at the farm's bed (desktopControls interactKind) -- the owner: "chat
     bubble for speaking [to NPCs], door for entering door"; drawn in the
     JUMP arrow's white-and-outline style */
  /* v2.3.4105: 'talk' gone -- the stick never talks now (desktopControls.js:
     the owner, "Make talking to a npc player and entering a building always
     two different things"), so its bubble was put in the DOM and warmed for
     nothing (v2.3.3721's rule for the jump's); the file stays on disk */
  ['door', '/ui/controls/door.webp?v=2.3.3526'],
  ['sleep', '/ui/controls/sleep.webp?v=2.3.3526'],
  /* v2.3.3136: and at a bed on your farm, its next step (game/farmWalk.js;
     desktopControls interactKind 'farm-<step>') -- the owner: "You dig, you
     water, you fertilize, etc." -- a spade, a sprout, a watering can, a sack
     of compost and a basket, in the same white-and-outline style.
     v2.3.3279: talk, door, sleep and the five farm steps are the owner's own
     painted pictures now (tools/ui/cut-small-icons.py), drawn whole over the
     disc like the weapon's, not see-through (game.css).
     v2.3.3526: all eight are the ones the owner picked on the icon review's
     card 11 (tools/ui/cut-owner-icons.py), at a new address */
  ['farm-dig', '/ui/controls/farm-dig.webp?v=2.3.3526'],
  ['farm-plant', '/ui/controls/farm-plant.webp?v=2.3.3526'],
  ['farm-water', '/ui/controls/farm-water.webp?v=2.3.3526'],
  ['farm-feed', '/ui/controls/farm-feed.webp?v=2.3.3526'],
  ['farm-harvest', '/ui/controls/farm-harvest.webp?v=2.3.3526'],
  /* v2.3.3105: while the tap ATTACKS, the weapon in your hand (the bag's own
     pictures, all ten) -- until v2.3.3920, when the reticle took their place
     (RDISC_WEAPON_KEYS above) */
];

/* ═══ v2.3.3920: THE ATTACK DISC'S AIMING RETICLE ═══
 * The owner: "The grayed out large staff button on the right hand side is used
 * to rotate the character and point the direction of attacks when the joystick
 * is held in a direction", and from the design review they adopted: "Use a
 * neutral four-direction reticle or crosshair ... It should look like an
 * aiming joystick, not a disabled button."  A thin parchment ring, four short
 * ticks at north, east, south and west, and a gold centre dot, each on a dark
 * edge so it reads over the slate, the warm fight face and the world through a
 * ghosted disc.  Bright at every state of the disc (it is the stick's knob,
 * never greyed); while a thumb is on the stick (data-pressed) it and the rod
 * it rides on, the direction pointer, brighten (game.css).  Drawn in SVG: no
 * file, nothing to preload or free. */
/* ═══ v2.3.4130: THE OWNER'S RETICLE ═══
 * The owner sent a reticle with "different icons for jump, sprint, and
 * reticle": a thin grey circle broken into four arcs (gaps at north, east,
 * south and west) and a small white cross in the middle whose four strokes
 * stop short of the centre.  Drawn here as that, on a dark edge so it still
 * reads over the warm fight face and the world through a ghosted disc: grey
 * arcs, white cross, never greyed out as a whole.  While a thumb is on the
 * stick the arcs and the cross light (game.css, bt-aim-ring / bt-aim-tick).
 * (v2.3.3920's ring, four ticks and gold dot came before it.) */
const AIM_ARC = '#9C9C9C', AIM_CROSS = '#F4F4F0', AIM_EDGE = '#14110D';
export function AimReticle(props) {
  var s = props.size || 50;
  /* the four arcs of a circle of radius 30, each 64 degrees, centred on the
     diagonals (the gaps at the compass points) */
  var arcs = [45, 135, 225, 315].map(function (c) {
    var a0 = (c - 32) * Math.PI / 180, a1 = (c + 32) * Math.PI / 180;
    var x0 = 50 + 30 * Math.cos(a0), y0 = 50 + 30 * Math.sin(a0);
    var x1 = 50 + 30 * Math.cos(a1), y1 = 50 + 30 * Math.sin(a1);
    return 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A30 30 0 0 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2);
  });
  var cross = ['M50 34 L50 43', 'M66 50 L57 50', 'M50 66 L50 57', 'M34 50 L43 50'];
  var kids = [];
  arcs.forEach(function (d, i) {
    kids.push(React.createElement('path', { key: 'ae' + i, d: d, fill: 'none', stroke: AIM_EDGE, strokeWidth: 8.5, strokeLinecap: 'butt', opacity: 0.85 }));
  });
  cross.forEach(function (d, i) {
    kids.push(React.createElement('path', { key: 'ce' + i, d: d, fill: 'none', stroke: AIM_EDGE, strokeWidth: 8, strokeLinecap: 'butt', opacity: 0.85 }));
  });
  arcs.forEach(function (d, i) {
    kids.push(React.createElement('path', { key: 'a' + i, className: 'bt-aim-ring', d: d, fill: 'none', stroke: AIM_ARC, strokeWidth: 4, strokeLinecap: 'butt' }));
  });
  cross.forEach(function (d, i) {
    kids.push(React.createElement('path', { key: 'c' + i, className: 'bt-aim-tick', d: d, fill: 'none', stroke: AIM_CROSS, strokeWidth: 3.6, strokeLinecap: 'butt' }));
  });
  return React.createElement('svg', {
    className: props.className, 'data-ricon-img': 'aim', 'data-icon': 'aim',
    viewBox: '0 0 100 100', width: s, height: s, 'aria-hidden': 'true',
    style: { width: s, height: s, pointerEvents: 'none', overflow: 'visible' },
  }, kids);
}

/* ═══ v2.3.3279: THE OWNER'S OWN ABILITY PICTURES ═══
 * The owner, 2026-10-16, handed over a sheet of the five ability icons
 * (assets/icons-source/sheet-small-2-abilities.png, cut by
 * tools/ui/cut-small-icons.py): a whirlwind, a winged star, a shield striking,
 * a jumping bro and a burst of fire and ice.  They replace the five drawn here
 * in SVG since v2.3.3018 (a coil of ellipses, a sixteen-point star, the wood
 * shield over a starburst, an arrow, a ringed dot).
 *
 * The greyed states keep their rule -- NO CSS filter on a control (the header
 * above): the cutter bakes a `-grey` copy of each, its luminance squeezed into
 * the SVG grey sets' range, and `grey` swaps the file.  Both are warmed on the
 * loading screen with the other control pictures (controlsPreload.js).
 *
 * The art sits in the icon set's 256 frame with a 12% margin; ABILITY_ART_K
 * draws it that much larger so it fills the button as the SVGs did. */
/* v2.3.3526: the Jump, generic Special and Element Burst pictures are the
   owner's card 11 picks (tools/ui/cut-owner-icons.py), at a new address */
const ABILITY_ART_V = '2.3.3526';
export const ABILITY_ART_K = 1.18;
export function abilityArtUrl(name, grey) {
  return '/ui/controls/abil-' + name + (grey ? '-grey' : '') + '.webp?v=' + ABILITY_ART_V;
}
/* ═══ v2.3.3336: THE OWNER'S SPECIAL ATTACKS, ONE FOR EACH WEAPON ═══
 * The owner: "Also use these icons instead for the special attacks (bow,
 * staff, sword)" -- a volley of golden arrows, a crystal staff in a blue
 * swirl, a sword in a golden whirl (assets/icons-source/sheet-small-5-
 * specials.png, cut by tools/ui/cut-small-icons.py).  They replace the winged
 * star on the Special button, by the weapon whose special it fires
 * (specialArtKind: playerActions.specialAttack's own test of the type).
 * Each was drawn as a WHOLE button -- its own gold ring and slate face -- and
 * the button's ring is the game's (Skin), as it carries the cooldown arc, the
 * grey and the lit states: so the cutter keeps the disc INSIDE the owner's
 * ring, and SpecialFace draws it filling the face inside the game's ring.  A
 * -grey copy for the cooldown and no-mana states, as the others. */
/* v2.3.3526: the sword's and the bow's are the owner's card 11 picks */
const SPECIAL_ART_V = '2.3.3526';
export function specialArtUrl(kind, grey) {
  return '/ui/controls/abil-special-' + kind + (grey ? '-grey' : '') + '.webp?v=' + SPECIAL_ART_V;
}
/** The special a weapon fires: 'bow', 'staff' or 'sword' (any other weapon
    swings the melee special); null with no weapon. */
export function specialArtKind(weapon) {
  if (!weapon) return null;
  return weapon.type === 'bow' ? 'bow' : weapon.type === 'staff' ? 'staff' : 'sword';
}
/* A picture that IS the face, filling the disc inside the Skin's ring
   (v2.3.3336's SpecialFace, shared by the Block button since v2.3.3522):
   `attrs` names it for the probes. */
function faceArt(size, src, attrs) {
  var d = size - 2 * skinRing(size);
  return React.createElement('span', Object.assign({
    className: 'bt-skin-faceart',
    style: { position: 'relative', display: 'block', width: d, height: d, borderRadius: '50%' },
  }, attrs), React.createElement('img', {
    src: src, alt: '', draggable: false, width: d, height: d,
    style: { display: 'block', width: d, height: d, borderRadius: '50%', pointerEvents: 'none' },
  }));
}
/** The owner's special picture as a Skin's face, inside its ring. */
export function SpecialFace(props) {
  return faceArt(props.size, specialArtUrl(props.kind, !!props.grey), { 'data-special-art': props.kind });
}
/* ═══ v2.3.3526: A ROUND ABILITY PICTURE AS THE BUTTON'S FACE ═══
 * The owner's card 11 picks for Jump and the generic Special are round buttons
 * too, like the special attacks above: a disc in its own ring.  So the cutter
 * keeps the disc inside that ring, and the face draws it filling the button
 * inside the game's ring, as SpecialFace -- at abilityArt's 1.18x it would
 * have covered the ring that carries the cooldown arc.  `data-icon` as
 * abilityArt's, so "which picture is up" reads the same. */
export function AbilityFace(props) {
  return faceArt(props.size, abilityArtUrl(props.name, !!props.grey), { 'data-icon': props.name, 'data-ability-face': props.name });
}
/* ═══ v2.3.3721: A PLAIN JUMP, NOT AN ABILITY ═══
 * The owner: "a more generic jump button icon on the button would be more
 * appropriate because the icon now for jump looks like a special ability".
 * The card 11 picture (v2.3.3526's AbilityFace 'jump': a blue arrow on its own
 * gold ring) read as one of the specials beside it.  The button is now the
 * Lantern Slate rest look of Sprint and Block -- the skin's slate face and
 * gold ring -- with a plain mark drawn here in SVG (no file, so nothing to
 * preload or free): a parchment upward arrow over a short gold ground line,
 * each with a dark edge so it reads over the slate and the warm air face
 * alike.  `kind` picks the mark; the alternatives were drawn for the owner to
 * choose from, and the owner chose the arrow ("I like option B for jump
 * better"); `?jumpicon=chevron|double|hop` wears another for a tab:
 * jumpGlyphKind).  v2.3.3920: the default is `leap`, a figure mid-leap over
 * its motion arc (the design review the owner adopted: "a simple leaping
 * silhouette or a motion arc with an airborne figure"); `?jumpicon=arrow`
 * brings the arrow back for a tab.  `data-icon="jump"` as before, for the probes. */
export const JUMP_GLYPHS = ['chevron', 'arrow', 'double', 'hop', 'leap'];   /* v2.3.3920: leap, the default */
const JUMP_INK = '#F4E4BC', JUMP_GROUND = '#E6AE52', JUMP_EDGE = '#1B1712';
const JUMP_MARKS = {
  /* one bold chevron over the ground (option A, the first default) */
  chevron: { ink: ['M27 60 L50 36 L73 60'], ground: 'M31 78 L69 78' },
  /* the default, the owner's pick (option B): an arrow, shaft and head, off the ground */
  arrow: { ink: ['M50 72 L50 28', 'M32 45 L50 27 L68 45'], ground: 'M31 82 L69 82' },
  /* two chevrons, the second for the second press (the flip) */
  double: { ink: ['M29 50 L50 30 L71 50', 'M29 68 L50 48 L71 68'], ground: 'M31 83 L69 83' },
  /* a hop's arc from the ground and back down */
  hop: { ink: ['M24 70 Q50 6 74 62', 'M62 60 L75 64 L79 50'], ground: 'M18 80 L82 80' },
  /* ═══ v2.3.3920: THE DEFAULT -- A FIGURE MID-LEAP OVER ITS ARC ═══
     The design review the owner adopted: "a simple leaping silhouette or a
     motion arc with an airborne figure".  A parchment stick figure at the top
     of its leap (arms up and forward, the back leg trailing, the front knee
     tucked), the gold arc it rose along curving up from the ground behind it.
     `head` is a filled circle (x, y, r); `ground` here is the arc. */
  leap: {
    ground: 'M10 88 Q16 60 38 54',
    ink: ['M58 31 L50 54', 'M42 24 L57 35 L75 36', 'M50 54 L36 58 L28 71', 'M50 54 L64 63 L60 79'],
    head: [66, 17, 8],
    /* thinner than the arrow's 11 / 17, or the limbs run together at 44 px */
    inkW: 9, edgeW: 15,
  },
};
export function jumpGlyphKind(search) {
  try {
    var q = search != null ? search : pageAddress();
    var m = /(?:^|[?&])jumpicon=([a-z]+)/.exec(q);
    /* v2.3.4130: no ?jumpicon= is the owner's leaping figure, a picture
       (ICON_URL.jump; JumpButton), so null; a drawn mark only when asked */
    return m && JUMP_MARKS[m[1]] ? m[1] : null;
  } catch (e) {
    return null;
  }
}
export function JumpGlyph(props) {
  var s = props.size || 36;
  var mk = JUMP_MARKS[props.kind] || JUMP_MARKS.leap;
  var kids = [];
  var line = function (d, col, w, k) {
    return React.createElement('path', { key: k, d: d, fill: 'none', stroke: col, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' });
  };
  /* the dark edges first, then the marks over them */
  kids.push(line(mk.ground, JUMP_EDGE, 11, 'ge'));
  mk.ink.forEach(function (d, i) { kids.push(line(d, JUMP_EDGE, mk.edgeW || 17, 'ie' + i)); });
  if (mk.head) kids.push(React.createElement('circle', { key: 'he', cx: mk.head[0], cy: mk.head[1], r: mk.head[2] + 3, fill: JUMP_EDGE }));
  kids.push(line(mk.ground, JUMP_GROUND, 6, 'g'));
  mk.ink.forEach(function (d, i) { kids.push(line(d, JUMP_INK, mk.inkW || 11, 'i' + i)); });
  if (mk.head) kids.push(React.createElement('circle', { key: 'h', cx: mk.head[0], cy: mk.head[1], r: mk.head[2], fill: JUMP_INK }));
  return React.createElement('svg', {
    className: 'bt-skin-svg', viewBox: '0 0 100 100', width: s, height: s, 'aria-hidden': 'true',
    'data-icon': 'jump', 'data-jump-glyph': JUMP_MARKS[props.kind] ? props.kind : 'leap',
    style: { display: 'block', pointerEvents: 'none' },
  }, kids);
}
/* ═══ v2.3.3522: THE BLOCK BUTTON WEARS THE OWNER'S SHIELD ═══
 * The owner, playtesting: "Block button needs a new icon."  It drew the 64 px
 * wood shield the WORLD hangs on your arm (/sprites/shields/wood-shield-front
 * .png), stretched to 30 px and pixelated: the one control on the right
 * cluster not in the owner's painted style.  Its face is now the owner's own
 * round gold shield on a gold burst (brotown-rpg-ui-asset-sheet-1.png, cut by
 * tools/ui/cut-owner-icons.py into public/ui/controls/abil-block.webp), drawn
 * as the specials are: it was painted as a whole round button, so only the disc
 * inside the owner's ring is kept and it fills the face inside the game's ring,
 * which still carries the cooldown arc and the lit "shield up" state.  The
 * -grey copy is the cooldown's (never a CSS filter, TRAPS §42).  Shield Bash
 * keeps its own picture (the shield striking), so the two stay two pictures.
 * v2.3.3677: THE SAME SHIELD ON A CALM DISC -- the owner: "I want a different
 * icon for the shield block (the light explosion makes it look like an
 * attach)".  The gold burst is what the attack buttons wear (the sword's
 * special, the volley, Shield Bash's impact), so the owner's shield is lifted
 * off it and set on a still steel-blue disc (cut-owner-icons.py `calm`), the
 * one blue button in the right cluster: guarding, not striking.  The new
 * picture is asked for at the new ?v=, so no phone keeps the old one. */
const BLOCK_ART_V = '2.3.3677';
export function blockArtUrl(grey) {
  return '/ui/controls/abil-block' + (grey ? '-grey' : '') + '.webp?v=' + BLOCK_ART_V;
}
export function BlockFace(props) {
  return faceArt(props.size, blockArtUrl(!!props.grey), { 'data-icon': 'block' });
}
/* v2.3.3721: no 'jump' -- the button wears JumpGlyph, drawn in SVG */
export const ABILITY_ART_URLS = ['whirl', 'special', 'bash', 'burst']
  .reduce(function (a, n) { a.push(abilityArtUrl(n, false), abilityArtUrl(n, true)); return a; }, [])
  /* v2.3.3336: and the three special attacks, warmed with them */
  .concat(['sword', 'bow', 'staff'].reduce(function (a, k) { a.push(specialArtUrl(k, false), specialArtUrl(k, true)); return a; }, []))
  /* v2.3.3522: and the Block button's, lit and grey -- it comes up the moment
     a fight starts with a shield on, never while a loading screen is up */
  .concat([blockArtUrl(false), blockArtUrl(true)]);
function abilityArt(name, props, under) {
  var s = props.size || 28;
  var d = Math.round(s * ABILITY_ART_K);
  var img = React.createElement('img', {
    src: abilityArtUrl(name, !!props.grey), alt: '', draggable: false, width: d, height: d,
    style: {
      position: 'absolute', left: '50%', top: '50%', width: d, height: d,
      transform: 'translate(-50%,-50%)', objectFit: 'contain', pointerEvents: 'none',
    },
  });
  return React.createElement('span', {
    className: 'bt-skin-art', 'data-icon': name,
    style: { position: 'relative', display: 'block', width: s, height: s },
  }, under || null, img);
}

export function TornadoIcon(props) { return abilityArt('whirl', props); }
/* Shield Bash: the owner's shield striking, burst and all -- the wood shield
   alone stays the Block button beside it, so the two are never one picture. */
export function BashIcon(props) { return abilityArt('bash', props); }
/* The burst fires the element of the weapon's gem: the owner's picture is one
   for every element, so a faint ring in the element's colour stays behind it
   (the outer ring of the nova this button drew since v2.3.1734). */
export function NovaIcon(props) {
  var s = props.size || 28;
  var col = props.grey ? '#7D8388' : (props.color || '#8E44AD');
  var ring = React.createElement('svg', {
    className: 'bt-skin-svg', viewBox: '0 0 100 100', width: s, height: s, 'aria-hidden': 'true',
    style: { position: 'absolute', left: 0, top: 0 },
  }, React.createElement('circle', { cx: 50, cy: 50, r: 47, fill: 'none', stroke: col, strokeWidth: 5, opacity: 0.55 }));
  return abilityArt('burst', props, ring);
}

/* A painted icon, sized, never filtered.  `dim` is the greyed states' opacity
   on the grey face (see the header for why it is not grayscale()). */
export function PaintedIcon(props) {
  var s = props.size || 28;
  return React.createElement('img', {
    src: props.src, alt: '', draggable: false, 'data-icon': props.name || undefined,
    width: s, height: s,
    style: {
      display: 'block', width: s, height: s, objectFit: 'contain', pointerEvents: 'none',
      /* the 64px shield is upscaled and wants its pixels; the 256px hero
         icons are DOWNscaled, where nearest-neighbour would only alias */
      imageRendering: props.pixelated ? 'pixelated' : 'auto',
      opacity: props.dim ? 0.45 : 1,
    },
  });
}
