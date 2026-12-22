/* v2.3.6227. The body carries the hit through the kill. Its living
   display owns the geometry for exactly as long as it owns the pose.
   Distances are per 100 local pixels, and clocks are milliseconds. */
import { Container } from 'pixi.js';
import { MONSTER_MATTER } from '../game/monsterMatter.js';
import { deathBlowOf } from '../game/deathBlow.js';
import { hash01, seedOfId } from '../game/elemWindup.js';
import { cutPose, movePiece } from './breakGeometry.js';
import { ImpactTiles } from './impactTiles.js';
import { matterFrame } from './elementAttackFx.js';

const { sin, cos, PI, max, min, abs } = Math;
const clamp = t => max(0, min(1,t));
const ease = t => 1 - (1-clamp(t)) ** 3;
const native = {
  rockmonster: 'M018', thornShambler: 'M004', stormEye: 'M023',
  mireWisp: 'M029', bogLurker: 'M032', fishman: 'M026', blueSlime:'M000',
};
const land = { ember:'flame', tidal:'water', thunder:'storm', hollows:'stone',
  sky:'wind', verdant:'flora', frost:'frost', mist:'venom' };

// Missing matter strips (a first request still in flight) only cost
// the embellishment. The mesh and the fallback atlas are always local.
const art = (element,i,alt) => matterFrame(element,i) || alt;

export function beginBreak(m, d, now) {
  const b = d._spriteBody, a = d._wildArt;
  const id = a?.id || native[m.archetype || m.type];
  const mat = MONSTER_MATTER[id];
  if (!mat || !b.texture?.source || b.texture.destroyed || b.texture.source.destroyed || b.texture.width <= 1 ||
      (a && (!d._wildPage || d._wildFrame == null)) || m._paintedFinished) return null;
  const side = abs(b.texture.orig.width * b.scale.x);
  if (!(side > 0)) return null;
  const foot = d._size || 0;
  const seed = seedOfId(m.id) ^ Math.imul(Math.round(m.x), 733) ^ Math.round(m.y);
  const blow = deathBlowOf(m, now);
  const elem = id==='M000' || id==='M026' ? 'water' : land[a?.land] || (id==='M004' ? 'flora' : id==='M018' ? 'stone' :
    id==='M023' ? 'storm' : 'venom');
  const fuse = !!(m._burstPeakFrom || m._burstUntil);
  const big = blow.big || fuse;
  const dx = blow.known ? blow.dx : hash01(seed,9)*1.2-.6;
  const dy = blow.known ? blow.dy : 0;
  const weapon = blow.weapon || (m._paintedHit === m._hitAnimStart && now-m._paintedHit < 520 ? m._paintedWeapon : null);
  const root = new Container({ eventMode:'none', label:'monster-break' });
  root.position.set(0, foot);
  root.scale.set(side/100);
  const rear = new ImpactTiles(root, 30, 'landings');
  const pose = cutPose(mat.kind,seed,b,foot,side);
  root.addChild(pose.mesh);
  const front = new ImpactTiles(root, 34, 'ejecta');
  const { parts } = pose;
  const breakAt = fuse ? 0 : (weapon==='arrow' ? 28 : big ? 55 : 42);
  const spin = hash01(seed,85) < .5 ? -1 : 1;
  // A blade shears the two sides apart. A shaft punches a narrow exit
  // cone. A spell drives a radial break with longer hang time.
  // A charged slime is already three times normal size. Keep the pose,
  // but cap the extra travel so that it can't cover the entire phone.
  const reach = min(1, 132/side);
  const spread = (weapon==='bolt' ? 1.2 : weapon==='arrow' ? .72 : 1) * (big ? 1.22 : 1) * reach;
  const weight = mat.weight;
  const drift = (big ? 41 : 30) * (weapon==='arrow' ? 1.36 : 1) * reach / Math.sqrt(weight);
  const isWind = elem==='wind', isBolt = elem==='storm', slime = mat.kind==='slime';
  const isWing = ['wing','plume','moth','bloom','thunder'].includes(mat.kind);
  for (const [i,p] of parts.entries()) {
    const r = hash01(seed, i), h = hash01(seed, i+20);
    const sign = p.x > 0 ? 1 : -1;
    const across = weapon==='sword' ? (p.y < -48 ? 1 : -1) * spin * 24 : 0;
    p.wait = (fuse ? 0 : max(0, (p.x*dx+(p.y+50)*dy+70)*.12)) + 6*r;
    p.toss = (big ? 66 : 50) * (.42+.92*r) * reach / Math.sqrt(weight);
    p.time = (284+214*r+(big ? 70 : 0)+(weapon==='bolt' ? 60 : 0)) / Math.sqrt(weight);
    p.slide = drift*dx*(.62+r) + (p.x*.73 + sign*(h*42+12) + across)*spread;
    p.floor = dy*drift + (h-.5)*48 + (p.y+50)*.34;
    // Kick the underside away from the centre before gravity takes hold.
    p.lift = (p.y+46)*1.05*spread + dy*drift;
    p.spin = sign * (3+6*h) * spread + dx*1.6;
    p.dust = i%2===0;
    p.flutter = isWing && (abs(p.x)>18 || p.y < -60);
    if (p.flutter) { p.time = min(855,p.time*1.52); p.toss = min(69,p.toss*1.1); }
    p.r = r;
  }
  d.addChild(root);
  const state = { ...pose, d, root, rear, front, mat, elem, seed, at:now, breakAt, dx,dy, big,
    spin, isWind, isBolt, slime, reach, aimed:blow.known, weapon, age:0, travel:0,
    duration:slime ? 545 : isWind ? 1050 : isBolt ? 980 : 1330 };
  d._breakup = state;
  // Hide only after the textured mesh is ready. The plate is a sibling.
  b.visible = false;
  if (d._body) d._body.visible = false;
  if (d._hpUi) d._hpUi.visible = false;
  if (d._emoji) d._emoji.visible = false;
  if (d._whirlGlow) d._whirlGlow.visible = false;
  if (d._dynGfx && d._dynKey) { d._dynGfx.clear(); d._dynKey=''; }
  if (d.filters?.length) d.filters = null;
  d.alpha = 1;
  return state;
}

