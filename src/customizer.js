// SD GUNDAM NIGHT RAID — White-SD Base × Crimson Decomposed Modular Hangar & Per-Part Paint Studio
// Loads ONLY `white-sd-heavy.glb` (Base Prototype) and `crimson-mecha.glb` (All Decomposed Armor & Weapon Parts)
// Supports 12 independent modular slots, real-time 4-channel per-part PBR recoloring (Primary / Secondary / Frame / Glow),
// surface finish control (Factory / Matte / Metallic / Chrome), Exploded View inspection, and live combat pose preview!

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ,
  clamp, wrapAngle,
} from './math.js';
import { createGLEngine } from './gl-engine.js';
import { loadGLB } from './glb-loader.js';
import { createSDAssets } from './sd-models.js';
import { evalMeleeComboPose } from './melee-poses.js';

const glCanvas = document.getElementById('gl');
const engine = createGLEngine(glCanvas, 120, 120);
const gl = engine.gl;
const assets = createSDAssets(gl);

// ─── 12 INDEPENDENT MODULAR SLOTS ────────────────────────────────────────────
const SLOTS = [
  { id: 'head',      label: '头部战盔', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜战盔', cls: 'crimson' }] },
  { id: 'plumes',    label: '头盔双翎', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜双翎', cls: 'crimson' }] },
  { id: 'torso',     label: '核心胸甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜胸甲', cls: 'crimson' }] },
  { id: 'pelvis',    label: '腰胯裙甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜裙甲', cls: 'crimson' }] },
  { id: 'pauldrons', label: '双肩重甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜龙肩', cls: 'crimson' }] },
  { id: 'arms',      label: '双臂手甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜战臂', cls: 'crimson' }] },
  { id: 'legs',      label: '大腿护甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜腿甲', cls: 'crimson' }] },
  { id: 'boots',     label: '战靴脚甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜战靴', cls: 'crimson' }] },
  { id: 'backpack',  label: '推进背包', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜背包', cls: 'crimson' }] },
  { id: 'wings',     label: '背部晶翼', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜晶翼', cls: 'crimson' }] },
  {
    id: 'weapon', label: '右手武装',
    options: [
      { id: 'none', name: '空拳' },
      { id: 'crimson', name: '方天画戟', cls: 'crimson' },
      { id: 'rifle', name: '突击步枪' },
      { id: 'bazooka', name: '高爆重炮' },
      { id: 'saber', name: '光束军刀' },
    ],
  },
  { id: 'shield',    label: '左手盾甲', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜臂盾', cls: 'crimson' }] },
];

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
    key: 'glow', label: '发光传感 / 能源色 (Glow)',
    swatches: ['#22e4ff', '#ff2a44', '#10f59d', '#ffb81c', '#a855ff', '#3b82f6', '#ff6b1a', '#ffffff', '#ff3de0', '#84ff2e', '#00b4d8', '#facc15', '#fb7185', '#67e8f9', '#c084fc', '#fde68a'],
  },
];

const FINISH_PRESETS = {
  factory:  { label: '原厂',     vec: [0, 0, 0] },
  matte:    { label: '哑光实战', vec: [0.14, 0.72, 1.0] },
  metallic: { label: '金属烤漆', vec: [0.76, 0.26, 1.0] },
  chrome:   { label: '镜面电镀', vec: [0.95, 0.12, 1.0] },
};

// Exact Crimson halberd grip normalization around canonical fist pivot H = [-1.35, 0.98, 0.46]
const HAND_GRIP_PIVOT = [-1.35, 0.98, 0.46];
const CRIMSON_HALBERD_ALIGN = { rx: 0.355, ry: 1.539 };

function hexToLinearRgb(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
}

// ─── LOAD & DECOMPOSE ONLY `white-sd-heavy.glb` & `crimson-mecha.glb` ────────
function classifyChannel(kitKey, nodeName, matName) {
  const n = (matName || '').toLowerCase();
  if (kitKey === 'white_sd') {
    if (n === 'cyan') return 'glow';
    if (n === 'white' || n === 'ivory') return 'primary';
    if (n === 'orange' || n === 'edge') return 'secondary';
    return 'frame'; // ink, smoke, steel
  }
  // crimson-mecha.glb
  if (n === 'cyan' || n === 'ice' || n === 'teal' || n === 'optic' || n === 'blue' || n === 'exhaust') return 'glow';
  // For Crimson's flowing head plumes (Wing L/R), map pearl/white feathers to primary so primary color repaints the plumes!
  if (nodeName === 'Wing L' || nodeName === 'Wing R') {
    if (n === 'pearl' || n === 'white') return 'primary';
    if (n === 'red' || n === 'ruby' || n === 'redlight') return 'secondary';
    return 'frame';
  }
  if (n === 'red' || n === 'redlight' || n === 'ruby') return 'primary';
  if (n === 'gold' || n === 'brass' || n === 'pearl' || n === 'white' || n === 'silver') return 'secondary';
  return 'frame'; // black, ink, joint, steel, obsidian
}

