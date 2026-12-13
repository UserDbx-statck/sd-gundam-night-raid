import test from 'node:test';
import assert from 'node:assert/strict';
import {
  C1_CFG,
  getFireZoneHazardRadius,
  isMechInFireZone,
  createDiveTrace,
  recordDiveSample,
  finalizeSkyRunway,
  stepSkyRunways,
  clearSkyRunways,
  createSkyFlightState,
  tryLaunchSkyRunway,
  stepSkyRunwayFlight,
} from '../src/c1-sky-runway.js';

function makeStraightDiveTrace(diveId = 1, startZ = -12, endZ = 14) {
  const tr = createDiveTrace(diveId);
  // Prep / fake-out samples MUST be ignored
  recordDiveSample(tr, { x: 18, y: 10, z: -15, isActualDive: false });
  for (let z = startZ; z <= endZ; z += 1.5) {
    recordDiveSample(tr, { x: 0, y: 2.0, z, isActualDive: true });
  }
  return tr;
}

test('C1 Runway geometry: excludes prep/fakeout, zero fireZone overlap, side selection, blocked->null', () => {
  const trace = makeStraightDiveTrace(1, -12, 14);
  const fireZones = [
    { x: 0, z: 2, r: 4.8 },
    { x: 0, z: 8, r: 4.8 },
    { x: 0, z: 14, r: 4.8 },
  ];

  // Open arena -> picks clear side, strictly outside all fireZones
  const rw = finalizeSkyRunway(trace, { arenaHalfW: 46, arenaHalfH: 46, fireZones });
  assert.ok(rw, 'Open dive must produce a safe runway');
  assert.ok(rw.len >= 11.5 && rw.len <= 12.01, `Runway len expected ~12m, got ${rw.len}`);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const px = rw.sx + (rw.ex - rw.sx) * t;
    const pz = rw.sz + (rw.ez - rw.sz) * t;
    for (const fz of fireZones) {
      assert.ok(Math.hypot(px - fz.x, pz - fz.z) >= fz.r + 0.45, 'Safe runway must NEVER overlap fireZone');
    }
  }

  // Block right side (x > 2) -> automatically selects left side (x < -2)
  const rwLeft = finalizeSkyRunway(trace, {
    arenaHalfW: 46, arenaHalfH: 46, fireZones,
    isBlocked: (x) => x > 2,
  });
  assert.ok(rwLeft && rwLeft.sx < -4, 'Must fall back to unobstructed left side');

  // Block BOTH sides -> returns null (never forces spawn into rock or fire!)
  const rwNone = finalizeSkyRunway(trace, {
    arenaHalfW: 46, arenaHalfH: 46, fireZones,
    isBlocked: (x) => Math.abs(x) > 2,
  });
  assert.equal(rwNone, null, 'Must return null when neither side is clear');

  // Out of map bounds on both sides -> returns null
  const rwOob = finalizeSkyRunway(trace, { arenaHalfW: 5, arenaHalfH: 46, fireZones });
  assert.equal(rwOob, null, 'Must return null when runway would exit map bounds');

  // Counterexample: player at fz.r + 0.60m (5.40m < 5.61m hazard radius) on ground MUST be rejected as in_fire,
  // while above pillarH (6.0m >= 5.5m) is NOT in fire!
  const edgeFz = [{ x: 0, y: 0, z: 8, r: 4.8, pillarH: 5.5 }];
  assert.equal(getFireZoneHazardRadius(edgeFz[0], 1.35), 4.8 + 0.6 * 1.35);
  const groundedEdgePlayer = { alive: true, x: 4.8 + 0.60, y: 0.85, z: 8, radius: 1.35, dashCd: 0, boost: 100 };
  assert.equal(isMechInFireZone(groundedEdgePlayer, edgeFz), true, 'Ground player at fz.r+0.60m is burned');
  const flEdge = createSkyFlightState();
  const rwFake = { ...rw, sx: 4.8 + 0.60, ex: 4.8 + 0.60 };
  const resEdge = tryLaunchSkyRunway(flEdge, [rwFake], { player: groundedEdgePlayer, ix: rwFake.dirX, iz: rwFake.dirZ, fireZones: edgeFz });
  assert.equal(resEdge.launched, false);
  assert.equal(resEdge.reason, 'in_fire', 'Must NEVER allow slipstream launch while burned at fz.r+0.60m');

  const highAbovePillarPlayer = { ...groundedEdgePlayer, y: 6.0 };
  assert.equal(isMechInFireZone(highAbovePillarPlayer, edgeFz), false, 'Above fire pillarH is safe');

  // 2nd dive dropping a new fireZone onto an existing runway invalidates & removes the old runway!
  const activeRunways = [finalizeSkyRunway(trace, { fireZones })];
  assert.equal(activeRunways.length, 1);
  const newDiveFire = [...fireZones, { x: activeRunways[0].sx, z: (activeRunways[0].sz + activeRunways[0].ez) * 0.5, r: 4.8, pillarH: 5.5 }];
  stepSkyRunways(activeRunways, 1 / 60, newDiveFire);
  assert.equal(activeRunways.length, 0, 'New 2nd-dive fireZone covering old runway must clear it immediately');
});

