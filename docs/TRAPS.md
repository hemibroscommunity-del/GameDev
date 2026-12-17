# TRAPS — plausible-but-wrong moves (v2.3.2646)

A registry of changes that look obviously right and are known to be
wrong. Each was attempted, or nearly attempted, by a competent session.
Read before "fixing" anything old; cite entries by name in reviews
(`/repo-review` does this automatically). Format: the tempting move →
why it looks right → why it's wrong → the receipt.

## 1. Reviving the arena_bet display handler

**Tempting:** the gameEvents switch had a shadowed `case 'arena_bet'`
feeding the betting UI — un-shadow it and remote bets "just work"
(#217 and #219 both tried exactly this). **Wrong:** the UI's consumers
predate remote delivery — Active Bets crashes on bettorId-shaped bets,
"Your Bets" has no ownership filter, the sender's own echo
double-counts, and on `!caps.sponsor` workers the legacy pot-split
mint counts FORGED remote amounts into `S.rpg.coins`. **Receipt:**
#220's adversarial review; the explicit-ignore case + `no-duplicate-
case` lint; handoff item L. A real stake board is item A's caps-gated
follow-up.

Held by: tools/guards/traps-server-word.test.mjs (tag 5320).

## 2. Adding a field to the rpg blob ad hoc

**Tempting:** the blob is right there — stick the new counter on `ps`
and it persists. **Wrong:** `_saveRpg` rewrites `rpg:<id>` from a
FIXED field list; a foreign field survives until the next save, then
silently vanishes — the bug ships green and eats data later.
**Receipt:** handoff rule 1. The sanctioned ways: a new storage key
registered in the rule-2 table, or add to the fixed list + delta-emit
list the way goldNuggets/goldBars did (v2.3.1192,
`server/src/persistence.js`).

Held by: tools/guards/traps-server-word.test.mjs (tag 5320).

## 3. Building a party XP-sharing system

**Tempting:** parties shipped (v2.3.1185) with no XP split — obvious
gap, obvious feature. **Wrong:** kill credit is ALREADY
damage-contribution (GDD §7, `xpRecipients` in the kill path); a
roster-based split double-pays or re-derives what combat already
settles. Item D's danger note pinned this: UI + roster only, do NOT
touch the §7 share math. **Receipt:** `docs/specs/party.md`,
`server/src/party.js` header, handoff item D.

Held by: server/test/party.test.mjs (tag 5320).

## 4. Server-rolling the cook minigame outcome

**Tempting:** rule zero says migrate client logic server-side, and the
client-reported `kind` looks like a trust hole. **Wrong:** the outcome
is player TIMING, not a skill roll — a server roll would burn
correctly-timed flips and punish skilled play. The documented posture
is client-reported outcome + server physics floor (sub-window
`cook_request` bursts dropped, v2.3.1167) + rate limit (v2.3.1104).
**Receipt:** handoff item L (resolved as documented trust posture);
`docs/specs/cooking.md`.

## 5. Single-slot disconnect/away state

**Tempting:** one `awayId` + one `graceUntil` per duel — simple, and
covers the common case. **Wrong:** both players dropping (routine on
iOS tab suspend) makes the second disconnect erase the first's clock;
a lone rejoin left the duel 'active' forever and blocked BOTH players
from any new duel. Anything per-participant needs a per-player map.
**Receipt:** duel `away` map, v2.3.1175 (#220); `docs/specs/duels.md`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 6. Plain `{}` keyed by client-supplied ids

**Tempting:** `const clocks = {}` is idiomatic JS. **Wrong:** a
client-supplied key of `'__proto__'` makes the assignment a silent
no-op — the entry never exists and whatever it guarded never fires.
Recurred THREE times in one day: duel.away v2.3.1175, party meta
v2.3.1185, amulet tiers v2.3.1192 (table lookups need
`hasOwnProperty.call`, not truthiness). Use `Object.create(null)` or
`Map`; `tools/dev/precheck.mjs` check 6 warns on the pattern.
**Worse when the VALUE is an object:** copying a parsed frame key by key
onto a plain `{}` (`out[k] = data[k]`) is not a no-op for `'__proto__'`
-- JSON.parse makes it an own key, and the copy SETS `out`'s prototype to
the sender's object, so every key the copy left out reads through it
again. The first cut of v2.3.3138's claims-free join copy did exactly
this, and its review bought 1,999 coins and 392,500 from Diego through
it; the copy is `Object.create(null)` now (`_withoutRpgClaims`, join.js).
**Receipt:** CLAUDE.md AI-session protocol; `docs/DEV-TOOLS.md`.

Held by: tools/guards/traps-saves.test.mjs (tag 5761); its list of
plain `{}` stepped in is empty since tag 6040, each site's case in
`server/test/proto-maps.test.mjs`.

## 7. Treating the GDD / ARCHITECTURE.md as build specs

**Tempting:** they're detailed, authoritative-looking design docs —
"restore" the code to match them. **Wrong:** both are STALE early
design thinking (owner directive 2026-06-13): they describe systems
never built and miss systems that shipped. Code is truth; the
precedent library is `docs/specs/*.md` + `docs/ARCHITECTURE-HANDOFF.md`
(whose "GDD contradictions" section lists known clashes, all resolved
code-side). **Receipt:** CLAUDE.md doc-trust section.

## 8. Deploying the worker from a local machine

**Tempting:** `wrangler deploy` is one command and CI is slow.
**Wrong:** a laptop deploy of a stale clone on 2026-06-10 rolled back
three weeks of server work and broke combat in production — the
incident that forced this monorepo. Server deploys happen ONLY via
merge to main touching `server/**` (`.github/workflows/
deploy-worker.yml`). **Receipt:** CLAUDE.md deployment section.

## 9. Extending a legacy caps fallback

**Tempting:** the `!caps.X` branch already handles old workers — add
the new behavior there too so it "works everywhere". **Wrong:**
fallbacks are legacy remnants that exist to be DELETED once production
workers advertise the capability (rule zero), and every line added to
one widens the self-credit/forgery surface on exactly the workers that
can't validate it. New behavior goes server-side behind a NEW caps
flag — one that means precisely the op it gates (the `caps.gems`
lesson: a v2.3.1192 worker advertises `amuletForge` but denies the
gem-cut op, so gems needed their own flag). **Receipt:** handoff rule
zero + rule 19; `server/src/join.js` caps comment.

## 10. Un-scoped "fix the docs" edits

**Tempting:** a stale line in ARCHITECTURE-HANDOFF — rewrite the whole
section while you're there. **Wrong:** parallel sessions edit the same
living docs; broad rewrites overwrite NEWER truth from work you
haven't seen and manufacture merge conflicts. On 2026-07-07, #217,
#219, #220, and #223 all refreshed the same handoff items and claimed
overlapping version tags; the consolidation had to three-way merge doc
conflicts and renumber tags (commits a9f8f51b, bd31c60c). Edit only
the lines your change makes true, tagged with your version.
**Receipt:** the 2026-07-07 post-mortem (`docs/DEV-TOOLS.md`).

## 11. Styling or demoing the wheel-gated inventory surface

**Tempting:** `src/ui/mobile/InventorySurface.jsx` / `EquippedTab.jsx`
/ `InventoryTile.jsx` + `inventoryBus`/`mockItems` look like THE
inventory — they're polished, mock-seeded, and wired in GameApp.
**Wrong:** their only entry points are the utility wheel
(`wheelBus.onActivate('inventory')`) and the debug console (`inv
open`), and the wheel trigger is not rendered anywhere — dead code,
owner-confirmed 2026-07-11. Players use the DASHBOARD Bag panel
(`dash/InventoryPanel.jsx`) and Loadout slots. On v2.3.1228 the
Lantern Slate rarity system initially landed on the unreachable
surface and had to be re-applied to the live loadout weapon slot.
Check reachability (who renders the trigger?) before styling or
demoing any surface. **Receipt:** PR #259; `src/ui/GameApp.jsx`
wheelBus wiring.

## 12. Lazy "load on first sighting" for a new animation

**Tempting:** a new monster/skill/FX sheet is big, town sessions never
see it — copy the v2.3.1119 variant pattern and load it lazily on
first render; the loading screen stays fast. **Wrong:** the owner has
repeatedly reported first-use hitches and issued a standing directive
(2026-07-19, CLAUDE.md "Animation preloading is LAW"): EVERY animation
loads during the loading screen, which is explicitly allowed to take
longer. First-use texture loads are regressions, not optimizations.
**Receipt:** v2.3.1358 — the central manifest
`src/rendering/preloadAnimations.js` (awaited by the intro gate) plus
`window.__btPreloadReport` for verification; the v2.3.1119 lazy
variant loading it retired is the pattern NOT to copy.

## 13. Trusting a message because it's named like telemetry

**Tempting:** `track` is analytics — cosmetics, appearance, an inspect
card. It has been there since the prototype, every client sends it every
2 seconds, and the trust-boundary work (rules 13–21) audited the
*gameplay* handlers. **Wrong:** its handler ran
`Object.assign(this.playerState[session.id], msg.data)` with no
allowlist, so it was one of the most powerful write primitives in the
room. A single crafted `track` set coins to 999999999, power to 99999,
level to 500, minted `weapon.tierMult: 99` (legit ceiling ≈ 2.6, so it
walked past `_sanitizeWeapon`), and teleported the sender — while the
identical jump sent as `move` was correctly rejected by the 500 px/s
cap. `_saveRpg` then persisted all of it. The v2.3.1125 clan-tag fix had
already touched this exact line and hardened only `clanTag`. **The
lesson:** audit a handler by what it WRITES, not by what it is named or
by which era it came from; and prefer an allowlist, so the next
unreviewed field is dropped instead of trusted. **Receipt:** v2.3.1465 —
`TRACK_COSMETIC_KEYS` / `TRACK_STATE_EXCLUDED` in `server/src/index.js`,
handoff rule 16, `anticheat.test.mjs` §7, WIRE-PROTOCOL "track is
cosmetics-only".

**Second receipt, v2.3.1627 — `join` was the same primitive, bigger, and
survived the v2.3.1465 pass by four months.** `_handleJoin` spread the
raw blob into authoritative `playerState` AND into `session.data`, which
`getAllPlayerData()` spreads LAST over `playerState` — so a forged field
also overrode real state in the `state_sync` every other player got. One
join carrying `_zoneEntryGraceUntil` bought permanent immunity to
monsters, all PvP, duels, arena and dungeon bosses, on an id that needs
no passphrase. **The compounding lesson:** fixing the handler you were
looking at is not fixing the CLASS. After closing a trust hole, grep for
every other handler with the same write shape — `...msg.data`,
`Object.assign(ps, …)`, a spread into authoritative state — and close
them in the same pass, or the next audit finds the one you walked past.
Closed with `_sanitizeJoinData` (join.js), same allowlist shape;
`anticheat.test.mjs` §8.

Held by: tools/guards/traps-wire.test.mjs (tag 5762).

## 14. Switching `clipsHair` on because a hat has a mask folder

**Tempting:** `make_hairmask.py --all-with-masks` treats the presence of a
`hairmask/` folder as the record that a hat was judged to cover the skull,
so rebuilding every mask and setting the flag looks like a pure no-op
cleanup. **Wrong:** a mask CUTS hair everywhere it is transparent, so the
flag is only safe on a hat that actually covers the crown. The Naruto
Headband, Red Bandana and Blue Bandana are bands across the forehead —
clipping to them left a bare skin dome above the band (owner: "on some
angles the hair is bald"). Measured exposed scalp: 603 / 393 / 380px,
against 65px for the worst real cap, so the shapes separate cleanly.
**Receipt:** v2.3.1532 — `bald_px()` in `tools/make_hairmask.py` now
REFUSES to set the flag above `BALD_T`, and those three ship
`clipsHair: false` with their mask folders DELETED (a folder left behind
is exactly what `--all-with-masks` would use to turn it back on).

## 15. Changing stored art size without auditing every placement path

**Tempting:** `_placeTrait` normalises by texture size (v2.3.1526), so
halving trait art to 128 is transparent to the renderer. **Wrong:** there
are TWO placement paths. `_placeStandaloneTrait` — the one that composites
hat/hair/beard onto the pre-drawn stand-in bodies for sword swing, bow
shot, chopping, cooking and firemaking — divided the anchor by the
TEXTURE's own width, so a 128 texture doubled the anchor fraction: the
pivot ran off the end of the sprite and the trait flew off the head at
half size (owner: "during the attack animations for bow and sword the head
customization flies off the head"). It shipped green because nothing on
the login screen or the idle/jog body goes through that path.
**Receipt:** v2.3.1532 — the same `W = 256` / `norm = W / tex.width`
normalisation, and `grep -n 'anchor.set('` over `src/rendering/` as the
audit that finds every path at once.

## 16. Trusting the session brief's version high-water

**Tempting:** the SessionStart brief prints "version high-water on
origin/main" and the next free tag — claim it and go. **Wrong:** that
scan reads COMMIT MESSAGES, and a squash-merged PR whose message states a
RANGE ("v2.3.1576–1587") hides every individual tag inside it. On
2026-07-29 the brief reported high-water 1580 while the tree already
contained 1587, so a parallel session claimed 1576–1580 — every one of
them a duplicate of #336's range — and only noticed AFTER both merges.
`grep -rhoE 'v2\.3\.1[0-9]{3}' src/ server/src/ tools/ | sort -t. -k3 -n
| tail -1` is the honest high-water: the tree, not the log.

`precheck.mjs` gets this RIGHT — it reads the tree and would have failed
the push. The real hole is TIMING, not tooling: #336 merged after that
session branched and before it merged, so every local gate it ran was
honestly green against the base it started from. The lesson is to
re-check the high-water immediately BEFORE merging, not only before
branching — precheck's verdict expires the moment anything else lands.
**Receipt:** v2.3.1588 — the collision itself; #336 vs #337 both
shipping a v2.3.1579, and both independently diagnosing the same login
trait-resolution problem because neither could see the other in flight.

**Since v2.3.4790** (owner, 2026-11-11) a tag only has to be UNUSED on
main, not above its high-water, so "re-check before merging" now means
"is my number still unused?" (precheck answers it, and reads the tree and
expands ranges like this one). Renumbering because someone else merged a
higher number first is the WRONG move now: it only buys another paid
check run.

## 17. Sharpening art that is about to be minified

**Tempting:** downscaled art looks soft where it is enlarged, and
downsample-then-sharpen is standard practice — so bake a mild unsharp
into the smaller frames. **Wrong** once anything else supplies real
resolution: v2.3.1579 (#336) restored 256px `hi/` art for the portrait,
which is the only surface that MAGNIFIES traits. The 128px frames are
consumed solely by the Pixi world path, where traits are MINIFIED, and a
pre-sharpened texture carries its halos into the downscale as edge crunch
while buying no detail. Sharpening is a function of the DISPLAY size, so
it stops being valid the moment a different tier serves the magnifying
surface. Check who actually consumes the file before baking display
compensation into it. **Receipt:** v2.3.1588 — `tools/rebake_traits.py`
`--amount` defaulted back to 0, keeping only the premultiplied-alpha
correctness fix; the strength sweep is preserved in its docstring as the
evidence if the `hi/` tier is ever removed.

## 18. Assuming a new client→server message reaches the worker

**Tempting:** you add a `case 'my_request'` to the switch in
`server/src/index.js`, call `S.channel.send({ type: 'my_request', … })`
from the client, and the round trip is done — that is how every other
handler in the file looks. **Wrong:** `channelShim.send` in
`src/networking/wsClient.js` is an ALLOWLIST, not a transport. It is a
ladder of `if (msg.type === '…') { ws.send(…); return; }` passthroughs,
and anything that falls off the bottom is treated as a broadcast (or
dropped). A type with no line there never leaves the browser, and the
failure is silent in both directions: the client's send returns
normally, the worker simply never hears it, and a client-side assertion
on the local prediction passes happily. So a new client→server type
needs THREE things, not two — the server `case`, the handler, and a
passthrough line in the shim.

The tell is a headless check that reads the WORKER (`H.adminPlayer`) and
disagrees with the client's own copy of the same fact. That is also why
`H.instrumentWire` counts what the client *tried* to send: a wire count
of 1 with an unchanged server blob localises the break to the shim
immediately.

**Receipt:** v2.3.1702 — `firemaking_request` shipped with a server case,
a tested handler (`_handleFiremakingRequest`, green in
`lifeskills-economy.test.mjs` against mocked storage) and a client send,
and consumed nothing: the worker's blob still read `{ wood_oak: 2 }`
after the fire was lit. The unit suite could not see it, because the
missing piece was between the two things it mocks. Caught by
`tools/qa/mp/mp-authority.mjs`, which asks the worker.

Held by: tools/guards/action-door.test.mjs (tag 5764).

## 19. Reading "PvP is opt-in" as "PvP hits who you aimed at"

**Tempting:** the PvP path looks target-shaped from the client. You lock
one player, the swing carries an angle to that player, and the whole gate
reads as a per-target decision — so a friendly-fire report sounds like a
targeting bug, and the fix sounds like "stop targeting the friend".
**Wrong on both halves:**

1. **Melee PvP is a CONE, not a target.** `_resolvePvPAttack`
   (`server/src/combat.js`) walks EVERY player in the zone and hits each
   one inside the arc. The `payload.target` single-target hint (v2.3.1306)
   is sent by the PROJECTILE path only — melee has never carried it. So
   one deliberate lock on an enemy turns every subsequent swing into an
   area attack against everybody standing in front of you, teammates
   included.
2. **`lawless` is not a rare, marked-off mode.** Every wilderness zone in
   `server/src/data.js` carries `lawless: true` — meadow included. The
   "open PvP zone" is the whole game outside town, so any two players
   grinding together were free-fire on each other by default.

The consequence is that anything you want to be safe from PvP must be
refused in `_pvpAllowed` itself, and its ORDER is load-bearing: consent
(duel / arena / answered threat) is checked FIRST, so a deliberate duel
between two teammates still works, and only the lawless free-fire branch
below it is shielded.

Client-side gates are a picture, never a rule. `monsterCombat.js` decides
what is worth SENDING and what to paint; the worker decides what lands.
Fix both or you fix neither — gate only the client and an old build still
kills your teammate; gate only the server and the game still shows blood,
plays the hit sound and shakes the screen over a friend taking no damage.

**Receipt:** v2.3.1742 — owner: "party mode looks like it needs fixed. It
auto targeted my teammate and looked like my attacks were damaging them."
They were. `_pvpAllowed` had no party test anywhere in it, and the
optimistic hit visual had no gate at all — it painted a HIT popup, blood
and screen shake over every nearby player on every swing, in every zone,
duel or not. Pinned by `server/test/party.test.mjs` §11 and
`tools/qa/mp/mp-party.mjs` (whose control taps the SAME player after the
party breaks up, so a lock-free pass cannot be a missed click).

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 20. Fixing an invisible overlay by raising its z-index

**Tempting:** your new overlay measured onto the right control, at the
right size, at opacity 1 — and it is not on screen. Something with a
higher z-index must be on top of it, so raise yours. **Wrong:**
`.brotown-wrap` is `position:fixed`, which Chrome treats as its own
stacking context, so EVERY element inside the wrap is flattened onto one
rung of the root stack. Nothing inside can outrank anything outside it —
the dashboard band, the HUD player chip, the keyboard-hints strip — no
matter what number you write. A v2.3.1796 coach mark was still invisible
at `z-index: 99999`; the same box appended to `<body>` painted
immediately, which is the two-minute experiment that settles it.

**The fix is where the element lives, not what number it carries:**
render it as a SIBLING of the wrap (BroTown.jsx renders
`KeyboardHintsPanel`, `UpdateBanner`, `ChatPanel` and `QuestCoach`
there). Being outside then puts you ABOVE the in-wrap modals, which is
its own hazard — solve that by hit-testing what you point at
(`elementFromPoint` on the control's centre; if a scrim answers, stand
down) rather than by enumerating modal classes, which goes stale.

**Receipt:** the third sighting of the same trap — the HUD player chip
(v2.3.1235) and the keyboard hints (v2.3.1728), both documented in
game.css, each needed a NON-z-index fix (geometric clearance and a
`.bt-inspect`-keyed hide). `src/ui/mobile/QuestCoach.jsx` header;
`tools/qa/mp/mp-questcoach.mjs`.

## 21. Trusting a loose pixel-classifier over a look at the crop

**Tempting:** you cannot see your change in a screenshot, so you count
pixels instead — `r>150 && g>110 && b<130` is "brass", and 688 of them
inside the card's box says the card is painting. **Wrong:** that filter
also passes the coin counter, the brass chip borders, the level-up ring
and a good deal of town cobble. The count "confirmed" a card that a
cropped screenshot then showed was not there at all, and nearly ended
the investigation on the wrong answer. The same error is on record for
skin measurement (v2.3.1788: town cobble reads as skin, ~51,000 "skin"
pixels in an 80x90 crop, before and after identical).

**The rule:** a colour count is evidence only against a CONTROL — the
same crop with the feature off — or when the classifier is tight enough
that nothing else in frame can pass it. Otherwise crop the region and
look at it. `H.screenshotPixels` supports both; only one of them is an
argument.

**Receipt:** v2.3.1796 session log; v2.3.1788's stand-in skin work.

## 22. Transcribing an orchestral track into chiptune

**Tempting:** the owner wants NES-style music and already has seven
orchestral tracks. A bit-crush obviously won't do it (that is a damaged
recording, not chiptune), but *transcription* looks like the real answer:
pull the melody and bass out with an STFT, quantise to a grid, replay on
pulse/triangle/noise. The pipeline works, the numbers look right, and
each track compresses to under a kilobyte of note data — which also
happens to solve the 40–56 MiB resident-PCM problem in one move.
**Wrong:** it does not sound like the song. Orchestral texture is dense
polyphony; monophonic pitch tracking has to pick ONE line out of it, and
what it picks wanders between instruments even after a Viterbi path
constraint and a key snap. Owner's verdict on the result: *"It doesn't
sound anything like the original song and not very good. I'd rather find
chiptune music someone already made."*

**What was actually true along the way, and is worth keeping:** the first
render sounded like isolated notes and the fix was the ENVELOPE, not the
transcription (v2.3.1806 — held segments instead of per-step strikes;
near-silent windows 36.9% → 0%). So "it sounds wrong" and "the notes are
wrong" are separate diagnoses, and the voicing is the cheaper one to check
first. The note-data-instead-of-audio argument also still stands on its
own merits for any chiptune source, however the music is obtained.

**Receipt:** `tools/audio_to_chiptune.mjs` (kept, with this verdict in its
header); v2.3.1804 and v2.3.1806; the comparison artifact built for the
owner to judge by ear rather than by my description. If music like this is
wanted, SOURCE it — the sourcing constraint is short, looping, MONO,
because resident memory is duration × rate × channels regardless of what
is on the track.

---

## §23 — An alignment score with no control is a random number generator (v2.3.1813)

**The move that looks right:** two painted map halves need stitching, so
write a scorer that slides one over the other and picks the offset with the
lowest pixel difference. Report the winner. Build the map from it.

**Why it is wrong:** every scorer tried on this pair was junk, and each one
was *confidently* junk — it returned a specific "best" answer with a
plausible-looking margin.

1. A per-pixel overlap search returned its best at the **smallest overlap
   offered**, with the vertical offset pinned at the **edge of the search
   range**. Both are the signature of a metric that is not measuring
   alignment: fewer sampled pixels means a lower mean error, so an
   unnormalised score always prefers less overlap.
2. A structural (downsampled, cobble-vs-cliff classified) search looked much
   better — until its control was checked. Matching an image **against
   itself**, which must score 0, scored **0.29**. The control was comparing
   two different parts of the same image, so the metric was measuring
   nothing at all, and its "winner" was noise wearing a decimal point.

**What was actually true**, once controls existed to make numbers mean
something: adjacent columns *inside* one half differ by ~12/channel
(the texture's own noise floor), the best cross-piece join by ~34, and two
unrelated columns by ~65. The halves are independently generated, so their
cobble **cannot** align pixel-wise at any offset — a seam hunt was never
going to converge, and every score above was ranking noise.

**What worked:** looking at them. Rendering each half on its own answered
the ordering question in seconds (one is bounded by cliff on the left and
opens right; the other is the mirror), and it agreed with the *one*
automated result that had survived.

**The second half of the trap:** having established the textures cannot
match, the reflex fix is a wide cross-fade. That is also wrong, and
measurably so. Across a 240px fade the brightness was *flatter than the
surrounding cobble* (max column step 3.98 vs 4.81) — and it still looked
wrong, because **averaging two uncorrelated textures produces low-contrast
mush**, a blurred bar the eye finds instantly even though no edge exists.
Widening the fade widens the mush; 240 looked worse than 100, not smoother.
The fix is an **irregular hard cut** — full contrast on both sides, the
boundary wandering on a low-frequency wobble so there is no straight line to
find. After it, seam-band contrast is *statistically indistinguishable* from
the cobble beside it (4.72/1.28 vs 4.69/1.34), which is the number to aim
for: not "smoother than its surroundings" (that is blur) but "the same".

**Rules this leaves:**
- A similarity score without a control that must return a known value is not
  evidence. Include a self-match and a deliberately-wrong match, every time.
- A "best" sitting at the edge of the search range means the range is wrong
  or the metric is.
- Normalise for sample size, or the scorer just picks the smallest sample.
- When the thing being measured is visual and cheap to render, render it.
- Flat brightness across a seam does not mean an invisible seam. Contrast
  matching the neighbourhood does.

**Receipt:** `tools/maps/build-town-v17.mjs` and its header.

**Fallen into again (v2.3.2953).** The Ground Studio made every ChatGPT
ground picture repeat with the trial bake's cross-fade: the picture laid
over itself shifted half a tile, faded across the outer quarter each way.
That is three quarters of every tile averaged from two pictures, and on
the owner's own pictures it showed: every stone there see-through, the dirt
lower in contrast (10.0 against 11.2). The owner saw only that the ground
"could use further improvement". The fix was the same irregular hard cut,
along the cheapest path where the picture's two ends already look alike
(`seamless` in `public/tools/style/process.js`). The test that now guards
it checks that every pixel is a colour the picture has and that the
contrast is unchanged, not that the seam is smooth.

## §24 — Reading a timeout's constant instead of its clock (v2.3.1913)

**Tempting:** the owner reports characters idling in the world for
hours, so go looking for the AFK timeout. You find it immediately —
`IDLE_TIMEOUT_MS = 120000`, "2 minutes", right there in the GameRoom
constructor — with a sweep beside it that closes the socket, calls
`webSocketClose`, releases `playerState` and deletes the session. It is
correct, it is thorough, it has a 20-line comment explaining the four
things it fixed (v2.3.1621). The obvious readings are that the value is
too high, that the sweep needs a re-audit, or that Durable Object
hibernation is eating the tick.

**Wrong:** all three. The sweep was flawless and had never run once.
What decides whether it runs is not the constant and not the sweep — it
is the ONE line that stamps the clock, `if (msg.type !== 'pong')
session.lastRecv = Date.now()`, whose comment carefully explains why
pongs are excluded and takes for granted that everything else is a
player doing something. It isn't. The client sends a `move` at >=1 Hz
standing still (the keepalive the peer ghost-sweep depends on,
v2.3.1107) and a `track` every 2 s on a bare timer. Both are
`!== 'pong'`. An abandoned tab therefore refreshed its own AFK clock
twice a second, forever, and no amount of staring at the eviction code
would ever have shown it.

**The second half of the trap:** having fixed the clock, the sweep
starts firing — and the ghost still comes back, because `onclose`
auto-reconnects on any close code it doesn't recognise. Sweep and
reconnect then trade the same corpse every two minutes and the symptom
is unchanged. An eviction is only an eviction if the far end agrees to
stay evicted (close 4006 → banner, no reconnect).

**Rules this leaves:**
- A timeout has two halves: the deadline and the thing that resets it.
  The bug is in the reset far more often than in the deadline, and the
  reset is usually one line somewhere else with no comment on it.
- "Is this handler correct?" is the wrong question. "Has this handler
  ever run?" is the one that finds it — and it is answerable by a test
  that drives real traffic at it, which is why `test/afk.test.mjs`
  replays two minutes of genuine keepalive rather than asserting on the
  constant.
- A heartbeat is not evidence of a human. Anything sent on a timer —
  ping, pong, keepalive, telemetry — must be excluded from every
  liveness judgement by name, not by "it isn't a pong".
- Server-side liveness cannot see a thumb. A player reading a panel
  sends nothing; the page knows they are there and the worker cannot.
  Where both can act, let the page decide and keep the worker as the
  backstop for a page that is frozen, old, or lying.

**Receipt:** `server/src/index.js` `_moveActivitySig`,
`server/src/tick.js` `_tickPingAndAfk`, `test/afk.test.mjs`,
`tools/qa/mp/mp-afk.mjs`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

---

## §25 — `node --check` on a `.js` server file proves nothing (v2.3.1925)

**The trap:** you add a method to the `GameRoom` class in
`server/src/index.js`, write it in the object-literal style the mixin
modules use — trailing comma between methods — and reach for the fast
local check:

```
$ node --check server/src/index.js
$            # silence. ship it.
```

It is not valid. A class body takes no commas between members, and the
module fails to load at all. `node --check` said nothing because the
file has a `.js` extension and `server/package.json` declares no
`"type": "module"`, so **Node parsed it as a CommonJS script** — a
grammar in which the same text is legal enough to get past a syntax
check.

Reproduced deliberately:

```
$ printf 'export class A {\n  foo() { return 1; },\n  bar() {}\n}\n' > t.mjs
$ node --check t.mjs
t.mjs:2
  foo() { return 1; },
                     ^        # caught
$ cp t.mjs t.js && node --check t.js
$                             # silent
```

**This bit twice in one day** — once on `OPEN_PVP: false` written into
the class body (v2.3.1917) and once on the reveal helpers (v2.3.1925).
Both times the "check" passed and `npm test` caught it, which is the
right outcome by the slowest road available.

**The repo's own gate was never the problem.** `tools/dev/precheck.mjs`
copies every changed source to a temp **`.mjs`** before checking it,
precisely so ESM parses as ESM regardless of the nearest
`package.json` — it would have caught both. The weak step was the
*ad-hoc* command typed in between.

**Rules this leaves:**
- Never `node --check` a server file by its own path. Either run
  `node tools/dev/precheck.mjs`, or `cp` it to `.mjs` first — the same
  thing precheck does, for the same reason.
- A cheaper and stronger one-liner for a server module, because it
  proves the thing you actually care about (it loads):
  `node -e "import('./src/index.js').then(()=>console.log('OK')).catch(e=>console.log('FAIL:',e.message))"`
- Extension and `package.json` decide the GRAMMAR, not the syntax you
  wrote. A tool that reports "parses fine" has told you it parses under
  *some* grammar, and silence from a linter you pointed at the wrong
  dialect is not evidence.
- Watch for it specifically when moving code between `server/src/*.js`
  mixin modules (object literals, commas required) and the `GameRoom`
  class body in `index.js` (class members, commas forbidden). The two
  styles sit feet apart and look identical at a glance.

**Receipt:** `server/src/index.js` `_isMysteryGrade` / `_revealLadder`
/ `_revealsFor`, `tools/dev/precheck.mjs` (the temp-`.mjs` copy).

---

## A skin blob on a character sheet is NOT the body part you think it is
*(v2.3.1990, after shipping v2.3.1986 and having the owner catch it in play)*

**The trap.** Wanting to find "the arm that crosses the chest" on
`jog-east`, I isolated skin-coloured pixels, cut away everything above a
neck line (the tee's top row + 8), took connected components of what was
left, and picked the blob that sat inside the shirt's x-span. That reads
as careful. It is wrong, and the way it is wrong is silent.

**Why.** The head, the neck, the torso and both arms are ONE connected
skin region. Cutting horizontally above a neck line does not sever the
head from the body — it removes the top of the skull and leaves the JAW
still joined to the neck and the torso. On frames 9, 10 and 11 the blob
my rule selected as "the crossing arm" was therefore the jaw-and-neck
mass, and painting its top rows shirt-coloured put a white blob **on the
character's face**. Measured after the report: 7, 23 and 37 pixels of
head-connected skin painted over, worst on frame 11 across the chin.

**Why the verification missed it.** Two ways, both instructive:
- The before/after contact sheet was cropped to the torso (y 40-76) to
  make the sleeve legible. The blob landed at y 53-57 — inside the crop,
  but read as "sleeve" because that is what I was looking for.
- The in-game stride strip DID contain it, at roughly two screen pixels.
  A 37-pixel artifact on a 128-pixel frame is invisible at game size in a
  strip and obvious to a player watching one character run.

**Rules this leaves:**
- Never identify a body part by connectivity alone on a sheet where the
  skin is one region. Anchor to something that actually marks the part:
  the head sheet (`jog-<dir>-head.png`), the measured crown, or an
  explicit per-frame region — and then ASSERT the result does not
  intersect the head before writing a pixel.
- Any tool that recolours body pixels must state, as an assertion and not
  a comment, which regions it is forbidden to touch. "It looked right in
  the preview" is not that assertion.
- Verify art changes against the WHOLE figure, not a crop chosen to make
  the change legible. The crop that proves your fix is the crop that
  hides your side effect.
- An in-game screenshot at game size is necessary but not sufficient for
  a change measured in tens of pixels. Diff the sheets and report where
  the changed pixels landed relative to named regions.

**Receipt:** `public/sprites/gear/shirt/tshirt/jog-east.png` (reverted to
its pre-v2.3.1986 bytes), `tools/gear/sleeve_crossing_arm.py` (deleted).
The underlying defect it tried to fix — the tee has no sleeve on the arm
that crosses the chest, frames 8-11 — is REAL and still open; see
`tools/qa/mp/mp-shirtarm.mjs`.

---

## §26 — A histogram index is not a sheet coordinate (v2.3.1992)

*(the vanishing face tattoo, after three wrong readings and one right
measurement)*

**The report.** "The face tattoo only shows on idle and disappears
during jog but then pops up on one frame."

**The tempting readings, in the order they were tried and dropped:**
the shirt bake is painting over the face; the hair is covering it; the
face REGION collapses on run frames (it is defined as "skin above the
torso band", so a band that starts too high would eat the head). All
three are plausible and all three are wrong — the region mask, dumped
painted red over the baked sheet, is exactly the head on all 28 run
frames and a consistent size.

**The fourth reading, which was closer and still wrong:** the fit's
column-keep rule (`REGION_KEEP`, "a column counts at 15% of the peak")
collapses on a narrow profile head, because a profile's column
histogram is a spike where a front-on torso's is a plateau. That story
fits the symptom exactly. It is testable in one line, and it is false:
on the frame that fails, the kept columns are the same healthy 36-wide
run as on the frame that works.

**What it actually was.** One line, and a units error:

```js
const rowN = new Int32Array(h), colN = new Int32Array(x1 - x0);
...
if (++colN[x - x0] > peakCol) ...              // colN is indexed FROM THE FRAME
...
for (let x = 0; x < colN.length; x++) if (colN[x] >= colMin) {
  if (x < lx) lx = x + x0;                     // lx is a coordinate ON THE SHEET
  if (x + x0 > rx) rx = x + x0;
}
```

`x` counts from the frame's left edge; `lx` holds a sheet coordinate.
On **frame 0** the two spaces coincide (`x0` is 0) and the loop is
correct. On every later frame `lx` is already ~256 or more while `x` is
still counting from 0, so every kept column tests "further left than
the last" and **both ends of the extent walk to the last kept column**:
`lx 419 -> rx 419`, a one-pixel-wide box.

**Why nothing ever threw, and why it read as "sometimes".**
`gridFit` clamps the box back up (`Math.max(ART_W, ...)`), so a
1px extent still produced a valid 16px grid — rendered and looked at,
the face band on frame 1 is a narrow sliver jammed against the leading
edge of the face, half of it off the head and clipped away by the mask. Valid arithmetic on a wrong
measurement paints something plausible somewhere wrong, which is much
harder to see than a crash. And the two "works" cases in the report are
the two cases where `x0` is 0: **a standing sheet is ONE frame**, and
the frame that "pops up" is **frame 0 of the run strip**.

The same fit serves the chest tattoo, the arm tattoo and the trouser
print, and all four were broken on every jog, hit, mine and pickup
frame. Nobody had reported the other three: a print on a moving thigh
is a smaller thing to notice losing than a mark on a face.

**Rules this leaves:**
- A per-frame histogram and a per-sheet coordinate must never meet in a
  comparison. Walk the histogram entirely in its own space and convert
  ONCE at the end — which is also the shape that makes the mistake
  impossible to write, rather than merely absent today.
- "It works on the first frame / the first item / the first tab" is not
  a hint about timing. It is very often a hint that an offset is zero
  there, and that the code has two coordinate spaces in it.
- A clamp downstream of a measurement (`Math.max(MIN, measured)`) turns
  a degenerate measurement into a plausible output. Any such clamp is a
  place where a bug will be silent, so the assertion belongs UPSTREAM
  of it, on the measurement.
- Do not gate a geometric fit on the box's SIZE — a chest legitimately
  narrows to 39% of its widest mid-stride. Gate it on MASS: what share
  of the region's own pixels does the fitted box span? Measured on the
  shipped art that is 0.003-0.006 when broken and 0.82-1.00 when right,
  and there is nothing to tune between those two numbers.
- A theory that explains the symptom perfectly is worth exactly one
  measurement, and the measurement is cheaper than the theory.

**Receipt:** `src/rendering/playerDecal.js` `stampRegion` (the column
extent), `tools/qa/mp/mp-facetat.mjs` (the mass gate, on all four
regions across every sheet the game bakes).

---

## §27 — A run clipped by the scan window is not a sliver (v2.3.1995)

Owner, on the character preview: *"The shirt neckline south view has too
large of a black outline. Northeast there's a big black outline where
the shirt meets the waistline. Minor but Southwest his shoulders have a
pretty big black outline too."*

All three were manufactured by our own tool, and the tempting reading —
"the artist drew a heavy keyline" — is wrong. `seal-shirt-edges.mjs`
(v2.3.1873) fills gaps of bare skin showing through the tee's edges. Its
one safety rule is a SIZE test: a gap at most 2px wide is a sliver and
gets filled; anything wider is art the artist meant (the neck, the
forearms, the bare belly, the cut-out crossing arm) and is left alone.
That rule is sound. What broke it is that the tool **measured the gaps
inside the shirt's own bounding box.**

A garment OPENING is body that runs *out* of that box. The neck hole
continues up into the head; the belly continues down into the trousers;
the shoulder line continues out past the sleeve. Clipping the scan at
the box turned each of those long runs into a 1-2px stub, the stub
passed the sliver test, and the pixel it copied its colour from — at an
opening — is the tee's own black keyline. So it filled them BLACK.
Measured: **4176 of the 6267 pixels that pass wrote were near-black**
(59-86% per sheet), and on `stand-south` it closed the top two rows of
an 8px-wide neck hole outright.

The fix is one line of intent: **measure the run across the whole frame,
write only inside the bounding box.** A real sliver is bounded within
MAXW px however far the window reaches, so it still measures short. An
opening measures its true length and is refused.

**Rules this leaves:**
- A threshold is only as honest as the window the measurement was taken
  in. If a scan is clipped by a region, every length it reports is a
  LOWER BOUND — and a rule of the form "short means X" will fire on
  anything the clip truncated. Measure in the largest space available
  and restrict the WRITE, not the measurement.
- When a tool fills from a neighbouring pixel, ask what that neighbour
  is at the boundary the rule is most likely to misfire on. Here the
  donor at every opening was the keyline, so the failure mode was not
  "a few stray pixels" but "a black bar", which is why it was visible
  from across the room and still survived three sessions.
- A one-pass art tool that reads its own output is a footgun with a
  comment taped to it. v2.3.1873 had to warn in capitals never to run
  it twice. The tool now reads its source from a pinned git rev, so
  running it ten times produces the same ten files — the warning became
  unnecessary rather than louder.
- Prefer a fix that can only REMOVE. The new art is a strict subset of
  the old (measured: **0 adds, 2583 drops** across ten sheets), so it is
  structurally incapable of putting a pixel somewhere new. That is the
  property v2.3.1986 lacked when it painted the character's face, and
  it is worth choosing the shape of a fix to get it.
- A stale cache-bust hides a whole class of art bug. `characterPortrait`
  requested the tee at a hardcoded `?v=2.3.760`, so every re-bake since
  — including the one that CAUSED this report — could serve a cached
  older sheet to the preview. If art changes and one surface disagrees
  with another, check the version strings before the pixels.

**Receipt:** `tools/gear/seal-shirt-edges.mjs` (the whole-frame scan and
the pinned source rev), `tools/qa/mp/mp-shirtkeyline.mjs` (per-column
outline widths and a near-black budget per sheet),
`src/rendering/characterPortrait.js` (`SHIRT_ART_VER`).

Held by: tools/guards/traps-art-on-disk.test.mjs (tag 5326).

---

## §28 — A test that reports "not found" is worse than no test (v2.3.2000)

Found by sweeping ~59 scenarios in one night: **three were dead.** Not
failing — *dead*. They ran, they reported, and what they reported was
that they could not find the thing they were written to measure. From
the outside that looks identical to coverage.

The three:

| scenario | asserts | what happened |
|---|---|---|
| `layer` | quest turn-in is legible (owner: "all faded like you can barely see it") | v2.3.1827 split the turn-in into two screens; the strings it matched — "Redeem Reward", "Choose a skill to train" — exist nowhere in the codebase now |
| `hudface` | the HUD portrait matches the character | the owner deliberately REMOVED that portrait at v2.3.1848-1850 ("the band is a summary, not a head") |
| `statpeek` | what a stat point buys | the Build section still exists; the scenario cannot open it |

**Why none of them was noticed.** CI's `playable` job runs `questline`
and nothing else (owner directive, 2026-07-16 — no live players, CI
speed wins). The other ~133 scenarios run only when somebody types
their name. So a scenario can rot for months and the only signal is
that nobody has looked.

**The mechanism is almost always the same: selecting UI by LABEL.**
Labels are owner-facing copy and change constantly; a rename turns
every `:has-text("...")` and every `/Redeem Reward/` into a silent
miss. The codebase already knew this and said so — QuestOfferPanel.jsx
keeps `bt-quest-turnin` on the confirm button explicitly *"because that
class is what the QA harnesses click by: renaming the LABEL in
v2.3.1764 broke three scenarios at once, each swallowing the miss with
.catch()"*. `layer` was one of the three that never got the memo.

**Rules this leaves:**
- Select by a STABLE CLASS or a data attribute, never by label text.
  If a control has no stable hook, add one — that is cheaper than the
  test quietly dying.
- A "cannot find it" result must fail LOUDLY and distinctly from "found
  it and it is wrong". Guard assertions that name the thing they could
  not find (`{err: 'no claim panel', buttons: [...]}`) turn a mystery
  into a diagnosis.
- **Prove a new scenario is non-vacuous.** Run it against the broken
  state and require it to FAIL there, on the specific cases reported.
  v2.3.1993's hair scenario did this properly (fails on exactly the
  four reported hat/facings against the old masks); it is the only
  thing that separates a real test from one that passes because it
  measured nothing.
- Assert the PRECONDITIONS a measurement depends on, not just the
  measurement. v2.3.2001's camera-framing assertions exist because a
  pinning assumption stopped holding and the scenario went on
  confidently reporting nonsense (a mask untouched in months read as
  "45% bare scalp").
- **Sweep periodically.** These three cost one night of wall-clock to
  find and would not have surfaced any other way. Yield is not uniform:
  all three were UI-surface scenarios reaching into the DOM. The
  multiplayer and economy scenarios (117 assertions across trade,
  party, social, friends, chat, clan, market, arena) were perfect,
  because they assert against game state and the wire, which a UI
  redesign cannot silently blind.
- Distinguish dead from FLAKY before acting, and the suite is MORE
  load-sensitive than it looks. Four separate scares traced to batch
  size alone, every one of them passing in isolation:

  | scenario | in a batch | alone |
  |---|---|---|
  | `peershield` | 3 fail (batch of 14) | 9/9 |
  | `freshquest` | TypeError (batch of 13) | pass |
  | `zonechurn` | frame cost 94 -> 136 | pass |
  | `questkill` | died mid-quest, 3 of 4 kills (batch of 8) | 11/11 |

  `questkill` is the one to remember, because it does not read like
  flake — it reads like a BALANCE bug ("the character survived the
  errand: died true"). A saturated machine starves the combat loop, so
  the player takes hits without landing them and dies doing the first
  kill quest. Anything measuring TIME (frame cost), a RACE (a boot
  route, a relay) or a FIGHT is suspect in a large batch. One isolated
  re-run costs a minute and separates them; keep combat and multi-client
  scenarios in batches of ~4.

**Receipt:** `tools/qa/mp/mp-layer.mjs` (rewritten to select by class),
`tools/qa/mp/mp-hairmask.mjs` (asserts its own framing),
`tools/qa/mp/run.mjs` (warns when dist/ is stale — a different way to
measure the wrong thing confidently).

---

## §29 — A scenario that selects UI by its LABEL is a test with an expiry date (v2.3.2013)

§28 recorded three dead tests found in one sweep. Chasing the rest
turned up the mechanism they share, and it is narrow enough to state as
a rule: **every one of them reached for a string the owner is entitled
to change.**

Four scenarios, four renames, none of which was a mistake by the person
who made it:

| scenario | what it selected | what changed | cost |
|---|---|---|---|
| `layer` | `/Redeem Reward\|Choose a skill to train/` | v2.3.1827 split the turn-in into two screens | 4 assertions, silent for months |
| `zonefx` | `clickText(A, 'Accept')` | same v2.3.1827 split — Accept moved to screen two | 4 assertions, **and it invented two bugs** |
| `townlock` | `clickText(P, 'Accept')` | latent: same flow, different door | would have broken next |
| `statpeek` | `[role="button"][title="Build"]` | v2.3.1849 renamed the tab to "Points" | 5 assertions |

**The worst outcome is not the silence.** `zonefx` arms its tester by
accepting a quest, because the town gate refuses an unarmed character.
The accept matched nothing and was wrapped in `.catch(() => {})`, so the
run continued with an unarmed player who never left town — and then four
assertions reported that "an emote from another zone appears over your
map" and "a chat bubble from another zone is drawn over your ground".
Both players were in the SAME zone. The renderer was correct. A test
that cannot reach its own precondition does not go quiet; it starts
describing a world that does not exist, in the confident language of a
bug report.

**Rules this leaves:**
- Select by a STABLE HOOK — a class or a `data-` attribute carrying an
  ID, never `title`, `aria-label`, or button text. Where none exists,
  ADD one: `bt-quest-turnin` exists on the claim button for exactly this
  reason, and v2.3.2013 added `data-section` to the hero tabs after
  `title="Build"` became `title="Points"`.
- An ID and a LABEL are different things and the label is display copy.
  `SECTION_LABEL` in HeroExpanded.jsx says so in its own comment — "the
  label is a display concern and lives in a display table" — and the
  test was reaching for the display concern.
- **Never `.catch(() => {})` a setup step.** A guard that cannot fail is
  not a guard. Two of the four swallowed their miss, and those two are
  the ones that produced false accusations rather than plain failures.
  If a step is genuinely optional, assert which branch you took.
- A GUARD failing invalidates everything after it. When triaging, read
  the failures in order and stop at the first guard: the four scary
  zonefx failures were downstream of two boring ones.
- Fix the flow in the HARNESS, not in each scenario. `acceptQuestFromGiver`
  exists because this flow's labels have now moved twice and broken five
  scenarios between them.
- ...but scope the helper to the path it actually drives. Applying
  `acceptQuestFromGiver` to `townlock` — which accepts from the QUESTS
  DASH, a different door with no dialogue — took it from 27/27 to 22/27.
  Check its prior state before "fixing" a test: a failing test is not
  proof it was already failing.

**Receipt:** `tools/qa/mp/harness.mjs` (`acceptQuestFromGiver`, and why
it throws), `tools/qa/mp/mp-statpeek.mjs` + `HeroExpanded.jsx`
(`data-section`), `tools/qa/mp/mp-layer.mjs`, `tools/qa/mp/mp-zonefx.mjs`.

Held by: tools/guards/traps-test-tools.test.mjs (tag 5323).

## §30 — A generated sleeve for the bare trailing arm looks worse than the bare arm (v2.3.2016; CLOSED v2.3.2066)

**The plausible-but-wrong move:** the owner has reported the bare arm on
jog-east three times, `mp-shirtarm.mjs` diagnoses it correctly (frames 0-6,
the TRAILING arm, and the fix has to ADD art because most of the bare arm
lies outside the shirt's own bounding box), and the obvious next step is to
generate the sleeve — grow a cap from the shirt's shoulder along the arm,
fill it, hem it in black. It is easy to build in an hour and it passes
every safety test this repo knows how to write.

**Why it fails, and it is not a safety failure.** It was built at depth 4
and depth 5, with preserved ink both at every dark body pixel and limited to
the true outer silhouette. All three satisfy the two invariants v2.3.1986
lacked — never write above the shirt's top row, never write on a column with
body pixels above that row — and satisfy them by construction, so nothing
goes near the face this time. It also leaves the body's own black keyline
alone, so the arm keeps its outline. It is simply BAD ART: a ragged spiky
left edge on the shirt with detached white pips out on the arm's antialiased
fringe.

The geometry is the lesson. A sleeve on an arm swung back-and-down is a band
running PERPENDICULAR TO THE ARM'S AXIS. Every cheap rule available — dilate
the shirt sideways, grow a geodesic cap from the shoulder — produces a band
that is roughly vertical instead. On the frames where the arm is near
vertical the same rule looks fine, which is exactly the trap: tune on those
frames and the rule flatters itself, then falls apart on the frames that
actually needed it.

**What this leaves.** Closing this needs the arm's AXIS, not just its
silhouette — or seven hand-drawn frames on one facing, which is probably the
cheaper honest answer. Until one of those happens the bare arm STAYS (it did, until v2.3.2066 —
see below). It is
at least a coherent silhouette; the generated sleeve is not. Shipping a
worse-looking fix to close a cosmetic report is a net loss, and this
subsystem has already had one fix reverted in play (v2.3.1986's shirt blob
on the character's face).

**CLOSED in v2.3.2066, by taking the two conditions above literally.**
`tools/gear/draw-trailing-sleeve.mjs` cuts the sleeve along the LIMB'S OWN
PRINCIPAL AXIS rather than along the shirt's edge, so the hem runs
perpendicular to the arm the way the paragraph above demands; and every written
pixel takes THE BODY'S OWN ALPHA, which is what kills the pips — a sleeve pixel
at the body's coverage composites to exactly the body's coverage in a different
colour, so the figure's silhouette does not change and the antialiased fringe
stays a fringe instead of becoming hard dots and holes. Bare shoulder over one
jog-east cycle: 176 px to 19. Rendered at 20x on all 14 frames before shipping,
which is what the note above was really asking for.

Two things it left that are worth keeping:
- The sleeve's own attempt at a FRAME GATE was wrong and the measurement killed
  it. The first run of the tool painted a white slab across the middle of the
  forearm on frames 11-13, and the obvious reading — "those frames are
  different, gate them out" — does not survive the numbers: every shape
  statistic tried separates frames 1 and 13 by less than it separates frame 1
  from frame 2. The real fault was the ANCHOR. On those frames the trailing arm
  hangs parallel to the shirt's back edge and touches it for its whole length,
  so the seam is the entire arm and its centroid is halfway down the limb.
  Anchoring on the seam's TOP rows fixed all three with no frame list at all.
- The number is only "bare shoulder" ON A PROFILE. Run over the other jog
  facings it reports northeast 100 and southwest 130, and southwest rendered at
  14x is FINE — on a three-quarter view the window also catches the raised
  fist, which a tee is supposed to leave bare. `mp-shirtarm` prints those as an
  audit and gates on none of them.

**Receipt:** `tools/gear/draw-trailing-sleeve.mjs` header;
`tools/qa/mp/mp-shirtarm.mjs` header, section "v2.3.2066: CLOSED, AND NOW
MEASURED RATHER THAN PHOTOGRAPHED".

## §31 — `continue-on-error` turns a FAILED CI step green in the Actions UI (v2.3.2067)

Handoff backlog item F says to promote the report-only CI trio "once a step
holds green for ~10 consecutive CI runs" and to "check the Actions history per
harness". Both halves of that instruction are traps, and the first one is the
dangerous one, because following it produces a confident wrong answer rather
than no answer.

**A `continue-on-error: true` step that fails reports `conclusion: success`.**
Not "failure, ignored" — success, in the web UI and in the REST/MCP job data.
The most recent completed dispatch of the `smoke` job at the time of writing
(run 1435 cancelled, run 1431 on 2026-08-26) shows every step green,
including all three report-only steps. Its LOG says:

```
FAIL  A reached worldview  {"x":784,"y":1424,"zone":"town","hp":118}
...
6 GEAR-SMOKE CHECK(S) FAILED
```

Two of the three had never passed a single assertion of their own subject
matter, and the history said ten-for-ten. Anyone counting green ticks would
have promoted a check that cannot pass — and a BLOCKING step that always
fails also SKIPS the steps after it, so promoting the middle one of three
would have silently removed the third from the run.

**The rule:** the pass/fail state of a report-only step lives ONLY in its
output. Read the log (or the uploaded `qa-*.json` artifacts), or run the
harness locally against a real worker — `cd server && npx wrangler dev --port
8787 --local --local-upstream 127.0.0.1:8787` (§181), `npm run build`, `npx vite preview --port 4173`, then
`QA_WS_URL=ws://127.0.0.1:8787 node tools/qa/<harness>.mjs`. All three of the
trio reproduce their CI result locally, line for line.

**Second half of the trap:** the `smoke` job left the PR path in v2.3.1333 and
has been dispatched 7 times in total. "10 consecutive CI runs" is not a bar
these checks can clear at that rate; whoever promotes one is making a
judgement on locally gathered evidence, and should write down which.

**Receipt:** handoff item F (rewritten v2.3.2067) and the report-only block in
`.github/workflows/client-ci.yml`.

## §32 — `S._serverMonsters` is FALSE in town, so a send gated on it never happens there (v2.3.2077)

`S._serverMonsters` reads like "am I in multiplayer" and is not. It means
**this zone has server-managed monsters**, and `wsClient.js` sets it false
whenever the zone's monster list comes back empty — its own comment spells out
which zones those are: *"Empty list means the server has no monsters for this
zone (town, or a dungeon the server doesn't model)"*.

So `if (S._serverMonsters && S.channel) channel.send(...)` is a send that
**cannot happen in town** — and town is where the shops, the forge, the
woodworker, the campfire and the vendor all are.

**The failure is silent in both directions**, exactly as TRAPS §18 describes
for the shim allowlist. The client predicts locally, decrements the bag, writes
`localStorage`, and the screen looks correct. The worker — which owns
inventory, coins and HP — never hears, and reconciles the whole thing away on
the next `player_state`. Nothing throws, and any assertion written against
client state passes throughout.

**It has shipped four times:**

| version | message | what was actually broken |
|---|---|---|
| v2.3.1702 | `ability_use` | specials did nothing server-side |
| v2.3.2063 | `shop_purchase` | no purchase in the game's history had reached the worker — the vendor stands in town |
| v2.3.2077 | `eat_request` ×3, `cook_recipe` ×2 | eating and cooking in town did not stick |
| v2.3.2077 | `forge_weapon` ×2 | **forging had never reached the worker at all** — blacksmith and woodworker are both town buildings |

**The rule:** the precondition for a client→server send is "am I connected",
which is `S.channel`. The one legitimate use of the flag is a message that is
*about* a server monster — you cannot damage one in a zone that has none — and
`monster_damage` is allowlisted by name.

**Do not trust a reading of this gate that assumes the message is sent.**
Handoff item N called it "symmetry polish, not a hole" on the grounds that
"the local heal is prediction, the echo is the tiebreaker". Sound reasoning,
wrong premise: there is no echo when nothing is sent.

**Mechanised.** `tools/dev/precheck.mjs` §8b (`town-gate`) FAILs on any
client→server send gated on `_serverMonsters` outside the allowlist. It scans a
seven-line window after each `.send(`, because two of the game's sends put the
type several lines below the call and a single-line regex skips them.

**Receipt:** `tools/dev/precheck.mjs` §8b; the note at the eatBus handler in
`src/ui/BroTown.jsx`; `tools/qa/mp/mp-townmeal.mjs`, which asserts on the
WORKER'S blob through the admin API rather than on client state — a test that
checked the client would have passed throughout the bug.

---

Held by: tools/guards/traps-wire.test.mjs (tag 5762).

## §33 — A test that reads a field the game does not have asserts nothing (v2.3.2078)

**The move that looks right:** write the state read the way you remember the
field being called — `S.lockedMonster`, `S.playerCount`, `S._dead`,
`S.nodes` — inside `page.evaluate`, wrap it in `|| null`, and read the number
back out.

**Why it is wrong:** `page.evaluate` runs in the browser. A property that
does not exist is `undefined`, not an error, and every idiom the suite uses
to be defensive turns that `undefined` into a pass:

| written as | with the field missing | what the assertion then means |
|---|---|---|
| `S.playerCount \|\| null` then `count == null \|\| count >= 2` | `null` | passes with the room reporting an empty world |
| `S._dead` reported as `dead: !!S._dead` | `false` | a corpse is described as alive in the payload that exists to explain a refusal |
| `S.lockedMonster = null` | writes a new property | the lock the next line depends on is never cleared |
| `Object.values(S.nodes \|\| S.zoneNodes \|\| {})` | `[]` | "the zone has resource nodes" fails forever, for a reason no payload names |
| `window.__btGear.setEquip(...)` inside `try {}` | TypeError, swallowed | the scenario about a character wearing a tee never puts one on |

The audit that found these compared every `S.<field>` read in
`tools/qa/mp/*.mjs` against every field `src/` ever touches. Eight scenarios
were clearing `lockedMonster`; `grep -rn lockedMonster src/` returns 0 and
`lockedTarget` returns 48.

**What to do instead:** the field name is not a memory, it is a lookup.
Before writing a state read, `grep` it in `src/`. If nothing writes it, it
does not exist — find the one that does.

**Mechanised, partly:** precheck §8c (`qa-handles`) FAILs on any
`window.__X` a scenario reads that neither the shipped client (`src/`,
`public/`) nor that same scenario defines. Self-assigned scratch pins
(`__pin`, `__fa`, `__qRaf`) are exempt because they are assigned in the file
that reads them, and comments are stripped first so a note recording a
retired handle does not re-flag the fix that removed it. The `S.<field>`
half is NOT mechanised — the state object is built at runtime and half the
short names (`S.c`, `S.w`, `S.page`) are shadowed locals in the harness, so
a static rule there is mostly noise. That half is still a `grep` you owe.

**Related:** §18 (a client→server message with no shim passthrough never
reaches the worker — the same "looks fine, does nothing" shape),
§28 (a test that reports "not found" is worse than no test),
§29 (selecting UI by its label is a test with an expiry date).

---

## §34 — Moving the scenery invalidates every colour probe near it (v2.3.2078)

**The move that looks right:** measure a character's tattoo by counting
coloured pixels in a box around them, anchored on the player's world
position and the camera rather than a guessed fraction of the screen. That
much is correct, and TRAPS §21 already requires the CONTROL frame that goes
with it.

**Why it broke anyway:** the box was about twice the figure, and what filled
the rest was the town. v2.3.2069 moved the fountain into the plaza, the
plaza is where the spawn is, and three scenarios each carrying their own
copy of an `88 x 104` crop suddenly had running water in frame. The control
— a character with no drawings on him at all — read **4455 blue** and
**205 pink** pixels, and ten assertions failed naming shirt prints and face
tattoos that had nothing to do with it.

Two separate faults, and both matter:

1. **The box was too generous.** A crop derived from the player's position
   is only as honest as its size. `H.figureBox` is the one copy now, cut to
   numbers measured off a real control render and anchored on
   `window.__btPlayerDrawn` so the mining lift and the build scale are
   included rather than approximated.

2. **The classifier was too loose, in two of the three files.**
   `b > g + 24 && r > 110` accepts a lit blue like `(150,160,200)`.
   mp-facingside had already learned this in v2.3.2043 and added `r >= b`;
   mp-cosmpose and mp-skinworld had not, and mp-skinworld's comment still
   claimed "every OTHER thing on screen has more green in it than blue",
   which the fountain made false. That one comparison takes the water from
   205 matches to 0.

**What to do instead:** when you move a prop, grep the QA suite for anything
that counts pixels near where it landed. And when a control frame goes from
0 to non-zero without the art changing, believe the control — it is doing
exactly the job §21 gave it, and the failing assertions downstream are
collateral, not the finding.

`H.TOWN_CLEAN_SPOT` is a patch of town measured walkable, 110px clear of all
twelve props, and zero pixels matching any of the four probe colours; reach
it with `H.hopTo`, never a teleport (v2.3.1706: movement.js refuses the jump
and, once refused, stays refused).

**Related:** §21 (a colour count is evidence only against a control),
§30 (a measure that clips the thing it measures).

---

## §35 — A test that COPIES a value out of the game stops testing the game (v2.3.2078)

**The move that looks right:** you need the forge's position, or the shirt
sheet's cache-bust, or a lane to walk down, or a flag saying whether the town
draws props. All four are right there in `src/`. Copy the number into the
scenario with a comment saying where it came from.

**Why it is wrong:** the copy has no link back. Everything below was correct
when written and silently wrong later, and none of them announced it:

| the copy | what changed | what the test then reported |
|---|---|---|
| `const FORGE = { x: 1480, y: 545 }` | the forge moved to (480,900) and grew ~3× | a smith standing at his forge, 960px from it, FAIL |
| `const BLACKSMITH = { x: 1400, y: 640 }` | same town re-fuse | never fired — the file was skipping itself |
| `gearVer: '2.3.2066'` hand-copied | any re-bake | the sheet still fetched (the `?v=` is only a cache-bust on a static file), so the test kept measuring art while claiming to prove the bust shipped |
| the sprint lane `(1000, 1600)` | v2.3.2073 made props solid | passed with COLLISION OFF — isSolid's never-trap hatch lets a player in a solid cell move, and the lane's start is grid-unwalkable |
| the walk lane, east from spawn | same | 129px on one sample and 0 on the next: the player was standing against a bench |
| `if (!TOWN_PROPS_ENABLED) skip` | v2.3.2061 made the flag mean "the v16 set only" | the whole scenario reported "switched off by directive — skipped" while twelve props were on screen and two other files were measuring them |

The last one is the worst of the six, because a skip is not a failure. It had
been dark for weeks and the sweep's summary counted it as a green line.

**What to do instead:** ask the game. Every one of those values has a live
handle — `window.__btWorldProps()`, `__btGearVersion()`, `__btNpcSprites()`,
`propsForZone('town')` — and where a scenario needs geometry it does not
have a handle for, add the probe rather than the constant. Where a lane is
genuinely a choice, `node tools/dev/town-lanes.mjs` re-derives it from the
walk grid and the placed footprints, and `node tools/dev/town-lanes.mjs X Y`
answers whether one spot is clear.

**And measure against the SHAPE, not the centre.** A distance to a
building's centre is meaningless once the building is 470px wide: the centre
is 235px from its own doorway, so the check either fails someone at the door
or gets loosened until it passes someone across the plaza. Distance to the
footprint box is what "standing at it" means.

**A skip must name a condition that is still real.** Gate a skip on the thing
the file is about — "are there props drawn" — not on a flag that happens to
correlate with it today. And keep the two apart: "off by directive" and
"stopped working" look identical from outside, which is the whole reason
v2.3.1813 chose the flag in the first place; the answer is to require BOTH
(the directive AND an empty list), not to pick one.

**Related:** §29 (selecting UI by its label), §33 (reading a field the game
does not have), §34 (moving the scenery under a colour probe).

---

## §36 — A spawn point has three constraints, and fixing one breaks another (v2.3.2078)

**The move that looks right:** TOWN_SPAWN is inside the fountain's collision
cell, so move it somewhere clear. Check the prop footprints, confirm the new
spot is walkable, done.

**Why it is wrong:** "clear" is three separate questions, and this version
got each one wrong in turn while satisfying the previous ones.

| attempt | clear of props? | can you walk out? | clear of the townsfolk? | what shipped |
|---|---|---|---|---|
| (815, 1010) | **no** — shares a 16px cell with the fountain | yes, by accident | yes | collision OFF for every player (the never-trap hatch), so you walked through everything |
| (815, 975) | yes | **no** — 23px of corridor, then the basin | yes | boxed in against the fountain |
| (815, 1140) | yes | yes | **no** — 99px from Diego | the shop drawer open on arrival, covering three of the inspect card's four actions |
| (910, 1130) | yes | yes | yes — 170px | — |

The three are genuinely independent:

1. **Props.** The grid is stamped in 16px cells with `floor()` on both ends,
   so a footprint that starts 2px into a cell blocks the whole cell. The
   fountain's box starts at y 1018 and that is enough to poison y 1010.
   And being *in* a blocked cell does not stop you — the never-trap hatch
   lets you out, and takes the whole town's collision with it while you are
   standing there.
2. **A route.** Clear to stand on is not the same as clear to leave. North of
   the basin the plaza is a 33px corridor for a 24px body.
3. **The townsfolk.** Within `NPC_PROX_OPEN` (90px) a shopkeeper's drawer
   opens by itself, and it stays open until `NPC_PROX_CLEAR` (125px). The
   drawer is `position: fixed` at the bottom of the screen, where the inspect
   card's pinned action row also lives, so a spawn inside that ring hands
   every new player a card whose Trade, Duel and Add Friend cannot be
   pressed.

**What to do instead:** check all three, by walking. `node
tools/dev/town-lanes.mjs X Y` answers the first; mp-townexit walks the other
two and asserts the NPC gap (>125px) and that no shop drawer is up on
arrival. A spawn is not a coordinate, it is the first ten seconds of the
game.

**And the third one is a live bug in its own right,** not only a spawn
constraint: walking up to the shop and then tapping a player hits it too.
Fixed by closing the drawer when the inspect card opens — one panel at a
time, which is the rule the proximity gate already applies in the other
direction.

**Related:** §20 (a fixed wrap is its own stacking context — a control the
dashboard paints over), §34 (moving the scenery under a probe), §35 (copying
a value out of the game).

---

## §37 — Measuring a drawing against the box that defines it tests the arithmetic, not the art (v2.3.2082)

**The move that looks right.** The owner asks whether tattoos land in the
same place through an animation. The bake already publishes, per frame, the
region box it measured and the grid it fitted into that box
(`window.__btGridProbe` → `__btGridsByTag['<pose>-<dir>']`, from
`stampRegion` in `src/rendering/playerDecal.js`). So: express the grid's
origin as a fraction of the region box, take the spread across the frames of
a sheet, and gate on it. Every number is real, every number comes from the
running game, and the check passes on a sheet whose tattoo crawls all over
the chest.

**Why it cannot fail.** `gridFit` *centres* the grid on the box it was
handed:

```js
const dw = Math.max(ART_W, Math.round(bw * box.fillW));
const ox = Math.round((lx + rx + 1) / 2 - dw / 2);
const oy = Math.round(ty + bh * box.cy - dh / 2);
```

so `(ox - lx) / bw` is `(1 - fillW) / 2` on every frame of every sheet, for
every drawing, forever. The metric is a restatement of two lines of
arithmetic. A region box that has wandered off the chest and onto the armpit
carries its perfectly-centred grid along with it and reports no drift at all.

**The rule.** A placement is only measurable against something that did not
help place it. Two things placed the ink — the region mask and `gridFit` —
so the reference has to be a third: the FIGURE. `stampRegion` reports each
frame's own opaque extent under the probe (`fx0, fx1, fy0, fy1`), and
`mp-inkplace` measures the ink's centre as a fraction of *that*, which is
what a player is actually looking at.

**The same trap, elsewhere in this repo.** §35 is its sibling — a test that
copies a value out of the game and compares it to itself. This one does not
copy anything; it derives both sides of the comparison from the same
function. Ask of any placement check: *what would have to be broken for this
number to move?* If the answer is "nothing that could plausibly break", the
reference is wrong, not the threshold.

**A corollary worth keeping.** The reference does not have to be perfect to
be valid, only independent. The figure box wobbles too — arms swing out
through a stride and widen it — so a correctly-placed tattoo still moves a
few percent, and the gate sits above that wobble rather than at zero. An
imperfect independent reference beats a perfect dependent one.

**Related:** §33 (a test that reads a field the game does not have), §35 (a
test that copies a value out of the game), §34 (moving the scenery under a
colour probe).

---

## §38 — A sub-test that injects over the previous one's live state blames the wrong feature (v2.3.2083)

**The symptom, and how convincing it was.** `mp-cosmpose` works the player on
an ore vein and then on a fishing spot, by the same recipe: put the tool in
the bag, inject a node under the player's feet, set `S._tapNode`, press the
prompt. The ore vein worked every time. The fishing spot never did. The
scenario wrote the conclusion into its own source — *"an injected fishSpot
does not become workable the way an ore vein does — the recipe is identical
and the rod is in the bag, so something else about fishing refuses it"* — and
downgraded the assertion to a `skip`. That reasoning is airtight and the
conclusion is wrong.

**What was actually happening.** `BroTown.jsx`'s node-proximity block ends:

```js
S._nearNode = _tapN;
/* v2.3.1432 (owner: "the contextual menu for cooking didn't go away") */
if (S._extraction) S._nearNode = null;
```

A live harvest attempt suppresses the interact prompt **on purpose** — you are
already doing the thing it offers. The ore sub-test soaks for six seconds with
an extraction running, and the fishing spot was injected immediately after it.
`_nearNode` was nulled by the *mining* attempt that had not finished. Nothing
about fishing refused anything: ore passed because it ran first and fish
failed because it ran second. **Swapping the two would have swapped the
result** — which is the check that would have caught this in one run.

**The rule.** Two sub-tests that write the same game state are one test unless
the first is torn down and the teardown is *confirmed*. Injecting into a live
state machine does not overwrite it; it queues behind it. Cancel, then read
back that the cancel took, then inject.

**And make the diagnostic name the state, not the feature.** The old failure
message read `hasGatherTool or nodeReachDist refused it` — it named the two
gates the author had in mind and never mentioned `S._extraction`, so every run
pointed at gathering. A `why` that can only accuse the suspects you already
thought of will keep accusing them. The replacement reports which of
`_extraction` / `gatherNodes` / `_tapNode` actually differs, so the state says
what happened instead of the author's prior.

**Related:** §33 (a test that reads a field the game does not have), §37
(measuring a drawing against the box that defines it).

---

## §39 — "Element is visible, enabled and stable" is what a COVERED button looks like (v2.3.2085)

**The message that means the opposite of what it says.** A Playwright click
on a control something else is sitting on top of reports this and then times
out:

```
locator resolved to <button class="bt-inspect-tp">Trade</button>
attempting click action
  2 x waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
Timeout 30000ms exceeded
```

Every line is true. The button *is* visible, enabled and stable — it is
simply not what the pointer would land on. Read as written it says "the
button is fine and the click did nothing", which sends you to the handler,
the event wiring, the disabled state: everywhere except the one place the
answer is. mp-trade sat on this for weeks.

**The browser will name the culprit for the asking.**
`document.elementFromPoint` at the control's own centre. `H.clickText` does
it now (v2.3.2084) and answered mp-trade in a single run. Three things had to
be right before it said anything useful, and each wrong version *looked* like
it worked:

1. **Sample BEFORE the click.** In the catch block you are thirty seconds
   late; the panel has moved on and `boundingBox()` answers null.
2. **Put it FIRST in the message.** The runner truncates a failure at a couple
   of hundred characters and Playwright's own call log is longer than that, so
   an appended line is cut off before anyone reads it.
3. **Say whether it is an ANCESTOR.** An element that *contains* the button is
   not covering it — the click lands and bubbles. Naming which of the two it
   is saves the reader the wrong half of the search.

**And the fix is usually not a z-index.** The inspect card claims z 99800
against the chat feed's 25 and loses anyway, because the feed's shell is
styled `left: 8px` and *renders at x=295*: its `position: fixed` is captured
by a transformed ancestor, which also scopes its z-index inside that
ancestor's stacking context (§20). When two elements are in different
stacking contexts, no number either side picks decides the argument. What
decides it is one of them declining the tap.

**The general shape, which this repo has now hit three times.** A control the
player must press, with something invisible over it: the dashboard over the
tutorial banner (v2.3.1205), the shop drawer over the inspect card's actions
(v2.3.2078), the chat log over Trade (v2.3.2085). All three were reported as
"the button does nothing". When a button does nothing, ask what is on top of
it *before* you read its handler.

**Related:** §20 (a fixed wrap is its own stacking context), §38 (a
diagnostic that can only accuse the suspects you thought of).

## §40 — A screenshot is not in CSS pixels, so a rect offset samples the wrong place (v2.3.2090)

**The move that looks right.** You want to prove a control is actually
visible rather than merely styled visible, so you read its box from the
page, screenshot a strip across it, and sample a pixel "6px inside the left
edge":

```js
const r = await rect('.bt-cc-defcolor');           // CSS pixels
const px = await H.screenshotPixels(P, { x: r.x - 20, y: ..., width: r.w + 40, height: 3 });
const fill = px.at(20 + 6, 1);                     // WRONG
```

**Why it is wrong.** `getBoundingClientRect` speaks CSS pixels. The returned
image is `devicePixelRatio` times that in each axis — 2× on every harness
that passes a `dpr`, and 2× by default on some of them. Indexing the image
with a CSS offset therefore lands at *half* the intended distance in. The
clip is right; the sampling is not.

**What it looks like when it bites.** `mp-ccsize` sampled 6px into a
near-white button on a dark panel and read `[29,45,51]` — the panel. Both
samples fell outside the button, so the assertion reported a contrast of
**1** for a control that measures **184**. That is the dangerous failure
shape: not an obviously broken number, but a plausible one that says the
change did not work, sending you back to the stylesheet to fix code that was
already correct.

**The fix is a ratio, not a constant.** Do not hard-code 2 — a scenario that
sets `dpr: 1` or runs on a different viewport would then be wrong in the
other direction. Derive it from the image the browser actually returned:

```js
const k = px.width / clipW;                        // whatever ratio was used
const fill = px.at(Math.round((20 + 6) * k), Math.floor(px.height / 2));
```

**Where this does NOT apply.** Counting pixels that match a predicate inside
a region (the brass-ring count in the same file) is scale-free — every pixel
is still inside the same region, only more of them. It is *indexing* a
specific coordinate that needs the ratio. Thresholds tuned against a count,
though, are not portable across dpr: state the viewport the number came from.

**Related:** §34 (a colour probe is only as good as what is behind it), §37
(measuring a drawing against the box that defines it).

## §41 — A hidden control still measures, and still moves the hit-test (v2.3.2246)

**Tempting:** the owner asks you to hide a HUD control until it has
something to do. You gate its box (`opacity: 0`, or `visibility:hidden`,
or `display:none`), the screenshots look right, and the whole QA suite
stays green. Ship it.

**Two things are now wrong and neither one fails a test.**

**1. The onboarding still points at it, and still thinks it succeeded.**
`ControlsTutorial.measureSteps` and `QuestCoach.measure` both locate their
target with `document.querySelector` + `getBoundingClientRect`, and a box
hidden by opacity or `visibility` answers that call *in full* — real
left/top/width/height. So the spotlight ring is drawn in exactly the right
place, around nothing, and every existing assertion passes: the step is
"live", its rect is sane, `__btCtlTutSteps().dropped` is empty. The tour
teaches a control the player cannot see. (`display:none` fails differently
and more honestly — the rect goes to zero and the step is *dropped*, which
at least `mp-ctltut` notices.)

**2. Turning off `pointer-events` can delete the lesson entirely.**
`QuestCoach.reachable()` hit-tests the middle of the anchor with
`elementFromPoint` and only draws if the control itself (or its declared
`reach`) answers. The right button IS the touch target, and an opacity-0
element still takes taps, so hiding it *must* also set
`pointer-events: none` — at which point `elementFromPoint` returns the
half-screen `[data-joyzone="R"]` layer underneath, which is not inside
`.bt-rjoy-base`, so `measure()` returns null, so the mark is skipped, so
nothing ever asks for the button to be shown. A closed loop that presents
as "the attack lesson just doesn't appear any more".

**The fix is an explicit hold, taken before the measure.**
`src/game/controlVisibility.js` is a tiny registry: onboarding calls
`holdDisc(side, who)` for the control it is about to ring and releases it
when it moves on, and the visibility resolver ors the holds in. QuestCoach
takes its hold the moment a lesson is found LIVE — *before* `measure()` —
which is what breaks loop 2. A Set of holder ids rather than a counter, so
an effect that re-runs without cleanup cannot pin the control on for the
session.

**And test the visibility separately from the press.** `el.dispatchEvent`
goes straight to the element's listeners and ignores `pointer-events`
completely, so every touch-driven assertion keeps passing against a control
the player can neither see nor press. This is §39 with its polarity
flipped: there, "visible, enabled and stable" was what a *covered* button
looked like; here, "the press worked" is what a *hidden* button looks like.
`mp-rbutton` asserts opacity and `pointer-events` off the computed style,
and never infers either from a press landing.

**Related:** §39 (a covered button looks fine to Playwright), §20 (a fixed
wrap is its own stacking context), §28 (a test that reports "not found" is
worse than no test).

## §42 — `brightness(0)` is not an "off" state on a dark button (v2.3.2246)

**Tempting:** you have one sprite for a toggle and want an unmistakable
OFF read, so you paint it as a silhouette: `filter: brightness(0)
opacity(.55)`. It worked where the control used to live.

**Wrong, and invisibly so.** `brightness(0)` forces every pixel to black
*regardless of the source art*, so the result is legible only against a
light ground. The shield toggle inherited this from `BlockRing`, which drew
its silhouette over the WORLD; on its new home — a button filled
`radial-gradient(#34444B → #202C32)` — a black shape at 55% is nothing at
all. The owner reported it as "block button appears without an thumbnail
icon until you actually tap block", which is exactly right: the icon
existed and appeared the instant the tap flipped the filter to `none`.

**The house rule already answers it, and for a second reason.** Nothing
else in this control cluster uses a CSS `filter`: `AbilityButtons` and
`ElementBurstButton` both express idle with OPACITY alone and both say why
in a comment — a filter on a DOM overlay compositing over the WebGL canvas
is the documented iOS grain hazard (v2.3.948's charge pie, v2.3.1236's
joystick bases). So the fix for the icon is the fix for iOS: no filter in
either state, opacity for idle, and the lit state carried by the button's
own fill and border.

**Assert the cause, not the pixels.** A brass-ish icon on a warm slate
button is exactly the crop where a colour count lies (§21 — town cobble
scored 4627 "brass" pixels in a 1496-pixel control crop). `mp-rbutton`
asserts `getComputedStyle(img).filter === 'none'` and an opacity floor,
which is the property that was actually wrong.

**Related:** §21 (a loose pixel-classifier), §20 (an invisible overlay is
rarely a z-index).

---

## §43 — Two weapons' `base` numbers are not comparable, and the table does not say so (v2.3.2259)

**Tempting:** the owner says magic and bow feel weak. `WEAPON_TYPES` is
right there: greatsword 10, sword 6.67, bow 7.29, staff 8.54. The bow's
number is above the sword's, so the report must be about something else —
range, aim, the auto-target rules — and "bump their DPS up to 20% under
melee" reads as a NERF. Say so, and ask what they really meant.

**Wrong on every count, and the first draft of this change said all of it.**
Four things sit between that column and DPS, and three of them are invisible
where the number is written:

| term | where it lives | what it does to the column |
|---|---|---|
| variance band | `calcWeaponDmg` / server `_computeAttackDamage` | melee `0.75-1.25` and staff `0.5-1.5` both MEAN 1.00; bow is `0.6-0.8`, mean **0.70** — a permanent 30% haircut folded in at v2.3.109 when the old flat `0.7x` bow multiplier was retired |
| tier multiplier | `BLACKSMITH_TIERS` / `WOODWORKING_TIERS` | the melee starter is COPPER (1.12); both ranged starters are PINE (1.00) |
| cadence | `SWING_COOLDOWN` + `_staffCdExtra` | 600 ms for everything, **+300 for the staff alone** |
| `speed` | `WEAPON_TYPES` itself | **nothing.** It is dead (see `ui/mobile/sheet/equipModel.js`) — it reads exactly like the cadence and is not |

Run the column through those and the starting kit is greatsword 18.67 DPS,
bow 8.51 (**46%**), staff 9.49 (**51%**). The owner was reporting a real,
large gap, "bump up" was the correct direction, and the reading that made it
look like a contradiction came from comparing two numbers that are not in
the same units.

**Which weapon is "the default melee weapon" is also not a guess.** Mayor Bro
hands out a Copper Great Sword on accepting `tut_1` (`QUEST_REWARDS
grantOnAccept`) and the Pine Bow + Pine Staff on turning it in. Anchoring on
the SWORD's 6.67 instead would have compared against a weapon the player has
never held and produced a change of a few percent — an answer that looks
responsive and fixes nothing.

**What to do instead: ask the game.** `calcDisplayDmgRange` and
`calcDisplayDps` already fold all four terms and are what the item card
shows; both are on `window._gameFns`. `mp-orbline` reads them for the three
real starting weapons and asserts the RATIO, so no scenario re-derives the
formula (§35) and a change to any single term is caught by the one
assertion.

**And this column has a mirror.** `server/src/gear.js _weaponBase` is the
authoritative copy — `_computeAttackDamage` rolls from it, and the client's
is the display. Editing only the client changes the item card and not one
point of damage.

**Related:** §35 (a test that copies a value out of the game), §37 (measuring
a drawing against the box that defines it).

Held by: server/test/mirror-audit.test.mjs (tag 5322).

---

## §44 — Asking a moving value about a past event (v2.3.2261)

**Tempting:** you need to know something about a moment that has passed — did
the dash close the distance, what heading did the shot take, was the ability
cast. The state is right there on `S`. Do the thing, wait for it to settle,
read the field.

**Wrong whenever the field keeps moving after the moment you care about**, which
in a live game is most of them. Five instances in ONE session, all green-looking
code, all reported as product bugs before anyone read the numbers:

| the read | what actually moved | what it reported |
|---|---|---|
| `mp-dashhit`: gap measured 2.5s after the lunge | the monster WALKS — it is server-driven and alive | 69px on one run, 83px on the next, on identical code |
| `mp-dashhit`: cooldown re-read after a 2500ms wait | the cooldown is 2500ms — the sample sat exactly on the boundary | `cdLeft: 0`, i.e. "never cast" |
| `mp-dashhit`: stamina compared against max after the settle | stamina REGENERATES | a 10-point spend, refilled, read as "no spend" |
| `mp-aimpath`: shot angle compared against `_facingAngle` | `_facingAngle` is SMOOTHED toward the last movement direction every frame | drifted ~0.5 rad; a finer poll did not close it |
| `mp-rbutton`: `getComputedStyle` 250ms after a touch | the box carries `transition: opacity .22s` | 0/4 runs idle, 3/3 under load — read mid-crossfade against a `> 0.5` threshold |

Two of those were filed as defects in the product. Both were the test.

**What to do instead, in order of preference:**

1. **Stamp the value at the moment it happens.** `fired.status` is captured on
   the frame `maybeSwordDash` returns, so "it went on cooldown" needs no timing
   at all. Anything the game already computes at the event is free.
2. **Poll for the transition, not the clock.** Wait for `!S._bashDash` and
   stamp the gap on THAT frame. `setInterval(…, 16)` inside one
   `page.evaluate` returning a Promise is the idiom; a fixed
   `waitForTimeout` is a guess about a duration you do not control.
3. **Assert the cause, not a value downstream of it.** "The shot is not at the
   phantom" plus "`aim === null && lock === null`" is exact and stable; "the
   shot equals the body's heading" is neither. When the stable version is
   available, prefer it even if it feels less direct.

**And a settle wait is not a substitute for either.** Waiting longer makes the
regen, the walk and the cooldown expiry MORE likely, not less. Every one of the
five above got worse with a longer wait.

**Related:** §35 (a test that copies a value out of the game), §37 (measuring a
drawing against the box that defines it), §40 (a screenshot is not in CSS
pixels).

---

## §45 — The preview client talks to the PRODUCTION worker (v2.3.2262)

**The setup that makes this invisible:** Pages builds a preview for every PR, so
a branch's CLIENT is one click away. The worker is not. `src/networking/index.js`
hardcodes `wss://brotown-server.hemibroscommunity.workers.dev`, and
`.github/workflows/deploy-worker.yml` deploys on `branches: [main]` only. So a
preview build of a branch runs **new client code against the old server**.

**What it looks like when you hit it:** the owner reported the sword lunge
dealing no damage, twice, across two rounds of fixes. Everything on the client
worked — the dash closed, the animation played, the stamina was spent. The
worker's `_handleAbility` opens with

```js
if (!Object.prototype.hasOwnProperty.call(STAM_ABILITIES, kind)) return;
```

and the deployed worker had never heard of `sworddash`, which exists only on the
branch. A silent return: no damage, no `ability_rejected`, nothing on screen.

**Why the tests all passed.** `tools/qa/mp/run.mjs` boots a LOCAL worker from
the branch's own `server/` directory. Every harness scenario therefore tests
client-and-server-from-the-same-commit — the one configuration the person
playtesting is *not* in. `mp-dashhit` was written specifically to test a real
spoke zone against a real worker and still could not see it.

**Two rounds of fixes were spent on a non-bug**, and worse, the tempting fix was
actively dangerous: making the client apply its own dash damage would have
"worked" on the preview and then double-billed every hit the moment the real
worker caught up.

**Check this FIRST whenever a server-authoritative behaviour is reported broken
on a preview URL:**

```
git show origin/main:server/src/<file> | grep <the-new-thing>
```

Nothing back means the deployed worker cannot do it yet, and no client change
will help.

**And audit the whole server diff, not just the reported symptom.** The same
branch also moved `_weaponBase` (bow 7.29 → 12.80, staff 8.54 → 13.44). The item
CARD reads the client's table and showed the new numbers, while the worker rolled
damage from the old ones — so the owner had been playtesting a ranged buff that
was not in effect, with the UI telling him it was. `git diff origin/main...HEAD
-- server/` is two seconds and names every one of these.

**Related:** §35 (a test that copies a value out of the game), §44 (asking a
moving value about a past event) — both are the same family: the measurement and
the thing being measured are not the same object.

---

## §46 — The worker only knows about movement the STICK made

**v2.3.2263.** Owner: *"Sword dash deals damage when attacking using the
proximity based targeted attack but not when you tap to lock on a monster from
across the screen. It always says miss when I do that."*

The lunge writes `S.player.x/y` directly, frame by frame. The move-broadcast
gate in `BroTown.jsx` was

```js
var isMoving = dx || dy || S._dodgeRoll;      // dx/dy are the STICK
```

so with no thumb on the left disc the gate was false for the whole dash and the
client sent **no position at all** while the player crossed the screen. Every
server-side range check then used the pre-lunge position — `_handleAbility`
measures from `ps.x/ps.y`, radius 70 or `reach` 240 for a declared target — so
the worker answered `whiff` and the client floated "Missed!" over a bro standing
on top of the monster. Measured in `mp-dashhit`: the worker's copy was exactly
`travelled` px behind, i.e. it had not moved once.

It also explains the *shape* of the report, which is what makes this worth
writing down. A proximity lunge covers 150–200px, so the stale position is still
inside `reach` and the hit lands; a lunge across the screen covers 500–800px, so
it is not. **The same code produced "works" and "always misses" depending only on
distance**, and the working case is what made three rounds of investigation look
in the wrong place.

`S._dodgeRoll` was already in that term for exactly the same reason. **Anything
that repositions the player without the stick must join it** — a lunge, a roll, a
knockback, a leap, a future grapple. If the server has to believe you are
somewhere, you have to tell it you went there.

**Related:** §44 (asking a moving value about a past event) — here the two
copies of the position *are* the moving value, and the screen is not the one
that decides.

---

## §47 — "Two marks that look like a pair" is not evidence of which two

**v2.3.2263.** The owner reported two lock-on circles on one monster three
times. It was answered twice by reading the renderer, and **both readings named
the wrong pair** — the second one (v2.3.2262) even fixed the block whose own
comment claimed the behaviour it did not have, and shipped confident.

The marks are drawn from three separate places in `effectsRenderer.js`, hundreds
of lines apart: a squashed pale ground ellipse per candidate, a brass circle
inside the *caret* loop for the target, and the lock reticle. The pair the owner
was seeing was the second and third. The first — the one that looked guilty,
because it is the one the "one target, one mark" comment is attached to — was
never involved.

**What settled it in twenty minutes after two rounds of argument:** a controlled
shot with a CONTROL. `tools/qa/mp/mp-lockrings.mjs` stands two monsters in a real
spoke zone, taps one, and crops both from the position the renderer reports. The
locked one came back wearing two brass rings; the unlocked one came back wearing
the pale ellipse and nothing else. That single frame eliminates two of the three
drawers without reading a line.

**Do not count coloured pixels to answer this** (§21): the control crop lit up
just as brightly as the target's, because the ATTACK button's brass ring and the
gold `LV` on the name plate are both in frame. The renderer now reports the
count itself — `window.__btLockRings()` tallies circles centred on the locked
monster, from anywhere in the region, so a ring added later is counted without
anyone remembering to count it.

**Related:** §21 (a pixel count cannot tell brass from cobble).

## §48 — A light surface inherits AA-failing ink, silently (v2.3.2283)

The owner asked for the other player's trade lane to be "a light gray". The
fill is one line. What is not one line is that **every ink inside that region
was authored for a dark ground and none of it complains when the ground
flips.** Measured on the shipped `--ui-invert #C8D2CF`:

| ink | role | on the light card |
|---|---|---|
| `#F4F0E7` | primary body text | **1.36:1** |
| `#B6C1BE` | item name, "Gold" label | **1.19:1** |
| `#8D9B98` | muted, empty-lane copy, counts | **1.87:1** |
| `#D8AA58` / `#D8A94D` | gold figures | **1.38 / 1.40:1** |
| `#55B98A` | the "YOU RECEIVE" title | **1.56:1** |

None of that throws, nothing lints, and no screenshot test that looks at
LAYOUT notices. It ships as a light card with invisible writing on it.

**The rule:** an inverted region carries its ink with it, as ONE value — never
a `light` boolean, which writes the palette out once per renderer and lets a
fill change land without its ink.

**v2.3.2294 moved the mechanism from JS into CSS, and the rule got stronger for
it.** The owner asked for the offered-items well to be tinted on BOTH lanes, so
YOUR well became a light ground inside a DARK lane — §48 run a second time, in
the harder direction, on the side that had never had a single contrast
assertion. The `ink` object satisfied the rule *by everyone remembering to pass
it*, and two of the three call sites did not pass it at all: the live window and
the receipt fell through to the `ink = DARK_INK` default parameter, so
`grep DARK_INK` found neither of them. The ramp now lives in the same CSS rule
as the fill (`.bt-t2-items` in `game.css` declares the whole `--w-*` set; the
buyer's rule overrides only the ground), and `WELL_INK` in the panel is nothing
but `var(--w-*)` lookups. Text resolves the ramp from the well it is physically
inside. Forgetting to pass the ink stopped being possible; there is nothing to
pass.

Two things the CSS move does NOT do, both of which had to be fixed by hand:

- **It does not reach a hardcoded hex.** `StagedRow`'s stepper carried
  `#F4F0E7` and `#8D9B98` under a v2.3.2283 comment arguing the branch was
  "structurally unreachable from an inverted lane, so theming it would be dead
  code". True while YOUR lane was the dark one; this change inverted the
  premise and made that branch the most exposed thing in the window.
- **It does not protect inheriting text.** Custom properties inherit but do not
  enforce, so anything inside the well setting no colour of its own falls to the
  body's `#F4F0E7`. `.bt-t2-items` sets `color:var(--w-text)` for that, and
  `.bt-t2-plate` sets `color:var(--w-slot-ink)` to opt back out — the art cell
  inside the well is dark, so the same failure exists one level in and inverted.

`DARK_INK` / `LIGHT_INK` survive, narrowed to the LANE — the two lane headers
and the review screen's totals line sit on the lane fill, which is a different
ground from the well six pixels below them.

**Three secondary traps, each of which bit during this change:**

1. **The shared style object.** `wellBase` carried `border` and `boxShadow` for
   both lanes. The dark hairline `rgba(229,237,233,.11)` composites to 1.03:1
   on a light fill — no edge at all — and a black *inset* shadow on a fill 9:1
   lighter than the sheet reads as dirt. Both had to move onto the lanes: the
   dark lane stays a sunk well, the light one becomes a raised card.

2. **Rarity colour comes from `src/data`, not from the panel.** Grepping
   `TradeWindowPanel.jsx` proves nothing about it. `RARITY_TIERS` ships four
   coloured tiers authored for dark ground (shift gold is **1.05:1** here), and
   `rarityColor || fallback` lets every one of them through — the fallback only
   fires when the data is absent. The inverted map must **override**, not fall
   back. Do NOT "fix" this by darkening `RARITY_TIERS`: that retints weapon
   rarity across the whole app, including the Enchanter and the remote-player
   weapon tint. v2.3.1233 already had to undo one of those.

3. **Near-duplicate hexes.** The gold figure is `#D8AA58` in `OfferRows` and
   `#D8A94D` in `side()`. A find-and-replace on one leaves the other at 1.40:1
   on the one screen whose whole job is to be read. v2.3.2294 nearly minted a
   second namespace of these — `#6E4D0F` and `#45565C` as both `--ui-*-on-invert`
   and `--w-*` — and each `--w-*` ink token is an ALIAS of the ramp
   (`--w-gold: var(--ui-gold-on-invert)`) rather than a copy of its value. A
   palette variant overrides `--w-*` directly and never touches the ramp, so
   aliasing costs nothing.

**What catches it:** `mp-trade.mjs` reads the real rendered colours and computes
the ratio **in-page** rather than pinning hexes, so it survives a token retune
and still fails a half-migration. Mutation-checked: pointing the buyer lane back
at `DARK_INK` fails it, naming "Gold" at 1.19:1 and "3G" at 1.38:1.

**v2.3.2294 rebuilt the probe around the fact that a lane now holds two
grounds.** It used to take ONE background — the lane's — and ratio every
descendant against it. Once the offered rows moved onto a tinted well that is
false in both directions: on your lane, dark row text measured against the dark
lane reads 1.1:1 and fails a change that is correct; on the buyer's lane, pale
ink measured against the cream LANE while it actually stands on the darker WELL
is flattered by ×1.19, which turns three tokens sitting 0.2 above AA into three
that look like they have 0.9 of headroom. So:

- each element's ground is resolved by walking up to the nearest ancestor that
  actually paints one, skipping surfaces below alpha .9 (a translucent wash
  composites over what is behind it and is not a ground);
- direction is checked against that ground rather than fixed — dark ink belongs
  on a light surface and light ink on a dark one, and one lane now holds one of
  each;
- it runs on **four** surfaces, not two: both live lanes, both Confirm-screen
  lanes, and the receipt. The Confirm screen had never had a colour of its own
  measured, and `side()` renders its own well markup, so it is the one surface
  where a well ink can be wrong on its own;
- disabled controls are exempt (WCAG 2.1 SC 1.4.3 exempts inactive components,
  and a disabled chip that met AA would look affordable), and the exempted count
  is reported so the exemption cannot quietly grow;
- elements the walk cannot place are COUNTED, not dropped — a probe that
  silently measures less is how three vacuous checks got into this file.

And the tints themselves are pinned per lane on all three screens
(`MY_TINT`/`THEIR_TINT` beside the existing `MY_WELL`/`THEIR_WELL`), because
without that you could swap the two well tints over and the whole suite stayed
green — the same vacuity this file already records for the lanes ("41/41 on a
build with every owner->well binding INVERTED"), reintroduced one nesting level
down. Mutation-checked: swapping them fails four assertions.

**Related:** §21 (a pixel count cannot tell brass from cobble).

## §49 — A freed texture is still a truthy object, and it draws NOTHING (v2.3.2309)

**The report:** "Sometimes the burrow snowman sprite disappears. Then once that
stage is complete he reappears."

**What it actually was.** `unloadSnowmanSprites()` (v2.3.2272) resets every
piece of module state in `snowmanSprites.js` — `SHEETS`, `ATTACK_SHEETS`,
`hitFrames`, `deathFrames`, `remnantsTex`, `snowballTex`, `loadPromise` — except
the three burrow strips in `PHASE_SHEETS`, which had been added one version
earlier (v2.3.2221). `unloadBundle('snowman')` then destroyed the SOURCES
behind them while the arrays went on holding the sub-textures, and `loadStrip`
APPENDS. So a second visit to frost stacked eight live frames on top of eight
dead ones and `phaseFrameCount` answered 16. The renderer indexes across the
whole length: dig and emerge are one-shots spread over their own duration, so
their first half drew nothing; the pile loops at 90ms a frame, so it blinked
720ms on, 720ms off.

**The trap, and it is the general one:** a `Texture` whose source has been
destroyed is still a truthy object. Assigning it to a `Sprite` succeeds, the
sprite stays `visible: true`, keeps its scale, keeps its parent — and draws a
hole. No warning, no exception at the assignment. Every guard in the renderer
is written as `if (frameTex)`, and every one of them passes.

**Three failures that look identical to a player, and must not be conflated:**

| what the player sees | sprite | texture | procedural `_body` |
|---|---|---|---|
| nothing drawn (this bug) | visible | source destroyed | hidden |
| wrong art drawn | hidden | — | visible |
| no monster at all | no display object | — | — |

A test that asserts only `visible` cannot tell the first row from a working
build. `window.__btMonsterSprite` now reports `texAlive` and `bodyVisible`
beside it for exactly that reason.

**Why the existing instruments were blind.** `mp-texdrift` measures resident
texture SOURCES in MB and passed throughout — the leaked objects were
sub-textures pointing at sources that were correctly freed, so they cost
essentially nothing and the memory probe had nothing to see. `window.__btBundles`
counts URLs per bundle, not frames per strip. The leak was in a shape neither
one measures.

**What catches it:** `tools/qa/mp/mp-snowburrow.mjs` does a real
frost → World View → frost round trip and asserts the strips neither grow nor
hold a dead frame, then puts a real server snowman through all three phases and
reads what the renderer left on screen. Mutation-checked: reverting the reset
turns six assertions red — `frames: 16, dead: 8` on the return visit, 7 holes in
11 pile samples — and the harness's own render-throw guard fires with
`Cannot read properties of null (reading 'addressModeU')`, Pixi binding a
destroyed source.

**Rule to apply next time:** an unload function and the module's mutable state
must be checked against each other as a LIST, not from memory. Every sibling
module (`fireGoblinSprites`, `skeletonSprites`, `mummySprites`, `fishmanSprites`,
`rockmonsterSprites`) resets all of its own state; the snowman was the only one
with a container the reset list had missed, and it had been missed for as long
as the unload had existed. Better still, make the loader idempotent —
`loadStrip` now clears before it pushes, so a container forgotten in one more
place cannot reproduce this.

**Related:** §21 (an instrument that measures the wrong quantity reports green).

---

Held by: tools/guards/traps-phone-memory.test.mjs (tag 5763). Since tag
6041 a container kept for the page's life beside an unload says so where
it is declared (`kept:<why>`, counted under a line; slimeSprites.js's
singles and still), and `server/test/slime-unload.test.mjs` runs that
unload: the strips go, the singles stay and are never asked again.

## §50 — A derived-geometry reservation outlives the things it reserved (v2.3.2320)

**The plausible move:** widen the dashboard's five nav buttons by raising the
ceiling in `navButtonSize` (`sheetGeometry.js`), leaving the reservation that
feeds it alone.

**Why it is wrong, twice over.**

The buttons' width is DERIVED, not chosen: `navButtonSize` takes the row's
width, subtracts `navGroupLeftLimit` — which is `DASH_GAP + IDENTITY_MIN_LINE`
— and splits what is left five ways, then clamps. So the ceiling only bites
when the derivation comes out ABOVE it. At 390px it derived 40 against a 36
ceiling, so raising the ceiling did something; at 360 it derived 34 and at 320
it hit the 26 floor, so raising the ceiling did *nothing at all* on the phones
where the buttons were smallest. A change that reads as "make the buttons
bigger" would have improved only the widest screens.

`IDENTITY_MIN_LINE` was `40 + 6 + 40 + 6 + 60 /* portrait, XP, gold */` = 152.
By the time it was touched, the band drew NONE of those three: the portrait
went at v2.3.1848, the XP pair at v2.3.1853/1857, and the purse moved to the
zone header at v2.3.2320. 152px of the row was being held back for elements
that no longer existed. **A reservation constant is a claim about what a row
contains, and it goes stale silently — nothing fails when the thing it protects
is deleted.** Grep for a reservation's justification in the render tree before
trusting the number.

**The second trap, which is the expensive one: reserve for the WORST state, not
the resting one.** The honest replacement looked like 88 (the CLOSE pill and
its gap — everything the resting row holds). That derives 44px buttons at both
390 and 360 and looks strictly better. Measured, it hangs the rail 6px off the
right edge of a 360px phone whenever a panel is DRILLED, because a drilled row
also carries a 34px back chip. The reservation has to cover the transient state
or the transient state overflows; 122 covers it, at the cost of 40px buttons on
a 360 instead of 44.

**Why nothing caught the pre-existing version of this.** The same row already
overflowed before any of this: with the purse in it, a drilled 390px phone put
the "More" button at x 376..412 — its centre 4px past the screen edge. It was
not clipped (the row is `overflow: visible`), it was simply not there. **An
off-screen element still reports a perfect `getBoundingClientRect`**, so every
existing assertion that read a rect stayed green, and `QuestCoach`'s Login Key
lesson — which hit-tests that exact button and is the only prompt telling a
player how not to lose their character — retired itself in silence (§41).

**What catches it:** `tools/qa/mp/mp-goldrail.mjs` hit-tests each nav button's
own centre with `document.elementFromPoint` and requires the button itself to
answer, at two widths, drilled and not. On the build before the fix it reports
`more:null [376..412]` — nothing answers — which is the shape of evidence a
rect check cannot produce.

**Rule to apply next time:** when a layout number is derived, change the
DERIVATION and prove it at three widths and in every state the row has; a
ceiling alone helps only the widest screen, and a rect alone cannot tell you
whether a finger can reach the thing.

**Related:** §41 (a lesson that measures unreachable is skipped in silence),
§21 (an instrument that measures the wrong quantity reports green).

---

## §51 — "The character looks soft, so give it the higher-res art" (v2.3.2325)

**The report.** The owner, on an iPhone screenshot with the dashboard folded:
the character "looks soft like the textures are low resolution".

**Two causes, and only one of them is safe to fix.** They look like the same
bug and they are not.

### Cause A — the armoured bake resampled twice for nothing. FIXED, cheap.

`_maskedBodyFrame` composites at 256 but is FED display textures. At
`DISPLAY_DS = 2` the body frame is 128px and every jog / stand / hit / fish /
mine gear sheet has been 128px since v2.3.1434, so all six `drawImage` calls
into that canvas are an exact 2x pixel-double. **Canvas smoothing defaults
ON**, so every one of them was bilinear, and the tail resampled the composite
back down with the wide `'high'` kernel. Exact texels in, two resamples, mush
out — in the one place BETWEEN the two fixes that removed exactly this
elsewhere (v2.3.1412 body sheets, v2.3.1434 gear sheets), which is why the
ARMOURED figure alone still looked soft after both landed.

Fix: `imageSmoothingEnabled = false` on all four canvases, and
`bakeDisplayCanvas` at the tail instead of `downscaleByFactor` so the halve
takes the exact-texel branch. **Both ends must move together** — nearest up
with a smooth down still blurs; smooth up with a nearest down samples the
blend and smears WORSE than before.

Measured by `tools/qa/bake-identity.mjs`: head-band texels altered vs the raw
body frame went 651/669 -> 0/669 on jog-south, and the same to zero on five
other cases. Zero cost, fewer filtered samples per bake.

### Cause B — the native-256 stand art really is being thrown away. DO NOT "just fix" IT.

The premise is TRUE and was verified twice. `stand-*.png` and `dodge-*.png`
ship 256 NATIVE, `bakeDisplayCanvas`'s exact-texel branch only fires when
`srcH === round(h / DISPLAY_DS)`, so they fall through to a Lanczos halve.
That art is not a pixel-double of a 128 original: 0.9–1.7% of opaque aligned
2x2 blocks are constant (a nearest double reads 100.00%), Nyquist-band energy
is 3x its own smoothed twin, and `public/sprites/player/stand-*.jpeg` are
**1024x1024** — the 256 PNGs are genuine 4x downscales of real renders. Real
detail is being discarded, and the stand frame would go 2.69 -> 1.34 device px
per texel on a dpr-3 phone. The win is real.

**And the fix is still not contained.** What makes it look contained is that
NO TUNED CONSTANT CHANGES — hats, beards, weapons, foot rows, waist bands and
head seats are all 256-space and immune. What makes it wide:

- **A write-order bug.** `entityRenderer.js` sets the body sprite's scale from
  `DISPLAY_DS` BEFORE it chooses the texture (`:9938` vs `:9999` local,
  `:8560` vs `:8610` remote). If bare stand is 256 and the masked bake still
  emits 128, **putting a chest plate on halves the character.**
- **`_placeBand` draws two different body textures on one transform** (stand
  rows above the cut, jog rows below, `_placeSouthBlockLegs`). Mixed sizes
  render the top half at twice the bottom half.
- 13 `/ DISPLAY_DS` offset expressions across 6 functions, two loaders, and a
  third filter state inside the bake that Cause A's fix just stabilised.
- `bake-identity`'s own readback had to stop assuming 128 (done) or the proof
  of Cause A breaks structurally the moment Cause B lands.

**And the memory is the actual wall.** Only "stand-only, bake left at 128"
comes in under ~15 MiB — and that is exactly the variant that trips the
write-order bug and leaves the armoured figure unimproved. The blanket
`bakeDisplayCanvas` change sweeps `dodge-*` in, and `PREWARM_POSES` includes
`dodge`, so it costs ~+40 MiB for a 300ms roll. The pickup head is +12.7 MiB
for a 0.5s loot freeze. Recorded ceilings: `spriteScale.js:43-61` (DS=1 ->
~245MB and hard Safari OOM page kills), `gearSheets.js:103-118` (frost-zone
OOM), CLAUDE.md's zone-asset exception (~60MB startup peak already "wonky").

**If it is ever wanted, it is TWO PRs, in this order:**
1. A no-behaviour-change normalisation: every `/ DISPLAY_DS` on the body path
   becomes a size-derived factor, the scale writes move AFTER the texture
   choice, `_placeBand` normalises per texture, the harness reads back at the
   texture's own size. Prove rendering byte-identical at `DISPLAY_DS = 2`,
   merge, live with it.
2. THEN the one-line stand opt-in, revertible on its own.

**Rule to apply next time:** a resolution complaint has a cheap half and an
expensive half, and they are not distinguishable by looking. Measure which
pixels are being destroyed and where, ship the half that is a lossless round
trip, and cost the other half in MiB against this repo's OOM history before
writing a line of it. "The art is higher-res than what we draw" is a true
sentence that has already cost this project two OOM incidents.

**Related:** §42 (no CSS filter over the WebGL canvas — the other "it looks
wrong on iOS" that had a mechanical cause), §21 (an instrument that measures
the wrong quantity reports green).

---

## §52 — A CSS mask does not share the `<img>`'s download (v2.3.2328)

**The shape.** Three of the six duplicate fetches on a cold load were the same
file pulled twice, and all three had the same structure: an `<img src>` showing
the art, and a CSS `mask`/`-webkit-mask` of the SAME URL sitting on top of it to
confine a shimmer to the lettering.

| art | shown by | masked by | wasted |
|---|---|---|---|
| `title/logo-plain.png` | `LoginScreen.jsx:206` | `--lg-logo` at `:218` | 373 KB |
| `logo-brotown.webp` | `NameModal.jsx:638` | `game.css:1890` | 85 KB |
| `sword.webp` | `NameModal.jsx:634` | `game.css:1891` | 31 KB |

**Why it is a trap rather than an obvious bug.** Every instinct says one URL is
one download — the second consumer should hit the memory cache. It does not: the
mask is fetched as a different resource destination from the image, so it gets
its own entry and its own request. Two of the three are ALREADY in the
`<link rel="preload" as="image">` block in `index.html`, and were still fetched
twice, which is the tell: the preload matched the `<img>` and did nothing for
the mask. **A preload that does not match its consumer does not save a request,
it adds one** — so "just preload it" is the wrong fix here and would have made
the untouched third case worse.

**How it was found.** Not by reading. `tools/qa/mp/mp-coldload.mjs` counts
exact-URL duplicates on a real cold load; the three fell out of one table, and
their shared cause was only visible because all three were listed together.

**What it costs.** 0.48 MB per cold load at v2.3.2328, and it scales with the
design: the shimmer is a house pattern, so every future one doubles its art.

**The fix, if it is wanted.** Not a preload. A mask only reads ALPHA — the RGB
is thrown away — so the mask URL should point at a small dedicated silhouette,
not at the full-colour artwork. `logo-plain.png` is 373 KB of gold lettering
being downloaded a second time so that a highlight can find out where the
letters are. A white-on-transparent cut of the same silhouette is a fraction of
that, and lossy is fine for it (nothing samples a mask's RGB) — which is exactly
the job `tools/webp_convert.mjs` is still the right tool for, and the one place
its Chromium-canvas lossiness genuinely does not matter (§ see the header of
that file, and `optimize-sprites.mjs`, for where it is NOT).

**Fixed, v2.3.2333.** The three masks now point at `*-mask.webp` silhouettes
beside the art (white RGB, the source's alpha copied exactly, lossy WebP:
38 KB / 45 KB / 13 KB). `mp-coldload` after: each of the three art URLs
fetched once, each silhouette once, 0.38 MB less in the `/ui/welcome` family,
and the shimmer photographed on the lettering with the mask swapped.

**The three files in the table are gone (v2.3.2458, v2.3.2642), the rule is
not.** The splash and the trait picker each collapsed to ONE owner-supplied
lockup with its sword drawn in, so the pairs above are now
`title/logo-full.png` + `title/logo-full-mask.webp` and
`title/brotown-lockup.png` + `title/brotown-lockup-mask.webp`, both cut by
`tools/ui/fit-title-lockups.mjs` — which emits the silhouette in the same run
as the art precisely so the next lockup cannot arrive without one.

**Rule to apply next time:** when the same URL appears twice in a load, do not
assume the browser will collapse it — check whether the two consumers are the
same KIND of resource. `<img>` and CSS `background-image` share; a mask does
not. And measure a preload's effect rather than assuming it helped.

**Related:** §21 (an instrument that measures the wrong quantity reports green —
here the instrument did not exist at all until v2.3.2328), §51 (the other "the
art is bigger than what we draw" finding from the same measurement pass).

Held by: tools/guards/traps-screens.test.mjs (tag 5324).

---

## §53 — Measuring image fidelity through a `<canvas>` invents a catastrophe (v2.3.2328)

**What I claimed, with numbers, and was wrong about.** That 78 of 118 sprite
WebP twins had drifted from their PNGs, with a worst channel delta of 255; that
331 pixels across 38 player sheets consequently changed what the recolor's
`_isSkin`/`_isPants` decide; and that the v2.3.2174 de-fringe sweep had cleaned
speckles out of the PNGs and put them back via the lossy `.webp` the client
actually loads. It was a coherent story with a plausible villain and a
measurement behind every sentence.

**The true number was two.** `npc/mayor-bro.webp` (58 px, worst 152) and
`player/bow-south-weapon.webp` (3,721 px, worst 97). The other 76 files were
pixel-identical to their PNGs and I deleted them for nothing.

**And one of the two was the PNG's fault, not the WebP's (v2.3.2336).** The
Mayor's `.webp` is the v2.3.1829 hat-fixed art; his `.png` is the stale
pre-fix source. "Differs from its PNG" was read as "the twin is bad" and the
twin was deleted — while `NPC_DATA` still named it and `npcSprites.js` loads
NPC art with a bare `Assets.load` (no `.png` fallback), so after merge the
only quest giver would have rendered as an emoji on a procedural body. A
whole-PR adversarial review caught it; `mp-mayorart` (status 200 + "his art is
painted") is the pin. Rule: a twin that differs from its source is a QUESTION
("which one is current?"), not a verdict — check which file the last art fix
wrote to (`git log -- both`) before deleting either.

**And then RESOLVE the question rather than leaving it standing (v2.3.2357).**
Restoring the `.webp` put the pair back in front of
`tools/qa/qa-webp-lossless.mjs`, which went red on it — correctly, and
permanently, for a difference that was intended. That is the worst state a
gate can be in: red for a good reason teaches its readers to ignore it, or
invites the "fix" of overwriting the good art with the stale file, which is
this very incident a third time. So the stale `.png` was regenerated FROM the
`.webp` (decode, re-encode lossless, 0 differing bytes of RGBA) and the pair
is identical again — 189/189, exit 0. Delete an exception in preference to
documenting one.

**The mechanism.** The harness decoded each file by drawing it into a `<canvas>`
and reading `getImageData`. **A 2D canvas backing store is premultiplied.**
`drawImage` multiplies RGB by alpha going in; `getImageData` divides it back out;
that round trip cannot be exact for any pixel with partial alpha, and how
inexact depends on the decode path the pixels arrived by. So the PNG and the
WebP hand the canvas identical pixels and it hands back different ones.

Sprite sheets are mostly transparent with antialiased edges. "Pixels with
partial alpha" is very nearly "the entire silhouette" — so the fake drift landed
precisely where a real problem would have, on the outline, which is also exactly
where the recolor is looking. Every part of the false story reinforced the rest.

**The tell was in my own output and I nearly walked past it.** Not one FULLY
OPAQUE pixel ever differed, in any of the 78 files. A lossy encoder does not
politely confine itself to the antialiased fringe. `alpha` differences were
likewise always zero — alpha survives the round trip; only the colour that was
divided by it does not. Two columns that were flat zero across 78 rows were the
entire disproof, sitting in the table the whole time.

**What actually caught it** was a second, unrelated check: after the fixed CI
workflow minted 183 twins with sharp, the harness reported the *same* files
drifting by the *same* pixel counts as before. Two independent generators
producing byte-identical error is not a coincidence, it is an instrument
reading. The confirmation was WebCodecs `ImageDecoder` — raw RGBA frames
straight from the codec, no canvas anywhere — which reported 0, 0, 0.

**The rules.**
- **To compare two encodings of an image, never let a 2D canvas touch it.** Use
  `ImageDecoder` in a browser (`tools/qa/qa-webp-lossless.mjs`) or
  `sharp(...).ensureAlpha().raw()` in node (`tools/optimize-sprites.mjs`). Those
  two now agree, which is the point of having both.
- **A control that shares the flaw proves nothing.** I ran controls — PNG vs
  itself, WebP vs itself, PNG round-tripped through the canvas — and all three
  returned a clean zero, which is exactly what a premultiply artefact does when
  both sides take the same path. A control has to differ from the measurement in
  the way you are actually worried about.
- **When a finding is confined to one class of pixel, suspect the instrument
  before the data.** Ask what those pixels share with the apparatus, not just
  with each other.
- This also corrects a claim about `tools/webp_convert.mjs`: its problem is not
  that Chromium's WebP encoder is lossy at q=1.0 (measured, it is not — it adds
  nothing over a PNG written from the same canvas). Its problem is that it draws
  through a canvas at all, so it destroys partially-transparent RGB whatever it
  writes out. Same trap, one layer down.

**What survived, and is why the work still landed.** The workflow that was
supposed to mint these had genuinely never run — no such commit exists in the
history — 423 of the PNGs a cold load fetches had no twin at all, and 49 WebP
probes 404'd on every load. Those were measured with request counts, not with a
canvas, and they were all real.

**Related:** §21 (an instrument that measures the wrong quantity reports green —
this is its evil twin: one that reports red), §51 (the same measurement pass, a
finding that survived).

## 55. Registering a face-worn piece by the shoulders (v2.3.2361)

**Tempting:** eyewear is "just another head trait", so import a pair of
glasses through `tools/import_headwear_green.py` exactly as a hat: fit each
cell's green silhouette on the bottom 45% of the figure with one uniform
scale, bottom-anchored, and let the piece land wherever that puts it. The fit
scores come back 0.98 and the meta looks right. **Wrong:** generators return
sheets resized NON-uniformly (a real cape sheet came back 0.66 across by 0.75
down; the eyewear test sheet 0.71 by 0.76), so a width-matched scale carries an
aspect error that grows with distance from the shoulders. At the eye line that
was 5 to 6 px of lift on every facing, which reads as glasses on the forehead.
A hat never showed this because the seat pass measures its contact with the
skull and drops it back; a piece inside the head touches nothing, so nothing
caught it, and the owner did. **Receipt:** a face-worn category is placed BY
THE HEAD: the drawn crown and the cut line, both visible when the piece is on
the face, map onto the mannequin's, the piece search starts at that crown
(the reach a tall hat needs let the sheet's TITLE into the tallest cell as
part of the glasses), and every import prints the piece's centre against the
eyes the game paints, row and column (`src/rendering/eyeMask.json`). Same
sheet after the fix: within 0.5 px in both axes on all three facings that
paint eyes. And the measurement itself had a trap: the reviewed eye mask
records the PUPILS (that is what the eye colour recolours), and the white sits
on one side of the pupil only, so a check centred on the pupil was 2.5 px off
the eye's centre and reported zero for lenses the owner could see were shifted
toward the pupil side. The reference is the whole eye, black top edge to
pupil. The general rule: **calibrate an axis on landmarks in that axis**, as
close to the thing being placed as the picture allows, and check the result
against a measurement the game already owns rather than against a screenshot;
and make sure the measurement measures the thing the eye judges.

Held by: tools/guards/traps-art-on-disk.test.mjs (tag 5326).

## 56. Keying a piece as "everything that is not a key colour" (v2.3.2362)

**Tempting:** the green-silhouette import is built on one clean rule — the
person is `#00FF00`, the backdrop is magenta, so the piece is *everything
else*. It needs no colour heuristics, which is exactly the property
`tools/import_headwear_green.py`'s header argues for at length, and it had
worked for 39 hats and 8 hairstyles. So send the sheet out, key it, ship it.
**Wrong:** the rule assumes the person is *only* green, and the first real
eyewear sheet came back with the green figure **outlined in black** — which is
how pixel art is drawn, and which the prompt's "paint the person flat green
including the black outline" did not prevent. That outline is neither key
colour, so the whole head-and-shoulders outline keyed as part of the glasses:
the piece measured **97-101% of the figure's height** and its centre landed
**14-26 px below the eyes**.

**What saved it** was not noticing in a screenshot — it was that v2.3.2361 had
already added two checks that print a number per facing: the piece's size
against the head, and how much of the eye the piece covers. Both screamed. The
lesson is the one §21 states from the other direction: **a keying rule that
enumerates what something is NOT inherits every surprise the source can
produce**, so pair it with a check that measures what the result should BE.

**Receipt:** v2.3.2362 — `strip_figure_outline()` removes the person's outline
using the two facts that separate it from a piece (it is *thin*, so the piece
is seeded on local thickness and grown back a bounded distance; it *hugs the
silhouette*, so near-black close to both keys is dropped), and it only runs
when near-black actually traces a quarter of the green perimeter, so
flat-green sheets take the path they always did and no shipped trait is
re-cut. The eye check became a **coverage** measure in the same version: the
first cut compared the piece's bbox centre with the midpoint between the eyes,
which is only meaningful for a symmetric piece — the southwest 3D glasses
carry a temple arm down one side that drags the centre 5 px and reads as a
placement error that is not there. "How much of each eye is behind the piece"
has no such bias: 100% / 100% / 96% on the shipped pair.

**Related:** §55 (the same import, the axis it is calibrated on), §21 (an
instrument that measures the wrong quantity reports green).

Held by: tools/guards/traps-art-on-disk.test.mjs (tag 5326).

## 57. Separating drawn detail by colour after a generator has resampled (v2.3.2363)

**Tempting:** the goggles came back with the character's eyes painted *through*
the tinted lens, and they are visibly a different shade from the pane around
them — so separate them by colour. Cluster the piece's palette, find the pale
blocks, repaint them with the surrounding tint. Every step of that is a
one-liner with `scipy.ndimage`. **Wrong:** the generator does not return your
sheet, it returns a *resampled* one, and resampling turns every flat block into
a gradient. Measured on one 50x22 imported piece: **132 distinct colour
clusters** at a 10-unit tolerance. Three separate rules were tried and all
three failed on it — an enclosed-island test (the blur breaks the "surrounded
by one colour" purity check), the same test run in sheet space before the
downscale (151 clusters there), and a 2-means split (which separates
antialiasing from everything else, not pane from rim).

**The fix was to stop asking the picture and use what the game already knows.**
The eye positions are not a guess: `src/rendering/eyeMask.json` is a reviewed
mask, and the coverage check already proves the piece sits over them. So
`--flatten-lens` repaints the piece *within the padded eye boxes* to that
region's own median colour — the drawn-on eye is a minority of the region, so
the median is the pane tint. Near-black is excluded, so the piece's own outline
survives. One region, one statistic, no clustering.

**The general lesson:** when a generated asset has to be edited
programmatically, prefer a rule anchored to **data the repo owns** over one
that re-derives structure from the returned pixels. The pixels have been
through a resampler; the eye mask has not.

**Receipt:** v2.3.2363 — `flatten_lens()` in `tools/import_headwear_green.py`,
and the Goggles' `meta.json` records what it repainted per facing.

**Related:** §56 (the same sheet's other surprise), §17 (sharpening art that is
about to be minified).

---

## 58. A "don't clobber the original" guard that keeps the wrong original (v2.3.2371)

**Tempting:** `tools/downscale_traits.py --stash-hi` copies each 256px trait
frame into `hi/` before halving it, because the login portrait renders from
`hi/` (v2.3.1579) and the world renders from the 128. Copying is destructive if
it runs twice — the second run would stash the already-halved frame over the
good original and the portrait would render a 128 upscaled. So guard it:
`if not os.path.isfile(hi)`. Stash only when nothing is there. **Wrong**, in
both directions at once.

**It guards nothing.** The loop skips any frame already at or under the target
size several lines earlier (`if w <= args.to ... continue`), so an already-
halved frame never reaches the stash at all. The hazard the guard was written
for cannot happen.

**And it breaks the re-import.** Importing a trait a second time — from a
redrawn sheet, which is the normal way art gets fixed — writes fresh 256 art
that the guard then refuses to stash, because `hi/` already holds the *previous
sheet's* frames. The halve overwrites the new 256 art with its own 128 copy,
the old original stays in `hi/`, and the result is a trait that is **correct in
the world and wrong in the login portrait**. Caught re-importing the Eye Patch
from a sheet redrawn to fix which eye the patch covers: the world would have
shown the corrected patch and the portrait the old one, on the same character,
in the same session.

**The fix** is one line — stash unconditionally — plus a count of how many
stashes replaced an existing original, printed so a re-import announces itself:
`5 original(s) stashed in hi/ (5 replacing an older original — a re-import)`.

**The general lesson:** an idempotence guard is a claim about which of two
copies is authoritative. Here the frame on disk at full size *is* the current
original, always — so "already exists" was never the right question. Before
writing `if not exists`, say out loud which copy you are protecting and from
what; if the answer is a case another check already excludes, the guard is not
protecting the file, it is pinning it.

**Receipt:** v2.3.2371 — the stash block in `tools/downscale_traits.py`, and
the Eye Patch's five `hi/` frames in that commit.

**Related:** §55-§57 (the eyewear import pipeline), and the same shape of bug
in the picker thumbnails — a re-import deletes the trait folder and the
importer writes `thumb.png` but not `thumb-sw.png`, which is why
`make-southwest-thumbs.mjs --check` is step 7 of `docs/specs/eyewear.md`.

Held by: tools/guards/traps-art-on-disk.test.mjs (tag 5326).

---

## 59. Slicing a contact sheet on an even grid it only looks like (v2.3.2377)

**The move that looks right:** the owner hands you a square sheet of nine icons
in three neat rows and columns. You divide the side by three and cut.

**Why it is wrong:** an artist draws to the art, not to a grid. Eight of the
nine cells came out perfect, which is exactly what makes this ship — the ninth
was the golden monocle, the only icon on the sheet with a hanging bead chain
under it, so it is 371px tall where its two neighbours are 175 and 199. Its art
runs y 818..1188 and the even boundary lands at y=836, eighteen rows inside it:

    laser-glasses   true y 534..691    sliced y 536..835   <- gained the
                                                              monocle's gold
                                                              top edge
    golden-monocle  true y 818..1188   sliced y 836..1186  <- lost the top of
                                                              its ring

Shipped, and the owner saw it before the tests did: *"the monocle got cut off
and is in the square above it a bit."* Note the failure is silent in both
directions — a tight alpha bbox inside the wrong cell still produces a
plausible PNG at a plausible size, and `make-southwest-thumbs.mjs --check`
reported "49 present, 0 missing" the whole time, because presence is not
provenance.

**The fix** is to derive the grid from the sheet's own transparent gutters
rather than assume it: fully-empty columns give the vertical strips, and then
each strip is split into rows by ITS OWN empty rows. Per-strip is the part that
matters — a global row scan unions all three columns and re-merges the very
rows a tall icon reaches across.

**The general lesson:** when a layout is *inferred* from an image, infer it
from the image. A number you typed because the picture looked regular is an
assumption with no error bar, and the one cell that breaks it is the one the
artist cared enough to draw bigger. If you must hardcode, assert: this tool
refuses to run unless the gutters yield exactly 3 columns and exactly 3 rows
per column, and prints every cell's size so a straddle is visible in the log.

**Receipt:** v2.3.2377 — `tools/ui/slice_eyewear_thumbs.py`, and the recut
`laser-glasses` and `golden-monocle` thumbnails in that commit.

**Related:** §55-§58 (the rest of the eyewear import pipeline).

---

## 60. Freeing height to move the thing below it down (v2.3.2378)

**The move that looks right:** a panel at the bottom of a full flex column is
covering the art above it. There is dead space inside that panel. Delete the
dead space, the panel gets shorter, and — since it is pinned near the bottom —
its top edge drops. Problem solved.

It is not. In a column with no slack, every pixel you free is immediately taken
by the flexible items ABOVE the panel, so the element above and the panel move
down *together* and the overlap is exactly what it was. In the creator's left
column it is worse than neutral: `.bt-cc-stage` is the one flex-shrinkable
child, and it grows into the freed pixels — its `scale(2)` visual box hangs
half its layout height below its layout box, so a taller stage means a *longer*
overhang. Measured at 390x664, freeing 15px moved both edges down 15px and left
the boots covered by the same 28.7px.

**What actually moves them apart is space BETWEEN them** — `margin-top` on the
lower element. And that margin is not free either: it is taken from the same
flexible items, so on a short screen the character shrinks and on a tall one he
slides up into the logo. Spending it without funding it just moves the cost
somewhere the owner cares about more.

**The rule, for a full flex column:**

- freeing height changes the column's *total*, never the *gap* between two
  siblings;
- a margin changes the gap and charges the total;
- so do both, equal and opposite: reclaim N pixels of genuinely dead height,
  spend N as margin. The arithmetic cancels, nothing else moves, and the gap
  opens by N. Reclaim less than you spend and the flexible child pays the
  difference — quietly.

**How to tell you have got it right:** assert the thing you were protecting,
not just the thing you were fixing. `mp-ccfeet` checks the boots are clear AND
that the character did not get smaller AND that he was not pushed into the
logo, because a fix that pays out of either of those pockets turns the first
assertion green on its own.

**Receipt:** v2.3.2378 — the `.bt-cc-col-left>.bt-cc-cluster` margin block in
`src/styles/game.css` and `tools/qa/mp/mp-ccfeet.mjs`.

**Related:** the same file's v2.3.2361 note on a `>` selector that stops
matching and fails silently — the margin here had to be declared on
`.bt-cc-col-left>.bt-cc-cluster` (0,2,0) rather than `.bt-cc-cluster` (0,1,0)
for exactly that reason.

---

## 61. A still-frame assertion cannot see a frozen animation (v2.3.2384)

**The move that looks right:** the harvest button has coverage. `mp-harvest`
asserts the gesture window opens, that the button reads `CHOP`, that the
painted axe strip is on its face with the right URL, and that no tool floats
in the world any more. Four assertions, all green, all about the thing that
was broken.

**Why it is wrong:** every one of them reads **one frame**. The defect was
that there is only ever one — `ex.cueFrame01` is written in exactly one place
(`ExtractionSwipeLayer`'s `onPointerMove`), so with no thumb on the glass the
tool strip sat on cell 0 forever and the character froze with it. A frozen
animation passes every single-frame check ever written about it, because each
frame it shows is a legal frame. The suite was not weak about the wrong thing;
it was measuring a property (which cell, which URL, is it visible) that is
true of both the working and the broken build.

**The tell:** an assertion about something that is supposed to MOVE, whose
evidence is a value read once. If you cannot say which two readings would
differ, the check cannot see motion.

**Do instead:** sample over time with nothing touching the page, and assert on
the DIFFERENCE — how many distinct values appeared, and over what range. Both
halves matter and they fail separately: `mp-gcue` asserts the strip takes at
least three distinct positions AND that it reaches cell 5+, because a strip
clamped to its first four cells (the real, separate `Math.min(3, …)` bug next
door) is perfectly distinct while still unable to show the strike land.

**Related:** §52's lesson in the same shape — a check that passes on both the
fixed and the broken build is not coverage, whatever it is named.

---

## 62. Sizing a moving glyph's travel by its anchor point (v2.3.2384)

**The move that looks right:** the finger cue is placed by a transform, so its
position is `(x, y)`. Keep `(x, y)` inside the disc across the whole cycle —
`hypot(x - 50, y - 50) <= 40` at 64 sampled phases, green — and the cue stays
on the button.

**Why it is wrong:** `(x, y)` is the glyph's ORIGIN, not the glyph. This one
is a round-capped stroke running back from the origin with a knuckle dot
behind that: about 14 units of the drawing live on the far side of the point
being measured, and it ROTATES, so which side that is changes every
half-cycle. The capture showed a third of the finger hanging off the rim at
ten o'clock while the assertion said it was 4 units inside.

**The tell:** a containment check whose only term is the transform's
translation. Anchors, `text-anchor`, `dominant-baseline`, a sprite's
`anchor.set`, an SVG `<g transform>` — all of them mean the coordinate you
placed is not the extent you get.

**Do instead:** export the glyph's own reach as a named constant next to the
geometry (`CUE_REACH`), size the tracks against it, and have the pin add the
same term. One number, two readers, so a redrawn glyph cannot make the layout
maths quietly wrong. And LOOK at a real capture: the arithmetic said this was
fine and a 340x380 screenshot said it was not, in about a second.

**Related:** §60 — same session, same lesson. Reasoning about layout without
measuring the rendered result is how both of these shipped.

## 63. Measuring "the south view" in a creator that opens on southwest (v2.3.2390)

The owner reported the **south idle** Thug Life glasses looking wrong. The
obvious way to check it headlessly is to open the character creator, put the
glasses on and measure the preview canvas.

That measures the **southwest** 3/4 view. `characterPortrait.js`'s `_DMAP`
falls back to `southwest`, and `BroTown.jsx` initialises `previewDir` to
`'southwest'` — the creator has never opened face-on.

This is worse than measuring nothing, because a 3/4 view of a pair of glasses
is *legitimately* asymmetric: the near temple arm is drawn long and the far one
short. `mp-ccshades`' first run reported the frame bowing up at both ends, with
the left end 13px higher than the middle — against art whose wedges had already
been removed. Two of the four failures were the art being fine and the view
being wrong.

**The tell** was that the "before" and "after" numbers were asymmetric (left
119, right 127) for a piece that is mirror-symmetric by construction. A
front-view measurement that comes back lopsided is measuring something other
than the front view.

**What to do.** `_PREVIEW_DIRS` is clockwise from `south`, and the preview
starts on its last entry, so exactly one forward drag step lands on south.
Then *prove* it landed there from evidence independent of the thing under
test — `mp-ccshades` measures the **bare body's** own left/right symmetry over
the head band, which has nothing to do with eyewear and reads 0.025 face-on
against a much larger number in any 3/4 view. Turning and asserting you turned
are two different steps, and skipping the second is how the first cut of this
shipped confident and wrong.

Related: §57 (a preview that does not reproduce every term of the placement
arithmetic is a second opinion, not a check).

## 64. An `overflow:hidden` box that stops fitting is a scroll container (v2.3.2391)

`.bt-name-modal` is `position:fixed; inset:0; height:100dvh; overflow:hidden`.
That reads as "this can never scroll". It is not what it means.

`overflow:hidden` clips and **removes the scrollbar** — it does not remove the
scroll *container*. The box is still programmatically scrollable, and the
browser scrolls it on your behalf whenever something inside it takes focus
below the fold. Reproduced: shrink the modal to 400px so its content no longer
fits, call `.focus()` on the ENTER button, and the whole creator scrolls 228px
off the top — logo at `-218px` — with **no way back**, because the same rule
sets `touch-action:none` and `overscroll-behavior:none` so no finger can drag
it down again.

This is reachable in production, not a lab curiosity: iOS resizes the *layout*
viewport for the keyboard in a home-screen install (`apple-mobile-web-app-capable`
is set in `src/index.html`), which shrinks `100dvh` and produces exactly that
too-small box.

**Two consequences.**

First, `overflow:hidden; overflow:clip` — in that order. `clip` creates no
scroll container at all, so the shove becomes impossible; the duplicated
`hidden` is what iOS 14–15 keeps, since `clip` is Safari 16+ and this game's
floor is iOS 14. A bare `overflow:clip` would be **dropped** on those versions,
falling back to `visible` and spilling the layout — worse than what you started
with. Back it with a `scroll` listener that puts `scrollTop` to 0, for the
versions that keep `hidden`.

Second, and this is the trap proper: **"shrink the container to the visual
viewport" is the obvious fix for an iOS keyboard bug, and here it CAUSES this
one.** It was the first thing written for v2.3.2391 and it had to be thrown
away — it re-flows the column beautifully and hands you a 228px scroll
container in exchange.

Held by: tools/guards/traps-screens.test.mjs (tag 5324).

## 65. `getBoundingClientRect()` on a transformed element is not its layout box (v2.3.2391)

`.bt-cc-col-left>.bt-cc-stage` carries `transform:scale(2)`. So the stage's
`getBoundingClientRect().height` is **double** its layout height, and every
CSS rule you write — `min-height`, `max-height`, flex basis — acts on the
layout half.

Chasing the keyboard fix, three consecutive measurements came back reporting
the stage as "192px, unchanged" while a `max-height:96px` was demonstrably
applying. The rule was working; the ruler was doubling. The tell was that the
number never moved no matter what the CSS said — a measurement that refuses to
respond to the thing it is measuring is usually measuring something else.

Use `offsetHeight` (layout, untransformed) when you are checking whether a CSS
rule took, and `getBoundingClientRect()` when you are checking what the player
sees. They are different questions and on this stage they differ by 2×.

Related: §62 (sizing a moving glyph's travel by its anchor point) — the same
family of error, a number that is real but is not the one the question needs.

## 66. Probing a creator control that is empty until a trait is picked (v2.3.2396)

The owner reported the character creator's colour picker "dimming the colors
even when there's more room to display". The first probe written for it did
the obvious thing: open each of the eight trait tabs, measure
`scrollHeight - clientHeight` on `.bt-cc-colors-row`, report the overflow.

It came back **no overflow on any tab**, and that was very nearly the end of
a real bug.

`.bt-cc-colors-row` renders as `_colors || <div/>`. A fresh character is
`None` on every tab — there is no trait to recolour, so there are no
swatches, so the row holds a single empty `div` and cannot overflow anything.
The probe measured eight empty boxes and truthfully reported that none of
them was too small.

Pick a real option first (click `.bt-cc-strip > *[1]`, wait for the recolour)
and the numbers arrive: Hair, 13 swatches, 150px of content in a 75px box —
**75px hidden, with 261px of empty panel below it.**

The general shape: **a UI probe that finds nothing has two explanations, and
"the bug is not there" is only one of them.** The other is that the probe
never got the control into the state the bug lives in. When a report comes
with a screenshot, the screenshot is a state description — match it before
believing a null result. This one showed a *chosen* hairstyle with its
colours under it; the probe was looking at 'None'.

Guard for it in the test, not just in the probe: `mp-ccsize.mjs` §5 asserts
`swatches > 6` **before** it asserts `hidden <= 2`, so an empty row can never
pass the overflow check by having nothing to overflow with.

Related: §61 (a still-frame assertion cannot see a frozen animation) — the
same family, a measurement taken in a state that cannot show the defect.

## 67. A synthesised gesture proves the handler, not the reachability (v2.3.2413)

The owner, trying to open the test panel: *"The long press on zone name to open
admin key isn't working."* It could not work, and never had — the gesture
shipped broken at v2.3.2240 and stayed broken for 173 versions with a green
test asserting it worked.

```css
.bt-zone-header        { … pointer-events:none }   /* so the world stays touchable */
.bt-zone-header__logout{ … pointer-events:auto }   /* re-enabled */
.bt-zone-header__title { … }                        /* NEVER re-enabled */
```

The title was not hit-testable, so a finger's press landed on the world behind
it, `onPointerDown` never fired, and **the only door to the owner's test panel
did not exist.**

### Why the test could not see it

`mp-devpanel.mjs` asserts *"a 1.2s press opens the test panel"* and was green
throughout. It pressed like this:

```js
el.dispatchEvent(new PointerEvent('pointerdown', {...}));
await sleep(1200);
el.dispatchEvent(new PointerEvent('pointerup', {...}));
```

**`dispatchEvent` does not hit-test.** It hands the event straight to the
target, so `pointer-events:none`, an overlay, a zero-size box, `visibility:hidden`
— none of them can stop it. The test proved the *handler* was wired. It could
not prove the *element was reachable*, which was the only thing in doubt.

The bitter part: that file's own header says it exists to catch "a panel that
is perfect and unreachable — the same class as an ability whose client
whitelist has no entry, which this repo has shipped four times." It was written
for precisely this bug and was structurally blind to it.

### The rule

**A gesture test must go through hit testing.** Drive it with real input at
real coordinates (`page.mouse.move` / `.down` / `.up`, or `page.touchscreen`),
and assert **the outcome** — did the panel open — not that the helper returned
without throwing. `dispatchEvent` is for unit-testing a handler, never for
proving a control is usable.

### Two measured things worth keeping

**The threshold drifts.** The 1.2s is a `setTimeout` competing with the game
loop, so a heavier frame delays it: at the harness's 1000x780 default a 1500ms
hold releases *before* it fires, while 2200ms does not. Tests hold 2000ms.
On a real phone this means the hold needed can exceed the nominal 1.2s — worth
remembering the next time a hold-to-open "doesn't work".

**"Pressed" and "open" are different moments.** The panel is a lazy `import()`,
requested at the threshold and painted a few hundred ms later (~2.5s under a
heavy frame). Poll for the panel; a fixed sleep passes on a warm chunk and
fails on a cold one.

Related: §61 (a still-frame assertion cannot see a frozen animation) and §66 (a
probe measuring a control in a state that cannot show the defect) — all three
are tests that ran, passed, and never touched the thing that was broken.

## 68. "An ancestor's `touch-action:none` blocks a descendant scroller" (v2.3.2414)

**Tempting:** `.bt-paint` is `overflow:auto` with no `touch-action`, sitting
inside `.bt-name-modal{touch-action:none}` (game.css). At 390x664 its content is
728px in a 635px box with **Done below the fold**. Every sibling scroller in
that modal — `.bt-cc-strip`, `.bt-cc-colors-row` — explicitly re-allows `pan-y`,
and the modal's own rule says why (v2.3.738: "the rail and sheet re-allow pan-y;
everything else is taps"). So the panel is unpannable and Done is unreachable on
the primary platform. That reads as an airtight chain, and it was written up as
a confirmed live bug in a session brief.

**Wrong.** The intersection walk for a pan stops at the **scroll container that
will perform it**; elements above that container are never consulted. Measured
with real `Input.dispatchTouchEvent` drags against the built client: a drag on
`.bt-paint-note` takes `.bt-paint.scrollTop` from 0 to 102 of a possible 103,
with `.bt-paint`, `.bt-name-modal`, `body` **and** `html` in the chain and three
of those four set to `touch-action:none`. The panel pans fine.

**The tell** was that the two facts never actually met: "the ancestor says none"
and "the box overflows" are both true and neither implies the other. Nothing in
the chain had been tested against a finger. A rule about gestures is testable
with gestures — `Input.dispatchTouchEvent` through CDP goes through the same
compositor logic a device does. (Do NOT reach for
`Input.synthesizeScrollGesture`: it scrolls nothing in this headless build, so a
probe built on it passes while proving nothing.)

**The corollary, which is the useful half.** The only places a `none` can kill a
pan are the scroll container itself and the elements *between it and the
finger*. That is why `.bt-bodyink-cv` and `.bt-paint-grid` carry
`touchAction:'none'` inline and it works — they are under the finger — and it is
why `PlayerPaint.jsx`'s header note about touch-action is describing the
**canvas**, not the panel. A reader who applies that sentence to `.bt-paint`
ships the bug this entry is about.

**What was actually wrong in that panel**, found while disproving the above:
`.bt-paint-sideswitch` — the Front/Back control the owner asked for by name —
had **no `grid-area` at all**. `.bt-paint` is a grid, so it auto-placed into an
implicit row after every named one: measured `offsetTop` 708 in a 738px content
box, below the tool rows, below the palette, below Done, and off the panel's own
fold. Its own comment had said "it sits under the tabs" since v2.3.2150.
Wrapping it and the tabs in one `.bt-paint-head` cell fixed it and took the
landscape overflow from 24px to 0.

**Receipt:** the drag matrix and the v2.3.2414 note on `.bt-paint` in game.css;
`mp-ccink.mjs` §7 (which says out loud that its Chromium drag pins the *wrong*
direction rather than proving an iOS fix).

Related: §64 (an `overflow:hidden` box that stops fitting is a scroll
container) — the same panel, the same family of error: a scrolling behaviour
inferred from a declaration instead of measured.

---

## 69. A WebSocket wrapper that drops the statics silences every send (v2.3.2418)

### The move that looks right

To test a client against a worker that does **not** advertise some capability,
the honest way is to strip it off the wire rather than poke a client field — an
init script wraps `window.WebSocket`, deletes the key from `state_sync`, and
hands the message on:

```js
const RealWS = window.WebSocket;
window.WebSocket = function (...a) {
  const ws = new RealWS(...a);
  ws.addEventListener('message', (e) => { /* rewrite e.data */ }, true);
  return ws;
};
window.WebSocket.prototype = RealWS.prototype;
```

Incoming messages arrive rewritten. The page joins, draws, and reports the caps
you expect. It looks like it works.

### What actually happens

`wsClient` guards **every single send** with

```js
if (!ws || ws.readyState !== WebSocket.OPEN) return;
```

— eight sites. `WebSocket.OPEN` is a **static on the constructor**, and the
wrapper above is a fresh function that has none. So it reads `undefined`, the
guard is true forever, and **every client→server message is dropped in
silence**. Nothing throws. Nothing logs.

The failure is worse than a dead page, because the page is not dead: incoming
traffic is untouched, so the bro joins, the world paints, monsters move, caps
arrive. Only what the *test* tries to do — accept a quest, walk to a zone,
forge a weapon — goes nowhere. It reads as "the fixture is flaky", and the
round quietly skips itself instead of answering the question it was written to
ask.

### The rule

**A constructor wrapper must carry the constructor's statics.** One line:

```js
for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) {
  window.WebSocket[k] = RealWS[k];
}
```

More generally: `prototype` covers what instances can do; it says nothing about
what the constructor itself carries, and a guard reading `Ctor.SOMETHING` is
looking at the half you replaced.

### How to notice it in one step

A scenario using this pattern that ends up somewhere it did not ask to be —
still in town, no weapon, `serverDriven: false` — has a send problem, not a
timing problem. Adding retries will not fix it, and six retries that all fail
identically is the tell.

Related: §67 (the test ran, passed, and never touched the thing that was
broken) — same family, one layer down.

Held by: tools/guards/traps-test-tools.test.mjs (tag 5323).

---

## 70. The portrait does not apply the game's facing rule (v2.3.2422)

**Tempting:** `artForFacing` (playerSkins) is the single place that decides
which drawing a facing shows — chest for south, `tattooBack` for north, face
for south, `tattooHeadBack` for north, the arm always. Its own comment says it
lives inside `bodySheetKey` and `buildBodySheet` "rather than at the call
sites", so that the key and the bake cannot disagree. So a preview only has to
say `dir:'north'` and the right drawings come with it.

**Wrong, and it fails silently in the one direction nobody checks.**
`drawCharacterPortrait` builds its `_bodyArt` inline and hands it straight to
`recolorBodyToCanvas`. It never calls `artForFacing`. A portrait facing north
stamps whatever the caller put in `tattooArt` on the back of the torso — and
what the caller usually put there is the FRONT drawing.

**Which is worse than it sounds, because "unset" is not "nothing."** The caller
contract is `opts.tattooArt !== undefined ? sanitize(opts.tattooArt) :
inkedArt('tattoo')` (characterPortrait.js:575). Leaving a slot out means "read
this device's own store", so a pane that names only the canvas it is editing
gets every OTHER canvas from the live store — correct facing south, and facing
north the two canvases that specifically do not show. That is exactly how the
tattoo editor came to paint a chest tattoo on a back for two versions: `side`
turned the little worn preview round from v2.3.2150, `tattooBack` had no branch
in its table, and so the preview stamped `inkedArt('tattoo')` on the back and
never once showed a back stroke.

**The fix has to be a rule, not more rows.** Naming the two back canvases in the
table is not enough: the leak returns whenever a THIRD canvas is being edited.
On the Body screen your finger moves the canvas (v2.3.1994), so with Back
selected and an ARM chosen, neither back branch fires and the torso slot falls
back to the store again. What closes it is a facing rule applied after the
table — if this pane faces north, any torso/head slot still unset takes its
back canvas — which is `artForFacing`'s own mapping, restated where the portrait
can see it. Removing just that rule, with both back branches intact, is a
mutation the arm assertion in `mp-bodyink` catches and nothing else does.

**The tell:** two things that are separate everywhere else — the store, the
walking character, the wire — were identical in exactly one place. When a pane
is the only surface that fails to distinguish two values, suspect the pane's
inputs, not the values.

**Receipt:** `PlayerPaint.jsx` `WornPreview`'s branch table and the `side ===
'back'` rule under it; `BodyInk.jsx`'s composite; `mp-bodyink.mjs`, which inks
front canvases blue, back-only canvases green and the arm pink so that a pixel
says whose drawing it is.

## 71. Counting a stamped colour by how close it is to the palette (v2.3.2422)

**Tempting:** to prove a drawing is on screen, pick palette index 5, stamp it,
and count pixels near `#f2c94c`. The palette is exact and the canvas is
nearest-neighbour, so the ink should arrive as itself.

**Wrong: the stamp is modulated by the sheet underneath it.** The same
`#f2c94c` (242,201,76) stroke lands as anything from 240,190,78 in the light to
197,128,73 in shadow. A tolerance wide enough to hold that range also holds
SKIN — 197,128,73 is a skin tone — and a tolerance narrow enough to exclude skin
loses most of the stroke. Measured: on the front the near-match found 291 of
755 changed pixels; on the shaded back it found **0 of 1149**, and reported a
drawing that was plainly there as absent.

**Choose a colour by what the figure cannot be, not by what the palette says.**
Blue (`#3f7fd0`) shades down to a third of its value and the blue channel still
leads, which no skin tone does. Pink (`#d76ba8`) survives as "green is the
lowest of the three", which is likewise not a skin ordering. That gives a test
that can name WHOSE drawing a pixel is rather than only that something is
painted — front canvases blue, back-only canvases green, the arm pink — and
each assertion then separates one thing.

**Related, and the same mistake in a different coat:** an assertion that reads
0 against a baseline of 0 passes and proves nothing (§66). Both halves of this
scenario hit it — once when the "back" reading was 0 because the counting was
broken, and once when the face section's separation check compared 0 blue
against 0 blue because the palette had been left on green from the section
above. Print both numbers in the assertion text. `(0 before, 0 after)` is
visible in a passing run; `passed` is not.

**One more, for anything that aims at a canvas:** an aim captured before a
click can be stale in X as well as Y, because Playwright scrolls a control into
view before clicking it and `.bt-paint` scrolls horizontally. Measured: clicking
the Back switch slid `.bt-bodyink-cv` 67px left, so a tap aimed at an arm landed
on the torso and reported the wrong canvas — which reads exactly like "the back
view cannot reach the arms", and is not. Re-read the box after any click.

Related: §66 (a probe that finds nothing has two explanations) and §65 (a
measurement that is not of the thing you think it is).

---

## 72. "There is no region to hit-test against" — said of code, believed of the art (v2.3.2430)

**Tempting:** the body's drawn regions come from `recolorBodyToCanvas`, which
classifies skin, torso and trousers out of the sheet's own pixels and reports a
grid per region. The shirt print is not on the body sheet at all — it is stamped
onto a separate garment sprite by `composeShirt`/`stampShirtArt` — so the shirt
genuinely cannot be drawn on the character, and the editor has to stay a flat
16×16 grid. That reasoning is in the repo, written down at v2.3.2416 as the
stated reason the shirt was the one editor left on an abstraction:

> a shirt print is stamped on a different sheet with no region to hit-test
> against, so there is nothing for a touch to hit-test against there yet.

**Wrong, and the code disproving it is the code the sentence is about.**
`stampShirtArt` computes, per frame, the exact box it fits the 16×16 grid into
(`chestBox` → `ox, oy, cw, ch`) — it has done since v2.3.1938. It had no
*report*, which is a different thing from having no *region*. Adding six lines
that push the box it already has, in the record shape `stampRegion` already
uses, made the shirt hit-testable with no new geometry anywhere: the surface,
the cell mapping and every tool worked unchanged the first time it ran.

**The tell is grammatical.** "There is no region" is a claim about the art.
"There is no region *report*" is a claim about a function. The note conflated
them, and a later reader — me — inherited the stronger claim for free. When a
comment explains why something is impossible, check whether it is describing a
property of the data or a gap in the code; those decay very differently, and
only one of them is a reason.

**Two details that made it drop in rather than fight:** the shirt layer is drawn
through the identical `ctx` transform the body was, so `__btGridXform` maps both
with no second matrix; and the report has to keep the measuring pass alive for a
BLANK drawing (`if (!artHasInk(art) && !report) return`), which is the same rule
the body regions needed at v2.3.1965 and for the same reason — keyed on ink
alone, the first mark can never be made.

Related: §70 (the portrait does not apply the game's facing rule) — the same
family, a claim about the renderer that was true of one path and assumed of all
of them.

## 73. A second bake site does not inherit the first one's arguments (v2.3.2429)

**Tempting:** the player's drawings are handed to `recolorBodyToCanvas` by
`getBodyFrame`, which every pose goes through. So a tattoo is on the body in
every pose, and a new pose gets it for free.

**Wrong for every pose the figure is REPLACED in.** A sword swing and a raised
shield do not animate the body — they hide it and draw a stand-in cut from
separate authored sheets (`sword-<dir>-body.png`, `bow-<dir>-body.png`), and
those sheets are baked by their own loader in `effectsRenderer`, which calls
`recolorBodyToCanvas` a second time with its own argument list. That list had
skin, pants and shoes and stopped: the ninth argument, the drawings, was never
passed. So every tattoo, print and pattern was on the walking body and gone the
instant you raised a shield — which is exactly when somebody is looking at you.

**This is the third time the same site has been caught short.** v2.3.1788 found
it one argument over ("the attack stand-ins wear the WALKING skin") and
v2.3.1710 found the same class on the cook and the fire-lighter. The shape is
always identical: a property is added to the body pipeline, every caller of
`getBodyFrame` gets it, and the bakes that are NOT callers of `getBodyFrame`
silently do not.

**The rule:** when you add a per-player property to the body bake, grep for
`recolorBodyToCanvas` rather than for `getBodyFrame`. There are two call sites
and only one of them is the one you are thinking of.

**And two things that come with it, both of which the walking body already
does.** The stand-in must run `artForFacing` for its own sheet direction, or a
north-facing stand-in wraps the chest tattoo round onto the back; and the three
facings drawn by flipping a base sheet need a second, pre-flipped bake, or the
design reads backwards there — the owner's own report on the shirt at v2.3.1938,
"Your smiley face rotated the opposite direction". Bound the second bake to
players who have actually drawn something and to directions the facing map
actually mirrors, or it is memory nobody can see on the platform this game is
built for.

**A fourth time, and not an argument (v2.3.3640).** v2.3.3010 taught the
walking figure that greaves alone hide the plain legs (maskedBake.js
`_legsOnlyClamp`). The sword and bow stand-ins draw the greaves' OWN strip over
a bare body baked here, and their two legs are not drawn in the same place, so
every swing and shot in greaves showed the body's trousers and boots beside the
steel (mp-ghostaudit). Same rule, wider: whatever the walking figure is taught
about what shows under its gear, the stand-ins are a second figure that has to
be taught it too (`_clampLegsUnder`, mp-standinlegs).

**A fifth time, on the gathering stand-ins (v2.3.4037).** The owner: "Shoes
and patterns aren't showing while hoeing." The farmer, the lumberjack, the
cook and the fire-lighter are baked by `_standInBake` (playerSkins), not by
`recolorBodyToCanvas`, and when v2.3.3146 taught them your trouser and boot
COLOURS it stopped there: the trouser pattern, the shoe pattern and the
trouser print stayed on the walking body only. Grep `recolorStandInSkin` too.
And whatever a stand-in's bake carries is part of the figure, so it joins the
figure's key (`_standInColourKey`) or a peer is handed somebody else's
patterns (§189). (docs/specs/gathering-look.md section 8; mp-farmanim,
mp-gatherlook.)

## 74. Reading a live server monster's health as the whole answer (v2.3.2435)

**Tempting:** in a server zone the client never touches monster health — every
`m.curHp -= dmg` in `projectiles.js` and `monsterCombat.js` sits behind
`if (!S._serverMonsters)`, and the number is written only by the tick
(`wsClient` `localM.curHp = md.hp`) or by `monster_hit`'s authoritative hpPct.
So a fall in `curHp` is the worker's own word that the hit landed, and no fall
means it did not. The first half is right — it is what `mp-hitreal` scores on,
and it is a far stronger signal than a local fixture's HP. Reading the second
half as its inverse is wrong three separate ways.

**A refusal the game is supposed to make reads exactly like a dropped hit.**
The snowman's burrow is started by the WORKER's own AI mid-fight (`index.js`
v2.3.2221 `_startBurrow`), and while he is a `pile` the server denies all
damage (`_monsterDamageable`) and the client's own test treats him as
intangible. A monster that was a fair target when the shot left can be
untouchable when it arrives: the row reads `hp 24 -> 24` with every orb
registered client-side, which looks precisely like a worker dropping
legitimate damage. Read `m._burPhase` (from the tick's `ph`) at SETTLE time,
not only when the target is picked. Note the phase: `dig` is deliberately NOT
invulnerable — "entering has to cost something" — only `pile` is.

**And the client can land a hit without sending `monster_damage`.** The bow
special has two damage paths: the planted arrow's 500 ms client timer, which
sends ordinary `monster_damage`, and then the detonation — `arrow_blast`
(`arrowblast.js` v2.3.2279), the one damage message on this worker that carries
a COORDINATE instead of a monster id, precisely because the moment it settles
exists only in the browser. Elemental hits add a second door: the status they
leave keeps ticking server-side with nothing further on the wire. So "every
attempt sends one message" is not a sound assertion and fails working weapons —
three rows of `mp-hitreal` settled five hits against four sends. The sound
assertion is the inverse: no attempt where the client registered a hit and the
worker settled **nothing**.

**A moving target is allowed to be somewhere else.** Against a pinned fixture
100% is the only correct answer. Against a monster the worker moves, a
projectile fired at where one IS can arrive where it is NOT — measured at 41 px
of purely sideways travel on a 27 px slime during a 190 px bow shot. Asserting
100% there fails a correct engine about once a run. Excuse a miss only when the
target crossed the LINE OF FIRE by at least its own body radius (a monster
charging straight at you closes fast and dodges nothing), and never for melee,
whose arc resolves instantly and has nothing to outrun.

**Two more in the same family, both of which cost this file a whole run.**
`S.currentZone === z` is the START of a zone transition, not a populated zone —
the monsters arrive on a snapshot after it, so waiting for the name and then
sleeping finds an empty world (`srv:true, n:0`) and reads it as a zone with no
monsters in it. And a headless client **logs itself out after two idle
minutes**: `wsClient.idleLogout` (v2.3.1913) measures idleness from
`_lastInputAt`, stamped by real window-capture touchstart/pointerdown/keydown/
wheel, and a scenario driven through `page.evaluate` stamps none of them however
busy it looks. At 120 s the page closes its own socket with code 4006 and stops.
From the inside that is not an error: the player freezes, `fire` reports "never
fired", the worker releases the playerState so every hit is refused, and three
zones read as broken weapons. Press a real key on a loop, and READ
`S._realtimeStatus` per row rather than inferring it from the zeros.

**Receipt:** `tools/qa/mp/mp-hitreal.mjs` and the notes it carries at each of
these lines; `server/src/arrowblast.js`; `server/src/telegraph.js` `_startBurrow`;
`server/src/combat.js` `_monsterDamageable`; `src/networking/wsClient.js`
`idleLogout`. The general shape, and the reason all six landed in one file: a
fixture answers "does the hit test work", a live zone answers "did this attempt
land", and every mechanic the worker owns sits between the two. Each of these
failures looked exactly like the bug being hunted.

## 75. A gate that waits for the assets is not a gate that waits for the server (v2.3.2439)

**Tempting:** the loading screen already holds until everything is ready —
`IntroVideo` awaits `preloadPlayerAssets()` and only then lifts. CLAUDE.md
calls this the animation-preloading law. So by the time a player sees the
world, the game is ready.

**It waited for the art. It never waited for the server.** Nothing between
page load and the world being on screen checked that a `state_sync` had
arrived, and the overlay carried a 20-second safety cap that lifted it even
when nothing at all had loaded. So when the game room stopped answering joins
in September 2026, every player still walked into a world — the client-local
remnant, with no capabilities, local monsters, the legacy six-tile Points grid
and combat levels reading 0. The owner reported "zeros for combat primary
skills", "old menus" and "offline legacy stuff", and a full day went into
chasing a capability *flag*, because a missing `caps.prog3` and a missing
server look identical from inside the client. The room was simply not there
and the client had covered for it.

**The tell was in the report all along.** "Old menus" — plural. One flag
switches off one system. Every system at once is not a flag; it is no
`state_sync`. The second tell was the admin panel's own request to the same
Durable Object timing out: two unrelated things not answering is the thing
they share not answering.

**The rule:** an online-only game reveals its world on exactly one signal —
the server saying it is ready — and covers it again the moment that stops
being true. `serverReady.js` is that signal: the loading screen awaits it
beside the assets with NO cap of its own; a `state_sync` without the required
caps is retried rather than obeyed; a dropped socket veils the world after a
short grace. The legacy client-local paths are still in the tree, but a player
can no longer be standing in them.

**And the sharp edge, which is why the required list is a registry.** Pages
deploys the client before the worker deploys. A cap that the client *requires*
in the same PR that *introduces* it keeps every player at "connecting" until
the worker catches up — or forever, if that deploy failed. precheck's
`ready-caps` check refuses the push unless every required name is already in
the base branch's caps literal. Never require a cap you just added.

Held by: tools/guards/traps-wire.test.mjs (tag 5762).

## 76. "It's wrapped in try/catch and fire-and-forget, so it can't block anything" (v2.3.2438)

**Tempting:** the daily economy snapshot is kicked from the join handler as
`this._metricsMaybe(now).catch(() => {})` — not awaited, errors swallowed —
and the oplog prune is "best-effort" inside its own try/catch. Neither can
fail a join, so neither can hurt one.

**Neither can fail a join. Both can stop the room.** A Durable Object holds
its input gate closed for the whole time any handler is awaiting storage
(handoff rule 9). "Fire-and-forget" only means the *caller* stops waiting;
the object still runs every storage await in that chain before it delivers
another event. So `_economySnapshot`'s single `storage.list({prefix:'rpg:'})`
— every player blob ever written, values included, guests and throwaways
too, never pruned — and `_opPruneMaybe`'s list-everything-then-delete-one-
at-a-time both froze the room for as long as they took, and nothing they
were wrapped in could shorten that. Worse, the snapshot only marked itself
done on success, so a table that had grown past what one `list()` returns
comfortably retried every 60 seconds, forever. The owner's flags request
timed out "several times"; their join never got its `state_sync`; the client
fell into the offline legacy game and the day went to chasing a flag.

**The rule:** on any path the room serves from — a join, a message, a tick
slot — an unbounded `storage.list()` is a stall, whatever it is wrapped in.
Housekeeping that walks a prefix is a *job*: one bounded page per tick slot,
a cursor carried in memory, deletes batched (the runtime takes up to 128
keys per call), and a throw that backs off rather than retrying next slot.
Never on the join path at all — a join starts the tick, and the slot follows.
The second thing to check when the room "isn't answering" is how big the
prefixes have grown since the code was written: the code was months old; the
data was new.

Held by: tools/guards/traps-saves.test.mjs (tag 5761).

## 77. A `busy` flag over a fetch with no timeout is a dead panel (v2.3.2440)

**Tempting:** the operator panel disables its buttons while a request is in
flight (`disabled={busy}`), and clears the flag in the fetch's `finally` so it
can never be left set. Every failure the surface can produce — 401, 404, no key
configured, an old worker — has its own message. Nothing is silent.

**Except that `fetch` has no timeout.** A request the network swallows never
settles, so the `finally` never runs, so `busy` stays true forever — and
because `disabled={busy}` is on EVERY control, one stalled call takes the whole
panel down behind the single word "Working…", with no error and no way out but
closing it. The owner reported it as "I tapped the flags button and nothing was
happening", and they were right: the button was disabled. The careful set of
messages covered every case except the one where nothing comes back, which is
the case a phone on mobile data actually hits.

**And the request that killed it was not one they made.** The panel fires a
state refresh by itself on open. That automatic call shared the same `busy`, so
a round trip nobody asked for disabled a button somebody was pressing — and
wrote its own failure into the status line, greeting an owner who had just
opened the panel with "this worker does not have the test routes yet" about a
request they never made.

**The rule, in two parts.** Any fetch whose result gates a control needs a
timeout (`AbortController` + `setTimeout`; the point is not the duration, it is
that the promise ALWAYS settles). And a call the user did not initiate must not
be able to disable a control or write a message — give it a `quiet` path, or a
background probe becomes an unexplained dead UI. Report a timeout as a timeout,
too: "network error" sends someone to check their wifi over a request the
server simply never answered.

**Why the existing coverage missed it.** `mp-devflags` drives that same rail
end to end and is green — list, warn, clear, worker agreeing — because its
worker always replies. A hang is not a failure any real server hands you on
demand; the pin (`mp-devstall`) has to manufacture it with a route that accepts
the request and never answers. Twelve of its twenty-three assertions go red
against the pre-fix panel, and its captured panel text is character for
character the owner's screenshot.

Held by: tools/guards/traps-screens.test.mjs (tag 5324).

## 78. Freeing a gesture is not an invitation to put the old one back (v2.3.2542)

Three versions of one control in four days, and the middle one is the trap.

* **v2.3.2446** gave bow and staff a double-tap-and-HOLD guard on the right
  control, and took their shield BUTTON away — a hold has a direction, a
  button does not.
* **v2.3.2472** (owner decision D8) reversed all three parts together: the
  button came back, `shieldAimAngle` gained a nearest-monster rung to supply
  the direction, the hold was retired — and the freed double tap was given to
  the WEAPON SWAP.
* **v2.3.2542** (owner, after playing it) took the swap back off: *"Weapon
  swapping goes back to the LEFT joystick only."*

**Tempting:** the right double tap is unbound again, and the thing that used
to live there — the v2.3.2446 guard — is sitting right there in the git
history, one revert away. It even looks like a restoration rather than a new
feature.

**Wrong, and it is the one move the owner called out by name.** The guard was
not retired to make room for the swap; it was retired *because the shield
button replaced it*, and the owner is keeping the button. Put the gesture
back and there are two controls raising one shield through one classifier —
the backlog's §0.2 in as many words: *"Blast radius if done piecemeal: two
gestures on one classifier."* v2.3.2451 is what that costs: the drag that
aimed a held arc re-armed `autoAttack` with no new press, so
`monsterCombat`'s `if (S.autoAttack && S._shieldUp) dropShield(S, 'attack')`
read a rotation as an attack and the guard fell the moment the thumb moved.

**A bound gesture is not the goal.** The right half is the aim/attack
surface and every press on it already means something (tap: lock and swing,
hold: sustain, drag: aim, flick: special). Leaving the pair unclassified is
what makes the FIRST tap of any pair behave exactly like a single tap — which
is what the melee lunge depends on, since `maybeSwordDash` fires on tap one
and nothing may consume tap two on its way there.

**The pin:** `mp-bowshield` §6 and §6c assert the ABSENCE in both directions,
on both right-hand surfaces — no swap, no guard, including on a deliberate
tap-tap-and-hold, which is the exact shape a restoration would make work
again. A hand that re-adds the gesture goes red there rather than on a phone.

**CLOSED at v2.3.2576:** `QuestCoach.jsx`'s `blockRanged` lesson had told
players to *"double-tap Attack to raise your shield"* since v2.3.2269, and had
been wrong since v2.3.2472. It now reads *"With the bow or staff out, tap the
Block button to raise your shield"* and its mark rings `[data-shield]` instead
of the attack disc -- the copy and the anchor moved together, because naming the
Block button while ringing the attack disc is the same bug with better words.
The direction was the one this entry gives: the GAME was wrong, not the test.
`mp-questcoach` went 70/75 to 73/76.

**What that fix uncovered, and did NOT fix:** pointing those rows at the Block
button and pressing it with a REAL finger -- the first test in this repo to do
so -- found that the button raises the guard on `touchstart` and drops it again
on the compatibility `mousedown` that follows, because React 18 registers
`touchstart` passively and the handler's `preventDefault()` cannot suppress it.
Three rows of `mp-questcoach` are red on `main` for THAT reason now. It is a
combat bug, not a tutorial one, and it is §67 all over again: every other shield
test drives the button with `dispatchEvent`, which emits no compatibility mouse
events, and all of them are green.

Related: §0.2 of `docs/BACKLOG-TRIAGE-2026-09-14.md`, and
`docs/specs/control-redesign.md` §§11.1-11.2 and §12.1.

## 79. `S._engaged` is not "am I in combat" — it is "did I tap this one" (v2.3.2542)

The owner asked for Whirlwind to be limited to *"active melee combat only"*.
The client holds four facts that could answer that, and one of them is
literally named engagement: `S._engaged`, maintained by
`targeting.js:_updateEngagement`, whose own header says it *"begins at a melee
tap"* and ends when the monster you chose is dead or gone — *"kill it and you
are out of combat until you pick another."* That sentence reads like the ask,
already written down and already maintained every frame.

**It is too narrow, and it fails in the exact situations the ability is for.**
`_updateEngagement` arms `_engagedId` only from a lock with `src: 'tap'`, and
the only writers of that src are the two canvas tap-a-monster branches and
`handleRBtnPress` *promoting an existing lock*. So:

1. **Hold Attack through a kill.** The lock re-points to the next monster as
   `src:'auto'`, the dead one stops being holdable, and 1500ms later
   (`ENGAGE_GRACE_MS`) the flag drops — with the thumb still down and a pack
   still on you. That is the moment a player reaches for a whirl.
2. **Press before anything is locked.** Walking into a pack, the promotion is
   a no-op (no lock yet), no further press happens while the thumb is held,
   and the auto rule's lock is `src:'auto'` — so the flag is false for that
   whole fight.
3. **Desktop, always.** The mouse swing path never runs `handleRBtnPress`, so
   nothing arms the flag but a click landing within 40 CSS px of a monster's
   body centre — and `AbilityButtons` is `bt-desktop-hide`, so there is no
   greyed button to explain the refusal, only a popup.

**Why the hole was invisible.** `_engaged` had exactly one consumer,
`monsterCombat`'s auto-engage swing, and that one is gated `!S.autoAttack` —
it only matters when the thumb is NOT held, which is precisely the case the
hole does not cover. The first reader that matters *while* the thumb is held
is the one that found it.

**What to use instead:** `monsterLock(S)` (exported from `targeting.js` at
this version). For a melee player `updateTargeting` acquires it automatically
inside the 220px perimeter, holds it to the 275px hysteresis ring, re-points
it across a kill and drops it when nothing holds — so it is true for exactly
as long as a fight is under way, on every input surface, and it is the same
fact that lights the attack disc, so the player can see the condition.

`engagedStance()` is not the answer either: `autoAttack || a tapped lock` is
true while the thumb is down over an empty field ("any time", which was the
complaint), and anything gated on `autoAttack` greys the instant the thumb
LIFTS — which is when the player is reaching for the button.

And do not reach for the melee reach test (`dist − monsterMeleeHitRadius <=
GS_OUTER_RADIUS`, 72) that `monsterCombat` composes with `_engaged` for the
auto-engage swing: whirl's radius is **240**, so a 72px gate refuses the very
cast the move exists for.

**The pin:** `mp-rbutton` §C kills the monster that started the fight with the
thumb still down, then asserts the button is still live **while
`S._engaged` is false** — so re-pointing the gate at the flag goes red. §D
asserts the button is live on an `src:'auto'` lock that nothing ever tapped,
which is the desktop path.

Related: §61 and §66 (a measurement taken in a state that cannot show the
defect) — the first cut of the harness seeded `src:'tap'` by hand and so
could only ever exercise the one path that worked.

Held by: tools/guards/traps-fight.test.mjs (tag 5322).

## 80. A control run that still contains the fix (v2.3.2545)

**Tempting, and correct as a method:** to prove a new assertion really catches
the bug it claims to catch, take the fix back out, rebuild, re-run, and check
it goes red. That is exactly what should happen. It was done twice here and
**both runs came back green**, which reads as "the new guard is worthless" and
very nearly got a real guard deleted for it.

**What actually happened.** The edit that was supposed to remove the fix was a
string replace anchored on a comment that had been reworded an hour earlier. It
matched nothing, raised, and printed its traceback into a log that was not the
one being read. The `&&` chain after it went on to rebuild and re-run **the
fixed build**. Twice. The green was the fix passing its own test.

**The rule.** A control is not a control until you have READ THE CODE it was
built from. `grep -c` the line you removed and check the count went down; check
the exit status of the EDIT, not of the run after it. Every way a setup can
fail open — a replace that matches nothing, a patch that lands on the wrong
hunk, a build that quietly reuses a stale `dist/` — produces a clean run of the
thing you were trying not to run, and it produces it in the direction that
makes you doubt your test instead of your method.

**And when the control finally ran**, it said something worth keeping: with the
position flush removed, the worst of ten pickup asks waited **48 ms**
for a position the worker could judge it by, against **5 ms** with the flush
in. One ask would not have shown that — a single sample of "how long since the
last batched move" is a coin toss on a 33 ms boundary, and the first version of
this scenario asked once. Ten asks cannot all land on the same side.

**Related:** §28 (a test that reports "not found" is worse than no test) — the
same failure one level up: the harness is fine, the SETUP quietly did nothing.

## 81. A pairwise layout test that names its pairs (v2.3.2574)

**Tempting:** the combat buttons are all pinned through one shared helper
(`ctlColumn`, `leftCluster`), two suites measure them at six phone widths in
both orientations, and every clause of the owner's ask is a row. So the
crowding question is covered.

**It was not, and the number was 8px.** The Element Burst button
(`ElementBurstButton.jsx`, v2.3.1734) placed itself with its own arithmetic —
`right: 50 + discW + 10`, level with the disc's centre — which is `ctlColumn`
slot 0 to within two pixels, arrived at independently in a file that does not
import the slot map. Shield Bash sat one slot above it. Measured at v2.3.2574:
**8px of clear air at 390, 7px at 360, 12px sideways** — the tightest pair of
combat buttons in the shipped game, and well inside the "enough space ... for
not accidentally pressing the other one" the owner had asked for three times.

**Why two thorough suites could not see it.** Both asserted *named* pairs —
`whirl` vs `special`, `block` vs `bash`, everything vs the attack disc — because
each row was written to answer a specific owner message. `mp-btnlayout` even
had a Burst row, `"the Element Burst button does not overlap {name}"`, and it
was **green**: Burst does not *overlap* Bash, it sits 8px from it. An
overlap test cannot express crowding, and the one pair nobody thought to name
is the one that drifted. Worse, that row **skipped** at every width on its own
fixture — Burst needs an enchanted weapon at level 6+, so the button was never
on screen for the test that was watching it.

**The rule: floor the MINIMUM over every painted pair, not a list of pairs.**

```js
const named = [['Block', d.shield], ['Bash', d.bash], ['Whirl', d.whirl],
               ['Special', d.special], ['Burst', d.burst]].filter(r => r[1]);
/* every i<j, worst one named and printed */
```

A pair list encodes the asks you have already had; a matrix covers the one you
have not. And **print the worst pair's number even when it passes** — whether
30px is enough for a real thumb is a judgement only the owner can make, and a
bare `passed` denies them the chance (§71).

**Corollary for the fixture:** a display gate that hides the control makes the
row vacuous, so seed it. Burst's gate is `prog3CharLevel`, which is the **sum
of the three skill levels** (each floored at 1) — not `rpg.level`, and there is
no `prog3.lvl` field to set. `prog3.sk.sword.level = 6` puts the character at 8.
An assertion against an absent button is a green row proving nothing (§66).

**Receipt:** `shot-btnmove.mjs` prints the full gap table before and after;
`mp-abilslot`'s clearance matrix is the standing guard.

## 82. `onPointerDown` is not a touch guard (v2.3.2574)

**Tempting:** a floating button over a live touch surface needs its press to
stop there, so it carries `onPointerDown={e => { e.preventDefault();
e.stopPropagation(); ... }}`. Pointer events are the modern unified API — they
cover mouse and touch — so one handler is the tidy answer.

**Wrong: a finger fires `pointerdown` AND `touchstart`, as two separate
dispatches.** Stopping propagation on one says nothing about the other. The
Element Burst button had exactly this handler, which was survivable while it
sat over the attack disc, and became a live bug the moment v2.3.2574 moved it
over `[data-joyzone="L"]` — the full-height left half at z6, whose `touchstart`
begins a **walk**. The press would have fired the burst *and* walked the
player. `lM`/`lE` are bound to **WINDOW** (BroTown ~9345), so the touch does
not even need the zone element in its propagation path for the release and a
few px of slide to be read as a drag and a dodge.

**The shape that works** is the one `SpecialButton` has carried since v2.3.2472:
fire from `onTouchStart`, stop `onTouchEnd` and `onTouchMove` too, and use
`onMouseDown` — **not** `onPointerDown` — as the desktop door, or a single
finger casts twice.

**And it cannot be checked with a rect or a dispatched event.** The button's box
was always correct; it was the *consequence* of the touch that was wrong. Only a
real finger at real coordinates shows it, and only if the assertion checks
**both halves** — the ability fired, AND the player did not move (§67).

**Related:** §67 (a synthesised gesture proves the handler, not the
reachability) — same family: the event you dispatch is not the event the
browser would have sent.

## 83. `scrollWidth` cannot see a child that hangs outside its parent (v2.3.2595)

**Tempting:** the screen has an ellipsis detector — every leaf with text is
walked and `scrollWidth > clientWidth` reports anything that did not fit. Three
scenarios run it at three widths. So if something were being cut off, it would
be red.

**Wrong: that test only sees a box that outgrew ITSELF.** An absolutely
positioned child placed outside its parent's box has a perfectly happy
`scrollWidth` — its own content fits its own border box — and the parent, being
`overflow: hidden`, reports no overflow either, because the overflow was
*painted away*, not laid out. Both elements are individually content.

The points-column header shipped exactly this: the unspent-points pill was
`position:absolute; right:50%; margin-right:15px` so the icon could stay
dead-centre, and on a 58px closed strip its left edge landed at −5. The owner
saw it in a screenshot ("it shows clipped numbers for the other combat skills
and shared pool") after every assertion on that screen was green — the same way
`MELE1` / `MAGI1` were caught by LOOKING, at v2.3.2326.

**Overlap is a question about two boxes and so is containment.** Ask it about
two boxes: every leaf's rect against its column's rect (`mp-statcols`,
`outside`). Keep the ellipsis detector; it answers a different question.

**And the layout lesson under it:** an icon pinned dead-centre costs
`(badge + gap + half the icon) × 2` of width to keep the badge on screen, which
is 90px for a three-digit count. If the container cannot be that wide, the icon
cannot be dead-centre — centre the PAIR instead, and check the arrangement
(number left of icon, name under both) rather than one element's centre.

**Related:** §67 — both are "the assertion was green and the screen was wrong".

## 84. A declined tap can be the browser being right (v2.3.2595)

**Tempting:** the repo's own rule is that a QA tap must carry real drift,
because a synthesised gesture proves the handler and not the reachability
(§67), and 16px is the drift that makes `scrollTap`'s cancel path matter. So
every tap gets 16px, and when eleven assertions go red the screen must be
broken.

**Wrong: whether a drifted tap survives depends on where the SCROLLER is.**
`scrollTap` recovers a cancelled pointer only when the scroller did not move —
that is the whole rule (v2.3.2326: "the browser took a gesture that turned out
to be nothing"). Measured on an instrumented `[+]`:

```
  scroller at 0,  drift  8   pointerdown touchstart pointerup touchend   opens
  scroller at 0,  drift 16   pointerdown touchstart POINTERCANCEL ...    opens
  scroller at 0,  drift 24   pointerdown touchstart POINTERCANCEL ...    opens
  scroller mid,   drift 16   the scroller really scrolls                 declined
```

A scenario that scrolls a cell into view with `scrollIntoView({block:'center'})`
has parked the scroller in the middle on purpose, so a 16px drag there IS a
scroll and declining it is correct. Eleven red rows in `mp-statgrid` came from
assuming the opposite.

**So drift and scroll position travel together:** a small drift (8px, under the
cancel threshold) for a control that had to be scrolled to, and the sloppy
16px+ thumb on a row at the END of the scroll, where the drag is an overscroll
that moves nothing. Both are real gestures; only the second one tests the
backstop.

**Before filing a "tap does nothing" bug, log the events.** `pointerup` present
means the handler ran; `pointercancel` plus a moved `scrollTop` means the
browser scrolled and the screen is fine.

---

## 85. A `%` inside a custom property is not a share of the parent (v2.3.2596)

**Tempting:** the zone banner sizes everything off one token, so a breakpoint is
one line — `--zb-w` holds the banner's width and the ornament, the plaque inset
and the ornament's height are all `calc()`s of it. In landscape the banner
belongs to the world's width rather than the screen's, so the obvious override
is the obvious one:

```css
html[data-orient="landscape"] .bt-zone-banner{ --zb-w:min(64%,360px); }
```

**Why it is wrong:** a custom property holds an unresolved *token*, not a value.
`64%` is not computed where it is written — it is substituted into every place
the token is used and resolved against **that** property's own box. So
`width:var(--zb-w)` on the root resolved against the root's parent and was
right, while `--zb-orn-w:calc(var(--zb-w) * .26)` landed in the ORNAMENT's
`width` and resolved against the ornament's containing block, which is the root
the token was supposed to be describing. Measured, all four landscape runs:

```
  ornament width   60px   (intended ~93px)
  frame step       +360px per beat — POSITIVE, running backwards off the strip
  distinct beats   1
```

One distinct beat, which is a frozen banner: the failure arrives as an animation
that does not animate, not as a layout that looks wrong, so it is §61's shape as
well as this one.

**The tell:** a token that any derived value multiplies. The moment a custom
property is arithmetic rather than a final value, every unit in it must be
absolute — px, vw, vh, or another custom property that already is. A `%` or an
`em` in there is a promise the substitution cannot keep.

**Do instead:** name the thing the percentage meant. The landscape banner wanted
the world's width, and `--play-w` already carries it in px (BroTown's layout
pass sets it), so `--zb-w:min(calc(var(--play-w,100vw) * .64), 360px)` says that
and resolves identically wherever it is substituted.

**What caught it:** not the screenshots — the banner looked plausible in a still
at either size. `mp-zonebanner` samples the ornament's `background-position` over
time and asserts the number of DISTINCT values, and one value is one value
whatever the layout looks like.

**Related:** §61 (a still-frame assertion cannot see a frozen animation) — the
same defect, found by the same instrument, one layer down.

Held by: tools/guards/traps-screens.test.mjs (tag 5324).

---

## 86. A retired system that still ticks, announcing itself in the words of the system that replaced it (v2.3.2615)

**The report:** "I raised a combat level without leveling up any of my combat
skills which should be impossible (it also played the legacy level up)."

**The tempting move:** the owner is right that it is impossible, so a level was
minted that should not have been, so this is a server progression bug. Go and
read `_addCombatXp`, `_tryLevelUpFromBuildPoints`, `_handleBuildPointEarned`
and find where the level leaked in.

**Why it is wrong:** no level was minted, and the server was never involved.
Character level under prog3 is `Σ` the three trained skill levels
(`_prog3CharLevel`, mirrored by `prog3CharLevel`), `_recomputeMaxes` returns
straight into `_prog3Recompute` for any blob with a `prog3` field, and both
sides recompute it from the same sum. It genuinely cannot move without a skill
moving — measured on a real kill, `tools/qa/mp/shot-levelup.mjs`: the stat
crossed and the character level did not.

What the owner saw was the LEGACY T1 track, which the prog3 rebuild never
unwired. `distributeKillXpToBuild` still runs on every `monster_kill` with no
prog3 gate; a crossing still calls `pushStatIncreaseNotice`; and that raised
`{ kind: 'power' }`, which reached the old gold banner reading **LEVEL UP!**
over **Level 24**. `BUILD_LABELS` calls those five stats Melee / Bow / Magic /
Vitality / Stamina — the same words as the prog3 combat skills — and the banner
printed neither the label nor the word "stat". Under prog3 those stats buy
nothing at all: level, max HP, max stamina and max mana all derive from the
prog3 blob on both sides, and the notice's own benefit line computes
`maxHp - maxHp` and reads `+0 HP`.

**The tell, and it is general:** a report that something *impossible* happened,
where the impossible thing is *stated in words rather than read off a number*.
Before opening the system that owns the number, find out whether the number
moved. If it did not, the defect is in what was said, and it is usually an
older system still talking.

**The second tell:** a version-tagged replacement ("v2.3.2591 replaced the
level-up notification for lifeskills and combat") that branched on a whitelist
of kinds. Everything not on the list kept the old behaviour silently, and the
one kind nobody thought of is the one the owner met. The same shape as §81 — a
list encodes the cases you have already had.

**Do instead:** suppress the retired system's CLAIM, not its arithmetic. The
T1 stats still tick (they are the fail-open path for any blob prog3 adoption
could not produce, and a legacy character's tick is real), but
`pushStatIncreaseNotice` returns early on `prog3Live(R)` — the same guard
`awardWeaponXp` has had since v2.3.1660, twelve lines away in
`gameSystems.js`, for exactly the same reason. A dead counter announced
politely is still a dead counter announced.

**Receipt:** `tools/qa/mp/shot-levelup.mjs` drives one real `monster_kill`
through `window.__btDispatch` at a seeded threshold and prints two rows — a
prog3 character (crossed, level unmoved, **nothing shown**) and a legacy one
(crossed, level unmoved, banner reading `SKILL UP! / Melee Level 24`). The
before, captured on `origin/main` in a worktree, is in
`docs/archive/triage-2026-09-17/level-up-followup.md`.

**Related:** §61 (both rows are about ABSENCE, which no single screenshot can
assert); §81 (the whitelist that encodes the asks you have already had); §87 —
the SECOND mechanism behind the same owner report, found only because the first
answer was re-examined rather than defended. One report can have two causes, and
a plausible diagnosis that explains all the symptoms is not thereby the only
one.

---

## 87. A high-water seeded from localStorage, compared against a server-authoritative number (v2.3.2615)

**The shape.** `celebrateLevelUps` fires when `R.level > R._lastShownLevel`.
That high-water is seeded exactly once, at load, out of the blob in
localStorage (`BroTown.jsx`, v2.3.910 — "so the on-kill VFX fires only for
levels gained from here on"). The intent is right. The seed is taken from the
wrong copy: the authoritative level arrives from the worker seconds later, in
the join `player_state`.

**Why it looks fine.** On the machine you develop on, the stored blob is always
current, so the seed and the server agree and nothing ever fires. The defect is
invisible to exactly the person most likely to look for it.

**When it bites.** Any session where the stored copy is behind the server: a new
device, cleared data, a private window, a Login Key on someone else's phone —
and, the one that matters here, **a Cloudflare Pages PREVIEW URL**, which is a
different origin and therefore a different localStorage for every deploy. A
playtester living on preview links starts every session with the high-water at
its default and the server's real level above it, and the next kill or loot
pickup celebrates the whole difference as if it had just been earned. Measured
on a fresh context against `origin/main`: level 3, high-water 1.

**The tell, general form:** a "have I already shown this" marker initialised
from one source and compared against a number owned by another. If the two can
ever disagree at init, the marker is not a high-water, it is a guess.

**Do instead:** baseline at ADOPTION — the moment the authoritative value first
arrives — and only then. Not on every echo: later echoes carry the real changes,
and re-baselining on those mutes the thing the marker exists to trigger. The
one-shot flag belongs on the session (`S`), not on the persisted blob; a
persisted one would stop the next session baselining at all.

**Both halves need separate assertions**, or a fix that silences the spurious
celebration by silencing every celebration passes (§61): `shot-levelup.mjs`
asserts nothing is pending on a fresh join AND that a real skill level makes one
pending again.

**Related:** §86 — found in the same investigation, same report, different
mechanism. Two independent ways to announce a level nobody gained.

## 88. The control that would not go away was absorbing a tap that had nowhere else to land (v2.3.2617)

The owner: *"get rid of the vendor pop up button after you tap it because it's
staying on even when you're in the vendor marketplace menus."*

`.bt-interact-prompt` ("Enter VENDOR") was gated on PROXIMITY ALONE:

```js
nearBuilding !== null && BUILDINGS[nearBuilding] && <button className="bt-interact-prompt" …>
```

Entering a building does not move you — `enterBuilding()`
(`src/game/interactions.js`) sets the panel and never touches
`S.nearBuilding` — so the door stays "near" for as long as the panel is open.
The prompt is `z35 position:fixed` and the building panel is `.bt-inspect`
`z32` (`zLayers.js`), so it did not merely persist, it persisted **on top of
the marketplace the tap had just opened**. The owner's report is exact.

### The trap

Adding `buildingPanel === null &&` to that gate is the whole fix, reads as
obviously correct, and **broke entering the building at 390x844**.

The prompt opened the door on `onTouchStart` *and* on `onMouseDown`, both
calling `enterBuilding()`. On a phone a single finger fires both: React 18
registers `touchstart` **passively**, so the `e.preventDefault()` those
handlers called could never suppress the compatibility mouse events (§78
records the same primitive eating the shield button — raised on touchstart,
dropped again on the mousedown behind it).

While the prompt stayed up, the second event landed back **on the prompt** and
re-entered the same building, which is a no-op. Hiding the prompt takes that
absorber away, and the compatibility events fall through to whatever is newly
underneath — the `.bt-inspect` **backdrop**, whose `onClick` closes the panel.
Traced with a real `touchscreen.tap` at 390x844:

```
pointerdown@bt-interact-prompt   touchstart@bt-interact-prompt
mousedown@bt-inspect             click@bt-inspect        -> panel closed
```

The vendor panel was shut again before it ever painted. **The bug the owner
reported was load-bearing for the bug it hid.**

### Why one viewport passed and the other did not

At 360x640 the identical tap works, because the prompt's centre (190,544)
happens to fall on the `.bt-inspect-card`, which stops propagation; at 390x844
its centre (205,744) falls on the backdrop beside the card. Same gesture, same
code, two geometries, two outcomes — so a fix verified at one viewport is not
verified. This is why the scenario measures four.

### The rule

**Before removing a control that sits over a surface, ask what its tap does
after it is gone.** A control that unmounts on its own gesture must end that
gesture on `onClick` — the last event of the tap, one per finger on touch and
mouse alike, with nothing following it to fall through. This is
`tapDismiss.js`'s rule ("dismissing on pointerdown unmounts the surface before
the browser dispatches the synthesised click, and that click then lands on
whatever is underneath") applied to the control doing the unmounting. Safe
here because PixiJS's `autoPreventDefault` is off for exactly this reason
(`pixiApp.js`). Cost: the panel opens on release, ~50-300ms later on mobile —
the trade `tapDismiss` already took, and a door is not a combat control.

**Related:** §78 (the same passive-touchstart double fire, on the shield
button, still open on `main`); §67 — `mp-store.mjs` opens this very door with
`dispatchEvent('mousedown')`, which emits no compatibility mouse events, so it
was green throughout and could not have seen any of this. `mp-vendorprompt.mjs`
taps with `page.touchscreen.tap` at measured coordinates and asks
`document.elementFromPoint` what is on the glass.

## 89. A fraction of a bounding box is a guess dressed as a measurement (v2.3.2643)

**Tempting:** you need to assert that a face-worn piece landed on the eye line,
and the numbers are right there — a head is "the top 28% of the figure", the
eyes are "40% down the head" (`resolveBodyAnchor` says so, `mp-ccshades` uses
the same head band). So derive the window from the captured figure's bounding
box and assert the piece's changed rows fall inside it.

**Why it looks right:** both fractions are real, both are written down in the
repo, and the check reads like a measurement rather than an eyeball.

**Wrong:** those fractions describe the **256 sprite frame**. The creator's
preview is a composite — a different crop, a devicePixelRatio scale, a baked
ground shadow that extends the figure's bounding box below its feet — so the
same feature sits at a different fraction of *that* box. `mp-eyestyle.mjs`
shipped this in its first cut and failed all four eye styles against art that
was correctly placed: it computed a window of rows 39-98 for pieces that
correctly occupy rows 94-145. Four red assertions, nothing wrong with the
thing under test.

**The fix, and the rule:** ask the game where the eyes are instead of deriving
it. Picking an eye **colour** repaints the iris pixels and nothing else
(`eyeMask.json`), so the diff between two eye colours **is** the eye row — on
that canvas, at that scale, for that character. Each style then has to cover
it, and a piece on the forehead overlaps nothing. **If an assertion needs to
know where a feature is, find a control that moves only that feature and diff
it.** A percentage of a bounding box is only ever a measurement of the box.

**And a third shape failed the same way.** Asked to prove the *erase* under a
style rather than the placement of it, the next two attempts both tried to find
"the old eye" on the face: a padded rectangle round the irises swept in the
nose, the nose-bridge shading and the ear notches — all legitimately not-skin,
all legitimately unchanged — and reported ~1000 remnants per style; a flood
outward from the irises leaked through that same bridge shading into the nose
and called 2888px "eye" on a face whose eyes are about 300. What finally worked
measured the **art** instead of the face: a style drawn with no dark pixel in it
turns any dark pixel left in the eye window into proof (§91).

**Related:** §91 (the same probe, and the resolution it has to hold at); §67 (a
scenario that was green throughout the defect it existed to catch). Same file
also learned that the creator **re-frames its preview per tab**
(`pickPreviewCat`), so two captures taken on different tabs differ by 74,801px
of crop movement and nothing else — compare captures from the same tab, and
assert their dimensions match before believing the diff.

## 90. A sheet drawn on the real mannequin cannot go straight into the importer (v2.3.2643)

**Tempting:** `import_headwear_green.py` already handles a person who is not
green (`person_key`, v2.3.2367, from the cyan sheet) and already strips a
figure that was drawn with an outline (`strip_figure_outline`, v2.3.2362). An
eye-style sheet is drawn on the mannequin as generated — tan skin, black
outline, nose and mouth present — so it has both of those properties and should
just import.

**Wrong, twice over.** `person_key` takes the modal non-backdrop colour, and on
a sheet the generator letterboxed, the white page margin is 23% of the image
against the skin's smaller share: the import keys on `rgb(254,254,253)` and
dies with `could not register ANY cell`. And even keyed on the skin, the face's
own nose, mouth and ear marks are near-black ink nowhere near the silhouette's
edge, so `strip_figure_outline` correctly leaves them alone — and they land in
the piece. An "eyes" sprite with a mouth baked into it draws a second mouth
over the real one.

**Why the sheet is like that, and why that is not the artist's mistake:** you
cannot draw an eye onto a head that has no face. Every other trait can be drawn
on a flat green silhouette because it sits *on* the figure; a facial feature
has to be drawn *in place of* one.

**The fix:** `tools/flatkey_drawn_mannequin.py` re-keys such a sheet into the
flat-green form the importer was promised, and nothing downstream changes. Its
test is that a pixel off **all three** base-colour segments (magenta-skin,
magenta-ink, ink-skin) was painted by hand — segments rather than endpoints,
because the resampling blend band lies *on* those segments, which is what lets
the tolerance stay tight enough to keep the Sleepy style's near-black navy (63
off the ink→skin segment, against under 12 for the widest blend).

**Receipt:** `docs/specs/eyes.md` §2; the four import logs.

## 91. A probe style has to be clear at BOTH resolutions (v2.3.2643)

**Tempting:** you need to prove an eye style really erases the eye under it, and
no measurement of "which pixels are the old eye" survives contact with the face
(see §89). So use a style whose own art contains no dark pixel: while it is
worn, any hard-dark pixel in the eye window can only be the remnant. Measure the
art, pick the styles that qualify, assert zero.

**Why it looks right:** it is right, and it is the shape that finally worked.
Demon Eyes reads a minimum luminance of 106 against a near-black threshold of
90, and One Eye reads **167** — brighter still, so an even better probe.

**Wrong, for One Eye.** That 167 is its **128px** frame. Traits ship two copies
— the 128 the world renders and the 256 `hi/` original the portrait prefers
(`loadTraitBest`) — and the cyclops pupil survives the downscale as mid-grey
while sitting at luminance **83** in the 256 art. The assertion failed with 52
dark pixels on a face that was clean, because the surface under test was the one
that loads the *other* file.

**The rule:** **a sprite's measurable properties are per RESOLUTION, not per
piece.** `downscale_traits.py` stashes the original in `hi/`, different surfaces
load different ones, and any claim about a piece's pixels has to be checked
against every frame that can reach a screen. Demon Eyes qualifies at both (106
and 102) and is the probe `mp-eyestyle.mjs` uses; the file says so, and says why
One Eye is not.

**Related:** §89 (two earlier shapes of the same assertion, both measuring the
face instead of the art).

## 92. A landmark found in the base art does not bound a layer drawn over it (v2.3.2645)

**Tempting:** you have located the character's eyes honestly — by diffing two
eye colours, which repaints the irises and nothing else, so the changed pixels
**are** the eyes on this canvas at this scale (that is §89's fix). Pad it a
little and you have an "eye window". Now assert that a worn eye style's
recolour only moves pixels inside it.

**Why it looks right:** the window is measured, not guessed, and it came from
the game's own answer rather than a fraction of a bounding box. It is the
reference every other check in `mp-eyestyle.mjs` is built on, and those all
pass.

**Wrong, because the window describes the BODY SHEET and the thing under test
is a sprite drawn over it.** Nothing obliges a drawn eye to sit where a painted
one does: WTF Eyes is two *wide* eyes with the pupils out at the corners, so its
left pupil lands 10px outside a window derived from the real irises. The
assertion failed against a face that was perfectly clean — the same family of
error as §89, one level up: a landmark that is exact for one layer is only a
guess about another.

**The rule:** bound a layer by **its own** footprint. The style's diff against
the bare face is, by construction, every pixel that style can legitimately move,
so "the recolour moved nothing the style did not draw" is both stronger than the
window version and correct. Ask each layer about itself.

**Receipt:** `tools/qa/mp/mp-eyestyle.mjs` point 4(b); `docs/specs/eyes.md` §5.

## 93. A ratio retint cannot colour a near-black material, and a better reference does not save it (v2.3.2646)

**Tempting:** you want a new trait to take a colour swatch. Every recolour in
the game goes through `recolorHairToCanvas`, which divides each pixel's
luminance by a reference and multiplies the chosen colour by the result, and
every caller passes the sprite's own mean luminance (pooled across facings, per
v2.3.1109). Point the new trait at it and pin which material the swatch paints,
exactly as eyewear does.

**Why it looks right:** it is the shape seven traits already use, the pooling
bug it guards against is real, and the pinning question (frame or lens, lids or
pupils) is the one that usually needs thought.

**Wrong when the painted material is near-black,** which a pupil, an iris or a
keyline always is. The reference decides what the swatch means — pixels *at* the
reference come out *as* the swatch — and One Eye is 86% white, so referenced to
the sprite (~276) its pupil (~34) renders at k = 0.12: black in every colour.

**And the obvious fix is not enough.** Referencing the material's own mean
instead (`matRef`) looks like it solves it, and this session shipped that. It
does not: the mean is dragged up by the anti-aliased rim, so the *core* is still
pushed below it and the *rim* is pushed above. WTF's pupil (luminance 1–8 about
a mean of 18) stayed black; One Eye's (10–104 about a mean of 14) came out dark
red in the middle with a rim that multiplied past 255 on all three channels and
blew out **white**. The owner's report was "only getting recolored around a
jagged edge not the whole pupil. Also the wtf eye pupil area isn't getting
recolored."

**The rule:** a near-black material is **replaced**, not scaled — which is the
conclusion `eyeColorCatalog` already reached about the painted-in iris in
v2.3.1928, and which this session quoted in a comment while doing the other
thing. Keep the ratio pass for materials that carry real shading (Sleepy's lid,
Demon's flame); use `flat` where the art has no luminance headroom to carry a
colour. `matRef` still earns its place for the retinting half.

**Related:** §94 (the other half of the same report — the pupil was not one
material either).

**Receipt:** `src/rendering/traits/eyeStyleColorCatalog.js`; `docs/specs/eyes.md`
§6; the `flat` assertions in `mp-eyestyle.mjs` point 8.

Held by: tools/guards/traps-look-tables.test.mjs (tag 5325).

## 94. A part that spans two materials cannot be named by a pin (v2.3.2646)

**Tempting:** `traitMaterials.MAIN_MATERIAL` pins which material a swatch
paints, and it has answered every case since v2.3.1926 — the gold rim, the lens,
the straw. An eye style whose art is a white eye with a pupil in it is the
easiest call on the list: the pupil is the only non-white thing, so pin `dark`.

**Why it looks right:** the decomposition agrees. One Eye reads light 86% /
dark 10% / hue13 5%, and the 5% is small enough to look like anti-aliasing.

**Wrong: the 5% is part of the pupil.** Those pixels are a dark *red*, and on
One Eye's southwest cell **six of the nine** pupil pixels are that red rather
than the near-black band. Pinning `dark` painted a fraction of the pupil and
left the rest — and because a pin can only ever name one material, no choice of
pin was going to be right.

**The rule:** when the part you mean is "everything except X", say that. These
two pieces are *the white, and everything that is not the white*, so they carry
`spare: 'light'` and no positive pin — the negative of `main`, added to the
shared pass for exactly this. Reach for it whenever a part is defined by what it
is not; a percentage small enough to dismiss as anti-aliasing deserves a look at
*which pixels* before it is dismissed.

**Related:** §93 (the other half of the same report).

**Receipt:** `eyeStyleColorCatalog.EYE_STYLE_PAINTS`; the "spares the white"
assertions in `mp-eyestyle.mjs` point 8; the two pins removed from
`MAIN_MATERIAL`, with the reason left in their place.

Held by: tools/guards/traps-look-tables.test.mjs (tag 5325).

## 95. A colour measured off the reference art is not the catalog target (v2.3.2665)

**Tempting:** the owner supplies reference art for a new skin tone, you
measure its lit skin — the alien reference reads (207,250,250) at its p90 —
and that measurement goes in `SKIN_CATALOG.target`. It is the owner's own
art, sampled rather than invented, so it cannot be wrong.

**Wrong:** `target` is not a colour the renderer paints, it is a colour the
renderer *scales*. `_retint` (playerSkins.js) multiplies it by every pixel's
own luminance over `SKIN_REF`, so `target` only lands as-measured on the
pixels where k = 1.0, and every brighter pixel gets `target * k` clamped at
255. At 250 that clamps wherever k > 1.02. Scored across all 72 recoloured
sheets, the raw reference value clips **13.40%** of skin pixels — which would
make it the worst-clipping tone in the list, past Alabaster's 11.81%. The
value that shipped, (191,231,231), is the same hue scaled to a 231 max
channel and clips **0.38%**, next to `fair` (0.33%). The measurement was
right; using it directly was not.

### The second half: a ceiling measured on one pose

`playerSkins.js`'s header said, and had said for a long time, "the sheets'
brightest skin pixel runs k=1.10, so any channel above 231 clips". Believing
that number is the trap's other door — it is the **stand** sheets. Measured
across all 82:

```
jog-south-head   k=1.552      <- global max
jog-south/-legs  k=1.552
attack-south     k=1.546
fish-south       k=1.540
pickup-south     k=1.538
dodge-south      k=1.531
stand-south      k=1.102      <- what the comment measured
```

So the TRUE zero-clip ceiling is 255/1.552 = **164**, which would forbid the
whole light half of the shipping catalog — Ivory, Pale, Porcelain and
Alabaster included. Neither 231 nor 164 is the usable number, and this is why
"make it not clip" is the wrong goal: the k>1.10 pixels are 0.10% of
jog-south's skin and 1.48% of hit-south's, a specular rim a few pixels wide.
At p99 the ceiling is ~228-245, which is where 231 actually came from.

**The rule:** the bar for a new light tone is **its clip share against a tone
that already ships**, not against zero. Alabaster is the reference because it
is the brightest shipping tone, and it has blown its highlight rim in every
build for a long time without anyone filing it.

**Receipt:** `node tools/skin_clip.mjs` scores the whole catalog and prints
the global kmax; `node tools/skin_clip.mjs r,g,b` scores one candidate against
Alabaster. `node tools/qa/qa-skin-tone.mjs` then shoots the real client
wearing each tone, because a clip share is not a judgement about how a colour
looks. Both were written for this entry. The header paragraph in
`playerSkins.js` carries the correction inline, since that is where the next
person will read 231 and believe it.

**Note on the orphan:** `skin_clip.mjs` excludes `welcome-bro.png`. Nothing in
the repo references it, so the recolour never bakes it, and it is bright enough
that leaving it in moved Alabaster's aggregate from 1.4% to 35% and drowned
every real sheet. Excluded because it is not recoloured — not because the
number was inconvenient.

Held by: tools/guards/traps-look-tables.test.mjs (tag 5325).

## 96. Three head anchors that look load-bearing and are not (v2.3.2666)

**Tempting:** you need to place something on the player's head per frame — an
ear, a marking, anything anatomical — and the repo appears to offer three ready
answers. Use one.

**Wrong:** all three fail, in different ways, and none of them fails loudly.
Measured:

### `TRAIT_CATEGORIES` / `resolveBodyAnchor` (`traitCategories.js`)

It reads exactly like the intended extension point — `attachAt: 'head.eyes'`,
`spriteAnchor`, `widthRatio`, and a comment that says *"Adding a new trait
category? Add a row here."* **It has no consumers.** `grep -rn
"TRAIT_CATEGORIES\|resolveBodyAnchor" src/` returns only the file itself. Hair,
hats, beards and eyewear are placed by `entityRenderer.js` and
`characterPortrait.js` off `body-tops.json`. A row added here places nothing,
and nothing errors — you get an invisible feature and a plausible-looking diff.

### `body-anchors.json`'s head box

306 per-frame head boxes, derived by `tools/derive_body_anchors.py`. Reliable on
`stand`, `mine` and `fish`; **wrong on the moving poses**, because the neck
detector merges into the shoulders:

```
stand-south   head 64 x 61     <- plausible
jog-south     head 95 x 85     <- the same head, 50% wider
hit-south     head 108 x 84    <- shoulders
```

Anything pinned to those edges on a jog frame sits ~15px off the head.

### `_headBoxInFrame` (`playerDecal.js`, v2.3.2516)

The face-tattoo walker, and the most convincing of the three because it is
live, recent, and carefully written. It breaks out of its walk as soon as the
crown's first skin run is narrow relative to the next row, which on real sheets
means: **1px head for `stand-east` and `stand-north`, 6px for `hit-south`.**

This is **not a bug to fix**, and that is the trap's sharpest edge. Its own
header says so: *"a sheet where the walk fails, or ends above the collar,
renders exactly as it does today; the worst case is the bug that is already
shipped, not a new one."* For a face REGION that is sound — the clause can only
ever add pixels. Borrow it for something that must be positioned and the same
silence becomes a missing or floating feature.

### The rule

**A head anchor is only as good as the frames it covers, so measure its
coverage before you build on it — and prefer a landmark a human has reviewed.**
The one anchor that survived is the reviewed iris in `eyeMask.json`: scan
outward from it to the silhouette edge and you get the head's edge from local
information only. Its receipt is self-agreement across sheets — `stand-south`
51px and `jog-south` 54px in the same 256-space, from sheets stored at
different disk resolutions. None of the three above agree with themselves that
closely.

And even that one is only **297 of 823 frames**, with gaps *inside* cycles
(`jog-east`: 12 of 28), so ears driven off it would strobe as the player runs.
Coverage, not correctness, is what stopped Stage 2 of the species work from
shipping.

### And the obvious fix, also measured and also dead

"Just combine them" is the natural next thought: `_headBoxInFrame`'s
run-overlap walk refuses a *detached* raised fist, and
`derive_body_anchors.py`'s peak-then-neck logic knows the narrow crown is not
the neck, so together neither weakness applies. Built and measured: 573/823
frames covered, **65.5%** agreement with the eye-anchored placement where both
fire.

The residue is not tuning. Every disagreement is a pose where a raised arm
**touches** the head — `bow-east` 25-51px out, `attack-east` 26px, `bow-south`
108px — and once the arm is contiguous with the skull the overlap test joins
them, because they genuinely are one run. Nothing separates them without
knowing which pixels are an arm, which is semantic, not geometric. That is why
`tools/eyes/extract-eye-mask.mjs` shipped human-reviewed data rather than a
cleverer predicate, and it is the same answer here.

**Receipt:** `node tools/ears/derive-ear-anchors.mjs --report` prints the
per-sheet coverage and the head-width range; its header records all four dead
ends. `docs/specs/SPECIES-PLAN.md` Stage 2 costs the reviewed landmark pass
that closing the gap actually needs.

**Related:** §53 (a canvas round-trip destroys the rim pixels any of this is
measured from — which is why the tooling here reads PNGs through `tools/png.mjs`
and never a 2D canvas).

## 97. Coverage that came from the tier you were about to delete (v2.3.2667)

**Tempting:** you have a per-frame placement in confidence tiers — some
measured, some guessed — and the headline number looks good. 703 of 823 frames.
Ship it, or at worst spot-check the measured ones.

**Wrong, twice over, and only looking at it shows either.**

### The guessed tier was not slightly off, it was somewhere else

The species ears were placed in three tiers: `eye` (scan out from a
human-reviewed iris), `interp` (lerp between two `eye` frames), and `walk` (a
silhouette walker, used only on strips with no iris — north/northeast, where
you are looking at the back of the head). The walker agreed with the measured
placement 65.5% of the time where both fired, which sounds like a tuning
problem.

Rendered onto the actual frames, it put **the ears on the shoulders**. Its
"widest row" is the deltoid line, not the ear line. Not a constant away from
right — a different body part. It was 192 of those 703 frames, so deleting it
cost 27% of the headline coverage and *gained* correctness.

### The other 27% was load-bearing, and is fine

`interp` sounds like the weaker idea and is the strong one, because it is
bounded on both sides by a measurement rather than by a search. A head moves a
couple of pixels per animation frame and does not teleport, so across
`jog-east`'s 28 frames the interpolated ears are indistinguishable from the
measured ones. It is what turns "297 sparse frames" into "every sheet with any
iris data is 100% covered", which is what removed the strobing that blocked
v2.3.2666.

**So confidence tiers are not a ranking you can trust by name.** One guess was
worthless and one was as good as a measurement; which was which came from the
contact sheet, not from how they were derived.

### And the rule being placed was wrong independently of where

Same review, separate bug: painting an ear on *both* sides of the head put one
of them **on the character's nose and mouth** in every profile frame. The
geometry was right and the anatomy was wrong. Fixed in
`src/rendering/earSides.js` — profile paints the rear ear only, and since the
renderer draws `west` from the flipped `east` sheet, authoring it once for east
covers both.

**The rule:** before shipping a per-frame placement, **render the proposal onto
the frames and look at it**, tier by tier. `tools/eyes/extract-eye-mask.mjs`
said this first — *"the runtime only ever applies a list someone has looked
at"* — and every one of the three findings here was invisible to measurement.

**Receipt:** `node tools/ears/ear-anchors.mjs --report` for the tiers,
`node tools/ears/ear-contact-sheet.mjs --cell 224 --only stand-east` for the
profile bug. §96 has the four anchors that never worked at all.

## 98. A review can be too lenient to catch a 4-pixel bug (v2.3.2668)

**Tempting:** you built the review harness (§97), rendered the proposal onto
every frame, looked at the sheets, found three real bugs and fixed them. The
placement is reviewed. Ship it.

**Wrong:** it shipped with the ear line **four pixels low on every frame that
had one**, and the review passed it.

### The bug

`eyeMask.json` stores an iris as a **stack of 1-row rects** — `stand-south` is
fourteen of them, rows 53..59. The anchor took the ear line as
`max(ry + rh/2)`, reading like "the middle of the iris". Over a stack of 1-row
rects that is the middle of the *last row*: 59.5, rounded to 60, when the iris
centre is 56.

Four pixels put the ear on the jaw. Worse, the head's sides were then measured
by scanning outward *at that row* — and on this art the shoulders begin at row
55, so the scan left the head and stopped at the deltoid. `stand-south` recorded
a **51px** head where the art says **43**.

### Why looking at it did not catch it

The review cells were 96px for a ~45px head, so roughly 2x. A 4px error is 8
screen pixels in a cell where the ear itself is ~12 — it reads as "about right",
and it was accepted as such. **The review was lower-resolution than the bug.**

What caught it was dumping the frame as ASCII in 256-space, one character per
pixel with column numbers, and counting: eyes at rows 51..59, head edges at
x=106 and x=148, shoulders starting at row 55. Against that, `[102, 152, 60]` is
obviously three separate errors.

### The rule

**Review at the precision of the thing being reviewed.** A rendered overlay
answers "is this roughly on the head" and will happily pass a systematic
few-pixel bias; a numeric read of the pixels answers "is this the right row and
column". Pixel-art placement needs the second, at least once per pose family,
and the first for everything else.

Corollary, from the same session: **a plausibility bound is a review finding,
not a guess.** The head-width cap was a loose 110 and let `bow-east` through
with a 100px "head" — the detector had swallowed the bow. The measured range
across everything that verifies against a reviewed iris is 41–54, dodge 73. The
cap is 78 now, and it rejects that frame instead of placing an ear on a weapon.

**Receipt:** the fix decoupled the ear line (iris *centre*) from the head sides
(the width *plateau* below the crown, which needs no iris and so also reached
the back-facing sheets — coverage 417 → 660 of 712). The plateau matches a hand
read exactly on `stand-north` and within 1px on `stand-south`.
`node tools/ears/ear-anchors.mjs --report`; §97 has the harness, §96 the five
anchors that never worked.

## 99. The frame is not square, and the count is only half the problem (v2.3.2668)

**Tempting:** you are walking a sprite strip offline and need the frame width.
The sheets are 256×256 logical frames, and every strip in
`public/sprites/player` is a horizontal row of them, so `frameW = height` and
`frames = round(width / height)`. It is right on the first dozen sheets you
test.

**Wrong on thirty of them**, and the repo has already paid for this once.
`playerSkins.js` v2.3.2431 — *"THE FRAME WIDTH IS AN ARGUMENT, NOT A
CONSTANT"* — records the same mistake reaching production: a per-frame ink probe
showed the bow strips at 3 frames where `floor(w/256)` had claimed otherwise, and
*"on three of the five bow facings the block pose showed NO tattoo at all"*. The
authoritative frame table is the stand-in block in `effectsRenderer.js`; the
widths are 122, 128, 130, 154, 160, 214, 320, 340 and 402.

Measured again in the ear work: the square guess had **`sword-east` at 18 frames
when it has 11** (its strip is stored half-res on disk and upscaled in the
loader) and **`bow-north` at 1 when it has 3**. An anchor computed across those
boundaries is not slightly off — it is measuring a window straddling two
figures.

### The half nobody warns you about

Fixing the count is not enough. Offline tooling here normalises to "256-space"
by dividing coordinates by `h/256`, which is only meaningful for a frame that is
**square and some scale of 256×256**. `sword-east`'s native frame is 402×246, so
that division lands it in a space whose frame is 418 wide — a *different
coordinate system* from every other sheet in the same output file.

The failure is invisible in aggregate and obvious in a picture: the ear rendered
alone in empty black with the head off-frame. Coverage percentages said 94%.

### The rule

**Before walking a strip offline, assert that `width / height` is a whole
number, and refuse the sheet if it is not.** A sheet whose frame is not
256-square does not belong in a 256-space data file at all; it needs its own
pass in its own space. Emitting nothing for it is correct — a mixed-space file
places most things right and is silently, unfixably wrong on the rest, which is
worse than a gap you can see.

**Receipt:** `node tools/ears/ear-anchors.mjs --report` now prints the excluded
sheets by name (40 of them) and reaches 547/548 on the ones it can speak about.
The exclusion list is written out rather than pattern-matched so it is
auditable. §98 has the 4px bias in the same data; §97 the harness.

## 100. body-tops is the topmost pixel, and on a flinch that is a fist (v2.3.2675)

**Tempting:** `body-tops.json` is "the crown" -- every hat, hair, beard and
eyewear piece is pinned to it -- so when a trait lands wrong on one frame, the
fix is in the trait's meta.

**Wrong on five frames.** `body-tops` is measured as the TOPMOST opaque pixel of
the frame, not the head. On `hit-north` 3-4 and `hit-northeast` 3-5 the flinch
raises an arm above the head, and the recorded crown is the fist:
`hit-north-3` says `[172, 47]`, the head's top is at `[95, 52]`. Every trait
already in the game rides the fist for those frames (the flinch lasts 250ms,
which is why nobody has reported it). A per-trait nudge cannot fix it: the
error is 77px on one frame and 3px on the next.

**The species pieces work around it** with a per-frame `crown` in
`tools/species-fixes/<id>.json` (`tools/species_frames.py`). The real fix, for
every trait at once, is correcting those five `body-tops` entries -- but hats,
hair and the hair-clip masks were all dialled in against the current values,
so it needs its own before/after pass over every trait, not a drive-by edit.

**Fixed in v2.3.3880** (the owner on a computer: "shark head north on desktop
disappeared"): `src/rendering/headCrowns.js` holds the head's own crown for
`hit-north` 3-5 and `hit-northeast` 3-5 (the monkey's measured crowns), and
`_lookupBodyTop` answers it before body-tops, so every head piece -- and the
hat's hair mask, placed with the same numbers -- sits on the head on those
frames; `server/test/head-crowns.test.mjs` holds the six to the measured ones.
body-tops.json itself is unchanged (the tools that read it still see the
topmost pixel). Before and after: `docs/specs/img/head-crowns-before-after.png`.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 101. A whole-line block test asked about one frame's step blocks nothing (v2.3.2699)

**Tempting:** `attackBlockPoint(zone, x0, y0, x1, y1)` answers "is a prop in the
way?", so a projectile in flight can ask it about each frame's step
(previous point -> new point) and stop when it says yes.

**Wrong, every time.** That function skips a box whenever EITHER endpoint is
inside it -- correct for a whole shot line, where a shooter or target standing
in a footprint is at the prop, not behind it. But the frame a projectile
reaches a rock, its step ENDS inside the rock: skipped. Every frame after, the
step STARTS inside: skipped. So no step is ever "behind" anything, and a
projectile moving in steps shorter than the prop's depth passes straight
through. Measured on the frost ridge (42px deep) at 4, 6, 8, 11, 20, 40 and
60 px/frame: through, at every speed. v2.3.2652 wired it into the player's
arrows and v2.3.2657 into the snowball, and both shipped with the geometry
tested and the flight not: every test asked about whole lines, which were
never the problem. The owner saw it in one look ("the client side isn't
showing snowballs bursting upon hitting props"). The damage half had been
right all along, because the WORKER asks the whole-line question.

**The rule: a moving projectile's step needs the sweep form** --
`sweepBlockPoint`, where the leading end inside a box COUNTS (that is the hit)
and only a step that starts inside ignores that box (launched from inside it).
And when the worker has already decided a projectile's fate on a known line
(the snowball: release -> aim), do not re-derive it per frame at all: ask the
worker's exact question once, at spawn, from the same four numbers the event
carries, and end the flight there. Same function, same inputs, same answer by
construction -- and `mirror-audit` now pins client/worker agreement on 4000
random lines per zone, not seven hand-picked ones (seven let a 2px drift in the
inside rule straight through).

**Receipt:** `tools/qa/mp/mp-propshots.mjs` watches a real snowball and a real
arrow fly at the ridge and reads what the RENDERER drew. With the old calls
restored it fails exactly as reported: the ball drawn to y 645 (the player's
side), the arrow to y 8 (the map's top edge).

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 102. A timed screenshot sequence on the QA box is not timed (v2.3.2700)

**Tempting:** take `page.screenshot` at 60, 150, 260 and 900ms after an event
to see how an effect evolves -- the stars of a 1.6s daze, say.

**Wrong by seconds.** On this box `page.screenshot` of the WebGL canvas takes
~2s a frame (software GL readback). The first shot lands roughly on time;
every shot after it lands ~2s later than asked. The "150/260/900ms" frames of
the shield bonk were really taken at ~2, 4 and 6s -- after the daze -- and
showed exactly what a rendering bug would: stars in frame one, gone in the
rest. It was chased for an hour (z-order, texture frames, the display tree)
while in-page samples showed the ring drawn the whole time. A code comment
blaming the body for hiding the stars was written and had to be retracted.

**The rule: never read time off a screenshot's filename.** Take ONE shot per
fresh event and record when it actually finished; stretch the effect for the
camera when it must be caught mid-life (the bonk honours `dazeMs` up to 5s);
and for anything shorter than a second, use Chromium's screencast
(`Page.startScreencast` over a CDP session), which hands over frames as the
compositor makes them, stamped with when. mp-shieldbonk does all three.

**And the half the camera DID get right:** the first, on-time frame is what
showed the star ring wedged under the snowman's HP bar with his nameplate over
its lower stars -- drawn, `visible: true` to every probe, nearly invisible to a
person. A probe answers what it was written to answer. `visible` is not "seen".

## 103. A prop that stops arrows can make a monster unshootable (v2.3.2701)

**Tempting:** once a step-sweep can see rocks (§101), stop every arrow at the
first footprint face it reaches, BEFORE the monster loop, and return. That is
what v2.3.2699 did, and it reads as the whole feature.

**Wrong three ways, and the first is the one the worker already warned about.**
The worker spawns and leashes monsters without looking at geometry, so one WILL
stand inside a footprint -- and its own rule (`server/src/props.js`) is that an
endpoint inside a box never blocks, precisely so that monster cannot become
"an invincible turret". Its throws still fly out. v2.3.2699 built the turret
for bows and staffs: mp-lockaim's due-west shot from the town plaza puts its
slime 153px inside the building west of spawn, and the arrow planted on the
wall. Second: returning before the loop skipped the monster standing right IN
FRONT of the face whenever one step covered its circle and the face (a 48px
step at 30fps; 300px under the headless 3x clock). Third: the hit is a circle
round the monster's DRAWN body tested against the arrow's DRAWN body, both up
in the air, and across a thin rock they meet -- the head leads by 28.5px, and a
monster pressed to a rock's far side is drawn up over it, toward the arrow.
mp-propshots' southward shot at a slime behind a 27px town rock landed through
it on the old code.

**The rule:** decide the stop before the loop, apply it after. Cut the step at
the face so the loop tests what is in front of it. Let the arrow INTO a box that
holds what it is flying at (feet in the box, its circle on the arrow's line),
and end the flight at that box's far face if it comes out unspent. And make a
hit pass the worker's own ground-line rule (`attackBlocked`, step start to
feet) -- which refuses the thin-rock touch and, by the same endpoint rule,
keeps the monster inside a rock hittable. mp-propshots section 0 shoots all
four in town; with v2.3.2699's code back, all four fail.

## 104. A mark ON a prop cannot be a sprite in the prop's layer (v2.3.2730)

**Tempting:** to draw a slash mark or a stuck arrow on a rock, add a sprite to
the entity layer at the point on the face where it hit. The rock is in that
layer; so is the mark; done.

**Wrong, and invisibly so** (worked out from the sort key before it was built,
which is why it never shipped). Since v2.3.2633 the entity layer is
depth-sorted every frame by each child's `y`, which is its ground-contact line
(depthSort.js). A sprite positioned where a cut is DRAWN -- 30px up the face --
has a `y` 30px north of the rock's ground line, so the sort would put it
BEHIND the rock and the rock would paint over it. Every probe asking "is the
mark there and visible" would say yes, and nobody could see it.

**The rule:** anything drawn on a prop goes in an OVERLAY container that stands
on the prop's own ground line (`y = p.y + 1`, so it always sorts just after the
rock and buckets with it in front of or behind the player), with the marks
inside it at their offsets (effectsRenderer `_propOverlay`). A hit on the back
face gets an overlay on the footprint's north line (`y0 - 1`) instead, so the
rock covers it. mp-propfx asserts the overlay shares the rock's parent and is
drawn after it -- the claim a screenshot cannot make.

**And the debris is not a second system.** A prop's chips go into
S._debrisBursts under a `prop:<id>` key with the full field set the
hit-materials rewrite reads (gy/h/weapon/hitX/hitY), so a prop is drawn by
whichever renderer draws a monster's material -- do not write a prop-only
particle path.

## 105. A monster's ball takes its colour from the thrower, not the zone (v2.3.2732)

**Tempting:** pick the thrown ball's look once per zone from
ZONE_VARIANT_MAP -- the zone's fodder is a blue slime, so the zone's balls are
blue. It is what the renderer did from v2.3.1691 to v2.3.2731, and it is one
lookup instead of one per ball.

**Wrong.** A zone can hold slimes of more than one colour (the owner: "green
slimes are recolored to blue during game but I might add green ones later"),
and the zone map only names the DEFAULT -- a spawn can pin its own variant
(server data.js `variant`). The per-zone pick also only knew about recolours,
so the Poison Forest's violet-tinted mire wisps threw the plain green ball for
as long as they existed. Nothing failed; every probe read "a ball is drawn".

**The rule:** the ball asks who threw it. gameEvents / monsterCombat stamp
`shooterArch` from the thrower at release (it can die mid-flight), and
data/monsterShots.js turns that into a look and a colour by the SAME rule the
body is drawn with -- recolour target, green under the tint, or the sheet's
green -- so the two cannot disagree. The zone default is only the last
fallback, for a ball whose thrower is unknown. mp-monstershots throws a green
and a blue ball in the Verdant Wilds at the same moment and wants both.

**And the lift is drawing only.** The glob flies from the thrower's body down
to its aim point, but the ball's x/y in S.slimeProjectiles stays the GROUND
point: every hit test, prop stop (v2.3.2699) and player-contact check reads
that, unchanged. Its shadow is drawn there -- which is where the worker will
settle the hit.

## 106. A gear frame's `frame` is the crop, not the frame (v2.3.2750)

**Tempting:** size or copy a gear texture by `tex.frame` -- `256 /
tex.frame.width` to normalise its scale, or `drawImage(res, f.x, f.y,
f.width, f.height, 0, 0, 256, 256)` to paint it into a bake. Every gear
consumer did exactly that until v2.3.2750, and it was right while every frame
was a whole 128 or 256 cell.

**Wrong** since v2.3.2750: gearSheets crops the walking-layer sheets
(chest / legs / shirt / belt; stand, jog, hit, mine, dodge, pickup, fish) to
their art, because 81-90% of every frame was transparent and that empty space
was ~56 MB on the phone. A cropped Texture's `frame` is only the crop -- a
64x48 box, different on every frame. Normalising by it scales the plate up
2-3x; stretching it over the full box smears the plate across the whole
figure. `orig` is the whole frame and `trim` is where the crop sits in it.

**The rule:** read a gear texture's SIZE from `tex.orig` (equal to `frame` for
an uncropped texture, so it is always safe), and copy its PIXELS through
`drawGearFrame(ctx, tex, dx, dy, dw, dh)` (gearSheets), which places the crop
at its offset and is a plain `drawImage` for anything uncropped. A Sprite needs
nothing to DRAW -- Pixi builds the quad from `trim`. (v2.3.2870 correction: its
BOUNDS are the trim, not `orig` -- see §119.)
Cutting a sub-rectangle out of a cropped frame by `frame.x + offset` (the
blockArm sleeve does this to bowshot frames) is not supported -- which is why
gearSheets leaves the combat poses and the fullset figure uncropped. Add a pose
to `TRIM_POSES` only after checking every reader of it. mp-geartrim holds every
armour layer's box to the body's box, own screen and peer's.

**v2.3.2774: the same rule, a second loader.** The combat stand-in strips
(swing, bowshot, chop, cook, fire -- effectsRenderer `_gearStripFrame`) are now
cropped with the same `packTrimmed`, 81.4 → 14.1 MB. Their readers place a
Sprite by anchor and scale and size it from `texture.width/height` (= `orig`),
so none needed changing -- but a new one that reads `frame` has the same bug.
And those strips must NOT be `Assets.load`ed anywhere (combatGear.js
`preloadCombatGear` used to): Assets keeps the full sheet for the session
beside the crop, and the saving is spent twice over.

**v2.3.2775: and cutting a rectangle OUT of a cropped frame.** The recoloured
stand-in bodies (sword / bow / jog legs / chop, effectsRenderer
`_sliceStandIn`) are cropped too, and two readers cut sub-rectangles out of
them by position -- the jog legs' torso trim and blockArm's raised arm. On a
cropped frame `new Rectangle(f.x + x, f.y + y, w, h)` reads the wrong texels,
because the crop starts wherever the art does. The rule: take the rectangle in
the WHOLE frame's coordinates through `gearSheets.subTexture(tex, x, y, w, h)`,
which is exactly that old expression for an uncropped frame. And a packed
crop can sit on any row of its canvas now (packTrimmed lays out shelves when
that is smaller), so `frame.y` is not 0 either.

**v2.3.2776: and the loader that would keep the whole frame anyway.** The fx
strips and every trait frame now come from `gearSheets.loadCroppedStrip`,
which decodes a plain Image. Anything that ALSO `Assets.load`s one of those
URLs -- a preload, a warm, a "just to be sure" -- puts the full frame back in
the Assets cache for the session and silently cancels the crop (__btTex will
show it as a URL row). Preloads await the cropping loader's own promise
(`preloadTraits` awaits `e.ready`; the fx loops push into `_fxPreload`).

**v2.3.2791: the BODY is cropped too.** `_spriteBody.texture` -- the walking
body, a recoloured body, or the fullset knight -- is a cropped Texture now.
Anything that reads it by position follows the same rule: size from `orig`,
copy through `drawGearFrame`, cut through `subTexture`. And do not recover
"which frame is this" as `frame.x / frame.width`: read `tex.__btIx`.

Held by: tools/guards/traps-look-tables.test.mjs (tag 5325).

## 107. The harvest "demo" that animates the body contradicts the owner's freeze (v2.3.2760)

**Tempting:** at `ready`, with no thumb down, loop a generated phase through
`gesturePose01` so the character keeps swinging and "shows" the gesture --
that is exactly what v2.3.2384 shipped, and it looks helpful.

**Wrong by the owner's own words.** "Once it reaches the limit, the character
is supposed to STOP animating until you perform the correct gesture." A body
that loops by itself at `ready` reads as the game still working on its own,
and the player's gesture then has nothing visible to take over from. The
teaching belongs on the BUTTON: the mini tool sits still at the start of its
track and flashes, chevrons point the way, and a comet runs the motion
(`gestureCueFace`, gesturePose.js). The body's phase comes ONLY from the thumb
(`ex.cueFrame01`), holds wherever the last stroke left it, and never rewinds.

**And two numbers that look like tuning and are not:** the stroke recognizer
must count a stroke from the SPAN of the motion, not from the press point
(a thumb that lands mid-button and pumps +-26px never got 40px from where it
landed, so on main mining and chopping never completed at all -- mp-cueshow
run against the old build), and the pose must follow the hand at a small
hysteresis (12px) separate from the meter's anti-jitter one (28px), or the
swing sits still for most of each stroke and then jumps. **Receipt:**
mp-gcue (73 assertions), mp-cueshow (34, all three skills in a real zone).

## 108. "Just repaint the pink axe in the PNG" (v2.3.2761)

**Tempting:** the axe and the fishing rod (and the fire-lighter's log) are
flat magenta in `chop-strip`, `fish-south` and `firemaking-strip`; open the
files and paint them copper / pine.

**Wrong twice over.** The magenta is the animation pipeline's KEY
(docs/skill-animation-pipeline.md, "Recolor mask"), and code still reads it:
the armour bakes FIND the rod by it (entityRenderer `_maskedBodyFrameInner`
restores the rod the gear erase cut, `_fishTopFrame` lifts rod + hand over the
plate). And the skin recolour would take a pine rod or a copper axe for SKIN
(same hue family) and repaint it the player's skin colour -- the key is what
keeps the classifier off it. So the art keeps its key and the materials are
applied at load, AFTER the skin pass, by `src/rendering/toolRecolor.js`; the
rod's shape is recorded from the key first (`recordFishRodMask`) and the
armour bakes ask that (`fishRodAt`) instead of looking for a colour. A new
magenta-keyed sheet gets a `TOOL_SPECS` entry and one call at the end of its
bake -- not a repaint.

## 109. "This is a brand-new player" decided from S.rpg before the worker has sent it (v2.3.2765)

**Tempting:** gate a first-join surface (a coach card, the welcome plate, the
gold road to the Mayor) on the character in `S.rpg`: level 1, no quest
records, so this is somebody new.

**Wrong until the first `player_state` lands.** `joinTown` fills `S.rpg` from
the `bt_rpg` warm-start cache, and on exactly the roads a RETURNING player
takes -- picking a saved character (`activateChar` wipes the cache), typing a
Login Key, opening a fresh Pages preview link (a new origin, so an empty
localStorage) -- it falls back to `createDefaultRpg()`: level 1, no quests. A
blank that passes every "new player" test. QuestCoach folded the veteran's
dashboard on its first frame, the welcome plate greeted them, and the road
pointed at the Mayor. Owner: "Sometimes when you rejoin a game from a saved
character it brings up the tutorial again as if starting a new character."

**Right:** wait for `S._rpgFromServer` (set by wsClient's `player_state`,
cleared by `joinTown`). And a "seen" flag that must survive a new build link
goes on the shared-domain cookie too (`rosterCookie.readSharedValue` /
`writeSharedValue`), not only in localStorage -- see the roster cookie's
header for why every deploy is a different origin.

Held by: tools/guards/traps-join-identity.test.mjs (tag 5321).

## 110. "WebGL2, so the batch shader can use textureSize / textureGrad" (v2.3.2770)

**Tempting:** the app runs on a WebGL2 context (`preference: 'webgl'`,
`renderer.context.webGLVersion === 2`), so a custom batch shader built with
`compileHighShaderGlProgram` can call the GLSL ES 3.00 built-ins.

**Wrong.** Pixi's high-shader GL templates have no `#version` line, so
`GlProgram` compiles them as GLSL ES **1.00** on any context and adds its
WebGL1 compatibility defines (`#define texture texture2D` and friends, behind an
`#ifdef GL_ES` that is true on ES3 as well). The first build of
`sharpPixels.js` failed to compile exactly this way ("'textureSize' : no
matching overloaded function found").

**Right:** put `#version 300 es` at the top of both templates and build the
program yourself: `compileHighShaderGl({ template: { vertex: '#version 300
es\n' + vertexGlTemplate, fragment: ... }, bits: [globalUniformsBitGl, ...] })`
then `new GlProgram({ name, ...src })`. GlProgram's `isES300` check keeps the
version and skips the ES1 defines. The templates are already ES3 syntax. Gate
the feature on `webGLVersion === 2`.

## 111. A paused page clock trips the dark-screen watchdog (v2.3.2843)

**Tempting:** to record an effect frame by frame, install Playwright's fake
clock, `pauseAt`, and step it with `runFor` between screenshots -- the game only
advances when you say so, so every frame is exact.

**Wrong without one more line.** BroTown.jsx's dark-screen watchdog samples the
canvas lit-percentage on its own schedule. With the page clock paused between
steps it reads a black buffer, records `watchdog-dark ... strike N`, and on the
second strike calls `window._rebuildRenderer` -- which drops per-zone art. Seen
while capturing the v2.3.2843 hit reactions: the first snowman rendered, every
later one fell back to the emoji circle, and one "resting" frame was the
recovery overlay. It looks like a rendering bug in the feature under test.

**The rule:** before `page.clock.install()`, switch the watchdog off for that
page -- `S.__wdEverLit = true; S.__wdNext = 1e15; S.__wdDark = 0;` -- and use
`page.clock.fastForward(ms)` (not `runFor`) to skip long idle stretches, since
`runFor` renders every intermediate frame in software GL (minutes per clip).

## 112. The hit circle is not the body: draw a hit where the shot lands (v2.3.2844)

A projectile's hit test (`monsterProjRadius`, projectiles.js) is a capsule
against a CIRCLE round the body -- slime 25, snowman 32, mummy 40, skeleton 50,
plus the shot's own half-thickness -- deliberately generous, so a shot the
player sees touch the sprite counts. Anything drawn at the shot's position on
the frame that test fires is therefore drawn on that ring, not on the body: a
staff bolt at a slime registered with its orb ~36-49 px out and burst in the
air in front of a 27 px blob, on every monster alike. The owner's word for it
was "the same invisible edge".

**The plausible-but-wrong fix** is to shrink the circle so shots "go in
deeper". That changes the GAME: more misses on moving targets, the damage
claim sent frames later, and every hitreal / hitmatrix expectation moves.

**The rule:** keep the hit where it registers, and move the PICTURE. Since
v2.3.2844 the hit frame still sends and applies everything, then keeps the
shot alive (`a._land`) to fly on at its own speed to a point in the body's
core (`LAND_CORE` round `monsterBodyOffsetY`), and the flash, recoil, crash,
material burst, sound and stuck shaft go off there (`_projImpactFx`). Two
cases to keep: an arrow's 24 px step often carries it to or past its point on
the frame it hits -- land it ON the point, not at the overshot tip (that pinned
shafts on the far side) -- and a point-blank bolt already past its point
bursts where the orb IS (v2.3.2505). The one-in-eight arrow snap (v2.3.2731)
is rolled on the hit, where every screen rolls it, and drawn at the landing.
**Receipt:** mp-shotland.

**...and the circle's centre is not the torso (v2.3.2845).** The owner, on
the shots above: "The arrows are grouping around the skeleton's knee."
`monsterBodyOffsetY` -- the hit circle's centre -- was derived as
`liveScalePx / 2`, which leaves out the monster container's MONSTER_SIZE_MULT
1.5: the skeleton is drawn ~147 px tall and its 60 is its knees; the mummy's
and the 96 px brutes' 48 is their thighs. The plausible-but-wrong fix is to
correct `monsterBodyOffsetY` itself -- it is also the tap-to-lock circle and
the melee reach, so that changes which shots and taps connect. The rule: a
separate, measured `monsterTorsoY` is where a LOCKED ranged shot is aimed
(`lockShotPoint`: `rangedAimAngle`'s sight gate and sight line, the flight
line in projectiles, the specials) and the centre it lands round. **And the
aimed-at monster's circle moves with the aim** (`_projCentreLift`, the gate's
`opts.aimAt`): a shot aimed 40 px above a circle's centre has 40 px less room
on that side, and mp-hitreal caught a mummy drifting 20 px across a torso shot
that then passed through its chest without a hit. Same radius, centred where
the shot was aimed: the room it had before. `lockAimPoint` keeps its other
readers -- the facing a lock drives, the dodge, the shield arc -- on the
circle's centre: pointed at a skeleton's chest, the facing turns a player to
face UP at one standing beside them. **Receipt:** mp-shotland (every flight
line through the torso, the skeleton's landings in its ribcage, a skeleton
that steps 40 px either way mid-flight still hit, 75 px missed).

## 113. A character's position is its hips, not its feet (v2.3.2846)

**Tempting:** anything that has to stand where a character stands -- a
stand-in animation, a prop dropped at their feet, a campfire -- is placed at
`S.player.y` (or a peer's `y`), with an anchor at its bottom edge, because
`__btPlayerDrawn()` calls `display.y` the `footY` and depthSort.js calls it the
ground-contact line.

**Wrong by 52 px.** The walking body is FRAME-CENTRED: its container sits at
your position and the boots are drawn `(221 - 128) x 1.061 x 0.421875 x
PLAYER_SIZE_MULT` = 52 world px lower on a flat zone (times the zone's
perspective scale; the build lift keeps it independent of height). So a thing
bottom-anchored at your `y` sits at your HIPS:
- the fire-lighting figure floated ~77 px in the air for the whole strike
  (planted at `y + 6`, with 104 px of log and shadow under its boots in the
  frame) -- the sword and bow stand-ins had the same bug years earlier and were
  fixed with the published `S._swordFootY`;
- the campfire was lit at your hips, behind your own body, so you could not see
  it until you walked off.

**The rule.** For your boots use `S.player.y + standFootDy(zoneScale)`
(entityRenderer exports it) or the per-frame `S._bodyFootY`. When a thing must
SORT against characters, it sorts on its ground line: since v2.3.2748 (#717)
the depth pass compares where things touch the ground (depthSort `groundOf` =
`y + _groundDy`, your feet against theirs), so anything whose origin is not its
ground point says how far below its origin that is in `_groundDy` -- the
campfire's Container stands `standFootDy()` above the fire's base and carries
`_groundDy` = that drop. (Before #717 the pass compared everything with your
hips, and the campfire kept to that convention instead; merging #717 made the
fire draw over you only once you stood a foot-drop behind it, which
mp-campfire's "stand behind the fire" check caught.) **Receipt:** mp-campfire
checks the fire-lighter's boots against `_bodyFootY` (within 3 px), that the
fire is lit at the boots, and both sides of the fire's depth.

## 114. A piece cut out of a sprite must OVERLAP the place it was cut (v2.3.2812)

**Tempting:** to make a building's hanging sign swing, erase the sign from the
building's art and draw it back as its own sprite in exactly the rectangle it
came from. At rest the two line up to the pixel, so the join cannot show.

**Wrong, and only sometimes.** The renderer is created with `roundPixels`
(every sprite's quad snapped to whole screen pixels) and it rounds EACH sprite
on its own. The building and the piece land on fractional screen positions
that round in different directions as the camera glides, so a one-pixel line
of whatever is behind -- ground, foliage -- opens along the cut and flickers.
It was a dark hairline across the top of the auction house's banner in some
frames and not others, which is the shape that survives a single screenshot
(§61) and a pixel test that reads one frame.

**The rule:** along the edge a piece HANGS from, the piece also takes the
building's own pixels for a couple of texels back across the cut, drawn twice
at rest (tools/cut_prop_parts.py, OVERLAP).  At the hang point a swing moves
almost nothing, so the doubled pixels never separate visibly. A cut that only
PARTS a piece from something it touches (the forge sign from its brace, a
flag's corner from a roof) is marked `'sep'` and gets no overlap -- there the
piece swings away, and a copied sliver of the neighbour would swing with it.

**And the art tool is the source.** The cut pieces and the `-still` buildings
are generated from the untouched originals; a repaint is a re-run of the
tool, never a hand edit of either output.

## 115. A rider at "+1" draws over a figure raised over its prop (v2.3.2816)

**Tempting:** anything drawn ON a prop stands in an overlay at `y = p.y + 1`
(§104), so it sorts just after the prop. That was true while every child of
a sorted layer had one key, its own ground row.

**Wrong since v2.3.2748.** The depth pass now RAISES a figure standing in
front of a building's real base -- beside its side wall, north of its front
step -- to `base + 0.5`, just over the building. An overlay at `base + 1`
sorts over that figure. The auction house's scales hang on its left wall, so
anyone standing at its left corner (a peer, an NPC, a monster) had the scales
drawn across their body, in front of them, while the wall they hang on was
correctly behind. No screenshot of the building alone shows it; it needs a
figure raised over the wall.

**The rule:** a container that belongs to a prop names it (`_ridesOn`, set by
worldLife on its building riders) and depthSort.applyGroundSort gives it the
host's key **+ 0.25**: after the building and anything else on its row, under
a raised figure (+0.5) and under anything a row further south. It must also
carry the host's `_propGround` (same object), so the bucket pass puts it on
the same side of the player as its building. Keep the `+1` on its `y` as the
fallback for a layer that is not sorted.

**Not yet covered:** effectsRenderer's `_propOverlay` (the marks and stuck
arrows of §104) still sorts at +1 and has the same fault for a raised figure;
it is small and short-lived, and naming its prop the same way is the fix.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 116. A piece cut out of a building leaves everything that reads the building (v2.3.2816–2817)

**Tempting:** once a sign is cut out of a building's picture and drawn back
over it in exactly the place it came from (§114), the building looks the same
at rest, so nothing else can have changed.

**Wrong -- three other systems read the building, not the screen,** and each
lost the piece silently:

1. **Form shade** (formShade.js) shades the building's OWN quad from its top
   to its base. The sign, a quad of its own, came out unshaded: a light patch
   on a darker wall. The pieces now name the building's span, as a figure's
   clothes name its body (worldLife `_buildRider`); the flags, meshes the patch
   does not reach, take the shade at their middle as a tint.
2. **The shadow** (lightfx/shadows.js placeDepth) is cast from the building's
   texture -- now the cut one. The auction house's long sign shadow left the
   cobble: mp-worldshadow's shaded-side darkening fell from 18.6 to 5. The
   pieces now cast through the building's own shadow mesh (`_placePieces`,
   `host._lifePieces`), so the shadow swings with the sign.
3. **The ground profile** (propGround.readArtBottoms) is read off the texture
   too, and the columns a sign or the scales hung in read EMPTY off the cut
   one. That moved the base line beside the scales and bent the column model
   the shadow uses. worldLife re-reads it with the pieces put back
   (`readArtBottoms(texture, extras)`).

**The rule:** anything that reads a sprite's pixels, its quad or its texture
must be told about pieces cut from it. Before cutting, grep for every reader
of that sprite (`propDisplays`, `_propGround`, `_vShade`); after, compare the
game against main with the pieces at rest -- shade on/off, shadows on/off --
and expect no difference.

## 117. A camelCase live flag is a kill switch nobody can throw (v2.3.2848)

**Tempting:** name a new capability in the house camelCase (`zoneDepth`,
`storeGear`, `milestonesRetired`) and write in its comment that writing
`<cap>: false` into the `liveflags` storage key turns it off -- join.js
spreads the flags over the caps literal last, so the override really does
work.

**Wrong, for the part that matters.** The only operator route to that key is
`POST /api/admin/flags`, and it refuses any name outside `liveops.js`
`FLAG_NAME_RE` -- `/^[a-z0-9_]{1,32}$/`, lower case only -- with a 400. So a
camelCase kill switch can be *read* and *cleared* (the test panel's Live
flags section lists what is there) but never *set* short of a code change or
a hand-written storage put. Found making the bow volley's switch
(v2.3.2848): the first cut was `bowVolley` and could not be thrown; its
scenario would have had to fake the flag instead of using the route an
operator would. The existing `zoneDepth` and `storeGear` switches have the
same problem today.

**The rule:** a capability that is also meant to be a kill switch gets a name
that passes `FLAG_NAME_RE` (`bowvolley`, like `prog3`, `gearq`, `t2bench`),
and a test that says so (`server/test/arrowblast.test.mjs` tests the name
against the regex). Or widen the regex -- a server change of its own, not
something to do in passing. **Receipt:** mp-arrowblast throws `bowvolley`
through the real route before anyone joins. **v2.3.2849:** the one-bolt staff
special's `bigOrb` was renamed `bigorb` for the same reason, before it ever
shipped (combat-lifecycle §6i tests the name). **v2.3.3295:** the five that
had shipped -- `storeGear`, `dailyChest`, `zoneDepth`, `whirlWindup` and
`broCount` (v2.3.3255, after this entry) -- are now accepted BY NAME
(liveops.js `CAMEL_SWITCHES`, `flagNameOk`), the regex unchanged, as
renaming a cap the phone reads would break it and widening the regex would
make `weaponDrops` settable. `liveops.test` §8 scans `server/src`: a sixth
camelCase switch -- read by the worker, or promised in a comment -- fails
there instead of in an emergency.

## 118. Measuring damage through the handler trains the skill you are measuring (v2.3.2849)

**Tempting:** to price a special, join a player on a mocked `GameRoom`, drive
`monster_damage` through `webSocketMessage` a few thousand times and average
the `monster_hit`s. The handler is the truth -- lanes, ceilings, `part`,
`orbs`, the splash -- so measuring through it beats re-deriving the formula.

**Wrong without one more line.** Every hit calls `_prog3AwardXp` for the skill
that dealt it (§9-A), so the measurement levels the character up as it runs.
Forty greatsword specials took a fresh character from skill 1 to 3; four
thousand read the special at ~166 where a skill-1 character deals ~41. The
numbers look plausible and are simply of a different character.

**The rule:** stub it for the measurement -- `room._prog3AwardXp = () => {}`
-- or reset `ps.prog3.sk` before each trial. `tools/specials-measure.mjs` does
the former. (In a TEST that asserts damage, pin `Math.random` as the suites
do; the drift is per hit, so even two sends in a row can differ.)

## 119. A cropped sprite's getBounds() is its art, not its frame (v2.3.2870)

**Tempting:** size an effect off a figure with `spr.getBounds()` -- the night
glow on a monster, the stun ring over its head, the death crumble's flakes and
skeleton. It was right while every figure was a whole 256 (or 128) cell.

**Wrong** since the cropping series (v2.3.2750-2820): Pixi 8's
`updateQuadBounds` bounds a trimmed sprite by its `trim`, so `getBounds()` is
the painted art -- smaller, and shifted, differently on every frame. §106 said
the opposite ("reports bounds from `orig`") and was wrong about bounds; it is
right about drawing, which is why nothing LOOKED broken. The player body has
been cropped since v2.3.2791, so the death crumble had quietly shrunk; the
monster strips (v2.3.2870) would have moved the stun ring and shrunk the night
glow.

**The rule:** where a box sizes something else, use
`gearSheets.frameBounds(spr)` -- `getBounds()` grown back out to the whole
frame, flips honoured; identical to `getBounds()` for an uncropped texture.
Keep `getBounds()` where you want the painted art (a probe asking where the
figure actually is). The own-quad lighting gradient (formShade) had the same
blind spot and reads the crop's rows inside `orig` since v2.3.2859.

Held by: tools/guards/traps-look-tables.test.mjs (tag 5325).


## 120. A highlight added and clipped at white reads as white spots, and turning it down barely helps (v2.3.2914)

**Tempting:** the owner says the metal shine is "on the edge of looking like
white spots", so lower its strength.

**Wrong:** the spots were the clip, not the strength. The sheen was added to
each pixel and capped at white, and the pixels it adds most to are the art's
own highlights -- the ones with the least room left -- so they reach white at
almost any strength. Measured on one frozen standing steel figure (dpr 3):
~1,036 flat-white pixels at full strength, still ~674 at 55%. The cut mostly
dims the mid-tones, which were never the problem.

**The rule:** roll the added light off below white instead of clipping it
(glint.js `SHEEN_CEIL`: lift = room x (1 - e^(-added/room)), per channel).
Small lifts are unchanged, big ones stop short. When you measure a filter's
effect on pixels, compare against the SAME filter at ~0 strength
(`sheenScale(0.0001)`), not the filter off: attaching a filter re-renders the
sprite through an offscreen pass, which moves its soft edges, and the first
measurement here counted those edges as lift.

## 121. Snapping each sprite of a stacked figure on its own tears it apart by a pixel (v2.3.2922)

**Tempting:** leave `roundPixels` on for every sprite, figures included.
Snapped sprites look crisp and step with the world, and a figure drawn as one
whole frame per layer never showed a problem.

**Wrong** once the layers are cropped (v2.3.2750–2872). Pixi rounds each
sprite's corners separately, and cropped layers start on different fractions
of a pixel (the body's crop at the crown, the plate's at the collar, ~2.74
screen pixels per texel on a phone). As the camera slides in sub-pixel steps
they snap at different moments, and the plate slid a pixel against the neck
for 1 camera position in 10: the owner's "subtle flicker near the neckline",
jogging NE/NW in armour (v2.3.2922). Whole-frame layers had identical quads,
which is why it never showed before the crops.

**The rule:** a figure's layers are snapped together or not at all. Character
sprites go through the sharp batcher, which does not round
(`sharpPixels.js`); its sampling draws a texel grid cleanly at any sub-pixel
offset. A new layer of a figure must route through that batcher (a child of
the display, under `_vShadeKids`), or it will drift against the rest by up to
a pixel. `?figround=1` (per load) or `window.__btFigRound = true` (live)
brings the old snap back for an A/B.

**And measuring it:** do not find sub-pixel motion with a brightness
threshold, or a window, on the composite. The first two versions of
`mp-figureseam` were fooled that way:
- the head's keyline is a mid brown that sits on any threshold, so the
  detector flipped between the keyline's two edges;
- the plate's shading slid in and out of a window drawn round the collar.

Draw each layer ALONE on a flat ground and take the centre of its brightness.
With one-pixel blended seams, that centre moves exactly with the layer.
## 122. Where three grounds meet, "answer to the nearest one" draws a ruler line (v2.3.2954)

**Tempting:** at a corner where three grounds meet, let each pixel pick the
nearest other ground and apply that pair's edge rule. Every pair's edge is
ragged, so the corner should be ragged too.

**Wrong.** Which ground is nearest changes along the straight line halfway
between them: 45 degrees off a street corner. A patch of the square reaching
into the yards was cut off along it wherever the street was nearer. The
owner, zoomed in on the town square: *"In each of your pictures there's a
noticeable straight line. I want to avoid that."* The street's two top
corners each drew a "V" of two such lines.

**Also wrong, the obvious patch:** pick the nearest by a *noisy* distance
(each partner's distance plus its own slow noise). It bends the line, but
it still cuts patches off. Where it runs just beside a patch's own edge, it
leaves a thin sliver; right at a plan edge, it lets a farther ground win a
strip touching that edge, which draws a straight line along the cell edge
instead.

**The fix** (`public/tools/world/core/ground.js`, `edgeAt`):
- **Every other ground in reach has its say.** A pixel goes to whichever of
  them its own pair's rule gives it to (`ruleAt`), so each patch keeps the
  shape its own edge draws.
- **Two would both take it:** the one further past its own line wins
  (`marginAt`), nudged by its own slow noise (`PARTNER_TIE`).
- **`settle`** follows the same rule: an art px is settled only when every
  partner's answer is sure across it, and at most one of them takes it.

**The same kind of line, one level down:** a mixing zone's end (`r.lim`)
stops a patch dead where the patch would have gone further. That draws a
straight line beside the plan's cell edge. `MIX_LIM` widens mixing zones
enough that this is rare.

**How to see it:** lay the ground with a flat colour per swatch and look for
the longest run of edge pixels on one row, column or diagonal. Before the
fix the town had a 26 game px diagonal. Now it has none over 16, the same as
open country's ragged edges. `tools/world/test-world-core.mjs` holds it
there.

## 123. A download with no time limit, in a worker that does one job at a time, stops everything behind it (v2.3.2959)

**Tempting:** in a worker that lays ground pieces one after another, fetch
each swatch picture the first time a piece needs it: `await (await
fetch(url)).blob()`, inside the same `try` that unpacks it. On any error,
mark the picture unreadable and draw its plan colour. Simple, and fine on
the office Wi-Fi.

**Wrong** on a phone's connection, in three ways at once:
- `fetch` has **no time limit**. One request that never answers holds its
  piece forever, and every piece queued behind it. The owner's readout:
  *"3 pieces waiting"*, for good, and no ground ahead at all.
- A **network failure was filed as "unreadable"**, so the picture was never
  tried again, even once the connection came back.
- Pictures were fetched **only when needed, one at a time**, so a walk into
  a new area waited for each download in turn.

**The fix** (`public/tools/world/core/ground-worker.js`, *DOWNLOADS THAT
CANNOT STOP THE GROUND*):
- Downloads run apart from the laying, a few at a time, each **given a time
  limit** (AbortController, raced against a timer).
- A failure is **tried again** after a wait that grows.
- A piece **waits a bounded time** for its pictures. That time is counted
  per download, not per piece, so one stuck picture cannot make each piece
  wait in turn. After it, the piece is laid without the picture and filled
  in when the picture comes.
- **Unreadable** is kept for pictures the browser cannot unpack.

**Also wrong, the obvious patch:** lay the short pieces again on a timer.
A picture that never comes then costs a piece laid every few seconds,
forever. Re-lay only when the worker says a missing picture has come
(`got`).

**How to see it:** `node tools/qa/mp/run.mjs wheelnet` routes the ground
pictures through a deliberately bad connection: all late, one hanging, one
failing.

**v2.3.7191: the same shape, on the page.** v2.3.7186 started one monster
look at a time (`wheelMonsterArt.js`) behind the test "is ANY look loading?".
Nothing ends a loading look but its own promise, so one strip whose download
never answered kept every other look near you from being asked for: all
those monsters undrawn until you left the world. A gate that waits on a
download holds for a bounded time (`src/game/lookGate.js`, `HOLD_MS`), then
lets the next start while the stuck one goes on loading.

Held by: server/test/look-gate.test.mjs (tag 7191).

## 124. One palette cut from every picture starves the ground you see most (v2.3.2961)

**Tempting:** make one palette for the whole world (128 colours, median cut
over samples of every picture, the same number from each) and move every
ground swatch onto it. One palette, one look.

**Wrong** for the ground. A median cut splits wherever the colours spread
**widest**, not wherever there are **most** pixels. Lava, snow, the sea and
rock spread wide, so they take most of the colours. Grass is one narrow band
of greens, even though it covers more of the world than anything else, and
got 3. The owner's commons came out 92% three flat greens, with some light
green turned tan: *"It looks like a lot of the same green color got clumped
together making it look clumpy."* Raising the count only thins the problem
out; the cut still feeds the wide spreads first.

**The fix** (`ownPalette`, `PIXEL.ownColours`): each ground swatch keeps its
**own** 64 colours, cut from its own picture. The style key and the prompts
keep the world one look. Keep the shared palette for things that must
match each other exactly.

**How to see it:** count the colours in a finished tile (`coloursOf`) and
how much of it the top three take. `tools/world/test-world-core.mjs`
("own colours") makes a grass picture with eleven other grounds and checks
the grass keeps at least three times the colours on its own.

## 125. An edge nudged by slow noise is still a ruler line, and a pixel test won't see it (v2.3.2977)

**Tempting:** draw a shape out of rectangles (Brotown's yards) and make its
edge "ragged" by growing every rectangle by some noise. Check it with a test
that looks for straight runs of edge pixels.

**Wrong** three ways, all found on the owner's screenshot of the town: *"the
lines between dirt and grass are razor straight."*
- **The noise was too slow.** It changed over 480 art px and was 35 art px
  at most, so each side of the town moved a little but stayed straight.
- **It was read off a coarse lattice.** Points 128 art px apart, joined by
  straight lines, make a ruler edge out of any noise.
- **It was read where the cell is.** The edge sits where a cell's distance
  from the rectangle equals the noise at that cell. Where the noise climbs
  steeply away from the edge, the two keep pace and the edge stays pinned
  in one column, here for 400 game px.

The pixel test passed throughout. The ground compositor's ragged edge breaks
every pixel run within a few px, however straight the line underneath runs.

**The fix** (`edgeWobble`, `inWobblyRect` in `core/layout.js`; plan.js
`town.edge`):
- three octaves, of bays, coves and bumps (300, 110 and 45 art px);
- read for every cell near the edge, never from a lattice;
- read at the **nearest point of the edge**, so the edge moves exactly as
  far as the noise says.

The country plots (`places`) get the same treatment, smaller.

**How to see it:** measure on the plan, not the pixels.
`tools/world/test-world-core.mjs` ("the town's edge on the grass wanders")
counts how much of the town's edge runs straight along a row or column for
192 game px or more (82% before, 18% after), checks the longest stretch
(552 before, 336 after), and checks the town is still one piece. Draw it the
way the game does (`composeGround` at scale 3), not with the one-third-scale
preview tool, before judging an edge by eye.

## 126. A hub exit that never clears the monster list, once a hub has monsters (v2.3.2978)

**Plausible:** "Hubs have no monsters, so leaving one has nothing to clear."
True of town and the World View for as long as the game has had them, so the
hub-exit flip in `zoneTransitions.js` replaced `S.monsters` only for
client-local zones (`if (!S._serverMonsters) ...`) and otherwise left the list
for the destination's `zone_state` to replace.

**Wrong** the day the Wheel became a hub with monsters (`isWorldViewZone`
covers `wheel`). Walking home, the Wheel's 48 stayed in the list until town's
`zone_state` came in; the renderer saw a zone change, cleared, and re-made all
48 in town; 400 ms later `_freeLeftZoneAssets` freed their sheets out from
under them, and the frame threw "Cannot read properties of null (reading
'addressModeU')". The render dump named the shadow layer's pooled sprites,
which hold the same freed textures but are hidden — the culprit was further
down the tree.

**The fix:** the hub-exit flip clears a server-run list too (`else
S.monsters = []`). Always safe: a `zone_state` stamped for a zone you are not
in is dropped (wsClient, v2.3.1181), so nothing of the destination's can be
in the list yet. Every other way out of a zone already cleared it (the spoke
return, the respawn).

**How to see it:** `mp-wheelmonsters` walks home from the Wheel and fails on
any render error. Its first version pressed Space to fight, which is the
DODGE (`desktopControls.js`): a test that swings sends `monster_damage`, as
mp-capekill does.


## 127. A ground grid read at the body's centre stops your waist, not your boots (v2.3.2999)

**Plausible:** "isSolid reads the walk grid at S.player, which is where the
player is." True for a grid made in the same space as S.player: town's rock
ring bakes the feet offset in (`townRimFor`, v2.3.2896), and the old zones'
painted masks were drawn for the body.

**Wrong** for a grid that is the ground's own. The Wheel's walk bits are the
plan's water, cell for cell, and S.player.y is the body's centre,
playerGroundDy (52 px) above the boots. Walking south into a river, the boots
went ~45 px in before the waist met the water; walking north, they stopped 52
px short of the bank. It went unseen because no scenario walked up to water.
The elevation study found it: a terrace's face is the same kind of wall
(docs/ELEVATION-PLAN.md).

**The fix:** the grid says which space it is in. The Wheel's `lazyGrid`
answers `atFeet: true`, and isSolid and nudgeSpawnToWalkable read it at
`py + playerGroundDy`, the never-trap rule included, so "already inside" still
means your boots. Not a shift of rows inside the grid: the offset is 2.17
rows, and the quest trail's route finder draws on the ground, so it must keep
reading the ground. A grid with the offset baked in (town) has no flag and is
read as before. It is the walk-grid twin of v2.3.2748's "a prop stops your
feet, not just your waist" (propFeetBlocked).

**How to see it:** `mp-wheelshore` walks into a river's north bank and a
pond's south bank. Before the fix it read +45 px (in the water) and -52 px
(short of the bank); after, -7.5 and 0.


## 128. Ground laid late at a brisk walk: the worker's laying time is the limit, not how it is asked (v2.3.3001)

**Plausible:** "mp-wheeltrial counts ~120 Wheel ground pieces on screen
before they are laid. WheelGround asks the worker only once a frame, three at
a time (`MAX_IN_FLIGHT`), and a headless page draws 3-17 frames a second, so
the worker must be sitting idle. Ask again the moment a piece arrives, ask
for more at once, or look further ahead (`AHEAD_MS`)."

**Wrong**, measured on one build, one run each, on the same three legs (the
test hops 100 px a hop, which at the test page's frame rate is ~210 game px a
second; the game's base walk is 150, a Swift Draught 225):

| | late pieces |
|---|---|
| as shipped (ahead 700 ms) | 122 |
| a piece arriving asks for the next at once (`_refill`) | 123 |
| ahead 1400 ms | 110 |
| a normal walk (70 px a hop, ~150 px/s) | 26 |
| a normal walk, ahead 1400 ms | 19 |

The worker lays one piece at a time, ~75-90 ms each in the test page (it
shares four CPUs with the software renderer), ~36-43 ms in Node alone
(`profile-ground.mjs` in a session's scratchpad: ~730-880 px/s of walking
north). A portrait phone's view needs ~6 new pieces per 192 px walked north
and ~10 per 192 px east, so at ~210 px/s eastward it needs ~11 pieces a
second, more than ~80 ms a piece can lay. More requests in flight only queue
behind it; looking further ahead only moves the same queue earlier.

**What would help, if a phone shows it:** a faster `composeFine` (its hot
spots: the A/B picture choice's noise is worked out per output row, three
times per art px, ~7%; the rest is spread through the label and colour
passes), or a late piece faded in so it reads as a reveal. Not a bigger
`MAX_IN_FLIGHT`, a refill on arrival or a longer `AHEAD_MS`.

**How to see it:** mp-wheeltrial's "...ahead of you: at a brisk walk few
pieces are on screen before they are laid", its legs' `popIns`, `loads` and
`sumMs` (worker ms) in the log.

**2026-11-18, card SB (v2.3.6382): on the skateboard it was not the limit.**
`mp-rideheld` rides a ring round BroTown's safe ground at the board's 300
game px a second. With three in flight the worker sat idle a third of the
ring (busy 66-69%, 61-86 ms a piece) while 83-93% of the pieces came on
screen before they were laid; with six in flight on the board only
(`RIDE_IN_FLIGHT`, `?groundsend=0` the old way) it was busy 73-79% and the
view's unlaid share fell 19.3 -> 3.1% (this box plain) and 33.5 -> 8.0%
(budget-android). The walk above stays as it is: three in flight on foot,
where the worker is the limit. And the board's longer reach (AHEAD_GROW 2,
v2.3.3843) became too much once the worker kept up: on a fast lap it held 83
pieces and 89 MB on the chip, so with six in flight the board looks ahead
1.5 times a walk (`AHEAD_GROW_SEND`).


## 129. A hue test on a near-black pixel says whatever it likes (v2.3.3010)

**Plausible:** "Tell skin from trousers from shoes by HUE -- the angle between
a pixel's colour and each sampled reference (`score` = (p.T)^2/|T|^2, the
ghost-hand blend's test since v2.3.620). Brightness cancels out, so a hand in
shadow and a hand in light read the same, which is the point."

**Wrong** at both ends of the brightness range, measured on the east jog
under greaves alone (`mp-greaveslegs`, `_legsOnlyClamp` in maskedBake.js):

- **Near-black:** the body's outline pixel (7,2,0) has a "hue" made of
  rounding. It pointed nearer the skin reference (198,127,72) than the
  trousers (82,80,58) or the shoes (65,66,59), so the outline round the
  trousers was kept as an ARM and poked out 9 px. Nothing darker than a third
  of the player's own skin brightness is tested now; the outline is the arm's
  only when it lies within 2 px of real skin.
- **Pale:** a knuckle's highlight (211,165,123) lines up with the olive
  trousers' hue a hair better than with skin (0.9944 against 0.9873), so a
  12 px piece of the fist was taken as trousers and erased. Skin is now also
  whatever is NEAREST skin in plain RGB distance and within 0.98 of its hue.

**The rule:** never classify by hue alone. Floor the brightness relative to
the reference before reading hue, and let plain colour distance break the
cases hue cannot. The ghost-hand blend still uses the old test; it is gated
to the full set and the waist band, where it has not misbehaved.

**How to see it:** `window.__btLegsPeek('jog', 'east', true)` lists the
pixels it counts as plain legs left outside the greaves (`seen`), with their
colours. Before the floor: 9 a frame in frames 10 and 24, all near-black.

## 130. "Black" judged by a near-black line misses the canvas's own colour (v2.3.3017)

**Plausible:** "The black-screen watchdog (BroTown.jsx) samples the world
canvas 32 x 18 every 5 s and counts a pixel lit when its channels sum past
30. A lost context samples as 0, a dark world as a few percent: two dark
strikes rebuild the renderer, four reload the page."

**Wrong** for the black screen the owner actually got (an iPhone, fighting
fire goblins, 2026-10-04): the world gone to the canvas's own clear colour,
`CANVAS_BG` 0x0d0b18 (their screenshot read 12/11/23), with only the sword in
the bro's hand drawn -- an iOS graphics reset gives back what was loaded from
a file and blanks what the game drew on the GPU (the baked body, the ground,
the minimap). That navy sums to 48. Every pixel of it counted as LIT: no
strike, no rebuild, no reload, nothing in the crash feed, the screen dark for
good while the HUD went on working. The old rule read it 100% lit
(`mp-glrestore`).

**The rule:** a pixel is lit only if it is clear of black AND of the canvas's
clear colour (`_wdLitPx`). And nothing is judged where that colour is MEANT to
show -- before the loading screen lifts, or behind a zone's veil or the wait
for the server -- or a slow zone would be "rebuilt" mid-load.

**How to see it:** `window.__btBlankStage(true)` hides the stage's contents
(not the stage: a hidden stage skips the frame and its clear, and the canvas
goes see-through, which both rules call dark) -- the owner's screen; within
two strikes the watchdog asks for a rebuild. Chromium can't make the iOS reset
itself: `WEBGL_lose_context` there gives the whole world back.

## 131. `preventDefault()` in a React `onTouchStart` does nothing, so a tap also clicks (v2.3.3018)

**Plausible:** "The button acts on touchstart and calls `e.preventDefault()`
there, so the browser will not follow the tap with its emulated mouse events.
`onMouseDown` on the same element is safe -- it is only the desktop's door."

**Wrong.** react-dom 18 registers `touchstart`, `touchmove` and `wheel` at its
root as PASSIVE listeners (react-dom.development.js: `isPassiveListener =
true` for exactly those three), so a `preventDefault()` inside a React
`onTouchStart` is ignored -- Chrome says so in the console ("Unable to
preventDefault inside passive event listener invocation").  A tap that nothing
cancels is then followed by the emulated `mousedown` / `mouseup` / `click`,
and an `onMouseDown` that runs the same handler runs it TWICE.

The Block button (ShieldButton.jsx) was exactly that: `onTouchStart: press,
onMouseDown: press`, no `onTouchEnd`.  A real finger raised the shield on
touchstart and the emulated mousedown lowered it again -- one tap, up and
down, nothing to see.  Every scenario that tapped it dispatched a bare
`TouchEvent` (`window.__touch`), which no browser follows with mouse events,
so the suite was green.  `mp-btnskin` was the first to tap it with a real
finger (CDP `Input.dispatchTouchEvent`) and found it.

**The rule:** cancel the emulated mouse events in `onTouchEnd` -- touchend is
NOT passive in React, so its `preventDefault()` works -- the way SpecialButton,
AbilityButtons, ElementBurstButton, SprintButton and WeaponSwapButton already
do.  Or listen with `addEventListener(..., { passive: false })` yourself, as
BroTown's disc and zones do.  And test a touch control with a REAL touch: a
dispatched event neither hit-tests (§67) nor brings the mouse events behind it.


## 132. A Wheel scenario fails late in a long run that passes on its own (v2.3.3019)

**Plausible:** "One `node tools/qa/mp/run.mjs a b c d e f g h` runs every
scenario with a fresh player in a fresh browser context, so a scenario's
result does not depend on where it falls in the list. Eight failures in the
sixth and seventh scenarios of a batch mean the change broke them."

**Wrong**, measured on 2026-10-04 with the same builds, one scenario a run
against several in one:

| scenario | in a batch | alone |
|---|---|---|
| `mp-wheelhome`, this branch | 6th of 8: 9 failed, 816 s, the way in 25 s | 16 passed, 196 s, the way in 8.3 s |
| `mp-wheelwaves`, this branch | 7th of 8: never got into the Wheel | 10 passed |
| `mp-wheelhome`, main | 1st of 3: 16 passed, 193 s | |
| `mp-wheeltrial`, main | 3rd of 3: never got into the Wheel | 32 of 33 (the §128 check) |

The contexts are fresh but the browser, its software GPU process and the local
worker are not: each Wheel scenario leaves the page slower than it found it,
and by the sixth the town's clicks time out, the way in takes three times as
long and a hop to the stairs gives up. Main does it too.

**The rule:** a Wheel scenario that fails late in a long run is run again on
its own before it is called a regression; run them a few at a time. Compare
with main the same way: a scenario first in a fresh run on both
(`git worktree add <dir> origin/main`, `node_modules` and
`server/node_modules` symlinked in, `npx vite build` there, then its own
`run.mjs`).

**Two that fail alone, on main as here (2026-10-04):**
- `mp-wheeltrial`'s "...at a brisk walk few pieces are on screen before they
  are laid": main 173 late, this branch 138 (§128: the worker's ~80 ms a
  piece on this machine is the limit, and the closer view needs fewer).
- `mp-wheelshore`'s "he walked there": main and this branch both move exactly
  38 px in its 2.4 s hold, north and south alike. That is five frames at the
  step cap (`S._dtScale` 3, 7.5 px a frame): the page draws about two frames
  a second by the river there, and its 80 px guard needs eleven frames in
  those 2.4 s.

## 133. `window.BT_AUDIO` looks never set, so "half the game's sounds are dead" (v2.3.3023)

**The plausible move.** `grep -rn "window.BT_AUDIO ="` finds nothing, while a
dozen call sites (your footsteps in entityRenderer, the mining and chopping
strikes and the cooking, reeling and river loops in effectsRenderer, the Wheel's
ground footstep clips in worldTrial.js, the plain slime's splat) read
`window.BT_AUDIO`. An automated audit on 2026-10-04 concluded every one of
them was silent and proposed an import at each site as "Priority 0".

**Why it is wrong.** BroTown.jsx puts every data export on the window at once,
`Object.assign(globalThis, DATA)` (line ~492), and `BT_AUDIO` is one of them.
Checked in the built game in Chromium: `typeof window.BT_AUDIO` is `'object'`,
next to `BT_ACHIEVEMENTS` and `BT_API_BASE`. Those sounds play.

**What is true.** `BT_AUDIO.beep()` has been an empty function since v2.3.1103:
the owner removed every synthesised sound. So the events that only called it
are silent: `collect`, `deathBoom`, `npcChat`, `enterBuilding`, `chatSend`,
the old `levelUp`, about 300 calls. The real list of missing sounds is
`docs/SOUND-GAPS.md`.

**The rule.** Before calling a global "never set", search for the bulk
assignments too (`Object.assign(globalThis`, `Object.assign(window`), or ask
the built page (`typeof window.X`). Importing `BT_AUDIO` where it is used is
still the better style for new code (effectsRenderer does, line 7), but it is
not a fix for silence.

## 134. Two z-index numbers prove an order only inside one stacking context (v2.3.3030)

**Plausible:** "The quest banner is z 71 and the quest window's scrim is z 44,
so the banner is over the window. mp-questbanner reads both computed z-indexes
and asserts 71 > 44."

**Wrong.** The banner was a child of `.brotown-wrap`, which is position:fixed
and so its own stacking context (§20). Inside it, z 71 only orders the banner
among the wrap's own children. The wrap itself sits at the root's level, under
the body-portaled scrim at z 44. So the turn-in's QUEST COMPLETED! drew
**under** the dark scrim of the very dialogue it announced, and the
level-up burst (z 70, also in the wrap) too. The test compared two numbers
from different contexts and passed against a banner nobody could see clearly.

**The rule:** before comparing z-indexes, put both elements in the same
stacking context; anything that must be over a body portal is a body portal
too (QuestBannerLayer.jsx). And test the context, not just the numbers:
mp-questbanner now asserts the banner is not inside `.brotown-wrap`. A hit
test cannot do it for a `pointer-events:none` overlay, because
`elementFromPoint` skips it.

Held by: tools/guards/traps-screens.test.mjs (tag 5324).

## 135. Letting the grass into the town: it meets every street along a ruler line (v2.3.3031)

**The plausible move.** The owner asked for the green back between the town's
blocks. The ground is laid by `materialMap`, so make the town's open cells the
commons' grass (`TOWN_SURF.grass`) wherever no plot is near, render it, see a
town in a meadow. At the size of the whole-town picture (3 game px a pixel) it
looked right.

**Why it is wrong.** Zoomed to the game's own sharpness (`render-wheel-objects.mjs
--px 0.5`, two picture px a game px) every street edge against grass was a
perfectly straight, hard line: a street is a BUILT surface, laid exactly on its
cells (ground.js `builtLookup`, v2.3.2945), so nothing reaches over its edge --
not the grass's tufts, not a mix. The same went for a paved stub where a
street left the square (the first try gave Main Street and Market Row a pale
`promenade` out of the square): it ended against the plain street along a
straight cut. The old tan clearing hid all of it: earth against earth mixes.

**What is true.** A built surface only looks natural against a ground that mixes
with it. So the grass keeps off the streets by a worn VERGE of earth (18 art px,
wandering by 14: `town.lawn.verge`), and the grass meets THAT, grass over earth
in its own tufts. The same ground just outside the town's wandering edge needs
the verge too, where a street's end reaches past it (`TOWN_SURF.earth`). A paved
stub is not worth having: the square's own edge is the one straight line a made
place may have.

**The rule.** After any change to which ground lies beside a street, the
square or a bridge, look at it at 0.5 game px a pixel, not only at 3. The suite
holds it (test-world-core "grass touches none of its street cells"); the
picture is what finds the next kind of seam.

## 136. Emptying `S.dmgNumbers` to reset a test leaves its numbers drawn (v2.3.3033)

**The plausible move.** A scenario that wants a clean slate before the next
popup writes `S.dmgNumbers.length = 0` or `S.dmgNumbers = []` (mp-dmgicon,
mp-firetrail and mp-burstdmg all do). The list is empty, the next check reads
only its own numbers, and every assertion passes.

**Why it is wrong.** The list holds the records, but each number's drawn Pixi
Text is a child of the damage layer, and the ONLY thing that destroys it is the
renderer's age pass walking the list (effectsRenderer `_updateDamageNumbers`,
"the one sanctioned destroy path"). Drop the record and its Text stays on the
screen at the last place it was drawn, forever, at the alpha it had. In mp-dmgsize's
first pictures the "before" shots showed faint "12" and "41" ghosts hanging over
the town hall steps from the section before; the assertions were all fine.
A second way to read nothing: the real hit numbers (1.5 s life) were gone before
a screenshot on this box's software renderer (2-3 frames a second, a 3x shot
takes over a second) had been taken.

**What is true.** Age them out instead -- `d.ts = 0` makes the renderer destroy
the Text on its next frame (pushDmgPopup's own budget does exactly this) -- and
wait until the list is empty. For a picture, give the test numbers `ttl: 12,
rise: 0` so they sit where they spawned.

**The rule.** Clear popups by aging them (mp-dmgsize's `clearPops`), never by
emptying the list; and look at the picture, because a leak like this never fails
an assertion.

Held by: tools/guards/traps-test-tools.test.mjs (tag 5323).

## 137. A glyph atlas bake is a density knob, not a size knob (v2.3.3033)

**The plausible move.** The damage numbers are drawn 1.75x bigger, so "bake the
atlas bigger" sounds like it must change the layout (`DMG_BMP_BAKE_PX` 100 -> 128
reads like a 28% larger font), and the 1.5 MB-per-page cost sounds like a
reason to leave it.

**Why it is wrong, both ways.** Pixi's `BitmapFont.install` stores each page at
resolution `bake / 100`, and lays text out in units of a 100 px font, so a
number's drawn size does not move at all when the bake does -- only how many
texture pixels sit under each drawn pixel. Measured (`BitmapFontManager.install`
at 100 / 128 / 160 / 200 with the damage font's 67 characters): 6.0 / 6.7 / 11.3 /
8.8 MB, because the pages SHRINK (512 -> 400 -> 320 -> 256 px square) as the
bake grows and there are more of them. And a bake smaller than the drawn size
enlarges glyphs: a crit at 66.5 world px on a 3x phone at 0.6 is 120-133 device
px, so the old 100 px bake blew it up 1.33x (soft outline); 128 draws it at 1.04x.

**The rule.** Pick the bake from the LARGEST glyph drawn (world px x view scale
x device pixel ratio x the wiggle), measure the pages it costs before deciding,
and keep the outline at 14/100 of it. Layout checks (text widths, gaps) are the
proof that a bake change moved nothing.

**v2.3.5008: and measure the pages on the CHIP.** The 6.0 / 6.7 MB above were
the pages at their layout size (400 x 400 at 128) and without their mips. The
canvases are 512 x 512 whatever the bake (pixi's page size), mipmapped: 1.33 MB
a page on the graphics chip, so the 128 bake's eleven were 14.6 MB
(`mp-gpuaudit`, "canvas (no label) 512x512"). Count pages x the page's pixel
size x 4 x 4/3, and pick a bake that makes the page a whole number of layout px
(512 or 1024 / (bake / 100)), or QA's read-back resamples it.

## 138. "The black screen broke the harvest", so fix the recovery (v2.3.3034)

**The plausible move.** The owner's chops stopped paying and their points stopped
spending "in a game where screen had gone black then came back from low memory".
The black-screen recovery is the obvious suspect: the watchdog rebuilds the
renderer in place, or reloads the page, and something in there must leave the
harvest or the Points window broken. So you read `_rebuildRenderer` and the
auto-rejoin road for a missing re-init.

**Why it is wrong.** Measured, all three ways back from a black screen settle a
chop and a spend correctly: the rebuild, the recovery reload and a lost-and-
restored graphics context (`mp-recoverpay` A-C, on main's own build). What loses
both is the CONNECTION being gone while the game plays on. That happens two ways:
the idle logout, which leaves the world running behind a banner, and a dead pipe,
where the socket reads OPEN and carries nothing. The black screen is only how the
owner got there: two minutes waited out in front of a dark screen is an idle
logout. Every server-settled send is then dropped by the channel shim, or lost
down the pipe, and the client still flies the log into the bag.

**What is true.** "It stopped working after X" is evidence about WHEN, not about
what broke. The tell here was in the third report: "the bar has no numbers" is
the bar of a harvest whose hits never came back, i.e. the worker never heard the
start. The question to ask was "did the worker hear it?" (`lastStrike`, the
operator view), not "what did the recovery do?".

**The rule.** For any "the server stopped doing X" report, test the connection
states, not only the event the player names: an idle logout, a superseded
window, a dead pipe (`mp-recoverpay`'s relay can make one). And a client that
keeps playing without a live socket is the bug, wherever the socket went:
nothing the worker settles may be started, or silently dropped, while it cannot
hear you (`offlineRefused`, `_holdForRejoin`).

## 139. "Destroy the texture's source and its memory is gone" (v2.3.3074)

**The plausible move.** A baked strip -- a recoloured stand-in, a trait colour,
a monster's look -- is made with `Texture.from(canvas)` and later replaced or
let go of. Every frame shares one `TextureSource`, so you release it with
`frames[0].source.destroy()`: the GPU copy goes, `source.resource` is nulled,
`__btTex` (which skips destroyed sources) stops counting it. Done.

**Why it is wrong.** `Texture.from(canvas)` parks a Texture in Pixi's Cache with
the CANVAS ITSELF as the key (pixi `textureFrom.mjs` `resourceToTexture`), and
that entry leaves only when THAT Texture is destroyed -- not its source. So the
Cache kept every released canvas, pixels and all, for the life of the page,
invisible to `__btTex`. Measured on main (mp-bakeleak): a stroke in the
character designer re-bakes the sword / bow stand-ins and left 11.5 MB behind
each time (92 MB for eight); and a tour of the Wheel's eight lands, whose
monster looks are recoloured and let go of land by land, left ~5 MB of
canvases behind a lap (back in Brotown: 127.7 -> 132.2 -> 137.8 MB; with the
release below, 127.7 -> 129.1 -> 129.1).

**And the bigger case of the same shape: a renderer "destroyed" by a rebuild.**
The black-screen recovery (`_rebuildRenderer`) builds a new renderer and calls
the old one's `destroy()`, which cleared some lists and kept everything else:
the effects renderer's eleven skin / drawing listeners (never unsubscribed) kept
it alive, re-baking for it on every change; the Wheel's ground was never
destroyed (`tileRenderer.destroy`), and the module's 'got' listeners held it;
and Pixi's own render-target system leaves a "destroy" listener on every render
texture it drew into, so the global TexturePool held the OLD WebGLRenderer, its
context and its canvas. Measured on main: the asset cache 172 -> 200 -> 252 ->
303 MB over three rebuilds -- every black screen made the next one likelier --
and since each dead renderer still listened, a stroke after three rebuilds was
baked four times over: eight strokes then added 580 MB.
Heap snapshots of an UNMINIFIED build (`vite build --minify false`, served with
`QA_DIST`) named every holder; reading the code had found half of them.

**The rule.** Let go of a canvas-made texture with `releaseCanvasSource`
(`src/rendering/releaseCanvasTexture.js`): destroy the source, take the canvas
out of the Cache, zero the canvas -- after pointing every sprite away from it.
A renderer object's `destroy()` must undo what its constructor subscribed to and
release what it baked, not only what a zone change clears. And "it is freed"
is a claim about what still REACHES the object, so prove it with a count after
a forced GC (mp-bakeleak), not by reading the release.

Held by: tools/guards/traps-phone-memory.test.mjs (tag 5763).

## 140. "Hide it from the renderer and it is gone" (v2.3.3145)

**The plausible move.** Something the player should not see yet -- a resource
before they hold its tool (v2.3.1680: "it only becomes visible after giving you
the quest and equipment") -- is hidden by filtering the draw list, and the
minimap and the quest's road learn the same filter. It is gone.

**Why it is wrong.** Only its picture is gone. The node stayed in
`S.gatherNodes`, so everything else that walks that list still found it: the
walk test (`nodeBlockEllipse`) kept its rock solid, the tap's hit test
(`_tapHarvestAtCss`) kept its box under the thumb, and the "nearest resource in
reach" (`S._proxNode`) could be it -- and since that was then gated on the tool,
a hidden vein nearer than the visible pine beside it left the harvest button
offering nothing. In the Wheel the commons ring
BroTown with six copper veins, and "Learn a Trade" hands you the hatchet and the
rod but not the pickaxe -- so each vein was a rock-sized patch of empty grass
that stopped you dead (the owner: "there are invisible areas that block movement
near the town"), and a tap there said "You need a tool for that" over nothing.
v2.3.2273 met the tap half and answered it with that message, which explained
the ghost instead of removing it.

**The rule.** "Not drawn" has to mean the same in every reader of the list:
what you cannot see does not stop you, take a tap or answer a hover. When a
filter hides something, grep for every walk of the same list (here
`S.gatherNodes`: the renderer, the minimap, the quest road, the walk test, the
tap, the E key's proximity) and give each the filter. The Wheel's objects keep
the rule by construction -- their footprints come only from pages that are drawn
(wheelObjects.js) -- and `mp-unseenwall` walks through a hidden vein and into a
drawn one.

## 141. "The shadows flicker, so draw them at full resolution" (v2.3.3149)

**The plausible move.** The shadow layer's filter runs at CSS resolution
(shadows.js, one texel a CSS px: three device px on a 3x iPhone), the owner says
the shadows flicker as you walk past props, so set the filter's resolution to
`'inherit'` and draw them as sharp as everything else. It works: measured, the
shadows then follow the world to 0.3% of their darkness a step instead of ~2%.

**Why it is wrong.** A filter draws into a texture from Pixi's TexturePool, and
the pool rounds every texture up to a power of two. The shadow layer's bounds
are most of the screen, so at device resolution that is a 2048 x 4096 texture,
~32 MB of graphics memory on a 3x phone -- for one soft, translucent layer, in a
game whose black screens are iPhone Safari running out of memory
(docs/MEMORY-PLAN.md). The flicker was never the resolution: it was the coarse
grid MOVING. The camera slides in fractions of a pixel, so each frame every
shadow was rasterised at a new fraction of the CSS grid (its vertices snapped
to the nearest texel by roundPixels, its edges sampled at a new phase) while
its prop moved smoothly a device pixel at a time.

**The rule.** A layer drawn at a lower resolution than the screen is drawn on a
grid locked to the world: offset it by minus the camera's fraction of a texel,
so it is rasterised at the same phase every frame, and slide the finished
picture back by that fraction in the filter (shadows.js `lockToWorldGrid`,
`uShift`). Same texture, same cost, ~5x steadier (mp-shadowlock). And when you
MEASURE motion on the screen, check in the pictures that the world moved: a
screenshot of the world under the Mayor's welcome scrim does not move when the
camera does, and every first measurement of this read "the shadows never move"
because his greeting was open.

## 142. "Dark is a share of black pixels" (v2.3.3151)

The black-screen watchdog (BroTown.jsx) judged a 32 x 18 thumbnail of the
world by how much of it was lit, and called the screen dark under 1%.  That
catches a screen gone wholly black or wholly to the canvas's navy (§130).  It
does not catch a screen gone PART way, and an iPhone graphics reset leaves
exactly that: it blanks what the game made on the GPU and keeps what was
loaded from a file.  In the Wheel the biggest thing the game makes is its
ground -- every piece lives on the GPU only (v2.3.3076), and the small map
under them and the water too -- while the buildings, trees, lamps and
townsfolk are pictures from files.  So the screen it leaves is those things
standing on the navy: black to anyone looking at it, and 30-39% lit in town
to the watchdog.  No strike, no rebuild, no reload, until the owner walked
far enough out over open ground that the share fell under 1% at last
("the screen went black up until the point I began fighting the fire
goblins").

Measured at 51 places (town and all eight spokes, a phone at 3x): with its
ground the Wheel reads 95-100% lit, with the ground hidden 9-56%.  The rule
since: where something is MEANT to cover the screen, a screen far short of
that is the failure, whatever else is drawn -- in the Wheel, under 75% lit
is a strike.

And make the failure itself in a test, not only the total blackout:
mp-glrestore hides the whole stage, which no partial reset looks like.
mp-bareground hides just the ground (the `wheelGround` container, found
through `window._pixiRenderer`), and on main the watchdog sits through it.

## 143. "Nothing draws that picture any more, so freeing it is safe" (v2.3.3152)

A land's monster art is freed when you leave it (the zone-asset exception,
CLAUDE.md), after the game has pointed every sprite of its own away from it.
That is not everything that holds a picture.  Pixi keeps SHARED shaders that
remember the last picture they drew: the mesh pipe's default shader, and the
mask filter it draws every sprite mask through, which lives in a global pool
(AlphaMaskPipe: `BigPool.get(AlphaMaskEffect)` ... `BigPool.return`) and is
handed back with the last mask's picture still bound.  When a picture is
destroyed, every bind group holding it hears it, and pixi 8.17's
`BindGroup.onResourceChange` answers by destroying the WHOLE GROUP -- inside a
pooled filter nobody destroyed.  The next sprite mask anywhere that takes that
filter from the pool sets `inverse`, reads the dead group, and app.render
throws ("Cannot read properties of null (reading '0')" at
BindGroup.getResource <- MaskFilter set inverse <- AlphaMaskPipe.execute):
a frame not drawn for every poisoned filter after a big fight, each time you
leave a land or a dungeon -- and when the sprite mask sat inside a polygon
mask, as a cut monster's does, a screen left BLACK until the watchdog's
rebuild (§144).  Found by the leak
hunt on its second Great Cave trip: a cut monster's death (monsterDeathFx.js)
masks its keyline with a sprite of the monster's own picture, and leaving the
cave freed the rock monsters' art.

The stack never says who destroyed the group.  Patching BindGroup's
`destroy` in the page to keep its caller's stack, and `getResource` to print
it, named the chain in one run (the leak hunt's bgtrace).

**The rule.**  Since v2.3.3152 a bind group whose picture or sampler is
destroyed swaps that entry for Pixi's empty picture and stays alive
(`src/rendering/bindGroupFix.js`, installed with the app; `?bindfix=0` is
Pixi as it ships).  If you upgrade Pixi, keep mp-sceneleak's mask check: it
draws a sprite mask with a picture of its own, frees the picture, and draws
another.  And when a picture "nobody draws" is freed and something breaks,
look in Pixi's pools and shared shaders, not only at your own sprites.

The pools themselves hold memory the same way.  Pixi's TexturePool hands out
the scratch textures of every filter pass and the texture of every canvas
Text, by size, and keeps every one handed back -- on the GPU, for good: the
most of each size ever in use at once (~30 name plates after a cave wave,
6 MB of render textures nobody draws).  `texturePoolTrim.js` destroys one
unused for 30 s and empties the pool on a zone change.  Two things it must
do, and that a "just call TexturePool.clear()" would not: it never touches a
texture that is out of the pool (clear() also drops the pool's arrays, and a
texture handed back later then throws in returnTexture), and it unhooks the
POOL'S OWN sampler from a text's texture before destroying it (a text is
handed back wearing `TexturePool.textureStyle`, shared by every pooled text,
and destroying a source destroys its sampler).  And it only runs with the
bind-group fix on: the filter system's own bind group keeps its last input
texture.

## 144. "One frame threw, so one frame was lost" (v2.3.3152)

app.render throwing is caught (pixiRenderer.js), logged, and the next frame
runs -- so a throw reads as one dropped frame, and a run of them as a few.
It is not, when the frame threw between a push and its pop.  Pixi keeps some
of its drawing state from one frame to the next: the stencil masks' depth per
render target (StencilMaskPipe `_maskStackHash`), the stencil mode each
target puts back when it is drawn to again (GlStencilSystem
`_renderTargetStencilState`), the colour mask, the filter stack's depth
(FilterSystem `_filterStackIndex`) and the sprite masks in flight
(AlphaMaskPipe `_activeMaskStage`).  A throw inside a polygon mask -- a cut
monster's death nests a sprite mask inside one -- left the screen's stencil
test on, at a reference nothing on the freshly cleared stencil matches, so
every frame after drew nothing at all.  Made on main by the leak hunt: 0% lit
for 22 s, until the watchdog's rebuild (v2.3.3017, v2.3.3151) -- the owner's
"the screen went black".  The rebuild is the only thing that ended it.

**The rule.**  Since v2.3.3152 every app.render throw is followed by
`healAfterRenderThrow` (`src/rendering/renderHeal.js`), which puts those back
to "nothing open"; the next frame draws whatever threw or not.  The watchdog
stays the floor for a screen that goes dark any other way.  A new Pixi with
other state carried across frames needs adding there -- mp-renderheal makes a
throw inside a mask (with `bindfix=0`) and fails if the screen does not come
back lit, and with `noheal` shows the black screen it prevents.

_§145–§164 come from the economy review of 2026-10-12 (added v2.3.3188); each is tagged with the version of the fix it came from._

## 145. "A swap is just a swap" (v2.3.3160)

**The plausible move.** `equip_request {stashIdx, slot}` swapped a weapon-bag
entry with whatever slot `_isValidEquipSlot` knew, armour, shield and amulet
included. The client says which two places, the server exchanges what is
there.

**Why it is wrong.** The two containers hold different things under
different trust. The armour slot can hold a DESCRIBED piece (stats_update's
legacy lane: anything armour-shaped, tierMult clamped and nothing else). The
weapon bag is where salvage, the vendor, the market, the auction house, the
trade window and the hand all take entries as server-made. So a description
of a "Godly Iron Greatsword" went into the armour slot, across into the bag,
and out of salvage as 2 iron bars and a Godly essence that Diego buys for
125,000, once per 8-gold wooden sword. Equipped, it was a tierMult-8 Godly
weapon. The honest client never sends either swap, which is how it survived
review after review.

**The rule.** A verb that moves an item between two containers checks that
the item belongs in BOTH, and that the slot fits the item (a bow in the bow
slot), whatever the client names. Where a container's entries are trusted
downstream, every way IN is a gate: grep every writer of the container
(gear.js `_isWeaponSlot`, `_weaponSlotFor`, `_isGearNotWeapon`). And let
marks speak: the gear ledger's `gid` / `prov` are never on a weapon, so a
"weapon" carrying one is gear.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 146. "The oplog makes it idempotent" (v2.3.3162)

**The plausible move.** A payout carries a deterministic opId (rule 5), so a
second payout is a "dup". The record that says it was paid can be saved
whenever.

**Why it is wrong.** oplog stamps are pruned after 48 hours
(`_opPruneMaybe`). The daily rewards' turn-over paid yesterday's open spin pot
and a finished season's tiers. Three acts (a refused double or collect, an
empty reroll, an empty season claim) then returned without saving the
turned-over record. Nothing marked it dirty, the close forgot the cached
copy, and the next join turned the STORED day over again. That was a "dup"
for two days, and then it paid again: a 40,000 pot paid 80,000, and a
season's track paid twice. Its freezes had no stamp at all.

**The rule.** The oplog stops a retry inside 48 hours; it is not the record.
The state that says "paid" is saved in the same run as the payment, by every
caller. A function that pays marks its own record dirty
(dailyrewards.js `_drRollover`), so a caller that forgets is caught by the
tick or the close.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 147. "Stamp first, then debit" (v2.3.3165)

**The plausible move.** `_escrowDebitGold` / `_escrowTakeItem` stamped the
opId (awaited) and then debited and saved. With the stamp first, a retry can
never charge twice.

**Why it is wrong.** That is two batches. A restart between them (every
server merge restarts the room) left "paid" with nothing taken, and the
auction house's wake-time rebuild takes that stamp as proof of payment. In a
simulated restart a 900-gold buy settled while the buyer kept his 1,000, and
an outbid refund paid back 500 that had never been taken.

**The rule.** A debit and its stamp are one write: mutate, `_saveRpg`,
`_opStamp`, all issued before any await (rule 8's single mutation), then
await. Both land or neither does, and a stamp can never stand for a payment
that did not happen. inbox.test's crash storage (it drops every put after a
named key) is the way to test it.

Held by: tools/guards/traps-money.test.mjs (tag 5760).

## 148. "The row exists, so the player can sell it" (v2.3.3164)

**The plausible move.** The gear ledger's row is the proof a piece is yours
(`_gearSellable`), so a row is enough to list it.

**Why it is wrong.** A row proves where a piece CAME FROM, not where it IS.
The worn amulet listed and sold while it stayed on the neck, its gem still in
the server's damage roll. An amulet the forge had replaced kept its row and
sold. The shield that shield_wear had put on the arm sold and stayed on it.
In each case one piece ended up in two places.

**The rule.** For every slot where the server can know, a sell gate asks two
questions: is the piece WORN (refuse), and is it HELD (refuse if not). A
ledger row answers neither. Where the server cannot know (a shield before
the game has reported the arm), it says so rather than guessing (§ the a2
test in gearprov.test).

## 149. "The slot tells you what the weapon is" (v2.3.3161)

**The plausible move.** Hardening a bow or staff takes hardened wood and a
sword takes bars. What sits in the bow or staff slot is a bow or staff, so
decide by the slot.

**Why it is wrong.** The slot is whatever the client named, and a sword could
be put there. It was then hardened with cheap wood instead of its bars.

**The rule.** Decide by the item's own fields, never by the container the
client named. hardening.js `hardenIsWood` checks for a `ww_` gearBase or a
bow or staff TYPE, and uses the slot only for a legacy weapon with no type.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 150. "The dead are never at his counter, so his counter needs no check" (v2.3.3163)

**The plausible move.** A new counter (Diego's buy and sell) is written from
its own needs. A dying player is in the wilds, nowhere near the shop.

**Why it is wrong.** The server does not check where a player stands, so
"nowhere near" is not a guard. A dying player bought, and the respawn wiped
the purchase. And every refused trade was broadcast to the whole room with
no rate limit: 200 refusals sent 200 copies of the pile to each bystander.

**The rule.** A new value-moving handler copies the full preamble its
siblings have (`ps.dying || ps.dead || ps.disconnected`, the gear lock, a
cooldown). Only a change that happened is news to everyone; a refusal
answers the asker.

Held by: tools/guards/traps-money.test.mjs (tag 5760).

## 151. "The hook already excludes duel kills" (v2.3.3168)

**The plausible move.** Clan-war scoring and bounties must not count a
consensual duel, and both hooks say so: each asks `_duelFor(killer)` and
returns if the victim is the duel partner. The suites test exactly that.

**Why it is wrong.** `_handlePlayerDeath` runs the duel hook FIRST, and
`_resolveDuel` deletes the duel from the map. By the time the war and bounty
hooks ask, there is no duel, so every thrown duel scored the war and paid the
bounty. The suites called the hooks directly with a live duel in the map,
the one state the real path never has.

**The rule.** Decide "was this X" before the step that removes X, and pass
the answer along (`_duelKill`). Test a hook through the call site that runs
it, never by calling it alone with state the call site would already have
changed.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 152. "The challenge's number is authoritative" (v2.3.3168)

**The plausible move.** A duel's stake comes from the server's own record of
the challenge, not from the accept, so an edited accept cannot raise it.

**Why it is wrong.** Authoritative is not agreed. The record kept the
challenger's LATEST challenge, a plain `duel_request` (shown as no-stakes)
could carry a stake, and the accept took whatever was on file from a player
whose screen said 0 or a smaller number.

**The rule.** Money taken from a player needs that player's own number: the
accept echoes what it showed, and the server refuses a stake above it. The
other side's record decides only what is at or under the consent.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 153. "The shield keeps what the pickup gave" (v2.3.3169)

**The plausible move.** A death inside a second of a pickup keeps what the
pickup handed over; the pile drops `held - shield`, the bag keeps `shield`.

**Why it is wrong.** The shield is a memory of a quantity, not proof of
possession. Anything sold, listed or traded after the pickup was written
back by both wipes, and a listing taken down after the respawn doubled the
stack.

**The rule.** A carve-out that writes a quantity back is capped at what is
still held: keep `min(shield, held)`. Kept plus dropped must equal held for
every key, checked against the bag at the moment of the wipe.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 154. "Every zone's kills drop that zone's shard" (v2.3.3170)

**The plausible move.** A shard is `'shard_' + zoneId`, so any zone a monster
dies in names its own shard.

**Why it is wrong.** Some zone ids are runtime ids. A Workshop instance is
`dungeon:<uuid>`, so each run minted a new item key that the game could not
draw and that Diego's substring pricer bought at full price forever, one more
permanent key in his pile each time.

**The rule.** Item keys come from a fixed table (`ZONES`, a catalog), never
from an id the server invents at runtime. Gate a built key on the table.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 155. "Refuse the bad state" (v2.3.3171)

**The plausible move.** An arena join must not land in a tournament that is
running, so refuse `status === 'running'`.

**Why it is wrong.** There was a third state. A finished tournament is kept
60 s for the completion poll, and a join in that minute paid 100 g into a
queue nothing would start, with no refund.

**The rule.** Gate on the one state that is allowed (`status === 'gathering'`),
not on the states you thought of that are not.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 156. "The op id makes the debit idempotent" (v2.3.3171)

**The plausible move.** Key the entry fee's debit on (tournament, player);
a retry is answered "already paid", which is the point.

**Why it is wrong.** Leaving refunds under its own id but the debit's stamp
stays, so a second entry into the same tournament was "already paid" and
free. An op id names one operation; a refund ends it, and a new entry is a
new operation.

**The rule.** An id may be reused only by a retry of the same act. After a
refund or cancel, the next act carries a new id (`:n`), and so does its
refund.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 157. "Activate each match as it is built" (v2.3.3171)

**The plausible move.** Build round 2's matches in a loop and start each one
as it is pushed.

**Why it is wrong.** A walkover resolves synchronously, back into the bracket
code, which read "this round" as the matches pushed so far. One match, one
winner: it crowned (and paid) the champion before the other semifinal
existed.

**The rule.** Build the whole collection, then act on it. Code that can call
back into itself must never see a half-built list.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 158. "Only the server writes that slot" (v2.3.3172)

**The plausible move.** Gem extraction trusts `ps.shield.gem`, because only
server code writes `ps.shield`.

**Why it is wrong.** A later feature (`shield_wear`, v2.3.3091) let a shield
adopted from the join's bag claim, shape-checked only, become `ps.shield`.
Every reader that trusted the slot now read client data: about 31 free
polished gems a join.

**The rule.** When a new path moves claimed or adopted data into a slot the
server trusted, audit every reader of that slot. Pay out only for what the
server can prove it put there (`prov: 'minted'`).

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 159. "Clamp the gems on the way in" (v2.3.3172)

**The plausible move.** Every join runs the gem map through a whitelist and a
200-per-key clamp, so tampered numbers never land.

**Why it is wrong.** The clamp was written for a CLAIM, but it also ran over
the server's own stored map, which kills and cuts raise with no ceiling.
Every reconnect deleted what the server itself had paid past 200.

**The rule.** A limit for untrusted input applies to that input. The
server's own record is healed only once, when it may still hold an old
unclamped capture, and is otherwise left alone.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 160. "A stack is just a stack" (v2.3.3173)

**The plausible move.** Ace's item wager works on any stack in the bag;
doubling a stack mints nothing unique.

**Why it is wrong.** A golden ticket is a stack in the bag, and the contest's
"only N capes" cap is checked only when a ticket drops. A won wager made one
ticket two, and the second was redeemed by whoever it was traded to.

**The rule.** A generic operation on the bag (wager, double, dupe-shaped
rewards) must exclude every capped or one-of item. A cap checked at the
source holds only if nothing downstream can multiply what it issued.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 161. "The writes are in the same handler" (v2.3.3173)

**The plausible move.** The redeem consumes the ticket and grants the cape in
one synchronous block, so they cannot disagree.

**Why it is wrong.** Memory agreed; storage did not. The ledger was put before
the op stamp's `await`, the bag after it: two batches. A restart at the await
kept "redeemed" and the stored ticket, which was traded and redeemed again.
(§147 is the same shape for a debit.)

**The rule.** Writes that must land together are issued in one synchronous
run with no `await` between them. An await is a batch boundary.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 162. "A second login is a reconnect" (v2.3.3174)

**The plausible move.** The second-login eviction drops the old socket, and
the join hydrates the anti-bot record from storage, as on any reconnect.

**Why it is wrong.** A clean close flushes the record first; this eviction
skips `webSocketClose`, so storage was up to 30 s stale and the join
overwrote the live hour count with it. A login every ~29 s kept the
harvest and cook caps from ever binding.

**The rule.** Every way a session ends does the close's duties (flushes,
forfeits, cancels), or the reconnect path must merge rather than overwrite
live state with stored state.

The takeover in join.js ("superseded by reconnect") is one of those ways, and
it does not run `webSocketClose`. Since v2.3.4377 it does the close's SAVE
duties (the `_regenDirty` flush, kill switch `takeoversave`; the bot summary
since v2.3.3174), and it deliberately skips the linger, the duel's away clock
and the trade's cancel (§278). A new close duty that saves something goes in
the takeover too, or a second tab gives it back (docs/specs/takeover-save.md).

## 163. "Leaving is refused mid-war, so the roster is safe" (v2.3.3175)

**The plausible move.** v2.3.2301 refuses leaving a clan mid-war because a
leaver kept the payout; the hole is closed.

**Why it is wrong.** A kick (kept on purpose, for griefers) has the same
effect: the kicked member stays on the frozen roster, clanless, free to join
another clan and be frozen onto a second war's roster.

**The rule.** When a rule guards one exit, list every exit with the same
effect (leave, kick, dissolve, a reset). Here the guard went on the far side:
nobody on an active war's roster joins another clan until it ends.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 164. "Refusing three names covers the prototype" (v2.3.3167)

**The plausible move.** The join refuses the ids `__proto__`, `constructor`
and `prototype`, so a player id can never collide with `Object.prototype`.

**Why it is wrong.** `Object.prototype` has a dozen more names. With the id
`toString`, the jackpot's `entries[id] || 0` read the inherited function,
the entry became a string, the weighted roll was NaN, and the first
depositor of the week won the whole pool every time.

**The rule.** Refuse every `Object.getOwnPropertyNames(Object.prototype)`
name at the gate, and still count by own property (`hasOwnProperty`, or an
`Object.create(null)` map) and as numbers wherever an id is a key.

## 165. "A buffer texture is uploaded at its size" (v2.3.3190)

Pixi's buffer uploader (glUploadBufferImageResource) calls texImage2D with the
source's `width` and `height` -- its size in POINTS, its pixels over its
resolution -- not `pixelWidth` / `pixelHeight`.  At resolution 1 they are the
same, which is every buffer the game made before.  The Wheel's object sheets
are resolution 2 (their sheet's `meta.scale`, which Pixi's Spritesheet sets on
the source), so the first sheet kept as colour numbers went up as a quarter of
itself read with half its rows' length: every row sheared, every building on
the first phone picture a smear of diagonal streaks -- and nothing threw.

**The rule.**  A buffer source at any resolution but 1 is uploaded at its
pixels.  paletteTex.js wraps the uploader for its own sources (every other
buffer exactly as Pixi does it); a new buffer source at resolution 2 needs the
same, or Pixi fixed.  mp-palette's pictures and its frame-for-frame compare
are what show it; a probe of the texture's size does not (pixelWidth is right).

## 166. "A canvas of the same pixels scales like the picture" (v2.3.3190)

A shadow's base is read by drawing a frame of a sheet scaled down onto a
128-column canvas and finding each column's lowest solid pixel
(propGround.readArtBottoms).  For a sheet kept as colour numbers the obvious
move is a canvas built from its pixels, drawn the same way.  Chromium scales
an `<img>` and a canvas holding the very same pixels differently: of the 183
frames on the game's 41 sheets, 25 of a fence sheet's columns and 98 of the
Verdant Wilds' first sheet's came out a row or more apart -- a margin round the
region, or the whole sheet as one canvas, the same.  On screen that was the
low things' shadows a CSS pixel off along their far edge.

**The rule.**  A read that SCALES a picture reads it off the same kind of
source the old way did: the sheet's own `<img>`, decoded once as its page loads
and let go of (wheelObjects.js readPageBottoms; all 183 frames the same, and a
second `<img>` from the same bytes always reads the same).  A read at the
picture's own size (a hit's chips, a burn mark, a shatter's shards) may use the
canvas: 1:1, every frame of every sheet came out identical.

## 167. "Two pages at the same spot draw the same frame" (v2.3.3190)

Comparing a picture drawn two ways means two pages drawing the same frame.
Holding the water's clock and standing both players on the same pixel is not
enough.  The camera eases for seconds after a player stops; the shadow layer
locks itself to whole CSS pixels of the camera's LAST frame (shadows.js
lockToWorldGrid, v2.3.3149), so two pages read a moment apart drew their
shadows a whole CSS pixel apart (1.5% of the screen differing by up to 75 of
255) while every picture under them matched; where two ground pieces overlap,
the one on top is the one that happened to load later; and a ground worker
that never heard the water moves keeps the pictures' frozen web of light.

**The rule.**  mp-palette renders the world with the camera set and the
shadow lock worked out for it, the pieces in one order, and refuses to compare
until both pages have every piece and page in and both workers calmed the
water.  Then it measures 0.03-0.05% of pixels one level of 255 apart, nothing
more -- the arithmetic of a blend done in a shader rather than by the chip.

## 168. "The room's CPU is nowhere near the wall, so raise the cap" (v2.3.3194)

`docs/specs/room-full.md` and the comment at the room's admission gate
(`server/src/index.js`, the 61st player) say the worker spends 0.16 ms of its
22 ms tick on 60 players, so CPU is "nowhere near the wall" and sixty is only a
phone's number.  That was measured in the meadow, in a simulated room, before
the whole world became one zone.  In the Wheel each player's tick is built on
its own and lists every moving player, so the room's own work grows with the
square of the crowd.  The bot load test (`tools/qa/load/`,
`docs/specs/load-test.md`) puts the room's thread at 55% with 50 busy players
in the sandbox and 73% with 75: smooth to about 70, past that a slower world
(a tick starts 22 ms after the last one ends, and the world moves a fixed step
a tick), at half speed from about 125.

**And its twin: a local number that is the dev tool's.**  `wrangler dev` 4.x
traces and logs EVERY event for its local explorer page, on by default
(`X_LOCAL_OBSERVABILITY`, `X_LOCAL_EXPLORER`), and every incoming WebSocket
message is an event.  With it on, the first run of the load test read each
message at 0.3-0.5 ms of the room's thread (0.06-0.09 off), the room full at
60, and FROZEN at about 95-100 players -- nothing reaching anyone, memory
climbing 0.6 -> 1.9 GB in two minutes, no recovery when players left -- a
finding that went into four documents before a run with the tracing off showed
no freeze up to 150.  The live runtime traces nothing of the kind.

**The rule.**  Never raise `MAX_PLAYERS` (or read a capacity figure) without
re-running `node tools/qa/load/load.mjs` on the code as it is.  A number
measured before the world changed shape describes a different game.  And any
local measurement of a Durable Object's message handling runs with the local
tracing off (`load.mjs` does; `--observability` compares): a cost or a freeze
seen only with it on is wrangler's, not the room's.

## 169. "A bot's byte count is what the phone downloads" (v2.3.3199)

The room's messages are compressed on the way out.  The worker's
`compatibility_date` (2024-12-01) is past 2023-08-15, which turns on the
runtime's `web_socket_compression`; every browser offers `permessage-deflate`
when it connects, so does Node's own WebSocket, and the room accepts.  Anything
that counts a message's `ev.data.length` -- the load test's bots, a page's own
counter, `mp-crowd`'s 4 KB/s per peer -- counts it UNZIPPED, about thirteen
times what crossed the wire (50 players in BroTown: 177 KB/s unzipped, 13.4 on
the wire).  The figures "205 KB/s, 740 MB an hour at 60 players" went into four
documents that way before a byte-counting proxy measured the wire.

**And its twin: the bytes are the server's cost, not only the phone's.**
Deflate runs once per message per socket over the message's whole length, on
the room's one thread.  Bots that do not ask for compression (`load.mjs
--no-deflate`) take the room from 79.6% to 44.6% of its thread at 100 players.
So "compression makes the size free" is wrong in the direction that matters --
but so is "every byte costs the same": REPEATED text is nearly free to
compress.  Leaving the unchanged gear keys out of every player entry cut 29% of
the bytes and saved the room nothing measurable (79.5% -> 82.9%, noise); half
the MESSAGES (every other tick, each carrying both ticks' changes) took it from
79.5% to 61.5%.  What costs is the number of messages and what changes inside
them.

**The rule.**  Quote a phone's download from the load test's `wire` column
(one bot through `startWireProxy`), and say "unzipped" for anything counted off
`ev.data`.  Do not turn compression off to save the server: each phone would
download thirteen times as much.  Send fewer messages, and less of what
changes in them, instead -- not merely fewer repeated bytes.  And do not trust
`no_web_socket_compression` in a copy's `wrangler.toml` to turn it off for a
measurement: the local runtime negotiated it anyway (tried 2026-10-13); the
bots' `PlainWS` does it from the client side.

Held by: tools/guards/traps-test-tools.test.mjs (tag 5323).

## 170. "setInterval(tick, 22) runs the tick 45 times a second" (v2.3.3202)

Not in the Workers runtime.  Its `setInterval` waits the whole interval AFTER
the callback has finished: measured with a one-line Durable Object on the local
runtime, a callback of nothing ran 43.2 times a second, one of 5 ms 35.0, one
of 10 ms 29.5, one of 20 ms 22.6 -- 23.1 ms PLUS the callback.  The room's tick
is that callback, and the world moves a fixed step a tick, so every millisecond
a busy room spends ticking slowed the whole world, with the thread still
partly idle (100 players: 37 ticks a second, a quarter of the thread unused).
Cutting the tick's own work is therefore worth more than its share of the CPU:
#888's grids took 3-4 ms off the tick and gave 3-4 more ticks a second.

**And its twin: `Date.now()` inside a tick.**  Production freezes the clock
while code runs (it moves on I/O), so a tick cannot time itself there; the
local runtime does not freeze it, so a measurement that works under `wrangler
dev` can read 0 in production.  What both can measure is how far apart ticks
START, which is what `tickpace.js` uses.

**The rule.**  Do not read `TICK_RATE` as the real period: the real one is
`/dev/overview`'s `tickPace.periodMs`.  Anything that converts ticks to time
(`REGEN_TICKS * TICK_RATE`, `rewindTicks`, a DoT's `TICK_RATE / 1000`) was
off by that difference under load; with the pacer it is off by about 2 ms
until the thread is full.  And a Node test that captures the tick from
`setInterval` must never see the interval set again (`WebSocketPair` is the
runtime check, `tickpace.js`).

Held by: tools/guards/traps-frame.test.mjs (tag 5764).

## 171. "mp-wheelbreak's arrows stick, so the bow shoots props" (v2.3.3206)

**Plausible:** the Wheel's objects take arrows. `mp-wheelbreak` sends 28
arrows at a barrel, a lamp, a tree and a building and every check passes, so a
player with a bow can do the same.

**Wrong:** the scenario puts its own arrows in `S.arrows`, so they never meet
the bow's fire gate. That gate (v2.3.2473) fires only while the sight line is
on a target, and it asked about monsters alone. Held on the Town Hall, the bow
drew its line straight through the wall and fired nothing, from 70 px or from
point blank. The owner found it by playing: "Make the bow able to shoot at any
props including buildings".

**And its twin: the arrow's ground was the shooter's chest.** "Subtract the
grip offset and at dist 0 you get exactly P.x/P.y" (v2.3.2652) was taken as
proof that the arrow was on the ground. But P is the body's centre, 52 px above
the boots (v2.3.2748). Walking, the swing (v2.3.3105) and the water had all
moved down to the boots; the arrow had not:

- point blank, its track started INSIDE the hall's footprint, and a step that
  starts inside a box never stops at it;
- a level shot at a trunk ran 52 px behind it.

**The rule:**

- A test that launches its own projectiles proves the flight, not the shot:
  add one that holds the real attack (`mp-bowprops`).
- Every ground question about what a player does is asked at the boots:
  `_gdy` on the shot (combatHelpers `shotGroundDy`), and the other player's
  boots for anything aimed at them.

**And a third, once the owner said "I want arrows to fly over low things":
"so skip the low footprints".** Skipped outright, a bench alone in front of you
can no longer be shot at all -- the bow's gate finds nothing on its line and
waits -- and the ask that started this was "any props". A low thing is flown
over unless it is what the shot is AIMED at: nothing else on the line within
reach (firstSightHit's `low`). The shot carries which (`_lp`), and so does its
relay (`lp`), or another screen would draw the arrow sailing over the barrel it
broke on yours.

- Low is the jump's list, `JUMP_OVER`, asked by footprint id -- never a height
  line: `fence-down` is drawn 170 px tall and is as low as `fence`.
- The prop stop, the rock-between test and a peer's copy all take the same
  skip (projectiles.js `shotSkip`); one left on "every footprint" catches the
  arrow the other two let through.

## 172. "Area servers are how one world grows past one room" (v2.3.3208)

It is the natural first cut, and WORLD-ARCHITECTURE §11 planned it: one
server for Brotown and its commons, one per spoke, one per realm.  Measured
(`docs/SERVER-SPLIT-PLAN.md`), it splits the wrong thing first:

- **The room's work is per PHONE, not per place.** On the real runtime at
  150 players about four fifths of the thread went on each phone's own
  messages: receiving, building, compressing. At 600 players the world itself
  (monsters, fights, the other systems) was 6% of the room's own JavaScript,
  against 69% building the phones' messages, which grows with the square of
  the crowd. A scratch copy that did only the world's part ran 1,000 players
  in 6 ms of a 22 ms tick (in Node).
- **The crowd is in one place.** Everyone starts, respawns, shops, banks and
  takes quests in Brotown, so an area split leaves the biggest crowd on one
  area server, which is where the limit was in the first place. Cutting the
  town itself puts a border down its busiest street.

**The rule.** Split by connection first: front doors that do each phone's
work, and one world behind them. Area servers come behind the doors only when
the one world server itself is full. Measure where a room's time goes, by
kind of work, before choosing a split.

## 173. "The bots do what a phone does on the wire" (v2.3.3240)

`tools/qa/load/bots.mjs` says it, and for the messages it models it is true:
the join, the zone change, moves at a phone's rate, pongs, swings. But a phone
also sends `track` every 2 s: its whole look and stats, about 940 bytes. The
worker relayed each one to every other player in the room as a message of its
own. The bots never sent it.

That is N(N-1)/2 sends a second, more messages than all the ticks at 120
players, and every capacity number before v2.3.3240 left it out. "Smooth to
about 145" was really about 105, and the cap of 120 went past it.

**The rule.**

- Before trusting a load test, list every message the client sends on a timer
  (`setInterval`, the game loop's "every N s" slots in BroTown.jsx), not only
  the ones a player triggers.
- Check each against the bots. A message the server FANS OUT costs it
  N times over, so a small one the bots skip can matter more than a big one
  they model.
- `--track` (a real phone's payload, `track-sample.json` from
  `mp-trackcapture`) is the bots' now. `docs/specs/look-relay.md` has the before
  and after.

## 174. "The join snapshot is the room's state, so spread it" (v2.3.3244)

`getAllPlayerData()` built each player in a joiner's `state_sync` as
`{...playerState, name, ...session.data}`: the player's WHOLE server state.
Every joining phone was told every other player's coins, bag, stashes,
quests, life skills, buffs and the anti-cheat's own histories, and the join's
`rpg*` claims (the phone's own coins, bag and weapons) went to everyone in
`player_join` too. Earlier passes cropped what they noticed (gear ids,
v2.3.2537; the gear stashes kept off the session, v2.3.2523) and left the
spread "behaviour-frozen".

- No phone read any of it: a peer is drawn from its position, name and look
  (wsClient.js, `peerCosmetics.js`).
- It was most of the snapshot: 2.3 KB for a brand-new character, 4.6 KB for a
  played one with a real look, so ~550 KB a join at 120 players.
- And it was a leak with a game in it: in No man's land the victim's bag is
  the killer's (nomansland.js), and anyone reading their own socket could see
  who was worth hunting.

**The rule.** What other players are told about a player is built from an
ALLOWLIST of what is public anyway (`PEER_PUBLIC_KEYS`, index.js: the look
relay's keys, the join's look, a tick's fields), never by spreading a state
object, and never by cropping the fields someone happened to notice. A field
added to `playerState` later stays private until it is put on the list on
purpose. `peer-view.test.mjs` holds every key a phone reads on the snapshot
road to the list, so the list cannot quietly starve a phone either.

## 175. "The creator fits a phone, and a phone held sideways is the same phone" (v2.3.3216)

**Plausible:** every creator scenario measures it at 390x844 or 390x664,
and a control below the bottom of the screen is one scroll away.

**Wrong:** on a touch screen the creator cannot scroll at all. That is
`overflow:clip` (v2.3.2394), the cure for the focus shove of §64. And held
sideways a phone is 300-430px tall. ENTER BRO TOWN sat at y 783 of a 390px
screen, Back and Reset under it, and the trait picker's tile grid was a
4-65px sliver. A new player holding the phone sideways could not make a
character at all. iPads held sideways (1024x768, 1180x820) lost ENTER too.
Two sideways scenarios (`landdash`, the sideways half of `goldrail`) had been
failing at the creator on main for this reason, which read as their own
breakage. The owner never saw it because they hold the phone upright.

**The rule:**

- A full-screen screen before the game is checked sideways as well as
  upright. Every control must be on the screen, and a tap at its centre must
  land on it (`elementFromPoint`, not a click by selector). Check at least
  844x390, 667x375 and an iPad's 1024x768. `mp-cclandscape` does this for the
  creator, on all nine trait tabs.
- A size that must fit the height is taken from the height: `--cc-avh`,
  `100dvh` with `100vh` before it, as the modal's own height falls back. Never
  from `vw`, which says nothing about how tall the screen is.



## 176. "An event that happens at a place can go to the phones near it" (v2.3.3245)

Most of them can: a swing, an arrow, a hit on a monster, a monster's slam.
A phone far away has nothing to draw them on, and the bytes and the room's
compressing grow with the square of the crowd (`docs/specs/events-by-place.md`).
But some events tell a phone something it KEEPS until the next one, and nothing
else on the wire tells it again. Sending those by place makes a phone that was
far away draw the world wrong when it walks up:

- `monster_kill` -- a phone in the Wheel keeps a copy of every monster, and
  the tick tells it only about the ones near it, so a kill is its only news of
  a far death.  A monster that comes back into reach still dead is read as a
  kill on the spot (`wsClient.js`, the tick's alive -> dead edge): a remnant
  pile that never goes away, and a death sound.
- `player_shield` -- the shield stays up, or down, until the next toggle.
- `monster_transform` -- the mummy that became a skeleton is on no other wire.
- `campfire_lit` -- sent once, and the fire lasts 45 s.
- `loot_drop` / `loot_claimed` / `loot_despawn` -- a pile lies there until it
  is taken; one a phone missed is invisible, and one whose despawn it missed is
  drawn forever.

**The rule.** Before placing an event type, read its client handler for state
that outlives the moment (a flag with no timeout, a list, a field the tick
does not resend), and keep that type room-wide.  `server/src/eventplace.js` is an
ALLOWLIST for this reason: a new type goes to everyone until someone has done
that reading and placed it.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 177. "A phone scenario that fails on main is a broken feature" (v2.3.3249)

Four phone scenarios failed on `main` for days, and each was logged as "broken
on main" while other work went round them. None was the game. Each was the test
drifting from a game that had moved on, or tests disturbing each other:

- **`mp-deathstrip`** read the forge's swinging sign (a building's moving part,
  `worldLife.js` `life_<prop>`) and a few dust particles as gear left on a
  corpse. The player dies a few steps from the forge. Its watcher also stood on
  the corpse's own tile, so its OWN shadow lay on the body.
- **`mp-firetrail`** told the worker it stood at (500, 500) in the meadow, but
  left the player at today's town spawn, (1014, 944). That is the meadow's
  south-east corner, so the camera stopped at the map's edge, and every fire the
  test dropped 90-130 px east of him was off screen. It also looked for a burn's
  number as "-37", which no build has drawn since the display scale (k 5: "-7").
- **`mp-petsmatter`** let Frost Ridge's snowmen kill the player in its ward
  fight about half the time. The death dropped the next section's target lock
  (`player_died`), so that section reported the golden catch's reveal as broken.
- **`mp-hitvoices`** and **`mp-slimeburst`** passed alone and failed in a list.
  76 of the 469 scenarios never closed their pages, and one browser serves the
  whole run, so every world they left behind went on drawing (software GL here)
  under the scenarios after it.

**The rule.**

- A scenario red on `main` is a question about the TEST first: read what it
  measured (positions, texts, the screen) against what the game does today,
  before reading it as a broken feature or quietly living with it.
- A test sets the player where it says it does. Telling the worker is not
  moving the player on his own screen.
- Look for a number as the game draws it: import the game's own conversion
  (`toDisplayDamage`, as `mp-hpscale` does), never the raw number.
- `run.mjs` closes every page a scenario leaves open (v2.3.3249). A scenario
  that only passes first in a list is measuring the box, not the game.

## 178. "Stop sending a far player, and the phone just keeps their last copy" (v2.3.3250)

It does keep it -- that is the trap. Presence v2 (`docs/specs/presence-v2.md`)
stops sending a phone the players far from it while its world map is shut,
and stands the 10 s ghost sweep down so their silence does not delete them.
Their last copy then stays where they were last seen, frozen, still walking on
the spot. Nobody sees it while it is far from them, so every server check
passed. But walk toward where they were, and they are standing there: a ghost.
About forty places read other players' positions -- bodies, pets, lights,
dust, sounds, PvP targets, the minimap -- and most of them do not even check
the zone, so hiding the copy in each one would have missed some.

- **The fix is where the copy's position is made, not where it is read.** The
  worker marks each roster `nr` (every player near you is in it), the phone
  marks a player missing from it `_away`, and once a frame (the peers'
  interpolation loop, visualSystems.js) keeps an `_away` copy at least 2,400 px
  from you along the line from you through it. Nothing that reads positions
  had to change.
- **Found by the phone test, written before shipping** (`mp-presence2`: the
  watcher walks toward where the walker was last seen). A test that only asks
  "was the far player sent?" passes a ghost.

**The rule.** When a phone stops hearing about something on purpose, decide
what its last copy does from then on -- a stale copy is not "nothing", it is
wrong data at a real place. And TRAPS #18 again: the page's channel lets out
only the message types it names (`map_watch` was dropped until it had a line).

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 179. "The lab is its own worker, so it cannot touch the game" (v2.3.3257)

Its own name, its own objects, no storage, deleted after every run -- and on
the Workers FREE plan it would still have spent the game's day. There the
Durable Object limits are per ACCOUNT, per day (100,000 requests, a web
request, call or alarm each or 20 incoming socket messages; 13,000 GB-s awake),
and past one Cloudflare refuses that work until 00:00 UTC for every worker on
the account. The lab's first design made about 25,000 requests a run: a
20,000-call flood, and a Door that looked for a flood's end every 5 ms, one
call a look. Run on a busy day, that is the game down until midnight.

- **Found by its first run, which never started:** the deploy was refused --
  "In order to use Durable Objects with a free plan, you must create a
  namespace using a `new_sqlite_classes` migration" (code 10097). The repo
  knew (server/wrangler.toml: "required for free plan"; ARCHITECTURE-HANDOFF's
  rows-a-day note); the lab's plan and its cost table assumed the paid plan.
- **The fix:** SQLite objects; a run sized to ~2,700 requests, under 3% of a
  day; a look every 50 ms; the account's use today read FIRST, and the run
  stopped if it could pass 90%; the paid plan's sizes only behind the "big"
  box.

**The rule.** Before anything runs on the account -- a lab, a load test, a
second worker -- ask which plan it is on and what it shares. Separate names do
not make separate limits. Every call between two objects is a billed request,
and so is every poll.

## 180. "A reconnect storm is everyone logging in again" (v2.3.3276)

It is not. A phone that drops mid-game (a deploy, a network blip) rejoins
where it stands: its join carries its zone and its place (wsClient.js,
`z: S.currentZone`, `x: S.player.x`). Only a fresh login comes in through
today's town, the veiled stop on the way down to the Wheel.

- **Found by the near-join measurement (tools/qa/load/join-bench.mjs), its
  first cut**, which modelled the storm as 1,000 logins: everyone sat in
  today's town at once, so every joiner was "around" every other. The near
  join's snapshots and player_joins came out exactly as big as before (0%
  saved), and its joins slower. Rejoining where each player stood, the same
  code saved 23% of the storm's bytes and 48% of the room's time on the joins
  at 1,000 players.
- **And a measurement in one process carries the run before it.** The memory
  probe's first cut (tools/qa/load/memprobe.mjs) built rooms one after another
  in one Node process: the previous room was still being collected while the
  next was measured, and two totals came out NEGATIVE. Each size in a process
  of its own gave clean numbers that grow as they should (and the bots' 120,
  8.1 MB, matches the runtime's own 8.3-9.4 MB, docs/specs/cap-120.md).

**The rule.** Model the event as the phones really live it: read what the
phone sends before you script a bot's version of it. And measure each size
from a clean start, or prove the last one is gone.

## 181. "A local worker sees the address you gave it" (v2.3.3280)

It does not, here. `server/wrangler.toml` has had a custom-domain route since
v2.3.3142 (`api.brotown.net`), and in local mode wrangler puts the route's
host in `request.url` -- `--local-upstream` "defaults to dev.host or route".
Nothing read the host until v2.3.3274 (#925), whose room rule makes a room of
any name only on a local host (flood.js `roomNameFor`). Every local worker the
QA tools started then saw `api.brotown.net`: a scenario with its own `?room=`
(15 of them -- mp-nearjoin, mp-partymap, mp-smallicons, mp-presence2,
mp-farpeer, mp-movediet, mp-quietphone, the market's, ...) got "no such room"
and its first socket an error at 0 s, and `load.mjs`'s `loadtest` room the
same. The default room still worked, so CI's two phone checks stayed green.

- **Found by** re-running PR #923's checks after merging #925: four
  scenarios failed at once with "<name> socket error"; a curl of
  `/ws?room=x` on the same worker answered 404 `no such room`, and the
  default room "Expected WebSocket".
- **The fix is the tools'**, not the worker's: harness.mjs and load.mjs start
  wrangler with `--local-upstream 127.0.0.1:<port>`, so `request.url` is what
  it was before the route. Starting one by hand for a private room, do the
  same: `cd server && npx wrangler dev --port 8787 --local --local-upstream
  127.0.0.1:8787`.

**The rule.** A rule that reads `request.url`'s host is tested against a worker
started the way the tools start it, and a tool that starts a worker says what
host it wants rather than taking wrangler's default.

Held by: tools/guards/traps-test-tools.test.mjs (tag 5323).

## 182. "A socket's messages are taken one at a time, so a handler need not be awaited" (v2.3.3291)

True of frames, false of a bundle, and the router had leaned on it in twenty
places. A frame of its own is one event, and while that event waits on storage
the Durable Object holds the next frame back (the input gate, handoff rule 9),
so `this._handleFarmAct(...)` with only a `.catch` after it was harmless: the
next harvest could not start until this one had read and written the bed.
v2.3.3254's bundles put up to 24 messages in ONE event, and the gate keeps
nothing apart inside an event. The loop awaited `_onMessage`, `_onMessage`
did not await the handler, and the parts ran side by side.

- **What it cost, measured on the real room code** (a storage that answers
  2 ms late and hands back copies): one ripe bed harvested 24 times in one
  bundle paid 48 carrots, not 2; ten copper ore sold 24 times paid 4,320
  gold, not 180; 24 buys out of a pile of one took 24. Any script could send
  that bundle.
- **Why no suite saw it:** every suite sent one message a frame, and ~90 of
  the 113 storage mocks answer at once with the stored object itself, where
  two parts barely overlap.
- **The fix:** every case awaits its handler where it calls it.
  `quiet-phone.test` §9 scans `_onMessage` for any async method called
  without `await` or `return`.

**The rule.** "One at a time" is a property of EVENTS, not of messages. Any
time several things the client asked for run inside one event -- a bundle, a
batch, a loop over a list -- each has to finish before the next starts, or
each will act on what the record said before any of them changed it.

## 183. "The phone says it is rolling, so it is" (v2.3.3292)

`dodging` rides every move message, and the move handler copied it straight
onto the player: `if (msg.dodging !== undefined) ps.dodging = !!msg.dodging`.
Both of the paths for a player's blow (the claim's rewind and `_strikePlayer`)
then skipped a player who was rolling. A flag the client SETS and the worker
OBEYS, with no end, is a switch: one move saying `dodging: true` and nothing
after it, and no player could hurt you. That covered No man's land (where a
death hands over your bag), wagered duels and the arena. The architecture
review measured it on the real room code: five sword hits, no damage.

- **Why it looked fine:** the phone always sends `dodging: false` when its
  roll ends, so every honest test saw short rolls. TRAPS #13's rule applies:
  audit a handler by what it WRITES, here a flag that gates damage, not by
  what the message is named.
- **The fix:** the worker charges a roll's stamina (`_handleAbilityUse`), so
  the charge opens a 1-second window, and the claim counts only inside it
  (`movement.js` `ROLL`, `_rollOn`). Anticheat §10.

**The rule.** A flag from the phone may say what it is doing. It may only
change what happens to it inside a bound the worker set itself: a window it
opened, a cost it charged, a cooldown it keeps. Look at every `ps.X = !!msg.X`
that another path reads as protection.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 184. "The input gate holds a trade together" (v2.3.3294)

**The plausible move.** A trade validates both sides, debits both, then
credits both, all inside one input-gated event. "The credits await storage
but input gates hold peers off the whole time" (trade2.js), so the trade is
atomic.

**Why it is wrong.** The gate keeps OTHER events out of the middle; it does
not make the event's writes one. Each `await` between two writes is a place a
restart can land (#147, #182), and every server merge restarts the room. The
trades saved both debits, then awaited a `_creditPlayer` per credit. A
restart in between took what both sides gave and paid neither, and a trade
lives in memory, so nothing ever comes back for it. `_creditPlayer` itself
did #147 the other way round: it stamped "paid", awaited that, then paid.
And two un-awaited credits to one player each rewrote the mailbox over the
other. Measured by the architecture review (`inbox.test` §8c): 500 gold lost,
50 gold gone in a gift trade, a staged weapon returned twice, 1 of 5 mailbox
entries kept.

**The rule.** "Atomic" means ONE synchronous run of writes with no await
between them, not one event. A swap with both sides online credits in the
same run as it debits (`_creditLiveTogether`). A payment's stamp is issued
with the payment's write. Anything that reads a record and writes it back
takes its turn (`_inboxSerial`). Test it on inbox.test's batch storage, at
every write.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 185. "A new monster attack needs its own copy of the hit" (v2.3.3296)

**Tempting:** a new kind of monster blow -- a cast, a patch on the ground, a
status that ticks -- gets its own `_xxxHitPlayer`: check the target, call
`_applyDamage`, push a `monster_attack`, save, check for death. Seven of them
were written that way, each copied from the one before.

**Wrong.** Every rule added after a copy is missed by it. Measured
(hit-door.test, v2.3.3296):

- the slam, the lunge, the slime burst, the boss and ground fire hit a
  harvester, against v2.3.1704's "A HARVESTER TAKES NO MONSTER DAMAGE, FULL
  STOP";
- the snow pile and the boss kept the block cost of 15 that v2.3.1731 renamed
  to the one constant of 10;
- a snowball's second shield test, measured from where it landed, blocks it
  through a shield facing away.

**The rule:** a new way for a monster to hurt a player is a row in
`MONSTER_HITS` (hits.js) and a call to `_monsterHit`. The wrapper decides who
is hit and for how much before the rail; the door does every step after that.
`hit-door.test` §10d fails any other file that calls `_applyDamage`.
**Receipt:** the seven copies are wrappers now, the 193 checks that measured
them passing unchanged. All three missed rules above were the owner's to
decide, and v2.3.3300 decided them (hit-door.md "Decided"): every blow leaves
a harvester alone, every block costs the one 10, and the wrong-way ball lands
(§187).

## 186. "Build the map a piece at a time by clipping each pass to the piece" (v2.3.3298)

The Wheel's blueprint is a list of passes that stamp shapes on cells, and it is
tempting to build a piece of it by running the same passes on a smaller array:
every stamp already clips to the array's edges. The owner's "Rebuild for 5x"
needed exactly that (docs/specs/wheel-in-blocks.md), and three passes read
past the piece they stamp:

- **The scattered features depend on order.** A clump is left out where an
  EARLIER clump already covers its middle (layout.js pass 2). Clipped, a piece
  cannot see a middle outside it, nor what covered it -- and that cover may
  itself have been left out by an earlier one. Two pieces then disagree about
  one clump, and the seam is a tree clump cut in half. The fix is not a wider
  margin (the chain has no fixed length) but working out whether a feature
  stands at its own middle, through the earlier ones that can reach it
  (`planFeatures` `stands`, remembered).
- **The bridges scan the river** up to 96 cells either way of a crossing.
  They are worked out once for the plan, from the river's own discs and the
  decks before them.
- **The ground's stages are averaged** over 28 cells, the walls over 11: the
  piece's blueprint needs those margins, on the WHOLE map's coarse grid and
  noise (ground.js `materialMap`'s `ox`/`oy`).
- And **where objects stand** (`placeObjects`) is decided one after another
  over the whole map, each clear of the ones before it: not cut into pieces at
  all, but baked (tools/world/bake-wheel-world.mjs).

**The rule.** A pass can be built a piece at a time only if every decision it
makes for a cell reads nothing past a fixed margin round it. Check by building
every piece and comparing it with the whole, cell for cell
(test-world-core "the Wheel in blocks") -- a piece that only looks right will
show its seam the day someone walks along it.

## 187. "Measure the shield from where the blow arrived" (v2.3.3300)

**Tempting:** a blow lands at a point -- a ball where it falls, a patch under
your feet, a blast at its centre -- so test the shield against that point:
`_blockArcCovers(ps, landedX, landedY)`.

**Wrong.** Where a blow lands on you is where you stand. `_blockArcCovers`
reads a direction under 1 px long as "covered" on purpose (a monster standing
inside your own body is not a flanking move), so a shield test measured from
your own feet passes for a shield facing ANY way. The snowball's second test
was exactly that (`_monsterStrikePlayer` from `atkX/atkY`, which for a ball
was where it landed): a shield turned away still blocked every ball, and
charged 15 for it, against v2.3.1705's own "a snowball you never turned to
face should get through exactly like a swing from behind does".

**The rule:** the shield is measured from where the blow came FROM -- the
monster, or for a ball its thrower (the door's `from`) -- never from where it
arrived. A blow with no direction (fire under your feet, a tick) is not
blockable at all: its row's `block` is null.
**Receipt:** hit-door.test §5, every blockable row, a ball from behind
included, lands through a shield facing away (v2.3.3300).

## 188. "A death keeps the tools and the quest's items -- that is a short list" (v2.3.3316)

`_keptThroughDeath` (gathering.js) keeps two things through every death: the
three gathering tools, and every **quest objective's** item. The second reads
like a handful of quest remnants. It is read off the quest table, and an
objective can name a FAMILY (`invPrefix`): the first quests ask for cooked fish
and for ore, so the carve-out was **every `ore_` and every `cooked_fish_`** in
the game, plus four monsters' remains. No man's land's loss ran through the same
carve-out, so a gatherer killed with a bag of iron and black steel ore dropped
nothing -- and a bag holding only ore and tools made no pile at all. The owner
saw it as "Opponents do not drop all of their items".

- **The fix (v2.3.3316):** a loss in No man's land takes the bag with no
  carve-out (`_spawnDeathPile`'s `all`, and the wipe beside it the same); the
  tools come back from Diego (`TOOL_SHELF`). An ordinary death keeps both.

**The rule.** Before reasoning about what a rule "keeps", list it: print the
set it actually computes (here `_QUEST_KEEP_SPEC()` and `_GATHER_TOOL_KEYS()`)
rather than reading its name. A family match grows with every quest that names
a family.

Held by: tools/guards/traps-money.test.mjs (tag 5760).

## 189. "Another player's stand-in can share yours: it is the same figure" (v2.3.3314)

**Tempting:** a pose that swaps the body for a painted figure (the cook, the
fire-lighter, the lumberjack) is baked once with your colours, and every other
player in that pose is drawn from the same picture. Their own shirt, armour
and head go on top, so they look like themselves. A bake per player looks like
memory thrown away.

**Wrong.** What the bake carries is colour, so a shared figure gives everyone
the colours of whoever it was baked for. v2.3.1713 wrote the trade down (your
skin on every peer's cook). Then v2.3.3146 baked your trousers and boots in
too, and every peer at a campfire wore them. The owner saw it: "Other players
cooking showed wrong skin color". The figure for nobody's colours is no better:
the unpainted lumberjack was the artist's orange, olive and grey. Measured
(mp-peercolours): every recoloured pixel of a peer's cook (~14,300 a frame)
and fire-lighter (~28,000) was the watcher's, and the lumberjack had none at
all. Each test's own screen, and every single-client scenario, looked right.

**The rule:** a baked figure belongs to the colours it was baked in. Key it by
them (`_standInColourKey`), hand it only to a player wearing them, and bake one
for anyone else, capped and let go (effectsRenderer `_peerFigure`). Until a
player's own figure exists, draw their walking body, never another figure.
Check it from a second screen, off the drawn texture against the shipped strip
(mp-peercolours), as no screenshot or own-screen test can show it.
**Receipt:** 57/57 with the fix; against the old build the cook's and the
fire-lighter's colour checks fail with every recoloured pixel the watcher's.

## 191. "A blob written by current code is current-shape" (v2.3.3303)

**Tempting:** `_saveRpg` writes from the code's own fixed field list, so stamp
the save with the constant `RPG_SCHEMA_VERSION`: whatever it writes is the
current shape by construction, and the next load skips every migration.

**Wrong.** It is the current LIST of fields, not the current SHAPE of what is
in them. When a migration throws on a load, the registry fails open: it stops
there and leaves the blob in its old shape to retry next time. The join that
follows every load saves, and the constant marked the failed migration done
on that very join, silently -- it never ran again. Every shape fix after
v2.3.2592 went into a join-time heal for that reason. The same constant on a
rolled-back worker writes a NEWER worker's blob back with an older `_v` and
field list.

**The rule:** a save stamps the version the load really reached
(`_rpgSaveVFor`), and a blob above `RPG_SCHEMA_VERSION` is refused at the join.
**Receipt:** migrations.test, the v2.3.3303 section: a blob one short whose last
migration throws stays one short through the real join, runs again once
mended, and a newer blob closes the join with nothing written.


## 190. "A new effect for the others is just a broadcast" (v2.3.3304)

**Tempting:** to show the others something new your phone does -- a wave, a
spark, a new kind of shot -- send `S.channel.send({type: 'broadcast', event:
'my_new_thing', payload})`. The router has no case for it, so its default
branch relays it to the room, as it relays a swing or an emote.

**Wrong since v2.3.3304.** The default branch relays only `RELAY.TYPES`
(server/src/relay.js). A type that is not on it is dropped without a word, so
the new effect works on the phone that sends it and on nobody else's -- the
kind of break that looks fine in a one-phone test. And reading the payload's
own `id`, `from` or `fromName` as the sender was the other half of the old
relay's trouble: a script relayed "Bob died" in Bob's name.

**The rule:** a new relay is a line in `RELAY.TYPES`, with a word on who sends
it, in the same PR as the phone's send. The worker rebuilds every relay in its
sender's name, so a handler reads the sender from `from` (or the payload's
`id`, which the worker now writes). **Receipt:** `relay.test` §6 fails a
broadcast in src/ that is not a router case or a relay.


## 193. "A workflow can push a side branch, and nothing else notices" (v2.3.3308)

**Tempting:** a workflow keeps its output on a branch of its own
(`provenance`, the proofs), pushes with the workflow's token, and finds that
branch with `git ls-remote --heads origin provenance`. GitHub starts no
workflow for a push by that token, so it seems nothing else happens.

**Wrong, twice.**

- Cloudflare Pages is a GitHub App, not a workflow: it builds a preview of
  EVERY branch pushed, by anyone. A branch with no site is a failed build on
  every push, on a free plan's monthly count of builds.
- `git ls-remote <remote> <name>` matches the END of a ref's name.
  `provenance` matched `refs/heads/claude/provenance`, this very PR's branch,
  so a first run would have taken the branch for there and failed fetching it
  (found by tools/provenance's simulated runs).

**The rule:** a workflow's commits to a side branch START with
`[CF-Pages-Skip]` (Cloudflare's own marker; it must be the prefix). The
opposite holds for a commit that must reach the site: optimize-assets.yml
leaves the marker out on purpose. And a ref is named whole:
`git ls-remote --exit-code origin refs/heads/provenance`.
**Receipt:** provenance.yml and proofs.mjs `message` (the selftest's 7a).

## 192. "A hidden Text has let go of its picture" (v2.3.3310)

**Tempting:** a speech bubble, a name, a "+25 G" is done with, so set its
container's `visible = false` and keep it for the next one. Hidden, it draws
nothing, so it costs nothing.

**Wrong.** A Pixi Text's picture goes up to the graphics chip at its first
draw and stays there until the text changes or the Text is destroyed --
hidden or not. Measured (mp-membudget, a phone at 3x, with every texture on
the chip listed at each stop): every townsperson's last speech bubble kept its
picture while hidden, 1,024 x 256 for two lines, 1 MB each, for the rest of
the visit -- and every other player who ever spoke near you the same. The
townsfolk say a new line every 8-23 s wherever you are, and their bubbles were
drawn even with you a land away. The memory check's third trip came home 4 MB
above its second whenever townsfolk said their first lines late, which went
red on #936 and #937 against main's own code.

**The rule:** words that are gone for good are destroyed (the Text hands its
picture back to Pixi's pool, which lets it go after 30 s unused:
texturePoolTrim.js), or set to '' -- never only hidden. And nothing is drawn
for a speaker nobody can see.
**Receipt:** effectsRenderer `_updateChatBubbles` destroys a bubble when it
goes and draws no townsperson's more than 2,400 px from you. mp-membudget,
two runs each: home after three trips 83.2-85.2 MB of the chip on main,
78.1-80.2 with this; the third trip against the second +2.1 and +0 on main
(+4.1/+4.2 in CI), -1.6 and -1.5 with this. mp-chatbubble and mp-chatfont,
25 of 25.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 194. "Reading the canvas's context only looks at it" (v2.3.3313)

**Tempting:** to learn something about the GPU -- its biggest texture, whether
its context is lost, a thumbnail of the screen -- call
`canvas.getContext('webgl2')` on the game's canvas. It hands back the context
Pixi is drawing with, so it reads like a getter.

**Wrong.** A canvas's context is made by whoever asks FIRST, with what THEY
ask for, and every later ask gets that one. A bare `getContext('webgl2')` on a
canvas Pixi has not taken yet makes the context with WebGL's own defaults --
no stencil buffer (and the depth buffer and multisampled drawing buffer the
game turned down, tens of MB on a 3x iPhone) -- and Pixi, asking a moment
later with `stencil: true`, is handed it
and only warns. With no stencil buffer every mask draws unclipped: the Wheel's
minimap (a stencil mask, wheelMinimap.js) covers the whole screen with its map,
the owner's "loading from a saved character will show the game as an enlarged
minimap", until the page is left. Two things asked bare: the crash report's GPU
line (crashTrap.js `_doFlush`, `document.querySelector('canvas')`), sent 1.5 s
after any boot with something in the crash log or after any error, and the
black-screen watchdog's sample (BroTown.jsx, on its own clock). The game's
canvas is up a moment before Pixi takes it -- Pixi's first renderer loads its
library file first -- as a character is played from the list at the login,
and on the fresh canvas of every rebuild: a report or a sample in that moment
took the canvas. A race, so "often", and gone after logging out and in.

**The rule:** the game's WebGL context is read from the renderer
(`window._pixiRenderer.app.renderer.gl`, BroTown's `_wdGl(cv)` -- the
renderer's, and only for the canvas it draws on), never by asking a canvas.
A canvas no context was made for is read as an image (drawImage), which makes
none. And should a context ever come up without a stencil buffer again, the
game says so in the crash log (`gl-no-stencil`) and swaps in a fresh canvas,
once a page, whose context asks for what Pixi asks by default (the depth
buffer too, in case a device gives no stencil buffer without one).
**Receipt:** mp-savedload -- a saved character played from the list with a
crash log on the phone, the race made certain (Pixi's file held back while an
error in the page sends a report) and the safety net (the test takes the
context bare first): on main without it the report took the canvas and the minimap
covered the screen; now the renderer's context every time, the minimap in its
box.

Held by: tools/guards/traps-frame.test.mjs (tag 5764).

## 195. "A socket with no Origin is a forger's: refuse it" (v2.3.3312)

**Tempting:** the server now lets only the game's own sites open a socket
(server/src/origin.js), by the address a browser writes on every connection
(`Origin`). A browser ALWAYS writes one, so a connection without it cannot be
a player -- refuse it too, and the lock looks airtight.

**Wrong.** A connection without an Origin is a PROGRAM, and most of them are
ours: Node's WebSocket sends none (measured, Node 22), nor does the `ws`
package or curl -- so the load test, the bot lab, the crowd bots, the
Cloudflare lab and every tool under tools/qa/load would be refused, and
nothing would be stopped, since a program can write `Origin:
https://brotown.net` as easily as leave it out. The Origin is a browser's
word about the PAGE: unforgeable by a web page, worthless against a program.

**The rule:** an Origin check refuses what a web page cannot fake (another
site's address, `null`, a look-alike) and lets a missing one through; it is a
lock against other WEBSITES -- copies -- never against bots. Anything that
must stop programs needs a check a program cannot pass by typing a header
(the message limits, the account check).
**Receipt:** origin.test.mjs §1 ("no Origin is a program") and the mutation
that refuses it.

## 196. "The Wheel is 43,008 px, its middle 21,504" (v2.3.3315)

Since the owner's "Rebuild for 5x" (docs/specs/wheel-5x.md) there are two
Wheels, and the worker plays the long one unless its kill switch says the
short one. Every number copied from the short one now names the wrong place:
21,504 is a corner of the sea on the long Wheel, the Frost Ridge spot a test
hopped to (18,464) is levels 1-5 instead of 6-10, and a test that counts 384
monsters finds 1,920. Three ways it bit while the long Wheel was built:

- **A hard-copied spot.** Twenty phone scenarios and load tools stood at
  short-Wheel numbers. They now read the live Wheel from the live spawn table
  (`H.wheelGeom()` in tools/qa/mp/harness.mjs: its middle, the way in,
  `along(land, tier)`, a blueprint of a few cells; `WHEEL_CENTRE` in the load
  tools). A spot that is "the hub moved to the middle" may be shifted
  (`shift`); a spot that is "a land's second stretch" must be worked out.
- **A join that says nothing about the Wheel it draws.** A phone that does not
  send `ws` (the sizes it draws, src/game/wheelSize.js) is OUT OF STEP with
  the long Wheel: no monster targets it, no hit lands on it and No man's land
  holds no rule for it (wheeltables.js `_wheelInStep`). That is right for a
  tab left open across a deploy; for a test it means every combat check runs
  against a player nothing can touch. Server suites and load bots join with
  `ws: [1, 5]`.
- **A whole-map build in a tool.** `buildBlueprint(PLAN)` was cheap; the long
  plan's whole blueprint is ~600 MB and ~25 s. Tools and tests ask
  `layout.js buildBlueprint(plan, rect)` for the few cells they read, and read
  the objects from the bake (`public/world/placed5/`), never `placeObjects` on
  the whole long map.

**The rule.** Never write a Wheel coordinate, size or count into code or a
test. Read it from the table the worker plays (`server/src/wheelspawns.js`,
`WHEEL_LONG`), or from the game's per-size copies (`WHEEL_GEOM`, `WHEELS`,
`NML_CENTRES`), which test-world-core holds to the tables.

## 197. "A filter's area is the piece, so lay the piece's light across it" (v2.3.3321)

**Tempting:** a per-sprite filter that lights one side of a piece -- the metal
sheen's sun side (lightfx/glint.js) -- is written against `p`, the fragment's
place in the filter's own area, 0 to 1 across the sprite's frame. On the body
and its armour it looks right, and mp-sheen's sun check passed on them.

**Wrong.** The filter's area is the SPRITE's frame (its whole `orig`, placed by
its anchor), and only the body and its armour share one. A held weapon is a
picture of its own, a big frame turned and flipped in the hand with the blade
at one end of it: across that frame "the side facing the sun" was wherever the
frame's own left lay, and a greatsword's highlight sat on the side AWAY from
the sun -- the figure's left third 0.35 brighter under a left sun, where the
armour alone reads 1.0.

**The rule:** what belongs to the FIGURE -- the sun on it, a gradient over it --
is laid across the figure's frame, handed to each piece in its own frame's
0-1 units (glint.js `uFig`, `frameBoxNow`: both boxes from the transforms as
they are this frame, the way Pixi's filter area is made); `p` alone is right
only for what belongs to the piece itself (its outline, its own rainbow).
**Receipt:** mp-sheen "it follows the sun" with a steel greatsword in hand: the
left third 0.35 -> 1.0, the right third 1.0.

## 198. "An empty monster list means the worker runs none here" (v2.3.3318)

**Tempting:** to send a phone fewer monsters on its way into a zone, just send
fewer: the tick will tell it about the rest as it walks up to them.

**Wrong, twice over.** A tick's monster says where it is and how it is doing
(tick.js `monsterWire`: id, place, HP, alive), never what it is -- its kind,
level, land and skin -- and the phone updates only the monsters it already
holds (wsClient.js, the tick's monsters): a monster the arrival left out is
never drawn at all. And an EMPTY arrival list was the phone's sign that the
worker runs no monsters in this zone (`_applyZoneMonstersMsg`, state_sync):
it turns the server's monsters off and makes its own. BroTown's square, where
every login lands, has no monster within reach, so the obvious trim sent an
empty list there -- tried in the five-times Wheel (v2.3.3315) and taken out
for exactly this.

**The rule:** a list that is not every monster says so -- `mnear: 1` on the
zone_state, `monstersNear: 1` on a join's state_sync -- and goes only to a
phone that asked for it (`wn: 1`); and a monster first coming into such a
phone's reach comes whole, in the snapshot's own wire (`mw`, spawnscale.js
`monsterSnapWire`), before the tick that first moves it.
**Receipt:** server/src/wheelnear.js, `wheelnear` suite (the town square's
way in 580 -> 140 KB, the 29 around you among Frost Ridge's first stretch,
each once, the kill switch, a cold room's first join); `mp-wheelnear`.

## 199. "A new folder of baked files is cached like the old one" (v2.3.3319)

**Tempting:** to put a new set of baked files beside an old one -- the long
Wheel's `public/world/placed5/` beside the short one's `placed/` -- fetch them
at the same kind of `?v=<fingerprint>` address, and take the caching to be
the same: a new bake is a new address, so a phone can keep each file forever.

**Wrong.** The address only makes keeping them SAFE. What makes a phone keep
them is `public/_headers`, and its rules are by path: `/world/placed/*` names
the old folder and nothing else. `placed5/` (v2.3.3315) went out with no rule,
so the default caching asked about its 700 KB of objects and pictures again on
every visit, on the very Wheel every player plays -- and nothing failed, so
nothing said so.

**The rule:** a new folder under `public/` that the game fetches at a
fingerprinted address gets its own `_headers` rule in the same PR, beside its
sibling's. **Receipt:** `/world/placed5/*` in public/_headers (with the world
map's detail tiles under it, src/ui/worldMapDetail.js).

Held by: tools/guards/traps-test-tools.test.mjs (tag 5323).

## 200. "The test watched for 1.4 s, so the shot had its chance" (v2.3.3321)

**Tempting:** a phone scenario gives a shot, a cast or a pose a fixed window
on its own clock -- "settled 1.4 s after the shot", "the kick in the 20-200 ms
after the cast", "born within 40 ms" -- sized by what a phone at 60 fps does,
and reads a miss in that window as the game's.

**Wrong.** The game moves by FRAMES: a staff bolt flies 5 px a frame times
`_dtScale`, which stops at 3, so on the QA box drawing a few frames a second it
flies 40-75 px a second of wall time, not 300. And a sampler in
requestAnimationFrame runs after the frame's whole work, a few hundred ms after
the renderer worked the pose out. On `main` that read as broken weapons and
casts: `mp-hitreal`'s "dropped by the worker" was a bolt still in the air (or
its claim just sent) when its 1.4 s shut -- every one a staff shot at 153-239
px, the bow's 24 px arrows landing -- and `mp-staffcast` filed the frame drawn
at the kick's peak past its window, saw no bolt "born", and closed the big
bolt's watch at 1.6 s with the crash one frame away.

**The rule:** time what is drawn by the clock it was drawn at -- the renderer's
`now` on the probe (`__btWeapon.at`, `__btStaffFx().at`) -- and wait for a shot
until it is over (gone from `S.arrows`, its claim answered), up to a cap, never
a window sized for 60 fps. Where a page simply cannot do what a check needs
(two frames inside a 200 ms grace at 130 ms a frame), say so as a skip with the
frame time, never as a red guard.
A quiet box can hide it: main's `mp-staffcast` passes alone and failed in the
sweep. `BT_QA_CPU_THROTTLE=<rate>` (harness.mjs, Chromium's own throttle) runs
every page that much slower, so a check can be tried as a slow phone sees it.
**Receipt:** at `BT_QA_CPU_THROTTLE=6` on the same build, main's
`mp-staffcast` read 4 staff behaviours as broken (charge 0.8 at release, one
bolt "born", no crash, no blast ring) and this one none of the 30 it measures;
`mp-hitreal`'s staff rows went from 10 of 16 red in the sweep's two runs
("dropped by the worker", every one at 153-239 px) to 1 of 24 in three runs,
and its empty ember turned out to be the player walked out through the zone's
door into the World View (the phone and the worker both said so, once the
check asked them).  Still open: about one bow arrow a run, at 190-240 px,
flies its full length past a target that barely moved, before and after.

**And the server's suites (v2.3.3639).** Eight places in six suites started
the room's real tick loop, waited `TICK_RATE x N` ms and read the socket:
`tick` (three), `armorgrade`, `chatmod`, `petsmatter`, `sprint`, `wheelzone`.
On a busy machine 66 ms can pass with no tick run at all. The precheck, run
beside a five-player phone soak, failed `tick` ("all 501 events delivered":
500, one tick) and on the next try `petsmatter` (no tick to read). Both pass
alone. Each now calls `ticksRun(room, n, ms)`: the same window, then on until
the loop's own `tickSeq` has moved `n` ticks, at most 5 s more. On a quiet box
nothing changes.

## 201. "Accept tut_1 to tut_4 and every land is open" (v2.3.3321)

**Wrong since v2.3.3179.** Each tutorial step opens one of the old lands
(tut_1 Frost Ridge, tut_2 the Verdant Wilds, tut_3 the Wind Dunes, tut_4 the
Flame Fields: movement.js `QUEST_ZONE_GATE`), and the checks opened them all by
sending the four `quest_accept`s at once. The worker now refuses a step taken
ahead of the step before it (quests.js `_questBarred` 'order'), so only tut_1
is taken: Frost Ridge opens, and the other three say "not on your map yet" and
nudge you off the trail-head. Fourteen checks still copied the old loop on
main, and every one that walks to the Verdant Wilds, the Dunes or the Flame
Fields stood at a shut door (`mp-deathtex` "reached ember" on the sweep of
2026-10-17).

**The rule:** open the lands with `H.openLands(P, wsPort)` (harness.mjs,
v2.3.3283): tut_1 the player's way, then the test lever `/dev/unlock`, waiting
until the page has heard tut_4 is open. Never copy the four-quest loop from an
older scenario.

**Receipt:** the fourteen (`mp-dashhit`, `mp-dashreal`, `mp-deaddoor`,
`mp-deathgold`, `mp-deathtex`, `mp-dunes`, `mp-fightsoak`, `mp-figscale`,
`mp-lockrings`, `mp-moncue`, `mp-perfdrift`, `mp-tapswing`, `mp-texdrift`,
`tex-attrib`) call it now; `mp-monstertrim`, `mp-townscenery`, `mp-exitmark`
and `mp-zonebanner` already did.

## 202. "A lenient branch for old phones is only ever used by old phones" (v2.3.3322)

**Tempting:** keep a forgiving path for clients older than a message, count
its uses "for visibility", and move on. Here it was a harvest strike with no
`extraction_start` behind it ("Permissive on missing extraction state (DO
restart mid-attempt, legacy clients)"), paid with no timing check.

**What happened:** every phone has sent the start since v2.3.1704. For the
next 1,600 versions the branch's users were scripts, plus two honest moments
nobody had written down:
- a strike replayed after a dropped socket, whose record the close handler
  had just deleted;
- a harvest that spanned a deploy.

The count sat on a session nobody read. A record for ANOTHER node wasn't even
counted. In the bot lab the branch paid obsidian 48 times an honest miner's
rate (docs/specs/antibot-review.md §1).

**The rule:** when the last client that needed a lenient branch is gone,
retire it. First list every HONEST way a request can still arrive without
what the branch forgives, then give each its own narrow allowance:
- the record outlives the socket, so the replay is timed against it;
- a room restart gets one recovery strike in ten minutes.

Anything that is none of those is refused, and refused visibly (the node shown
standing again, the refusal counted as bot evidence). A lenient branch nobody
needs is an open door. One whose honest users nobody has listed can't be
closed safely.

**Receipt:** harvest-proof.test (43 checks, 11 mutations caught),
mp-recoverpay. The lab's obsidian script went from 2,400 harvests an hour to 6.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 203. "Turn the per-message slack into a capped budget and keep refusing what it can't cover" (v2.3.3325)

**Tempting:** the speed check gave every move 80 px of slack, so a script
sending many moves went many times faster. Make the slack a budget that
refills at the check's speed, cap it at a few seconds, and refuse a move it
can't cover, as before.

**What happens:** the old check refused a move and kept the player where they
were, and judged the next move from there too. Under the per-message rule a
gap that opened closed as soon as the player paused long enough for one move
to cover it. Under a CAPPED budget, a gap bigger than the cap never closes:
the player walks on, every move is judged from the old place, the budget
fills to its cap and stops. An honest phone after a long stall is pinned for
good, and its shield and facing are dropped with every refused move.

**The rule:** a limit on how fast the server's copy moves must never leave it
stuck. Take a move AS FAR AS THE LIMIT REACHES, toward where the phone says it
is, and keep following between moves until the copy is there. A script still
gets only the limit's speed; an honest phone is never pinned. Then nothing
needs "the next move is free" to recover, and every such bypass (a refused
zone, a server-placed move, a zone change back into the world) can be closed.

**Receipt:** move-budget.test (62 checks, 14 mutations caught): a phone 300 px
ahead and walking away is caught in 1.2 s, never under the old rule; a claim
10,000 px off is reached in 20 s with no further move. The lab: a script
2,909 -> 656 px/s, an honest walk unchanged.

## 204. "A reconnect is one more move: judge it by the move budget" (v2.3.3327)

**Tempting:** a reconnect should start where the server last had the player.
Remember that place at the close, and judge the join's claim as the next move
would be judged: the same budget, 3 s of the limit and 80 px.

**What happens:** a dead connection is not noticed at once. The phone sends
into it and hears nothing for up to 15 s (wsClient.js `DEAD_PIPE_MS`), and the
player walks on the whole time. At the fastest honest stack that is 6,600 px,
8,800 sprinting, 13,000 on the Swift Draught. A 1,580 px budget puts the
server's copy 5,000-11,000 px behind the phone, and the follow catches up only
by what the limit beats the walk by (500 - 441 = 59 px/s): minutes. All that
time the monsters, the harvest's reach and the dungeon's mouth are judged from
somewhere the player isn't.

**The rule:** a reconnect's allowance is the TIME SINCE THE SERVER LAST PLACED
THEM at the fastest an honest phone can go while it is not heard from (the
walk's bound with a sprint, which no message billed), uncapped. A script that
reconnects is still held to that speed on average, because the time it spends
away is the time its allowance grows. Carry the budget across, never refill
it. And know when there is nothing to judge from (no memory after a deploy):
trust it then, rather than judge from a guess like the arrival.

**Receipt:** last-place.test (57 checks, 19 mutations caught: a 3 s cap fails
five honest reconnects). The lab: a script reconnecting every 3 s 33,333 ->
694 px/s, every honest reconnect taken.

## 205. "The lock draws each shadow at the same fraction of a texel, so roundPixels keeps it there" (v2.3.3338)

**Tempting:** the shadow layer is drawn on a grid locked to the world (§141):
every shadow lands at the same fraction of a texel every frame and only ever
moves by whole texels, so Pixi's roundPixels, on for the whole app, snaps each
corner to the same place every frame. Nothing to do.

**What happens:** inside a filter, roundPixels rounds against the global
`uResolution`, which is the render target's FULL size, and a filter draws into
a texture from Pixi's pool, rounded up to a power of two, of which it uses only
its frame (RenderTargetSystem sets the viewport to the frame). On a 390 x 844
phone that is a 394 x 848 frame in a 512 x 1024 texture, so the "pixels" it
snapped to were 0.77 x 0.83 of a texel, anchored at the screen's edge. Each time
the camera crossed a whole pixel, every corner and every building column
re-snapped by a different amount: a shadow up to ~1.4 device px off its prop,
jumping up to ~2.2 between frames, while the prop (drawn straight to the
screen, where the grid is exactly one device px) stood still. The owner, again:
"prop shadows right now still flicker as you run around". The lock's own test
stepped the camera one device px at a time, seven steps: two crossings, and
between crossings the locked picture cannot change, so the average hid them.
And on an iPhone the filter read its picture at `mediump` (Pixi's default for a
fragment shader), a half float there: the lock's smooth slide back moved in
steps of a quarter to half a texel. A desktop, and the QA box's software GL,
run mediump at full precision, so no picture here can show that part.

**The rule:** never trust roundPixels for anything drawn through a filter, a
render texture or a mask unless that target's texture is exactly its frame:
draw such pieces unsnapped (shadows.js `installNoSnap`, which clears
`roundPixels` on any batched piece marked `_btNoSnap` after the rest of the
batcher hooks have had their say). Give any shader that reads a picture at a
sliding coordinate `highp` (`preferredFragmentPrecision`, as wheelWater.js).
And when you measure motion, step by WHOLE pixels as well as fractions, across
AND down: a sub-pixel step only crosses a pixel now and then.

**Receipt:** mp-shadowlock (23): a whole CSS px a step, across 0.0332 -> 0.0003
of a luma level a pixel between steps (`?shadowsnap=1` against now), down
0.1098 -> 0.0184; v2.3.3149's own one-device-px measure 0.011 -> 0.0011.
`?shadowsnap=1` and `?shadowhp=0` put each back, to compare on a phone.

## 206. "A special nobody paid for is a cheat: drop it" (v2.3.3334)

**Tempting:** a hit on a monster marked `special` should count only after the
worker charged a special's mana. So drop a special claim with no paid swipe
behind it, as a forged claim deserves.

**What happens:** the phone fires its special on its OWN count of its mana
(playerActions.js) and sends the swipe beside it. When the worker's mana is
lower -- an echo not back yet, a regen tick apart -- it refuses the swipe, and
the special still flies and still lands on the phone. And the tutorial's free
special sends no swipe at all. Dropped, an honest player's special deals
nothing: the arrow hits, the number pops, the monster's bar does not move.

**The rule:** an unpaid special is an ORDINARY hit. Roll it as one, under the
ordinary per-monster lane, with an ordinary hit's knockback and splash. A
forged special buys nothing more than an honest swing, and an honest special
the worker could not charge still lands like a swing.

**Receipt:** hit-proof.test (66 checks, 26 mutations caught: "an unpaid
special is dropped" fails eight).

## 207. "A test can hand the phone its bow" (v2.3.3334)

**Tempting:** a phone scenario that needs a bow or a staff writes one into the
page (`S.rpg.rangedWeapon = {...}`, `R.staffWeapon = {...}`): the game draws
it, fires it, and the hits land.

**What happens:** since v2.3.3334 a bow or staff hit on a monster needs that
weapon in the WORKER's own slot (server/src/hitproof.js), and the phone's copy
is never asked. The shots still fly and still pop numbers on that phone, but
the worker refuses every one: its monsters are never hurt, shoved, turned or
killed. A test that watches only the phone (a sprite, a flight, a sound, a
monster made on the page) is untouched. One whose fight goes on -- the
monsters it shoots at, where they stand, what they drop -- is reading a fight
no real archer has: mp-orbrange read it as its aimed orb ending 558 px from
its mummy, because the unhurt mummies had crowded the player.

**The rule:** a scenario whose bow or staff hits must land on the worker arms
the worker, as a player is armed: `H.devOp(wsPort, 'kit', id, { what:
'weapons' })` (the test panel's starter weapons, into the stash), then
`H.equipWeapon(P, 'staff', 'staffWeapon', 'staff')` (or `'bow',
'rangedWeapon', 'ranged'`: the game's own equip_request). A monster made on
the page (`F.createMonster`) is the page's alone, and needs neither.

**Receipt:** mp-orbrange's new guard (the worker holds the staff), and its
interceptions back to 5 of 5 as on main.

## 208. "Clearing a Graphics that is already empty costs nothing" (v2.3.3339)

**Tempting:** draw a screen flash, a HUD mark or a minimap road the simple way:
`clear()` it at the top of every frame and draw whatever is needed. When nothing
is needed it stays empty, so the clear is free.

**What happens:** `clear()` on an empty Graphics still marks it changed, and in
Pixi 8 any change to a batchable Graphics makes its render group rebuild its
whole draw list (GraphicsPipe.validateRenderable returns true, so
`structureDidChange`). The screen's flash, atmosphere and HUD graphics are empty
nearly always and were cleared every frame, and the minimap's quest road was
cleared and drawn again every frame standing still, so the screen's draw list
was rebuilt every frame for nothing. Found while chasing the owner's "30fps to
40ish fps" with `mp-frameprofile`, which names the renderable behind every
rebuild.

**The rule:** clear a Graphics only when it holds something
(`g.context.instructions.length`, effectsRenderer `clearIfDrawn`), and redraw
one only when what it shows has moved (a signature of its geometry, as the
minimap's party rims and road do). When a frame-time question comes up, count
the rebuilds before guessing (`mp-frameprofile`'s "rebuild asked ... by").

**Receipt:** mp-frameprofile: the screen's list rebuilt every frame (2.6 a
second at 2.6 frames a second on the QA box), standing or walking; after, never.
mp-speedtest check 8.

## 209. "A refused login is a refused login: send 'auth'" (v2.3.3344)

**Tempting:** the device lock refuses a join, and the join already has a
refusal for a bad login, `join_rejected {reason: 'auth'}` and close 4003
(join.js). A refusal is a refusal: reuse it.

**What happens:** the phone answers 'auth' by throwing its Login Key away and
making a fresh character under a new one (wsClient.js, v2.3.1116: the cure for
a key that no longer matches). For a device refusal the key was RIGHT. The
player's real character would be swapped for a level-1 stranger on that device,
with the key kept only in `bt_passphrase_prev`. And counted as a failed key,
five refusals would lock the character's own device out for a minute.

**The rule:** a refusal of the right key has its own reason (`'device'`) and its
own close (4016), and never counts toward the five-tries lockout. An older phone
treats a reason it doesn't know as final: no new character, no retries. A newer
one shows the device screen (src/ui/DeviceScreen.js).

**Receipt:** device-lock.test catches both "the refusal says auth" and "a
refused device counts as a wrong key" (24 of 24 deliberate breaks caught), and
mp-devicelock refuses a new phone with the code, its key kept, and lets it in
after the owner's pass.

Held by: tools/guards/traps-saves.test.mjs (tag 5761).

## 210. "The figure is at (world - camera) x scale on the screen" (v2.3.3407)

**Tempting:** a point in the world is drawn at `(x - camera.x) * scale`, so
that is where it is on the screen -- compare it with a pointer's `clientX`.

**What happens:** that is where it is in the CANVAS. The canvas is not always
at the screen's corner: on a computer the game plays in a centred column
(game.css v2.3.1715, black bars beside it), and sideways the world is offset
by `--world-x`. The harvest's gesture fell back to "on the character" when the
right button was hidden, worked out this way: at 1280 x 800 the point lay at
x 218, in the black margin left of a column at 422..858. No press could reach
it, and a computer's harvest waited at its full bar for ever (the owner: "I
don't think you can harvest lifeskills right now on the computer"). The disc's
ghosting test had already learnt this sideways (v2.3.2472) and subtracts the
canvas's own rect.

**The rule:** world -> screen is `canvasRect.left + (x - camera.x) * scale`
(and the same for y). Read the canvas's own `getBoundingClientRect`, never
assume it is at 0, 0 -- and test on a computer's window, not only a phone's.

**Receipt:** mp-deskharvest step 4: with the button hidden the anchor is on the
figure (within 2 px of where it is drawn), inside the column.

## 211. "An invisible strip at the screen's edge only catches what lands on the world" (v2.3.3407)

**Tempting:** iOS reads a swipe from the bezel as its back gesture, so lay a
transparent strip down the left edge, above the game, and cancel every
touchstart on it (v2.3.112). Nothing visible lives that close to the edge.

**What happens:** things DID live there, and kept arriving. The strip was 18 px
wide, full height, z 40, appended to the body -- above everything outside the
game's wrap. The top bar's logout button starts at x 6, a sideways page's ◂
back arrow at 8, the sideways ▴/▼ fold chip at 8, the band's CLOSE pill at 8
and its first column of bag tiles at 9: the left part of each took no tap. The
UI review's numbered pictures (tools/qa/ui-review) marked them "covered" on
every sideways screen; v2.3.2563 had already found the Special button half
dead and MOVED it off the strip, and the next control to land there did not
know the rule.

**The rule:** a guard is a LISTENER, not a layer: on the document, capturing,
it cancels a touch that starts at the edge on the world and lets one that lands
on a control through (BroTown.jsx `EDGE_CONTROL`). Nothing invisible lies over
a control. Never fix a covered control by moving it off a hidden layer: fix the
layer.

**Receipt:** mp-edgeguard: real touches at x 10 work the logout, the ◂ arrow,
both fold chips and the band's first bag tile (all six fail on the strip), and
a thumb at x 8 on the world still starts no walk.

## 212. "A window that fits a phone held upright fits one held sideways" (v2.3.3407)

**Tempting:** build the window on the 390 x 844 design target, centre it on a
scrim, and it works on every phone.

**What happens:** sideways the same phone is 390 px TALL. Ace's coin flip is
about 600 px: centred on a scrim that does not scroll, its tabs ran off the top
and its Flip button off the bottom -- the coin could not be flipped. Diego's
drawer is a fixed 226 px whose shelf slots are a fifth of its width: 111 px
square beside a 594 px drawer, so his shelf pushed "His shelf" up under his
name and the ✕ with it -- and the bag it trades with is not under it sideways
at all (it is the side column), so nothing could be sold.

**The rule:** a window holds itself to the screen (`max-height: 100%`, a column
whose body scrolls) and sizes its parts against the room it has, not a fraction
of a width that grows sideways. Ask "where is the other half of this window
sideways?" for anything that leans on the band. Look at it sideways: the UI
review takes every window in both.

**Receipt:** mp-edgeguard step 6 (Ace's Flip answers, his ✕ and tabs on
screen); mp-shopkeeper's sideways part (the column opens beside the drawer, a
tap on a bag slot sells, the ✕ answers, "His shelf" below his name).

## 213. "A key's letter is one more word on its button" (v2.3.3407)

**Tempting:** to show a computer player that Enter accepts the quest, put
`<kbd>Enter</kbd>` in the Accept Quest button, and an "Esc" span by every ✕.

**What happens:** the letter becomes part of the card's words. The quest
scenarios read a card's text to check what Mayor Bro says and what the button
offers ("Accept Quest", "30 XP" as a whole word: QuestOfferPanel's notes), and
"Accept QuestEnter" fails them for a wording that never changed; v2.3.2289 took
the dialogue's ✕ out of its text for the same reason. And a letter in the DOM
is on a phone too, where there is no key to press.

**The rule:** a key's letter is GENERATED content: `data-key="Enter"` on the
button, drawn by game.css (`[data-key]::after { content: attr(data-key) }`)
only under `@media (pointer:fine)`, `pointer-events: none` -- never a text
node. The table of keys is ONE module (src/game/deskKeys.js) that both the
key handler and the buttons read, so a letter cannot promise what its key does
not do; and Esc presses the ✕ that is in front rather than closing a list of
panels, so it does whatever that ✕ does. A body-level button (the minimap's
open button, z 45) lies over in-wrap dimmed screens: its letter must step aside
with it, or it stays bright on top (TRAPS §20).

**Receipt:** mp-deskkeys -- the letters on the six dashboard buttons, the
minimap, Next, Accept Quest, Not now and the ✕s, every key doing what its
button does, and a phone wearing none; the quest scenarios still read the
cards' words unchanged.
## 214. "A `vw` is a hundredth of the game's width" (v2.3.3407)

**Tempting:** size a screen's parts as fractions of `vw` -- `--cc-leftw:
clamp(150px,44vw,360px)` -- because on a phone the game IS the screen, and a
clamp keeps the extremes sane.

**What happens:** on a computer the game plays in a centred column, 390/715 of
the window's height wide (game.css, the `#root` rule, v2.3.1768), and `vw` is
still the WINDOW. 44vw of a 1366 px window is 601, so the character creator's
column took its 360 px ceiling inside a 419 px play column, the Trait Picker
beside it got 31 px, and what the picker could not hold stacked down: ENTER
BRO TOWN at y 847-903 of a 768 px window, in a creator that does not scroll. A
new player on the commonest laptop could not begin; 1536 x 864, 1280 x 800 and
1280 x 720 the same, and 1440 x 900 -- the size every desktop scenario used --
cut it by only 3 px, which is why nothing failed. v2.3.1728 met the same
mistake as `width:100vw` on the wrap; `contain:paint` re-anchors fixed boxes,
never a viewport unit.

**The rule:** inside the play column on a computer, a size taken from the
screen's width is taken from the COLUMN: `--cc-colw:
min(100vw, calc(100vh * 390 / 715))` mirrors the `#root` rule (game.css "THE
CREATOR SIZES ITSELF FROM THE COLUMN"), and the parts are fractions of it
under `@media (pointer:fine) and (min-width:1000px)`, so a phone never sees
it. Check a computer screen at a laptop's 1366 x 768 as well as 1440 x 900:
the UI review's `--views=laptop` (tools/qa/ui-review/capture.mjs).

**Receipt:** mp-deskreach 3 -- at 1366 x 768 ENTER BRO TOWN is on the screen,
answers a click at its middle, the picker has room, and the click takes a new
bro into the game.

**And again (v2.3.3481, the 2026-10-19 UI review):** the fix above covered the
creator and missed the DRAWING EDITOR it opens: `.bt-paint`'s pane was
`min(52vw,52vh,288px)`, so on a 1366 x 768 laptop it took 288 px and the panel
wanted ~505 px in the 419 px column -- it scrolled sideways inside itself, Done
off its edge. Its pane is `--cc-colw * .52` in the same computer block now;
mp-deskreach 3b opens it there and clicks Done. Anything new drawn over the
creator reads the column too.

## 215. "A lockout is a wrong key: answer 'auth'" (v2.3.3355)

**Tempting:** five wrong keys for an id lock it out for a minute
(join.js `_verifyJoinAuth`), and during that minute every join for that id is
refused the way a wrong key is: `join_rejected {reason: 'auth'}`.

**What happens:** the phone answers 'auth' by throwing its Login Key away and
making a fresh character under a new one (wsClient.js, the cure for a key that
no longer matches). A lockout is not this phone's key being wrong: it is
anyone's five guesses at an id, and ids are on every other player's screen. So
anyone could make a player's phone drop their character, just by guessing
wrong five times while that player was reconnecting.

**The rule:** a lockout has its own reason, `locked` (close 4018). A new phone
waits it out and joins again; an older one treats an unknown reason as final.
Neither makes a new character. A key that cannot be guessed (a new Login Key,
loginkeys.js) is checked even during a lockout, so its holder is never shut
out by somebody else's tries. Every refusal of a key that may be right
(`device`, `key`, `locked`) has a reason of its own; 'auth' is only for a key
that is really wrong.

**Receipt:** login-keys.test §7: five wrong keys from another device, then the
right old key is 'locked' (close 4018), the right new key gets in, and after
the minute the old one does too.

## 216. "The game's id is its key's: keep `S.myId` beside the key" (v2.3.3355)

**Tempting:** `S.myId` is the character's id, so keep it beside the Login Key
(the roster's row, `bt_key_ids`) whenever the roster is written: at Play, and
on the 30 s heartbeat (BroTown.jsx).

**What happens:** an old key's id is worked out from the key, so `S.myId`
always matched it. A new key's id is the worker's (loginkeys.js), not made from
the key. A page that starts before it knows works an id out from the key
anyway, as for an old one, and that id is nobody's. Kept beside the key, it
replaced the real id the door had written a moment before. The next join named
nobody and was refused 'key', and the phone took about six seconds to ask the
door and join again: mp-charlock's second browser had no character record yet,
and mp-linger's relaunch missed the linger screen.

**The rule:** an id goes beside a new key only from the worker: the door's
answer (`kv: 2`), `key_new`, the join it let in (`S._joinedId`, wsClient.js),
or the shared roster carrying one of those. The door's answer also corrects
`S.myId` at once (BroTown.jsx `_takeKeyId`), and the join takes the kept id
(wsClient.js).

**Receipt:** a second browser given a new key directly sent two joins, the
first refused, before the fix; after it, one join, let in. mp-charlock and
mp-linger.

Held by: tools/guards/traps-join-identity.test.mjs (tag 5321).

## 217. "Put a player out: forget their session, then close their socket" (v2.3.3356)

**Tempting:** to put a player out of the room (the Test panel's Kick or
Freeze), delete their session from `this.sessions`, so nothing more is sent to
them, and close their socket.

**What happens:** the leaving is the runtime's close, `webSocketClose`
(index.js): the save, `player_leave` to everyone, the party's and the duel's
grace, the body taken out of `playerState`. It looks the socket up in
`this.sessions`, finds nothing, and does none of it. The player is gone from
the room's list, but their body stands where it was on everyone else's screen
until the room restarts. Kick and Freeze did exactly this.

**The rule:** put a player out in the AFK sweep's three steps (tick.js,
flood.js `_floodClose`): close the socket, run `webSocketClose` for it now,
then delete the session (admin.js `_adminPutOut`; the owner's Forget,
devicelock.js).

**Receipt:** admin.test §5 and §6: after a Freeze and a Kick an onlooker is
told `player_leave` and no body is left. Both checks fail on the old code.

**And the character restart (v2.3.3375):** persistence.js
`_resetCharacterData` did the same, with one more step that must come FIRST:
drop the in-memory state before the leaving run, or its regen flush saves the
old character straight back over the wipe -- the restarted bro rejoins with
the old gold. persistence.test §7b and §7d (an onlooker told, nothing written
back, the empty room's tick stopped).

## 218. "Pixi only rebuilds its draw list when you add or remove something" (v2.3.3449)

**Tempting:** a frame that adds and removes nothing costs only its transforms
and its draws, so wiping a shape and drawing it again, showing and hiding a
pooled sprite, or giving a walking monster a new `zIndex` every frame is free.

**What happens:** Pixi rebuilds a render group's WHOLE draw list (every
sprite of the group walked and batched again) whenever it counts a change as
structural, and far more counts than adding a child: `visible`, `renderable`,
`culled` and `blendMode` changes, any `zIndex` change (sortMixin
`depthOfChildModified`, even when the order stays), a sprite whose new texture
is not in its batch, and ANY change to a small Graphics -- `clear()` included,
on a shape that was already empty (`GraphicsPipe.validateRenderable` answers
"rebuild" for every batchable one that reported an update, and `clear()`
always reports one: §208, found the same day for the screen's own shapes). The game made ~25 such changes every frame, so the
world's list and the screen's were both rebuilt every frame for months
(mp-phoneframe: 0.9 ms of a 5 ms frame in BroTown, 1.3 of 6 at a fight, on
this box) -- and "stop the triggers one by one" could never win, as any one
left rebuilt everything.

**The rule:** each world layer is its own render group (pixiApp.js; the same
picture to the pixel, mp-layergroups), so a change rebuilds only its layer. In
a layer that holds a lot (the ground, the depth-sorted objects), do not make a
structural change a frame: give a key to the setter only when the order
changes (depthSort.js), draw a shape again only when what it draws changes
(tileRenderer.js `bgGfx`), move or tint a shape instead of redrawing it, and
wipe nothing that is empty (quietClear.js does that for every Graphics, so
§208's `clearIfDrawn` is now belt and braces).

**And its other side:** a sprite that changes in no way Pixi tracks is packed
again only when its layer is rebuilt, so a switch read AS IT IS PACKED (the
form shade's `window.__btShadeOff`, the sharp pixels' `window.__btSharpOff`)
used to show on the next frame only because everything was rebuilt every
frame. Such a switch is a `liveSwitch` (drawLists.js): a plain field for the
batcher, and a flip rebuilds every draw list. mp-sharppixels, mp-formshade,
mp-liveness and mp-sheen flip them. The figure shade's span, read off an
invisible body reference, is the same kind of read: formShade.js
`refreshFigureShades` packs a figure again when it moves. mp-layergroups'
"nothing stale" checks force every list to rebuild in a held frame and want
no pixel changed.

**And a group costs its uniforms:** Pixi draws a render group inside another
by pushing a fresh set of the shared uniforms (the camera's matrix, the tint,
the target's projection and size) and popping them after, and the pop marks
the outer set changed -- so every program uploads the same camera numbers
again (the world's layers: ~15 more matrix uploads a frame, on 22 pushes, 15
of them for layers with nothing in them). layerUniforms.js draws a layer whose
push would set exactly what is bound with what is bound, and skips an empty
one (`?layerpush` is Pixi's way). If you ever patch around
`RenderGroupPipe._executeDirect`, read `renderGroup.inverseParentTextureTransform`
ONCE a frame: the getter clears its dirty bit on the first read and, with no
cached-as-texture parent, keeps nothing to give a second one -- it returns
undefined, and a push then inherits the PARENT's matrix (the world group
pushed that way is drawn without its camera).

**Receipt:** mp-phoneframe's rebuild census (`BT_PF_SDC`, on by default)
names every rebuild a frame and who caused it, by stack, and its side by side
the uniform and buffer uploads a frame; mp-layergroups (the same held frame
with every layer back in one list, and with every group's uniforms pushed).

## 219. "Nothing comes between my read and my write: I only await a hash" (v2.3.3372)

**Tempting:** to change a record by reading it, working out the next one and
writing it back -- `get`, a hash or a fetch, `put` -- and trust the input gate
to keep everything else out of the middle.

**What happens:** the input gate is closed only while a STORAGE operation is
in flight (handoff rule 9). A fetch (the account check's) opens it, and in
Node's room so does a hash (`crypto.subtle`); another event then changes the
same record in the gap, and the first write puts its stale copy back over it.
In login-keys §12, on v2.3.3355's code: the owner's Forget, run while a join's
handout made a key, was written back over (the forgotten devices and keys
returned); a join that remembered its device after a Forget brought them all
back; and a join already past its check when the Forget ran was handed a new
key, one that works from any device, after it. On Cloudflare the hashes are
thought to answer without yielding, so only the fetch is known to open the gap
there today -- which is no reason to depend on it.

**The rule:** every read-and-write of one record goes through that record's
queue -- `_inboxSerial` (a mailbox, v2.3.3294), `_authSerial` (a character's
login record, v2.3.3372) -- never nested. And a decision made from a record
before a wait is made again from the record after it: the key handout re-reads
the record and puts out a join whose key or device it no longer lets in.

**Receipt:** login-keys §12 (21 checks): a gate where each change waits, the
owner's tool run in the gap; nine fail on v2.3.3355's code.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 220. "Every window puts a scrim over the screen, so the coach keeps off windows by itself" (v2.3.3407)

**Tempting:** leave the quest coach alone when a window is open: it draws a
lesson only when its control answers a hit-test at its middle (QuestCoach
`reachable`), and "every overlay in this UI puts a scrim over the screen", so
any window takes the mark down with no code of its own.

**What happens:** the building windows have no scrim since v2.3.3258 (they open
over the street, the room behind the menu), and the dashboard's OPEN button
stays in view under them. So the GEAR UP lesson's ring stayed on OPEN and its
card -- lifted clear of the combat band -- stood over the open window: the UI
review's laptop view found it on the Woodworker's Staff tab and the Feed &
Seed's Orders, and the card is tappable (v2.3.2312), so a press there put the
tip away instead of choosing the tab. On a computer the same lift, past a
combat band a computer does not show, carried the card to the top, under the
minimap's invisible "open map" button: a click on its ✕ opened the world map.

**The rule:** the coach stands aside under any window, by marker, in game.css
(`body:has(.bt-inspect) [data-coach]` and the windows that are not
`.bt-inspect`: daily rewards, Diego, Ace, the trade drawer) -- display only,
so the lesson keeps waiting and comes back when the window goes. A rule that
rests on "every X does Y" needs a check that fails when a new X does not. And
on a computer the card clears the keys strip, not the phone's combat band
(QuestCoach `bandClear`).

**Receipt:** mp-questcoach (a phone: the bank's window puts the gear lesson
away, shut it is back), mp-deskreach 4 (a laptop: the card clears the minimap
and the keys strip, its ✕ answers).

## 221. "A filter on one small sprite costs one small shader" (v2.3.3453)

**Tempting:** a filter on a single sword or plate is cheap: Pixi draws the
sprite into a picture its own size, runs the filter's few lines over it and
draws it back, so a dozen shining pieces on screen are a dozen tiny passes.

**What happens:** each one is a RENDER PASS. To draw the sprite into its own
picture the graphics chip stops drawing the frame and changes target, then
changes back to carry on. A phone's chip (tile-based: every iPhone, most
Androids) keeps the frame in its own small fast memory while it draws; a
change of target writes all of it out to main memory and the change back
reads it all in again -- the WHOLE frame (~14 MB at 3x on a big iPhone), for
a 60 x 90 px sword. So the cost of a filter is not its size but its count,
and it never shows on the page's main thread: the main thread sees a few GL
calls (mp-phoneframe's "target switches"), and this box, which draws in
software, has no tile memory to show it either. The metal shine was one such
pass a piece, a frame, for every armoured player on screen (glint.js, since
v2.3.2887).

**The rule:** an effect drawn on many sprites every frame belongs in their
batch, not in a filter: the shine is worked out where the piece is drawn
(lightfx/sheenBatch.js), its numbers carried in the piece's corners. Keep a
filter for what truly needs a picture of its own (the grade's edge reads the
pixels round each pixel), and count passes, not pixels: mp-crowdbots with
`BT_CROWD_LOOK` reports the target switches a frame with armoured players on
screen; the owner's Speed test (v2.3.3339) shows what they cost on a phone.

**Receipt:** mp-sheenbatch (the pieces in the frame, six fewer target switches
a frame for three, the same picture to two levels); docs/specs/sheen-batch.md.

## 222. "A shot the sight lets go flies the sight's line" (v2.3.3399)

**Tempting:** the bow's sight gate decides when a shot may leave, and every
shot flies the aim angle, so every shot it lets go flies the line it was on.
And a test's "is a rock in the way" is a line from the player to the monster.

**What happens:** the sight is cast from the bow's GRIP, and only the plain
arrow left from there (v2.3.1979, v2.3.2543: "These two must not differ by so
much as a pixel"). Two other origins disagreed:
- the bow special's volley left from your CENTRE, so, unlocked, it flew a line
  parallel to the sight's: three arrows 43 px from a fire goblin's centre while
  the sight was on it;
- the grip itself was published only while the shot pose was drawn, so the
  first shot of a visit cast the sight from your centre, and the first after a
  turn from where your hand had been on the last shot: 30 px wide of a slime.
A lock is re-aimed from the shot's own origin at release (projectiles.js), so
locked shots hit throughout. And since v2.3.3206 a shot is judged at the
shooter's BOOTS, so mp-hitreal's cover check, a line from the chest, missed
rocks the shot then hit: with you just north of Frost Ridge's rock ridge and a
snowman at its face, the chest line ended 2 px short of the ridge, while a
staff bolt's track along the ground ran into it a step from your boots.

**The rule:** a shot the sight gates leaves from the point the sight was cast
from, and that point is the grip for the way you aim NOW: the volley carries the
live grip as `_ox/_oy` (playerActions.js), and between shots the renderer
publishes the grip the pose would draw (effectsRenderer `_predictBowGrip`). A
test asks the game's own answer to "what does this arrow hit first", the bow's
sight (`S._bowSight.id`: a monster's id or `prop:<oi>`), never a line of its own
(TRAPS #35); for a staff bolt, which has no sight, the line the game judges it
on: from your boots, the drawn line carried straight down by `_gdy`.

**Receipt:** mp-hitreal, with its arrow tracker recording where each lost shot
ended. Before, two or three of its eight bow rows lost a shot a run: into a
rock, into another monster, or past the target. After, every bow row landed
every shot: the bow rows alone 49 of 49 checks, then the full run 128 of 129,
its one miss a staff bolt into Frost Ridge's rock ridge, which the check now
asks about at the boots (Frost Ridge again: 33 of 33).

Held by: tools/guards/traps-fight.test.mjs (tag 5322).

## 223. "Move it by the transform: a shift is a shift" (v2.3.3458)

**Tempting:** the shadows were drawn through a filter, the shadow layer moved
back by the camera's fraction of a pixel (`lockToWorldGrid`, v2.3.3149) so the
pieces land on the same phase of the filter's grid every frame. Drawing the
pieces before the frame instead (shadows.js `_prepass`), the same shift is
neater in the transform the picture is drawn with: the world's transform less
that fraction. In exact numbers it is the same picture.

**What happens:** it is not the same picture. The world's numbers are large
(a game px near 88,000 on the long Wheel, the world's x near -53,785), so
everything is rounded to float32 on the way to the graphics chip, and where
the fraction is taken off decides how the corners round: off each piece's own
numbers (the layer's position, before they are packed) or off the
transform's. The two differ by a few thousandths of a pixel. The shadow
pieces' pictures are pixel art, read pixel by pixel, so a corner a few
thousandths over a pixel's edge reads the next pixel: on the QA phone 1,114
pixels of the frame came out different, by up to 15 levels of 255 (36 at a
fight) -- single texels of the shadows' edges flipped in or out. With the
lock off, both ways rounded alike and agreed to one level.

**The rule:** to draw something the same way in another pass, do the same
arithmetic in the same order, not the same mathematics: the pre-pass puts
the fraction on the pieces' parent (`castIn`, lockToWorldGrid's own numbers)
and draws with the world's transform plus a whole number of px (PAD), which
float32 keeps exactly. And compare such pictures pixel for pixel before
calling them the same: neither rounding was wrong, but only an exact match
makes "the same" a check that can catch a real change.

**Receipt:** mp-shadowprepass (the held frame the old way and the new within
one level: 35 px by one in BroTown's ore yard, 92 at a fight, against 1,114
and 7,886 before `castIn`); docs/specs/shadow-prepass.md.

## 225. "This box says the one program halves the frame rate: take it out" (v2.3.3447)

**Tempting:** paletteTex.js's ONE_BATCHER draws every sprite with one program
holding three reads, and on the QA phone the page drew 4.1 frames a second
with it against 9.2 with the three programs it replaced. Half the frames: it
costs more than it saves, so take it out -- or, the other way round, read the
QA box's frames a second to judge any program with branches in it.

**What happens:** the QA box draws with SwiftShader, a rasterizer in
software, and a software rasterizer runs EVERY branch of a program for every
pixel, the ones no pixel takes too. `node tools/qa/qa-branchcost.mjs`: a read
inside a branch whose other side no pixel takes costs what that other side
costs alone (50-66 ms a full-screen draw, against 11.5-17.5 for the read on
its own). So there the one program pays all three reads for every pixel. A
phone's graphics chip skips a branch every pixel of a quad agrees on -- Pixi's
own batch program counts on that, with its chain of 16 picture slots -- so on a
phone a sprite pays for its own read, and the one program saves the draw calls
(71 -> 28 a fight's frame) for nearly nothing. The box's frames a second say
what a program costs in software, never what it costs a phone.

**The rule:** a program whose branches are chosen per sprite is judged by its
draw calls and its GL calls here (mp-phoneframe), and by the owner's Speed test
on a phone (`threeprog`), never by this box's frames a second. And the game
keeps the three programs where the renderer names itself software
(`oneBatchChoice`: SwiftShader, llvmpipe, softpipe, "Software", Basic Render,
WARP), so the QA box, CI and a desktop with its graphics chip blocked draw as
they did; `?onebatch=1` tests the one program here anyway.

**Receipt:** qa-branchcost (every branch run in software); mp-onebatch with
`?onebatch=1`; docs/specs/one-batch.md "In software, the three programs".

**v2.3.3894:** every chip now keeps the three programs unless the address asks
for the one (§260): on the owner's iPhone the one program lost a bro's legs.

Held by: server/test/one-program.test.mjs (tag 5764).

## 226. "Route it in my own wrapper: I installed it last, so it runs last" (v2.3.3459)

**Tempting:** to send some sprites to a batcher of your own, wrap
`BatcherPipe.prototype.addToBatch` like the others do (paletteTex.js,
sharpPixels.js, the shadows' no-snap hook) and set `obj.batcherName` before
calling on. Installed last, after app.init, the wrapper surely has the final
say.

**What happens:** each wrapper calls the one installed before it, and the
code BEFORE that call runs outermost first -- so the wrapper installed FIRST
sets the batcher name LAST. paletteTex.js patches at module load (first, so
innermost), sharpPixels.js after app.init, anything later outermost: a name
set there is overwritten by the sharp pixels' unconditional `'sharp'` or
`'default'` for every quad of a figure. hairClip.js's first draft (v2.3.3459)
routed the hair's silhouette that way: read through, the chain sends it to the
sharp program, which has no discard, so the whole quad would have gone into
the stencil and nothing been clipped.

**The rule:** a sprite that must be drawn by one particular batcher answers
for itself: hairClip.js defines `batcherName` on `BatchableSprite.prototype`
(at module load, before any element is made -- Pixi's constructor assigns the
field, so it goes through the setter) and answers `CLIP_BATCHER` for a
clipping silhouette whatever the routings set. Or decide inside the innermost
routing that already owns the choice (the sheen batcher's way, inside
sharpPixels' own decision). Never count on install order.

**Receipt:** mp-hairstencil (the hair clipped through the stencil, the alpha
mask's picture different only at the cut).

## 227. "The creator fits: I measured it at 390x844" (v2.3.3430)

The creator's upright column holds the logo, the character's stage, the name
plate, ENTER and Back, and the stage is the only one of them that gives: every
pixel the plate grows comes off the character. Between v2.3.2416 and v2.3.2453
the plate grew 22 px (the name well 44 -> 56, the gap under Randomize 8 ->
19.4), each change measured at 390x844 -- the same phone with Safari's
toolbars hidden, where the column has room. At 390x664, that phone as it is
usually held, with the toolbars showing, the character went from 147.4 px
drawn to 121, and mp-ccfeet's floor (145, set at v2.3.2378 as the receipt that
the plate's clearance was not paid out of the character) went red with nobody
running it.

The same narrowing (v2.3.2416, the gap under the name .14 -> .10 of the plate:
"the message is 11px text needing about 13px of line") left a 19.4 px slot for
the ENTER button's refusal reasons, which wrapped to two lines, 30 px, at every
size: "Name your bro first — tap the field above." ran over the name well's
gold frame and Randomize's. The checks that existed read the message's TEXT
(mp-ccjoin), and a text is right wherever it is drawn.

**The rule:** a change to the creator's column is measured at 390x664 and
320x568 too (mp-ccfeet), not only at 390x844; and a message slot is checked
with every message it shows -- pressed as well as typed -- by where its lines
are drawn (a Range's client rects: how many, and between what), never by its
text alone.

**Receipt:** mp-ccfeet at 390x664 on main drew the character 121.1 px (floor
145). With the short-screen plate (game.css, v2.3.3430: one 15 px gap, a 48 px
name well, 46 px buttons) he is 146.2, with 19.6 px of air under his boots and
19.8 under the logo; each of the five messages is one line inside its slot at
both short sizes, and mp-ccjoin says the same at 390x844, where on main the
empty-name reason was two lines reaching 5.3 px over the well and Randomize.

## 229. "body is touch-action:none, so nothing in the game can be double-tapped into a zoom" (v2.3.3454)

html and body have been `touch-action:none` for a long time, and every window
is inside body, so it read as settled. But a browser counts an element's
touch-action only up to the nearest box that scrolls: a double tap is judged
by the chain from the element under the finger to that scroller, never body.
The stat window's middle scrolls (InfoPopup's `data-infopopup-scroll`,
v2.3.2616) and named no touch-action, so 61 of its 91 elements were `auto` all
the way up -- a double tap on its words, scene or meter zoomed the whole page,
and with the page itself never pannable there was no way back. The owner:
"Double tap to zoom in is enabled during skill point application window.
Disable that. I got stuck there." Some fifty other windows' scrollers were the
same. The window's own buttons were `manipulation`, which is why the bug
lived only between them.

**The rule:** every element is `manipulation` by default (game.css
`*{touch-action:manipulation}`, the weakest rule there is: everything `auto`
allows except the double tap). Anything that must be `none` (a canvas, a
stick, a pinch the game handles itself) or `pan-y` names it on itself, as it
already did. Never set `touch-action:auto`; a new scrolling box needs nothing.
Chromium honours `user-scalable=no` and so never shows the zoom: check the
cause instead -- an element whose chain to its scroller is all `auto`.

**Receipt:** mp-nozoom, with the stat window open from the Points screen as a
player opens it: on main 362 of the page's 423 elements were `auto` and 61 of
the window's 91 could be double-tapped into a zoom; with the rule, 0 and 0,
the canvas, html and body still `none`, the window's +, - and x still
`manipulation`, the stepper stepping 1 -> 3 -> 2.

## 230. "I measured its loudness in mono: ffmpeg -ac 1" (v2.3.3462)

A level is measured against a reference, and the game's reference for every
sound it levels is sword-hit3 at the melee hit's 0.55 x HIT_GAIN -- a STEREO
file.  `ffmpeg -ac 1` folds a stereo file to mono by adding the two sides at
0.707 each (swresample's default matrix), while Web Audio, which plays the
game and in which tools/qa/mp/mp-cuelevels.mjs renders every cue into one
channel, AVERAGES them.  On sword-hit3, whose two sides are nearly the same,
the first reads 1.41x the second.  So a tool that decodes its reference with
`-ac 1` sets every clip 1.41x louder than the level it promises:
tools/audio/cut_owner_sounds.py's first cut came out at 1.43x on every one of
its one-shots, and mp-cuelevels' "within 1.6x" let it through only by luck
(bossEnrage's sum of layers did not).  tools/audio/cut_monster_noises.py
(v2.3.3340) reads its reference that way still: its noises are about 1.4x the
NOISE_K they say.

The same choice decides a LOOP's level, and the other way round: a bed plays in
stereo, and a wide stereo river or wind read as the average of its sides comes
out up to 3 dB quieter than a speaker plays it.

**The rule:** measure a clip the way the game will hear it.  For the cue
table's levels that is Web Audio's mono render: decode the file's own channels
and average them (cut_owner_sounds.py `load`).  For something that plays in
stereo, the RMS of each side (`side_rms_db`).  And measure the reference with
the same reader as the clip.

**Receipt:** with `load` averaging the sides, every one-shot of
cut_owner_sounds.py renders in mp-cuelevels within 2% of its promise (hurtA
0.71 of 0.7, notify 0.81 of 0.8, bossArrive 1.52 of 1.5); read with `-ac 1`,
hurtA was 1.00 and notify 1.14, and bossEnrage (the roar with two thuds under
it) 2.09 of its 1.3 -- the one mp-cuelevels failed.

Held by: tools/guards/traps-test-tools.test.mjs (tag 5323).

## 231. "roundPixels puts the world on whole pixels, so the camera can stay fractional" (v2.3.3469)

`roundPixels` snaps every CORNER to a whole device pixel, each on its own, after
the camera is applied. With the camera at a fraction of a pixel, each piece of
ground, each building and each prop rounds at its own fraction of it: as the
view glides, every piece moves a whole pixel at a moment of its own, and a
quad's width and height breathe by a pixel. The note in pixiRenderer.js that
kept the camera fractional ("moves the whole scene in smooth GPU sub-pixel
steps") was written before `roundPixels` came on, and stopped being true the
day it did. On a 3x phone the hops are a third of a CSS px and nobody saw them.
On a computer (dpr 1) they are whole pixels on a ground shrunk 3.5x, and walking
diagonally (1.01 px a frame each way on the QA desktop) the camera's fraction
creeps, so the hops swept across the ground tile by tile: the owner's
"warbled underwater effect". Running straight, the fraction jumps a big step
each frame and the same hops are a fizz all over: their "shimmering".

**The rule:** whatever is snapped is only as steady as the translation it is
snapped after. Put the camera (the world container, a render group) on whole
DEVICE pixels, never CSS px. Keep what the camera follows (the player) where
the fractional camera had it: the camera holds him still on screen, and his
snapped plate is still only because it is rounded from that still place.

**Receipt:** mp-camsnap, a 60 fps walk stepped a frame at a time in BroTown's
ore yard. On a computer the old camera left up to 5.0% (diagonal) and 11.1%
(straight) of the world's pixels out of step in one frame. On whole device
pixels it is 0.01% / 0.02% (the lamps), and 0.00% on a phone. Your figure is
drawn 0 px from where the old camera drew it.

## 232. "It is position:fixed, so its left and top are the window's" (v2.3.3470)

On a phone they are: the game fills the window. On a computer the game is
`#root`, a column in the middle of the window, and `#root` has
`contain: paint` (game.css, v2.3.1768) -- which makes it the containing block
of every `position: fixed` element inside it. So inside the game, a fixed
element's `left: 0; top: 0` is the COLUMN's corner, while one appended to
`document.body` still measures from the window's. Both kinds were placed with
window points (`getBoundingClientRect`, `innerWidth`), or with canvas points and
no canvas offset, and each was right on a phone and wrong on a computer: the
harvest's prize rose in the black margin and flew to 46 px from the window's
left (body-level, canvas offset missing), and the XP label (inside #root) was
drawn the column's left edge too far right, where the paint box cut it off.
The owner: "the jump to bag also flies off screen (to far left where black
area is not where bag area is)".

A search of every overlay then found it seven times more: the quest coach's
rings and the controls tour's spotlights (a new bro's "Tap OPEN" ring at x 838,
the button at 426), the bag's item card (never beside its tile), the level-up
celebration (sized from `window.innerWidth`: its medallion at x 1062 and its
caption 1,280 px wide, so on a computer no level-up was ever SEEN), the chat
card (`92vw`, wider than the column), the minimap's place (measured again only
when the canvas changed size, which a narrower window does not do), and, the
other way round, a body-level spinner at `left: 52px` -- in the black margin.
`vw`/`vh` and `innerWidth`/`innerHeight` are the window's too: inside the game
use `%`, `playVw()`/`playVh()`, or the box's own size.

**The rule:** work out which corner a fixed element measures from before
placing it. Inside `#root`, take `fixedBox(layer)`'s corner (src/ui/fixedBox.js:
the fixed layer's box, else `#root`'s, else the window's) off every
`getBoundingClientRect()`; on `document.body`, add the canvas's own (or
`#root`'s left). A point on the canvas is the canvas's rect plus the
world-to-screen sum -- never the sum alone (§210 is the same mistake in the
harvest's gesture). A cached rect is stale when the column moves, not only when
it changes size. Test it on a computer-sized window, where the column does not
start at 0 -- and, for anything cached, after the window is made narrower.

**Receipt:** mp-deskclick at 1280 x 800 (the column at x 422 to 858): the ore's
flight from the vein inside the column to the dashboard's Bag panel, and the XP
label inside the column at every sample; on a phone (390 x 844) the flight
starts on the vein and lands on the bag as before. mp-deskplace: the seven above,
each where it belongs (main fails 12 of its 23 checks, the rings by exactly
421.8 px, the black margin's width), and on a phone the celebration and the
item card where they were.

## 233. "ps.dead says the player is dead" (v2.3.3476)

**The plausible move.** The loot pickup refuses a dead player with
`if (ps.dead) return reject('dead')`. The worker sets `ps.dead = true` in
`_handlePlayerDeath`, so a corpse is refused.

**Why it is wrong.** `ps.dead` is the PHONE's word: movement.js writes it from
every move (`ps.dead = !!msg.dead`, the phone's `S.rpg.hp <= 0`). The worker
sends `player_died` at once and the HP-0 `player_state` at the next flush, so
the move a phone sends as it handles its death still says alive, and the
worker's corpse is "not dead" from then on. The corpse lies on its own death
pile (it is laid at the player's feet), so its phone asked for it the moment
it landed, the pickup said yes, and five seconds later the respawn's wipe took
it out of the bag again. Every monster death destroyed the bag's items: the
pile was on every screen for about a second, nobody could recover it, and its
"120s" countdown never mattered. Under it sat a second fault (the renderer's
30 s cut, item-drop.md "A dead player's pile"), which hid that the first one
existed.

**The rule.** A gate on being dead asks `ps.dying` (set only by the worker,
cleared only by its respawn) as well as `ps.dead` -- the full preamble §150
names, which combat.js (v2.3.1628) and abilities.js already use. Treat
anything a move writes as the phone's claim, not the worker's fact. Since
v2.3.4373 the move no longer writes `ps.dead` (`serverdead: false` brings it
back), so `ps.dead` is the worker's word and equals `ps.dying`. A corpse gate
still asks both: with the switch off, `dead` is the phone's again. And a
corpse's phone asks for nothing (groundLoot.js stands still while `S._dying`).

**Receipt:** combat-lifecycle §5 "the corpse on it takes nothing while dying,
whatever its move said" fails on the old pickup (the corpse is given its wood
and minnows back). mp-deathpile: a real death in the Wheel, the worker still
holds the pile at 36 s and the dead player's phone sent no `loot_pickup`; a
second phone takes it after its minute, and another is gone from both at two.

## 234. "Roll the real dice 60,000 times and check they look fair" (v2.3.3478)

**The plausible move.** A suite proves the worker's dice are fair by rolling
`fairInt(6)` on the platform's crypto source 60,000 times and asking the
chi-square to stay under the 0.1% line (20.5 for six faces).

**Why it is wrong.** A 0.1% line is crossed by a PERFECTLY FAIR die one run in a
thousand, by definition. The server suite runs on every PR and every merge, so
that check was a red build waiting to happen, and on #1017 it was one: chi
22.65, on a PR that changed two phone tests and nothing near the dice. Nothing
was wrong with the dice. And it was not much of a guard: a modulo bias on a
byte draw (the classic bug, 4 faces of 6 at 43/256) moves 60,000 rolls by
only chi ~7, under the line anyway.

**The rule.** A check of our arithmetic runs on a SEEDED source (dice.test 2a:
mulberry32, the same numbers every run), so it passes or fails for a reason. A
check of the platform's source, if one is wanted, takes a line a fair source
never reaches in practice (2a2: 45.7, one run in a hundred million). Never a
test whose pass depends on luck at odds a CI can roll.

**Receipt:** dice.test 2a/2a2 (70 checks); the old 2a's failing run is in #1017's
first CI (`test`, job 117846154027).

## 235. "Spend the pool, wait a moment, read it" (v2.3.3482)

**The plausible move.** A phone test spends mana or stamina through the worker
(`ability_use` a few times, a pause between), waits for the answers, and reads
the pool to prove the spend landed.

**Why it is wrong.** In a hub (town, the World View, the farm) the worker tops
both pools off every regen tick, ~670 ms: a tenth of the bar plus the ordinary
trickle (index.js "HUB TOP-OFF"; 13 of a 102 mana bar). mp-potions spent three
specials there (102 -> 42, one block of 20 each), 180 ms apart from the test,
each send waiting on a page that draws a few frames a second, and read 400 ms
after the last: two ticks had landed, 42 + 26 = 68, and "three specials
drained the pool" failed on a worker that had charged all three. Reading the
worker's own pool a few seconds later is worse, not better: by then the hub
has filled it again (it read 102).

**The rule.** Spend in one page turn and read the WORKER's pool (the admin
view's `live.mana` / `stamina`) straight after, with the threshold set so one
tick cannot cross it; or spend outside a hub, where the trickle is a few
points a tick. A pool read in town is a race with the top-off.

**Receipt:** the sweep of 2026-10-19's batch 22 (68), the first mend's 102,
and a probe through the real router (three swipes: 102, 82, 62, 42).

## 236. "The sight is on the monster, so the shot lands" (v2.3.3485)

**The plausible move.** A fire gate or an aiming line decides "this shot hits
that monster" from the line and the monster's hit circle: the circle the hit
test uses, the same radius, so it must agree.

**Why it is wrong.** The hit test asks more than the circle. A hit also has to
pass `_rockBetween` (projectiles.js, v2.3.2701): no prop between the arrow's
GROUND point and the monster's FEET. A monster standing just behind a prop has
a circle that reaches back over the prop toward you, so the circle says hit
and the rock rule says no. `mp-hitreal`'s frost bow row:

- a snowman 98 px off, on the far side of a snowbank;
- the bow's line on it at distance 0, so the bow loosed;
- the drawn arrow 0-4 px from its centre;
- every frame refused;
- the arrow stuck in the bank at its feet, for no damage.

An arrow whose ground line passes beside such a prop flies on through the
monster.

**The rule.** The guide asks every question the hit test asks, from the same
points: `firstSightHit` gates a target by the rock rule over the stretch where
the capsule meets its circle. A new refusal added to the hit test is added to
`firstSightHit` in the same change, or the line promises shots that cannot land.
(v2.3.3501: an aimed shot's ground runs from your boots to the target's feet,
§239, so the gate asks the rock rule once along that line, the one the hit test
asks from every point of the flight.)

**Receipt:** the debug trace of 2026-10-19 (`frost-snowbank-e`, segD 4 and 0
against 38.6, rock true twice), and `mp-sightrock`, which fails on the build
before the gate and passes with it.

## 237. "It is near the edge of the screen, so it is leaving" (v2.3.3489)

**The plausible move.** A shot (or anything that flies) should end before it
leaves the screen, so end it when its point comes within a margin of any edge.
And whatever predicts the shot -- a fire gate, an aiming line -- keeps its own
idea of how far it can go: the weapon's range.

**Why it is wrong.** Near an edge is not leaving it. Where the camera stops at
the world's edge, you can stand inside the margin, and every arrow loosed
there came down at once, whichever way it flew: at a monster right in front of
you, along the edge. And a prediction that knows only the range promises what
the flight cannot deliver: the bow's gate counted a monster out to 675 px while
an upright phone shows about 300 px to your side, so it fired at a monster off
the screen, and every arrow came down at the edge, short of it. The line was
drawn past every arrow.

**The rule.** End a flight on the edge it is flying **toward**, measured along
the flight (`arrowEdgeRoom`, src/game/arrowEdge.js). And whatever predicts it
reads that one function: the gate counts a target only as far as the flight is
sure to reach, and the line is drawn to where it comes down. A new limit on a
flight goes in the function, not beside it.

**Receipt:** `mp-hitreal`'s frost bow row, an arrow down at its shooter's feet
by the map's east edge (`ground`, 431 ms); `mp-bowedge`, which fails on the
build before the rule (0 damage by the edge, 3 arrows at a snowman off the
screen) and passes with it.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 238. "Require that check on main" (v2.3.3491)

**The plausible move.** Protecting `main`, make every CI check a required
status check, and tick "Require branches to be up to date before merging":
nothing reaches the players unless all of CI is green on the newest main.

**Why it is wrong.** Two ways, both of which stop this repo's parallel
sessions:

- **A required check that skips some PRs blocks them for ever.** GitHub waits
  for a required check by name. Client CI (`lint-build`, `playable`) and the
  memory check (`memory-budget`) run only when their paths change
  (client-ci.yml, memory.yml). A PR that touches none of those paths never
  starts them, so it waits for a check that will never come. PR #1028, a
  documents-only change, got only Server CI's `test` and Cloudflare Pages.
- **"Up to date before merging" makes parallel sessions queue.** Every merge
  makes every other open PR out of date, and each must take in main and run
  CI again before it may merge. With several sessions merging, they wait in
  line behind each other.

**The rule.** Only a check that runs on EVERY PR may be required. Today that
is Server CI's `test`. A path-filtered workflow is made to always run (and
pass quickly when nothing of its own changed) before it is ever required.
Leave "up to date before merging" off. docs/REPO-SAFETY.md step 4.

**Receipt:** the trigger blocks of client-ci.yml and memory.yml, and #1028's
check runs on 2026-10-19 (`test` and Cloudflare Pages only).

## 239. "A shot's ground is its drawn point less the grip's offset" (v2.3.3501)

**The plausible move.** A shot is drawn at the height it flies, from the bow's
grip or the staff, and asks the ground below it about props. Take the drawn
point and subtract the grip's offset over your boots: a line on the ground,
parallel to the flight, from your boots. Every prop question the shot asks
(where it stops, a rock between, a stray shot through a player) reads it.

**Why it is wrong.** Aimed at a target's body, that parallel line ends where the
drawn shot meets the body: about a torso's height short of the target's FEET,
and off to the side by the grip's own offset. So it can meet a rock the target
is not behind. `mp-hitreal`'s frost magic row: a snowman just past the east end
of the rock ridge, on your side of it, your boots on the ridge's edge line, and
every bolt burst on the ridge's end. The hit test meanwhile asks a different
question, a rock between the shot's ground point and the target's feet
(`_rockBetween`, v2.3.2701), and since v2.3.3485 so did the bow's gate: three
questions, two lines.

**The rule.** A shot fired AT a target runs its ground from your boots to the
target's feet (src/game/shotGround.js `shotGroundOffset`, the target frozen as
it leaves by `shotAimAt` and sent as `gf`). Anything that asks about a shot's
ground asks the offset there -- never the drawn point less a fixed offset. A
shot at nothing, at a prop, or steered off its target keeps the parallel line.

**Receipt:** `mp-groundline`, which fails on the build before it and passes
with it, and `server/test/shot-ground.test.mjs` §4 (the frost ridge in its own
numbers: the parallel line enters the ridge, boots to feet passes it).

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 240. "Put the gem on the page's weapon" (v2.3.3513)

**The plausible move.** A test (or a tool) that needs a weapon with an element
writes `element1` on the page's own weapon -- `S.rpg.weapon.element1 =
'flame'` -- exactly as the Enchanter's Set gems tab used to, and fights. The
hit claim carries the element, the worker applies it.

**Why it is wrong.** Since v2.3.3513 the worker reads each hit's element from
ITS copy of the weapon (`weapongem.js _weaponHitElement`, called by combat.js
`_handleMonsterDamage` and pvpextras.js `_pvpClaimElement`), never from the
claim: a modified phone could claim any element without owning a gem. So a gem
written on the page alone carries NOTHING -- no burn, no slow, no collision --
and the next `player_state` with the weapon in it puts the plain weapon back.
`mp-pvpextras` did exactly this and would have gone red.

**The rule.** Set a weapon's gem the way a player does: `H.weaponGem(P,
wsPort, id, slot, gem)` (a polished gem from the dev kit, the Blacksmith's
Take out for a gem already in, then `weapon_gem`), or on the worker's own
copy in a server suite. A page-only element is fine for a picture (a button's
skin, a card), never for a fight. `weapongem: false` in liveflags is the old
claim path, for an emergency, not for a test.

**Receipt:** `server/test/weapon-gem.test.mjs` §7 (a claim of frost on a flame
weapon burns; a claim of flame on a plain one does nothing) and `mp-weapongem`
step 6; `mp-pvpextras` passes with `H.weaponGem`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 241. "A target the shot cannot hit is not on its line" (v2.3.3515)

**The plausible move.** A monster behind a rock cannot be hit -- the hit test
refuses it -- so the sight passes it over: it is not on the line, and the line
goes on to whatever comes next, or to nothing.

**Why it is wrong.** The shot still flies at it. Passed over, the shot carried
no aim, so it kept the parallel ground line (§239's other line), which nothing
had judged. Where that line passed beside the rock, a staff bolt (no gate of its
own) flew on, reached the monster, and the hit test -- asking from the shot's
ground point there, beside the monster and past the rock -- let it hit. The bow,
its line on nothing, waited. `mp-groundline` step 5 on the build before: 75
damage to a snowman covered from your boots, and no arrow.

**The rule.** The first target on a shot's line is what the shot is at, whether
it can be hit or not. If a rock covers it, the shot's ground runs into the rock
and stops there, and the line ends at the rock (projectiles.js `_sightLine`,
`_coverOf`). Anything that takes a target out of consideration says where the
shot then goes -- never leaves it to a line nothing asked about.

**Receipt:** `mp-groundline` step 5, which fails on the build before (75 damage,
the bow's line on nothing) and passes with it (0 damage, the bow's line on the
bank, its arrows in it).

## 242. "Count what came back, so it pays once" (v2.3.3516)

**The plausible move.** A reward meant to be paid once per thing -- 400
Enchanting XP per gem set -- is guarded by counting, per player, the things
that came BACK to them (a take-out, a salvage): setting one of those pays
nothing.  v2.3.3513 did exactly this (`lifeSkills.gemsBack`), and it held
while gems lived in a pouch nothing could move between players.

**Why it is wrong.** The moment the thing can change hands (v2.3.3516 put gems
in the bag: tradeable, sellable, mailable), a per-player came-back count says
nothing about a thing that came back to SOMEONE ELSE and was handed over.  Two
players pass one gem -- or one gemmed sword -- back and forth: each take-out
marks the taker, each set by the other pays 400 again, for 25-44 gold a round,
about 60 times the honest rate, on a skill on the leaderboard.  Marking the
RECEIVER instead needs a hook on every road into a bag (trades, mail, the
auction house, Diego, Ace, pickups, death piles), and one missed road is the
exploit back.

**The rule.** Count what cannot change hands: what a player MADE.  Each gem a
player makes (a combine, a Rare Gem's cut, the old cut) is owed one set's XP
(`lifeSkills.gemsUnpaid`, weapongem.js `_gemMade`/`_gemSetXp`); a set pays
while one is owed; anything bought, traded, won or taken out sets the same and
pays nothing.  Deny by default: a new road into the bag owes nothing unless it
MAKES a gem.  The same shape fits any once-per-item reward on an item that
trades.

**Receipt:** `server/test/weapon-gem.test.mjs` §9b (one gem passed between two
players: 400, then 0, then 0; a gem the second player made, 400), and
`shard-crack` §6 (a combined gem is owed its XP).

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 243. "The button reads the game state, so it shows when the state says" (v2.3.3548)

**The plausible move.** A HUD button is drawn when a flag the game loop sets is
true: `stateRef.current._nearHouse && <button>Sleep</button>`.  The flag is
right every frame, so the button looks as if it follows it.

**Why it is wrong.** BroTown is drawn by React, and React draws only when its
own state changes.  The game loop's flags are not React state.  Until v2.3.2330
the tree redrew twice a second anyway (a fresh player list every tick), which
hid the fault; since then, a button drawn from a loop flag alone comes up only
when something ELSE redraws the tree.  The farm's Sleep, Workshop and Pet House
buttons did not come up for a player standing at the bed at full health, the
one moment nothing else changes, until a health change happened to redraw it.

**The rule.** A HUD element that depends on a loop flag gets that flag into
React state, set in the twice-a-second sync loop with `prev === v ? prev : v`
(BroTown's `setNearBuilding`, `setNearWheelDoor`, `setFarmNear`), so a change
redraws and no change costs nothing.  Reading the live flag in the render is
fine once a state change brings the render.

**Receipt:** `mp-hotel`'s farm step wants the Sleep button within 5 s of
standing at the bed (it never came on the build before).

## 244. "A phone test with no `world` plays the game" (v2.3.3552)

**The plausible move.** Open a player with `H.newPlayer(browser, { name, wsPort,
webPort })` (or `H.joinPair`), as most scenarios in the folder do, and test the
feature.  The page comes up, the character is made, the dashboard works, and
every check passes.

**Why it is wrong.** The harness was written for the old map, so a player with
no `world` gets `trial=off&nospawn`: TODAY'S TOWN, the old World View and the
old lands, the map the owner retired on 2026-10-02 ("The Wheel is the world").
No player sees it.  A test there proves nothing about the world: other
townsfolk and buildings, other doors, no Wheel minimap, other monsters.  It
happened again and again: on 2026-10-21 the owner caught a screenshot with
"Town" on the top bar and the old fountain: "Hold on you're in the old map
(this was retired).  You keep making that mistake so flag it in a way you
won't accidentally do that anymore."  Of 571 scenarios, 421 opened the old
map, two of them written that same day.

**The rule.** A phone test plays the world: `world: 'wheel'` on every
`newPlayer` / `joinPair` call (`world: 'old'` only to test the retired map
itself).  You can tell the two apart at a glance: the world's top bar says
"BroTown", with the Town Hall and "Brotown · safe" under the minimap. The old
map's top bar says "Town", with the old fountain.  It is enforced in four
places:
- `tools/qa/mp/oldMap.mjs` freezes the 419 old scenarios; the list only shrinks
  (take a scenario's name off when you move it to the world);
  (v2.3.4674: EMPTY -- the owner, 2026-11-11, "Delete, keep a list": all 397 left
  were deleted; what each checked is in docs/OLD-MAP-TESTS.md);
- the harness REFUSES any other scenario that opens a player with no `world`
  (`newPlayer` throws, naming the fix);
- every picture saved from the old map is stamped "OLD MAP · RETIRED";
- `tools/dev/precheck.mjs` (`old-map`) and the session brief say so before a
  push and at every session's start.

**Receipt:** `server/test/old-map.test.mjs` (every scenario off the list names
its world; the list never grows; the harness refuses before a browser is
opened), and `mp-pointsreset`, `mp-gearlevel`, `mp-achvtitle`, `mp-pointstips`
moved to the world.

## 245. "The server sent the list again, so build the list again" (v2.3.3558)

**The plausible move.** A message carries a zone's whole monster list, so the
phone throws away what it held and builds every monster afresh from it
(`S.monsters = msg.monsters.map(_monsterFromWire)`).  The server is the truth,
the new list is complete, and nothing stale survives.

**Why it is wrong.** The renderer keeps the MOMENTS on the monster objects
themselves: a monster it has never seen (`_fxWasAlive === undefined`) has just
ARRIVED (the growing white silhouette), and a dead one it never saw die has
just DIED (the splat and its sound).  A fresh object is a monster never seen.
A dungeon re-sends its whole list, dead monsters included, whenever it adds
some: each wave, each boss summon, each of the giant slime's three splits.  So
every monster standing played its arrival again, and every monster already
dead played its death again: a dozen splats and their sounds at once by the
third wave.  Everything else the phone keeps about a monster went too: where
it is drawn (a jump to its server place), that you are fighting it (its bar
hid), the arrows stuck in it, a swell or a flight under way.

**The rule.** When a list replaces one the phone holds, a monster with the same
id in the same life (alive in both) or the same death (dead in both) keeps
what the phone keeps of it (src/game/monsterCarry.js `carryMonsterState`, used
by wsClient.js for the zone's list and the join's).  One that died or came back
since is met afresh, as it should be.  A NEW phone-only field on a monster that
marks a moment (an arrival, a death, a flight, a wind-up) goes on that file's
lists in the same change, or the next re-push plays it again.  And a moment
that must END while its monster lives must be able to end without the event
that ends it: a boss's swell is let go when its `bs` has moved, so a phone that
missed the split never holds it swollen and untouchable.

**Receipt:** `slime-boss.test` §8 (same life, same death, came back, died, the
swell kept or let go), and `mp-slimeboss`, which watches every frame of each
split: the boss and the slimes already standing never arrive again while the
new ones each do, and two slimes killed before a split do not die again in its
re-push.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 246. "The background is white, so key out the white" (v2.3.3558)

**The plausible move.** A monster's art comes as a video or picture on a plain
near-white background, so the background is cut away by its colour: every pixel
near enough to white goes see-through (a hard key, or a soft one whose alpha
falls as a pixel nears white).  The edge comes out clean and the sheet looks
right in any viewer.

**Why it is wrong.** The art's own whites go with it.  The slime's shine, a
pale mint oval on its top-left (about (221, 235, 202) in its video), was near
enough to white that its core became the palette's background entry and its
rim went part see-through, inside a body that is otherwise solid.  At a
slime's own size that is three or four pixels and nobody saw it; drawn x4.6 as
the Goo Grotto's boss, the owner saw the floor through it: "There's actually a
transparent hole on the slime i don't think that came with the original art."
It was in every slime: the blue one is the green one's picture recoloured,
alpha kept, so swapping colours could not help.

**The rule.** A background is what you can reach from the picture's edge.
Find it by flooding from the edge through background-coloured pixels, never by
colour alone.  To check a cut, a pixel that is not fully opaque and that the
frame's edge cannot reach through others like it is a hole in the art.  To mend
one, give it its own colour, solid; one with no colour of its own (the
background's entry) takes its brightest solid neighbour's colour
(tools/mend_slime_shine.py).  Anything derived from the picture (the pet sheet,
tools/make_pet_sheet.py) is made again from the mended one.

**Receipt:** `slime-boss.test` §9 (no see-through pixel inside a living slime,
in each frame of idle, shoot and hit; it fails on the sheets before the mend
with 374, 100 and 119), and `mp-slimeboss` pictures the giant's shine whole.

Held by: tools/guards/traps-page-holes.test.mjs (tag 5943).

## 247. "The window closes on the lift, so the tap is over" (v2.3.3560)

**The plausible move.** A window's ✕ (or its dim backdrop, or "Got it") closes
it on `pointerup`, the finger's lift.  That is the end of the tap: the press
and the lift both landed on the ✕, the window is gone, and there is nothing
left for the tap to do.  It is even the RIGHT event to close on when the window
was itself opened by a lift (InfoPopup, since v2.3.2131): that opening tap's
own click lands on the new window, so a window that closed on a click would
close the moment it opened.

**Why it is wrong.** The tap is not over.  A browser sends a tap's click (and,
on a touch screen, a mousedown and a mouseup before it) a moment AFTER the
lift, to whatever is under the finger THEN.  React has taken the window off the
page by then, so the click lands on what the window covered.  On a 390 px
phone the Points tab's shared-stat window has its ✕ over the minimap, whose
invisible "open the world map" button (a body-level portal that opens on a
click) took it: closing the window opened the map.  Every other way out did
the same to whatever lay under it: "Got it", a weapon stat's ✕ and the gear
picker's ✕ all clicked the joystick's zone.  game.css's
`body:has(.bt-inspect) [data-world-map-open]{pointer-events:none}` cannot help:
it stops holding the moment the window goes, before the click comes.

**The rule.** A control that takes its window (or itself) off the page on a
lift calls `swallowTapClick(e)` first (src/ui/swallowTapClick.js): the one
mousedown, mouseup and click that this same tap is still to send, near where
it lifted, before the next press, are eaten on the document in the capture
phase.  A window that closes on a CLICK needs nothing (the click is the tap's
last event: tapDismiss.js); a lift that leaves its control where it was needs
nothing (the click lands on the control again).  And on a computer, where
#root's `contain: paint` puts the whole game under that body-level button, a
window over the minimap goes in game.css's pointer-events list too.

**Receipt:** `mp-tapthrough` (22 checks: the shared stat's ✕ over the minimap,
the dim there, "Got it", a weapon stat's ✕, the gear picker's ✕, a new tap a
moment later still opening the map, `?tapthrough` as the game was, and the ✕
on a computer); on main 10 of them fail.

## 248. "Split the picture at its foot line; each half shades itself" (v2.3.3567)

**The plausible move.** A big picture that both stands and lies on the ground
(the Goo Grotto's mouth: a mound, and the slime spilling out in front) is cut
in two at its foot line. The top half is a Sprite in `entities`, sorted with
everyone and given the world's form shading like any prop (`_vShade =
SHADE.prop`). The bottom half is a Sprite lying flat on the ground-loot
layer, as painted. Each half is right on its own.

**Why it is wrong.** Form shading (formShade.js) is a gradient over each
sprite's OWN quad: as painted at its top, about two thirds as bright and cooler
at its bottom. So the standing half ends at its darkest on the foot line,
and the flat half starts there as painted. The picture steps from dark to
light along one straight row, right across its rocks and its ferns (v2.3.3566;
seen in mp-grottolife's still picture). The fix that comes to mind is the
characters' one: put `_vShadeRef` and `_vShadeKids` on the container, so one
gradient spans every piece in it. But `_vShadeKids` is also how
sharpPixels.js recognises a character (`wantsSharp`). Every sprite in that
container would go to the characters' sharp batcher, which samples painted
art as blocky squares.

**The rule.** Shade each piece with its own `_vShade`, worked out from the
whole picture's gradient at the piece's height. The gradient is linear, so a
band of it is exact.
- A cut-out that stood in the top half takes its band.
- One standing in front runs down to the base shade at its foot, as any
  prop's base does.
- The flat half starts at the base shade and fades back to as painted at its
  far edge, where it meets the unshaded ground.
- Never `_vShadeKids` on anything that is not a character.

See wheelDoors.js, "ONE SHADE OVER THE MOUND AND WHAT IS CUT FROM IT".

**Receipt:** `tools/qa/mp/out/grotto-life-mouth-still.png` (mp-grottolife's
picture under the calm switch): no step at the foot line.

## 249. "Clamp it to the zone, as every other shove does" (v2.3.3573)

**The plausible move.** Something moves a monster -- a hit's knockback, a
bash, the whirlwind's pull, a snowman's burrow -- and the code that moves it
keeps it in its zone the way the code beside it does:
`const zoneCfg = this._getZoneConfig(zoneId); if (zoneCfg) { ...clamp to
zoneCfg.w x zoneCfg.h tiles... }`.

**Why it is wrong.** `_getZoneConfig` is the ZONES table, and a dungeon's
arena (`dungeon:<id>`) is not in it, nor the Wheel. In a dungeon the `if`
was false and nothing kept a shoved monster in. Found by the dungeon simulator
(tools/dungeon-sim): in the first simulated party run a sword's hits knocked a
slime through the Goo Grotto's west wall. No melee player could reach it, and
its wave, which waits for every monster, never ended. The clamp that IS right
for an arena was elsewhere: the boss's charge had its own, a tile off the
edge, inside the walls the phone draws.

**The rule.** A monster that something moves is kept in
`this._keepMonsterIn(zoneId, m)` (dungeon.js `_monsterBox`): an ordinary
zone's map less a tile, a world dungeon's arena floor (two tiles in at the
sides, from `TOP_ROW`, four tiles from the bottom), the Workshop's map less
two tiles, and nothing on the Wheel. A new way to move a monster calls it; a
new kind of zone gets its box there. Never `_getZoneConfig` alone.

**Receipt:** `grotto-party.test.mjs` §5: a sword hit at the west wall and the
north edge, every shove's call, and a split by the bottom wall.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 250. "The picture is on its canvas, so it is there when it is needed" (v2.3.3574)

**The plausible move.** The game makes most of its pictures itself on 2D
canvases (every body and armour sheet cut to its frames, the body baked under
the armour a frame at a time, the gathering figures, the effects' strips) and
hands each to Pixi as a texture.  Pixi sends a canvas to the graphics chip the
first time it is DRAWN, and a canvas keeps its pixels until the page lets go
of it.  So it is enough to make the picture once; it will be there whenever a
facing, a pose or a new bake first needs it, and a page that comes back from a
parked tab has every picture it had.

**Why it is wrong.** iPhone Safari can empty a canvas while the tab is
parked: it comes back blank, and a 2D canvas there gets no event for it
(WebKit bug 195325; MDN lists no `contextlost` for Safari).  The owner's
screenshot is the evidence; the mechanism (the memory behind an accelerated
canvas given back to the system) is the likeliest reading, not one measured
on a phone.  What was already on the graphics chip is
untouched, so the page looks fine at first; what is drawn for the FIRST time
afterwards is uploaded from the emptied canvas, blank, and stays blank; and
anything baked afterwards FROM one is blank too.  On a phone in BroTown
wearing armour, ~690 canvases (~70 MB) back the textures and ~580 of them have
never been drawn: 19 of 173 masked body frames were on the chip
(mp-tabwipe's census).  The owner came back to the tab with their bro's head,
skin and boots gone at some facings; the hair, armour art, shield and staff,
loaded from files, were read again from their files.  Uploading everything
when it is made would put ~45 MB more on the chip; remaking pictures in place
would need a remake path in each of the dozen systems that make one.

**The rule.** Never trust a canvas across a parked tab.  Every picture packed
by `gearSheets.packTrimmed` is witnessed as it is made (one solid pixel,
`rendering/canvasWitness.js`); coming back to the tab, wsClient's
`_resumeRecover` reads a sample of the witnesses again (48, in a few ms) and,
when two or more read empty, BroTown's recovery reload brings every picture
back from its files, on the same spot of the Wheel (`_recoveryReload(why,
{ spot: true })`, `bt_resume_spot`, worldTrial `setWheelArrival`).  A new
system that makes a picture on a canvas and keeps it either goes through
packTrimmed or witnesses its canvas itself; one it empties on purpose it frees
with `width = 0` (never `clearRect`), which the check skips.  `?canvascheck=0`
is the game as it was.

**Receipt:** `mp-tabwipe` (armour worn, a walk east, the page hidden, every
canvas behind a texture emptied as Safari empties them, shown again): the game
reloads straight back in, 0 px from where it was parked, and the body is whole
in all eight facings; with `?canvascheck=0` it comes back blank in all eight.

**And a black screen (v2.3.3701).** A rebuilt renderer uploads every picture
again FROM its canvas, so a rebuild after a purge draws blanks -- and the
memory pressure that resets the graphics chip is the same pressure that
empties canvases.  BroTown's `_rebuildRenderer` asks the witnesses first and
reloads through the same door instead.  Any NEW way of bringing the graphics
back (a restore in place, a second renderer) asks them too.  The owner's
"Northwest jog has trouble loading reloading textures after recovering from
black screen": in a matched set of armour the jog's northeast and its mirror
northwest are the only facings drawn from canvases (the body baked under the
armour); every other facing is the knight figure, from its file.  Receipt:
`mp-rebuildjog` step 3.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 251. "The loading screen baked every frame the bro is drawn in" (v2.3.3577)

**The plausible move.** A frame of the body under armour has to be baked
(masked) before it is drawn, or the plain body shows under the plate for a
frame: the owner's "flashing on certain body parts". So the loading screen
walks every pose, facing and frame and bakes each one
(`prewarmMaskedBodyFrames`, `prewarmAltWornSets`), and the flash is gone.

**Why it is wrong.** It was still there after a fresh login, for two reasons.
- A bake is kept under the BODY PICTURE it was cut from (`_maskedBodyCache`,
  keyed by the texture's uid). A player with any drawing or pattern is drawn
  west, northwest and southeast from a flipped body picture of its own
  (`localBodyArt(true)`, v2.3.1940). The prewarm baked only the unflipped one,
  so 54 of the 177 frames of a drawn, armoured player were never baked.
- A full set's running frames are baked with the chain belt. Its sheet is not
  one of the gear slots, so it loads the first time something asks for it. A
  frame baked before it arrives goes out without its belt and is not kept
  (`beltPending`), and the prewarm never came back for it.

**The rule.** A prewarm bakes with the very inputs the renderer will ask
with: the same function picks the picture (`_prewarmArts` asks `localBodyArt`
as the draw does), and every sheet a bake reads is awaited first
(`preloadBeltSheets`). Count the result against what the renderer wants
(`window.__btMaskedCoverage()`), not against what the prewarm walked.

**Receipt:** `mp-armourflash` (the owner's copper set, a pattern on the
trousers, logged out and back in): 123 of 177 frames baked before, 177 of 177
after, and no plain frame on two walks every way.

## 252. "Tint it the colour you want it to be" (v2.3.3577)

**The plausible move.** To show which monsters the whirlwind will catch, the
owner asked to "change the whole color of the enemy to be in a certain tint".
A sprite has a tint, so set it to the whirlwind's amber, flashing.

**Why it is wrong.** A tint MULTIPLIES the picture. It can only take colour
away: an amber tint turned a blue slime a dark olive, and left a red fire
goblin red. The next idea, the sprite's shape drawn over it in flat amber at
part strength, fails too. Blue mixed toward orange passes through grey, so at
0.3 a blue slime read grey, and at full strength it was a flat blob with
nothing inside.

**The rule.** To paint a picture in one colour, throw its colour away and keep
its light: `src/rendering/fillBatch.js` draws the sprite's own frame with each
pixel's brightness in place of its colour, then the tint paints that. Drawn
over the monster at 0.9, it reads as the colour whatever the monster's own,
and it still looks like the monster. Look at the picture, for more than one
kind of monster: a check that the tint was SET passed for every monster, and
only the pictures showed it did nothing to a red goblin.

**Receipt:** `mp-whirltint` and `QA_WT_LAND=ember` (pictures
`whirltint-close[-ember].png`: each monster as itself, at the flash's darkest
and lightest): 100% of the body's pixels amber for both kinds.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 253. "It is cut out of its file, so it is as safe as its file" (v2.3.3606)

**The plausible move.** A head piece (hair, hat, beard, glasses, eye style,
species) is loaded from its own PNG.  v2.3.2776 cut each one to its painted
box on a canvas to save memory, and the colour picks recolour it onto one.
The pixels came from a file, so the v2.3.778 rule ("pictures from files are
`<img>`-backed and survive any purge") seems to cover them.

**Why it is wrong.** What Pixi holds is the CANVAS, not the file.  A canvas is
sent to the graphics chip the first time it is drawn, and read again whenever
the graphics are made again (the black-screen rebuild, a restored context).
iPhone Safari can empty a canvas and say nothing (§250), and its memory purge
leaves anything that is not an `<img>` invisible after a rebuild (the v2.3.778
note in pixiRenderer.js).  The owner's new bro went bald jogging southwest,
glasses on, a minute after standing south with his hair: every facing he had
not turned to before the canvases were emptied came up blank, and after a
rebuild every facing would.  mp-headkeep makes it happen: with the canvases
emptied while the bro had faced south only, 40 of the 46 pieces it reads drew
nothing; after a rebuild, all 46.  And a facing whose file failed to load three
times was given up for the session (v2.3.1305), bald until a reload.

**The rule.** A picture the game makes once and keeps is kept as an IMAGE of
itself: `keepAsImage(source, Cache)` (src/rendering/keepAsImage.js, which imports nothing: the caller hands in Pixi's Cache) copies the canvas
into a PNG the moment it is made (toBlob copies at the call, before anything
can empty it), loads it as an `<img>` and swaps the texture's source to it,
the same size, every frame and crop untouched, the canvas let go of.  Every
head piece goes through it: `_loadTraitDir`, the six colour catalogs and the
species builds.  A NEW system that makes a picture on a canvas and keeps it
calls it too, or says why not -- never for a canvas the game draws into again.
And a load given up on is tried again later while something wears it
(`_ensureTraitLoaded`'s `retryAt`), never given up for the session.
`?keepimage=0` and `?traitretry=0` are the game as it was.

**Receipt:** `mp-headkeep` (the owner's look; the canvases emptied while the
bro had faced south only, then every facing jogging and standing; a rebuild,
then every facing again; a hat whose southwest file failed every try, back once
it can be had) -- and with `QA_HK_EXPECT=blank` the build before: blank after
the wipe, blank after the rebuild, the hat never back.

Held by: tools/guards/traps-phone-memory.test.mjs (tag 5763).

## 254. "Spread the base style and change what differs" (v2.3.3633)

**The move.** A Pixi text style is derived from a shared one the way a plain
object is: `new Text({ style: { ...NAME_STYLE, fontSize: 9 } })`.

**Why it is wrong.** A TextStyle is not a plain object. Its own fields are
private copies (`_fontSize`, `_fill`, ...) and its EventEmitter's registry
(`_events`, `_eventsCount`) and its `uid`. The spread copies all of them, and
TextStyle's constructor writes each one back:
- the base's private fields come after the spread's own keys, so they
  OVERWRITE them. `{ ...NAME_STYLE, fontSize: 9 }` is drawn at NAME_STYLE's
  10 px, a pet's name meant at 22 px is 10 px, and the stun timer's amber is
  white;
- the new style SHARES the base's listener registry. Every Text of the
  family listens on the base's one registry, which lives as long as the page.
  Pixi 8.17's `AbstractText.destroy()` never takes a Text's listener off, so
  every one ever made was kept (mp-textrelease: 42 -> 154 destroyed Texts held
  over two trips to a fight), and every style change in the family called all
  of them.

**The rule.** Derive a style with `BASE.clone()` and set what differs on the
copy (`const st = NAME_STYLE.clone(); st.fontSize = 9;`), as dropLines.js
does. Since v2.3.3633 the registry half is safe either way
(src/rendering/textRelease.js: a spread is passed on without the registry, and
destroy() takes the listener off), but the overrides are still lost: the
labels already written that way are drawn as the owner has seen them, and
changing them is a change to how they look.

**Receipt:** `mp-textrelease` (a family built both ways, and two real trips
to a fight with and without `?textkeep`).

**v2.3.7191: and the other half happened.** v2.3.7180 turned the ground
loot's eight spread labels into clones WITH their overrides, to save an
object a label. A clone applies what a spread lost, so the labels changed for
the first time: a weapon's name on a pile from 11 px regular to 7 px bold,
your coin count from white to gold, the death pile's skull from 11 px to 27,
in a performance change that said nothing of the look. A spread made a clone
carries NO overrides (`cloneTextStyle(BASE)`, nothing set): the picture
stays, and the sizes the code asked for are the owner's question (§305).

Held by: tools/guards/traps-phone-memory.test.mjs (tag 5763); server/test/loot-label-look.test.mjs (tag 7191).

## 255. "Fill the gap with something neutral" (v2.3.3640)

**The move.** A body sheet made from an original has a gap the original leaves
empty (between the legs, round the erased weapon) filled with a flat, neutral
mid-grey, so nothing reads as a hole.

**Why it is wrong.** The body is recoloured by COLOUR (playerSkins.js
`recolorBodyToCanvas`): green is trousers, a flat grey 45-139 is a boot. A
filler of any of those colours is a garment to the recolour, and is painted the
player's choice. The sword swing's body sheets had 900 to 2,700 such pixels a
sheet, and every swing showed a shape between the legs and behind the arms in
the player's boot colour (white, red, blue), a dark one in the default boots.

**The rule.** Anything a body sheet must not have stays EMPTY (alpha 0): never
filled with a colour the recolour reads, and checked against the original (a
pixel the original leaves empty, outside the figure, is not the body's --
tools/art/clean-sword-fill.py). The client prefers the `.webp` twin: commit
the PNG only (precheck refuses a twin), and merge only once CI's
optimize-assets has minted the new twin onto the branch -- before that the
stale twin is what every phone is served.

**Receipt:** `mp-standinlegs` (no greaves: the trousers and boots stay;
mp-ghostaudit's swing frames), docs/specs/standin-legs.md.

Held by: tools/guards/traps-art-on-disk.test.mjs (tag 5326).

## 256. "The colour test finds the garment" (v2.3.3658)

**The move.** A garment is found by its colour, the trousers' olive or the
boots' flat grey, and every pixel of that colour is painted the player's
choice.

**Why it is wrong.** The art's outlines are anti-aliased: where a dark line
meets the skin or the background, many of the pixels in between are exactly a
flat grey from 45 to 139, or a dull olive. They lie all over the figure: round
the head, along an eye, down the arms and the back. playerSkins.js
`recolorBodyToCanvas` painted every one of them the player's trousers or boots.
In the default colours they pass for outline; in pink trousers or blue, white
or red boots they were specks in nearly every pose (mp-ghostaudit). The
patterns met the same specks in v2.3.1944 and were confined by height; the
plain colour was not, for 1,700 versions.

**The rule.** A colour test says what a pixel COULD be; where it lies says
what it is. A garment colour outside the garment's band of the figure (the
patterns' band) is painted only when it belongs to the garment: a trouser
piece of 30 px or more at a 256 px frame, or a boot-grey piece with an inside
that hangs off one, or a raised sole's thin rim (no skin beside it, the black
sole within reach: garmentConfine.js). Never height alone: in the roll the
legs go overhead. And a sheet that cannot hold the garment takes none of its
colour: a head sheet takes no trousers or boots, a torso strip no boots.

**Receipt:** `mp-garmentspecks`, `tools/qa/garment-confine.mjs` (every sheet,
nothing left unpainted in a figure's bottom fifth), docs/specs/garment-specks.md.

## 257. "A picture that does not come fails, and a failure is tried again" (v2.3.3689)

**The move.** A picture the game needs is loaded with its retries chained onto
the failure: `img.onerror` (or the loader's rejection) waits a moment and asks
again past the cache, two or three times, then gives up and says so. The head
pieces had that since v2.3.1305, a later round every few minutes since
v2.3.3606, and the body's placement tables the same since v2.3.1382.

**Why it is wrong.** A request can STALL: no answer and no error, for as long
as the page lives. A flaky Wi-Fi, a phone changing networks, a proxy that drops
a connection without closing it leave one behind. Nothing ever rejects, so no
retry ever runs, and the later rounds wait for a give-up that never comes. One
head piece's picture is one facing (`hat/north.png`), so a stalled request is a
hat that is there facing south and gone facing north, for the session -- the
owner's "traits were missing when jogging in certain directions". And the
loading screen, which waits for every head piece, sat at its 20 s cap first:
"I think the disappearing traits are just from the game not fully loaded yet".
The colour picks downloaded each piece a second time with a bare `new Image()`
and no retry at all, and a colour is made from all five facings at once, so a
stall there left the piece in its native colour in every facing.

**The rule.** Every load the game waits on has a TIME LIMIT that counts as a
failure, into the same retries: the head pieces' pictures (loadCroppedStrip's
`timeoutMs`, and the colour catalogs' `loadTraitImg`, both
`TRAIT_LOAD_TIMEOUT_MS` in src/rendering/traits/traitImg.js), their meta.json
(an AbortController), and the body's placement tables and the gathering
figures' crowns, which now start another round later instead of giving up for
the page. A new loader takes a timeout too, or says why a stall cannot happen.
And what the player sees is WATCHED: a worn piece hidden for 2.5 s facing a way
its picture ships is asked for again and written to the crash log once
(entityRenderer `_watchOwnHead`, `window.__btTraitCache()`).

**Receipt:** `mp-traitswitch` step 6 (every first ask for the hat's north
picture left hanging: drawn, red, facing north from the first frame; on the
build before, never asked again -- not drawn facing north, and brown, not red,
in the other four), docs/specs/head-pieces-ask-again.md.

## 258. "A dash in the code costs a dash" (v2.3.3703)

**The move.** Write the game's words as they read, "Lv 1–40", "Brotown ·
safe", "→", an emoji, straight into the source: a character is a character.

**Why it is wrong.** A browser keeps a page's script as text for as long as the
page lives (a function is compiled from it the first time it runs), and the
text's width is set by its widest character. One character past Latin-1
anywhere in a script makes Chrome keep ALL of it at two bytes a character, and
Safari, which shares an all-ASCII script's bytes with its text, decode a second
copy. The game's main script is 3.8 million characters; its 1,589 such ("—",
"·", "→", the emoji) cost about 3.7 MB of the page in Chrome (the memory
check's `buffers` line, 21.9 -> 18.2 MB arriving in BroTown) and more on an
iPhone. Vite asks esbuild for `utf8` output, so every one of them went through
as written.

**The rule.** The build writes the script in ASCII: vite.config.js sets
esbuild's `charset: 'ascii'` (every string, template and name escaped,
`—`, the same string at run time). esbuild leaves a REGULAR EXPRESSION's
characters as written, so the build's `ascii-only-bundle` escapes whatever is
left and says so in the build log -- but write a regex's character past ASCII
as `\uXXXX` in the source (`/Lv \d+[–-]\d+/`), which the `ascii-only`
suite §5d holds src/ to.

**Receipt:** `ascii-only` suite (an emoji in a regex class with and without
`u`, a range, a name, a comment, an identity escape, each run before and after
escaping), mp-membudget's `buffers` line (24 -> 22), docs/specs/ascii-script.md.

## 259. "It builds in a blink here and on the phone, so it builds in a blink everywhere" (v2.3.3838)

**The move.** Grow a WebGL program (another look kind, another read, another
pass) and trust the compile time measured on the QA box (SwiftShader) and on an
iPhone (Metal): both build the look palette's program in well under a second.

**Why it is wrong.** On Windows, Chrome, Edge and Firefox all draw WebGL through
ANGLE's Direct3D, and its shader compiler (FXC) inlines every function call
before it optimises. The look palette's fragment program reads its bilinear
sample twice, the second through a mip level of 2x2 boxes: about eighty
`colourAt()`s once inlined, each carrying every registered kind. FXC took
MINUTES over it. Its prewarm behind the loading screen asks whether the program
linked, and that question blocks the page until the compile ends: the owner's
laptop stood frozen at 75% of the loading bar for 5-10 minutes (2026-10-29,
the night before the judges, who play on computers), long enough for the worker
to log the idle character out. No test here can see it: this box has no
Direct3D.

**The rule.** The look palette is not built on Windows, nor (v2.3.3842) on a
Mac, whose ANGLE Metal inlines too and which nothing here can measure
(`src/game/lookPaletteChoice.js`: the address first, then Windows, then a Mac
with no touch points, else on; `__btLookPalette().why`). Grow a program only with its compile measured on a
Windows machine (`?lookpalette=1` builds it there on purpose). The cure for
Windows is a smaller program: one bilinear read with no mip pass, or the kinds
chosen per batch rather than all inlined into every read.

**Receipt:** `look-palette-choice` suite, `mp-lookwin`,
docs/specs/look-palette.md "Not on Windows".

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 260. "The one program draws the same frame to the pixel here, so it is safe on a phone" (v2.3.3894)

**The move.** Trust a program that holds several reads (ONE_BATCHER,
paletteTex.js) because this box draws the same held frame with it and without
it, identical to the pixel (`mp-onebatch`), and a GL audit finds every texture
unit holding what Pixi believes and no GL error.

**Why it is wrong.** This box is SwiftShader. The owner's iPhone, a bow or a
staff carried: in the four facings that draw the weapon behind the body (SW, W,
NW, N) the legs flickered out with the one program, and `?onebatch=0` cured it
(2026-10-30: "This one fixed it ... it was just the weapon switching"). The day
before, the same four facings lost the whole body on that phone (v2.3.3864).
Here the audit of exactly that scene (`?onebatch=1`, the bow, those facings)
was clean, and the player's body and bow are both drawn by the one program, in
one draw call (the greatsword is drawn by the metal shine's own program, so it
never shares the body's call; the bow and the staff, behind the body in those
facings, are the sprite drawn just before it): the fault is the phone's chip
running it, and nothing here can see a chip's own fault.

**The rule.** The three programs (Pixi's, the sharp one, the colour numbers)
draw on every chip, as they did until 2026-10-18; `?onebatch=1` brings the one
program back for one tab (`oneBatchChoice`, `why` 'default'). Turn it back on
only with the owner's phone showing every facing with each weapon (bow, staff,
greatsword), walking and standing.

**Receipt:** docs/specs/one-batch.md "Off by default (v2.3.3894)"; mp-onebatch's
choice table.

**v2.3.4994:** the two likeliest causes (slots left on old pictures; the sharp
read at 16 bits, the look program's own v2.3.3864 fault in the same four
facings) are both removed from the one program, still off by default: the
owner's phone decides (docs/specs/one-batch.md "v2.3.4994").


**v2.3.5016.** The owner tried `?onebatch=1` on the iPhone after v2.3.4994's two
fixes and said "Everything looks fine to me make 1 program the default": it is
the default on phones and tablets now (`docs/specs/one-batch.md`). The rule
stands for the next program: the owner's phone is the judge, not this box.

Held by: server/test/one-program.test.mjs (tag 5764).

## 261. "A mixed-grade set can't be one figure, so draw it as its pieces" (v2.3.3953)

**The move.** A matched set jogs as ONE full-set figure on the body sprite
(entityRenderer `_fullsetFrame`, six of the eight facings), so it can wear
only one grade's glow; a rare torso over elite greaves "obviously" needs the
layered path, each piece on its own sprite with its own filter, as a
mixed-METAL pair already does (v2.3.1761).

**Why it is wrong.** The layered path is the masked-body path: every jog
frame of that set baked with the body erased under the plate, the bakes the
figure exists to skip (`_fullsetCoversBake`; the 25-64 MB of dead bakes that
crash-looped an iPhone, look-armour.md). A grade is not a colour of the art,
so it does not need its own picture: the figure's one filter takes both
grades and the waist row and splits there.

**The rule.** A grade never changes which path draws the armour. A per-piece
look on the full-set figure is split at the jog frame's waist in its shader
(glint.js `uGrade2` / `uPrism2` / `uSplitY`; `lightfx/gradeSplit.js`).

**Receipt:** mp-armorgrade's eight-facing jog (plain over elite, rare over
elite; main drew no grade on six facings); docs/specs/armor-grade-look.md
"A soft glow outside the armour, on every facing".

## 262. "The dungeon's loading screen is up, so hold the player still behind it" (v2.3.4366)

**The move.** A Wheel dungeon's opening (gameEvents.js `dungeon_started`)
puts its loading screen up for as long as 8 s while the arena's pictures
load, and the player can walk about blind behind it. Other zone screens hold
your feet (`S._zoneLoading`, `S._townArtHold`, `S._farmArtHold`), so
"obviously" `S._wheelDungeonOpening` belongs in BroTown's movement freeze too.

**Why it is wrong.** During the opening the worker still has you in the
Wheel, and nothing shields you there: monsters at the mouth keep hitting, and
a death there is a Wheel death, which drops your bag at the mouth
(server/src/dungeon.js, index.js). The other holds are safe because the
worker has already moved you somewhere quiet. Held still and blind, you are a
still target; walking, you can at least step away. All three reviews of the
2026-11-03 state-machine sweep (V11 G3-9) turned it down for this reason.

**The rule.** No hold during the opening without a worker-side "entering"
grace (the owner's decision: shield the player while entering, or enter first
and load behind a screen inside the arena). What the opening DOES refuse is a
second Enter (wheelDungeons.js `enterWheelDungeon`), and its late finish lifts
the screen only while the opening is still its own.

**Receipt:** server/test/zone-entry.test.mjs §1-2; the sweep's V11 and its
reviews (storage branch `claude/state-machine-sweep`, never merged).

Held by: tools/guards/traps-fight.test.mjs (tag 5322).

## 263. "A blocked player's new request: add an isBlockedId check to its handler" (v2.3.4365)

**The move.** Every social message's case in `processGameEvent` asks the
block list for itself, and a Block button writes the list it was handed.

**Why it is wrong.** That is how the game's own Duel button
(`duel_wager_request`) and a friend request's chime were missed: only the
older `duel_request` asked (the state-machine sweep, 2026-11-03, V6 N2-18).
And the player card wrote back the copy BroTown read at page load, so a block
made on the Friends page was erased by the next Block or Unblock of anybody
(V12 P2-19).

**The rule.** A social message the phone reacts to is one row in
`src/game/blockedAsks.js` `BLOCKED_SOCIAL` (its type and the field naming its
sender), or a row in `NOT_BLOCKED` saying why; the switch asks the table once,
before its cases. The list has one writer: `chatMute.js` `setBlockedId` (or
friendsModel's helpers), never `localStorage.setItem('bt_blocked', ...)` from a
panel's copy. (Lane A5 wrote this section and took it back out so the lanes
merged cleanly; it lands here, v2.3.4381.)

**Receipt:** docs/specs/block-list.md; `blocked-asks.test` §1, §3;
`mp-blockasks` §5.

## 264. "The socket handler reads `ws`, so it acts for the live line" (v2.3.4367)

**The move.** A socket's open, message, close and error handlers read the
module's `ws`, and a new line is made wherever a screen wants to try again
("Try now", the full-world timer, the lockout wait, coming back to the tab).

**Why it is wrong.** `ws` is a variable `connect()` reassigns. A handler left
on a replaced line acted on the live world: a stray close painted "connected
from another window" over a joined world, or started a reconnect that knocked
the live line off; a "Try now" tapped while the automatic try was connecting
made two lines (sweep V4 N1-2).

**The rule.** Only `connect()` makes a line. It retires the old one with
`retireSocket` (`src/game/socketLine.js`): handlers off BEFORE the close,
because the close event can arrive seconds later. Every handler starts with
`if (sock !== ws) return;`. Never add a `new WebSocket` anywhere else, and
never close a line with its handlers still attached.

**Receipt:** `server/test/socket-one.test.mjs` (17 of 30 fail on the old
code); docs/specs/socket-one-line.md.

Held by: tools/guards/traps-wire.test.mjs (tag 5762).

## 265. "Remember the picked weapon by its place in the stash" (v2.3.4369)

**The move.** The General Store's "List for Sale" names the pick by its place
in the stash ("the 1st weapon"), clears it on a sale, and needs no lock
because a tap is quick.

**Why it is wrong.** The bag under a place moves. A double tap sent two orders,
and the second listed whatever weapon had moved into that place under the
first one's name (sold on the spot if a buyer waited); a double tap on a buy
order took the gold twice. After a refusal, an error or a close and reopen,
the old pick stayed lit over a changed bag.

**The rule.** Never name a sale by a stash place across an await, and never
leave a pick lit past its answer. One tap at a time: the lock is
`claimPlace(S)` on the game state (`src/game/storeSellTap.js`), not a panel
ref, so a close and reopen can't open a second door. Never add a timeout that
reads as a refusal (players list twice, v2.3.2507): a timeout says "not sure,
check My orders" with the button still locked. This is a stop-gap; the cure is
the server naming a sold weapon by its id.

**Receipt:** `server/test/store-sell-tap.test.mjs`; docs/specs/marketplace.md.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 266. "The retry is scheduled, so the loading screen waits for it" (v2.3.4368)

**The move.** A picture that fails to download is tried again with
`setTimeout(retry, ms); return;` inside its `.catch`, and the loading screen
awaits the picture's promise.

**Why it is wrong.** That `.catch` resolves the promise at the FIRST failure.
`preloadBodyAll` (and anything that gathers it) let the loading screen through
while the body was still being fetched again, so a first jog or hit showed the
plain default body for 2-8 s (the preloading law, CLAUDE.md §7).

**The rule.** A retry on a loading screen's road returns its next try's
promise: `return new Promise(r => setTimeout(r, ms)).then(retry)`
(playerSkins.js `_buildPickupHeadSheet` since v2.3.1398, `buildBodySheet` since
v2.3.4368).

**Receipt:** `server/test/look-load.test.mjs`; docs/specs/retry-looks.md.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 267. "The guard spells the cache key out by hand" (v2.3.4368)

**The move.** `_pickupHeadCap`'s "never evict your own heads" guard matches the
head pictures by a prefix it writes itself, the way the key looked when it was
written.

**Why it is wrong.** v2.3.3658 took trousers and boots out of `_headSheetKey`,
but the guard still spelt them in, and silently stopped guarding 111 of 112
players: in busy BroTown your own head was thrown out and re-made mid-play.

**The rule.** A cache key and anything that matches against it share one
builder: both call `_headComboPrefix` (playerSkins.js, v2.3.4368).

**Receipt:** `look-load.test` §1; docs/specs/garment-specks.md.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 268. "Start the helper once and keep the promise" (v2.3.4370)

**The move.** The world's ground helper (`wheelTrial.js` `_initP`) is a
load-once latch: one cached start promise, its start downloads with no time
limit.

**Why it is wrong.** The latch kept its rejection, so the first Wi-Fi blip as
the world opened lasted the whole page: flat sea, no ground, buildings, doors
or Mayor Bro until a reload. A download that hung did the same until the
browser gave up.

**The rule.** A load-once latch drops a failure and tries again after a wait
(2 s doubling to 30 s), never with no wait: the Wheel's ground asks every
frame. A start download gets a time limit for the HANG, not the slow line:
`objects.bin` is about 0.7 MB, so 20 s a try (`startFetch.js`).

**Receipt:** `server/test/ground-start.test.mjs`;
docs/specs/ground-start-retry.md.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 269. "No phone uses the gift, so it needs none of the bag's rules" (v2.3.4375)

**The move.** The old one-way gift (`trade_offer`) is a leftover the trade
window replaced, so a new rule for "every road out of the bag" skips it.

**Why it is wrong.** The server still took it, and v2.3.3183's fight lock
missed it: a modified phone losing a fight to a player gifted its whole bag
and gold to a friend in the last seconds, and the winner found an empty pile.
Decline did not cancel a gift either, so Accept still took it. The road no
honest phone uses is the one a modified phone takes.

**The rule.** The gift is the trade window's fallback only (`trade.js`
`_giftClosed`): closed while `trade2` is advertised, open under `trade2: false`
so players can still trade. Do not "restore" it on its own, and do not remove
the fallback. A rule added to every road out of the bag goes on the gift's
offer AND accept too. Kill switch `giftclosed`.

**Receipt:** `trade.test` §10 (v1 and v2 phones); docs/OPERATIONS.md.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 270. "The disconnect clock covers a duellist who zones out" (v2.3.4371)

**The move.** The duel's accept comment says a duel under way "survives one
side zoning out, which is what the disconnect/forfeit clocks are for".

**Why it is wrong.** Only a disconnect ever started that clock. A dueller who
walked into a dungeon or onto the farm locked both players in the duel for up
to 10 minutes (no regen, a locked bag), and in a duel with gold a cheater could
land one hit, hide, and win the pot on the clock's health count.

**The rule.** A rule about WHERE a player is hangs on every place the code
changes that position, not on the road you have in mind. The server changes a
zone in four places (a walk, the join, the respawn, the sparring clones); each
calls `_duelZoneMoved` (duel.js), and a dungeon start, a party pull and the
farm trip are walks the phone sends. Kill switch `duelzone`.

**Receipt:** `duel-zone.test` §7 scans `server/src` for every place that
changes a zone; docs/specs/duels.md "Leaving the zone".

## 271. "A record at 0 health is a stuck state: let the sweep kill it" (v2.3.4374)

**The move.** A join loads a save at 0 health with nothing dying, and the
stuck-at-zero sweep runs the death, as it does for any player stuck at 0.

**Why it is wrong.** The dying 5 seconds live only in the server's memory and
the save says 0. A player who closed the game in those 5 seconds (or lost
signal, or met a deploy) was killed a second time on the next launch, and the
bag a dungeon death or a lost duel had promised to keep was emptied; a
red-skulled player lost everything to nobody.

**The rule.** A record at 0 health with nothing dying is a death the close cut
short. Stand it up at the join (full health, in town; `join.js`, kill switch
`joinstandup`); never "restore" the second death. The sweep stays for every
other way to reach 0.

**Receipt:** `server/test/join-stands-up.test.mjs`;
docs/specs/join-stands-up.md.

## 272. "Only joined players reach gated code, so the switches are loaded" (v2.3.4376)

**The move.** The live flags load when a phone opens its game connection, and
every web route is assumed to come after one.

**Why it is wrong.** The login door, the character list's restart, the admin
overview and the market and store reads are plain web requests. A freshly
started room (after a deploy, or an empty room waking) answered them with
`this._liveFlags` unset, so every thrown switch read as not thrown: with
`devicelock: false` thrown, an old Login Key on a new phone was still refused.

**The rule.** The switches load at the top of `GameRoom.fetch` (one read for
the room's life; a failed read still answers and is tried again). A new route
is no proof the switches are loaded. This change has no kill switch on purpose:
it is the loading of the kill switches.

**Receipt:** `server/test/cold-flags.test.mjs`; docs/specs/liveops.md
"Loaded before any request".

## 273. "The phone stopped training the old skills, so the old rules are dead" (v2.3.4380)

**The move.** Under prog3 the phone no longer trains the old weapon and
defence levels, so the v2.3.1414 "full restore on a skill level-up" can stay.

**Why it is wrong.** Only the readers that compute from the old track moved to
prog3, not the rules that listen to it. A modified page reporting "sword went
up by one" bought a full heal, about 400 a character, mid-duel or in No man's
land. A test fixture that joined on prog3 pinned the reward as if intended.

**The rule.** When a system moves to the server, grep for every rule keyed on
the old client track. A prog3 character's reported `weaponSkills` /
`defenseSkill` is ignored, neither healed on nor saved (grids.js
`_handleStatsUpdate`, kill switch `skillfreeze`): a saved forged climb waits for
a rollback or `prog3FromLegacy` to turn it into power.

**Receipt:** `grids.test` (the prog3 block); docs/specs/build-skill-progression.md.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 274. "`seen > 0 &&` skips the members we know nothing about" (v2.3.4378)

**The move.** The party's 7-day leader clock counts only leaders seen at least
once; `seen: 0` (written at the clan conversion for an offline member) means
"not known", so skip it.

**Why it is wrong.** "Skip" here means "never". A leader who never came back
after the conversion kept the party forever: nobody could kick, rename,
declare war or take it into a dungeon.

**The rule.** A field written as 0 to mean "not known" is read by every clock
that uses it, and each clock says what a 0 counts from: here `seen || at || ts`
(party.js, kill switch `leaderidleat`). Still lazy, on a member's join, never a
sweep (handoff rule 12).

**Receipt:** `party-keep.test` §10b; docs/specs/party.md "A leader never seen".

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 275. "The record was read at the join, so the cache can drop it" (v2.3.4379)

**The move.** The anti-bot record cache (128 players) drops its oldest record
when full; the record is in storage anyway.

**Why it is wrong.** Storage is read only at the join. A live player's next
cook, harvest or hit built a blank record, and its first save replaced
`botstat:<id>`: on a busy day the owner's flags, the score and the hour caps
were lost, and a script past the cook cap got a fresh hour (sweep S8-21). The
oldest-first order looked only at harvests, so bots that cook or fight went
first.

**The rule.** A cache in front of a stored record that only the join reads
never evicts an online player's record (botfp.js `_botfpRecord`, kill switch
`botrecordkeep`; `MAX_PLAYERS` 120 under the cap of 128 leaves room). Spare the
live records, or re-read before the first write.

**Receipt:** `server/test/botfp-evict.test.mjs`; docs/specs/anticheat-botfp.md.

Held by: tools/guards/traps-worker.test.mjs (tag 5940).

## 276. "Stamp the limit on `ps`" (v2.3.4372)

**The move.** The free points reset's once-a-minute limit is a stamp on the
player's live state.

**Why it is wrong.** Every join rebuilds `ps`, so a rejoin forgot the minute.
One reset and a respend at level 16 is 91 saved rows; with up to 20 joins a
minute from one address, a script could write about 20 times the
once-a-minute rate, against a free plan of 100,000 rows a day for the whole
game.

**The rule.** A "once every N" limit stamped on `ps` lasts one connection. A
limit meant for the character keeps its stamp where a join does not reach: a
room `Map` keyed by player id (as `lastplace.js` keeps `_lastPlaces`), capped
and pruned (`_pointsResetAts`, kill switch `pointsresetroom`), or the record
if it must survive a deploy. A test that fakes the time passing moves that
stamp too.

**Receipt:** `points-reset` §8; docs/specs/points-reset.md.

Held by: tools/guards/traps-saves.test.mjs (tag 5761).

## 277. "This fix is phone-only, so merging it disconnects nobody" (v2.3.4381)

**The move.** A pull request changes only the phone's code and adds its test
under `server/test/`, and its body says the merge deploys nothing.

**Why it is wrong.** `.github/workflows/deploy-worker.yml` runs on any push to
`main` touching `server/**`, and a test file is under `server/`. On 2026-11-10
each of the twenty state-machine merges (#1457-#1476) was a deploy trigger,
the "phone-only" ones included, and each deploy briefly disconnects players.

**The rule.** A pull request with any file under `server/` deploys the worker
when it merges: say "this deploys" in its body. The deploy queue keeps only the
newest waiting run (its `concurrency` group), so merge a batch together, in a
quiet hour, and players are dropped once or twice, not twenty times.

**Narrowed (v2.3.6700).** The deploy's filter now leaves out `server/test/**`
and `server/README.md` (the owner's word, 2026-11-26): a merge whose only
files under `server/` are tests deploys nothing, and its body may say so.
Every other file under `server/` (`src/`, `wrangler.toml`, `package.json` and
its lock) still deploys, and the rule above stands for those. The filter is a
`!` pattern in the workflow's one `paths` list: GitHub refuses `paths` and
`paths-ignore` together on one event.

## 278. "Clear the phone's copy at state_sync" (v2.3.4381)

**The move.** A window the server owns (the trade window, a duel) can outlive
a dropped line, so the phone clears it at every `state_sync`: a fresh join,
a fresh start.

**Why it is wrong.** Lane A2's first cut (v2.3.4362) cleared the trade window
on every reconnect. But a rejoin usually replaces a socket the server still
holds, without `webSocketClose` (server/src/join.js, "superseded by
reconnect"; §162), so the server usually still holds the trade: the phone hid
a live trade. The orchestrator's own brief asked for it; the reviewer caught
it in the diff.

**The rule.** The phone clears its copy at `state_sync` only together with the
server re-sending what is still live. The party is the pattern: the phone
clears, and the join re-sends the roster right after `state_sync` (join.js,
v2.3.1185). Until a live duel and trade are re-sent (v2.3.4382, in flight on
2026-11-10), a reconnect keeps the phone's window.

v2.3.4433: v2.3.4382 shipped it. Each piece the phone clears at a reconnect is
a row in `REJOIN_SLOTS` (`src/game/rejoinSlots.js`) naming the worker method
that sends it back (`server/src/rejoinresend.js`), cleared only when
`caps.rejoinResend` (a count: 1 the duel, 2 the trade) says the worker re-sends
it; `rejoin-resend.test` §6 fails on a clear with no re-send. The one row with
no re-send is the held pose (v2.3.4415): no worker keeps a pose across a join,
so the phone stands up too. Switch `rejoinresend`.

## 279. "The test box loads it in a blink, so nobody waits for it" (v2.3.4400)

**The move.** Judge a load by how it behaves here: the test page server reads
`dist/` off its own disk and answers in a millisecond, so every picture is
"there" the frame it is asked for. Ship a rule that is only right when that is
true: draw a placeholder for anything not here yet, give a download a flat
time limit, race a loading screen against a flat number of seconds.

**Why it is wrong.** At the expo of 2026-11-05 the judges played on computers
that had never opened the game, on the venue's one line, while live-streaming.
The owner saw "patches of texture like a checker pattern" round the edge of
the view and a map that "loads in pieces". Three rules, each fine on this box:

- a ground picture not here yet was drawn as the Ground Studio's "not made
  yet" **chequer**: a mark meant for the owner's own unmade swatches;
- a download had **15 s from start to last byte**: on a thin line each was cut
  near its end and begun again from nothing (14 cut at 60 KB a second);
- the zone gate was raced against a **flat 15 s**: a way in that was slow but
  still arriving (17.8 s with the page slowed x4) was let go like one that had
  hung, with the last rows of its ground not laid.

A phone never showed it: the owner's own phone reads those pictures from its
cache. "Phones are fine" was a cache, not a screen size.

**The rule.**
- A thing that is merely LATE is not a thing that is MISSING: it gets a quiet
  stand-in (the plan's plain colour), never a debugging mark.
- A time limit on a download counts the silence, not the whole trip
  (`DL_STALL_MS`), so slow is never mistaken for hung.
- A loading screen's cap reads whether its load is still arriving
  (`src/game/zoneGate.js gateCap`), and what it lays, it lays nearest first.
- Prove a load on a thin line and a slowed page before calling it done:
  `BT_QA_SLOW=/world/ground/:150:200` or `H.slowLine(...)`, and
  `BT_QA_CPU_THROTTLE=4`.

**Receipt:** `mp-desksmooth`; the `ground-late` and `zone-gate` suites;
docs/specs/slow-line-ground.md.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 280. "The meter says 60 frames a second, so the motion is smooth" (v2.3.4400)

**The move.** Chase a "gritty" or "not smooth" report as a frame-rate problem:
profile the frame, cut pixels, cut passes, pool textures. Or the reverse: read
60 on the meter and tell the owner it is smooth.

**Why it is wrong.** A frame rate counts frames. Smoothness is what each frame
SHOWS. The owner's iPhone 14 Pro Max on the skateboard read 60 frames a
second, the game's work 3.4 ms of each 16.7, and looked "like it was 30fps or
worse" at full resolution, at a lower one, and with no buildings. The game
moved you by `speed x this frame's measured length`, measured when its own
code began to run. The screen shows every frame for exactly 16.7 ms; the
measured length wobbled between 11 and 24. So you moved a third too far on one
frame and a third too little on the next: sixty uneven steps a second.

**The rule.**
- A step is made from the steady frame, never from one frame's own measured
  length: `src/game/frameClock.js` (the mean of the last ten; a frame past
  the 3-frame cap is a break and is taken as it is). The loop has one writer
  of `S._dtScale` (`frame-clock` §8).
- Before treating "not smooth" as a frame-rate problem, get the meter from
  the device (`?perf=1`): if it reads the screen's own rate with the game's
  work small, the fault is in the motion, not the chip. Then compare with a
  third of the pixels (`&res=2`): if nothing changes, stop looking at the
  chip.
- This box draws a few frames a second and can never show 60. Play the
  device's clock to the game instead (`mp-steadystep`: the page's
  `performance.now` and animation frame replaced by scripted lengths).

**Receipt:** `mp-steadystep`, the `frame-clock` suite, docs/specs/steady-step.md.

## 281. "He is drawn from the shared numbers, so nothing is baked" (v2.3.4400)

**The move.** Put a character on screen in a pose the look palette holds as
colour numbers and call it free: no bake, no new memory, no work on first
sight. The living town was built on exactly that (folkPose.js: "otherwise the
old path would bake a copy of the sheet for his look ... so he stands
instead").

**Why it is wrong.** The numbers can refuse the LOOK as well as the pose.
`getLookBodyFrame` returns nothing for a look with an eye style or a drawing
on the body (patterned trousers, a tattoo), and `getBodyFrame` then bakes a
copy of the whole sheet for that look, on the page, the first time it is
asked for in each pose and each direction, handing back the plain frame
meanwhile. Nothing fails and nothing looks wrong. Four of the twenty-one
townsfolk have such a look: riding through the town froze a frame for 80 to
250 ms about once a second, and the owner's iPhone read "fps ~59" the whole
time.

**The rule.**
- Before drawing a fixed cast live, ask `lookBodyRefused(pose, dir, art,
  eyeStyle)` for every pose its script can show, and bake those behind a
  loading screen (`prewarmFolkBodies`; `awaitBodyBuilds` waits for them).
- "Every pose its script can show" is NOT the script's own list. The first
  cut baked the facings of each townsperson's route and nothing else, and the
  owner's next ride read "a few occasional hiccups", "between frames: body
  jog-east 101.0 ms": a townsperson who stops for you turns to face you, and
  one who has waited (for you, the walkers' cap, a bump) walks STRAIGHT back
  to where his route has him now, across its corners. Count what the code
  that moves him can do (`townsfolkDay.js`: any facing), not what his table
  says (`folkDayPoses`: all eight, standing and walking).
- A job that runs on the page the first time something is seen says its name
  and its time (`debug/madeLog.js noteMade`): the phone's strip (`?perf=1`)
  then names it under "between frames", and `window.__btMade` lists them for
  a test. An average frame time hides a freeze; the count of late frames and
  the worst one's split do not.
- A burst of small reads when a file arrives is a few ms at a time, never
  the whole file in one go (`readPageBottoms`).

**Receipt:** `mp-townride`, the `folk-bakes` suite, docs/specs/living-town.md.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 282. "It is running at 51 frames a second" (v2.3.4400)

**The move.** Read an average frame rate between two of the screen's whole
rates (51 on a 120 screen, 45 on a 60 one) as a rate, and go looking for the
few ms that would lift it.

**Why it is wrong.** A screen shows a frame for a whole number of its
refreshes. "51 a second" on a 120 screen is frames held for two refreshes,
then three, then four (16.7, 25, 33 ms) in a mix: the owner's hot iPhone,
"Still performance issues", read "fps ~51  frame avg 19.6 p95 26.0". The
step is steady (frameClock.js), so each frame moves you the same distance,
and shown for unequal times that is an unequal speed on the glass: 33% out
for one frame in ten (`mp-steadypace`). A steady 40 is smoother than that
uneven 51, and is less work.

**The rule.**
- On a screen faster than about 70 a second the game draws on a whole number
  of refreshes it can keep to (`game/framePacer.js`; `?pace=0` the old way).
  A 60 screen is never paced: its only step down is 30.
- Read the meter's `frames` line (the share at each whole refresh), not its
  `fps`. Read `outside` by its split: BUSY is code to find; WAITING is the
  chip or the phone, and no code hunt will shorten it.
- A line the meter asks ONCE must be asked after its subject exists. "looks
  baked (default)" was asked as the strip first drew, before the palette's
  sheets had loaded, and said so all session on a phone drawing from the
  palette.
- **A refresh the game does not draw in leaves the canvas EMPTY to read.** A
  WebGL canvas keeps its picture only until it is shown. Anything that reads
  it "in an animation frame" (the black-screen watchdog, a screenshot, a
  probe) must ask for one the game drew in (`framePacer.js whenDrawn`), or
  it reads a black screen that is not there: the first cut of the pacer made
  the watchdog rebuild the renderer every few seconds on exactly the phones
  it was meant to help, and only `mp-steadypace` run straight after another
  scenario showed it.
- A new player arriving bakes nothing on the watcher's page when the palette
  draws them (`mp-peerarrive`: Chrome's profiler, the longest stretch outside
  the frame 9 ms apart from the watchdog's screen check). Do not assume a
  freeze beside a new player is their look.

**Receipt:** `frame-pacer` suite, `mp-steadypace`, `mp-peerarrive`,
docs/specs/frame-pacer.md.

Held by: tools/guards/traps-frame.test.mjs (tag 5764).

## 283. "It slows by the blacksmith, so it is the blacksmith" (v2.3.4400)

**The move.** A player reports a slowdown at a place or beside a character
("when I rode by the blacksmith hammering") and you profile that character:
his pose, his hammer, his clothes.

**Why it is wrong.** A townsperson at work costs under a millisecond a frame.
What the place had was a LOAD: the Blacksmith stands on the Flame Fields'
side of the town, where the fire goblin's look starts loading as you come,
and each of its fourteen strips was unpacked on the page in one go as its
file arrived (13 to 39 ms a strip, 300 ms inside a second). The preloading
law's two exceptions (a zone's art behind its overlay; the Wheel's monsters
as you walk) say WHERE a load may happen, not that it is free there.

**The rule.**
- Profile the PLACE, not the suspect: every job that holds the page names
  itself (`debug/madeLog.js noteMade`, `window.__btMade`), so ride there and
  read the names (`mp-stripgentle`).
- A load that happens while the world is in play is done a few ms a frame,
  one thing at a time (`zoneTextures.js stripTurn`); behind a loading screen
  it runs flat out. A job that cannot be split says its name and its time.
- Two versions of one job (all at once, and a piece at a time) share their
  rules in one module with no canvas in it (`trimRules.js`,
  `heldNumbers.js numbersBuilder`), so they cannot drift and node can test
  that the pieces give what the whole gave.
- A check that is red before your change is not yours: run it on the code
  before the change before you chase it (`mp-geartrim`, 15 of 40 on `main`).

**Receipt:** `strip-slices` suite, `mp-stripgentle`, docs/specs/strip-gentle.md.

<!-- v2.3.4433: §284-308 are the lessons the second wave of state-machine
     lanes (#1478-#1500) left under "For TRAPS" in their pull requests, each
     checked against the code on main; the map of what shipped is
     docs/STATE-MACHINES.md. -->

## 284. "The server said no, and nothing changed, so there is nothing to send" (v2.3.4401)

**Tempting:** a refused request changes nothing on the server, so its handler
just `return`s. **Wrong:** the phone already drew the action as done (a quest
claimed with its gold, a weapon in the hand, a harvest's XP), and protocol v2
sends only what CHANGED: nothing changed, so nothing went, and the phone kept
its guess until the next login. Found three times in one wave: six quest
refusals (v2.3.4401), the weapon level refusal (v2.3.4386), the harvest's
anti-bot cap (v2.3.4421, whose comment already promised the snap-back).
**The rule.** A refusal of something the phone predicts re-sends the true
fields through `_resendPlayerState` (it reaches v1 and v2 alike): quests'
`_questSilentEcho` / `_questRefusedEcho`, `gear.js`'s weapon fields,
`gathering.js`'s `lifeSkills`. A refusal saves nothing (cost-guard §14).
**Receipt:** `quest-echo.test`, `gear-resend.test`, `silent-refusals.test`;
switches `disable_quest_echo`, `gearresend`.

## 285. "The worker sends the reason, so the player sees it" (v2.3.4404)

**Tempting:** `friend_error` is privileged and the phone has a case for it, so
a refused friend request is explained. **Wrong:** the case stored the reason
(`friendsSrv.setError`) and nothing ever called `takeError()`: for two years
every refusal was silent while the card said "Friend request sent!".
**The rule.** A `*_error` the worker sends has a reader that SHOWS it. A new
friend refusal reason gets its sentence in `src/game/friendErrors.js`
(`friend-errors.test` §1 fails otherwise). And the worker's friend lists are
maps keyed by player id, not arrays: "listed twice" cannot happen, so do not
add an `includes` check to `_friendAcceptCore`. **Receipt:** `friend-errors.test`.

Held by: tools/guards/traps-wire.test.mjs (tag 5762).

## 286. "Same name and same strength, so the same armour piece" (v2.3.4386)

**Tempting:** after a reconnect the phone matches its armour to the server's
by name and strength (`wsClient.js` `_armorSame`). **Wrong:** every grade of a
forged piece shares both. A swap made while the line was down left the phone
with two Normal torsos and no Rare one (the server still had it).
**The rule.** When both copies carry a `gid`, compare the `gid`; name and
strength only for older pieces without one. **Receipt:** `gear-resend.test`.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 287. "The send returned, so the message went" (v2.3.4402)

**Tempting:** call `S.channel.send(...)`, then mark the thing done (the
"Muted" card, a signature, a quest tap). **Wrong:** the channel dropped the
message without a word when the socket was not open, and the rejoin's
`chat_mute_list` then replaced the phone's list: a mute tapped in a Wi-Fi blip
was lost and the muted player's chat came back. **The rule.** Since v2.3.4402
the channel returns `false` when it drops a message. A caller that marks
something sent checks `=== true` and keeps what was dropped to send on the
rejoin (`chatMute.js` `_kept` is the pattern). Since v2.3.4641 the quest taps
are kept the same way (`questKept.js`, sent on the rejoin's `state_sync`) and
`stats_update` keeps its dedupe signature only when the message went. Note the
channel answers `false` ONLY when it drops: some of its paths answer nothing
(`undefined`) when they send, so a caller tests `!== false`, not `=== true`.
**Receipt:** `mute-kept.test`, `quest-kept.test`.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 288. "No answer from the store is a no" (v2.3.4412)

**Tempting:** a listing request that times out or fails unlocks the card with
"could not take it", so the player can try again. **Wrong:** the store may
have taken it already; a second tap lists a second copy (the v2.3.2507 double
listing), and a late answer landed on whichever card was open by then.
**The rule.** `postWithin` (`src/game/storeAnswer.js`) answers
`{ ok:false, unsure:true }` on a time-out (15 s) or a failed fetch, and a
listing card stays LOCKED on `unsure` ("look under Yours, My Listings"). A late
answer checks `cardAnswer(...).mine` before touching a card.
**Receipt:** `store-answer.test`.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 289. "The sweep is bounded: it stops after 20 listings" (v2.3.4412)

**Tempting:** bound a sweep by the records it LOOKS at. **Wrong:** the
Auction House's offer pass counted every listing it walked, so on a shelf of
more than 20 an offer on listing 21 was never reached and its gold stayed
held for the listing's week instead of 48 hours. **The rule.** Bound the
records you ACT on (writes, refunds); walk the in-memory index freely
(`store.js` `_stSweep`, `storeoffer.js` `_soHasDue`). A quiet shelf still
writes nothing. **Receipt:** `store-offer-sweep.test`; switch
`disable_offer_sweep_all`.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 290. "Write the death pile's row where the pile is laid" (v2.3.4384)

**Tempting:** a death pile now has a storage row (`death_pile:<lootId>`,
`deathpile.js`), so write it in `_spawnDeathPile`, and delete it wherever is
handy. **Wrong:** `itemdrop.js` piles share that shape, and #1478's test pins
that laying a pile writes nothing; and the row is only safe when it moves in
the SAME synchronous run of writes as the save it pairs with: an await between
them loses the bag at the death or doubles it at the pickup.
**The rule.** The row's put goes with the death's `_saveRpg`, its delete with
the taker's. Anything that removes a death pile from `this.loot` calls
`_deathPileGone(pile)` (today the pickup, `_tickLoot`, `_dungeonCleanup`), or
the pile comes back at the next start. **Receipt:** `death-pile-saved.test`
§7 (every crash point), cost-guard §13; switch `deathpilesave`.

Held by: tools/guards/traps-money.test.mjs (tag 5760).

## 291. "A pile's windows are worker times, compare them with the clock" (v2.3.4383)

**Tempting:** read a death pile's `ownerOnlyUntil` and `expiry` against the
phone's `Date.now()`. **Wrong:** in the seconds before the first ping a phone
whose clock was 2 minutes fast dropped its own bag from the screen for good.
**The rule.** A death pile's windows arrive as time left (`openLeft`, `left`),
like a dropped item's. `_buildServerPile` converts them once; a pile marked
`_leftWire` is not moved by `rebasePiles` (only its `ts`).
**Receipt:** `pile-left.test`; switch `pileleft`.

## 292. "A bow hit marked no knockback is a leftover arrow" (v2.3.4385)

**Tempting:** a volley's stuck arrows chip a monster after the player starts
harvesting, so let any `noKb` bow chip keep the harvest. **Wrong:** the phone
sets `noKb`; trusting it alone is "harvest while attacking".
**The rule.** `_volleyChipKeeps` (gathering.js) keeps the harvest only for a
bow chip (ranged, not special, noKb, no part) inside a bow special the SERVER
charged (`ps._pveSpec`) that opened no later than the harvest's `startedAt`.
Keep both halves: drop the start-time comparison and a volley fired
mid-harvest keeps the shield on while attacking. A missed volley's arrows in
the ground still end a harvest (they carry no `noKb`). **Receipt:**
`volley-chip.test`; switch `volleychip`.

## 293. "Add it to the swing" (v2.3.4387)

**Tempting:** put a new swing rule (a relay flag, a sound, a refusal) in the
swing code you found. **Wrong:** a swing has two starts: the tapped press
(`playerActions.swingAttack`) and the held loop (`monsterCombat`). A tapped
swing never told the other players (`player_swing`), and the held loop kept
swinging while staggered. **The rule.** Anything a swing must do goes in both
starts. **Receipt:** `swing-shown.test`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 294. "`now` is set in the loop, so the block can read it" (v2.3.4388)

**Tempting:** use the game loop's `now` in a block of the loop. **Wrong:**
`var now = performance.now()` sits ~800 lines BELOW the pet block; a `var`
read above where it is set is `undefined`, not last frame's value. Every pet
fetch timer was dead and two pet personalities were "not a number" and never
drawn. The trail just above has the same fault (left for later).
**The rule.** Before reading a loop-wide name, find where it is SET; a block
that runs earlier gets its own clock (`_petNow`). **Receipt:** `pet-clock.test`.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 295. "The respawn reset list is complete" (v2.3.4403)

**Tempting:** a monster's next life is clean because respawn resets its
fields. **Wrong:** the list is kept by hand. A ball in the air hit you 19 s
later, a knock-back slid into the next life, a corpse landed its lunge, and a
kill's lifesteal record healed you off the next life. On the phone a swell
that missed its end event drew a slime 3.5 times its size, unhittable.
**The rule.** A new per-life field on a monster (`m._*`) is added to the
respawn reset in the same change, with a respawn check (`monster-life.test`,
`burrow.test` §8). On the phone, a moment that must END gets its own clock,
not just the event that ends it (`isIntangible` reads `_burstUntil`).
**Receipt:** `monster-life.test`, `slime-boss.test` §8.

## 296. "The phone can tell a blocked blow from the angle" (v2.3.4405)

**Tempting:** when a `monster_attack` lands with the shield up and facing it,
the phone draws a block. **Wrong:** in a server zone the server already
decided; the phone hid real hits (no number, no flash, while the health bar
dropped). And `player_shield` for a player in another zone was thrown away,
so their shield was drawn wrong when you met. **The rule.** In a server zone
the worker's `blocked` flag is the only block (`shieldCopies.js`
`localBlockApplies`): no arc test there. `player_shield` is room-wide on
purpose (§176): gate only its SOUND on `_peerInZone`. **Receipt:**
`shield-guard.test`; switch `monsterguardbreak`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 297. "Close with the code that is nearest" (v2.3.4413)

**Tempting:** reuse an existing close code for a new reason. **Wrong:** the
phone picks its screen from the code alone (`wsClient.js` `onclose`). A
failed join closed with the linger's 4010 (v2.3.2438), so players saw "Your
bro is still in that fight" on a loop. **The rule.** A new reason gets a code
no file uses, listed in `docs/specs/one-socket.md`'s table (a failed join is
4013). An old phone reads an unknown code as an ordinary drop.
**Receipt:** `session-exits.test` §1.

Held by: tools/guards/traps-wire.test.mjs (tag 5762); every code has
its row in one-socket.md since tag 6042, and the guard's list of codes
with none is empty.

## 298. "The player is offline, so the admin may write their record" (v2.3.4413)

**Tempting:** a restore checks that the player has no socket. **Wrong:** a
body left in a fight (`linger.js`) has no socket but stays up to 20 s and
saves when it goes, over the backup just restored. **The rule.** An admin
write over a player's record waits for the player to be out of the ROOM:
check `playerState[pid]`, not only `_wsBySessionId`. **Receipt:**
`session-exits.test`; docs/OPERATIONS.md.

Held by: tools/guards/traps-saves.test.mjs (tag 5761).

## 299. "Its cleanup runs when it closes" (v2.3.4411)

**Tempting:** release the microphone in the chat box's unmount cleanup.
**Wrong:** ChatBubble is always mounted and returns null while shut, so the
cleanup ran only when the game unmounted: the phone kept listening (iOS's
recording dot) and the words went into the next message. **The rule.** A
component that only hides itself releases what is live (a microphone, a
timer, a stream) in the effect that watches `open` going false
(`src/game/dictation.js`). **Receipt:** `phone-slips.test`.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 300. "The draw knows how to draw it, so it is drawn" (v2.3.4411)

**Tempting:** add a status to the draw code. **Wrong:** a filter in front of
the draw asked its own list whether there was anything to draw, and freeze
and wobble were not on it: nobody saw another player frozen.
**The rule.** A filter before a draw reads the same list as the draw's own
guard: one shared function (`elemFxLive`, `elemHits.js`).
**Receipt:** `phone-slips.test`.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 301. "Nobody near uses the shared sheet, so free it" (v2.3.4416)

**Tempting:** a cache frees a shared picture set when no other look using it
is near on this tick. **Wrong:** the mire wisp and the bog lurker share a
set; walking away from the wisps freed it under a bog lurker that was ready
and just outside the radius (a stand-in body, or a dead picture that can
throw the whole frame away). **The rule.** Sharing is decided by who HOLDS
(loading or ready), not who is near (`artHolds.js` `heldBySibling`).
**Receipt:** `art-holds.test`.

## 302. "It failed, it is marked failed, it will be asked again" (v2.3.4416)

**Tempting:** a streamed load that fails is marked and left. **Wrong:** a page
of building pictures that failed once was never asked for again while you
stood near it: the buildings stayed invisible and walk-through for the visit.
§257 is a load that never answers; this is a failure that never retries.
**The rule.** A failed record has a clock and is dropped so the next round
asks again (`pageDropDue`, 5 s; the ground's pieces already did this).
**Receipt:** `art-holds.test`.

## 303. "Catch each one so allSettled cannot fail" (v2.3.4415)

**Tempting:** wrap each loading promise in `.catch(() => {})` before
`Promise.allSettled`. **Wrong:** `allSettled` never rejects anyway; the catch
only turned every failure into "fulfilled", so the loading report (§12's
check) could never show a miss. **The rule.** Settle the promises as they
are (`preloadReport.js` `settleGroups`). **Receipt:** `renderer-life.test`.

Held by: tools/guards/traps-frame.test.mjs (tag 5764).

## 304. "Set `S.currentZone` and clear what you left" (v2.3.4414)

**Tempting:** a new way of changing place writes `S.currentZone =` and its own
wipe. **Wrong:** the copies drift: four ways skipped the shared list and a
campfire's invisible "Cook" spot followed you to the farm for 45 s (v2.3.1748
again). And a dungeon's loading finished after a death and took down the
screen the respawn's trip was using. **The rule.** Change place with
`changeZone(S, to)` (`zoneTransitions.js`), which runs `clearZoneLocalFx`.
Only the owner who put up the shared loading screen (`_zoneLoadEl`) takes it
down, and only if no other holder (`_wheelTripVeil`, `_zoneLoading`,
`_townArtHold`, `_farmArtHold`) has it. Since v2.3.4651 `changeZone` is the
only writer of `S.currentZone`: the nine ways that still flipped it by hand
(four on the live world, five on the retired old map) go through it.
**Receipt:** `zone-leftovers.test` (§6 fails a new writer).

## 305. "It was written long ago and never worked: make it work" (v2.3.4414)

**Tempting:** a fix finds a dormant effect, sound or screen that never showed
because of a bug (the colour fade between places read `S._zoneWipe.ts` while
`_zoneWipe` is a number), and mends it on the way. **Wrong:** that turns on
something nobody has seen, on every phone, inside a fix. **The rule.** A fix
never turns on something nobody has seen: it becomes the owner's question.
`_zoneWipe` is a number and the renderer still reads `.ts`, so it draws
nothing, on purpose: the owner kept the fade off (2026-11-10). The same went
for showing the guard break and the phone's own Remains piles (owner's list
§10). **Receipt:** `zone-leftovers.test`; CLAUDE.md §3.

## 306. "The sound engine is rebuilt, so every sound is back" (v2.3.4422)

**Tempting:** after an iPhone app switch `_rebuildContext` makes a fresh audio
context and reloads the main list, and that is all. **Wrong:** the slime hum
kept its own nodes on the closed context and thought it was still playing;
the ground footsteps, loaded outside the manifest, were gone until you left
the world. **The rule.** A sound with its own Web Audio nodes outside
`BT_AUDIO` remembers the context it made them in and rebuilds them (one copy,
the old decoded copy let go) when `BT_AUDIO.ctx` is not that context, as the
water, beds and ride sounds already did. Anything loaded into `_samples`
outside the manifest is asked for again in `_rebuildContext` while it is
wanted. **Receipt:** `audio-rebuild.test`.

Held by: tools/guards/traps-page-rules.test.mjs (tag 5943).

## 307. "A `dungeon:` id is valid by its shape" (v2.3.4423)

**Tempting:** take any move into a zone shaped `dungeon:...`. **Wrong:** a
made-up id bought the zone entry's half second of no damage on every round
trip (never hurt, by monsters or players) and left two empty lists in memory
each time. **The rule.** A CHANGE into a `dungeon:` zone is taken only while
that run is open (`dungeon.js` `_dungeonIdDead`). Do not widen it back to the
shape to "unfreeze" someone: a phone already in a closed run names no change,
so it is never refused. Do not narrow it to the run's owner: runs are shared
("Membership = zone presence"). **Receipt:** `dungeon-live.test`; switch
`dungeonlive`.

## 308. "The server refused the bet, so drop the round's bet" (v2.3.4421)

**Tempting:** on `arena_stake_error`, take the round's bet off the screen.
**Wrong:** an `already-staked` refusal would erase a real bet whose gold is
held in escrow. **The rule.** Drop only a still-waiting bet
(`_serverStake && !_placed`), matched by `targetId`, and nothing on
`already-staked` (`src/game/arenaStakes.js`). **Receipt:**
`silent-refusals.test` §2.

Held by: tools/guards/traps-money.test.mjs (tag 5760).

## 309. "A second login is a takeover: build the character afresh where the new phone says" (v2.3.4432)

**Tempting:** a join for a character whose old socket is still open replaces
that socket and rebuilds the player where the new phone asks to start, as
every takeover always did. **Wrong:** a fresh launch always asks for town, so
a loser in No man's land opened a second tab (or relaunched before the server
saw the close) and stood in BroTown with the whole bag; the winner got
nothing. Closing the app was already a leave (the body stays 20 s); the
takeover skipped that rule. **The rule.** A second login whose old socket
passes `_lingerWouldStay` (`linger.js`: within 10 s of a hit between players,
in the world, not in a duel) runs the real `webSocketClose` first, so the
body lingers, and the join is judged by `_lingerOnJoin`: from within
`RESUME_PX` (300 px) it resumes, otherwise `linger_wait` / 4010. One test
decides whether a body stays: never write a second copy of it. A test whose
rejoin comes right after a player hit now waits: end the fight first
(`_pvpHealClocks.delete(id)`, as `nomansland.test`'s helper does), never
"fix" the wait. Outside a fight a takeover still skips the close's other
duties on purpose (TRAPS §162), so a reconnect does not cancel a trade.
**Receipt:** `takeover-linger.test`; switch `takeoverlinger`.

## 310. "The body is taken over, so rebuild it from the save like any join" (v2.3.4455)

**Tempting:** when a relaunch takes over a body mid-fight, run the join's
usual rebuild and placing, then tell the phone where it is. **Wrong:** the
rebuild reads the saved record over the live one (health, bag and fight clock
go back in time), `_placeOnJoin` moves it, and the phone's first step from
the loading screen into town is taken, so the body walks out of the fight.
**The rule.** A join with `tb: 1` (the phone says it can be placed, and
`caps.bodyTake` is on) taking over a session that passes `_lingerWouldStay`,
or a living lingering body (`_bodyTakeLingering`), KEEPS the player state
object: the rebuild block is skipped (`if (!_body)` in `join.js`), nothing
is placed or saved over it, and `body_place {z, x, y, d}` follows
`state_sync`. Until the phone's first move within `RESUME_PX` of the body,
`_handleMove` drops its moves (`ps._bodyWait`, one field, set and cleared in
`bodytake.js` only); after 60 s, or a landing elsewhere, it falls back to the
linger and its wait screen. The phone lands through the dungeon-mouth door,
never by writing its own position. Never "restore" the rebuild for this
join. A scenario that needs the wait screen sets `bodytake: false`
(`mp-linger` does). **Receipt:** `body-take.test`, `body-place.test`,
`mp-bodytake`; switch `bodytake`.

## 311. "It is only half a second of safety on entering a place" (v2.3.4454)

**Tempting:** give every entry into a place with monsters its half second of
no damage (`ZONE_ENTRY_GRACE_MS`); v2.3.4423 already stopped made-up dungeon
names (§307). **Wrong:** a modified phone hopped between two REAL places it
may stand in, a few times a second, and every entry bought a fresh half
second: it was never hurt, by monsters or by the other player in No man's
land. **The rule.** A grace is a shield if it can be asked for again.
Anything that gives "no damage for a moment" on an event the phone starts (a
change of place, a respawn, a join) is given at most so often and never
mid-fight. The entry grace (`movement.js` `_entryGraceGive`) is not given
within 10 s of a hit between players (the linger's own `_lingerFightRecent`,
no second copy) nor within `ENTRY_GRACE_GAP_MS` (10 s) of the last one given.
The record is memory only (`ps._entryGraceAt`). A test that enters places
back to back and expects a grace each time clears `ps._entryGraceAt` first
(`dungeon-live.test` 5b does). It protects the other player, so it never
asks `_testMode`. **Receipt:** `fight-dodges.test`; switch `entrygrace`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 312. "The phone shows Claim only after a clear, so the quest is checked" (v2.3.4441)

**Tempting:** a quest whose button the phone hides until it is done needs no
check on the server. **Wrong:** the Mayor's "Dungeon Delver" (`mayor_3`, 300
gold) was paid to any hand-in message for months: a modified phone, or a
message typed by hand, was paid without a dungeon. Its proof
(`lifeSkills.dungeonClears`) had moved to the server in v2.3.3540 and nobody
wired the check. **The rule.** A quest in `QUEST_REWARDS` without an
`objective` is paid on the phone's word. Before adding one, find a server
record that proves it and give it an objective read by
`_questObjectiveMet` (`quests.js`). Do not "simplify" `mayor_3`'s
`dungeon_clear` away; its off-ramp is the flag `disable_mayor3_check` (set to
turn the check OFF). Test mode skips only the quest ORDER, never a goal.
The one quest still paid on the word is the retired `mayor_1` on old saves
(50 gold, once; left alone by decision). **Receipt:** `mayor-dungeon.test`.

## 313. "A refused duel accept: tell both players" (v2.3.4442)

**Tempting:** answer every refused `duel_accept` with `duel_decline` to both
names, as the other refusals do (`declineBoth`). **Wrong** one way, and
silence wrong the other: the silent drops left the accepter's card on
"DUEL!" for 8 s; but when there is no live challenge, nothing proves the
named player ever challenged, so telling them lets one tampered phone send
"Duel declined" popups to anyone it names. **The rule.** A refused accept is
always answered. One side already in a duel: a real challenge exists, both
are told (`declineBoth`), the running duel untouched. No live challenge
(expired after 2 minutes, or never real): only the accepter is told. This is
§284's rule ("answer the refusal") with a forged name in mind: an answer
goes only to a player the server knows took part. **Receipt:**
`duel-drops.test`.

## 314. "The sell card's one-tap lock stops a double listing" (v2.3.4442)

**Tempting:** the Auction House sell card's `sellInFlight` lock is enough.
**Wrong:** it is reset every time the card opens, so tap "Put it up", close
the card, reopen it before the answer, and a second tap listed the same stack
twice. **The rule.** A listing's in-flight lock belongs to the ITEM, not the
card that sent it: `src/game/storeAnswer.js` `claimSell(key)` /
`releaseSell(key)`, held until the store's answer (yes, no or "not sure", the
last at the 15 s limit at the latest) with a time limit as a safety net. A
second tap of the same item in that window sends nothing and shows the "not
sure, look in My Listings" words (§288: no answer is not a no). The key is
the exact item (a gear piece by its `gid`), so another stack or a twin piece
elsewhere is never held. **Receipt:** `store-answer.test` §7.

## 315. "A load kept until it answers" (v2.3.4452)

**Tempting:** a loader that keeps its promise, or a `'loading'` marker, until
the download answers, and resets only on a failure. **Wrong:** a request that
never answers (patchy Wi-Fi, a site update mid-play) holds the slot for the
whole visit: the cape, a weapon, the shield, the badges over heads, the
armour mid-swing, the hat's hair clip, the head-piece tables, a picture the
memory saver let go. And a memo reset only on failure waits for the next
loading screen: a player who never rejoins never gets the picture back
(§302 is the failure half; this is the stall). **The rule.** Wrap the
download in `retryLooks.timeLimit` (a stall counts as a failure), or use
`loadSetLater` with `start()` for the loading screen's wait and `ensure()`
where it is drawn; ask again only while it is drawn (5, 10, 20, 40 s, then a
minute, ten rounds); keep a late answer only while the slot is empty and free
a second copy. Two cautions on an older loader: do not cap a recovery it
already had (the head-piece tables keep their endless 20 s rounds), and do
not hide a failure its preload report could already see (reject after the
settle, as the Bro badge does). Each loader has its `?...retry=0` off-ramp;
`?retrylooks=0` turns them all off. **Receipt:** `loader-retries.test`.

## 316. "Put the new cap first on the caps line" (v2.3.4455)

**Tempting:** add a new cap at the front of the one long `caps: { ... }`
line in `join.js`'s `state_sync`, and at the front of `CAP_GATES`
(`src/ui/panels/DevPanel.jsx`): it is the easiest place to find. **Wrong:**
two pull requests each did that on the same day (#1507's `risechest` and
#1509's `bodyTake`), so both changed the same first line in both files and
conflicted on merge twice, and each merge had to be hand-joined
(`b5356c74`, "Both caps kept"). Parallel sessions all add caps. **The rule.**
A new cap goes on its OWN new line in both places, with its version comment,
so two new caps never touch the same line. Do not reflow the old long line
while you are there (that conflicts with everyone). **Receipt:** precheck
`cap-registry` holds that the two lists agree; the line rule is review's.

Held by: tools/guards/traps-wire.test.mjs (tag 5762).

## 317. "The art is 256 colours and the game holds it as numbers, so loading it is cheap" (v2.3.4470)

**The move.** A picture is a 256-colour file on disk and one byte a pixel in
memory (colour numbers), so you take the way between them for granted: load
it like any picture and let the game turn it into numbers.

**Why it is wrong.** The owner, told the fire goblin's look held his page as
it loaded: "I thought fire goblin strips were converted into 256 color art
like everything should be." They were. But a browser that loads a 256-colour
file as a picture unpacks it to full colour; the page then cropped and packed
that on a canvas and read every pixel back to find the numbers the file had
held all along: 13 to 39 ms a strip of the page's own time, fourteen strips a
look. Both ends were right and the middle threw the saving away. And
"everything" was not everything: eight of the snowman's strips were still
full-colour files of 24,000 to 42,000 colours, which nothing checked.

**The rule** (the owner: "make sure that's a system going forward"):
- A picture's FORM is three things, each checked: its file (256 colours),
  its way in (read as numbers, off the page's thread), and how it is held
  (numbers). `server/test/strip-door.test.mjs` holds all three for the
  monsters: every picture under `public/sprites/monsters` is a palette PNG
  (a list of two effects' pictures that can only shrink); strips of frames
  come in through one door (`zoneTextures.js loadTrackedStrip` ->
  `stripRead.js` -> `png8Worker.js` -> `stripPack.js`); and the page's own
  packers have a closed list of callers, so a new job on the page's thread
  cannot arrive unnoticed.
- New monster art: `node tools/art/strip256.mjs --shared <dir> <dir>
  <names...>` (one list of 256 colours for all of a monster's strips: its
  bundle then takes one row of colours), bump the module's
  `SPRITE_VERSION`, and the suite tells you if a file was missed.
- A partly see-through pixel read from the file keeps the file's own colour;
  a canvas gave back that colour rounded through its store. Drawn they are
  the same (the atlas keeps colours premultiplied): compare them AS DRAWN,
  never the stored bytes (`window.__btStripCompare`).
- The page's way is still there for what the reader cannot read, a few ms a
  frame (§283), and says its name to the meter when it runs: "between
  frames: strip ..." on a phone means a picture missed the door.

**Receipt:** `strip-door` suite, `mp-stripgentle`, docs/specs/strip-gentle.md.

## 318. "Each hitch has its fix, so the game is smooth" (v2.3.4470)

Four reports in a row from the owner's iPhone were one kind of fault found one
at a time: the townsfolk's bakes, the Blacksmith's fire goblin, a page of
objects, another player riding up. Each was fixed, and each fix was right;
none of them said anything about the hitch nobody had met yet. The owner:
"I keep catching performance issues piecemeal and I want to make sure the
optimizations are everywhere in the game."

Reading the code for "slow things" does not find them. The whole-game sweep's
longest hold was not a bake at all: the black-screen check, collecting a
32 x 18 picture in an animation frame of its own, waited for the whole frame
the game had just sent to the graphics chip (206 ms on the QA box, eighteen
times a tour). The most frequent was a timer nobody thinks of as work: the
band redrawing itself whole five times a second.

**The rule:**
- **Measure the page's one thread, by name, over the whole game.**
  `mp-heldsweep` plays a tour (the town, every land's edge, a fight, every
  window, a townsperson, an armoured second player, your own armour) with a
  profiler on the phone and ranks every job that held the page
  (docs/specs/held-sweep.md). Run it after a change to anything that bakes,
  loads, or redraws on a timer.
- **The lines:** 12 ms for one job outside the frame, 16 ms of the game's own
  code inside one (`tools/qa/mp/held-budget.mjs`). What is over them today is
  LISTED there with its own line, why, and what fixes it. Never raise a line
  silently; a fixed family comes off the list.
- **Work on pixels does not belong on the page.** In order of preference: do
  it to the PALETTE (a recolour of 256-colour art is 255 multiplications:
  `retintPalette.js`, the look palette's rows); do it OFFLINE once for every
  look when the result does not depend on the look (the bodies under greaves:
  `lookSets/standinlegs.js`); do it on a WORKER from the file's own numbers
  (`stripRead.js`, `artBottoms.js`). A canvas on the page, read back, is the
  last resort and goes a few ms at a time (§283).
- **A read that waits for the graphics chip goes at the TOP of a frame**
  (`framePacer.js beforeDraw`), never after the frame's drawing was sent.
- **A redraw on a timer is a transition** (`startTransition`): React draws it
  in pieces and lets a frame in. A whole window redrawn in one piece five
  times a second is a hitch five times a second.
- **Do not measure the page inside a frame** (`getBoundingClientRect`,
  `clientWidth`): the browser lays the whole page out there and then.
  Remember the answer and measure again when something can have changed
  (`ui/mayorScreen.js`). The play column's own size (`playVw`) is still
  measured live: too many things move it to cache it safely (the debt list).

**Receipt:** `held-sweep` suite, `mp-heldsweep`, `mp-pagebases`,
`mp-standinlegs`, docs/specs/held-sweep.md.

## 319. "Put the new stat on the Stats page" (v2.3.4545)

**Tempting:** `BottomDashboard`'s table has `stats: { title: 'Stats', Component:
StatsPanel }`, with Vitals, Attributes and a Record list: the obvious home for
a new number about a character. **Wrong:** nothing opens it. No rail button,
no More tile and no bus call asks for `'stats'` (grep finds only the table's
own row); it is a page from before the Character sheet. Accuracy was first
built there and would have shipped where no player could see it; it was the
phone scenario, which has to OPEN the page it checks, that found out. **The
rule.** A character's record is on **Journey** (More, Journey:
`JourneyPanel.jsx`), its sheet on the Bro page. Before adding to a screen,
find how a player reaches it (a `data-` hook a scenario can tap), and make the
scenario go there the way a player does. A page nobody can open is the
owner's to revive or delete, not a place to build (CLAUDE.md: a dormant
system). **Receipt:** `mp-ownerwatch` opens Journey through the band.

## 320. "The click test went red right after five merges, so one of them broke it" (v2.3.4498)

**Tempting:** `mp-deskclick`'s "a real click on Ace talks to him" went red
just after #1457 to #1461 merged, so bisect them. **Wrong:** the game was
fine. Ace walks a loop round his home spot on a timer from the real clock
(`townsfolkDay.js`, v2.3.4058: four stops, up to about 150 px apart). The
test read where he stood, walked the player over (about 12 s on the test
box), then clicked where he USED to be, past the 44 px click radius, and the
game rightly took it as a swing. Red or green went by the time of day, on any
commit, so a bisect lied (the commit from before the five went red too).
**The rule.** A phone test that reads a townsperson's position and then walks
or waits before clicking is racing his day's walk. Let him stand
(`_folkDay.walking` false), read his position again, and click at once. A
red phone test is a question about the TEST first (§177). Fixed in #1517,
step 5. **Receipt:** `mp-deskclick` (green twice, 15 of 15).

## 321. "Pay first, then write the record: the stamp makes the retry safe" (v2.3.4500)

**Tempting:** an Auction House refund wrote the listing (offer removed) first
and paid the buyer second, so a restart between them lost the gold: flip the
order. **Wrong:** paying first leaves a record that still names gold which
has already gone home, and anyone who settles off the record (the seller's
Yes) pays it out again; the stamp protects only a retry of the SAME opId.
That is exactly how the raised offer minted gold (V8a S6-6; R1 W1.4).
**The rule.** The record's new phase and the payment go out in ONE
synchronous run of writes: `_creditWith` (`inbox.js`),
`_escrowDebitGoldTogether`, `_creditLiveTogether`. Choosing the order of two
writes is never the fix. Test it on `inbox.test` §8c's batch storage,
restarting before every batch. #1521 also lists a stack, takes a raise and
marks a buy-now `sale.paid` this way. Off-ramp: the flag `ahonewrite: false`
(the old order, holes included). **Receipt:** `store-onewrite.test`.

Held by: tools/guards/traps-money.test.mjs (tag 5760).

## 322. "A leftover with a stamp is done: delete it" (v2.3.4505)

**Tempting:** after a restart, a General Store order with a "paid" stamp on
file was finished, so delete it. **Wrong** for a sale paid in several legs
(the weapon to the buyer, the gold to the seller, the change back): a stamp
says ONE leg landed, and deleting on any stamp drops every leg after it. If
nothing named the taker's escrow before the first payment, it is gone. And a
leftover found 49 hours later had its stamps pruned, was put back on sale
with its weapon already delivered: one weapon became two. **The rule.**
- write what is owed (every leg, to whom, how much: the order's `settle`
  note, `v: 1`) in the same synchronous run as the escrow that pays for it;
- finish a leftover by paying each leg that has no stamp, never by deleting
  it (`_mktSettleHeal`, from the shop's rebuild, the wake scan, a cancel and
  the sweep);
- the heal runs BEFORE anything can prune the stamps it reads: the prune
  waits on `_mktSettleWait()` (the oplog is not the record, §146).

A note with a newer shape number is left alone. Fixed in #1522; off-ramp
`mktsettle: false`. **Receipt:** `market-settle.test`.

## 323. "The fight lock lists the roads out of the bag" (v2.3.4510)

**Tempting:** a new handler that spends gold or bag goods (or a new equip or
zone road) is added with its own refusals, and nobody adds it to the fight
lock. **Wrong:** that is how six guarded roads became thirteen open ones.
The forge, the jackpot, the gambles, duel and arena stakes, Auction House
offers and a dungeon mouth each let a losing fighter in No man's land keep
goods from the killer; a duel kill even skipped the No man's land loss
altogether, so a 0-gold duel with a friend ended a losing fight with the bag
kept. **The rule.** Every router case and relayed type is in
`server/src/fightlock.js`: a row in `FIGHT_LOCK` (its gate and refusal), or
in `FIGHT_OPEN` with its reason. `fight-lock.test` §1 fails one that is in
neither. A row answers with its handler's OWN refusal, never a new message.
"Rearranges the bag" stays open; "turns it into something the loss does not
take" never does. The lock protects the killer, so it never asks
`_testMode`. Not yet locked, and why: armour, legs and the amulet put on
mid-fight (the worker learns the armour stash only at join; the fix is
keeping it on the worker), `character_reset` (spite: the killer gets
nothing), a red skull killed by a monster. Fixed in #1523; off-ramps
`fightlocktable`, `fightlockdoor`, `fightlockequip` (and the old `fightlock`,
which opens everything). **Receipt:** `fight-lock.test`.

## 324. "A cap on its own line is invisible to the caps audit" (v2.3.4520)

**Tempting:** §316 puts a new cap on its own line of `join.js`'s `caps`
literal; `caps-audit.test` goes red saying the cap is not advertised, so put
it back on the long first line. **Wrong:** the audit read only the
`caps: {` line, so following §316 turned it red. **The rule.** The audit
now reads the literal's own lines up to its closing `},` (v2.3.4520, #1525).
A new cap stays on its own line; if the audit misses one, fix the reader,
never the line. **Receipt:** `caps-audit.test`.

## 325. "Let the sword swing as often as the player taps" (v2.3.4520)

**Tempting:** to let a sword swing faster (the free-swing trial), take away
the phone's early-swipe refusal and start a swing on every tap. **Wrong:**
the blade lands 120 ms into its swing (`MELEE_CONTACT_MS`); a swing restarted
sooner clears its hit flags and restarts its timer (`clearSwingHitFlags`,
`swingTimer`), so it never reaches its hit test and does nothing. **The
rule.** Anything that lets a sword swing faster keeps the gap above contact
plus a frame: the trial's phone swings no sooner than `FREE_GAP_MS` (150 ms);
the worker counts one swing every 100 ms (`MIN_SWING_GAP_MS`); the 50 ms
between is the network's wobble. **Receipt:** `free-swing.test`,
`manual-combat.test` §13, `mp-freeswing`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 326. "Scale the hit by its share and it is fair" (v2.3.4520)

**Tempting:** a light swing (the free-swing trial, `?manual=3`) deals its
share of a full one: multiply the damage by the share where it is rolled.
**Wrong** two ways. Taken before a floor of 1 (the roll's own, the cuts in
`_applyDamage`, the shock spark's own `Math.max(1, ...)`), mashing farms the
floors: a 1-damage sword swung every 100 ms dealt a point a swing. Taken
before a gate that can drop the hit (the 250 ms lane between players, the
210 ms one on monsters), a dropped hit still costs the player share.
**The rule.** A prorated hit takes its share AFTER every floor and AFTER every
gate that can drop it; the fraction left is carried per player (`ps._fs.c`,
the blocker's stamina `ps._fs.sc`), never rounded up. Extras that would
multiply with mashing (the shove, the gem's status, collision mana, the
spark) come only with a full swing (`FULL_SWING_SHARE` 0.8). Off-ramps
`freeswing: false`, `freeswingbonus: false`. **Receipt:**
`free-swing.test` (the damage a second equal at every swipe rate).

## 327. "A page out of step with the Wheel is only standing somewhere else" (v2.3.4575)

**Tempting:** a page that joins the live room without the room's Wheel size
in its `ws` (no 5) is treated as "elsewhere": sheltered from monsters and at
No man's land level 0. That was enough. **Wrong:** only the defending side
asked. Its own swings, bursts, burns and arrow blasts still hurt monsters, so
a modified page left one number out of its join and became untouchable while
it kept killing (sweep V1, S3-19). **The rule.** In the Wheel's zone an
out-of-step page is a SPECTATOR: sheltered AND harmless (`_wheelSpectator`,
`wheeltables.js`). A new road from a player to a monster or to a player asks
it, or goes through `_handleMonsterDamage`, `_applyMonsterDot` or
`_pvpAllowed`, which already do. A duel's consent still holds both ways, and
out of the Wheel's zone (a dungeon, the arena) nothing changes. **And:** never
"fix" the owner's preview pages (`?bigtown`, `?plaintown`, `?placing=2`) to
send `ws: [1, 5]`. They draw the short Wheel inside the long room on purpose,
and their places are in the short Wheel's numbers; a test or a bot still
sends `[1, 5]` (§196). Fixed in #1526; off-ramp `wheelstep: false`.
**Receipt:** `world-size.test`.

Held by: tools/guards/traps-combat-rules.test.mjs (tag 5941).

## 328. "A raised shield with no facing is an old phone: keep the all-round block" (v2.3.4605)

**Tempting:** a `move` with `blocking: true` and no `ba` (the shield's angle)
blocks from every side, as deploy-order safety for phones older than the
facing. **Wrong:** every phone since v2.3.1705 sends `ba` with a raised
shield (`wsClient.js`'s move shim is the one place a `move` is built), so the
only page without it is a modified one, and it blocked from behind as well.
**The rule.** A guard with no `ba` covers the front, measured from where the
player last faced (`guardFacing`, `moveclaims.js`: `f`, else `d`, else
south). The way back is the switch `blockarc: false`, never a code path. A
test fixture's raised shield carries `ba` toward the attacker, as a phone's
does. Fixed in #1530. **Receipt:** `move-claims.test` §3.

## 329. "Every attack claim lowers the guard" (v2.3.4605)

**Tempting:** the phone lowers the shield before a swing, so the server
should drop the guard on any attack claim. **Wrong** for a bow's or a staff's:
that claim reaches the worker when the shot LANDS, not when it was loosed, and
the player may have raised the shield again while it flew. Shield Bash is cast
from a raised shield and the Element Burst with the shield up. **The rule.**
Only a sword's claim lowers the guard on the worker (`_swingDropsGuard`,
asked by the router's `player_attack` and `monster_damage` before the
handler, `swingguard`). Never make a guard rule refuse or drop on a ranged
claim; the daze rule has the same exemption (`combat.js`
`_resolvePvPAttack`). Known and left: a modified page can label a sword's
claim `slot: 'ranged'` with a bow worn; the hit then resolves as a bow's and
the worker cannot tell it from a late arrow. Fixed in #1530. **Receipt:**
`move-claims.test` §2.

## 330. "Ask whether the cook's fire is still alive now" (v2.3.4605)

**Tempting:** the cooking shield needs a real fire the server saw lit, within
60 s; check the fire's age against the clock on every hit. **Wrong:** a long
cook outlives its check, and the shield drops mid-cook: v2.3.2956's incident
again. **The rule.** The fire is read at the moment the cook BEGAN (`_exAt`),
never against the clock (`_cookShieldHolds`, `moveclaims.js`). The parry
works the same way: a raise parries only after the shield was down 400 ms
(`PARRY_REARM_MS`), and a quicker raise still blocks. And the "no shield
right after an attack" rule holds the shield back until 3 s after the attack
(`COOK_REARM_MS`); it does not refuse the cook's edge, which would leave an
honest cook who started just after a fight unshielded for the whole cook
(the phone sends the edge once). Fixed in #1530; off-ramps `cookshield`,
`parryrearm`. **Receipt:** `move-claims.test` §1 and §4, `gather-hits`.

## 331. "Read the Login Key when you need it" (v2.3.4606)

**Tempting:** the Login Key lives in `bt_passphrase`, so a join, a
`key_new`, the fallback or the heartbeat reads it there at that moment.
**Wrong:** the slot is shared by every tab of the browser, but a page fixes
its player id at start. Once another tab switched character, a join became
the other character, or sent its own id with the other key, was refused
`'auth'`, and minted a brand-new level-1 copy with the same name: a wipe to
the player. The heartbeat stamped the wrong row of the character list.
**The rule.** A page's identity is the pair it started with (`S._tabKey`,
`S.myId`), changed only by its own key events (`src/game/tabIdentity.js`).
The shared slot is compared with it, never substituted for it; a slot naming
another character means "moved": the takeover's own banner and Play here.
Per-character caches in shared storage carry whose they are (`_owner` on
`bt_rpg`, `bt_resume`). A join never makes a character: only Create does.
Fixed in #1528; off-ramp `?tabid=0` for one phone. **Receipt:**
`tab-identity.test`, `mp-tabidentity`.

Held by: tools/guards/traps-economy-social.test.mjs (tag 5942).

## 332. "Time a bow shot when its claim arrives" (v2.3.4615)

**Tempting:** the perfect strike (the free-swing trial) is judged from the
last attack; a bow's hit claim says when it came, so judge it there.
**Wrong:** a projectile's claim comes after its flight (up to 470 ms), so its
time says nothing about when the shot was loosed. **The rule.** Time a shot
at its own relay (`_pfBowShot`, on the arrow's `player_projectile`, after the
relay budget), and have each hit's claim name its shot (`sw`, the relay's
`ts`). Keep more than one shot: a flicked bow's next shot (371 ms) leaves
before the last one lands; the worker keeps 4. Fixed in #1529; off-ramps
`perfectbow`, `freeswingbonus`. **Receipt:** `perfect-strike.test`.

## 333. "A new cap goes last in the caps literal" (v2.3.4615)

**Tempting:** §316 puts a new cap on its own new line; the end of `join.js`'s
`caps` literal (and of `CAP_GATES`) looks like the place. **Wrong:**
`accuracy.test` pins `accuracy` as the LAST line of both. **The rule.** A new
cap goes on its own line ABOVE `accuracy`. Found in #1529 (`perfectStrike`).
**Receipt:** `accuracy.test`, `caps-audit.test`.

## 334. "Two quick inputs in a phone test: the page sees both" (v2.3.4615)

**Tempting:** a phone test sends one input, then another a few hundred ms
later, and expects the page's per-frame check to have seen the first.
**Wrong:** this QA box draws a frame every 400 to 900 ms (§200), so two inputs
closer than that can land in one frame. **The rule.** A phone test that needs
the page to SEE one input before the next, when the two are closer than a
frame here, runs the page's own per-frame check itself, in one task. Found in
#1529. **Receipt:** `mp-timingbar` (#1532).

## 335. "A daily test passes at any hour" (v2.3.4615)

**Tempting:** a suite that keeps things per day (the farm's orders) is green,
so it is done. **Wrong:** `farmorders.test` failed once inside the full suite
as the clock crossed midnight UTC, then passed on every run after. **The
rule.** A test of anything kept per day pins its clock, or reads the day once
and uses it throughout, so a run that straddles midnight cannot split it.
Seen in #1529 (which does not touch the farm); `farmorders.test` pins its
clock to noon UTC since v2.3.4922.

## 336. "A move names its zone, so take it" (v2.3.4640)

**Tempting:** a new way of changing place sends its `move` with the new `z`,
and the worker takes it. **Wrong:** the worker believed the phone about where
it was. A modified phone losing a No man's land fight left it, and the bag,
by naming town, the farm, worldview, an old land or someone else's live run
(V1 S3-15). **The rule.** The worker takes a change of zone only with a
reason (`server/src/zonejudge.js`, one clause of movement.js's
`_zoneRejected`): into a run only on the pass `dungeon_started` gives
(`_zonePassGive` beside every send of it; used once, 20 s, the fight not
asked again at the step in), and out of the Wheel only from its safe ground
(`_wheelSafeAt`, the worker's own place). A new honest way of changing place
gets its reason there in the same PR. A test that takes a player out of the
Wheel stands them on the safe ground or gives the run's pass, never
`zonejudge: false`. A QA shortcut that opens a building's window away from its
door is not a road the worker takes. A refused change writes nothing and
sends nothing; `/api/admin/overview`'s `zoneJudge` counts refusals by road,
and an honest player never meets one, so a growing count is a missed road.
Fixed in #1534; off-ramp `zonejudge: false`. **Receipt:** `zone-judge.test`.

## 337. "Leaving: close the socket and clean up here" (v2.3.4830)

**Tempting:** a new way to drop a player (a kick, a lock, a reset) deletes
the session and calls `webSocketClose`, or runs the two duties it thinks
matter. **Wrong:** the duties a leave runs (the save, the duel's away clock,
the trade's cancel, party "away", PvP consent, the chat-mute list, the daily
flush, `player_leave`, the body's linger) were written out in about ten
places, and a duty added to one was missed by the rest; two leaves racing on
one socket ran them twice. **The rule.** A session leaves only through
`_playerLeaves(ws, why)` (`server/src/leave.js`); a new way of leaving is a
row in `LEAVE_WAYS` naming its duties, and a session's life is the one field
`session.phase`. **Receipt:** `session-door.test` (fails a second leave path).

## 338. "A bag count is one line: `inv[k] = (inv[k] || 0) + n`" (v2.3.4810)

**Tempting:** a new reward or cost writes the count by hand, as the line
beside it does. **Wrong:** 69 hand writes in 28 files read the count eight
ways and emptied a stack two ways (`<= 0 delete` keeps a NaN, `> 0 else
delete` drops it). **The rule.** A bag count changes only through `bag.js`
`bagGive` / `bagTake` / `bagSet`, each call naming its row in `BAG_ROADS`
(the gold door's shape, `gold.js`). Whole-bag replacements (a new bag, the
join's load, the death wipe) are listed in the test with their reasons.
**Receipt:** `bag-door.test` (fails a hand write, aliases included).

## 339. "Set `ps.dead = true` here, it is only one line" (v2.3.4820)

**Tempting:** a new way to down, heal or stand up a player writes `ps.hp`,
`ps.dying` or `ps.dead` itself. **Wrong:** health was written in 39 places
and the phase was two booleans set in five, so a body could be "dead" and not
"dying". **The rule.** A player's health changes only through `life.js`
`_hpSet` naming its row in `HP_ROADS`; the life phase is `ps.life`, changed
only by `_lifeTo` (which writes the old booleans for their readers). The one
exception is the phone's `dead` claim behind `serverdead: false`
(`_lifeDeadClaim`). A monster's `m.hp` / `m.life` is a monster's (`m`, `mn`).
**Receipt:** `life-door.test`.

## 340. "The look program is off here, so draw the RGBA art" (v2.3.4999)

**Tempting:** code that chooses between a picture of colour numbers and its
RGBA art asks `lookPaletteOn()` / `lookSheenOn()` and, on false, takes the
RGBA. **Wrong:** both read false while the answer is not yet KNOWN: before the
game's renderer is handed to `lookPalette.js`, before a sheet is in, before
the program is built (`prewarmProgram`). The effects renderer is made in that
window, and its armour warm took "off" at its word: it cut the 13.9 MB of RGBA
combat strips the numbers replace and sent them to the chip, on 8 of 21
loads (v2.3.4998 shipped with it). An RGBA
picture drawn or warmed in that window stays on the chip for good. **The
rule.** Ask `lookSheenState()`: true, false, or null for not yet known, and
WAIT on null (`'wait'`, nothing drawn, behind the loading screen), with a
cap that then falls back; and `lookSetsSettled()` for the sets, which also
waits for a set registered after the loading screen began.
**Receipt:** `mp-lookgear` ("the walking armour's RGBA is not on the chip").

Held by: tools/guards/traps-phone-memory.test.mjs (tag 5763).

## 341. "Let each of them go: `for (const t of frames) t.destroy(false)`" (v2.3.5011)

**The plausible move.** A cache of Textures over one shared picture (a look
atlas page, a sheet) is let go of by destroying each, `destroy(false)` so the
picture stays. It reads as linear and cheap.

**Why it is wrong.** Every Pixi Texture listens to its source's `resize`, and
`destroy()` takes that listener off with `source.off(...)`. The source is an
eventemitter3 emitter, whose `removeListener` builds the event's whole list
again, minus the one, as a NEW array, every call. A look atlas page carries a
listener for every frame of every look drawn from it, thousands, so letting
go of N frames one at a time is N rebuilds of a list of thousands: work and
garbage that grow as the square. The look sweep did it inside the frame: the
allocation profile (heldsweep's stations with the heap sampler) put it first
in a fight, 15.3 MB of garbage in 26 s; with Pixi's own Texture, 1,500 frames
of a 2,000-listener source took 34.6 ms one by one and 1.6 ms in one pass.

**The rule.** Many Textures of one source go through
`src/rendering/bulkTexDestroy.js destroyTextures(list)`: each source's list
rebuilt once (server/test/bulk-tex-destroy.test.mjs). A single Texture now and
then is fine as it is.

Held by: tools/guards/traps-phone-memory.test.mjs (tag 5763).

## 342. "The test can't find the button: the game lost it" (v2.3.5439)

**The plausible move.** A phone test that waits for a door (a More tile, a
button on an item's card, a tab) and times out reads as the game having lost
that door, and the fix looks like putting it back.

**Why it is wrong.** The owner moves doors on purpose, and the test is the
one that did not hear: card J2 found five in one sitting, each red on main
word for word. Achievements left More for a page under Bro (v2.3.4172; the
More tile `achievements` gone, `mp-lazyfail`). Inspect went behind the item
card's "⋯" (v2.3.4191, GearTab `GEAR_MORE_ONLY`; `mp-fishvariants`). Jump
turned west on its ring to stand over the weapon pill (v2.3.4130; `mp-jump`).
Sideways, the attack disc is drawn at 0.85 from its foot while its box keeps
its place (`html.bt-band-side`; `mp-sprint`). A lazy window's tabs come a
moment after its card says it is open (`lazyPanels.js`; `mp-shieldgem`).
Putting a door back undoes the owner's decision.

**The rule.** Before a "missing" door is a game red, grep the code for its
hook (`data-more-tile`, `data-bro-row`, ...) and the version comment where it
went: if it moved, the test goes the new way, as another test that already
does (`mp-achievements` opens Achievements through Bro). A door that is truly
gone with no new way is the owner's question (TRAPS §305), not a fix.

## 343. "Keep the last answer: the player is only ever in one place" (v2.3.6720)

**The plausible move.** A question whose answer depends on where the player
stands (which land, which cell, which piece of ground) is asked every frame
by several parts of the game, so the natural cache is one slot: the last
place asked and its answer. Two askers in a frame get the same answer for
one question to the worker.

**Why it is wrong.** In one frame the player is in TWO places. Since
v2.3.3469 the renderer moves `S.player` a fraction of a pixel for the
world's passes (the camera sits on whole device pixels: "YOU STAY WHERE YOU
WERE ON SCREEN", pixiRenderer.js) and puts it back before the minimap. Where
a boundary lies between the two (the town's arrival point is exactly a
cell's corner: 87168 and 87456 are multiples of 24), the askers inside the
shifted span and the askers outside it name different cells. A one-slot
cache then throws its answer away twice a frame: `wheelHere` asked its
worker on every frame for as long as you stood there, 60 or 120 messages
each way a second on a phone, at the place every player arrives
(card PRT; counted by `mp-idlecensus`). Nothing was slow enough for the
held sweep to name it.

**The rule.** A cache keyed by the player's cell keeps the last few cells,
never one (`src/game/hereCells.js`, four: the cells round a corner). The
same holds for anything a frame derives from the player's place twice. And
a new thing that runs every frame when nothing is happening is counted
before it is trusted: `node tools/qa/mp/run.mjs idlecensus`.

Held by: tools/guards/here-cells.test.mjs; tools/qa/mp/mp-idlecensus.mjs.

## 344. "The regen flush only moves the pools, so compare only the pools" (v2.3.7191)

**The plausible move.** A send that runs on every regen tick for every
player compares the player's whole state with what the phone last got.
Nearly always only the eight pools moved (health, stamina, mana, their tops),
so a fast path builds and compares those alone. The bytes it sends for the
pools are the same ones.

**Why it is wrong.** "The same bytes for the pools" is not "the same
messages". The whole compare was also the echo for everything the worker
changes WITHOUT a send of its own: before v2.3.7183 such a change went out
within one regen tick (about 670 ms), and nobody had to say so. A hit's
trained experience rode it (`_prog3AwardXp` queues a flush only on a
level-up), so with the fast path the XP bar, which fills "as you earn it",
stood still until a kill or a blow taken. The hand you changed to and one
shield swapped for another rode it too. The path's note said
"byte-identical" and every suite was green: no test asked what the OLD path
would have sent.

**The rule.** A fast path over a part of a compare names what else rode the
whole one. Find it by RUNNING the suites with a probe that asks the old path
what it would have sent (how `prog3` was found: 400 times in three suites),
not by reading. Then hold the fast path to what it can see
(persistence.js `PS_FLUSH`): a mover with no send of its own marks the
player owed (`_playerStateOwed`), a session takes the fast path only
within 2.5 s of its last whole compare (`WHOLE_EVERY_MS`, a stamp on the
session: not a count, section 202's census of a connection's counters only
falls), and the path has its switch (`vitalsflush`).

Held by: server/test/perf-hotpaths.test.mjs (tag 7191).

## 345. "Free it in the effect's cleanup: that runs when the screen closes" (v2.3.7191)

**The plausible move.** A screen keeps a big canvas at module level (the
character creator's composite). To give it back when the screen closes, set
its width and height to 0 in the function the effect returns.

**Why it is wrong.** React runs an effect's cleanup before EVERY re-run of
that effect, not only when the component leaves. The creator's portrait
effect has 22 dependencies, so every pick of a hair, a colour or a turn ran
the cleanup: the frame after a pick copied an EMPTY canvas to the screen, a
new canvas was made a pick, and because the draw's sequence number lives ON
the canvas (`__pseq`), a slow earlier draw could land over a later pick
(v2.3.7185).

**The rule.** What must happen when a screen CLOSES is tied to the screen
being gone: the effect's own early return when its element is not mounted
(`if (!ref.current) { release(); return; }`), never the cleanup of an effect
that re-runs. A release also bumps whatever counter a late draw checks, so a
draw that lands after the close is dropped.

Held by: server/test/creator-portrait.test.mjs (tag 7191).

## 346. "The key has what the button draws: `e.cdLeft`, `e.ready`" (v2.3.7191)

**The plausible move.** Put a polled view behind drawOnChange
(`src/game/drawOnChange.js`): build a key from the fields the view draws, and
draw again only when the key changes.

**Why it is wrong.** A key written beside the render, by hand, drifts from
it, and a wrong key fails no test: the view just stops redrawing. Whirlwind's
and Shield Bash's key (v2.3.7182) read `e.cdLeft`, `e.ready` and `e.afford`
off a list entry that is `{ kind, st }`: the numbers are on `st`, and `ready`
exists only inside the render. Every field was `undefined`, the key was a
constant, and the buttons stayed bright after a cast, their arc still, then
dark after the cooldown, until something else drew the page. The same PR
left drawn things OUT of other keys: the ready flash's end on Block and the
Special, the held face; on the bottom band a stack's count, the worn cells
and the Quests dot (asked of the character where the function reads the
state: always 0); on the top rail the TEST MODE tag; and the teaching's
route was kept by a quests term that read a shape nothing writes.

**The rule.** A view's key is made by ONE function from the values the render
itself reads, in a module with no imports that a node test can hold
(`src/game/abilityLook.js`, `bandLook.js`, `railLook.js`), and its test
changes each drawn thing in turn and expects a new key. What moves by the
clock says `moving`. A glow that ends by a timer is IN the key, so it is
drawn when it starts and when it is over. Where the answer's inputs cannot
all be named (a quest's own check reads anything), a key is not enough: the
kept answer also gets a short life (`src/game/teachRoute.js`).

Held by: server/test/ability-look.test.mjs (tag 7191).

## 347. "The index is stale when the list's length or its ends changed" (v2.3.7191)

**The plausible move.** Replace `list.find(...)` on a hot path with an index
kept from one look to the next. Judge "is it stale?" by the list's length
and its first and last items, and index only the new tail when the list
grew.

**Why it is wrong.** A list that lost items in the middle and then grew by
more looks like "only pushes". The ground's loot does exactly that (it is
compacted in place, then a pile is pushed): the index (v2.3.7181) never saw
the items that had landed below its old length and went on answering with
ones that had left, so `loot_drop`'s "do I hold this pile?" said no for a
pile on the ground and a twin pile was put down. The worker's session index
(v2.3.7183) makes the same kind of guess and is right only because each of
its writers resets it on the next line.

**The rule.** An index answers as `find` did, or it is not used. Keep PLACES
and check every hit against the list where it stands; PROVE "only pushes"
(the item at the old end is still the one that was there); ask a short list
itself on a miss; and hold it with a seeded test that makes every kind of
change and compares each answer with `find`'s (`entity-index`). An index
that leans on its writers resetting it says so AT the index, and a test
fails a writer that does not (`session-door` section 3).

Held by: server/test/entity-index.test.mjs; server/test/session-door.test.mjs (tag 7191).

## 348. "The scan found nothing due: put the flag down" (v2.3.7191)

**The plausible move.** A scan runs every frame to find work that is nearly
never there (a ground piece laid short, to lay again once its picture has
come). Put it behind a flag: whoever makes work puts the flag up, and the
scan puts it down when it finds none.

**Why it is wrong.** The scan saw less than the flag was about. It walks the
WINDOW (the view and its margin); a late picture marks every HELD piece due,
and pieces are held 96 px past the window. A short piece waiting just
outside had the flag put down over it. Walk back, and that ground came on
screen in the plan's flat colour and stayed so until another late picture
raised the flag or you walked far away and back (`wheelGround.js`,
v2.3.7180; played on the real file: 0 of 5 pieces flat before, 5 of 5
after).

**The rule.** A flag that lets a scan be skipped is put down only by
something that sees EVERYTHING the flag is about: here the walk of the held
pieces that `update` makes anyway, at its foot. The scan that the flag
guards never puts it down. Its test plays the piece just outside the scan's
reach.

Held by: server/test/ground-due.test.mjs (tag 7191).

## 349. "The poll's answer is the same as the last one: skip the set" (v2.3.7191)

**The plausible move.** A timer asks the worker for a status and sets it in
the page's state, which draws the whole page again. Nearly every answer is
the same as the one before. Keep the last answer's text beside the poll and
set only when it differs.

**Why it is wrong.** Twice over (the arena's status poll, v2.3.7181):
- **The copy was not what the page showed.** The Arena window writes the same
  state (its own poll, the join, the leave: "none" at once, before the
  worker has answered). An answer equal to the poll's last one no longer put
  right what the window had written in between, as every poll did before.
- **The set was somebody's clock.** The queue's "starts in N s" is read off
  the clock in the window's render, and the window has no timer: it stepped
  because the poll's set drew the page every 3 s. The worker's answer does
  not change in that minute, so the count stood still.

**The rule.** Compare with what is SHOWN, in the setter's own function form
(`set((prev) => same(prev, next) ? prev : next)`), never with a copy kept on
the side. And before removing a redraw, ask what else was drawn by it: a
line that reads the clock in a render with no timer of its own steps only
when something else draws. Keep the set while such a line is counting
(`src/game/arenaPoll.js`), or give the line its own clock.

Held by: server/test/arena-poll.test.mjs (tag 7191).

## 350. "A blur is a pass on every frame: take it off" (v2.3.7191)

**The plausible move.** A performance sweep finds the one `backdrop-filter`
in the stylesheet (the dark backdrop behind a townsperson's words, 2 px) and
removes it, darkening the backdrop a little to make up for it.

**Why it is wrong.** That blur is the game's one exception to its no-blur
rule BY THE OWNER'S WORD: the review of 2026-10-19 suggested removing it and
the owner answered "Keep blur" (v2.3.3481; `docs/UI-DESIGN-NOTES.md`,
"Decided (2026-10-19)", with a "please don't suggest" line above it).
`docs/PERFORMANCE-IDEAS.md` 1f lists the removal as an idea that needs the
owner's yes. v2.3.7180 removed it anyway, said nothing of the look, and
nothing failed: no test read the rule.

**The rule.** Before a saving changes how something LOOKS, grep
`docs/UI-DESIGN-NOTES.md` for it. A look the owner chose is theirs to
change: ask, with the saving measured, and leave it until they answer. A
decision recorded only in a note gets a test that reads the rule and the
note together.

Held by: server/test/dialogue-blur.test.mjs (tag 7191).

## 351. "Install the probe once: `if (!window.__btName)`" (v2.3.7191)

**The plausible move.** A renderer hangs a small function on the window
every frame for the tests to call. That is a new function sixty times a
second, so make it once: `if (!window.__btDodgeTrails) window.__btDodgeTrails
= () => { ... this ... };` (v2.3.7180).

**Why it is wrong.** "Once" by the window's name is once A PAGE, and the
arrow holds the object that made it. A page has more than one renderer in
its life: the black screen's way back builds a new one on a new canvas
(`window._rebuildRenderer`). From then on the name still points at the
FIRST renderer's function: it answers with the dead renderer's numbers, and
it keeps that destroyed renderer and everything it points at reachable
until the page is closed, starting at the moment an iPhone has least
memory. Nothing fails: the probe still answers.

**The rule.** Anything hung on the window that closes over `this` is made
once AN OBJECT (kept on the object, `this._dodgeProbe`), and the window's
name follows the object that is in use: `if (!this._probe ||
window.__btName !== this._probe) window.__btName = this._probe ||
(this._probe = () => { ... })`. The same for a listener or a timer a
renderer adds: what the page keeps of a renderer goes when the renderer
does.

Held by: server/test/dodge-probe.test.mjs (tag 7191).

## 352. "It frees the same memory, only a little later: the memory check still passes" (v2.3.7191)

**The plausible move.** A burst of background jobs holds up something a
player is waiting for: eighty pictures' colour numbers packed at once on the
strip reader's worker, and a monster's look waiting behind them. Make the
burst a queue, one job at a time, behind the urgent work. The same memory is
freed, a little later (v2.3.7184). The memory check runs green.

**Why it is wrong.** "A little later" is the machine's speed, and the memory
test reads its standing stops after fixed waits. The arrival's buffers had
read 24.6 or 24.7 MB on every runner, quick or slow. With the queue they
read 25.3 to 28.6, the slower the runner the higher, against a line of 27.5:
red on that change's own first head, on both attempts, green on its second,
and red again two days later on the first attempt of #2639, a PR that
touches none of it. The check had also lost the megabyte it is there to
see: a change that really adds one at arrival was inside three of scatter.
Nothing in the test's output said a queue was in the reading. (Measured on
a page, 2026-12-08: 27.0 MB six seconds after the world is entered, with
2.6 MB still waiting; 24.7 once the queue is empty; main and #2639 alike.)

**The rule.** Whatever holds memory until a background queue reaches it has
a probe that says how much still waits (`window.__btP256().pack`: `waiting`,
`waitingMB`), and the memory test says what it found at each standing stop
and judges the stop that meets the queue WITHOUT it, in the same change that
makes the queue (`tools/qa/mp/packQueue.mjs`: the arrival's buffers less the
numbers still waiting, both figures in its label, its total counting them
still; a home is read as it is). Not by waiting for the queue: §353. A red
line at a standing stop is read with that line of the log first. And when
one reading moves with how long the runner took to get there, look for a
queue before you look for a leak.

Held by: tools/guards/pack-queue.test.mjs (tag 7191).

## 353. "The stop is read too early: make the memory test wait for it" (v2.3.7191)

**The plausible move.** A stop of the memory test catches something still on
its way (§352's queue). The test already waits at its standing stops for the
ground to stop (v2.3.5005) and for the page to be back from a rejoin
(v2.3.7044), so add a third wait: read the arrival and each home once the
queue is empty. The arrival's buffers come out right, 24.8 MB on both
attempts.

**Why it is wrong.** The tour is a clock for every line read after the wait.
The ground's wait costs half a second on GitHub's runner and the rejoin's a
fixed three; this one cost 27 s at the arrival and 3 s at each home, so the
last stops were read 36 s later than they had been. The page's heap grows as
it plays (standing still in BroTown on a session's box: 35.0 MB five seconds
in, 36.5 at thirty, 38.5 at a hundred and eight). So the arrival's heap read
36.1 where the nine readings since v2.3.7185 had been 34.1 to 34.9, and the
tour's highest 42.1 and 41.8 against a line of 42.0, where a quick runner
had read 41.2 at most: the mend's own first attempt was red on a line it
never touched, and the check was green only by the workflow's retry. The
wait had turned one line's scatter into another's. (And a minute would not
have been long enough on the slow kind of runner, which reaches the arrival
with half the queue or more still to go.)

**The rule.** A wait added to the memory tour is paid for by every reading
after it, on every line that grows with play (`heap`, and `total` with it).
Leave the thing out by its own probe at the stop that meets it (§352), or
read the lines again over several runs and re-base them in the same PR,
saying so. Before adding a wait, print how long it waits on GitHub's runner,
and compare the HEAP at the arrival with the last runs': it is the first
reading to move. The heap also reads higher on a quick runner than on a slow
one (the likely reason: it has played more frames by each stop): 39.0 to
39.6 on the slow kind and 40.7 to 41.2 on the quick, since v2.3.7185.

Held by: tools/guards/pack-queue.test.mjs (tag 7191).

## 354. "Drop the remains on the page at once: the worker's pile comes later" (v2.3.7112)

**The move that looks right:** a monster dies on the page before the worker's
kill message arrives, so make its remains pile at once on the page and let the
worker's pile follow.

**Why it is wrong:** a pile the page makes has no `lootId`, so walking over it
goes down groundLoot.js's legacy local pickup, which puts its remnant straight
into the page's bag. The worker never held it. When the worker's own credit for
that kill had already arrived, nothing corrected the bag, so the page read more
remnants than the worker. The owner, 2026-12-08: the Mayor's first quest showed
4 of 4 slime remnants and offered Claim; the worker held 3 and refused
(quests.js `_collectHeld`); its echo carries no bag, so Claim came back for
ever. Under `S._serverLoot` the worker's `loot_drop` IS the pile.
`combatHelpers.js dropLocalRemnantOnce` and the tick's alive-to-dead edge in
wsClient.js now ask `!S._serverLoot`, as gameEvents.js's monster_kill already
did.

Held by: tools/guards/remnant-ghost.test.mjs (tag 7112).  And v2.3.7114: the
worker's refusal echo (quests.js `_questRefusedEcho`) now sends the bag back
too, so a page that counts more than the worker for any reason reads the
worker's count and its Claim closes (quest-echo.test §11).

## 355. "The phone test's page never draws on this machine: wait longer, or call it a red" (v2.3.6426)

**The move that looks right:** on a Claude session's cloud machine a phone
test's page waits about two and a half minutes before the game draws, so
`H.enterWorld` gives up and a scenario reads red. Raise the waits, retry the
test, or read the red as the game's.

**Why it is wrong:** the page is not slow, the renderer is. The cloud image
sets `CHROMIUM_WEBGL_RENDERER=swiftshader-llvm-fast` (the owner's environment
holds no variable: it is the image's default), and
`/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` is a wrapper that then
draws WebGL with `/opt/swiftshader-llvm-fast/libvk_swiftshader.so`. On EVERY
page load that library's `swsf-build-0` thread compiles the game's shader
programs for about 140 s while the page waits (no drawing call and no
animation frame from about 10 s to 150 s). GitHub's runners draw with the
browser's own `swiftshader`, so a red here was often one GitHub never saw.
Measured on the session's machine, main 9a42541, 2026-12-16 (a debugger on
the graphics process):

- page loads with the image's default: 147 to 170 s over nine runs;
  `H.enterWorld` returns in zone `town`, about 8 s before the Wheel arrives
  (its 60 s wait for the clip times out silently);
- with `CHROMIUM_WEBGL_RENDERER=swiftshader`: 22.5 to 30.4 s, returning in
  zone `wheel`; `lavapipe-patched` the same;
- frames a second standing in BroTown: the default 23.5 at 1x and 8.6 at 3x;
  the browser's own 6.5 and 2.6 (the image's renderer is a real speed-up for
  a frame-rate reading, and a real cost for everything else);
- `node tools/qa/mp/run.mjs questline` end to end: 442 s with `swiftshader`,
  472 s with the default, 187 of 187 passed both times (one page: about
  even); 175 of the 492 scenarios call `newPlayer` twice or more, and each
  extra page costs about two minutes with the default.

`H.launch` now gives its browser `swiftshader` unless `BT_QA_RENDERER` is set
(`box` = the machine's own; any other value is passed on as the renderer), so
a session draws with the renderer GitHub's checks draw with. A reading of
FRAME RATE (`mp-phoneframe`, `mp-heldsweep`, `mp-desksmooth`) says
`BT_QA_RENDERER=box`, and says which renderer it was measured with: the two
differ by 3.6 times.

Held by: tools/guards/renderer-choice.test.mjs (tag 6426). Not held: the
one-off launchers under `tools/qa/` that call `chromium.launch` themselves
(they keep the machine's value).
