// v2.3.7175. Register the two painted tools against the actual grip
// in the south stroke. The head of the hammer meets the anvil at frame 5.
import { Container, Sprite, Texture } from 'pixi.js';
import { smithStroke, NEWBRO_SWING_CROWNS, NEWBRO_SWING_TRAIT_MUL } from './newBroSwingFx.js';
import { newBroSwingKey } from './newBro.js';
import { benchTools } from './stallArt.js';

const grip = [null, [47,58,-.56], [48,65,-.27], [42,80,.24], [64,94,1.98], [70,100,2.34]];
const key = newBroSwingKey('south');
const phase = [1, 2, 3, 4, 5, 5, 4, 3, 2];
function figure() {
  const group = new Container();
  group.label = 'forge-stroke';
  // The west-facing stall is to his right. Work into the open paving.
  group.scale.x = -1;
  const add = () => group.addChild(new Sprite(Texture.EMPTY));
  group.body = add(); group.shirt = add();
  group.traits = {hair:add(),beard:add(),species:add(),eyestyle:add(),eyewear:add(),hat:add()};
  group.anvil = add();
  group.hammer = add();
  group.anvil.anchor.set(.5,1);
  group.hammer.anchor.set(.17,.83);
  return group;
}
export function drawSmith(display, look, now, size, placeTraits) {
  const tools = benchTools();
  if (!tools || !NEWBRO_SWING_CROWNS[key]) return false;
  const f = display._folkSkill || figure();
  const fi = phase[Math.floor(now / 58) % phase.length];
  const k = smithStroke(f,look,fi,99*size);
  if (!k) {
    if (!f.parent) f.destroy({children:true});
    return false;
  }
  if (!f.parent) {
    display.addChildAt(f,0);
    display._folkSkill = f;
  }
  const row = NEWBRO_SWING_CROWNS[key];
  const cr = row.crowns[fi];
  const x = (cr[0] - row.fw/2)*k, y = (cr[1] - row.fh)*k;
  placeTraits(f.traits,look,x,y,'south',false,k*NEWBRO_SWING_TRAIT_MUL[key]);
  f.anvil.texture=tools.anvil;
  f.anvil.position.set(22*k,18*k);
  f.anvil.scale.set(56*k/tools.anvil.width);
  const [hx,hy,angle]=grip[fi];
  f.hammer.texture=tools.hammer;
  f.hammer.scale.set(39*k/tools.hammer.width);
  f.hammer.rotation=angle;
  f.hammer.position.set((hx-row.fw/2)*k,(hy-row.fh)*k);
  f.visible=true;
  display._folk.visible=false;
  display._folk._animPose='forge';
  display._folk._animFrame=fi;
  display._walkIdx=fi;
  display._folkSkillAt={pose:'forge',frame:fi,look:true,prop:true,crown:[-x,y]};
  return true;
}
