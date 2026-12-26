/* Headless MULTIPLAYER harness — two real browsers against a real worker.
 *
 * v2.3.1609 (owner: "headlessly test all UI interactions in multiplayer
 * (trading, duel, party, etc)").
 *
 * WHY THIS IS POSSIBLE AT ALL, given the repo says otherwise.  CLAUDE.md states
 * the sandbox blocks npm install; that is stale — `npm install` succeeds for
 * both the client (147 pkgs) and server (wrangler + workerd), and
 * `wrangler dev --local` serves the REAL GameRoom Durable Object over a real
 * WebSocket on 127.0.0.1.  So these tests are not mocks: they drive the actual
 * React UI in Chromium, against the actual worker, over the actual wire
 * protocol.  Two independent browser CONTEXTS give two independent identities
 * (separate localStorage => separate bp_ passphrase), which is what the manual
 * `?guest=1` trick exists for.
 *
 * The client's own supported override points it at the local worker:
 *   window.BROTOWN_WS_URL = 'ws://127.0.0.1:PORT'
 * set via addInitScript, so no source change is needed to test.
 *
 * ISOLATION.  Each run gets its own --persist-to directory, so a test can never
 * inherit another run's Durable Object state (player inventories, clan rosters,
 * market orders).  Without that, "trade succeeded" could pass because a
 * previous run left the gold behind.
 *
 * Assertions read window._gameState, the client's own exposed handle, so a
 * check can look at real game state rather than guessing from pixels — but the
 * ACTIONS go through the DOM, because the point is testing the UI.
 */
import { chromium } from 'playwright';
import zlib from 'node:zlib';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile, cp, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { QUEST_REWARDS as _QR, QUEST_FIRST as _QF } from '../../../server/src/data.js';   /* v2.3.3525: FIRST_LAND */
import { OLD_MAP_LEGACY, oldMapRefusal, OLD_MAP_STAMP_ID, stampOn, stampOff } from './oldMap.mjs';   /* v2.3.3552: the old map is retired */
import { TEST_LANE, laneParts, withLane as _withLane, profileLane } from '../lane.mjs';   /* v2.3.5223: every page names its lane (card O PR 3) */
import { applyProfile } from '../profiles.mjs';
import { rendererEnv } from './renderer.mjs';   /* v2.3.6426: the renderer a test's browser draws with (card CK-renderer) */
import { oneBroLive, oneBroNavId, oneBroNavSel } from '../../../src/game/oneBro.js';   /* v2.3.6932: Bro's button (card OG part 12) */   /* v2.3.5860: BT_QA_PROFILE (card O2 PR 1) */
/* v2.3.5860 (card O2 PR 1): BT_QA_PROFILE=<name> (budget-android, hotel-laptop)
   writes its knobs -- BT_QA_CPU_THROTTLE and BT_QA_SLOW -- before anything
   below reads them, and plays its lane on every page; an unknown name throws
   here, so the run stops before anything boots (tools/qa/profiles.mjs). */
export const PROFILE = applyProfile(process.env);
if (PROFILE) console.log(`  profile ${PROFILE.name}: ${PROFILE.say} (BT_QA_CPU_THROTTLE=${process.env.BT_QA_CPU_THROTTLE}, BT_QA_SLOW=${process.env.BT_QA_SLOW}, lane=${PROFILE.lane})`);

/* ═══ v2.3.3552: WHICH SCENARIO IS RUNNING ═══
   run.mjs says, so newPlayer can refuse a scenario that would play the
   retired old map by accident (oldMap.mjs).  null outside run.mjs (a probe
   or shot script run by hand), where it only warns. */
let _scenario = null;
/* v2.3.5223 (card O PR 3): the scenario's LANE (its module's `export const
   lane`) and whether it asks for the governor (`export const govern = true`):
   every page newPlayer opens carries `lane=<it>` (and `govern=1`), so no test
   meets a lane or a rung by accident of the box (tools/qa/lane.mjs).  A page
   opened with no scenario (a script of its own) plays the `full` lane. */
let _lane = profileLane(TEST_LANE, PROFILE), _govern = false;   /* v2.3.5860: a profile's lane */
export function setScenario(name, opts) {
  _scenario = name || null;
  const o = opts || {};
  _lane = profileLane(name && o.lane ? o.lane : TEST_LANE, PROFILE);   /* v2.3.5860: a profile plays its own lane */
  _govern = !!(name && o.govern);
}
/** v2.3.5223: the game's address with this scenario's lane on it -- for a
 *  scenario that opens the game's page itself (not through newPlayer). */
export function withLane(url) { return _withLane(url, _lane, _govern); }
/* v2.3.6932 (card OG part 12): Bro's rail button as the page draws it, by the page's own rule (oneBro.js
   oneBroNavSel): under the former look (`ui2=0`) the one Bro tab's [data-nav="dashboard"], unless `onebro=0`;
   under the new frame (newPlayer's default `ui2=1`) the Menu's [data-nav="hero"].  `query`: the page's address. */
export function broNav(query = '', { lookDefault = false } = {}) {
  const q = String(query || '').replace(/^\?/, '');
  const frame = /(?:^|&)ui2=0(?:&|$)/.test(q) ? false : /(?:^|&)ui2=1(?:&|$)/.test(q) ? true : !lookDefault;
  const live = oneBroLive(frame, '?' + q);
  return { id: oneBroNavId(live), sel: oneBroNavSel(live) };
}
/* v2.3.5223: every page of the game the browser LOADED in this scenario (a
   navigation, not a history rewrite): run.mjs fails one with no lane */
