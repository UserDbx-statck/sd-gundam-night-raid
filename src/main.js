// Main Bootstrap: WebGL 2 HDR 3D Scene + Crisp Translucent Tactical HUD + Pure-Keyboard Controls

import { createAudio } from './audio.js';
import { createGLEngine } from './gl-engine.js';
import { createGame3D } from './game3d.js';
import { drawTacticalHud } from './hud.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hctx = hudCanvas.getContext('2d');

const audio = createAudio();
const engine = createGLEngine(glCanvas, 152, 112);
const game = createGame3D(engine, audio);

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

// Pure-Keyboard Two-Handed Gundam Arcade Layout (Zero Mouse Required!)
// Left hand:  WASD / Arrows (Move/Drift), Shift (Quick Step / Evade), Space (Hold to Aerial Hover)
// Right hand: J (Tap Beam / Hold Mega Beam), K (Magnetic 3-Hit Saber), L (Alt Quick Step),
//             U (6 Floating Funnels), I (SPA Full Burst), O / Tab (Switch Lock-On), N (Toggle Lock-On)
const moveKeys = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (moveKeys[e.code]) {
    game.input[moveKeys[e.code]] = true;
    e.preventDefault();
    return;
  }
  if (e.code === 'Space') {
    game.input.hover = true;
    e.preventDefault();
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyL') {
    if (!e.repeat) game.input.dashQueued = true;
    e.preventDefault();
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
  } else if (e.code === 'KeyP') {
    if (!e.repeat) game.togglePixelMode();
  } else if (e.code === 'KeyC') {
    if (!e.repeat) game.toggleLockedCam();
  } else if (e.code === 'KeyM') {
    if (!e.repeat) audio.toggleMute();
  } else if (e.code === 'Minus') {
    game.adjustZoom(0.1);
  } else if (e.code === 'Equal') {
    game.adjustZoom(-0.1);
  } else if (e.code === 'KeyR') {
    if (!e.repeat) game.reset();
  }
});

window.addEventListener('keyup', (e) => {
  if (moveKeys[e.code]) game.input[moveKeys[e.code]] = false;
  if (e.code === 'Space') game.input.hover = false;
  if (e.code === 'KeyJ') game.input.fireHeld = false;
});

// Clear stuck keys if window loses focus
window.addEventListener('blur', () => {
  game.input.up = false;
  game.input.down = false;
  game.input.left = false;
  game.input.right = false;
  game.input.hover = false;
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
