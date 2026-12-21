import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { execSync } from 'child_process';
import { readFileSync, readdirSync } from 'fs';
import { asciiOnly } from './tools/dev/ascii-only.mjs';
import { stripHtmlComments } from './tools/dev/strip-html-comments.mjs';   /* v2.3.5820 */
import { keepVersions } from './tools/assets/keepVersions.mjs';           /* v2.3.6741 */
import { wardrobeFiles } from './tools/assets/wardrobe.mjs';             /* v2.3.7437 */

const safeExec = (cmd) => {
  try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return ''; }
};

const pkg = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'));

/* v2.3.2328: WHICH SPRITES ACTUALLY HAVE A .webp TWIN, decided at build time.
   loadWebpOrPng() used to GUESS -- swap .png for .webp, request it, and fall
   back on error. Where the twin did not exist that costs a wasted round trip and
   an SPA-fallback body before the real image is even asked for; measured on one
   cold load (tools/qa/mp/mp-coldload.mjs), 49 such probes.
   That was tolerable while the twins were expected to exist for everything. They
   are not: optimize-sprites.mjs now REJECTS a twin that is not pixel-identical
   or not actually smaller, so "no twin" is a permanent, correct state for some
   files and the probe for them would be wasted on every load forever.
   A build-time scan is the race-free version of a manifest -- no extra fetch, no
   ordering problem against the preload, and it cannot disagree with the deploy
   because Pages builds from the same tree it serves. A stale set is safe BOTH
   ways: listed-but-missing falls back exactly as before, missing-but-present
   just loads the PNG. */
