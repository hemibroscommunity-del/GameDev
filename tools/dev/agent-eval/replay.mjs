// v2.3.7440. A red exit alone could just be an incomplete checkout.
import { cases, temp, clean, snapshot, run } from './snapshot.mjs';
const ids = process.argv.slice(2);
const selected = ids.length ? ids.map(id => cases.find(x => x.id === id)) : cases;
if (!selected.length || selected.some(x => !x) || new Set(selected.map(x=>x.id)).size!==selected.length)
  throw Error('Choose unique case IDs from cases.json');
const results = new Map(selected.map(c=>[c.id,{}]));
for (const side of ['broken','fixed']) {
  for (const sha of new Set(selected.map(x=>x[side]))) {
    const rows = selected.filter(x=>x[side] === sha);
    const dir = temp();
    try {
      snapshot(dir,sha,rows);
      for (const row of rows) {
        const {code,log} = run(dir,row);
        const pass = side === 'broken' ? code===1 && !/ENOENT|ERR_MODULE_NOT_FOUND|SyntaxError:/.test(log) && log.includes(row.signature) : code===0;
        results.get(row.id)[side] = pass;
        console.log([pass?'OK':'MISS',row.id,side,sha.slice(0,10),'exit',code].join(' '));
        if (!pass) console.log(log.split('\n').filter(l=>/Error|FAIL|missing|not found/.test(l)).slice(0,5).join('\n').slice(0,700) || log.slice(-360));
      }
    } catch(e) {
      console.error('INCOMPLETE',sha,e.message.slice(-600));
    } finally { clean(dir); }
  }
}
const count = [...results.values()].filter(r=>r.broken && r.fixed).length;
console.log(count+'/'+selected.length+' pairs matched the historical failure and passed at the repair.');
if (count!==selected.length) process.exitCode=1;
