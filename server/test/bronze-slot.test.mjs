// v2.3.7529: a switch back to the flushed hand is invisible to an ordinary delta.
import assert from 'node:assert/strict';
import {GameRoom} from '../src/index.js';
import {mockEnv, makeStorage, fakeWs, join} from './testroom.mjs';

for (const [enabled, protocolVersion] of [[true, 2], [false, 2], [true, 1]]) {
  const room = new GameRoom(makeStorage(), enabled ? {...mockEnv, BRONZE_SLOT_ECHO: '1'} : mockEnv);
  await room._liveFlagsEnsure();
  const id = 'bp_slotowner';
  const owner = fakeWs('owner'), peer = fakeWs('peer');
  await join(room, owner, id, {protocolVersion});
  await join(room, peer, 'bp_slotpeer');
  assert.equal(room.sessions.get(owner).id, id);
  assert.equal(room.playerState[id].activeSlot, 'melee');
  owner.sent.length = peer.sent.length = 0;
  const switches = ['ranged', 'ranged', 'bad', 'staff', 'melee'];
  for (const slot of switches) {
    await room.webSocketMessage(owner, JSON.stringify({type: 'set_active_slot', payload: {slot}}));
  }
  assert.equal(room.playerState[id].activeSlot, 'melee');
  const echoes = ws => ws.sent.filter(m => m.type === 'player_state').map(m => m.payload.activeSlot).filter(Boolean);
  assert.deepEqual(echoes(peer), []);
  assert.deepEqual(echoes(owner), enabled && protocolVersion === 2 ? ['ranged', 'staff', 'melee'] : []);
  if (protocolVersion === 2) {
    room._sendPlayerState(owner, id);
    assert.deepEqual(echoes(owner), enabled ? ['ranged', 'staff', 'melee'] : []);
  }
}
console.log('PASS accepted hands only, coalesced return, peer silence, opt-out and legacy');
