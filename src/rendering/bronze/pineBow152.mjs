import {readBytes} from './read.mjs'
import {reaction77,bind77,pins} from './willow179.mjs'
import {inflate} from './pine/inflate.mjs'
export function pineBowFactory(lc,Me,ht,localShadowView,jogCycleMs,resolveDirection,motion){
const heading=e=>(Math.round(e*8/Math.PI)%16+16)%16
let decodeLane=Promise.resolve()
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
async function fetchPinned(name,hash,signal){
 const buf=await readBytes('/bank/'+name,signal)
 if(buf.byteLength>1048576||await digest(buf)!==hash)throw Error('Pine pin')
 return buf
}
// The one 16-way source sector subtends +/- 11.25 degrees.
// A held arrow may only be seated within its half-sector nock envelope.
function aligned(reg,k,angle,distance){
 const dx=reg.grip[0]-reg.nock[0],dy=reg.grip[1]-reg.nock[1]
 const spread=2*Math.hypot(dx,dy)*Math.sin(Math.PI/32)
 return Math.cos(angle-k*Math.PI/8)>=Math.cos(Math.PI/16)-1e-10&&distance<=spread
}
// One M70 page and one premultiplied scratch. Rows are prevalidated by content SHA.
function compose(h,a,out,b,i){
 const [W,H]=h.size,lo=i<0?b:30+b,hi=i<0?null:57+i
 const loc=n=>{const [,,w,height,x,y]=h.cells[n];return [144-x,Math.round(197.7118-y),w,height]}
 const L=loc(lo),R=hi===null?L:loc(hi)
 const X=Math.min(L[0],R[0]),Y=Math.min(L[1],R[1]),w=Math.max(L[0]+L[2],R[0]+R[2])-X,t=Math.max(L[1]+L[3],R[1]+R[3])-Y
 if(w+4>W||t+4>H)throw Error('union')
 out.fill(0)
 function draw(n,[x,y,,height],last){
  let p=h.offsets[n],m=0,end=0
  if(last){const [start,count]=h.flip[i][b];m=start;end=m+count*3}
  for(let v=y;v<y+height;v++)for(let runs=a[p++];runs--;){
   let u=x+a[p++],len=a[p++],j=((v-Y+2)*W+u-X+2)*4
   for(;len--;u++,j+=4,p+=4){
    while(m<end&&(a[m]<v||a[m]===v&&a[m+2]<=u))m+=3
    const behind=m<end&&a[m]===v&&a[m+1]<=u
    const A=a[p+3],B=out[j+3],s=behind?A*(255-B)/255:A,d=behind?255:255-A
    for(let c=0;c<3;c++)out[j+c]=Math.round((a[p+c]*s+out[j+c]*d)/255)
    out[j+3]=Math.round(A+B-A*B/255)
   }
  }
 }
 draw(lo,L,false);if(hi!==null)draw(hi,R,true)
 return [2,2,w,t,144-X,197.7118-Y]
}
function transportQueue(){
 let pending
 function drop(){pending?.abort.abort();pending=null}
 function prefetch(k){
  if(!Number.isInteger(k)||k<0||k>15||pending?.k===k)return
  drop()
  const abort=new AbortController()
  // Only compressed, integrity-checked bytes. Never decode in the prediction path.
  const p=fetchPinned(k===0?'pine74-0.bin':'pine73-'+k+'.bin',hashes[k][0],abort.signal).catch(()=>null)
  pending={k,abort,p}
 }
 function take(k,signal){
  prefetch(k)
  const slot=pending
  pending=null
  signal.addEventListener('abort',()=>slot.abort.abort(),{once:true})
  return slot.p
 }
 return {drop,prefetch,take}
}
const hashes=[["5be61760ea1a341ba854bd8877c2d8f4929c7b69ed7be169e3bfaa61eb7edeea", 16946], ["9424c9a6a4bad3398e931e167a93d7e5ce1cde403ea23b89b79a8f345f2662a7", 26208], ["ac86df330ccb43febd974b6e1faaeb82adf0d181e4f4acb6aa10254a4e57c7c4", 26337], ["2c6a970e1ea999f4997f1d0a6920360a5d5900e210c74f677637f4e12d60bf0e", 26222], ["f91ef7a061ed0869905c9e8e6f22706c5d13a61e233131767e51ad73fe9f78d7", 26226], ["ad3bdd961eee48366647d0d379666593ef7a59d7c42cfcf598fcf42ad23a5ccd", 26149], ["792653cd8b2cf8feb769a342bb5bb1fdc07deedc6b5345245643348417e09a90", 26268], ["cc46a3628cbe2569abc216849d84d1e9079f2b4167d329f59b1132a0bd02707a", 26576], ["64b05e24de207556e3b952d49f77f3f66718726174a842808e9c5f93cf91ecff", 26658], ["deac0eceb4bc080be9259cd9631a635ce3fce5e4228210ac66c19bf03ed4ef15", 26586], ["14ea0965b35ffd7d5564d60a643283b2db246c0b43982168345d176723ec338d", 26581], ["27e8ff2b2854bb460ee76d4278f6cfec13cee4a96a2c8c76471a3890d611e870", 26362], ["705a859a676e9d0b1df26789d484430ea0b65753e368f11499c097a7a87949f4", 26199], ["2c6cdd8be1aa7cc46f66517ed7e1acb932398d5018df86f6690e33f6d526fb74", 26244], ["3e854ee852a3133a45adc5cb37c21f82d2b1622214fdb12bbbe1813c4e494456", 26273], ["12354bc99e0785b6e3c01294b37eb870ca794a2f29ec8085a0506dae201bf5a5", 26315]]
function openPage(gl,k,receipt,transport=transportQueue(),report){
 const ctl=new AbortController()
 let tex,raw,h,key=null,cell,hitBytes,resource
 const live=()=>!ctl.signal.aborted&&gl.canvas?.isConnected&&!gl.gl?.isContextLost()
 function destroy(keep=false){if(!keep)transport.drop();ctl.abort();if(tex){localShadowView(tex,true);tex.destroy(true);report("retired",h.result)}tex=null;raw=h=hitBytes=resource=null}
 const transfer=transport.take(k,ctl.signal)
 decodeLane=decodeLane.then(async()=>{
  if(!live())return
  const buf=await transfer
  if(!buf||!live())return
  const u=hashes[k][1],data=new Uint8Array(buf,0,u),bytes=new Uint8Array(buf,u)
  h=JSON.parse(new TextDecoder().decode(data))
  if(h.k!==k||h.working>17e5||h.bytes>1048576||!live())throw Error('size')

  if(!live()||bytes.byteLength!==h.bytes)throw Error('stale')
  const result=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
  if(!live())return
  if(result.length!==h.decoded||await digest(result)!==h.result)throw Error('decode')
  if(!live())return
  const heights=pins[k][2].map(f=>f[4]+4)
  const extra=Math.max(0,...heights.map(t=>t-h.size[1]))
  if(extra&&h.result===pins[k][3]&&h.working+extra*h.size[0]*4+pins[k][1]+Math.max(...pins[k][2].map(f=>f[2]))<=1700000){
   h.working+=extra*h.size[0]*4
   h.size[1]+=extra
  }
  raw=result
  const [width,height]=h.size; resource=new Uint8Array(width*height*4)
  const source=new lc({width,height,resource,format:'rgba8unorm',alphaMode:'premultiplied-alpha',label:h.result})
  tex=new Me({source,frame:new ht(0,0,1,1),dynamic:true});report("upload",h.result);gl.texture.initSource(source)
  const [pin,size,frames,base]=pins[k]
  if(h.result===base&&h.working+size+Math.max(...frames.map(f=>f[2]))<=1700000){
   fetchPinned('willow179/'+k+'.z',pin,ctl.signal).then(bytes=>{
    if(live()&&bytes.byteLength===size)hitBytes=new Uint8Array(bytes)
   }).catch(()=>{})
  }
 }).catch(()=>{if(!ctl.signal.aborted)destroy()})
 return {destroy,k,transport,get(token,b,i,hurt){
  if(!live()||!tex||receipt!==token||!Number.isInteger(b)||b<0||b>26||!(k===0?[-1,0,1,2,3,4,5,6,7,8,9,10,11]:[-1,0,1,2]).includes(i))return null
  if(hurt!=null&&hurt!==5){
   if(!hitBytes||i!==-1||b!==22||!Number.isInteger(hurt)||hurt<0||hurt>4)return null
   if(key!=='h'+hurt){
    const [start,count,len,w,t,x,y]=pins[k][2][hurt]
    if(w+4>h.size[0]||t+4>h.size[1])return null
    const spans=inflate(hitBytes.subarray(start,start+count))
    if(spans.length!==len)return null
    cell=compose({size:h.size,offsets:[0],cells:[[2,2,w,t,x,y]]},spans,resource,0,-1)
    tex.source.update();tex.frame.set(...cell.slice(0,4));tex.orig.set(0,0,w,t);tex.updateUvs();tex.update();key='h'+hurt
   }
  }else if(key!==b+27*i){
   cell=compose(h,raw,resource,b,i)
   tex.source.update();tex.frame.set(...cell.slice(0,4));tex.orig.set(0,0,cell[2],cell[3]);tex.updateUvs();tex.update();key=b+27*i
  }
  return {tex,cell,reg:h.movingAttachments[i]}
 }}
}

const eastPitch=[0,-28,-18,-46]
function nearestEast(ang){
 let pick=0,score=Math.cos(Math.PI/16)
 for(let i=0;i<eastPitch.length;i++){
  const dot=Math.cos(ang-eastPitch[i]*Math.PI/180)
  if(dot>=score){score=dot;pick=i}
 }
 return pick
}
function pinePort(report){
const shots=new WeakMap()
function recordShot(S,a,time,angle){
 if(!a||!a.fromGrip||a._shotTs!==time||!ki?.receipt||S.rpg?.activeSlot!=='ranged'||S.rpg.rangedWeapon?.type!=='bow'||!Number.isFinite(angle))return
 shots.set(S,{a,time,angle,start:S._bowShotAt,owner:ki.receipt,gid:S.rpg.rangedWeapon.gid,bodyRef:S.player})
}
function recordRelease(S,a){
 const v=shots.get(S)
 if(v&&a===v.a&&!v.release&&Number.isFinite(a._pathX)&&Number.isFinite(a._pathY)&&Number.isFinite(a.ang))v.release={x:a._pathX,y:a._pathY,ang:a.ang,px:S.player.x,py:S.player.y}
}
function shotFor(S,token){
 const v=shots.get(S)
 if(!v||v.start!==S._bowShotAt||v.bodyRef!==S.player||token!==v.owner||S.rpg.rangedWeapon?.gid!==v.gid)return null
 return v
}
 let lease,l,previous
 const heldSprites=new WeakMap(),ki={}
 function clear(){
  l?.destroy();l=null;lease=previous=ki.receipt=null
 }
 function event(kind,S,a,t,arg,sp){
  if(!lease||S!==lease.S||S.player!==lease.player)return
  if(kind==='shot')recordShot(S,a,t,arg)
  if(kind==='launch')recordRelease(S,a)
  if(kind==='held')heldSprites.set(S,{a,sp,fx:arg,time:t})
 }
 function select(c,admit,G,H,q){
 const {S:I,display:D}=c,F=I.player
 if(!lease||lease.S!==I||lease.player!==F||lease.epoch!==c.epoch||lease.socket!==c.socket||
    lease.display!==D||lease.renderer!==c.renderer||!admit.refs.every((v,i)=>v===lease.refs[i])){
  clear();lease={...c,player:F,refs:admit.refs};ki.receipt={}
 }
 const h=ki.receipt,emit=(reason)=>{report("stock",reason);return null}
 const shot=!!I._bowShowing,foot=I._standInFootY,body=D?._spriteBody
 const hold=shot&&I._bowHoldFrame!=null&&I._bowHoldFrame>=0
 const epoch=shot&&!hold?shotFor(I,h):null
 if((hold&&![0,1].includes(I._bowHoldFrame))||(shot&&!hold&&!epoch))return null
 // The stock arrow tracks aim up to the release tick. After that only use its path stamp.
 // Idle between repeated shots: the stick has already settled, even when
 // body yaw is still catching up. Keep the current aimed page through that gap.
 const last=!shot&&shotFor(I,h)
 const aimed=last&&l?.k===heading(last.angle)&&Number.isFinite(I._aimAngle)&&heading(I._aimAngle)===l.k&&D?._animPose==="stand"&&G-last.start>=0&&G-last.start<=700
 const ang=shot?(hold?I._bfPose?.ang:epoch.release?.ang??epoch.a.ang??epoch.angle):aimed?last.angle:(I._facingAngle??I._aimAngle)
 const stride=q?.S===I&&q.display===D&&q.now===G?q:null
 const rx=!shot&&reaction77(I,D,G)
 const carry=rx||motion(I,D,G,stride,previous?.jump77&&!I._jump?{...previous,start:G-134}:previous,shot)
 previous=carry
 if(I._bashDash||I._bashPose||I._shieldUp||I._specialAttack||(!rx?.jump77&&D._jogAir)||(!shot&&I.isSwinging))return null
 if(!shot&&!carry)return null
 // Only the pinned East socket has pitch alternates. Compare the actual
 // visible arrow before release, then the immutable launch stamp.
 const xGrip=epoch?.release?epoch.release.x-epoch.release.px:epoch?.a._ox
 const pitch=Number.isFinite(xGrip)&&Math.abs(xGrip-44.43472265625)<=4?nearestEast(ang):0
 const assist=pitch!==0,offset=3*pitch
 const k=shot?assist?0:heading(ang):aimed?l.k:carry.heading,age=shot?G-(epoch?.a._bornTs??I._bowShotAt):0
 const i=!shot?-1:hold?I._bowHoldFrame:epoch.release||epoch.a._released?2:age>=55?1:0
 const moving=shot?I._bowJogLegs:D?._animPose==="jog"&&Math.hypot(F.vx,F.vy)>0
 const cycle=shot?(jogCycleMs("jog",resolveDirection(I._bowDir)?.dir,true)||700)*2:q?.cycle
 const rev=shot?F.vx*Math.cos(ang)+F.vy*Math.sin(ang)<0:q?.back
 let j=moving?Math.floor((shot?G:q?.clock)/cycle*22)%22:22
 if(moving&&rev)j=21-j
 if(!shot)j=carry.index

 if(!D.visible||!(I.rpg.hp>0)||k<0||!Number.isFinite(ang)||!Number.isFinite(foot)||!D?.visible||!body||body.parent!==D||D.scale.x<=0||D.scale.y<=0||(!rx?.jump77&&(I._jump||D._jumpLift))||I._ride?.on||I._dodgeRoll||D._swimK||D._fullsetOn||I._zoneLoading||I._blockPose||I._shieldUp||I._specialAttack||I._swordSwinging||I._dying||H?._selfCorpse||I._firemaking||I._extraction||I._farmWork||I._climb?.on||!(shot?H?.bowSprite?.visible:body.visible&&(rx||['stand','jog'].includes(D._animPose))))return null
 // Launch precedes display update. Record the world origin and actor together,
 // then project their difference using the current display's own foot offset.
 // Never mix last draw's absolute foot Y with this tick's player Y.
 const launchDY=epoch?.release ? epoch.release.y-epoch.release.py-(foot-F.y) : null
 if(epoch){
  // An assisted shot can pivot at the old stock grip. Test the actual socket
  // before throwing away a warm page for an impossible angle.
  const r=epoch.release,dx=r?r.x-r.px:epoch.a._ox,dy=r?launchDY:epoch.a._oy+F.y-foot
  const grip=[[44.43472153649275,-73.68289305332014],[28.123240869721407,-71.99550010896616],[28.123243448318945,-71.99549454409654],[6.749581491462358,-71.99550438858765],[6.749581330095739,-71.9955079535213],[-28.1232403876277,-71.99550150302248],[-28.123240312116916,-71.99550729485861],[-44.43472145853845,-73.68289406152839],[-44.43472225643809,-73.68289301370984],[-32.62296227039991,-80.43247287307481],[-32.62296140846069,-80.43247234160492],[-32.622961655742834,-80.43247764021763],[23.061058625895956,-84.93219335669177],[32.62296076331624,-80.43247267537905],[32.62296034895817,-80.43247362679317],[32.6229600958174,-80.43247207047061]][k]
  if(!grip||!Number.isFinite(dx+dy)||Math.hypot(dx-grip[0],dy-grip[1])>4){return emit('socket')}
 }
 if(l?.k!==k){const tr=l?.transport;l?.destroy(true);l=openPage(c.renderer,k,h,tr,report)}
 if(!shot){
  const next=I._aiming&&Number.isFinite(I._aimAngle)?heading(I._aimAngle):null
  if(next!=null&&next!==k)l.transport.prefetch(next)
  else l.transport.drop()
 }
 const view=l.get(h,j,offset+i,rx?.hit77)
 if(!view)return emit('pine-page')
 const {tex,cell,reg}=view
 const held=heldSprites.get(I)
 let saved=null,seat,restore
 if(i>=0&&i<2&&held?.time===G&&held.a!==epoch?.a)return null
 if(epoch?.release){
  const originError=Math.hypot(epoch.release.x-epoch.release.px-reg.grip[0],launchDY-reg.grip[1])
  if(!Number.isFinite(originError)||originError>4){return emit('origin')}
 }
  // A stock cold or just-turned nock can have the previous grip. Adjust only
  // the actual held sprite for this draw. Never modify the projectile model.
  if(i>=0&&i<2&&held?.time===G&&held.fx===H&&held.a._released===false&&held.a.fromGrip&&held.a.dist===2&&held.sp?.visible&&held.sp.parent===H.projectileLayer){
   const sp=held.sp,align=epoch.a.ang,along=8*.41015625-.457*52.5
   const hx=D.x+reg.nock[0]-along*Math.cos(align),hy=foot+reg.nock[1]-along*Math.sin(align)
   if(!aligned(reg,assist?eastPitch[pitch]/22.5:k,align,Math.hypot(hx-sp.x,hy-sp.y))){
    return emit('stock-grip')
   }
   saved=[sp.x,sp.y,sp.rotation]
   seat=()=>{sp.rotation=align;sp.position.set(hx,hy)}
   restore=()=>{sp.position.set(saved[0],saved[1]);sp.rotation=saved[2]}
  }
  return {pine:true,reaction:rx,texture:tex,cell:[...cell,i<0?j:57+i+offset],stamp:epoch?.time??G,seat:rx?.jump77?sprite=>bind77(sprite,D,foot,true):seat,restore}
 }
 return {select,clear,event}
}
return pinePort
}