// v2.3.7429: the full-size eye art would shrink to a brown dot on a phone.
// Use the picker pixels on the head rig. No extra sprite sheets to retain.
import { Graphics } from 'pixi.js';
import { classicEyes } from './classicEyes.js';
import { headAt } from './newBroDetails.js';
import { newBroDrawn } from './newBro.js';
import { FRAMES as jogFrames } from './newBroRun.js';
import { HEAD as hitHeads } from './newBroHit.js';
import { selfCorpseUp } from './leaves/entity-combat.js';
import { DISPLAY_DS } from './spriteScale.js';
import { getEyeColor } from './traits/eyeColorCatalog.js';
import { getEyeStyle } from './traits/eyeStyleCatalog.js';
import { getFacialHair } from './traits/facialHairCatalog.js';

export function syncClassicFeatures(d, S) {
  const body = d._spriteBody;
  const pose = d._animPose, dir = d._animDir;
  const frame = pose === 'stand' ? 0 : d._animFrame;
  let face = d._classicFeatures;
  // A missing jog sheet keeps a 24-frame clock on the standing fallback.
  // A death sheet can likewise keep the last living pose on the display.
  if (!body?.visible || selfCorpseUp(S) || !newBroDrawn(pose, d)
    || (dir !== 'south' && dir !== 'southwest' && dir !== 'east')
    || !Number.isInteger(frame) || frame < 0
    || (pose === 'jog' && frame >= jogFrames[dir]) || (pose === 'hit' && !hitHeads[dir]?.frames[frame])
    || d._eyewearSprite?.parent !== d || d._eyewearSprite.visible
    || d._speciesSprite?.visible || d._gearHead?.visible) {
    if (face) face.visible = false;
    return;
  }
  if (!face) {
    face = new Graphics();
    face.label = 'classicFeatures';
    d._classicFeatures = face;
    d.addChildAt(face, d.getChildIndex(d._eyewearSprite));
  }
  const style = getEyeStyle(), color = getEyeColor(), beard = getFacialHair();
  if (face._dir !== dir || face._eyes !== style || face._iris !== color || face._beard !== beard) {
    face.clear();
    classicEyes(dir, style, color, beard, (x, y, tint) => {
      face.rect(x - .5, y - .5, 1, 1).fill(tint);
    });
    face._dir = dir; face._eyes = style; face._iris = color; face._beard = beard;
  }
  const h = headAt(pose, dir, frame, 1);
  const sx = body.scale.x / DISPLAY_DS, sy = body.scale.y / DISPLAY_DS;
  face.position.set(body.x + (h.x - 128) * sx, body.y + (h.y - 127) * sy);
  face.rotation = Math.atan2(h.b, h.a) * Math.sign(sx);
  face.scale.set(3.35 * sx * h.kx, 3.35 * sy * h.ky);
  face.visible = true;
}
