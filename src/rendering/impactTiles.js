/* v2.3.7175. Small shared sprite atlas. Generate it once on renderer setup,
   never draw to a canvas or upload a texture during a hit. */
import { Container, Sprite, Rectangle, Texture, Cache } from 'pixi.js';
import { witnessCanvas } from './canvasWitness.js';
import { impactPaths as shapes } from '../data/impactPaths.js';
import { keepAsImage } from './keepAsImage.js';
const C = 96;
function paint(g, name) {
  const tau = 2*Math.PI;
  function path(p, fill, stroke, width=2) {
    const shape = new Path2D(p);
    if (fill) { g.fillStyle=fill; g.fill(shape); }
    if (stroke) { g.strokeStyle=stroke; g.lineWidth=width; g.stroke(shape); }
  }
  function gradient(...colors) {
    const a = g.createLinearGradient(0,-44,0,44);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
    return a;
  }
  function halo(...colors) {
    const a=g.createRadialGradient(0,0,0,0,0,45);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
    g.fillStyle=a; g.fillRect(-45,-45,90,90);
  }
  g.lineJoin='round';g.lineCap='round';
  switch (name) {
    // v2.3.6227. A torn, fast-moving edge. Its narrow end trails the piece.
    case 'streak':
      path(shapes.streak,'#ffffffad');
      path(shapes.streakEdge,'#fff');
      break;
    case 'cobalt':
      path(shapes.cobalt,
        gradient('#072eec00','#067dffde','#03cffa','#e9ffff'));
      path(shapes.cobaltHeart,gradient('#64c9ff00','#9afaff','#ffffff'));
      break;
    case 'fault':
      path(shapes.fault,'#141015ba');
      path(shapes.faultEdge,null,'#e4dae375',1.6);
      break;
    case 'cut':
      path(shapes.cut,'#ffffffcc');
      path(shapes.cutEdge,'#fff');
      break;
    case 'embers':
      path(shapes.embers,'#fff');
      break;
    case 'fire':
      path(shapes.fire,gradient('#ff360078','#fa390b','#ffba12','#fff8a0'));
      path(shapes.fireHeart,gradient('#ff7d00','#ffdc3f','#ffffdc'));break;
    case 'ice':
      path(shapes.ice,gradient('#ffffff','#39c5ff','#153fc5'),'#cdffff',3);
      path(shapes.iceFaces,'#dbfbff');
      path(shapes.iceShade,'#2b8df3');break;
    case 'rock':
      path(shapes.rock,gradient('#e6b074','#986843','#372037'),'#381e21',5);
      path(shapes.rockTop,'#ffe1a4');
      path(shapes.rockShade,'#593637');break;
    case 'bubble':
      halo('#236a3f','#50a832','#b9ff2b','#dfffef','#70e80600');
      path(shapes.bubbleShine,null,'#ffffff',7);break;
    case 'petal':
      path(shapes.petal,gradient('#ffffff','#ffcfe2','#ff83ae'),'#ffe8c8');
      path(shapes.petalRidge,'#ff9db3');break;
    case 'leaf':
      path(shapes.leaf,gradient('#c8ff65','#43d335','#126622'),'#144e31',3);
      path(shapes.veins,null,'#ecff93',4);break;
    case 'bolt':
      path(shapes.bolt,null,'#7827e9',12);
      path(shapes.forks,null,'#f9eaff',4);break;
    case 'wisp':
      path(shapes.wisp,gradient('#ffffff','#deffff','#87b1ff00'));break;
    case 'void':halo('#090119','#0c0327','#301158','#bb73ff','#33106900');break;
    case 'chip':
      path(shapes.chip,gradient('#ffffff','#71f7ff','#b79bff','#4c17de'),'#f7faff');
      path(shapes.chipFace,'#ffffffad');break;
    case 'ring':
      g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.arc(0,0,41,0,tau);g.stroke();break;
    case 'orbit':
      for (let i=0;i<3;i++) {
        g.rotate(tau/3);
        path(shapes.orbit,'#f4fcff');
        path(shapes.orbitGem,'#8aeaff','white',2);
      }break;
    case 'core': halo('#fff','#e0ffff','#6dd6ff','#825aff','#5b24dd70','#4500a500');break;
    case 'star': halo('#fff','#ffffff77','#ffffff00');
      path(shapes.star,'#ffffff');break;
    case 'cloud':halo('#fff','#ffffffcf','#ffffff78','#ffffff00');break;
  }
}
const cols = 5;
const names = 'fire ice rock bubble petal leaf bolt wisp void chip ring orbit core star cloud streak cobalt fault cut embers'.split(' ');
const cells = Object.create(null);
function warm() {
  if (cells.core || typeof document === 'undefined') return;
  const canvas=document.createElement('canvas');
  canvas.width=cols*C; canvas.height=Math.ceil(names.length/cols)*C;
  const g=canvas.getContext('2d');
  if (!g || typeof Path2D === 'undefined') return;
  names.forEach((name,i)=>{
    g.save();g.translate((i%cols+.5)*C,(Math.floor(i/cols)+.5)*C);
    paint(g,name);g.restore();
  });
  const core=names.indexOf('core');
  witnessCanvas(canvas, (core%cols+.5)*C, (Math.floor(core/cols)+.5)*C);
  const source=Texture.from(canvas).source;
  keepAsImage(source,Cache);
  names.forEach((name,i)=>{
    cells[name]=new Texture({source,frame:new Rectangle(i%cols*C,Math.floor(i/cols)*C,C,C)});
  });
}
export class ImpactTiles {
  constructor(parent, cap, label) {
    warm();
    this.box=new Container();
    this.box.label=label;
    this.box.eventMode='none';
    parent.addChild(this.box);
    this.cap=cap;
    this.count=0;
    this.peak=0;
  }
  begin() { this.count=0; }
  draw(name,x,y,w,h,a,angle=0,tint=0xffffff) {
    const tex=typeof name==='string' ? cells[name] : name;
    if (!(a>.015 && w>0 && h>0) || !tex || this.count>=this.cap) return;
    let sp=this.box.children[this.count++];
    if (!sp) {
      sp=new Sprite(tex);
      sp.anchor.set(.5);
      this.box.addChild(sp);
    }
    sp.visible=true; sp.texture=tex; sp.position.set(x,y);
    sp.scale.set(w/tex.width,h/tex.height);sp.rotation=angle;sp.alpha=Math.min(1,a);sp.tint=tint;
  }
  end() {
    for (let i=this.count;i<this.peak;i++) this.box.children[i].visible=false;
    this.peak=this.count;
    this.box.visible=!!this.count;
  }
  clear() { this.begin(); this.end(); }
}
