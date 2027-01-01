import {plainSource} from './plain.mjs';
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