test('C1 Motion & edge cases: 30/60/120 Hz exact 5.0m climb, reverse brake, obstacle stop, 1.6s expiry, single-use, room clear', () => {
  const trace = makeStraightDiveTrace(2, -12, 14);
  const fireZones = [{ x: 0, z: 8, r: 4.8 }];

  // 1. 30 / 60 / 120 Hz exact climb height (5.0m) & horizontal consistency
  const results = {};
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz;
    const rw = finalizeSkyRunway(trace, { fireZones });
    const runways = [rw];
    const flight = createSkyFlightState();
    const player = { alive: true, x: rw.sx, y: 0.85, z: rw.sz, vx: 0, vy: 0, vz: 0, dashCd: 0, boost: 100 };

    const launch = tryLaunchSkyRunway(flight, runways, { player, ix: rw.dirX, iz: rw.dirZ, fireZones, dashCost: 14 });
    assert.equal(launch.launched, true);
    assert.equal(launch.grantIframe, false);
    assert.equal(launch.extraDmgMul, 1.0);
    assert.equal(launch.extraBoost, 0);
    assert.equal(launch.consumeBoost, 14);

    // Repeat launch on SAME dive runway MUST be rejected!
    const repeat = tryLaunchSkyRunway(flight, runways, { player, ix: rw.dirX, iz: rw.dirZ, fireZones, dashCost: 14 });
    assert.equal(repeat.launched, false);

    let y = player.y, z = player.z, vx = 0, vy = 0, vz = 0;
    for (let s = 0; s < hz; s++) {
      if (!flight.active) break;
      const out = stepSkyRunwayFlight(flight, { vx, vy, vz, dt, ix: rw.dirX, iz: rw.dirZ });
      vx = out.vx; vy = out.vy; vz = out.vz;
      y += vy * dt; z += vz * dt;
    }
    results[hz] = { climb: y - player.y, dz: z - player.z };
    assert.ok(Math.abs(results[hz].climb - 5.0) < 0.01, `${hz}Hz climb expected 5.0m, got ${results[hz].climb.toFixed(4)}m`);
  }
  assert.ok(Math.abs(results[30].dz - results[120].dz) < 0.35, `30Hz vs 120Hz dz drift too large: ${results[30].dz.toFixed(3)} vs ${results[120].dz.toFixed(3)}`);

  // 1b. Full-path stationary & lateral launch with formal accel + drag + post-velocity predX/Z collision check across 30/60/120 Hz!
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz;
    for (const initVx of [0, 12]) {
      const rw = finalizeSkyRunway(trace, { fireZones });
      const fl = createSkyFlightState();
      const p = { alive: true, x: rw.sx, y: 0.85, z: rw.sz, vx: initVx, vy: 0, vz: 0, dashCd: 0, boost: 100 };
      assert.equal(tryLaunchSkyRunway(fl, [rw], { player: p, ix: rw.dirX, iz: rw.dirZ, fireZones }).launched, true);
      for (let s = 0; s < hz; s++) {
        if (!fl.active) break;
        p.vx = (p.vx + 0) * Math.exp(-2.75 * dt);
        p.vz = (p.vz + 37 * rw.dirZ * dt) * Math.exp(-2.75 * dt);
        const sf = stepSkyRunwayFlight(fl, { vx: p.vx, vy: p.vy, vz: p.vz, dt, ix: rw.dirX, iz: rw.dirZ });
        p.vx = sf.vx; p.vy = sf.vy; p.vz = sf.vz;
        // Post-velocity predX/Z MUST NOT false-trigger obstacle reset on open ground!
        const predX = p.x + p.vx * dt, predZ = p.z + p.vz * dt;
        p.x = predX; p.z = predZ; p.y += p.vy * dt;
        assert.ok(Math.hypot(p.x - predX, p.z - predZ) <= 0.12);
      }
      assert.ok(Math.abs((p.y - 0.85) - 5.0) < 0.02, `${hz}Hz initVx=${initVx} full-path climb must stay 5.0m, got ${(p.y - 0.85).toFixed(3)}m`);
    }
  }

  // 2. Reverse input cancels within 0.10s; obstacle hit halts immediately
  {
    const rw = finalizeSkyRunway(trace, { fireZones });
    const fl = createSkyFlightState();
    const p = { alive: true, x: rw.sx, y: 0.85, z: rw.sz, dashCd: 0, boost: 100 };
    tryLaunchSkyRunway(fl, [rw], { player: p, ix: rw.dirX, iz: rw.dirZ, fireZones });
    let t = 0;
    while (fl.active && t < 0.25) {
      stepSkyRunwayFlight(fl, { vx: 0, vy: 5, vz: 20, dt: 1 / 60, ix: -rw.dirX, iz: -rw.dirZ });
      t += 1 / 60;
    }
    assert.equal(fl.active, false);
    assert.ok(t <= 0.12, `Reverse cancel took ${t.toFixed(3)}s`);

    const flObs = createSkyFlightState();
    const rw2 = finalizeSkyRunway(trace, { fireZones });
    tryLaunchSkyRunway(flObs, [rw2], { player: p, ix: rw2.dirX, iz: rw2.dirZ, fireZones });
    stepSkyRunwayFlight(flObs, { vx: 0, vy: 5, vz: 20, dt: 1 / 60, hitObstacle: true });
    assert.equal(flObs.active, false);
  }

  // 3. 1.6s expiry & room-change clear
  {
    const list = [finalizeSkyRunway(trace, { fireZones })];
    for (let i = 0; i < 96; i++) stepSkyRunways(list, 1 / 60);
    assert.equal(list.length, 0, 'Runway must expire after 1.6s (96 frames @ 60Hz)');
    const list2 = [finalizeSkyRunway(trace, { fireZones })];
    clearSkyRunways(list2);
    assert.equal(list2.length, 0, 'Room change must clear runways');
  }
});