function classifyNodeToPart(nodeName) {
  switch (nodeName) {
    case 'Helmet': return 'head';
    case 'Wing L': return 'plumeL';
    case 'Wing R': return 'plumeR';
    case 'Torso': return 'torso';
    case 'Pelvis':
    case 'Rear Skirt': return 'pelvis';
    case 'Pauldron L': return 'pauldronWpn';
    case 'Pauldron R': return 'pauldronShd';
    case 'Arm L': return 'armWpn';
    case 'Arm R': return 'armShd';
    case 'Leg L': return 'legWpn';
    case 'Leg R': return 'legShd';
    case 'Boot L': return 'bootWpn';
    case 'Boot R': return 'bootShd';
    case 'Backpack': return 'backpack';
    case 'Wing_L': return 'wingWpn';
    case 'Wing_R': return 'wingShd';
    case 'Weapon': return 'weapon';
    case 'Shield': return 'shield';
    default: return 'torso';
  }
}

const kits = { white_sd: null, crimson: null };
let ready = false;

async function loadStudioModels() {
  const [wsd, crm] = await Promise.all([
    loadGLB(gl, './assets/models/white-sd-heavy.glb', {
      classify(_g, nodeName, matName) {
        const part = classifyNodeToPart(nodeName);
        const ch = classifyChannel('white_sd', nodeName, matName);
        return `${part}__${ch}`;
      },
    }),
    loadGLB(gl, './assets/models/crimson-mecha.glb', {
      classify(_g, nodeName, matName) {
        const part = classifyNodeToPart(nodeName);
        const ch = classifyChannel('crimson', nodeName, matName);
        return `${part}__${ch}`;
      },
      mapMaterial(matName, m) {
        const n = (matName || '').toLowerCase();
        if (n === 'optic' || n === 'cyan' || n === 'ice' || n === 'exhaust' || n === 'blue') {
          return { ...m, em: Math.max(m.em, 0.85) };
        }
        return m;
      },
    }),
  ]);
  kits.white_sd = wsd;
  kits.crimson = crm;
  ready = true;
}
loadStudioModels().catch((e) => console.error('Model load failed:', e));

// ─── CUSTOMIZER STATE ────────────────────────────────────────────────────────
function makeEmptyColors() {
  const c = {};
  for (const s of SLOTS) c[s.id] = { primary: null, secondary: null, frame: null, glow: null, finish: 'factory' };
  return c;
}

const state = {
  build: {
    head: 'white_sd',
    plumes: 'none',
    torso: 'white_sd',
    pelvis: 'white_sd',
    pauldrons: 'crimson',
    arms: 'white_sd',
    legs: 'white_sd',
    boots: 'white_sd',
    backpack: 'crimson',
    wings: 'crimson',
    weapon: 'crimson',
    shield: 'crimson',
  },
  colors: makeEmptyColors(),
  selectedSlot: 'pauldrons',
  flashSlot: null,
  flashT: 0,
  explode: 0,
  targetExplode: 0,
  pose: 'idle', // idle | walk | boost | rifle | melee
  turntable: false,
};

