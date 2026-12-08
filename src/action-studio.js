// SD GUNDAM NIGHT RAID — Dedicated 3D Mecha Action & VFX Inspection Studio (`action-studio.html`)
// Inspect EVERY action (Idle, Walk, Forward Mach Boost, Reverse Retro-Brake, Jump-Jet Hover,
// Ranged Rifle Recoil, Heavy Cannon, 3-Hit Melee 360° Slash, White-Smoke Missiles, EMP Guard)
// up-close with 360° mouse orbit, zoom, 0.25x slow-mo, live 13-joint angle readout & zero enemy clutter!

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ,
  projectPoint, clamp, wrapAngle,
} from './math.js';
import { createGLEngine } from './gl-engine.js';
import { createAudio } from './audio.js';
import { createSDAssets } from './sd-models.js';
import { createModularMechaLibrary } from './modular-mecha.js';
import { evalMeleeComboPose } from './melee-poses.js';

const glCanvas = document.getElementById('gl');
const engine = createGLEngine(glCanvas, 120, 120);
const audio = createAudio();
const gl = engine.gl;
const assets = createSDAssets(gl);
const modularLib = createModularMechaLibrary(gl);

const KITS = {
  white_sd: { head: 'white_sd', body: 'white_sd', arms: 'white_sd', backpack: 'white_sd', ranged: 'base', melee: 'base', shield: 'base', paint: 'original', ionFx: false },
  hybrid:   { head: 'baihu', body: 'baihu', arms: 'qinglong', backpack: 'goldwing', ranged: 'baihu', melee: 'qinglong', shield: 'goldwing', paint: 'original', ionFx: false },
  baihu:    { head: 'baihu', body: 'baihu', arms: 'baihu', backpack: 'baihu', ranged: 'baihu', melee: 'baihu', shield: 'baihu', paint: 'original', ionFx: false },
  qinglong: { head: 'qinglong', body: 'qinglong', arms: 'qinglong', backpack: 'qinglong', ranged: 'qinglong', melee: 'qinglong', shield: 'qinglong', paint: 'original', ionFx: false },
  goldwing: { head: 'goldwing', body: 'goldwing', arms: 'goldwing', backpack: 'goldwing', ranged: 'goldwing', melee: 'goldwing', shield: 'goldwing', paint: 'original', ionFx: false },
  crimson:  { head: 'crimson', body: 'crimson', arms: 'crimson', backpack: 'crimson', ranged: 'crimson', melee: 'crimson', shield: 'crimson', paint: 'original', ionFx: false },
  abyss:    { head: 'abyss', body: 'abyss', arms: 'abyss', backpack: 'abyss', ranged: 'abyss', melee: 'abyss', shield: 'abyss', paint: 'original', ionFx: false },
  iron:     { head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', ranged: 'iron', melee: 'iron', shield: 'iron', paint: 'original', ionFx: false },
};

let currentKitKey = 'white_sd';
let modularReady = false;
Promise.all(Object.values(KITS).map((b) => modularLib.ensureBuildLoaded(b)))
  .then(() => { modularReady = true; })
  .catch(() => { modularReady = true; });

// ─── STUDIO STATE ────────────────────────────────────────────────────────────
const studio = {
  action: 'idle',      // idle | walk | boost_fwd | reverse_brake | hover | ranged_burst | heavy_cannon | melee_combo | missile_salvo | emp_guard | freeplay
  speed: 1.0,
  paused: false,
  treadmill: true,     // true = keeps mech centered on floor so camera inspects cleanly; false = real world displacement!
  actionTimer: 0,
  subTimer: 0,
};

// Orbit Camera (Mouse Drag 360° + Scroll Zoom!)
const cam = {
  azimuth: 0.58,       // horizontal angle around mech (rad)
  elevation: 0.34,     // vertical elevation angle (rad)
  dist: 12.5,          // distance from mech
  targetAz: 0.58, targetEl: 0.34, targetDist: 12.5,
  pos: [6, 5, 10],
  right: [1, 0, 0], up: [0, 1, 0],
  dragging: false, lastX: 0, lastY: 0,
};

const CAM_PRESETS = {
  front34:  { az: 0.58,  el: 0.34, dist: 12.2 },
  side:     { az: 1.52,  el: 0.24, dist: 11.8 },
  back34:   { az: -2.42, el: 0.34, dist: 12.2 },
  combat38: { az: 0.45,  el: 0.66, dist: 22.0 },
};

// Freeplay keyboard input
const input = { up: false, down: false, left: false, right: false, hover: false, fireHeld: false };

// Showcase Mech State
const mech = {
  x: 0, y: 0.85, z: 0, prevX: 0, prevZ: 0,
  vx: 0, vy: 0, vz: 0,
  moveYaw: 0, aimYaw: 0,
  bank: 0, pitch: 0, wingOpen: 0.25,
  walkPhase: 0, walkBlend: 0,
  isBraking: false, isFwdBoost: false,
  fireAimT: 0, recoilKick: 0, muzzleT: 0,
  meleeT: 0, meleeDur: 0.56, meleeStep: 0, meleeWindowT: 0,
  pendingSlash: null, pendingLandFx: false,
  guardPose: 0, dashT: 0, dustT: 0,
  heldFirearm: 'none', // 'none' | 'rifle' | 'bazooka'
  muzzlePos: [-1.35, 1.5, 2.2],
  backblastPos: [-1.35, 1.5, -1.0],
  hasMuzzlePos: false,
  // Live telemetry readout
  jLegL: 0, jLegR: 0, jArm: 0, jShd: 0, jTorso: 0, jWing: 0,
};

const _handMat = new Float32Array(16);
const _wpnMeta = { needsTail: false, kitKey: null };

function xformPt(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

// FX Pools
let projectiles = [];
let missiles = [];
let slashes = [];
let smokes = [];
let fireballs = [];
let sparks = [];
let rings = [];
let shockwaves = [];

const projMat = mat4Create();
const viewMat = mat4Create();
const vpMat = mat4Create();
const mRoot = mat4Create();
const mTorso = mat4Create();
const mPart = mat4Create();

let time = 0;
let viewW = 1280, viewH = 720;
let fpsSmooth = 60;
let chroma = 0;

// ─── FX HELPERS ──────────────────────────────────────────────────────────────
function pushSmoke(x, y, z, vx, vy, vz, size, grow, r, g, b, alpha, life) {
  if (smokes.length > 320) smokes.shift();
  smokes.push({ x, y, z, vx, vy, vz, size, grow, r, g, b, alpha, life, maxLife: life, seed: (Math.random() * 250) | 0 });
}
function pushFireball(x, y, z, vx, vy, vz, size, grow, r, g, b, life) {
  if (fireballs.length > 80) fireballs.shift();
  fireballs.push({ x, y, z, vx, vy, vz, size, grow, r, g, b, life, maxLife: life, seed: (Math.random() * 250) | 0 });
}
function spawnSparks(x, y, z, count, col, spd = 16) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, p = (Math.random() - 0.15) * 1.1, v = spd * (0.35 + Math.random() * 0.8);
    sparks.push({
      x, y, z, vx: Math.cos(a) * Math.cos(p) * v, vy: Math.abs(Math.sin(p)) * v + 2.2, vz: Math.sin(a) * Math.cos(p) * v,
      r: col[0], g: col[1], b: col[2], size: 0.20 + Math.random() * 0.24, life: 0.24 + Math.random() * 0.28, maxLife: 0.52,
    });
  }
}
function spawnShockwave(x, y, z, maxRad, str, ringCol, life, crispEmp = true) {
  rings.push({ x, y, z, r0: 0.6, r1: maxRad, col: ringCol, life, maxLife: life, crispEmp });
  shockwaves.push({ x, y, z, maxRad, str, life, maxLife: life });
}

