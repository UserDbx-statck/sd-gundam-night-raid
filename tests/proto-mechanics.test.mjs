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
  createRedlineState,
  resetRedlineState,
  armRedlineVentIntent,
  clearRedlineVentIntent,
  shouldPausePassiveBoostRegen,
  stepRedlineState,
  tryConsumeRedlineVent,
  shouldEnemyAIStep,
  createTrialSession,
  getTrialCurrentMode,
  recordTrialEvent,
  advanceTrialStep,
  classifyTrialExperience,
  chooseVoluntaryReplay,
  exitTrialSession,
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

test('Mode A edge cases: 90-deg turn peak <= entry speed (30/60/120Hz), reverse before/on/after dash-end, melee expiry', () => {
  const normalSpeed = 37 / 2.75;
  const latX = {};
  const peaks = {};

  // 1. 90° lateral redirect from (0, 21) with input (1, 0) for 1.0s at 30/60/120 Hz
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz;
    const st = createMomentumState();
    armMomentumSlingshot(st);
    const launched = launchMomentumSlingshot(st, { dashExitSpeed: 21, dirX: 1, dirZ: 0, dashDirX: 0, dashDirZ: 21, normalSpeed });
    assert.equal(launched, true);
    let vx = 0, vz = 21, x = 0, peak = 0;
    for (let s = 0; s < hz; s++) {
      vx = (vx + 37 * 1 * dt) * Math.exp(-2.75 * dt);
      vz = (vz + 0) * Math.exp(-2.75 * dt);
      const out = applyMomentumSlingshotVelocity(st, { vx, vz, dt, ix: 1, iz: 0, normalSpeed, meleeActive: false });
      vx = out.vx; vz = out.vz;
      const spd = Math.hypot(vx, vz);
      if (spd > peak) peak = spd;
      x += vx * dt;
    }
    peaks[hz] = peak;
    latX[hz] = x;
    assert.ok(peak <= 21.0 + 1e-6, `${hz}Hz 90° redirect overshot entry speed 21.0: peak=${peak.toFixed(3)}`);
  }
  assert.ok(Math.abs(latX[30] - latX[120]) < 0.35, `30Hz (${latX[30].toFixed(3)}) vs 120Hz (${latX[120].toFixed(3)}) lateral drift too large`);
  assert.ok(Math.abs(latX[60] - latX[120]) < 0.15, `60Hz (${latX[60].toFixed(3)}) vs 120Hz (${latX[120].toFixed(3)}) lateral drift too large`);

  // External knockback (34 m/s > speedCap 21) must NOT be shaved off!
  {
    const stKb = createMomentumState();
    launchMomentumSlingshot(stKb, { dashExitSpeed: 21, dirX: 1, dirZ: 0, dashDirX: 0, dashDirZ: 21, normalSpeed });
    const out = applyMomentumSlingshotVelocity(stKb, { vx: 34, vz: 0, dt: 1 / 60, ix: 1, iz: 0, normalSpeed });
    assert.ok(Math.hypot(out.vx, out.vz) >= 33.99, 'External knockback must be preserved');
  }

  // 2. Reverse input (0, -1) on dash-end frame immediately cancels pending (never 180° slingshot!)
  {
    const stOn = createMomentumState();
    armMomentumSlingshot(stOn);
    const launched = launchMomentumSlingshot(stOn, { dashExitSpeed: 21, dirX: 0, dirZ: -1, dashDirX: 0, dashDirZ: 21, normalSpeed });
    assert.equal(launched, false);
    assert.equal(stOn.pending, false);
    assert.equal(stOn.active, false);
    assert.equal(stOn.launchCount, 0);
  }
  // Reverse 1 frame BEFORE dash-end (input already -1 at dash-end) -> also cancels
  {
    const dt = 1 / 60;
    const m = { vx: 0, vz: 21, dashT: dt * 1.5, dashJustEnded: false, momentumState: createMomentumState() };
    armMomentumSlingshot(m.momentumState);
    stepDashTimer(m, dt); // 1 frame before end
    assert.equal(m.dashJustEnded, false);
    stepDashTimer(m, dt); // exact end frame while holding iz = -1
    assert.equal(m.dashJustEnded, true);
    const ok = launchMomentumSlingshot(m.momentumState, { dashExitSpeed: 21, dirX: 0, dirZ: -1, dashDirX: m.vx, dashDirZ: m.vz, normalSpeed });
    assert.equal(ok, false);
  }
  // Reverse 1 frame AFTER dash-end -> cancels within 0.10s
  {
    const dt = 1 / 60;
    const stAfter = createMomentumState();
    launchMomentumSlingshot(stAfter, { dashExitSpeed: 21, dirX: 0, dirZ: 1, dashDirX: 0, dashDirZ: 21, normalSpeed });
    applyMomentumSlingshotVelocity(stAfter, { vx: 0, vz: 21, dt, ix: 0, iz: 1, normalSpeed });
    let t = 0;
    while (stAfter.active && t < 0.25) {
      applyMomentumSlingshotVelocity(stAfter, { vx: 0, vz: 18, dt, ix: 0, iz: -1, normalSpeed });
      t += dt;
    }
    assert.equal(stAfter.active, false);
    assert.ok(t <= 0.12, `Post-launch reverse cancel took ${t.toFixed(3)}s`);
  }

  // 3. Continuous meleeActive for 1.0s expires momentum cleanly at 0.70s (never freezes!)
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz;
    const stM = createMomentumState();
    launchMomentumSlingshot(stM, { dashExitSpeed: 21, dirX: 0, dirZ: 1, dashDirX: 0, dashDirZ: 21, normalSpeed });
    for (let s = 0; s < hz; s++) {
      applyMomentumSlingshotVelocity(stM, { vx: 0, vz: 10, dt, ix: 0, iz: 1, normalSpeed, meleeActive: true });
    }
    assert.equal(stM.active, false, `${hz}Hz momentum must expire during 1.0s melee`);
    assert.equal(stM.extraSpeed, 0);
  }
});

