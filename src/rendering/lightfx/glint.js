/* ═══ v2.3.2710: METAL THAT CATCHES THE LIGHT ═══
 *
 * Owner: "adding material-specific textures or shine."
 *
 * WHY METAL NEEDS HELP.  Every metal in the game is ONE steel image drawn with
 * a tint (materialTints.js, v2.3.1757) -- the reason a copper set costs no
 * more memory than a steel one.  But a tint can only multiply, so a copper
 * plate's brightest highlight comes out copper-coloured rather than bright,
 * and highlights are most of what makes metal read as metal.  The glint gives
 * them back for a moment: a narrow band of the metal's own shine colour sweeps
 * across the piece, strongest on its already-bright pixels (so the steel
 * shines and the leather grip barely does).
 *
 * QUALITY IS THE CADENCE.  A normal piece catches the light every few
 * seconds; the better the grade, the more often and the brighter, and a godly
 * piece gleams gold on a short cycle -- the grades are the gear's whole value
 * since v2.3.2664, and this is the first time one is visible on the
 * character rather than only in the bag.  Other players' grades are not on
 * the wire (the relay carries the metal, `wpnMat`, and not the grade), so
 * their gear glints at the normal cadence until one is sent.
 *
 * WHAT GLINTS: metal only, by the rules the tint pipeline already has --
 * swords and greatswords in a metal (weaponMaterial: never a bow or staff),
 * and the plate and greaves art.  Cloth, bows, staffs and bare hands never do.
 *
 * COST.  A filter on a sprite is an extra render pass for that sprite, so the
 * filter is attached ONLY for the half-second a sweep is crossing it and
 * removed after; between sweeps a piece costs nothing.  Each piece's sweep
 * starts at its own offset (a hash of who and which slot), so a room of
 * players does not flash in unison -- which is also what keeps the number of
 * filtered sprites in any one frame small.
 *
 * ═══ v2.3.2864: A SOFT SHINE THAT STAYS (PREVIEW, OFF UNLESS ASKED FOR) ═══
 *
 * Owner: "aside from the glint can you see what adding a permanent soft shine
 * to armor and sword (and other metals) would look like?"
 *
 * The same filter, with a second term that never switches off: the art's own
 * highlights lifted toward the metal's shine colour, a little more on the side
 * of the piece that faces the zone's sun.  It fixes the thing the tint cannot
 * (materialTints.js, v2.3.1761: "a tint MULTIPLIES, so the ceiling is the art
 * itself"): a copper plate's brightest pixel is copper-coloured, never bright.
 * The shader divides the tint back out to find where the steel art was bright,
 * then adds light there, so copper gets real highlights and stays copper.
 *
 *     ?sheen=1   turn it on on this device (remembered)
 *     ?sheen=0   off again
 *
 * THE COST IS WHY IT IS A PREVIEW.  A filter is an extra render pass for the
 * sprite it is on; the glint pays it for half a second every few seconds, the
 * sheen pays it every frame, for every metal piece on screen -- three for a
 * player in plate, greaves and a sword, so a busy plaza of armoured players is
 * dozens of passes a frame.  If the look is wanted, the shipping version
 * should not be a filter: bake one highlight mask per gear sheet (shared by
 * all three metals) and draw it as an additive sprite over the piece, which
 * batches like any other sprite.
 *
 * It also reaches the one piece the glint never did: jogging in a full set of
 * one metal, the armour is drawn as a single knight figure ON THE BODY sprite
 * (entityRenderer _fullsetFrame), and the chest and leg layers are empty.
 *
 * ═══ v2.3.2887: ON FOR EVERYONE, ON EVERY ANIMATION ═══
 *
 * Owner, after the previews: "Push the metal shine to main and I'll revert it
 * if I don't like it ... make sure the shine stays on through every armor
 * animation and through different recolors (like copper recolored from the
 * original steel)".
 *
 * So the switch is ON unless a device turns it off (`?sheen=0`, remembered;
 * `?sheen=1` puts it back).  The cost above is the price taken on with it --
 * if phones feel it, the baked mask is the cheaper form of the same look.
 *
 * And it now reaches the three things on OTHER players it missed: their bow
 * shot (its chest and greaves, and the greaves on the running legs under a
 * moving shot), the running legs under their moving sword swing, and their
 * chop / cook / fire figures.  On YOUR figure, the arm and hand re-drawn over
 * a sword are clones of the body, so in a full set they are plate too (see
 * unmaskedArea for why they need their filter pinned).  Every metal is one
 * steel image under a tint,
 * and the filter reads the tint off the sprite it is on, so wherever it is
 * attached copper stays copper and iron stays iron.  mp-sheenall walks every
 * armour animation, yours and another player's, in all three metals and
 * fails on any metal piece drawn without it -- it finds the metal by the art
 * file each sprite is drawing, not by this file's list, so a new stand-in
 * that nobody adds here is caught rather than trusted.
 *
 * ═══ v2.3.2914: SOFTER, AND THE SWEEP IS GONE ═══
 *
 * Owner, with it live: "I think the shine needs to be dialed back just a bit.
 * It also doesn't need the occasionally 10 second flash animation (to show
 * the shine).  I just don't want it to look like white spots (rather than
 * shine) on the armor and it's on the edge of looking like that right now."
 *
 * THE WHITE SPOTS WERE THE CLIP, NOT THE STRENGTH.  The sheen was ADDED to
 * the pixel and capped at white, and on the sun side every steel pixel from
 * about 0.72 up reached the cap -- a flat white patch wherever the art's
 * highlights sit.  Measured on one frozen standing figure (phone, dpr 3):
 * ~1,000 pixels of a steel set pushed to flat white.  Turning the strength
 * down barely moved it -- 55% of the strength still left ~670 -- because the
 * brightest highlights clip at almost any strength.  So the added light now
 * ROLLS OFF toward a ceiling below white (SHEEN_CEIL x the metal's shine
 * colour) instead of clipping: a small lift behaves as before, a big one
 * approaches the ceiling and stops.  Flat-white pixels: 0 in every metal.
 * The mid-tones keep about 60-75% of their old lift, and the would-be-white
 * highlights come out a light metal colour -- bright
 * copper for copper, gold for a godly piece (whose gold used to wash out to
 * white at exactly its brightest points).
 *
 * The periodic sweep (the "flash") is off: AUTO_SWEEP.  The band is still in
 * the shader and `force` still pins it, for pictures and QA.
 */
import { Filter, Matrix, Rectangle } from 'pixi.js';
import { weaponMaterial } from '../traits/materialTints.js';
import { gearArt, gearMaterial } from '../gearVariants.js';
import { getEquip } from '../gearCatalog.js';
import { Sprite, Texture, BufferImageSource, RenderTexture } from 'pixi.js';   /* v2.3.2904: the loading-screen warm-up (prewarmGlintPipe); v2.3.5237: its self-test */
import { selfDraw, selfQueue, selfSkip, selfTestOn, selfSheenRgba, glintCpu, SELF_SHEEN, SELF_GRADE, SELF_SIZE } from '../selfTest.js';   /* v2.3.5237: the self-test at the door (card O PR 14c) */
import { SHEEN_LIFT } from './sheenLift.js';   /* v2.3.3453: the sheen's lines, shared with sheenBatch.js */
import { sheenBatchOn, sheenParams } from './sheenBatch.js';   /* v2.3.3453: the shine drawn in the frame */
import { isSharpPiece } from '../sharpPixels.js';
import { laneKnob, onKnob } from '../../game/drawLanes.js';   /* v2.3.5229: the shine is a knob of the lanes (card O PR 9) */
import { swValue } from '../../game/switches.js';   /* v2.3.5232 (card O PR 12): through the page's one reader */

