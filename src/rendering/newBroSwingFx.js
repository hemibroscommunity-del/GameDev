/* ═══ v2.3.7165: ?newbro=1, HIS SWORD SWING IN THE GAME (card ART) ═══
 *
 * His swing (./newBro.js HIS SWORD SWING; laid in by
 * tools/art/figure-render/newbro-swing.py), drawn where today's swing is
 * drawn: the effects' swing stand-in (effectsRenderer _updateSwordSwing for
 * yours, _updateRemoteSwordSwings for the other players'), into the same
 * sprites, the real body hidden for the swing as it is today
 * (entityRenderer).  Its own file so the effects gain a call, not a copy of
 * the stand-in's composite. v2.3.7169: body, blade and three optional
 * equipment sheets per facing, all on the painted swing's own cells.
 * The blade always clears the body. It passes under the equipment where
 * the arm is reaching behind it.
 *
 *   - FACING: the swing's own 8-way facing (its live angle, the one today's
 *     sheet is chosen by; else the facing drawn), five drawn and three
 *     mirrored; today's picks one of three sheets by the angle's main axis.
 *   - SIZE AND PLACE: his body exactly as big as his standing, planted where
 *     it stands: the published foot line and height (S._swordFootY,
 *     S._swordBodyH: his standing's rows, entity-look bodyRows) over his
 *     standing's crown-to-feet (SHEET standH), the sprite anchored at his
 *     standing frame's middle and his feet's row in the sheet.
 *   - THE SWORD: grey, tinted to the weapon's metal (weaponTint, as today's
 *     blade), always in front of him (the sheet holds only what of it shows).
 *   - THE CUT THAT FOLLOWS THE THUMB (game/swordFeel.js, v2.3.4800): a cut
 *     the other way from the way his turns (newBroSwingSweep) is the same
 *     frames, made to turn back as today's: facing you or away, the mirrored
 *     figure; from the side or a corner, the frames run back.
 *   - BEFORE HIS HEAD OR NOT (the owner: "Sword needs to be in front of
 *     beard"): in a frame where the strip has the sword over his face, his
 *     crown or his chest under his chin (newBroSwingFront), the sword goes
 *     over his hat, hair and beard; in the rest under them (a blade swung up
 *     behind his head stays under his hat).  It moves only when that changes.
 *   - HEAD PIECES: on his crown in each frame (NEWBRO_SWING_CROWNS), sized as
 *     on his standing (NEWBRO_SWING_TRAIT_MUL), his own beard, no eye style
 *     and no cape (as on his run and standing: newBro.js), through the
 *     effects' placer for any figure's looks (_placeSkillTraitsOnFor).
 *   - (v2.3.7165) HIS BODY IN THE PLAYER'S LOOK: skin, trousers and boots,
 *     as his run's (./newBroLook.js, HIS SWING IN A PLAYER'S LOOK below).
 *
 * No import from the renderers (four-lines rule 3): they hand in what this
 * needs.  QA: window.__btNewBroSwing (the last swing drawn), mp-newbro.
 */
import { NEWBRO_SWING, NEWBRO_SWING_FACINGS, newBroSwingFacing, newBroSwingSheet, newBroSwingSweep, newBroSwingFront, newBroSwingUrls, newBroSwingKey, newBroSize, newBroBeard } from './newBro.js';
import { _STAND_IN_TRAIT_KEYS } from './tables/look.js';
import { clipBoxOrSelf } from './hairClip.js';
import { getEquip } from './gearCatalog.js';
import { gearArtSafe, gearTint } from './gearVariants.js';
import { getShirt } from './traits/shirtCatalog.js';
import { getShirtColor, shirtFill } from './traits/shirtColorCatalog.js';
import { weaponTint } from './traits/materialTints.js';
import { swordCutDir } from '../game/swordFeel.js';
import { getHair } from './traits/hairCatalog.js';
import { getHairColor } from './traits/hairColorCatalog.js';
import { getFacialHair } from './traits/facialHairCatalog.js';
import { getEyewear } from './traits/eyewearCatalog.js';
import { getEyewearColor } from './traits/eyewearColorCatalog.js';
import { getSpecies } from './traits/speciesCatalog.js';
import { getSkin, getPants, getShoes, skinTarget, pantsTarget, shoesTarget } from './playerSkins.js';
import { newBroLookKey, newBroLookAsk, newBroLookHeld, newBroLookOnNew, newBroLookImage } from './newBroLook.js';   /* his swing in a player's look */
import { releaseFrames } from './releaseCanvasTexture.js';
import { getHeadwear } from './traits/headwearCatalog.js';
import { getHatColor } from './traits/hatColorCatalog.js';

