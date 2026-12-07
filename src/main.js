// Main Bootstrap: WebGL 2 HDR 3D Scene + Retina Tactical HUD + Translucent 3D Hangar UI + Pure-Keyboard Controls

import { createAudio } from './audio.js';
import { createGLEngine } from './gl-engine.js';
import { createGame3D } from './game3d.js';
import { drawTacticalHud } from './hud.js';
import { createHangarUI } from './hangar-ui.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const uiOverlay = document.getElementById('ui-overlay');
const hctx = hudCanvas.getContext('2d');

const audio = createAudio();
const engine = createGLEngine(glCanvas, 152, 112);
const game = createGame3D(engine, audio);
const hangarUI = createHangarUI(uiOverlay, game);

// Auto-launch straight into Sector 1 combat when sortying from the 3D Modular Customizer Hangar!
if (new URLSearchParams(window.location.search).get('sortie') === '1') {
  game.startNewRun();
}

let cssW = 1280;
let cssH = 720;
let dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  const pw = Math.round(cssW * dpr);
  const ph = Math.round(cssH * dpr);

  glCanvas.width = pw;
  glCanvas.height = ph;
  hudCanvas.width = pw;
  hudCanvas.height = ph;

  engine.resize(pw, ph);
  game.input.viewW = cssW;
  game.input.viewH = cssH;
}

window.addEventListener('resize', resize);
resize();

const moveKeys = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

const breakSlotDigits = {
  Digit1: 'head',
  Digit2: 'arms',
  Digit3: 'legs',
  Digit4: 'backpack',
  Digit5: 'weapon',
};

window.addEventListener('keydown', (e) => {
  audio.unlock();

  // Global utility toggles + Dev Showcase Backdoor (` / F9 = Cycle 3 Ultimate OVERDRIVE Builds, F8 = Unlock All 32 Parts & Free Assembly!)
  if (e.code === 'KeyP' && !e.repeat) { game.togglePixelMode(); return; }
  if (e.code === 'KeyM' && !e.repeat) { audio.toggleMute(); return; }
  if ((e.code === 'Backquote' || e.code === 'F9') && !e.repeat) {
    e.preventDefault();
    game.devCycleUltimateBuild();
    return;
  }
  if (e.code === 'F8' && !e.repeat) {
    e.preventDefault();
    game.devUnlockAllAndOpenArchive();
    return;
  }

  // Route to Hangar / Title / Sector Select / Codex / Victory pure-keyboard UI when not in combat
  if (hangarUI.handleKeyDown(e)) return;

  // ─── COMBAT PURE-KEYBOARD CONTROLS ───
  if (moveKeys[e.code]) {
    game.input[moveKeys[e.code]] = true;
    e.preventDefault();
    return;
  }
  if (breakSlotDigits[e.code]) {
    if (!e.repeat) game.setBreakTargetSlot(breakSlotDigits[e.code]);
    e.preventDefault();
    return;
  }
  if (e.code === 'Space') {
    game.input.hover = true;
    e.preventDefault();
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyL') {
    if (!e.repeat) game.input.dashQueued = true;
    e.preventDefault();
  } else if (e.code === 'KeyH' || e.code === 'KeyG') {
    if (!e.repeat) game.input.guardPressed = true;
    game.input.guardHeld = true;
    e.preventDefault();
  } else if (e.code === 'KeyV') {
    if (!e.repeat) game.cycleBreakTargetSlot();
  } else if (e.code === 'KeyB') {
    if (!e.repeat) game.spawnMABossEncounter();
  } else if (e.code === 'KeyJ') {
    game.input.fireHeld = true;
    e.preventDefault();
  } else if (e.code === 'KeyK' || e.code === 'KeyE') {
    if (!e.repeat) game.input.meleeQueued = true;
  } else if (e.code === 'KeyU' || e.code === 'KeyQ') {
    if (!e.repeat) game.input.funnelQueued = true;
  } else if (e.code === 'KeyI' || e.code === 'KeyF') {
    if (!e.repeat) game.input.spaQueued = true;
  } else if (e.code === 'KeyO' || e.code === 'Tab') {
    e.preventDefault();
    if (!e.repeat) game.cycleTarget();
  } else if (e.code === 'KeyN') {
    if (!e.repeat) game.toggleLockOn();
  } else if (e.code === 'KeyC') {
    if (!e.repeat) game.toggleLockedCam();
  } else if (e.code === 'Minus') {
    game.adjustZoom(0.1);
  } else if (e.code === 'Equal') {
    game.adjustZoom(-0.1);
  } else if (e.code === 'KeyR') {
    if (!e.repeat) game.startNewRun();
  }
});

window.addEventListener('keyup', (e) => {
  if (moveKeys[e.code]) game.input[moveKeys[e.code]] = false;
  if (e.code === 'Space') game.input.hover = false;
  if (e.code === 'KeyH' || e.code === 'KeyG') game.input.guardHeld = false;
  if (e.code === 'KeyJ') game.input.fireHeld = false;
});

window.addEventListener('blur', () => {
  game.input.up = false;
  game.input.down = false;
  game.input.left = false;
  game.input.right = false;
  game.input.hover = false;
  game.input.guardHeld = false;
  game.input.fireHeld = false;
});

// Main 60fps loop
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = (now - last) / 1000;
  last = now;

  game.step(dt);
  game.render();

  hctx.save();
  hctx.scale(dpr, dpr);
  drawTacticalHud(hctx, cssW, cssH, game.getHudData(cssW, cssH));
  hctx.restore();
}
requestAnimationFrame(loop);