const FRAG = `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
/* highp to match the vertex stage -- see the note in shadows.js */
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
uniform float uProgress;
uniform float uStrength;
uniform vec3 uColor;
uniform float uSheen;
uniform vec2 uSun;
/* v2.3.3321: the figure's frame in this sprite's frame's 0-1 units (x, y,
   width, height); width 0 when there is none -- see the sheen's sun side */
uniform highp vec4 uFig;
uniform vec3 uTint;
/* v2.3.3142: the piece's GRADE, seen (rare blue, elite orange, godly a moving
   rainbow) -- rgb its colour, a how strong (0: a normal piece, no grade
   look); uPrism 1 for godly; uTime seconds, for the rainbow's drift; uRim
   the edge's width in the input's pixels */
uniform vec4 uGrade;
uniform float uPrism;
uniform float uTime;
uniform float uRim;
/* +1: a torso -- its BOTTOM edge is not drawn (the greaves are drawn under
   it, so it is a seam, not an outline); -1: greaves -- their top edge is not;
   0: the whole figure (a full set while jogging) */
uniform float uRimSkip;
/* v2.3.3953: a full set's figure (one picture on the body sprite while
   jogging) wears TWO grades -- the torso's (uGrade, uPrism) above the waist
   and the greaves' (uGrade2, uPrism2) below it; uSplitY the waist row in the
   frame's 0-1 units (jogWaist.js), 0 for any other piece: one grade over it */
uniform vec4 uGrade2;
uniform float uPrism2;
/* Rare is polished metal. Only elite and godly cast an exterior glow. */
uniform vec2 uRare;
uniform float uSplitY;

/* v2.3.3953: the glow's opacity at the art's edge (it fades out from there) */
const float GLOW_A = 0.8;

/* v2.3.2914: how far toward the metal's shine colour the sheen may take a
   pixel -- 0.92 of it, so steel tops out at a light grey (235), never white */
const float SHEEN_CEIL = 0.92;

/* a hue (0-1) as a fully saturated colour */
vec3 hueRgb(float h)
{
    return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
}

void main()
{
    vec4 c = texture(uTexture, vTextureCoord);
    vec2 p = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
    float t = mix(-0.25, 1.25, uProgress);
    float d = (p.x * 0.75 + (1.0 - p.y) * 0.65) / 1.4 - t;
    float band = exp(-(d * d) / 0.006);
    float lum = c.a > 0.0 ? dot(c.rgb / c.a, vec3(0.299, 0.587, 0.114)) : 0.0;
    float k = band * uStrength * (0.3 + 0.7 * lum);
${SHEEN_LIFT}    /* the sweep's band (only when pinned now -- see AUTO_SWEEP) still adds */
    col = min(col + uColor * k, vec3(1.0));
    /* v2.3.3142: THE GRADE.  Owner: "change the outline hue or something on
       the armor so it retains the color but has highlights.  So rare is
       blue, elite is orange, godly is prismatic".  Two strokes, both inside
       the piece's own silhouette (the filter sees only its own sprite, so an
       edge drawn OUTSIDE it would paint over the neck, wrists and waist the
       next layer owns):
         - its EDGE, the pixels with empty space within uRim of them, drawn in
           the grade's colour;
         - its HIGHLIGHTS, where the steel art was bright (the sheen's own
           mask), lit in that colour at their own brightness -- so a copper
           plate stays copper and gleams blue.
       Godly's colour is a rainbow laid diagonally across the piece -- about
       a whole spectrum from shoulder to boot, so every hue is on the figure
       at once -- that drifts with time.
       ═══ v2.3.3953: THE EDGE IS A SOFT GLOW, OUTSIDE THE ARMOUR ═══
       The owner: "less of a hard outline and more of a tight glow.  But i
       don't want it to eat into armor that's already there: it makes the
       armor look too small otherwise."  The v2.3.3142 edge repainted the
       art's own outer pixels at 92% of the grade's colour, so the plate read
       a rim smaller all round.  Now NO pixel of the art changes shape or
       colour for the edge: the glow is drawn in the open space round the
       piece, UNDER the art (premultiplied art over glow), brightest against
       the silhouette and fading out over about two game px.  It may lie
       faintly over the neck and wrists the next layer owns -- the owner's
       new words win over v2.3.3142's reason for keeping it inside.
       The falloff from two rings of eight taps (1 and 2 rims out): a pixel
       touching the art sees about three of each ring inside it, one a rim
       out sees the far ring only, so the sums step down in four levels
       (about 1, 0.7, 0.35, 0.15, then nothing) with no extra taps. */
    vec4 outc = vec4(col * c.a, c.a);
    if (uGrade.a > 0.0 || uGrade2.a > 0.0) {
        /* v2.3.3953: which half of a full set's figure this pixel is in,
           blended over a couple of rows at the waist */
        float lo = uSplitY > 0.0 ? smoothstep(uSplitY - 0.012, uSplitY + 0.012, p.y) : 0.0;
        /* Keep each side's weight separate. A rare chest never tints
           the orange glow of the greaves where the two meet. */
        float rare = mix(uRare.x, uRare.y, lo);
        float ga = mix(uGrade.a - uRare.x, uGrade2.a - uRare.y, lo);
        vec3 rb = hueRgb(fract(uTime * 0.16 + p.x * 1.6 + p.y * 1.2));
        vec3 g1 = uPrism > 0.5 ? rb : uGrade.rgb;
        vec3 g2 = uPrism2 > 0.5 ? rb : uGrade2.rgb;
        if (uGrade.a <= uRare.x) g1 = g2;
        if (uGrade2.a <= uRare.y) g2 = g1;
        vec3 gc = mix(g1, g2, lo);
        if (c.a > 0.0) {
            float l = dot(col, vec3(0.299, 0.587, 0.114));
            vec3 lit = gc * clamp(l * 1.3 + 0.2, 0.0, 1.0);
            col = mix(col, lit, hi * 0.6 * ga);
            if (rare > 0.0) {
                /* Follow the painted bevels, even on a moving limb. Deep
                   sapphire on the bevel, cool silver on its bright crest.
                   Leave dark seams, warm copper and the silhouette intact.
                   The self-test's glintCpu mirrors this with neutral light. */
                float facet = dot(art, vec3(0.299, 0.587, 0.114));
                float cut = smoothstep(0.45, 0.68, facet);
                float crest = smoothstep(0.61, 0.94, facet);
                vec3 blue = uRare.x > 0.0 ? uGrade.rgb : uGrade2.rgb;
                vec3 sapphire = mix(blue, vec3(0.87, 0.96, 1.00), crest);
                float warmth = max(0.0, uTint.r - uTint.b);
                float polish = (0.52 + 0.20 * side) * (1.0 - 0.55 * warmth);
                col = mix(col, sapphire * (0.75 + 0.25 * facet), rare * cut * polish);
            }
            outc = vec4(col * c.a, c.a);
        }
        if (c.a < 0.999 && ga > 0.0) {
            vec2 o = uInputSize.zw * uRim;
            float s1 = 0.0, s2 = 0.0, open = 0.0;
            for (int i = 0; i < 8; i++) {
                float a = float(i) * 0.785398;
                vec2 dir = vec2(cos(a), sin(a));
                float far = texture(uTexture, vTextureCoord + o * dir * 2.0).a;
                /* open space round the piece, not a pinhole in it: some
                   direction is still empty two rims out (the gaps at a
                   gauntlet's fingers must not light up) */
                open = max(open, 1.0 - far);
                /* the seam: a torso's glow never reaches DOWN from its bottom
                   edge over the greaves (a tap upward finds it), and the
                   greaves' never UP over the torso */
                if (uRimSkip > 0.5 && dir.y < -0.3) continue;
                if (uRimSkip < -0.5 && dir.y > 0.3) continue;
                s2 += far;
                s1 += texture(uTexture, vTextureCoord + o * dir).a;
            }
            float glow = min(1.0, min(1.0, s1 * 0.45) * 0.8 + min(1.0, s2 * 0.45) * 0.35) * open;
            float gA = glow * GLOW_A * ga * (1.0 - c.a);
            outc += vec4(mix(gc, vec3(1.0), 0.12) * gA, gA);
        }
    }
    finalColor = outc;
}
`;
const VERT = `
in vec2 aPosition;
out vec2 vTextureCoord;

uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

vec4 filterVertexPosition( void )
{
    vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
    position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0*uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
    return vec4(position, 0.0, 1.0);
}

void main(void)
{
    gl_Position = filterVertexPosition();
    vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
}
`;

function makeGlintFilter() {
  return Filter.from({
    gl: { vertex: VERT, fragment: FRAG, name: 'bt-glint-filter' },
    resources: {
      glintUniforms: {
        uProgress: { value: 0, type: 'f32' },
        uStrength: { value: 0.6, type: 'f32' },
        uColor: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
        uSheen: { value: 0, type: 'f32' },                                   /* v2.3.2864 */
        uSun: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
        uFig: { value: new Float32Array([0, 0, 0, 0]), type: 'vec4<f32>' },  /* v2.3.3321 */
        uTint: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
        uGrade: { value: new Float32Array([0, 0, 0, 0]), type: 'vec4<f32>' },   /* v2.3.3142 */
        uPrism: { value: 0, type: 'f32' },
        uTime: { value: 0, type: 'f32' },
        uRim: { value: 1.5, type: 'f32' },
        uRimSkip: { value: 0, type: 'f32' },
        uGrade2: { value: new Float32Array([0, 0, 0, 0]), type: 'vec4<f32>' },   /* v2.3.3953: a full set's greaves */
        uPrism2: { value: 0, type: 'f32' },
        uRare: { value: new Float32Array(2), type: 'vec2<f32>' },
        uSplitY: { value: 0, type: 'f32' },
      },
    },
    /* at the SCREEN's resolution: the default (1 texel per CSS px) would
       redraw the sword at a third of its sharpness on a 3x phone for the
       length of every sweep -- a glint that blurs the blade is a worse blade */
    resolution: 'inherit',
  });
}

