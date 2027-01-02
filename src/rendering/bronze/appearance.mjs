import {starterShown,starterSnapshot} from './starter.mjs'
import {plainSource,plainLook,drawPlain,bitmap} from './plain.mjs';
import { NEWBRO } from '../newBro.js';
import { getSkin, getPants, getShoes, localBodyArt } from '../playerSkins.js';
import { getShirtArt, artHasInk } from '../traits/playerArt.js';
import { getShirt } from '../traits/shirtCatalog.js';
import { getHair } from '../traits/hairCatalog.js';
import { getFacialHair } from '../traits/facialHairCatalog.js';
import { getCape } from '../traits/capeCatalog.js';
import { getSpecies } from '../traits/speciesCatalog.js';
import { getHeadwear } from '../traits/headwearCatalog.js';
import { getShirtColor } from '../traits/shirtColorCatalog.js';
import { getEyewear } from '../traits/eyewearCatalog.js';
import { getEyeColor } from '../traits/eyeColorCatalog.js';
import { getEyeStyle } from '../traits/eyeStyleCatalog.js';
import { getHairColor } from '../traits/hairColorCatalog.js';
import { getHatColor } from '../traits/hatColorCatalog.js';
import { getEyewearColor } from '../traits/eyewearColorCatalog.js';
import {getEquip, TRYON} from '../gearCatalog.js';
import {getBuildHeight, getBuildFrame} from '../traits/buildCatalog.js';
import {getFacialHairColor} from '../traits/facialHairColorCatalog.js';
import {gearArtSafe, gearTint} from '../gearVariants.js';

export function currentLook() {
  const unarmored=plainSource && getEquip('chest')==='none' && getEquip('legs')==='none';
  if (!NEWBRO || TRYON !== null || getBuildHeight()!=='average' || getBuildFrame()!=='medium' ||
      localBodyArt(false) || artHasInk(getShirtArt('front')) || artHasInk(getShirtArt('back')) ||
      [getHairColor(),getHatColor(),getEyewearColor(),getFacialHairColor()].some(v=>v!=='default') ||
      (!unarmored && (
      gearArtSafe('chest',getEquip('chest'))!=='steelplate' || gearArtSafe('legs',getEquip('legs'))!=='steelgreaves' ||
      gearTint(getEquip('chest'))!==0xff9e58 || gearTint(getEquip('legs'))!==0xff9e58))) return null;
  return [getSkin(),getPants(),getShoes(),getEyeColor(),getShirtColor(),getShirt(),getEyeStyle(),getEyewear(),
    getHeadwear(),getHair(),getFacialHair(),getCape(),getSpecies(),getEquip('shirt'),getEquip('legs'),getEquip('chest'),getEquip('shoulders')].join('/');
}


// Local-only mirrors of the selected starter. Never apply the local face to a peer.
function validStarter(){
  const look=starterShown().endsWith('plate')?plainLook.replace('/tshirt/none/none/','/tshirt/coppergreaves/copperplate/'):plainLook
  return starterShown()&&plainSource&&currentLook()===look
}
export async function starterFigure(canvas,dir,signal,scale){
  if(!validStarter())return false
  if(starterShown()!=='plain')return starterSnapshot(canvas,256*scale,false,signal)
  const h=plainSource.headings[dir==='southwest'?6:4]
  if(dir!=='southwest'&&dir!=='south')return false
  // Reuse the panel canvas. Keep its registered idle if the portrait read times out.
  const preview=starterSnapshot(canvas,256*scale)
  if(!preview){
    canvas.__pseq=(canvas.__pseq||0)+1
    canvas.width=canvas.height=256*scale
  }
  const token=canvas.__pseq
  const valid=()=>starterShown() && currentLook()===plainLook && canvas.__pseq===token
  const ready=await drawPlain(h,canvas,signal,valid).catch(()=>false)
  if(!ready||signal.aborted)return preview && valid()
  canvas.__btPainted=true
  return true
}

export async function starterFace(cv,signal){
  if(!validStarter())return null
  const p=plainSource.headings[4].portrait
  const image=await bitmap(p,signal).catch(()=>null)
  if(!image){
    return !signal.aborted && currentLook()===plainLook && starterSnapshot(cv,144,true)?cv.toDataURL():null
  }
  try{
    if(signal.aborted||!validStarter())return null
    cv.width=cv.height=144
    // Cropped from the registered 336 x 910 south portrait, hairline to collar.
    if(p.w!==336||p.h!==910)return null
    cv.getContext('2d').drawImage(image,96,0,144,144,0,0,144,144)
    return cv.toDataURL()
  }finally{image.close()}
}
