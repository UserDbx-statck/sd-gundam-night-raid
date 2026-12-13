// ─── PURE DETERMINISTIC CORE MECHANICS & A/B PROTOTYPE MODULE ────────────────
// Shared directly between src/combat-demo.js (runtime) and tests/proto-mechanics.test.mjs (Node).
// Zero DOM / WebGL dependencies so every rule is 100% unit-testable at 30/60/120 Hz.

export const BOSS_REPULSE_BASE_RADIUS = 8.8;

export function getBossRepulseSafeRadius(foeRadius = 1.35) {
  return BOSS_REPULSE_BASE_RADIUS + foeRadius;
}

/**
 * Resolve initial prototype experiment mode from URL query.
 * Only `lab=1` (Tuning Lab) may enter non-baseline experiment modes; normal formal entry is always 'baseline'.
 */
export function resolveInitialProtoMode({ search = '', isLabEmbed = false } = {}) {
  if (!isLabEmbed) return 'baseline';
  const p = new URLSearchParams(search).get('proto');
  return p === 'momentum_a' ? 'momentum_a' : 'baseline';
}

/**
 * Formal loot/progression gate: ONLY pure formal baseline runs may write permanent unlocks.
 * Any debug/lab/skip/mid-run cheat or non-baseline prototype mode taints/blocks formal writes.
 */
export function canWriteFormalLoot({
  isDebugRun = false,
  isLabEmbed = false,
  isTrailerMode = false,
  protoMode = 'baseline',
} = {}) {
  return !isDebugRun && !isLabEmbed && !isTrailerMode && protoMode === 'baseline';
}

/**
 * Decrement dash timer and emit a one-shot `dashJustEnded` event on the exact transition >0 -> 0.
 */
export function stepDashTimer(m, dt) {
  if (!m || m.dashT <= 0) return false;
  m.dashT = Math.max(0, m.dashT - dt);
  if (m.dashT <= 0) {
    m.dashJustEnded = true;
    return true;
  }
  return false;
}

/**
 * Boss 70% (P2) / 35% (P3) phase transition with stagger & same-hit overflow carryover.
 * Accounts for pendingStagger from the triggering hit so a hit that crosses a phase threshold
 * AND fills stagger converts cleanly into new-shield shred without double-triggering stagger.
 */
export function computePhaseCarryover({
  hp,
  maxHp,
  bossPhase,
  maxShield,
  stagger = 0,
  maxStagger = 100,
  staggeredT = 0,
  staggerMaxT = 4.4,
  pendingStagger = 0,
}) {
  if (hp <= 0) return { nextPhase: 0, carryShred: 0, newShield: maxShield, consumeStagger: false };
  const hpRatio = hp / Math.max(1, maxHp);
  const nextPhase = (bossPhase === 1 && hpRatio <= 0.70) ? 2
    : (bossPhase === 2 && hpRatio <= 0.35) ? 3
    : 0;
  if (!nextPhase) return { nextPhase: 0, carryShred: 0, newShield: maxShield, consumeStagger: false };

  let carryFrac = 0;
  if (staggeredT > 0) {
    carryFrac = Math.max(0.12, Math.min(0.38, (staggeredT / Math.max(0.5, staggerMaxT || 4.4)) * 0.38));
  } else {
    const totalStagger = stagger + Math.max(0, pendingStagger);
    if (totalStagger >= Math.max(1, maxStagger)) {
      // Same hit crossed phase threshold AND filled stagger -> full 38% carryover, consume stagger!
      carryFrac = 0.38;
    } else if (totalStagger > 0) {
      carryFrac = Math.max(0, Math.min(0.22, (totalStagger / Math.max(1, maxStagger)) * 0.22));
    }
  }
  const carryShred = Math.round(maxShield * carryFrac);
  return {
    nextPhase,
    carryShred,
    newShield: Math.max(0, maxShield - carryShred),
    consumeStagger: true,
  };
}

/**
 * Unified true-threat evaluation for Just-Evade across ALL experiment modes.
 * - Projectiles/Missiles: must be approaching and predicted to intersect player within `horizonSec`
 *   (default 0.18s) using combined radii + `margin` (default 0.35m) AND vertical height check.
 * - Boss/Enemy specials: checks actual spatial coverage area + height (no distant empty-swing procs).
 * - Each individual projectile or attack instance can trigger Just-Evade at most ONCE.
 */