/* ═══ v2.3.2904: THE SHINE'S SHADER IS BUILT BEHIND THE LOADING SCREEN ═══
 *
 * Owner: "The game still drops in frame rate when you first wear a piece of
 * armor when running the game on my phone (iPhone 14 pro max)."
 *
 * Part of that first-wear hitch was this file.  Since v2.3.2887 the sheen is
 * on for everyone, so the first frame a player wears metal is also the first
 * frame this filter is ever drawn -- and a WebGL program is compiled and
 * linked the first time it is USED, on the main thread, inside that frame
 * (Pixi's GlShaderSystem generateProgram: the link-status read waits for the
 * compile).  Profiled in the sandbox's Chromium: generateProgram was 35 ms of
 * the first sweep's frame at 4x CPU throttle; with this warm-up it is not in
 * that frame at all.  (The sandbox draws WebGL in SOFTWARE, and its first
 * sweep is still a slow frame with or without this -- the software
 * rasteriser's own first-draw work, in another process, which says nothing
 * about a phone's GPU either way.)  On an iPhone, WebKit draws WebGL through
 * ANGLE's Metal backend, which has to turn the program into a Metal shader
 * too, on that same first use -- the kind of first-use hitch the
 * animation-preload law (CLAUDE.md) keeps out of play.
 *
 * So one filtered sprite is drawn here, behind the loading screen, the way
 * prewarmDmgFontPipe warms the damage-number pipe.  Every glint filter is
 * built from the SAME GlProgram (GlProgram.from caches it by its source), so
 * compiling it once compiles it for all of them, and the filter used for the
 * warm-up is kept for the first real shine to take (GlintSystem._filter).
 * Nothing is left on screen: the canvas is under the loading overlay, and the
 * next game frame redraws the whole of it. */
const _warmFilters = [];
const _warmStats = { runs: 0, ok: 0 };
let _selfOff = false;   /* v2.3.5239: its self-test found the filter wrong (card O PR 15) */
if (typeof window !== 'undefined') window.__btGlintWarm = () => ({ ..._warmStats, pooled: _warmFilters.length, selfOff: _selfOff });   /* QA */
export function prewarmGlintPipe(renderer) {
  if (!renderer) return false;
  _warmStats.runs++;
  let spr = null, f = null, ok = false;
  try {
    f = makeGlintFilter();
    spr = new Sprite(Texture.WHITE);
    /* small on purpose: the program does not depend on the size, and the
       texture the pass borrows stays in Pixi's pool for good -- 32 px is a
       128x128 texture even at an iPhone's 3x, not a megabyte */
    spr.width = 32; spr.height = 32;
    spr.alpha = 0.001;   /* must actually draw -- alpha 0 is skipped (see prewarmDmgFontPipe) */
    /* both terms on, the sweep and the sheen: one program either way, but a
       pass that exercises the whole shader is the honest warm-up */
    const u = f.resources.glintUniforms.uniforms;
    u.uProgress = 0.5; u.uSheen = 1;
    u.uGrade[3] = 1; u.uPrism = 1;   /* v2.3.3142: and the grade's look, so its branch is warmed too */
    u.uGrade2[3] = 1; u.uRare[1] = 1; u.uSplitY = 0.5;   /* v2.3.3953: and a full set's two halves */
    spr.filters = [f];
    renderer.render({ container: spr });
    ok = true;
  } catch (e) { ok = false; }
  try { if (spr) { spr.filters = null; spr.destroy(); } } catch (e) { /* best-effort */ }
  if (ok) _warmStats.ok++;
  if (ok && f && !_warmFilters.length) _warmFilters.push(f);   /* one is enough; a second loading screen does not stack them */
  else if (f) { try { f.destroy(); } catch (e) { /* best-effort; the shared program is never destroyed with it */ } }
  if (ok && !_selfTested.has(renderer)) { _selfTested.add(renderer); glintSelfTest(renderer); }
  return ok;
}

/* ═══ v2.3.5237: THE SELF-TEST AT THE DOOR (card O PR 14c; selfTest.js) ═══
   Built, the glint's filter draws the shine's known picture twice -- its
   sweep's strength 0, the sun's side 0, no figure frame, a white tint: the
   shine alone (SHEEN_LIFT, as the sheen batcher's), then with a rare
   piece's grade (its highlights lit blue) -- held to the CPU's answer
   (selfTest.js glintCpu), a channel allowed 4 (a phone's half precision).
   v2.3.5239 (the planner, for the owner): a wrong picture falls back ALONE:
   no piece is filtered (`_selfOff`, in update): what the filter drew -- a
   pinned sweep, a grade's look, a shine not drawn in the frame -- is drawn
   plain; the shine in the frame (sheenBatch.js, its own test) is kept.
   Once a renderer (a second loading screen warms again: one test). */
const _selfTested = new WeakSet();
function glintSelfTest(renderer) {
  if (!selfTestOn()) { selfSkip('glint', 'no self-test on this page (?selftest=0)'); return; }
  const t0 = performance.now();
  const pic = selfSheenRgba();
  const rts = [], wants = [];
  for (const grade of [null, SELF_GRADE]) {
    let spr = null, f = null;
    try {
      f = makeGlintFilter();
      const u = f.resources.glintUniforms.uniforms;
      u.uProgress = 0; u.uStrength = 0; u.uSheen = SELF_SHEEN.k;
      u.uColor[0] = SELF_SHEEN.r; u.uColor[1] = SELF_SHEEN.g; u.uColor[2] = SELF_SHEEN.b;
      if (grade) { for (let k = 0; k < 4; k++) u.uGrade[k] = grade[k]; u.uPrism = 0; u.uRare[0] = grade[3]; }
      const src = new BufferImageSource({ resource: pic, width: SELF_SIZE, height: SELF_SIZE, alphaMode: 'premultiplied-alpha', label: 'bt-glint-selftest' });
      spr = new Sprite(new Texture({ source: src }));
      spr.filters = [f];
      rts.push(selfDraw(renderer, spr, RenderTexture));
      wants.push({ want: glintCpu(pic, SELF_SHEEN, grade), tol: 4 });
    } catch (e) { /* what was drawn is judged; the rest unread */ }
    try { if (spr) { spr.filters = null; spr.destroy({ texture: true, textureSource: true }); } } catch (e) { /* gone */ }
    try { if (f) f.destroy(); } catch (e) { /* the shared program stays */ }
  }
  if (!rts.length) { rts.push(null); wants.push(glintCpu(pic)); }
  selfQueue('glint', renderer, rts, wants, () => { _selfOff = true; }, performance.now() - t0);
}

/* The shine colour of each metal: steel white, iron cooler, copper warm. */
export const METAL_SHINE = Object.assign(Object.create(null), {
  steel: [1.0, 1.0, 1.0],
  iron: [0.86, 0.93, 1.0],
  copper: [1.0, 0.80, 0.58],
});
/* Grade -> how often (period), how long (dur) and how bright. */
/* Strength above 1 is allowed: the shader caps each pixel at white, so a
   high strength widens the part of the band that reaches white rather than
   blowing the whole blade out.  First cut had normal at 0.55 and in the
   pictures a normal copper blade's glint could not be seen at phone size. */
/* v2.3.2864: `sheen` is the permanent shine's strength at its brightest
   (the art's highlights, on the sun side) -- it climbs with the grade too, so
   a better piece is shinier all the time, not only more often.
   THE STRONG CUT.  The preview's pictures showed three columns -- off, a soft
   sheen (0.55 for a normal piece) and a stronger one at 1.5x -- and the
   owner's answer was "I do like the strong polish previews", so the strong
   cut is the sheen.  Above 1 is fine: the shader caps each pixel at white, so
   a higher number widens the highlight rather than blowing the piece out. */
/* v2.3.2914: the numbers are unchanged; what they feed changed.  `sheen` is
   the light ADDED before the roll-off (see SHEEN_CEIL in the shader), so it
   no longer reaches white at any value -- a higher grade is still shinier,
   it approaches the ceiling sooner.  period / dur / strength are the sweep's,
   which only runs when pinned (AUTO_SWEEP). */
export const GRADE_SHINE = Object.assign(Object.create(null), {
  normal: { period: 6500, dur: 560, strength: 0.85, sheen: 0.83 },
  rare: { period: 4600, dur: 560, strength: 1.0, sheen: 0.93 },
  elite: { period: 3300, dur: 600, strength: 1.15, sheen: 1.05 },
  /* v2.3.3142: the gold is a godly WEAPON's only (`_slot`) -- godly ARMOUR
     wears the prismatic grade look below (GRADE_LOOK), and a gold sheen under
     a rainbow edge muddied both, so its sheen is its metal's */
  godly: { period: 1900, dur: 680, strength: 1.4, sheen: 1.2, color: [1.0, 0.92, 0.6] },
});