// ─── SCRIPTED ACTION CHOREOGRAPHY TRIGGERS ───────────────────────────────────
function fireRifleShot() {
  mech.heldFirearm = 'rifle';
  const yaw = mech.aimYaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const [mx, my, mz] = mech.hasMuzzlePos
    ? mech.muzzlePos
    : [mech.x + fx * 2.2 - Math.cos(yaw) * 1.25, mech.y + 1.45, mech.z + fz * 2.2 + Math.sin(yaw) * 1.25];
  mech.muzzleT = 0.08;
  mech.recoilKick = Math.min(1.0, mech.recoilKick + 0.72);
  mech.fireAimT = 0.7;
  projectiles.push({
    x: mx, y: my, z: mz, vx: fx * 92, vy: 0, vz: fz * 92,
    len: 3.2, width: 0.11, col: [2.0, 1.5, 0.65], life: 0.65,
  });
  // Hot brass casing ejecting sideways from rifle receiver + gunsmoke at exact barrel tip!
  const sx = -Math.cos(yaw), sz = Math.sin(yaw);
  sparks.push({
    x: mx - fx * 1.3, y: my + 0.05, z: mz - fz * 1.3,
    vx: sx * (5.5 + Math.random() * 2.5), vy: 4.0 + Math.random() * 2.0, vz: sz * (5.5 + Math.random() * 2.5),
    r: 2.3, g: 1.7, b: 0.45, size: 0.20, life: 0.45, maxLife: 0.45,
  });
  pushSmoke(mx, my, mz, fx * 4.5, 0.7, fz * 4.5, 0.44, 0.85, 0.50, 0.48, 0.46, 0.36, 0.44);
  audio.autocannon(0.95 + Math.random() * 0.12, 0.07);
}

function fireHeavyBlast() {
  mech.heldFirearm = 'bazooka';
  const yaw = mech.aimYaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const [mx, my, mz] = mech.hasMuzzlePos
    ? mech.muzzlePos
    : [mech.x + fx * 2.5 - Math.cos(yaw) * 1.25, mech.y + 1.55, mech.z + fz * 2.5 + Math.sin(yaw) * 1.25];
  const [bx, by, bz] = mech.hasMuzzlePos
    ? mech.backblastPos
    : [mx - fx * 3.6, my, mz - fz * 3.6];
  mech.muzzleT = 0.14; mech.recoilKick = 1.25; mech.fireAimT = 0.95;
  if (!studio.treadmill) { mech.vx -= fx * 8; mech.vz -= fz * 8; }
  projectiles.push({
    x: mx, y: my, z: mz, vx: fx * 68, vy: -1.6, vz: fz * 68,
    len: 4.4, width: 0.28, col: [2.4, 1.0, 0.28], life: 0.52, isHeavy: true,
  });
  // Muzzle blast fire + smoke directly at bazooka mouth + REAL REAR BACKBLAST smoke out the back of the tube!
  pushFireball(mx, my, mz, fx * 5, 0.8, fz * 5, 1.15, 1.8, 0.85, 0.65, 0.42, 0.18);
  pushSmoke(mx, my, mz, fx * 5.0, 1.1, fz * 5.0, 1.2, 2.0, 0.48, 0.44, 0.40, 0.52, 0.65);
  pushSmoke(bx, by, bz, -fx * 9.0, 0.9, -fz * 9.0, 1.3, 2.4, 0.52, 0.46, 0.40, 0.56, 0.72);
  spawnSparks(bx, by, bz, 6, [2.4, 1.3, 0.4], 12);
  spawnShockwave(mx, my, mz, 4.6, 0.015, [2.1, 1.15, 0.35], 0.24, true);
  audio.heavyCannon();
}

function spawnMeleeSlashVfx(stepIdx) {
  const yaw = mech.aimYaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const heavy = stepIdx === 2;
  const tilt = stepIdx === 0 ? -0.34 : stepIdx === 1 ? -0.38 : 0;
  const slashY = mech.y + (stepIdx === 0 ? 1.45 : stepIdx === 1 ? 1.65 : 1.85);
  slashes.push({
    x: mech.x + (heavy ? 0 : fx * 1.15), y: slashY, z: mech.z + (heavy ? 0 : fz * 1.15),
    yaw, sweepDir: stepIdx === 1 ? -1 : 1, tilt,
    radius: heavy ? 4.9 : 3.9, span: heavy ? Math.PI * 2 : 2.65,
    col: stepIdx === 2 ? [0.45, 2.35, 2.75] : [0.28, 2.2, 1.85],
    width: heavy ? 1.38 : 0.96, coreW: heavy ? 0.45 : 0.30,
    life: heavy ? 0.44 : 0.28, maxLife: heavy ? 0.44 : 0.28,
  });
  if (heavy) {
    spawnShockwave(mech.x, mech.y + 1.35, mech.z, 7.8, 0.016, [0.45, 2.2, 2.6], 0.34, true);
    spawnSparks(mech.x, mech.y + 1.4, mech.z, 10, [0.85, 2.2, 2.8], 16);
  }
  audio.saberSlash(stepIdx);
}

function triggerMeleeHit(stepIdx) {
  mech.heldFirearm = 'none';
  const yaw = mech.aimYaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  mech.meleeStep = stepIdx;
  const heavy = stepIdx === 2;
  mech.meleeDur = stepIdx === 0 ? 0.56 : stepIdx === 1 ? 0.58 : 0.96;
  mech.meleeT = mech.meleeDur;
  mech.meleeWindowT = 1.25;
  mech.pendingSlash = { step: stepIdx, triggerU: stepIdx === 1 ? 0.18 : 0.22, fired: false };
  mech.pendingLandFx = heavy;
  if (!studio.treadmill) { mech.vx = fx * (heavy ? 18 : 12); mech.vz = fz * (heavy ? 18 : 12); }
}

function triggerMissileSalvo() {
  const yaw = mech.aimYaw;
  audio.missileLaunch();
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ang = yaw + side * (0.95 + Math.floor(i / 2) * 0.38);
    missiles.push({
      x: mech.x + Math.cos(yaw) * side * 1.0, y: mech.y + 1.9, z: mech.z - Math.sin(yaw) * side * 1.0,
      vx: Math.sin(ang) * 16, vy: 7.5 + (i % 2) * 3.5, vz: Math.cos(ang) * 16,
      tx: mech.x + Math.sin(yaw) * 26, ty: 1.0, tz: mech.z + Math.cos(yaw) * 26,
      age: 0, life: 1.9, puffT: 0,
    });
  }
}