const PRESETS = {
  white_base: {
    build: { head: 'white_sd', plumes: 'none', torso: 'white_sd', pelvis: 'white_sd', pauldrons: 'white_sd', arms: 'white_sd', legs: 'white_sd', boots: 'white_sd', backpack: 'none', wings: 'none', weapon: 'none', shield: 'none' },
    colors: null,
  },
  hero_mix: {
    build: { head: 'white_sd', plumes: 'none', torso: 'white_sd', pelvis: 'white_sd', pauldrons: 'crimson', arms: 'white_sd', legs: 'white_sd', boots: 'white_sd', backpack: 'crimson', wings: 'crimson', weapon: 'crimson', shield: 'crimson' },
    colors: null,
  },
  white_crimson: {
    build: { head: 'crimson', plumes: 'crimson', torso: 'crimson', pelvis: 'crimson', pauldrons: 'crimson', arms: 'crimson', legs: 'crimson', boots: 'crimson', backpack: 'crimson', wings: 'crimson', weapon: 'crimson', shield: 'crimson' },
    uniformPaint: { primary: '#eae6dc', secondary: '#f59e0b', frame: '#28313e', glow: '#22e4ff', finish: 'metallic' },
  },
  obsidian_gold: {
    build: { head: 'crimson', plumes: 'crimson', torso: 'white_sd', pelvis: 'white_sd', pauldrons: 'crimson', arms: 'white_sd', legs: 'white_sd', boots: 'crimson', backpack: 'crimson', wings: 'crimson', weapon: 'crimson', shield: 'crimson' },
    uniformPaint: { primary: '#1c212b', secondary: '#fbbf24', frame: '#0d1016', glow: '#ff2a44', finish: 'metallic' },
  },
  full_crimson: {
    build: { head: 'crimson', plumes: 'crimson', torso: 'crimson', pelvis: 'crimson', pauldrons: 'crimson', arms: 'crimson', legs: 'crimson', boots: 'crimson', backpack: 'crimson', wings: 'crimson', weapon: 'crimson', shield: 'crimson' },
    colors: null,
  },
};

function applyPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  state.build = { ...p.build };
  state.colors = makeEmptyColors();
  if (p.uniformPaint) {
    for (const s of SLOTS) state.colors[s.id] = { ...p.uniformPaint };
  }
  document.querySelectorAll('#preset-pills .pill').forEach((b) => b.classList.toggle('on', b.dataset.preset === key));
  renderLeftPanel();
  renderRightPanel();
}

// ─── CAMERA & ANIMATION STATE ────────────────────────────────────────────────
const cam = {
  azimuth: 0.48, elevation: 0.28, dist: 10.6,
  targetAz: 0.48, targetEl: 0.28, targetDist: 10.6,
  lookY: 1.75, targetLookY: 1.75,
  pos: [5, 4, 9],
  dragging: false, lastX: 0, lastY: 0,
};
const CAM_PRESETS = {
  front34: { az: 0.48,  el: 0.28, dist: 10.6, lookY: 1.75 },
  closeup: { az: 0.34,  el: 0.16, dist: 6.2,  lookY: 2.25 },
  side:    { az: 1.54,  el: 0.18, dist: 10.2, lookY: 1.75 },
  back34:  { az: -2.55, el: 0.30, dist: 10.6, lookY: 1.75 },
};

const projMat = mat4Create();
const viewMat = mat4Create();
const vpMat = mat4Create();
const mRoot = mat4Create();
const mTorso = mat4Create();
const mArm = mat4Create();
const mHand = mat4Create();
const mPart = mat4Create();

let time = 0;
let viewW = 1280, viewH = 720;
let fpsSmooth = 60;
let walkPhase = 0;
let meleeStep = 0;
let meleeT = 0;
let meleeDur = 0.56;
let rifleTimer = 0;
let recoilKick = 0;
let muzzleT = 0;

// ─── PER-CHANNEL PBR DRAW HELPER ─────────────────────────────────────────────
const CHANNEL_KEYS = ['primary', 'secondary', 'frame', 'glow'];

function drawSlotChannels(kitKey, partKey, slotId, mat) {
  const kit = kits[kitKey];
  if (!kit) return;
  const colCfg = state.colors[slotId];
  const flash = (state.flashSlot === slotId && state.flashT > 0) ? Math.sin(state.flashT * Math.PI * 3) * 0.45 : 0;
  const fin = FINISH_PRESETS[colCfg.finish || 'factory'].vec;

  for (const ch of CHANNEL_KEYS) {
    const bucket = kit.groups[`${partKey}__${ch}`];
    if (!bucket) continue;
    const hex = colCfg[ch];
    const colorReplace = hex ? [...hexToLinearRgb(hex), 1.0] : [0, 0, 0, 0];
    // Preserve glow emissive shine cleanly; apply metallic/roughness finish override to armor & frame channels
    const pbrOverride = ch === 'glow' ? [0, 0, 0] : fin;
    engine.drawPBRMesh(bucket, mat, { tint: [1, 1, 1], alpha: 1.0, flash: Math.max(0, flash), colorReplace, pbrOverride });
  }
}

