/* v2.3.7342. The production building panels in the game's padded room card.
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
    import { BankPanel } from './src/ui/panels/buildings/BankPanel.jsx';
    import { ExchangePanel } from './src/ui/panels/buildings/ExchangePanel.jsx';
    import { PartyPanel } from './src/ui/panels/buildings/PartyPanel.jsx';
    import { GamblePanel } from './src/ui/panels/buildings/GamblePanel.jsx';
    import { DailyRewardsWindow } from './src/ui/mobile/DailyRewardsWindow.jsx';
    import { dailyRewardsBus, applyRewardsState } from './src/game/dailyRewards.js';
    import { LoginSpinWindow } from './src/ui/mobile/LoginSpinWindow.jsx';
    import { loginSpinBus } from './src/game/loginSpinWheel.js';
    import { AceFlipPanel } from './src/ui/panels/AceFlipPanel.jsx';
    import { aceFlipBus } from './src/ui/mobile/aceFlipBus.js';
    import { InfoPopup } from './src/ui/mobile/InfoPopup.jsx';
    import { openNmlInfo } from './src/ui/mobile/NmlBadge.jsx';
    const panels={bank:BankPanel,exchange:ExchangePanel,party:PartyPanel,gamble:GamblePanel};
    window.requests=[];
    setActionTransport({
      send:msg=>window.requests.push(msg),
      http:url=>{window.requests.push({type:url});return Promise.reject(new Error('offline'))},
    });
    const R={level:12,coins:12500,inventory:{shard_frost:47,gem_frost:12},
      weaponStash:[{type:'greatsword',name:'Practice sword',gearBase:'iron'}]};
    const stateRef={current:{rpg:R,_arenaHistoryLoaded:true,channel:{},player:{x:0,y:0},myId:'offline',_serverCaps:{bank:true,store:true,dailyspin:true,aceFlip:true,arenaap:true,achievements:true},
      _bank:{ok:true,on:true,gold:44500,slots:30,items:[{key:'gem_frost',n:12}],noBank:[]}}};
    window._gameState=stateRef;
    window.seedSpin=pot=>applyRewardsState(stateRef.current,{spin:{on:true,ready:!pot,open:!!pot,canDouble:!!pot,pot,prizes:[{c:50},{c:300}]},streak:{n:7,fz:1}});
    window.seedSpin(0);
    window.dialogs={
      daily:()=>dailyRewardsBus.openWindow('today'), ace:()=>aceFlipBus.setOpen(true),
      rules:()=>openNmlInfo(stateRef.current,2), spin:()=>loginSpinBus.open(),
      won:()=>loginSpinBus.result({idx:0,base:100,pot:100,can:true,open:true}),
    };
    function App(){
      const [p,open]=React.useState('bank');
      const [mktMode,setMktMode]=React.useState('buy');
      const [mktPrice,setMktPrice]=React.useState(100);
      const [mktSellItem,setMktSellItem]=React.useState(null);
      const opts={mktCategory:'weapon',mktMode,mktSubtype:'greatsword',mktTier:'iron',mktElement1:null,mktElement2:null,mktPrice,mktOrders:[],mktSellItem};
      for(const key of Object.keys(opts))opts['set'+key[0].toUpperCase()+key.slice(1)]=()=>{};
      Object.assign(opts,{setMktPrice,setMktMode,setMktSellItem});
      // The mock book is empty. No live refresh or arena join.
      stateRef.current._mktLastRefresh=mktMode+'weapongreatswordiron';
      stateRef.current._arenaLastPoll=Date.now();
      window.openPanel=open;
      const C=panels[p], desk=window.desk;
      if(!C) return null;
      return <div className="bt-inspect" onClick={()=>open(null)}>
        <div className="bt-inspect-card" data-building-panel={p} data-room={roomIdFor(p)||undefined} onClick={e=>e.stopPropagation()}
          style={{width:desk?'min(470px, calc(100% - 32px))':'min(360px, calc(100vw - 24px))',
            maxHeight:'100%',overflowY:'auto',maskImage:'linear-gradient(180deg, #000 calc(100% - 18px), transparent)'}}>
          <div className="bt-inspect-closebar"><button className="bt-inspect-close bt-xclose" data-building-close="" aria-label="Close" onClick={()=>open(null)}>✕</button></div>
          <BuildingRoom key={roomIdFor(p)||p} panel={p}/>
          <C {...opts} arenaBets={[]} arenaHistory={[]} arenaStatus={{status:'none'}} rpgState={R} stateRef={stateRef} setBuildingPanel={open} setRpgState={()=>{}}/>
        </div></div>
    }
    createRoot(document.querySelector('main')).render(<><App/><DailyRewardsWindow/><AceFlipPanel/><LoginSpinWindow/><InfoPopup/></>);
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
    [844,390,752,110],[568,320,546,106],[667,375,667,127],[844,390,706,142],[932,430,828,140],
    [320,568,320,170],[375,667,375,171],[390,844,390,240],[768,1024,768,264],
    [1440,900,1100,224],[844,390,752,110,true],
  ]) {
    const desk=width>=1200, errors=[];
    const page=await browser.newPage({viewport:{width,height},hasTouch:!desk,reducedMotion:'reduce',serviceWorkers:'block'});
    page.setDefaultTimeout(5500);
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
    const press=async el=>desk?el.click():el.tap();
    const card=page.locator('[data-building-panel]');
    const show=async panel=>{
      await page.evaluate(id=>window.openPanel(id),panel);
      await page.waitForSelector('[data-building-panel="'+panel+'"]');
      await settle();
    };
    const settle=()=>page.evaluate(()=>Promise.all(Array.from(document.images,im=>im.decode().catch(()=>{}))));
    const roomBottom=height-dash-12;
    // Read hit targets at both edges as well as the middle. Playwright's
    // click() scrolls before tapping and would otherwise conceal a clipped row.
    const check=async (selector,min=44,bottom=roomBottom,top=0)=>{
      const box=await page.locator(selector).first().evaluate(el=>{
        const r=el.getBoundingClientRect();
        const hit=[3,r.height/2,r.height-3].every(y=>el.contains(document.elementFromPoint(r.x+r.width/2,r.y+y)));
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:r.width,h:r.height,hit};
      });
      assert.ok(box.hit && box.h>=min-.5 && box.left>=-1 && box.right<=width+1 &&
        box.top>=top-1 && box.bottom<=bottom+1,JSON.stringify({width,height,play,selector,box,top,bottom}));
    };
    const mode=width>height&&height<600?'columns':'stacked';
    const verifyMode=async attr=>assert.equal(await page.locator('['+attr+']').first().getAttribute(attr),mode);
    const edit=async (field,go,value)=>{
      const input=page.locator(field);
      await press(input);
      if(!desk)await page.waitForSelector('[data-town=keyboard]');
      await input.fill(value);
      if(!desk){
        // Pan after the keyboard has opened. Keep the original node, its
        // value and both taps inside a 112px-tall visual viewport.
        await page.waitForFunction(()=>window.__btVisible().wired);
        await page.evaluate(()=>{
          const v=window.visualViewport;
          Object.defineProperties(v,{height:{configurable:true,value:112},offsetTop:{configurable:true,value:29}});
          v.dispatchEvent(new Event('resize'));
          v.dispatchEvent(new Event('scroll'));
        });
        await page.waitForFunction(()=>window.__btVisible().top===29);
        await check(field,44,141,29);
        await check(go,44,141,29);
        await check('[data-town-done]',44,141,29);
        assert.ok(await input.evaluate(el=>el===document.activeElement));
        await press(page.locator('[data-town-done]'));
        await page.waitForSelector('[data-town-done]',{state:'detached'});
        await page.waitForFunction(()=>!window.__btVisible().wired);
        await page.evaluate(()=>{
          const v=window.visualViewport;
          delete v.height; delete v.offsetTop;
          v.dispatchEvent(new Event('resize'));
        });
      }
      await verifyMode('data-town');
      assert.equal(await input.inputValue(),value);
    };
    const requests=()=>page.evaluate(()=>window.requests);
    const close=async ()=>{
      await press(page.locator('[data-building-close]'));
      await card.waitFor({state:'detached'});
    };
    console.log('Checking',width,height,play,off?'shell=0':mode);
    for(const panel of ['bank','exchange','party','gamble']){
      await show(panel);
      if(off){
        assert.equal(await page.locator('[data-town]').count(),0);
        await close();
        continue;
      }
      await verifyMode('data-town');
      await check('[data-building-close]',40);
      if(panel==='bank'){
        await check('[data-bank-gold]',12);
        for(const row of ['gold-in','gold-out']){
          for(const sub of ['[data-bank-chip="10"]','[data-bank-chip="100"]','[data-bank-chip="all"]','input','[data-bank-go]'])
            await check('[data-bank-row="'+row+'"] '+sub);
        }
        await edit('[data-bank-typed="gold-out"]','[data-bank-go="gold-out"]','37');
        assert.deepEqual((await requests()).map(r=>r.type),['bank_open']);
        await press(page.locator('[data-bank-go="gold-out"]'));
        const [open,move,...extra]=await requests();
        assert.equal(open.type,'bank_open');
        assert.equal(move.type,'bank_withdraw');
        assert.equal(move.payload.kind,'gold');
        assert.equal(move.payload.n,37);
        assert.deepEqual(extra,[]);
        await page.evaluate(()=>{window._gameState.current._bankPending=null});
        await close();
        await show('bank');
        await press(page.locator('[data-bank-tile="vault"]').first());
        await page.waitForSelector('[data-bank-pick]');
        await check('[data-bank-typed="item-vault"]');
        await edit('[data-bank-typed="item-vault"]','[data-bank-go="item-vault"]','3');
      }else if(panel==='exchange'){
        for(const sub of ['[data-market-input]','[data-market-tab="buy"]','[data-market-tab="sell"]','[data-market-tab="orders"]','[data-market-place]','[data-market-refresh]'])
          await check(sub);
        await edit('[data-market-input]','[data-market-place]','125');
        for(const tab of ['sell','orders','buy']){
          await press(page.locator('[data-market-tab="'+tab+'"]'));
          await page.waitForSelector('[data-market="'+tab+'"]');
          if(tab==='orders'){
            assert.equal(await page.locator('[data-market-place]').count(),0);
            await check('[data-market-refresh]');
          }else{
            await check('[data-market-place]');
            if(tab==='sell'){
              const stock=page.locator('[data-market-stock]').first();
              await press(stock);
              assert.equal(await stock.getAttribute('aria-pressed'),'true');
              await edit('[data-market-input]','[data-market-place]','88');
            }
          }
        }
      }else if(panel==='party'){
        await check('.bt-arena-fee',11);
        await check('[data-arena-enter]');
      }else{
        await check('[data-spin-btn]');
        await page.evaluate(()=>window.seedSpin(100));
        await check('[data-spin-take]');
        await check('[data-spin-double]');
      }
      await close();
    }
    for(const [key,sel,exit,attr] of [
      ['daily','[data-daily-card]','[data-daily-close]','data-reward-layout'],
      ['ace','[data-ace-flip]','[data-ace-close]','data-ace-layout'],
      ['rules','[data-infopopup-card]','[data-infopopup-close]','data-town-rules'],
      ['spin','[data-login-spin="ready"]','[data-login-spin-close]','data-wheel-layout'],
    ]){
      await page.evaluate(id=>window.dialogs[id](),key);
      await page.waitForSelector(sel);
      await settle();
      if(off)assert.equal(await page.locator('['+attr+']').count(),0);
      else{
        if(key!=='rules')await verifyMode(attr);
        else assert.equal(await page.locator('[data-town-rules] li').count(),5);
        await check(exit,key==='ace'?40:44,height);
        if(key==='daily')await check('[data-daily-spinrow]',20,height);
        if(key==='ace'){
          await check('.bt-ace-chips button',44,height);
          await check('[data-ace-go]',44,height);
          await press(page.locator('.bt-ace-chips button').first());
          await check('[data-ace-go]',44,height);
          for(const tab of ['items','records','gold'])await press(page.locator('[data-ace-tab="'+tab+'"]'));
          await check('[data-ace-go]',44,height);
        }
        if(key==='spin'){
          await check('[data-login-spin-go]',44,height);
          if(width===568||width===320){
            await page.evaluate(()=>window.dialogs.won());
            await page.waitForSelector('[data-login-spin="ask"]',{timeout:11000});
            await check('[data-login-yes]',44,height);
            await check('[data-login-no]',44,height);
            break;
          }
        }
      }
      await press(page.locator(exit));
      await page.waitForSelector(sel,{state:'detached'});
    }
    // Only one deliberate transfer, ever. Merely opening and dismissing
    // an editor cannot submit a trade, pay a fee or accept a wager.
    const sent=(await requests()).map(r=>r.type).filter(t=>!['bank_open','rewards_get'].includes(t));
    assert.deepEqual(sent,off?[]:['bank_withdraw']);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Town windows passed');
}finally{await browser.close()}
