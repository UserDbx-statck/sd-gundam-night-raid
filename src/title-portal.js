// SD GUNDAM NIGHT RAID — Live 3D Anime-Cel Title & Hangar Launch Portal (`index.html`)
import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateY,
} from './math.js';
import { createGLEngine } from './gl-engine.js';
import { createSDAssets } from './sd-models.js';
import { SD_WEAPON_CATALOG, WEAPON_ELEMENTS, createElementalWeaponVFX } from './weapon-pack.js';
import { loadSavedLoadout, computeLoadoutStats, createHQMechaRenderer } from './custom-loadout.js';

const glCanvas = document.getElementById('gl');
const engine = createGLEngine(glCanvas, 120, 120);
const gl = engine.gl;
const assets = createSDAssets(gl);
const hqRenderer = createHQMechaRenderer(gl);
const elemVfx = createElementalWeaponVFX();

const saved = loadSavedLoadout();
const stats = computeLoadoutStats(saved.build);
hqRenderer.ensureWeaponLoaded(saved.build.weapon);
hqRenderer.ensureWeaponLoaded(saved.build.rifleId);
hqRenderer.ensureWeaponLoaded(saved.build.cannonId);
hqRenderer.ensureWeaponLoaded(saved.build.meleeId);

// Populate live loadout summary pill
const elCfg = WEAPON_ELEMENTS[saved.build.element || 'none'] || WEAPON_ELEMENTS.none;
const rName = SD_WEAPON_CATALOG[saved.build.rifleId]?.short || '步枪';
const cName = SD_WEAPON_CATALOG[saved.build.cannonId]?.short || '重炮';
const mName = SD_WEAPON_CATALOG[saved.build.meleeId]?.short || '太刀';
const summaryEl = document.getElementById('loadout-summary');
if (summaryEl) {
  summaryEl.innerHTML = `
    <span>HP <b>${stats.maxHp}</b></span>
    <span>赤曜件 <b>${stats.crimsonCount}/12</b></span>
    <span>武装 <b>${rName} / ${cName} / ${mName}</b></span>
    <span>附魔 <b>${elCfg.name}</b></span>
  `;
}

const projMat = mat4Create();
const viewMat = mat4Create();
const vpMat = mat4Create();
const mRoot = mat4Create();
const mTorso = mat4Create();
const mHand = mat4Create();

let viewW = 1280, viewH = 720, time = 0, hasHand = false;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = Math.floor(window.innerWidth * dpr);
  viewH = Math.floor(window.innerHeight * dpr);
  glCanvas.width = viewW; glCanvas.height = viewH;
  engine.resize(viewW, viewH);
}
window.addEventListener('resize', resize);
resize();

let lastT = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastT) / 1000);
  lastT = ts;
  time += dt;

  const az = 0.42 + Math.sin(time * 0.24) * 0.55;
  const dist = 10.6;
  const camPos = [-1.4 + Math.sin(az) * dist, 3.85, Math.cos(az) * dist];
  const look = [-1.45, 1.85, 0];

  let fx = look[0] - camPos[0], fy = look[1] - camPos[1], fz = look[2] - camPos[2];
  const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, rz = fx;
  const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  const camRight = [rx, 0, rz];
  const camUp = [-rz * fy, rz * fx - rx * fz, rx * fy];

  engine.setCameraClip(0.4, 220);
  mat4Perspective(projMat, 36 * Math.PI / 180, viewW / Math.max(1, viewH), 0.4, 220);
  mat4LookAt(viewMat, camPos[0], camPos[1], camPos[2], look[0], look[1], look[2], 0, 1, 0);
  mat4Multiply(vpMat, projMat, viewMat);

  const lights = [
    { x: 6, y: 9, z: 9, r: 34, cr: 0.94, cg: 0.96, cb: 1.0, intensity: 1.35 },
    { x: -7, y: 4, z: -7, r: 28, cr: 1.0, cg: 0.62, cb: 0.30, intensity: 0.92 },
  ];
  if (hasHand) {
    const elL = elemVfx.getDynamicLight(mHand, saved.build.weapon, saved.build.element, time);
    if (elL) lights.push(elL);
  }
  engine.setLights(lights);

  engine.beginScene(vpMat, camPos);
  engine.drawTerrain(time);

  if (hqRenderer.ready) {
    const yOff = Math.sin(time * 2.1) * 0.035;
    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, 0, 0.08 + yOff, 0);
    mat4RotateY(mRoot, mRoot, -0.18);
    mat4Scale(mRoot, mRoot, 1.12, 1.12, 1.12);
    mTorso.set(mRoot);

    const effWpn = saved.build.weapon || 'long_saber';
    const isLong = effWpn === 'long_saber';
    hqRenderer.drawHQMecha(
      engine, assets, mRoot, mTorso, saved.build, saved.colors,
      {
        wingFlare: 0.16 + Math.sin(time * 2.1) * 0.04,
        plumeSway: Math.sin(time * 3.6) * 0.07,
        armPitch: isLong ? -0.34 : -0.14,
        armYaw: isLong ? -0.22 : -0.08,
        armRoll: isLong ? -0.14 : 0.02,
        wristPitch: isLong ? -0.24 : 0.06,
        wristYaw: isLong ? 0.20 : 0.08,
        weaponOverride: effWpn,
        outHandMat: mHand,
      },
      { element: saved.build.element, time, showHolsters: true }
    );
    hasHand = true;
    elemVfx.emitWeaponAura(mHand, effWpn, saved.build.element, dt);
  }
  elemVfx.step(dt);

  engine.fxReset();
  engine.fxQuad([-2.2, 0.05, -2.2], [2.2, 0.05, -2.2], [2.2, 0.05, 2.2], [-2.2, 0.05, 2.2], 0.01, 0.015, 0.02, 0.62);
  engine.fxFlush(vpMat, 1, false);
  engine.fxReset();
  engine.fxQuad([-4.8, 0.08, -4.8], [4.8, 0.08, -4.8], [4.8, 0.08, 4.8], [-4.8, 0.08, 4.8], 0.22, 0.55, 0.72, 0.28);
  engine.fxFlush(vpMat, 5, true);

  elemVfx.render(engine, vpMat, camRight, camUp, time);
  engine.endSceneAndPost({ pixelate: false, chroma: 0, flash: 0, slowMo: 0, time, bloomScale: 0.36 });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
