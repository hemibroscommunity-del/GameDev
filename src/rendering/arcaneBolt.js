// v2.3.7175. All positions come from the live staff gem, rendered projectile
// and its contact point. No extra wind-up or change to the projectile clock.
const { sin, cos, PI, min, max }=Math;
const TAU=PI*2;
export function gatherLight(f,x,y,now,c,strength) {
  const spin=now*.005, breath=sin(now*.016);
  const R=17+15*c+breath*1.3;
  const d=9+23*c+breath*2;
  f.draw('core',x,y,d,d,strength);
  f.draw('orbit',x,y,2*R,2*R,(.45+.54*c)*strength,spin);
  f.draw('orbit',x,y,1.45*R,1.45*R,.9*c*strength,-spin*1.37,0xc191ff);
  for(let i=0;i<6;i++) {
    const u=(now/550+i/6)%1, a=i*TAU/6+spin+1.2*u;
    const r=R*(1.55-1.33*u), w=sin(PI*u)*strength;
    f.draw('chip',x+cos(a)*r,y+sin(a)*r,6+5*c,8+c*12,w,a-1);
  }
  f.draw('star',x,y,d*1.35,d,.88*c*strength,-.48);
}
export function boltWake(f,x,y,rot,now,k) {
  const dx=cos(rot),dy=sin(rot);
  for(let i=1;i<=7;i++) {
    const s=1-i/8, z=sin(now*.022-i*.55)*5*k;
    const u=x-dx*i*5*k,v=y-dy*i*5*k;
    f.draw('core',u+z*dy,v-z*dx,19*k*s,12*k*s,.81*s,rot);
    f.draw('cloud',u-z*dy,v+z*dx,18*k*s,9*k*s,.92*s,rot,0xdf9cff);
  }
  f.draw('orbit',x,y,35*k,25*k,.96,rot+now*.015);
}
export function arcaneBreak(f,x,y,t,k) {
  const out=1-(1-min(1,t*1.8))**3,fade=max(0,1-t);
  const wave=86*k*out;
  f.draw('ring',x,y,wave*1.32,wave*1.32,.82*fade*fade,0,0x73efff);
  f.draw('orbit',x,y,wave,wave,fade,t*2,0xddafff);
  for(let i=0;i<10;i++) {
    const a=i*TAU/10+.26, s=i%2?1:.7;
    const r=k*(10+58*s*out),dx=cos(a)*r,dy=sin(a)*r;
    const len=k*fade*(i%2?44:30);
    f.draw('chip',x+dx,y+dy,len*.27,len,min(1,fade*1.7),a+PI/2+t*.42);
    f.draw('star',x+dx*1.2,y+dy*1.2,13*k,14*k,fade*sin(PI*t),a);
  }
  const spark=k*max(0,1-t*2);
  f.draw('core',x,y,67*spark,67*spark,fade);
  f.draw('star',x,y,154*spark,75*spark,.97,-.29);
  f.draw('star',x,y,53*spark,125*spark,.91,-.29);
}
