/* v2.3.6227. One small batched mesh borrows the exact pose that was hit.
   Each site is a moving pivot. Bisecting between neighbours cuts the
   silhouette into interlocking convex pieces, with no stencil masks,
   GPU readback, new images or per-fragment display objects. */
import { MeshSimple } from 'pixi.js';
import { hash01 } from '../game/elemWindup.js';

// Normalized to the actor's visible cell. Broad panels keep a wing,
// horn or cap readable while smaller pieces leave the centre first.
const wing = [[.18,.3],[.17,.64],[.48,.48],[.52,.78],[.82,.25],[.83,.58]];
const shell = [[.45,.2],[.2,.43],[.68,.36],[.42,.54],[.82,.62],[.16,.78],[.54,.8]];
const tower = [[.44,.14],[.76,.25],[.18,.38],[.48,.48],[.83,.62],[.32,.8],[.62,.83]];
const shard = [[.33,.14],[.63,.13],[.15,.4],[.46,.34],[.8,.35],[.24,.63],
  [.54,.57],[.76,.65],[.39,.85],[.61,.84]];
const coil = [[.5,.12],[.28,.27],[.69,.36],[.45,.5],[.22,.63],[.76,.72],[.44,.83]];
const petal = [[.48,.15],[.21,.27],[.77,.3],[.45,.47],[.14,.66],[.82,.64],[.32,.82],[.62,.8]];
const patterns = {
  ink:petal, slime:shard, claw:shell, wing, plume:wing, moth:wing, thunder:wing, bloom:petal, maw:petal, puffer:petal,
  timber:tower, granite:tower, skiff:tower, coil, current:coil, vortex:coil,
  mirror:shard, glacier:shard, glass:shard, geode:shard, kiln:shard, basalt:shard,
};

// Clip against the half plane containing a. Inside edges coincide exactly.
function bisect(poly, a, b) {
  const nx = b.x-a.x, ny = b.y-a.y;
  const edge = (nx*(b.x+a.x) + ny*(b.y+a.y)) * .5;
  const result = [];
  let prev = poly.at(-1), p = prev.x*nx + prev.y*ny - edge;
  for (const pt of poly) {
    const q = pt.x*nx + pt.y*ny - edge;
    if ((p <= 0) !== (q <= 0)) {
      const t = p / (p-q);
      result.push({ x:prev.x + (pt.x-prev.x)*t, y:prev.y + (pt.y-prev.y)*t });
    }
    if (q <= 0) result.push(pt);
    prev = pt;
    p = q;
  }
  return result;
}

export function cutPose(kind, seed, body, foot, side) {
  const texture = body.texture;
  const { width, height } = texture.orig;
  const trim = texture.trim || texture.orig;
  const left = (texture.trim?.x ?? 0) / width, top = (texture.trim?.y ?? 0) / height;
  const spanX = trim.width / width, spanY = trim.height / height;
  const sites = (patterns[kind] || shell).map(([x,y],i) => ({
    x: x + .14*(hash01(seed,i+71)-.5), y: y + .14*(hash01(seed,i+89)-.5),
  }));
  const points = [], uv = [], indices = [], parts = [];
  // Work in units of 100 per frame width about the planted feet. Map
  // via orig, not frame, so Pixi can undo trims and mirroring just once.
  const px = u => (body.x + (u-body.anchor.x)*width*body.scale.x) * 100/side;
  const py = v => (body.y-foot + (v-body.anchor.y)*height*body.scale.y) * 100/side;
  for (const site of sites) {
    let poly = [{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
    for (const other of sites) if (site !== other) poly = bisect(poly,site,other);
    const first = points.length/2;
    for (const v of poly) {
      const u0 = left + spanX*v.x, v0 = top + spanY*v.y;
      points.push(px(u0), py(v0));
      uv.push(u0, v0);
    }
    for (let j=2;j<poly.length;j++) indices.push(first,first+j-1,first+j);
    parts.push({ first:2*first, end:points.length,
      x:px(left+spanX*site.x), y:py(top+spanY*site.y) });
  }
  const mesh = new MeshSimple({ texture, vertices:new Float32Array(points),
    uvs:new Float32Array(uv), indices:new Uint32Array(indices), eventMode:'none' });
  mesh.tint = body._btBaseTint ?? 0xffffff;
  const geo = mesh.geometry;
  // Mesh.destroy releases its reference. This private geometry owns its buffers.
  mesh.once('destroyed', () => geo.destroy(true));
  return { mesh, parts, points };
}

export function movePiece(out, points, part, x, y, angle, sx, sy) {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let i=part.first;i<part.end;i+=2) {
    const dx = (points[i]-part.x)*sx, dy = (points[i+1]-part.y)*sy;
    out[i] = x + c*dx - s*dy;
    out[i+1] = y + s*dx + c*dy;
  }
}