/* the 8-way facings by the swing's angle (i x 45 degrees, y down), as the effects' SECTORS8 */
const SECTORS = Object.freeze(['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast']);
/* the 8-way facing of your swing: its live angle as today's sheet is chosen
   by it (entityRenderer v2.3.1071: the aim, the last aim, the swing's own),
   else the facing drawn */
const sector = (a) => SECTORS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
function swingFacing(S) {
  const a = (S._aimAngle != null) ? S._aimAngle : (S._lastAimAngle != null) ? S._lastAimAngle : S._swingAng;
  return (a != null && Number.isFinite(a)) ? sector(a) : S._renderFacing;
}
/* facing you or away, a cut the other way is the mirrored figure (it still faces the same way) */
const FLIPS = Object.freeze({ south: true, north: true });

/** Load the five swing facings, including gear, behind the loading screen
 *  (the preload law: each load joins `preload`, the effects' list the
 *  loading screen waits on).  `load(url)` the effects' image loader (WebP
 *  first), `slice(img, fw, fh, n, key)` their stand-in slicer (cropped),
 *  its frames owned by the renderer `r` (freed with it: r._own).
 *  Each slot holds one set of frames per source facing, shared by all players,
 *  null with the switch off. */
export function loadNewBroSwing(r, load, slice, preload, ver) {
  if (!NEWBRO_SWING) return null;
  const art = { r, slice, ver, looks: new Map() };
  const slots = ['body', 'sword', 'legs', 'chest', 'shirt'];
  for (const slot of slots) art[slot] = Object.create(null);
  for (const src of NEWBRO_SWING_FACINGS) {
    const sh = newBroSwingSheet(src);
    const [body, sword] = newBroSwingUrls(src);
    for (const slot of slots) {
      const url = slot === 'body' ? body : slot === 'sword' ? sword : '/sprites/newbro/gear/' + slot + '/swing-' + src + '.png';
      const key = 'newswing-' + src + (slot === 'body' ? '' : '-' + slot);
      preload.push(load(url + '?v=' + ver).then((img) => {
        if (!r._destroyed) art[slot][src] = r._own(slice(img, sh.w, sh.h, sh.n, key));
      }).catch((err) => console.warn('[' + key + '] load failed', err)));
    }
  }
  /* v2.3.7165: his body in a player's look, as his run's (./newBroLook.js):
     each look newBroLook.js holds, and yours behind the loading screen */
  _art = art;
  newBroLookOnNew(_onNewLook);
  const sT = skinTarget(getSkin()), pT = pantsTarget(getPants()), bT = shoesTarget(getShoes());
  const mine = lookOf(art, newBroLookKey(sT, pT, bT), sT, pT, bT);
  if (mine) preload.push(mine.done);
  return art;
}

/* ═══ v2.3.7165: HIS SWING IN A PLAYER'S LOOK ═══
   His swing's body sheets in a look (the sword is steel: the weapon's
   tint), held while the look is (newBroLook.js: a drop frees them), asked
   by each swing drawn.  Until one is in, his own colours. */
