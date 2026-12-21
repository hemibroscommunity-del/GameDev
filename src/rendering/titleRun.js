/* v2.3.7437. The title and the join screen share one performance. The world
   advances 1,200 units/s. A stride covers 800 units, 24 strides in 16 seconds.
   Coordinates are +x right, +y down and +z toward the viewer. */
const { sin, cos, PI, sqrt, hypot, atan2, max } = Math;
const TAU = 2 * PI;
const steel = ['#ff6627','#65d6ff','#127de9','#9d84ff','#4fcd90','#cd9766',
  '#a1e943','#89efdd','#902bfc','#ffbc23','#7334e4','#ffc32d'];

const chest = [0,0,250,366], sleeve = [252,0,182,234], cuff = [261,196,101,129];
const fist = [436,0,226,242], blade = [0,368,358,364];
const thigh = [360,368,138,278], shin = [665,368,115,207];
const boot = [665,548,115,100], tread = [508,599,145,53];

function piece(g, sheet, rect, x, y, width, height, angle = 0, ax = .5, ay = .5) {
  g.save();
  g.translate(x,y);
  g.rotate(angle);
  g.scale(width / rect[2], height / rect[3]);
  g.drawImage(sheet, ...rect, -rect[2]*ax, -rect[3]*ay, rect[2], rect[3]);
  g.restore();
}

function project(x,y,z) {
  const scale = 960/(960-z);
  return { x:400+x*scale, y:528+(y-528)*scale, scale };
}

// Swing path in world space. Phase, depth and depth velocity, sole clearance
// and lift velocity. The two end tangents match the road at push-off and strike.
const swing = [
  [.30, -140, -800,   0,    0],
  [.42, -184,  500,  53,  625],
  [.59,   -5,  760, 124,  177],
  [.79,  132,  535,  95, -425],
  [.91,  152, -390,  44, -700],
  [1,    100, -800,   0,    0],
];
function arc(phase, col) {
  let i=1;
  while (phase>swing[i][0]) i++;
  const a=swing[i-1], b=swing[i], span=b[0]-a[0];
  const t=(phase-a[0])/span, u=1-t;
  return a[col]*u*u*(1+2*t)+b[col]*t*t*(1+2*u)
    +span*t*u*(u*a[col+1]-t*b[col+1]);
}

function foot(side,phase) {
  const planted = phase<.30;
  const depth = planted ? 100-800*phase : arc(phase,1);
  const height = planted ? 0 : arc(phase,3);
  // No lateral slip under load. Let the ankle clear the other leg in recovery.
  const lane = side*(53+30*(planted ? 0 : sin(PI*(phase-.30)/.70)**2));
  const ground = project(lane,740,depth);
  return { ...ground, side, phase, depth, height, lane, planted, lift:height*ground.scale };
}

// The scene uses the very same footprint for contact shadows and dust.
export function runnerFeet(time) {
  const phase = (time*1.5)%1;
  return [foot(-1,phase),foot(1,(phase+.5)%1)];
}

// v2.3.7478. The camera backs up with the runner. During stance each
// boot recedes 1200 units/s. The stone beneath it must keep the same
// texture coordinate as 960/scale grows, including across the loop seam.
export function roadTexturePosition(scale, time) {
  const sample = 1.8 - 960 / (1200 * scale) + time;
  return sample - Math.floor(sample);
}

