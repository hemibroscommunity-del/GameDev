/* v2.3.7341. The production building panels in the game's padded room card.
   No server, account, inventory writes or live purchases. Run from the root. */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

const ui = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { setActionTransport } from './src/game/actions.js';
    import { BuildingRoom } from './src/ui/panels/buildings/BuildingRoom.jsx';
    import { roomIdFor } from './src/data/buildingRooms.js';
    import { GemWorksPanel } from './src/ui/panels/buildings/GemWorksPanel.jsx';
    import { SmithyPanel } from './src/ui/panels/buildings/SmithyPanel.jsx';
    import { WoodworkPanel } from './src/ui/panels/buildings/WoodworkPanel.jsx';
    import { CookPanel } from './src/ui/panels/buildings/CookPanel.jsx';
    import { FeedSeedPanel } from './src/ui/panels/buildings/FeedSeedPanel.jsx';
    window.requests = [];
    setActionTransport({send:msg=>window.requests.push(msg)});
    const panels = {gemcut:GemWorksPanel,enchant:GemWorksPanel,forge:SmithyPanel,woodwork:WoodworkPanel,cook:CookPanel,farm:FeedSeedPanel};
    const R = {lifeSkills:{},inventory:{shard_frost:47,shard_ember:2,shard_thunder:1,rare_gem:1,ore_copper_ore:10},
      weapon:{name:'Sword',tier:'common',gems:[]},rangedWeapon:{name:'Bow',tier:'common',gems:[]},coins:200};
    const stateRef = {current:{rpg:R,channel:{},_serverCaps:{shardcrack:true,weapongem:true,meals:true,cookRows:12,farm:true,
      farmorders:true,farmCrops:14,harden:true,hardenedwood:true,trapcraft:true,smelting:true,onetoone:true,armorforge:true,salvage:true}}};
    function App(){
      const [p,open]=React.useState('gemcut');
      window.openBench=open;
      window.addGem=()=>{R.inventory.gem_frost=1;};
      const C=panels[p], desk=window.desk;
      if(!C) return null;
      return <div className="bt-inspect" style={{alignItems:p==='forge'?'flex-end':C===GemWorksPanel?'flex-start':'center'}} onClick={()=>open(null)}>
        <div className="bt-inspect-card" data-building-panel={p} data-room={roomIdFor(p)||undefined} onClick={e=>e.stopPropagation()}
          style={{width:desk?'min(470px, calc(100% - 32px))':'min(360px, calc(100vw - 24px))',
            maxHeight:p==='forge'&&desk?'92%':'100%',overflowY:'auto',maskImage:'linear-gradient(180deg, #000 calc(100% - 18px), transparent)'}}>
          <div className="bt-inspect-closebar"><button className="bt-inspect-close bt-xclose" data-building-close="" aria-label="Close" onClick={()=>open(null)}>✕</button></div>
          <BuildingRoom key={roomIdFor(p)||p} panel={p}/>
          <C tab={p} onTab={open} rpgState={R} stateRef={stateRef} setBuildingPanel={open} setRpgState={()=>{}}/>
        </div></div>
    }
    createRoot(document.querySelector('main')).render(<App/>);
  `},
  define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.env.BASE_URL':'"/"'},
  alias:{'@':resolve('src')}, bundle:true,write:false,outdir:'unused',logLevel:'silent',
});
const css=readFileSync('src/styles/game.css','utf8') + '\n' + (ui.outputFiles.find(f=>f.path.endsWith('.css'))?.text||'');
const script=ui.outputFiles.find(f=>f.path.endsWith('.js')).text;
const pub=resolve('public');
const browser=await chromium.launch({ headless: true });
try {
  for(const [width,height,play,dash,off] of [
    [568,320,546,106],[667,375,667,127],[844,390,752,110],[844,390,706,142],[932,430,828,140],
    [320,568,320,170],[375,667,375,171],[390,844,390,240],[768,1024,768,264],
    [1440,900,1100,224],[844,390,752,110,true],
  ]) {
    const desk=width>=1200, errors=[];
    const page=await browser.newPage({viewport:{width,height},hasTouch:!desk,serviceWorkers:'block'});
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,345));});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!=='http://localhost'||r.request().method()!=='GET')return r.abort();
      if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:`<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1">
        <body><main style="position:absolute;left:${(width-play)/2}px;top:0;height:100%;width:${play}px;--dash-h:${dash}px"></main>
        <script>window.desk=${desk};</script><script src="/fixture.js"></script></body></html>`});
      if(u.pathname==='/fixture.js')return r.fulfill({contentType:'application/javascript',body:script});
      const file=resolve(pub,'.'+u.pathname);
      if(file.startsWith(pub+sep)&&/\.(webp|png|svg|woff2|jpg)$/.test(file)) {
        try{return r.fulfill({body:readFileSync(file),contentType:file.endsWith('svg')?'image/svg+xml':'image/'+file.split('.').pop()});}catch{}
      }
      return r.abort();
    });
    await page.goto('http://localhost/'+(off?'?shell=0':''));
    await page.addStyleTag({content:css});
    await page.waitForSelector('[data-shard-crack]');
    const card=page.locator('[data-building-panel]');
    const close=page.locator('[data-building-close]');
    const side=width>height && height<600;
    const touch=async loc=>desk?loc.click():loc.tap();
    // Sample the top, middle and bottom before tapping. Browser automation can
    // otherwise silently scroll an obscured button into view for the test.
    const check=async (selector,h=44)=>{
      const result=await page.locator(selector).first().evaluate(el=>{
        const b=el.getBoundingClientRect();
        const hit=[3,b.height/2,b.height-3].every(d=>el.contains(document.elementFromPoint(b.x+b.width/2,b.y+d)));
        return {x:b.x,y:b.y,w:b.width,h:b.height,hit};
      });
      assert(result.hit && result.h>=h-0.5 && result.y>=0 && result.y+result.h<=height-dash-11 &&
        result.x>=(width-play)/2 && result.x+result.w<=(width+play)/2,JSON.stringify({width,height,play,selector,result}));
    };
    const views={
      gemcut:['[data-gem-tab="gemcut"]','[data-gem-tab="enchant"]','[data-crack-one]','[data-crack-all]'],
      enchant:['[data-gem-tab="gemcut"]','[data-gem-tab="enchant"]','[data-empty-pouch]'],
      forge:['[data-smithy-tab="smelt"]','[data-smelt-one]','[data-smelt-all]'],
      woodwork:['[data-ww-type="bow"]','[data-ww-go]'],
      cook:['[data-cook-recipe]'],
      farm:['[data-farm-tab="seeds"]','[data-farm-tab="orders"]','[data-farm-visit]','[data-farm-buy-n="1"]','[data-farm-buy-n="5"]'],
    };
    for(const [panel,selectors] of Object.entries(views)){
      if(panel==='enchant')await touch(page.locator('[data-gem-tab="enchant"]'));
      else await page.evaluate(p=>window.openBench(p),panel);
      await page.locator('[data-building-panel='+panel+']').waitFor();
      await page.evaluate(()=>Promise.all(Array.from(document.images,im=>im.decode().catch(()=>{}))));
      if(off) {
        assert.equal(await page.locator('[data-craft-shell]').count(),0);
        assert.equal((await card.boundingBox()).width,360);
        continue;
      }
      const mode=side?'columns':'stacked';
      assert.equal(await page.locator('[data-craft-shell]').getAttribute('data-craft-shell'),mode,panel);
      await check('[data-building-close]',40);
      for(const selector of selectors) await check(selector,selector==='[data-empty-pouch]'?12:44);
      if(panel==='gemcut'){
        // The two controls must send different counts through the real request handler.
        const all=width===667;
        await touch(page.locator(all?'[data-crack-all]':'[data-crack-one]').first());
        const sent=await page.evaluate(()=>window.requests.map(x=>[x.type,x.payload.land,x.payload.count]));
        assert.deepEqual(sent,[['shard_crack','frost',all?47:1]]);
      }
      if(panel==='enchant'){
        assert.equal(await page.getByText('No polished gems',{exact:true}).count(),1);
        await touch(page.locator('[data-gem-tab="gemcut"]'));
        await page.evaluate(()=>window.addGem());
        await touch(page.locator('[data-gem-tab="enchant"]'));
        await page.locator('[data-weapon-gem]').first().waitFor();
        assert.equal(await page.locator('[data-empty-pouch]').count(),0);
      }
      if(panel==='forge') {
        await touch(page.locator('[data-smithy-tab="forge"]'));
        await page.locator('[data-forge-row]').first().waitFor();
      }
      if(panel==='woodwork'){
        await touch(page.locator('[data-ww-type="staff"]'));
        await page.locator('[data-ww-section="staff"]').waitFor();
      }
      if(panel==='farm'){
        await touch(page.locator('[data-farm-tab="orders"]'));
        await page.locator('[data-farm-shop]').waitFor({state:'detached'});
        await touch(page.locator('[data-farm-tab="seeds"]'));
        await page.locator('[data-farm-shop]').waitFor();
      }
      if(panel==='enchant'&&width===667) {
        await page.setViewportSize({width:375,height:667});
        await page.waitForSelector('[data-gem-works="enchant"][data-craft-shell="stacked"]');
        await page.setViewportSize({width,height});
        await page.waitForSelector('[data-gem-works="enchant"][data-craft-shell="columns"]');
      }
      // The low forge can resize to a shorter tab. Check that scrolling
      // within the active tab cannot take Close out of its corner.
      const start=await close.boundingBox();
      await card.evaluate(el=>{
        const scroll=el.querySelector('[data-craft-list]');
        scroll.scrollTop=scroll.scrollHeight;
        el.scrollTop=el.scrollHeight;
      });
      await check('[data-building-close]',40);
      const end=await close.boundingBox();
      assert(Math.abs(end.y-start.y)<1 && Math.abs(end.x-start.x)<1,JSON.stringify({panel,start,end}));
      if(panel==='gemcut') {
        await card.evaluate(el=>{el.scrollTop=0;});
      } else {
        await touch(close);
        await card.waitFor({state:'detached'});
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,play,off?'?shell=0':Object.keys(views).join(' '));
    await page.close();
  }
} finally {await browser.close();}
