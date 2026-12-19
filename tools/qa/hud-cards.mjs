/* v2.3.7321. Run node tools/qa/hud-cards.mjs. Real cards and CSS, with
   the game HUD's published boxes and a local, disposable player list. */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { hudCardSlot } from '../../src/game/hudCap.js';

const play = { left:46, top:0, width:752 };
const map = { left:650, top:0, w:148, h:124 };
const frameOff = { on:false, kind:'side', w:242, h:84, over:38 };
assert.equal(hudCardSlot(frameOff,play,map,264),null);
assert.equal(hudCardSlot({...frameOff,on:true,kind:''},play,map,264),null);
assert.equal(hudCardSlot({...frameOff,on:true},play,null,264),null);
const minimized = {on:true,kind:'side',w:44,h:44,over:0,minimized:true};
const gap = hudCardSlot(minimized,play,map,264,{bell:46});
assert(gap.left>=play.left+44+8 && gap.left+gap.w<=map.left-46);


const fixture = `
  import React from 'react';
  import {createRoot} from 'react-dom/client';
  import {hudFrameBoxSet} from './src/game/hudCap.js';
  import {PinAskCard} from './src/ui/PinCards.jsx';
  import {pinAskOpen} from './src/game/pinSlots.js';
  import NmlBadge from './src/ui/mobile/NmlBadge.jsx';
  import NmlAskCard from './src/ui/mobile/NmlAskCard.jsx';
  import {PlayerListPanel} from './src/ui/panels/PlayerListPanel.jsx';
  import {QuestBannerLayer} from './src/ui/panels/QuestBannerLayer.jsx';
  const root = createRoot(document.querySelector('main'));
  const stateRef = {current:{currentZone:'wheel',channel:{},_serverCaps:{party:true,trade2:true}}};
  window.events=[];
  window.showHud = (kind,w,h,over) => {
    hudFrameBoxSet({kind,w,h,over,minimized:w===44});
    const html = document.documentElement.style;
    html.setProperty('--bt-hudframe-h', h+'px');
    html.setProperty('--bt-hudframe-over', over+'px');
    Object.assign(document.querySelector('.bt-hudframe').style,{width:w+'px',height:h+'px'});
    const offset = document.documentElement.hasAttribute('data-hudflush') ? 0 : 8;
    Object.assign(document.querySelector('.bt-hud-fold').style,{top:(h+offset)+'px',height:over+'px'});
  };
  window.show = kind => {
    if (kind === 'arrive' || kind === 'remove') {
      pinAskOpen(kind,'blue');
      root.render(<PinAskCard stateRef={stateRef} mapOpen={false}/>);
    } else if (kind === 'nml') root.render(<NmlAskCard stateRef={stateRef}/>);
    else if (kind === 'danger') root.render(<NmlBadge stateRef={stateRef}/>);
    else if (kind === 'people') root.render(
      <PlayerListPanel playerList={Array.from({length:18},(_,i)=>({id:i+1,name:'Tester '+(i+1)}))}
        setShowPlayerList={()=>root.render(null)} setInspectPlayer={p=>window.events.push(p.id)}/>);
    else if (kind === 'quest') root.render(<QuestBannerLayer msg={{kind:'accepted',title:'Frost Bite',ts:1}} holdMs={4000}/>);
    else root.render(null);
  };
`;
const ui = await build({
  stdin:{resolveDir:process.cwd(),loader:'jsx',contents:fixture}, bundle:true,write:false,outdir:'unused',
  alias:{'@':process.cwd()+'/src'}, define:{'process.env.NODE_ENV':'"production"'},
  plugins:[{name:'local',setup(b){
    b.onResolve({filter:/\/game\/nmlAsk\.js$/},()=>({path:'ask',namespace:'local'}));
    b.onLoad({filter:/.*/,namespace:'local'},()=>({contents:`
      export const nmlAskCurrent=()=>({why:'tap',demo:true,name:'Test',id:'sample'}),
        nmlAskSubscribe=()=>()=>{}, nmlAskMs=()=>60000,nmlHitBack=()=>false,
        nmlAskClose=()=>{},nmlAskAnswer=(_,answer)=>window.events.push(answer);`}));
  }}],
});
// The No Man’s Land rules also pull in the shared window styles.
const script = ui.outputFiles.find(f=>f.path.endsWith('.js')).text;
const css = ['src/styles/game.css','src/ui/hud/hudArt.css'].map(file=>readFileSync(file,'utf8')).join('\n')
  + '\n' + (ui.outputFiles.find(f=>f.path.endsWith('.css'))?.text || '');
