/* v2.3.7165: MADE by tools/art/figure-render/newbro-stand.py from the owner's
   standing picture (card ART): the new bro standing, one frame a facing,
   measured -- never edit by hand.  Read by ./newBro.js only while ?newbro=1
   is on.  No imports. */
/* from stand-gemini.png: */
/*   south: 256 colours, 200.5 game px tall (x0.0732), 2 fists found below his belt, head fit 0.863 */
/*   southwest: 256 colours, 199.7 game px tall (x0.0722), 2 fists found below his belt, head fit 0.741 */
/*   east: 256 colours, 200.5 game px tall (x0.0731), 1 fist found below his belt (moved -3.2, -3.9: HAND_NUDGE), head fit 0.816 */
/*   northeast: 256 colours, 200.6 game px tall (x0.0730), 2 fists found below his belt, head fit 0.833 */
/*   north: 256 colours, 200.4 game px tall (x0.0732), 2 fists found below his belt, head fit 0.851 */
export const ROWS = {"south":{"crown":36,"feet":223},"southwest":{"crown":36,"feet":223},"east":{"crown":36,"feet":223},"northeast":{"crown":36,"feet":223},"north":{"crown":36,"feet":223}};
export const NECK_ROWS = {"south":81,"southwest":81,"east":81,"northeast":81,"north":79};
export const BODY_ANCHORS = {"newstand-south-0":{"head":{"top":[127,36],"bottom":[127,81],"left":[106,58],"right":[149,58],"center":[127,58],"width":44,"height":46}},"newstand-southwest-0":{"head":{"top":[127,36],"bottom":[127,81],"left":[108,58],"right":[147,58],"center":[127,58],"width":40,"height":46}},"newstand-east-0":{"head":{"top":[127,36],"bottom":[127,81],"left":[108,58],"right":[147,58],"center":[127,58],"width":40,"height":46}},"newstand-northeast-0":{"head":{"top":[127,36],"bottom":[127,81],"left":[108,58],"right":[147,58],"center":[127,58],"width":40,"height":46}},"newstand-north-0":{"head":{"top":[127,36],"bottom":[127,79],"left":[108,57],"right":[147,57],"center":[127,57],"width":40,"height":44}}};
export const BODY_TOPS = {"newstand-south-0":[127,38],"newstand-southwest-0":[127,38],"newstand-east-0":[127,38],"newstand-northeast-0":[127,38],"newstand-north-0":[127,38]};
export const HANDS = {"newstand-south":[{"r":[101.2,141.7],"l":[154.7,141.7],"head":[127,50]}],"newstand-southwest":[{"r":[106.3,140.1],"l":[153.0,142.1],"head":[127,50]}],"newstand-east":[{"r":[116.4,138.4],"l":[112.6,136.5],"head":[127,50]}],"newstand-northeast":[{"r":[148.2,141.1],"l":[105.5,137.9],"head":[127,50]}],"newstand-north":[{"r":[154.7,140.4],"l":[101.5,140.5],"head":[127,49]}]};
export const HEAD_FIT = {"south":0.863,"southwest":0.741,"east":0.816,"northeast":0.833,"north":0.851};
