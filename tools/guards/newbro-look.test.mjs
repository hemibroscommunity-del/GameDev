/* ═══ v2.3.7165: THE NEW BRO'S COLOURS (?newbro=1, card ART) ═══
 * src/rendering/newBroLook.js recolours his sheets by their palettes: a
 * look is the same PNG with its PLTE chunk's colours changed (each colour's
 * role from tools/art/figure-render/newbro-roles.py, in
 * src/rendering/newBroRoles.js).  This fails:
 *
 *   1. a sheet with roles whose file is gone, or whose palette is not the one
 *      its roles were made for (the art redrawn and the tool not run again:
 *      the game would draw it in his own colours, silently);
 *   2. a roles row not one digit 0-4 a palette colour;
 *   3. a recoloured file whose PLTE check number (CRC-32) is wrong (the
 *      browser refuses the picture), or whose other bytes changed;
 *   4. a kept colour changed, or a skin, trousers, boots or eye's white colour
 *      not taken to its target by today's maths (brightness over the role's
 *      ref; an eye's white to EYE_WHITE when the skin is recoloured);
 *   5. a role with no target (null) changed (an eye's white with the skin);
 *   6. another palette recoloured (it must come back null: drawn as drawn);
 *   7. his own colours (no target at all) given a look key;
 *   8. the look cap not holding: a look past LOOK_CAP held while every
 *      look is drawn, or not taking the idlest's place (its sheets freed);
 *   9. a facing that shows his face (south, southwest, east) with no eye's
 *      white (the owner: "Dark skin east still needs the whites of his eyes
 *      fixed"), one that shows the back of his head with one, or an eye's
 *      white in a look not a white.
 * Break: newBroLook.js crc32's `0xedb88320` -> `0xedb88321` -> FAIL 3.
 */
import { readFileSync, existsSync } from 'node:fs';
import { crc32 as zcrc } from 'node:zlib';
import { REFS, ROLES } from '../../src/rendering/newBroRoles.js';
import { newBroBaseImage, newBroRecolourPng, newBroLookKey, newBroLookAsk, newBroLookHeld, newBroLookOnNew, LOOK_CAP, LOOK_IDLE_MS, EYE_WHITE } from '../../src/rendering/newBroLook.js';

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
  if (!c || !/^[0-4]+$/.test(ROLES[s].roles) || ROLES[s].roles.length !== c.len / 3) badRow.push([s, c && c.len / 3, ROLES[s].roles.length]);
}
check(`1: every sheet with roles is there, its palette the roles' (${sheets.length} sheets)`, sheets.length >= 15 && !gone.length && !other.length, { gone, other });
check('2: each roles row is a digit 0-4 a palette colour', !badRow.length, badRow);

