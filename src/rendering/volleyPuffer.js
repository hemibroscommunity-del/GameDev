// v2.3.7473. One heading-independent page. Its frames and transient
// sprites have the same lifetime as other streamed field creatures.
import { Rectangle, Sprite, Texture } from 'pixi.js';
import { pufferFrames } from './pufferFrames.js';
import { pufferCast } from '../game/pufferCues.js';
import { SPINES, spineDistance } from '../game/spineVolley.js';
import { flinchFrame } from '../game/coveContact.js';
import { readImpact } from '../game/impactFeel.js';
import { motionReduced } from '../game/contactPunch.js';
import { deathBlowOf } from '../game/deathBlow.js';

export const PUFFER_PAGE = 'volley-puffer-v1.webp';
const clamp = t => Math.max(0, Math.min(1, t));
const stroke = [0, 1, 2, 1];
const PI = Math.PI;
function tex(page, i) {
  return page.frames[i] ||= new Texture({ source: page.tex.source, frame: new Rectangle(...pufferFrames[i]) });
}

export function leavePuffer(d) {
  const fx = d._puffer;
  if (!fx) return;
  for (const s of fx.sprites) if (!s.destroyed) s.destroy();
  d._puffer = null;
  if (d._spriteBody && !d._spriteBody.destroyed) {
    d._spriteBody.rotation = 0;
    d._spriteBody.x = 0;
  }
}

function stamp(d, i, x, y, width, angle, alpha = 1, anchor = .5) {
  const f = d._puffer, t = tex(d._wildPage, i);
  let s = f.sprites[f.used];
  if (!s) {
    s = new Sprite(t);
    s.eventMode = 'none';
    f.sprites.push(s);
    d.addChild(s);
  }
  ++f.used;
  s.visible = true;
  s.texture = t;
  s.scale.set(width / t.width);
  s.anchor.set(anchor, .5);
  s.rotation = angle;
  s.alpha = clamp(alpha);
  s.position.set(x, y);
}

function tips(d, c, now) {
  if (!c?.paths) return;
  const age = now - c.fire;
  for (const q of c.paths) {
    if (q.stop) {
      const t = (now - q.stop.at) / 245;
      if (t < 1) stamp(d, 24 + Math.floor(t * 3), (q.stop.x - d.x) / d.scale.x,
        (q.stop.y - d.y - 31) / d.scale.y, 37 + t * 22, q.a + PI, 1 - t * t, .21);
      continue;
    }
    const r = spineDistance(q, age);
    const left = q.length + SPINES.mouth - r;
    const drop = clamp(1 - left / SPINES.drop) ** 2;
    const x = (c.x + r * q.u - d.x) / d.scale.x;
    const y = (c.y + r * q.v - d.y) / d.scale.y;
    if (left <= .001) {
      stamp(d, 22, x, y - 4, 24, 0, (c.end - now) / 235);
    } else {
      stamp(d, 18 + stroke[Math.floor(age / 49) % 4], x, y - (1 - drop) * 31 / d.scale.y,
        42 / d.scale.x, Math.atan2(q.v + drop, q.u), 1, .92);
    }
  }
}

