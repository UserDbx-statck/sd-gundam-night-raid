// Agile 3D SD Gundam Night Combat Simulation (WebGL 2 High-End Edition)
//
// Core Agility & Game Feel Pillars:
// 1. Upper-body / lower-body separation: Legs sweep back & bank dynamically into high-speed drifts while
//    upper torso, head, and rifle track targets 360° smoothly!
// 2. Quick Step (Shift): Razor-sharp instant directional dash with 3 cyan hologram afterimages,
//    Boost-Cancel out of ANY attack, and Newtype JUST EVADE bullet-time on close dodges!
// 3. True 3D Aerial Hover (Hold Space): Wings flare wide, vertical verniers lift you right OVER the central rock ridge!
// 4. Beam Rifle (Tap LMB) + Piercing Mega Beam Cannon (Hold LMB > 0.42s) scorching glowing ember trails on the dirt!
// 5. Magnetic 3-Hit Beam Saber Lunge Combo (RMB / E): Curved cyan rush + 3 distinct 3D ribbon saber arcs + Hitstop + Launch!
// 6. 6 Independent 3D Floating Funnels (Q): Detach, orbit enemies in 3D mid-air, fire synchronized laser volleys!
// 7. SPA Full Burst (F): Dramatic wing spread + 12 curling missiles + Funnel salvo + 5-way mega beam fan!
// 8. Telegraphed Enemy Sniper & Boss Red Warning Lasers + Stagger/BREAK system + 2 Agile AI Ally Wingmen!

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ, mat4Invert,
  projectPoint, screenRayToPlaneY, clamp, wrapAngle,
} from './math.js';
import { createSDAssets } from './sd-models.js';

