/* ═══ v2.3.7201: A CARVE'S SHAVINGS (card ARW PR 2) ═══
 * Carving a log into arrows wears the firemaking crouch without its fire
 * (effectsRenderer _updateFiremaking reads S._carving beside
 * S._firemaking); these are the pale shavings flicking off the log: a few
 * specks of Texture.WHITE (no sheet, nothing to load), made at the first
 * carve on the gesture layer, moved each frame, shown or hidden only on a
 * change (a visibility flip rebuilds the layer's draw list: TRAPS §218).
 * One call a frame from _updateFiremaking, above its early returns. */
import { Sprite, Texture } from 'pixi.js';

const CHIPS = 6;
const CHIP_MS = 420;

function show(R, on) {
  const cs = R._carveChips;
  if (!cs || R._carveChipsOn === on) return;
  R._carveChipsOn = on;
  for (let i = 0; i < cs.length; i++) cs[i].visible = on;
}

/** The renderer `R` (its gestureLayer), the page's state, the frame's time. */
export function carveChips(R, S, now) {
  const c = S && !S._firemaking && S._carving;
  if (!c || !R || !R.gestureLayer || !S.player || now > c.doneAt) { show(R, false); return; }
  if (!R._carveChips) {
    R._carveChips = [];
    for (let i = 0; i < CHIPS; i++) {
      const s = new Sprite(Texture.WHITE);
      s.anchor.set(0.5); s.width = 3; s.height = 2; s.tint = 0xEAD9B0; s.visible = false;
      R.gestureLayer.addChild(s);
      R._carveChips.push(s);
    }
  }
  show(R, true);
  const elapsed = now - (c.startedAt || now);
  /* the log under the knife, at the figure's hands (c.y is your y + 6) */
  const lx = c.x + 10, ly = c.y - 14;
  const cs = R._carveChips;
  for (let i = 0; i < cs.length; i++) {
    const t = ((elapsed + i * (CHIP_MS / cs.length)) % CHIP_MS) / CHIP_MS;
    const dir = (i % 2 ? 1 : -1) * (0.6 + 0.25 * (i % 3));
    cs[i].x = lx + dir * 26 * t;
    cs[i].y = ly - 22 * t + 30 * t * t;
    cs[i].alpha = 1 - t;
    cs[i].rotation = t * 6 * dir;
  }
}
