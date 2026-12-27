# Element-specific weapon specials (v2.3.7152)

The owner's request: infusing a weapon should also change its special's
appearance, with material-specific combat detail rather than an opaque
illustration. This is a visual-only addition to the existing painted basic
attack art (v2.3.7151 / #2737). It does not replace those assets.

- **Sword / greatsword:** broken painted fragments along the same directed
  contact arc, handed to match the actual sword turn and timed to its
  contact. Flame lifts, water drops, frost splinters, stone tumbles, flora
  sheds leaves, venom drips, storm forks, wind streams, dark contracts and
  light radiates. The ordinary blade and accepted hit effect remain.
- **Bow:** each real paid volley arrow carries two material streamers behind
  its actual tip. There are no extra projectiles or fake hits; the existing
  three timed arrows, their range, spacing, impact and shaft are unchanged.
- **Staff:** the real large paid bolt carries pitched orbit fragments and
  a broken wake. The existing painted core, crystal offset, trajectory and
  hit are unchanged. The old multi-orb rendering route also gets the accent.
- **Tactical skills:** actual Whirlwind draws material fragments spiraling
  inward at its tested radius; local and peer see the same material through
  the existing cosmetic swing relay. Infused Pushback accents the real
  radial cast with outward painted arrows at the configured reach (maximum
  16, drawing only), on local/peer. Staff Heal gets a small ascending mote
  accent around the caster's existing green heal ring and HP feedback;
  there is no existing peer heal-cast relay, so no new network event is
  invented for it.
- No element means no extra draw. Ordinary attacks, the accepted impact
  layer, hit damage, stamina/mana, cooldown, movement and authority are
  unchanged. Projectiles use their recorded release element, peer swings use the
  existing swing relay element, and local swings retain the existing sword-slot
  element selection. Existing tactical element1
  semantics are unchanged.

All fragments use the two already-loaded painted/material atlases. At most
six extra sprites per paid attack (two for reduced motion), 16 for an
infused Pushback, and 60 extra sprites globally inside the existing 256
sprite pool. The shot's own body reservation is honored. Cosmetic cast
records are capped at eight per state, expire in 460/650 ms, and are cleared
on doors; no gameplay snapshot, persistence, particle emitter or new image
request is involved. Peers can only supply cosmetic data through already
declared relay fields, with bounded radius and known element.

The separate First Fight and Water art experiments are **not** imported.
Their later approved basic FX can still change the existing imbued
paintCut/paintFlight paths independently; this special overlay uses a
dedicated module and should be visually rechecked against the new basic art.

Tests: server/test/element-special-fx.test.mjs covers 30 paid weapon/element
combinations across eight directions, geometry uniqueness independent of
tint, deterministic bounded shapes, neutral/basic/held exclusions, reduced
motion, and tactical field expiry, size and cleanup. The existing
server/test/imbued.test.mjs remains unchanged.
