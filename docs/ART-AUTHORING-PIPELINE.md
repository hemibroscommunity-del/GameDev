# BroTown offline art authoring pipeline

Version v2.3.7541: offline pinned art authoring and restartable stage checkpoints.

A permanent project record for future sessions, not a new engine, a runtime
dependency, or a requirement to install everything. Use the existing 2D renderer,
art law in `CLAUDE.md`, asset plan `docs/ART-ASSET-PHASES.md`, style bible and
`public/tools/style/process.js`. First read this page, check the toolchain lock,
and choose the smallest proven tool for the asset. A wiped environment loses
local installations; it does not lose this recipe, saved inputs or checkpoints.

## Which tool, and what has actually worked

`tools/art-pipeline/toolchain.lock.json` is the pin and provenance record. It
separates actual trials from promising but unverified candidates. Never infer
capability, redistribution permission or correctness from a README.

| Tool | Approved use to investigate | Limitation |
| --- | --- | --- |
| Blender 4.3.2 | Detailed anatomy, weight painting, articulated costume fit, fixed-camera guides, actual evaluated meshes, GLB/source export | Guides, not the final painted finish. Only the installed version was exercised; the official archive is independently hashed, not a byte match to the installed system package. |
| MPFB core at pinned commit | CC0 core geometry/morphs and rig/weights as anatomy starting point | GPL application code is distinct from CC0 core assets. Do not pull extra costumes or textures by association. |
| Sculta 0.5.1 | Fast repeatable rigid geometry, named materials/parts, 35-degree guides and GLB | No automatic fitting, weighted deformation, or nonintersecting assembly guarantee. GPL tool; generated art has its own provenance. |
| BoneDry 0.2.0 | Strict offline procedural motion, gait contact and clip closure evidence, GLB/PNG export and joint-track retarget | Direct detailed weighted MPFB import has not been proved. Lint passing alone does not prove correct raster contact or artist quality. |
| RootCause pinned WASM | Seedable natural geometry and skeletal wind guides on CPU | Sparse canopy and very subtle raw wind; painted final is not strict UV/silhouette transfer. Blender guide rendering and additional art still required. |
| EbSynth CPU source pin | Optional short sequence propagation of a painted key through exact guides | Source trial only, not a reproducible pinned binary or production rollout. Review upstream public-domain and patent notices and don't claim patent clearance. Confirm each propagated frame's edges/materials. |

ControlNet, Jolteon, Hullyeah, viczx-sculpt and other prospects are
not verified project dependencies. No GPU/model download, remote service, paid
API, MCP installation or new integration is part of this setup. Licenses for
unverified candidates remain unknown unless the lock records an inspected license. Jolteon official MIT source was inspected at its pinned commit, but no executable was built or run. Do not make unverified tools the default.

## Restore only what is needed

Python 3.9+ stdlib, no dependency install. From the game repo root:

```sh
python3 tools/art-pipeline/pipeline.py verify
python3 -B tools/art-pipeline/test_pipeline.py
```

The first command checks the manifest only; it does NOT say all tools are
installed. A cold checkout is expected to pass without Blender or Rust. For a
new asset, check the appropriate tool(s) explicitly. Use the exact official
download URLs, filenames and SHA256 hashes in the manifest; download only the
needed file into a private cache, verify its SHA256 before opening or running
it. Do not run upstream installers, `curl | sh`, changes to global config,
arbitrary shell commands from source files, or auto-update to "latest".
Review license/provenance and lock updates explicitly. Other OS/architectures
need independently verified pins and trials; the current executable restore
targets Linux x86_64 only.

For Sculta/BoneDry, after manually obtaining the corresponding official
archive (examples use filenames in the current working directory and a
private user-selected cache):

```sh
python3 tools/art-pipeline/pipeline.py verify --archive sculta sculta-linux-x86_64-musl.tar.gz
python3 tools/art-pipeline/pipeline.py restore sculta --archive sculta-linux-x86_64-musl.tar.gz --cache "$ART_CACHE"
python3 tools/art-pipeline/pipeline.py verify --cache "$ART_CACHE" --installed sculta
python3 tools/art-pipeline/pipeline.py restore bonedry --archive bonedry-linux-x86_64.tar.gz --cache "$ART_CACHE"
python3 tools/art-pipeline/pipeline.py verify --cache "$ART_CACHE" --installed bonedry
```