test('Mode B (红线矢量): active <=20% entry, 2s overheat, empty-ammo guard, 0-boost brake, 40% re-arm, zero iframe/dmg', () => {
  // Non-lab URL ?proto=redline_b forced to baseline; redline_b never writes formal loot
  assert.equal(resolveInitialProtoMode({ search: '?proto=redline_b', isLabEmbed: false }), 'baseline');
  assert.equal(resolveInitialProtoMode({ search: '?lab=1&proto=redline_b', isLabEmbed: true }), 'redline_b');
  assert.equal(canWriteFormalLoot({ isDebugRun: false, isLabEmbed: false, isTrailerMode: false, protoMode: 'redline_b' }), false);

  // 1. Passive crossing (activeConsumption=false) does NOT enter
  const st = createRedlineState();
  assert.equal(stepRedlineState(st, { dt: 1 / 60, prevBoostRatio: 0.25, boostRatio: 0.18, activeConsumption: false }).event, null);
  assert.equal(st.active, false);

  // 2. Active crossing >20% -> <=20% enters Redline for 2.0s
  const ent = stepRedlineState(st, { dt: 1 / 60, prevBoostRatio: 0.22, boostRatio: 0.18, activeConsumption: true });
  assert.equal(ent.event, 'entered');
  assert.equal(st.active, true);

  // 3. Pre-held J across Redline MUST NOT auto-vent (preserves 3-way player choice!)
  const preHeld = tryConsumeRedlineVent(st, { kind: 'rifle_brake', hasAmmo: true, freshIntent: false });
  assert.equal(preHeld.vented, false);
  assert.equal(preHeld.reason, 'no_fresh_intent');
  assert.equal(st.active, true);

  // 4. Fresh J press arms 0.15s buffer; empty magazine clears buffer and MUST NOT consume vent!
  assert.equal(armRedlineVentIntent(st), true);
  const emptyC = tryConsumeRedlineVent(st, { kind: 'cannon_recoil', hasAmmo: false });
  assert.equal(emptyC.vented, false);
  assert.equal(emptyC.reason, 'empty_ammo');
  assert.equal(st.ventIntentT, 0);
  assert.equal(st.active, true);
  assert.equal(st.ventUsed, false);

  // 5. Slot swap & exact 0.15s expiry at 60/120 Hz (frame 8/17 valid, exact frame 9/18 zeroed with 1e-6 eps!)
  armRedlineVentIntent(st);
  clearRedlineVentIntent(st);
  assert.equal(st.ventIntentT, 0);
  for (const [hz, exactFrames] of [[60, 9], [120, 18]]) {
    const dt = 1 / hz;
    const sB = createRedlineState();
    stepRedlineState(sB, { dt, prevBoostRatio: 0.25, boostRatio: 0.18, activeConsumption: true });
    armRedlineVentIntent(sB);
    for (let f = 1; f < exactFrames; f++) {
      stepRedlineState(sB, { dt, prevBoostRatio: 0.18, boostRatio: 0.18 });
      assert.ok(sB.ventIntentT > 0, `${hz}Hz frame ${f} should still be valid`);
    }
    stepRedlineState(sB, { dt, prevBoostRatio: 0.18, boostRatio: 0.18 });
    assert.equal(sB.ventIntentT, 0, `${hz}Hz exact frame ${exactFrames} (0.15s) must be strictly 0`);
    assert.equal(tryConsumeRedlineVent(sB, { kind: 'rifle_brake', hasAmmo: true, freshIntent: false }).vented, false);
  }

  // 6. Neutral + Space brake works even at 0% boost, grants NO iframe & NO extra dmg, consumes single vent
  const brk = tryConsumeRedlineVent(st, { kind: 'brake_space', neutralDir: true });
  assert.equal(brk.vented, true);
  assert.equal(brk.grantIframe, false);
  assert.equal(brk.extraDmgMul, 1.0);
  assert.equal(st.active, false);

  // 7. Second vent attempt in same entry blocked (even with freshIntent=true)
  assert.equal(tryConsumeRedlineVent(st, { kind: 'rifle_brake', hasAmmo: true, freshIntent: true }).vented, false);

  // 8. Dipping <=20% again before recovering to >=40% is BLOCKED (no infinite re-entry!)
  assert.equal(stepRedlineState(st, { dt: 1 / 60, prevBoostRatio: 0.30, boostRatio: 0.15, activeConsumption: true }).event, null);
  assert.equal(st.active, false);

  // 9. Recovering >=40% re-arms; release+fresh press J vents ONCE, holding J does not loop
  stepRedlineState(st, { dt: 1 / 60, prevBoostRatio: 0.38, boostRatio: 0.42, activeConsumption: false });
  assert.equal(st.armed, true);
  assert.equal(stepRedlineState(st, { dt: 1 / 60, prevBoostRatio: 0.22, boostRatio: 0.19, activeConsumption: true }).event, 'entered');
  assert.equal(armRedlineVentIntent(st), true);
  assert.equal(tryConsumeRedlineVent(st, { kind: 'rifle_brake', hasAmmo: true }).vented, true);
  assert.equal(tryConsumeRedlineVent(st, { kind: 'rifle_brake', hasAmmo: true, freshIntent: true }).vented, false);

  // 10. Exact 2.0s overheat frames at 30/60/120 Hz (60 / 120 / 240) + passive boost regen paused during Redline!
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz;
    const s = createRedlineState();
    let boost = 31;
    // Dash drop 31% -> 17%
    const prevR = boost / 100;
    boost = 17;
    const rEnter = stepRedlineState(s, { dt, prevBoostRatio: prevR, boostRatio: boost / 100, activeConsumption: true });
    assert.equal(rEnter.event, 'entered');
    assert.equal(shouldPausePassiveBoostRegen(s, 'redline_b'), true);

    let overheatFrame = -1;
    for (let f = 1; f <= hz * 3; f++) {
      if (!shouldPausePassiveBoostRegen(s, 'redline_b')) boost = Math.min(100, boost + 34 * dt);
      const r = stepRedlineState(s, { dt, prevBoostRatio: boost / 100, boostRatio: boost / 100, activeConsumption: false });
      if (r.event === 'overheat') { overheatFrame = f; break; }
    }
    assert.equal(overheatFrame, hz * 2, `${hz}Hz must overheat on exact frame ${hz * 2}, got ${overheatFrame}`);
    assert.equal(boost, 17, `${hz}Hz passive regen must stay paused during Redline (boost=${boost})`);
    assert.equal(shouldPausePassiveBoostRegen(s, 'redline_b'), false, 'Passive regen must resume after overheat');
  }

  resetRedlineState(st);
  assert.equal(st.armed, true);
});

