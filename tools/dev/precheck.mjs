#!/usr/bin/env node
/* v2.3.1201: pre-push gate for AI sessions.
 *
 * Usage:  node tools/dev/precheck.mjs [baseRef=origin/main]
 *
 * ZERO dependencies (node + git only) — it must run in the build sandbox,
 * which has no node_modules and a blocked npm registry (handoff rule 26).
 * Run it before EVERY push. Exit 0 = no FAILs (WARNs don't block).
 *
 * Checks (each reports PASS/FAIL/WARN with file:line):
 *   1. syntax        — `node --check` every changed .js/.mjs (copied to a
 *                      temp .mjs so ESM sources parse regardless of the
 *                      nearest package.json); .jsx gets a string/comment-
 *                      aware brace/paren/bracket balance check.
 *   2. dup-case      — duplicate `case` labels inside one switch (the
 *                      v2.3.1176 arena_bet shadowing class; eslint
 *                      no-duplicate-case can't run in the sandbox).
 *   3. version-tag   — v2.3.4790: a tag only has to be NEW (owner,
 *                      2026-11-11), not above main's high-water. The
 *                      tags this diff ADDS that appear nowhere on the
 *                      base (its tree, or any commit subject, ranges
 *                      expanded) are its claim; the ones that do are
 *                      rule-25 back-references. FAIL only when the diff
 *                      adds tags and claims none (a collision, or only
 *                      back-references). WARNs when a branch pushed in
 *                      the last 48h already carries a claimed number.
 *                      Rule in tools/dev/tagRule.mjs (self-tested here).
 *   4. dmg-popup     — raw `S.dmgNumbers.push(` in changed client files;
 *                      must use pushDmgPopup (v2.3.1188 sweep). The
 *                      helper's own home (src/game/combatHelpers.js) is
 *                      exempt.
 *   5. storage-keys  — every literal `storage.put/get('<prefix>:` in
 *                      changed server/src files must appear in the
 *                      ARCHITECTURE-HANDOFF rule-2 registry table.
 *                      Literal-only by design (computed keys can't be
 *                      extracted reliably); non-GameRoom DOs
 *                      (marketplace/arena/leaderboard/feedback) are
 *                      exempt — the registry covers GameRoom storage.
 *   6. proto-safety  — WARN: `= {}` / `: {}` literals in changed server
 *                      files whose neighborhood indexes them with an
 *                      id-shaped bracket variable. A client id like
 *                      '__proto__' silently no-ops on a plain object —
 *                      this bit three times in ONE day (duel.away
 *                      v2.3.1175, party meta v2.3.1185, amulet tiers
 *                      v2.3.1192). Use Object.create(null) or Map. A
 *                      site triaged SAFE (server-generated key,
 *                      join-gate-protected player id, or not-a-map)
 *                      carries an inline `proto-ok:<reason>` marker and
 *                      is skipped (item H, v2.3.1214).
 *   7. server-tests  — if server/ or src/ changed, runs `cd server && npm
 *                      test` (zero-dep, sandbox-safe; src/ because the
 *                      mirror audits read the client, v2.3.3001).
 *   7. worker-entry-exports — FAIL: server/src/index.js is the Worker's
 *                      ENTRY module; workerd registers every named export as
 *                      a handler, so a PRIMITIVE export refuses to boot the
 *                      whole service (v2.3.1945 cost a red `playable` to
 *                      find). Sets/objects are fine — they coerce to a
 *                      handler with no handlers in it.
 *   8. shim-allowlist — WARN: repo-wide. Every `.send({ type: 'x' })` (and
 *                      `act('x')`) in src/ must have a row in the action
 *                      door (src/game/actions.js, v2.3.5185) that sends it
 *                      alone: the shim reads those rows. A type
 *                      with no line there never leaves the browser and
 *                      the failure is silent in both directions —
 *                      TRAPS #18. Ate `firemaking_request` (v2.3.1702)
 *                      and `extraction_start` (v2.3.1704, dead since
 *                      v2.3.229, which is why "monsters ignore you while
 *                      harvesting" never worked once).
 *   9. hairmask-parity — if a trait-placement file changed, runs
 *                      tools/dev/check-hairmask-parity.mjs: a `clipsHair`
 *                      hat's hair mask must be placed with everything the
 *                      HAT was placed with. Two hair-dependent adjustments
 *                      (v2.3.1561 float lift, v2.3.1943 band refit) were
 *                      added to the hat in both renderers and left off the
 *                      mask in both. No shipped hat combination reaches
 *                      the mismatch, so the probe manufactures the case
 *                      (v2.3.1959).
 *   9c. town-rim      — FAIL: if town's rock ring (src/data/townRim.js) or
 *                      anything standing inside it changed (props, NPCs,
 *                      spawn, exits, zone size), runs
 *                      tools/dev/check-town-rim.mjs: spawn, World View
 *                      arrival, exit, every NPC and door still reachable,
 *                      and the rocks all round still a wall (v2.3.2896).
 *   9d. look-roles    — FAIL: if a stand or jog body sheet changed and the
 *                      look-palette numbers (public/sprites/look/) were not
 *                      re-baked from it; WARN if only the recolour code
 *                      changed (tools/art/role-bake.mjs --hashes, v2.3.3716);
 *                      look-shirt: the same for the tee (shirt-bake.mjs, v2.3.3751).
 *   9d2. look-shapes  — FAIL: a look sheet, a shape or the shape bake changed
 *                      and tools/art/shape-bake.mjs --check differs (v2.3.6962).
 *   9e. look-heads    — FAIL: a recolourable head piece's art changed without a
 *                      re-bake of public/sprites/look/heads/; WARN if only the
 *                      recolour code or a catalog changed (tools/art/head-bake.mjs
 *                      --hashes, v2.3.3753).
 *  10. hairmask-rule  — FAIL: if the headwear art, a hair-clip mask or
 *                      tools/make_hairmask.py changed, every committed
 *                      hairmask/<dir>.png must still be the v2.3.1957
 *                      width rule applied to the hat art beside it
 *                      (tools/dev/check-hairmask-rule.mjs). Catches both
 *                      an edit to the rule and art recut without a
 *                      rebuild — neither of which anything else sees.
 *  12. cap-registry   — FAIL: repo-wide. Every `_serverCaps.<name>` the
 *                      client reads must appear in CAP_GATES
 *                      (src/ui/panels/DevPanel.jsx). That list is what the
 *                      test panel checks to tell the owner which systems a
 *                      worker has NOT claimed — a cap missing from it makes
 *                      the panel report "all clear" over the exact system
 *                      being chased (v2.3.2440).
 *  13. ready-caps     — FAIL: every name in SERVER_READY_CAPS
 *                      (src/networking/serverReady.js) must ALREADY be in
 *                      the state_sync caps literal on the base branch's
 *                      server/src/join.js. The client refuses to show the
 *                      world without those caps, and Pages deploys before
 *                      the worker does: a cap required in the same PR that
 *                      introduces it locks every player out until the
 *                      worker catches up (v2.3.2439).
 *
 *  file checks       — v2.3.5022: every tools/dev/checks/*.mjs is loaded
 *                      by its file name and run; a NEW check is a new file
 *                      there and no edit here (tools/dev/checks/README.md).
 *                      The checks above stay where they are.
 *
 * Output is terse and actionable on purpose — the reader is usually an
 * AI session deciding whether it may push.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
/* v2.3.5781: four checks' rules, one copy each, shared with their guards (tools/guards/) */
import { storageKeyRows } from '../guards/lib/storageKeys.mjs';
import { capGateRows } from '../guards/lib/capGates.mjs';
import { lookParityRows, lookBlankRows } from '../guards/lib/lookKeys.mjs';

/* v2.3.6307 (card RR PR 3): a command with a cap that, on its timeout,
   stops the command's whole process group (it is started as the leader of
   its own), so nothing it started runs on after the precheck: spawnSync's
   timeout killed only the direct child (`npm`), and run.mjs and its suites
   went on.  The groups running now are stopped too if the precheck itself
   is stopped (the gatekeeper's cap). */
const _groups = new Set();
const _stopGroups = (sig) => { for (const pid of _groups) { try { process.kill(-pid, sig); } catch { /* gone */ } } };
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { _stopGroups('SIGKILL'); process.exit(130); });
function runCapped(cmd, args, { cwd, capS, env = process.env }) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    _groups.add(child.pid);
    let out = '';
    // v2.3.7440. Opt into live timings for slow suites, retaining the final verdict.
    const take = (d) => {
      if (env.BT_PRECHECK_PROGRESS === '1') process.stderr.write(d);
      if (out.length < 64 * 1024 * 1024) out += d;
    };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    let timedOut = false;
    const stop = (sig) => { try { process.kill(-child.pid, sig); } catch { /* gone */ } };
    const timer = setTimeout(() => { timedOut = true; stop('SIGTERM'); setTimeout(() => stop('SIGKILL'), 10000).unref(); }, capS * 1000);
    child.on('error', (e) => { out += '\n' + String(e && e.message || e); });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      stop('SIGKILL');   /* anything of its group still running (a suite's own child) */
      _groups.delete(child.pid);
      resolve({ status: code, signal, timedOut, out, secs: Math.round((Date.now() - t0) / 1000) });
    });
  });
}

import { failureReport } from './agent-eval/report.mjs';

const baseRef = process.argv[2] || 'origin/main';
const results = []; // {level:'PASS'|'FAIL'|'WARN'|'INFO', check, msg}
const add = (level, check, msg) => results.push({ level, check, msg });

function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
}
let root;
try { root = git(['rev-parse', '--show-toplevel']).trim(); }
catch { console.error('precheck: not a git repo'); process.exit(2); }

let mergeBase;
try { mergeBase = git(['merge-base', baseRef, 'HEAD'], { cwd: root }).trim(); }
catch {
  console.error(`precheck: cannot resolve ${baseRef} (run \`git fetch origin\` or pass a baseRef)`);
  process.exit(2);
}

/* Changed files = merge-base(baseRef, HEAD)..working tree (committed on the
 * branch AND uncommitted edits both count — this runs pre-push). */
const changed = git(['diff', '--name-only', '--diff-filter=ACMR', mergeBase, '--'], { cwd: root })
  .split('\n').filter(Boolean)
  .filter((f) => existsSync(join(root, f)));
