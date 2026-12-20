/* ═══ v2.3.6200: townsfolk's leaves from entityRenderer.js (card EN, grand plan 5.5, M's line 8) ═══
 *
 * Top-level functions of src/rendering/systems/entityRenderer.js that read
 * no `this` and reach no module state, moved VERBATIM (only `export` and
 * the imports are new), with the constants they read; imported back by the
 * same names.  A leaf imports nothing from the renderers (four-lines'
 * IMPORT_CYCLE_FILES has no room).  The census: part 5 of
 * docs/plan/census/M-tables.md (tools/dev/render-code-census.mjs).
 */
import { NPC_DIRS_8, NPC_FRAME_FEET_Y, NPC_FRAME_TOP_Y, NPC_SPRITE_SCALE, NPC_WALK_PX_PER_FRAME, QUEST_BADGE_R } from '../tables/townsfolk.js';
import { PLAYER_SIZE_MULT } from '../tables/look.js';
import { jogStride } from '../playerSprites.js';
import { sw } from '@/game/switches.js';   /* v2.3.7123: `?litfolk=0` */
import { getLookBodyFrame, getLookMarksFrame, folkMarksAsk } from '../playerSkins.js';   /* v2.3.7123: the townsfolk with drawings, lit */
import { lookPaletteWanted } from '../lookPalette.js';   /* v2.3.7123 */

/* ── v2.3.6200: level 0 ── */
/* v2.3.7179: townsfolk dress and turn like peers, but each already has a
   plate of his own. Keep the same layer order and anchors without creating
   a second plate, duel bars, weapons or block/armor art for every vendor. */
export function createFolkFigure(Container, Sprite, shade) {
  const folk = new Container();
  folk.label = 'npc_folk';
  function layer(key, centered = false) {
    const sprite = new Sprite();
    if (centered) sprite.anchor.set(0.5, 0.5);
    sprite.visible = false;
    folk[key] = sprite;
    folk.addChild(sprite);
  }
  layer('_capeBackSprite', true);
  layer('_spriteBody', true);
  layer('_gearShirt', true);
  layer('_facialHairSprite');
  layer('_hairSprite');
  layer('_hairMask', true);
  layer('_capeSprite', true);
  layer('_capeHoodMask', true);
  layer('_speciesSprite');
  layer('_eyeStyleSprite');
  layer('_eyewearSprite');
  layer('_headwearSprite');
  folk._vShadeRef = folk._spriteBody;
  folk._vShadeKids = shade;
  return folk;
}
export const NPC_BRO_MULT = PLAYER_SIZE_MULT;
export const NPC_SCALE_MULT = Object.assign(Object.create(null), {
  '/sprites/npc/mayor-bro.webp': NPC_BRO_MULT * 1.10,
  '/sprites/npc/blacksmith-bro.webp': NPC_BRO_MULT,
  '/sprites/npc/shopkeeper-bro-walk-south.webp': NPC_BRO_MULT,
  '/sprites/npc/cardsharp-bro-walk-south.webp': NPC_BRO_MULT,
  '/sprites/npc/woodworker-bro.webp': NPC_BRO_MULT,
  '/sprites/npc/farmer-bro.webp': NPC_BRO_MULT,
  '/sprites/npc/beastmaster-bro.webp': NPC_BRO_MULT,
  '/sprites/npc/lil-bro-walk-south.webp': NPC_BRO_MULT,
  /* v2.3.3833: the new cast (docs/specs/npc-cast.md), each a bro's scale; Bean
     a child, photographed at 0.8 as Lil Bro is */
  '/sprites/npc/sterling.webp': NPC_BRO_MULT,
  '/sprites/npc/slim.webp': NPC_BRO_MULT,
  '/sprites/npc/chef-blaze.webp': NPC_BRO_MULT,
  '/sprites/npc/glint.webp': NPC_BRO_MULT,
  '/sprites/npc/postmaster-pete.webp': NPC_BRO_MULT,
  '/sprites/npc/deed-dave.webp': NPC_BRO_MULT,
  '/sprites/npc/benny.webp': NPC_BRO_MULT,
  '/sprites/npc/guildmaster-gary.webp': NPC_BRO_MULT,
  '/sprites/npc/sheriff-buck.webp': NPC_BRO_MULT,
  '/sprites/npc/gavel-greg.webp': NPC_BRO_MULT,
  '/sprites/npc/old-man-reel.webp': NPC_BRO_MULT,
  '/sprites/npc/bean.webp': NPC_BRO_MULT,
  '/sprites/npc/tourist-terry.webp': NPC_BRO_MULT,
});
export const npcSpriteScale = (src) => NPC_SPRITE_SCALE * (NPC_SCALE_MULT[src] || 1);
/* v2.3.3580: how big his figure is painted in his cell, a grown bro's 1
   (NPC_DATA `figureSize`: Lil Bro 0.8) */
export const npcFigureSize = (npc) => (npc && npc.figureSize > 0 ? npc.figureSize : 1);
/* v2.3.3809: a townsperson drawn live -- his body's size on the screen, world
   px (the probe's; mp-wheelfolk sizes him against a player) */
export function _folkBodyPx(folk, k) {
  const b = folk && folk._spriteBody;
  if (!b || !b.texture) return 0;
  return Math.abs(b.texture[k] * (k === 'height' ? b.scale.y : b.scale.x) * folk.scale.y);
}
export function npcDirFromDelta(dx, dy) {
  const a = Math.atan2(dy, dx);                    /* -pi..pi, +y is down */
  const oct = Math.round(a / (Math.PI / 4));       /* -4..4 */
  return NPC_DIRS_8[((oct % 8) + 8) % 8];
}
export function npcStandFrame(npc) {
  const n = npc && npc.walk && npc.walk.stand;
  return Number.isInteger(n) && n >= 0 ? n : 0;
}
/** Three concentric rings, drawn outside in.  `fill` carries the state
 *  (gold = quest to offer, green = ready to turn in). */
