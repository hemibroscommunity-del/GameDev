import { witnessCanvas } from './canvasWitness.js';
import { Texture, Cache, Rectangle } from 'pixi.js';
import { keepAsImage } from './keepAsImage.js';
import { fieldSpecies } from '../data/fieldIdentity.js';
import { BESTIARY } from '../data/fieldArt.js';

// Placeholder texture lifetime belongs to the existing page, farm, arena or
// display. Draw at bounded resolution and preserve the logical sprite size.
export function marker(label, w, h, color = '#405c61', flip = false) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.min(192, Math.ceil(w)));
  cv.height = Math.max(1, Math.min(144, Math.ceil(h)));
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  if (flip) { g.translate(W, 0); g.scale(-1, 1); }
  g.fillStyle = color;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#f6d9a7';
  g.strokeRect(0.5, 0.5, W - 1, H - 1);
  g.fillStyle = '#fff8df';
  g.font = 'bold ' + Math.max(8, Math.min(16, H / 4)) + 'px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const y = H / 2;
  const max = Math.max(1, W - 4);
  g.strokeStyle = '#192d30';
  g.lineWidth = 3;
  g.strokeText(label, W / 2, y, max);
  g.fillText(label, W / 2, y, max);
  witnessCanvas(cv, W >> 1, H >> 1);
  const tex = Texture.from(cv, true);
  keepAsImage(tex.source, Cache, { quiet: true });
  tex.orig = new Rectangle(0, 0, w, h);
  tex.source.label = 'world35:' + label;
  return tex;
}

export function markerPage(ix, k) {
  const textures = Object.create(null), held = [];
  // Creek crossings are authored separately from the placed object list.
  // The existing crossing renderer sizes these to the canonical bridge span.
  if (ix.pageNames[k] === 'creek-1') {
    for (const [frame, label] of [['deck', 'Bridge'], ['steps', 'Steps'], ['far', 'Rail'], ['near', 'Rail']]) {
      const tex = marker(label, 128, 48);
      held.push(tex);
      textures['creek-' + frame] = tex;
    }
  }
  for (const item of ix.o.manifest.objects) for (const pc of item.pieces) {
    if (pc.atlas !== ix.pageNames[k] || Object.hasOwn(textures, pc.frame)) continue;
    for (const flip of [false, true]) {
      let tex;
      Object.defineProperty(textures, (flip ? '~' : '') + pc.frame, {
        enumerable: !flip,
        get() {
          if (!tex) {
            tex = marker(item.id, pc.gameW, pc.gameH, 'rgba(37, 64, 70, .42)', flip);
            held.push(tex);
          }
          return tex;
        }
      });
    }
  }
  return { textures,
    get bytes() { return held.reduce((n, t) => n + t.source.pixelWidth * t.source.pixelHeight * 4, 0); },
    destroy() { for (const t of held) t.destroy(true); } };
}

export function displayMarker(display, label, width, height, color) {
  if (!display._worldMarker) display.once('destroyed', () => display._worldMarker?.destroy(true));
  if (display._worldLabel !== label) {
    display._worldMarker?.destroy(true);
    display._worldMarker = marker(label, width, height, color);
    display._worldLabel = label;
  }
  return display._worldMarker;
}

export function showMonsterMarker(S, m, display) {
  const id = S.currentZone === 'wheel' && fieldSpecies(m, { _quests: S.rpg?._quests });
  const name = (id && BESTIARY[Number(id.slice(1))]?.name) || m.archetype || m.type || m.id;
  const body = display._spriteBody;
  body.texture = displayMarker(display, name, 84, 48, '#854438');
  body.scale.set(1);
  body.visible = true;
  display._body.visible = false;
  return true;
}