const changedCode = changed.filter((f) => /\.(js|mjs|cjs|jsx)$/.test(f));
const changedServer = changed.filter((f) => f.startsWith('server/'));
const changedServerSrc = changedCode.filter((f) => f.startsWith('server/src/'));
const changedClient = changedCode.filter((f) => f.startsWith('src/'));

const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;
const read = (f) => readFileSync(join(root, f), 'utf8');

/* ---------------------------------------------------------------- *
 * Tokenizer: returns a same-length copy of src where comments and the
 * INTERIORS of strings / template chunks / regex literals are blanked
 * to spaces (newlines preserved, quotes preserved). Template `${...}`
 * interpolations stay live code. Structural scans (brace balance,
 * switch/case discovery) run on this; label text is recovered by
 * slicing the ORIGINAL source at the same indices.
 *
 * jsxText mode: a bare `'` / `"` with no closing quote on the same
 * line is treated as prose (JSX "don't"-style apostrophes), not as an
 * unterminated string.
 * ---------------------------------------------------------------- */
function sanitize(src, { jsxText = false } = {}) {
  const out = src.split('');
  const n = src.length;
  const blank = (i) => { if (out[i] !== '\n') out[i] = ' '; };
  // stack frames: {mode:'code',depth} | {mode:'tpl'}
  const stack = [{ mode: 'code', depth: 0 }];
  let lastCode = ''; // last significant char in code mode (regex heuristic)
  let lastWord = '';
  const regexPrev = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '~', '^', '<', '>', '']);
  const regexWords = new Set(['return', 'case', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'do', 'else', 'yield', 'await', 'throw']);
  let i = 0;
  while (i < n) {
    const top = stack[stack.length - 1];
    const c = src[i];
    if (top.mode === 'tpl') {
      if (c === '\\') { blank(i); if (i + 1 < n) blank(i + 1); i += 2; continue; }
      if (c === '`') { stack.pop(); i++; continue; } // closing tick kept, back to code
      if (c === '$' && src[i + 1] === '{') { stack.push({ mode: 'code', depth: 0 }); i += 2; continue; } // keep `${` live
      blank(i); i++; continue;
    }
    // code mode
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') { blank(i); i++; } continue; }
    if (c === '/' && src[i + 1] === '*') {
      blank(i); blank(i + 1); i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { blank(i); i++; }
      if (i < n) { blank(i); blank(i + 1); i += 2; }
      continue;
    }
    if (c === "'" || c === '"') {
      // find closing quote on the same line
      let j = i + 1, closed = -1;
      while (j < n && src[j] !== '\n') {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === c) { closed = j; break; }
        j++;
      }
      if (closed === -1) {
        if (jsxText) { i++; lastCode = c; continue; } // prose apostrophe
        i = j; continue; // unterminated string: skip line, syntax check owns it
      }
      for (let k = i + 1; k < closed; k++) blank(k);
      i = closed + 1; lastCode = c; lastWord = ''; continue;
    }
    if (c === '`') { stack.push({ mode: 'tpl' }); i++; lastCode = c; lastWord = ''; continue; }
    if (c === '/' && !jsxText) {
      // regex literal vs division (heuristic on preceding code)
      if (regexPrev.has(lastCode) || regexWords.has(lastWord)) {
        blank(i); i++;
        let inClass = false;
        while (i < n && src[i] !== '\n') {
          if (src[i] === '\\') { blank(i); if (i + 1 < n) blank(i + 1); i += 2; continue; }
          if (src[i] === '[') inClass = true;
          else if (src[i] === ']') inClass = false;
          else if (src[i] === '/' && !inClass) { blank(i); i++; break; }
          blank(i); i++;
        }
        while (i < n && /[a-z]/i.test(src[i])) { blank(i); i++; } // flags
        lastCode = ')'; lastWord = ''; continue;
      }
    }
    if (c === '{') top.depth++;
    else if (c === '}') {
      if (top.depth === 0 && stack.length > 1) { stack.pop(); i++; continue; } // end of ${...} — keep the brace, its `${` twin was kept
      top.depth--;
    }
    if (/\s/.test(c)) { i++; continue; }
    if (/[A-Za-z0-9_$]/.test(c)) {
      let j = i; while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
      lastWord = src.slice(i, j); lastCode = /[0-9]/.test(lastWord[0]) ? '0' : 'w';
      i = j; continue;
    }
    lastCode = c; lastWord = ''; i++;
  }
  return out.join('');
}

/* ---- 1. syntax ------------------------------------------------- */
{
  const tmp = mkdtempSync(join(tmpdir(), 'precheck-'));
  let fails = 0, count = 0;
  for (const f of changedCode) {
    const srcText = read(f);
    count++;
    if (f.endsWith('.jsx')) {
      // balance check on sanitized text (jsx prose-aware)
      const s = sanitize(srcText, { jsxText: true });
      const stack2 = [];
      const open = { '{': '}', '(': ')', '[': ']' };
      let bad = null;
      for (let i = 0; i < s.length && !bad; i++) {
        const c = s[i];
        if (open[c]) stack2.push({ c, i });
        else if (c === '}' || c === ')' || c === ']') {
          const t = stack2.pop();
          if (!t || open[t.c] !== c) bad = { i, msg: `unmatched '${c}'` };
        }
      }
      if (!bad && stack2.length) {
        const t = stack2[stack2.length - 1];
        bad = { i: t.i, msg: `unclosed '${t.c}'` };
      }
      if (bad) { fails++; add('FAIL', 'syntax', `${f}:${lineOf(s, bad.i)} — ${bad.msg} (brace/paren/bracket balance)`); }
    } else {
      const tf = join(tmp, 'chk.mjs'); // .mjs: ESM sources parse regardless of package.json "type"
      writeFileSync(tf, srcText);
      const r = spawnSync('node', ['--check', tf], { encoding: 'utf8' });
      if (r.status !== 0) {
        fails++;
        const errLines = (r.stderr || '').split('\n');
        const errText = errLines.find((l) => /(Syntax)?Error/.test(l)) || errLines.find((l) => l.trim()) || 'parse error';
        const m = errLines.map((l) => l.match(/chk\.mjs:(\d+)/)).find(Boolean);
        add('FAIL', 'syntax', `${f}${m ? ':' + m[1] : ''} — ${errText.trim()}`);
      }
    }
  }
  rmSync(tmp, { recursive: true, force: true });
  if (!fails) add('PASS', 'syntax', `${count} changed js/jsx file(s) parse`);
}

/* ---- 2. dup-case ------------------------------------------------ */
{
  let fails = 0;
  for (const f of changedCode) {
    const srcText = read(f);
    const s = sanitize(srcText, { jsxText: f.endsWith('.jsx') });
    const re = /\bswitch\s*\(/g;
    let m;
    while ((m = re.exec(s))) {
      // find matching ')' then the switch body '{'
      let i = m.index + m[0].length, pd = 1;
      while (i < s.length && pd > 0) { if (s[i] === '(') pd++; else if (s[i] === ')') pd--; i++; }
      while (i < s.length && /\s/.test(s[i])) i++;
      if (s[i] !== '{') continue;
      i++;
      let depth = 1;
      const seen = new Map(); // label -> first line
      while (i < s.length && depth > 0) {
        const c = s[i];
        if (c === '{') { depth++; i++; continue; }
        if (c === '}') { depth--; i++; continue; }
        if (depth === 1 && /[a-z]/.test(c) && /\b(case|default)\b/y.test(s.slice(i, i + 8)) && !/[A-Za-z0-9_$]/.test(s[i - 1] || '')) {
          const isDefault = s.startsWith('default', i);
          let label = 'default', start = i;
          i += isDefault ? 7 : 4;
          if (!isDefault) {
            start = i;
            let tern = 0;
            while (i < s.length) {
              const d = s[i];
              if (d === '?') tern++;
              else if (d === ':' && tern === 0) break;
              else if (d === ':' && tern > 0) tern--;
              else if (d === '{' || d === '(') { let dd = 1; const oc = d, cc = d === '{' ? '}' : ')'; i++; while (i < s.length && dd > 0) { if (s[i] === oc) dd++; else if (s[i] === cc) dd--; i++; } continue; }
              i++;
            }
            label = srcText.slice(start, i).replace(/\s+/g, ' ').trim();
          }
          if (seen.has(label)) {
            fails++;
            add('FAIL', 'dup-case', `${f}:${lineOf(s, start)} — duplicate \`case ${label}\` (first at line ${seen.get(label)}); the later case is DEAD (v2.3.1176 arena_bet class)`);
          } else seen.set(label, lineOf(s, start));
          continue;
        }
        i++;
      }
    }
  }
  if (!fails) add('PASS', 'dup-case', `no duplicate switch-case labels in ${changedCode.length} changed file(s)`);
}

/* ---- 3. version-tag --------------------------------------------- */
/* v2.3.4790: a tag only has to be unused on the base, not above its
 * high-water (owner, 2026-11-11: the renumbering after every merge cost a
 * paid check run each time).  The rule and its self-test: tagRule.mjs. */
{
  const { tagsIn, judgeClaim, selfTest } = await import('./tagRule.mjs');
  let selfOk = true;
  try { selfTest(); } catch (e) { selfOk = false; add('FAIL', 'version-tag', `the tag rule's self-test failed: ${e.message}`); }

  // every tag USED on the base: its tree (all text files), every commit
  // subject in its history, and its package.json
  const used = new Set();
  try {
    const v = JSON.parse(git(['show', `${baseRef}:package.json`], { cwd: root })).version || '';
    const mv = v.match(/^2\.3\.(\d+)$/);
    if (mv) used.add(+mv[1]);
  } catch { /* no package.json at base */ }
  try { tagsIn(git(['log', baseRef, '--format=%s'], { cwd: root }), used); } catch { /* ignore */ }
  try { tagsIn(git(['grep', '-h', '-oE', 'v2\\.3\\.[0-9]+([[:space:]]*[-–—][[:space:]]*(v2\\.3\\.)?[0-9]+)?', baseRef], { cwd: root }), used); }
  catch { /* git grep exits 1 on no match */ }

  // tags ADDED by this diff, with file:line via unified=0 hunk headers
  const diff = git(['diff', '--unified=0', mergeBase, '--'], { cwd: root });
  const addedTags = []; // {n, file, line}
  let curFile = null, curLine = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ b/')) { curFile = line.slice(6); continue; }
    if (line.startsWith('@@')) { const h = line.match(/\+(\d+)/); curLine = h ? +h[1] : 0; continue; }
    if (line.startsWith('+') && !line.startsWith('+++')) {
      for (const n of tagsIn(line)) addedTags.push({ n, file: curFile, line: curLine });
      curLine++;
    }
  }
  const j = judgeClaim(addedTags, used);
  const claimList = j.claims.map((t) => `v2.3.${t.n}`).join(', ');
  if (j.verdict === 'none') {
    add('PASS', 'version-tag', `no v2.3.N tags added (main's highest is v2.3.${j.high}); tag your changes per rule 25 with a number not used on ${baseRef}`);
  } else if (j.verdict === 'fail') {
    const first = j.backRefs[0];
    add('FAIL', 'version-tag', `every tag this diff adds is already used on ${baseRef} (e.g. v2.3.${first.n} at ${first.file}:${first.line}): either it was taken there first (renumber) or the diff only cites old work (claim a new number). Any unused number works; v2.3.${j.high + 1} is one`);
  } else if (selfOk) {
    add('PASS', 'version-tag', `claims ${claimList} (unused on ${baseRef}; main's highest v2.3.${j.high})${j.backRefs.length ? ` + ${j.backRefs.length} back-reference(s) to older tags` : ''}`);
  }

  // in-flight remote branches (last 48h): WARN when one already carries a
  // number this diff claims (its own commits' subjects), and list the rest
  // for topic collisions
  try {
    const refs = git(['for-each-ref', '--sort=-committerdate', 'refs/remotes',
      '--format=%(committerdate:unix)\t%(refname:short)\t%(subject)'], { cwd: root });
    const now = Date.now() / 1000;
    const fresh = refs.split('\n').filter(Boolean).map((l) => l.split('\t')).filter(([ts, ref]) =>
      now - +ts < 48 * 3600 && !/\/(main|HEAD|provenance)$/.test(ref));
    const mine = new Set(j.claims.map((t) => t.n));
    if (mine.size) {
      for (const [, ref] of fresh) {
        // a branch whose head is already in this one (our own push) is not a rival
        if (spawnSync('git', ['merge-base', '--is-ancestor', ref, 'HEAD'], { cwd: root }).status === 0) continue;
        /* v2.3.7045 (card TRE part 7; debts.md "Found", 72): only the commits that branch has and
           THIS one has not -- `${baseRef}..${ref}` also read the commits a branch stacked on this one
           shares with it, so the lower of two stacked branches was warned of its own tags ("...-seen
           already carries v2.3.7040" on claude/tre-pines, twice) */
        let theirs;
        try { theirs = tagsIn(git(['log', ref, '--not', baseRef, 'HEAD', '--format=%s'], { cwd: root })); } catch { continue; }
        const clash = [...mine].filter((n) => theirs.has(n));
        if (clash.length) add('WARN', 'version-tag', `${ref} already carries ${clash.map((n) => `v2.3.${n}`).join(', ')}: whoever merges second must renumber; pick another unused number now`);
      }
    }
    if (fresh.length) {
      const list = fresh.slice(0, 12).map(([ts, ref, subj]) =>
        `    ${Math.round((now - +ts) / 3600)}h  ${ref}  ${subj}`).join('\n');
      add('WARN', 'version-tag', `${fresh.length} remote branch(es) pushed in the last 48h — check none is building your topic:\n${list}`);
    }
  } catch { /* offline: skip */ }
}

