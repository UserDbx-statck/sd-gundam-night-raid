import test from 'node:test';
import assert from 'node:assert/strict';
import {
  D_GHOST_CFG,
  createGhostTrack,
  recordGhostFrame,
  finalizeGhostTrack,
  sampleGhostAtTime,
  createGhostArena,
  restartGhostArena,
  commitRoundTrackToGhost,
  stepGhostArena,
} from '../src/d-ghost-wingman.js';

function simulatePlayerPath({ hz = 60, mode = 'ghost_handoff', previousTrack = null, waypoints, pauseWindow = null, dieAt = null, stopAt = null }) {
  const dt = 1 / hz;
  const arena = createGhostArena({ mode, previousTrack });
  const player = { alive: true, x: 0, y: 0, z: 12, yaw: 0, pitch: 0, interacting: false };
  const speed = 16.0;
  let wpIdx = 0;
  let simClock = 0;

  for (let s = 0; s < hz * 25; s++) {
    simClock += dt;
    arena.paused = Boolean(pauseWindow && simClock >= pauseWindow[0] && simClock < pauseWindow[1]);
    if (dieAt !== null && arena.elapsed >= dieAt) player.alive = false;
    if (stopAt !== null && arena.elapsed >= stopAt) break;

    if (!arena.paused && player.alive && !arena.doorOpen && !arena.timedOut && wpIdx < waypoints.length) {
      const wp = waypoints[wpIdx];
      const dx = wp.x - player.x, dz = wp.z - player.z, d = Math.hypot(dx, dz);
      if (d > 0.25) {
        const step = Math.min(d, speed * dt);
        player.x += (dx / d) * step;
        player.z += (dz / d) * step;
        player.yaw = Math.atan2(dx, dz);
      } else if (wp.holdUntil === undefined || arena.elapsed >= wp.holdUntil) {
        wpIdx++;
      }
      player.interacting = d <= D_GHOST_CFG.nodeRadius;
    }

    stepGhostArena(arena, { dt, player });
    if (arena.doorOpen || arena.timedOut || !arena.alive) break;
  }
  return arena;
}

