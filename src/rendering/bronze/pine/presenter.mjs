// Single Flow-style texture borrowed from the actor slot. No Pixi allocation.
// Supply the SAME upload to actor and caster. No stock body draw on success.
// tile.rgba is already premultiplied. The consumer owns a 130x166 RGBA8 buffer.
import {spans,flightDepth} from './cast.mjs'
export function present(resource,tile){
 const {texture,buffer}=resource
 if(texture?.destroyed||texture?.source?.destroyed||buffer?.byteLength!==130*166*4||
    tile.w>126||tile.h>162||tile.rgba.length!==tile.w*tile.h*4)return null
 buffer.fill(0)
 for(let y=0;y<tile.h;y++)buffer.set(tile.rgba.subarray(y*tile.w*4,(y+1)*tile.w*4),4*((y+2)*130+2))
 texture.source.update()
 texture.frame.set(2,2,tile.w,tile.h)
 texture.orig.set(0,0,tile.w,tile.h)
 texture.updateUvs()
 texture.update()
 return {texture,cell:[2,2,tile.w,tile.h,...tile.pivot],points:tile.points}
}
// The caller supplies a local-only synchronous inverse clip sink. No later
// masks or unrelated draw may see this clip. y is projected logical y from foot.
export function effect(tile,sink,draw,flight=null){
 if(!sink?.begin||!tile)return false
 const z=flight?flightDepth(flight.z,flight.y):tile.points[1][2]
 if(!Number.isFinite(z))return false
 const region=sink.begin()
 if(!region)return false
 try{
  spans(tile,z,(y,l,h)=>region.line(y,l,h))
  if(!region.inverse())return false
  draw();return true
 }finally{region.close()}
}
