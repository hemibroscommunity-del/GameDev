/* v2.3.7361. Run node tools/qa/reading-pages.mjs. Real reading pages,
   a local disposable player and the actual band styles. No live game. */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

const ui = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import {QuestCards} from './src/ui/mobile/dash/QuestCards.jsx';
    import {applyWorldTrial} from "./src/game/worldTrial.js";
    import {SettingsPanel} from './src/ui/mobile/dash/SettingsPanel.jsx';
    import {GearFilterMenu} from './src/ui/mobile/dash/GearFilterMenu.jsx';
    import './src/ui/mobile/dash/gearFilter.css';
    import './src/ui/mobile/sheet/tallSheet.css';
    import {AboutPanel} from './src/ui/mobile/dash/AboutPanel.jsx';
    import {NotificationsPanel} from './src/ui/mobile/dash/NotificationsPanel.jsx';
    import {JourneyPanel} from './src/ui/mobile/dash/JourneyPanel.jsx';
    import {SocialPanel} from './src/ui/mobile/dash/SocialPanel.jsx';
    import {AchievementsPanel} from './src/ui/mobile/dash/AchievementsPanel.jsx';
    import {HeroExpanded} from './src/ui/mobile/sheet/HeroExpanded.jsx';
    import {heroSectionBus} from './src/ui/mobile/sheet/heroSectionBus.js';
    import {GearTab} from './src/ui/mobile/dash/GearTab.jsx';
    import {dashboardPanelBus} from './src/ui/mobile/dashboardPanelBus.js';
    import {tallSheetNow} from './src/ui/mobile/sheet/tallSheetWire.js';
    import {tallSheetPx} from './src/game/tallSheet.js';
    applyWorldTrial();
    window.panelBus=dashboardPanelBus;
    window.sheetHeight=tallSheetNow;
    window.heightOf=tallSheetPx;
    window.hero=heroSectionBus;
    const S={rpg:{_quests:{tut_1:'complete'},coins:250,level:1,inventory:{}},player:{x:0,y:0},myId:'offline',currentZone:'wheel',_serverCaps:{friends:true,accuracy:true,achievements:true},
      chatLog:Array.from({length:20},(_,i)=>({text:'Dropped off the tools at the smithy.',name:'Test',ts:i+1})),
      _accState:{w:{melee:{s:0,h:0},ranged:{s:12,h:0},staff:{s:19,h:19}}}};
    window._gameState={current:S};
    function App(){
      const [p,show]=React.useState('quests');
      window.show=id=>{
        if(id==='equipment') heroSectionBus.request('Overview');
        show(id);
      };

      const Page={social:SocialPanel,settings:SettingsPanel,about:AboutPanel,notifications:NotificationsPanel,
        achievements:AchievementsPanel,journey:JourneyPanel,equipment:HeroExpanded}[p];
      if(p==='inventory')return <GearTab R={S.rpg} desk={false}/>;
      if(Page)return <Page/>;
      return p==='gear'?<GearFilterMenu allEntries={Array(57)} counts={{sword:12,wood:13,ore:4,amulet:2,food:26}} fid="all" weaponsHeld={12} box={{inset:0}}/>:
        <QuestCards getS={()=>S}/>;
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
  for(const [width,height,play,dash] of [
    [844,390,752,173],[568,320,546,118],[667,375,667,154],[932,430,828,201],
    [390,844,390,230],[768,1024,768,285],[1440,900,1100,252],
  ]) {
    const desk=width>=1200, errors=[];
    const page=await browser.newPage({viewport:{width,height},hasTouch:!desk,reducedMotion:'reduce',serviceWorkers:'block'});
    page.setDefaultTimeout(5500);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,345));});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!=='http://localhost'||r.request().method()!=='GET')return r.abort();
      if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:`<!doctype html><html class="bt-one-band ${width>height&&!desk?"bt-band-side bt-tall-sheet":""}"><meta name="viewport" content="width=device-width,initial-scale=1">
        <body><main style="position:absolute;left:${(width-play)/2}px;top:0;display:flex;flex-direction:column;height:${dash}px;width:${play}px;--dash-h:${dash}px"></main>
        <script>window.desk=${desk};</script><script src="/fixture.js"></script></body></html>`});
      if(u.pathname==='/fixture.js')return r.fulfill({contentType:'application/javascript',body:script});
      const file=resolve(pub,'.'+u.pathname);
      if(file.startsWith(pub+sep)&&/\.(webp|png|svg|woff2|jpg)$/.test(file)) {
        try{return r.fulfill({body:readFileSync(file),contentType:file.endsWith('svg')?'image/svg+xml':'image/'+file.split('.').pop()});}catch{}
      }
      return r.abort();
    });
    await page.goto('http://localhost/');
    await page.addStyleTag({content:css});
    await page.waitForSelector('[data-quest-card="tut_1"]');
    await page.waitForFunction(()=>document.querySelector('[data-quest-foot]'));
    const side=width>height&&!desk;
    const open=async(id,sel,h=dash,w=play)=>{
      await page.evaluate(([id,h,w])=>{
        const m=document.querySelector('main');
        m.style.height=h+'px'; m.style.width=w+'px'; m.style.setProperty('--dash-h',h+'px');
        window.show(id);
      },[id,h,w]);
      await page.waitForSelector(sel);
    };
    const press=locator=>desk?locator.click():locator.tap();
    // Test the actual hit area before any Playwright click can auto-scroll.
    const reachable=async(sel,min=0,n=1)=>{
      const hits=await page.locator(sel).evaluateAll(els=>els.map(el=>{
        const b=el.getBoundingClientRect();
        return [b.height,...[2,b.height/2,b.height-2].map(d=>el.contains(document.elementFromPoint(b.x+b.width/2,b.y+d)))];
      }));
      assert.equal(hits.length,n,sel);
      for(const [h,...points] of hits)assert(h>=min-.5&&points.every(Boolean),width+' '+sel+' '+JSON.stringify(hits));
    };
    const equipment=async()=>{
      await page.evaluate(()=>window.panelBus.open('hero'));
      await open('equipment','[data-bro-popup="Overview"]',dash+44);
      assert.deepEqual(await page.locator('[data-vital]').evaluateAll(a=>a.map(e=>e.dataset.vital)),['hp','mana','stamina']);
      assert.equal(await page.evaluate(()=>window.sheetHeight()>0),side);
      if(side) {
        await reachable('[data-bro-popup-close]',44);
        await reachable('[data-eqslot]',44,6);
        await reachable('[data-vital]',20,3);
        await reachable('[data-pillgroup="offense"] button',44,2);
        assert(await page.locator('[data-pillgroup="offense"] button > span:first-of-type').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)));
        await press(page.locator('button[data-family-head="damage"]'));
        await page.waitForSelector('[data-family-rows="damage"]');
        await reachable('[data-bro-popup-close]',44);
      }
      await press(page.locator('[data-bro-popup-close]'));
      await page.waitForFunction(()=>window.hero.shown==='Card');
      assert.equal(await page.evaluate(()=>window.sheetHeight()),0);
      assert.equal(await page.evaluate(()=>window.heightOf({side:true,on:true,vh:390,open:true,top:'hero',heroSection:'Build'})),0);
    };
    if(side) {
      const buttons='[data-quest-foot] button';
      // v2.3.7361. On a short sheet useRoom first paints with an unknown
      // height. Wait for the compact card before measuring a scroll, or its
      // initial 6px to 4px padding change can look like a moving action.
      if(dash<180) await page.waitForFunction(()=>
        getComputedStyle(document.querySelector('[data-journal-focus]')).paddingRight==='4px');
      await reachable(buttons,44,2);
      await reachable('[data-quest-track]',44);
      await page.locator('[data-journal-now]').evaluate(el=>{el.textContent+=' Read the instructions.'.repeat(60);});
      const before=await page.locator('[data-quest-road]').boundingBox();
      assert(await page.locator('[data-quest-details]').evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop>0;}));
      await reachable(buttons,44,2);
      assert.deepEqual(await page.locator('[data-quest-road]').boundingBox(),before);
      await open('journey','[data-journey-acc]');
      await reachable('[data-journey-records] > div',0,6);
      for(const [slot,want] of [['melee','—'],['ranged','0%'],['staff','100%']]){
        const val=page.locator('[data-journey-acc-cell="'+slot+'"] > div').nth(1);
        assert.equal(await val.innerText(),want);
      }
      await open('social','[data-social-tabs]');
      await reachable('[data-social-tabs] button',44,2);
      await press(page.locator('[data-social-tabs] button').last());
      assert.equal(await page.locator('[data-social-tabs] button').last().getAttribute('aria-pressed'),'true');
      await open('achievements','[data-achv-list]');
      await reachable('[data-achv-chip]',44,4);
      await reachable('[data-achv-row]:first-child');
      await press(page.locator('[data-achv-chip]').nth(1));
      assert.notEqual(await page.locator('[data-achv-list]').getAttribute('data-achv-list'),'all');
      await open('about','[data-about-links]');
      await reachable('[data-about-links] button',44,4);
      await press(page.locator('[data-about-links] button').last());
      assert(await page.locator('[data-about-article]').evaluate(el=>el.scrollTop>0));
      await open('notifications','[data-notif-lines]');
      await reachable('[data-notif-onscreen]',44);
      await reachable('[data-notif-lines] > div:first-child');
      await page.locator('[data-notif-body]').evaluate(el=>{el.scrollTop=el.scrollHeight;});
      await reachable('[data-notif-onscreen]',44);
    }
    await open('settings','[data-vol]');
    const audio=page.getByRole('switch',{name:'Audio',exact:true});
    const music=page.getByRole('slider',{name:'Music',exact:true});
    const effects=page.getByRole('slider',{name:'Effects',exact:true});
    assert.equal(await effects.count(),1);
    await reachable('[data-vol]',44,2);
    await press(audio);
    assert(await music.isDisabled()&&await effects.isDisabled());
    await press(audio);
    assert(await music.isEnabled()&&await effects.isEnabled());
    const track=await music.boundingBox();
    await page.mouse.move(track.x+track.width-8,track.y+track.height/2);
    await page.mouse.down();
    await page.mouse.move(track.x+track.width/3,track.y+track.height/2,{steps:6});
    await page.mouse.up();
    assert(Number(await music.inputValue())<60);
    assert.equal(await effects.inputValue(),'100');
    await equipment();
    if(side){
      await page.evaluate(()=>document.documentElement.classList.remove('bt-tall-sheet'));
      await open('inventory','[data-gear-filter]',82);
      await press(page.locator('[data-gear-filter]'));
      await page.waitForSelector('[data-gear-menu]');
      await reachable('[data-gear-menu] button',32,6);
      await press(page.locator('[data-gear-group="materials"]'));
      await reachable('[data-gear-filter-row]',32,5);
      await press(page.locator('[data-gear-filter-row="fish"]'));
      await page.waitForSelector('[data-gear-filter="fish"]');
      assert.equal(await page.locator('[data-gear-menu]').count(),0);
      await open('gear','[data-gear-menu]',82,Math.min(365,Math.floor(play*.44)));
      for(const [group,rows] of [['weapons',3],['armour',5],['materials',5],['supplies',4]]){
        await reachable('[data-gear-menu] button',36,6);
        await press(page.locator('[data-gear-group="'+group+'"]'));
        await reachable('[data-gear-filter-row]',36,rows);
        await reachable('[data-gear-back]',36);
        await reachable('[data-gear-menu] [data-esc]',36);
        await press(page.locator('[data-gear-back]'));
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,play,dash);
    await page.close();
  }
}finally {await browser.close();}