test('D1 Blocker counterexamples: 0.1s short track CANNOT open door; full 1.0s opens; crossing 20s deadline cannot top up; frozen deep copy', () => {
  // 1. Short track (ONLY t=0 and t=0.1s at Point A) -> past 0.1s ghost has activeCapture=false -> door MUST stay closed!
  const shortRaw = createGhostTrack();
  recordGhostFrame(shortRaw, { t: 0.0, x: D_GHOST_CFG.pointA.x, y: 4, z: D_GHOST_CFG.pointA.z, interacting: true });
  recordGhostFrame(shortRaw, { t: 0.1, x: D_GHOST_CFG.pointA.x, y: 4, z: D_GHOST_CFG.pointA.z, interacting: true });
  const shortTrack = finalizeGhostTrack(shortRaw);
  assert.equal(sampleGhostAtTime(shortTrack, 0.05).activeCapture, true);
  assert.equal(sampleGhostAtTime(shortTrack, 0.20).activeCapture, false, 'Past recorded duration, ghost MUST NOT hold point!');

  const arenaShort = createGhostArena({ mode: 'ghost_handoff', previousTrack: shortTrack });
  const bPlayer = { alive: true, x: D_GHOST_CFG.pointB.x, y: 0, z: D_GHOST_CFG.pointB.z, interacting: true };
  for (let i = 0; i < 60 * 21; i++) {
    stepGhostArena(arenaShort, { dt: 1 / 60, player: bPlayer });
  }
  assert.equal(arenaShort.doorOpen, false, '0.1s ghost track MUST NOT open 1.0s sync door');
  assert.equal(arenaShort.timedOut, true);
  assert.equal(arenaShort.syncFeedback?.kind, 'ghost_too_short');

  // 2. Full 1.0s stay at Point A (early-finished at 3.5s without waiting 20s!) -> opens door cleanly
  const earlyRec = simulatePlayerPath({
    hz: 60,
    waypoints: [{ x: D_GHOST_CFG.pointA.x, z: D_GHOST_CFG.pointA.z, holdUntil: 3.5 }],
    stopAt: 3.5,
  });
  assert.equal(commitRoundTrackToGhost(earlyRec), true);
  const frozenTrack = earlyRec.previousTrack;
  assert.ok(frozenTrack.aWindow && frozenTrack.aWindow.dur >= 1.0, `Expected A window >= 1.0s, got ${JSON.stringify(frozenTrack.aWindow)}`);
  // Deep-copy immutability: mutating original track frames cannot affect committed ghost
  earlyRec.currentTrack.frames[0].x = 999;
  assert.notEqual(frozenTrack.frames[0].x, 999, 'Committed track must be a frozen deep copy');

  const r2Pass = simulatePlayerPath({
    hz: 60,
    previousTrack: frozenTrack,
    waypoints: [{ x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
  });
  assert.equal(r2Pass.doorOpen, true);

  // 3. Crossing 20.0s deadline: Ghost holds A for [19.0, 20.0], Player arrives at B at 19.3s (only 0.7s left!) -> MUST timeout, never top up!
  const lateTrackRaw = createGhostTrack();
  for (let t = 0; t <= 20.0; t += 0.1) {
    recordGhostFrame(lateTrackRaw, { t, x: D_GHOST_CFG.pointA.x, y: 4, z: D_GHOST_CFG.pointA.z, interacting: true });
  }
  const lateTrack = finalizeGhostTrack(lateTrackRaw);
  const arena20 = createGhostArena({ mode: 'ghost_handoff', previousTrack: lateTrack });
  for (let i = 0; i < 60 * 21; i++) {
    const onB = arena20.elapsed >= 19.3;
    stepGhostArena(arena20, {
      dt: 1 / 60,
      player: { alive: true, x: onB ? D_GHOST_CFG.pointB.x : 0, y: 0, z: onB ? D_GHOST_CFG.pointB.z : 12, interacting: onB },
    });
  }
  assert.equal(arena20.doorOpen, false, 'Cannot top up syncHoldT past 20.0s deadline');
  assert.equal(arena20.timedOut, true);
});

test('D1 Fair comparison (sequential_solo vs ghost_handoff) + 30/60/120 Hz sync, pause, death & early/late feedback', () => {
  // 1. Fair control: sequential_solo CAN win on the exact same 20s map!
  const soloWin = simulatePlayerPath({
    hz: 60,
    mode: 'sequential_solo',
    waypoints: [
      { x: D_GHOST_CFG.pointA.x, z: D_GHOST_CFG.pointA.z, holdUntil: 2.5 },
      { x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 },
    ],
  });
  assert.equal(soloWin.doorOpen, true, 'Fair sequential_solo control must be winnable within 20s');

  // 2. Round 1 early finish -> Round 2 Ghost Handoff across 30/60/120 Hz
  const r1 = simulatePlayerPath({
    hz: 60,
    waypoints: [{ x: D_GHOST_CFG.pointA.x, z: D_GHOST_CFG.pointA.z, holdUntil: 4.0 }],
    stopAt: 4.0,
  });
  commitRoundTrackToGhost(r1);
  const ghostTrack = r1.previousTrack;

  const openTimes = {};
  for (const hz of [30, 60, 120]) {
    const r2 = simulatePlayerPath({
      hz,
      previousTrack: ghostTrack,
      waypoints: [{ x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
    });
    assert.equal(r2.doorOpen, true);
    assert.equal(r2.ghostSample.canDealDamage, false);
    assert.equal(r2.ghostSample.canClaimLoot, false);
    openTimes[hz] = r2.doorOpenAt;
  }
  assert.ok(Math.abs(openTimes[30] - openTimes[120]) < 0.08);
  assert.ok(Math.abs(openTimes[60] - openTimes[120]) < 0.04);
  console.log('D1 Fair Comparison:', JSON.stringify({
    sequential_solo_openAt: soloWin.doorOpenAt,
    ghost_handoff_openAt: openTimes,
    aWindow: ghostTrack.aWindow,
  }));
  assert.ok(openTimes[60] < soloWin.doorOpenAt, 'Round 2 ghost handoff should beat sequential solo time');

  // 3. Pause sync, death preservation, restart & metrics
  const paused = simulatePlayerPath({
    hz: 60,
    previousTrack: ghostTrack,
    waypoints: [{ x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
    pauseWindow: [1.0, 3.0],
  });
  assert.equal(paused.doorOpen, true);
  assert.ok(Math.abs(paused.doorOpenAt - openTimes[60]) < 0.03);

  const dead = simulatePlayerPath({
    hz: 60,
    previousTrack: ghostTrack,
    waypoints: [{ x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
    dieAt: 0.8,
  });
  assert.equal(commitRoundTrackToGhost(dead), false);
  restartGhostArena(dead, { keepPreviousTrack: true, countAs: 'rerun' });
  assert.equal(dead.metrics.reruns, 1);
  assert.equal(dead.previousTrack, ghostTrack);
});
