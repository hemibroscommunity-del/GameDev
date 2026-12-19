/* === v2.3.7165: THE NEW MANNEQUIN'S PROMPTS (card ART) ===
   docs/CHARACTER-REMAKE-PLAN.md parts 3 (A1) and 5.  The owner pastes these
   into Nano Banana 3.  The words follow the plan's rules:

   - soft, even light (ART-REMAKE-PLAN rule 1: the game's light gives depth);
   - NO outline on the mannequin's views: the 3D tool paints the model's skin
     from them, so an outline would sit on him as dark seams; the render adds
     the game's outline.  The step-4 run IS game frames, so it keeps one;
   - eye level and an A pose: what image-to-3D and auto-rigging need;
   - bald, empty hands, nothing loose: hair, hats and weapons stay pieces of
     their own;
   - the painted words are bible.js's (PAINTED_GROUND_LINES' first line).
   ASCII only, as every page script here. */

const STYLE = 'Paint him in the attached style key\'s painted style: a clean digital painting for a 2D game, made of bold, clear shapes, with smooth, gentle shading in a few broad planes. Not pixel art, not a photograph, not a 3D render.';
const LIGHT = 'Light him with soft, even light from the front: his shading only shows the shape of his body, gently, with no strong highlights, no shine and no cast shadows.';
const KEEP = 'Keep everything about him: his build and proportions (a big head on a short, sturdy body), his face, his skin tone, his olive trousers and his grey boots.';
const BARE = 'Bald, with nothing on his head, nothing in his hands, and no belt, jewellery or other clothing.';
const FRAME = 'His whole body is in the picture, head to boots, centred, with a little space all round. No dark outline around him. A transparent background (plain light grey if transparent is not possible).';

/* v2.3.7165: step 5, his standing pose (the owner: "yes let's do standing
   next"), drawn straight in Gemini as his run was: one still pose a facing,
   as the game stands him today (playerSprites STAND_FRAMES = 1), the five
   facings the game draws (south, south-west, east, north-east, north: west,
   north-west and south-east are their mirrors) in one row.  Two pictures
   attached: his look, cut from the owner's own five run strips
   (his-run-look.png), and the pose and the turn, today's standing figure in
   the five facings from the game's own files (stand-guide.png).  The words
   name each turn, because a guide's look is never to be copied. */
const STAND_TURNS = [
  '1. facing the viewer;',
  '2. turned three-quarters towards the viewer\'s left: his front mostly towards us, facing down and to the left;',
  '3. in profile, facing the right-hand edge of the picture;',
  '4. turned three-quarters away: his back mostly towards us, facing up and to the right, the side of his face just showing;',
  '5. his back to the viewer.',
].join('\n');

/* v2.3.7165: step 7, his getting hit, one direction at a time: his own
   standing figure that way round (hit-look-<dir>.png) and today's six frames
   of getting hit that way round (hit-guide-<dir>.png), both made by
   tools/art/figure-render/hit-prompt-pictures.py; the words name the turn
   (STAND_TURNS'), because the guide's look is never to be copied. */
const HIT_TURN = {
  south: 'facing the viewer',
  southwest: 'turned three-quarters towards the viewer\'s left: his front mostly towards us, facing down and to the left',
  east: 'in profile, facing the right-hand edge of the picture',
  northeast: 'turned three-quarters away: his back mostly towards us, facing up and to the right, the side of his face just showing',
  north: 'his back to the viewer',
};
const hitPrompt = (dir) => [
  `Attached are two pictures. The first is my game's hero, ${HIT_TURN[dir]}: this is how he looks. The second is a strip of 6 frames of a game character getting hit, seen from the same angle: copy only its poses, never its look.`,
  `Paint the man from the first picture getting hit, 6 frames in one row, left to right, each frame in the same pose as the frame in the same place in the second picture, him ${HIT_TURN[dir]} in every frame.`,
  'The same man in every frame, exactly as in the first picture: the same build, proportions, face and drawing style, the same clean dark outline and shading, his skin, his olive cargo trousers and his black boots. Bald, shirtless, nothing in his hands. A pained face from the second frame on, where his face shows.',
  'All 6 frames the same size as each other, his boots on one level line, evenly spaced, his whole body in each, head to boots. Nothing else in the picture: no dust, no sparks, no blood, no motion lines, no words, no labels, no numbers, no ground and no shadow. A transparent background (plain white if transparent is not possible).',
].join('\n\n');

/* v2.3.7165: step 8, his sword swing (the fight's most-seen motion), one
   direction at a time, as his getting hit: his own standing figure that way
   round (step 7's hit-look-<dir>.png, saved under a swing name) and ONE
   swing, keyed once on a plain figure and filmed from that direction
   (swing-guide-<dir>.png, made by tools/art/figure-render/swing-guide.mjs).
   The owner: "The swing originally was in 3 directions.  I want it in all
   8 directions" (five drawn, three their mirrors); today's three swings
   are three different swings, so they guide nothing ("Yes I'll wait", to
   the guide made instead).  The figure's right arm and leg are blue, its
   left orange (./pose-guide.py's colours, which got Gemini to draw the run
   to the right frame by frame).  The sword is asked for in
   ONE flat key colour, magenta, as the guide's is: the cut keys it into its
   own layer, drawn in each sword's metal as today's swing's weapon layer is
   (weaponTint), and his fingers stay on his body's layer, over the grip. */
const swingPrompt = (dir) => [
  `Attached are two pictures. The first is my game's hero, ${HIT_TURN[dir]}: this is how he looks. The second is a strip of 8 frames of a plain grey figure swinging a big two-handed sword, seen from the same angle: its right arm and leg are blue, its left arm and leg orange. Copy only its poses, which arm and leg is where, and where the sword is; never its look or its colours.`,
  `Paint the man from the first picture swinging a big two-handed sword, 8 frames in one row, left to right, each frame in the same pose as the figure in the same place in the second picture, the sword held in both hands where that frame holds it, his right arm and leg where its blue ones are, him ${HIT_TURN[dir]} in every frame.`,
  'The same man in every frame, exactly as in the first picture: the same build, proportions, face and drawing style, the same clean dark outline and shading, his skin, his olive cargo trousers and his black boots. Bald and shirtless. A fierce, focused face where his face shows.',
  'The sword: a plain, straight greatsword, the whole of it (blade, crossguard, grip and pommel) painted bright magenta, shaded lighter and darker like painted metal but magenta all over, with the same dark outline as him: my game recolours it to each sword\'s metal. His fingers wrap round the grip, in front of it. Nothing else in the picture is magenta or pink.',
  'All 8 frames the same size as each other, his boots on one level line, evenly spaced, his whole body and the whole sword in each frame. Nothing else in the picture: no motion blur, no swoosh or trail behind the sword, no sparks, no words, no labels, no numbers, no ground and no shadow. A transparent background (plain white if transparent is not possible).',
].join('\n\n');

// v2.3.7170: the painted bow shot comes before the roll. The existing bow
// sheets are drawn northwest, unlike the northeast sword and hit sheets.
const BOW_TURNS = {
  east: 'EAST, aiming straight at the right edge. His chest opens toward us as in the guide. Turn his head to the right in profile, looking along the shot, even where the old sprite looks at us',
  south: 'SOUTH, aiming directly toward the viewer. Keep the foreshortened grip in front of his chest and the bow nearly edge-on',
  southwest: 'SOUTHWEST, aiming diagonally down and left. We see his front in three-quarter view with the bow on the left',
  northwest: 'NORTHWEST, aiming diagonally up and left. We see his back in three-quarter view with the bow on the left',
  north: 'NORTH, aiming straight away toward the top of the picture. Show his back and the back of his head. Keep the near-edge-on bow at screen right as shown',
};
const BOW_ARMOR_VIEW = {
  east: "EAST, aiming toward the right edge. Keep his face in right profile and his chest open toward the viewer as drawn.",
  south: "SOUTH, aiming directly toward the viewer. Keep the foreshortened grip in front of his chest and the bow nearly edge-on.",
  southwest: "SOUTHWEST, aiming diagonally down and left. We see his front in three-quarter view with the bow on the left.",
  northwest: "NORTHWEST, aiming diagonally up and left. We see his back in three-quarter view with the bow on the left.",
  north: "NORTH, aiming straight away toward the top of the picture. Show his back and the back of his head. Keep the near-edge-on bow at screen right as shown.",
};

