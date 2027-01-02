import { heroLabels } from '../../../data/heroLabels.js';
import { plainSource } from '@/rendering/bronze/plain.mjs';
import {starterShown,watchStarter} from '@/rendering/bronze/starter.mjs';
import { starterFigure } from '@/rendering/bronze/appearance.mjs';
import { onBroStyleChange } from '../../../game/broStyle.js';
import { getShirt, onShirtChange } from '@/rendering/traits/shirtCatalog.js';
import { wornShirt } from '@/rendering/traits/shirtStyles.js';
import { newBroPortrait } from '@/rendering/newBro.js';
import { getEyewearColor, onEyewearColorChange, eyewearColorTarget } from '@/rendering/traits/eyewearColorCatalog.js';
import React from 'react';
import { drawCharacterPortrait } from '@/rendering/characterPortrait.js';
import { getSkin, getPants, getShoes, onSkinChange, onPantsChange, onShoesChange } from '@/rendering/playerSkins.js';
import { getHair, onHairChange } from '@/rendering/traits/hairCatalog.js';
import { getHairColor, onHairColorChange, hairColorTarget } from '@/rendering/traits/hairColorCatalog.js';
import { getFacialHair, onFacialHairChange } from '@/rendering/traits/facialHairCatalog.js';
import { getFacialHairColor, onFacialHairColorChange, facialHairColorTarget } from '@/rendering/traits/facialHairColorCatalog.js';
import { getHeadwear, onHeadwearChange } from '@/rendering/traits/headwearCatalog.js';
import { getEyewear, onEyewearChange } from '@/rendering/traits/eyewearCatalog.js';   /* v2.3.2361 */
import { getEyeStyle, onEyeStyleChange } from '@/rendering/traits/eyeStyleCatalog.js';   /* v2.3.2643 */
import { getSpecies, onSpeciesChange } from '@/rendering/traits/speciesCatalog.js';   /* v2.3.2682 */
import { getHatColor, onHatColorChange, hatColorTarget } from '@/rendering/traits/hatColorCatalog.js';
import { getShirtColor, onShirtColorChange, shirtColorTarget } from '@/rendering/traits/shirtColorCatalog.js';
import { getEyeColor, onEyeColorChange } from '@/rendering/traits/eyeColorCatalog.js'; /* v2.3.1928 */
import { getEquip, onEquipChange } from '@/rendering/gearCatalog.js';
import { SAY } from '@/data/say/characterView.js';   /* v2.3.6343: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';

/* ═══ v2.3.1815: YOUR CHARACTER, ON THE EQUIP SCREEN ═══
 *
 * Owner: "On the character equip menu find space to put as large view of the
 * character as possible to fit inside the space.  Should show armor worn etc
 * if player is wearing it." — and, on which pose: "Southwest idle view".
 *
 * WHY SOUTHWEST IS THE RIGHT ONE TO ASK FOR, and why it costs nothing extra:
 * it is the three-quarter facing, so it shows the front of the torso AND the
 * side of the pauldron — the two places armour actually reads — where south
 * flattens the shoulder and east hides the chest. drawCharacterPortrait
 * already carries a per-direction zoom table with southwest in it, so the
 * figure is sized for this angle rather than cropped into it.
 *
 * NOT A SECOND RENDERER.  This draws through drawCharacterPortrait, the same
 * compositor the character creator uses, extended in this version to carry
 * worn armour. Building a separate one would have meant re-deriving the
 * layer order, the recolour pipeline and the trait anchors — three things
 * that are already correct in one place and would drift apart in two.
 *
 * IDLE, NOT ANIMATED, and that is a deliberate limit rather than an
 * oversight: frame 0 of the stand strip is the rest pose. An idle CYCLE here
 * would mean a rAF loop repainting a canvas that sits above the WebGL world
 * canvas — the exact per-frame overlay work v2.3.1808 removed from
 * QuestCoach after the owner reported a slowdown. A still figure costs one
 * draw when something changes and nothing at all while you read the screen.
 */

/* The portrait composites at 256 and the figure occupies most of it, so the
   canvas is square and the caller gives it whatever box it can spare. */
/* ═══ v2.3.1842: THE COMPACT CROP ═══
 * Owner: "keep the character size but make it a super compact rectangle
 * around the character to make way more room."
 *
 * The compositor works in a 256 SQUARE because that is the frame the sprite
 * sheets are cut in — but a standing person is narrow, so most of that width
 * is empty and the well around it was reserving all of it.  MEASURED with the
 * kit on (mp-heroview logs the painted bbox): the figure spans 43.8% of the
 * canvas width and its centre sits at 48.3%, a little left of the frame's
 * middle because the sword hangs on that side.
 *
 * So the canvas keeps its size — the character does not shrink, which is the
 * part the owner wants kept — and the WELL is narrowed to a window over it,
 * with the canvas slid so the figure lands in that window.  52% leaves a
 * margin either side of the measured 43.8% so a wider pose or a bigger shield
 * does not clip; mp-heroview asserts the figure still fits.
 */
