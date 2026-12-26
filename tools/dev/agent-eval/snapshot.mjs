// v2.3.7440. Recover only the tracked source required by the chosen checks.
// Do not use the caller's working tree or its root node_modules as the baseline.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, '../../..');
export const cases = JSON.parse(readFileSync(join(here, 'cases.json')));
export const temp = () => mkdtempSync(join(tmpdir(), 'bt-replay-'));
export const clean = dir => rmSync(dir, {recursive:true, force:true});
export function extract(dir, sha, paths, repo = root) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw Error('Use a full pinned commit');
  // git archive may prefetch unrelated sprites in a partial clone. Request
  // only regular files in these subtrees, never archived links or git hooks.
  const opts = {cwd:repo, maxBuffer:128*1024*1024, timeout:120000, env:{...process.env,GIT_NO_LAZY_FETCH:'1'}};
  const items = execFileSync('git',['ls-tree','-rz',sha,'--',...paths],opts).toString()
    .split('\0').filter(Boolean).map(line => {
      const m = /^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$/u.exec(line);
      if (!m || m[2].split('/').some(p => p==='..' || p==='.git' || !p)) throw Error('Unsupported snapshot entry');
      return {id:m[1],name:m[2]};
    });
  const bytes = execFileSync('git',['cat-file','--batch'],{...opts,input:items.map(x=>x.id+'\n').join('')});
  let pos = 0;
  const made = new Set();
  for (const {id,name} of items) {
    const end = bytes.indexOf(10,pos);
    const [oid,type,size] = bytes.toString('ascii',pos,end).split(' ');
    if (id!==oid || type!=='blob') throw Error('Missing '+sha+':'+name+' (use a full checkout)');
    const outfile = join(dir,name);
    const folder = dirname(outfile);
    if (!made.has(folder)) { mkdirSync(folder,{recursive:true}); made.add(folder); }
    writeFileSync(outfile,bytes.subarray(end+1,end+1+Number(size)));
    pos=end+2+Number(size);
  }
}
export function snapshot(dir, sha, rows) {
  const paths = new Set(['src','server/src','server/test','tools/guards','package.json','server/package.json',
    'public/tools/world','tools/dev','.claude','CLAUDE.md']);
  for (const row of rows) {
    if (row.map) for (const name of ['docs/SYSTEMS.md','docs/plan/census/traps.md','docs/specs','tools/qa/mp']) paths.add(name);
    for (const p of row.paths || []) paths.add(p);
  }
  if (rows.every(row=>row.minimal)) return extract(dir,sha,rows.flatMap(row=>row.minimal));
  extract(dir,sha,[...paths]);
  for (const row of rows) if (row.backport && row.broken===sha) extract(dir,row.fixed,[row.backport]);
  const deps = join(root,'server/node_modules');
  if (!existsSync(join(deps,'@babel/parser/package.json'))) throw Error('Run npm ci in server/ first');
  symlinkSync(deps,join(dir,'server/node_modules'),'dir');
}
export function run(dir,row) {
  const probe = /^probe\/(queue|body)$/.test(row.suite);
  if (!probe && !/^(guards\/)?[\w-]+$/.test(row.suite)) throw Error('Invalid suite');
  const guard = row.suite.startsWith('guards/');
  const file = probe ? join(here, 'probes',row.suite.slice(6)+'.mjs') : (guard ? 'tools/' : 'test/') + row.suite + '.test.mjs';
  const cwd = probe || guard ? dir : join(dir,'server');
  const options = [];
  if (row.clock || row.seed) {
    const hook = row.clock ? 'Date.now = () => ' + Number(row.clock)
      : 'let n=' + Number(row.seed) + ';Math.random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)';
    options.push('--import=data:text/javascript,' + encodeURIComponent(hook));
  }
  const r = spawnSync(process.execPath,[...options,file],{cwd,encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024,
    env:{PATH:process.env.PATH,CHROMIUM:process.env.CHROMIUM,PLAYWRIGHT_BROWSERS_PATH:process.env.PLAYWRIGHT_BROWSERS_PATH,HOME:row.suite==='probe/body' ? homedir() : dir,TZ:'UTC',NODE_NO_WARNINGS:'1'}});
  if (r.error || r.signal) throw r.error || Error(r.signal);
  return {code:r.status,log:r.stdout + r.stderr};
}
