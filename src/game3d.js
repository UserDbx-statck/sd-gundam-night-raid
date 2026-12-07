// SD GUNDAM NIGHT RAID — Infinite Chunk-Streaming Apocalyptic Extraction & 7-Mecha .glb Combat Engine
//
// Highlights:
// - Infinite 600m×600m Chunk-Streaming World (Zero hard borders! Wasteland / Ruined City / Polluted Black Sea / Abyssal Badlands)
// - True Level-0 Bare-Metal Start (slow bipedal walk, zero thrusters/dash/gun/blade -> punch rusted starter scouts to gear up!)
// - 7 Real .glb Cross-Kit Mechs (base, iron, crimson, qinglong, baihu, goldwing, abyss) for Player, Allies & Enemies
// - Deep RPG Stats & Diablo-Style Random Affixes driving Move Speed, Attack Speed, Damage, U/I Skill Range, Cast Speed & Power
// - 5 Distinct Elemental U/I Skills (Iron Missiles, Crimson Plasma, Qinglong Wind Vortex, Baihu Chain Lightning, Goldwing Funnels, Abyss Cataclysm)
// - Signal Beacon Lighting -> Base Airdrop + 6-Second Field Extraction Holdout + [M] Fullscreen Fog-of-War Continent Map
// - Real-Time 3D-to-2D Body Socket Projection for Armored Core Holographic Spatial Hangar UI!

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ, mat4Invert,
  projectPoint, clamp, wrapAngle,
} from './math.js';
import { createSDAssets } from './sd-models.js';
import { createWorldMeshes } from './world-meshes.js';
import { createModularMechaLibrary, MODULAR_SLOTS, PAINT_SCHEMES } from './modular-mecha.js';
import {
  RARITY_META, EVO_TIERS, TURRET_UPGRADES, SHIELD_UPGRADES, GARRISON_UPGRADES,
  createPartItem, isStarterFreePart, getStarterPartId,
  equippedToModularBuild, computeModularCombatStats, createBaseTurrets,
  rollLootPartForBiome, loadPlayerProfile, savePlayerProfile, createDefaultProfile,
} from './world-state.js';
import { createChunkWorld, sampleBiomeField, CHUNK_SIZE } from './chunk-world.js';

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

  // Persistent Player Profile & Infinite Chunk World
  let profile = loadPlayerProfile();
  let world = createChunkWorld(profile);
  let customBuild = equippedToModularBuild(profile.equippedSlots, profile.paint, profile.manualIon);
  let modularReady = false;
  let previewBuildOverride = null;

  function preloadCoreKits() {
    Promise.all([
      modularLib.ensureBuildLoaded(customBuild),
      modularLib.loadKit('base', 'wasteland'),
      modularLib.loadKit('iron', 'original'),
      modularLib.loadKit('iron', 'wasteland'),
      modularLib.loadKit('crimson', 'original'),
      modularLib.loadKit('qinglong', 'original'),
      modularLib.loadKit('baihu', 'original'),
      modularLib.loadKit('abyss', 'original'),
    ]).then(() => {
      modularReady = true;
    }).catch((err) => {
      console.warn('GLB preload warning:', err);
      modularReady = true;
    });
  }
  preloadCoreKits();

  // Modes: 'title' | 'world' | 'base_hangar' | 'world_map' | 'kia'
  let mode = 'title';
  let prevModeBeforeMap = 'world';
  let hangarTab = 'workshop'; // 'workshop' | 'defense'
  let onStateChange = null;
  let lastKiaReport = null;
  let waypoint = null; // { x, z, label }

  // Seamless 3-State Damped Camera
  const cam = {
    x: 0, z: 0,
    height: 92, backZ: 62,
    targetHeight: 92, targetBackZ: 62,
    zoomOffset: 1.0,
    shakeX: 0, shakeZ: 0, shakeMag: 0,
    pos: [0, 92, 62],
    orbitAngle: 0.45,
    hangarBlend: 1,
  };

  const input = {
    up: false, down: false, left: false, right: false,
    hover: false, guardHeld: false, guardPressed: false,
    viewW: 1280, viewH: 720,
    fireHeld: false, chargeT: 0,
    dashQueued: false, meleeQueued: false, funnelQueued: false, spaQueued: false, interactQueued: false,
  };

  // Runtime Combat & World Entities
  let player = null;
  let playerStats = null;
  let allyGarrison = null;
  let activeEnemies = [];
  let engagement = null; // null | { kind:'patrol'|'rival_base', patrol?, base?, cx, cz, radius, fleeTimer, title }
  let extractionState = null; // null | { beacon, timer, duration: 6.0 }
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
  let nearBeacon = null;
  let autoBankCooldown = 0;
  let lastBiomeId = 'wasteland';

  const nightEmbers = Array.from({ length: 40 }, () => ({
    ox: (Math.random() - 0.5) * 140, y: 0.4 + Math.random() * 14, oz: (Math.random() - 0.5) * 110,
    vx: 1.5 + Math.random() * 2.4, vy: 0.45 + Math.random() * 1.1, vz: -0.9 + (Math.random() - 0.5) * 1.6,
    size: 0.18 + Math.random() * 0.24, phase: Math.random() * Math.PI * 2,
  }));

  function notifyUI() {
    if (onStateChange) onStateChange(getUIState());
  }

  function showBanner(text, color = '#64efff', dur = 2.4) {
    bannerText = text; bannerColor = color; bannerT = dur;
  }

  function persistVisitedAndBeacons() {
    profile.visitedChunks = [...world.visitedChunks];
    profile.litBeacons = [...world.litBeacons.values()];
    savePlayerProfile(profile);
  }

  function makeMech(cfg) {
    return {
      id: nextId++,
      team: cfg.team,
      kind: cfg.kind,
      name: cfg.name || '',
      glbBuild: cfg.glbBuild || null,
      turretRef: cfg.turretRef || null,
      baseRef: cfg.baseRef || null,
      x: cfg.x, y: cfg.y ?? 0.9, z: cfg.z,
      vx: 0, vy: 0, vz: 0,
      prevX: cfg.x, prevZ: cfg.z,
      moveYaw: cfg.yaw ?? Math.PI,
      aimYaw: cfg.yaw ?? Math.PI,
      bank: 0, pitch: 0, wingOpen: 0.25, legSweep: 0, walkPhase: 0,
      hp: cfg.hp, maxHp: cfg.hp,
      stagger: 0, maxStagger: cfg.maxStagger ?? 0, brokenT: 0,
      boost: cfg.maxBoost ?? 0, maxBoost: cfg.maxBoost ?? 0,
      ammo: cfg.maxAmmo ?? 0, maxAmmo: cfg.maxAmmo ?? 0,
      reloadT: 0, funnelCd: 0, funnelMaxCd: 6.0, spa: cfg.spa ?? 0,
      fireCd: cfg.fireCd ?? 0.7,
      dashT: 0, dashCd: 0, iframeT: 0,
      guarding: false, guardPose: 0, justGuardT: 0, guardCd: 0, guardBreakT: 0,
      muzzleT: 0, recoilT: 0,
      meleeT: 0, meleeDur: 0.24, meleeStep: 0, meleeWindowT: 0, saberGlow: 0,
      flashT: 0, stunT: 0,
      telegraphT: 0, telegraphMax: 0.85, telegraphYaw: 0,
      trackTimer: 0, thrusterTrail: [],
      aiTimer: 0.6 + Math.random() * 1.4,
      aiStrafe: Math.random() < 0.5 ? 1 : -1,
      scale: cfg.scale ?? 1.0, radius: cfg.radius ?? 1.35, alive: true,
    };
  }

  function syncPlayerFromProfile(healFull = false) {
    customBuild = equippedToModularBuild(profile.equippedSlots, profile.paint, profile.manualIon);
    modularLib.ensureBuildLoaded(customBuild).catch(() => {});
    const prevMax = player ? player.maxHp : 310;
    playerStats = computeModularCombatStats(profile.equippedSlots);
    if (!player) {
      player = makeMech({
        team: 'player', kind: 'player', name: profile.name,
        x: world.playerBase.x, z: world.playerBase.z + 2, y: 0.86, yaw: Math.PI,
        hp: playerStats.maxHp, maxBoost: playerStats.maxBoost, maxAmmo: playerStats.wpnAmmo,
        scale: 0.96, radius: 1.35,
      });
    } else {
      const diff = playerStats.maxHp - prevMax;
      player.maxHp = playerStats.maxHp;
      if (healFull) player.hp = player.maxHp;
      else if (diff > 0) player.hp = Math.min(player.maxHp, player.hp + diff);
      player.hp = clamp(player.hp, 1, player.maxHp);
      player.maxBoost = playerStats.maxBoost;
      player.boost = playerStats.maxBoost > 0 ? Math.min(player.maxBoost, healFull ? player.maxBoost : Math.max(player.boost, 0)) : 0;
      player.maxAmmo = playerStats.wpnAmmo;
      player.ammo = playerStats.canRanged ? Math.min(player.maxAmmo, player.ammo || player.maxAmmo) : 0;
      player.funnelMaxCd = Math.max(0.5, playerStats.uCd);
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
        team: 'ally', kind: 'ally_garrison', name: gSpec.name, glbBuild: pb.garrisonBuild,
        x: pb.x + 12, z: pb.z - 8, y: 1.1, yaw: Math.PI, hp: gSpec.hp, scale: 0.94, radius: 1.35,
      });
    } else {
      allyGarrison.name = gSpec.name; allyGarrison.glbBuild = pb.garrisonBuild;
      allyGarrison.maxHp = gSpec.hp; allyGarrison.hp = gSpec.hp;
    }
  }

  syncPlayerFromProfile(true);

  // ─── FX & UTILITY HELPERS ──────────────────────────────────────────────────
  function addShake(mag, dx = 0, dz = 0) {
    cam.shakeMag = Math.min(2.6, Math.max(cam.shakeMag, mag));
    if (dx || dz) {
      const l = Math.hypot(dx, dz) || 1;
      cam.shakeX += (dx / l) * mag * 0.45; cam.shakeZ += (dz / l) * mag * 0.45;
    }
  }
  function addPopup(x, y, z, text, color, big = false) {
    popups.push({
      x: x + (Math.random() - 0.5) * 1.4, y: y + 2.4, z: z + (Math.random() - 0.5) * 1.4,
      vy: big ? 4.8 : 3.2, text, color, big, life: big ? 1.05 : 0.72, maxLife: big ? 1.05 : 0.72,
    });
  }
  function showLockHint(msg) {
    if (hintCooldown > 0) return;
    hintCooldown = 1.25;
    addPopup(player.x, player.y + 1.8, player.z, msg, '#ffaa58', false);
  }
  function addRing(x, y, z, r0, r1, col, dur = 0.34) {
    rings.push({ x, y, z, r0, r1, col, life: dur, maxLife: dur });
  }
  function spawnDust(x, y, z, vx, vz, count = 2, warm = true) {
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 1.2, y: Math.max(0.25, y + Math.random() * 0.4), z: z + (Math.random() - 0.5) * 1.2,
        vx: vx * 0.22 + (Math.random() - 0.5) * 3.5, vy: 0.8 + Math.random() * 1.6, vz: vz * 0.22 + (Math.random() - 0.5) * 3.5,
        r: warm ? 0.62 : 0.38, g: warm ? 0.48 : 0.42, b: warm ? 0.34 : 0.48,
        size: 1.0 + Math.random() * 1.1, grow: 3.4, life: 0.55 + Math.random() * 0.45, maxLife: 1.0,
      });
    }
  }
  function spawnSparks(x, y, z, count, col, speed = 22) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.95);
      particles.push({
        kind: 'spark', x, y, z, vx: Math.cos(a) * sp, vy: 4 + Math.random() * 12, vz: Math.sin(a) * sp,
        r: col[0] * 2.2, g: col[1] * 2.2, b: col[2] * 2.2, size: 0.35 + Math.random() * 0.35, grow: -0.4,
        life: 0.22 + Math.random() * 0.28, maxLife: 0.5,
      });
    }
  }
  function spawnExplosion(x, y, z, big = false) {
    engine.stampScorchBlast(x, z, big ? 4.8 : 2.5, big ? 0.8 : 0.55);
    audio.explosion(big); addShake(big ? 1.85 : 0.78);
    if (big) { screenFlash = Math.max(screenFlash, 0.34); chroma = Math.max(chroma, 0.72); }
    addRing(x, Math.max(0.3, y), z, 0.5, big ? 11.5 : 5.2, [2.2, 1.05, 0.32], big ? 0.42 : 0.28);
    const puffs = big ? 14 : 7;
    for (let i = 0; i < puffs; i++) {
      const a = Math.random() * Math.PI * 2, dist = Math.random() * (big ? 2.2 : 0.9);
      particles.push({
        kind: 'fire', x: x + Math.cos(a) * dist, y: Math.max(0.5, y + Math.random() * (big ? 2.2 : 0.9)), z: z + Math.sin(a) * dist,
        vx: Math.cos(a) * (big ? 8 : 4), vy: 2.5 + Math.random() * 4.5, vz: Math.sin(a) * (big ? 8 : 4),
        r: 2.4, g: 1.05, b: 0.24, size: (big ? 2.2 : 1.2) + Math.random() * (big ? 1.6 : 0.9), grow: big ? 4.8 : 2.6,
        life: (big ? 0.45 : 0.28) + Math.random() * 0.22, maxLife: big ? 0.67 : 0.5,
      });
    }
    spawnDust(x, 0.4, z, 0, 0, big ? 10 : 4, true);
    spawnSparks(x, y + 0.8, z, big ? 28 : 11, [1.2, 0.85, 0.32], big ? 30 : 18);
  }
  function spawnGhost(m, col = [0.22, 0.92, 1.0]) {
    ghosts.push({
      team: m.team, kind: m.kind, glbBuild: m === player ? customBuild : m.glbBuild,
      x: m.x, y: m.y, z: m.z, moveYaw: m.moveYaw, aimYaw: m.aimYaw,
      bank: m.bank, pitch: m.pitch, wingOpen: m.wingOpen, legSweep: m.legSweep,
      guardPose: m.guardPose || 0, meleeT: m.meleeT || 0, meleeDur: m.meleeDur || 0.24, meleeStep: m.meleeStep || 0,
      scale: m.scale, col, life: 0.22, maxLife: 0.22,
    });
  }

  function resolvePropCollisions(m) {
    for (const ch of world.activeChunks) {
      for (const c of ch.props) {
        if (Math.abs(m.x - c.x) > c.r + 6 || Math.abs(m.z - c.z) > c.r + 6) continue;
        if (m.y > c.h + 0.2) continue;
        const dx = m.x - c.x, dz = m.z - c.z;
        const minD = c.r + m.radius;
        const d = Math.hypot(dx, dz);
        if (d < minD && d > 0.001) {
          const push = minD - d, nx = dx / d, nz = dz / d;
          m.x += nx * push; m.z += nz * push;
          const vn = m.vx * nx + m.vz * nz;
          if (vn < 0) { m.vx -= nx * vn; m.vz -= nz * vn; }
        }
      }
    }
  }
  function hitsProp(x, y, z) {
    for (const ch of world.activeChunks) {
      for (const c of ch.props) {
        if (Math.abs(x - c.x) > c.r + 2 || Math.abs(z - c.z) > c.r + 2) continue;
        if (y > c.h) continue;
        if (Math.hypot(x - c.x, z - c.z) < c.r * 0.92) return true;
      }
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
      if (e) { lockedId = e.id; lockSnapT = 0.25; } else lockedId = -1;
    }
    return e || null;
  }
  function cycleTarget() {
    const alive = activeEnemies.filter((e) => e.alive);
    if (!alive.length) return;
    lockOnEnabled = true;
    alive.sort((a, b) => Math.atan2(a.x - player.x, a.z - player.z) - Math.atan2(b.x - player.x, b.z - player.z));
    const idx = alive.findIndex((e) => e.id === lockedId);
    lockedId = alive[(idx + 1) % alive.length].id;
    lockSnapT = 0.30; audio.lockBeep();
  }
  function toggleLockOn() {
    lockOnEnabled = !lockOnEnabled;
    if (lockOnEnabled) { const n = findNearestEnemy(player.x, player.z); lockedId = n ? n.id : -1; lockSnapT = 0.30; }
    audio.lockBeep();
  }

  // ─── SEAMLESS ENCOUNTER & RIVAL BASE RAID ──────────────────────────────────
  function startPatrolEncounter(patrol) {
    activeEnemies = [];
    const cx = patrol.x, cz = patrol.z;
    for (let i = 0; i < patrol.squad.length; i++) {
      const spec = patrol.squad[i];
      const a = (i / Math.max(1, patrol.squad.length)) * Math.PI * 2 + 0.5;
      const rad = patrol.squad.length === 1 ? 0 : 8.5;
      const ex = cx + Math.sin(a) * rad, ez = cz + Math.cos(a) * rad;
      if (spec.glbBuild) modularLib.ensureBuildLoaded(spec.glbBuild).catch(() => {});
      const isBoss = spec.kind === 'boss';
      activeEnemies.push(makeMech({
        team: 'enemy', kind: spec.kind, name: spec.aceName || '玄甲铁卫',
        glbBuild: spec.glbBuild || null,
        x: ex, z: ez, y: isBoss ? 1.15 : 0.9,
        yaw: Math.atan2(player.x - ex, player.z - ez),
        hp: spec.hp, maxStagger: isBoss ? 95 : 0, scale: spec.scale || 1.0, radius: isBoss ? 1.65 : 1.38,
      }));
    }
    engagement = { kind: 'patrol', patrol, cx, cz, radius: 40, fleeTimer: 0, title: patrol.name };
    lockedId = activeEnemies[0] ? activeEnemies[0].id : -1;
    lockSnapT = 0.30;
    audio.warnBeep();
    addRing(cx, 0.25, cz, 4, engagement.radius, [1.0, 0.45, 0.16], 0.45);
    showBanner(`ENGAGE // ${patrol.name}`, patrol.tier >= 4 ? '#ff5268' : patrol.tier === 3 ? '#34d399' : '#ffbe42', 2.0);
  }

  function startRivalBaseRaid(base) {
    base.discovered = true;
    activeEnemies = [];
    if (!base.turrets || !base.turrets.length) base.turrets = createBaseTurrets(base);
    for (const t of base.turrets) {
      if (!t.alive) continue;
      activeEnemies.push(makeMech({
        team: 'enemy', kind: 'turret', name: `${base.name.split(' ')[0]} · 激光炮塔`,
        turretRef: t, baseRef: base, x: t.x, z: t.z, y: 1.5, yaw: t.aimYaw, hp: t.hp, scale: 1.0, radius: 2.0,
      }));
    }
    const gSpec = GARRISON_UPGRADES[base.garrisonLevel] || GARRISON_UPGRADES[1];
    modularLib.ensureBuildLoaded(base.garrisonBuild).catch(() => {});
    const guard = makeMech({
      team: 'enemy', kind: 'boss', name: `守家司令 · ${gSpec.name}`,
      glbBuild: base.garrisonBuild, baseRef: base, x: base.x, z: base.z + 6, y: 1.15,
      yaw: Math.atan2(player.x - base.x, player.z - base.z),
      hp: gSpec.hp, maxStagger: 95, scale: 1.10, radius: 1.6,
    });
    activeEnemies.push(guard);
    engagement = { kind: 'rival_base', base, cx: base.x, cz: base.z, radius: 56, fleeTimer: 0, title: `RAID // ${base.name}` };
    lockedId = guard.id; lockSnapT = 0.30;
    audio.warnBeep();
    addRing(base.x, 0.25, base.z, 6, engagement.radius, [1.0, 0.26, 0.18], 0.5);
    showBanner(`BASE RAID // 强攻 ${base.name}`, '#ff5268', 2.4);
  }

  function disengageCombat() {
    if (!engagement) return;
    activeEnemies = [];
    projectiles = projectiles.filter((p) => p.team === 'player');
    missiles = []; funnels = []; lockedId = -1; engagement = null;
    audio.newtypeEvade();
    showBanner('DISENGAGE // 已脱离交战圈', '#64efff', 1.8);
    addRing(player.x, 0.3, player.z, 1.0, 12.0, [0.35, 2.2, 2.5], 0.35);
  }

  function spawnLootDrop(x, z, partItem, cores = 0) {
    world.lootDrops.push({
      id: nextId++,
      x: x + (Math.random() - 0.5) * 4.5, z: z + (Math.random() - 0.5) * 4.5,
      partItem, cores, rarity: partItem ? partItem.rarity : 'uncommon', life: 240, bobPhase: Math.random() * Math.PI * 2,
    });
  }

  function completeEngagementVictory() {
    if (!engagement) return;
    const eng = engagement;
    engagement = null; activeEnemies = []; lockedId = -1;
    if (eng.kind === 'patrol') {
      const p = eng.patrol;
      p.alive = false; p.respawnT = 110;
      const dropCount = p.tier >= 4 ? 2 : (p.tier >= 3 && Math.random() < 0.45 ? 2 : 1);
      for (let i = 0; i < dropCount; i++) {
        const gSlot = i === 0 ? (p.guaranteedSlot || null) : null;
        spawnLootDrop(p.x, p.z, rollLootPartForBiome(p.biome, gSlot), 0);
      }
      spawnLootDrop(p.x + 2.2, p.z - 2.0, null, p.tier === 4 ? 26 : p.tier === 3 ? 12 : p.tier === 2 ? 6 : 3);
      audio.staggerBreak();
      showBanner('SQUAD CLEARED // 拾取随机词条装备并安全撤回!', '#ffe45e', 2.6);
    } else if (eng.kind === 'rival_base') {
      const b = eng.base;
      b.raided = true; b.shieldHp = 0; b.respawnTimer = 260;
      for (const t of b.turrets) t.alive = false;
      profile.stats.raidsCompleted++; savePlayerProfile(profile);
      spawnExplosion(b.x, 1.5, b.z - 3.5, true);
      addRing(b.x, 0.5, b.z, 2.0, 26.0, [2.6, 2.0, 0.35], 0.6);
      for (const part of b.vaultLoot.parts) spawnLootDrop(b.x, b.z, part, 0);
      if (b.vaultLoot.cores > 0) spawnLootDrop(b.x + 2.5, b.z + 2.0, null, b.vaultLoot.cores);
      audio.spaBurst();
      showBanner(`BASE RAIDED // ${b.name} 金库已破开!`, '#ffe45e', 3.0);
    }
  }

  function handleHardcorePlayerDeath() {
    const deathX = player.x, deathZ = player.z;
    const droppedParts = [...profile.cargoBay];
    const droppedCores = profile.cargoCores;
    const droppedCargoCount = profile.cargoBay.length;
    profile.cargoBay = []; profile.cargoCores = 0;

    const nonStarterSlots = MODULAR_SLOTS.map((s) => s.key).filter((k) => profile.equippedSlots[k] && !isStarterFreePart(k, profile.equippedSlots[k].partId));
    const blownParts = [];
    if (nonStarterSlots.length > 0) {
      const dropNum = nonStarterSlots.length >= 3 ? (Math.random() < 0.6 ? 2 : 1) : 1;
      for (let i = 0; i < dropNum && nonStarterSlots.length > 0; i++) {
        const pickIdx = Math.floor(Math.random() * nonStarterSlots.length);
        const slotKey = nonStarterSlots.splice(pickIdx, 1)[0];
        const lost = profile.equippedSlots[slotKey];
        blownParts.push(lost); droppedParts.push(lost);
        profile.equippedSlots[slotKey] = createPartItem(slotKey, getStarterPartId(slotKey), 0, 'common', []);
      }
    }
    if (droppedParts.length > 0 || droppedCores > 0) {
      world.wreckageBeacons.push({ id: nextId++, x: deathX, z: deathZ, parts: droppedParts, cores: droppedCores, life: 300, maxLife: 300 });
    }
    profile.stats.deaths++; savePlayerProfile(profile); syncPlayerFromProfile(false);
    lastKiaReport = {
      x: Math.round(deathX), z: Math.round(deathZ),
      distFromBase: Math.round(Math.hypot(deathX - world.playerBase.x, deathZ - world.playerBase.z)),
      droppedCargoCount, droppedCores, blownParts, hasWreckage: droppedParts.length > 0 || droppedCores > 0,
    };
    engagement = null; extractionState = null; activeEnemies = []; projectiles = []; missiles = []; funnels = []; lockedId = -1;
    mode = 'kia'; notifyUI();
  }

  function respawnAtBase() {
    player.alive = true;
    player.x = world.playerBase.x; player.z = world.playerBase.z + 2; player.y = 0.86;
    player.vx = 0; player.vy = 0; player.vz = 0; player.prevX = player.x; player.prevZ = player.z;
    player.moveYaw = Math.PI; player.aimYaw = Math.PI; player.iframeT = 1.0; player.thrusterTrail = [];
    syncPlayerFromProfile(true);
    world.updateActiveChunks(player.x, player.z);
    cam.x = player.x; cam.z = player.z;
    engine.updateDecalCenter(player.x, player.z);
    mode = 'world';
    showBanner('REDEPLOYED AT BASE // 按 [E] 换装或按 [M] 查看残骸坐标!', '#64efff', 2.6);
    notifyUI();
  }

  // ─── GUARD, DAMAGE & 5 ELEMENTAL U/I SKILLS ────────────────────────────────
  function tryGuardHit(target, attacker, dmg, hitX, hitY, hitZ, opts = {}) {
    if (target !== player || !target.alive || !target.guarding || target.guardBreakT > 0) return 'none';
    const src = attacker && attacker.alive ? attacker : findNearestEnemy(target.x, target.z);
    if (target.justGuardT > 0) {
      combo++; comboT = 3.0;
      target.boost = Math.min(target.maxBoost, target.boost + 35);
      target.spa = Math.min(100, target.spa + 22);
      target.iframeT = Math.max(target.iframeT, opts.iframeDur ?? 0.38);
      target.guardCd = 0; target.justGuardT = Math.max(target.justGuardT, 0.14);
      hitstop = Math.max(hitstop, 0.075); slowMo = Math.max(slowMo, 0.34);
      chroma = Math.max(chroma, 0.72); screenFlash = Math.max(screenFlash, 0.24);
      addShake(1.1); audio.justGuard();
      addRing(target.x, target.y + 1.2, target.z, 0.8, 12.0, [2.6, 2.2, 0.65], 0.38);
      spawnSparks(hitX, hitY, hitZ, 24, [2.4, 2.1, 0.6], 28);
      addPopup(target.x, target.y + 2.2, target.z, 'JUST GUARD!!', '#ffe658', true);
      if (src && src.alive) {
        const retYaw = Math.atan2(src.x - target.x, src.z - target.z);
        target.aimYaw = retYaw;
        const speed = 96;
        projectiles.push({
          team: 'player', owner: target, x: hitX, y: target.y + 1.15, z: hitZ,
          vx: Math.sin(retYaw) * speed, vy: 0, vz: Math.cos(retYaw) * speed,
          len: 6.2, width: 0.52, dmg: Math.round((75 + dmg * 1.6) * playerStats.counterMult),
          stagger: 34, col: [2.6, 2.2, 0.5], life: 1.1,
        });
      }
      return 'parry';
    }
    const chipDmg = Math.max(2, Math.round(dmg * 0.20));
    target.hp = Math.max(1, target.hp - chipDmg);
    if (target.maxBoost > 0) target.boost = Math.max(0, target.boost - Math.min(24, 6 + dmg * 0.14));
    target.flashT = 0.06; audio.shieldBlock(); addShake(0.45);
    addRing(hitX, hitY, hitZ, 0.4, 3.6, [0.45, 2.1, 2.5], 0.20);
    addPopup(target.x, target.y + 1.5, target.z, `GUARD -${chipDmg}`, '#7ef4ff', false);
    return 'guard';
  }

  function getRarityVfxPalette(rarity, kitId = 'base') {
    // 5-tier rarity VFX progression (common -> uncommon -> rare -> epic -> legendary) + kit elemental hue
    const kitCols = {
      base:     [1.35, 1.15, 0.82],
      iron:     [0.52, 1.78, 2.38],
      crimson:  [2.65, 0.42, 0.34],
      qinglong: [0.24, 2.65, 1.48],
      baihu:    [0.45, 2.15, 3.25],
      goldwing: [2.95, 2.15, 0.38],
      abyss:    [3.15, 0.34, 0.52],
    };
    const baseCol = kitCols[kitId] || kitCols.iron;
    if (rarity === 'common') {
      return {
        col: [1.32, 1.12, 0.78], slashCol: [1.18, 1.28, 1.44],
        bulletW: 0.16, bulletLen: 2.35, muzzleScale: 0.72, muzzleSparks: 2,
        slashW: 0.64, coreW: 0.22, hitSparks: 6, shockRing: false, scorch: false,
      };
    }
    if (rarity === 'uncommon') {
      return {
        col: baseCol, slashCol: baseCol,
        bulletW: 0.27, bulletLen: 3.6, muzzleScale: 1.12, muzzleSparks: 4,
        slashW: 1.08, coreW: 0.38, hitSparks: 11, shockRing: false, scorch: false,
      };
    }
    if (rarity === 'rare') {
      return {
        col: baseCol, slashCol: baseCol,
        bulletW: 0.38, bulletLen: 4.8, muzzleScale: 1.45, muzzleSparks: 6,
        slashW: 1.52, coreW: 0.56, hitSparks: 16, shockRing: true, scorch: false,
      };
    }
    if (rarity === 'epic') {
      return {
        col: baseCol, slashCol: baseCol,
        bulletW: 0.48, bulletLen: 5.8, muzzleScale: 1.78, muzzleSparks: 9,
        slashW: 1.92, coreW: 0.72, hitSparks: 22, shockRing: true, scorch: true,
      };
    }
    return {
      col: baseCol, slashCol: baseCol,
      bulletW: 0.60, bulletLen: 6.9, muzzleScale: 2.15, muzzleSparks: 12,
      slashW: 2.40, coreW: 0.94, hitSparks: 28, shockRing: true, scorch: true,
    };
  }

  function damageRivalBaseShield(base, dmg, hitX, hitZ, isMelee = false) {
    if (!base || base.shieldHp <= 0) return false;
    base.shieldHp = Math.max(0, base.shieldHp - dmg);
    spawnSparks(hitX, 3.2, hitZ, isMelee ? 18 : 10, isMelee ? [2.6, 2.0, 0.45] : [1.0, 0.35, 0.18], isMelee ? 26 : 18);
    addPopup(hitX, 3.6, hitZ, isMelee ? `破盾暴击 -${dmg}!!` : `SHIELD -${dmg}`, isMelee ? '#ffe45e' : '#ff9468', isMelee);
    if (base.shieldHp <= 0) {
      audio.staggerBreak(); addShake(1.8); screenFlash = Math.max(screenFlash, 0.32);
      addRing(base.x, 1.0, base.z, 8, base.safeRadius + 6, [2.6, 0.45, 0.22], 0.55);
      addPopup(base.x, 5.2, base.z, 'BASE SHIELD SHATTERED!!', '#ffe45e', true);
    }
    return true;
  }

  function damageMech(target, dmg, attacker, opts = {}) {
    if (!target.alive || target.iframeT > 0) return;
    const { kx = 0, kz = 0, launchY = 0, staggerDmg = 0, isMelee = false, isCrit = false } = opts;
    if (target.team === 'enemy' && target.baseRef && target.baseRef.shieldHp > 0 && attacker === player) {
      // EXVS Dual-Synergy: Melee shreds shields at 2.0x; Ranged is resisted (0.55x) by shields!
      const shieldHit = Math.max(4, Math.round(dmg * (isMelee ? 2.0 : 0.55)));
      damageRivalBaseShield(target.baseRef, shieldHit, target.x, target.z, isMelee);
      dmg = Math.max(4, Math.round(dmg * (isMelee ? 0.68 : 0.32)));
    }
    const isTurret = target.kind === 'turret';
    const brokenMult = target.brokenT > 0 ? 1.65 : 1.0;
    const headCritMult = (attacker === player && (isCrit || target.brokenT > 0)) ? playerStats.critMult : 1.0;
    const finalDmg = Math.round(dmg * brokenMult * headCritMult);

    target.hp -= finalDmg; target.flashT = 0.12;
    if (isTurret && target.turretRef) { target.turretRef.hp = target.hp; target.turretRef.flashT = 0.12; }
    if (!isTurret) {
      target.vx += kx; target.vz += kz;
      if (launchY > 0) { target.vy = Math.max(target.vy, launchY); target.stunT = Math.max(target.stunT, 0.32); }
    }
    if (attacker === player) {
      combo++; comboT = 2.8;
      if (playerStats.canSpa) player.spa = Math.min(100, player.spa + (isMelee ? 7.5 : 3.6));
      const crit = isCrit || target.brokenT > 0;
      addPopup(target.x, target.y + 0.4, target.z, crit ? `${finalDmg}!` : `${finalDmg}`, crit ? '#ffd84d' : '#eef6ff', crit || isMelee);
    } else if (target === player) {
      addShake(1.1, kx, kz); chroma = Math.max(chroma, 0.40); audio.hitImpact(true);
    }
    if (target.maxStagger > 0 && target.brokenT <= 0 && staggerDmg > 0) {
      target.stagger += staggerDmg;
      if (target.stagger >= target.maxStagger) {
        target.stagger = target.maxStagger; target.brokenT = 4.8; target.stunT = 1.5; target.telegraphT = 0;
        hitstop = Math.max(hitstop, 0.08); slowMo = Math.max(slowMo, 0.38); chroma = Math.max(chroma, 0.75);
        addShake(1.7); audio.staggerBreak();
        addRing(target.x, target.y + 1.0, target.z, 0.8, 12, [2.5, 2.0, 0.4], 0.45);
        addPopup(target.x, target.y + 1.6, target.z, 'STAGGER BREAK!!', '#ffe04a', true);
      }
    }
    if (target.hp <= 0) {
      target.hp = 0; target.alive = false;
      if (isTurret && target.turretRef) target.turretRef.alive = false;
      spawnExplosion(target.x, target.y + 0.8, target.z, target.kind === 'boss' || isTurret || target === player);
      if (target.team === 'enemy') {
        profile.stats.kills++; hitstop = Math.max(hitstop, target.kind === 'boss' ? 0.09 : 0.045);
        if (target.id === lockedId) { const n = findNearestEnemy(player.x, player.z); lockedId = n ? n.id : -1; }
      } else if (target === player) {
        handleHardcorePlayerDeath();
      }
    }
  }

  function fireBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const speed = opts.speed ?? 82;
    const isP = shooter.team === 'player' || shooter.team === 'ally';
    const mx = opts.mx ?? (shooter.x + fx * 1.9), my = opts.my ?? (shooter.y + 1.15), mz = opts.mz ?? (shooter.z + fz * 1.9);
    shooter.muzzleT = 0.085; shooter.recoilT = 0.13;
    if (opts.col) shooter.muzzleCol = opts.col;
    if (opts.muzzleScale) shooter.muzzleScale = opts.muzzleScale;
    projectiles.push({
      team: isP ? 'player' : 'enemy', owner: shooter, x: mx, y: my, z: mz,
      vx: fx * speed, vy: 0, vz: fz * speed, len: opts.len ?? 4.2, width: opts.width ?? 0.34,
      dmg: opts.dmg ?? 55, stagger: opts.stagger ?? 8,
      col: opts.col ?? (isP ? [0.45, 2.15, 2.65] : [2.4, 0.75, 0.22]), life: 1.15,
    });
    spawnSparks(mx, my, mz, opts.muzzleSparks ?? 3, opts.col ?? [0.6, 1.8, 2.2], 12);
    if (shooter === player && !opts.silent) { audio.beam(opts.pitch ?? 1.0, opts.vol ?? 0.10); addShake(opts.shake ?? 0.20, -fx, -fz); }
  }

  function fireMegaBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const range = opts.range ?? 60, width = opts.width ?? 1.5;
    const x0 = shooter.x + fx * 2.0, y0 = shooter.y + 1.15, z0 = shooter.z + fz * 2.0;
    let endDist = range;
    for (let d = 2; d <= range; d += 1.5) {
      const px = x0 + fx * d, pz = z0 + fz * d;
      if (hitsProp(px, y0, pz)) { endDist = d; spawnSparks(px, y0, pz, 12, opts.col ?? [1.5, 0.5, 2.0], 20); break; }
    }
    const x1 = x0 + fx * endDist, z1 = z0 + fz * endDist;
    engine.stampDriftLine(x0, z0, x1, z1, width * 5.0, 0.62, true);
    megaBeams.push({ x0, y0, z0, x1, y1: y0, z1, width, col: opts.col ?? [2.4, 0.45, 1.9], life: opts.dur ?? 0.34, maxLife: opts.dur ?? 0.34 });
    const isP = shooter.team === 'player' || shooter.team === 'ally';
    const targets = isP ? activeEnemies : [player];
    for (const t of targets) {
      if (!t || !t.alive) continue;
      const wx = t.x - x0, wz = t.z - z0, proj = clamp(wx * fx + wz * fz, 0, endDist);
      if (Math.hypot(t.x - (x0 + fx * proj), t.z - (z0 + fz * proj)) <= t.radius + width * 0.95) {
        const gRes = tryGuardHit(t, shooter, opts.dmg ?? 220, t.x, t.y + 1.2, t.z, { isMegaBeam: true, iframeDur: 0.45 });
        if (gRes === 'none') {
          damageMech(t, opts.dmg ?? 220, shooter, { kx: fx * 20, kz: fz * 20, staggerDmg: opts.stagger ?? 30, isCrit: true });
          spawnSparks(t.x, t.y + 1.2, t.z, 16, opts.col ?? [1.5, 0.4, 1.6], 24);
        }
      }
    }
    if (isP && engagement && engagement.kind === 'rival_base' && engagement.base.shieldHp > 0) {
      const b = engagement.base, wx = b.x - x0, wz = b.z - z0, proj = clamp(wx * fx + wz * fz, 0, endDist);
      if (Math.hypot(b.x - (x0 + fx * proj), b.z - (z0 + fz * proj)) <= b.safeRadius) {
        damageRivalBaseShield(b, Math.round((opts.dmg ?? 220) * 0.9), x0 + fx * proj, z0 + fz * proj);
      }
    }
    if (shooter === player && !opts.silent) { audio.megaBeam(); addShake(1.0, -fx, -fz); chroma = Math.max(chroma, 0.42); hitstop = Math.max(hitstop, 0.032); }
    else if (shooter !== player) { audio.megaBeam(); addShake(0.75); }
  }

  function launchMissiles(shooter, count = 6, dmg = 65, isSpa = false) {
    const isP = shooter.team === 'player' || shooter.team === 'ally';
    const targets = isP ? activeEnemies.filter((e) => e.alive) : [player].filter((m) => m && m.alive);
    if (!targets.length) return;
    audio.missileLaunch();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ang = shooter.aimYaw + side * (1.1 + Math.floor(i / 2) * 0.25) + (Math.random() - 0.5) * 0.2;
      missiles.push({
        team: isP ? 'player' : 'enemy', owner: shooter, target: targets[i % targets.length],
        x: shooter.x + Math.sin(ang) * 1.2, y: shooter.y + 1.6, z: shooter.z + Math.cos(ang) * 1.2,
        vx: Math.sin(ang) * (isSpa ? 28 : 22), vy: 5.5 + Math.random() * 5.0, vz: Math.cos(ang) * (isSpa ? 28 : 22),
        maxSpd: isSpa ? 54 : 44, turnRate: isSpa ? 7.8 : 6.2, dmg, stagger: isSpa ? 13 : 9,
        trail: [], age: 0, life: 2.4, cyan: isSpa && i % 2 === 0,
      });
    }
  }

  function deployFunnels(shooter, count = 6, dmgPerShot = 48, isSpa = false) {
    const targets = activeEnemies.filter((e) => e.alive);
    if (!targets.length) return;
    audio.funnelDeploy();
    for (let i = 0; i < count; i++) {
      const tgt = targets[i % targets.length], side = i % 2 === 0 ? -1 : 1;
      funnels.push({
        owner: shooter, target: tgt, dmgPerShot,
        x: shooter.x + Math.cos(shooter.aimYaw) * side * 1.5, y: shooter.y + 2.0, z: shooter.z - Math.sin(shooter.aimYaw) * side * 1.5,
        vx: Math.cos(shooter.aimYaw) * side * 24, vy: 6 + (i % 3) * 1.5, vz: -Math.sin(shooter.aimYaw) * side * 24,
        yaw: shooter.aimYaw, orbitAngle: (i / count) * Math.PI * 2,
        orbitRad: 6.2 + (i % 2) * 1.8, orbitHeight: 3.2 + (i % 3) * 1.1,
        shotsLeft: isSpa ? 4 : 3, fireT: 0.35 + i * 0.08, trail: [], life: 4.5,
      });
    }
  }

  // ─── 5 ELEMENTAL U-SKILLS (Driven by uRange, uPower, uCd affixes!) ───
  function triggerBackpackSkill(mech) {
    const sk = playerStats.uSkill;
    if (sk === 'none') { showLockHint('未装配推进背包！打铁卫/BOSS爆背包解锁 [U] 技能!'); return; }
    if (mech.funnelCd > 0) return;
    mech.funnelCd = playerStats.uCd;
    mech.funnelMaxCd = playerStats.uCd;
    const uRng = playerStats.uRange;
    const uPwr = playerStats.uPower;
    const tgt = getLockedEnemy();
    const baseYaw = tgt ? Math.atan2(tgt.x - mech.x, tgt.z - mech.z) : mech.aimYaw;

    if (sk === 'missiles') {
      launchMissiles(mech, 5, uPwr, false);
      addPopup(mech.x, mech.y + 2.0, mech.z, '铁卫导弹齐射!', '#ffbe42', false);
    } else if (sk === 'plasma_barrage') {
      for (const off of [-0.18, 0, 0.18]) {
        fireMegaBeam(mech, baseYaw + off, { dmg: uPwr, range: uRng, width: 1.05, col: [2.6, 0.35, 0.25], dur: 0.30, silent: off !== 0 });
      }
      addPopup(mech.x, mech.y + 2.0, mech.z, '赤曜裂地光束!', '#ff5668', true);
    } else if (sk === 'wind_vortex') {
      // QINGLONG: Huge AoE Crescent Emerald Wind Vortex around Player!
      audio.saberSlash(2); addShake(1.1);
      addRing(mech.x, 0.4, mech.z, 2.0, uRng, [0.25, 2.6, 1.45], 0.48);
      addRing(mech.x, 1.4, mech.z, 1.5, uRng * 0.78, [0.45, 2.8, 1.9], 0.38);
      slashes.push({ x: mech.x, y: mech.y + 1.2, z: mech.z, yaw: baseYaw, sweepDir: 1, radius: uRng * 0.55, span: Math.PI * 2, life: 0.32, maxLife: 0.32, heavy: true, warm: false });
      for (const e of activeEnemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - mech.x, e.z - mech.z);
        if (d <= uRng + e.radius) {
          const ang = Math.atan2(e.x - mech.x, e.z - mech.z);
          damageMech(e, uPwr, mech, { kx: Math.sin(ang) * 24, kz: Math.cos(ang) * 24, launchY: 9, staggerDmg: 28, isCrit: true });
          spawnSparks(e.x, e.y + 1.2, e.z, 14, [0.25, 2.5, 1.4], 22);
        }
      }
      addPopup(mech.x, mech.y + 2.2, mech.z, `青龙疾风刃阵 (${uRng}m)!`, '#34d399', true);
    } else if (sk === 'lightning_chain') {
      // BAIHU: Instant High-Speed Chain Lightning across all enemies within uRange!
      audio.justGuard(); addShake(0.95);
      let prevX = mech.x, prevZ = mech.z;
      const inRange = activeEnemies.filter((e) => e.alive && Math.hypot(e.x - mech.x, e.z - mech.z) <= uRng + 4);
      inRange.sort((a, b) => Math.hypot(a.x - mech.x, a.z - mech.z) - Math.hypot(b.x - mech.x, b.z - mech.z));
      if (inRange.length === 0) {
        megaBeams.push({ x0: mech.x, y0: mech.y + 1.3, z0: mech.z, x1: mech.x + Math.sin(baseYaw) * uRng, y1: 1.3, z1: mech.z + Math.cos(baseYaw) * uRng, width: 0.75, col: [0.45, 2.0, 3.0], life: 0.24, maxLife: 0.24 });
      }
      for (const e of inRange) {
        megaBeams.push({ x0: prevX, y0: 1.5, z0: prevZ, x1: e.x, y1: e.y + 1.2, z1: e.z, width: 0.82, col: [0.55, 2.1, 3.2], life: 0.26, maxLife: 0.26 });
        damageMech(e, uPwr, mech, { staggerDmg: 24, isCrit: true });
        spawnSparks(e.x, e.y + 1.2, e.z, 18, [0.45, 2.0, 3.0], 26);
        addRing(e.x, 0.6, e.z, 0.5, 6.5, [0.45, 2.0, 3.0], 0.28);
        prevX = e.x; prevZ = e.z;
      }
      addPopup(mech.x, mech.y + 2.2, mech.z, `白虎连锁天雷 (${uRng}m)!`, '#7dd3fc', true);
    } else if (sk === 'solar_funnels') {
      deployFunnels(mech, 7, Math.round(uPwr * 0.42), false);
      addPopup(mech.x, mech.y + 2.2, mech.z, '金翼烈日浮游炮!', '#ffd84d', true);
    } else if (sk === 'abyss_meteor') {
      // ABYSS: Cataclysmic Hellfire AoE Blast centered on locked target (or ahead)!
      const tx = tgt ? tgt.x : mech.x + Math.sin(baseYaw) * 18;
      const tz = tgt ? tgt.z : mech.z + Math.cos(baseYaw) * 18;
      spawnExplosion(tx, 1.2, tz, true);
      addRing(tx, 0.4, tz, 2.0, uRng, [2.8, 0.35, 0.14], 0.55);
      for (const e of activeEnemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - tx, e.z - tz) <= uRng + e.radius) {
          damageMech(e, uPwr, mech, { launchY: 12, staggerDmg: 42, isCrit: true });
        }
      }
      addPopup(tx, 3.0, tz, `赤狱焚天陨灭 (${uRng}m)!`, '#ff5268', true);
    }
  }

  function triggerMelee(mech) {
    const style = playerStats.meleeStyle || 'dagger'; // 'dagger' | 'axe' | 'blade' | 'spear'
    const maxSteps = playerStats.meleeSteps || 1;
    const vfx = getRarityVfxPalette(playerStats.meleeRarity, playerStats.meleeKit);
    const tgt = getLockedEnemy();
    let aimYaw = mech.aimYaw, dist = 999;
    if (tgt) { aimYaw = Math.atan2(tgt.x - mech.x, tgt.z - mech.z); dist = Math.hypot(tgt.x - mech.x, tgt.z - mech.z); }

    mech.meleeStep = (mech.meleeWindowT > 0 && maxSteps > 1) ? (mech.meleeStep + 1) % maxSteps : 0;
    mech.meleeStyle = style;
    const step = mech.meleeStep;
    const heavy = maxSteps >= 2 && step === maxSteps - 1;
    const isWhirlwind = style === 'blade' && heavy;
    const isSpearThrust = style === 'spear' && !heavy;
    const isAxeSlam = style === 'axe' && heavy;

    mech.aimYaw = aimYaw; mech.moveYaw = aimYaw;
    const speedScale = 1 / Math.max(0.65, playerStats.atkSpdMul);
    const baseDur = style === 'dagger' ? 0.25 : style === 'axe' ? (heavy ? 0.34 : 0.26) : style === 'spear' ? (heavy ? 0.27 : 0.17) : (heavy ? 0.28 : 0.19);
    mech.meleeDur = baseDur * speedScale;
    mech.meleeT = mech.meleeDur;
    mech.meleeWindowT = 0.72;
    mech.saberGlow = 1.0;

    const fx = Math.sin(aimYaw), fz = Math.cos(aimYaw);
    // Magnetic lunge scales by weapon style & rarity (dagger stays grounded, spear thrusts deep!)
    const rushScale = style === 'dagger' ? 0.42 : style === 'axe' ? 0.72 : style === 'spear' ? 1.18 : 1.0;
    const rush = (dist < 22 ? Math.min(54, 16 + dist * 1.85) : 26) * rushScale;
    mech.vx = fx * rush; mech.vz = fz * rush;
    if (heavy && playerStats.hasThrusters) mech.vy = isAxeSlam ? 5.5 : 8.0;

    if (maxSteps > 1 && playerStats.hasThrusters) spawnGhost(mech, vfx.slashCol.map((c) => clamp(c * 0.42, 0.15, 1.0)));

    const hitRange = playerStats.meleeRange * (heavy ? 1.24 : isSpearThrust ? 1.28 : 1.04);

    // ── Weapon-Specific Choreography & Rarity-Scaled VFX ──
    if (isSpearThrust) {
      // SPEAR Steps 0-1: Piercing forward dragon-lance shock beam!
      const lx0 = mech.x + fx * 1.4, lz0 = mech.z + fz * 1.4;
      const lx1 = mech.x + fx * (hitRange + 1.4), lz1 = mech.z + fz * (hitRange + 1.4);
      megaBeams.push({
        x0: lx0, y0: mech.y + 1.18, z0: lz0, x1: lx1, y1: mech.y + 1.18, z1: lz1,
        width: vfx.slashW * 0.72, col: vfx.slashCol, life: 0.19, maxLife: 0.19,
      });
      addRing(lx1, mech.y + 0.9, lz1, 0.4, 2.8 + vfx.slashW, vfx.slashCol, 0.22);
    } else {
      const span = isWhirlwind ? Math.PI * 2 : style === 'dagger' ? 1.55 : isAxeSlam ? 3.2 : style === 'blade' ? 3.1 : heavy ? 4.4 : 2.4;
      const rad = (isWhirlwind ? hitRange * 0.88 : (heavy ? 1.12 : 0.88) * (playerStats.meleeRange * 0.76));
      slashes.push({
        x: mech.x + (isWhirlwind ? 0 : fx * 1.5), y: mech.y + 1.18, z: mech.z + (isWhirlwind ? 0 : fz * 1.5),
        yaw: aimYaw, sweepDir: step === 1 ? -1 : 1,
        radius: rad, span, life: heavy ? 0.28 : 0.19, maxLife: heavy ? 0.28 : 0.19,
        heavy, col: vfx.slashCol, width: vfx.slashW * (heavy ? 1.28 : 1.0), coreW: vfx.coreW * (heavy ? 1.25 : 1.0),
      });
    }

    if (isAxeSlam || (heavy && vfx.scorch)) {
      const sx = mech.x + fx * (hitRange * 0.55), sz = mech.z + fz * (hitRange * 0.55);
      engine.stampScorchBlast(sx, sz, isAxeSlam ? 3.8 : 4.6, 0.62);
      spawnDust(sx, 0.35, sz, fx * 6, fz * 6, 4, true);
      addRing(sx, 0.35, sz, 0.8, hitRange * 0.95, vfx.slashCol, 0.34);
    } else if (isWhirlwind || (heavy && vfx.shockRing)) {
      addRing(mech.x, 0.45, mech.z, 1.0, hitRange * 1.05, vfx.slashCol, 0.36);
    }

    audio.saberSlash(heavy ? 2 : step);
    addShake(heavy ? 1.05 : style === 'axe' ? 0.55 : 0.30, fx, fz);

    // ── Hit Detection & EXVS Melee Rewards (Boost/SPA Refill + 3x Stagger + 2x Shield Shred!) ──
    const dmgMult = isWhirlwind ? 1.65 : isAxeSlam ? 1.55 : heavy ? 1.58 : step === 1 ? 1.15 : 1.0;
    const hitDmg = Math.round(playerStats.meleeDmg * dmgMult);
    let hitAny = false;
    for (const e of activeEnemies) {
      if (!e.alive) continue;
      const dx = e.x - mech.x, dz = e.z - mech.z, d = Math.hypot(dx, dz);
      if (d > hitRange + e.radius) continue;
      if (isSpearThrust) {
        // Piercing straight line check in front of mech!
        const proj = dx * fx + dz * fz;
        const perp = Math.abs(dx * fz - dz * fx);
        if (proj < -0.5 || proj > hitRange + e.radius + 0.8 || perp > e.radius + 1.85) continue;
      } else if (!isWhirlwind) {
        const maxArc = style === 'dagger' ? 1.05 : style === 'blade' ? 1.85 : 1.45;
        const angDiff = Math.abs(wrapAngle(Math.atan2(dx, dz) - aimYaw));
        if (!heavy && angDiff > maxArc && d > 2.6) continue;
      }
      hitAny = true;
      damageMech(e, hitDmg, mech, {
        kx: fx * (heavy ? 28 : isSpearThrust ? 15 : 9), kz: fz * (heavy ? 28 : isSpearThrust ? 15 : 9),
        launchY: heavy ? 12.0 : style === 'dagger' ? 1.8 : 4.5,
        staggerDmg: Math.round(playerStats.meleeStagger * (heavy ? 1.65 : 1.0)),
        isMelee: true, isCrit: heavy,
      });
      spawnSparks(e.x, e.y + 1.2, e.z, Math.round(vfx.hitSparks * (heavy ? 1.35 : 1.0)), vfx.slashCol, heavy ? 28 : 18);
    }

    // Direct 2.0x Shield-Shred when slashing Rival Base Shield Dome!
    if (engagement && engagement.kind === 'rival_base' && engagement.base.shieldHp > 0) {
      const b = engagement.base;
      const dB = Math.hypot(mech.x - b.x, mech.z - b.z);
      if (Math.abs(dB - b.safeRadius) <= hitRange + 2.5 || dB <= b.safeRadius) {
        hitAny = true;
        damageRivalBaseShield(b, Math.round(hitDmg * 2.0), mech.x + fx * 2.0, mech.z + fz * 2.0, true);
      }
    }

    if (hitAny) {
      // EXVS Core Loop: Melee hits instantly refill Boost & SPA (Zero Ammo!)
      if (mech.maxBoost > 0) mech.boost = Math.min(mech.maxBoost, mech.boost + playerStats.meleeBoostGain);
      if (playerStats.canSpa) mech.spa = Math.min(100, mech.spa + playerStats.meleeSpaGain);
      hitstop = Math.max(hitstop, heavy ? 0.075 : 0.032);
      audio.hitImpact(heavy);
      addShake(heavy ? 1.45 : 0.55, fx, fz);
    }
  }

  function triggerSpa(mech) {
    if (!playerStats.canSpa) { showLockHint('装备稀有及以上主手武装解锁 [I] 终极必杀!'); return; }
    if (mech.spa < 100) return;
    mech.spa = 0; mech.iframeT = 0.85; mech.boost = mech.maxBoost; mech.wingOpen = 1.25;
    slowMo = 0.45; chroma = 0.88; screenFlash = 0.48;
    audio.spaBurst(); addShake(1.9);
    const iRng = playerStats.iRange, iPwr = playerStats.iPower;
    const tgt = getLockedEnemy();
    const baseYaw = tgt ? Math.atan2(tgt.x - mech.x, tgt.z - mech.z) : mech.aimYaw;
    addPopup(mech.x, mech.y + 2.4, mech.z, `${playerStats.iSkillName}!!`, '#ffe45e', true);

    if (playerStats.iSkill === 'azure_tempest' || playerStats.iSkill === 'abyss_cataclysm') {
      const isAbyss = playerStats.iSkill === 'abyss_cataclysm';
      const col = isAbyss ? [2.8, 0.32, 0.16] : [0.22, 2.7, 1.55];
      addRing(mech.x, 0.5, mech.z, 2.0, iRng, col, 0.65);
      addRing(mech.x, 1.8, mech.z, 1.5, iRng * 0.72, col, 0.50);
      for (const e of activeEnemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - mech.x, e.z - mech.z) <= iRng + e.radius) {
          damageMech(e, iPwr * 2.1, mech, { launchY: 16, staggerDmg: 65, isCrit: true });
          spawnExplosion(e.x, e.y + 1.0, e.z, true);
        }
      }
    } else {
      addRing(mech.x, mech.y + 1.0, mech.z, 1.0, 22, [0.5, 2.2, 2.5], 0.48);
      launchMissiles(mech, 8, Math.round(iPwr * 0.55), true);
      deployFunnels(mech, 6, Math.round(iPwr * 0.38), true);
      for (let i = -2; i <= 2; i++) {
        fireMegaBeam(mech, baseYaw + i * 0.14, {
          dmg: iPwr, range: iRng, stagger: 20, width: 1.1,
          col: playerStats.iSkill === 'thunder_storm' ? [0.45, 2.0, 3.0] : [2.5, 1.85, 0.35], dur: 0.38, silent: i !== -2,
        });
      }
    }
  }

  function checkJustEvade(m) {
    let nearDanger = false;
    for (const p of projectiles) {
      if (p.team === 'enemy' && Math.hypot(p.x - m.x, p.z - m.z) < 5.8) { nearDanger = true; break; }
    }
    if (nearDanger) {
      slowMo = Math.max(slowMo, 0.42); chroma = Math.max(chroma, 0.70);
      m.boost = Math.min(m.maxBoost, m.boost + 45); m.spa = Math.min(100, m.spa + 18);
      audio.newtypeEvade(); addRing(m.x, m.y + 1.0, m.z, 0.8, 10.5, [0.45, 2.4, 2.5], 0.38);
      addPopup(m.x, m.y + 2.0, m.z, 'NEWTYPE EVADE!', '#6ef7ff', true);
    }
  }

  // ─── PLAYER & INFINITE WORLD STEP ──────────────────────────────────────────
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
    if (player.reloadT > 0) { player.reloadT -= dt; if (player.reloadT <= 0) player.ammo = player.maxAmmo; }
    if (lockSnapT > 0) lockSnapT = Math.max(0, lockSnapT - dt);

    // Check Player Base Safe Dome & Auto-Bank
    const pb = world.playerBase;
    inPlayerBaseSafe = Math.hypot(player.x - pb.x, player.z - pb.z) <= pb.safeRadius;
    if (inPlayerBaseSafe) {
      const shSpec = SHIELD_UPGRADES[pb.shieldLevel] || SHIELD_UPGRADES[1];
      player.hp = Math.min(player.maxHp, player.hp + shSpec.healRate * dt);
      if (player.maxBoost > 0) player.boost = Math.min(player.maxBoost, player.boost + 75 * dt);
      if ((profile.cargoBay.length > 0 || profile.cargoCores > 0) && autoBankCooldown <= 0) {
        const partCnt = profile.cargoBay.length, coreCnt = profile.cargoCores;
        profile.stashParts.push(...profile.cargoBay); profile.cores += coreCnt;
        profile.cargoBay = []; profile.cargoCores = 0; profile.stats.extractions++;
        savePlayerProfile(profile); autoBankCooldown = 1.0;
        audio.justGuard(); addRing(pb.x, 0.4, pb.z, 3.0, pb.safeRadius, [0.32, 2.4, 2.6], 0.55);
        showBanner(`EXTRACTION COMPLETE // +${partCnt} 件词条装备 +${coreCnt}◆ 已安全入库!`, '#7ef2a6', 2.8);
      }
      if (input.interactQueued) { input.interactQueued = false; openBaseHangar('workshop'); return; }
    } else if (input.interactQueued) {
      input.interactQueued = false;
      if (nearBeacon && nearBeacon.lit && (profile.cargoBay.length > 0 || profile.cargoCores > 0) && !extractionState) {
        extractionState = { beacon: nearBeacon, timer: 0, duration: 6.0 };
        audio.warnBeep();
        showBanner('呼叫运输机撤离中 // 请在信标圈内坚守 6 秒!', '#64efff', 2.4);
      } else if (engagement) {
        input.meleeQueued = true;
      } else {
        showLockHint('回自家基地按 [E] 进机库 · 按 [M] 展开末日大陆大地图!');
      }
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
    } else if (iLen > 0) { targetAimYaw = Math.atan2(ix, iz); }

    // Guard
    if (input.guardPressed) {
      input.guardPressed = false;
      if (!playerStats.canGuard) showLockHint('未装配副手盾甲！无法举盾格挡!');
      else if (player.guardBreakT <= 0 && player.guardCd <= 0) {
        player.guarding = true; player.justGuardT = playerStats.jgWindow; player.meleeT = 0; input.chargeT = 0; audio.shieldUp();
      }
    }
    if (playerStats.canGuard && input.guardHeld && player.guardBreakT <= 0 && player.dashT <= 0 && player.meleeT <= 0) {
      player.guarding = true;
    } else if (player.guarding) {
      player.guarding = false; if (player.guardCd <= 0) player.guardCd = 0.16;
    }
    player.guardPose += ((player.guarding ? 1 : 0) - player.guardPose) * Math.min(1, dt * 22);

    // Quick Step Dash (White Starter Backpack has short 1.45s sputter-dash; Upgraded thrusters unlock full EXVS Boost Step!)
    if (input.dashQueued) {
      input.dashQueued = false;
      const dashCost = playerStats.hasThrusters ? 16 : 18;
      if (!playerStats.canDash) {
        showLockHint('未装备推进背包！');
      } else if (player.dashCd <= 0 && player.boost >= dashCost) {
        player.boost -= dashCost;
        player.dashT = playerStats.hasThrusters ? 0.24 : 0.17;
        player.dashCd = playerStats.dashCd;
        player.iframeT = Math.max(player.iframeT, playerStats.hasThrusters ? 0.24 : 0.18);
        player.meleeT = 0; player.guarding = false;
        const dx = iLen > 0 ? ix : Math.sin(player.aimYaw), dz = iLen > 0 ? iz : Math.cos(player.aimYaw);
        const dSpd = playerStats.dashSpd * (engagement || !playerStats.hasThrusters ? 1.0 : 1.32);
        player.vx = dx * dSpd; player.vz = dz * dSpd; player.moveYaw = Math.atan2(dx, dz);
        audio.boostDash();
        if (playerStats.hasThrusters) {
          addRing(player.x, player.y + 0.5, player.z, 0.5, 4.4, [0.35, 1.9, 2.4], 0.22);
          spawnDust(player.x, 0.3, player.z, -player.vx, -player.vz, 5, true);
          spawnGhost(player, [0.22, 0.92, 1.0]);
        } else {
          // Sputtering amber spark burst for White Starter Civilian Thruster Pack!
          addRing(player.x, player.y + 0.4, player.z, 0.4, 2.8, [1.8, 1.25, 0.45], 0.18);
          spawnSparks(player.x - dx * 0.9, player.y + 1.2, player.z - dz * 0.9, 8, [2.1, 1.35, 0.42], 16);
          spawnDust(player.x, 0.25, player.z, -player.vx * 0.6, -player.vz * 0.6, 3, true);
        }
        if (engagement) checkJustEvade(player);
      }
    }

    if (input.meleeQueued) { input.meleeQueued = false; if (player.meleeT <= 0.05) triggerMelee(player); }
    if (input.funnelQueued) { input.funnelQueued = false; triggerBackpackSkill(player); }
    if (input.spaQueued) { input.spaQueued = false; triggerSpa(player); }

    // Ranged Fire (White Starter Rust Pistol -> Rarity-Scaled Beams!)
    if (input.fireHeld && !player.guarding) {
      if (!playerStats.canRanged) {
        showLockHint('未装备远程武器！');
        input.chargeT = 0;
      } else {
        input.chargeT += dt;
        if (input.chargeT <= 0.22 && player.fireCd <= 0 && player.reloadT <= 0 && player.ammo > 0) {
          const rVfx = getRarityVfxPalette(playerStats.rangedRarity, playerStats.rangedKit);
          player.fireCd = playerStats.wpnFireCd; player.ammo--;
          if (player.ammo <= 0) player.reloadT = 1.05 / Math.max(0.75, playerStats.atkSpdMul);
          fireBeam(player, targetAimYaw, {
            dmg: playerStats.wpnDmg,
            speed: playerStats.wpnBulletSpd,
            stagger: playerStats.rangedRarity === 'common' ? 4 : 8,
            col: rVfx.col, width: rVfx.bulletW, len: rVfx.bulletLen,
            muzzleScale: rVfx.muzzleScale, muzzleSparks: rVfx.muzzleSparks,
            pitch: playerStats.rangedRarity === 'common' ? 0.78 : playerStats.rangedRarity === 'legendary' ? 1.18 : 1.0,
            vol: playerStats.rangedRarity === 'common' ? 0.07 : 0.11,
            shake: playerStats.rangedRarity === 'common' ? 0.10 : 0.22,
          });
        }
      }
    } else {
      if (playerStats.canRanged && playerStats.chargeMode !== 'none' && input.chargeT >= 0.45 && !player.guarding) {
        const rVfx = getRarityVfxPalette(playerStats.rangedRarity, playerStats.rangedKit);
        fireMegaBeam(player, targetAimYaw, { dmg: playerStats.chargeDmg, width: 1.45 + rVfx.bulletW, col: rVfx.col });
      }
      input.chargeT = 0;
    }

    // Hover & Movement (True 3x~5x speed difference between Lv.0 bare walk and upgraded thruster flight!)
    const hovering = playerStats.canHover && input.hover && player.boost > 2 && !player.guarding;
    if (hovering) player.boost = Math.max(0, player.boost - 16 * dt);
    else if (player.maxBoost > 0 && player.dashT <= 0 && !player.guarding) {
      player.boost = Math.min(player.maxBoost, player.boost + playerStats.boostRegen * (engagement ? 1.0 : 1.45) * dt);
    }

    const curBiome = sampleBiomeField(player.x, player.z);
    const shallowSlow = (curBiome.isToxicShallow && !hovering) ? 0.74 : 1.0;
    const cruiseBonus = (!engagement && playerStats.hasThrusters) ? 1.38 : 1.0; // Lv.0 walker gets ZERO cruise boost!
    const guardScale = player.guarding ? 0.52 : 1.0;
    const baseAccel = (player.dashT > 0 ? 78 : playerStats.hasThrusters ? 132 : 82) * playerStats.speedMul * cruiseBonus * shallowSlow * guardScale;
    const drag = player.dashT > 0 ? 2.4 : playerStats.hasThrusters ? 4.3 : 6.2;
    if (player.meleeT <= 0) { player.vx += ix * baseAccel * dt; player.vz += iz * baseAccel * dt; }
    const damp = Math.exp(-drag * dt);
    player.vx *= damp; player.vz *= damp;

    const spd = Math.hypot(player.vx, player.vz);
    const walkBob = (!playerStats.hasThrusters && spd > 1.5) ? Math.abs(Math.sin(time * 9.5)) * 0.14 : 0;
    const targetY = hovering ? playerStats.hoverY : (player.dashT > 0 ? 1.85 : (playerStats.hasThrusters ? 0.94 + Math.sin(time * 5.0) * 0.12 : 0.78 + walkBob));
    player.vy += ((targetY - player.y) * 26 - player.vy * 6.2) * dt;
    player.y = Math.max(0.72, player.y + player.vy * dt);

    if (player.meleeT <= 0) player.aimYaw = wrapAngle(player.aimYaw + wrapAngle(targetAimYaw - player.aimYaw) * Math.min(1, dt * 18));
    if (spd > 2.2) {
      player.moveYaw = wrapAngle(player.moveYaw + wrapAngle(Math.atan2(player.vx, player.vz) - player.moveYaw) * Math.min(1, dt * 12));
    } else {
      player.moveYaw = wrapAngle(player.moveYaw + wrapAngle(player.aimYaw - player.moveYaw) * Math.min(1, dt * 8));
    }

    const aimFwdDot = (player.vx * Math.sin(player.aimYaw) + player.vz * Math.cos(player.aimYaw)) / 34;
    const latDot = (player.vx * Math.cos(player.aimYaw) - player.vz * Math.sin(player.aimYaw)) / 34;
    player.aimFwdDot = aimFwdDot; player.aimLatDot = latDot;
    const moveBlend = clamp(spd / 4.2, 0, 1);
    if (playerStats.hasThrusters) {
      player.bank += (clamp(-latDot * 0.56, -0.65, 0.65) - player.bank) * Math.min(1, dt * 13);
      player.pitch += (clamp(aimFwdDot * 0.42, -0.35, 0.54) - player.pitch) * Math.min(1, dt * 13);
      player.wingOpen += ((hovering || player.dashT > 0 ? 1.15 : 0.25 + Math.min(0.55, spd / 44)) - player.wingOpen) * Math.min(1, dt * 11);
      const targetLeg = (locked && aimFwdDot < -0.18) ? clamp(aimFwdDot * 0.65, -0.58, 0) : clamp(spd / 32 + (hovering ? 0.35 : 0), 0, 0.92);
      player.legSweep += (targetLeg - player.legSweep) * Math.min(1, dt * 11);
      player.walkBlend = (player.walkBlend || 0) * Math.exp(-10 * dt);
    } else {
      // Heavy full-body bipedal mecha march cycle (bold stride, torso rock, footstep dust & prints!)
      const prevStepIdx = Math.floor(player.walkPhase / Math.PI);
      if (spd > 0.6) {
        player.walkPhase += Math.max(5.4, spd * 1.45) * dt;
      }
      player.walkBlend = (player.walkBlend || 0) + (moveBlend - (player.walkBlend || 0)) * Math.min(1, dt * 12);
      const sPhase = Math.sin(player.walkPhase);
      const cPhase = Math.cos(player.walkPhase);
      player.legSweep = sPhase * 0.94 * player.walkBlend;
      // Weighty left-right body rock onto each planted foot + forward march lean!
      player.bank += (cPhase * 0.16 * player.walkBlend - player.bank) * Math.min(1, dt * 14);
      player.pitch += ((0.14 + Math.abs(sPhase) * 0.11) * player.walkBlend - player.pitch) * Math.min(1, dt * 14);
      player.wingOpen = 0.15;

      // Trigger crisp footstep dust puff + dark boot footprint on every foot plant!
      const curStepIdx = Math.floor(player.walkPhase / Math.PI);
      if (spd > 1.2 && curStepIdx !== prevStepIdx) {
        const side = (curStepIdx & 1) === 0 ? 1 : -1;
        const fx = player.x + Math.cos(player.moveYaw) * side * 0.62;
        const fz = player.z - Math.sin(player.moveYaw) * side * 0.62;
        spawnDust(fx, 0.22, fz, -player.vx * 0.35, -player.vz * 0.35, 2, true);
        engine.stampScorchBlast(fx, fz, 0.85, 0.36);
      }
    }

    // Infinite movement — NO world boundary clamp! Only block impassable Deep Toxic Ocean when walking!
    player.prevX = player.x; player.prevZ = player.z;
    const nextX = player.x + player.vx * dt;
    const nextZ = player.z + player.vz * dt;
    const nextBiome = sampleBiomeField(nextX, nextZ);
    if (nextBiome.isDeepOcean && !hovering) {
      player.vx *= -0.25; player.vz *= -0.25;
      showLockHint('深层污染黑海不可涉水！装备推进背包按 [SPACE] 腾空掠过或绕行');
    } else {
      player.x = nextX; player.z = nextZ;
    }
    resolvePropCollisions(player);

    // Stream infinite 3x3 chunks around player + update sliding scorch decal window!
    if (world.updateActiveChunks(player.x, player.z)) persistVisitedAndBeacons();
    engine.updateDecalCenter(player.x, player.z);

    if (nextBiome.biome !== lastBiomeId) {
      lastBiomeId = nextBiome.biome;
      if (!engagement) showBanner(nextBiome.meta.name, nextBiome.meta.color, 2.2);
    }

    // Engagement Ring Disengage logic
    if (engagement) {
      const dRing = Math.hypot(player.x - engagement.cx, player.z - engagement.cz);
      if (dRing >= engagement.radius - 2.2) {
        engagement.fleeTimer += dt;
        if (dRing > engagement.radius + 1.5 && engagement.fleeTimer < 1.2) {
          const ang = Math.atan2(player.x - engagement.cx, player.z - engagement.cz);
          player.x = engagement.cx + Math.sin(ang) * (engagement.radius + 1.5);
          player.z = engagement.cz + Math.cos(ang) * (engagement.radius + 1.5);
        }
        if (engagement.fleeTimer >= 1.2) disengageCombat();
      } else {
        engagement.fleeTimer = Math.max(0, engagement.fleeTimer - dt * 2.2);
      }
    }

    // Only stamp drift scorch tracks & thruster trails when Thrusters are actually equipped!
    if (playerStats.hasThrusters && spd > 12 && player.y < 2.6) {
      const rx = Math.cos(player.moveYaw) * 0.65, rz = -Math.sin(player.moveYaw) * 0.65;
      const str = player.dashT > 0 ? 0.55 : 0.26;
      engine.stampDriftLine(player.prevX - rx, player.prevZ - rz, player.x - rx, player.z - rz, 3.2, str);
      engine.stampDriftLine(player.prevX + rx, player.prevZ + rz, player.x + rx, player.z + rz, 3.2, str);
      player.trackTimer -= dt;
      if (player.trackTimer <= 0) {
        player.trackTimer = player.dashT > 0 ? 0.028 : 0.07;
        spawnDust(player.x - Math.sin(player.moveYaw) * 1.4, 0.35, player.z - Math.cos(player.moveYaw) * 1.4, -player.vx, -player.vz, 1, true);
      }
    }
    if (playerStats.hasThrusters) {
      player.thrusterTrail.push({ x: player.x - Math.sin(player.aimYaw) * 1.1, y: player.y + 1.0, z: player.z - Math.cos(player.aimYaw) * 1.1, w: player.dashT > 0 ? 0.72 : 0.34 });
      if (player.thrusterTrail.length > 16) player.thrusterTrail.shift();
    } else {
      player.thrusterTrail.length = 0;
    }

    if (player.dashT > 0 && Math.random() < 0.55) spawnGhost(player, [0.22, 0.92, 1.0]);
    if (customBuild && customBuild.ionFx && Math.random() < 0.65) {
      const a = Math.random() * Math.PI * 2, rad = 1.1 + Math.random() * 1.4, warm = Math.random() < 0.28;
      particles.push({
        kind: 'spark', x: player.x + Math.cos(a) * rad, y: player.y + 0.2 + Math.random() * 2.2, z: player.z + Math.sin(a) * rad,
        vx: -Math.sin(a) * 3.5 + player.vx * 0.25, vy: 3.2 + Math.random() * 4.2, vz: Math.cos(a) * 3.5 + player.vz * 0.25,
        r: warm ? 2.8 : 0.32, g: warm ? 1.85 : 2.5, b: warm ? 0.35 : 3.1,
        size: 0.24 + Math.random() * 0.24, grow: -0.32, life: 0.36 + Math.random() * 0.26, maxLife: 0.62,
      });
    }
    audio.setThruster(playerStats.hasThrusters ? clamp(spd / 48 + (hovering ? 0.45 : 0), 0.04, 1) : 0);
  }

  function stepOpenWorld(dt) {
    const pb = world.playerBase;
    for (const t of pb.turrets) if (t.alive) t.aimYaw = wrapAngle(t.aimYaw + dt * 0.45);
    if (allyGarrison && allyGarrison.alive) {
      const orb = time * 0.42;
      const gx = pb.x + Math.sin(orb) * 14.0, gz = pb.z + Math.cos(orb) * 14.0;
      allyGarrison.aimYaw = Math.atan2(gx - allyGarrison.x, gz - allyGarrison.z);
      allyGarrison.moveYaw = allyGarrison.aimYaw;
      allyGarrison.x += (gx - allyGarrison.x) * Math.min(1, dt * 3.2);
      allyGarrison.z += (gz - allyGarrison.z) * Math.min(1, dt * 3.2);
      allyGarrison.y = 1.15 + Math.sin(time * 3.2) * 0.16;
    }

    nearBeacon = null;
    for (const ch of world.activeChunks) {
      // Signal Beacon discovery & 6-Second Field Extraction Holdout!
      if (ch.beacon) {
        const bc = ch.beacon;
        const d = Math.hypot(player.x - bc.x, player.z - bc.z);
        if (d < 16) {
          nearBeacon = bc;
          if (!bc.lit) {
            bc.lit = true;
            world.litBeacons.set(bc.id, { id: bc.id, name: bc.name, x: bc.x, z: bc.z, biome: bc.biome });
            persistVisitedAndBeacons();
            audio.justGuard();
            addRing(bc.x, 0.5, bc.z, 2, 18, [0.32, 2.5, 2.8], 0.55);
            showBanner(`BEACON LIT // ${bc.name} 已点亮! [M]地图支持基地空投 & 野外撤离`, '#64efff', 3.0);
          }
        }
      }

      // Rival Base discovery & Raid Trigger
      if (ch.rivalBase) {
        const rb = ch.rivalBase;
        if (rb.raided) {
          rb.respawnTimer -= dt;
          if (rb.respawnTimer <= 0) { rb.raided = false; rb.shieldHp = rb.shieldMaxHp; rb.turrets = createBaseTurrets(rb); }
        } else {
          const d = Math.hypot(player.x - rb.x, player.z - rb.z);
          if (!rb.discovered && d < 220) {
            rb.discovered = true; audio.lockBeep();
            showBanner(`INTEL // 侦测到敌方基地: ${rb.name}`, '#ff7a58', 2.2);
          }
          if (!engagement && d < rb.engageRadius) startRivalBaseRaid(rb);
          for (const t of rb.turrets) if (t.alive && (!engagement || engagement.base !== rb)) t.aimYaw = wrapAngle(t.aimYaw + dt * 0.55);
        }
      }

      // Roaming Patrols
      for (const p of ch.patrols) {
        if (!p.alive) { p.respawnT -= dt; if (p.respawnT <= 0) { p.alive = true; p.x = p.homeX; p.z = p.homeZ; } continue; }
        if (engagement && engagement.patrol === p) continue;
        p.roamAngle += (p.roamSpeed / Math.max(12, p.roamRad)) * dt;
        p.x = p.homeX + Math.sin(p.roamAngle) * p.roamRad;
        p.z = p.homeZ + Math.cos(p.roamAngle) * p.roamRad;
        if (!engagement && player.alive && !inPlayerBaseSafe && Math.hypot(player.x - p.x, player.z - p.z) < 30) {
          startPatrolEncounter(p);
        }
      }
    }

    // Field Extraction Holdout Timer (6 seconds inside lit Beacon circle!)
    if (extractionState) {
      const bc = extractionState.beacon;
      if (Math.hypot(player.x - bc.x, player.z - bc.z) > 16 || !player.alive) {
        extractionState = null;
        showBanner('撤离中断 // 已离开信标撤离范围', '#ff8464', 1.8);
      } else {
        extractionState.timer += dt;
        if (extractionState.timer >= extractionState.duration) {
          const partCnt = profile.cargoBay.length, coreCnt = profile.cargoCores;
          profile.stashParts.push(...profile.cargoBay); profile.cores += coreCnt;
          profile.cargoBay = []; profile.cargoCores = 0; profile.stats.extractions++;
          savePlayerProfile(profile);
          extractionState = null;
          audio.spaBurst();
          addRing(bc.x, 0.5, bc.z, 2, 24, [0.35, 2.6, 2.2], 0.6);
          showBanner(`FIELD EXTRACTION // +${partCnt}件装备 +${coreCnt}◆ 已空运安全入库!`, '#7ef2a6', 3.0);
        }
      }
    }

    // Loot Drop Pickup
    for (let i = world.lootDrops.length - 1; i >= 0; i--) {
      const ld = world.lootDrops[i];
      ld.life -= dt;
      if (ld.life <= 0) { world.lootDrops.splice(i, 1); continue; }
      if (player.alive && Math.hypot(player.x - ld.x, player.z - ld.z) < 5.5) {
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

    // Wreckage Corpse-Run Recovery
    for (let i = world.wreckageBeacons.length - 1; i >= 0; i--) {
      const wb = world.wreckageBeacons[i];
      wb.life -= dt;
      if (wb.life <= 0) { world.wreckageBeacons.splice(i, 1); continue; }
      if (player.alive && Math.hypot(player.x - wb.x, player.z - wb.z) < 6.0) {
        profile.cargoBay.push(...wb.parts); profile.cargoCores += wb.cores;
        audio.justGuard(); addRing(wb.x, 0.4, wb.z, 1.0, 12.0, [2.6, 2.2, 0.45], 0.45);
        showBanner(`WRECKAGE RECOVERED // 已找回 ${wb.parts.length}件遗失装备 & ${wb.cores}◆!`, '#ffe45e', 2.8);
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

      if (e.kind === 'turret') {
        const dx = player.x - e.x, dz = player.z - e.z, dist = Math.hypot(dx, dz) || 1;
        e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(Math.atan2(dx, dz) - e.aimYaw) * Math.min(1, dt * 4.5));
        if (e.turretRef) { e.turretRef.aimYaw = e.aimYaw; if (e.turretRef.flashT > 0) e.turretRef.flashT -= dt; }
        const tSpec = TURRET_UPGRADES[e.baseRef?.turretLevel || 1] || TURRET_UPGRADES[1];
        if (player.alive && e.fireCd <= 0 && dist < 56) {
          fireBeam(e, e.aimYaw, { speed: 46, dmg: tSpec.dmg, col: [2.6, 0.32, 0.16], width: 0.42 });
          e.fireCd = tSpec.fireCd + Math.random() * 0.35;
        }
        continue;
      }

      const isBoss = e.kind === 'boss';
      const isStarterDrone = e.maxHp <= 115;
      const floorY = isBoss ? 1.15 : 0.9;
      if (e.y > floorY || e.vy > 0) { e.vy -= 36 * dt; e.y += e.vy * dt; if (e.y < floorY) { e.y = floorY; e.vy = 0; } }

      if (player.alive && e.stunT <= 0 && e.brokenT <= 0) {
        const dx = player.x - e.x, dz = player.z - e.z, dist = Math.hypot(dx, dz) || 1;
        const aim = Math.atan2(dx, dz);
        if (e.telegraphT > 0) {
          e.telegraphT -= dt;
          if (e.telegraphT > 0.25) e.telegraphYaw = wrapAngle(e.telegraphYaw + wrapAngle(aim - e.telegraphYaw) * Math.min(1, dt * 4.2));
          e.aimYaw = e.telegraphYaw;
          if (e.telegraphT <= 0) {
            fireMegaBeam(e, e.telegraphYaw, { dmg: isBoss ? 110 : 72, width: isBoss ? 1.4 : 0.95, col: [2.6, 0.55, 0.18], dur: 0.32 });
          }
        } else {
          e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * (isBoss ? 6.2 : 4.0)));
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiTimer = (isBoss ? 1.25 : 1.9) + Math.random() * 1.1; e.aiStrafe = -e.aiStrafe;
            if (isBoss && Math.random() < 0.48) {
              const dashA = aim + e.aiStrafe * 1.15;
              e.vx += Math.sin(dashA) * 30; e.vz += Math.cos(dashA) * 30; spawnGhost(e, [1.0, 0.28, 0.18]);
            }
          }
          // Damaged starter scouts walk closer so bare-fist Lv.0 player can comfortably catch & punch them!
          const prefer = isStarterDrone ? 6.5 : isBoss ? 18 : 19;
          const radPush = dist > prefer + 3 ? 1 : dist < prefer - 4 ? -0.7 : 0;
          const acc = isStarterDrone ? 14 : isBoss ? 48 : 30;
          e.vx += (Math.sin(aim) * radPush + Math.cos(aim) * e.aiStrafe * 0.75) * acc * dt;
          e.vz += (Math.cos(aim) * radPush - Math.sin(aim) * e.aiStrafe * 0.75) * acc * dt;
          if (e.fireCd <= 0 && dist < 50) {
            if (isBoss) {
              if (Math.random() < 0.30) { e.telegraphMax = 0.92; e.telegraphT = 0.92; e.telegraphYaw = aim; audio.warnBeep(); e.fireCd = 2.9; }
              else {
                fireBeam(e, aim - 0.08, { speed: 44, dmg: 30, col: [2.4, 0.65, 0.22], width: 0.42 });
                fireBeam(e, aim + 0.08, { speed: 44, dmg: 30, col: [2.4, 0.65, 0.22], width: 0.42 });
                e.fireCd = 1.45;
              }
            } else {
              fireBeam(e, aim + (Math.random() - 0.5) * 0.16, { speed: isStarterDrone ? 24 : 36, dmg: isStarterDrone ? 12 : 22, col: [2.3, 0.95, 0.25] });
              e.fireCd = (isStarterDrone ? 2.5 : 1.75) + Math.random() * 0.7;
            }
          }
          if (isBoss && e.funnelCd <= 0 && dist < 48) { e.funnelCd = 6.2; launchMissiles(e, 4, 48, false); }
        }
      }
      e.vx *= Math.exp(-3.8 * dt); e.vz *= Math.exp(-3.8 * dt);
      e.x += e.vx * dt; e.z += e.vz * dt;
      const dC = Math.hypot(e.x - engagement.cx, e.z - engagement.cz);
      if (dC > engagement.radius - 4) {
        const a = Math.atan2(e.x - engagement.cx, e.z - engagement.cz);
        e.x = engagement.cx + Math.sin(a) * (engagement.radius - 4);
        e.z = engagement.cz + Math.cos(a) * (engagement.radius - 4);
      }
      resolvePropCollisions(e);
      const spd = Math.hypot(e.vx, e.vz);
      if (spd > 1.5) e.moveYaw = wrapAngle(e.moveYaw + wrapAngle(Math.atan2(e.vx, e.vz) - e.moveYaw) * Math.min(1, dt * 7));
      const eHasJet = e.glbBuild && e.glbBuild.backpack && e.glbBuild.backpack !== 'none';
      if (!eHasJet) {
        e.walkPhase = (e.walkPhase || 0) + (spd > 0.6 ? Math.max(4.8, spd * 1.4) * dt : 0);
        e.walkBlend = clamp(spd / 4.0, 0, 1);
        e.legSweep = Math.sin(e.walkPhase) * 0.88 * e.walkBlend;
        e.bank = Math.cos(e.walkPhase) * 0.14 * e.walkBlend;
        e.pitch = e.brokenT > 0 ? -0.35 : (0.12 + Math.abs(Math.sin(e.walkPhase)) * 0.10) * e.walkBlend;
      } else {
        e.pitch = e.brokenT > 0 ? -0.35 : clamp(spd / 45, 0, 0.28);
        e.legSweep = clamp(spd / 30, 0, 0.55);
      }
      e.wingOpen = isBoss ? 0.58 + Math.min(0.4, spd / 40) : 0.2;
    }

    if (engagement.kind === 'patrol' && !anyAlive && player.alive) completeEngagementVictory();
    else if (engagement.kind === 'rival_base' && player.alive) {
      const guardAlive = activeEnemies.some((e) => e.alive && e.kind === 'boss');
      if (!guardAlive && engagement.base.shieldHp <= 0) completeEngagementVictory();
    }
  }

  function stepProjectilesAndFunnels(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
      if (p.life <= 0) { projectiles.splice(i, 1); continue; }
      if (hitsProp(p.x, p.y, p.z)) { spawnSparks(p.x, p.y, p.z, 6, p.col, 14); projectiles.splice(i, 1); continue; }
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
      if (!hit && p.team === 'player' && engagement && engagement.kind === 'rival_base' && engagement.base.shieldHp > 0) {
        const b = engagement.base;
        if (Math.abs(Math.hypot(p.x - b.x, p.z - b.z) - b.safeRadius) < 2.2) {
          damageRivalBaseShield(b, Math.max(4, Math.round(p.dmg * 0.55)), p.x, p.z, false);
          hit = true;
        }
      }
      if (hit) projectiles.splice(i, 1);
    }

    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i]; m.age += dt; m.life -= dt;
      if (m.target && m.target.alive && m.age > 0.14) {
        const des = Math.atan2(m.target.x - m.x, m.target.z - m.z), cur = Math.atan2(m.vx, m.vz);
        const nextA = cur + clamp(wrapAngle(des - cur), -m.turnRate * dt, m.turnRate * dt);
        const sp = Math.min(m.maxSpd, Math.hypot(m.vx, m.vz) + 46 * dt);
        m.vx = Math.sin(nextA) * sp; m.vz = Math.cos(nextA) * sp; m.vy += ((m.target.y + 1.1 - m.y) * 5.0 - m.vy * 3.2) * dt;
      } else { m.vy -= 9 * dt; }
      m.x += m.vx * dt; m.y = Math.max(0.5, m.y + m.vy * dt); m.z += m.vz * dt;
      m.trail.push({ x: m.x, y: m.y, z: m.z }); if (m.trail.length > 18) m.trail.shift();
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
      const f = funnels[i]; f.life -= dt;
      if (!f.target || !f.target.alive) f.target = findNearestEnemy(f.x, f.z);
      if (f.shotsLeft > 0 && f.target && f.target.alive) {
        f.orbitAngle += 2.6 * dt;
        const tx = f.target.x + Math.sin(f.orbitAngle) * f.orbitRad, ty = f.target.y + f.orbitHeight, tz = f.target.z + Math.cos(f.orbitAngle) * f.orbitRad;
        f.vx += ((tx - f.x) * 18 - f.vx * 4.5) * dt; f.vy += ((ty - f.y) * 14 - f.vy * 4.5) * dt; f.vz += ((tz - f.z) * 18 - f.vz * 4.5) * dt;
        f.yaw = Math.atan2(f.target.x - f.x, f.target.z - f.z); f.fireT -= dt;
        if (f.fireT <= 0) {
          f.fireT = 0.42; f.shotsLeft--;
          const t = f.target;
          megaBeams.push({ x0: f.x, y0: f.y, z0: f.z, x1: t.x, y1: t.y + 1.1, z1: t.z, width: 0.40, col: [0.35, 2.35, 2.6], life: 0.16, maxLife: 0.16 });
          audio.beam(1.38, 0.06); damageMech(t, f.dmgPerShot || 46, f.owner, { staggerDmg: 7 });
        }
      } else {
        const dx = player.x - f.x, dy = player.y + 1.8 - f.y, dz = player.z - f.z;
        f.vx += (dx * 16 - f.vx * 4) * dt; f.vy += (dy * 14 - f.vy * 4) * dt; f.vz += (dz * 16 - f.vz * 4) * dt;
        if (Math.hypot(dx, dz) < 2.2) { funnels.splice(i, 1); continue; }
      }
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      f.trail.push({ x: f.x, y: f.y, z: f.z }); if (f.trail.length > 12) f.trail.shift();
      if (f.life <= 0) funnels.splice(i, 1);
    }
  }

  function stepEffects(dt) {
    for (let i = megaBeams.length - 1; i >= 0; i--) { megaBeams[i].life -= dt; if (megaBeams[i].life <= 0) megaBeams.splice(i, 1); }
    for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].life -= dt; if (slashes[i].life <= 0) slashes.splice(i, 1); }
    for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
    for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i].life -= dt; if (ghosts[i].life <= 0) ghosts.splice(i, 1); }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size = Math.max(0.08, p.size + p.grow * dt);
      if (p.kind === 'spark') { p.vy -= 34 * dt; if (p.y < 0.1) { p.y = 0.1; p.vy *= -0.45; p.vx *= 0.7; p.vz *= 0.7; } }
      else { p.vx *= Math.exp(-3.0 * dt); p.vz *= Math.exp(-3.0 * dt); }
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i]; p.life -= dt; p.y += p.vy * dt; p.vy *= Math.exp(-3.5 * dt);
      if (p.life <= 0) popups.splice(i, 1);
    }
    for (const em of nightEmbers) {
      em.ox += (em.vx + Math.sin(time * 1.4 + em.phase) * 0.9) * dt; em.y += em.vy * dt;
      em.oz += (em.vz + Math.cos(time * 1.1 + em.phase) * 0.6) * dt;
      if (em.y > 18 || em.ox > 75) { em.ox = -75 + Math.random() * 90; em.y = 0.4 + Math.random() * 2.0; em.oz = (Math.random() - 0.5) * 110; }
    }
  }

  function stepCamera(rawDt) {
    const aspect = input.viewW / Math.max(1, input.viewH);
    const wantOrbit = (mode === 'title' || mode === 'base_hangar') ? 1 : 0;
    cam.hangarBlend += (wantOrbit - cam.hangarBlend) * (1 - Math.exp(-6.5 * rawDt));
    if (wantOrbit > 0.5) cam.orbitAngle += rawDt * (mode === 'base_hangar' ? 0.18 : 0.34);

    const spd = player ? Math.hypot(player.vx, player.vz) : 0;
    const isCombat = !!engagement;
    const isWalkingOnly = playerStats && !playerStats.hasThrusters;
    // Heroic ~41° 3D action-RPG pitch (rich 3D depth for .glb mechs & skyscrapers, zero top-down flatness & zero sky gap!)
    cam.targetHeight = isCombat
      ? (34 * cam.zoomOffset)
      : ((isWalkingOnly ? 46 : (68 + Math.min(10, spd * 0.18))) * cam.zoomOffset);
    cam.targetBackZ = isCombat
      ? (40 * cam.zoomOffset)
      : ((isWalkingOnly ? 52 : (76 + Math.min(12, spd * 0.22))) * cam.zoomOffset);
    const zoomRate = 1 - Math.exp(-7.2 * rawDt);
    cam.height += (cam.targetHeight - cam.height) * zoomRate;
    cam.backZ  += (cam.targetBackZ  - cam.backZ)  * zoomRate;

    let tx = player ? player.x : 0, tz = player ? player.z : 0;
    if (isCombat && player && player.alive) {
      const locked = getLockedEnemy();
      if (locked) { tx = player.x * 0.68 + locked.x * 0.32; tz = player.z * 0.68 + locked.z * 0.32; }
    }
    const followRate = 1 - Math.exp(-6.0 * rawDt);
    cam.x += (tx - cam.x) * followRate; cam.z += (tz - cam.z) * followRate;
    if (cam.shakeMag > 0.02) {
      cam.shakeX = (Math.random() - 0.5) * 2 * cam.shakeMag; cam.shakeZ = (Math.random() - 0.5) * 2 * cam.shakeMag;
      cam.shakeMag *= Math.exp(-15 * rawDt);
    } else { cam.shakeX = 0; cam.shakeZ = 0; cam.shakeMag = 0; }

    const worldEye = [cam.x + cam.shakeX, cam.height, cam.z + cam.backZ + cam.shakeZ];
    const worldLook = [cam.x + cam.shakeX, 0, cam.z + cam.shakeZ];

    const px = player ? player.x : 0, pz = player ? player.z : 0;
    const orbDist = mode === 'title' ? 21.0 : 12.6;
    const orbH = mode === 'title' ? 11.2 : 5.4;
    const orbitEye = [px + Math.sin(cam.orbitAngle) * orbDist, orbH, pz + Math.cos(cam.orbitAngle) * orbDist];
    // Shift camera look slightly right in hangar so mech stands slightly left-of-center leaving right side open for Grid Stash!
    const orbitLook = [px + (mode === 'base_hangar' ? 1.6 : 0), 1.85, pz];

    const b = cam.hangarBlend;
    const eyeX = worldEye[0] + (orbitEye[0] - worldEye[0]) * b;
    const eyeY = worldEye[1] + (orbitEye[1] - worldEye[1]) * b;
    const eyeZ = worldEye[2] + (orbitEye[2] - worldEye[2]) * b;
    const lkX  = worldLook[0] + (orbitLook[0] - worldLook[0]) * b;
    const lkY  = worldLook[1] + (orbitLook[1] - worldLook[1]) * b;
    const lkZ  = worldLook[2] + (orbitLook[2] - worldLook[2]) * b;

    cam.pos = [eyeX, eyeY, eyeZ];
    mat4Perspective(projMat, (40 * Math.PI) / 180, aspect, 0.8, 560.0);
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
      time += dt0; audio.setThruster(0);
      if (player) {
        player.y = 0.88 + Math.sin(time * 2.2) * 0.05;
        player.wingOpen = 0.56 + Math.sin(time * 1.8) * 0.10;
        const activeBuild = previewBuildOverride || customBuild;
        if (activeBuild && activeBuild.ionFx && Math.random() < 0.55) {
          const a = Math.random() * Math.PI * 2, r = 1.0 + Math.random() * 1.3;
          particles.push({
            kind: 'spark', x: player.x + Math.cos(a) * r, y: player.y + 0.2 + Math.random() * 2.0, z: player.z + Math.sin(a) * r,
            vx: -Math.sin(a) * 2.6, vy: 3.0 + Math.random() * 3.5, vz: Math.cos(a) * 2.6,
            r: 0.35, g: 2.4, b: 3.0, size: 0.22 + Math.random() * 0.22, grow: -0.25, life: 0.42 + Math.random() * 0.28, maxLife: 0.70,
          });
        }
      }
      for (const t of world.playerBase.turrets) if (t.alive) t.aimYaw = wrapAngle(t.aimYaw + dt0 * 0.4);
      stepEffects(dt0); stepCamera(dt0);
      return;
    }

    if (hitstop > 0) { hitstop -= dt0; stepCamera(dt0); return; }
    let timeScale = 1.0;
    if (slowMo > 0) { slowMo -= dt0; timeScale = 0.24; slowMoBlend += (1 - slowMoBlend) * Math.min(1, dt0 * 14); }
    else { slowMoBlend *= Math.exp(-8 * dt0); }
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
    const addL = (x, y, z, r, cr, cg, cb, intensity) => { if (lights.length < 24) lights.push({ x, y, z, r, cr, cg, cb, intensity }); };
    if (player && player.alive) {
      if (playerStats.hasThrusters || player.dashT > 0 || mode !== 'world') {
        const bx = player.x - Math.sin(player.aimYaw) * 1.6, bz = player.z - Math.cos(player.aimYaw) * 1.6;
        const warmDash = !playerStats.hasThrusters && player.dashT > 0;
        addL(bx, player.y + 1.0, bz, player.dashT > 0 ? 22 : 16, warmDash ? 1.0 : 0.28, warmDash ? 0.65 : 0.88, warmDash ? 0.22 : 1.0, player.dashT > 0 ? 1.9 : 1.15);
      } else {
        // Dim warm head flashlight cone for White Starter walker!
        addL(player.x + Math.sin(player.aimYaw) * 3.5, 2.2, player.z + Math.cos(player.aimYaw) * 3.5, 16, 0.92, 0.82, 0.55, 0.72);
      }
      if (mode === 'title' || mode === 'base_hangar') {
        addL(player.x + 5.0, player.y + 5.0, player.z + 5.5, 26, 0.75, 0.90, 1.0, 1.6);
        addL(player.x - 5.0, player.y + 2.5, player.z - 4.5, 22, 1.0, 0.55, 0.22, 1.2);
      }
    }
    if (Math.hypot(world.playerBase.x - cam.x, world.playerBase.z - cam.z) < 170) {
      addL(world.playerBase.x, 4.5, world.playerBase.z, 34, 0.22, 0.88, 1.0, 1.35);
    }
    for (const ch of world.activeChunks) {
      if (ch.rivalBase && !ch.rivalBase.raided && Math.hypot(ch.rivalBase.x - cam.x, ch.rivalBase.z - cam.z) < 170) {
        addL(ch.rivalBase.x, 4.5, ch.rivalBase.z, 34, 1.0, 0.28, 0.16, 1.4);
      }
      if (ch.beacon && Math.hypot(ch.beacon.x - cam.x, ch.beacon.z - cam.z) < 160) {
        addL(ch.beacon.x, 7.0, ch.beacon.z, 26, ch.beacon.lit ? 0.22 : 1.0, ch.beacon.lit ? 0.92 : 0.65, ch.beacon.lit ? 1.0 : 0.16, 1.35);
      }
      for (const p of ch.patrols) {
        if (!p.alive || (engagement && engagement.patrol === p)) continue;
        if (Math.hypot(p.x - cam.x, p.z - cam.z) < 145) {
          addL(p.x, 2.4, p.z, 18, p.tier >= 4 ? 1.0 : p.tier === 3 ? 0.28 : 1.0, p.tier >= 4 ? 0.24 : p.tier === 3 ? 0.92 : 0.55, p.tier >= 4 ? 0.30 : p.tier === 3 ? 0.72 : 0.18, 1.15);
        }
      }
    }
    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - cam.x, ld.z - cam.z) < 130) {
        const c = (RARITY_META[ld.rarity] || RARITY_META.common).rgb;
        addL(ld.x, 2.4, ld.z, 14, c[0], c[1], c[2], 1.4);
      }
    }
    for (const s of slashes) {
      const sc = s.col || (s.warm ? [2.2, 0.7, 0.2] : [0.35, 2.0, 1.5]);
      addL(s.x, s.y + 0.5, s.z, 17, sc[0] * 0.45, sc[1] * 0.45, sc[2] * 0.45, (s.life / s.maxLife) * 2.2);
    }
    for (const b of megaBeams) addL((b.x0 + b.x1) * 0.5, 1.5, (b.z0 + b.z1) * 0.5, 18, b.col[0] * 0.5, b.col[1] * 0.5, b.col[2] * 0.5, (b.life / b.maxLife) * 1.8);
    for (let i = 0; i < projectiles.length && lights.length < 23; i++) {
      const p = projectiles[i]; addL(p.x, p.y, p.z, 8.5, p.col[0] * 0.45, p.col[1] * 0.45, p.col[2] * 0.45, 0.9);
    }
    engine.setLights(lights);
  }

  function drawModularGLBMech(m, buildToDraw, isGhost = false, ghostCol = null, ghostAlpha = 1) {
    const glbScale = 0.88 * m.scale;
    const pbrOpts = isGhost ? { tint: ghostCol, alpha: ghostAlpha, flash: 0 } : { tint: [1, 1, 1], alpha: 1.0, flash: m.flashT > 0 ? 1.0 : 0.0 };
    engine.beginPBRMeshes();
    const isWalker = m === player ? !playerStats.hasThrusters : (!buildToDraw.backpack || buildToDraw.backpack === 'none');
    const wBlend = isWalker ? (m.walkBlend ?? (Math.hypot(m.vx || 0, m.vz || 0) > 0.8 ? 1 : 0)) : 0;
    const wSin = isWalker ? Math.sin(m.walkPhase || 0) * wBlend : 0;
    const wBounce = isWalker ? Math.abs(wSin) * 0.28 : 0;

    const baseY = Math.max(0.05, m.y - 0.72) + wBounce;
    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, m.x, baseY, m.z);
    mat4RotateY(mRoot, mRoot, m.moveYaw);
    mat4RotateZ(mRoot, mRoot, m.bank);
    mat4RotateX(mRoot, mRoot, m.pitch);
    mat4Scale(mRoot, mRoot, glbScale, glbScale, glbScale);

    let meleeTorsoYaw = 0, armPitch = 0, armYaw = 0, armRoll = 0;
    const recoil = (m.recoilT || 0) * 1.4;
    if (m.meleeT > 0) {
      const u = clamp(1 - m.meleeT / Math.max(0.01, m.meleeDur), 0, 1), ease = 1 - Math.pow(1 - u, 3);
      const st = m.meleeStyle || 'dagger';
      if (st === 'dagger') {
        armPitch = -0.95 + ease * 0.35; armYaw = -0.65 + ease * 1.45; armRoll = 0.25; meleeTorsoYaw = -0.30 + ease * 0.65;
      } else if (st === 'axe') {
        if (m.meleeStep === 0) { armPitch = -1.65 + ease * 2.25; armYaw = -0.85 + ease * 1.65; armRoll = 0.45 - ease * 0.75; meleeTorsoYaw = -0.55 + ease * 1.15; }
        else { armPitch = -2.15 + ease * 2.95; armYaw = -0.25 + ease * 0.55; armRoll = 0.15; meleeTorsoYaw = -0.35 + ease * 0.70; }
      } else if (st === 'spear') {
        if (m.meleeStep < 2) { armPitch = -1.42 + ease * 0.15; armYaw = -0.15 + ease * 0.22; armRoll = 0.12; meleeTorsoYaw = -0.52 + ease * 0.85; }
        else { armYaw = -1.55 + ease * 3.15; armPitch = -0.85 + ease * 0.45; armRoll = 0.65 - ease * 0.95; meleeTorsoYaw = -0.75 + ease * 1.55; }
      } else {
        // 'blade' (Qinglong Crescent / Abyss Demon Blade) — Step 2 executes full 360° spinning whirlwind!
        if (m.meleeStep === 0) { armYaw = -1.35 + ease * 2.75; armPitch = -0.78 + ease * 0.42; armRoll = 0.65 - ease * 0.35; meleeTorsoYaw = -0.55 + ease * 1.12; }
        else if (m.meleeStep === 1) { armYaw = 1.45 - ease * 2.85; armPitch = 0.25 - ease * 1.15; armRoll = -0.58 + ease * 0.45; meleeTorsoYaw = 0.55 - ease * 1.12; }
        else { armYaw = 0.95; armPitch = -0.65; armRoll = 0.55; meleeTorsoYaw = ease * Math.PI * 2; }
      }
    } else if (recoil > 0.01 || (m === player && input.chargeT > 0.15)) {
      armPitch = -0.82 - recoil * 0.32; armYaw = 0.14; armRoll = 0.12;
    } else if (isWalker && wBlend > 0.05) {
      // Bold counter-arm swing while marching (clearly visible from 56° bird's-eye camera!)
      armPitch = -wSin * 0.78 - 0.14 * wBlend;
      armYaw = -wSin * 0.22;
      armRoll = 0.14 * wBlend;
    }

    // Torso pumps opposite to legs on each heavy footstep!
    const walkTorsoTwist = (isWalker && m.meleeT <= 0) ? -wSin * 0.26 : 0;
    const torsoTwist = wrapAngle(m.aimYaw - m.moveYaw) + meleeTorsoYaw + walkTorsoTwist;
    mat4Translate(mTorso, mRoot, 0, 1.42, -0.03);
    mat4RotateY(mTorso, mTorso, torsoTwist);
    mat4Translate(mTorso, mTorso, 0, -1.42, 0.03);

    const gp = m.guardPose || 0, spd = Math.hypot(m.vx || 0, m.vz || 0);
    const anim = {
      legAngWpn: isWalker ? m.legSweep : (m.legSweep * 0.58 + Math.sin(time * 7.5) * 0.04),
      legAngShd: isWalker ? -m.legSweep : (m.legSweep * 0.42 - Math.sin(time * 7.5) * 0.04),
      legSplay: Math.abs(m.bank) * 0.18,
      headYaw: clamp(-meleeTorsoYaw * 0.45 - walkTorsoTwist * 0.65 - (m.aimLatDot || 0) * 0.18, -0.35, 0.35),
      headPitch: clamp(-m.pitch * 0.35, -0.22, 0.22),
      plumeSway: Math.sin(time * 5.2) * 0.08 + clamp(-(m.aimLatDot || 0) * 0.28, -0.32, 0.32),
      plumePitch: clamp(-spd * 0.012 - (m.dashT > 0 ? 0.28 : 0), -0.48, 0.15),
      wingFlare: 0.10 + m.wingOpen * 0.46 + Math.sin(time * 4.2) * 0.04,
      wingDrift: clamp((m.aimLatDot || 0) * 0.14, -0.18, 0.18),
      armPitch, armYaw, armRoll,
      preferMeleeMesh: m.meleeT > 0 || m.meleeWindowT > 0,
      shYaw: -gp * 1.05 + (isWalker && gp < 0.1 ? wSin * 0.22 : Math.sin(time * 3.0) * 0.03),
      shPitch: -gp * 0.58 + (isWalker && gp < 0.1 ? wSin * 0.78 - 0.14 * wBlend : -m.pitch * 0.18),
      shRoll: gp * 0.42 - (isWalker && gp < 0.1 ? 0.14 * wBlend : 0),
    };

    const drawn = modularLib.drawArticulatedModularMecha((bucket, mat) => engine.drawPBRMesh(bucket, mat, pbrOpts), mPart, mRoot, mTorso, buildToDraw, anim);
    engine.beginMeshes();
    if (!drawn) return false;

    if (!isGhost && gp > 0.08 && m === player) {
      const isJG = m.justGuardT > 0, shScale = (gp * (isJG ? 1.42 : 1.18)) / glbScale;
      mat4Translate(mPart, mTorso, 0.0, 1.75, 1.85); mat4RotateZ(mPart, mPart, time * (isJG ? 4.5 : 1.1)); mat4Scale(mPart, mPart, shScale, shScale, shScale);
      engine.drawMesh(assets.beamShield, mPart, { tint: isJG ? [2.2, 1.9, 0.45] : [0.45, 1.85, 1.25], alpha: (isJG ? 0.88 : 0.54) * gp, outline: 0, doubleSided: true });
    }
    if (!isGhost && m.muzzleT > 0 && m.meleeT <= 0) {
      const ms = (m.muzzleT / 0.085) * (m.muzzleScale || 1.35);
      const mc = m.muzzleCol || [0.45, 1.45, 1.65];
      mat4Translate(mPart, mTorso, -1.55, 1.88, 1.95); mat4RotateZ(mPart, mPart, time * 24); mat4Scale(mPart, mPart, ms, ms, ms);
      engine.drawMesh(assets.muzzleFlash, mPart, { tint: [mc[0] * 0.75, mc[1] * 0.75, mc[2] * 0.75], alpha: 0.92, outline: 0, doubleSided: true });
    }
    // White Starter Backpack ONLY fires sputtering amber spark-jets during [Shift] short dash; Upgraded Thrusters fire continuously!
    const showJets = !isGhost && (m !== player ? (buildToDraw.backpack && buildToDraw.backpack !== 'none' && buildToDraw.backpack !== 'base') : (playerStats.hasThrusters || m.dashT > 0));
    if (showJets) {
      const isStarterBurst = m === player && !playerStats.hasThrusters;
      const jetLen = (isStarterBurst ? 1.55 : (m.dashT > 0 ? 2.9 : 0.85 + Math.min(1.25, spd / 28))) * (0.86 + Math.random() * 0.28);
      const jetW = isStarterBurst ? 0.78 : (m.dashT > 0 ? 1.32 : 0.86);
      const coneMesh = m.team === 'enemy' ? assets.thrusterRed : ((m.dashT > 0 || isStarterBurst) ? assets.thrusterAmber : assets.thrusterCyan);
      for (const sx of [-0.28, 0.28]) {
        mat4Translate(mPart, mTorso, sx, 1.66, -0.98); mat4RotateX(mPart, mPart, -0.26); mat4Scale(mPart, mPart, jetW, jetW, jetLen);
        engine.drawMesh(coneMesh, mPart, { flash: 0, alpha: isStarterBurst ? 0.82 : 0.92, outline: 0 });
      }
    }
    return true;
  }

  function drawBaseStructure(base) {
    if (Math.hypot(base.x - cam.x, base.z - cam.z) > 240) return;
    const isP = base.faction === 'player';
    mat4Identity(mWorld); mat4Translate(mWorld, mWorld, base.x, 0, base.z);
    engine.drawMesh(isP ? worldMeshes.playerHelipad : worldMeshes.rivalHelipad, mWorld, { outline: 0 });
    if (!isP && !base.raided) {
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, base.x, 0.52, base.z - 3.6);
      engine.drawMesh(worldMeshes.vaultChest, mWorld, { outline: 0.025 });
    }
    const baseMesh = isP ? worldMeshes.playerTurretBase : worldMeshes.rivalTurretBase;
    const headMesh = isP ? worldMeshes.playerTurretHead : worldMeshes.rivalTurretHead;
    for (const t of base.turrets) {
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, t.x, 0, t.z);
      engine.drawMesh(baseMesh, mWorld, { flash: t.flashT > 0 ? 1 : 0, outline: 0 });
      if (t.alive) {
        mat4Translate(mPart, mWorld, 0, 1.95, 0); mat4RotateY(mPart, mPart, t.aimYaw);
        engine.drawMesh(headMesh, mPart, { flash: t.flashT > 0 ? 1 : 0, outline: 0.022 });
      }
    }
    if (base.shieldHp > 0 && !base.raided) {
      const pulse = 0.99 + Math.sin(time * 2.8) * 0.01;
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, base.x, 0, base.z);
      mat4Scale(mWorld, mWorld, base.safeRadius * pulse, base.safeRadius * 0.72 * pulse, base.safeRadius * pulse);
      engine.drawMesh(worldMeshes.shieldDome, mWorld, {
        tint: isP ? [0.18, 0.85, 1.15] : [1.25, 0.25, 0.16],
        alpha: isP ? (mode === 'base_hangar' ? 0.06 : 0.15) : 0.22, outline: 0, doubleSided: true,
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
      const p0 = points[i - 1], p1 = points[i], dx = p1.x - p0.x, dz = p1.z - p0.z, l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l, t0 = (i - 1) / (points.length - 1), t1 = i / (points.length - 1);
      const w0 = (p0.w ?? baseWidth) * t0, w1 = (p1.w ?? baseWidth) * t1;
      engine.fxQuad([p0.x - nx * w0, p0.y, p0.z - nz * w0], [p1.x - nx * w1, p1.y, p1.z - nz * w1], [p1.x + nx * w1, p1.y, p1.z + nz * w1], [p0.x + nx * w0, p0.y, p0.z + nz * w0], r, g, b, baseAlpha * t1);
    }
  }
  function pushBeamQuad(x0, y0, z0, x1, y1, z1, width, r, g, b, a) {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * width * 0.5, nz = (dx / l) * width * 0.5;
    engine.fxQuad([x0 - nx, y0, z0 - nz], [x1 - nx, y1, z1 - nz], [x1 + nx, y1, z1 + nz], [x0 + nx, y0, z0 + nz], r, g, b, a);
  }
  function pushVerticalPillar(x, z, h, w, r, g, b, a) {
    engine.fxQuad([x - w, 0.2, z], [x + w, 0.2, z], [x + w, h, z], [x - w, h, z], r, g, b, a);
    engine.fxQuad([x, 0.2, z - w], [x, 0.2, z + w], [x, h, z + w], [x, h, z - w], r, g, b, a);
  }
  function pushCrispRing(cx, y, cz, rad, width, r, g, b, a, segs = 64, dashed = false) {
    const hw = width * 0.5;
    for (let i = 0; i < segs; i++) {
      if (dashed && (i & 1) === 1) continue;
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      engine.fxQuad([cx + c0 * (rad - hw), y, cz + s0 * (rad - hw)], [cx + c1 * (rad - hw), y, cz + s1 * (rad - hw)], [cx + c1 * (rad + hw), y, cz + s1 * (rad + hw)], [cx + c0 * (rad + hw), y, cz + s0 * (rad + hw)], r, g, b, a);
    }
  }

  function render() {
    collectLights();
    engine.beginScene(vpMat, cam.pos);
    engine.drawTerrain(time);

    engine.beginMeshes();
    drawBaseStructure(world.playerBase);

    // Streamed Apocalyptic Landmarks, Rival Bases, Signal Beacons & Patrols across active 3x3 Chunks!
    for (const ch of world.activeChunks) {
      if (ch.rivalBase) drawBaseStructure(ch.rivalBase);
      if (ch.beacon && Math.hypot(ch.beacon.x - cam.x, ch.beacon.z - cam.z) < 280) {
        mat4Identity(mWorld); mat4Translate(mWorld, mWorld, ch.beacon.x, 0, ch.beacon.z);
        engine.drawMesh(worldMeshes.signalBeacon, mWorld, { tint: ch.beacon.lit ? [0.25, 0.95, 1.0] : [1.0, 0.65, 0.22], outline: 0.025 });
      }
      for (const prop of ch.props) {
        if (Math.hypot(prop.x - cam.x, prop.z - cam.z) > 280) continue;
        const mesh = worldMeshes[prop.kind] || worldMeshes.rockM;
        mat4Identity(mWorld); mat4Translate(mWorld, mWorld, prop.x, 0, prop.z); mat4RotateY(mWorld, mWorld, prop.yaw);
        engine.drawMesh(mesh, mWorld, { outline: 0 });
      }
      for (const p of ch.patrols) {
        if (!p.alive || (engagement && engagement.patrol === p)) continue;
        if (Math.hypot(p.x - cam.x, p.z - cam.z) > 205) continue;
        const lead = p.squad[0];
        const dummy = {
          kind: lead.kind, x: p.x, y: 0.9, z: p.z, moveYaw: p.roamAngle + Math.PI * 0.5, aimYaw: p.roamAngle + Math.PI * 0.5,
          bank: 0, pitch: 0.1, legSweep: 0.3, wingOpen: 0.45, scale: lead.scale || 1.0, flashT: 0, team: 'enemy',
        };
        if (lead.glbBuild && modularReady) drawModularGLBMech(dummy, lead.glbBuild, false);
      }
    }

    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - cam.x, ld.z - cam.z) > 180) continue;
      const c = (RARITY_META[ld.rarity] || RARITY_META.common).rgb;
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, ld.x, 1.2 + Math.sin(time * 3.5 + ld.bobPhase) * 0.25, ld.z);
      mat4RotateY(mWorld, mWorld, time * 1.8 + ld.bobPhase);
      engine.drawMesh(worldMeshes.lootPod, mWorld, { tint: c, outline: 0.025 });
    }
    for (const wb of world.wreckageBeacons) {
      if (Math.hypot(wb.x - cam.x, wb.z - cam.z) > 200) continue;
      mat4Identity(mWorld); mat4Translate(mWorld, mWorld, wb.x, 0, wb.z);
      engine.drawMesh(worldMeshes.wreckageBeacon, mWorld, { outline: 0.028 });
    }

    if (player && player.alive && modularReady) {
      const activeBuild = (mode === 'base_hangar' && previewBuildOverride) ? previewBuildOverride : customBuild;
      drawModularGLBMech(player, activeBuild, false);
    }
    if (allyGarrison && allyGarrison.alive && modularReady && Math.hypot(allyGarrison.x - cam.x, allyGarrison.z - cam.z) < 180) {
      drawModularGLBMech(allyGarrison, allyGarrison.glbBuild, false);
    }
    for (const e of activeEnemies) {
      if (!e.alive || e.kind === 'turret') continue;
      if (e.glbBuild && modularReady) drawModularGLBMech(e, e.glbBuild, false);
    }
    for (const f of funnels) {
      mat4Identity(mPart); mat4Translate(mPart, mPart, f.x, f.y, f.z); mat4RotateY(mPart, mPart, f.yaw);
      engine.drawMesh(assets.funnel, mPart, { outline: 0.025 });
    }
    for (const g of ghosts) {
      if (g.glbBuild && modularReady) drawModularGLBMech(g, g.glbBuild, true, g.col, (g.life / g.maxLife) * 0.44);
    }

    // Shadows & Dust
    engine.fxReset();
    if (player && player.alive) pushGroundQuad(player.x, 0.08, player.z, 1.7, 0.01, 0.02, 0.03, 0.65);
    for (const e of activeEnemies) if (e.alive && e.kind !== 'turret') pushGroundQuad(e.x, 0.08, e.z, 1.7 * e.scale, 0.01, 0.02, 0.03, 0.65);
    engine.fxFlush(vpMat, 1, false);

    engine.fxReset();
    for (const p of particles) {
      if (p.kind !== 'dust') continue;
      pushBillboard(p.x, p.y, p.z, p.size, p.r * 0.45, p.g * 0.45, p.b * 0.50, (p.life / p.maxLife) * 0.54);
    }
    engine.fxFlush(vpMat, 1, false);

    // Beams, Slashes, Loot Pillars, Extraction Sky-Beam & Crisp Perimeter Rings
    engine.fxReset();
    if (player && player.alive && mode === 'world' && playerStats.hasThrusters) pushRibbon(player.thrusterTrail, 0.35, 1.65, 2.3, 0.62, 0.42);
    for (const ms of missiles) pushRibbon(ms.trail, ms.cyan ? 0.45 : 1.05, ms.cyan ? 2.0 : 1.08, ms.cyan ? 2.5 : 1.15, 0.78, 0.44);
    for (const f of funnels) pushRibbon(f.trail, 0.35, 1.9, 2.4, 0.75, 0.25);

    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - cam.x, ld.z - cam.z) > 190) continue;
      const c = (RARITY_META[ld.rarity] || RARITY_META.common).rgb;
      pushVerticalPillar(ld.x, ld.z, ld.rarity === 'legendary' ? 18 : 11, 0.62, c[0] * 1.9, c[1] * 1.9, c[2] * 1.9, 0.68);
    }
    for (const wb of world.wreckageBeacons) {
      if (Math.hypot(wb.x - cam.x, wb.z - cam.z) > 220) continue;
      const pulse = 0.65 + 0.35 * Math.sin(time * 7.5);
      pushVerticalPillar(wb.x, wb.z, 26, 1.1, 2.6 * pulse, 0.42 * pulse, 0.22 * pulse, 0.82);
    }
    if (extractionState) {
      const bc = extractionState.beacon;
      pushVerticalPillar(bc.x, bc.z, 48, 2.2, 0.32, 2.5, 2.8, 0.85);
      pushCrispRing(bc.x, 0.22, bc.z, 15.0, 0.65, 0.25, 2.5, 2.8, 0.82, 48, false);
    }
    for (const p of projectiles) {
      const sp = Math.hypot(p.vx, p.vz) || 1, bx = p.x - (p.vx / sp) * p.len, bz = p.z - (p.vz / sp) * p.len;
      pushBeamQuad(bx, p.y, bz, p.x, p.y, p.z, p.width * 2.2, p.col[0], p.col[1], p.col[2], 0.9);
      pushBeamQuad(bx, p.y + 0.05, bz, p.x, p.y + 0.05, p.z, p.width * 0.75, 2.8, 2.6, 2.8, 1.0);
    }
    for (const b of megaBeams) {
      const k = b.life / b.maxLife;
      pushBeamQuad(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.width * (0.6 + 0.7 * k), b.col[0], b.col[1], b.col[2], k);
      pushBeamQuad(b.x0, b.y0 + 0.06, b.z0, b.x1, b.y1 + 0.06, b.z1, b.width * 0.38 * k, 3.0, 2.9, 3.0, k);
    }
    for (const e of activeEnemies) {
      if (e.alive && e.telegraphT > 0) {
        const x0 = e.x + Math.sin(e.telegraphYaw) * 1.8, z0 = e.z + Math.cos(e.telegraphYaw) * 1.8;
        pushBeamQuad(x0, e.y + 1.1, z0, x0 + Math.sin(e.telegraphYaw) * 56, e.y + 1.1, z0 + Math.cos(e.telegraphYaw) * 56, 0.34, 2.5, 0.18, 0.14, 0.65 * (0.55 + 0.45 * Math.sin(time * 38)));
      }
    }
    for (const s of slashes) {
      const u = 1 - s.life / s.maxLife, alpha = (1 - u * u) * 0.95, segs = s.span > 5 ? 32 : 20;
      const a0 = s.yaw - s.span * 0.5 * s.sweepDir, a1 = s.yaw + s.span * 0.5 * s.sweepDir, rad = s.radius * (0.85 + 0.22 * u);
      const outW = s.width ?? (s.heavy ? 1.85 : 1.25);
      const corW = s.coreW ?? (s.heavy ? 0.65 : 0.45);
      const sc = s.col || (s.warm ? [2.5, 0.72, 0.18] : [0.35, 2.35, 1.55]);
      const ptsO = [], ptsC = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, a = a0 + (a1 - a0) * t;
        const taper = s.span > 5 ? (0.45 + 0.55 * Math.sin(t * Math.PI)) : Math.sin(t * Math.PI);
        ptsO.push({ x: s.x + Math.sin(a) * rad, y: s.y, z: s.z + Math.cos(a) * rad, w: outW * taper });
        ptsC.push({ x: s.x + Math.sin(a) * rad, y: s.y + 0.08, z: s.z + Math.cos(a) * rad, w: corW * taper });
      }
      pushRibbon(ptsO, sc[0], sc[1], sc[2], alpha, outW);
      pushRibbon(ptsC, 3.0, 2.85, 3.0, alpha, corW);
    }

    pushCrispRing(world.playerBase.x, 0.16, world.playerBase.z, world.playerBase.safeRadius, 0.55, 0.22, 1.85, 2.4, 0.55, 64, false);
    if (engagement) {
      const fleeing = engagement.fleeTimer > 0.05, pulse = 0.78 + 0.22 * Math.sin(time * (fleeing ? 16 : 4.5));
      const rC = fleeing ? 2.4 * pulse : 2.1 * pulse, gC = fleeing ? 1.75 * pulse : 0.68 * pulse, bC = fleeing ? 0.22 : 0.16;
      pushCrispRing(engagement.cx, 0.20, engagement.cz, engagement.radius, 0.65, rC, gC, bC, 0.78, 72, false);
      pushCrispRing(engagement.cx, 0.22, engagement.cz, engagement.radius - 1.4, 0.28, rC, gC, bC, 0.42, 48, true);
    }
    engine.fxFlush(vpMat, 0, true);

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
    const bx = player ? player.x : 0, bz = player ? player.z : 0;
    for (const em of nightEmbers) {
      const fl = 0.6 + 0.4 * Math.sin(time * 6 + em.phase);
      pushBillboard(bx + em.ox, em.y, bz + em.oz, em.size, 2.2 * fl, 0.85 * fl, 0.25 * fl, 0.60);
    }
    engine.fxFlush(vpMat, 1, true);

    engine.fxReset();
    for (const r of rings) {
      const u = 1 - r.life / r.maxLife, rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
      pushGroundQuad(r.x, r.y, r.z, rad, r.col[0], r.col[1], r.col[2], (1 - u) * 0.85);
    }
    if (!engagement && mode === 'world') {
      for (const ch of world.activeChunks) {
        for (const p of ch.patrols) {
          if (!p.alive || Math.hypot(p.x - cam.x, p.z - cam.z) > 195) continue;
          const c = p.tier >= 4 ? [2.6, 0.25, 0.45] : p.tier === 3 ? [0.28, 2.4, 1.55] : p.tier === 2 ? [0.35, 1.7, 2.4] : [2.2, 1.1, 0.28];
          pushGroundQuad(p.x, 0.15, p.z, 7.2, c[0], c[1], c[2], 0.48);
        }
      }
    }
    engine.fxFlush(vpMat, 2, true);

    engine.endSceneAndPost({ pixelate: pixelateMode, chroma, flash: screenFlash, slowMo: slowMoBlend, time });
  }

  // ─── 3D-TO-2D SOCKET ANCHORS FOR ARMORED CORE SPATIAL HANGAR UI ────────────
  function getHangarAnchors(w, h) {
    if (!player) return {};
    const px = player.x, py = Math.max(0.05, player.y - 0.72), pz = player.z;
    const sc = 0.88 * player.scale;
    const pts = {
      head:     [px, py + 2.35 * sc, pz],
      body:     [px, py + 1.52 * sc, pz],
      arms:     [px - 0.92 * sc, py + 1.72 * sc, pz],
      backpack: [px, py + 1.88 * sc, pz - 0.72 * sc],
      ranged:   [px - 1.38 * sc, py + 1.28 * sc, pz + 0.58 * sc],
      melee:    [px - 1.22 * sc, py + 0.85 * sc, pz - 0.15 * sc],
      shield:   [px + 1.12 * sc, py + 1.25 * sc, pz + 0.25 * sc],
    };
    const out = {};
    for (const [k, v] of Object.entries(pts)) {
      const p = projectPoint(vpMat, v[0], v[1], v[2], w, h);
      if (p) out[k] = { x: p.x, y: p.y };
    }
    return out;
  }

  // ─── MODE, BASE HANGAR, WORLD MAP & AIRDROP ACTIONS ────────────────────────
  function launchFromTitle() {
    mode = 'world'; audio.boostDash();
    showBanner(playerStats.nonStarterCount === 0
      ? '白装新手起步 // [J]小手枪消耗 · [K]近战破盾回能 · [Shift]短距推进!'
      : 'INFINITE WASTELAND // 按 [M] 展开末日大陆战争迷雾大地图!', '#64efff', 3.2);
    notifyUI();
  }
  function openBaseHangar(tab = 'workshop') {
    if (engagement) return;
    hangarTab = tab; mode = 'base_hangar'; previewBuildOverride = null;
    player.x = world.playerBase.x; player.z = world.playerBase.z;
    player.vx = 0; player.vy = 0; player.vz = 0; player.moveYaw = 0.18; player.aimYaw = 0.18;
    player.bank = 0; player.pitch = 0; player.legSweep = 0;
    audio.lockBeep(); notifyUI();
  }
  function closeBaseHangar() {
    if (mode !== 'base_hangar') return;
    previewBuildOverride = null; mode = 'world'; player.z = world.playerBase.z + 2;
    audio.boostDash(); notifyUI();
  }
  function toggleWorldMap() {
    if (mode === 'world_map') { mode = prevModeBeforeMap; audio.lockBeep(); notifyUI(); return; }
    if (mode === 'world' || mode === 'base_hangar') {
      prevModeBeforeMap = mode; mode = 'world_map'; audio.lockBeep(); notifyUI();
    }
  }
  function setWaypoint(x, z, label = '自定义航点') {
    waypoint = { x, z, label }; audio.lockBeep(); notifyUI();
  }
  function airdropToBeacon(beaconId) {
    const bc = world.litBeacons.get(beaconId);
    if (!bc) return false;
    if (!inPlayerBaseSafe && prevModeBeforeMap !== 'base_hangar') {
      showLockHint('仅可在自家基地安全区内发起信标空投!');
      return false;
    }
    player.x = bc.x + 6; player.z = bc.z + 6; player.y = 14.0; player.vx = 0; player.vz = 0;
    world.updateActiveChunks(player.x, player.z);
    engine.updateDecalCenter(player.x, player.z);
    cam.x = player.x; cam.z = player.z;
    mode = 'world';
    audio.spaBurst(); addRing(player.x, 0.5, player.z, 1, 14, [0.35, 2.3, 2.8], 0.45);
    showBanner(`AIRDROP // 已空投至 ${bc.name}`, '#64efff', 2.4);
    notifyUI();
    return true;
  }

  function setHangarTab(tab) { hangarTab = tab; previewBuildOverride = null; notifyUI(); }
  function setWorkshopPreview(stashUid) {
    if (!stashUid) { previewBuildOverride = null; return; }
    const item = profile.stashParts.find((it) => it.uid === stashUid);
    if (!item) { previewBuildOverride = null; return; }
    previewBuildOverride = equippedToModularBuild({ ...profile.equippedSlots, [item.slot]: item }, profile.paint, profile.manualIon);
    modularLib.ensureBuildLoaded(previewBuildOverride).catch(() => {});
  }
  function equipFromStash(stashUid) {
    const idx = profile.stashParts.findIndex((it) => it.uid === stashUid);
    if (idx < 0) return false;
    const newItem = profile.stashParts[idx], oldItem = profile.equippedSlots[newItem.slot];
    profile.stashParts.splice(idx, 1);
    if (oldItem && !isStarterFreePart(oldItem.slot, oldItem.partId)) profile.stashParts.push(oldItem);
    profile.equippedSlots[newItem.slot] = newItem;
    previewBuildOverride = null; savePlayerProfile(profile); syncPlayerFromProfile(true);
    audio.funnelDeploy(); addRing(player.x, 0.8, player.z, 0.5, 6.5, [0.45, 2.3, 2.6], 0.36);
    notifyUI(); return true;
  }
  function unequipToStash(slotKey) {
    const cur = profile.equippedSlots[slotKey];
    if (!cur || isStarterFreePart(slotKey, cur.partId)) return false;
    profile.stashParts.push(cur);
    profile.equippedSlots[slotKey] = createPartItem(slotKey, getStarterPartId(slotKey), 0, 'common', []);
    savePlayerProfile(profile); syncPlayerFromProfile(true); audio.lockBeep(); notifyUI(); return true;
  }
  function salvageStashItem(stashUid) {
    const idx = profile.stashParts.findIndex((it) => it.uid === stashUid);
    if (idx < 0) return false;
    const item = profile.stashParts[idx], rm = RARITY_META[item.rarity] || RARITY_META.common;
    profile.stashParts.splice(idx, 1); profile.cores += rm.salvageCores + (item.tier || 0) * 3;
    savePlayerProfile(profile); audio.shieldUp(); notifyUI(); return true;
  }
  function evolveEquippedSlot(slotKey) {
    const item = profile.equippedSlots[slotKey];
    if (!item || item.tier >= 2 || isStarterFreePart(slotKey, item.partId)) return false;
    const cost = EVO_TIERS[item.tier].costNext;
    if (profile.cores < cost) return false;
    profile.cores -= cost; item.tier++;
    savePlayerProfile(profile); syncPlayerFromProfile(true);
    audio.justGuard(); addRing(player.x, 0.8, player.z, 0.6, 8.8, [2.6, 2.2, 0.45], 0.45);
    notifyUI(); return true;
  }
  function setPaintScheme(paintId) {
    if (!PAINT_SCHEMES[paintId]) return;
    profile.paint = paintId; savePlayerProfile(profile); syncPlayerFromProfile(false); audio.lockBeep(); notifyUI();
  }
  function toggleManualIon() {
    profile.manualIon = !profile.manualIon; savePlayerProfile(profile); syncPlayerFromProfile(false); audio.newtypeEvade(); notifyUI();
  }
  function upgradeBaseDefense(kind) {
    const pb = world.playerBase;
    if (kind === 'turret' && pb.turretLevel < 5) {
      const next = TURRET_UPGRADES[pb.turretLevel + 1]; if (profile.cores < next.cost) return false;
      profile.cores -= next.cost; pb.turretLevel++; profile.baseDefense.turretLevel = pb.turretLevel; pb.turrets = createBaseTurrets(pb);
    } else if (kind === 'shield' && pb.shieldLevel < 5) {
      const next = SHIELD_UPGRADES[pb.shieldLevel + 1]; if (profile.cores < next.cost) return false;
      profile.cores -= next.cost; pb.shieldLevel++; profile.baseDefense.shieldLevel = pb.shieldLevel; pb.shieldMaxHp = next.maxHp; pb.shieldHp = next.maxHp;
    } else if (kind === 'garrison' && pb.garrisonLevel < 5) {
      const next = GARRISON_UPGRADES[pb.garrisonLevel + 1]; if (profile.cores < next.cost) return false;
      profile.cores -= next.cost; pb.garrisonLevel++; profile.baseDefense.garrisonLevel = pb.garrisonLevel; syncPlayerBaseGarrison();
    } else return false;
    savePlayerProfile(profile); audio.justGuard(); notifyUI(); return true;
  }
  function resetSaveFresh() {
    profile = createDefaultProfile(); savePlayerProfile(profile);
    world = createChunkWorld(profile); engagement = null; extractionState = null; activeEnemies = []; waypoint = null;
    syncPlayerFromProfile(true); player.x = 0; player.z = 2; cam.x = 0; cam.z = 0;
    mode = 'world'; showBanner('全新 7 槽白装开荒 // 手枪+短刃+老旧推进包就绪!', '#64efff', 2.6); notifyUI();
  }

  // Dev Showcase Shortcut [F9]: Gives a full 7-Slot 7-Mecha Arsenal (all 4 Melee styles + 5 Rarity Tiers!) + 60 Cores!
  function devGrantShowcaseKit() {
    profile.cores += 60;
    const equipSet = {
      head:     createPartItem('head', 'abyss', 1),
      body:     createPartItem('body', 'baihu', 1),
      arms:     createPartItem('arms', 'qinglong', 1),
      backpack: createPartItem('backpack', 'goldwing', 2),
      ranged:   createPartItem('ranged', 'baihu', 1),
      melee:    createPartItem('melee', 'qinglong', 1),
      shield:   createPartItem('shield', 'goldwing', 1),
    };
    for (const s of MODULAR_SLOTS) {
      const old = profile.equippedSlots[s.key];
      if (old && !isStarterFreePart(s.key, old.partId)) profile.stashParts.push(old);
      profile.equippedSlots[s.key] = equipSet[s.key];
    }
    profile.stashParts.push(
      createPartItem('melee', 'iron', 0),
      createPartItem('melee', 'crimson', 1),
      createPartItem('melee', 'baihu', 1),
      createPartItem('melee', 'abyss', 2),
      createPartItem('ranged', 'iron', 0),
      createPartItem('ranged', 'goldwing', 2),
      createPartItem('ranged', 'abyss', 2),
      createPartItem('backpack', 'qinglong', 1),
      createPartItem('backpack', 'baihu', 1),
      createPartItem('backpack', 'abyss', 1),
      createPartItem('shield', 'iron', 0),
    );
    profile.paint = 'original'; profile.manualIon = true;
    savePlayerProfile(profile); syncPlayerFromProfile(true);
    audio.spaBurst(); screenFlash = Math.max(screenFlash, 0.35);
    addRing(player.x, 1.0, player.z, 1.0, 14.0, [2.6, 2.1, 0.45], 0.48);
    showBanner('DEV ARSENAL // 7槽全流派神装 (斧/刀/枪/雷炮) +60◆ 已入库!', '#ffe45e', 2.4);
    notifyUI();
  }

  function getUIState() {
    return {
      mode, hangarTab, profile, stats: playerStats,
      playerBase: world.playerBase,
      rivalBases: [...world.knownRivalBases.values()],
      litBeacons: [...world.litBeacons.values()],
      visitedChunks: [...world.visitedChunks],
      wreckages: world.wreckageBeacons,
      playerPos: player ? { x: player.x, z: player.z, yaw: player.moveYaw } : { x: 0, z: 0, yaw: Math.PI },
      inPlayerBaseSafe,
      waypoint,
      lastKiaReport,
      customBuild,
      sampleBiomeField,
      chunkSize: CHUNK_SIZE,
    };
  }

  function getHudData(w, h) {
    if (mode === 'base_hangar') return { mode, anchors: getHangarAnchors(w, h) };
    if (mode !== 'world') return { mode };
    const locked = getLockedEnemy();
    const playerScreen = player.alive ? projectPoint(vpMat, player.x, player.y + 1.1, player.z, w, h) : null;
    let lockScreen = null;
    const otherEnemyMarkers = [];
    for (const e of activeEnemies) {
      if (!e.alive) continue;
      const p = projectPoint(vpMat, e.x, e.y + 1.2, e.z, w, h);
      if (!p) continue;
      const isBoss = e.kind === 'boss';
      if (locked && e.id === locked.id) {
        lockScreen = { x: p.x, y: p.y, dist: Math.round(Math.hypot(e.x - player.x, e.z - player.z)), isBoss, broken: e.brokenT > 0, hpRatio: e.hp / e.maxHp, name: e.name || 'ENEMY', snap: lockSnapT / 0.30 };
      } else {
        otherEnemyMarkers.push({ x: p.x, y: p.y, hpRatio: e.hp / e.maxHp, isBoss });
      }
    }

    const worldLabels = [];
    for (const ld of world.lootDrops) {
      if (Math.hypot(ld.x - player.x, ld.z - player.z) > 85) continue;
      const sp = projectPoint(vpMat, ld.x, 3.0, ld.z, w, h);
      if (sp) {
        const rm = RARITY_META[ld.rarity] || RARITY_META.common;
        worldLabels.push({ x: sp.x, y: sp.y, text: ld.partItem ? ld.partItem.name : `+${ld.cores}◆`, color: ld.partItem ? rm.color : '#ffe45e' });
      }
    }
    for (const wb of world.wreckageBeacons) {
      if (Math.hypot(wb.x - player.x, wb.z - player.z) > 160) continue;
      const sp = projectPoint(vpMat, wb.x, 4.6, wb.z, w, h);
      if (sp) worldLabels.push({ x: sp.x, y: sp.y, text: `残骸信标 (${wb.parts.length}件 · ${Math.ceil(wb.life)}s)`, color: '#ff6448' });
    }
    for (const ch of world.activeChunks) {
      if (ch.beacon && Math.hypot(ch.beacon.x - player.x, ch.beacon.z - player.z) < 120) {
        const sp = projectPoint(vpMat, ch.beacon.x, 10.5, ch.beacon.z, w, h);
        if (sp) worldLabels.push({ x: sp.x, y: sp.y, text: ch.beacon.lit ? `[信标] ${ch.beacon.name}` : `[未点亮] ${ch.beacon.name}`, color: ch.beacon.lit ? '#64efff' : '#ffbe42' });
      }
    }

    let bossBar = null;
    if (engagement) {
      if (engagement.kind === 'rival_base') {
        const b = engagement.base, guard = activeEnemies.find((e) => e.alive && e.kind === 'boss');
        bossBar = {
          kind: 'rival_base', name: b.name, shieldHp: b.shieldHp, shieldMaxHp: b.shieldMaxHp,
          guardHp: guard ? guard.hp : 0, guardMaxHp: guard ? guard.maxHp : 1, guardAlive: !!guard,
          turretsAlive: b.turrets.filter((t) => t.alive).length, turretsTotal: b.turrets.length,
        };
      } else {
        const boss = activeEnemies.find((e) => e.alive && e.kind === 'boss');
        if (boss) bossBar = { kind: 'boss', name: boss.name, hp: boss.hp, maxHp: boss.maxHp, stagger: boss.stagger, maxStagger: boss.maxStagger, brokenT: boss.brokenT, brokenMax: 4.8 };
      }
    }

    const screenPopups = [];
    for (const p of popups) {
      const sp = projectPoint(vpMat, p.x, p.y, p.z, w, h);
      if (sp) screenPopups.push({ x: sp.x, y: sp.y, text: p.text, color: p.color, big: p.big, alpha: clamp(p.life / (p.maxLife * 0.45), 0, 1) });
    }

    const curBiome = sampleBiomeField(player.x, player.z);
    const pb = world.playerBase;
    const distHome = Math.round(Math.hypot(pb.x - player.x, pb.z - player.z));
    const angleHome = Math.atan2(pb.x - player.x, pb.z - player.z);

    // Local Radar Snapshot (covers 520m radius around player in infinite world!)
    const localPatrols = [], localRivals = [], localBeacons = [];
    for (const ch of world.activeChunks) {
      if (ch.rivalBase) localRivals.push({ x: ch.rivalBase.x, z: ch.rivalBase.z, discovered: ch.rivalBase.discovered, raided: ch.rivalBase.raided });
      if (ch.beacon) localBeacons.push({ x: ch.beacon.x, z: ch.beacon.z, lit: ch.beacon.lit });
      for (const p of ch.patrols) if (p.alive) localPatrols.push({ x: p.x, z: p.z, tier: p.tier });
    }

    return {
      mode, time, inCombat: !!engagement,
      engagement: engagement ? { title: engagement.title, fleeRatio: clamp(engagement.fleeTimer / 1.2, 0, 1) } : null,
      extraction: extractionState ? { ratio: clamp(extractionState.timer / extractionState.duration, 0, 1), name: extractionState.beacon.name } : null,
      inPlayerBaseSafe,
      nearBeacon: nearBeacon ? { name: nearBeacon.name, lit: nearBeacon.lit } : null,
      biome: curBiome.meta,
      distHome, angleHome, waypoint,
      bannerT, bannerText, bannerColor, combo, comboT,
      chargeRatio: (playerStats.canRanged && playerStats.chargeMode !== 'none' && input.chargeT > 0.22) ? clamp((input.chargeT - 0.22) / 0.23, 0, 1) : 0,
      playerScreen, lockScreen, otherEnemyMarkers, worldLabels, bossBar, popups: screenPopups,
      cargoBay: profile.cargoBay, cargoCores: profile.cargoCores, bankedCores: profile.cores,
      equippedSlots: profile.equippedSlots,
      radar: {
        range: 480,
        px: player.x, pz: player.z, pYaw: player.moveYaw,
        playerBase: { x: pb.x, z: pb.z },
        rivalBases: localRivals,
        beacons: localBeacons,
        patrols: localPatrols,
        lootDrops: world.lootDrops.map((l) => ({ x: l.x, z: l.z, rarity: l.rarity })),
        wreckages: world.wreckageBeacons.map((wb) => ({ x: wb.x, z: wb.z })),
      },
      player: {
        hp: player.hp, maxHp: player.maxHp, boost: player.boost, maxBoost: player.maxBoost,
        ammo: player.ammo, maxAmmo: player.maxAmmo, reloadT: player.reloadT,
        funnelCd: player.funnelCd, funnelMaxCd: Math.max(0.5, playerStats.uCd), spa: player.spa,
        guarding: player.guarding, justGuardActive: player.justGuardT > 0, guardBreakT: player.guardBreakT,
        camAlt: Math.round(cam.height), stats: playerStats,
      },
    };
  }

  return {
    input, step, render, getHudData, getUIState, getHangarAnchors,
    setOnStateChange(fn) { onStateChange = fn; fn(getUIState()); },
    get mode() { return mode; },
    launchFromTitle, openBaseHangar, closeBaseHangar, toggleWorldMap, setWaypoint, airdropToBeacon,
    setHangarTab, setWorkshopPreview, equipFromStash, unequipToStash, salvageStashItem,
    evolveEquippedSlot, setPaintScheme, toggleManualIon, upgradeBaseDefense,
    respawnAtBase, resetSaveFresh, devGrantShowcaseKit,
    cycleTarget, toggleLockOn,
    togglePixelMode() { pixelateMode = !pixelateMode; return pixelateMode; },
    adjustZoom(delta) { cam.zoomOffset = clamp(cam.zoomOffset + delta, 0.78, 1.35); return cam.zoomOffset; },
  };
}
