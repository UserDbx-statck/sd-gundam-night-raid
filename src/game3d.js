// SD GUNDAM NIGHT RAID — 1200m×1200m Open-World Hardcore Extraction & Base Raid Engine
//
// Core Architecture:
// - Continuous 1200x1200 dark night wasteland with Inverted 4-Ring Danger Zones (Outer Bases -> Center Boss)
// - Seamless 3-State Damped Camera (Zero Scene Cuts!):
//     EXPLORE (~95m altitude panoramic cruise) <-> COMBAT (~48m close-up + glowing Tactical Engagement Ring) <-> BASE_HANGAR (3D Helipad orbit)
// - Real .glb Cross-Kit Modular Mecha Assembly (Base Frame x Crimson Lu Bu x Gold Wing + 7 Paint Schemes + Live Ion FX)
// - Hardcore Extraction Loop: Field Loot Pillars -> On-Board Cargo Bay -> Auto-Bank at Player Base Safe Dome
// - Extreme Hardcore Death: Drops 100% Cargo + 1~2 Random Equipped Non-Base Parts into timed Wreckage Beacon (corpse-run!)
// - Symmetrical BaseState for Player Base & 3 Raidable AI Rival Bases (Shield Dome, Rotating Auto-Laser Turrets, .glb Garrison AI, Loot Vault)

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ, mat4Invert,
  projectPoint, clamp, wrapAngle,
} from './math.js';
import { createSDAssets } from './sd-models.js';
import { createWorldMeshes } from './world-meshes.js';
import {
  createModularMechaLibrary, MODULAR_SLOTS, PAINT_SCHEMES,
} from './modular-mecha.js';
import {
  WORLD_HALF, DANGER_RINGS, RARITY_META, EVO_TIERS,
  TURRET_UPGRADES, SHIELD_UPGRADES, GARRISON_UPGRADES,
  MODULAR_PART_SPECS,
  getDangerRingAt, createPartItem, isStarterFreePart, getStarterPartId,
  equippedToModularBuild, computeModularCombatStats, createBaseTurrets,
  rollLootPartForRing, loadPlayerProfile, savePlayerProfile, createDefaultProfile,
  generateOpenWorld,
} from './world-state.js';

