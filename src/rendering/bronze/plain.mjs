import {motion} from './motion.mjs'
import {readBytes} from './read.mjs'

import manifest from '../../data/bronze/plain188.json' with {type:'json'}
// Heading order starts at east and proceeds clockwise in screen coordinates.
export const plainLook='default/default/default/default/default/none/none/none/none/none/none/none/none/tshirt/none/none/none'
const source={...manifest,headings:manifest.headings.map(({k,carry,pages})=>{
  const page=pages[0],portrait=manifest.portraits.find(p=>p.k===k)
  return {...page,k,size:[page.w,page.h],cells:carry,
    portrait:portrait&&{...portrait,size:[portrait.w,portrait.h]}}
})}
// v2.3.7530: the default unarmed look uses the same origin fence as its host.
const enabled=import.meta.env?.VITE_FIRST_LAND==='1'
  ? globalThis.location?.origin==='https://brotown.net'
  : import.meta.env?.VITE_PLAIN_LOCAL==='1' && ['localhost','127.0.0.1'].includes(globalThis.location?.hostname)
export const plainSource=enabled && validSource(source) ? source : null

export function validSource(s) {
  return s?.actor==='B16-C5-L1' && s.weapon===null && !s.gear.length && s.camera===35 && s.look===plainLook && s.headings?.length===16 && s.headings.every((h,k)=>{
    const [w,t]=h.size
    return h.k===k && /^[a-f0-9]{64}$/.test(h.sha) && Number.isInteger(h.bytes) &&
      h.bytes>0 && h.bytes<=1048576 && Number.isInteger(w)&&Number.isInteger(t)&&
      w>0&&t>0&&w*t*4<=1700000 && h.cells.length===27 &&
      h.cells.every(([x,y,a,b,ax,ay,i],n)=>i===n && [x,y,a,b].every(Number.isInteger) &&
        x>=0&&y>=0&&a>0&&b>0&&x+a<=w&&y+b<=t&&Number.isFinite(ax)&&Number.isFinite(ay))
  })
}

export async function bitmap(h,signal){
  const data=await readBytes('/bank/plain188/'+h.file,signal)
  if(data.byteLength!==h.bytes)throw Error('plain length')
  const digest=await crypto.subtle.digest('SHA-256',data)
  if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==h.sha)throw Error('plain pin')
  signal.throwIfAborted()
  const b=await createImageBitmap(new Blob([data],{type:'image/webp'}))
  if(signal.aborted||b.width!==h.size[0]||b.height!==h.size[1]){
    b.close()
    throw Error('plain registration')
  }
  return b
}

// The normal host supplies the sprite, feet, shadow and restore pass.
// Only the next real frame may promote a completed decode to GPU ownership.
export function plainOwner(bank,upload,decode=bitmap){
  let page,pending,previous,failed
  function retire(keepSpawn=false){
    // A reconnect while loading can discard the room many times. The still
    // unclaimed public image has no socket, player data, texture or lease.
    if(keepSpawn && !page && pending?.spawn){previous=failed=null;return}
    const old=page
    pending?.abort.abort()
    pending?.image?.close()
    page=pending=previous=failed=null
    try { old?.resource.destroy() } finally { old?.image.close() }
  }
  // A room can identify the starter before the first world draw. Decode
  // the normal south spawn once. Only select() can consume this page.
  function prepare(h,spawn=false){
    if(!pending && h!==failed){
      const q=pending={h,spawn,abort:new AbortController()}
      decode(h,q.abort.signal).then(image=>{
        if(pending!==q)image.close()
        else q.image=image
      }).catch(()=>{if(pending===q){failed=q.spawn?null:h;pending=null}})
    }
  }
  function select(c,d,now,stride){
    if(!c?.live||d!==c.display||c.S._zoneLoading){retire();return null}
    if(c.S._specialAttack||c.S._bowShowing)return null
    previous=motion(c.S,d,now,stride,previous)
    if(!previous)return null
    const h=bank.headings[previous.heading]
    if(pending)pending.spawn=false
    if(pending && pending.h!==h){
      pending.abort.abort()
      pending.image?.close()
      pending=null
    }
    if(page?.h!==h){
      prepare(h)
      if(!pending?.image)return null
      const image=pending.image,old=page
      pending=page=null
      try {
        try { old?.resource.destroy() } finally { old?.image.close() }
        page={h,image,resource:upload(image,c.renderer,h.sha)}
      } catch { image.close();failed=h;return null }
    }
    const texture=page.resource.texture
    if(texture.destroyed||!texture.source||texture.source.destroyed){retire();return null}
    return {texture,cell:h.cells[previous.index],stamp:now,portraitPage:page}
  }
  return {retire,select,prepare(){if(!page)prepare(bank.headings[4],true)}}
}

