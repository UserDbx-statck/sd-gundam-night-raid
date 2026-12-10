// SD GUNDAM NIGHT RAID — White-SD Base × Crimson 12-Slot Customizer + 13-Weapon Evolution Pack + 3D Elemental VFX Studio
// Persists build, weapon choices, elemental enchantment (none / fire / ice / lightning) & 4-channel per-part paint
// directly to localStorage so "携带当前配置出击 3v3 夜战" launches with your EXACT custom painted mech & enchanted weapons!

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ, clamp,
} from './math.js';
import { createGLEngine } from './gl-engine.js';
import { createAudio } from './audio.js';
import { createSDAssets } from './sd-models.js';
import { evalMeleeComboPose, evalWeaponSwapPose } from './melee-poses.js';
import {
  SD_WEAPON_CATALOG, WEAPON_ELEMENTS, createElementalWeaponVFX, xformLocalPt,
} from './weapon-pack.js?v=parts50';
import {
  MODULAR_SLOTS, MODULAR_PART_STYLES, CHANNEL_KEYS, FINISH_PRESETS, WEAPON_RARITY_PRESETS,
  makeEmptyColors, makeUniformColors, makeWingedHeroColors,
  loadSavedLoadout, saveLoadout, computeLoadoutStats,
  createHQMechaRenderer,
} from './custom-loadout.js?v=parts50';

const glCanvas = document.getElementById('gl');
const engine = createGLEngine(glCanvas, 120, 120);
const audio = createAudio();
const gl = engine.gl;
const assets = createSDAssets(gl);
const hqRenderer = createHQMechaRenderer(gl);
const elemVfx = createElementalWeaponVFX();

const CHANNELS = [
  {
    key: 'primary', label: '主装甲色 (Primary)',
    swatches: ['#eae6dc', '#f5f1e6', '#c81422', '#7e0a16', '#1c212b', '#4d5b68', '#2f5d42', '#1d4ed8', '#d97706', '#e25822', '#6d28d9', '#38bdf8', '#94a3b8', '#b89448', '#22272e', '#f8fafc'],
  },
  {
    key: 'secondary', label: '副甲 / 饰条色 (Accent)',
    swatches: ['#f59e0b', '#e25822', '#eae6dc', '#c81422', '#94a3b8', '#fbbf24', '#38bdf8', '#1e293b', '#10b981', '#a855f7', '#cbd5e1', '#b45309', '#f43f5e', '#64748b', '#fde047', '#0f172a'],
  },
  {
    key: 'frame', label: '内构骨架色 (Frame)',
    swatches: ['#181d26', '#28313e', '#3f4b5b', '#64748b', '#0d1016', '#3a2b22', '#2b223a', '#4a3c28', '#788699', '#1e2c26', '#2e1a1c', '#1c2838', '#94a3b8', '#52525b', '#111827', '#cbd5e1'],
  },
  {
    key: 'glow', label: '眼部 / 细节色 (Detail)',
    swatches: ['#22e4ff', '#ff2a44', '#10f59d', '#ffb81c', '#a855ff', '#3b82f6', '#ff6b1a', '#ffffff', '#ff3de0', '#84ff2e', '#00b4d8', '#facc15', '#fb7185', '#67e8f9', '#c084fc', '#181d26'],
  },
];

const saved = loadSavedLoadout();
const state = {
  build: saved.build,
  colors: saved.colors,
  unlockedCrimson: saved.unlockedCrimson,
  freeShowcaseMode: saved.freeShowcaseMode,
  selectedSlot: 'weapon',
  flashSlot: null,
  flashT: 0,
  explode: 0,
  targetExplode: 0,
  showHolsters: true,
  pose: 'idle',
  turntable: false,
  // 2-phase quick-draw weapon swap state
  swapT: 0, swapDur: 0.36, swapToKind: 'saber',
  swapFromWpn: null, swapToWpn: null, swapLatched: true,
};

function persist() {
  saveLoadout({
    build: state.build,
    colors: state.colors,
    unlockedCrimson: state.unlockedCrimson,
    freeShowcaseMode: state.freeShowcaseMode,
  });
}

const PRESETS = {
  white_base: {
    build: { head: 'white_sd', plumes: 'none', torso: 'white_sd', pelvis: 'white_sd', pauldrons: 'white_sd', arms: 'white_sd', legs: 'white_sd', boots: 'white_sd', backpack: 'none', wings: 'none', shield: 'none', weapon: 'rifle_01', rifleId: 'rifle_01', cannonId: 'cannon_01', meleeId: 'saber_01', element: 'none' },
    uniformPaint: null,
  },
  hero_mix: {
    build: { head: 'white_sd', plumes: 'none', torso: 'white_sd', pelvis: 'white_sd', pauldrons: 'crimson', arms: 'white_sd', legs: 'white_sd', boots: 'white_sd', backpack: 'crimson', wings: 'crimson', shield: 'crimson', weapon: 'long_saber', rifleId: 'rifle_03', cannonId: 'cannon_03', meleeId: 'long_saber', element: 'fire' },
    uniformPaint: null,
  },
  white_crimson: {
    build: { head: 'crimson', plumes: 'crimson', torso: 'crimson', pelvis: 'crimson', pauldrons: 'crimson', arms: 'crimson', legs: 'crimson', boots: 'crimson', backpack: 'crimson', wings: 'crimson', shield: 'crimson', weapon: 'saber_04', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'saber_04', element: 'ice' },
    uniformPaint: { primary: '#eae6dc', secondary: '#f59e0b', frame: '#28313e', glow: '#22e4ff', finish: 'anime_ink' },
  },
  obsidian_gold: {
    build: { head: 'crimson', plumes: 'crimson', torso: 'white_sd', pelvis: 'white_sd', pauldrons: 'crimson', arms: 'white_sd', legs: 'white_sd', boots: 'crimson', backpack: 'crimson', wings: 'crimson', shield: 'crimson', weapon: 'cannon_04', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'long_saber', element: 'lightning' },
    uniformPaint: { primary: '#1c212b', secondary: '#fbbf24', frame: '#0d1016', glow: '#ff2a44', finish: 'anime_ink' },
  },
  full_crimson: {
    build: { head: 'crimson', plumes: 'crimson', torso: 'crimson', pelvis: 'crimson', pauldrons: 'crimson', arms: 'crimson', legs: 'crimson', boots: 'crimson', backpack: 'crimson', wings: 'crimson', shield: 'crimson', weapon: 'crimson', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'crimson', element: 'fire' },
    uniformPaint: null,
  },
  full_shadow: {
    build: { head: 'shadow', plumes: 'shadow', torso: 'shadow', pelvis: 'shadow', pauldrons: 'shadow', arms: 'shadow', legs: 'shadow', boots: 'shadow', backpack: 'shadow', wings: 'shadow', shield: 'shadow', weapon: 'shadow_sniper', rifleId: 'rifle_03', cannonId: 'shadow_sniper', meleeId: 'long_saber', element: 'none' },
    uniformPaint: null,
  },
  full_winged: {
    build: { head: 'winged', plumes: 'winged', torso: 'winged', pelvis: 'winged', pauldrons: 'winged', arms: 'winged', legs: 'winged', boots: 'winged', backpack: 'winged', wings: 'winged', shield: 'winged', weapon: 'winged_greatsword', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'winged_greatsword', element: 'ice' },
    customColors: makeWingedHeroColors,
  },
  full_titan: {
    build: { head: 'titan', plumes: 'titan', torso: 'titan', pelvis: 'titan', pauldrons: 'titan', arms: 'titan', legs: 'titan', boots: 'titan', backpack: 'titan', wings: 'titan', shield: 'titan', weapon: 'titan_gatling', rifleId: 'titan_gatling', cannonId: 'cannon_04', meleeId: 'long_saber', element: 'fire' },
    uniformPaint: null,
  },
};

function applyPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  state.build = { ...p.build };
  state.colors = p.customColors ? p.customColors() : p.uniformPaint ? makeUniformColors(p.uniformPaint) : makeEmptyColors();
  hqRenderer.ensureWeaponLoaded(state.build.weapon);
  elemVfx.clear();
  document.querySelectorAll('#preset-pills .pill').forEach((b) => b.classList.toggle('on', b.dataset.preset === key));
  persist();
  renderLeftPanel();
  renderRightPanel();
}

// ─── CAMERA & ANIMATION STATE ────────────────────────────────────────────────
const cam = {
  azimuth: 0.44, elevation: 0.28, dist: 12.6,
  targetAz: 0.44, targetEl: 0.28, targetDist: 12.6,
  lookX: 0, targetLookX: 0,
  lookY: 1.85, targetLookY: 1.85,
  pos: [5, 4, 11],
  right: [1, 0, 0], up: [0, 1, 0],
  dragging: false, lastX: 0, lastY: 0,
};
const CAM_PRESETS = {
  front34: { az: 0.44,  el: 0.28, dist: 12.6, lookX: 0.0,  lookY: 1.85 },
  weapon:  { az: -0.78, el: 0.22, dist: 9.2,  lookX: -1.4, lookY: 1.75 },
  side:    { az: -1.48, el: 0.18, dist: 12.8, lookX: 0.0,  lookY: 1.85 },
  back34:  { az: -2.55, el: 0.30, dist: 12.6, lookX: 0.0,  lookY: 1.85 },
};

const projMat = mat4Create();
const viewMat = mat4Create();
const vpMat = mat4Create();
const mRoot = mat4Create();
const mTorso = mat4Create();
const mHand = mat4Create();
const mPart = mat4Create();

let time = 0;
let viewW = 1280, viewH = 720;
let fpsSmooth = 60;
let walkPhase = 0;
let meleeStep = 0, meleeT = 0, meleeDur = 0.56, slashFired = false;
let rifleTimer = 0, sniperTimer = 0, recoilKick = 0, muzzleT = 0;
let hasHandMat = false;
let activeDrawnWeapon = state.build.weapon;
const slashes = [];
const shots = [];
const latchSparks = [];

function spawnLatchSparks(x, y, z) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 2.5 + Math.random() * 4.5;
    latchSparks.push({
      x, y, z,
      vx: Math.cos(a) * sp, vy: (Math.random() - 0.2) * 4.5, vz: Math.sin(a) * sp,
      r: 0.65, g: 2.35, b: 3.1, size: 0.14 + Math.random() * 0.10,
      life: 0.24 + Math.random() * 0.14, maxLife: 0.38,
    });
  }
}

function triggerQuickSwap(targetWpnId) {
  const prev = state.build.weapon;
  if (!targetWpnId || targetWpnId === prev) return;
  const spec = SD_WEAPON_CATALOG[targetWpnId];
  const kind = spec ? spec.family : 'rifle';
  state.swapFromWpn = prev;
  state.swapToWpn = targetWpnId;
  state.swapToKind = kind;
  state.swapDur = 0.38;
  state.swapT = state.swapDur;
  state.swapLatched = false;
  hqRenderer.ensureWeaponLoaded(targetWpnId);
}