function leg(g,metal,foot,x,y) {
  const { side,phase,depth,height,lane }=foot;
  const step=phase*TAU;
  const hx=x+side*47, hz=15*cos(step+.73);
  const hip=project(hx,y,hz);
  // Bend the knee toward the lens. The two fixed bone lengths intersect on
  // a circle around the hip-to-ankle axis. A little outward rotation keeps
  // each knee tracking over its own foot as the pelvis turns.
  const kx=.55*hx+.45*lane+6*side;
  const thigh2=156**2-(kx-hx)**2, shin2=152**2-(kx-lane)**2;
  const dy=701-height-14*max(0,sin(step-1))-y, dz=depth-hz;
  const d=hypot(dy,dz), along=(thigh2-shin2+d*d)/(2*d);
  const bend=sqrt(max(0,thigh2-along*along));
  const knee=project(kx,y+(dy*along-dz*bend)/d,hz+(dz*along+dy*bend)/d);
  const bottom=foot.y-foot.lift;
  const rise=sin(max(0,phase-.62)*PI/.38)**2;
  const toe=bottom-22*rise;
  const roll=-atan2(foot.x-knee.x,max(85,bottom-knee.y));
  // The same articulated boot all the way around. Its heel disappears
  // behind the knee as it folds, and the tread rolls into view at extension.
  const width=93*foot.scale;
  const ankle=68*foot.scale;
  const reach=hypot(foot.x-knee.x,toe-knee.y);
  piece(g,metal,shin,foot.x+ankle*sin(roll),toe-ankle*cos(roll),
    side*93*knee.scale,max(51,reach-ankle+41*knee.scale),roll,.52,.94);
  if (rise>0) piece(g,metal,tread,foot.x,bottom,side*width*.84,31*rise,roll,.5,1);
  piece(g,metal,boot,foot.x,toe,side*width,79*foot.scale,roll,.52,.95);
  const length=max(0,knee.y-hip.y);
  const angle=-atan2(knee.x-hip.x,100+length);
  piece(g,metal,thigh,knee.x,knee.y,side*108*knee.scale,
    max(142*knee.scale,length+82*knee.scale),angle,.52,.77);
}

function arm(side,theta,x,y) {
  // Opposite shoulder and hip come forward together. Swing two rigid links
  // about the shoulder and elbow. The sword arm has a shorter return arc.
  const pump=side*cos(theta+.82);
  const upper=-.43+.68*pump;
  const lower=1.39+(side<0 ? .49 : .84)*side*cos(theta+.61);
  const sx=x+side*97, sy=y-151-6*pump, sz=32*pump;
  const out=(side<0 ? 45 : 73)-6*pump, inward=side<0 ? -11 : 32+16*pump;
  const arm=sqrt(133**2-out**2), reach=sqrt(119**2-inward**2);
  const ex=sx+side*out, ey=sy+arm*cos(upper), ez=sz+arm*sin(upper);
  const hand=project(ex-side*inward,ey+reach*cos(lower),ez+reach*sin(lower));
  return { side, pump, shoulder:project(sx,sy,sz), elbow:project(ex,ey,ez), hand };
}

function upperArm(g,metal,{side,shoulder,elbow}) {
  const dx=elbow.x-shoulder.x, dy=elbow.y-shoulder.y;
  const tilt=-atan2(dx,dy)-side*.26;
  piece(g,metal,sleeve,shoulder.x,shoulder.y,side*130*shoulder.scale,
    1.52*hypot(dx,dy),tilt,.55,.32);
}

function forearm(g,metal,{side,pump,elbow,hand},theta) {
  const dx=hand.x-elbow.x, dy=hand.y-elbow.y;
  const distance=hypot(dx,dy);
  g.save();
  g.translate(elbow.x,elbow.y);
  g.rotate(-atan2(dx,dy));
  const r=33*elbow.scale;
  g.beginPath();
  g.arc(0,0,r,PI,TAU);
  g.lineTo(r,distance);
  g.lineTo(-r,distance);
  g.clip();
  piece(g,metal,cuff,0,0,side*2*r,distance+r,0,.55,r/(distance+r));
  g.restore();
  if (side<0) {
    const w=224*hand.scale;
    const pitch=.24-.135*cos(theta+.21);
    piece(g,metal,blade,hand.x,hand.y,w,w*364/358,pitch,.772,.772);
  } else {
    const w=(89+6*pump)*hand.scale;
    piece(g,metal,fist,hand.x,hand.y,w,w*242/226,-.21-.14*pump,.5,.50);
  }
}

