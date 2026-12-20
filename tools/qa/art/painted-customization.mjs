import { build } from 'esbuild';
import { chromium } from 'playwright';
import { resolve, sep } from 'node:path';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const root = resolve('public');
const b = await build({ stdin:{contents:`
import { drawCharacterPortrait as portrait } from './src/rendering/characterPortrait.js';
import { newBroLookImage } from './src/rendering/newBroLook.js';
import { detailBody } from './src/rendering/newBroDetails.js';
import { paintedLook } from './src/rendering/playerSkins.js';
import { SHEET } from './src/rendering/newBroSwing.js';
import { newBroShirtFrame } from './src/rendering/newBroGearSheets.js';
Object.assign(window,{newBroShirtFrame,portrait, newBroLookImage,detailBody, paintedLook, SHEET});
`,resolveDir:process.cwd()},alias:{'@':resolve('src')}, bundle:true,format:'iife',write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.env.BASE_URL':'"/"'}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true});
try {
const page=await browser.newPage({viewport:{width:1450,height:1100}});
page.on('pageerror',e=>console.error(e.message,e.stack));
// WebKit routes blob URLs as well. Leave the locally recoloured PNGs to its native loader.
await page.route('http://local.test/**', async r=>{
  const path=new URL(r.request().url()).pathname;
  if(path==='/')return r.fulfill({contentType:'text/html',body:'<body style="background:#eee;margin:0">'});
  const p=resolve(root,'.'+path);
  if(!p.startsWith(root+sep)||!existsSync(p))return r.fulfill({status:404,body:''});
  return r.fulfill({path:p});
});
await page.goto('http://local.test/?paintedworld');
await page.addScriptTag({content:b.outputFiles[0].text});
const report=await page.evaluate(async()=>{
 const options = [
   {},{eyeColor:'ice'},{eyeStyle:'demon'},{eyeStyle:'sleepy'},{eyeStyle:'one-eye'},{eyeStyle:'wtf'},{eyeStyle:'alien'},
   {species:'alien',skin:'aliencyan',eyeStyle:'alien'},{species:'monkey',skin:'monkeybrown'},
   {species:'monkey'},{species:'alien'},{tattooArt:'3'.repeat(256)},{faceTattooArt:'3'.repeat(256)},
   {armTattooArt:'3'.repeat(256)},{pantsArt:'3'.repeat(256)},{shirt:'tshirt'},{shirt:'tshirt',shirtArt:'3'.repeat(256)},
   {cape:'crimson'}, {cape:'crimson',hair:'long'},
 ];
 const results = {};
 for(const dir of ['south','southwest','east','north','northeast','southeast','west','northwest']){
   const line=document.createElement('div');line.style='display:flex;height:130px';document.body.appendChild(line);
   let base,tee;
   const counts=[];
   for (const [i,opts] of options.entries()){
     const c=document.createElement('canvas');await window.portrait(c,{dir,...opts,reportGrids:true});
     if(!c.__btNewBro)throw Error('No painted portrait '+dir);
     for(const key of ['face','arms','tattoo','pants',...(opts.shirt?['shirt']:[])])if(!c.__btGrids?.[key]?.length)throw Error('Missing '+key+' grid '+dir+' '+i);
     const d=c.getContext('2d').getImageData(0,0,256,256).data;
     if(!base)base=d;
     if(opts.shirt&&!tee)tee=d;
     const before=opts.shirt?tee:base;
     let changed=0;
     for(let k=0;k<d.length;k+=4)if(d[k]!==before[k]||d[k+1]!==before[k+1]||d[k+2]!==before[k+2])changed++;
     counts.push(changed);
     const crop=document.createElement('canvas');crop.width=75;crop.height=130;
     if(i<=10)crop.getContext('2d').drawImage(c,91,12,74,105,0,0,74,105);
     else crop.getContext('2d').drawImage(c,54,0,148,256,0,0,75,130);
     line.appendChild(crop);
   }
   results[dir]=counts;
 }
 return results;
});
console.log(report);
if(process.env.SCREEN) await page.screenshot({path:process.env.SCREEN});
for(const [dir,v] of Object.entries(report)){
 if(!dir.startsWith('north'))for (const n of v.slice(1,7)) assert.ok(n>0,'eyes '+dir);
 for (const n of [...v.slice(9,15),v[16],v[17]]) assert.ok(n>0,'appearance '+dir);
}
// Verify each real source strip, including the non-square sword cut.
// Front artwork cannot appear on a back view, and a mirror gets its own bake.
const world = await page.evaluate(async () => {
 const ink = '3'.repeat(256);
 const changed = { tattoo:ink, tattooFace:ink, tattooArm:ink, pants:ink };
 const plain = window.paintedLook(null,null,null,'default','none',null);
 if (plain.key) throw Error('Plain look should use the shared sheet');
 const front = window.paintedLook(null,null,null,'ice','none',changed);
 const mirror = window.paintedLook(null,null,null,'ice','none',{...changed,mirror:true});
 if (front.key===mirror.key || front.detail.forDir('north').tattoo===ink) throw Error('Wrong side for ink');
 const stats={};
 for(const pose of ['stand','jog','hit','swing']) for(const dir of Object.keys(window.SHEET)){
   const key=(pose==='jog'?'run':pose)+'-'+dir;
   const roles=new Map();
   const img=await window.newBroLookImage('/sprites/newbro/'+key+'.png',key,null,null,null,roles);
   if(!img) throw Error('No texture for '+key);
   const eye = window.detailBody(img,roles,pose,dir,{iris:front.detail.iris});
   const skin = window.detailBody(img,roles,pose,dir,{art:front.detail.forDir(dir)});
   const c=document.createElement('canvas');
   const w=c.width=img.width, h=c.height=img.height;
   const fw=pose==='swing'?window.SHEET[dir].w:h;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   function data(layer){
     ctx.clearRect(0,0,w,h);ctx.drawImage(layer,0,0);
     return ctx.getImageData(0,0,w,h).data;
   }
   const a=data(img), b=data(skin), e=data(eye);
   const frames=Array(w/fw).fill(0), eyes=Array(w/fw).fill(0);
   for(let p=0;p<w*h;p++){
     const i=p*4, f=Math.floor((p%w)/fw);
     if(a[i+3]!==b[i+3]||a[i+3]!==e[i+3]) throw Error('Alpha changed '+key);
     if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])frames[f]++;
     if(a[i]!==e[i]||a[i+1]!==e[i+1]||a[i+2]!==e[i+2])eyes[f]++;
   }
   if(frames.some(v=>!v))throw Error('Missing tattoo frame '+key+' '+frames);
   if(dir.startsWith('north')&&eyes.some(Boolean))throw Error('Rear eyes '+key);
   const design={art:ink,tint:[180,200,225]};
   const swing=pose==='swing'?{ver:'qa', slice:(canvas,fw,fh,n)=>Array.from({length:n},()=>({canvas,fw,fh}))}:null;
   const shirt=(look)=>window.newBroShirtFrame('tshirt',pose,dir,0,look,swing);
   if(shirt({}))throw Error('Plain shirt allocated');
   for(let attempt=0;attempt<200&&!shirt(design);attempt++)await new Promise(r=>setTimeout(r,10));
   const print=shirt(design);
   if(!print||(!swing&&!print._btNewBroGear))throw Error('Missing tee '+key);
   stats[key]=[frames.length,Math.min(...frames),Math.min(...eyes)];
 }
 return stats;
});
console.log(world);
} finally {await browser.close()}
