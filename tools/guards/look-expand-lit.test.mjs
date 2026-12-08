/* ═══ v2.3.7184: LIT LOOK EXPAND & STRIP READER PRIORITY REGRESSION GUARD ═══
 *
 * Regression tests for two live bugs:
 *   1. lookExpand.js (`b0 & 63` instead of `b0 & 31`): card LIT PR 3 (v2.3.6962)
 *      added bit 32 to `head[0]` on lit look sheets.  lookPalette.js's shader
 *      stripped bit 32, but lookExpand.js left it set, turning ds=1 sheets
 *      (jog-northeast body + gearwalk armour) into ds=33 and making
 *      lookDispTexel sample (2*x, 2*y) — producing floating pixel debris all
 *      around armored NE/NW runs and erasing legs on chest-only NE jog.
 *   2. stripRead.js (single FIFO `_line` + unqueued `deflateOnWorker`): at
 *      login in Brotown, 78-184 whole p256 reads (hairmasks, FX, icons) plus
 *      concurrent deflateOnWorker bursts starved monster `readStrip` calls,
 *      leaving Wheel monsters invisible for 20-120+ s.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decode as decodePng } from '../png.mjs';
import { lookSheetSpec, unpackLookSheet } from '../../src/rendering/lookUnpack.js';
import { lookSheetParse, lookFrameRGBA } from '../../src/rendering/lookExpand.js';
import { KEEP_V } from '../../src/game/bakeKeep.js';

const ROOT = new URL('../../', import.meta.url).pathname;
let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}

/* ── §1 lookSheetParse + lookFrameRGBA under lit.on = true ── */
{
  /* Synthetic 8-bit ds=1, 16-bit ds=1, and 16-bit ds=2 sheets with distinct
     pixels at every coordinate so any 2x sampling error is immediately caught. */
  const row = new Uint8Array(256 * 4);
  const cases = [
    { label: '8-bit ds=1 (gearwalk)', bits: 8, ds: 1, w: 64, h: 32, mip: true },
    { label: '16-bit ds=1 (jog body)', bits: 16, ds: 1, w: 64, h: 32, mip: true },
    { label: '16-bit ds=2 (stand body)', bits: 16, ds: 2, w: 64, h: 32, mip: true },
    { label: '16-bit ds=1 no-mip (standin)', bits: 16, ds: 1, w: 64, h: 32, mip: false },
  ];
  for (const tc of cases) {
    const E = 16;
    const tableRows = Math.ceil((E * 2) / tc.w);
    const px = new Uint8ClampedArray(tc.w * (tc.h + tableRows) * 4);
    for (let y = 0; y < tc.h; y++) {
      for (let x = 0; x < tc.w; x++) {
        const k = 1 + ((x * 3 + y * 5) % (E - 1));
        const o = (y * tc.w + x) * 4;
        px[o] = k & 255;
        px[o + 1] = tc.bits === 16 ? (k >> 8) & 255 : 0;
        px[o + 3] = 255;
      }
    }
    for (let e = 1; e < E; e++) {
      const s = (tc.w * tc.h + 2 * e) * 4;
      px[s] = (e * 17) & 255; px[s + 1] = (e * 37) & 255; px[s + 2] = 0; px[s + 3] = 255;
      px[s + 4] = (e * 59) & 255; px[s + 5] = 255; px[s + 6] = 0; px[s + 7] = 255;
    }
    const m = { w: tc.w, h: tc.h, tableRows, entries: E, bits: tc.bits, ds: tc.ds, mip: tc.mip, ends: [E], refScale: 1, kind: 'body' };
    const flatSpec = lookSheetSpec(m, [], 0, null);
    const litOffSpec = lookSheetSpec(m, [], 0, { on: false, shape: null });
    const litOnSpec = lookSheetSpec(m, [], 0, { on: true, shape: new Uint8Array(64).fill(180) });
    const flatS = lookSheetParse(unpackLookSheet(px, flatSpec), tc.w, flatSpec.rows, tc.bits);
    const litOffS = lookSheetParse(unpackLookSheet(px, litOffSpec), tc.w, litOffSpec.rows, tc.bits);
    const litOnS = lookSheetParse(unpackLookSheet(px, litOnSpec), tc.w, litOnSpec.rows, tc.bits);
    check(`§1a ${tc.label}: lit.on=true keeps ds=${tc.ds} and display size ${tc.w / tc.ds}x${tc.h / tc.ds}`,
      litOnS.ds === tc.ds && litOffS.ds === tc.ds && litOnS.dw === tc.w / tc.ds && litOnS.dh === tc.h / tc.ds,
      { flatDs: flatS.ds, litOffDs: litOffS.ds, litOnDs: litOnS.ds, dw: litOnS.dw, dh: litOnS.dh });
    const cell = { x: 4, y: 2, w: Math.min(20, tc.w / tc.ds - 4), h: Math.min(10, tc.h / tc.ds - 2) };
    const flatF = lookFrameRGBA(flatS, cell, row);
    const litOnF = lookFrameRGBA(litOnS, cell, row);
    let diff = 0;
    for (let i = 0; i < flatF.rgba.length; i++) if (flatF.rgba[i] !== litOnF.rgba[i] || flatF.pm[i] !== litOnF.pm[i]) diff++;
    check(`§1b ${tc.label}: lookFrameRGBA byte-identical between flat and lit.on=true`, diff === 0, { diff });
  }

  /* Real on-disk NE jog body + NE copper chest gearwalk sheets under lit.on=true */
  const diskChecks = [
    ['public/sprites/look', 'jog-northeast'],
    ['public/sprites/look/gearwalk', 'chest-jog-northeast'],
  ];
  for (const [dir, name] of diskChecks) {
    const man = JSON.parse(readFileSync(join(ROOT, dir, 'roles.json'), 'utf8'));
    const e = man.sheets[name];
    const m = { bits: man.bits, fw: man.fw, fh: man.fh, refScale: man.refScale, kind: man.kind, mip: man.mip, ...e };
    const roles = e.roleDefs || man.roleDefs || [];
    const png = decodePng(readFileSync(join(ROOT, dir, name + '.png')));
    const px = png.data;
    for (let q = 0; q < px.length; q += 4) if (px[q + 3] === 0) { px[q] = 0; px[q + 1] = 0; px[q + 2] = 0; }
    const bits = m.bits === 8 ? 8 : 16;
    const flatSpec = lookSheetSpec(m, roles, 0, null);
    const litSpec = lookSheetSpec(m, roles, 0, { on: true, shape: null });
    const flatS = lookSheetParse(unpackLookSheet(px, flatSpec), m.w, flatSpec.rows, bits);
    const litS = lookSheetParse(unpackLookSheet(px, litSpec), m.w, litSpec.rows, bits);
    const cell = e.cells && e.cells[0] ? { x: e.cells[0][0], y: e.cells[0][1], w: e.cells[0][2], h: e.cells[0][3] } : { x: 0, y: 0, w: 32, h: 32 };
    const a = lookFrameRGBA(flatS, cell, row);
    const b = lookFrameRGBA(litS, cell, row);
    let diff = 0;
    for (let i = 0; i < a.rgba.length; i++) if (a.rgba[i] !== b.rgba[i]) diff++;
    check(`§1c real sheet ${dir}/${name}.png: lit.on=true parses ds=${m.ds} and matches flat frame pixels`,
      litS.ds === m.ds && diff === 0, { ds: litS.ds, wantDs: m.ds, diff });
  }
  check('§1d bakeKeep KEEP_V bumped past 1 so cached corrupted bakes are purged', KEEP_V >= 2, { KEEP_V });
}