const _loaded = [];
/** run.mjs: the game's pages loaded since the last ask (their addresses). */
export function takeLoadedPages() { return _loaded.splice(0); }
function _watchLoads(page) {
  if (!page || page.__btLaneWatched) return;   /* browser.newPage may make its context through newContext: once a page */
  try {
    page.__btLaneWatched = true;
    page.on('request', (r) => {
      try { if (r.isNavigationRequest() && r.frame() === page.mainFrame()) { const u = r.url(); if (/^https?:\/\/[^/]+\/(?:index\.html)?(?:[?#]|$)/.test(u)) _loaded.push(u); } } catch (e) { /* not the page's own */ }
    });
  } catch (e) { /* a page without events: the scenario's own words stand */ }
}
const _oldMapWarned = new Set();

/* ═══ v2.3.3525: THE LAND THE FIRST QUEST OPENS ═══
 * In the old lands (`trial=off`, every scenario's default) a land opens when
 * the quest that names it is taken (QUEST_ZONE_GATE, movement.js), and the
 * checks that walk into "the land the first quest opens" took tut_1 and walked
 * to Frost Ridge.  The tour (data.js QUEST_REWARDS tut_1's header) put the
 * slimes first, so tut_1 names the Verdant Wilds now.  Read off the worker's
 * own table, so the next reorder moves these checks with it. */
export const FIRST_LAND = (_QR[_QF] && _QR[_QF].objective && _QR[_QF].objective.zone) || 'verdant';

/* v2.3.1729: derived from this file's own location, not hardcoded to the
   dev sandbox's /home/user/GameDev.  The absolute path made the whole mp
   harness unrunnable anywhere else — including CI, which is why the one
   scenario that catches "a new player cannot play the game" had never run
   there.  harness.mjs lives at tools/qa/mp/, so the repo root is three up. */
export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/* ═══ v2.3.3315: THE WHEEL THE LOCAL WORKER PLAYS ═══
   The owner chose a Wheel five times longer ("Rebuild for 5x"): the worker
   plays it unless its kill switch says the short one, and its size is the
   live spawn table's (server/src/wheelspawns.js WHEEL_LONG; the short one's
   is wheelspawns1.js).  A scenario's spot -- the way in, a land's stretch, a
   river by the Mill Bridge -- is worked out from it here, never a short-
   Wheel number (TRAPS: a hard-copied coordinate is a second source of truth,
   v2.3.2626 below).  Everything it reads is cheap at either size: the plan's
   features and a blueprint of a small rectangle (layout.js), never the whole
   map, which the long Wheel is too big for (~600 MB).
     long     the size (1 or 5)
     cx, cy   the Wheel's middle, game px; arrival, by the town square
     shift    the long Wheel's middle less the short one's: the hub, the town
              and the commons are the same ground there, moved by this
     along(land, t, side)  the middle of tier `t` (2 = levels 6-10) on a
              land's spoke, `side` game px to its right (looking out)
     classAt(x, y)  the blueprint's class there (layout.js C)
     map()    the minimap's facts (wheelmap.js), as the ground worker gives them */
let _wheelGeom = null;
export async function wheelGeom() {
  if (_wheelGeom) return _wheelGeom;
  const sp = await import(REPO + '/server/src/wheelspawns.js');
  const { wheelSized } = await import(REPO + '/public/tools/world/plan.js');
  const { wheelInfo } = await import(REPO + '/public/tools/world/core/wheel.js');
  const L = await import(REPO + '/public/tools/world/core/layout.js');
  const long = sp.WHEEL_LONG || 1, plan = wheelSized(long), W = wheelInfo(plan);
  const [cx, cy] = sp.WHEEL_CENTRE;
  const sq = plan.wheel.zonePx / W.Z;                  /* game px a square */
  const F = L.planFeatures(plan), WPA = plan.worldPxPerArtPx, cellG = F.S * WPA;
  const along = (id, t, side = 0) => {
    const s = W.byId[id], r = W.tierMid(t) * sq;
    return { x: Math.round(cx + s.ux * r - s.uy * side), y: Math.round(cy + s.uy * r + s.ux * side) };
  };
  const classAt = (x, y) => {
    const bx = Math.floor(x / cellG), by = Math.floor(y / cellG);
    const bp = L.buildBlueprint(plan, { x: bx, y: by, w: 1, h: 1 });
    return bp.cls[0];
  };
  const map = async () => {
    const { wheelMap } = await import(REPO + '/public/tools/world/core/wheelmap.js');
    return wheelMap(plan, { w: F.bw, h: F.bh, scale: F.S, x0: F.x0, y0: F.y0, wheel: F.W, regionIds: F.regionIds,
      pois: F.pois, routes: F.routes, lots: F.lots, decks: F.decks });
  };
  _wheelGeom = { long, cx, cy, arrival: { x: cx, y: cy + 288 }, shift: cx - 21504, along, classAt, map,
    plan, W, F, WPA, cellG, C: L.C, buildBlueprint: L.buildBlueprint };
  return _wheelGeom;
}

/* ═══ v2.3.2626: A DOOR IS WHERE THE DATA SAYS IT IS ═══
   Six scenarios each carried their own copy of `const STORE_DOOR = {x:1290,
   y:855}`, hand-copied from worldProps.js.  Moving the auction house onto the
   plaza turned all six red at once -- 67 assertions -- and every one of them
   was the test standing on empty cobble 300px from a building that works.

   A hard-copied coordinate is a second source of truth for a position that
   already has one, so read the real table instead.  `+55` is the standing
   spot: south of the prop's ground line, inside the 95px prompt radius that
   buildingPropNear uses, which is the same offset mp-townbuildings derives
   its doors with.

   Scenarios import this at module scope; worldProps.js is plain data with no
   browser globals, so importing it in node is safe. */
export async function doorOf(id, dy = 55) {
  const m = await import(REPO + '/src/data/worldProps.js');
  const p = m.propsForZone('town').find((q) => q.id === id);
  if (!p) throw new Error('no town prop with id ' + id);
  /* The naive answer -- straight down from the prop's ground line -- is not
     always somewhere you can STAND.  lamp-plaza-e's footprint covers the cell
     55px below the auction house's anchor, so a scenario aimed there walks
     into a lamp post and reports "the door does not work".  So read the same
     grid the game reads (town_v17.walk.json with every prop footprint stamped
     on, exactly as stampPropFootprints does it) and return the closest
     walkable cell to that ideal spot, still inside buildingPropNear's 95px. */
  /* v2.3.2628: the zone's size is READ, not repeated.  These were literal
     52 and 55, so when town grew to 68x72 this helper went on mapping world
     px onto the walk grid with the old box: every door landed on the wrong
     cell and the auction house's came out on the cliff, which surfaced as
     "no walkable cell within the prompt radius" rather than as anything
     about a resize.  The grid is normalised to the map, so reading w/h is
     all it takes to follow the zone. */
  const TILE = 32;
  const { ZONES } = await import(REPO + '/src/data/zones.js');
  const mw = ZONES.town.w * TILE, mh = ZONES.town.h * TILE;
  let raw;
  try {
    raw = JSON.parse(await readFile(REPO + '/public/maps/town_v17.walk.json', 'utf8'));
  } catch (e) {
    return { x: p.x, y: p.y + dy };                       /* no mask: old behaviour */
  }
  const gw = raw.width, gh = raw.height;
  const grid = raw.grid.map((r) => (typeof r === 'string' ? [...r].map((c) => c !== '0') : r.map(Boolean)));
  for (const q of m.propsForZone('town')) {
    const f = m.propFootprint(q);
    if (!f) continue;
    for (let gy = Math.max(0, Math.floor(f.y0 * gh / mh)); gy <= Math.min(gh - 1, Math.floor(f.y1 * gh / mh)); gy++)
      for (let gx = Math.max(0, Math.floor(f.x0 * gw / mw)); gx <= Math.min(gw - 1, Math.floor(f.x1 * gw / mw)); gx++)
        grid[gy][gx] = false;
  }
  const want = { x: p.x, y: p.y + dy };
  let best = null;
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      if (!grid[gy][gx]) continue;
      const wx = Math.round((gx + 0.5) * mw / gw), wy = Math.round((gy + 0.5) * mh / gh);
      if (Math.hypot(wx - p.x, wy - p.y) >= 90) continue;          /* must raise the prompt */
      const d = Math.hypot(wx - want.x, wy - want.y);
      if (!best || d < best.d) best = { d, x: wx, y: wy };
    }
  }
  if (!best) throw new Error('no walkable cell within the prompt radius of ' + id);
  return { x: best.x, y: best.y };
}
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.map': 'application/json', '.m4a': 'audio/mp4',
  '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

/* ── static server for dist/ ───────────────────────────────────────────── */
export async function serveDist(port) {
  /* v2.3.2078: overridable, so a verification run can be pointed at a
     SECOND build while a long sweep is still serving dist/.  Files are read
     per request here, so rebuilding dist/ under a running batch hands its
     in-flight scenarios truncated bundles and fails them for a reason that
     has nothing to do with the code under test.
       QA_DIST=dist-verify node tools/qa/mp/run.mjs petdraw
     Unset, this is exactly what it always was. */
  const DIST = process.env.QA_DIST
    ? (process.env.QA_DIST.startsWith('/') ? process.env.QA_DIST : join(REPO, process.env.QA_DIST))
    : join(REPO, 'dist');
  /* v2.3.1646 FIX: read FIRST, write once.  The old shape wrote the 200
     header and then read inside the same try, so any failure after the
     header — a client that had already gone away mid-response, most
     often — fell into the catch and called writeHead a second time.  That
     throws ERR_HTTP_HEADERS_SENT out of an async request handler, which
     is unhandled and takes the whole node process with it: a suite run
     died at the arena scenario this way with 106 assertions passed and no
     summary, which reads exactly like a product failure and is not one.
     Reading before writing means the fallback decision is made while no
     bytes have been committed, and headersSent guards the last resort. */
  const srv = createServer(async (q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    let body = null;
    let type = MIME[extname(p)] || 'application/octet-stream';
    /* v2.3.1829: /src-art/* serves tools/gear/src-art — the PRISTINE art a
       generator was run against.  It does not ship, and it is not in dist,
       so a scenario that wants to prove "the tool changed only what it
       claimed to change" has no other way to see the before.  Read-only and
       path-guarded: a scenario is trusted, a traversal out of the folder is
       not. */
    if (p.startsWith('/src-art/')) {
      const rel = p.slice('/src-art/'.length);
      const base = join(REPO, 'tools/gear/src-art');
      const full = join(base, rel);
      if (full.startsWith(base)) {
        try { body = await readFile(full); } catch { body = null; }
      }
      try {
        if (s.headersSent) return;
        if (!body) { s.writeHead(404); return s.end('no'); }
        s.writeHead(200, { 'content-type': type });
        return s.end(body);
      } catch { return; }
    }
    try {
      body = await readFile(join(DIST, p));
    } catch {
      /* SPA fallback */
      try {
        body = await readFile(join(DIST, 'index.html'));
        type = 'text/html';
      } catch { body = null; }
    }
    try {
      if (s.headersSent) return;
      if (body === null) { s.writeHead(404); s.end(); return; }
      /* v2.3.3073: a byte range, as the real host (Cloudflare Pages) serves one.
         Only a media element asks for ranges; answered with the whole file, it
         takes the file for an endless stream it cannot seek in (duration
         Infinity) -- not what a phone gets, and the streamed music
         (mp-musicstream) seeks and loops on the real host's answers. */
      const rm = q.headers.range && /^bytes=(\d*)-(\d*)$/.exec(String(q.headers.range).trim());
      if (rm && body.length && (rm[1] !== '' || rm[2] !== '')) {
        const n = body.length;
        let a = rm[1] === '' ? Math.max(0, n - Number(rm[2])) : Number(rm[1]);
        let b = rm[1] === '' || rm[2] === '' ? n - 1 : Math.min(n - 1, Number(rm[2]));
        if (!(a <= b) || a >= n) { s.writeHead(416, { 'content-range': `bytes */${n}` }); s.end(); return; }
        s.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${n}`, 'content-length': b - a + 1 });
        s.end(body.subarray(a, b + 1));
        return;
      }
      /* v2.3.4400: the ground's pictures may be kept, as the real host says
         (public/_headers: a year, immutable -- the worker asks for each at
         ?v=<its manifest's date> and lets go of the file itself after a few,
         counting on the browser's own cache to hand it back).  Without this
         every picture let go was downloaded AGAIN here, which no phone does. */
      const keep = p.startsWith('/world/ground/') && /\.png$/.test(p) ? { 'cache-control': 'public, max-age=31536000, immutable' } : null;
      /* v2.3.4400: a thin connection for some of the files (slowSend below) */
      if (_slow && p.startsWith(_slow.prefix)) {
        s.writeHead(200, { 'content-type': type, 'content-length': body.length, ...keep });
        slowSend(s, body);
        return;
      }
      s.writeHead(200, { 'content-type': type, ...keep });
      s.end(body);
    } catch { /* client vanished mid-write; nothing left to say */ }
  });
  await new Promise((r) => srv.listen(port, r));
  return srv;
}

/* ═══ v2.3.4400: A THIN CONNECTION, FOR THE FILES A VISITOR HAS NEVER SEEN ═══
 * The judges at the expo played on computers that had never opened the game,
 * on the venue's one connection: every ground picture (0.25-0.5 MB) came down
 * that line the first time it was walked onto, where the owner's own phone
 * reads them from its cache (public/_headers: kept a year).  This box serves
 * dist/ from its own disk in a millisecond, so no scenario ever saw a slow
 * download.  BT_QA_SLOW=<path prefix>:<KB a second>[:<ms before the first
 * byte>] sends every file under the prefix down ONE shared line of that
 * width, e.g. BT_QA_SLOW=/world/ground/:150:300; a scenario switches it on
 * for one part with H.slowLine (mp-desksmooth).  Unset: nothing changes. */
const _slowOf = (spec) => {
  const m = /^(\/[^:]*):(\d+)(?::(\d+))?$/.exec(spec || '');
  return m ? { prefix: m[1], bps: Number(m[2]) * 1024, wait: Number(m[3]) || 0 } : null;
};
let _slow = _slowOf(process.env.BT_QA_SLOW);
/** The thin line switched on (`'/world/ground/:150:200'`) or off (null) while
 *  a run is going: a scenario plays one part on it and puts it back. */
export function slowLine(spec) { _slow = spec ? _slowOf(spec) : _slowOf(process.env.BT_QA_SLOW); return _slow; }
const _slowLine = [];   /* responses sharing the line, each { s, body, at } */
let _slowTimer = null;
function slowSend(s, body) {
  const line = _slow;
  const job = { s, body, at: 0, from: Date.now() + line.wait, bps: line.bps };
  s.on('close', () => { job.at = body.length; });
  _slowLine.push(job);
  if (_slowTimer) return;
  const STEP = 50;
  _slowTimer = setInterval(() => {
    const now = Date.now();
    const live = _slowLine.filter((j) => j.at < j.body.length && now >= j.from);
    /* the line's width shared by everything on it this step */
    const each = live.length ? Math.max(1, Math.floor(live[0].bps * STEP / 1000 / live.length)) : 0;
    for (const j of live) {
      const b = Math.min(j.body.length, j.at + each);
      try { j.s.write(j.body.subarray(j.at, b)); } catch { j.at = j.body.length; continue; }
      j.at = b;
      if (b >= j.body.length) { try { j.s.end(); } catch { /* gone */ } }
    }
    for (let i = _slowLine.length - 1; i >= 0; i--) if (_slowLine[i].at >= _slowLine[i].body.length) _slowLine.splice(i, 1);
    if (!_slowLine.length) { clearInterval(_slowTimer); _slowTimer = null; }
  }, STEP);
}

/* ── the worker ────────────────────────────────────────────────────────── */
/* SEEDING USES THE SHIPPED OPERATOR SURFACE, not a test backdoor.  A freshly
 * created player owns nothing, so "the trade settled" is unprovable without
 * putting gold on one side first.  server/src/admin.js already exposes
 * POST /api/admin/grant behind ADMIN_KEY, routed into this very GameRoom, and
 * it credits through _creditPlayer — the same idempotent path the market, mail
 * and duel payouts use.  Passing the key as a dev var means the tests seed
 * players the way the owner would, through reviewed production code. */
export const ADMIN_KEY = 'brotown-headless-qa';

/** Ask the OS for a port nobody is using.
 *  Fixed ports made a failed run poison the next one: a leaked wrangler still
 *  holding 8791 crashed the following run before a single assertion ran, and
 *  the error ("Address already in use") pointed at the machine rather than at
 *  the test. */
export async function freePort() {
  const { createServer: net } = await import('node:net');
  return new Promise((res, rej) => {
    const s = net();
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
}

/* v2.3.3980: `opts.cwd` runs another copy of the worker (a git archive of an
   older commit: mp-greatswordcopper plays a deploy, the old worker then this
   one), and `opts.state` a storage folder that outlives it (stopWorker's
   `keepState`), so the second worker reads what the first one saved. */
export async function startWorker(port, opts = {}) {
  const state = opts.state || await mkdtemp(join(tmpdir(), 'bt-wrangler-'));
  /* detached: npx spawns `sh -c wrangler` which spawns node which spawns
     workerd.  Killing the pid we hold leaves the whole tail running — three
     stray processes and a held port per run, which after a few runs is a
     machine that can no longer start a worker.  Its own process GROUP is the
     only handle that reaches all of them. */
  /* v2.3.3208: BT_NO_TRACE=1 turns wrangler's own local tracing off (TRAPS
     §168: it made every message ~5x dearer and froze a room of ~95) -- for a
     crowd scenario (mp-crowdbots) whose room must hold 110 bots.  Opt-in, so
     every other scenario keeps the worker it was written against. */
  const env = process.env.BT_NO_TRACE === '1'
    ? Object.assign({}, process.env, { X_LOCAL_OBSERVABILITY: 'false', X_LOCAL_EXPLORER: 'false' })
    : process.env;
  /* v2.3.3240: BT_MAX_PLAYERS=N runs a COPY of server/ with the player cap
     set to N (load.mjs serverCopy's way), for a crowd scenario past the
     shipped cap (mp-crowdbots).  The repo's own server/ is never edited. */
  let cwd = opts.cwd || join(REPO, 'server');
  if (!opts.cwd && +process.env.BT_MAX_PLAYERS > 0) {
    const dir = await mkdtemp(join(tmpdir(), 'bt-crowd-server-'));
    await cp(join(REPO, 'server', 'src'), join(dir, 'src'), { recursive: true });
    for (const f of ['wrangler.toml', 'package.json']) await cp(join(REPO, 'server', f), join(dir, f));
    const f = join(dir, 'src', 'index.js');
    const src = await readFile(f, 'utf8');
    if (!/this\.MAX_PLAYERS = \d+;/.test(src)) throw new Error('harness: MAX_PLAYERS not found in server/src/index.js');
    await writeFile(f, src.replace(/this\.MAX_PLAYERS = \d+;/, `this.MAX_PLAYERS = ${+process.env.BT_MAX_PLAYERS};`));
    cwd = dir;
  }
  /* v2.3.3275: BT_WRANGLER_VARS="K=V,K=V" passes more --var pairs to the
     worker (mp-verify starts one with the account check's keys and a stand-in
     verifier's address).  Read at spawn, so a scenario that starts its own
     worker sets it just before and clears it after. */
  const extraVars = String(process.env.BT_WRANGLER_VARS || '').split(',').map((s) => s.trim()).filter(Boolean)
    .flatMap((kv) => { const i = kv.indexOf('='); return i > 0 ? ['--var', kv.slice(0, i) + ':' + kv.slice(i + 1)] : []; });
  /* v2.3.3280: --local-upstream keeps the worker's request.url on 127.0.0.1.
     wrangler.toml's custom-domain route (api.brotown.net, v2.3.3142) is
     otherwise what local mode puts in request.url, and since v2.3.3274 the
     worker makes a room of any name only on a local host (flood.js
     roomNameFor): every scenario with its own `?room=` was "no such room"
     and its first socket an error (TRAPS §181). */
  const proc = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--local',
    '--ip', '127.0.0.1', '--local-upstream', `127.0.0.1:${port}`,
    '--persist-to', state, '--var', `ADMIN_KEY:${ADMIN_KEY}`, ...extraVars], {
    cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  });
  let log = '';
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(3000) });
      if (res.status) return { proc, state, port, log: () => log };
    } catch { /* not up yet */ }
  }
  killTree(proc);
  throw new Error('worker did not start in 90s:\n' + log.slice(-1500));
}

function killTree(proc) {
  try { process.kill(-proc.pid, 'SIGKILL'); } catch { /* group already gone */ }
  try { proc.kill('SIGKILL'); } catch { /* already gone */ }
}

export async function stopWorker(w, { keepState = false } = {}) {
  if (!w) return;
  killTree(w.proc);
  if (keepState) return;   /* v2.3.3980: the next worker reads it (startWorker opts.state) */
  try { await rm(w.state, { recursive: true, force: true }); } catch { /* best effort */ }
}

/* ── a player ──────────────────────────────────────────────────────────── */
/* v2.3.1768: `viewport` is optional and defaults to what every scenario got
   before it existed, so nothing that omits it changes.  Added for the
   desktop-vs-phone comparison, where the WINDOW SIZE is the variable under
   test — the alternative was hand-rolling a context in the scenario, which
   duplicates the init script, the console capture and the name plumbing
   enterWorld needs (and that duplicate is how mp-desktopbox first failed:
   page.fill got an undefined name). */
/* v2.3.1796: `touch` emulates a PHONE, and it is not cosmetic.  game.css
   hides every touch control behind `@media (pointer:fine) { display:none }`,
   and a Playwright context is pointer:fine by default — so a scenario that
   measures a joystick on the default context measures a 0x0 box and quietly
   proves nothing.  (That is exactly how the first run of mp-questcoach
   "passed" three assertions about marks that were never drawn.)  isMobile
   flips the emulated pointer to coarse and turns on the meta viewport, which
   together are the closest this harness gets to the primary platform. */
export async function newPlayer(browser, { name, wsPort, webPort, guest = false, viewport, touch = false, phrase = null, dpr = null, init = null, chestOffer = false, nmlOnce = false, query = '', world = null, host = 'localhost', device = null, wide = false, lookDefault = false }) {
  /* ═══ v2.3.3552: THE OLD MAP IS RETIRED -- NEVER PLAYED BY ACCIDENT ═══
     The owner: "Hold on you're in the old map (this was retired).  You keep
     making that mistake so flag it in a way you won't accidentally do that
     anymore."  `world: 'wheel'` is the world; `world: 'old'` the retired map
     on purpose; no `world` only for a scenario on oldMap.mjs's frozen list.
     Checked BEFORE a browser context is made, so a refused scenario costs
     nothing and says why at once. */
  if (world != null && world !== 'wheel' && world !== 'old') {
    throw new Error(`newPlayer: world must be 'wheel' (the world) or 'old' (the retired map), not ${JSON.stringify(world)}`);
  }
  const _trialNamed = /(?:^|&)trial=/.test(query);
  if (world == null && !_trialNamed) {
    if (_scenario && !OLD_MAP_LEGACY.has(_scenario)) throw new Error(oldMapRefusal(_scenario));
    const key = _scenario || '(no scenario)';
    if (!_oldMapWarned.has(key)) {
      _oldMapWarned.add(key);
      console.log(`   [old map] ${key} plays the RETIRED old map (no \`world\`): move it to world: 'wheel' when you touch it`);
    }
  }
  const _oldMap = world === 'old' || (world == null && !_trialNamed) || /(?:^|&)trial=off(?:&|$)/.test(query);
  const ctx = await browser.newContext(Object.assign(
    { viewport: viewport || { width: 1000, height: 780 } },
    touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : null,
    /* v2.3.1906: opt-in higher backing-store resolution, for scenarios that
       have to LOOK at the figure. The player is ~40 CSS px tall on a phone
       viewport; at dpr 2 a shoulder — or a hand (v2.3.1914, which arrived at
       the identical option independently) — is a handful of pixels. Layout is
       unchanged, only the capture resolution moves. */
    dpr ? { deviceScaleFactor: dpr } : null,
  ));
  const page = await ctx.newPage();
  /* v2.3.3321: BT_QA_CPU_THROTTLE=<rate> runs every page that much slower
     (Chromium's own CPU throttle), to see a check as a slow phone -- or this
     box on a busy day -- sees it: mp-staffcast's timing checks passed on a
     quiet box and failed in the sweep, and only a slowed page tells a check
     that measures the game from one that measures the frame rate. */
  const _thr = Number(process.env.BT_QA_CPU_THROTTLE);
  if (_thr > 1) {
    const _cdp = await ctx.newCDPSession(page).catch(() => null);
    if (_cdp) await _cdp.send('Emulation.setCPUThrottlingRate', { rate: _thr }).catch(() => {});
  }
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') { logs.push(`console ${m.text().slice(0, 200)}`); _noteRenderThrow(name, m.text()); } });
  page.on('pageerror', (e) => logs.push(`pageerror ${String(e).slice(0, 200)}`));
  await page.addInitScript((p) => { window.BROTOWN_WS_URL = `ws://127.0.0.1:${p}`; }, wsPort);
  /* v2.3.2272: ARM THE PER-FRAME PROBES, for every scenario, here.
     __btMonScales / __btMonHit / __btPeerShield / __btPeerSword used to be
     written by the shipped render loop unconditionally -- an allocation per
     entity per frame into id-keyed maps that were never pruned, plus several
     getChildIndex scans per peer -- which was one of the accumulations behind
     the owner's "slows down after playing for a while".  The writes are now
     gated on this flag so a real player never pays for them.
     It is armed in the HARNESS rather than in the five scenarios that read
     them (mp-feel, mp-windup, mp-slimeburst, mp-peershield, mp-peersword)
     because a scenario that forgets would not fail loudly -- it would read an
     empty store and report the FEATURE as broken.  One arm, no scenario
     changes, and nothing here stubs game code: the probes report what the
     renderer actually wrote either way. */
  await page.addInitScript(() => { window.__btProbe = true; });
  /* v2.3.2823: the daily chest's login window (ChestReveal.jsx) opens over the
     middle of the screen on every first join of the day -- i.e. on every
     headless player.  Held back for every scenario but the ones that test it,
     or anything that reads pixels or clicks mid-screen is looking at a chest. */
  if (!chestOffer) await page.addInitScript(() => { window.__btNoChestOffer = true; });
  /* v2.3.3825: No man's land's explainer coming up by itself near the line
     (game/nmlExplainOnce.js) is a window over the middle of the screen on
     every new character's first walk out -- held back for every scenario but
     the one that tests it (mp-nmlonce), as the chest's is */
  if (!nmlOnce) await page.addInitScript(() => { window.__btNoNmlOnce = true; });
  /* v2.3.1814: `phrase` seeds this context's Login Key BEFORE first paint, so
     a scenario can arrive as an EXISTING character.  It has to be an init
     script rather than a post-load write: the boot check that decides which
     pre-game screen to show runs on mount, and a key written after that has
     already missed its own question. */
  if (phrase) {
    await page.addInitScript((ph) => {
      try { localStorage.setItem('bt_passphrase', ph); } catch (e) {}
    }, phrase);
  }
  /* ═══ v2.3.3344: ...AND THAT CHARACTER'S DEVICE ═══
     A character's key works only on the devices it is played on
     (server/src/devicelock.js), and a new browser context is a new device: it
     makes its own `bt_device` token.  So a scenario that brings a character
     back in a second context -- meaning "the same player, a fresh tab" -- is
     given the device token that key's first context had: one made from the
     key, the same in every context seeded with it.  `device` overrides: a
     string is that token, 'fresh' leaves the page to make a random one (a
     NEW device, as a player typing their key on another phone).  A context
     with no `phrase` is untouched unless `device` names a token. */
  const devTok = device && device !== 'fresh' ? String(device)
    : (phrase && device !== 'fresh' ? 'qa' + devTokenOf(phrase) : null);
  if (devTok) {
    await page.addInitScript((d) => {
      try { if (!localStorage.getItem('bt_device')) localStorage.setItem('bt_device', d); } catch (e) {}
    }, devTok);
  }
  /* v2.3.2039: `init` is arbitrary JS run before the bundle does. It exists
     for scenarios that must stand in for a BROWSER API the sandbox cannot
     provide -- mp-chatcompose replaces webkitSpeechRecognition, which needs a
     microphone and a recognition backend that headless Chromium has neither
     of. It has to run pre-load, not post-load: modules that read a global at
     module scope (ChatBubble resolves SpeechRec once, at import) have already
     looked by the time the page is interactive.

     Use it ONLY for platform APIs. Stubbing our own code here would let a
     scenario pass by replacing the thing it claims to test. */
  /* ═══ v2.3.2712: EVERY SCENARIO PLAYS AT NOON ═══
     Time of day (src/game/timeOfDay.js) follows the wall clock, so without
     this the same scenario would read different pixels at 3pm and at dusk --
     firetrail's "is the fire painted on the ground" colour test failed the
     first time it ran at golden hour.  So the harness pins the hour to plain
     day and turns the drifting air (cloud shadows, fog, motes) off: they are
     decoration, and a pixel test must not depend on where a cloud happened to
     be.  mp-worldfx, the scenario ABOUT the weather, sets both back itself. */
  /* v2.3.2888: the tutorial's 20s gap between pop-ups (onboardingPace.js)
     would make every coach scenario wait minutes; scenarios run at the old
     2.6s, and mp-a2hs checks the real gap by clearing this. */
  await page.addInitScript(() => { window.__btTod = 'day'; window.__btAmbienceOff = true; window.__btCoachGapMs = 2600; });
  if (init) await page.addInitScript(init);
  /* v2.3.2927: `query` -- extra URL params (e.g. 'bladesoft=0') for scenarios that compare a URL switch */
  /* v2.3.2990: the Wheel is the world now, and you start in its Brotown
     (src/game/wheelHome.js).  The suite was written for the old one, so a
     scenario that asks for nothing still plays the old World View, standing
     in today's town (`trial=off&nospawn`); one that names a trial still walks
     down town's stairs itself (`nospawn`); and `world: 'wheel'` plays the
     game exactly as a player gets it. */
  const _world = world === 'wheel' ? '' : (world !== 'old' && /(?:^|&)trial=/.test(query)) ? 'nospawn' : 'trial=off&nospawn';
  /* v2.3.3447: BT_QA_QUERY -- params added to EVERY page, after the
     scenario's own (which win where the game reads the first), to run any
     scenario with a switch on: `BT_QA_QUERY=onebatch=1` draws with the one
     program on this box's software renderer, which keeps the three
     (paletteTex.js oneBatchChoice, TRAPS §225) */
  const _env = String(process.env.BT_QA_QUERY || '').replace(/^[?&]+/, '');
  /* ═══ v2.3.3687: A COMPUTER'S PAGE IS THE UPRIGHT COLUMN UNLESS ASKED ═══
     A computer plays the sideways layout now (src/ui/deskWide.js): the pages
     a column at one edge, the controls at the other, the world between.  The
     suite's computer pages -- every page with no `touch`, the 1000 x 780
     default included -- were written for the upright column, so they keep it
     (`narrow`, the game's own switch back) and test what they were written
     for; `wide: true` plays the layout players get (mp-deskwide).  A NEW
     scenario on a computer passes `wide: true` unless it is about the
     column.
     v2.3.4152: the one band is the default (src/ui/oneBand.js), so `wide:
     true` plays the whole window with the band at the bottom; the side
     column is the old layout, `query: 'oneband=0'`. */
  const _narrow = (!touch && !wide && !/(?:^|&)(?:narrow|deskwide=)/.test(query) && !/(?:^|&)(?:narrow|deskwide=)/.test(_env)) ? 'narrow' : '';
  /* v2.3.4295: the login wheel's window opens by itself after login; no scenario but mp-loginspin wants it */
  const _noSpin = /(?:^|&)loginspin=/.test(query) ? '' : 'loginspin=0';
  /* v2.3.4396: the game's combat is swipes now (src/game/manualCombat.js), and the scenarios written
     before it drive the held attack and the tap lock directly (S.autoAttack, S.lockedTarget, a press of
     the disc: about 120 files).  Those are still in the game behind `?manual=0`, so that is what a
     scenario plays unless it names `manual=` itself: `manual=1` the swipes, `manual=2` the slingshot
     bow, `manual=3` the free-swing trial, `manual=default` whatever the game gives a new player (v2.3.5018:
     the held combat, `manual=4`: the old held attack without the tap lock; mp-manualcombat plays the swipes). */
  const _oldCombat = (/(?:^|&)manual=/.test(query) || /(?:^|&)manual=/.test(_env)) ? '' : 'manual=0';
  /* v2.3.5223 (card O PR 3): the scenario's lane (and `govern=1` where it asks), unless the query names its own */
  const _laneQ = laneParts([query, _env].filter(Boolean).join('&'), _lane, _govern);
  /* v2.3.6860 (card MN step 1): the owner's new menus are on by default (src/ui/menus3/menus3Switch.js),
     and the scenarios written before them press the old Gear and Menu buttons, so a scenario plays the
     old menus (`menus3=0`, yesterday's game) unless it names `menus3=` itself: the ONE place they are
     pinned (card MN "The switch"); mp-menus3shell plays the new. */
  const _oldMenus = (/(?:^|&)menus3=/.test(query) || /(?:^|&)menus3=/.test(_env)) ? '' : 'menus3=0';
  /* v2.3.6920 (card OG PR 1): the FORMER dashboard frame is the game's default now (src/game/switches.js FORMER_LOOK;
     the owner, 2026-11-29: "restore the original dashboard", "Only revert the menu style"), and the
     scenarios were written for the new frame, so a scenario plays it (`ui2=1`) unless it names `ui2=`
     itself: the ONE place it is pinned; `lookDefault: true` plays the game's default (mp-formerlook). */
  const _newLook = lookDefault ? '' : ['ui2'].filter((n) => !new RegExp('(?:^|&)' + n + '=').test(query) && !new RegExp('(?:^|&)' + n + '=').test(_env)).map((n) => n + '=1').join('&');
  const _q = [guest ? 'guest=1' : '', query, _env, _laneQ, _world, _narrow, _noSpin, _oldCombat, _oldMenus, _newLook].filter(Boolean).join('&');
  /* v2.3.3312: `host` -- the page's own address, for a scenario that needs a
     page somewhere else (mp-originlock: a copy of the game on another site,
     its browser launched to find that name at 127.0.0.1) */
  /* v2.3.3552: every picture saved from the old map is STAMPED "OLD MAP ·
     RETIRED" (oldMap.mjs), so it can never be mistaken for the world.  Only a
     screenshot with a `path` -- a picture someone will look at; one taken only
     to measure pixels (a buffer, no path) is left as the game drew it. */
  if (_oldMap) {
    const _shot = page.screenshot.bind(page);
    page.screenshot = async (opts) => {
      if (!opts || !opts.path) return _shot(opts);
      await page.evaluate(stampOn, OLD_MAP_STAMP_ID).catch(() => {});
      try { return await _shot(opts); } finally { await page.evaluate(stampOff, OLD_MAP_STAMP_ID).catch(() => {}); }
    };
  }
  await page.goto(`http://${host}:${webPort}/${_q ? '?' + _q : ''}`, { waitUntil: 'domcontentloaded' });
  /* v2.3.4105: `touch` kept, so talkToNpc taps on a phone and clicks on a computer */
  return { ctx, page, logs, name, seeded: !!phrase, oldMap: _oldMap, touch: !!touch };
}

/** Drive character creation and wait until the world is live. */
/* ═══ v2.3.2111: THE DOOR NOW OPENS THE CHARACTER LIST BY ITSELF ═══
 * Owner: "Can you actually provide a list of characters ... when people try to
 * join the game".  So whenever this device has characters, LoginScreen mounts
 * with the picker already up — and the picker is a scrim over BOTH door
 * buttons.  A scenario that clicks Create or Continue by handle now clicks
 * into the overlay: the handle exists, the element is on the page, and the
 * click either lands on nothing or times out on a name field that will never
 * appear.  Every road through the door goes through one of these two, so the
 * behaviour is described once instead of in nine scenarios.
 *
 * A fresh context has no roster and the picker is not up, which is why both
 * are written as no-ops rather than steps: the same call is correct before and
 * after this version. */
/* v2.3.7500: the shared first gesture. A creator deep link or a real
   resume must never be turned into a second play request. */
export async function enterSplash(page) {
  await page.waitForFunction(() => window.__btBootRoute === 'resume' ||
    document.querySelector('input.bt-cc-name,[data-tut=splash-tap],[data-tut=login-create],[data-tut=char-picker]') !== null,
  null, { timeout: 30000 });
  const prompt = page.locator('[data-tut=splash-tap]');
  if (await prompt.isVisible()) await prompt.click();
  if (await page.locator('.bt-login-modal .bt-splash').count()) {
    await page.waitForSelector('[data-tut=login-create]:enabled,[data-tut=char-picker]', { timeout: 12000 });
  }
}
export async function uncoverDoor(page) {
  await enterSplash(page);
  if (!(await page.$('[data-tut="char-picker"]'))) return false;
  const back = await page.$('[data-tut="char-picker"] >> text=Back');
  if (back) { await back.click(); await page.waitForTimeout(400); }
  return true;
}

/* The other direction: get to the list, however the door happens to be. */
export async function openPicker(page) {
  await enterSplash(page);
  if (await page.$('[data-tut="char-picker"]')) return true;
  const b = await page.$('[data-tut="login-key"]');
  if (!b) return false;
  await b.click();
  await page.waitForTimeout(700);
  return !!(await page.$('[data-tut="char-picker"]'));
}

/* ═══ v2.3.2890: THE WELCOME GOES FIRST, SO WAIT IT OUT ═══
   A brand-new character's first coach card now waits for the WELCOME plate
   (and its Skip tutorial button) to come and go, plus the coach gap -- it used
   to go up the instant the world did, under the welcome.  A scenario about
   the coach calls this after enterWorld instead of a fixed short sleep.
   Resolves once no welcome is pending or on screen and the referee would let
   a card up, then gives the coach's 5-frame stride a beat to draw it. */
export async function pastWelcome(P, timeout = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const ok = await P.page.evaluate(() => {
      const p = window.__btPace ? window.__btPace() : null;
      if (!p) return false;
      if (p.welcomePending) return false;
      if (document.querySelector('[data-quest-banner="welcome"]')) return false;
      return p.coachMayShow || p.coachUp;
    }).catch(() => false);
    if (ok) { await P.page.waitForTimeout(600); return true; }
    await P.page.waitForTimeout(250);
  }
  return false;
}

export async function enterWorld(P, timeout = 90000, { beforePlay = null } = {}) {
  const { page, name } = P;
  /* v2.3.4950: `beforePlay` -- awaited at the door, the character's row (or
     Create) in reach, just before the tap that plays.  For a scenario that
     must time the JOIN, not the page's boot: mp-linger's relaunch has to land
     inside a 20 s window, and on a 4-vCPU box the page's boot alone ate it. */
  /* ═══ v2.3.1814: THE LOGIN DOOR COMES FIRST NOW ═══
     The creator used to be the landing screen; it now sits behind a login
     screen with two buttons (owner: "Login (put in key) or create new
     character").  Every scenario that calls enterWorld is playing a NEW
     character, so it takes the same door a new player takes.

     Written as "wait for whichever screen appears" rather than "click
     create, then fill the name": a device whose key already HAS a character
     skips both screens and walks straight into the world, and a scenario
     seeded with `phrase` does exactly that.  Waiting for a specific screen
     would hang forever in that case, and the failure would read as a broken
     login rather than as a working one. */
  await enterSplash(page);
  const resumed = await page.evaluate(() => window.__btBootRoute === 'resume');
  if (!resumed) {
    await uncoverDoor(page);   /* v2.3.2111 — see uncoverDoor */
    /* ═══ v2.3.2447: NOBODY WALKS IN BY THEMSELVES ANY MORE ═══
       Owner: "Player should need to tap continue or create a character."
       A device that already has a character used to skip the door entirely
       (the 'resume' road above still exists, but only for the two moments a
       player has ALREADY tapped: the picker's Play, and the key-login reload).
       A seeded scenario therefore lands on the door like a returning player
       and takes the road they take — Continue, then the character's row. */
    let returning = P.seeded;
    if (!returning) {
      /* A scenario that reloads mid-run (mp-switchbro) is the same device
         coming back.  "Holds a key" is not the test -- a fresh browser mints
         a silent key before it has a character -- so ask the door's own
         background account check (window.__btDoorCheck, BroTown boot check)
         whether this key has a character behind it, and fall back to "the
         roster lists someone" if the check never answers. */
      const chk = await page.waitForFunction(() => {
        const d = window.__btDoorCheck;
        return d && d.done ? d : null;
      }, null, { timeout: 8000, polling: 200 }).then((h) => h.jsonValue()).catch(() => null);
      returning = !!(chk && chk.hasChar);
      if (!returning && !chk) {
        try { returning = await page.evaluate(() => (window.__btRoster.read() || []).length > 0); } catch (e) { returning = false; }
      }
    }
    let tookRow = false;
    if (returning) {
      if (!(await openPicker(page))) throw new Error('returning device: Continue did not open the character list');
      /* ITS row, not the first one: seeded extras (mp-switchbro) can sort
         above the bro who is actually playing, and tapping one of those
         switches keys.  The roster self-heals from the worker a beat after
         the door paints (v2.3.1923), so the row may take a moment to appear;
         a key with no character behind it never gets one, and falls through
         to Create below. */
      const mine = '[data-tut="char-row"][data-char-active="1"]';
      const row = await page.waitForSelector(mine, { timeout: 10000 }).catch(() => null);
      if (row) { if (beforePlay) await beforePlay(); await row.click(); tookRow = true; }
      else await uncoverDoor(page);
    }
    if (!tookRow) {
      if (await page.$('[data-tut="login-create"]')) {
        await page.click('[data-tut="login-create"]');
        await page.waitForSelector('input.bt-cc-name', { timeout: 30000 });
      }
      await page.fill('input.bt-cc-name', name);
      if (beforePlay) await beforePlay();
      await page.click('button.bt-cc-play');
    }
  }
  /* The loading screen preloads every global animation before the intro lifts
     (the animation-preloading law), so this legitimately takes a while. */
  await page.waitForFunction(() => {
    /* window._gameState is the REF (BroTown.jsx:658 "Expose state for
       autotest"); the live object is .current.  Reading the ref directly
       yields undefined for every field and looks like "never joined". */
    const S = window._gameState && window._gameState.current;
    return !!(S && S.myId && S.currentZone);
  }, null, { timeout, polling: 500 });
  /* v2.3.1668: dismiss Mayor Bro's welcome video (MayorGreeting.jsx —
     once per browser context, over the nav rail).  It is self-limiting
     for a real player (a SKIP button plus a 9s safety dismiss), but a
     headless tap that lands within those 9 seconds hits the <video>
     instead of the control underneath and the scenario dies with
     "not tappable: covered by <video>".  Which scenario loses that race
     depends on boot timing, so it was an intermittent failure in ANY
     scenario whose first action is a tap — dismiss it here, once, for
     everyone, exactly as a player would. */
  /* v2.3.1668: WAIT FOR THE INTRO VIDEO TO LIFT.
     `S.myId && S.currentZone` means the world is live, but the intro clip
     (/intro/loading-ashore.mp4) is still painted full-screen over it for
     a couple of seconds — so the first tap of a scenario landed on the
     <video> and Playwright failed it as "not tappable: covered by
     <video>".  Whichever scenario tapped first lost, which is why it read
     as an unrelated intermittent failure.
     Measured: the element is gone by ~4s.  Waited for, not slept through,
     with a generous ceiling and a catch — a scenario that genuinely has
     no intro must not hang here. */
  /* v2.3.3025: and in the Wheel the clip holds until the way in has arrived
     in its Brotown (IntroVideo's world gate, wheelHome.js), which on this
     box's software renderer can take most of a minute */
  await page.waitForFunction(() => document.querySelectorAll('video').length === 0,
    null, { timeout: 60000, polling: 200 }).catch(() => {});
  return page.evaluate(() => {
    const S = window._gameState.current;
    return { myId: S.myId, zone: S.currentZone };
  });
}

/** Read a projection of game state. fn runs in the page with S bound. */
export function readState(P, fn) {
  return P.page.evaluate(
    `(() => { const S = window._gameState && window._gameState.current; return (${fn.toString()})(S); })()`);
}

/** Call a client fn exposed on window._gameFns (the same autotest hook). */
export function callFn(P, name, ...args) {
  return P.page.evaluate(
    ({ n, a }) => (window._gameFns && window._gameFns[n] ? window._gameFns[n](...a) : { __missing: n }),
    { n: name, a: args });
}

/** Send a raw client->server event through the live channel. */
export function sendEvent(P, event, payload) {
  return P.page.evaluate(({ e, p }) => {
    const S = window._gameState && window._gameState.current;
    if (!S || !S.channel) return { __noChannel: true };
    S.channel.send({ type: 'broadcast', event: e, payload: { id: S.myId, ...p } });
    return { sent: e };
  }, { e: event, p: payload || {} });
}

/** Wait until a projection satisfies pred, else throw with the last value. */
export async function waitFor(P, fn, pred, { timeout = 20000, label = 'condition' } = {}) {
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < timeout) {
    last = await readState(P, fn).catch((e) => ({ __err: String(e) }));
    if (pred(last)) return last;
    await P.page.waitForTimeout(250);
  }
  throw new Error(`timeout waiting for ${label}; last = ${JSON.stringify(last)}`);
}

/** Bring up two players who can see each other.  USE THIS rather than opening
 *  both contexts first: joining SEQUENTIALLY (B's context created only after A
 *  is fully in-world) is reliable, while opening both pages and then entering
 *  the world in each left S.others empty on every attempt.  Both orderings give
 *  distinct identities and a connected socket, so the difference is in the join
 *  handshake, not in identity — but the working order is cheap and this harness
 *  does not need to characterise the losing one to be useful. */
export async function joinPair(browser, { wsPort, webPort, nameA = 'Alpha', nameB = 'Bravo', init = null, chestOffer = false, touch = false, viewport, dpr = null, wide = false, query = '', world = null }) {
  /* v2.3.6864 (card MN step 10): and `query` to both, so a pair can play the new menus (`menus3=1`);
     left out, both play the old ones, pinned in newPlayer as every other test */
  /* v2.3.6208: and the screen (`touch`, `viewport`, `dpr`, `wide`), so a pair
     can name it (tools/guards/phone-test-wide.test.mjs): two phones, or two
     computers; left out, both as before. */
  /* v2.3.2775: `init` rides through to both players (newPlayer's init script),
     for a scenario that has to set a flag before the game's first line runs.
     v2.3.3549: and `world` -- 'wheel' plays the world players see; the old
     map (no `world`) is retired. */
  const A = await newPlayer(browser, { name: nameA, wsPort, webPort, init, touch, viewport, dpr, wide, query, chestOffer, world });
  await enterWorld(A);
  /* NOT ?guest=1.  The guest escape hatch exists because two TABS share one
     localStorage and therefore one passphrase; two browser CONTEXTS do not, so
     both players here get real persistent bp_ identities.  That matters —
     a guest id is re-minted at random on every page load (BroTown.jsx:561),
     which would quietly make any test of reconnecting, friendship or offline
     mail meaningless. */
  const B = await newPlayer(browser, { name: nameB, wsPort, webPort, init, touch, viewport, dpr, wide, query, chestOffer, world });
  await enterWorld(B);
  await waitMutualSight(A, B);
  /* Focus each canvas so keyboard input reaches the game loop. */
  for (const P of [A, B]) await P.page.mouse.click(500, 400).catch(() => {});
  /* v2.3.3399: ...and close the player card that click may have opened.  The
     two players stand together in the middle of the screen, so the focus
     click is often a tap on the other one, and a tap on a player opens their
     card (InspectPlayerPanel) -- a decision panel: it covered the clan
     window's buttons (mp-clan carried its own close, v2.3.3321), swallowed
     every press of mp-duelfeel, and shut mp-worldchat's chat box (the
     composer stands down while a decision panel is up, modalGuardBus.js).
     Closed here, as a player would, so no two-player scenario starts under
     a card it never asked for (the sweep of 2026-10-18). */
  for (const P of [A, B]) {
    await P.page.evaluate(() => { for (const b of document.querySelectorAll('.bt-pcard .bt-inspect-close')) b.click(); }).catch(() => {});
    /* v2.3.6926 (card OG part 5): a tap shows the player in the band now (its "..." pop-up closes back to it): back to Bro */
    await P.page.evaluate(() => { for (const b of document.querySelectorAll('[data-dash-inspect] [data-inspect-act="back"]')) b.click(); }).catch(() => {});
  }
  await A.page.waitForTimeout(300).catch(() => {});
  return { A, B };
}

/** Walk a player briefly so the server marks them dirty. */
export async function nudge(P, key = 'w', ms = 400) {
  await P.page.keyboard.down(key);
  await P.page.waitForTimeout(ms);
  await P.page.keyboard.up(key);
  await P.page.waitForTimeout(300);
}

/** Both players in the same zone, each seeing the other.
 *
 * NUDGING IS REQUIRED, not politeness.  S.others is seeded from the join
 * state_sync and then maintained by per-player DELTAS — tick.js only broadcasts
 * players it has marked dirty (v2.3.1575 zone-scoped ticks).  A player who
 * joins and stands perfectly still never becomes dirty, so an earlier-joined
 * peer never hears about them and this waits forever.  A real player always
 * moves; a scripted one has to be told to. */
export async function waitMutualSight(A, B, timeout = 30000) {
  const seen = (S) => (S && S.others ? Object.keys(S.others) : []);
  for (let i = 0; i < 3; i++) {
    await nudge(A, 'w', 300);
    await nudge(B, 's', 300);
    const a = await readState(A, seen);
    const b = await readState(B, seen);
    if (a.length && b.length) return { a, b };
    await A.page.waitForTimeout(1000);
  }
  await waitFor(A, seen, (o) => o.length >= 1, { timeout, label: 'A sees B' });
  await waitFor(B, seen, (o) => o.length >= 1, { timeout, label: 'B sees A' });
  return { a: await readState(A, seen), b: await readState(B, seen) };
}

/* ── seeding via the operator surface ──────────────────────────────────── */
/** Grant gold or an item to a LIVE player.  Returns the admin JSON. */
export async function grant(wsPort, playerId, kind, payload) {
  const res = await fetch(`http://127.0.0.1:${wsPort}/api/admin/grant`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${ADMIN_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerId, kind, payload, note: 'headless qa seed' }),
  });
  return res.json();
}

/** What the SERVER thinks a player's live state is (zone, position, hp).
 *  The client's copy of a peer is a delta-fed mirror and can be stale, while
 *  every combat decision is made against these numbers — so anything that
 *  depends on geometry has to check here, not in the browser. */
export async function serverPlayer(wsPort, playerId) {
  return (await adminPlayer(wsPort, playerId)).live || null;
}

/** The whole operator view: `live` (the in-memory playerState summary) plus
 *  `rpg` (the persisted blob, which is where inventory lives). */
export async function adminPlayer(wsPort, playerId) {
  const res = await fetch(`http://127.0.0.1:${wsPort}/api/admin/player?id=${encodeURIComponent(playerId)}`,
    { headers: { 'Authorization': `Bearer ${ADMIN_KEY}` } });
  return (await res.json()) || {};
}

/** v2.3.1624: can this player reach a town building panel (marketplace,
 *  vendor, arena…)?
 *
 *  Today the answer is NO for all twelve, and has been since v2.3.823: BroTown.jsx force-sets
 *  S.nearBuilding = null every frame ("town building entrances removed — the
 *  town buildings have no in-game art yet"), and the only caller of
 *  enterBuilding() is the prompt gated on nearBuilding !== null.  Verified by
 *  standing dead-centre on each building rect: no prompt, no panel, and no
 *  bridge exposes them either.  Scenarios call this so they SKIP loudly with a
 *  reason instead of failing on a screen that cannot be opened — and so they
 *  start working by themselves the day the proximity scan comes back. */
export async function buildingReachable(P, buildingIndex) {
  return P.page.evaluate((i) => {
    const F = window._gameFns || {};
    const B = F.BUILDINGS || F.TOWN_BUILDINGS;
    const S = window._gameState && window._gameState.current;
    if (!B || !B[i] || !S) return false;
    const b = B[i];
    S.player.x = (b.bx + b.bw / 2) * 32;
    S.player.y = (b.by + b.bh / 2) * 32;
    return false;   // caller re-reads after a frame
  }, buildingIndex).then(async () => {
    await P.page.waitForTimeout(500);
    return P.page.evaluate(() => {
      const S = window._gameState.current;
      return S.nearBuilding !== null && S.nearBuilding !== undefined;
    });
  });
}

/* ── UI drivers ────────────────────────────────────────────────────────── */
/** Open the real inspect card for a live peer.
 *
 * __broInspectPlayer is PRODUCTION code (BroTown.jsx, v2.3.1323) — the bridge
 * the dash Friends views already use to open the same card the world-tap flow
 * opens.  Driving it keeps the test on the shipped path while avoiding
 * pixel-accurate canvas taps, which would be testing the camera, not the UI. */
export async function openInspect(P, peerId, { timeout = 30000 } = {}) {
  const t0 = Date.now();
  let lastOk = null;
  while (Date.now() - t0 < timeout) {
    lastOk = await P.page.evaluate((id) => {
      if (!window.__broInspectPlayer) return 'no-bridge';
      return window.__broInspectPlayer(id) ? 'ok' : 'not-in-others';
    }, peerId);
    if (lastOk === 'ok') {
      /* The card can take a beat to mount, and another panel may be sitting on
         top; retry the whole thing rather than failing on the first miss.
         v2.3.3264: 8 s, not 3: the selector is polled on the page's frames,
         and a box drawing three phones in software runs ~2-4 of them a second
         (one check took 2 s with two pages) -- the card was up, the wait was
         not long enough to see it (mp-pvpnumbers, mp-pvpextras). */
      /* v2.3.6926 (card OG part 5): the tap shows the player in the band (`?dashinspect=0` the
         pop-up); its "..." is today's whole pop-up, the one every scenario here drives */
      const where = await P.page.waitForSelector('.bt-inspect-card, [data-dash-inspect] [data-inspect-act="more"]', { timeout: 8000 })
        .then((el) => el.evaluate((e) => (e.matches('.bt-inspect-card') ? 'card' : 'band'))).catch(() => null);
      if (where === 'band') {
        await P.page.locator('[data-dash-inspect] [data-inspect-act="more"]').first().click().catch(() => {});
      }
      const shown = where === 'card' || await P.page.waitForSelector('.bt-inspect-card', { timeout: 8000 })
        .then(() => true).catch(() => false);
      if (shown) return true;
    }
    await P.page.waitForTimeout(500);
  }
  throw new Error(`openInspect(${peerId}) failed (${lastOk}); visible buttons = `
    + JSON.stringify(await buttonTexts(P)));
}

/** All rendered text on the page — for "is this on screen at all" checks where
 *  the exact element structure is not the point. */
export function bodyText(P) {
  return P.page.evaluate(() => (document.body.textContent || '').replace(/\s+/g, ' '));
}

/** v2.3.1765: Click the first visible element matching a CSS selector.
 *
 *  Use this over clickText for any control whose CAPTION is owner-facing copy.
 *  The quest turn-in button was clicked by the words "Turn In" in three
 *  scenarios; v2.3.1764 reworded it to "Redeem Reward" (owner: "it needs to be
 *  more obvious that you're redeeming a reward") and all three started missing
 *  it silently — every one of them wrapped the click in .catch(), so the run
 *  failed later, elsewhere, blaming the worker.  A class is a contract; a label
 *  is a sentence the owner is entitled to change.
 *
 *  Deliberately NOT swallowing a miss: waitFor throws if the selector never
 *  shows, which is the whole point of moving off the caption. */
export async function clickSel(P, sel, { timeout = 6000 } = {}) {
  const el = P.page.locator(`${sel}:visible`).first();
  await el.waitFor({ state: 'visible', timeout });
  await el.click();
  return true;
}

/** Click the first visible button whose text contains `text`. */
/* ═══ v2.3.2083: WHEN A CLICK TIMES OUT, SAY WHAT IS ON TOP OF IT ═══
 * Playwright's message for a covered control is the least useful failure in
 * this harness.  It reports the actionability checks PASSING --
 *
 *     locator resolved to <button class="bt-inspect-tp">Trade</button>
 *     attempting click action
 *       2 x waiting for element to be visible, enabled and stable
 *         - element is visible, enabled and stable
 *
 * -- and then simply times out, because the button really is visible, enabled
 * and stable; it is just not the thing the pointer would land on.  Read as
 * written it says "the button is fine and the click did nothing", which sends
 * you looking at the handler.  The answer is always a DIFFERENT element, and
 * the browser will name it for the asking: elementFromPoint at the control's
 * own centre.  (mp-trade has failed this way for weeks; the drawer rule of
 * v2.3.2078 fixed one such cover and this is how the next one gets found in
 * one run instead of ten.) */
export async function coveringElement(P, locator) {
  const box = await locator.boundingBox().catch(() => null);
  if (!box) return null;
  const target = await locator.elementHandle().catch(() => null);
  return P.page.evaluate(({ x, y, want }) => {
    const el = document.elementFromPoint(x, y);
    if (!el) return 'nothing (the point is off-screen)';
    /* An element that CONTAINS the button is not covering it -- the click would
       land and bubble.  Saying which of the two it is saves the next reader the
       wrong half of the search. */
    const contains = !!(want && el.contains(want));
    const desc = (n) => {
      const cls = (typeof n.className === 'string' ? n.className : '').trim();
      const r = n.getBoundingClientRect();
      const cs = getComputedStyle(n);
      return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '')
        + (cls ? '.' + cls.replace(/\s+/g, '.').slice(0, 50) : '')
        + ` {${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.x)},${Math.round(r.y)}`
        + ` z:${cs.zIndex} pos:${cs.position} pe:${cs.pointerEvents}`
        + (n.getAttribute && n.getAttribute('style') ? ` style="${n.getAttribute('style').slice(0, 70)}"` : '')
        + '}';
    };
    const chain = [];
    for (let n = el, i = 0; n && i < 5; n = n.parentElement, i++) chain.push(desc(n));
    return (contains ? 'AN ANCESTOR of the button (so not a cover): ' : 'a DIFFERENT element: ')
      + chain.join('\n        < ');
  }, { x: box.x + box.width / 2, y: box.y + box.height / 2, want: target });
}