export function endBreak(s) {
  if (s.d._breakup === s) s.d._breakup = null;
  if (!s.root.destroyed) s.root.destroy({children:true});
}

export function breakProbe(s) {
  return s ? { kind:s.mat.kind, parts:s.parts.length, age:s.age, travel:s.travel } : null;
}

// The same clock drives flight, contact dust and the rebound. Never
// integrate a long lost frame as a single large physics step.
export function stepBreak(s, now) {
  const { rear,front,mesh,parts,dx,dy,mat,elem,slime,isWind,isBolt } = s;
  const age = s.age = now-s.at;
  if (age<0 || age>=s.duration || s.root.destroyed || mesh.texture?.destroyed || mesh.texture?.source?.destroyed) return false;
  const ms = age-s.breakAt, time = max(0,ms)/1000;
  const load = s.breakAt ? clamp(age/s.breakAt) : 1;
  const dent = sin(PI*load)*.18/Math.sqrt(mat.weight);
  const shove = ease(s.breakAt ? load : age/64) * (s.big ? 12 : 8) / mat.weight;
  const fade = clamp((s.duration-age)/320);
  rear.begin();
  front.begin();
  // The surface gives way just after the shell. A few heavy pieces
  // kick dust back up on their own later landings.
  if (elem==='stone' || mat.kind==='basalt' || mat.kind==='glacier') {
    const v = ease((ms-95)/160);
    rear.draw('fault',dx*18,1,93*v,43*v,.84*fade,s.spin*.17);
    rear.draw('cloud',dx*18,0,129*v,37*v,.51*fade,0,0x241921);
  }
  const out = mesh.vertices;
  for (const p of parts) {
    const t = max(0,ms-p.wait);
    const u = clamp(t/p.time);
    const landed = max(0,t-p.time);
    const bounce = clamp(landed/(p.time*.34));
    // Most of the impulse comes out in the first 80 ms. Heavy pieces
    // coast while the spin and ballistic arc continue to run.
    const kick = 1-Math.exp(-t/39);
    const drag = .64*kick + .36*u*(2-u) + .14*ease(landed/175);
    const hit = 4*bounce*(1-bounce);
    const rebound = slime || p.flutter ? 0 : (.18+.15*p.r)*p.toss*hit;
    const floor = p.floor*drag;
    let x = p.x + dx*shove + p.slide*drag;
    let y = dy*shove*(1-u) + p.y*(1-u) + (floor-7)*u - 4*p.toss*u*(1-u) - rebound;
    y += p.lift*kick*(1-u)**2;
    let rotation = p.spin*(.32*kick+.68*u+.15*bounce);
    let size = 1 - .15*u - .28*ease(landed/180);
    let width = 1-.26*sin(rotation)**2;
    if (slime) size *= 1-ease((t-105-70*p.r)/248);
    if (t>0 && t<132) {
      // Trail each piece from its actual point of separation.
      const vx=x-p.x, vy=y-p.y, len=Math.hypot(vx,vy);
      rear.draw('streak',x-vx*.48,y-vy*.48,len,7+12*p.r,
        .93*(1-t/132),Math.atan2(vy,vx),p.dust ? 0xffcd86 : mat.tint);
    }
    if (p.flutter) {
      x += 15*sin(u*PI*2)*sin(u*PI);
      width = .14+.86*abs(cos(u*10));
      rotation *= .6;
    }
    if (isWind) {
      const a = time*9*s.spin;
      x = x*cos(a) + (p.y+45)*sin(a);
      y = -45 + (p.y+45)*cos(a) - p.x*sin(a) - 93*time;
      size = (1-clamp(time))* (1+.3*sin(PI*u));
      rotation += a;
    } else if (isBolt) {
      const snap = ease((t-155-p.r*130)/235);
      x *= 1-snap;
      y += (-49-y)*snap;
      size *= 1-snap;
      if (t>75 && snap<.95 && p.dust) {
        const dist = Math.hypot(x,y+49);
        front.draw(art('storm',0,'bolt'),x*.5,(y-49)*.5,dist*1.1,dist*.8,.9,
          Math.atan2(y+49,x)+PI/4,mat.light);
      }
    } else {
      if (elem==='flame') {
        const burn = ease((t-p.time*.58)/330);
        size *= 1-burn;
        if (mat.kind==='cinder') y -= 80*burn;
        const h = (12+30*p.r)*(1-burn)*ease(t/100);
        if (p.dust) rear.draw('cloud',x,y,h*1.9,h*1.7,.67,0,mat.light);
        front.draw(mat.kind==='kiln' ? 'cobalt' : art('flame',0,'fire'),x,y-h*.39,h*.87,h*1.48,.98,
          .4*sin(time*24+p.r*7));
      }
      if (p.dust && size>.03) {
        const pressure = clamp((y-floor+85)/85);
        rear.draw('cloud',x,floor,24+16*pressure,6+7*pressure,.53*pressure*fade,0,0x241323);
      }
      if (landed>0 && p.dust) {
        const k = clamp(landed/210), r = 12+35*k;
        if (!slime && (elem==='frost' || elem==='stone' || elem==='flora')) {
          rear.draw(art('stone',3,'cloud'),x,floor-7*k,r*1.2,r*.69,.74*(1-k),0,mat.light);
        }
      }
    }
    s.travel = max(s.travel,Math.hypot(x-p.x,y-p.y));
    const squash = 1+dent;
    movePiece(out,s.points,p,x*squash,y/squash,rotation,size*width*squash,size/squash);
  }
  mesh.alpha = fade;
  accents(s,ms,fade);
  rear.end();
  front.end();
  return true;
}