/* ═══ v2.3.3142: A WORN PIECE SHOWS ITS GRADE ═══
 * Owner: "I also think the armor should be visibly different if you're
 * wearing rare, elite, or godly.  Wondering if you can change the outline hue
 * or something on the armor so it retains the color but has highlights.  So
 * rare is blue, elite is orange, godly is prismatic".
 *
 * The shine's own filter carries it (FRAG: the piece's inner edge in the
 * grade's colour and its highlights lit in it), so it costs no new pass: a
 * metal piece is already filtered every frame for its sheen.  ARMOUR only --
 * the torso and the greaves, worn, on you and on everyone else -- as asked;
 * a sword's grade is not drawn.  It is drawn even where a device has turned
 * the sheen (or all the light effects) off: a grade is something the player
 * owns, not decoration, and only a graded piece pays for it.
 *
 * Other players' grades come from the worker (`eqg` on each player's tick
 * entry, server/src/tick.js), which counts a godly piece only when it can
 * prove it (combat.js's rule); yours from your own bag, by the same rule. */
export const GRADE_LOOK = Object.assign(Object.create(null), {
  rare: { color: [0.08, 0.39, 0.86], k: 1 },
  elite: { color: [1.0, 0.56, 0.14], k: 1 },
  godly: { color: [1.0, 1.0, 1.0], k: 1, prism: 1 },
});
/* the edge's width, in CSS px at the figure's drawn size */
/* v2.3.3953: now the glow's step, in GAME px (a frame px of the figure's
   display-sized sheets: 2 art px a game px), turned into CSS px from each
   piece's drawn size every frame (rimCss), so the glow keeps its size against
   the armour at any zoom -- it reaches two steps out from the armour.  One
   game px a step (the first cut) reached about 1 CSS px at the world's zoom
   and read as a hairline, not a glow; two reach about 2 CSS px, the old
   outline's 1.4 plus its fade.  GRADE_RIM is the fallback when a piece's
   size cannot be read. */
const GRADE_RIM = 1.4;
const GRADE_GLOW_STEP = 2;
/* v2.3.3953: one game px of a piece's frame in CSS px, as it is drawn this
   frame (its frame's box through its transforms, frameBoxNow below) */
function rimCss(spr) {
  const t = spr && spr.texture;
  const o = t && (t.orig || t.frame);
  if (!o || !(o.height > 0) || !frameBoxNow(spr, _rimBox)) return GRADE_RIM;
  const k = _rimBox[3] / o.height;
  return k > 0 && k < 64 ? GRADE_GLOW_STEP * k : GRADE_RIM;
}
/* 'n' / 'r' / 'e' / 'g', the wire's letters (tick.js eqg), as grades */
const GRADE_OF_LETTER = { n: 'normal', r: 'rare', e: 'elite', g: 'godly' };
/** A worn piece's grade as it is SEEN: godly only on a piece the server
    minted (`prov`), as combat.js and getArmorPieceDr count it. */
export function seenGrade(item) {
  const q = item && item.quality;
  if (q === 'godly' && item.prov !== 'minted') return 'elite';
  return q === 'rare' || q === 'elite' || q === 'godly' ? q : 'normal';
}
/** One of the two letters of a peer's `eqg` (0 chest, 1 legs) as a grade. */
export function peerGrade(eqg, i) {
  const ch = typeof eqg === 'string' ? eqg.charAt(i) : '';
  return GRADE_OF_LETTER[ch] || 'normal';
}

/* ═══ v2.3.2914: NO SWEEP UNLESS ASKED FOR ═══
   Owner: "It also doesn't need the occasionally 10 second flash animation (to
   show the shine)."  The periodic band across every metal piece -- by grade,
   every 1.9-6.5 s, v2.3.2710 -- is off; the permanent sheen is the shine now.
   A pinned sweep (`force`, window.__btLightFx.glint) still draws the band, for
   pictures and QA.  true brings the cadence back exactly as it was. */
const AUTO_SWEEP = false;

/* ═══ v2.3.2864: THE SHEEN'S SWITCH -- OFF UNLESS THIS DEVICE ASKED ═══ */
/* v2.3.2887: ...and now ON unless this device turned it off, the way
   lightFxOn reads -- so a storage that cannot be read (private mode) gets the
   game as it ships.  A '1' stored by the preview reads as on, as before. */
const SHEEN_KEY = 'bt-sheen';
let _sheen = null;
export function sheenOn() {
  if (_sheen !== null) return _sheen;
  let v = null;
  try {
    const w = swValue('sheen');   /* v2.3.5232 (card O PR 12): through the page's one reader */
    const m = /^(1|0|on|off)\b/.exec(w || '');   /* the old pattern's, on the value: `=0.5` is `0`, as before (the gatekeeper's sitting 26) */
    if (m) {
      v = (m[1] === '1' || m[1] === 'on') ? '1' : '0';
      localStorage.setItem(SHEEN_KEY, v);
    } else {
      v = localStorage.getItem(SHEEN_KEY);
    }
  } catch (e) { v = null; }
  _sheen = v !== '0';   /* v2.3.2887: was `v === '1'` */
  return _sheen;
}
/* v2.3.3339: `persist` false -- for this page only (the speed test) */
export function setSheen(on, persist = true) {
  _sheen = !!on;
  if (!persist) return;
  try { localStorage.setItem(SHEEN_KEY, _sheen ? '1' : '0'); } catch (e) { /* the switch still flips for this page */ }
}

/* ═══ v2.3.5229: THE SHINE IS A KNOB OF THE LANES (card O PR 9) ═══
   The metal's shine is the chip axis's first rung after the rate
   (drawLanes.js AXES; docs/LANES.md): a phone whose frames wait on the
   graphics chip, at 30 and still late, draws its metal plain.  The knob is
   read through laneKnob('shine') and told when it moves (onKnob), so a
   frame reads a boolean; the device's own switch (sheenOn: `?sheen=0`, the
   Speed test's step) still wins, so the shine is drawn when BOTH say on.  A
   rung taken or given back is one change: the shine's pieces are released
   (or taken) once, in the next frame's update -- never one a frame (TRAPS
   §218).  `?ladderpass=0` holds the passes off the ladder (drawLanes.js). */
let _shineKnob = null;
/** The lanes' shine knob is 'on' (the lane's row at the governor's rung). */
export function shineKnobOn() {
  if (_shineKnob === null) {
    try { _shineKnob = laneKnob('shine') === 'on'; } catch (e) { _shineKnob = true; }
    onKnob('shine', (v) => { _shineKnob = v === 'on'; });
  }
  return _shineKnob;
}
/** The shine drawn now: this device's switch and the lanes' knob. */
export function sheenLive() {
  return sheenOn() && shineKnobOn();
}

const METAL_ART = { steelplate: 1, steelgreaves: 1 };
/** The metal an armour item is, or null if it is not metal. */
export function armourMetal(item) {
  if (!item || item === 'none') return null;
  const art = gearArt(item);
  return (art && METAL_ART[art]) ? (gearMaterial(item) || 'steel') : null;
}

function hashPhase(s, period) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % period;
}

/* Where each figure keeps its metal pieces: the display's own layers, and
   the stand-in sprites drawn in its place during a swing or a gather. */
const SELF_WEAPON_STAND_INS = ['swordWeaponSprite'];
/* v2.3.3472: + the farmer's plate and greaves (effectsRenderer
   _updateFarmWork).  Left out when the farmer's moves came in (v2.3.3439), so
   the plate you knelt in had no shine and no grade's edge while every other
   pose's did -- the owner: "the armor art does not match what the character is
   wearing in the game while farming ... See what other animations do." */
const SELF_CHEST_STAND_INS = ['swordChestSprite', 'bowChestSprite', 'chopChestSprite', 'cookChestSprite', 'fireChestSprite', 'farmChestSprite'];
const SELF_LEGS_STAND_INS = ['swordLegsSprite', 'bowLegsSprite', 'chopLegsSprite', 'cookLegsSprite', 'fireLegsSprite',
  'swordJogLegsGearSprite', 'bowJogLegsGearSprite', 'farmLegsSprite'];

/* v2.3.4880: a slot object, made once per peer (GlintSystem._peerEntry) */
function _newSlot(key) {
  return { key, sprites: [], color: null, g: null, look: null, grade: 'normal', part: null, fig: null, nw: null, _metal: null, _grade: null };
}
function pushVisible(list, s) { if (s && s.visible && !s.destroyed) list.push(s); }

