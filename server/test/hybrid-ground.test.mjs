/* v2.3.7540: visual proof: existing fixed indexed pages, precise material gating,
   deterministic decoration, page lifecycle and cap without Pixi/DOM. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { shapeFileFor } from '../../src/rendering/litLayout.js';
import {HYBRID_CAP, hybridBiome, hybridMaterialFits, hybridFootprint, hybridFootingPlan, materialObjectModes, applyMaterialObjectRoutes} from '../../src/rendering/hybridGround.js';
import { groundMaterialPaintEnabled, groundMaterialPaintId, groundMaterialAddress } from '../../public/tools/world/core/groundMaterialPaint.js';
const lands = ['frost','ember','sky','hollows','thunder','tidal','mist','verdant'];
const url = p => new URL('../../'+p,import.meta.url);
const inflate = b => inflateSync(b);
test('all eight packed atlases decode at native size; old indices and RGBA are exactly preserved outside new empty slots', async () => {
 for (const b of lands) {
  const id=b+'-1';
  const old=await decodePng8(readFileSync(url('public/material-preview/world/objects/'+id+'.png')),inflate);
  const fresh=await decodePng8(readFileSync(url('public/material-hybrid/world/objects/'+id+'.png')),inflate);
  assert.ok(old&&fresh,id); assert.equal(old.w,fresh.w);assert.equal(old.h,fresh.h);
  assert.ok(fresh.n<=256 && fresh.n>=old.n);assert.deepEqual(fresh.rgb.subarray(0,old.n*3),old.rgb);assert.deepEqual(fresh.alpha.subarray(0,old.n),old.alpha);
  const meta=JSON.parse(readFileSync(url('public/material-hybrid/world/objects/'+id+'.json')));
  const slots=Object.entries(meta.frames).filter(([name])=>name.startsWith('hybrid-'));
  assert.equal(slots.length,['ember','verdant'].includes(b)?18:12);
  assert.equal(shapeFileFor('/material-hybrid/world/objects/'+id+'.png?v=1'),'/world/shapes/'+id+'.png');
  const mask=new Uint8Array(old.w*old.h);
  for (const [,v] of slots) {
    const f=v.frame;assert.ok(f.x>=0&&f.y>=0&&f.x+f.w<=old.w&&f.y+f.h<=old.h);
    for(let y=f.y;y<f.y+f.h;y++)for(let x=f.x;x<f.x+f.w;x++){
      const off=y*old.w+x;assert.equal(mask[off],0);mask[off]=1;assert.equal(old.alpha[old.idx[off]],0);
    }
  }
  for (let i=0;i<mask.length;i++)if(!mask[i])assert.equal(fresh.idx[i],old.idx[i],id+' '+i);
  assert.ok(fresh.alpha.some(a=>a>0&&a<255),id+' contact alpha');
 }
});
test('material gates reject water, roads, other biomes and town; footprint plan is deterministic, bounded and ankle-low',()=>{
 for(const b of lands){
  assert.equal(hybridBiome(b+'-1'),b);assert.equal(hybridBiome(b+'-2'),b);
  for(let i=1;i<=4;i++)assert.equal(hybridMaterialFits({id:b+'-'+i},b),true);
  assert.equal(hybridMaterialFits({id:'road'},b),false);
  assert.equal(hybridMaterialFits({id:'commons'},b),false);
  assert.equal(hybridMaterialFits({id:b+'-1',water:true},b),false);
  assert.equal(hybridMaterialFits({id:lands.find(x=>x!==b)+'-1'},b),false);
  const shape=hybridFootprint('deadtree',250);
  const a=hybridFootingPlan({x:100,y:100,width:shape.width,shape,seed:99,biome:b});
  assert.deepEqual(a,hybridFootingPlan({x:100,y:100,width:shape.width,shape,seed:99,biome:b}));
  assert.equal(a.length,3);
  assert.ok(a.filter(x=>x.kind==='ground').every(x=>x.h<=9&&x.w<=34));
  assert.ok(a.filter(x=>x.kind==='contact').every(x=>x.w>x.h*2));
 }
 assert.equal(hybridMaterialFits({id:'border-ember-frost'},'ember'),true);
 assert.equal(hybridMaterialFits({id:'border-ember-frost'},'sky'),false);
 assert.equal(hybridBiome('town-1'),null);assert.equal(hybridFootprint('tumbleweed',32),null);
});
test('real prop-footing class reuses atlas; cap, changed-page teardown, default behavior and no path stamp',()=>{
 const code=readFileSync(url('src/rendering/propFooting.js'),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'');
 class Sprite {
  constructor(tex){this.texture=tex;this.anchor={set(){}};this.scale={set(){}};this.position={set(){}}}
  destroy(){this.destroyed=true;this.parent.removeChild(this)}
 }
 const layer=()=>({sprites:new Set(),addChild(s){this.sprites.add(s);s.parent=this},removeChild(s){this.sprites.delete(s)}});
 const ground=layer(),entities=layer();
 let mat={id:'ember-1'},tex=Object.fromEntries([...Array.from({length:12},(_,i)=>'hybrid-ground-'+i),...Array.from({length:6},(_,i)=>'hybrid-contact-'+i)].map(k=>[k,{orig:{width:20,height:12}}]));
 const Footing=Function('Sprite','wheelGroundAt','document','destroyTextures','HYBRID_CAP','hybridBiome','hybridMaterialFits','hybridFootprint','hybridFootingPlan',code+'\nreturn PropFooting;')(Sprite,()=>mat,undefined,()=>{},HYBRID_CAP,hybridBiome,hybridMaterialFits,hybridFootprint,hybridFootingPlan);
 const f=new Footing(ground,entities,null,()=>tex);f.page={cells:[{}]};
 const N=100, ids=Array.from({length:N},(_,i)=>i);
 const ix={pageNames:['ember-1'],page:[-1,0],pk:ids.map(()=>1),w:[0,60],scl:[0,1],
    o:{kinds:['deadtree'],kind:ids.map(()=>0),piece:ids.map(()=>0),flip:ids.map(()=>0),x:ids.map(i=>100+i*70),y:ids.map(()=>80),rails:{}}};
 const hosts=new Map(ids.map(i=>[i,{}]));
 f.update(ix,hosts,1);assert.equal(f.hybridUsed,HYBRID_CAP);
 const old=[...ground.sprites,...entities.sprites].filter(p=>p.label==='hybridFooting');
 f.update(ix,hosts,1);assert.equal(f.hybridUsed,HYBRID_CAP);
 tex=null;f.update(ix,hosts,2);assert.equal(f.hybridUsed,0);assert.ok(old.every(p=>p.destroyed));
 mat={id:'road'};tex=Object.fromEntries([...Array.from({length:12},(_,i)=>'hybrid-ground-'+i),...Array.from({length:6},(_,i)=>'hybrid-contact-'+i)].map(k=>[k,{orig:{width:20,height:12}}]));
 f.update(ix,hosts,3);assert.equal(f.hybridUsed,0);
 hosts.clear();f.update(ix,hosts,4);assert.equal(ground.sprites.size+entities.sprites.size,0);assert.equal(f.hybridUsed,0);
});

test('all 16 painted object pages preserve native dimensions and the exact original alpha shape',async()=>{
 for(const b of lands)for(let n=1;n<=2;n++){
  const id=b+'-'+n;
  const a=await decodePng8(readFileSync(url('public/world/objects/'+id+'.png')),inflate);
  const p=await decodePng8(readFileSync(url('public/material-preview/world/objects/'+id+'.png')),inflate);
  assert.ok(a&&p,id);assert.equal(p.w,a.w);assert.equal(p.h,a.h);assert.ok(p.n<=a.n);
  for(let i=0;i<a.idx.length;i++)assert.equal(a.alpha[a.idx[i]],p.alpha[p.idx[i]],id+' '+i);
 }
});
test('all eligible ground A/B swatches retain source dimensions and indexed palette cap; waters and hub are excluded',async()=>{
 const fs=await import('node:fs');
 const man=JSON.parse(readFileSync(url('public/world/ground/manifest.json')));
 const files=new Set(fs.readdirSync(url('public/material-preview/world/ground')));
 let checked=0;
 for(const s of man.swatches)for(const v of s.versions){
  if(v!=='A'&&v!=='B')continue;
  const id=s.id,k=id+'-'+v+'.png';
  const on=/^(frost|ember|sky|hollows|thunder|tidal|mist|verdant)-[1-4]$/.test(id)||id.startsWith('border-')||id==='lava'||id==='gravel';
  assert.equal(files.has(k),on,k);if(!on)continue;
  const a=await decodePng8(readFileSync(url('public/world/ground/'+k)),inflate);
  const p=await decodePng8(readFileSync(url('public/material-preview/world/ground/'+k)),inflate);
  assert.ok(a&&p,k);assert.equal(p.w,a.w);assert.equal(p.h,a.h);assert.ok(p.n<=64);
  checked++;
 }
 assert.equal(checked,84);
});

test('default and both explicit comparator switches route only one native address per sheet / image',()=>{
 const atlases=lands.flatMap(b=>[1,2].map(n=>({name:b+'-'+n,sheet:b+'-'+n+'.json',image:b+'-'+n+'.png'}))).concat({name:'commons-1',sheet:'commons-1.json',image:'commons-1.png'});
 const base='/world/objects/', versioned=p=>p+'?v=0123456789';
 const make=()=>({sheets:atlases.map(a=>versioned(base+a.sheet)),images:atlases.map(a=>versioned(base+a.image))});
 const legacy=make();
 const modes=[['',true,true],['?materialpaint=0',false,false],['?materialhybrid=0',true,false],['?x=1&materialpaint=off&materialhybrid=1',false,false],['?materialpaint=1&materialhybrid=false',true,false]];
 for(const [search,paint,hybrid] of modes){
  const picked=materialObjectModes(search);assert.deepEqual(picked,{paint,hybrid},search);
  const index=make(), calls=[];
  const result=applyMaterialObjectRoutes(index,atlases,picked,path=>{calls.push(path);return versioned(path)});
  assert.equal(result,index);assert.equal(result.sheets.length,atlases.length);assert.equal(result.images.length,atlases.length);
  for(let i=0;i<atlases.length;i++){
   const a=atlases[i],town=a.name==='commons-1',primary=a.name.endsWith('-1');
   const wantSheet=hybrid&&!town&&primary?versioned('/material-hybrid/world/objects/'+a.sheet):legacy.sheets[i];
   const wantImage=paint&&!town?versioned((hybrid&&primary?'/material-hybrid/world/objects/':'/material-preview/world/objects/')+a.image):legacy.images[i];
   assert.equal(result.sheets[i],wantSheet,search);assert.equal(result.images[i],wantImage,search);
  }
  assert.equal(calls.length,paint?(hybrid?24:16):0);
  assert.equal(new Set(calls).size,calls.length);
 }
});
test('actual ground worker helper preserves original water, hub, Studio and E edge routes in every switch mode',()=>{
 const legacy='/world/ground/original-A.png?v=legacy';
 for(const [search,live,enabled] of [['',true,true],['?materialpaint=0',true,false],['?materialpaint=off',true,false],['?materialhybrid=0',true,true],['',false,false]]){
  assert.equal(groundMaterialPaintEnabled(search,live),enabled);
  for(const id of [...lands.flatMap(b=>[1,2,3,4].map(n=>b+'-'+n)),'border-ember-frost','gravel','lava','sea','shallows','fresh','commons','street','town-yard','road','boardwalk']){
   const eligible=!['sea','shallows','fresh','commons','street','town-yard','road','boardwalk'].includes(id);
   assert.equal(groundMaterialPaintId(enabled,id),enabled&&eligible);
   for(const v of ['A','B','E'])assert.equal(groundMaterialAddress(enabled,id,v,legacy),enabled&&eligible&&v!=='E'?'/material-preview/world/ground/'+id+'-'+v+'.png?v=7540':legacy);
  }
 }
});