function bowPrompts(dir) {
  const aim = BOW_TURNS[dir] + '.';
  const grid = 'One wide 3:1 sheet with three equal square cells in one row. Use 3072 × 1024 pixels if possible. Preserve the margins and the scale, centre and foot line within each cell. Leave white space above and below both bow tips and around the shoulders. Pure white background, no visible grid, lettering, shadows, trails or effects.';
  const lock = 'Keep the exact canvas size in a 3:1 ratio, with three equal square cells in one row. Keep all three poses at their original coordinates on white. Retain the blank margins. Never crop, rearrange, resize or centre individual pieces.';
  const hands = 'Keep the bald head, eyes, hands, finger positions, bow, grip and string exactly as drawn. Keep the correct overlap wherever a forearm or the bow crosses his body. No arrow, quiver or helmet.';
  const isolate = 'Use the attached full steel result from A as your only source. ' + BOW_ARMOR_VIEW[dir] + ' Remove the hero, head, bare arms, hands, bow, cyan grip and every strand of string. Complete the metal hidden behind them. Preserve the original outlines, colours, rivets and joints.';
  return {
    // The old North release reads as a hand crossing the back of his head.
    // Keep the guide's scale and grip. Give the drawing hand a single path.
    'p-bow': dir === 'north' ? [
      'Paint ONE archer firing ONE shot NORTH in three successive frames. Picture 1 defines the hero and painted finish. Picture 2 defines the grid, scale, foot line and position of the bow. Correct the arm poses using the instructions below, even where the small pixel guide is ambiguous.',
      'Fixed camera slightly above and directly behind him. His target is straight ahead at 12 o’clock, away from us. We see his back and the back of his bald head. Keep his gaze, shoulders, feet and camera steady. The target is off the top of the sheet.',
      'Keep the vertical bow nearly edge-on, just to screen right of his head. The same fist holds the cyan grip in the same place in all three cells. This arm reaches away into the scene and looks short from behind. Show depth with overlap. Only the other hand draws the string.',
      '1. READY. The drawing fingers touch the middle of the resting string near the grip. The drawing elbow is low. The string runs straight between the two bow tips.\n2. FULL DRAW. The drawing elbow comes back toward the camera and rises to shoulder height. The fingers anchor at the jaw beside the ear. The bow bends. Two taut string segments connect the tips to those fingers, making a narrow V in this view. Hide the parts blocked by his head or arm.\n3. RELEASE. The bow springs back and the string is straight again, clear of the fingers. The drawing fingers open and slide a short distance along the SAME cheek toward the ear. The elbow stays up. The hand never crosses the back of his head. Keep the grip fist closed and the bow arm extended.',
      'One bright magenta bow with a single thin magenta string and a visible cyan grip. Reserve those colours for the weapon. No arrow or projectile in any frame. The game adds the arrow. No side view, turning, hand swap, extra limbs or duplicate strings.',
      'Same shirtless bald man, olive cargo trousers, dark boots, clean dark outlines and soft even light. No armour, jewellery or quiver. ' + grid,
    ].join('\n\n') : [
      'Paint my game hero firing one bow shot. Picture 1 defines the man, his proportions, colours and painted finish. Picture 2 gives the three poses, camera, hand positions and framing. Replace the pixel figure with the painted man. Use smooth, clean dark outlines, clear painted shapes and soft, even light.',
      aim + ' Keep the same camera slightly above him, stance, size and shooting direction across all three frames. Match the foot positions in picture 2.',
      '1. Ready. Extend the bow arm and touch the resting string with the other hand.\n2. Full draw. Keep the bow arm extended. Pull the string back to the cheek with the other hand. Both taut segments meet at the fingers.\n3. Release. The hand follows through behind the cheek. The string has snapped straight between the tips. Keep the bow hand on the same grip.',
      'Match the guide’s hand assignment in every frame. Paint the entire curved bow and its thin continuous string bright magenta, with a cyan grip visible between his fingers. Keep those colours exclusive to the weapon. No arrow or projectile in any frame. The game draws it separately.',
      'Same bald, shirtless man, olive cargo trousers and dark boots throughout. No armour, jewellery, quiver or extra gear. ' + grid,
    ].join('\n\n'),
    'p-bowarm': [
      'Edit picture 1, my approved three-frame bow shot. Picture 2 is the armour design. ' + BOW_ARMOR_VIEW[dir],
      'Add matching thick steel breastplate and backplate, broad shoulder plates, layered hip and thigh plates, knee guards, greaves and steel boots in all three poses. Follow the shoulder rotation and leave the muscular forearms bare. Let the thick armour extend naturally into the white space. Keep the collar below the jaw and the drawing hand clear of the shoulder plate.',
      hands, lock,
    ].join('\n\n'),
    'p-bowchest': [
      'Make B. Keep only the steel chest, back, collar and shoulder plates in each of the three frames. Remove all hip plates, legs and boots. Leave the lower area empty.',
      isolate, lock,
    ].join('\n\n'),
    'p-bowlegs': [
      'Make C. Keep only the hip and thigh plates, knee guards, greaves and armoured boots in each frame. Remove all torso and shoulder armour. Keep the waist, bent knees and feet exactly in place.',
      isolate, lock,
    ].join('\n\n'),
    'p-bowshirt': [
      'Edit the approved unarmoured three-frame bow shot. ' + BOW_ARMOR_VIEW[dir],
      'Add only a fitted light grey short-sleeved crew-neck T-shirt with natural folds as his arms draw and release. Preserve his build, skin, trousers, boots and the painted outline. No logos, patterns or armour.',
      hands, lock,
    ].join('\n\n'),
  };
}

/* v2.3.7165: step 9, his dodge roll (the owner: "Go recommended",
   2026-12-10, now follows the bow shot), one direction at a time,
   as his swing: his own standing figure that way round (step 7's
   hit-look-<dir>.png, saved under a roll name) and ONE forward roll on the
   spot, keyed once on the plain figure and filmed from that direction
   (roll-guide-<dir>.png, made by tools/art/figure-render/roll-guide.mjs).
   The game moves him along the roll and hides his sword while he rolls
   (v2.3.2925: "When dodge rolling hide the great sword"), so nothing is in
   his hands; its last frame is his standing, as today's roll's is. */
const rollPrompt = (dir) => [
  `Attached are two pictures. The first is my game's hero, ${HIT_TURN[dir]}: this is how he looks. The second is a strip of 8 frames of a plain grey figure doing a forward roll on the spot, seen from the same angle: its right arm and leg are blue, its left arm and leg orange. Copy only its poses and which arm and leg is where; never its look or its colours.`,
  `Paint the man from the first picture doing a forward roll, 8 frames in one row, left to right, each frame in the same pose as the figure in the same place in the second picture: crouching, diving forward onto his hands, rolling over his shoulders and his back curled in a ball, coming up onto his feet, rising, and standing. His right arm and leg where its blue ones are, his body turned as the figure's is, him ${HIT_TURN[dir]} in the first and last frames.`,
  'The same man in every frame, exactly as in the first picture: the same build, proportions, face and drawing style, the same clean dark outline and shading, his skin, his olive cargo trousers and his black boots. Bald, shirtless, nothing in his hands. A focused face where his face shows.',
  'All 8 frames the same size as each other, evenly spaced, the lowest part of him in each frame on one level line (his boots, his hands, his back or his shoulders, whichever is touching the ground), his whole body in each. Nothing else in the picture: no dust, no motion blur, no motion lines, no words, no labels, no numbers, no ground and no shadow. A transparent background (plain white if transparent is not possible).',
].join('\n\n');

