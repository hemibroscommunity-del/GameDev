import { heroLabels } from '../../data/heroLabels.js';
import {plainSource} from './plain.mjs'
import {flowKey,extended,paint,bindSkin,attach} from './look.mjs'
import {localShadowView} from '../lightfx/shadows.js';
import {composite} from './rolling.mjs';
import {extract} from './flow.mjs';
import {BufferImageSource,Texture,Sprite,Rectangle,Text} from 'pixi.js';
import {bronzeClient} from './client.mjs';
import {_LOCAL_STANDIN_HIDE_KEYS} from '../leaves/entity-render.js';
import {SELF_STAND_IN_FIELDS,collectLocalParts} from '../lightfx/casters.js';

const keys=[..._LOCAL_STANDIN_HIDE_KEYS,'_spriteBody','_bodyHead','_bodyTorso','_bodyLegs',
  '_weaponContainer','_handCapSprite','_handArmSprite','_handArmShirt','_handArmLegs',
  '_handArmChest','_handArmCape','_shieldBackLo','_shieldBackHi'];
let current, epoch=0, active, port;
function report(k,v) {
  if (import.meta.env.VITE_BRONZE_TRACE==='1') {
    const probe=globalThis.__bronze103??={frames:[],live:0,peak:0};
    probe[k]=v;
    if (k==='turn') (probe.turns??=[]).push(v);
    if (k==='upload') probe.peak=Math.max(probe.peak,++probe.live);
    if (k==='retired') probe.live--;
    if (k==='draw' && probe.frames.length<500) probe.frames.push(v);
  }
}
function upload(image,renderer,hash,bank) {
  if(image?.present){
    const {width,height}=image
    const resource=new Uint8Array(width*height*4)
    const source=new BufferImageSource({width,height,resource,alphaMode:'premultiplied-alpha',label:hash,autoGenerateMipmaps:false})
    const texture=new Texture({source,frame:new Rectangle(0,0,1,1),orig:new Rectangle(0,0,1,1),dynamic:true})
    let last,cell
    report('upload',hash)
    return {texture,present(j){
      if(j!==last){
        cell=image.present(j,resource)
        source.update()
        last=j
      }
      return cell
    },destroy(){
      localShadowView(texture,true)
      texture.destroy(true)
      report('retired',hash)
    }}
  }
  if(bank){
    // Drive C full-body + unchanged stride. One GPU source per owner.
    const width=172,height=201
    const view=h=>{
      if(h.size[0]>width||h.size[1]>height)throw Error('turn envelope')
      return {...h,size:[width,height]}
    }
    let layout=view(bank)
    const resource=new Uint8Array(width*height*4)
    const source=new BufferImageSource({width,height,resource,alphaMode:'premultiplied-alpha',label:hash})
    try{
      const texture=new Texture({source,frame:new Rectangle(0,0,1,1),orig:new Rectangle(0,0,1,1),dynamic:true})
      renderer.texture.initSource(source)
      report('upload',hash)
      let prior=-1
      return {texture,present(n,selection,replacement){
        if(source.destroyed||texture.destroyed)return false
        const key=selection?selection.key:n
        if(replacement||prior!==key){
          const next=replacement?view(replacement.flow):layout
          const bytes=replacement?.image??image
          if(bytes.cut)texture.cutCrop=paint(next,bytes,n,resource)
          else if(selection)composite(next,bytes,resource,selection)
          else extract(next,bytes,n,resource)
          source.update()
          if(replacement){
            layout=next
            image=bytes
            source.label=next.result
          }
          prior=key
        }
        return true
      },destroy(){localShadowView(texture,true);texture.destroy(true);report('retired',hash)}}
    }catch(e){source.destroy();throw e}
  }
  const sheet=Texture.from(image,true);
  try {
    sheet.source.label=hash;
    renderer.texture.initSource(sheet);
    const texture=new Texture({source:sheet.source,frame:new Rectangle(0,0,1,1),orig:new Rectangle(0,0,1,1),dynamic:true});
    report('upload',hash);
    return {texture,destroy(){localShadowView(texture,true);texture.destroy(false);sheet.destroy(true);report('retired',hash);}};
  } catch(e) {sheet.destroy(true);throw e;}
}
export function start() {
  if (!(import.meta.env.VITE_FIRST_LAND === '1' ? location.origin === 'https://brotown.net' : ['127.0.0.1','localhost'].includes(location.hostname))) return null;
  port=bronzeClient({enabled:true,staged:true,context:()=>current,upload,report});
  if (!port) return null;
  function bind(canvas,renderer) {
    active?.dispose();
    const sprite=new Sprite();
    sprite.eventMode='none';
    const generation=++epoch;
    let undo,commit,marker;
    // v2.3.7535. An unsupported local pose has no drawable hero frame.
    // Keep the player target and input mappers untouched. Never label a peer.
    function unavailable(S,pd,fx){
      if(!plainSource||!pd?.visible||pd.destroyed||S._zoneLoading||!pd.scale.x||!pd.scale.y||
         !S.player||S._dying||S.rpg?.hp<=0||S._ride?.on||!pd._spriteBody)return
      const hidden=[...keys.map(k=>pd[k]),...SELF_STAND_IN_FIELDS.map(k=>fx[k]),
        ...Object.values(fx.skillTraits||{})].filter(o=>o?.visible)
      collectLocalParts(pd,fx,hidden)
      marker??=new Text({text:'',style:{fontFamily:'sans-serif',fontSize:18,fontWeight:'bold',
        fill:0xffffff,stroke:{color:0x181f29,width:4},align:'center'}})
      marker.text=S.rpg?.activeSlot==='staff'?heroLabels.staff:S.rpg?.activeSlot==='ranged'?heroLabels.ranged:S.rpg?.weapon?heroLabels.sword:heroLabels.player
      marker.eventMode='none'
      marker.anchor.set(.5,1)
      marker.position.set(0,Number.isFinite(S._standInFootY)?(S._standInFootY-pd.y)/pd.scale.y:0)
      marker.scale.set(1/pd.scale.x,1/pd.scale.y)
      undo=()=>{
        undo=commit=null
        marker.removeFromParent()
        for(const o of hidden)if(!o.destroyed)o.visible=true
      }
      pd.addChild(marker)
      for(const o of hidden)o.visible=false
    }
    function reset() {
      undo?.();
      if (active===owner) {current=null;port.retire();}
    }
    function dispose() {
      reset();
      canvas.removeEventListener('webglcontextlost',reset);
      marker?.destroy();
      sprite.destroy();
      if(active===owner) active=null;
    }
    function before(S,er,fx,now,world) {
      if(active!==owner)return;
      const pd=er.playerDisplay;
      try {
        const live=!!pd && !pd.destroyed && canvas.isConnected && !renderer.gl?.isContextLost();
        current={S,canvas,renderer,epoch:generation,display:pd,socket:port.socket(),live};
        if (!live) return reset();
        const attack=(import.meta.env.VITE_FIRST_LAND === '1' || import.meta.env.VITE_EAST_STATIONARY==='1')&&S._swordSwinging
        const bow=S.rpg?.activeSlot==='ranged'&&S._bowShowing&&!attack
        if (pd._swimK>0 || pd._fullsetOn || S._zoneLoading || !Number.isFinite(S._standInFootY) ||
          !pd.scale.x || !pd.scale.y || SELF_STAND_IN_FIELDS.some(k=>fx[k]?.visible&&!(attack&&k.startsWith("sword"))&&!(bow&&k.startsWith("bow"))) ||
          !attack&&!bow&&Object.values(fx.skillTraits||{}).some(v=>v?.visible)) return unavailable(S,pd,fx);
        const frame=port.select(pd,now,fx,world);
        if (!frame || (bow&&!frame.pine) || (attack && frame.elapsed==null)) return unavailable(S,pd,fx);
        const {texture}=frame,[x,y,w,h,ax,ay,index]=texture.cutCrop||frame.cell;
        const ref=pd._spriteBody;
        if (ref.parent!==pd) return;
        const hidden=keys.map(k=>pd[k]).filter(o=>o?.visible);
        if(bow)hidden.push(...SELF_STAND_IN_FIELDS.filter(k=>k.startsWith("bow")).map(k=>fx[k]).concat(Object.values(fx.skillTraits||{})).filter(o=>o?.visible))
        if(attack)hidden.push(...SELF_STAND_IN_FIELDS.filter(k=>k.startsWith("sword")).map(k=>fx[k]).concat(Object.values(fx.skillTraits||{})).filter(o=>o?.visible))
        if(plainSource)collectLocalParts(pd,fx,hidden)
        const swipe = (import.meta.env.VITE_FIRST_LAND === '1' || import.meta.env.VITE_BRONZE_FLOW==='1') && attack && frame.elapsed!=null &&
          frame.stamp===S.swingTimer && fx._heroSwipeNow===now && fx._heroSwipeEpoch===frame.stamp &&
          fx._heroSwipe?.visible && !fx._heroSwipe.destroyed ? fx._heroSwipe : null;
        if (swipe) hidden.push(swipe);
        const unmask=frame.mask?.();
        commit=frame.commit
        undo=()=>{
          frame.restore?.();unmask?.();
          commit=null;
          undo=null;
          sprite.removeFromParent();
          sprite.texture=Texture.EMPTY;
          for (const o of hidden) if (!o.destroyed) o.visible=true;
        };
        texture.frame.copyFrom(new Rectangle(x,y,w,h));
        texture.orig.copyFrom(new Rectangle(0,0,w,h));
        texture.updateUvs();
        texture.update();
        sprite.texture=texture;
        sprite.anchor.set(ax/w,ay/h);
        sprite.scale.set(1/pd.scale.x,1/pd.scale.y);
        sprite.position.set(0,(S._standInFootY-pd.y)/pd.scale.y);
        pd.addChildAt(sprite,pd.getChildIndex(ref));
        for (const o of hidden) o.visible=false;
        if (frame.reaction?.jump77) frame.seat?.(sprite); else frame.seat?.();
        if(import.meta.env.VITE_BRONZE_TRACE==='1') sprite._sample={uid:texture.source.uid,swipeHeld:!!swipe&&!swipe.visible,index,elapsed:frame.elapsed,stamp:frame.stamp,age:frame.age,now,generation,back:!!S._backpedaling,src:S._facingSrc,vx:S.player.vx,vy:S.player.vy,aim:S._aimAngle,hash:texture.source.label,pose:pd._animPose};
      } catch(e) {reset();report('error',String(e));}
    }
    function after(er,painted) {
      if (!undo)return;
      if(marker?.parent){undo();return}
      try {
        if(painted)commit?.();
        if (import.meta.env.VITE_BRONZE_TRACE==='1' && painted) {
          const self=er._casterPools?.self;
          report('draw',{...sprite._sample,one:self?.length===1&&self[0]===sprite,
            casts:localShadowView(sprite.texture),gpu:!!sprite.texture.source._gpuData?.[renderer.uid]});
        }
      } finally {undo();}
    }
    function pine(S,er,now) {
      if(active!==owner)return;
      try {
        const pd=er.playerDisplay
        const live=!!pd?.visible&&!pd.destroyed&&canvas.isConnected&&!renderer.gl?.isContextLost()
        current={S,canvas,renderer,epoch:generation,display:pd,socket:port.socket(),live}
        if(live)port.prepareStaff(S,pd,now)
        else reset()
      } catch {reset()}
    }
    const owner=active={reset,dispose,before,after,pine};
    canvas.addEventListener('webglcontextlost',reset);
    return owner;
  }
  return {warm:port.warm,bind};
}
