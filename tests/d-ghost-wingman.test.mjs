import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  D_GHOST_CFG,
  insidePoint,
  createGhostTrack,
  recordGhostFrame,
  computePointAWindows,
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
  const player = { alive: true, x: 0, y: 0.85, z: 16, yaw: 0, pitch: 0, interacting: false };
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
      const targetY = wp.y ?? 0.85;
      player.y += (targetY - player.y) * Math.min(1, dt * 10);
      if (d > 0.25) {
        const step = Math.min(d, speed * dt);
        player.x += (dx / d) * step;
        player.z += (dz / d) * step;
        player.yaw = Math.atan2(dx, dz);
      } else {
        player.y = targetY;
        if (wp.holdUntil === undefined || arena.elapsed >= wp.holdUntil) wpIdx++;
      }
      player.interacting = d <= D_GHOST_CFG.nodeRadius;
    }

    stepGhostArena(arena, { dt, player });
    if (arena.doorOpen || arena.timedOut || !arena.alive) break;
  }
  return arena;
}

test('D1 Fixes: discontinuous A intervals never merge, 3D Mesa height band rejects y=0.85/y=18, empty commit guard, 0.1s & 20s deadline', () => {
  // 1. Discontinuous A intervals (0..0.33s & 2.67..3.0s, gap in middle) MUST NOT merge to 3.0s!
  const splitRaw = createGhostTrack();
  for (let f = 0; f <= 90; f++) {
    const t = f / 30;
    const onA = t <= 0.34 || t >= 2.66;
    recordGhostFrame(splitRaw, { t, x: onA ? D_GHOST_CFG.pointA.x : 12, y: onA ? 5.35 : 0.85, z: D_GHOST_CFG.pointA.z, interacting: onA });
  }
  const splitFrozen = finalizeGhostTrack(splitRaw);
  const wInfo = computePointAWindows(splitFrozen);
  assert.equal(wInfo.windows.length, 2, 'Must record 2 separate continuous windows');
  assert.ok(wInfo.longestWindow.dur < 0.4, `Longest continuous window must be <0.4s, got ${wInfo.longestWindow.dur}s`);
  assert.equal(wInfo.validWindow, null);
  assert.equal(splitFrozen.aWindow.valid, false);

  // Round 2 player stands at B entire time -> MUST fail with ghost_too_short (NOT window_missed!)
  const arenaSplit = createGhostArena({ mode: 'ghost_handoff', previousTrack: splitFrozen });
  const bPlayer = { alive: true, x: D_GHOST_CFG.pointB.x, y: 0.85, z: D_GHOST_CFG.pointB.z, interacting: true };
  for (let i = 0; i < 60 * 21; i++) stepGhostArena(arenaSplit, { dt: 1 / 60, player: bPlayer });
  assert.equal(arenaSplit.doorOpen, false);
  assert.equal(arenaSplit.syncFeedback?.kind, 'ghost_too_short');

  // 2. 3D Vertical Band Check: Mesa Point A (0, -6, y in [3.4, 8.2]) & Ground Point B (16, 4, y in [-0.5, 3.8])
  assert.equal(insidePoint({ x: 0, y: 0.85, z: -6 }, D_GHOST_CFG.pointA), false, 'Passing underneath Mesa A (y=0.85) must NOT capture');
  assert.equal(insidePoint({ x: 0, y: 18.0, z: -6 }, D_GHOST_CFG.pointA), false, 'Hovering at y=18 above Mesa A must NOT capture');
  assert.equal(insidePoint({ x: 0, y: 5.35, z: -6 }, D_GHOST_CFG.pointA), true, 'Standing on Mesa A top (y=5.35) captures');
  assert.equal(insidePoint({ x: 16, y: 18.0, z: 4 }, D_GHOST_CFG.pointB), false, 'Hovering at y=18 above Ground B must NOT capture');
  assert.equal(insidePoint({ x: 16, y: 0.85, z: 4 }, D_GHOST_CFG.pointB), true, 'Standing on Ground B (y=0.85) captures');

  // 3. Empty recording commit returns false and preserves previous valid ghost
  const emptyArena = createGhostArena({ mode: 'ghost_handoff', previousTrack: splitFrozen });
  assert.equal(commitRoundTrackToGhost(emptyArena), false);
  assert.equal(emptyArena.previousTrack, splitFrozen);

  // 4. 0.1s short track & 20.0s deadline cutoff
  const shortRaw = createGhostTrack();
  recordGhostFrame(shortRaw, { t: 0.0, x: D_GHOST_CFG.pointA.x, y: 5.35, z: D_GHOST_CFG.pointA.z, interacting: true });
  recordGhostFrame(shortRaw, { t: 0.1, x: D_GHOST_CFG.pointA.x, y: 5.35, z: D_GHOST_CFG.pointA.z, interacting: true });
  const shortTrack = finalizeGhostTrack(shortRaw);
  assert.equal(sampleGhostAtTime(shortTrack, 0.20).activeCapture, false);

  const lateRaw = createGhostTrack();
  for (let t = 0; t <= 20.0; t += 0.1) recordGhostFrame(lateRaw, { t, x: D_GHOST_CFG.pointA.x, y: 5.35, z: D_GHOST_CFG.pointA.z, interacting: true });
  const arena20 = createGhostArena({ mode: 'ghost_handoff', previousTrack: finalizeGhostTrack(lateRaw) });
  for (let i = 0; i < 60 * 21; i++) {
    const onB = arena20.elapsed >= 19.3;
    stepGhostArena(arena20, { dt: 1 / 60, player: { alive: true, x: onB ? D_GHOST_CFG.pointB.x : 0, y: 0.85, z: onB ? D_GHOST_CFG.pointB.z : 16, interacting: onB } });
  }
  assert.equal(arena20.doorOpen, false);
  assert.equal(arena20.timedOut, true);
});

