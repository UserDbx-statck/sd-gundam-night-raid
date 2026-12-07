// Main Bootstrap: Infinite Chunk-Streaming WebGL 2 HDR Apocalyptic World + Armored Core 3D Hangar + [M] Continent Map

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
// Ground quad follows camera across infinite world; 900x900 span covers horizon completely at 95m+ altitude!
const engine = createGLEngine(glCanvas, 900, 900);
const game = createGame3D(engine, audio);
const hangarUI = createHangarUI(uiOverlay, game);

if (new URLSearchParams(window.location.search).get('sortie') === '1') {
  game.launchFromTitle();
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
  glCanvas.width = pw; glCanvas.height = ph;
  hudCanvas.width = pw; hudCanvas.height = ph;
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

window.addEventListener('keydown', (e) => {
  audio.unlock();

  // Global utility toggles + Dev 7-Mecha Showcase Shortcut (F9 / `)
  if (e.code === 'KeyP' && !e.repeat) { game.togglePixelMode(); return; }
  if (e.code === 'F2' && !e.repeat) { audio.toggleMute(); return; }
  if ((e.code === 'Backquote' || e.code === 'F9') && !e.repeat) {
    e.preventDefault();
    game.devGrantShowcaseKit();
    return;
  }

  // Route to Title / Base Hangar / World Map / KIA UI when not in world
  if (hangarUI.handleKeyDown(e)) return;

  // [M] Opens Fullscreen Apocalyptic Continent Map with Fog of War!
  if (e.code === 'KeyM' && !e.repeat) {
    e.preventDefault();
    game.toggleWorldMap();
    return;
  }

  // ─── OPEN WORLD & COMBAT PURE-KEYBOARD CONTROLS ───
  if (moveKeys[e.code]) { game.input[moveKeys[e.code]] = true; e.preventDefault(); return; }
  if (e.code === 'Space') { game.input.hover = true; e.preventDefault(); }
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyL') { if (!e.repeat) game.input.dashQueued = true; e.preventDefault(); }
  else if (e.code === 'KeyH' || e.code === 'KeyG') { if (!e.repeat) game.input.guardPressed = true; game.input.guardHeld = true; e.preventDefault(); }
  else if (e.code === 'KeyJ') { game.input.fireHeld = true; e.preventDefault(); }
  else if (e.code === 'KeyK') { if (!e.repeat) game.input.meleeQueued = true; }
  else if (e.code === 'KeyE') { if (!e.repeat) game.input.interactQueued = true; }
  else if (e.code === 'KeyU' || e.code === 'KeyQ') { if (!e.repeat) game.input.funnelQueued = true; }
  else if (e.code === 'KeyI' || e.code === 'KeyF') { if (!e.repeat) game.input.spaQueued = true; }
  else if (e.code === 'KeyO' || e.code === 'Tab') { e.preventDefault(); if (!e.repeat) game.cycleTarget(); }
  else if (e.code === 'KeyN') { if (!e.repeat) game.toggleLockOn(); }
  else if (e.code === 'Minus') { game.adjustZoom(0.08); }
  else if (e.code === 'Equal') { game.adjustZoom(-0.08); }
});

window.addEventListener('keyup', (e) => {
  if (moveKeys[e.code]) game.input[moveKeys[e.code]] = false;
  if (e.code === 'Space') game.input.hover = false;
  if (e.code === 'KeyH' || e.code === 'KeyG') game.input.guardHeld = false;
  if (e.code === 'KeyJ') game.input.fireHeld = false;
});

window.addEventListener('blur', () => {
  game.input.up = false; game.input.down = false; game.input.left = false; game.input.right = false;
  game.input.hover = false; game.input.guardHeld = false; game.input.fireHeld = false;
});

window.__NIGHT_RAID__ = game;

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