/* ---- 4. dmg-popup ------------------------------------------------ */
{
  let fails = 0;
  for (const f of changedClient) {
    if (f === 'src/game/combatHelpers.js') continue; // pushDmgPopup's own home
    const srcText = read(f);
    let idx = -1;
    while ((idx = srcText.indexOf('S.dmgNumbers.push(', idx + 1)) !== -1) {
      fails++;
      add('FAIL', 'dmg-popup', `${f}:${lineOf(srcText, idx)} — raw S.dmgNumbers.push(); use pushDmgPopup from src/game/combatHelpers.js (v2.3.1188 sweep — it owns the cap/shape)`);
    }
  }
  if (!fails) add('PASS', 'dmg-popup', `no raw S.dmgNumbers.push( in ${changedClient.length} changed client file(s)`);
}

/* ---- 4b. crit-popup ----------------------------------------------- */
/* ═══ v2.3.2211: A POPUP THAT KNOWS IT IS A CRIT MUST SAY SO ═══
   Owner: "I still can't visually distinguish critical hits."

   The cause was not a tuning miss.  effectsRenderer has sized crits off
   `dmg.crit` since v2.3.1357 -- and NOTHING that landed a crit ever set it,
   so the renderer's crit branch was dead code and a colour swap carried the
   whole signal alone.  Two call sites chose a colour with `isCrit ? gold :
   plain` and simply never passed the flag; nothing could notice.

   THE RULE IS KEYED ON isCrit, NOT ON THE COLOUR.  The first cut of this
   check looked for the gold literals (#f5c542 / #fbbf24) and produced 42
   failures on one branch: those are the game's general accent, worn by
   level-ups, XP, quest text and gold pickups, so "this colour means crit"
   is simply false.  What IS true is narrower and exactly the bug: a popup
   call that BRANCHES ON isCrit has decided it is looking at a crit, and
   must hand that fact to the renderer.

   Static because it has to hold at the call site, and because no runtime
   test can catch a crit often enough (~8%) to be a reliable gate. */
{
  let fails = 0, checked = 0;
  const CALL = /(pushDmgPopup|enqueuePeerDamage)\s*\(/g;
  for (const f of changedClient) {
    const srcText = read(f);
    for (const m of srcText.matchAll(CALL)) {
      /* The call's own argument list: balance parens from the opening one so
         a nested ternary or object literal cannot end the slice early. */
      let i = m.index + m[0].length, depth = 1;
      while (i < srcText.length && depth > 0) {
        const ch = srcText[i];
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        i++;
      }
      const args = srcText.slice(m.index, i);
      if (!/\bisCrit\b/.test(args)) continue;   /* not a crit-aware call */
      checked++;
      if (!/\bcrit\s*:/.test(args)) {
        fails++;
        add('FAIL', 'crit-popup', `${f}:${lineOf(srcText, m.index)} — this popup branches on isCrit but never passes crit:, so effectsRenderer draws the crit at ordinary size (the v2.3.2211 bug, restated)`);
      }
    }
  }
  if (!fails) add('PASS', 'crit-popup', `every isCrit-aware popup in ${changedClient.length} changed client file(s) passes the flag (${checked} site(s))`);
}

/* ---- 5. storage-keys --------------------------------------------- */
/* v2.3.5781: the rule lives in tools/guards/lib/storageKeys.mjs, one copy:
   tools/guards/storage-keys.test.mjs runs it over every server/src file on
   GitHub; here, over the files this branch changed (output unchanged). */
for (const r of storageKeyRows(root, changedServerSrc).rows) add(r.level, r.check, r.msg);

/* ---- 6. proto-safety (WARN) --------------------------------------- */
{
  const idIndex = /\[\s*(?:\w*[iI]d\w*|pid|playerId|session\.id)\s*\]/;
  const perFile = new Map(); // file -> [lines]
  for (const f of changedServerSrc) {
    const lines = read(f).split('\n');
    for (let li = 0; li < lines.length; li++) {
      if (!/(?:=|:)\s*\{\s*\}/.test(lines[li])) continue;
      // A site triaged SAFE (server-generated key, join-gate-protected
      // player id, or not-a-map) carries an inline `proto-ok:<reason>`
      // marker so the sweep can go quiet without churning a safe map
      // (item H, v2.3.1214).  Genuinely client-id-keyed maps get
      // Object.create(null)/Map instead (which this regex won't match).
      if (/proto-ok\b/.test(lines[li])) continue;
      const lo = Math.max(0, li - 5), hi = Math.min(lines.length, li + 6);
      if (lines.slice(lo, hi).some((l) => idIndex.test(l))) {
        if (!perFile.has(f)) perFile.set(f, []);
        perFile.get(f).push(li + 1);
      }
    }
  }
  if (perFile.size) {
    for (const [f, ls] of perFile) add('WARN', 'proto-safety', `${f}:${ls.join(',')} — plain {} literal(s) indexed nearby by an id-shaped key`);
    add('WARN', 'proto-safety', `heuristic, review each: a client-supplied id like '__proto__' silently no-ops on a plain object — use Object.create(null) or Map. This recurred 3× on 2026-07-07 alone (duel.away v2.3.1175, party meta v2.3.1185, amulet tiers v2.3.1192)`);
  } else add('PASS', 'proto-safety', `no plain-{} id-keyed map pattern in ${changedServerSrc.length} changed server file(s)`);
}

/* ---- 7. worker-entry-exports (FAIL) -------------------------------- */
/* v2.3.1945: server/src/index.js is the Worker's ENTRY module, and workerd
   registers every named export as a handler.  A primitive export is not one,
   so it refuses to boot the whole service:

     Uncaught TypeError: Incorrect type for map entry 'TRACK_BLOB_MAX_BYTES':
     the provided value is not of type 'function or ExportedHandler'

   That is a total server outage on deploy, from a line that looks like an
   ordinary constant -- and the node suite cannot see it, because importing the
   module in node is not booting a worker.  It cost a red `playable` to find.
   The Sets already exported here are fine: an object coerces to a handler with
   no handlers in it, a number cannot. */
{
  const entry = 'server/src/index.js';
  const bad = [];
  if (existsSync(entry)) {
    const lines = sanitize(read(entry)).split('\n');
    for (let li = 0; li < lines.length; li++) {
      const m = /^\s*export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(.+)$/.exec(lines[li]);
      if (!m) continue;
      const rhs = m[2].trim();
      /* primitives only -- anything object-shaped (new X, {, [, (, function,
         class, an identifier, a call) is left alone. */
      if (/^(?:-?\d[\d_.eE+-]*|0x[\da-fA-F_]+|'|"|`|true\b|false\b|null\b|undefined\b)/.test(rhs)) {
        bad.push(`${li + 1}: export const ${m[1]} = ${rhs.slice(0, 40)}`);
      }
    }
  }
  if (bad.length) {
    add('FAIL', 'worker-entry-exports', `${entry} exports ${bad.length} primitive(s) — workerd will refuse to boot the service`);
    for (const b of bad) add('FAIL', 'worker-entry-exports', `  ${b}`);
    add('FAIL', 'worker-entry-exports', '  drop the `export` (module-local const) or move it to a non-entry module such as server/src/join.js');
  } else add('PASS', 'worker-entry-exports', `${entry} exports no primitives`);
}

/* ---- 8. shim-allowlist (WARN) -------------------------------------- */
/* v2.3.1704: TRAPS #18, mechanised.
 *
 * `channelShim.send` (src/networking/wsClient.js) is an ALLOWLIST, not a
 * transport: a `S.channel.send({ type: 'x' })` whose type has no passthrough
 * line there never leaves the browser, and the failure is SILENT in both
 * directions — the send returns normally, the worker never hears it, and any
 * assertion on the client's own local prediction passes happily.
 *
 * It has bitten repeatedly and quietly: `firemaking_request` (v2.3.1702,
 * one log lit unlimited fires) and then `extraction_start` (v2.3.1704), which
 * had been dead since v2.3.229 — it took out BOTH the swipe-timing anticheat
 * and the whole "monsters ignore you while harvesting" shield, and the owner
 * reported the latter twice before anyone looked at the wire.
 *
 * WARN, not FAIL, and repo-wide rather than diff-scoped: the point is to make
 * the standing gap list VISIBLE to every session, not to block a push on a
 * pre-existing one that this diff never touched.  A type listed here is either
 * a real dead send or a deliberate no-op — either way it should be a decision,
 * not an accident. */
/* v2.3.5185: the pass-through is the action door's rows now
   (src/game/actions.js, card K): the shim reads them, so this reads them too
   -- a direct type is a row whose way sends it alone (`alone`, `claim`,
   `aftermove`), and a send through act() is a sender like any other. */
{
  let shimTypes = null, doorEvents = new Set();
  try {
    const door = await import(pathToFileURL(join(root, 'src/game/actions.js')).href);
    shimTypes = new Set(Object.keys(door.ACTIONS).filter((n) => door.ENV_OF_WAY[door.ACTIONS[n].way] === 'direct'));
    /* v2.3.5187: an event's row (act() sends it as a broadcast, as the old
       `{ type: 'broadcast', event }` did): not a direct sender */
    doorEvents = new Set(Object.keys(door.ACTIONS).filter((n) => door.ENV_OF_WAY[door.ACTIONS[n].way] === 'event'));
  } catch { /* unreadable — fall through to the skip below */ }
  if (!shimTypes || !shimTypes.size) {
    add('WARN', 'shim-allowlist', 'could not read the action door\'s rows (src/game/actions.js) — check skipped');
  } else {
    /* Every client file that calls .send({ type: '…' }).  wsClient itself is
       exempt: it talks to the raw socket, it is not a caller of the shim. */
    const senders = new Map(); // type -> 'file:line'
    const walk = (dir) => {
      for (const ent of readdirSync(join(root, dir), { withFileTypes: true })) {
        const p = `${dir}/${ent.name}`;
        if (ent.isDirectory()) walk(p);
        else if (/\.(js|jsx|mjs)$/.test(ent.name) && p !== 'src/networking/wsClient.js') {
          const srcText = read(p);
          for (const mm of srcText.matchAll(/\.send\(\s*\{\s*type:\s*'([a-z_0-9]+)'/g)) {
            if (mm[1] === 'broadcast') continue; // the shim's own event tail
            if (!senders.has(mm[1])) senders.set(mm[1], `${p}:${lineOf(srcText, mm.index)}`);
          }
          /* v2.3.5185: and a direct send through the door (an event's row is
             checked by tools/guards/action-door.test.mjs) */
          if (/import\s*\{[^}]*\bact\b[^}]*\}\s*from\s*'[^']*actions\.js'/.test(srcText)) {
            for (const mm of srcText.matchAll(/\bact\(\s*'([a-z_0-9]+)'/g)) {
              if (doorEvents.has(mm[1])) continue;   /* v2.3.5187: a broadcast event, as `type: 'broadcast'` above */
              if (!senders.has(mm[1])) senders.set(mm[1], `${p}:${lineOf(srcText, mm.index)}`);
            }
          }
        }
      }
    };
    try { walk('src'); } catch { /* best effort */ }
    const missing = [...senders].filter(([t]) => !shimTypes.has(t));
    if (missing.length) {
      for (const [t, where] of missing) {
        add('WARN', 'shim-allowlist', `'${t}' is sent at ${where} but has no row in the action door (src/game/actions.js) that sends it alone — it never reaches the worker (TRAPS #18)`);
      }
    } else add('PASS', 'shim-allowlist', `all ${senders.size} client->server message type(s) have an action door row that sends them (src/game/actions.js)`);
  }
}

/* ---- 8b. town-gate (FAIL) ------------------------------------------ */
/* v2.3.2077: the FOURTH instance of one mistake, mechanised.
 *
 * `S._serverMonsters` means "this zone has server-managed monsters".  wsClient
 * sets it FALSE whenever the zone's monster list comes back empty, and says so
 * in its own comment: "town, or a dungeon the server doesn't model".  So a
 * client->server send gated on it is a send that NEVER HAPPENS IN TOWN — and
 * town is where the shops, the forge, the campfire and the vendor are.
 *
 * The failure is silent in exactly the way TRAPS #18 describes: the client
 * predicts locally, the screen looks right, and the worker's blob — which owns
 * inventory, coins and HP — reconciles the whole thing away on the next
 * player_state.  It has shipped four times:
 *   v2.3.1702  ability_use      (specials did nothing server-side)
 *   v2.3.2063  shop_purchase    (no purchase in the game's history reached it)
 *   v2.3.2077  eat_request x3, cook_recipe x2
 *   v2.3.2077  forge_weapon x2  (the blacksmith stands in town — forging had
 *                                never reached the worker at all)
 *
 * COMBAT MESSAGES ARE THE LEGITIMATE EXCEPTION and are allowlisted by name:
 * you cannot damage a server monster in a zone that has none, so there the
 * flag is the correct precondition rather than an accident.  Anything else
 * wanting this gate should be asking "am I connected", which is `S.channel`.
 *
 * FAIL rather than WARN: the standing set is empty as of v2.3.2077, so this
 * can only fire on something newly written. */
{
  const ALLOWED = new Set(['monster_damage']);
  /* v2.3.5187: an event sent through the door is the old `type: 'broadcast'`
     (let through below), read from the door's rows */
  let townEvents = new Set();
  try {
    const door = await import(pathToFileURL(join(root, 'src/game/actions.js')).href);
    townEvents = new Set(Object.keys(door.ACTIONS).filter((n) => door.ENV_OF_WAY[door.ACTIONS[n].way] === 'event'));
  } catch { /* unreadable: every act() send is judged by name, as before */ }
  const hits = [];
  const walk = (dir) => {
    for (const ent of readdirSync(join(root, dir), { withFileTypes: true })) {
      const p2 = `${dir}/${ent.name}`;
      if (ent.isDirectory()) walk(p2);
      else if (/\.(js|jsx|mjs)$/.test(ent.name) && p2 !== 'src/networking/wsClient.js') {
        const lines = read(p2).split('\n');
        for (let i = 0; i < lines.length; i++) {
          /* The type can sit several lines below the `.send(` — two of the
             game's sends are written that way (prog3_allocate, stats_update),
             and a single-line regex silently skips them. Scan a window. */
          /* v2.3.5185: a send through the action door is a send too */
          const viaDoor = /\bact\(\s*'/.test(lines[i]);
          if (!lines[i].includes('.send(') && !viaDoor) continue;
          /* The type can sit several lines below the `.send(` — two of the
             game's sends are written that way (prog3_allocate, stats_update)
             — and three more pass a msg OBJECT built elsewhere, where no type
             is resolvable from the call site at all. Find the guard first, so
             a gated send is never skipped merely because its type is not
             visible here. */
          let guard = null;
          for (let j = i; j > Math.max(-1, i - 12); j--) {
            const g = (viaDoor ? /if \(([^)]*_serverMonsters[^)]*)\)/ : /if \(([^)]*channel[^)]*)\)/).exec(lines[j]);
            if (g) { guard = g[1]; break; }
          }
          if (!guard || !/_serverMonsters/.test(guard)) continue;
          const m = viaDoor ? /\bact\(\s*'([a-z_0-9]+)'/.exec(lines[i]) : /type:\s*'([a-z_0-9]+)'/.exec(lines.slice(i, i + 7).join('\n'));
          if (m && (m[1] === 'broadcast' || ALLOWED.has(m[1]) || (viaDoor && townEvents.has(m[1])))) continue;
          hits.push(m ? `'${m[1]}' at ${p2}:${i + 1}`
            : `an unnamed send at ${p2}:${i + 1} (the type is built elsewhere — check it by hand)`);
        }
      }
    }
  };
  try { walk('src'); } catch { /* best effort */ }
  if (hits.length) {
    for (const h of hits) {
      add('FAIL', 'town-gate', `${h} is gated on _serverMonsters, which is false in TOWN — this send cannot happen there (see the note in tools/dev/precheck.mjs; use S.channel)`);
    }
  } else add('PASS', 'town-gate', 'no client->server send is gated on _serverMonsters (combat damage excepted)');
}