/* v2.3.7165: step 11, his armour on his run (the owner, of his standing in steel and copper: "Yeah those look
   good"; the card's plan: each motion the same edits, the standing armour attached so the design stays the
   same).  One direction at a time, facing you first as a test.  Two pictures attached: the owner's own Gemini
   run strip for the direction (run-strip-<dir>.jpg, THE picture his run was cut from, on white:
   tools/art/figure-render/run-armour-pictures.py), so each armoured frame lands on the frame it was cut
   from; and the design, the fourth try's whole set on him (armour-design.jpg).  Then, in the same chat, the
   chest armour alone and the leg armour alone, as the owner did for his standing ("I had it extract just
   the armor"): their shapes and colours are cut from those, their fit from the armoured strip (newbro-gear.py's
   --alone way).  The tee in a chat of its own, as step 10's C.  Running right is 12 frames, the rest 8
   (newbro-strip.py). */
const RUN_FRAMES = { south: 8, southwest: 8, east: 12, northeast: 8, north: 8 };
const runArmourPrompts = (dir) => {
  const n = RUN_FRAMES[dir], turn = HIT_TURN[dir];
  return {
    'p-runarm': [
      `Attached are two pictures. The first is a strip of ${n} frames of my game's hero running, ${turn} in every frame. The second shows the steel armour he wears, seen from five directions.`,
      `Edit the first picture: put this exact armour on him in all ${n} frames: the same breastplate and backplate, the same broad shoulder plates, the same hip plates, thigh plates, knee guards, greaves and armoured boots, in the same steel, with the same straps, rivets and painted finish. Fit it to each frame's pose so it moves with him: the shoulder plates riding on his swinging arms, the leg plates bending at his knees, the boots planted or lifted as his feet are.`,
      'His arms stay bare below the shoulder plates, as in the second picture, and as thick and muscular as the arms in the second picture.',
      `Change nothing else: the same picture at the same size, the ${n} frames exactly where they are and in exactly the same poses, his head and face untouched, the plain white background. Only add the armour and thicken his arms.`,
      /* v2.3.7165 (the owner, of the first, facing you: "Frame 8 of armor run might need nudged down a few
         pixels it armor covers his chin"): Gemini drew one frame's collar up over his chin */
      'In every frame the top of the breastplate sits at the base of his neck, as in the second picture: never up over his chin or jaw.',
    ].join('\n\n'),
    'p-runchest': [
      'Now make a copy of the armoured picture you just made with ONLY his chest armour in it: the breastplate, the backplate and the shoulder plates, each exactly where it is in each frame, on plain white.',
      'Take away everything else: the man, his head, his arms and all the leg armour. The same picture at the same size, nothing moved and nothing redrawn.',
    ].join('\n\n'),
    'p-runlegs': [
      'And one more copy of the armoured picture (the first one you made, with the man in it) with ONLY his leg armour in it: the hip plates, the thigh plates, the knee guards, the greaves and the armoured boots, each exactly where it is in each frame, on plain white.',
      'Take away everything else: the man, his head, his arms, the breastplate, the backplate and the shoulder plates. The same picture at the same size, nothing moved and nothing redrawn.',
    ].join('\n\n'),
    'p-runshirt': [
      `Attached is a strip of ${n} frames of my game's hero running, ${turn} in every frame.`,
      `Edit this picture: dress him in a plain short-sleeved crew-neck T-shirt in all ${n} frames: light grey cotton, fitted to his build, with natural soft folds that move with him as he runs, its hem hanging just over the top of his trousers.`,
      'Finely painted, believable cloth, not cartoonish: the folds follow his body and his swinging arms. In the same painted style as him, with the same clean dark outline and the same light. Plain light grey all over, with no print, logo, pattern or stripes: my game recolours it to each shirt colour.',
      `Change nothing else. The same picture at the same size, the ${n} frames exactly where they are and in exactly the same poses: his arms, his face, his skin, his trousers, his boots and the plain white background all untouched. Only add the T-shirt.`,
    ].join('\n\n'),
  };
};

/* v2.3.7170: Step 12's original hit poses have more room for armour.
   hit-armour-grid.mjs translates each pose at native size. Give each
   follow-up the geometry too so Gemini keeps the empty parts of the page. */
const ACT_ARMOUR = {
  swing: { n: 8, what: 'swinging a big two-handed sword', sword: true,
    fit: 'the shoulder plates riding on his raised and swinging arms, the breastplate turning with his chest as he twists into the swing, the leg plates bending at his knees, the boots planted as his feet are' },
  hit: { n: 6 },
};
const hitArmourPrompts = dir => {
  const layout = 'Keep the entire 2400 x 2400 square canvas with 3 columns and 2 rows. Frames 1 to 3 run left to right across the top row. Frames 4 to 6 run left to right across the bottom row. Each position is 800 x 1200 pixels. Preserve the exact scale and placement of every pose, including all the empty space. Keep a pure white background with no grid lines, numbers, labels, shadows or effects.';
  const separate = 'Leave generous white space all around each silhouette. Keep every piece inside its own position. Never merge neighbouring frames or rearrange them into a strip.';
  const facing = HIT_TURN[dir].replace(': ', ', ');
  const pose = `The same hero is getting hit in six successive poses, ${facing}. Keep his head, shoulders, hips, hands, knees and feet exactly where they are in each pose. Preserve every change in lean, crouch and foot lift.`;
  const parts = `Use the full armoured result from A, with the man in it, ${facing}. Preserve all six sets in their original positions, including the empty areas left by the removed body. Do not enlarge or centre the isolated pieces. Keep their outlines, lighting, perspective and detail.`;
  return {
    'p-actarm': [
      'Edit picture 1 only. Use picture 2 as the steel armour design reference. ' + pose,
      'Dress him in the full set in every pose. Match the thick breastplate and backplate, broad shoulder plates, layered hip and thigh plates, knee guards, greaves and armoured boots. Keep the steel finish, straps, rivets and painted shading consistent. Let the plates extend into the white space around him at full thickness. Do not squeeze them to his original outline.',
      'Keep the collar below his chin, follow the turn of his torso and bend the plates with his knees. Keep his face and bare head unchanged. Keep the arms below the shoulder plates bare and muscular as in picture 2. Let arms that cross his chest overlap the armour naturally.',
      layout, separate,
    ].join('\n\n'),
    'p-actchest': [
      'Make picture B with ONLY the breastplate, backplate and both shoulder plates from each pose. ' + parts,
      'Remove the man, head, arms, hip plates, leg armour and boots. Complete any chest armour hidden behind his arms. Leave the entire lower body area empty.',
      layout, separate,
    ].join('\n\n'),
    'p-actlegs': [
      'Make picture C with ONLY the hip plates, thigh plates, knee guards, greaves and armoured boots. ' + parts,
      'Remove the man, head, arms, chest armour and shoulder plates. Retain the exact waistline, bent knees, lifted feet and boot angles from A. Leave the entire upper body area empty.',
      layout, separate,
    ].join('\n\n'),
    'p-actshirt': [
      'Edit the attached original picture. ' + pose,
      'Add only a fitted, plain light grey short-sleeved crew-neck T-shirt to each pose. Give the cotton natural folds and let the hem sit just over his trousers. Match the painted shading and clean dark outline. Keep his skin, face, trousers and boots unchanged. No armour, graphics, patterns or logos.',
      layout, separate,
    ].join('\n\n'),
  };
};

