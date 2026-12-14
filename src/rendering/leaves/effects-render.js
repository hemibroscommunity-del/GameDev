/* ═══ v2.3.6220: THE RENDER SYSTEM'S LEAVES OF effectsRenderer.js (card FX) ═══
 *
 * Top-level functions of src/rendering/systems/effectsRenderer.js that read
 * no `this` and reach no module state (the code census, part 5 of
 * docs/plan/census/M-tables.md), moved here VERBATIM -- each body byte for
 * byte, its comment with it; only `export` and the imports are new -- and
 * imported back by name.  A constant only they read came with them.
 *
 * A leaf imports nothing from the renderers (four-lines' IMPORT_CYCLE_FILES
 * has no room): only what the renderer itself imported, from the same files. */

/* v2.3.3241: a player the renderer did not draw this frame -- far off screen
   in the Wheel, or past the crowd cap (entityRenderer _updateOtherPlayers,
   which runs first) -- gets none of their effects either: no stand-in figure,
   trail, status look or bubble where nobody is drawn */
export const _peerNotDrawn = (S, id) => !!(S && S._peersNotDrawn && S._peersNotDrawn.has(id));
/* ═══ v2.3.3339: AN EMPTY GRAPHIC IS NOT CLEARED AGAIN ═══
   Found by the frame-rate hunt after the owner's "around 30fps to 40ish fps":
   Graphics.clear() on a graphic that is already empty draws nothing new, but
   it still marks the graphic changed, and Pixi answers any change to a
   batchable graphic by rebuilding its render group's whole draw list
   (GraphicsPipe.validateRenderable).  The screen's flash, atmosphere and HUD
   graphics are empty nearly always and were cleared every frame, so the
   screen's draw list (its three layers: atmosphere, screenFX, the HUD) was
   rebuilt every frame.  An empty graphic has no instructions; clearing one
   changes nothing (each fill already starts its next path afresh). */
export function clearIfDrawn(g) {
  if (g && g.context && g.context.instructions.length) g.clear();
}

/* ── v2.3.7193: pure Pixi pool parking, popup reuse, atmosphere & stand-in hide helpers ── */
export function parkSprite(sp) {
  if (sp && !sp.destroyed && sp._live) {
    sp._live = false;
    sp.alpha = 0;
    sp.scale.set(0, 0);
  }
}

export function parkPoolTail(pool, fromIdx) {
  if (!pool) return;
  for (let i = fromIdx; i < pool.length; i++) parkSprite(pool[i]);
}

export function countLivePool(pool) {
  let n = 0;
  if (!pool) return 0;
  for (let i = 0; i < pool.length; i++) if (pool[i] && pool[i]._live) n++;
  return n;
}

export function destroySpritePool(list, field) {
  if (!list) return [];
  for (const item of list) {
    const sp = field ? (item && item[field]) : item;
    if (sp && !sp.destroyed) {
      if (sp.parent) sp.parent.removeChild(sp);
      sp.destroy();
    }
  }
  return [];
}

export function clearEffectsOverlays(dmgLayer, chatTexts, emotePops, SpriteCtor) {
  for (let i = dmgLayer.children.length - 1; i >= 0; i--) {
    const c = dmgLayer.children[i];
    if (c instanceof SpriteCtor && !c.destroyed) c.destroy();
  }
  for (const [, entry] of chatTexts) {
    if (entry && entry.container && !entry.container.destroyed) {
      entry.container.destroy({ children: true });
    }
  }
  chatTexts.clear();
  for (const [, entry] of emotePops) {
    if (entry && entry.text && !entry.text.destroyed) entry.text.destroy();
  }
  emotePops.clear();
}

export function acquireDmgBmp(poolMap, bmpFont, textStr, bmpBake, BitmapTextCtor) {
  const bPool = poolMap && poolMap[bmpFont];
  while (bPool && bPool.length > 0) {
    const cand = bPool.pop();
    if (cand && !cand.destroyed) {
      if (cand.text !== textStr) cand.text = textStr;
      cand.alpha = 1;
      return { text: cand, reused: true };
    }
  }
  const text = new BitmapTextCtor({ text: textStr, style: { fontFamily: bmpFont, fontSize: bmpBake } });
  text._btBmpPoolKey = bmpFont;
  return { text, reused: false };
}