/* ---- 8c. qa-handles (FAIL) ------------------------------------------ */
/* v2.3.2078: a QA scenario that calls a handle the game does not define
 * asserts nothing, silently, forever.
 *
 * Every one of these was written inside a try/catch or behind a `||` fallback,
 * so nothing ever threw and nothing ever failed:
 *   mp-shirtarm    window.__btGear.setEquip(...)   -- the handle is __btGearSet.
 *                  The scenario is about a character wearing a tee; it wore
 *                  whatever it spawned in, for as long as the file existed.
 *   mp-cosmpose    window.__broTapWorld(x, y)      -- never existed. The walk
 *                  that was supposed to reach a resource node moved nobody.
 *   mp-southshirt  window.__btShirtId              -- never existed. Printed
 *                  nulls where the loadout should have been.
 *
 * The rule: a `window.__X` a scenario READS must be defined in the shipped
 * client (src/ or public/), or assigned by that same scenario (the harness's
 * own scratch pins -- __pin, __fa, __qRaf and friends -- are legitimate and
 * are the overwhelming majority of matches, which is why self-assignment is
 * the exemption rather than a name allowlist).
 *
 * Comments are stripped before scanning so a v2.3.2078-style note recording a
 * retired handle does not re-flag the fix that removed it.
 *
 * FAIL rather than WARN: the standing set is empty as of v2.3.2078. */
{
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const defined = new Set();
  const collect = (dir, re) => {
    let ents = [];
    try { ents = readdirSync(join(root, dir), { withFileTypes: true }); } catch { return; }
    for (const ent of ents) {
      const p2 = `${dir}/${ent.name}`;
      if (ent.isDirectory()) collect(p2, re);
      else if (re.test(ent.name)) {
        for (const m of read(p2).matchAll(/window\.(__[A-Za-z0-9_]+)/g)) defined.add(m[1]);
      }
    }
  };
  /* .html too, both trees: src/belt-harness.html sets __done and
     public/tools/draw.html sets __draw — a scenario driving a standalone
     harness page is reading a handle that page defines, not a missing one. */
  collect('src', /\.(js|jsx|html)$/);
  collect('public', /\.(html|js)$/);

  const hits = [];
  const scan = (dir) => {
    let ents = [];
    try { ents = readdirSync(join(root, dir), { withFileTypes: true }); } catch { return; }
    for (const ent of ents) {
      const p2 = `${dir}/${ent.name}`;
      if (ent.isDirectory()) scan(p2);
      else if (/\.mjs$/.test(ent.name)) {
        const t = strip(read(p2));
        const used = new Set([...t.matchAll(/window\.(__[A-Za-z0-9_]+)/g)].map((m) => m[1]));
        for (const h of used) {
          if (defined.has(h)) continue;
          /* assigned by this scenario itself -> a scratch pin, which is fine */
          if (new RegExp(`window\\.${h}\\s*(=[^=]|\\|\\|=)`).test(t)) continue;
          hits.push(`window.${h} at ${p2}`);
        }
      }
    }
  };
  scan('tools/qa');
  if (hits.length) {
    for (const h of hits) {
      add('FAIL', 'qa-handles', `${h} is read but nothing defines it — the client offers no such handle, so whatever it guards is not being tested (see the note in tools/dev/precheck.mjs)`);
    }
  } else add('PASS', 'qa-handles', 'every window.__ handle a QA scenario reads is defined by the client or by that scenario');
}