/* ═══ v2.3.2155: THE CORNER RESTS AS A BELL NOW ═══
 * WorldChatFeed defaults to SHUT (the owner asked for the notifications to
 * collapse into a bell), so the message list simply does not exist until
 * somebody presses it. Every scenario that reads [data-world-chat-lines]
 * needs this first.
 *
 * Written as "press it until it says it is open" rather than one click: the
 * toggle only renders once the feed has something to show, and on a fresh
 * join that is a race with the welcome line. Returns false rather than
 * throwing, so a scenario that legitimately has no chat can carry on and fail
 * on its own assertion instead of on this.
 */
/* ═══ v2.3.4172: ...AND THE BELL IS IN MORE NOW ═══
 * The owner moved the bell off the play screen ("The notification bell could
 * also move to More, retaining an unread badge"): shut, the feed draws nothing
 * at all, and More -> Notifications' "Show on screen" is what opens it.  So
 * this walks the player's path: the More button, the Notifications tile, the
 * button, then the page put away (the feed sits above the resting band).
 * Still "until it says it is open", and still false rather than a throw. */
export async function openWorldChat(P, { timeout = 8000 } = {}) {
  const t0 = Date.now();
  /* v2.3.4172: opening More unfolds a folded band (a page opens it), and a
     caller that measured the screen before (mp-weaponswap: the triangle sits
     on the band) found its buttons moved.  So the band is put back as it was:
     the walk to More is this helper's business, not the scenario's. */
  const foldWas = await P.page.evaluate(() => {
    const b = document.querySelector('[data-dash-fold]');
    return b ? b.getAttribute('data-dash-fold') : null;
  }).catch(() => null);
  const refold = async () => {
    if (foldWas !== 'min') return;
    const now = await P.page.evaluate(() => {
      const b = document.querySelector('[data-dash-fold]');
      return b ? b.getAttribute('data-dash-fold') : null;
    }).catch(() => null);
    if (now !== 'open') return;
    await tapTop(P.page, '[data-dash-fold="open"]', 2000).catch(() => {});
    await P.page.waitForTimeout(600);
  };
  while (Date.now() - t0 < timeout) {
    const st = await P.page.evaluate(() => {
      const b = document.querySelector('[data-world-chat-toggle]');
      const S = window._gameState && window._gameState.current;
      return { open: b ? b.getAttribute('aria-expanded') : null, lines: (S && S.chatLog && S.chatLog.length) || 0 };
    });
    if (st.open === 'true') { await refold(); return true; }
    if (!st.lines) { await P.page.waitForTimeout(250); continue; }
    const side = await P.page.evaluate(() => !!document.querySelector('.bt-land-sheet, .bt-land-navdock'));
    const scope = side ? '.bt-land-sheet' : '.bt-dashboard';
    await P.page.evaluate(() => { const b = window.__broDashPanelBus; if (b) b.open('more'); });
    await P.page.waitForTimeout(500);
    await P.page.evaluate((sc) => {
      const t = document.querySelector(sc + ' [data-more-tile="notifications"]');
      if (t) t.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    }, scope);
    await P.page.waitForTimeout(450);
    /* v2.3.4172: tapTop, not page.click -- on this box Playwright never
       found the button "stable" (the band settling under it), so the click
       timed out and the feed never opened; tapTop still fails a covered one */
    await tapTop(P.page, scope + ' [data-notif-onscreen="off"]', 2000).catch(() => {});
    await P.page.waitForTimeout(250);
    await P.page.evaluate(() => { const b = window.__broDashPanelBus; if (b) b.toBar(); });
    await P.page.waitForTimeout(400);
  }
  /* v2.3.4172: the walk is longer than the bell's one tap, and on this box the
     last pass can open the feed just as the time runs out: look once more */
  const last = await P.page.evaluate(() => {
    const b = document.querySelector('[data-world-chat-toggle]');
    return b ? b.getAttribute('aria-expanded') : null;
  }).catch(() => null);
  if (last === 'true') { await refold(); return true; }
  return false;
}

