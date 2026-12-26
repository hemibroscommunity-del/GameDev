// v2.3.7440. The suite runner prints diagnostics as it goes. Its footer only
// lists names, often hundreds of lines after the corresponding assertion.
// Render text only. Never execute commands from a captured log.
import { stripVTControlCharacters } from 'node:util';

const normal = line => stripVTControlCharacters(line)
  .replace(/^\d{4}-\d\d-\d\dT[0-9:.]+Z /,'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'');
const suite = /^(ok|FAIL) +((?:guards\/)?[A-Za-z0-9_-][A-Za-z0-9_.-]*) +\d+ ms(?: +\(\w+\))? *$/;
const footer = /^ +FAILED ((?:guards\/)?[A-Za-z0-9_-][A-Za-z0-9_.-]*) +\(node /;
const action = name => name.startsWith('guards/') ? 'node tools/'+name+'.test.mjs'
  : '(cd server && node test/'+name+'.test.mjs)';

export function failedSuites(log) {
  const failures = new Map();
  let current;
  for (const raw of log.split(/\r?\n/)) {
    const line = normal(raw);
    const header = suite.exec(line);
    if (header) {
      current = header[1]==='FAIL' ? header[2] : null;
      if (current && !failures.has(current)) failures.set(current,'');
      continue;
    }
    const end = footer.exec(line);
    if (end) {
      if (!failures.has(end[1])) failures.set(end[1],'');
      current = null;
    }
    if (!/^\s/.test(line)) current = null;
    if (!current || failures.get(current)) continue;
    const detail = line.trim();
    if (/^(?:FAIL(?:ED)?\b|[\w.]*Error\b|error:|not ok\b)/i.test(detail)) {
      failures.set(current, detail.length<=320 ? detail : detail.slice(0,319)+'…');
    }
  }
  return failures;
}
export function failureReport(log) {
  const faults = failedSuites(log);
  const tail = log.trimEnd().split(/\r?\n/).slice(-30).map(normal).join('\n');
  if (!faults.size) return tail || 'No diagnostic output. Check the exit status or signal.';
  const lines = Array.from(faults, ([name,cause]) =>
    name+' | '+(cause || 'Diagnostic missing. Rerun this suite.')+' | '+action(name));
  if ([...faults.values()].includes('')) lines.push('Last output:',tail);
  return lines.join('\n');
}