export function acquireDmgIcon(iconPool, tex, SpriteCtor) {
  while (iconPool && iconPool.length > 0) {
    const cand = iconPool.pop();
    if (cand && !cand.destroyed) {
      if (cand.texture !== tex) cand.texture = tex;
      cand.alpha = 1;
      return { icon: cand, reused: true };
    }
  }
  return { icon: new SpriteCtor(tex), reused: false };
}

export function drawAtmosphereOverlay(gfx, hasTint, hasVignette, nightAlpha, isNight, depth, viewW, viewH) {
  clearIfDrawn(gfx);
  if (hasTint) {
    gfx.rect(0, 0, viewW, viewH);
    gfx.fill({ color: 0x000000, alpha: 0.05 });
  }
  if (hasVignette) {
    gfx.rect(0, 0, viewW, 30);
    gfx.fill({ color: 0x000000, alpha: 0.1 });
  }
  if (nightAlpha > 0) {
    gfx.rect(0, 0, viewW, viewH);
    gfx.fill({ color: isNight ? 0x0a0a28 : 0x28140a, alpha: nightAlpha });
  }
  if (depth) {
    const depthAlpha = depth === 'mid' ? 0.1 : depth === 'deep' ? 0.2 : depth === 'abyss' ? 0.35 : depth === 'core' ? 0.5 : 0;
    if (depthAlpha > 0) {
      gfx.rect(0, 0, viewW, viewH);
      gfx.fill({ color: 0x000000, alpha: depthAlpha });
    }
  }
}

export function hidePeerExEntry(ent, ac, farmLayers, hideSkillTraitsFn) {
  if (ac !== 'chop' && ent.chop && ent.chop.visible) ent.chop.visible = false;
  if (ac !== 'cook') {
    if (ent.cook && ent.cook.visible) ent.cook.visible = false;
    if (ent.cookInk && ent.cookInk.visible) ent.cookInk.visible = false;
  }
  if (ac !== 'fire') {
    if (ent.fire && ent.fire.visible) ent.fire.visible = false;
    if (ent.fireInk && ent.fireInk.visible) ent.fireInk.visible = false;
  }
  if (!ac || ac === 'farm') {
    if (ent.gear) {
      if (ent.gear.legs.visible) ent.gear.legs.visible = false;
      if (ent.gear.shirt.visible) ent.gear.shirt.visible = false;
      if (ent.gear.chest.visible) ent.gear.chest.visible = false;
    }
    if (ent.traits) hideSkillTraitsFn(ent.traits);
  }
  if (ac !== 'farm' && ent.farm) {
    for (const k of farmLayers) if (ent.farm[k].visible) ent.farm[k].visible = false;
    if (ent.farm.fig && ent.farm.fig.visible) ent.farm.fig.visible = false;
    hideSkillTraitsFn(ent.farm.traits);
  }
}

export function hidePeerBowSet(set, hideSkillTraitsFn) {
  if (set.body.visible) set.body.visible = false;
  if (set.shirt.visible) set.shirt.visible = false;
  if (set.chest.visible) set.chest.visible = false;
  if (set.legs.visible) set.legs.visible = false;
  if (set.weapon.visible) set.weapon.visible = false;
  if (set.jogLegs.visible) set.jogLegs.visible = false;
  if (set.jogLegsGear.visible) set.jogLegsGear.visible = false;
  if (set.shieldLo.visible) set.shieldLo.visible = false;
  if (set.offLo.visible) set.offLo.visible = false;
  if (set.offHi.visible) set.offHi.visible = false;
  if (set.shieldHi.visible) set.shieldHi.visible = false;
  hideSkillTraitsFn(set.traits);
}

