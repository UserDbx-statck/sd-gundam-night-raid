import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  getBossRepulseSafeRadius,
  resolveInitialProtoMode,
  canWriteFormalLoot,
  computePhaseCarryover,
  evaluateTrueEvadeThreat,
  stepDashTimer,
  createMomentumState,
  resetMomentumState,
  armMomentumSlingshot,
  launchMomentumSlingshot,
  applyMomentumSlingshotVelocity,
} from '../src/proto-mechanics.js';

test('Formal loot isolation: formal=1, debug/lab/skip/mid-run-cheat/URL-proto/post-switch-restart=0', () => {
  const simulateRun = ({ search = '', isLabEmbed = false, isTrailerMode = false, startPhase = 1, midRunDebug = false, forceProto = null }) => {
    let writes = 0;
    const mockStorage = { writeUnlock: () => { writes++; } };
    let protoMode = resolveInitialProtoMode({ search, isLabEmbed });
    if (forceProto) protoMode = forceProto;
    let isDebugRun = Boolean(isLabEmbed || isTrailerMode || startPhase >= 3 || protoMode !== 'baseline');
    if (midRunDebug) isDebugRun = true;
    if (canWriteFormalLoot({ isDebugRun, isLabEmbed, isTrailerMode, protoMode })) {
      mockStorage.writeUnlock();
    }
    return { writes, protoMode };
  };

  assert.equal(simulateRun({}).writes, 1, 'Pure formal run must write exactly once');
  assert.equal(simulateRun({ isLabEmbed: true }).writes, 0, 'Tuning lab embed must write 0');
  assert.equal(simulateRun({ isTrailerMode: true }).writes, 0, 'Trailer mode must write 0');
  assert.equal(simulateRun({ startPhase: 3 }).writes, 0, 'Direct Boss skip must write 0');
  assert.equal(simulateRun({ midRunDebug: true }).writes, 0, 'Mid-run debug cheat must write 0');

  // Direct URL ?proto=momentum_a on non-lab formal entry is forced to baseline
  const urlFormal = simulateRun({ search: '?proto=momentum_a', isLabEmbed: false });
  assert.equal(urlFormal.protoMode, 'baseline', 'Non-lab URL ?proto=momentum_a must be forced to baseline');
  assert.equal(urlFormal.writes, 1);

  // Lab URL ?lab=1&proto=momentum_a enters momentum_a and writes 0 formal loot
  const urlLab = simulateRun({ search: '?lab=1&proto=momentum_a', isLabEmbed: true });
  assert.equal(urlLab.protoMode, 'momentum_a');
  assert.equal(urlLab.writes, 0);

  // Even if protoMode were somehow non-baseline after a restart, canWriteFormalLoot blocks writes
  assert.equal(canWriteFormalLoot({ isDebugRun: false, isLabEmbed: false, isTrailerMode: false, protoMode: 'momentum_a' }), false);
});

test('combat-demo.js wires markDebugRun on all mid-run debug controls', () => {
  const src = fs.readFileSync(new URL('../src/combat-demo.js', import.meta.url), 'utf8');
  for (const id of ['btnOpenHangar', 'btnTestOrbital', 'btn-test-emp', 'btn-test-salvo', 'btn-jump-mesa', 'btnJumpBoss', 'btnTestStagger']) {
    const idx = src.indexOf(id);
    assert.ok(idx !== -1, `${id} should exist`);
    const slice = src.slice(idx, idx + 320);
    assert.ok(slice.includes('markDebugRun()'), `${id} must call markDebugRun()`);
  }
});

test('Boss phase carryover handles 0%, 99%, full stagger, 0.01s stagger, and same-hit cross-phase+full-stagger', () => {
  const base = { hp: 2600, maxHp: 3800, bossPhase: 1, maxShield: 1100, maxStagger: 100, staggerMaxT: 4.4 };
  assert.equal(computePhaseCarryover({ ...base, stagger: 0, staggeredT: 0 }).carryShred, 0);
  assert.equal(computePhaseCarryover({ ...base, stagger: 99, staggeredT: 0 }).carryShred, 240);
  assert.equal(computePhaseCarryover({ ...base, stagger: 0, staggeredT: 4.4 }).carryShred, 418);
  assert.equal(computePhaseCarryover({ ...base, stagger: 0, staggeredT: 0.01 }).carryShred, 132);

  const sameHit = computePhaseCarryover({ ...base, stagger: 80, pendingStagger: 30, staggeredT: 0 });
  assert.equal(sameHit.nextPhase, 2);
  assert.equal(sameHit.carryShred, 418);
  assert.equal(sameHit.newShield, 682);
  assert.equal(sameHit.consumeStagger, true);
});

