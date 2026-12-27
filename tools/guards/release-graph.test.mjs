import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { plan,changed,runFocused,suiteLocation } from '../qa/release-graph/release-graph.mjs';
const art=plan(['public/sprites/one.png']);
assert.deepEqual(art.lanes,['art']);
const mixed=plan(['public/world/a.png','src/ui/Control.jsx']);
assert.equal(mixed.focused.length,new Set(mixed.focused).size);
assert.equal(mixed.nodes.filter(n=>n.id==='focus:field-facing').length,1);
assert.equal(mixed.nodes.find(n=>n.id==='focus:field-facing').needs.length,2);
assert.equal(plan(['src/data/unknown.js']).lanes.length,5);
assert.equal(plan([]).lanes.length,5);
for(const p of [art,mixed,plan(['x'])]) {
  const seen=new Set();
  for(const n of p.nodes) {
    assert.ok(n.needs.every(id=>seen.has(id)),n.id);
    assert.ok(!seen.has(n.id)); seen.add(n.id);
  }
  assert.equal(p.persistentPassCache,false);
  assert.match(p.release,/UNVERIFIED/);
  assert.equal(p.nodes.find(n=>n.id==='precheck').kind,'required-fresh');
  assert.deepEqual(p.nodes.find(n=>n.id==='release-review').needs,['server-ci','client-ci','memory-ci']);
}
const root=mkdtempSync(join(tmpdir(),'brotown-graph-test-'));
try {
  const git=(...args)=>{ const r=spawnSync('git',['-C',root,...args],{encoding:'utf8'}); assert.equal(r.status,0,r.stderr); };
  git('init','-q');
  git('config','user.name','Fixture');
  git('config','user.email','fixture@example.invalid');
  mkdirSync(join(root,'public/sprites'),{recursive:true});
  writeFileSync(join(root,'public/sprites/original.png'),'old');
  git('add','.');git('commit','-qm','base');git('branch','base');
  renameSync(join(root,'public/sprites/original.png'),join(root,'public/sprites/new.png'));
  git('add','-A');
  mkdirSync(join(root,'src/ui'),{recursive:true});
  writeFileSync(join(root,'src/ui/untracked.jsx'),'new');
  const delta=changed(root,'base');
  assert.deepEqual(delta.paths,['public/sprites/new.png','public/sprites/original.png','src/ui/untracked.jsx']);
  writeFileSync(join(root,'public/sprites/original.png'),'old');
  assert.ok(changed(root,'base').paths.includes('public/sprites/original.png')); // index deletion remains visible
  assert.throws(()=>changed(root,'missing'),/git rev-parse failed/);
  mkdirSync(join(root,'server/test'),{recursive:true});
  writeFileSync(join(root,'server/test/ok.test.mjs'),'process.exit(0)');
  writeFileSync(join(root,'server/test/bad.test.mjs'),'process.exit(1)');
  assert.throws(()=>suiteLocation(root,'../outside'),/Invalid/);
  assert.throws(()=>suiteLocation(root,'--option'),/Invalid/);
  assert.throws(()=>runFocused(root,{focused:['ok','missing']}),/Missing/);
  assert.throws(()=>runFocused(root,{focused:[]}),/No focused/);
  const run=runFocused(root,{focused:['ok','bad']},(exe,args,opts)=>{
    assert.equal(exe,process.execPath);
    assert.deepEqual(args,['test/run.mjs','--jobs=1','ok.test.mjs','bad.test.mjs']);
    assert.equal(opts.cwd,join(root,'server'));
    return {status:1};
  });
  assert.equal(run.state,'fail'); assert.equal(run.requested,2);
  assert.equal(runFocused(root,{focused:['ok']},()=>({status:0})).state,'pass');
  assert.equal(runFocused(root,{focused:['ok']},()=>({status:null,error:Error('timeout')})).state,'fail');
  assert.ok(plan(['tools/guards/new-check.test.mjs']).focused.includes('guards/new-check'));
  assert.ok(!plan(['tools/guards/new-check.test.mjs'],()=>false).focused.includes('guards/new-check'));
} finally {rmSync(root,{recursive:true,force:true});}
console.log('Graph routing, unknown fallback, convergence, diff/rename/untracked, runner argument, failure and timeout fixtures: PASS');