/* ═══ v2.3.2927: THE PLAYER CARD, BY ITS CONTROLS' IDS ═══
 *
 * InspectPlayerPanel's controls carry a stable `data-act`: party, trade,
 * duel, friend, clan, mute, block, report, report-cancel, and
 * report-<reason> for the four reason chips, profile (the portrait, which
 * opens the Inspect card) and, on the Inspect card, profile-back (its own
 * portrait), leaderboard and codex -- its dock reuses party / trade / duel,
 * since only one of the two cards is ever on screen.  v2.3.2927 rebuilt the
 * card to the owner's mockup and rewrote some of its copy -- "Report to
 * moderators" is "Report", "💚 Friend" is "Friend" with the relationship as
 * a header badge, "In your party" is an "In party" tile -- which is the
 * expiry TRAPS §29 records for a scenario that clicks by label.  So the
 * scenarios that drive the card select by id, through this and cardActs()
 * below.  Same covered-button diagnostic as clickText. */
export async function clickAct(P, act, { timeout = 6000 } = {}) {
  const btn = P.page.locator(`.bt-inspect-card [data-act="${act}"]:visible`).first();
  await btn.waitFor({ state: 'visible', timeout });
  const over = await coveringElement(P, btn).catch(() => null);
  try {
    await btn.click();
  } catch (e) {
    const err = new Error(`COVERED BY: ${over || '(unreadable)'} — `
      + String((e && e.message) || e));
    err.stack = (e && e.stack) || err.stack;
    throw err;
  }
  return true;
}

export async function clickText(P, text, { timeout = 6000 } = {}) {
  const btn = P.page.locator(`button:visible`, { hasText: text }).first();
  await btn.waitFor({ state: 'visible', timeout });
  /* v2.3.2084: SAMPLED BEFORE THE CLICK, not after it.  The first cut asked
     elementFromPoint in the catch block and got nothing at all: a click that
     times out has spent THIRTY SECONDS failing, and by then the panel has
     moved on, so boundingBox answers null and the diagnostic reports nothing
     about the moment that mattered.  The reading is cheap, so it is taken up
     front and only PRINTED if the click then fails. */
  const over = await coveringElement(P, btn).catch(() => null);
  try {
    await btn.click();
  } catch (e) {
    /* FIRST, not last.  The runner truncates a failure message at a couple of
       hundred characters and Playwright's own call log is longer than that, so
       anything appended is cut off before it is ever read -- which is how the
       first two attempts at this diagnostic reported nothing while working
       perfectly. */
    const err = new Error(`COVERED BY: ${over || '(unreadable)'} — `
      + String((e && e.message) || e));
    err.stack = (e && e.stack) || err.stack;
    throw err;
  }
  return true;
}

/* ═══ v2.3.2011: ACCEPTING FROM THE IN-WORLD GIVER IS TWO SCREENS ═══
 *
 * v2.3.1827 ("the quest reward was unclaimable") split the in-world quest
 * flow: the giver speaks through NpcDialogue, whose last button says "See the
 * quest", and only THAT opens QuestOfferPanel where "Accept Quest" lives.
 *
 * Scenarios written before that still did `clickText(P, 'Accept')`, which on
 * screen one matches nothing.  Two of them wrapped it in `.catch(() => {})`,
 * so the miss was silent and the run continued with an unarmed character --
 * mp-zonefx then failed FOUR assertions that read like real cross-zone
 * rendering bugs ("an emote from another zone appears over your map") when the
 * truth was that its tester never left town, so both players were in the same
 * zone and the emote was correct.
 *
 * It lives in the harness rather than in each scenario because this is the
 * THIRD time this flow's labels have moved (v2.3.1764 renamed the turn-in and
 * broke three scenarios at once; v2.3.1827 moved the accept).  One place to
 * fix beats four places to forget -- and QuestOfferPanel.jsx says the same
 * thing about its own confirm class.
 *
 * SELECTED BY CLASS, and it THROWS.  A helper that swallows its own failure is
 * how four assertions came to describe a fiction.
 *
 * THE GIVER, NOT THE DASH.  There are two doors to an offer and only this one
 * grew a second screen: the QUESTS dash panel still shows an Accept directly,
 * with no NpcDialogue to page through.  mp-townlock uses that door and passes
 * 27/27 with a plain clickText -- switching it to this helper took it to
 * 22/27, which is how the name earned its suffix.  If you are here because an
 * accept is failing, check WHICH door the scenario knocks on first.
 */
export async function acceptQuestFromGiver(P, { timeout = 12000 } = {}) {
  /* screen one: page through whatever the giver says.  The CTA reads "Next"
     until the last chunk, then becomes the one that opens the offer. */
  for (let i = 0; i < 10; i++) {
    const done = await P.page.evaluate(() => {
      const b = document.querySelector('.bt-npcdlg-next');
      if (!b) return true;                       /* no dialogue (or past it) */
      const last = !/next/i.test(b.textContent || '');
      b.click();
      return last;
    });
    await P.page.waitForTimeout(320);
    if (done) break;
  }
  /* screen two: the offer panel's own confirm. */
  const go = P.page.locator('.bt-qoffer .bt-qoffer-go').first();
  await go.waitFor({ state: 'visible', timeout });
  await go.click();
  await P.page.waitForTimeout(600);
  return true;
}

/** Open a dashboard destination by tapping its NAV RAIL button.
 *
 *  v2.3.1637: the toolbar ribbon carried a text label under every icon, so
 *  scenarios opened panels with clickText(P, 'Friends').  The rail that
 *  replaced it is icon-only — that call matched nothing and every
 *  friends-panel assertion would have failed as a UI regression that
 *  wasn't one.  The rail buttons carry their name as aria-label, which is
 *  the accessible name of the control a real player taps, so this stays a
 *  genuine UI path rather than a bus call that would pass even if the rail
 *  were broken or absent.  Labels: Dashboard / Bag / Skills / Friends /
 *  Quests / More (Hero is the identity row's portrait, not a rail button).
 */
/** Tap an element, having FIRST proved it is the topmost thing at its own
 *  centre.
 *
 *  v2.3.1641: the rail's buttons respond to pointerup (they are divs with
 *  role=button, like every tile in this UI), and Playwright's click()
 *  actionability check reports "<div></div> intercepts pointer events" for
 *  them even when document.elementFromPoint returns the button itself —
 *  measured directly, three deep: [the button, .bt-navrail, .bt-dashboard].
 *  Rather than paper over that with a blind force-click, this does the
 *  covering check EXPLICITLY in the page and only then forces the tap.  A
 *  real overlay still fails the test, and names itself in the error, which
 *  is the property that mattered when the rail replaced the ribbon. */
async function tapTop(page, selector, timeout) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: 'visible', timeout });
  /* Hit-test the RESOLVED element, not the selector string: `:has-text()`
     is a Playwright pseudo-class and document.querySelector throws on it. */
  const verdict = await loc.evaluate((el) => {
    if (!el) return 'missing';
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    if (!top) return 'nothing at its centre (off-screen?)';
    if (el === top || el.contains(top)) return 'ok';
    return `covered by <${top.tagName.toLowerCase()} class="${top.className || ''}">`;
  });
  if (verdict !== 'ok') throw new Error(`${selector} is not tappable: ${verdict}`);
  await loc.click({ force: true });
}

/** Open a dashboard destination the way a player reaches it.
 *
 *  v2.3.1637: the toolbar ribbon carried a text label under every icon, so
 *  scenarios opened panels with clickText(P, 'Friends').  The rail that
 *  replaced it is icon-only — that call matched nothing.  Rail buttons
 *  carry their name as aria-label, the accessible name of the control.
 *  v2.3.1641: and not every destination is ON the rail any more.  It shrank
 *  to Dashboard / Bag / More, with Quests, Friends and Life Skills moved
 *  into the More panel, so this falls through to More and taps the tile —
 *  the same two taps a player makes.  Still a UI path end to end: nothing
 *  here calls the bus, so a broken rail or a missing tile fails the test.
 */
/* v2.3.4172: the owner's five buttons renamed three things a scenario may
   still ask for by its old word: Character is Bro (and a scenario written for
   the Character page meant its Equipment tab, the one it opened on: Bro opens
   on Me now, so that tab is chosen for it), Dashboard is Gear, and More's
   Friends tile is Social. */