function drawInCanonical(parentMat, kitKey, partKey, slotId, px, py, pz, rx, ry, rz, expX = 0, expY = 0, expZ = 0) {
  if (!kitKey || kitKey === 'none') return;
  const e = state.explode;
  mat4Translate(mPart, parentMat, px + expX * e, py + expY * e, pz + expZ * e);
  if (ry) mat4RotateY(mPart, mPart, ry);
  if (rx) mat4RotateX(mPart, mPart, rx);
  if (rz) mat4RotateZ(mPart, mPart, rz);
  mat4Translate(mPart, mPart, -px, -py, -pz);
  drawSlotChannels(kitKey, partKey, slotId, mPart);
}

// ─── RENDER LOOP ─────────────────────────────────────────────────────────────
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
  cam.lookY += (cam.targetLookY - cam.lookY) * Math.min(1, dt * 10);

  const ch = Math.cos(cam.elevation);
  cam.pos[0] = Math.sin(cam.azimuth) * ch * cam.dist;
  cam.pos[1] = Math.max(0.8, cam.lookY + Math.sin(cam.elevation) * cam.dist);
  cam.pos[2] = Math.cos(cam.azimuth) * ch * cam.dist;

  engine.setCameraClip(0.3, 240.0);
  mat4Perspective(projMat, 36 * Math.PI / 180, viewW / Math.max(1, viewH), 0.3, 240.0);
  mat4LookAt(viewMat, cam.pos[0], cam.pos[1], cam.pos[2], 0, cam.lookY, 0, 0, 1, 0);
  mat4Multiply(vpMat, projMat, viewMat);

  // Studio 3-point clean showcase lighting
  const lights = [
    { x: 7,  y: 9,  z: 9,  r: 36, cr: 0.96, cg: 0.97, cb: 1.0,  intensity: 1.50 }, // Clean White Key
    { x: -8, y: 4,  z: -8, r: 30, cr: 1.0,  cg: 0.68, cb: 0.36, intensity: 1.00 }, // Warm Rim
    { x: -6, y: 6,  z: 6,  r: 26, cr: 0.52, cg: 0.80, cb: 1.0,  intensity: 0.72 }, // Cool Fill
  ];
  if (muzzleT > 0) lights.push({ x: -1.4, y: 1.7, z: 2.8, r: 12, cr: 1.0, cg: 0.78, cb: 0.35, intensity: 1.55 });
  engine.setLights(lights);

  engine.beginScene(vpMat, cam.pos);
  engine.drawTerrain(time);

  // Pose Evaluation
  let pitch = 0, bank = 0, yOff = 0, torsoYaw = 0;
  let legWpn = 0, legShd = 0, legSplay = 0;
  let armPitch = -0.10, armYaw = -0.08, armRoll = 0.02, wristYaw = 0.08, wristPitch = 0.08;
  let shPitch = -0.12, shYaw = 0, shRoll = 0;
  let wingFlare = 0.14, jetOn = false;

  if (state.pose === 'idle') {
    yOff = Math.sin(time * 2.2) * 0.03;
    legWpn = Math.sin(time * 2.2) * 0.025;
    legShd = -legWpn;
    wingFlare = 0.14 + Math.sin(time * 2.2) * 0.04;
  } else if (state.pose === 'walk') {
    walkPhase += dt * 7.8;
    const s = Math.sin(walkPhase);
    yOff = Math.abs(s) * 0.14;
    pitch = 0.14;
    bank = -s * 0.045;
    torsoYaw = -s * 0.22;
    legWpn = s * 0.78;
    legShd = -s * 0.78;
    armPitch = -s * 0.45 - 0.10;
    shPitch = s * 0.50 - 0.10;
  } else if (state.pose === 'boost') {
    pitch = 0.48;
    yOff = 0.45 + Math.sin(time * 5.0) * 0.06;
    legWpn = 0.88; legShd = 0.72;
    armPitch = 0.26; armYaw = -0.22;
    shPitch = 0.24; shYaw = 0.24;
    wingFlare = 0.68;
    jetOn = true;
  } else if (state.pose === 'rifle') {
    rifleTimer += dt;
    if (rifleTimer >= 0.20) { rifleTimer = 0; recoilKick = 1.0; muzzleT = 0.08; }
    // Bladed right-handed shooter stance: torso twists slightly right (-0.18), arm + wrist cancel to EXACT 0° dead-straight forward (+Z)!
    torsoYaw = -0.18 - recoilKick * 0.06;
    armPitch = -0.48 - recoilKick * 0.18;
    armYaw = 0.10; armRoll = -0.06;
    wristYaw = -(torsoYaw + armYaw);
    wristPitch = -armPitch * 0.85;
    shPitch = -0.38; shYaw = -0.42; shRoll = 0.18;
  } else if (state.pose === 'melee') {
    meleeT -= dt;
    if (meleeT <= 0) {
      meleeStep = (meleeStep + 1) % 3;
      meleeDur = meleeStep === 0 ? 0.56 : meleeStep === 1 ? 0.58 : 0.96;
      meleeT = meleeDur;
    }
    const u = clamp(1 - meleeT / meleeDur, 0, 1);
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

  if (ready) {
    engine.beginPBRMeshes();
    const sc = 1.05;
    const b = state.build;
    const e = state.explode;

    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, 0, Math.max(0.02, 0.08 + yOff), 0);
    mat4RotateZ(mRoot, mRoot, bank);
    mat4RotateX(mRoot, mRoot, pitch);
    mat4Scale(mRoot, mRoot, sc, sc, sc);

    mat4Translate(mTorso, mRoot, 0, 1.42, -0.03);
    mat4RotateY(mTorso, mTorso, torsoYaw);
    mat4Translate(mTorso, mTorso, 0, -1.42, 0.03);

    // 1. Pelvis & Lower Body (Thighs + Independent Boots!)
    drawInCanonical(mRoot, b.pelvis, 'pelvis', 'pelvis', 0, 1.19, -0.02, 0, 0, 0, 0, -0.12, 0);
    drawInCanonical(mRoot, b.legs, 'legWpn', 'legs', -0.54, 0.93, -0.04, legWpn, 0, -legSplay, -0.45, -0.30, 0);
    drawInCanonical(mRoot, b.legs, 'legShd', 'legs',  0.54, 0.93, -0.04, legShd, 0,  legSplay,  0.45, -0.30, 0);
    // Boots rotate cleanly with their respective leg pivot + explode further downward!
    drawInCanonical(mRoot, b.boots, 'bootWpn', 'boots', -0.54, 0.93, -0.04, legWpn, 0, -legSplay, -0.62, -0.68, 0.10);
    drawInCanonical(mRoot, b.boots, 'bootShd', 'boots',  0.54, 0.93, -0.04, legShd, 0,  legSplay,  0.62, -0.68, 0.10);

    // 2. Torso, Head & Plumes
    drawInCanonical(mTorso, b.torso, 'torso', 'torso', 0, 1.42, -0.03, 0, 0, 0, 0, 0.08, 0);
    const headYaw = clamp(-torsoYaw * 0.35, -0.35, 0.35);
    const headPitch = clamp(-pitch * 0.35, -0.22, 0.22);
    drawInCanonical(mTorso, b.head, 'head', 'head', 0, 2.03, -0.02, headPitch, headYaw, 0, 0, 0.72, 0);
    if (b.plumes === 'crimson') {
      const sway = Math.sin(time * 4.2) * 0.08;
      const pPitch = jetOn ? -0.45 : -0.05;
      drawInCanonical(mTorso, 'crimson', 'plumeL', 'plumes', -0.42, 3.12, -0.06, pPitch, headYaw * 0.5, -sway, -0.52, 1.25, -0.20);
      drawInCanonical(mTorso, 'crimson', 'plumeR', 'plumes',  0.42, 3.12, -0.06, pPitch, headYaw * 0.5,  sway,  0.52, 1.25, -0.20);
    }

    // 3. Backpack & Wings
    if (b.backpack === 'crimson') {
      drawInCanonical(mTorso, 'crimson', 'backpack', 'backpack', 0, 1.74, -0.62, 0, 0, 0, 0, 0.16, -0.82);
    }
    if (b.wings === 'crimson') {
      drawInCanonical(mTorso, 'crimson', 'wingWpn', 'wings', -0.48, 1.82, -0.64, 0.06 * wingFlare, -wingFlare,  wingFlare * 0.28, -0.85, 0.38, -1.25);
      drawInCanonical(mTorso, 'crimson', 'wingShd', 'wings',  0.48, 1.82, -0.64, 0.06 * wingFlare,  wingFlare, -wingFlare * 0.28,  0.85, 0.38, -1.25);
    }

    // 4. Right Weapon Arm + Independent Pauldron + Exact Hand-Grip Weapon!
    const sx = -0.84, sy = 1.74, sz = -0.04;
    mat4Translate(mArm, mTorso, sx - 0.55 * e, sy + 0.08 * e, sz);
    if (armYaw) mat4RotateY(mArm, mArm, armYaw);
    if (armPitch) mat4RotateX(mArm, mArm, armPitch);
    if (armRoll) mat4RotateZ(mArm, mArm, armRoll);
    mat4Translate(mArm, mArm, -sx, -sy, -sz);
    drawSlotChannels(b.arms, 'armWpn', 'arms', mArm);

    // Right Pauldron (tracks arm rotation + explodes upward-outward cleanly!)
    mat4Translate(mPart, mArm, -0.42 * e, 0.36 * e, 0);
    drawSlotChannels(b.pauldrons, 'pauldronWpn', 'pauldrons', mPart);

    // Exact Hand-Grip Matrix at fist center H
    const [hx, hy, hz] = HAND_GRIP_PIVOT;
    mat4Translate(mHand, mArm, hx - 0.38 * e, hy, hz + 0.32 * e);
    if (wristYaw) mat4RotateY(mHand, mHand, wristYaw);
    if (wristPitch) mat4RotateX(mHand, mHand, wristPitch);

    // Determine effective weapon (override to rifle during rifle pose if bare-hand, or saber during melee if bare-hand)
    let effWpn = b.weapon;
    if (state.pose === 'rifle' && (effWpn === 'none' || effWpn === 'crimson' || effWpn === 'saber')) effWpn = 'rifle';
    if (state.pose === 'melee' && (effWpn === 'none' || effWpn === 'rifle' || effWpn === 'bazooka')) effWpn = 'saber';

    if (effWpn === 'crimson') {
      mPart.set(mHand);
      mat4RotateX(mPart, mPart, CRIMSON_HALBERD_ALIGN.rx);
      mat4RotateY(mPart, mPart, CRIMSON_HALBERD_ALIGN.ry);
      mat4Translate(mPart, mPart, -hx, -hy, -hz);
      drawSlotChannels('crimson', 'weapon', 'weapon', mPart);
    }

    // 5. Left Shield Arm + Independent Pauldron + Shield
    drawInCanonical(mTorso, b.arms, 'armShd', 'arms', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll, 0.55, 0.08, 0);
    drawInCanonical(mTorso, b.pauldrons, 'pauldronShd', 'pauldrons', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll, 0.96, 0.44, 0);
    if (b.shield === 'crimson') {
      drawInCanonical(mTorso, 'crimson', 'shield', 'shield', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll, 1.15, 0.06, 0.28);
    }

    // 6. Procedural Non-PBR Accessories (Halberd Tail, Rifle, Bazooka, Beam Saber, Thruster Plumes!)
    engine.beginMeshes();
    const wpnCol = state.colors.weapon;
    const wpnTint = wpnCol.primary ? hexToLinearRgb(wpnCol.primary).map((c) => 0.45 + c * 1.1) : [1, 1, 1];
    if (effWpn === 'crimson' && assets.halberdTail) {
      mat4RotateX(mPart, mHand, -0.18);
      engine.drawMesh(assets.halberdTail, mPart, { tint: wpnTint, outline: 0.01 });
    } else if (effWpn === 'rifle' && assets.mechRifle) {
      engine.drawMesh(assets.mechRifle, mHand, { tint: wpnTint, outline: 0.014 });
      if (muzzleT > 0 && assets.muzzleFlash) {
        const ms = (muzzleT / 0.08) * 0.9;
        mat4Translate(mPart, mHand, 0, 0.22, 2.16);
        mat4RotateZ(mPart, mPart, time * 28);
        mat4Scale(mPart, mPart, ms, ms, ms);
        engine.drawMesh(assets.muzzleFlash, mPart, { tint: [1.15, 0.88, 0.42], alpha: 0.92, outline: 0, doubleSided: true });
      }
    } else if (effWpn === 'bazooka' && assets.mechBazooka) {
      engine.drawMesh(assets.mechBazooka, mHand, { tint: wpnTint, outline: 0.014 });
    } else if (effWpn === 'saber' && assets.gundam?.saberBlade) {
      const saberTint = wpnCol.glow ? hexToLinearRgb(wpnCol.glow).map((c) => 0.35 + c * 1.45) : [1, 1, 1];
      engine.drawMesh(assets.gundam.saberBlade, mHand, { tint: saberTint, outline: 0.012 });
    }

    if (jetOn && assets.thrusterCyan) {
      const len = 2.6 * (0.88 + Math.random() * 0.22);
      for (const tx of [-0.28, 0.28]) {
        mat4Translate(mPart, mTorso, tx, 1.66, -0.98 - 0.65 * e);
        mat4RotateX(mPart, mPart, -0.26);
        mat4Scale(mPart, mPart, 0.92, 0.92, len);
        engine.drawMesh(assets.thrusterCyan, mPart, { flash: 0, alpha: 0.88, outline: 0 });
      }
    }
  }

  // Ground turntable ring & contact shadow
  engine.fxReset();
  engine.fxQuad([-2.0, 0.05, -2.0], [2.0, 0.05, -2.0], [2.0, 0.05, 2.0], [-2.0, 0.05, 2.0], 0.01, 0.015, 0.02, 0.62);
  engine.fxFlush(vpMat, 1, false);

  engine.fxReset();
  engine.fxQuad([-4.6, 0.08, -4.6], [4.6, 0.08, -4.6], [4.6, 0.08, 4.6], [-4.6, 0.08, 4.6], 0.22, 0.55, 0.72, 0.28);
  engine.fxFlush(vpMat, 5, true);

  engine.endSceneAndPost({ pixelate: false, chroma: 0, flash: 0, slowMo: 0, time, bloomScale: 0.32 });
}

