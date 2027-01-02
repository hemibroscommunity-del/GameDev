import {plainLook} from './plain.mjs'
import {extended} from './look.mjs'
import { solo } from './core146.mjs';
import { gear } from '../../data/bronze/gear.mjs';
import { plan, select } from './adapter.mjs';

const parts = Object.keys(gear);
const activeWeapon = {melee:'weapon', ranged:'rangedWeapon', staff:'staffWeapon'};
const relevant = (key,slot) => !['weapon','rangedWeapon','staffWeapon'].includes(key) || key===activeWeapon[slot];
const slots = new Set(['melee', 'staff', 'ranged']);
// The only extra forged field this art covers is explicit normal quality.
// Starter items without that field are still compared exactly.
function exact(item, spec) {
  if ((spec===gear.armor || spec===gear.legsArmor) && item?.quality==='normal')
    spec={...spec,quality:'normal'};
  return item && Object.hasOwn(item, 'gid') && typeof item.gid === 'string' && item.gid.trim() &&
    Object.keys(item).length === Object.keys(spec).length + 1 &&
    Object.keys(spec).every(k => Object.hasOwn(item, k) && spec[k] === item[k]);
}

// Missing keys on an accepted saved character are the legacy blank, per
// game/characterRecord.js LOOK_BLANK and server/src/join.js RECORD_LOOK_KEYS.
// Never infer a record from the peer roster, a displayed name, or wardrobe IDs.
const blank={hw:'none',fh:'none',hr:'none',ew:'none',sc:'none',es:'none',st:'none',
  sk:'default',hc:'default',htc:'default',fhc:'default',ewc:'default',stc:'default',
  pt:'default',sh:'default',ec:'default'};
function acceptedSelf(id, msg) {
  const rec=msg.char, p=msg.players?.[id];
  if (!Object.hasOwn(msg.players||{},id) || !p || typeof rec?.name!=='string' ||
      !rec.name.trim() || p.name!==rec.name || (p.id!=null && p.id!==id) ||
      !rec.look || typeof rec.look!=='object' || Array.isArray(rec.look)) return null;
  const self={};
  for(const [k,v] of Object.entries(blank)){
    const a=rec.look[k]??v, b=p[k]??v;
    if (a!==b || (!['hr','ew','hw','es','fh'].includes(k) && a!==v)) return null;
    self[k]=a;
  }
  if (['th','tt','sa','sb','pa','pb','ta','tf','tm','tb','tr','sp','pp','fp']
      .some(k=>rec.look[k] || p[k])) return null;
  const custom=solo(self); if(custom)return {self,key:custom};
  if(self.hw!=='none'||self.es!=='none'||self.fh!=='none')return null;
  if (self.ew==='goggles' && self.hr==='none') return {self,key:'goggles'};
  if (self.ew==='none' && ['flat-top','split-hair','none'].includes(self.hr)) return {self,key:self.hr};
  return null;
}

