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
  if (p === 'momentum_a' || p === 'redline_b') return p;
  return 'baseline';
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
    speedCap: 0,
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
  state.speedCap = 0;
}

export function armMomentumSlingshot(state) {
  if (!state) return;
  state.pending = true;
}

/**
 * Preserve dash excess momentum above normalSpeed after a Just-Evade dash:
 * - Signed dot product with pre-end velocity checked FIRST: reverse input (< -0.35) cancels pending immediately!
 * - On 90° lateral redirect: carries 55% of excess (`0.55 * max(0, dashExitSpeed - normalSpeed)`).
 * - Stores `speedCap = dashExitSpeed` so resultant speed after compensation NEVER exceeds entry speed without external knockback.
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
  const dLen = Math.hypot(dashDirX, dashDirZ);
  const signedDot = dLen > 1e-4 ? (ndx * (dashDirX / dLen) + ndz * (dashDirZ / dLen)) : 1;
  // Reverse input on dash-end frame immediately cancels pending (never launches 180° slingshot!)
  if (signedDot < MOMENTUM_A_CFG.reverseDotThresh) {
    resetMomentumState(state);
    return false;
  }
  const align = Math.max(0, Math.min(1, signedDot));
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
  state.speedCap = dashExitSpeed;
  state.launchCount = (state.launchCount || 0) + 1;
  return true;
}

/**
 * Apply Mode A velocity envelope BEFORE collision resolution (no post-collision x/z mutation!).
 * - Advances timer even during `meleeActive` so momentum expires cleanly at 0.70s (never freezes!).
 * - Rotates existing velocity vector toward `dir` and clamps resultant speed to `max(preSpeed, min(speedCap, targetSpeed))`
 *   so 90° redirects NEVER overshoot dashExitSpeed while preserving external knockback.
 */
