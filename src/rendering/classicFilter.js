import { syncClassicFeatures } from './classicFeatures.js';
// v2.3.7429: draw the completed local figure on one Classic grid, including
// its original animated layers and all the user's independently dyed pieces.
// No second set of sheets and no CPU readback during play.
import { Filter, RenderLayer, defaultFilterVert } from 'pixi.js';
import { getBroStyle } from '../game/broStyle.js';
import { CLASSIC_ROWS, CLASSIC_INK } from './classicPortrait.js';

const fragment = `
precision highp float;
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uInputClamp;
uniform vec4 uOutputFrame;
uniform float uCell;
uniform float uOpacity;
const vec3 ink = vec3(${CLASSIC_INK.join(', ')}) / 255.0;

vec4 sampleArt(vec2 uv) {
    return texture(uTexture, clamp(uv, uInputClamp.xy, uInputClamp.zw));
}
vec3 shade(vec3 color) {
    float y = dot(color, vec3(.30,.56,.14));
    if (y < 35.0) return ink;
    float light = min(246.0, 49.0 + 29.0 * floor((y-32.0)/30.0));
    float shadow = max(0.0, (145.0-light)/145.0);
    return clamp((light + (color-y) * (1.10*light/y)
        + shadow * vec3(5.0,-6.0,8.0)) / 255.0, 0.0, 1.0);
}
void main() {
    vec2 cell = uInputSize.zw * uCell;
    vec2 center = .5 * uOutputFrame.zw * uInputSize.zw;
    vec2 uv = center + (floor((vTextureCoord-center)/cell)+.5) * cell;
    vec4 c = sampleArt(uv);
    // Pixi already applied the respawn pulse to each layer. Cut the
    // silhouette at half that opacity, then fade the finished pixels too.
    float cutoff = max(.5 * uOpacity, .5 / 255.);
    if (c.a >= cutoff) {
        finalColor = vec4(shade(c.rgb * (255.0/c.a)), 1.0) * uOpacity;
    } else {
        vec2 x = vec2(cell.x,0.), y = vec2(0.,cell.y);
        float edge = max(max(sampleArt(uv-x).a, sampleArt(uv+x).a),
                         max(sampleArt(uv-y).a, sampleArt(uv+y).a));
        finalColor = (edge >= cutoff) ? vec4(ink, 1.) * uOpacity : vec4(0.);
    }
}`;

function release(display) {
  if (display.destroyed && display._classicHud && !display._classicHud.destroyed) {
    display._classicHud.detachAll(); display._classicHud.destroy();
  }
  const filter = display._classicFilter;
  if (!filter) return;
  if (!display.destroyed) {
    display.off('destroyed', release);
    const rest = display.filters?.filter(f => f !== filter);
    display.filters = rest?.length ? rest : null;
  }
  display._classicFilter = null;
  filter.destroy();
}

export function syncClassicFilter(display, height, zoom = 1) {
  if (getBroStyle() !== 'classic') {
    if (display._classicFilter) release(display);
    return;
  }
  let filter = display._classicFilter;
  if (!filter) {
    filter = Filter.from({
      gl: { name: 'bt-classic-bro', vertex: defaultFilterVert, fragment },
      resources: { classic: { uCell: { value: 1, type: 'f32' }, uOpacity: { value: 1, type: 'f32' } } },
      resolution: 'inherit',
      padding: 4,
    });
    display._classicFilter = filter;
    display.filters = [...(display.filters || []), filter];
    display.once('destroyed', release);
  }
  const cell = Math.max(.75, Math.abs(height * zoom) / CLASSIC_ROWS);
  filter.resources.classic.uniforms.uCell = cell;
  filter.resources.classic.uniforms.uOpacity = display.alpha;
  filter.padding = Math.ceil(cell * 2);
}

// Keep the local HP, text and nameplate at screen resolution. As in
// plateLayer.js, only the draw order changes. Positions remain local.
export function syncClassicPlayer(display, S) {
  if (!display || display.destroyed) return;
  const ui = display._uiLayer;
  let layer = display._classicHud;
  if (getBroStyle() !== 'classic') {
    if (display._classicFeatures) { display._classicFeatures.destroy(); display._classicFeatures = null; }
    if (layer) {
      if (!layer.destroyed) { layer.detachAll(); layer.destroy(); }
      display._classicHud = null;
    }
    if (display._classicFilter) release(display);
    return;
  }
  if (!layer || layer.destroyed) {
    layer = new RenderLayer();
    layer.label = 'classicHud';
    display._classicHud = layer;
  }
  const parent = display.parent;
  if (parent && layer.parent !== parent) parent.addChildAt(layer, parent.getChildIndex(display) + 1);
  if (ui && ui.parentRenderLayer !== layer) layer.attach(ui);
  layer.visible = display.visible;
  syncClassicFeatures(display, S);
  syncClassicFilter(display, S._standInBodyH || S._bodyDrawH || 84, S._worldScaleY || 1);
}