export const FIGURE_W_FRAC = 0.52;   /* window width, as a fraction of `size` */
const FIGURE_CX_FRAC = 0.483;        /* measured centre of the painted figure */
/* ═══ v2.3.3577: A MIRRORED FACING CENTRES ON THE OTHER SIDE ═══
   The owner: "In the preview of the character on the equipment tab actually
   make the character face southeast instead of southwest."  Southeast is the
   southwest art flipped about the frame's middle (characterPortrait.js
   _DMAP), so the measured centre flips with it: 48.3% from the left becomes
   48.3% from the right, the sword hanging on the other side.  West and
   northwest are mirrored the same way. */
const MIRRORED_DIRS = { southeast: 1, west: 1, northwest: 1 };
function figureCx(dir) { return MIRRORED_DIRS[dir] ? 1 - FIGURE_CX_FRAC : FIGURE_CX_FRAC; }
/* v2.3.2986: the crop's two numbers, for a caller that lays its own layers
   over the figure (StatDemo's fighter) -- computed here, once, from the same
   constants the crop below uses. */
export function cropWidth(size) { return Math.round(size * FIGURE_W_FRAC); }
export function cropShift(size, dir) { return Math.round(size * figureCx(dir) - cropWidth(size) / 2); }

/* v2.3.2986: the wardrobe subscription and the option list, lifted out of
   the component unchanged so StatDemo's fighter can draw the SAME figure
   (its staff-kick frames, and the rev its attack captures key on) without a
   second copy of either -- a second list is how a figure comes to wear one
   thing in the window and another in the world. */
export function useWardrobeRev() {
  /* Bumped by every catalog subscription below; the draw effect keys on it.
     A counter rather than the values themselves because there are twelve
     sources and comparing them all would be more code than redrawing. */
  const [rev, bump] = React.useReducer((n) => n + 1, 0);

  React.useEffect(() => {
    /* Every wardrobe store this figure reads from.  Missing a subscription
       does not break the picture — it makes it STALE, which is worse,
       because the screen you change your gear on would keep showing the old
       gear and look like the change did not take. */
    const offs = [
      onBroStyleChange, onSkinChange, onPantsChange, onShoesChange,
      onHairChange, onHairColorChange,
      onFacialHairChange, onFacialHairColorChange,
      onHeadwearChange, onHatColorChange,
      onShirtColorChange, onEyeColorChange,   /* v2.3.1928 */
      onShirtChange, onEyewearColorChange, onEyewearChange,   /* v2.3.2361 */
      onEyeStyleChange,   /* v2.3.2643: subscribed in the same change that added the read (the v2.3.1835 lesson) */
      onSpeciesChange,   /* v2.3.2682: same lesson */
    ].map((sub) => { try { return sub(bump); } catch (e) { return null; } });
    for (const slot of ['chest', 'legs', 'shoulders', 'shirt']) {
      try { offs.push(onEquipChange(slot, bump)); } catch (e) { /* slot may not exist */ }
    }
    return () => offs.forEach((f) => { try { f && f(); } catch (e) { /* ignore */ } });
  }, []);
  return rev;
}

/** The local player's portrait options: every wardrobe store, read now. */
export function localPortraitOpts(dir, weapon, shield, extra) {
  const hair = getHair();
  const weaponNow = weapon || null;
  const shieldNow = shield || null;
  return {
    dir: dir || 'southwest',
    skin: getSkin(), pants: getPants(), shoes: getShoes(),
    hair,
    hairColor: !newBroPortrait(extra) && hair === 'long' ? null : hairColorTarget(getHairColor()),
    facialHair: getFacialHair(), facialHairColor: facialHairColorTarget(getFacialHairColor()),
    headwear: getHeadwear(), hatColor: hatColorTarget(getHatColor(), getHeadwear()), /* v2.3.1927 */
    eyeColor: getEyeColor(),
    eyewear: getEyewear(),
    eyewearColor: eyewearColorTarget(getEyewearColor(), getEyewear()),
    eyeStyle: getEyeStyle(),   /* v2.3.2643 */
    species: getSpecies(),   /* v2.3.2682 */
    shirt: wornShirt(getEquip('shirt'), getShirt()), shirtColor: shirtColorTarget(getShirtColor()),
    gear: { chest: getEquip('chest'), legs: getEquip('legs'), shoulders: getEquip('shoulders') },
    /* v2.3.1841 (owner: "It should also reflect the currently equipped items
       (like sword and shield) but right now it doesn't").  These come from
       the RPG state rather than the wardrobe catalogs — a weapon is not a
       cosmetic, and getEquip has no slot for it.  Passed as the live objects
       so the portrait can resolve the per-facing art and the grip. */
    weapon: weaponNow, shield: shieldNow,
    /* No groundShadow: the creator floats its figure on painted art where a
       contact shadow grounds it. Here it sits in a slate well, and a shadow
       with no floor under it reads as a smudge. */
    scale: Math.round((typeof window !== 'undefined' && window.devicePixelRatio) || 1),
    ...(extra || null),
  };
}

