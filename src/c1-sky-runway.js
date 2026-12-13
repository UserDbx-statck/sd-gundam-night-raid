// ─── C1 PROTOTYPE: "夺回天空" (SKY RUNWAY FROM PHOENIX DIVE) ─────────────────
// Pure deterministic ES module shared between src/combat-demo.js and tests/c1-sky-runway.test.mjs.
// Motion-only: ZERO extra damage, ZERO extra iframe, ZERO extra boost, ZERO auto-aim.

export const C1_CFG = {
  runwayLen: 12.0,
  minRunwayLen: 7.5,
  hotZoneRadius: 4.8,
  safeSideOffset: 8.2,     // 8.2 - corridorHalfWidth(2.2) = 6.0m > 5.61m (fz.r + 0.6*r) -> entire blue corridor is fire-free!
  corridorHalfWidth: 2.2,
  lifetimeSec: 1.6,
  alignDotThresh: 0.55,
  ascentDurSec: 0.60,
  ascentHeightM: 5.0,      // Target 4-6m height gain over 0.60s to meet Phoenix eye-to-eye
  forwardSpeed: 24.5,
  lateralSteerAccel: 26.0,
  reverseCancelSec: 0.10,
  reverseDotThresh: -0.35,
  challengeDurSec: 30.0,
};

export function createDiveTrace(diveId = 1) {
  return { diveId, points: [] };
}

/**
 * Record an actual dive-flight sample (excludes prep & lateral whip fake-out).
 */
export function recordDiveSample(trace, { x, y, z, isActualDive }) {
  if (!trace || !isActualDive) return false;
  const pts = trace.points;
  if (pts.length > 0) {
    const last = pts[pts.length - 1];
    if (Math.hypot(x - last.x, z - last.z) < 0.75) return false;
  }
  pts.push({ x, y, z });
  return true;
}

export function getFireZoneHazardRadius(fz, mechRadius = 1.35) {
  return (fz.r ?? C1_CFG.hotZoneRadius) + 0.6 * mechRadius;
}

export function isMechInFireZone(player, fireZones) {
  if (!player || !fireZones) return false;
  const pr = player.radius ?? 1.35;
  const py = player.y ?? 0;
  for (const fz of fireZones) {
    const hRad = getFireZoneHazardRadius(fz, pr);
    const pillarTop = (fz.y ?? 0) + (fz.pillarH ?? 5.5);
    if (Math.hypot(player.x - fz.x, player.z - fz.z) < hRad && py < pillarTop) {
      return true;
    }
  }
  return false;
}

function segmentToPointDist(ax, az, bx, bz, px, pz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

function runwaySegmentClearOfFire(sx, sz, ex, ez, fireZones, mechRadius = 1.35) {
  for (const fz of fireZones) {
    // Entire launchable blue corridor (±corridorHalfWidth) must stay strictly outside fireZone hazard radius!
    const minDist = getFireZoneHazardRadius(fz, mechRadius) + C1_CFG.corridorHalfWidth;
    if (segmentToPointDist(sx, sz, ex, ez, fz.x, fz.z) < minDist) {
      return false;
    }
  }
  return true;
}

/**
 * Check whether a candidate 12m safe runway segment is 100% clear of:
 * - arena boundaries
 * - mesas / rock obstacles (`isBlocked(x, z)`)
 * - active red fireZones using continuous segment-to-circle distance against full hazard radius (fz.r + 0.6*r + corridor margin)!
 */
function evaluateRunwayCandidate({
  startX, startZ, dirX, dirZ, len, sideSign,
  arenaHalfW, arenaHalfH, isBlocked, fireZones,
}) {
  const perpX = dirZ * sideSign;
  const perpZ = -dirX * sideSign;
  const off = C1_CFG.safeSideOffset;
  const sx = startX + perpX * off;
  const sz = startZ + perpZ * off;
  const ex = sx + dirX * len;
  const ez = sz + dirZ * len;

  if (!runwaySegmentClearOfFire(sx, sz, ex, ez, fireZones, 1.35)) {
    return { valid: false, score: -1 };
  }

  const samples = 6;
  let minMargin = Infinity;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const px = sx + (ex - sx) * t;
    const pz = sz + (ez - sz) * t;
    const bx = arenaHalfW - 1.8 - Math.abs(px);
    const bz = arenaHalfH - 1.8 - Math.abs(pz);
    if (bx < 0 || bz < 0) return { valid: false, score: -1 };
    if (isBlocked && isBlocked(px, pz)) return { valid: false, score: -1 };
    for (const fz of fireZones) {
      const d = segmentToPointDist(sx, sz, ex, ez, fz.x, fz.z);
      minMargin = Math.min(minMargin, d - getFireZoneHazardRadius(fz, 1.35));
    }
    minMargin = Math.min(minMargin, bx, bz);
  }
  return {
    valid: true,
    score: minMargin,
    sx, sz, ex, ez,
    hotSx: startX, hotSz: startZ,
    hotEx: startX + dirX * len, hotEz: startZ + dirZ * len,
    dirX, dirZ, len, sideSign,
  };
}

