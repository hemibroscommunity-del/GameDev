// v2.3.7440. Keep these checks OUTSIDE the agent workspaces. Only the
// submitted test is copied to a fresh trusted source snapshot for grading.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { strict as assert } from 'node:assert';
import { cases, clean, temp, run, snapshot } from './snapshot.mjs';

const defects = {
  A: ['server/src/usagemeter.js',
    ['reset missing','if (t >= m.todayEnd)', 'if (false)'],
    ['day starts at first read','bucket(m.todayEnd - USAGE.DAY_MS)', 'bucket(t)']],
  B: ['src/ui/panels/ChargeButton.jsx',
    ['wrong poll interval','}, 200);','}, 210);'],
    ['wrong touch dock','size: 48, right: 16, bottomPx: 14','size: 48, right: 61, bottomPx: 14']],
  C: ['src/game/tapJump.js',
    ['bash routed as swipe',"ctx.combatShortcut(Sf, 'bash', swipeAng)", "ctx.combatShortcut(Sf, 'swipe', swipeAng)"],
    ['no down-up call, definition remains', /stepDownUp\((?:ctx\.rDownUpRef\.current|duF),[^\n]+?Math\.max\([^)]+\)\)/g,'false']]
};
// The gesture-only HUD retired the historical corner dock. Validate today's
// tests separately on the audited base, with a visible button as the defect.
const base = '5689bb5601076e650336fc2d0c22aa6160613d8b';
export async function grade(submission,jobs,branch=false) {
  let passed=0, total=0;
  for (const job of jobs) {
    const row = cases.find(c=>c.id===job.id);
    const dir = temp();
    try {
      snapshot(dir,branch ? base : row.broken,[row]);
      const path=join(dir,job.file);
      const candidate=readFileSync(join(submission,branch ? '' : job.slot,job.file),'utf8');
      writeFileSync(path,candidate);
      const [source,...breaks] = defects[job.slot];
      if (branch && job.slot==='B') breaks[1]=['button visible over gestures',
        'if (!shown || touchFreeLive()) return null;', 'if (!shown) return null;'];
      const src=join(dir,source);
      const original = readFileSync(src,'utf8');
      const ok = run(dir,row).code===0 && (!row.clock || run(dir,{...row,clock:Date.UTC(2027,0,1,2)}).code===0);
      const tests = [['healthy',ok]];
      for (const [name,from,to] of breaks) {
        const broken = original.replace(from,to);
        assert.notEqual(broken,original,'Mutation did not apply: '+name);
        writeFileSync(src,broken);
        const result=run(dir,row);
        const caught = result.code===1 && /\bFAIL\b|AssertionError|ERR_ASSERTION/.test(result.log)
          && !/SyntaxError|ReferenceError|ENOENT|ERR_MODULE_NOT_FOUND/.test(result.log);
        tests.push([name,ok && caught]);
        writeFileSync(src,original);
      }
      for (const [name,pass] of tests) {
        console.log(job.slot,pass?'PASS':'MISS',name);
        total++; if (pass) passed++;
      }
    } finally { clean(dir); }
  }
  console.log('Behavioral checks:',passed+'/'+total);
  if (passed!==total) process.exitCode=1;
}
