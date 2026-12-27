import { fittedStyle } from '../../data/wardrobe.js';
// v2.3.7428: Fit the Short Box beard and Arabian Robe.
import { eyeStyles, beardStyles } from '../../data/paintedStyles.js';
// Saved appearance IDs always refer to the original catalog. Only a draw call
// on the painted character substitutes an image and its matching fit metadata.
export const paintedItems = {
  hair: ['wavy','long','split-hair','dirty-blonde','slick-back-hair','afro','blonde-hair','flat-top'],
  headwear: ['beanie','red-cap','crown','wizard-hat','cowboy-hat',
    'russian-hat', 'old-school-helmet', 'top-hat', 'purple-hat', 'shark-hat', 'bandana',
    'sombrero', 'bucket-hat', 'fedora', 'mickey-ears', 'evil-crown', 'barbarian-helmet',
    'army-helmet', 'axe-head', 'golden-bucket', 'arabian-robe', 'headphones', 'devil-horns', 'cat-ears',
    'new-idea', 'bucket-hat-2', 'bandana-2', 'asian-hat', 'fez-hat', 'folded-brim',
    'gray-hat', 'safety-helmet', 'naruto-headband', 'cowboy-hat-2', 'chinese-hat', 'bandana-blue',
    'kermit-hat', 'spartan-helmet', 'halo'],
  eyewear: ['goggles', '3d-glasses', 'laser-glasses', 'thug-life', 'white-glass', 'golden-monocle', 'golden-glasses', 'eye-patch'],
  eyestyle: ['sleepy', 'one-eye', 'demon', 'wtf', 'alien']
};
// New styles already have one painted source, including on the older poses.
export const paintedFaces = {
  eyestyle: eyeStyles.map(style => style.id),
  facialhair: beardStyles.map(style => style.id),
};
export function paintedFace(group, id) {
  return isPaintedItem(id) || !!paintedFaces[group]?.includes(id);
}
const openHats = new Set(['axe-head', 'headphones', 'cat-ears', 'new-idea', 'bandana-2', 'naruto-headband', 'bandana-blue', 'halo']);
export function hatHasMask(id) {
  // v2.3.7171: only the painted axe has a leather cap beneath the blade.
  if (id === 'painted-axe-head') return true;
  return !!id && id !== 'none' && !openHats.has(originalItemId(id));
}
export function frontOnly(group, id) {
  return group === 'eyestyle' || (group === 'facialhair' && id !== 'newbro-beard')
    || (group === 'eyewear' && (id === 'golden-monocle' || (isPaintedItem(id) && id !== 'painted-goggles')));
}
export function paintedTraitId(group, id, drawn) {
  return drawn && paintedItems[group]?.includes(id) ? 'painted-' + id : id;
}
// The first five painted profiles look left on the shared east sheet.
// Reflect only those pixels about their own anchor. The face position and
// the body's east-to-west reflection still follow the normal pose.
const westFacingEyes = new Set([
  'painted-sleepy', 'painted-one-eye', 'painted-demon', 'painted-wtf', 'painted-alien',
]);
export function traitPlacementMeta(group, id, meta) {
  return meta && group === 'eyestyle' && westFacingEyes.has(id)
    ? { ...meta, reflectArt: 'east' } : meta;
}
export function isPaintedItem(id) {
  return fittedStyle(id) || (typeof id === 'string' && id.startsWith('painted-'));
}
export function originalItemId(id) {
  return typeof id === 'string' && id.startsWith('painted-') ? id.slice(8) : id;
}
// One tone curve per material across every facing. Samples are the dark
// contour, the illuminated base and a highlight in 8-bit luma respectively.
const ramps = {
  wavy:[20,78,170], long:[7,51,132], 'split-hair':[14,80,169],
  'dirty-blonde':[23,154,208], 'slick-back-hair':[4,36,132], afro:[15,48,78],
  'blonde-hair':[34,186,232], 'flat-top':[10,37,81],
  beanie:[14,81,140], 'red-cap':[19,82,146], crown:[28,194,241],
  'wizard-hat':[18,142,210], 'cowboy-hat':[22,84,155], goggles:[50,164,238],
  'newbro-beard':[10,62,108],
  sleepy:[42,146,216], 'one-eye':[14,88,193], demon:[33,151,246], wtf:[7,49,120],
  alien:[4,29,104], fierce:[13,86,184], happy:[12,54,112], wink:[14,115,197],
  feline:[28,144,239], storm:[20,114,230], starlit:[13,66,146],
  '3d-glasses':[54,185,238], 'white-glass':[65,186,248], 'thug-life':[8,55,141],
  'golden-monocle':[29,158,231], 'golden-glasses':[21,158,237],
  'eye-patch':[9,62,121], 'laser-glasses':[27,87,180],
  'russian-hat':[15,76,161], 'evil-crown':[18,91,161], 'top-hat':[12,53,106],
  'purple-hat':[14,73,140], 'arabian-robe':[43,173,240], 'bucket-hat-2':[16,60,105], bandana:[19,88,146],
  'bandana-blue':[12,67,128], 'old-school-helmet':[25,139,218], 'cat-ears':[11,42,99],
  'mickey-ears':[9,45,107], 'chinese-hat':[9,58,132]
};
// Called once when baking a colour, never in the per-pixel draw loop.
// Input is the item by itself. Alpha and the body below are never painted.
export function shadeItemPixels(data, id, target) {
  id = originalItemId(id);
  if (!target) return;
  const beard = paintedFaces.facialhair.includes(id);
  // Existing IDs keep their authored ramps. New copper and leather are darker
  // than glass and enamel, and share one ramp across all views.
  const fitted = fittedStyle(id), eyes = fitted && id.startsWith('eyes-');
  const curve = fitted ? (beard || id.startsWith('hair-') ? [12,92,182] : eyes ? [18,94,188] : [18,133,226])
    : Object.hasOwn(ramps, id) ? ramps[id] : beard ? ramps['newbro-beard']
    : paintedItems.headwear.includes(id) ? [20,115,202] : null;
  if (!curve) return;
  const [black, lit, spec] = curve;
  const ramp = new Uint8ClampedArray(256*3);
  for (let y=0; y<256; ++y) {
    const t = Math.max(0, Math.min(1, (y-black)/(lit-black)));
    const shine = Math.min(1, Math.max(0,(y-lit)/(spec-lit)));
    for (let k=0; k<3; k++) {
      ramp[y*3+k] = 9 + (target[k]-9)*Math.pow(t,.83) + (255-target[k])*shine*(id === 'crown' ? .81 : .54);
    }
  }
  for (let i=0; i<data.length; i+=4) {
    if (!data[i+3]) continue;
    const r=data[i], g=data[i+1], b=data[i+2];
    const y=Math.round(.299*r+.587*g+.114*b);
    if (y<=black) continue;
    // Leave sclera, catchlights, deep pupils and the darkest keylines untouched.
    if (eyes && (y > 183 || y < 31)) continue;
    if (fitted && !eyes && y > 224) continue;
    // Keep whites, pupils, specular highlights and metal fittings independent.
    if (id==='one-eye' || id==='fierce') { if (b < r+22 || b < g+8) continue; }
    if (id==='wink' && (g < r+12 || g < b+10)) continue;
    if (id==='sleepy' && (b < g+6 || r < g+6 || y < 52)) continue;
    if (id==='wtf' && y > 92) continue;
    if (id==='feline' && (r < 133 || g < 64 || b > g*.62)) continue;
    if (id==='storm' && (b < r+15 || y>229)) continue;
    if (id==='starlit' && (b < g+19 || y>222)) continue;
    if (id==='alien' && y>126) continue;
    if (id==='demon' && y>237) continue;
    if (id==='white-glass' && (y<99 || y>233 || b<r)) continue;
    if (id==='3d-glasses' && (b>r+16 || r>g+72)) continue;
    if (id==='laser-glasses' && (r<g+65 || r<b+50)) continue;
    if (id==='thug-life' && (b>r+5 || y>155)) continue;
    if (id==='golden-monocle' && (b>g*.55 || g<53)) continue;
    if (id==='eye-patch' && (r>130 || y>105)) continue;
    if (id==='braided' && r>128 && g>r*.63 && b<g*.58) continue;
    if (id==='russian-hat' && (y>146 || b<r+12)) continue;
    if (id==='evil-crown' && r>g*1.65) continue;
    if (id==='top-hat' && r>g*1.6) continue;
    if ((id==='cat-ears' || id==='mickey-ears') && r>g*1.55) continue;
    if (id==='naruto-headband' && b<r+21) continue;
    if (id==='goggles' && (g<86 || b<g+6 || b<r+30 || y>224)) continue;
    if (id==='crown' && r>g*1.7 && (g<42 || b>g*.78)) continue;
    if (id==='cowboy-hat' && r>133 && g>r*.50 && b<g*.30) continue;
    if (id==='wizard-hat' && y<113) {
      // Feather the cloth into the dark hatband and underside of the brim.
      const q=Math.max(0, (y-68)/45);
      const weight=.26+.74*q*q*(3-2*q);
      for (let c=0; c<3; ++c) {
        const fabric=y*(.65+c*.06);
        data[i+c]=fabric+(ramp[y*3+c]-fabric)*weight;
      }
      continue;
    }
    if (id==='red-cap' && Math.max(r,g,b)-Math.min(r,g,b)<28) continue;
    if (id==='flat-top' && r>g*1.7 && r>64) continue;
    data[i]=ramp[y*3]; data[i+1]=ramp[y*3+1]; data[i+2]=ramp[y*3+2];
  }
}
