/* ═══ v2.3.3019: THE WHEEL'S WATER MOVES ═══
 *
 * Owner, 2026-10-04: "Does the water move yet".  It did not: the Wheel's
 * water was the owner's three still pictures (sea, shallows, fresh), laid
 * into the ground like the grass ("Moving water ... is a later round",
 * WORLD-MAP-PIPELINE).  Offered "glints and slow lines of light drifting
 * across the water; the white foam lapping in and out at the shore; a gentle
 * drift down the rivers", all drawn in code: "Yes".
 *
 * Over each piece of ground that has water lies one quad, drawn by the
 * shader below.  It reads the piece's WATER FIELD, laid by the ground worker
 * with the piece (public/tools/world/core/ground.js, WATER THAT MOVES): how
 * far each spot is from the shore as DRAWN, which water it is, and which way
 * a river runs there.  And it draws, on the water only --
 *
 *   swell    the owner's own picture, its lines of light and its glints,
 *            swaying and stretching as swells pass under it: each water px
 *            drawn from up to 3 game px away along three waves of different
 *            length crossing different ways, never as far as the shore (where
 *            the land would be pulled into the water).  On the river the
 *            ripples ride downstream.
 *   sparkles a star of light that flashes and goes, here and there
 *   crests  short bowed lines of light coming up on the sea, the shallows
 *            and still fresh water, stretching, drifting downwind and going
 *   surf     on the sea's coasts, a line of foam riding in with a wash behind
 *            it, the shore's foam flaring as it lands and letting go, and a
 *            thinner line drawn back out as the next comes in -- each stretch
 *            of coast in its turn, never all at once; the banks of rivers and
 *            ponds lap too, smaller and softer
 *   flow     short wave fronts and reflections travelling down the Sweetwater
 *            River the way it flows, quicker mid-channel and upstream, dying
 *            away at its mouth
 *   rings    on still fresh water (ponds, lakes, oases), now and then a ring
 *            opening where something rose, a second after it
 *   caps     out on the open sea, a short whitecap now and then
 *   caustics v2.3.3021: the web of light the surface throws on the bottom,
 *            MOVING -- two bands bending and breaking with the surface
 *            in place of the web ChatGPT drew
 *            into all three pictures, which held still read as a honeycomb
 *            (the owner: "The water has a honeycomb pattern that needs to
 *            change to mimic water movement").  The ground worker takes that
 *            one out of the pictures (ground.js CALM WATER) wherever this
 *            draws, and only there; `?caustics=k` (0 to 2) sets its brightness
 *
 * SIZED FOR A PHONE.  The first cut swayed the pictures a game px and drew
 * its foam and glints a game px wide, and the owner, on a phone: "I don't see
 * the water moving".  A game px there is under two device px, a tenth of a
 * millimetre: a line that thin does not read, and a picture moved one does
 * not look moved.  So the swell moves the picture up to 3 game px, about
 * 2 game px a second, every line is 2-3 picture px thick and the surf's
 * nearly 4, the sparkles have a 3 x 3 px heart and arms to 4 game px.
 * Except for swell and current, work a PICTURE px at a time (half a game
 * px), so it is pixel art at the pictures' own grain -- about one device px a
 * px on the owner's phone, which keeps its edges from crawling as the view
 * slides; the swell moves the picture smoothly, as the ground's own pieces
 * are drawn smooth (wheelGround.js).  The field and the piece's picture share
 * one set of texture coordinates: the field is a texel an art px, the picture
 * three px an art px, both with the piece's apron (3 art px since the swell
 * reads that far past a piece's edge), so 134 texels lie exactly over 402 px.
 *
 * COST.  Nothing to download: the program is built once behind the Wheel's
 * loading screen (prewarmWheelWater, the v2.3.2904 rule: a program is
 * compiled the first time it is DRAWN, so one is drawn there).  A field is
 * 134 x 134 texels, 70 KB of GPU memory a piece with water -- the pieces
 * standing are 1-3 MB -- and a piece of open sea with no shore in reach
 * shares one 1 x 1 texture with every other; the picture it moves is the
 * piece's own, already there.  The pixels of land under a quad cost one
 * texture read.  WebGL2 only (the game asks for WebGL, and every iPhone since
 * iOS 15 gives version 2); on anything else the water stays still, as before.
 *
 * Switches: `?nowaves` in the address keeps it still (the worker then lays
 * no fields at all, and keeps the pictures' own web of light), `?waves=1.5`
 * makes it half as strong again (0.25 to 3), `?caustics=0.5` the moving web
 * half as bright (0 to 2; 0 none), `window.__btWaves.off()` live.  Probe: `window.__btWaves.probe()`; the
 * trial readout (`?trialhud`) says "water moving" or why it is still.
 */
import { Container, Mesh, MeshGeometry, Shader, GlProgram, UniformGroup, Texture, BufferImageSource, Rectangle, RenderTexture } from 'pixi.js';
import { setWheelWaterMoves } from '../game/wheelTrial.js';
import { isPaletteSource, paletteAtlasSource, paletteOn, makePaletteSource } from './paletteTex.js';   /* v2.3.3190 */
import { laneKnob, onKnob, seeKnob } from '../game/drawLanes.js';   /* v2.3.5229: the moving sea is a knob of the lanes (card O PR 9) */
import { selfDraw, selfQueue, selfSkip, selfTestOn, selfRgba, selfIdx, selfPalBytes, selfWaterField, selfWaterWant, SELF_SIZE } from './selfTest.js';   /* v2.3.5236: the self-test at the door (card O PR 14b) */
import { litOn, litUniforms, LIT, LIT_VERT_DECL, LIT_VERT_POS, LIT_FRAG_DECL } from './litShape.js';   /* v2.3.6963: the swell lit (card LIT, PR 4) */
import { sw, swValue, pageAddress } from '../game/switches.js';   /* v2.3.5232 (card O PR 12): the passes' switch through the page's one reader */
import { stillWeather } from './landAir.js';

const VERT = `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
out vec2 vWorld;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main(void)
{
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vUV = aUV;
    /* the quad is laid in world game px, so this is where on the Wheel */
    vWorld = aPosition;
}
`;

/* highp throughout (preferredFragmentPrecision): vWorld runs to 174,336 game
   px, beyond the range of a half float. */
