// Run from the repository root with node tools/qa/art/painted-traits.mjs.
// CHROMIUM can select a local executable. BROWSER=webkit runs the same tests in WebKit.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';
import { paintedItems, paintedFaces } from '../../../src/rendering/traits/paintedItems.js';
import { shirtStyles } from '../../../src/rendering/traits/shirtStyles.js';

const styles = {
  hair: paintedItems.hair, headwear: paintedItems.headwear, eyewear: paintedItems.eyewear,
  eyeStyle: [...paintedItems.eyestyle, ...paintedFaces.eyestyle],
  facialHair: paintedFaces.facialhair, shirt: shirtStyles.map(({ id }) => id),
};
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { drawCharacterPortrait, portraitOptsFromPeer } from './src/rendering/characterPortrait.js';
    import { portraitLook } from './src/game/characterCreatorEffects.js';
    import { peerCosmeticsFromWire } from './src/networking/peerCosmetics.js';
    import { newBroShirtFrame, newBroGearUrl } from './src/rendering/newBroGearSheets.js';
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
      drawCharacterPortrait, portraitLook, peerCosmeticsFromWire, portraitOptsFromPeer,
      newBroShirtFrame, newBroGearUrl, framesOf, drawGearFrame, sliceCropped, SHEET,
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
        if (!canvas.__btNewBro) throw Error('Expected the painted Bro');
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
        visible++;
        if (dir === 'south') {
          for (const [other, data] of previous) {
            if (!diff(data, native)) throw Error('Duplicate artwork ' + key + ' and ' + other);
          }
          previous.set(id, native);
          const tinted = await pixels({ ...choice, ...swatches[group] });
          if (!diff(native, tinted)) throw Error('Swatch had no effect ' + key);
          recolored++;
        }
      }
    }
  }
  return { visible, hidden, recolored };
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
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  await page.route('http://local.test/**', route => {
    const file = new URL(route.request().url()).pathname;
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
  const counts = await page.evaluate(portraits, styles);
  const total = Object.values(styles).flat().length;
  assert.deepEqual([paintedFaces.eyestyle.length, styles.facialHair.length, styles.shirt.length], [6, 7, 8]);
  assert.equal(total, 80);
  assert.equal(counts.visible + counts.hidden, total * 8);
  assert.equal(counts.recolored, total);
  console.log('Portraits passed', counts);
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
  const frames = await page.evaluate(shirts, styles.shirt);
  assert.equal(frames, 119 * styles.shirt.length);
  assert.deepEqual(errors, []);
  console.log('Animated shirt frames passed', frames);
} finally {
  await browser.close();
}