/* ---- 8d. audio-mix (FAIL) -------------------------------------------- */
/* v2.3.2079: the ambience plays UNDERNEATH the score, and that is a number
 * relationship, not a comment.
 *
 * ZONE_AMBIENT_VOL is documented as sitting "just under the zone score,
 * because it plays UNDERNEATH it rather than instead of it — wind you notice
 * but do not listen to". When the owner asked for the music to be halved
 * (v2.3.2079) the two music constants moved and the ambience did not, which
 * would have left the wind as the LOUDEST layer in the zone, in front of the
 * thing it is meant to sit beneath. Caught by reading the file; nothing would
 * have caught it in play except an owner wondering why the wind got louder.
 *
 * Both music volumes are the CEILING — there is no slider and no mute — so a
 * tuning pass touches exactly these three numbers and this is where they can
 * disagree. */
{
  const rel = 'src/data/gameDisplay.js';
  const num = (k, t) => {
    const m = new RegExp('\\b' + k + ':\\s*([0-9.]+)').exec(t);
    return m ? +m[1] : null;
  };
  let t = '';
  try { t = read(rel); } catch { t = ''; }
  const zone = num('ZONE_MUSIC_VOL', t);
  const amb = num('ZONE_AMBIENT_VOL', t);
  const glob = num('GLOBAL_MUSIC_VOL', t);
  if (zone == null || amb == null || glob == null) {
    add('WARN', 'audio-mix', `could not read the three volume constants out of ${rel} — check the shapes`);
  } else if (amb >= zone) {
    add('FAIL', 'audio-mix', `ZONE_AMBIENT_VOL (${amb}) is not under ZONE_MUSIC_VOL (${zone}) — `
      + 'the wind would play in FRONT of the score it is meant to sit beneath '
      + '(see the note in gameDisplay.js)');
  } else {
    add('PASS', 'audio-mix', `the ambience sits under the score `
      + `(${amb} < ${zone}; session track ${glob})`);
  }
}

/* ---- 6b. eslint, the check CI actually runs ------------------------- */
/* ═══ v2.3.2124: ADDED BECAUSE CI CAUGHT WHAT THIS GATE MISSED ═══
 * A duplicate object key (no-dupe-keys) in QuestCoach.jsx passed every check
 * here -- the syntax check parses the file and a duplicate key parses fine --
 * and turned lint-build red on the PR.  This file calls itself "the fast local
 * gate"; a gate that green-lights a push CI will reject is not one.
 *
 * It was omitted for a good reason that has expired: CLAUDE.md said the sandbox
 * blocked npm install, so lint lived in CI alone.  npm install works here now
 * (verified 2026-08-03, and this repo's own node_modules is what runs the
 * build), so the reason is gone and the check comes home.
 *
 * SKIPPED, NOT FAILED, when eslint is not installed: this must stay runnable
 * on a bare checkout, and "no linter here" is not a finding about the diff.
 * v2.3.6701 (card TD PR 2): `npm run lint` is `eslint src server/src` now,
 * the worker under the same eight rules (eslint.config.js's second block),
 * so this step lints both trees, and runs when either changes or the
 * config itself does. */
const lintTouched = changedClient.length || changedServerSrc.length
  || changed.includes('eslint.config.js') || changed.includes('package.json');
if (lintTouched) {
  const r = spawnSync('npx', ['--no-install', 'eslint', 'src', 'server/src'],
    { cwd: root, encoding: 'utf8', timeout: 4 * 60 * 1000, maxBuffer: 32 * 1024 * 1024 });
  if (r.error || r.status === null) {
    add('WARN', 'eslint', 'eslint did not finish (' + (r.error?.code || r.signal || 'unknown') + '), lint is unverified');
  } else if (r.status === 0) {
    add('PASS', 'eslint', 'npm run lint (src and server/src) — clean');
  } else {
    const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-12).join('\n    ');
    add('FAIL', 'eslint', `npm run lint exited ${r.status}:\n    ${tail}`);
  }
} else {
  add('PASS', 'eslint', 'no client or worker changes — lint skipped');
}

// Match Client CI. These tests use root dependencies unavailable to Server CI.
// Include deletions (e.g. a missing atlas) as well as edits.
const clientTestPaths = ['src', 'server', 'tools/qa/mp', 'tools/qa/client',
  'public/material-hybrid/world/objects', 'package.json', 'package-lock.json',
  'eslint.config.js', 'vite.config.js', '.github/workflows/client-ci.yml', 'tools/dev/precheck.mjs'];
if (git(['diff', '--name-only', mergeBase, '--', ...clientTestPaths], { cwd: root }).trim()) {
  const r = await runCapped('npm', ['run', 'test:client'], { cwd: root, capS: 120 });
  if (r.status === 0 && !r.timedOut) add('PASS', 'client-tests', 'npm run test:client');
  else add('FAIL', 'client-tests', `npm run test:client ${r.timedOut ? 'timed out' : 'failed'}\n${r.out.trim()}`);
}

/* ---- 7. server tests ----------------------------------------------- */
/* ═══ v2.3.3001: ...AND FOR A CLIENT CHANGE, BECAUSE CI CAUGHT IT AGAIN ═══
 * Twenty of the suites READ the client (mirror-audit and its kind open
 * src/ files and hold them to the worker's twin, or to the shape a check
 * counts).  A client edit that split `queueSnowballBurst(S, proj); return
 * false;` over two lines turned CI's `test` red -- "snowball burst: both
 * ways a flight can end queue one" -- while this gate said OK TO PUSH,
 * because it ran the suites only when server/ changed.  The whole suite is
 * ~25 s, so a client change runs it too (the v2.3.2124 lint precedent
 * above: a gate that green-lights a push CI rejects is not one). */