function triggerEmpGuard() {
  mech.guardPose = 1.0;
  chroma = Math.max(chroma, 0.42);
  spawnShockwave(mech.x, mech.y + 1.0, mech.z, 12.0, 0.028, [1.6, 1.75, 1.9], 0.42, true);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pushSmoke(mech.x + Math.cos(a) * 2.2, 0.45, mech.z + Math.sin(a) * 2.2, Math.cos(a) * 9, 1.0, Math.sin(a) * 9, 1.8, 2.4, 0.46, 0.39, 0.32, 0.48, 0.85);
  }
  audio.empPulse();
}

function setAction(act) {
  studio.action = act;
  studio.actionTimer = 0;
  studio.subTimer = 0;
  mech.x = 0; mech.z = 0; mech.y = 0.85; mech.vx = 0; mech.vy = 0; mech.vz = 0;
  mech.moveYaw = 0; mech.aimYaw = 0;
  mech.meleeT = 0; mech.meleeWindowT = 0; mech.isBraking = false; mech.isFwdBoost = false;
  mech.dashT = 0; mech.fireAimT = 0; mech.recoilKick = 0; mech.guardPose = 0;
  mech.heldFirearm = act === 'ranged_burst' ? 'rifle' : act === 'heavy_cannon' ? 'bazooka' : 'none';
  mech.hasMuzzlePos = false;
  engine.clearDecals();

  document.querySelectorAll('#left-panel .act-btn').forEach((b) => b.classList.toggle('active', b.dataset.action === act));
  document.getElementById('cur-act-tag').textContent = act.toUpperCase();

  // Trigger instant visual kick for burst actions!
  if (act === 'boost_fwd') {
    spawnShockwave(0, 1.0, -0.8, 5.5, 0.015, [0.85, 1.85, 2.35], 0.28, true);
    audio.boostDash();
  } else if (act === 'reverse_brake') {
    spawnShockwave(0, 1.1, 1.0, 5.0, 0.014, [2.1, 1.35, 0.55], 0.28, true);
    audio.boostDash();
  } else if (act === 'heavy_cannon') {
    studio.subTimer = 1.25; // fires cleanly right after 1st frame computes exact bazooka muzzle matrix!
  } else if (act === 'melee_combo') {
    triggerMeleeHit(0);
  } else if (act === 'missile_salvo') {
    triggerMissileSalvo();
  } else if (act === 'emp_guard') {
    triggerEmpGuard();
  }
}

