// SD GUNDAM NIGHT RAID — Hardcore Night-Raid Combat Proving Ground (`combat-demo.html`)
// Shares our zero-dependency WebGL 2 HDR Engine (`gl-engine.js`), 7 real `.glb` mecha kits (`modular-mecha.js`),
// climbable 3D Mesa Plateaus (`world-meshes.js`), and procedural Web Audio (`audio.js`) to demonstrate:
//  1. AAA Depth-Softened FBM Volumetric Smoke (lit by 24 point lights) & Blackbody Fireballs
//  2. Optical Screen-Space Shockwave Refraction Distortion (EMP / HE Blasts)
//  3. True Climbable 3D High-Ground Desert Mesas + Live Altitude Meter
//  4. Zero-Lock AC6-Style 5-Way Simultaneous Warfare (Autocannon + HE Cannon + Bead-Smoke Missiles + Intercept Drones + EXVS Melee/EMP)
//  5. High-Mobility 3v3 Squad AI (Drift Skating, Mesa High-Ground Capture, Smoldering Persistent Wreckages)

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4Ortho, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ,
  projectPoint, clamp, wrapAngle,
} from './math.js';
import { createGLEngine } from './gl-engine.js?v=trailer1';
import { createAudio } from './audio.js';
import { createSDAssets } from './sd-models.js';
import { createWorldMeshes } from './world-meshes.js?v=phx_vfx1';
import { loadGLB } from './glb-loader.js';
import { drawCombatDemoHud } from './combat-demo-hud.js?v=c2_v1';
import { evalMeleePose, evalIaidoChargePose, MELEE_MOVE_META, evalWeaponSwapPose, getMeleeWeightClass } from './melee-poses.js?v=sword1';
import { SD_WEAPON_CATALOG, WEAPON_ELEMENTS, createElementalWeaponVFX, xformLocalPt } from './weapon-pack.js?v=clean1';
import {
  loadSavedLoadout, computeLoadoutStats, unlockRandomCrimsonPart, createHQMechaRenderer, makeWingedHeroColors, WEAPON_RARITY_PRESETS,
  ALLY_LOADOUT_A, ALLY_LOADOUT_B, ENEMY_GRUNT_LOADOUT_A, ENEMY_GRUNT_LOADOUT_B,
  ENEMY_CRIMSON_BOSS_LOADOUT, ENEMY_PHOENIX_BOSS_LOADOUT, ENEMY_BLACKGOLD_BOSS_LOADOUT,
} from './custom-loadout.js?v=trailer4';
import { DIFFICULTY_PRESETS, MECHA_MODULES, TACTICAL_CHIPS, LABYRINTH_ROOMS } from './labyrinth-data.js?v=p0_fix2';
import { loadTuning } from './game-config.js?v=boss2';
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
  REDLINE_B_CFG,
  createRedlineState,
  resetRedlineState,
  armRedlineVentIntent,
  clearRedlineVentIntent,
  shouldPausePassiveBoostRegen,
  stepRedlineState,
  tryConsumeRedlineVent,
  shouldEnemyAIStep,
} from './proto-mechanics.js?v=p0_fix9';
import {
  C1_CFG,
  createDiveTrace,
  recordDiveSample,
  finalizeSkyRunway,
  stepSkyRunways,
  clearSkyRunways,
  createSkyFlightState,
  resetSkyFlightState,
  tryLaunchSkyRunway,
  stepSkyRunwayFlight,
} from './c1-sky-runway.js?v=c1_v1';
import {
  computeRangedAim,
  resolveSplashDamageMeta,
  segmentHitsTarget,
} from './c2-ranged-diag.js?v=c2_v1';
import {
  D_GHOST_CFG,
  createGhostArena,
  restartGhostArena,
  commitRoundTrackToGhost,
  stepGhostArena,
} from './d-ghost-wingman.js?v=d1_v1';

let tuning = loadTuning();
const isLabEmbed = new URLSearchParams(window.location.search).get('lab') === '1';
const isTrailerMode = new URLSearchParams(window.location.search).get('trailer') === '1';
let protoMode = resolveInitialProtoMode({ search: window.location.search, isLabEmbed });
let trialOpeningPending = false;
let trialOpeningT = 0;
let blindTrialMeta = null;
let trialActionLoggedRound = -1;
let trialFirstInputSeen = false;
let c1SkyRunwayOn = false;
let c1ChallengeT = 0;
let c1FirstDivePending = false;
let c1FirstDiveT = 0;
let c1DiveSeq = 0;
let skyRunways = [];
let d1Arena = null;
let d1Active = false;
let d1SavedFreezeDummy = true;

function emitTrialEvent(event) {
  if (isLabEmbed && blindTrialMeta && window.parent && window.parent !== window) {
    window.parent.postMessage({
      type: 'trial_event',
      sessionId: blindTrialMeta.sessionId,
      roundId: blindTrialMeta.roundId,
      stage: blindTrialMeta.stage,
      mode: blindTrialMeta.mode,
      event,
    }, '*');
  }
}

function sendLabStateAck() {
  if (isLabEmbed && window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'proto_mode_ack', mode: protoMode }, '*');
    window.parent.postMessage({ type: 'lab_state_ack', mode: protoMode, freezeDummy: labFreezeDummy }, '*');
  }
}
if (isTrailerMode) {
  const drw = document.getElementById('demo-drawer');
  if (drw) drw.style.display = 'none';
}
let labFreezeDummy = false;
window.addEventListener('storage', (e) => {
  if (e.key === 'sdg_tuning_v1') tuning = loadTuning();
});

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');

const ARENA_W = 180;
const ARENA_H = 150;
const engine = createGLEngine(glCanvas, ARENA_W, ARENA_H);
const audio = createAudio();
const gl = engine.gl;
const assets = createSDAssets(gl);
const worldMeshes = createWorldMeshes(gl);
const hqRenderer = createHQMechaRenderer(gl);
const elemVfx = createElementalWeaponVFX();

// ─── LIVE FEATURE TOGGLE SETTINGS (Controlled by [T] Drawer!) ────────────────
const settings = {
  cameraMode: 'side38', // Default 44° Video-Matched Tactical Overhead (with Always-On Auto-Lock! [V] cycles 44° -> 56° -> EXVS -> 28°)
  aaaVolumetricVfx: true,
  shockwaveDistortion: true,
  battleMode: 'solo', // Pure Solo Hardcore (ZERO AI wingmen by default!)
  minimalHud: true,
  visualStyle: 'anime', // 'anime' (二次元燃向) | 'hardcore' (视频冷峻军工风)
  realtimeShadows: true,
};

// Load Player's saved 12-slot build + 4-channel custom paint + 13-weapon selection + elemental enchantment!
const playerSaved = loadSavedLoadout();
const playerStats = computeLoadoutStats(playerSaved.build);
hqRenderer.ensureWeaponLoaded(playerSaved.build.rifleId);
hqRenderer.ensureWeaponLoaded(playerSaved.build.cannonId);
hqRenderer.ensureWeaponLoaded(playerSaved.build.meleeId);
hqRenderer.ensureWeaponLoaded(playerSaved.build.weapon);
let modularReady = false;
hqRenderer.whenReady().then(() => { modularReady = true; }).catch(() => { modularReady = true; });

// High-detail sculpted basalt environment .glb assets (fallback seamlessly to worldMeshes during <20ms load)
const envGlb = { mesa: null, rock: null };
loadGLB(gl, './assets/models/env/mesa_plateau.glb').then((m) => { envGlb.mesa = m.groups.all; }).catch(() => {});
loadGLB(gl, './assets/models/env/cover_rock.glb').then((m) => { envGlb.rock = m.groups.all; }).catch(() => {});

// 《夜袭奇境 v1》5 High-Detail Enemy & Interactive Prop .glb Assets (Seamless fallback to procedural worldMeshes!)
const labGlb = {
  barrel: null,
  pylon: null,
  hound: null,
  bastion: null,
  warlord: null,
};
const classifyLabMech = (nodeName) => {
  const n = (nodeName || '').toLowerCase();
  if (n.includes('arm_r') || n.includes('weapon')) return 'arm_r';
  if (n.includes('arm_l')) return 'arm_l';
  if (n.includes('torso') || n.includes('head')) return 'torso';
  return 'legs';
};
loadGLB(gl, './assets/models/labyrinth/energy_barrel.glb').then((m) => { labGlb.barrel = m; }).catch(() => {});
loadGLB(gl, './assets/models/labyrinth/shield_pylon.glb').then((m) => { labGlb.pylon = m; }).catch(() => {});
loadGLB(gl, './assets/models/labyrinth/skirmisher_hound.glb').then((m) => { labGlb.hound = m; }).catch(() => {});
loadGLB(gl, './assets/models/labyrinth/bastion_elite.glb', { classify: (_g, nm) => classifyLabMech(nm) }).then((m) => { labGlb.bastion = m; }).catch(() => {});
// Keep Room 4 Boss using the user's finely-crafted modular HQ Crimson Sovereign (2.15x scale) instead of warlord_boss.glb!

let lootToastTimer = null;
function showLootToast(drop) {
  const el = document.getElementById('loot-toast');
  const txt = document.getElementById('loot-toast-text');
  if (!el || !txt) return;
  txt.textContent = drop.alreadyComplete
    ? `🏆 击破赤曜领主！${drop.label}`
    : `🏆 击破赤曜领主！解锁新赤曜部件：【${drop.label}】(${drop.unlockedCount}/${drop.totalCount})`;
  el.classList.add('show');
  if (lootToastTimer) clearTimeout(lootToastTimer);
  lootToastTimer = setTimeout(() => el.classList.remove('show'), 9000);
}

// ─── CLIMBABLE 3D MESA PLATEAUS & DESERT COVER PROPS (Dynamic per Labyrinth Room!) ──
let MESAS = LABYRINTH_ROOMS.room1_outpost.mesas.map((m) => ({ ...m }));

const ROCK_PROPS = [
  { x: 24,  z: 28,  r: 3.4, h: 3.2, mesh: 'rockS', yaw: 0.6 },
  { x: -52, z: -22, r: 4.8, h: 5.2, mesh: 'rockM', yaw: 1.9 },
  { x: 54,  z: 18,  r: 4.8, h: 5.2, mesh: 'rockM', yaw: 3.2 },
  { x: 16,  z: -48, r: 3.4, h: 3.2, mesh: 'rockS', yaw: 4.8 },
  { x: -24, z: 42,  r: 4.6, h: 5.0, mesh: 'rockM', yaw: 2.3 },
];

function sampleGroundHeight(x, z, curY) {
  let floorY = 0;
  for (const m of MESAS) {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d <= m.topR + 0.55 && curY >= m.height - 1.35) {
      floorY = Math.max(floorY, m.height);
    }
  }
  return floorY;
}

function resolveTerrainCollisions(entity) {
  // Arena soft boundary clamp
  const limX = ARENA_W * 0.45, limZ = ARENA_H * 0.44;
  entity.x = clamp(entity.x, -limX, limX);
  entity.z = clamp(entity.z, -limZ, limZ);

  // Climbable 3D Mesas: solid wall when below rim; walkable flat top when above rim!
  for (const m of MESAS) {
    const dx = entity.x - m.x, dz = entity.z - m.z;
    const d = Math.hypot(dx, dz) || 0.001;
    if (entity.y < m.height - 1.15) {
      const minD = m.wallR + entity.radius;
      if (d < minD) {
        entity.x = m.x + (dx / d) * minD;
        entity.z = m.z + (dz / d) * minD;
      }
    }
  }
  // Low cover rocks
  for (const r of ROCK_PROPS) {
    if (entity.y >= r.h + 0.2) continue;
    const dx = entity.x - r.x, dz = entity.z - r.z;
    const d = Math.hypot(dx, dz) || 0.001;
    if (d < r.r + entity.radius) {
      entity.x = r.x + (dx / d) * (r.r + entity.radius);
      entity.z = r.z + (dz / d) * (r.r + entity.radius);
    }
  }
}

function projectileHitsTerrain(px, py, pz) {
  if (py <= 0.15) return { hit: true, y: 0.15 };
  for (const m of MESAS) {
    const d = Math.hypot(px - m.x, pz - m.z);
    if (d < m.wallR && py < m.height) return { hit: true, y: Math.min(py, m.height) };
  }
  for (const r of ROCK_PROPS) {
    if (Math.hypot(px - r.x, pz - r.z) < r.r && py < r.h) return { hit: true, y: py };
  }
  return { hit: false, y: py };
}

// ─── STATE CONTAINERS ────────────────────────────────────────────────────────
const projMat = mat4Create();
const viewMat = mat4Create();
const vpMat = mat4Create();
const lightProjMat = mat4Create();
const lightViewMat = mat4Create();
const lightVpMat = mat4Create();
const mRoot = mat4Create();
const mTorso = mat4Create();
const mPart = mat4Create();
const mWorld = mat4Create();

const cam = {
  x: 0, y: 0, z: 0,
  orbitYaw: 0,
  pos: [0, 68, 42],
  right: [1, 0, 0],
  up: [0, 1, 0],
  shakeX: 0, shakeZ: 0, shakeMag: 0,
  zoomPunch: 0,
};

const input = {
  up: false, down: false, left: false, right: false,
  hover: false, attackHeld: false, attackQueued: false,
  dashQueued: false,
  missileQueued: false, droneQueued: false, empQueued: false, reloadQueued: false,
};

let mechs = [];
let player = null;
let lockedId = -1;
let lockMode = 'locked'; // 'locked' | 'free' (P0-01: N enters 'free' mode and NEVER auto-relocks!)
let roomGraceT = 0;      // P0-05: 2s opening observation grace in N1 Room 1 (cancelled on move/attack)
let projectiles = [];
let missiles = [];
let drones = [];
let slashes = [];
let hitCrosses = [];   // Razor-sharp anime X-cross slash flashes at exact melee blade impact points!
let swordWaves = [];   // Flying 3D elemental sword-qi crescent waves & ground-splitting fissures!
let arcBolts = [];     // Crisp 3D jagged lightning arcs leaping along lightning slashes, waves & impacts!
let afterimages = [];  // Translucent 3D holographic mecha afterimages (Flash-Step & Execution!)
let smokes = [];       // AAA lit FBM volumetric smoke / sand dust / bead missile smoke / wreckage soot
let fireballs = [];    // AAA blackbody volumetric fireballs
let sparks = [];       // Bright metallic ricochets & velocity-stretched blast sparks
let debris = [];       // 3D tumbling physical armor plate shards with ground bounce!
let rings = [];        // Ground/air EMP & shockwave rings
let shockwaves = [];   // Optical screen-space refraction rings passed to COMPOSITE_FS
let bossBeams = [];    // Active Boss mega sniper beams & ground warning zones
let fireZones = [];    // Star Phoenix burning ground fire trails (force [Shift] hover or Mesa high ground!)
let activeBossType = 'phoenix'; // 'phoenix' | 'blackgold' | 'crimson'
let bossPilotMode = false;      // Tuning Lab: Player directly pilots Star Phoenix / BlackGold Wing against an immortal dummy!
let barrels = [];      // Labyrinth v1: Explosive Energy Barrels (shoot/slash to blast & stagger enemies!)
let pylons = [];       // Labyrinth v1: Shield Generator Pylons & Destructible Boss Cover Pillars!
let echoStrikes = [];  // Phantom Echo delayed afterimage slash triggers (phantom_echo chip!)
let wreckages = [];    // Persistent destroyed mech hulks emitting rising black smoke!
let popups = [];
let lights = [];

// ─── 《夜袭奇境 v1》ROGUELIKE LABYRINTH RUN STATE ─────────────────────────────
const lab = {
  difficulty: 'N1',
  roomId: 'room1_outpost',
  roomNum: 1,
  roomName: 'ROOM 1/4 · 前哨突围战',
  sp: 0,
  bonusSp: 0,
  greedyWaves: 0,
  modules: { weapon: 0, propulsion: 0, defense: 0, firecontrol: 0 },
  chips: new Set(),
  exitOpen: false,
  exitX: 44,
  exitZ: -28,
  exitHoldT: 0,
  exitNeed: 0.8,
  safeTimer: 32,
  reinforceT: 10.0,
  orbital: {
    active: false,
    phase: 'cooldown', // 'cooldown' | 'track' | 'lock' | 'fire'
    t: 0,
    strikeCount: 0,
    tx: 0,
    tz: 0,
    beamLife: 0,
    beamMax: 0.48,
    intervals: [7.0, 5.0, 3.5, 2.2, 1.3],
  },
  hangarOpen: false,
  pendingChips: [],
  pickedChip: false,
  parryBadgeT: 0,
  evadeBadgeT: 0,
};

let time = 0;
let hitstop = 0;
let hitstopJitter = 0;
let slowMo = 0;
let chroma = 0;
let screenFlash = 0;
let decalFadeT = 0;
let nextId = 1;
let killCount = 0;
let waveRespawnT = 0;
let fpsSmooth = 60;
let viewW = 1280, viewH = 720;

const mission = {
  phase: 1,
  maxPhase: 3,
  state: 'active', // 'active' | 'transition' | 'victory' | 'defeat'
  transitionT: 0,
  elapsed: 0,
  kills: 0,
  executions: 0,
  shieldBreaks: 0,
  bannerText: '',
  bannerSub: '',
  bannerT: 0,
  bannerCol: '#7ef4ff',
  lastDrop: null,
};

function setMissionBanner(text, sub = '', col = '#7ef4ff', dur = 3.2) {
  mission.bannerText = text;
  mission.bannerSub = sub;
  mission.bannerCol = col;
  mission.bannerT = dur;
}

function resupplyPlayer(rifleAdd = 0, heAdd = 0, misAdd = 0, label = '') {
  if (!player || !player.alive) return;
  if (rifleAdd > 0) player.reserveAmmo = Math.min(240, player.reserveAmmo + rifleAdd);
  if (heAdd > 0) player.heReserve = Math.min(20, player.heReserve + heAdd);
  if (misAdd > 0) player.missiles = Math.min(player.maxMissiles, player.missiles + misAdd);
}

function hideMissionModal() {
  const m = document.getElementById('mission-modal');
  if (m) m.classList.remove('show');
}

function showMissionModal(victory, drop = null) {
  const m = document.getElementById('mission-modal');
  if (!m) return;
  const hpPct = player ? Math.max(0, player.hp / Math.max(1, player.maxHp)) : 0;
  let rank = 'B';
  if (victory) {
    if (mission.elapsed < 125 && hpPct >= 0.45) rank = 'S';
    else if (mission.elapsed < 200) rank = 'A';
  } else {
    rank = 'F';
  }
  const mins = Math.floor(mission.elapsed / 60);
  const secs = Math.floor(mission.elapsed % 60);
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  document.getElementById('mm-title').textContent = victory ? 'MISSION COMPLETE // 高地攻坚制压成功' : 'MISSION FAILED // 机体大破';
  document.getElementById('mm-title').style.color = victory ? '#7ef4ff' : '#ff5a4a';
  const rkEl = document.getElementById('mm-rank');
  rkEl.textContent = rank;
  rkEl.style.color = rank === 'S' ? '#ffe45e' : rank === 'A' ? '#7ef4ff' : rank === 'B' ? '#b8d8ee' : '#ff5a4a';

  document.getElementById('mm-stats').innerHTML = `
    <div>作战用时 <b>${timeStr}</b></div>
    <div>剩余装甲 <b>${Math.round(hpPct * 100)}%</b></div>
    <div>击毁敌机 <b>${mission.kills}</b></div>
    <div>能量破盾 <b>${mission.shieldBreaks}</b></div>
    <div>破防处决 <b>${mission.executions}</b></div>
    <div>剩余备弹 <b>${player ? player.ammo + player.reserveAmmo : 0} / ${player ? player.heAmmo + player.heReserve : 0}</b></div>
  `;

  const lootBox = document.getElementById('mm-loot');
  if (victory && drop) {
    lootBox.style.display = 'block';
    lootBox.innerHTML = drop.alreadyComplete
      ? `🏆 全套赤曜核心部件已集齐！可回机库自由搭配涂色。`
      : `🏆 战利品解锁：【<b>${drop.label}</b>】 (${drop.unlockedCount}/${drop.totalCount})`;
  } else if (victory && lab.isDebugRun) {
    lootBox.style.display = 'block';
    lootBox.innerHTML = '🧪 演武/调试局 · 不写入正式机库收藏与战利品进度';
  } else {
    lootBox.style.display = 'none';
  }
  m.classList.add('show');
}

// ─── ENTITY FACTORIES ────────────────────────────────────────────────────────
function makeMech(cfg) {
  return {
    id: nextId++,
    team: cfg.team, // 'player' | 'enemy'
    isPlayer: !!cfg.isPlayer,
    name: cfg.name || 'UNIT',
    isBoss: !!cfg.isBoss,
    loadout: cfg.loadout,
    stats: cfg.stats || computeLoadoutStats(cfg.loadout?.build),
    x: cfg.x, y: cfg.y ?? 0.9, z: cfg.z,
    prevX: cfg.x, prevZ: cfg.z,
    vx: 0, vy: 0, vz: 0,
    moveYaw: cfg.yaw ?? 0, aimYaw: cfg.yaw ?? 0,
    bank: 0, pitch: 0, legSweep: 0, wingOpen: 0.4,
    walkPhase: 0, walkBlend: 0, isBraking: false, brakeT: 0, boostDir: 1,
    squat: 0, squatVel: 0, crouchT: 0, wasGrounded: true, wasHovering: false,
    fireAimT: 0, recoilKick: 0, heldFirearm: 'rifle', muzzlePos: null,
    handMat: null,
    heldSlot: (() => {
      const fam = SD_WEAPON_CATALOG[cfg.loadout?.build?.weapon]?.family;
      if (fam === 'cannon') return 'cannon';
      if (fam === 'saber' || fam === 'halberd') return 'melee';
      return 'rifle';
    })(),
    activeWpnId: cfg.loadout?.build?.weapon || cfg.loadout?.build?.rifleId || 'rifle_01',
    swapT: 0, swapDur: 0.26, swapToKind: 'rifle', swapFromWpn: null, swapLatched: true,
    hp: cfg.hp ?? 1000, maxHp: cfg.hp ?? 1000, hpTrail: cfg.hp ?? 1000, hpTrailDelay: 0,
    shield: cfg.shield ?? 0, maxShield: cfg.maxShield ?? cfg.shield ?? 0,
    stagger: 0, maxStagger: cfg.isBoss ? 360 : (cfg.role === 'bastion' ? 200 : 145), staggeredT: 0, staggerMaxT: 3.4, staggerSparkT: 0, chillT: 0, chillFxT: 0, burnT: 0, burnTickT: 0, burnOwner: null,
    boost: cfg.maxBoost ?? 100, maxBoost: cfg.maxBoost ?? 100,
    // Finite tactical ammo (resupplied via melee kills, stagger executions, and phase airdrops!)
    ammo: 30, maxAmmo: 30, reserveAmmo: 150, reloadT: 0, reloadDur: 1.25,
    heAmmo: 4, maxHeAmmo: 4, heReserve: 12, heCd: 0, heReloadT: 0, heReloadDur: 1.85,
    missiles: 12, maxMissiles: 12, missileCd: 0, missileRegenT: 0,
    droneEnergy: 40, maxDroneEnergy: 40, droneCd: 0,
    empCd: 0, empMaxCd: cfg.empMaxCd ?? 4.5,
    fireCd: 0, dashT: 0, dashCd: 0, iframeT: 0,
    meleeT: 0, meleeDur: 0.30, meleeStep: 0, meleeMove: 'combo_1', meleeCancelAt: 0.78, meleeWindowT: 0,
    meleeRecoverCd: 0, meleeHitsTaken: 0, meleeHitsDecayT: 0,
    meleeEventsDone: 0, meleeTargetId: -1, meleeYaw: cfg.yaw ?? 0,
    iaidoHoldT: 0, iaidoCharging: false, iaidoCharge: 0, iaidoChimed: false,
    dashMeleeWindowT: 0,
    muzzleT: 0, muzzleCol: [2.6, 1.9, 0.75], recoilT: 0, flashT: 0,
    flinchT: 0, flinchDur: 0.20, flinchPitch: 0, flinchRoll: 0,
    trackT: 0, dustT: 0, thrusterTrail: [],
    // AI High-Mobility Tactical Brain + Boss Telegraph State Machine
    aiStateT: 0.5 + Math.random() * 1.4,
    aiStrafe: Math.random() < 0.5 ? 1 : -1,
    aiTargetMesa: cfg.startMesa || null,
    aiWantHighGround: Math.random() < 0.55,
    aiBurstLeft: 0, aiBurstGap: 0.6 + Math.random() * 0.9,
    bossPhase: 1,
    bossType: cfg.bossType || 'crimson',
    bossAct: null, // null | 'sniper_charge' | 'leap_slam' | 'parry_cleave' | 'phoenix_fan' | 'phoenix_dive' | 'phoenix_corona_charge' | 'phoenix_rain' | 'bg_blink_iaido' | 'bg_double_iaido' | 'bg_sweep_beam'
    bossActT: 0, bossActDur: 1.15, bossActYaw: 0, bossActTx: 0, bossActTz: 0, bossSpecCd: 2.8,
    weakpointOpen: false, parryChain: 0, iaidoLeft: 0, diveLeft: 0, sweepYaw0: 0, sweepYaw1: 0, sweepHitCd: 0, labForceAct: false,
    parryWinT: 0,
    parryActiveWindow: 0.28,
    parryBurned: false,
    parryFlashCueDone: false,
    bossActSeq: 0,
    parrySeq: 0,
    evadeConsumedActKey: null,
    momentumState: createMomentumState(),
    redlineState: createRedlineState(),
    skyFlight: createSkyFlightState(),
    dashJustEnded: false,
    hitArenaWall: false,
    evadeBuffT: 0,
    shieldBreakBuffT: 0,
    iaidoPerfectT: 0,
    role: cfg.role || 'grunt',
    dryClickT: 0,
    scale: cfg.scale ?? 1.06, radius: cfg.isBoss ? (cfg.bossType === 'crimson' ? 2.35 : 1.65) : (cfg.role === 'bastion' ? 1.85 : cfg.role === 'hound' ? 1.15 : 1.35), alive: true,
  };
}

function applyLabyrinthModulesToPlayer() {
  if (!player || !player.loadout?.build) return;
  const b = player.loadout.build;
  const mods = lab.modules;

  // 1. Weapon Module (Lv.0 -> Lv.4: visibly upgrades 3D rifles, cannons & sabers up to 6.4m Odachi!)
  const wLv = clamp(mods.weapon, 0, 4);
  const rSeq = ['rifle_01', 'rifle_02', 'rifle_03', 'rifle_04', 'rifle_04'];
  const cSeq = ['cannon_01', 'cannon_02', 'cannon_03', 'cannon_04', 'cannon_04'];
  const mSeq = ['saber_01', 'saber_02', 'saber_03', 'saber_04', 'long_saber'];
  b.rifleId = rSeq[wLv];
  b.cannonId = cSeq[wLv];
  b.meleeId = mSeq[wLv];
  if (player.heldSlot === 'rifle') { b.weapon = b.rifleId; player.activeWpnId = b.rifleId; }
  else if (player.heldSlot === 'cannon') { b.weapon = b.cannonId; player.activeWpnId = b.cannonId; }
  else { b.weapon = b.meleeId; player.activeWpnId = b.meleeId; }
  hqRenderer.ensureWeaponLoaded(b.rifleId);
  hqRenderer.ensureWeaponLoaded(b.cannonId);
  hqRenderer.ensureWeaponLoaded(b.meleeId);

  // 2. Propulsion Module (Lv.2 visibly equips Crimson Crystal Wings + Backpack!)
  if (mods.propulsion >= 2) {
    b.backpack = 'crimson';
    b.wings = 'crimson';
  }
  // 3. Defense Module (Lv.2 visibly equips Crimson Arm Shield!)
  if (mods.defense >= 2) {
    b.shield = 'crimson';
  }

  // Recompute balanced stats — TRUE Lv.0 Recruit baseline so Room 1 feels tense & SP upgrades feel earned!
  const baseStats = computeLoadoutStats(b);
  baseStats.meleeDmgMul = 0.58 + wLv * 0.11;
  baseStats.rangedDmgMul = 0.72 + wLv * 0.10;
  baseStats.cannonDmgMul = 0.78 + wLv * 0.10;
  baseStats.staggerMul = 0.72 + wLv * 0.08;
  player.stats = baseStats;

  const newMaxBoost = Math.round(100 + mods.propulsion * 30);
  player.maxBoost = newMaxBoost;
  player.boost = Math.min(newMaxBoost, player.boost + 25);

  const newMaxHp = Math.round(780 + mods.defense * 220);
  const hpGain = Math.max(0, newMaxHp - player.maxHp);
  player.maxHp = newMaxHp;
  player.hp = Math.min(newMaxHp, player.hp + hpGain);

  const ammoMul = 1 + (mods.firecontrol >= 1 ? 0.35 : 0);
  player.maxMissiles = 12 + (mods.firecontrol >= 1 ? 6 : 0);
  player.reserveAmmo = Math.min(Math.round(240 * ammoMul), Math.max(player.reserveAmmo, Math.round(150 * ammoMul)));
  player.heReserve = Math.min(Math.round(20 * ammoMul), Math.max(player.heReserve, Math.round(12 * ammoMul)));
}

function spawnLabyrinthEnemy(ec) {
  const diff = DIFFICULTY_PRESETS[lab.difficulty] || DIFFICULTY_PRESETS.N1;
  const mesaObj = ec.onMesa !== undefined ? MESAS[ec.onMesa] : null;
  const sx = ec.x;
  const sz = ec.z;
  const sy = mesaObj ? (mesaObj.height + 0.9) : 1.0;

  let cfg;
  if (ec.role === 'warlord_boss') {
    const bType = activeBossType || 'phoenix';
    let bLoadout = bType === 'phoenix'
      ? ENEMY_PHOENIX_BOSS_LOADOUT
      : bType === 'blackgold'
        ? ENEMY_BLACKGOLD_BOSS_LOADOUT
        : ENEMY_CRIMSON_BOSS_LOADOUT;
    if (isTrailerMode && bLoadout?.colors?.weapon) {
      bLoadout = {
        ...bLoadout,
        colors: { ...bLoadout.colors, weapon: { ...bLoadout.colors.weapon, scale: [1.02, 1.02, 1.06], legendaryFx: false } },
      };
    }
    const bName = bType === 'phoenix'
      ? 'STAR PHOENIX // 星焰凤凰'
      : bType === 'blackgold'
        ? 'BLACKGOLD BLADE // 黑金悬臂翼'
        : 'CRIMSON SOVEREIGN // 赤曜领主';
    const bScale = bType === 'crimson' ? 1.35 : 1.12;
    if (bLoadout?.build) {
      hqRenderer.ensureWeaponLoaded(bLoadout.build.weapon);
      hqRenderer.ensureWeaponLoaded(bLoadout.build.rifleId);
      hqRenderer.ensureWeaponLoaded(bLoadout.build.cannonId);
      hqRenderer.ensureWeaponLoaded(bLoadout.build.meleeId);
    }
    cfg = {
      name: bName, role: 'warlord_boss', isBoss: true, bossType: bType,
      loadout: bLoadout,
      x: sx, y: sy + (bType === 'phoenix' ? 6.5 : 4.5), z: sz, yaw: 0.1,
      hp: tuning.bossHp ?? diff.bossHp, shield: tuning.bossShield ?? diff.bossShield,
      scale: bScale, startMesa: mesaObj,
    };
  } else if (ec.role === 'bastion') {
    cfg = {
      name: 'BASTION-ELITE', role: 'bastion',
      loadout: ENEMY_GRUNT_LOADOUT_B,
      x: sx, y: sy + 5, z: sz, yaw: 0.2,
      hp: Math.round((ec.hp || 820) * diff.enemyHpMul),
      shield: Math.round((ec.shield || 480) * diff.enemyHpMul),
      scale: 1.56, startMesa: mesaObj,
    };
  } else if (ec.role === 'samurai') {
    cfg = {
      name: 'SAMURAI-ELITE', role: 'samurai',
      loadout: ENEMY_CRIMSON_BOSS_LOADOUT,
      x: sx, y: sy + 5, z: sz, yaw: -0.3,
      hp: Math.round((ec.hp || 740) * diff.enemyHpMul),
      shield: Math.round((ec.shield || 300) * diff.enemyHpMul),
      scale: 1.24, startMesa: mesaObj,
    };
  } else if (ec.role === 'hound') {
    cfg = {
      name: 'SKIRMISHER', role: 'hound',
      loadout: ENEMY_GRUNT_LOADOUT_A,
      x: sx, y: sy, z: sz, yaw: 0.4,
      hp: Math.round((ec.hp || 310) * diff.enemyHpMul),
      shield: 0,
      scale: 0.95, startMesa: null,
    };
  } else {
    cfg = {
      name: 'VANGUARD-GRUNT', role: 'grunt',
      loadout: Math.random() < 0.5 ? ENEMY_GRUNT_LOADOUT_A : ENEMY_GRUNT_LOADOUT_B,
      x: sx, y: sy + 3, z: sz, yaw: -0.4,
      hp: Math.round((ec.hp || 480) * diff.enemyHpMul),
      shield: Math.round((ec.shield || 200) * diff.enemyHpMul),
      scale: 1.06, startMesa: mesaObj,
    };
  }
  const nm = makeMech({ team: 'enemy', ...cfg });
  mechs.push(nm);
  spawnShockwave(sx, Math.max(0.8, sampleGroundHeight(sx, sz, sy) + 0.5), sz, cfg.isBoss ? 14 : 7, 0.018, [0.55, 1.9, 2.6], 0.30, false, 0.4, false);
  return nm;
}

function detonateBarrel(b, attacker) {
  if (!b || !b.alive) return;
  b.alive = false;
  spawnHardcoreExplosion(b.x, b.y + 0.8, b.z, true);
  for (const m of mechs) {
    if (!m.alive) continue;
    const d = Math.hypot(m.x - b.x, m.z - b.z);
    if (d <= 11.5 + m.radius) {
      const falloff = 1 - (d / (12.5 + m.radius)) * 0.45;
      const isFoe = m.team === 'enemy';
      const dmg = Math.round((isFoe ? 280 : 65) * falloff);
      damageMech(m, dmg, attacker || player, {
        kx: ((m.x - b.x) / (d || 1)) * 28,
        kz: ((m.z - b.z) / (d || 1)) * 28,
        staggerDmg: isFoe ? Math.round(115 * falloff) : 15,
        isHeavy: true, weaponKind: 'cannon', element: 'fire',
        hitX: m.x, hitY: m.y + 1.2, hitZ: m.z,
      });
    }
  }
  // Chain-detonate any adjacent barrel within 10m!
  for (const other of barrels) {
    if (other.alive && other.id !== b.id && Math.hypot(other.x - b.x, other.z - b.z) < 10.5) {
      setTimeout(() => detonateBarrel(other, attacker), 140);
    }
  }
}

function damagePylon(py, dmg, attacker) {
  if (!py || !py.alive) return;
  py.hp -= dmg;
  spawnSparks(py.x, py.y + 2.2, py.z, 8, [0.42, 2.1, 2.8], 18, true);
  if (py.hp <= 0) {
    py.alive = false;
    spawnHardcoreExplosion(py.x, py.y + 1.4, py.z, false);
    spawnArmorDebris(py.x, py.y + 2.0, py.z, 10, [0.35, 0.85, 1.0], 0, 0, 18);
    if (py.kind === 'shield_gen') {
      // Breaking a Shield Generator Pylon shocks nearby shielded enemies!
      for (const e of getEnemiesOf('player')) {
        if (Math.hypot(e.x - py.x, e.z - py.z) < 34) {
          e.shield = Math.max(0, e.shield - 140);
          e.stagger = Math.min(e.maxStagger, e.stagger + 48);
        }
      }
      if (attacker === player) audio.staggerBreak();
    }
  }
}

function loadLabyrinthRoom(roomId) {
  const room = LABYRINTH_ROOMS[roomId] || LABYRINTH_ROOMS.room1_outpost;
  const diff = DIFFICULTY_PRESETS[lab.difficulty] || DIFFICULTY_PRESETS.N1;
  lab.roomId = room.id;
  lab.roomNum = room.roomNum;
  lab.roomName = room.name;
  lab.exitOpen = false;
  lab.exitHoldT = 0;
  lab.exitX = room.exitPos ? room.exitPos[0] : 0;
  lab.exitZ = room.exitPos ? room.exitPos[1] : -42;
  lab.safeTimer = Math.max(10, Math.round(diff.safeTimeSec * 0.52)); // Overtime countdown once Exit opens!
  lab.reinforceT = 9.5;
  lab.greedyWaves = 0;
  lab.bonusSp = 0;
  lab.orbital = {
    active: false, phase: 'cooldown', t: 2.2, strikeCount: 0,
    tx: 0, tz: 0, beamLife: 0, beamMax: 0.48,
    intervals: [7.0, 5.0, 3.5, 2.2, 1.3],
  };
  lab.hangarOpen = false;

  engine.clearDecals();
  projectiles = []; missiles = []; drones = []; slashes = []; swordWaves = [];
  arcBolts = []; afterimages = []; bossBeams = []; echoStrikes = [];
  smokes = []; fireballs = []; sparks = []; debris = []; rings = []; shockwaves = []; popups = []; wreckages = [];

  MESAS = isTrailerMode ? [] : room.mesas.map((m) => ({ ...m }));
  barrels = (room.barrels || []).map((b) => ({
    id: nextId++, x: b.x, y: sampleGroundHeight(b.x, b.z, 10), z: b.z, hp: 35, alive: true,
  }));
  pylons = (room.pylons || []).map((p) => ({
    id: nextId++, x: p.x, y: sampleGroundHeight(p.x, p.z, 10), z: p.z,
    kind: p.kind || 'shield_gen', hp: p.hp || 200, maxHp: p.hp || 200, alive: true,
  }));

  // Keep player & allies, clear previous room enemies
  mechs = mechs.filter((m) => m.team === 'player');
  fireZones = []; hitCrosses = []; clearSkyRunways(skyRunways);
  if (player) {
    player.alive = true;
    player.x = -16; player.z = 26; player.y = 0.9;
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.dashT = 0; player.dashJustEnded = false;
    resetMomentumState(player.momentumState);
    resetRedlineState(player.redlineState);
    resetSkyFlightState(player.skyFlight);
    player.moveYaw = Math.PI * 0.92; player.aimYaw = Math.PI * 0.92;
    player.boost = player.maxBoost;
    if (room.healPct) player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * room.healPct));
    player.ammo = player.maxAmmo;
    player.heAmmo = player.maxHeAmmo;
    player.missiles = player.maxMissiles;
  }
  for (const ally of mechs) {
    if (ally.isPlayer) continue;
    ally.alive = true;
    ally.hp = Math.max(ally.hp, Math.round(ally.maxHp * 0.75));
    ally.x = ally.name === 'WING-COBALT' ? -28 : 14;
    ally.z = 24; ally.y = 0.9; ally.vx = 0; ally.vz = 0;
  }

  for (const ec of room.enemies) spawnLabyrinthEnemy(ec);
  lockedId = -1;
  lockMode = 'locked';
  roomGraceT = (!isLabEmbed && !isTrailerMode && room.roomNum === 1 && lab.difficulty === 'N1') ? 2.0 : 0;
  mission.phase = room.roomNum;
  mission.maxPhase = 4;
  mission.state = 'active';
  let bannerSub = room.sub;
  if (room.isBossRoom) {
    const activeBoss = mechs.find((m) => m.alive && m.isBoss);
    if (activeBoss?.bossType === 'phoenix') {
      bannerSub = '🔥 星焰凤凰降临！滞空蓄力时用 [2] 重炮/狙击 或 空中近战 触发【坠机破防】！';
    } else if (activeBoss?.bossType === 'blackgold') {
      bannerSub = '⚡ 黑金悬臂翼降临！看白金闪光按 [J] 连弹居合破盾 · 掩体可挡横扫光束！';
    }
  }
  setMissionBanner(room.name, bannerSub, room.isBossRoom ? '#ff5248' : '#7ef4ff', 4.2);
  if (room.isBossRoom) audio.warnBeep();
  cam.x = player ? player.x : 0;
  cam.z = player ? player.z : 0;
}

function spawnGreedyReinforcement() {
  lab.greedyWaves++;
  const edgeAng = Math.random() * Math.PI * 2;
  const rx = clamp(Math.cos(edgeAng) * 32, -50, 50);
  const rz = clamp(Math.sin(edgeAng) * 28, -40, 32);
  if (lab.greedyWaves % 2 === 0) {
    spawnLabyrinthEnemy({ role: 'samurai', x: rx, z: rz, hp: 620, shield: 260 });
    spawnLabyrinthEnemy({ role: 'hound', x: rx + 6, z: rz - 4, hp: 300, shield: 0 });
  } else {
    spawnLabyrinthEnemy({ role: 'grunt', x: rx, z: rz, hp: 460, shield: 180 });
    spawnLabyrinthEnemy({ role: 'hound', x: rx - 5, z: rz + 5, hp: 300, shield: 0 });
  }
  lab.bonusSp++;
  audio.warnBeep();
}

function initBattle(clearField = true, startPhase = 1) {
  hideMissionModal();
  const hEl = document.getElementById('hangar-modal');
  if (hEl) hEl.classList.remove('show');
  lab.hangarOpen = false;
  lab.sp = 0;
  lab.bonusSp = 0;
  lab.modules = { weapon: 0, propulsion: 0, defense: 0, firecontrol: 0 };
  lab.chips = new Set();

  mechs = []; fireZones = []; hitCrosses = []; waveRespawnT = 0; hitstop = 0; hitstopJitter = 0; slowMo = 0; cam.zoomPunch = 0;
  mission.elapsed = 0;
  mission.kills = 0;
  mission.executions = 0;
  mission.shieldBreaks = 0;
  mission.lastDrop = null;

  elemVfx.clear();
  const latestSaved = loadSavedLoadout();
  // Room 1 starts as a TRUE Lv.0 Standard Recruit (only preserving player's custom paint & element!).
  // Wings, Shield & Tier II-IV weapons MUST be earned via SP upgrades in the Field Hangar!
  const runBuild = {
    ...latestSaved.build,
    backpack: 'standard',
    wings: 'none',
    shield: 'none',
    rifleId: 'rifle_01',
    cannonId: 'cannon_01',
    meleeId: 'saber_01',
    weapon: 'rifle_01',
  };
  if (!isLabEmbed) protoMode = 'baseline';
  lab.isDebugRun = Boolean(isLabEmbed || isTrailerMode || startPhase >= 3 || protoMode !== 'baseline');
  if (startPhase >= 3) {
    // Quick Boss Test gives a balanced mid-run Lv.2 build (NOT Lv.4 god gear!) so the Boss duel is genuinely tense!
    lab.modules = { weapon: 2, propulsion: 1, defense: 1, firecontrol: 1 };
    lab.chips.add('evade_iaido');
  }
  const pStats = computeLoadoutStats(runBuild);
  player = makeMech({
    team: 'player', isPlayer: true, name: 'VANGUARD-01',
    loadout: { build: runBuild, colors: latestSaved.colors },
    stats: pStats,
    x: -16, y: 0.9, z: 26, yaw: Math.PI * 0.92,
    hp: 780, maxBoost: 100, empMaxCd: 5.0,
  });
  player.heldSlot = 'rifle';
  mechs.push(player);
  applyLabyrinthModulesToPlayer();

  // Pure Solo Hardcore by default! Only spawn AI wingmen if user explicitly switches to '3v3' in [T] drawer!
  if (settings.battleMode === '3v3') {
    mechs.push(makeMech({
      team: 'player', name: 'WING-COBALT', loadout: ALLY_LOADOUT_A,
      x: -28, y: 0.9, z: 24, yaw: Math.PI * 0.85, hp: 880,
    }));
    mechs.push(makeMech({
      team: 'player', name: 'WING-SAGE', loadout: ALLY_LOADOUT_B,
      x: 14, y: 0.9, z: 24, yaw: Math.PI * 1.05, hp: 880,
    }));
  }

  loadLabyrinthRoom(startPhase >= 3 ? 'room4_boss' : 'room1_outpost');
}

// ─── AAA 5-BEAT VFX SPAWNERS (threejs-aaa-vfx-builder style!) ─────────────────
function addShake(mag) { cam.shakeMag = Math.min(3.2, cam.shakeMag + mag * (tuning.shakeMul ?? 1.0)); }

function addPopup(x, y, z, text, color = '#fff', big = false) {
  if (tuning.showDmgPopups === 0) return;
  if (tuning.hideHudOnExec && player && player.meleeMove === 'execution' && player.meleeT > 0) return;
  // Keep combat screen crystal-clear: max 4 simultaneous sleek numbers, never stacking on the mech!
  if (popups.length >= 4) popups.shift();
  let yOff = 0;
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    if (Math.hypot(p.x - x, p.z - z) < 5.0 && Math.abs((y + yOff) - p.y) < 0.85) {
      yOff += 0.90;
    }
  }
  popups.push({ x, y: y + yOff, z, text, color, big, life: big ? 0.68 : 0.48, maxLife: big ? 0.68 : 0.48 });
}

function pushSmoke(x, y, z, vx, vy, vz, size, grow, r, g, b, alpha, life) {
  if (smokes.length > 420) smokes.shift();
  smokes.push({
    x, y, z, vx, vy, vz, size, grow, r, g, b, alpha, life, maxLife: life,
    seed: (Math.random() * 250) | 0,
  });
}

function pushFireball(x, y, z, vx, vy, vz, size, grow, r, g, b, life) {
  if (fireballs.length > 140) fireballs.shift();
  fireballs.push({
    x, y, z, vx, vy, vz, size, grow, r, g, b, life, maxLife: life,
    seed: (Math.random() * 250) | 0,
  });
}

function spawnSparks(x, y, z, count, col, spd = 22, streak = false, dirX = 0, dirZ = 0) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const p = (Math.random() - 0.15) * 1.1;
    const v = spd * (0.38 + Math.random() * 0.88);
    sparks.push({
      x, y, z,
      vx: Math.cos(a) * Math.cos(p) * v + dirX * spd * 0.38,
      vy: Math.abs(Math.sin(p)) * v + 3.4,
      vz: Math.sin(a) * Math.cos(p) * v + dirZ * spd * 0.38,
      r: col[0], g: col[1], b: col[2],
      size: 0.24 + Math.random() * 0.34,
      streak: streak || Math.random() < 0.55,
      life: 0.22 + Math.random() * 0.32, maxLife: 0.54,
    });
  }
}

function getArmorDebrisTint(mech) {
  if (!mech) return [0.75, 0.78, 0.82];
  if (mech.isBoss) return [0.85, 0.16, 0.18];
  if (mech.team === 'enemy') return [0.28, 0.32, 0.38];
  return [0.86, 0.88, 0.92];
}

function spawnArmorDebris(x, y, z, count, tint = [0.8, 0.8, 0.85], dirX = 0, dirZ = 0, spd = 17) {
  for (let i = 0; i < count; i++) {
    if (debris.length > 130) debris.shift();
    const a = Math.random() * Math.PI * 2;
    const hSpd = spd * (0.35 + Math.random() * 0.85);
    debris.push({
      x: x + (Math.random() - 0.5) * 0.6,
      y: y + Math.random() * 0.7,
      z: z + (Math.random() - 0.5) * 0.6,
      vx: Math.cos(a) * hSpd + dirX * spd * 0.48,
      vy: 6.5 + Math.random() * 11.5,
      vz: Math.sin(a) * hSpd + dirZ * spd * 0.48,
      rx: Math.random() * 6.28, ry: Math.random() * 6.28, rz: Math.random() * 6.28,
      vrx: (Math.random() - 0.5) * 18, vry: (Math.random() - 0.5) * 18, vrz: (Math.random() - 0.5) * 18,
      scale: 0.52 + Math.random() * 0.72,
      tint: i % 3 === 0 ? [0.22, 0.24, 0.28] : tint,
      life: 1.4 + Math.random() * 1.2, maxLife: 2.6,
    });
  }
}

function spawnLightningArc(x0, y0, z0, x1, y1, z1, segs = 7, jitter = 0.55, life = 0.14) {
  if (arcBolts.length > 48) arcBolts.shift();
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const j = (i === 0 || i === segs) ? 0 : jitter * Math.sin(t * Math.PI);
    pts.push([
      x0 + (x1 - x0) * t + (Math.random() - 0.5) * 2 * j,
      Math.max(0.2, y0 + (y1 - y0) * t + (Math.random() - 0.5) * 1.4 * j),
      z0 + (z1 - z0) * t + (Math.random() - 0.5) * 2 * j,
    ]);
  }
  arcBolts.push({ pts, life, maxLife: life, col: Math.random() < 0.35 ? [1.35, 0.72, 2.8] : [0.55, 1.75, 2.9] });
}

// Restrained Elemental Signature FX along Melee Slashes & Sword-Qi Waves (Fire embers+scorch / Ice frost+crystals / Lightning 3D arcs!)
function spawnElementalSlashFX(elementId, kind, x, y, z, yaw, radius, sweepDir = 1) {
  if (!elementId || elementId === 'none') return;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const gY = sampleGroundHeight(x, z, y);

  if (elementId === 'fire') {
    const count = kind === 'vertical' ? 9 : kind === 'thrust' ? 7 : 8;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      let px, py, pz;
      if (kind === 'thrust') {
        px = x + fx * (t * radius); py = y + (Math.random() - 0.5) * 0.4; pz = z + fz * (t * radius);
      } else if (kind === 'vertical') {
        const ang = -0.2 + t * 1.75;
        px = x + fx * Math.sin(ang) * radius; py = Math.max(gY + 0.25, y + Math.cos(ang) * radius); pz = z + fz * Math.sin(ang) * radius;
      } else {
        const ang = yaw + (t - 0.5) * 2.6 * sweepDir;
        px = x + Math.sin(ang) * radius; py = y + (Math.random() - 0.5) * 0.35; pz = z + Math.cos(ang) * radius;
      }
      sparks.push({
        x: px, y: py, z: pz,
        vx: (Math.random() - 0.5) * 3.8 + fx * 2.2, vy: 2.0 + Math.random() * 2.6, vz: (Math.random() - 0.5) * 3.8 + fz * 2.2,
        r: 2.3, g: 0.85, b: 0.16, size: 0.16 + Math.random() * 0.10, streak: false,
        life: 0.28 + Math.random() * 0.20, maxLife: 0.48,
      });
    }
    if (gY < 0.5) {
      engine.stampDriftLine(x, z, x + fx * Math.min(8, radius), z + fz * Math.min(8, radius), 2.2, 0.55, true);
    }
  } else if (elementId === 'ice') {
    const count = kind === 'vertical' ? 7 : 6;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      let px, py, pz;
      if (kind === 'thrust') {
        px = x + fx * (t * radius); py = y; pz = z + fz * (t * radius);
      } else if (kind === 'vertical') {
        const ang = -0.15 + t * 1.65;
        px = x + fx * Math.sin(ang) * radius; py = Math.max(gY + 0.25, y + Math.cos(ang) * radius); pz = z + fz * Math.sin(ang) * radius;
      } else {
        const ang = yaw + (t - 0.5) * 2.6 * sweepDir;
        px = x + Math.sin(ang) * radius; py = y; pz = z + Math.cos(ang) * radius;
      }
      // Subtle translucent cold frost wisp + falling crystalline ice shards
      if (i % 2 === 0) {
        pushSmoke(px, py, pz, (Math.random() - 0.5) * 1.2, -0.35, (Math.random() - 0.5) * 1.2, 0.72, 0.65, 0.45, 0.88, 1.0, 0.22, 0.46);
      }
      sparks.push({
        x: px, y: py + 0.15, z: pz,
        vx: (Math.random() - 0.5) * 2.6, vy: 1.2 + Math.random() * 1.8, vz: (Math.random() - 0.5) * 2.6,
        r: 0.55, g: 2.05, b: 2.65, size: 0.15 + Math.random() * 0.08, streak: false,
        life: 0.32 + Math.random() * 0.20, maxLife: 0.52,
      });
    }
  } else if (elementId === 'lightning') {
    // 2~3 razor-sharp 3D jagged lightning bolts leaping right along the blade arc/lance!
    if (kind === 'thrust') {
      spawnLightningArc(x, y, z, x + fx * radius, y, z + fz * radius, 8, 0.52, 0.17);
      spawnLightningArc(x + rx * 0.35, y + 0.15, z + rz * 0.35, x + fx * radius * 0.88 - rx * 0.35, y - 0.1, z + fz * radius * 0.88 - rz * 0.35, 6, 0.42, 0.14);
    } else if (kind === 'vertical') {
      const topX = x + fx * 0.6, topY = y + radius * 0.92, topZ = z + fz * 0.6;
      const botX = x + fx * radius, botY = Math.max(gY + 0.25, y - 0.7), botZ = z + fz * radius;
      spawnLightningArc(topX, topY, topZ, botX, botY, botZ, 9, 0.65, 0.20);
      spawnLightningArc(x, y + 0.4, z, botX + fx * 1.2, botY, botZ + fz * 1.2, 7, 0.45, 0.16);
    } else {
      const a0 = yaw - 1.25 * sweepDir, aMid = yaw, a1 = yaw + 1.25 * sweepDir;
      spawnLightningArc(x + Math.sin(a0) * radius, y, z + Math.cos(a0) * radius, x + Math.sin(aMid) * radius, y + 0.2, z + Math.cos(aMid) * radius, 6, 0.48, 0.17);
      spawnLightningArc(x + Math.sin(aMid) * radius, y + 0.2, z + Math.cos(aMid) * radius, x + Math.sin(a1) * radius, y, z + Math.cos(a1) * radius, 6, 0.48, 0.17);
    }
  }
}

function triggerHitstop(dur, jitterMag = 0.65) {
  hitstop = Math.max(hitstop, dur);
  hitstopJitter = Math.max(hitstopJitter, jitterMag);
}

// Visible expanding ground ring is reserved STRICTLY for [L/H] EMP shockwave (showRing=true)!
// All other impacts/skills use clean optical air refraction ONLY -> ZERO ground circle clutter!
function spawnShockwave(x, y, z, maxRad, str = 0.022, ringCol = [1.45, 1.55, 1.65], life = 0.28, crispEmp = false, ringAlpha = 0.46, showRing = false) {
  if (showRing) {
    rings.push({ x, y, z, r0: 0.8, r1: maxRad, col: ringCol, life, maxLife: life, crispEmp, alpha: ringAlpha });
  }
  if (settings.shockwaveDistortion) {
    shockwaves.push({ x, y, z, maxRad, str: str * 0.72, life, maxLife: life });
  }
}

// Restrained Military Explosion (Crisp brief orange core -> airy fast-clearing dust -> metallic shrapnel; NEVER swallows mech silhouettes!)
function spawnHardcoreExplosion(x, y, z, big = false) {
  audio.explosion(big);
  addShake(big ? 1.15 : 0.45);
  if (big) {
    screenFlash = Math.max(screenFlash, 0.06);
    chroma = Math.max(chroma, 0.18);
  }
  if (y < 2.2) engine.stampScorchBlast(x, z, big ? 4.4 : 2.4, big ? 0.82 : 0.58);

  // Beat 1: Subtle tight ground shockwave
  spawnShockwave(x, Math.max(0.4, y), z, big ? 9.5 : 4.8, big ? 0.016 : 0.009, big ? [1.25, 0.72, 0.28] : [1.15, 0.65, 0.24], big ? 0.24 : 0.16, false, big ? 0.52 : 0.36);

  // Beat 2: Sharp brief orange-blackbody fire core (0.18-0.30s — crisp pop, zero lingering glare!)
  const fbCount = big ? 4 : 2;
  for (let i = 0; i < fbCount; i++) {
    const a = (i / fbCount) * Math.PI * 2 + Math.random() * 0.6;
    const rad = big ? Math.random() * 1.1 : Math.random() * 0.45;
    pushFireball(
      x + Math.cos(a) * rad, y + 0.45 + Math.random() * 0.6, z + Math.sin(a) * rad,
      Math.cos(a) * (big ? 2.2 : 1.1), 1.8 + Math.random() * 2.2, Math.sin(a) * (big ? 2.2 : 1.1),
      big ? 1.65 + Math.random() * 0.85 : 0.95 + Math.random() * 0.50,
      big ? 2.4 : 1.4,
      0.64, 0.50, 0.38,
      big ? 0.32 + Math.random() * 0.12 : 0.19 + Math.random() * 0.08
    );
  }

  // Beat 3: Controlled Desert Dust & Soot Plume (clears quickly on small hits so combat stays crystal-clear!)
  const smCount = big ? 8 : 4;
  for (let i = 0; i < smCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (big ? 4.6 : 2.8) * (0.25 + Math.random() * 0.85);
    const isSoot = i % 3 === 0;
    pushSmoke(
      x + Math.cos(a) * (big ? 1.2 : 0.55), y + 0.35 + Math.random() * 0.8, z + Math.sin(a) * (big ? 1.2 : 0.55),
      Math.cos(a) * sp, 1.6 + Math.random() * (big ? 3.8 : 2.0), Math.sin(a) * sp,
      big ? 1.85 + Math.random() * 1.0 : 1.05 + Math.random() * 0.65,
      big ? 2.2 : 1.35,
      isSoot ? 0.13 : 0.42, isSoot ? 0.12 : 0.34, isSoot ? 0.12 : 0.25,
      big ? 0.56 : 0.40,
      big ? 1.65 + Math.random() * 0.65 : 0.90 + Math.random() * 0.35
    );
  }

  // Beat 4: Crisp Bouncing Metallic Shrapnel Sparks
  spawnSparks(x, y + 0.7, z, big ? 14 : 6, [1.85, 1.1, 0.34], big ? 24 : 15);
}

// ─── COMBAT ACTIONS (ZERO-LOCK SIMULTANEOUS AC6 WARFARE!) ─────────────────────
function getEnemiesOf(team) { return mechs.filter((m) => m.alive && m.team !== team); }

// P0-01: Clean separation between 'locked' (hard-lock, auto-reacquires on death) and 'free' (N-key unlock, NEVER auto-relocks!)
function getLockedTargetForPlayer() {
  if (lockMode === 'free') return null;
  if (lockedId >= 0) {
    const cur = mechs.find((m) => m.id === lockedId && m.alive && m.team === 'enemy');
    if (cur) return cur;
    const py = pylons.find((p) => p.id === lockedId && p.alive && p.kind === 'shield_gen');
    if (py) return py;
  }
  const foes = getEnemiesOf('player');
  if (foes.length && player) {
    let best = foes[0], bestD = 1e9;
    for (const f of foes) {
      const d = Math.hypot(f.x - player.x, f.z - player.z) * (f.isBoss ? 0.65 : 1.0);
      if (d < bestD) { bestD = d; best = f; }
    }
    lockedId = best.id;
    return best;
  }
  lockedId = -1;
  return null;
}

// Gentle ±16° forward-cone soft aim assist when in Free-Aim mode (keeps pure-keyboard 8-way effortless without pulling you off course!)
function findSoftFacingTarget(shooter, maxDist = 48) {
  const fx = Math.sin(shooter.aimYaw), fz = Math.cos(shooter.aimYaw);
  let best = null, bestScore = 1e9;
  for (const m of mechs) {
    if (!m.alive || m.team === shooter.team) continue;
    const dx = m.x - shooter.x, dz = m.z - shooter.z;
    const d = Math.hypot(dx, dz);
    if (d > maxDist || d < 0.1) continue;
    const dot = (dx / d) * fx + (dz / d) * fz;
    if (dot < 0.94) continue; // ~±19° forward cone only!
    const sc = d * (1.25 - dot * 0.25);
    if (sc < bestScore) { bestScore = sc; best = m; }
  }
  return best;
}

function cycleLockTarget() {
  lockMode = 'locked';
  const list = [
    ...getEnemiesOf('player'),
    ...pylons.filter((p) => p.alive && p.kind === 'shield_gen'),
  ];
  if (!list.length) { lockedId = -1; return; }
  if (lockedId < 0 && player) {
    // First press locks the highest-priority threat closest to current facing direction (Boss / Shield Pylon / Nearest!)
    const fx = Math.sin(player.aimYaw), fz = Math.cos(player.aimYaw);
    let best = list[0], bestScore = 1e9;
    for (const item of list) {
      const dx = item.x - player.x, dz = item.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      const dot = (dx / d) * fx + (dz / d) * fz;
      const prio = item.isBoss ? 0.65 : item.kind === 'shield_gen' ? 0.78 : 1.0;
      const sc = d * prio * (1.4 - dot * 0.45);
      if (sc < bestScore) { bestScore = sc; best = item; }
    }
    lockedId = best.id;
  } else {
    const idx = list.findIndex((e) => e.id === lockedId);
    lockedId = list[(idx + 1) % list.length].id;
  }
  audio.lockBeep();
}

function unlockTarget() {
  if (lockMode === 'locked') {
    lockMode = 'free';
    lockedId = -1;
    audio.lockBeep();
    if (player && !isTrailerMode) addPopup(player.x, player.y + 2.8, player.z, '🔓 自由视角 · 按 [Tab/N] 重新锁定', '#7ef4ff', false);
  } else {
    cycleLockTarget();
  }
}

function markDebugRun() {
  lab.isDebugRun = true;
}

// ── DUAL ZERO-EXTRA-KEY COUNTERPLAY: [Space] JUST-EVADE & BLADE [J] JUST-PARRY! ──
function tryTriggerJustEvade() {
  if (!player || !player.alive) return false;
  // Unified true-threat evaluation across all experiment modes (0.18s predicted intersection + 0.35m margin + height + one-shot per attack)
  const threat = evaluateTrueEvadeThreat({
    player,
    projectiles,
    missiles,
    mechs,
    orbital: lab.orbital,
    horizonSec: 0.18,
    margin: 0.35,
    consume: true,
  });
  if (!threat.threatened) return false;

  // TRIGGER JUST-EVADE BULLET-TIME (identical across Baseline & Mode A for clean single-variable A/B!)
  slowMo = Math.max(slowMo, 0.50);
  player.boost = Math.min(player.maxBoost, player.boost + 45);
  player.iframeT = Math.max(player.iframeT, 0.55);
  player.evadeBuffT = 2.6;
  player.iaidoCharge = 1.0; // Instant full iaido charge!
  lab.evadeBadgeT = 1.15;
  audio.newtypeEvade();
  spawnAfterimage(player, [0.35, 1.85, 2.85], 0.42);
  addPopup(player.x, player.y + 2.6, player.z, protoMode === 'momentum_a' ? '⚡ JUST EVADE · 借势就绪!' : 'JUST EVADE!', '#5eeeff', true);
  emitTrialEvent('just_evade');

  // Chip: evade_counter -> auto-fire 2 homing counter-missiles!
  if (lab.chips.has('evade_counter') || lab.modules.propulsion >= 2) {
    fireMissileSalvo(player, 2);
  }
  return true;
}

function armParryWindow(m, totalDur, activeWin = 0.28) {
  if (!m) return;
  m.parryWinT = totalDur;
  m.parryActiveWindow = activeWin;
  m.parryBurned = false;
  m.parryFlashCueDone = false;
  m.parrySeq = (m.parrySeq || 0) + 1;
}

function clearParryWindow(m) {
  if (!m) return;
  m.parryWinT = 0;
  m.parryActiveWindow = 0.28;
  m.parryBurned = false;
  m.parryFlashCueDone = false;
}

function tryTriggerJustParry() {
  if (!player || !player.alive || !input.parryFresh) return false;
  const parryBonus = lab.modules.defense >= 1 ? 0.06 : 0;
  for (const m of mechs) {
    if (!m.alive || m.team === 'player' || m.staggeredT > 0) continue;
    if (m.parryWinT <= 0) continue;
    const dist = Math.hypot(m.x - player.x, m.z - player.z);
    if (dist > (m.isBoss ? 9.2 : 7.2)) continue;
    // P0-07 Rev2: First-press eligibility after active golden flash starts!
    // Early J presses during amber windup burn perfect-parry eligibility for THIS swing
    // (normal attack still executes & Space dash-cancel still works), preventing 4-6Hz J mashing.
    const activeWin = (m.parryActiveWindow ?? 0.28) + parryBonus;
    const remT = m.bossAct ? m.bossActT : m.parryWinT;
    if (remT > activeWin) {
      if (!m.parryBurned) {
        m.parryBurned = true;
        addPopup(player.x, player.y + 2.3, player.z, '过早 · 等金光!', '#ffaa66', false);
      }
      continue;
    }
    if (m.parryBurned) continue;
    {
      input.parryFresh = false;
      // TRIGGER JUST-PARRY (叮! Golden metallic spark clash + huge stagger + interrupt!)
      const wasDoubleIaido = m.isBoss && m.bossAct === 'bg_double_iaido';
      clearParryWindow(m);
      m.meleeT = 0;
      const yaw = Math.atan2(m.x - player.x, m.z - player.z);
      player.aimYaw = yaw; player.moveYaw = yaw;
      player.iframeT = Math.max(player.iframeT, 0.50);
      player.boost = Math.min(player.maxBoost, player.boost + 45);
      lab.parryBadgeT = 1.15;
      audio.justGuard();
      audio.armorCrunch(true);
      triggerHitstop(0.095, 1.1);
      cam.zoomPunch = Math.max(cam.zoomPunch, 0.45);
      const midX = (player.x + m.x) * 0.5, midY = player.y + 1.5, midZ = (player.z + m.z) * 0.5;
      spawnSparks(midX, midY, midZ, 26, [3.2, 2.45, 0.55], 32, true);
      spawnArmorDebris(midX, midY, midZ, 6, [1.0, 0.85, 0.4], 0, 0, 18);

      if (wasDoubleIaido) {
        m.parryChain = (m.parryChain || 0) + 1;
        if (m.parryChain >= 2) {
          // 2x CONSECUTIVE PARRY -> INSTANT GUARD SHATTER!
          m.bossAct = null;
          m.iaidoLeft = 0;
          m.parryChain = 0;
          m.labForceAct = false;
          m.shield = 0;
          m.stagger = m.maxStagger;
          m.staggeredT = 5.5;
          m.staggerMaxT = 5.5;
          audio.staggerBreak();
          triggerHitstop(0.12, 1.3);
          spawnShockwave(m.x, m.y + 1.4, m.z, 15.0, 0.028, [3.2, 2.4, 0.55], 0.42, true);
          addPopup(midX, midY + 2.2, midZ, '⚡ 震刀碎盾! GUARD SHATTER!', '#ffe658', true);
          damageMech(m, 220 * (player.stats?.meleeDmgMul || 1.0), player, {
            kx: Math.sin(yaw) * 30, kz: Math.cos(yaw) * 30,
            staggerDmg: 200, isMelee: true, isHeavy: true,
            element: player.loadout?.build?.element || 'lightning',
            hitX: midX, hitY: midY, hitZ: midZ,
          });
          return true;
        } else if (m.iaidoLeft > 0) {
          // Parry 1/2! BlackGold performs animated 3D flank blink for Follow-up Slash #2!
          m.iaidoLeft--;
          startBlackGoldBlink(m, player, true, m.iaidoLeft);
          addPopup(midX, midY + 1.8, midZ, '⚡ 弹反 1/2! 准备二段震刀!', '#ffe45e', true);
          damageMech(m, 95 * (player.stats?.meleeDmgMul || 1.0), player, {
            kx: 0, kz: 0, staggerDmg: 60, isMelee: true, isHeavy: true,
            element: player.loadout?.build?.element || 'none',
            hitX: midX, hitY: midY, hitZ: midZ,
          });
          return true;
        }
      }

      m.bossAct = null;
      m.labForceAct = false;
      addPopup(midX, midY + 1.6, midZ, 'PARRY!', '#ffe45e', true);
      damageMech(m, 145 * (player.stats?.meleeDmgMul || 1.0), player, {
        kx: Math.sin(yaw) * 26, kz: Math.cos(yaw) * 26,
        staggerDmg: 125, isMelee: true, isHeavy: true,
        element: player.loadout?.build?.element || 'none',
        hitX: midX, hitY: midY, hitZ: midZ,
      });
      return true;
    }
  }
  return false;
}

function damageMech(target, dmg, attacker, opts = {}) {
  if (!target || !target.alive || target.iframeT > 0) return 0;
  const {
    kx = 0, kz = 0, staggerDmg = 0, isMelee = false, isHeavy = false, isExecution = false,
    weaponKind = isMelee ? 'melee' : isHeavy ? 'cannon' : 'rifle',
    element = 'none', hitX = target.x, hitY = target.y + 1.1, hitZ = target.z,
  } = opts;
  const mit = target.stats ? (target.stats.armorMit || 0) : 0;
  const isDirectHit = !isExecution && target.staggeredT > 0;
  // P0-07: Independent Ranged Stagger Weakpoint Payoff (×1.85 crit when shooting a Staggered target!)
  const isRangedWeakpoint = isDirectHit && !isMelee && attacker && attacker.isPlayer;
  const directMul = isRangedWeakpoint ? 1.85 : isDirectHit ? 1.5 : 1.0;

  // WEAPON EFFECTIVENESS TRIANGLE:
  // - Rifle:  Strong vs HP (1.38x), Weak vs Shield (0.45x)
  // - Cannon: Shreds Shield (2.35x), Moderate vs HP (0.85x)
  // - Melee:  Strong vs BOTH Shield (1.65x) AND HP (1.45x)!
  // High-Ground & Hull-Down Tactical Advantage:
  // 1) Shooting DOWN from Mesa/Air (>2m higher) deals +25% shield dmg (+55% with highground_plunge chip!)
  // 2) Standing on a Mesa/High-Ground (>2m above attacker) grants 35% Hull-Down damage mitigation!
  const attackerHighGround = attacker && attacker.y > 4.0 && attacker.y > target.y + 2.0;
  const targetHighGround = attacker && target.y > 4.0 && target.y > attacker.y + 2.0;
  const hgShieldBonus = attackerHighGround ? (lab.chips.has('highground_plunge') ? 1.55 : 1.25) : 1.0;
  const hgCoverMit = targetHighGround ? 0.65 : 1.0;
  const shieldMul = (weaponKind === 'cannon' ? 2.35 : weaponKind === 'melee' ? 1.65 : weaponKind === 'rifle' ? 0.45 : 1.25) * hgShieldBonus * hgCoverMit;
  const hpMul     = (weaponKind === 'rifle'  ? 1.38 : weaponKind === 'melee' ? 1.45 : weaponKind === 'cannon' ? 0.85 : 1.0) * hgCoverMit;

  let hitShield = false;
  let shieldBroken = false;
  let effDmg = 0;

  if (target.shield > 0) {
    hitShield = true;
    const rawShieldDmg = Math.round(dmg * directMul * shieldMul);
    if (rawShieldDmg >= target.shield) {
      const overflowFrac = (rawShieldDmg - target.shield) / Math.max(1, rawShieldDmg);
      effDmg = Math.round(target.shield);
      target.shield = 0;
      shieldBroken = true;
      const spillHp = Math.round(dmg * overflowFrac * directMul * hpMul * (1 - mit));
      target.hp -= spillHp;
      effDmg += spillHp;
    } else {
      target.shield -= rawShieldDmg;
      effDmg = rawShieldDmg;
    }
  } else {
    effDmg = Math.round(dmg * directMul * hpMul * (1 - mit));
    target.hp -= effDmg;
  }

  target.hpTrailDelay = 0.28;
  target.flashT = isExecution ? 0.09 : isMelee || isHeavy ? 0.065 : 0.042;
  // PHYSICAL HIT-FLINCH & AERIAL LAUNCHER REACTION (Visible body language on every hit!)
  if (!opts.isBurnDot && target.hp > 0) {
    const heavyHit = isHeavy || isMelee || isExecution;
    target.flinchDur = heavyHit ? 0.26 : 0.13;
    target.flinchT = target.flinchDur;
    target.flinchPitch = heavyHit ? -0.46 : -0.18;
    target.flinchRoll = ((Math.random() < 0.5 ? -1 : 1) * (heavyHit ? 0.34 : 0.12));
    // Heavy Cannon or Melee Launchers physically knock non-Boss (or staggered) foes into the air for EXVS air-juggle chases!
    if ((isHeavy || (isMelee && opts.launch)) && (!target.isBoss || target.staggeredT > 0)) {
      target.vy = Math.max(target.vy, isMelee ? 12.5 : 8.5);
    }
  }
  target.vx += kx; target.vz += kz;

  const kLen = Math.hypot(kx, kz) || 1;
  const dirX = kx / kLen, dirZ = kz / kLen;

  // Crisp Restrained Elemental & Shield Impact Feedback (zero face-obscuring fireball spam!)
  let sparkCol = hitShield
    ? [0.35, 1.75, 2.35]
    : (isExecution ? [2.3, 1.75, 0.45] : isMelee ? [0.50, 1.75, 2.2] : [2.1, 1.55, 0.68]);
  let effStagger = staggerDmg * (hitShield && weaponKind === 'rifle' ? 0.45 : hitShield && weaponKind === 'cannon' ? 1.35 : 1.0);
  if (element === 'fire') {
    if (!hitShield) sparkCol = [2.35, 0.85, 0.18];
    // Apply genuine 3.0s Burn DOT (for both melee & ranged fire weapons!)
    if (!opts.isBurnDot && target.hp > 0) {
      target.burnT = Math.max(target.burnT || 0, isMelee || isHeavy ? 3.2 : 2.2);
      target.burnOwner = attacker || target.burnOwner;
    }
    if (isExecution) pushFireball(hitX, hitY, hitZ, 0, 1.2, 0, 1.35, 1.2, 0.68, 0.50, 0.32, 0.22);
  } else if (element === 'ice') {
    sparkCol = [0.38, 1.85, 2.45];
    target.chillT = Math.max(target.chillT || 0, isMelee || isHeavy ? 3.0 : 2.2);
    if (isMelee || isHeavy) {
      pushSmoke(hitX, hitY, hitZ, 0, 0.5, 0, 0.85, 0.75, 0.45, 0.88, 1.0, 0.24, 0.42);
    }
  } else if (element === 'lightning') {
    sparkCol = [0.85, 1.25, 2.55];
    effStagger *= 1.35;
    if (isMelee || isHeavy || Math.random() < 0.35) {
      // Crackling 3D electric arc jumping across target armor (chains to a nearby enemy within 9m on heavy/melee hits!)
      spawnLightningArc(hitX, hitY + 0.6, hitZ, target.x + (Math.random() - 0.5) * 1.4, target.y + 0.4, target.z + (Math.random() - 0.5) * 1.4, 5, 0.32, 0.14);
      if (isMelee || isHeavy) {
        for (const other of getEnemiesOf(attacker?.team || 'player')) {
          if (other.id !== target.id && Math.hypot(other.x - target.x, other.z - target.z) < 9.5) {
            spawnLightningArc(target.x, target.y + 1.2, target.z, other.x, other.y + 1.2, other.z, 7, 0.55, 0.18);
            other.stagger = Math.min(other.maxStagger - 1, (other.stagger || 0) + 12);
            break;
          }
        }
      }
    }
  }

  // Directional Velocity-Stretched Ricochet Sparks + Razor-Sharp Anime Hit-Cross Flash on Melee Blade Contact!
  if (isMelee && !opts.isBurnDot) {
    const cYaw = attacker ? attacker.aimYaw : Math.random() * 6.28;
    hitCrosses.push({
      x: hitX, y: hitY, z: hitZ,
      yaw: cYaw,
      size: isExecution ? 3.8 : isHeavy ? 2.85 : 2.1,
      col: sparkCol,
      life: isExecution ? 0.24 : 0.16,
      maxLife: isExecution ? 0.24 : 0.16,
    });
  }
  const sparkCount = isExecution ? 20 : shieldBroken ? 16 : isMelee ? 10 : isHeavy ? 9 : 4;
  spawnSparks(hitX, hitY, hitZ, sparkCount, sparkCol, isExecution ? 30 : isMelee ? 24 : 18, true, dirX, dirZ);

  const shardCount = hitShield && !shieldBroken ? (isHeavy || isMelee ? 2 : 0) : (isExecution ? 12 : isMelee ? 4 : isHeavy ? 4 : (Math.random() < 0.25 ? 1 : 0));
  if (shardCount > 0) {
    spawnArmorDebris(hitX, hitY, hitZ, shardCount, hitShield ? [0.35, 0.85, 1.0] : getArmorDebrisTint(target), dirX, dirZ, isExecution ? 22 : isMelee || isHeavy ? 16 : 11);
  }

  // SHIELD BREAK! Clean air distortion + short crisp callout (no giant floor circle!)
  const popY = target.y + (target.isBoss ? 4.4 : 2.6);
  if (shieldBroken) {
    mission.shieldBreaks++;
    effStagger += 60;
    if (attacker === player && weaponKind === 'cannon') {
      player.shieldBreakBuffT = 2.6; // Enables swap_shred chip!
    }
    // P0-07: Ranged Sustain — breaking a shield with ranged weapons rewards reserve ammo so pure-ranged never starves!
    if (attacker === player && !isMelee) {
      player.reserveAmmo = Math.min(240, player.reserveAmmo + 24);
      player.heReserve = Math.min(20, player.heReserve + 3);
      addPopup(player.x, player.y + 2.6, player.z, '+AMMO', '#64f0ff', false);
    }
    spawnShockwave(target.x, target.y + 1.2, target.z, target.isBoss ? 10.5 : 7.5, 0.018, [0.40, 1.85, 2.35], 0.28, true, 0.50, false);
    addPopup(target.x, popY + 0.4, target.z, 'BREAK', '#64f0ff', true);
    if (attacker === player) {
      audio.staggerBreak();
      triggerHitstop(0.068, 0.72);
      cam.zoomPunch = Math.max(cam.zoomPunch, 0.28);
      chroma = Math.max(chroma, 0.22);
    }
  }

  if (attacker === player && !opts.isBurnDot) {
    if (isExecution) {
      mission.executions++;
      addPopup(target.x, popY + 0.5, target.z, `-${effDmg}`, '#ffe658', true);
    } else if (hitShield && !shieldBroken) {
      if (weaponKind === 'cannon' || weaponKind === 'melee') {
        addPopup(target.x, popY, target.z, `-${effDmg}`, '#64f0ff', false);
      }
    } else if (isRangedWeakpoint && (isHeavy || Math.random() < 0.45)) {
      addPopup(target.x, popY, target.z, `🎯 -${effDmg}`, '#ffe658', true);
    } else if (isDirectHit && (isMelee || isHeavy)) {
      addPopup(target.x, popY, target.z, `-${effDmg}`, '#ffd85e', true);
    } else if (isMelee || isHeavy) {
      addPopup(target.x, popY, target.z, `-${effDmg}`, isMelee ? '#a8f6ff' : '#ffb862', false);
    }
    if (isMelee && !isExecution) {
      audio.hitImpact(isHeavy);
      audio.armorCrunch(isHeavy);
    } else if (isHeavy && !isExecution) {
      audio.armorCrunch(true);
      triggerHitstop(0.042, 0.55);
      cam.zoomPunch = Math.max(cam.zoomPunch, 0.22);
    } else if (!isExecution) {
      audio.metalRicochet();
    }
  }

  // STAR PHOENIX AIR CRASH BREAK: Hitting exposed aerial weakpoint during Corona Charge with Slot 2 (Cannon/Sniper) or mid-air Melee!
  if (target.isBoss && target.bossAct === 'phoenix_corona_charge' && target.weakpointOpen &&
      (weaponKind === 'cannon' || (isMelee && attacker && attacker.y > 3.5))) {
    target.bossAct = null;
    target.weakpointOpen = false;
    target.labForceAct = false;
    target.shield = 0;
    target.stagger = target.maxStagger;
    target.staggeredT = 5.5;
    target.staggerMaxT = 5.5;
    target.vy = -18;
    target.vx *= 0.25; target.vz *= 0.25;
    spawnHardcoreExplosion(target.x, target.y + 1.0, target.z, true);
    spawnShockwave(target.x, target.y + 1.0, target.z, 15.5, 0.030, [3.2, 1.75, 0.42], 0.44, true);
    addPopup(target.x, target.y + 3.2, target.z, '💥 坠机破防! AIR CRASH!', '#ffe658', true);
    audio.staggerBreak();
    triggerHitstop(0.11, 1.25);
    cam.zoomPunch = Math.max(cam.zoomPunch, 0.45);
    chroma = Math.max(chroma, 0.32);
  }

  // BOSS 3-PHASE PROGRESSION (70% HP -> P2, 35% HP -> P3): Shield refresh with stagger/same-hit carryover!
  let phaseTransitioned = false;
  if (target.isBoss && target.hp > 0) {
    const pendingStagger = (effStagger > 0 && target.staggeredT <= 0 && !isExecution) ? effStagger : 0;
    const pc = computePhaseCarryover({
      hp: target.hp,
      maxHp: target.maxHp,
      bossPhase: target.bossPhase,
      maxShield: target.maxShield,
      stagger: target.stagger,
      maxStagger: target.maxStagger,
      staggeredT: target.staggeredT,
      staggerMaxT: target.staggerMaxT,
      pendingStagger,
    });
    if (pc.nextPhase) {
      phaseTransitioned = pc.consumeStagger;
      const nextPhase = pc.nextPhase;
      target.bossPhase = nextPhase;
      target.shield = pc.newShield;
      target.stagger = 0;
      target.staggeredT = 0;
      clearParryWindow(target);
      target.bossAct = null;
      target.weakpointOpen = false;
      target.parryChain = 0;
      target.labForceAct = false;
      target.bossSpecCd = 1.25;
      if (pc.carryShred > 0) {
        addPopup(target.x, target.y + 3.4, target.z, `阶段重构 · 失衡结转 -${pc.carryShred}盾`, '#78f0ff', true);
      }
      if (player && player.alive && Math.hypot(player.x - target.x, player.z - target.z) < 15) {
        const pdx = player.x - target.x, pdz = player.z - target.z, pd = Math.hypot(pdx, pdz) || 1;
        player.vx = (pdx / pd) * 28; player.vz = (pdz / pd) * 28;
      }
      const pCol = target.bossType === 'blackgold' ? [2.8, 2.0, 0.45] : [3.2, 0.65, 0.22];
      spawnShockwave(target.x, target.y + 1.3, target.z, 17.5, 0.028, pCol, 0.44, true, 0.45, false);
      const bTitle = target.bossType === 'phoenix'
        ? (nextPhase === 2 ? 'PHASE 2 // 星焰凤凰 · 烈焰日冕' : 'PHASE 3 // 星焰凤凰 · 涅槃火海')
        : target.bossType === 'blackgold'
          ? (nextPhase === 2 ? 'PHASE 2 // 黑金悬臂翼 · 双影居合' : 'PHASE 3 // 黑金悬臂翼 · 悬臂终局')
          : (nextPhase === 2 ? 'PHASE 2 // 赤曜领主 · 狂暴展开' : 'PHASE 3 // 赤曜领主 · 终焉爆发');
      const bSub = target.bossType === 'phoenix'
        ? (nextPhase === 2 ? '滞空蓄力时用 [2] 重炮/狙击 或 空中近战 触发【坠机破防】！' : '双连俯冲火带 + 烈焰火雨！善用高台与 [Shift] 滞空！')
        : target.bossType === 'blackgold'
          ? (nextPhase === 2 ? '连弹两段金光居合 [J] → 触发【震刀碎盾】！' : '三段瞬步居合 + 悬臂横扫光束！找掩体躲激光！')
          : '护盾完全再生！准备迎击高阶技能！';
      setMissionBanner(bTitle, bSub, target.bossType === 'blackgold' ? '#fde047' : '#ff6b42', 3.4);
      audio.spaBurst();
      addShake(1.25);
    }
  }

  // ANTI-STUNLOCK HYPER-ARMOR COUNTER (P0-07): Boss alternates between Parryable Cleave (0.26s active clash window)
  // AND Unparryable Red-Ring Ground Repulse Shockwave (forces melee huggers to actually dash/space instead of mashing J!)
  if (isMelee && !isExecution && target.team === 'enemy' && target.staggeredT <= 0 && target.hp > 0 &&
      (target.isBoss || target.role === 'samurai' || target.role === 'bastion')) {
    target.meleeHitsTaken = (target.meleeHitsTaken || 0) + 1;
    target.meleeHitsDecayT = 1.8;
    if (target.meleeHitsTaken >= (tuning.antiStunlockHits || 3) && !target.bossAct) {
      target.meleeHitsTaken = 0;
      const counterYaw = attacker ? Math.atan2(attacker.x - target.x, attacker.z - target.z) : target.aimYaw;
      target.counterToggle = !target.counterToggle;
      if (target.isBoss && target.counterToggle) {
        // Unparryable Telegraphed Red-Ring Ground Repulse Shockwave (must [Space] dash out, then leaves counter window!)
        target.bossAct = 'boss_repulse';
        target.bossActDur = 0.65;
        target.bossActT = 0.65;
        target.bossActYaw = counterYaw;
        clearParryWindow(target);
        spawnSparks(target.x, target.y + 1.6, target.z, 14, [3.2, 0.45, 0.22], 18, true);
        addPopup(target.x, target.y + 3.2, target.z, '⚠ 霸体震荡! [Space] 闪避!', '#ff6b4a', true);
        audio.warnBeep();
      } else {
        target.vx = -Math.sin(counterYaw) * 20;
        target.vz = -Math.cos(counterYaw) * 20;
        target.bossAct = 'parry_cleave';
        target.bossActDur = 0.56;
        target.bossActT = 0.56;
        target.bossActYaw = counterYaw;
        armParryWindow(target, 0.56, 0.26); // Final 0.26s before impact is the true clash window!
        spawnSparks(target.x, target.y + (target.isBoss ? 3.2 : 2.0), target.z, 14, [3.2, 1.35, 0.35], 18, true);
        audio.warnBeep();
      }
      if (attacker && attacker.isPlayer && Math.hypot(attacker.x - target.x, attacker.z - target.z) < 8.5) {
        const pushD = Math.hypot(attacker.x - target.x, attacker.z - target.z) || 1;
        attacker.vx = ((attacker.x - target.x) / pushD) * 16;
        attacker.vz = ((attacker.z - target.z) / pushD) * 16;
      }
    }
  }

  if (attacker === player && isMelee && player.shieldBreakBuffT > 0 && lab.chips.has('swap_shred')) {
    effStagger *= 2.0; // Chip: 重炮破盾后切太刀双倍削韧!
  }
  if (attacker === player && isExecution && lab.chips.has('exec_emp')) {
    player.empCd = 0;
    player.hp = Math.min(player.maxHp, player.hp + 180);
  }
  // STAGGER / ACS OVERLOAD BREAK -> Opens High-Reward [J] Execution / Ranged Weakpoint Window!
  if (!phaseTransitioned && effStagger > 0 && target.staggeredT <= 0 && !isExecution) {
    target.stagger += effStagger;
    if (target.stagger >= target.maxStagger) {
      target.stagger = 0;
      target.staggerMaxT = target.isBoss ? 4.4 : 3.2;
      target.staggeredT = target.staggerMaxT;
      target.staggerSparkT = 0;
      target.bossAct = null; // Interrupts Boss telegraphed super attack!
      clearParryWindow(target); // Never allow parrying an already staggered/downed target!
      target.vx *= 0.25; target.vz *= 0.25;
      spawnShockwave(target.x, target.y + 1.2, target.z, target.isBoss ? 14.5 : 10.5, 0.024, [3.0, 2.2, 0.45], 0.36, true, 0.45, false);
      spawnSparks(target.x, target.y + 1.4, target.z, 18, [2.6, 1.9, 0.45], 26, true);
      spawnArmorDebris(target.x, target.y + 1.3, target.z, 8, getArmorDebrisTint(target), 0, 0, 18);
      addPopup(target.x, popY + 0.4, target.z, 'STAGGER', '#ffe45e', true);
      if (attacker === player || target.isBoss) {
        audio.staggerBreak();
        audio.armorCrunch(true);
        triggerHitstop(0.092, 0.95);
        slowMo = Math.max(slowMo, 0.18);
        cam.zoomPunch = Math.max(cam.zoomPunch, 0.48);
        chroma = Math.max(chroma, 0.45);
        addShake(1.1);
      }
    }
  }

  if (target.isImmortalDummy) {
    if (target.hp < 50000) target.hp = target.maxHp;
    return effDmg;
  }

  if (target.hp <= 0) {
    target.hp = 0;
    target.shield = 0;
    target.alive = false;
    target.bossAct = null;
    spawnHardcoreExplosion(target.x, target.y + 0.8, target.z, true);
    spawnArmorDebris(target.x, target.y + 1.2, target.z, target.isBoss ? 26 : 14, getArmorDebrisTint(target), dirX, dirZ, 24);
    const gY = sampleGroundHeight(target.x, target.z, target.y);
    wreckages.push({
      x: target.x, y: gY, z: target.z, yaw: target.moveYaw + (Math.random() - 0.5) * 0.8,
      smokeT: 0, emberT: 0, life: 45.0,
    });
    if (wreckages.length > 10) wreckages.shift();

    if (target.team === 'enemy') {
      killCount++;
      mission.kills++;
      // Finite-Ammo Combat Loop: Every kill resupplies precious tactical ammo!
      resupplyPlayer(30, 2, 4, '+30步枪 +2重炮');
      if (target.isBoss) {
        const isFormalRun = canWriteFormalLoot({ isDebugRun: lab.isDebugRun, isLabEmbed, isTrailerMode, protoMode });
        const drop = isFormalRun ? unlockRandomCrimsonPart() : null;
        mission.lastDrop = drop;
        mission.state = 'victory';
        if (drop) showLootToast(drop);
        triggerHitstop(0.14, 1.3);
        slowMo = 0.65;
        setTimeout(() => { if (mission.state === 'victory') showMissionModal(true, drop); }, 1350);
      } else {
        if (attacker === player) { triggerHitstop(0.085, 0.95); slowMo = Math.max(slowMo, 0.22); }
      }
    } else if (target.isPlayer) {
      target.dashT = 0; target.dashJustEnded = false;
      resetMomentumState(target.momentumState);
      resetRedlineState(target.redlineState);
      resetSkyFlightState(target.skyFlight);
      mission.state = 'defeat';
      setTimeout(() => { if (mission.state === 'defeat') showMissionModal(false, null); }, 1200);
    }
  }
  return effDmg;
}

// 1. Rapid Autocannon Tracer Burst ([J])
function fireAutocannon(shooter, target) {
  const isShadowSniper = shooter.activeWpnId === 'shadow_sniper' || shooter.loadout?.build?.rifleId === 'shadow_sniper';
  const spd = (tuning.rifleSpeed || 51) * (isShadowSniper ? 1.55 : 1.0);
  const spread = (Math.random() - 0.5) * 0.065;
  let yaw = shooter.aimYaw + spread;
  let pitch = 0;
  if (target && target.alive) {
    const aim = computeRangedAim({
      shooterX: shooter.x, shooterY: shooter.y + 1.15, shooterZ: shooter.z,
      targetX: target.x, targetY: target.y + 1.0, targetZ: target.z,
      targetVx: target.vx || 0, targetVy: target.vy || 0, targetVz: target.vz || 0,
      projSpeed: spd, maxLeadT: 0.32, spreadYaw: spread,
    });
    yaw = aim.yaw;
    pitch = aim.pitch;
  }
  const fx = Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = Math.cos(yaw) * Math.cos(pitch);
  const [mx, my, mz] = shooter.muzzlePos || [
    shooter.x + Math.sin(yaw) * 1.9 - Math.cos(yaw) * 0.95,
    shooter.y + 1.25,
    shooter.z + Math.cos(yaw) * 1.9 + Math.sin(yaw) * 0.95,
  ];
  const elId = shooter.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const rDmg = (shooter.isPlayer ? 28 : 13) * (shooter.stats?.rangedDmgMul || 1.0);
  const prevKind = shooter.activeWpnId ? SD_WEAPON_CATALOG[shooter.activeWpnId]?.family : null;
  if (prevKind && prevKind !== 'rifle') {
    shooter.swapT = 0.20; shooter.swapDur = 0.20; shooter.swapToKind = 'rifle';
    if (shooter.isPlayer) { audio.weaponSwap('rifle'); spawnSparks(mx, my, mz, 6, [0.55, 2.2, 3.0], 10); }
  }
  shooter.heldFirearm = 'rifle';
  shooter.muzzleT = 0.068;
  shooter.muzzleCol = elCfg.lightCol ? elCfg.lightCol.map((c) => c * 2.2) : (shooter.team === 'player' ? [2.2, 1.75, 0.82] : [2.2, 0.78, 0.28]);
  shooter.recoilT = 0.17;
  shooter.recoilKick = Math.min(1.15, (shooter.recoilKick || 0) + 0.92);
  shooter.fireAimT = 0.72;
  // Subtle physical 120mm autocannon recoil impulse!
  if (shooter.isPlayer) { const rRec = tuning.rifleRecoil ?? 1.15; shooter.vx -= fx * rRec; shooter.vz -= fz * rRec; }

  projectiles.push({
    kind: 'tracer', team: shooter.team, owner: shooter, element: elId, isSniper: isShadowSniper,
    x: mx, y: my, z: mz, vx: fx * spd, vy: fy * spd, vz: fz * spd,
    len: isShadowSniper ? 4.2 : 3.1, width: isShadowSniper ? 0.08 : 0.10, dmg: rDmg * (isShadowSniper ? 1.28 : 1.0), stagger: (isShadowSniper ? 22 : 10) * (shooter.stats?.staggerMul || 1.0),
    col: isShadowSniper ? [0.22, 2.35, 1.95] : (elId !== 'none' ? elCfg.projCol : (shooter.team === 'player' ? [1.65, 1.32, 0.62] : [1.75, 0.52, 0.22])),
    life: 1.95,
  });
  if (isShadowSniper) {
    // Shadow Sniper Signature VFX: miniature emerald-cyan supersonic muzzle shock-ring!
    spawnShockwave(mx, my, mz, 2.6, 0.010, [0.22, 2.35, 1.95], 0.16, false, 0.55, false);
  }
  // Physical 3D Tumbling Golden Brass Shell Casing bouncing off the sand + crisp white-gray gunsmoke!
  const sideX = -Math.cos(yaw), sideZ = Math.sin(yaw);
  if (debris.length < 140) {
    debris.push({
      x: shooter.x + sideX * 0.95, y: shooter.y + 1.32, z: shooter.z + sideZ * 0.95,
      vx: sideX * (5.5 + Math.random() * 2.8) + shooter.vx * 0.35,
      vy: 4.8 + Math.random() * 2.2,
      vz: sideZ * (5.5 + Math.random() * 2.8) + shooter.vz * 0.35,
      rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
      vrx: 18 + Math.random() * 14, vry: 14 + Math.random() * 12, vrz: 16 + Math.random() * 10,
      scale: tuning.shellScale || 0.28, tint: [1.55, 1.18, 0.32], life: 1.35, maxLife: 1.35,
    });
  }
  pushSmoke(mx, my, mz, fx * 3.8, 1.1, fz * 3.8, 0.58, 1.25, 0.68, 0.66, 0.62, 0.38, 0.55);
  if (shooter.isPlayer) { audio.autocannon(0.92 + Math.random() * 0.12, 0.10); addShake(0.14); }
}

// 2. Heavy High-Explosive Cannon ([L]/[F]) — Zero-lock heavy artillery shell!
function fireHeavyCannon(shooter, target) {
  const spd = tuning.cannonSpeed || 39;
  let yaw = shooter.aimYaw, pitch = 0;
  if (target && target.alive) {
    const aim = computeRangedAim({
      shooterX: shooter.x, shooterY: shooter.y + 1.25, shooterZ: shooter.z,
      targetX: target.x, targetY: target.y + 0.9, targetZ: target.z,
      targetVx: target.vx || 0, targetVy: target.vy || 0, targetVz: target.vz || 0,
      projSpeed: spd, maxLeadT: 0.36,
    });
    yaw = aim.yaw;
    pitch = aim.pitch;
  }
  const fx = Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = Math.cos(yaw) * Math.cos(pitch);
  const [mx, my, mz] = shooter.muzzlePos || [
    shooter.x + Math.sin(yaw) * 2.1 - Math.cos(yaw) * 0.95,
    shooter.y + 1.32,
    shooter.z + Math.cos(yaw) * 2.1 + Math.sin(yaw) * 0.95,
  ];
  const elId = shooter.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const cDmg = (shooter.isPlayer ? 115 : 52) * (shooter.stats?.cannonDmgMul || 1.0);
  const prevKind = shooter.activeWpnId ? SD_WEAPON_CATALOG[shooter.activeWpnId]?.family : null;
  if (prevKind && prevKind !== 'cannon') {
    shooter.swapT = 0.22; shooter.swapDur = 0.22; shooter.swapToKind = 'cannon';
    if (shooter.isPlayer) { audio.weaponSwap('cannon'); spawnSparks(mx, my, mz, 7, [2.4, 1.8, 0.55], 11); }
  }
  shooter.heldFirearm = 'bazooka';
  shooter.muzzleT = 0.12; shooter.muzzleCol = elCfg.lightCol ? elCfg.lightCol.map((c) => c * 2.3) : [2.4, 1.08, 0.28]; shooter.recoilT = 0.32;
  shooter.recoilKick = 1.48; shooter.fireAimT = 0.92;
  // Thunderous 10-ton Heavy Cannon backward slide recoil + giant ejected brass shell + lingering white cannon smoke!
  const cRec = tuning.cannonRecoil ?? 8.4;
  shooter.vx -= fx * cRec; shooter.vz -= fz * cRec;
  const cSideX = -Math.cos(yaw), cSideZ = Math.sin(yaw);
  if (debris.length < 140) {
    debris.push({
      x: shooter.x + cSideX * 1.05, y: shooter.y + 1.42, z: shooter.z + cSideZ * 1.05,
      vx: cSideX * 6.8 + shooter.vx * 0.3, vy: 6.2, vz: cSideZ * 6.8 + shooter.vz * 0.3,
      rx: 0, ry: 0, rz: 0, vrx: 14, vry: 11, vrz: 12,
      scale: 0.48, tint: [1.65, 1.22, 0.30], life: 1.85, maxLife: 1.85,
    });
  }
  for (let k = 0; k < 3; k++) {
    pushSmoke(mx + fx * k * 0.5, my, mz + fz * k * 0.5, fx * (5.5 - k) + (Math.random() - 0.5) * 2.2, 1.4 + k * 0.4, fz * (5.5 - k) + (Math.random() - 0.5) * 2.2, 1.05 + k * 0.35, 2.2, 0.78, 0.75, 0.72, 0.52, 0.95);
  }
  if (shooter.isPlayer) addShake(0.45);

  projectiles.push({
    kind: 'he', team: shooter.team, owner: shooter, element: elId,
    x: mx, y: my, z: mz, vx: fx * spd, vy: fy * spd, vz: fz * spd,
    len: 3.8, width: 0.24, dmg: cDmg, stagger: 70 * (shooter.stats?.staggerMul || 1.0), splashR: 7.4,
    col: elId !== 'none' ? elCfg.heavyCol : [2.1, 0.88, 0.24], life: 2.6, smokeT: 0,
  });
  pushSmoke(mx, my, mz, -fx * 4, 1.2, -fz * 4, 1.4, 2.0, 0.48, 0.45, 0.42, 0.42, 0.55);
  if (shooter.isPlayer) { audio.heavyCannon(); addShake(0.42); }
}

// 2b. Dedicated Heavy Rail Sniper Shot (Slot 2 Armor/Shield-Breaker Alternative to Heavy Cannon!)
function fireSniper(shooter, target, chargeRatio = 0) {
  let yaw = shooter.aimYaw, pitch = 0;
  if (target && target.alive) {
    const dx = target.x - shooter.x, dy = (target.y + (target.isBoss ? 2.55 : 1.15)) - (shooter.y + 1.38), dz = target.z - shooter.z;
    const dist = Math.hypot(dx, dz) || 1;
    const leadT = Math.min(0.14, dist / Math.max(60, tuning.sniperSpeed || 92));
    yaw = Math.atan2(target.x + target.vx * leadT - shooter.x, target.z + target.vz * leadT - shooter.z);
    pitch = clamp(Math.atan2(dy, dist), -0.45, 0.45);
  }
  const isCharged = chargeRatio >= 0.85;
  const spd = (tuning.sniperSpeed || 92) * (isCharged ? 1.18 : 1.0);
  const fx = Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = Math.cos(yaw) * Math.cos(pitch);
  const [mx, my, mz] = shooter.muzzlePos || [
    shooter.x + Math.sin(yaw) * 2.5 - Math.cos(yaw) * 0.72,
    shooter.y + 1.38,
    shooter.z + Math.cos(yaw) * 2.5 + Math.sin(yaw) * 0.72,
  ];
  const elId = shooter.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const sDmg = Math.round((shooter.isPlayer ? 152 : 58) * (shooter.stats?.cannonDmgMul || 1.0) * (isCharged ? 1.55 : 1.0));

  shooter.heldFirearm = 'sniper';
  shooter.muzzleT = 0.11;
  shooter.muzzleCol = isCharged ? [0.75, 3.2, 3.0] : [0.35, 2.5, 2.4];
  shooter.recoilT = 0.30;
  shooter.recoilKick = isCharged ? 1.75 : 1.45;
  shooter.sniperRecoilT = 0.30;
  shooter.sniperBoltT = 0.72;
  shooter.fireAimT = 1.35;

  // 10-ton backward skid recoil impulse + twin foot brake dust puffs!
  const sRec = (tuning.sniperRecoil ?? 8.5) * (isCharged ? 1.25 : 1.0);
  shooter.vx -= fx * sRec;
  shooter.vz -= fz * sRec;
  const cSideX = -Math.cos(yaw), cSideZ = Math.sin(yaw);
  for (const sgn of [-1, 1]) {
    pushSmoke(
      shooter.x + cSideX * 0.55 * sgn, shooter.y + 0.18, shooter.z + cSideZ * 0.55 * sgn,
      -fx * 3.5 + cSideX * 1.6 * sgn, 1.1, -fz * 3.5 + cSideZ * 1.6 * sgn,
      0.85, 1.85, 0.58, 0.54, 0.48, 0.48, 0.72
    );
  }
  // Eject large gleaming brass sniper casing
  if (debris.length < 140) {
    debris.push({
      x: shooter.x + cSideX * 0.95, y: shooter.y + 1.46, z: shooter.z + cSideZ * 0.95,
      vx: cSideX * 7.2 + shooter.vx * 0.25, vy: 6.8, vz: cSideZ * 7.2 + shooter.vz * 0.25,
      rx: 0, ry: 0, rz: 0, vrx: 18, vry: 13, vrz: 14,
      scale: (tuning.shellScale ?? 0.38) * 1.22, tint: [1.75, 1.34, 0.36], life: 1.9, maxLife: 1.9,
    });
  }
  // Muzzle sonic shock-ring + supersonic emerald-white rail round!
  spawnShockwave(mx, my, mz, isCharged ? 3.4 : 2.5, 0.014, [0.35, 2.6, 2.5], 0.22, false);
  spawnSparks(mx, my, mz, isCharged ? 12 : 8, [0.45, 2.7, 2.6], 18);
  pushSmoke(mx, my, mz, fx * 4.5, 0.9, fz * 4.5, 0.95, 2.1, 0.65, 0.85, 0.88, 0.42, 0.65);

  projectiles.push({
    kind: 'sniper', team: shooter.team, owner: shooter, element: elId,
    x: mx, y: my, z: mz, vx: fx * spd, vy: fy * spd, vz: fz * spd,
    len: isCharged ? 7.4 : 5.6, width: isCharged ? 0.19 : 0.14,
    dmg: sDmg, stagger: (isCharged ? 98 : 68) * (shooter.stats?.staggerMul || 1.0),
    col: elId !== 'none' ? (elCfg.projCol || elCfg.heavyCol || [0.35, 2.6, 2.5]) : (isCharged ? [0.65, 3.1, 2.9] : [0.30, 2.6, 2.5]),
    isCharged, pierced: new Set(), life: 2.2, smokeT: 0,
  });
  if (shooter.isPlayer) {
    audio.heavyCannon();
    audio.metalRicochet();
    addShake(isCharged ? 0.40 : 0.26);
    if (isCharged) addPopup(shooter.x, shooter.y + 3.8, shooter.z, '✦ 精密狙击 · 穿甲暴击!', '#68ffea', true);
  }
}

// 3. Zero-Lock Shoulder Micro-Missile Salvo ([U]) — Dodgeable Enemy Tracking (`3.4 rad/s`) vs Snappy Player Missiles!
function fireMissileSalvo(shooter, count = 4, originOverride = null) {
  const targets = getEnemiesOf(shooter.team);
  if (!targets.length) return false;
  if (shooter.isPlayer && !originOverride) audio.missileLaunch();
  const isEnemy = shooter.team === 'enemy';
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const baseYaw = originOverride ? originOverride.yaw : shooter.aimYaw;
    const spreadAng = baseYaw + side * (0.95 + Math.floor(i / 2) * 0.36) + (Math.random() - 0.5) * 0.18;
    const tgt = targets[i % targets.length];
    missiles.push({
      team: shooter.team, owner: shooter, target: tgt,
      x: originOverride ? originOverride.x : (shooter.x + Math.cos(shooter.aimYaw) * side * 1.1),
      y: originOverride ? originOverride.y : (shooter.y + 1.85),
      z: originOverride ? originOverride.z : (shooter.z - Math.sin(shooter.aimYaw) * side * 1.1),
      vx: Math.sin(spreadAng) * (isEnemy ? 22 : 26) + (originOverride ? 0 : shooter.vx * 0.35),
      vy: 7.5 + Math.random() * 5.5,
      vz: Math.cos(spreadAng) * (isEnemy ? 22 : 26) + (originOverride ? 0 : shooter.vz * 0.35),
      maxSpd: isEnemy ? 46 : 58,
      // Enemy missiles use fair 3.4 rad/s turn rate so a clean lateral [Shift] drift-dash shakes them off!
      turnRate: isEnemy ? 3.4 : 6.8,
      dmg: shooter.isPlayer ? 52 : 22, stagger: 20, splashR: isEnemy ? 3.8 : 5.2,
      age: 0, life: isEnemy ? 2.3 : 2.6, puffT: 0, trail: [],
      col: shooter.team === 'player' ? [0.58, 0.62, 0.66] : [0.56, 0.52, 0.48],
    });
  }
  return true;
}

// 4. Autonomous Orbiting Drones ([I]) — Configurable Beam Intercept OR Multi-Missile Lock-On Pod (100% Destructible!)
function destroyDrone(idx, killerTeam = 'player') {
  const dr = drones[idx];
  if (!dr) return;
  spawnSparks(dr.x, dr.y, dr.z, 16, [3.0, 1.5, 0.38], 22, true);
  spawnArmorDebris(dr.x, dr.y, dr.z, 5, dr.team === 'enemy' ? [0.85, 0.22, 0.22] : [0.45, 0.85, 1.0], 0, 0, 15);
  pushSmoke(dr.x, dr.y, dr.z, 0, 1.4, 0, 1.9, 2.2, 0.35, 0.32, 0.30, 0.62, 0.75);
  if (killerTeam === 'player' && dr.team === 'enemy') {
    audio.armorCrunch(false);
  }
  drones.splice(idx, 1);
}

function deployInterceptDrones(shooter, count = 2) {
  if (shooter.isPlayer) audio.funnelDeploy();
  const isEnemy = shooter.team === 'enemy';
  const mode = shooter.loadout?.build?.droneMode || (isEnemy ? 'intercept' : 'missile_pod');
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    drones.push({
      team: shooter.team, owner: shooter, mode,
      hp: isEnemy ? 75 : 95, maxHp: isEnemy ? 75 : 95,
      x: shooter.x + Math.cos(ang) * 2.5,
      y: shooter.y + 2.4 + (i % 2) * 0.9,
      z: shooter.z + Math.sin(ang) * 2.5,
      vx: Math.cos(ang) * 18, vy: 2, vz: Math.sin(ang) * 18,
      orbitAng: ang,
      // Fair 12m orbit distance for enemy drones so shots & red laser telegraphs are cleanly readable!
      orbitRad: isEnemy ? (12.0 + (i % 2) * 2.0) : (7.2 + (i % 2) * 2.0),
      fireCd: isEnemy ? (1.1 + i * 0.35) : (0.35 + i * 0.18),
      aimT: 0, aimDur: 0.45, aimTx: 0, aimTy: 0, aimTz: 0, aimTarget: null,
      life: 10.5,
    });
  }
}

function getWeaponIdForSlot(mech, slot) {
  const b = mech?.loadout?.build;
  if (!b) return 'rifle_01';
  if (slot === 'cannon') return b.cannonId || 'cannon_01';
  if (slot === 'melee') return b.meleeId || 'long_saber';
  return b.rifleId || 'rifle_01';
}

function switchPlayerWeapon(targetSlot, silent = false) {
  if (!player || !player.alive) return;
  if (player.heldSlot === targetSlot) return;
  const prevWpn = getWeaponIdForSlot(player, player.heldSlot);
  const nextWpn = getWeaponIdForSlot(player, targetSlot);
  const nextFam = targetSlot === 'cannon' ? 'cannon' : targetSlot === 'melee' ? 'saber' : 'rifle';
  player.swapFromWpn = prevWpn;
  player.heldSlot = targetSlot;
  clearRedlineVentIntent(player.redlineState);
  player.sniperStartedInRedline = false;
  if (player.loadout?.build) player.loadout.build.weapon = nextWpn;
  player.heldFirearm = targetSlot === 'cannon' ? 'bazooka' : 'rifle';
  player.swapDur = 0.28;
  player.swapT = player.swapDur;
  player.swapToKind = nextFam;
  player.swapLatched = false;
  player.fireAimT = 0;
  player.meleeWindowT = 0;
  hqRenderer.ensureWeaponLoaded(nextWpn);
  if (!silent) {
    audio.weaponSwap(nextFam);
    const col = targetSlot === 'melee' ? [0.55, 2.35, 3.1] : targetSlot === 'cannon' ? [2.5, 1.7, 0.45] : [1.8, 2.2, 2.6];
    spawnSparks(player.x, player.y + 1.32, player.z, 9, col, 12, true);
  }
}

function cyclePlayerWeapon() {
  if (!player || !player.alive) return;
  const order = ['rifle', 'cannon', 'melee'];
  const next = order[(order.indexOf(player.heldSlot) + 1) % order.length];
  switchPlayerWeapon(next);
}

// 5. Hardcore EXVS Melee Dash-Slash ([J] when holding Blade, OR Auto-Draw Execution from Gun on Staggered Foe!)
function findStaggerExecutionTarget(shooter, locked) {
  if (!shooter.isPlayer) return null;
  const maxExecRange = 17.5;
  if (locked && locked.alive && locked.staggeredT > 0 && Math.hypot(locked.x - shooter.x, locked.z - shooter.z) <= maxExecRange) {
    return locked;
  }
  let best = null, bestD = maxExecRange;
  for (const e of getEnemiesOf(shooter.team)) {
    if (e.staggeredT <= 0) continue;
    const d = Math.hypot(e.x - shooter.x, e.z - shooter.z);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function getMeleeWeaponProfile(wpnId) {
  if (wpnId === 'winged_greatsword' || wpnId === 'crimson') {
    // Heavy Greatsword / Halberd: weighty deliberate cleave, huge stagger & sweeping blade trail!
    return { weightClass: 'heavy', spdMul: 0.84, hitstopMul: 1.48, staggerMul: 1.28, waveSpeedMul: 1.05, waveWidthMul: 1.48, waveRangeMul: 1.26, trailLife: 0.25, afterimage: false };
  }
  if (wpnId === 'long_saber') {
    // Rapid Anime Odachi / Iaido Blade: blazing fast whip-cuts, sleek afterimages & long energy wave!
    return { weightClass: 'light', spdMul: 1.16, hitstopMul: 1.05, staggerMul: 1.02, waveSpeedMul: 1.20, waveWidthMul: 1.24, waveRangeMul: 1.32, trailLife: 0.17, afterimage: true };
  }
  if (wpnId === 'saber_04' || wpnId === 'saber_03') {
    return { weightClass: 'light', spdMul: 1.18, hitstopMul: 1.00, staggerMul: 1.00, waveSpeedMul: 1.08, waveWidthMul: 1.12, waveRangeMul: 1.10, trailLife: 0.16, afterimage: true };
  }
  return { weightClass: 'light', spdMul: 1.22, hitstopMul: 0.92, staggerMul: 0.96, waveSpeedMul: 1.0, waveWidthMul: 0.98, waveRangeMul: 1.0, trailLife: 0.15, afterimage: true };
}

function spawnAfterimage(m, tint = null, life = 0.28) {
  if (!m || !modularReady) return;
  const wClass = getMeleeWeightClass(m.activeWpnId, SD_WEAPON_CATALOG[m.activeWpnId]?.family);
  const pose = m.meleeT > 0
    ? evalMeleePose(m.meleeMove, clamp(1 - m.meleeT / Math.max(0.01, m.meleeDur), 0, 1), wClass)
    : null;
  const elId = m.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const defTint = elId === 'none'
    ? [0.38, 1.55, 2.25]
    : [elCfg.slashCol[0] * 0.65, elCfg.slashCol[1] * 0.65, elCfg.slashCol[2] * 0.65];
  afterimages.push({
    x: m.x, y: m.y, z: m.z,
    moveYaw: m.moveYaw, aimYaw: m.aimYaw,
    pitch: m.pitch, bank: m.bank, scale: m.scale,
    loadout: m.loadout, activeWpnId: m.activeWpnId,
    pose, wingOpen: m.wingOpen,
    tint: tint || defTint,
    life, maxLife: life,
  });
  if (afterimages.length > 12) afterimages.shift();
}

function spawnSwordWave(shooter, opts) {
  const elId = shooter.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const wProf = getMeleeWeaponProfile(shooter.activeWpnId);
  const yaw = opts.yaw ?? shooter.aimYaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const spd = (opts.speed || 46) * wProf.waveSpeedMul;
  const range = (opts.range || 28) * wProf.waveRangeMul;
  swordWaves.push({
    kind: opts.kind || 'fissure', // 'fissure' (vertical ground wave) | 'crescent' (wide horizontal iaido moon wave)
    team: shooter.team,
    owner: shooter,
    x: (opts.x ?? shooter.x) + fx * 2.2,
    y: opts.y ?? (shooter.y + 1.15),
    z: (opts.z ?? shooter.z) + fz * 2.2,
    vx: fx * spd, vz: fz * spd,
    yaw,
    width: (opts.width || 4.2) * wProf.waveWidthMul,
    height: (opts.height || 3.8) * wProf.waveWidthMul,
    dmg: opts.dmg || 145,
    stagger: opts.stagger || 52,
    knock: opts.knock || 24,
    col: opts.col || elCfg.slashCol,
    element: elId,
    life: range / Math.max(10, spd),
    maxLife: range / Math.max(10, spd),
    hitIds: new Set(),
    decalT: 0,
  });
  if (shooter.isPlayer && audio.swordQiWave) audio.swordQiWave(opts.kind === 'crescent');
}

function applyMeleeHitbox(shooter, opts) {
  const elId = shooter.loadout?.build?.element || 'none';
  const reachMul = shooter.stats?.meleeReachMul || 1.0;
  const mDmgMul = shooter.stats?.meleeDmgMul || 1.0;
  const sMul = shooter.stats?.staggerMul || 1.0;
  const wProf = getMeleeWeaponProfile(shooter.activeWpnId);
  const yaw = opts.yaw ?? shooter.aimYaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const cx = opts.cx ?? (shooter.x + fx * (opts.forwardOff ?? 1.2));
  const cz = opts.cz ?? (shooter.z + fz * (opts.forwardOff ?? 1.2));
  const rad = (opts.radius ?? 6.4) * reachMul;
  const heavy = !!opts.heavy;
  const isFinisher = !!opts.finisher;

  let hitAny = false;
  for (const e of getEnemiesOf(shooter.team)) {
    const d = Math.hypot(e.x - cx, e.z - cz);
    if (d <= rad + e.radius && Math.abs(e.y - shooter.y) < (opts.vertTol ?? 5.8)) {
      hitAny = true;
      damageMech(e, (opts.dmg ?? 96) * mDmgMul, shooter, {
        kx: fx * (opts.knock ?? (heavy ? 32 : 14)),
        kz: fz * (opts.knock ?? (heavy ? 32 : 14)),
        staggerDmg: (opts.stagger ?? (heavy ? 82 : 42)) * sMul,
        isMelee: true, isHeavy: heavy, isExecution: !!opts.isExecution, launch: !!opts.launch, element: elId,
        hitX: e.x - fx * 0.6, hitY: e.y + 1.25, hitZ: e.z - fz * 0.6,
      });
    }
  }
  // Also check interactive Energy Barrels & Shield Pylons inside melee arc!
  for (const br of barrels) {
    if (br.alive && Math.hypot(br.x - cx, br.z - cz) <= rad + 1.2) {
      hitAny = true;
      detonateBarrel(br, shooter);
    }
  }
  for (const py of pylons) {
    if (py.alive && Math.hypot(py.x - cx, py.z - cz) <= rad + 1.4) {
      hitAny = true;
      damagePylon(py, (opts.dmg ?? 96) * 1.4, shooter);
    }
  }
  for (let i = drones.length - 1; i >= 0; i--) {
    const dr = drones[i];
    if (dr.team !== shooter.team && Math.hypot(dr.x - cx, dr.z - cz) <= rad + 1.4 && Math.abs(dr.y - shooter.y) < 6.8) {
      hitAny = true;
      destroyDrone(i, shooter.team);
    }
  }
  if (hitAny) {
    if (isFinisher) {
      // P0-07: Balanced finisher refill (+38 boost for clean dodge-out instead of infinite 100% loop)
      shooter.boost = Math.min(shooter.maxBoost, shooter.boost + 38);
      if (shooter.isPlayer) {
        shooter.reserveAmmo = Math.min(240, shooter.reserveAmmo + 15);
        if (shooter.ammo < shooter.maxAmmo && shooter.reserveAmmo > 0) {
          const take = Math.min(shooter.maxAmmo - shooter.ammo, shooter.reserveAmmo);
          shooter.ammo += take;
          shooter.reserveAmmo -= take;
          shooter.reloadT = 0;
          audio.reloadClick(true);
        }
      }
    } else {
      // P0-07: Modest +10 boost on normal melee hit (never exceeds meleeBoostCost so mashing J cannot generate infinite boost!)
      shooter.boost = Math.min(shooter.maxBoost, shooter.boost + 10);
    }
    if (shooter.isPlayer) {
      const hs = (heavy ? 0.082 : 0.044) * wProf.hitstopMul;
      triggerHitstop(hs, heavy ? 0.95 : 0.45);
      if (heavy) {
        cam.zoomPunch = Math.max(cam.zoomPunch, 0.42);
        chroma = Math.max(chroma, 0.38);
      }
    }
  }
  return hitAny;
}

function triggerIaidoRelease(shooter, target, chargeAmt = 1.0) {
  const full = chargeAmt >= 0.85;
  const elId = shooter.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const reachMul = shooter.stats?.meleeReachMul || 1.0;
  const wProf = getMeleeWeaponProfile(shooter.activeWpnId);
  let yaw = shooter.aimYaw;
  if (target && target.alive) yaw = Math.atan2(target.x - shooter.x, target.z - shooter.z);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);

  shooter.iaidoCharging = false;
  shooter.iaidoCharge = 0;
  shooter.iaidoHoldT = 0;
  shooter.iaidoChimed = false;
  shooter.aimYaw = yaw;
  shooter.moveYaw = yaw;
  shooter.meleeMove = 'iaido_release';
  shooter.meleeStep = 4;
  shooter.meleeDur = MELEE_MOVE_META.iaido_release.dur / wProf.spdMul;
  shooter.meleeT = shooter.meleeDur;
  shooter.meleeCancelAt = MELEE_MOVE_META.iaido_release.cancelAt;
  shooter.meleeWindowT = 0.85;
  shooter.meleeEventsDone = 0;
  shooter.meleeYaw = yaw;
  shooter.vx = fx * (full ? 34 : 24);
  shooter.vz = fz * (full ? 34 : 24);

  if (full) spawnAfterimage(shooter, null, 0.30);

  // Giant horizontal draw-cut arc + flying crescent moon sword-qi wave!
  slashes.push({
    shape: 'arc',
    x: shooter.x + fx * 1.4, y: shooter.y + 1.35, z: shooter.z + fz * 1.4,
    yaw, sweepDir: -1, tilt: -0.06,
    radius: (full ? 8.4 : 6.4) * reachMul, span: full ? 4.2 : 3.2,
    col: elId !== 'none' ? elCfg.slashCol : (full ? [2.6, 2.1, 0.78] : elCfg.slashCol),
    width: full ? 2.25 : 1.55, coreW: full ? 0.82 : 0.52,
    life: 0.36, maxLife: 0.36,
  });
  spawnElementalSlashFX(elId, 'arc', shooter.x + fx * 1.4, shooter.y + 1.35, shooter.z + fz * 1.4, yaw, (full ? 7.6 : 5.8) * reachMul, -1);

  if (shooter.isPlayer && shooter.evadeBuffT > 0 && lab.chips.has('evade_iaido')) {
    shooter.evadeBuffT = 0;
  }
  const evadeIaidoMul = (shooter.isPlayer && full && lab.chips.has('evade_iaido')) ? 1.55 : 1.0;

  spawnSwordWave(shooter, {
    kind: 'crescent',
    yaw,
    speed: full ? 56 : 44,
    range: full ? (lab.chips.has('perfect_iaido') ? 44 : 34) : 22,
    width: full ? (lab.chips.has('perfect_iaido') ? 14.5 : 12.2) : 8.2,
    height: 1.4,
    dmg: Math.round((full ? 215 : 138) * evadeIaidoMul),
    stagger: Math.round((full ? 82 : 48) * evadeIaidoMul),
    knock: full ? 30 : 18,
    col: elCfg.slashCol,
    cleaveProjectiles: full && lab.chips.has('perfect_iaido'),
  });

  if (shooter.isPlayer) {
    audio.saberSlash(2);
    addShake(full ? 1.05 : 0.55);
    if (full) {
      cam.zoomPunch = Math.max(cam.zoomPunch, 0.42);
      chroma = Math.max(chroma, 0.32);
      spawnShockwave(shooter.x + fx * 1.5, shooter.y + 1.1, shooter.z + fz * 1.5, 11.5, 0.022, elCfg.slashCol, 0.28, true, 0.45, false);
    }
  }

  applyMeleeHitbox(shooter, {
    yaw, forwardOff: 2.2, radius: full ? 8.8 : 6.8,
    dmg: full ? 195 : 122, stagger: full ? 86 : 48, knock: full ? 32 : 18,
    heavy: full, finisher: full, boostGain: 0.50,
  });
}

function triggerMelee(shooter, target, forcedMove = null) {
  if (shooter.isPlayer && shooter.heldSlot !== 'melee') {
    const nextWpn = getWeaponIdForSlot(shooter, 'melee');
    shooter.heldSlot = 'melee';
    if (shooter.loadout?.build) shooter.loadout.build.weapon = nextWpn;
    shooter.activeWpnId = nextWpn;
    shooter.swapT = 0;
    audio.weaponSwap('saber');
    spawnSparks(shooter.x, shooter.y + 1.30, shooter.z, 10, [0.55, 2.35, 3.1], 14, true);
  }

  const elId = shooter.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const reachMul = shooter.stats?.meleeReachMul || 1.0;
  const mDmgMul = shooter.stats?.meleeDmgMul || 1.0;
  const wProf = getMeleeWeaponProfile(shooter.activeWpnId);

  // 1. CHECK FOR DEDICATED STAGGER EXECUTION ("破防处决 · 瞬闪三连十字斩")!
  const execTarget = !forcedMove ? findStaggerExecutionTarget(shooter, target) : null;
  if (execTarget) {
    const yaw = Math.atan2(execTarget.x - shooter.x, execTarget.z - shooter.z);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    // Leave 1st cold-hologram afterimage at blink departure point!
    spawnAfterimage(shooter, [0.45, 1.85, 2.65], 0.38);
    spawnShockwave(shooter.x, shooter.y + 1.0, shooter.z, 7.5, 0.018, [0.55, 2.4, 3.0], 0.24, true);
    shooter.x = execTarget.x - fx * 2.6;
    shooter.z = execTarget.z - fz * 2.6;
    shooter.y = Math.max(sampleGroundHeight(shooter.x, shooter.z, execTarget.y) + 0.85, execTarget.y);
    shooter.aimYaw = yaw; shooter.moveYaw = yaw;
    shooter.vx = fx * 20; shooter.vz = fz * 20;
    shooter.iframeT = Math.max(shooter.iframeT, (tuning.execDur || 1.35) + 0.25);
    shooter.meleeMove = 'execution';
    shooter.meleeStep = 4;
    shooter.meleeDur = tuning.execDur || 1.35;
    shooter.meleeT = shooter.meleeDur;
    shooter.meleeCancelAt = MELEE_MOVE_META.execution.cancelAt;
    shooter.meleeWindowT = 0.95;
    shooter.meleeEventsDone = 0;
    shooter.meleeTargetId = execTarget.id;
    shooter.meleeYaw = yaw;

    // Strike 1 of Phantom Triple-Cross Execution: Diagonal Cut #1!
    slashes.push({
      shape: 'arc',
      x: execTarget.x, y: execTarget.y + 1.65, z: execTarget.z,
      yaw, sweepDir: 1, tilt: -0.46,
      radius: 6.4 * reachMul, span: 3.1,
      col: elCfg.slashCol, width: 1.55, coreW: 0.65,
      life: 0.36, maxLife: 0.36,
    });
    audio.saberSlash(0);
    damageMech(execTarget, 90 * mDmgMul, shooter, {
      kx: fx * 6, kz: fz * 6, staggerDmg: 0,
      isMelee: true, isHeavy: false, element: elId,
      hitX: execTarget.x, hitY: execTarget.y + 1.35, hitZ: execTarget.z,
    });
    if (shooter.isPlayer) {
      slowMo = Math.max(slowMo, (tuning.execDur || 1.35) * 0.78);
      cam.zoomPunch = Math.max(cam.zoomPunch, 0.65);
    }
    return;
  }

  let yaw = shooter.aimYaw, dist = 16;
  if (target && target.alive) {
    yaw = Math.atan2(target.x - shooter.x, target.z - shooter.z);
    dist = Math.hypot(target.x - shooter.x, target.z - shooter.z);
  }
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const floorY = sampleGroundHeight(shooter.x, shooter.z, shooter.y);
  const isAirborne = shooter.y > floorY + 2.25;

  // 2. DETERMINE EXACT XIANXIA SWORD MOVE (Contextual Dash-Flash / Air-Plunge / 5-Hit Ground Combo!)
  let moveId = forcedMove;
  if (!moveId) {
    if (shooter.isPlayer && (shooter.dashT > 0 || shooter.dashMeleeWindowT > 0)) {
      moveId = 'dash_flash';
      shooter.dashMeleeWindowT = 0;
    } else if (shooter.isPlayer && isAirborne) {
      moveId = 'air_plunge';
    } else {
      const nextIdx = shooter.meleeWindowT > 0 ? (shooter.meleeStep + 1) % 5 : 0;
      const seq = ['combo_1', 'combo_2', 'combo_3', 'combo_4', 'combo_5'];
      moveId = seq[nextIdx];
    }
  }

  const meta = MELEE_MOVE_META[moveId] || MELEE_MOVE_META.combo_1;
  if (shooter.isPlayer && moveId !== 'execution') {
    // Deliberate melee stamina cost — prevents mindless infinite [J] mashing!
    shooter.boost = Math.max(0, shooter.boost - (tuning.meleeBoostCost ?? 14));
  }
  shooter.meleeMove = moveId;
  shooter.meleeStep = meta.step;
  // Weighty, deliberate swing cadence driven live by tuning.meleeSpeedMul!
  shooter.meleeDur = (meta.dur * (tuning.meleeSpeedMul ?? 1.32)) / (moveId === 'execution' ? 1 : wProf.spdMul);
  shooter.meleeT = shooter.meleeDur;
  shooter.meleeCancelAt = Math.max(tuning.meleeCancelAt ?? 0.78, meta.cancelAt);
  // Light Saber / Odachi rapid sword-dance leaves a crisp 3D afterimage on combo 3/4/5 & dash_flash!
  if (wProf.afterimage && (moveId === 'combo_3' || moveId === 'combo_4' || moveId === 'combo_5' || moveId === 'dash_flash')) {
    spawnAfterimage(shooter, elCfg.slashCol || [0.45, 1.95, 2.85], 0.28);
  }
  // Heavy Greatsword overhead slam (combo_5 / air_plunge) shatters the basalt ground with scorch crack & debris!
  if (wProf.weightClass === 'heavy' && (moveId === 'combo_5' || moveId === 'air_plunge')) {
    const gx = shooter.x + fx * 3.4, gz = shooter.z + fz * 3.4;
    const gy = sampleGroundHeight(gx, gz, shooter.y);
    setTimeout(() => {
      if (!shooter || !shooter.alive) return;
      if (gy < 0.5) engine.stampScorchBlast(gx, gz, 3.2, 0.82);
      spawnArmorDebris(gx, gy + 0.35, gz, 10, [0.18, 0.20, 0.24], fx * 8, fz * 8, 18);
      spawnShockwave(gx, gy + 0.25, gz, 8.5, 0.022, elCfg.slashCol || [2.8, 1.55, 0.42], 0.28, false);
      addShake(0.65);
    }, Math.round(shooter.meleeDur * 440));
  }
  shooter.meleeWindowT = 1.05;
  if (moveId === 'combo_5') shooter.meleeRecoverCd = 0.46;
  else if (moveId === 'dash_flash') shooter.meleeRecoverCd = 0.24;
  shooter.meleeEventsDone = 0;
  shooter.meleeTargetId = target?.id ?? -1;
  shooter.meleeYaw = yaw;
  shooter.aimYaw = yaw;
  shooter.moveYaw = yaw;

  // 3D EXVS Magnetic Homing Dash-Chase: match target's 3D altitude so you can intercept & air-juggle launched enemies!
  if (shooter.isPlayer && target && target.alive && dist <= 22) {
    const dy = (target.y + 0.2) - shooter.y;
    if (Math.abs(dy) > 0.6) shooter.vy = clamp(dy * 5.2, -16, 18);
  }
  // ── DISPATCH MOVE-SPECIFIC KINETICS, 3D SLASH GEOMETRY & IMMEDIATE HITBOX ──
  if (moveId === 'dash_flash') {
    // 身法 · 一闪穿身突刺 (Supersonic pierce right THROUGH the enemy with 3D holographic afterimages!)
    const rush = Math.min(68, 42 + dist * 1.15);
    shooter.vx = fx * rush; shooter.vz = fz * rush;
    shooter.iframeT = Math.max(shooter.iframeT, 0.24);
    spawnAfterimage(shooter, null, 0.28);
    slashes.push({
      shape: 'thrust',
      x: shooter.x + fx * 0.6, y: shooter.y + 1.25, z: shooter.z + fz * 0.6,
      yaw, len: 13.5 * reachMul, width: 1.45, coreW: 0.56,
      col: elCfg.slashCol, life: 0.28, maxLife: 0.28,
    });
    spawnElementalSlashFX(elId, 'thrust', shooter.x + fx * 0.8, shooter.y + 1.25, shooter.z + fz * 0.8, yaw, 12.0 * reachMul, 1);
    if (shooter.isPlayer) {
      audio.saberSlash(1);
      audio.boostDash();
      addShake(0.55);
      spawnShockwave(shooter.x, shooter.y + 1.1, shooter.z, 7.2, 0.016, elCfg.slashCol, 0.22, true);
    }
    applyMeleeHitbox(shooter, {
      yaw, forwardOff: 4.2, radius: 7.4, dmg: 118, stagger: 56, knock: 16,
      heavy: false, boostGain: 0.42,
    });
  } else if (moveId === 'air_plunge') {
    // 身法 · 凌空坠星下劈 (Dive straight down toward target/terrain — impact detonates in stepMeleeTimedEvents!)
    const rush = Math.min(34, 14 + dist * 0.75);
    shooter.vx = fx * rush; shooter.vz = fz * rush;
    shooter.vy = Math.min(shooter.vy, -24);
    if (shooter.isPlayer) audio.saberSlash(0);
  } else if (moveId === 'combo_1') {
    // 一式 · 掠影突刺 (Fast low linear piercing thrust!)
    const rush = Math.min(54, 26 + dist * 1.35);
    shooter.vx = fx * rush; shooter.vz = fz * rush;
    slashes.push({
      shape: 'thrust',
      x: shooter.x + fx * 2.2, y: shooter.y + 1.25, z: shooter.z + fz * 2.2,
      yaw, len: 9.8 * reachMul, width: 1.15, coreW: 0.46,
      col: elCfg.slashCol, life: 0.22, maxLife: 0.22,
    });
    spawnElementalSlashFX(elId, 'thrust', shooter.x + fx * 2.2, shooter.y + 1.25, shooter.z + fz * 2.2, yaw, 9.2 * reachMul, 1);
    if (shooter.isPlayer) { audio.saberSlash(0); addShake(0.32); }
    applyMeleeHitbox(shooter, { yaw, forwardOff: 3.0, radius: 6.4, dmg: 78, stagger: 32, knock: 12, boostGain: 0.08 });
  } else if (moveId === 'combo_2') {
    // 二式 · 逆撩破空 (Reverse rising diagonal sky-splitter!)
    const rush = Math.min(48, 22 + dist * 1.2);
    shooter.vx = fx * rush; shooter.vz = fz * rush;
    slashes.push({
      shape: 'arc',
      x: shooter.x + fx * 1.4, y: shooter.y + 1.55, z: shooter.z + fz * 1.4,
      yaw, sweepDir: -1, tilt: -0.44,
      radius: 5.4 * reachMul, span: 2.9,
      col: elCfg.slashCol, width: 1.35, coreW: 0.50,
      life: 0.26, maxLife: 0.26,
    });
    spawnElementalSlashFX(elId, 'arc', shooter.x + fx * 1.4, shooter.y + 1.55, shooter.z + fz * 1.4, yaw, 5.2 * reachMul, -1);
    if (shooter.isPlayer) { audio.saberSlash(1); addShake(0.38); }
    applyMeleeHitbox(shooter, { yaw, forwardOff: 1.6, radius: 6.6, dmg: 86, stagger: 36, knock: 14, boostGain: 0.08, launch: true });
  } else if (moveId === 'combo_3') {
    // 三式 · 御风十字双斩 (Aerial X-Cross Twin Slash: Cut A now, Cut B at u >= 0.42!)
    const rush = Math.min(46, 20 + dist * 1.15);
    shooter.vx = fx * rush; shooter.vz = fz * rush;
    slashes.push({
      shape: 'arc',
      x: shooter.x + fx * 1.5, y: shooter.y + 1.65, z: shooter.z + fz * 1.5,
      yaw, sweepDir: 1, tilt: -0.42,
      radius: 5.6 * reachMul, span: 2.8,
      col: elCfg.slashCol, width: 1.28, coreW: 0.48,
      life: 0.26, maxLife: 0.26,
    });
    spawnElementalSlashFX(elId, 'arc', shooter.x + fx * 1.5, shooter.y + 1.65, shooter.z + fz * 1.5, yaw, 5.4 * reachMul, 1);
    if (shooter.isPlayer) { audio.saberSlash(0); addShake(0.36); }
    applyMeleeHitbox(shooter, { yaw, forwardOff: 1.6, radius: 6.8, dmg: 68, stagger: 32, knock: 8, boostGain: 0.24 });
  } else if (moveId === 'combo_4') {
    // 四式 · 腾云 360° 旋风斩 (Cloud-Tread 360° Boost Spin Hurricane Cleave!)
    const rush = Math.min(44, 18 + dist * 1.0);
    shooter.vx = fx * rush; shooter.vz = fz * rush;
    slashes.push({
      shape: 'arc',
      x: shooter.x, y: shooter.y + 1.60, z: shooter.z,
      yaw, sweepDir: 1, tilt: 0,
      radius: 6.8 * reachMul, span: Math.PI * 2,
      col: elCfg.slashCol, width: 1.75, coreW: 0.65,
      life: 0.34, maxLife: 0.34,
    });
    spawnElementalSlashFX(elId, 'arc', shooter.x, shooter.y + 1.60, shooter.z, yaw, 6.4 * reachMul, 1);
    if (shooter.isPlayer) { audio.saberSlash(2); addShake(0.62); }
    applyMeleeHitbox(shooter, { yaw, forwardOff: 0, radius: 8.2, dmg: 105, stagger: 44, knock: 20, boostGain: 0.10, launch: true });
  } else if (moveId === 'combo_5') {
    // 终式 · 天坠开山纵劈 (Rocket leap overhead -> vertical mountain-splitter slam + elemental fissure wave at u >= 0.46!)
    const rush = Math.min(48, 22 + dist * 1.1);
    shooter.vx = fx * rush; shooter.vz = fz * rush;
    if (shooter.isPlayer) audio.boostDash();
  }
}

function stepMeleeTimedEvents(m, dt) {
  if (m.meleeT <= 0) return;
  const u = clamp(1 - m.meleeT / Math.max(0.01, m.meleeDur), 0, 1);
  const yaw = m.meleeYaw ?? m.aimYaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const elId = m.loadout?.build?.element || 'none';
  const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
  const reachMul = m.stats?.meleeReachMul || 1.0;
  const mDmgMul = m.stats?.meleeDmgMul || 1.0;

  if (m.meleeMove === 'combo_3' && m.meleeEventsDone === 0 && u >= 0.42) {
    // 2nd opposing slash of 御风十字双斩 forming crisp 'X' cross!
    m.meleeEventsDone = 1;
    slashes.push({
      shape: 'arc',
      x: m.x + fx * 1.5, y: m.y + 1.65, z: m.z + fz * 1.5,
      yaw, sweepDir: -1, tilt: 0.44,
      radius: 5.8 * reachMul, span: 2.9,
      col: elCfg.slashCol, width: 1.38, coreW: 0.54,
      life: 0.28, maxLife: 0.28,
    });
    spawnElementalSlashFX(elId, 'arc', m.x + fx * 1.5, m.y + 1.65, m.z + fz * 1.5, yaw, 5.6 * reachMul, -1);
    if (m.isPlayer) { audio.saberSlash(1); addShake(0.45); }
    applyMeleeHitbox(m, { yaw, forwardOff: 1.8, radius: 7.0, dmg: 76, stagger: 38, knock: 14, boostGain: 0.26 });
  } else if (m.meleeMove === 'combo_5' && m.meleeEventsDone === 0 && u >= 0.48) {
    // Impact frame of 终式 · 天坠开山纵劈: Vertical crescent blade curtain + travelling ground-splitting fissure sword-qi wave!
    m.meleeEventsDone = 1;
    const gY = sampleGroundHeight(m.x, m.z, m.y);
    m.squat = Math.max(m.squat, 0.85);
    m.squatVel = 1.8;
    slashes.push({
      shape: 'vertical',
      x: m.x + fx * 1.2, y: gY + 1.2, z: m.z + fz * 1.2,
      yaw, radius: 6.4 * reachMul, width: 2.0, coreW: 0.72,
      col: elCfg.slashCol, life: 0.36, maxLife: 0.36,
    });
    spawnElementalSlashFX(elId, 'vertical', m.x + fx * 1.2, gY + 1.2, m.z + fz * 1.2, yaw, 6.2 * reachMul, 1);
    spawnSwordWave(m, {
      kind: 'fissure',
      yaw, x: m.x, y: gY + 1.25, z: m.z,
      speed: 48, range: 26, width: 3.6, height: 4.4,
      dmg: 145, stagger: 64, knock: 26, col: elCfg.slashCol,
    });
    if (gY < 0.5) engine.stampScorchBlast(m.x + fx * 3.4, m.z + fz * 3.4, 3.6, 0.78);
    spawnShockwave(m.x + fx * 2.5, gY + 0.6, m.z + fz * 2.5, 11.8, 0.026, elCfg.slashCol, 0.34, true);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pushSmoke(m.x + fx * 2.4 + Math.cos(a) * 1.2, gY + 0.4, m.z + fz * 2.4 + Math.sin(a) * 1.2, Math.cos(a) * 7.5, 1.4, Math.sin(a) * 7.5, 1.7, 2.3, 0.46, 0.39, 0.31, 0.52, 0.82);
    }
    if (m.isPlayer) {
      audio.saberSlash(2);
      audio.hitImpact(true);
      addShake(0.95);
    }
    applyMeleeHitbox(m, {
      yaw, forwardOff: 2.8, radius: 8.4, dmg: 185, stagger: 92, knock: 34,
      heavy: true, finisher: true,
    });
  } else if (m.meleeMove === 'dash_flash') {
    if (m.meleeEventsDone === 0 && u >= 0.16) {
      m.meleeEventsDone = 1;
      spawnAfterimage(m, null, 0.26);
    } else if (m.meleeEventsDone === 1 && u >= 0.36) {
      m.meleeEventsDone = 2;
      spawnAfterimage(m, null, 0.24);
    }
  } else if (m.meleeMove === 'air_plunge') {
    const gY = sampleGroundHeight(m.x, m.z, m.y);
    const landed = m.y <= gY + 1.35;
    if (!landed && u < 0.52) {
      m.vy = -34;
    }
    if (m.meleeEventsDone === 0 && (landed || u >= 0.46)) {
      m.meleeEventsDone = 1;
      m.y = Math.max(gY + 0.85, m.y);
      m.vy = 0;
      m.squat = Math.max(m.squat, 0.95);
      m.squatVel = 2.2;
      slashes.push({
        shape: 'vertical',
        x: m.x + fx * 1.0, y: gY + 1.1, z: m.z + fz * 1.0,
        yaw, radius: 6.2 * reachMul, width: 2.1, coreW: 0.78,
        col: elCfg.slashCol, life: 0.36, maxLife: 0.36,
      });
      if (gY < 0.5) engine.stampScorchBlast(m.x + fx * 1.8, m.z + fz * 1.8, 4.2, 0.82);
      spawnShockwave(m.x + fx * 1.5, gY + 0.5, m.z + fz * 1.5, 13.0, 0.028, elCfg.slashCol, 0.36, true);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        pushSmoke(m.x + Math.cos(a) * 1.4, gY + 0.42, m.z + Math.sin(a) * 1.4, Math.cos(a) * 9.0, 1.6, Math.sin(a) * 9.0, 1.8, 2.5, 0.48, 0.40, 0.32, 0.56, 0.90);
      }
      if (m.isPlayer) {
        audio.saberSlash(2);
        audio.hitImpact(true);
        addShake(1.0);
      }
      applyMeleeHitbox(m, {
        yaw, forwardOff: 1.5, radius: 9.0, dmg: 165, stagger: 84, knock: 28,
        heavy: true, finisher: true,
      });
    }
  } else if (m.meleeMove === 'execution') {
    const execTarget = mechs.find((e) => e.id === m.meleeTargetId && e.alive);
    const tx = execTarget ? execTarget.x : (m.x + fx * 2.5);
    const ty = execTarget ? execTarget.y : m.y;
    const tz = execTarget ? execTarget.z : (m.z + fz * 2.5);
    if (m.meleeEventsDone === 0 && u >= 0.30) {
      // Strike 2: Blink to opposite flank leaving afterimage #2 + rising counter-cross cut!
      m.meleeEventsDone = 1;
      spawnAfterimage(m, [0.45, 1.85, 2.65], 0.36);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      m.x = tx + rx * 2.6;
      m.z = tz + rz * 2.6;
      m.aimYaw = Math.atan2(tx - m.x, tz - m.z);
      m.moveYaw = m.aimYaw;
      slashes.push({
        shape: 'arc',
        x: tx, y: ty + 1.75, z: tz,
        yaw: m.aimYaw, sweepDir: -1, tilt: 0.46,
        radius: 6.8 * reachMul, span: 3.2,
        col: elCfg.slashCol, width: 1.65, coreW: 0.70,
        life: 0.38, maxLife: 0.38,
      });
      audio.saberSlash(1);
      if (execTarget) {
        damageMech(execTarget, 95 * mDmgMul, m, {
          kx: 0, kz: 0, staggerDmg: 0, isMelee: true, isHeavy: false, element: elId,
          hitX: tx, hitY: ty + 1.45, hitZ: tz,
        });
      }
    } else if (m.meleeEventsDone === 1 && u >= 0.58) {
      // Strike 3: Final Blink Behind Target leaving afterimage #3 + Golden Guillotine Cross Detonation + Full Boost/Ammo Refill!
      m.meleeEventsDone = 2;
      spawnAfterimage(m, [2.6, 2.0, 0.55], 0.42);
      m.x = tx + fx * 3.4;
      m.z = tz + fz * 3.4;
      m.aimYaw = yaw;
      m.moveYaw = yaw;
      slashes.push({
        shape: 'vertical',
        x: tx, y: ty + 1.35, z: tz,
        yaw, radius: 7.8 * reachMul, width: 2.3, coreW: 0.85,
        col: [3.2, 2.3, 0.48], life: 0.46, maxLife: 0.46,
      });
      slashes.push({
        shape: 'arc',
        x: tx, y: ty + 1.65, z: tz,
        yaw, sweepDir: 1, tilt: 0,
        radius: 8.4 * reachMul, span: Math.PI * 2,
        col: [3.2, 2.25, 0.45], width: 2.1, coreW: 0.72,
        life: 0.46, maxLife: 0.46,
      });
      if (execTarget) {
        execTarget.staggeredT = 0;
        execTarget.stagger = 0;
        damageMech(execTarget, 225 * mDmgMul, m, {
          kx: fx * 42, kz: fz * 42, staggerDmg: 0,
          isMelee: true, isHeavy: true, isExecution: true, element: elId,
          hitX: tx, hitY: ty + 1.4, hitZ: tz,
        });
      }
      // Full Execution Reward: 100% Boost Refill + Tactical Ammo Resupply!
      m.boost = m.maxBoost;
      m.reloadT = 0;
      m.heReloadT = 0;
      const needR = m.maxAmmo - m.ammo;
      m.ammo = m.maxAmmo;
      m.reserveAmmo = Math.min(240, m.reserveAmmo + Math.max(15, 45 - needR));
      m.heAmmo = Math.min(m.maxHeAmmo, m.heAmmo + 2);
      m.heReserve = Math.min(20, m.heReserve + 2);
      audio.executionFinish();
      triggerHitstop(tuning.execHitstop ?? 0.14, 1.35);
      slowMo = Math.max(slowMo, 0.28);
      cam.zoomPunch = 1.0;
      chroma = Math.max(chroma, 0.85);
      screenFlash = Math.max(screenFlash, 0.20);
      addShake(1.75);
      spawnShockwave(tx, ty + 1.2, tz, 17.5, 0.036, [3.2, 2.3, 0.55], 0.46, true);
    }
  }
}

// 6. Signature EMP Shockwave Burst ([H]) — Exact Video 00:09 Razor-Sharp White Ring + Optical Refraction!
function triggerEmpShockwave(shooter) {
  shooter.empCd = shooter.empMaxCd;
  shooter.iframeT = Math.max(shooter.iframeT, 0.32);
  if (shooter.isPlayer) {
    audio.empPulse();
    addShake(1.25);
    chroma = Math.max(chroma, 0.65);
    hitstop = Math.max(hitstop, 0.045);
  }
  // Signature EMP Shockwave Burst ([L/H]) — The ONLY skill that projects the signature crisp white expanding ground ring!
  spawnShockwave(shooter.x, shooter.y + 1.0, shooter.z, 15.5, 0.026, [1.55, 1.65, 1.78], 0.36, true, 0.72, true);
  // Vaporize incoming enemy projectiles & missiles inside 15m radius + push back close foes!
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (p.team !== shooter.team && Math.hypot(p.x - shooter.x, p.z - shooter.z) < 15.5) {
      spawnSparks(p.x, p.y, p.z, 4, [2.4, 2.5, 2.8], 16);
      projectiles.splice(i, 1);
    }
  }
  for (let i = missiles.length - 1; i >= 0; i--) {
    const ms = missiles[i];
    if (ms.team !== shooter.team && Math.hypot(ms.x - shooter.x, ms.z - shooter.z) < 16.0) {
      spawnSparks(ms.x, ms.y, ms.z, 8, [2.4, 2.5, 2.8], 20);
      missiles.splice(i, 1);
    }
  }
  // EMP Shockwave instantly shatters all enemy floating drones within 17m radius!
  for (let i = drones.length - 1; i >= 0; i--) {
    const dr = drones[i];
    if (dr.team !== shooter.team && Math.hypot(dr.x - shooter.x, dr.z - shooter.z) < 17.0) {
      destroyDrone(i, shooter.team);
    }
  }
  for (const e of getEnemiesOf(shooter.team)) {
    const dx = e.x - shooter.x, dz = e.z - shooter.z, d = Math.hypot(dx, dz) || 1;
    if (d < 16.5) {
      damageMech(e, 75, shooter, { kx: (dx / d) * 34, kz: (dz / d) * 34, staggerDmg: 75, isMelee: true });
    }
  }
  // Kick outward ring of lit desert dust!
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pushSmoke(shooter.x + Math.cos(a) * 3, shooter.y + 0.5, shooter.z + Math.sin(a) * 3, Math.cos(a) * 14, 1.2, Math.sin(a) * 14, 2.6, 3.2, 0.72, 0.64, 0.54, 0.55, 0.95);
  }
}

// ─── STEP SIMULATION ─────────────────────────────────────────────────────────
function stepMechPhysicsAndTracks(m, dt, hovering, inputX = 0, inputZ = 0) {
  const floorY = sampleGroundHeight(m.x, m.z, m.y);
  const baseHoverY = floorY + 0.85;
  const groundedNow = m.y <= baseHoverY + 0.42;

  // 1. Takeoff Anticipation Crouch: pressing Space while grounded triggers a crisp 0.10s spring-loaded knee crouch!
  if (hovering && !m.wasHovering && groundedNow && m.crouchT <= 0) {
    m.crouchT = 0.10;
    m.squat = Math.max(m.squat, 0.72);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      pushSmoke(m.x + Math.cos(a) * 0.9, floorY + 0.32, m.z + Math.sin(a) * 0.9, Math.cos(a) * 4.8, 0.5, Math.sin(a) * 4.8, 1.35, 1.8, 0.44, 0.38, 0.30, 0.44, 0.62);
    }
  }
  m.wasHovering = hovering;

  if (m.skyFlight?.active) {
    // C1 analytical climb owns vertical integration cleanly (single integration, zero double-add!)
    m.y = Math.min(18.0, Math.max(baseHoverY, m.y + m.vy * dt));
  } else if (m.crouchT > 0) {
    m.crouchT = Math.max(0, m.crouchT - dt);
    m.vy = 0;
    m.y = baseHoverY;
    if (m.crouchT <= 0 && hovering) {
      // Spring-loaded jet launch!
      m.vy = 13.5;
      m.squatVel = -5.5;
    }
  } else if (hovering) {
    m.vy += (23 - m.vy * 2.6) * dt;
    m.y = Math.min(18.0, m.y + m.vy * dt);
  } else {
    const targetY = m.dashT > 0 ? Math.max(baseHoverY, m.y) : baseHoverY;
    if (m.y > targetY + 0.35) {
      m.vy -= 32 * dt;
      m.y += m.vy * dt;
      if (m.y < baseHoverY) {
        // 2. Heavy 10-Ton Landing Impact Squat Compression + 360° Pressurized Desert Sand Wave!
        const impactSpd = -m.vy;
        if (impactSpd > 4.2) {
          const imp = clamp(impactSpd / 20, 0.32, 1.0);
          m.squat = Math.max(m.squat, imp);
          m.squatVel = imp * 2.4;
          const cnt = impactSpd > 10 ? 9 : 6;
          for (let i = 0; i < cnt; i++) {
            const a = (i / cnt) * Math.PI * 2 + Math.random() * 0.3;
            const radSpd = (5.0 + imp * 6.5) * (0.8 + Math.random() * 0.4);
            pushSmoke(m.x + Math.cos(a) * 1.1, floorY + 0.38, m.z + Math.sin(a) * 1.1, Math.cos(a) * radSpd, 0.75 + imp * 0.9, Math.sin(a) * radSpd, 1.5 + imp * 0.7, 2.2, 0.46, 0.39, 0.31, 0.52, 0.85);
          }
          if (m.isPlayer) {
            addShake(imp * 0.38);
            if (impactSpd > 8.5) audio.hitImpact(false);
          }
        }
        m.y = baseHoverY; m.vy = 0;
      }
    } else {
      m.vy += ((targetY - m.y) * 22 - m.vy * 6.0) * dt;
      m.y = Math.max(baseHoverY, m.y + m.vy * dt);
    }
  }

  // Damped spring-damper recovery for landing/takeoff knee squat!
  if (m.crouchT <= 0) {
    const springF = -42.0 * m.squat - 9.5 * m.squatVel;
    m.squatVel += springF * dt;
    m.squat = clamp(m.squat + m.squatVel * dt, 0, 1.15);
    if (m.squat < 0.008 && Math.abs(m.squatVel) < 0.05) { m.squat = 0; m.squatVel = 0; }
  }
  m.wasGrounded = m.y <= baseHoverY + 0.42;

  m.prevX = m.x; m.prevZ = m.z;
  m.x += m.vx * dt; m.z += m.vz * dt;
  resolveTerrainCollisions(m);

  const spd = Math.hypot(m.vx, m.vz);
  const aimFx = Math.sin(m.aimYaw), aimFz = Math.cos(m.aimYaw);
  const fwdVel = m.vx * aimFx + m.vz * aimFz;
  const latVel = m.vx * aimFz - m.vz * aimFx;

  // Detect Reverse Retreat OR Hard Counter-Input Inertia Braking (10-ton drift momentum!)
  const inpLen = Math.hypot(inputX, inputZ);
  const velDotInp = (spd > 4.2 && inpLen > 0.1) ? ((m.vx * inputX + m.vz * inputZ) / spd) : 1.0;
  const reversing = fwdVel < -3.8 && m.dashT <= 0;
  const hardBrake = (velDotInp < -0.25 && spd > 6.0) || (m.dashT > 0 && m.boostDir < 0);
  if (hardBrake) m.brakeT = Math.max(m.brakeT, 0.28);
  else if (m.brakeT > 0) m.brakeT = Math.max(0, m.brakeT - dt);
  m.isBraking = reversing || m.brakeT > 0;

  // Turn lower body with heavy mechanical inertia (slip angle during fast drifts!)
  if (reversing) {
    m.moveYaw = wrapAngle(m.moveYaw + wrapAngle(m.aimYaw - m.moveYaw) * Math.min(1, dt * 8.5));
  } else if (spd > 2.0) {
    m.moveYaw = wrapAngle(m.moveYaw + wrapAngle(Math.atan2(m.vx, m.vz) - m.moveYaw) * Math.min(1, dt * 7.2));
  } else {
    m.moveYaw = wrapAngle(m.moveYaw + wrapAngle(m.aimYaw - m.moveYaw) * Math.min(1, dt * 6));
  }

  // Expressive Gundam / AC6 Hover-Jet Flight Posture (NO jogging leg cycle during WASD movement!)
  const altAboveFloor = m.y - floorY;
  m.walkBlend = 0;

  const targetPitch = m.dashT > 0
    ? (m.boostDir < 0 ? -0.44 : (tuning.flightPitch ?? 0.32) * 1.45)
    : m.isBraking
      ? -0.36
      : spd > 1.5
        ? clamp(0.12 + (spd / 26) * (tuning.flightPitch ?? 0.32), 0.12, 0.58)
        : 0.02;
  const maxBank = tuning.driftBank ?? 0.54;
  const targetBank = clamp(-latVel / 22, -maxBank, maxBank);
  m.pitch += (targetPitch - m.pitch) * Math.min(1, dt * 11.0);
  m.bank += (targetBank - m.bank) * Math.min(1, dt * 10.0);
  m.legSweep += (clamp((spd > 1.2 ? 0.18 + spd / 20 : 0) + (hovering ? 0.42 : 0), 0, 1.0) - m.legSweep) * Math.min(1, dt * 9.5);
  m.wingOpen += ((hovering || m.dashT > 0 ? 1.25 : m.isBraking ? 0.85 : 0.24 + Math.min(0.62, spd / 22)) - m.wingOpen) * Math.min(1, dt * 10);

  // DUAL SKID TRACKS + CONTINUOUS JET-WASH HOVER DUST + REVERSE-BRAKE HEEL SPARKS!
  if ((m.dashT > 0 || m.isBraking || spd > 4.5) && altAboveFloor < 2.2) {
    if (floorY < 0.5 && (m.dashT > 0 || m.isBraking || spd > 9.5)) {
      const rx = Math.cos(m.moveYaw) * 0.64, rz = -Math.sin(m.moveYaw) * 0.64;
      const trackAlpha = (m.dashT > 0 || m.isBraking) ? 0.86 : 0.42;
      engine.stampDriftLine(m.prevX - rx, m.prevZ - rz, m.x - rx, m.z - rz, m.isBraking ? 1.9 : 1.35, trackAlpha, false);
      engine.stampDriftLine(m.prevX + rx, m.prevZ + rz, m.x + rx, m.z + rz, m.isBraking ? 1.9 : 1.35, trackAlpha, false);
    }
    m.dustT -= dt;
    if (m.dustT <= 0) {
      m.dustT = m.dashT > 0 ? 0.028 : m.isBraking ? 0.036 : spd > 12 ? 0.068 : 0.11;
      if (m.isBraking) {
        // REVERSE / BRAKE EXCLUSIVE FX: Heel friction sparks + forward braking sand wall!
        const dirX = spd > 1 ? m.vx / spd : aimFx, dirZ = spd > 1 ? m.vz / spd : aimFz;
        const sideX = -dirZ * 0.62, sideZ = dirX * 0.62;
        for (const s of [-1, 1]) {
          pushSmoke(
            m.x + sideX * s + dirX * 0.5, floorY + 0.38, m.z + sideZ * s + dirZ * 0.5,
            dirX * 4.5 + sideX * s * 2.8, 1.3 + Math.random() * 1.1, dirZ * 4.5 + sideZ * s * 2.8,
            1.25, 1.85, 0.44, 0.37, 0.29, 0.46, 0.72
          );
          if (Math.random() < 0.72) {
            sparks.push({
              x: m.x + sideX * s, y: floorY + 0.18, z: m.z + sideZ * s,
              vx: dirX * (6 + Math.random() * 5) + sideX * s * 3.5, vy: 2.2 + Math.random() * 3.2, vz: dirZ * (6 + Math.random() * 5) + sideZ * s * 3.5,
              r: 2.4, g: 1.35, b: 0.35, size: 0.24, life: 0.28, maxLife: 0.28,
            });
          }
        }
      } else {
        // FORWARD BOOST EXCLUSIVE FX: High-velocity jet-blasted sand wake behind heels!
        const bx = m.x - Math.sin(m.moveYaw) * 1.25, bz = m.z - Math.cos(m.moveYaw) * 1.25;
        pushSmoke(
          bx + (Math.random() - 0.5) * 0.6, floorY + 0.42, bz + (Math.random() - 0.5) * 0.6,
          -m.vx * 0.24 + (Math.random() - 0.5) * 1.8, 0.9 + Math.random() * 1.3, -m.vz * 0.24 + (Math.random() - 0.5) * 1.8,
          m.dashT > 0 ? 1.55 : 0.95, m.dashT > 0 ? 2.1 : 1.2,
          0.42, 0.36, 0.28, m.dashT > 0 ? 0.44 : 0.24, 0.78 + Math.random() * 0.25
        );
      }
    }
  }
}

function stepPlayer(dt) {
  if (!player || !player.alive) return;
  const locked = getLockedTargetForPlayer();
  const softTarget = locked || findSoftFacingTarget(player, 46);
  // If Player is piloting a Boss (Tuning Lab Boss Pilot Mode) and executing a Boss Skill, step it directly!
  if (bossPilotMode && player.bossAct) {
    const pFoes = getEnemiesOf('player');
    const pTgt = locked || softTarget || pFoes[0] || null;
    if (stepBossAct(player, dt, pTgt, pFoes)) {
      audio.setThruster(0.55);
      return;
    }
  }
  let rawX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let rawZ = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const rawLen = Math.hypot(rawX, rawZ);
  if (rawLen > 0) { rawX /= rawLen; rawZ /= rawLen; }

  // Camera-relative WASD steering: works identically for fixed 44°/56° AND rotating EXVS behind-target camera!
  let ix = rawX, iz = rawZ;
  if (settings.cameraMode === 'exvs' && rawLen > 0) {
    const rX = cam.right[0], rZ = cam.right[2];
    const fX = -rZ, fZ = rX; // horizontal forward on screen
    ix = rX * rawX - fX * rawZ;
    iz = rZ * rawX - fZ * rawZ;
    const il = Math.hypot(ix, iz) || 1;
    ix /= il; iz /= il;
  }
  const iLen = rawLen;

  let targetYaw = player.aimYaw;
  if (locked) targetYaw = Math.atan2(locked.x - player.x, locked.z - player.z);
  else if (iLen > 0) targetYaw = Math.atan2(ix, iz);
  if (player.meleeT <= 0) player.aimYaw = wrapAngle(player.aimYaw + wrapAngle(targetYaw - player.aimYaw) * Math.min(1, dt * 16));

  const prevBoostRatio = player.boost / Math.max(1, player.maxBoost);
  if (blindTrialMeta && (iLen > 0.1 || input.dashQueued || input.hover || input.attackHeld || input.attackQueued)) {
    trialFirstInputSeen = true;
    if (trialActionLoggedRound !== blindTrialMeta.roundId) {
      trialActionLoggedRound = blindTrialMeta.roundId;
      emitTrialEvent('action');
    }
  }
  // Mode B ("红线矢量"): Fresh KeyJ press AFTER entering Redline arms a 0.15s vent-intent buffer (pre-held J NEVER auto-vents!)
  if (input.attackFresh && protoMode === 'redline_b' && player.redlineState?.active) {
    armRedlineVentIntent(player.redlineState);
  }
  // Dash Boost-Skate & High-Altitude Air-Dash ([Space]) — Works effortlessly on Ground, Mesa & High Air!
  let didRedlineBrake = false;
  if (input.dashQueued) {
    input.dashQueued = false;
    // Mode B ("红线矢量"): Neutral-direction + [Space] emergency reverse-thruster brake works EVEN at 0 boost (NO iframe, NO early return!)
    if (protoMode === 'redline_b' && player.redlineState?.active && !player.redlineState.ventUsed && iLen < 0.1) {
      const rv = tryConsumeRedlineVent(player.redlineState, { kind: 'brake_space', neutralDir: true });
      if (rv.vented) {
        didRedlineBrake = true;
        emitTrialEvent('b_vent_brake');
        player.vx *= 0.12; player.vz *= 0.12; player.brakeT = 0.28;
        audio.boostDash();
        spawnShockwave(player.x, player.y + 1.1, player.z, REDLINE_B_CFG.brakePushRadius, 0.018, [3.2, 1.15, 0.25], 0.28, true);
        addPopup(player.x, player.y + 2.6, player.z, '🔥 红线逆喷急停!', '#ff9642', true);
        for (const e of getEnemiesOf('player')) {
          const dx = e.x - player.x, dz = e.z - player.z, d = Math.hypot(dx, dz) || 1;
          if (d < REDLINE_B_CFG.brakePushRadius && Math.abs(e.y - player.y) < 3.5) {
            e.vx += (dx / d) * 18; e.vz += (dz / d) * 18;
          }
        }
      }
    }
    const isAirborneNow = player.y > sampleGroundHeight(player.x, player.z, player.y) + 1.8;
    const dashCost = isAirborneNow ? 10 : 14;
    // C1 ("夺回天空"): Explicit [Space] along blue safe slipstream runway -> diagonal ascent (normal dash cost, 0 extra dmg/iframe/boost!)
    let didSkyLaunch = false;
    if (!didRedlineBrake && c1SkyRunwayOn && player.skyFlight && skyRunways.length > 0) {
      const sk = tryLaunchSkyRunway(player.skyFlight, skyRunways, { player, ix, iz, fireZones, dashCost });
      if (sk.launched) {
        didSkyLaunch = true;
        const cdMul = lab.modules.propulsion >= 1 ? 0.85 : 1.0;
        player.boost = Math.max(0, player.boost - sk.consumeBoost);
        player.dashCd = 0.48 * cdMul;
        player.meleeT = 0;
        player.moveYaw = Math.atan2(sk.runway.dirX, sk.runway.dirZ);
        audio.boostDash();
        spawnAfterimage(player, [0.22, 2.25, 3.0], 0.34);
        addPopup(player.x, player.y + 2.6, player.z, '🛫 借流升空!', '#5eeeff', true);
      }
    }
    if (!didRedlineBrake && !didSkyLaunch && player.dashCd <= 0 && player.boost >= 8) {
      resetMomentumState(player.momentumState);
      player.dashJustEnded = false;
      const didJustEvade = tryTriggerJustEvade();
      if (didJustEvade && protoMode === 'momentum_a' && player.momentumState) {
        armMomentumSlingshot(player.momentumState);
      }
      player.meleeT = 0;
      player.iaidoCharging = false;
      player.iaidoCharge = didJustEvade ? 1.0 : 0;
      player.iaidoHoldT = 0;
      player.iaidoChimed = false;
      player.dashMeleeWindowT = 0.44;
      const cdMul = lab.modules.propulsion >= 1 ? 0.85 : 1.0;
      player.boost = Math.max(0, player.boost - (didJustEvade ? 0 : dashCost));
      player.dashT = tuning.dashDur ?? 0.36; player.dashCd = 0.48 * cdMul; player.iframeT = Math.max(player.iframeT, didJustEvade ? 0.55 : 0.24);
      const dx = iLen > 0 ? ix : Math.sin(player.aimYaw), dz = iLen > 0 ? iz : Math.cos(player.aimYaw);
      const align = dx * Math.sin(player.aimYaw) + dz * Math.cos(player.aimYaw);
      player.boostDir = align < -0.35 ? -1 : 1;
      const airMul = isAirborneNow ? 1.18 : 1.0;
      const dSpd = (tuning.dashSpeed ?? 28.5) * airMul;
      player.vx = dx * dSpd; player.vz = dz * dSpd;
      if (isAirborneNow) player.vy = 0; // Crisp horizontal high-altitude Air-Dash cut!
      player.moveYaw = player.boostDir < 0 ? player.aimYaw : Math.atan2(dx, dz);
      if (!didJustEvade) audio.boostDash();

      // SHADOW SNIPER SIGNATURE VFX: Optical Camo Stealth Dash when Shadow Backpack or Wings equipped!
      const hasShadowStealth = player.loadout?.build?.backpack === 'shadow' || player.loadout?.build?.wings === 'shadow';
      if (hasShadowStealth) {
        player.stealthT = 0.44;
        spawnAfterimage(player, [0.16, 2.25, 1.85], 0.42);
      }
      // WINGED ASSAULT SIGNATURE VFX: Triple Wings-of-Light Radiant Afterimages when Winged Backpack or Wings equipped!
      const hasWingedLight = player.loadout?.build?.backpack === 'winged' || player.loadout?.build?.wings === 'winged';
      if (hasWingedLight) {
        spawnAfterimage(player, [0.35, 1.85, 3.2], 0.48);
        setTimeout(() => { if (player && player.alive) spawnAfterimage(player, [0.55, 2.2, 3.1], 0.42); }, 65);
        setTimeout(() => { if (player && player.alive) spawnAfterimage(player, [2.2, 1.85, 0.55], 0.36); }, 130);
        spawnSparks(player.x - dx * 0.8, player.y + 1.8, player.z - dz * 0.8, 12, [0.45, 2.1, 3.2], 20);
      }
      // TITAN FORTRESS SIGNATURE VFX: Fiery Amber Fortress Ram Boost + Heavy Shockwave!
      const hasTitanBoost = player.loadout?.build?.backpack === 'titan' || player.loadout?.build?.wings === 'titan';
      if (hasTitanBoost) {
        spawnAfterimage(player, [2.8, 1.1, 0.22], 0.38);
        spawnShockwave(player.x, player.y + 1.2, player.z, 3.6, 0.015, [2.9, 1.2, 0.25], 0.24, false);
        spawnSparks(player.x - dx * 0.9, player.y + 1.4, player.z - dz * 0.9, 14, [3.0, 1.15, 0.20], 22);
      }

      if (player.boostDir < 0) {
        player.brakeT = 0.32;
        spawnSparks(player.x + Math.sin(player.aimYaw) * 1.1, player.y + 1.2, player.z + Math.cos(player.aimYaw) * 1.1, 8, [2.4, 1.5, 0.55], 16);
      } else {
        spawnSparks(player.x - dx * 1.1, player.y + 1.1, player.z - dz * 1.1, 6, [0.55, 1.85, 2.45], 14);
      }
      for (let i = 0; i < 4; i++) {
        pushSmoke(player.x - dx * 1.0, player.y + 0.3, player.z - dz * 1.0, -dx * 7 + (Math.random() - 0.5) * 3, 1.1, -dz * 7 + (Math.random() - 0.5) * 3, 1.5, 2.1, 0.44, 0.38, 0.30, 0.48, 0.78);
      }
    }
  }

  // Manual Tactical Reload ([R]) — Strictly respects Finite Reserve Ammo!
  if (input.reloadQueued) {
    input.reloadQueued = false;
    if (player.reloadT <= 0 && player.ammo < player.maxAmmo && player.reserveAmmo > 0) {
      player.reloadT = player.reloadDur;
      audio.reloadClick(false);
    }
    if (player.heReloadT <= 0 && player.heAmmo < player.maxHeAmmo && player.heReserve > 0) {
      player.heReloadT = player.heReloadDur;
      audio.reloadClick(false);
    }
  }

  // UNIFIED SINGLE-BUTTON PRIMARY ATTACK ([J]) — P0-07: Fresh-Press Parry + Unified Boost Gate + Independent Ranged Payoff!
  const execReady = player.heldSlot === 'melee' ? findStaggerExecutionTarget(player, softTarget) : null;
  const curMeleeU = player.meleeT > 0 ? clamp(1 - player.meleeT / Math.max(0.01, player.meleeDur), 0, 1) : 1;
  const canChainMelee = player.meleeRecoverCd <= 0 && (player.meleeT <= 0.02 || curMeleeU >= (player.meleeCancelAt ?? 0.78));
  const meleeGate = Math.max(8, tuning.meleeBoostCost ?? 20);

  if (input.parryFresh && player.heldSlot === 'melee' && tryTriggerJustParry()) {
    input.attackQueued = false;
  } else if (input.attackQueued && execReady && canChainMelee) {
    input.attackQueued = false;
    player.iaidoCharging = false;
    player.iaidoCharge = 0;
    triggerMelee(player, execReady);
  } else if (player.heldSlot === 'melee') {
    if (input.attackQueued) {
      if (canChainMelee && player.boost >= meleeGate) {
        input.attackQueued = false;
        player.iaidoCharging = false;
        player.iaidoCharge = 0;
        triggerMelee(player, softTarget);
      } else if (canChainMelee && player.boost < meleeGate) {
        input.attackQueued = false;
        if (player.dryClickT <= 0) { player.dryClickT = 0.35; audio.reloadClick(false); }
      }
    }
    // Hold-[J] Iaido Sheath Charge: zero latency on initial tap; holding [J] >= 0.32s seamlessly coils into Iaijutsu Sheath Stance, releasing unleashes giant crescent wave!
    if (input.attackHeld) {
      player.iaidoHoldT += dt;
      if (!player.iaidoCharging && player.iaidoHoldT >= 0.32 && (player.meleeT <= 0.04 || curMeleeU >= 0.58)) {
        player.iaidoCharging = true;
        player.iaidoCharge = 0;
        player.iaidoChimed = false;
        player.meleeT = 0;
      }
      if (player.iaidoCharging) {
        player.iaidoCharge = Math.min(1, player.iaidoCharge + dt / 0.46);
        const elId = player.loadout?.build?.element || 'none';
        const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
        if (Math.random() < 0.55) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 1.6 + (1 - player.iaidoCharge) * 1.4;
          sparks.push({
            x: player.x + Math.cos(ang) * rad, y: player.y + 0.9 + Math.random() * 1.0, z: player.z + Math.sin(ang) * rad,
            vx: -Math.cos(ang) * 7.5, vy: 0.8, vz: -Math.sin(ang) * 7.5,
            r: elCfg.slashCol[0], g: elCfg.slashCol[1], b: elCfg.slashCol[2],
            size: 0.24, life: 0.18, maxLife: 0.18, streak: true,
          });
        }
        if (player.iaidoCharge >= 1.0 && !player.iaidoChimed) {
          player.iaidoChimed = true;
          if (audio.iaidoChargeChime) audio.iaidoChargeChime();
          spawnShockwave(player.x, player.y + 1.15, player.z, 5.4, 0.014, elCfg.slashCol, 0.22, true);
        }
      }
    } else {
      if (player.iaidoCharging) {
        triggerIaidoRelease(player, locked, player.iaidoCharge);
      }
      player.iaidoHoldT = 0;
      player.iaidoCharging = false;
      player.iaidoCharge = 0;
      player.iaidoChimed = false;
    }
  } else if (player.heldSlot === 'cannon') {
    const slot2Wpn = getWeaponIdForSlot(player, 'cannon');
    const isSniperSlot = SD_WEAPON_CATALOG[slot2Wpn]?.family === 'sniper';
    if (isSniperSlot) {
      // Dedicated Sniper Mechanics: Hold [J] to crouch-brace & focus laser (1.55x Precision Crit), release or tap to fire!
      const cDur = tuning.sniperChargeDur ?? 0.42;
      if ((input.attackHeld || (player.sniperDemoAimT || 0) > 0) && player.heCd <= 0 && player.heReloadT <= 0) {
        if (player.heAmmo > 0) {
          if (!player.sniperCharging) {
            player.sniperStartedInRedline = Boolean(
              protoMode === 'redline_b' && player.redlineState?.active && (input.attackFresh || player.redlineState.ventIntentT > 0)
            );
          }
          player.sniperCharging = true;
          player.sniperCharge = Math.min(1, (player.sniperCharge || 0) + dt / Math.max(0.12, cDur));
          player.fireAimT = Math.max(player.fireAimT || 0, 0.45);
          if (player.sniperCharge >= 1 && !player.sniperChimed) {
            player.sniperChimed = true;
            audio.lockBeep();
            spawnShockwave(player.x, player.y + 1.3, player.z, 2.6, 0.010, [0.35, 2.6, 2.5], 0.16, false);
          }
        } else if (player.heReserve > 0) {
          player.heReloadT = player.heReloadDur;
          audio.reloadClick(false);
        } else if (input.attackQueued && player.dryClickT <= 0) {
          player.dryClickT = 0.7;
          audio.reloadClick(false);
          addPopup(player.x, player.y + 2.2, player.z, '狙击弹尽 · 切太刀 [3] 近战补给!', '#68ffea', false);
        }
        input.attackQueued = false;
      } else if (player.sniperCharging || input.attackQueued) {
        input.attackQueued = false;
        const chargeVal = player.sniperCharge || 0;
        player.sniperCharging = false;
        player.sniperCharge = 0;
        player.sniperChimed = false;
        if (player.heCd <= 0 && player.heReloadT <= 0) {
          if (player.heAmmo > 0) {
            player.heCd = tuning.sniperCd ?? 1.15;
            player.heAmmo--;
            if (player.heAmmo <= 0 && player.heReserve > 0) {
              player.heReloadT = player.heReloadDur;
              audio.reloadClick(false);
            }
            fireSniper(player, softTarget, chargeVal);
            const snpFresh = Boolean(player.sniperStartedInRedline || input.attackFresh);
            player.sniperStartedInRedline = false;
            if (protoMode === 'redline_b' && player.redlineState?.active) {
              const rv = tryConsumeRedlineVent(player.redlineState, { kind: 'cannon_recoil', hasAmmo: true, freshIntent: snpFresh });
              if (rv.vented) {
                emitTrialEvent('b_vent_cannon');
                const rfx = Math.sin(player.aimYaw), rfz = Math.cos(player.aimYaw);
                player.vx = -rfx * REDLINE_B_CFG.cannonRecoilSpeed;
                player.vz = -rfz * REDLINE_B_CFG.cannonRecoilSpeed;
                player.vy = Math.max(player.vy, REDLINE_B_CFG.cannonRecoilUp);
                spawnShockwave(player.x, player.y + 1.1, player.z, 5.2, 0.016, [3.2, 1.25, 0.28], 0.24, false);
                addPopup(player.x, player.y + 2.6, player.z, '🔥 红线狙击反推!', '#ff9642', true);
              }
            }
          } else if (player.heReserve > 0) {
            clearRedlineVentIntent(player.redlineState);
            player.heReloadT = player.heReloadDur;
            audio.reloadClick(false);
          } else {
            clearRedlineVentIntent(player.redlineState);
          }
        }
      }
    } else if (input.attackQueued || input.attackHeld) {
      const wasClick = input.attackQueued;
      input.attackQueued = false;
      if (player.heCd <= 0 && player.heReloadT <= 0) {
        if (player.heAmmo > 0) {
          player.heCd = tuning.cannonCd ?? 0.96; player.heAmmo--;
          if (player.heAmmo <= 0 && player.heReserve > 0) {
            player.heReloadT = player.heReloadDur;
            audio.reloadClick(false);
          }
          fireHeavyCannon(player, softTarget);
          if (protoMode === 'redline_b' && player.redlineState?.active) {
            const rv = tryConsumeRedlineVent(player.redlineState, { kind: 'cannon_recoil', hasAmmo: true, freshIntent: input.attackFresh });
            if (rv.vented) {
              emitTrialEvent('b_vent_cannon');
              const rfx = Math.sin(player.aimYaw), rfz = Math.cos(player.aimYaw);
              player.vx = -rfx * REDLINE_B_CFG.cannonRecoilSpeed;
              player.vz = -rfz * REDLINE_B_CFG.cannonRecoilSpeed;
              player.vy = Math.max(player.vy, REDLINE_B_CFG.cannonRecoilUp);
              spawnShockwave(player.x, player.y + 1.1, player.z, 5.2, 0.016, [3.2, 1.25, 0.28], 0.24, false);
              addPopup(player.x, player.y + 2.6, player.z, '🔥 红线重炮反推!', '#ff9642', true);
            }
          }
        } else if (player.heReserve > 0) {
          clearRedlineVentIntent(player.redlineState);
          player.heReloadT = player.heReloadDur;
          audio.reloadClick(false);
        } else if (wasClick && player.dryClickT <= 0) {
          clearRedlineVentIntent(player.redlineState);
          player.dryClickT = 0.7;
          audio.reloadClick(false);
          addPopup(player.x, player.y + 2.2, player.z, '重炮弹尽 · 切太刀 [3] 近战补给!', '#ff8452', false);
        }
      }
    }
  } else {
    // Held Rifle: Rapid Autocannon Suppression (Strictly Finite Reserve Ammo!)
    const wasClick = input.attackQueued;
    if (input.attackQueued) input.attackQueued = false;
    if (input.attackHeld && player.fireCd <= 0 && player.reloadT <= 0) {
      if (player.ammo > 0) {
        const isGatling = getWeaponIdForSlot(player, 'rifle') === 'titan_gatling';
        player.fireCd = (tuning.rifleCd ?? 0.19) * (isGatling ? 0.45 : 1.0);
        player.ammo--;
        if (player.ammo <= 0 && player.reserveAmmo > 0) {
          player.reloadT = player.reloadDur;
          audio.reloadClick(false);
        }
        fireAutocannon(player, softTarget);
        if (protoMode === 'redline_b' && player.redlineState?.active) {
          const rv = tryConsumeRedlineVent(player.redlineState, { kind: 'rifle_brake', hasAmmo: true, freshIntent: input.attackFresh });
          if (rv.vented) {
            emitTrialEvent('b_vent_rifle');
            player.vx *= REDLINE_B_CFG.rifleBrakeMul;
            player.vz *= REDLINE_B_CFG.rifleBrakeMul;
            player.brakeT = 0.22;
            spawnSparks(player.x, player.y + 1.1, player.z, 10, [3.2, 1.35, 0.30], 14, true);
            addPopup(player.x, player.y + 2.5, player.z, '🔥 红线急停点射!', '#ffaa55', false);
          }
        }
      } else if (player.reserveAmmo > 0) {
        clearRedlineVentIntent(player.redlineState);
        player.reloadT = player.reloadDur;
        audio.reloadClick(false);
      } else if ((wasClick || player.dryClickT <= 0)) {
        clearRedlineVentIntent(player.redlineState);
        player.dryClickT = 0.8;
        audio.reloadClick(false);
        addPopup(player.x, player.y + 2.2, player.z, '步枪弹尽 · 切太刀 [3] 近战补给!', '#ff8452', false);
      }
    }
  }
  if (input.missileQueued) {
    input.missileQueued = false;
    if (player.missileCd <= 0 && player.missiles > 0) {
      const baseSalvo = 4 + (lab.modules.firecontrol >= 1 ? 2 : 0);
      const salvo = Math.min(baseSalvo, player.missiles);
      if (fireMissileSalvo(player, salvo)) {
        player.missiles -= salvo; player.missileCd = 0.85;
        // Firecontrol Lv.2 Ultimate: Full Burst simultaneously launches support drones!
        if (lab.modules.firecontrol >= 2 && player.droneCd <= 0) {
          player.droneCd = 2.0;
          deployInterceptDrones(player, 2);
        }
      }
    }
  }
  if (input.droneQueued) {
    input.droneQueued = false;
    if (player.droneCd <= 0 && player.droneEnergy >= 10) {
      player.droneEnergy -= 10; player.droneCd = 1.5;
      deployInterceptDrones(player, 2);
    }
  }
  if (input.empQueued) {
    input.empQueued = false;
    if (player.empCd <= 0) triggerEmpShockwave(player);
  }

  // Weighty Tactical Movement + Aerial Boost Overheat Penalty (kills infinite hover cheese!)
  const pGroundY = sampleGroundHeight(player.x, player.z, player.y);
  const pAirborne = player.y > pGroundY + 1.25;
  if ((player.boostOverheatT || 0) > 0) player.boostOverheatT = Math.max(0, player.boostOverheatT - dt);
  if ((player.overheatStunT || 0) > 0) player.overheatStunT = Math.max(0, player.overheatStunT - dt);

  const hovering = input.hover && player.boost > 2 && (player.boostOverheatT || 0) <= 0 && (player.overheatStunT || 0) <= 0;
  const regenMul = player.stats?.boostRegenMul || 1.0;
  const spdMul = player.stats?.speedMul || 1.0;
  const hasWingedHover = player.loadout?.build?.wings === 'winged' || player.loadout?.build?.backpack === 'winged';
  if (hovering) {
    player.boost = Math.max(0, player.boost - (tuning.hoverDrain ?? 22) * (hasWingedHover ? 0.72 : 1.0) * dt);
    if (player.boost <= 0.1 && pAirborne) {
      player.boostOverheatT = 1.45;
      player.overheatPendingLand = true;
      player.vy = Math.min(player.vy, -9.5);
      spawnSparks(player.x, player.y + 0.6, player.z, 10, [3.0, 0.75, 0.22], 14, true);
      pushSmoke(player.x, player.y + 0.5, player.z, 0, 1.5, 0, 1.6, 1.8, 0.55, 0.50, 0.48, 0.52, 0.8);
      addPopup(player.x, player.y + 2.8, player.z, '⚠ 推进器过热坠落! OVERHEAT!', '#ff6848', true);
      audio.warnBeep();
    }
  } else if (player.dashT <= 0 && !pAirborne && (player.boostOverheatT || 0) <= 0 && !shouldPausePassiveBoostRegen(player.redlineState, protoMode)) {
    // Boost regenerates ONLY when grounded on terrain or a Mesa (paused during Mode B Redline until vent/overheat!)
    player.boost = Math.min(player.maxBoost, player.boost + (tuning.boostRegen ?? 34) * regenMul * dt);
  }
  if (player.overheatPendingLand && !pAirborne) {
    player.overheatPendingLand = false;
    player.overheatStunT = 0.45;
    player.landSquash = 1.0;
    player.vx *= 0.22; player.vz *= 0.22;
    spawnArmorDebris(player.x, pGroundY + 0.2, player.z, 6, [0.22, 0.24, 0.28], 0, 0, 10);
    addShake(0.45);
  }

  // True 10-Ton Heavy Mechanical Boost-Skating & Braking Physics!
  const dashEndedNow = Boolean(player.dashJustEnded);
  player.dashJustEnded = false;
  const baseAcc = tuning.moveAccel ?? 42;
  const stunSlow = (player.overheatStunT || 0) > 0 ? 0.25 : 1.0;
  const accel = (player.dashT > 0 ? baseAcc * 0.68 : player.iaidoCharging ? baseAcc * 0.48 : baseAcc) * spdMul * stunSlow;
  const drag = player.dashT > 0 ? (tuning.glideDrag ?? 2.15) * 0.72 : (player.isBraking ? (tuning.brakeDrag ?? 4.15) : player.iaidoCharging ? 4.8 : (tuning.glideDrag ?? 2.15));
  if (player.meleeT <= 0) { player.vx += ix * accel * dt; player.vz += iz * accel * dt; }
  const damp = Math.exp(-drag * dt);
  player.vx *= damp; player.vz *= damp;

  // Mode A ("借势追击" / Momentum Slingshot): applied cleanly to (vx, vz) BEFORE collision resolution!
  if (protoMode === 'momentum_a' && player.momentumState) {
    const normalSpeed = (baseAcc * spdMul) / Math.max(0.5, tuning.glideDrag ?? 2.75);
    if (dashEndedNow && player.momentumState.pending) {
      const dashExitSpeed = Math.hypot(player.vx, player.vz);
      const dX = iLen > 0.1 ? ix : player.vx;
      const dZ = iLen > 0.1 ? iz : player.vz;
      if (launchMomentumSlingshot(player.momentumState, { dashExitSpeed, dirX: dX, dirZ: dZ, dashDirX: player.vx, dashDirZ: player.vz, normalSpeed })) {
        emitTrialEvent('a_launch');
        spawnAfterimage(player, [0.22, 2.25, 2.85], 0.32);
      }
    }
    if (player.dashT <= 0 && player.momentumState.active) {
      const mom = applyMomentumSlingshotVelocity(player.momentumState, {
        vx: player.vx, vz: player.vz, dt, ix, iz, normalSpeed, meleeActive: player.meleeT > 0,
      });
      player.vx = mom.vx; player.vz = mom.vz;
      if (mom.active && !mom.reversing && Math.random() < dt * 16) {
        spawnAfterimage(player, [0.18, 1.95, 2.65], 0.22);
      }
    }
  }

  const inSkyFlight = Boolean(c1SkyRunwayOn && player.skyFlight?.active);
  if (inSkyFlight) {
    const sf = stepSkyRunwayFlight(player.skyFlight, { vx: player.vx, vy: player.vy, vz: player.vz, dt, ix, iz, hitObstacle: false });
    player.vx = sf.vx; player.vy = sf.vy; player.vz = sf.vz;
  }
  // Compute predicted post-step position AFTER final (vx, vz) is settled (never before stepSkyRunwayFlight!)
  const predX = player.x + player.vx * dt, predZ = player.z + player.vz * dt;
  stepMechPhysicsAndTracks(player, dt, hovering, ix, iz);
  if (inSkyFlight && Math.hypot(player.x - predX, player.z - predZ) > 0.12) {
    resetSkyFlightState(player.skyFlight);
  }
  if (protoMode === 'momentum_a' && player.momentumState?.active && Math.hypot(player.x - predX, player.z - predZ) > 0.08) {
    // Wall / mesa / obstacle collision pushed player back -> immediately halt extra momentum!
    resetMomentumState(player.momentumState);
  }
  if (protoMode === 'redline_b' && player.redlineState) {
    const curBoostRatio = player.boost / Math.max(1, player.maxBoost);
    const activeConsumption = curBoostRatio < prevBoostRatio - 1e-4;
    const rl = stepRedlineState(player.redlineState, { dt, prevBoostRatio, boostRatio: curBoostRatio, activeConsumption });
    if (rl.event === 'entered') {
      emitTrialEvent('b_enter');
      audio.warnBeep();
      addPopup(player.x, player.y + 3.0, player.z, '🔥 红线 2.0s · 松方向+Space急停 / 2号反推 / 1号急停', '#ff7442', true);
    } else if (rl.active) {
      const cueBucket = rl.remaining <= 0.55 ? 0 : rl.remaining <= 1.05 ? 1 : 2;
      if (cueBucket < player.redlineState.lastCueSec) {
        player.redlineState.lastCueSec = cueBucket;
        audio.warnBeep();
      }
      if (Math.random() < dt * 14) {
        spawnSparks(player.x, player.y + 1.15, player.z, 2, [3.4, 0.72, 0.18], 10, true);
      }
    } else if (rl.event === 'overheat') {
      emitTrialEvent('b_overheat');
      player.overheatStunT = Math.max(player.overheatStunT || 0, 0.45);
      player.vx *= 0.25; player.vz *= 0.25;
      audio.warnBeep();
      addPopup(player.x, player.y + 2.8, player.z, '⚠ 红线过载失速!', '#ff4c3b', true);
    }
  }
  input.parryFresh = false; // Fresh-press parry flag NEVER lingers across frames!
  input.attackFresh = false; // Fresh-press Redline vent flag NEVER lingers across frames!
  audio.setThruster(clamp(Math.hypot(player.vx, player.vz) / 32 + (hovering ? 0.45 : 0), 0.03, 0.85));
}

function castBossCoverRay3D(sx, sy, sz, dx, dy, dz, maxLen = 72) {
  let hitLen = maxLen;
  let blocked = false;
  const steps = Math.max(28, Math.ceil(maxLen / 0.85));
  for (let s = 2; s <= steps; s++) {
    const d = (s / steps) * maxLen;
    const rx = sx + dx * d, ry = sy + dy * d, rz = sz + dz * d;
    if (projectileHitsTerrain(rx, ry, rz).hit) {
      hitLen = d; blocked = true; break;
    }
  }
  return { len: hitLen, blocked, ex: sx + dx * hitLen, ey: sy + dy * hitLen, ez: sz + dz * hitLen };
}

function spawnFireZone(x, z, r = 4.6, dur = 5.5, owner = null, pillarH = 5.5) {
  const gy = sampleGroundHeight(x, z, 6);
  fireZones.push({ x, y: gy, z, r, pillarH, life: dur, maxLife: dur, tickT: 0.12, fxT: 0, owner });
  if (gy < 0.5) engine.stampScorchBlast(x, z, r * 0.72, 0.75);
}

const BG_BLINK_STYLES = ['dash_trail', 'warp_rift', 'zigzag_step'];
function startBlackGoldBlink(m, target, isDouble, iaidoLeft) {
  const aim = Math.atan2(target.x - m.x, target.z - m.z);
  const side = ((m.parryChain || 0) % 2 === 1 ? 1 : (Math.random() < 0.5 ? 1 : -1)) * 1.15;
  const bAng = aim + Math.PI + side;
  const bx = clamp(target.x + Math.sin(bAng) * 8.2, -ARENA_W * 0.42, ARENA_W * 0.42);
  const bz = clamp(target.z + Math.cos(bAng) * 8.2, -ARENA_H * 0.42, ARENA_H * 0.42);
  // 3D Aerial Tracking: if player is hovering or on a Mesa, blink directly to their altitude!
  const gY = sampleGroundHeight(bx, bz, target.y + 3);
  const by = Math.max(gY + 0.9, target.y);

  const style = BG_BLINK_STYLES[Math.floor(Math.random() * BG_BLINK_STYLES.length)];
  const blinkDur = style === 'zigzag_step' ? 0.28 : 0.22;
  const slashWindup = Math.max(0.50, (tuning.parryWindow ?? 0.56) + 0.06);

  m.bossAct = isDouble ? 'bg_double_iaido' : 'bg_blink_iaido';
  m.iaidoLeft = iaidoLeft;
  m.blinkStyle = style;
  m.blinkDur = blinkDur;
  m.blinkElapsed = 0;
  m.blinkDone = false;
  m.blinkStepIdx = 0;
  m.blinkFrom = [m.x, m.y, m.z];
  m.blinkTo = [bx, by, bz];
  // Compute 2 intermediate Z-vertices for 'zigzag_step'
  const mx = (m.x + bx) * 0.5, my = (m.y + by) * 0.5, mz = (m.z + bz) * 0.5;
  const px = -(bz - m.z), pz = (bx - m.x);
  const pLen = Math.hypot(px, pz) || 1;
  const perpX = (px / pLen) * 5.2, perpZ = (pz / pLen) * 5.2;
  m.blinkZig1 = [m.x + (bx - m.x) * 0.34 + perpX, m.y + (by - m.y) * 0.34 + 1.0, m.z + (bz - m.z) * 0.34 + perpZ];
  m.blinkZig2 = [mx + (bx - mx) * 0.36 - perpX, my + (by - my) * 0.36 + 0.6, mz + (bz - mz) * 0.36 - perpZ];

  m.bossActDur = blinkDur + slashWindup;
  m.bossActT = m.bossActDur;
  m.bossActYaw = Math.atan2(target.x - bx, target.z - bz);
  clearParryWindow(m); // Opens right as blink completes so player sees arrival + windup + golden glint!

  spawnAfterimage(m, [1.85, 1.40, 0.35], 0.45);
  if (style === 'warp_rift') {
    m.stealthT = blinkDur;
    spawnShockwave(m.x, m.y + 1.2, m.z, 6.5, 0.018, [2.8, 2.0, 0.38], 0.24, false);
    spawnSparks(m.x, m.y + 1.4, m.z, 10, [3.2, 2.4, 0.55], 16, true);
  } else if (style === 'dash_trail') {
    spawnLightningArc(m.x, m.y + 1.4, m.z, bx, by + 1.4, bz, 8, 0.75, 0.28);
  }
  audio.boostDash();
}

function triggerBossSkill(m, target, mv) {
  if (!m || !m.alive) return;
  m.staggeredT = 0; m.weakpointOpen = false; m.parryChain = 0;
  m.labForceAct = true;
  const aim = target ? Math.atan2(target.x - m.x, target.z - m.z) : m.aimYaw;
  if (mv === 'phoenix_fan') {
    m.bossAct = 'phoenix_fan';
    m.bossActDur = 0.45; m.bossActT = 0.45;
    m.aimYaw = aim; m.moveYaw = aim;
    addPopup(m.x, m.y + 3.2, m.z, '🔥 星焰追踪羽扇!', '#ff8858', true);
  } else if (mv === 'phoenix_corona_charge') {
    m.bossPhase = Math.max(2, m.bossPhase || 2);
    m.bossAct = 'phoenix_corona_charge';
    const dur = m.isPlayer ? 1.45 : 4.0;
    m.bossActDur = dur; m.bossActT = dur;
    m.weakpointOpen = true;
    addPopup(m.x, m.y + 3.4, m.z, m.isPlayer ? '☀ 滞空日冕核爆蓄力!' : '🎯 滞空蓄力! 按[2]重炮/狙击打断坠机!', '#ffe658', true);
  } else if (mv === 'phoenix_dive') {
    m.bossAct = 'phoenix_dive';
    m.bossActDur = 1.25; m.bossActT = 1.25;
    m.bossActYaw = aim;
    m.bossActTy = target ? (target.y + 0.6) : (m.y + 0.6);
    m.diveLeft = 1; m.diveChase = false; m.sweepHitCd = 0; m.wingTrailL = []; m.wingTrailR = [];
    addPopup(m.x, m.y + 3.4, m.z, '🔥 3D双连俯冲追击 + 螺旋火柱!', '#ff7842', true);
  } else if (mv === 'phoenix_rain') {
    m.bossAct = 'phoenix_rain';
    m.bossActDur = 1.85; m.bossActT = 1.85; m.sweepHitCd = 0.04;
    addPopup(m.x, m.y + 3.4, m.z, '☄ 漫天追踪涅槃火雨!', '#ff6b42', true);
  } else if (mv === 'bg_blink_iaido' || mv === 'bg_double_iaido' || mv === 'bg_triple_iaido') {
    m.bossPhase = Math.max(2, m.bossPhase || 2);
    m.parryChain = 0;
    const tgt = target || { x: m.x + Math.sin(aim) * 20, y: m.y, z: m.z + Math.cos(aim) * 20 };
    const isDouble = mv !== 'bg_blink_iaido';
    const left = mv === 'bg_triple_iaido' ? 2 : mv === 'bg_double_iaido' ? 1 : 0;
    startBlackGoldBlink(m, tgt, isDouble, left);
    const stLabel = m.blinkStyle === 'warp_rift' ? '空间折跃' : m.blinkStyle === 'zigzag_step' ? 'Z字三段闪' : '高速雷电疾驰';
    const cntLabel = mv === 'bg_triple_iaido' ? '三连绝杀' : mv === 'bg_double_iaido' ? '双连居合' : '瞬步一闪';
    addPopup(m.x, m.y + 3.2, m.z, `⚡ ${stLabel}·${cntLabel}!`, '#fde047', true);
  } else if (mv === 'bg_sweep_beam') {
    m.bossAct = 'bg_sweep_beam';
    m.bossActDur = 1.65; m.bossActT = 1.65;
    m.sweepYaw0 = aim - 0.64; m.sweepYaw1 = aim + 0.64;
    m.bossActYaw = m.sweepYaw0; m.sweepHitCd = 0;
    const hDist = target ? Math.max(4, Math.hypot(target.x - m.x, target.z - m.z)) : 20;
    const ty = target ? (target.y + 1.0) : (m.y + 1.0);
    m.sweepPitch = clamp(Math.atan2(ty - (m.y + 1.55), hDist), -0.65, 0.72);
    audio.megaBeam();
    addPopup(m.x, m.y + 3.2, m.z, '🔦 3D追踪横扫光束!', '#fde047', true);
  }
  audio.warnBeep();
}

function applyBossPilotArena(bType) {
  activeBossType = bType || activeBossType || 'phoenix';
  bossPilotMode = true;
  initBattle(false, 3);
  if (!player) return;
  let bLoadout = activeBossType === 'phoenix'
    ? ENEMY_PHOENIX_BOSS_LOADOUT
    : activeBossType === 'blackgold'
      ? ENEMY_BLACKGOLD_BOSS_LOADOUT
      : ENEMY_CRIMSON_BOSS_LOADOUT;
  if (isTrailerMode && bLoadout?.colors?.weapon) {
    bLoadout = {
      ...bLoadout,
      colors: { ...bLoadout.colors, weapon: { ...bLoadout.colors.weapon, scale: [1.02, 1.02, 1.06], legendaryFx: false } },
    };
  }
  if (bLoadout?.build) {
    hqRenderer.ensureWeaponLoaded(bLoadout.build.weapon);
    hqRenderer.ensureWeaponLoaded(bLoadout.build.rifleId);
    hqRenderer.ensureWeaponLoaded(bLoadout.build.cannonId);
    hqRenderer.ensureWeaponLoaded(bLoadout.build.meleeId);
  }
  player.loadout = { build: { ...bLoadout.build }, colors: bLoadout.colors };
  player.stats = computeLoadoutStats(bLoadout.build);
  player.scale = activeBossType === 'crimson' ? 1.35 : 1.12;
  player.isBossPilot = true;
  player.bossType = activeBossType;
  player.bossPhase = 3;
  player.bossAct = null;
  player.hp = 9999; player.maxHp = 9999;
  player.shield = 2000; player.maxShield = 2000;
  player.boost = 150; player.maxBoost = 150;
  player.heldSlot = 'melee'; player.weaponSlot = 'melee';
  player.activeWpnId = bLoadout.build.weapon || bLoadout.build.meleeId;
  const px = isTrailerMode ? -10 : -18, pz = isTrailerMode ? 10 : 18;
  player.x = px; player.z = pz; player.y = sampleGroundHeight(px, pz, 4) + 0.9;

  // Replace arena enemies with a single Immortal Training Dummy (in Trailer Mode, use our crisp Hero Rival Boss instead of a generic grunt!)
  mechs = mechs.filter((m) => m.team === 'player');
  const dx = isTrailerMode ? 7 : 8, dz = isTrailerMode ? -5 : -6;
  const dy = sampleGroundHeight(dx, dz, 4) + 0.9;
  let dummyLoadout = ENEMY_GRUNT_LOADOUT_B;
  if (isTrailerMode) {
    const rival = activeBossType === 'phoenix' ? ENEMY_BLACKGOLD_BOSS_LOADOUT : ENEMY_PHOENIX_BOSS_LOADOUT;
    dummyLoadout = {
      ...rival,
      colors: { ...rival.colors, weapon: { ...rival.colors.weapon, scale: [1.02, 1.02, 1.06], legendaryFx: false } },
    };
  }
  const dummy = makeMech({
    team: 'enemy', name: 'IMMORTAL DUMMY // 不死木桩靶机', role: 'grunt',
    isBoss: true, isImmortalDummy: true, bossType: isTrailerMode ? (activeBossType === 'phoenix' ? 'blackgold' : 'phoenix') : 'crimson',
    loadout: dummyLoadout,
    x: dx, y: dy, z: dz, yaw: Math.atan2(player.x - dx, player.z - dz),
    hp: 99999, shield: 2000, scale: 1.12,
  });
  dummy.isImmortalDummy = true;
  mechs.push(dummy);
  lockedId = dummy.id;
  const bName = activeBossType === 'phoenix' ? '🔥 星焰凤凰' : activeBossType === 'blackgold' ? '🖤 黑金悬臂翼' : '赤曜领主';
  const keys = activeBossType === 'phoenix'
    ? '[1]追踪羽扇 · [2]3D俯冲火柱 · [3]滞空日冕 · [4]涅槃火雨'
    : '[1]瞬步一闪 · [2]双连瞬步 · [3]3D横扫光束 · [4]三连绝杀';
  setMissionBanner(`👑 Boss 试玩模式 // ${bName}`, `不死靶机已就位！${keys}`, '#ffe658', 4.5);
}

function stepBossAct(m, dt, target, foes) {
  if (!m.bossAct) return false;
  m.bossActT -= dt;
  const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
  if (m.bossAct === 'sniper_charge') {
    m.vx *= Math.exp(-7 * dt); m.vz *= Math.exp(-7 * dt);
    if (target && u < 0.65) {
      const desired = Math.atan2(target.x - m.x, target.z - m.z);
      m.bossActYaw = wrapAngle(m.bossActYaw + wrapAngle(desired - m.bossActYaw) * Math.min(1, dt * 6.0));
    }
    m.aimYaw = m.bossActYaw;
    m.fireAimT = 0.5;
    if (m.bossActT <= 0) {
      m.bossAct = null;
      const yaw = m.bossActYaw;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const sx = m.x + fx * 1.6, sy = m.y + 1.45, sz = m.z + fz * 1.6;
      let beamLen = 74;
      let hitPillar = null;
      for (const py of pylons) {
        if (!py.alive || py.kind !== 'cover_pillar') continue;
        const rx = py.x - sx, rz = py.z - sz;
        const proj = rx * fx + rz * fz;
        if (proj > 0 && proj < beamLen) {
          const perp = Math.abs(rx * fz - rz * fx);
          if (perp < 2.2) { beamLen = proj; hitPillar = py; }
        }
      }
      if (hitPillar) damagePylon(hitPillar, 9999, m);
      bossBeams.push({ x0: sx, y0: sy, z0: sz, x1: sx + fx * beamLen, y1: sy, z1: sz + fz * beamLen, width: 1.55, life: 0.42, maxLife: 0.42 });
      audio.megaBeam(); addShake(1.15); chroma = Math.max(chroma, 0.35);
      spawnShockwave(sx, sy, sz, 11.0, 0.022, [3.0, 0.45, 0.25], 0.32, true);
      for (const f of foes) {
        const rx = f.x - sx, rz = f.z - sz;
        const proj = rx * fx + rz * fz;
        if (proj > 0 && proj < beamLen && Math.abs(f.y + 1.0 - sy) < 4.5) {
          if (Math.abs(rx * fz - rz * fx) < f.radius + 1.85) {
            damageMech(f, 185, m, { kx: fx * 30, kz: fz * 30, staggerDmg: 65, isHeavy: true, weaponKind: 'cannon', element: 'fire', hitX: f.x, hitY: f.y + 1.1, hitZ: f.z });
          }
        }
      }
    }
    stepMechPhysicsAndTracks(m, dt, false, 0, 0);
    return true;
  } else if (m.bossAct === 'boss_repulse') {
    // P0-07: Unparryable Telegraphed Red-Ring Close-Range Repulse Shockwave (forces melee spacing/dash!)
    m.vx *= Math.exp(-9 * dt); m.vz *= Math.exp(-9 * dt);
    m.wingOpen = 1.0;
    if (m.bossActT <= 0) {
      m.bossAct = null; m.labForceAct = false;
      m.bossSpecCd = Math.max(m.bossSpecCd, 0.95); // Leaves clean 0.95s counter-attack opening after repulse!
      const gY = sampleGroundHeight(m.x, m.z, m.y + 2);
      const visSafeR = getBossRepulseSafeRadius(player?.radius ?? 1.35);
      spawnShockwave(m.x, gY + 0.5, m.z, visSafeR + 0.35, 0.030, [3.2, 0.35, 0.18], 0.42, true);
      audio.explosion(false);
      addShake(0.85);
      for (const f of foes) {
        const dx = f.x - m.x, dz = f.z - m.z, d = Math.hypot(dx, dz) || 1;
        if (d < getBossRepulseSafeRadius(f.radius) && Math.abs(f.y - m.y) < 3.6) {
          damageMech(f, 135, m, { kx: (dx / d) * 34, kz: (dz / d) * 34, staggerDmg: 65, isHeavy: true, weaponKind: 'cannon', element: 'fire', hitX: f.x, hitY: f.y + 1.1, hitZ: f.z });
        }
      }
    }
    stepMechPhysicsAndTracks(m, dt, false, 0, 0);
    return true;
  } else if (m.bossAct === 'parry_cleave') {
    m.aimYaw = m.bossActYaw; m.moveYaw = m.bossActYaw;
    if (u < 0.72) { m.vx *= Math.exp(-8 * dt); m.vz *= Math.exp(-8 * dt); }
    else { const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw); m.vx = fx * 26; m.vz = fz * 26; }
    if (m.bossActT <= 0) {
      m.bossAct = null; clearParryWindow(m); m.labForceAct = false;
      const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw);
      slashes.push({ shape: 'arc', x: m.x + fx * 2.0, y: m.y + 1.8, z: m.z + fz * 2.0, yaw: m.bossActYaw, sweepDir: 1, tilt: 0.14, radius: 8.6, span: 3.4, col: [3.0, 0.35, 0.22], width: 1.8, coreW: 0.58, life: 0.32, maxLife: 0.32 });
      audio.saberSlash(2);
      for (const f of foes) {
        if (Math.hypot(f.x - (m.x + fx * 3.0), f.z - (m.z + fz * 3.0)) < 8.5 + f.radius) {
          damageMech(f, 165, m, { kx: fx * 28, kz: fz * 28, staggerDmg: 75, isHeavy: true, weaponKind: 'melee', element: 'fire', hitX: f.x, hitY: f.y + 1.2, hitZ: f.z });
        }
      }
    }
    stepMechPhysicsAndTracks(m, dt, false, 0, 0);
    return true;
  } else if (m.bossAct === 'leap_slam') {
    const gTargetY = sampleGroundHeight(m.bossActTx, m.bossActTz, 12);
    if (u < 0.60) {
      m.x += (m.bossActTx - m.x) * Math.min(1, dt * 3.8);
      m.z += (m.bossActTz - m.z) * Math.min(1, dt * 3.8);
      m.y += (gTargetY + 13.5 - m.y) * Math.min(1, dt * 7.5);
      m.vx = 0; m.vy = 0; m.vz = 0;
    } else {
      const diveU = (u - 0.60) / 0.40;
      m.x += (m.bossActTx - m.x) * Math.min(1, dt * 14);
      m.z += (m.bossActTz - m.z) * Math.min(1, dt * 14);
      m.y = Math.max(gTargetY + 0.85, (gTargetY + 13.5) * (1 - diveU) + (gTargetY + 0.85) * diveU);
      m.pitch = 0.62;
    }
    if (m.bossActT <= 0) {
      m.bossAct = null; m.y = gTargetY + 0.85;
      spawnHardcoreExplosion(m.x, gTargetY + 0.6, m.z, true);
      spawnShockwave(m.x, gTargetY + 0.5, m.z, 13.5, 0.032, [3.0, 0.55, 0.22], 0.44, true);
      for (const f of foes) {
        const dx = f.x - m.x, dz = f.z - m.z, d = Math.hypot(dx, dz) || 1;
        if (d < 10.5 && (f.y - (gTargetY + 0.85)) < 3.0) {
          damageMech(f, 205, m, { kx: (dx / d) * 36, kz: (dz / d) * 36, staggerDmg: 80, isHeavy: true, weaponKind: 'melee', element: 'fire', hitX: f.x, hitY: f.y + 1.0, hitZ: f.z });
        }
      }
    }
    return true;
  } else if (m.bossAct === 'phoenix_fan') {
    const gY = sampleGroundHeight(m.x, m.z, m.y + 4);
    m.y += (gY + 5.8 - m.y) * Math.min(1, dt * 6.5);
    m.vx *= Math.exp(-5 * dt); m.vz *= Math.exp(-5 * dt);
    m.wingOpen = 1.0;
    if (target) m.aimYaw = Math.atan2(target.x - m.x, target.z - m.z);
    if (m.bossActT <= 0) {
      m.bossAct = null; m.labForceAct = false;
      const cnt = m.bossPhase >= 2 ? 13 : 9;
      const spread = m.bossPhase >= 2 ? 1.62 : 1.35;
      const baseYaw = m.aimYaw;
      for (let i = 0; i < cnt; i++) {
        const frac = cnt > 1 ? (i / (cnt - 1) - 0.5) : 0;
        const ang = baseYaw + frac * spread;
        const spd = 56;
        const tx = target ? target.x : (m.x + Math.sin(ang) * 28);
        const tz = target ? target.z : (m.z + Math.cos(ang) * 28);
        const ty = target ? (target.y + 1.1) : 1.2;
        const dist = Math.max(6, Math.hypot(tx - m.x, tz - m.z));
        const vy = clamp(((ty - (m.y + 1.4)) / dist) * spd, -28, 24);
        projectiles.push({
          kind: 'phoenix_feather', team: m.team, owner: m,
          x: m.x + Math.sin(ang) * 2.2, y: m.y + 1.4 + Math.abs(frac) * 1.4, z: m.z + Math.cos(ang) * 2.2,
          vx: Math.sin(ang) * spd, vy, vz: Math.cos(ang) * spd,
          dmg: 42, stagger: 26, radius: 1.0, splashR: 2.6, element: 'fire',
          homingTarget: target, homingT: 1.55, homingRate: 5.2, spin: Math.random() * 6.28,
          col: [3.4, 1.15, 0.22], life: 2.8, trail: [],
        });
      }
      audio.heavyCannon();
      spawnShockwave(m.x, m.y + 1.2, m.z, 11.5, 0.020, [3.2, 1.1, 0.25], 0.30, false);
    }
    return true;
  } else if (m.bossAct === 'phoenix_dive') {
    m.wingOpen = 1.0;
    const isChase = !!m.diveChase;
    if (isChase && u < 0.26) {
      // Stage 1 of Chase Dive: High-speed lateral whip-snap with glowing fiery 3D afterimages!
      const sideAng = m.bossActYaw + (m.chaseSide || 1) * 1.45;
      m.vx = Math.sin(sideAng) * 34; m.vz = Math.cos(sideAng) * 34;
      m.x = clamp(m.x + m.vx * dt, -ARENA_W * 0.44, ARENA_W * 0.44);
      m.z = clamp(m.z + m.vz * dt, -ARENA_H * 0.44, ARENA_H * 0.44);
      const gY = sampleGroundHeight(m.x, m.z, 12);
      const soarY = Math.max(gY + 9.0, (target ? target.y + 4.8 : gY + 9.0));
      m.y += (soarY - m.y) * Math.min(1, dt * 9.5);
      m.bank = (m.chaseSide || 1) * 0.65;
      if (target) { m.aimYaw = Math.atan2(target.x - m.x, target.z - m.z); m.moveYaw = m.aimYaw; }
      const seg = Math.floor((u / 0.26) * 4);
      if (seg > (m.chaseGhostIdx || 0)) {
        m.chaseGhostIdx = seg;
        spawnAfterimage(m, [3.1, 1.15, 0.22], 0.44);
        spawnSparks(m.x, m.y + 1.2, m.z, 6, [3.5, 1.55, 0.28], 14, true);
      }
    } else if (isChase && u < 0.42) {
      // Stage 2 of Chase Dive: Mid-air crisp halt & direction lock-on confirmation before plunging!
      m.vx *= Math.exp(-12 * dt); m.vz *= Math.exp(-12 * dt);
      m.bank *= Math.exp(-10 * dt);
      m.pitch = -0.22;
      if (target) {
        m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
        m.bossActTy = target.y + 0.6;
        m.aimYaw = m.bossActYaw; m.moveYaw = m.bossActYaw;
      }
      if (!m.chaseLocked) {
        m.chaseLocked = true;
        spawnShockwave(m.x, m.y + 1.4, m.z, 7.2, 0.020, [3.6, 1.85, 0.35], 0.24, false);
        spawnSparks(m.x, m.y + 1.4, m.z, 12, [3.6, 2.2, 0.48], 18, true);
        audio.lockBeep();
      }
    } else if (!isChase && u < 0.34) {
      const gY = sampleGroundHeight(m.x, m.z, 14);
      const soarY = Math.max(gY + 10.5, (target ? target.y + 6.0 : gY + 10.5));
      m.y += (soarY - m.y) * Math.min(1, dt * 8.5);
      m.vx *= Math.exp(-6 * dt); m.vz *= Math.exp(-6 * dt);
      if (target) {
        m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
        m.bossActTy = target.y + 0.6;
        m.aimYaw = m.bossActYaw; m.moveYaw = m.bossActYaw;
      }
      m.pitch = -0.25;
    } else {
      const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw);
      const diveSpd = isChase ? 62 : 56;
      m.vx = fx * diveSpd; m.vz = fz * diveSpd;
      m.x = clamp(m.x + m.vx * dt, -ARENA_W * 0.44, ARENA_W * 0.44);
      m.z = clamp(m.z + m.vz * dt, -ARENA_H * 0.44, ARENA_H * 0.44);
      const gY = sampleGroundHeight(m.x, m.z, m.y + 4);
      const diveTargetY = Math.max(gY + 1.8, m.bossActTy || (gY + 1.8));
      m.y += (diveTargetY - m.y) * Math.min(1, dt * 11);
      m.pitch = 0.62;
      if (isChase && Math.random() < dt * 24) spawnAfterimage(m, [3.0, 1.1, 0.22], 0.30);
      if (c1SkyRunwayOn) {
        if (!m.c1DiveTrace) m.c1DiveTrace = createDiveTrace(++c1DiveSeq);
        recordDiveSample(m.c1DiveTrace, { x: m.x, y: m.y, z: m.z, isActualDive: true });
      }
      // Record twin wingtip plasma fire ribbons during blazing Phoenix dive!
      if (!m.wingTrailL) m.wingTrailL = [];
      if (!m.wingTrailR) m.wingTrailR = [];
      const rxW = Math.cos(m.bossActYaw), rzW = -Math.sin(m.bossActYaw);
      m.wingTrailL.push({ x: m.x - rxW * 2.4, y: m.y + 1.5, z: m.z - rzW * 2.4, w: 0.48 });
      m.wingTrailR.push({ x: m.x + rxW * 2.4, y: m.y + 1.5, z: m.z + rzW * 2.4, w: 0.48 });
      if (m.wingTrailL.length > 16) m.wingTrailL.shift();
      if (m.wingTrailR.length > 16) m.wingTrailR.shift();
      m.sweepHitCd = (m.sweepHitCd || 0) - dt;
      if (m.sweepHitCd <= 0) {
        m.sweepHitCd = 0.12;
        spawnFireZone(m.x, m.z, 4.8, 5.5, m, 5.5);
        pushFireball(m.x, m.y + 0.8, m.z, -fx * 5, 1.8, -fz * 5, 2.2, 2.8, 1.0, 0.55, 0.25, 0.42);
        spawnSparks(m.x, m.y, m.z, 8, [3.4, 1.35, 0.25], 18, true);
        for (const f of foes) {
          if (Math.hypot(f.x - m.x, f.z - m.z) < 4.8 + f.radius && Math.abs(f.y - m.y) < 4.2) {
            damageMech(f, 110, m, { kx: fx * 30, kz: fz * 30, staggerDmg: 65, isHeavy: true, weaponKind: 'melee', element: 'fire', hitX: f.x, hitY: f.y + 1.1, hitZ: f.z });
          }
        }
      }
    }
    if (m.bossActT <= 0) {
      if (c1SkyRunwayOn && m.c1DiveTrace) {
        const rw = finalizeSkyRunway(m.c1DiveTrace, {
          arenaHalfW: ARENA_W * 0.44,
          arenaHalfH: ARENA_H * 0.44,
          isBlocked: (bx, bz) => sampleGroundHeight(bx, bz, 2) > 1.2 || ROCK_PROPS.some((rp) => Math.hypot(bx - rp.x, bz - rp.z) < (rp.r || 2.8) + 1.4),
          fireZones,
          sampleGroundY: (gx, gz) => sampleGroundHeight(gx, gz, 2),
        });
        if (rw) skyRunways.push(rw);
        m.c1DiveTrace = null;
      }
      if (m.diveLeft > 0 && target) {
        m.diveLeft--;
        m.diveChase = true;
        m.chaseSide = Math.random() < 0.5 ? 1 : -1;
        m.chaseGhostIdx = 0;
        m.chaseLocked = false;
        m.bossActDur = 1.28; m.bossActT = 1.28;
        m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
        m.bossActTy = target.y + 0.6;
        m.wingTrailL = []; m.wingTrailR = [];
        spawnAfterimage(m, [3.1, 1.2, 0.24], 0.48);
        spawnShockwave(m.x, m.y + 1.2, m.z, 8.5, 0.022, [3.4, 1.35, 0.24], 0.28, false);
        addPopup(m.x, m.y + 3.0, m.z, '🔥 残影急转·锁向追击!', '#ffe45e', true);
        audio.boostDash();
      } else {
        m.bossAct = null; m.diveChase = false; m.labForceAct = false; m.pitch = 0; m.bank = 0;
      }
    }
    return true;
  } else if (m.bossAct === 'phoenix_corona_charge') {
    const gY = sampleGroundHeight(m.x, m.z, 12);
    m.y += (gY + 9.2 - m.y) * Math.min(1, dt * 6.5);
    m.vx *= Math.exp(-7 * dt); m.vz *= Math.exp(-7 * dt);
    m.weakpointOpen = true;
    m.wingOpen = 1.0;
    if (target) { m.aimYaw = Math.atan2(target.x - m.x, target.z - m.z); m.moveYaw = m.aimYaw; }
    if (Math.random() < dt * 16) {
      const ang = Math.random() * Math.PI * 2;
      spawnSparks(m.x + Math.cos(ang) * 2.2, m.y + 1.4, m.z + Math.sin(ang) * 2.2, 2, [3.4, 1.4, 0.25], 10, true);
    }
    if (m.bossActT <= 0) {
      m.bossAct = null; m.weakpointOpen = false; m.labForceAct = false;
      spawnHardcoreExplosion(m.x, gY + 1.2, m.z, true);
      spawnHardcoreExplosion(m.x, m.y, m.z, true);
      pushFireball(m.x, gY + 2.2, m.z, 0, 3.8, 0, 7.5, 8.5, 1.0, 0.62, 0.22, 0.92);
      spawnShockwave(m.x, gY + 0.6, m.z, 36.0, 0.044, [3.5, 1.05, 0.22], 0.68, true);
      audio.spaBurst();
      addShake(1.65);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const fxP = m.x + Math.cos(a) * 14.5, fzP = m.z + Math.sin(a) * 14.5;
        spawnFireZone(fxP, fzP, 5.8, 5.8, m, 6.5);
        pushFireball(fxP, gY + 1.6, fzP, Math.cos(a) * 5, 4.8, Math.sin(a) * 5, 4.2, 5.2, 1.0, 0.58, 0.22, 0.74);
      }
      // Massive 34m Solar Corona Nova: 360 dmg at center (<= 10m), smooth radial falloff down to 25% at 34m edge!
      for (const f of foes) {
        const d = Math.hypot(f.x - m.x, f.z - m.z);
        if (d < 34.0) {
          const falloff = clamp(1 - (Math.max(0, d - 10.0) / 24.0) * 0.75, 0.25, 1.0);
          const dx = (f.x - m.x) / (d || 1), dz = (f.z - m.z) / (d || 1);
          damageMech(f, Math.round(360 * falloff), m, {
            kx: dx * (42 * falloff), kz: dz * (42 * falloff),
            staggerDmg: Math.round(130 * falloff), isHeavy: true, weaponKind: 'cannon', element: 'fire',
            hitX: f.x, hitY: f.y + 1.1, hitZ: f.z,
          });
        }
      }
    }
    return true;
  } else if (m.bossAct === 'phoenix_rain') {
    const gY = sampleGroundHeight(m.x, m.z, 12);
    m.y += (gY + 9.5 - m.y) * Math.min(1, dt * 6.5);
    m.vx *= Math.exp(-6 * dt); m.vz *= Math.exp(-6 * dt);
    m.wingOpen = 1.0;
    m.sweepHitCd = (m.sweepHitCd || 0) - dt;
    if (m.sweepHitCd <= 0 && target) {
      m.sweepHitCd = 0.11;
      for (let b = 0; b < 2; b++) {
        const ox = (Math.random() - 0.5) * 28, oz = (Math.random() - 0.5) * 28;
        const tx = clamp(target.x + target.vx * 0.40 + ox, -ARENA_W * 0.42, ARENA_W * 0.42);
        const tz = clamp(target.z + target.vz * 0.40 + oz, -ARENA_H * 0.42, ARENA_H * 0.42);
        const ty = Math.max(sampleGroundHeight(tx, tz, 6) + 0.5, target.y + 0.5);
        const sxP = m.x + (Math.random() - 0.5) * 4.5, szP = m.z + (Math.random() - 0.5) * 4.5;
        const dx = tx - sxP, dy = ty - (m.y + 2.4), dz = tz - szP;
        const d = Math.hypot(dx, dy, dz) || 1;
        projectiles.push({
          kind: 'phoenix_feather', team: m.team, owner: m,
          x: sxP, y: m.y + 2.4, z: szP,
          vx: (dx / d) * 54, vy: (dy / d) * 54, vz: (dz / d) * 54,
          dmg: 48, stagger: 32, radius: 1.05, splashR: 3.2, element: 'fire',
          homingTarget: target, homingT: 1.25, homingRate: 4.0, spin: Math.random() * 6.28,
          col: [3.4, 0.95, 0.20], life: 2.2, trail: [],
        });
        if (b === 0) spawnFireZone(tx, tz, 4.4, 4.8, m, 5.5);
      }
      audio.heavyCannon();
    }
    if (m.bossActT <= 0) { m.bossAct = null; m.labForceAct = false; }
    return true;
  } else if (m.bossAct === 'bg_blink_iaido' || m.bossAct === 'bg_double_iaido') {
    if (!m.blinkDone) {
      m.blinkElapsed = (m.blinkElapsed || 0) + dt;
      const bu = clamp(m.blinkElapsed / Math.max(0.05, m.blinkDur || 0.22), 0, 1);
      const [fx0, fy0, fz0] = m.blinkFrom || [m.x, m.y, m.z];
      const [tx0, ty0, tz0] = m.blinkTo || [m.x, m.y, m.z];
      if (m.blinkStyle === 'dash_trail') {
        const ease = 1 - (1 - bu) * (1 - bu);
        m.x = fx0 + (tx0 - fx0) * ease; m.y = fy0 + (ty0 - fy0) * ease; m.z = fz0 + (tz0 - fz0) * ease;
        const seg = Math.floor(bu * 4);
        if (seg > (m.blinkStepIdx || 0)) { m.blinkStepIdx = seg; spawnAfterimage(m, [1.85, 1.40, 0.35], 0.36); }
      } else if (m.blinkStyle === 'zigzag_step') {
        const z1 = m.blinkZig1 || [tx0, ty0, tz0], z2 = m.blinkZig2 || [tx0, ty0, tz0];
        if (bu < 0.33) {
          const t = bu / 0.33;
          m.x = fx0 + (z1[0] - fx0) * t; m.y = fy0 + (z1[1] - fy0) * t; m.z = fz0 + (z1[2] - fz0) * t;
        } else if (bu < 0.66) {
          if (m.blinkStepIdx < 1) { m.blinkStepIdx = 1; spawnAfterimage(m, [1.9, 1.45, 0.35], 0.40); spawnLightningArc(fx0, fy0 + 1.3, fz0, z1[0], z1[1] + 1.3, z1[2], 5, 0.4, 0.20); }
          const t = (bu - 0.33) / 0.33;
          m.x = z1[0] + (z2[0] - z1[0]) * t; m.y = z1[1] + (z2[1] - z1[1]) * t; m.z = z1[2] + (z2[2] - z1[2]) * t;
        } else {
          if (m.blinkStepIdx < 2) { m.blinkStepIdx = 2; spawnAfterimage(m, [1.9, 1.45, 0.35], 0.40); spawnLightningArc(z1[0], z1[1] + 1.3, z1[2], z2[0], z2[1] + 1.3, z2[2], 5, 0.4, 0.20); }
          const t = (bu - 0.66) / 0.34;
          m.x = z2[0] + (tx0 - z2[0]) * t; m.y = z2[1] + (ty0 - z2[1]) * t; m.z = z2[2] + (tz0 - z2[2]) * t;
        }
      } else {
        if (bu >= 0.85) { m.x = tx0; m.y = ty0; m.z = tz0; }
      }
      m.vx = 0; m.vy = 0; m.vz = 0;
      if (target) { m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z); m.aimYaw = m.bossActYaw; m.moveYaw = m.bossActYaw; }
      if (bu >= 1) {
        m.blinkDone = true; m.x = tx0; m.y = ty0; m.z = tz0; m.stealthT = 0;
        if (target) m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
        m.aimYaw = m.bossActYaw; m.moveYaw = m.bossActYaw;
        if (m.isPlayer) clearParryWindow(m);
        else armParryWindow(m, Math.max(0.48, tuning.parryWindow ?? 0.56), 0.28);
        spawnShockwave(m.x, m.y + 1.2, m.z, 7.5, 0.020, [3.2, 1.5, 0.35], 0.26, false);
        spawnSparks(m.x, m.y + 2.2, m.z, 16, [3.2, 1.4, 0.35], 20, true);
        audio.warnBeep();
      }
      return true;
    }
    const slashU = clamp(1 - m.bossActT / Math.max(0.05, m.bossActDur - (m.blinkDur || 0.22)), 0, 1);
    if (target && slashU < 0.50) m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
    m.aimYaw = m.bossActYaw; m.moveYaw = m.bossActYaw;
    if (slashU < 0.72) {
      m.vx *= Math.exp(-9 * dt); m.vz *= Math.exp(-9 * dt); m.vy = 0;
    } else {
      const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw);
      m.vx = fx * 42; m.vz = fz * 42; m.vy = 0;
      m.x = clamp(m.x + m.vx * dt, -ARENA_W * 0.44, ARENA_W * 0.44);
      m.z = clamp(m.z + m.vz * dt, -ARENA_H * 0.44, ARENA_H * 0.44);
      if (Math.random() < dt * 28) spawnAfterimage(m, [1.8, 1.35, 0.32], 0.32);
    }
    if (m.bossActT <= 0) {
      clearParryWindow(m);
      const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw);
      slashes.push({ shape: 'arc', x: m.x + fx * 2.2, y: m.y + 1.65, z: m.z + fz * 2.2, yaw: m.bossActYaw, sweepDir: (m.iaidoLeft % 2 === 0 ? 1 : -1), tilt: 0.12, radius: 9.6, span: 3.6, col: [2.85, 2.05, 0.42], width: 1.85, coreW: 0.58, life: 0.34, maxLife: 0.34 });
      audio.saberSlash(2);
      for (const f of foes) {
        if (Math.hypot(f.x - (m.x + fx * 3.0), f.z - (m.z + fz * 3.0)) < 9.2 + f.radius && Math.abs(f.y - m.y) < 4.5) {
          damageMech(f, 165, m, { kx: fx * 30, kz: fz * 30, staggerDmg: 75, isHeavy: true, weaponKind: 'melee', element: 'lightning', hitX: f.x, hitY: f.y + 1.2, hitZ: f.z });
        }
      }
      if (m.bossAct === 'bg_double_iaido' && m.iaidoLeft > 0 && target) {
        m.iaidoLeft--;
        startBlackGoldBlink(m, target, true, m.iaidoLeft);
      } else {
        m.bossAct = null; m.parryChain = 0; m.labForceAct = false;
      }
    }
    return true;
  } else if (m.bossAct === 'bg_sweep_beam') {
    m.vx *= Math.exp(-8 * dt); m.vz *= Math.exp(-8 * dt);
    m.wingOpen = 1.0;
    const sx0 = m.x, sy = m.y + 1.55, sz0 = m.z;
    if (target) {
      const hDist = Math.max(4, Math.hypot(target.x - sx0, target.z - sz0));
      const targetPitch = clamp(Math.atan2((target.y + 1.0) - sy, hDist), -0.65, 0.72);
      m.sweepPitch = (m.sweepPitch ?? targetPitch) + (targetPitch - (m.sweepPitch ?? targetPitch)) * Math.min(1, dt * 8.5);
    }
    const pitch = m.sweepPitch || 0;
    if (u < 0.32) {
      m.aimYaw = m.sweepYaw0; m.moveYaw = m.sweepYaw0;
    } else {
      const su = clamp((u - 0.32) / 0.68, 0, 1);
      const curYaw = m.sweepYaw0 + (m.sweepYaw1 - m.sweepYaw0) * su;
      m.bossActYaw = curYaw; m.aimYaw = curYaw; m.moveYaw = curYaw;
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const dx = Math.sin(curYaw) * cp, dy = sp, dz = Math.cos(curYaw) * cp;
      const sx = sx0 + dx * 1.4, sz = sz0 + dz * 1.4;
      const ray = castBossCoverRay3D(sx, sy, sz, dx, dy, dz, 72);
      if (ray.blocked && Math.random() < dt * 28) spawnSparks(ray.ex, ray.ey, ray.ez, 3, [3.2, 2.2, 0.55], 16, true);
      m.sweepHitCd = (m.sweepHitCd || 0) - dt;
      if (m.sweepHitCd <= 0) {
        for (const f of foes) {
          const rx = f.x - sx, ry = (f.y + 1.1) - sy, rz = f.z - sz;
          const proj = rx * dx + ry * dy + rz * dz;
          if (proj > 0 && proj < ray.len) {
            const cx = rx - dx * proj, cy = ry - dy * proj, cz = rz - dz * proj;
            if (Math.hypot(cx, cy, cz) < f.radius + 1.55) {
              m.sweepHitCd = 0.24;
              damageMech(f, 95, m, { kx: dx * 24, kz: dz * 24, staggerDmg: 48, isHeavy: true, weaponKind: 'cannon', element: 'lightning', hitX: f.x, hitY: f.y + 1.1, hitZ: f.z });
            }
          }
        }
      }
    }
    if (m.bossActT <= 0) { m.bossAct = null; m.labForceAct = false; }
    stepMechPhysicsAndTracks(m, dt, false, 0, 0);
    return true;
  }
  return false;
}

function stepAIMech(m, dt) {
  if (!m.alive) return;
  if (roomGraceT > 0 && m.team === 'enemy') {
    // P0-05: 2s clean opening observation grace in N1 Room 1 (cancelled immediately if player moves or attacks!)
    m.vx *= Math.exp(-8 * dt); m.vz *= Math.exp(-8 * dt);
    stepMechPhysicsAndTracks(m, dt, false, 0, 0);
    return;
  }
  if (m.isImmortalDummy) {
    m.vx *= Math.exp(-8 * dt); m.vz *= Math.exp(-8 * dt);
    stepMechPhysicsAndTracks(m, dt, false, 0, 0);
    return;
  }
  const waitingTrialStart = Boolean(blindTrialMeta && !trialFirstInputSeen);
  if (!shouldEnemyAIStep(labFreezeDummy || waitingTrialStart, m)) {
    m.vx *= Math.exp(-8 * dt); m.vz *= Math.exp(-8 * dt);
    stepMechPhysicsAndTracks(m, dt, false, 0, 0);
    return;
  }
  const foes = getEnemiesOf(m.team);
  let target = null, bestD = 1e9;
  for (const f of foes) {
    const d = Math.hypot(f.x - m.x, f.z - m.z);
    if (d < bestD) { bestD = d; target = f; }
  }

  // BOSS & ELITE SIGNATURE TELEGRAPHED SUPER ATTACKS (Active, Relentless, Anti-Stunlock!)
  if ((m.isBoss || m.bossAct === 'parry_cleave') && m.staggeredT <= 0) {
    if (m.bossAct) {
      if (stepBossAct(m, dt, target, foes)) return;
    } else if (target && m.isBoss) {
      m.bossSpecCd -= dt;
      if (m.bossSpecCd <= 0) {
        const distToP = Math.hypot(target.x - m.x, target.z - m.z);
        const targetAirborne = target.y > sampleGroundHeight(target.x, target.z, target.y) + 3.2;
        const fastMul = m.bossPhase >= 3 ? 0.48 : m.bossPhase >= 2 ? 0.68 : 1.0;
        m.bossSpecCd = ((tuning.bossSpecCd ?? 1.35) + Math.random() * 0.25) * fastMul;
        audio.warnBeep();
        const diffCfg = DIFFICULTY_PRESETS[lab.difficulty] || DIFFICULTY_PRESETS.N1;

        if (m.bossType === 'phoenix') {
          const r = Math.random();
          if (m.bossPhase >= 2 && r < 0.28) {
            m.bossAct = 'phoenix_corona_charge';
            m.bossActDur = 2.25; m.bossActT = 2.25;
            m.weakpointOpen = true;
            addPopup(m.x, m.y + 3.2, m.z, '🎯 滞空蓄力! 用[2]重炮/狙击打断坠机!', '#ffe658', true);
          } else if (m.bossPhase >= 3 && r < 0.50) {
            m.bossAct = 'phoenix_rain';
            m.bossActDur = 1.35; m.bossActT = 1.35; m.sweepHitCd = 0.08;
          } else if (targetAirborne || r < 0.72) {
            m.bossAct = 'phoenix_dive';
            m.bossActDur = 1.20; m.bossActT = 1.20;
            m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
            m.bossActTy = target.y + 0.6;
            m.diveLeft = 1;
            m.diveChase = false;
            m.wingTrailL = []; m.wingTrailR = [];
            m.sweepHitCd = 0;
          } else {
            m.bossAct = 'phoenix_fan';
            m.bossActDur = 0.58; m.bossActT = 0.58;
          }
        } else if (m.bossType === 'blackgold') {
          // 🖤 BLACKGOLD CANTILEVER WING: Blink Iaido ONLY triggers at LONG RANGE (>= 18m)!
          // At close range (< 18m), uses direct parryable heavy cleave or backstep + 3D sweep beam!
          const r = Math.random();
          const aim = Math.atan2(target.x - m.x, target.z - m.z);
          if (distToP >= 18 && r < (targetAirborne ? 0.68 : m.bossPhase >= 2 ? 0.62 : 0.56)) {
            m.parryChain = 0;
            startBlackGoldBlink(m, target, m.bossPhase >= 2, m.bossPhase >= 3 ? 2 : (m.bossPhase >= 2 ? 1 : 0));
          } else if (distToP < 18 && r < 0.55) {
            // Close-range direct Golden-Glint Parryable Cleave (no awkward point-blank teleport!)
            m.bossAct = 'parry_cleave';
            m.bossActDur = Math.max(0.48, (tuning.parryWindow ?? 0.56) + 0.04);
            m.bossActT = m.bossActDur;
            m.bossActYaw = aim;
            armParryWindow(m, tuning.parryWindow ?? 0.56, 0.28);
            spawnSparks(m.x, m.y + 2.4, m.z, 12, [3.2, 1.35, 0.32], 18, true);
          } else {
            // Backstep if too close, then 3D Pitch-Tracking Cover-Blockable Sweeping Laser!
            if (distToP < 14) {
              m.vx = -Math.sin(aim) * 32; m.vz = -Math.cos(aim) * 32;
              spawnAfterimage(m, [1.8, 1.35, 0.32], 0.32);
            }
            m.bossAct = 'bg_sweep_beam';
            m.bossActDur = 1.55; m.bossActT = 1.55;
            const dir = Math.random() < 0.5 ? 1 : -1;
            m.sweepYaw0 = aim - dir * 0.64;
            m.sweepYaw1 = aim + dir * 0.64;
            m.bossActYaw = m.sweepYaw0;
            m.sweepPitch = clamp(Math.atan2((target.y + 1.0) - (m.y + 1.55), Math.max(4, distToP)), -0.65, 0.72);
            m.sweepHitCd = 0;
            audio.megaBeam();
          }
        } else {
          // Legacy Crimson Sovereign pattern
          if (distToP < 18 && Math.random() < 0.48) {
            m.bossAct = 'parry_cleave';
            m.bossActDur = Math.max(0.45, (tuning.parryWindow ?? 0.56) + 0.04);
            m.bossActT = m.bossActDur;
            m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
            armParryWindow(m, tuning.parryWindow ?? 0.56, 0.28);
            spawnSparks(m.x, m.y + 3.2, m.z, 12, [3.2, 1.35, 0.32], 16, true);
          } else if (distToP > 22 || Math.random() < 0.46) {
            m.bossAct = 'sniper_charge';
            m.bossActDur = 1.15 * (m.bossPhase >= 2 ? 0.88 : 1.0) * (diffCfg.bossExtraMoves ? 0.92 : 1.0);
            m.bossActT = m.bossActDur;
            m.bossActYaw = Math.atan2(target.x - m.x, target.z - m.z);
          } else if (Math.random() < 0.65) {
            m.bossAct = 'leap_slam';
            m.bossActDur = 1.10 * (m.bossPhase >= 2 ? 0.90 : 1.0) * (diffCfg.bossExtraMoves ? 0.92 : 1.0);
            m.bossActT = m.bossActDur;
            m.bossActTx = target.x;
            m.bossActTz = target.z;
            if (diffCfg.bossExtraMoves || m.bossPhase >= 2) fireMissileSalvo(m, 4);
          } else {
            const sideAng = Math.atan2(target.x - m.x, target.z - m.z) + m.aiStrafe * 1.35;
            m.vx = Math.sin(sideAng) * 32; m.vz = Math.cos(sideAng) * 32;
            m.dashT = 0.32;
            fireMissileSalvo(m, 5);
          }
        }
        return;
      }
    }
  }

  let wantHover = false;
  let aiIx = 0, aiIz = 0;
  if (target && m.staggeredT <= 0) {
    const dx = target.x - m.x, dz = target.z - m.z, dist = Math.hypot(dx, dz) || 1;
    const aim = Math.atan2(dx, dz);
    m.aimYaw = wrapAngle(m.aimYaw + wrapAngle(aim - m.aimYaw) * Math.min(1, dt * 5.2));

    m.aiStateT -= dt;
    if (m.aiStateT <= 0) {
      m.aiStateT = m.role === 'hound' ? (1.1 + Math.random() * 0.9) : (1.6 + Math.random() * 1.4);
      m.aiStrafe = -m.aiStrafe;
      // Aggressive Hound Pounce / Samurai Parryable Rush / Tactical Flank Dash!
      if (m.role === 'hound' && dist < 14 && !m.bossAct) {
        m.bossAct = 'parry_cleave';
        m.bossActDur = 0.56; m.bossActT = 0.56;
        m.bossActYaw = aim; armParryWindow(m, 0.50, 0.28);
        spawnSparks(m.x, m.y + 1.4, m.z, 8, [3.2, 1.35, 0.30], 14, true);
        audio.warnBeep();
        return;
      }
      if (m.role === 'samurai' && dist < 16 && Math.random() < 0.6 && !m.bossAct) {
        m.bossAct = 'parry_cleave';
        m.bossActDur = 0.58; m.bossActT = 0.58;
        m.bossActYaw = aim; armParryWindow(m, 0.54, 0.28);
        spawnSparks(m.x, m.y + 2.0, m.z, 10, [3.2, 1.35, 0.32], 16, true);
        audio.warnBeep();
        return;
      }
      if (m.boost >= 22 && Math.random() < 0.65) {
        m.boost -= 16; m.dashT = 0.28;
        const retreat = (m.role !== 'hound' && m.role !== 'samurai') && dist < 14;
        m.boostDir = retreat ? -1 : 1;
        const dAng = retreat ? aim + Math.PI : (m.role === 'hound' ? aim + m.aiStrafe * 0.45 : aim + m.aiStrafe * (0.95 + Math.random() * 0.35));
        const dSpd = m.role === 'hound' ? 30 : 27;
        m.vx = Math.sin(dAng) * dSpd; m.vz = Math.cos(dAng) * dSpd;
        if (retreat) m.brakeT = 0.26;
      }
      if (!m.isBoss && m.role !== 'hound' && Math.random() < 0.26) {
        m.aiTargetMesa = m.aiTargetMesa ? null : MESAS[(Math.random() * MESAS.length) | 0];
      }
    }

    if (m.aiTargetMesa) {
      const mdx = m.aiTargetMesa.x - m.x, mdz = m.aiTargetMesa.z - m.z;
      const md = Math.hypot(mdx, mdz) || 1;
      if (md > m.aiTargetMesa.topR * 0.62) {
        aiIx = mdx / md; aiIz = mdz / md;
        m.vx += aiIx * 48 * dt;
        m.vz += aiIz * 48 * dt;
        if (md < m.aiTargetMesa.baseR + 5.0 && m.y < m.aiTargetMesa.height + 1.2 && m.boost > 12) {
          wantHover = true;
        }
      } else {
        aiIx = Math.cos(aim) * m.aiStrafe * 0.4; aiIz = -Math.sin(aim) * m.aiStrafe * 0.4;
        m.vx += aiIx * 22 * dt;
        m.vz += aiIz * 22 * dt;
      }
    } else {
      const prefer = 25;
      const radPush = dist > prefer + 8 ? 0.85 : dist < prefer - 7 ? -0.75 : 0;
      aiIx = Math.sin(aim) * radPush + Math.cos(aim) * m.aiStrafe * 0.72;
      aiIz = Math.cos(aim) * radPush - Math.sin(aim) * m.aiStrafe * 0.72;
      m.vx += aiIx * 46 * dt;
      m.vz += aiIz * 46 * dt;
    }

    // Disciplined Hardcore AI Cadence (Clean 2-3 round bursts with real tactical pauses!)
    m.aiBurstGap -= dt;
    if (m.aiBurstGap <= 0 && m.aiBurstLeft <= 0) {
      m.aiBurstLeft = 2 + ((Math.random() * 2) | 0);
      m.aiBurstGap = 2.8 + Math.random() * 1.8;
    }
    if (m.aiBurstLeft > 0 && m.fireCd <= 0 && dist < 64) {
      m.fireCd = 0.19; m.aiBurstLeft--;
      fireAutocannon(m, target);
    }
    if (m.missileCd <= 0 && dist > 18 && dist < 64) {
      m.missileCd = 9.5 + Math.random() * 5.0;
      fireMissileSalvo(m, 2);
    }
    if (m.heCd <= 0 && dist < 54 && Math.random() < 0.008) {
      m.heCd = 7.5 + Math.random() * 4.0;
      fireHeavyCannon(m, target);
    }
    if (m.droneCd <= 0 && drones.length < 2 && Math.random() < 0.004) {
      m.droneCd = 18.0 + Math.random() * 8.0;
      deployInterceptDrones(m, 1);
    }
    // Removed cheap zero-telegraph enemy instant EMP so all close-range damage is 100% fair & readable!
  }

  if (wantHover) m.boost = Math.max(0, m.boost - 16 * dt);
  else m.boost = Math.min(m.maxBoost, m.boost + 20 * dt);

  const damp = Math.exp(-(m.dashT > 0 ? 2.6 : 4.5) * dt);
  m.vx *= damp; m.vz *= damp;
  stepMechPhysicsAndTracks(m, dt, wantHover, aiIx, aiIz);
}

function stepSimulation(dt) {
  if (mission.state === 'active' || mission.state === 'transition') {
    if (!(blindTrialMeta && !trialFirstInputSeen)) mission.elapsed += dt;
  }
  if (mission.bannerT > 0) mission.bannerT = Math.max(0, mission.bannerT - dt);
  if (d1Active && d1Arena && player && player.alive) {
    stepGhostArena(d1Arena, {
      dt,
      player: {
        alive: player.alive,
        x: player.x, y: player.y, z: player.z,
        yaw: player.moveYaw, pitch: player.pitch || 0,
        interacting: true,
      },
    });
    if (d1Arena.doorOpen && !d1Arena._notifiedEnd) {
      d1Arena._notifiedEnd = true;
      audio.staggerBreak();
      const msgTxt = d1Arena.mode === 'sequential_solo'
        ? `✅ 单人顺序踩点开门！用时 ${d1Arena.doorOpenAt.toFixed(2)}s`
        : `✅ 与昨日的自己同步开门！用时 ${d1Arena.doorOpenAt.toFixed(2)}s`;
      setMissionBanner(msgTxt, '成功即停 · 可在顶部自选重玩或切换对照', '#6effb8', 5.0);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'd1_state', state: {
          mode: d1Arena.mode, doorOpen: true, doorOpenAt: d1Arena.doorOpenAt,
          timedOut: false, aWindow: d1Arena.previousTrack?.aWindow || null,
          syncFeedback: null, metrics: d1Arena.metrics,
        } }, '*');
      }
    } else if (d1Arena.timedOut && !d1Arena._notifiedEnd) {
      d1Arena._notifiedEnd = true;
      audio.warnBeep();
      const fb = d1Arena.syncFeedback;
      const fbTxt = !fb ? '20秒截止未同步开门'
        : fb.kind === 'early' ? `早到 ${fb.deltaSec}s · 幽灵尚未到 A 点`
        : fb.kind === 'late' ? `晚到 ${fb.deltaSec}s · 幽灵已离开 A 点`
        : fb.kind === 'ghost_too_short' ? `上一轮在 A 点仅停留 ${fb.deltaSec}s（不足 1.0s）`
        : '本轮未到达 B 点';
      setMissionBanner('⏱ D1 20秒未开门', `${fbTxt} · 可选「重录上一轮」或「改跑本轮」`, '#ff8c42', 5.0);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'd1_state', state: {
          mode: d1Arena.mode, doorOpen: false, doorOpenAt: null,
          timedOut: true, aWindow: d1Arena.previousTrack?.aWindow || null,
          syncFeedback: fb, metrics: d1Arena.metrics,
        } }, '*');
      }
    }
  }
  if (c1SkyRunwayOn) {
    stepSkyRunways(skyRunways, dt, fireZones);
    if (c1FirstDivePending && mission.state === 'active' && player && player.alive) {
      c1FirstDiveT -= dt;
      if (c1FirstDiveT <= 0) {
        c1FirstDivePending = false;
        const boss = mechs.find((m) => m.alive && m.isBoss && m.team === 'enemy');
        if (boss && !boss.bossAct) {
          triggerBossSkill(boss, player, 'phoenix_dive');
          boss.labForceAct = false;
        }
      }
    }
    if (c1ChallengeT > 0 && mission.state === 'active') {
      c1ChallengeT = Math.max(0, c1ChallengeT - dt);
      if (c1ChallengeT <= 0) {
        setMissionBanner('🛫 C1 30秒挑战结束', '你下一次想把凤凰引到哪里？可点击按钮重新开始或退出 C1', '#7ef4ff', 4.5);
      }
    }
  }
  // Fixed opening dodgeable threat for Blind Trial rounds: starts 0.85s countdown ONLY after first player input!
  if (trialOpeningPending && trialFirstInputSeen && mission.state === 'active' && player && player.alive) {
    trialOpeningT -= dt;
    if (trialOpeningT <= 0) {
      trialOpeningPending = false;
      const boss = mechs.find((m) => m.alive && m.isBoss && m.team === 'enemy');
      if (boss && boss.staggeredT > 0) {
        emitTrialEvent('opening_interrupted');
      } else if (boss && !boss.bossAct) {
        triggerBossSkill(boss, player, 'phoenix_fan');
        // Clear labForceAct immediately so Boss transitions naturally to autonomous AI after opening volley!
        boss.labForceAct = false;
      }
    }
  }

  for (const m of mechs) {
    if (!m.alive) continue;
    if (m.fireCd > 0) m.fireCd -= dt;
    if (m.heCd > 0) m.heCd -= dt;
    if (m.missileCd > 0) m.missileCd -= dt;
    if (m.droneCd > 0) m.droneCd -= dt;
    if (m.empCd > 0) m.empCd -= dt;
    if (m.dashT > 0) stepDashTimer(m, dt);
    if (m.dashCd > 0) m.dashCd -= dt;
    if (m.iframeT > 0) m.iframeT -= dt;
    if (m.meleeT > 0) {
      m.meleeT = Math.max(0, m.meleeT - dt);
      stepMeleeTimedEvents(m, dt);
    }
    if (m.meleeWindowT > 0) m.meleeWindowT -= dt;
    if (m.dashMeleeWindowT > 0) m.dashMeleeWindowT = Math.max(0, m.dashMeleeWindowT - dt);
    if (m.dryClickT > 0) m.dryClickT -= dt;
    if (m.swapT > 0) m.swapT = Math.max(0, m.swapT - dt);
    if (m.muzzleT > 0) m.muzzleT = Math.max(0, m.muzzleT - dt);
    if (m.recoilT > 0) m.recoilT = Math.max(0, m.recoilT - dt);
    if (m.fireAimT > 0) m.fireAimT = Math.max(0, m.fireAimT - dt);
    if (m.recoilKick > 0) m.recoilKick = Math.max(0, m.recoilKick - dt * 5.8);
    if (m.flashT > 0) m.flashT = Math.max(0, m.flashT - dt);
    // Smooth delayed white damage trail on Boss/mech HP bars!
    if (m.hpTrailDelay > 0) m.hpTrailDelay -= dt;
    else if (m.hpTrail > m.hp) m.hpTrail = Math.max(m.hp, m.hpTrail - m.maxHp * 0.42 * dt);
    if (m.staggeredT > 0) {
      m.staggeredT = Math.max(0, m.staggeredT - dt);
      // Staggered mechs slump forward & emit crackling golden short-circuit sparks!
      m.pitch += (0.44 - m.pitch) * Math.min(1, dt * 10);
      m.staggerSparkT -= dt;
      if (m.staggerSparkT <= 0) {
        m.staggerSparkT = 0.14;
        spawnSparks(m.x + (Math.random() - 0.5) * 1.1, m.y + 1.35 + (Math.random() - 0.5) * 0.6, m.z + (Math.random() - 0.5) * 1.1, 4, [3.1, 2.3, 0.45], 14, true);
      }
    } else if (m.stagger > 0) {
      m.stagger = Math.max(0, m.stagger - (m.isBoss ? 12 : 16) * dt);
    }
    if (m.chillT > 0) {
      m.chillT = Math.max(0, m.chillT - dt);
      m.vx *= Math.exp(-2.8 * dt); m.vz *= Math.exp(-2.8 * dt);
      m.chillFxT = (m.chillFxT || 0) - dt;
      if (m.chillFxT <= 0) {
        m.chillFxT = 0.16;
        sparks.push({
          x: m.x + (Math.random() - 0.5) * 1.6, y: m.y + 0.8 + Math.random() * 1.4, z: m.z + (Math.random() - 0.5) * 1.6,
          vx: (Math.random() - 0.5) * 1.2, vy: -0.9, vz: (Math.random() - 0.5) * 1.2,
          r: 0.52, g: 2.0, b: 2.6, size: 0.14, streak: false, life: 0.32, maxLife: 0.32,
        });
      }
    }
    if (m.burnT > 0) {
      m.burnT = Math.max(0, m.burnT - dt);
      m.burnTickT = (m.burnTickT || 0) - dt;
      if (m.burnTickT <= 0) {
        m.burnTickT = 0.48;
        const burnDmg = m.isBoss ? 22 : 16;
        damageMech(m, burnDmg, m.burnOwner, {
          isBurnDot: true, element: 'fire', staggerDmg: 0,
          hitX: m.x, hitY: m.y + 1.3, hitZ: m.z,
        });
        if (m.burnOwner === player && m.alive) {
          addPopup(m.x, m.y + (m.isBoss ? 4.2 : 2.5), m.z, `-${burnDmg}`, '#ff7b38', false);
        }
        sparks.push({
          x: m.x + (Math.random() - 0.5) * 1.4, y: m.y + 1.0 + Math.random() * 1.0, z: m.z + (Math.random() - 0.5) * 1.4,
          vx: (Math.random() - 0.5) * 1.6, vy: 2.4 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 1.6,
          r: 2.4, g: 0.82, b: 0.15, size: 0.16, streak: false, life: 0.30, maxLife: 0.30,
        });
      }
    }

    // Strict Finite Ammo Reload + Drone Energy Recharge (Missiles no longer regenerate infinitely!)
    if (m.isPlayer) {
      if (m.reloadT > 0) {
        m.reloadT -= dt;
        if (m.reloadT <= 0) {
          m.reloadT = 0;
          const need = m.maxAmmo - m.ammo;
          const take = Math.min(need, m.reserveAmmo);
          m.ammo += take;
          m.reserveAmmo -= take;
          audio.reloadClick(true);
        }
      }
      if (m.heReloadT > 0) {
        m.heReloadT -= dt;
        if (m.heReloadT <= 0) {
          m.heReloadT = 0;
          const need = m.maxHeAmmo - m.heAmmo;
          const take = Math.min(need, m.heReserve);
          m.heAmmo += take;
          m.heReserve -= take;
          audio.reloadClick(true);
        }
      }
      m.droneEnergy = Math.min(m.maxDroneEnergy, m.droneEnergy + 2.4 * dt);
    }

    if (m.isPlayer) {
      if (roomGraceT > 0) {
        if (input.up || input.down || input.left || input.right || input.attackQueued || input.attackHeld || input.dashQueued) {
          roomGraceT = 0;
        } else {
          roomGraceT = Math.max(0, roomGraceT - dt);
        }
      }
      stepPlayer(dt);
    } else stepAIMech(m, dt);

    if (m.handMat && m.loadout?.build?.element && m.loadout.build.element !== 'none') {
      elemVfx.emitWeaponAura(m.handMat, m.activeWpnId, m.loadout.build.element, dt);
    }
  }
  elemVfx.step(dt);

  // ─── 《夜袭奇境 v1》LABYRINTH ROOM PROGRESSION, EXTRACTION GATE, GREEDY OVERTIME & ORBITAL LASER! ──
  if (lab.evadeBadgeT > 0) lab.evadeBadgeT = Math.max(0, lab.evadeBadgeT - dt);
  if (lab.parryBadgeT > 0) lab.parryBadgeT = Math.max(0, lab.parryBadgeT - dt);
  for (const m of mechs) {
    if (m.bossAct !== m._prevBossAct) {
      if (m.bossAct) m.bossActSeq = (m.bossActSeq || 0) + 1;
      m._prevBossAct = m.bossAct;
    }
    if (m.stealthT > 0) m.stealthT = Math.max(0, m.stealthT - dt);
    if (m.sniperDemoAimT > 0) m.sniperDemoAimT = Math.max(0, m.sniperDemoAimT - dt);
    if (m.sniperRecoilT > 0) m.sniperRecoilT = Math.max(0, m.sniperRecoilT - dt);
    else if (m.sniperBoltT > 0) m.sniperBoltT = Math.max(0, m.sniperBoltT - dt);
    if (m.flinchT > 0) m.flinchT = Math.max(0, m.flinchT - dt);
    if (m.parryWinT > 0) {
      m.parryWinT = Math.max(0, m.parryWinT - dt);
      const parryBonus = lab.modules.defense >= 1 ? 0.06 : 0;
      const activeWin = (m.parryActiveWindow ?? 0.28) + parryBonus;
      const remT = m.bossAct ? m.bossActT : m.parryWinT;
      if (m.parryWinT > 0 && remT <= activeWin && !m.parryFlashCueDone && !m.parryBurned) {
        // Active golden clash window JUST OPENED -> crisp white-gold starburst cue!
        m.parryFlashCueDone = true;
        spawnSparks(m.x, m.y + (m.isBoss ? 3.2 : 2.5), m.z, 14, [3.6, 3.1, 1.05], 24, true);
      }
      if (m.parryWinT <= 0) clearParryWindow(m);
    }
    if (m.evadeBuffT > 0) m.evadeBuffT = Math.max(0, m.evadeBuffT - dt);
    if (m.shieldBreakBuffT > 0) m.shieldBreakBuffT = Math.max(0, m.shieldBreakBuffT - dt);
    if (m.meleeRecoverCd > 0) m.meleeRecoverCd = Math.max(0, m.meleeRecoverCd - dt);
    if (m.meleeHitsDecayT > 0) {
      m.meleeHitsDecayT -= dt;
      if (m.meleeHitsDecayT <= 0) m.meleeHitsTaken = 0;
    }
  }
  // Shield Generator Pylons regenerate enemy shields within 36m until destroyed!
  for (const py of pylons) {
    if (!py.alive || py.kind !== 'shield_gen') continue;
    for (const e of getEnemiesOf('player')) {
      if (e.maxShield > 0 && e.shield < e.maxShield && Math.hypot(e.x - py.x, e.z - py.z) < 36) {
        e.shield = Math.min(e.maxShield, e.shield + 42 * dt);
      }
    }
  }

  const curRoom = LABYRINTH_ROOMS[lab.roomId];
  const foesAlive = getEnemiesOf('player').length;

  if (mission.state === 'active' && curRoom && !curRoom.isBossRoom) {
    // 1. Clearing the initial wave opens the Emerald-Green Extraction Portal!
    if (!lab.exitOpen && foesAlive === 0) {
      lab.exitOpen = true;
      audio.staggerBreak();
      setMissionBanner('撤退光门已开启！', '冲进绿色光门安全撤离 · 或留下贪刷增援赚额外 SP（超时触发即死轨道炮！）', '#52ffa8', 4.0);
    }
    if (lab.exitOpen) {
      // 2. Check Player Extraction Hold (0.8s inside Emerald Portal -> opens Field Upgrade Hangar!)
      if (player && player.alive && Math.hypot(player.x - lab.exitX, player.z - lab.exitZ) < 4.6) {
        lab.exitHoldT += dt;
        if (lab.exitHoldT >= lab.exitNeed) {
          openFieldHangar();
          return;
        }
      } else {
        lab.exitHoldT = Math.max(0, lab.exitHoldT - dt * 1.8);
      }

      // 3. Greedy Overtime Reinforcements every 10s!
      lab.reinforceT -= dt;
      if (lab.reinforceT <= 0 && foesAlive < 5) {
        lab.reinforceT = 10.0;
        spawnGreedyReinforcement();
      }

      // 4. Safe Countdown -> Accelerating Instant-Kill Orbital Satellite Laser!
      if (lab.safeTimer > 0) {
        lab.safeTimer = Math.max(0, lab.safeTimer - dt);
        if (lab.safeTimer <= 0) {
          lab.orbital.active = true;
          lab.orbital.phase = 'track';
          lab.orbital.t = 0.90;
          lab.orbital.tx = player ? player.x : 0;
          lab.orbital.tz = player ? player.z : 0;
          audio.warnBeep();
          setMissionBanner('⚠ 轨道卫星激光炮锁定！', '限时已过！立刻 [Space] 闪避红圈冲向绿色撤退门！（可借死光柱蒸发敌机）', '#ff4842', 3.4);
        }
      } else if (lab.orbital.active) {
        const orb = lab.orbital;
        if (orb.beamLife > 0) orb.beamLife = Math.max(0, orb.beamLife - dt);
        orb.t -= dt;
        if (orb.phase === 'cooldown') {
          if (orb.t <= 0 && player && player.alive) {
            orb.phase = 'track';
            orb.t = 0.90;
            orb.tx = player.x; orb.tz = player.z;
            audio.warnBeep();
          }
        } else if (orb.phase === 'track') {
          if (player && player.alive) {
            orb.tx += (player.x - orb.tx) * Math.min(1, dt * 8.5);
            orb.tz += (player.z - orb.tz) * Math.min(1, dt * 8.5);
          }
          if (orb.t <= 0) {
            orb.phase = 'lock';
            orb.t = 0.36;
            audio.warnBeep();
          }
        } else if (orb.phase === 'lock') {
          if (orb.t <= 0) {
            // FIRE COLOSSAL VERTICAL SKY-TO-GROUND ORBITAL SATELLITE LASER!
            orb.phase = 'cooldown';
            const idx = Math.min(orb.intervals.length - 1, orb.strikeCount);
            orb.t = orb.intervals[idx];
            orb.strikeCount++;
            orb.beamLife = orb.beamMax;
            const gY = sampleGroundHeight(orb.tx, orb.tz, 10);
            audio.megaBeam();
            audio.explosion(true);
            addShake(1.85);
            screenFlash = Math.max(screenFlash, 0.16);
            if (gY < 0.5) engine.stampScorchBlast(orb.tx, orb.tz, 5.2, 0.95);
            spawnSparks(orb.tx, gY + 1.0, orb.tz, 26, [3.2, 0.55, 0.25], 32, true);
            // Instant-Kill Player if inside 4.4m without iframeT — AND Vaporize ANY Enemy inside 5.4m ("借刀杀敌!")!
            for (const m of mechs) {
              if (!m.alive) continue;
              const d = Math.hypot(m.x - orb.tx, m.z - orb.tz);
              if (m.isPlayer) {
                if (d < 4.4 && m.iframeT <= 0) {
                  damageMech(m, 99999, null, { isHeavy: true, element: 'fire', hitX: m.x, hitY: m.y + 1.4, hitZ: m.z });
                }
              } else if (m.team === 'enemy' && d < 5.4 + m.radius) {
                damageMech(m, 9999, player, { isHeavy: true, element: 'fire', hitX: m.x, hitY: m.y + 1.4, hitZ: m.z });
              }
            }
          }
        }
      }
    }
  }

  // Step Projectiles (3D Ballistic Bullets, Heavy Cannon Shells & Homing Star-Feather Fireballs!)
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (p.homingTarget && p.homingTarget.alive && (p.homingT || 0) > 0) {
      p.homingT -= dt;
      const spd = Math.hypot(p.vx, p.vy, p.vz) || 1;
      const tx = p.homingTarget.x - p.x, ty = (p.homingTarget.y + 1.1) - p.y, tz = p.homingTarget.z - p.z;
      const td = Math.hypot(tx, ty, tz) || 1;
      const turn = Math.min(1, (p.homingRate || 3.0) * dt);
      const nx = (p.vx / spd) * (1 - turn) + (tx / td) * turn;
      const ny = (p.vy / spd) * (1 - turn) + (ty / td) * turn;
      const nz = (p.vz / spd) * (1 - turn) + (tz / td) * turn;
      const nl = Math.hypot(nx, ny, nz) || 1;
      p.vx = (nx / nl) * spd; p.vy = (ny / nl) * spd; p.vz = (nz / nl) * spd;
    }
    const p0 = { x: p.x, y: p.y, z: p.z };
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
    if (!p.trail) p.trail = [];
    p.trail.push({ x: p.x, y: p.y, z: p.z, w: p.kind === 'phoenix_feather' ? 0.34 : p.kind === 'he' ? 0.23 : 0.085 });
    const maxPts = p.kind === 'phoenix_feather' ? 18 : p.kind === 'he' ? 24 : 6;
    if (p.trail.length > maxPts) p.trail.shift();
    if (p.kind === 'phoenix_feather') {
      if (Math.random() < dt * 22) spawnSparks(p.x, p.y, p.z, 1, [3.5, 1.45, 0.28], 7, true);
    } else if (p.kind === 'he') {
      p.smokeT -= dt;
      if (p.smokeT <= 0) {
        p.smokeT = 0.055; // Subtle trailing wisp behind the smooth continuous ribbon (no dotted balls!)
        pushSmoke(p.x, p.y, p.z, 0, 0.4, 0, 0.52, 1.05, 0.78, 0.80, 0.84, 0.24, 0.48);
      }
    }
    if (p.life <= 0) { projectiles.splice(i, 1); continue; }

    let hit = false;
    const hitT = projectileHitsTerrain(p.x, p.y, p.z);
    if (hitT.hit) {
      if (p.kind === 'he' || p.kind === 'phoenix_feather') {
        if (p.kind === 'phoenix_feather') {
          pushFireball(p.x, hitT.y + 0.5, p.z, 0, 2.2, 0, 2.2, 3.0, 1.0, 0.55, 0.20, 0.42);
          spawnSparks(p.x, hitT.y + 0.4, p.z, 10, [3.5, 1.35, 0.22], 18, true);
        } else {
          spawnHardcoreExplosion(p.x, hitT.y + 0.3, p.z, false);
          spawnArmorDebris(p.x, hitT.y + 0.4, p.z, 8, [0.16, 0.17, 0.20], -p.vx * 0.05, -p.vz * 0.05, 19);
        }
        const spMeta = resolveSplashDamageMeta(p);
        for (const e of getEnemiesOf(p.team)) {
          if (Math.hypot(e.x - p.x, e.z - p.z) < (p.splashR || 2.5) && Math.abs((e.y + 1.0) - p.y) < 4.8) {
            damageMech(e, spMeta.dmg, p.owner, {
              staggerDmg: spMeta.staggerDmg, weaponKind: spMeta.weaponKind, isHeavy: spMeta.isHeavy,
              element: spMeta.element, hitX: e.x, hitY: e.y + 1.0, hitZ: e.z,
            });
          }
        }
      } else {
        spawnSparks(p.x, hitT.y + 0.2, p.z, 4, p.col, 14);
        // Basalt rock/sand splinters kicked up by heavy 120mm autocannon impacts!
        spawnArmorDebris(p.x, hitT.y + 0.25, p.z, 2, [0.18, 0.19, 0.22], 0, 0, 11);
        pushSmoke(p.x, hitT.y + 0.2, p.z, 0, 1.8, 0, 1.15, 1.85, 0.62, 0.54, 0.46, 0.46, 0.58);
      }
      hit = true;
    }

    // Check projectile hit against interactive Energy Barrels & Shield Pylons!
    if (!hit) {
      for (const br of barrels) {
        if (br.alive && Math.hypot(br.x - p.x, br.z - p.z) < 1.35 && Math.abs(p.y - (br.y + 1.1)) < 2.0) {
          detonateBarrel(br, p.owner);
          hit = true;
          break;
        }
      }
    }
    if (!hit) {
      for (const py of pylons) {
        if (py.alive && Math.hypot(py.x - p.x, py.z - p.z) < 1.55 && Math.abs(p.y - (py.y + 2.0)) < 3.6) {
          damagePylon(py, p.dmg * (p.kind === 'he' ? 1.5 : 1.0), p.owner);
          hit = true;
          break;
        }
      }
    }
    if (!hit) {
      // Allow player/enemy bullets & heavy shells to physically shoot down enemy floating drones mid-air!
      for (let j = drones.length - 1; j >= 0; j--) {
        const dr = drones[j];
        if (dr.team !== p.team && Math.hypot(dr.x - p.x, dr.z - p.z) <= 1.75 && Math.abs(dr.y - p.y) < 2.2) {
          dr.hp -= p.dmg;
          spawnSparks(p.x, p.y, p.z, 8, [2.8, 1.8, 0.55], 16, true);
          if (dr.hp <= 0) destroyDrone(j, p.team);
          hit = true; break;
        }
      }
    }
    if (!hit) {
      for (const t of getEnemiesOf(p.team)) {
        if (segmentHitsTarget(p0, p, t, 0.75, 2.6)) {
          if (p.kind === 'he') {
            spawnHardcoreExplosion(p.x, p.y, p.z, false);
            for (const e2 of getEnemiesOf(p.team)) {
              if (Math.hypot(e2.x - p.x, e2.z - p.z) < p.splashR && Math.abs((e2.y + 1.0) - p.y) < 4.8) {
                const sp = Math.hypot(p.vx, p.vz) || 1;
                damageMech(e2, e2 === t ? p.dmg : Math.round(p.dmg * 0.6), p.owner, {
                  kx: (p.vx / sp) * (e2 === t ? 16 : 9), kz: (p.vz / sp) * (e2 === t ? 16 : 9),
                  staggerDmg: e2 === t ? p.stagger : p.stagger * 0.65,
                  isHeavy: e2 === t, weaponKind: 'cannon', element: p.element, hitX: p.x, hitY: p.y, hitZ: p.z,
                });
              }
            }
          } else if (p.kind === 'sniper') {
            if (p.pierced && p.pierced.has(t.id)) continue;
            if (p.pierced) p.pierced.add(t.id);
            const sp = Math.hypot(p.vx, p.vz) || 1;
            damageMech(t, p.dmg, p.owner, {
              kx: (p.vx / sp) * 14, kz: (p.vz / sp) * 14,
              staggerDmg: p.stagger, isHeavy: true, weaponKind: 'cannon', element: p.element,
              hitX: p.x, hitY: p.y, hitZ: p.z,
            });
            spawnShockwave(p.x, p.y, p.z, p.isCharged ? 4.2 : 3.0, 0.016, [0.35, 2.7, 2.6], 0.24, false);
            spawnSparks(p.x, p.y, p.z, 14, [0.45, 2.8, 2.7], 22);
            if (t.isBoss) {
              hitstop = Math.max(hitstop, p.isCharged ? 0.055 : 0.035);
              hitstopJitter = Math.max(hitstopJitter, p.isCharged ? 0.22 : 0.14);
              hit = true; break;
            }
            continue;
          } else {
            const sp = Math.hypot(p.vx, p.vz) || 1;
            damageMech(t, p.dmg, p.owner, { kx: (p.vx / sp) * 4, kz: (p.vz / sp) * 4, staggerDmg: p.stagger, weaponKind: 'rifle', element: p.element, hitX: p.x, hitY: p.y, hitZ: p.z });
          }
          hit = true; break;
        }
      }
    }
    if (hit) projectiles.splice(i, 1);
  }

  // Step Micro-Missiles — Dense White Bead-Trail Volumetric Smoke! (Video 00:00-00:18!)
  for (let i = missiles.length - 1; i >= 0; i--) {
    const ms = missiles[i];
    ms.age += dt; ms.life -= dt;
    if (ms.target && ms.target.alive && ms.age > 0.14) {
      const dx = ms.target.x - ms.x, dy = (ms.target.y + 1.1) - ms.y, dz = ms.target.z - ms.z;
      const desYaw = Math.atan2(dx, dz), curYaw = Math.atan2(ms.vx, ms.vz);
      const nextYaw = curYaw + clamp(wrapAngle(desYaw - curYaw), -ms.turnRate * dt, ms.turnRate * dt);
      const sp = Math.min(ms.maxSpd, Math.hypot(ms.vx, ms.vz) + 52 * dt);
      ms.vx = Math.sin(nextYaw) * sp;
      ms.vz = Math.cos(nextYaw) * sp;
      ms.vy += clamp(dy * 5.5 - ms.vy * 3.0, -36, 36) * dt;
    } else {
      ms.vy -= 10 * dt;
    }
    ms.x += ms.vx * dt; ms.y += ms.vy * dt; ms.z += ms.vz * dt;

    // Continuous world-space smoke core trail + tightly overlapped billowing FBM exhaust clouds (ZERO dotted ball gaps!)
    if (!ms.trail) ms.trail = [];
    ms.trail.push({ x: ms.x, y: ms.y, z: ms.z, w: 0.34 });
    if (ms.trail.length > 14) ms.trail.shift();

    ms.puffT -= dt;
    if (ms.puffT <= 0) {
      ms.puffT = 0.013;
      pushSmoke(
        ms.x + (Math.random() - 0.5) * 0.12, ms.y + (Math.random() - 0.5) * 0.12, ms.z + (Math.random() - 0.5) * 0.12,
        0.4 + (Math.random() - 0.5) * 0.6, 0.32 + Math.random() * 0.35, -0.3 + (Math.random() - 0.5) * 0.6,
        0.58, 1.48, ms.col[0], ms.col[1], ms.col[2], 0.44, 0.96 + Math.random() * 0.25
      );
    }

    let boom = ms.life <= 0 || projectileHitsTerrain(ms.x, ms.y, ms.z).hit;
    if (!boom) {
      for (const t of getEnemiesOf(ms.team)) {
        if (Math.hypot(t.x - ms.x, t.z - ms.z) < t.radius + 1.15 && Math.abs(t.y + 1.0 - ms.y) < 3.0) { boom = true; break; }
      }
    }
    if (boom) {
      spawnHardcoreExplosion(ms.x, Math.max(0.35, ms.y), ms.z, false);
      for (const t of getEnemiesOf(ms.team)) {
        if (Math.hypot(t.x - ms.x, t.z - ms.z) < ms.splashR) {
          damageMech(t, ms.dmg, ms.owner, { staggerDmg: ms.stagger, weaponKind: 'missile', hitX: ms.x, hitY: ms.y, hitZ: ms.z });
        }
      }
      missiles.splice(i, 1);
    }
  }

  // Step Autonomous Orbiting Drones (Beam Intercept OR Multi-Missile Lock-On Pod — Fair 0.45s Red Laser Telegraph for Enemy Drones!)
  for (let i = drones.length - 1; i >= 0; i--) {
    const dr = drones[i];
    dr.life -= dt; dr.fireCd -= dt;
    if (dr.life <= 0 || !dr.owner || !dr.owner.alive) { drones.splice(i, 1); continue; }
    const foes = getEnemiesOf(dr.team);
    const anchor = foes.length ? foes[i % foes.length] : dr.owner;
    dr.orbitAng += dt * (dr.team === 'enemy' ? 1.8 : 2.5);
    const tx = anchor.x + Math.cos(dr.orbitAng) * dr.orbitRad;
    const ty = anchor.y + 3.2 + Math.sin(time * 4 + i) * 0.7;
    const tz = anchor.z + Math.sin(dr.orbitAng) * dr.orbitRad;
    dr.vx += (tx - dr.x) * 12 * dt; dr.vy += (ty - dr.y) * 9 * dt; dr.vz += (tz - dr.z) * 12 * dt;
    const dd = Math.exp(-3.8 * dt);
    dr.vx *= dd; dr.vy *= dd; dr.vz *= dd;
    dr.x += dr.vx * dt; dr.y += dr.vy * dt; dr.z += dr.vz * dt;

    // Enemy drone 0.45s red aiming laser telegraph before firing!
    if (dr.aimT > 0) {
      dr.aimT -= dt;
      if (dr.aimT <= 0) {
        if (dr.mode === 'missile_pod') {
          const yaw = Math.atan2(dr.aimTx - dr.x, dr.aimTz - dr.z);
          fireMissileSalvo(dr.owner, 2, { x: dr.x, y: dr.y, z: dr.z, yaw });
          dr.fireCd = 2.6;
        } else {
          const dx = dr.aimTx - dr.x, dy = dr.aimTy - dr.y, dz = dr.aimTz - dr.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          // Readable 52 m/s bolt locked to telegraph endpoint -> cleanly dodgeable by stepping or dashing!
          projectiles.push({
            kind: 'tracer', team: dr.team, owner: dr.owner,
            x: dr.x, y: dr.y, z: dr.z, vx: (dx / d) * 52, vy: (dy / d) * 52, vz: (dz / d) * 52,
            len: 2.5, width: 0.11, dmg: 14, stagger: 4,
            col: [2.2, 0.42, 0.28], life: 1.35,
          });
          dr.fireCd = 1.45;
        }
      }
      continue;
    }

    if (dr.fireCd <= 0) {
      // Intercept mode first priority: shoot down nearby enemy missiles mid-air!
      let intercepted = false;
      if (dr.mode === 'intercept') {
        for (let j = missiles.length - 1; j >= 0; j--) {
          const ms = missiles[j];
          if (ms.team !== dr.team && Math.hypot(ms.x - dr.x, ms.z - dr.z) < 16) {
            spawnSparks(ms.x, ms.y, ms.z, 10, [0.45, 2.4, 2.8], 18);
            pushSmoke(ms.x, ms.y, ms.z, 0, 1.2, 0, 1.8, 2.2, 0.9, 0.92, 0.96, 0.65, 0.65);
            missiles.splice(j, 1);
            dr.fireCd = 0.52; intercepted = true; break;
          }
        }
      }
      if (!intercepted && foes.length) {
        const tgt = foes[i % foes.length];
        if (dr.team === 'enemy') {
          // Lock telegraph target position for 0.45s red warning sight before firing!
          dr.aimT = dr.aimDur;
          dr.aimTarget = tgt;
          dr.aimTx = tgt.x; dr.aimTy = tgt.y + 1.05; dr.aimTz = tgt.z;
        } else if (dr.mode === 'missile_pod') {
          // Player Missile-Pod Drone: fires 3 lock-on white-smoke missiles automatically!
          const yaw = Math.atan2(tgt.x - dr.x, tgt.z - dr.z);
          fireMissileSalvo(dr.owner, 3, { x: dr.x, y: dr.y, z: dr.z, yaw });
          dr.fireCd = 1.85;
        } else {
          // Player Beam Intercept Drone: rapid high-speed support beam
          const dx = tgt.x - dr.x, dy = (tgt.y + 1.0) - dr.y, dz = tgt.z - dr.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          projectiles.push({
            kind: 'tracer', team: dr.team, owner: dr.owner,
            x: dr.x, y: dr.y, z: dr.z, vx: (dx / d) * 92, vy: (dy / d) * 92, vz: (dz / d) * 92,
            len: 2.2, width: 0.08, dmg: 16, stagger: 5,
            col: [0.42, 1.45, 1.85], life: 0.85,
          });
          dr.fireCd = 0.55;
        }
      }
    }
  }

  // Step Persistent Smoldering Destroyed Wreckages (Rising Black Soot Columns + Flickering Embers!)
  for (let i = wreckages.length - 1; i >= 0; i--) {
    const wk = wreckages[i];
    wk.life -= dt;
    if (wk.life <= 0) { wreckages.splice(i, 1); continue; }
    wk.smokeT -= dt;
    if (wk.smokeT <= 0) {
      wk.smokeT = 0.11;
      pushSmoke(
        wk.x + (Math.random() - 0.5) * 1.1, wk.y + 0.85, wk.z + (Math.random() - 0.5) * 1.1,
        1.1 + (Math.random() - 0.5) * 1.2, 3.6 + Math.random() * 2.2, -0.8 + (Math.random() - 0.5) * 1.2,
        1.85 + Math.random() * 0.9, 2.1,
        0.24, 0.22, 0.22, 0.62, 2.4 + Math.random() * 0.9
      );
    }
    wk.emberT -= dt;
    if (wk.emberT <= 0) {
      wk.emberT = 0.18;
      spawnSparks(wk.x, wk.y + 0.7, wk.z, 1, [2.8, 1.1, 0.22], 7);
    }
  }

  // Step Star Phoenix Burning Ground Fire Zones (forces [Shift] hover or Basalt Mesa high-ground!)
  for (let i = fireZones.length - 1; i >= 0; i--) {
    const fz = fireZones[i];
    fz.life -= dt;
    if (fz.life <= 0) { fireZones.splice(i, 1); continue; }
    fz.fxT -= dt;
    if (fz.fxT <= 0) {
      fz.fxT = 0.22;
      const a = time * 4.5 + fz.x + Math.random() * 1.5;
      const rr = fz.r * (0.18 + Math.random() * 0.42);
      const px = fz.x + Math.cos(a) * rr, pz = fz.z + Math.sin(a) * rr;
      // Rising AAA Blackbody Volumetric Fireballs climbing up the 5.5m flame vortex column!
      pushFireball(px, fz.y + 0.45, pz, -Math.sin(a) * 2.4, 5.2 + Math.random() * 2.6, Math.cos(a) * 2.4, 1.55, 1.4, 1.0, 0.56, 0.22, 0.62);
      spawnSparks(px, fz.y + 0.6 + Math.random() * 2.4, pz, 2, [3.5, 1.45, 0.25], 12, true);
    }
    fz.tickT -= dt;
    if (fz.tickT <= 0) {
      fz.tickT = 0.40;
      const pH = fz.pillarH || 5.5;
      const burnTargets = getEnemiesOf(fz.owner ? fz.owner.team : 'enemy');
      for (const f of burnTargets) {
        if (!f.alive) continue;
        if (Math.hypot(f.x - fz.x, f.z - fz.z) < fz.r + f.radius * 0.6 && (f.y - fz.y) < pH) {
          damageMech(f, 28, fz.owner, { staggerDmg: 10, weaponKind: 'rifle', element: 'fire', isBurnDot: true, hitX: f.x, hitY: f.y + 0.8, hitZ: f.z });
        }
      }
    }
  }

  // Step FX pools
  for (let i = smokes.length - 1; i >= 0; i--) {
    const p = smokes[i]; p.life -= dt;
    if (p.life <= 0) { smokes.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vx *= Math.exp(-1.5 * dt); p.vz *= Math.exp(-1.5 * dt);
    p.size += p.grow * dt;
  }
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const f = fireballs[i]; f.life -= dt;
    if (f.life <= 0) { fireballs.splice(i, 1); continue; }
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    f.vx *= Math.exp(-2.8 * dt); f.vz *= Math.exp(-2.8 * dt);
    f.size += f.grow * dt;
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i]; sp.life -= dt;
    if (sp.life <= 0) { sparks.splice(i, 1); continue; }
    sp.vy -= 26 * dt;
    sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt;
    if (sp.y < 0.15) { sp.y = 0.15; sp.vy *= -0.45; sp.vx *= 0.65; sp.vz *= 0.65; }
  }
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i]; d.life -= dt;
    if (d.life <= 0) { debris.splice(i, 1); continue; }
    d.vy -= 29 * dt;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    d.rx += d.vrx * dt; d.ry += d.vry * dt; d.rz += d.vrz * dt;
    const gY = sampleGroundHeight(d.x, d.z, d.y) + 0.12;
    if (d.y < gY) {
      d.y = gY;
      if (Math.abs(d.vy) > 4.2) {
        d.vy = -d.vy * 0.36;
        d.vx *= 0.62; d.vz *= 0.62;
        d.vrx *= 0.65; d.vry *= 0.65; d.vrz *= 0.65;
      } else {
        d.vy = 0; d.vx *= 0.80; d.vz *= 0.80;
        d.vrx *= 0.72; d.vry *= 0.72; d.vrz *= 0.72;
      }
    }
  }
  for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].life -= dt; if (slashes[i].life <= 0) slashes.splice(i, 1); }
  for (let i = hitCrosses.length - 1; i >= 0; i--) { hitCrosses[i].life -= dt; if (hitCrosses[i].life <= 0) hitCrosses.splice(i, 1); }
  for (const m of mechs) {
    if (!m.bladeTrail || !m.bladeTrail.length) continue;
    for (let i = m.bladeTrail.length - 1; i >= 0; i--) {
      m.bladeTrail[i].life -= dt;
      if (m.bladeTrail[i].life <= 0) m.bladeTrail.splice(i, 1);
    }
  }
  for (let i = arcBolts.length - 1; i >= 0; i--) { arcBolts[i].life -= dt; if (arcBolts[i].life <= 0) arcBolts.splice(i, 1); }
  for (let i = afterimages.length - 1; i >= 0; i--) { afterimages[i].life -= dt; if (afterimages[i].life <= 0) afterimages.splice(i, 1); }
  // Step Flying 3D Elemental Sword-Qi Waves (5th-hit Ground Fissure Wave & Iaido Flying Crescent Wave!)
  for (let i = swordWaves.length - 1; i >= 0; i--) {
    const sw = swordWaves[i];
    sw.life -= dt;
    if (sw.life <= 0) { swordWaves.splice(i, 1); continue; }
    sw.x += sw.vx * dt; sw.z += sw.vz * dt;
    const gY = sampleGroundHeight(sw.x, sw.z, sw.y + 1.5);
    if (sw.kind === 'fissure') {
      sw.y += (gY + 1.1 - sw.y) * Math.min(1, dt * 14);
      sw.decalT -= dt;
      if (sw.decalT <= 0) {
        sw.decalT = 0.045;
        if (gY < 0.5) engine.stampScorchBlast(sw.x, sw.z, 1.55, sw.element === 'fire' ? 0.65 : 0.45);
        spawnSparks(sw.x, gY + 0.45, sw.z, 2, sw.col, 11, true);
        if (sw.element === 'ice') {
          pushSmoke(sw.x, gY + 0.45, sw.z, (Math.random() - 0.5) * 1.8, 0.8, (Math.random() - 0.5) * 1.8, 0.95, 0.9, 0.45, 0.88, 1.0, 0.24, 0.45);
        } else if (sw.element === 'lightning') {
          spawnLightningArc(sw.x, gY + 0.35, sw.z, sw.x + (Math.random() - 0.5) * 2.2, gY + 2.4, sw.z + (Math.random() - 0.5) * 2.2, 5, 0.38, 0.12);
        } else {
          pushSmoke(sw.x, gY + 0.45, sw.z, (Math.random() - 0.5) * 2.4, 1.8, (Math.random() - 0.5) * 2.4, 1.05, 1.4, 0.42, 0.36, 0.30, 0.30, 0.45);
        }
      }
    } else {
      // Iaido crescent wave skims cleanly over low terrain & emits signature elemental aura!
      sw.y = Math.max(gY + 1.15, sw.y);
      sw.decalT -= dt;
      if (sw.decalT <= 0) {
        sw.decalT = 0.055;
        const rx = Math.cos(sw.yaw), rz = -Math.sin(sw.yaw);
        const side = (Math.random() - 0.5) * sw.width * 0.80;
        if (sw.element === 'lightning') {
          const half = sw.width * 0.38;
          spawnLightningArc(sw.x - rx * half, sw.y, sw.z - rz * half, sw.x + rx * half, sw.y, sw.z + rz * half, 6, 0.45, 0.12);
        } else if (sw.element === 'ice') {
          pushSmoke(sw.x + rx * side, sw.y, sw.z + rz * side, 0, -0.3, 0, 0.85, 0.8, 0.45, 0.88, 1.0, 0.22, 0.42);
          spawnSparks(sw.x + rx * side, sw.y, sw.z + rz * side, 1, [0.55, 2.05, 2.65], 8, false);
        } else {
          spawnSparks(sw.x + rx * side, sw.y, sw.z + rz * side, 1, sw.col, 9, true);
        }
      }
    }
    const hitRad = sw.kind === 'crescent' ? sw.width * 0.52 : sw.width * 0.65;
    for (const e of getEnemiesOf(sw.team)) {
      if (sw.hitIds.has(e.id)) continue;
      if (Math.hypot(e.x - sw.x, e.z - sw.z) <= hitRad + e.radius && Math.abs(e.y + 1.0 - sw.y) < 5.5) {
        sw.hitIds.add(e.id);
        const fx = Math.sin(sw.yaw), fz = Math.cos(sw.yaw);
        damageMech(e, sw.dmg * (sw.owner?.stats?.meleeDmgMul || 1.0), sw.owner, {
          kx: fx * sw.knock, kz: fz * sw.knock,
          staggerDmg: sw.stagger * (sw.owner?.stats?.staggerMul || 1.0),
          isMelee: true, isHeavy: true, element: sw.element,
          hitX: e.x, hitY: e.y + 1.25, hitZ: e.z,
        });
      }
    }
    // Sword-qi crescent waves also cleave enemy drones & incoming enemy missiles cleanly out of the sky!
    for (let j = drones.length - 1; j >= 0; j--) {
      const dr = drones[j];
      if (dr.team !== sw.team && Math.hypot(dr.x - sw.x, dr.z - sw.z) <= hitRad + 1.5) {
        destroyDrone(j, sw.team);
      }
    }
    if (sw.kind === 'crescent') {
      for (let j = missiles.length - 1; j >= 0; j--) {
        const ms = missiles[j];
        if (ms.team !== sw.team && Math.hypot(ms.x - sw.x, ms.z - sw.z) <= hitRad + 1.2) {
          spawnSparks(ms.x, ms.y, ms.z, 6, sw.col, 16, true);
          missiles.splice(j, 1);
        }
      }
      if (sw.cleaveProjectiles) {
        for (let j = projectiles.length - 1; j >= 0; j--) {
          const pr = projectiles[j];
          if (pr.team !== sw.team && Math.hypot(pr.x - sw.x, pr.z - sw.z) <= hitRad + 1.5) {
            spawnSparks(pr.x, pr.y, pr.z, 5, sw.col, 15, true);
            projectiles.splice(j, 1);
          }
        }
      }
    }
  }
  // Step Phantom Echo Delayed Slashes (phantom_echo chip)
  for (let i = echoStrikes.length - 1; i >= 0; i--) {
    const ec = echoStrikes[i];
    ec.t -= dt;
    if (ec.t <= 0) {
      echoStrikes.splice(i, 1);
      slashes.push({
        shape: 'arc', x: ec.x, y: ec.y + 1.2, z: ec.z,
        yaw: ec.yaw, sweepDir: 1, tilt: -0.25,
        radius: 5.2, span: 2.8, col: [0.55, 2.35, 3.0], width: 1.05, coreW: 0.34, life: 0.24, maxLife: 0.24,
      });
      for (const e of getEnemiesOf('player')) {
        if (Math.hypot(e.x - ec.x, e.z - ec.z) < 5.6 + e.radius) {
          damageMech(e, ec.dmg, player, { staggerDmg: 22, isMelee: true, element: player?.loadout?.build?.element || 'none', hitX: e.x, hitY: e.y + 1.2, hitZ: e.z });
        }
      }
    }
  }
  for (let i = bossBeams.length - 1; i >= 0; i--) { bossBeams[i].life -= dt; if (bossBeams[i].life <= 0) bossBeams.splice(i, 1); }
  for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
  for (let i = shockwaves.length - 1; i >= 0; i--) { shockwaves[i].life -= dt; if (shockwaves[i].life <= 0) shockwaves.splice(i, 1); }
  for (let i = popups.length - 1; i >= 0; i--) { popups[i].life -= dt; popups[i].y += 2.2 * dt; if (popups[i].life <= 0) popups.splice(i, 1); }

  decalFadeT += dt;
  if (decalFadeT > 0.35) { decalFadeT = 0; engine.fadeDecalEmbers(); }
}

// ─── CAMERA & DYNAMIC 24-POINT-LIGHT COLLECTION ──────────────────────────────
function stepCamera(dt) {
  const locked = getLockedTargetForPlayer();
  let tx = player ? player.x : 0;
  let tz = player ? player.z : 0;
  if (player && !lab.hangarOpen) {
    // P0-03: 78% Player / 22% Target with strict 7.5m horizontal clamp + subtle velocity look-ahead!
    if (locked) {
      let offX = (locked.x - player.x) * 0.22;
      let offZ = (locked.z - player.z) * 0.22;
      const offLen = Math.hypot(offX, offZ);
      const maxOff = 7.5;
      if (offLen > maxOff) {
        offX = (offX / offLen) * maxOff;
        offZ = (offZ / offLen) * maxOff;
      }
      tx = player.x + offX;
      tz = player.z + offZ;
    }
    const pSpd = Math.hypot(player.vx, player.vz);
    if (pSpd > 4.0) {
      const la = Math.min(2.6, (pSpd - 4.0) * 0.10);
      tx += (player.vx / pSpd) * la;
      tz += (player.vz / pSpd) * la;
    }
  }
  cam.x += (tx - cam.x) * Math.min(1, dt * 7.2);
  cam.z += (tz - cam.z) * Math.min(1, dt * 7.2);

  if (cam.zoomPunch > 0.005) cam.zoomPunch *= Math.exp(-6.5 * dt);
  else cam.zoomPunch = 0;

  if (cam.shakeMag > 0.01 || hitstopJitter > 0.01) {
    const jMag = Math.max(cam.shakeMag, hitstopJitter);
    cam.shakeX = (Math.random() - 0.5) * jMag * 1.85;
    cam.shakeZ = (Math.random() - 0.5) * jMag * 1.85;
    cam.shakeMag *= Math.exp(-13 * dt);
  } else { cam.shakeX = 0; cam.shakeZ = 0; cam.shakeMag = 0; }

  let desiredPosX, desiredPosY, desiredPosZ, lookX, lookY, lookZ, fovDeg = 40;
  if (lab.hangarOpen && player) {
    // Live 3D Field Hangar Showcase Orbit! Offset look target along camera-right so mech sits dead-center in left 46% showcase window!
    const orbAng = time * 0.35 + 0.55;
    const dist = 10.8;
    const camOffX = Math.sin(orbAng) * dist;
    const camOffZ = Math.cos(orbAng) * dist;
    // Camera-right vector for looking toward player from (camOffX, camOffZ):
    const rX = Math.cos(orbAng), rZ = -Math.sin(orbAng);
    const shiftRight = 2.35;
    desiredPosX = player.x + camOffX + rX * shiftRight;
    desiredPosY = player.y + 3.8;
    desiredPosZ = player.z + camOffZ + rZ * shiftRight;
    lookX = player.x + rX * shiftRight;
    lookY = player.y + 1.35;
    lookZ = player.z + rZ * shiftRight;
    fovDeg = 36;
  } else if (settings.cameraMode === 'exvs' && player) {
    // TRUE CINEMATIC EXVS OVER-THE-SHOULDER ACTION CAMERA!
    // Keeps your SD Mech crisp in lower-left foreground & locked enemy/Boss framed in center-upper sightline!
    const targetYaw = locked ? Math.atan2(locked.x - player.x, locked.z - player.z) : player.aimYaw;
    cam.orbitYaw = wrapAngle(cam.orbitYaw + wrapAngle(targetYaw - cam.orbitYaw) * Math.min(1, dt * 6.8));
    const isBossLock = locked && locked.isBoss;
    const distBack = (isBossLock ? 16.4 : 13.6) * (1.0 - cam.zoomPunch * 0.20);
    const camH = isBossLock ? 6.6 : 5.4;
    const shoulderOff = 1.65; // Right-shoulder offset puts player mech cleanly left-of-center!
    const fX = Math.sin(cam.orbitYaw), fZ = Math.cos(cam.orbitYaw);
    const rX = Math.cos(cam.orbitYaw), rZ = -Math.sin(cam.orbitYaw);
    desiredPosX = player.x - fX * distBack + rX * shoulderOff + cam.shakeX;
    desiredPosY = Math.max(2.6, player.y + camH);
    desiredPosZ = player.z - fZ * distBack + rZ * shoulderOff + cam.shakeZ;
    lookX = (locked ? (player.x * 0.32 + locked.x * 0.68) : (player.x + fX * 14)) + cam.shakeX * 0.35;
    lookY = (locked ? (player.y * 0.35 + (locked.y + (isBossLock ? 2.6 : 1.4)) * 0.65) : (player.y + 1.8));
    lookZ = (locked ? (player.z * 0.32 + locked.z * 0.68) : (player.z + fZ * 14)) + cam.shakeZ * 0.35;
    fovDeg = 46;
  } else {
    // 3-Way Elevated Tactical Camera Presets + Automatic 14% Pull-Back during Boss / Orbital Laser / Extraction!
    const hasBoss = mechs.some((m) => m.alive && m.isBoss);
    const pullMul = (hasBoss || lab.orbital.active || lab.exitOpen) ? 1.12 : 1.0;
    const camPreset = settings.cameraMode === 'close28'
      ? { h: 17.5, b: 25.5, sx: 11.5, fov: tuning.camFov ?? 40 }
      : settings.cameraMode === 'tactical56'
        ? { h: 56.0, b: 38.0, sx: 16.0, fov: Math.max(32, (tuning.camFov ?? 40) - 1) }
        : { h: tuning.camHeight ?? 35.5, b: tuning.camDist ?? 37.5, sx: 16.5, fov: tuning.camFov ?? 40 }; // Default ~44° Elevated Wide Tactical View!
    const zoomScale = (1.0 - cam.zoomPunch * 0.22) * pullMul;
    desiredPosX = cam.x + camPreset.sx * zoomScale + cam.shakeX;
    desiredPosY = camPreset.h * zoomScale + (player ? player.y * 0.45 : 0);
    desiredPosZ = cam.z + camPreset.b * zoomScale + cam.shakeZ;
    lookX = cam.x + cam.shakeX * 0.35;
    lookY = 1.9 + (player ? player.y * 0.35 : 0);
    lookZ = cam.z + cam.shakeZ * 0.35;
    fovDeg = camPreset.fov;
  }

  cam.pos[0] += (desiredPosX - cam.pos[0]) * Math.min(1, dt * 10);
  cam.pos[1] += (desiredPosY - cam.pos[1]) * Math.min(1, dt * 8.5);
  cam.pos[2] += (desiredPosZ - cam.pos[2]) * Math.min(1, dt * 10);

  // Compute exact orthonormal camera Right & Up vectors for true distortion-free volumetric billboards!
  let fx = lookX - cam.pos[0], fy = lookY - cam.pos[1], fz = lookZ - cam.pos[2];
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl; rz /= rl;
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;
  cam.right[0] = rx; cam.right[1] = ry; cam.right[2] = rz;
  cam.up[0] = ux; cam.up[1] = uy; cam.up[2] = uz;

  const aspect = viewW / Math.max(1, viewH);
  const near = 1.0, far = 380.0;
  engine.setCameraClip(near, far);
  mat4Perspective(projMat, (fovDeg - cam.zoomPunch * 4.5) * Math.PI / 180, aspect, near, far);
  mat4LookAt(viewMat, cam.pos[0], cam.pos[1], cam.pos[2], lookX, lookY, lookZ, 0, 1, 0);
  mat4Multiply(vpMat, projMat, viewMat);
}

function collectLights() {
  lights.length = 0;
  const addL = (x, y, z, r, cr, cg, cb, intensity) => {
    if (lights.length < 24) lights.push({ x, y, z, r, cr, cg, cb, intensity });
  };
  // Clean 3/4 Key Fill Light angled toward camera side so EVERY mech's 3D armor plates & silhouette read crisply!
  if (player && player.alive) {
    addL(player.x + 12, player.y + 14, player.z + 16, 48, 0.72, 0.84, 0.98, 0.82);
  }
  // Tight, high-contrast local explosion lights (never wash out terrain!)
  for (let i = 0; i < fireballs.length && lights.length < 6; i++) {
    const fb = fireballs[i], k = fb.life / fb.maxLife;
    addL(fb.x, fb.y + 0.8, fb.z, 15, 1.0, 0.45, 0.14, k * 1.45);
  }
  // Tight crisp thruster pools directly under each mech!
  for (const m of mechs) {
    if (!m.alive) continue;
    const isP = m.team === 'player';
    const bx = m.x - Math.sin(m.aimYaw) * 1.2, bz = m.z - Math.cos(m.aimYaw) * 1.2;
    addL(bx, m.y + 0.9, bz, m.dashT > 0 ? 13 : 9.5, isP ? 0.24 : 0.95, isP ? 0.78 : 0.36, isP ? 0.98 : 0.12, m.dashT > 0 ? 1.15 : 0.72);
    if (m.muzzleT > 0) {
      addL(m.x + Math.sin(m.aimYaw) * 2.0, m.y + 1.2, m.z + Math.cos(m.aimYaw) * 2.0, 9.5, 1.0, 0.76, 0.34, 0.95);
    }
    if (m.handMat && m.loadout?.build?.element && m.loadout.build.element !== 'none') {
      const elL = elemVfx.getDynamicLight(m.handMat, m.activeWpnId, m.loadout.build.element, time);
      if (elL) addL(elL.x, elL.y, elL.z, elL.r, elL.cr, elL.cg, elL.cb, elL.intensity * 0.85);
    }
  }
  // Smoldering wreckages emit localized warm ember glow
  for (let i = 0; i < wreckages.length && lights.length < 18; i++) {
    const wk = wreckages[i];
    const fl = 0.78 + 0.22 * Math.sin(time * 12 + i * 2.3);
    addL(wk.x, wk.y + 1.0, wk.z, 9.0, 1.0, 0.34, 0.08, 0.78 * fl);
  }
  // Open Emerald Extraction Portal + Active Orbital Laser + Shield Pylons dynamic lights!
  if (lab.exitOpen) {
    addL(lab.exitX, 3.2, lab.exitZ, 22, 0.16, 1.0, 0.62, 1.35 + 0.2 * Math.sin(time * 6));
  }
  if (lab.orbital.active && (lab.orbital.phase !== 'cooldown' || lab.orbital.beamLife > 0)) {
    addL(lab.orbital.tx, 4.5, lab.orbital.tz, 28, 1.0, 0.18, 0.14, lab.orbital.beamLife > 0 ? 2.4 : 1.1);
  }
  for (const py of pylons) {
    if (py.alive && py.kind === 'shield_gen') addL(py.x, py.y + 2.6, py.z, 14, 0.18, 0.86, 1.0, 0.95);
  }
  // Heavy Cannon Shells cast a warm amber-orange point light onto the dark cracked desert floor as they fly!
  for (let i = 0; i < projectiles.length && lights.length < 23; i++) {
    const p = projectiles[i];
    if (p.kind === 'he') addL(p.x, p.y + 0.4, p.z, 12.5, 1.0, 0.52, 0.18, 1.15);
  }
  engine.setLights(lights);
}

// ─── RENDERING ───────────────────────────────────────────────────────────────
function pushCamBillboard(x, y, z, size, r, g, b, a, seed = -1) {
  const hs = size * 0.5;
  const rx = cam.right[0] * hs, ry = cam.right[1] * hs, rz = cam.right[2] * hs;
  const ux = cam.up[0] * hs, uy = cam.up[1] * hs, uz = cam.up[2] * hs;
  const p0 = [x - rx - ux, y - ry - uy, z - rz - uz];
  const p1 = [x + rx - ux, y + ry - uy, z + rz - uz];
  const p2 = [x + rx + ux, y + ry + uy, z + rz + uz];
  const p3 = [x - rx + ux, y - ry + uy, z - rz + uz];
  if (seed >= 0) engine.fxQuadSeeded(p0, p1, p2, p3, r, g, b, a, seed);
  else engine.fxQuad(p0, p1, p2, p3, r, g, b, a);
}

function pushGroundQuad(x, y, z, rad, r, g, b, a) {
  engine.fxQuad([x - rad, y, z - rad], [x + rad, y, z - rad], [x + rad, y, z + rad], [x - rad, y, z + rad], r, g, b, a);
}

function pushBeamQuad(x0, y0, z0, x1, y1, z1, width, r, g, b, a) {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * width * 0.5, nz = (dx / l) * width * 0.5;
  engine.fxQuad([x0 - nx, y0, z0 - nz], [x1 - nx, y1, z1 - nz], [x1 + nx, y1, z1 + nz], [x0 + nx, y0, z0 + nz], r, g, b, a);
}

function pushRibbon(points, r, g, b, baseAlpha, baseWidth, symmetric = false) {
  const n = points.length;
  if (n < 2) return;
  // Compute smooth averaged tangent normals at every vertex so curved ribbons have ZERO segment gaps or creases!
  const nxs = new Float32Array(n);
  const nzs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x, dz = next.z - prev.z;
    const l = Math.hypot(dx, dz) || 1;
    nxs[i] = -dz / l;
    nzs[i] = dx / l;
  }
  for (let i = 1; i < n; i++) {
    const p0 = points[i - 1], p1 = points[i];
    const t0 = (i - 1) / (n - 1), t1 = i / (n - 1);
    const w0 = symmetric ? (p0.w ?? baseWidth) : (p0.w ?? baseWidth) * t0;
    const w1 = symmetric ? (p1.w ?? baseWidth) : (p1.w ?? baseWidth) * t1;
    const segAlpha = symmetric ? baseAlpha : baseAlpha * (0.25 + 0.75 * t1);
    engine.fxQuad(
      [p0.x - nxs[i - 1] * w0, p0.y, p0.z - nzs[i - 1] * w0],
      [p1.x - nxs[i] * w1,     p1.y, p1.z - nzs[i] * w1],
      [p1.x + nxs[i] * w1,     p1.y, p1.z + nzs[i] * w1],
      [p0.x + nxs[i - 1] * w0, p0.y, p0.z + nzs[i - 1] * w0],
      r, g, b, segAlpha
    );
  }
}

const _cdHandMat = new Float32Array(16);
const _cdWpnMeta = { needsTail: false, kitKey: null };

// Dedicated Articulated PBR Renderer for Labyrinth v1 Boss (warlord_boss.glb) & Bastion Elite (bastion_elite.glb)!
function drawLabArticulatedGLB(m, pack, scale, waistY, shPivotR, shPivotL, shadowOnly = false) {
  const minY = pack.bounds?.min?.[1] ?? 0;
  const spd = Math.hypot(m.vx, m.vz);
  const hoverBob = spd > 1.8 ? Math.sin(time * 4.2 + (m.id || 0)) * 0.08 : Math.sin(time * 2.2 + (m.id || 0)) * 0.04;
  const flinchK = m.flinchT > 0 ? Math.sin((m.flinchT / Math.max(0.01, m.flinchDur)) * Math.PI) : 0;
  mat4Identity(mRoot);
  mat4Translate(mRoot, mRoot, m.x, Math.max(0.02, m.y - 0.85) - minY * scale + hoverBob, m.z);
  mat4RotateY(mRoot, mRoot, m.moveYaw);
  mat4RotateZ(mRoot, mRoot, m.bank * 0.65 + (m.flinchRoll || 0) * flinchK * 0.75);
  mat4RotateX(mRoot, mRoot, m.pitch * 0.65 + (m.flinchPitch || 0) * flinchK * 0.75);
  mat4Scale(mRoot, mRoot, scale, scale, scale);

  const isAnime = settings.visualStyle === 'anime';
  const opts = shadowOnly ? {} : {
    hitFlash: m.flashT > 0 ? 0.38 : 0.0,
    pbrOverride: isAnime ? [1.0, 0.92, 0.0] : [0.0, 0.92, 0.0],
    outline: isAnime ? 0.024 : 0,
  };

  // Lower Body (pelvis + legs)
  if (pack.groups.legs) engine.drawPBRMesh(pack.groups.legs, mRoot, opts);

  // Upper Torso + Head twist smoothly toward aimYaw!
  const twist = wrapAngle(m.aimYaw - m.moveYaw);
  mat4Translate(mTorso, mRoot, 0, waistY, 0);
  mat4RotateY(mTorso, mTorso, twist);
  mat4Translate(mTorso, mTorso, 0, -waistY, 0);
  if (pack.groups.torso) engine.drawPBRMesh(pack.groups.torso, mTorso, opts);

  // Right Weapon / Greatsword / Twin-Cannon Arm Animation!
  let rPitch = 0, rYaw = 0;
  if (m.bossAct === 'parry_cleave') {
    const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
    rPitch = u < 0.72 ? -1.45 * (u / 0.72) : -1.45 + 2.35 * ((u - 0.72) / 0.28);
    rYaw = u < 0.72 ? -0.35 : 0.45;
  } else if (m.bossAct === 'leap_slam') {
    rPitch = -1.25;
  } else if (m.bossAct === 'sniper_charge' || m.fireAimT > 0) {
    rPitch = -0.68 - (m.recoilKick || 0) * 0.22;
  } else if (m.meleeT > 0) {
    const u = clamp(1 - m.meleeT / Math.max(0.01, m.meleeDur), 0, 1);
    rPitch = -1.1 + u * 2.1;
  }
  if (pack.groups.arm_r) {
    mat4Translate(mPart, mTorso, shPivotR[0], shPivotR[1], shPivotR[2]);
    mat4RotateX(mPart, mPart, rPitch);
    mat4RotateY(mPart, mPart, rYaw);
    mat4Translate(mPart, mPart, -shPivotR[0], -shPivotR[1], -shPivotR[2]);
    engine.drawPBRMesh(pack.groups.arm_r, mPart, opts);
  }

  // Left Shield / Off-Hand Arm Animation!
  if (pack.groups.arm_l) {
    const lPitch = (m.fireAimT > 0 || m.shield > 0) ? -0.35 : -0.10;
    mat4Translate(mPart, mTorso, shPivotL[0], shPivotL[1], shPivotL[2]);
    mat4RotateX(mPart, mPart, lPitch);
    mat4Translate(mPart, mPart, -shPivotL[0], -shPivotL[1], -shPivotL[2]);
    engine.drawPBRMesh(pack.groups.arm_l, mPart, opts);
  }
}

function drawMechGLB(m) {
  const glbScale = 0.85 * m.scale;
  engine.beginPBRMeshes();
  const spd = Math.hypot(m.vx, m.vz);
  const airborne = m.y > sampleGroundHeight(m.x, m.z, m.y) + 1.45;
  const isStaggered = m.staggeredT > 0;
  // Smooth vernier hover-float oscillation (ZERO float or jitter when kneeling in staggered breakdown!)
  const hoverFloat = (!isStaggered && (spd > 1.8 || airborne))
    ? (0.14 * clamp(spd / 12, 0, 1) + Math.sin(time * 3.4 + (m.id || 0)) * 0.038)
    : 0;

  const mWpnSpec = SD_WEAPON_CATALOG[m.activeWpnId];
  const meleeWeight = getMeleeWeightClass(m.activeWpnId, mWpnSpec?.family);
  const meleePose = m.meleeT > 0
    ? evalMeleePose(m.meleeMove, clamp(1 - m.meleeT / Math.max(0.01, m.meleeDur), 0, 1), meleeWeight)
    : m.iaidoCharging
      ? evalIaidoChargePose(m.iaidoCharge, time)
      : null;
  // Slow, heavy powered-down breathing heave (NO glitchy high-frequency twitching!)
  const stagHeave = isStaggered ? Math.sin(time * 2.4 + (m.id || 0)) * 0.022 : 0;
  const isBossStag = isStaggered && m.isBoss;
  const sq = clamp(m.squat || 0, 0, 1.15);
  const isSniperHeld = SD_WEAPON_CATALOG[m.isPlayer ? getWeaponIdForSlot(m, m.heldSlot) : m.activeWpnId]?.family === 'sniper';
  const isCannonHeld = SD_WEAPON_CATALOG[m.isPlayer ? getWeaponIdForSlot(m, m.heldSlot) : m.activeWpnId]?.family === 'cannon';
  // Real-Time 3D Aim-IK Elevation Pitch: points rifle/cannon/sniper muzzle directly along the 3D bullet trajectory!
  let targetAimPitch = 0;
  if (m.isPlayer && !isStaggered && !meleePose) {
    const lk = getLockedTargetForPlayer();
    if (lk && lk.alive) {
      const dx = lk.x - m.x, dz = lk.z - m.z;
      const dy = (lk.y + (lk.isBoss ? 2.55 : 1.15)) - (m.y + 1.38);
      targetAimPitch = clamp(Math.atan2(dy, Math.max(2.5, Math.hypot(dx, dz))), -0.68, 0.72);
    }
  }
  m.smoothAimPitch = (m.smoothAimPitch || 0) + (targetAimPitch - (m.smoothAimPitch || 0)) * 0.24;
  const aimElev = m.smoothAimPitch;
  // Dramatic One-Knee Marksman Kneel whenever aiming, charging, firing, or cycling the bolt (holds smoothly!)
  const sniperKneelTarget = (isSniperHeld && !isStaggered && !airborne && spd < 10.5 &&
    ((m.sniperCharge || 0) > 0.02 || (m.sniperRecoilT || 0) > 0 || (m.sniperBoltT || 0) > 0 || (m.fireAimT || 0) > 0.15))
    ? 1.0 : 0.0;
  m.sniperKneel = (m.sniperKneel || 0) + (sniperKneelTarget - (m.sniperKneel || 0)) * 0.22;
  const sniperCrouch = m.sniperKneel;
  // Zero-clipping grounding: Boss rests cleanly ON TOP of the basalt altar when kneeling (never sinking through rock!)
  const stagDropVal = isBossStag ? -(tuning.staggerDrop ?? 0.18) * 0.35 + 0.18 : -(tuning.staggerDrop ?? 0.18);
  const squatDrop = -sq * 0.32 - sniperCrouch * 0.10 + (isStaggered ? stagDropVal : 0);
  const flinchK = m.flinchT > 0 ? Math.sin((m.flinchT / Math.max(0.01, m.flinchDur)) * Math.PI) : 0;
  const stagPitchVal = isBossStag ? ((tuning.staggerPitch ?? 0.28) * 0.68 + stagHeave) : ((tuning.staggerPitch ?? 0.28) + stagHeave);
  const effPitch = m.pitch + (meleePose ? meleePose.bodyPitch : 0) + sq * 0.15 + sniperCrouch * 0.06 + (m.flinchPitch || 0) * flinchK + (isStaggered ? stagPitchVal : 0);
  const effBank = m.bank + (meleePose ? meleePose.bodyBank : 0) + (m.flinchRoll || 0) * flinchK;

  mat4Identity(mRoot);
  mat4Translate(mRoot, mRoot, m.x, Math.max(0.04, m.y - 0.72 + squatDrop + (meleePose ? meleePose.yOff : 0)) + hoverFloat, m.z);
  mat4RotateY(mRoot, mRoot, m.moveYaw);
  mat4RotateZ(mRoot, mRoot, effBank);
  mat4RotateX(mRoot, mRoot, effPitch);
  mat4Scale(mRoot, mRoot, glbScale, glbScale, glbScale);

  const kick = m.recoilKick || 0;
  const aiming = (m.fireAimT || 0) > 0 || !!m.sniperCharging || (m.isPlayer && input.attackHeld);
  let meleeTorsoYaw = 0;
  let armPitch = -0.14, armYaw = -0.14, armRoll = 0.06, armKickZ = 0;
  let wristYaw = 0, wristPitch = 0;
  let shPitch = -0.18, shYaw = 0.0, shRoll = 0.0;
  let sniperHeadYaw = 0, sniperHeadPitch = 0;

  if (isBossStag) {
    // BOSS EXCLUSIVE: Heroic Warrior One-Knee Blade-Plant Pose (weapon tip rests cleanly ON TOP of altar rock — zero ground clipping!)
    meleeTorsoYaw = -0.16;
    armPitch = -0.46 + stagHeave * 0.35; armYaw = -0.16; armRoll = 0.08;
    wristPitch = 0.68; wristYaw = 0.14;
    shPitch = -0.18 + stagHeave * 0.35; shYaw = -0.28; shRoll = 0.12;
  } else if (isStaggered) {
    // GRUNTS/ELITES: Powered-down slumped stagger pose!
    meleeTorsoYaw = 0;
    armPitch = (tuning.staggerArmDroop ?? 0.36) + stagHeave * 0.6; armYaw = -0.26; armRoll = 0.18;
    wristPitch = 0.25; wristYaw = -0.12;
    shPitch = 0.28 + stagHeave * 0.5; shYaw = 0.22; shRoll = -0.16;
  } else if (meleePose) {
    meleeTorsoYaw = meleePose.torsoYaw;
    armPitch = meleePose.armPitch; armYaw = meleePose.armYaw; armRoll = meleePose.armRoll;
    wristYaw = meleePose.wristYaw; wristPitch = meleePose.wristPitch;
    shPitch = meleePose.shPitch; shYaw = meleePose.shYaw; shRoll = meleePose.shRoll;
  } else if (isSniperHeld) {
    // GROUNDED HEROIC SD SNIPER STANCE + TRUE 100% AIM-IK (`armPitch + wristPitch = -aimElev`!):
    const sRec = clamp((m.sniperRecoilT || 0) / 0.30, 0, 1);
    const sBolt = (m.sniperRecoilT <= 0 && (m.sniperBoltT || 0) > 0)
      ? Math.sin(clamp(m.sniperBoltT / 0.72, 0, 1) * Math.PI)
      : 0;
    const elevActive = (aiming || sRec > 0.01) ? aimElev : aimElev * 0.35;
    meleeTorsoYaw = -0.24 - sRec * 0.10 - sniperCrouch * 0.04;
    armPitch = -0.58 - elevActive * 0.72 - sRec * 0.28 + sBolt * 0.12;
    armYaw = 0.14;
    armRoll = -0.04 - sBolt * 0.22;
    armKickZ = sRec * 0.24 + sBolt * 0.14;
    wristYaw = -(meleeTorsoYaw + armYaw);
    wristPitch = 0.58 - elevActive * 0.28 - sRec * 0.10;
    // Left shield arm held cleanly out front-left as tactical ballistic cover!
    shPitch = -0.34 - elevActive * 0.25 - sRec * 0.08;
    shYaw = 0.16;
    shRoll = 0.12;
    sniperHeadYaw = 0.22;
    sniperHeadPitch = 0.04 - elevActive * 0.65 - sRec * 0.08;
  } else if (aiming || kick > 0.01) {
    if (isCannonHeld) {
      // Heavy Cannon Shoulder-Mounted Firing Stance + TRUE 100% 3D Aim-IK (`armPitch + wristPitch = -aimElev`)!
      meleeTorsoYaw = -0.26 - kick * 0.12;
      armPitch = -1.02 - aimElev * 0.72 - kick * 0.30;
      armYaw = 0.18; armRoll = -0.06;
      armKickZ = kick * 0.22;
      wristYaw = -(meleeTorsoYaw + armYaw);
      wristPitch = 1.02 - aimElev * 0.28;
      shPitch = -0.46 - aimElev * 0.30; shYaw = 0.10; shRoll = 0.14;
    } else {
      // Assault Rifle Extended Aiming Stance + TRUE 100% 3D Aim-IK (`armPitch + wristPitch = -aimElev`)!
      meleeTorsoYaw = -0.20 - kick * 0.06;
      armPitch = -0.78 - aimElev * 0.72 - kick * 0.16;
      armYaw = 0.14; armRoll = -0.06;
      armKickZ = kick * 0.10;
      wristYaw = -(meleeTorsoYaw + armYaw);
      wristPitch = 0.78 - aimElev * 0.28;
      shPitch = -0.38 - aimElev * 0.25; shYaw = 0.12; shRoll = 0.12;
    }
  } else if (m.isBraking) {
    armPitch = -0.28; armYaw = -0.16; armRoll = -0.06;
    wristPitch = -(effPitch + armPitch) - 0.10; wristYaw = 0.14;
    shPitch = -0.55; shYaw = -0.82; shRoll = 0.30;
  } else if ((m.dashT > 0 && m.boostDir >= 0) || spd > 2.2 || airborne) {
    // Sleek Gundam Hover-Flight & Boost Carry: poised arms + pitch-stabilized wrist so long blades & cannons NEVER clip the ground!
    const isBlade = SD_WEAPON_CATALOG[m.activeWpnId]?.family === 'saber' || m.activeWpnId === 'crimson';
    const glideF = clamp(spd / 16, 0.35, 1.0);
    if (isBlade) {
      armPitch = -0.36 - glideF * 0.06; armYaw = -0.24; armRoll = -0.18;
      wristPitch = -0.28; wristYaw = 0.20;
    } else {
      armPitch = -0.24; armYaw = -0.14; armRoll = -0.06;
      wristPitch = -(effPitch + armPitch) - 0.12; wristYaw = 0.12;
    }
    shPitch = 0.12 * glideF; shYaw = 0.18 * glideF;
  } else if (m.activeWpnId === 'long_saber') {
    armPitch = -0.34; armYaw = -0.22; armRoll = -0.14;
    wristPitch = -0.24; wristYaw = 0.20;
  } else {
    wristPitch = -(effPitch + armPitch) - 0.06; wristYaw = 0.10;
  }

  const swapPose = (m.swapT > 0 && m.meleeT <= 0 && !aiming)
    ? evalWeaponSwapPose(m.swapToKind, clamp(1 - m.swapT / Math.max(0.01, m.swapDur), 0, 1))
    : null;
  if (swapPose) {
    meleeTorsoYaw = swapPose.torsoYaw;
    armPitch = swapPose.armPitch; armYaw = swapPose.armYaw; armRoll = swapPose.armRoll;
    wristYaw = swapPose.wristYaw; wristPitch = swapPose.wristPitch;
    shPitch = swapPose.shPitch; shYaw = swapPose.shYaw; shRoll = swapPose.shRoll;
  }

  const torsoTwist = wrapAngle(m.aimYaw - m.moveYaw) + meleeTorsoYaw;
  mat4Translate(mTorso, mRoot, 0, 1.42, -0.03);
  mat4RotateY(mTorso, mTorso, torsoTwist);
  mat4Translate(mTorso, mTorso, 0, -1.42, 0.03);

  let legAngWpn = 0, legAngShd = 0, kneeAngWpn = 0, kneeAngShd = 0;
  if (isBossStag) {
    // Clean asymmetric one-knee warrior kneel (front foot braced, back knee bent — ZERO rock clipping!)
    const sKnee = tuning.staggerKnee ?? 0.78;
    legAngWpn = -0.44; legAngShd = 0.22;
    kneeAngWpn = sKnee * 0.86; kneeAngShd = sKnee * 0.72;
  } else if (isStaggered) {
    // Grunts/Elites balanced deep stagger crouch (zero floor clipping!)
    const sKnee = tuning.staggerKnee ?? 0.78;
    legAngWpn = -0.46; legAngShd = -0.34;
    kneeAngWpn = sKnee; kneeAngShd = sKnee * 0.86;
  } else if (meleePose) {
    legAngWpn = meleePose.legAngWpn; legAngShd = meleePose.legAngShd;
    kneeAngWpn = meleePose.kneeAngWpn ?? 0.34;
    kneeAngShd = meleePose.kneeAngShd ?? 0.38;
  } else if (m.isBraking) {
    // Hard braking: front leg braces forward with bent knee digging heels into desert sand!
    legAngWpn = -0.58; legAngShd = -0.44;
    kneeAngWpn = 0.42; kneeAngShd = 0.32;
  } else if ((m.dashT > 0 && m.boostDir >= 0) || airborne) {
    // Heroic Gundam aerial/boost knee-tuck silhouette!
    legAngWpn = 0.48; legAngShd = 0.24;
    kneeAngWpn = 0.68; kneeAngShd = 0.48;
  } else {
    // Sleek Hover-Skate / Boost-Glide Flight Stance (zero leg-pumping! Asymmetric Gundam glide sweep + subtle bank poise)
    const sw = m.legSweep;
    const idleBreathe = spd < 1.5 ? 0 : Math.sin(time * 2.6 + (m.id || 0)) * 0.025;
    legAngWpn = 0.04 + sw * 0.40 + idleBreathe;
    legAngShd = -0.04 + sw * 0.18 - idleBreathe;
    kneeAngWpn = 0.08 + sw * 0.48;
    kneeAngShd = 0.08 + sw * 0.34;
  }
  // Overlay grounded wide marksman brace (both boots firmly planted!)
  if (sniperCrouch > 0.01 && !airborne) {
    legAngShd = legAngShd * (1 - sniperCrouch) + (-0.22) * sniperCrouch;
    kneeAngShd = kneeAngShd * (1 - sniperCrouch) + (0.28) * sniperCrouch;
    legAngWpn = legAngWpn * (1 - sniperCrouch) + (0.18) * sniperCrouch;
    kneeAngWpn = kneeAngWpn * (1 - sniperCrouch) + (0.22) * sniperCrouch;
  }
  if (sq > 0.01 && !airborne) {
    legAngWpn -= sq * 0.56;
    legAngShd -= sq * 0.48;
    kneeAngWpn += sq * 0.96;
    kneeAngShd += sq * 0.88;
  }

  const b = m.loadout?.build;
  const useFirearm = m.meleeT <= 0 && m.meleeWindowT <= 0 && aiming;
  let activeWpnId;
  if (m.isPlayer) {
    const slotWpn = getWeaponIdForSlot(m, m.heldSlot);
    activeWpnId = (swapPose && !swapPose.swapDone && m.swapFromWpn) ? m.swapFromWpn : slotWpn;
  } else {
    activeWpnId = useFirearm
      ? (m.heldFirearm === 'bazooka' ? (b?.cannonId || 'cannon_01') : (b?.rifleId || 'rifle_01'))
      : (m.meleeT > 0 || m.meleeWindowT > 0 ? (b?.meleeId || 'saber_01') : (b?.weapon || b?.rifleId || 'rifle_01'));
  }
  m.activeWpnId = activeWpnId;

  const anim = {
    legAngWpn, legAngShd, kneeAngWpn, kneeAngShd,
    legSplay: Math.abs(effBank) * 0.24 + (m.isBraking ? 0.16 : 0) + sq * 0.14 + sniperCrouch * 0.14 + (meleePose ? meleePose.legSplay : 0),
    headYaw: isSniperHeld ? sniperHeadYaw : clamp(-meleeTorsoYaw * 0.45, -0.35, 0.35),
    headPitch: isBossStag
      ? (tuning.staggerHeadPitch ?? 0.36) * 0.72
      : isStaggered
        ? (tuning.staggerHeadPitch ?? 0.36)
        : isSniperHeld
          ? sniperHeadPitch
          : (aiming ? clamp(-aimElev * 0.55 - effPitch * 0.25, -0.48, 0.42) : clamp(-effPitch * 0.35, -0.24, 0.24)),
    plumeSway: Math.sin(time * 4.8) * 0.08,
    plumePitch: clamp(-spd * 0.018, -0.52, 0.15),
    wingFlare: isBossStag ? 0.18 : isStaggered ? 0.04 : (0.10 + (m.wingOpen + (meleePose ? meleePose.wingBoost : 0)) * 0.48),
    wingDrift: 0,
    armPitch, armYaw, armRoll, armKickZ,
    wristYaw: (isSniperHeld || aiming) ? wristYaw : (useFirearm ? -(meleeTorsoYaw + armYaw) : wristYaw),
    wristPitch: (isSniperHeld || aiming) ? wristPitch : (useFirearm ? (-armPitch * 0.88 - aimElev * 0.22) : wristPitch),
    weaponOverride: activeWpnId,
    outHandMat: _cdHandMat,
    shYaw, shPitch, shRoll,
  };

  const stealthActive = (m.stealthT || 0) > 0;
  hqRenderer.drawHQMecha(
    engine, assets, mRoot, mTorso, b, m.loadout?.colors, anim,
    {
      hitFlash: m.flashT > 0 ? 0.34 : 0.0,
      element: b?.element || 'none',
      time,
      alpha: stealthActive ? 0.36 : 1.0,
      ghostTint: stealthActive ? [0.22, 1.95, 1.75] : null,
    }
  );
  if (!m.handMat) m.handMat = new Float32Array(16);
  m.handMat.set(_cdHandMat);

  // REAL-TIME 3D SWORD-BLADE RIBBON SAMPLER (tears glowing energy directly off the moving 3D sword edge!)
  const wSpec = SD_WEAPON_CATALOG[activeWpnId];
  const isSwordSwinging = (wSpec && (wSpec.family === 'saber' || wSpec.family === 'halberd')) &&
    (m.meleeT > 0 || m.bossAct === 'bg_blink_iaido' || m.bossAct === 'bg_double_iaido' || m.bossAct === 'parry_cleave');
  if (isSwordSwinging) {
    const scZ = m.loadout?.colors?.weapon?.scale ? m.loadout.colors.weapon.scale[2] : 1.0;
    const tipZ = (wSpec.tipZ || 2.8) * scZ;
    const bPt = xformLocalPt(_cdHandMat, 0, 0, 0.28 * scZ);
    const tPt = xformLocalPt(_cdHandMat, 0, 0, tipZ * 1.05);
    if (!m.bladeTrail) m.bladeTrail = [];
    const last = m.bladeTrail[m.bladeTrail.length - 1];
    const moved = !last || Math.hypot(tPt[0] - last.tip[0], tPt[1] - last.tip[1], tPt[2] - last.tip[2]) > 0.16;
    if (moved) {
      const elId = b?.element || 'none';
      const elCfg = WEAPON_ELEMENTS[elId] || WEAPON_ELEMENTS.none;
      const wProf = getMeleeWeaponProfile(activeWpnId);
      const col = m.bossType === 'phoenix'
        ? [3.3, 0.95, 0.20]
        : m.bossType === 'blackgold'
          ? [3.1, 2.2, 0.42]
          : (elCfg.slashCol || [0.35, 2.1, 3.2]);
      const tLife = wProf.trailLife || 0.18;
      m.bladeTrail.push({ base: bPt, tip: tPt, life: tLife, maxLife: tLife, col });
      if (m.bladeTrail.length > 26) m.bladeTrail.shift();
      // Razor micro-sparks tearing off the fast-moving blade tip!
      if (last && Math.hypot(tPt[0] - last.tip[0], tPt[1] - last.tip[1], tPt[2] - last.tip[2]) > 0.65 && Math.random() < 0.55) {
        spawnSparks(tPt[0], tPt[1], tPt[2], 2, col, 12, true);
      }
    }
  }

  // Record exact 3D world muzzle coordinate from active SD weapon manifest!
  if (wSpec && wSpec.muzzleLocal) {
    const ml = wSpec.muzzleLocal;
    m.muzzlePos = xformLocalPt(_cdHandMat, ml[0], ml[1], ml[2]);
  }
  engine.beginMeshes();
  if (useFirearm && m.muzzleT > 0 && wSpec && wSpec.muzzleLocal && assets.muzzleFlash) {
    const isBaz = m.heldFirearm === 'bazooka';
    const ml = wSpec.muzzleLocal;
    const ms = (m.muzzleT / 0.065) * (isBaz ? 1.25 : 0.78);
    mat4Translate(mPart, _cdHandMat, ml[0], ml[1], ml[2] + 0.05);
    mat4RotateZ(mPart, mPart, time * 32);
    mat4Scale(mPart, mPart, ms, ms, ms);
    engine.drawMesh(assets.muzzleFlash, mPart, { tint: m.muzzleCol.map((c) => c * 0.45), alpha: 0.90, outline: 0, doubleSided: true });
  }

  // Rear Main Thruster Jet Plumes (Ignite smoothly on ANY hover-flight movement, flaring bright during Boost Dash / Hover!)
  const isFwdBoost = m.dashT > 0 && m.boostDir >= 0;
  const jetActive = isFwdBoost || airborne || spd > 2.2;
  if (jetActive && !m.isBraking) {
    const jetLen = (isFwdBoost ? 3.1 : 0.45 + Math.min(1.25, spd / 16) + (airborne ? 0.55 : 0)) * (0.88 + Math.random() * 0.24);
    const jetW = isFwdBoost ? 1.12 : (0.48 + Math.min(0.28, spd / 40));
    const coneMesh = m.team === 'enemy' ? assets.thrusterAmber : assets.thrusterCyan;
    for (const sx of [-0.28, 0.28]) {
      mat4Translate(mPart, mTorso, sx, 1.66, -0.98);
      mat4RotateX(mPart, mPart, -0.26);
      mat4Scale(mPart, mPart, jetW, jetW, jetLen);
      engine.drawMesh(coneMesh, mPart, { flash: 0, alpha: isFwdBoost ? 0.92 : 0.72, outline: 0 });
    }
  }

  // Forward-Facing Retro-Thruster Braking Jets (Fires out of front chest/shoulders when reversing or braking!)
  if (m.isBraking) {
    const retroLen = (m.dashT > 0 ? 2.2 : 1.35) * (0.85 + Math.random() * 0.30);
    for (const sx of [-0.46, 0.46]) {
      mat4Translate(mPart, mTorso, sx, 1.72, 0.85);
      mat4RotateY(mPart, mPart, Math.PI);
      mat4RotateX(mPart, mPart, 0.22);
      mat4Scale(mPart, mPart, 0.72, 0.72, retroLen);
      engine.drawMesh(assets.thrusterAmber, mPart, { flash: 0, alpha: 0.88, outline: 0 });
    }
  }
}

function render() {
  collectLights();

  // 0. Real-Time 1024x1024 Directional Moonlight Shadow Map Pass (grounds mechs, mesas & rocks with crisp shadows!)
  if (settings.realtimeShadows) {
    const sx = cam.x, sz = cam.z;
    mat4Ortho(lightProjMat, -64, 64, -64, 64, 10, 195);
    mat4LookAt(lightViewMat, sx - 0.42 * 88, 0.72 * 88, sz - 0.52 * 88, sx, 0, sz, 0, 1, 0);
    mat4Multiply(lightVpMat, lightProjMat, lightViewMat);
    engine.beginShadowPass(lightVpMat);
    for (const ms of MESAS) {
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, ms.x, 0, ms.z); mat4RotateY(mWorld, mWorld, ms.yaw);
      if (envGlb.mesa) {
        const sc = ms.height / 6.2;
        mat4Scale(mWorld, mWorld, sc, sc, sc);
        engine.drawPBRMesh(envGlb.mesa, mWorld);
      } else {
        engine.drawMesh(worldMeshes[ms.mesh], mWorld, { outline: 0 });
      }
    }
    for (const rk of ROCK_PROPS) {
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, rk.x, 0, rk.z); mat4RotateY(mWorld, mWorld, rk.yaw);
      if (envGlb.rock) {
        const sc = rk.h / 4.8;
        mat4Scale(mWorld, mWorld, sc, sc, sc);
        engine.drawPBRMesh(envGlb.rock, mWorld);
      } else {
        engine.drawMesh(worldMeshes[rk.mesh], mWorld, { outline: 0 });
      }
    }
    for (const wk of wreckages) {
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, wk.x, wk.y, wk.z); mat4RotateY(mWorld, mWorld, wk.yaw);
      engine.drawMesh(worldMeshes.mechWreckage, mWorld, { outline: 0 });
    }
    if (labGlb.barrel || labGlb.pylon || labGlb.hound || labGlb.bastion || labGlb.warlord) {
      engine.beginPBRMeshes();
      if (labGlb.barrel) {
        for (const br of barrels) {
          if (!br.alive) continue;
          mat4Identity(mWorld); mat4Translate(mWorld, mWorld, br.x, br.y, br.z);
          engine.drawPBRMesh(labGlb.barrel.groups.all, mWorld);
        }
      }
      if (labGlb.pylon) {
        for (const py of pylons) {
          if (!py.alive) continue;
          mat4Identity(mWorld); mat4Translate(mWorld, mWorld, py.x, py.y, py.z);
          engine.drawPBRMesh(labGlb.pylon.groups.all, mWorld);
        }
      }
      for (const m of mechs) {
        if (!m.alive) continue;
        if (m.role === 'hound' && labGlb.hound) {
          mat4Identity(mWorld); mat4Translate(mWorld, mWorld, m.x, Math.max(0.02, m.y - 0.85), m.z);
          mat4RotateY(mWorld, mWorld, m.moveYaw); mat4Scale(mWorld, mWorld, 1.15, 1.15, 1.15);
          engine.drawPBRMesh(labGlb.hound.groups.all, mWorld);
        } else if (m.role === 'bastion' && labGlb.bastion) {
          drawLabArticulatedGLB(m, labGlb.bastion, 0.92, 2.15, [-0.99, 3.55, 0], [0.99, 3.55, 0], true);
        } else if (m.isBoss && labGlb.warlord) {
          drawLabArticulatedGLB(m, labGlb.warlord, 0.95, 2.95, [-1.42, 4.82, 0], [1.42, 4.82, 0], true);
        }
      }
    }
    if (modularReady) {
      for (const m of mechs) {
        if (!m.alive) continue;
        if (m.role === 'hound' || (m.role === 'bastion' && labGlb.bastion) || (m.isBoss && m.bossType === 'crimson' && labGlb.warlord)) continue;
        drawMechGLB(m);
      }
    }
    engine.endShadowPass();
  }

  engine.beginScene(vpMat, cam.pos);
  engine.drawTerrain(time);

  // 1. Opaque 3D Terrain Mesas, Cover Rocks, Persistent Smoldering Wreckages, Drones & Articulated .GLB Mechs
  const isAnime = settings.visualStyle === 'anime';
  if (envGlb.mesa || envGlb.rock) {
    engine.beginPBRMeshes();
    const rockOpts = {
      pbrOverride: isAnime ? [1.0, 1.0, 3.0] : [0.0, 1.0, 3.0],
      outline: isAnime ? 0.022 : 0,
    };
    if (envGlb.mesa) {
      for (const ms of MESAS) {
        const sc = ms.height / 6.2;
        mat4Identity(mWorld); mat4Translate(mWorld, mWorld, ms.x, 0, ms.z); mat4RotateY(mWorld, mWorld, ms.yaw); mat4Scale(mWorld, mWorld, sc, sc, sc);
        engine.drawPBRMesh(envGlb.mesa, mWorld, rockOpts);
      }
    }
    if (envGlb.rock) {
      for (const rk of ROCK_PROPS) {
        const sc = rk.h / 4.8;
        mat4Identity(mWorld); mat4Translate(mWorld, mWorld, rk.x, 0, rk.z); mat4RotateY(mWorld, mWorld, rk.yaw); mat4Scale(mWorld, mWorld, sc, sc, sc);
        engine.drawPBRMesh(envGlb.rock, mWorld, rockOpts);
      }
    }
  }
  // High-Detail Labyrinth v1 Interactive Props & Custom Enemy .GLB Models (PBR + Cartoon Black Outlines!)
  if (labGlb.barrel || labGlb.pylon || labGlb.hound || labGlb.bastion || labGlb.warlord) {
    engine.beginPBRMeshes();
    const propOpts = {
      pbrOverride: isAnime ? [1.0, 0.92, 0.0] : [0.0, 0.92, 0.0],
      outline: isAnime ? 0.020 : 0,
    };
    if (labGlb.barrel) {
      for (const br of barrels) {
        if (!br.alive) continue;
        mat4Identity(mWorld); mat4Translate(mWorld, mWorld, br.x, br.y, br.z);
        engine.drawPBRMesh(labGlb.barrel.groups.all, mWorld, propOpts);
      }
    }
    if (labGlb.pylon) {
      for (const py of pylons) {
        if (!py.alive) continue;
        mat4Identity(mWorld); mat4Translate(mWorld, mWorld, py.x, py.y, py.z);
        mat4RotateY(mWorld, mWorld, py.kind === 'shield_gen' ? time * 0.55 : 0);
        engine.drawPBRMesh(labGlb.pylon.groups.all, mWorld, propOpts);
      }
    }
    for (const m of mechs) {
      if (!m.alive) continue;
      if (m.role === 'hound' && labGlb.hound) {
        const spd = Math.hypot(m.vx, m.vz);
        const hop = spd > 2.0 ? Math.abs(Math.sin(time * 10 + (m.id || 0))) * 0.22 : 0;
        mat4Identity(mWorld);
        mat4Translate(mWorld, mWorld, m.x, Math.max(0.02, m.y - 0.85) + hop, m.z);
        mat4RotateY(mWorld, mWorld, m.moveYaw);
        mat4RotateZ(mWorld, mWorld, m.bank);
        mat4RotateX(mWorld, mWorld, m.pitch);
        mat4Scale(mWorld, mWorld, 1.15, 1.15, 1.15);
        engine.drawPBRMesh(labGlb.hound.groups.all, mWorld, {
          ...propOpts,
          hitFlash: m.flashT > 0 ? 0.38 : 0.0,
          outline: isAnime ? 0.022 : 0,
        });
      } else if (m.role === 'bastion' && labGlb.bastion) {
        drawLabArticulatedGLB(m, labGlb.bastion, 0.92, 2.15, [-0.99, 3.55, 0], [0.99, 3.55, 0], false);
      } else if (m.isBoss && m.bossType === 'crimson' && labGlb.warlord) {
        drawLabArticulatedGLB(m, labGlb.warlord, 0.95, 2.95, [-1.42, 4.82, 0], [1.42, 4.82, 0], false);
      }
    }
  }

  engine.beginMeshes();
  // 360° Distant Midnight Basalt Mountain & Ruined Wasteland Horizon Ring (eliminates flat board edge!)
  if (worldMeshes.horizonRing) {
    mat4Identity(mWorld);
    engine.drawMesh(worldMeshes.horizonRing, mWorld, { outline: 0 });
  }
  if (!envGlb.mesa) {
    for (const ms of MESAS) {
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, ms.x, 0, ms.z); mat4RotateY(mWorld, mWorld, ms.yaw);
      engine.drawMesh(worldMeshes[ms.mesh], mWorld, { outline: 0 });
    }
  }
  if (!envGlb.rock) {
    for (const rk of ROCK_PROPS) {
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, rk.x, 0, rk.z); mat4RotateY(mWorld, mWorld, rk.yaw);
      engine.drawMesh(worldMeshes[rk.mesh], mWorld, { outline: 0 });
    }
  }
  for (const wk of wreckages) {
    mat4Identity(mWorld); mat4Translate(mWorld, mWorld, wk.x, wk.y, wk.z); mat4RotateY(mWorld, mWorld, wk.yaw);
    engine.drawMesh(worldMeshes.mechWreckage, mWorld, { outline: 0 });
  }
  // Fallback Procedural Energy Barrels & Shield Pylons while GLB loads (<20ms)
  if (!labGlb.barrel) {
    for (const br of barrels) {
      if (!br.alive) continue;
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, br.x, br.y, br.z);
      const pulse = 0.85 + 0.15 * Math.sin(time * 5.2 + br.x);
      engine.drawMesh(worldMeshes.energyBarrel, mWorld, { tint: [1.15 * pulse, 0.85, 0.75], outline: 0.015 });
    }
  }
  if (!labGlb.pylon) {
    for (const py of pylons) {
      if (!py.alive) continue;
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, py.x, py.y, py.z);
      mat4RotateY(mWorld, mWorld, py.kind === 'shield_gen' ? time * 0.65 : 0);
      const tint = py.kind === 'shield_gen' ? [0.75, 1.15, 1.3] : [0.85, 0.95, 1.05];
      engine.drawMesh(worldMeshes.shieldPylon, mWorld, { tint, outline: 0.016 });
    }
  }
  // Emerald-Green Extraction Portal Gate!
  const curRoomRender = LABYRINTH_ROOMS[lab.roomId];
  if (curRoomRender && !curRoomRender.isBossRoom) {
    const egY = sampleGroundHeight(lab.exitX, lab.exitZ, 4);
    mat4Identity(mWorld); mat4Translate(mWorld, mWorld, lab.exitX, egY, lab.exitZ);
    const eTint = lab.exitOpen ? [0.45, 1.55, 1.05] : [0.35, 0.42, 0.48];
    engine.drawMesh(worldMeshes.extractionGate, mWorld, { tint: eTint, outline: 0.015 });
  }
  // Fallback Mechanical Hounds while GLB loads
  if (!labGlb.hound) {
    for (const m of mechs) {
      if (!m.alive || m.role !== 'hound') continue;
      mat4Identity(mWorld);
      mat4Translate(mWorld, mWorld, m.x, Math.max(0.05, m.y - 0.72), m.z);
      mat4RotateY(mWorld, mWorld, m.moveYaw);
      mat4RotateZ(mWorld, mWorld, m.bank);
      mat4RotateX(mWorld, mWorld, m.pitch);
      const hTint = m.flashT > 0 ? [1.6, 1.3, 1.2] : [1.0, 0.82, 0.82];
      engine.drawMesh(worldMeshes.skirmisherHound, mWorld, { tint: hTint, outline: 0.018 });
    }
  }
  for (const dr of drones) {
    mat4Identity(mPart); mat4Translate(mPart, mPart, dr.x, dr.y, dr.z); mat4RotateY(mPart, mPart, time * 4.5);
    const col = dr.team === 'player' ? [0.45, 0.92, 1.15] : [1.15, 0.42, 0.32];
    engine.drawMesh(worldMeshes.interceptDrone, mPart, { tint: col, outline: 0 });
  }
  // 3D Physical Ballistic Projectiles: Solid Dark Cannon Warheads, Pointed Rifle Bullets & Cruciform-Fin Missiles!
  for (const p of projectiles) {
    const yaw = Math.atan2(p.vx, p.vz);
    const hSpd = Math.hypot(p.vx, p.vz) || 1;
    const pitch = -Math.atan2(p.vy, hSpd);
    mat4Identity(mPart);
    mat4Translate(mPart, mPart, p.x, p.y, p.z);
    mat4RotateY(mPart, mPart, yaw);
    mat4RotateX(mPart, mPart, pitch);
    if (p.kind === 'phoenix_feather' && worldMeshes.phoenixFeather) {
      mat4RotateZ(mPart, mPart, (p.spin || 0) + time * 7.5);
      engine.drawMesh(worldMeshes.phoenixFeather, mPart, { outline: 0 });
    } else if (p.kind === 'he' && worldMeshes.cannonShell) {
      engine.drawMesh(worldMeshes.cannonShell, mPart, { outline: 0.014 });
    } else if (worldMeshes.rifleBullet) {
      engine.drawMesh(worldMeshes.rifleBullet, mPart, { outline: 0 });
    }
  }
  if (worldMeshes.tacticalMissile) {
    for (const ms of missiles) {
      const yaw = Math.atan2(ms.vx, ms.vz);
      const hSpd = Math.hypot(ms.vx, ms.vz) || 1;
      const pitch = -Math.atan2(ms.vy, hSpd);
      mat4Identity(mPart);
      mat4Translate(mPart, mPart, ms.x, ms.y, ms.z);
      mat4RotateY(mPart, mPart, yaw);
      mat4RotateX(mPart, mPart, pitch);
      engine.drawMesh(worldMeshes.tacticalMissile, mPart, { outline: 0.012 });
    }
  }
  if (assets.armorShard) {
    for (const d of debris) {
      const fade = Math.min(1, (d.life / d.maxLife) * 2.5);
      const sc = d.scale * (0.45 + 0.55 * fade);
      mat4Identity(mPart);
      mat4Translate(mPart, mPart, d.x, d.y, d.z);
      mat4RotateY(mPart, mPart, d.ry);
      mat4RotateX(mPart, mPart, d.rx);
      mat4RotateZ(mPart, mPart, d.rz);
      mat4Scale(mPart, mPart, sc, sc, sc);
      engine.drawMesh(assets.armorShard, mPart, { tint: d.tint, outline: 0.015 });
    }
  }
  if (modularReady) {
    for (const m of mechs) {
      if (!m.alive) continue;
      if (m.role === 'hound' || (m.role === 'bastion' && labGlb.bastion) || (m.isBoss && m.bossType === 'crimson' && labGlb.warlord)) continue;
      drawMechGLB(m);
    }
  }

  // 2. SNAPSHOT OPAQUE SCENE DEPTH (Zero-feedback-loop blit for AAA Depth-Softened Volumetric Smoke & Fire!)
  if (settings.aaaVolumetricVfx) engine.snapshotDepth();

  // 2.5 Translucent 3D Holographic Mecha Afterimages (Flash-Step & Phantom Execution!)
  if (modularReady && afterimages.length > 0) {
    for (const g of afterimages) {
      const k = g.life / Math.max(0.01, g.maxLife);
      const p = g.pose;
      const glbScale = 0.85 * g.scale;
      mat4Identity(mRoot);
      mat4Translate(mRoot, mRoot, g.x, Math.max(0.04, g.y - 0.72 + (p ? p.yOff : 0)), g.z);
      mat4RotateY(mRoot, mRoot, g.moveYaw);
      mat4RotateZ(mRoot, mRoot, g.bank + (p ? p.bodyBank : 0));
      mat4RotateX(mRoot, mRoot, g.pitch + (p ? p.bodyPitch : 0));
      mat4Scale(mRoot, mRoot, glbScale, glbScale, glbScale);
      const tTwist = wrapAngle(g.aimYaw - g.moveYaw) + (p ? p.torsoYaw : 0);
      mat4Translate(mTorso, mRoot, 0, 1.42, -0.03);
      mat4RotateY(mTorso, mTorso, tTwist);
      mat4Translate(mTorso, mTorso, 0, -1.42, 0.03);
      hqRenderer.drawHQMecha(
        engine, assets, mRoot, mTorso, g.loadout?.build, g.loadout?.colors,
        {
          legAngWpn: p ? p.legAngWpn : 0.45,
          legAngShd: p ? p.legAngShd : 0.25,
          kneeAngWpn: p?.kneeAngWpn ?? 0.55,
          kneeAngShd: p?.kneeAngShd ?? 0.45,
          legSplay: p ? p.legSplay : 0.16,
          wingFlare: 0.14 + ((g.wingOpen || 0.5) + (p ? p.wingBoost : 0)) * 0.48,
          armPitch: p ? p.armPitch : -0.35,
          armYaw: p ? p.armYaw : -0.15,
          armRoll: p ? p.armRoll : 0,
          wristYaw: p ? p.wristYaw : 0,
          wristPitch: p ? p.wristPitch : 0,
          shPitch: p ? p.shPitch : 0.35,
          shYaw: p ? p.shYaw : 0.35,
          shRoll: p ? p.shRoll : 0,
          weaponOverride: g.activeWpnId,
        },
        { alpha: k * 0.52, ghostTint: g.tint, showHolsters: false }
      );
    }
  }

  // 3. Soft Contact Shadows beneath mechs (projects onto Mesa top OR ground!)
  engine.fxReset();
  for (const m of mechs) {
    if (!m.alive) continue;
    const gY = sampleGroundHeight(m.x, m.z, m.y);
    pushGroundQuad(m.x, gY + 0.08, m.z, 1.85, 0.01, 0.015, 0.02, 0.62);
  }
  engine.fxFlush(vpMat, 1, false);

  // 4.0 Continuous Smooth Smoke Ribbons (Heavy Cannon Solid Off-White Smoke Ribbon + Missile Exhaust Ribbons!)
  engine.fxReset();
  for (const p of projectiles) {
    if (p.kind === 'he' && p.trail && p.trail.length >= 2) {
      pushRibbon(p.trail, 0.86, 0.90, 0.96, 0.82, 0.23);
    }
  }
  for (const ms of missiles) {
    if (ms.trail && ms.trail.length >= 2) {
      pushRibbon(ms.trail, ms.col[0] * 0.92, ms.col[1] * 0.92, ms.col[2] * 0.92, 0.52, 0.34);
    }
  }
  engine.fxFlush(vpMat, 0, false);

  // 4. AAA LIT VOLUMETRIC FBM SMOKE, DESERT DUST, SEAMLESS MISSILE SMOKE & WRECKAGE SOOT PLUMES!
  // Back-to-front depth sort for rich cinematic overlap
  smokes.sort((a, b) => {
    const da = (a.x - cam.pos[0]) ** 2 + (a.y - cam.pos[1]) ** 2 + (a.z - cam.pos[2]) ** 2;
    const db = (b.x - cam.pos[0]) ** 2 + (b.y - cam.pos[1]) ** 2 + (b.z - cam.pos[2]) ** 2;
    return db - da;
  });
  engine.fxReset();
  const smokeMode = settings.aaaVolumetricVfx ? 3 : 1;
  for (const p of smokes) {
    const k = p.life / p.maxLife;
    const fade = Math.min(1, (1 - k) * 6.0) * Math.pow(k, 0.72);
    pushCamBillboard(p.x, p.y, p.z, p.size, p.r, p.g, p.b, p.alpha * fade, settings.aaaVolumetricVfx ? p.seed : -1);
  }
  engine.fxFlush(vpMat, smokeMode, false, { time, softDepth: settings.aaaVolumetricVfx });

  // 5. AAA BLACKBODY VOLUMETRIC FIREBALLS (White-hot -> Blazing Orange -> Dark Soot Edge!)
  engine.fxReset();
  if (settings.aaaVolumetricVfx) {
    for (const fb of fireballs) {
      const k = fb.life / fb.maxLife;
      pushCamBillboard(fb.x, fb.y, fb.z, fb.size, fb.r, fb.g, fb.b, clamp(k * 1.15, 0, 1), fb.seed);
    }
    engine.fxFlush(vpMat, 4, false, { time, softDepth: true });
  } else {
    for (const fb of fireballs) {
      const k = fb.life / fb.maxLife;
      pushCamBillboard(fb.x, fb.y, fb.z, fb.size, 2.8 * k, 1.1 * k * k, 0.25 * k, k * 0.9, -1);
    }
    // C1 Sky Runways: Red Solid Hot Line (fire centerline) + Blue Segmented Arrows (safe slipstream launch runway!)
  if (c1SkyRunwayOn && skyRunways.length > 0) {
    for (const rw of skyRunways) {
      const fade = clamp(rw.life / Math.max(0.01, rw.maxLife), 0, 1);
      const gy = rw.y + 0.22;
      // 1) Red solid hot dive centerline
      pushRibbon([
        { x: rw.hotSx, y: gy, z: rw.hotSz, w: 0.42 },
        { x: rw.hotEx, y: gy, z: rw.hotEz, w: 0.42 },
      ], 3.4, 0.28, 0.16, 0.85 * fade, 0.36, true);
      // 2) Blue segmented directional chevron arrows on safe offset corridor
      const segCnt = 4;
      const px = rw.dirZ, pz = -rw.dirX;
      const aCol = rw.used ? [0.45, 0.65, 0.80] : [0.22, 2.35, 3.4];
      const aAlpha = (rw.used ? 0.25 : 0.92) * fade;
      for (let i = 0; i < segCnt; i++) {
        const t0 = (i + 0.15) / segCnt;
        const cx = rw.sx + (rw.ex - rw.sx) * t0;
        const cz = rw.sz + (rw.ez - rw.sz) * t0;
        const tipX = cx + rw.dirX * 1.45, tipZ = cz + rw.dirZ * 1.45;
        const wingL = { x: cx - px * 1.15, y: gy + 0.08, z: cz - pz * 1.15, w: 0.24 };
        const tip = { x: tipX, y: gy + 0.14, z: tipZ, w: 0.28 };
        const wingR = { x: cx + px * 1.15, y: gy + 0.08, z: cz + pz * 1.15, w: 0.24 };
        pushRibbon([wingL, tip, wingR], aCol[0], aCol[1], aCol[2], aAlpha, 0.26, true);
      }
    }
  }
  engine.fxFlush(vpMat, 1, true);
  }

  // 6. Tapered Ballistic Bullet Speed Wakes (NO uniform laser-beam sticks!) & Slashes
  engine.fxReset();
  for (const p of projectiles) {
    if (p.kind === 'he') continue; // Heavy Cannon uses solid 3D warhead + continuous white smoke ribbon + warm halo!
    if (p.kind === 'phoenix_feather' && p.trail && p.trail.length >= 2) {
      // Blazing molten-gold -> crimson dual-layer Star-Phoenix feather ribbon wake!
      pushRibbon(p.trail, 3.2, 0.68, 0.16, 0.86, 0.36);
      pushRibbon(p.trail, 3.6, 2.45, 0.92, 0.94, 0.12);
    } else if (p.trail && p.trail.length >= 2) {
      // Tapered razor-thin white-gold speed wake: sharp at bullet tail, fading to hair-thin zero at end!
      pushRibbon(p.trail, p.col[0] * 0.95, p.col[1] * 0.92, p.col[2] * 0.85, 0.78, 0.085);
    } else {
      const sp = Math.hypot(p.vx, p.vy, p.vz) || 1;
      const bx = p.x - (p.vx / sp) * 1.4, by = p.y - (p.vy / sp) * 1.4, bz = p.z - (p.vz / sp) * 1.4;
      pushBeamQuad(bx, by, bz, p.x, p.y, p.z, 0.075, p.col[0], p.col[1], p.col[2], 0.75);
    }
  }
  for (const s of slashes) {
    const u = 1 - s.life / s.maxLife, alpha = (1 - u * u) * 0.72;
    const cR = s.col[0] * 0.68, cG = s.col[1] * 0.68, cB = s.col[2] * 0.68;
    const sW = s.width * 0.58, sCore = s.coreW * 0.45;
    if (s.shape === 'thrust') {
      // Crisp Sleek Piercing Lance Needle + Fine Sonic Chevrons
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
      const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
      const len = s.len * (0.45 + 0.62 * Math.min(1, u * 2.3));
      const x1 = s.x + fx * len, z1 = s.z + fz * len;
      pushBeamQuad(s.x, s.y, s.z, x1, s.y, z1, sW * (1.0 - u * 0.58), cR, cG, cB, alpha);
      pushBeamQuad(s.x, s.y + 0.06, s.z, x1, s.y + 0.06, z1, sCore * (1.0 - u * 0.48), 2.1, 2.05, 2.05, alpha);
      for (const frac of [0.38, 0.74]) {
        const cx = s.x + fx * len * frac, cz = s.z + fz * len * frac;
        const spread = (0.95 + u * 0.95) * (frac > 0.5 ? 1.0 : 0.72);
        const back = spread * 1.35;
        pushBeamQuad(cx, s.y + 0.05, cz, cx - fx * back + rx * spread, s.y + 0.05, cz - fz * back + rz * spread, sW * 0.32, cR, cG, cB, alpha * 0.72);
        pushBeamQuad(cx, s.y + 0.05, cz, cx - fx * back - rx * spread, s.y + 0.05, cz - fz * back - rz * spread, sW * 0.32, cR, cG, cB, alpha * 0.72);
      }
    } else if (s.shape === 'vertical') {
      // Razor-Clean 3D Vertical Overhead Crescent Sword-Curtain (slim & translucent so Boss stays crystal-clear!)
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
      const segs = 28;
      const rad = s.radius * (0.82 + 0.24 * u);
      const a0 = -0.35, a1 = 1.66;
      const ptsO = [], ptsI = [], ptsC = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const ang = a0 + (a1 - a0) * t;
        const sinA = Math.sin(ang), cosA = Math.cos(ang);
        const taper = Math.pow(Math.sin(t * Math.PI), 0.80);
        const w = sW * 1.08 * taper;
        const rIn = Math.max(0.35, rad - w);
        const rMid = Math.max(0.35, rad - sCore * 0.85 * taper);
        ptsO.push([s.x + fx * sinA * rad, Math.max(0.18, s.y + cosA * rad), s.z + fz * sinA * rad]);
        ptsI.push([s.x + fx * sinA * rIn, Math.max(0.18, s.y + cosA * rIn), s.z + fz * sinA * rIn]);
        ptsC.push([s.x + fx * sinA * rMid, Math.max(0.22, s.y + cosA * rMid), s.z + fz * sinA * rMid]);
      }
      for (let i = 1; i <= segs; i++) {
        const tA = Math.sin(((i - 0.5) / segs) * Math.PI);
        engine.fxQuad(ptsI[i - 1], ptsI[i], ptsO[i], ptsO[i - 1], cR, cG, cB, alpha * (0.30 + 0.62 * tA));
        engine.fxQuad(ptsC[i - 1], ptsC[i], ptsO[i], ptsO[i - 1], 2.15, 2.1, 2.05, alpha * (0.40 + 0.50 * tA));
      }
      const fy = Math.max(0.22, s.y - 0.92);
      const crackPts = [], crackCore = [];
      const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const dist = (t - 0.08) * rad * 1.22;
        const jag = (i > 0 && i < 12) ? Math.sin(i * 2.5 + s.yaw) * 0.13 : 0;
        const taper = Math.pow(Math.sin(t * Math.PI), 0.85);
        crackPts.push({ x: s.x + fx * dist + rx * jag, y: fy, z: s.z + fz * dist + rz * jag, w: 0.44 * taper });
        crackCore.push({ x: s.x + fx * dist + rx * jag, y: fy + 0.04, z: s.z + fz * dist + rz * jag, w: 0.12 * taper });
      }
      pushRibbon(crackPts, cR, cG, cB, alpha * 0.78, 0.44, true);
      pushRibbon(crackCore, 2.2, 2.15, 2.1, alpha * 0.85, 0.12, true);
    } else {
      const segs = s.span > 5 ? 30 : 20;
      const a0 = s.yaw - s.span * 0.5 * s.sweepDir, a1 = s.yaw + s.span * 0.5 * s.sweepDir, rad = s.radius * (0.84 + 0.18 * u);
      const ptsO = [], ptsC = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, a = a0 + (a1 - a0) * t, taper = s.span > 5 ? 0.50 + 0.50 * Math.sin(t * Math.PI) : Math.sin(t * Math.PI);
        const relA = (t - 0.5) * s.span * s.sweepDir;
        const sy = Math.max(0.28, s.y + (s.tilt ? Math.sin(relA) * rad * s.tilt : 0));
        ptsO.push({ x: s.x + Math.sin(a) * rad, y: sy, z: s.z + Math.cos(a) * rad, w: sW * taper });
        ptsC.push({ x: s.x + Math.sin(a) * rad, y: sy + 0.08, z: s.z + Math.cos(a) * rad, w: sCore * taper });
      }
      pushRibbon(ptsO, cR, cG, cB, alpha, sW);
      pushRibbon(ptsC, 2.1, 2.05, 2.1, alpha, sCore);
    }
  }
  // FLYING 3D ELEMENTAL SWORD-QI WAVES (Sleek Razor Crest & Crisp Translucent Iaido Crescent!)
  for (const sw of swordWaves) {
    const k = clamp(sw.life / Math.max(0.01, sw.maxLife), 0, 1);
    const alpha = Math.min(1, k * 2.2) * 0.78;
    const wR = sw.col[0] * 0.70, wG = sw.col[1] * 0.70, wB = sw.col[2] * 0.70;
    const fx = Math.sin(sw.yaw), fz = Math.cos(sw.yaw);
    if (sw.kind === 'fissure') {
      const segs = 20;
      const h = sw.height * (0.68 + 0.28 * (1 - k));
      const ptsO = [], ptsI = [], ptsC = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const ang = -0.30 + t * 1.90;
        const forwardOff = Math.sin(ang) * h * 0.92;
        const yPos = Math.max(0.18, sw.y - 0.95 + Math.cos(ang - 0.35) * h);
        const thick = 0.96 * Math.pow(Math.sin(t * Math.PI), 0.80);
        ptsO.push([sw.x + fx * forwardOff, yPos, sw.z + fz * forwardOff]);
        ptsI.push([sw.x + fx * (forwardOff - thick), Math.max(0.18, yPos - thick * 0.3), sw.z + fz * (forwardOff - thick)]);
        ptsC.push([sw.x + fx * (forwardOff - thick * 0.32), yPos, sw.z + fz * (forwardOff - thick * 0.32)]);
      }
      for (let i = 1; i <= segs; i++) {
        const tA = Math.sin(((i - 0.5) / segs) * Math.PI);
        engine.fxQuad(ptsI[i - 1], ptsI[i], ptsO[i], ptsO[i - 1], wR, wG, wB, alpha * (0.30 + 0.62 * tA));
        engine.fxQuad(ptsC[i - 1], ptsC[i], ptsO[i], ptsO[i - 1], 2.15, 2.1, 2.05, alpha * (0.40 + 0.50 * tA));
      }
      const wy = Math.max(0.20, sw.y - 0.92);
      const wakeO = [], wakeC = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const dOff = -4.6 + t * 6.0;
        const tap = Math.pow(Math.sin(t * Math.PI), 0.85);
        wakeO.push({ x: sw.x + fx * dOff, y: wy, z: sw.z + fz * dOff, w: 0.42 * tap });
        wakeC.push({ x: sw.x + fx * dOff, y: wy + 0.04, z: sw.z + fz * dOff, w: 0.12 * tap });
      }
      pushRibbon(wakeO, wR, wG, wB, alpha * 0.78, 0.42, true);
      pushRibbon(wakeC, 2.2, 2.15, 2.1, alpha * 0.85, 0.12, true);
    } else {
      const segs = 22;
      const rx = Math.cos(sw.yaw), rz = -Math.sin(sw.yaw);
      const halfW = sw.width * 0.45 * (0.88 + 0.22 * (1 - k));
      const bow = halfW * 0.42;
      const ptsO = [], ptsC = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const sPos = (t - 0.5) * 2;
        const curve = (1 - sPos * sPos) * bow;
        const taper = Math.pow(Math.sin(t * Math.PI), 0.82);
        const px = sw.x + rx * sPos * halfW + fx * curve;
        const pz = sw.z + rz * sPos * halfW + fz * curve;
        ptsO.push({ x: px, y: sw.y, z: pz, w: 0.88 * taper });
        ptsC.push({ x: px, y: sw.y + 0.08, z: pz, w: 0.24 * taper });
      }
      pushRibbon(ptsO, wR, wG, wB, alpha, 0.88, true);
      pushRibbon(ptsC, 2.2, 2.15, 2.1, alpha, 0.24, true);
    }
  }
  // BOSS TELEGRAPH RED LASER SIGHT, BLACKGOLD COVER-BLOCKED SWEEP BEAM & ACTIVE MEGA PARTICLE BEAMS!
  for (const m of mechs) {
    if (!m.alive || (!m.isBoss && !m.isBossPilot)) continue;
    if (m.bossAct === 'sniper_charge') {
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw);
      const sx = m.x + fx * 1.5, sy = m.y + 1.45, sz = m.z + fz * 1.5;
      const lockedOn = u >= 0.65;
      const blink = lockedOn ? (Math.sin(time * 48) > 0 ? 1.0 : 0.45) : 0.85;
      const wLaser = lockedOn ? 0.24 : 0.12 + u * 0.08;
      pushBeamQuad(sx, sy, sz, sx + fx * 72, sy, sz + fz * 72, wLaser, 3.2, 0.22, 0.16, blink * 0.92);
      if (lockedOn) pushBeamQuad(sx, sy + 0.02, sz, sx + fx * 72, sy + 0.02, sz + fz * 72, 0.08, 3.2, 2.2, 1.8, blink);
    } else if (m.bossAct === 'bg_sweep_beam') {
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const curYaw = u < 0.32 ? m.sweepYaw0 : m.bossActYaw;
      const pitch = m.sweepPitch || 0;
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const dx = Math.sin(curYaw) * cp, dy = sp, dz = Math.cos(curYaw) * cp;
      const sx = m.x + dx * 1.4, sy = m.y + 1.55, sz = m.z + dz * 1.4;
      const ray = castBossCoverRay3D(sx, sy, sz, dx, dy, dz, 72);
      if (u < 0.32) {
        const blink = Math.sin(time * 45) > 0 ? 0.95 : 0.45;
        pushBeamQuad(sx, sy, sz, ray.ex, ray.ey, ray.ez, 0.20, 3.2, 2.25, 0.35, blink);
      } else {
        pushBeamQuad(sx, sy, sz, ray.ex, ray.ey, ray.ez, 1.35, 2.85, 1.85, 0.28, 0.90);
        pushBeamQuad(sx, sy + 0.03, sz, ray.ex, ray.ey + 0.03, ray.ez, 0.45, 3.4, 3.1, 2.1, 0.98);
        if (ray.blocked) {
          pushBeamQuad(ray.ex - 0.85, ray.ey, ray.ez, ray.ex + 0.85, ray.ey, ray.ez, 0.90, 3.4, 2.4, 0.65, 0.95);
        }
      }
    } else if ((m.bossAct === 'bg_blink_iaido' || m.bossAct === 'bg_double_iaido') && !m.blinkDone && m.blinkTo) {
      // Destination Golden Slash Warning Line (so player reads the incoming blink path & slash vector!)
      const [tx, ty, tz] = m.blinkTo;
      const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw);
      const blink = Math.sin(time * 52) > 0 ? 0.92 : 0.48;
      pushBeamQuad(tx, ty + 1.4, tz, tx + fx * 9.0, ty + 1.4, tz + fz * 9.0, 0.22, 3.4, 2.45, 0.48, blink);
      if (m.blinkStyle === 'warp_rift') {
        // Sleek tapered golden spatial rift needle (zero boxy square!)
        pushBeamQuad(tx, ty + 0.1, tz, tx, ty + 4.8, tz, 0.34 * blink, 3.2, 2.25, 0.42, 0.72 * blink);
        pushBeamQuad(tx, ty + 0.1, tz, tx, ty + 4.4, tz, 0.12 * blink, 3.6, 3.4, 2.5, 0.92 * blink);
      }
    } else if (m.bossAct === 'phoenix_dive') {
      // STAR PHOENIX BLAZING DIVE SHOCK-CONE + TWIN WINGTIP PLASMA FIRE RIBBONS!
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const diveStart = m.diveChase ? 0.42 : 0.34;
      if (u >= diveStart) {
        const fx = Math.sin(m.bossActYaw), fz = Math.cos(m.bossActYaw);
        const rx = Math.cos(m.bossActYaw), rz = -Math.sin(m.bossActYaw);
        const tipX = m.x + fx * 3.4, tipY = m.y + 1.35, tipZ = m.z + fz * 3.4;
        // 6 radial swept fiery shock-cone ribs enveloping Phoenix's supersonic dive!
        for (let r = 0; r < 6; r++) {
          const ang = (r / 6) * Math.PI * 2 + time * 14;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const bx = m.x - fx * 3.2 + rx * ca * 2.5;
          const by = m.y + 1.35 + sa * 2.1;
          const bz = m.z - fz * 3.2 + rz * ca * 2.5;
          pushBeamQuad(tipX, tipY, tipZ, bx, by, bz, 0.34, 3.3, 0.82, 0.16, 0.76);
          pushBeamQuad(tipX, tipY, tipZ, bx, by, bz, 0.12, 3.6, 2.55, 0.95, 0.88);
        }
      }
      if (m.wingTrailL && m.wingTrailL.length >= 2) {
        pushRibbon(m.wingTrailL, 3.3, 0.75, 0.16, 0.85, 0.50);
        pushRibbon(m.wingTrailL, 3.6, 2.4, 0.82, 0.90, 0.18);
      }
      if (m.wingTrailR && m.wingTrailR.length >= 2) {
        pushRibbon(m.wingTrailR, 3.3, 0.75, 0.16, 0.85, 0.50);
        pushRibbon(m.wingTrailR, 3.6, 2.4, 0.82, 0.90, 0.18);
      }
    } else if (m.bossAct === 'boss_repulse') {
      // Exact safety-boundary perimeter ring matching getBossRepulseSafeRadius(player.radius)!
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const safeR = getBossRepulseSafeRadius(player?.radius ?? 1.35);
      const gY = sampleGroundHeight(m.x, m.z, 12) + 0.18;
      const pulse = 0.78 + 0.22 * Math.sin(time * 42);
      const segs = 40;
      const safeRing = [];
      const expandR = 1.5 + u * (safeR - 1.5);
      const waveRing = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        safeRing.push({ x: m.x + ca * safeR, y: gY, z: m.z + sa * safeR, w: 0.34 });
        waveRing.push({ x: m.x + ca * expandR, y: gY + 0.04, z: m.z + sa * expandR, w: 0.24 });
      }
      pushRibbon(safeRing, 3.5, 0.24, 0.16, 0.92 * pulse, 0.34, true);
      pushRibbon(waveRing, 3.6, 0.95, 0.32, 0.85, 0.22, true);
    } else if (m.bossAct === 'phoenix_corona_charge') {
      // STAR PHOENIX 3D COUNTER-ROTATING SOLAR CORONA RINGS + 8 CONVERGING ENERGY STREAMS!
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const cx = m.x, cy = m.y + 1.55, cz = m.z;
      const rad1 = 4.2 - u * 1.1 + Math.sin(time * 18) * 0.25;
      const rad2 = 5.4 - u * 1.4 + Math.cos(time * 15) * 0.28;
      const segs = 24;
      const ring1 = [], ring2 = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2 + time * 4.2;
        const a2 = -(i / segs) * Math.PI * 2 - time * 3.1;
        ring1.push({ x: cx + Math.cos(a) * rad1, y: cy + Math.sin(a) * rad1 * 0.48, z: cz + Math.sin(a) * rad1 * 0.88, w: 0.28 + u * 0.16 });
        ring2.push({ x: cx + Math.cos(a2) * rad2 * 0.88, y: cy - Math.sin(a2) * rad2 * 0.52, z: cz + Math.sin(a2) * rad2, w: 0.24 + u * 0.14 });
      }
      pushRibbon(ring1, 3.5, 1.35, 0.22, 0.88, 0.34, true);
      pushRibbon(ring1, 3.6, 2.85, 1.35, 0.95, 0.12, true);
      pushRibbon(ring2, 3.2, 0.55, 0.16, 0.78, 0.28, true);
      // 8 inward-streaming solar energy rays converging into the exposed weakpoint core!
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + time * 1.6;
        const elev = ((k % 3) - 1) * 0.45;
        const phase = (time * 2.8 + k * 0.37) % 1.0;
        const rFar = 10.5 * (1 - phase * 0.72);
        const rNear = Math.max(0.6, rFar - 3.6);
        const x0 = cx + Math.cos(a) * Math.cos(elev) * rFar;
        const y0 = cy + Math.sin(elev) * rFar;
        const z0 = cz + Math.sin(a) * Math.cos(elev) * rFar;
        const x1 = cx + Math.cos(a) * Math.cos(elev) * rNear;
        const y1 = cy + Math.sin(elev) * rNear;
        const z1 = cz + Math.sin(a) * Math.cos(elev) * rNear;
        pushBeamQuad(x0, y0, z0, x1, y1, z1, 0.18, 3.5, 1.65, 0.35, 0.82 * (1 - phase * 0.4));
      }
    }
  }
  // STAR PHOENIX 3D HELICAL SWIRLING FLAME VORTEX PILLARS (replaces flat quads with true 360° 3D spiral flame ribbons!)
  for (const fz of fireZones) {
    const fade = clamp(fz.life / Math.min(1.0, fz.maxLife), 0, 1);
    const pH = (fz.pillarH || 5.5) * (0.88 + 0.12 * Math.sin(time * 14 + fz.x));
    const baseR = fz.r * 0.52;
    const segs = 14;
    const spiralA = [], spiralB = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const taper = (1 - t * 0.52) * Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.55);
      const r = baseR * (1 - t * 0.45);
      const angA = t * Math.PI * 3.4 - time * 9.5 + fz.x;
      const angB = angA + Math.PI;
      const py = fz.y + 0.15 + t * pH;
      spiralA.push({ x: fz.x + Math.cos(angA) * r, y: py, z: fz.z + Math.sin(angA) * r, w: 0.72 * taper });
      spiralB.push({ x: fz.x + Math.cos(angB) * r * 0.65, y: py, z: fz.z + Math.sin(angB) * r * 0.65, w: 0.42 * taper });
    }
    pushRibbon(spiralA, 3.2, 0.65, 0.14, 0.76 * fade, 0.72, true);
    pushRibbon(spiralB, 3.6, 2.05, 0.48, 0.84 * fade, 0.42, true);
  }
  for (const bm of bossBeams) {
    const k = bm.life / bm.maxLife;
    pushBeamQuad(bm.x0, bm.y0, bm.z0, bm.x1, bm.y1, bm.z1, bm.width * (0.6 + 0.6 * k), 3.2, 0.32, 0.18, k * 0.95);
    pushBeamQuad(bm.x0, bm.y0 + 0.04, bm.z0, bm.x1, bm.y1 + 0.04, bm.z1, bm.width * 0.38 * k, 3.2, 2.7, 2.1, k);
  }
  // REAL-TIME 3D SWORD-BLADE SWEPT RIBBON TRAILS (directly attached to moving sword base->tip!)
  for (const m of mechs) {
    if (!m.bladeTrail || m.bladeTrail.length < 2) continue;
    const pts = m.bladeTrail;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      if (Math.hypot(p1.tip[0] - p0.tip[0], p1.tip[1] - p0.tip[1], p1.tip[2] - p0.tip[2]) > 6.5) continue;
      const k = clamp(p1.life / Math.max(0.01, p1.maxLife), 0, 1);
      const aOuter = k * k * 0.78;
      engine.fxQuad(
        p0.base, p1.base, p1.tip, p0.tip,
        p1.col[0], p1.col[1], p1.col[2], aOuter
      );
      const m0 = [p0.base[0] * 0.28 + p0.tip[0] * 0.72, p0.base[1] * 0.28 + p0.tip[1] * 0.72, p0.base[2] * 0.28 + p0.tip[2] * 0.72];
      const m1 = [p1.base[0] * 0.28 + p1.tip[0] * 0.72, p1.base[1] * 0.28 + p1.tip[1] * 0.72, p1.base[2] * 0.28 + p1.tip[2] * 0.72];
      engine.fxQuad(m0, m1, p1.tip, p0.tip, 3.4, 3.2, 3.0, k * 0.92);
    }
  }
  // RAZOR-SHARP ANIME DIRECTIONAL HIT-CROSS FLASHES (× impact glint at exact melee blade contact!)
  for (const hc of hitCrosses) {
    const k = clamp(hc.life / Math.max(0.01, hc.maxLife), 0, 1);
    const ext = hc.size * (0.65 + (1 - k) * 0.75);
    const w = 0.16 * k;
    const fx = Math.sin(hc.yaw), fz = Math.cos(hc.yaw);
    const rx = Math.cos(hc.yaw), rz = -Math.sin(hc.yaw);
    const ax0 = hc.x - rx * ext * 0.75 - fx * 0.2, ay0 = hc.y + ext * 0.65, az0 = hc.z - rz * ext * 0.75 - fz * 0.2;
    const ax1 = hc.x + rx * ext * 0.75 + fx * 0.2, ay1 = hc.y - ext * 0.65, az1 = hc.z + rz * ext * 0.75 + fz * 0.2;
    pushBeamQuad(ax0, ay0, az0, ax1, ay1, az1, w * 2.2, hc.col[0], hc.col[1], hc.col[2], k * 0.85);
    pushBeamQuad(ax0, ay0, az0, ax1, ay1, az1, w * 0.75, 3.6, 3.5, 3.4, k);
    const bx0 = hc.x - rx * ext * 0.55, by0 = hc.y - ext * 0.50, bz0 = hc.z - rz * ext * 0.55;
    const bx1 = hc.x + rx * ext * 0.55, by1 = hc.y + ext * 0.50, bz1 = hc.z + rz * ext * 0.55;
    pushBeamQuad(bx0, by0, bz0, bx1, by1, bz1, w * 1.6, hc.col[0], hc.col[1], hc.col[2], k * 0.75);
    pushBeamQuad(bx0, by0, bz0, bx1, by1, bz1, w * 0.55, 3.6, 3.5, 3.4, k * 0.95);
  }
  // 3D Jagged Lightning Arcs leaping along lightning melee slashes, sword-qi waves & chained impacts!
  for (const bt of arcBolts) {
    const a = clamp(bt.life / Math.max(0.01, bt.maxLife), 0, 1);
    const wO = 0.068, wC = 0.022;
    const ox = cam.up[0] * wO, oy = cam.up[1] * wO, oz = cam.up[2] * wO;
    const cx = cam.up[0] * wC, cy = cam.up[1] * wC, cz = cam.up[2] * wC;
    for (let i = 1; i < bt.pts.length; i++) {
      const p0 = bt.pts[i - 1], p1 = bt.pts[i];
      engine.fxQuad(
        [p0[0] - ox, p0[1] - oy, p0[2] - oz], [p1[0] - ox, p1[1] - oy, p1[2] - oz],
        [p1[0] + ox, p1[1] + oy, p1[2] + oz], [p0[0] + ox, p0[1] + oy, p0[2] + oz],
        bt.col[0], bt.col[1], bt.col[2], a * 0.85
      );
      engine.fxQuad(
        [p0[0] - cx, p0[1] - cy, p0[2] - cz], [p1[0] - cx, p1[1] - cy, p1[2] - cz],
        [p1[0] + cx, p1[1] + cy, p1[2] + cz], [p0[0] + cx, p0[1] + cy, p0[2] + cz],
        2.3, 2.3, 2.5, a * 0.92
      );
    }
  }
  // LEGENDARY WEAPON RADIANT HALO SHEATH IN COMBAT (Player + Ace Rival Bosses!)
  for (const m of mechs) {
    if (!m.alive || !m.handMat || !m.loadout?.colors?.weapon?.legendaryFx || !m.activeWpnId || m.activeWpnId === 'none') continue;
    const sp = SD_WEAPON_CATALOG[m.activeWpnId];
    const scZ = m.loadout.colors.weapon.scale ? m.loadout.colors.weapon.scale[2] : 1.0;
    const tipZ = (sp?.tipZ || 2.8) * scZ;
    const p0 = xformLocalPt(m.handMat, 0, 0, 0.25 * scZ);
    const p1 = xformLocalPt(m.handMat, 0, 0, tipZ * 1.04);
    const pulse = 0.85 + 0.20 * Math.sin(time * 5.8);
    const hCol = m.bossType === 'phoenix' ? [3.1, 1.05, 0.22] : m.bossType === 'blackgold' ? [2.85, 2.05, 0.35] : [0.28, 1.95, 3.10];
    pushBeamQuad(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.34 * pulse, hCol[0], hCol[1], hCol[2], 0.17);
  }
  // SHADOW SNIPER TACTICAL LASER SIGHT (Option A):
  // Only lights up while actively charging/aiming the Sniper Rifle, AND raycasts against MESAS & ROCK_PROPS so obstacles visibly block it!
  if (player && player.alive && player.sniperCharging &&
      SD_WEAPON_CATALOG[getWeaponIdForSlot(player, player.heldSlot)]?.family === 'sniper') {
    const lkTgt = getLockedTargetForPlayer();
    if (lkTgt && lkTgt.alive) {
      const [lx0, ly0, lz0] = player.muzzlePos || [player.x, player.y + 1.5, player.z];
      let lx1 = lkTgt.x, ly1 = lkTgt.y + (lkTgt.isBoss ? 2.55 : 1.15), lz1 = lkTgt.z;
      let blocked = false;
      const totalDist = Math.hypot(lx1 - lx0, ly1 - ly0, lz1 - lz0);
      const steps = Math.max(24, Math.min(120, Math.ceil(totalDist / 0.75)));
      for (let s = 1; s < steps; s++) {
        const u = s / steps;
        const rx = lx0 + (lx1 - lx0) * u;
        const ry = ly0 + (ly1 - ly0) * u;
        const rz = lz0 + (lz1 - lz0) * u;
        if (projectileHitsTerrain(rx, ry, rz).hit) {
          lx1 = rx; ly1 = ry; lz1 = rz; blocked = true; break;
        }
      }
      const ch = clamp(player.sniperCharge || 0.25, 0, 1);
      const wOuter = 0.20 - ch * 0.06; // Crisp visible outer laser aura (tightens as charge fills!)
      const wCore = 0.085 - ch * 0.025;
      const beamA = 0.62 + ch * 0.35;
      const rC = blocked ? 3.1 : 0.20, gC = blocked ? 0.55 : 2.85, bC = blocked ? 0.22 : 2.55;
      pushBeamQuad(lx0, ly0, lz0, lx1, ly1, lz1, wOuter, rC, gC, bC, beamA * 0.65);
      pushBeamQuad(lx0, ly0 + 0.02, lz0, lx1, ly1 + 0.02, lz1, wCore, blocked ? 3.2 : 1.5, blocked ? 1.8 : 3.2, blocked ? 0.9 : 3.0, beamA);
      // Bright cross-shaped laser impact dot at obstacle surface (amber-red if blocked) or target (emerald-white if clear)!
      const dR = blocked ? 0.52 : 0.38;
      pushBeamQuad(lx1 - dR, ly1, lz1, lx1 + dR, ly1, lz1, dR * 0.72, rC, gC, bC, 0.96);
      pushBeamQuad(lx1, ly1 - dR, lz1, lx1, ly1 + dR, lz1, dR * 0.72, rC, gC, bC, 0.96);
    }
  }
  // Enemy Drone 0.45s Thin Red Laser Sight Telegraph!
  for (const dr of drones) {
    if (dr.team !== 'enemy' || dr.aimT <= 0) continue;
    const blink = Math.sin(time * 42) > 0 ? 0.92 : 0.42;
    pushBeamQuad(dr.x, dr.y, dr.z, dr.aimTx, dr.aimTy, dr.aimTz, 0.08, 3.0, 0.20, 0.16, blink);
  }
  // Shield Generator Pylon Cyan Energy Tether Beams to Nearby Enemies!
  for (const py of pylons) {
    if (!py.alive || py.kind !== 'shield_gen') continue;
    for (const e of getEnemiesOf('player')) {
      if (e.maxShield > 0 && Math.hypot(e.x - py.x, e.z - py.z) < 36) {
        pushBeamQuad(py.x, py.y + 3.4, py.z, e.x, e.y + 1.4, e.z, 0.14, 0.28, 2.2, 2.8, 0.62);
      }
    }
  }
  // COLOSSAL VERTICAL SKY-TO-GROUND ORBITAL SATELLITE LASER (Tracking Sight + Instant-Kill Plasma Column!)
  if (lab.orbital.active) {
    const orb = lab.orbital;
    const ogY = sampleGroundHeight(orb.tx, orb.tz, 10);
    if (orb.phase === 'track' || orb.phase === 'lock') {
      const blink = orb.phase === 'lock' ? (Math.sin(time * 55) > 0 ? 1.0 : 0.45) : 0.80;
      const wSky = orb.phase === 'lock' ? 0.42 : 0.16;
      const rx = cam.right[0] * wSky, rz = cam.right[2] * wSky;
      engine.fxQuad(
        [orb.tx - rx, ogY, orb.tz - rz], [orb.tx + rx, ogY, orb.tz + rz],
        [orb.tx + rx, ogY + 90, orb.tz + rz], [orb.tx - rx, ogY + 90, orb.tz - rz],
        3.2, 0.22, 0.18, blink * 0.90
      );
    }
    if (orb.beamLife > 0) {
      const k = orb.beamLife / Math.max(0.01, orb.beamMax);
      const wOuter = (2.8 + 2.0 * k);
      const wCore = (1.1 + 0.9 * k);
      const rxO = cam.right[0] * wOuter, rzO = cam.right[2] * wOuter;
      const rxC = cam.right[0] * wCore, rzC = cam.right[2] * wCore;
      engine.fxQuad(
        [orb.tx - rxO, ogY, orb.tz - rzO], [orb.tx + rxO, ogY, orb.tz + rzO],
        [orb.tx + rxO, ogY + 92, orb.tz + rzO], [orb.tx - rxO, ogY + 92, orb.tz - rzO],
        3.2, 0.22, 0.18, k * 0.92
      );
      engine.fxQuad(
        [orb.tx - rxC, ogY, orb.tz - rzC], [orb.tx + rxC, ogY, orb.tz + rzC],
        [orb.tx + rxC, ogY + 92, orb.tz + rzC], [orb.tx - rxC, ogY + 92, orb.tz - rzC],
        3.2, 2.8, 2.4, k
      );
    }
  }
  engine.fxFlush(vpMat, 0, true);

  // 7. Crisp Missile Ignition Dots & Velocity-Stretched Metallic Ricochet Sparks!
  engine.fxReset();
  for (const sp of sparks) {
    if (!sp.streak) continue;
    const k = sp.life / sp.maxLife;
    const vLen = Math.hypot(sp.vx, sp.vy, sp.vz);
    if (vLen < 3.5) continue;
    const tail = Math.min(1.65, vLen * 0.045);
    const tx = sp.x - (sp.vx / vLen) * tail, ty = sp.y - (sp.vy / vLen) * tail, tz = sp.z - (sp.vz / vLen) * tail;
    pushBeamQuad(tx, ty, tz, sp.x, sp.y, sp.z, sp.size * 0.36, sp.r, sp.g, sp.b, k * 0.95);
  }
  engine.fxFlush(vpMat, 0, true);

  engine.fxReset();
  // Reference-Matched Warm Amber-Orange Glow Halo directly behind/around each dark Heavy Cannon warhead!
  for (const p of projectiles) {
    if (p.kind === 'he') {
      const sp = Math.hypot(p.vx, p.vy, p.vz) || 1;
      const hx = p.x - (p.vx / sp) * 0.25, hy = p.y - (p.vy / sp) * 0.25, hz = p.z - (p.vz / sp) * 0.25;
      pushCamBillboard(hx, hy, hz, 1.55, 1.75, 0.92, 0.28, 0.78, -1);
    }
  }
  for (const ms of missiles) {
    pushCamBillboard(ms.x, ms.y, ms.z, 0.62, 2.0, 1.15, 0.36, 0.92, -1);
  }
  for (const sp of sparks) {
    const k = sp.life / sp.maxLife;
    pushCamBillboard(sp.x, sp.y, sp.z, sp.streak ? sp.size * 0.65 : sp.size, sp.r, sp.g, sp.b, k, -1);
  }
  // Golden Parry-Glint Star above enemies in parryable melee windup + Star Phoenix Exposed Weakpoint Core!
  for (const m of mechs) {
    if (!m.alive) continue;
    if (m.parryWinT > 0 && m.staggeredT <= 0) {
      const parryBonus = lab.modules.defense >= 1 ? 0.06 : 0;
      const activeWin = (m.parryActiveWindow ?? 0.28) + parryBonus;
      const remT = m.bossAct ? m.bossActT : m.parryWinT;
      const gy = m.y + (m.isBoss ? 3.2 : 2.6);
      if (m.parryBurned) {
        // Early input burned parry eligibility for this swing -> dim red-grey warning
        pushCamBillboard(m.x, gy, m.z, 0.85, 1.4, 0.38, 0.28, 0.45, -1);
      } else if (remT <= activeWin) {
        // ACTIVE PARRY CLASH WINDOW -> blinding white-gold star flash!
        const gPulse = 2.15 + Math.sin(time * 58) * 0.45;
        pushCamBillboard(m.x, gy, m.z, gPulse, 3.6, 2.95, 0.82, 0.98, -1);
        pushCamBillboard(m.x, gy, m.z, gPulse * 0.48, 3.8, 3.7, 3.2, 1.0, -1);
      } else {
        // EARLY WINDUP TELEGRAPH -> compact warm amber charge orb (DO NOT press J yet!)
        const wPulse = 0.92 + Math.sin(time * 28) * 0.18;
        pushCamBillboard(m.x, gy, m.z, wPulse, 2.8, 0.95, 0.18, 0.82, -1);
      }
    }
    if ((m.isBoss || m.isBossPilot) && m.weakpointOpen) {
      const wPulse = 2.6 + Math.sin(time * 28) * 0.65;
      pushCamBillboard(m.x, m.y + 1.5, m.z, wPulse, 3.4, 1.85, 0.32, 0.92, -1);
      pushCamBillboard(m.x, m.y + 1.5, m.z, wPulse * 0.55, 3.6, 3.3, 2.4, 0.98, -1);
    }
  }
  // D1 Ghost Wingman 3D Visuals: Point A (Mesa) & Point B (Ground) capture rings + cyan ghost trajectory & orb!
  if (d1Active && d1Arena) {
    const drawNodeRing = (nx, nz, occupied, rCol) => {
      const ny = sampleGroundHeight(nx, nz, 12) + 0.22;
      const pts = [];
      const rad = D_GHOST_CFG.nodeRadius;
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        pts.push({ x: nx + Math.cos(a) * rad, y: ny, z: nz + Math.sin(a) * rad, w: occupied ? 0.36 : 0.22 });
      }
      pushRibbon(pts, occupied ? 0.45 : rCol[0], occupied ? 3.2 : rCol[1], occupied ? 1.45 : rCol[2], occupied ? 0.95 : 0.72, 0.28, true);
    };
    drawNodeRing(D_GHOST_CFG.pointA.x, D_GHOST_CFG.pointA.z, d1Arena.pointAOccupied, [0.35, 2.2, 3.4]);
    drawNodeRing(D_GHOST_CFG.pointB.x, D_GHOST_CFG.pointB.z, d1Arena.pointBOccupied, [3.2, 2.0, 0.45]);
    if (d1Arena.previousTrack && d1Arena.previousTrack.frames.length >= 2) {
      const trPts = [];
      const frames = d1Arena.previousTrack.frames;
      const step = Math.max(1, Math.floor(frames.length / 40));
      for (let i = 0; i < frames.length; i += step) {
        trPts.push({ x: frames[i].x, y: frames[i].y + 1.2, z: frames[i].z, w: 0.20 });
      }
      pushRibbon(trPts, 0.28, 2.2, 3.4, 0.52, 0.20, true);
    }
    const gs = d1Arena.ghostSample;
    if (gs && !gs.expired) {
      pushCamBillboard(gs.x, gs.y + 1.4, gs.z, 2.2, 0.35, 2.6, 3.6, 0.92, -1);
      pushCamBillboard(gs.x, gs.y + 1.4, gs.z, 1.0, 2.8, 3.4, 3.8, 0.98, -1);
    }
  }
  // C1 Sky Runways: Red Solid Hot Line (fire centerline) + Blue Segmented Arrows (safe slipstream launch runway!)
  if (c1SkyRunwayOn && skyRunways.length > 0) {
    for (const rw of skyRunways) {
      const fade = clamp(rw.life / Math.max(0.01, rw.maxLife), 0, 1);
      const gy = rw.y + 0.22;
      // 1) Red solid hot dive centerline
      pushRibbon([
        { x: rw.hotSx, y: gy, z: rw.hotSz, w: 0.42 },
        { x: rw.hotEx, y: gy, z: rw.hotEz, w: 0.42 },
      ], 3.4, 0.28, 0.16, 0.85 * fade, 0.36, true);
      // 2) Blue segmented directional chevron arrows on safe offset corridor
      const segCnt = 4;
      const px = rw.dirZ, pz = -rw.dirX;
      const aCol = rw.used ? [0.45, 0.65, 0.80] : [0.22, 2.35, 3.4];
      const aAlpha = (rw.used ? 0.25 : 0.92) * fade;
      for (let i = 0; i < segCnt; i++) {
        const t0 = (i + 0.15) / segCnt;
        const cx = rw.sx + (rw.ex - rw.sx) * t0;
        const cz = rw.sz + (rw.ez - rw.sz) * t0;
        const tipX = cx + rw.dirX * 1.45, tipZ = cz + rw.dirZ * 1.45;
        const wingL = { x: cx - px * 1.15, y: gy + 0.08, z: cz - pz * 1.15, w: 0.24 };
        const tip = { x: tipX, y: gy + 0.14, z: tipZ, w: 0.28 };
        const wingR = { x: cx + px * 1.15, y: gy + 0.08, z: cz + pz * 1.15, w: 0.24 };
        pushRibbon([wingL, tip, wingR], aCol[0], aCol[1], aCol[2], aAlpha, 0.26, true);
      }
    }
  }
  engine.fxFlush(vpMat, 1, true);

  // 7.5 Live 3D Elemental Weapon Auras (Fire Flames / Ice Frost Mist & Shards / 3D Lightning Arcs!)
  elemVfx.render(engine, vpMat, cam.right, cam.up, time);

  // 8. Restrained Razor-Sharp EMP & Blast Shockwave Rings (translucent so Boss & mechs stay 100% readable!)
  engine.fxReset();
  for (const r of rings) {
    if (!r.crispEmp) continue;
    const u = 1 - r.life / r.maxLife, rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
    const ra = r.alpha ?? 0.52;
    pushGroundQuad(r.x, r.y, r.z, rad, r.col[0] * 0.72, r.col[1] * 0.72, r.col[2] * 0.72, (1 - u * u) * ra);
  }
  // Boss Leap-Slam, Phoenix Corona & Burning Ground Fire Zones!
  for (const m of mechs) {
    if (!m.alive || (!m.isBoss && !m.isBossPilot)) continue;
    if (m.bossAct === 'leap_slam') {
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const gY = sampleGroundHeight(m.bossActTx, m.bossActTz, 12) + 0.14;
      const pulse = 0.65 + 0.35 * Math.sin(time * 36);
      pushGroundQuad(m.bossActTx, gY, m.bossActTz, 10.5, 2.4, 0.18, 0.14, 0.78 * pulse);
      pushGroundQuad(m.bossActTx, gY + 0.04, m.bossActTz, 1.5 + u * 9.0, 2.6, 0.58, 0.22, 0.72);
    } else if (m.bossAct === 'boss_repulse') {
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const safeR = getBossRepulseSafeRadius(player?.radius ?? 1.35);
      const gY = sampleGroundHeight(m.x, m.z, 12) + 0.14;
      const pulse = 0.72 + 0.28 * Math.sin(time * 42);
      // Soft ground fill strictly aligned to exact safeR (crisp perimeter ribbon drawn in pass 7)
      pushGroundQuad(m.x, gY, m.z, safeR, 2.6, 0.18, 0.12, 0.42 * pulse);
      pushGroundQuad(m.x, gY + 0.04, m.z, 1.5 + u * (safeR - 1.5), 3.2, 0.55, 0.22, 0.55);
    } else if (m.bossAct === 'phoenix_corona_charge') {
      const u = clamp(1 - m.bossActT / Math.max(0.01, m.bossActDur), 0, 1);
      const gY = sampleGroundHeight(m.x, m.z, 12) + 0.16;
      const pulse = 0.70 + 0.30 * Math.sin(time * 32);
      // Outer 34m falloff blast zone + Inner 10m lethal full-damage core ring!
      pushGroundQuad(m.x, gY, m.z, 34.0, 3.2, 0.48, 0.12, 0.64 * pulse);
      pushGroundQuad(m.x, gY + 0.03, m.z, 10.5, 3.5, 1.35, 0.22, 0.84 * pulse);
      pushGroundQuad(m.x, gY + 0.06, m.z, 3.0 + u * 31.0, 3.4, 1.55, 0.28, 0.68);
    } else if ((m.bossAct === 'bg_blink_iaido' || m.bossAct === 'bg_double_iaido') && !m.blinkDone && m.blinkTo) {
      const [tx, ty, tz] = m.blinkTo;
      const pulse = 0.72 + 0.28 * Math.sin(time * 42);
      pushGroundQuad(tx, ty + 0.12, tz, 3.6, 3.4, 2.45, 0.42, 0.88 * pulse);
      pushGroundQuad(tx, ty + 0.16, tz, 1.8, 3.6, 3.2, 1.6, 0.92 * pulse);
    }
  }
  for (const fz of fireZones) {
    const fade = clamp(fz.life / Math.min(1.0, fz.maxLife), 0, 1);
    const pulse = 0.85 + 0.15 * Math.sin(time * 18 + fz.x);
    pushGroundQuad(fz.x, fz.y + 0.14, fz.z, fz.r * pulse, 3.2, 0.62, 0.12, 0.72 * fade);
    pushGroundQuad(fz.x, fz.y + 0.18, fz.z, fz.r * 0.62 * pulse, 3.4, 1.65, 0.28, 0.58 * fade);
  }
  // Emerald Extraction Portal Ground Zone Ring!
  if (lab.exitOpen) {
    const egY = sampleGroundHeight(lab.exitX, lab.exitZ, 4) + 0.12;
    const holdRatio = clamp(lab.exitHoldT / lab.exitNeed, 0, 1);
    pushGroundQuad(lab.exitX, egY, lab.exitZ, 4.6, 0.18, 2.4, 1.35, 0.68 + 0.22 * Math.sin(time * 8));
    if (holdRatio > 0.01) pushGroundQuad(lab.exitX, egY + 0.04, lab.exitZ, 1.2 + holdRatio * 3.4, 0.65, 2.8, 1.85, 0.85);
  }
  // Orbital Satellite Laser 4.5m Ground Danger Ring!
  if (lab.orbital.active && (lab.orbital.phase === 'track' || lab.orbital.phase === 'lock')) {
    const ogY = sampleGroundHeight(lab.orbital.tx, lab.orbital.tz, 10) + 0.16;
    const isLock = lab.orbital.phase === 'lock';
    const pulse = isLock ? (0.75 + 0.25 * Math.sin(time * 48)) : 0.72;
    pushGroundQuad(lab.orbital.tx, ogY, lab.orbital.tz, 4.5, 2.9, 0.16, 0.14, (isLock ? 0.92 : 0.65) * pulse);
    pushGroundQuad(lab.orbital.tx, ogY + 0.04, lab.orbital.tz, isLock ? 4.2 : 2.2, 3.0, 0.62, 0.25, isLock ? 0.82 : 0.45);
  }
  engine.fxFlush(vpMat, 5, true);

  engine.fxReset();
  for (const r of rings) {
    if (r.crispEmp) continue;
    const u = 1 - r.life / r.maxLife, rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
    const ra = r.alpha ?? 0.42;
    pushGroundQuad(r.x, r.y, r.z, rad, r.col[0] * 0.72, r.col[1] * 0.72, r.col[2] * 0.72, (1 - u) * ra);
  }
  engine.fxFlush(vpMat, 2, true);

  // 9. Project Active 3D Shockwaves into Screen UV Space for Optical Refraction in COMPOSITE_FS!
  const projShocks = [];
  if (settings.shockwaveDistortion) {
    for (const sw of shockwaves) {
      const p = projectPoint(vpMat, sw.x, sw.y, sw.z, viewW, viewH);
      if (!p) continue;
      const u = 1 - sw.life / sw.maxLife;
      const screenRad = (0.04 + u * 0.24) * (sw.maxRad / 16.0);
      projShocks.push({
        ux: p.x / viewW,
        uy: 1.0 - p.y / viewH,
        rad: screenRad,
        str: sw.str * (1 - u),
      });
    }
  }

  engine.endSceneAndPost({
    pixelate: false, chroma: chroma * 0.55, flash: screenFlash * 0.48, slowMo: slowMo > 0 ? 0.5 : 0, time,
    bloomScale: tuning.bloomScale ?? (settings.visualStyle === 'hardcore' ? 0.11 : 0.14),
    shockwaves: projShocks,
  });
}

// ─── 《夜袭奇境 v1》FIELD UPGRADE HANGAR ("战地整备台") ────────────────────────
function openFieldHangar() {
  const curRoom = LABYRINTH_ROOMS[lab.roomId];
  lab.hangarOpen = true;
  lab.exitOpen = false;
  lab.orbital.active = false;
  lab.sp += (curRoom?.baseSp || 3) + lab.bonusSp;
  lab.bonusSp = 0;
  lab.pickedChip = false;
  // Offer 3 unowned skill-triggered tactical chips
  const pool = TACTICAL_CHIPS.filter((c) => !lab.chips.has(c.id));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  lab.pendingChips = shuffled.slice(0, 3);
  // Refill player HP/Shield/Ammo slightly on safe extraction
  if (player) {
    player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.35));
    player.shield = player.maxShield;
    player.reserveAmmo = Math.max(player.reserveAmmo, 160);
    player.heReserve = Math.max(player.heReserve, 12);
    player.missiles = Math.max(player.missiles, 10);
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.dashT = 0; player.dashJustEnded = false;
    resetMomentumState(player.momentumState);
    resetRedlineState(player.redlineState);
  }
  audio.staggerBreak();
  renderFieldHangarUI();
}

function upgradeLabyrinthModule(modId) {
  const mod = MECHA_MODULES.find((m) => m.id === modId);
  if (!mod) return;
  const curLv = lab.modules[modId] || 0;
  if (curLv >= mod.maxLv) return;
  const cost = mod.costs[curLv] || 1;
  if (lab.sp < cost) return;
  lab.sp -= cost;
  lab.modules[modId] = curLv + 1;
  applyLabyrinthModulesToPlayer();
  audio.weaponSwap('saber');
  if (player) {
    spawnSparks(player.x, player.y + 1.5, player.z, 18, [0.45, 2.5, 3.0], 16, true);
  }
  renderFieldHangarUI();
}

function pickLabyrinthChip(chipId) {
  if (lab.pickedChip) return;
  lab.chips.add(chipId);
  lab.pickedChip = true;
  audio.reloadClick(true);
  renderFieldHangarUI();
}

function proceedToNextRoom(nextRoomId) {
  const modal = document.getElementById('hangar-modal');
  if (modal) modal.classList.remove('open');
  lab.hangarOpen = false;
  loadLabyrinthRoom(nextRoomId);
}

function renderFieldHangarUI() {
  const modal = document.getElementById('hangar-modal');
  if (!modal) return;
  modal.classList.add('open');

  const curRoom = LABYRINTH_ROOMS[lab.roomId];
  const spEl = document.getElementById('hm-sp-val');
  if (spEl) spEl.textContent = String(lab.sp);
  const subEl = document.getElementById('hm-room-sub');
  if (subEl) subEl.textContent = `已完成：${curRoom?.name || ''} · 剩余战备点数 ${lab.sp} SP（升级立刻替换左侧3D机体部件）`;

  const modBox = document.getElementById('hm-modules');
  if (modBox) {
    modBox.innerHTML = '';
    for (const mod of MECHA_MODULES) {
      const lv = lab.modules[mod.id] || 0;
      const maxed = lv >= mod.maxLv;
      const cost = maxed ? 0 : mod.costs[lv];
      const canBuy = !maxed && lab.sp >= cost;
      const curTier = mod.tiers[lv] || mod.tiers[0];
      const nextTier = !maxed ? mod.tiers[lv + 1] : null;
      const btn = document.createElement('button');
      btn.className = `hm-mod-card${canBuy ? ' can-buy' : ''}${maxed ? ' maxed' : ''}`;
      btn.disabled = !canBuy;
      btn.innerHTML = `
        <div class="hm-mod-top">
          <span class="hm-mod-name">${mod.icon} ${mod.name} · ${curTier.label}</span>
          <span class="hm-mod-lv">Lv.${lv}/${mod.maxLv}</span>
        </div>
        <div class="hm-mod-desc">${curTier.desc}</div>
        <div class="hm-mod-next">${maxed ? '✦ 已满阶' : `下一阶：${nextTier.label} · 花费 ${cost} SP`}</div>
      `;
      btn.onclick = () => upgradeLabyrinthModule(mod.id);
      modBox.appendChild(btn);
    }
  }

  const chipBox = document.getElementById('hm-chips');
  if (chipBox) {
    chipBox.innerHTML = '';
    for (const ch of lab.pendingChips) {
      const picked = lab.chips.has(ch.id);
      const btn = document.createElement('button');
      btn.className = `hm-chip-card${picked ? ' picked' : ''}`;
      btn.disabled = lab.pickedChip && !picked;
      btn.innerHTML = `
        <div class="hm-chip-top">
          <span class="hm-chip-tag">${ch.icon} ${ch.family}</span>
          <span class="hm-chip-name">${ch.name}</span>
        </div>
        <div class="hm-chip-desc">${ch.desc}</div>
      `;
      btn.onclick = () => pickLabyrinthChip(ch.id);
      chipBox.appendChild(btn);
    }
  }

  const routeBox = document.getElementById('hm-routes');
  if (routeBox) {
    routeBox.innerHTML = '';
    const routes = (curRoom?.nextChoices && curRoom.nextChoices.length)
      ? curRoom.nextChoices
      : [{ id: 'room4_boss', title: '最终决战 · 魔神巨岩祭坛', badge: '7.5m BOSS', desc: '7.5m 重装魔神 Boss 决战' }];
    for (const rt of routes) {
      const btn = document.createElement('button');
      btn.className = 'hm-route-btn';
      btn.innerHTML = `<div class="hm-rt-title">▸ ${rt.title} <span style="opacity:0.75;font-size:10px">[${rt.badge || ''}]</span></div><div class="hm-rt-desc">${rt.desc}</div>`;
      btn.onclick = () => proceedToNextRoom(rt.id);
      routeBox.appendChild(btn);
    }
  }
}

function renderHud() {
  const lockedObj = getLockedTargetForPlayer();
  let locked = null;
  const enemyMarkers = [];
  const allyMarkers = [];

  for (const m of mechs) {
    if (!m.alive || m.isPlayer) continue;
    const p = projectPoint(vpMat, m.x, m.y + 1.15, m.z, viewW, viewH);
    if (!p) continue;
    if (m.team === 'player') {
      allyMarkers.push({ x: p.x, y: p.y });
    } else if (lockedObj && m.id === lockedObj.id) {
      const dist = Math.round(Math.hypot(m.x - player.x, m.z - player.z));
      let occluded = false;
      if (player && player.alive && dist > 3) {
        const sx = player.x, sy = player.y + 1.25, sz = player.z;
        const dx = m.x - sx, dy = (m.y + 1.1) - sy, dz = m.z - sz;
        const d3 = Math.hypot(dx, dy, dz) || 1;
        const ray = castBossCoverRay3D(sx, sy, sz, dx / d3, dy / d3, dz / d3, d3);
        occluded = Boolean(ray.blocked && ray.len < d3 - (m.radius || 1.35) - 0.6);
      }
      locked = {
        x: p.x, y: p.y, dist, occluded,
        alt: Math.max(0, Math.round(m.y - 0.85)),
        hpRatio: m.hp / m.maxHp,
        shieldRatio: m.maxShield > 0 ? (m.shield / m.maxShield) : 0,
        hasShield: m.shield > 0,
        staggerRatio: m.staggeredT > 0 ? (m.staggeredT / Math.max(0.1, m.staggerMaxT)) : (m.stagger / Math.max(1, m.maxStagger)),
        staggered: m.staggeredT > 0,
        staggerTimeLeft: m.staggeredT,
        canExecute: m.staggeredT > 0 && dist <= 17.5,
      };
    } else {
      enemyMarkers.push({
        x: p.x, y: p.y,
        hpRatio: m.hp / m.maxHp,
        shieldRatio: m.maxShield > 0 ? (m.shield / m.maxShield) : 0,
        hasShield: m.shield > 0,
        staggered: m.staggeredT > 0,
        staggerRatio: m.staggeredT > 0 ? (m.staggeredT / Math.max(0.1, m.staggerMaxT)) : (m.stagger / Math.max(1, m.maxStagger)),
      });
    }
  }

  const bossObj = mechs.find((m) => m.alive && m.team === 'enemy' && m.isBoss);
  const boss = bossObj ? {
    name: bossObj.name,
    phase: bossObj.bossPhase || 1,
    hp: Math.ceil(bossObj.hp), maxHp: Math.ceil(bossObj.maxHp),
    hpRatio: bossObj.hp / Math.max(1, bossObj.maxHp),
    hpTrailRatio: (bossObj.hpTrail ?? bossObj.hp) / Math.max(1, bossObj.maxHp),
    shield: Math.ceil(bossObj.shield || 0), maxShield: Math.ceil(bossObj.maxShield || 0),
    shieldRatio: bossObj.maxShield > 0 ? (bossObj.shield / bossObj.maxShield) : 0,
    staggerRatio: bossObj.staggeredT > 0
      ? (bossObj.staggeredT / Math.max(0.1, bossObj.staggerMaxT))
      : (bossObj.stagger / Math.max(1, bossObj.maxStagger)),
    staggered: bossObj.staggeredT > 0,
    staggerTimeLeft: bossObj.staggeredT,
    telegraph:
      bossObj.bossAct === 'boss_repulse' ? '⚠ 霸体震荡预警 · [Space] 冲刺离开红圈!' :
      bossObj.bossAct === 'phoenix_corona_charge' ? '🎯 滞空日冕蓄力 · [2]重炮/狙击 或 空中近战 打断坠机!' :
      bossObj.bossAct === 'phoenix_dive' ? '🔥 烈焰俯冲火带 · [Shift] 滞空 / 上高台避火海' :
      bossObj.bossAct === 'phoenix_fan' ? '🔥 星焰羽扇齐射 · [Space] 横向冲刺躲避' :
      bossObj.bossAct === 'phoenix_rain' ? '🔥 涅槃火雨降临 · 保持高速移动' :
      bossObj.bossAct === 'bg_double_iaido' ? `⚡ 悬臂连环居合 · 连续弹反 [J] (${bossObj.parryChain || 0}/2) 触发震刀碎盾!` :
      bossObj.bossAct === 'bg_blink_iaido' ? '⚡ 瞬步金光居合 · 抓金光按 [J] 弹反!' :
      bossObj.bossAct === 'bg_sweep_beam' ? '🔦 悬臂横扫光束 · 躲至巨岩/高台掩体后阻挡!' :
      bossObj.bossAct === 'sniper_charge' ? '⚠ 红线狙击蓄力 · [Space] 闪避' :
      bossObj.bossAct === 'leap_slam' ? '⚠ 跳斩震地预警 · [Shift] 起跳' : null,
    canExecute: bossObj.staggeredT > 0 && player && Math.hypot(bossObj.x - player.x, bossObj.z - player.z) <= 17.5,
  } : null;

  const enemiesLeft = getEnemiesOf('player').length;
  const execTarget = player && player.alive ? findStaggerExecutionTarget(player, lockedObj) : null;

  const screenPopups = [];
  for (const pop of popups) {
    const p = projectPoint(vpMat, pop.x, pop.y, pop.z, viewW, viewH);
    if (p) screenPopups.push({ x: p.x, y: p.y, text: pop.text, color: pop.color, big: pop.big, alpha: Math.min(1, (pop.life / pop.maxLife) * 1.4) });
  }

  const enemyDroneMarkers = [];
  for (const dr of drones) {
    if (dr.team !== 'enemy') continue;
    const p = projectPoint(vpMat, dr.x, dr.y, dr.z, viewW, viewH);
    if (p) enemyDroneMarkers.push({ x: p.x, y: p.y, hpRatio: dr.hp / Math.max(1, dr.maxHp), aiming: dr.aimT > 0 });
  }

  const curRoomHud = LABYRINTH_ROOMS[lab.roomId];
  const exitScreenPos = (lab.exitOpen && curRoomHud && !curRoomHud.isBossRoom)
    ? projectPoint(vpMat, lab.exitX, sampleGroundHeight(lab.exitX, lab.exitZ, 4) + 3.2, lab.exitZ, viewW, viewH)
    : null;

  if (isTrailerMode) {
    hudCtx.clearRect(0, 0, viewW, viewH);
    return;
  }
  drawCombatDemoHud(hudCtx, viewW, viewH, {
    locked, boss, enemyMarkers, allyMarkers, enemyDroneMarkers, popups: screenPopups, time,
    visualStyle: settings.visualStyle,
    inExecution: !!(player && player.meleeMove === 'execution' && player.meleeT > 0),
    hideHudOnExec: !!tuning.hideHudOnExec,
    reticleRadius: tuning.reticleRadius ?? 28,
    labyrinth: {
      roomIndex: curRoomHud?.roomNum || 1,
      roomName: curRoomHud?.name || '',
      difficulty: lab.difficulty,
      sp: lab.sp,
      bonusSp: lab.bonusSp,
      exitOpen: lab.exitOpen,
      exitHoldRatio: clamp(lab.exitHoldT / lab.exitNeed, 0, 1),
      exitScreenPos,
      safeTimer: lab.safeTimer,
      orbital: {
        active: lab.orbital.active,
        phase: lab.orbital.phase,
        t: lab.orbital.t,
        strikeCount: lab.orbital.strikeCount,
        nextInterval: lab.orbital.intervals[Math.min(lab.orbital.intervals.length - 1, lab.orbital.strikeCount)],
      },
      lockedMode: lockedId >= 0,
      parryBadgeT: lab.parryBadgeT,
      evadeBadgeT: lab.evadeBadgeT,
      chipCount: lab.chips.size,
      hangarOpen: lab.hangarOpen,
    },
    mission: {
      phase: curRoomHud?.roomNum || mission.phase, maxPhase: 4,
      enemiesLeft, elapsed: mission.elapsed,
      kills: mission.kills, executions: mission.executions,
      bannerText: mission.bannerT > 0 ? mission.bannerText : '',
      bannerSub: mission.bannerT > 0 ? mission.bannerSub : '',
      bannerCol: mission.bannerCol,
      bannerAlpha: Math.min(1, mission.bannerT * 1.4),
    },
    player: player ? {
      hp: player.hp, maxHp: player.maxHp,
      boost: player.boost, maxBoost: player.maxBoost,
      alt: Math.max(1, Math.round(player.y + 0.3)),
      altTier: (() => {
        const gY = sampleGroundHeight(player.x, player.z, player.y);
        if (player.y > gY + 2.2) return 'air';
        if (gY >= 3.5) return 'mesa';
        return 'low';
      })(),
      ammo: player.ammo, maxAmmo: player.maxAmmo, reserveAmmo: player.reserveAmmo,
      reloadT: player.reloadT, reloadDur: player.reloadDur,
      heAmmo: player.heAmmo, maxHeAmmo: player.maxHeAmmo, heReserve: player.heReserve,
      heReloadT: player.heReloadT, heReloadDur: player.heReloadDur,
      missiles: player.missiles, droneEnergy: player.droneEnergy,
      empCd: player.empCd, empMaxCd: player.empMaxCd,
      heldSlot: player.heldSlot,
      isSniperSlot2: SD_WEAPON_CATALOG[getWeaponIdForSlot(player, 'cannon')]?.family === 'sniper',
      meleeLabel: SD_WEAPON_CATALOG[getWeaponIdForSlot(player, 'melee')]?.short || '军刀',
      meleeMoveLabel: player.iaidoCharging
        ? (player.iaidoCharge >= 0.95 ? '✦ 居合蓄满' : '居合蓄势')
        : (player.meleeT > 0 || player.meleeWindowT > 0.15)
          ? (MELEE_MOVE_META[player.meleeMove]?.label || '')
          : '',
      meleeComboStep: (player.meleeT > 0 || player.meleeWindowT > 0.15) ? (player.meleeStep + 1) : 0,
      iaidoCharging: player.iaidoCharging,
      iaidoCharge: player.iaidoCharge,
      screenPos: projectPoint(vpMat, player.x, player.y + 1.25, player.z, viewW, viewH),
      canExecute: !!execTarget,
      redline: (protoMode === 'redline_b' && player.redlineState?.active) ? {
        active: true,
        ratio: player.redlineState.remaining / REDLINE_B_CFG.durationSec,
        remaining: player.redlineState.remaining,
      } : null,
    } : null,
    showTelemetry: !settings.minimalHud,
    telemetry: {
      fps: Math.round(fpsSmooth),
      camLabel: settings.cameraMode === 'exvs' ? 'EXVS追尾' : settings.cameraMode === 'side38' ? '44°宽广' : settings.cameraMode === 'close28' ? '28°近景' : '56°斜俯',
      aaaVfx: settings.aaaVolumetricVfx,
      particles: smokes.length + fireballs.length + sparks.length + debris.length,
      wreckages: wreckages.length,
      kills: killCount,
    },
  });
}

// ─── INPUT & COLLAPSIBLE TEST DRAWER WIRING ──────────────────────────────────
function setKey(code, down) {
  if (down) audio.unlock();
  if (code === 'KeyW' || code === 'ArrowUp') input.up = down;
  else if (code === 'KeyS' || code === 'ArrowDown') input.down = down;
  else if (code === 'KeyA' || code === 'ArrowLeft') input.left = down;
  else if (code === 'KeyD' || code === 'ArrowRight') input.right = down;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') input.hover = down;
  else if (code === 'KeyJ') {
    input.attackHeld = down;
    if (down) {
      input.attackQueued = true;
      input.parryFresh = true;
      input.attackFresh = true;
    }
  }
  else if (down && code === 'Space') input.dashQueued = true;
  else if (down && (code === 'KeyK' || code === 'KeyQ')) cyclePlayerWeapon();
  else if (down && code === 'Digit1') {
    if (bossPilotMode && player && !player.bossAct) {
      const tgt = getLockedTargetForPlayer() || getEnemiesOf('player')[0] || null;
      triggerBossSkill(player, tgt, player.bossType === 'blackgold' ? 'bg_blink_iaido' : 'phoenix_fan');
    } else switchPlayerWeapon('rifle');
  }
  else if (down && code === 'Digit2') {
    if (bossPilotMode && player && !player.bossAct) {
      const tgt = getLockedTargetForPlayer() || getEnemiesOf('player')[0] || null;
      triggerBossSkill(player, tgt, player.bossType === 'blackgold' ? 'bg_double_iaido' : 'phoenix_dive');
    } else switchPlayerWeapon('cannon');
  }
  else if (down && code === 'Digit3') {
    if (bossPilotMode && player && !player.bossAct) {
      const tgt = getLockedTargetForPlayer() || getEnemiesOf('player')[0] || null;
      triggerBossSkill(player, tgt, player.bossType === 'blackgold' ? 'bg_sweep_beam' : 'phoenix_corona_charge');
    } else switchPlayerWeapon('melee');
  }
  else if (down && code === 'Digit4') {
    if (bossPilotMode && player && !player.bossAct) {
      const tgt = getLockedTargetForPlayer() || getEnemiesOf('player')[0] || null;
      triggerBossSkill(player, tgt, player.bossType === 'blackgold' ? 'bg_triple_iaido' : 'phoenix_rain');
    }
  }
  else if (down && code === 'KeyU') input.missileQueued = true;
  else if (down && code === 'KeyI') input.droneQueued = true;
  else if (down && (code === 'KeyL' || code === 'KeyH')) input.empQueued = true;
  else if (down && code === 'KeyR') input.reloadQueued = true;
  else if (down && (code === 'Tab' || code === 'KeyO')) cycleLockTarget();
  else if (down && code === 'KeyN') unlockTarget();
  else if (down && code === 'KeyV') btnCamMode.click();
  else if (down && code === 'KeyM') {
    const isMuted = audio.toggleMute();
    setMissionBanner(isMuted ? '🔇 音效与 BGM 已静音' : '🔊 音效与 BGM 已开启', '按 [M] 随时切换静音', '#7ef4ff', 1.5);
  }
  else if (down && code === 'KeyT') toggleDrawer();
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault();
  if (!e.repeat) setKey(e.code, true);
});
window.addEventListener('keyup', (e) => setKey(e.code, false));

const drawer = document.getElementById('demo-drawer');
const btnToggleDrawer = document.getElementById('btn-toggle-drawer');
const btnCamMode = document.getElementById('btn-cam-mode');
const btnAaaVfx = document.getElementById('btn-aaa-vfx');
const btnShockwave = document.getElementById('btn-shockwave');
const btnBattleMode = document.getElementById('btn-battle-mode');
const btnHudMode = document.getElementById('btn-hud-mode');
const btnVisualStyle = document.getElementById('btn-visual-style');

function toggleDrawer() {
  drawer.classList.toggle('collapsed');
  btnToggleDrawer.textContent = drawer.classList.contains('collapsed') ? '[T] 展开' : '[T] 收起';
}
btnToggleDrawer.onclick = toggleDrawer;

btnCamMode.onclick = () => {
  const order = ['side38', 'tactical56', 'exvs', 'close28'];
  const labels = {
    side38: '44° 宽广高空视角',
    tactical56: '56° 高空俯瞰视角',
    exvs: 'EXVS 背后追尾视角',
    close28: '28° 近景模型视角',
  };
  settings.cameraMode = order[(order.indexOf(settings.cameraMode) + 1) % order.length];
  btnCamMode.textContent = labels[settings.cameraMode];
};
const btnDifficulty = document.getElementById('btn-difficulty');
if (btnDifficulty) {
  btnDifficulty.onclick = () => {
    const order = ['N1', 'N2', 'N3'];
    lab.difficulty = order[(order.indexOf(lab.difficulty) + 1) % order.length];
    btnDifficulty.textContent = DIFFICULTY_PRESETS[lab.difficulty].label;
    initBattle(true, 'room1_outpost');
  };
}
const btnOpenHangar = document.getElementById('btn-open-hangar');
if (btnOpenHangar) {
  btnOpenHangar.onclick = () => {
    audio.unlock();
    markDebugRun();
    lab.sp = Math.max(lab.sp, 4);
    openFieldHangar();
  };
}
const btnTestOrbital = document.getElementById('btn-test-orbital');
if (btnTestOrbital) {
  btnTestOrbital.onclick = () => {
    audio.unlock();
    markDebugRun();
    lab.exitOpen = true;
    lab.safeTimer = 0;
    lab.orbital.active = true;
    lab.orbital.phase = 'track';
    lab.orbital.t = 0.90;
    lab.orbital.tx = player ? player.x : 0;
    lab.orbital.tz = player ? player.z : 0;
    audio.warnBeep();
    setMissionBanner('⚠ 轨道卫星激光炮锁定！', '限时已过！立刻 [Space] 闪避红圈冲向绿色撤退门！', '#ff4842', 3.4);
  };
}
btnAaaVfx.onclick = () => {
  settings.aaaVolumetricVfx = !settings.aaaVolumetricVfx;
  btnAaaVfx.textContent = settings.aaaVolumetricVfx ? 'ON' : 'OFF (旧版)';
  btnAaaVfx.classList.toggle('on', settings.aaaVolumetricVfx);
};
btnShockwave.onclick = () => {
  settings.shockwaveDistortion = !settings.shockwaveDistortion;
  btnShockwave.textContent = settings.shockwaveDistortion ? 'ON' : 'OFF';
  btnShockwave.classList.toggle('on', settings.shockwaveDistortion);
};
btnBattleMode.onclick = () => {
  settings.battleMode = settings.battleMode === 'solo' ? '3v3' : 'solo';
  btnBattleMode.textContent = settings.battleMode === 'solo' ? '单人硬核 (无僚机)' : '3v3 演习 (含僚机)';
  initBattle(false);
};
btnHudMode.onclick = () => {
  settings.minimalHud = !settings.minimalHud;
  btnHudMode.textContent = settings.minimalHud ? '极简裸屏' : '调试遥测';
  btnHudMode.classList.toggle('on', settings.minimalHud);
};
if (btnVisualStyle) {
  btnVisualStyle.onclick = () => {
    settings.visualStyle = settings.visualStyle === 'anime' ? 'hardcore' : 'anime';
    btnVisualStyle.textContent = settings.visualStyle === 'anime' ? '二次元燃向' : '冷峻军工风';
    btnVisualStyle.classList.toggle('on', settings.visualStyle === 'anime');
  };
}

document.getElementById('btn-test-emp').onclick = () => {
  audio.unlock();
  markDebugRun();
  if (player && player.alive) triggerEmpShockwave(player);
};
document.getElementById('btn-test-salvo').onclick = () => {
  audio.unlock();
  markDebugRun();
  for (const m of mechs) if (m.alive) fireMissileSalvo(m, 4);
  if (player && player.alive) deployInterceptDrones(player, 3);
};
document.getElementById('btn-jump-mesa').onclick = () => {
  audio.unlock();
  markDebugRun();
  if (player && player.alive) {
    player.x = MESAS[0].x + 2.5; player.z = MESAS[0].z + 2.2; player.y = MESAS[0].height + 5.5;
    player.vx = 0; player.vz = 0; player.vy = -4;
    audio.boostDash();
  }
};
const btnJumpBoss = document.getElementById('btn-jump-boss');
if (btnJumpBoss) {
  btnJumpBoss.onclick = () => {
    audio.unlock();
    markDebugRun();
    const modal = document.getElementById('hangar-modal');
    if (modal) modal.classList.remove('open');
    lab.hangarOpen = false;
    initBattle(false, 3);
  };
}
const btnTestStagger = document.getElementById('btn-test-stagger');
if (btnTestStagger) {
  btnTestStagger.onclick = () => {
    audio.unlock();
    markDebugRun();
    let boss = mechs.find((m) => m.alive && m.team === 'enemy' && m.isBoss);
    if (!boss) {
      initBattle(false, 3);
      boss = mechs.find((m) => m.alive && m.team === 'enemy' && m.isBoss);
    }
    if (boss && player && player.alive) {
      lockedId = boss.id;
      const yaw = Math.atan2(boss.x - player.x, boss.z - player.z);
      player.x = boss.x - Math.sin(yaw) * 11.5;
      player.z = boss.z - Math.cos(yaw) * 11.5;
      player.y = Math.max(sampleGroundHeight(player.x, player.z, boss.y) + 0.85, boss.y);
      boss.shield = 0;
      boss.stagger = boss.maxStagger - 5;
      boss.staggeredT = 0;
      damageMech(boss, 45, player, { staggerDmg: 60, isHeavy: true, weaponKind: 'cannon', hitX: boss.x, hitY: boss.y + 1.3, hitZ: boss.z });
    }
  };
}
const btnRetry = document.getElementById('mm-retry');
if (btnRetry) btnRetry.onclick = () => {
  audio.unlock();
  if (isLabEmbed) {
    initBattle(false, 3);
  } else {
    initBattle(true, 'room1_outpost');
  }
};
document.getElementById('btn-reset-arena').onclick = () => {
  audio.unlock();
  initBattle(true, 'room1_outpost');
};

// Resize & Main 60fps Loop
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth; viewH = window.innerHeight;
  glCanvas.width = Math.round(viewW * dpr); glCanvas.height = Math.round(viewH * dpr);
  engine.resize(glCanvas.width, glCanvas.height);
  hudCanvas.width = Math.round(viewW * dpr); hudCanvas.height = Math.round(viewH * dpr);
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();
initBattle(true);

let lastT = performance.now();
function frame(now) {
  const rawDt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (rawDt > 0.0001) fpsSmooth += (1 / rawDt - fpsSmooth) * 0.08;

  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - rawDt);
    // Keep high-frequency kinetic micro-jitter alive during hitstop frames so impacts feel HEAVY, not frozen!
    stepCamera(rawDt);
    if (hitstop <= 0) hitstopJitter = 0;
  } else {
    hitstopJitter = 0;
    const isExecNow = player && player.meleeMove === 'execution' && player.meleeT > 0;
    const scale = slowMo > 0 ? (isExecNow ? (tuning.execSlowMo ?? 0.26) : 0.34) : 1.0;
    if (slowMo > 0) slowMo = Math.max(0, slowMo - rawDt);
    const dt = rawDt * scale;
    time += dt;
    chroma = Math.max(0, chroma - rawDt * 2.2);
    screenFlash = Math.max(0, screenFlash - rawDt * 2.6);
    if (!lab.hangarOpen) stepSimulation(dt);
    stepCamera(rawDt);
  }
  render();
  renderHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ─── TUNING LAB EMBED BRIDGE (`tuning-lab.html` live iframe integration!) ─────
if (isLabEmbed) {
  if (drawer) drawer.style.display = 'none';
  labFreezeDummy = true;
  // Spawn Boss right on the central altar in clean 28°/44° view so sliders show immediate visual results!
  initBattle(false, 3);
}

let activeLabRarity = 'legendary';
const LAB_RAR_LEN_KEYS = { common: 'rarLenCommon', rare: 'rarLenRare', epic: 'rarLenEpic', legendary: 'rarLenLegendary' };
function applyLabRarityScale(rarKey, showToast = false) {
  activeLabRarity = rarKey;
  const rp = WEAPON_RARITY_PRESETS[rarKey];
  if (!rp || !player || !player.loadout) return;
  if (!player.loadout.colors) player.loadout.colors = {};
  const baseSc = rp.color.scale || [1, 1, 1];
  const lenMul = tuning[LAB_RAR_LEN_KEYS[rarKey]] ?? baseSc[2];
  player.loadout.colors.weapon = { ...rp.color, scale: [baseSc[0], baseSc[1], lenMul] };
  if (player.loadout.build) player.loadout.build.element = rp.element;
  if (showToast) {
    elemVfx.clear();
    addPopup(player.x, player.y + 4.0, player.z, `✦ 武器品质: ${rp.label}`,
      rarKey === 'legendary' ? '#ffd858' : rarKey === 'epic' ? '#c084fc' : rarKey === 'rare' ? '#60c8ff' : '#b8c4d0', true);
  }
}

window.addEventListener('message', (ev) => {
  const msg = ev.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'set_tuning' && msg.tuning) {
    tuning = { ...tuning, ...msg.tuning };
    const boss = mechs.find((m) => m.alive && m.isBoss);
    if (boss && msg.tuning.bossHp) boss.maxHp = msg.tuning.bossHp;
    if (boss && msg.tuning.bossShield) boss.maxShield = msg.tuning.bossShield;
    if (isLabEmbed) applyLabRarityScale(activeLabRarity, false);
  } else if (msg.type === 'set_camera' && msg.mode) {
    settings.cameraMode = msg.mode;
  } else if (msg.type === 'toggle_freeze') {
    if (blindTrialMeta) return; // Blocked during active blind trial!
    labFreezeDummy = !!msg.freeze;
    sendLabStateAck();
  } else if (msg.type === 'preview_stagger') {
    let boss = mechs.find((m) => m.alive && m.isBoss);
    if (!boss) { initBattle(false, 3); boss = mechs.find((m) => m.alive && m.isBoss); }
    if (boss && player) {
      lockedId = boss.id;
      const yaw = Math.atan2(boss.x - player.x, boss.z - player.z);
      player.x = boss.x - Math.sin(yaw) * 10.5;
      player.z = boss.z - Math.cos(yaw) * 10.5;
      player.y = Math.max(sampleGroundHeight(player.x, player.z, boss.y) + 0.85, boss.y);
      boss.shield = 0;
      boss.staggerMaxT = 8.0;
      boss.staggeredT = 8.0; // Extended kneel window so user can inspect & tune pose sliders live!
      boss.bossAct = null;
      audio.staggerBreak();
    }
  } else if (msg.type === 'preview_exec') {
    let boss = mechs.find((m) => m.alive && m.isBoss);
    if (!boss) { initBattle(false, 3); boss = mechs.find((m) => m.alive && m.isBoss); }
    if (boss && player) {
      lockedId = boss.id;
      const yaw = Math.atan2(boss.x - player.x, boss.z - player.z);
      player.x = boss.x - Math.sin(yaw) * 9.5;
      player.z = boss.z - Math.cos(yaw) * 9.5;
      player.y = Math.max(sampleGroundHeight(player.x, player.z, boss.y) + 0.85, boss.y);
      boss.shield = 0;
      boss.hp = Math.max(boss.hp, boss.maxHp * 0.7);
      boss.staggeredT = 4.0;
      boss.bossAct = null;
      triggerMelee(player, boss);
    }
  } else if (msg.type === 'preview_boss') {
    if (bossPilotMode) applyBossPilotArena(activeBossType);
    else initBattle(false, 3);
  } else if (msg.type === 'start_d1_trial' && isLabEmbed) {
    if (blindTrialMeta) return;
    markDebugRun();
    c1SkyRunwayOn = false; clearSkyRunways(skyRunways);
    if (!d1Active) d1SavedFreezeDummy = labFreezeDummy;
    d1Active = true;
    const d1Mode = msg.mode === 'sequential_solo' ? 'sequential_solo' : 'ghost_handoff';
    if (msg.action === 'commit_and_run2' && d1Arena) {
      const committed = commitRoundTrackToGhost(d1Arena);
      if (!committed) {
        addPopup(player ? player.x : 0, (player ? player.y : 1) + 2.8, player ? player.z : 0, '⚠ 录制为空，请先移动上高台 A 点再交棒', '#ff9642', true);
        return;
      }
      restartGhostArena(d1Arena, { keepPreviousTrack: true });
    } else if (msg.action === 'rerun' && d1Arena) {
      restartGhostArena(d1Arena, { keepPreviousTrack: true, countAs: 'rerun' });
    } else if (msg.action === 'rerecord' && d1Arena) {
      restartGhostArena(d1Arena, { keepPreviousTrack: false, countAs: 'rerecord' });
    } else {
      d1Arena = createGhostArena({ mode: d1Mode, previousTrack: null });
    }
    protoMode = 'baseline';
    bossPilotMode = false;
    labFreezeDummy = true;
    initBattle(false, 3);
    // Clear enemy combat noise in D1 micro-level (pure 20s movement & handoff!)
    mechs = mechs.filter((m) => m.isPlayer);
    if (player) {
      player.x = 0; player.z = 16; player.y = sampleGroundHeight(0, 16, 2) + 0.85;
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.boost = player.maxBoost; player.hp = player.maxHp;
    }
    const winInfo = d1Arena.previousTrack?.aWindow
      ? (d1Arena.previousTrack.aWindow.valid
        ? `上一轮高台 A 窗：${d1Arena.previousTrack.aWindow.start}s–${d1Arena.previousTrack.aWindow.end}s（连续 ${d1Arena.previousTrack.aWindow.dur}s）`
        : `⚠ 上一轮高台 A 最长连续仅 ${d1Arena.previousTrack.aWindow.dur}s（不足 1.0s，建议重录）`)
      : (d1Mode === 'sequential_solo' ? '单人顺序对照：先上中央高台 A 停 1s，再落平地 B 停 1s 开门' : '第一轮录制：飞上中央高台踩蓝圈 A 点连续停 1s，点「结束录制并交棒」');
    setMissionBanner(
      d1Mode === 'sequential_solo' ? '⏳ D1 对照 · 单人顺序踩点 (20s)' : (d1Arena.previousTrack ? '⏳ D1 第二轮 · 与昨日的自己交棒 (20s)' : '⏳ D1 第一轮 · 录制中央高台 A 点 (20s)'),
      winInfo, '#5eeeff', 4.5
    );
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'd1_state', state: {
        mode: d1Arena.mode, hasGhost: Boolean(d1Arena.previousTrack),
        aWindow: d1Arena.previousTrack?.aWindow || null,
        doorOpen: false, timedOut: false, metrics: d1Arena.metrics,
      } }, '*');
    }
  } else if (msg.type === 'stop_d1_trial' && isLabEmbed) {
    d1Active = false;
    d1Arena = null;
    labFreezeDummy = d1SavedFreezeDummy;
    initBattle(false, 3);
    sendLabStateAck();
  } else if (msg.type === 'start_c1_challenge' && isLabEmbed) {
    if (blindTrialMeta) return; // Never contaminate A/B blind trial!
    d1Active = false; d1Arena = null;
    markDebugRun();
    c1SkyRunwayOn = true;
    c1ChallengeT = C1_CFG.challengeDurSec;
    protoMode = 'baseline';
    bossPilotMode = false;
    activeBossType = 'phoenix';
    labFreezeDummy = false;
    initBattle(false, 3);
    const boss = mechs.find((m) => m.alive && m.isBoss && m.team === 'enemy');
    if (player) {
      player.x = 0; player.z = 16; player.y = sampleGroundHeight(0, 16, 2) + 0.85;
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.moveYaw = Math.PI; player.aimYaw = Math.PI;
      player.boost = player.maxBoost; player.hp = player.maxHp;
      resetSkyFlightState(player.skyFlight);
    }
    if (boss) {
      boss.x = 0; boss.z = -12; boss.y = sampleGroundHeight(0, -12, 2) + 0.85;
      boss.vx = 0; boss.vy = 0; boss.vz = 0;
      boss.bossPhase = 1; boss.hp = boss.maxHp; boss.shield = boss.maxShield;
      boss.bossAct = null; boss.labForceAct = false; boss.bossSpecCd = 1.8;
      lockedId = boss.id;
    }
    c1FirstDivePending = true;
    c1FirstDiveT = 0.85;
    setMissionBanner('🛫 C1 夺回天空 · 30秒挑战', '引诱凤凰俯冲 → 贴地侧闪至蓝箭安全余流 → 朝箭头按 [Space] 逆掠上天！', '#5eeeff', 4.0);
    sendLabStateAck();
  } else if (msg.type === 'stop_c1_challenge' && isLabEmbed) {
    c1SkyRunwayOn = false;
    c1ChallengeT = 0;
    c1FirstDivePending = false;
    clearSkyRunways(skyRunways);
    if (player) resetSkyFlightState(player.skyFlight);
    sendLabStateAck();
  } else if (msg.type === 'start_blind_trial_round' && isLabEmbed) {
    c1SkyRunwayOn = false; clearSkyRunways(skyRunways);
    d1Active = false; d1Arena = null;
    markDebugRun();
    bossPilotMode = false;
    activeBossType = 'phoenix';
    labFreezeDummy = false; // Single source of truth: unfreeze live Boss AI!
    protoMode = (msg.mode === 'momentum_a' || msg.mode === 'redline_b') ? msg.mode : 'baseline';
    blindTrialMeta = {
      sessionId: msg.sessionId || 'trial',
      roundId: msg.roundId || 1,
      stage: msg.stage || 'practice',
      mode: protoMode,
    };
    trialActionLoggedRound = -1;
    trialFirstInputSeen = false;
    // Clear any lingering cross-round keyboard state and focus combat canvas so Space never re-clicks parent button!
    input.up = input.down = input.left = input.right = input.hover = input.attackHeld = false;
    input.attackQueued = input.dashQueued = input.parryFresh = input.attackFresh = false;
    window.focus();
    initBattle(false, 3);
    const boss = mechs.find((m) => m.alive && m.isBoss && m.team === 'enemy');
    if (player) {
      player.x = 0; player.z = 14; player.y = sampleGroundHeight(0, 14, 2) + 0.85;
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.moveYaw = Math.PI; player.aimYaw = Math.PI;
      player.boost = player.maxBoost;
      player.hp = player.maxHp;
      player.ammo = player.maxAmmo; player.heAmmo = player.maxHeAmmo;
      resetMomentumState(player.momentumState);
      resetRedlineState(player.redlineState);
      player.dashJustEnded = false;
    }
    if (boss) {
      boss.x = 0; boss.z = -8; boss.y = sampleGroundHeight(0, -8, 2) + 0.85;
      boss.vx = 0; boss.vy = 0; boss.vz = 0;
      boss.bossPhase = 1; boss.hp = boss.maxHp; boss.shield = boss.maxShield;
      boss.bossAct = null; boss.labForceAct = false; boss.bossSpecCd = 1.6;
      lockedId = boss.id;
    }
    trialOpeningPending = true;
    trialOpeningT = 0.85;
    setMissionBanner(
      msg.roundLabel || '三档对照挑战',
      msg.stage === 'practice'
        ? '练习阶段：敌机 0.85s 后发出第一波可闪避弹幕 · WASD 滑行 / Space 闪避 / Shift 升空 / 1-3 武器 / J 攻击'
        : '自由对战：同场景同装备无奖励对照，按你的自然打法游玩',
      '#7ef4ff', 3.4
    );
    sendLabStateAck();
  } else if (msg.type === 'exit_blind_trial' && isLabEmbed) {
    trialOpeningPending = false;
    blindTrialMeta = null;
    trialActionLoggedRound = -1;
    const st = msg.savedLabState || {};
    protoMode = (st.protoMode === 'momentum_a' || st.protoMode === 'redline_b') ? st.protoMode : 'baseline';
    labFreezeDummy = st.freezeDummy !== undefined ? Boolean(st.freezeDummy) : true;
    bossPilotMode = Boolean(st.bossPilotMode);
    activeBossType = st.bossType || 'phoenix';
    if (bossPilotMode) applyBossPilotArena(activeBossType);
    else {
      initBattle(false, 3);
      const restorePhase = clamp(Number(st.phase) || 1, 1, 3);
      const b = mechs.find((m) => m.alive && m.isBoss);
      if (b && restorePhase > 1) {
        b.bossPhase = restorePhase;
        b.hp = Math.round(b.maxHp * (restorePhase === 2 ? 0.65 : 0.30));
      }
    }
    sendLabStateAck();
  } else if (msg.type === 'set_proto_mode') {
    if (blindTrialMeta) return; // Blocked during active blind trial!
    markDebugRun();
    protoMode = (isLabEmbed && (msg.mode === 'momentum_a' || msg.mode === 'redline_b')) ? msg.mode : 'baseline';
    if (player) {
      resetMomentumState(player.momentumState);
      resetRedlineState(player.redlineState);
      player.dashJustEnded = false;
      const pLbl = protoMode === 'momentum_a' ? '🧪 实验档 A · 借势追击' : protoMode === 'redline_b' ? '🔥 实验档 B · 红线矢量' : '🧪 实验档 · 基线对照';
      addPopup(player.x, player.y + 3.8, player.z, pLbl, protoMode === 'redline_b' ? '#ff8452' : '#78f0ff', true);
    }
    sendLabStateAck();
  } else if (msg.type === 'set_boss_pilot') {
    if (blindTrialMeta) return;
    if (msg.enabled) {
      applyBossPilotArena(activeBossType);
    } else {
      bossPilotMode = false;
      initBattle(false, 3);
      if (player) addPopup(player.x, player.y + 3.6, player.z, '返回玩家机视角对战 Boss', '#7ef4ff', true);
    }
  } else if (msg.type === 'set_boss_type' && msg.bossType) {
    if (blindTrialMeta) return;
    activeBossType = msg.bossType;
    if (bossPilotMode) {
      applyBossPilotArena(activeBossType);
    } else {
      initBattle(false, 3);
      const bLabel = activeBossType === 'phoenix' ? '🔥 星焰凤凰 (王牌等身·传说神装)' : activeBossType === 'blackgold' ? '🖤 黑金悬臂翼 (王牌等身·传说神装)' : '🔥 赤曜领主';
      if (player) addPopup(player.x, player.y + 4.0, player.z, `Boss 切换: ${bLabel}`, activeBossType === 'blackgold' ? '#fde047' : '#ff8858', true);
    }
  } else if (msg.type === 'set_boss_phase' && msg.phase) {
    if (blindTrialMeta) return;
    let boss = mechs.find((m) => m.alive && m.isBoss);
    if (!boss) { initBattle(false, 3); boss = mechs.find((m) => m.alive && m.isBoss); }
    if (boss) {
      const p = clamp(Number(msg.phase) || 1, 1, 3);
      boss.bossPhase = p;
      boss.hp = Math.round(boss.maxHp * (p === 1 ? 1.0 : p === 2 ? 0.65 : 0.30));
      boss.shield = boss.maxShield;
      boss.staggeredT = 0; boss.stagger = 0; boss.bossAct = null; boss.weakpointOpen = false;
      addPopup(boss.x, boss.y + 3.2, boss.z, `切换 Boss 阶段: P${p}`, '#ffe658', true);
    }
  } else if (msg.type === 'trigger_boss_move' && msg.move) {
    if (blindTrialMeta) return;
    const mv = msg.move;
    const needType = mv.startsWith('phoenix_') ? 'phoenix' : mv.startsWith('bg_') ? 'blackgold' : activeBossType;
    if (bossPilotMode && player) {
      if (player.bossType !== needType) applyBossPilotArena(needType);
      const dummy = getLockedTargetForPlayer() || getEnemiesOf('player')[0] || null;
      triggerBossSkill(player, dummy, mv);
    } else {
      let boss = mechs.find((m) => m.alive && m.isBoss);
      if (!boss || boss.bossType !== needType) {
        activeBossType = needType;
        initBattle(false, 3);
        boss = mechs.find((m) => m.alive && m.isBoss);
      }
      if (boss && player) {
        lockedId = boss.id;
        triggerBossSkill(boss, player, mv);
      }
    }
  } else if (msg.type === 'trailer_preload') {
    // Eagerly preload ALL 3 hero GLB kits & weapons before Act 1 starts (zero pop-in!)
    ['shadow', 'phoenix', 'blackgold'].forEach((k) => hqRenderer.ensureKitLoaded && hqRenderer.ensureKitLoaded(k));
    ['shadow_sniper', 'winged_greatsword', 'long_saber', 'rifle_03', 'rifle_04', 'cannon_04'].forEach((w) => hqRenderer.ensureWeaponLoaded(w));
  } else if (msg.type === 'trailer_melee_combo' && player) {
    const tgt = mechs.find((m) => m.alive && m.team === 'enemy');
    if (tgt) {
      lockedId = tgt.id;
      const yaw = Math.atan2(tgt.x - player.x, tgt.z - player.z);
      player.x = tgt.x - Math.sin(yaw) * 4.5;
      player.z = tgt.z - Math.cos(yaw) * 4.5;
      player.y = Math.max(sampleGroundHeight(player.x, player.z, tgt.y) + 0.85, tgt.y);
      player.aimYaw = yaw; player.moveYaw = yaw;
      player.heldSlot = 'melee'; player.weaponSlot = 'melee';
      player.activeWpnId = player.loadout?.build?.meleeId || 'long_saber';
      triggerMelee(player, tgt, 'combo_1');
      setTimeout(() => { if (player && player.alive && tgt.alive) triggerMelee(player, tgt, 'combo_3'); }, 460);
      setTimeout(() => { if (player && player.alive && tgt.alive) triggerMelee(player, tgt, 'combo_5'); }, 980);
    }
  } else if (msg.type === 'preview_room1') {
    initBattle(true, 1);
  } else if (msg.type === 'set_kit' && msg.kit && player) {
    const k = msg.kit;
    let nextBuild;
    let nextColors = {};
    if (k === 'shadow') {
      nextBuild = {
        head: 'shadow', plumes: 'shadow', torso: 'shadow', pelvis: 'shadow',
        pauldrons: 'shadow', arms: 'shadow', legs: 'shadow', boots: 'shadow',
        backpack: 'shadow', wings: 'shadow', shield: 'shadow',
        weapon: 'shadow_sniper', rifleId: 'rifle_03', cannonId: 'shadow_sniper', meleeId: 'long_saber',
        element: 'none', droneMode: 'missile_pod', finish: 'cel_ink',
      };
    } else if (k === 'winged') {
      nextBuild = {
        head: 'winged', plumes: 'winged', torso: 'winged', pelvis: 'winged',
        pauldrons: 'winged', arms: 'winged', legs: 'winged', boots: 'winged',
        backpack: 'winged', wings: 'winged', shield: 'winged',
        weapon: 'winged_greatsword', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'winged_greatsword',
        element: 'ice', droneMode: 'missile_pod', finish: 'cel_ink',
      };
      nextColors = makeWingedHeroColors();
    } else if (k === 'titan') {
      nextBuild = {
        head: 'titan', plumes: 'titan', torso: 'titan', pelvis: 'titan',
        pauldrons: 'titan', arms: 'titan', legs: 'titan', boots: 'titan',
        backpack: 'titan', wings: 'titan', shield: 'titan',
        weapon: 'titan_gatling', rifleId: 'titan_gatling', cannonId: 'cannon_04', meleeId: 'long_saber',
        element: 'fire', droneMode: 'missile_pod', finish: 'cel_ink',
      };
    } else if (k === 'phoenix') {
      nextBuild = {
        head: 'phoenix', plumes: 'phoenix', torso: 'phoenix', pelvis: 'phoenix',
        pauldrons: 'phoenix', arms: 'phoenix', legs: 'phoenix', boots: 'phoenix',
        backpack: 'phoenix', wings: 'phoenix', shield: 'phoenix',
        weapon: 'winged_greatsword', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'winged_greatsword',
        element: 'fire', droneMode: 'missile_pod', finish: 'cel_ink',
      };
    } else if (k === 'blackgold') {
      nextBuild = {
        head: 'blackgold', plumes: 'blackgold', torso: 'blackgold', pelvis: 'blackgold',
        pauldrons: 'blackgold', arms: 'blackgold', legs: 'blackgold', boots: 'blackgold',
        backpack: 'blackgold', wings: 'blackgold', shield: 'blackgold',
        weapon: 'long_saber', rifleId: 'rifle_04', cannonId: 'shadow_sniper', meleeId: 'long_saber',
        element: 'none', droneMode: 'missile_pod', finish: 'cel_ink',
      };
    } else if (k === 'crimson') {
      nextBuild = {
        head: 'crimson', plumes: 'crimson', torso: 'crimson', pelvis: 'crimson',
        pauldrons: 'crimson', arms: 'crimson', legs: 'crimson', boots: 'crimson',
        backpack: 'crimson', wings: 'crimson', shield: 'crimson',
        weapon: 'crimson', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'crimson',
        element: 'fire', droneMode: 'missile_pod', finish: 'cel_ink',
      };
    } else if (k === 'white_sd') {
      nextBuild = {
        head: 'white_sd', plumes: 'none', torso: 'white_sd', pelvis: 'white_sd',
        pauldrons: 'white_sd', arms: 'white_sd', legs: 'white_sd', boots: 'white_sd',
        backpack: 'none', wings: 'none', shield: 'none',
        weapon: 'rifle_03', rifleId: 'rifle_03', cannonId: 'cannon_03', meleeId: 'saber_03',
        element: 'none', droneMode: 'missile_pod', finish: 'cel_ink',
      };
    } else {
      const saved = loadSavedLoadout();
      nextBuild = { ...saved.build };
      nextColors = saved.colors || {};
    }
    player.loadout = { build: nextBuild, colors: nextColors };
    player.stats = computeLoadoutStats(nextBuild);
    const wFam = SD_WEAPON_CATALOG[nextBuild.weapon]?.family;
    player.heldSlot = (wFam === 'saber' || wFam === 'halberd') ? 'melee' : (wFam === 'cannon' || wFam === 'sniper') ? 'cannon' : 'rifle';
    player.weaponSlot = player.heldSlot;
    player.activeWpnId = nextBuild.weapon || nextBuild.rifleId || 'rifle_03';
    hqRenderer.ensureWeaponLoaded(player.activeWpnId);
    if (nextBuild.rifleId) hqRenderer.ensureWeaponLoaded(nextBuild.rifleId);
    if (nextBuild.cannonId) hqRenderer.ensureWeaponLoaded(nextBuild.cannonId);
    if (nextBuild.meleeId) hqRenderer.ensureWeaponLoaded(nextBuild.meleeId);
    addPopup(player.x, player.y + 4.0, player.z,
      k === 'phoenix' ? '🔥 星焰凤凰·精修概念版' : k === 'blackgold' ? '🖤 黑金悬臂翼·精修概念版' : k === 'titan' ? '🛡 重装堡垒 · 六管加特林' : k === 'winged' ? '🪽 光翼强袭·宽翼高模' : k === 'shadow' ? '🎯 暗影狙击·外八高模' : k === 'crimson' ? '🔥 赤曜机神' : k === 'white_sd' ? '🛡 白甲素体' : '⚙ 换装台配置',
      k === 'phoenix' ? '#ff8858' : k === 'blackgold' ? '#fde047' : k === 'titan' ? '#ffbe42' : k === 'winged' ? '#7ed8ff' : k === 'shadow' ? '#68ffea' : '#ffe498', true);
  } else if (msg.type === 'set_rarity' && msg.rarity && player) {
    applyLabRarityScale(msg.rarity, true);
  } else if (msg.type === 'preview_shadow_demo' && player) {
    // Trigger Optical Camo Stealth Dash + Dedicated 4-Stage Sniper Crouch-Brace & Sonic Shot!
    const boss = mechs.find((m) => m.alive && m.isBoss) || mechs.find((m) => m.alive && m.team === 'enemy');
    if (boss) lockedId = boss.id;
    player.heldSlot = 'cannon';
    player.weaponSlot = 'cannon';
    player.activeWpnId = 'shadow_sniper';
    if (player.loadout?.build) {
      player.loadout.build.cannonId = 'shadow_sniper';
      player.loadout.build.weapon = 'shadow_sniper';
    }
    hqRenderer.ensureWeaponLoaded('shadow_sniper');
    player.stealthT = 0.52;
    player.dashT = tuning.dashDur;
    const strafeYaw = player.aimYaw + Math.PI * 0.5;
    player.dashDirX = Math.sin(strafeYaw);
    player.dashDirZ = Math.cos(strafeYaw);
    player.vx = player.dashDirX * tuning.dashSpeed * 0.72;
    player.vz = player.dashDirZ * tuning.dashSpeed * 0.72;
    audio.boostDash();
    addPopup(player.x, player.y + 4.2, player.z, '🎯 光学迷彩切位 → 蹲姿架狙!', '#58ffe8', true);
    // Stage 2: Crouch-brace & focus laser, then Stage 3-4: Heavy Recoil Sonic Sniper Shot + Bolt-Cycle!
    setTimeout(() => {
      if (!player || !player.alive) return;
      player.sniperCharging = true;
      player.sniperCharge = 1.0;
      player.fireAimT = 1.2;
      audio.lockBeep();
    }, 340);
    setTimeout(() => {
      if (!player || !player.alive) return;
      player.sniperCharging = false;
      player.sniperCharge = 0;
      fireSniper(player, boss, 1.0);
    }, 760);
  } else if (msg.type === 'preview_sniper_pose' && player) {
    // Clean close-up 28° demonstration of Two-Handed Sniper Stance -> Crouch Focus -> Heavy Recoil & Bolt-Cycle!
    const boss = mechs.find((m) => m.alive && m.isBoss) || mechs.find((m) => m.alive && m.team === 'enemy');
    if (boss) lockedId = boss.id;
    settings.cameraMode = 'close28';
    player.heldSlot = 'cannon';
    player.weaponSlot = 'cannon';
    player.activeWpnId = 'shadow_sniper';
    if (player.loadout?.build) {
      player.loadout.build.cannonId = 'shadow_sniper';
      player.loadout.build.weapon = 'shadow_sniper';
    }
    hqRenderer.ensureWeaponLoaded('shadow_sniper');
    player.vx = 0; player.vz = 0;
    player.sniperDemoAimT = 0.85;
    player.sniperCharging = true;
    player.sniperCharge = 0.15;
    player.fireAimT = 2.2;
    audio.lockBeep();
    spawnShockwave(player.x, player.y + 1.2, player.z, 3.2, 0.012, [0.35, 2.7, 2.6], 0.25, false);
    addPopup(player.x, player.y + 4.1, player.z, '🎯 狙击架枪 · 激光瞄准蓄力', '#68ffea', true);
  }
});