let _art = null;
function _onNewLook(key, sT, pT, bT) { if (_art && !_art.r._destroyed) lookOf(_art, key, sT, pT, bT); }
function lookOf(art, key, sT, pT, bT) {
  const slot = art && key ? newBroLookAsk(key, sT, pT, bT) : null;
  if (!slot) return null;
  let L = art.looks.get(key);
  if (L) return L;
  L = { body: Object.create(null), done: null };
  art.looks.set(key, L);
  slot.drops.push(() => {
    if (art.looks.get(key) === L) art.looks.delete(key);
    for (const k of Object.keys(L.body)) releaseFrames(L.body[k]);
    L.body = Object.create(null);
  });
  L.done = Promise.all(NEWBRO_SWING_FACINGS.map((src) => {
    const sh = newBroSwingSheet(src);
    return newBroLookImage(newBroSwingUrls(src)[0] + '?v=' + art.ver, 'swing-' + src, sT, pT, bT).then((img) => {
      if (!img || art.r._destroyed) return;
      const out = art.r._own(art.slice(img, sh.w, sh.h, sh.n, 'newswing-' + src + '-look'));
      if (newBroLookHeld(key, slot)) L.body[src] = out;
      else releaseFrames(out);   /* dropped while it loaded */
    }).catch(() => {});
  }));
  return L;
}

/* the frame to draw at `p` (0..1 through the swing) in a facing, and the
   sheet, mirror and frame order the cut asks for */
function pick(art, facing, p, cut) {
  if (!facing || !art) return null;
  const src = facing[0];
  let mirror = facing[1];
  const body = art.body[src];
  if (!body || !body.length) return null;
  const n = body.length;
  let back = false;
  if (cut && cut !== newBroSwingSweep(src) * (mirror ? -1 : 1)) {
    if (FLIPS[src]) mirror = !mirror;
    else back = true;
  }
  const f0 = Math.max(0, Math.min(n - 1, Math.floor(p * n)));
  return { src, mirror, back, fi: back ? n - 1 - f0 : f0 };
}

/* All pieces share the body's untrimmed frame, feet and cut direction.
   Only the body has per-look textures. Metal and tee colours use Pixi tint. */
function place(art, at, set, x, footY, bodyH, look, eq, shirt, color) {
  const { src, fi } = at;
  const sh = newBroSwingSheet(src);
  const s = 2 * bodyH / sh.standH;
  function put(sp, frames, tint) {
    if (!sp) return;
    const tex = frames && frames[fi];
    sp.visible = !!tex;
    if (!tex) return;
    sp.texture = tex;
    if (tint != null) sp.tint = tint;
    sp.anchor.set(sh.mid / sh.w, sh.foot / sh.h);
    sp.scale.set(at.mirror ? -s : s, s);
    sp.x = x;
    sp.y = footY;
  }
  put(set.body, look?.body[src] || art.body[src]);
  put(set.weapon, art.sword[src]);
  const legs = gearArtSafe('legs', eq.legs);
  const chest = gearArtSafe('chest', eq.chest);
  const tee = !chest && gearArtSafe('shirt', eq.shirt);
  const rgb = tee && shirtFill(shirt, color);
  put(set.legs, legs && art.legs[src], legs && gearTint(eq.legs));
  put(set.chest, chest && art.chest[src], chest && gearTint(eq.chest));
  put(set.shirt, tee && art.shirt[src], rgb ? (rgb[0] << 16) | (rgb[1] << 8) | rgb[2] : 0xffffff);
  return s;
}

/* The local pool starts with the plate under the greaves. Match the
   peer pool once so both the plate and the tee overlap the waistband.
   On a far-side cut the blade belongs between the body and first piece,
   since the base has transparent openings for the visible blade. */
function orderGear(r, { weapon, legs, chest }, top, { src, fi }) {
  const layer = weapon?.parent;
  if (!layer) return;
  if (layer.getChildIndex(chest) < layer.getChildIndex(legs)) layer.swapChildren(chest, legs);
  const behind = src === 'north' || (src === 'northeast' && fi >= 4) || (src === 'east' && fi === 5);
  r._orderSwingWeapon(weapon, legs, top, behind);
}

