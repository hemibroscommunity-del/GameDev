// Called only with index()'s pinned manifest. Each role has one immutable store.
export function group(manifest, role) {
  const entries=manifest.headings.map(h=>{
    if (role==='base') return ['/bank/'+h.file,h.bytes,h.sha];
    const [file,n,,hash]=h.patch[role];
    return ['/bank/delta/'+file,n,hash];
  });
  return {entries,url:'/bank/btd1-40bfea3177b057ca-'+role+'.bin',
    size:entries.reduce((sum,[,n])=>sum+n,0)};
}

export async function stageInputs(manifest,steps,read) {
  const inputs=new Map();
  const roles=['base',...steps];
  async function pump() {
    while (roles.length) {
      const {url,size,entries}=group(manifest,roles.shift());
      const data=await read(url,size);
      if (data.byteLength!==size) throw Error('role size');
      let i=0;
      for (const [path,n] of entries) {
        if (inputs.has(path)) throw Error('duplicate input');
        inputs.set(path,data.subarray(i,i+n));
        i+=n;
      }
    }
  }
  await Promise.all([pump(),pump()]);
  return inputs;
}