export function applyMomentumSlingshotVelocity(state, { vx, vz, dt, ix = 0, iz = 0, normalSpeed = 13.45, meleeActive = false }) {
  if (!state || !state.active || dt <= 0) {
    return { vx, vz, active: Boolean(state?.active), reversing: false };
  }

  // Always advance expiry timer during melee so stale momentum can never fire after recovery!
  if (meleeActive) {
    state.elapsed += dt;
    if (state.elapsed >= MOMENTUM_A_CFG.durationSec) {
      resetMomentumState(state);
      return { vx, vz, active: false, reversing: false };
    }
    const u = state.elapsed / MOMENTUM_A_CFG.durationSec;
    state.extraSpeed = Math.min(state.extraSpeed, state.initialExtra * (1 - u * u));
    return { vx, vz, active: true, reversing: false };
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

  const preSpeed = Math.hypot(vx, vz);
  const cap = state.speedCap > 0 ? state.speedCap : preSpeed;
  const targetSpeed = Math.min(cap, normalSpeed + state.extraSpeed);

  // Rotate existing velocity smoothly toward momentum dir (carves turn without orthogonal speed stacking!)
  let outVx = vx, outVz = vz;
  if (preSpeed > 1e-4) {
    const rotBlend = 1 - Math.exp(-12.0 * dt);
    const rx = (vx / preSpeed) + (state.dirX - (vx / preSpeed)) * rotBlend;
    const rz = (vz / preSpeed) + (state.dirZ - (vz / preSpeed)) * rotBlend;
    const rLen = Math.hypot(rx, rz) || 1;
    const desiredSpd = Math.max(preSpeed, targetSpeed);
    // Preserve external knockback if preSpeed > cap, otherwise strictly bound by cap!
    const clampedSpd = preSpeed > cap ? preSpeed : Math.min(cap, desiredSpd);
    outVx = (rx / rLen) * clampedSpd;
    outVz = (rz / rLen) * clampedSpd;
  } else {
    outVx = state.dirX * targetSpeed;
    outVz = state.dirZ * targetSpeed;
  }

  return {
    vx: outVx,
    vz: outVz,
    active: true,
    reversing: false,
  };
}

/**
 * Mode B ("红线矢量" / Vector Redline) pure deterministic first-test controller.
 * - Enters Redline ONLY when active boost consumption crosses >20% -> <=20% while armed.
 * - 2.0s countdown window; re-arms ONLY after boost recovers to >= 40%.
 * - Single vent per entry:
 *   1) `brake_space` (neutral WASD + Space): works even at 0 boost, crisp stop + short pushback (NO iframe!).
 *   2) `cannon_recoil` (Slot 2 fire): requires ammo (empty magazine does NOT consume vent), strong recoil reposition (NO extra dmg/iframe!).
 *   3) `rifle_brake` (Slot 1 fire): requires ammo (empty magazine does NOT consume vent), crisp emergency stop (NO extra dmg/iframe!).
 */
export const REDLINE_B_CFG = {
  enterRatio: 0.20,
  rearmRatio: 0.40,
  durationSec: 2.0,
  ventIntentSec: 0.15,
  cannonRecoilSpeed: 22.0,
  cannonRecoilUp: 6.5,
  rifleBrakeMul: 0.20,
  brakePushRadius: 7.5,
};

export function createRedlineState() {
  return {
    active: false,
    armed: true,
    ventUsed: false,
    ventIntentT: 0,
    elapsed: 0,
    remaining: 0,
    enterCount: 0,
    ventCount: 0,
    overheatCount: 0,
    lastCueSec: 99,
  };
}

export function resetRedlineState(state) {
  if (!state) return;
  state.active = false;
  state.armed = true;
  state.ventUsed = false;
  state.ventIntentT = 0;
  state.elapsed = 0;
  state.remaining = 0;
  state.lastCueSec = 99;
}

export function armRedlineVentIntent(state) {
  if (!state || !state.active || state.ventUsed) return false;
  state.ventIntentT = REDLINE_B_CFG.ventIntentSec;
  return true;
}

export function clearRedlineVentIntent(state) {
  if (!state) return;
  state.ventIntentT = 0;
}

export function shouldPausePassiveBoostRegen(state, protoMode) {
  return protoMode === 'redline_b' && Boolean(state?.active);
}

export function stepRedlineState(state, { dt, prevBoostRatio, boostRatio, activeConsumption = false }) {
  if (!state || dt <= 0) return { event: null, active: Boolean(state?.active), remaining: state?.remaining || 0 };

  if (!state.active) {
    state.ventIntentT = 0;
    if (boostRatio >= REDLINE_B_CFG.rearmRatio) {
      state.armed = true;
    }
    if (state.armed && activeConsumption && prevBoostRatio > REDLINE_B_CFG.enterRatio && boostRatio <= REDLINE_B_CFG.enterRatio) {
      state.active = true;
      state.armed = false;
      state.ventUsed = false;
      state.ventIntentT = 0;
      state.elapsed = 0;
      state.remaining = REDLINE_B_CFG.durationSec;
      state.enterCount = (state.enterCount || 0) + 1;
      state.lastCueSec = 2;
      return { event: 'entered', active: true, remaining: state.remaining };
    }
    return { event: null, active: false, remaining: 0 };
  }

  if (state.ventIntentT > 0) {
    const nextIntent = state.ventIntentT - dt;
    state.ventIntentT = nextIntent <= 1e-6 ? 0 : nextIntent;
  }
  state.elapsed += dt;
  state.remaining = Math.max(0, REDLINE_B_CFG.durationSec - state.elapsed);
  if (state.remaining <= 1e-6) {
    state.active = false;
    state.ventUsed = true;
    state.ventIntentT = 0;
    state.remaining = 0;
    state.overheatCount = (state.overheatCount || 0) + 1;
    return { event: 'overheat', active: false, remaining: 0 };
  }
  return { event: null, active: true, remaining: state.remaining };
}

export function tryConsumeRedlineVent(state, { kind, hasAmmo = true, neutralDir = false, freshIntent = false }) {
  if (!state || !state.active || state.ventUsed) {
    return { vented: false, reason: 'inactive', grantIframe: false, extraDmgMul: 1.0 };
  }
  if (kind === 'brake_space') {
    if (!neutralDir) return { vented: false, reason: 'not_neutral', grantIframe: false, extraDmgMul: 1.0 };
    state.ventUsed = true;
    state.ventIntentT = 0;
    state.active = false;
    state.remaining = 0;
    state.ventCount = (state.ventCount || 0) + 1;
    return { vented: true, kind, grantIframe: false, extraDmgMul: 1.0 };
  }
  if (kind === 'cannon_recoil' || kind === 'rifle_brake') {
    // Require a fresh press intent AFTER entering Redline (prevents pre-held J auto-venting!)
    if (!freshIntent && state.ventIntentT <= 0) {
      return { vented: false, reason: 'no_fresh_intent', grantIframe: false, extraDmgMul: 1.0 };
    }
    if (!hasAmmo) {
      // Empty magazine clears short intent buffer and MUST NOT consume Redline vent opportunity!
      state.ventIntentT = 0;
      return { vented: false, reason: 'empty_ammo', grantIframe: false, extraDmgMul: 1.0 };
    }
    state.ventUsed = true;
    state.ventIntentT = 0;
    state.active = false;
    state.remaining = 0;
    state.ventCount = (state.ventCount || 0) + 1;
    return { vented: true, kind, grantIframe: false, extraDmgMul: 1.0 };
  }
  return { vented: false, reason: 'unknown_kind', grantIframe: false, extraDmgMul: 1.0 };
}

/**
 * Neutral 3-Mode Blind Trial Session Controller (eliminates lab freeze bias, zero rewards, zero upload).
 * - Rotates presentation order across 3 balanced Latin-square permutations.
 * - Tracks per-mode triggers & explicitly marks untriggered trials as `'unexperienced'` ("未体验").
 * - Saves & restores prior Tuning Lab state cleanly on exit.
 */
export const TRIAL_ROTATIONS = [
  ['baseline', 'momentum_a', 'redline_b'],
  ['momentum_a', 'redline_b', 'baseline'],
  ['redline_b', 'baseline', 'momentum_a'],
];

export function shouldEnemyAIStep(labFreezeDummy, mech) {
  if (!mech || !mech.alive) return false;
  return !labFreezeDummy || Boolean(mech.labForceAct && mech.bossAct);
}

export function createTrialRecord() {
  return {
    actions: 0,
    openingInterrupted: 0,
    justEvades: 0,
    aLaunches: 0,
    bEnters: 0,
    bVentBrake: 0,
    bVentCannon: 0,
    bVentRifle: 0,
    bOverheats: 0,
  };
}

function cloneRecord(r) {
  return { ...r };
}

function sumTrialRecords(a, b) {
  return {
    actions: (a?.actions || 0) + (b?.actions || 0),
    openingInterrupted: (a?.openingInterrupted || 0) + (b?.openingInterrupted || 0),
    justEvades: (a?.justEvades || 0) + (b?.justEvades || 0),
    aLaunches: (a?.aLaunches || 0) + (b?.aLaunches || 0),
    bEnters: (a?.bEnters || 0) + (b?.bEnters || 0),
    bVentBrake: (a?.bVentBrake || 0) + (b?.bVentBrake || 0),
    bVentCannon: (a?.bVentCannon || 0) + (b?.bVentCannon || 0),
    bVentRifle: (a?.bVentRifle || 0) + (b?.bVentRifle || 0),
    bOverheats: (a?.bOverheats || 0) + (b?.bOverheats || 0),
  };
}

/**
 * Classify whether a player genuinely experienced the mode's mechanic during the trial:
 * - 'skipped' ("未游玩"): zero player input/actions in this mode (e.g. skipped immediately).
 * - 'experienced' ("已体验"): baseline with action, A with >=1 launch, B with >=1 enter & >=1 active vent.
 * - 'entered_overheat_only' ("已入线，未主动泄压"): B entered Redline and overheated without active vent.
 * - 'unexperienced' ("未体验"): played but never triggered the mode's core mechanic.
 */
export function classifyTrialExperience(mode, freeRec, practiceRec = null) {
  const rec = practiceRec ? sumTrialRecords(practiceRec, freeRec) : (freeRec || createTrialRecord());
  const anyActivity = (rec.actions || 0) + (rec.justEvades || 0) + (rec.aLaunches || 0)
    + (rec.bEnters || 0) + (rec.bVentBrake || 0) + (rec.bVentCannon || 0) + (rec.bVentRifle || 0);
  if (anyActivity === 0) return 'skipped';
  if (mode === 'baseline') return 'experienced';
  if (mode === 'momentum_a') return rec.aLaunches > 0 ? 'experienced' : 'unexperienced';
  if (mode === 'redline_b') {
    const activeVents = (rec.bVentBrake || 0) + (rec.bVentCannon || 0) + (rec.bVentRifle || 0);
    if (rec.bEnters > 0 && activeVents > 0) return 'experienced';
    if (rec.bEnters > 0 && (rec.bOverheats || 0) > 0) return 'entered_overheat_only';
    return 'unexperienced';
  }
  return 'unexperienced';
}

export function createTrialSession({ rotationIndex, seed, sessionId, savedLabState = null } = {}) {
  const rawIdx = rotationIndex !== undefined
    ? rotationIndex
    : (seed !== undefined ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * TRIAL_ROTATIONS.length));
  const idx = ((rawIdx % TRIAL_ROTATIONS.length) + TRIAL_ROTATIONS.length) % TRIAL_ROTATIONS.length;
  const order = [...TRIAL_ROTATIONS[idx]];
  return {
    active: true,
    sessionId: sessionId || `trial_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
    rotationIndex: idx,
    order,
    roundIdx: 0,
    roundId: 1,
    stage: 'practice', // 'practice' | 'freefight' | 'summary'
    records: {
      baseline: { practice: createTrialRecord(), freefight: createTrialRecord() },
      momentum_a: { practice: createTrialRecord(), freefight: createTrialRecord() },
      redline_b: { practice: createTrialRecord(), freefight: createTrialRecord() },
    },
    summarySnapshot: null,
    replayRecords: {
      baseline: createTrialRecord(),
      momentum_a: createTrialRecord(),
      redline_b: createTrialRecord(),
    },
    activeReplayMode: null,
    firstChoice: null, // 'baseline' | 'momentum_a' | 'redline_b' | 'none' (locked on first selection!)
    voluntaryReplayMode: null,
    revealed: false,
    savedLabState: savedLabState ? { ...savedLabState } : {
      protoMode: 'baseline',
      freezeDummy: true,
      bossPilotMode: false,
      bossType: 'phoenix',
      phase: 1,
    },
  };
}

export function getTrialCurrentMode(session) {
  if (!session || !session.active) return 'baseline';
  if (session.stage === 'summary') return session.activeReplayMode || 'baseline';
  return session.order[session.roundIdx] || 'baseline';
}

function applyEventToRecord(r, eventType) {
  if (eventType === 'action') r.actions++;
  else if (eventType === 'opening_interrupted') r.openingInterrupted++;
  else if (eventType === 'just_evade') r.justEvades++;
  else if (eventType === 'a_launch') r.aLaunches++;
  else if (eventType === 'b_enter') r.bEnters++;
  else if (eventType === 'b_vent_brake') r.bVentBrake++;
  else if (eventType === 'b_vent_cannon') r.bVentCannon++;
  else if (eventType === 'b_vent_rifle') r.bVentRifle++;
  else if (eventType === 'b_overheat') r.bOverheats++;
  else return false;
  return true;
}

/**
 * Strictly gated telemetry recorder:
 * - Rejects any event whose sessionId, roundId, stage, or mode does NOT match the active round!
 * - After entering `summary`, first-pass `records` & `summarySnapshot` are frozen; replay events go ONLY to `replayRecords`.
 */
export function recordTrialEvent(session, payload) {
  if (!session || !session.active || !payload || typeof payload !== 'object') return false;
  const { sessionId, roundId, stage, mode, event } = payload;
  if (sessionId !== session.sessionId || roundId !== session.roundId) return false;

  if (session.stage === 'summary') {
    if (stage !== 'replay' || !session.activeReplayMode || mode !== session.activeReplayMode) return false;
    return applyEventToRecord(session.replayRecords[mode], event);
  }

  const curMode = getTrialCurrentMode(session);
  if (stage !== session.stage || mode !== curMode) return false;
  const bucket = session.records[curMode]?.[stage];
  if (!bucket) return false;
  return applyEventToRecord(bucket, event);
}

function freezeSummarySnapshot(session) {
  const snap = {};
  for (const m of session.order) {
    snap[m] = {
      practice: cloneRecord(session.records[m].practice),
      freefight: cloneRecord(session.records[m].freefight),
      status: classifyTrialExperience(m, session.records[m].freefight, session.records[m].practice),
    };
  }
  session.summarySnapshot = snap;
}

export function advanceTrialStep(session) {
  if (!session || !session.active) return { stage: 'inactive', mode: 'baseline', roundId: 0 };
  if (session.stage === 'practice') {
    session.stage = 'freefight';
    session.roundId++;
    return { stage: 'freefight', mode: getTrialCurrentMode(session), roundIdx: session.roundIdx, roundId: session.roundId };
  }
  if (session.stage === 'freefight') {
    if (session.roundIdx + 1 < session.order.length) {
      session.roundIdx++;
      session.stage = 'practice';
      session.roundId++;
      return { stage: 'practice', mode: getTrialCurrentMode(session), roundIdx: session.roundIdx, roundId: session.roundId };
    }
    session.stage = 'summary';
    session.roundId++;
    freezeSummarySnapshot(session);
    return { stage: 'summary', mode: 'baseline', roundIdx: session.roundIdx, roundId: session.roundId };
  }
  return { stage: session.stage, mode: 'baseline', roundIdx: session.roundIdx, roundId: session.roundId };
}

/**
 * Record player's voluntary choice at summary (`'baseline' | 'momentum_a' | 'redline_b' | 'none'`).
 * Locks `firstChoice` on the FIRST selection, reveals mode names & frozen first-pass results,
 * and if a mode is chosen, opens an isolated replay roundId without mutating `summarySnapshot`.
 */
export function chooseVoluntaryReplay(session, choice) {
  if (!session || !session.active || session.stage !== 'summary') return false;
  if (choice !== 'none' && !session.records[choice]) return false;
  if (session.firstChoice === null) session.firstChoice = choice;
  session.revealed = true;
  if (choice === 'none') {
    session.activeReplayMode = null;
    return true;
  }
  session.voluntaryReplayMode = choice;
  session.activeReplayMode = choice;
  session.roundId++;
  return true;
}

export function exitTrialSession(session) {
  if (!session) return { protoMode: 'baseline', freezeDummy: true, bossPilotMode: false, bossType: 'phoenix', phase: 1 };
  session.active = false;
  session.activeReplayMode = null;
  return { ...session.savedLabState };
}
