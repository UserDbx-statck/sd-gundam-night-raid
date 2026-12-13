// ─── PROTOTYPE D1: "与昨天的自己交棒" (GHOST WINGMAN 20s HANDOFF MICRO-LEVEL) ──
// Strictly isolated prototype (NEVER stuffed into formal combat flow; zero combat stats, zero rewards, zero network).
// Separates visual display from capture eligibility: ghost CANNOT hold a point past its recorded duration!

export const D_GHOST_CFG = {
  roundDurSec: 20.0,
  syncHoldRequiredSec: 1.0,
  nodeRadius: 3.8,
  // Point A sits on Room 4's real central Mesa (0, -6, height ~4.5m); vertical band excludes passing underneath (<3.4m) or hovering high (>8.2m)!
  pointA: { id: 'A', x: 0, z: -6, targetY: 4.5, minY: 3.4, maxY: 8.2, elevated: true },
  // Point B sits on open ground (16, 4); vertical band excludes high aerial hover (>3.8m)!
  pointB: { id: 'B', x: 16, z: 4, targetY: 0.85, minY: -0.5, maxY: 3.8, elevated: false },
  sampleStepSec: 1 / 30,
};

export function createGhostTrack() {
  return { frames: [], duration: 0, finalized: false, aWindow: null };
}

export function recordGhostFrame(track, { t, x, y = 0, z, yaw = 0, pitch = 0, interacting = false }) {
  if (!track || track.finalized) return false;
  const frames = track.frames;
  if (frames.length > 0) {
    const last = frames[frames.length - 1];
    if (t - last.t < D_GHOST_CFG.sampleStepSec - 1e-6 && interacting === last.interacting) {
      return false;
    }
  }
  frames.push({ t, x, y, z, yaw, pitch, interacting: Boolean(interacting) });
  track.duration = Math.max(track.duration, t);
  return true;
}

export function insidePoint(entity, pt) {
  if (!entity || !pt) return false;
  const horiz = Math.hypot(entity.x - pt.x, entity.z - pt.z) <= D_GHOST_CFG.nodeRadius;
  if (!horiz) return false;
  const y = entity.y ?? 0;
  return y >= pt.minY && y <= pt.maxY;
}

/**
 * Compute ALL continuous Point A occupancy intervals (never merges across gaps!).
 * Returns { windows, longestWindow, validWindow } where validWindow has dur >= syncHoldRequiredSec.
 */
export function computePointAWindows(track) {
  if (!track || track.frames.length === 0) return { windows: [], longestWindow: null, validWindow: null };
  const windows = [];
  let curStart = null;
  let curEnd = null;
  for (const f of track.frames) {
    const onA = insidePoint(f, D_GHOST_CFG.pointA);
    if (onA) {
      if (curStart === null) curStart = f.t;
      curEnd = f.t;
    } else if (curStart !== null) {
      windows.push({ start: Number(curStart.toFixed(2)), end: Number(curEnd.toFixed(2)), dur: Number((curEnd - curStart).toFixed(2)) });
      curStart = null;
      curEnd = null;
    }
  }
  if (curStart !== null) {
    windows.push({ start: Number(curStart.toFixed(2)), end: Number(curEnd.toFixed(2)), dur: Number((curEnd - curStart).toFixed(2)) });
  }
  let longestWindow = null;
  let validWindow = null;
  for (const w of windows) {
    if (!longestWindow || w.dur > longestWindow.dur) longestWindow = w;
    if (w.dur >= D_GHOST_CFG.syncHoldRequiredSec - 1e-6 && (!validWindow || w.dur > validWindow.dur)) {
      validWindow = w;
    }
  }
  return { windows, longestWindow, validWindow };
}

export function computePointAWindow(track) {
  const res = computePointAWindows(track);
  return res.validWindow || res.longestWindow || null;
}

/**
 * Deep-copy and freeze a track on commit/rerecord so subsequent rounds can NEVER mutate it.
 */
export function finalizeGhostTrack(track) {
  if (!track || track.frames.length === 0) return null;
  const frozenFrames = track.frames.map((f) => Object.freeze({ ...f }));
  const duration = frozenFrames[frozenFrames.length - 1].t;
  const tmp = { frames: frozenFrames, duration };
  const winData = computePointAWindows(tmp);
  return Object.freeze({
    frames: Object.freeze(frozenFrames),
    duration,
    finalized: true,
    aWindows: Object.freeze(winData.windows.map((w) => Object.freeze(w))),
    aWindow: winData.validWindow ? Object.freeze({ ...winData.validWindow, valid: true })
      : (winData.longestWindow ? Object.freeze({ ...winData.longestWindow, valid: false }) : null),
  });
}

