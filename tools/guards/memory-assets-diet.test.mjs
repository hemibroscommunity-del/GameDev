/* ═══ v2.3.7199: CLIENT MEMORY, AUDIO DIET, BUNDLE SPLIT & ASSET CLEANUP GUARD ═══
 *
 * Verifies the PR 4 (opt/client-memory-assets) optimizations:
 *   1. sfxDiet.js: 24 kHz low-rate classification, forced mono fold (sync +
 *      sliced) strictly via copyFromChannel/copyToChannel (never getChannelData),
 *      combat-slice trimming with __btSliceSec + needsFullSample, and Wind Dunes
 *      12 s crossfaded mono loop trimming.
 *   2. 2x damage BitmapFont bake (DMG_FONT_2X, ?dmgfont2x=0): 80/50 px on 512 px
 *      pages (whole-pixel layout divisors per TRAPS §137).
 *   3. Post-GPU buffer packing for townPlots & trees (?plotpack=0) while keeping
 *      ore sheets unpacked for CPU cutPicture.
 *   4. Dead _ensureTraitTextures() removed and _traitShippedDirs() avoids cold
 *      404s on eyestyle/facialhair/eyewear back facings.
 *   5. Canvas & cache hygiene: weaponSprites keepAsImage, wheelTrial overview PNG
 *      shrink + watchOverviewCanvas, characterPortrait & friendPortraits LRU caps.
 *   6. Bundle lazy-splitting & immutable headers: lazyBusPanel Menus3Panel and
 *      GameApp modals, lazy NameModal & DashHeroExpanded, lazy groundColors in
 *      worldFx.js, and /audio/*, /intro/*, /world/shapes/* Cache-Control headers.
 *
 * Pure node; uses findIn() for big files (never hardcodes the 8 big paths). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/fourLines.mjs';
import { findIn } from './lib/filesOf.mjs';
import {
  SFX_24K_ON, SFX_MONO_ON, FILE_24K_CHIMES, PINNED_SLICE_SEC, WIND_DUNES_MAX_SEC,
  sfxDietLowRate, needsFullSample, forceFoldToMono, forceFoldToMonoSliced,
  trimAudioBuffer, finishSfxDiet,
} from '../../src/data/sfxDiet.js';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400)));
};

/* Fake AudioBuffer whose getChannelData THROWS to prove zero raw-channel pinning */
function fakeBuf(ch, len, rate = 24000, fill = null) {
  const planes = Array.from({ length: ch }, (_, c) => {
    const arr = new Float32Array(len);
    if (fill) for (let i = 0; i < len; i++) arr[i] = fill(c, i);
    return arr;
  });
  return {
    numberOfChannels: ch,
    length: len,
    sampleRate: rate,
    _planes: planes,
    copyFromChannel(dst, c, start = 0) { dst.set(planes[c].subarray(start, start + dst.length)); },
    copyToChannel(src, c, start = 0) { planes[c].set(src, start); },
    getChannelData() { throw new Error('getChannelData must not be called'); },
  };
}
const makeBuf = (c, n, r) => fakeBuf(c, n, r);

/* ── 1. sfxDiet.js runtime contracts ── */
check('1a: SFX_24K_ON and SFX_MONO_ON default on in plain node', SFX_24K_ON === true && SFX_MONO_ON === true);
check('1b: all 6 already-24kHz chimes and @full keys classify low-rate',
  FILE_24K_CHIMES.length === 6
  && FILE_24K_CHIMES.every((k) => sfxDietLowRate(k) && sfxDietLowRate(k + '@full'))
  && sfxDietLowRate('sword-hit'));

