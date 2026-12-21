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
    case 'liquid':
      path(shapes.liquid,gradient('#169dea','#0651a9','#18cbff'),'#b6ffff',3);
      path(shapes.liquidGlints,null,'#82f7ff',4);
      break;
    case 'surf':
      path(shapes.surf,gradient('#fff','#3fe8ff','#078fe6','#043bb8'),'#bafaff',3);
      path(shapes.surfCrest,'#84efff');
      path(shapes.foam,null,'white',4);
      break;
    case 'drop':
      path(shapes.drop,gradient('#deffff','#1ad9ff','#1750bc'),'#baedff',3);
      path(shapes.dropShine,null,'white',7);break;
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
const names = 'liquid surf drop fire ice rock bubble petal leaf bolt wisp void chip ring orbit core star cloud'.split(' ');
const cells = Object.create(null);
function warm() {
  if (cells.liquid || typeof document === 'undefined') return;
  const canvas=document.createElement('canvas');
  canvas.width=6*C; canvas.height=3*C;
  const g=canvas.getContext('2d');
  if (!g || typeof Path2D === 'undefined') return;
  names.forEach((name,i)=>{
    g.save();g.translate((i%6+.5)*C,(Math.floor(i/6)+.5)*C);
    paint(g,name);g.restore();
  });
  // Centre of the opaque core tile in row 3, column 4.
  witnessCanvas(canvas, C*3.5, C*2.5);
  const source=Texture.from(canvas).source;
  keepAsImage(source,Cache);
  names.forEach((name,i)=>{
    cells[name]=new Texture({source,frame:new Rectangle(i%6*C,Math.floor(i/6)*C,C,C)});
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
    if (!(a>.015 && w>0 && h>0) || !cells[name] || this.count>=this.cap) return;
    let sp=this.box.children[this.count++];
    if (!sp) {
      sp=new Sprite(cells[name]);
      sp.anchor.set(.5);
      this.box.addChild(sp);
    }
    sp.visible=true; sp.texture=cells[name]; sp.position.set(x,y);
    sp.scale.set(w/C,h/C);sp.rotation=angle;sp.alpha=Math.min(1,a);sp.tint=tint;
  }
  end() {
    for (let i=this.count;i<this.peak;i++) this.box.children[i].visible=false;
    this.peak=this.count;
    this.box.visible=!!this.count;
  }
  clear() { this.begin(); this.end(); }
}