/* v2.3.5022: and for a guard (tools/guards/*.test.mjs), which npm test runs too */
const changedGuards = changed.filter((f) => f.startsWith('tools/guards/'));
if (changedServer.length || changedClient.length || changedGuards.length) {
  /* v2.3.6160 (card TL): the cap fits the suite.  It was 5 minutes, and on
     these 4-vCPU boxes the whole `npm test` now takes longer than that
     (guards/switches-thrown alone measured 430-718 s), so every card's
     precheck said "server-tests ... exited timeout" -- read as a red test
     when no suite had failed, only the clock had run out.  The cap is now
     SERVER_TESTS_CAP_S, 20 minutes: the whole run measured 610 s here
     (switches-thrown 543 s of it), and that one suite has measured 718 s on
     another of these boxes, so 1200 s is about 2x the run and 1.5x the
     slowest suite plus the rest.  A timeout says so in plain words:
     still a FAIL (a suite that never finished proved nothing, and a hung one
     must not pass), but never a "test failed". */
  /* ═══ v2.3.6307 (card RR PR 3): THE SLOW GUARD RUNS APART, AND A TIMEOUT
     LEAVES NOTHING BEHIND ═══
     guards/switches-thrown (each worker switch born since 5301 thrown, its
     system's suites run once each) has grown with every new switch: 89 rows
     now, measured 1139 s on GitHub's runner (the whole `npm test` 1258 s) and
     the rest of the suites competing with its three jobs for four cores, so
     the single 20-minute cap above timed out on a loaded box with no suite
     red (the gatekeeper, sittings 47 and 48).  No check is dropped: the same
     suites run, in two parts, each with its own cap --
       server-tests     every suite and guard but that one (node test/run.mjs
                        with each name, as npm test runs it), REST_CAP_S;
       switches-thrown  that one alone, from the repository's root, as npm
                        test runs it, THROWN_CAP_S.
     A timeout is still a FAIL (a suite that never finished proved nothing),
     said in plain words.  And it kills the run's whole process group: the
     old spawnSync killed only `npm` and left run.mjs and its suites running
     behind a precheck that had ended (card RR's slow checks: "run.mjs
     orphans left on a precheck timeout").  A precheck itself killed (the
     gatekeeper's own cap) kills the group it is running first. */
  /* v2.3.6423 (card CK PR 4): the caps from the times of 2026-11-24, on a
     session's 4-vCPU box: the rest 145 s and 150 s (581 suites; picture-door
     and ladder-passes mended, the asset guards by git's ids), so 10 minutes
     is 4x room; switches-thrown's whole set 652 s (a branch that changes its
     machinery throws them all), so 40 minutes stays, 3.7x.
     v2.3.6425 (card CK): the rest's cap back to 20 minutes.  10 timed out
     at the gatekeeper's sitting 57 on a box shared with its lanes, no suite
     red: 150 s was a quiet box's time, and a shared box took 600-1100 s
     (card RR's note).  A cap that reads a slow box as a FAIL costs a whole
     run again; 20 still ends a hang. */
  const REST_CAP_S = 20 * 60;     /* the rest alone: 150 s on a quiet box (581 suites), 600-1100 s on a shared one */
  const THRONE = 'guards/switches-thrown.test.mjs';
  const THROWN_CAP_S = 40 * 60;   /* the whole set alone: 652 s (2026-11-24), 756 s and 770 s here (89 rows, 2418 suite runs), ~3x room; 1006-1139 s when it shared the box */
  const suiteNames = [
    ...readdirSync(join(root, 'server/test')).filter((f) => f.endsWith('.test.mjs')),
    ...readdirSync(join(root, 'tools/guards')).filter((f) => f.endsWith('.test.mjs')).map((f) => 'guards/' + f),
  ].filter((f) => f !== THRONE).sort();
  const rest = await runCapped('node', ['test/run.mjs', ...suiteNames], { cwd: join(root, 'server'), capS: REST_CAP_S });
  if (rest.status === 0) add('PASS', 'server-tests', `cd server && npm test, every suite but ${THRONE} (${suiteNames.length}) green, ${rest.secs} s`);
  else if (rest.timedOut) {
    const tail = failureReport(rest.out).replaceAll('\n','\n    ');
    add('FAIL', 'server-tests', `timed out after ${REST_CAP_S} s; the suites did not finish (rerun \`cd server && npm test\` alone to see which); the run's processes were stopped. Captured diagnostics:\n    ${tail}`);
  } else {
    // v2.3.7440. Preserve the assertion alongside the failed suite and exact rerun.
    const tail = failureReport(rest.out).replaceAll('\n','\n    ');
    add('FAIL', 'server-tests', `cd server && npm test exited ${rest.status ?? ('on signal ' + (rest.signal || '?'))}:\n    ${tail}`);
  }
  /* v2.3.6420 (card CK PR 1): in the gatekeeper's rehearsal this part is
     the gatekeeper's own next step, the WHOLE set (`--whole`, once a
     sitting); here, as on a PR, it throws what the branch can break and a
     few chosen by the commit (the guard's header) */
  const thrown = process.env.BT_THROWN_BY_GATEKEEPER === '1'
    ? { status: 0, secs: 0, gatekeeper: true }
    : await runCapped('node', [join('tools', THRONE)], { cwd: root, capS: THROWN_CAP_S });
  if (thrown.gatekeeper) add('PASS', 'switches-thrown', `left to the gatekeeper's next step: node tools/${THRONE} --whole (BT_THROWN_BY_GATEKEEPER)`);
  else if (thrown.status === 0) add('PASS', 'switches-thrown', `${THRONE} green, ${thrown.secs} s (run apart from the rest: v2.3.6307)`);
  else if (thrown.timedOut) {
    const tail = thrown.out.trim().split('\n').slice(-5).join('\n    ');
    add('FAIL', 'switches-thrown', `timed out after ${THROWN_CAP_S} s; it did not finish (check for a slow or hung suite with \`node tools/${THRONE}\` alone); its processes were stopped. Captured diagnostics:\n    ${tail}`);
  } else {
    const tail = thrown.out.trim().split('\n').filter((l) => /FAIL|FAILED/.test(l)).slice(0, 20).join('\n    ');
    add('FAIL', 'switches-thrown', `node tools/${THRONE} exited ${thrown.status ?? ('on signal ' + (thrown.signal || '?'))}:\n    ${tail}`);
  }
} else {
  add('PASS', 'server-tests', 'no server/, src/ or tools/guards/ changes — suite skipped');
}

/* ---- 8. prog3 blob-vs-cap ------------------------------------------
   v2.3.1902.  A tiny unit check, run whenever src/data/prog3.js or a panel
   that reads a trained level changes.  It exists because the v2.3.1901 fix
   for "combat skills say 0" was gated on caps.prog3 and therefore could not
   reach the owner, whose session had the cap OFF — a test that never runs is
   how that ships twice. */
{
  const touched = changed.filter((f) => f === 'src/data/prog3.js'
    || f === 'src/ui/panels/StatScreenPanel.jsx'
    || f === 'src/ui/mobile/dash/T2Panel.jsx');
  if (touched.length) {
    const r = spawnSync('node', ['tools/dev/check-prog3-blob.mjs'],
      { cwd: root, encoding: 'utf8', timeout: 60 * 1000 });
    if (r.status === 0) add('PASS', 'prog3-blob', 'the trained level reads the blob, not caps.prog3');
    else {
      const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-8).join('\n    ');
      add('FAIL', 'prog3-blob', `check-prog3-blob.mjs exited ${r.status ?? 'timeout'}:\n    ${tail}`);
    }
  } else add('PASS', 'prog3-blob', 'no prog3 / trained-level panel changes — check skipped');
}

/* ---- 9. hairmask-parity ---------------------------------------------
   v2.3.1959.  A `clipsHair` hat masks the hair to its own silhouette, so the
   mask has to be placed with everything the HAT was placed with.  Twice now a
   hair-dependent adjustment was added to the hat's placement in both renderers
   and left out of the mask's in both (the v2.3.1561 float lift, then the
   v2.3.1943 band refit).  No shipped hat combination reaches either mismatch
   today, so nobody would see it fail — the probe manufactures the case, which
   is the only way to test a trap that content has not sprung yet. */
{
  const touched = changed.filter((f) => f === 'src/rendering/characterPortrait.js'
    || f === 'src/rendering/systems/entityRenderer.js'
    || f === 'src/rendering/traits/hatHairFit.js'
    || f === 'src/rendering/traits/bandFit.js');
  if (touched.length) {
    const r = spawnSync('node', ['tools/dev/check-hairmask-parity.mjs'],
      { cwd: root, encoding: 'utf8', timeout: 60 * 1000 });
    if (r.status === 0) add('PASS', 'hairmask-parity', 'the hair mask is placed exactly where the hat is');
    else {
      const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-10).join('\n    ');
      add('FAIL', 'hairmask-parity', `check-hairmask-parity.mjs exited ${r.status ?? 'timeout'}:\n    ${tail}`);
    }
  } else add('PASS', 'hairmask-parity', 'no trait-placement changes — check skipped');
}

/* ---- 9b. foreground-crops -------------------------------------------
   v2.3.2655.  ZONE_FOREGROUND places EDGE-CROPPED art, and the crop only
   reads while the cut is off-screen; a cut that lands inside the playfield
   draws as a hard seam across the map.  The bug that prompted this shipped
   with FOUR passing browser assertions on the very piece that was broken --
   drawn, right layer, right size, correctly mirrored -- because a seam is a
   relationship between the art's alpha and the map's bounds, and nothing in
   the scene graph knows about either.  A screenshot caught it once; this is
   so a screenshot never has to again. */
{
  const touched = changed.filter((f) => f === 'src/data/worldProps.js'
    || /^public\/sprites\/props\/.+\.(png|webp)$/.test(f));
  if (touched.length) {
    const r = spawnSync('node', ['tools/dev/check-foreground-crops.mjs'],
      { cwd: root, encoding: 'utf8', timeout: 60 * 1000 });
    if (r.status === 0) add('PASS', 'foreground-crops', 'every foreground piece keeps its cut edges off-map');
    else {
      const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-10).join('\n    ');
      add('FAIL', 'foreground-crops', `check-foreground-crops.mjs exited ${r.status ?? 'timeout'}:\n    ${tail}`);
    }
  } else add('PASS', 'foreground-crops', 'no foreground art or placement changes — check skipped');
}

/* ---- 9d. look-roles ----------------------------------------------------
   v2.3.3716.  `?lookpalette` draws the stand and jog body from colour numbers
   baked offline by the game's own recolour (tools/art/role-bake.mjs,
   public/sprites/look/).  A sheet changed without a re-bake draws the old
   art's roles over the new art: FAIL.  The recolour code changed: WARN --
   most edits leave the roles as they were; `role-bake.mjs --check` says. */
{
  /* v2.3.3750: every body pose with numbers, and the rod's and pickaxe's recolours */
  const touched = changed.filter((f) => /^public\/sprites\/player\/(stand|jog|hit|dodge|mine|fish|pickup)-(east|north|northeast|south|southwest)\.(png|webp)$/.test(f)
    || /^src\/rendering\/(playerSkins|garmentConfine|spriteScale|playerDecal|toolRecolor|toolWood)\.js$/.test(f) || f === 'src/rendering/eyeMask.json'
    || /^public\/sprites\/player\/((sword|bow)-[a-z]+-(body|torso)|jog-[a-z]+-legs)\.(png|webp)$/.test(f)   /* v2.3.3757: the stand-ins' sheets */
    || /^public\/sprites\/look\//.test(f) || /^src\/rendering\/lookSets\//.test(f));   /* v2.3.3737: + a set's module */
  if (touched.length) {
    const r = spawnSync('node', ['tools/art/role-bake.mjs', '--hashes'], { cwd: root, encoding: 'utf8', timeout: 60 * 1000 });
    const said = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' ');
    if (r.status === 0) add('PASS', 'look-roles', said);
    else if (r.status === 2) add('WARN', 'look-roles', said + ' -- node tools/art/role-bake.mjs --check (a browser, ~15 s) says whether the roles moved; re-bake if they did');
    else add('FAIL', 'look-roles', said + ' -- re-bake: node tools/art/role-bake.mjs');
  } else add('PASS', 'look-roles', 'no body sheet with numbers or recolour change -- check skipped');
}
/* ---- 9d2. look-shapes ---------------------------------------------------
   v2.3.6962 (card LIT, PR 3): every look sheet's lit SHAPE is baked from it
   (tools/art/shape-bake.mjs, public/world/shapes/look/<set>.png).  A look
   sheet (or the bake) changed without the shapes made again lights the new
   art by the old art's shape: FAIL.  ~20 s. */
{
  const touched = changed.filter((f) => /^public\/sprites\/look\//.test(f) || /^public\/world\/shapes\//.test(f) || f === 'tools/art/shape-bake.mjs');
  if (touched.length) {
    const r = spawnSync('node', ['tools/art/shape-bake.mjs', '--check'], { cwd: root, encoding: 'utf8', timeout: 180 * 1000 });
    const said = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' ');
    if (r.status === 0) add('PASS', 'look-shapes', said);
    else add('FAIL', 'look-shapes', said + ' -- make them again: node tools/art/shape-bake.mjs');
  } else add('PASS', 'look-shapes', 'no look sheet, shape or shape bake change -- check skipped');
}
/* v2.3.3751: the tee's numbers (tools/art/shirt-bake.mjs, public/sprites/look/shirt/),
   the same rule: a tee stand or jog sheet changed without a re-bake FAILS, the
   shirt code WARNS */
{
  const touched = changed.filter((f) => /^public\/sprites\/gear\/shirt\/tshirt\/(stand|jog)-/.test(f)
    || /^src\/rendering\/(playerDecal|gearSheets|lookShirt)\.js$/.test(f) || /^src\/rendering\/traits\/(patternCatalog|playerArt)\.js$/.test(f)
    || /^public\/sprites\/look\/shirt\//.test(f));
  if (touched.length) {
    const r = spawnSync('node', ['tools/art/shirt-bake.mjs', '--hashes'], { cwd: root, encoding: 'utf8', timeout: 60 * 1000 });
    const said = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' ');
    if (r.status === 0) add('PASS', 'look-shirt', said);
    else if (r.status === 2) add('WARN', 'look-shirt', said + ' -- node tools/art/shirt-bake.mjs --check says whether the numbers moved; re-bake if they did');
    else add('FAIL', 'look-shirt', said + ' -- re-bake: node tools/art/shirt-bake.mjs');
  }
}

