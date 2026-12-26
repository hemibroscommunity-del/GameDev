// v2.3.7440. Fast, dependency-free honesty checks. No history, installs,
// network or historical code execution in CI. The full replays are opt-in.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { failedSuites, failureReport } from '../dev/agent-eval/report.mjs';
import { cases } from '../dev/agent-eval/snapshot.mjs';
import '../dev/agent-eval/score.mjs';
import { pick } from '../dev/agent-eval/focus.mjs';

const pre = readFileSync(new URL('../dev/precheck.mjs',import.meta.url),'utf8');
assert.match(pre,/failureReport\(rest\.out\)/);
assert.equal(new Set(cases.map(x=>x.id)).size,cases.length);
for (const c of cases) {
  for (const sha of [c.broken,c.fixed]) assert.match(sha,/^[a-f0-9]{40}$/);
  assert.ok(c.signature.length>=7 && c.broken!==c.fixed && c.lesson);
}
const lines = [
  'FAIL a-test 7 ms',
  '       const x = new Error(message)',
  '       TypeError: boom',
  'ok   fine  2 ms',
  '       FAIL unrelated output',
  'FAIL guards/check 10 ms',
  '       FAIL 9 wrong result',
  ...Array(60).fill('ok   other  1 ms'),
  '  FAILED a-test  (node test/a-test.test.mjs)',
  '  FAILED guards/check  (node tools/guards/check.test.mjs)',
];
const details = [...failedSuites(lines.join('\r\n'))];
assert.deepEqual(details,[['a-test','TypeError: boom'],['guards/check','FAIL 9 wrong result']]);
assert.deepEqual([...failedSuites('ok   sample 1 ms\n       FAIL debug\n1 suite all green')],[]);
assert.deepEqual([...failedSuites('FAIL ../oops 1 ms\nFAIL bad;cmd 1 ms')],[]);
assert.match(failureReport('  FAILED x  (node test/x.test.mjs)'),/Diagnostic missing/);
assert.match(failureReport('unrecognized error'),/unrecognized error/);
assert.match(failureReport('FAIL foo 1 ms\n       FAIL first\n'+('ok   bar 1 ms\n').repeat(60)),/FAIL first/);
assert.ok(!failureReport('FAIL foo 1 ms\nok   bar 1 ms\n       Error: different suite').startsWith('foo | Error: different'));
assert.ok(pick([]).includes('guards/agent-eval.test.mjs'));
assert.deepEqual(pick(['controls','controls']),pick(['controls']));
assert.throws(()=>pick(['unknown']),/Choose/);
assert.throws(()=>pick(['--log','file'],()=>''),/No failed/);
assert.throws(()=>pick(['--log','file'],()=>'FAIL absent-test-abc 1 ms'),/Missing suite/);
assert.deepEqual(pick(['--log','file'],()=>[
  'FAIL screen-tap-jump 2 ms','FAIL guards/charge-look 3 ms',
  '  FAILED screen-tap-jump  (node arbitrary-command)',
].join('\n')),['screen-tap-jump.test.mjs','guards/charge-look.test.mjs']);
console.log('Guard passed. Assertions survive long logs. Empty, malformed and passing output produce no invented failure.');
