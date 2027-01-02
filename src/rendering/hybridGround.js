/* v2.3.7540: approved grounded-hybrid visual policy. No map/collision or network state.
 * All geometry derives from existing visible object footprints; tiny sprites
 * use cells packed inside the same native biome object atlas. */
// v2.3.7540: the two explicit visual comparators use one page address per ID.
const PAINT_ATLAS = /^(?:frost|ember|sky|hollows|thunder|tidal|mist|verdant)-[12]$/;
const HYBRID_ATLAS = /^(?:frost|ember|sky|hollows|thunder|tidal|mist|verdant)-1$/;
export function materialObjectModes(search) {
  const paint = !/(^|[?&])materialpaint=(0|off|false)(&|$)/.test(search);
  return { paint, hybrid: paint && !/(^|[?&])materialhybrid=(0|off|false)(&|$)/.test(search) };
}
export function applyMaterialObjectRoutes(index, atlases, modes, assetUrl) {
  if (!modes.paint) return index;
  for (let i = 0; i < atlases.length; i++) {
    const a = atlases[i];
    if (modes.hybrid && HYBRID_ATLAS.test(a.name)) {
      index.sheets[i] = assetUrl('/material-hybrid/world/objects/' + a.name + '.json');
      index.images[i] = assetUrl('/material-hybrid/world/objects/' + a.name + '.png');
    } else if (PAINT_ATLAS.test(a.name)) {
      index.images[i] = assetUrl('/material-preview/world/objects/' + a.name + '.png');
    }
  }
  return index;
}
export const HYBRID_CAP = 240;
const PAGE = /^(frost|ember|sky|hollows|thunder|tidal|mist|verdant)-[12]$/;
export function hybridBiome(page) { return PAGE.exec(page || '')?.[1] || null; }
export function hybridMaterialFits(mat, biome) {
  if (!biome || !mat || mat.water) return false;
  const id = String(mat.id || '');
  return id.startsWith(biome + '-') || (id.startsWith('border-') && id.slice(7).split('-').includes(biome));
}
export function hybridFootprint(id, w) {
  if (!Number.isFinite(w) || w <= 0 || id === 'tumbleweed') return null;
  if (/^(?:pine|birch|deadtree|palm|cactus|slimetree|mangrove|jungletree|wildfruit)$/.test(id))
    return { width: Math.min(90, Math.max(23, w * .40)), root: true };
  if (/^(?:netpole|pylon|coil|minecart)$/.test(id))
    return { width: Math.min(100, Math.max(25, w * .80)), hybridPair: true };
  if (/^(?:basalt|obsidian|snowrock|icespire|hoodoo|boulder|crystal|rubble|scrap|coal|rowboat|driftwood|searock|stonewall)$/.test(id))
    return { width: Math.min(100, Math.max(15, w * .78)) };
  if (/^(?:charstump|frostbush|sage|skull|shell|coral|toadstool|scarecrow|giantflower|fern)$/.test(id))
    return { width: Math.min(48, Math.max(12, w * .68)), low: true };
  return null;
}
export function hybridFootingPlan({x,y,width,shape,seed,biome}) {
  if (!shape || !Number.isFinite(width) || width <= 0) return [];
  const n = biome === 'ember' || biome === 'verdant' ? 12 : 8;
  const c = biome === 'ember' || biome === 'verdant' ? 6 : 4;
  const k = Math.abs(seed | 0), flip = k & 1 ? 1 : -1;
  const tw = Math.max(16, width);
  const item = (kind, variant, px,py,w,h,alpha,front=false) =>
    ({kind,variant,x:px,y:py,w,h,alpha,front});
  const out = [];
  if (shape.hybridPair) {
    for (const side of [-1,1]) out.push(item('contact',(k+(side>0?1:0))%c,
      x+side*tw*.39,y-2,tw*.65,Math.max(8,tw*.24),.83));
  } else {
    out.push(item('contact',k%c,x,y-3,tw*(shape.root?1.64:1.38),Math.max(8,tw*.37),.88));
  }
  for (let i=0;i<(shape.hybridPair?1:2);i++) {
    const h=5+((k+i*3)%5), sign=i===0?flip:-flip;
    out.push(item('ground',(k+i*3)%n,x+sign*(tw*.61+5+(k+i*3)%5),
      y+(i===0?-2:4)+(k%5)-2,Math.min(34,h*(1.7+(k%3)*.15)),h,.81,i===1&&shape.root&&k%3===0));
  }
  return out;
}