/* ---- 9e. look-heads ----------------------------------------------------
   v2.3.3753.  The head pieces in a colour are drawn from colour numbers baked
   offline by the game's own recolour (tools/art/head-bake.mjs,
   public/sprites/look/heads/).  A piece's art changed without a re-bake: FAIL.
   The recolour code or a catalog changed: WARN (`head-bake.mjs --check`). */
{
  const touched = changed.filter((f) => /^public\/sprites\/traits\/(hair|headwear|facialhair|eyewear|eyestyle)\/[^/]+\/[a-z]+\.png$/.test(f)
    || /^src\/rendering\/traits\/(hairColor|hatColor|facialHairColor|eyewearColor|eyeStyleColor|hair|headwear|facialHair|eyewear|eyeStyle)Catalog\.js$/.test(f)
    || /^src\/rendering\/(characterPortrait|traits\/traitMaterials|traits\/recolorOptions|traits\/pendingTraits)\.js$/.test(f)
    || /^public\/sprites\/look\/heads\//.test(f));
  if (touched.length) {
    const r = spawnSync('node', ['tools/art/head-bake.mjs', '--hashes'], { cwd: root, encoding: 'utf8', timeout: 60 * 1000 });
    const said = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' ');
    if (r.status === 0) add('PASS', 'look-heads', said);
    else if (r.status === 2) add('WARN', 'look-heads', said);
    else add('FAIL', 'look-heads', said + ' -- re-bake: node tools/art/head-bake.mjs');
  } else add('PASS', 'look-heads', 'no head piece art or recolour change -- check skipped');
}

/* ---- 9c. town-rim ----------------------------------------------------
   v2.3.2896.  Town's rock ring is a wall now (src/data/townRim.js), and every
   walkability incident this repo has had was a wall where a player needed to
   be -- rock on the stairs, an arrival on the line, a trail-head that sent you
   home.  So any change to the ring OR to anything that stands inside it (props,
   townsfolk, the spawn, the exits, the zone's size) re-walks it: spawn,
   World View arrival, exit trigger, every NPC and every door reachable on the
   same grid the game builds, and the rocks all round still rock.  ~1s. */
{
  const touched = changed.filter((f) => f === 'src/data/townRim.js'
    || f === 'src/data/worldProps.js'
    || f === 'src/data/gameDisplay.js'
    || f === 'src/data/constants.js'
    || f === 'src/data/effects.js'
    || f === 'src/data/zones.js'
    || f === 'src/game/spriteSheets.js'
    || f === 'tools/dev/check-town-rim.mjs'
    || f === 'tools/maps/build_town_rim.py');
  if (touched.length) {
    const r = spawnSync('node', ['tools/dev/check-town-rim.mjs'],
      { cwd: root, encoding: 'utf8', timeout: 60 * 1000 });
    if (r.status === 0) add('PASS', 'town-rim', ((r.stdout || '').trim().split('\n').pop() || 'town rim holds'));
    else {
      const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-10).join('\n    ');
      add('FAIL', 'town-rim', `check-town-rim.mjs exited ${r.status ?? 'timeout'}:\n    ${tail}`);
    }
  } else add('PASS', 'town-rim', 'no town rim / prop / NPC / spawn / exit changes — check skipped');
}

/* ---- 10. hairmask rule ----------------------------------------------
   v2.3.1960.  The hair-clip masks are a LOOK decision baked into 155 PNGs and
   nothing on the PR path ever looked at them, so both ways they rot were
   silent: someone edits the width rule in make_hairmask.py, or someone recuts
   a hat's art and forgets to rebuild the mask beside it.  Gated on the three
   inputs the masks are a function of — the generator, the headwear folder, and
   the body/crown table the "does this shave the head" measurement stands on.
   ~1s, node-only; the generator itself needs python + numpy + Pillow, which
   this gate deliberately does not. */
{
  const touched = changed.filter((f) => f === 'tools/make_hairmask.py'
    || f.startsWith('public/sprites/traits/headwear/')
    || f.startsWith('public/sprites/player/stand-')
    || f === 'public/sprites/player/body-tops.json'
    || f.startsWith('public/sprites/newbro/stand-')
    || f === 'src/rendering/newBroStand.js'
    || f === 'src/rendering/traits/paintedItems.js'
    || f === 'tools/png.mjs'
    || f === 'tools/dev/check-hairmask-rule.mjs');
  if (touched.length) {
    const r = spawnSync('node', ['tools/dev/check-hairmask-rule.mjs'],
      { cwd: root, encoding: 'utf8', timeout: 120 * 1000 });
    if (r.status === 0) add('PASS', 'hairmask-rule', 'every hair-clip mask is the width rule applied to the hat art on disk');
    else {
      const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-10).join('\n    ');
      add('FAIL', 'hairmask-rule', `check-hairmask-rule.mjs exited ${r.status ?? 'timeout'}:\n    ${tail}`);
    }
  } else add('PASS', 'hairmask-rule', 'no headwear art / hairmask / generator changes — check skipped');
}

/* ---- 11. hand-committed sprite WebP ----------------------------------
   v2.3.2328.  Every .webp under sprites/player and sprites/gear is supposed to
   be MINTED BY CI (.github/workflows/optimize-assets.yml -> optimize-sprites.mjs,
   sharp, lossless, self-verifying).  For a year none were: that workflow had
   never run, so all of them had been committed by hand, mostly via
   tools/webp_convert.mjs — which draws through a PREMULTIPLIED canvas and so
   cannot round-trip a partially transparent pixel whatever codec it writes out
   (see that file's header).  Two of the 118 were genuinely not their PNG, and
   because loadWebpOrPng() PREFERS the .webp those were the pixels players saw.
   Nothing on the push path could have noticed either those two or the 423 PNGs
   that had no twin at all.
   This is the cheap static half of that gate: a .webp appearing under those two
   folders in a human's diff is, by construction, one CI did not make.  The
   expensive half — decoding every twin against its PNG — is
   tools/qa/qa-webp-lossless.mjs, which is worth running whenever sprite art
   moves but is too slow (a browser, ~2 min) for every push. */
{
  /* CI's own commits reach a branch through a merge, so the file being in the
     diff is not enough — ask git WHO last wrote each one. A twin the bot minted
     is exactly what is supposed to be there; only a human's is a finding. */
  const isBotFile = (f) => /github-actions/.test(
    git(['log', '-1', '--format=%an <%ae>', '--', f], { cwd: root }) || '');
  const webpInDiff = changed.filter((f) => /^public\/sprites\/(player|gear)\/.*\.webp$/.test(f));
  const handWebp = webpInDiff.filter((f) => !isBotFile(f));
  const botCount = webpInDiff.length - handWebp.length;
  if (!handWebp.length) {
    add('PASS', 'sprite-webp', botCount
      ? `no hand-committed .webp under sprites/player or sprites/gear (${botCount} in this diff, all minted by CI)`
      : 'no hand-committed .webp under sprites/player or sprites/gear');
  } else {
    add('FAIL', 'sprite-webp',
      `${handWebp.length} .webp under sprites/player|gear in this diff — these are CI's to mint, not yours.\n`
      + `    tools/webp_convert.mjs CANNOT make them lossless (Chromium canvas, lossy at q=1.0) and the\n`
      + `    client prefers .webp over .png, so a drifted twin silently replaces the artist's art.\n`
      + `    Commit the .png only; optimize-assets.yml mints the twin and verifies it pixel for pixel.\n`
      + `    Verify locally with: node tools/qa/qa-webp-lossless.mjs\n`
      + '    ' + handWebp.slice(0, 8).join('\n    ') + (handWebp.length > 8 ? `\n    …and ${handWebp.length - 8} more` : ''));
  }
}

/* ---- 12. cap-registry ------------------------------------------------
   v2.3.2440.  The test panel's "This worker" section lists the capabilities
   this worker did NOT claim, and it does that by walking CAP_GATES in
   src/ui/panels/DevPanel.jsx.  A cap the client gates on but that is missing
   from that array reads as "fine" forever: the panel prints "all N systems
   claimed" while the one the owner is chasing is switched off.  That is the
   worst failure a diagnostic can have — confidently wrong — so the list is a
   registry with a gate on it, exactly like the storage-key table.

   Repo-wide rather than diff-scoped: the failure is the list falling BEHIND
   the code, and the commit that adds `_serverCaps.newThing` is the one that
   must register it, whether or not it touches DevPanel.
   v2.3.5781: the rule lives in tools/guards/lib/capGates.mjs, one copy:
   tools/guards/cap-gates.test.mjs runs it on GitHub (output unchanged). */
for (const r of capGateRows(root).rows) add(r.level, r.check, r.msg);