// ─── STEP SIMULATION ─────────────────────────────────────────────────────────
function stepAction(dt) {
  studio.actionTimer += dt;
  studio.subTimer += dt;

  if (mech.muzzleT > 0) mech.muzzleT = Math.max(0, mech.muzzleT - dt);
  if (mech.recoilKick > 0) mech.recoilKick = Math.max(0, mech.recoilKick - dt * 5.2);
  if (mech.fireAimT > 0) mech.fireAimT = Math.max(0, mech.fireAimT - dt);
  if (mech.meleeT > 0) {
    mech.meleeT = Math.max(0, mech.meleeT - dt);
    const u = clamp(1 - mech.meleeT / Math.max(0.01, mech.meleeDur), 0, 1);
    if (mech.pendingSlash && !mech.pendingSlash.fired && u >= mech.pendingSlash.triggerU) {
      mech.pendingSlash.fired = true;
      spawnMeleeSlashVfx(mech.pendingSlash.step);
    }
    if (mech.pendingLandFx && u >= 0.68) {
      mech.pendingLandFx = false;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + Math.random() * 0.4;
        pushSmoke(mech.x + Math.cos(a) * 1.1, 0.28, mech.z + Math.sin(a) * 1.1, Math.cos(a) * 6.5, 0.8, Math.sin(a) * 6.5, 1.3, 1.8, 0.48, 0.42, 0.34, 0.48, 0.72);
      }
      spawnShockwave(mech.x, 0.25, mech.z, 4.6, 0.010, [1.2, 1.6, 1.8], 0.24, true);
    }
  }
  if (mech.meleeWindowT > 0) mech.meleeWindowT = Math.max(0, mech.meleeWindowT - dt);
  if (mech.dashT > 0) mech.dashT = Math.max(0, mech.dashT - dt);

  const act = studio.action;
  mech.isFwdBoost = false;
  mech.isBraking = false;
  let targetPitch = 0, targetBank = 0, targetY = 0.85, targetWing = 0.25;
  let isWalking = false;

  if (act === 'idle') {
    targetY = 0.85 + Math.sin(time * 2.4) * 0.04;
    mech.walkBlend *= Math.exp(-8 * dt);
    mech.guardPose *= Math.exp(-8 * dt);
  } else if (act === 'walk') {
    isWalking = true;
    const prevStep = Math.floor(mech.walkPhase / Math.PI);
    mech.walkPhase += 6.2 * dt;
    mech.walkBlend += (1 - mech.walkBlend) * Math.min(1, dt * 10);
    targetPitch = 0.13 + Math.abs(Math.sin(mech.walkPhase)) * 0.08;
    targetBank = Math.cos(mech.walkPhase) * 0.09;
    if (!studio.treadmill) { mech.vz = 11.5; }
    const curStep = Math.floor(mech.walkPhase / Math.PI);
    if (curStep !== prevStep) {
      const side = (curStep & 1) === 0 ? 1 : -1;
      pushSmoke(mech.x + side * 0.62, 0.25, mech.z - 0.1, 0, 0.7, -3.5, 0.85, 1.15, 0.44, 0.37, 0.29, 0.40, 0.60);
    }
  } else if (act === 'boost_fwd') {
    mech.isFwdBoost = true;
    mech.dashT = 0.25;
    mech.walkBlend *= Math.exp(-10 * dt);
    targetPitch = 0.54;
    targetWing = 1.25;
    targetY = 1.15 + Math.sin(time * 9) * 0.05;
    if (!studio.treadmill) { mech.vz = 28; }
    if (studio.subTimer >= 1.4) {
      studio.subTimer = 0;
      spawnShockwave(mech.x, mech.y + 1.0, mech.z - 0.9, 5.8, 0.015, [0.85, 1.85, 2.35], 0.28, true);
      spawnSparks(mech.x, mech.y + 1.1, mech.z - 1.1, 8, [0.55, 1.85, 2.45], 14);
    }
    mech.dustT -= dt;
    if (mech.dustT <= 0) {
      mech.dustT = 0.035;
      pushSmoke(mech.x + (Math.random() - 0.5) * 0.8, 0.38, mech.z - 1.3, (Math.random() - 0.5) * 2.5, 1.0, -11.0, 1.45, 2.0, 0.44, 0.38, 0.30, 0.46, 0.75);
      if (studio.treadmill) {
        engine.stampDriftLine(mech.x - 0.62, mech.z, mech.x - 0.62, mech.z - 2.6, 1.5, 0.45, false);
        engine.stampDriftLine(mech.x + 0.62, mech.z, mech.x + 0.62, mech.z - 2.6, 1.5, 0.45, false);
      }
    }
  } else if (act === 'reverse_brake') {
    mech.isBraking = true;
    mech.dashT = 0.25;
    mech.walkBlend *= Math.exp(-10 * dt);
    targetPitch = -0.42;
    targetWing = 0.92;
    targetY = 0.88;
    if (!studio.treadmill) { mech.vz = -20; }
    if (studio.subTimer >= 1.5) {
      studio.subTimer = 0;
      spawnShockwave(mech.x, mech.y + 1.1, mech.z + 1.0, 5.2, 0.014, [2.1, 1.35, 0.55], 0.28, true);
    }
    mech.dustT -= dt;
    if (mech.dustT <= 0) {
      mech.dustT = 0.036;
      for (const s of [-0.62, 0.62]) {
        pushSmoke(mech.x + s, 0.35, mech.z + 0.6, s * 2.8, 1.35, 6.5, 1.25, 1.8, 0.46, 0.39, 0.30, 0.48, 0.72);
        sparks.push({
          x: mech.x + s, y: 0.16, z: mech.z + 0.35,
          vx: s * 3.5 + (Math.random() - 0.5) * 2, vy: 2.4 + Math.random() * 2.8, vz: 6.5 + Math.random() * 4,
          r: 2.5, g: 1.4, b: 0.35, size: 0.22, life: 0.32, maxLife: 0.32,
        });
      }
    }
  } else if (act === 'hover') {
    targetY = 4.6 + Math.sin(time * 2.6) * 0.45;
    targetWing = 1.25;
    targetPitch = 0.08 + Math.sin(time * 2.0) * 0.06;
    mech.walkBlend *= Math.exp(-10 * dt);
    mech.dustT -= dt;
    if (mech.dustT <= 0) {
      mech.dustT = 0.06;
      const a = Math.random() * Math.PI * 2;
      pushSmoke(mech.x + Math.cos(a) * 1.4, 0.25, mech.z + Math.sin(a) * 1.4, Math.cos(a) * 6.5, 0.4, Math.sin(a) * 6.5, 1.3, 1.9, 0.44, 0.38, 0.30, 0.38, 0.72);
    }
  } else if (act === 'ranged_burst') {
    mech.fireAimT = 0.5;
    mech.walkBlend *= Math.exp(-10 * dt);
    if (studio.subTimer >= 0.165) {
      studio.subTimer = 0;
      fireRifleShot();
    }
  } else if (act === 'heavy_cannon') {
    mech.fireAimT = 0.5;
    mech.walkBlend *= Math.exp(-10 * dt);
    if (studio.subTimer >= 1.35) {
      studio.subTimer = 0;
      fireHeavyBlast();
    }
  } else if (act === 'melee_combo') {
    mech.walkBlend *= Math.exp(-10 * dt);
    const nextBeat = mech.meleeStep === 0 ? 0.56 : mech.meleeStep === 1 ? 0.58 : 1.24;
    if (studio.subTimer >= nextBeat) {
      studio.subTimer = 0;
      triggerMeleeHit((mech.meleeStep + 1) % 3);
    }
  } else if (act === 'missile_salvo') {
    targetWing = 0.85;
    mech.walkBlend *= Math.exp(-10 * dt);
    if (studio.subTimer >= 2.2) {
      studio.subTimer = 0;
      triggerMissileSalvo();
    }
  } else if (act === 'emp_guard') {
    mech.guardPose += (1.0 - mech.guardPose) * Math.min(1, dt * 14);
    mech.walkBlend *= Math.exp(-10 * dt);
    if (studio.subTimer >= 1.8) {
      studio.subTimer = 0;
      triggerEmpGuard();
    }
  } else if (act === 'freeplay') {
    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const il = Math.hypot(ix, iz);
    if (il > 0) { ix /= il; iz /= il; }
    mech.vx += ix * 72 * dt; mech.vz += iz * 72 * dt;
    const damp = Math.exp(-4.6 * dt);
    mech.vx *= damp; mech.vz *= damp;
    const spd = Math.hypot(mech.vx, mech.vz);
    if (spd > 1.8) {
      mech.moveYaw = wrapAngle(mech.moveYaw + wrapAngle(Math.atan2(mech.vx, mech.vz) - mech.moveYaw) * Math.min(1, dt * 10));
      mech.aimYaw = mech.moveYaw;
      isWalking = !input.hover && mech.dashT <= 0;
      if (isWalking) { mech.walkPhase += Math.max(5.2, spd * 0.72) * dt; mech.walkBlend += (1 - mech.walkBlend) * Math.min(1, dt * 10); }
    } else mech.walkBlend *= Math.exp(-10 * dt);
    targetY = input.hover ? 5.2 : 0.85;
    targetWing = input.hover || mech.dashT > 0 ? 1.25 : 0.35;
    targetPitch = mech.dashT > 0 ? 0.50 : isWalking ? 0.14 : 0;
    if (input.fireHeld && studio.subTimer >= 0.15) { studio.subTimer = 0; fireRifleShot(); }
  }

  // Apply smooth position & orientation
  mech.pitch += (targetPitch - mech.pitch) * Math.min(1, dt * 12);
  mech.bank += (targetBank - mech.bank) * Math.min(1, dt * 12);
  mech.wingOpen += (targetWing - mech.wingOpen) * Math.min(1, dt * 10);
  mech.y += (targetY - mech.y) * Math.min(1, dt * 10);

  if (!studio.treadmill || act === 'freeplay') {
    mech.prevX = mech.x; mech.prevZ = mech.z;
    mech.x = clamp(mech.x + mech.vx * dt, -48, 48);
    mech.z = clamp(mech.z + mech.vz * dt, -48, 48);
    const spd = Math.hypot(mech.vx, mech.vz);
    if (spd > 10 && mech.y < 2.2) {
      const rx = Math.cos(mech.moveYaw) * 0.64, rz = -Math.sin(mech.moveYaw) * 0.64;
      engine.stampDriftLine(mech.prevX - rx, mech.prevZ - rz, mech.x - rx, mech.z - rz, 1.5, 0.7, false);
      engine.stampDriftLine(mech.prevX + rx, mech.prevZ + rz, mech.x + rx, mech.z + rz, 1.5, 0.7, false);
    }
    if (act !== 'freeplay') { mech.vx *= Math.exp(-3.5 * dt); mech.vz *= Math.exp(-3.5 * dt); }
  } else {
    mech.x *= Math.exp(-8 * dt); mech.z *= Math.exp(-8 * dt);
  }

  // Step projectiles, missiles, smokes, fireballs, sparks, slashes, rings
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
    if (p.life <= 0 || p.y <= 0.15) {
      if (p.isHeavy) {
        pushFireball(p.x, Math.max(0.4, p.y), p.z, 0, 2.5, 0, 2.0, 3.0, 0.72, 0.58, 0.44, 0.35);
        for (let k = 0; k < 5; k++) {
          const a = Math.random() * Math.PI * 2;
          pushSmoke(p.x, Math.max(0.4, p.y), p.z, Math.cos(a) * 4, 2.2, Math.sin(a) * 4, 1.6, 2.2, 0.44, 0.36, 0.28, 0.55, 1.2);
        }
        spawnSparks(p.x, Math.max(0.4, p.y), p.z, 10, [2.1, 1.2, 0.4], 18);
      }
      projectiles.splice(i, 1);
    }
  }
  for (let i = missiles.length - 1; i >= 0; i--) {
    const ms = missiles[i]; ms.age += dt; ms.life -= dt;
    if (ms.age > 0.14) {
      const dx = ms.tx - ms.x, dy = ms.ty - ms.y, dz = ms.tz - ms.z;
      const des = Math.atan2(dx, dz), cur = Math.atan2(ms.vx, ms.vz);
      const next = cur + clamp(wrapAngle(des - cur), -6.5 * dt, 6.5 * dt);
      const sp = Math.min(46, Math.hypot(ms.vx, ms.vz) + 38 * dt);
      ms.vx = Math.sin(next) * sp; ms.vz = Math.cos(next) * sp;
      ms.vy += clamp(dy * 4.5 - ms.vy * 2.8, -28, 28) * dt;
    }
    ms.x += ms.vx * dt; ms.y += ms.vy * dt; ms.z += ms.vz * dt;
    ms.puffT -= dt;
    if (ms.puffT <= 0) {
      ms.puffT = 0.017;
      pushSmoke(ms.x, ms.y, ms.z, 0.4, 0.35, -0.3, 0.26, 1.1, 0.62, 0.65, 0.68, 0.54, 0.95);
    }
    if (ms.life <= 0 || ms.y <= 0.25) {
      pushFireball(ms.x, Math.max(0.4, ms.y), ms.z, 0, 2.0, 0, 1.6, 2.4, 0.7, 0.58, 0.45, 0.30);
      spawnSparks(ms.x, Math.max(0.4, ms.y), ms.z, 8, [2.0, 1.2, 0.4], 16);
      missiles.splice(i, 1);
    }
  }
  for (let i = smokes.length - 1; i >= 0; i--) {
    const s = smokes[i]; s.life -= dt; if (s.life <= 0) { smokes.splice(i, 1); continue; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vx *= Math.exp(-1.5 * dt); s.vz *= Math.exp(-1.5 * dt); s.size += s.grow * dt;
  }
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const f = fireballs[i]; f.life -= dt; if (f.life <= 0) { fireballs.splice(i, 1); continue; }
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.size += f.grow * dt;
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i]; sp.life -= dt; if (sp.life <= 0) { sparks.splice(i, 1); continue; }
    sp.vy -= 24 * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt;
    if (sp.y < 0.12) { sp.y = 0.12; sp.vy *= -0.45; sp.vx *= 0.65; sp.vz *= 0.65; }
  }
  for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].life -= dt; if (slashes[i].life <= 0) slashes.splice(i, 1); }
  for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
  for (let i = shockwaves.length - 1; i >= 0; i--) { shockwaves[i].life -= dt; if (shockwaves[i].life <= 0) shockwaves.splice(i, 1); }
}