export function createGame3D(engine, audio) {
  const gl = engine.gl;
  const assets = createSDAssets(gl);
  const arenaHalfX = engine.arenaW * 0.5 - 3.5;
  const arenaHalfZ = engine.arenaH * 0.5 - 3.5;

  // Reusable matrices (zero GC churn per frame)
  const projMat = mat4Create();
  const viewMat = mat4Create();
  const vpMat = mat4Create();
  const invVPMat = mat4Create();
  const mRoot = mat4Create();
  const mTorso = mat4Create();
  const mPart = mat4Create();
  const mRock = mat4Create();

  // Camera state: pulled-back wide heroic ~56° bird's-eye night arena camera!
  // Adjustable live with [-] (zoom out) / [=] (zoom in)
  const cam = {
    x: 0,
    z: 2,
    zoom: 1.0,        // 0.75 (closer) .. 1.35 (even wider!)
    baseHeight: 52,
    baseBackZ: 34,
    shakeX: 0,
    shakeZ: 0,
    shakeMag: 0,
    pos: [0, 52, 36],
    lockedCenter: false,
  };

  // Pure-keyboard input state (zero mouse dependency!)
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    hover: false,     // Space held -> true 3D aerial flight!
    viewW: 1280,
    viewH: 720,
    fireHeld: false,  // J held -> tap Beam Rifle, hold Charged Mega Beam!
    chargeT: 0,
    dashQueued: false,
    meleeQueued: false,
    funnelQueued: false,
    spaQueued: false,
  };

  // Lock-on state
  let lockOnEnabled = true; // Hard lock-on active by default (toggleable with N, switch target with O / Tab!)
  let lockSnapT = 0;        // Snappy reticle acquisition animation timer on target switch!

  // Render mode & cinematic timers
  let pixelateMode = false; // Toggleable via [P]: false = Crisp HD Night 3D (Douyin style), true = HD-2D Pixel 3D (4-A style!)
  let time = 0;
  let hitstop = 0;
  let slowMo = 0;
  let slowMoBlend = 0;
  let chroma = 0;
  let screenFlash = 0;
  let wave = 1;
  let waveBannerT = 2.2;
  let kills = 0;
  let combo = 0;
  let comboT = 0;
  let evades = 0;
  let gameOver = false;
  let decalFadeTimer = 0;
  let nextId = 1;

  // Entities
  let player = null;
  let allies = [];
  let enemies = [];
  let projectiles = [];
  let missiles = [];
  let funnels = [];
  let megaBeams = [];   // instant piercing mega beams & sniper beams (fade out over 0.35s)
  let slashes = [];     // 3D curved ribbon beam saber arcs
  let particles = [];   // soft lit dust puffs, fireballs, sparks
  let rings = [];       // expanding glowing 3D shockwave rings
  let ghosts = [];      // 3D cyan hologram afterimages on Quick Step / Melee Rush
  let popups = [];      // world-projected damage & status callouts
  let lights = [];      // up to 24 real-time dynamic 3D point lights!
  let lockedId = -1;

  function makeMech(cfg) {
    return {
      id: nextId++,
      team: cfg.team,
      kind: cfg.kind, // 'gundam' | 'ally' | 'zaku' | 'sniper' | 'boss'
      x: cfg.x,
      y: cfg.y ?? 0.9,
      z: cfg.z,
      vx: 0,
      vy: 0,
      vz: 0,
      prevX: cfg.x,
      prevZ: cfg.z,
      moveYaw: cfg.yaw ?? 0,
      aimYaw: cfg.yaw ?? 0,
      bank: 0,
      pitch: 0,
      wingOpen: 0.25,
      legSweep: 0,
      hp: cfg.hp,
      maxHp: cfg.hp,
      stagger: 0,
      maxStagger: cfg.maxStagger ?? 0,
      brokenT: 0,
      boost: 100,
      maxBoost: 100,
      ammo: 24,
      maxAmmo: 24,
      reloadT: 0,
      funnelCd: 0,
      funnelMaxCd: 6.5,
      spa: 50,
      fireCd: 0,
      dashT: 0,
      dashCd: 0,
      iframeT: 0,
      meleeT: 0,
      meleeDur: 0.2,
      meleeStep: 0,
      meleeWindowT: 0,
      saberGlow: 0,
      flashT: 0,
      stunT: 0,
      telegraphT: 0,      // Sniper / Boss red warning laser timer!
      telegraphMax: 0.85,
      telegraphYaw: 0,
      trackTimer: 0,
      thrusterTrail: [],  // 3D ribbon points for silky thruster contrails!
      aiTimer: 0.6 + Math.random() * 1.4,
      aiStrafe: Math.random() < 0.5 ? 1 : -1,
      scale: cfg.scale ?? 1.0,
      radius: cfg.radius ?? 1.35,
      alive: true,
    };
  }

  function spawnWave(n) {
    wave = n;
    waveBannerT = 2.2;
    enemies = [];

    const pts = [
      { x: 18, z: -22 },
      { x: 32, z: -8 },
      { x: 24, z: 18 },
      { x: -20, z: -24 },
      { x: 34, z: 12 },
    ];
    const zakuCount = Math.min(3, 1 + n);
    for (let i = 0; i < zakuCount; i++) {
      const p = pts[i % pts.length];
      enemies.push(makeMech({
        team: 'enemy',
        kind: 'zaku',
        x: p.x + (Math.random() - 0.5) * 5,
        z: p.z + (Math.random() - 0.5) * 5,
        yaw: Math.PI,
        hp: 360 + (n - 1) * 90,
        scale: 1.02,
        radius: 1.4,
      }));
    }
    // Sniper Dom (telegraphed red laser — super fun to Just-Evade!)
    enemies.push(makeMech({
      team: 'enemy',
      kind: 'sniper',
      x: 36,
      z: -18,
      yaw: -Math.PI * 0.7,
      hp: 320 + (n - 1) * 80,
      scale: 1.06,
      radius: 1.45,
    }));

    // Crimson Ace Boss with Stagger/BREAK gauge!
    const boss = makeMech({
      team: 'enemy',
      kind: 'boss',
      x: 24,
      z: -14,
      y: 1.2,
      yaw: -Math.PI * 0.75,
      hp: 1350 + (n - 1) * 450,
      maxStagger: 100,
      scale: 1.38,
      radius: 1.9,
    });
    enemies.push(boss);
    lockedId = boss.id;
  }

  function reset() {
    engine.clearDecals();
    projectiles = [];
    missiles = [];
    funnels = [];
    megaBeams = [];
    slashes = [];
    particles = [];
    rings = [];
    ghosts = [];
    popups = [];
    kills = 0;
    combo = 0;
    comboT = 0;
    evades = 0;
    hitstop = 0;
    slowMo = 0;
    slowMoBlend = 0;
    chroma = 0;
    screenFlash = 0;
    gameOver = false;

    player = makeMech({
      team: 'player',
      kind: 'gundam',
      x: -20,
      z: 10,
      y: 1.0,
      yaw: 1.1,
      hp: 1000,
      scale: 1.08,
      radius: 1.35,
    });

    allies = [
      makeMech({
        team: 'player',
        kind: 'ally',
        x: -14,
        z: 18,
        y: 1.0,
        yaw: 0.9,
        hp: 900,
        scale: 1.02,
        radius: 1.3,
      }),
    ];

    cam.x = -2;
    cam.z = 2;
    spawnWave(1);
  }

  reset();

  // Helpers
  function addShake(mag, dx = 0, dz = 0) {
    cam.shakeMag = Math.min(2.6, Math.max(cam.shakeMag, mag));
    if (dx || dz) {
      const l = Math.hypot(dx, dz) || 1;
      cam.shakeX += (dx / l) * mag * 0.45;
      cam.shakeZ += (dz / l) * mag * 0.45;
    }
  }

  function addPopup(x, y, z, text, color, big = false) {
    popups.push({
      x: x + (Math.random() - 0.5) * 1.4,
      y: y + 2.4,
      z: z + (Math.random() - 0.5) * 1.4,
      vy: big ? 4.8 : 3.2,
      text,
      color,
      big,
      life: big ? 0.95 : 0.65,
      maxLife: big ? 0.95 : 0.65,
    });
  }

  function addRing(x, y, z, r0, r1, col, dur = 0.32) {
    rings.push({ x, y, z, r0, r1, col, life: dur, maxLife: dur });
  }

  function spawnDust(x, y, z, vx, vz, count = 2, warm = true) {
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'dust',
        x: x + (Math.random() - 0.5) * 1.2,
        y: Math.max(0.25, y + Math.random() * 0.4),
        z: z + (Math.random() - 0.5) * 1.2,
        vx: vx * 0.22 + (Math.random() - 0.5) * 3.5,
        vy: 0.8 + Math.random() * 1.6,
        vz: vz * 0.22 + (Math.random() - 0.5) * 3.5,
        r: warm ? 0.62 : 0.38,
        g: warm ? 0.48 : 0.42,
        b: warm ? 0.34 : 0.48,
        size: 1.0 + Math.random() * 1.1,
        grow: 3.4,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
      });
    }
  }

  function spawnSparks(x, y, z, count, col, speed = 22) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.95);
      particles.push({
        kind: 'spark',
        x, y, z,
        vx: Math.cos(a) * sp,
        vy: 4 + Math.random() * 12,
        vz: Math.sin(a) * sp,
        r: col[0] * 2.2,
        g: col[1] * 2.2,
        b: col[2] * 2.2,
        size: 0.35 + Math.random() * 0.35,
        grow: -0.4,
        life: 0.22 + Math.random() * 0.28,
        maxLife: 0.5,
      });
    }
  }

  function spawnExplosion(x, y, z, big = false) {
    engine.stampScorchBlast(x, z, big ? 4.8 : 2.5, big ? 0.8 : 0.55);
    audio.explosion(big);
    addShake(big ? 1.85 : 0.78);
    if (big) {
      screenFlash = Math.max(screenFlash, 0.35);
      chroma = Math.max(chroma, 0.75);
    }
    addRing(x, Math.max(0.3, y), z, 0.5, big ? 11.5 : 5.2, [2.2, 1.05, 0.32], big ? 0.42 : 0.28);

    // Volumetric fire core puffs
    const puffs = big ? 14 : 7;
    for (let i = 0; i < puffs; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.random() * (big ? 2.2 : 0.9);
      particles.push({
        kind: 'fire',
        x: x + Math.cos(a) * dist,
        y: Math.max(0.5, y + Math.random() * (big ? 2.2 : 0.9)),
        z: z + Math.sin(a) * dist,
        vx: Math.cos(a) * (big ? 8 : 4),
        vy: 2.5 + Math.random() * 4.5,
        vz: Math.sin(a) * (big ? 8 : 4),
        r: 2.4,
        g: 1.05,
        b: 0.24,
        size: (big ? 2.2 : 1.2) + Math.random() * (big ? 1.6 : 0.9),
        grow: big ? 4.8 : 2.6,
        life: (big ? 0.45 : 0.28) + Math.random() * 0.22,
        maxLife: big ? 0.67 : 0.5,
      });
    }
    spawnDust(x, 0.4, z, 0, 0, big ? 10 : 4, true);
    spawnSparks(x, y + 0.8, z, big ? 28 : 11, [1.2, 0.85, 0.32], big ? 30 : 18);
  }

  function resolveRockCollisions(m) {
    for (const c of assets.rocks.colliders) {
      // TRUE 3D VERTICALITY: If hovering above rock peak (`Space`), SOAR RIGHT OVER IT!!
      if (m.y > c.h + 0.15) continue;
      const dx = m.x - c.x;
      const dz = m.z - c.z;
      const minD = c.r + m.radius;
      const d = Math.hypot(dx, dz);
      if (d < minD && d > 0.001) {
        const push = minD - d;
        const nx = dx / d, nz = dz / d;
        m.x += nx * push;
        m.z += nz * push;
        // Slide smoothly along rock cliff face instead of getting stuck
        const vn = m.vx * nx + m.vz * nz;
        if (vn < 0) {
          m.vx -= nx * vn;
          m.vz -= nz * vn;
        }
      }
    }
  }

  function hitsRock(x, y, z) {
    for (const c of assets.rocks.colliders) {
      if (y > c.h) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.r * 0.92) return true;
    }
    return false;
  }

  function getLockedEnemy() {
    if (!lockOnEnabled) return null;
    let e = enemies.find((m) => m.alive && m.id === lockedId);
    if (!e) {
      e = findNearestEnemy(player.x, player.z);
      if (e) {
        lockedId = e.id;
        lockSnapT = 0.25;
      } else {
        lockedId = -1;
      }
    }
    return e || null;
  }

  function findNearestEnemy(x, z) {
    let best = null, bestD = 1e9;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  // Switch lock-on target clockwise / by distance around player (O or Tab)!
  function cycleTarget() {
    const alive = enemies.filter((e) => e.alive);
    if (!alive.length) return;
    if (!lockOnEnabled) {
      lockOnEnabled = true;
      const nearest = findNearestEnemy(player.x, player.z);
      lockedId = nearest ? nearest.id : alive[0].id;
      lockSnapT = 0.30;
      audio.lockBeep();
      return;
    }
    // Sort alive enemies by angle around player so cycling feels visually predictable!
    alive.sort((a, b) => Math.atan2(a.x - player.x, a.z - player.z) - Math.atan2(b.x - player.x, b.z - player.z));
    const idx = alive.findIndex((e) => e.id === lockedId);
    const next = alive[(idx + 1) % alive.length];
    lockedId = next.id;
    lockSnapT = 0.30;
    audio.lockBeep();
  }

  function toggleLockOn() {
    lockOnEnabled = !lockOnEnabled;
    if (lockOnEnabled) {
      const nearest = findNearestEnemy(player.x, player.z);
      lockedId = nearest ? nearest.id : -1;
      lockSnapT = 0.30;
    }
    audio.lockBeep();
    return lockOnEnabled;
  }

  function spawnGhost(m, col = [0.22, 0.92, 1.0]) {
    ghosts.push({
      kind: m.kind,
      x: m.x, y: m.y, z: m.z,
      moveYaw: m.moveYaw,
      aimYaw: m.aimYaw,
      bank: m.bank,
      pitch: m.pitch,
      wingOpen: m.wingOpen,
      legSweep: m.legSweep,
      scale: m.scale,
      col,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  function damageMech(target, dmg, attacker, opts = {}) {
    if (!target.alive) return;
    if (target.iframeT > 0) return;

    const { kx = 0, kz = 0, launchY = 0, staggerDmg = 0, isMelee = false, isCrit = false } = opts;
    const brokenMult = target.brokenT > 0 ? 1.7 : 1.0;
    const finalDmg = Math.round(dmg * brokenMult);

    target.hp -= finalDmg;
    target.flashT = 0.12;
    target.vx += kx;
    target.vz += kz;
    if (launchY > 0) {
      target.vy = Math.max(target.vy, launchY);
      target.stunT = Math.max(target.stunT, 0.35);
    }

    if (attacker && attacker.team === 'player') {
      if (attacker === player) {
        combo++;
        comboT = 2.8;
        player.spa = Math.min(100, player.spa + (isMelee ? 7.5 : 3.2));
      }
      const crit = isCrit || target.brokenT > 0;
      addPopup(
        target.x, target.y, target.z,
        crit ? `${finalDmg}!` : `${finalDmg}`,
        crit ? '#ffd84d' : '#eef6ff',
        crit || isMelee
      );
    } else if (target === player) {
      addShake(1.2, kx, kz);
      chroma = Math.max(chroma, 0.45);
      audio.hitImpact(true);
    }

    // Stagger / BREAK gauge!
    if (target.maxStagger > 0 && target.brokenT <= 0 && staggerDmg > 0) {
      target.stagger += staggerDmg;
      if (target.stagger >= target.maxStagger) {
        target.stagger = target.maxStagger;
        target.brokenT = 5.0;
        target.stunT = 1.4;
        target.telegraphT = 0;
        hitstop = Math.max(hitstop, 0.09);
        slowMo = Math.max(slowMo, 0.45);
        chroma = Math.max(chroma, 0.85);
        screenFlash = Math.max(screenFlash, 0.35);
        addShake(1.9);
        audio.staggerBreak();
        addRing(target.x, target.y + 1.0, target.z, 0.8, 12, [2.5, 2.0, 0.4], 0.45);
        spawnSparks(target.x, target.y + 1.2, target.z, 32, [1.4, 1.15, 0.3], 28);
        addPopup(target.x, target.y + 1.5, target.z, 'STAGGER BREAK!!', '#ffe04a', true);
      }
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      spawnExplosion(target.x, target.y + 0.8, target.z, target.kind === 'boss' || target === player);
      if (target.team === 'enemy') {
        kills++;
        hitstop = Math.max(hitstop, target.kind === 'boss' ? 0.11 : 0.055);
        if (target.id === lockedId) {
          const next = findNearestEnemy(player.x, player.z);
          lockedId = next ? next.id : -1;
        }
      } else if (target === player) {
        gameOver = true;
      }
    }
  }

  // Yaw convention: yaw = atan2(dx, dz) so forward = (sin(yaw), 0, cos(yaw))!
  function fireBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const speed = opts.speed ?? 78;
    const isP = shooter.team === 'player';
    const mx = shooter.x + fx * 1.9;
    const my = shooter.y + 1.15;
    const mz = shooter.z + fz * 1.9;
    projectiles.push({
      team: shooter.team,
      owner: shooter,
      x: mx, y: my, z: mz,
      vx: fx * speed,
      vy: 0,
      vz: fz * speed,
      len: opts.len ?? 4.2,
      width: opts.width ?? 0.32,
      dmg: opts.dmg ?? 62,
      stagger: opts.stagger ?? 8,
      col: opts.col ?? (isP ? [2.2, 0.35, 1.75] : [2.3, 0.95, 0.22]),
      life: 1.0,
    });
    spawnSparks(mx, my, mz, 4, opts.col ?? [1.5, 0.4, 1.2], 12);
    if (shooter === player) {
      audio.beam(opts.pitch ?? 1.0, opts.vol ?? 0.12);
      addShake(opts.shake ?? 0.26, -fx, -fz);
    }
  }

  // Piercing Charged Mega Beam Cannon (or Sniper/Boss heavy beam!)
  function fireMegaBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const range = opts.range ?? 62;
    const width = opts.width ?? 1.5;
    const x0 = shooter.x + fx * 2.0;
    const y0 = shooter.y + 1.15;
    const z0 = shooter.z + fz * 2.0;
    let endDist = range;

    // Stop only at high rock peaks if shooting low
    for (let d = 2; d <= range; d += 1.5) {
      const px = x0 + fx * d, pz = z0 + fz * d;
      if (hitsRock(px, y0, pz)) {
        endDist = d;
        spawnSparks(px, y0, pz, 14, opts.col ?? [1.5, 0.5, 2.0], 20);
        break;
      }
    }
    const x1 = x0 + fx * endDist;
    const z1 = z0 + fz * endDist;

    // Scorch a glowing hot ember line right across the wasteland dirt!
    engine.stampDriftLine(x0, z0, x1, z1, width * 5.2, 0.65, true);

    megaBeams.push({
      x0, y0, z0, x1, y1: y0, z1,
      width,
      col: opts.col ?? [2.4, 0.35, 1.9],
      life: opts.dur ?? 0.34,
      maxLife: opts.dur ?? 0.34,
    });

    // Hit all targets along the piercing beam line!
    const targets = shooter.team === 'player' ? enemies : [player, ...allies];
    for (const t of targets) {
      if (!t || !t.alive) continue;
      // Closest point on segment
      const wx = t.x - x0, wz = t.z - z0;
      const proj = clamp(wx * fx + wz * fz, 0, endDist);
      const cx = x0 + fx * proj, cz = z0 + fz * proj;
      const perp = Math.hypot(t.x - cx, t.z - cz);
      if (perp <= t.radius + width * 0.95) {
        damageMech(t, opts.dmg ?? 240, shooter, {
          kx: fx * 22,
          kz: fz * 22,
          staggerDmg: opts.stagger ?? 30,
          isCrit: true,
        });
        spawnSparks(t.x, t.y + 1.2, t.z, 18, opts.col ?? [1.5, 0.4, 1.6], 24);
      }
    }

    if (shooter === player) {
      audio.megaBeam();
      addShake(1.15, -fx, -fz);
      chroma = Math.max(chroma, 0.48);
      hitstop = Math.max(hitstop, 0.04);
    } else {
      audio.megaBeam();
      addShake(0.8);
    }
  }

  function launchMissiles(shooter, count = 6, isSpa = false) {
    const targets = shooter.team === 'player'
      ? enemies.filter((e) => e.alive)
      : [player, ...allies].filter((m) => m && m.alive);
    if (!targets.length) return;
    audio.missileLaunch();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ang = shooter.aimYaw + side * (1.1 + Math.floor(i / 2) * 0.25) + (Math.random() - 0.5) * 0.2;
      const spd = isSpa ? 28 : 22;
      missiles.push({
        team: shooter.team,
        owner: shooter,
        target: targets[i % targets.length],
        x: shooter.x + Math.sin(ang) * 1.2,
        y: shooter.y + 1.6,
        z: shooter.z + Math.cos(ang) * 1.2,
        vx: Math.sin(ang) * spd,
        vy: 5.5 + Math.random() * 5.0,
        vz: Math.cos(ang) * spd,
        maxSpd: isSpa ? 54 : 44,
        turnRate: isSpa ? 7.8 : 6.2,
        dmg: isSpa ? 110 : 75,
        stagger: isSpa ? 13 : 9,
        trail: [],
        age: 0,
        life: 2.4,
        cyan: isSpa && i % 2 === 0,
      });
    }
  }

  // Deploy 6 Independent 3D Floating Funnels (Bit Staves!) that surround enemies & fire lasers!
  function deployFunnels(shooter, count = 6, isSpa = false) {
    const targets = enemies.filter((e) => e.alive);
    if (!targets.length) return;
    audio.funnelDeploy();
    for (let i = 0; i < count; i++) {
      const tgt = targets[i % targets.length];
      const orbitAngle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const side = i % 2 === 0 ? -1 : 1;
      funnels.push({
        owner: shooter,
        target: tgt,
        x: shooter.x + Math.cos(shooter.aimYaw) * side * 1.5,
        y: shooter.y + 2.0,
        z: shooter.z - Math.sin(shooter.aimYaw) * side * 1.5,
        vx: Math.cos(shooter.aimYaw) * side * 24,
        vy: 6 + (i % 3) * 1.5,
        vz: -Math.sin(shooter.aimYaw) * side * 24,
        yaw: shooter.aimYaw,
        orbitAngle,
        orbitRad: 6.2 + (i % 2) * 1.8,
        orbitHeight: 3.2 + (i % 3) * 1.1,
        shotsLeft: isSpa ? 4 : 3,
        fireT: 0.38 + i * 0.08,
        trail: [],
        life: 4.5,
      });
    }
  }

  // Magnetic High-Speed 3-Hit Beam Saber Rush Combo!
  function triggerMelee(mech) {
    const tgt = getLockedEnemy();
    let aimYaw = mech.aimYaw;
    let dist = 999;
    if (tgt) {
      aimYaw = Math.atan2(tgt.x - mech.x, tgt.z - mech.z);
      dist = Math.hypot(tgt.x - mech.x, tgt.z - mech.z);
    }

    mech.meleeStep = mech.meleeWindowT > 0 ? (mech.meleeStep + 1) % 3 : 0;
    const step = mech.meleeStep;
    mech.aimYaw = aimYaw;
    mech.moveYaw = aimYaw;
    mech.meleeDur = step === 2 ? 0.28 : 0.20;
    mech.meleeT = mech.meleeDur;
    mech.meleeWindowT = 0.68;
    mech.saberGlow = 1.0;

    // Dramatic high-speed curved magnetic rush!
    const fx = Math.sin(aimYaw), fz = Math.cos(aimYaw);
    const rush = dist < 24 ? Math.min(66, 26 + dist * 2.2) : 36;
    mech.vx = fx * rush;
    mech.vz = fz * rush;
    if (tgt && tgt.y > mech.y + 0.5) {
      mech.vy = Math.min(18, (tgt.y - mech.y) * 5.5); // Aerial chase jump!
    } else if (step === 2) {
      mech.vy = 9.0;
    }

    spawnGhost(mech, [0.22, 0.92, 1.0]);
    addRing(mech.x, mech.y + 0.5, mech.z, 0.6, 4.2, [0.4, 1.8, 2.2], 0.22);

    // Spawn blazing 3D curved neon-pink Beam Saber crescent ribbon!
    const heavy = step === 2;
    slashes.push({
      x: mech.x + fx * 1.6,
      y: mech.y + 1.2,
      z: mech.z + fz * 1.6,
      yaw: aimYaw,
      sweepDir: step === 1 ? -1 : 1,
      radius: heavy ? 6.2 : 4.6,
      span: heavy ? 4.8 : 2.6, // 3rd hit is nearly a full 360° spinning slash!
      life: heavy ? 0.26 : 0.18,
      maxLife: heavy ? 0.26 : 0.18,
      heavy,
    });

    audio.saberSlash(step);
    addShake(heavy ? 0.95 : 0.42, fx, fz);

    // Hit detection in generous melee lunge envelope
    const hitRange = heavy ? 8.8 : 7.0;
    let hitAny = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - mech.x, dz = e.z - mech.z;
      const d = Math.hypot(dx, dz);
      if (d > hitRange + e.radius) continue;
      const angDiff = Math.abs(wrapAngle(Math.atan2(dx, dz) - aimYaw));
      if (!heavy && angDiff > 1.35 && d > 2.8) continue;

      hitAny = true;
      const dmg = heavy ? 245 : step === 1 ? 150 : 125;
      const knock = heavy ? 32 : 11;
      damageMech(e, dmg, mech, {
        kx: fx * knock,
        kz: fz * knock,
        launchY: heavy ? 14.5 : 4.5,
        staggerDmg: heavy ? 34 : 16,
        isMelee: true,
        isCrit: heavy,
      });
      spawnSparks(e.x, e.y + 1.2, e.z, heavy ? 26 : 14, [1.8, 0.45, 1.6], heavy ? 28 : 18);
      addRing(e.x, e.y + 1.1, e.z, 0.4, heavy ? 6.2 : 3.2, [2.4, 0.4, 1.8], 0.22);
      engine.stampScorchBlast(e.x, e.z, heavy ? 2.6 : 1.3, 0.5);
    }

    if (hitAny) {
      hitstop = Math.max(hitstop, heavy ? 0.08 : 0.038);
      if (heavy) chroma = Math.max(chroma, 0.65);
      audio.hitImpact(heavy);
      addShake(heavy ? 1.55 : 0.72, fx, fz);
    }
  }

  function triggerSpa(mech) {
    if (mech.spa < 100) return;
    mech.spa = 0;
    mech.iframeT = 0.85;
    mech.boost = mech.maxBoost;
    mech.wingOpen = 1.25;
    slowMo = 0.46;
    chroma = 0.9;
    screenFlash = 0.5;
    audio.spaBurst();
    addShake(1.9);
    addRing(mech.x, mech.y + 1.0, mech.z, 1.0, 18, [0.5, 2.2, 2.5], 0.48);
    addPopup(mech.x, mech.y + 2.2, mech.z, 'SPA · FULL BURST!!', '#6ef7ff', true);

    launchMissiles(mech, 12, true);
    deployFunnels(mech, 6, true);
    const tgt = getLockedEnemy();
    const baseYaw = tgt ? Math.atan2(tgt.x - mech.x, tgt.z - mech.z) : mech.aimYaw;
    for (let i = -2; i <= 2; i++) {
      fireMegaBeam(mech, baseYaw + i * 0.14, {
        dmg: 145,
        stagger: 16,
        width: 0.95,
        col: i % 2 === 0 ? [0.4, 2.3, 2.6] : [2.4, 0.35, 1.9],
        dur: 0.38,
      });
    }
  }

  // Check if dodging right next to an enemy projectile/missile/telegraph -> NEWTYPE JUST EVADE!
  function checkJustEvade(m) {
    let nearDanger = false;
    for (const p of projectiles) {
      if (p.team === 'enemy' && Math.hypot(p.x - m.x, p.z - m.z) < 5.5) { nearDanger = true; break; }
    }
    if (!nearDanger) {
      for (const ms of missiles) {
        if (ms.team === 'enemy' && Math.hypot(ms.x - m.x, ms.z - m.z) < 6.5) { nearDanger = true; break; }
      }
    }
    if (!nearDanger) {
      for (const e of enemies) {
        if (e.alive && e.telegraphT > 0 && e.telegraphT < 0.32) { nearDanger = true; break; }
      }
    }
    if (nearDanger) {
      evades++;
      slowMo = Math.max(slowMo, 0.45);
      chroma = Math.max(chroma, 0.72);
      m.boost = Math.min(m.maxBoost, m.boost + 45);
      m.spa = Math.min(100, m.spa + 18);
      audio.newtypeEvade();
      addRing(m.x, m.y + 1.0, m.z, 0.8, 10.5, [0.45, 2.4, 2.5], 0.38);
      addPopup(m.x, m.y + 2.0, m.z, 'NEWTYPE EVADE!', '#6ef7ff', true);
    }
  }

  function stepPlayer(dt) {
    if (!player.alive) return;

    if (player.fireCd > 0) player.fireCd -= dt;
    if (player.funnelCd > 0) player.funnelCd -= dt;
    if (player.dashT > 0) player.dashT -= dt;
    if (player.dashCd > 0) player.dashCd -= dt;
    if (player.iframeT > 0) player.iframeT -= dt;
    if (player.meleeT > 0) player.meleeT -= dt;
    if (player.meleeWindowT > 0) player.meleeWindowT -= dt;
    if (player.flashT > 0) player.flashT -= dt;
    if (player.saberGlow > 0 && player.meleeT <= 0) player.saberGlow = Math.max(0, player.saberGlow - dt * 4.5);
    if (player.reloadT > 0) {
      player.reloadT -= dt;
      if (player.reloadT <= 0) player.ammo = player.maxAmmo;
    }
    if (lockSnapT > 0) lockSnapT = Math.max(0, lockSnapT - dt);

    const locked = getLockedEnemy();

    // Movement input on XZ ground plane (WASD / Arrow keys)
    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const iLen = Math.hypot(ix, iz);
    if (iLen > 0) { ix /= iLen; iz /= iLen; }

    // Pure-keyboard aim direction:
    // - When locked on: smooth lead-target tracking toward locked enemy (true Gundam hard lock-on!)
    // - When unlocked / no enemy: aim cleanly along movement direction (or hold current facing)
    let targetAimYaw = player.aimYaw;
    if (locked) {
      const dist = Math.hypot(locked.x - player.x, locked.z - player.z);
      const leadT = Math.min(0.28, dist / 88);
      const lx = locked.x + locked.vx * leadT;
      const lz = locked.z + locked.vz * leadT;
      targetAimYaw = Math.atan2(lx - player.x, lz - player.z);
    } else if (iLen > 0) {
      targetAimYaw = Math.atan2(ix, iz);
    }

    // 1. QUICK STEP / BOOST DASH (Shift / L) — Instant razor-sharp directional burst + Boost Cancel + Just Evade!
    if (input.dashQueued) {
      input.dashQueued = false;
      if (player.dashCd <= 0 && player.boost >= 18) {
        player.boost -= 18;
        player.dashT = 0.22;
        player.dashCd = 0.24;
        player.iframeT = 0.28;
        player.meleeT = 0; // Rainbow-Step Boost Cancel!
        const dashYaw = iLen > 0 ? Math.atan2(ix, iz) : player.aimYaw;
        player.moveYaw = dashYaw;
        player.vx = Math.sin(dashYaw) * 58;
        player.vz = Math.cos(dashYaw) * 58;
        audio.boostDash();
        addShake(0.45, -Math.sin(dashYaw), -Math.cos(dashYaw));
        addRing(player.x, player.y + 0.4, player.z, 0.5, 4.8, [0.35, 2.0, 2.5], 0.25);
        spawnDust(player.x, 0.3, player.z, -player.vx, -player.vz, 5, true);
        spawnGhost(player, [0.22, 0.92, 1.0]);
        checkJustEvade(player);
      }
    }

    // 2. MAGNETIC 3-HIT BEAM SABER LUNGE COMBO (K)
    if (input.meleeQueued) {
      input.meleeQueued = false;
      if (player.meleeT <= 0.05) triggerMelee(player);
    }

    // 3. 6 FLOATING 3D FUNNELS (U)
    if (input.funnelQueued) {
      input.funnelQueued = false;
      if (player.funnelCd <= 0) {
        player.funnelCd = player.funnelMaxCd;
        deployFunnels(player, 6, false);
        addShake(0.32);
      }
    }

    // 4. SPA FULL BURST (I)
    if (input.spaQueued) {
      input.spaQueued = false;
      triggerSpa(player);
    }

    // 5. BEAM RIFLE (Tap J) / CHARGED PIERCING MEGA BEAM CANNON (Hold J > 0.42s!)
    if (input.fireHeld && player.meleeT <= 0) {
      if (input.chargeT === 0 && player.fireCd <= 0 && player.reloadT <= 0) {
        player.aimYaw = targetAimYaw;
        fireBeam(player, targetAimYaw + (Math.random() - 0.5) * 0.02, { dmg: 68, stagger: 9 });
        player.fireCd = 0.16;
        player.ammo--;
        if (player.ammo <= 0) player.reloadT = 1.1;
      }
      input.chargeT += dt;
      if (input.chargeT > 0.17 && input.chargeT < 0.36 && player.fireCd <= 0 && player.reloadT <= 0) {
        player.aimYaw = targetAimYaw;
        fireBeam(player, targetAimYaw + (Math.random() - 0.5) * 0.025, { dmg: 68, stagger: 9 });
        player.fireCd = 0.17;
        player.ammo--;
        if (player.ammo <= 0) player.reloadT = 1.1;
      }
    } else {
      if (input.chargeT >= 0.45) {
        player.aimYaw = targetAimYaw;
        fireMegaBeam(player, targetAimYaw, { dmg: 265, stagger: 34, width: 1.55 });
      }
      input.chargeT = 0;
    }

    // 6. HIGH-SPEED BOOST-SKATING & TRUE 3D AERIAL HOVER PHYSICS!
    const hovering = input.hover && player.boost > 4;
    if (hovering) player.boost = Math.max(0, player.boost - 24 * dt);
    else if (player.dashT <= 0) player.boost = Math.min(player.maxBoost, player.boost + 34 * dt);

    const accel = player.dashT > 0 ? 75 : hovering ? 135 : 155;
    const drag = player.dashT > 0 ? 2.5 : 4.4;
    if (player.meleeT <= 0) {
      player.vx += ix * accel * dt;
      player.vz += iz * accel * dt;
    }
    const damp = Math.exp(-drag * dt);
    player.vx *= damp;
    player.vz *= damp;

    // Vertical 3D flight altitude (Space lifts to y=5.6 so you can soar OVER the 4.9-tall rock ridge!)
    const targetY = hovering ? 5.6 : (player.dashT > 0 ? 1.8 : 1.0 + Math.sin(time * 5.2) * 0.16);
    player.vy += ((targetY - player.y) * 26 - player.vy * 6.2) * dt;
    player.y = Math.max(0.7, player.y + player.vy * dt);

    // Smooth upper-body lock-on tracking vs lower-body flight orientation!
    if (player.meleeT <= 0) {
      player.aimYaw = wrapAngle(player.aimYaw + wrapAngle(targetAimYaw - player.aimYaw) * Math.min(1, dt * 18));
    }
    const spd = Math.hypot(player.vx, player.vz);
    if (spd > 3.5) {
      const velYaw = Math.atan2(player.vx, player.vz);
      player.moveYaw = wrapAngle(player.moveYaw + wrapAngle(velYaw - player.moveYaw) * Math.min(1, dt * 12));
    } else {
      player.moveYaw = wrapAngle(player.moveYaw + wrapAngle(player.aimYaw - player.moveYaw) * Math.min(1, dt * 8));
    }

    // Sleek anime mecha lean, pitch, leg sweep & wing flare!
    const fwdDot = (player.vx * Math.sin(player.moveYaw) + player.vz * Math.cos(player.moveYaw)) / 32;
    const latDot = (player.vx * Math.cos(player.aimYaw) - player.vz * Math.sin(player.aimYaw)) / 32;
    player.bank += (clamp(-latDot * 0.52, -0.58, 0.58) - player.bank) * Math.min(1, dt * 12);
    player.pitch += (clamp(fwdDot * 0.42 + (player.meleeT > 0 ? 0.35 : 0), -0.35, 0.55) - player.pitch) * Math.min(1, dt * 12);
    const targetWing = hovering || player.dashT > 0 ? 1.05 : 0.28 + Math.min(0.45, spd / 55);
    player.wingOpen += (targetWing - player.wingOpen) * Math.min(1, dt * 10);
    const targetLeg = clamp(spd / 32 + (hovering ? 0.35 : 0), 0, 0.85);
    player.legSweep += (targetLeg - player.legSweep) * Math.min(1, dt * 10);

    // Integrate & collide
    player.prevX = player.x;
    player.prevZ = player.z;
    player.x = clamp(player.x + player.vx * dt, -arenaHalfX, arenaHalfX);
    player.z = clamp(player.z + player.vz * dt, -arenaHalfZ, arenaHalfZ);
    resolveRockCollisions(player);

    // Twin scorched drift tracks & ochre dust when skating low over the wasteland!
    if (spd > 10 && player.y < 2.6) {
      const rx = Math.cos(player.moveYaw) * 0.65;
      const rz = -Math.sin(player.moveYaw) * 0.65;
      const str = player.dashT > 0 ? 0.55 : 0.28;
      engine.stampDriftLine(player.prevX - rx, player.prevZ - rz, player.x - rx, player.z - rz, 3.4, str);
      engine.stampDriftLine(player.prevX + rx, player.prevZ + rz, player.x + rx, player.z + rz, 3.4, str);

      player.trackTimer -= dt;
      if (player.trackTimer <= 0) {
        player.trackTimer = player.dashT > 0 ? 0.025 : 0.065;
        spawnDust(
          player.x - Math.sin(player.moveYaw) * 1.4,
          0.35,
          player.z - Math.cos(player.moveYaw) * 1.4,
          -player.vx, -player.vz,
          player.dashT > 0 ? 2 : 1,
          true
        );
      }
    }

    // 3D Thruster Ribbon Trail!
    const backX = player.x - Math.sin(player.aimYaw) * 1.1;
    const backZ = player.z - Math.cos(player.aimYaw) * 1.1;
    player.thrusterTrail.push({ x: backX, y: player.y + 1.0, z: backZ, w: player.dashT > 0 ? 0.72 : 0.36 });
    if (player.thrusterTrail.length > 16) player.thrusterTrail.shift();

    if (player.dashT > 0 && Math.random() < 0.55) {
      spawnGhost(player, [0.22, 0.92, 1.0]);
    }
    audio.setThruster(clamp(spd / 45 + (hovering ? 0.45 : 0), 0, 1));
  }

  function stepAllies(dt) {
    for (const a of allies) {
      if (!a.alive) continue;
      if (a.fireCd > 0) a.fireCd -= dt;
      if (a.funnelCd > 0) a.funnelCd -= dt;
      if (a.flashT > 0) a.flashT -= dt;

      const tgt = findNearestEnemy(a.x, a.z);
      a.aiTimer -= dt;
      if (a.aiTimer <= 0) {
        a.aiTimer = 1.4 + Math.random() * 1.4;
        a.aiStrafe = -a.aiStrafe;
      }

      let tx = player.x + 8, tz = player.z + 8;
      if (tgt) {
        const ang = Math.atan2(a.x - tgt.x, a.z - tgt.z) + a.aiStrafe * 0.75;
        tx = tgt.x + Math.sin(ang) * 18;
        tz = tgt.z + Math.cos(ang) * 18;
        const aim = Math.atan2(tgt.x - a.x, tgt.z - a.z);
        a.aimYaw = wrapAngle(a.aimYaw + wrapAngle(aim - a.aimYaw) * Math.min(1, dt * 8));

        if (a.fireCd <= 0 && Math.hypot(tgt.x - a.x, tgt.z - a.z) < 42) {
          fireBeam(a, aim + (Math.random() - 0.5) * 0.08, {
            dmg: 36, stagger: 5, col: [2.4, 1.15, 0.35], vol: 0.05,
          });
          a.fireCd = 0.65 + Math.random() * 0.35;
        }
        if (a.funnelCd <= 0) {
          a.funnelCd = 5.8;
          launchMissiles(a, 4, false);
        }
      }

      const dx = tx - a.x, dz = tz - a.z;
      const d = Math.hypot(dx, dz) || 1;
      a.vx += (dx / d) * (d > 4 ? 72 : 25) * dt;
      a.vz += (dz / d) * (d > 4 ? 72 : 25) * dt;
      const damp = Math.exp(-3.5 * dt);
      a.vx *= damp; a.vz *= damp;

      a.prevX = a.x; a.prevZ = a.z;
      a.x = clamp(a.x + a.vx * dt, -arenaHalfX, arenaHalfX);
      a.z = clamp(a.z + a.vz * dt, -arenaHalfZ, arenaHalfZ);
      resolveRockCollisions(a);
      a.y = 1.0 + Math.sin(time * 4.5 + 1.4) * 0.18;

      const spd = Math.hypot(a.vx, a.vz);
      if (spd > 2) a.moveYaw = wrapAngle(a.moveYaw + wrapAngle(Math.atan2(a.vx, a.vz) - a.moveYaw) * Math.min(1, dt * 8));
      a.wingOpen = 0.55;
      a.legSweep = clamp(spd / 28, 0, 0.6);
      a.pitch = clamp(spd / 45, 0, 0.35);

      if (spd > 9) {
        engine.stampDriftLine(a.prevX, a.prevZ, a.x, a.z, 3.0, 0.25);
        a.trackTimer -= dt;
        if (a.trackTimer <= 0) {
          a.trackTimer = 0.08;
          spawnDust(a.x - Math.sin(a.moveYaw) * 1.2, 0.3, a.z - Math.cos(a.moveYaw) * 1.2, -a.vx, -a.vz, 1, true);
        }
      }
      a.thrusterTrail.push({ x: a.x - Math.sin(a.aimYaw) * 1.0, y: a.y + 1.0, z: a.z - Math.cos(a.aimYaw) * 1.0, w: 0.32 });
      if (a.thrusterTrail.length > 12) a.thrusterTrail.shift();
    }
  }

  function stepEnemies(dt) {
    let anyAlive = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      anyAlive = true;
      if (e.fireCd > 0) e.fireCd -= dt;
      if (e.funnelCd > 0) e.funnelCd -= dt;
      if (e.flashT > 0) e.flashT -= dt;
      if (e.stunT > 0) e.stunT -= dt;
      if (e.brokenT > 0) {
        e.brokenT -= dt;
        if (e.brokenT <= 0) e.stagger = 0;
      } else if (e.stagger > 0) {
        e.stagger = Math.max(0, e.stagger - 4.0 * dt);
      }

      const isBoss = e.kind === 'boss';
      const isSniper = e.kind === 'sniper';
      const floorY = isBoss ? 1.2 : 0.9;
      if (e.y > floorY || e.vy > 0) {
        e.vy -= 36 * dt;
        e.y += e.vy * dt;
        if (e.y < floorY) {
          e.y = floorY;
          if (e.vy < -7) {
            spawnDust(e.x, 0.3, e.z, 0, 0, 5, true);
            engine.stampScorchBlast(e.x, e.z, 1.5, 0.35);
          }
          e.vy = 0;
        }
      }

      const tgt = player.alive ? player : allies[0];
      if (tgt && tgt.alive && e.stunT <= 0 && e.brokenT <= 0) {
        const dx = tgt.x - e.x, dz = tgt.z - e.z;
        const dist = Math.hypot(dx, dz) || 1;
        const aim = Math.atan2(dx, dz);

        // Telegraphed Sniper / Boss Mega-Beam Lock-on!
        if (e.telegraphT > 0) {
          e.telegraphT -= dt;
          // Track slightly early in telegraph, then freeze angle in last 0.25s so player can dodge cleanly!
          if (e.telegraphT > 0.25) {
            e.telegraphYaw = wrapAngle(e.telegraphYaw + wrapAngle(aim - e.telegraphYaw) * Math.min(1, dt * 4.2));
          }
          e.aimYaw = e.telegraphYaw;
          if (e.telegraphT <= 0) {
            fireMegaBeam(e, e.telegraphYaw, {
              dmg: isBoss ? 135 : 95,
              width: isBoss ? 1.7 : 1.0,
              col: isBoss ? [2.6, 0.55, 0.18] : [2.5, 0.22, 0.65],
              dur: 0.35,
            });
          }
        } else {
          e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * (isBoss ? 6.5 : 4.5)));
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiTimer = (isBoss ? 1.1 : 1.8) + Math.random() * 1.2;
            e.aiStrafe = -e.aiStrafe;
            if (isBoss && Math.random() < 0.6) {
              const dashA = aim + e.aiStrafe * 1.2;
              e.vx += Math.sin(dashA) * 38;
              e.vz += Math.cos(dashA) * 38;
              spawnGhost(e, [1.0, 0.22, 0.18]);
              spawnDust(e.x, 0.3, e.z, -e.vx, -e.vz, 4, true);
            }
          }

          const prefer = isSniper ? 34 : isBoss ? 22 : 24;
          const radPush = dist > prefer + 4 ? 1 : dist < prefer - 5 ? -0.85 : 0;
          const spdAcc = isBoss ? 58 : isSniper ? 32 : 40;
          e.vx += (Math.sin(aim) * radPush + Math.cos(aim) * e.aiStrafe * 0.85) * spdAcc * dt;
          e.vz += (Math.cos(aim) * radPush - Math.sin(aim) * e.aiStrafe * 0.85) * spdAcc * dt;

          // Attacks!
          if (e.fireCd <= 0 && dist < 52) {
            if (isSniper) {
              e.telegraphMax = 0.85;
              e.telegraphT = 0.85;
              e.telegraphYaw = aim;
              audio.warnBeep();
              e.fireCd = 3.6 + Math.random() * 1.0;
            } else if (isBoss) {
              if (Math.random() < 0.35) {
                e.telegraphMax = 0.9;
                e.telegraphT = 0.9;
                e.telegraphYaw = aim;
                audio.warnBeep();
                e.fireCd = 2.6;
              } else {
                fireBeam(e, aim - 0.09, { speed: 46, dmg: 38, col: [2.4, 0.65, 0.22], width: 0.42 });
                fireBeam(e, aim + 0.09, { speed: 46, dmg: 38, col: [2.4, 0.65, 0.22], width: 0.42 });
                e.fireCd = 1.25;
              }
            } else {
              fireBeam(e, aim + (Math.random() - 0.5) * 0.14, { speed: 40, dmg: 26, col: [2.3, 0.95, 0.25] });
              e.fireCd = 1.6 + Math.random() * 0.9;
            }
          }
          if (isBoss && e.funnelCd <= 0 && dist < 55) {
            e.funnelCd = 5.4;
            launchMissiles(e, 4, false);
          }
        }
      }

      const damp = Math.exp(-3.8 * dt);
      e.vx *= damp; e.vz *= damp;
      e.prevX = e.x; e.prevZ = e.z;
      e.x = clamp(e.x + e.vx * dt, -arenaHalfX, arenaHalfX);
      e.z = clamp(e.z + e.vz * dt, -arenaHalfZ, arenaHalfZ);
      resolveRockCollisions(e);

      const spd = Math.hypot(e.vx, e.vz);
      if (spd > 2) e.moveYaw = wrapAngle(e.moveYaw + wrapAngle(Math.atan2(e.vx, e.vz) - e.moveYaw) * Math.min(1, dt * 7));
      e.pitch = e.brokenT > 0 ? -0.35 : clamp(spd / 45, 0, 0.3);
      e.legSweep = clamp(spd / 32, 0, 0.55);
      e.wingOpen = isBoss ? 0.55 + Math.min(0.4, spd / 40) : 0.2;

      if (spd > 11) engine.stampDriftLine(e.prevX, e.prevZ, e.x, e.z, 2.8, 0.22);
      if (isBoss) {
        e.thrusterTrail.push({ x: e.x - Math.sin(e.aimYaw) * 1.4, y: e.y + 1.2, z: e.z - Math.cos(e.aimYaw) * 1.4, w: 0.42 });
        if (e.thrusterTrail.length > 10) e.thrusterTrail.shift();
      }
    }

    if (!anyAlive && !gameOver) {
      player.hp = Math.min(player.maxHp, player.hp + 280);
      for (const a of allies) a.hp = Math.min(a.maxHp, a.hp + 280);
      spawnWave(wave + 1);
    }
  }

  function stepProjectilesAndFunnels(dt) {
    // Beams
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.life -= dt;
      if (p.life <= 0 || Math.abs(p.x) > arenaHalfX + 4 || Math.abs(p.z) > arenaHalfZ + 4) {
        projectiles.splice(i, 1); continue;
      }
      if (hitsRock(p.x, p.y, p.z)) {
        spawnSparks(p.x, p.y, p.z, 6, p.col, 15);
        projectiles.splice(i, 1); continue;
      }
      const targets = p.team === 'player' ? enemies : [player, ...allies];
      let hit = false;
      for (const t of targets) {
        if (!t || !t.alive) continue;
        if (Math.hypot(t.x - p.x, t.z - p.z) <= t.radius + 0.65 && Math.abs(t.y + 1.0 - p.y) < 3.5) {
          const sp = Math.hypot(p.vx, p.vz) || 1;
          damageMech(t, p.dmg, p.owner, { kx: (p.vx / sp) * 7, kz: (p.vz / sp) * 7, staggerDmg: p.stagger });
          spawnSparks(p.x, p.y, p.z, 8, p.col, 16);
          if (p.owner === player) audio.hitImpact(false);
          hit = true;
          break;
        }
      }
      if (hit) projectiles.splice(i, 1);
    }

    // Homing curving missiles
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.age += dt; m.life -= dt;
      if (m.target && m.target.alive && m.age > 0.14) {
        const des = Math.atan2(m.target.x - m.x, m.target.z - m.z);
        const cur = Math.atan2(m.vx, m.vz);
        const nextA = cur + clamp(wrapAngle(des - cur), -m.turnRate * dt, m.turnRate * dt);
        const sp = Math.min(m.maxSpd, Math.hypot(m.vx, m.vz) + 46 * dt);
        m.vx = Math.sin(nextA) * sp;
        m.vz = Math.cos(nextA) * sp;
        m.vy += ((m.target.y + 1.1 - m.y) * 5.0 - m.vy * 3.2) * dt;
      } else {
        m.vy -= 9 * dt;
      }
      m.x += m.vx * dt; m.y = Math.max(0.5, m.y + m.vy * dt); m.z += m.vz * dt;
      m.trail.push({ x: m.x, y: m.y, z: m.z });
      if (m.trail.length > 20) m.trail.shift();

      if (m.life <= 0) {
        spawnExplosion(m.x, m.y, m.z, false);
        missiles.splice(i, 1); continue;
      }
      const targets = m.team === 'player' ? enemies : [player, ...allies];
      let hit = false;
      for (const t of targets) {
        if (!t || !t.alive) continue;
        if (Math.hypot(t.x - m.x, t.z - m.z) <= t.radius + 1.0) {
          const sp = Math.hypot(m.vx, m.vz) || 1;
          damageMech(t, m.dmg, m.owner, { kx: (m.vx / sp) * 14, kz: (m.vz / sp) * 14, launchY: 4.5, staggerDmg: m.stagger });
          spawnExplosion(m.x, m.y, m.z, false);
          hit = true;
          break;
        }
      }
      if (hit) missiles.splice(i, 1);
    }

    // 3D Floating Funnels!
    for (let i = funnels.length - 1; i >= 0; i--) {
      const f = funnels[i];
      f.life -= dt;
      if (!f.target || !f.target.alive) {
        f.target = findNearestEnemy(f.x, f.z);
      }

      if (f.shotsLeft > 0 && f.target && f.target.alive) {
        f.orbitAngle += 2.6 * dt;
        const tx = f.target.x + Math.sin(f.orbitAngle) * f.orbitRad;
        const ty = f.target.y + f.orbitHeight;
        const tz = f.target.z + Math.cos(f.orbitAngle) * f.orbitRad;
        f.vx += ((tx - f.x) * 18 - f.vx * 4.5) * dt;
        f.vy += ((ty - f.y) * 14 - f.vy * 4.5) * dt;
        f.vz += ((tz - f.z) * 18 - f.vz * 4.5) * dt;
        f.yaw = Math.atan2(f.target.x - f.x, f.target.z - f.z);

        f.fireT -= dt;
        if (f.fireT <= 0) {
          f.fireT = 0.42;
          f.shotsLeft--;
          // Crisp Funnel Laser Beam!
          const t = f.target;
          megaBeams.push({
            x0: f.x, y0: f.y, z0: f.z,
            x1: t.x, y1: t.y + 1.1, z1: t.z,
            width: 0.42,
            col: [0.35, 2.35, 2.6],
            life: 0.16,
            maxLife: 0.16,
          });
          audio.beam(1.38, 0.06);
          damageMech(t, 48, f.owner, { staggerDmg: 7 });
          spawnSparks(t.x, t.y + 1.1, t.z, 6, [0.4, 2.2, 2.5], 15);
        }
      } else {
        // Return smoothly to player wings!
        const dx = player.x - f.x, dy = player.y + 1.8 - f.y, dz = player.z - f.z;
        f.vx += (dx * 16 - f.vx * 4) * dt;
        f.vy += (dy * 14 - f.vy * 4) * dt;
        f.vz += (dz * 16 - f.vz * 4) * dt;
        f.yaw = Math.atan2(f.vx, f.vz);
        if (Math.hypot(dx, dz) < 2.2) { funnels.splice(i, 1); continue; }
      }

      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      f.trail.push({ x: f.x, y: f.y, z: f.z });
      if (f.trail.length > 12) f.trail.shift();
      if (f.life <= 0) funnels.splice(i, 1);
    }
  }

  function stepEffects(dt) {
    for (let i = megaBeams.length - 1; i >= 0; i--) {
      megaBeams[i].life -= dt;
      if (megaBeams[i].life <= 0) megaBeams.splice(i, 1);
    }
    for (let i = slashes.length - 1; i >= 0; i--) {
      slashes[i].life -= dt;
      if (slashes[i].life <= 0) slashes.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].life -= dt;
      if (rings[i].life <= 0) rings.splice(i, 1);
    }
    for (let i = ghosts.length - 1; i >= 0; i--) {
      ghosts[i].life -= dt;
      if (ghosts[i].life <= 0) ghosts.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size = Math.max(0.08, p.size + p.grow * dt);
      if (p.kind === 'spark') {
        p.vy -= 34 * dt;
        if (p.y < 0.1) { p.y = 0.1; p.vy *= -0.45; p.vx *= 0.7; p.vz *= 0.7; }
      } else {
        p.vx *= Math.exp(-3.0 * dt); p.vz *= Math.exp(-3.0 * dt);
      }
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.life -= dt;
      p.y += p.vy * dt;
      p.vy *= Math.exp(-3.5 * dt);
      if (p.life <= 0) popups.splice(i, 1);
    }
  }

  function stepCamera(rawDt) {
    let tx = 0, tz = 0;
    if (!cam.lockedCenter && player.alive) {
      const locked = getLockedEnemy();
      if (locked) {
        tx = player.x * 0.65 + locked.x * 0.35;
        tz = player.z * 0.65 + locked.z * 0.35;
      } else {
        tx = player.x * 0.85;
        tz = player.z * 0.85;
      }
    }
    tx = clamp(tx, -28, 28);
    tz = clamp(tz, -18, 20);
    cam.x += (tx - cam.x) * Math.min(1, rawDt * 4.5);
    cam.z += (tz - cam.z) * Math.min(1, rawDt * 4.5);

    if (cam.shakeMag > 0.02) {
      cam.shakeX = (Math.random() - 0.5) * 2 * cam.shakeMag;
      cam.shakeZ = (Math.random() - 0.5) * 2 * cam.shakeMag;
      cam.shakeMag *= Math.exp(-15 * rawDt);
    } else {
      cam.shakeX = 0; cam.shakeZ = 0; cam.shakeMag = 0;
    }

    const aspect = input.viewW / Math.max(1, input.viewH);
    const camH = cam.baseHeight * cam.zoom;
    const camB = cam.baseBackZ * cam.zoom;
    mat4Perspective(projMat, (40 * Math.PI) / 180, aspect, 1.0, 220.0);
    cam.pos = [cam.x + cam.shakeX, camH, cam.z + camB + cam.shakeZ];
    mat4LookAt(viewMat, cam.pos[0], cam.pos[1], cam.pos[2], cam.x + cam.shakeX, 0, cam.z + cam.shakeZ, 0, 1, 0);
    mat4Multiply(vpMat, projMat, viewMat);
    mat4Invert(invVPMat, vpMat);
  }

  function step(rawDt) {
    const dt0 = Math.min(0.05, Math.max(0.001, rawDt));
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt0 * 2.8);
    if (chroma > 0) chroma = Math.max(0, chroma - dt0 * 3.2);
    if (waveBannerT > 0) waveBannerT = Math.max(0, waveBannerT - dt0);

    // Cool down glowing beam embers on the ground decal texture periodically
    decalFadeTimer += dt0;
    if (decalFadeTimer > 0.12) {
      decalFadeTimer = 0;
      engine.fadeDecalEmbers();
    }

    if (hitstop > 0) {
      hitstop -= dt0;
      stepCamera(dt0);
      return;
    }

    let timeScale = 1.0;
    if (slowMo > 0) {
      slowMo -= dt0;
      timeScale = 0.24;
      slowMoBlend += (1 - slowMoBlend) * Math.min(1, dt0 * 14);
    } else {
      slowMoBlend *= Math.exp(-8 * dt0);
    }

    const dt = dt0 * timeScale;
    time += dt;
    if (comboT > 0) {
      comboT -= dt0;
      if (comboT <= 0) combo = 0;
    }

    stepPlayer(dt);
    stepAllies(dt);
    stepEnemies(dt);
    stepProjectilesAndFunnels(dt);
    stepEffects(dt);
    stepCamera(dt0);
  }

  // ─── 3D RENDERING ──────────────────────────────────────────────────────────

  function collectLights() {
    lights.length = 0;
    const addL = (x, y, z, r, cr, cg, cb, intensity) => {
      if (lights.length >= 24) return;
      lights.push({ x, y, z, r, cr, cg, cb, intensity });
    };

    // Hero cyan-white engine pool lighting up cracked night earth!
    if (player.alive) {
      const bx = player.x - Math.sin(player.aimYaw) * 1.6;
      const bz = player.z - Math.cos(player.aimYaw) * 1.6;
      const boost = player.dashT > 0 ? 1.85 : 1.15;
      addL(bx, player.y + 0.9, bz, player.dashT > 0 ? 18 : 13.5, 0.24, 0.85, 1.0, boost);
      if (input.chargeT > 0.3) {
        const mx = player.x + Math.sin(player.aimYaw) * 2.0;
        const mz = player.z + Math.cos(player.aimYaw) * 2.0;
        addL(mx, player.y + 1.2, mz, 9, 1.0, 0.30, 0.88, 1.2);
      }
    }
    // Ally amber-gold engine pool!
    for (const a of allies) {
      if (!a.alive) continue;
      addL(a.x - Math.sin(a.aimYaw) * 1.4, a.y + 0.9, a.z - Math.cos(a.aimYaw) * 1.4, 12.5, 1.0, 0.58, 0.16, 1.10);
    }
    // Boss crimson glow
    for (const e of enemies) {
      if (e.alive && e.kind === 'boss') {
        addL(e.x, e.y + 1.4, e.z, 13, 1.0, 0.30, 0.16, 1.2);
      }
    }
    // Melee neon-pink saber arcs!
    for (const s of slashes) {
      const k = s.life / s.maxLife;
      addL(s.x, s.y + 0.5, s.z, s.heavy ? 18 : 13, 1.0, 0.25, 0.82, k * 2.4);
    }
    // Mega beams
    for (const b of megaBeams) {
      const k = b.life / b.maxLife;
      addL((b.x0 + b.x1) * 0.5, 1.5, (b.z0 + b.z1) * 0.5, 18, b.col[0] * 0.5, b.col[1] * 0.5, b.col[2] * 0.5, k * 1.8);
    }
    // Explosions illuminating dark rocks & dust!
    let fireC = 0;
    for (const p of particles) {
      if (p.kind !== 'fire' || fireC >= 6) continue;
      const k = p.life / p.maxLife;
      addL(p.x, p.y + 1.0, p.z, 16, 1.0, 0.55, 0.15, k * 1.9);
      fireC++;
    }
    // Bright beams
    for (let i = 0; i < projectiles.length && lights.length < 22; i++) {
      const p = projectiles[i];
      addL(p.x, p.y, p.z, 8.5, p.col[0] * 0.45, p.col[1] * 0.45, p.col[2] * 0.45, 0.95);
    }
    engine.setLights(lights);
  }

  // Draw one fully articulated 3D Q-version SD mech (or hologram ghost)!
  function drawArticulatedMech(m, isGhost = false, ghostCol = null, ghostAlpha = 1) {
    const model = assets[m.kind] || assets.gundam;
    const outline = isGhost ? 0 : (pixelateMode ? 0.055 : 0.032);
    const drawOpts = isGhost
      ? { tint: ghostCol, alpha: ghostAlpha, outline: 0 }
      : { flash: m.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline };

    // Root transform (world position + lower body moveYaw + bank + pitch + scale)
    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, m.x, m.y + 0.78 * m.scale, m.z);
    mat4RotateY(mRoot, mRoot, m.moveYaw);
    mat4RotateZ(mRoot, mRoot, m.bank);
    mat4RotateX(mRoot, mRoot, m.pitch);
    mat4Scale(mRoot, mRoot, m.scale, m.scale, m.scale);

    // 1. Lower waist & skirts
    engine.drawMesh(model.lower, mRoot, drawOpts);

    // 2. Articulated Left & Right Legs (kick back sleekly in flight!)
    const swingL = -m.legSweep * 0.75 + Math.sin(time * 8) * 0.06;
    const swingR = -m.legSweep * 0.55 - Math.sin(time * 8) * 0.06;
    mat4Translate(mPart, mRoot, 0.24, -0.05, 0);
    mat4RotateX(mPart, mPart, swingL);
    engine.drawMesh(model.legL, mPart, drawOpts);

    mat4Translate(mPart, mRoot, -0.24, -0.05, 0);
    mat4RotateX(mPart, mPart, swingR);
    engine.drawMesh(model.legR, mPart, drawOpts);

    // 3. Upper Torso + Oversized SD Head (rotates independently toward aimYaw!!)
    const torsoTwist = wrapAngle(m.aimYaw - m.moveYaw);
    mat4RotateY(mTorso, mRoot, torsoTwist);
    engine.drawMesh(model.torso, mTorso, drawOpts);

    // 4. Articulated Wing Binders (spread wide during Boost / Aerial Hover / SPA!)
    const wingAngle = m.wingOpen * 0.55;
    mat4Translate(mPart, mTorso, 0.34, 0.46, -0.44);
    mat4RotateY(mPart, mPart, -wingAngle * 0.5);
    mat4RotateZ(mPart, mPart, wingAngle * 0.4);
    engine.drawMesh(model.wingL, mPart, drawOpts);

    mat4Translate(mPart, mTorso, -0.34, 0.46, -0.44);
    mat4RotateY(mPart, mPart, wingAngle * 0.5);
    mat4RotateZ(mPart, mPart, -wingAngle * 0.4);
    engine.drawMesh(model.wingR, mPart, drawOpts);

    // 5. Left Shield Arm
    mat4Translate(mPart, mTorso, 0.64, 0.52, 0);
    mat4RotateY(mPart, mPart, 0.22);
    engine.drawMesh(model.shieldArm, mPart, drawOpts);

    // 6. Right Weapon Arm + Ignitable 3D Beam Saber!
    let armYaw = 0;
    let armPitch = 0;
    if (m.meleeT > 0) {
      const u = 1 - m.meleeT / Math.max(0.01, m.meleeDur);
      const dir = m.meleeStep === 1 ? -1 : 1;
      armYaw = (-1.5 + u * 3.1) * dir;
      armPitch = -0.35 + u * 0.5;
    }
    mat4Translate(mPart, mTorso, -0.64, 0.52, 0);
    mat4RotateY(mPart, mPart, armYaw);
    mat4RotateX(mPart, mPart, armPitch);
    engine.drawMesh(model.weaponArm, mPart, drawOpts);

    if (!isGhost && m.saberGlow > 0.05) {
      mat4Translate(mPart, mPart, -0.10, -0.22, 0.42);
      mat4Scale(mPart, mPart, 1, 1, m.saberGlow);
      engine.drawMesh(model.saberBlade, mPart, { flash: 0, alpha: 1, outline: 0 });
    }

    // 7. Animated Glowing Jet Thruster Cones on Backpack!
    if (!isGhost) {
      const spd = Math.hypot(m.vx, m.vz);
      const jetLen = (m.dashT > 0 ? 2.4 : 0.85 + Math.min(1.1, spd / 36)) * (0.85 + Math.random() * 0.3);
      const coneMesh = m.kind === 'gundam' ? assets.thrusterCyan : m.kind === 'ally' ? assets.thrusterAmber : assets.thrusterRed;
      for (const sx of [-0.22, 0.22]) {
        mat4Translate(mPart, mTorso, sx, 0.20, -0.62);
        mat4RotateX(mPart, mPart, -0.28);
        mat4Scale(mPart, mPart, m.dashT > 0 ? 1.35 : 0.95, m.dashT > 0 ? 1.35 : 0.95, jetLen);
        engine.drawMesh(coneMesh, mPart, { flash: 0, alpha: 0.92, outline: 0 });
      }
    }
  }

  // Build camera-facing billboard quad on XZ/camera basis
  function pushBillboard(x, y, z, size, r, g, b, a) {
    // Camera right is (1, 0, 0); camera up is approximately (0, 0.42, -0.90) for steep 65° view!
    const rx = size * 0.5;
    const uy = size * 0.24;
    const uz = -size * 0.44;
    engine.fxQuad(
      [x - rx, y - uy, z - uz],
      [x + rx, y - uy, z - uz],
      [x + rx, y + uy, z + uz],
      [x - rx, y + uy, z + uz],
      r, g, b, a
    );
  }

  // Build flat horizontal quad at altitude y (for ground shadows & shockwave rings!)
  function pushGroundQuad(x, y, z, rad, r, g, b, a) {
    engine.fxQuad(
      [x - rad, y, z - rad],
      [x + rad, y, z - rad],
      [x + rad, y, z + rad],
      [x - rad, y, z + rad],
      r, g, b, a
    );
  }

  // Build 3D ribbon segment between two points (faces upward toward steep camera!)
  function pushRibbon(points, r, g, b, baseAlpha, baseWidth) {
    if (points.length < 2) return;
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1], p1 = points[i];
      const dx = p1.x - p0.x, dz = p1.z - p0.z;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      const t0 = (i - 1) / (points.length - 1);
      const t1 = i / (points.length - 1);
      const w0 = (p0.w ?? baseWidth) * t0;
      const w1 = (p1.w ?? baseWidth) * t1;
      const a = baseAlpha * t1;
      engine.fxQuad(
        [p0.x - nx * w0, p0.y, p0.z - nz * w0],
        [p1.x - nx * w1, p1.y, p1.z - nz * w1],
        [p1.x + nx * w1, p1.y, p1.z + nz * w1],
        [p0.x + nx * w0, p0.y, p0.z + nz * w0],
        r, g, b, a
      );
    }
  }

  function pushBeamQuad(x0, y0, z0, x1, y1, z1, width, r, g, b, a) {
    const dx = x1 - x0, dz = z1 - z0;
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width * 0.5;
    const nz = (dx / l) * width * 0.5;
    engine.fxQuad(
      [x0 - nx, y0, z0 - nz],
      [x1 - nx, y1, z1 - nz],
      [x1 + nx, y1, z1 + nz],
      [x0 + nx, y0, z0 + nz],
      r, g, b, a
    );
  }

  function render() {
    collectLights();
    engine.beginScene(vpMat, cam.pos);

    // 1. High-res Normal-Mapped Night Wasteland + Persistent Scorched Tracks
    engine.drawTerrain();

    // 2. Solid 3D Meshes: Central Basalt Rock Ridge + Articulated 3D SD Mechs + 3D Funnels
    engine.beginMeshes();
    mat4Identity(mRock);
    engine.drawMesh(assets.rocks.mesh, mRock, { outline: 0 });

    const allMechs = [];
    if (player.alive) allMechs.push(player);
    for (const a of allies) if (a.alive) allMechs.push(a);
    for (const e of enemies) if (e.alive) allMechs.push(e);
    for (const m of allMechs) drawArticulatedMech(m, false);

    // 3D Floating Funnels!
    for (const f of funnels) {
      mat4Identity(mPart);
      mat4Translate(mPart, mPart, f.x, f.y, f.z);
      mat4RotateY(mPart, mPart, f.yaw);
      engine.drawMesh(assets.funnel, mPart, { outline: 0.025 });
    }

    // 3D Hologram Cyan/Red Afterimages!
    for (const g of ghosts) {
      drawArticulatedMech(g, true, g.col, (g.life / g.maxLife) * 0.45);
    }

    // 3. Soft Ground Shadows beneath every hovering SD mech (shows true 3D aerial altitude when pressing Space!)
    engine.fxReset();
    for (const m of allMechs) {
      const altShrink = Math.max(0.45, 1.0 - m.y * 0.08);
      const rad = 1.65 * m.scale * altShrink;
      pushGroundQuad(m.x, 0.06, m.z, rad, 0.01, 0.02, 0.03, 0.62 * altShrink);
    }
    engine.fxFlush(vpMat, 1, false);

    // 4. Soft Lit Volumetric Ochre Dust & Smoke Puffs (absorb nearby dynamic point lights!!)
    engine.fxReset();
    for (const p of particles) {
      if (p.kind !== 'dust') continue;
      const k = p.life / p.maxLife;
      let r = p.r * 0.32, g = p.g * 0.34, b = p.b * 0.40;
      // Dynamically illuminate dust clouds from nearby cyan thrusters & fiery explosions!
      for (let i = 0; i < lights.length; i++) {
        const L = lights[i];
        const d = Math.hypot(p.x - L.x, p.z - L.z);
        if (d < L.r) {
          const att = Math.pow(1 - d / L.r, 1.8) * L.intensity * 0.65;
          r += L.cr * att; g += L.cg * att; b += L.cb * att;
        }
      }
      pushBillboard(p.x, p.y, p.z, p.size, r, g, b, k * 0.58);
    }
    engine.fxFlush(vpMat, 1, false);

    // 5. Additive Glowing 3D Ribbons: Thruster Contrails, Missile Smoke, Funnel Trails, Beams, Saber Arcs, Sniper Warnings!
    engine.fxReset();

    // Thruster ribbons
    if (player.alive) pushRibbon(player.thrusterTrail, 0.35, 1.6, 2.2, 0.62, 0.42);
    for (const a of allies) if (a.alive) pushRibbon(a.thrusterTrail, 2.1, 1.1, 0.28, 0.55, 0.35);
    for (const e of enemies) if (e.alive && e.kind === 'boss') pushRibbon(e.thrusterTrail, 2.2, 0.35, 0.2, 0.5, 0.42);

    // Curling white/cyan missile smoke ribbons!
    for (const ms of missiles) {
      if (ms.cyan) pushRibbon(ms.trail, 0.45, 2.0, 2.5, 0.85, 0.48);
      else pushRibbon(ms.trail, 1.05, 1.08, 1.15, 0.72, 0.42);
    }
    // Funnel light ribbons
    for (const f of funnels) pushRibbon(f.trail, 0.35, 1.9, 2.4, 0.75, 0.25);

    // Glowing plasma beam projectiles (outer colored halo + white-hot core!)
    for (const p of projectiles) {
      const sp = Math.hypot(p.vx, p.vz) || 1;
      const bx = p.x - (p.vx / sp) * p.len;
      const bz = p.z - (p.vz / sp) * p.len;
      pushBeamQuad(bx, p.y, bz, p.x, p.y, p.z, p.width * 2.2, p.col[0], p.col[1], p.col[2], 0.9);
      pushBeamQuad(bx, p.y + 0.05, bz, p.x, p.y + 0.05, p.z, p.width * 0.75, 2.8, 2.6, 2.8, 1.0);
    }

    // Piercing Mega Beams & Funnel Lasers!
    for (const b of megaBeams) {
      const k = b.life / b.maxLife;
      pushBeamQuad(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.width * (0.6 + 0.7 * k), b.col[0], b.col[1], b.col[2], k);
      pushBeamQuad(b.x0, b.y0 + 0.06, b.z0, b.x1, b.y1 + 0.06, b.z1, b.width * 0.38 * k, 3.0, 2.9, 3.0, k);
    }

    // Enemy Sniper & Boss Red Telegraph Warning Laser Sightlines!
    for (const e of enemies) {
      if (!e.alive || e.telegraphT <= 0) continue;
      const blink = 0.55 + 0.45 * Math.sin(time * 38);
      const urgency = 1.0 - e.telegraphT / e.telegraphMax;
      const x0 = e.x + Math.sin(e.telegraphYaw) * 1.8;
      const z0 = e.z + Math.cos(e.telegraphYaw) * 1.8;
      const x1 = x0 + Math.sin(e.telegraphYaw) * 56;
      const z1 = z0 + Math.cos(e.telegraphYaw) * 56;
      pushBeamQuad(x0, e.y + 1.1, z0, x1, e.y + 1.1, z1, 0.22 + urgency * 0.22, 2.5, 0.18, 0.14, 0.55 * blink + 0.35 * urgency);
    }

    // 3D Curved Neon-Pink Beam Saber Crescent Ribbon Arcs!
    for (const s of slashes) {
      const u = 1 - s.life / s.maxLife;
      const alpha = (1 - u * u) * 0.95;
      const segs = 22;
      const a0 = s.yaw - s.span * 0.5 * s.sweepDir;
      const a1 = s.yaw + s.span * 0.5 * s.sweepDir;
      const rad = s.radius * (0.85 + 0.22 * u);
      const ptsOuter = [];
      const ptsCore = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = a0 + (a1 - a0) * t;
        const taper = Math.sin(t * Math.PI);
        const px = s.x + Math.sin(a) * rad;
        const pz = s.z + Math.cos(a) * rad;
        ptsOuter.push({ x: px, y: s.y, z: pz, w: (s.heavy ? 1.85 : 1.25) * taper });
        ptsCore.push({ x: px, y: s.y + 0.08, z: pz, w: (s.heavy ? 0.65 : 0.45) * taper });
      }
      pushRibbon(ptsOuter, 2.5, 0.25, 1.85, alpha, 1.2);
      pushRibbon(ptsCore, 3.0, 2.7, 3.0, alpha, 0.5);
    }
    engine.fxFlush(vpMat, 0, true);

    // 6. Additive Glowing Fireballs & Bright Sparks
    engine.fxReset();
    for (const p of particles) {
      if (p.kind === 'dust') continue;
      const k = p.life / p.maxLife;
      if (p.kind === 'fire') {
        pushBillboard(p.x, p.y, p.z, p.size * 1.4, p.r * k, p.g * k * k, p.b * k * k, k * 0.92);
      } else {
        pushBillboard(p.x, p.y, p.z, p.size, p.r, p.g, p.b, k);
      }
    }
    // Player Charge-Up Muzzle Orb (when holding LMB > 0.25s!)
    if (player.alive && input.chargeT > 0.22) {
      const ch = clamp((input.chargeT - 0.22) / 0.25, 0, 1);
      const mx = player.x + Math.sin(player.aimYaw) * 2.1;
      const mz = player.z + Math.cos(player.aimYaw) * 2.1;
      pushBillboard(mx, player.y + 1.15, mz, 0.9 + ch * 1.6, 2.4, 0.55 + ch * 1.6, 2.4, 0.9);
    }
    engine.fxFlush(vpMat, 1, true);

    // 7. Expanding Glowing 3D Shockwave Rings!
    engine.fxReset();
    for (const r of rings) {
      const u = 1 - r.life / r.maxLife;
      const rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
      pushGroundQuad(r.x, r.y, r.z, rad, r.col[0], r.col[1], r.col[2], (1 - u) * 0.85);
    }
    engine.fxFlush(vpMat, 2, true);

    // 8. HDR Gaussian Bloom + ACES Filmic Tone Mapping + Optional HD-2D Pixelate Composite!
    engine.endSceneAndPost({
      pixelate: pixelateMode,
      chroma,
      flash: screenFlash,
      slowMo: slowMoBlend,
      time,
    });
  }

  function getHudData(w, h) {
    const locked = getLockedEnemy();
    const playerScreen = player.alive
      ? projectPoint(vpMat, player.x, player.y + 1.1, player.z, w, h)
      : null;

    let lockScreen = null;
    const otherEnemyMarkers = [];
    const kindNames = { zaku: 'ZAKU II', sniper: 'DOM SNIPER', boss: 'CRIMSON ACE' };

    for (const e of enemies) {
      if (!e.alive) continue;
      const p = projectPoint(vpMat, e.x, e.y + 1.2, e.z, w, h);
      if (!p) continue;
      if (locked && e.id === locked.id) {
        lockScreen = {
          x: p.x,
          y: p.y,
          dist: Math.round(Math.hypot(e.x - player.x, e.z - player.z) * 1.8),
          isBoss: e.kind === 'boss',
          broken: e.brokenT > 0,
          hpRatio: e.hp / e.maxHp,
          name: kindNames[e.kind] || 'ENEMY MS',
          snap: lockSnapT / 0.30,
        };
      } else {
        otherEnemyMarkers.push({
          x: p.x,
          y: p.y,
          hpRatio: e.hp / e.maxHp,
          isBoss: e.kind === 'boss',
        });
      }
    }

    const boss = enemies.find((e) => e.alive && e.kind === 'boss') || null;
    const screenPopups = [];
    for (const p of popups) {
      const sp = projectPoint(vpMat, p.x, p.y, p.z, w, h);
      if (sp) {
        screenPopups.push({
          x: sp.x, y: sp.y,
          text: p.text, color: p.color, big: p.big,
          alpha: clamp(p.life / (p.maxLife * 0.45), 0, 1),
        });
      }
    }

    return {
      time,
      wave,
      waveBannerT,
      kills,
      combo,
      comboT,
      evades,
      gameOver,
      pixelateMode,
      lockOnEnabled,
      chargeRatio: input.chargeT > 0.22 ? clamp((input.chargeT - 0.22) / 0.23, 0, 1) : 0,
      playerScreen,
      lockScreen,
      otherEnemyMarkers,
      player: {
        hp: player.hp, maxHp: player.maxHp,
        boost: player.boost, maxBoost: player.maxBoost,
        ammo: player.ammo, maxAmmo: player.maxAmmo,
        reloadT: player.reloadT,
        funnelCd: player.funnelCd, funnelMaxCd: player.funnelMaxCd,
        spa: player.spa,
        altitude: Math.round((player.y - 0.8) * 10),
      },
      allies: allies.map((a) => ({ hp: a.hp, maxHp: a.maxHp, alive: a.alive })),
      boss: boss ? {
        hp: boss.hp, maxHp: boss.maxHp,
        stagger: boss.stagger, maxStagger: boss.maxStagger,
        brokenT: boss.brokenT,
      } : null,
      popups: screenPopups,
    };
  }

  return {
    input,
    step,
    render,
    reset,
    cycleTarget,
    toggleLockOn,
    getHudData,
    togglePixelMode() { pixelateMode = !pixelateMode; return pixelateMode; },
    toggleLockedCam() { cam.lockedCenter = !cam.lockedCenter; return cam.lockedCenter; },
    adjustZoom(delta) { cam.zoom = clamp(cam.zoom + delta, 0.72, 1.45); return cam.zoom; },
  };
}