test('D1 Fair comparison (reporting BOTH R1 record cost + R2 sync vs solo) + mutual exclusion D1->C1->BlindTrial->Exit', () => {
  const soloWin = simulatePlayerPath({
    hz: 60,
    mode: 'sequential_solo',
    waypoints: [
      { x: D_GHOST_CFG.pointA.x, y: 5.35, z: D_GHOST_CFG.pointA.z, holdUntil: 2.8 },
      { x: D_GHOST_CFG.pointB.x, y: 0.85, z: D_GHOST_CFG.pointB.z, holdUntil: 12 },
    ],
  });
  assert.equal(soloWin.doorOpen, true);

  const r1 = simulatePlayerPath({
    hz: 60,
    waypoints: [{ x: D_GHOST_CFG.pointA.x, y: 5.35, z: D_GHOST_CFG.pointA.z, holdUntil: 4.0 }],
    stopAt: 4.0,
  });
  assert.equal(commitRoundTrackToGhost(r1), true);
  const ghostTrack = r1.previousTrack;
  assert.equal(ghostTrack.aWindow.valid, true);

  const openTimes = {};
  for (const hz of [30, 60, 120]) {
    const r2 = simulatePlayerPath({
      hz,
      previousTrack: ghostTrack,
      waypoints: [{ x: D_GHOST_CFG.pointB.x, y: 0.85, z: D_GHOST_CFG.pointB.z, holdUntil: 10 }],
    });
    assert.equal(r2.doorOpen, true);
    openTimes[hz] = r2.doorOpenAt;
  }
  assert.ok(Math.abs(openTimes[30] - openTimes[120]) < 0.08);
  assert.ok(Math.abs(openTimes[60] - openTimes[120]) < 0.04);
  console.log('D1 Full Cost Comparison:', JSON.stringify({
    sequential_solo_openAt: soloWin.doorOpenAt,
    ghost_r1_recordCost: Number(r1.elapsed.toFixed(2)),
    ghost_r2_openAt: openTimes,
    ghost_total_r1_plus_r2: Number((r1.elapsed + openTimes[60]).toFixed(2)),
    aWindow: ghostTrack.aWindow,
  }));

  // Mutual exclusion check in combat-demo.js (D1 -> C1 -> Blind Trial -> Exit restores labFreezeDummy)
  const cd = fs.readFileSync(new URL('../src/combat-demo.js', import.meta.url), 'utf8');
  assert.ok(cd.includes('d1SavedFreezeDummy = labFreezeDummy') && cd.includes('labFreezeDummy = d1SavedFreezeDummy'), 'D1 must save & restore labFreezeDummy');
  const c1Idx = cd.indexOf("msg.type === 'start_c1_challenge'");
  assert.ok(cd.slice(c1Idx, c1Idx + 200).includes('d1Active = false'), 'Starting C1 must clear d1Active');
  const btIdx = cd.indexOf("msg.type === 'start_blind_trial_round'");
  assert.ok(cd.slice(btIdx, btIdx + 200).includes('d1Active = false'), 'Starting Blind Trial must clear d1Active');
});
