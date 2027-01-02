import {diagnostics} from '../../../data/bronze/diagnostics.mjs'
// Normal137 shares one unsquashed world transform between actor and FX.
// The source pose itself already contains 35-degree foreshortening.
import {reaction77,hitSource,bind77} from './reed178.mjs'
import {lockedRelease,castClock,gather,launch,settleHeading,spans,flightDepth} from './cast.mjs'
import {present} from './presenter.mjs'

export function staff({inspect,resource,report,open,motion,staffGatherNow,STAFF_FEEL,manualFreeSwing,manualOn,tapLockOn,twoButtonsLive}){
function controls(){
  if(manualFreeSwing())return 3
  return !manualOn()&&!tapLockOn()&&!twoButtonsLive()?4:null
}

  let loadedMode,bank,opening,clock,view,current,previous,prior,pending,revision=0
  const hits=hitSource()
  function reset(){
    hits.clear()
    revision++
    bank?.retire()
    opening=bank=clock=current=previous=prior=pending=null
    const old=view
    view=null
    old?.destroy()
  }
  function reject(){
    current=null
    clock?.stop()
  }
  function ensure(){
    if((opening||bank)&&loadedMode!==controls())reset()
    if(opening||bank)return
    const id=revision
    loadedMode=controls()
    opening=open().then(async b=>{
      if(id!==revision)return b.retire()
      if(loadedMode===3)await b.enableCharge()
      if(id!==revision)return b.retire()
      bank=b
      clock=castClock(b.manifest)
    }).catch(()=>{if(id===revision)report('stock',diagnostics.staffUnavailable)})
  }
  function fire(s,shot){
    reject()
    const rc=inspect(s)
    if(!rc)return
    ensure()
    clock?.begin(s,rc,s.arrows.at(-1),shot,controls())
  }
  // The existing staffFeelFx drawer applies this horizontal recoil after bolt().
  // Use its destination for the socket. The host pins vertical placement to foot Y.
  function drawnX(s,d,now){
    const prior=d._stfRec
    const x=prior&&d.x===prior.xw?prior.x0:d.x
    const rc=s._stf?.recoil
    if(!rc||d._jfx||!d.visible)return x
    const time=(now-rc.at)/STAFF_FEEL.RECOIL_MS
    if(!(time>=0&&time<1))return x
    const u=(time-.25)/.75
    const k=time<.25?time/.25:1-u*u*(3-2*u)
    return x-Math.cos(rc.ang)*(rc.px*Math.max(0,Math.min(1,k)))
  }
  function prepare(s,d,t,stride){
    const last=previous
    previous=current=null
    const rc=inspect(s)
    if(!rc||!controls()){if(opening)reset();return}
    ensure()
    if(!clock)return
    if(s._specialAttack||s._stf?.fire||s._zoneLoading||s.isSwinging||s._swordSwinging)return reject()
    const a=clock.current()
    if(a&&t-a.at>=bank.manifest.modes[a.h][3])clock.stop()
    const entry=clock.current()
    const g=staffGatherNow(s,t)
    const rx=!g&&!entry&&!(s._staffCastAt&&t-s._staffCastAt<(s._staffCastBig===s._staffCastAt?490:340))&&reaction77(s,d,t)
    if(!rx&&d._animPose==='hit'){
      if(!prior||prior.bodyRef!==s.player||prior.display!==d||prior.pose!=='jog'||
         !(Math.hypot(s.player.vx,s.player.vy)>0)||t<prior.start||s.rpg.hp<=0||s._dying||
         s._dodgeRoll||s._jump||s._ride?.on||s._climb?.on||s._blockPose||s._shieldUp||
         s._bashDash||s._extraction||s._farmWork||s._firemaking||d._jumpLift||d._jogAir)prior=null
      return reject()
    }
    if(!entry&&s._staffCastAt&&t-s._staffCastAt<(s._staffCastBig===s._staffCastAt?490:340))return
    const raw=rx||motion(s,d,t,stride,prior?.jump77&&!s._jump?{...prior,start:t-134}:prior,true)
    prior=raw&&{...raw,bodyRef:s.player,display:d}
    const p=settleHeading(raw,last,entry,s,t)
    if(!p)return reject()
    const j=p.index
    const release=lockedRelease(entry)
    if(entry&&!entry.launch)entry.visual=release
    const k=release!=null?(Math.round(release*8/Math.PI)+16)%16:entry&&p.pose==='stand'&&!p.settling?(Math.round(entry.ang*8/Math.PI)+16)%16:p.heading
    const hit=rx?.hit77
    const page=j===22&&!entry&&!g?hits.select(k):null
    if(page&&!rx)bank.warmGait(k)
    if(!page)hits.clear()
    if(!bank.ready(k,j)){
      const key=k+'/'+(j<22)+'/'+bank.manifest.files[k].poses[j][1]
      if(!entry&&!g&&j===22&&s._staffCastAt&&pending?.key.startsWith(((Math.round(s._staffCastAng*8/Math.PI)+16)%16)+'/true/'))return
      if(key!==pending?.key){
        const job=pending={key}
        bank.prepare(k,j).catch(()=>report('stock',diagnostics.staffStream)).finally(()=>{if(job===pending)pending=null})
      }
      return reject()
    }
    const r=g?gather(bank.manifest,s,g,manualFreeSwing()):entry?clock.sample(s,rc,k,t):0
    if(r==null||g&&entry)return reject()
    const tile=hit!=null&&hit!==5?page?.read?.(hit):bank.compose(k,j,r)
    if(!tile)return reject()
    current={rx,s,d,t,x:drawnX(s,d,t),rc,k,j,r,entry,pose:p.pose,gather:!!g,owner:s.myId,epoch:rc.proof.epoch,
      tile,glows:[]}
  }
  function first(s,b,x,y){
    const q=current
    if(!q||q.s!==s||!q.entry||q.entry.b!==b||q.entry.launch||b._fxSeen!=null)return
    if(q.entry.visual!=null&&q.entry.visual!==lockedRelease(q.entry))return
    const pt=launch(q.tile,{x:q.x,y:s._standInFootY},x,y,q.entry.visual??q.entry.ang)
    if(!pt)return reject()
    return q.entry.launch=pt
  }
  function tip(s){
    if(!current||current.rx||current.s!==s)return
    const [x,y]=current.tile.points[1]
    return {x:current.x+x,y:s._standInFootY+y}
  }
  function glow(sp,x,y){
    if(!current||current.rx)return
    const pt=tip(current.s),b=current.entry?.b
    if(pt.x===x&&pt.y===y||b&&x===b._fxPx&&y===b._fxPy)current.glows.push(sp)
  }
  function select(s,d,t){
    const q=current
    current=null
    if(!q||q.s!==s||q.d!==d||q.t!==t||q.entry&&!q.entry.launch)return null
    const rc=inspect(s)
    if(!rc||q.epoch!==rc.proof.epoch||rc.refs.some((v,i)=>v!==q.rc.refs[i]))return null
    view??=resource()
    const frame=present(view,q.tile)
    if(!frame)return null
    return {texture:frame.texture,cell:[...frame.cell,q.j],stamp:q.entry?.stamp??t,
      pine:[q.k,q.j,q.r],reaction:q.rx,seat:q.rx?.jump77?sprite=>bind77(sprite,d,s._standInFootY,true):undefined,mask:q.rx?undefined:()=>clip(q,view),commit(){previous=q}}
  }
  return {reset,fire,prepare,first,tip,glow,select,drawnX,echo(msg){
    if(clock?.current()&&!clock.echo(msg)&&!clock.current())reject()
  }}
}
function clip(q,view){
  const {entry,tile,d,s}=q,b=entry?.b,foot=s._standInFootY,undo=[]
  function restore(){
    for(const [sprite,mask] of undo){
      // Pixi 8 setMask ignores a null mask. Detach this lease's effect
      // before the reusable Graphics can be retired or bound elsewhere.
      if(!sprite.destroyed && sprite.mask===mask){
        sprite.mask=null
        sprite.setMask({mask:null,inverse:false})
      }
      if(mask.parent===d)mask.removeFromParent()
    }
    undo.length=0
  }
  function bind(sprite,z){
    if(!sprite?.visible||sprite.mask||!sprite.parent||!Number.isFinite(z))return
    const mask=view.mask(undo.length)
    mask.clear()
    let pixels=0
    spans(tile,z,(y,l,h)=>{mask.rect(l,y,h-l,1);pixels+=h-l})
    if(!pixels)return
    mask.fill(0xffffff)
    mask.scale.set(1/d.scale.x,1/d.scale.y)
    mask.position.set(0,(foot-d.y)/d.scale.y)
    d.addChild(mask)
    undo.push([sprite,mask])
    sprite.setMask({mask,inverse:true})
  }
  try{
    const z=b&&entry.launch?flightDepth(entry.launch.z,b._fxPy-foot):null
    if(b?._boltSprite&&b._boltSprite.y===b._fxPy)bind(b._boltSprite,z)
    for(const sp of q.glows)bind(sp,b&&sp.x===b._fxPx&&sp.y===b._fxPy?z:tile.points[1][2])
    return restore
  }catch(e){restore();throw e}
}