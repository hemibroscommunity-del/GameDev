// v2.3.7175. All positions come from the live staff gem, rendered projectile
// and its contact point. No extra wind-up or change to the projectile clock.
const { sin, cos, PI, min, max }=Math;
const TAU=PI*2;
const LIMIT=24; // orbCrashFx's maximum queued hits
const HIT_CENTRE=5; // two arcs, shadow, core and glint per contact

export function gatherLight(f,x,y,now,c,strength,still=false) {
  const spin=still ? 0 : now*.005, breath=still ? 0 : sin(now*.009);
  const R=17+15*c+breath*1.3;
  const d=9+23*c+breath*2;
  f.draw('core',x,y,d,d,.82*strength,0,0xbcdcff);
  f.draw('orbit',x,y,2*R,2*R,(.4+.44*c)*strength,spin,0x91e2ff);
  if (still) return;
  f.draw('orbit',x,y,1.45*R,1.45*R,.84*c*strength,-spin*1.37,0xc191ff);
  for(let i=0;i<6;i++) {
    const u=(now/550+i/6)%1, a=i*TAU/6+spin+1.2*u;
    const r=R*(1.55-1.33*u), w=sin(PI*u)*strength;
    f.draw('chip',x+cos(a)*r,y+sin(a)*r,6+5*c,8+c*12,w,a-1);
  }
  f.draw('star',x,y,d*1.35,d,.7*c*strength,-.48,0xcbb4ff);
}

// Special fires immediately. Contract the seal around the crystal as the
// bolt leaves it, without holding the shot or stamping another cooldown.
export function releaseSeal(f,x,y,t,k,hue,trim,still=false) {
  // Multiple nearby casters can release together. Never spend a contact's tiles.
  if (f.cap-f.count < HIT_CENTRE*LIMIT+8) return;
  const fade=1-t, a=still ? 0 : t*1.8, d=k*(still ? 38 : 16+48*fade);
  f.draw('orbit',x,y,d,d,.78*fade,a,trim);
  if (still) return;
  f.draw('orbit',x,y,d*.78,d*.78,.65*fade,-a,hue);
  for (let i=0;i<6;i++) {
    const theta=a+i*TAU/6, r=d*.55*fade;
    f.draw('chip',x+cos(theta)*r,y+sin(theta)*r,11*k,15*k,.8*fade,theta-.9,trim);
  }
}

export function boltWake(f,x,y,rot,now,k,pairs=7,alpha=1) {
  const dx=cos(rot),dy=sin(rot);
  for(let j=0;j<pairs;j++) {
    const i=1+j*7/pairs;
    const s=1-i/8, z=sin(now*.022-i*.55)*5*k;
    const u=x-dx*i*5*k,v=y-dy*i*5*k;
    f.draw('core',u+z*dy,v-z*dx,19*k*s,12*k*s,.81*s*alpha,rot);
    f.draw('cloud',u-z*dy,v+z*dx,18*k*s,9*k*s,.92*s*alpha,rot,0xdf9cff);
  }
  f.draw('orbit',x,y,35*k,25*k,.86*alpha,rot+now*.01,0xabdcff);
}

// Two strands wind down the painted tail. The orbit is larger than the
// painted head so the accents remain visible above and below the flame.
function specialWake(f,x,y,rot,now,k,pairs,alpha,hue,trim) {
  const dx=cos(rot),dy=sin(rot), phase=now*.009;
  for(let j=0;j<pairs-1;j++) {
    const u=j/(pairs-1), s=1-u*.86;
    const side=sin(phase*1.6-u*5)*k*(18-9*u);
    const v=x-dx*k*(16+71*u), w=y-dy*k*(16+71*u);
    f.draw('cloud',v+side*dy,w-side*dx,50*s*k,19*s*k,.84*s*alpha,rot,hue);
    f.draw('wisp',v-side*dy,w+side*dx,39*s*k,19*s*k,.82*s*alpha,rot,trim);
  }
  f.draw('orbit',x,y,77*k,68*k,.86*alpha,rot+phase,trim);
  if (!pairs) return;
  f.draw('orbit',x,y,66*k,81*k,.79*alpha,rot-phase*.81,hue);
  f.draw('ring',x,y,67*k,67*k,.39*alpha,0,hue);
}

