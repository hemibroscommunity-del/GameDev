// Saved appearance IDs always refer to the original catalog. Only a draw call
// on the painted character substitutes an image and its matching fit metadata.
export const paintedItems = {
  hair: ['wavy','long','split-hair','dirty-blonde','slick-back-hair','afro','blonde-hair','flat-top'],
  headwear: ['beanie','red-cap','crown','wizard-hat','cowboy-hat'],
  eyewear: ['goggles']
};
export function paintedTraitId(group, id, drawn) {
  return drawn && paintedItems[group]?.includes(id) ? 'painted-' + id : id;
}
export function isPaintedItem(id) {
  return typeof id === 'string' && id.startsWith('painted-');
}
export function originalItemId(id) {
  return isPaintedItem(id) ? id.slice(8) : id;
}
// One tone curve per material across every facing. Samples are the dark
// contour, the illuminated base and a highlight in 8-bit luma respectively.
const ramps = {
  wavy:[20,78,170], long:[7,51,132], 'split-hair':[14,80,169],
  'dirty-blonde':[23,154,208], 'slick-back-hair':[4,36,132], afro:[15,48,78],
  'blonde-hair':[34,186,232], 'flat-top':[10,37,81],
  beanie:[14,81,140], 'red-cap':[19,82,146], crown:[28,194,241],
  'wizard-hat':[18,142,210], 'cowboy-hat':[22,84,155], goggles:[50,164,238],
  'newbro-beard':[10,62,108]
};
// Called once when baking a colour, never in the per-pixel draw loop.
// Input is the item by itself. Alpha and the body below are never painted.
export function shadeItemPixels(data, id, target) {
  id = originalItemId(id);
  if (!target || !Object.prototype.hasOwnProperty.call(ramps, id)) return;
  const [black, lit, spec] = ramps[id];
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
export function shadePaintedItem(img, id, target) {
  if (!target) return img;
  const cv=document.createElement('canvas');
  cv.width=img.naturalWidth || img.width;
  cv.height=img.naturalHeight || img.height;
  const ctx=cv.getContext('2d');
  ctx.drawImage(img,0,0);
  const p=ctx.getImageData(0,0,cv.width,cv.height);
  shadeItemPixels(p.data,id,target);
  ctx.putImageData(p,0,0);
  return cv;
}
