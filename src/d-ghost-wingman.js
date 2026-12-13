// ─── PROTOTYPE D: "上一轮的自己是僚机" (GHOST WINGMAN DUAL-POINT SYNC) ────────
// Strictly isolated headless prototype (NEVER stuffed into formal combat flow).
// Records ONLY time, position, pose, and interaction — ghost deals ZERO damage, claims ZERO loot, zero network.

export const D_GHOST_CFG = {
  roundDurSec: 20.0,
  syncHoldRequiredSec: 1.0,
  nodeRadius: 3.5,
  pointA: { id: 'A', x: -16, z: 0 },
  pointB: { id: 'B', x: 16, z: 0 },
  sampleStepSec: 1 / 30,
};

export function createGhostTrack() {
  return { frames: [], duration: 0, finalized: false };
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

export function finalizeGhostTrack(track) {
  if (!track) return null;
  track.finalized = true;
  return track;
}

/**
 * Time-based linear interpolation of a recorded ghost track.
 * Guarantees identical ghost position/pose/interaction at any timestamp across 30/60/120 Hz!
 */
export function sampleGhostAtTime(track, t) {
  if (!track || track.frames.length === 0) return null;
  const frames = track.frames;
  if (t <= frames[0].t) {
    return { ...frames[0], canDealDamage: false, canClaimLoot: false };
  }
  const last = frames[frames.length - 1];
  if (t >= last.t) {
    return { ...last, canDealDamage: false, canClaimLoot: false };
  }
  // Binary search for bracketing frames [lo, hi]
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
    canDealDamage: false,
    canClaimLoot: false,
  };
}

export function createGhostArena({ previousTrack = null } = {}) {
  return {
    elapsed: 0,
    paused: false,
    alive: true,
    doorOpen: false,
    doorOpenAt: null,
    timedOut: false,
    syncHoldT: 0,
    pointAOccupied: false,
    pointBOccupied: false,
    soloTouchedA: false,
    soloTouchedB: false,
    previousTrack,
    currentTrack: createGhostTrack(),
    ghostSample: null,
  };
}

export function restartGhostArena(arena, { keepPreviousTrack = true } = {}) {
  const prev = keepPreviousTrack ? arena.previousTrack : null;
  const fresh = createGhostArena({ previousTrack: prev });
  Object.assign(arena, fresh);
  return arena;
}

export function commitRoundTrackToGhost(arena) {
  // Never overwrite a valid previous ghost with a dead/corrupt run!
  if (!arena || !arena.alive || arena.currentTrack.frames.length < 2) return false;
  arena.previousTrack = finalizeGhostTrack(arena.currentTrack);
  return true;
}

function insidePoint(entity, pt) {
  if (!entity) return false;
  return Math.hypot(entity.x - pt.x, entity.z - pt.z) <= D_GHOST_CFG.nodeRadius;
}

/**
 * Step the 20s Dual-Point Sync Arena.
 * - Pause freezes BOTH round elapsed timer and ghost playback.
 * - Death halts round cleanly without corrupting previous ghost.
 * - Simultaneous occupancy of Point A & Point B for 1.0s opens the door.
 */
export function stepGhostArena(arena, { dt, player }) {
  if (!arena || dt <= 0) return arena;
  if (arena.paused || !arena.alive || arena.doorOpen || arena.timedOut) return arena;

  if (!player || !player.alive) {
    arena.alive = false;
    return arena;
  }

  arena.elapsed += dt;
  recordGhostFrame(arena.currentTrack, {
    t: arena.elapsed,
    x: player.x,
    y: player.y ?? 0,
    z: player.z,
    yaw: player.yaw ?? 0,
    pitch: player.pitch ?? 0,
    interacting: Boolean(player.interacting),
  });

  const ghost = arena.previousTrack ? sampleGhostAtTime(arena.previousTrack, arena.elapsed) : null;
  arena.ghostSample = ghost;

  const pOnA = insidePoint(player, D_GHOST_CFG.pointA);
  const pOnB = insidePoint(player, D_GHOST_CFG.pointB);
  const gOnA = insidePoint(ghost, D_GHOST_CFG.pointA);
  const gOnB = insidePoint(ghost, D_GHOST_CFG.pointB);

  if (pOnA) arena.soloTouchedA = true;
  if (pOnB) arena.soloTouchedB = true;

  arena.pointAOccupied = pOnA || gOnA;
  arena.pointBOccupied = pOnB || gOnB;

  if (arena.pointAOccupied && arena.pointBOccupied) {
    arena.syncHoldT += dt;
    if (arena.syncHoldT >= D_GHOST_CFG.syncHoldRequiredSec - 1e-6) {
      arena.doorOpen = true;
      arena.doorOpenAt = Number(arena.elapsed.toFixed(4));
    }
  } else {
    arena.syncHoldT = 0;
  }

  if (!arena.doorOpen && arena.elapsed >= D_GHOST_CFG.roundDurSec - 1e-6) {
    arena.timedOut = true;
  }
  return arena;
}