const DEST_RENAMED = { Character: 'Bro', Dashboard: 'Gear', Friends: 'Social' };
export async function openDest(P, label, { timeout = 6000 } = {}) {
  const asked = label;
  label = DEST_RENAMED[label] || label;
  if (asked === 'Character') {
    await P.page.evaluate(() => { if (window.__btHeroSection) window.__btHeroSection.request('Overview'); });
  }
  /* v2.3.6681: the new frame (card UI2-frame): the same page by its id */
  if (await frameUp(P)) return dashOpen(P, DEST_BY_LABEL[label] || label.toLowerCase(), { timeout });
  const railSel = `.bt-navrail [aria-label="${label}"]`;
  if (await P.page.locator(railSel).first().isVisible().catch(() => false)) {
    await tapTop(P.page, railSel, timeout);
    return true;
  }
  await tapTop(P.page, '.bt-navrail [aria-label="More"]', timeout);
  await P.page.waitForTimeout(700);
  /* More's tiles are real <button>s (className bt-more-card), not
     role=button divs like the rail — hence two selectors, not one. */
  await tapTop(P.page, `.bt-dashboard button:has-text("${label}")`, timeout);
  return true;
}

/* ═══ v2.3.6681: H.dashOpen(id): A PAGE, THE WAY A PLAYER REACHES IT (card UI2-frame) ═══
 * The new frame retires the row of buttons (`[data-nav]`), so a scenario asks
 * for a page by the old button's id (or a page's) and this takes the taps a
 * player takes: the Menu (its root), then the page's tile; a page in a hub
 * (Social's Party and Guilds, Settings' Account, Notifications, Feedback,
 * About, Journey) through its hub; Gear by its button ('dashboard'); the
 * Menu's root ('more').  Under `?ui2=0` it presses the old button, as the
 * scenarios did.  Every tap is a real one (tapTop): a missing control fails. */
const DEST_BY_LABEL = { Bro: 'hero', Gear: 'dashboard', Quests: 'quests', Codex: 'encyclopedia', More: 'more', Ranks: 'leaderboard', Leaderboards: 'leaderboard', Social: 'social', Settings: 'settings', Map: 'map', Homestead: 'homestead' };
const MENU_DOOR = { hero: 'hero', quests: 'quests', socialHub: 'social', leaderboard: 'leaderboard', encyclopedia: 'encyclopedia', homestead: 'homestead', map: 'map', settingsHub: 'settings' };
const OLD_MORE_WORD = { skills: 'Life Skills', social: 'Social', clan: 'Party', guild: 'Guild', settings: 'Settings', account: 'Account', map: 'Map', notifications: 'Notifications', feedback: 'Feedback', about: 'About', journey: 'Journey', pets: 'Pets', achievements: 'Achievements' };
const BRO_DOOR_OF = { broCombat: 'combat', skills: 'skills', achievements: 'feats', pets: 'pets', journey: 'journey' };   /* v2.3.6683; v2.3.6782 (card UI3-bro): Journey a tile, Character not one */
const HUB_OF = { social: 'socialHub', clan: 'socialHub', guild: 'socialHub', settings: 'settingsHub', notifications: 'settingsHub', account: 'settingsHub', feedback: 'settingsHub', about: 'settingsHub' };   /* v2.3.6684: Journey left the Settings hub */
const STRIP_OF = {};   /* v2.3.6782 (card UI3-bro): entries of the Bro page's strip (BroStrip.jsx); v2.3.6695: Titles left it for Feats */
const SELF_IS_BRO = { broCharacter: 'hero' };   /* v2.3.6782: your Character is the one Bro page */
const COMBAT_OF = { broSword: 'sword', broBow: 'bow', broStaff: 'staff' };   /* v2.3.6685 (card UI2-combat): doors of Combat's hub */
const FEATS_OF = { broTitles: 'titles', featsMedals: 'achievements', featsQuests: 'quests' };   /* v2.3.6695 (card UI2-feats): doors of Feats (sheet/FeatsPage.jsx) */
/* v2.3.6694 (card UI2-life): a life skill's page, a door of the Life Skills landing */
const LIFE_OF = { lifeWoodcutting: 'woodcutting', lifeFishing: 'fishing', lifeMining: 'mining', lifeFarming: 'farming', lifeTrapping: 'trapping', lifeCooking: 'cooking', lifeBlacksmithing: 'blacksmithing', lifeWoodworking: 'woodworking', lifeGemCutting: 'gemCutting', lifeEnchanting: 'enchanting' };
/* v2.3.6843 (card UI4 PR 4): an entry of V17's Bro (?v17bro, the default) may be on a later page of its quiet
   strip, which pages by whole entries: press its "more" until `sel` (inside the Bro page) is drawn.  On the
   old Bro (?v17bro=0) every door is drawn, so this does nothing.  Returns whether it is there. */
export async function broReveal(P, sel, { timeout = 6000 } = {}) {
  const q = `[data-bro-landing] ${sel}`;
  for (let i = 0; i < 6; i++) {
    if (await P.page.locator(q).count().catch(() => 0)) return true;
    if (!(await P.page.locator('[data-bro-landing] [data-u2-strip-more]').count().catch(() => 0))) return false;
    await tapTop(P.page, '[data-bro-landing] [data-u2-strip-more]', timeout);
    await P.page.waitForTimeout(250);
  }
  return (await P.page.locator(q).count().catch(() => 0)) > 0;
}
async function frameUp(P) {
  return P.page.evaluate(() => !!document.querySelector('[data-dash-frame]')).catch(() => false);
}
async function frameKind(P) {
  return P.page.evaluate(() => { const f = document.querySelector('[data-dash-frame]'); return f ? f.getAttribute('data-dash-frame') : null; }).catch(() => null);
}
/** The Menu's root, by taps (from closed, Gear, or any page). */
export async function dashMenuRoot(P, { timeout = 6000 } = {}) {
  for (let i = 0; i < 3; i++) {
    const k = await frameKind(P);
    if (k === 'menu-root') return true;
    /* a page straight under the root has no small Menu: its Back is the Menu */
    const menu = await P.page.locator('[data-dash-frame] [data-dash-ctl="menu"]').count().catch(() => 0);
    await tapTop(P.page, menu ? '[data-dash-frame] [data-dash-ctl="menu"]' : '[data-dash-frame] [data-dash-ctl="back"]', timeout);
    await P.page.waitForTimeout(350);
  }
  return (await frameKind(P)) === 'menu-root';
}
export async function dashOpen(P, id, { timeout = 6000 } = {}) {
  if (!(await frameUp(P))) {
    const old = id === 'more' || id === 'dashboard' || id === 'hero' || id === 'quests' || id === 'leaderboard' || id === 'encyclopedia';
    /* v2.3.6932 (card OG part 12): under the one Bro tab Bro's own button is off the row; his page ('hero') opens
       from the face, as a player opens it (the HUD's face: CharacterHud/HudBelow, or HudArt's) */
    if (id === 'hero' && !(await P.page.$('[data-nav="hero"]'))) { await tapTop(P.page, '[data-charhud-level], [data-hudart-face="1"]', timeout); return true; }
    if (old) { await tapTop(P.page, `[data-nav="${id}"]`, timeout); return true; }
    return openDest(P, OLD_MORE_WORD[id] || id, { timeout });   /* More's tile, by openDest's own road */
  }
  if (id === 'dashboard' || id === 'gear') {
    for (let i = 0; i < 3; i++) {
      const k = await frameKind(P);
      if (k === 'gear-root') return true;
      if (k === 'closed') await tapTop(P.page, '[data-dash-ctl="gear"]', timeout);
      else if (k === 'menu-root') await tapTop(P.page, '[data-dash-frame] [data-dash-ctl="back"]', timeout);
      else await dashMenuRoot(P, { timeout });
      await P.page.waitForTimeout(350);
    }
    return (await frameKind(P)) === 'gear-root';
  }
  if (SELF_IS_BRO[id]) id = SELF_IS_BRO[id];
  if (LIFE_OF[id]) { await dashOpen(P, 'skills', { timeout }); await tapTop(P.page, `[data-life-door="${LIFE_OF[id]}"]`, timeout); await P.page.waitForTimeout(350); return true; }
  await dashMenuRoot(P, { timeout });
  if (id === 'more' || id === 'menu') return true;
  /* v2.3.6683 (card UI2-bro): Bro's own pages through Bro's six doors (src/game/broHub.js):
     Character and Combat (today's pages under the header), Life Skills, Feats, Pets */
  const bro = STRIP_OF[id] ? 'strip' : BRO_DOOR_OF[COMBAT_OF[id] ? 'broCombat' : FEATS_OF[id] ? 'achievements' : id];
  if (bro) {
    await tapTop(P.page, '[data-dash-grid="menu"] [data-dest="hero"]', timeout);
    await P.page.waitForTimeout(350);
    if (STRIP_OF[id]) {
      await tapTop(P.page, `[data-bro-strip] [data-bro-fact="${STRIP_OF[id]}"]`, timeout);
      await P.page.waitForTimeout(350);
      return true;
    }
    /* v2.3.6843 (card UI4 PR 4): V17's Bro (?v17bro, on by default) leads with the weapons: a weapon's page
       is one tap; the Combat hub's road is the HUD's weapon bar (Bro, the hub, the held weapon) and its Back;
       the other doors are on the page or its quiet strip, which pages by whole entries (its "more") */
    if (await P.page.locator('[data-bro-v17]').count().catch(() => 0)) {
      if (COMBAT_OF[id]) { await tapTop(P.page, `[data-bro-weapon="${COMBAT_OF[id]}"]`, timeout); await P.page.waitForTimeout(350); return true; }
      if (bro === 'combat') {
        await tapTop(P.page, '[data-hudart-bar]', timeout);
        await P.page.waitForTimeout(500);
        await tapTop(P.page, '[data-dash-frame] [data-dash-ctl="back"]', timeout);
        await P.page.waitForTimeout(350);
        return true;
      }
      for (let i = 0; i < 6 && !(await P.page.locator(`[data-bro-v17] [data-dest="${bro}"]`).count().catch(() => 0)); i++) {
        await tapTop(P.page, '[data-bro-v17] [data-u2-strip-more]', timeout);
        await P.page.waitForTimeout(250);
      }
      await tapTop(P.page, `[data-bro-v17] [data-dest="${bro}"]`, timeout);
      await P.page.waitForTimeout(350);
      if (FEATS_OF[id]) { await tapTop(P.page, `[data-feats-page] [data-feats-door="${FEATS_OF[id]}"]`, timeout); await P.page.waitForTimeout(350); }
      return true;
    }
    await tapTop(P.page, `[data-dash-grid="bro"] [data-dest="${bro}"]`, timeout);
    await P.page.waitForTimeout(350);
    if (COMBAT_OF[id]) {
      await tapTop(P.page, `[data-combat-hub] [data-combat-door="${COMBAT_OF[id]}"]`, timeout);
      await P.page.waitForTimeout(350);
    }
    if (FEATS_OF[id]) {
      await tapTop(P.page, `[data-feats-page] [data-feats-door="${FEATS_OF[id]}"]`, timeout);
      await P.page.waitForTimeout(350);
    }
    return true;
  }
  const hub = HUB_OF[id];
  const door = hub ? MENU_DOOR[hub] : (MENU_DOOR[id] || id);
  await tapTop(P.page, `[data-dash-grid="menu"] [data-dest="${door}"]`, timeout);
  if (hub) {
    await P.page.waitForTimeout(350);
    await tapTop(P.page, `[data-dash-grid="${hub}"] [data-dest="${id}"]`, timeout);
  }
  await P.page.waitForTimeout(350);
  return true;
}

/** Close the bottom sheet back to the bar — the resting state.
 *
 *  v2.3.2195: openDest has had no counterpart, and the day that mattered was
 *  the day the quest panel's Accept was removed: mp-tutorial reads the quest
 *  detail in the sheet and then has to walk up to the giver, and the NPC
 *  proximity opener is gated on `dashboardPanelBus.state.mode === 'bar'`
 *  (BroTown.jsx ~5397 — "the nav rail's destinations render over the world
 *  just like the modals do").  With the sheet still open, walking up to Mayor
 *  Bro does nothing at all, which reads in a test as a broken NPC rather than
 *  as a scenario that never put its menu away.
 *
 *  Taps the fold chip, which is what a player taps: in expanded mode its
 *  handler is `toBar()`.  Returns the bus's own verdict, so a chip that stops
 *  closing the sheet fails here instead of somewhere downstream.
 */
export async function closeDest(P, { timeout = 6000 } = {}) {
  const sel = '[data-dash-fold]';
  if (await P.page.locator(sel).first().isVisible().catch(() => false)) {
    await tapTop(P.page, sel, timeout).catch(() => {});
  }
  await P.page.waitForTimeout(500);
  return P.page.evaluate(() => {
    const b = window.__broDashPanelBus;
    return !b || b.state.mode === 'bar';
  });
}

/* ═══ v2.3.2526: A FIRST JOIN ARRIVES WITH THE BAND FOLDED ═══
 *
 * v2.3.2495 folds the dashboard on a brand-new bro's first join (owner: the
 * first thing a new player should see is the world, with a ring on the chip
 * that brings the band back).  Every client this harness makes IS a brand-new
 * bro, so from that version on the resting three-column row -- BAG / EQUIPPED
 * / COMBAT -- is simply not in the DOM when a scenario arrives.
 *
 * That is correct behaviour and a broken PRECONDITION, and the two are easy to
 * confuse: mp-bandsummary read zero combat pills and reported the pills gone,
 * and mp-worldtext pressed the fold chip to fold a band that was already
 * folded and measured the zoom backwards.  Neither failure is about the thing
 * its scenario tests.
 *
 * So the precondition is stated once, here, rather than guessed at in each
 * scenario.  It taps the real chip, like closeDest above: a chip that stops
 * unfolding the band should fail the scenario that needs it rather than be
 * worked around by writing the bus.  Idempotent -- an open band is left alone
 * -- and it returns the state it arrived in, so a caller whose subject IS the
 * first join can assert on that instead. */
export async function unfoldBand(P, { timeout = 6000 } = {}) {
  const read = () => P.page.evaluate(() => {
    const b = document.querySelector('[data-dash-fold]');
    return b ? b.getAttribute('data-dash-fold') : null;
  });
  const arrived = await read();
  if (arrived !== 'min') return { arrived, now: arrived };
  await tapTop(P.page, '[data-dash-fold]', timeout).catch(() => {});
  await P.page.waitForTimeout(900);
  return { arrived, now: await read() };
}

/* v2.3.6581: the band folded, the other way round from unfoldBand: the owner's
   "64 px tall" and a phone's folded canvas (390x806) are measured with the
   dashboard down, and a fresh player arrives with it OPEN.  Taps the real chip;
   idempotent (a folded band is left alone); returns the state it arrived in. */
export async function foldBand(P, { timeout = 6000 } = {}) {
  const read = () => P.page.evaluate(() => {
    const b = document.querySelector('[data-dash-fold]');
    return b ? b.getAttribute('data-dash-fold') : null;
  });
  const arrived = await read();
  if (arrived !== 'open') return { arrived, now: arrived };
  await tapTop(P.page, '[data-dash-fold="open"]', timeout).catch(() => {});
  await P.page.waitForTimeout(900);
  return { arrived, now: await read() };
}

/* ── PIXELS ────────────────────────────────────────────────────────────────
 * Some things can only be proven by looking at the screen.  The obvious way —
 * getImageData on the game canvas — returns BLANK: the WebGL context has no
 * preserveDrawingBuffer, so the buffer is gone by the time script runs.  A
 * Playwright screenshot does capture it, but it arrives as a PNG and there is
 * no image decoder in this repo (sharp/jimp are not installed, and the QA
 * harness earning a native dependency for one assertion is a bad trade).
 *
 * So: decode it here.  Playwright emits a non-interlaced 8-bit truecolour PNG,
 * which is a short parse over zlib — which Node already ships.  This is
 * deliberately minimal and asserts the shape it expects rather than trying to
 * be a general decoder.
 */
/* ═══ v2.3.2078: MOVE THERE, DO NOT TELEPORT THERE ═══
 * Lifted verbatim in behaviour from mp-harvest (v2.3.1706), which learned it
 * the hard way: movement.js caps a move at `500 * dt + 80` px and, on reject,
 * "drops EVERYTHING so a cheater can't flip blocking/dodging/dead while
 * teleporting" — and a reject does NOT write ps.x, so every later move is
 * still the same illegal distance from the server's stale position.  Once
 * rejected, rejected forever, with the client looking perfectly healthy.
 * 100px hops with a beat between them sit well inside the cap.
 *
 * A COLOUR-CLEAN PATCH OF TOWN, for the scenarios that count pixels on the
 * character: measured off town_v17.webp and its walk grid — walkable, more
 * than 110px clear of all twelve props, and zero pixels matching any of the
 * four probe colours (pink/green/blue/red) in the box a figure crop covers.
 * The plaza spawn is NOT such a patch since v2.3.2069 put the fountain there.
 */
/* v2.3.2628: re-measured after town went 52x55 -> 68x72 (zones.js) and the
   props were spread across the bigger plateau.  The old spot is now 130px
   from the fountain and the bank stands near where it used to be clear.
   (1350,1350) is 100% cobble over the whole figure crop and 288px from the
   nearest prop -- the farthest open patch the plaza has. */
export const TOWN_CLEAN_SPOT = { x: 1350, y: 1350 };

/* ═══ v2.3.2435: EQUIP A WEAPON, AND MEAN THE SLOT AS WELL ═══
 *
 * Lifted verbatim out of mp-hitmatrix so mp-hitreal can drive the same six
 * weapon rows without a second copy of it, because the bug this helper exists
 * to avoid is one a second copy would silently reintroduce.
 *
 * EQUIPPING TAKES THE WEAPON OUT OF THE STASH.  So the second time a row asks
 * for a weapon it is no longer there to find, and a helper that only searches
 * the stash bails — WITHOUT setting the active slot, leaving whatever the
 * previous row was holding.  The first working run of mp-hitmatrix did exactly
 * that: by the PvP half the sword rows were swinging a STAFF, which reported
 * "PvP sword never reaches the wire" and looks exactly like a broken melee
 * gate.  It was mislabelled rows.  Already-equipped is therefore success, not
 * failure, and the active slot is set on BOTH paths.
 *
 * `stashSlot` is the equipment slot the worker files it under
 * (weapon | rangedWeapon | staffWeapon); `activeSlot` is which one the player
 * is holding (melee | ranged | staff).  They are different vocabularies and
 * passing one for the other equips correctly and then fires the wrong
 * weapon. */
export function equipWeapon(P, wantType, stashSlot, activeSlot) {
  return P.page.evaluate(({ wantType, slot, activeSlot }) => {
    const S = window._gameState && window._gameState.current, R = S && S.rpg;
    if (!R || !S.channel) return { ok: false, why: 'no state' };
    const held = slot === 'weapon' ? R.weapon : slot === 'rangedWeapon' ? R.rangedWeapon : R.staffWeapon;
    if (held && held.type === wantType) {
      S.channel.send({ type: 'set_active_slot', payload: { slot: activeSlot } });
      R.activeSlot = activeSlot; S._userCycledSlot = true;
      return { ok: true, already: true };
    }
    const i = (R.weaponStash || []).findIndex((w) => w && w.type === wantType);
    if (i < 0) return { ok: false, why: 'not in stash', stash: (R.weaponStash || []).map((w) => w && w.type) };
    S.channel.send({ type: 'equip_request', payload: { stashIdx: i, slot } });
    S.channel.send({ type: 'set_active_slot', payload: { slot: activeSlot } });
    R.activeSlot = activeSlot;
    S._userCycledSlot = true;
    return { ok: true, idx: i };
  }, { wantType, slot: stashSlot, activeSlot });
}