/* v2.3.2230: `dir` is a PROP now, defaulting to the southwest this view has
   always drawn.  The Equipment screen's three-quarter facing was an owner
   pick (see the header) and is untouched; StatDemo needs the opposite one,
   because its scene puts a slime on the RIGHT and a hero facing away from
   the thing about to hit him reads as a bug -- which is exactly how the
   owner reported it. */
export const CharacterView = ({ size, weapon, shield, crop, dir, weaponOut, onDrawn }) => {
  const starter = React.useSyncExternalStore(watchStarter, starterShown, starterShown);
  const ref = React.useRef(null);
  const rev = useWardrobeRev();

  /* v2.3.7185: cap composite scale to the canvas's rendered device pixels so
     small dashboard boxes (e.g. GearTab ~60-110 CSS px) don't hold a 768x768
     (2.25 MB) backing store while staying >= 1:1 with screen pixels.
     Depend on backing `scale` rather than CSS `size` so layout adjustments
     (e.g. ELO/ATK/DEF column arriving in OneBroCard) never cancel an in-flight
     draw for identical backing resolution. */
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const scale = size > 0 ? Math.min(3, Math.max(1, Math.ceil((size * dpr) / 256))) : Math.round(dpr);

  React.useEffect(() => {
    let alive = true;
    let retryTimer = 0;
    const cv = ref.current;
    if (!cv) return undefined;
    /* v2.3.2986: `weaponOut` leaves the held weapon out of the figure and
       reports where it goes instead (__btWeaponPlace -- the staff kicks as its
       own layer); `onDrawn` hands the finished canvas to a caller that needs
       to know where the figure landed on it (__btFigure) -- StatDemo plants
       its attack frames on those feet. */
    const opts = localPortraitOpts(dir, weapon, shield, weaponOut ? { scale, weaponOut: true } : { scale });
    const controller = new AbortController();
    const run = (attempt) => {
      drawCharacterPortrait(cv, opts)
        .catch(() => { /* a missing sheet degrades to a bare figure, never a throw */ })
        .then(() => {
          if (!alive) return;
          if (!cv.__btPainted && attempt < 1) {
            retryTimer = setTimeout(() => { if (alive) run(attempt + 1); }, 500);
            return;
          }
          if (onDrawn) onDrawn(cv);
        });
    };
    if (plainSource && !onDrawn) {
      const label = () => {
        if (!alive) return;
        cv.width = cv.height = 256 * scale;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = 'white'; ctx.textAlign = 'center';
        ctx.font = 'bold ' + 21 * scale + 'px sans-serif';
        ctx.fillText(heroLabels.player, cv.width / 2, cv.height / 2);
      };
      if (!starter || shield) label();
      else starterFigure(cv, opts.dir, controller.signal, scale)
        .then(drawn => { if (!drawn) label(); }).catch(label);
    }
    else if (!starter || (starter==='plain' && (weapon || weaponOut)) || shield || onDrawn) run(0);
    else starterFigure(cv, opts.dir, controller.signal, scale)
      .catch(() => false)
      .then(drawn => { if (alive && !drawn) run(0); });
    return () => { controller.abort(); alive = false; if (retryTimer) clearTimeout(retryTimer); };
    /* The weapon and shield materials drive their art. The server replaces
       the objects on each delta, so key on the values that change the drawing. */
  }, [starter, rev, scale, dir, weapon && (weapon.id || weapon.type), weapon && weapon.gearBase, !!shield, shield && shield.gearBase, !!weaponOut]);   /* v2.3.2230: dir joins the deps -- a facing the effect never re-reads is a facing that silently sticks */

  const winW = crop ? cropWidth(size) : size;
  /* Slide the canvas so the figure's measured centre lands in the window's
     centre.  Without this the window would show the frame's middle, which is
     not where the figure is. */
  const shift = crop ? cropShift(size, dir) : 0;   /* v2.3.3577: by the facing drawn */
  const canvasEl = (
    <canvas
      ref={ref}
      /* No width/height attributes: drawCharacterPortrait force-sets the
         backing store (and supersamples it by devicePixelRatio), so setting
         them here would be overwritten on the first draw and misleading to
         read. CSS owns the displayed size only. */
      aria-label={say(SAY, 'characterView.figure')}
      style={{ width: size, height: size, display: 'block', imageRendering: 'auto',
        marginLeft: -shift }}
    />
  );
  if (!crop) return canvasEl;
  return (
    <div style={{ width: winW, height: size, overflow: 'hidden', flex: 'none' }}>
      {canvasEl}
    </div>
  );
};