// Carry the orbit through impact. In the special it uncoils into two
// turning shells. A dark shadow separates them from bright terrain without
// needing a white centre, a second flash or an additive light.
export function arcaneBreak(f,x,y,t,k,spokes=10,hue=0,trim=0,still=false) {
  const big=!!hue, shade=hue||0x94caff, rim=trim||0xc599ff;
  const out=still ? .6 : 1-(1-min(1,t*(big ? 1.26 : 1.8)))**3;
  const fade=max(0,1-t), turn=still ? 0 : t*(big ? 2.8 : 2);
  const wave=k*(big ? 42+126*out : 12+79*out);
  const central=k*(big ? 65 : 39)*(still ? .64 : 1-.74*t);
  f.draw('cloud',x,y,central*1.7,central*1.7,.58*fade,0,0x26164e);
  f.draw(big ? 'orbit' : 'ring',x,y,wave*1.16,wave*1.16,.78*fade,-turn,shade);
  f.draw('orbit',x,y,wave*.84,wave*.84,.83*fade,turn,rim);
  f.draw('core',x,y,central,central,.76*fade,0,shade);
  if (still) return;
  f.draw('star',x,y,central*1.42,central*.8,.59*fade*fade,turn-.29,rim);
  for(let i=0;i<spokes;i++) {
    const a=i*TAU/spokes+.26+turn*(i%2 ? .35 : -.18), s=i%2?1:.7;
    const r=k*(big ? 23+59*s*out : 10+53*s*out),dx=cos(a)*r,dy=sin(a)*r;
    const len=k*fade*(big ? 48 : 35)*s, tint=i%2 ? rim : shade;
    f.draw('chip',x+dx,y+dy,len*.43,len,.86*fade,a+PI/2+turn*.24,tint);
    if (big) f.draw('wisp',x+dx*.87,y+dy*.87,len*1.13,len*.5,sin(PI*t)*fade,a+PI/2,tint);
    else f.draw('star',x+dx*1.2,y+dy*1.2,13*k,14*k,fade*sin(PI*t),a,tint);
  }
}

// The renderer sees bolts before the caster's charge and queued contacts.
// Stage coordinates for this frame, then spend the same 144 pooled sprites
// on the charge, each contact's centre, debris and finally wakes, in order.
const STRIDE=7;
export class ArcaneFrame {
  constructor() {
    this.hits=new Float32Array(STRIDE*LIMIT);
    this.wakes=new Float32Array(STRIDE*LIMIT);
    this.begin();
  }
  begin() { this.h=0; this.w=0; }
  hit(x,y,t,k,hue=0,trim=0) {
    if(this.h>=LIMIT) return;
    const a=this.hits, i=STRIDE*this.h++;
    a[i]=x; a[i+1]=y; a[i+2]=t; a[i+3]=k;
    a[i+4]=hue; a[i+5]=trim;
  }
  wake(x,y,rot,k,hue=0,trim=0,alpha=1) {
    if(this.w>=LIMIT) return;
    const a=this.wakes, i=STRIDE*this.w++;
    a[i]=x; a[i+1]=y; a[i+2]=rot; a[i+3]=k;
    a[i+4]=hue; a[i+5]=trim; a[i+6]=alpha;
  }
  paint(f,now,still=false) {
    if(!this.h && !this.w) return;
    const free=f.cap-f.count;
    const spokes=this.h && !still ? min(10,max(0,Math.floor((free/this.h-HIT_CENTRE)/2))) : 0;
    const spare=free-this.h*(HIT_CENTRE+2*spokes);
    // A special uses its first pair for the second orbit and ring. Both
    // wake designs consume at most 1 + 2*pairs tiles per shot.
    const pairs=this.w && !still ? min(7,max(0,Math.floor((spare/this.w-1)/2))) : 0;
    for(let j=0;j<min(this.w,spare);j++) {
      const a=this.wakes,i=j*STRIDE, phase=still ? 0 : now;
      if (a[i+4]) specialWake(f,a[i],a[i+1],a[i+2],phase,a[i+3],pairs,a[i+6],a[i+4],a[i+5]);
      else boltWake(f,a[i],a[i+1],a[i+2],phase,a[i+3],pairs,a[i+6]);
    }
    for(let j=0;j<this.h;j++) {
      const a=this.hits,i=j*STRIDE;
      arcaneBreak(f,a[i],a[i+1],a[i+2],a[i+3],spokes,a[i+4],a[i+5],still);
    }
  }
}
