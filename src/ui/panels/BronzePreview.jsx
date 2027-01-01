import { say } from '@/game/say.js';
import { SAY } from '@/data/say/bronzePreview.js';
import {readBytes} from '../../rendering/bronze/read.mjs'
import React, {useState, useEffect} from 'react'
import tiles from './bronzeTiles.json'

// Wardrobe illustration only. Never supplies gear or a gameplay receipt.
export function bronzePreview(fields, dyes, height, frame) {
  if (height !== 'average' || frame !== 'medium' || dyes.some(x => x !== 'default') ||
      fields.some(x => typeof x !== 'string' || !x || x.includes('/'))) return null
  const id = fields.concat('none','none','tshirt','coppergreaves','copperplate','none')
  const row = tiles[id.join('/')]
  return row ? <Preview key={row[4]} row={row}/> : null
}

function Preview({row}) {
  const [name,w,h,n,sha] = row
  const [open,setOpen] = useState(true)
  const [src,setSrc] = useState('')
  useEffect(() => {
    if (!open) return
    const c = new AbortController()
    let url
    async function load() {
      const buf = await readBytes('/creator130/'+sha+'.webp',c.signal)
      if (buf.byteLength !== n) throw Error()
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buf))
      if (Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('') !== sha) throw Error()
      if (c.signal.aborted) return
      url = URL.createObjectURL(new Blob([buf],{type:'image/webp'}))
      setSrc(url)
    }
    load().catch(()=>{ if (!c.signal.aborted) setOpen(false) })
    return () => { c.abort(); if (url) URL.revokeObjectURL(url) }
  },[open,n,sha])
  function close(){ setSrc(''); setOpen(false) }
  return <>
    {src && <img data-bronze={name} src={src} alt={say(SAY, 'bronzePreview.alt')}
      style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain',background:'#152737',pointerEvents:'none',zIndex:30,visibility:'hidden'}}
      onError={close} onLoad={e=>{
        const i=e.currentTarget
        if(i.naturalWidth!==w||i.naturalHeight!==h) close()
        else i.style.visibility='visible'
      }}/>}
    <button type="button" data-trybronze={name} aria-pressed={open}
      style={{position:'absolute',top:4,right:6,zIndex:31,color:'#ffe4bc',background:'#172633',border:'1px solid #bf9263',borderRadius:8,padding:'4px',fontSize:12}}
      onClick={open?close:()=>setOpen(true)}>{open?say(SAY, 'bronzePreview.close'):say(SAY, 'bronzePreview.open')}</button>
  </>
}