function spawnPreviewSlash(stepIdx) {
  const el = WEAPON_ELEMENTS[state.build.element || 'none'] || WEAPON_ELEMENTS.none;
  const heavy = stepIdx === 2;
  const tilt = stepIdx === 0 ? -0.34 : stepIdx === 1 ? -0.38 : 0;
  slashes.push({
    x: 0, y: heavy ? 1.85 : stepIdx === 1 ? 1.65 : 1.45, z: heavy ? 0 : 1.05,
    yaw: 0, sweepDir: stepIdx === 1 ? -1 : 1, tilt,
    radius: heavy ? 4.4 : 3.5, span: heavy ? Math.PI * 2 : 2.6,
    col: el.slashCol, width: heavy ? 1.25 : 0.88, coreW: heavy ? 0.38 : 0.26,
    life: heavy ? 0.44 : 0.28, maxLife: heavy ? 0.44 : 0.28,
  });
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

function stepAndRender(dt) {
  time += dt;
  state.explode += (state.targetExplode - state.explode) * Math.min(1, dt * 9);
  if (state.flashT > 0) state.flashT = Math.max(0, state.flashT - dt * 2.4);
  if (recoilKick > 0) recoilKick = Math.max(0, recoilKick - dt * 5.8);
  if (muzzleT > 0) muzzleT = Math.max(0, muzzleT - dt);

  if (state.turntable && !cam.dragging) cam.targetAz += dt * 0.55;
  cam.azimuth += (cam.targetAz - cam.azimuth) * Math.min(1, dt * 10);
  cam.elevation += (cam.targetEl - cam.elevation) * Math.min(1, dt * 10);
  cam.dist += (cam.targetDist - cam.dist) * Math.min(1, dt * 10);
  cam.lookX += (cam.targetLookX - cam.lookX) * Math.min(1, dt * 10);
  cam.lookY += (cam.targetLookY - cam.lookY) * Math.min(1, dt * 10);

  const ch = Math.cos(cam.elevation);
  cam.pos[0] = cam.lookX + Math.sin(cam.azimuth) * ch * cam.dist;
  cam.pos[1] = Math.max(0.7, cam.lookY + Math.sin(cam.elevation) * cam.dist);
  cam.pos[2] = Math.cos(cam.azimuth) * ch * cam.dist;

  let fx = cam.lookX - cam.pos[0], fy = cam.lookY - cam.pos[1], fz = -cam.pos[2];
  const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, rz = fx;
  const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  cam.right = [rx, 0, rz];
  cam.up = [-rz * fy, rz * fx - rx * fz, rx * fy];

  engine.setCameraClip(0.3, 240.0);
  mat4Perspective(projMat, 36 * Math.PI / 180, viewW / Math.max(1, viewH), 0.3, 240.0);
  mat4LookAt(viewMat, cam.pos[0], cam.pos[1], cam.pos[2], cam.lookX, cam.lookY, 0, 0, 1, 0);
  mat4Multiply(vpMat, projMat, viewMat);

  // Pose Evaluation
  let pitch = 0, bank = 0, yOff = 0, torsoYaw = 0;
  let legWpn = 0, legShd = 0, kneeWpn = 0, kneeShd = 0, legSplay = 0;
  let armPitch = -0.10, armYaw = -0.08, armRoll = 0.02, wristYaw = 0.08, wristPitch = 0.08;
  let shPitch = -0.12, shYaw = 0, shRoll = 0;
  let wingFlare = 0.14, jetOn = false;

  // Determine effective preview weapon for current pose (honoring mid-swap handoff at u = 0.44!)
  let swapPose = null;
  if (state.swapT > 0) {
    state.swapT = Math.max(0, state.swapT - dt);
    const su = clamp(1 - state.swapT / Math.max(0.01, state.swapDur), 0, 1);
    swapPose = evalWeaponSwapPose(state.swapToKind, su);
    if (swapPose.swapDone && !state.swapLatched) {
      state.swapLatched = true;
      elemVfx.clear();
      audio.weaponSwap(state.swapToKind);
      if (hasHandMat) spawnLatchSparks(mHand[12], mHand[13], mHand[14]);
    }
  }

  let effWpn = (swapPose && !swapPose.swapDone && state.swapFromWpn) ? state.swapFromWpn : state.build.weapon;
  const curSpec = SD_WEAPON_CATALOG[effWpn];
  if (!swapPose && state.pose === 'rifle' && (!curSpec || (curSpec.family !== 'rifle' && curSpec.family !== 'cannon'))) {
    effWpn = state.build.rifleId || 'rifle_03';
  }
  if (!swapPose && state.pose === 'melee' && (!curSpec || (curSpec.family !== 'saber' && curSpec.family !== 'halberd'))) {
    effWpn = state.build.meleeId || 'long_saber';
  }
  activeDrawnWeapon = effWpn;

  if (state.pose === 'idle') {
    yOff = Math.sin(time * 2.2) * 0.03;
    legWpn = Math.sin(time * 2.2) * 0.025; legShd = -legWpn;
    wingFlare = 0.14 + Math.sin(time * 2.2) * 0.04;
    if (effWpn === 'long_saber') {
      armPitch = -0.34; armYaw = -0.22; armRoll = -0.14;
      wristPitch = -0.24; wristYaw = 0.20;
    } else if (effWpn === 'saber_04' || effWpn === 'saber_03') {
      armPitch = -0.22; armYaw = -0.14; wristPitch = -0.10; wristYaw = 0.14;
    }
  } else if (state.pose === 'walk') {
    walkPhase += dt * 7.8;
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    yOff = Math.abs(s) * 0.12 - 0.04;
    pitch = 0.14; bank = -s * 0.045; torsoYaw = -s * 0.22;
    legWpn = s * 0.62; legShd = -s * 0.62;
    // Articulated knee bend on stride lift!
    kneeWpn = Math.max(0.06, -c * 0.42 + (s > 0 ? s * 0.35 : 0.08));
    kneeShd = Math.max(0.06,  c * 0.42 + (s < 0 ? -s * 0.35 : 0.08));
    shPitch = s * 0.50 - 0.10;
    // Tactical combat-ready weapon carry during walk: keeps 6.4m saber & 3.4m cannon cleanly elevated (MIN_Y >= 0.97m)!
    const isLongBlade = effWpn === 'long_saber' || effWpn === 'saber_04' || effWpn === 'saber_03' || effWpn === 'crimson';
    if (isLongBlade) {
      armPitch = -0.34 - s * 0.12; armYaw = -0.22; armRoll = -0.14;
      wristPitch = -0.28; wristYaw = 0.18;
    } else {
      armPitch = -0.26 - s * 0.14; armYaw = -0.10; armRoll = -0.06;
      wristPitch = -(pitch + armPitch) - 0.08; wristYaw = 0.10;
    }
  } else if (state.pose === 'boost') {
    pitch = 0.48; yOff = 0.45 + Math.sin(time * 5.0) * 0.06;
    legWpn = 0.48; legShd = 0.32;
    kneeWpn = 0.62; kneeShd = 0.46;
    shPitch = 0.24; shYaw = 0.24;
    wingFlare = 0.68; jetOn = true;
    // High-speed flight weapon stabilization: counteracts +0.48 forward body pitch so weapon NEVER clips ground (MIN_Y >= 1.21m)!
    const isBlade = SD_WEAPON_CATALOG[effWpn]?.family === 'saber' || effWpn === 'crimson';
    if (isBlade) {
      armPitch = -0.42; armYaw = -0.28; armRoll = -0.22;
      wristPitch = -0.32; wristYaw = 0.22;
    } else {
      armPitch = -0.24; armYaw = -0.16; armRoll = -0.08;
      wristPitch = -(pitch + armPitch) - 0.14; wristYaw = 0.14;
    }
  } else if (state.pose === 'rifle') {
    rifleTimer += dt;
    const isCan = SD_WEAPON_CATALOG[effWpn]?.family === 'cannon';
    const interval = isCan ? 0.65 : 0.20;
    if (rifleTimer >= interval) {
      rifleTimer = 0; recoilKick = isCan ? 1.4 : 1.0; muzzleT = isCan ? 0.12 : 0.08;
      if (hasHandMat) {
        const sp = SD_WEAPON_CATALOG[effWpn] || SD_WEAPON_CATALOG.rifle_01;
        const ml = sp.muzzleLocal || [0, 0.18, sp.tipZ || 0.7];
        const mp = xformLocalPt(mHand, ml[0], ml[1], ml[2]);
        const el = WEAPON_ELEMENTS[state.build.element || 'none'] || WEAPON_ELEMENTS.none;
        shots.push({
          x: mp[0], y: mp[1], z: mp[2], vz: isCan ? 38 : 65,
          len: isCan ? 2.4 : 1.6, width: isCan ? 0.34 : 0.15,
          col: isCan ? el.heavyCol : el.projCol, life: 0.42,
        });
      }
    }
    torsoYaw = isCan ? (-0.26 - recoilKick * 0.12) : (-0.20 - recoilKick * 0.06);
    armPitch = isCan ? (-1.18 - recoilKick * 0.34) : (-0.96 - recoilKick * 0.18);
    armYaw = isCan ? 0.18 : 0.14; armRoll = -0.06;
    wristYaw = -(torsoYaw + armYaw);
    wristPitch = -armPitch * 0.90;
    shPitch = isCan ? -0.52 : -0.44; shYaw = isCan ? -0.56 : -0.46; shRoll = 0.22;
  } else if (state.pose === 'sniper') {
    // Grounded, Heroic SD Gundam Sniper Stance (2.4s loop — zero floating feet, zero arm-chest clipping!):
    // 0.00-1.05s: Low-Center Wide Marksman Brace (both boots planted, rifle level at shoulder, shield guarding front-left)
    // 1.05-1.35s: Crisp Heavy Shoulder Kick (+0.28 rad upward muzzle jump + 0.24m kickback)
    // 1.35-2.15s: Clean Mechanical Bolt-Cycle Reset
    const prevT = sniperTimer;
    sniperTimer = (sniperTimer + dt) % 2.4;
    if (prevT < 1.05 && sniperTimer >= 1.05) {
      recoilKick = 1.45; muzzleT = 0.12;
      if (hasHandMat) {
        const sp = SD_WEAPON_CATALOG[effWpn] || SD_WEAPON_CATALOG.shadow_sniper;
        const ml = sp.muzzleLocal || [0, 0.20, sp.tipZ || 2.58];
        const mp = xformLocalPt(mHand, ml[0], ml[1], ml[2]);
        shots.push({
          x: mp[0], y: mp[1], z: mp[2], vz: 95,
          len: 5.2, width: 0.16, col: [0.38, 2.9, 2.7], life: 0.32,
        });
      }
    }
    const sRec = (sniperTimer >= 1.05 && sniperTimer < 1.35) ? (1 - (sniperTimer - 1.05) / 0.30) : 0;
    const sBolt = (sniperTimer >= 1.35 && sniperTimer < 2.15) ? Math.sin(((sniperTimer - 1.35) / 0.80) * Math.PI) : 0;
    yOff = -0.10;
    pitch = 0.06 - sRec * 0.05;
    // Planted wide tactical stance (both boots stay firmly on the ground!)
    legShd = -0.22; kneeShd = 0.28;
    legWpn = 0.18;  kneeWpn = 0.22;
    legSplay = 0.08;
    torsoYaw = -0.24 - sRec * 0.10;
    armPitch = -0.58 - sRec * 0.28 + sBolt * 0.12;
    armYaw = 0.14;
    armRoll = -0.04 - sBolt * 0.22;
    wristYaw = -(torsoYaw + armYaw);
    wristPitch = -armPitch * 0.92 - sRec * 0.10;
    // Left shield arm held cleanly out front-left as tactical ballistic cover (zero chest clipping!)
    shPitch = -0.34 - sRec * 0.08; shYaw = 0.16; shRoll = 0.12;
  } else if (state.pose === 'melee') {
    meleeT -= dt;
    const isHeavySword = effWpn === 'winged_greatsword' || effWpn === 'long_saber';
    if (meleeT <= 0) {
      meleeStep = (meleeStep + 1) % 3;
      const spdMul = isHeavySword ? 1.28 : 1.0;
      meleeDur = (meleeStep === 0 ? 0.56 : meleeStep === 1 ? 0.58 : 0.96) * spdMul;
      meleeT = meleeDur; slashFired = false;
    }
    const u = clamp(1 - meleeT / meleeDur, 0, 1);
    if (!slashFired && u >= (meleeStep === 1 ? 0.18 : 0.22)) {
      slashFired = true;
      spawnPreviewSlash(meleeStep);
    }
    const mp = evalMeleeComboPose(meleeStep, u);
    pitch = mp.bodyPitch; bank = mp.bodyBank; yOff = mp.yOff;
    torsoYaw = mp.torsoYaw;
    armPitch = mp.armPitch; armYaw = mp.armYaw; armRoll = mp.armRoll;
    wristYaw = mp.wristYaw; wristPitch = mp.wristPitch;
    shPitch = mp.shPitch; shYaw = mp.shYaw; shRoll = mp.shRoll;
    legWpn = mp.legAngWpn; legShd = mp.legAngShd; legSplay = mp.legSplay;
    wingFlare = 0.14 + mp.wingBoost * 0.46;
    jetOn = mp.jetOn;
  }

  // Overlay crisp 2-phase quick-draw weapon swap pose when switching weapons!
  if (swapPose) {
    torsoYaw = swapPose.torsoYaw;
    armYaw = swapPose.armYaw; armPitch = swapPose.armPitch; armRoll = swapPose.armRoll;
    wristYaw = swapPose.wristYaw; wristPitch = swapPose.wristPitch;
    shPitch = swapPose.shPitch; shYaw = swapPose.shYaw; shRoll = swapPose.shRoll;
  }

  // Dynamic Studio Lighting + Live Elemental Weapon Point Light!
  const lights = [
    { x: 7,  y: 9,  z: 9,  r: 36, cr: 0.94, cg: 0.96, cb: 1.0,  intensity: 1.42 },
    { x: -8, y: 4,  z: -8, r: 30, cr: 1.0,  cg: 0.68, cb: 0.36, intensity: 0.95 },
    { x: -6, y: 6,  z: 6,  r: 26, cr: 0.50, cg: 0.78, cb: 1.0,  intensity: 0.65 },
  ];
  if (hasHandMat) {
    const elLight = elemVfx.getDynamicLight(mHand, activeDrawnWeapon, state.build.element, time);
    if (elLight) lights.push(elLight);
  }
  if (muzzleT > 0) lights.push({ x: -1.4, y: 1.7, z: 2.2, r: 12, cr: 1.0, cg: 0.78, cb: 0.35, intensity: 1.5 });
  engine.setLights(lights);

  engine.beginScene(vpMat, cam.pos);
  engine.drawTerrain(time);

  if (hqRenderer.ready) {
    const sc = 1.05;
    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, 0, Math.max(0.02, 0.08 + yOff), 0);
    mat4RotateZ(mRoot, mRoot, bank);
    mat4RotateX(mRoot, mRoot, pitch);
    mat4Scale(mRoot, mRoot, sc, sc, sc);

    mat4Translate(mTorso, mRoot, 0, 1.42, -0.03);
    mat4RotateY(mTorso, mTorso, torsoYaw);
    mat4Translate(mTorso, mTorso, 0, -1.42, 0.03);

    const flashVal = state.flashT > 0 ? Math.max(0, Math.sin(state.flashT * Math.PI * 3) * 0.45) : 0;
    hqRenderer.drawHQMecha(
      engine, assets, mRoot, mTorso, state.build, state.colors,
      {
        legAngWpn: legWpn, legAngShd: legShd, kneeAngWpn: kneeWpn, kneeAngShd: kneeShd, legSplay,
        headYaw: clamp(-torsoYaw * 0.35, -0.35, 0.35),
        headPitch: clamp(-pitch * 0.35, -0.22, 0.22),
        plumeSway: Math.sin(time * 4.2) * 0.08,
        plumePitch: jetOn ? -0.45 : -0.05,
        wingFlare, wingDrift: 0,
        armPitch, armYaw, armRoll,
        armKickZ: state.pose === 'sniper'
          ? ((sniperTimer >= 1.05 && sniperTimer < 1.35) ? (1 - (sniperTimer - 1.05) / 0.30) * 0.46 : (sniperTimer >= 1.35 && sniperTimer < 2.15) ? Math.sin(((sniperTimer - 1.35) / 0.80) * Math.PI) * 0.28 : 0)
          : 0,
        wristYaw, wristPitch,
        shPitch, shYaw, shRoll,
        weaponOverride: effWpn,
        outHandMat: mHand,
      },
      { explode: state.explode, flashSlot: state.flashSlot, flashVal, element: state.build.element, time, showHolsters: state.showHolsters }
    );
    hasHandMat = true;

    // Emit live 3D Elemental Weapon Aura strictly along weapon's exact glow_bounds_m!
    elemVfx.emitWeaponAura(mHand, effWpn, state.build.element, dt);

    engine.beginMeshes();
    const wSpec = SD_WEAPON_CATALOG[effWpn];
    if (muzzleT > 0 && wSpec && wSpec.muzzleLocal && assets.muzzleFlash) {
      const ml = wSpec.muzzleLocal;
      const isCan = wSpec.family === 'cannon';
      const ms = (muzzleT / (isCan ? 0.12 : 0.08)) * (isCan ? 1.25 : 0.80);
      const el = WEAPON_ELEMENTS[state.build.element || 'none'] || WEAPON_ELEMENTS.none;
      mat4Translate(mPart, mHand, ml[0], ml[1], ml[2] + 0.05);
      mat4RotateZ(mPart, mPart, time * 28);
      mat4Scale(mPart, mPart, ms, ms, ms);
      engine.drawMesh(assets.muzzleFlash, mPart, {
        tint: el.lightCol ? [el.lightCol[0] * 1.4, el.lightCol[1] * 1.4, el.lightCol[2] * 1.4] : [1.15, 0.88, 0.42],
        alpha: 0.92, outline: 0, doubleSided: true,
      });
    }
    if (jetOn && assets.thrusterCyan) {
      const len = 2.6 * (0.88 + Math.random() * 0.22);
      for (const tx of [-0.28, 0.28]) {
        mat4Translate(mPart, mTorso, tx, 1.66, -0.98 - 0.65 * state.explode);
        mat4RotateX(mPart, mPart, -0.26);
        mat4Scale(mPart, mPart, 0.92, 0.92, len);
        engine.drawMesh(assets.thrusterCyan, mPart, { flash: 0, alpha: 0.88, outline: 0 });
      }
    }
  }

  // Step & Render Elemental Weapon VFX, Preview Shots & Slashes
  elemVfx.step(dt);
  for (let i = shots.length - 1; i >= 0; i--) {
    shots[i].z += shots[i].vz * dt; shots[i].life -= dt;
    if (shots[i].life <= 0) shots.splice(i, 1);
  }
  for (let i = slashes.length - 1; i >= 0; i--) {
    slashes[i].life -= dt;
    if (slashes[i].life <= 0) slashes.splice(i, 1);
  }
  for (let i = latchSparks.length - 1; i >= 0; i--) {
    const s = latchSparks[i]; s.life -= dt;
    if (s.life <= 0) { latchSparks.splice(i, 1); continue; }
    s.vy -= 9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  }

  // Ground shadow & turntable ring
  engine.fxReset();
  engine.fxQuad([-2.0, 0.05, -2.0], [2.0, 0.05, -2.0], [2.0, 0.05, 2.0], [-2.0, 0.05, 2.0], 0.01, 0.015, 0.02, 0.62);
  engine.fxFlush(vpMat, 1, false);
  engine.fxReset();
  engine.fxQuad([-4.6, 0.08, -4.6], [4.6, 0.08, -4.6], [4.6, 0.08, 4.6], [-4.6, 0.08, 4.6], 0.22, 0.55, 0.72, 0.28);
  engine.fxFlush(vpMat, 5, true);

  // Elemental flames / frost mist / 3D lightning bolts / sparks!
  elemVfx.render(engine, vpMat, cam.right, cam.up, time);

  if (latchSparks.length > 0) {
    engine.fxReset();
    for (const s of latchSparks) {
      const hs = s.size * 0.5;
      const rxx = cam.right[0] * hs, rxy = cam.right[1] * hs, rxz = cam.right[2] * hs;
      const uxx = cam.up[0] * hs, uxy = cam.up[1] * hs, uxz = cam.up[2] * hs;
      const a = Math.max(0, s.life / s.maxLife);
      engine.fxQuad(
        [s.x - rxx - uxx, s.y - rxy - uxy, s.z - rxz - uxz],
        [s.x + rxx - uxx, s.y + rxy - uxy, s.z + rxz - uxz],
        [s.x + rxx + uxx, s.y + rxy + uxy, s.z + rxz + uxz],
        [s.x - rxx + uxx, s.y - rxy + uxy, s.z - rxz + uxz],
        s.r, s.g, s.b, a
      );
    }
    engine.fxFlush(vpMat, 1, true);
  }

  // Elemental tracers, 3D tilted slashes & Legendary Weapon Radiant Halo!
  const isLegWpn = !!(state.colors?.weapon?.legendaryFx && hasHandMat && effWpn && effWpn !== 'none');
  if (shots.length > 0 || slashes.length > 0 || isLegWpn) {
    engine.fxReset();
    if (isLegWpn) {
      const sp = SD_WEAPON_CATALOG[effWpn];
      const scZ = state.colors.weapon.scale ? state.colors.weapon.scale[2] : 1.0;
      const tipZ = (sp?.tipZ || 2.8) * scZ;
      const p0 = xformLocalPt(mHand, 0, 0, 0.25 * scZ);
      const p1 = xformLocalPt(mHand, 0, 0, tipZ * 1.04);
      const pMid = xformLocalPt(mHand, 0, 0, tipZ * 0.56);
      const pulse = 0.82 + 0.22 * Math.sin(time * 5.2);
      // Subtle centered energy core glow + hilt starlight flare (keeps the 1.5x phantom blade tip razor-sharp!)
      pushBeamQuad(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.34 * pulse, 0.28, 1.95, 3.10, 0.16);
      const fr = 0.95 * pulse;
      pushBeamQuad(pMid[0] - fr, pMid[1], pMid[2], pMid[0] + fr, pMid[1], pMid[2], 0.10, 1.8, 2.7, 3.2, 0.34);
      pushBeamQuad(pMid[0], pMid[1] - fr, pMid[2], pMid[0], pMid[1] + fr, pMid[2], 0.10, 2.8, 2.2, 0.65, 0.34);
    }
    for (const s of shots) {
      pushBeamQuad(s.x, s.y, s.z - s.len, s.x, s.y, s.z, s.width, s.col[0], s.col[1], s.col[2], 0.92);
      pushBeamQuad(s.x, s.y + 0.02, s.z - s.len, s.x, s.y + 0.02, s.z, s.width * 0.42, 2.6, 2.6, 2.8, 0.95);
    }
    for (const sl of slashes) {
      const u = 1 - sl.life / sl.maxLife, alpha = (1 - u * u) * 0.95, segs = sl.span > 5 ? 30 : 18;
      const a0 = sl.yaw - sl.span * 0.5 * sl.sweepDir, a1 = sl.yaw + sl.span * 0.5 * sl.sweepDir, rad = sl.radius * (0.85 + 0.22 * u);
      const ptsO = [], ptsC = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, a = a0 + (a1 - a0) * t, taper = sl.span > 5 ? 0.55 + 0.45 * Math.sin(t * Math.PI) : Math.sin(t * Math.PI);
        const relA = (t - 0.5) * sl.span * sl.sweepDir;
        const sy = Math.max(0.28, sl.y + (sl.tilt ? Math.sin(relA) * rad * sl.tilt : 0));
        ptsO.push({ x: sl.x + Math.sin(a) * rad, y: sy, z: sl.z + Math.cos(a) * rad, w: sl.width * taper });
        ptsC.push({ x: sl.x + Math.sin(a) * rad, y: sy + 0.08, z: sl.z + Math.cos(a) * rad, w: sl.coreW * taper });
      }
      pushRibbon(ptsO, sl.col[0], sl.col[1], sl.col[2], alpha, sl.width);
      pushRibbon(ptsC, 2.8, 2.8, 2.9, alpha, sl.coreW);
    }
    engine.fxFlush(vpMat, 0, true);
  }

  engine.endSceneAndPost({ pixelate: false, chroma: 0, flash: 0, slowMo: 0, time, bloomScale: 0.38 });
}