function mantle(g,theta,x,y) {
  const wave=sin(2*theta-.7), tail=sin(2*theta-2.2);
  const drift=30*sin(theta-.85), tip=41*sin(theta-1.9);
  g.save();
  g.translate(x,y-170);
  const cloth=g.createLinearGradient(-215,0,215,30);
  ['#bd5de5','#651c89','#200c45','#461671','#1a0c3f','#74259a','#d863cc']
    .forEach((c,i)=>cloth.addColorStop(i/6,c));
  g.beginPath();
  g.moveTo(-78,0);
  g.bezierCurveTo(-140,35,-139,100,-209+drift,149+15*wave);
  g.quadraticCurveTo(-228+drift,195,-209+tip,287+21*tail);
  g.bezierCurveTo(-124+drift,213+25*wave,-116,343+24*tail,tip,295+20*tail);
  g.bezierCurveTo(99,267,127+drift,188-22*wave,223+tip,260-18*tail);
  g.bezierCurveTo(184+drift,104-15*wave,179,65,78,0);
  g.closePath();
  g.fillStyle=cloth;g.fill();
  g.strokeStyle='#f4b745';g.lineWidth=5;g.stroke();
  // The folds trail the shoulders. Offset the creases as the wave travels
  // toward the hem and keep the gold piping clear.
  g.clip();
  for (const side of [-1,1]) {
    g.save();
    g.scale(side,1);
    g.beginPath();
    g.moveTo(81,12);
    g.bezierCurveTo(148,108,144+drift*side,161,178+tip*side,288);
    g.quadraticCurveTo(129+drift*side,190,130,203+12*tail);
    g.lineTo(81,12);
    g.fillStyle='#20073f88';g.fill();
    g.beginPath();
    g.moveTo(114,62);
    g.bezierCurveTo(205+drift*side,141,161,184,214+tip*side,288);
    g.quadraticCurveTo(196+drift*side,202,114,62);
    g.fillStyle='#e28aea47';g.fill();
    g.restore();
  }
  g.restore();
}

export function drawRunner(g,metal,heads,time,outfit) {
  const feet=runnerFeet(time), theta=feet[0].phase*TAU;
  const x=-15*cos(theta-.74), y=437+15*cos(2*theta-1.6);
  const roll=-.086*cos(theta+.63);
  const left=arm(-1,theta,x,y), right=arm(1,theta,x,y);
  mantle(g,theta,400+x,y);
  upperArm(g,metal,left);
  upperArm(g,metal,right);
  const width=226*cos(.20*cos(theta+.82));
  piece(g,metal,chest,400+x+28*roll,y-78,width,304,roll);
  for (const foot of feet) leg(g,metal,foot,x,y);
  // Tassets cover the thigh roots while the knees drive up in front.
  piece(g,metal,[0,0,250,232],400+x+28*roll,y-78,width,304*232/366,roll,.5,183/232);
  forearm(g,metal,left,theta);
  forearm(g,metal,right,theta);
  const face=[(outfit%4)*288, Math.floor(outfit/4)*268,288,268];
  piece(g,heads,face,400+x-6*sin(theta),286+10*cos(2*theta-1.90),
    265,247,.037*sin(theta-.52),.5,.965);
}

// A single transparent buffer is retinted only at the change of equipment.
// Gold details stay bright. The face is never tinted with the steel.
export function dress(armor,buffer,index) {
  const g=buffer.getContext('2d');
  g.clearRect(0,0,buffer.width,buffer.height);
  g.drawImage(armor,0,0);
  g.globalCompositeOperation='source-atop';
  g.globalAlpha=.22;
  g.fillStyle=steel[index];g.fillRect(0,0,buffer.width,buffer.height);
  g.globalAlpha=1;
  g.globalCompositeOperation='source-over';
}