const FRAG = `
in vec2 vUV;
in vec2 vWorld;
out vec4 finalColor;

uniform sampler2D uField;
uniform sampler2D uPiece;
uniform float uTime;
uniform float uStrength;
uniform float uUvPerPx;
uniform float uCaustics;

float h12(vec2 p)
{
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
vec2 h22(vec2 p)
{
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}
float vn(vec2 p)
{
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = h12(i);
    float b = h12(i + vec2(1.0, 0.0));
    float c = h12(i + vec2(0.0, 1.0));
    float d = h12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
/* two value noises, -1..1 each way */
vec2 vn2(vec2 p)
{
    return vec2(vn(p), vn(p + vec2(19.19, 7.73))) * 2.0 - 1.0;
}
/* v2.3.7129: a short, tapered glint with a softer dark side. Turn only
   the offset inside the cell. At Mill Bridge, turning the world position
   by even one flow byte scattered adjacent pixels hundreds of px apart.
   The largest glint fits inside its cell at every angle. */
vec2 riverGlint(vec2 p, vec2 dir)
{
    const float span = 24.0;
    vec2 cell = floor(p / span);
    vec2 seed = h22(cell);
    vec2 local = p - (cell + 0.5) * span - (seed - 0.5) * 7.0;
    vec2 across = vec2(-dir.y, dir.x);
    float x = dot(local, across) / (3.8 + 4.1 * seed.y);
    float y = dot(local, dir) - (seed.x - 0.5) * 3.6 * x + (0.82 + seed.y) * x * x;
    float taper = max(0.0, 1.0 - x * x);
    float rim = 1.0 - smoothstep(0.0, 0.36 + 0.82 * taper, abs(y));
    float dip = 1.0 - smoothstep(0.0, 2.4, abs(y - 1.65));
    float echo = 1.0 - smoothstep(0.0, 1.3, abs(y + 3.2 + 1.5 * x));
    // The trailing ripple sits farther from the centre. Keep its tips
    // within the middle two thirds, even on a diagonal bend.
    float echoTaper = max(0.0, 1.0 - 2.25 * x * x);
    return vec2(rim + 0.56 * echo * echoTaper * seed.y, dip) * taper * smoothstep(0.17, 0.84, fract(seed.x * 5.7));
}
/* v2.3.6656. Fixed, irregular facets in the gravel under the current.
   Warp the sampling point before choosing a stone, so the pattern stays
   attached to the bed and the upstream face catches the light. */
float riverGravel(vec2 p)
{
    vec2 q = vec2(0.135 * p.x + 0.073 * p.y, 0.214 * p.y - 0.064 * p.x);
    q.x += 0.5 * floor(q.y);
    vec2 seed = h22(floor(q));
    vec2 uv = (fract(q) - 0.5) * 2.0 - (seed - 0.5) * 0.42;
    float r = max(dot(abs(uv), vec2(0.73, 0.77)), max(abs(uv.x), abs(uv.y)));
    float face = 1.0 - smoothstep(-0.08, 0.29, uv.y + uv.x * 0.39);
    float stone = 1.0 - smoothstep(0.28 + seed.x * 0.29, 0.72, r);
    return (face * 0.62 + seed.y * 0.55 - 0.44) * stone;
}
void main(void)
{
    vec4 f = texture(uField, vUV);
    float d = f.r * 10.625;
    float wet = smoothstep(0.3, 0.9, d);
    if (wet <= 0.0) { finalColor = vec4(0.0); return; }
    /* which water (ground.js WF_KIND: fresh 85, shallows 170, sea 255) */
    float fresh = 1.0 - smoothstep(0.42, 0.58, f.g);
    float sea = smoothstep(0.76, 0.92, f.g);
    float shallow = clamp(1.0 - fresh - sea, 0.0, 1.0);
    vec2 flow = (f.ba * 255.0 - 128.0) / 127.0;
    float sp = length(flow);
    vec2 dir = sp > 0.001 ? flow / sp : vec2(1.0, 0.0);
    bool river = sp > 0.04;
    float t = uTime;
    float k = uStrength;

    /* SWELL: the picture drawn from up to 3 game px away along three waves
       of different length crossing different ways, a slow noise bending
       their fronts so they never line up into a grid.  The owner's lines of
       light sway and stretch as swells pass under them.  Never as far as the
       shore (0.9 of the way there at most), so no sand is pulled into the
       water; and never past the piece's 3 art px apron.  On a river one
       noise is carried downstream in two phases, as the streaks below. */
    float amp = k * (3.0 * sea + 2.6 * shallow + 2.1 * fresh);
    amp = min(min(amp, 0.9 * max(d - 0.6, 0.0)), 4.0);
    vec2 off = vec2(0.0);
    vec2 riverShine = vec2(0.0);
    if (amp > 0.0) {
        if (river) {
            // Refraction and glints ride the same current. Crossfade the
            // two paths with zero weight and slope at each phase reset.
            float Tr = 2.4;
            float r1 = fract(t / Tr);
            float r2 = fract(r1 + 0.5);
            float wr = smoothstep(0.0, 1.0, 1.0 - abs(2.0 * r1 - 1.0));
            vec2 run = flow * (26.0 * Tr);
            vec2 q1 = vWorld - run * (r1 - 0.5);
            vec2 q2 = vWorld - run * (r2 - 0.5) + vec2(47.3, 71.7);
            off = mix(vn2(q2 * 0.103), vn2(q1 * 0.103), wr) * 0.53;
            riverShine = mix(riverGlint(q2, dir), riverGlint(q1, dir), wr);
        } else {
            float pn = vn(vWorld * 0.011) * 6.2832;
            vec2 d1 = vec2(0.80, 0.60);
            vec2 d2 = vec2(-0.50, 0.866);
            vec2 d3 = vec2(0.96, -0.28);
            off = (d1 * sin(dot(vWorld, d1) * 0.1122 - t * 1.571 + pn)
                + d2 * (0.7 * sin(dot(vWorld, d2) * 0.1848 - t * 2.027 + pn * 0.7))
                + d3 * (0.45 * sin(dot(vWorld, d3) * 0.2992 - t * 2.417 - pn * 0.6))) * 0.465;
        }
        off *= amp;
    }
    vec3 col = texture(uPiece, vUV + off * uUvPerPx).rgb;

    /* the rest an ART px at a time (half a game px, the pictures' own
       pixel): Pa is the middle of the one this fragment lies in, dq how far
       that is from the shore */
    vec2 Pa = (floor(vWorld * 2.0) + 0.5) * 0.5;
    // The shore field already sampled above is continuous in world space.
    float dq = d;
    float light = 0.0;
    float foam = 0.0;
    float bank = 1.0 - smoothstep(0.8, 9.5, dq);
    float strength = min(k, 1.0);
    // Shorter optical path over the shelf. Retain the painted bottom.
    col = mix(col, col * vec3(1.10, 1.16, 1.07) + vec3(0.037, 0.053, 0.028),
              bank * strength * (1.0 - 0.34 * fresh));
    // v2.3.7129: keep the painted bed visible through a quieter green-blue.
    // A little reflected bank colour at the shelf, shade at the waterline.
    // Leave the sky glints and broken foam above this colour adjustment.
    if (fresh > 0.0) {
        float luma = dot(col, vec3(0.213, 0.715, 0.072));
        vec3 bed = mix(col, vec3(luma), 0.18);
        // A little sky remains visible even over dark beds.
        bed += vec3(0.022, 0.069, 0.103) * (1.0 - smoothstep(0.16, 0.37, luma));
        bed += vec3(0.054, 0.030, -0.016) * bank;
        bed *= 0.69 + 0.31 * smoothstep(0.55, 4.2, dq);
        if (river) {
            // Speed peaks in the channel. The slower, shallow margins
            // reveal warm gravel beneath the blue-green water.
            float shelf = max(bank, 1.0 - smoothstep(0.47, 0.87, sp));
            vec2 gravel = Pa + off * 0.64;
            float grain = riverGravel(gravel) + 0.45 * riverGravel(gravel.yx * 1.72);
            bed = mix(bed, vec3(0.035, 0.24, 0.29), 0.32);
            bed += vec3(0.128, 0.113, 0.044) * shelf;
            bed += vec3(0.98, 1.0, 0.87) * grain * (0.055 + 0.27 * shelf);
            bed *= 0.58 + 0.42 * smoothstep(0.5, 3.5, dq);
        }
        col = mix(col, bed, fresh * strength);
    }
    // Between the authored turquoise shallows and the blue sea, let the
    // bottom fall out of sight. The field's G channel already arrives here.
    if (f.g > 0.667 && f.g < 0.999 && !river) {
        float z = clamp(3.0 * f.g - 2.0, 0.0, 1.0);
        float blend = 1.0 - abs(z * 2.0 - 1.0);
        vec3 shelf = mix(vec3(0.11, 0.70, 0.67), vec3(0.01, 0.22, 0.57), z);
        shelf += vec3(-0.045, 0.033, 0.085) * blend + 0.024 * off.y;
        col = mix(col, shelf, smoothstep(0.0, 0.91, blend) * strength);
    }
    if (!river) {
        // The same moving surface refracts the ground, catches the light
        // and focuses broken caustics. No 3x3 neighbour search or reflection map.
        vec2 slope = off / max(amp, 0.25);
        float facing = dot(slope, vec2(0.39, -0.92));
        float crest = smoothstep(0.36, 0.81, facing);
        float tilt = smoothstep(-0.53, 0.73, facing);
        col *= 1.0 + (tilt - 0.5) * (0.13 + 0.075 * sea) * strength;
        light += crest * crest * (0.34 - 0.18 * fresh) * smoothstep(1.5, 4.0, dq);
        float brk = uCaustics * strength * (0.032 * sea + 0.30 * shallow + 0.18 * fresh);
        if (brk > 0.0) {
            vec2 q = Pa * vec2(0.106, 0.143) + 1.6 * slope;
            float a = sin(q.x + q.y * 0.57 - 0.81 * t);
            float b = sin(q.y - q.x * 0.52 + 0.68 * t);
            float band = 1.0 - smoothstep(0.012, 0.24, abs(a * b + 0.16 * facing));
            float caustic = band * smoothstep(0.06, 0.66, abs(a - b));
            col = mix(col, vec3(0.73, 1.0, 0.93), caustic * brk);
        }
    }

    /* SURF: near the shore the waves come in -- each stretch of coast in its
       own turn (ph), a line of foam riding in from D0 game px out, quicker as
       it comes, broken into lengths that differ wave to wave; the shore's
       foam flaring as it lands and letting go; a thinner line drawn back out
       after.  Fresh water's banks lap too, smaller and softer.  (D0 plus the
       line's half-width and the wash behind it stay under the field's cap,
       10 game px: all open water reads exactly 10, and a line there would
       light it all.) */
    if (dq < 9.95) {
        float surf = 1.0 - fresh;
        float ph = vn(Pa * 0.006) * 1.6 + vn(Pa * 0.03 + 3.1) * 0.25;
        float T = mix(3.0, 4.6, surf);
        float cyc = t / T + ph;
        float u = fract(cyc);
        float D0 = mix(3.5, 8.6, surf);
        float ui = clamp(u / 0.6, 0.0, 1.0);
        float dc = D0 * (1.0 - ui * ui);
        float wC = mix(0.55, 1.1, surf);
        float seg = smoothstep(0.20, 0.79, vn(Pa * 0.115 + off * 0.24 + vec2(0.11 * t, -0.17 * t)));
        float rise = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.51, 0.68, u));
        float front = 1.0 - smoothstep(0.14, wC + 0.62, abs(dq - dc));
        foam += front * rise * mix(0.24, 0.94, seg) * mix(0.34, 1.0, surf);
        /* the wave's wash behind its line as it comes, thin foam */
        foam += step(dc + wC, dq) * step(dq, dc + wC + 2.5 * ui) * rise * ui * 0.3 * surf;
        float landed = smoothstep(0.52, 0.62, u) * (1.0 - smoothstep(0.62, 1.0, u));
        foam += (1.0 - smoothstep(0.38, mix(1.8, 3.9, surf), dq)) * landed * mix(0.40, 1.0, surf) * (0.41 + 0.59 * seg);
        foam += step(dq, 1.0) * 0.45 * surf;
        foam *= mix(0.36 + 0.48 * seg, 1.0, surf);
        float ub = clamp((u - 0.64) / 0.32, 0.0, 1.0);
        float back = (1.0 - smoothstep(0.05, 0.94, abs(dq - (1.2 + 4.5 * ub)))) * (1.0 - ub) * smoothstep(0.59, 0.68, u);
        foam += back * 0.6 * mix(seg, 1.0, 0.4) * mix(0.4, 1.0, surf);
    }

    /* v2.3.6656. A broken ridge and the darker trough just behind it.
       Avoid lighting entire noise cells, which left soft cloudy spots. */
    if (river) {
        float current = smoothstep(0.04, 0.72, sp) * smoothstep(0.9, 5.5, dq);
        vec2 slope = off / max(amp, 0.25);
        float phase = slope.y + 0.32 * slope.x;
        float band = 1.0 - smoothstep(0.012, 0.104, abs(phase - 0.19));
        float crest = band * smoothstep(-0.18, 0.32, slope.x);
        col *= 1.0 - (0.32 * riverShine.y + 0.10 * smoothstep(0.21, 0.36, phase)) * current * strength;
        light += (0.082 * crest + riverShine.x * (0.34 + 0.46 * crest)) * current;
    }

    /* v2.3.7466: a passing ripple on a pond or a short wind-driven wave.
       One world-space pattern across chunks AND shallows. This replaces
       the two sets of tiny binary dashes. Each shape fades before the edge
       of its cell or a bank, and needs no further texture reads. */
    if (!river && dq > 2.0) {
        vec2 cellSize = vec2(76.0, 52.0);
        vec2 cell = floor(Pa / cellSize);
        vec2 seed = h22(cell + 3.3);
        float phase = fract(t / (5.4 + 3.7 * seed.y) + seed.x * 5.1);
        if (phase < 0.38) {
            float s = phase / 0.38;
            float env = smoothstep(0.0, 0.23, s) * (1.0 - smoothstep(0.46, 1.0, s))
                      * smoothstep(2.0, 7.5, dq);
            vec2 p = Pa - (cell + 0.5) * cellSize - (seed - 0.5) * vec2(20.0, 16.0);
            if (fresh > 0.5) {
                float rad = length(p * vec2(1.0, 1.50));
                float rim = rad - (1.0 + 16.0 * s);
                float ripple = 1.0 - smoothstep(0.20, 1.45, abs(rim));
                float echo = (1.0 - smoothstep(0.18, 1.20, abs(rim + 4.5))) * smoothstep(0.28, 0.50, s);
                light += (0.31 * ripple + 0.19 * echo) * env;
            } else {
                p -= (s - 0.5) * vec2(11.0, 8.0);
                float x = p.x / (8.0 + 9.0 * env);
                float y = p.y - 2.8 * x * x + off.y * 0.42;
                float arch = (1.0 - smoothstep(0.08, 1.0, abs(x))) * env;
                float crest = 1.0 - smoothstep(0.1, 1.65, abs(y));
                float trough = 1.0 - smoothstep(0.0, 2.9, abs(y - 2.2));
                col *= 1.0 - 0.16 * trough * arch * strength;
                foam += crest * arch * (0.40 + 0.24 * sea);
                /* A point of light travels along the lip as it breaks. */
                vec2 glint = abs(vec2(p.x - (s - 0.5) * 16.0, y));
                light += arch * max(0.0, 1.0 - min(glint.x, glint.y) * 1.4
                                   - max(glint.x, glint.y) * 0.21);
            }
        }
    }

    col += vec3(0.80, 0.95, 1.0) * light * k;
    col = mix(col, vec3(0.94, 0.97, 0.98), clamp(foam * k, 0.0, 0.92));
    col = min(col, vec3(1.0));
    /* the water's own colours, moved and lit, over the piece's: premultiplied,
       and only as far as it is water */
    finalColor = vec4(col * wet, wet);
}
`;