/* ═══ v2.3.2887: A MASKED SPRITE IS LIT ACROSS ITS WHOLE PICTURE ═══
   Pixi 8 shrinks an effect's working area to the mask's box
   (getFastGlobalBounds: a mask's addBounds clips it), and this shader lays
   the sun side and the sweep out across that area (`p`).  So a masked clone
   of the body -- the arm and hand re-drawn over a sword -- was lit across a
   hand-sized box while the body under it was lit across the whole figure:
   the same pixels, two different shines, a seam.  `filterArea` pins the area
   to the box the body's own filter gets instead -- Sprite.updateBounds: the
   WHOLE frame (`orig`, even for a cropped texture; the crop is only the
   drawn quad), placed by the anchor.  Measured on one frozen frame (a steel
   knight jogging east, the sweep pinned across it), counting the pixels the
   arm clone changes by more than 8 a channel: 628 with this, 611 with no
   shine anywhere (the clone's own soft edges drawn twice, since v2.3.200),
   2776 without the pin -- and the first cut, pinned to the crop instead of
   the frame, drew a visibly darker arm.  The mask still clips what is drawn
   -- it runs first (priority 0) and the filter inside it (priority 1). */
function unmaskedArea(spr) {
  const t = spr.texture;
  const o = t && (t.orig || t.frame);
  if (!o) return null;
  const r = spr._btGlintArea || (spr._btGlintArea = new Rectangle());
  const ax = spr.anchor ? spr.anchor.x : 0, ay = spr.anchor ? spr.anchor.y : 0;
  r.x = -ax * o.width;
  r.y = -ay * o.height;
  r.width = o.width;
  r.height = o.height;
  return r;
}

/* ═══ v2.3.3321: THE SUN SIDE IS THE FIGURE'S ═══
   The sheen lights the side of a piece that faces the sun, laid out across
   the filter's own area -- for a sprite its whole frame (`orig`, placed by its
   anchor: Sprite.updateBounds; or that same box pinned as `filterArea`,
   above).  The body and its armour share the body's frame, so they agree; a
   held weapon's picture is a frame of its own, turned and flipped in the
   hand, and a greatsword's blade lay at the far end of it -- its highlight on
   the side AWAY from the sun (mp-sheen: 0.35 of the figure's left third
   brighter under a sun on the left, 0.78 when the check was written).  So
   each piece is told where its figure's frame lies in its own (`uFig`): both
   boxes worked out here from the transforms as they are THIS frame (Pixi
   brings the scene's up to date only in the render that follows, and lightFx
   runs last before it), each frame's corners through its sprite's chain of
   transforms and the box round them -- as Pixi's filter area is
   (FilterSystem: addRect, then applyMatrix). */
const _frameM = new Matrix();
const _chain = [];
const _sprBox = new Float32Array(4);
const _rimBox = new Float32Array(4);   /* v2.3.3953: rimCss */
function frameBoxNow(spr, out) {
  const t = spr && spr.texture;
  const o = t && (t.orig || t.frame);
  if (!o || !(o.width > 0) || !(o.height > 0)) return false;
  for (let c = spr; c; c = c.parent) _chain.push(c);
  _frameM.identity();
  for (let i = _chain.length - 1; i >= 0; i--) { _chain[i].updateLocalTransform(); _frameM.append(_chain[i].localTransform); }
  _chain.length = 0;
  const ax = spr.anchor ? spr.anchor.x : 0, ay = spr.anchor ? spr.anchor.y : 0;
  const x0 = -ax * o.width, y0 = -ay * o.height, x1 = x0 + o.width, y1 = y0 + o.height;
  const m = _frameM;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let k = 0; k < 4; k++) {
    const x = (k & 1) ? x1 : x0, y = (k & 2) ? y1 : y0;
    const gx = m.a * x + m.c * y + m.tx, gy = m.b * x + m.d * y + m.ty;
    if (gx < minX) minX = gx;
    if (gx > maxX) maxX = gx;
    if (gy < minY) minY = gy;
    if (gy > maxY) maxY = gy;
  }
  out[0] = minX; out[1] = minY; out[2] = maxX - minX; out[3] = maxY - minY;
  return out[2] > 0 && out[3] > 0;
}

/* v2.3.3453: the draw list a sprite is in, marked to be built again (so the
   batcher that draws it is chosen again) */
function rebuildAround(spr) {
  if (!spr || spr.destroyed) return;
  const g = spr.renderGroup || spr.parentRenderGroup;
  if (g) g.structureDidChange = true;
}
const _figNow = new Float32Array(4);

export class GlintSystem {
  constructor() {
    this._on = new Map();        /* sprite -> filter currently attached */
    this._pool = [];
    this.force = null;           /* QA/pictures: a fixed sweep progress, 0-1; -1 = no sweep anywhere (v2.3.2864) */
    this.stats = { targets: 0, lit: 0, sheen: 0, sweeping: 0, graded: 0 };   /* v2.3.2914: + sweeping, the pieces a band is crossing this frame; v2.3.3142: + graded, the armour pieces wearing their grade */
    this._lastTargets = null;
    this.sheenScale = null;      /* QA/pictures: multiply the sheen, to show a softer or stronger cut */
    this._bodies = new Set();    /* this frame's full-set body sprites, for the probe */
    this._fullBodies = new Set(); /* v2.3.3142: every full-set figure this frame (yours and others'), whose grade edge goes all round */
    this._fullLegs = new Map();   /* v2.3.3953: a full-set figure's sprite -> its greaves' half { look2, grade2, split, key } */
    this._figBoxes = new Map();   /* v2.3.3321: a figure's body sprite -> its frame's box this frame (_figIn) */
    /* v2.3.4880: each drawn peer's slots, kept between frames (see _peerEntry), and the frame's own lists, emptied and filled again */
    this._peerE = new Map();
    this._out = [];
    this._want = new Map();
    this._frameNo = 0;
    this._batched = new Set();    /* v2.3.3453: the pieces whose shine is drawn in the frame (sheenBatch.js) */
    this.stats.batched = 0;
  }

  _filter() { return this._pool.pop() || _warmFilters.pop() || makeGlintFilter(); }   /* v2.3.2904: the loading screen's filter first */

  _release(spr, f) {
    try {
      if (!spr.destroyed && spr.filters && spr.filters.length === 1 && spr.filters[0] === f) spr.filters = null;
      if (!spr.destroyed && spr._btGlintArea && spr.filterArea === spr._btGlintArea) spr.filterArea = null;   /* v2.3.2887 */
    } catch (e) { /* a destroyed sprite has nothing to release */ }
    f.clipToViewport = true;   /* v2.3.3953: as every filter is made */
    this._pool.push(f);
  }

  /* v2.3.3453: a piece's shine taken out of the frame's batcher.  Marking or
     unmarking one re-routes it when its layer's draw list is next built, so
     the list is rebuilt (a filter put on or taken off does the same). */
  _unbatch(spr) {
    if (spr._btSheen) spr._btSheen.on = false;
    rebuildAround(spr);
  }

  clear() {
    for (const [spr, f] of this._on) this._release(spr, f);
    this._on.clear();
    for (const spr of this._batched) this._unbatch(spr);
    this._batched.clear();
    this.stats.batched = 0;
    this.stats.targets = 0; this.stats.lit = 0; this.stats.sheen = 0; this.stats.sweeping = 0; this.stats.graded = 0;
    this._lastTargets = null;
    this._bodies.clear();
    this._fullBodies.clear();
    this._fullLegs.clear();   /* v2.3.3953 */
    this._figBoxes.clear();   /* v2.3.3321 */
    this._peerE.clear();      /* v2.3.4880 */
    this._out = []; this._want.clear();
  }

  /* One figure-slot: which sprites show it, what metal, what grade.
     `part` (v2.3.3142) is 'c' (a torso) or 'l' (greaves) for armour, whose
     grade look (`look`) it carries; a weapon's is null. */
  _slot(out, key, sprites, metal, grade, part) {
    if (!metal || !sprites.length) return;
    const g = GRADE_SHINE[grade] || GRADE_SHINE.normal;
    const look = part ? (GRADE_LOOK[grade] || null) : null;
    /* a grade's own shine colour (godly's gold) is a weapon's; armour shines
       in its metal and shows its grade in the look (v2.3.3142) */
    const own = part ? null : g.color;
    out.push({ key, sprites, color: own || METAL_SHINE[metal] || METAL_SHINE.steel, g, look, grade, part: part || null });
  }

  /* v2.3.4880: A DRAWN PEER'S SLOTS ARE KEPT, NOT MADE EVERY FRAME.
     Every armoured player on screen used to cost, each frame, three arrays,
     three key strings (`id + ':c'`), three slot objects, a numbers object in
     update(), a half for a full set and a Map for the frame: the crowd's
     garbage (docs/specs/crowd-lanes.md).  What a slot HOLDS can change every
     frame (which of its sprites are visible), so the list is emptied and
     filled again in place; what it IS (the key, its metal, its grade and the
     colour and look read from them) is worked out again only when the metal
     or the grade changes (`_slotFill`).  A peer not drawn this frame is
     dropped by the sweep at the end of the peers' loop (stamp `n`). */
  _peerEntry(id) {
    let e = this._peerE.get(id);
    if (!e) {
      e = { n: 0, c: _newSlot(id + ':c'), l: _newSlot(id + ':l'), w: _newSlot(id + ':w'), h: null };
      this._peerE.set(id, e);
    }
    e.n = this._frameNo;
    e.c.sprites.length = 0; e.l.sprites.length = 0; e.w.sprites.length = 0;
    return e;
  }

