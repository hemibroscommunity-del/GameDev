/* The field guide describes the painted creatures. The order, names and
   homes come from the same art manifest the world uses. Shapes and timings
   are checked against server/src/fieldcombos.js and telegraph.js by the
   field-combos suite. These labels never select a monster or resolve a hit. */
import { BESTIARY as FIELD_ART } from './fieldArt.js';
import { ZONES } from './zones.js';
import { EFFECTIVENESS } from './gameSystems.js';

function page(type, attack, windupMs, beats, cue, counter, description) {
  return { type, attack, windupMs, beats, cue, counter, description };
}

// Every Verdant spawn still has the blue slime's delayed death burst.
// The other 32 signatures use the close-range combo slot from level 6.
const pages = {
  M000: page('Ooze', 'Death Burst', 1600, 1,
    'At zero health it swells for 1.6 seconds.',
    'Back away or point your shield at the dying slime.',
    'A puddle of forest dew with a talent for spitting. Its last blast can knock you back.'),
  M001: page('Beast', 'Shield Rush', 850, 1,
    'A narrow lane lights up in front of the Guard.',
    'Step sideways and strike past its guarded front.',
    'Overlapping scales of bark shield its face. Step clear when it dies to avoid the burst.'),
  M002: page('Insectoid', 'Seed Volley', 950, 3,
    'Three circles light up in order, 320 ms apart.',
    'Move into the first circle once its seed lands.',
    'Those two broad leaves are wings. Keep clear of the burst when this bug falls.'),
  M003: page('Insectoid', 'Crosscut', 900, 2,
    'Two diagonal cuts form an X, one after the other.',
    'Stay in a gap between the arms of the X.',
    'Two hooked blades hide under its pink petals. Leave room for a final burst when it falls.'),
  M004: page('Humanoid', 'Root Cage', 1200, 2,
    'Three sides of a box strike before the middle.',
    'Take the open side straight away from the Elder.',
    'A crown of moss frames the rings of this ancient stump. It bursts when it dies.'),

  M005: page('Insectoid', 'Twin Vents', 900, 1,
    'Two hot strips flank a narrow gap.',
    'Hold the gap. Its back is armored until impact.',
    'The seams in its black shell glow with molten rock. A hit can leave you burning.'),
  M006: page('Beast', 'Tail Hook', 800, 2,
    'A short stripe hooks back toward the newt.',
    'Step inside the bend and avoid the return stroke.',
    'A flame with four little feet, it can curl its blazing tail into a perfect hook.'),
  M007: page('Beast', 'Bank Shot', 1050, 2,
    'A straight lane bends sharply past you.',
    'Dodge to the side opposite the bend.',
    'Cracks glow along its rocky back. Its curled horns shine even brighter.'),
  M008: page('Humanoid', 'Furnace Blast', 1150, 2,
    'A short strip ends in a wider blast circle.',
    'Slip past one shoulder before the blast spreads.',
    'The heat of the Flame Fields follows this little miner everywhere. Watch for burning footprints.'),

  M009: page('Winged', 'Quill Rows', 900, 2,
    'Two parallel rows of quills strike in turn.',
    'Stay between the rows until both have passed.',
    'Each feather is a sliver of blue ice. When the owl folds its wings, it looks like a frozen pine cone.'),
  M010: page('Beast', 'Ice Crush', 950, 2,
    'Two rows of ice close in. A circle follows.',
    'Step across the rows and clear the circle.',
    'A blizzard gave this snowball a life of its own. At half health it can burrow under the snow.'),
  M011: page('Beast', 'Double Chime', 1100, 2,
    'A small ring strikes, then a larger one.',
    'Get close to the yak. Both rings leave a safe core.',
    'Horns of solid ice curl out through a shaggy coat so thick it hides the bell.'),
  M012: page('Beast', 'Mirror Step', 1000, 2,
    'Two prints appear on opposite sides of the fox.',
    'Sidestep the first print and avoid its twin.',
    'The ice on its brow catches the light. Its great plume of a tail throws the same glint back.'),

  M013: page('Beast', 'Return Cut', 800, 1,
    'One slanted stripe runs back toward the fennec.',
    'Step across the stripe before it flashes.',
    'Two little whirlwinds form its ears. A gust from this fox can shove you backward.'),
  M014: page('Winged', 'Broken Fan', 950, 1,
    'Four rays spread out with a gap in the middle.',
    'Stay in the middle gap, away from the narrow tip.',
    'Two spirals of air form its hood. When it strikes, its tail uncoils into a gust that splits four ways.'),
  M015: page('Winged', 'Shear Gust', 850, 1,
    'A narrow gust hits the first fighter in its path.',
    'Step aside or face it and block for a friend.',
    'A living tornado skims the dunes. Look for two bright eyes in the spiral of wind and sand.'),
  M016: page('Winged', 'Dive Landing', 1100, 2,
    'Two wing marks strike before the landing circle.',
    'Move wide of both wings and the circle beyond.',
    'Sailors once mistook its wings for a pair of clouds. Then the clouds folded into a dive.'),

  M017: page('Beast', 'Drill Eruption', 1000, 1,
    'A single circle marks where you stood.',
    'Walk out of the circle before the ground erupts.',
    'A spiral drill juts from a body of solid granite. One blow can leave you dazed.'),
  M018: page('Beast', 'Temple Stamp', 1200, 1,
    'A square footprint forms around your position.',
    'Cross the nearest edge before the square fills.',
    'Four slow feet carry a tiny stone temple, complete with moss and crumbling steps.'),
  M019: page('Winged', 'Echo Strike', 900, 2,
    'The same straight lane strikes twice.',
    'Stay beside the lane until the echo passes.',
    'Its violet wings look like two halves of a broken crystal. Its echo travels back along the same path.'),
  M020: page('Beast', 'Fault Line', 1050, 2,
    'Two fists land. The ground splits between them.',
    'Dodge the fists and step off the line between them.',
    'A piece of the cave wall got up to see who was digging. Its boulder fists can split the ground.'),

  M021: page('Beast', 'Lightning Trail', 850, 3,
    'Three short strikes trace a zigzag.',
    'Wait outside the bends or follow the spent marks.',
    'Forks of lightning trace its long ears. Spread out so a shock cannot reach your friends.'),
  M022: page('Winged', 'Shock Lanes', 1100, 2,
    'Two outside strips strike before the center.',
    'Step onto a spent strip before the middle hits.',
    'A stray spark grew an eye and a tangle of tentacles. Its shock can jump to nearby friends.'),
  M023: page('Aquatic', 'Live Ring', 1000, 1,
    'A bright rim surrounds a clear center.',
    'Stay inside the ring or move beyond its outer edge.',
    'Yellow lightning ripples along its violet spine. Even a tight coil cannot break the current.'),
  M024: page('Winged', 'Lightning Sweep', 1200, 3,
    'Three bolts sweep through a quarter turn.',
    'Step behind each bolt as it fades.',
    'Lightning forks from the edges of its wings. Watch its chest glow just before the first bolt.'),

  M025: page('Aquatic', 'Broadside', 1000, 1,
    'A wide strip cuts across your path.',
    'Cross the strip. Attack from the front or rear.',
    'It wears a breaking wave for a shell. Both sides are guarded during the warning.'),
  M026: page('Aquatic', 'Spine Volley', 940, 1,
    'The puffer swells, holds its aim and fires five spines in a fan.',
    'Sidestep when it stops turning or face it with your shield raised.',
    'A bubble bristling with sharp drops of water, this little fish has barely enough room for fins.'),
  M027: page('Aquatic', 'Cannon Burst', 950, 2,
    'A narrow shot ends in a delayed round blast.',
    'Dodge sideways past the edge of the blast circle.',
    'A whirlpool churns inside each claw. Its shots land with the force of a breaking wave.'),
  M028: page('Aquatic', 'Tentacle Cross', 1200, 2,
    'A ring strikes before a cross cuts through it.',
    'Start inside the ring, then slip between the arms.',
    'A wave curls over its eyes. Eight currents twist into arms that lash out in pairs.'),

  M029: page('Beast', 'Double Spit', 950, 2,
    'Two offset circles flash with a pause between.',
    'Leave both circles and wait for the second splash.',
    'Pink mushrooms sprout between bulging sacs of green venom. A splash from either cheek can poison you.'),
  M030: page('Insectoid', 'Twin Lanterns', 1000, 1,
    'Two round marks overlap and flash together.',
    'Back away from both marks. The seam is dangerous.',
    'Swirls of green venom light up its purple wings. Even the tips of the wings drip poison.'),
  M031: page('Beast', 'Shell Spiral', 1150, 2,
    'Two angled strokes curl inward under a blue rim.',
    'Use the open side. Strike after the first flash.',
    'Green slime trails under a glass shell. The shell protects every side until the first strike.'),
  M032: page('Beast', 'Pitcher Trap', 1050, 1,
    'Two pads touch just beyond your position.',
    'Step toward the Maw to clear the near edge.',
    'A pool of yellow venom gleams inside the pink pitcher. Look closely at the rim and you can count its teeth.'),
};

export const BESTIARY = Object.freeze(FIELD_ART.map(({ id, name, land }) => {
  const element = ZONES[land].element;
  const weakness = EFFECTIVENESS.find(([, target]) => target === element)?.[0];
  return Object.freeze({ id, name, land, element, weakness, deathBurst: land === 'verdant', ...pages[id] });
}));

const byId = new Map(BESTIARY.map(entry => [entry.id, entry]));
export function bestiaryEntry(id) {
  return byId.get(id) || null;
}