// ─── CAMERA & RENDER ─────────────────────────────────────────────────────────
function stepCamera(dt) {
  cam.azimuth += (cam.targetAz - cam.azimuth) * Math.min(1, dt * 10);
  cam.elevation += (cam.targetEl - cam.elevation) * Math.min(1, dt * 10);
  cam.dist += (cam.targetDist - cam.dist) * Math.min(1, dt * 10);

  const lookX = mech.x, lookY = mech.y + 1.15, lookZ = mech.z;
  const ch = Math.cos(cam.elevation);
  cam.pos[0] = lookX + Math.sin(cam.azimuth) * ch * cam.dist;
  cam.pos[1] = Math.max(1.2, lookY + Math.sin(cam.elevation) * cam.dist);
  cam.pos[2] = lookZ + Math.cos(cam.azimuth) * ch * cam.dist;

  let fx = lookX - cam.pos[0], fy = lookY - cam.pos[1], fz = lookZ - cam.pos[2];
  const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  cam.right = [rx, 0, rz];
  cam.up = [ry * fz - rz * fy, rz * fx - rx * fz, rx * fy - ry * fx];

  engine.setCameraClip(0.5, 280.0);
  mat4Perspective(projMat, 38 * Math.PI / 180, viewW / Math.max(1, viewH), 0.5, 280.0);
  mat4LookAt(viewMat, cam.pos[0], cam.pos[1], cam.pos[2], lookX, lookY, lookZ, 0, 1, 0);
  mat4Multiply(vpMat, projMat, viewMat);
}

function pushCamBillboard(x, y, z, size, r, g, b, a, seed = -1) {
  const hs = size * 0.5;
  const rx = cam.right[0] * hs, ry = cam.right[1] * hs, rz = cam.right[2] * hs;
  const ux = cam.up[0] * hs, uy = cam.up[1] * hs, uz = cam.up[2] * hs;
  const p0 = [x - rx - ux, y - ry - uy, z - rz - uz], p1 = [x + rx - ux, y + ry - uy, z + rz - uz];
  const p2 = [x + rx + ux, y + ry + uy, z + rz + uz], p3 = [x - rx + ux, y - ry + uy, z - rz + uz];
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
function pushRibbon(points, r, g, b, baseAlpha, baseWidth) {
  if (points.length < 2) return;
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1], p1 = points[i], dx = p1.x - p0.x, dz = p1.z - p0.z, l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l, t0 = (i - 1) / (points.length - 1), t1 = i / (points.length - 1);
    const w0 = (p0.w ?? baseWidth) * t0, w1 = (p1.w ?? baseWidth) * t1;
    engine.fxQuad([p0.x - nx * w0, p0.y, p0.z - nz * w0], [p1.x - nx * w1, p1.y, p1.z - nz * w1], [p1.x + nx * w1, p1.y, p1.z + nz * w1], [p0.x + nx * w0, p0.y, p0.z + nz * w0], r, g, b, baseAlpha * t1);
  }
}

