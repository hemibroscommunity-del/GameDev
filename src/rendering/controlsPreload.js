/* ═══ v2.3.3018: THE TOUCH CONTROLS' PICTURES, ON THE GATE ═══
 *
 * CLAUDE.md's preloading LAW applied to the controls' new look (the owner's
 * mockup: a picture on every button, controlSkin.jsx).  They are DOM images,
 * not Pixi textures -- the same case gestureCuePreload.js makes for the
 * harvest cue's mini tools, and the same reason this file exists: a later
 * reader assumes a DOM picture was forgotten.
 *
 * Why they would NOT already be warm:
 *   - the attack disc keeps all of its pictures in the DOM and shows one by
 *     an attribute (controlSkin's RDISC_ICONS), and a picture is decoded the
 *     first time it is PAINTED -- so the first fight with a bow, the first
 *     tree, the first campfire would each decode on the frame the disc
 *     switched to it, mid-play;
 *   - the hero icons (sword, bow, staff, boot) are otherwise drawn only by the
 *     Character sheet, which a player may never have opened, and the skill
 *     icons only by the Skills panel;
 *   - the wood shield is a Pixi texture to the world renderer, which is not
 *     the browser's image cache an <img> reads from.
 * The controls appear at the moment the player is looking at them (a monster
 * walked into range), so a blank first frame there is the regression the law
 * names.
 *
 * decode() rather than onload, and the Images are HELD, for the reasons
 * levelUpBurstPreload.js gives: decode() means there is a bitmap to paint, and
 * an unreferenced decoded image is collectable under memory pressure.
 * (The whirlwind, starburst, bash burst and burst nova were SVG drawn in code,
 * nothing to fetch; since v2.3.3279 they are the owner's pictures, warmed
 * here with their grey copies.)
 */
import { ICON_URL, RDISC_ICONS, ABILITY_ART_URLS, WPN_PILL_ICONS, TALK_PILL_URL, PAD_ART_URLS } from '../ui/panels/controlSkin.jsx';
import { smallIconDomUrls } from '../data/smallIcons.js';   /* v2.3.3279: the owner's small icons */
import { quickEatIconUrls } from '../data/foodIcons.js';   /* v2.3.3260: the quick-eat button's food */
import { OWNER_ICON } from '../data/ownerIcons.js';   /* v2.3.3481: the trade request's handshake */
import { warmOnce } from './warmOnce.js';   /* v2.3.4652 */
import { HUD_ART_URLS } from '../game/hudArt.js';   /* v2.3.6787: the character HUD's pieces */
import { VITAL_ICONS } from '../data/vitalIcons.js';   /* v2.3.6923: the bars under the HUD (card OG PR 2) */
import { HUD_FRAME_URL, HUD_FACE_URL, barsOutLive, hudFrameLive } from '../game/topBar.js';   /* v2.3.6930: the framed HUD (card OG part 9) */
import { ui2FrameOn } from '../ui/mobile/ui2Frame.js';
import { foldPictureUrls } from '../ui/mobile/dash/foldArrowSwitch.js';   /* v2.3.6949: the band's fold arrow (card OG part 29); v2.3.6954: its plus and minus (part 34) */
/* v2.3.3120: the TRAP pop-up's picture (TrapButton.jsx uses the same string)
   v2.3.3281: the owner's box trap (tools/ui/cut-bag-icons.py), no longer the
   Trapping skill's icon -- the same picture in the bag, on the Woodworker's
   Traps tab and on the TRAP pop-up (docs/ART-WISHLIST.md "Box trap") */
export const TRAP_ICON_URL = '/icons/items/trap-box.webp?v=2.3.4222';

const _held = [];

/* v2.3.4652: once a page, not once a join (warmOnce.js says why); a failed
   warm never fails the gate: the picture fetches at use */
const warm = warmOnce(_held);