// ─── UI RENDERING & WIRING ───────────────────────────────────────────────────
function selectSlot(slotId, doFlash = true) {
  state.selectedSlot = slotId;
  if (doFlash) { state.flashSlot = slotId; state.flashT = 0.65; }
  renderLeftPanel();
  renderRightPanel();
}

function selectWeapon(wpnId) {
  audio.unlock();
  const prevWpn = state.build.weapon;
  const spec = SD_WEAPON_CATALOG[wpnId];
  if (spec) {
    if (spec.family === 'rifle') state.build.rifleId = wpnId;
    else if (spec.family === 'cannon' || spec.family === 'sniper') state.build.cannonId = wpnId;
    else if (spec.family === 'saber' || spec.family === 'halberd') state.build.meleeId = wpnId;
  }
  const prevFam = SD_WEAPON_CATALOG[prevWpn]?.family;
  const nextFam = spec?.family;
  if (prevWpn !== wpnId && nextFam && prevFam !== nextFam) {
    triggerQuickSwap(wpnId);
  } else {
    elemVfx.clear();
  }
  state.build.weapon = wpnId;
  hqRenderer.ensureWeaponLoaded(wpnId);
  document.querySelectorAll('#preset-pills .pill').forEach((p) => p.classList.remove('on'));
  persist();
  selectSlot('weapon', true);
}

