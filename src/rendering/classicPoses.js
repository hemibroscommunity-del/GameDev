// v2.3.7429: when the walking body is put away, its sword, bow and
// gathering replacements still wear the same Classic look.
import { Container, RenderLayer } from 'pixi.js';
import { getBroStyle } from '../game/broStyle.js';
import { syncClassicFilter } from './classicFilter.js';

function makePose(r) {
  // Only the local figure. The crescent, projectiles, food toss, status
  // graphics, other players and scenery keep their existing presentation.
  const t = r.skillTraits;
  const pieces = new Set([
    r.swordShieldLo, r.swordJogLegsSprite, r.swordJogLegsGearSprite, r.swordSprite,
    r.swordChestSprite, r.swordLegsSprite, r.swordShirtSprite, r.swordWeaponSprite, r.swordShieldHi,
    r.bowShieldLo, r.bowJogLegsSprite, r.bowJogLegsGearSprite, r.bowSprite, r.bowChestSprite,
    r.bowLegsSprite, r.bowShirtSprite, r.bowWeaponSprite, r.bowShieldHi, r.blockOffHandLo, r.blockOffHandHi,
    r.chopSprite, r.chopLegsSprite, r.chopShirtSprite, r.chopChestSprite,
    r.cookSprite, r.cookInkSprite, r.cookLegsSprite, r.cookShirtSprite, r.cookChestSprite,
    r.fireSprite, r.fireInkSprite, r.fireLegsSprite, r.fireShirtSprite, r.fireChestSprite,
    r.farmBodySprite, r.farmLegsSprite, r.farmShirtSprite, r.farmChestSprite, r.farmPropSprite,
    // Stencil masks stay outside the RenderLayer. Pixi's mask pipe collects
    // them directly while drawing the hair, through their original parent.
    t.capeBack, t.hair, t.beard, t.capeHood, t.species, t.eyestyle, t.eyewear, t.hat,
  ]);
  const group = new Container();
  group.label = 'classicLocalPose';
  const layer = group.addChild(new RenderLayer());
  group.once('destroyed', () => layer.detachAll());
  return { group, layer, pieces, order: [] };
}

export function releaseClassicPose(r) {
  const pose = r._classicPose;
  if (!pose) return;
  r._classicPose = null;
  if (!pose.group.destroyed) pose.group.destroy({ children: true });
}

export function syncClassicPose(r, S) {
  if (getBroStyle() !== 'classic') {
    if (r._classicPose) releaseClassicPose(r);
    return;
  }
  const fight = r.swordSprite.visible ? r.swordSprite : r.bowSprite.visible ? r.bowSprite : null;
  const body = fight || (r.chopSprite.visible ? r.chopSprite : r.cookSprite.visible ? r.cookSprite
    : r.fireSprite.visible ? r.fireSprite : r.farmBodySprite.visible ? r.farmBodySprite : null);
  const parent = body?.parent;
  let pose = r._classicPose;
  if (!parent) {
    if (pose?.group.parent) {
      pose.layer.detachAll();
      pose.group.removeFromParent();
    }
    return;
  }
  if (!pose || pose.group.destroyed) pose = r._classicPose = makePose(r);
  const { group, layer, pieces, order } = pose;
  // The render layer paints at the body's depth, leaving all transforms,
  // child indexes relative to one another, and weapon ordering logic intact.
  // Pixi includes its visible attachments in the filter's global bounds.
  if (group.parent !== parent) parent.addChildAt(group, parent.getChildIndex(body));
  order.length = 0;
  for (const child of parent.children) {
    if (child.visible && pieces.has(child)) order.push(child);
  }
  const drawn = layer.renderLayerChildren;
  let i = 0;
  while (i < order.length && drawn[i] === order[i]) i++;
  if (i !== order.length || i !== drawn.length) {
    layer.detachAll();
    layer.attach(...order);
  }
  syncClassicFilter(group, (fight && S._swordBodyH) || S._standInBodyH || 84, S._worldScaleY || 1);
}