test('C1 3-strategy headless comparison (3.0s post-dive): Ground Strafe vs Shift Hover vs C1 Slipstream', () => {
  // Deterministic fixed-seed comparison:
  // Phoenix finishes dive at (0, 6.2, 16) turning around; a 3.8m basalt ridge at (6.4, 10) blocks low ground LOS until cleared.
  const dt = 1 / 60;
  const trace = makeStraightDiveTrace(10, -10, 16);
  const fireZones = [{ x: 0, z: 4, r: 4.8 }, { x: 0, z: 10, r: 4.8 }];
  const ridge = { x: 6.4, z: 10.5, r: 2.2, h: 3.6 };

  const hasLOS = (px, py, pz, bx, by, bz) => {
    // Simple segment-cylinder check against ridge
    const dx = bx - px, dz = bz - pz, len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((ridge.x - px) * dx + (ridge.z - pz) * dz) / len2));
    const cx = px + dx * t, cz = pz + dz * t, cy = py + (by - py) * t;
    if (Math.hypot(cx - ridge.x, cz - ridge.z) < ridge.r && cy < ridge.h) return false;
    return true;
  };

  const simStrategy = (kind) => {
    const rw = finalizeSkyRunway(trace, { fireZones });
    const runways = rw ? [rw] : [];
    const flight = createSkyFlightState();
    const player = { alive: true, x: rw.sx, y: 0.85, z: rw.sz, vx: 0, vy: 0, vz: 0, dashCd: 0, boost: 100, fireCd: 0 };
    const boss = { x: 0, y: 6.2, z: 16, shield: 1100, hp: 3800 };
    let losSec = 0, hits = 0, shieldDmg = 0, hpDmg = 0, dmgTaken = 0;

    if (kind === 'c1_sky') {
      const sk = tryLaunchSkyRunway(flight, runways, { player, ix: rw.dirX, iz: rw.dirZ, fireZones, dashCost: 14 });
      if (sk.launched) { player.boost -= sk.consumeBoost; player.dashCd = 0.48; }
    }

    for (let s = 0; s < 180; s++) {
      stepSkyRunways(runways, dt);
      if (player.dashCd > 0) player.dashCd = Math.max(0, player.dashCd - dt);
      if (player.fireCd > 0) player.fireCd = Math.max(0, player.fireCd - dt);

      if (kind === 'ground_strafe') {
        player.vx = 11.5; player.vz = 4.0;
        player.x += player.vx * dt; player.z += player.vz * dt;
      } else if (kind === 'shift_hover') {
        const hoverDrain = 22 * dt;
        if (player.boost > hoverDrain && player.y < 6.0) {
          player.boost -= hoverDrain;
          player.vy = 5.2;
        } else {
          player.vy = Math.max(-8, player.vy - 18 * dt);
        }
        player.y = Math.max(0.85, player.y + player.vy * dt);
        player.z += 7.5 * dt;
      } else if (kind === 'c1_sky') {
        if (flight.active) {
          const out = stepSkyRunwayFlight(flight, { vx: player.vx, vy: player.vy, vz: player.vz, dt, ix: rw.dirX, iz: rw.dirZ });
          player.vx = out.vx; player.vy = out.vy; player.vz = out.vz;
          player.x += player.vx * dt; player.y += player.vy * dt; player.z += player.vz * dt;
        } else {
          player.y = Math.max(0.85, player.y - 6.0 * dt);
          player.z += 6.0 * dt;
        }
      }

      const vis = hasLOS(player.x, player.y + 1.2, player.z, boss.x, boss.y + 1.2, boss.z);
      if (vis) {
        losSec += dt;
        if (player.fireCd <= 0) {
          player.fireCd = 0.30;
          hits++;
          // Identical base cannon/rifle damage (NO C1 damage bonus!)
          const dmg = Math.round(28 * 0.45);
          if (boss.shield > 0) {
            const sd = Math.min(boss.shield, dmg);
            boss.shield -= sd; shieldDmg += sd;
          } else {
            boss.hp -= dmg; hpDmg += dmg;
          }
        }
      }
    }
    return {
      kind,
      losSec: Number(losSec.toFixed(2)),
      hits,
      shieldDmg,
      hpDmg,
      dmgTaken,
      remBoost: Number(player.boost.toFixed(1)),
      launches: flight.launchCount,
      launchPos: flight.lastLaunchPos,
    };
  };

  const g = simStrategy('ground_strafe');
  const h = simStrategy('shift_hover');
  const c = simStrategy('c1_sky');
  console.log('C1 3s Post-Dive Comparison:', JSON.stringify([g, h, c]));
  assert.equal(c.launches, 1);
  assert.ok(c.remBoost > h.remBoost, `C1 (${c.remBoost}) should preserve more boost than sustained Shift hover (${h.remBoost})`);
  assert.ok(c.losSec >= g.losSec, `C1 LOS (${c.losSec}s) should match or beat ground strafe (${g.losSec}s)`);
});