function cycleThreeWeapons() {
  audio.unlock();
  const curFam = SD_WEAPON_CATALOG[state.build.weapon]?.family;
  const nextId = curFam === 'rifle'
    ? (state.build.cannonId || 'cannon_03')
    : curFam === 'cannon'
      ? (state.build.meleeId || 'long_saber')
      : (state.build.rifleId || 'rifle_03');
  selectWeapon(nextId);
}

function renderArmoryCard() {
  const card = document.getElementById('weapon-armory-card');
  card.classList.toggle('selected', state.selectedSlot === 'weapon');
  card.onclick = () => selectSlot('weapon', true);

  const curW = state.build.weapon;
  const spec = SD_WEAPON_CATALOG[curW];
  document.getElementById('active-wpn-name').textContent = spec ? `${spec.name} (${spec.tierLabel})` : '空拳';

  const makeBtn = (id, label, cls = '') => {
    const isCrimsonLocked = id === 'crimson' && !state.freeShowcaseMode && !state.unlockedCrimson.includes('weapon');
    const b = document.createElement('button');
    b.className = `opt-btn ${cls}` + (curW === id ? ' on' : '') + (isCrimsonLocked ? ' locked' : '');
    b.textContent = isCrimsonLocked ? `🔒 ${label}` : label;
    b.onclick = (ev) => { ev.stopPropagation(); if (!isCrimsonLocked) selectWeapon(id); };
    return b;
  };

  const fillRow = (elId, items) => {
    const el = document.getElementById(elId);
    el.innerHTML = '';
    for (const [id, lbl, cls] of items) el.appendChild(makeBtn(id, lbl, cls));
  };
  fillRow('wpn-rifle-opts',  [['rifle_01', 'I'], ['rifle_02', 'II'], ['rifle_03', 'III'], ['rifle_04', 'IV 传说']]);
  fillRow('wpn-cannon-opts', [['cannon_01', 'I'], ['cannon_02', 'II'], ['cannon_03', 'III'], ['cannon_04', 'IV 传说']]);
  fillRow('wpn-saber-opts',  [['saber_01', 'I'], ['saber_02', 'II'], ['saber_03', 'III'], ['saber_04', 'IV'], ['long_saber', '超长太刀']]);
  fillRow('wpn-special-opts', [['titan_gatling', '堡垒·六管加特林', 'titan'], ['winged_greatsword', '光翼·斩舰大剑', 'winged'], ['shadow_sniper', '暗影·消音长狙', 'shadow'], ['crimson', '赤曜·方天画戟', 'crimson'], ['none', '空拳']]);

  const elCfg = WEAPON_ELEMENTS[state.build.element || 'none'] || WEAPON_ELEMENTS.none;
  document.getElementById('elem-desc').textContent = elCfg.statusLabel;
  document.querySelectorAll('#elem-btns .elem-btn').forEach((b) => {
    b.classList.toggle('on', b.dataset.el === (state.build.element || 'none'));
    b.onclick = (ev) => {
      ev.stopPropagation();
      state.build.element = b.dataset.el;
      elemVfx.clear();
      persist();
      renderArmoryCard();
      renderStats();
    };
  });

  const dMode = state.build.droneMode || 'missile_pod';
  const dDesc = document.getElementById('drone-desc');
  if (dDesc) dDesc.textContent = dMode === 'missile_pod' ? '齐射多发锁敌导弹' : '拦截导弹+光束压制';
  document.querySelectorAll('#drone-mode-btns .opt-btn').forEach((b) => {
    b.classList.toggle('on', b.dataset.drone === dMode);
    b.onclick = (ev) => {
      ev.stopPropagation();
      state.build.droneMode = b.dataset.drone;
      persist();
      renderArmoryCard();
    };
  });
}

