// v2.3.7440. Replay the recorded exit decision without booting a browser.
// Only use trusted history, as for the other historical checks.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { strict as assert } from 'node:assert';
import { runInNewContext } from 'node:vm';
import { temp, clean, extract, here } from './snapshot.mjs';

const row = JSON.parse(readFileSync(join(here,'smoke.json')));
const smoke = 'tools/qa/qa-smoke.mjs';
const helper = 'tools/qa/crashlogVerdict.mjs';
const notes = JSON.stringify(row.notes.map(kind=>({kind})));
const dir = temp();
try {
  extract(dir,row.fixed,[helper,smoke]);
  const { crashesIn } = await import(pathToFileURL(join(dir,helper)));
  // Each version has one final process.exit. Use that expression directly.
  function readJudge() {
    const src = readFileSync(join(dir,smoke),'utf8');
    const exits = [...src.matchAll(/^process\.exit\((.+)\);$/gm)];
    assert.equal(exits.length,1);
    return (crashlog,joined=row.joined,pageErrors=row.pageErrors) =>
      runInNewContext(exits[0][1], { crashlog, joined, pageErrors, crashes:crashesIn(crashlog) }, {timeout:1000});
  }
  const fixed = readJudge();
  assert.equal(fixed(notes),0);
  for (const bad of ['[',JSON.stringify([...JSON.parse(notes),{kind:'error'}])])
    assert.equal(fixed(bad),1);
  assert.equal(fixed(notes,false),1);
  assert.equal(fixed(notes,true,1),1);
  assert.ok(row.jobs.length);
  for (const job of row.jobs) {
    extract(dir,job.sha,[smoke]);
    const old = readJudge();
    assert.equal(old(notes),1,'Expected recovery notes to fail at run '+job.run);
    assert.equal(old(null),0);
  }
  console.log(row.jobs.length+' client jobs matched one false alarm. The repair accepts recovery and rejects real errors, missing joins and corrupt logs.');
} finally { clean(dir); }