function scanWebpTwins(dir, base, out) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) scanWebpTwins(full, base, out);
    else if (e.name.toLowerCase().endsWith('.webp')) out.push('/' + path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const wardrobe = wardrobeFiles();
const WEBP_TWINS = scanWebpTwins(path.join(PUBLIC_DIR, 'sprites'), PUBLIC_DIR, []).sort();
const GIT_SHA = safeExec('git rev-parse --short HEAD') || 'nogit';
const GIT_DIRTY = safeExec('git status --porcelain') ? '+' : '';
const BUILD_TIME = new Date().toISOString().replace('T', ' ').slice(0, 16) + 'Z';
/* v2.3.3481: the 2026-10-19 UI review -- THE VERSION A PLAYER SEES.
   package.json's version is moved by hand and read 2.3.2324 on a v2.3.3439
   game (~1,150 tags without moving), so the door, the creator, the loading
   badge and every crash report named the same old number whatever deploy
   they came from.  The real number is in the commit titles (every merge
   carries its "(v2.3.N)"), so the one SHOWN is the newest v2.3.N in the last
   60 subjects, never below package.json's -- the session brief's own rule
   (tools/dev/session-brief.mjs; capture.mjs gameVersion) -- and package.json's
   when there is no git or no tagged title (a Pages build may clone shallow:
   HEAD alone, which can be an untagged "Add files via upload").  It cannot
   fail the build: safeExec answers '' on any error.
   A LABEL ONLY.  pkg.version stays __BUILD_VERSION__ / BUILD_INFO.version,
   because that is the `?v=` cache key on the door's and the creator's art:
   moved on every deploy, it would send every returning player for that art
   again after every merge. */
const GAME_VERSION = (() => {
  let hi = 0;
  const p = /^2\.3\.(\d+)$/.exec(String(pkg.version || ''));
  if (p) hi = +p[1];
  for (const m of safeExec('git log -60 --format=%s').matchAll(/\bv2\.3\.(\d+)\b/g)) hi = Math.max(hi, +m[1]);
  return hi ? '2.3.' + hi : String(pkg.version || 'dev');
})();
/* v2.3.3481: the commit a build is of, for the crash report: Cloudflare Pages
   names it (CF_PAGES_COMMIT_SHA, the whole sha), else git, else ''. */
const BUILD_COMMIT = String(process.env.CF_PAGES_COMMIT_SHA || '').trim().slice(0, 9)
  || safeExec('git rev-parse --short HEAD');

export default defineConfig({
  root: 'src',
  publicDir: '../public',
  plugins: [
    react(),
    {
      /* v2.3.7437: emit the wardrobe as individual, cacheable sprites.
         No archive download or unpacking happens on the player's device. */
      name: 'wardrobe-sprites',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.method !== 'GET' && req.method !== 'HEAD') return next();
          const url = req.url.split('?')[0];
          const bytes = wardrobe.get(url);
          if (!bytes) return next();
          res.setHeader('Content-Type', url.endsWith('.png') ? 'image/png' : 'application/json');
          res.setHeader('Content-Length', bytes.length);
          res.setHeader('Cache-Control', 'no-cache');
          res.end(req.method === 'HEAD' ? undefined : bytes);
        });
      },
      generateBundle() {
        for (const [address, source] of wardrobe) {
          this.emitFile({ type: 'asset', fileName: address.slice(1), source });
        }
      },
    },
    /* v2.3.6741 (card KEEP, PR 2): EVERY WRITTEN-OUT ADDRESS OF A SHIPPED
       FILE GETS ITS VERSION, at build: '/ui/x.png' -> '/ui/x.png?v=<the
       first 10 characters of the SHA-256 of its bytes>', a hand-kept `?v=`
       replaced, in the scripts, the style sheets and index.html alike (so a
       preload still matches its consumer, TRAPS §52).  Only a string that IS
       an address, whole, found by the syntax tree; the rest is listed, never
       guessed at (tools/assets/stamp.mjs says what and why).  So a changed
       picture's address changes, and a folder can later be kept a year
       (the card's rule 2, its PR 3).  Build only: `npm run dev` asks bare. */
    ...keepVersions({ extra: wardrobe }),
    {
      /* Replace __BUILD_VERSION__ / __BUILD_SHA__ tokens in index.html
         so the loading-screen badge tracks the current build instead
         of a hardcoded value that goes stale on every push. */
      name: 'inject-build-info-html',
      transformIndexHtml(html) {
        return html
          .replaceAll('__BUILD_VERSION__', pkg.version)
          /* v2.3.3481: the loading badge's number (see GAME_VERSION) */
          .replaceAll('__GAME_VERSION__', GAME_VERSION)
          .replaceAll('__BUILD_SHA__', GIT_SHA + GIT_DIRTY);
      },
    },
    {
      /* v2.3.5820 (card SEC2, the owner's outside audit of 2026-11-17): THE
         SHIPPED PAGE CARRIES NO HTML COMMENTS.  src/index.html's notes (the
         why of each line: owner quotes, file paths, old tags) went out to
         every visitor, ~2.5 KB of the first file a phone loads, and told a
         stranger how the build is laid out.  They stay in the source, where
         they are the project's memory; the build drops them.  The version
         badge is a <div>, not a comment, and stays.  Build only (`npm run
         dev` keeps them).  Safe as a plain pattern because index.html has
         no inline script and no "<!--" inside an attribute or a <style>:
         tools/guards/site-headers.test.mjs holds both, and builds the page
         through this function to prove nothing but comments goes. */
      name: 'strip-html-comments',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler: stripHtmlComments },
    },
    {
      /* v2.3.1718: emit dist/version.json so a RUNNING client can notice it
         is stale.  Cloudflare Pages revalidates index.html and Vite hashes
         every asset, so a reload always gets the new build — but a tab left
         OPEN across a deploy keeps executing the old bundle indefinitely, and
         no cache header can fix that.  On judging day four client deploys
         went out in an hour and a judge ended up on a build old enough to
         land in a different room, invisible to everyone with no error shown.
         This file is the thing the client polls to find out. */
      name: 'emit-version-json',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          /* v2.3.3481: `game`, the version a player is shown (GAME_VERSION);
             buildWatch reads only `sha`. */
          source: JSON.stringify({ sha: GIT_SHA + GIT_DIRTY, version: pkg.version, game: GAME_VERSION, time: BUILD_TIME }),
        });
      },
    },
    {
      /* v2.3.3703: THE NET UNDER `charset: 'ascii'` (below).  esbuild leaves a
         regular expression's characters as written, and ONE character past
         ASCII anywhere in a script makes the browser keep all of it two bytes
         a character (and Safari a second copy): ~4 MB of the page, ~8 on an
         iPhone.  So whatever is left is escaped here, after the minifier, and
         the build says where (tools/dev/ascii-only.mjs, its rules). */
      name: 'ascii-only-bundle',
      apply: 'build',
      generateBundle(_, bundle) {
        for (const f of Object.values(bundle)) {
          if (f.type !== 'chunk') continue;
          const r = asciiOnly(f.code);
          if (!r.n) continue;
          f.code = r.code;
          this.warn(`${f.fileName}: ${r.n} character(s) past ASCII escaped after the minifier (write them as \\uXXXX in the source)`);
        }
      },
    },
  ],
  /* v2.3.3703: THE GAME'S SCRIPT IS ALL ASCII.  Vite asks esbuild for utf8
     output; the game's words carry 1,589 characters past Latin-1 ("—", "·",
     "→", emoji), so the browser held its 3.8 million characters at two bytes
     each, 7.6 MB, where an all-ASCII script is one byte each -- and Safari
     shares an all-ASCII script's bytes with its text instead of decoding a
     second copy.  Escaped (`—`), every string is the same string.
     Measured: the memory check's `buffers` 21.9 -> 18.2 MB arriving in BroTown
     (docs/specs/ascii-script.md). */
  esbuild: { charset: 'ascii' },
  define: {
    /* The set loadWebpOrPng() consults instead of probing. See scanWebpTwins. */
    __WEBP_TWINS__: JSON.stringify(WEBP_TWINS),
    __BUILD_VERSION__: JSON.stringify(pkg.version),
    __BUILD_SHA__: JSON.stringify(GIT_SHA + GIT_DIRTY),
    __BUILD_TIME__: JSON.stringify(BUILD_TIME),
    /* v2.3.3481: the version shown and the commit, for display and the crash
       report only; __BUILD_VERSION__ stays the art's cache key */
    __GAME_VERSION__: JSON.stringify(GAME_VERSION),
    __BUILD_COMMIT__: JSON.stringify(BUILD_COMMIT),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    /* v2.3.2328: source maps OFF for the deployed build.  `sourcemap: true`
       emitted dist/assets/index-*.js.map at 11.95 MB -- 12% of a 98 MB Pages
       deploy, rebuilt and re-uploaded on every push, for a file no player ever
       fetches (a browser only requests a .map with devtools open).
       NOTHING IS LOST by dropping it, and that is worth stating plainly rather
       than dressing this up as a security fix: the repo is PUBLIC, so the map
       disclosed nothing that github.com does not.  And any deployed build can be
       symbolicated after the fact, exactly, because dist/version.json records
       the git sha it was built from:
         git checkout <sha> && npm run build -- --sourcemap
       reproduces the same bundle and its map.  crashTrap.js does not consult a
       map either -- it POSTs the raw stack string (crashTrap.js:66). */
    sourcemap: false,
    /* v2.3.2330: react + react-dom + pixi.js in their own chunk.  One 2.57 MB
       / 752 KB-gzip bundle meant every client deploy -- there were four in one
       hour on judging day -- invalidated all of it, including the ~1 MB of
       library code that had not changed in months.  Split, the vendor chunk's
       hash only moves when a dependency does, so a returning player's browser
       keeps it across deploys and re-downloads only the game. */
    rollupOptions: { output: { manualChunks: { vendor: ['react', 'react-dom', 'pixi.js'] } } },
  },
  server: {
    port: 3000,
    open: true,
  },
});
