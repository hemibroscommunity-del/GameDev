// v2.3.7440. Short feedback between edits. Always keep the full precheck.
import { readFileSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { failedSuites } from './report.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const groups = JSON.parse(readFileSync(new URL('focus.json',import.meta.url)));

export function pick(args, read = path => readFileSync(path,'utf8')) {
  let names;
  if (args[0]==='--log') {
    if (args.length!==2) throw Error('Supply one Server CI log file');
    names = [...failedSuites(read(args[1])).keys()];
  } else {
    const requested = args.length ? args : Object.keys(groups);
    names = requested.flatMap(group => {
      if (!Object.hasOwn(groups,group)) throw Error('Choose '+Object.keys(groups).join(', ')+' or --log FILE');
      return groups[group];
    });
  }
  if (!names.length) throw Error('No failed suites identified. Check the revision and complete job output.');
  return [...new Set(names)].map(name => {
    if (!/^(guards\/)?[\w-][\w.-]*$/.test(name)) throw Error('Invalid suite');
    const file = name+'.test.mjs';
    const folder = name.startsWith('guards/') ? 'tools' : 'server/test';
    if (!lstatSync(join(root,folder,file),{throwIfNoEntry:false})?.isFile())
      throw Error('Missing suite '+name+' on this revision');
    return file;
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    const files = pick(process.argv.slice(2));
    console.log('Focused only. '+files.length+' suites. Run the full precheck before pushing.');
    const test = spawnSync(process.execPath,['test/run.mjs',...files],{cwd:join(root,'server'),stdio:'inherit'});
    if (test.error) throw test.error;
    process.exitCode = test.status ?? 1;
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
  }
}
