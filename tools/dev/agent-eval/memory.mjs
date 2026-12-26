// v2.3.7440. Replay recorded readings with the historical judge. No claim
// about current device memory or a fresh browser measurement.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { temp, clean, extract, here } from './snapshot.mjs';
const records = JSON.parse(readFileSync(join(here,'memory.json')));
const path = 'tools/qa/mp/memory-budget.mjs';
let total = 0;
for (const record of records) {
  const dir = temp();
  try {
    extract(dir,record.sha,[path]);
    const { judgeLines } = await import(pathToFileURL(join(dir,path)));
    for (const [key,peak,limit] of record.overs) {
      const test = value => judgeLines([{label:'recorded peak',value}],{[key]:s=>s.value},'review').rows[0];
      const row = test(peak);
      assert.equal(row.detail.budget,limit,'Changed budget for run '+record.id);
      assert.equal(row.detail.read,peak);
      assert.equal(row.ok,false);
      assert.equal(test(limit).ok,true);
      assert.equal(test(undefined).ok,false);
      total++;
    }
  } finally { clean(dir); }
}
assert.ok(total);
console.log(total+' over-budget readings matched across '+records.length+' jobs. Boundaries accepted and unread values rejected.');