export function controlsPreloadUrls() {
  const urls = RDISC_ICONS.map((ic) => ic[1]);
  /* v2.3.3522: the wood shield sprite is no longer the Block button's picture
     (the owner's painted shield is, warmed in ABILITY_ART_URLS below) */
  /* v2.3.4130: Sprint and Jump wear our drawings of the owner's winged foot
     and leaping figure (the winged boot no longer: it stays the Character
     sheet's, loaded with its window); and the weapon pill's six pictures, the
     three weapons in colour and in grey (WeaponPill.jsx) -- the pill is on
     screen from the first frame of play */
  urls.push(ICON_URL.sprint, ICON_URL.jump);
  for (const k of Object.keys(WPN_PILL_ICONS)) urls.push(WPN_PILL_ICONS[k].on, WPN_PILL_ICONS[k].off);
  /* v2.3.3120: the TRAP pop-up's box trap (ui/panels/TrapButton.jsx) -- it
     pops up the moment a monster is targeted, the same moment as the rest */
  urls.push(TRAP_ICON_URL);
  /* v2.3.3260: the QUICK EAT button's pictures (ui/panels/QuickEatButton.jsx)
     -- the bag pictures of every heal eaten at once; it appears the moment a
     hit takes HP off you, the middle of a fight */
  urls.push(...quickEatIconUrls());
  /* v2.3.3279: the owner's ability pictures, lit and grey (controlSkin
     abilityArt), and the small icons the HUD, the party window and the chat
     show (data/smallIcons.js) -- a buff lands, a party forms, a whisper comes
     in the middle of play, never while a loading screen is up */
  urls.push(...ABILITY_ART_URLS, ...smallIconDomUrls());
  /* v2.3.3481: the owner's handshake on the trade request card
     (TradeWindowPanel.jsx), which pops up when another player asks, in the
     middle of play (17 KB decoded).  The owner's other picks sit in windows
     you open, which load their pictures as they open, as every window does */
  urls.push(OWNER_ICON.tradeHandshake.src);
  /* v2.3.6552: the owner's TALK pill (ContextButton.jsx): a data address in
     the script (nothing fetched), decoded here so its first showing under a
     townsperson paints at once */
  urls.push(TALK_PILL_URL);
  /* v2.3.6640: the controller's eighteen pieces (card PAD; public/ui/pad/,
     192 kB of files, 256 colours or fewer): the housings, the stick's ring,
     disc and knob, every button's face and its grey twin -- on screen from
     the first frame of play, a face's twin the moment a state asks */
  urls.push(...PAD_ART_URLS);
  /* v2.3.6949 (card OG part 29): the owner's arrow on the band's fold chip (dash/BandGrip.jsx BandClose;
     public/ui/dashboard/fold-arrow.png, 10 kB, 128 colours): on screen from the first frame of play, the
     one picture both ways (up to open, turned down to close); `?foldarrow=0` the words: not loaded */
  /* v2.3.6954 (card OG part 34): the owner's plus and minus in its place (fold-plus.png 11 kB, fold-minus.png
     10 kB, 128 colours each): BOTH warmed, so the first fold and the first unfold are never blank;
     `?plusminus=0` the arrow alone, `?foldarrow=0` neither */
  urls.push(...foldPictureUrls());
  /* v2.3.6787: the character HUD's seven pieces (card UI3 PR 8; public/ui/hud/,
     19 kB of files, 128 colours): on screen from the first frame of play */
  /* v2.3.6930 (card OG part 9): with no top bar the HUD is the owner's frame (src/ui/hud/HudFrame.jsx;
     public/ui/hud/frame.png, 12 kB, 128 colours), and the seven pieces above are not drawn: not loaded */
  /* v2.3.6934 (card OG part 14): with the bars out to the right the frame is face.png (4 kB, 90 colours: the
     face's frame and the bars' steel plate both), and frame.png is not drawn: not loaded (`?barsout=0` it) */
  if (hudFrameLive(ui2FrameOn())) urls.push(barsOutLive() ? HUD_FACE_URL : HUD_FRAME_URL);
  else urls.push(...HUD_ART_URLS);
  /* v2.3.6923 (card OG PR 2): the HP, MP and EN bars' pictures, under the HUD from the first frame of play
     under the former look (src/ui/hud/HudBelow.jsx; 76 kB of files, small pictures) */
  urls.push(VITAL_ICONS.hp, VITAL_ICONS.mana, VITAL_ICONS.stamina);
  return [...new Set(urls)];
}

export function preloadControls() {
  return Promise.all(controlsPreloadUrls().map(warm));
}
