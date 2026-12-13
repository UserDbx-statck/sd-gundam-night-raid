import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  getBossRepulseSafeRadius,
  canWriteFormalLoot,
  computePhaseCarryover,
  evaluateTrueEvadeThreat,
  createMomentumState,
  armMomentumSlingshot,
  launchMomentumSlingshot,
  stepMomentumSlingshot,
} from '../src/proto-mechanics.js';

test('Formal loot isolation: formal=1, debug/lab/skip/mid-run-cheat=0', () => {
  const simulateRun = ({ isLabEmbed = false, isTrailerMode = false, startPhase = 1, midRunDebug = false }) => {
    let writes = 0;
    const mockStorage = { writeUnlock: () => { writes++; } };
    let isDebugRun = Boolean(isLabEmbed || isTrailerMode || startPhase >= 3);
    // Simulate room transition (must NOT clear isDebugRun!)
    if (midRunDebug) isDebugRun = true;
    // Cross to Room 4 (room transition preserves isDebugRun)
    if (canWriteFormalLoot({ isDebugRun, isLabEmbed, isTrailerMode })) {
      mockStorage.writeUnlock();
    }
    return writes;
  };

  assert.equal(simulateRun({}), 1, 'Pure formal run must write exactly once');
  assert.equal(simulateRun({ isLabEmbed: true }), 0, 'Tuning lab embed must write 0');
  assert.equal(simulateRun({ isTrailerMode: true }), 0, 'Trailer mode must write 0');
  assert.equal(simulateRun({ startPhase: 3 }), 0, 'Direct Boss skip must write 0');
  assert.equal(simulateRun({ midRunDebug: true }), 0, 'Mid-run btnOpenHangar/btnTestStagger must write 0');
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

  // Same-hit crosses 70% HP AND fills stagger (80 + 30 >= 100) -> full 38% carryover & consumeStagger=true
  const sameHit = computePhaseCarryover({ ...base, stagger: 80, pendingStagger: 30, staggeredT: 0 });
  assert.equal(sameHit.nextPhase, 2);
  assert.equal(sameHit.carryShred, 418);
  assert.equal(sameHit.newShield, 682);
  assert.equal(sameHit.consumeStagger, true);
});

test('Unified True-Threat Just-Evade filters receding, high-altitude, distant empty swings, and repeats', () => {
  const player = { alive: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, radius: 1.35 };

  // 1. Approaching projectile intersecting within 0.18s -> triggers ONCE
  const incoming = [{ team: 'enemy', x: 0, y: 1.1, z: 6.0, vx: 0, vy: 0, vz: -50, radius: 0.35 }];
  const r1 = evaluateTrueEvadeThreat({ player, projectiles: incoming });
  assert.equal(r1.threatened, true);
  const r1Repeat = evaluateTrueEvadeThreat({ player, projectiles: incoming });
  assert.equal(r1Repeat.threatened, false, 'Same projectile must not trigger twice');

  // 2. Receding projectile (moving away) -> false
  const receding = [{ team: 'enemy', x: 0, y: 1.1, z: 2.0, vx: 0, vy: 0, vz: 50, radius: 0.35 }];
  assert.equal(evaluateTrueEvadeThreat({ player, projectiles: receding }).threatened, false);

  // 3. High-altitude flyover -> false
  const highFly = [{ team: 'enemy', x: 0, y: 6.5, z: 4.0, vx: 0, vy: 0, vz: -50, radius: 0.35 }];
  assert.equal(evaluateTrueEvadeThreat({ player, projectiles: highFly }).threatened, false);

  // 4. Distant Boss empty special swing -> false
  const farBoss = [{ alive: true, team: 'enemy', isBoss: true, x: 0, y: 0, z: 32, bossAct: 'boss_repulse', bossActT: 0.2, bossActSeq: 1, staggeredT: 0 }];
  assert.equal(evaluateTrueEvadeThreat({ player, mechs: farBoss }).threatened, false);

  // 5. Boss repulse inside safe boundary -> true once, then false
  const nearBoss = [{ alive: true, team: 'enemy', isBoss: true, x: 0, y: 0, z: getBossRepulseSafeRadius(1.35) - 0.1, bossAct: 'boss_repulse', bossActT: 0.2, bossActSeq: 2, staggeredT: 0 }];
  assert.equal(evaluateTrueEvadeThreat({ player, mechs: nearBoss }).threatened, true);
  assert.equal(evaluateTrueEvadeThreat({ player, mechs: nearBoss }).threatened, false);
});

test('Mode A (借势追击): 30/60/120 Hz endpoint consistency, 0.10s reverse cancel, wall stop, no stacking', () => {
  const runReplay = (hz, reverseAt = null, hitWallAt = null) => {
    const dt = 1 / hz;
    const st = createMomentumState();
    armMomentumSlingshot(st);
    launchMomentumSlingshot(st, { dashExitSpeed: 30, dirX: 0, dirZ: 1, normalSpeed: 10 });
    // 55% of 30 = 16.5; normalSpeed = 10 => extra = 6.5 (never stacks)
    let z = 0;
    let cancelTime = null;
    for (let step = 0; step < hz * 1.0; step++) {
      const t = step * dt;
      const rev = reverseAt !== null && t >= reverseAt;
      const wall = hitWallAt !== null && t >= hitWallAt;
      const out = stepMomentumSlingshot(st, { dt, ix: 0, iz: rev ? -1 : 0, hitWall: wall });
      z += out.addVz * dt;
      if (rev && !out.active && cancelTime === null) cancelTime = t - reverseAt;
    }
    return { z, active: st.active, cancelTime };
  };

  const r30 = runReplay(30);
  const r60 = runReplay(60);
  const r120 = runReplay(120);
  assert.equal(r30.active, false);
  assert.equal(r60.active, false);
  assert.equal(r120.active, false);
  assert.ok(r60.z > 1.2 && r60.z < 2.2, `Expected smooth 0.70s carry displacement, got ${r60.z}`);
  assert.ok(Math.abs(r30.z - r120.z) < 0.16, `30Hz (${r30.z.toFixed(3)}) vs 120Hz (${r120.z.toFixed(3)}) drift too large`);
  assert.ok(Math.abs(r60.z - r120.z) < 0.06, `60Hz (${r60.z.toFixed(3)}) vs 120Hz (${r120.z.toFixed(3)}) drift too large`);

  // Reverse input cancels within <= 0.10s + 1 frame
  const rev60 = runReplay(60, 0.15);
  assert.ok(rev60.cancelTime !== null && rev60.cancelTime <= 0.12, `Reverse cancel took ${rev60.cancelTime}s`);

  // Wall stop cancels immediately
  const wall60 = runReplay(60, null, 0.10);
  assert.ok(wall60.z < r60.z * 0.5, 'Wall stop must immediately halt extra momentum');

  // Re-launching never stacks above 55% cap
  const stStack = createMomentumState();
  launchMomentumSlingshot(stStack, { dashExitSpeed: 30, dirX: 0, dirZ: 1, normalSpeed: 10 });
  const firstExtra = stStack.extraSpeed;
  launchMomentumSlingshot(stStack, { dashExitSpeed: 30, dirX: 0, dirZ: 1, normalSpeed: 10 });
  assert.equal(stStack.extraSpeed, firstExtra, 'Re-triggering must not stack speed');
});