/* the sword over his head pieces (`over`) or back just above `home` (the
   layer's piece today's order puts it over: your shirt, their armour), when
   it is not where the frame wants it: a move rebuilds the layer's draw list,
   so it moves only on a change (TRAPS §218).  Returns where it is: 'over',
   'under' or null (no head pieces in its layer). */
function swordOverHead(wsp, home, traits, over) {
  const layer = wsp && wsp.parent;
  if (!layer || !traits) return null;
  let lo = Infinity, hi = -1;
  for (const k of _STAND_IN_TRAIT_KEYS) {
    const t = traits[k] && clipBoxOrSelf(traits[k]);
    if (!t || t.parent !== layer) continue;
    const i = layer.getChildIndex(t);
    lo = Math.min(lo, i);
    hi = Math.max(hi, i);
  }
  if (hi < 0) return null;
  const wi = layer.getChildIndex(wsp);
  if (over && wi < hi) layer.setChildIndex(wsp, hi);
  else if (!over && wi > lo && home && home.parent === layer) layer.setChildIndex(wsp, layer.getChildIndex(home) + (layer.getChildIndex(home) < wi ? 1 : 0));
  const now = layer.getChildIndex(wsp);
  return now > hi ? 'over' : now < lo ? 'under' : null;
}

/* a figure's head pieces as his body wears them: his beard, no eye style, no cape */
function hisLooks(l) {
  return { ...l, facialhair: newBroBeard(l.facialhair, true), facialHairColor: null, eyeStyle: null, eyeColor: null, cape: null };
}

/** Your own swing, his (the effects' _updateSwordSwing, the switch on): `p`
 *  the share of the swing gone (0..1).  Draws into the effects' swing
 *  sprites; their hide at the top of the frame put everything else away. */
export function drawNewBroSwing(r, S, p) {
  const at = pick(r._newSwing, newBroSwingFacing(swingFacing(S), S._swordSwingDir), p, swordCutDir(S));
  if (!at) return;
  /* His movement and cut may face different ways. Undo only the stance
     correction already present in bodyH before sizing the whole cut. */
  const bodyH = (S._swordBodyH != null ? S._swordBodyH / newBroSize('stand', S._renderFacing) : 84)
    * newBroSize('swing', at.src);
  const footY = (S._swordFootY != null) ? S._swordFootY : S.player.y;
  const sp = r.swordSprite, wsp = r.swordWeaponSprite;
  const sT = skinTarget(getSkin()), pT = pantsTarget(getPants()), bT = shoesTarget(getShoes());
  const look = lookOf(r._newSwing, newBroLookKey(sT, pT, bT), sT, pT, bT);   /* v2.3.7165: yours */
  const set = { body: sp, weapon: wsp, legs: r.swordLegsSprite, chest: r.swordChestSprite, shirt: r.swordShirtSprite };
  const eq = { legs: getEquip('legs'), chest: getEquip('chest'), shirt: r._shirtId() };
  const s = place(r._newSwing, at, set, S.player.x, footY, bodyH, look, eq, getShirt(), getShirtColor());
  const w = S.rpg && S.rpg.weapon;
  if (wsp) wsp.tint = weaponTint(w && w.type, w && w.gearBase);
  orderGear(r, set, set.shirt, at);
  r._placeStandInShield(S, r.swordShieldLo, r.swordShieldHi, footY, bodyH);
  r._seatStandInTraits(r.nodeLayer);
  r._placeSkillTraitsOnFor(newBroSwingKey(at.src), sp, at.fi, at.src, at.mirror, hisLooks({
    hair: getHair(), hairColor: getHairColor(), facialhair: getFacialHair(), eyewear: getEyewear(), eyewearColor: getEyewearColor(),
    species: getSpecies(), skin: getSkin(), headwear: getHeadwear(), hatColor: getHatColor(),
  }), r.skillTraits);
  const front = newBroSwingFront(at.src, at.fi);
  const head = swordOverHead(wsp, r.swordShirtSprite, r.skillTraits, front);
  if (typeof window !== 'undefined') {
    window.__btNewBroSwing = {
      facing: swingFacing(S) || null, sheet: at.src, mirror: at.mirror, back: at.back, frame: at.fi, scale: s,
      chest: !!set.chest?.visible, legs: !!set.legs?.visible, shirt: !!set.shirt?.visible,
      body: !!(sp && sp.visible), sword: !!(wsp && wsp.visible), x: sp ? sp.x : null, footY,
      hat: !!(r.skillTraits && r.skillTraits.hat && r.skillTraits.hat.visible), beard: !!(r.skillTraits && r.skillTraits.beard && r.skillTraits.beard.visible),
      swordAbove: !!(wsp && sp && wsp.parent && wsp.parent === sp.parent && wsp.parent.getChildIndex(wsp) > wsp.parent.getChildIndex(sp)),
      front, head, look: !!(look && look.body[at.src] && sp && sp.texture === look.body[at.src][at.fi]),   /* v2.3.7165: drawn in your look */
    };
  }
}