// Creator placement must be registered by the producer in the existing square
// portrait space. Never mirror a heading or guess a pivot from another build.
const directions=['east','southeast','south','southwest','west','northwest','north','northeast']
export function portraitHeading(sel,bank=plainSource){
  if(!bank||!sel.plainAllowed?.()||sel.buildHeight!=='average'||sel.buildFrame!=='medium'||
     ![sel.skinSel,sel.pantsSel,sel.shoesSel,sel.eyeColor,sel.shirtColorSel,sel.hairColorSel,
       sel.hatColorSel,sel.eyewearColor,sel.beardColorSel].every(x=>x==='default')||
     ![sel.shirtSel,sel.eyeStyleSel,sel.eyewearSel,sel.headwearSel,sel.hairSel,
       sel.facialHairSel,sel.speciesSel].every(x=>x==='none'))return null
  return bank.headings[directions.indexOf(sel.previewDir)*2]??null
}

export async function plainPortrait(sel,off,signal){
  const h=portraitHeading(sel)
  if(!h)return false
  return drawPlain(h,off,signal,()=>portraitHeading(sel)===h)
}

export async function drawPlain(h,off,signal,valid){
  const p=h.portrait
  // An optional sharp, preframed full figure takes precedence over game cell 22.
  const cell=h.cells[22]
  const [ax,ay]=p?p.pixelPivot:cell.slice(4,6)
  const w=p?p.w:cell[2],height=p?p.h:cell[3]
  // The original creator frames an average build at 82% height.
  // Align the pivot horizontally and register the boot baseline at FIG_BOT.
  const scale=.82/height
  const footY=.977-(height-ay)*scale
  const rect=[.4975-ax*scale,footY-ay*scale,w*scale,height*scale]
  if(rect?.length!==4||!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0)return false
  const image=await bitmap(p||h,signal)
  try {
    if(signal.aborted||!valid())return false
    const S=off.width
    const crop=p?[0,0,image.width,image.height]:h.cells[22].slice(0,4)
    const ctx=off.getContext('2d')
    ctx.clearRect(0,0,S,S)
    ctx.drawImage(image,...crop,...rect.map(v=>v*S))
    if(import.meta.env.VITE_BRONZE_TRACE==='1')globalThis.__portrait199={k:h.k,sha:(p||h).sha,rect}
    return true
  } finally { image.close() }
}

// v2.3.7534. A menu portrait is never an equipment receipt. A different
// saved face gets the existing letter tile, not another player's artwork.
export function plainRecord(look){
  if(!look||typeof look!=='object'||Array.isArray(look))return false
  return ['hw','fh','hr','ew','sc','es','st'].every(k=>(look[k]??'none')==='none')&&
    ['sk','hc','htc','fhc','ewc','stc','pt','sh','ec'].every(k=>(look[k]??'default')==='default')&&
    !['th','tt','sa','sb','pa','pb','ta','tf','tm','tb','tr','sp','pp','fp'].some(k=>look[k])&&
    (look.hg??'average')==='average'&&(look.fr??'medium')==='medium'
}

export async function savedFace(signal){
  const p=plainSource?.headings[4]?.portrait
  if(!p||p.w!==336||p.h!==910)return null
  const image=await bitmap(p,signal)
  const cv=document.createElement('canvas')
  try{
    if(signal.aborted)return null
    cv.width=cv.height=144
    cv.getContext('2d').drawImage(image,96,0,144,144,0,0,144,144)
    return cv.toDataURL()
  }finally{image.close();cv.width=cv.height=0}
}
