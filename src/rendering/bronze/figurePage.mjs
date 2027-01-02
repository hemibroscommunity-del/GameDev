// v2.3.7535. A heading is a deflated directory of independently cropped poses.
// Only the active crop is expanded into the single premultiplied GPU buffer.
export function openCells(bytes,count) {
  if (!(bytes instanceof Uint8Array) || bytes.length>1000000 || ![27,39,43,47].includes(count)) throw Error('figure page')
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const offset=j=>j===count ? bytes.length : data.getUint32(4*j,true)
  if(offset(0)!==count*4)throw Error('figure directory')
  let width=0,height=0
  const cells=Array.from({length:count},(_,j)=>{
    const start=offset(j),end=offset(j+1)
    const [x,y,w,h]=bytes.subarray(start,start+4)
    if(!w||!h||x+w>288||y+h>288||w>=220||h>=225||end<=start+1028||end>bytes.length)throw Error('figure crop')
    width=Math.max(width,w+4)
    height=Math.max(height,h+4)
    return {start,end,w,h,cell:[2,2,w,h,146-x,146+.83*79*Math.cos(35*Math.PI/180)-y,j]}
  })
  function present(j,out) {
    const {start,end,w,h,cell}=cells[j]
    if(out.length!==width*height*4)throw Error('figure buffer')
    out.fill(0)
    let i=start+1028
    for(let y=0;y<h;y++){
      while(i<end && bytes[i]!==255){
        const x=bytes[i++],len=bytes[i++]
        const right=x+len
        if(!len||right>w||i+len>end)throw Error('figure span')
        let dst=((y+2)*width+x+2)*4
        for(let p=0;p<len;p++){
          const at=start+4+4*bytes[i++]
          out[dst++]=bytes[at];out[dst++]=bytes[at+1]
          out[dst++]=bytes[at+2];out[dst++]=bytes[at+3]
        }
      }
      if(bytes[i++]!==255)throw Error('figure row')
    }
    if(i!==end)throw Error('figure length')
    return cell
  }
  return {width,height,present}
}

// Script samples at original source frames. Do not delay a shot to show a
// missing screen refresh. The last arrow-in-hand pose is 15, the first clear
// pose is 16. The staff first flash is 31. Slots 0..26 share the movement ABI.
const bow=[1,4,7,10,12,14,15,16,17,19,22,26,31,36,42,47,51,55,58,61,64]
const staff=[1,4,9,14,19,22,25,28,31,36,41,46,51]
function sample(list,f) {
  const i=list.findLastIndex(v=>v<=f)
  return i<=0 ? 22 : 26+i
}
export function bowCell(age,draw){
  if(Number.isFinite(draw))return sample(bow,1+14*Math.min(1,Math.max(0,draw)))
  if(!(age>=0&&age<360))return null
  return sample(bow,age<110?1+15*age/110:16+49*(age-110)/250)
}
export function staffCell(age,share,big=false){
  if(Number.isFinite(share))return sample(staff,1+27*Math.min(1,Math.max(0,share)))
  const duration=big?490:340
  return age>=0&&age<duration ? sample(staff,31+21*age/duration) : null
}
export function sector(angle){
  return Number.isFinite(angle)?((Math.round(angle*4/Math.PI)%8+8)%8)*2:null
}
