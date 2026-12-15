/* v2.3.7165: MADE by tools/art/figure-render/newbro-gear.py from Gemini's
   edits of his standing picture (card ART): his armour and shirt, and the
   facings each is drawn in (public/sprites/newbro/gear/<layer>/) -- never
   edit by hand.  Read by ./newBroGearSheets.js and ./characterPortrait.js
   only while ?newbro=1 is on.  No imports.  RUN_FACINGS (--run): the
   facings his RUN wears each in, from Gemini's edits of his run strip
   (<layer>/run-<dir>.png, a frame for each of his run's). */
/* from gear-legs4-gemini.jpg, gear-chest4-gemini.jpg, gear-shirt-gemini.jpg; legs alone: gear-legs5-gemini.jpg; chest alone: gear-chest5-gemini.jpg; the tee's white at 215.1 */
/* run south from run-south-arm-a-gemini.jpg, run-south-arm-a-gemini.jpg, run-south-arm-shirt-gemini.jpg; legs alone: run-south-arm-legs-gemini.jpg; chest alone: run-south-arm-chest-gemini.jpg; the tee's white at 208.7 */
/* run southwest from run-southwest-arm-a-gemini.jpg, run-southwest-arm-a-gemini.jpg, run-southwest-arm-shirt-gemini.jpg; legs alone: run-southwest-arm-legs-gemini.jpg; chest alone: run-southwest-arm-chest-gemini.jpg; the tee's white at 209.3 */
/* run northeast from run-northeast-arm-a-gemini.jpg, run-northeast-arm-a-gemini.jpg, run-northeast-arm-shirt-gemini.jpg; legs alone: run-northeast-arm-legs-gemini.jpg; chest alone: run-northeast-arm-chest-gemini.jpg; the tee's white at 199.6 */
/* run north from run-north-arm-a-gemini.jpg, run-north-arm-a-gemini.jpg, run-north-arm-shirt-gemini.jpg; legs alone: run-north-arm-legs-gemini.jpg; chest alone: run-north-arm-chest-gemini.jpg; the tee's white at 218.5 */
/* run east from run-east-arm-a-gemini.jpg, run-east-arm-a-gemini.jpg, run-east-arm-shirt-gemini.jpg; legs alone: run-east-arm-legs-gemini.jpg; chest alone: run-east-arm-chest-gemini.jpg; the tee's white at 210.2 */
export const LAYERS = ["shirt", "legs", "chest", "arms"];
export const FACINGS = {"shirt":["south","southwest","east","northeast","north"],"legs":["south","southwest","east","northeast","north"],"chest":["south","southwest","east","northeast","north"],"arms":["south","southwest","east","northeast","north"]};
export const RUN_FACINGS = {"shirt":["south","southwest","east","northeast","north"],"legs":["south","southwest","east","northeast","north"],"chest":["south","southwest","east","northeast","north"],"arms":["south","southwest","east","northeast","north"]};
