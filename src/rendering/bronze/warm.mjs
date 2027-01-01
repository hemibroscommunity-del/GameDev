import {diagnostics} from '../../data/bronze/diagnostics.mjs'
import {flowKey,extended,paint,bindSkin,attach} from './look.mjs'
import { selected } from './core146.mjs';
import {stageInputs} from './pack.mjs';
import {flow,digest,index, lane, localFile, plan} from './adapter.mjs';

// A single compressed carrier per heading. No fetch is possible on a turn.
async function warm(key) {
  if(typeof DecompressionStream!=='function')throw Error('deflate unavailable')
  const source=await index(await localFile('/bank/delta/manifest.json',87841)),manifest=extended(key)?await attach(source,key,localFile,digest):await selected(source,key,localFile);
  // The enabled port fetches only the leased heading. No heading is resident yet.
  if(flow&&flowKey(key)){
    const d=lane(manifest,{send:(m,t)=>self.postMessage(m,t||[])})
    self.onmessage=({data})=>{
      if(!data.cancel&&data.page?.page?.carrier!==key)return self.postMessage({id:data.id,error:diagnostics.look})
      d.message(data)
    }
    self.postMessage({manifest,key,bytes:0})
    return
  }
  const {steps}=plan(manifest,key,0);
  const inputs=await stageInputs(manifest,steps,localFile);
  const d=lane(manifest,{read:(path,n)=>{
    const bytes=inputs.get(path);
    if (!bytes || bytes.length!==n) throw Error('not staged');
    return bytes;
  }, send:(m,t)=>self.postMessage(m,t||[])});
  self.onmessage=({data})=>{
    if (!data.cancel && data.page?.page?.carrier!==key) return self.postMessage({id:data.id,error:diagnostics.look});
    d.message(data);
  };
  self.postMessage({manifest,key,bytes:[...inputs.values()].reduce((n,b)=>n+b.length,0)});
}
self.onmessage=({data})=>{
  self.onmessage=null;
  warm(data.key).catch(()=>self.postMessage({failed:true}));
};