const actArmourPrompts = (motion, dir) => {
  if (motion === 'hit') return hitArmourPrompts(dir);
  const m = ACT_ARMOUR[motion], n = m.n, turn = HIT_TURN[dir];
  const sword = m.sword ? ' and the sword' : '';
  return {
    'p-actarm': [
      `Attached are two pictures. The first is a strip of ${n} frames of my game's hero ${m.what}, ${turn} in every frame. The second shows the steel armour he wears, seen from five directions.`,
      `Edit the first picture: put this exact armour on him in all ${n} frames: the same breastplate and backplate, the same broad shoulder plates, the same hip plates, thigh plates, knee guards, greaves and armoured boots, in the same steel, with the same straps, rivets and painted finish. Fit it to each frame's pose so it moves with him: ${m.fit}.`,
      'His arms stay bare below the shoulder plates, as in the second picture, and as thick and muscular as the arms in the second picture.',
      ...(m.sword ? ['The sword stays exactly as it is in every frame: the same bright magenta blade and hilt, in the same place, held in his hands the same way. Where it passes in front of him it stays in front of the armour. Do not recolour it or redraw it.'] : []),
      `Change nothing else: the same picture at the same size, the ${n} frames exactly where they are and in exactly the same poses, his head and face untouched, the plain white background. Only add the armour and thicken his arms.`,
      'In every frame the top of the breastplate sits at the base of his neck, as in the second picture: never up over his chin or jaw.',
    ].join('\n\n'),
    'p-actchest': [
      'Now make a copy of the armoured picture you just made with ONLY his chest armour in it: the breastplate, the backplate and the shoulder plates, each exactly where it is in each frame, on plain white.',
      `Take away everything else: the man, his head, his arms${sword} and all the leg armour.${m.sword ? ' Where the sword was in front of the armour, paint the armour whole there, as if the sword had not been in front of it.' : ''} The same picture at the same size, nothing moved and nothing redrawn.`,
    ].join('\n\n'),
    'p-actlegs': [
      'And one more copy of the armoured picture (the first one you made, with the man in it) with ONLY his leg armour in it: the hip plates, the thigh plates, the knee guards, the greaves and the armoured boots, each exactly where it is in each frame, on plain white.',
      `Take away everything else: the man, his head, his arms${sword}, the breastplate, the backplate and the shoulder plates.${m.sword ? ' Where the sword was in front of the armour, paint the armour whole there.' : ''} The same picture at the same size, nothing moved and nothing redrawn.`,
    ].join('\n\n'),
    'p-actshirt': [
      `Attached is a strip of ${n} frames of my game's hero ${m.what}, ${turn} in every frame.`,
      `Edit this picture: dress him in a plain short-sleeved crew-neck T-shirt in all ${n} frames: light grey cotton, fitted to his build, with natural soft folds that move with him, its hem hanging just over the top of his trousers.`,
      'Finely painted, believable cloth, not cartoonish: the folds follow his body and his arms. In the same painted style as him, with the same clean dark outline and the same light. Plain light grey all over, with no print, logo, pattern or stripes: my game recolours it to each shirt colour.',
      `Change nothing else. The same picture at the same size, the ${n} frames exactly where they are and in exactly the same poses: his arms, his face, his skin, his trousers, his boots${m.sword ? ', the magenta sword' : ''} and the plain white background all untouched. Only add the T-shirt.`,
    ].join('\n\n'),
  };
};