/* ---- 13. ready-caps --------------------------------------------------
   v2.3.2439.  The client now holds the loading screen until state_sync
   advertises every name in SERVER_READY_CAPS (serverReady.js).  That is the
   owner's online-only rule, and it has one sharp edge: the client and the
   worker deploy from the same merge on separate pipelines, Pages first.  A
   name added to that list in the same PR that adds it to the worker means a
   client that is live before its worker -- and every player stuck at
   "connecting" until the worker deploy lands, or forever if it failed.
   So the list is a registry: each name must already be advertised by the
   BASE branch's worker.  Checked against both the base and the working tree
   so a rename cannot slip past either side. */
{
  let req = null;
  try {
    const m = read('src/networking/serverReady.js').match(/SERVER_READY_CAPS\s*=\s*\[([\s\S]*?)\]/);
    if (m) req = [...m[1].matchAll(/'([A-Za-z0-9_]+)'/g)].map((x) => x[1]);
  } catch { /* handled below */ }
  const capsOf = (src) => {
    const m = src && src.match(/caps:\s*\{([\s\S]*?)\.\.\._liveFlags/);
    return m ? new Set([...m[1].matchAll(/\b([A-Za-z0-9_]+):\s*true/g)].map((x) => x[1])) : null;
  };
  if (!req) {
    add('WARN', 'ready-caps', 'SERVER_READY_CAPS not found in src/networking/serverReady.js — check skipped');
  } else {
    let local = null, base = null;
    try { local = capsOf(read('server/src/join.js')); } catch { /* below */ }
    try { base = capsOf(git(['show', `${baseRef}:server/src/join.js`], { cwd: root })); } catch { /* below */ }
    if (!local || !base) {
      add('WARN', 'ready-caps', `could not parse the caps literal (${!local ? 'working tree' : baseRef}) — check skipped`);
    } else {
      const missingBase = req.filter((c) => !base.has(c));
      const missingLocal = req.filter((c) => !local.has(c));
      if (!missingBase.length && !missingLocal.length) {
        add('PASS', 'ready-caps', `every required cap (${req.join(', ')}) is already advertised by ${baseRef}'s worker`);
      } else {
        add('FAIL', 'ready-caps',
          (missingBase.length ? `${missingBase.join(', ')} required by the client but NOT advertised by ${baseRef}'s worker — ` +
            'a client that ships before its worker would keep every player at the loading screen. Ship the worker cap first, in its own PR.\n' : '')
          + (missingLocal.length ? `    ${missingLocal.join(', ')} required by the client but not in the working tree's caps literal at all.` : ''));
      }
    }
  }
}

/* ---- 14. look-parity -------------------------------------------------
   v2.3.2445.  The worker keeps a permanent character record and a stored
   look WINS over whatever a client sends, so every key on that gate is a
   thing PEERS will see.  characterRecord.js is the only road back onto the
   owner's own device -- and it had drifted: 38 keys stored, 13 restored,
   twenty read off the wire and dropped, including every drawing since
   drawings shipped.  The symptom is the one that file's header exists to
   prevent, "my character looks right to everyone except me", and it is
   invisible from either side alone: the worker is behaving, the client is
   behaving, and only the two lists side by side show the hole.

   Nothing caught it because "not in the table" and "deliberately not
   restored" looked identical.  So they are written down differently now, and
   this check reads both: a gate key must be restored (LOOK_SETTERS, or an
   inline rec.look.<k> read) or declared in LOOK_UNRESTORED with a reason.
   In NEITHER is a FAIL -- which is what makes the next key added to the gate
   a decision somebody has to make, rather than a thing that quietly goes
   missing for the players who own it.
   v2.3.5781: the rule lives in tools/guards/lib/lookKeys.mjs, one copy:
   tools/guards/look-keys.test.mjs runs it on GitHub (output unchanged). */
for (const r of lookParityRows(root).rows) add(r.level, r.check, r.msg);

/* ---- look-blank: the record is the whole look, on both sides (v2.3.2690) ----
   Owner: "every saved character has same face tattoo as one."  A device holds
   up to ten characters and ONE set of look stores, and a key a character's
   record lacks used to mean "keep whatever this device has" -- which was the
   last character's face tattoo, or, for anyone made before species existed,
   the last character's monkey.  Absence means BLANK now, on two sides that
   must agree key for key:
     - the client's LOOK_BLANK (characterRecord.js) says what each LOOK_SETTERS
       key is set to when the record lacks it.  A setter with no blank would
       quietly go back to "keep whatever the device has";
     - the worker's RECORD_LOOK_KEYS (join.js) drops those same keys from the
       join frame and the relay when the record lacks them.  A key on one side
       only is a character that looks right on its own screen and wrong on
       everyone else's, or the other way round.
   v2.3.5781: the rule lives in tools/guards/lib/lookKeys.mjs, one copy:
   tools/guards/look-keys.test.mjs runs it on GitHub (output unchanged). */
for (const r of lookBlankRows(root).rows) add(r.level, r.check, r.msg);

/* ═══ v2.3.3552: A PHONE TEST PLAYS THE WORLD, NEVER THE RETIRED OLD MAP ═══
   The owner: "Hold on you're in the old map (this was retired).  You keep
   making that mistake so flag it in a way you won't accidentally do that
   anymore."  A scenario not on tools/qa/mp/oldMap.mjs's frozen list must name
   its world on every newPlayer / joinPair call (`world: 'wheel'`, or `'old'`
   only to test the retired map itself).  The harness refuses such a scenario
   at run time too; this says so before a push. */
{
  try {
    const om = await import(new URL('file://' + join(root, 'tools/qa/mp/oldMap.mjs')).href);
    /* v2.3.5021: the FILES are read, not run.mjs's table: a new scenario
       needs no line there (run.mjs finds ./mp-<name>.mjs by its name), so a
       check that read the table would never see it.  A scenario is a file
       that exports `run` (a few mp-*.mjs are scripts of their own, which
       run.mjs never runs); the table's lines are still read for the two old
       scenarios whose file is not mp-<name>.mjs. */
    const isScenario = (src) => /^export\s+(?:async\s+)?function\s+run\b|^export\s+(?:const|let)\s+run\b/m.test(src);
    const byFile = new Map();
    for (const f of readdirSync(join(root, 'tools/qa/mp')).sort()) {
      const m = /^mp-(.+)\.mjs$/.exec(f);
      if (m) byFile.set(f, m[1]);
    }
    const runSrc = read('tools/qa/mp/run.mjs');
    for (const m of runSrc.matchAll(/^\s+([A-Za-z0-9_]+): \(\) => import\('\.\/([^']+)'\)/gm)) byFile.set(m[2], m[1]);
    const pairs = [...byFile].map(([file, name]) => [name, file]);
    /* one file was already on main with no line in the table and no world:
       mp-topaudit.mjs, a "temporary audit probe" of the old map's top bar.
       The harness refuses it at run time (newPlayer throws), so it cannot
       play the old map by accident; it is outside wave 0's files, so it is
       named here and left for its owner (docs/plan/status/W.md, Found).
       THIS LIST ONLY SHRINKS: never add a name. */
    const LEFT_BEFORE_5021 = new Set(['mp-topaudit.mjs']);
    const left = [];
    const bad = [];
    let checked = 0;
    for (const [name, file] of pairs) {
      if (om.OLD_MAP_LEGACY.has(name)) continue;
      let src = '';
      try { src = read('tools/qa/mp/' + file); } catch { continue; }
      if (!isScenario(src)) continue;
      if (LEFT_BEFORE_5021.has(file)) { if (om.callsWithoutWorld(src).length) left.push(file); continue; }
      checked++;
      const n = om.callsWithoutWorld(src).length;
      if (n) bad.push(`${name} (tools/qa/mp/${file}: ${n} call${n === 1 ? '' : 's'} with no world)`);
    }
    if (bad.length) {
      add('FAIL', 'old-map', 'these phone tests would play the RETIRED old map -- pass world: \'wheel\' (the world '
        + 'players see) to every newPlayer / joinPair call:\n    ' + bad.join('\n    '));
    } else {
      add('PASS', 'old-map', `all ${checked} phone test file(s) off the frozen old-map list name their world (${om.OLD_MAP_LEGACY.size} old ones listed)`
        + (left.length ? `; ${left.join(', ')} still names none (an old probe the harness refuses to run: move it to the world or delete it)` : ''));
    }
  } catch (e) {
    add('WARN', 'old-map', 'could not read tools/qa/mp/oldMap.mjs or run.mjs -- old-map check skipped: ' + String(e && e.message || e).slice(0, 160));
  }
}

/* ═══ v2.3.5022: A CHECK IN A FILE OF ITS OWN ═══
   The grand plan's wave 0: every new check was a block added to this one
   file, so two sessions that each added a check met here in every merge.
   Each tools/dev/checks/*.mjs is loaded by its file name (the check's name)
   and its default export run with the tools the checks above use.  A new
   check is a new file and no edit here.  The checks above stay where they
   are.  A check that throws, exports no function, or takes a name a check
   above has is a FAIL, never skipped: a check nobody runs is how a rule is
   lost.  tools/dev/checks/README.md. */
{
  const dir = join(root, 'tools/dev/checks');
  let files = [];
  try { files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort(); } catch { /* no file checks */ }
  const taken = new Set(results.map((r) => r.check));
  for (const f of files) {
    const name = f.replace(/\.mjs$/, '');
    if (taken.has(name)) { add('FAIL', name, `tools/dev/checks/${f} takes the name of a check precheck.mjs already has: rename the file`); continue; }
    const before = results.length;
    try {
      const mod = await import(pathToFileURL(join(dir, f)).href);
      if (typeof mod.default !== 'function') { add('FAIL', name, `tools/dev/checks/${f} has no default export to run (export default async function (ctx) { ... })`); continue; }
      await mod.default({
        root, baseRef, mergeBase, changed, changedCode, read, git,
        exists: (p) => existsSync(join(root, p)),
        pass: (msg) => add('PASS', name, msg),
        fail: (msg) => add('FAIL', name, msg),
        warn: (msg) => add('WARN', name, msg),
      });
      if (results.length === before) add('PASS', name, 'ran and found nothing to say');
    } catch (e) {
      add('FAIL', name, `tools/dev/checks/${f} threw: ` + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ').slice(0, 300));
    }
  }
}

/* ---- report -------------------------------------------------------- */
console.log(`precheck vs ${baseRef} (merge-base ${mergeBase.slice(0, 8)}) — ${changed.length} changed file(s)\n`);
for (const r of results) console.log(`${r.level.padEnd(4)} [${r.check}] ${r.msg}`);
const nFail = results.filter((r) => r.level === 'FAIL').length;
const nWarn = results.filter((r) => r.level === 'WARN').length;
console.log(`\n${nFail ? 'BLOCKED' : 'OK TO PUSH'} — ${nFail} FAIL, ${nWarn} WARN`);
process.exit(nFail ? 1 : 0);