/* v2.3.3344: a context's Login Key AND its device token, to bring the same
   player back in a new context ON THE SAME DEVICE (a relaunch, a fresh tab):
   newPlayer(browser, { ..., ...H.keyAndDevice(await ...) }) takes both.  A
   scenario that means a NEW device passes the key alone and the owner's pass
   (letDeviceIn), or expects the device screen. */
export function keyAndDevice(P) {
  return P.page.evaluate(() => {
    let phrase = null, device = null;
    try { phrase = localStorage.getItem('bt_passphrase'); device = localStorage.getItem('bt_device'); } catch (e) { /* none */ }
    return { phrase, device };
  });
}

/* v2.3.3344: a device token made from a Login Key (newPlayer's `device`):
   the same key, the same token, in every context -- 32-bit FNV-1a, base 36 */
export function devTokenOf(key) {
  let h = 0x811c9dc5;
  const s = String(key || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

/* ═══ v2.3.3334: A BOW OR A STAFF THE WORKER HOLDS, AS A REAL PLAYER'S ═══
 * Since v2.3.3334 a bow or staff hit on a monster needs that weapon in the
 * WORKER's own slot (server/src/hitproof.js), and the phone's copy is never
 * asked: a bow written into the page (`S.rpg.rangedWeapon = {...}`) fires,
 * flies and pops its numbers there, and the worker refuses every hit it lands
 * -- its monsters unhurt, unshoved, never killed.  A scenario whose bow or
 * staff hits must land arms the worker the way a player is armed: the test
 * panel's starter weapons into the bag (/dev/kit), then the game's own
 * equip_request for each kind asked, the phone's own weapon taken out of its
 * hand first (equipWeapon takes one already held as equipped and sends
 * nothing).  Resolves to the kinds the WORKER put in hand, read off its answer:
 * its player_state takes the weapon out of the bag, and nothing else on the
 * phone moves the bag.  The scenario may write its own weapon into the page
 * afterwards; the worker keeps the starter.  A monster made on the page
 * (F.createMonster) is the page's alone and needs none of this.  TRAPS §207. */
export async function armWorker(P, wsPort, playerId, kinds = ['bow', 'staff']) {
  const SLOT = { bow: ['rangedWeapon', 'ranged'], staff: ['staffWeapon', 'staff'] };
  const look = (k, s) => P.page.evaluate(({ k, s }) => {
    const R = (window._gameState && window._gameState.current && window._gameState.current.rpg) || {};
    return { inBag: (R.weaponStash || []).filter((w) => w && w.type === k).length, held: !!(R[s] && R[s].type === k) };
  }, { k, s });
  await devOp(wsPort, 'kit', playerId, { what: 'weapons' }).catch(() => null);
  const armed = [];
  for (const k of kinds) {
    const [slot, active] = SLOT[k];
    let v = await look(k, slot);
    for (let i = 0; i < 60 && !v.inBag; i++) { await P.page.waitForTimeout(250); v = await look(k, slot); }
    if (!v.inBag) continue;
    const before = v.inBag;
    await P.page.evaluate((s) => { const R = window._gameState.current.rpg; if (R) R[s] = null; }, slot);
    await equipWeapon(P, k, slot, active);
    for (let i = 0; i < 60; i++) {
      v = await look(k, slot);
      if (v.held && v.inBag === before - 1) { armed.push(k); break; }
      await P.page.waitForTimeout(250);
    }
  }
  return armed;
}

/* ═══ v2.3.3513: A WEAPON'S GEM IS THE WORKER'S (server/src/weapongem.js) ═══
 * The worker reads each hit's element from ITS copy of the weapon since
 * v2.3.3513, never from the claim -- so a gem written on the page alone
 * carries nothing.  A scenario that needs a weapon with an element sets it the
 * way a player does: a polished gem from the dev kit, Take out (the
 * Blacksmith's op) for a gem already in, then weapon_gem.  `gem` null takes the
 * gem out.  True once the page's weapon (from the worker's player_state)
 * shows it; false with no weapon in that slot. */
export async function weaponGem(P, wsPort, playerId, slot = 'weapon', gem = null) {
  const cur = () => P.page.evaluate((s) => {
    const R = window._gameState && window._gameState.current && window._gameState.current.rpg;
    const w = R && R[s];
    return w ? (w.element1 || null) : undefined;
  }, slot);
  let now = await cur();
  if (now === undefined) return false;
  if (now === gem) return true;
  if (now) {
    await grant(wsPort, playerId, 'gold', { amount: 1000 });
    await P.page.waitForTimeout(300);
    await P.page.evaluate((s) => window._gameState.current.channel.send({ type: 'amulet_forge_request', payload: { op: 'extract', target: s } }), slot);
    for (let i = 0; i < 40 && now; i++) { await P.page.waitForTimeout(250); now = await cur(); }
    if (now) return false;
  }
  if (!gem) return true;
  await devOp(wsPort, 'kit', playerId, { what: 'gems', count: 1 });
  await P.page.waitForTimeout(400);
  await P.page.evaluate(({ s, g }) => window._gameState.current.channel.send({ type: 'weapon_gem', payload: { slot: s, gem: g } }), { s: slot, g: gem });
  for (let i = 0; i < 40 && now !== gem; i++) { await P.page.waitForTimeout(250); now = await cur(); }
  return now === gem;
}

/* ═══ v2.3.2435: THE OWNER'S TEST KIT, OVER HTTP ═══
 * The four /api/admin/dev ops (devtools.js).  They are POSTs carrying the
 * player id IN THE BODY — only /dev/state takes it as a query param — and a
 * call that puts it in the URL comes back `{ok:false, error:'playerId
 * required'}` with a 400, which is easy to skim past as a transport failure.
 * They exist so a scenario does not have to play the tutorial to reach a
 * gated zone, and they are the same buttons the owner taps in the test panel. */
/* ═══ v2.3.2700: OPEN EVERY ZONE AND WARP, THROUGH THE REAL TEST PANEL ═══
 * mp-zonedecor carries its own copy of this dance; mp-propshots and
 * mp-shieldbonk share this one rather than make it three.  Long-press the zone
 * title for the test panel, save the admin key, "Finish all quests" (which
 * opens every zone on the worker), then tap the destination.  Returns the
 * worker's view of the zones so a caller can assert the unlock landed. */
export async function warpToZone(P, { wsPort, label, zoneId, settleMs = 3500 }) {
  const holdTitle = (ms) => P.page.evaluate(async (hold) => {
    const el = document.querySelector('.bt-zone-header__title');
    if (!el) return 'no title element';
    const r = el.getBoundingClientRect();
    const opts = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch' };
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
    await new Promise((res) => setTimeout(res, hold));
    el.dispatchEvent(new PointerEvent('pointerup', opts));
    return 'ok';
  }, ms);
  const panelUp = () => P.page.evaluate(() =>
    !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));
  const tap = (text) => P.page.evaluate((t) => {
    const b = Array.from(document.querySelectorAll('button')).find((n) => (n.textContent || '').indexOf(t) >= 0);
    if (!b) return false;
    b.click();
    return true;
  }, text);
  /* v2.3.3425: the panel waited for, up to 10 s, not a set 900 ms.  It is
     a lazy chunk (ZoneHeader openDev), and on a box drawing a few frames a
     second it came up after the wait: the key and "Finish all quests" then
     found nothing to press, the zones stayed shut, and the warp went nowhere
     (mp-pvpnumbers' watcher stayed in town in two runs of 2026-10-18 out of
     three).  It returns as soon as the panel is up. */
  const openPanel = async () => {
    if (await panelUp()) return true;
    await holdTitle(1500);
    for (let i = 0; i < 40; i++) {
      if (await panelUp()) return true;
      await P.page.waitForTimeout(250);
    }
    return panelUp();
  };
  await openPanel();
  /* (the key's box, or the panel already keyed: either is the panel ready) */
  await P.page.waitForFunction(() => !!document.querySelector('input[type="password"]')
    || Array.from(document.querySelectorAll('button')).some((n) => (n.textContent || '').indexOf('Finish all quests') >= 0),
  null, { timeout: 10000 }).catch(() => {});
  await P.page.evaluate((k) => {
    const inp = document.querySelector('input[type="password"]');
    if (!inp) return;
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    set.call(inp, k);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }, ADMIN_KEY);
  await tap('Save key');
  await P.page.waitForTimeout(1500);
  await tap('Finish all quests');
  await P.page.waitForTimeout(2000);
  const myId = await readState(P, (S) => S.myId);
  const seeded = await (await fetch('http://127.0.0.1:' + wsPort + '/api/admin/dev/state?id=' + encodeURIComponent(myId),
    { headers: { Authorization: 'Bearer ' + ADMIN_KEY } })).json();
  await openPanel();
  await tap(label);
  await waitFor(P, (S) => S.currentZone, (z) => z === zoneId, { timeout: 90000, label: 'arrive in ' + zoneId });
  await P.page.waitForTimeout(settleMs);
  return seeded;
}

/* ═══ v2.3.3344: THE OWNER LETS ONE NEW DEVICE IN ═══
 * A character's key works only on the devices it is played on
 * (server/src/devicelock.js).  A scenario that brings a character to a second
 * browser AS A NEW DEVICE does what the owner does for a player moving phones:
 * the Test panel's "Let one new device in" (/api/admin/device-pass), good for
 * one device within 30 minutes. */
export async function letDeviceIn(wsPort, playerId) {
  const res = await fetch(`http://127.0.0.1:${wsPort}/api/admin/device-pass`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ADMIN_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerId }),
  });
  return res.json();
}


/* ═══ v2.3.3357: A FRESH MINUTE AT THE LOGIN DOOR ═══
 * The login door counts every try by the caller's address, 20 a minute
 * (server/src/account.js ACCOUNT.IP_MAX_ATTEMPTS / IP_WINDOW_MS), and on this
 * machine every page of a run is ONE address ('unknown': no CF-Connecting-IP).
 * A scenario right after one that looks many characters up (mp-roster's
 * picker asks the door about every row) can find the minute spent and its own
 * door calls answered 'rate': mp-pickerrestart's restart did, on main too.
 * So a scenario whose subject is a door call starts on a fresh minute: tries
 * are sent until one is refused 'rate' (the minute used up, if it was not),
 * then one every 5 s until one is let through, the first of a new minute.  At
 * most ~70 s; returns how long it waited (-1 if the door never let one
 * through). */