/**
 * Time-based linear interpolation of a recorded ghost track.
 * Separates display from capture eligibility:
 * - `activeCapture` is TRUE ONLY within `[frames[0].t, track.duration]`!
 * - Past `track.duration`, ghost is expired (`expired: true`, `activeCapture: false`) and CANNOT hold any point!
 */
export function sampleGhostAtTime(track, t) {
  if (!track || track.frames.length === 0) return null;
  const frames = track.frames;
  const first = frames[0];
  const last = frames[frames.length - 1];

  if (t < first.t - 1e-6) {
    return { ...first, t, expired: false, activeCapture: false, canDealDamage: false, canClaimLoot: false };
  }
  if (t > track.duration + 1e-6) {
    return { ...last, t, expired: true, activeCapture: false, canDealDamage: false, canClaimLoot: false };
  }
  if (t <= first.t) {
    return { ...first, t, expired: false, activeCapture: true, canDealDamage: false, canClaimLoot: false };
  }
  if (t >= last.t) {
    return { ...last, t, expired: false, activeCapture: true, canDealDamage: false, canClaimLoot: false };
  }

  let lo = 0, hi = frames.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = frames[lo], b = frames[hi];
  const span = Math.max(1e-6, b.t - a.t);
  const u = (t - a.t) / span;
  return {
    t,
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    z: a.z + (b.z - a.z) * u,
    yaw: a.yaw + (b.yaw - a.yaw) * u,
    pitch: a.pitch + (b.pitch - a.pitch) * u,
    interacting: u < 0.5 ? a.interacting : b.interacting,
    expired: false,
    activeCapture: true,
    canDealDamage: false,
    canClaimLoot: false,
  };
}

/**
 * Create D1 arena supporting BOTH fair comparable modes:
 * - `mode: 'ghost_handoff'`: Round 1 records route to A (can end early); Round 2 syncs with Ghost on A while player holds B for 1.0s.
 * - `mode: 'sequential_solo'`: Fair winnable control on same map & 20s limit — hold A for 1.0s, then run to B and hold B for 1.0s to open door.
 */
export function createGhostArena({ mode = 'ghost_handoff', previousTrack = null } = {}) {
  return {
    mode,
    elapsed: 0,
    paused: false,
    alive: true,
    doorOpen: false,
    doorOpenAt: null,
    timedOut: false,
    syncHoldT: 0,
    seqHoldA: 0,
    seqHoldB: 0,
    seqAComplete: false,
    pointAOccupied: false,
    pointBOccupied: false,
    playerFirstBAt: null,
    syncFeedback: null, // { kind: 'early' | 'late' | 'ghost_too_short' | 'never_reached_b', deltaSec }
    previousTrack,
    currentTrack: createGhostTrack(),
    ghostSample: null,
    metrics: { rerecords: 0, reruns: 0, voluntaryReplayMode: null },
  };
}

export function restartGhostArena(arena, { keepPreviousTrack = true, countAs = null } = {}) {
  const prev = keepPreviousTrack ? arena.previousTrack : null;
  const prevMetrics = { ...arena.metrics };
  if (countAs === 'rerecord') prevMetrics.rerecords++;
  else if (countAs === 'rerun') prevMetrics.reruns++;
  const fresh = createGhostArena({ mode: arena.mode, previousTrack: prev });
  fresh.metrics = prevMetrics;
  Object.assign(arena, fresh);
  return arena;
}

/**
 * Commit Round 1 recording (allowed to finish early without waiting 20s!) into a frozen deep-copied ghost track.
 */
export function commitRoundTrackToGhost(arena) {
  if (!arena || !arena.alive || arena.currentTrack.frames.length < 2) return false;
  const frozen = finalizeGhostTrack(arena.currentTrack);
  if (!frozen) return false;
  arena.previousTrack = frozen;
  return true;
}

