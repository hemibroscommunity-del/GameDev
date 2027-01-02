// v2.3.7535. Exercise the same cropped-pose reader used by the normal local hero.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {openCells,bowCell,staffCell,sector} from '../../src/rendering/bronze/figurePage.mjs'
import {launch} from '../../src/rendering/bronze/pine/cast.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=JSON.parse(read('src/data/bronze/figure.json'))
const roles={plate:27,'bow-base':47,'bow-plate':47,'staff-base':39,'staff-plate':39}
let count=0,total=0,peak=0
for(const [name,n] of Object.entries(roles)){
  const pages=manifest[name]
  assert.equal(pages.length,n===27?16:8)
  const points=manifest[name.split('-')[0]]
  for(const [i,[hash,size,raw]] of pages.entries()){
    const k=n===27?i:i*2
    const zip=read('public/bank/hero/'+name+'-'+k+'-'+hash.slice(0,12)+'.z')
    assert.equal(zip.length,size)
    assert.equal(sha(zip),hash)
    const bytes=inflateSync(zip)
    assert.equal(bytes.length,raw)
    const {width,height,present}=openCells(bytes,n)
    const rgba=new Uint8Array(width*height*4)
    total+=size
    peak=Math.max(peak,raw+rgba.length)
    assert(size<=1048576 && peak<=1700000)
    for(let j=0;j<n;j++){
      const [x,y,w,h,ax,ay,id]=present(j,rgba)
      assert.equal(id,j)
      assert(x+w<=width&&y+h<=height&&Number.isFinite(ax+ay))
      if(n!==27)assert(points[i][j].flat().length===4&&points[i][j].flat().every(Number.isFinite))
      let opaque=0
      for(let p=3;p<rgba.length;p+=4)if(rgba[p]){
        opaque++
        assert(rgba[p-1]<=rgba[p]&&rgba[p-2]<=rgba[p]&&rgba[p-3]<=rgba[p])
      }
      assert(opaque>1400)
      count++
    }
    assert.throws(()=>openCells(bytes.subarray(1),n))
  }
}
assert.equal(count,1808)
for(let k=0;k<16;k+=2)assert.equal(sector(k*Math.PI/8),k)
assert.deepEqual([0,109,110,359,360].map(t=>bowCell(t)),[22,32,33,46,null])
assert.equal(bowCell(null,1),32)
assert.deepEqual([0,339,340].map(t=>staffCell(t)),[34,38,null])
assert.equal(staffCell(489,null,true),38)
assert.equal(staffCell(490,null,true),null)
assert.equal(staffCell(null,1),33)
// v2.3.7536. Replay the first quick bolt against each registered socket.
// Stationary base and bronze foot offsets measured relative to player origin.
for(const y of [53.31317,52.86005]){
  const foot={x:-.20264,y}
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4
    const points=manifest.staff[i][staffCell(0)]
    assert(launch({points},foot,29*Math.cos(angle),29*Math.sin(angle),angle),
      'Pine release misses heading '+i*2+' at foot y '+y)
  }
}
console.log({count,total,peak})