function accents(s,ms,fade) {
  const { front,rear,mat,elem,seed,dx,dy,big } = s;
  const t=max(0,ms)/1000, x=8*dx, y=-43+8*dy;
  const edge = clamp(1-abs(ms-22)/87);
  const a = Math.atan2(dy,dx);
  const radius = (big ? 182 : 138)*edge*s.reach;
  // A cut opens across the blow, a projectile carries on through it.
  const tear = a+(s.weapon==='sword' ? 1.11*s.spin : 0);
  front.draw('cut',x,y,radius,68*edge,.98*edge,tear,0xffa64d);
  front.draw('cut',x,y,radius*.77,36*edge,.97*edge,tear,0xfff1c6);
  if (ms<=0) return;
  // Hot centre, then a dark cavity as the pressure front races outward.
  const kick = ease(ms/133), haze = clamp(1-ms/410);
  if (haze>0) {
    const w=(big ? 165 : 127)*s.reach;
    rear.draw('cloud',x,y,w*1.3,w*1.12,.94*haze,0,0x1b1013);
    const heat = clamp(1-ms/138);
    rear.draw('cloud',x,y,w*heat,w*heat,.98*heat,0,0xff842c);
    rear.draw('cloud',x,y,w*.58*heat,w*.53*heat,heat,0,0xffeca1);
    for(let i=0;i<8;i++) {
      const r=hash01(seed,i+132);
      const angle=a+i*2.4+r*.53;
      const vx=(cos(angle)*(.42+.58*r)+dx*.26)*w*kick;
      const vy=(sin(angle)*(.32+.37*r)+dy*.23)*w*kick;
      if (i%2===0) {
        const d=(.34+.35*r)*w*kick;
        rear.draw('cloud',x+vx*.52,y+vy*.52-43*t,d,d*.83,haze*.88,0,0x302327);
      }
      front.draw('embers',x+vx,y+vy,w*(.32+.37*r),w*.25,haze,angle,
        i%3===0 ? 0x251d20 : i%3===1 ? 0xffb049 : mat.light);
    }
  }
  if (s.isBolt) {
    const pulse = clamp(1-abs(t-.42)/.19);
    front.draw(art('storm',3,'core'),0,-49,114*pulse,113*pulse,pulse,t*9);
    front.draw('star',0,-49,172*pulse,27*pulse,pulse,0,mat.light);
    if (t<.4) return;
  }
  if (s.isWind) {
    for(let i=0;i<3;i++) {
      const w=(124-i*21)*sin(PI*clamp(t/.91));
      front.draw(art('wind',1,'wisp'),x,-35-84*t+i*12,w,w*.72,.88*fade,t*12*s.spin+i*2);
    }
  }
  const crystal = mat.kind==='geode' || mat.kind==='glass';
  const burning = elem==='flame', ice = elem==='frost', wing = mat.kind==='moth' || mat.kind==='plume';
  const airborne = s.isWind || wing || elem==='flora';
  const count = big ? 16 : 12;
  for(let i=0;i<count;i++) {
    const r=hash01(seed,i+29), h=hash01(seed,i+53);
    const age = t - (s.isBolt ? .4 : .023*r);
    const u=clamp(age/((airborne || burning ? .69 : .38)+.32*h));
    const k = ease(3.5*u)*s.reach;
    const angle = i*2.4 + r*.53;
    const scale = (big ? 1.25 : 1)*(1-.44*u);
    const horizontal = cos(angle)*(39+74*r) + 32*dx;
    const vx = horizontal*k + (airborne || burning ? 14*sin(angle+u*7)*u : 0);
    const ground = sin(angle)*23+22*dy;
    let vy = y*(1-u) + ground*u - (40+54*h)*4*u*(1-u)*s.reach;
    let tile = 'star', size = 9+9*r, color = 0xffffff;
    if (burning || s.isBolt) {
      vy = y - (39+80*h)*u + 39*sin(angle)*k;
      color = mat.light;
      size = 5+10*r;
      if (burning && i%3===0) {
        const fog = sin(PI*u);
        rear.draw('cloud',vx,vy+17,62*fog,72*fog,.6*fog,0,0x281d2b);
        front.draw('embers',vx,vy,size*3,size*2.4,fog,-1.7+sin(angle),color);
      }
    } else if (elem==='water' || elem==='venom' && !crystal && !wing) {
      // Dry slivers with fast spin. No splash or landing decals.
      tile = 'streak';
      color = i%3===0 ? 0x271a1b : i%3===1 ? mat.tint : 0xffc485;
      size *= .7;
    } else if (crystal) {
      tile = art('dark',0,'chip');
      size += 6;
    } else if (wing || s.isWind) {
      tile = art('wind',i%2+2,'wisp');
      color = mat.light;
      size += 6;
    } else if (ice) {
      tile = art('frost',i%3,'ice');
      size += 7;
    } else if (elem==='flora') {
      tile = art('flora',mat.kind==='bloom' && i%3 ? 2 : i%2,'leaf');
      size += 6;
    } else {
      tile = art('stone',i%3,'rock');
      size += 4;
    }
    const w = size*scale*(airborne ? .23+.77*abs(cos(u*9)) : 1);
    front.draw(tile,vx,vy,w,size*scale,fade*clamp((1-u)*4)*clamp(u*16),angle+u*6,color);
  }
}