  /* the same as _slot, for a slot object kept from the frame before */
  _slotFill(out, sl, metal, grade, part) {
    if (!metal || !sl.sprites.length) return;
    if (sl._metal !== metal || sl._grade !== grade) {
      sl._metal = metal; sl._grade = grade;
      const g = GRADE_SHINE[grade] || GRADE_SHINE.normal;
      const own = part ? null : g.color;
      sl.g = g; sl.look = part ? (GRADE_LOOK[grade] || null) : null; sl.grade = grade; sl.part = part || null;
      sl.color = own || METAL_SHINE[metal] || METAL_SHINE.steel;
    }
    out.push(sl);
  }

  /* a full set's lower half, as _fullHalf, in the entry's own object */
  _peerHalf(e, id, grade2, split, a, b) {
    const h = e.h || (e.h = { look2: null, grade2: 'normal', split: 0, key: id, w: null });
    h.look2 = GRADE_LOOK[grade2] || null; h.grade2 = grade2; h.split = split > 0 && split < 1 ? split : 0;
    if (a) this._fullLegs.set(a, h);
    if (b) this._fullLegs.set(b, h);
  }

  _targets(S, er, fx, zone) {
    const out = this._out; out.length = 0;
    this._bodies.clear();
    this._fullBodies.clear();
    this._fullLegs.clear();   /* v2.3.3953 */
    const pd = er && er.playerDisplay;
    const rpg = S && S.rpg;
    /* v2.3.3003: no shine on armour under the water (swimFx.js) */
    if (pd && !pd.destroyed && rpg && !(pd._swimK > 0)) {
      const n0 = out.length;   /* v2.3.3321: this figure's slots, for their `fig` */
      const melee = (rpg.activeSlot || 'melee') === 'melee';
      const w = melee ? rpg.weapon : null;
      const wm = w ? weaponMaterial(w.type, w.gearBase) : null;
      if (wm) {
        const s = [];
        if (pd.visible) pushVisible(s, pd._weaponSprite);
        if (fx) for (const k of SELF_WEAPON_STAND_INS) pushVisible(s, fx[k]);
        this._slot(out, 'self:w', s, wm, w.quality);
      }
      const cm = armourMetal(getEquip('chest'));
      if (cm) {
        const s = [];
        if (pd.visible) pushVisible(s, pd._gearChest);
        /* v2.3.2864: jogging in a full set, the armour IS the body sprite */
        if (pd.visible && pd._fullsetOn && pd._spriteBody && pd._spriteBody.visible) {
          pushVisible(s, pd._spriteBody);
          this._bodies.add(pd._spriteBody);
          /* v2.3.3142: a whole figure, its grade's edge drawn all round */
          this._fullBodies.add(pd._spriteBody);
          if (pd._handArmSprite) this._fullBodies.add(pd._handArmSprite);
          if (pd._handCapSprite) this._fullBodies.add(pd._handCapSprite);
          /* v2.3.3953: ...wearing the GREAVES' grade below the waist.  The
             figure is one picture of both pieces, and it sat in the chest
             slot alone, so graded greaves under a plain torso showed no grade
             on six of the eight jog facings (all but north-east / north-west,
             which draw the pieces apart), and a rare torso over elite greaves
             drew the whole figure rare.  The clones carry the same halves. */
          this._fullHalf('self', seenGrade(rpg.legsArmor), pd._fullsetWaist, pd._spriteBody, pd._handArmSprite, pd._handCapSprite);
          /* v2.3.2887: ...and the body's two CLONES.  With a sword out, the
             arm is re-drawn over the slung shield on an east jog and the hand
             over the grip (entityRenderer, v2.3.200 / v2.3.185): each is the
             body sprite's own texture, transform and tint under a mask -- so
             in a full set they are pieces of the knight, and a dull plate arm
             rode across a shining figure on every east jog (mp-sheenall found
             it).  Same slot, same bounds, same tint: the same shine as the
             body under them, pixel for pixel. */
          pushVisible(s, pd._handArmSprite);
          pushVisible(s, pd._handCapSprite);
        }
        if (fx) for (const k of SELF_CHEST_STAND_INS) pushVisible(s, fx[k]);
        /* v2.3.2887: the raised shield's arm wears a sleeve cut from the
           plate (entityRenderer _placeBlockArm) -- drawn only while the bow
           art that normally carries a block has not loaded, but plate all the
           same */
        if (pd.visible && pd._blockArmGroup && pd._blockArmGroup.visible) pushVisible(s, pd._blockArmSleeve);
        /* v2.3.3520: the plate's own clone in the east jog's arm capsule
           (entityRenderer): the plate, so it shines and wears its grade as the
           plate under it does */
        if (pd.visible) pushVisible(s, pd._handArmChest);
        this._slot(out, 'self:c', s, cm, seenGrade(rpg.armor), 'c');
      }
      const lm = armourMetal(getEquip('legs'));
      if (lm) {
        const s = [];
        if (pd.visible) pushVisible(s, pd._gearLegs);
        if (pd.visible) pushVisible(s, pd._handArmLegs);   /* v2.3.3520: the greaves' capsule clone */
        if (fx) for (const k of SELF_LEGS_STAND_INS) pushVisible(s, fx[k]);
        this._slot(out, 'self:l', s, lm, seenGrade(rpg.legsArmor), 'l');
      }
      /* v2.3.3321: the figure every piece lays the sun side across --
         v2.3.3697: while you farm, a walking body's frame where you work
         (effectsRenderer farmFigProxy, never drawn): with your body hidden
         the farmer's pieces fell back to their own frames, two to three times
         the figure, and caught more or less of the light than your walking
         armour (mp-farmiron) */
      const ffig = fx && fx.farmFigProxy && fx.farmFigProxy.visible ? fx.farmFigProxy : null;
      for (let i = n0; i < out.length; i++) out[i].fig = ffig || pd._spriteBody || null;
    }
    const others = (S && S.others) || null;
    if (er && er.otherPlayerDisplays && others) {
      for (const [id, d] of er.otherPlayerDisplays) {
        const o = others[id];
        if (!d || d.destroyed || !o || (o.zone || o.z || 'town') !== zone || d._swimK > 0) continue;   /* v2.3.3003 */
        if (d._farHidden) continue;   /* v2.3.3241: far off screen in the Wheel, not drawn (entityRenderer PEER_FAR_MARGIN) */
        const n1 = out.length;   /* v2.3.3321: this figure's slots, for their `fig` */
        const pe = this._peerEntry(id);   /* v2.3.4880 */
        const sw = fx && fx._remoteSwordSprites && fx._remoteSwordSprites.get(id);
        /* v2.3.2887: their bow shot and their chop / cook / fire figure draw
           the armour on sprites of their own, as the swing does -- the shine
           stopped at the edge of both.  (A bow is never metal, so the bow
           set's weapon sprite stays out.) */
        const bw = fx && fx._remoteBowSprites && fx._remoteBowSprites.get(id);
        const skg = fx && fx._remoteSkillSprites && fx._remoteSkillSprites.get(id);
        const gg = skg && skg.gear;
        const fa = skg && skg.farm;   /* v2.3.3472: their farmer (_drawPeerFarmer), as yours */
        const wm = weaponMaterial(o.wpnType, o.wpnMat);
        if (wm) {
          const s = pe.w.sprites;
          if (d.visible) pushVisible(s, d._weaponSprite);
          if (sw) pushVisible(s, sw.weapon);
          this._slotFill(out, pe.w, wm, 'normal');
        }
        /* v2.3.2887: the armour the renderer DRAWS them in -- `equip`, which
           the join frame builds -- not the flat `eqc`/`eql` wire names, which
           only land on the peer with their next track relay (Object.assign in
           wsClient's player_update).  Until then a player who had just walked
           in drew their plate with no shine for up to two seconds. */
        const oe = o.equip || null;
        const cm = armourMetal((oe && oe.chest) || o.eqc);
        if (cm) {
          const s = pe.c.sprites;
          if (d.visible) pushVisible(s, d._gearChest);
          if (d.visible && d._fullsetOn) {
            pushVisible(s, d._spriteBody); this._fullBodies.add(d._spriteBody);   /* v2.3.2864; v2.3.3142: a whole figure */
            this._peerHalf(pe, id, peerGrade(o._eqg, 1), d._fullsetWaist, d._spriteBody);   /* v2.3.3953: their greaves' grade below the waist */
          }
          if (sw) pushVisible(s, sw.chest);
          if (bw) pushVisible(s, bw.chest);   /* v2.3.2887 */
          if (gg) pushVisible(s, gg.chest);
          if (fa) pushVisible(s, fa.chest);   /* v2.3.3472 */
          /* v2.3.3142: their grade, from the worker (tick.js eqg) */
          this._slotFill(out, pe.c, cm, peerGrade(o._eqg, 0), 'c');
        }
        const lm = armourMetal((oe && oe.legs) || o.eql);
        if (lm) {
          const s = pe.l.sprites;
          if (d.visible) pushVisible(s, d._gearLegs);
          if (sw) { pushVisible(s, sw.legs); pushVisible(s, sw.jogLegsGear); }   /* v2.3.2887: + the running legs' greaves */
          if (bw) { pushVisible(s, bw.legs); pushVisible(s, bw.jogLegsGear); }
          if (gg) pushVisible(s, gg.legs);
          if (fa) pushVisible(s, fa.legs);   /* v2.3.3472 */
          this._slotFill(out, pe.l, lm, peerGrade(o._eqg, 1), 'l');
        }
        /* v2.3.3321; v2.3.3697: a farming peer's own walking frame (effectsRenderer _drawPeerFarmer) */
        const pfig = fa && fa.fig && fa.fig.visible ? fa.fig : null;
        for (let i = n1; i < out.length; i++) out[i].fig = pfig || d._spriteBody || null;
      }
    }
    /* v2.3.4880: a peer not drawn this frame (left, far, swimming, hidden) is dropped now */
    for (const [id, e] of this._peerE) if (e.n !== this._frameNo) this._peerE.delete(id);
    return out;
  }