// ─── UI RENDERING & WIRING ───────────────────────────────────────────────────
function selectSlot(slotId, doFlash = true) {
  state.selectedSlot = slotId;
  if (doFlash) { state.flashSlot = slotId; state.flashT = 0.65; }
  renderLeftPanel();
  renderRightPanel();
}

function renderLeftPanel() {
  const list = document.getElementById('slot-list');
  list.innerHTML = '';
  for (const s of SLOTS) {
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
      const btn = document.createElement('button');
      btn.className = `opt-btn ${o.cls || ''}` + (state.build[s.id] === o.id ? ' on' : '');
      btn.textContent = o.name;
      btn.onclick = (ev) => {
        ev.stopPropagation();
        state.build[s.id] = o.id;
        // Auto-clear active preset highlight since user customized manually
        document.querySelectorAll('#preset-pills .pill').forEach((p) => p.classList.remove('on'));
        selectSlot(s.id, true);
      };
      opts.appendChild(btn);
    }
    card.appendChild(opts);
    list.appendChild(card);
  }
}

function renderRightPanel() {
  const slotObj = SLOTS.find((s) => s.id === state.selectedSlot) || SLOTS[0];
  const equipped = slotObj.options.find((o) => o.id === state.build[slotObj.id]);
  document.getElementById('active-slot-badge').textContent = `${slotObj.label} · ${equipped ? equipped.name : ''}`;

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
      renderLeftPanel();
      block.querySelectorAll('.swatch').forEach((sw) => sw.classList.toggle('on', sw.dataset.hex === picker.value));
    };
    const rst = document.createElement('button');
    rst.className = 'reset-mini';
    rst.textContent = curHex ? '↺ 原厂' : '原厂';
    rst.onclick = () => {
      cfg[ch.key] = null;
      renderLeftPanel();
      renderRightPanel();
    };
    ctrls.appendChild(picker);
    ctrls.appendChild(rst);
    row.appendChild(ctrls);
    block.appendChild(row);

    const swGrid = document.createElement('div');
    swGrid.className = 'swatches';
    for (const hex of ch.swatches) {
      const sw = document.createElement('div');
      sw.className = 'swatch' + (curHex && curHex.toLowerCase() === hex.toLowerCase() ? ' on' : '');
      sw.style.background = hex;
      sw.dataset.hex = hex;
      sw.title = hex;
      sw.onclick = () => {
        cfg[ch.key] = hex;
        renderLeftPanel();
        renderRightPanel();
      };
      swGrid.appendChild(sw);
    }
    block.appendChild(swGrid);
    container.appendChild(block);
  }

  // Finish pills state
  const finKey = cfg.finish || 'factory';
  document.getElementById('finish-tag').textContent = FINISH_PRESETS[finKey].label;
  document.querySelectorAll('#finish-pills .pill').forEach((b) => b.classList.toggle('on', b.dataset.finish === finKey));
}