function render() {
  // Clean 3-Point Studio Rim/Key Lighting so EVERY armor bevel & moving joint reads crystal clear!
  const lights = [
    { x: mech.x + 8,  y: mech.y + 9,  z: mech.z + 9,  r: 36, cr: 0.85, cg: 0.92, cb: 1.0,  intensity: 1.45 }, // Key
    { x: mech.x - 9,  y: mech.y + 4,  z: mech.z - 8,  r: 30, cr: 1.0,  cg: 0.62, cb: 0.28, intensity: 1.05 }, // Warm Rim
    { x: mech.x,      y: mech.y + 1.1, z: mech.z - 1.6, r: 12, cr: 0.25, cg: 0.85, cb: 1.0, intensity: mech.isFwdBoost ? 1.65 : 0.65 },
  ];
  if (mech.isBraking) lights.push({ x: mech.x, y: mech.y + 1.2, z: mech.z + 1.6, r: 12, cr: 1.0, cg: 0.58, cb: 0.18, intensity: 1.45 });
  if (mech.muzzleT > 0) lights.push({ x: mech.x, y: mech.y + 1.3, z: mech.z + 2.2, r: 14, cr: 1.0, cg: 0.78, cb: 0.35, intensity: 1.55 });
  engine.setLights(lights);

  engine.beginScene(vpMat, cam.pos);
  engine.drawTerrain(time);

  // Draw Articulated 13-Joint .GLB Mecha
  if (modularReady) {
    engine.beginPBRMeshes();
    const wBlend = mech.walkBlend, wSin = Math.sin(mech.walkPhase) * wBlend, wBounce = Math.abs(wSin) * 0.18;
    const sc = 1.05;
    const meleePose = mech.meleeT > 0
      ? evalMeleeComboPose(mech.meleeStep, clamp(1 - mech.meleeT / Math.max(0.01, mech.meleeDur), 0, 1))
      : null;

    const effPitch = mech.pitch + (meleePose ? meleePose.bodyPitch : 0);
    const effBank = mech.bank + (meleePose ? meleePose.bodyBank : 0);
    const effY = Math.max(0.05, mech.y - 0.72 + (meleePose ? meleePose.yOff : 0)) + wBounce;

    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, mech.x, effY, mech.z);
    mat4RotateY(mRoot, mRoot, mech.moveYaw);
    mat4RotateZ(mRoot, mRoot, effBank);
    mat4RotateX(mRoot, mRoot, effPitch);
    mat4Scale(mRoot, mRoot, sc, sc, sc);

    const kick = mech.recoilKick, aiming = mech.fireAimT > 0 || mech.heldFirearm !== 'none', gp = mech.guardPose;
    let meleeTorsoYaw = 0, armPitch = -0.14, armYaw = -0.14, armRoll = 0.06;
    let wristYaw = 0, wristPitch = 0;
    let shPitch = -0.16, shYaw = 0, shRoll = 0;

    if (meleePose) {
      meleeTorsoYaw = meleePose.torsoYaw;
      armPitch = meleePose.armPitch; armYaw = meleePose.armYaw; armRoll = meleePose.armRoll;
      wristYaw = meleePose.wristYaw; wristPitch = meleePose.wristPitch;
      shPitch = meleePose.shPitch; shYaw = meleePose.shYaw; shRoll = meleePose.shRoll;
    } else if (aiming || kick > 0.01) {
      // Crisp bladed right-handed shooter stance: torso & arm yaw cancel to EXACT 0° dead-straight along +Z!
      meleeTorsoYaw = -0.18 - kick * 0.06;
      armPitch = -0.48 - kick * 0.20; armYaw = 0.10; armRoll = -0.06;
      wristYaw = -(meleeTorsoYaw + armYaw);
      shPitch = -0.38; shYaw = -0.42; shRoll = 0.18;
    } else if (gp > 0.05) {
      shYaw = -gp * 1.08; shPitch = -gp * 0.62; shRoll = gp * 0.42;
      armPitch = -0.28; armYaw = -0.18;
    } else if (mech.isBraking) {
      armPitch = -0.24; armYaw = -0.16;
      shPitch = -0.58; shYaw = -0.84; shRoll = 0.30;
    } else if (mech.isFwdBoost) {
      armPitch = 0.28; armYaw = -0.22;
      shPitch = 0.26; shYaw = 0.26;
    } else if (wBlend > 0.05) {
      armPitch = -wSin * 0.52 - 0.12 * wBlend;
      shPitch = wSin * 0.58 - 0.14 * wBlend;
    }

    const walkTorsoTwist = (wBlend > 0.05 && mech.meleeT <= 0 && !aiming) ? -wSin * 0.24 : 0;
    const torsoTwist = wrapAngle(mech.aimYaw - mech.moveYaw) + meleeTorsoYaw + walkTorsoTwist;
    mat4Translate(mTorso, mRoot, 0, 1.42, -0.03);
    mat4RotateY(mTorso, mTorso, torsoTwist);
    mat4Translate(mTorso, mTorso, 0, -1.42, 0.03);

    let legAngWpn = 0, legAngShd = 0;
    if (meleePose) { legAngWpn = meleePose.legAngWpn; legAngShd = meleePose.legAngShd; }
    else if (mech.isBraking) { legAngWpn = -0.78; legAngShd = -0.64; }
    else if (mech.isFwdBoost) { legAngWpn = 0.94; legAngShd = 0.80; }
    else if (wBlend > 0.05) { legAngWpn = wSin * 0.90; legAngShd = -wSin * 0.90; }
    else if (mech.y > 2.0) { legAngWpn = 0.48 + Math.sin(time * 3.5) * 0.08; legAngShd = 0.30 - Math.sin(time * 3.5) * 0.08; }
    else { legAngWpn = Math.sin(time * 2.4) * 0.04; legAngShd = -Math.sin(time * 2.4) * 0.04; }

    const effWing = mech.wingOpen + (meleePose ? meleePose.wingBoost : 0);
    mech.jPitch = effPitch; mech.jBank = effBank;
    mech.jLegL = legAngWpn; mech.jLegR = legAngShd; mech.jArm = armPitch; mech.jShd = shPitch; mech.jTorso = torsoTwist; mech.jWing = effWing;

    const useFirearm = mech.heldFirearm !== 'none' && mech.meleeT <= 0;
    modularLib.drawArticulatedModularMecha(
      (bucket, mat) => engine.drawPBRMesh(bucket, mat, { tint: [1, 1, 1], alpha: 1.0, flash: 0 }),
      mPart, mRoot, mTorso, KITS[currentKitKey],
      {
        legAngWpn, legAngShd,
        legSplay: Math.abs(effBank) * 0.24 + (mech.isBraking ? 0.16 : 0) + (meleePose ? meleePose.legSplay : 0),
        headYaw: clamp(-meleeTorsoYaw * 0.4 - walkTorsoTwist * 0.5, -0.35, 0.35),
        headPitch: clamp(-effPitch * 0.35, -0.25, 0.25),
        plumeSway: Math.sin(time * 4.5) * 0.09,
        plumePitch: (mech.isFwdBoost || (meleePose && meleePose.jetOn)) ? -0.45 : mech.isBraking ? 0.18 : -0.05,
        wingFlare: 0.10 + effWing * 0.48, wingDrift: 0,
        armPitch, armYaw, armRoll,
        preferMeleeMesh: !useFirearm,
        hideGlbWeapon: useFirearm,
        wristYaw: useFirearm ? -(meleeTorsoYaw + armYaw) : wristYaw,
        wristPitchComp: useFirearm ? (-armPitch * 0.85) : wristPitch,
        outHandMat: _handMat,
        outWpnMeta: _wpnMeta,
        shYaw, shPitch, shRoll,
      }
    );
    engine.beginMeshes();

    // Draw Handheld 3D Assault Rifle / Heavy Bazooka directly in the fist + compute EXACT 3D Muzzle Tip!
    if (useFirearm) {
      const isBaz = mech.heldFirearm === 'bazooka';
      const gunMesh = isBaz ? assets.mechBazooka : assets.mechRifle;
      if (gunMesh) engine.drawMesh(gunMesh, _handMat, { outline: 0.015 });
      const mzLocal = isBaz ? [0, 0.28, 2.48] : [0, 0.22, 2.08];
      mech.muzzlePos = xformPt(_handMat, mzLocal[0], mzLocal[1], mzLocal[2]);
      mech.backblastPos = xformPt(_handMat, 0, 0.28, -1.45);
      mech.hasMuzzlePos = true;

      // Exact barrel-mounted muzzle flash!
      if (mech.muzzleT > 0 && assets.muzzleFlash) {
        const ms = (mech.muzzleT / (isBaz ? 0.14 : 0.08)) * (isBaz ? 1.55 : 0.92);
        mat4Translate(mPart, _handMat, mzLocal[0], mzLocal[1], mzLocal[2] + 0.08);
        mat4RotateZ(mPart, mPart, time * 28);
        mat4Scale(mPart, mPart, ms, ms, ms);
        engine.drawMesh(assets.muzzleFlash, mPart, { tint: isBaz ? [1.5, 0.9, 0.3] : [1.1, 0.88, 0.42], alpha: 0.92, outline: 0, doubleSided: true });
      }
    } else if (_wpnMeta.needsTail && assets.halberdTail) {
      // Complete crimson-mecha.glb's missing lower halberd tail shaft cleanly behind the fist!
      mat4RotateX(mPart, _handMat, -0.18);
      engine.drawMesh(assets.halberdTail, mPart, { outline: 0.01 });
    } else if (!_wpnMeta.kitKey && (mech.meleeT > 0 || studio.action === 'melee_combo') && assets.gundam?.saberBlade) {
      // Bare-hand prototype mechs (like white_sd) ignite a crisp Beam Saber in the empty right fist during melee!
      engine.drawMesh(assets.gundam.saberBlade, _handMat, { outline: 0.012 });
    }

    // Rear Mach Thruster Plumes (Boost / Hover / Melee Boost-Slash!)
    if (mech.isFwdBoost || mech.y > 1.8 || (meleePose && meleePose.jetOn)) {
      const len = (mech.isFwdBoost ? 3.2 : (meleePose && meleePose.jetOn) ? 2.25 : 1.55) * (0.88 + Math.random() * 0.22);
      const w = mech.isFwdBoost ? 1.15 : 0.80;
      for (const sx of [-0.28, 0.28]) {
        mat4Translate(mPart, mTorso, sx, 1.66, -0.98);
        mat4RotateX(mPart, mPart, -0.26);
        mat4Scale(mPart, mPart, w, w, len);
        engine.drawMesh(assets.thrusterCyan, mPart, { flash: 0, alpha: 0.90, outline: 0 });
      }
    }
    // Forward Chest Retro-Thrusters (Reverse / Hard Brake!)
    if (mech.isBraking) {
      const rLen = 2.15 * (0.88 + Math.random() * 0.24);
      for (const sx of [-0.46, 0.46]) {
        mat4Translate(mPart, mTorso, sx, 1.72, 0.85);
        mat4RotateY(mPart, mPart, Math.PI);
        mat4RotateX(mPart, mPart, 0.22);
        mat4Scale(mPart, mPart, 0.72, 0.72, rLen);
        engine.drawMesh(assets.thrusterAmber, mPart, { flash: 0, alpha: 0.90, outline: 0 });
      }
    }
    // Energy Beam Shield during EMP / Guard
    if (gp > 0.1) {
      mat4Translate(mPart, mTorso, 0, 1.75, 1.85);
      mat4RotateZ(mPart, mPart, time * 2.2);
      mat4Scale(mPart, mPart, gp * 1.15, gp * 1.15, gp * 1.15);
      engine.drawMesh(assets.beamShield, mPart, { tint: [0.45, 1.75, 2.1], alpha: 0.55 * gp, outline: 0, doubleSided: true });
    }
  }

  engine.snapshotDepth();

  // Studio floor subtle reference ring + mech contact shadow
  engine.fxReset();
  pushGroundQuad(mech.x, 0.06, mech.z, 2.1, 0.01, 0.015, 0.02, 0.65);
  engine.fxFlush(vpMat, 1, false);

  // Volumetric FBM Smoke
  smokes.sort((a, b) => ((b.x - cam.pos[0]) ** 2 + (b.z - cam.pos[2]) ** 2) - ((a.x - cam.pos[0]) ** 2 + (a.z - cam.pos[2]) ** 2));
  engine.fxReset();
  for (const p of smokes) {
    const k = p.life / p.maxLife, fade = Math.min(1, (1 - k) * 6) * Math.pow(k, 0.72);
    pushCamBillboard(p.x, p.y, p.z, p.size, p.r, p.g, p.b, p.alpha * fade, p.seed);
  }
  engine.fxFlush(vpMat, 3, false, { time, softDepth: true });

  // Blackbody Fireballs
  engine.fxReset();
  for (const fb of fireballs) pushCamBillboard(fb.x, fb.y, fb.z, fb.size, fb.r, fb.g, fb.b, clamp((fb.life / fb.maxLife) * 1.15, 0, 1), fb.seed);
  engine.fxFlush(vpMat, 4, false, { time, softDepth: true });

  // Tracers & Melee Slashes
  engine.fxReset();
  for (const p of projectiles) {
    const sp = Math.hypot(p.vx, p.vy, p.vz) || 1;
    const bx = p.x - (p.vx / sp) * p.len, by = p.y - (p.vy / sp) * p.len, bz = p.z - (p.vz / sp) * p.len;
    pushBeamQuad(bx, by, bz, p.x, p.y, p.z, p.width * 1.4, p.col[0], p.col[1], p.col[2], 0.9);
  }
  for (const s of slashes) {
    const u = 1 - s.life / s.maxLife, alpha = (1 - u * u) * 0.95, segs = s.span > 5 ? 30 : 18;
    const a0 = s.yaw - s.span * 0.5 * s.sweepDir, a1 = s.yaw + s.span * 0.5 * s.sweepDir, rad = s.radius * (0.85 + 0.22 * u);
    const ptsO = [], ptsC = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, a = a0 + (a1 - a0) * t, taper = s.span > 5 ? 0.55 + 0.45 * Math.sin(t * Math.PI) : Math.sin(t * Math.PI);
      const relA = (t - 0.5) * s.span * s.sweepDir;
      const sy = Math.max(0.28, s.y + (s.tilt ? Math.sin(relA) * rad * s.tilt : 0));
      ptsO.push({ x: s.x + Math.sin(a) * rad, y: sy, z: s.z + Math.cos(a) * rad, w: s.width * taper });
      ptsC.push({ x: s.x + Math.sin(a) * rad, y: sy + 0.08, z: s.z + Math.cos(a) * rad, w: s.coreW * taper });
    }
    pushRibbon(ptsO, s.col[0], s.col[1], s.col[2], alpha, s.width);
    pushRibbon(ptsC, 2.8, 2.8, 2.9, alpha, s.coreW);
  }
  engine.fxFlush(vpMat, 0, true);

  // Sparks & Missile dots
  engine.fxReset();
  for (const ms of missiles) pushCamBillboard(ms.x, ms.y, ms.z, 0.55, 2.0, 1.15, 0.35, 0.92, -1);
  for (const sp of sparks) pushCamBillboard(sp.x, sp.y, sp.z, sp.size, sp.r, sp.g, sp.b, sp.life / sp.maxLife, -1);
  engine.fxFlush(vpMat, 1, true);

  // Crisp Shockwave Rings + Subtle Floor Turntable Reference Ring
  engine.fxReset();
  pushGroundQuad(0, 0.09, 0, 5.2, 0.22, 0.55, 0.72, 0.25);
  for (const r of rings) {
    const u = 1 - r.life / r.maxLife, rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
    pushGroundQuad(r.x, r.y, r.z, rad, r.col[0], r.col[1], r.col[2], (1 - u * u) * 0.92);
  }
  engine.fxFlush(vpMat, 5, true);

  const projShocks = [];
  for (const sw of shockwaves) {
    const p = projectPoint(vpMat, sw.x, sw.y, sw.z, viewW, viewH);
    if (!p) continue;
    const u = 1 - sw.life / sw.maxLife;
    projShocks.push({ ux: p.x / viewW, uy: 1.0 - p.y / viewH, rad: (0.04 + u * 0.22) * (sw.maxRad / 12), str: sw.str * (1 - u) });
  }
  engine.endSceneAndPost({ pixelate: false, chroma, flash: 0, slowMo: 0, time, bloomScale: 0.34, shockwaves: projShocks });
}

