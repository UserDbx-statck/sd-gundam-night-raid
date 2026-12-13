import test from 'node:test';
import assert from 'node:assert/strict';
import {
  D_GHOST_CFG,
  createGhostArena,
  restartGhostArena,
  commitRoundTrackToGhost,
  stepGhostArena,
} from '../src/d-ghost-wingman.js';

function simulatePlayerPath({ hz, previousTrack = null, waypoints, pauseWindow = null, dieAt = null }) {
  const dt = 1 / hz;
  const arena = createGhostArena({ previousTrack });
  const player = { alive: true, x: 0, y: 0, z: 12, yaw: 0, pitch: 0, interacting: false };
  const speed = 16.0;
  let wpIdx = 0;
  let simClock = 0;

  for (let s = 0; s < hz * 25; s++) {
    simClock += dt;
    arena.paused = Boolean(pauseWindow && simClock >= pauseWindow[0] && simClock < pauseWindow[1]);
    if (dieAt !== null && arena.elapsed >= dieAt) player.alive = false;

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
      player.interacting = d <= 3.5;
    }

    stepGhostArena(arena, { dt, player });
    if (arena.doorOpen || arena.timedOut || !arena.alive) break;
  }
  return arena;
}

test('Prototype D (Ghost Wingman): solo sequential cannot open dual-sync door; Round 2 ghost wingman syncs & opens cleanly across 30/60/120 Hz', () => {
  // 1. Solo sequential run: visits A then runs to B (touches both individually, NEVER holds both simultaneously -> door stays closed!)
  const solo = simulatePlayerPath({
    hz: 60,
    waypoints: [
      { x: D_GHOST_CFG.pointA.x, z: D_GHOST_CFG.pointA.z, holdUntil: 2.5 },
      { x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 20 },
    ],
  });
  assert.equal(solo.soloTouchedA, true);
  assert.equal(solo.soloTouchedB, true);
  assert.equal(solo.doorOpen, false, 'Solo sequential run cannot hold A & B simultaneously');

  // 2. Round 1: record player holding Point A
  const round1 = simulatePlayerPath({
    hz: 60,
    waypoints: [{ x: D_GHOST_CFG.pointA.x, z: D_GHOST_CFG.pointA.z, holdUntil: 10 }],
  });
  assert.equal(commitRoundTrackToGhost(round1), true);
  const ghostTrack = round1.previousTrack;

  // 3. Round 2 across 30 / 60 / 120 Hz: player sprints to Point B while Ghost holds Point A -> door opens at consistent time!
  const openTimes = {};
  for (const hz of [30, 60, 120]) {
    const r2 = simulatePlayerPath({
      hz,
      previousTrack: ghostTrack,
      waypoints: [{ x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
    });
    assert.equal(r2.doorOpen, true, `${hz}Hz Round 2 ghost sync must open door`);
    assert.equal(r2.ghostSample.canDealDamage, false, 'Ghost must deal ZERO damage');
    assert.equal(r2.ghostSample.canClaimLoot, false, 'Ghost must claim ZERO loot');
    openTimes[hz] = r2.doorOpenAt;
  }
  assert.ok(Math.abs(openTimes[30] - openTimes[120]) < 0.08, `30Hz (${openTimes[30]}s) vs 120Hz (${openTimes[120]}s) sync drift too large`);
  assert.ok(Math.abs(openTimes[60] - openTimes[120]) < 0.04, `60Hz (${openTimes[60]}s) vs 120Hz (${openTimes[120]}s) sync drift too large`);

  // 4. Pause freezes BOTH elapsed & ghost playback -> identical doorOpenAt in arena elapsed time!
  const pausedRun = simulatePlayerPath({
    hz: 60,
    previousTrack: ghostTrack,
    waypoints: [{ x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
    pauseWindow: [1.0, 3.0],
  });
  assert.equal(pausedRun.doorOpen, true);
  assert.ok(Math.abs(pausedRun.doorOpenAt - openTimes[60]) < 0.03, `Pause desynced ghost: ${pausedRun.doorOpenAt} vs ${openTimes[60]}`);

  // 5. Player death halts cleanly & NEVER overwrites valid previous ghost track; restart rewinds cleanly!
  const deadRun = simulatePlayerPath({
    hz: 60,
    previousTrack: ghostTrack,
    waypoints: [{ x: D_GHOST_CFG.pointB.x, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
    dieAt: 0.8,
  });
  assert.equal(deadRun.alive, false);
  assert.equal(deadRun.doorOpen, false);
  assert.equal(commitRoundTrackToGhost(deadRun), false, 'Dead run must NOT overwrite previous valid ghost');
  assert.equal(deadRun.previousTrack, ghostTrack, 'Previous valid ghost must stay intact');

  restartGhostArena(deadRun, { keepPreviousTrack: true });
  assert.equal(deadRun.elapsed, 0);
  assert.equal(deadRun.alive, true);
  assert.equal(deadRun.syncHoldT, 0);
  assert.equal(deadRun.previousTrack, ghostTrack);
});