{
  const stereo = fakeBuf(2, 20000, 24000, (c, i) => (c === 0 ? 0.6 : -0.2) + (i % 7) * 0.01);
  const m1 = forceFoldToMono(stereo, makeBuf);
  let exact = m1.numberOfChannels === 1 && m1.length === stereo.length;
  for (let i = 0; exact && i < m1.length; i++) {
    const exp = (stereo._planes[0][i] + stereo._planes[1][i]) * 0.5;
    if (Math.abs(m1._planes[0][i] - exp) > 1e-6) exact = false;
  }
  check('1c: forceFoldToMono averages L+R via copyFromChannel/copyToChannel without getChannelData', exact);

  let yields = 0;
  let clock = 0;
  const m2 = await forceFoldToMonoSliced(stereo, makeBuf, async () => { yields++; }, 1, () => (clock += 2));
  let exact2 = m2.numberOfChannels === 1 && m2.length === stereo.length && yields >= 1;
  for (let i = 0; exact2 && i < m2.length; i++) {
    if (Math.abs(m2._planes[0][i] - m1._planes[0][i]) > 1e-6) exact2 = false;
  }
  check('1d: forceFoldToMonoSliced matches sync fold bit-for-bit and yields between chunks', exact2, { yields });
}

{
  const longWind = fakeBuf(2, 24000 * 28, 24000, (c, i) => Math.sin(i * 0.01) * (c === 0 ? 0.5 : 0.3));
  const trimmed = trimAudioBuffer(longWind, WIND_DUNES_MAX_SEC, makeBuf, true);
  check('1e: trimAudioBuffer shortens 28 s clip to 12 s with loop crossfade and no getChannelData',
    trimmed.length === 24000 * WIND_DUNES_MAX_SEC && trimmed.numberOfChannels === 2);

  const windOut = await finishSfxDiet(longWind, longWind, 'zoneamb-sky', makeBuf, null, {}, true, false);
  check('1f: finishSfxDiet folds zoneamb-sky to mono and trims to 12 s',
    windOut.numberOfChannels === 1 && windOut.length === 24000 * WIND_DUNES_MAX_SEC,
    { ch: windOut.numberOfChannels, len: windOut.length });

  const longHook = fakeBuf(2, 24000 * 6, 24000, (c) => (c === 0 ? 0.4 : -0.4));
  const pinnedSet = { 'fish-on-hook': true };
  const sliceOut = await finishSfxDiet(longHook, longHook, 'fish-on-hook', makeBuf, null, pinnedSet, true, false);
  const wantLen = Math.ceil(PINNED_SLICE_SEC['fish-on-hook'] * 24000);
  check('1g: finishSfxDiet trims pinned combat-slice file and stamps __btSliceSec',
    sliceOut.numberOfChannels === 1 && sliceOut.length === wantLen && sliceOut.__btSliceSec === PINNED_SLICE_SEC['fish-on-hook']);

  check('1h: needsFullSample distinguishes in-slice combat playback from full non-combat playback',
    needsFullSample(sliceOut, { offset: 0.1, duration: 0.5 }) === false
    && needsFullSample(sliceOut, { offset: 1.5, duration: 0.5 }) === true
    && needsFullSample(sliceOut, null) === true);

  const fullOut = await finishSfxDiet(longHook, longHook, 'fish-on-hook@full', makeBuf, null, pinnedSet, true, false);
  check('1i: @full key keeps full duration (only folded to mono)',
    fullOut.numberOfChannels === 1 && fullOut.length === longHook.length && !fullOut.__btSliceSec);
}

/* ── 2. 2x damage BitmapFont bake ── */
{
  const ec = readFileSync(join(ROOT, 'src/rendering/leaves/effects-combat.js'), 'utf8');
  check('2a: effects-combat.js exports DMG_FONT_2X gated on sw(\'dmgfont2x\')',
    /export const DMG_FONT_2X = !\(typeof location !== 'undefined' && sw\('dmgfont2x'\)\);/.test(ec));
}
check('2b: render system wires DMG_FONT_2X into 80/50 px bake and 512 px word page',
  findIn('render', /DMG_FONT_2X \? 80 : 128/).length === 1
  && findIn('render', /DMG_FONT_2X \? 50 : 80/).length === 1
  && findIn('render', /DMG_FONT_2X \? 512 : 1024/).length === 1);