test('Unified True-Threat Just-Evade filters receding, high-altitude, distant empty swings, and repeats', () => {
  const player = { alive: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, radius: 1.35 };

  const incoming = [{ team: 'enemy', x: 0, y: 1.1, z: 6.0, vx: 0, vy: 0, vz: -50, radius: 0.35 }];
  assert.equal(evaluateTrueEvadeThreat({ player, projectiles: incoming }).threatened, true);
  assert.equal(evaluateTrueEvadeThreat({ player, projectiles: incoming }).threatened, false);

  const receding = [{ team: 'enemy', x: 0, y: 1.1, z: 2.0, vx: 0, vy: 0, vz: 50, radius: 0.35 }];
  assert.equal(evaluateTrueEvadeThreat({ player, projectiles: receding }).threatened, false);

  const highFly = [{ team: 'enemy', x: 0, y: 6.5, z: 4.0, vx: 0, vy: 0, vz: -50, radius: 0.35 }];
  assert.equal(evaluateTrueEvadeThreat({ player, projectiles: highFly }).threatened, false);

  const farBoss = [{ alive: true, team: 'enemy', isBoss: true, x: 0, y: 0, z: 32, bossAct: 'boss_repulse', bossActT: 0.2, bossActSeq: 1, staggeredT: 0 }];
  assert.equal(evaluateTrueEvadeThreat({ player, mechs: farBoss }).threatened, false);

  const nearBoss = [{ alive: true, team: 'enemy', isBoss: true, x: 0, y: 0, z: getBossRepulseSafeRadius(1.35) - 0.1, bossAct: 'boss_repulse', bossActT: 0.2, bossActSeq: 2, staggeredT: 0 }];
  assert.equal(evaluateTrueEvadeThreat({ player, mechs: nearBoss }).threatened, true);
  assert.equal(evaluateTrueEvadeThreat({ player, mechs: nearBoss }).threatened, false);
});

