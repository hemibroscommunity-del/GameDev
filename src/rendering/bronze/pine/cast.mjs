// Visual-only. Never writes player, bolt, network or damage. Consume local creation once.
const sin=Math.sin(35*Math.PI/180),cos=Math.cos(35*Math.PI/180)
const slot=a=>((Math.round(a*8/Math.PI)%16)+16)%16
const row=(list,t)=>Number.isFinite(t)&&t>=0?list.findLast(([ms])=>ms>=0&&ms<=t)?.[2]??null:null
export function castClock(m,look='goggles'){
 let active=null
 const stop=()=>{active=null}
 function begin(s,receipt,b,shot,mode){
  stop()
  if(!receipt||receipt.key!==look||receipt.proof.owner!==s.myId||
     s.rpg.activeSlot!=='staff'||!(s.rpg.hp>0)||s._dying||s._specialAttack||!b||
     b!==s.arrows.at(-1)||!b.isStaff||b.ownerId!=null||b.isSpecial||b.retreat||b.big||b._releaseElem||
     b._projElem||b.element||b._fxSeen!=null||!Number.isFinite(b.ang)||b.ang!==s._staffCastAng||
     !Number.isSafeInteger(b._shotTs)||!Number.isSafeInteger(s._staffCastAt)||b._shotTs>s._staffCastAt)return null
  let h=0
  if(mode===4){
   if(shot!=null||b._gs!=null||b.speedPx!=null||s._staffCastBig===s._staffCastAt)return null
  }else if(mode===3&&s._serverCaps?.staffGather&&s._stf?.full===900&&shot?.at===b._shotTs&&
     shot.stage===b._gs&&shot.speedPx===b.speedPx&&Number.isInteger(shot.ga)){
   if(shot.stage===2&&shot.share===1&&shot.ga>=900&&shot.speedPx===3.5&&s._staffCastBig===s._staffCastAt)h=900
   else if(shot.stage===1&&shot.share===600/900&&shot.ga===600&&shot.speedPx===5&&s._staffCastBig!==s._staffCastAt)h=600
   else return null
  }else return null
  return active={stamp:b._shotTs,at:s._staffCastAt,h,ga:shot?.ga,ang:b.ang,quick:mode===4,b,receipt,owner:s.myId,epoch:receipt.proof.epoch,echo:false}
 }
 function echo(msg){
  const a=active,p=msg?.payload
  if(!a||msg?.type!=='player_projectile'||msg.from!==a.owner||p?.ts!==a.stamp)return false
  if(p.id!==a.owner||p.isStaff!==true||p.isSpecial||p.retreat||p.el||p.ang!==a.ang||p.ga!==a.ga||p.speedPx!==a.b.speedPx){stop();return false}
  a.echo=true;return true
 }
 function sample(s,current,k,now){
  const a=active
  if(!a||!current||current.proof.epoch!==a.epoch||current.proof.owner!==a.owner||
    current.refs.some((x,i)=>x!==a.receipt.refs[i])||s.myId!==a.owner||s.rpg.activeSlot!=='staff'||
    !(s.rpg.hp>0)||s._dying||s._specialAttack||s._staffCastAt!==a.at||s._staffCastAng!==a.ang||
    a.b._shotTs!==a.stamp||slot(a.visual??a.ang)!==k||now<a.at){stop();return null}
  return row(m.clocks[a.h],now-a.at)
 }
 return {begin,sample,echo,stop,current:()=>active}
}
export function gather(m,s,sample,manualFree){
 if(!manualFree||!s._stf?.g||s._stf.full!==900||!s._serverCaps?.staffGather||
    !sample||sample.share!==Math.min(1,sample.claim/900))return null
 return row(m.gather,sample.claim)
}
export function launch(tile,foot,x,y,ang){
 const [u,v,d,z]=tile.points[1],dx=foot.x+u-x,dy=foot.y+v-y
 if(!(Math.hypot(dx,dy)<=60&&40-dx*Math.cos(ang)-dy*Math.sin(ang)>0))return null
 return {x:x+dx,y:y+dy,d,z}
}
// Apply only to local effect fragments in this tile, no body, prop or impact.
export function spans(tile,z,visit){
 if(!Number.isFinite(z))return false
 const {wearer,w,h,pivot,depthShiftM}=tile
 for(let y=0;y<h;y++){
  let start=-1
  for(let x=0;x<=w;x++){
   const v=wearer[y*w+x]
   if(x<w&&v!==-32768&&v/1000+depthShiftM>z){if(start<0)start=x}
   else if(start>=0){visit(y-pivot[1],start-pivot[0],x-pivot[0]);start=-1}
  }
 }
 return true
}
export const flightDepth=(z,y)=>(z+cos*y/79)/sin
// Preserve captured upper direction only across the observed dual-lift edge.
// j7 belongs to the same lower/upper set as the preceding submitted jog.
// Never change a walking heading or create a predecessor.
export function settleHeading(p,last,c,s,now){
 if(!p||!c||c.h!==900||now<c.at||now-c.at>=490||s._staffCastAt!==c.at||
    s.player.vx!==0||s.player.vy!==0||p.pose!=='stand'||!p.settling||p.index!==7||
    !last||last.pose!=='jog'||last.r!==6||!last.gather||last.k!==slot(c.ang)||
    last.owner!==c.owner||last.epoch!==c.epoch||s._staffCastAng!==c.ang)return p
 return {...p,heading:last.k}
}

// Keep the creation angle for receipt/echo checks. Only the local quick
// bolt can acquire a lock on its first flight update before FX submission.
export function lockedRelease(a){
 if(!a?.quick)return null
 if(a.launch)return a.visual
 const b=a.b
 if(b._shotTs!==a.stamp||b.ownerId!=null||b._fxSeen!=null||
    b._aimAt==null||![b._renderX,b._renderY,b.ang].every(Number.isFinite))return null
 return b.ang
}