// Wire Presets, Finish, Bulk Actions, Exploded View, Poses & Camera
document.querySelectorAll('#preset-pills .pill').forEach((b) => {
  b.onclick = () => applyPreset(b.dataset.preset);
});
document.querySelectorAll('#finish-pills .pill').forEach((b) => {
  b.onclick = () => {
    state.colors[state.selectedSlot].finish = b.dataset.finish;
    renderRightPanel();
  };
});
document.getElementById('btn-sync-all').onclick = () => {
  const src = state.colors[state.selectedSlot];
  for (const s of SLOTS) state.colors[s.id] = { ...src };
  renderLeftPanel();
  renderRightPanel();
};
document.getElementById('btn-reset-slot').onclick = () => {
  state.colors[state.selectedSlot] = { primary: null, secondary: null, frame: null, glow: null, finish: 'factory' };
  renderLeftPanel();
  renderRightPanel();
};
document.getElementById('btn-reset-all').onclick = () => {
  state.colors = makeEmptyColors();
  renderLeftPanel();
  renderRightPanel();
};

const explodeSlider = document.getElementById('explode-slider');
const explodeVal = document.getElementById('explode-val');
const btnExplodeToggle = document.getElementById('btn-explode-toggle');
explodeSlider.oninput = () => {
  const v = parseInt(explodeSlider.value, 10);
  state.targetExplode = v / 100;
  explodeVal.textContent = `${v}%`;
  btnExplodeToggle.textContent = v > 50 ? '一键合体' : '一键展开';
};
btnExplodeToggle.onclick = () => {
  const next = state.targetExplode > 0.5 ? 0 : 100;
  explodeSlider.value = String(next);
  state.targetExplode = next / 100;
  explodeVal.textContent = `${next}%`;
  btnExplodeToggle.textContent = next > 50 ? '一键合体' : '一键展开';
};