/**
 * Build a single-side safe slipstream runway (~12m) beside Phoenix's actual dive landing path.
 * Returns null if neither side has unobstructed, fire-free room within map bounds.
 */
export function finalizeSkyRunway(trace, {
  arenaHalfW = 46,
  arenaHalfH = 46,
  isBlocked = null,
  fireZones = [],
  sampleGroundY = null,
} = {}) {
  if (!trace || trace.points.length < 2) return null;
  const pts = trace.points;
  const endPt = pts[pts.length - 1];

  // Walk backward from landing endpoint to span up to ~12m of actual dive path
  let startPt = pts[0];
  for (let i = pts.length - 2; i >= 0; i--) {
    const d = Math.hypot(endPt.x - pts[i].x, endPt.z - pts[i].z);
    startPt = pts[i];
    if (d >= C1_CFG.runwayLen) break;
  }

  const rawDx = endPt.x - startPt.x;
  const rawDz = endPt.z - startPt.z;
  const rawLen = Math.hypot(rawDx, rawDz);
  if (rawLen < C1_CFG.minRunwayLen) return null;

  const dirX = rawDx / rawLen;
  const dirZ = rawDz / rawLen;
  const len = Math.min(C1_CFG.runwayLen, rawLen);
  const segStartX = endPt.x - dirX * len;
  const segStartZ = endPt.z - dirZ * len;

  const right = evaluateRunwayCandidate({
    startX: segStartX, startZ: segStartZ, dirX, dirZ, len, sideSign: 1,
    arenaHalfW, arenaHalfH, isBlocked, fireZones,
  });
  const left = evaluateRunwayCandidate({
    startX: segStartX, startZ: segStartZ, dirX, dirZ, len, sideSign: -1,
    arenaHalfW, arenaHalfH, isBlocked, fireZones,
  });

  const best = (right.valid && (!left.valid || right.score >= left.score)) ? right
    : (left.valid ? left : null);
  if (!best) return null;

  const gy = sampleGroundY ? sampleGroundY((best.sx + best.ex) * 0.5, (best.sz + best.ez) * 0.5) : 0;
  return {
    diveId: trace.diveId,
    sx: best.sx, sz: best.sz,
    ex: best.ex, ez: best.ez,
    hotSx: best.hotSx, hotSz: best.hotSz,
    hotEx: best.hotEx, hotEz: best.hotEz,
    y: gy,
    dirX: best.dirX, dirZ: best.dirZ,
    len: best.len,
    sideSign: best.sideSign,
    life: C1_CFG.lifetimeSec,
    maxLife: C1_CFG.lifetimeSec,
    used: false,
  };
}

export function stepSkyRunways(runways, dt, fireZones = null) {
  if (!runways || dt <= 0) return;
  for (let i = runways.length - 1; i >= 0; i--) {
    const rw = runways[i];
    rw.life -= dt;
    const coveredByNewFire = fireZones && !runwaySegmentClearOfFire(rw.sx, rw.sz, rw.ex, rw.ez, fireZones, 1.35);
    if (rw.life <= 1e-6 || coveredByNewFire) runways.splice(i, 1);
  }
}

export function clearSkyRunways(runways) {
  if (runways) runways.length = 0;
}

export function createSkyFlightState() {
  return {
    active: false,
    elapsed: 0,
    dirX: 0,
    dirZ: 1,
    launchCount: 0,
    lastLaunchPos: null,
    reversingElapsed: 0,
  };
}

export function resetSkyFlightState(st) {
  if (!st) return;
  st.active = false;
  st.elapsed = 0;
  st.reversingElapsed = 0;
}

/**
 * Attempt to launch along an active safe slipstream runway on player [Space] press.
 * Requires: normal dash available (boost & cd), standing in safe corridor (NOT in fire),
 * actively pointing along arrows (dot >= 0.55), runway unexpired & unused (1x per dive).
 * Motion-only: ZERO extra damage, ZERO iframe, ZERO boost refund.
 */