test('Mode B integration hygiene: no early return on Space brake (clears Space+J), tuning-lab v=p0_fix6 & proto_mode_ack sync', () => {
  const cd = fs.readFileSync(new URL('../src/combat-demo.js', import.meta.url), 'utf8');
  const labHtml = fs.readFileSync(new URL('../tuning-lab.html', import.meta.url), 'utf8');

  // Verify brake_space uses didRedlineBrake flag (NO early return skipping parryFresh/attackFresh cleanup!)
  const brkIdx = cd.indexOf("kind: 'brake_space'");
  assert.ok(brkIdx !== -1);
  const brkSlice = cd.slice(brkIdx, brkIdx + 650);
  assert.ok(brkSlice.includes('didRedlineBrake = true'), 'brake_space must set didRedlineBrake flag');
  assert.ok(!brkSlice.includes('return;'), 'brake_space must NOT early-return out of stepPlayer');
  assert.ok(cd.includes('input.parryFresh = false;') && cd.includes('input.attackFresh = false;'));

  // Verify tuning-lab.html updated both iframe URLs and listens for proto_mode_ack
  assert.ok(!labHtml.includes('p0_fix1'), 'tuning-lab.html must not contain stale p0_fix1');
  assert.equal((labHtml.match(/combat-demo\.html\?lab=1&v=p0_fix9/g) || []).length, 2, 'Both iframe URLs must be v=p0_fix9');
  assert.ok(labHtml.includes("proto_mode_ack") && cd.includes("type: 'proto_mode_ack'"), 'Parent/iframe proto_mode_ack handshake must be wired');
});

