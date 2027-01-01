// M1 Pine-Moving-Tiles reference arithmetic port, one borrowed output until next compose.
const assert=b=>{if(!b)throw Error('Pine input')}
const equal=(a,b)=>assert(a===b)
const unsigned=(s,i)=>s[i]+256*s[i+1], signed=(s,i)=>unsigned(s,i)<<16>>16
const table=Uint32Array.from({length:256},(_,u)=>{for(let j=0;j<8;j++)u=(u>>>1)^((u&1)?0xedb88320:0);return u})
function crc32(data){let c=-1;for(const x of data)c=(c>>>8)^table[(c^x)&255];return (c^-1)>>>0}
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')
export async function tiles(read,inflate){
 const parsed=async (file,sha)=>{
  const b=await read(file);assert(await hash(b)===sha);return JSON.parse(new TextDecoder().decode(b))
 }
 const manifest=await parsed('pine-motion.json','cfd5b78fb3f2fe875075d75b7a9ec0de7c4b081d0d31860b6666a247c50672b7')
 const mat=await parsed(manifest.upperMatrices,manifest.upperSHA)
 const scratch=new Uint8Array(126*162*4),depth=new Int16Array(126*162)
 const files=new Map(),bank=f=>files.get(f.file)
 let extra=null
 async function enableCharge(){
  extra=await parsed('charge.json','d53139dd0b1caeeaae72c34e5ce9dab75d2e56a500e31f6957a93457acb30548')
 }
 function needed(k,j){
  const h=manifest.files[k];assert(Number.isInteger(k)&&h&&Number.isInteger(j)&&h.poses[j])
  const g=h.poses[j][1];return [h.files[0],h.files[j<22?7:8],h.files[1+g],...(extra?[extra[k][g]]:[])]
 }
 // Warm only the two existing same-heading running streams for a standing jump.
 // Never evict or delay the selected standing family. Standard quick-only mode.
 let warm
 function warmGait(k){
   if(extra||!ready(k,22)||ready(k,0)||warm===active||!active)return
   const token=warm=active
   const add=needed(k,0).filter(f=>!bank(f))
   if([...files.values()].reduce((n,b)=>n+b.length,0)+add.reduce((n,f)=>n+f.bytes,0)>1048576)return
   for(const f of add)read(f.file,token.signal).then(async b=>{
     if(token===active&&b.length===f.bytes&&await hash(b)===f.sha&&token===active)files.set(f.file,b)
   }).catch(()=>{})
 }
 let active=null,standing=null
 function retire(){active?.abort();active=standing=null;files.clear()}
 const ready=(k,j)=>needed(k,j).every(f=>bank(f))
 async function prepare(k,j){
  const list=needed(k,j)
  if(ready(k,j))return true
  const token=new AbortController()
  active?.abort();active=token
  // A brief aim change may be superseded by the first target lock.
  // Protect only the last composed quick stand group, never an unverified read.
  const held=!extra&&j===22&&standing&&standing.every(f=>bank(f))?standing:[]
  const spare=held.filter(f=>!list.includes(f))
  const bytes=spare.reduce((n,f)=>n+f.bytes,0)
  const keep=bytes<=196608&&bytes+list.reduce((n,f)=>n+f.bytes,0)<=1048576?spare:[]
  if(!keep.length)standing=null
  for(const key of files.keys())if(!list.some(f=>f.file===key)&&!keep.some(f=>f.file===key))files.delete(key)
  assert(list.reduce((n,f)=>n+f.bytes,0)<=1048576)
  try{
   await Promise.all(list.filter(f=>!bank(f)).map(async f=>{
    const b=await read(f.file,token.signal)
    if(token!==active)return false
    assert(b.length===f.bytes&&await hash(b)===f.sha)
    if(token!==active)return false
    files.set(f.file,b)
   }))
   return active===token&&ready(k,j)
  }catch(e){if(token!==active)return false;retire();throw e}
 }
function decode(data,cell){
 const [offset,len,size,x,y,w,h,crc]=cell
 assert(offset>=0&&len>0&&offset+len<=data.length&&size<=manifest.budget.singleRaw)
 assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=288&&y+h<=288)
 const planes=inflate(data.subarray(offset,offset+len),size)
 assert(planes.length===size)
 let base=0
 for(let y=0;y<h;y++)base+=1+2*planes[base]
 const count=(size-base)/10
 assert(Number.isInteger(count)&&count>0)
 const raw=new Uint8Array(size)
 let i=0,j=0,n=0,R=0,G=0,B=0,Z=0
 for(let y=0;y<h;y++){
  const runs=raw[j++]=planes[i++]
  for(let r=0;r<runs;r++){
   raw[j++]=planes[i++]
   const width=raw[j++]=planes[i++]
   for(let x=0;x<width;x++,n++){
    const p=base+n
    R+=planes[p];G+=planes[p+count];B+=planes[p+2*count]
    Z=(Z+planes[p+4*count]+256*planes[p+5*count])&65535
    let D=planes[p+6*count]+256*planes[p+7*count]
    if(D!==32768)D^=Z
    raw[j++]=R+G;raw[j++]=G;raw[j++]=B+G;raw[j++]=planes[p+3*count]
    raw[j++]=Z;raw[j++]=Z>>8;raw[j++]=D;raw[j++]=D>>8
    raw[j++]=planes[p+8*count];raw[j++]=planes[p+9*count]
   }
  }
 }
 assert(n===count&&j===size)
 equal(size,raw.length);equal(crc32(raw),crc)
 return {raw,x,y,w,h,pos:0}
}
function expand(s,y,x,dst){
 dst.fill(0)
 if(y<s.y||y>=s.y+s.h)return
 const b=s.raw
 let runs=b[s.pos++],last=0
 for(let i=0;i<runs;i++){
  const start=b[s.pos++],n=b[s.pos++]
  assert(n>0&&start>=last&&start+n<=s.w&&s.pos+10*n<=b.length)
  dst.set(b.subarray(s.pos,s.pos+n*10),(start+s.x-x)*10)
  last=start+n;s.pos+=n*10
 }
}
// Coordinates are logical px relative to the true foot before zoom. z is metres toward the camera.
function anchors(k,j,r){
 const [,g,sx,sy,dz,height]=manifest.files[k].poses[j],M=mat[g][r]
 const a=k*Math.PI/8,c=Math.cos(a),s=Math.sin(a),b=35*Math.PI/180,cb=Math.cos(b),sb=Math.sin(b)
 return manifest.localZ.map(t=>{
  const [x,y,z]=M.map((row,i)=>row[3]+t*row[2]-manifest.origin[i])
  return [79*(s*x-c*y)+sx,79*(-sb*(c*x+s*y)-cb*z)+sy,-cb*(c*x+s*y)+sb*z+dz,z+height]
 })
}
function compose(k,j,r){
 const h=manifest.files[k];assert(ready(k,j))
 assert(Number.isInteger(j)&&j>=0&&j<27&&Number.isInteger(r)&&r>=0&&r<43)
 const [,g,sx,sy,dz]=h.poses[j],a=h.files[g+1].cells[r]?h.files[g+1]:extra[k][g],b=h.files[0]
 const legs=h.files[j<22?7:8],s=[decode(bank(b),b.cells[0]),decode(bank(legs),legs.cells[j<22?j:j-22]),decode(bank(a),a.cells[r])]
 const l=Math.min(...s.map(v=>v.x)),t=Math.min(...s.map(v=>v.y))
 const w=Math.max(...s.map(v=>v.x+v.w))-l,H=Math.max(...s.map(v=>v.y+v.h))-t
 const rgba=scratch.subarray(0,w*H*4),wearer=depth.subarray(0,w*H).fill(-32768)
 const lines=s.map(()=>new Uint8Array(w*10)),idx=[0,1,2]
 for(let y=0;y<H;y++){
  for(let n=0;n<3;n++)expand(s[n],y+t,l,lines[n])
  for(let x=0;x<w;x++){
   const dest=w*y+x,p=x*10
   let mask=0,A=0,R=0,G=0,B=0
   idx[0]=0;idx[1]=1;idx[2]=2
   idx.sort((u,v)=>signed(lines[v],p+4)-signed(lines[u],p+4))
   for(const id of idx){
    const z=lines[id],coverage=unsigned(z,p+8)
    if(coverage)wearer[dest]=Math.max(wearer[dest],signed(z,p+6))
    const opacity=z[p+3]/255
    if(!opacity)continue
    const f=(mask&&coverage&&!(mask&coverage))?Math.min(1-A,opacity):(1-A)*opacity
    R+=z[p]*f;G+=z[p+1]*f;B+=z[p+2]*f;A+=f;mask|=coverage
   }
   rgba[dest*4]=Math.round(R);rgba[dest*4+1]=Math.round(G);rgba[dest*4+2]=Math.round(B);rgba[dest*4+3]=Math.round(A*255)
  }
 }
 for (const q of s)equal(q.raw.length,q.pos)
 standing=!extra&&j===22?needed(k,j):null
 return {rgba,wearer,w,h:H,l,t,pivot:[144-l-sx,197.711799544-t-sy],depthShiftM:dz,points:anchors(k,j,r)}
}

return {warmGait,manifest,enableCharge,compose,ready,prepare,retire,anchors}
}