// ─── UI & MOUSE ORBIT WIRING ─────────────────────────────────────────────────
const deg = (r) => `${Math.round(r * 180 / Math.PI)}°`;
function updateTelemetryDOM() {
  document.getElementById('fps-tag').textContent = `${Math.round(fpsSmooth)} FPS`;
  document.getElementById('j-pitch').textContent = deg(mech.jPitch ?? mech.pitch);
  document.getElementById('j-bank').textContent = deg(mech.jBank ?? mech.bank);
  document.getElementById('j-legl').textContent = deg(mech.jLegL);
  document.getElementById('j-legr').textContent = deg(mech.jLegR);
  document.getElementById('j-torso').textContent = deg(mech.jTorso);
  document.getElementById('j-arm').textContent = deg(mech.jArm);
  document.getElementById('j-shd').textContent = deg(mech.jShd);
  document.getElementById('j-wing').textContent = deg(mech.jWing * 0.48);
}

document.querySelectorAll('#left-panel .act-btn').forEach((b) => {
  b.onclick = () => { audio.unlock(); setAction(b.dataset.action); };
});
document.querySelectorAll('#kit-pills .pill').forEach((b) => {
  b.onclick = () => {
    currentKitKey = b.dataset.kit;
    document.querySelectorAll('#kit-pills .pill').forEach((x) => x.classList.toggle('on', x === b));
  };
});
document.querySelectorAll('#cam-pills .pill').forEach((b) => {
  b.onclick = () => {
    const p = CAM_PRESETS[b.dataset.cam];
    if (p) { cam.targetAz = p.az; cam.targetEl = p.el; cam.targetDist = p.dist; }
    document.querySelectorAll('#cam-pills .pill').forEach((x) => x.classList.toggle('on', x === b));
  };
});
document.querySelectorAll('#speed-pills .pill[data-speed]').forEach((b) => {
  b.onclick = () => {
    studio.speed = parseFloat(b.dataset.speed);
    document.querySelectorAll('#speed-pills .pill[data-speed]').forEach((x) => x.classList.toggle('on', x === b));
  };
});
const btnPause = document.getElementById('btn-pause');
btnPause.onclick = () => {
  studio.paused = !studio.paused;
  btnPause.classList.toggle('on', studio.paused);
  btnPause.textContent = studio.paused ? '继续 [P]' : '暂停 [P]';
};
const btnTreadmill = document.getElementById('btn-treadmill');
btnTreadmill.onclick = () => {
  studio.treadmill = !studio.treadmill;
  btnTreadmill.classList.toggle('on', studio.treadmill);
  btnTreadmill.textContent = studio.treadmill ? '原地展示 (相机锁定)' : '实际位移 (可跑动)';
  mech.x = 0; mech.z = 0; mech.vx = 0; mech.vz = 0;
};