export async function freshDoorMinute(wsPort, { timeout = 75000 } = {}) {
  const t0 = Date.now();
  const tryDoor = async () => {
    try {
      const r = await (await fetch(`http://127.0.0.1:${wsPort}/api/account/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phrase: 'qa-fresh-door-minute-0' }),
      })).json();
      return r && r.reason === 'rate' ? 'rate' : 'open';
    } catch (e) { return 'down'; }
  };
  let spent = false;
  for (let i = 0; i < 25 && !spent; i++) spent = (await tryDoor()) === 'rate';
  if (!spent) return Date.now() - t0;   /* a door with no limit: nothing to wait for */
  while (Date.now() - t0 < timeout) {
    await new Promise((res) => setTimeout(res, 5000));
    if ((await tryDoor()) === 'open') return Date.now() - t0;
  }
  return -1;
}

export async function devOp(wsPort, op, playerId, body) {
  const res = await fetch(`http://127.0.0.1:${wsPort}/api/admin/dev/${op}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ADMIN_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ playerId }, body || {})),
  });
  return res.json();
}

/* v2.3.3321: a room's live flag set (a boolean or a number) or, with null,
   cleared -- POST / DELETE /api/admin/flags (liveops.js).  The main room
   unless `room` is named.  A scenario that sets one clears it before it ends:
   one worker serves the whole run. */
export async function liveFlag(wsPort, name, value, room) {
  const qs = new URLSearchParams();
  if (room) qs.set('room', room);
  if (value === null) qs.set('name', name);
  const q = qs.toString() ? '?' + qs.toString() : '';
  const res = await fetch(`http://127.0.0.1:${wsPort}/api/admin/flags${q}`, value === null
    ? { method: 'DELETE', headers: { Authorization: `Bearer ${ADMIN_KEY}` } }
    : { method: 'POST', headers: { Authorization: `Bearer ${ADMIN_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name, value }) });
  return res.json().catch(() => ({ ok: false, status: res.status }));
}

/* ═══ v2.3.3283: A WALK PACED BY THE PAGE'S FRAMES ═══
 * hopTo moves the bro 100 px a hop whatever the page's frame rate, and the
 * Wheel's ground lays its pieces once a frame (wheelGround.js: three in
 * flight, each back no sooner than the frame after its ask).  On a phone at
 * 60 fps a 260 ms hop is ~16 frames, about five of the worker's round trips;
 * on a box whose page draws a frame every 400 ms the same hop is under one
 * frame, and no loader could keep up -- on main, mp-wheeltrial's walk popped
 * 125 pieces in, and mp-wheelnet's short pieces were all freed behind the
 * walk before one could be mended.  This is the gap for a hop that gives the
 * loader as many round trips as a phone's: `frames` of this page's frames
 * (a round trip is one where a frame outlasts the worker's ~90 ms piece),
 * never under `min` -- 260 ms on any page drawing faster than 104 ms a
 * frame, so a fast machine walks exactly as before.  The game's own walk
 * moves at most 3 steps a frame (dtScale), so even paced the walk is still
 * several times faster than the bro could go on that page. */
export async function hopGap(P, { frames = 2.5, min = 260 } = {}) {
  const ms = await P.page.evaluate(() => new Promise((res) => {
    const d = [];
    let last = null;
    const tick = (now) => {
      if (last != null) d.push(now - last);
      last = now;
      if (d.length >= 10) { d.sort((a, b) => a - b); res(d[d.length >> 1]); } else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  return { gap: Math.max(min, Math.round(frames * ms)), frameMs: Math.round(ms) };
}

/* ═══ v2.3.3283: OPEN THE OLD LANDS, AS THE CHECKS ALWAYS DID ═══
 * The checks that walk the old lands opened them by accepting tut_1 to tut_4
 * at once (each opens one land: QUEST_ZONE_GATE, movement.js).  Since
 * v2.3.3179 the worker refuses a step taken ahead of the step before it
 * (quests.js _questBarred 'order'), so only tut_1 was taken: Frost Ridge
 * opened, and the Verdant Wilds, the Wind Dunes and the Flame Fields stayed
 * shut ("not on your map yet") -- mp-monstertrim and mp-townscenery never
 * reached Ember on main.  tut_1 is still accepted the player's way (its sword
 * and shield are paid on accept), and the admin road's /dev/unlock marked the
 * first quest of every other gated land 'active': the state the old loop
 * left, paying nothing.
 * v2.3.4805: the old lands are closed (v2.3.4675) and the worker's quest gates
 * and /dev/unlock are gone (v2.3.4853), so only tut_1 is accepted; nothing is
 * waited for (tut_4 never opens a land now). */
export async function openLands(P, wsPort) {
  await P.page.evaluate(() => {
    const S = window._gameState && window._gameState.current;
    if (S && S.channel) S.channel.send({ type: 'quest_accept', payload: { questId: 'tut_1' } });
  });
  await P.page.waitForTimeout(800);
  return { ok: true, retired: true };
}

/* ═══ v2.3.3283: A REAL KEYSTROKE EVERY 20 s ═══
 * The page logs itself out after two minutes without REAL input (wsClient
 * idleLogout), and a scenario that walks by page.evaluate makes none however
 * busy it looks -- the worker then has no player ("server": null).  Control
 * does nothing in the game (Shift is the sprint since v2.3.3006); mp-elemhits
 * and mp-beastmaster carry the same loop.  Timed in node, so a closed page
 * ends it instead of making it spin.  Returns the function that stops it. */
export function keepAlive(P, everyMs = 20000) {
  let stop = false;
  (async () => {
    while (!stop && !P.page.isClosed()) {
      await P.page.keyboard.press('Control').catch(() => {});
      for (let t = 0; t < everyMs && !stop; t += 500) await new Promise((r) => setTimeout(r, 500));
    }
  })();
  return () => { stop = true; };
}

export async function hopTo(P, tx, ty, { step = 100, gap = 260, tries = 40 } = {}) {
  /* v2.3.3315: enough hops for the distance -- the long Wheel's spots are
     five times further out than the `tries` a scenario counted for the short
     one (wheelGeom, above) */
  try {
    const d0 = await P.page.evaluate(({ x, y }) => { const S = window._gameState.current; return Math.hypot(x - S.player.x, y - S.player.y); }, { x: tx, y: ty });
    if (d0 > 0) tries = Math.max(tries, Math.ceil(d0 / step) + 8);
  } catch { /* the page's own trouble: the tries asked for */ }
  /* v2.3.5400: the walk ends where its zone does.  A door fires before its
     marker's own point (the farm's gate opens 2 tiles off), and the hops
     left over went on in the zone it led to, toward a point of the old one:
     out of the farm's gate, 80 px a hop into Frost Ridge (mp-farmmusic
     step 4, card Y; docs/plan/census/red.md row 3). */
  let zone0 = null;
  for (let i = 0; i < tries; i++) {
    const done = await P.page.evaluate(({ x, y, s, z0 }) => {
      const S = window._gameState.current;
      if (z0 && S.currentZone !== z0) return 'left';
      const dx = x - S.player.x, dy = y - S.player.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) { S.player.vx = 0; S.player.vy = 0; return true; }
      const k = Math.min(s, d);
      S.player.x += (dx / d) * k;
      S.player.y += (dy / d) * k;
      return S.currentZone;
    }, { x: tx, y: ty, s: step, z0: zone0 });
    if (done === 'left') return false;   /* v2.3.5400: through a door: not there, and not moved on */
    if (typeof done === 'string' && zone0 == null) zone0 = done;
    await P.page.waitForTimeout(gap);   /* > the 198ms solo move gap */
    if (done === true) return true;
  }
  return false;
}

/* ═══ v2.3.3656: A TRIP BY THE CLOCK, NOT BY THE PAGE'S ROUND TRIPS ═══
 * hopTo moves `step` px per page.evaluate, and an evaluate waits for the
 * page's main thread.  On a CI runner drawing a dpr-3 phone in software that
 * round trip grew to 1-3 s, so mp-membudget's 5,772 px from BroTown to the
 * Flame Fields took 124-134 s each way (65 s on Oct 21), and the memory check
 * ran past its job's 20 minutes on every pull request.
 *
 * glideTo moves the player INSIDE the page, by the wall clock: `speed` px a
 * second however few frames the page draws, under the worker's move budget
 * (it refills at 500 px/s: server/src/movement.js MOVE_BUDGET), so the
 * worker's copy keeps pace and the monsters round the end are sent as you
 * arrive.  One evaluate for the whole trip.  A frame that stalls moves at most
 * a second's worth.  Like hopTo it writes the position straight (no walls),
 * and resolves true once within 6 px, false at `timeoutMs`. */
export async function glideTo(P, tx, ty, { speed = 450, timeoutMs = 120000 } = {}) {
  return P.page.evaluate(({ x, y, v, lim }) => new Promise((resolve) => {
    const t0 = performance.now();
    let last = t0;
    const iv = setInterval(() => {
      const S = window._gameState && window._gameState.current;
      const now = performance.now();
      const dt = Math.min(1000, now - last);
      last = now;
      if (now - t0 > lim) { clearInterval(iv); resolve(false); return; }
      if (!S || !S.player) return;
      const dx = x - S.player.x, dy = y - S.player.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) { S.player.vx = 0; S.player.vy = 0; clearInterval(iv); resolve(true); return; }
      const k = Math.min(d, v * dt / 1000);
      S.player.x += (dx / d) * k;
      S.player.y += (dy / d) * k;
    }, 50);
  }), { x: tx, y: ty, v: speed, lim: timeoutMs });
}

/* ═══ v2.3.2078: THE BOX A COLOUR PROBE MAY COUNT PIXELS IN ═══
 * mp-facingside, mp-cosmpose and mp-skinworld each carried their own copy of
 * `x = c.x - 44, y = c.y - 86, 88 x 104` — a box about twice the figure, with
 * the character sitting in its bottom-middle and the town filling the rest.
 * That was survivable while the spawn looked at bare cobbles.  When v2.3.2069
 * moved the fountain into the plaza the spawn ended up in front of it, and
 * the CONTROL frame — a character with no drawings on him at all — started
 * reading 4455 blue pixels off the water.  Four assertions in mp-facingside
 * and six in mp-cosmpose failed, none of them about the art they name.
 *
 * The box below was measured off that control render (tools/qa/mp/out/
 * facingside-00-control.png, 88x104 at dpr 2): the head's top row sits 37 CSS
 * px above the feet and the figure is ~28 px across at the shoulders.  40x46
 * clears both with margin and stops well below the basin.  Grey fountain
 * stone can still clip the top corners and that is fine — none of the four
 * colour tests (isPink/isGreen/isBlue/isRed) fires on a neutral.
 *
 * Anchored on `__btPlayerDrawn()` when the client offers it (entityRenderer,
 * same version) so the mining -8px lift and the build-scale shift are
 * included, and on S.player otherwise, which is what the old copies did.
 *
 * Returns null when the box would run off the viewport, exactly as before —
 * a caller treats that as "could not be located", not as zero pixels.
 */
export async function figureBox(P, { pad = 0, peerId = null } = {}) {
  const c = await P.page.evaluate((pid) => {
    const S = window._gameState.current;
    const r = document.querySelector('canvas').getBoundingClientRect();
    /* A peer has no drawn-box probe of its own, so its anchor is the position
       the renderer draws it at — and that is renderX/renderY, the smoothed
       interpolation, NOT the raw x/y off the last packet (entityRenderer:
       `display.x = other.renderX || other.x || 0`).
       v2.3.2078: the difference did not matter to the old 88x104 box and
       matters a great deal to a 40x46 one — a peer mid-interpolation sits far
       enough from its packet position to fall outside the tighter crop, which
       reads as "the other player cannot see his tattoos" on a frame where he
       plainly can. */
    const src = pid ? (S.others || {})[pid] : S.player;
    if (!src || typeof src.x !== 'number') return null;
    /* v2.3.2083: a PEER now has a drawn-position probe of its own
       (__btPeersDrawn, entityRenderer), so its crop is anchored on the frame
       the renderer actually painted rather than on renderX/renderY read a
       moment later.  That gap is invisible on a standing peer and is most of
       a running one's body: mp-cosmpose's `pinkMin` is a MINIMUM over dozens
       of samples, so a single crop that missed reported "the other player
       cannot see his tattoos" about a character covered in them.
       The pad-the-box fix was tried first and is wrong — the margin reaches
       the grass and the no-art control starts counting the town (TRAPS §34). */
    const d = pid
      ? (window.__btPeersDrawn ? window.__btPeersDrawn(pid) : null)
      : (window.__btPlayerDrawn ? window.__btPlayerDrawn() : null);
    const wx = d ? d.x : (pid && src.renderX != null ? src.renderX : src.x);
    const wy = d ? d.footY : (pid && src.renderY != null ? src.renderY : src.y);
    return { x: r.left + (wx - S.camera.x) * (S._worldScaleX || 1),
             y: r.top + (wy - S.camera.y) * (S._worldScaleY || 1),
             vw: innerWidth, vh: innerHeight,
             drawn: !!d, facing: S._facing || null,
             /* v2.3.2249: the crop has to follow the zoom -- see below. */
             worldScale: S._worldScaleX || 1 };
  }, peerId);
  if (!c) return null;
  /* ═══ v2.3.2249: THE CROP FOLLOWS THE ZOOM ═══
     40x46 anchored 20 left and 44 up of the foot was measured against a world
     scale of 2/3, which was the only scale the game had when v2.3.2078 tightened
     this box.  v2.3.2247 made the scale PER ZONE, so a fixed CSS-px crop stopped
     framing the character and started framing the character plus a margin of
     whatever he is standing on: at scale 0.45 the figure is 67% of its old
     linear size, so more than half the box is ground.

     That is not a cosmetic drift -- it broke the CONTROLS, which is the part
     that makes these scenarios evidence at all.  Measured: mp-facingside's
     "with no drawings at all, none of the four colours appears on him" started
     finding 14 blue and 6 red pixels of town cobble inside the box, i.e. the
     no-art control was reading scenery as art (TRAPS §34, one zoom level down).

     So the box scales with the live world scale and frames the same body at any
     zoom.  REF_WORLD_SCALE is the scale it was calibrated at, not a tuning knob.

     `k` rides along non-enumerably: a scenario whose threshold is an ABSOLUTE
     pixel count calibrated at the old size divides by k*k to compare like with
     like, instead of re-deriving a number every time the zoom moves. */
  const REF_WORLD_SCALE = 2 / 3;
  const k = Math.max(0.05, (c.worldScale || REF_WORLD_SCALE) / REF_WORLD_SCALE);
  const w = Math.round(40 * k) + pad * 2, h = Math.round(46 * k) + pad * 2;
  const x = Math.round(c.x - 20 * k - pad), y = Math.round(c.y - 44 * k - pad);
  if (x < 0 || y < 0 || x + w > c.vw || y + h > c.vh) return null;
  /* Geometry ONLY on the enumerable side: this object is handed straight to
     page.screenshot({ clip }), which is not the place to find out whether a
     stray key is tolerated.  The diagnostics ride non-enumerably. */
  const box = { x, y, width: w, height: h };
  Object.defineProperty(box, 'facing', { value: c.facing, enumerable: false });
  Object.defineProperty(box, 'drawn', { value: c.drawn, enumerable: false });
  Object.defineProperty(box, 'k', { value: k, enumerable: false });
  return box;
}

export async function screenshotPixels(P, clip) {
  const buf = await P.page.screenshot(clip ? { clip } : {});
  return decodePng(buf);
}

export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let off = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9];
      if (data[12] !== 0) throw new Error('interlaced PNG unsupported');
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`unsupported PNG: depth ${bitDepth} colour ${colorType}`);
  }
  const ch = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * ch;
  const out = Buffer.alloc(height * stride);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride); pos += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? cur[i - ch] : 0;
      const b = prev ? prev[i] : 0;
      const c = (prev && i >= ch) ? prev[i - ch] : 0;
      let v = line[i];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      } else if (filter !== 0) throw new Error('bad PNG filter ' + filter);
      cur[i] = v & 0xff;
    }
  }
  return {
    width, height, channels: ch, data: out,
    at(x, y) { const i = y * stride + x * ch; return [out[i], out[i + 1], out[i + 2]]; },
    /* How many pixels satisfy a colour predicate.  The point of all this. */
    count(pred) {
      let n = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = y * stride + x * ch;
          if (pred(out[i], out[i + 1], out[i + 2], x, y)) n++;
        }
      }
      return n;
    },
  };
}

/** Every visible button's text — the authoritative selector list at runtime. */
export function buttonTexts(P) {
  return P.page.evaluate(() => [...document.querySelectorAll('button')]
    .filter((b) => b.offsetParent !== null)
    .map((b) => (b.textContent || '').trim().slice(0, 40)));
}

/** v2.3.2927: every control on the open player card, by id (see clickAct):
 *  [{ act, text, on, disabled }].  `on` is the relationship the control
 *  shows as already holding -- aria-pressed on the friend / mute / block
 *  toggles, data-state="member" on the party tile of someone already in
 *  your party.  `disabled` is a control that takes no tap (that same party
 *  tile, a report already sent). */
export function cardActs(P) {
  return P.page.evaluate(() => [...document.querySelectorAll('.bt-inspect-card [data-act]')]
    .map((el) => ({
      act: el.getAttribute('data-act'),
      text: (el.textContent || '').trim().slice(0, 40),
      on: el.getAttribute('aria-pressed') === 'true' || el.getAttribute('data-state') === 'member',
      disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true',
    })));
}

/** Is this text on screen?
 *
 *  Deliberately NOT leaf-only.  A friend's name sits in a div that also holds
 *  the unread badge, so a leaf-only walk reports "not shown" for a name that is
 *  plainly rendered — a false failure that costs a whole debugging round. */
export function seesText(P, text) {
  return P.page.evaluate((t) => {
    for (const el of document.body.querySelectorAll('*')) {
      if (el.offsetParent === null) continue;
      /* the nearest element that owns the text, not every ancestor */
      if (!(el.textContent || '').includes(t)) continue;
      if (![...el.children].some((c) => (c.textContent || '').includes(t))) return true;
    }
    return false;
  }, text);
}

/** Wait until a page-side predicate holds; throws with the button list on
 *  timeout so a failure says what the UI was actually showing.
 *
 *  `pred` is a function, or a STRING that page.evaluate treats as an
 *  EXPRESSION — so a string must be self-invoking (`(() => {...})()`).  A bare
 *  `() => {...}` string evaluates to a function object and silently never
 *  runs, which reads as "the UI never got there". */
export async function waitUi(P, pred, { timeout = 15000, label = 'ui' } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await P.page.evaluate(pred).catch(() => false)) return true;
    await P.page.waitForTimeout(200);
  }
  throw new Error(`timeout waiting for ${label}; visible buttons = ${JSON.stringify(await buttonTexts(P))}`);
}

/* ── wire instrumentation ──────────────────────────────────────────────── */
/** Count outbound events by name.  Lets a test distinguish "the client never
 *  sent it" from "the server never answered" — two failures that look
 *  identical from game state alone, and which point at opposite halves of the
 *  codebase. */
export async function instrumentWire(P) {
  await P.page.evaluate(() => {
    const S = window._gameState.current;
    if (!S || !S.channel || window.__wire) return;
    window.__wire = Object.create(null);
    const orig = S.channel.send.bind(S.channel);
    S.channel.send = (m) => {
      try { const k = (m && (m.event || m.type)) || '?'; window.__wire[k] = (window.__wire[k] || 0) + 1; } catch (e) { /* never break the game */ }
      return orig(m);
    };
  });
}

export function wireCounts(P) {
  return P.page.evaluate(() => Object.assign({}, window.__wire || {}));
}

/* ── tiny assertion recorder ───────────────────────────────────────────── */
/* ═══ v2.3.1827: WALK MAYOR BRO'S DIALOGUE ═══
 *
 * v2.3.1820 split the quest card in two, at the owner's ask: the NPC now
 * speaks in his own window (`.bt-npcdlg`, his lines in sequential chunks
 * behind a Next button) and the offer is a SECOND panel (`.bt-qoffer`) that
 * shows the items being handed over.  Every scenario that used to find one
 * `.bt-inspect-card` and tap Accept now has two surfaces to get through.
 *
 * One helper, because four scenarios drive this flow and four hand-rolled
 * chunk loops is how they drift apart — which is exactly what the split
 * already cost once: mp-questline went red on the retired selector while the
 * flow underneath it was working perfectly.
 *
 * Returns the surface it ended on, so a caller can assert on it rather than
 * guess: 'offer' when the offer panel is up, 'dialogue' if it ran out of
 * clicks still talking, or null if nothing opened at all.
 */
/* ═══ v2.3.3030: THE CLAIM'S CONFIRMATION IS A MOMENT, NOT A SURFACE ═══
 * After a claim the window turns into "Rewards claimed!" for ~1.9 s (the
 * owner's mockup: "shows what was received ... animate to inventory/HUD")
 * before he offers his next quest.  It carries neither `.bt-qoffer` nor
 * `.bt-npcdlg` on purpose -- nothing on it is to be acted on -- so the
 * helpers below wait it out rather than reading it as "nothing open". */
export async function waitClaimedDone(P, { timeout = 5000 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const up = await P.page.evaluate(() => !!document.querySelector('[data-qw-stage="done"]')).catch(() => false);
    if (!up) return true;
    await P.page.waitForTimeout(150);
  }
  return false;
}

export async function advanceNpcDialogue(P, { max = 12, onChunk = null } = {}) {
  await waitClaimedDone(P);
  for (let i = 0; i < max; i++) {
    const where = await P.page.evaluate(() => {
      if (document.querySelector('.bt-qoffer')) return 'offer';
      if (document.querySelector('.bt-npcdlg')) return 'dialogue';
      return null;
    });
    if (where !== 'dialogue') return where;
    /* Hand each chunk to the caller before clicking past it — his script is
       split across chunks, so a scenario asserting on what he SAYS can only
       see one line at a time otherwise. */
    if (onChunk) {
      onChunk(await P.page.evaluate(() => {
        const t = document.querySelector('.bt-npcdlg-text');
        return t ? (t.innerText || '') : '';
      }));
    }
    /* Click the Next BUTTON rather than the window: the window advances on
       any click, so tapping it works — but only the button proves the
       control a player actually aims at is wired. */
    const clicked = await P.page.evaluate(() => {
      const b = document.querySelector('.bt-npcdlg-next');
      if (!b) return false;
      b.click();
      return true;
    });
    if (!clicked) return 'dialogue';
    await P.page.waitForTimeout(220);
  }
  return P.page.evaluate(() => (document.querySelector('.bt-qoffer') ? 'offer'
    : document.querySelector('.bt-npcdlg') ? 'dialogue' : null));
}

/* ═══ v2.3.3335: A QUEST WITH NOTHING TO CHOOSE IS CLAIMED ON HIS LAST LINE ═══
 * A quest that pays no XP (tut_1 since v2.3.3335 -- the owner: "Makes no
 * sense to have to choose xp in something you've never used yet" -- and
 * Beastmaster Bro's) is the AUTO REWARD (QuestPanel, v2.3.3030): the last
 * line's "Claim reward" pays at once and he goes straight on to his next
 * quest.  There is no claim panel, so advanceNpcDialogue would walk on into
 * the NEXT quest's lines; this walks to that button and taps it ONCE, a real
 * click (see confirmQuestOffer for why).  Returns true when it was tapped --
 * or, with `press: false`, when it was reached and left unpressed.
 *
 * v2.3.3848: 15 s, not 6, for the same reason as confirmQuestOffer's (CI's
 * slower frames since the townsfolk are drawn live): with the Accept fixed,
 * #1315's run failed here instead, on tut_1 and race_1. */
export async function claimOnLastLine(P, { max = 12, timeout = 15000, press = true } = {}) {
  await waitClaimedDone(P);
  for (let i = 0; i < max; i++) {
    const label = await P.page.evaluate(() => {
      const b = document.querySelector('.bt-npcdlg-next');
      return b ? (b.innerText || '').trim() : null;
    });
    if (label == null) return false;
    if (/^claim reward$/i.test(label)) {
      if (!press) return true;
      try {
        await P.page.locator('.bt-npcdlg-next:visible').first().click({ timeout });
      } catch (e) {
        return false;
      }
      await P.page.waitForTimeout(500);
      return true;
    }
    const clicked = await P.page.evaluate(() => {
      const b = document.querySelector('.bt-npcdlg-next');
      if (!b) return false;
      b.click();
      return true;
    });
    if (!clicked) return false;
    await P.page.waitForTimeout(220);
  }
  return false;
}

/** Tap the offer panel's one primary — Accept Quest, or Claim Reward.
 *
 *  A REAL Playwright click, not an in-page `.click()`, and that is the whole
 *  point: an in-page click dispatches straight at the node and skips hit
 *  testing, so it happily "presses" a button that is underneath something
 *  else.  v2.3.1827 shipped exactly that — the offer panel rendered inside
 *  `.brotown-wrap`, the dashboard band covered the lower two thirds of it,
 *  and the centre of Claim Reward was unreachable to a finger while every
 *  in-page click in the suite kept passing.  A real click times out there,
 *  which is what a player experiences and therefore what the test must do.
 *
 *  v2.3.3848: 15 s, not 6.  CI's software renderer draws a frame far more
 *  slowly since the townsfolk are drawn live (#1301): the questline took 311 s
 *  before it, 480 s with it and ~560 s on main tonight, and a click needs a few
 *  frames (visible, stable, the hit test, then the press itself).  Accepts that
 *  passed took 4-6.5 s, and the ones over 6 s failed although the worker
 *  recorded each quest accepted, the click landing after Playwright gave up.
 *  The playable job then retried and hit its 15-minute limit (#1313, #1314).  A
 *  covered button still never takes a real click, at any timeout.
 */
export async function confirmQuestOffer(P, { timeout = 15000 } = {}) {
  const blocked = await questOfferBlocked(P);
  if (blocked) return false;
  try {
    await P.page.locator('[data-tut="qoffer-confirm"]:visible').first()
      .click({ timeout });
  } catch (e) {
    return false;
  }
  await P.page.waitForTimeout(500);
  return true;
}

/** Pick the skill an XP-paying turn-in has to name, INSIDE the offer panel.
 *
 *  v2.3.1827.  The worker refuses an XP-paying turn-in that does not name a
 *  skill (v2.3.1669), so the claim button renders aria-disabled until one is
 *  chosen — which is why a missed skill click shows up later as "the turn-in
 *  button could be clicked: false" and reads like a broken button.
 *
 *  Scoped to `.bt-qoffer` and matched on exact text, because a page-wide
 *  text search for "Melee" also finds the dashboard behind the scrim; the
 *  old call site swallowed that ambiguity with `.catch(() => {})` and left
 *  the confirm disabled with nothing to say why.  Returns false rather than
 *  throwing, so the caller can assert on it AT the point it happened.
 */
export function chooseQuestSkill(P, name) {
  return P.page.evaluate((want) => {
    const panel = document.querySelector('.bt-qoffer');
    if (!panel) return false;
    const b = Array.from(panel.querySelectorAll('button'))
      .find((x) => (x.innerText || '').trim().toLowerCase() === want.toLowerCase());
    if (!b) return false;
    b.click();
    return true;
  }, name).then(async (ok) => { await P.page.waitForTimeout(300); return ok; });
}

/** Does the offer panel's primary still refuse to be pressed? */
export function questOfferBlocked(P) {
  return P.page.evaluate(() => {
    const b = document.querySelector('[data-tut="qoffer-confirm"]');
    return !!b && b.getAttribute('aria-disabled') === 'true';
  });
}

/** Is either half of the NPC conversation on screen? */
/* ═══ v2.3.2195: WALK UP TO AN NPC, WITH A CLEAN SLATE ═══
 * Lifted out of mp-questline, which had said for two versions why it belongs
 * here: "the dialogue-walking itself lives in the harness, because four
 * scenarios drive it and four private copies is how they drift."  v2.3.2195
 * makes that literal -- the quest panel's Accept button is gone (the owner:
 * "this was disabled a while ago and should remain disabled"), so every
 * scenario that used to accept from the list has to walk up to the giver
 * instead, and a third and fourth private copy is exactly what the note
 * warned about.
 *
 * AWAY, CLOSE, BACK IN, and all three steps are load-bearing: the proximity
 * latch only re-arms after leaving the larger radius, and the scan will not
 * re-fire while a card is already open (`!S._uiBusy`) -- so a card left over
 * from an earlier step sits there showing a STALE quest.  That is not
 * hypothetical; it is what made a turn-in read "New Quest!" (v2.3.1706b).
 *
 * Teleports rather than walks, because what is under test is the dialogue and
 * the quest state, never the pathfinding. */
function _placeByNpc(P, id, dx, dy) {
  return P.page.evaluate(({ who, ox, oy }) => {
    const S = window._gameState && window._gameState.current;
    const npc = ((S && S.npcs) || []).find((n) => n && n.id === who);
    if (!S || !npc || !S.player) return null;
    S.player.x = npc.x + ox; S.player.y = npc.y + oy;
    return true;
  }, { who: id, ox: dx, oy: dy });
}

/** Step away from an NPC and put his window away — the first half of the
 *  approach, on its own, because leaving is a step in its own right.
 *
 *  Order matters and it is the opposite of the intuitive one: WALK OFF first,
 *  THEN close.  Closing while still inside the opener's radius is a card that
 *  comes straight back (the latch is what suppresses it, and the latch is
 *  released by the close), and the way that shows up is a scrim sitting over
 *  the nav rail long after the scenario thought it had dismissed him. */
export async function leaveNpc(P, id = 'mayor_bro') {
  await _placeByNpc(P, id, 420, 0);
  await P.page.waitForTimeout(500);
  await closeNpcDialogue(P);
  await P.page.waitForTimeout(300);
  return !(await npcDialogueOpen(P));
}

/* v2.3.3583: ...and TALK to him.  A townsperson opens on a tap only now (the
   owner: "tap only instead of proximity based"; BroTown NPC_PROX_OPENS), so
   standing beside him opens nothing and the approach ends the way a player's
   does.  It waits for the game to call him the one you stand with
   (S._nearNpc).
   v2.3.4105: ...with a TAP ON HIM (a phone) or a CLICK ON HIM (a computer),
   as CLAUDE.md §6 asks -- never the right stick's tap or E, which never talk
   now (the owner: "Make talking to a npc player and entering a building
   always two different things"; desktopControls.js).  Until then it called
   the stick's chain, `S._interactNow({ npcFirst: true })`. */
export async function approachNpc(P, id = 'mayor_bro') {
  await leaveNpc(P, id);
  await _placeByNpc(P, id, 0, 34);
  await talkToNpc(P, id);
  await P.page.waitForTimeout(800);
  return npcDialogueOpen(P);
}

/** v2.3.4105: where a thumb (or the pointer) lands on him: his torso in CSS
 *  px, 30 game px over his feet (BroTown npcAtCss raises its scan 26 px and
 *  takes 44 px round that). */
function _npcOnPage(P, id) {
  return P.page.evaluate((who) => {
    const S = window._gameState && window._gameState.current;
    const cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('canvas');
    const n = ((S && S.npcs) || []).find((q) => q && q.id === who);
    if (!S || !cv || !n || !S.camera) return null;
    const r = cv.getBoundingClientRect();
    const x = Math.round(r.left + (n.x - S.camera.x) * (S._worldScaleX || 1));
    const y = Math.round(r.top + (n.y - 30 - S.camera.y) * (S._worldScaleY || 1));
    const top = document.elementFromPoint(x, y);
    return { x, y, name: n.name, top: top ? top.tagName + (top.className && typeof top.className === 'string' ? '.' + top.className.split(' ')[0] : '') : null };
  }, id);
}

/** A tap (a phone) or a click (a computer) ON a townsperson: true when it
 *  talked -- the game's tap scan found him in reach (window.__btNpcTap: not
 *  'miss', not 'far').  Waits (up to `waitMs`) for him to be the one you stand
 *  with first; three tries, as a frame drawn between a touch's start and end
 *  on this slow box can make a tap a hold (mp-handin1's note).
 *  `{ touch }` overrides the page's own kind (newPlayer's `touch`). */
export async function talkToNpc(P, id = 'mayor_bro', { waitMs = 4000, touch } = {}) {
  const end = Date.now() + waitMs;
  for (;;) {
    const near = await P.page.evaluate((who) => {
      const S = window._gameState && window._gameState.current;
      return !!(S && S._nearNpc && S._nearNpc.id === who);
    }, id);
    if (near) break;
    if (Date.now() > end) return false;
    await P.page.waitForTimeout(150);
  }
  const onTouch = touch != null ? !!touch : !!P.touch;
  let last = null;
  for (let k = 0; k < 3; k++) {
    /* the camera slides after a hop: wait (3 s at most) until it stands
       still, or the finger lands where he was (mp-questprox's settle) */
    for (let i = 0, prev = null; i < 12; i++) {
      const c = await P.page.evaluate(() => { const S = window._gameState && window._gameState.current; return S && S.camera ? [S.camera.x, S.camera.y] : null; });
      if (c && prev && Math.hypot(c[0] - prev[0], c[1] - prev[1]) < 0.5) break;
      prev = c;
      await P.page.waitForTimeout(250);
    }
    const at = await _npcOnPage(P, id);
    if (!at) return false;
    const t0 = await P.page.evaluate(() => Date.now());
    if (onTouch) await P.page.touchscreen.tap(at.x, at.y);
    else await P.page.mouse.click(at.x, at.y, { delay: 60 });
    for (let i = 0; i < 6; i++) {
      await P.page.waitForTimeout(150);
      const r = await P.page.evaluate((t) => { const x = window.__btNpcTap; return x && x.ts >= t - 50 ? { result: x.result, npc: x.npc } : null; }, t0);
      /* him, in reach -- not a neighbour nearer the finger, not "Too far":
         anything else is tried again */
      if (r) { last = r; break; }
    }
    if (last && last.npc === at.name && last.result !== 'miss' && last.result !== 'far') return true;
    /* a miss only once the scan has spoken: a tap that talked to a neighbour
       is not taken back, so a second would talk twice -- say so */
    if (last && last.npc && last.npc !== at.name) { console.log(`   [talkToNpc] the tap on ${id} found ${last.npc} (${last.result}) -- at ${JSON.stringify(at)}`); return false; }
    last = null;
  }
  return false;
}

export async function npcDialogueOpen(P) {
  await waitClaimedDone(P);   /* v2.3.3030: see waitClaimedDone */
  return P.page.evaluate(() => !!document.querySelector('.bt-npcdlg, .bt-qoffer'));
}

/** Close whichever half is up, the way a player does — the scrim. */
/* v2.3.2289: the ✕ FIRST, then the scrim.
   This used to click only `.bt-npcdlg-scrim`, which stopped being an exit on
   the claim face when that backdrop was made inert (a stray tap beside Claim
   Reward was throwing the screen away).  A helper that clicks a dead element
   does not fail -- it returns happily and the panel stays open, so the caller
   fails several assertions later for a reason unrelated to what it was
   testing.  Hence the check below: if the click did NOTHING, say so here.

   "Did nothing" is judged by NODE IDENTITY, not by "is a panel open".  Closing
   a claim-ready panel while you are stood on the NPC legitimately re-opens it
   on the next frame (the proximity opener releases on ready, BroTown.jsx), and
   the old helper hid that behind a blind 400ms wait.  A re-opened panel is a
   DIFFERENT DOM node, so `replaced` separates "it closed and the game brought
   it back" from "the control is dead" -- which is the distinction the throw
   needs and the reason this is not simply `!open`. */
export async function closeNpcDialogue(P) {
  const r = await P.page.evaluate(async () => {
    const q = () => document.querySelector('.bt-npcdlg, .bt-qoffer');
    const before = q();
    if (!before) return { how: 'nothing-open' };
    const x = document.querySelector('[data-qa="dlg-close"]');
    const s = document.querySelector('.bt-npcdlg-scrim');
    let how = 'none';
    if (x) { x.click(); how = 'close-button'; }
    else if (s) { s.click(); how = 'scrim'; }
    await new Promise((res) => setTimeout(res, 400));
    const after = q();
    return { how, closed: !after, replaced: !!after && after !== before };
  });
  if (r.how !== 'nothing-open' && r.how !== 'none' && !r.closed && !r.replaced) {
    throw new Error('closeNpcDialogue: clicked the ' + r.how
      + ' and nothing changed -- the control is dead');
  }
  return r.how;
}

/* ── the renderer must never throw ──────────────────────────────────────
 * v2.3.2228: pixiRenderer.js wraps each system's update in a try/catch that
 * logs ONCE and carries on -- deliberately, so one bad frame can't take the
 * game down.  The cost is that a per-frame ReferenceError in the render loop
 * is INVISIBLE: no crash, no pageerror, no failing screenshot, just a subtree
 * of the scene that silently stops updating.  That is how the slime "swells
 * then freezes" bug (a `display` read one line above its own `const`) reached
 * a player, and how the v2.3.756 `_layerShirt` incident did before it.
 *
 * Every scenario drives the renderer, so every scenario can watch for it.
 * Collected globally here and asserted once per scenario by run.mjs -- a
 * renderer throw is never expected and never someone else's problem, so it
 * fails whichever suite was on screen when it happened.
 */
const _renderThrows = [];
function _noteRenderThrow(who, text) {
  if (/\[pixi-render\].*threw/.test(text)) _renderThrows.push(`${who || 'player'}: ${text.slice(0, 240)}`);
}
export function takeRenderThrows() { return _renderThrows.splice(0, _renderThrows.length); }

export function recorder(suite) {
  const rows = [];
  return {
    ok(name, cond, detail) {
      rows.push({ suite, name, pass: !!cond, detail: cond ? undefined : detail });
      console.log(`${cond ? 'PASS' : 'FAIL'}  ${suite} :: ${name}${cond ? '' : '  ' + JSON.stringify(detail)}`);
      return !!cond;
    },
    /* Something the suite WOULD check but cannot reach — loud in the output,
     * not counted as a pass or a failure.  A skip is a statement about the
     * game ("this screen has no way in"), so it must not be silent, and it
     * must not be dressed up as a pass either. */
    skip(name, why) {
      rows.push({ suite, name, skip: true, detail: why });
      console.log(`SKIP  ${suite} :: ${name}  — ${why}`);
    },
    rows: () => rows,
    failed: () => rows.filter((r) => !r.pass && !r.skip).length,
  };
}

export async function launch(extraArgs = []) {
  /* v2.3.1729: the sandbox's pinned Chromium is used WHEN IT EXISTS, and
     Playwright resolves its own managed browser otherwise.  The hardcoded
     executablePath threw ENOENT on any other machine, so this harness could
     only ever run here — see the REPO note above for why that mattered.
     BT_CHROMIUM overrides for a non-standard install. */
  const pinned = process.env.BT_CHROMIUM || '/opt/pw-browsers/chromium';
  const opts = {
    /* v2.3.3312: `extraArgs` for a scenario's own second browser (mp-originlock's
       --host-resolver-rules) */
    args: ['--autoplay-policy=no-user-gesture-required', '--disable-gpu', '--no-sandbox', ...extraArgs],
  };
  if (existsSync(pinned)) opts.executablePath = pinned;
  /* v2.3.6426 (card CK-renderer): a session's cloud image draws WebGL with swiftshader-llvm-fast, which compiles
     the game's shaders for about 140 s on EVERY page load (TRAPS §355).  The browser gets GitHub's renderer
     unless BT_QA_RENDERER says otherwise (`box` = the machine's own); renderer.mjs says how. */
  opts.env = rendererEnv(process.env);
  const browser = await chromium.launch(opts);
  /* v2.3.5223: every page any context of this browser opens is watched for the game's pages it loads (run.mjs) */
  try {
    const _newContext = browser.newContext.bind(browser);
    browser.newContext = async (...a) => { const c = await _newContext(...a); c.on('page', _watchLoads); return c; };
    const _newPage = browser.newPage.bind(browser);
    browser.newPage = async (...a) => { const p = await _newPage(...a); _watchLoads(p); return p; };
  } catch (e) { /* the scenarios' own words stand */ }
  return browser;
}

/* ═══ v2.3.2593: OPEN THE POINTS SCREEN'S COLUMNS ═══
 *
 * The four columns are a HORIZONTAL ACCORDION and every one of them starts
 * CLOSED (owner: "the default view should also to have them all closed"), so
 * a scenario that wants to measure or tap a stat cell has to open its column
 * first — before this, six scenarios each found the cells simply by being on
 * the screen.
 *
 * It lives here rather than in each of them because the alternative is six
 * copies of the same tap, which is how two of them would quietly keep tapping
 * a header that had stopped toggling.
 *
 * A REAL CDP TOUCH WITH DRIFT, not a dispatched PointerEvent.  The repo has
 * paid for that distinction twice: the header sits inside the sheet's
 * scroller, which claims any touch that travels ~15px and fires pointercancel
 * instead of pointerup — so a synthetic dispatch stayed green through two
 * rounds of the owner reporting an accordion that would not collapse
 * (v2.3.2326, and TRAPS §67: "a synthesised gesture proves the handler, not
 * the reachability").  Every real thumb drifts that far.
 *
 * ═══ v2.3.2594: ONE WEAPON, PLUS SHARED ═══
 * Owner: "You can only have one combat skill open at a time but you can have
 * one combat skill and the shared column open at the same time."  So the
 * three weapons are a radio group and asking for two of them leaves you with
 * the LAST one — which is why the default is one weapon and Shared, the
 * widest the screen can legally be, rather than a list of four that would
 * quietly collapse to two and make every count downstream a guess.
 *
 * A scenario that needs all three weapons' cells opens them in turn and
 * measures each; there is no state in which more than 13 cells exist.
 *
 * Pass `keys` to open a different pair.  Idempotent: a column that is
 * already open is left alone rather than toggled shut, which is what makes
 * it safe to call twice in one scenario.
 */
export async function openPointCols(P, keys = ['sword'], { drift = 16 } = {}) {
  /* ═══ v2.3.2597: THE POINTS SCREEN DRILLS IN NOW ═══
   * It was four side-by-side columns you opened and closed; it is a 2x2 grid of
   * category buttons, and tapping one REPLACES the grid with that category's
   * card.  So this helper's job changes from "open this set of columns" to "be
   * inside this category", and one category is all there can be — a caller
   * passing several gets the LAST.
   *
   * Five scenarios come through here, which is why it is worth keeping rather
   * than rewriting each of them.  Two things bite and both are handled:
   *   - the stat rows do not EXIST until a category is picked, so every one of
   *     those scenarios failed on a `rows: 0` guard until this drilled in;
   *   - while a card is open the OTHER categories are not on screen at all, so
   *     switching lanes has to go back to the grid first.  mp-statdemo reads
   *     Melee, then Bow, then Magic, and without the back-out the second and
   *     third simply found nothing to tap.
   *
   * Still a REAL touch with drift (TRAPS §67): the tap must survive the
   * scroller's slop the way a thumb does, and dispatchEvent would prove the
   * handler while saying nothing about reachability.
   */
  const want = keys[keys.length - 1] || 'sword';
  const open = await P.page.evaluate(() => {
    const c = document.querySelector('[data-prog3-card]');
    return c ? c.getAttribute('data-prog3-card') : null;
  });
  if (open === want) return [want];
  if (open) {
    const back = await P.page.evaluate(() => {
      const b = document.querySelector('[data-prog3-back]');
      if (!b) return null;
      b.scrollIntoView({ block: 'center' });
      const r = b.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    /* CDP rather than page.touchscreen: `touchscreen.tap` throws unless the
       CONTEXT was created with hasTouch, and not every caller here does that
       (mp-statpeek does not).  Input.dispatchTouchEvent still goes through hit
       testing, which is the property TRAPS §67 is about — the point is a real
       touch, not which API delivers it. */
    if (back) {
      const c0 = await P.page.context().newCDPSession(P.page);
      await c0.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: back.x, y: back.y }] });
      await new Promise((r) => setTimeout(r, 30));
      await c0.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await c0.detach();
      await P.page.waitForTimeout(340);
    }
  }
  const at = await P.page.evaluate((key) => {
    const el = document.querySelector(`[data-prog3-lane="${key}"]`);
    if (!el) return { err: 'no category ' + key };
    /* Scroller to 0 first, so the button sits in the same place on every call
       for every caller — the reason the old helper did it too. */
    for (let n = el; n; n = n.parentElement) {
      if (n.scrollHeight - n.clientHeight > 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) { n.scrollTop = 0; break; }
    }
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
    const hit = document.elementFromPoint(x, y);
    if (!hit || !hit.closest(`[data-prog3-lane="${key}"]`)) return { err: 'category ' + key + ' is covered' };
    return { x, y };
  }, want);
  if (at.err) { console.log('    openPointCols: ' + at.err); return []; }
  const cdp = await P.page.context().newCDPSession(P.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
  for (let i = 1; i <= 4; i++) {
    await new Promise((r) => setTimeout(r, 20));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y + (drift * i) / 4 }] });
  }
  await new Promise((r) => setTimeout(r, 20));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await P.page.waitForTimeout(360);
  /* What actually opened, read back rather than assumed. */
  return P.page.evaluate(() => {
    const c = document.querySelector('[data-prog3-card]');
    return c ? [c.getAttribute('data-prog3-card')] : [];
  });
}

/* ═══ v2.3.3768: THE PARTY LIST, OPENED AS A PLAYER OPENS IT ═══
 * The party strip is a chip by default now (PartyHUD.jsx, game/partyChip.js):
 * a scenario that reads the roster's rows, its ✖ Leave or a kick opens the
 * list first.  `tap: true` taps the chip (a real click at its middle); else
 * the device's remembered choice is set, as that tap sets it, and the HUD is
 * told (the 'bt-party-list' event) -- open before the party forms, too.
 * Resolves to whether the list is open (or no party is drawn yet). */
export async function openPartyList(P, { tap = false } = {}) {
  if (tap) {
    const c = await P.page.evaluate(() => {
      const el = document.querySelector('[data-party-chip="folded"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    if (c) await P.page.mouse.click(c.x, c.y);
  } else {
    await P.page.evaluate(() => {
      try { localStorage.setItem('bt_party_list', 'open'); } catch (e) { /* private mode */ }
      window.dispatchEvent(new Event('bt-party-list'));
    });
  }
  await P.page.waitForTimeout(250);
  return P.page.evaluate(() => !document.querySelector('[data-party-chip="folded"]'));
}