/* Preserve the original skip probe. With caustics off, evaluating the
   unused bands and multiplying by zero must match skipping them. */
const WEB_SKIP = '        if (brk > 0.0) {';
function fragOf(all) {
  if (FRAG.indexOf(WEB_SKIP) < 0) throw new Error('the water program changed: its skip needs the same edit');
  return all ? FRAG.replace(WEB_SKIP, '        {') : FRAG;
}
let _webAll = false;
try { if (typeof location !== 'undefined' && /[?&]webskip=0(&|$)/.test(pageAddress())) _webAll = true; } catch (e) { /* the skip */ }
/* ═══ v2.3.6963: THE SWELL LIT (card LIT, PR 4; litShape.js) ═══
   The owner, 2026-12-02: "convert my entire game to higher graphics using
   "lit 2d"".  The swell's sway (`off`, above) is the slope of a height: three
   waves H = -sum (A / k) cos(phase) sway the picture by grad H = sum A d
   sin(phase), and a river's noise likewise.  So the water is lit with no
   new work but the light's own: that slope, WATER_TILT of it, turned by the
   sun, the moon and the lamps exactly as the world's things are
   (litShade: the same bands, the same uniforms), the faces of the swells
   toward the sun a band lighter, their backs a band darker, moving with
   them; the glints, crests and foam laid after it stay bright.  Calm water
   (amp 0: the self-test's strength 0, still pictures) is exactly as before.
   A copy of the program's text with the lines spliced in, built INSTEAD of
   the flat one while the lit programs draw (litOn, latched at the first
   build); `?lit=0` builds today's text.  One that does not link is built
   flat again (prewarmWheelWater). */