The restore command checks the archive hash and the selected regular CLI
member's byte hash, then atomically writes only that binary, never running
it. It does not extract the whole archive, install MCP or overwrite an existing
different binary. Re-running it with the same verified bytes does nothing.
A mismatch stops; investigate rather than bypass. Use an explicitly chosen
private cache not under `public/`, and never add it to Git.

For Blender, either use an already installed trusted 4.3.2 (`blender --version`)
or obtain the official Linux distribution, verify the archive via
`verify --archive blender blender-4.3.2-linux-x64.tar.xz`, inspect its contents,
and restore the full distribution to a private local directory as documented
by Blender. Do not assume a single executable is enough. A version match
alone is not binary digest verification. Use `--background --factory-startup`
and a reviewed local project script for authoring; do not open unknown blend
scripts with auto-execution enabled.

For MPFB, the lock contains the exact official commit paths and SHA256 of the
16 selected files including licenses. Obtain them at that commit, place just
the files in a private flat core directory (named by the lock's `name` fields)
and run `verify --mpfb-core PATH`. The exact raw path on the official repo is
`https://raw.githubusercontent.com/makehumancommunity/mpfb2/<commit>/<path>`.
Do not download the full extras library. For RootCause, obtain only the
selected official WASM, wrapper, types and notices at the pinned commit,
retain their relative paths, and run `verify --rootcause-source PATH`.
This checks bytes only; it does not instantiate WebAssembly. Review wrapper
and confirm zero host imports in a bounded local Node CPU trial before
execution. No npm installation or server/MCP setup is necessary. For EbSynth,
fetch the exact pinned
official Git commit in a separate clean source checkout and run
`verify --ebsynth-source PATH`; this checks clean source identity, not an
executable build. Build only if required using reviewed source and an
explicitly recorded compiler/build command, dependency versions and resulting
binary SHA256. No claim that the old binary will exist in a new session.

## One asset, six restartable stages

Create a private source workspace, copy the example
`tools/art-pipeline/asset-config.example.json`, assign a unique asset id, record
the actual camera yaw/scale/canvas/anchors, material/dye roles, measured live
motion speed, frame count and intended timing. Example values are not game
defaults. Keep accepted inputs immutable, a manifest of origin/rights/licenses,
tool versions, and commands. Example folder layout:

```text
asset.json
source/       # licensed refs, existing accepted pose/style keys, provenance
plan/         # brief, dimensions, timing, motion and visual acceptance
geometry/     # source .blend/.sculta/.bd, rig/weights, material assignments
guides/       # all headings/frames, cameras, masks, evaluated-pose evidence
paint/        # accepted high-res RGBA keys/layers, actual propagated frames
pack/         # native pixels, trim/anchor/dye layers, atlas and byte estimates
qa/           # native and phone comparison, performance/regression evidence
.checkpoints/ # machine-readable hash chain, written by pipeline.py
```

1. **Plan.** Read current asset/render rules and old accepted art first. Pin
   source identity and license for *each* input and define what will ship. Use
   exactly 35-degree orthographic elevation, consistent yaw across all eight
   compass headings, correct world scale. Ground artwork is low (nothing
   higher than ankle unless explicitly a depth-sorted prop), not top-down
   or over-saturated. Check visual acceptance criteria before painting.
2. **Geometry.** Use Blender/MPFB geometry when anatomy/weighted fit matters;
   Sculta for rigid form/parts; BoneDry for useful procedural motion tests.
   RootCause can provide natural geometry and actual skeletal wind motion;
   keep its generated guide, not an assumed final painted canopy.
   Keep live source, material assignments and neutral/action pose exports.
   Check body proportions, detailed shoulders/elbows/wrists/knees, fitted
   armor clearance, not a plastic mannequin. Validate actual evaluated
   skinned mesh, not just controller targets. For gait, calculate world
   movement vs stride/cycle time; alternating stance and flight, smooth
   heel/toe roll, stable contact during stance, modest body bob/lean,
   arm/pelvis counter-motion, exact loop closure and no jitter. Check actual
   raster sole contact after painting too. For other attacks, examine action
   dynamics, contact, recovery and silhouette at native game cadence.
3. **Guides.** Lock camera, origin and anchor for every heading/frame, preserve
   named mask/occlusion and dye layers. Render guides and independent
   motion evidence under the same camera. Compare all eight directions;
   catch silhouette, limb layering and equipment/trait regressions before
   costly paint.
4. **Paint.** Treat guide as geometry/pose, not the final look. Digital
   painting must respect matte/satin metal, rough stone, cloth, skin, leather,
   wood and other genuinely different surfaces. Keep coherent light and
   contrast without plastic sheen or baked Blender cast shadows; runtime
   contact shadow separate. Preserve shape, alpha, fixed registration, dyes
   and limb masks. Save accepted actual high-res RGBA layers and propagated
   full frames, not just a prompt, seed or screenshot. Generated pixels need
   independent edge and all-frame review; a future session cannot reproduce
   an accepted key from a text prompt alone.
5. **Pack.** Preserve native alpha/anchors, trim metadata and current atlas
   conventions; follow the existing style/process and asset finish paths.
   Validate native-scale silhouette/dye/occlusion/edges, loop seams, all
   headings/actions, memory and decoded texture cost. Keep source
   checkpoints separate from runtime; no .blend, optional tool or oversized
   source in shipped game resources.
6. **QA.** Owner visual acceptance on mobile-sized real-game preview, engine
   collision/anchors/traits/equipment and render order, name/readability,
   animation loop/movement speed and memory/phone regression checks. Real
   BroTown world (not retired map) with relevant local Worker. Run required
   full `node tools/dev/precheck.mjs`, hosted checks and verify actual
   deployment before claiming shipped. A hash checkpoint, standalone render,
   or successful tool lint alone is not an approval.

Checkpoint after every stage that is genuinely retained. A repeatable example
after actually writing the files (do not checkpoint empty placeholders):

```sh
python3 tools/art-pipeline/pipeline.py checkpoint --root "$ART_WORK" \
  --asset example-character-run --config asset.json --stage plan \
  --input source/provenance.json --output plan/acceptance.md
python3 tools/art-pipeline/pipeline.py checkpoint --root "$ART_WORK" \
  --asset example-character-run --config asset.json --stage geometry \
  --input plan/acceptance.md --output geometry/rig.blend --output geometry/motion.json
python3 tools/art-pipeline/pipeline.py resume --root "$ART_WORK" \
  --asset example-character-run --config asset.json
```

List all relevant files explicitly (repeat `--input`/`--output`); record
commands and actual measurement logs as outputs. The script hashes every
file, config, lock and previous stage record and atomically renames the record.
It rejects unsafe paths/symlinks, missing/changed inputs, skipped stages and
overwriting earlier artifact paths. If a stage has changed, deliberate
`--replace` records the new reviewed version and invalidates dependent
checkpoints. `resume` identifies the first missing/invalid stage (exit 2);
don't restart valid stages. Stage integrity is not art approval. Keep one
writer per asset, use a separate folder per candidate, and preserve older
accepted artifacts instead of overwriting them. No remote checkpoint upload
happens automatically.

After each costly accepted stage, save the complete private stage bundle to
durable authorized storage (including source project, exact input and output
bytes, config, lock/version copy, commands, license notes, and checkpoint
files). Verify the saved bundle's SHA256 and record its private retrieval
reference in the project handoff outside the public repo. Restore to a fresh
local folder, verify checksums and run `resume` before continuing. Local paths,
private storage IDs, credentials, paid-service data, user uploads and
unapproved sources never belong in this public repository. A persistent
manifest makes tools discoverable; durable bytes make art recoverable.

## Integration with the repo

Do not create a second registry for shipped art. For **authorized** source
and runtime files, use the existing `tools/assets/sources.json` (tracked source
assets, written by `node tools/assets/weights.mjs --write-sources`) and
`tools/assets/shipped.json` (runtime art, written by
`node tools/assets/shipped.mjs --write` / existing finish tool). The private
stage chain is just for authoring/recovery, not a runtime asset inventory.
Follow current repo art, source licensing, workflow and publication guidance.
Nothing in this optional pipeline runs in the normal client build, Worker,
session startup hook or deployment. Only invoke it when working on offline
art; a green tool check does not authorize publication, change game behavior
or replace full release tests.