function renderStats() {
  const st = computeLoadoutStats(state.build);
  document.getElementById('crimson-count-tag').textContent = `${st.crimsonCount}/12 赤曜件`;
  document.getElementById('stats-grid').innerHTML = `
    <div>装甲耐久 HP <b>${st.maxHp}</b></div>
    <div>推进容量 EN <b>${st.maxBoost}</b></div>
    <div>步枪 / 重炮 <b>${Math.round(st.rangedDmgMul * 100)}% / ${Math.round(st.cannonDmgMul * 100)}%</b></div>
    <div>护甲减伤 <b>-${Math.round(st.armorMit * 100)}%</b></div>
    <div>近战威力 <b>${Math.round(st.meleeDmgMul * 100)}%</b></div>
    <div>破防削韧 <b>${Math.round(st.staggerMul * 100)}%</b></div>
  `;
}

function renderLeftPanel() {
  renderArmoryCard();
  const btnMode = document.getElementById('btn-unlock-mode');
  if (btnMode) {
    btnMode.textContent = state.freeShowcaseMode
      ? `自由全解锁 (${state.unlockedCrimson.length}/12)`
      : `掉落进度 (${state.unlockedCrimson.length}/12)`;
  }

  const list = document.getElementById('slot-list');
  list.innerHTML = '';
  for (const s of MODULAR_SLOTS) {
    if (s.id === 'weapon') continue; // Rendered in dedicated Armory card above!
    const card = document.createElement('div');
    card.className = 'slot-card' + (state.selectedSlot === s.id ? ' selected' : '');
    card.onclick = () => selectSlot(s.id, true);

    const colCfg = state.colors[s.id];
    const dots = CHANNEL_KEYS.filter((k) => colCfg[k]).map((k) => `<span class="slot-dot" style="background:${colCfg[k]}"></span>`).join('');
    const head = document.createElement('div');
    head.className = 'slot-head';
    head.innerHTML = `<span>${s.label}</span><span class="slot-dots">${dots || '<span style="font-size:9px;color:#6d8da4;">原厂色</span>'}</span>`;
    card.appendChild(head);

    const opts = document.createElement('div');
    opts.className = 'slot-opts';
    for (const o of s.options) {
      const isCrimsonOpt = o.id === 'crimson';
      const locked = isCrimsonOpt && !state.freeShowcaseMode && !state.unlockedCrimson.includes(s.id);
      const btn = document.createElement('button');
      btn.className = `opt-btn ${o.cls || ''}` + (state.build[s.id] === o.id ? ' on' : '') + (locked ? ' locked' : '');
      btn.textContent = locked ? `🔒 ${o.name}` : o.name;
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (locked) return;
        state.build[s.id] = o.id;
        document.querySelectorAll('#preset-pills .pill').forEach((p) => p.classList.remove('on'));
        persist();
        selectSlot(s.id, true);
      };
      opts.appendChild(btn);
    }
    card.appendChild(opts);
    list.appendChild(card);
  }
  renderStats();
}