let _waterLit = null;
function waterLit() {
  if (_waterLit === null) _waterLit = litOn();
  return _waterLit;
}
let _litMiss = 0;
function litSplice(text, anchor, add) {
  const i = text.indexOf(anchor);
  if (i < 0) { _litMiss++; return text; }
  return text.slice(0, i + anchor.length) + add + text.slice(i + anchor.length);
}
function litVert(v) {
  v = litSplice(v, 'out vec2 vWorld;\n', LIT_VERT_DECL);
  return litSplice(v, '    vWorld = aPosition;\n', LIT_VERT_POS + '    vLit = 1.0;\n');
}
export const LIT_WATER_TEXT = `    /* v2.3.6963 (card LIT, PR 4): the swell lit -- its sway is its slope */
    if (amp > 0.0) col *= litShade(off * ${LIT.WATER_TILT}, litWdx, litWdy);
`;
function litFrag(f) {
  f = litSplice(f, 'uniform float uCaustics;\n', LIT_FRAG_DECL);
  /* the slopes of the place on screen, before any branch (a derivative is
     the neighbours' too) */
  const m = /void\smain\(void\)\n\{\n/.exec(f);   /* (a pattern: the guards read a quoted line with a space as a player's word) */
  if (!m) _litMiss++;
  else f = f.slice(0, m.index + m[0].length) + '    highp vec2 litWdx = dFdx(vWorld);\n    highp vec2 litWdy = dFdy(vWorld);\n' + f.slice(m.index + m[0].length);
  const at = '    /* the rest an ART px at a time';
  const i = f.indexOf(at);
  if (i < 0) { _litMiss++; return f; }
  return f.slice(0, i) + LIT_WATER_TEXT + f.slice(i);
}
/** v2.3.6963: every lit splice found its line, in both forms (the probe) */
export function waterLitSpliced() {
  _litMiss = 0;
  const t = [litVert(VERT), litFrag(fragOf(false)), litFrag(palFrag(false))];
  return _litMiss === 0 && t[1].indexOf('litShade(off') > 0 && t[2].indexOf('litShade(off') > 0 && t[2].indexOf('pieceAt(') > 0;
}
/* the flat program's text has no version, so Pixi builds it as GLSL ES 1.00
   (addProgramDefines); the light's lines need 3.00 (texelFetch, flat), as
   the palette twin is built */
const ES3 = '#version 300 es\n';
let _program = null, _allProgram = null;
let _litProgram = null, _litAllProgram = null;
function program(all = _webAll) {
  if (waterLit()) {
    if (all) {
      if (!_litAllProgram) _litAllProgram = GlProgram.from({ vertex: ES3 + litVert(VERT), fragment: ES3 + litFrag(fragOf(true)), name: 'bt-wheel-water-all-lit', preferredFragmentPrecision: 'highp' });
      return _litAllProgram;
    }
    if (!_litProgram) _litProgram = GlProgram.from({ vertex: ES3 + litVert(VERT), fragment: ES3 + litFrag(FRAG), name: 'bt-wheel-water-lit', preferredFragmentPrecision: 'highp' });
    return _litProgram;
  }
  if (all) {
    if (!_allProgram) _allProgram = GlProgram.from({ vertex: VERT, fragment: fragOf(true), name: 'bt-wheel-water-all', preferredFragmentPrecision: 'highp' });
    return _allProgram;
  }
  if (!_program) _program = GlProgram.from({ vertex: VERT, fragment: FRAG, name: 'bt-wheel-water', preferredFragmentPrecision: 'highp' });
  return _program;
}

/* ═══ v2.3.3190: THE SAME WATER OVER A PIECE KEPT AS COLOUR NUMBERS ═══
   A piece the palette batcher draws (rendering/paletteTex.js) is an R8
   texture of colour numbers and a row of the colours' atlas, so the swell
   reads the piece through the same lookup the batcher does: the four texels
   round the point, their colours, blended as the chip's smooth sampling
   blends them -- in the piece's OWN size (the texture's rows are padded on
   the right; the quad's coordinates span the picture, as before).  GLSL ES
   3.00 for texelFetch; every other line is the program above. */
const PAL_SAMPLE = `
uniform highp sampler2D uPieceIdx;
uniform highp sampler2D uPal;
uniform highp float uPalRow;
uniform highp vec2 uPieceSize;
highp vec4 palColour(highp ivec2 p, highp int row)
{
    return texelFetch(uPal, ivec2(int(texelFetch(uPieceIdx, p, 0).r * 255.0 + 0.5), row), 0);
}
vec4 pieceAt(highp vec2 uv)
{
    highp vec2 tc = uv * uPieceSize - 0.5;
    highp vec2 fl = floor(tc);
    highp vec2 f = tc - fl;
    highp ivec2 mx = ivec2(uPieceSize) - 1;
    highp ivec2 a = clamp(ivec2(fl), ivec2(0), mx);
    highp ivec2 b = clamp(ivec2(fl) + 1, ivec2(0), mx);
    highp int row = int(uPalRow + 0.5);
    return mix(mix(palColour(a, row), palColour(ivec2(b.x, a.y), row), f.x),
               mix(palColour(ivec2(a.x, b.y), row), palColour(b, row), f.x), f.y);
}
`;
function palFrag(all) {
  const F = fragOf(all);   /* v2.3.3448: the skip, or the web worked out everywhere */
  const a = 'uniform sampler2D uPiece;', b = 'texture(uPiece, vUV + off * uUvPerPx)';
  if (F.indexOf(a) < 0 || F.indexOf(b) < 0) throw new Error('the water program changed: its palette twin needs the same edit');
  return '#version 300 es\n' + F.replace(a, PAL_SAMPLE).replace(b, 'pieceAt(vUV + off * uUvPerPx)');
}
let _palProgram = null, _palAllProgram = null;
let _litPalProgram = null, _litPalAllProgram = null;
function palProgram(all = _webAll) {
  if (waterLit()) {   /* v2.3.6963 */
    if (all) {
      if (!_litPalAllProgram) _litPalAllProgram = GlProgram.from({ vertex: '#version 300 es\n' + litVert(VERT), fragment: litFrag(palFrag(true)), name: 'bt-wheel-water-pal-all-lit', preferredFragmentPrecision: 'highp' });
      return _litPalAllProgram;
    }
    if (!_litPalProgram) _litPalProgram = GlProgram.from({ vertex: '#version 300 es\n' + litVert(VERT), fragment: litFrag(palFrag(false)), name: 'bt-wheel-water-pal-lit', preferredFragmentPrecision: 'highp' });
    return _litPalProgram;
  }
  if (all) {
    if (!_palAllProgram) _palAllProgram = GlProgram.from({ vertex: '#version 300 es\n' + VERT, fragment: palFrag(true), name: 'bt-wheel-water-pal-all', preferredFragmentPrecision: 'highp' });
    return _palAllProgram;
  }
  if (!_palProgram) _palProgram = GlProgram.from({ vertex: '#version 300 es\n' + VERT, fragment: palFrag(false), name: 'bt-wheel-water-pal', preferredFragmentPrecision: 'highp' });
  return _palProgram;
}
/* `?waves=k` in the address: the motion k times as strong, 0.25 to 3 (the
   owner can try it bolder or calmer on a phone, where there is no console) */
function wavesStrength() {
  try {
    const m = /^([0-9.]+)$/.exec(swValue('waves') || '');   /* v2.3.5232 (card O PR 12): through the page's one reader */
    const k = m ? Number(m[1]) : NaN;
    if (Number.isFinite(k)) return Math.max(0.25, Math.min(3, k));
  } catch (e) { /* no address */ }
  return 1;
}
/* v2.3.3021: `?caustics=k` -- the moving web of light k times as bright,
   0 to 2 (1 by default; 0 leaves the water calm, with no web at all) */
function causticsStrength() {
  try {
    const m = /(?:^|[?&])caustics=([0-9.]+)(?:&|$)/.exec(pageAddress());
    const k = m ? Number(m[1]) : NaN;
    if (Number.isFinite(k)) return Math.max(0, Math.min(2, k));
  } catch (e) { /* no address */ }
  return 1;
}
/* one clock and one strength for every piece's water */
const _uni = new UniformGroup({
  uTime: { value: 0, type: 'f32' },
  uStrength: { value: wavesStrength(), type: 'f32' },
  uUvPerPx: { value: 1 / 195, type: 'f32' },
  uCaustics: { value: causticsStrength(), type: 'f32' },
});
/* the clock wraps every TIME_WRAP seconds: highp floats keep a thousandth
   of a second up there, and the wrap is a single frame of jump in two hours */
const TIME_WRAP = 7200;

let _renderer = null;
let _ok = null;              /* null: not built yet; true: built and linked; false: this device cannot */
let _liveOff = false;
/* ═══ v2.3.5229: THE MOVING SEA IS A KNOB OF THE LANES (card O PR 9) ═══
   Still water is the chip axis's last rung, after the shine and the shadows
   (drawLanes.js AXES; docs/LANES.md): the sea is drawn as its ground
   pictures, as the live switch's off has always drawn it (the Speed test's
   "Still water").  Read through laneKnob('water'), told on a move (onKnob);
   tick() reads a boolean, and its quads' layer and the ground under open sea
   change only on a change (Container.visible and cover() are no-ops on the
   same value): one change a rung, never one a frame (TRAPS §218).  The
   quads are still laid as the pieces are (nothing to load when the sea
   moves again). */
let _stillKnob = null;
/** The lanes' water knob says 'still' (the lane's row at the governor's rung). */
export function waterKnobStill() {
  if (_stillKnob === null) {
    try { _stillKnob = laneKnob('water') === 'still'; } catch (e) { _stillKnob = false; }
    onKnob('water', (v) => { _stillKnob = v === 'still'; });
  }
  return _stillKnob;
}
/* the sea drawn still now: the live switch (QA, the Speed test) or the knob;
   v2.3.5236: or the program found drawing wrong by its self-test (below) */
function stillNow() { return _liveOff || _ok === false || waterKnobStill(); }
/* v2.3.5229 (the gatekeeper's sitting 17, a low): a sea that cannot move
   here -- `?nowaves`, WebGL 1, a program that did not link, the live switch
   off, or no sea laid near you -- draws the same moving or still, so its
   rung changes nothing on screen and the governor passes it (drawLanes.js
   knobSeen, as the crowd's).  A sea that comes into view counts again */
function seaMovesHere() {
  if (!wavesOn() || !webgl2() || _ok === false || _liveOff) return false;
  return !!(_live && !_live.dead && _live.meshes && _live.meshes.size > 0);
}
seeKnob('water', (v) => (seaMovesHere() ? v : 'still'));
let _held = null;            /* QA: the clock held at one moment, for pictures */
function advanceClock(now) {
  if (_held != null) _uni.uniforms.uTime = _held;
  else if (!stillWeather()) _uni.uniforms.uTime = (now / 1000) % TIME_WRAP;
}
let _live = null;            /* QA: the WheelWater drawing now, for __btWaves.extract */
/* ═══ v2.3.3452: THE GROUND UNDER OPEN SEA IS NOT DRAWN ═══
   The owner: "iterate on what best improves framerate without loss of
   quality (or negligible loss) for phone gameplay (iPhone, android)".  A
   piece of open sea with no shore in reach (its field `uniform`) is drawn
   twice: its ground picture, then this quad over all of it, every px of it
   water at full strength (wet 1: the field's distance is the cap), so the
   quad's colour replaces the ground's to the bit (premultiplied, alpha 1).
   On a phone that ground is a whole screen's share of texture reads for
   nothing -- eight a px where the ground is kept as colour numbers
   (paletteTex.js) -- and a tile-based chip cannot skip it, as the quad over
   it blends.  So while the water is drawn, such a piece's ground sprite is
   hidden (it stays laid: the quad reads its picture); the water's live
   switch off shows it again the frame the quad goes.  Only a quad over the
   piece's own square, and the sprite's half a game px of apron over a
   neighbour lies under that neighbour's quad, as open sea runs on past it.
   `?seacover=0` draws the ground under every quad, as it was;
   `window.__btWaves.cover(on)` live (QA: mp-seacover). */
let _cover = true;
try { if (typeof location !== 'undefined' && /[?&]seacover=0(&|$)/.test(pageAddress())) _cover = false; } catch (e) { /* on */ }
/* the shader's own numbers (FRAG: d = field.r x 10.625, wet = smoothstep(0.3,
   0.9, d)): a uniform field this far from the shore is water at full strength */
const WET_ALL_D = 0.9;
function wetAll(u) { return !!u && (u[0] / 255) * 10.625 >= WET_ALL_D; }
const _stats = { meshes: 0, fields: 0, uniform: 0, flowing: 0, fieldBytes: 0, made: 0, prewarmed: false, linkError: null, covered: 0, lit: false, litFallback: null, litWhy: null };   /* v2.3.6963: + lit */

/** The renderer, from initPixiRenderer: what builds the program, and says
 *  whether this is WebGL2. */
export function setWheelWaterRenderer(r) {
  _renderer = r || null;
  /* v2.3.3021: and the Wheel's ground worker, started later, whether the
     water is drawn moving here: it then takes the frozen web of light out of
     the water pictures (ground.js CALM WATER), as the web is drawn here */
  setWheelWaterMoves(wavesOn() && webgl2());
}

/** `?nowaves` in the address keeps the water still (the ground worker reads
 *  the same word: ground.js wavesOn). */
export function wavesOn() {
  try { return !sw('nowaves'); } catch (e) { return true; }   /* v2.3.5232 (card O PR 12): through the page's one reader */
}

function webgl2() {
  const r = _renderer;
  return !!(r && r.context && r.context.webGLVersion === 2 && r.gl);
}

/* did the program link?  Read off the GL program Pixi built for it */
function linked(prog) {
  try {
    const r = _renderer, gl = r && r.gl;
    const pd = r && r.shader && typeof r.shader._getProgramData === 'function' ? r.shader._getProgramData(prog || program()) : null;
    if (!gl || !pd || !pd.program) return false;
    return !!gl.getProgramParameter(pd.program, gl.LINK_STATUS);
  } catch (e) { return false; }
}

/* v2.3.6963: why a program did not link (the probe's litWhy) */
function programLog() {
  try {
    const r = _renderer, gl = r && r.gl;
    const pd = r && r.shader && typeof r.shader._getProgramData === 'function' ? r.shader._getProgramData(program()) : null;
    return pd && pd.program ? String(gl.getProgramInfoLog(pd.program) || 'log-empty').slice(0, 300) : 'program-missing';
  } catch (e) { return String(e && e.message || e).slice(0, 300); }
}

/* ── the textures ── */

function fieldTexture(wf) {
  const src = new BufferImageSource({
    resource: wf.data, width: wf.w, height: wf.h,
    format: 'rgba8unorm', scaleMode: 'linear', alphaMode: 'no-premultiply-alpha',
  });
  return new Texture({ source: src });
}
/* open sea all alike: one 1 x 1 texture each kind of field, shared */
const _uniformTex = new Map();
function uniformTexture(u) {
  const key = u.join(',');
  let t = _uniformTex.get(key);
  if (!t || t.destroyed) {
    t = new Texture({ source: new BufferImageSource({
      resource: new Uint8Array(u), width: 1, height: 1,
      format: 'rgba8unorm', scaleMode: 'linear', alphaMode: 'no-premultiply-alpha',
    }) });
    _uniformTex.set(key, t);
  }
  return t;
}

/* a quad over (x0, y0)-(x1, y1) in game px, its texture coordinates u0-u1 */
function quad(x0, y0, x1, y1, u0, v0, u1, v1) {
  return new MeshGeometry({
    positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]),
    uvs: new Float32Array([u0, v0, u1, v0, u1, v1, u0, v1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });
}

/* a quad let go whole: Mesh.destroy frees neither its geometry's buffers
   nor its shader's bindings, which are its own (the program is shared, and
   stays) */
function unmake(mesh) {
  if (!mesh) return;
  const g = mesh.geometry, sh = mesh.shader;
  try { mesh.destroy(); } catch (e) { /* gone */ }
  try { if (g) g.destroy(true); } catch (e) { /* gone */ }
  try { if (sh) sh.destroy(false); } catch (e) { /* gone */ }
}

/* the field's texture and the piece's own picture, over the piece's quad --
   v2.3.3190: or the piece's colour numbers and their row of the atlas */
function meshFor(tex, pic, geometry) {
  const ps = pic.source;
  if (isPaletteSource(ps)) {
    const P = ps._btPal;
    const resources = {
      uField: tex.source, uPieceIdx: ps, uPal: paletteAtlasSource(), waterUniforms: _uni,
      pieceUniforms: new UniformGroup({
        uPalRow: { value: P.row, type: 'f32' },
        uPieceSize: { value: new Float32Array([P.w, P.h]), type: 'vec2<f32>' },
      }),
    };
    if (waterLit()) resources.litUniforms = litUniforms;   /* v2.3.6963: the light's (a static group: sent when it changed) */
    const shader = new Shader({ glProgram: palProgram(), resources });
    return new Mesh({ geometry, shader });
  }
  const resources = { uField: tex.source, uPiece: ps, waterUniforms: _uni };
  if (waterLit()) resources.litUniforms = litUniforms;   /* v2.3.6963 */
  const shader = new Shader({ glProgram: program(), resources });
  return new Mesh({ geometry, shader });
}

/** Build the program behind the Wheel's loading screen: one small quad of
 *  still sea is drawn, which compiles and links it (src/game/worldTrial.js
 *  preloadWheel).  Says whether this device can draw moving water. */
export function prewarmWheelWater() {
  if (_ok != null) return _ok;
  if (!wavesOn() || !webgl2()) { _ok = false; selfSkip('water', !wavesOn() ? 'switched off (?nowaves)' : 'no WebGL 2'); return false; }
  let mesh = null, pmesh = null, psrc = null;
  try {
    const sea = uniformTexture([240, 255, 128, 128]);
    mesh = meshFor(sea, sea, quad(0, 0, 8, 8, 0, 0, 1, 1));
    mesh.alpha = 0.001;
    _renderer.render({ container: mesh });
    _ok = linked();
    /* v2.3.3190: and its twin over a piece kept as colour numbers, where the
       ground is drawn so */
    if (_ok && paletteOn()) {
      psrc = makePaletteSource({ idx: new Uint8Array([0, 0, 0, 0]), w: 1, h: 1, stride: 4,
        rgba: new Uint8Array([40, 90, 140, 255]), alphaMode: 'no-premultiply-alpha', label: 'bt-water-prewarm' });
      if (psrc) {
        pmesh = meshFor(sea, new Texture({ source: psrc }), quad(0, 0, 8, 8, 0, 0, 1, 1));
        pmesh.alpha = 0.001;
        _renderer.render({ container: pmesh });
        _ok = linked(palProgram());
      }
    }
  } catch (e) { _ok = false; if (waterLit()) _stats.litWhy = String(e && e.message || e).slice(0, 300); }
  if (!_ok && waterLit() && !_stats.litWhy) _stats.litWhy = programLog();
  unmake(mesh);
  unmake(pmesh);
  try { if (psrc) psrc.destroy(); } catch (e) { /* gone */ }
  /* v2.3.6963 (card LIT, PR 4): a lit water program that did not build, or a
     splice that missed its line, is built flat again (once), never still
     water for the light's sake */
  if (waterLit() && (!_ok || !waterLitSpliced())) {
    _stats.litFallback = _ok ? 'splice' : 'link';
    _waterLit = false;
    _ok = null;
    return prewarmWheelWater();
  }
  if (!_ok) _stats.linkError = 'the water program did not build on this device';
  _stats.lit = !!_ok && waterLit();
  _stats.prewarmed = true;
  if (_ok) waterSelfTest();
  else selfSkip('water', 'not built on this device');
  return _ok;
}

/* ═══ v2.3.5236: THE SELF-TEST AT THE DOOR (card O PR 14b; selfTest.js) ═══
   Built, the water's program (and its colour-numbers twin, where the ground
   is drawn so) draws a known piece under a known field at strength 0 --
   every moving part multiplied away, so what is left is the piece read at
   the texel's middle times the field's wetness there (selfTest.js
   selfWaterWant): the program's reads of both textures and its blend, not
   its motion.  Its own clock and strength (not the sea's).  Wrong, and the
   sea is drawn still, as `?nowaves`, the live switch and the lanes' last rung
   draw it: `_ok` false (no quad laid; any laid hidden, the ground under open
   sea shown: stillNow), and the Wheel's ground worker told the water does
   not move (a worker started later keeps the pictures' own web of light). */
function waterSelfTest() {
  if (!selfTestOn()) { selfSkip('water', 'no self-test on this page (?selftest=0)'); return; }
  const t0 = performance.now();
  const N = SELF_SIZE;
  const made = [], rts = [], wants = [];
  const want = selfWaterWant(selfRgba());
  let field = null, piece = null, psrc = null;
  try {
    const uni = new UniformGroup({
      uTime: { value: 0, type: 'f32' },
      uStrength: { value: 0, type: 'f32' },
      uUvPerPx: { value: 1 / N, type: 'f32' },
      uCaustics: { value: 0, type: 'f32' },
    });
    field = new BufferImageSource({ resource: selfWaterField(), width: N, height: N, format: 'rgba8unorm', scaleMode: 'linear', alphaMode: 'no-premultiply-alpha', label: 'bt-water-selftest-field' });
    piece = new BufferImageSource({ resource: selfRgba(), width: N, height: N, format: 'rgba8unorm', scaleMode: 'linear', alphaMode: 'premultiplied-alpha', label: 'bt-water-selftest' });
    const m1 = new Mesh({ geometry: quad(0, 0, N, N, 0, 0, 1, 1), shader: new Shader({ glProgram: program(), resources: { uField: field, uPiece: piece, waterUniforms: uni } }) });
    made.push(m1);
    rts.push(selfDraw(_renderer, m1, RenderTexture)); wants.push(want);
    if (paletteOn()) {
      psrc = makePaletteSource({ idx: selfIdx(), w: N, h: N, stride: N, rgba: selfPalBytes(), alphaMode: 'premultiplied-alpha', label: 'bt-water-selftest-pal' });
      if (psrc) {
        const P = psrc._btPal;
        const m2 = new Mesh({ geometry: quad(0, 0, N, N, 0, 0, 1, 1), shader: new Shader({ glProgram: palProgram(), resources: {
          uField: field, uPieceIdx: psrc, uPal: paletteAtlasSource(), waterUniforms: uni,
          pieceUniforms: new UniformGroup({
            uPalRow: { value: P.row, type: 'f32' },
            uPieceSize: { value: new Float32Array([P.w, P.h]), type: 'vec2<f32>' },
          }),
        } }) });
        made.push(m2);
        rts.push(selfDraw(_renderer, m2, RenderTexture)); wants.push(want);
      }
    }
  } catch (e) { /* what was drawn is judged; the rest unread */ }
  for (const m of made) unmake(m);
  for (const x of [field, piece, psrc]) { try { if (x) x.destroy(); } catch (e) { /* gone */ } }
  if (!rts.length) { rts.push(null); wants.push(want); }   /* not drawn: unread, kept as today */
  selfQueue('water', _renderer, rts, wants, () => {
    _ok = false;
    _stats.linkError = 'the water program drew the wrong picture (the self-test): still water';
    setWheelWaterMoves(false);
  }, performance.now() - t0);
}

/** The moving water over the Wheel's ground: one quad a piece that has
 *  water, made and freed with the piece (rendering/wheelGround.js). */
export class WheelWater {
  constructor(parent) {
    this.root = new Container();
    this.root.label = 'wheelWater';
    parent.addChild(this.root);
    this.meshes = new Map();   /* "i,j" -> { mesh, tex (its own, or null when shared), bytes, ground } */
    this.dead = false;
    this._covering = _cover && !stillNow();   /* v2.3.3452; v2.3.5229 the knob too */
    _live = this;
  }

  /** usable here at all: WebGL2, built (or not tried yet), and not switched off */
  static on() {
    if (!wavesOn() || !webgl2()) return false;
    if (_ok == null) prewarmWheelWater();
    return _ok === true;
  }

  /** The piece at (i, j) was laid (or laid again): its water's quad, or
   *  none.  `pic`: the piece's own picture, which the quad moves; `ground`:
   *  the piece's sprite, hidden while a quad of open sea covers it whole
   *  (v2.3.3452, the header above). */
  set(key, i, j, wf, info, pic, ground) {
    if (this.dead) return;
    this.drop(key);
    if (!wf || (!wf.data && !wf.uniform) || !pic || !pic.source || !WheelWater.on()) return;
    const cs = info.chunk.gamePx, art = info.chunk.artPx;
    const ap = (wf.w - art) / 2;
    const x0 = i * cs, y0 = j * cs;
    const u0 = ap / wf.w, u1 = (ap + art) / wf.w, v0 = ap / wf.h, v1 = (ap + art) / wf.h;
    const own = wf.data ? fieldTexture(wf) : null;
    const tex = own || uniformTexture(wf.uniform);
    /* texture units a game px: the field is one texel an art px */
    _uni.uniforms.uUvPerPx = art / cs / wf.w;
    const mesh = meshFor(tex, pic, quad(x0, y0, x0 + cs, y0 + cs, u0, v0, u1, v1));
    this.root.addChild(mesh);
    const bytes = own ? wf.w * wf.h * 4 : 0;
    const e = { mesh, tex: own, bytes, flowing: wf.flowing > 0, ground: !own && ground && wetAll(wf.uniform) ? ground : null };
    this.meshes.set(key, e);
    if (e.ground && this._covering && e.ground.visible) e.ground.visible = false;
    _stats.made++;
    this._count();
  }

  drop(key) {
    const e = this.meshes.get(key);
    if (!e) return;
    this.meshes.delete(key);
    unmake(e.mesh);
    if (e.ground && !e.ground.destroyed && !e.ground.visible) e.ground.visible = true;   /* v2.3.3452 */
    /* the field is this piece's alone: its GPU copy and its texels go with it */
    if (e.tex) { try { e.tex.destroy(true); } catch (err) { /* gone */ } }
    this._count();
  }

  /** Once a frame: the water's clock. */
  tick(now) {
    if (this.dead) return;
    const off = stillNow();   /* v2.3.5229: the live switch, or the lanes' knob */
    this.root.visible = !off;
    this.cover(_cover && !off);   /* v2.3.3452: the ground shown the frame the quads go */
    if (off || !this.meshes.size) return;
    /* Keep the same painted light and shore when Reduce Motion is enabled.
       The performance governor still has its cheaper still-water fallback. */
    advanceClock(now);
  }

  /** v2.3.3452: hide (true) or show (false) the ground under every quad of
   *  open sea -- only on a change, as each is a change to the ground's draw
   *  list. */
  cover(on) {
    if (this.dead || on === this._covering) return;
    this._covering = on;
    for (const e of this.meshes.values()) if (e.ground && !e.ground.destroyed) e.ground.visible = !on;
    this._count();
  }

  _count() {
    let fields = 0, uni = 0, bytes = 0, flowing = 0, covered = 0;
    for (const e of this.meshes.values()) { if (e.tex) fields++; else uni++; bytes += e.bytes; if (e.flowing) flowing++; if (e.ground) covered++; }
    _stats.meshes = this.meshes.size; _stats.fields = fields; _stats.uniform = uni; _stats.fieldBytes = bytes; _stats.flowing = flowing;
    _stats.covered = this._covering ? covered : 0;
  }

  destroy() {
    if (this.dead) return;
    for (const key of [...this.meshes.keys()]) this.drop(key);
    this.dead = true;
    if (_live === this) _live = null;
    try { this.root.destroy(); } catch (e) { /* gone */ }
    _stats.meshes = 0; _stats.fields = 0; _stats.uniform = 0; _stats.fieldBytes = 0; _stats.flowing = 0; _stats.covered = 0;
  }
}

/* QA (mp-wheelwaves): what is drawn, a live switch, and the motion's
   strength (0 draws the pictures still, through the same quads) */
if (typeof window !== 'undefined') {
  window.__btWaves = {
    probe: () => ({ ..._stats, ok: _ok, webgl2: webgl2(), on: wavesOn() && !_liveOff, still: waterKnobStill(), strength: _uni.uniforms.uStrength, caustics: _uni.uniforms.uCaustics, time: _uni.uniforms.uTime, webAll: _webAll, cover: _cover }),
    /* v2.3.3452: the ground under open sea hidden (true) or drawn (false),
       at once (mp-seacover draws one held frame both ways) */
    cover: (on) => { _cover = !!on; if (_live && !_live.dead) _live.cover(_cover && !stillNow()); return _stats.covered; },
    off: () => { _liveOff = true; },
    on: () => { _liveOff = false; },
    strength: (k) => { _uni.uniforms.uStrength = Math.max(0, Math.min(4, +k || 0)); },
    /* v2.3.3021: the moving web of light alone, 0 to 2 */
    caustics: (k) => { _uni.uniforms.uCaustics = Math.max(0, Math.min(2, +k || 0)); },
    /* hold the clock (pictures of one moment); null lets it run */
    hold: (sec) => { _held = sec == null ? null : +sec; },
    /* v2.3.3448: the web of light worked out everywhere (true: the program as
       it was) or only where it shows, live, every quad drawn now; says how many
       quads it switched */
    webAll: (on) => {
      _webAll = !!on;
      let n = 0;
      const W = _live;
      if (W && !W.dead) {
        for (const e of W.meshes.values()) {
          const sh = e.mesh && e.mesh.shader;
          if (!sh) continue;
          const pal = sh.glProgram === palProgram(false) || sh.glProgram === palProgram(true);
          const want = pal ? palProgram(_webAll) : program(_webAll);
          if (sh.glProgram !== want) { sh.glProgram = want; n++; }
        }
      }
      return n;
    },
    /* the water layer ALONE over a world rectangle, as RGBA px at `res` px a
       game px (mp-wheelwaves: where it draws, and that it moves) */
    extract: (x, y, w, h, res = 0.5) => {
      const W = _live;
      if (!W || W.dead || !_renderer) return null;
      try {
        advanceClock(performance.now());
        const out = _renderer.extract.pixels({ target: W.root, frame: new Rectangle(x, y, w, h), resolution: res });
        return { w: out.width, h: out.height, px: Array.from(out.pixels) };
      } catch (e) { return { error: String((e && e.message) || e) }; }
    },
  };
}
