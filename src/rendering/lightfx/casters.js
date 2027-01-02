/* ═══ v2.3.2710: WHO CASTS A SHADOW, AND WHERE THEIR FEET ARE ═══
 *
 * The shadow system (shadows.js) is given a list of figures -- a ground point
 * and the sprites that make up the figure this frame -- and this file is the
 * only place that knows where those live.  Three things make that less
 * obvious than it sounds, and each is handled here rather than by editing
 * the renderers that own the sprites:
 *
 *   1. A PLAYER FIGURE IS ~20 SPRITES in one display container (body regions,
 *      armour layers, hair, hat, cape, weapon, shield), plus a `_uiLayer` of
 *      name plate and bars that must cast nothing.  So a display is walked for
 *      every visible Sprite, skipping that one subtree.
 *   2. DURING A SWING, A BOW SHOT OR A GATHER THE DISPLAY IS HIDDEN and a
 *      stand-in figure is drawn by the effects renderer instead -- loose
 *      sprites in the node / gesture layers.  Following only the display would
 *      blink the shadow off on every attack.  The stand-ins are listed below
 *      by the names the effects renderer gives them; a pose not listed here
 *      falls back to shadows.js's short HOLD instead of a flicker, and
 *      mp-lightfx asserts every listed name still exists.
 *   3. EACH KIND OF FIGURE STANDS ON THE GROUND DIFFERENTLY.  A player body is
 *      centred on its frame with the feet a known offset below the origin
 *      (figureFeetY, entityRenderer); a monster's body sprite and an NPC's
 *      figure are anchored AT their feet (the slime on its base row,
 *      SLIME_BASE_ROW), so their anchor point is the ground point -- the
 *      lesson of the slime shadow the owner had removed for sitting "way
 *      beneath the monster" (v2.3.1704).
 */
import { Sprite } from 'pixi.js';
import { figureFeetY, figureFeetX } from '../systems/entityRenderer.js';   /* v2.3.3392: + the x an emoting figure stands at */
import { wheelObjectCasters } from '../wheelObjects.js';   /* v2.3.3000: the Wheel's objects cast */
import { farmCasters } from '../farmWorld.js';   /* v2.3.3136 */
import { wheelDoorCasters } from '../wheelDoors.js';   /* v2.3.3566: a dungeon mouth's mound */
import { MONSTER_VARIANTS } from '../../data/monsterVariants.js';   /* v2.3.4493: a look's `feetRow` */
import { deathGroundLift } from '../../game/frameFoot.js';   /* v2.3.6209: a dying body's frame's own ground */

/* The local player's stand-in sprites on the effects renderer.  NOT every
   sprite it owns: `slashSprite` is the sword's arc effect, light rather than
   body, and the cue graphics are not sprites at all. */
export const SELF_STAND_IN_FIELDS = [
  'chopSprite', 'gestureToolSprite', 'gestureFoodSprite', 'chopLegsSprite', 'chopShirtSprite', 'chopChestSprite',
  'cookSprite', 'cookLegsSprite', 'cookShirtSprite', 'cookChestSprite',
  'fireSprite', 'fireLegsSprite', 'fireShirtSprite', 'fireChestSprite',
  'swordShieldLo', 'swordJogLegsSprite', 'swordJogLegsGearSprite', 'swordSprite', 'swordChestSprite',
  'swordLegsSprite', 'swordShirtSprite', 'swordWeaponSprite', 'swordShieldHi',
  'bowShieldLo', 'blockOffHandLo', 'bowJogLegsSprite', 'bowJogLegsGearSprite', 'bowSprite', 'bowChestSprite',
  'bowLegsSprite', 'bowShirtSprite', 'bowWeaponSprite', 'bowShieldHi', 'blockOffHandHi',
];
/* ...plus the trait set they share (hair, hat, cape...), and the three
   per-peer stand-in pools, which are id -> nested objects of sprites. */
export const SELF_STAND_IN_SETS = ['skillTraits'];
export const PEER_STAND_IN_MAPS = ['_remoteSwordSprites', '_remoteBowSprites', '_remoteSkillSprites'];
/* v2.3.2749: a prop whose footprint is at least this deep (world px) is a
   BUILDING, and casts column by column (see the props block below): its tall
   parts -- roofs, towers, signs -- stand at the back.  Measured on the town,
   not assumed: the fountain (95) and the market stall (74) were tried that way
   too and lost their shadows, because their tall part stands in the MIDDLE
   (the fountain's spout) and the column model sent it to the back, where the
   prop itself hid it.  They cast as billboards, which pictured right.  The
   shallowest real building is the bank, at 154. */
