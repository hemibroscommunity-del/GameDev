/* ═══ v2.3.7165: THE NEW BRO'S COLOURS (?newbro=1, card ART) ═══
 * src/rendering/newBroLook.js recolours his sheets by their palettes: a
 * look is the same PNG with its PLTE chunk's colours changed (each colour's
 * role from tools/art/figure-render/newbro-roles.py, in
 * src/rendering/newBroRoles.js).  This fails:
 *
 *   1. a sheet with roles whose file is gone, or whose palette is not the one
 *      its roles were made for (the art redrawn and the tool not run again:
 *      the game would draw it in his own colours, silently);
 *   2. a roles row not one digit 0-3 a palette colour;
 *   3. a recoloured file whose PLTE check number (CRC-32) is wrong (the
 *      browser refuses the picture), or whose other bytes changed;
 *   4. a kept colour changed, or a skin, trousers or boots colour not taken
 *      to its target by today's maths (brightness over the role's ref);
 *   5. a role with no target (null) changed;
 *   6. another palette recoloured (it must come back null: drawn as drawn);
 *   7. his own colours (no target at all) given a look key;
 *   8. the look cap not holding: a look past LOOK_CAP held while every
 *      look is drawn, or not taking the idlest's place (its sheets freed).
 * Break: newBroLook.js crc32's `0xedb88320` -> `0xedb88321` -> FAIL 3.
 */
import { readFileSync, existsSync } from 'node:fs';
import { crc32 as zcrc } from 'node:zlib';
import { REFS, ROLES } from '../../src/rendering/newBroRoles.js';
import { newBroRecolourPng, newBroLookKey, newBroLookAsk, newBroLookHeld, newBroLookOnNew, LOOK_CAP, LOOK_IDLE_MS } from '../../src/rendering/newBroLook.js';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};
const u32 = (b, p) => ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
function plte(b) {
  for (let p = 8; p + 12 <= b.length;) {
    const len = u32(b, p), type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    if (type === 'PLTE') return { p, d: p + 8, len };
    p += 12 + len;
  }
  return null;
}
function fnv(b, a, e) {
  let h = 0x811c9dc5;
  for (let i = a; i < e; i++) h = Math.imul(h ^ b[i], 0x01000193) >>> 0;
  return h;
}
const file = (sheet) => new URL(`../../public/sprites/newbro/${sheet}.png`, import.meta.url);

const sheets = Object.keys(ROLES);
const gone = [], other = [], badRow = [];
for (const s of sheets) {
  if (!existsSync(file(s))) { gone.push(s); continue; }
  const b = readFileSync(file(s)), c = plte(b);
  if (!c || fnv(b, c.d, c.d + c.len) !== ROLES[s].hash) other.push(s);
  if (!c || !/^[0-3]+$/.test(ROLES[s].roles) || ROLES[s].roles.length !== c.len / 3) badRow.push([s, c && c.len / 3, ROLES[s].roles.length]);
}
check(`1: every sheet with roles is there, its palette the roles' (${sheets.length} sheets)`, sheets.length >= 15 && !gone.length && !other.length, { gone, other });
check('2: each roles row is a digit 0-3 a palette colour', !badRow.length, badRow);

const SKIN = [116, 76, 48], PANTS = [46, 56, 120], BOOTS = [182, 56, 44];
const T = [null, SKIN, PANTS, BOOTS], REF = [0, REFS.skin, REFS.pants, REFS.boots];
const crcBad = [], restBad = [], colourBad = [], nullBad = [];
for (const s of sheets) {
  const b = readFileSync(file(s)), c = plte(b);
  const out = newBroRecolourPng(b, s, SKIN, PANTS, BOOTS);
  if (!out || out.length !== b.length) { crcBad.push([s, 'none']); continue; }
  const want = zcrc(Buffer.from(out.subarray(c.p + 4, c.d + c.len)));
  if (u32(out, c.d + c.len) !== want) crcBad.push(s);
  for (let i = 0; i < b.length; i++) if ((i < c.d || i >= c.d + c.len + 4) && out[i] !== b[i]) { restBad.push([s, i]); break; }
  const roles = ROLES[s].roles;
  for (let i = 0; i < roles.length; i++) {
    const k = +roles[i], o = c.d + i * 3;
    const lum = 0.299 * b[o] + 0.587 * b[o + 1] + 0.114 * b[o + 2];
    for (let ch = 0; ch < 3; ch++) {
      const w = k ? Math.min(255, Math.round(T[k][ch] * lum / REF[k])) : b[o + ch];
      if (out[o + ch] !== w) { colourBad.push([s, i, k]); break; }
    }
  }
  const skinOnly = newBroRecolourPng(b, s, SKIN, null, null);
  for (let i = 0; i < roles.length; i++) {
    const o = c.d + i * 3;
    if (roles[i] !== '1' && (skinOnly[o] !== b[o] || skinOnly[o + 1] !== b[o + 1] || skinOnly[o + 2] !== b[o + 2])) { nullBad.push([s, i]); break; }
  }
}
check('3: a recoloured file\'s PLTE check number is right, its other bytes its own', !crcBad.length && !restBad.length, { crcBad, restBad });
check('4: kept colours kept, the rest taken to their targets by today\'s maths', !colourBad.length, colourBad.slice(0, 5));
check('5: a role with no target is not changed', !nullBad.length, nullBad.slice(0, 5));

const b0 = readFileSync(file(sheets[0]));
const c0 = plte(b0), forged = Buffer.from(b0);
forged[c0.d + 3] ^= 0x40;
check('6: another palette is drawn as drawn (null)', newBroRecolourPng(forged, sheets[0], SKIN, PANTS, BOOTS) === null
  && newBroRecolourPng(b0, 'no-such-sheet', SKIN, PANTS, BOOTS) === null);
check('7: his own colours have no look key; a look has one', newBroLookKey(null, null, null) === null && typeof newBroLookKey(SKIN, null, null) === 'string'
  && newBroLookKey(SKIN, null, null) !== newBroLookKey(null, SKIN, null));

const asked = [], dropped = [];
newBroLookOnNew((key) => asked.push(key));
const T0 = 1e9;
for (let i = 0; i < LOOK_CAP; i++) { const sl = newBroLookAsk(`look-${i}`, SKIN, null, null, T0 + i); if (sl) sl.drops.push(() => dropped.push(i)); }
const full = newBroLookAsk('look-new', SKIN, null, null, T0 + LOOK_CAP);
newBroLookAsk('look-0', SKIN, null, null, T0 + LOOK_IDLE_MS);   /* look-0 drawn again: look-1 is the idle one */
const later = newBroLookAsk('look-new', SKIN, null, null, T0 + LOOK_IDLE_MS + 10);
check(`8: the cap holds (${LOOK_CAP} looks), a new one waits while all are drawn, then takes the idlest (its sheets freed)`,
  asked.length === LOOK_CAP + 1 && full === null && !!later && dropped.join() === '1' && newBroLookHeld('look-new', later)
  && newBroLookAsk(null) === null, { asked: asked.length, full, dropped });

if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall ok');