const PROMPTS = {
  'p-front': [
    'Attached are the painted style key for my game, and my game\'s hero: a bald, shirtless man in olive trousers and grey boots.',
    'Paint this same man as a character design sheet for building a 3D model: a full-length FRONT view, seen at eye level, standing in a relaxed A pose: arms straight and held a little away from his sides (about 30 degrees), palms facing his legs, feet a shoulder\'s width apart, looking straight ahead.',
    KEEP, STYLE, LIGHT, BARE, FRAME,
  ].join('\n\n'),
  'p-side': [
    'Attached is a character design, front view.',
    'Paint the same man, the same in every way (his build, proportions, face, skin, olive trousers, grey boots, the painted style, the soft even light and the A pose), seen from the SIDE: in profile, at eye level, facing the right-hand edge of the picture.',
    'Same size and same height in the picture as the front view: his head and his boots at the same heights. ' + FRAME,
  ].join('\n\n'),
  'p-back': [
    'Attached is a character design, front view.',
    'Paint the same man, the same in every way (his build, proportions, skin, olive trousers, grey boots, the painted style, the soft even light and the A pose), seen from directly BEHIND, at eye level.',
    'Same size and same height in the picture as the front view: his head and his boots at the same heights. ' + FRAME,
  ].join('\n\n'),
  'p-run': [
    'Attached are a character design (front view), the painted style key for my game, and a strip of 8 frames of a game character running towards the viewer.',
    'Paint the man from the character design running exactly as in the strip: 8 frames in one row, left to right, each frame in the same pose as the frame in the strip, seen from the same angle (from a little above, running towards the viewer).',
    'The same man in every frame: the same size, the same proportions, the same face and the same colours. Bald, shirtless, olive trousers, grey boots, nothing in his hands.',
    'The painted style of the style key, with soft, even light and a clean dark outline around him, the same in every frame. The 8 frames evenly spaced, his feet on the same line in each. A transparent background (plain light grey if transparent is not possible).',
  ].join('\n\n'),
  'p-stand': [
    'Attached are two pictures. The first is my game\'s hero, running, seen from five directions: this is how he looks. The second is my game\'s standing pose, seen from the same five directions: copy only its pose and which way each figure is turned, never its look.',
    'Paint the man from the first picture standing still, five times in one row, left to right, each turned the same way as the figure in the same place in the second picture:\n' + STAND_TURNS,
    'Standing relaxed and ready, as in the second picture: upright, feet a little apart, arms hanging at his sides, hands closed in loose fists, his weight even on both feet. Not running, not mid-step, no action pose.',
    'The same man in all five, exactly as in the first picture: the same build, proportions, face and drawing style, the same clean dark outline and shading. His skin the tone of the first figure of the first picture (facing the viewer), his olive cargo trousers and black boots. Bald, shirtless, nothing in his hands.',
    'All five the same height and the same size as each other, their boots on one level line, evenly spaced, his whole body in each, head to boots. Nothing else in the picture: no words, no labels, no numbers, no ground and no shadow. A transparent background (plain white if transparent is not possible).',
  ].join('\n\n'),
  'p-hit': hitPrompt('south'),   /* v2.3.7165: step 7, the direction picked (pickHit) */
  'p-swing': swingPrompt('south'),   /* v2.3.7165: step 8, the direction picked (pickSwing) */
  'p-roll': rollPrompt('south'),   /* v2.3.7165: step 9, the direction picked (pickRoll) */
  /* v2.3.7165: step 6, his beard (the owner: "Beard needs replaced to fit new character and be occluded in
     frame 4 and 5 (just doesn't exist)"): an EDIT of his own standing, cut out as the difference
     (tools/art/figure-render/newbro-beard.py), so the picture must come back the same but for the beard */
  /* v2.3.7165: step 10, his armour and shirt, a test on his standing (the owner, offered the roll or an armour
     test first: "Armor first"; then: "This is an opportunity to much improve the armor (and shirt) I don't want
     it looking like a badly drawn cartoon").  So NOT today's pieces redrawn (never attached, never described):
     new ones, described as real, well-made armour in his own painted style.  Each is an EDIT of his standing,
     as his beard was (newbro-beard.py), so it fits him and is cut out as the difference: A, the legs, on his
     picture; B, the chest, on A's in the same chat (so they match, and the mail skirt is drawn over the leg
     armour: the chest's cut is B less A, the legs' A less his picture, whole under the skirt); C, the shirt, on
     his picture in a new chat.  Steel, not copper: the copper (today's only metal, gearCatalog's ONE TIER) is
     made from it, as today's copper set is the steel art in another metal, so a later metal is the same
     drawing.  The shirt light grey and plain: the game tints it to the picked colour, as today's white tee. */
  'p-legs': [
    'Attached is a picture of my game\'s hero standing, seen from five directions.',
    'Edit this picture: give him steel plate armour on his legs, the same in all five views: shaped thigh plates, knee guards and shin plates (greaves), worn over his trousers and held on with dark leather straps and buckles. His boots still show below them.',
    'Make it look like real, well-made armour, finely painted: plates shaped to his legs, with believable thickness, rolled edges, rivets and a worn steel sheen with soft reflections. Not cartoonish, not toy-like, not chunky. In the same painted style as him, with the same clean dark outline and the same light.',
    'Change nothing else. The same picture at the same size, the five figures exactly where they are and exactly as they are: his pose, his body, his face, his skin, his boots and the plain white background all untouched. Only add the leg armour.',
  ].join('\n\n'),
  'p-chest': [
    'Now edit that picture again: keeping everything in it exactly as it is (his leg armour too), add matching steel armour to his upper body, the same in all five views: a breastplate shaped to his chest with a backplate behind, shoulder plates, plates on his upper arms and forearms, steel gauntlets on his hands, and a short mail skirt below the breastplate, hanging over the top of his leg armour.',
    'The same steel, straps, buckles and painted finish as his leg armour, real and well made: plates that follow his build, with believable thickness, edges and rivets, and a worn steel sheen. Not cartoonish, not toy-like, not bulky. In the same painted style as him, with the same clean dark outline and the same light.',
    'Change nothing else: the same picture at the same size, the five figures exactly where they are, his pose, his face, his leg armour, his boots and the plain white background untouched. Only add the upper-body armour.',
  ].join('\n\n'),
  'p-shirt': [
    'Attached is a picture of my game\'s hero standing, seen from five directions.',
    'Edit this picture: dress him in a plain short-sleeved crew-neck T-shirt, the same in all five views: light grey cotton, fitted to his build, with natural soft folds and creases, its hem hanging just over the top of his trousers.',
    'Finely painted, believable cloth, not cartoonish: the folds follow his body and his arms. In the same painted style as him, with the same clean dark outline and the same light. Plain light grey all over, with no print, logo, pattern or stripes: my game recolours it to each shirt colour.',
    'Change nothing else. The same picture at the same size, the five figures exactly where they are and exactly as they are: his pose, his arms, his face, his skin, his trousers, his boots and the plain white background all untouched. Only add the T-shirt.',
  ].join('\n\n'),
  /* v2.3.7165: step 10's second try.  The owner, of the armour laid in (seen with ?tryon=copper): "I think the
     armor is too small on the screen. It needs to be larger. I also done like the hole in the back so you can
     see the pants of the character".  The first prompts asked for armour "shaped to his legs ... not chunky,
     not bulky", and at the game's size it read as little more than a colour on him; from behind, his olive
     trousers showed at the seat and between the leg plates' straps.  So the same two edits again, ON the
     pictures the game's armour was cut from (newbro-gear.py --page writes them): bigger, standing out from
     him, and closed all round.  Still real, well made: the owner's first ask stands ("I don't want it looking
     like a badly drawn cartoon").  The legs first, then the chest on the legs' picture in the same chat, as
     before, so the cut is the same: legs = A less his picture, chest = B less A. */
  'p-legs2': [
    'Attached is a picture of my game\'s hero standing, seen from five directions, wearing steel leg armour.',
    'Edit this picture: make his leg armour bigger and bolder, the same in all five views, so it reads clearly when the figure is small on a phone screen. Thicker plates that stand out from his legs, larger knee guards, and the plates wrapping all the way round each leg, front, sides and back, from the tops of his boots up to his waist, with a plate piece covering his hips and seat. None of his trousers may show from any side, the back views included.',
    'Keep the same design, steel, straps and painted finish: real, well-made armour, finely painted, in the same style as him with the same clean dark outline and the same light. Bold and solid, but not cartoonish or toy-like.',
    'Change nothing else. The same picture at the same size, the five figures exactly where they are: his pose, his bare upper body, his face, his skin, his boots and the plain white background all untouched. Only the leg armour changes.',
  ].join('\n\n'),
  'p-chest2': [
    'Now edit the picture you just made (not the one I am attaching now): add his upper-body armour, matching his new leg armour, the same in all five views.',
    'The picture I am attaching shows the design: the same breastplate and backplate, shoulder plates, arm plates, steel gauntlets and mail skirt. Make them bigger and bolder, as you made the legs: broad shoulder plates that stand out past his shoulders, a breastplate and backplate that stand out from his body, thicker arm plates and gauntlets with no skin showing between them, and the mail skirt longer, down to the middle of his thighs, all the way round. None of his trousers showing anywhere, front or back.',
    'Real, well-made armour in the same steel and painted finish as his legs, with the same clean dark outline and the same light. Bold and solid, but not cartoonish or toy-like.',
    'Change nothing else: the same picture at the same size, the five figures exactly where they are, his pose, his face, his leg armour, his boots and the plain white background untouched. Only add the upper-body armour.',
  ].join('\n\n'),
  'p-beard': [
    'Attached is a picture of my game\'s hero standing, seen from five directions.',
    'Edit this picture: give him a full, thick, dark brown beard with a moustache, reaching down to the top of his chest, the same beard in all five views.',
    'Change nothing else. The same picture at the same size, the five figures exactly where they are and exactly as they are: his pose, his body, his face, his skin, his trousers, his boots and the plain white background all untouched. Only add the beard.',
    'Where his back is towards us (the fourth and fifth views), his head and neck hide the beard: show only the parts of it you would really see from there, if any.',
    'The beard in the same painted style as him, with the same clean dark outline and shading.',
  ].join('\n\n'),
};

const $ = (id) => document.getElementById(id);
for (const [id, text] of Object.entries(PROMPTS)) $(id).textContent = text;

// Copy: the clipboard where the browser allows it, else select the text so a
// long-press copies it (an older iPhone without the clipboard API).
async function copy(id, btn) {
  const text = PROMPTS[id];
  clearCopyResults();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (_) { ok = false; }
  if (!ok) {
    if (id === 'p-gear') showPrompt(true);
    const details = $(id).closest('details');
    if (details) details.open = true;
    const r = document.createRange(); r.selectNodeContents($(id));
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
  }
  if (text !== PROMPTS[id]) return;
  const was = btn.dataset.label || (btn.dataset.label = btn.textContent);
  btn.textContent = ok ? 'Copied' : 'Copy selection';
  clearTimeout(btn.copyTimer);
  btn.copyTimer = setTimeout(() => { btn.textContent = was; }, 1600);
}
for (const b of document.querySelectorAll('[data-copy]')) b.addEventListener('click', () => copy(b.dataset.copy, b));