/** Another player's swing, his (the effects' _updateRemoteSwordSwings, the
 *  switch on): drawn into their swing set, sized and planted off their own
 *  standing (S._peerStandGeom, as theirs is today), and their id added to
 *  `active` (the sets the effects keep shown).  Nothing drawn when it
 *  cannot be (their standing not measured this frame, his art not in): never
 *  today's swing in its place, which is not loaded beside his. */
export function drawNewBroSwingPeer(r, S, id, o, p, ang, active) {
  const g = S._peerStandGeom && S._peerStandGeom.get(id);
  if (!g || !(g.bodyH > 0) || !Number.isFinite(g.footY)) return false;
  const at = pick(r._newSwing, newBroSwingFacing(sector(ang), null), p, 0);   /* the relay carries no cut: as drawn, as today's */
  if (!at) return false;
  const set = r._ensureRemoteSwordSet(id);
  set.jogLegs.visible = set.jogLegsGear.visible = false;
  const sT = skinTarget(o.skin), pT = pantsTarget(o.pants), bT = shoesTarget(o.shoes);
  const look = lookOf(r._newSwing, newBroLookKey(sT, pT, bT), sT, pT, bT);
  const eq = o.equip || {};
  const shirt = eq.shirt !== undefined ? eq.shirt : (o.shirt && o.shirt !== 'none' ? 'tshirt' : 'none');
  const bodyH = g.bodyH / newBroSize('stand', g.dir) * newBroSize('swing', at.src);
  place(r._newSwing, at, set, o.renderX ?? o.x, g.footY, bodyH, look,
    { legs: eq.legs, chest: eq.chest, shirt }, o.shirt || 'tshirt', o.shirtColor);
  set.weapon.tint = weaponTint(o.wpnType, o.wpnMat);
  orderGear(r, set, set.chest, at);
  r._placeSkillTraitsOnFor(newBroSwingKey(at.src), set.body, at.fi, at.src, at.mirror, hisLooks({
    hair: o.hair, hairColor: o.hairColor, facialhair: o.facialhair, eyewear: o.eyewear, eyewearColor: o.eyewearColor,
    species: o.species, skin: o.skin, headwear: o.headwear, hatColor: o.hatColor,
  }), set.traits);
  swordOverHead(set.weapon, set.chest, set.traits, newBroSwingFront(at.src, at.fi));
  active.add(id);
  return true;
}

/* the effects' stand-in tables, his swing's rows (newBro.js), handed on so the effects import one file for his swing */
export { NEWBRO_SWING_CROWNS, NEWBRO_SWING_TRAIT_MUL } from './newBro.js';