const DEEP = 120;

/* Every visible Sprite under `node`, skipping the UI layer.  Invisible
   branches are skipped whole -- a hidden stand-in set costs one check. */
function walkDisplay(node, out, skip) {
  const kids = node.children;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    /* v2.3.3459: and a box the figure's drawing leaves out -- a stencil mask
       clipping the hair (hairClip.js): its silhouette is shown, but only into
       the stencil, and casts nothing */
    /* v2.3.6206: and a part of the HUD that is not the figure's: the mana
       and energy bars (entityRenderer mkBlocks), whose soft dark patch the
       owner saw on the ground beside them (2026-11-25) */
    if (!k.visible || k === skip || k.includeInBuild === false || k._castsNoShadow === true) continue;
    if (k instanceof Sprite) out.push(k);
    if (k.children && k.children.length) walkDisplay(k, out, skip);
  }
}

/* Sprites held in a plain object tree ({ body, legs, traits: { hair, ... } }),
   the shape the effects renderer keeps its stand-in sets in. */
function walkSet(obj, out, depth) {
  if (!obj || depth > 3) return;
  for (const k in obj) {
    const v = obj[k];
    if (!v || typeof v !== 'object') continue;
    if (v instanceof Sprite) { if (v.visible && !v.destroyed) out.push(v); }
    else if (!v.children) walkSet(v, out, depth + 1);
  }
}

function peerStandIns(fx, id, out) {
  if (!fx) return;
  for (let i = 0; i < PEER_STAND_IN_MAPS.length; i++) {
    const m = fx[PEER_STAND_IN_MAPS[i]];
    if (m && typeof m.get === 'function') walkSet(m.get(id), out, 0);
  }
}

function selfStandIns(fx, out) {
  if (!fx) return;
  for (let i = 0; i < SELF_STAND_IN_FIELDS.length; i++) {
    const s = fx[SELF_STAND_IN_FIELDS[i]];
    if (s && s.visible && !s.destroyed) out.push(s);
  }
  for (let i = 0; i < SELF_STAND_IN_SETS.length; i++) walkSet(fx[SELF_STAND_IN_SETS[i]], out, 0);
}

// v2.3.7534. The fitted host replaces all visible figure parts on a
// submitted draw, including unnamed layers. Reuse the exact caster walk
// so world labels, bars, shadows and non-casting particles stay untouched.
export function collectLocalParts(pd, fx, out) {
  walkDisplay(pd, out, pd._uiLayer);
  selfStandIns(fx, out);
}

const MONSTER_CELL = 256;   /* a look's cell (liveScalePx is measured against it) */

/**
 * The figures that cast a shadow this frame.
 * @returns {Array<{key, px, py, sprites, alive}>}
 */
/* QA/pictures (v2.3.2749): props and nodes off, figures on -- how the game
   looked before the world cast, on the same frame, for a fair before/after. */
let _worldCasts = true;
export function setWorldCasts(on) { _worldCasts = !!on; }

function _takeRec(recPool, idx) {
  let r = recPool[idx];
  if (!r) r = recPool[idx] = { key: '', px: 0, py: 0, sprites: null, present: true, standIns: 0, flat: null, noHold: false, depth: null };
  r.present = true;
  r.standIns = 0;
  r.flat = null;
  r.noHold = false;
  r.depth = null;
  return r;
}

function _takeOneSpr(oneSprPool, idx, sp) {
  let a = oneSprPool[idx];
  if (!a) a = oneSprPool[idx] = [sp];
  else a[0] = sp;
  return a;
}