function renderRightPanel() {
  const slotObj = MODULAR_SLOTS.find((s) => s.id === state.selectedSlot) || MODULAR_SLOTS[0];
  let eqName = '';
  if (slotObj.id === 'weapon') {
    const sp = SD_WEAPON_CATALOG[state.build.weapon];
    eqName = sp ? sp.short : '空拳';
  } else {
    eqName = slotObj.options.find((o) => o.id === state.build[slotObj.id])?.name || '';
  }
  document.getElementById('active-slot-badge').textContent = `${slotObj.label} · ${eqName}`;

  const cfg = state.colors[slotObj.id];
  const container = document.getElementById('paint-channels');
  container.innerHTML = '';

  for (const ch of CHANNELS) {
    const block = document.createElement('div');
    block.className = 'paint-block';
    const curHex = cfg[ch.key];
    const row = document.createElement('div');
    row.className = 'ch-row';
    row.innerHTML = `<span class="ch-title">${ch.label}</span>`;

    const ctrls = document.createElement('div');
    ctrls.className = 'ch-controls';
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = curHex || ch.swatches[0];
    picker.oninput = () => {
      cfg[ch.key] = picker.value;
      persist();
      renderLeftPanel();
      block.querySelectorAll('.swatch').forEach((sw) => sw.classList.toggle('on', sw.dataset.hex === picker.value));
    };
    const rst = document.createElement('button');
    rst.className = 'reset-mini';
    rst.textContent = curHex ? '↺ 原厂' : '原厂';
    rst.onclick = () => { cfg[ch.key] = null; persist(); renderLeftPanel(); renderRightPanel(); };
    ctrls.appendChild(picker); ctrls.appendChild(rst);
    row.appendChild(ctrls); block.appendChild(row);

    const swGrid = document.createElement('div');
    swGrid.className = 'swatches';
    for (const hex of ch.swatches) {
      const sw = document.createElement('div');
      sw.className = 'swatch' + (curHex && curHex.toLowerCase() === hex.toLowerCase() ? ' on' : '');
      sw.style.background = hex; sw.dataset.hex = hex; sw.title = hex;
      sw.onclick = () => { cfg[ch.key] = hex; persist(); renderLeftPanel(); renderRightPanel(); };
      swGrid.appendChild(sw);
    }
    block.appendChild(swGrid);
    container.appendChild(block);
  }

  const finKey = cfg.finish || 'anime_ink';
  document.getElementById('finish-tag').textContent = (FINISH_PRESETS[finKey] || FINISH_PRESETS.anime_ink).label;
  document.querySelectorAll('#finish-pills .pill').forEach((b) => b.classList.toggle('on', b.dataset.finish === finKey));
  renderStats();
}

document.getElementById('btn-unlock-mode').onclick = () => { state.freeShowcaseMode = !state.freeShowcaseMode; persist(); renderLeftPanel(); };
document.getElementById('btn-sortie').onclick = () => { persist(); };
document.querySelectorAll('#preset-pills .pill').forEach((b) => { b.onclick = () => applyPreset(b.dataset.preset); });
// Clicking any shading/outline style applies cleanly to the ENTIRE mecha (all 12 slots: body + weapons) in 1 click!
document.querySelectorAll('#finish-pills .pill').forEach((b) => {
  b.onclick = () => {
    const fin = b.dataset.finish;
    for (const s of MODULAR_SLOTS) state.colors[s.id].finish = fin;
    persist();
    renderRightPanel();
  };
});
const btnFinishAll = document.getElementById('btn-finish-all');
if (btnFinishAll) {
  btnFinishAll.onclick = () => {
    const fin = state.colors[state.selectedSlot].finish || 'anime_ink';
    for (const s of MODULAR_SLOTS) state.colors[s.id].finish = fin;
    persist();
    renderRightPanel();
  };
}
document.getElementById('btn-sync-all').onclick = () => { const src = state.colors[state.selectedSlot]; for (const s of MODULAR_SLOTS) state.colors[s.id] = { ...src }; persist(); renderLeftPanel(); renderRightPanel(); };
document.getElementById('btn-reset-slot').onclick = () => { const fin = state.colors[state.selectedSlot].finish || 'anime_ink'; state.colors[state.selectedSlot] = { primary: null, secondary: null, frame: null, glow: null, finish: fin }; persist(); renderLeftPanel(); renderRightPanel(); };
document.getElementById('btn-reset-all').onclick = () => { state.colors = makeEmptyColors('anime_ink'); persist(); renderLeftPanel(); renderRightPanel(); };

const explodeSlider = document.getElementById('explode-slider');
const explodeVal = document.getElementById('explode-val');
const btnExplodeToggle = document.getElementById('btn-explode-toggle');
explodeSlider.oninput = () => { const v = parseInt(explodeSlider.value, 10); state.targetExplode = v / 100; explodeVal.textContent = `${v}%`; btnExplodeToggle.textContent = v > 50 ? '一键合体' : '一键展开'; };
btnExplodeToggle.onclick = () => { const next = state.targetExplode > 0.5 ? 0 : 100; explodeSlider.value = String(next); state.targetExplode = next / 100; explodeVal.textContent = `${next}%`; btnExplodeToggle.textContent = next > 50 ? '一键合体' : '一键展开'; };

document.querySelectorAll('#pose-group .dock-btn').forEach((b) => {
  b.onclick = () => {
    state.pose = b.dataset.pose; meleeStep = 0; meleeT = 0; slashFired = false;
    document.querySelectorAll('#pose-group .dock-btn').forEach((x) => x.classList.toggle('on', x === b));
  };
});
document.querySelectorAll('#cam-group .dock-btn[data-cam]').forEach((b) => {
  b.onclick = () => {
    const p = CAM_PRESETS[b.dataset.cam];
    if (p) { cam.targetAz = p.az; cam.targetEl = p.el; cam.targetDist = p.dist; cam.targetLookX = p.lookX; cam.targetLookY = p.lookY; }
    document.querySelectorAll('#cam-group .dock-btn[data-cam]').forEach((x) => x.classList.toggle('on', x === b));
  };
});
const btnTurn = document.getElementById('btn-turntable');
btnTurn.onclick = () => { state.turntable = !state.turntable; btnTurn.classList.toggle('on', state.turntable); };