export function evaluateTrueEvadeThreat({
  player,
  projectiles = [],
  missiles = [],
  mechs = [],
  orbital = null,
  horizonSec = 0.18,
  margin = 0.35,
  consume = true,
}) {
  if (!player || !player.alive) return { threatened: false, kind: null, source: null };
  const pr = player.radius ?? 1.35;
  const px = player.x, py = (player.y ?? 0) + 1.1, pz = player.z;
  const pvx = player.vx ?? 0, pvy = player.vy ?? 0, pvz = player.vz ?? 0;

  const checkFlying = (list, kind, defaultRad) => {
    for (const item of list) {
      if (!item || item.team === 'player' || item.evadeConsumed) continue;
      const rx = item.x - px;
      const ry = (item.y ?? 1.2) - py;
      const rz = item.z - pz;
      const rvx = (item.vx ?? 0) - pvx;
      const rvy = (item.vy ?? 0) - pvy;
      const rvz = (item.vz ?? 0) - pvz;

      // Must be actively approaching (negative radial dot product)
      const dotR = rx * rvx + ry * rvy + rz * rvz;
      if (dotR >= -0.25) continue;

      const rv2 = rvx * rvx + rvy * rvy + rvz * rvz;
      const tStar = rv2 > 1e-4 ? Math.max(0, Math.min(horizonSec, -dotR / rv2)) : 0;

      const cx = rx + rvx * tStar;
      const cy = ry + rvy * tStar;
      const cz = rz + rvz * tStar;
      const hitR = pr + (item.radius ?? item.width ?? defaultRad) + margin;
      const hitH = 1.65 + margin;

      if (Math.hypot(cx, cz) <= hitR && Math.abs(cy) <= hitH) {
        if (consume) item.evadeConsumed = true;
        return { threatened: true, kind, source: item.owner || null, item };
      }
    }
    return null;
  };

  const projHit = checkFlying(projectiles, 'projectile', 0.35);
  if (projHit) return projHit;
  const mslHit = checkFlying(missiles, 'missile', 0.45);
  if (mslHit) return mslHit;

  for (const m of mechs) {
    if (!m || !m.alive || m.team === 'player' || (m.staggeredT ?? 0) > 0) continue;
    const act = m.bossAct;
    const actKey = act ? `${act}:${m.bossActSeq || 0}` : (m.parryWinT > 0 ? `parry:${m.parrySeq || 0}` : null);
    if (!actKey || m.evadeConsumedActKey === actKey) continue;

    const dx = player.x - m.x;
    const dz = player.z - m.z;
    const distH = Math.hypot(dx, dz);
    const dy = Math.abs((player.y ?? 0) - (m.y ?? 0));
    let inZone = false;

    if (m.parryWinT > 0 && (!act || act === 'parry_cleave' || act === 'bg_blink_iaido' || act === 'bg_double_iaido')) {
      const remT = act ? m.bossActT : m.parryWinT;
      if (remT <= 0.42 && distH <= (m.isBoss ? 9.8 : 7.8) + pr + margin && dy <= 4.5) {
        inZone = true;
      }
    } else if (act && m.bossActT <= 0.38) {
      if (act === 'boss_repulse') {
        inZone = distH <= getBossRepulseSafeRadius(pr) + margin && dy <= 3.6;
      } else if (act === 'leap_slam') {
        const lDist = Math.hypot(player.x - (m.bossActTx ?? m.x), player.z - (m.bossActTz ?? m.z));
        inZone = lDist <= 10.5 + pr + margin && dy <= 4.5;
      } else if (act === 'phoenix_corona_charge') {
        inZone = distH <= 34.0 + margin;
      } else if (act === 'phoenix_dive') {
        inZone = distH <= 9.5 + pr + margin && dy <= 5.5;
      } else if (act === 'sniper_charge' || act === 'bg_sweep_beam') {
        const fx = Math.sin(m.bossActYaw || 0), fz = Math.cos(m.bossActYaw || 0);
        const proj = dx * fx + dz * fz;
        const perp = Math.abs(dx * fz - dz * fx);
        inZone = proj > 0 && proj < 76 && perp <= pr + 2.0 + margin && dy <= 4.5;
      }
    }

    if (inZone) {
      if (consume) m.evadeConsumedActKey = actKey;
      return { threatened: true, kind: 'boss_act', source: m };
    }
  }

  if (orbital && orbital.active && orbital.phase === 'lock' && !orbital.evadeConsumed) {
    if (Math.hypot(player.x - orbital.tx, player.z - orbital.tz) <= 6.2 + margin) {
      if (consume) orbital.evadeConsumed = true;
      return { threatened: true, kind: 'orbital', source: null };
    }
  }

  return { threatened: false, kind: null, source: null };
}

/**
 * Mode A ("借势追击" / Momentum Slingshot) pure frame-rate-independent controller.
 * - Preserves 55% of dash exit speed along player's chosen direction when dash ends after a Just-Evade.
 * - Smoothly decays bonus momentum down to normal move speed over 0.70s.
 * - Cancels extra momentum within 0.10s on reverse input (dot < -0.35) or immediately on wall impact.
 * - Never stacks above 55% dash exit cap.
 */
export const MOMENTUM_A_CFG = {
  carryRatio: 0.55,
  durationSec: 0.70,
  reverseCancelSec: 0.10,
  reverseDotThresh: -0.35,
};

