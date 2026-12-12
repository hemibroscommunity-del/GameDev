/* v2.3.7165: MADE by tools/art/figure-render/newbro-swing.py from the owner's
   sword-swing strips (card ART): the new bro's swing, 8 frames a facing,
   measured -- never edit by hand.  Read by ./newBro.js only while ?newbro=1
   is on.  No imports.  SHEET, a facing: its frame (w, h: the sheet's px, his
   standing's 128 grown to hold the sword), where his standing frame sits in
   it (x, y), its middle across (mid) and his feet's row (foot), and his
   standing's crown-to-feet (standH, 256 units: his size).  HEAD: his
   head's centre standing and in each frame [x, y, turn] (the sheet's 256
   units; turn in radians, clockwise on screen).  CROWNS: his crown in each
   frame, the sheet's px, in the effects' stand-in crowns' form.  SWEEP:
   which way his cut turns on screen, +1 clockwise (y down).  FRONT: 1 in
   a frame whose sword is before his head pieces (drawn over them). */
/*   south: swing-south-gemini.png, 256 + 223 colours, x0.1276 (his head as wide as standing, 44, read in frames 0,1,2,3,4,5,6), his head turned -3, +8, -3, -5, +3, -3, -3, +3 degrees (anticlockwise +) */
/*   southwest: swing-southwest-gemini.png, 256 + 227 colours, x0.1437 (his head as wide as standing, 40, read in frames 0,1,2,3,4,5,6,7), his head turned +3, +3, +0, +5, +0, +0, +3, +0 degrees (anticlockwise +) */
/*   east: swing-east-gemini.png, 256 + 228 colours, x0.1527 (his head as wide as standing, 40, read in frames 0,1,2,3,4,5,6,7), his head turned -3, -3, -3, -5, -3, -3, -3, -3 degrees (anticlockwise +) */
/*   northeast: swing-northeast-gemini.png, 256 + 214 colours, x0.1486 (his head as wide as standing, 40, read in frames 0,1,2,3,4,5,6,7), his head turned +0, -3, -5, +0, +0, +3, -3, -3 degrees (anticlockwise +) */
/*   north: swing-north-gemini.png, 256 + 204 colours, x0.1755 (his head as wide as standing, 40, read in frames 0,1,2,3,4,5,6,7), his head turned -3, -5, +8, +0, +8, +10, +3, -3 degrees (anticlockwise +) */
export const FACINGS = ["south","southwest","east","northeast","north"];
export const SHEET = {"east":{"w":132,"h":144,"x":0,"y":16,"n":8,"mid":64,"foot":127.5,"standH":188},"south":{"w":128,"h":168,"x":0,"y":39,"n":8,"mid":64,"foot":150.5,"standH":188},"southwest":{"w":128,"h":154,"x":0,"y":25,"n":8,"mid":64,"foot":136.5,"standH":188},"northeast":{"w":128,"h":160,"x":0,"y":31,"n":8,"mid":64,"foot":142.5,"standH":188},"north":{"w":128,"h":170,"x":0,"y":41,"n":8,"mid":64,"foot":152.5,"standH":188}};
export const HEAD = {"east":{"stand":[128.0,90.5],"frames":[[128.0,102.5,0.044],[124.0,106.5,0.044],[130.0,106.5,0.044],[139.0,109.5,0.087],[144.0,114.5,0.044],[139.0,112.5,0.044],[136.0,107.5,0.044],[128.0,105.5,0.044]]},"south":{"stand":[128.0,136.5],"frames":[[122.0,112.5,0.044],[128.0,113.5,-0.131],[127.0,113.5,0.044],[121.0,115.5,0.087],[122.0,126.5,-0.044],[125.0,125.5,0.044],[119.0,116.5,0.044],[119.0,113.5,-0.044]]},"southwest":{"stand":[128.0,108.5],"frames":[[128.0,103.5,-0.044],[133.0,102.5,-0.044],[128.0,102.5,-0.0],[123.0,105.5,-0.087],[124.0,110.5,-0.0],[126.0,110.5,-0.0],[126.0,103.5,-0.044],[128.0,102.5,-0.0]]},"northeast":{"stand":[128.0,120.5],"frames":[[128.0,112.5,-0.0],[124.0,114.5,0.044],[125.0,111.5,0.087],[128.0,112.5,-0.0],[126.0,114.5,-0.0],[121.0,114.5,-0.044],[125.0,112.5,0.044],[129.0,112.5,0.044]]},"north":{"stand":[128.0,139.5],"frames":[[124.0,132.5,0.044],[119.0,132.5,0.087],[120.0,132.5,-0.131],[122.0,131.5,-0.0],[120.0,137.5,-0.131],[119.0,138.5,-0.175],[124.0,135.5,-0.044],[125.0,132.5,0.044]]}};
export const CROWNS = {"east":{"fw":132,"fh":144,"crowns":[[63.9,41.0],[61.9,43.0],[64.9,43.0],[69.9,44.5],[71.9,47.0],[69.4,46.0],[67.9,43.5],[63.9,42.5]]},"south":{"fw":128,"fh":168,"crowns":[[60.9,46.0],[62.2,46.7],[63.4,46.5],[60.9,47.5],[60.1,53.0],[62.4,52.5],[59.4,48.0],[58.6,46.5]]},"southwest":{"fw":128,"fh":154,"crowns":[[63.1,41.5],[65.6,41.0],[63.5,41.0],[60.1,42.6],[61.5,45.0],[62.5,45.0],[62.1,41.5],[63.5,41.0]]},"northeast":{"fw":128,"fh":160,"crowns":[[63.5,46.0],[61.9,47.0],[62.9,45.5],[63.5,46.0],[62.5,47.0],[59.6,47.0],[62.4,46.0],[64.4,46.0]]},"north":{"fw":128,"fh":170,"crowns":[[61.9,56.5],[59.9,56.5],[58.2,56.6],[60.5,56.0],[58.2,59.1],[57.3,59.7],[61.1,58.0],[62.4,56.5]]}};
export const SWEEP = {"south":1,"southwest":-1,"east":1,"northeast":1,"north":-1};
export const FRONT = {"south":[1,0,1,1,1,0,0,1],"southwest":[1,0,0,0,1,0,0,1],"east":[0,1,1,1,0,0,0,0],"northeast":[0,1,0,0,0,0,0,0],"north":[0,0,0,0,0,0,0,0]};