  /* v2.3.3953: a full-set figure's lower half -- the greaves' grade and the
     waist row it starts at (the display's `_fullsetWaist`, set where the
     figure is chosen: entityRenderer, gradeSplit.js) -- for each sprite that
     shows the figure */
  _fullHalf(key, grade2, split, ...sprites) {
    const h = { look2: GRADE_LOOK[grade2] || null, grade2, split: split > 0 && split < 1 ? split : 0, key };
    for (const spr of sprites) if (spr) this._fullLegs.set(spr, h);
  }

  /* v2.3.3321: where the figure's frame lies in this sprite's frame, in its
     0-1 units (see frameBoxNow), into `out` (the filter's uFig); width 0 --
     the sprite's own frame, as before -- when there is no figure to lay it
     on: the sprite is the body itself, or the body is hidden behind a swing's
     or a gatherer's stand-in.  The figure's box is worked out once a frame. */
  _figIn(spr, fig, out) {
    out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 0;
    if (!fig || fig === spr || fig.destroyed || !fig.visible || !fig.parent || !fig.parent.visible) return;
    let e = this._figBoxes.get(fig);
    if (!e) { e = { n: -1, ok: false, b: new Float32Array(4) }; this._figBoxes.set(fig, e); }
    if (e.n !== this._frameNo) { e.n = this._frameNo; e.ok = frameBoxNow(fig, e.b); }
    if (!e.ok || !frameBoxNow(spr, _sprBox)) return;
    const b = e.b;
    out[0] = (b[0] - _sprBox[0]) / _sprBox[2];
    out[1] = (b[1] - _sprBox[1]) / _sprBox[3];
    out[2] = b[2] / _sprBox[2];
    out[3] = b[3] / _sprBox[3];
  }

  /* `sheen` (v2.3.2864): null when the permanent shine is off, else
     { k, sx, sy } -- how much of it the light allows (0-1) and the direction
     of the sun on screen (a unit vector, or 0,0 in a zone with no sun). */
  /* `gradesOnly` (v2.3.3142): the light effects are off on this device --
     only a graded piece's look is drawn (see GRADE_LOOK). */
  /* v2.3.3453: a piece's shine for the frame's batcher (sheenBatch.js): the
     numbers the filter's uniforms got below, kept on the sprite.  True when
     any changed since it was last packed -- Pixi packs a piece again only
     when IT changes (it moves, its picture or tint changes), so a new number
     on a piece standing still asks for it (onViewUpdate). */
  _putInFrame(spr, w, sheen) {
    const sh = spr._btSheen = sheenParams(spr._btSheen);
    const fresh = !this._batched.has(spr);
    let changed = false;
    const c = w.color;
    if (sh.r !== c[0] || sh.g !== c[1] || sh.b !== c[2]) { sh.r = c[0]; sh.g = c[1]; sh.b = c[2]; changed = true; }
    if (sh.k !== w.sheen) { sh.k = w.sheen; changed = true; }
    if (sh.sx !== sheen.sx || sh.sy !== sheen.sy) { sh.sx = sheen.sx; sh.sy = sheen.sy; changed = true; }
    this._figIn(spr, w.fig, _figNow);
    const fig = sh.fig;
    if (fig[0] !== _figNow[0] || fig[1] !== _figNow[1] || fig[2] !== _figNow[2] || fig[3] !== _figNow[3]) {
      fig[0] = _figNow[0]; fig[1] = _figNow[1]; fig[2] = _figNow[2]; fig[3] = _figNow[3];
      changed = true;
    }
    /* the tint as the filter read it (uTint: each channel of spr.tint / 255),
       as the unorm8 bytes the shader reads it from */
    const tn = typeof spr.tint === 'number' ? spr.tint : 0xffffff;
    const tp = (((tn >> 16) & 255) | (((tn >> 8) & 255) << 8) | ((tn & 255) << 16) | (255 << 24)) >>> 0;
    if (sh.tintPacked !== tp) { sh.tintPacked = tp; changed = true; }
    if (fresh) {
      this._batched.add(spr);
      sh.on = true;
      rebuildAround(spr);   /* routed when its layer's list is built (sheenBatch.js installSheenBatch) */
      return false;
    }
    if (!sh.on) { sh.on = true; rebuildAround(spr); return false; }
    return changed;
  }