export function computeSyncFeedback(arena) {
  const win = arena.previousTrack?.aWindow;
  if (!win || !win.valid || win.dur < D_GHOST_CFG.syncHoldRequiredSec - 1e-6) {
    return { kind: 'ghost_too_short', deltaSec: Number((win?.dur || 0).toFixed(2)) };
  }
  if (arena.playerFirstBAt === null) {
    return { kind: 'never_reached_b', deltaSec: 0 };
  }
  const latestStart = win.end - D_GHOST_CFG.syncHoldRequiredSec;
  if (arena.playerFirstBAt < win.start) {
    return { kind: 'early', deltaSec: Number((win.start - arena.playerFirstBAt).toFixed(2)) };
  }
  if (arena.playerFirstBAt > latestStart) {
    return { kind: 'late', deltaSec: Number((arena.playerFirstBAt - latestStart).toFixed(2)) };
  }
  return { kind: 'window_missed', deltaSec: Number(Math.abs(arena.playerFirstBAt - win.start).toFixed(2)) };
}

export function stepGhostArena(arena, { dt, player }) {
  if (!arena || dt <= 0) return arena;
  if (arena.paused || !arena.alive || arena.doorOpen || arena.timedOut) return arena;

  if (!player || !player.alive) {
    arena.alive = false;
    return arena;
  }

  // Strictly cap step at 20.0s deadline so post-deadline frames can NEVER top up syncHoldT!
  const remainingBeforeDeadline = D_GHOST_CFG.roundDurSec - arena.elapsed;
  const effDt = Math.min(dt, Math.max(0, remainingBeforeDeadline));
  if (effDt <= 1e-9) {
    arena.timedOut = true;
    arena.syncFeedback = computeSyncFeedback(arena);
    return arena;
  }

  arena.elapsed += effDt;
  recordGhostFrame(arena.currentTrack, {
    t: arena.elapsed,
    x: player.x,
    y: player.y ?? 0,
    z: player.z,
    yaw: player.yaw ?? 0,
    pitch: player.pitch ?? 0,
    interacting: Boolean(player.interacting),
  });

  const pOnA = insidePoint(player, D_GHOST_CFG.pointA);
  const pOnB = insidePoint(player, D_GHOST_CFG.pointB);
  if (pOnB && arena.playerFirstBAt === null) arena.playerFirstBAt = arena.elapsed;

  if (arena.mode === 'sequential_solo') {
    arena.pointAOccupied = pOnA;
    arena.pointBOccupied = pOnB;
    if (!arena.seqAComplete) {
      if (pOnA) {
        arena.seqHoldA += effDt;
        if (arena.seqHoldA >= D_GHOST_CFG.syncHoldRequiredSec - 1e-6) arena.seqAComplete = true;
      } else {
        arena.seqHoldA = 0;
      }
    } else if (pOnB) {
      arena.seqHoldB += effDt;
      if (arena.seqHoldB >= D_GHOST_CFG.syncHoldRequiredSec - 1e-6) {
        arena.doorOpen = true;
        arena.doorOpenAt = Number(arena.elapsed.toFixed(4));
      }
    } else {
      arena.seqHoldB = 0;
    }
  } else {
    const ghost = arena.previousTrack ? sampleGhostAtTime(arena.previousTrack, arena.elapsed) : null;
    arena.ghostSample = ghost;
    // ONLY count ghost occupancy when `ghost.activeCapture === true` (within recorded duration)!
    const gOnA = Boolean(ghost && ghost.activeCapture && insidePoint(ghost, D_GHOST_CFG.pointA));
    const gOnB = Boolean(ghost && ghost.activeCapture && insidePoint(ghost, D_GHOST_CFG.pointB));

    arena.pointAOccupied = pOnA || gOnA;
    arena.pointBOccupied = pOnB || gOnB;

    if (arena.pointAOccupied && arena.pointBOccupied) {
      arena.syncHoldT += effDt;
      if (arena.syncHoldT >= D_GHOST_CFG.syncHoldRequiredSec - 1e-6) {
        arena.doorOpen = true;
        arena.doorOpenAt = Number(arena.elapsed.toFixed(4));
      }
    } else {
      arena.syncHoldT = 0;
    }
  }

  if (!arena.doorOpen && arena.elapsed >= D_GHOST_CFG.roundDurSec - 1e-6) {
    arena.timedOut = true;
    if (arena.mode === 'ghost_handoff') arena.syncFeedback = computeSyncFeedback(arena);
  }
  return arena;
}