export function drawPuffer(m, d, now, face, moving, death = -1) {
  const body = d._spriteBody, dead = death >= 0, reduced = motionReduced();
  const f = d._puffer ||= { sprites: [], side: 1, cuts: 0 };
  f.used = 0;
  const c = pufferCast(m, now);
  const shot = c?.paths ? now - c.fire : Infinity;
  const charging = c && !c.paths;
  const pressure = charging ? clamp((now - c.start) / Math.max(1, c.fire - c.start)) : clamp(1 - shot / 160);
  const profile = c ? Math.abs(Math.sin(c.a)) < .38 : face === 'E' || face === 'W';
  const behind = c ? Math.sin(c.a) < -.37 : face.includes('N');
  const front = c ? Math.sin(c.a) > .93 : face === 'S';
  const dx = c ? Math.cos(c.a) : face.includes('W') ? -1 : face.includes('E') ? 1 : 0;
  if (!dead && Math.abs(dx) > .05) f.side = dx > 0 ? -1 : 1;
  const blow = deathBlowOf(m, now);
  const swing = m._hitAnimStart;
  const hit = swing && now < m._hitAnimEnd;
  const weapon = blow.weapon || (m._paintedHit === swing ? m._paintedWeapon : null);
  if ((hit || (dead && !f.fell)) && weapon === 'sword' && f.lastSlash !== (swing || now)) {
    f.lastSlash = swing || now;
    f.cut = now;
    f.cuts++;
    f.slice = (blow.dx || -f.side) > 0 ? 1 : -1;
  }
  f.fell = dead;
  const t = hit ? clamp((now - swing) / (m._hitAnimEnd - swing)) : 1;
  const phase = now / (moving ? 84 : 157);
  let i = stroke[Math.floor(phase) % 4];
  let width = (profile ? 84 : 76) + pressure * 23;
  let z = 7 + pressure * 4 + (reduced ? 0 : 1.8 * Math.sin(now / 237));
  let roll = reduced ? 0 : .035 * Math.sin(phase);
  if (dead) {
    const fall = clamp(death / 320);
    i = fall < .72 ? 7 : 8;
    width = fall < .72 ? 76 : 83;
    z = 7 * (1 - fall) + (reduced ? 0 : (weapon === 'bolt' ? 23 : 11) * Math.sin(PI * fall));
    roll = reduced ? 0 : (weapon === 'arrow' ? .38 : -.24) * Math.sin(PI * fall);
  } else if (hit && !behind) {
    i = 27 + flinchFrame(t, pressure > .44, profile);
    if (!reduced) z += (weapon === 'bolt' ? 9 : 4) * Math.sin(t * PI);
  } else if (behind || profile || front) {
    i = (behind ? 15 : profile ? 12 : 9) + (shot < 283 ? 2 : pressure > .46 ? 1 : 0);
  } else if (shot < 283) i = 6;
  else if (charging) i = pressure < .29 ? 3 : pressure < .60 ? 4 : 5;

  const frame = tex(d._wildPage, i);
  const cy = d._size - z - width * frame.height / frame.width / 2;
  body.texture = frame;
  body.anchor.set(.5, .5);
  body.scale.set(f.side * width / frame.width, width / frame.width);
  body.rotation = roll * f.side;
  body.position.set(0, cy);
  body.visible = true;
  body.tint = body._btBaseTint = 0xffffff;
  d._body.visible = false;
  d._wildCrown = cy - width * frame.height / frame.width / 2 - 5;
  d._wildFrame = i;
  d._wildPose = dead ? 'death' : hit ? 'hit' : charging || shot < 285 ? 'attack' : moving ? 'move' : 'idle';
  tips(d, c, now);
  if (f.cuts) {
    const age = now - f.cut, side = f.slice;
    // A cut stays fixed to the fish. Only the fan of blood carries on.
    if (age < 315 && !reduced) stamp(d, 36 + Math.floor(age / 105), side * (13 + age * .115), cy - 4,
      77, side < 0 ? PI + .3 : .3, 1 - (age / 315) ** 2);
    // The mark is a sibling of the body. Use the same displacement as
    // ImpactBodies so that during recoil it does not hang in midair.
    const k = hit && !dead && !m._spawnFxAt && !m._burPhase && readImpact(m, now);
    const a = body.rotation + (k ? k.lean : 0);
    const x = -f.side * width * .12 * (k ? 1 + k.squeeze : 1);
    const ox = k ? k.dx / d.scale.x : 0, oy = k ? (k.dy - k.lift) / d.scale.y : 0;
    stamp(d, 39, ox + x * Math.cos(a) - 3 * Math.sin(a), cy + oy + x * Math.sin(a) + 3 * Math.cos(a),
      f.cuts === 1 ? 26 : 35, a - .65 * f.side, .9);
  }
  for (let j = f.used; j < f.sprites.length; j++) f.sprites[j].visible = false;
  return true;
}
