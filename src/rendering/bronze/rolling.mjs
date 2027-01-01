import {banks} from './flowData.mjs'
import {swordHeading,swordTurn,direction} from '../combatPose.js'
export function phase(S,d,now,stride,pose){
 if(!S._swordSwinging||!S.isSwinging||S._swingBcastPending||!Number.isFinite(S._swingAng)||
    !Number.isFinite(now)||!Number.isFinite(S.swingTimer)||now<S.swingTimer||now>=S.swingTimer+300||
    !pose||pose.pose!==d?._animPose)return null
 const {vx,vy}=S.player,a=swordHeading(S)
 const k=(Math.round(a*8/Math.PI)%16+16)%16,j=pose.index
 if(!Number.isFinite(vx)||!Number.isFinite(vy)||k!==pose.heading||direction(a)!==S._renderFacing||
    !Number.isInteger(j)||j<0||j>26)return null
 if(pose.pose==='jog'){
  if(!S._swordJogLegs||Math.hypot(vx,vy)===0||stride?.S!==S||stride.display!==d||stride.now!==now||
     !Number.isFinite(stride.clock)||stride.clock<0||!Number.isFinite(stride.cycle)||stride.cycle<=0)return null
  if(S._facingSrc==='aim'){
   const raw=Math.floor(stride.clock/stride.cycle*22)%22
   const back=vx*Math.cos(S._aimAngle)+vy*Math.sin(S._aimAngle)<0
   if(!Number.isFinite(S._aimAngle)||back!==stride.back||j!==(back?21-raw:raw))return null
  }
 }else if(pose.pose!=='stand'||vx!==0||vy!==0||S._swordJogLegs)return null
 return {k,j,turn:swordTurn(a,true),stamp:S.swingTimer}
}
export function bound(h){return h&&banks[h.k]===h?h.layers:null}
export function pair(h,p,i){
 const layers=bound(h)
 if(!layers||p?.k!==h.k||!Number.isInteger(i)||i<0||i>=16||!Number.isInteger(p.j)||p.j<0||p.j>=27)return null
 const v=layers.variants.findIndex(r=>r.turn===p.turn)
 if(v<0)return null
 // Preserve captured turn, action identity and live gait. All limbs belong to C.
 if(layers.drive)return {j:p.j,i,v,turn:p.turn,drive:27+i,cell:h.cells[27+i]}
 const j=p.j,n=27+16*v+i,[sx,sy]=layers.variants[v].seat[j][i]
 const [,,u,l,w,t]=layers.rows[j],[,,U,L,W,T]=layers.rows[n]
 const dx=Math.round(u-U)+sx,dy=Math.round(l-L)+sy
 const x=2-Math.min(0,dx),y=2-Math.min(0,dy)
 const cell=[2,2,x-2+Math.max(w,dx+W),y-2+Math.max(t,dy+T),u+x-2,l+y-2,i]
 if(cell[2]+4>h.size[0]||cell[3]+4>h.size[1])return null
 return {j,i,v,turn:p.turn,n,x,y,dx,dy,cell,key:43+(v*16+i)*27+j}
}
// A single scanline is shared across both crops. Kind 1 references the old Flow
// prefix at the same logical coordinate, before applying the upper seat.
export function drawPart(h,b,n,visit,line){
 const [offset,ref,u,v,w,t]=h.layers.rows[n]
 const [,,rw,rh,U,V]=h.cells[ref],dx=Math.round(u-U),dy=Math.round(v-V)
 let ptr=offset,rp=h.offsets[ref],r=0
 for(let y=0;y<t;y++){
  line.fill(0)
  const ry=y-dy
  while(r<=ry&&r<rh){
   for(let count=b[rp++];count>0;count--){
    const start=b[rp++]+dx,len=b[rp++]
    if(r===ry){
     const lo=Math.max(0,start),hi=Math.min(w,start+len)
     if(hi>lo)line.set(b.subarray(rp+4*(lo-start),rp+4*(hi-start)),4*lo)
    }
    rp+=4*len
   }
   r++
  }
  let p=0
  for(let count=b[ptr++];count>0;count--){
   const size=b[ptr++]*4,kind=b[ptr++]
   if(kind===0)line.fill(0,p,p+size)
   else if(kind===2){line.set(b.subarray(ptr,ptr+size),p);ptr+=size}
   else if(kind!==1)throw Error('M64 span')
   p+=size
  }
  if(p!==4*w)throw Error('M64 width')
  visit(y,line,p)
 }
 if(ptr!==(h.layers.rows[n+1]?.[0]??h.decoded))throw Error('M64 interval')
}
export function composite(h,bytes,out,s){
 const [width,height]=h.size
 if(bytes.length!==h.decoded||out.length!==4*width*height)throw Error('M64 owner')
 out.fill(0)
 const scan=new Uint8Array(width*4)
 function apply(n,x,y){
  drawPart(h,bytes,n,(r,line,len)=>{
   let dst=((y+r)*width+x)*4
   for(let p=0;p<len;p+=4,dst+=4){
    const a=line[p+3]
    if(!a)continue
    for(let m=0;m<3;m++)out[dst+m]=Math.round((line[p+m]*a+out[dst+m]*(255-a))/255)
    out[dst+3]=a+Math.round(out[dst+3]*(255-a)/255)
   }
  },scan)
 }
 apply(s.j,s.x,s.y);apply(s.n,s.x+s.dx,s.y+s.dy)
}
