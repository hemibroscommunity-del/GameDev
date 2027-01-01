import {bound} from './rolling.mjs'
// Immutable, SHA-checked row spans. Keep only the currently selected frame in a single dynamic texture.
export function extract(h,data,n,out,premultiply=true){
 const [width,height]=h.size,c=h.cells[n]
 if(!c||out.length!==width*height*4||data.length!==h.decoded)throw Error('flow bank')
 const [x,y,w,t]=c
 let p=h.offsets[n]
 out.fill(0)
 for(let row=0;row<t;row++){
  const count=data[p++]
  for(let r=0;r<count;r++){
   const start=data[p++],length=data[p++],end=p+4*length
   if(start+length>w||end>data.length)throw Error('flow row')
   let dst=((row+y)*width+x+start)*4
   if(!premultiply){out.set(data.subarray(p,end),dst);p=end;continue}
   while(p<end){
    const alpha=data[p+3]
    for(let i=0;i<3;i++)out[dst++]=Math.round(data[p++]*alpha/255)
    out[dst++]=data[p++]
   }
  }
 }
 if(!(p<=data.length))throw Error('flow range')
 return c
}

export function register(page,pose,S,d,now,world,current,arm){
 const h=page.flow,n=pose.index
 page.idle=null
 const frame={texture:page.resource.texture,cell:h.cells[n],stamp:now}
 // Register a real submitted gait cell, never substitute idle artwork.
 // swing() still requires the next actual world position to match and BOTH velocities zero.
 const step=pose.pose==='jog'&&n<22&&h.lead.includes(n)&&Math.hypot(S.player.vx,S.player.vy)>0
 const vx=S.player.vx,vy=S.player.vy
 const running=!!bound(h)&&n!==22
 if(!S.isSwinging&&!S._swordSwinging&&(step||running||(pose.pose==='stand'&&
    (n===22||pose.settling&&h.lead.includes(n))&&vx===0&&vy===0))){
  const entry=arm(page,S,world,now,current)
  const commit=()=>{
   if(d._animPose!==pose.pose||S.player.vx!==vx||S.player.vy!==vy)return
   entry.commit()
   if(page.idle){
    page.idle.from=n
    page.idle.movingOnly=!!running&&!step
   }
  }
  return {...frame,commit}
 }
 return frame
}

export function stage(page,f){
 if(!f||!page)return null
 if(f.selection){

  const s=f.selection
  if(s.drive!==undefined){
   if(!page.flow.layers?.drive||s.drive!==27+f.cell[6]||s.cell!==page.flow.cells[s.drive]||!page.resource.present(s.drive))return null
  }else if(!page.resource.present(null,s))return null
  return {...f,cell:f.selection.cell}
 }
 const n=f.cell[6]+(f.elapsed==null?0:27)
 const cell=page.flow.cells[n]
 if(!cell||!page.resource.present(n))return null
 return {...f,cell}
}
