// v2.3.7440. The painted-customization regression, isolated from the art downloads.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { root } from '../snapshot.mjs';
const bundle = await build({stdin:{contents:`
  import {framesOf} from './src/rendering/playerSprites.js';
  window.framesOf = framesOf;`,resolveDir:process.cwd()},alias:{'@':resolve('src')},
  nodePaths:[resolve(root,'node_modules')],bundle:true,write:false,format:'iife',
  define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined,headless:true});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.route('**/*',r=> r.request().isNavigationRequest()
    ? r.fulfill({contentType:'text/html',body:'<body></body>'}) : r.abort());
  await page.goto('http://local.test/?paintedworld');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const rejected = await page.evaluate(()=>{
    const canvas = document.createElement('canvas');
    canvas.width=256; canvas.height=128;
    canvas.getContext('2d').fillRect(33,14,42,90);
    if (window.framesOf(canvas,'jog','east').length!==2) throw Error('A transparent sleeve must be allowed');
    try { window.framesOf(canvas,'jog','east',{requireInk:true}); }
    catch(e) { if (e.message==='Unreadable painted body strip') return true; throw e; }
    return false;
  });
  if (!rejected) throw Error('Accepted a transparent body frame');
  console.log('Rejected the missing body while retaining a transparent gear frame');
} finally {await browser.close();}