const browser = await chromium.launch({ headless: true });
const overlaps = (a,b)=>a.x<b.x+b.width && a.x+a.width>b.x && a.y<b.y+b.height && a.y+a.height>b.y;
try {
  for (const [width,height,inset,worldH,kind,w,h,over,mw,mh,flush=true] of [
    [844,390,46,248,'side',242,83.5,38,148,124],
    [844,390,69,248,'side',242,83.5,38,148,124],
    [667,375,0,236,'side',242,83.5,38,148,124],
    [667,375,0,236,'side',242,83.5,38,148,124,false],
    [932,430,52,290,'side',242,83.5,38,148,124],
    [820,1180,0,782,'tablet',300,104,37,148,124],
    [768,1024,0,685,'tablet',300,104,37,148,124],
    [390,844,0,563,'',242,124,0,148,124],
  ]) {
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(3600);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,280));});
    const playW = width-2*inset, mapX = width-inset-mw;
    await page.route('**/*',r=>{
      const url = new URL(r.request().url());
      if (url.origin !== 'http://localhost') return r.abort();
      if (url.pathname === '/') return r.fulfill({contentType:'text/html',body:`<!doctype html>
        <html data-oghud="1" data-notopbar="1" data-hudflush="1"><meta name="viewport" content="width=device-width,initial-scale=1">
        <body><div class="brotown-wrap" style="position:absolute;top:0;left:${inset}px;width:${playW}px;height:${worldH}px;background:#384c56">
        <canvas class="brotown-canvas" style="position:absolute;inset:0;width:100%;height:100%"></canvas>
        <div class="bt-hudart bt-hudframe" style="background:#735650"></div>
        <div class="bt-hudart bt-hud-fold" style="width:44px;background:#735650"></div>
        <main></main></div>
        <div id="mini" style="position:fixed;top:0;left:${mapX}px;width:${mw}px;height:${mh}px;background:#315e4d"></div>
        <script>window.__btWheelMini={left:${mapX},top:0,w:${mw},h:${mh}}</script>
        <script src="/fixture.js"></script></body></html>`});
      if (url.pathname === '/fixture.js') return r.fulfill({contentType:'application/javascript',body:script});
      return r.abort();
    });
    await page.goto('http://localhost/'+(flush?'':'?hudflush=0'));
    if (!flush) await page.evaluate(()=>document.documentElement.removeAttribute('data-hudflush'));
    await page.addStyleTag({content:css});
    await page.evaluate(args=>window.showHud(...args),[kind,w,h,over]);
    const rect=sel=>page.locator(sel).boundingBox();
    const frame=await rect('.bt-hudframe'), tab=await rect('.bt-hud-fold'), mini=await rect('#mini');
    const checked=[];
    for(const [view,sel] of [['arrive','[data-pin-ask=arrive]'],['remove','[data-pin-ask=remove]'],
      ['nml','[data-nml-ask=tap]'],['people','.bt-plist'],['quest','.bt-qw-plate']]){
      if(view==='quest' && !kind) continue;
      await page.evaluate(v=>window.show(v),view);
      await page.locator(sel).waitFor();
      if(view==='quest') await page.waitForFunction(()=>!!document.querySelector('[data-hud-quest]'));
      if(view==='quest') await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.animationName==='bt-quest-rise').map(a=>a.finished)));
      const r=await rect(sel);
      const info=JSON.stringify({width,view,r,frame,tab,mini});
      assert(!overlaps(r,frame) && (!over || !overlaps(r,tab)) && !overlaps(r,mini),info);
      assert(r.x>=inset-1 && r.x+r.width<=width-inset+1 && r.y>=0 && r.y+r.height<=worldH+1,info);
      if(kind==='side' && view!=='quest') {
        const hero={x:width/2-27,y:worldH/2-62,width:54,height:72};
        assert(!overlaps(r,hero),info);
      }
      if(view==='nml') await page.locator('[data-nml-ask-ignore]').tap();
      if(view==='people'){
        const items=page.locator('.bt-plist-rows');
        assert(await items.evaluate(el=>el.scrollHeight>el.clientHeight));

        const close='.bt-plist .bt-inspect-close';
        const b=await rect(close);
        assert(b.width===44 && b.height===44 && b.y+b.height<=(await rect('.bt-plist-item:first-child')).y+0.5,info);
        await page.locator('.bt-plist-rows').evaluate(el=>{el.scrollTop=el.scrollHeight;});
        assert.deepEqual(await rect(close),b);
        await page.locator(close).tap();
        await page.locator(sel).waitFor({state:'detached'});
        await page.evaluate(()=>window.show('people'));
        await page.locator('.bt-plist-item:first-child').tap();
      }
      checked.push(view);
      await page.evaluate(()=>window.show(null));
      await page.locator(sel).waitFor({state:'detached'});
    }
    if (kind==='side') {
      await page.evaluate(({mapX,mh,mw})=>{
        window.__btPlaceHold = {nml:2};
        window.__btWheelPlate={left:mapX,top:mh,width:mw,height:23};
        const bell=document.createElement('button');
        bell.dataset.alertsBell='1';
        Object.assign(bell.style,{position:'fixed',left:(mapX-34)+'px',top:mh+'px',width:'40px',height:'40px'});
        document.body.appendChild(bell);
        window.show('danger');
      },{mapX,mh,mw});
      const danger=await rect('[data-nml-badge]');
      assert(danger.width>=40 && !overlaps(danger,mini) && !overlaps(danger,await rect('[data-alerts-bell]')));
      checked.push('danger');
    }
    assert.deepEqual(await page.evaluate(()=>window.events),['ignore',1]);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,playW,flush?'flush':'inset',checked.join(' '));
    await page.close();
  }
} finally { await browser.close(); }
