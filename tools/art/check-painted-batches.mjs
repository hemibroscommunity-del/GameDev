// v2.3.7179. Run with node tools/art/check-painted-batches.mjs from the repository root.
import assert from 'node:assert/strict';
import { setDrawListRoot, retireBatchSource, trackDrawPass } from '../../src/rendering/drawLists.js';
globalThis.navigator ??= { userAgent: 'Node.js' };
const pixi = await import('pixi.js');
const { Container, Sprite, Texture, Rectangle, BufferImageSource, BatcherPipe, SpritePipe,
  GlBatchAdaptor, GlTextureSystem, RenderGroupSystem } = pixi;
assert.equal(pixi.VERSION, '8.17.1');
globalThis.document = { createElement: () => ({ getContext: () => null }) };
const noop = () => {};
function scene() {
  // No GPU. Keep the real batching, sprite validation, texture bind and style code.
  const blend = { buildStart: noop, buildEnd: noop, pushBlendMode: noop, popBlendMode: noop };
  const renderer = {
    uid: 1, _roundPixels: 0, limits: { maxBatchableTextures: 16 }, runners: { contextChange: { add: noop } },
    globalUniforms: { start: noop }, state: { set: noop }, geometry: { draw: noop },
    renderPipes: { blendMode: blend, colorMask: blend },
    context: { extensions: {}, supports: { nonPowOf2wrapping: true } }
  };
  renderer.texture = Object.assign(Object.create(GlTextureSystem.prototype), {
    _renderer: renderer, _gl: { bindTexture: noop, texParameteri: noop },
    _activeTextureLocation: 0, _boundTextures: [], getGlSource: () => ({}),
    bindSource(source) { this.updateStyle(source, false); }
  });
  const gl = new GlBatchAdaptor();
  gl.start = noop; // skip shader compilation
  renderer.renderPipes.batch = new BatcherPipe(renderer, gl);
  renderer.renderPipes.sprite = new SpritePipe(renderer);
  const groups = new RenderGroupSystem(renderer);
  const stage = new Container({ isRenderGroup: true });
  return { stage, draw: () => groups.render({container: stage}) };
}

function heading(name) {
  const source = new BufferImageSource({ label: name, width: 864, height: 768,
    format: 'r8unorm', resource: new Uint8Array(864 * 768) });
  return new Texture({ source, frame: new Rectangle(0, 0, 96, 96) });
}

function check(name) {
  const {stage, draw} = scene();
  const root = name === 'nested' ? new Container({ isRenderGroup: true }) : stage;
  if (root !== stage) {
    root.addChild(stage);
    assert(root.renderGroup.renderGroupChildren.includes(stage.renderGroup));
  }
  const A = heading('SW'), B = heading('SE'), retired = A.source;
  const first = new Sprite(A), second = new Sprite(B);
  stage.addChild(first, second);
  draw();
  const batch = () => stage.renderGroup.instructionSet.instructions[0];
  assert.equal(batch().textures.count, 2);
  first.texture = B; // SE is already in the same batch
  draw();
  assert(stage.children.every(s => s.texture.source === B.source));
  assert(batch().elements.every(el => el.texture.source === B.source));
  const slots = batch().textures;
  assert.equal(slots.count, 2, 'Pixi still holds the unused heading slot');
  console.log(name, 'after turn, two SE sprites, bound slots', slots.textures.slice(0, slots.count).map(t=>t.label));
  if (root !== stage) root.renderGroup.structureDidChange = false;
  setDrawListRoot(name === 'shadow' ? null : root);
  if (name === 'shadow') trackDrawPass(root);
  if (name !== 'unpatched') {
    // A source in a pooled instruction beyond the end is not in the live draw list.
    const list = stage.renderGroup.instructionSet;
    const size = list.instructionSize;
    list.instructionSize = 0;
    retireBatchSource(retired);
    assert.equal(stage.renderGroup.structureDidChange, false);
    list.instructionSize = size;
    retireBatchSource({uid:-100, _batchTick:1}, { instructionSet: null, renderGroupChildren: null });
    retireBatchSource({ uid: -100, _batchTick: 1 });
    assert.equal(stage.renderGroup.structureDidChange, false, 'unrelated retirement leaves group clean');
    retireBatchSource(retired);
    assert.equal(stage.renderGroup.structureDidChange, true);
    if (root !== stage) assert.equal(root.renderGroup.structureDidChange, false, 'leave the parent alone');
  }
  A.destroy(true);
  assert.equal(retired.style, null);
  assert(stage.children.every(s => !s.texture.destroyed && !s.texture.source.destroyed));
  if (name === 'unpatched') assert.throws(draw, /addressModeU/);
  else { draw(); draw(); assert.equal(batch().textures.count, 1); }
  setDrawListRoot(null);
  root.destroy({ children: true });
  B.destroy(true);
  console.log(name, name === 'unpatched' ? 'reproduced null addressModeU' : 'rendered twice after retirement');
}
for (const scenario of ['unpatched', 'stage', 'nested', 'shadow']) check(scenario);