export function createGame3D(engine, audio) {
  const gl = engine.gl;
  const assets = createSDAssets(gl);
  const worldMeshes = createWorldMeshes(gl);
  const modularLib = createModularMechaLibrary(gl);

  // Reusable matrices
  const projMat = mat4Create();
  const viewMat = mat4Create();
  const vpMat = mat4Create();
  const invVPMat = mat4Create();
  const mRoot = mat4Create();
  const mTorso = mat4Create();
  const mPart = mat4Create();
  const mWorld = mat4Create();

  // Persistent Player Profile & Open World State
  let profile = loadPlayerProfile();
  let world = generateOpenWorld(profile);
  let customBuild = equippedToModularBuild(profile.equippedSlots, profile.paint, profile.manualIon);
  let modularReady = false;
  let previewBuildOverride = null; // Live 3D preview when hovering Stash items in Base Workshop!

  function preloadCoreKits() {
    Promise.all([
      modularLib.ensureBuildLoaded(customBuild),
      modularLib.loadKit('base', 'wasteland'),
      modularLib.loadKit('base', 'cobalt'),
      modularLib.loadKit('crimson', 'original'),
      modularLib.loadKit('gold', 'original'),
    ]).then(() => {
      modularReady = true;
    }).catch((err) => {
      console.warn('Modular GLB preload warning:', err);
      modularReady = true;
    });
  }
  preloadCoreKits();

  // Game Mode: 'title' | 'world' | 'base_hangar' | 'kia'
  let mode = 'title';
  let hangarTab = 'workshop'; // 'workshop' | 'defense'
  let onStateChange = null;
  let lastKiaReport = null;

  // Seamless 3-State Damped Camera
  const cam = {
    x: world.playerBase.x,
    z: world.playerBase.z,
    height: 92,
    backZ: 62,
    targetHeight: 92,
    targetBackZ: 62,
    zoomOffset: 1.0,
    shakeX: 0,
    shakeZ: 0,
    shakeMag: 0,
    pos: [world.playerBase.x, 92, world.playerBase.z + 62],
    orbitAngle: 0.48,
    hangarBlend: 0, // 0 = top-down world/combat, 1 = close-up Base Hangar orbit!
  };

  // Pure-keyboard input
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    hover: false,
    guardHeld: false,
    guardPressed: false,
    viewW: 1280,
    viewH: 720,
    fireHeld: false,
    chargeT: 0,
    dashQueued: false,
    meleeQueued: false,
    funnelQueued: false,
    spaQueued: false,
    interactQueued: false,
  };

  // Runtime Combat & World Entities
  let player = null;
  let playerStats = null;
  let allyGarrison = null; // Player's own Base Defender AI!
  let activeEnemies = [];  // Enemies spawned inside the current Tactical Engagement!
  let engagement = null;   // null (EXPLORE) | { kind:'patrol'|'rival_base', patrol?, base?, cx, cz, radius, fleeTimer, title }
  let projectiles = [];
  let missiles = [];
  let funnels = [];
  let megaBeams = [];
  let slashes = [];
  let particles = [];
  let rings = [];
  let ghosts = [];
  let popups = [];
  let lights = [];
  let lockedId = -1;
  let lockOnEnabled = true;
  let lockSnapT = 0;

  // Visual timers
  let pixelateMode = false;
  let time = 0;
  let hitstop = 0;
  let slowMo = 0;
  let slowMoBlend = 0;
  let chroma = 0;
  let screenFlash = 0;
  let bannerT = 0;
  let bannerText = '';
  let bannerColor = '#64efff';
  let combo = 0;
  let comboT = 0;
  let hintCooldown = 0;
  let decalFadeTimer = 0;
  let nextId = 1;
  let inPlayerBaseSafe = true;
  let autoBankCooldown = 0;
  let lastDangerRing = 1;

  // Ambient floating embers that wrap around the player in the 1200m wasteland
  const nightEmbers = Array.from({ length: 40 }, () => ({
    ox: (Math.random() - 0.5) * 140,
    y: 0.4 + Math.random() * 14,
    oz: (Math.random() - 0.5) * 110,
    vx: 1.5 + Math.random() * 2.4,
    vy: 0.45 + Math.random() * 1.1,
    vz: -0.9 + (Math.random() - 0.5) * 1.6,
    size: 0.18 + Math.random() * 0.24,
    phase: Math.random() * Math.PI * 2,
  }));

  function notifyUI() {
    if (onStateChange) onStateChange(getUIState());
  }

  function showBanner(text, color = '#64efff', dur = 2.4) {
    bannerText = text;
    bannerColor = color;
    bannerT = dur;
  }

  function makeMech(cfg) {
    return {
      id: nextId++,
      team: cfg.team, // 'player' | 'ally' | 'enemy'
      kind: cfg.kind, // 'player' | 'zaku' | 'sniper' | 'boss' | 'ma_boss' | 'ma_pod' | 'turret'
      name: cfg.name || '',
      glbBuild: cfg.glbBuild || null,
      turretRef: cfg.turretRef || null,
      baseRef: cfg.baseRef || null,
      x: cfg.x,
      y: cfg.y ?? 0.9,
      z: cfg.z,
      vx: 0, vy: 0, vz: 0,
      prevX: cfg.x, prevZ: cfg.z,
      moveYaw: cfg.yaw ?? Math.PI,
      aimYaw: cfg.yaw ?? Math.PI,
      bank: 0, pitch: 0,
      wingOpen: 0.28,
      legSweep: 0,
      hp: cfg.hp,
      maxHp: cfg.hp,
      stagger: 0,
      maxStagger: cfg.maxStagger ?? 0,
      brokenT: 0,
      boost: cfg.maxBoost ?? 100,
      maxBoost: cfg.maxBoost ?? 100,
      ammo: cfg.maxAmmo ?? 20,
      maxAmmo: cfg.maxAmmo ?? 20,
      reloadT: 0,
      funnelCd: 0,
      funnelMaxCd: 6.0,
      spa: cfg.spa ?? 30,
      fireCd: cfg.fireCd ?? 0.7,
      dashT: 0, dashCd: 0, iframeT: 0,
      guarding: false, guardPose: 0, justGuardT: 0, guardCd: 0, guardBreakT: 0,
      muzzleT: 0, recoilT: 0,
      meleeT: 0, meleeDur: 0.22, meleeStep: 0, meleeWindowT: 0, saberGlow: 0,
      flashT: 0, stunT: 0,
      telegraphT: 0, telegraphMax: 0.85, telegraphYaw: 0,
      phase: 1,
      sweepTelegraphT: 0, sweepActiveT: 0, sweepDur: 1.75,
      sweepStartYaw: 0, sweepCurYaw: 0, sweepDir: 1, sweepSpan: 2.2, sweepDodged: false,
      repulsorT: 0, repulsorCd: 5.5,
      parentBoss: cfg.parentBoss ?? null,
      podSide: cfg.podSide ?? 0,
      podL: null, podR: null,
      trackTimer: 0,
      thrusterTrail: [],
      aiTimer: 0.6 + Math.random() * 1.4,
      aiStrafe: Math.random() < 0.5 ? 1 : -1,
      scale: cfg.scale ?? 1.0,
      radius: cfg.radius ?? 1.35,
      alive: true,
    };
  }

  function syncPlayerFromProfile(healFull = false) {
    customBuild = equippedToModularBuild(profile.equippedSlots, profile.paint, profile.manualIon);
    modularLib.ensureBuildLoaded(customBuild).catch(() => {});
    const prevMax = player ? player.maxHp : 420;
    playerStats = computeModularCombatStats(profile.equippedSlots);
    if (!player) {
      player = makeMech({
        team: 'player',
        kind: 'player',
        name: profile.name,
        x: world.playerBase.x,
        z: world.playerBase.z + 2,
        y: 0.92,
        yaw: Math.PI, // Facing North toward the Center of the Map!
        hp: playerStats.maxHp,
        maxBoost: playerStats.maxBoost,
        maxAmmo: playerStats.wpnAmmo,
        scale: 0.96,
        radius: 1.35,
      });
    } else {
      const diff = playerStats.maxHp - prevMax;
      player.maxHp = playerStats.maxHp;
      if (healFull) player.hp = player.maxHp;
      else if (diff > 0) player.hp = Math.min(player.maxHp, player.hp + diff);
      player.hp = clamp(player.hp, 1, player.maxHp);
      player.maxBoost = playerStats.maxBoost;
      player.boost = Math.min(player.maxBoost, Math.max(player.boost, healFull ? player.maxBoost : player.boost));
      player.maxAmmo = playerStats.wpnAmmo;
      player.ammo = Math.min(player.maxAmmo, player.ammo || player.maxAmmo);
      player.funnelMaxCd = playerStats.bpSkillCd;
    }
    syncPlayerBaseGarrison();
  }

  function syncPlayerBaseGarrison() {
    const pb = world.playerBase;
    const gSpec = GARRISON_UPGRADES[pb.garrisonLevel] || GARRISON_UPGRADES[1];
    pb.garrisonBuild = { ...gSpec.build };
    modularLib.ensureBuildLoaded(pb.garrisonBuild).catch(() => {});
    if (!allyGarrison || !allyGarrison.alive) {
      allyGarrison = makeMech({
        team: 'ally',
        kind: 'ally_garrison',
        name: gSpec.name,
        glbBuild: pb.garrisonBuild,
        x: pb.x + 12,
        z: pb.z - 8,
        y: 1.1,
        yaw: Math.PI,
        hp: gSpec.hp,
        scale: 0.94,
        radius: 1.35,
      });
    } else {
      allyGarrison.name = gSpec.name;
      allyGarrison.glbBuild = pb.garrisonBuild;
      allyGarrison.maxHp = gSpec.hp;
      allyGarrison.hp = gSpec.hp;
    }
  }

  syncPlayerFromProfile(true);

  // ─── FX & UTILITY HELPERS ──────────────────────────────────────────────────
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
      text, color, big,
      life: big ? 1.05 : 0.72,
      maxLife: big ? 1.05 : 0.72,
    });
  }

  function showLockHint(msg) {
    if (hintCooldown > 0) return;
    hintCooldown = 1.15;
    addPopup(player.x, player.y + 1.8, player.z, msg, '#ffaa58', false);
  }

  function addRing(x, y, z, r0, r1, col, dur = 0.34) {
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
        r: warm ? 0.62 : 0.38, g: warm ? 0.48 : 0.42, b: warm ? 0.34 : 0.48,
        size: 1.0 + Math.random() * 1.1, grow: 3.4,
        life: 0.55 + Math.random() * 0.45, maxLife: 1.0,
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
        vx: Math.cos(a) * sp, vy: 4 + Math.random() * 12, vz: Math.sin(a) * sp,
        r: col[0] * 2.2, g: col[1] * 2.2, b: col[2] * 2.2,
        size: 0.35 + Math.random() * 0.35, grow: -0.4,
        life: 0.22 + Math.random() * 0.28, maxLife: 0.5,
      });
    }
  }

  function spawnExplosion(x, y, z, big = false) {
    engine.stampScorchBlast(x, z, big ? 4.8 : 2.5, big ? 0.8 : 0.55);
    audio.explosion(big);
    addShake(big ? 1.85 : 0.78);
    if (big) {
      screenFlash = Math.max(screenFlash, 0.34);
      chroma = Math.max(chroma, 0.72);
    }
    addRing(x, Math.max(0.3, y), z, 0.5, big ? 11.5 : 5.2, [2.2, 1.05, 0.32], big ? 0.42 : 0.28);
    const puffs = big ? 14 : 7;
    for (let i = 0; i < puffs; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.random() * (big ? 2.2 : 0.9);
      particles.push({
        kind: 'fire',
        x: x + Math.cos(a) * dist,
        y: Math.max(0.5, y + Math.random() * (big ? 2.2 : 0.9)),
        z: z + Math.sin(a) * dist,
        vx: Math.cos(a) * (big ? 8 : 4), vy: 2.5 + Math.random() * 4.5, vz: Math.sin(a) * (big ? 8 : 4),
        r: 2.4, g: 1.05, b: 0.24,
        size: (big ? 2.2 : 1.2) + Math.random() * (big ? 1.6 : 0.9),
        grow: big ? 4.8 : 2.6,
        life: (big ? 0.45 : 0.28) + Math.random() * 0.22,
        maxLife: big ? 0.67 : 0.5,
      });
    }
    spawnDust(x, 0.4, z, 0, 0, big ? 10 : 4, true);
    spawnSparks(x, y + 0.8, z, big ? 28 : 11, [1.2, 0.85, 0.32], big ? 30 : 18);
  }

  function spawnGhost(m, col = [0.22, 0.92, 1.0]) {
    ghosts.push({
      team: m.team,
      kind: m.kind,
      glbBuild: m === player ? customBuild : m.glbBuild,
      x: m.x, y: m.y, z: m.z,
      moveYaw: m.moveYaw, aimYaw: m.aimYaw,
      bank: m.bank, pitch: m.pitch,
      wingOpen: m.wingOpen, legSweep: m.legSweep,
      guardPose: m.guardPose || 0,
      meleeT: m.meleeT || 0, meleeDur: m.meleeDur || 0.24, meleeStep: m.meleeStep || 0,
      scale: m.scale, col,
      life: 0.22, maxLife: 0.22,
    });
  }

  function resolveRockCollisions(m) {
    for (const c of world.rocks) {
      if (Math.abs(m.x - c.x) > c.r + 5 || Math.abs(m.z - c.z) > c.r + 5) continue;
      if (m.y > c.h + 0.2) continue;
      const dx = m.x - c.x, dz = m.z - c.z;
      const minD = c.r + m.radius;
      const d = Math.hypot(dx, dz);
      if (d < minD && d > 0.001) {
        const push = minD - d;
        const nx = dx / d, nz = dz / d;
        m.x += nx * push;
        m.z += nz * push;
        const vn = m.vx * nx + m.vz * nz;
        if (vn < 0) { m.vx -= nx * vn; m.vz -= nz * vn; }
      }
    }
  }

  function hitsRock(x, y, z) {
    for (const c of world.rocks) {
      if (Math.abs(x - c.x) > c.r + 2 || Math.abs(z - c.z) > c.r + 2) continue;
      if (y > c.h) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.r * 0.92) return true;
    }
    return false;
  }

  function findNearestEnemy(x, z) {
    let best = null, bestD = 1e9;
    for (const e of activeEnemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function getLockedEnemy() {
    if (!lockOnEnabled || !engagement) return null;
    let e = activeEnemies.find((m) => m.alive && m.id === lockedId);
    if (!e) {
      e = findNearestEnemy(player.x, player.z);
      if (e) { lockedId = e.id; lockSnapT = 0.25; }
      else lockedId = -1;
    }
    return e || null;
  }

  function cycleTarget() {
    const alive = activeEnemies.filter((e) => e.alive);
    if (!alive.length) return;
    if (!lockOnEnabled) {
      lockOnEnabled = true;
      const nearest = findNearestEnemy(player.x, player.z);
      lockedId = nearest ? nearest.id : alive[0].id;
      lockSnapT = 0.30;
      audio.lockBeep();
      return;
    }
    alive.sort((a, b) => Math.atan2(a.x - player.x, a.z - player.z) - Math.atan2(b.x - player.x, b.z - player.z));
    const idx = alive.findIndex((e) => e.id === lockedId);
    lockedId = alive[(idx + 1) % alive.length].id;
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

  // ─── SEAMLESS ENCOUNTER & BASE RAID MANAGEMENT ─────────────────────────────
  function startPatrolEncounter(patrol) {
    activeEnemies = [];
    const cx = patrol.x;
    const cz = patrol.z;

    for (let i = 0; i < patrol.squad.length; i++) {
      const spec = patrol.squad[i];
      if (spec.kind === 'ma_boss') {
        const ma = makeMech({
          team: 'enemy', kind: 'ma_boss', name: 'MA-09 渊狱魔将',
          x: cx, z: cz, y: 2.6, yaw: Math.atan2(player.x - cx, player.z - cz),
          hp: spec.hp, maxStagger: 150, scale: 1.0, radius: 4.3,
        });
        ma.fireCd = 1.6;
        ma.funnelCd = 4.2;
        const podL = makeMech({
          team: 'enemy', kind: 'ma_pod', name: 'MA 左翼舱',
          x: ma.x + 4.4, z: ma.z, y: ma.y + 0.5, yaw: ma.aimYaw,
          hp: 620, scale: 1.0, radius: 1.95, parentBoss: ma, podSide: 1,
        });
        const podR = makeMech({
          team: 'enemy', kind: 'ma_pod', name: 'MA 右翼舱',
          x: ma.x - 4.4, z: ma.z, y: ma.y + 0.5, yaw: ma.aimYaw,
          hp: 620, scale: 1.0, radius: 1.95, parentBoss: ma, podSide: -1,
        });
        ma.podL = podL; ma.podR = podR;
        activeEnemies.push(ma, podL, podR);
      } else {
        const a = (i / Math.max(1, patrol.squad.length)) * Math.PI * 2 + 0.5;
        const rad = patrol.squad.length === 1 ? 0 : 8.5;
        const ex = cx + Math.sin(a) * rad;
        const ez = cz + Math.cos(a) * rad;
        if (spec.glbBuild) modularLib.ensureBuildLoaded(spec.glbBuild).catch(() => {});
        const isBoss = spec.kind === 'boss';
        activeEnemies.push(makeMech({
          team: 'enemy',
          kind: spec.kind,
          name: spec.aceName || (spec.kind === 'sniper' ? '裂谷狙击手' : '玄甲铁卫'),
          glbBuild: spec.glbBuild || null,
          x: ex, z: ez, y: isBoss ? 1.15 : 0.9,
          yaw: Math.atan2(player.x - ex, player.z - ez),
          hp: spec.hp,
          maxStagger: isBoss ? 95 : 0,
          scale: spec.scale || 1.0,
          radius: isBoss ? 1.6 : 1.38,
        }));
      }
    }

    engagement = {
      kind: 'patrol',
      patrol,
      cx, cz,
      radius: patrol.ring === 4 ? 56 : 40,
      fleeTimer: 0,
      title: patrol.name,
    };
    lockedId = activeEnemies[0] ? activeEnemies[0].id : -1;
    lockSnapT = 0.30;
    audio.warnBeep();
    addRing(cx, 0.25, cz, 4, engagement.radius, [1.0, 0.45, 0.16], 0.45);
    showBanner(`ENGAGE // ${patrol.name}`, patrol.ring >= 4 ? '#ff5268' : patrol.ring === 3 ? '#e879f9' : '#ffbe42', 2.0);
  }

  function startRivalBaseRaid(base) {
    base.discovered = true;
    activeEnemies = [];

    // Ensure Rival Base turrets are alive & represented as targetable defense nodes!
    if (!base.turrets || !base.turrets.length) base.turrets = createBaseTurrets(base);
    for (const t of base.turrets) {
      if (!t.alive) continue;
      activeEnemies.push(makeMech({
        team: 'enemy',
        kind: 'turret',
        name: `${base.name.split(' ')[0]} · 激光炮塔`,
        turretRef: t,
        baseRef: base,
        x: t.x, z: t.z, y: 1.5,
        yaw: t.aimYaw,
        hp: t.hp,
        scale: 1.0,
        radius: 2.0,
      }));
    }

    // Spawn Rival Base Garrison AI Defender (rendered in real .glb!)
    const gSpec = GARRISON_UPGRADES[base.garrisonLevel] || GARRISON_UPGRADES[1];
    modularLib.ensureBuildLoaded(base.garrisonBuild).catch(() => {});
    const guard = makeMech({
      team: 'enemy',
      kind: 'boss',
      name: `守家王牌 · ${gSpec.name}`,
      glbBuild: base.garrisonBuild,
      baseRef: base,
      x: base.x,
      z: base.z + 6,
      y: 1.15,
      yaw: Math.atan2(player.x - base.x, player.z - base.z),
      hp: gSpec.hp,
      maxStagger: 90,
      scale: 1.08,
      radius: 1.55,
    });
    activeEnemies.push(guard);

    engagement = {
      kind: 'rival_base',
      base,
      cx: base.x,
      cz: base.z,
      radius: 56,
      fleeTimer: 0,
      title: `RAID // ${base.name}`,
    };
    lockedId = guard.id;
    lockSnapT = 0.30;
    audio.warnBeep();
    addRing(base.x, 0.25, base.z, 6, engagement.radius, [1.0, 0.26, 0.18], 0.5);
    showBanner(`BASE RAID // 强攻 ${base.name}`, '#ff5268', 2.4);
  }

  function disengageCombat() {
    if (!engagement) return;
    const isRaid = engagement.kind === 'rival_base';
    // Reset temporary combat actors cleanly
    activeEnemies = [];
    projectiles = projectiles.filter((p) => p.team === 'player');
    missiles = [];
    funnels = [];
    lockedId = -1;
    engagement = null;
    audio.newtypeEvade();
    showBanner(isRaid ? 'RETREAT // 撤离敌方基地交火圈' : 'DISENGAGE // 脱离战场 · 恢复广域巡航', '#64efff', 1.8);
    addRing(player.x, 0.3, player.z, 1.0, 12.0, [0.35, 2.2, 2.5], 0.35);
  }

  function spawnLootDrop(x, z, partItem, cores = 0) {
    const rarity = partItem ? partItem.rarity : 'uncommon';
    world.lootDrops.push({
      id: nextId++,
      x: x + (Math.random() - 0.5) * 4.2,
      z: z + (Math.random() - 0.5) * 4.2,
      partItem,
      cores,
      rarity,
      life: 240,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  function completeEngagementVictory() {
    if (!engagement) return;
    const eng = engagement;
    engagement = null;
    activeEnemies = [];
    lockedId = -1;

    if (eng.kind === 'patrol') {
      const p = eng.patrol;
      p.alive = false;
      p.respawnT = p.ring === 4 ? 180 : 95;
      // Drop 1~2 modular parts + Energy Cores!
      const dropCount = p.ring >= 4 ? 2 : (p.ring === 3 && Math.random() < 0.45 ? 2 : 1);
      for (let i = 0; i < dropCount; i++) {
        spawnLootDrop(p.x, p.z, rollLootPartForRing(p.ring), 0);
      }
      const coreAmt = p.ring === 4 ? 32 : p.ring === 3 ? 12 : p.ring === 2 ? 6 : 3;
      spawnLootDrop(p.x + 2.2, p.z - 2.0, null, coreAmt);

      audio.staggerBreak();
      showBanner(p.ring === 4 ? 'ABYSSAL BOSS SLAIN // 传说神装已掉落!!' : 'SQUAD CLEARED // 拾取战利品并撤回基地!', '#ffe45e', 2.6);
    } else if (eng.kind === 'rival_base') {
      const b = eng.base;
      b.raided = true;
      b.shieldHp = 0;
      b.respawnTimer = 240;
      for (const t of b.turrets) t.alive = false;
      profile.stats.raidsCompleted++;
      savePlayerProfile(profile);

      // Burst the Rival Base Vault Chest open!
      spawnExplosion(b.x, 1.5, b.z - 3.5, true);
      addRing(b.x, 0.5, b.z, 2.0, 26.0, [2.6, 2.0, 0.35], 0.6);
      for (const part of b.vaultLoot.parts) {
        spawnLootDrop(b.x, b.z, part, 0);
      }
      if (b.vaultLoot.cores > 0) {
        spawnLootDrop(b.x + 2.5, b.z + 2.0, null, b.vaultLoot.cores);
      }
      audio.spaBurst();
      showBanner(`BASE RAIDED // ${b.name} 金库已破开! 速抢神装撤离!`, '#ffe45e', 3.0);
    }
  }

  // ─── HARDCORE DEATH PENALTY (DROP 100% CARGO + 1~2 EQUIPPED NON-BASE PARTS!) ───
  function handleHardcorePlayerDeath() {
    const deathX = player.x;
    const deathZ = player.z;
    const droppedParts = [...profile.cargoBay];
    const droppedCores = profile.cargoCores;
    const droppedCargoCount = profile.cargoBay.length;
    profile.cargoBay = [];
    profile.cargoCores = 0;

    // Randomly blow off 1~2 equipped non-starter parts!
    const nonStarterSlots = MODULAR_SLOTS
      .map((s) => s.key)
      .filter((k) => profile.equippedSlots[k] && !isStarterFreePart(k, profile.equippedSlots[k].partId));

    const blownParts = [];
    if (nonStarterSlots.length > 0) {
      const dropNum = nonStarterSlots.length >= 3 ? (Math.random() < 0.6 ? 2 : 1) : 1;
      for (let i = 0; i < dropNum && nonStarterSlots.length > 0; i++) {
        const pickIdx = Math.floor(Math.random() * nonStarterSlots.length);
        const slotKey = nonStarterSlots.splice(pickIdx, 1)[0];
        const lostItem = profile.equippedSlots[slotKey];
        blownParts.push(lostItem);
        droppedParts.push(lostItem);
        // Zero soft-lock fallback: replace blown slot with free Common Starter Part!
        profile.equippedSlots[slotKey] = createPartItem(slotKey, getStarterPartId(slotKey), 0);
      }
    }

    // Spawn Wreckage Beacon on the world map so player can corpse-run back!
    if (droppedParts.length > 0 || droppedCores > 0) {
      world.wreckageBeacons.push({
        id: nextId++,
        x: deathX,
        z: deathZ,
        parts: droppedParts,
        cores: droppedCores,
        life: 300,
        maxLife: 300,
      });
    }

    profile.stats.deaths++;
    savePlayerProfile(profile);
    syncPlayerFromProfile(false);

    lastKiaReport = {
      x: Math.round(deathX),
      z: Math.round(deathZ),
      distFromBase: Math.round(Math.hypot(deathX - world.playerBase.x, deathZ - world.playerBase.z)),
      droppedCargoCount,
      droppedCores,
      blownParts,
      hasWreckage: droppedParts.length > 0 || droppedCores > 0,
    };

    // Disengage active encounter cleanly
    engagement = null;
    activeEnemies = [];
    projectiles = [];
    missiles = [];
    funnels = [];
    lockedId = -1;
    mode = 'kia';
    notifyUI();
  }

  function respawnAtBase() {
    player.alive = true;
    player.x = world.playerBase.x;
    player.z = world.playerBase.z + 2;
    player.y = 0.92;
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.prevX = player.x; player.prevZ = player.z;
    player.moveYaw = Math.PI; player.aimYaw = Math.PI;
    player.iframeT = 1.0;
    player.thrusterTrail = [];
    syncPlayerFromProfile(true);
    cam.x = player.x;
    cam.z = player.z;
    engine.updateDecalCenter(player.x, player.z);
    mode = 'world';
    showBanner('REDEPLOYED AT BASE // 可从仓库换装或直奔残骸信标捡尸!', '#64efff', 2.6);
    notifyUI();
  }

  // ─── COMBAT GUARD, DAMAGE & WEAPONS ────────────────────────────────────────
  function tryGuardHit(target, attacker, dmg, hitX, hitY, hitZ, opts = {}) {
    if (target !== player || !target.alive || !target.guarding || target.guardBreakT > 0) return 'none';
    const src = attacker && attacker.alive ? attacker : findNearestEnemy(target.x, target.z);

    if (target.justGuardT > 0) {
      combo++; comboT = 3.0;
      target.boost = Math.min(target.maxBoost, target.boost + 35);
      target.spa = Math.min(100, target.spa + 22);
      target.iframeT = Math.max(target.iframeT, opts.iframeDur ?? 0.38);
      target.guardCd = 0;
      target.justGuardT = Math.max(target.justGuardT, 0.14);
      hitstop = Math.max(hitstop, 0.075);
      slowMo = Math.max(slowMo, 0.34);
      chroma = Math.max(chroma, 0.72);
      screenFlash = Math.max(screenFlash, 0.24);
      addShake(1.1);
      audio.justGuard();
      addRing(target.x, target.y + 1.2, target.z, 0.8, 12.0, [2.6, 2.2, 0.65], 0.38);
      spawnSparks(hitX, hitY, hitZ, 26, [2.4, 2.1, 0.6], 30);
      addPopup(target.x, target.y + 2.2, target.z, 'JUST GUARD!!', '#ffe658', true);

      if (src && src.alive) {
        const retYaw = Math.atan2(src.x - target.x, src.z - target.z);
        target.aimYaw = retYaw;
        const cMult = playerStats.counterMult || 1.5;
        if (opts.isBeamSweep || opts.isMegaBeam) {
          fireMegaBeam(target, retYaw, {
            dmg: Math.round((130 + dmg * 0.55) * cMult), stagger: 42, width: 1.35, col: [2.6, 2.15, 0.45], dur: 0.30,
          });
        } else {
          const speed = 96;
          projectiles.push({
            team: 'player', owner: target,
            x: hitX, y: target.y + 1.15, z: hitZ,
            vx: Math.sin(retYaw) * speed, vy: 0, vz: Math.cos(retYaw) * speed,
            len: 6.2, width: 0.52,
            dmg: Math.round((75 + dmg * 1.8) * cMult), stagger: 34,
            col: [2.6, 2.2, 0.5], life: 1.1,
          });
        }
      }
      return 'parry';
    }

    const boostCost = Math.min(26, 7 + dmg * 0.14);
    target.boost = Math.max(0, target.boost - boostCost);
    const chipDmg = Math.max(2, Math.round(dmg * 0.20));
    target.hp = Math.max(1, target.hp - chipDmg);
    target.flashT = 0.06;
    audio.shieldBlock();
    addShake(0.45);
    addRing(hitX, hitY, hitZ, 0.4, 3.6, [0.45, 2.1, 2.5], 0.20);
    spawnSparks(hitX, hitY, hitZ, 10, [0.45, 2.1, 2.5], 18);

    if (target.boost <= 0) {
      target.guardBreakT = 0.95; target.guarding = false; target.stunT = 0.45;
      audio.hitImpact(true); addShake(1.3);
      addPopup(target.x, target.y + 2.0, target.z, 'GUARD BREAK!', '#ff5e4d', true);
    } else {
      addPopup(target.x, target.y + 1.5, target.z, `GUARD -${chipDmg}`, '#7ef4ff', false);
    }
    return 'guard';
  }

  function damageRivalBaseShield(base, dmg, hitX, hitZ) {
    if (!base || base.shieldHp <= 0) return false;
    base.shieldHp = Math.max(0, base.shieldHp - dmg);
    spawnSparks(hitX, 3.2, hitZ, 12, [1.0, 0.35, 0.18], 20);
    addPopup(hitX, 3.6, hitZ, `SHIELD -${dmg}`, '#ff9468', false);
    if (base.shieldHp <= 0) {
      audio.staggerBreak();
      addShake(1.8);
      screenFlash = Math.max(screenFlash, 0.32);
      addRing(base.x, 1.0, base.z, 8, base.safeRadius + 6, [2.6, 0.45, 0.22], 0.55);
      addPopup(base.x, 5.2, base.z, 'BASE SHIELD SHATTERED!!', '#ffe45e', true);
    }
    return true;
  }

  function damageMech(target, dmg, attacker, opts = {}) {
    if (!target.alive || target.iframeT > 0) return;

    // Rival Base Shield absorbs 60% damage to defenders/turrets inside the dome until shattered!
    if (target.team === 'enemy' && target.baseRef && target.baseRef.shieldHp > 0 && attacker === player) {
      const absorbed = Math.round(dmg * 0.65);
      damageRivalBaseShield(target.baseRef, absorbed, target.x, target.z);
      dmg = Math.max(6, Math.round(dmg * 0.35));
    }

    const { kx = 0, kz = 0, launchY = 0, staggerDmg = 0, isMelee = false, isCrit = false } = opts;
    const isMA = target.kind === 'ma_boss';
    const isPod = target.kind === 'ma_pod';
    const isTurret = target.kind === 'turret';
    const brokenMult = target.brokenT > 0 ? 1.65 : 1.0;
    const headCritMult = (attacker === player && (isCrit || target.brokenT > 0)) ? playerStats.critMult : 1.0;
    const finalDmg = Math.round(dmg * brokenMult * headCritMult);

    target.hp -= finalDmg;
    target.flashT = 0.12;
    if (isTurret && target.turretRef) {
      target.turretRef.hp = target.hp;
      target.turretRef.flashT = 0.12;
    }
    if (!isMA && !isPod && !isTurret) {
      target.vx += kx; target.vz += kz;
      if (launchY > 0) { target.vy = Math.max(target.vy, launchY); target.stunT = Math.max(target.stunT, 0.32); }
    }

    if (attacker === player) {
      combo++; comboT = 2.8;
      if (playerStats.canSpa) player.spa = Math.min(100, player.spa + (isMelee ? 7.5 : 3.5));
      const crit = isCrit || target.brokenT > 0;
      addPopup(target.x, target.y + (isMA ? 1.8 : 0.4), target.z, crit ? `${finalDmg}!` : `${finalDmg}`, crit ? '#ffd84d' : '#eef6ff', crit || isMelee);
    } else if (target === player) {
      addShake(1.15, kx, kz);
      chroma = Math.max(chroma, 0.42);
      audio.hitImpact(true);
    }

    if (isMA && target.phase === 1 && target.hp > 0 && target.hp <= target.maxHp * 0.55) {
      target.phase = 2;
      target.sweepTelegraphT = 0; target.sweepActiveT = 0;
      hitstop = Math.max(hitstop, 0.08);
      chroma = Math.max(chroma, 0.85);
      screenFlash = Math.max(screenFlash, 0.35);
      addShake(2.0);
      audio.spaBurst();
      addRing(target.x, target.y + 0.5, target.z, 2.0, 22, [2.6, 0.55, 0.2], 0.55);
      addPopup(target.x, target.y + 3.2, target.z, 'PHASE 2 · ABYSSAL OVERDRIVE!!', '#ff6438', true);
    }

    if (target.maxStagger > 0 && target.brokenT <= 0 && staggerDmg > 0) {
      target.stagger += staggerDmg;
      if (target.stagger >= target.maxStagger) {
        target.stagger = target.maxStagger;
        target.brokenT = isMA ? 6.0 : 4.8;
        target.stunT = 1.5;
        target.telegraphT = 0; target.sweepTelegraphT = 0; target.sweepActiveT = 0; target.repulsorT = 0;
        hitstop = Math.max(hitstop, 0.085);
        slowMo = Math.max(slowMo, 0.42);
        chroma = Math.max(chroma, 0.80);
        screenFlash = Math.max(screenFlash, 0.30);
        addShake(1.8);
        audio.staggerBreak();
        addRing(target.x, target.y + 1.0, target.z, 0.8, isMA ? 18 : 12, [2.5, 2.0, 0.4], 0.45);
        spawnSparks(target.x, target.y + 1.2, target.z, 28, [1.4, 1.15, 0.3], 26);
        addPopup(target.x, target.y + (isMA ? 2.8 : 1.5), target.z, 'STAGGER BREAK!!', '#ffe04a', true);
      }
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      if (isTurret && target.turretRef) target.turretRef.alive = false;
      spawnExplosion(target.x, target.y + 0.8, target.z, isMA || isPod || target.kind === 'boss' || isTurret || target === player);
      if (isPod && target.parentBoss && target.parentBoss.alive) {
        damageMech(target.parentBoss, 300, attacker, { staggerDmg: 60, isCrit: true });
      }
      if (isMA) {
        for (const p of [target.podL, target.podR]) {
          if (p && p.alive) { p.alive = false; p.hp = 0; spawnExplosion(p.x, p.y, p.z, true); }
        }
      }
      if (target.team === 'enemy') {
        profile.stats.kills++;
        hitstop = Math.max(hitstop, isMA ? 0.14 : target.kind === 'boss' ? 0.09 : 0.045);
        if (target.id === lockedId) {
          const next = findNearestEnemy(player.x, player.z);
          lockedId = next ? next.id : -1;
        }
      } else if (target === player) {
        handleHardcorePlayerDeath();
      }
    }
  }

  function fireBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const speed = opts.speed ?? 82;
    const isP = shooter.team === 'player' || shooter.team === 'ally';
    const mx = opts.mx ?? (shooter.x + fx * 1.9);
    const my = opts.my ?? (shooter.y + 1.15);
    const mz = opts.mz ?? (shooter.z + fz * 1.9);
    shooter.muzzleT = 0.085;
    shooter.recoilT = 0.13;
    projectiles.push({
      team: isP ? 'player' : 'enemy',
      owner: shooter,
      x: mx, y: my, z: mz,
      vx: fx * speed, vy: 0, vz: fz * speed,
      len: opts.len ?? 4.2,
      width: opts.width ?? 0.34,
      dmg: opts.dmg ?? 55,
      stagger: opts.stagger ?? 8,
      col: opts.col ?? (isP ? [0.45, 2.15, 2.65] : [2.4, 0.75, 0.22]),
      life: 1.15,
    });
    spawnSparks(mx, my, mz, 3, opts.col ?? [0.6, 1.8, 2.2], 12);
    if (shooter === player && !opts.silent) {
      audio.beam(opts.pitch ?? 1.0, opts.vol ?? 0.10);
      addShake(opts.shake ?? 0.20, -fx, -fz);
    }
  }

  function fireMegaBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const range = opts.range ?? 64;
    const width = opts.width ?? 1.5;
    const x0 = shooter.x + fx * 2.0, y0 = shooter.y + 1.15, z0 = shooter.z + fz * 2.0;
    let endDist = range;
    for (let d = 2; d <= range; d += 1.5) {
      const px = x0 + fx * d, pz = z0 + fz * d;
      if (hitsRock(px, y0, pz)) { endDist = d; spawnSparks(px, y0, pz, 12, opts.col ?? [1.5, 0.5, 2.0], 20); break; }
    }
    const x1 = x0 + fx * endDist, z1 = z0 + fz * endDist;
    engine.stampDriftLine(x0, z0, x1, z1, width * 5.0, 0.62, true);
    megaBeams.push({
      x0, y0, z0, x1, y1: y0, z1, width,
      col: opts.col ?? [2.4, 0.45, 1.9],
      life: opts.dur ?? 0.34, maxLife: opts.dur ?? 0.34,
    });

    const isP = shooter.team === 'player' || shooter.team === 'ally';
    const targets = isP ? activeEnemies : [player];
    for (const t of targets) {
      if (!t || !t.alive) continue;
      const wx = t.x - x0, wz = t.z - z0;
      const proj = clamp(wx * fx + wz * fz, 0, endDist);
      const cx = x0 + fx * proj, cz = z0 + fz * proj;
      if (Math.hypot(t.x - cx, t.z - cz) <= t.radius + width * 0.95) {
        const gRes = tryGuardHit(t, shooter, opts.dmg ?? 220, t.x, t.y + 1.2, t.z, { isMegaBeam: true, iframeDur: 0.45 });
        if (gRes === 'none') {
          damageMech(t, opts.dmg ?? 220, shooter, { kx: fx * 20, kz: fz * 20, staggerDmg: opts.stagger ?? 30, isCrit: true });
          spawnSparks(t.x, t.y + 1.2, t.z, 16, opts.col ?? [1.5, 0.4, 1.6], 24);
        }
      }
    }
    // Also damage Rival Base shield directly if beam crosses it!
    if (isP && engagement && engagement.kind === 'rival_base' && engagement.base.shieldHp > 0) {
      const b = engagement.base;
      const wx = b.x - x0, wz = b.z - z0;
      const proj = clamp(wx * fx + wz * fz, 0, endDist);
      const cx = x0 + fx * proj, cz = z0 + fz * proj;
      if (Math.hypot(b.x - cx, b.z - cz) <= b.safeRadius) {
        damageRivalBaseShield(b, Math.round((opts.dmg ?? 220) * 0.9), cx, cz);
      }
    }

    if (shooter === player && !opts.silent) {
      audio.megaBeam(); addShake(1.0, -fx, -fz); chroma = Math.max(chroma, 0.42); hitstop = Math.max(hitstop, 0.032);
    } else if (shooter !== player) {
      audio.megaBeam(); addShake(0.75);
    }
  }

  function launchMissiles(shooter, count = 6, isSpa = false) {
    const isP = shooter.team === 'player' || shooter.team === 'ally';
    const targets = isP ? activeEnemies.filter((e) => e.alive) : [player].filter((m) => m && m.alive);
    if (!targets.length) return;
    audio.missileLaunch();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ang = shooter.aimYaw + side * (1.1 + Math.floor(i / 2) * 0.25) + (Math.random() - 0.5) * 0.2;
      const spd = isSpa ? 28 : 22;
      missiles.push({
        team: isP ? 'player' : 'enemy', owner: shooter,
        target: targets[i % targets.length],
        x: shooter.x + Math.sin(ang) * 1.2, y: shooter.y + 1.6, z: shooter.z + Math.cos(ang) * 1.2,
        vx: Math.sin(ang) * spd, vy: 5.5 + Math.random() * 5.0, vz: Math.cos(ang) * spd,
        maxSpd: isSpa ? 54 : 44, turnRate: isSpa ? 7.8 : 6.2,
        dmg: isSpa ? 105 : 68, stagger: isSpa ? 13 : 9,
        trail: [], age: 0, life: 2.4, cyan: isSpa && i % 2 === 0,
      });
    }
  }

  function deployFunnels(shooter, count = 6, isSpa = false) {
    const targets = activeEnemies.filter((e) => e.alive);
    if (!targets.length) return;
    audio.funnelDeploy();
    for (let i = 0; i < count; i++) {
      const tgt = targets[i % targets.length];
      const side = i % 2 === 0 ? -1 : 1;
      funnels.push({
        owner: shooter, target: tgt,
        x: shooter.x + Math.cos(shooter.aimYaw) * side * 1.5, y: shooter.y + 2.0, z: shooter.z - Math.sin(shooter.aimYaw) * side * 1.5,
        vx: Math.cos(shooter.aimYaw) * side * 24, vy: 6 + (i % 3) * 1.5, vz: -Math.sin(shooter.aimYaw) * side * 24,
        yaw: shooter.aimYaw, orbitAngle: (i / count) * Math.PI * 2,
        orbitRad: 6.2 + (i % 2) * 1.8, orbitHeight: 3.2 + (i % 3) * 1.1,
        shotsLeft: isSpa ? 4 : 3, fireT: 0.35 + i * 0.08, trail: [], life: 4.5,
      });
    }
  }

  function triggerBackpackSkill(mech) {
    const sk = playerStats.bpSkill;
    if (sk === 'none') { showLockHint('在基地工坊装备背包以解锁 [U] 背技!'); return; }
    if (mech.funnelCd > 0) return;
    mech.funnelCd = mech.funnelMaxCd;
    const cnt = playerStats.bpSkillCount || 4;
    if (sk === 'missiles') launchMissiles(mech, cnt, false);
    else if (sk === 'funnels') deployFunnels(mech, cnt, false);
    else if (sk === 'hybrid') { launchMissiles(mech, cnt, false); deployFunnels(mech, cnt, false); }
    addShake(0.42);
  }

  function triggerMelee(mech) {
    const maxSteps = playerStats.meleeSteps || 1;
    const tgt = getLockedEnemy();
    let aimYaw = mech.aimYaw;
    let dist = 999;
    if (tgt) { aimYaw = Math.atan2(tgt.x - mech.x, tgt.z - mech.z); dist = Math.hypot(tgt.x - mech.x, tgt.z - mech.z); }

    mech.meleeStep = (mech.meleeWindowT > 0 && maxSteps > 1) ? (mech.meleeStep + 1) % maxSteps : 0;
    const step = mech.meleeStep;
    const heavy = maxSteps >= 3 && step === maxSteps - 1;

    mech.aimYaw = aimYaw; mech.moveYaw = aimYaw;
    mech.meleeDur = maxSteps === 1 ? 0.28 : (heavy ? 0.28 : 0.20);
    mech.meleeT = mech.meleeDur;
    mech.meleeWindowT = 0.68;
    mech.saberGlow = 1.0;

    const fx = Math.sin(aimYaw), fz = Math.cos(aimYaw);
    const rushScale = maxSteps === 1 ? 0.45 : 1.0;
    const rush = (dist < 22 ? Math.min(58, 22 + dist * 2.0) : 32) * rushScale;
    mech.vx = fx * rush; mech.vz = fz * rush;
    if (heavy) mech.vy = 8.5;

    if (maxSteps > 1) spawnGhost(mech, [0.22, 0.92, 1.0]);
    addRing(mech.x, mech.y + 0.5, mech.z, 0.6, heavy ? 5.0 : 3.6, [0.4, 1.8, 2.2], 0.22);

    const warm = profile.equippedSlots.weapon?.partId === 'goldwing';
    slashes.push({
      x: mech.x + fx * 1.6, y: mech.y + 1.2, z: mech.z + fz * 1.6,
      yaw: aimYaw, sweepDir: step === 1 ? -1 : 1,
      radius: (heavy ? 1.22 : 0.92) * (playerStats.meleeRange * 0.72),
      span: heavy ? 4.8 : 2.5, life: heavy ? 0.26 : 0.18, maxLife: heavy ? 0.26 : 0.18,
      heavy, warm,
    });
    audio.saberSlash(step);
    addShake(heavy ? 0.95 : 0.42, fx, fz);

    const hitRange = playerStats.meleeRange * (heavy ? 1.25 : 1.05);
    let hitAny = false;
    for (const e of activeEnemies) {
      if (!e.alive) continue;
      const dx = e.x - mech.x, dz = e.z - mech.z;
      const d = Math.hypot(dx, dz);
      if (d > hitRange + e.radius) continue;
      const angDiff = Math.abs(wrapAngle(Math.atan2(dx, dz) - aimYaw));
      if (!heavy && angDiff > 1.4 && d > 2.8) continue;
      hitAny = true;
      const dmg = Math.round(playerStats.meleeDmg * (heavy ? 1.55 : step === 1 ? 1.15 : 1.0));
      damageMech(e, dmg, mech, {
        kx: fx * (heavy ? 28 : 10), kz: fz * (heavy ? 28 : 10),
        launchY: heavy ? 13.0 : 4.0,
        staggerDmg: Math.round((heavy ? 32 : 15) * playerStats.meleeStaggerMul),
        isMelee: true, isCrit: heavy,
      });
      spawnSparks(e.x, e.y + 1.2, e.z, heavy ? 22 : 10, warm ? [2.4, 1.6, 0.35] : [0.45, 2.2, 2.6], heavy ? 26 : 16);
      engine.stampScorchBlast(e.x, e.z, heavy ? 2.4 : 1.1, 0.48);
    }
    if (hitAny) {
      hitstop = Math.max(hitstop, heavy ? 0.075 : 0.035);
      audio.hitImpact(heavy);
      addShake(heavy ? 1.45 : 0.65, fx, fz);
    }
  }

  function triggerSpa(mech) {
    if (!playerStats.canSpa) { showLockHint('装备稀有主手武器或3件进阶部件解锁 [I] SPA!'); return; }
    if (mech.spa < 100) return;
    mech.spa = 0; mech.iframeT = 0.85; mech.boost = mech.maxBoost; mech.wingOpen = 1.25;
    slowMo = 0.45; chroma = 0.88; screenFlash = 0.48;
    audio.spaBurst(); addShake(1.85);
    addRing(mech.x, mech.y + 1.0, mech.z, 1.0, 18, [0.5, 2.2, 2.5], 0.48);
    addPopup(mech.x, mech.y + 2.2, mech.z, 'SPA · FULL BURST!!', '#6ef7ff', true);
    launchMissiles(mech, 8, true);
    deployFunnels(mech, 6, true);
    const tgt = getLockedEnemy();
    const baseYaw = tgt ? Math.atan2(tgt.x - mech.x, tgt.z - mech.z) : mech.aimYaw;
    for (let i = -2; i <= 2; i++) {
      fireMegaBeam(mech, baseYaw + i * 0.14, {
        dmg: 145, stagger: 16, width: 0.95, col: i % 2 === 0 ? [0.4, 2.3, 2.6] : [2.4, 0.45, 1.9], dur: 0.36, silent: i !== -2,
      });
    }
  }

  function checkJustEvade(m) {
    let nearDanger = false;
    const radBonus = playerStats.evadeBonus || 0;
    for (const p of projectiles) {
      if (p.team === 'enemy' && Math.hypot(p.x - m.x, p.z - m.z) < 5.5 + radBonus) { nearDanger = true; break; }
    }
    if (!nearDanger) {
      for (const e of activeEnemies) {
        if (!e.alive) continue;
        if ((e.telegraphT > 0 && e.telegraphT < 0.34) || e.sweepActiveT > 0 || (e.repulsorT > 0 && e.repulsorT < 0.35)) { nearDanger = true; break; }
      }
    }
    if (nearDanger) {
      slowMo = Math.max(slowMo, 0.42);
      chroma = Math.max(chroma, 0.70);
      m.boost = Math.min(m.maxBoost, m.boost + 45);
      m.spa = Math.min(100, m.spa + 18);
      audio.newtypeEvade();
      addRing(m.x, m.y + 1.0, m.z, 0.8, 10.5, [0.45, 2.4, 2.5], 0.38);
      addPopup(m.x, m.y + 2.0, m.z, 'NEWTYPE EVADE!', '#6ef7ff', true);
    }
  }

  // ─── OPEN-WORLD & PLAYER STEP ──────────────────────────────────────────────
  function stepPlayer(dt) {
    if (!player.alive) return;

    if (hintCooldown > 0) hintCooldown -= dt;
    if (autoBankCooldown > 0) autoBankCooldown -= dt;
    if (player.fireCd > 0) player.fireCd -= dt;
    if (player.funnelCd > 0) player.funnelCd -= dt;
    if (player.dashT > 0) player.dashT -= dt;
    if (player.dashCd > 0) player.dashCd -= dt;
    if (player.iframeT > 0) player.iframeT -= dt;
    if (player.meleeT > 0) player.meleeT -= dt;
    if (player.meleeWindowT > 0) player.meleeWindowT -= dt;
    if (player.flashT > 0) player.flashT -= dt;
    if (player.stunT > 0) player.stunT -= dt;
    if (player.muzzleT > 0) player.muzzleT = Math.max(0, player.muzzleT - dt);
    if (player.recoilT > 0) player.recoilT = Math.max(0, player.recoilT - dt);
    if (player.justGuardT > 0) player.justGuardT = Math.max(0, player.justGuardT - dt);
    if (player.guardCd > 0) player.guardCd = Math.max(0, player.guardCd - dt);
    if (player.guardBreakT > 0) player.guardBreakT = Math.max(0, player.guardBreakT - dt);
    if (player.saberGlow > 0 && player.meleeT <= 0) player.saberGlow = Math.max(0, player.saberGlow - dt * 4.5);
    if (player.reloadT > 0) {
      player.reloadT -= dt;
      if (player.reloadT <= 0) player.ammo = player.maxAmmo;
    }
    if (lockSnapT > 0) lockSnapT = Math.max(0, lockSnapT - dt);

    // Check if inside Player Base Safe Dome!
    const pb = world.playerBase;
    const distToBase = Math.hypot(player.x - pb.x, player.z - pb.z);
    inPlayerBaseSafe = distToBase <= pb.safeRadius;

    if (inPlayerBaseSafe) {
      const shSpec = SHIELD_UPGRADES[pb.shieldLevel] || SHIELD_UPGRADES[1];
      player.hp = Math.min(player.maxHp, player.hp + shSpec.healRate * dt);
      player.boost = Math.min(player.maxBoost, player.boost + 75 * dt);
      // Auto-bank unbanked Cargo Bay & Cargo Cores into safe permanent Stash!
      if ((profile.cargoBay.length > 0 || profile.cargoCores > 0) && autoBankCooldown <= 0) {
        const partCnt = profile.cargoBay.length;
        const coreCnt = profile.cargoCores;
        profile.stashParts.push(...profile.cargoBay);
        profile.cores += coreCnt;
        profile.cargoBay = [];
        profile.cargoCores = 0;
        profile.stats.extractions++;
        savePlayerProfile(profile);
        autoBankCooldown = 1.0;
        audio.justGuard();
        addRing(pb.x, 0.4, pb.z, 3.0, pb.safeRadius, [0.32, 2.4, 2.6], 0.55);
        showBanner(`EXTRACTION COMPLETE // +${partCnt} 件装备 +${coreCnt}◆ 已安全入库!`, '#7ef2a6', 2.8);
        addPopup(player.x, player.y + 2.4, player.z, '安全入库!!', '#7ef2a6', true);
      }
      // Open Base Hangar with [E]
      if (input.interactQueued) {
        input.interactQueued = false;
        openBaseHangar('workshop');
        return;
      }
    } else if (input.interactQueued) {
      input.interactQueued = false;
      // Outside base, [E] can also conveniently act as quick melee if in combat!
      if (engagement) input.meleeQueued = true;
      else showLockHint('飞回自家基地安全圈内按 [E] 进入机库!');
    }

    const locked = getLockedEnemy();

    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const iLen = Math.hypot(ix, iz);
    if (iLen > 0) { ix /= iLen; iz /= iLen; }

    let targetAimYaw = player.aimYaw;
    if (locked) {
      const dist = Math.hypot(locked.x - player.x, locked.z - player.z);
      const leadT = Math.min(0.28, dist / 88);
      targetAimYaw = Math.atan2(locked.x + locked.vx * leadT - player.x, locked.z + locked.vz * leadT - player.z);
    } else if (iLen > 0) {
      targetAimYaw = Math.atan2(ix, iz);
    }

    // 0. Guard & Just Guard
    if (input.guardPressed) {
      input.guardPressed = false;
      if (!playerStats.canGuard) {
        showLockHint('需在工坊装备副手盾牌解锁 [H] 盾反!');
      } else if (player.guardBreakT <= 0 && player.guardCd <= 0 && player.boost >= 6) {
        player.guarding = true;
        player.justGuardT = playerStats.jgWindow;
        player.meleeT = 0;
        input.chargeT = 0;
        audio.shieldUp();
      }
    }
    if (playerStats.canGuard && input.guardHeld && player.guardBreakT <= 0 && player.boost > 2 && player.dashT <= 0 && player.meleeT <= 0) {
      player.guarding = true;
      player.boost = Math.max(0, player.boost - 9.5 * dt);
      if (player.boost <= 2) { player.guarding = false; player.guardCd = 0.35; }
    } else if (player.guarding) {
      player.guarding = false;
      if (player.guardCd <= 0) player.guardCd = 0.16;
    }
    player.guardPose += ((player.guarding ? 1 : 0) - player.guardPose) * Math.min(1, dt * 22);

    // 1. Quick Step / High-Speed Exploration Boost Dash
    if (input.dashQueued) {
      input.dashQueued = false;
      const cost = engagement ? 18 : 14;
      if (player.dashCd <= 0 && player.boost >= cost) {
        player.boost -= cost;
        player.dashT = 0.24;
        player.dashCd = 0.30;
        player.iframeT = Math.max(player.iframeT, 0.24);
        player.meleeT = 0;
        player.guarding = false;
        const dx = iLen > 0 ? ix : Math.sin(player.aimYaw);
        const dz = iLen > 0 ? iz : Math.cos(player.aimYaw);
        const dSpd = playerStats.dashSpd * (engagement ? 1.0 : 1.38); // Extra cruise burst when exploring 1200m map!
        player.vx = dx * dSpd;
        player.vz = dz * dSpd;
        player.moveYaw = Math.atan2(dx, dz);
        audio.boostDash();
        addRing(player.x, player.y + 0.5, player.z, 0.5, 4.4, [0.35, 1.9, 2.4], 0.22);
        spawnDust(player.x, 0.3, player.z, -player.vx, -player.vz, 5, true);
        spawnGhost(player, [0.22, 0.92, 1.0]);
        if (engagement) checkJustEvade(player);
      }
    }

    // 2. Melee, Backpack Skill, SPA
    if (input.meleeQueued) {
      input.meleeQueued = false;
      if (player.meleeT <= 0.05) triggerMelee(player);
    }
    if (input.funnelQueued) {
      input.funnelQueued = false;
      triggerBackpackSkill(player);
    }
    if (input.spaQueued) {
      input.spaQueued = false;
      triggerSpa(player);
    }

    // 3. Fire / Charged Mega Beam
    if (input.fireHeld && !player.guarding) {
      input.chargeT += dt;
      if (input.chargeT <= 0.22 && player.fireCd <= 0 && player.reloadT <= 0 && player.ammo > 0) {
        player.fireCd = playerStats.wpnFireCd;
        player.ammo--;
        if (player.ammo <= 0) player.reloadT = 1.05;
        fireBeam(player, targetAimYaw, { dmg: playerStats.wpnDmg, speed: 84 });
      }
    } else {
      if (playerStats.chargeMode !== 'none' && input.chargeT >= 0.45 && !player.guarding) {
        fireMegaBeam(player, targetAimYaw, { dmg: playerStats.chargeDmg, width: 1.55, col: [0.45, 2.25, 2.65] });
      }
      input.chargeT = 0;
    }

    // 4. Hover & Boost Regen (Faster cruise speed during EXPLORE so traversing 1200m feels thrilling!)
    const hovering = playerStats.canHover && input.hover && player.boost > 2 && !player.guarding;
    if (hovering) player.boost = Math.max(0, player.boost - 16 * dt);
    else if (player.dashT <= 0 && !player.guarding) {
      const regenMul = engagement ? 1.0 : 1.55;
      player.boost = Math.min(player.maxBoost, player.boost + playerStats.boostRegen * regenMul * dt);
    }

    const exploreCruiseMul = engagement ? 1.0 : 1.48; // 1200m world feels snappy (~20-26s half-map flight!)
    const guardMoveScale = player.guarding ? 0.52 : 1.0;
    const baseAccel = (player.dashT > 0 ? 78 : hovering ? 138 : 155) * playerStats.speedMul * exploreCruiseMul * guardMoveScale;
    const drag = player.dashT > 0 ? 2.4 : player.guarding ? 6.5 : 4.4;
    if (player.meleeT <= 0) {
      player.vx += ix * baseAccel * dt;
      player.vz += iz * baseAccel * dt;
    }
    const damp = Math.exp(-drag * dt);
    player.vx *= damp;
    player.vz *= damp;

    const targetY = hovering ? playerStats.hoverY : (player.dashT > 0 ? 1.85 : 0.92 + Math.sin(time * 5.0) * 0.12);
    player.vy += ((targetY - player.y) * 26 - player.vy * 6.2) * dt;
    player.y = Math.max(0.7, player.y + player.vy * dt);

    if (player.meleeT <= 0) {
      player.aimYaw = wrapAngle(player.aimYaw + wrapAngle(targetAimYaw - player.aimYaw) * Math.min(1, dt * 18));
    }
    const spd = Math.hypot(player.vx, player.vz);
    if (spd > 3.0) {
      const velYaw = Math.atan2(player.vx, player.vz);
      player.moveYaw = wrapAngle(player.moveYaw + wrapAngle(velYaw - player.moveYaw) * Math.min(1, dt * 12));
    } else {
      player.moveYaw = wrapAngle(player.moveYaw + wrapAngle(player.aimYaw - player.moveYaw) * Math.min(1, dt * 8));
    }

    const fwdDot = (player.vx * Math.sin(player.moveYaw) + player.vz * Math.cos(player.moveYaw)) / 36;
    const aimFwdDot = (player.vx * Math.sin(player.aimYaw) + player.vz * Math.cos(player.aimYaw)) / 34;
    const latDot = (player.vx * Math.cos(player.aimYaw) - player.vz * Math.sin(player.aimYaw)) / 34;
    player.aimFwdDot = aimFwdDot;
    player.aimLatDot = latDot;
    const dashBankBoost = player.dashT > 0 ? 1.45 : 1.0;
    player.bank += (clamp(-latDot * 0.56 * dashBankBoost, -0.68, 0.68) - player.bank) * Math.min(1, dt * 13);
    const wantPitch = (locked ? aimFwdDot * 0.42 : fwdDot * 0.42) + (player.meleeT > 0 ? 0.34 : 0);
    player.pitch += (clamp(wantPitch, -0.36, 0.54) - player.pitch) * Math.min(1, dt * 13);
    const targetWing = hovering || player.dashT > 0 ? 1.15 : 0.30 + Math.min(0.55, spd / 44);
    player.wingOpen += (targetWing - player.wingOpen) * Math.min(1, dt * 11);
    const targetLeg = (locked && aimFwdDot < -0.18)
      ? clamp(aimFwdDot * 0.65, -0.58, 0)
      : clamp(spd / 32 + (hovering ? 0.35 : 0), 0, 0.92);
    player.legSweep += (targetLeg - player.legSweep) * Math.min(1, dt * 11);

    player.prevX = player.x; player.prevZ = player.z;
    const bound = WORLD_HALF - 14;
    player.x = clamp(player.x + player.vx * dt, -bound, bound);
    player.z = clamp(player.z + player.vz * dt, -bound, bound);
    resolveRockCollisions(player);

    // Keep sliding local scorch decal window centered near the player!
    engine.updateDecalCenter(player.x, player.z);

    // Tactical Engagement Ring Flee / Disengage Logic!
    if (engagement) {
      const dRing = Math.hypot(player.x - engagement.cx, player.z - engagement.cz);
      if (dRing >= engagement.radius - 2.2) {
        engagement.fleeTimer += dt;
        // Soft boundary tension until full 1.2s push breaks free!
        if (dRing > engagement.radius + 1.5 && engagement.fleeTimer < 1.2) {
          const ang = Math.atan2(player.x - engagement.cx, player.z - engagement.cz);
          player.x = engagement.cx + Math.sin(ang) * (engagement.radius + 1.5);
          player.z = engagement.cz + Math.cos(ang) * (engagement.radius + 1.5);
        }
        if (engagement.fleeTimer >= 1.2) {
          disengageCombat();
        }
      } else {
        engagement.fleeTimer = Math.max(0, engagement.fleeTimer - dt * 2.2);
      }
    }

    // Danger Ring transition banner during exploration!
    const curRing = getDangerRingAt(player.x, player.z);
    if (curRing.ring !== lastDangerRing) {
      lastDangerRing = curRing.ring;
      if (!engagement) {
        showBanner(`${curRing.name} // ${curRing.tag}`, curRing.color, 2.0);
      }
    }

    // Scorch drift tracks & dust
    if (spd > 12 && player.y < 2.6) {
      const rx = Math.cos(player.moveYaw) * 0.65, rz = -Math.sin(player.moveYaw) * 0.65;
      const str = player.dashT > 0 ? 0.55 : 0.26;
      engine.stampDriftLine(player.prevX - rx, player.prevZ - rz, player.x - rx, player.z - rz, 3.2, str);
      engine.stampDriftLine(player.prevX + rx, player.prevZ + rz, player.x + rx, player.z + rz, 3.2, str);
      player.trackTimer -= dt;
      if (player.trackTimer <= 0) {
        player.trackTimer = player.dashT > 0 ? 0.028 : 0.07;
        spawnDust(player.x - Math.sin(player.moveYaw) * 1.4, 0.35, player.z - Math.cos(player.moveYaw) * 1.4, -player.vx, -player.vz, player.dashT > 0 ? 2 : 1, true);
      }
    }

    const backX = player.x - Math.sin(player.aimYaw) * 1.1;
    const backZ = player.z - Math.cos(player.aimYaw) * 1.1;
    player.thrusterTrail.push({ x: backX, y: player.y + 1.0, z: backZ, w: player.dashT > 0 ? 0.72 : 0.34 });
    if (player.thrusterTrail.length > 16) player.thrusterTrail.shift();

    if (player.dashT > 0 && Math.random() < 0.55) spawnGhost(player, [0.22, 0.92, 1.0]);
    if (customBuild && customBuild.ionFx && Math.random() < 0.65) {
      const a = Math.random() * Math.PI * 2;
      const rad = 1.1 + Math.random() * 1.4;
      const warm = Math.random() < 0.28;
      particles.push({
        kind: 'spark',
        x: player.x + Math.cos(a) * rad, y: player.y + 0.2 + Math.random() * 2.2, z: player.z + Math.sin(a) * rad,
        vx: -Math.sin(a) * 3.5 + player.vx * 0.25, vy: 3.2 + Math.random() * 4.2, vz: Math.cos(a) * 3.5 + player.vz * 0.25,
        r: warm ? 2.8 : 0.32, g: warm ? 1.85 : 2.5, b: warm ? 0.35 : 3.1,
        size: 0.24 + Math.random() * 0.24, grow: -0.32, life: 0.36 + Math.random() * 0.26, maxLife: 0.62,
      });
    }
    audio.setThruster(clamp(spd / 48 + (hovering ? 0.45 : 0), 0.04, 1));
  }

  // Step roaming patrols, rival base discovery/respawn, loot pickup, wreckage recovery & allied base garrison!
  function stepOpenWorld(dt) {
    // 1. Player Base idle turret sweep & Allied Garrison patrol
    const pb = world.playerBase;
    for (const t of pb.turrets) {
      if (t.alive) t.aimYaw = wrapAngle(t.aimYaw + dt * 0.45);
    }
    if (allyGarrison && allyGarrison.alive) {
      const orb = time * 0.42;
      const gx = pb.x + Math.sin(orb) * 14.0;
      const gz = pb.z + Math.cos(orb) * 14.0;
      allyGarrison.aimYaw = Math.atan2(gx - allyGarrison.x, gz - allyGarrison.z);
      allyGarrison.moveYaw = allyGarrison.aimYaw;
      allyGarrison.x += (gx - allyGarrison.x) * Math.min(1, dt * 3.2);
      allyGarrison.z += (gz - allyGarrison.z) * Math.min(1, dt * 3.2);
      allyGarrison.y = 1.15 + Math.sin(time * 3.2) * 0.16;
      allyGarrison.wingOpen = 0.55;
    }

    // 2. Rival Bases discovery, idle turret sweep, raid respawn & encounter trigger
    for (const rb of world.rivalBases) {
      if (rb.raided) {
        rb.respawnTimer -= dt;
        if (rb.respawnTimer <= 0) {
          rb.raided = false;
          rb.shieldHp = rb.shieldMaxHp;
          rb.turrets = createBaseTurrets(rb);
        }
        continue;
      }
      const dist = Math.hypot(player.x - rb.x, player.z - rb.z);
      if (!rb.discovered && dist < 210) {
        rb.discovered = true;
        audio.lockBeep();
        showBanner(`INTEL // 发现敌方基地: ${rb.name}`, '#ff7a58', 2.2);
      }
      if (!engagement && dist < rb.engageRadius) {
        startRivalBaseRaid(rb);
      }
      for (const t of rb.turrets) {
        if (t.alive && (!engagement || engagement.base !== rb)) {
          t.aimYaw = wrapAngle(t.aimYaw + dt * 0.55);
        }
      }
    }

    // 3. Roaming Patrols movement, respawn & seamless encounter trigger
    for (const p of world.patrols) {
      if (!p.alive) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) { p.alive = true; p.x = p.homeX; p.z = p.homeZ; }
        continue;
      }
      // Pause patrol wandering if currently engaged
      if (engagement && engagement.patrol === p) continue;

      p.roamAngle += (p.roamSpeed / Math.max(12, p.roamRad)) * dt;
      p.x = p.homeX + Math.sin(p.roamAngle) * p.roamRad;
      p.z = p.homeZ + Math.cos(p.roamAngle) * p.roamRad;

      if (!engagement && player.alive && !inPlayerBaseSafe) {
        const triggerDist = p.ring === 4 ? 54 : 33;
        if (Math.hypot(player.x - p.x, player.z - p.z) < triggerDist) {
          startPatrolEncounter(p);
        }
      }
    }

    // 4. Pick up glowing 3D Field Loot Drops -> On-Board Cargo Bay!
    for (let i = world.lootDrops.length - 1; i >= 0; i--) {
      const ld = world.lootDrops[i];
      ld.life -= dt;
      if (ld.life <= 0) { world.lootDrops.splice(i, 1); continue; }
      const d = Math.hypot(player.x - ld.x, player.z - ld.z);
      if (d < 5.2 && player.alive) {
        if (ld.partItem) {
          profile.cargoBay.push(ld.partItem);
          const rm = RARITY_META[ld.partItem.rarity] || RARITY_META.common;
          addPopup(ld.x, 1.8, ld.z, `+ ${ld.partItem.name} [货舱]`, rm.color, true);
        }
        if (ld.cores > 0) {
          profile.cargoCores += ld.cores;
          addPopup(ld.x, 1.4, ld.z, `+${ld.cores}◆ 晶核 [货舱]`, '#ffe45e', false);
        }
        audio.funnelDeploy();
        addRing(ld.x, 0.35, ld.z, 0.5, 4.5, (RARITY_META[ld.rarity] || RARITY_META.common).rgb.map((v) => v * 2.2), 0.28);
        world.lootDrops.splice(i, 1);
      }
    }

    // 5. Hardcore Corpse-Run Wreckage Beacon Recovery!
    for (let i = world.wreckageBeacons.length - 1; i >= 0; i--) {
      const wb = world.wreckageBeacons[i];
      wb.life -= dt;
      if (wb.life <= 0) { world.wreckageBeacons.splice(i, 1); continue; }
      if (player.alive && Math.hypot(player.x - wb.x, player.z - wb.z) < 6.0) {
        profile.cargoBay.push(...wb.parts);
        profile.cargoCores += wb.cores;
        audio.justGuard();
        addRing(wb.x, 0.4, wb.z, 1.0, 12.0, [2.6, 2.2, 0.45], 0.45);
        showBanner(`WRECKAGE RECOVERED // 已找回 ${wb.parts.length} 件遗失装备 & ${wb.cores}◆ 进货舱!`, '#ffe45e', 2.8);
        addPopup(wb.x, 2.2, wb.z, '☠ 残骸装备已回收!', '#ffe45e', true);
        world.wreckageBeacons.splice(i, 1);
      }
    }
  }

  function stepActiveEnemies(dt) {
    if (!engagement) return;
    let anyAlive = false;

    for (const e of activeEnemies) {
      if (!e.alive) continue;
      anyAlive = true;
      if (e.fireCd > 0) e.fireCd -= dt;
      if (e.funnelCd > 0) e.funnelCd -= dt;
      if (e.flashT > 0) e.flashT -= dt;
      if (e.stunT > 0) e.stunT -= dt;
      if (e.muzzleT > 0) e.muzzleT = Math.max(0, e.muzzleT - dt);
      if (e.recoilT > 0) e.recoilT = Math.max(0, e.recoilT - dt);
      if (e.brokenT > 0) { e.brokenT -= dt; if (e.brokenT <= 0) e.stagger = 0; }
      else if (e.stagger > 0) e.stagger = Math.max(0, e.stagger - 4.0 * dt);

      // 1. Rival Base Rotating Auto-Laser Turret!
      if (e.kind === 'turret') {
        const dx = player.x - e.x, dz = player.z - e.z;
        const dist = Math.hypot(dx, dz) || 1;
        const aim = Math.atan2(dx, dz);
        e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * 4.5));
        if (e.turretRef) {
          e.turretRef.aimYaw = e.aimYaw;
          if (e.turretRef.flashT > 0) e.turretRef.flashT -= dt;
        }
        const tSpec = TURRET_UPGRADES[e.baseRef?.turretLevel || 1] || TURRET_UPGRADES[1];
        if (player.alive && e.fireCd <= 0 && dist < 56) {
          fireBeam(e, e.aimYaw, { speed: 46, dmg: tSpec.dmg, col: [2.6, 0.32, 0.16], width: 0.42 });
          e.fireCd = tSpec.fireCd + Math.random() * 0.35;
        }
        continue;
      }

      // 2. MA Boss Wing Pod
      if (e.kind === 'ma_pod') {
        const ma = e.parentBoss;
        if (!ma || !ma.alive) { e.alive = false; continue; }
        const cx = Math.cos(ma.aimYaw), sx = Math.sin(ma.aimYaw);
        e.x = ma.x + cx * e.podSide * 4.55 - sx * 0.25;
        e.z = ma.z - sx * e.podSide * 4.55 - cx * 0.25;
        e.y = ma.y + 0.55;
        if (player.alive && ma.brokenT <= 0 && ma.sweepActiveT <= 0) {
          const aim = Math.atan2(player.x - e.x, player.z - e.z);
          e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * 5.0));
          if (e.fireCd <= 0 && Math.hypot(player.x - e.x, player.z - e.z) < 62) {
            const fx = Math.sin(e.aimYaw), fz = Math.cos(e.aimYaw);
            fireBeam(e, e.aimYaw - 0.04, { mx: e.x + fx * 2.4, my: e.y + 0.1, mz: e.z + fz * 2.4, speed: 44, dmg: 30, width: 0.44, col: [2.5, 0.55, 0.18] });
            fireBeam(e, e.aimYaw + 0.04, { mx: e.x + fx * 2.4, my: e.y + 0.1, mz: e.z + fz * 2.4, speed: 44, dmg: 30, width: 0.44, col: [2.5, 0.55, 0.18] });
            e.fireCd = (ma.phase === 2 ? 1.6 : 2.2) + Math.random() * 0.4;
          }
        }
        continue;
      }

      // 3. Center Ring 4 Colossal MA-09 Boss
      if (e.kind === 'ma_boss') {
        if (e.repulsorCd > 0) e.repulsorCd -= dt;
        e.y = 2.6 + Math.sin(time * 2.4) * 0.24 - (e.brokenT > 0 ? 0.65 : 0);
        if (player.alive && e.brokenT <= 0) {
          const dx = player.x - e.x, dz = player.z - e.z;
          const dist = Math.hypot(dx, dz) || 1;
          const aim = Math.atan2(dx, dz);
          if (e.sweepTelegraphT > 0) {
            e.sweepTelegraphT -= dt;
            e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(e.sweepStartYaw - e.aimYaw) * Math.min(1, dt * 6));
            if (e.sweepTelegraphT <= 0) {
              e.sweepActiveT = e.sweepDur; e.sweepCurYaw = e.sweepStartYaw; e.sweepDodged = false;
              audio.megaBeam(); addShake(1.4);
            }
          } else if (e.sweepActiveT > 0) {
            e.sweepActiveT -= dt;
            const u = 1 - Math.max(0, e.sweepActiveT) / e.sweepDur;
            e.sweepCurYaw = wrapAngle(e.sweepStartYaw + e.sweepDir * e.sweepSpan * u);
            e.aimYaw = e.sweepCurYaw;
            const fx = Math.sin(e.sweepCurYaw), fz = Math.cos(e.sweepCurYaw);
            const sx0 = e.x + fx * 4.2, sz0 = e.z + fz * 4.2;
            const wx = player.x - sx0, wz = player.z - sz0;
            const proj = clamp(wx * fx + wz * fz, 0, 54);
            const cx = sx0 + fx * proj, cz = sz0 + fz * proj;
            if (Math.hypot(player.x - cx, player.z - cz) <= player.radius + 1.45) {
              if (player.y > 3.1) {
                if (!e.sweepDodged) { e.sweepDodged = true; addPopup(player.x, player.y + 1.6, player.z, 'AERIAL CLEAR!', '#6ef7ff', true); }
              } else if (player.iframeT <= 0) {
                const gRes = tryGuardHit(player, e, 130, player.x, player.y + 1.1, player.z, { isBeamSweep: true, iframeDur: 0.65 });
                if (gRes === 'none') {
                  damageMech(player, 110, e, { kx: fx * 24, kz: fz * 24, launchY: 7 });
                  player.iframeT = Math.max(player.iframeT, 0.45);
                }
              }
            }
          } else {
            e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * 2.2));
            e.aiTimer -= dt;
            if (e.aiTimer <= 0) { e.aiTimer = 2.5 + Math.random() * 1.4; e.aiStrafe = -e.aiStrafe; }
            const radPush = dist > 30 ? 1 : dist < 18 ? -0.7 : 0;
            const acc = e.phase === 2 ? 25 : 18;
            e.vx += (Math.sin(aim) * radPush + Math.cos(aim) * e.aiStrafe * 0.75) * acc * dt;
            e.vz += (Math.cos(aim) * radPush - Math.sin(aim) * e.aiStrafe * 0.75) * acc * dt;
            if (e.fireCd <= 0) {
              if (Math.random() < 0.48) {
                e.sweepDir = Math.random() < 0.5 ? 1 : -1;
                e.sweepSpan = 2.2; e.sweepDur = 1.75;
                e.sweepStartYaw = wrapAngle(aim - e.sweepDir * e.sweepSpan * 0.5);
                e.sweepTelegraphT = 1.05;
                audio.warnBeep();
                addPopup(e.x, e.y + 3.2, e.z, 'SWEEP LASER! [SPACE / H]', '#ff5838', true);
                e.fireCd = 5.0;
              } else {
                for (let k = -2; k <= 2; k++) {
                  fireBeam(e, aim + k * 0.16, { mx: e.x + Math.sin(aim) * 4.0, my: e.y - 0.3, mz: e.z + Math.cos(aim) * 4.0, speed: 42, dmg: 38, width: 0.52, col: [2.6, 0.45, 0.16] });
                }
                e.fireCd = 2.2;
              }
            }
            if (e.funnelCd <= 0) { e.funnelCd = 6.2; launchMissiles(e, 6, false); }
          }
        }
        e.vx *= Math.exp(-3.0 * dt); e.vz *= Math.exp(-3.0 * dt);
        e.x += e.vx * dt; e.z += e.vz * dt;
        // Keep inside engagement ring
        const dC = Math.hypot(e.x - engagement.cx, e.z - engagement.cz);
        if (dC > engagement.radius - 8) {
          const a = Math.atan2(e.x - engagement.cx, e.z - engagement.cz);
          e.x = engagement.cx + Math.sin(a) * (engagement.radius - 8);
          e.z = engagement.cz + Math.cos(a) * (engagement.radius - 8);
        }
        e.moveYaw = e.aimYaw;
        continue;
      }

      // 4. Normal, Sniper & Guofeng Ace / Garrison Mechs
      const isBoss = e.kind === 'boss';
      const isSniper = e.kind === 'sniper';
      const floorY = isBoss ? 1.15 : 0.9;
      if (e.y > floorY || e.vy > 0) {
        e.vy -= 36 * dt; e.y += e.vy * dt;
        if (e.y < floorY) { e.y = floorY; e.vy = 0; }
      }
      if (player.alive && e.stunT <= 0 && e.brokenT <= 0) {
        const dx = player.x - e.x, dz = player.z - e.z;
        const dist = Math.hypot(dx, dz) || 1;
        const aim = Math.atan2(dx, dz);
        if (e.telegraphT > 0) {
          e.telegraphT -= dt;
          if (e.telegraphT > 0.25) e.telegraphYaw = wrapAngle(e.telegraphYaw + wrapAngle(aim - e.telegraphYaw) * Math.min(1, dt * 4.2));
          e.aimYaw = e.telegraphYaw;
          if (e.telegraphT <= 0) {
            fireMegaBeam(e, e.telegraphYaw, { dmg: isBoss ? 115 : 85, width: isBoss ? 1.45 : 1.0, col: isBoss ? [2.6, 0.55, 0.18] : [2.5, 0.22, 0.65], dur: 0.34 });
          }
        } else {
          e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * (isBoss ? 6.5 : 4.5)));
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiTimer = (isBoss ? 1.2 : 1.85) + Math.random() * 1.1;
            e.aiStrafe = -e.aiStrafe;
            if (isBoss && Math.random() < 0.5) {
              const dashA = aim + e.aiStrafe * 1.15;
              e.vx += Math.sin(dashA) * 32; e.vz += Math.cos(dashA) * 32;
              spawnGhost(e, [1.0, 0.28, 0.18]);
            }
          }
          const prefer = isSniper ? 30 : isBoss ? 19 : 21;
          const radPush = dist > prefer + 4 ? 1 : dist < prefer - 5 ? -0.85 : 0;
          const acc = isBoss ? 50 : isSniper ? 28 : 32;
          e.vx += (Math.sin(aim) * radPush + Math.cos(aim) * e.aiStrafe * 0.85) * acc * dt;
          e.vz += (Math.cos(aim) * radPush - Math.sin(aim) * e.aiStrafe * 0.85) * acc * dt;
          if (e.fireCd <= 0 && dist < 52) {
            if (isSniper) {
              e.telegraphMax = 0.9; e.telegraphT = 0.9; e.telegraphYaw = aim;
              audio.warnBeep(); e.fireCd = 3.5 + Math.random() * 0.9;
            } else if (isBoss) {
              if (Math.random() < 0.32) {
                e.telegraphMax = 0.92; e.telegraphT = 0.92; e.telegraphYaw = aim;
                audio.warnBeep(); e.fireCd = 2.8;
              } else {
                fireBeam(e, aim - 0.08, { speed: 44, dmg: 32, col: [2.4, 0.65, 0.22], width: 0.42 });
                fireBeam(e, aim + 0.08, { speed: 44, dmg: 32, col: [2.4, 0.65, 0.22], width: 0.42 });
                e.fireCd = 1.35;
              }
            } else {
              fireBeam(e, aim + (Math.random() - 0.5) * 0.12, { speed: 36, dmg: 22, col: [2.3, 0.95, 0.25] });
              e.fireCd = 1.7 + Math.random() * 0.7;
            }
          }
          if (isBoss && e.funnelCd <= 0 && dist < 48) { e.funnelCd = 5.8; launchMissiles(e, 4, false); }
        }
      }
      e.vx *= Math.exp(-3.8 * dt); e.vz *= Math.exp(-3.8 * dt);
      e.prevX = e.x; e.prevZ = e.z;
      e.x += e.vx * dt; e.z += e.vz * dt;
      // Stay within Tactical Engagement Ring!
      const dC = Math.hypot(e.x - engagement.cx, e.z - engagement.cz);
      if (dC > engagement.radius - 4) {
        const a = Math.atan2(e.x - engagement.cx, e.z - engagement.cz);
        e.x = engagement.cx + Math.sin(a) * (engagement.radius - 4);
        e.z = engagement.cz + Math.cos(a) * (engagement.radius - 4);
      }
      resolveRockCollisions(e);
      const spd = Math.hypot(e.vx, e.vz);
      if (spd > 2) e.moveYaw = wrapAngle(e.moveYaw + wrapAngle(Math.atan2(e.vx, e.vz) - e.moveYaw) * Math.min(1, dt * 7));
      e.pitch = e.brokenT > 0 ? -0.35 : clamp(spd / 45, 0, 0.3);
      e.legSweep = clamp(spd / 32, 0, 0.55);
      e.wingOpen = isBoss ? 0.58 + Math.min(0.4, spd / 40) : 0.2;
    }

    // Victory condition inside engagement!
    if (engagement.kind === 'patrol' && !anyAlive && player.alive) {
      completeEngagementVictory();
    } else if (engagement.kind === 'rival_base' && player.alive) {
      const b = engagement.base;
      const guardAlive = activeEnemies.some((e) => e.alive && e.kind === 'boss');
      if (!guardAlive && b.shieldHp <= 0) {
        completeEngagementVictory();
      }
    }
  }

  function stepProjectilesAndFunnels(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.life -= dt;
      if (p.life <= 0) { projectiles.splice(i, 1); continue; }
      if (hitsRock(p.x, p.y, p.z)) { spawnSparks(p.x, p.y, p.z, 6, p.col, 14); projectiles.splice(i, 1); continue; }

      const targets = p.team === 'player' ? activeEnemies : [player];
      let hit = false;
      for (const t of targets) {
        if (!t || !t.alive) continue;
        if (Math.hypot(t.x - p.x, t.z - p.z) <= t.radius + 0.75 && Math.abs(t.y + 1.0 - p.y) < 4.5) {
          const gRes = tryGuardHit(t, p.owner, p.dmg, p.x, p.y, p.z, { iframeDur: 0.25 });
          if (gRes === 'none') {
            const sp = Math.hypot(p.vx, p.vz) || 1;
            damageMech(t, p.dmg, p.owner, { kx: (p.vx / sp) * 7, kz: (p.vz / sp) * 7, staggerDmg: p.stagger });
            spawnSparks(p.x, p.y, p.z, 8, p.col, 16);
            if (p.owner === player) audio.hitImpact(false);
          }
          hit = true; break;
        }
      }
      // Player shot hitting Rival Base Shield Dome directly when shield is up!
      if (!hit && p.team === 'player' && engagement && engagement.kind === 'rival_base' && engagement.base.shieldHp > 0) {
        const b = engagement.base;
        const dB = Math.hypot(p.x - b.x, p.z - b.z);
        if (Math.abs(dB - b.safeRadius) < 2.2) {
          damageRivalBaseShield(b, p.dmg, p.x, p.z);
          hit = true;
        }
      }
      if (hit) projectiles.splice(i, 1);
    }

    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.age += dt; m.life -= dt;
      if (m.target && m.target.alive && m.age > 0.14) {
        const des = Math.atan2(m.target.x - m.x, m.target.z - m.z);
        const cur = Math.atan2(m.vx, m.vz);
        const nextA = cur + clamp(wrapAngle(des - cur), -m.turnRate * dt, m.turnRate * dt);
        const sp = Math.min(m.maxSpd, Math.hypot(m.vx, m.vz) + 46 * dt);
        m.vx = Math.sin(nextA) * sp; m.vz = Math.cos(nextA) * sp;
        m.vy += ((m.target.y + 1.1 - m.y) * 5.0 - m.vy * 3.2) * dt;
      } else { m.vy -= 9 * dt; }
      m.x += m.vx * dt; m.y = Math.max(0.5, m.y + m.vy * dt); m.z += m.vz * dt;
      m.trail.push({ x: m.x, y: m.y, z: m.z });
      if (m.trail.length > 18) m.trail.shift();
      if (m.life <= 0) { spawnExplosion(m.x, m.y, m.z, false); missiles.splice(i, 1); continue; }
      const targets = m.team === 'player' ? activeEnemies : [player];
      let hit = false;
      for (const t of targets) {
        if (!t || !t.alive) continue;
        if (Math.hypot(t.x - m.x, t.z - m.z) <= t.radius + 1.0) {
          const gRes = tryGuardHit(t, m.owner, m.dmg, m.x, m.y, m.z, { iframeDur: 0.30 });
          if (gRes === 'none') {
            const sp = Math.hypot(m.vx, m.vz) || 1;
            damageMech(t, m.dmg, m.owner, { kx: (m.vx / sp) * 14, kz: (m.vz / sp) * 14, launchY: 4.5, staggerDmg: m.stagger });
            spawnExplosion(m.x, m.y, m.z, false);
          }
          hit = true; break;
        }
      }
      if (hit) missiles.splice(i, 1);
    }

    for (let i = funnels.length - 1; i >= 0; i--) {
      const f = funnels[i];
      f.life -= dt;
      if (!f.target || !f.target.alive) f.target = findNearestEnemy(f.x, f.z);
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
          f.fireT = 0.42; f.shotsLeft--;
          const t = f.target;
          megaBeams.push({ x0: f.x, y0: f.y, z0: f.z, x1: t.x, y1: t.y + 1.1, z1: t.z, width: 0.40, col: [0.35, 2.35, 2.6], life: 0.16, maxLife: 0.16 });
          audio.beam(1.38, 0.06);
          damageMech(t, 44, f.owner, { staggerDmg: 7 });
          spawnSparks(t.x, t.y + 1.1, t.z, 6, [0.4, 2.2, 2.5], 15);
        }
      } else {
        const dx = player.x - f.x, dy = player.y + 1.8 - f.y, dz = player.z - f.z;
        f.vx += (dx * 16 - f.vx * 4) * dt; f.vy += (dy * 14 - f.vy * 4) * dt; f.vz += (dz * 16 - f.vz * 4) * dt;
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
    for (let i = megaBeams.length - 1; i >= 0; i--) { megaBeams[i].life -= dt; if (megaBeams[i].life <= 0) megaBeams.splice(i, 1); }
    for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].life -= dt; if (slashes[i].life <= 0) slashes.splice(i, 1); }
    for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
    for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i].life -= dt; if (ghosts[i].life <= 0) ghosts.splice(i, 1); }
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
      p.life -= dt; p.y += p.vy * dt; p.vy *= Math.exp(-3.5 * dt);
      if (p.life <= 0) popups.splice(i, 1);
    }
    for (const em of nightEmbers) {
      em.ox += (em.vx + Math.sin(time * 1.4 + em.phase) * 0.9) * dt;
      em.y += em.vy * dt;
      em.oz += (em.vz + Math.cos(time * 1.1 + em.phase) * 0.6) * dt;
      if (em.y > 18 || em.ox > 75) { em.ox = -75 + Math.random() * 90; em.y = 0.4 + Math.random() * 2.0; em.oz = (Math.random() - 0.5) * 110; }
    }
  }

  // ─── SEAMLESS 3-STATE DAMPED CAMERA (95m EXPLORE <-> 48m COMBAT <-> BASE HANGAR) ───
  function stepCamera(rawDt) {
    const aspect = input.viewW / Math.max(1, input.viewH);

    // Target camera blend: 1 in Title / Base Hangar orbit, 0 in World (Explore / Combat)
    const wantOrbit = (mode === 'title' || mode === 'base_hangar') ? 1 : 0;
    cam.hangarBlend += (wantOrbit - cam.hangarBlend) * (1 - Math.exp(-6.5 * rawDt));

    if (wantOrbit > 0.5) {
      cam.orbitAngle += rawDt * 0.36;
    }

    // Compute World / Combat Top-Down Camera Position
    const spd = player ? Math.hypot(player.vx, player.vz) : 0;
    const isCombat = !!engagement;
    // EXPLORE: ~95m altitude panoramic view | COMBAT: ~48m tight tactical zoom (~0.45s transition!)
    cam.targetHeight = isCombat ? (48 * cam.zoomOffset) : ((94 + Math.min(12, spd * 0.25)) * cam.zoomOffset);
    cam.targetBackZ  = isCombat ? (32 * cam.zoomOffset) : ((63 + Math.min(8, spd * 0.16)) * cam.zoomOffset);

    const zoomRate = 1 - Math.exp(-7.2 * rawDt); // Smooth ~0.45s feel!
    cam.height += (cam.targetHeight - cam.height) * zoomRate;
    cam.backZ  += (cam.targetBackZ  - cam.backZ)  * zoomRate;

    let tx = player ? player.x : world.playerBase.x;
    let tz = player ? player.z : world.playerBase.z;
    if (isCombat && player && player.alive) {
      const locked = getLockedEnemy();
      if (locked) {
        tx = player.x * 0.68 + locked.x * 0.32;
        tz = player.z * 0.68 + locked.z * 0.32;
      }
    }
    const followRate = 1 - Math.exp(-6.0 * rawDt);
    cam.x += (tx - cam.x) * followRate;
    cam.z += (tz - cam.z) * followRate;

    if (cam.shakeMag > 0.02) {
      cam.shakeX = (Math.random() - 0.5) * 2 * cam.shakeMag;
      cam.shakeZ = (Math.random() - 0.5) * 2 * cam.shakeMag;
      cam.shakeMag *= Math.exp(-15 * rawDt);
    } else {
      cam.shakeX = 0; cam.shakeZ = 0; cam.shakeMag = 0;
    }

    const worldEye = [cam.x + cam.shakeX, cam.height, cam.z + cam.backZ + cam.shakeZ];
    const worldLook = [cam.x + cam.shakeX, 0, cam.z + cam.shakeZ];

    // Orbit Hangar / Title Camera Position right on your Fortified Base Helipad!
    const px = player ? player.x : world.playerBase.x;
    const pz = player ? player.z : world.playerBase.z;
    const orbDist = mode === 'title' ? 22.0 : 15.6;
    const orbH = mode === 'title' ? 12.8 : 8.6;
    const orbitEye = [px + Math.sin(cam.orbitAngle) * orbDist, orbH, pz + Math.cos(cam.orbitAngle) * orbDist];
    const orbitLook = [px, 1.9, pz];

    const b = cam.hangarBlend;
    const eyeX = worldEye[0] + (orbitEye[0] - worldEye[0]) * b;
    const eyeY = worldEye[1] + (orbitEye[1] - worldEye[1]) * b;
    const eyeZ = worldEye[2] + (orbitEye[2] - worldEye[2]) * b;
    const lkX  = worldLook[0] + (orbitLook[0] - worldLook[0]) * b;
    const lkY  = worldLook[1] + (orbitLook[1] - worldLook[1]) * b;
    const lkZ  = worldLook[2] + (orbitLook[2] - worldLook[2]) * b;

    cam.pos = [eyeX, eyeY, eyeZ];
    mat4Perspective(projMat, (40 * Math.PI) / 180, aspect, 0.8, 520.0);
    mat4LookAt(viewMat, eyeX, eyeY, eyeZ, lkX, lkY, lkZ, 0, 1, 0);
    mat4Multiply(vpMat, projMat, viewMat);
    mat4Invert(invVPMat, vpMat);
  }

  function step(rawDt) {
    const dt0 = Math.min(0.05, Math.max(0.001, rawDt));
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt0 * 2.8);
    if (chroma > 0) chroma = Math.max(0, chroma - dt0 * 3.2);
    if (bannerT > 0) bannerT = Math.max(0, bannerT - dt0);
    decalFadeTimer += dt0;
    if (decalFadeTimer > 0.12) { decalFadeTimer = 0; engine.fadeDecalEmbers(); }

    if (mode !== 'world') {
      time += dt0;
      audio.setThruster(0);
      if (player) {
        player.y = 0.96 + Math.sin(time * 2.6) * 0.08;
        player.wingOpen = 0.56 + Math.sin(time * 1.8) * 0.12;
        const activeBuild = previewBuildOverride || customBuild;
        if (activeBuild && activeBuild.ionFx && Math.random() < 0.55) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.0 + Math.random() * 1.3;
          particles.push({
            kind: 'spark',
            x: player.x + Math.cos(a) * r, y: player.y + 0.2 + Math.random() * 2.0, z: player.z + Math.sin(a) * r,
            vx: -Math.sin(a) * 2.6, vy: 3.0 + Math.random() * 3.5, vz: Math.cos(a) * 2.6,
            r: 0.35, g: 2.4, b: 3.0, size: 0.22 + Math.random() * 0.22, grow: -0.25, life: 0.42 + Math.random() * 0.28, maxLife: 0.70,
          });
        }
      }
      // Keep base turrets & ally garrison alive in background during Title/Hangar!
      for (const t of world.playerBase.turrets) if (t.alive) t.aimYaw = wrapAngle(t.aimYaw + dt0 * 0.4);
      stepEffects(dt0);
      stepCamera(dt0);
      return;
    }

    if (hitstop > 0) { hitstop -= dt0; stepCamera(dt0); return; }

    let timeScale = 1.0;
    if (slowMo > 0) {
      slowMo -= dt0; timeScale = 0.24;
      slowMoBlend += (1 - slowMoBlend) * Math.min(1, dt0 * 14);
    } else {
      slowMoBlend *= Math.exp(-8 * dt0);
    }
    const dt = dt0 * timeScale;
    time += dt;
    if (comboT > 0) { comboT -= dt0; if (comboT <= 0) combo = 0; }

    stepPlayer(dt);
    stepOpenWorld(dt);
    stepActiveEnemies(dt);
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

    if (player && player.alive) {
      const bx = player.x - Math.sin(player.aimYaw) * 1.6;
      const bz = player.z - Math.cos(player.aimYaw) * 1.6;
      addL(bx, player.y + 1.0, bz, player.dashT > 0 ? 22 : 16, 0.28, 0.88, 1.0, player.dashT > 0 ? 1.9 : 1.25);
      if (mode === 'title' || mode === 'base_hangar') {
        addL(player.x + 5.0, player.y + 5.0, player.z + 5.5, 26, 0.75, 0.90, 1.0, 1.6);
        addL(player.x - 5.0, player.y + 2.5, player.z - 4.5, 22, 1.0, 0.55, 0.22, 1.2);
      }
      if (player.guarding) {
        const isJG = player.justGuardT > 0;
        addL(player.x + Math.sin(player.aimYaw) * 1.8, player.y + 1.4, player.z + Math.cos(player.aimYaw) * 1.8, 14, isJG ? 1.0 : 0.28, isJG ? 0.88 : 0.92, isJG ? 0.32 : 1.0, isJG ? 2.0 : 1.3);
      }
    }

    // Player Base & visible Rival Bases illumination!
    const allBases = [world.playerBase, ...world.rivalBases];
    for (const b of allBases) {
      if (Math.hypot(b.x - cam.x, b.z - cam.z) < 160) {
        if (b.faction === 'player') addL(b.x, 4.5, b.z, 34, 0.22, 0.88, 1.0, 1.35);
        else if (!b.raided) addL(b.x, 4.5, b.z, 34, 1.0, 0.28, 0.16, 1.4);
      }
    }

    // Nearby roaming patrols glow softly in the dark wasteland so you can spot them from 95m altitude!
    for (const p of world.patrols) {
      if (!p.alive || (engagement && engagement.patrol === p)) continue;
      if (Math.hypot(p.x - cam.x, p.z - cam.z) < 145) {
        if (p.ring === 4) addL(p.x, 3.5, p.z, 28, 1.0, 0.22, 0.30, 1.7);
        else if (p.ring === 3) addL(p.x, 2.5, p.z, 20, 0.92, 0.35, 1.0, 1.2);
        else addL(p.x, 2.2, p.z, 16, 1.0, 0.52, 0.18, 1.0);
      }
    }

    // Loot Drops & Wreckage Beacons glow brightly!
    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - cam.x, ld.z - cam.z) < 130) {
        const c = (RARITY_META[ld.rarity] || RARITY_META.common).rgb;
        addL(ld.x, 2.4, ld.z, 14, c[0], c[1], c[2], 1.4);
      }
    }
    for (const wb of world.wreckageBeacons) {
      if (Math.hypot(wb.x - cam.x, wb.z - cam.z) < 150) {
        addL(wb.x, 3.0, wb.z, 20, 1.0, 0.26, 0.16, 1.75);
      }
    }

    for (const e of activeEnemies) {
      if (!e.alive) continue;
      if (e.kind === 'ma_boss') addL(e.x, e.y + 1.8, e.z, 28, 1.0, 0.34, 0.16, 1.6);
      else if (e.kind === 'boss') addL(e.x, e.y + 1.4, e.z, 15, 1.0, 0.35, 0.18, 1.2);
    }
    for (const s of slashes) {
      const k = s.life / s.maxLife;
      addL(s.x, s.y + 0.5, s.z, 16, 1.0, s.warm ? 0.55 : 0.3, s.warm ? 0.16 : 0.85, k * 2.2);
    }
    for (const b of megaBeams) {
      const k = b.life / b.maxLife;
      addL((b.x0 + b.x1) * 0.5, 1.5, (b.z0 + b.z1) * 0.5, 18, b.col[0] * 0.5, b.col[1] * 0.5, b.col[2] * 0.5, k * 1.8);
    }
    for (let i = 0; i < projectiles.length && lights.length < 23; i++) {
      const p = projectiles[i];
      addL(p.x, p.y, p.z, 8.5, p.col[0] * 0.45, p.col[1] * 0.45, p.col[2] * 0.45, 0.9);
    }
    engine.setLights(lights);
  }

  function drawModularGLBMech(m, buildToDraw, isGhost = false, ghostCol = null, ghostAlpha = 1) {
    const glbScale = 0.88 * m.scale;
    const pbrOpts = isGhost
      ? { tint: ghostCol, alpha: ghostAlpha, flash: 0 }
      : { tint: [1, 1, 1], alpha: 1.0, flash: m.flashT > 0 ? 1.0 : 0.0 };

    engine.beginPBRMeshes();
    const baseY = Math.max(0.05, m.y - 0.72);
    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, m.x, baseY, m.z);
    mat4RotateY(mRoot, mRoot, m.moveYaw);
    mat4RotateZ(mRoot, mRoot, m.bank);
    mat4RotateX(mRoot, mRoot, m.pitch);
    mat4Scale(mRoot, mRoot, glbScale, glbScale, glbScale);

    let meleeTorsoYaw = 0, armPitch = 0, armYaw = 0, armRoll = 0;
    const recoil = (m.recoilT || 0) * 1.4;
    if (m.meleeT > 0) {
      const u = clamp(1 - m.meleeT / Math.max(0.01, m.meleeDur), 0, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      if (m.meleeStep === 0) { armYaw = -1.25 + ease * 2.55; armPitch = -0.78 + ease * 0.42; armRoll = 0.65 - ease * 0.35; meleeTorsoYaw = -0.45 + ease * 0.92; }
      else if (m.meleeStep === 1) { armYaw = 1.35 - ease * 2.65; armPitch = 0.25 - ease * 1.15; armRoll = -0.58 + ease * 0.45; meleeTorsoYaw = 0.50 - ease * 1.0; }
      else { armPitch = -1.75 + ease * 2.55; armYaw = -0.35 + ease * 0.72; armRoll = 0.28 - ease * 0.52; meleeTorsoYaw = -0.25 + ease * 0.55; }
    } else if (recoil > 0.01 || (m === player && input.chargeT > 0.15)) {
      armPitch = -0.82 - recoil * 0.32; armYaw = 0.14; armRoll = 0.12;
    }

    const torsoTwist = wrapAngle(m.aimYaw - m.moveYaw) + meleeTorsoYaw;
    mat4Translate(mTorso, mRoot, 0, 1.42, -0.03);
    mat4RotateY(mTorso, mTorso, torsoTwist);
    mat4Translate(mTorso, mTorso, 0, -1.42, 0.03);

    const gp = m.guardPose || 0;
    const spd = Math.hypot(m.vx || 0, m.vz || 0);
    const anim = {
      legAngWpn: m.legSweep * 0.58 + Math.sin(time * 7.5) * 0.04,
      legAngShd: m.legSweep * 0.42 - Math.sin(time * 7.5) * 0.04,
      legSplay: Math.abs(m.bank) * 0.18,
      headYaw: clamp(-meleeTorsoYaw * 0.45 - (m.aimLatDot || 0) * 0.18, -0.35, 0.35),
      headPitch: clamp(-m.pitch * 0.35, -0.22, 0.22),
      plumeSway: Math.sin(time * 5.2) * 0.08 + clamp(-(m.aimLatDot || 0) * 0.28, -0.32, 0.32),
      plumePitch: clamp(-spd * 0.012 - (m.dashT > 0 ? 0.28 : 0), -0.48, 0.15),
      wingFlare: 0.10 + m.wingOpen * 0.46 + Math.sin(time * 4.2) * 0.04,
      wingDrift: clamp((m.aimLatDot || 0) * 0.14, -0.18, 0.18),
      armPitch, armYaw, armRoll,
      shYaw: -gp * 1.05 + Math.sin(time * 3.0) * 0.03,
      shPitch: -gp * 0.58 - m.pitch * 0.18,
      shRoll: gp * 0.42,
    };

    const drawn = modularLib.drawArticulatedModularMecha(
      (bucket, mat) => engine.drawPBRMesh(bucket, mat, pbrOpts),
      mPart, mRoot, mTorso, buildToDraw, anim
    );
    engine.beginMeshes();
    if (!drawn) return false;

    if (!isGhost && gp > 0.08 && m === player) {
      const isJG = m.justGuardT > 0;
      const shScale = (gp * (isJG ? 1.42 : 1.18)) / glbScale;
      mat4Translate(mPart, mTorso, 0.0, 1.75, 1.85);
      mat4RotateZ(mPart, mPart, time * (isJG ? 4.5 : 1.1));
      mat4Scale(mPart, mPart, shScale, shScale, shScale);
      engine.drawMesh(assets.beamShield, mPart, {
        tint: isJG ? [2.2, 1.9, 0.45] : [0.45, 1.85, 1.25], alpha: (isJG ? 0.88 : 0.54) * gp, outline: 0, doubleSided: true,
      });
    }
    if (!isGhost && m.muzzleT > 0 && m.meleeT <= 0) {
      const ms = (m.muzzleT / 0.085) * 1.45;
      mat4Translate(mPart, mTorso, -1.55, 1.88, 1.95);
      mat4RotateZ(mPart, mPart, time * 24);
      mat4Scale(mPart, mPart, ms, ms, ms);
      engine.drawMesh(assets.muzzleFlash, mPart, { tint: [0.45, 1.45, 1.65], alpha: 0.92, outline: 0, doubleSided: true });
    }
    if (!isGhost) {
      const jetLen = (m.dashT > 0 ? 2.9 : 0.85 + Math.min(1.25, spd / 28)) * (0.86 + Math.random() * 0.28);
      const jetW = m.dashT > 0 ? 1.32 : 0.86;
      const coneMesh = m.team === 'enemy' ? assets.thrusterRed : (m.dashT > 0 ? assets.thrusterAmber : assets.thrusterCyan);
      for (const sx of [-0.28, 0.28]) {
        mat4Translate(mPart, mTorso, sx, 1.66, -0.98);
        mat4RotateX(mPart, mPart, -0.26);
        mat4Scale(mPart, mPart, jetW, jetW, jetLen);
        engine.drawMesh(coneMesh, mPart, { flash: 0, alpha: 0.92, outline: 0 });
      }
    }
    return true;
  }

  function drawProceduralMech(m, isGhost = false, ghostCol = null, ghostAlpha = 1) {
    if (m.kind === 'ma_boss') {
      const model = assets.maBoss;
      const drawOpts = { flash: m.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline: 0.036 };
      mat4Identity(mRoot);
      mat4Translate(mRoot, mRoot, m.x, m.y, m.z);
      mat4RotateY(mRoot, mRoot, m.aimYaw);
      engine.drawMesh(model.hull, mRoot, drawOpts);
      const pulse = 1.0 + Math.sin(time * (m.phase === 2 ? 10 : 4.5)) * 0.08;
      mat4Scale(mPart, mRoot, pulse, pulse, pulse);
      engine.drawMesh(model.core, mPart, { tint: m.brokenT > 0 ? [1.4, 1.4, 0.6] : [1, 1, 1], flash: m.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline: 0 });
      for (const [pod, podMesh, stumpMesh, side] of [[m.podL, model.wingPodL, model.podStumpL, 1], [m.podR, model.wingPodR, model.podStumpR, -1]]) {
        mat4Translate(mPart, mRoot, side * 3.35, 0.55, -0.25);
        if (pod && pod.alive) {
          mat4RotateY(mPart, mPart, clamp(wrapAngle(pod.aimYaw - m.aimYaw), -0.95, 0.95));
          engine.drawMesh(podMesh, mPart, { flash: pod.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline: 0.036 });
        } else { engine.drawMesh(stumpMesh, mPart, drawOpts); }
      }
      return;
    }
    if (m.kind === 'ma_pod' || m.kind === 'turret') return;

    const model = assets[m.kind] || assets.zaku;
    const drawOpts = isGhost
      ? { tint: ghostCol, alpha: ghostAlpha, outline: 0 }
      : { flash: m.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline: pixelateMode ? 0.055 : 0.032 };
    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, m.x, m.y + 1.44 * m.scale, m.z);
    mat4RotateY(mRoot, mRoot, m.moveYaw);
    mat4RotateZ(mRoot, mRoot, m.bank);
    mat4RotateX(mRoot, mRoot, m.pitch);
    mat4Scale(mRoot, mRoot, m.scale, m.scale, m.scale);

    engine.drawMesh(model.lower, mRoot, drawOpts);
    mat4Translate(mPart, mRoot, 0.22, -0.06, 0); mat4RotateX(mPart, mPart, -m.legSweep * 0.5);
    engine.drawMesh(model.thighL, mPart, drawOpts);
    mat4Translate(mPart, mPart, 0, -0.62, 0); engine.drawMesh(model.shinL, mPart, drawOpts);
    mat4Translate(mPart, mRoot, -0.22, -0.06, 0); mat4RotateX(mPart, mPart, -m.legSweep * 0.35);
    engine.drawMesh(model.thighR, mPart, drawOpts);
    mat4Translate(mPart, mPart, 0, -0.62, 0); engine.drawMesh(model.shinR, mPart, drawOpts);

    mat4RotateY(mTorso, mRoot, wrapAngle(m.aimYaw - m.moveYaw));
    engine.drawMesh(model.torso, mTorso, drawOpts);
    engine.drawMesh(model.head, mTorso, drawOpts);
    engine.drawMesh(model.backpack, mTorso, drawOpts);
    mat4Translate(mPart, mTorso, 0.68, 0.76, 0); engine.drawMesh(model.shoulderL, mPart, drawOpts);
    mat4Translate(mPart, mPart, 0.08, -0.38, 0.02); engine.drawMesh(model.forearmL, mPart, drawOpts);
    mat4Translate(mPart, mTorso, -0.68, 0.76, 0); engine.drawMesh(model.shoulderR, mPart, drawOpts);
    mat4Translate(mPart, mPart, -0.08, -0.38, 0.02); engine.drawMesh(model.forearmR, mPart, drawOpts);
    engine.drawMesh(model.weapon, mPart, drawOpts);
  }

  function drawBaseStructure(base) {
    if (Math.hypot(base.x - cam.x, base.z - cam.z) > 220) return;
    const isP = base.faction === 'player';
    mat4Identity(mWorld);
    mat4Translate(mWorld, mWorld, base.x, 0, base.z);
    engine.drawMesh(isP ? worldMeshes.playerHelipad : worldMeshes.rivalHelipad, mWorld, { outline: 0 });

    // Rival Base Vault Chest (visible until raided!)
    if (!isP && !base.raided) {
      mat4Identity(mWorld);
      mat4Translate(mWorld, mWorld, base.x, 0.52, base.z - 3.6);
      engine.drawMesh(worldMeshes.vaultChest, mWorld, { outline: 0.025 });
    }

    // Rotating Auto-Laser Defense Turrets
    const baseMesh = isP ? worldMeshes.playerTurretBase : worldMeshes.rivalTurretBase;
    const headMesh = isP ? worldMeshes.playerTurretHead : worldMeshes.rivalTurretHead;
    for (const t of base.turrets) {
      mat4Identity(mWorld);
      mat4Translate(mWorld, mWorld, t.x, 0, t.z);
      engine.drawMesh(baseMesh, mWorld, { flash: t.flashT > 0 ? 1 : 0, outline: 0 });
      if (t.alive) {
        mat4Translate(mPart, mWorld, 0, 1.95, 0);
        mat4RotateY(mPart, mPart, t.aimYaw);
        engine.drawMesh(headMesh, mPart, { flash: t.flashT > 0 ? 1 : 0, outline: 0.022 });
      }
    }

    // Geodesic Translucent Base Shield Dome!
    if (base.shieldHp > 0 && !base.raided) {
      const pulse = 0.99 + Math.sin(time * 2.8) * 0.01;
      mat4Identity(mWorld);
      mat4Translate(mWorld, mWorld, base.x, 0, base.z);
      mat4Scale(mWorld, mWorld, base.safeRadius * pulse, base.safeRadius * 0.72 * pulse, base.safeRadius * pulse);
      engine.drawMesh(worldMeshes.shieldDome, mWorld, {
        tint: isP ? [0.18, 0.85, 1.15] : [1.25, 0.25, 0.16],
        alpha: isP ? (mode === 'base_hangar' ? 0.08 : 0.16) : 0.22,
        outline: 0,
        doubleSided: true,
      });
    }
  }

  function pushBillboard(x, y, z, size, r, g, b, a) {
    const rx = size * 0.5, uy = size * 0.24, uz = -size * 0.44;
    engine.fxQuad([x - rx, y - uy, z - uz], [x + rx, y - uy, z - uz], [x + rx, y + uy, z + uz], [x - rx, y + uy, z + uz], r, g, b, a);
  }
  function pushGroundQuad(x, y, z, rad, r, g, b, a) {
    engine.fxQuad([x - rad, y, z - rad], [x + rad, y, z - rad], [x + rad, y, z + rad], [x - rad, y, z + rad], r, g, b, a);
  }
  function pushRibbon(points, r, g, b, baseAlpha, baseWidth) {
    if (points.length < 2) return;
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1], p1 = points[i];
      const dx = p1.x - p0.x, dz = p1.z - p0.z;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      const t0 = (i - 1) / (points.length - 1), t1 = i / (points.length - 1);
      const w0 = (p0.w ?? baseWidth) * t0, w1 = (p1.w ?? baseWidth) * t1;
      engine.fxQuad(
        [p0.x - nx * w0, p0.y, p0.z - nz * w0], [p1.x - nx * w1, p1.y, p1.z - nz * w1],
        [p1.x + nx * w1, p1.y, p1.z + nz * w1], [p0.x + nx * w0, p0.y, p0.z + nz * w0],
        r, g, b, baseAlpha * t1
      );
    }
  }
  function pushBeamQuad(x0, y0, z0, x1, y1, z1, width, r, g, b, a) {
    const dx = x1 - x0, dz = z1 - z0;
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width * 0.5, nz = (dx / l) * width * 0.5;
    engine.fxQuad([x0 - nx, y0, z0 - nz], [x1 - nx, y1, z1 - nz], [x1 + nx, y1, z1 + nz], [x0 + nx, y0, z0 + nz], r, g, b, a);
  }
  function pushVerticalPillar(x, z, h, w, r, g, b, a) {
    engine.fxQuad([x - w, 0.2, z], [x + w, 0.2, z], [x + w, h, z], [x - w, h, z], r, g, b, a);
    engine.fxQuad([x, 0.2, z - w], [x, 0.2, z + w], [x, h, z + w], [x, h, z - w], r, g, b, a);
  }
  // Razor-sharp world-space holographic perimeter ring (fixed meter thickness, never blurry fog!)
  function pushCrispRing(cx, y, cz, rad, width, r, g, b, a, segs = 64, dashed = false) {
    const hw = width * 0.5;
    for (let i = 0; i < segs; i++) {
      if (dashed && (i & 1) === 1) continue;
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      engine.fxQuad(
        [cx + c0 * (rad - hw), y, cz + s0 * (rad - hw)],
        [cx + c1 * (rad - hw), y, cz + s1 * (rad - hw)],
        [cx + c1 * (rad + hw), y, cz + s1 * (rad + hw)],
        [cx + c0 * (rad + hw), y, cz + s0 * (rad + hw)],
        r, g, b, a
      );
    }
  }

  function render() {
    collectLights();
    engine.beginScene(vpMat, cam.pos);
    engine.drawTerrain(time);

    engine.beginMeshes();

    // 1. Distance-culled Dark Basalt Rock Formations across 1200x1200!
    for (const rk of world.rocks) {
      if (Math.hypot(rk.x - cam.x, rk.z - cam.z) > 210) continue;
      mat4Identity(mWorld);
      mat4Translate(mWorld, mWorld, rk.x, 0, rk.z);
      mat4RotateY(mWorld, mWorld, rk.yaw);
      engine.drawMesh(worldMeshes[rk.kind], mWorld, { outline: 0 });
    }

    // 2. Player Base & AI Rival Bases (Helipad + Turrets + Vault + Shield Dome!)
    drawBaseStructure(world.playerBase);
    for (const rb of world.rivalBases) drawBaseStructure(rb);

    // 3. Roaming Patrol Marker Mechs visible on the open wasteland BEFORE encounter!
    for (const p of world.patrols) {
      if (!p.alive || (engagement && engagement.patrol === p)) continue;
      if (Math.hypot(p.x - cam.x, p.z - cam.z) > 195) continue;
      const lead = p.squad[0];
      const dummy = {
        kind: lead.kind, x: p.x, y: lead.kind === 'ma_boss' ? 2.6 : 0.9, z: p.z,
        moveYaw: p.roamAngle + Math.PI * 0.5, aimYaw: p.roamAngle + Math.PI * 0.5,
        bank: 0, pitch: 0.12, legSweep: 0.3, wingOpen: 0.45, scale: lead.scale || 1.0,
        flashT: 0, phase: 1, brokenT: 0, podL: null, podR: null, team: 'enemy',
      };
      if (lead.glbBuild && modularReady) {
        if (!drawModularGLBMech(dummy, lead.glbBuild, false)) drawProceduralMech(dummy, false);
      } else {
        drawProceduralMech(dummy, false);
      }
    }

    // 4. Floating Field Loot Pods & Hardcore Wreckage Beacons
    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - cam.x, ld.z - cam.z) > 180) continue;
      const c = (RARITY_META[ld.rarity] || RARITY_META.common).rgb;
      mat4Identity(mWorld);
      mat4Translate(mWorld, mWorld, ld.x, 1.2 + Math.sin(time * 3.5 + ld.bobPhase) * 0.25, ld.z);
      mat4RotateY(mWorld, mWorld, time * 1.8 + ld.bobPhase);
      engine.drawMesh(worldMeshes.lootPod, mWorld, { tint: c, outline: 0.025 });
    }
    for (const wb of world.wreckageBeacons) {
      if (Math.hypot(wb.x - cam.x, wb.z - cam.z) > 200) continue;
      mat4Identity(mWorld);
      mat4Translate(mWorld, mWorld, wb.x, 0, wb.z);
      engine.drawMesh(worldMeshes.wreckageBeacon, mWorld, { outline: 0.028 });
    }

    // 5. Player Mech (Real .glb Cross-Kit Modular Build!) + Ally Garrison + Active Combat Enemies
    if (player && player.alive) {
      const activeBuild = (mode === 'base_hangar' && previewBuildOverride) ? previewBuildOverride : customBuild;
      if (!modularReady || !drawModularGLBMech(player, activeBuild, false)) {
        drawProceduralMech({ ...player, kind: 'gundam' }, false);
      }
    }
    if (allyGarrison && allyGarrison.alive && Math.hypot(allyGarrison.x - cam.x, allyGarrison.z - cam.z) < 180) {
      if (!modularReady || !drawModularGLBMech(allyGarrison, allyGarrison.glbBuild, false)) {
        drawProceduralMech({ ...allyGarrison, kind: 'ally' }, false);
      }
    }
    for (const e of activeEnemies) {
      if (!e.alive) continue;
      if (e.glbBuild && modularReady) {
        if (!drawModularGLBMech(e, e.glbBuild, false)) drawProceduralMech(e, false);
      } else {
        drawProceduralMech(e, false);
      }
    }
    for (const f of funnels) {
      mat4Identity(mPart); mat4Translate(mPart, mPart, f.x, f.y, f.z); mat4RotateY(mPart, mPart, f.yaw);
      engine.drawMesh(assets.funnel, mPart, { outline: 0.025 });
    }
    for (const g of ghosts) {
      if (g.glbBuild && modularReady) drawModularGLBMech(g, g.glbBuild, true, g.col, (g.life / g.maxLife) * 0.44);
      else drawProceduralMech(g, true, g.col, (g.life / g.maxLife) * 0.44);
    }

    // 6. Ground Shadows
    engine.fxReset();
    if (player && player.alive) pushGroundQuad(player.x, 0.08, player.z, 1.7, 0.01, 0.02, 0.03, 0.65);
    for (const e of activeEnemies) {
      if (!e.alive || e.kind === 'ma_pod' || e.kind === 'turret') continue;
      pushGroundQuad(e.x, 0.08, e.z, e.kind === 'ma_boss' ? 5.6 : 1.7 * e.scale, 0.01, 0.02, 0.03, 0.65);
    }
    engine.fxFlush(vpMat, 1, false);

    // 7. Dust Puffs
    engine.fxReset();
    for (const p of particles) {
      if (p.kind !== 'dust') continue;
      const k = p.life / p.maxLife;
      let r = p.r * 0.32, g = p.g * 0.34, b = p.b * 0.40;
      for (let i = 0; i < lights.length; i++) {
        const L = lights[i];
        const d = Math.hypot(p.x - L.x, p.z - L.z);
        if (d < L.r) {
          const att = Math.pow(1 - d / L.r, 1.8) * L.intensity * 0.65;
          r += L.cr * att; g += L.cg * att; b += L.cb * att;
        }
      }
      pushBillboard(p.x, p.y, p.z, p.size, r, g, b, k * 0.56);
    }
    engine.fxFlush(vpMat, 1, false);

    // 8. Ribbons, Beams, Slashes, Loot Light Pillars & Wreckage Beams!
    engine.fxReset();
    if (player && player.alive && mode === 'world') pushRibbon(player.thrusterTrail, 0.35, 1.65, 2.3, 0.62, 0.42);
    for (const ms of missiles) pushRibbon(ms.trail, ms.cyan ? 0.45 : 1.05, ms.cyan ? 2.0 : 1.08, ms.cyan ? 2.5 : 1.15, 0.78, 0.44);
    for (const f of funnels) pushRibbon(f.trail, 0.35, 1.9, 2.4, 0.75, 0.25);

    // Glowing vertical rarity light beams on dropped loot & wreckage beacons!
    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - cam.x, ld.z - cam.z) > 190) continue;
      const c = (RARITY_META[ld.rarity] || RARITY_META.common).rgb;
      const h = ld.rarity === 'legendary' ? 18 : ld.rarity === 'rare' ? 13 : 9;
      pushVerticalPillar(ld.x, ld.z, h, 0.65, c[0] * 1.9, c[1] * 1.9, c[2] * 1.9, 0.68);
    }
    for (const wb of world.wreckageBeacons) {
      if (Math.hypot(wb.x - cam.x, wb.z - cam.z) > 220) continue;
      const pulse = 0.65 + 0.35 * Math.sin(time * 7.5);
      pushVerticalPillar(wb.x, wb.z, 26, 1.1, 2.6 * pulse, 0.42 * pulse, 0.22 * pulse, 0.82);
    }

    for (const p of projectiles) {
      const sp = Math.hypot(p.vx, p.vz) || 1;
      const bx = p.x - (p.vx / sp) * p.len, bz = p.z - (p.vz / sp) * p.len;
      pushBeamQuad(bx, p.y, bz, p.x, p.y, p.z, p.width * 2.2, p.col[0], p.col[1], p.col[2], 0.9);
      pushBeamQuad(bx, p.y + 0.05, bz, p.x, p.y + 0.05, p.z, p.width * 0.75, 2.8, 2.6, 2.8, 1.0);
    }
    for (const b of megaBeams) {
      const k = b.life / b.maxLife;
      pushBeamQuad(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.width * (0.6 + 0.7 * k), b.col[0], b.col[1], b.col[2], k);
      pushBeamQuad(b.x0, b.y0 + 0.06, b.z0, b.x1, b.y1 + 0.06, b.z1, b.width * 0.38 * k, 3.0, 2.9, 3.0, k);
    }
    for (const e of activeEnemies) {
      if (!e.alive) continue;
      if (e.telegraphT > 0) {
        const blink = 0.55 + 0.45 * Math.sin(time * 38);
        const x0 = e.x + Math.sin(e.telegraphYaw) * 1.8, z0 = e.z + Math.cos(e.telegraphYaw) * 1.8;
        pushBeamQuad(x0, e.y + 1.1, z0, x0 + Math.sin(e.telegraphYaw) * 56, e.y + 1.1, z0 + Math.cos(e.telegraphYaw) * 56, 0.35, 2.5, 0.18, 0.14, 0.65 * blink);
      }
      if (e.kind === 'ma_boss' && e.sweepActiveT > 0) {
        const fx = Math.sin(e.sweepCurYaw), fz = Math.cos(e.sweepCurYaw);
        const x0 = e.x + fx * 4.2, z0 = e.z + fz * 4.2;
        pushBeamQuad(x0, 1.15, z0, x0 + fx * 54, 1.15, z0 + fz * 54, 3.1, 2.7, 0.42, 0.14, 0.96);
        pushBeamQuad(x0, 1.24, z0, x0 + fx * 54, 1.24, z0 + fz * 54, 1.2, 3.2, 2.9, 2.4, 1.0);
      }
    }
    for (const s of slashes) {
      const u = 1 - s.life / s.maxLife;
      const alpha = (1 - u * u) * 0.95;
      const segs = 20;
      const a0 = s.yaw - s.span * 0.5 * s.sweepDir, a1 = s.yaw + s.span * 0.5 * s.sweepDir;
      const rad = s.radius * (0.85 + 0.22 * u);
      const ptsOuter = [], ptsCore = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = a0 + (a1 - a0) * t;
        const taper = Math.sin(t * Math.PI);
        const px = s.x + Math.sin(a) * rad, pz = s.z + Math.cos(a) * rad;
        ptsOuter.push({ x: px, y: s.y, z: pz, w: (s.heavy ? 1.85 : 1.25) * taper });
        ptsCore.push({ x: px, y: s.y + 0.08, z: pz, w: (s.heavy ? 0.65 : 0.45) * taper });
      }
      pushRibbon(ptsOuter, 2.5, s.warm ? 0.72 : 0.25, s.warm ? 0.18 : 1.85, alpha, 1.2);
      pushRibbon(ptsCore, 3.0, 2.7, 3.0, alpha, 0.5);
    }
    // Crisp World-Space Holographic Perimeter Rings (Player Base Safe Zone & Active Tactical Engagement Ring!)
    pushCrispRing(world.playerBase.x, 0.16, world.playerBase.z, world.playerBase.safeRadius, 0.55, 0.22, 1.85, 2.4, 0.55, 64, false);
    if (engagement) {
      const fleeing = engagement.fleeTimer > 0.05;
      const pulse = 0.78 + 0.22 * Math.sin(time * (fleeing ? 16 : 4.5));
      const rCol = fleeing ? 2.4 * pulse : 2.1 * pulse;
      const gCol = fleeing ? 1.75 * pulse : 0.68 * pulse;
      const bCol = fleeing ? 0.22 : 0.16;
      pushCrispRing(engagement.cx, 0.20, engagement.cz, engagement.radius, 0.65, rCol, gCol, bCol, 0.78, 72, false);
      pushCrispRing(engagement.cx, 0.22, engagement.cz, engagement.radius - 1.4, 0.28, rCol, gCol, bCol, 0.42, 48, true);
    }
    engine.fxFlush(vpMat, 0, true);

    // 9. Sparks, Fireballs, Charge Orb & Ambient Embers
    engine.fxReset();
    for (const p of particles) {
      if (p.kind === 'dust') continue;
      const k = p.life / p.maxLife;
      if (p.kind === 'fire') pushBillboard(p.x, p.y, p.z, p.size * 1.4, p.r * k, p.g * k * k, p.b * k * k, k * 0.92);
      else pushBillboard(p.x, p.y, p.z, p.size, p.r, p.g, p.b, k);
    }
    if (mode === 'world' && player.alive && input.chargeT > 0.22 && playerStats.chargeMode !== 'none') {
      const ch = clamp((input.chargeT - 0.22) / 0.25, 0, 1);
      pushBillboard(player.x + Math.sin(player.aimYaw) * 2.1, player.y + 1.15, player.z + Math.cos(player.aimYaw) * 2.1, 0.9 + ch * 1.6, 0.45, 2.1, 2.6, 0.9);
    }
    const baseEx = player ? player.x : world.playerBase.x;
    const baseEz = player ? player.z : world.playerBase.z;
    for (const em of nightEmbers) {
      const flicker = 0.6 + 0.4 * Math.sin(time * 6 + em.phase);
      pushBillboard(baseEx + em.ox, em.y, baseEz + em.oz, em.size, 2.2 * flicker, 0.85 * flicker, 0.25 * flicker, 0.62);
    }
    engine.fxFlush(vpMat, 1, true);

    // 10. Shockwave Rings + Patrol Detection Rings
    engine.fxReset();
    for (const r of rings) {
      const u = 1 - r.life / r.maxLife;
      const rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
      pushGroundQuad(r.x, r.y, r.z, rad, r.col[0], r.col[1], r.col[2], (1 - u) * 0.85);
    }
    // Roaming Patrol faint tactical aura rings so player spots them from 95m altitude!
    if (!engagement && mode === 'world') {
      for (const p of world.patrols) {
        if (!p.alive || Math.hypot(p.x - cam.x, p.z - cam.z) > 190) continue;
        const c = p.ring === 4 ? [2.6, 0.25, 0.45] : p.ring === 3 ? [1.85, 0.42, 2.4] : p.ring === 2 ? [0.35, 1.7, 2.4] : [2.2, 1.1, 0.28];
        pushGroundQuad(p.x, 0.15, p.z, p.ring === 4 ? 14 : 7.5, c[0], c[1], c[2], 0.48);
      }
    }
    engine.fxFlush(vpMat, 2, true);

    engine.endSceneAndPost({ pixelate: pixelateMode, chroma, flash: screenFlash, slowMo: slowMoBlend, time });
  }

  // ─── BASE HANGAR (2-CORE) & PROFILE ACTIONS ────────────────────────────────
  function launchFromTitle() {
    mode = 'world';
    audio.boostDash();
    showBanner('OPEN WORLD // 外圈基地废土 · 猎杀敌机搜刮神装并撤回基地!', '#64efff', 3.0);
    notifyUI();
  }

  function openBaseHangar(tab = 'workshop') {
    if (engagement) return;
    hangarTab = tab;
    mode = 'base_hangar';
    previewBuildOverride = null;
    // Center player cleanly on Helipad
    player.x = world.playerBase.x;
    player.z = world.playerBase.z;
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.moveYaw = 0.2; player.aimYaw = 0.2;
    player.bank = 0; player.pitch = 0; player.legSweep = 0;
    audio.lockBeep();
    notifyUI();
  }

  function closeBaseHangar() {
    if (mode !== 'base_hangar') return;
    previewBuildOverride = null;
    mode = 'world';
    player.z = world.playerBase.z + 2;
    audio.boostDash();
    notifyUI();
  }

  function setHangarTab(tab) {
    hangarTab = tab;
    previewBuildOverride = null;
    notifyUI();
  }

  function setWorkshopPreview(stashUid) {
    if (!stashUid) { previewBuildOverride = null; return; }
    const item = profile.stashParts.find((it) => it.uid === stashUid);
    if (!item) { previewBuildOverride = null; return; }
    const tempSlots = { ...profile.equippedSlots, [item.slot]: item };
    previewBuildOverride = equippedToModularBuild(tempSlots, profile.paint, profile.manualIon);
    modularLib.ensureBuildLoaded(previewBuildOverride).catch(() => {});
  }

  function equipFromStash(stashUid) {
    const idx = profile.stashParts.findIndex((it) => it.uid === stashUid);
    if (idx < 0) return false;
    const newItem = profile.stashParts[idx];
    const oldItem = profile.equippedSlots[newItem.slot];
    profile.stashParts.splice(idx, 1);
    if (oldItem && !isStarterFreePart(oldItem.slot, oldItem.partId)) {
      profile.stashParts.push(oldItem);
    }
    profile.equippedSlots[newItem.slot] = newItem;
    previewBuildOverride = null;
    savePlayerProfile(profile);
    syncPlayerFromProfile(true);
    audio.funnelDeploy();
    addRing(player.x, 0.8, player.z, 0.5, 6.5, [0.45, 2.3, 2.6], 0.36);
    spawnSparks(player.x, 1.4, player.z, 18, [0.5, 2.2, 2.6], 18);
    notifyUI();
    return true;
  }

  function unequipToStash(slotKey) {
    const cur = profile.equippedSlots[slotKey];
    if (!cur || isStarterFreePart(slotKey, cur.partId)) return false;
    profile.stashParts.push(cur);
    profile.equippedSlots[slotKey] = createPartItem(slotKey, getStarterPartId(slotKey), 0);
    savePlayerProfile(profile);
    syncPlayerFromProfile(true);
    audio.lockBeep();
    notifyUI();
    return true;
  }

  function salvageStashItem(stashUid) {
    const idx = profile.stashParts.findIndex((it) => it.uid === stashUid);
    if (idx < 0) return false;
    const item = profile.stashParts[idx];
    const rm = RARITY_META[item.rarity] || RARITY_META.common;
    const gain = rm.salvageCores + (item.tier || 0) * 3;
    profile.stashParts.splice(idx, 1);
    profile.cores += gain;
    savePlayerProfile(profile);
    audio.shieldUp();
    addRing(player.x, 0.8, player.z, 0.5, 5.5, [2.5, 2.1, 0.45], 0.32);
    notifyUI();
    return true;
  }

  function evolveEquippedSlot(slotKey) {
    const item = profile.equippedSlots[slotKey];
    if (!item || item.tier >= 2) return false;
    const cost = EVO_TIERS[item.tier].costNext;
    if (profile.cores < cost) return false;
    profile.cores -= cost;
    item.tier++;
    savePlayerProfile(profile);
    syncPlayerFromProfile(true);
    audio.justGuard();
    addRing(player.x, 0.8, player.z, 0.6, 8.8, [2.6, 2.2, 0.45], 0.45);
    spawnSparks(player.x, 1.5, player.z, 26, [2.6, 2.2, 0.45], 22);
    notifyUI();
    return true;
  }

  function setPaintScheme(paintId) {
    if (!PAINT_SCHEMES[paintId]) return;
    profile.paint = paintId;
    savePlayerProfile(profile);
    syncPlayerFromProfile(false);
    audio.lockBeep();
    notifyUI();
  }

  function toggleManualIon() {
    profile.manualIon = !profile.manualIon;
    savePlayerProfile(profile);
    syncPlayerFromProfile(false);
    audio.newtypeEvade();
    notifyUI();
  }

  function upgradeBaseDefense(kind) {
    const pb = world.playerBase;
    if (kind === 'turret') {
      if (pb.turretLevel >= 5) return false;
      const next = TURRET_UPGRADES[pb.turretLevel + 1];
      if (profile.cores < next.cost) return false;
      profile.cores -= next.cost;
      pb.turretLevel++;
      profile.baseDefense.turretLevel = pb.turretLevel;
      pb.turrets = createBaseTurrets(pb);
    } else if (kind === 'shield') {
      if (pb.shieldLevel >= 5) return false;
      const next = SHIELD_UPGRADES[pb.shieldLevel + 1];
      if (profile.cores < next.cost) return false;
      profile.cores -= next.cost;
      pb.shieldLevel++;
      profile.baseDefense.shieldLevel = pb.shieldLevel;
      pb.shieldMaxHp = next.maxHp;
      pb.shieldHp = next.maxHp;
    } else if (kind === 'garrison') {
      if (pb.garrisonLevel >= 5) return false;
      const next = GARRISON_UPGRADES[pb.garrisonLevel + 1];
      if (profile.cores < next.cost) return false;
      profile.cores -= next.cost;
      pb.garrisonLevel++;
      profile.baseDefense.garrisonLevel = pb.garrisonLevel;
      syncPlayerBaseGarrison();
    } else {
      return false;
    }
    savePlayerProfile(profile);
    audio.justGuard();
    addRing(pb.x, 0.6, pb.z, 2.0, pb.safeRadius, [0.35, 2.3, 2.6], 0.48);
    notifyUI();
    return true;
  }

  function resetSaveFresh() {
    profile = createDefaultProfile();
    savePlayerProfile(profile);
    world = generateOpenWorld(profile);
    engagement = null;
    activeEnemies = [];
    syncPlayerFromProfile(true);
    player.x = world.playerBase.x; player.z = world.playerBase.z + 2;
    cam.x = player.x; cam.z = player.z;
    mode = 'world';
    showBanner('NEW CAMPAIGN // 废土基础素体已就位!', '#64efff', 2.4);
    notifyUI();
  }

  // Dev Showcase Shortcut (` / F9): Grant a full set of Rare/Legendary parts + 60 Cores into Stash & auto-equip!
  function devGrantShowcaseKit() {
    profile.cores += 60;
    const bonus = [
      createPartItem('head', 'crimson', 1),
      createPartItem('body', 'crimson', 1),
      createPartItem('arms', 'goldwing', 1),
      createPartItem('backpack', 'goldwing', 2),
      createPartItem('weapon', 'crimson', 2),
      createPartItem('shield', 'goldwing', 1),
    ];
    for (const it of bonus) {
      const old = profile.equippedSlots[it.slot];
      if (old && !isStarterFreePart(old.slot, old.partId)) profile.stashParts.push(old);
      profile.equippedSlots[it.slot] = it;
    }
    profile.paint = 'imperial';
    profile.manualIon = true;
    savePlayerProfile(profile);
    syncPlayerFromProfile(true);
    audio.spaBurst();
    screenFlash = Math.max(screenFlash, 0.35);
    addRing(player.x, 1.0, player.z, 1.0, 14.0, [2.6, 2.1, 0.45], 0.48);
    showBanner('DEV OVERDRIVE // 金翼赤曜神机 +60◆ 已武装!', '#ffe45e', 2.4);
    notifyUI();
  }

  // ─── HUD & UI STATE SNAPSHOTS ──────────────────────────────────────────────
  function getUIState() {
    return {
      mode,
      hangarTab,
      profile,
      stats: playerStats,
      playerBase: world.playerBase,
      rivalBases: world.rivalBases,
      lastKiaReport,
      customBuild,
    };
  }

  function getHudData(w, h) {
    if (mode !== 'world') return { mode };
    const locked = getLockedEnemy();
    const playerScreen = player.alive ? projectPoint(vpMat, player.x, player.y + 1.1, player.z, w, h) : null;

    let lockScreen = null;
    const otherEnemyMarkers = [];
    for (const e of activeEnemies) {
      if (!e.alive) continue;
      const p = projectPoint(vpMat, e.x, e.y + (e.kind === 'ma_boss' ? 1.8 : 1.2), e.z, w, h);
      if (!p) continue;
      const isBossLike = e.kind === 'boss' || e.kind === 'ma_boss';
      if (locked && e.id === locked.id) {
        lockScreen = {
          x: p.x, y: p.y,
          dist: Math.round(Math.hypot(e.x - player.x, e.z - player.z)),
          isBoss: isBossLike, isMA: e.kind === 'ma_boss',
          broken: e.brokenT > 0, hpRatio: e.hp / e.maxHp,
          name: e.name || 'ENEMY UNIT', snap: lockSnapT / 0.30,
        };
      } else {
        otherEnemyMarkers.push({ x: p.x, y: p.y, hpRatio: e.hp / e.maxHp, isBoss: isBossLike });
      }
    }

    // World-space floating markers for Loot Drops & Wreckage Beacons when nearby
    const worldLabels = [];
    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - player.x, ld.z - player.z) > 85) continue;
      const sp = projectPoint(vpMat, ld.x, 3.0, ld.z, w, h);
      if (sp) {
        const rm = RARITY_META[ld.rarity] || RARITY_META.common;
        worldLabels.push({
          x: sp.x, y: sp.y,
          text: ld.partItem ? ld.partItem.name : `+${ld.cores}◆ 晶核`,
          color: ld.partItem ? rm.color : '#ffe45e',
        });
      }
    }
    for (const wb of world.wreckageBeacons) {
      if (Math.hypot(wb.x - player.x, wb.z - player.z) > 150) continue;
      const sp = projectPoint(vpMat, wb.x, 4.6, wb.z, w, h);
      if (sp) {
        worldLabels.push({
          x: sp.x, y: sp.y,
          text: `☠ 阵亡残骸 (${wb.parts.length}件 · ${Math.ceil(wb.life)}s)`,
          color: '#ff6448',
        });
      }
    }

    // Top-center Boss OR Rival Base Raid status bar
    let bossBar = null;
    if (engagement) {
      if (engagement.kind === 'rival_base') {
        const b = engagement.base;
        const guard = activeEnemies.find((e) => e.alive && e.kind === 'boss');
        const turretsAlive = b.turrets.filter((t) => t.alive).length;
        bossBar = {
          kind: 'rival_base',
          name: b.name,
          shieldHp: b.shieldHp,
          shieldMaxHp: b.shieldMaxHp,
          guardHp: guard ? guard.hp : 0,
          guardMaxHp: guard ? guard.maxHp : 1,
          guardAlive: !!guard,
          turretsAlive,
          turretsTotal: b.turrets.length,
        };
      } else {
        const boss = activeEnemies.find((e) => e.alive && (e.kind === 'ma_boss' || e.kind === 'boss'));
        if (boss) {
          bossBar = {
            kind: 'boss',
            name: boss.name,
            isMA: boss.kind === 'ma_boss',
            phase: boss.phase,
            hp: boss.hp, maxHp: boss.maxHp,
            stagger: boss.stagger, maxStagger: boss.maxStagger,
            brokenT: boss.brokenT, brokenMax: boss.kind === 'ma_boss' ? 6.0 : 4.8,
          };
        }
      }
    }

    const screenPopups = [];
    for (const p of popups) {
      const sp = projectPoint(vpMat, p.x, p.y, p.z, w, h);
      if (sp) screenPopups.push({ x: sp.x, y: sp.y, text: p.text, color: p.color, big: p.big, alpha: clamp(p.life / (p.maxLife * 0.45), 0, 1) });
    }

    const pb = world.playerBase;
    const dxHome = pb.x - player.x, dzHome = pb.z - player.z;
    const distHome = Math.round(Math.hypot(dxHome, dzHome));
    const angleHome = Math.atan2(dxHome, dzHome);
    const dangerRing = getDangerRingAt(player.x, player.z);

    return {
      mode,
      time,
      inCombat: !!engagement,
      engagement: engagement ? {
        title: engagement.title,
        fleeRatio: clamp(engagement.fleeTimer / 1.2, 0, 1),
      } : null,
      inPlayerBaseSafe,
      dangerRing,
      distHome,
      angleHome,
      bannerT,
      bannerText,
      bannerColor,
      combo,
      comboT,
      pixelateMode,
      chargeRatio: (playerStats.chargeMode !== 'none' && input.chargeT > 0.22) ? clamp((input.chargeT - 0.22) / 0.23, 0, 1) : 0,
      playerScreen,
      lockScreen,
      otherEnemyMarkers,
      worldLabels,
      bossBar,
      popups: screenPopups,
      cargoBay: profile.cargoBay,
      cargoCores: profile.cargoCores,
      bankedCores: profile.cores,
      equippedSlots: profile.equippedSlots,
      radar: {
        worldHalf: WORLD_HALF,
        px: player.x, pz: player.z, pYaw: player.moveYaw,
        playerBase: { x: pb.x, z: pb.z },
        rivalBases: world.rivalBases.map((b) => ({ x: b.x, z: b.z, discovered: b.discovered, raided: b.raided, name: b.name })),
        patrols: world.patrols.filter((p) => p.alive).map((p) => ({ x: p.x, z: p.z, ring: p.ring })),
        lootDrops: world.lootDrops.map((l) => ({ x: l.x, z: l.z, rarity: l.rarity })),
        wreckages: world.wreckageBeacons.map((wb) => ({ x: wb.x, z: wb.z })),
      },
      player: {
        hp: player.hp, maxHp: player.maxHp,
        boost: player.boost, maxBoost: player.maxBoost,
        ammo: player.ammo, maxAmmo: player.maxAmmo,
        reloadT: player.reloadT,
        funnelCd: player.funnelCd, funnelMaxCd: player.funnelMaxCd,
        spa: player.spa,
        guarding: player.guarding,
        justGuardActive: player.justGuardT > 0,
        guardBreakT: player.guardBreakT,
        altitude: Math.round(Math.max(0, player.y - 0.8) * 10),
        camAlt: Math.round(cam.height),
        stats: playerStats,
      },
    };
  }

  return {
    input,
    step,
    render,
    getHudData,
    getUIState,
    setOnStateChange(fn) { onStateChange = fn; fn(getUIState()); },
    get mode() { return mode; },
    // Mode & Base actions
    launchFromTitle,
    openBaseHangar,
    closeBaseHangar,
    setHangarTab,
    setWorkshopPreview,
    equipFromStash,
    unequipToStash,
    salvageStashItem,
    evolveEquippedSlot,
    setPaintScheme,
    toggleManualIon,
    upgradeBaseDefense,
    respawnAtBase,
    resetSaveFresh,
    devGrantShowcaseKit,
    // Combat controls
    cycleTarget,
    toggleLockOn,
    togglePixelMode() { pixelateMode = !pixelateMode; return pixelateMode; },
    adjustZoom(delta) { cam.zoomOffset = clamp(cam.zoomOffset + delta, 0.78, 1.35); return cam.zoomOffset; },
  };
}