// v2.3.7168: the clipboard takes PNG. Always copy the original dimensions.
async function picturePng(img, src) {
  await img.decode();
  if (img.src !== src || !img.naturalWidth) throw new Error('Reference changed');
  const canvas = document.createElement('canvas');
  try {
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob || img.src !== src) throw new Error('No current picture');
    return blob;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

function clearCopyResults() {
  for (const status of document.querySelectorAll('.copy-result')) status.textContent = '';
  for (const btn of document.querySelectorAll('[data-copy][data-label]')) {
    clearTimeout(btn.copyTimer);
    btn.textContent = btn.dataset.label;
  }
}

async function copyPicture(btn) {
  const img = $(btn.dataset.picture), src = img.src;
  const status = btn.closest('figure').querySelector('.copy-result');
  const name = 'Picture ' + (btn.dataset.number || (img.id.endsWith('-strip') ? 1 : 2));
  clearCopyResults();
  btn.disabled = true;
  status.textContent = 'Copying…';
  try {
    if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('Clipboard unavailable');
    // Start the write in the tap for Safari. Only the PNG waits for decoding.
    const png = picturePng(img, src);
    png.catch(() => {}); // a blocked clipboard can reject before it takes the promise
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    if (img.src === src && status.textContent) status.textContent = name + ' copied. Paste it into Gemini.';
  } catch (_) {
    if (img.src === src && status.textContent) status.textContent = 'Couldn’t copy. Tap Save and attach the file in Gemini.';
  } finally {
    btn.disabled = false;
  }
}
for (const b of document.querySelectorAll('[data-picture]')) b.addEventListener('click', () => copyPicture(b));

// v2.3.7165: step 7's direction: its two pictures, their saves and its words
function pickHit(dir) {
  syncDirection('hit', dir);
  clearCopyResults();
  PROMPTS['p-hit'] = hitPrompt(dir);
  $('p-hit').textContent = PROMPTS['p-hit'];
  for (const k of ['look', 'guide']) {
    $(`hit-${k}`).src = `hit-${k}-${dir}.png`;
    const a = $(`hit-${k}-save`);
    a.href = `hit-${k}-${dir}.png`;
    a.download = `brotown-hit-${k}-${dir}.png`;
  }
  for (const b of document.querySelectorAll('[data-hit]')) b.classList.toggle('on', b.dataset.hit === dir);
}
for (const b of document.querySelectorAll('[data-hit]')) b.addEventListener('click', () => pickHit(b.dataset.hit));

// v2.3.7165: step 8's direction: its two pictures (the look is step 7's,
// saved under this direction's swing name), their saves and its words
function pickSwing(dir) {
  syncDirection('swing', dir);
  clearCopyResults();
  PROMPTS['p-swing'] = swingPrompt(dir);
  $('p-swing').textContent = PROMPTS['p-swing'];
  const pics = { look: `hit-look-${dir}.png`, guide: `swing-guide-${dir}.png` };
  for (const [k, file] of Object.entries(pics)) {
    $(`swing-${k}`).src = file;
    const a = $(`swing-${k}-save`);
    a.href = file;
    a.download = `brotown-swing-${k}-${dir}.png`;
  }
  for (const b of document.querySelectorAll('[data-swing]')) b.classList.toggle('on', b.dataset.swing === dir);
}
for (const b of document.querySelectorAll('[data-swing]')) b.addEventListener('click', () => pickSwing(b.dataset.swing));

function pickBow(dir) {
  syncDirection('bow', dir);
  clearCopyResults();
  for (const btn of document.querySelectorAll('[data-bow]')) {
    const selected = btn.dataset.bow === dir;
    btn.classList.toggle('on', selected);
    btn.setAttribute('aria-pressed', String(selected));
  }
  const look = dir === 'northwest' ? 'bow-look-northwest.png' : 'hit-look-' + dir + '.png';
  for (const [key, file] of Object.entries({ look, guide: 'bow-guide-' + dir + '.png' })) {
    const img = $('bow-' + key), save = $('bow-' + key + '-save');
    img.src = file;
    img.alt = (key === 'look' ? 'Painted hero facing ' : 'Ready, full draw and release aiming ') + dir;
    save.href = file;
    save.download = 'brotown-bow-' + key + '-' + dir + '.png';
  }
  $('bow-aim').textContent = BOW_TURNS[dir] + '.';
  $('p-bow').textContent = PROMPTS['p-bow'] = bowPrompts(dir)['p-bow'];
  $('dress-bow').href = '#bow-armor/' + dir;
}
for (const btn of document.querySelectorAll('[data-bow]')) btn.addEventListener('click', () => pickBow(btn.dataset.bow));
// v2.3.7165: step 9's direction: its two pictures (the look is step 7's,
// saved under this direction's roll name), their saves and its words
function pickRoll(dir) {
  syncDirection('roll', dir);
  clearCopyResults();
  PROMPTS['p-roll'] = rollPrompt(dir);
  $('p-roll').textContent = PROMPTS['p-roll'];
  const pics = { look: `hit-look-${dir}.png`, guide: `roll-guide-${dir}.png` };
  for (const [k, file] of Object.entries(pics)) {
    $(`roll-${k}`).src = file;
    const a = $(`roll-${k}-save`);
    a.href = file;
    a.download = `brotown-roll-${k}-${dir}.png`;
  }
  for (const b of document.querySelectorAll('[data-roll]')) b.classList.toggle('on', b.dataset.roll === dir);
}
for (const b of document.querySelectorAll('[data-roll]')) b.addEventListener('click', () => pickRoll(b.dataset.roll));

// Today's run facing south, from the game's own file: 8 of its frames, evenly
// picked, each 128 px cell drawn 4x with hard pixels on a see-through strip.
const CELL = 128, PICK = 8, SCALE = 4;
function makeRun() {
  const img = new Image();
  img.onload = () => {
    const n = Math.max(1, Math.floor(img.width / CELL));
    const cv = $('run-cv');
    cv.width = PICK * CELL * SCALE; cv.height = CELL * SCALE;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (let k = 0; k < PICK; k++) {
      const i = Math.min(n - 1, Math.round(k * n / PICK));
      g.drawImage(img, i * CELL, 0, CELL, CELL, k * CELL * SCALE, 0, CELL * SCALE, CELL * SCALE);
    }
    cv.toBlob((b) => {
      if (!b) return;
      const a = $('run-save'); a.href = URL.createObjectURL(b); a.hidden = false;
      $('run-wait').hidden = true;
    }, 'image/png');
  };
  img.onerror = () => { $('run-wait').textContent = 'Could not read the game\'s run picture.'; };
  img.src = '/sprites/player/jog-south.png';
}
// Load this comparison strip only if the run test is opened.

// His other side: the chosen side picture mirrored left to right, here.
$('side-in').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onload = () => {
    const cv = $('flip-cv');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const g = cv.getContext('2d');
    g.translate(cv.width, 0); g.scale(-1, 1);
    g.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    cv.toBlob((b) => {
      if (!b) return;
      $('flip-save').href = URL.createObjectURL(b);
      $('flip-out').hidden = false; $('flip-row').hidden = false;
    }, 'image/png');
  };
  img.src = url;
});

