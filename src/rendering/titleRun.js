/* v2.3.7175. The title and the join screen share one performance. The ground
   and sky loop after 16 seconds (24 strides). Twelve painted heads each
   include the hair under and over their accessories. No separate hat pass. */
const TAU = 2 * Math.PI;
const { sin, cos, PI } = Math;
const steel = ['#ff6627','#65d6ff','#127de9','#9d84ff','#4fcd90','#cd9766',
  '#a1e943','#89efdd','#902bfc','#ffbc23','#7334e4','#ffc32d'];

const chest = [0,0,250,366], sleeve = [252,0,182,338], palm = [436,0,226,242];
const blade = [0,368,358,364], thigh = [360,368,138,278], sole = [500,368,163,288];
const boot = [665,368,115,280], folded = [664,0,178,250];

function piece(g, sheet, rect, x, y, width, height, angle = 0, ax = .5, ay = .5) {
  g.save();
  g.translate(x,y);
  g.rotate(angle);
  g.scale(width / rect[2], height / rect[3]);
  g.drawImage(sheet, ...rect, -rect[2]*ax, -rect[3]*ay, rect[2], rect[3]);
  g.restore();
}

// Hip -> knee -> foot. 0 is heel strike. During stance the planted foot
// recedes with the stones, then folds up behind the knee before the next kick.
// Each row is knee lift, toe lift, sideways splay and depth (1 at the lens).
const stride = [
  [12, 0,  1,.76], [5, 12, -8,.49], [0, 36,-11,.16], [3, 72,-5,0],
  [18,121,5,.02], [46,150,9,.10], [86,151,5,.31], [114,127,0,.59],
  [117,107,-6,.82], [91,80,-5,1], [54,49,-2,1], [27,20, 1,.90],
];
function joint(phase,k) {
  const n = stride.length, i = Math.floor(phase*n), t = phase*n-i;
  const a=stride[(i+n-1)%n][k], b=stride[i%n][k], c=stride[(i+1)%n][k], d=stride[(i+2)%n][k];
  return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
}

function leg(g, metal, sign, phase, bounce) {
  const lift = joint(phase,0), kick = joint(phase,1), z = joint(phase,3);
  const hip = 51*sign, knee = sign*(59+z*18+joint(phase,2));
  const ky = 570-lift, foot = sign*(52+z*33+joint(phase,2)*1.8);
  const ground = 753-kick-bounce;
  // Foreshortening changes the visible length of the thigh, not the width of the knee.
  if (phase >= .24 && phase < .52) {
    piece(g,metal,folded,knee,ky-41,sign*135,ground-ky+64,sign*.16,.35,0);
  } else {
    const toeUp = phase > .56 && phase < .965;
    const w = (toeUp ? 94 : 77) + z*(toeUp ? 68 : 28);
    piece(g,metal,toeUp ? sole : boot,knee,ky-33,sign*w,ground-ky+36,
      -Math.atan2(foot-knee,ground-ky+33),.5,0);
  }
  piece(g,metal,thigh,hip,406,sign*(87+21*z),ky-406+56,-Math.atan2(knee-hip,ky-406),.5,0);
}

function arm(g,metal,sign,pump) {
  const reach = (1+pump)/2;
  const sx = sign*(91-6*pump), sy = 289-4*pump;
  const hx = sign*(182+21*reach), hy = 425-117*reach;
  // Point the cuff at the grip. Shoulder and elbow remain behind the gauntlet.
  const tilt = Math.atan2(sy-hy, Math.abs(hx-sx)) + PI/2;
  piece(g, metal,sleeve,sx,sy,sign*(109+21*reach),Math.hypot(hx-sx,hy-sy)*1.41,
    -sign*(tilt+.24),.55,.20);
  if (sign < 0) {
    const w = 283+79*reach;
    piece(g,metal,blade,hx,hy,w,w,.24+.18*reach,.80,.78);
  } else {
    const w = 97+90*reach;
    piece(g,metal,palm,hx,hy,w,w*1.07,.19+.29*pump,.30,.67);
  }
}

function mantle(g,phase) {
  const lift = 33*sin(phase*2+.6), sway = 31*sin(phase);
  const cloth=g.createLinearGradient(-248,0,218,25);
  ['#be56e5','#5e1888','#230e49','#481479','#210c4b','#762aa7','#eb77d7']
    .forEach((c,i)=>cloth.addColorStop(i/6,c));
  g.beginPath();
  g.moveTo(0,263);
  g.bezierCurveTo(-135,230,-160,208+lift,-271+sway,297+lift);
  g.bezierCurveTo(-189,277+lift,-247,432,-232+sway,491+lift);
  g.bezierCurveTo(-122,424,-132,599+lift,23,551-lift);
  g.bezierCurveTo(119,520,125,392,233+sway,458-lift);
  g.bezierCurveTo(156,328,220,301-lift,178,271-lift);
  g.quadraticCurveTo(100,218,0,263);
  g.fillStyle=cloth;g.fill();
  g.strokeStyle='#f4b745';g.lineWidth=5;g.stroke();
}

export function drawRunner(g, metal, heads, time, outfit) {
  const phase = (time*1.5)%1, angle = phase*TAU;
  const bounce = 13*cos(2*angle-1.1), pump = cos(angle+.84);
  g.save();
  g.translate(406+14*pump, bounce);
  mantle(g,angle);
  const near = pump > 0 ? 1 : -1;
  leg(g,metal,-near,near>0 ? (phase+.5)%1 : phase,bounce);
  arm(g,metal,near,-Math.abs(pump));
  piece(g,metal,chest,0,361,218,297,.074*sin(angle+.6));
  leg(g,metal,near,near>0 ? phase : (phase+.5)%1,bounce);
  // Belt and faulds cross the hip, the raised knee passes in front.
  piece(g,metal,[0,0,250,279],0,361,218,226.5,.074*sin(angle+.6),.5,183/279);
  arm(g,metal,-near,Math.abs(pump));
  const face=[(outfit%4)*288, Math.floor(outfit/4)*268,288,268];
  piece(g,heads,face,-4+5*sin(angle),287+3*cos(angle*2),265,247,-.045*sin(angle-.5),.5,.965);
  g.restore();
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
