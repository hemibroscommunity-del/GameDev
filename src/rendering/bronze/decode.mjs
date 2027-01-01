import {diagnostics} from '../../data/bronze/diagnostics.mjs'
import {index, lane, localFile} from './adapter.mjs';

// One serialized decode lane per renderer. No action or second direction bank.
const decoder = localFile('/bank/delta/manifest.json', 87841).then(index)
  .then(m => lane(m,{send:(msg, transfer) => self.postMessage(msg, transfer || [])}));
decoder.catch(() => {});
self.onmessage = ({data}) => decoder.then(d => d.message(data),
  () => self.postMessage({id:data.id,error:diagnostics.manifest}));