// v2.3.7170 · Art Studio. Each animation has its own direction, output and checklist.
const work = {
  'bow-armor':   { title: 'Bow armor',   base: 'bow',   sheet: 'Bow shot',     key: 'bow', prompts: bowPrompts },
  'hit-armor':   { title: 'Hit armor',   base: 'hit',   sheet: 'Hit reaction', key: 'act', prompts: dir => actArmourPrompts('hit', dir) },
  'sword-armor': { title: 'Sword armor', base: 'swing', sheet: 'Sword swing',  key: 'act', prompts: dir => actArmourPrompts('swing', dir) },
  'run-armor':   { title: 'Run armor',   base: 'run',   sheet: 'Run',          key: 'run', prompts: runArmourPrompts },
};
const passes = [
  { letter: 'A', key: 'arm',   name: 'Full steel' },
  { letter: 'B', key: 'chest', name: 'Chest' },
  { letter: 'C', key: 'legs',  name: 'Legs' },
  { letter: 'D', key: 'shirt', name: 'T-shirt' },
];
const directionsFor = key => Object.keys(key === 'bow-armor' ? BOW_TURNS : RUN_FRAMES);
const names = { east: 'E', north: 'N', south: 'S', southwest: 'SW', northwest: 'NW', northeast: 'NE' };
const titleCase = str => str[0].toUpperCase() + str.slice(1);
const fixes = {
  southwest: ['Optional · Check the fingertips in frame 1', "In the LEFT frame only, bring the reaching fingertips the last tiny distance to the middle of the straight magenta string. Curl them lightly around it at grip height. Preserve the hand on the cyan grip, both bow tips, the middle full draw and the right release."],
  northwest: ['Check the ready hand in frame 1', "Edit only the LEFT frame of this three-frame northwest bow shot. The string is at rest, so the drawing hand must be forward. Move the drawing hand away from the back of the neck. Reach toward the bow, lower the drawing elbow and let the drawing fingers curl around the midpoint of the straight magenta string at grip height. The string is behind the extended bow arm in this rear three-quarter view, so the fingers may be partly hidden. Show the change in elbow position even if the hand is hidden. Keep the other fist exactly where it holds the cyan grip. Preserve the middle full draw and right release frames unchanged."],
  north: ['Check the release hand in frame 3', "Edit only the RIGHT frame of this north-facing shot. It shows the instant AFTER the string has left his fingers. Keep the bow at screen right, the gripping fist closed around the cyan handle and the bow arm extended away from the camera. The other hand has just released the string. Starting from its position at full draw in the middle frame, slide those fingers back beside his screen-right ear. Open and relax them, with the elbow still high and pointing out to screen right. There must be a visible gap between those fingertips and the cyan grip. The one magenta string is straight again. The drawing hand stays on the same side of his head. Preserve the left and middle frames unchanged."],
};
const keyName = 'brotown.mannequin.armor.v1';
const tasks = new Map([...$('tasks').querySelectorAll('a')].map(a => [a.hash.slice(1), a]));
const positions = new Map();
const completed = new Set();
let task, dir, index;
const uid = (name, d, step) => name + '/' + d + '/' + step;
function noStorage() { $('storage-note').textContent = 'Progress lasts until you reload.'; }
try {
  const saved = JSON.parse(localStorage.getItem(keyName)) || {};
  for (const name of Object.keys(work)) {
    const list = directionsFor(name);
    const pos = saved.positions?.[name];
    if (list.includes(pos?.dir) && Number.isInteger(pos.index) && passes[pos.index]) positions.set(name, pos);
    for (const d of list) passes.forEach((_, i) => {
      const key = uid(name, d, i);
      if (Array.isArray(saved.done) && saved.done.includes(key)) completed.add(key);
    });
  }
} catch { noStorage(); }

function remember() {
  positions.set(task, { dir, index });
  try {
    localStorage.setItem(keyName, JSON.stringify({ positions: Object.fromEntries(positions), done: [...completed] }));
  } catch { noStorage(); }
}

function firstOpen(d) {
  const i = passes.findIndex((_, j) => !completed.has(uid(task, d, j)));
  return i === -1 ? 0 : i;
}
function showPrompt(open) {
  $('read-gear').setAttribute('aria-expanded', String(open));
  $('read-gear').textContent = open ? 'Hide prompt' : 'Read prompt';
  $('p-gear').hidden = !open;
}
$('read-gear').onclick = () => showPrompt($('p-gear').hidden);

function createChoices() {
  $('directions').replaceChildren(...directionsFor(task).map(d => {
    const b = document.createElement('button');
    const face = d === 'northwest' ? 'bow-look-northwest.png' : 'hit-look-' + d + '.png';
    b.dataset.dir = d;
    b.setAttribute('aria-label', titleCase(d));
    b.innerHTML = '<span class="face"><img alt="" src="' + face + '"></span>' +
      '<span class="long">' + titleCase(d) + '</span><span class="short">' + names[d] + '</span>';
    b.onclick = () => { if (dir !== d) select(d, firstOpen(d)); };
    return b;
  }));
  $('passes').replaceChildren(...passes.map(({ letter, name }, i) => {
    const b = document.createElement('button');
    b.innerHTML = '<b>' + letter + '</b>' + name;
    b.onclick = () => select(dir, i);
    return b;
  }));
}

// Store only completion and selection. Picked pictures stay in this tab, scoped
// by direction. The bare shot is shared by A/D and the steel result by B/C.
const pictures = new Map();
const slotKey = () => uid(task, dir, index === 1 || index === 2 ? 'steel' : 'base');
$('pick').onclick = $('replace').onclick = () => $('local-image').click();
$('local-image').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const key = slotKey();
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try { await img.decode(); }
  catch {
    URL.revokeObjectURL(url);
    if (key === slotKey()) $('file-error').textContent = 'Couldn’t read this picture. Try a PNG or JPEG.';
    return;
  }
  if (pictures.has(key)) URL.revokeObjectURL(pictures.get(key).url);
  pictures.set(key, { url, name: file.name, ratio: img.naturalWidth / img.naturalHeight });
  if (key === slotKey()) showReferences();
};
$('restore').onclick = () => {
  const key = slotKey();
  if (pictures.has(key)) URL.revokeObjectURL(pictures.get(key).url);
  pictures.delete(key);
  showReferences();
};
function baseImage(job) {
  if (job.base === 'bow') return 'bow-shot-' + dir + '.jpg';
  return job.base + (job.base === 'hit' ? '-grid-' : '-strip-') + dir + '.jpg';
}
function showReferences() {
  clearCopyResults();
  const job = work[task], bow = job.base === 'bow', steel = index === 1 || index === 2;
  const local = pictures.get(slotKey());
  const stock = steel ? '' : baseImage(job);
  const src = local?.url || stock;
  const label = steel ? 'Full steel from A' : job.sheet;
  const img = $('ref-img-1'), file = $('ref-save-1');
  $('ref-title-1').textContent = label;
  $('ref-2').hidden = index !== 0;
  $('ref-1').hidden = !bow && steel;
  $('ref-1').querySelector('.image').hidden = !src;
  $('ref-1').querySelector('.actions').hidden = !src;
  $('pick').hidden = !!src;
  $('pick-label').textContent = steel ? 'Choose result A' : 'Choose ' + titleCase(dir) + ' shot';
  if (src) {
    img.src = file.href = src;
    img.alt = label + ' · ' + titleCase(dir);
    file.download = local?.name || 'brotown-' + stock;
  } else {
    img.removeAttribute('src');
    file.removeAttribute('href');
  }
  $('file-options').hidden = !bow;
  $('replace').hidden = !src;
  $('replace').textContent = steel ? 'Change A' : 'Change shot';
  $('restore').hidden = !local;
  $('restore').textContent = stock ? 'Use original' : 'Remove';
  $('file-hint').textContent = local ? 'Local image · this tab only' : !src ? 'Choose here or attach directly in Gemini.' : '';
  $('file-error').textContent = bow && local && Math.abs(local.ratio - 3) > .04 ?
    'Check this image. A bow sheet needs three square frames in one row.' : '';
  const fix = bow && !steel && fixes[dir];
  $('tip').hidden = !fix;
  $('tip').open = false;
  if (fix) {
    $('tip-title').textContent = fix[0];
    $('p-fix').textContent = PROMPTS['p-fix'] = fix[1] + ' Keep the exact canvas size, scale, three square cells and white margins. No arrow or additional marks.';
  }
  const instructions = [
    'Start a new Gemini chat. Paste image 1, then image 2, then the prompt.',
    bow ? 'Start a new Gemini chat. Attach only the full steel sheet you saved in A. Then paste the chest prompt.' :
      'Stay in the chat where you made A. Paste the chest prompt without adding images.',
    bow ? 'Start a new Gemini chat. Reuse the full steel sheet from A. Paste the legs prompt.' :
      'Stay in the same chat. The legs prompt uses the full steel sheet from A. No new images needed.',
    'Start a new Gemini chat. Attach only the original unarmored ' + job.sheet.toLowerCase() + ' sheet, then paste the prompt.',
  ];
  $('instruction').textContent = instructions[index];
  const reviews = [
    bow ? 'Keep the bow, string and hands in place in all three frames. Save the full sheet for B and C.' :
      'Check the collar sits below the jaw and each pose fits its space. Keep this chat for B and C.',
    'Only the torso and shoulder plates should remain. Check the collar and the empty space below the waist.',
    'Keep the hip plates, greaves and boots. Check each foot stays in place and the upper half is empty.',
    'Check the shirt is plain light gray and the head, hands, pants and boots match the base sheet.',
  ];
  $('review').textContent = reviews[index];
}

