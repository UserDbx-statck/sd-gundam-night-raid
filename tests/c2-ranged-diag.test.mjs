import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveSplashDamageMeta,
  runRangedTelemetryScenario,
} from '../src/c2-ranged-diag.js';

test('C2 Ranged Telemetry: mutually exclusive outcomes across 5 scenarios (Before vs After reproducible bug fixes)', () => {
  const scenarios = [
    {
      name: '1_static',
      weaponKind: 'rifle',
      targetInit: { x: 0, y: 0.85, z: 0, vx: 0, vy: 0, vz: 0, radius: 1.65, shield: 1100, hp: 3800 },
    },
    {
      name: '2_lateral_strafe',
      weaponKind: 'rifle',
      targetInit: { x: -10, y: 0.85, z: 0, vx: 14, vy: 0, vz: 0, radius: 1.65, shield: 1100, hp: 3800 },
      stepTarget: (tg, _t, dt) => { tg.x += tg.vx * dt; },
    },
    {
      name: '3_ascending_airborne_phoenix',
      weaponKind: 'cannon',
      shooterPos: { x: 0, y: 0.85, z: 14 },
      targetInit: { x: 0, y: 10.5, z: 0, vx: 0, vy: 2.0, vz: 0, radius: 1.65, shield: 1100, hp: 3800, weakpointOpen: true },
      stepTarget: (tg, t, dt) => { tg.vy = Math.sin(t * 2) * 3.0; tg.y = Math.max(8.5, tg.y + tg.vy * dt); },
    },
    {
      name: '4_cover_occluded_splash',
      weaponKind: 'cannon',
      shooterPos: { x: 0, y: 0.85, z: 18 },
      targetInit: { x: 0, y: 0.85, z: 0, vx: 0, vy: 0, vz: 0, radius: 1.65, shield: 1100, hp: 3800 },
      obstacle: { x: 0, z: 3.5, r: 2.0, h: 4.5 },
    },
    {
      name: '5_high_speed_turn',
      weaponKind: 'rifle',
      targetInit: { x: 0, y: 0.85, z: 0, vx: 22, vy: 0, vz: 0, radius: 1.65, shield: 1100, hp: 3800 },
      stepTarget: (tg, t, dt) => {
        const ang = t * 3.2;
        tg.vx = Math.cos(ang) * 24;
        tg.vz = Math.sin(ang) * 24;
        tg.x += tg.vx * dt;
        tg.z += tg.vz * dt;
      },
    },
  ];

  const report = {};
  for (const sc of scenarios) {
    const before = runRangedTelemetryScenario({ ...sc, mode: 'legacy' });
    const after = runRangedTelemetryScenario({ ...sc, mode: 'fixed' });
    // Strict mutually exclusive accounting: fired === hit + hitGround + hitObstacle + expired + inFlight
    for (const r of [before, after]) {
      assert.equal(r.fired, r.hit + r.hitGround + r.hitObstacle + r.expired + r.inFlight, `${sc.name} outcome buckets not mutually exclusive`);
    }
    report[sc.name] = { before, after };
  }

  console.log('C2 Telemetry Report:', JSON.stringify(report));

  // Verify Bug #2 fix (airborne Phoenix pitch clamp 0.45 -> 0.78 + vertical lead):
  assert.ok(report['3_ascending_airborne_phoenix'].before.hit <= 4 && report['3_ascending_airborne_phoenix'].before.expired >= 6, 'Legacy pitch clamp 0.45 misses >=60% of shots on airborne Phoenix');
  assert.equal(report['3_ascending_airborne_phoenix'].after.hit, 10, 'Fixed pitch clamp + vertical lead hits all 10 shots on airborne Phoenix');
  assert.equal(report['3_ascending_airborne_phoenix'].after.airCrashTriggered, 1, 'Fixed cannon triggers Air-Crash on airborne weakpoint');

  // Verify Bug #1 fix (HE cannon obstacle splash preserves weaponKind='cannon' -> 2.35x shield shred instead of 0.45x):
  assert.ok(report['4_cover_occluded_splash'].after.splashHits > 0);
  assert.ok(
    report['4_cover_occluded_splash'].after.totalShieldDmg > report['4_cover_occluded_splash'].before.totalShieldDmg * 2.5,
    'Fixed HE splash must preserve cannon 2.35x shield shred instead of falling back to rifle 0.45x'
  );
  const meta = resolveSplashDamageMeta({ kind: 'he', dmg: 115, element: 'fire' });
  assert.equal(meta.weaponKind, 'cannon');
  assert.equal(meta.isHeavy, true);
});

test('C2 Official 3-class splash audit in combat-demo.js (terrain splash, destructible pylon, direct-hit adjacent splash)', async () => {
  const fs = await import('node:fs');
  const cd = fs.readFileSync(new URL('../src/combat-demo.js', import.meta.url), 'utf8');
  // 1) Terrain splash uses resolveSplashDamageMeta + 4.8m vertical bound
  assert.ok(cd.includes('const spMeta = resolveSplashDamageMeta(p);') && cd.includes('Math.abs((e.y + 1.0) - p.y) < 4.8'));
  // 2) Destructible pylon branch calls damagePylon with 1.5x HE bonus (no AoE mech splash)
  assert.ok(cd.includes("damagePylon(py, p.dmg * (p.kind === 'he' ? 1.5 : 1.0), p.owner)"));
  // 3) Direct-hit adjacent mech splash uses weaponKind:'cannon' AND consistent 4.8m vertical bound
  assert.ok(cd.includes('Math.hypot(e2.x - p.x, e2.z - p.z) < p.splashR && Math.abs((e2.y + 1.0) - p.y) < 4.8'));
});
