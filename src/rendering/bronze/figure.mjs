// v2.3.7535. Both outfits use the same active owner. Nothing here writes a game
// entity. A late decode cannot revive a retired slot or a previous connection.
import data from '../../data/bronze/figure.json' with {type:'json'}
import {motion} from './motion.mjs'
import {readBytes} from './read.mjs'
import {inflate} from './pine/inflate.mjs'
import {launch,lockedRelease,castClock} from './pine/cast.mjs'
import {bowCell,staffCell,sector,openCells} from './figurePage.mjs'
import {staffGatherNow} from '../../game/staffFeel.js'
import {swordFrame,swordCarry} from './swordClock.mjs'

async function load(name,k,count,signal) {
  const pages=data[name]
  const [hash,length,raw]=pages[pages.length===16?k:k/2]
  const bytes=await readBytes('/bank/hero/'+name+'-'+k+'-'+hash.slice(0,12)+'.z',signal)
  if(bytes.byteLength!==length)throw Error('figure size')
  const sha=await crypto.subtle.digest('SHA-256',bytes)
  if(Array.from(new Uint8Array(sha),v=>v.toString(16).padStart(2,'0')).join('')!==hash)throw Error('figure pin')
  signal.throwIfAborted()
  const packed=inflate(new Uint8Array(bytes))
  if(packed.length!==raw)throw Error('figure decode')
  const cells=openCells(packed,count)
  return {...cells,hash}
}

export function figureOwner(upload,report,mode,drawnX) {
  let job,current,prior,shot,held
  const clock=castClock(null,'none')
  // v2.3.7539. Keep three recent indexed pose tables for this sword only.
  // They have no texture or RGBA buffer. A reversal can draw immediately.
  const recent=new Map()
  function drop(){
    const old=job
    job=null
    old?.ctl.abort()
    old?.view?.destroy()
  }
  function retire(){
    current=prior=shot=held=null
    recent.clear()
    clock.stop()
    drop()
  }
  function page(name,k,count){
    if(job?.name!==name||job.k!==k){
      const sameSword=job?.name===name&&name.startsWith('sword-')
      if(!sameSword)recent.clear()
      const hit=recent.get(k)
      recent.delete(k)
      if(sameSword&&job.bank){
        if(recent.size>=3)recent.delete(recent.keys().next().value)
        recent.set(job.k,job.bank)
      }
      drop()
      const q=job={name,k,ctl:new AbortController()}
      if(hit){q.bank=hit;return q}
      load(name,k,count,q.ctl.signal).then(bank=>{
        if(job===q)q.bank=bank
      }).catch(e=>{if(job===q){report('figureError',String(e));recent.clear();job=null}})
    }
    return job?.bank?job:null
  }
  function event(kind,s,a,x,y,sp){
    const q=current
    if(kind==='shot'){
      shot=a?.fromGrip&&a._shotTs===x&&Number.isFinite(y)&&a===s.arrows.at(-1)
        ?{s,a,at:s._bowShotAt,weapon:s.rpg.rangedWeapon,angle:y}:null
    }else if(kind==='held')held={s,a,sp}
    else if(kind==='fire')clock.begin(s,{key:'none',proof:{owner:s.myId}},s.arrows.at(-1),a,mode())
    else if(kind==='tip'&&q?.s===s&&(!q.entry||q.entry.launch))return q.tip
    else if(kind==='first'&&q?.s===s&&q.entry?.b===a&&a?._fxSeen==null){
      const pt=launch({points:[null,q.point]},q.foot,x,y,q.angle)
      if(pt)q.entry.launch=pt
      else report('figureMiss',[q.k,q.index,q.tip.x-x,q.tip.y-y])
      return pt
    }
  }
  function prepare(c,name,d,t,stride){
    current=null
    const s=c.S
    if(!c.live||!d||s._zoneLoading||s._specialAttack||s._dying)return
    const isSword=name.startsWith('sword-')
    if(s._swordSwinging&&!isSword)return
    const isStaff=name.startsWith('staff-'),isBow=name.startsWith('bow-')
    const m=prior=motion(s,d,t,stride,prior,isBow||isStaff||isSword)
    if(!m)return
    let index=m.index,angle=m.heading*Math.PI/8,entry
    // v2.3.7539. The remaining melee cooldown uses the actual carry pose.
    // A heading includes the run, entry, ready pose and complete step/cut.
    const cut=isSword&&swordFrame(s,t)
    if(cut)index=cut.index
    else if(isSword&&(s._swordSwinging||s._abilitySwingUntil>t))return
    if(isStaff){
      const g=staffGatherNow(s,t)
      const age=t-s._staffCastAt,big=s._staffCastBig===s._staffCastAt
      if(s._staffCastAt&&age>=0&&age<(big?490:340)){
        entry=clock.current()
        if(!entry||entry.at!==s._staffCastAt||entry.owner!==s.myId)return
        angle=lockedRelease(entry)??entry.ang
        index=staffCell(age,null,big)
      }else if(g){
        angle=s._aimAngle
        index=staffCell(null,g.share)
      }
    }
    if(isBow&&d._registeredBow){
      if(s._bowHoldFrame!=null&&s._bowHoldFrame>=0){
        angle=s._bfPose?.ang
        index=bowCell(null,s._bf?.view?.r??s._bowHoldFrame)
      }else{
        if(shot?.s!==s||shot.at!==s._bowShotAt||shot.weapon!==s.rpg.rangedWeapon)return
        index=bowCell(t-shot.at)
        angle=shot.angle
      }
    }
    const k=isBow||isStaff?sector(angle):isSword?(cut?.k??swordCarry(s,m)):m.heading
    if(k==null||index==null)return
    const owner=page(name,k,isStaff?39:isBow?47:isSword?43:27)
    if(!owner)return
    current={owner,k,index,d,t,s,name,entry,angle,cut}
    if(isStaff){
      const point=data.staff[k/2][index][1]
      const foot={x:drawnX(s,d,t),y:s._standInFootY}
      Object.assign(current,{point,foot,tip:{x:foot.x+point[0],y:foot.y+point[1]}})
    }
  }
  function select(c,name,d,t,stride){
    if(!name.startsWith('staff-'))prepare(c,name,d,t,stride)
    const q=current
    if(!q||q.name!==name||q.s!==c.S||q.t!==t||q.d!==d||q.owner!==job||q.entry&&!q.entry.launch)return null
    const {bank}=job
    job.view??=upload(bank,c.renderer,bank.hash)
    const j=q.index
    const cell=job.view.present(j)
    const arrow=held?.s===q.s && held.a===shot?.a && held.sp
    const mask=()=> {
      if(!arrow?.visible||arrow.destroyed||!q.d._registeredBow||j>32||held.a._released)return
      arrow.visible=false
      return ()=>{if(!arrow.destroyed)arrow.visible=true}
    }
    return {cell,texture:job.view.texture,mask,portraitPage:{name,read:()=>job?.name===name?job.bank:null},
      pine:[q.k,j],elapsed:q.cut?.elapsed,age:q.cut?.age,stamp:q.cut?.stamp??q.entry?.stamp??t}
  }
  return {retire,event,prepare,select,echo:clock.echo}
}