test('Blind Trial Controller: labFreezeDummy 2nd Boss move, cross-mode/skip/replay isolation, blind reveal & exit restore', () => {
  // 1. Seeded 3-way rotation covers all 3 starting positions deterministically
  const starts = [0, 1, 2].map((seed) => getTrialCurrentMode(createTrialSession({ seed })));
  assert.deepEqual(new Set(starts), new Set(['baseline', 'momentum_a', 'redline_b']));

  // 2. labFreezeDummy single source of truth from BOTH initial states (true & false) -> autonomous 2nd Boss move after opening!
  for (const initFreeze of [true, false]) {
    let labFreezeDummy = initFreeze;
    const sess = createTrialSession({ seed: 0, sessionId: 's_freeze', savedLabState: { protoMode: 'baseline', freezeDummy: initFreeze, bossPilotMode: false, bossType: 'phoenix', phase: 1 } });
    // Enter blind trial -> unfreezes labFreezeDummy
    labFreezeDummy = false;
    const boss = { alive: true, team: 'enemy', isBoss: true, bossAct: 'phoenix_fan', labForceAct: false };
    assert.equal(shouldEnemyAIStep(labFreezeDummy, boss), true);
    // Opening phoenix_fan completes -> bossAct becomes null; Boss MUST still step AI for autonomous 2nd move!
    boss.bossAct = null;
    assert.equal(shouldEnemyAIStep(labFreezeDummy, boss), true, `initFreeze=${initFreeze}: Boss must execute autonomous 2nd move after opening`);
    // Exit blind trial -> restores exact prior labFreezeDummy
    const restored = exitTrialSession(sess);
    labFreezeDummy = restored.freezeDummy;
    assert.equal(labFreezeDummy, initFreeze, `Exit must restore labFreezeDummy=${initFreeze}`);
  }

  // 3. Cross-mode, wrong-roundId, skip, overheat-only, frozen snapshot & replay isolation
  const sess = createTrialSession({ seed: 0, sessionId: 's_iso' }); // order: baseline -> momentum_a -> redline_b
  assert.equal(sess.stage, 'practice');
  assert.equal(getTrialCurrentMode(sess), 'baseline');

  // Injecting momentum_a event during baseline practice MUST be rejected!
  assert.equal(recordTrialEvent(sess, { sessionId: 's_iso', roundId: sess.roundId, stage: 'practice', mode: 'momentum_a', event: 'a_launch' }), false);
  assert.equal(sess.records.momentum_a.practice.aLaunches, 0);

  // Skip baseline with ZERO actions -> must classify as 'skipped' ("未游玩"), NOT 'experienced'!
  advanceTrialStep(sess); // baseline freefight
  advanceTrialStep(sess); // momentum_a practice
  assert.equal(getTrialCurrentMode(sess), 'momentum_a');
  assert.equal(classifyTrialExperience('baseline', sess.records.baseline.freefight, sess.records.baseline.practice), 'skipped');

  // Mode A: 1 practice action + 1 freefight a_launch; stale roundId rejected
  assert.equal(recordTrialEvent(sess, { sessionId: 's_iso', roundId: sess.roundId, stage: 'practice', mode: 'momentum_a', event: 'action' }), true);
  const staleRoundId = sess.roundId;
  advanceTrialStep(sess); // momentum_a freefight
  assert.equal(recordTrialEvent(sess, { sessionId: 's_iso', roundId: staleRoundId, stage: 'practice', mode: 'momentum_a', event: 'a_launch' }), false);
  assert.equal(recordTrialEvent(sess, { sessionId: 's_iso', roundId: sess.roundId, stage: 'freefight', mode: 'momentum_a', event: 'a_launch' }), true);
  assert.equal(sess.records.momentum_a.freefight.aLaunches, 1);

  // Mode B: enter Redline + overheat with 0 active vents -> 'entered_overheat_only' ("已入线，未主动泄压")
  advanceTrialStep(sess); // redline_b practice
  advanceTrialStep(sess); // redline_b freefight
  assert.equal(recordTrialEvent(sess, { sessionId: 's_iso', roundId: sess.roundId, stage: 'freefight', mode: 'redline_b', event: 'b_enter' }), true);
  assert.equal(recordTrialEvent(sess, { sessionId: 's_iso', roundId: sess.roundId, stage: 'freefight', mode: 'redline_b', event: 'b_overheat' }), true);

  // Advance to summary -> snapshot frozen, NOT revealed until choice!
  advanceTrialStep(sess);
  assert.equal(sess.stage, 'summary');
  assert.equal(sess.revealed, false);
  assert.equal(sess.summarySnapshot.baseline.status, 'skipped');
  assert.equal(sess.summarySnapshot.momentum_a.status, 'experienced');
  assert.equal(sess.summarySnapshot.redline_b.status, 'entered_overheat_only');

  // Choose voluntary replay for momentum_a -> locks firstChoice, reveals, replay event does NOT mutate summarySnapshot!
  assert.equal(chooseVoluntaryReplay(sess, 'momentum_a'), true);
  assert.equal(sess.firstChoice, 'momentum_a');
  assert.equal(sess.revealed, true);
  assert.equal(recordTrialEvent(sess, { sessionId: 's_iso', roundId: sess.roundId, stage: 'replay', mode: 'momentum_a', event: 'a_launch' }), true);
  assert.equal(sess.summarySnapshot.momentum_a.freefight.aLaunches, 1, 'Frozen first-pass snapshot must stay 1');
  assert.equal(sess.records.momentum_a.freefight.aLaunches, 1, 'First-pass record must stay 1');
  assert.equal(sess.replayRecords.momentum_a.aLaunches, 1, 'Replay event must be isolated in replayRecords');

  // Subsequent replay choice preserves firstChoice
  assert.equal(chooseVoluntaryReplay(sess, 'redline_b'), true);
  assert.equal(sess.firstChoice, 'momentum_a');

  // 4. Verify combat-demo.js uses labFreezeDummy (not settings.freezeEnemies), blocks toggle_freeze/set_proto_mode during trial, and preserves Boss stagger
  const cd = fs.readFileSync(new URL('../src/combat-demo.js', import.meta.url), 'utf8');
  const idx = cd.indexOf("msg.type === 'start_blind_trial_round'");
  assert.ok(idx !== -1);
  const slice = cd.slice(idx, idx + 400);
  assert.ok(slice.includes('markDebugRun()'), 'Blind trial round must taint debug run (0 formal loot)');
  assert.ok(slice.includes('labFreezeDummy = false'), 'Blind trial must unfreeze labFreezeDummy');
  assert.ok(!slice.includes('settings.freezeEnemies'), 'Must not write unused settings.freezeEnemies');
  assert.ok(cd.includes("emitTrialEvent('opening_interrupted')"), 'Opening must record opening_interrupted without wiping stagger');
  assert.equal(canWriteFormalLoot({ isDebugRun: true, isLabEmbed: true, isTrailerMode: false, protoMode: 'baseline' }), false);
});
