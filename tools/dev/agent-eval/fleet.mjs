// v2.3.7440. Optional local sibling clones. Nothing is fetched or published.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { root, temp, clean } from './snapshot.mjs';
const parent = process.argv[2] ? resolve(process.argv[2]) : resolve(root,'..');
const git = (repo,...args) => execFileSync('git',args,{cwd:join(parent,repo),encoding:'utf8',env:{...process.env,GIT_NO_LAZY_FETCH:'1'}}).trim();

// Check the case-sensitive site entry in Git. This makes no claim about the host's publication timing.
for (const [repo,bad,good] of [
  ['Hemi-Bros-catalogue','fc40b4cf278862096c2cfc3a2effdcc883d4a2ea','0ebb0acd0151c275e67657e17bf48c233f9f7292'],
  ['Test','dbd25a411ab3cfc09e37f06546a669567d861c47','9438819453cfa534e01559ad46386525db4a7732'],
  ['Test','98d642302b1b1a032406db24f9757b9ec93020e6','d36b2e8b6b047f7092726592542149b973add45c']
]) {
  const hasEntry = sha => git(repo,'ls-tree','--name-only',sha,'--','index.html')==='index.html';
  assert.equal(hasEntry(bad),false);
  assert.equal(hasEntry(good),true);
  console.log(repo, bad.slice(0,9), 'missing index.html, present at',good.slice(0,9));
}

// The stale close must leave the replacement socket's state intact. Exercise
// the actual old and repaired methods with an in-memory room, no live login.
const dir = temp();
try {
  for (const [sha,expected] of [
    ['afd07f07f36e364bf2b8bfcdb5e8b0ce40e60b11',false],
    ['24e74527f3c8952fa680b7ce59dc8d8da001f52e',true]
  ]) {
    const p = join(dir,sha+'.mjs');
    writeFileSync(p,git('brotown-server','show',sha+':src/index.js'));
    const {GameRoom} = await import(pathToFileURL(p));
    const stale={}, active={}, id='local', notices=[], player={};
    const room={sessions:new Map([[stale,{id}],[active,{id}]]),wsBySession:new Map([[id,active]]),
      playerState:{[id]:player},stateHistory:{},extractions:{},dirtyPlayers:new Set(),
      broadcastAll:r=>notices.push(r.type), getPlayerCount:()=>1};
    await GameRoom.prototype.webSocketClose.call(room,stale);
    assert.equal(room.sessions.has(stale),false);
    assert.equal(room.playerState[id]===player,expected);
    assert.equal(notices.includes('player_leave'),!expected);
    console.log('brotown-server',sha.slice(0,9),'replacement state retained:',expected);
  }
} finally { clean(dir); }

// Missing captures are gaps in the review. They tell us nothing about whether a player can tap a control.
let total=0;
for (const view of ['computer','laptop','tablet','phone-upright','phone-sideways']) {
  const findings=git('brotown-ui-review','show','c054bd8a479c20941af0fed4e10805cfe9b71a29:'+view+'/FINDINGS.md');
  const gaps=findings.split('Screens not captured in this view:')[1]?.split('\n').filter(s=>s.startsWith('- ')) || [];
  assert.ok(gaps.some(x=>x.includes('data-stat-badge="atk"')), view);
  console.log('brotown-ui-review',view,gaps.length,'capture gaps');
  total+=gaps.length;
}
console.log(total,'gaps in five reports. All five missed the same ATK badge state.');
