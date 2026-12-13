// ─── C2 RANGED HIT, SPLASH & OCCLUSION DIAGNOSTICS + PRODUCTION HELPERS ──────
// Pure deterministic module shared between src/combat-demo.js and tests/c2-ranged-diag.test.mjs.
// Fixes ONLY reproducible hit/splash/pitch-clamp/occlusion bugs — ZERO global damage buffs!

export function computeRangedAim({
  shooterX, shooterY, shooterZ,
  targetX, targetY, targetZ,
  targetVx = 0, targetVy = 0, targetVz = 0,
  projSpeed = 51,
  maxLeadT = 0.32,
  pitchMin = -0.68,
  pitchMax = 0.78,
  leadVertical = true,
  spreadYaw = 0,
}) {
  const dx = targetX - shooterX;
  const dz = targetZ - shooterZ;
  const distH = Math.hypot(dx, dz) || 1;
  const leadT = Math.min(maxLeadT, distH / Math.max(20, projSpeed));
  const lx = targetX + targetVx * leadT - shooterX;
  const lz = targetZ + targetVz * leadT - shooterZ;
  const leadDistH = Math.hypot(lx, lz) || 1;
  const predTargetY = targetY + (leadVertical ? targetVy * leadT * 0.65 : 0);
  const dy = predTargetY - shooterY;
  const yaw = Math.atan2(lx, lz) + spreadYaw;
  const pitch = Math.max(pitchMin, Math.min(pitchMax, Math.atan2(dy, leadDistH)));
  return { yaw, pitch, leadT };
}

/**
 * Resolve splash damage metadata for terrain/ground detonation of HE cannon shells & phoenix feathers.
 * Fixes Bug #1: HE cannon terrain splash MUST retain `weaponKind: 'cannon'` and `isHeavy: true`
 * so shield shred (2.35x) & Phoenix Air-Crash triggers work consistently with direct hits!
 */
export function resolveSplashDamageMeta(proj) {
  if (proj.kind === 'he') {
    return {
      dmg: Math.round(proj.dmg * 0.7),
      staggerDmg: 28,
      weaponKind: 'cannon',
      isHeavy: true,
      element: proj.element || 'none',
    };
  }
  return {
    dmg: Math.round(proj.dmg * 0.7),
    staggerDmg: 28,
    weaponKind: proj.weaponKind || 'rifle',
    isHeavy: false,
    element: proj.element || 'none',
  };
}

/**
 * Segment-vs-cylinder/sphere hit check (prevents high-speed tunneling at 30 Hz!).
 */
export function segmentHitsTarget(p0, p1, target, horizPad = 0.75, vertHalfH = 2.6) {
  const tx = target.x, ty = (target.y ?? 0) + 1.05, tz = target.z;
  const hitR = (target.radius ?? 1.35) + horizPad;
  const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((tx - p0.x) * dx + (tz - p0.z) * dz) / len2)) : 1;
  const cx = p0.x + dx * t;
  const cy = p0.y + dy * t;
  const cz = p0.z + dz * t;
  return Math.hypot(tx - cx, tz - cz) <= hitR && Math.abs(ty - cy) < vertHalfH;
}

/**
 * Run fixed-seed headless ranged telemetry across a scenario.
 * Returns mutually exclusive outcome counts: fired === hit + hitGround + hitObstacle + expired + inFlight
 * plus separate splashHits, totalShieldDmg, and airCrashTriggered.
 */