export function collectCasters(S, er, fx, zone) {
  if (!er) return [];
  /* v2.3.7193: reuse caster output array, caster records, and sprite lists per
     renderer instance (eliminates ~400-500 object/array allocations per daytime
     frame with zero module-level mutable state). Non-player casters never swap
     to stand-ins so they pass noHold: true. */
  let pools = er._casterPools;
  if (!pools) {
    pools = er._casterPools = { out: [], rec: [], one: [], self: [], peer: [] };
  }
  const out = pools.out;
  const recPool = pools.rec;
  const onePool = pools.one;
  const selfSprites = pools.self;
  const peerPool = pools.peer;
  out.length = 0;
  let ri = 0, oi = 0, pi = 0;

  /* you */
  const pd = er.playerDisplay;
  /* v2.3.3003: not while you swim -- only your head is out of the water
     (rendering/swimFx.js marks the figure with how far under it is) */
  if (pd && !pd.destroyed && S && S.player && !(pd._swimK > 0)) {
    const sprites = selfSprites;
    sprites.length = 0;
    if (pd.visible) walkDisplay(pd, sprites, pd._uiLayer);
    const own = sprites.length;
    selfStandIns(fx, sprites);
    const r = _takeRec(recPool, ri++);
    r.key = 'self'; r.px = figureFeetX(pd); r.py = figureFeetY(pd);
    r.sprites = sprites; r.standIns = sprites.length - own;
    out.push(r);
  }

  /* other players in this zone */
  const others = (S && S.others) || null;
  if (er.otherPlayerDisplays) {
    for (const [id, d] of er.otherPlayerDisplays) {
      if (!d || d.destroyed || d._swimK > 0) continue;   /* v2.3.3003: a swimmer casts nothing */
      const o = others && others[id];
      const here = !!(o && (o.zone || o.z || 'town') === zone && !o._isDead);
      let sprites = peerPool[pi];
      if (!sprites) sprites = peerPool[pi] = [];
      sprites.length = 0;
      if (d.visible) walkDisplay(d, sprites, d._uiLayer);
      peerStandIns(fx, id, sprites);
      if (!sprites.length && !here) continue;
      pi++;
      const r = _takeRec(recPool, ri++);
      r.key = 'p:' + id; r.px = figureFeetX(d); r.py = figureFeetY(d);
      r.sprites = sprites; r.present = here;
      out.push(r);
    }
  }

  /* NPCs: one figure sprite, anchored at the feet */
  if (er.npcDisplays) {
    for (const [id, d] of er.npcDisplays) {
      const f = d && !d.destroyed && d.visible && d._fig;
      if (!f || !f.visible) continue;
      const r = _takeRec(recPool, ri++);
      r.key = 'n:' + id;
      r.px = d.x + f.x * d.scale.x;
      r.py = d.y + f.y * d.scale.y;
      r.sprites = _takeOneSpr(onePool, oi++, f);
      r.noHold = true;
      out.push(r);
    }
  }

  /* monsters: the body sprite only -- the stun-star ring over a dazed
     monster, the procedural circle and the hp heart are not the monster */
  if (er.monsterDisplays) {
    for (const [id, d] of er.monsterDisplays) {
      const b = d && !d.destroyed && d.visible && d._spriteBody;
      if (!b || !b.visible) continue;
      /* ═══ v2.3.4493: A LOOK WHOSE FEET ARE NOT ON ITS CELL'S BOTTOM ROW ═══
         The owner: "the water frogs currently have floating shadows and need fixed."  A look's body
         (MONSTER_VARIANTS) is anchored at the BOTTOM of its 256 px cell, and rule 3 above took that
         for its feet -- but the frog's strips were cut with "feet on row 231" (docs/specs/
         water-frog.md: room under them for a hop toward you), 24 empty rows.  At its size that is
         17 px of nothing between the frog and the point its shadow hangs from: the shadow began
         under the frog, not at it.  A look says where its feet are (`feetRow`: the first empty row
         under them at rest), and the ground point is that row -- so the shadow starts at the feet
         and stays there while a hop lifts the body.  The body is not moved: its place, its bar and
         its hit circle are where they were. */
      const v = d._variantKey ? MONSTER_VARIANTS[d._variantKey] : null;
      /* v2.3.6209: ...and a DYING body's frame says its own: a death strip is cut at its own scale and
         place, and the skeleton's first frame ends on row 126 of 256 -- its shadow hung ~110 px under
         it, "far too low" (the owner).  src/game/frameFoot.js. */
      const own = deathGroundLift(b);
      const pad = own >= 0 ? own * d.scale.y
        : v && v.feetRow > 0 && v.feetRow < MONSTER_CELL ? (MONSTER_CELL - v.feetRow) * Math.abs(b.scale.y) * d.scale.y : 0;
      /* v2.3.4511: ...and a squat look's shadow is its footprint (`shadowFlat`), not cast like a standing
         figure's: the owner, of the frog's once it hung from the feet, "The water frog shadow is too
         far south of the sprite" (shadows.js) */
      const r = _takeRec(recPool, ri++);
      r.key = 'm:' + id;
      r.px = d.x + b.x * d.scale.x;
      r.py = d.y + b.y * d.scale.y - pad;
      r.sprites = _takeOneSpr(onePool, oi++, b);
      r.flat = v && v.shadowFlat ? v.shadowFlat : null;
      r.noHold = true;
      out.push(r);
    }
  }

  /* ═══ v2.3.2749: THE WORLD CASTS TOO ═══
     Owner: "Add shadows to props and monsters."  Listed LAST so the figures
     keep the probe's first slots (stats.list is capped).

     A thin prop -- a lamp, a bench, a rock, a pine -- is a billboard like a
     figure: one projection, pivoted a little behind its base (the middle of
     its shallow footprint), so the top of it falls away from the sun.

     A BUILDING IS NOT A BILLBOARD.  Its picture is a front wall with roofs
     and towers above that stand over ground up to 220 px further back, and
     one pivot for all of it put the auction house's back-left tower's shadow
     on the cobble in front of its SUNLIT left wall (seen in the first
     pictures, v2.3.2749).  Anything with a footprint deeper than DEEP gets
     the column-by-column projection instead (shadows.js placeDepth), once
     its base has been read off its art -- a frame or two after the zone
     loads, and until then it casts nothing rather than cast wrong.

     Gather nodes (trees, ore) pivot on their DRAWN base: their frames carry
     a transparent margin below the art (effectsRenderer NODE_ART_BASE). */
  if (!_worldCasts) return out;
  if (er.propDisplays) {
    for (const [id, spr] of er.propDisplays) {
      if (!spr || spr.destroyed || !spr.visible) continue;
      const g = spr._propGround;
      const fp = g && g.fp;
      if (fp && fp.y1 - fp.y0 >= DEEP) {
        /* v2.3.2817: with the pieces worldLife cut out of it (the signs, the
           flags), which cast through the same columns -- shadows.js
           _placePieces */
        if (g.bottoms) {
          const r = _takeRec(recPool, ri++);
          r.key = 'prop:' + id;
          r.sprites = null;
          r.noHold = true;
          let dep = r._dep;
          if (!dep) dep = r._dep = { spr: null, g: null, back: 0, pieces: null };
          dep.spr = spr; dep.g = g; dep.back = fp.y0; dep.pieces = spr._lifePieces || null;
          r.depth = dep;
          out.push(r);
        }
        continue;
      }
      const r = _takeRec(recPool, ri++);
      r.key = 'prop:' + id;
      r.px = spr.x; r.py = fp ? (fp.y0 + fp.y1) / 2 : spr.y;
      r.sprites = _takeOneSpr(onePool, oi++, spr);
      r.noHold = true;
      out.push(r);
    }
  }
  const nodes = S && S.gatherNodes;
  if (nodes && nodes.length) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const s = n && n._pixiSprite;
      if (!s || s.destroyed || !s.visible || !s._groundDy) continue;   /* a fishing hole lies flat: no base, no shadow */
      const r = _takeRec(recPool, ri++);
      r.key = 'node:' + (n.id != null ? n.id : i);
      r.px = s.x; r.py = s.y + s._groundDy;
      r.sprites = _takeOneSpr(onePool, oi++, s);
      r.noHold = true;
      out.push(r);
    }
  }
  /* v2.3.3000: the Wheel's trees, rocks, props and buildings -- the
     billboards and the column-by-column buildings, as the props above
     (wheelObjects.js wheelObjectCasters); nothing outside the Wheel */
  wheelObjectCasters(out);
  /* v2.3.3566: and a dungeon mouth's mound, where the owner has drawn one
     (wheelDoors.js) -- column by column from its foot, as a building */
  wheelDoorCasters(out);
  /* v2.3.3136: your farm's barn, props, trees and crops (farmWorld.js) */
  farmCasters(out);
  return out;
}
