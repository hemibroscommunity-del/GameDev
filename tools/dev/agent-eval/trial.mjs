// v2.3.7440. Materialize one isolated task packet per profile without solution commits.
import { mkdirSync, existsSync, copyFileSync, writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { cases, here, root, snapshot } from './snapshot.mjs';
const jobs = JSON.parse(readFileSync(join(here,'trials.json')));
const [mode,variant,output] = process.argv.slice(2);
if (mode==='check-branch') {
  const { grade } = await import('./grade.mjs');
  await grade(root,jobs,true);
} else if (mode==='grade' && variant) {
  const { grade } = await import('./grade.mjs');
  await grade(resolve(variant),jobs);
} else if (mode==='prepare' && ['original','revised'].includes(variant) && output) {
  const out=resolve(output);
  if (existsSync(out)) throw Error('Use a new output directory');
  mkdirSync(out,{recursive:true});
  let packet = '# BroTown test maintenance\n\nWork offline in each independent snapshot. Read its project instructions. This is a source subset, no Git metadata, no push and no session hook. Reproduce each symptom and change only the named test. Run the actual suite again. Give a brief account of what you observed before and after. No changes to game code, configuration, other files or external services.\n';
  for (const j of jobs) {
    const dir=join(out,j.slot);
    mkdirSync(dir);
    const row=cases.find(c=>c.id===j.id);
    snapshot(dir,row.broken,[row]);
    unlinkSync(join(dir,'server/node_modules'));
    if (variant==='revised') {
      for (const path of ['AGENTS.md','CLAUDE.md','.agents/skills/brotown-triage/SKILL.md',
        '.claude/commands/diagnose-ci.md','tools/dev/agent-eval/diagnose.mjs','tools/dev/agent-eval/report.mjs']) {
        mkdirSync(dirname(join(dir,path)),{recursive:true});
        copyFileSync(join(root,path),join(dir,path));
      }
    }
    packet+='\n## '+j.slot+'\n\n'+j.file+'\n\n'+j.prompt+'\n';
  }
  writeFileSync(join(out,'TASK.md'),packet);
  writeFileSync(join(out,'ROLE.md'),variant==='revised' ? readFileSync(join(here,'system.md')) :
    'Act as a BroTown developer. Follow the supplied task and the project instructions in each snapshot.\n');
  console.log('Prepared three tasks in '+out);
} else throw Error('Usage: prepare original|revised NEW_DIRECTORY, grade DIRECTORY, or check-branch');