/* ── 3. Post-GPU packing for townPlots & trees (not ores) ── */
{
  const p256 = readFileSync(join(ROOT, 'src/rendering/p256.js'), 'utf8');
  const pal = readFileSync(join(ROOT, 'src/rendering/paletteLoad.js'), 'utf8');
  check('3a: p256.js exports queueSourcePack gated by PLOT_PACK_ON (?plotpack=0)',
    /PLOT_PACK_ON = !sw\('plotpack'\)/.test(p256) && /export function queueSourcePack\(/.test(p256));
  check('3b: paletteLoad.js packs townPlots and trees, leaves ores unpacked for cutPicture',
    pal.includes("world\\/farm\\/[^/]+\\.png$/.test(p)) return { file: String(url), opaque: false, kind: 'picture', pack: true }")
    && pal.includes("wood-[^/]+\\.png$/.test(p)) return { file: String(url), opaque: false, kind: 'picture', pack: true }")
    && !/ore-\[\^\/\]\+\\\.png[\s\S]{0,80}pack:\s*true/.test(pal)
    && /queueSourcePack\(src\)/.test(pal));
}

/* ── 4. Dead _ensureTraitTextures removed & cold trait 404s prevented ── */
check('4a: dead _ensureTraitTextures and _mannequinTex are gone from render system',
  findIn('render', /function _ensureTraitTextures|_ensureTraitTextures\s*\(|_mannequinTex/).filter((m) => !/^\s*(\/\/|\*|\/\*)/.test(m.text)).length === 0);
check('4b: _traitShippedDirs skips unshipped back-facing dirs for eyestyle/facialhair/eyewear',
  findIn('render', /function _traitShippedDirs\(/).length === 1
  && findIn('render', /golden-monocle/).length >= 1);

/* ── 5. Canvas & cache hygiene ── */
{
  const ws = readFileSync(join(ROOT, 'src/rendering/weaponSprites.js'), 'utf8');
  const wt = readFileSync(join(ROOT, 'src/game/wheelTrial.js'), 'utf8');
  const cp = readFileSync(join(ROOT, 'src/rendering/characterPortrait.js'), 'utf8');
  const fp = readFileSync(join(ROOT, 'src/ui/mobile/sheet/friendPortraits.js'), 'utf8');
  check('5a: weaponSprites.js releases scratch canvas and converts softBake via keepAsImage',
    /sm\.width = 0;\s*sm\.height = 0;/.test(ws) && /keepAsImage\(soft\.source/.test(ws));
  check('5b: wheelTrial.js shrinks overview canvases to PNG images and exposes watchOverviewCanvas',
    /function _shrinkOverview\(/.test(wt) && /export function watchOverviewCanvas\(/.test(wt));
  check('5c: characterPortrait.js and friendPortraits.js bound cache sizes via LRU caps',
    /_IMG_CAP = 96/.test(cp) && /_META_CAP = 96/.test(cp) && /_CAP = 48/.test(fp));
}

/* ── 6. Bundle lazy-splitting & immutable headers ── */
{
  const lp = readFileSync(join(ROOT, 'src/ui/lazyPanels.js'), 'utf8');
  const wf = readFileSync(join(ROOT, 'src/rendering/worldFx.js'), 'utf8');
  const hdr = readFileSync(join(ROOT, 'public/_headers'), 'utf8');
  const ver = readFileSync(join(ROOT, 'tools/assets/versions.mjs'), 'utf8');
  check('6a: Menus3Panel and GameApp modals use lazyBusPanel; NameModal and DashHeroExpanded are lazy',
    /export const Menus3Panel = lazyBusPanel\(/.test(lp)
    && /export const NameModal = lazyPanel\(/.test(lp)
    && /export const DashHeroExpanded = lazyPanel\(/.test(lp)
    && /export const ShopkeeperPanel = lazyBusPanel\(/.test(lp));
  check('6b: worldFx.js no longer statically imports groundColors.js',
    !/^import[^\n]*groundColors\.js/m.test(wf) && /import\(['"]@\/data\/groundColors\.js['"]\)/.test(wf));
  check('6c: public/_headers caches /audio/*, /intro/*, /world/shapes/* immutable and versions.mjs stamps /world/shapes/',
    /\/audio\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/.test(hdr)
    && /\/intro\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/.test(hdr)
    && /\/world\/shapes\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/.test(hdr)
    && /'\/world\/shapes\/'/.test(ver));
}

console.log(failed ? `\n${failed} FAILED` : '\nall green');
process.exit(failed ? 1 : 0);
