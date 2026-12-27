#!/usr/bin/env node
// v2.3.7441. Opt-in development feedback only; never a release gate.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const FOCUS = JSON.parse(readFileSync(new URL("../../dev/agent-eval/focus.json", import.meta.url), "utf8"));
const LANES = {
  art: [...FOCUS.monsters,'guards/asset-door','guards/asset-sources','guards/asset-versions','guards/memory-assets-diet','field-appearance','field-facing','look-load','guards/look-keys'],
  terrain: ['guards/ground-materials','guards/town-palettes','guards/wheel-bakes','guards/wheel-visibility','world-size','lit-ground','wheelzone'],
  ui: [...FOCUS.onboarding,'guards/char-hud','guards/menu-font','guards/ui4-look','splash-scene','creator-portrait','quest-journal','mayor-grotto','guards/bench-stock'],
  combat: [...FOCUS.controls,...FOCUS.monsters,'manual-combat','guards/charge-look','guards/combat-hub','combat-gesture','field-facing','field-loot','monster-palettes','quest-journal','blockcost'],
  tooling: [...FOCUS.tooling,'guards/release-graph']
};
const RULES = [
  [/^public\/(sprites|portrait|icons|sfx|audio)\//, ['art']],
  [/^public\/(maps|world|tools\/world)\//, ['art','terrain']],
  [/^public\/(ui|intro)\//, ['art','ui']],
  [/^src\/ui\//, ['ui','art','combat']], // shared wiring can affect controls and dress
  [/^src\/game\/(combat|quest|gear)/, ['combat','ui']],
  [/^src\/game\/world/, ['terrain','ui']]
];
const ALL = Object.keys(LANES);
function git(root,args) {
  const result=spawnSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:32*1024*1024});
  if(result.status!==0 || result.error) throw Error('git '+args[0]+' failed: '+(result.stderr||result.error));
  return result.stdout;
}
export function changed(root,base='origin/main') {
  // No rename detection: both old and new paths must be evaluated; deleted paths count.
  const baseCommit=git(root,['rev-parse','--verify','--end-of-options',base+'^{commit}']).trim();
  const ancestor=git(root,['merge-base',baseCommit,'HEAD']).trim();
  if(!ancestor) throw Error('Cannot establish merge base');
  const names=new Set([...git(root,['diff','--no-renames','--name-only','-z',ancestor,'--']).split('\0'),
     ...git(root,['diff','--cached','--no-renames','--name-only','-z',ancestor,'--']).split('\0'),
     ...git(root,['diff','--no-renames','--name-only','-z','--']).split('\0'),
     ...git(root,['ls-files','--others','--exclude-standard','-z']).split('\0')].filter(Boolean));
  return {ancestor, head:git(root,['rev-parse','HEAD']).trim(), paths:[...names].sort()};
}
export function plan(paths, available=()=>true) {
  const lanes=new Set(), unknown=[], explicit=[];
  for(const p of paths) {
    const matched=RULES.filter(([pattern])=>pattern.test(p)).flatMap(([,l])=>l);
    if(!matched.length) unknown.push(p);
    const test=p.match(/^server\/test\/([\w][\w.-]*)\.test\.mjs$/) || p.match(/^tools\/(guards\/[\w][\w.-]*)\.test\.mjs$/);
    if(test && available(test[1])) explicit.push(test[1]);
    for(const l of matched) lanes.add(l);
  }
  if(unknown.length || !paths.length) ALL.forEach(l=>lanes.add(l));
  const focused=[...new Set([...lanes].flatMap(l=>LANES[l]).concat(explicit))].sort();
  const nodes=[
    ...[...lanes].map(l=>({id:'edit:'+l,needs:[],kind:'external-edit'})),
    ...focused.map(s=>({id:'focus:'+s,needs:[...lanes].filter(l=>LANES[l].includes(s) || explicit.includes(s)).map(l=>'edit:'+l),kind:'local-focus'})),
    {id:'integrate',needs:focused.map(s=>'focus:'+s),kind:'external-integration'},
    {id:'precheck',needs:['integrate'],kind:'required-fresh',command:'node tools/dev/precheck.mjs'},
    {id:'server-ci',needs:['precheck'],kind:'required-fresh'},
    {id:'client-ci',needs:['precheck'],kind:'required-fresh'},
    {id:'memory-ci',needs:['precheck'],kind:'required-fresh'},
    {id:'release-review',needs:['server-ci','client-ci','memory-ci'],kind:'required-external'},
    {id:'verify-deploy',needs:['release-review'],kind:'required-external'}
  ];
  return {paths,unknown,explicit,lanes:[...lanes],focused,nodes,release:'UNVERIFIED — never inferred from focused results',persistentPassCache:false};
}
export function suiteLocation(root,suite) {
  if(!/^(guards\/)?[\w][\w.-]*$/.test(suite)) throw Error('Invalid suite ID');
  const guard=suite.startsWith('guards/');
  const cwd=guard?root:join(root,'server');
  const file=guard?'tools/'+suite+'.test.mjs':'test/'+suite+'.test.mjs';
  if(!existsSync(join(cwd,file)) || !statSync(join(cwd,file)).isFile()) throw Error('Missing suite: '+suite);
  return {cwd,file};
}
export function runFocused(root,p,runner=spawnSync) {
  // Reuse the existing suite discovery, reporting and failure semantics.
  // Passing .test.mjs suffixes selects exact filenames, not substrings.
  const files=[...new Set(p.focused)].map(id=>{suiteLocation(root,id);return id+'.test.mjs';});
  if(!files.length) throw Error('No focused checks; refusing full runner fallback');
  const started=Date.now();
  const args=['test/run.mjs','--jobs=1',...files];
  const r=runner(process.execPath,args,{cwd:join(root,'server'),stdio:'inherit'});
  return {state:r.status===0&&!r.error?'pass':'fail',ms:Date.now()-started,requested:files.length};
}
function main() {
  let root=process.cwd(),base='origin/main',run=false;
  for(const a of process.argv.slice(2)) {
    if(a.startsWith('--root=')) root=resolve(a.slice(7));
    else if(a.startsWith('--base=')) base=a.slice(7);
    else if(a==='--run-focus') run=true;
    else throw Error('Usage: release-graph.mjs [--root=DIR] [--base=REF] [--run-focus]');
  }
  const t0=Date.now(), snapshot=changed(root,base), p=plan(snapshot.paths,id=>{try {suiteLocation(root,id);return true;} catch {return false;}});
  // Ensure all selected test files exist at the selected checkout before any work.
  for(const id of p.focused) suiteLocation(root,id);
  console.log(JSON.stringify({...snapshot,...p,planningMs:Date.now()-t0,node:process.version,platform:process.platform,arch:process.arch,jobs:1},null,2));
  if(run) {
    const result=runFocused(root,p);
    console.log(JSON.stringify({result,release:p.release},null,2));
    if(result.state!=='pass') process.exitCode=1;
  }
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  try { main(); } catch(e) { console.error(e.message); process.exitCode=2; }
