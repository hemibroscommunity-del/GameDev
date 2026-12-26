// v2.3.7440. Score visible diagnostics, not the exit code or an agent's reasoning.
// A number in a trace elides that many irrelevant lines, preserving the old tail.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { failureReport } from './report.mjs';

const rows = JSON.parse(readFileSync(new URL('./traces.json',import.meta.url)));
const old = log => log.trim().split('\n').slice(-30).join('\n');
const count = a => a.reduce((n,x)=>n+Number(x),0);
assert.ok(rows.length && new Set(rows.map(r=>r.sha)).size===rows.length);
const results = [];
for (const r of rows) {
  const log = r.lines.flatMap(x=>typeof x==='number' ? Array(x).fill('ok   other-check   1 ms') : [x]).join('\n');
  const tail = old(log);
  const actual = failureReport(log);
  for (const [name,cue] of Object.entries(r.expected)) {
    const line = actual.split('\n').find(l=>l.startsWith(name+' | '));
    const command = name.startsWith('guards/') ? 'node tools/'+name+'.test.mjs' : '(cd server && node test/'+name+'.test.mjs)';
    results.push({split:r.split,name,legacy:tail.split('\n').some(l=>l.trim().startsWith(cue)),reported:!!line?.includes(cue),rerun:!!line?.includes(command)});
  }
}
for (const group of ['earlier','recent','validation','all']) {
  const part = results.filter(r=>group==='all'||r.split===group);
  console.log(group, part.length, 'failed suite observations across',new Set(part.map(x=>x.name)).size,'suite names');
  for (const k of ['legacy','reported','rerun']) console.log('  '+k, count(part.map(x=>x[k]))+'/'+part.length);
}
if (!results.length || results.some(r=>!r.reported || !r.rerun)) process.exitCode=1;