export function createMomentumState() {
  return {
    pending: false,
    active: false,
    elapsed: 0,
    dirX: 0,
    dirZ: 1,
    initialExtra: 0,
    extraSpeed: 0,
    launchCount: 0,
  };
}

export function resetMomentumState(state) {
  if (!state) return;
  state.pending = false;
  state.active = false;
  state.elapsed = 0;
  state.initialExtra = 0;
  state.extraSpeed = 0;
}

export function armMomentumSlingshot(state) {
  if (!state) return;
  state.pending = true;
}

/**
 * Preserve dash excess momentum above normalSpeed after a Just-Evade dash:
 * - On 90° lateral redirect: carries 55% of excess (`0.55 * max(0, dashExitSpeed - normalSpeed)`).
 * - Along same dash vector: smoothly holds excess without dropping below natural glide (`0.55 + 0.45 * align`),
 *   never exceeding dashExitSpeed and never double-accelerating (existing velocity along `dir` is deducted).
 */
export function launchMomentumSlingshot(state, { dashExitSpeed, dirX, dirZ, dashDirX = dirX, dashDirZ = dirZ, normalSpeed }) {
  if (!state) return false;
  state.pending = false;
  const len = Math.hypot(dirX, dirZ);
  if (len < 1e-4) {
    resetMomentumState(state);
    return false;
  }
  const ndx = dirX / len, ndz = dirZ / len;
  const dLen = Math.hypot(dashDirX, dashDirZ) || 1;
  const align = Math.max(0, Math.min(1, ndx * (dashDirX / dLen) + ndz * (dashDirZ / dLen)));
  const excess = Math.max(0, dashExitSpeed - normalSpeed);
  const carryFactor = MOMENTUM_A_CFG.carryRatio + (1 - MOMENTUM_A_CFG.carryRatio) * align;
  const bonusPeak = excess * carryFactor;
  if (bonusPeak <= 0.05) {
    resetMomentumState(state);
    return false;
  }
  state.active = true;
  state.elapsed = 0;
  state.dirX = ndx;
  state.dirZ = ndz;
  state.initialExtra = bonusPeak;
  state.extraSpeed = bonusPeak;
  state.launchCount = (state.launchCount || 0) + 1;
  return true;
}

/**
 * Apply Mode A velocity envelope BEFORE collision resolution (no post-collision x/z mutation!).
 * Uses smooth parabolic hold `(1 - u^2)` over 0.70s and deducts existing glide velocity along `dir`.
 */
export function applyMomentumSlingshotVelocity(state, { vx, vz, dt, ix = 0, iz = 0, normalSpeed = 13.45, meleeActive = false }) {
  if (!state || !state.active || dt <= 0 || meleeActive) {
    return { vx, vz, active: Boolean(state?.active), reversing: false };
  }

  const iLen = Math.hypot(ix, iz);
  const reversing = iLen > 0.1 && ((ix / iLen) * state.dirX + (iz / iLen) * state.dirZ) < MOMENTUM_A_CFG.reverseDotThresh;

  if (reversing) {
    const cancelRate = state.initialExtra / MOMENTUM_A_CFG.reverseCancelSec;
    state.extraSpeed = Math.max(0, state.extraSpeed - cancelRate * dt);
    if (state.extraSpeed <= 0.01) {
      resetMomentumState(state);
      return { vx, vz, active: false, reversing: true };
    }
    return { vx, vz, active: true, reversing: true };
  }

  state.elapsed += dt;
  const u = Math.min(1, state.elapsed / MOMENTUM_A_CFG.durationSec);
  const remain = 1 - u * u;
  state.extraSpeed = Math.min(state.extraSpeed, state.initialExtra * remain);
  if (u >= 1 || state.extraSpeed <= 0.01) {
    resetMomentumState(state);
    return { vx, vz, active: false, reversing: false };
  }

  if (iLen > 0.1) {
    const steerBlend = 1 - Math.exp(-5.5 * dt);
    const nx = state.dirX + ((ix / iLen) - state.dirX) * steerBlend;
    const nz = state.dirZ + ((iz / iLen) - state.dirZ) * steerBlend;
    const nLen = Math.hypot(nx, nz) || 1;
    state.dirX = nx / nLen;
    state.dirZ = nz / nLen;
  }

  // Velocity envelope = normalSpeed + extraSpeed; deduct curProj so there is zero double-acceleration!
  const targetSpeed = normalSpeed + state.extraSpeed;
  const curProj = vx * state.dirX + vz * state.dirZ;
  const delta = Math.max(0, Math.min(state.extraSpeed, targetSpeed - curProj));

  return {
    vx: vx + state.dirX * delta,
    vz: vz + state.dirZ * delta,
    active: true,
    reversing: false,
  };
}