test('Mode A full formal timing & motion-path replay (30/60/120 Hz, default params, reverse brake, obstacle clamp)', () => {
  // Exact production order: stepCombat(stepDashTimer) -> stepPlayer(accel, drag, Mode A) -> integrate + obstacle clamp
  const runFullPath = ({ hz, protoMode, didJustEvade, reverseAt = null, obstacleZ = Infinity, totalSec = 1.25 }) => {
    const dt = 1 / hz;
    const baseAcc = 37, glideDrag = 2.75, brakeDrag = 4.4, dashSpeed = 30, dashDur = 0.36;
    const normalSpeed = baseAcc / glideDrag;
    const m = {
      x: 0, z: 0, vx: 0, vz: dashSpeed,
      dashT: dashDur, dashJustEnded: false,
      momentumState: createMomentumState(),
    };
    if (didJustEvade && protoMode === 'momentum_a') armMomentumSlingshot(m.momentumState);

    let reverseCancelDelay = null;
    let maxZ = 0;
    const steps = Math.round(totalSec * hz);
    for (let s = 0; s < steps; s++) {
      const t = s * dt;
      // 1. stepCombat timer decrement BEFORE stepPlayer (exact production order!)
      stepDashTimer(m, dt);

      // 2. stepPlayer input + accel + drag
      const rev = reverseAt !== null && t >= reverseAt;
      const iz = rev ? -1 : 1;
      const dashEndedNow = Boolean(m.dashJustEnded);
      m.dashJustEnded = false;

      const accel = m.dashT > 0 ? baseAcc * 0.68 : baseAcc;
      const drag = m.dashT > 0 ? glideDrag * 0.72 : (rev ? brakeDrag : glideDrag);
      m.vz += iz * accel * dt;
      m.vz *= Math.exp(-drag * dt);

      // 3. Mode A pre-collision velocity envelope
      if (protoMode === 'momentum_a') {
        if (dashEndedNow && m.momentumState.pending) {
          launchMomentumSlingshot(m.momentumState, { dashExitSpeed: Math.hypot(m.vx, m.vz), dirX: 0, dirZ: iz, normalSpeed });
        }
        if (m.dashT <= 0 && m.momentumState.active) {
          const out = applyMomentumSlingshotVelocity(m.momentumState, {
            vx: m.vx, vz: m.vz, dt, ix: 0, iz, normalSpeed, meleeActive: false,
          });
          m.vx = out.vx; m.vz = out.vz;
          if (rev && !out.active && reverseCancelDelay === null) reverseCancelDelay = t - reverseAt;
        }
      }

      // 4. Integrate & resolve obstacle clamp (exact production order)
      const predZ = m.z + m.vz * dt;
      m.z = Math.min(predZ, obstacleZ);
      if (m.z > maxZ) maxZ = m.z;
      if (protoMode === 'momentum_a' && m.momentumState.active && Math.abs(m.z - predZ) > 0.08) {
        resetMomentumState(m.momentumState);
      }
    }
    return { z: m.z, maxZ, launchCount: m.momentumState.launchCount, activeAtEnd: m.momentumState.active, reverseCancelDelay };
  };

  for (const hz of [30, 60, 120]) {
    const base = runFullPath({ hz, protoMode: 'baseline', didJustEvade: true });
    const modeA = runFullPath({ hz, protoMode: 'momentum_a', didJustEvade: true });
    const delta = modeA.z - base.z;
    assert.equal(modeA.launchCount, 1, `${hz}Hz Mode A must launch exactly once`);
    assert.equal(modeA.activeAtEnd, false, `${hz}Hz Mode A must finish decaying by 1.25s`);
    assert.ok(delta > 0.45 && delta < 2.5, `${hz}Hz expected meaningful positive displacement delta, got ${delta.toFixed(3)}m`);

    // Non-Just-Evade dash must be 100% identical between baseline and Mode A
    const baseNoEv = runFullPath({ hz, protoMode: 'baseline', didJustEvade: false });
    const modeANoEv = runFullPath({ hz, protoMode: 'momentum_a', didJustEvade: false });
    assert.equal(modeANoEv.launchCount, 0);
    assert.equal(Math.abs(modeANoEv.z - baseNoEv.z), 0, `${hz}Hz non-evade dash must match baseline exactly`);
  }

  // Cross-framerate consistency (30/60/120 Hz)
  const d30 = runFullPath({ hz: 30, protoMode: 'momentum_a', didJustEvade: true }).z - runFullPath({ hz: 30, protoMode: 'baseline', didJustEvade: true }).z;
  const d60 = runFullPath({ hz: 60, protoMode: 'momentum_a', didJustEvade: true }).z - runFullPath({ hz: 60, protoMode: 'baseline', didJustEvade: true }).z;
  const d120 = runFullPath({ hz: 120, protoMode: 'momentum_a', didJustEvade: true }).z - runFullPath({ hz: 120, protoMode: 'baseline', didJustEvade: true }).z;
  assert.ok(Math.abs(d30 - d120) < 0.15, `30Hz delta (${d30.toFixed(3)}) vs 120Hz delta (${d120.toFixed(3)}) drift too large`);
  assert.ok(Math.abs(d60 - d120) < 0.06, `60Hz delta (${d60.toFixed(3)}) vs 120Hz delta (${d120.toFixed(3)}) drift too large`);

  // Reverse input cancels within <= 0.10s + 1 frame and brakes cleanly
  const rev60 = runFullPath({ hz: 60, protoMode: 'momentum_a', didJustEvade: true, reverseAt: 0.45 });
  assert.ok(rev60.reverseCancelDelay !== null && rev60.reverseCancelDelay <= 0.12, `Reverse cancel took ${rev60.reverseCancelDelay}s`);

  // Obstacle clamp never penetrates and halts momentum
  const obs60 = runFullPath({ hz: 60, protoMode: 'momentum_a', didJustEvade: true, obstacleZ: 10.0 });
  assert.ok(obs60.maxZ <= 10.0 + 1e-9, `Obstacle penetrated: maxZ=${obs60.maxZ}`);
  assert.equal(obs60.activeAtEnd, false);
});
