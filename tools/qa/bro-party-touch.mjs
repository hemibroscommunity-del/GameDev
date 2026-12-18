/* v2.3.7381. Render the Bro card, Inspect and Party in an offline browser.
   Run node tools/qa/bro-party-touch.mjs at the project root. */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const fixture = `
  import React from 'react';
  import { createRoot } from 'react-dom/client';
  import { OneBroCard } from './src/ui/mobile/dash/OneBroCard.jsx';
  import { PlayerProfilePanel } from './src/ui/panels/PlayerProfilePanel.jsx';
  import { profileFromSelf } from './src/ui/panels/playerProfile.js';
  import { PartyHUD } from './src/ui/panels/PartyHUD.jsx';
  const root = createRoot(document.querySelector('main'));
  const R = { activeSlot: 0, level: 24, lifeSkills: {}, inventory: [], equipment: {} };
  const S = { myId:'a', myName:'Tester', rpg:R, channel:{}, player:{}, currentZone:'wheel' };
  window.sent = [];
  const member = (id,name) => ({id,name,level:24,hp:40,maxHp:50,zone:'wheel'});
  const members = [member('a','Tester'),member('b','Birch'),member('c','Cedar')];
  window.party = (list=members, leader='a') => root.render(
    <PartyHUD party={{id:'test',leader,max:8,members:list}} stateRef={{current:S}}/>
  );
  window.members = members;
  window.inspect = () => root.render(<div className="bt-inspect">
    <PlayerProfilePanel getProfile={()=>profileFromSelf(S)} onClose={()=>root.render(null)} />
  </div>);
  window.bro = (w,h,side,short) => root.render(<div style={{width:w,height:h}}>
    <OneBroCard R={R} S={S} cw={w} ch={h-(side||short?0:4)} side={side} short={short}
      figure={(w,h)=><div data-figure="" style={{width:w,height:h,background:'rgba(126,166,203,.25)'}}/>}
      bars={(bar,w,gap)=><div style={{flex:'none',height:3*bar+2*gap,width:w}}/>}/>
  </div>);
`;
const offline = {
  'actions.js': 'export const act = (...args) => window.sent.push(args);',
  'menus3Wire.js': 'export const menus3Active=()=>false, menus3Go=()=>false;',
  'playerSheet.js': 'export const sheetOwn=()=>({melee:{elo:1234,atk:180,def:205}}), sheetLive=()=>true, subscribeSheet=()=>()=>{};',
  'pointsRoute.js': 'export const openPoints=lane=>window.sent.push(lane), pointsTraining=()=>{};',
};
const ui = await build({
  stdin:{resolveDir:process.cwd(),loader:'jsx',contents:fixture}, bundle:true, write:false,
  define:{'process.env.NODE_ENV':'"production"'}, alias:{'@':process.cwd()+'/src'},
  plugins:[{name:'offline',setup(b){
    b.onResolve({filter:/\/(?:actions|menus3Wire|playerSheet|pointsRoute)\.js$/},
      a=>({path:a.path.split('/').pop(),namespace:'offline'}));
    b.onLoad({filter:/.*/,namespace:'offline'},a=>({contents:offline[a.path]}));
  }}],
});
const style = readFileSync('src/styles/game.css','utf8');
const browser = await chromium.launch({ headless: true });
try {
  for (const [width,height,cw,ch,tab,row,action,flags=''] of [
    [390,844,122,174,32,27,34],
    [430,932,140,186,32,27,34],
    [320,568,94,145,32,21,34],
    [667,375,108,246,36,38,40],
    [844,390,116,270,36,38,40],
    [820,1180,258,276,40,40,40],
    [1440,900,264,176,26,28,28],
    [390,844,122,174,18,28,26,'?touchfloor=0'],
  ]) {
    const mobile = width < 1000, side = mobile && width > height;
    const page = await browser.newPage({viewport:{width,height},hasTouch:mobile,serviceWorkers:'block'});
    page.setDefaultTimeout(4800);
    const errors = [];
    page.on('pageerror',e=>{ errors.push(e.message); console.error(e.stack?.slice(0,380)); });
    await page.route('**/*',r=>{
      const u = new URL(r.request().url());
      if (u.origin !== 'http://localhost') return r.abort();
      if (u.pathname === '/') return r.fulfill({contentType:'text/html',body:
        '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="background:#17212c"><main></main><script src="/fixture.js"></script></body>'});
      if (u.pathname === '/fixture.js') return r.fulfill({contentType:'application/javascript',body:ui.outputFiles[0].text});
      if (/^\/(?:icons|sprites)\/[\w./-]+$/.test(u.pathname) && existsSync('public'+u.pathname)) return r.fulfill({path:'public'+u.pathname});
      return r.abort();
    });
    await page.goto('http://localhost/'+flags);
    await page.addStyleTag({content:style});
    const box = async sel => {
      const b = await page.locator(sel).boundingBox();
      assert(b && b.x>=0 && b.y>=0 && b.x+b.width<=width+0.5 && b.y+b.height<=height+0.5,sel+JSON.stringify(b));
      return b;
    };
    const tap = sel => mobile ? page.locator(sel).tap() : page.locator(sel).click();
    await page.evaluate(args=>window.bro(...args),[cw,ch,side,false]);
    assert.equal((await box('[data-onebro-tab=skills]')).height,tab);
    const size = Number(await page.locator('[data-onebro-figsize]').getAttribute('data-onebro-figsize'));
    assert(size>0);
    const card = await box('[data-onebro-card]');
    const fig = await box('[data-onebro-fig]');
    assert(fig.x>=card.x && fig.x+fig.width<=card.x+card.width+1);
    assert(fig.y>=card.y && fig.y+fig.height<=card.y+card.height+1);
    assert.equal(await page.locator('[data-onebro-chip]').count(),3);
    for(const cat of ['sword','bow','staff']) {
      const b = await box('[data-onebro-chip='+cat+']');
      assert(b.x>=card.x && b.x+b.width<=card.x+card.width+1 && b.y+b.height<=card.y+card.height+1,JSON.stringify(b));
    }
    const def = await box('[data-stat-badge=def]');
    const sword = await box('[data-onebro-chip=sword]');
    assert(def.y+def.height<=sword.y+0.5,JSON.stringify({def,sword}));
    await tap('[data-onebro-tab=skills]');
    await page.locator('[data-onebro-list]').waitFor();
    const rows = await page.locator('[data-onebro-door]').evaluateAll(els=>els.map(el=>{
      const r=el.getBoundingClientRect(), c=el.closest('[data-onebro-card]').getBoundingClientRect();
      const text = el.children[1].getBoundingClientRect();
      const fits = el.scrollWidth<=el.clientWidth+1 && text.top>=r.top-0.5 && text.bottom<=r.bottom+0.5;
      return [r.height,r.bottom<=c.bottom+0.5,fits];
    }));
    assert.equal(rows.length,5);
    assert(rows.every(([h,inside,fit])=>h>=row && inside && fit),JSON.stringify(rows));
    await tap('[data-onebro-door=character]');
    assert.equal((await box('[data-onebro-points]')).height,action);
    if(!flags) assert.equal((await box('[data-onebro-back]')).height,action);
    if (!flags) {
      const stats = page.locator('[data-onebro-stats]');
      assert.equal(await stats.locator('[data-bro-stat]').count(),5);
      assert(await stats.evaluate(el=>el.scrollHeight<=el.clientHeight+1),'Character stats clipped at '+width);
    }
    await tap('[data-onebro-points]');
    assert.deepEqual(await page.evaluate(()=>window.sent.splice(0)),['shared']);
    await tap('[data-onebro-back]');
    await page.locator('[data-onebro-list]').waitFor();
    await tap('[data-onebro-tab=info]');
    await page.evaluate(()=>window.inspect());
    const close = '.bt-pin .bt-inspect-close';
    await page.locator(close).waitFor();
    const corner = await box(close);
    if(!flags) assert(corner.height===44 && corner.width===44,JSON.stringify(corner));
    const frame = await box('.bt-pin');
    assert(corner.x+corner.width<=frame.x+frame.width && corner.y>=frame.y);
    await tap(close);
    await page.locator(close).waitFor({state:'detached'});
    await page.evaluate(()=>window.party());
    const chip = '[data-party-chip=folded]';
    const opener = await box(chip);
    assert.equal(opener.height,flags?32:40);
    if(!flags) {
      assert((await box('[data-hide-display=party]')).x-opener.x-opener.width>=8);
      await tap(chip);
      const pick = '[data-party-id=b] [data-party-pick]';
      const confirm = '[data-party-kick=armed]';
      const leave = '[data-party-leave]';
      assert.equal(await page.locator('[data-party-id=a] button').count(),0);
      assert((await box(pick)).height>=44);
      assert((await box(leave)).height>=44);
      await tap(pick);
      assert.equal(await page.locator(confirm).textContent(),'Kick Birch?');
      assert((await box(confirm)).height>=44);
      await tap(pick);
      await page.locator(confirm).waitFor({state:'detached'});
      assert.deepEqual(await page.evaluate(()=>window.sent),[]);
      await tap(pick);
      await tap('[data-party-chip] [data-esc]');
      await tap(pick);
      await page.evaluate(()=>window.party([...window.members].reverse()));
      await tap(confirm);
      assert.deepEqual(await page.evaluate(()=>window.sent.splice(0)),[['party_kick',{target:'b'}]]);
      await tap(pick);
      await page.evaluate(()=>window.party(window.members,'c'));
      await page.locator(confirm).waitFor({state:'detached'});
      assert.equal(await page.locator('[data-party-pick]').count(),0);
      await page.evaluate(()=>window.party([...window.members,...['d','e','f','g'].map(id=>
        ({...window.members[1],id,name:id==='d'?'SilverBirchRiver':id,off:id==='g'}))]));
      await page.locator('[data-party-more]').waitFor();
      assert.equal(await page.locator('[data-party-row]').count(),6);
      await tap('[data-party-id=d] [data-party-pick]');
      assert.equal(await page.locator(confirm).textContent(),'Kick SilverBirchRiver?');
      const roster = await box('[data-party-roster]');
      const footer = await box(confirm);
      assert(footer.y>=roster.y+roster.height);
      await page.evaluate(()=>window.party(window.members.slice(0,1)));
      await page.locator(confirm).waitFor({state:'detached'});
      await tap(leave);
      await tap('[data-party-fold]');
      await tap(chip);
      assert.equal(await page.locator(leave).getAttribute('data-party-leave'),'');
      await tap(leave);
      assert.deepEqual(await page.evaluate(()=>window.sent),[]);
      await tap(leave);
      assert.deepEqual(await page.evaluate(()=>window.sent),[['party_leave',{}]]);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,flags,tab,size,rows[0][0],action,opener.height,corner.height);
    await page.close();
  }
} finally { await browser.close(); }