  update(S, now, er, fx, zone, sheen, gradesOnly) {
    this._frameNo++;   /* v2.3.3321: the figures' boxes, worked out once a frame (_figIn) */
    const targets = this._targets(S, er, fx, zone);
    const want = this._want; want.clear();       /* sprite -> { p, strength, color, sheen, look }; v2.3.4880: the one Map, emptied */
    const sk = sheen && !gradesOnly ? (this.sheenScale == null ? 1 : this.sheenScale) * sheen.k : 0;
    let sweeping = 0;
    let graded = 0;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      let p = -1;                 /* no sweep crossing it: the band term is off */
      if (gradesOnly) p = -1;
      else if (this.force != null) p = this.force;   /* QA: pinned; -1 pins "between sweeps" */
      else if (AUTO_SWEEP) {      /* v2.3.2914: off -- see AUTO_SWEEP */
        const phase = hashPhase(t.key, t.g.period);
        const into = (now + phase) % t.g.period;
        if (into < t.g.dur) p = into / t.g.dur;
      }
      if (p >= 0) sweeping++;
      /* v2.3.3953: a full set's figure in a plain torso still wears its
         greaves' grade below the waist */
      let half = null;
      for (let j = 0; j < t.sprites.length && !half; j++) { const h = this._fullLegs.get(t.sprites[j]); if (h && h.look2) half = h; }
      if (p < 0 && !(sk > 0) && !t.look && !half) continue;
      if (t.look || half) graded++;
      /* v2.3.4880: the slot's own numbers object, every field written again */
      const w = t.nw || (t.nw = { p: 0, strength: 0, color: null, sheen: 0, look: null, part: null, fig: null });
      w.p = p; w.strength = p >= 0 ? t.g.strength : 0; w.color = t.color; w.sheen = sk * (t.g.sheen || 0); w.look = t.look; w.part = t.part; w.fig = t.fig || null;
      for (let j = 0; j < t.sprites.length; j++) {
        const spr = t.sprites[j];
        const h = this._fullLegs.get(spr);
        /* the figure's own copy of the slot's numbers, with its lower half */
        want.set(spr, h ? (h.w = Object.assign(h.w || {}, w, { look2: h.look2, split: h.split })) : w);
      }
    }
    /* the godly rainbow's clock: wrapped every 100 s, where 0.16 x 100 is a
       whole number of turns, so the drift never jumps (and a float far from
       0 never loses its fraction) */
    const tSec = (now % 100000) / 1000;
    /* take the filter off anything whose sweep has passed */
    for (const [spr, f] of this._on) {
      if (!want.has(spr) || spr.destroyed) { this._release(spr, f); this._on.delete(spr); }
    }
    /* v2.3.3453: and the frame's shine off anything no longer shining */
    for (const spr of this._batched) {
      if (!want.has(spr) || spr.destroyed) { this._unbatch(spr); this._batched.delete(spr); }
    }
    /* ═══ v2.3.3453: THE ORDINARY SHINE IS DRAWN IN THE FRAME ═══
       A piece with no grade and no pinned sweep, drawn by the sharp batcher
       and filtered by nothing else, has its sheen worked out where it is
       drawn (sheenBatch.js) instead of in a pass of its own: the same lines,
       the same numbers, carried in its corners.  Everything else is filtered
       as before. */
    /* a sweep pinned across the metal (`force` 0-1, QA's pictures) is the
       filter's band; -1, every sweep held off, is how the game plays */
    const inFrame = sheenBatchOn() && (this.force == null || this.force < 0) && !!sheen;
    for (const [spr, w] of want) {
      if (inFrame && w.p < 0 && !w.look && !w.look2 && w.sheen > 0 && !spr.destroyed && isSharpPiece(spr)
        && !(spr.filters && spr.filters.length && !this._on.has(spr))) {
        const f0 = this._on.get(spr);
        if (f0) { this._release(spr, f0); this._on.delete(spr); }   /* the filter's going rebuilds the layer itself */
        if (this._putInFrame(spr, w, sheen)) spr.onViewUpdate();
        continue;
      }
      if (this._batched.has(spr)) { this._unbatch(spr); this._batched.delete(spr); }
      /* v2.3.5239: the filter found wrong at the door: this piece drawn plain */
      if (_selfOff) { const f1 = this._on.get(spr); if (f1) { this._release(spr, f1); this._on.delete(spr); } continue; }
      let f = this._on.get(spr);
      if (!f) {
        /* never take over a sprite some other effect is filtering */
        if (spr.filters && spr.filters.length) continue;
        f = this._filter();
        spr.filters = [f];
        this._on.set(spr, f);
      }
      /* v2.3.2887: every frame -- the texture, and so the frame's box, changes.
         v2.3.3142: and on every piece wearing a grade: its outline's rainbow
         and edge are read off the filter's frame, and the arm re-drawn over a
         sword (a masked clone, pinned above) must find the very same frame
         as the body under it -- the body's own, measured from its bounds,
         sat a step off, and the clone's godly arm read as a patch */
      if (spr.mask || w.look || w.look2) { const a = unmaskedArea(spr); if (a && spr.filterArea !== a) spr.filterArea = a; }
      /* v2.3.2923: and dropped the frame the mask comes off.  It was only ever
         cleared on release, and a held weapon's shine is never released -- so
         the box a greatsword's E/SW/NE grip hole pinned kept clipping the south
         art long after the hole was gone (the tip cut off flat). */
      else if (spr._btGlintArea && spr.filterArea === spr._btGlintArea) spr.filterArea = null;
      const u = f.resources.glintUniforms.uniforms;
      u.uProgress = w.p < 0 ? 0 : w.p;
      u.uStrength = w.strength;
      u.uColor[0] = w.color[0]; u.uColor[1] = w.color[1]; u.uColor[2] = w.color[2];
      u.uSheen = w.sheen;
      if (w.sheen > 0 && sheen) {
        u.uSun[0] = sheen.sx; u.uSun[1] = sheen.sy;
        this._figIn(spr, w.fig, u.uFig);   /* v2.3.3321: the sun side across the figure */
      }
      if (w.sheen > 0 || w.look || w.look2) {
        /* the tint this sprite is drawn with, read off the sprite itself, so
           the shader can find where the art was bright under any metal
           (v2.3.3142: the grade's highlights need it as the sheen does) */
        const tn = typeof spr.tint === 'number' ? spr.tint : 0xffffff;
        u.uTint[0] = ((tn >> 16) & 255) / 255; u.uTint[1] = ((tn >> 8) & 255) / 255; u.uTint[2] = (tn & 255) / 255;
      }
      /* v2.3.3142: the grade's look, or none */
      /* v2.3.3953: and on a full set's figure, the greaves' below the waist */
      const l2 = w.look2 && this._fullBodies.has(spr) ? w.look2 : null;
      if (w.look || l2) {
        const l1 = w.look;
        if (l1) { u.uGrade[0] = l1.color[0]; u.uGrade[1] = l1.color[1]; u.uGrade[2] = l1.color[2]; u.uGrade[3] = l1.k; } else u.uGrade[3] = 0;
        u.uPrism = l1 && l1.prism ? 1 : 0;
        if (l2) { u.uGrade2[0] = l2.color[0]; u.uGrade2[1] = l2.color[1]; u.uGrade2[2] = l2.color[2]; u.uGrade2[3] = l2.k; } else u.uGrade2[3] = 0;
        u.uPrism2 = l2 && l2.prism ? 1 : 0;
        /* a figure with no waist row known wears the torso's grade all over,
           as before; with one, a plain torso is plain above it */
        u.uSplitY = this._fullBodies.has(spr) && w.split > 0 ? w.split : 0;
        if (!(u.uSplitY > 0) && !l1) u.uGrade2[3] = 0;
        u.uRare[0] = l1 === GRADE_LOOK.rare ? u.uGrade[3] : 0;
        u.uRare[1] = l2 === GRADE_LOOK.rare ? u.uGrade2[3] : 0;
        u.uTime = tSec;
        u.uRim = rimCss(spr);   /* v2.3.3953: one game px, as this piece is drawn */
        u.uRimSkip = this._fullBodies.has(spr) ? 0 : (w.part === 'c' ? 1 : w.part === 'l' ? -1 : 0);
        /* v2.3.3953: the filter's area is the piece's WHOLE frame even where
           the screen's edge cuts it (Pixi clips it to the screen otherwise),
           so the waist row and the rainbow are read off the same frame on a
           figure half off the screen as on one in the middle */
        if (f.clipToViewport !== false) f.clipToViewport = false;
      } else {
        u.uGrade[3] = 0;
        u.uGrade2[3] = 0;
        u.uSplitY = 0;
        if (f.clipToViewport !== true) f.clipToViewport = true;
      }
    }
    /* v2.3.3321: let go of the figures not drawn this frame */
    for (const [fig, e] of this._figBoxes) if (e.n !== this._frameNo || fig.destroyed) this._figBoxes.delete(fig);
    this.stats.graded = graded;
    this.stats.targets = targets.length;
    this.stats.lit = this._on.size;
    this.stats.batched = this._batched.size;   /* v2.3.3453: drawn in the frame */
    this.stats.sheen = sk > 0 ? this._on.size + this._batched.size : 0;
    this.stats.sweeping = sweeping;
    this._lastTargets = targets;
  }

  /* QA probe (v2.3.2864): which slots are lit right now, and whether that
     includes a full-set figure on a body sprite.  Worked out here, when asked,
     rather than every frame. */
  probeStats() {
    const t = this._lastTargets || [];
    /* v2.3.3453: lit in a pass of its own or in the frame */
    const shines = (q) => this._on.has(q) || this._batched.has(q);
    let body = 0;
    for (const b of this._bodies) if (shines(b)) body++;
    return {
      ...this.stats,
      keys: t.filter((x) => x.sprites.some(shines)).map((x) => x.key),
      body,
      /* v2.3.3142: each armour slot's grade as drawn this frame, by key */
      grades: Object.fromEntries(t.filter((x) => x.look && x.sprites.some(shines)).map((x) => [x.key, x.grade])),
      /* v2.3.3472: the sprites that shine in each slot, by their labels (the
         farmer's are farmChest / farmLegs: mp-farmanim) */
      labels: Object.fromEntries(t.filter((x) => x.sprites.some(shines)).map((x) => [x.key, x.sprites.filter(shines).map((q) => q.label || '?')])),
      /* v2.3.3953: the glow's step (uRim, CSS px) on each graded slot's first
         filtered piece -- the test measures how far out the glow reaches */
      rims: Object.fromEntries(t.map((x) => {
        const spr = x.sprites.find((q) => this._on.has(q));
        const u = spr && this._on.get(spr).resources.glintUniforms.uniforms;
        return u && (u.uGrade[3] > 0 || u.uGrade2[3] > 0) ? [x.key, Math.round(u.uRim * 100) / 100] : null;
      }).filter(Boolean)),
      /* v2.3.3953: each full set's figure drawn this frame, by its chest key:
         the grade above the waist, the grade below it and the waist (0-1 of
         the frame) -- read off the filter the figure is drawn with */
      figures: Object.fromEntries(t.map((x) => {
        const spr = x.sprites.find((q) => this._fullLegs.has(q) && this._on.has(q));
        if (!spr) return null;
        const u = this._on.get(spr).resources.glintUniforms.uniforms;
        const gr = (look) => (look ? Object.keys(GRADE_LOOK).find((g) => GRADE_LOOK[g] === look) : 'normal');
        const h = this._fullLegs.get(spr);
        return [x.key, { above: gr(x.look), below: gr(h.look2), split: Math.round(u.uSplitY * 1000) / 1000, rim: Math.round(u.uRim * 100) / 100,
          clip: u.uGrade[3] > 0 || u.uGrade2[3] > 0 ? this._on.get(spr).clipToViewport : null }];
      }).filter(Boolean)),
    };
  }
}
