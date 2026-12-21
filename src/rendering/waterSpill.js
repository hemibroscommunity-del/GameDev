// The shell, fins and claws settle on different beats. Use the same clock
// and ground line as fieldDefeat. The frog, octopus and slime already
// spill in their own animation and do not take a second splash.
import { Sprite } from 'pixi.js';
import { CLOCKS } from '../data/fieldArt.js';
import { deathBlowOf } from '../game/deathBlow.js';

const styles = {
  M025: { width: 1.15, height: .44, color: 0x76d7da }, // water drains from under the skiff
  M026: { width: 1.03, height: .58, color: 0x83d8ef }, // the puffer folds around a higher crest
  M027: { width: .88, height: .48, color: 0x65cbd8 }, // narrow jet under the cannon
};
const clamp = t => Math.max(0, Math.min(1, t));
const smooth = t => { const u = clamp(t); return u * u * (3 - 2 * u); };

function piece(parent, tex, index) {
  const sprite = new Sprite(tex);
  sprite.eventMode = 'none';
  sprite.anchor.set(.5, .85);
  sprite._noSharp = true;
  return parent.addChildAt(sprite, index);
}

// The current death frame reflects in the pool. Two painted flows emerge
// from behind the body and meet a wash in front. These are children of the
// creature, so the display's own scale, depth, fade and culling apply.
export function beginSpill(m, d, now, row) {
  const a = d._wildArt, cfg = styles[a?.id];
  if (!cfg || !row || !d._wildPage) return null;
  const body = d._spriteBody;
  const index = d.getChildIndex(body);
  const reflection = piece(d, body.texture, index);
  reflection.anchor.set(.5, a.y);
  const left = piece(d, row[1], index + 1);
  const right = piece(d, row[1], index + 2);
  const wash = piece(d, row[0], index + 4);
  reflection.tint = cfg.color;
  left.tint = right.tint = cfg.color;
  wash.tint = 0xb9ebe8;
  const times = CLOCKS[a.times.death];
  const blow = deathBlowOf(m);
  return { d, a, cfg, reflection, left, right, wash, body,
    start: now + times[2], contact: now + times[4], end: now + times.at(-1) + 120,
    drift: blow.known ? blow.dx * (blow.big ? .17 : .11) : (d._wildFace?.includes('W') ? -.07 : .07) };
}

export function endSpill(s) {
  for (const piece of [s.reflection, s.left, s.right, s.wash]) {
    if (!piece.destroyed) piece.destroy();
  }
}

export function stepSpill(s, now) {
  const { d, body, a, reflection, left, right, wash, start, contact, end, drift, cfg } = s;
  // A new life, an early server removal or a released page ends its reflection too.
  if (d.destroyed || !d.visible || d._wildArt !== a || d._wildDeath == null || body.destroyed || now >= end + 220) return false;
  const rise = smooth((now - start) / (contact - start));
  const fall = smooth((now - contact) / (end - contact));
  const flow = rise * (1 - fall);
  const spread = smooth((now - start) / (end - start));
  const size = body.texture.width * Math.abs(body.scale.x);
  const x = body.x + drift * size * spread;
  // In the south/west death cells the body curls up by 8-14 texels.
  // The wash starts on its lower flank, not on the blank rows below it.
  const gap = d._wildFace === 'S' ? .13 : (d._wildFace === 'SE' || d._wildFace === 'W') ? .08 : .025;
  const y = body.y - size * (1 - a.y + gap * (1 - .45 * fall));
  const w = size * cfg.width;
  reflection.texture = body.texture;
  reflection.position.set(x, y - size * .095);
  reflection.scale.set(body.scale.x * (.87 + .63 * spread), -body.scale.y * (.19 + .084 * spread));
  reflection.alpha = .68 * rise;
  for (let sign = -1; sign <= 1; sign += 2) {
    const stream = sign < 0 ? left : right;
    const bias = 1 + sign * drift * 2;
    stream.position.set(x + sign * w * (.26 + .14 * spread) * bias, y - size * .04);
    stream.scale.set(sign * w * (.46 + .12 * spread) / 128, size * (.12 + cfg.height * flow * bias) / 128);
    stream.alpha = rise * (.87 - .62 * fall);
  }
  const front = smooth((now - contact + 90) / 155);
  wash.position.set(x, y + size * (.005 + .09 * spread));
  wash.scale.set(w * (.73 + .49 * spread) / 128, size * (.19 + .23 * flow) / 128);
  wash.alpha = front * (.91 - .36 * fall);
  return true;
}