export function _drawQuestBadge(g, fill, check) {
  g.clear();
  /* Dark hairline first: without it the white ring dissolves into the town's
     pale cobblestones, which is the exact background the owner reported the
     marker disappearing against. */
  g.circle(0, 0, QUEST_BADGE_R);
  g.fill({ color: 0x1A1207, alpha: 0.9 });
  /* The thick white ring the owner asked for. */
  g.circle(0, 0, QUEST_BADGE_R - 2);
  g.fill({ color: 0xFFFFFF });
  g.circle(0, 0, QUEST_BADGE_R - 5.5);
  g.fill({ color: fill });
  /* ═══ v2.3.3047: THE CHECK, DRAWN ═══
     Owner: "a green checkmark above his head (not emoji)".  Two strokes of
     the same path -- a dark one under, a white one over -- so it holds on the
     green the way the glyphs' dark-on-gold does, at any size, with no font. */
  if (check) {
    g.moveTo(-5.5, 0.5).lineTo(-1.5, 4.5).lineTo(6, -4.5);
    g.stroke({ width: 5, color: 0x1A1207, alpha: 0.85, cap: 'round', join: 'round' });
    g.moveTo(-5.5, 0.5).lineTo(-1.5, 4.5).lineTo(6, -4.5);
    g.stroke({ width: 3, color: 0xFFFFFF, cap: 'round', join: 'round' });
  }
}

/* ── v2.3.6201: main's level 1 ── */
/** Height of the drawn figure above the NPC's feet, in world px.
 *  v2.3.3580: times his figure's size in its cell (npcFigureSize). */
export const npcFigureHeight = (src, npc) => npcSpriteScale(src) * (NPC_FRAME_FEET_Y - NPC_FRAME_TOP_Y) * npcFigureSize(npc);
export function npcWalkCell(npc, dir, phase) {
  const w = npc && npc.walk;
  const cycle = w && Number.isInteger(w.cycle) && w.cycle > 0 ? w.cycle : 0;
  if (!cycle) return Math.floor(phase / NPC_WALK_PX_PER_FRAME);
  const sheet = CAPTURE_SHEET[dir] || dir;
  const k = (NPC_SCALE_MULT[npc.sprite] || NPC_BRO_MULT) / PLAYER_SIZE_MULT * npcFigureSize(npc);
  const stride = jogStride(sheet) * k;   /* v2.3.4077: the player's measured stride (playerSprites jogStride) */
  return Math.floor(phase / Math.max(1, stride / cycle)) % cycle;
}
export const CAPTURE_SHEET = Object.freeze({ west: 'east', northwest: 'northeast', southeast: 'southwest' });

/* ── v2.3.6202: the townsfolk's baked sheets off the chip far from town (card EN PR 3) ──
   The decision entityRenderer.js _folkSheetsStep asks each frame, here so a
   node suite can play it (tools/guards/folk-sheets.test.mjs), the switch on
   and thrown.  `st` is { onChip, farSince }, changed in place; `nearest` the
   nearest townsperson's distance past the view's half-diagonal, Infinity when
   none was measured (a dungeon, a zone between: neither far nor near, held).
   True on the one frame the chip copies are to be let go of: every one
   FOLK_SHEETS_FREE_PX past the view for FOLK_SHEETS_FREE_MS.  Back within the
   distance, they are on the chip again as each is drawn (Pixi re-uploads). */
export const FOLK_SHEETS_FREE_PX = 2000;    /* world px past the view's half-diagonal (the memory check's fight: ~3200) */
export const FOLK_SHEETS_FREE_MS = 10000;   /* that far for this long */
export function folkSheetsStep(st, on, now, nearest) {
  if (!on) return false;
  if (nearest === Infinity || nearest <= FOLK_SHEETS_FREE_PX) {
    st.farSince = 0;
    if (nearest !== Infinity) st.onChip = true;
    return false;
  }
  if (!st.farSince) { st.farSince = now; return false; }
  if (st.onChip && now - st.farSince > FOLK_SHEETS_FREE_MS) { st.onChip = false; return true; }
  return false;
}

/* ═══ v2.3.7123 (card LIT, PR 23): THE TOWNSFOLK WITH DRAWINGS, LIT ═══
   The two questions entityRenderer.js _drawFolk and prewarmFolkBodies ask
   (there, the why).  `?litfolk=0`: the full copy, flat, as before. */
export const FOLK_MARKS = !sw('litfolk');
/** The numbers' frame; or, for a look they refuse while lit, their frame
 *  with his drawings ({ body, marks }, getLookMarksFrame) kept on his display
 *  as `_fmk` for the overlay; or null: the copy draws. */
export function folkLookTex(folk, look, pose, dir, frameIdx, art) {
  const lookTex = lookPaletteWanted()
    ? getLookBodyFrame(look.skin, look.pants, look.shoes, pose, dir, frameIdx, null, look.eyeColor, art, look.eyeStyle) : null;
  folk._fmk = (!lookTex && FOLK_MARKS) ? getLookMarksFrame(look.skin, look.pants, look.shoes, pose, dir, frameIdx, null, look.eyeColor, art, look.eyeStyle) : null;
  return lookTex || (folk._fmk && folk._fmk.body);
}
/** Behind the loading screen, lit: his drawings' sheet asked for instead of
 *  his copy (true); flat or `?litfolk=0`: false, the copy. */
export function folkPrewarmMarks(look, pose, dir, art) {
  return FOLK_MARKS && folkMarksAsk(look.skin, look.pants, look.shoes, pose, dir, look.eyeColor, art, look.eyeStyle);
}
