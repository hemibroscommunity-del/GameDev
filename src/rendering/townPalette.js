/* v2.3.7195 (card PERF): two fixed rows for the town's plot art. The
   numbering survives reader restarts, retries and any order of arrival.
   Only the PNG reader imports these tables. */
import { FIRST_ROW, TOWN_PALETTES } from '../data/townPalettes.js';

const cache = [];
function palette(group) {
  if (cache[group]) return cache[group];
  const hex = TOWN_PALETTES[group];
  const n = hex.length / 8, rgb = new Uint8Array(3 * n), alpha = new Uint8Array(n);
  const slots = new Map();
  for (let i = 0; i < n; i++) {
    const c = parseInt(hex.slice(i * 8, (i + 1) * 8), 16);
    slots.set(c, i);
    rgb[3*i] = c >>> 24;
    rgb[3*i+1] = c >>> 16;
    rgb[3*i+2] = c >>> 8;
    alpha[i] = c;
  }
  return (cache[group] = { slots, rgb, alpha, n });
}

/** Return 1 or 2 for a shared row, 0 to keep the original PNG palette. */
export function numberTownPlot(file, dec) {
  if (!/[?&]town=1(&|$)/.test(file)) return 0;
  const match = /\/world\/farm\/([a-z_]+)-(?:dug|fed|wet|wetfed|sprout|young|grown|ripe)\.png\?/.exec(file);
  if (!match) return 0;
  const group = FIRST_ROW.includes(match[1]) ? 0 : 1;
  const row = palette(group);
  const to = new Uint8Array(dec.n);
  for (let i = 0; i < dec.n; i++) {
    const c = (dec.rgb[3*i] << 24 | dec.rgb[3*i+1] << 16 | dec.rgb[3*i+2] << 8 | dec.alpha[i]) >>> 0;
    const slot = row.slots.get(c);
    if (slot === undefined) return 0;   /* changed art, use a private row */
    to[i] = slot;
  }
  /* Includes the padded edge, before any lighting data is appended. */
  for (let i = 0; i < dec.idx.length; i++) dec.idx[i] = to[dec.idx[i]];
  dec.n = row.n;
  dec.rgb = row.rgb;
  dec.alpha = row.alpha.slice();   /* transferred to the page, like rgb.slice() */
  return group + 1;
}