function nextStep() {
  const dirs = directionsFor(task);
  const total = dirs.length * passes.length;
  const start = dirs.indexOf(dir) * passes.length + index;
  for (let delta = 1; delta < total; delta++) {
    const pos = (start + delta) % total, d = dirs[Math.floor(pos / passes.length)], i = pos % passes.length;
    if (!completed.has(uid(task, d, i))) return { d, i };
  }
  return null;
}
function renderProgress() {
  const isDone = (d, i) => completed.has(uid(task, d, i));
  let count = 0;
  for (const btn of $('directions').children) {
    const d = btn.dataset.dir;
    const n = passes.filter((_, i) => isDone(d, i)).length;
    count += n;
    btn.setAttribute('aria-pressed', String(d === dir));
    btn.setAttribute('aria-label', titleCase(d) + ', ' + n + ' of 4 done');
    btn.classList.toggle('complete', n === passes.length);
  }
  [...$('passes').children].forEach((btn, i) => {
    btn.setAttribute('aria-pressed', String(i === index));
    btn.classList.toggle('complete', isDone(dir, i));
    btn.setAttribute('aria-label', passes[i].letter + ' ' + passes[i].name + (isDone(dir, i) ? ', done' : ''));
  });
  $('count').textContent = count + ' of 20 done';
  $('gear').querySelector('progress').value = count;
  const checked = isDone(dir, index);
  $('done').setAttribute('aria-pressed', String(checked));
  $('done-label').textContent = checked ? 'Done' : 'Mark done';
  const next = nextStep(), roll = task === 'bow-armor';
  $('next').hidden = !next && !checked;
  $('next').querySelector('span').textContent = next ?
    (dir === next.d ? 'Next · ' : titleCase(next.d) + ' · ') + passes[next.i].name :
    roll ? 'Dodge roll' : 'What to send';
}
$('done').onclick = () => {
  const id = uid(task, dir, index);
  if (completed.has(id)) completed.delete(id);
  else completed.add(id);
  remember();
  renderProgress();
};
$('next').onclick = () => {
  const next = nextStep();
  if (!next) location.hash = task === 'bow-armor' ? 'roll' : 'send';
  else {
    select(next.d, next.i);
    $('passes').children[index].focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
};

// Preserve explicit direction links across reloads without adding a browser
// history entry for every change. Leave the plain task link free to resume.
function syncDirection(name, d) {
  const url = new URL(location.href);
  const legacy = name.startsWith('bow') && url.searchParams.has('shot');
  if (!legacy && !url.hash.includes('/')) return;
  if (legacy) url.searchParams.delete('shot');
  url.hash = name + '/' + d;
  if (url.href !== location.href) history.replaceState(null, '', url);
}
function select(d, i) {
  syncDirection(task, d);
  dir = d;
  index = i;
  remember();
  const job = work[task], pass = passes[i];
  $('job-name').textContent = job.title;
  $('job').textContent = titleCase(dir) + ' · ' + pass.name;
  const text = job.prompts(dir)['p-' + job.key + pass.key];
  $('p-gear').textContent = PROMPTS['p-gear'] = text;
  $('base-link').href = '#' + job.base + (job.base === 'run' ? '' : '/' + dir);
  $('base-link').textContent = 'Open ' + job.sheet.toLowerCase() + (job.base === 'run' ? ' test' : ' base poses');
  showPrompt(false);
  showReferences();
  $('copy-gear').textContent = $('copy-gear').dataset.label = 'Copy prompt ' + pass.letter;
  renderProgress();
}

// Keep the old bookmarks working. A task with no direction resumes its checklist.
const aliases = { 'bow-gear': 'bow-armor', 'act-armour': 'hit-armor', 'run-armour': 'run-armor', 'armour-again': 'armour' };
function menu(open) {
  $('menu').setAttribute('aria-expanded', String(open));
  $('tasks').classList.toggle('open', open);
}
$('menu').onclick = () => menu(!$('tasks').classList.contains('open'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('tasks').classList.contains('open')) {
    menu(false);
    $('menu').focus();
  }
});
document.addEventListener('click', e => {
  if (!$('tasks').contains(e.target) && !$('menu').contains(e.target)) menu(false);
});
$('tasks').addEventListener('click', e => {
  if (e.target.closest('a')) menu(false);
});
let loadedRun = false;
function route() {
  menu(false);
  clearCopyResults();
  const [raw, requested] = location.hash.slice(1).split('/');
  const key = Object.hasOwn(aliases, raw) ? aliases[raw] : raw;
  task = tasks.has(key) ? key : 'bow-armor';
  const link = tasks.get(task);
  document.title = link.textContent.trim() + ' · Bro Town Art Studio';
  for (const a of tasks.values()) {
    if (link === a) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (link.closest('details')) link.closest('details').open = true;
  const armor = Object.hasOwn(work, task);
  for (const page of $('workspace').children) page.hidden = page.id !== (armor ? 'gear' : task);
  const shot = requested || (['bow', 'bow-gear', 'bow-armor'].includes(raw) && new URLSearchParams(location.search).get('shot'));
  if (armor) {
    const saved = positions.get(task), dirs = directionsFor(task);
    const d = dirs.includes(shot) ? shot : saved?.dir || dirs[0];
    createChoices();
    select(d, saved?.dir === d ? saved.index : firstOpen(d));
  } else if (task === 'bow') {
    pickBow(Object.hasOwn(BOW_TURNS, shot) ? shot : positions.get('bow-armor')?.dir || 'east');
  } else if (task === 'run' && !loadedRun) {
    loadedRun = true;
    makeRun();
  } else if (Object.hasOwn(RUN_FRAMES, requested)) {
    if (task === 'hit') pickHit(requested);
    if (task === 'swing') pickSwing(requested);
    if (task === 'roll') pickRoll(requested);
  }
  if (raw === 'armour-again') $('armour-again').scrollIntoView();
  else window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => {
  route();
  $('workspace').focus({ preventScroll: true });
});
for (const btn of document.querySelectorAll('[data-enlarge]')) {
  btn.onclick = () => {
    const img = $(btn.dataset.enlarge);
    $('large-img').src = img.src;
    $('large-img').alt = img.alt;
    $('lightbox').showModal();
  };
}
$('lightbox').onclick = e => { if (e.target === $('lightbox')) $('lightbox').close(); };
route();
