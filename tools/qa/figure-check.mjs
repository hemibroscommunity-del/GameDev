// v2.3.7535. Exercise the same cropped-pose reader used by the normal local hero.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {openCells,bowCell,staffCell,sector} from '../../src/rendering/bronze/figurePage.mjs'
import {launch} from '../../src/rendering/bronze/pine/cast.mjs'
import {swordFrame,swordCarry} from '../../src/rendering/bronze/swordClock.mjs'
import {startImpact} from '../../src/game/impactFeel.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=JSON.parse(read('src/data/bronze/figure.json'))
const roles={plate:27,'bow-base':47,'bow-plate':47,'staff-base':39,'staff-plate':39,
  'sword-base':43,'sword-plate':43}
let count=0,total=0,peak=0,turnPeak=0
for(const [name,n] of Object.entries(roles)){
  const pages=manifest[name]
  const sword=name.startsWith('sword-')
  assert.equal(pages.length,n===27||sword?16:8)
  const prior=sword?pages.map(p=>p[2]).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0):0
  const points=manifest[name.split('-')[0]]
  for(const [i,[hash,size,raw]] of pages.entries()){
    const k=pages.length===16?i:i*2
    const zip=read('public/bank/hero/'+name+'-'+k+'-'+hash.slice(0,12)+'.z')
    assert.equal(zip.length,size)
    assert.equal(sha(zip),hash)
    const bytes=inflateSync(zip)
    assert.equal(bytes.length,raw)
    const {width,height,present}=openCells(bytes,n)
    const rgba=new Uint8Array(width*height*4)
    total+=size
    peak=Math.max(peak,raw+rgba.length)
    turnPeak=Math.max(turnPeak,prior+raw+rgba.length)
    assert(size<=1048576 && turnPeak<=1700000)
    const cuts=new Set()
    let idle
    for(let j=0;j<n;j++){
      const [x,y,w,h,ax,ay,id]=present(j,rgba)
      assert.equal(id,j)
      assert(x+w<=width&&y+h<=height&&Number.isFinite(ax+ay))
      if(n!==27&&!sword)assert(points[i][j].flat().length===4&&points[i][j].flat().every(Number.isFinite))
      if(sword&&j===22)idle={ax,ay,hash:sha(rgba)}
      if(sword&&j>=27){
        if(j===27)assert.deepEqual({ax,ay,hash:sha(rgba)},idle)
        cuts.add(sha(rgba))
      }
      let opaque=0
      for(let p=3;p<rgba.length;p+=4)if(rgba[p]){
        opaque++
        assert(rgba[p-1]<=rgba[p]&&rgba[p-2]<=rgba[p]&&rgba[p-3]<=rgba[p])
      }
      assert(opaque>1400)
      count++
    }
    if(sword)assert.equal(cuts.size,16)
    assert.throws(()=>openCells(bytes.subarray(1),n))
  }
}
assert.equal(count,3184)
// v2.3.7539. The step is driven by the live sweep, even on a moving body
// with no legacy sprite. Check every instant through the last return frame.
const state={rpg:{activeSlot:'melee',weapon:{type:'greatsword'}},swingTimer:1000,
  isSwinging:true,_swingAng:0,_swordSwinging:false}
const starts=[0,20,40,60,80,100,120,138,156,174,192,210,228,246,264,282]
for(let k=0;k<16;k++){
  state._swingAng=(k-16)*Math.PI/8
  const stand={pose:'stand',heading:(k+5)%16}
  const aimed={_aimAngle:state._swingAng,_facingSrc:'aim',_targetFacingAngle:-1}
  assert.equal(swordCarry(aimed,stand),k)
  assert.equal(swordCarry({...aimed,_aimAngle:NaN},stand),stand.heading)
  assert.equal(swordCarry(aimed,{...stand,pose:'jog'}),stand.heading)
  assert.equal(swordCarry({_facingSrc:'facingAngle',_targetFacingAngle:state._swingAng},stand),k)
  for(let age=0;age<300;age++){
    const f=swordFrame(state,1000+age)
    assert.equal(f.k,k)
    assert.equal(f.index,27+starts.findLastIndex(v=>v<=age))
    assert.equal(f.stamp,1000)
  }
}
for(const t of [999,1300,1450,NaN])assert.equal(swordFrame(state,t),null)
for(const bad of [{isSwinging:false},{_swingBcastPending:true},{_specialAttack:true},
  {_swingAng:NaN},{_abilitySwingUntil:1200},{rpg:{activeSlot:'staff'}},{swingTimer:null}])
  assert.equal(swordFrame({...state,...bad},1100),null)
startImpact(state,{},0,{mine:true,weapon:'sword'},1120)
assert.equal(swordFrame(state,1155).elapsed,120)
assert.equal(swordFrame(state,1299).index,42)
assert.equal(swordFrame(state,1300),null)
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
console.log({count,total,peak,turnPeak})
