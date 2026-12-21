/* A special keeps its actual footprint through the impact. */
export function drawWorldImpact(gfx, ring, age, S, cssToHex) {
  if (ring.style === 'field') return drawFieldImpact(gfx, ring, age, S);
  /* v2.3.2824: a `settle` ring sweeps in to EXACTLY maxR over the first
     `settle` of its life and holds there while it fades -- the
     whirlwind's edge, which must land on the radius that was tested
     rather than grow past it. */
  const radius = typeof ring.settle === 'number'
    ? (ring.maxR || 15) * (0.55 + 0.45 * Math.min(1, age / ring.settle))
    : (ring.maxR || 15) * (0.5 + age);
  /* v2.3.1735: an optional ARC, for rings that belong to a DIRECTIONAL
     ability (Shield Bash).  A full circle around a shove the worker
     only rolls against the nearest target in front of you draws a lie
     about the hitbox — the same "never draw a lie about the radius"
     rule the element nova follows for its size.  Absent ang/span this
     is byte-for-byte the old full ring, so every existing caller
     (impact pops, the nova) is untouched. */
  if (typeof ring.ang === 'number' && typeof ring.span === 'number') {
    const half = ring.span / 2;
    gfx.arc(ring.x, ring.y, radius, ring.ang - half, ring.ang + half);
  } else {
    gfx.circle(ring.x, ring.y, radius);
  }
  gfx.stroke({ color: cssToHex(ring.color || '#ffffff'), width: (1 - age) * (ring.width || 3), alpha: (1 - age) * (typeof ring.settle === 'number' ? 0.9 : 0.6) });
}

// Shadow, body, crest. Each effect uses the same ground contact as the
// warning, including the quiet centre of a live rim and gaps in a fan.
const INK = {
  __proto__: null,
  water: [0x10448a, 0x1bbfff, 0xd7ffff],
  storm: [0x4724a6, 0xc476ff, 0xfffbd5],
  stone: [0x442b33, 0xc68455, 0xffdb91],
  flame: [0x971f19, 0xff611a, 0xffe997],
  frost: [0x265caa, 0x7ee5ff, 0xf1ffff],
  wind: [0x586370, 0xb4e7cf, 0xf5ffda],
  venom: [0x34551d, 0x8ade2c, 0xe2ffa0],
  flora: [0x1b533c, 0x54c952, 0xffef8d],
};

// The drops at the back of a crest come down before the leading ones.
// Draw each set in two batches on the existing particle graphics.
function throwPieces(gfx, ink, kind, t, x, y, vx, vy, r, hole) {
  const count = vx || vy ? 8 : 14;
  const water = kind === 'water' || kind === 'venom';
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < count; i++) {
      const f = (i + .5) / count, k = ((i * 17 + count) % 23) / 23;
      const u = Math.min(1, t * (1.2 - .25 * k));
      const angle = f * Math.PI * 2;
      const radial = hole + (r - hole) * (.55 + .28 * k);
      const lift = Math.sin(u * Math.PI) * (water ? 22 + 35 * k : 14 + 21 * k);
      let px = x + Math.cos(angle) * radial, py = y + Math.sin(angle) * radial;
      if (vx || vy) {
        px = x + vx * f;
        py = y + vy * f;
      }
      px += (k - .5) * u * 36;
      py -= lift;
      const w = (layer ? 2.4 : 4.4) * (1.1 + .45 * k) * (1 - .5 * u);
      const h = kind === 'frost' ? 7 * w : kind === 'flame' ? 4.6 * w : 2.1 * w;
      if (water) {
        gfx.ellipse(px, py, w, w * (1 + Math.abs(1 - 2 * u) * .65));
        gfx.poly([px - w, py, px + w, py, px - w * k, py + h * (1 - 2 * u)]);
      } else if (kind === 'stone') {
        gfx.poly([px - w, py, px - w * .5, py - w, px + w, py - w * .6, px + w * .6, py + w]);
      } else {
        const lean = kind === 'wind' ? w * 3 : (k - .5) * w * 2;
        gfx.poly([px - w, py, px + lean, py - h, px + w, py, px, py + w]);
      }
    }
    gfx.fill({ color: ink[layer + 1], alpha: (1 - t * t) * .95 });
  }
}

// A dark wet edge, bright moving foam and a broken highlight. Ice and
// lightning use sharp turns while the tide rises in longer curves.
function breakLine(gfx, ink, kind, t, x, y, vx, vy, r) {
  const length = Math.hypot(vx, vy);
  const bend = Math.min(r * .5, 11);
  for (let layer = 0; layer < 3; layer++) {
    gfx.moveTo(x, y);
    for (let j = 1; j <= 12; j++) {
      const f = j / 12;
      const drift = kind === 'storm' ? ((j * 19 % 7) - 3) / 3 :
        Math.sin(f * 10 + t * 5) * .63 + Math.sin(f * 21 - t * 7) * .37;
      const side = drift * bend * Math.sin(f * Math.PI) / length;
      gfx.lineTo(x + vx * f - vy * side, y + vy * f + vx * side - layer * 2);
    }
    const width = layer === 0 ? r * 1.7 : layer === 1 ? r : 3.5;
    gfx.stroke({ color: ink[layer], width: width * (1 - .68 * t), alpha: (1 - t) * (layer ? 1 : .55), join: 'round' });
  }
}

function drawFieldImpact(gfx, ring, t, S) {
  const { x, y, beat, element } = ring;
  const cam = S.camera;
  if (t < 0 || t >= 1 || (cam && S._viewW > 0 && S._viewH > 0 &&
      (x < cam.x - 480 || x > cam.x + S._viewW + 480 || y < cam.y - 480 || y > cam.y + S._viewH + 480))) return;
  const ink = INK[element] || INK.stone;
  for (let i = 1; i < beat.length; i++) {
    const part = beat[i], px = x + part[0], py = y + part[1], r = part[2];
    const hole = part.length === 4 ? part[3] : 0;
    const vx = part.length === 5 ? part[3] - part[0] : 0;
    const vy = part.length === 5 ? part[4] - part[1] : 0;
    if (vx || vy) breakLine(gfx, ink, element, t, px, py, vx, vy, r);
    else {
      const width = (r - hole) * .5 * (1 - t);
      const at = r - width * .5;
      for (let layer = 0; layer < 3; layer++) {
        gfx.circle(px, py, at);
        gfx.stroke({ color: ink[layer], width: layer === 0 ? width : layer === 1 ? width * .75 : 3, alpha: 1 - t });
      }
    }
    throwPieces(gfx, ink, element, t, px, py, vx, vy, r, hole);
  }
}