// A non-authoritative view of normal, local GameRoom messages. Never mutates a player.
export function receipts(retire) {
  let joined = null;
  function close() {
    const old = joined;
    joined = null;
    old?.socket.removeEventListener('close', old.closed);
    retire();
  }
  function message(state, socket, msg) {
    if (msg.type === 'state_sync') {
      close();
      const id=state.myId, accepted=id && acceptedSelf(id,msg);
      if (!accepted || !state.rpg || socket.readyState!==1) return;
      const {self,key}=accepted;
      const closed = () => { if (joined?.socket === socket) close(); };
      joined = { state, id, socket, closed, key, self: Object.freeze({...self}), echo: {}, rpg: state.rpg };
      socket.addEventListener('close', closed, {once:true});
      return;
    }
    const j = joined;
    if (!j || socket !== j.socket || state !== j.state || msg.type !== 'player_state') return;
    const p = msg.payload;
    if (Object.hasOwn(msg, 'from') || !p || typeof p !== 'object' || Array.isArray(p) ||
        state.rpg !== j.rpg || j.id !== state.myId) return close();
    if (Object.hasOwn(p, 'activeSlot')) {
      if (!slots.has(p.activeSlot)) return close();
      if (p.activeSlot === j.pending) j.pending = null;
    }
    for (const key of [...parts,'activeSlot','shield','gloves']) {
      if (!Object.hasOwn(p,key)) continue;
      const value = p[key];
      if (relevant(key,j.echo.activeSlot) && JSON.stringify(j.echo[key]) !== JSON.stringify(value)) retire();
      j.echo[key] = value && typeof value === 'object' ? {...value} : value;
    }
  }
  function intent(rpg, next) {
    if (joined?.rpg !== rpg || !joined) return;
    // No sequence echo. An overlapping switch requires a fresh state_sync.
    if (!slots.has(next) || joined.pending) return close();
    joined.pending = next;
    retire();
  }
  function inspect(state, currentSocket, manifest, look, epoch, slot='melee') {
    const j = joined, r = state?.rpg;
    if (!j || !r || !manifest || state !== j.state || j.rpg !== r || j.id !== state.myId ||
        currentSocket !== j.socket || j.socket.readyState !== 1 || j.pending ||
        state.currentZone !== 'wheel' || !slots.has(slot) || r.activeSlot !== slot || j.echo.activeSlot !== slot ||
        r.shield || j.echo.shield || r.gloves || j.echo.gloves) return null;
    const shown=[activeWeapon[slot],'armor','legsArmor'];
    if (!shown.every(k => exact(r[k], gear[k]) && exact(j.echo[k], gear[k]) && r[k].gid === j.echo[k].gid && r[k].quality===j.echo[k].quality) ||
        new Set(shown.map(k => r[k].gid)).size !== shown.length) return null;
    const key = Object.keys(manifest.look).find(k => manifest.look[k] === look);
    if (!key || key!==j.key || (slot!=='melee' && key!=='goggles')) return null;
    const proof = Object.freeze({self:j.self, owner:j.id, epoch, look, kit:plan(manifest,key,0,extended(key)?'flow':false).kit});
    return select(manifest,true,key,proof,proof) ? {key, proof, refs:shown.map(k => r[k])} : null;
  }
  // v2.3.7535: default mannequin only. A stowed weapon is not painted.
  // Require the room and the equipped local record to agree for every visible slot.
  function figure(state,ws,look) {
    const j=joined,r=state?.rpg,slot=r?.activeSlot
    if(!j || j.key!=='none' || state!==j.state || r!==j.rpg || state.myId!==j.id ||
       ws!==j.socket || ws.readyState!==1 || j.pending || !slots.has(slot) ||
       state.currentZone!=='wheel' || slot!==j.echo.activeSlot ||
       r.gloves || j.echo.gloves || r.shield || j.echo.shield) return null
    const absent=k=>r[k]===null && j.echo[k]===null
    const matched=k=>exact(r[k],gear[k]) && exact(j.echo[k],gear[k]) &&
      r[k].gid===j.echo[k].gid && r[k].quality===j.echo[k].quality
    const base=absent('armor')&&absent('legsArmor')&&look===plainLook
    const plate=matched('armor')&&matched('legsArmor')&&r.armor.gid!==r.legsArmor.gid&&
      look===plainLook.replace('/tshirt/none/none/','/tshirt/coppergreaves/copperplate/')
    if(!base&&!plate)return null
    // v2.3.7539. A drawn Copper Great Sword needs its own matching room
    // instance, just like a bow or staff. Stowed weapons remain invisible.
    if(slot==='melee'&&absent('weapon'))return base?'plain':'plate'
    const k=activeWeapon[slot]
    if(!matched(k)||[r.armor?.gid,r.legsArmor?.gid].includes(r[k].gid))return null
    return (slot==='melee'?'sword-':slot==='staff'?'staff-':'bow-')+(base?'base':'plate')
  }
  function unarmed(state,ws,look) {
    const j=joined,r=state?.rpg
    if(!j || j.key!=='none' || look!==plainLook || state!==j.state || r!==j.rpg ||
       state.myId!==j.id || ws!==j.socket || ws.readyState!==1 || j.pending ||
       state.currentZone!=='wheel' || r.activeSlot!=='melee' || j.echo.activeSlot!=='melee' ||
       r.gloves || j.echo.gloves) return false
    return [...parts,'shield'].every(k=>j.echo[k]===null && r[k]===null)
  }
  return { figure, unarmed, message, intent, close, inspect, choice:()=>joined?.key };
}