/* ── §2 stripRead.js three-lane priority scheduler ── */
{
  const log = [];
  let inFlightStrip = 0, maxStrip = 0;
  let inFlightDeflate = 0, maxDeflate = 0, deflateOverlapRead = 0;
  let inFlightHairmask = 0, maxHairmask = 0;
  let inFlightWholeNonMask = 0, maxWholeNonMask = 0;
  const pending = [];

  class FakeWorker {
    constructor() { this.onmessage = null; this.onerror = null; }
    postMessage(msg) {
      const kind = msg.deflate ? 'deflate' : (msg.whole ? (/\/hairmask[/-]/.test(msg.strip) ? 'hairmask' : 'whole') : 'strip');
      if (kind === 'strip') { inFlightStrip++; if (inFlightStrip > maxStrip) maxStrip = inFlightStrip; if (inFlightDeflate > 0) deflateOverlapRead++; }
      else if (kind === 'deflate') { inFlightDeflate++; if (inFlightDeflate > maxDeflate) maxDeflate = inFlightDeflate; if (inFlightStrip > 0 || inFlightHairmask > 0 || inFlightWholeNonMask > 0) deflateOverlapRead++; }
      else if (kind === 'hairmask') { inFlightHairmask++; if (inFlightHairmask > maxHairmask) maxHairmask = inFlightHairmask; if (inFlightDeflate > 0) deflateOverlapRead++; }
      else { inFlightWholeNonMask++; if (inFlightWholeNonMask > maxWholeNonMask) maxWholeNonMask = inFlightWholeNonMask; if (inFlightDeflate > 0) deflateOverlapRead++; }
      log.push({ kind, url: msg.strip || null, id: msg.id });
      pending.push(() => {
        if (kind === 'strip') inFlightStrip--;
        else if (kind === 'deflate') inFlightDeflate--;
        else if (kind === 'hairmask') inFlightHairmask--;
        else inFlightWholeNonMask--;
        if (this.onmessage) {
          if (msg.deflate) this.onmessage({ data: { id: msg.id, ok: true, checked: true, zs: msg.deflate.map(() => new Uint8Array([1])) } });
          else this.onmessage({ data: { id: msg.id, ok: true, w: 4, h: 4, idx: new Uint8Array(16), pal: new Uint32Array(2) } });
        }
      });
    }
    terminate() {}
  }

  globalThis.Worker = FakeWorker;
  const { readStrip, readWhole, deflateOnWorker } = await import('../../src/rendering/stripRead.js');

  const ps = [];
  /* Queue 10 hairmask reads + 4 regular whole reads + 4 background deflates first */
  for (let i = 0; i < 10; i++) ps.push(readWhole(`/sprites/traits/headwear/hat-${i}/hairmask/north.p256.png`));
  for (let i = 0; i < 4; i++) ps.push(readWhole(`/sprites/fx/fx-${i}.p256.png`));
  for (let i = 0; i < 4; i++) ps.push(deflateOnWorker([new Uint8Array(16)]));
  /* Now player walks toward monsters: queue 3 monster strips behind all of the above! */
  for (let i = 0; i < 3; i++) ps.push(readStrip(`/sprites/monsters/fire-goblin/s${i}.png`, 128, 128, 8));

  /* Pump all fake worker replies in FIFO microtask steps */
  for (let guard = 0; guard < 200; guard++) {
    await new Promise((r) => setTimeout(r, 0));
    if (!pending.length) break;
    const fn = pending.shift();
    fn();
  }
  const results = await Promise.all(ps);

  const stripIdxs = log.map((e, i) => e.kind === 'strip' ? i : -1).filter((i) => i >= 0);
  const wholeIdxs = log.map((e, i) => e.kind === 'whole' ? i : -1).filter((i) => i >= 0);
  const deflateIdxs = log.map((e, i) => e.kind === 'deflate' ? i : -1).filter((i) => i >= 0);
  const hairIdxs = log.map((e, i) => e.kind === 'hairmask' ? i : -1).filter((i) => i >= 0);
  const firstDeflate = Math.min(...deflateIdxs);
  const lastNonMaskRead = Math.max(...stripIdxs, ...wholeIdxs);
  const tailHairIdxs = hairIdxs.slice(4);   /* first 4 started before strips/whole/deflates were queued */

  check('§2a every queued read and deflate resolved cleanly', results.every((r) => !!r), { total: results.length, ok: results.filter(Boolean).length });
  check('§2b monster strips run strictly 1 at a time (peak RAM <= 1 strip)', maxStrip === 1, { maxStrip });
  check('§2c monster strips preempt remaining hairmasks, all regular whole reads, and all deflates',
    stripIdxs.length === 3 && Math.max(...stripIdxs) < Math.min(...wholeIdxs) && Math.max(...stripIdxs) < firstDeflate && Math.min(...stripIdxs) <= 4,
    { stripIdxs, wholeIdxs, deflateIdxs, order: log.map((e) => e.kind) });
  check('§2d hairmasks run up to 4 concurrently when higher lanes are empty, regular whole reads 1 at a time',
    maxHairmask === 4 && maxWholeNonMask === 1, { maxHairmask, maxWholeNonMask });
  check('§2e deflateOnWorker runs strictly 1 at a time after all strip/whole reads, never overlapping reads, and ahead of remaining hairmasks',
    maxDeflate === 1 && deflateOverlapRead === 0 && firstDeflate > lastNonMaskRead && Math.max(...deflateIdxs) < Math.min(...tailHairIdxs),
    { maxDeflate, deflateOverlapRead, firstDeflate, lastNonMaskRead, deflateIdxs, tailHairIdxs });
}

console.log(`\nlook-expand-lit: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
process.exit(0);