export function runRangedTelemetryScenario({
  mode = 'fixed', // 'legacy' | 'fixed'
  weaponKind = 'cannon', // 'rifle' | 'cannon'
  shots = 10,
  shotInterval = 0.30,
  simDuration = 4.0,
  dt = 1 / 60,
  shooterPos = { x: 0, y: 0.85, z: 18 },
  targetInit = { x: 0, y: 0.85, z: 0, vx: 0, vy: 0, vz: 0, radius: 1.65, shield: 1100, hp: 3800, weakpointOpen: false },
  stepTarget = null,
  obstacle = null, // { x, z, r, h }
}) {
  const spd = weaponKind === 'cannon' ? 39 : 51;
  const baseDmg = weaponKind === 'cannon' ? 115 : 28;
  const splashR = weaponKind === 'cannon' ? 7.4 : 0;
  const target = { ...targetInit };
  const projectiles = [];

  let fired = 0, hit = 0, hitGround = 0, hitObstacle = 0, expired = 0;
  let splashHits = 0, totalShieldDmg = 0, totalHpDmg = 0, airCrashTriggered = 0;
  let nextShotT = 0;

  const applyDmg = (dmg, wKind, isHeavy) => {
    const sMul = wKind === 'cannon' ? 2.35 : 0.45;
    const hMul = wKind === 'cannon' ? 0.85 : 1.38;
    if (target.weakpointOpen && (wKind === 'cannon' || isHeavy)) {
      airCrashTriggered++;
      target.weakpointOpen = false;
      target.shield = 0;
      return;
    }
    if (target.shield > 0) {
      const sd = Math.min(target.shield, Math.round(dmg * sMul));
      target.shield -= sd;
      totalShieldDmg += sd;
    } else {
      const hd = Math.round(dmg * hMul);
      target.hp = Math.max(0, target.hp - hd);
      totalHpDmg += hd;
    }
  };

  const steps = Math.round(simDuration / dt);
  for (let s = 0; s < steps; s++) {
    const t = s * dt;
    if (stepTarget) stepTarget(target, t, dt);

    if (fired < shots && t + 1e-9 >= nextShotT) {
      nextShotT += shotInterval;
      fired++;
      const aim = computeRangedAim({
        shooterX: shooterPos.x, shooterY: shooterPos.y + 1.2, shooterZ: shooterPos.z,
        targetX: target.x, targetY: target.y + 1.0, targetZ: target.z,
        targetVx: target.vx, targetVy: target.vy, targetVz: target.vz,
        projSpeed: spd,
        maxLeadT: weaponKind === 'cannon' ? 0.36 : 0.32,
        pitchMin: mode === 'legacy' ? -0.45 : -0.68,
        pitchMax: mode === 'legacy' ? 0.45 : 0.78,
        leadVertical: mode !== 'legacy',
      });
      const fx = Math.sin(aim.yaw) * Math.cos(aim.pitch);
      const fy = Math.sin(aim.pitch);
      const fz = Math.cos(aim.yaw) * Math.cos(aim.pitch);
      projectiles.push({
        kind: weaponKind === 'cannon' ? 'he' : 'tracer',
        x: shooterPos.x, y: shooterPos.y + 1.2, z: shooterPos.z,
        vx: fx * spd, vy: fy * spd, vz: fz * spd,
        dmg: baseDmg, splashR, life: 1.95,
      });
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      const p0 = { x: p.x, y: p.y, z: p.z };
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
      if (p.life <= 0) {
        expired++;
        projectiles.splice(i, 1);
        continue;
      }

      // Check obstacle first, then ground
      if (obstacle && Math.hypot(p.x - obstacle.x, p.z - obstacle.z) <= obstacle.r && p.y <= obstacle.h) {
        hitObstacle++;
        if (p.kind === 'he' && Math.hypot(target.x - p.x, target.z - p.z) < p.splashR && Math.abs((target.y + 1.0) - p.y) < 4.5) {
          splashHits++;
          if (mode === 'legacy') applyDmg(Math.round(p.dmg * 0.7), 'rifle', false);
          else {
            const sm = resolveSplashDamageMeta(p);
            applyDmg(sm.dmg, sm.weaponKind, sm.isHeavy);
          }
        }
        projectiles.splice(i, 1);
        continue;
      }
      if (p.y <= 0.15) {
        hitGround++;
        if (p.kind === 'he' && Math.hypot(target.x - p.x, target.z - p.z) < p.splashR && Math.abs((target.y + 1.0) - p.y) < 4.5) {
          splashHits++;
          if (mode === 'legacy') applyDmg(Math.round(p.dmg * 0.7), 'rifle', false);
          else {
            const sm = resolveSplashDamageMeta(p);
            applyDmg(sm.dmg, sm.weaponKind, sm.isHeavy);
          }
        }
        projectiles.splice(i, 1);
        continue;
      }

      // Direct target hit (legacy = point check, fixed = segment-swept check)
      const isDirect = mode === 'legacy'
        ? (Math.hypot(target.x - p.x, target.z - p.z) <= target.radius + 0.75 && Math.abs(target.y + 1.05 - p.y) < 2.6)
        : segmentHitsTarget(p0, p, target, 0.75, 2.6);
      if (isDirect) {
        hit++;
        applyDmg(p.dmg, weaponKind, weaponKind === 'cannon');
        projectiles.splice(i, 1);
      }
    }
  }

  const inFlight = projectiles.length;
  return {
    fired, hit, hitGround, hitObstacle, expired, inFlight,
    splashHits, totalShieldDmg, totalHpDmg, airCrashTriggered,
  };
}
