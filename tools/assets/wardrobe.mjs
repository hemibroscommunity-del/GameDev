/* v2.3.7437: Keep the wardrobe in a handful of packs in git. Only the
   build machine opens a pack. A phone asks for a single pose or thumbnail
   at its ordinary address, with the same bytes in dev and production. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { wardrobe } from '../../src/data/wardrobe.js';
import { ROOT } from './versions.mjs';

const groups = { eyestyle: 'eyes', eyewear: 'eyewear', facialhair: 'beards', hair: 'hair', headwear: 'headwear', shirt: 'shirts' };
const views = ['east.png', 'south.png', 'southwest.png'];
const allViews = [...views, 'north.png', 'northeast.png'];
const prefix = '/sprites/traits/';
const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

function expectedFiles() {
  const expected = new Set();
  for (const [category, group] of Object.entries(groups)) {
    const names = ['thumb-sw.png'];
    if (category === 'shirt') names.push('fabric.png');
    else {
      names.push('meta.json', ...views);
      if (category === 'hair' || category === 'headwear') names.push('north.png', 'northeast.png');
      if (category === 'headwear') names.push(...allViews.map(v => 'hairmask/' + v));
    }
    for (const { id } of wardrobe[group]) {
      if (!id.startsWith(group + '-') || !/^[a-z]+-[0-9]{3}$/.test(id)) throw new Error('Invalid wardrobe ID: ' + id);
      for (const name of names) {
        const file = category + '/' + id + '/' + name;
        if (expected.has(file)) throw new Error('Duplicate wardrobe entry: ' + file);
        expected.add(file);
      }
    }
  }
  return expected;
}

function decode(file, value) {
  if (typeof value !== 'string' || !value.length || value.length > 128 * 1024) throw new Error('Invalid wardrobe data: ' + file);
  const bytes = Buffer.from(value, 'base64');
  if (bytes.toString('base64') !== value) throw new Error('Invalid wardrobe encoding: ' + file);
  if (file.endsWith('/meta.json')) {
    if (bytes.length > 8192) throw new Error('Oversize wardrobe metadata: ' + file);
    const meta = JSON.parse(bytes.toString('utf8'));
    if (!meta?.fullFrame || !meta.painted || !meta.anchors || !meta.scale) throw new Error('Invalid wardrobe metadata: ' + file);
  } else {
    const [w, h] = file.endsWith('/thumb-sw.png') ? [88, 88] : file.endsWith('/fabric.png') ? [192, 64] : [256, 256];
    if (bytes.length < 45 || !bytes.subarray(0, 16).equals(pngHeader) || bytes.readUInt32BE(16) !== w ||
        bytes.readUInt32BE(20) !== h || bytes[25] !== 3) throw new Error('Expected an indexed wardrobe PNG: ' + file);
  }
  return bytes;
}

export function wardrobeFiles(root = ROOT) {
  const dir = join(root, 'assets', 'wardrobe');
  const missing = expectedFiles(), files = new Map();
  const packs = readdirSync(dir, { withFileTypes: true });
  if (packs.length > 128) throw new Error('Too many wardrobe packs');
  for (const entry of packs) {
    const category = /^([a-z]+)-[0-9]{3}\.json\.gz$/.exec(entry.name)?.[1];
    const path = join(dir, entry.name);
    if (!entry.isFile() || !Object.hasOwn(groups, category) || statSync(path).size > 512 * 1024) {
      throw new Error('Invalid wardrobe pack: ' + entry.name);
    }
    const json = gunzipSync(readFileSync(path), { maxOutputLength: 1024 * 1024 }).toString('utf8');
    const pack = JSON.parse(json);
    // The canonical spelling also rejects repeated JSON keys before extraction.
    if (!pack || Array.isArray(pack) || typeof pack !== 'object' || !Object.keys(pack).length ||
        JSON.stringify(pack, Object.keys(pack).sort()) !== json) throw new Error('Noncanonical wardrobe pack: ' + entry.name);
    for (const [file, value] of Object.entries(pack)) {
      if (!file.startsWith(category + '/') || !missing.delete(file)) throw new Error('Unexpected or duplicate wardrobe file: ' + file);
      const url = prefix + file;
      if (existsSync(join(root, 'public', url))) throw new Error('Wardrobe shadows a public file: ' + url);
      files.set(url, decode(file, value));
    }
  }
  if (missing.size) throw new Error('Missing wardrobe file: ' + missing.values().next().value);
  return files;
}