// Mouse 360° Orbit & Zoom
glCanvas.addEventListener('mousedown', (e) => { cam.dragging = true; cam.lastX = e.clientX; cam.lastY = e.clientY; });
window.addEventListener('mouseup', () => { cam.dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!cam.dragging) return;
  const dx = e.clientX - cam.lastX, dy = e.clientY - cam.lastY;
  cam.lastX = e.clientX; cam.lastY = e.clientY;
  cam.targetAz -= dx * 0.008;
  cam.targetEl = clamp(cam.targetEl + dy * 0.006, 0.06, 1.32);
});
glCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  cam.targetDist = clamp(cam.targetDist + e.deltaY * 0.012, 6.2, 34.0);
}, { passive: false });

// Keyboard shortcuts (1-0 actions, P pause, F freeplay + WASD/J/K/L/U/H in freeplay)
const DIGIT_ACTIONS = {
  Digit1: 'idle', Digit2: 'walk', Digit3: 'boost_fwd', Digit4: 'reverse_brake', Digit5: 'hover',
  Digit6: 'ranged_burst', Digit7: 'heavy_cannon', Digit8: 'melee_combo', Digit9: 'missile_salvo', Digit0: 'emp_guard', KeyF: 'freeplay',
};
window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  audio.unlock();
  if (!e.repeat && DIGIT_ACTIONS[e.code]) { setAction(DIGIT_ACTIONS[e.code]); return; }
  if (!e.repeat && e.code === 'KeyP') { btnPause.click(); return; }
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = true;
  else if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = true;
  else if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
  else if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
  else if (e.code === 'Space') input.hover = true;
  else if (e.code === 'KeyJ') input.fireHeld = true;
  else if (!e.repeat && studio.action === 'freeplay') {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { mech.dashT = 0.28; mech.vx = Math.sin(mech.moveYaw) * 30; mech.vz = Math.cos(mech.moveYaw) * 30; audio.boostDash(); }
    else if (e.code === 'KeyK') triggerMeleeHit((mech.meleeStep + 1) % 3);
    else if (e.code === 'KeyL') fireHeavyBlast();
    else if (e.code === 'KeyU') triggerMissileSalvo();
    else if (e.code === 'KeyH') triggerEmpGuard();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = false;
  else if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = false;
  else if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
  else if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
  else if (e.code === 'Space') input.hover = false;
  else if (e.code === 'KeyJ') input.fireHeld = false;
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth; viewH = window.innerHeight;
  glCanvas.width = Math.round(viewW * dpr); glCanvas.height = Math.round(viewH * dpr);
  engine.resize(glCanvas.width, glCanvas.height);
}
window.addEventListener('resize', resize);
resize();

let lastT = performance.now(), domT = 0;
function frame(now) {
  const rawDt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (rawDt > 0.0001) fpsSmooth += (1 / rawDt - fpsSmooth) * 0.08;
  chroma = Math.max(0, chroma - rawDt * 2.0);
  if (!studio.paused) {
    const dt = rawDt * studio.speed;
    time += dt;
    stepAction(dt);
  }
  stepCamera(rawDt);
  render();
  domT += rawDt;
  if (domT > 0.08) { domT = 0; updateTelemetryDOM(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