const SKIN = [116, 76, 48], PANTS = [46, 56, 120], BOOTS = [182, 56, 44];
const T = [null, SKIN, PANTS, BOOTS, EYE_WHITE], REF = [0, REFS.skin, REFS.pants, REFS.boots, REFS.eye];
const crcBad = [], restBad = [], colourBad = [], nullBad = [], notWhite = [];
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
    if (k === 4 && Math.max(out[o], out[o + 1], out[o + 2]) - Math.min(out[o], out[o + 1], out[o + 2]) > 16) notWhite.push([s, i, [...out.subarray(o, o + 3)]]);
  }
  const skinOnly = newBroRecolourPng(b, s, SKIN, null, null), noSkin = newBroRecolourPng(b, s, null, PANTS, BOOTS);
  for (let i = 0; i < roles.length; i++) {
    const o = c.d + i * 3;
    if (roles[i] !== '1' && roles[i] !== '4' && (skinOnly[o] !== b[o] || skinOnly[o + 1] !== b[o + 1] || skinOnly[o + 2] !== b[o + 2])) { nullBad.push([s, i]); break; }
    if (roles[i] === '4' && (noSkin[o] !== b[o] || noSkin[o + 1] !== b[o + 1] || noSkin[o + 2] !== b[o + 2])) { nullBad.push([s, i, 'his own skin, an eye changed']); break; }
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

/* v2.3.7165: his armour's sheets (gear/, the arms on his run named run-<dir>) show no face */
const face = (s) => !s.startsWith('gear/') && /-(south|southwest|east)$/.test(s), back = (s) => !s.startsWith('gear/') && /-(north|northeast)$/.test(s);
const eyeless = sheets.filter((s) => face(s) && !ROLES[s].roles.includes('4'));
const backEyes = sheets.filter((s) => back(s) && ROLES[s].roles.includes('4'));
check(`9: every facing that shows his face has an eye's white, the back of his head none, a look's whites white (${sheets.filter(face).length} faces)`,
  sheets.filter(face).length >= 15 && !eyeless.length && !backEyes.length && !notWhite.length, { eyeless, backEyes, notWhite: notWhite.slice(0, 5) });

/* v2.3.7482: both the native and selected finishes keep every index, alpha,
   contour and eye. Test the actual portrait, motion and combat palettes. */
const equipment = [];
for (const dir of ['south', 'southwest', 'east', 'northeast', 'north']) {
  equipment.push('swing-' + dir + '-sword');
  for (const part of ['chest', 'legs', 'shirt']) for (const pose of ['', 'hi/', 'run-', 'hit-', 'swing-']) {
    equipment.push('gear/' + part + '/' + pose + dir);
  }
}
const finishBad = [];
for (const s of [...sheets, ...equipment]) {
  const b = readFileSync(file(s)), { p, d, len } = plte(b);
  for (const dyes of ROLES[s] ? [[null, null, null], [SKIN, PANTS, BOOTS]] : [[null, null, null]]) {
    const base = ROLES[s] ? newBroRecolourPng(b, s, ...dyes) : b;
    const out = newBroRecolourPng(b, s, ...dyes, null, true);
    if (!out || !b.subarray(0, d).equals(out.subarray(0, d)) || !b.subarray(d + len + 4).equals(out.subarray(d + len + 4))
      || u32(out, d + len) !== zcrc(out.subarray(p + 4, d + len))) { finishBad.push([s, 'PNG']); continue; }
    let changed = false;
    for (let i = 0; i < len; i++) if (out[d + i] !== base[d + i]) {
      changed = true;
      const role = ROLES[s]?.roles[Math.floor(i / 3)];
      if (role === '0' || role === '4') { finishBad.push([s, 'ink/eye']); break; }
    }
    if (!changed) finishBad.push([s, 'unchanged']);
  }
}
check(`10: material shading keeps every index, alpha, outline and eye on ${sheets.length + equipment.length} sheets`,
  !finishBad.length && !newBroRecolourPng(forged, sheets[0], null, null, null, null, true), finishBad);

// A phone may lose signal between the headers and the very first byte.
// Test the fallback with a stalled body and an accelerated deadline.
const realFetch = globalThis.fetch, realTimer = globalThis.setTimeout;
try {
  let calls = 0;
  const url = '/sprites/newbro/gear/legs/run-east.png?v=1';
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: () => new Promise(() => {}) });
  globalThis.setTimeout = (fn, ms) => realTimer(fn, ms === 20000 ? 0 : ms);
  const result = await newBroBaseImage(url, (src) => { calls++; return src; });
  check('11: a stalled body falls back once to the original sheet', result === url && calls === 1);
} finally {
  globalThis.fetch = realFetch;
  globalThis.setTimeout = realTimer;
}

const lostDye = [];
for (const s of sheets) {
  const b = readFileSync(file(s)), { d, len } = plte(b);
  const finish = skin => newBroRecolourPng(b, s, skin, PANTS, BOOTS, null, true);
  const brown = finish(SKIN), blue = finish([65, 150, 210]);
  let follows = false;
  for (let i = 0; i < len; i += 3) {
    const o = d + i;
    if (ROLES[s].roles[i / 3] === '1') {
      if (brown[o] > brown[o + 2] && blue[o] < blue[o + 2]) follows = true;
    } else if (brown[o] !== blue[o] || brown[o + 1] !== blue[o + 1] || brown[o + 2] !== blue[o + 2]) {
      lostDye.push([s, 'dye spilled']);
      break;
    }
  }
  if (!follows) lostDye.push([s, 'skin unchanged']);
}
check('12: bodies and separate arms retain the selected skin and isolate it from other dyes', !lostDye.length, lostDye);

if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall ok');