document.querySelectorAll('#pose-group .dock-btn').forEach((b) => {
  b.onclick = () => {
    state.pose = b.dataset.pose;
    meleeStep = 0; meleeT = 0;
    document.querySelectorAll('#pose-group .dock-btn').forEach((x) => x.classList.toggle('on', x === b));
  };
});
document.querySelectorAll('#cam-group .dock-btn[data-cam]').forEach((b) => {
  b.onclick = () => {
    const p = CAM_PRESETS[b.dataset.cam];
    if (p) { cam.targetAz = p.az; cam.targetEl = p.el; cam.targetDist = p.dist; cam.targetLookY = p.lookY; }
    document.querySelectorAll('#cam-group .dock-btn[data-cam]').forEach((x) => x.classList.toggle('on', x === b));
  };
});
const btnTurn = document.getElementById('btn-turntable');
btnTurn.onclick = () => { state.turntable = !state.turntable; btnTurn.classList.toggle('on', state.turntable); };

// Mouse 360° Orbit + Wheel Zoom
glCanvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  cam.dragging = true; cam.lastX = e.clientX; cam.lastY = e.clientY;
});
window.addEventListener('mouseup', () => { cam.dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!cam.dragging) return;
  const dx = e.clientX - cam.lastX, dy = e.clientY - cam.lastY;
  cam.lastX = e.clientX; cam.lastY = e.clientY;
  cam.targetAz -= dx * 0.008;
  cam.targetEl = clamp(cam.targetEl + dy * 0.006, 0.04, 1.35);
});
glCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  cam.targetDist = clamp(cam.targetDist + e.deltaY * 0.01, 4.5, 22.0);
}, { passive: false });

// DPR Resize & Main Loop
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = Math.floor(window.innerWidth * dpr);
  viewH = Math.floor(window.innerHeight * dpr);
  glCanvas.width = viewW; glCanvas.height = viewH;
  engine.resize(viewW, viewH);
}
window.addEventListener('resize', resize);
resize();

renderLeftPanel();
renderRightPanel();

let lastTs = performance.now();
let fpsAcc = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  fpsSmooth += (1 / Math.max(0.001, dt) - fpsSmooth) * 0.08;
  fpsAcc += dt;
  if (fpsAcc >= 0.25) {
    fpsAcc = 0;
    document.getElementById('fps-tag').textContent = `${Math.round(fpsSmooth)} FPS`;
  }
  stepAndRender(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