const btnHolster = document.getElementById('btn-holster-toggle');
if (btnHolster) {
  btnHolster.onclick = () => {
    state.showHolsters = !state.showHolsters;
    btnHolster.textContent = state.showHolsters ? '已开启' : '已隐藏';
    btnHolster.style.color = state.showHolsters ? '#7ef4ff' : '#8cb2ca';
  };
}
const btnQuickSwap = document.getElementById('btn-quick-swap');
if (btnQuickSwap) btnQuickSwap.onclick = () => cycleThreeWeapons();
window.addEventListener('keydown', (e) => { if (e.code === 'KeyQ') cycleThreeWeapons(); });

// Ensure all 3 loadout weapons (rifle, cannon, melee) are preloaded so back X-rack & left hip holster render immediately!
hqRenderer.ensureWeaponLoaded(state.build.rifleId);
hqRenderer.ensureWeaponLoaded(state.build.cannonId);
hqRenderer.ensureWeaponLoaded(state.build.meleeId);

glCanvas.addEventListener('mousedown', (e) => { if (e.button !== 0) return; cam.dragging = true; cam.lastX = e.clientX; cam.lastY = e.clientY; });
window.addEventListener('mouseup', () => { cam.dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!cam.dragging) return;
  const dx = e.clientX - cam.lastX, dy = e.clientY - cam.lastY;
  cam.lastX = e.clientX; cam.lastY = e.clientY;
  cam.targetAz -= dx * 0.008;
  cam.targetEl = clamp(cam.targetEl + dy * 0.006, 0.04, 1.35);
});
glCanvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.targetDist = clamp(cam.targetDist + e.deltaY * 0.012, 4.2, 30.0); }, { passive: false });

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = Math.floor(window.innerWidth * dpr); viewH = Math.floor(window.innerHeight * dpr);
  glCanvas.width = viewW; glCanvas.height = viewH; engine.resize(viewW, viewH);
}
window.addEventListener('resize', resize);
resize();

hqRenderer.ensureWeaponLoaded(state.build.weapon);
renderLeftPanel();
renderRightPanel();

// Embedded 360° Pose Inspector Mode when opened inside `tuning-lab.html` (`?lab=1`)!
const _labParams = new URLSearchParams(window.location.search);
if (_labParams.get('lab') === '1') {
  const lp = document.getElementById('left-panel');
  const rp = document.getElementById('right-panel');
  if (lp) lp.style.display = 'none';
  if (rp) rp.style.display = 'none';
  const kitParam = _labParams.get('kit');
  const presetMap = { shadow: 'full_shadow', winged: 'full_winged', titan: 'full_titan', white_sd: 'white_base', crimson: 'full_crimson' };
  if (kitParam && presetMap[kitParam]) applyPreset(presetMap[kitParam]);
  // Keep 360° silhouette clean without bulky back holstered weapons clipping the wings/fortress pods!
  if (kitParam === 'winged' || kitParam === 'titan') state.showHolsters = false;
  const poseParam = _labParams.get('pose');
  if (poseParam) {
    state.pose = poseParam;
    document.querySelectorAll('#pose-group .dock-btn[data-pose]').forEach((b) => b.classList.toggle('on', b.dataset.pose === poseParam));
  }
  cam.targetDist = 10.6; cam.dist = 10.6;
  let curLabRarity = _labParams.get('rarity') || '';
  let curLabTuning = {};
  const RAR_LEN_KEYS = { common: 'rarLenCommon', rare: 'rarLenRare', epic: 'rarLenEpic', legendary: 'rarLenLegendary' };
  const applyRarity = (rarKey) => {
    curLabRarity = rarKey;
    const rp = WEAPON_RARITY_PRESETS[rarKey];
    if (!rp) return;
    if (!state.colors) state.colors = makeEmptyColors();
    const baseSc = rp.color.scale || [1, 1, 1];
    const lenMul = curLabTuning[RAR_LEN_KEYS[rarKey]] ?? baseSc[2];
    state.colors.weapon = { ...rp.color, scale: [baseSc[0], baseSc[1], lenMul] };
    state.build.element = rp.element;
    elemVfx.clear();
  };
  if (curLabRarity) applyRarity(curLabRarity);
  window.addEventListener('message', (ev) => {
    const msg = ev.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'set_tuning' && msg.tuning) {
      curLabTuning = { ...curLabTuning, ...msg.tuning };
      applyRarity(curLabRarity);
    } else if (msg.type === 'set_kit' && presetMap[msg.kit]) {
      applyPreset(presetMap[msg.kit]);
      state.showHolsters = (msg.kit !== 'winged' && msg.kit !== 'titan');
      applyRarity(curLabRarity);
    } else if (msg.type === 'set_part_theme' && msg.styleId) {
      const pk = `p_${msg.styleId}`;
      const st = MODULAR_PART_STYLES.find((x) => x.id === msg.styleId);
      state.build.head = pk; state.build.plumes = pk;
      state.build.pauldrons = pk; state.build.backpack = pk;
      state.build.wings = pk; state.build.shield = pk;
      if (st?.wpnId) {
        state.build.weapon = st.wpnId;
        hqRenderer.ensureWeaponLoaded(st.wpnId);
      }
      state.colors = makeEmptyColors();
      state.showHolsters = false;
      if (curLabRarity) applyRarity(curLabRarity);
    } else if (msg.type === 'random_part_mix') {
      const pick = () => `p_${MODULAR_PART_STYLES[Math.floor(Math.random() * MODULAR_PART_STYLES.length)].id}`;
      const pickBody = () => ['shadow', 'winged', 'titan'][Math.floor(Math.random() * 3)];
      const bodyK = pickBody();
      const headK = pick(), wingK = pick(), pldK = pick(), shdK = pick();
      const wpnStyle = MODULAR_PART_STYLES[Math.floor(Math.random() * MODULAR_PART_STYLES.length)];
      state.build = {
        ...state.build,
        torso: bodyK, pelvis: bodyK, arms: bodyK, legs: bodyK, boots: bodyK,
        head: headK, plumes: headK, pauldrons: pldK, backpack: wingK, wings: wingK, shield: shdK,
        weapon: wpnStyle.wpnId, element: 'none',
      };
      hqRenderer.ensureWeaponLoaded(wpnStyle.wpnId);
      state.colors = makeEmptyColors();
      state.showHolsters = false;
    } else if (msg.type === 'set_rarity' && msg.rarity) {
      applyRarity(msg.rarity);
    } else if (msg.type === 'preview_sniper_pose') {
      applyPreset('full_shadow');
      state.pose = 'sniper';
      sniperTimer = 0;
      document.querySelectorAll('#pose-group .dock-btn[data-pose]').forEach((b) => b.classList.toggle('on', b.dataset.pose === 'sniper'));
    }
  });
}

let lastTs = performance.now(), fpsAcc = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  fpsSmooth += (1 / Math.max(0.001, dt) - fpsSmooth) * 0.08;
  fpsAcc += dt;
  if (fpsAcc >= 0.25) { fpsAcc = 0; document.getElementById('fps-tag').textContent = `${Math.round(fpsSmooth)} FPS`; }
  stepAndRender(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
