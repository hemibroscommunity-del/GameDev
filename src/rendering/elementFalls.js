/* v2.3.6227. One effect per living -> defeated edge. */
import { beginBreak, endBreak, stepBreak } from './monsterBreak.js';
import { contactPunch } from '../game/contactPunch.js';
import { ImpactTiles } from './impactTiles.js';
import { ELEMENTS } from '../data/elements.js';
import { seedOfId } from '../game/elemWindup.js';

const { sin, cos, PI, min, max } = Math;
const TAU=PI*2;
const clamp=x=>max(0,min(1,x));
const ease=t=>1-(1-clamp(t))**3;
const lands = { ember:'flame', verdant:'flora', frost:'frost', tidal:'water',
  hollows:'stone', thunder:'storm', mist:'venom', sky:'wind' };
const tones = { flame:0xff7020, frost:0x9efaff, flora:0xb2ff56,
  storm:0x9e56ff, venom:0x80fa15, wind:0xbbfff9, stone:0xeba95b, light:0xffdd75, dark:0x7725cc };
const length = { frost:820, flame:870, flora:1100, stone:830,
  storm:620, venom:990, light:910, dark:800, wind:870 };
export function deathMaterial(m, art) {
  if (art?.id==='M000' || (!art && (m.archetype || m.type)==='blueSlime')) return 'water';
  if (Object.hasOwn(ELEMENTS,m.element)) return m.element;
  const land=art?.land || m.home;
  return Object.hasOwn(lands,land) ? lands[land] : null;
}

export function scatter(pool, kind, t, seed) {
  const fade=clamp((1-t)*3), glow=tones[kind];
  const rand=i=>{ const h=sin(i*12.9898+seed*9.3)*43758.5453; return h-Math.floor(h); };
  const put=(...args)=>pool.draw(...args);
  const lift=ease(t*3);
  const pop=max(0,1-t*3);
  if (kind==='water') return; // Never add liquid on a defeat.
  if (kind==='dark') {
    const sink=1-ease(t*.97);
    put('void',0,-41,95*sin(PI*t),95*sin(PI*t),fade);
    for(let i=0;i<13;i++) {
      const a=i*2.4+seed+t*6.5,r=(66+35*rand(i))*sink;
      put('wisp',cos(a)*r,-41+.77*sin(a)*r,30,16,fade,a+1.7,0xae6eff);
    }
    const v=clamp((t-.59)*2.44);
    put('star',0,-41,136*sin(PI*v),31*sin(PI*v),1-v,0,0xffacff);
    return;
  }
  put('cloud',0,-36,65+70*lift,58+60*lift,.78*pop,0,glow);
  if (kind==='stone' || kind==='frost') {
    const ice=kind==='frost';
    for(let i=0;i<7;i++) {
      put('cloud',(i-3)*20*lift,-6-12*t,61,21+13*lift,.5*fade,0,ice?0xb8edff:0xb18b67);
    }
    for(let i=0;i<15;i++) {
      const r=rand(i), u=clamp(t/(.48+.27*r));
      const bounce=sin(PI*clamp((t-.48-.27*r)*4))*11;
      const x=(i%2?1:-1)*(15+78*rand(i+2))*(u*.89+.11*t);
      const y=17*cos(i*2.4)*u-(1-u)*(38+u*(90+190*r))-bounce;
      put(ice?'ice':'rock',x,y,(ice?6:10)+r*16,(ice?20:9)+r*22,fade,i+u*(i%2?4:-4));
      if (ice && i%3===0) put('star',x,y-6,24,25,fade*(.5+.5*cos(i+t*22)));
    }
  } else if (kind==='flame') {
    for (let i=0;i<6;i++) {
      const u=clamp(t*1.54-rand(i)*.39), s=sin(PI*Math.sqrt(u));
      put('fire',(i-2.5)*16*lift+sin(12*t+i)*6,-15-48*u,42*s,110*s*(.6+rand(i)),fade,(i-3)*.14);
    }
    for (let i=0;i<16;i++) {
      const r=rand(i);
      put('star',sin(i*6.8+seed)*(29+49*r)*lift+8*sin(t*8+i),-25-t*(65+75*r),8,12+9*r,fade,i,0xffb524);
    }
  } else if (kind==='venom') {
    for (let i=0;i<6;i++) {
      const a=TAU*i/6;
      put('cloud',cos(a+seed)*38*lift,-16-48*t+sin(a)*16,66,48,.78*fade,0,i%2?0x426c12:0x93e12a);
    }
    for (let i=0;i<13;i++) {
      const u=t/(.48+rand(i)*.5), d=12+rand(i+1)*19;
      const x=cos(i*2.4)*58*lift+sin(i+t*13)*5,y=-20-u*(40+58*rand(i+2));
      if (u<1) put('bubble',x,y,d,d,fade);
      else put('ring',x,y,d*u,d*u,max(0,1-(u-1)*8)*fade,0,0xccff78);
    }
  } else if (kind==='flora' || kind==='wind') {
    const gust=kind==='wind';
    if (gust) for(let i=0;i<5;i++) {
      const s=22+112*lift+17*cos(t*6+i);
      put('wisp',19*sin(i+t*7),-10-i*15-35*t,s,s*.54,fade,i*2.1+t*10);
    }
    for(let i=0;i<(gust?11:21);i++) {
      const r=rand(i),a=i*2.4+seed+t*(gust?9:2.2);
      const x=cos(a)*(35+48*r)*lift+14*sin(i+t*6);
      const y=gust? -8-99*t+sin(a)*20 : -37+49*t-(42+46*r)*sin(t*PI)+sin(a)*23*lift;
      put(gust || i%3===0?'leaf':'petal',x,y,5+15*Math.abs(cos(11*t+i)),15+11*r,fade,a+5*t);
    }
  } else if (kind==='storm') {
    for(let i=0;i<7;i++) {
      const u=clamp((t-(i%3)*.09)*1.6),a=i*TAU/7+seed;
      const x=cos(a),y=sin(a);
      const strike=clamp(sin(PI*u)*1.8);
      put('bolt',x*39*lift,-42+y*37*lift,30+25*rand(i+Math.floor(9*t)),87*lift,strike,a-PI/2);
      put('star',x*75*lift,-42+y*69*lift,22,22,strike);
    }
    put('core',0,-42,68*lift,68*lift,fade);
  } else if (kind==='light') {
    for(let i=0;i<12;i++) {
      const a=i*TAU/12+.23*t, r=i%2?43:62;
      const x=cos(a)*r*lift,y=sin(a)*r*lift;
      put('star',x,-43+y,i%2?11:23,r*1.7*(1-t),fade,a+PI/2,0xffdf77);
      put('star',x*1.48,-43+y*1.25-29*t,13,17,fade,a);
    }
    put('star',0,-43,135*lift,141*lift,fade,0,0xffed91);
  }
}

