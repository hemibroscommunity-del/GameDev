// The client owns Pixi. Server CI checks the indexed pixels without client dependencies.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../../src/rendering/png8Decode.js';
import { Texture, BufferImageSource, Spritesheet, Sprite as PixiSprite } from 'pixi.js';

const lands = ['frost', 'ember', 'sky', 'hollows', 'thunder', 'tidal', 'mist', 'verdant'];
const objects = new URL('../../../public/material-hybrid/world/objects/', import.meta.url);
for (const land of lands) {
  test(`Pixi parses ${land} hybrid frames at native size and preserves sprite scale and anchor`, async () => {
    const read = ext => readFileSync(new URL(`${land}-1.${ext}`, objects));
    const fresh = await decodePng8(read('png'), bytes => inflateSync(bytes));
    const meta = JSON.parse(read('json'));
    const slots = Object.entries(meta.frames).filter(([name]) => name.startsWith('hybrid-'));
    assert.equal(slots.length, ['ember', 'verdant'].includes(land) ? 18 : 12);
    const source = new BufferImageSource({
      resource: new Uint8Array(fresh.w * fresh.h * 4), width: fresh.w, height: fresh.h,
    });
    const sheet = new Spritesheet({ texture: new Texture({ source }), data: meta });
    try {
      await sheet.parse();
      for (const [name, v] of slots) {
        const t = sheet.textures[name];
        assert.equal(v.trimmed, false);
        assert.equal(v.rotated, false);
        const scale = Number(meta.meta.scale) || 1;
        assert.equal(t.orig.width, v.frame.w / scale);
        assert.equal(t.orig.height, v.frame.h / scale);
        assert.equal(t.orig.width, t.frame.width);
        assert.equal(t.orig.height, t.frame.height);
        const p = new PixiSprite(t);
        const wanted = { w: 29, h: 8 };
        p.anchor.set(.5);
        p.scale.set(wanted.w / t.orig.width, wanted.h / t.orig.height);
        assert.ok(Math.abs(p.width - wanted.w) < 1e-6);
        assert.ok(Math.abs(p.height - wanted.h) < 1e-6);
        assert.equal(p.anchor.x, .5);
        assert.equal(p.anchor.y, .5);
        p.destroy();
      }
    } finally {
      sheet.destroy(true);
    }
  });
}
