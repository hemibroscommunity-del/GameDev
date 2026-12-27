// Run from the repository root with node tools/qa/art/painted-traits.mjs.
// CHROMIUM can select a local executable. BROWSER=webkit runs the same tests in WebKit.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';
import { paintedItems, paintedFaces } from '../../../src/rendering/traits/paintedItems.js';
import { shirtStyles } from '../../../src/rendering/traits/shirtStyles.js';

import { wardrobe } from '../../../src/data/wardrobe.js';
import { wardrobeFiles } from '../../assets/wardrobe.mjs';
const packed = wardrobeFiles();
const withFitted = group => [...paintedItems[group], ...wardrobe[group].map(o => o.id)];
const styles = {
  hair: withFitted('hair'), headwear: withFitted('headwear'), eyewear: withFitted('eyewear'),
  eyeStyle: [...paintedItems.eyestyle, ...paintedFaces.eyestyle],
  facialHair: paintedFaces.facialhair, shirt: shirtStyles.map(({ id }) => id),
};
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { getBroStyle, setBroStyle } from './src/game/broStyle.js';
    import { drawCharacterPortrait, portraitOptsFromPeer } from './src/rendering/characterPortrait.js';
    import { portraitLook } from './src/game/characterCreatorEffects.js';
    import { peerCosmeticsFromWire } from './src/networking/peerCosmetics.js';
    import { newBroShirtFrame, newBroGearUrl } from './src/rendering/newBroGearSheets.js';
    import { composeShirt } from './src/rendering/playerDecal.js';
    import { framesOf } from './src/rendering/playerSprites.js';
    import { drawGearFrame, sliceCropped } from './src/rendering/gearSheets.js';
    import { SHEET } from './src/rendering/newBroSwing.js';
    import { HAIR_CATALOG } from './src/rendering/traits/hairCatalog.js';
    import { HEADWEAR_CATALOG } from './src/rendering/traits/headwearCatalog.js';
    import { EYEWEAR_CATALOG } from './src/rendering/traits/eyewearCatalog.js';
    import { EYE_STYLE_CATALOG, getEyeStyle, setEyeStyle } from './src/rendering/traits/eyeStyleCatalog.js';
    import { FACIALHAIR_CATALOG, getFacialHair, setFacialHair } from './src/rendering/traits/facialHairCatalog.js';
    import { SHIRT_CATALOG, getShirt, setShirt } from './src/rendering/traits/shirtCatalog.js';
    import { getShirtColor, setShirtColor } from './src/rendering/traits/shirtColorCatalog.js';
    window.qa = {
      getBroStyle, setBroStyle,
      drawCharacterPortrait, portraitLook, peerCosmeticsFromWire, portraitOptsFromPeer,
      composeShirt, newBroShirtFrame, newBroGearUrl, framesOf, drawGearFrame, sliceCropped, SHEET,
      catalog: {
        hair: HAIR_CATALOG, headwear: HEADWEAR_CATALOG, eyewear: EYEWEAR_CATALOG,
        eyeStyle: EYE_STYLE_CATALOG, facialHair: FACIALHAIR_CATALOG, shirt: SHIRT_CATALOG,
      },
      save({ es, fh, st, stc }) {
        setEyeStyle(es); setFacialHair(fh); setShirt(st); setShirtColor(stc);
      },
      read() {
        return { es: getEyeStyle(), fh: getFacialHair(), st: getShirt(), stc: getShirtColor() };
      },
      async draw(opts) {
        const canvas = document.createElement('canvas');
        await drawCharacterPortrait(canvas, opts);
        const painted = !opts.todaysBody && (opts.broStyle ?? getBroStyle()) !== 'classic';
        if (canvas.__btNewBro !== painted) throw Error('Wrong figure for ' + getBroStyle());
        return canvas;
      },
    };
  ` },
  alias: { '@': resolve('src') }, bundle: true, format: 'iife', write: false,
  define: {
    'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true',
    'import.meta.env.BASE_URL': '"/"', __WEBP_TWINS__: '[]',
  },
});

async function portraits(styles) {
  const { catalog, draw, portraitLook } = window.qa;
  const swatches = {
    hair: { hairColorSel: 'teal' }, headwear: { hatColorSel: 'teal' }, eyewear: { eyewearColor: 'teal' },
    eyeStyle: { eyeColor: 'ice' }, facialHair: { beardColorSel: 'white' }, shirt: { shirtColorSel: 'red' },
  };
  const pixels = async sel => {
    const c = await draw(portraitLook(sel));
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    c.width = 0;
    return new Uint32Array(data.buffer);
  };
  const diff = (before, after) => {
    let count = 0;
    for (let i = 0; i < before.length; i++) if (before[i] !== after[i]) ++count;
    return count;
  };
  let visible = 0, hidden = 0, recolored = 0;
  for (const dir of ['south', 'southwest', 'west', 'northwest', 'north', 'northeast', 'east', 'southeast']) {
    const bare = await pixels({ previewDir: dir });
    const plain = await pixels({ previewDir: dir, shirtSel: 'tshirt' });
    for (const [group, ids] of Object.entries(styles)) {
      const previous = new Map();
      for (const id of ids) {
        const key = [group, id, dir].join('/');
        if (!catalog[group].some(entry => entry.id === id)) throw Error('Missing from picker ' + key);
        const choice = { previewDir: dir, [group + 'Sel']: id };
        const native = await pixels(choice);
        const changed = diff(group === 'shirt' ? plain : bare, native);
        // The goggles have a strap. The other new face pieces end at the cheek.
        const faceOnly = group === 'eyeStyle' || group === 'facialHair' || (group === 'eyewear' && id !== 'goggles');
        if (faceOnly && dir.startsWith('north')) {
          if (changed) throw Error('Face piece showing from behind ' + key);
          hidden++;
          continue;
        }
        if (changed < 4) throw Error('Missing art ' + key);
        // One Eye's source looks left, Fierce's looks right. Both blue
        // irises must end up ahead of the whites in the actual portrait.
        if (group === 'eyeStyle' && (id === 'one-eye' || id === 'fierce') && (dir === 'east' || dir === 'west')) {
          const rgba = new Uint8ClampedArray(native.buffer), width = Math.sqrt(native.length);
          let iris = 0, white = 0, ni = 0, nw = 0;
          for (let i = 0; i < native.length; i++) {
            if (bare[i] === native[i]) continue;
            const r = rgba[4*i], g = rgba[4*i+1], b = rgba[4*i+2];
            if (b > r+28 && b > g+8) { iris += i % width; ni++; }
            else if (r > 185 && g > 175 && b > 155) { white += i % width; nw++; }
          }
          if (!ni || !nw || (iris/ni - white/nw) * (dir === 'east' ? 1 : -1) <= 0) throw Error('Eye looks backwards ' + key);
        }
        visible++;
        if (dir === 'south') {
          for (const [other, data] of previous) {
            if (data.every((pixel, i) => native[i] === pixel)) throw Error('Duplicate artwork ' + key + ' and ' + other);
          }
          previous.set(id, native);
          const tinted = await pixels({ ...choice, ...swatches[group] });
          if (!diff(native, tinted)) throw Error('Swatch had no effect ' + key);
          // The dye changes the linen but leaves the scarf, bolt, denim and other trim intact.
          if (group === 'shirt') {
            let kept = 0;
            for (let i = 0; i < native.length; i++) {
              if (native[i] !== plain[i] && native[i] === tinted[i]) kept++;
            }
            if (kept < 4) throw Error('Swatch erased the trim ' + key);
          }
          recolored++;
        }
      }
    }
  }
  return { visible, hidden, recolored };
}

// Both ends of a test pattern must land on the torso. Some source
// frames include disconnected pixels near the head or below the waist.
async function fabricFit() {
  const { composeShirt, newBroGearUrl } = window.qa;
  const fabric = new Uint8ClampedArray(192 * 64 * 4);
  for (let y = 0; y < 64; y++) {
    const band = y < 16 ? 0 : y >= 48 ? 2 : 1;
    for (let x = 0; x < 192; x++) {
      const p = (y * 192 + x) * 4;
      fabric[p + band] = fabric[p + 3] = 255;
    }
  }
  // Sheet, portrait size, frame, first and last visible torso rows.
  for (const [name, hi, frame, top, bottom] of [
    ['north', true, 0, 81, 138], ['north', false, 0, 41, 68],
    ['run-northeast', false, 1, 34, 64], ['run-southwest', false, 3, 32, 64],
  ]) {
    const source = new Image();
    source.src = newBroGearUrl('shirt', name, hi);
    await source.decode();
    const size = source.height;
    const cv = composeShirt(source, size, { fabric, dir: name.replace('run-', '') });
    const data = cv.getContext('2d').getImageData(size * frame, top, size, bottom - top + 1).data;
    const hits = [0, 0, 0];
    for (let p = 0; p < data.length; p += 4) {
      if (data[p + 3] < 96) continue;
      for (let c = 0; c < 3; c++) {
        if (data[p + c] > 60 && !data[p + (c + 1) % 3] && !data[p + (c + 2) % 3]) hits[c]++;
      }
    }
    if (Math.min(...hits) < 10) throw Error('Cropped fabric ' + source.src + ' ' + hits);
  }
}

async function shirts(ids) {
  const { newBroGearUrl, newBroShirtFrame, drawGearFrame, framesOf, sliceCropped, SHEET } = window.qa;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const read = tex => {
    const { width, height } = tex.orig;
    canvas.width = width;
    canvas.height = height;
    if (!drawGearFrame(ctx, tex, 0, 0, width, height)) throw Error('Empty garment texture');
    return ctx.getImageData(0, 0, width, height).data;
  };
  let frames = 0;
  for (const pose of ['stand', 'jog', 'hit', 'swing']) {
    for (const [dir, sheet] of Object.entries(SHEET)) {
      const prefix = { stand: '', jog: 'run-', hit: 'hit-', swing: 'swing-' }[pose];
      const source = new Image();
      source.src = newBroGearUrl('shirt', prefix + dir);
      await source.decode();
      const swing = pose === 'swing' ? { ver: 'qa', slice: sliceCropped } : null;
      const base = swing ? sliceCropped(source, sheet.w, sheet.h, sheet.n) : framesOf(source, pose, dir);
      const plain = base.map(read);
      for (const style of ids) {
        const key = [style, pose, dir].join('/');
        const frame = index => newBroShirtFrame('tshirt', pose, dir, index, { style }, swing);
        // Give the real on-demand sheet cache time to retire idle strips.
        const deadline = performance.now() + 10000;
        while (!frame(0)) {
          if (performance.now() > deadline) throw Error('Failed loading ' + key);
          await new Promise(resolve => setTimeout(resolve, 20));
        }
        for (const [i, before] of plain.entries()) {
          const tex = frame(i);
          if (tex.__btIx !== i || tex.__btN !== plain.length) throw Error('Wrong frame ' + key + '/' + i);
          const after = read(tex);
          if (before.length !== after.length) throw Error('Resized frame ' + key);
          let changed = 0;
          for (let k = 0; k < before.length; k += 4) {
            if (before[k+3] !== after[k+3]) throw Error('Silhouette changed ' + key + '/' + i);
            if (before[k] !== after[k] || before[k+1] !== after[k+1] || before[k+2] !== after[k+2]) changed++;
          }
          if (changed < 4) throw Error('Missing fabric ' + key + '/' + i);
          frames++;
        }
      }
    }
  }
  return frames;
}

const root = resolve('public');
const browser = process.env.BROWSER === 'webkit'
  ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage();
  const errors = [], loaded = new Set();
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  await page.route('http://local.test/**', route => {
    const file = new URL(route.request().url()).pathname;
    loaded.add(file);
    if (packed.has(file)) return route.fulfill({
      contentType: file.endsWith('.json') ? 'application/json' : 'image/png', body: packed.get(file),
    });
    if (file === '/') return route.fulfill({ contentType: 'text/html', body: '<body></body>' });
    const path = resolve(root, '.' + file);
    return path.startsWith(root + sep) && existsSync(path)
      ? route.fulfill({ path }) : route.fulfill({ status: 404, body: '' });
  });
  const start = async () => {
    await page.goto('http://local.test/?paintedworld');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
  };
  await start();
  await page.evaluate(fabricFit);
  // Bound browser memory to one category of decoded poses and tints.
  const counts = { visible: 0, hidden: 0, recolored: 0 };
  for (const [group, ids] of Object.entries(styles)) {
    await start();
    const result = await page.evaluate(portraits, { [group]: ids });
    for (const key of Object.keys(counts)) counts[key] += result[key];
    console.log('Portrait group passed', group, result);
  }
  const total = Object.values(styles).flat().length;
  assert.deepEqual([paintedFaces.eyestyle.length, styles.facialHair.length, styles.shirt.length], [95, 99, 99]);
  assert.equal(total, 598);
  assert.equal(counts.visible + counts.hidden, total * 8);
  assert.equal(counts.recolored, total);
  console.log('Portraits passed', counts);
  const added = { es: 'eyes-089', fh: 'beards-091', st: 'shirts-088', stc: 'teal' };
  await page.evaluate(look => window.qa.save(look), added);
  await start();
  assert.deepEqual(await page.evaluate(() => window.qa.read()), added);
  const outfit = { es: 'storm', fh: 'braided', st: 'royal', stc: 'teal' };
  await page.evaluate(look => window.qa.save(look), outfit);
  await start();
  assert.deepEqual(await page.evaluate(() => window.qa.read()), outfit);
  await page.evaluate(async () => {
    const { read, draw, portraitLook, peerCosmeticsFromWire, portraitOptsFromPeer } = window.qa;
    const saved = read();
    const local = await draw(portraitLook({
      previewDir: 'south', eyeStyleSel: saved.es, facialHairSel: saved.fh,
      shirtSel: saved.st, shirtColorSel: saved.stc,
    }));
    const peer = await draw({ ...portraitOptsFromPeer(peerCosmeticsFromWire(saved)), dir: 'south' });
    if (local.toDataURL() !== peer.toDataURL()) throw Error('Restored and peer portraits differ');
  });
  console.log('Local selection and peer portrait passed after reload');
  // Compare every facing to the original figure, even when switching
  // on a page which started out using the new character sheets.
  const originalLooks = (todaysBody = false) => page.evaluate(async original => {
    const { draw, portraitLook } = window.qa;
    const rows = [];
    for (const previewDir of ['south', 'southwest', 'west', 'northwest', 'north', 'northeast', 'east', 'southeast']) {
      for (const look of [{}, { hairSel: 'wavy', headwearSel: 'wizard-hat', eyeStyleSel: 'sleepy',
          shirtSel: 'tshirt', hairColorSel: 'teal', shirtColorSel: 'red' },
        { hairSel: 'long', facialHairSel: 'beard', beardColorSel: 'white', shirtSel: 'tshirt' }]) {
        const canvas = await draw({ ...portraitLook({ previewDir, ...look }), todaysBody: original });
        rows.push(canvas.toDataURL());
        canvas.width = canvas.height = 0;
      }
    }
    return rows;
  }, todaysBody);
  const portrait = () => page.evaluate(async () => (await window.qa.draw({
    dir: 'southwest', headwear: 'arabian-robe', facialHair: 'boxed', shirt: 'runic',
  })).toDataURL());
  const initial = await portrait();
  const original = await originalLooks(true);
  await page.evaluate(() => window.qa.setBroStyle('classic'));
  const retro = await portrait();
  assert.notEqual(retro, initial);
  assert.deepEqual(await originalLooks(), original);
  loaded.clear();
  await start();
  assert.equal(await page.evaluate(() => window.qa.getBroStyle()), 'classic');
  assert.equal(await portrait(), retro);
  assert.deepEqual(await page.evaluate(() => window.qa.read()), outfit);
  assert.deepEqual(await originalLooks(), original);
  for (const d of ['south', 'southwest', 'north', 'northeast', 'east']) {
    assert(loaded.has('/sprites/player/stand-' + d + '.png'), 'Missing original standing art ' + d);
  }
  assert.deepEqual([...loaded].filter(f => f.includes('/newbro/') || f.includes('/painted-')), []);
  console.log('Classic matched the original art across 24 previews before and after reload');
  await page.evaluate(() => window.qa.setBroStyle('default'));
  assert.equal(await portrait(), initial);
  await start();   // Release the portrait cache before loading the animation sheets.
  let frames = 0;
  for (let i = 0; i < styles.shirt.length; i += 12) {
    if (i) await start();
    frames += await page.evaluate(shirts, styles.shirt.slice(i, i+12));
  }
  // Current main has eight more pose frames per shirt than the old branch.
  assert.equal(frames, 127 * styles.shirt.length);
  assert.deepEqual(errors, []);
  console.log('Animated shirt frames passed', frames);
} finally {
  await browser.close();
}