export class ElementFalls {
  constructor(layer) {
    this.breaks=[];
    this.layer=layer;
    this.slots=[];
    this.motion=typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)');
  }
  start(m,d,now,S) {
    if (m._quietDeath || !d?.visible || this.motion?.matches || !d._spriteBody?.visible) return;
    const x=d.x, y=d.y+(d._size||0)*(d.scale?.y || 1), cam=S.camera;
    if (cam && S._viewW && (x<cam.x-150 || x>cam.x+S._viewW+150 || y<cam.y-150 || y>cam.y+S._viewH+150)) return;
    if (this.breaks.length + this.slots.reduce((n,p)=>n+Number(!!p.kind),0)>=6) return;
    if (d._wildArt?.id === 'M026') return; // v2.3.7473: carry its painted cut through the landing.
    const body = beginBreak(m,d,now);
    if (body) {
      this.breaks.push(body);
      if (m._killMine || (m._deathBlow?.mine && body.aimed)) {
        contactPunch(S, Math.atan2(body.dy,body.dx), body.big ? 7 : 4.5, 110, now);
      }
      return;
    }
    const kind=deathMaterial(m,d._wildArt);
    if (!kind || kind==='water') return;
    let slot=this.slots.find(p=>!p.kind);
    if (!slot) {
      slot=new ImpactTiles(this.layer,36,'element-death');
      this.slots.push(slot);
    }
    slot.box.position.set(x,y+1);
    slot.box.scale.set(max(.77,min(1.6,(d._wildArt?.size || (d._size||46)*2)/106)));
    slot.kind=kind;slot.seed=(seedOfId(m.id)&255)/255*TAU;slot.at=now;
  }
  // The break owns this life until its last frame, even after a re-push.
  // Returning true on the last tick prevents a second, sheet-based death.
  drawBody(m,d,now,active) {
    if (!d?._breakup) return false;
    if (m.alive) {
      endBreak(d._breakup);
      return false;
    }
    if (!m._quietDeath && !this.motion?.matches && stepBreak(d._breakup,now)) {
      active.add(m.id);
    } else {
      endBreak(d._breakup);
      d.visible=false;
      m._paintedFinished=true;
    }
    return true;
  }
  step(now) {
    for(let i=this.breaks.length-1;i>=0;i--) {
      const s=this.breaks[i];
      if (s.d.destroyed || s.d._breakup!==s) {
        endBreak(s);
        this.breaks.splice(i,1);
      }
    }
    for(const slot of this.slots) {
      if (!slot.kind) continue;
      const t=(now-slot.at)/length[slot.kind];
      if (t>=1 || t<0 || this.motion?.matches) { slot.clear(); slot.kind=null; continue; }
      slot.begin();
      scatter(slot,slot.kind,t,slot.seed);
      slot.end();
    }
  }
  clear() {
    for (const s of this.breaks) endBreak(s);
    this.breaks.length=0;
    for (const slot of this.slots) slot.box.destroy({children:true});
    this.slots.length=0;
  }
}
