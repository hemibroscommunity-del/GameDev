// v2.3.7440. Controlled worker completion, real production strip scheduler.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const order = [];
globalThis.Worker = class {
  postMessage({id,strip}) {
    order.push(strip);
    setImmediate(() => this.onmessage({data:{id,ok:true,idx:[0],pal:[0]}}));
  }
};
const {readWhole,readStrip} = await import(pathToFileURL(resolve('src/rendering/stripRead.js')));
const work = [readWhole('loading'),readWhole('extra'),readWhole('another')];
work.push(readStrip('monster',128,128,4));
const completed = await Promise.all(work);
assert.ok(completed.every(r=>r?.ok) && order.length===4, 'All four worker jobs must complete');
assert.ok(order.indexOf('monster') < order.indexOf('extra'), 'Monster stuck behind queued whole reads: '+order);
console.log('Worker order', order);
process.exit(0); // The production reader keeps an idle timer after its last response.