export function tryLaunchSkyRunway(flightState, runways, {
  player, ix = 0, iz = 0, fireZones = [], dashCost = 14,
}) {
  if (!flightState || !runways || !player || !player.alive) return { launched: false, reason: 'invalid' };
  if (player.dashCd > 0 || player.boost < dashCost) return { launched: false, reason: 'no_dash_resource' };

  const iLen = Math.hypot(ix, iz);
  if (iLen < 0.1) return { launched: false, reason: 'no_direction' };
  const inX = ix / iLen, inZ = iz / iLen;

  // Reject if player is inside the EXACT same fireZone hazard volume used by combat-demo.js!
  if (isMechInFireZone(player, fireZones)) {
    return { launched: false, reason: 'in_fire' };
  }

  for (const rw of runways) {
    if (rw.used || rw.life <= 1e-6) continue;
    const dot = inX * rw.dirX + inZ * rw.dirZ;
    if (dot < C1_CFG.alignDotThresh) continue;

    const rx = player.x - rw.sx;
    const rz = player.z - rw.sz;
    const proj = rx * rw.dirX + rz * rw.dirZ;
    const perp = Math.abs(rx * rw.dirZ - rz * rw.dirX);
    const dy = Math.abs((player.y ?? 0) - rw.y);

    if (proj >= -1.6 && proj <= rw.len + 1.6 && perp <= C1_CFG.corridorHalfWidth && dy <= 2.8) {
      rw.used = true;
      flightState.active = true;
      flightState.elapsed = 0;
      flightState.reversingElapsed = 0;
      flightState.dirX = rw.dirX;
      flightState.dirZ = rw.dirZ;
      flightState.launchCount = (flightState.launchCount || 0) + 1;
      flightState.lastLaunchPos = { x: player.x, y: player.y ?? 0, z: player.z, diveId: rw.diveId };
      return {
        launched: true,
        runway: rw,
        consumeBoost: dashCost,
        grantIframe: false,
        extraDmgMul: 1.0,
        extraBoost: 0,
      };
    }
  }
  return { launched: false, reason: 'not_on_runway' };
}

/**
 * Step C1 diagonal slipstream ascent (0.60s, +5.0m height gain, frame-rate independent across 30/60/120 Hz).
 * Preserves lateral steering and 0.10s reverse-input brake; halts immediately on obstacle/wall collision.
 */
export function stepSkyRunwayFlight(flightState, { vx, vy, vz, dt, ix = 0, iz = 0, hitObstacle = false }) {
  if (!flightState || !flightState.active || dt <= 0) {
    return { vx, vy, vz, active: false };
  }
  if (hitObstacle) {
    resetSkyFlightState(flightState);
    return { vx: vx * 0.25, vy: Math.min(vy, 0), vz: vz * 0.25, active: false };
  }

  const iLen = Math.hypot(ix, iz);
  const inX = iLen > 0.1 ? ix / iLen : 0;
  const inZ = iLen > 0.1 ? iz / iLen : 0;
  const dotFwd = iLen > 0.1 ? (inX * flightState.dirX + inZ * flightState.dirZ) : 0;

  // Reverse input cancels slipstream ascent within 0.10s
  if (iLen > 0.1 && dotFwd < C1_CFG.reverseDotThresh) {
    flightState.reversingElapsed += dt;
    if (flightState.reversingElapsed >= C1_CFG.reverseCancelSec - 1e-6) {
      resetSkyFlightState(flightState);
      return { vx: vx * 0.35, vy: Math.min(vy, 0), vz: vz * 0.35, active: false };
    }
    const damp = Math.exp(-12 * dt);
    return { vx: vx * damp, vy: Math.min(vy, 0), vz: vz * damp, active: true };
  }

  const prevU = Math.min(1, flightState.elapsed / C1_CFG.ascentDurSec);
  flightState.elapsed += dt;
  const nextU = Math.min(1, flightState.elapsed / C1_CFG.ascentDurSec);

  // Exact analytical integral of climb height: H(u) = ascentHeightM * (2u - u^2)
  // Guaranteed identical 5.0m climb across 30 / 60 / 120 Hz!
  const prevH = C1_CFG.ascentHeightM * (2 * prevU - prevU * prevU);
  const nextH = C1_CFG.ascentHeightM * (2 * nextU - nextU * nextU);
  const stepVy = (nextH - prevH) / dt;

  // Forward slipstream velocity + lateral steering perpendicular to arrow
  const fwdSpd = C1_CFG.forwardSpeed * (1 - 0.32 * nextU);
  const perpX = flightState.dirZ;
  const perpZ = -flightState.dirX;
  const latInp = iLen > 0.1 ? (inX * perpX + inZ * perpZ) : 0;
  const curLat = (vx * perpX + vz * perpZ) * Math.exp(-3.5 * dt) + latInp * C1_CFG.lateralSteerAccel * dt;
  const clampedLat = Math.max(-12, Math.min(12, curLat));

  const outVx = flightState.dirX * fwdSpd + perpX * clampedLat;
  const outVz = flightState.dirZ * fwdSpd + perpZ * clampedLat;

  if (nextU >= 1 - 1e-6) {
    resetSkyFlightState(flightState);
    return { vx: outVx, vy: Math.max(0, stepVy), vz: outVz, active: false };
  }
  return { vx: outVx, vy: stepVy, vz: outVz, active: true };
}
