// Lone-Wolf 3D SD Gundam Night Raid — Modular 5-Slot Equipment, Targeted Part-Break & Roguelite Campaign Engine
//
// Core Loop:
// 1. Start as barebone SCRAP-00 prototype (slow walk, basic shot, 1-hit bash, NO dash/hover/guard/funnels).
// 2. Lock-on (`O`/`Tab`) & mark an enemy part to break (`V` or `1`-`5`) -> visually blasts that 3D part off & guarantees its drop!
// 3. Clear each sector -> enter Live 3D Scrap Hangar: equip 1 looted part (real-time 3D mesh + skill unlock!) or salvage into Energy Cores.
// 4. Spend Energy Cores to Evolve equipped parts (Mk-I -> Mk-II -> OVERDRIVE) or Expand Reactor Output Cap (over-cap triggers OVERLOAD!).
// 5. Branch across 6 Night Raid sectors (distinct rock layouts) culminating in Colossal MA-09 ECLIPSE + Endless Abyss + Meta Codex!

import {
  mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ, mat4Invert,
  projectPoint, clamp, wrapAngle,
} from './math.js';
import { createSDAssets } from './sd-models.js';
import { loadGLB } from './glb-loader.js';
import {
  SLOTS, SLOT_META, PARTS_DB, ENEMY_PART_TABLES,
  createStarterLoadout, computeLoadoutStats, getSectorChoices,
  loadMetaCodex, saveMetaCodex, recordDiscoveredPart, getMetaStarterEnBonus,
} from './parts.js';

export function createGame3D(engine, audio) {
  const gl = engine.gl;
  const assets = createSDAssets(gl);
  const arenaHalfX = engine.arenaW * 0.5 - 3.5;
  const arenaHalfZ = engine.arenaH * 0.5 - 3.5;

  // Load Aureate Guardian (金翼机甲.glb) split into 9 articulated rigid-body joint assemblies!
  let goldWingModel = null;
  let useGoldWingGLB = true;
  loadGLB(gl, './assets/models/gold-wing-mecha.glb', {
    classify(name) {
      if (name.includes('Sunburst wing')) return name.startsWith('L') ? 'wingL' : 'wingR';
      if (name.includes('Helmet')) return 'head';
      if (name.includes('Pelvis')) return 'pelvis';
      if (name.includes('Leg L') || name.includes('Boot L')) return 'legL';
      if (name.includes('Leg R') || name.includes('Boot R')) return 'legR';
      if (name.includes('L · Articulated arm') || name.includes('L · Dragon pauldron') || name.includes('L · Ceremonial staff')) return 'armWeapon';
      if (name.includes('R · Articulated arm') || name.includes('R · Dragon pauldron') || name.includes('R · Sun guard')) return 'armShield';
      return 'torso'; // Spine + Torso + Backpack
    },
  }).then((m) => {
    goldWingModel = m;
  }).catch((err) => {
    console.warn('Gold Wing GLB load failed, falling back to procedural mech:', err);
  });

  // Reusable matrices
  const projMat = mat4Create();
  const viewMat = mat4Create();
  const vpMat = mat4Create();
  const invVPMat = mat4Create();
  const mRoot = mat4Create();
  const mTorso = mat4Create();
  const mPart = mat4Create();
  const mRock = mat4Create();

  // Camera state
  const cam = {
    x: 0,
    z: 2,
    zoom: 1.0,
    baseHeight: 52,
    baseBackZ: 34,
    shakeX: 0,
    shakeZ: 0,
    shakeMag: 0,
    pos: [0, 52, 36],
    lockedCenter: false,
    orbitAngle: 0.4,
  };

  // Pure-keyboard input state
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
  };

  // Meta Codex & Campaign State
  let meta = loadMetaCodex();
  let mode = 'title'; // 'title' | 'combat' | 'hangar' | 'sector_select' | 'codex' | 'victory' | 'gameover'
  let prevModeBeforeCodex = 'title';
  let onStateChange = null;

  let stage = 1;
  let currentSector = getSectorChoices(1)[0];
  let activeRockLayoutIdx = 0;
  let nextSectorChoices = [];
  let reactorCap = 35;
  let energyCores = 0;
  let lootPool = [];        // [{ partId, guaranteed, sourceName }]
  let lootClaimed = false;
  let previewPartId = null; // Live 3D preview on player mech in Hangar / Codex!
  let sectorBrokenDrops = []; // Part IDs guaranteed from Targeted Part-Breaks in current sector
  let sectorDefeatedKinds = [];
  let victoryAchieved = false;
  let devUnlocked = false;
  let devPresetIdx = -1;

  const ULTIMATE_BUILDS = [
    {
      name: 'ECLIPSE OVERLORD // MA-09 蚀日终极神机',
      equipped: {
        head: { id: 'head_ma', tier: 2 },
        arms: { id: 'arms_ma', tier: 2 },
        legs: { id: 'legs_ma', tier: 2 },
        backpack: { id: 'bp_ma', tier: 2 },
        weapon: { id: 'wpn_ma', tier: 2 },
      },
    },
    {
      name: 'RX-F HI-MAT // 强袭自由觉醒高达',
      equipped: {
        head: { id: 'head_gundam', tier: 2 },
        arms: { id: 'arms_gundam', tier: 2 },
        legs: { id: 'legs_gundam', tier: 2 },
        backpack: { id: 'bp_gundam', tier: 2 },
        weapon: { id: 'wpn_gundam', tier: 2 },
      },
    },
    {
      name: 'APEX CHIMERA // 跨系谱终极混搭王牌',
      equipped: {
        head: { id: 'head_gundam', tier: 2 },
        arms: { id: 'arms_boss', tier: 2 },
        legs: { id: 'legs_boss', tier: 2 },
        backpack: { id: 'bp_ma', tier: 2 },
        weapon: { id: 'wpn_sniper', tier: 2 },
      },
    },
  ];

  // Targeted Part-Break slot on locked normal MS (`V` or `1`-`5`)
  let breakTargetSlot = 'legs'; // Default to LEGS on Map 1 so player immediately chases Quick Step!
  let hintCooldown = 0;

  // Lock-on & visual timers
  let lockOnEnabled = true;
  let lockSnapT = 0;
  let pixelateMode = false;
  let time = 0;
  let hitstop = 0;
  let slowMo = 0;
  let slowMoBlend = 0;
  let chroma = 0;
  let screenFlash = 0;
  let waveBannerT = 0;
  let waveBannerText = '';
  let kills = 0;
  let combo = 0;
  let comboT = 0;
  let evades = 0;
  let parries = 0;
  let partBreaksRun = 0;
  let decalFadeTimer = 0;
  let nextId = 1;

  const nightEmbers = Array.from({ length: 36 }, () => ({
    x: (Math.random() - 0.5) * 115,
    y: 0.4 + Math.random() * 14,
    z: (Math.random() - 0.5) * 86,
    vx: 1.6 + Math.random() * 2.4,
    vy: 0.45 + Math.random() * 1.1,
    vz: -0.9 + (Math.random() - 0.5) * 1.6,
    size: 0.16 + Math.random() * 0.22,
    phase: Math.random() * Math.PI * 2,
  }));

  // Entities
  let player = null;
  let playerStats = null;
  let enemies = [];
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

  function activeRocks() {
    return assets.rockLayouts[activeRockLayoutIdx % assets.rockLayouts.length] || assets.rocks;
  }

  function notifyUI() {
    if (onStateChange) onStateChange(getCampaignState());
  }

  function makeMech(cfg) {
    return {
      id: nextId++,
      team: cfg.team,
      kind: cfg.kind,
      x: cfg.x,
      y: cfg.y ?? 0.9,
      z: cfg.z,
      vx: 0, vy: 0, vz: 0,
      prevX: cfg.x, prevZ: cfg.z,
      moveYaw: cfg.yaw ?? 0,
      aimYaw: cfg.yaw ?? 0,
      bank: 0, pitch: 0,
      wingOpen: 0.25,
      legSweep: 0,
      hp: cfg.hp,
      maxHp: cfg.hp,
      stagger: 0,
      maxStagger: cfg.maxStagger ?? 0,
      brokenT: 0,
      boost: cfg.maxBoost ?? 100,
      maxBoost: cfg.maxBoost ?? 100,
      ammo: cfg.maxAmmo ?? 24,
      maxAmmo: cfg.maxAmmo ?? 24,
      reloadT: 0,
      funnelCd: 0,
      funnelMaxCd: 6.5,
      spa: cfg.spa ?? 35,
      fireCd: cfg.fireCd ?? 0.6,
      fireSlow: cfg.fireSlow ?? 1.0,
      dashT: 0, dashCd: 0, iframeT: 0,
      guarding: false, guardPose: 0, justGuardT: 0, guardCd: 0, guardBreakT: 0,
      muzzleT: 0, recoilT: 0,
      meleeT: 0, meleeDur: 0.2, meleeStep: 0, meleeWindowT: 0, saberGlow: 0,
      flashT: 0, stunT: 0,
      telegraphT: 0, telegraphMax: 0.85, telegraphYaw: 0,
      // Targeted Part-Break state (for normal MS!)
      brokenParts: { head: false, arms: false, legs: false, backpack: false, weapon: false },
      partBreakProg: 0,
      partBreakMax: Math.max(85, Math.round((cfg.hp || 250) * 0.42)),
      // MA Boss state
      phase: 1,
      sweepTelegraphT: 0, sweepActiveT: 0, sweepDur: 1.75,
      sweepStartYaw: 0, sweepCurYaw: 0, sweepDir: 1, sweepSpan: 2.2, sweepDodged: false,
      repulsorT: 0, repulsorCd: 5.5,
      parentBoss: cfg.parentBoss ?? null,
      podSide: cfg.podSide ?? 0,
      podL: null, podR: null,
      // Modular player loadout
      equipped: cfg.equipped ?? null,
      trackTimer: 0,
      thrusterTrail: [],
      aiTimer: 0.6 + Math.random() * 1.4,
      aiStrafe: Math.random() < 0.5 ? 1 : -1,
      scale: cfg.scale ?? 1.0,
      radius: cfg.radius ?? 1.35,
      alive: true,
    };
  }

  function refreshPlayerStats(healRatio = 0) {
    if (!player) return;
    const prevMaxHp = player.maxHp || 680;
    playerStats = computeLoadoutStats(player.equipped, reactorCap);
    // Aureate Guardian (金翼机甲) comes flight-ready from Sector 1: Dash, Hover, 3-Hit Halberd Combo, Guard & Funnels unlocked!
    if (useGoldWingGLB) {
      playerStats.canDash = true;
      playerStats.dashSpd = Math.max(playerStats.dashSpd || 0, 46);
      playerStats.canHover = true;
      playerStats.hoverY = Math.max(playerStats.hoverY || 0, 5.4);
      playerStats.canGuard = true;
      playerStats.jgWindow = Math.max(playerStats.jgWindow || 0, 0.24);
      playerStats.beamShield = true;
      playerStats.meleeSteps = Math.max(playerStats.meleeSteps || 1, 3);
      playerStats.meleeDmg = Math.max(playerStats.meleeDmg || 0, 52);
      playerStats.meleeRange = Math.max(playerStats.meleeRange || 0, 6.2);
      playerStats.speedMul = Math.max(playerStats.speedMul || 0, 1.12);
      playerStats.maxBoost = Math.max(playerStats.maxBoost || 0, 115);
      playerStats.boostRegen = Math.max(playerStats.boostRegen || 0, 26);
      if (playerStats.bpSkill === 'none') {
        playerStats.bpSkill = 'funnels';
        playerStats.bpSkillCount = 4;
        playerStats.bpSkillCd = 4.5;
      }
      if (playerStats.chargeMode === 'none') {
        playerStats.chargeMode = 'mega';
        playerStats.chargeDmg = 220;
      }
      playerStats.canSpa = true;
    }
    const hpDiff = playerStats.maxHp - prevMaxHp;
    player.maxHp = playerStats.maxHp;
    if (hpDiff > 0) player.hp = Math.min(player.maxHp, player.hp + hpDiff);
    if (healRatio > 0) player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * healRatio));
    player.hp = Math.min(player.maxHp, Math.max(1, player.hp));
    player.maxBoost = playerStats.maxBoost;
    player.boost = Math.min(player.maxBoost, Math.max(player.boost, player.maxBoost * 0.75));
    player.maxAmmo = playerStats.wpnAmmo;
    player.ammo = Math.min(player.maxAmmo, player.ammo);
    if (player.ammo <= 0) player.ammo = player.maxAmmo;
    player.funnelMaxCd = playerStats.bpSkillCd;
  }

  function initPlayer(bonusPartId = null) {
    reactorCap = 35 + getMetaStarterEnBonus(meta);
    energyCores = 0;
    const equipped = createStarterLoadout(bonusPartId);
    for (const s of SLOTS) recordDiscoveredPart(meta, equipped[s].id, equipped[s].tier);
    player = makeMech({
      team: 'player',
      kind: 'gundam',
      x: -20, z: 10, y: 0.9,
      yaw: 1.0,
      hp: 680,
      scale: 0.96,
      radius: 1.35,
      equipped,
    });
    refreshPlayerStats(1.0);
    player.hp = player.maxHp;
    player.boost = player.maxBoost;
    player.ammo = player.maxAmmo;
  }

  function clearProjectilesAndFx() {
    projectiles = [];
    missiles = [];
    funnels = [];
    megaBeams = [];
    slashes = [];
    particles = [];
    rings = [];
    ghosts = [];
    popups = [];
    input.chargeT = 0;
    input.fireHeld = false;
    input.guardHeld = false;
    input.hover = false;
  }

  function spawnMABossInSector(scaleMul = 1.0) {
    const ma = makeMech({
      team: 'enemy',
      kind: 'ma_boss',
      x: 24, z: -12, y: 2.6,
      yaw: -Math.PI * 0.75,
      hp: Math.round(3000 * scaleMul),
      maxStagger: 150,
      scale: 1.0,
      radius: 4.3,
    });
    ma.fireCd = 1.8;
    ma.funnelCd = 4.4;

    const podL = makeMech({
      team: 'enemy',
      kind: 'ma_pod',
      x: ma.x + 4.4, z: ma.z, y: ma.y + 0.5,
      yaw: ma.aimYaw,
      hp: Math.round(680 * scaleMul),
      scale: 1.0,
      radius: 1.95,
      parentBoss: ma,
      podSide: 1,
    });
    const podR = makeMech({
      team: 'enemy',
      kind: 'ma_pod',
      x: ma.x - 4.4, z: ma.z, y: ma.y + 0.5,
      yaw: ma.aimYaw,
      hp: Math.round(680 * scaleMul),
      scale: 1.0,
      radius: 1.95,
      parentBoss: ma,
      podSide: -1,
    });
    podL.fireCd = 1.6;
    podR.fireCd = 2.3;
    ma.podL = podL;
    ma.podR = podR;
    enemies.push(ma, podL, podR);

    // 1 Zaku escort
    enemies.push(makeMech({
      team: 'enemy',
      kind: 'zaku',
      x: 28, z: 16,
      yaw: Math.PI,
      hp: Math.round(300 * scaleMul),
      scale: 1.02,
      radius: 1.4,
    }));
    lockedId = ma.id;
    lockSnapT = 0.30;
    audio.warnBeep();
    addShake(1.4);
  }

  function deploySector(sector) {
    currentSector = sector;
    activeRockLayoutIdx = sector.rockLayout ?? 0;
    engine.clearDecals();
    clearProjectilesAndFx();
    enemies = [];
    sectorBrokenDrops = [];
    sectorDefeatedKinds = [];
    previewPartId = null;

    // Position player cleanly on west flank
    player.alive = true;
    player.x = -22;
    player.z = 12;
    player.y = 0.9;
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.prevX = player.x; player.prevZ = player.z;
    player.boost = player.maxBoost;
    player.ammo = player.maxAmmo;
    player.reloadT = 0;
    player.guarding = false;
    player.guardBreakT = 0;
    player.iframeT = 0.6;
    player.thrusterTrail = [];
    cam.x = -2; cam.z = 2;

    if (sector.isMABoss) {
      spawnMABossInSector(sector.endlessScale || 1.0);
    } else {
      for (const spec of sector.enemies) {
        const isBoss = spec.kind === 'boss';
        const isAce = spec.kind === 'gundam' || spec.kind === 'ally';
        enemies.push(makeMech({
          team: 'enemy',
          kind: spec.kind,
          x: spec.x,
          z: spec.z,
          y: isBoss ? 1.2 : 0.9,
          yaw: -Math.PI * 0.72,
          hp: spec.hp,
          maxStagger: spec.maxStagger ?? (isBoss ? 100 : isAce ? 80 : 0),
          fireSlow: spec.fireSlow ?? 1.0,
          scale: isBoss ? 1.36 : isAce ? 1.12 : spec.kind === 'sniper' ? 1.06 : 1.02,
          radius: isBoss ? 1.85 : isAce ? 1.45 : 1.4,
        }));
      }
      lockedId = enemies[0] ? enemies[0].id : -1;
      lockSnapT = 0.30;
    }

    // Smart default break target slot: prioritize a slot where player still has scrap!
    const scrapSlot = SLOTS.find((s) => PARTS_DB[player.equipped[s].id].rarity === 0);
    if (scrapSlot) breakTargetSlot = scrapSlot;

    waveBannerText = sector.title;
    waveBannerT = 2.6;
    mode = 'combat';
    notifyUI();
  }

  function startNewRun(bonusPartId = null) {
    stage = 1;
    kills = 0;
    combo = 0;
    comboT = 0;
    evades = 0;
    parries = 0;
    partBreaksRun = 0;
    victoryAchieved = false;
    hitstop = 0; slowMo = 0; slowMoBlend = 0; chroma = 0; screenFlash = 0;
    initPlayer(bonusPartId ?? (meta.runsCompleted > 0 ? meta.selectedStarterPart : null));
    const s1 = getSectorChoices(1)[0];
    deploySector(s1);
  }

  // Instant shortcut ([B]) to test Colossal MA-09 Boss right away (preserves any custom/dev build, equips Ace kit if still bare scrap!)
  function spawnMABossEncounter() {
    if (!player || !player.alive) {
      initPlayer();
    }
    if (playerStats.nonScrapCount < 2) {
      reactorCap = Math.max(reactorCap, 95);
      player.equipped = {
        head: { id: 'head_gundam', tier: 0 },
        arms: { id: 'arms_gundam', tier: 0 },
        legs: { id: 'legs_gundam', tier: 0 },
        backpack: { id: 'bp_gundam', tier: 0 },
        weapon: { id: 'wpn_gundam', tier: 0 },
      };
      refreshPlayerStats(1.0);
    }
    stage = Math.max(6, stage);
    deploySector(getSectorChoices(6)[0]);
  }

  // Generate Post-Map Loot Pool (Targeted-Broken Parts GUARANTEED first!)
  function openPostSectorHangar() {
    clearProjectilesAndFx();
    meta.bestStage = Math.max(meta.bestStage, stage);
    meta.totalKills += sectorDefeatedKinds.length;
    if (stage === 6 && !victoryAchieved) {
      victoryAchieved = true;
      meta.runsCompleted++;
    }
    saveMetaCodex(meta);

    // Sector bonus cores & heal
    if (currentSector.bonusCores) energyCores += currentSector.bonusCores;
    if (currentSector.bonusHeal) {
      player.hp = Math.min(player.maxHp, player.hp + currentSector.bonusHeal);
    }

    // Build 3 unique loot candidates:
    // 1. All guaranteed parts from Targeted Part-Breaks / MA Wing Pod Breaks!
    const pool = [];
    const seen = new Set();
    for (const drop of sectorBrokenDrops) {
      if (PARTS_DB[drop.partId] && !seen.has(drop.partId)) {
        seen.add(drop.partId);
        pool.push({ partId: drop.partId, guaranteed: true, reason: drop.reason });
      }
      if (pool.length >= 3) break;
    }

    // 2. Fill up to 3 candidates from defeated enemies' part tables (preferring slots player still has Scrap in!)
    const kinds = sectorDefeatedKinds.length ? sectorDefeatedKinds : ['zaku'];
    const slotOrder = [...SLOTS].sort((a, b) => {
      const ra = PARTS_DB[player.equipped[a].id].rarity;
      const rb = PARTS_DB[player.equipped[b].id].rarity;
      return ra - rb + (Math.random() - 0.5) * 0.6;
    });

    for (let attempt = 0; attempt < 18 && pool.length < 3; attempt++) {
      const k = kinds[attempt % kinds.length];
      const tbl = ENEMY_PART_TABLES[k] || ENEMY_PART_TABLES.zaku;
      const slot = slotOrder[attempt % slotOrder.length];
      const pid = tbl[slot];
      if (pid && PARTS_DB[pid] && !seen.has(pid)) {
        seen.add(pid);
        pool.push({ partId: pid, guaranteed: false, reason: '残骸回收' });
      }
    }

    lootPool = pool;
    lootClaimed = false;
    previewPartId = lootPool[0] ? lootPool[0].partId : null;

    // Position player proudly at center for 3D Hangar orbit showcase!
    player.x = 0; player.z = 0; player.y = 1.0;
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.moveYaw = 0.25; player.aimYaw = 0.25;
    player.bank = 0; player.pitch = 0; player.legSweep = 0;
    player.wingOpen = 0.65;
    player.thrusterTrail = [];

    mode = 'hangar';
    audio.staggerBreak();
    notifyUI();
  }

  function pickLoot(idx) {
    if (mode !== 'hangar' || lootClaimed || !lootPool[idx]) return false;
    const picked = lootPool[idx];
    const part = PARTS_DB[picked.partId];
    if (!part) return false;

    // If picking an already-equipped identical part -> free +1 Evolution Tier or +2 Cores!
    const cur = player.equipped[part.slot];
    if (cur.id === part.id) {
      if (cur.tier < 2) {
        cur.tier++;
        recordDiscoveredPart(meta, part.id, cur.tier);
      } else {
        energyCores += 2;
      }
    } else {
      player.equipped[part.slot] = { id: part.id, tier: 0 };
      recordDiscoveredPart(meta, part.id, 0);
    }

    // Unpicked candidates auto-salvage into +1 Energy Core each!
    const unpicked = Math.max(0, lootPool.length - 1);
    energyCores += unpicked;
    lootClaimed = true;
    previewPartId = null;
    refreshPlayerStats(0.15);
    audio.funnelDeploy();
    addRing(player.x, player.y + 1.0, player.z, 0.5, 6.5, [0.45, 2.3, 2.6], 0.38);
    spawnSparks(player.x, player.y + 1.2, player.z, 18, [0.5, 2.2, 2.6], 18);
    notifyUI();
    return true;
  }

  function salvageAllLoot() {
    if (mode !== 'hangar' || lootClaimed) return false;
    energyCores += 3;
    lootClaimed = true;
    previewPartId = null;
    refreshPlayerStats(0.32); // +32% HP repair!
    audio.shieldUp();
    addRing(player.x, player.y + 1.0, player.z, 0.5, 5.5, [2.5, 2.1, 0.5], 0.35);
    notifyUI();
    return true;
  }

  function getEvolveCost(slot) {
    if (!player || !player.equipped[slot]) return 99;
    const t = player.equipped[slot].tier;
    return t === 0 ? 2 : t === 1 ? 4 : 99;
  }

  function evolveSlot(slot) {
    if (mode !== 'hangar' || !player || !player.equipped[slot]) return false;
    const entry = player.equipped[slot];
    if (entry.tier >= 2) return false;
    const cost = getEvolveCost(slot);
    if (energyCores < cost) return false;
    energyCores -= cost;
    entry.tier++;
    recordDiscoveredPart(meta, entry.id, entry.tier);
    refreshPlayerStats(0.08);
    audio.justGuard();
    addRing(player.x, player.y + 1.0, player.z, 0.6, 8.5, [2.6, 2.2, 0.5], 0.45);
    spawnSparks(player.x, player.y + 1.2, player.z, 26, [2.6, 2.2, 0.5], 22);
    notifyUI();
    return true;
  }

  function expandReactor() {
    if (mode !== 'hangar' || energyCores < 2) return false;
    energyCores -= 2;
    reactorCap += 15;
    refreshPlayerStats(0.12);
    audio.newtypeEvade();
    addRing(player.x, player.y + 1.0, player.z, 0.5, 7.2, [0.45, 2.4, 2.5], 0.40);
    notifyUI();
    return true;
  }

  function proceedFromHangar() {
    if (mode !== 'hangar') return;
    if (!lootClaimed) salvageAllLoot();
    previewPartId = null;

    if (stage === 6 && victoryAchieved) {
      mode = 'victory';
      notifyUI();
      return;
    }

    stage++;
    const choices = getSectorChoices(stage);
    if (choices.length > 1) {
      nextSectorChoices = choices;
      mode = 'sector_select';
      notifyUI();
    } else {
      deploySector(choices[0]);
    }
  }

  function continueEndless() {
    stage = 7;
    nextSectorChoices = getSectorChoices(stage);
    mode = 'sector_select';
    notifyUI();
  }

  function selectSector(idx) {
    if (mode !== 'sector_select' || !nextSectorChoices[idx]) return;
    deploySector(nextSectorChoices[idx]);
  }

  function openCodex() {
    if (mode === 'codex') return;
    prevModeBeforeCodex = mode;
    mode = 'codex';
    previewPartId = null;
    notifyUI();
  }

  function closeCodex() {
    if (mode !== 'codex') return;
    previewPartId = null;
    mode = prevModeBeforeCodex;
    notifyUI();
  }

  function setStarterBlueprint(partId) {
    if (meta.runsCompleted <= 0) return;
    meta.selectedStarterPart = meta.selectedStarterPart === partId ? null : partId;
    saveMetaCodex(meta);
    if (mode === 'title' || mode === 'codex') {
      initPlayer(meta.selectedStarterPart);
      player.x = 0; player.z = 0; player.y = 1.0;
    }
    notifyUI();
  }

  function setPreviewPart(partId) {
    previewPartId = partId && PARTS_DB[partId] ? partId : null;
  }

  // ─── DEV BACKDOOR: Instant Ultimate OVERDRIVE Builds (` / F9) & All-Parts Sandbox (F8) ───
  function devCycleUltimateBuild() {
    devUnlocked = true;
    devPresetIdx = (devPresetIdx + 1) % ULTIMATE_BUILDS.length;
    const preset = ULTIMATE_BUILDS[devPresetIdx];
    reactorCap = Math.max(reactorCap, 200);
    energyCores = Math.max(energyCores, 99);
    if (!player) initPlayer();
    player.equipped = {
      head: { ...preset.equipped.head },
      arms: { ...preset.equipped.arms },
      legs: { ...preset.equipped.legs },
      backpack: { ...preset.equipped.backpack },
      weapon: { ...preset.equipped.weapon },
    };
    previewPartId = null;
    for (const id of Object.keys(PARTS_DB)) recordDiscoveredPart(meta, id, 2);
    refreshPlayerStats(1.0);
    player.hp = player.maxHp;
    player.boost = player.maxBoost;
    player.ammo = player.maxAmmo;
    player.spa = 100;
    audio.spaBurst();
    screenFlash = Math.max(screenFlash, 0.35);
    chroma = Math.max(chroma, 0.65);
    addRing(player.x, player.y + 1.0, player.z, 0.8, 12.0, [2.6, 2.2, 0.5], 0.48);
    spawnSparks(player.x, player.y + 1.2, player.z, 32, [2.6, 2.1, 0.5], 24);
    addPopup(player.x, player.y + 2.4, player.z, preset.name, '#ffe45e', true);
    notifyUI();
    return preset.name;
  }

  function devUnlockAllAndOpenArchive() {
    devUnlocked = true;
    reactorCap = Math.max(reactorCap, 200);
    energyCores = Math.max(energyCores, 99);
    for (const id of Object.keys(PARTS_DB)) recordDiscoveredPart(meta, id, 2);
    if (meta.runsCompleted < 1) { meta.runsCompleted = 1; saveMetaCodex(meta); }
    refreshPlayerStats(1.0);
    audio.newtypeEvade();
    if (mode !== 'codex') openCodex();
    else notifyUI();
  }

  function devEquipPart(partId, tier = 2) {
    const p = PARTS_DB[partId];
    if (!p || !player) return;
    devUnlocked = true;
    reactorCap = Math.max(reactorCap, 200);
    player.equipped[p.slot] = { id: p.id, tier };
    previewPartId = null;
    refreshPlayerStats(1.0);
    player.hp = player.maxHp;
    player.boost = player.maxBoost;
    player.ammo = player.maxAmmo;
    audio.funnelDeploy();
    addRing(player.x, player.y + 1.0, player.z, 0.5, 7.5, [0.45, 2.3, 2.6], 0.38);
    spawnSparks(player.x, player.y + 1.2, player.z, 18, [2.5, 2.1, 0.5], 18);
    notifyUI();
  }

  // Initialize title screen showcase mech!
  initPlayer(meta.runsCompleted > 0 ? meta.selectedStarterPart : null);
  player.x = 0; player.z = 0; player.y = 1.0;

  // ─── COMBAT HELPERS ────────────────────────────────────────────────────────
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
      life: big ? 0.95 : 0.65,
      maxLife: big ? 0.95 : 0.65,
    });
  }

  function showLockHint(msg) {
    if (hintCooldown > 0) return;
    hintCooldown = 1.1;
    addPopup(player.x, player.y + 1.8, player.z, msg, '#ffaa58', false);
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
      screenFlash = Math.max(screenFlash, 0.35);
      chroma = Math.max(chroma, 0.75);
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

  function resolveRockCollisions(m) {
    for (const c of activeRocks().colliders) {
      if (m.y > c.h + 0.15) continue;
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
    for (const c of activeRocks().colliders) {
      if (y > c.h) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.r * 0.92) return true;
    }
    return false;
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

  function getLockedEnemy() {
    if (!lockOnEnabled) return null;
    let e = enemies.find((m) => m.alive && m.id === lockedId);
    if (!e) {
      e = findNearestEnemy(player.x, player.z);
      if (e) { lockedId = e.id; lockSnapT = 0.25; }
      else lockedId = -1;
    }
    return e || null;
  }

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

  // Targeted Part-Break Slot Switching (`V` or `1`-`5`)!
  function setBreakTargetSlot(slot) {
    if (!SLOTS.includes(slot)) return;
    breakTargetSlot = slot;
    audio.lockBeep();
    const locked = getLockedEnemy();
    if (locked && locked.kind !== 'ma_boss' && locked.kind !== 'ma_pod') {
      addPopup(locked.x, locked.y + 1.8, locked.z, `拆件目标: ${SLOT_META[slot].cn}`, '#ffe04d', false);
    }
  }

  function cycleBreakTargetSlot() {
    const idx = SLOTS.indexOf(breakTargetSlot);
    const locked = getLockedEnemy();
    for (let step = 1; step <= SLOTS.length; step++) {
      const candidate = SLOTS[(idx + step) % SLOTS.length];
      if (!locked || !locked.brokenParts || !locked.brokenParts[candidate]) {
        setBreakTargetSlot(candidate);
        return;
      }
    }
    setBreakTargetSlot(SLOTS[(idx + 1) % SLOTS.length]);
  }

  function spawnGhost(m, col = [0.22, 0.92, 1.0]) {
    ghosts.push({
      team: m.team,
      kind: m.kind,
      equipped: m.equipped ? { ...m.equipped } : null,
      brokenParts: m.brokenParts ? { ...m.brokenParts } : null,
      x: m.x, y: m.y, z: m.z,
      moveYaw: m.moveYaw, aimYaw: m.aimYaw,
      bank: m.bank, pitch: m.pitch,
      wingOpen: m.wingOpen, legSweep: m.legSweep,
      guardPose: m.guardPose || 0,
      meleeT: m.meleeT || 0, meleeDur: m.meleeDur || 0.24, meleeStep: m.meleeStep || 0,
      scale: m.scale, col,
      life: 0.24, maxLife: 0.24,
    });
  }

  // Centralized Guard & JUST GUARD (Parry) Resolver
  function tryGuardHit(target, attacker, dmg, hitX, hitY, hitZ, opts = {}) {
    if (target !== player || !target.alive || !target.guarding || target.guardBreakT > 0) return 'none';
    const src = attacker && attacker.alive ? attacker : findNearestEnemy(target.x, target.z);

    if (target.justGuardT > 0) {
      parries++;
      combo++;
      comboT = 3.0;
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
        if (opts.isBeamSweep || opts.isMegaBeam || playerStats.forceCounterMega) {
          fireMegaBeam(target, retYaw, {
            dmg: Math.round((130 + dmg * 0.55) * cMult),
            stagger: 42,
            width: 1.35,
            col: [2.6, 2.15, 0.45],
            dur: 0.30,
            partBreakBonus: 1.55,
          });
        } else {
          const speed = 96;
          projectiles.push({
            team: 'player', owner: target,
            x: hitX, y: target.y + 1.15, z: hitZ,
            vx: Math.sin(retYaw) * speed, vy: 0, vz: Math.cos(retYaw) * speed,
            len: 6.2, width: 0.52,
            dmg: Math.round((75 + dmg * 1.8) * cMult),
            stagger: 34,
            partBreakBonus: 1.55,
            col: [2.6, 2.2, 0.5],
            life: 1.1,
          });
        }
      }
      return 'parry';
    }

    const boostCost = Math.min(28, 7 + dmg * 0.14);
    target.boost = Math.max(0, target.boost - boostCost);
    const chipDmg = Math.max(2, Math.round(dmg * 0.20));
    target.hp = Math.max(1, target.hp - chipDmg);
    target.flashT = 0.06;
    audio.shieldBlock();
    addShake(0.45);
    addRing(hitX, hitY, hitZ, 0.4, 3.6, [0.45, 2.1, 2.5], 0.20);
    spawnSparks(hitX, hitY, hitZ, 10, [0.45, 2.1, 2.5], 18);

    if (target.boost <= 0) {
      target.guardBreakT = 0.95;
      target.guarding = false;
      target.stunT = 0.45;
      audio.hitImpact(true);
      addShake(1.3);
      addPopup(target.x, target.y + 2.0, target.z, 'GUARD BREAK!', '#ff5e4d', true);
    } else {
      addPopup(target.x, target.y + 1.5, target.z, `GUARD -${chipDmg}`, '#7ef4ff', false);
    }
    return 'guard';
  }

  function damageMech(target, dmg, attacker, opts = {}) {
    if (!target.alive || target.iframeT > 0) return;

    const { kx = 0, kz = 0, launchY = 0, staggerDmg = 0, isMelee = false, isCrit = false, partBreakBonus = 1.0 } = opts;
    const isMA = target.kind === 'ma_boss';
    const isPod = target.kind === 'ma_pod';
    const aerialWeakpoint = isMA && attacker === player && player.y > 3.2;
    const brokenMult = target.brokenT > 0 ? 1.7 : 1.0;
    const aerialMult = aerialWeakpoint ? 1.25 : 1.0;
    const headCritMult = (attacker === player && (isCrit || target.brokenT > 0 || aerialWeakpoint)) ? playerStats.critMult : 1.0;
    const finalDmg = Math.round(dmg * brokenMult * aerialMult * headCritMult);

    target.hp -= finalDmg;
    target.flashT = 0.12;
    if (!isMA && !isPod) {
      target.vx += kx;
      target.vz += kz;
      if (launchY > 0) {
        target.vy = Math.max(target.vy, launchY);
        target.stunT = Math.max(target.stunT, 0.35);
      }
    } else if (isMA) {
      target.vx += kx * 0.12;
      target.vz += kz * 0.12;
    }

    if (attacker === player) {
      combo++;
      comboT = 2.8;
      if (playerStats.canSpa) {
        player.spa = Math.min(100, player.spa + (isMelee ? 7.5 : 3.4));
      }
      const crit = isCrit || target.brokenT > 0 || aerialWeakpoint;
      addPopup(
        target.x, target.y + (isMA ? 1.8 : 0), target.z,
        aerialWeakpoint ? `${finalDmg} AIR!` : crit ? `${finalDmg}!` : `${finalDmg}`,
        aerialWeakpoint ? '#6ef7ff' : crit ? '#ffd84d' : '#eef6ff',
        crit || isMelee
      );

      // ─── TARGETED PART-BREAK ACCUMULATION ON LOCKED NORMAL MS! ───
      if (!isMA && !isPod && target.id === lockedId && !target.brokenParts[breakTargetSlot]) {
        const breakMult = playerStats.breakMult * (isMelee ? 1.45 : 1.0) * partBreakBonus;
        target.partBreakProg += finalDmg * breakMult;
        if (target.partBreakProg >= target.partBreakMax) {
          target.brokenParts[breakTargetSlot] = true;
          target.partBreakProg = 0;
          partBreaksRun++;
          meta.totalPartBreaks++;
          const tbl = ENEMY_PART_TABLES[target.kind] || ENEMY_PART_TABLES.zaku;
          const droppedPartId = tbl[breakTargetSlot];
          if (droppedPartId && PARTS_DB[droppedPartId]) {
            sectorBrokenDrops.push({
              partId: droppedPartId,
              reason: `定向拆件 · ${SLOT_META[breakTargetSlot].cn}`,
            });
          }
          // Dramatic visual part blast-off!
          hitstop = Math.max(hitstop, 0.08);
          chroma = Math.max(chroma, 0.65);
          audio.staggerBreak();
          addShake(1.3);
          addRing(target.x, target.y + 1.2, target.z, 0.5, 7.5, [2.6, 2.0, 0.45], 0.38);
          spawnSparks(target.x, target.y + 1.3, target.z, 26, [2.6, 1.8, 0.35], 26);
          addPopup(target.x, target.y + 2.4, target.z, `PART BREAK!! [${SLOT_META[breakTargetSlot].cn}]`, '#ffe04d', true);
          target.stunT = Math.max(target.stunT, 0.55);
          if (target.maxStagger > 0 && target.brokenT <= 0) target.stagger += 35;
          // Auto-shift target mark to next unbroken slot!
          const nextSlot = SLOTS.find((s) => !target.brokenParts[s]);
          if (nextSlot) breakTargetSlot = nextSlot;
        }
      }
    } else if (target === player) {
      addShake(1.2, kx, kz);
      chroma = Math.max(chroma, 0.45);
      audio.hitImpact(true);
    }

    // MA Boss Phase 2 Overdrive at 55% HP
    if (isMA && target.phase === 1 && target.hp > 0 && target.hp <= target.maxHp * 0.55) {
      target.phase = 2;
      target.sweepTelegraphT = 0;
      target.sweepActiveT = 0;
      hitstop = Math.max(hitstop, 0.08);
      chroma = Math.max(chroma, 0.85);
      screenFlash = Math.max(screenFlash, 0.38);
      addShake(2.1);
      audio.spaBurst();
      addRing(target.x, target.y + 0.5, target.z, 2.0, 22, [2.6, 0.55, 0.2], 0.55);
      addPopup(target.x, target.y + 3.2, target.z, 'PHASE 2 · ECLIPSE OVERDRIVE!!', '#ff6438', true);
    }

    // Stagger / BREAK gauge
    if (target.maxStagger > 0 && target.brokenT <= 0 && staggerDmg > 0) {
      target.stagger += staggerDmg;
      if (target.stagger >= target.maxStagger) {
        target.stagger = target.maxStagger;
        target.brokenT = isMA ? 6.0 : 5.0;
        target.stunT = 1.6;
        target.telegraphT = 0;
        target.sweepTelegraphT = 0;
        target.sweepActiveT = 0;
        target.repulsorT = 0;
        hitstop = Math.max(hitstop, 0.09);
        slowMo = Math.max(slowMo, 0.45);
        chroma = Math.max(chroma, 0.85);
        screenFlash = Math.max(screenFlash, 0.35);
        addShake(1.9);
        audio.staggerBreak();
        addRing(target.x, target.y + 1.0, target.z, 0.8, isMA ? 18 : 12, [2.5, 2.0, 0.4], 0.45);
        spawnSparks(target.x, target.y + 1.2, target.z, 32, [1.4, 1.15, 0.3], 28);
        addPopup(target.x, target.y + (isMA ? 2.8 : 1.5), target.z, 'STAGGER BREAK!!', '#ffe04a', true);
      }
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      spawnExplosion(target.x, target.y + 0.8, target.z, isMA || isPod || target.kind === 'boss' || target === player);
      if (isPod && target.parentBoss && target.parentBoss.alive) {
        const ma = target.parentBoss;
        partBreaksRun++;
        meta.totalPartBreaks++;
        // Guarantee legendary MA Wing Pod / MA Cannon drop!
        const dropId = target.podSide > 0 ? 'bp_ma' : 'wpn_ma';
        sectorBrokenDrops.push({ partId: dropId, reason: target.podSide > 0 ? '破坏 MA 左翼舱' : '破坏 MA 右翼舱' });
        hitstop = Math.max(hitstop, 0.10);
        audio.staggerBreak();
        addPopup(target.x, target.y + 2.0, target.z, 'MA PART BREAK!!', '#ffe04a', true);
        damageMech(ma, 320, attacker, { staggerDmg: 60, isCrit: true });
      }
      if (isMA) {
        for (const p of [target.podL, target.podR]) {
          if (p && p.alive) { p.alive = false; p.hp = 0; spawnExplosion(p.x, p.y, p.z, true); }
        }
        addRing(target.x, target.y + 1.0, target.z, 2.0, 26, [2.6, 1.35, 0.35], 0.65);
        addPopup(target.x, target.y + 3.4, target.z, 'MA-09 ECLIPSE DESTROYED!!', '#6ef7ff', true);
      }
      if (target.team === 'enemy') {
        kills++;
        if (target.kind !== 'ma_pod') sectorDefeatedKinds.push(target.kind);
        hitstop = Math.max(hitstop, isMA ? 0.15 : target.kind === 'boss' ? 0.11 : 0.055);
        if (target.id === lockedId) {
          const next = findNearestEnemy(player.x, player.z);
          lockedId = next ? next.id : -1;
        }
      } else if (target === player) {
        mode = 'gameover';
        meta.bestStage = Math.max(meta.bestStage, stage);
        saveMetaCodex(meta);
        notifyUI();
      }
    }
  }

  function fireBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const speed = opts.speed ?? 78;
    const isP = shooter.team === 'player';
    const mx = opts.mx ?? (shooter.x + fx * 1.9);
    const my = opts.my ?? (shooter.y + 1.15);
    const mz = opts.mz ?? (shooter.z + fz * 1.9);
    shooter.muzzleT = 0.085;
    shooter.recoilT = 0.13;
    projectiles.push({
      team: shooter.team, owner: shooter,
      x: mx, y: my, z: mz,
      vx: fx * speed, vy: 0, vz: fz * speed,
      len: opts.len ?? 4.2,
      width: opts.width ?? 0.32,
      dmg: opts.dmg ?? 62,
      stagger: opts.stagger ?? 8,
      partBreakBonus: opts.partBreakBonus ?? 1.0,
      col: opts.col ?? (isP ? [2.2, 0.35, 1.75] : [2.3, 0.95, 0.22]),
      life: 1.05,
    });
    spawnSparks(mx, my, mz, 3, opts.col ?? [1.5, 0.4, 1.2], 12);
    if (shooter === player && !opts.silent) {
      audio.beam(opts.pitch ?? 1.0, opts.vol ?? 0.11);
      addShake(opts.shake ?? 0.22, -fx, -fz);
    }
  }

  function fireMegaBeam(shooter, yaw, opts = {}) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const range = opts.range ?? 62;
    const width = opts.width ?? 1.5;
    const x0 = shooter.x + fx * 2.0;
    const y0 = shooter.y + 1.15;
    const z0 = shooter.z + fz * 2.0;
    let endDist = range;

    for (let d = 2; d <= range; d += 1.5) {
      const px = x0 + fx * d, pz = z0 + fz * d;
      if (hitsRock(px, y0, pz)) {
        endDist = d;
        spawnSparks(px, y0, pz, 14, opts.col ?? [1.5, 0.5, 2.0], 20);
        break;
      }
    }
    const x1 = x0 + fx * endDist, z1 = z0 + fz * endDist;
    engine.stampDriftLine(x0, z0, x1, z1, width * 5.2, 0.65, true);

    megaBeams.push({
      x0, y0, z0, x1, y1: y0, z1,
      width,
      col: opts.col ?? [2.4, 0.35, 1.9],
      life: opts.dur ?? 0.34,
      maxLife: opts.dur ?? 0.34,
    });

    const targets = shooter.team === 'player' ? enemies : [player];
    for (const t of targets) {
      if (!t || !t.alive) continue;
      const wx = t.x - x0, wz = t.z - z0;
      const proj = clamp(wx * fx + wz * fz, 0, endDist);
      const cx = x0 + fx * proj, cz = z0 + fz * proj;
      if (Math.hypot(t.x - cx, t.z - cz) <= t.radius + width * 0.95) {
        const gRes = tryGuardHit(t, shooter, opts.dmg ?? 240, t.x, t.y + 1.2, t.z, { isMegaBeam: true, iframeDur: 0.45 });
        if (gRes === 'none') {
          damageMech(t, opts.dmg ?? 240, shooter, {
            kx: fx * 22, kz: fz * 22,
            staggerDmg: opts.stagger ?? 30,
            isCrit: true,
            partBreakBonus: opts.partBreakBonus ?? 1.2,
          });
          spawnSparks(t.x, t.y + 1.2, t.z, 18, opts.col ?? [1.5, 0.4, 1.6], 24);
        }
      }
    }

    if (shooter === player && !opts.silent) {
      audio.megaBeam();
      addShake(1.1, -fx, -fz);
      chroma = Math.max(chroma, 0.45);
      hitstop = Math.max(hitstop, 0.035);
    } else if (shooter !== player) {
      audio.megaBeam();
      addShake(0.8);
    }
  }

  function launchMissiles(shooter, count = 6, isSpa = false) {
    const targets = shooter.team === 'player'
      ? enemies.filter((e) => e.alive)
      : [player].filter((m) => m && m.alive);
    if (!targets.length) return;
    audio.missileLaunch();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ang = shooter.aimYaw + side * (1.1 + Math.floor(i / 2) * 0.25) + (Math.random() - 0.5) * 0.2;
      const spd = isSpa ? 28 : 22;
      missiles.push({
        team: shooter.team, owner: shooter,
        target: targets[i % targets.length],
        x: shooter.x + Math.sin(ang) * 1.2,
        y: shooter.y + 1.6,
        z: shooter.z + Math.cos(ang) * 1.2,
        vx: Math.sin(ang) * spd, vy: 5.5 + Math.random() * 5.0, vz: Math.cos(ang) * spd,
        maxSpd: isSpa ? 54 : 44,
        turnRate: isSpa ? 7.8 : 6.2,
        dmg: isSpa ? 110 : 72,
        stagger: isSpa ? 13 : 9,
        trail: [], age: 0, life: 2.4,
        cyan: isSpa && i % 2 === 0,
      });
    }
  }

  function deployFunnels(shooter, count = 6, isSpa = false) {
    const targets = enemies.filter((e) => e.alive);
    if (!targets.length) return;
    audio.funnelDeploy();
    for (let i = 0; i < count; i++) {
      const tgt = targets[i % targets.length];
      const orbitAngle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const side = i % 2 === 0 ? -1 : 1;
      funnels.push({
        owner: shooter, target: tgt,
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
        fireT: 0.35 + i * 0.08,
        trail: [], life: 4.5,
      });
    }
  }

  function triggerBackpackSkill(mech) {
    const sk = playerStats.bpSkill;
    if (sk === 'none') {
      showLockHint('需拆装敌机背包解锁 [U] 武装!');
      return;
    }
    if (mech.funnelCd > 0) return;
    mech.funnelCd = mech.funnelMaxCd;
    const cnt = playerStats.bpSkillCount || 4;
    if (sk === 'missiles') {
      launchMissiles(mech, cnt, false);
    } else if (sk === 'funnels') {
      deployFunnels(mech, cnt, false);
    } else if (sk === 'hybrid') {
      launchMissiles(mech, cnt + 2, false);
      deployFunnels(mech, cnt, false);
    } else if (sk === 'ma_barrage') {
      deployFunnels(mech, cnt, true);
      const tgt = getLockedEnemy();
      const baseYaw = tgt ? Math.atan2(tgt.x - mech.x, tgt.z - mech.z) : mech.aimYaw;
      const beams = cnt >= 8 ? [-2, -1, 0, 1, 2] : cnt >= 6 ? [-1, 0, 1] : [-0.6, 0.6];
      beams.forEach((b, idx) => {
        fireMegaBeam(mech, baseYaw + b * 0.14, {
          dmg: 140, stagger: 20, width: 1.15, col: [2.6, 0.55, 0.18], dur: 0.34, silent: idx > 0,
        });
      });
    }
    addShake(0.45);
  }

  function triggerMelee(mech) {
    const maxSteps = playerStats.meleeSteps || 1;
    const tgt = getLockedEnemy();
    let aimYaw = mech.aimYaw;
    let dist = 999;
    if (tgt) {
      aimYaw = Math.atan2(tgt.x - mech.x, tgt.z - mech.z);
      dist = Math.hypot(tgt.x - mech.x, tgt.z - mech.z);
    }

    mech.meleeStep = (mech.meleeWindowT > 0 && maxSteps > 1) ? (mech.meleeStep + 1) % maxSteps : 0;
    const step = mech.meleeStep;
    const heavy = maxSteps >= 3 && step === maxSteps - 1;

    mech.aimYaw = aimYaw;
    mech.moveYaw = aimYaw;
    mech.meleeDur = maxSteps === 1 ? 0.28 : (heavy ? 0.28 : 0.20);
    mech.meleeT = mech.meleeDur;
    mech.meleeWindowT = 0.68;
    mech.saberGlow = 1.0;

    const fx = Math.sin(aimYaw), fz = Math.cos(aimYaw);
    const rushScale = maxSteps === 1 ? 0.45 : 1.0;
    const rush = (dist < 22 ? Math.min(62, 24 + dist * 2.1) : 34) * rushScale;
    mech.vx = fx * rush;
    mech.vz = fz * rush;
    if (tgt && tgt.y > mech.y + 0.5 && playerStats.canHover) {
      mech.vy = Math.min(18, (tgt.y - mech.y) * 5.5);
    } else if (heavy) {
      mech.vy = 9.0;
    }

    if (maxSteps > 1) spawnGhost(mech, [0.22, 0.92, 1.0]);
    addRing(mech.x, mech.y + 0.5, mech.z, 0.6, heavy ? 5.0 : 3.6, [0.4, 1.8, 2.2], 0.22);

    const armsMeshId = PARTS_DB[mech.equipped.arms.id].meshId;
    const isWarmBlade = armsMeshId === 'scrap' || armsMeshId === 'zaku' || armsMeshId === 'boss' || armsMeshId === 'ma';
    slashes.push({
      x: mech.x + fx * 1.6,
      y: mech.y + 1.2,
      z: mech.z + fz * 1.6,
      yaw: aimYaw,
      sweepDir: step === 1 ? -1 : 1,
      radius: (heavy ? 1.22 : 0.92) * (playerStats.meleeRange * 0.72),
      span: heavy ? 4.8 : 2.5,
      life: heavy ? 0.26 : 0.18,
      maxLife: heavy ? 0.26 : 0.18,
      heavy,
      warm: isWarmBlade,
    });

    audio.saberSlash(step);
    addShake(heavy ? 0.95 : 0.42, fx, fz);

    const hitRange = playerStats.meleeRange * (heavy ? 1.22 : 1.0);
    let hitAny = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - mech.x, dz = e.z - mech.z;
      const d = Math.hypot(dx, dz);
      if (d > hitRange + e.radius) continue;
      const angDiff = Math.abs(wrapAngle(Math.atan2(dx, dz) - aimYaw));
      if (!heavy && angDiff > 1.35 && d > 2.8) continue;

      hitAny = true;
      const dmg = Math.round(playerStats.meleeDmg * (heavy ? 1.55 : step === 1 ? 1.15 : 1.0));
      const knock = heavy ? 30 : 10;
      damageMech(e, dmg, mech, {
        kx: fx * knock, kz: fz * knock,
        launchY: heavy ? 14.0 : 4.2,
        staggerDmg: Math.round((heavy ? 32 : 15) * playerStats.meleeStaggerMul),
        isMelee: true,
        isCrit: heavy,
      });
      spawnSparks(e.x, e.y + 1.2, e.z, heavy ? 24 : 12, isWarmBlade ? [2.2, 0.95, 0.28] : [1.8, 0.45, 1.6], heavy ? 28 : 18);
      addRing(e.x, e.y + 1.1, e.z, 0.4, heavy ? 6.0 : 3.0, isWarmBlade ? [2.5, 0.9, 0.25] : [2.4, 0.4, 1.8], 0.22);
      engine.stampScorchBlast(e.x, e.z, heavy ? 2.5 : 1.2, 0.5);
    }

    if (hitAny) {
      hitstop = Math.max(hitstop, heavy ? 0.08 : 0.038);
      if (heavy) chroma = Math.max(chroma, 0.65);
      audio.hitImpact(heavy);
      addShake(heavy ? 1.5 : 0.7, fx, fz);
    }
  }

  function triggerSpa(mech) {
    if (!playerStats.canSpa) {
      showLockHint('装上任意敌机部件后解锁 [I] SPA!');
      return;
    }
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

    launchMissiles(mech, 10, true);
    deployFunnels(mech, 6, true);
    const tgt = getLockedEnemy();
    const baseYaw = tgt ? Math.atan2(tgt.x - mech.x, tgt.z - mech.z) : mech.aimYaw;
    for (let i = -2; i <= 2; i++) {
      fireMegaBeam(mech, baseYaw + i * 0.14, {
        dmg: 145, stagger: 16, width: 0.95,
        col: i % 2 === 0 ? [0.4, 2.3, 2.6] : [2.4, 0.35, 1.9],
        dur: 0.38, silent: i !== -2,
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
      for (const ms of missiles) {
        if (ms.team === 'enemy' && Math.hypot(ms.x - m.x, ms.z - m.z) < 6.5 + radBonus) { nearDanger = true; break; }
      }
    }
    if (!nearDanger) {
      for (const e of enemies) {
        if (!e.alive) continue;
        if ((e.telegraphT > 0 && e.telegraphT < 0.34) || e.sweepActiveT > 0 || (e.repulsorT > 0 && e.repulsorT < 0.35)) {
          nearDanger = true; break;
        }
      }
    }
    if (nearDanger) {
      evades++;
      slowMo = Math.max(slowMo, 0.45);
      chroma = Math.max(chroma, 0.72);
      m.boost = Math.min(m.maxBoost, m.boost + 45 + radBonus * 10);
      m.spa = Math.min(100, m.spa + 18);
      audio.newtypeEvade();
      addRing(m.x, m.y + 1.0, m.z, 0.8, 10.5, [0.45, 2.4, 2.5], 0.38);
      addPopup(m.x, m.y + 2.0, m.z, 'NEWTYPE EVADE!', '#6ef7ff', true);
    }
  }

  // ─── COMBAT STEP FUNCTIONS ─────────────────────────────────────────────────
  function stepPlayer(dt) {
    if (!player.alive) return;

    if (hintCooldown > 0) hintCooldown -= dt;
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

    // 0. GUARD & JUST GUARD (Unlocked via Arms!)
    if (input.guardPressed) {
      input.guardPressed = false;
      if (!playerStats.canGuard) {
        showLockHint('需拆装盾臂解锁 [H] 举盾弹反!');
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

    // 1. QUICK STEP (Unlocked via Legs!)
    if (input.dashQueued) {
      input.dashQueued = false;
      if (!playerStats.canDash) {
        showLockHint('需拆装推进腿部解锁 [Shift] 瞬步!');
      } else if (player.dashCd <= 0 && player.boost >= 18) {
        player.boost -= 18;
        player.dashT = 0.22;
        player.dashCd = 0.24;
        player.iframeT = 0.28;
        player.meleeT = 0;
        player.guarding = false;
        const dashYaw = iLen > 0 ? Math.atan2(ix, iz) : player.aimYaw;
        player.moveYaw = dashYaw;
        player.vx = Math.sin(dashYaw) * playerStats.dashSpd;
        player.vz = Math.cos(dashYaw) * playerStats.dashSpd;
        audio.boostDash();
        addShake(0.45, -Math.sin(dashYaw), -Math.cos(dashYaw));
        addRing(player.x, player.y + 0.4, player.z, 0.5, 4.8, [0.35, 2.0, 2.5], 0.25);
        spawnDust(player.x, 0.3, player.z, -player.vx, -player.vz, 5, true);
        spawnGhost(player, [0.22, 0.92, 1.0]);
        checkJustEvade(player);
      }
    }

    // 2. MELEE (K)
    if (input.meleeQueued) {
      input.meleeQueued = false;
      if (player.meleeT <= 0.05 && !player.guarding) triggerMelee(player);
    }

    // 3. BACKPACK TACTICAL SKILL (U)
    if (input.funnelQueued) {
      input.funnelQueued = false;
      triggerBackpackSkill(player);
    }

    // 4. SPA FULL BURST (I)
    if (input.spaQueued) {
      input.spaQueued = false;
      triggerSpa(player);
    }

    // 5. PRIMARY WEAPON (J) & CHARGED ATTACK (Hold J)
    const canCharge = playerStats.chargeMode !== 'none';
    if (input.fireHeld && player.meleeT <= 0 && !player.guarding) {
      const wantShot = (input.chargeT === 0 || !canCharge || input.chargeT < 0.34);
      if (wantShot && player.fireCd <= 0 && player.reloadT <= 0) {
        player.aimYaw = targetAimYaw;
        const burst = playerStats.wpnBurst || 1;
        for (let b = 0; b < burst; b++) {
          const offset = burst === 1 ? (Math.random() - 0.5) * 0.025 : (b - (burst - 1) * 0.5) * 0.11;
          fireBeam(player, targetAimYaw + offset, {
            dmg: playerStats.wpnDmg,
            speed: playerStats.wpnSpeed,
            stagger: playerStats.wpnStagger,
            col: playerStats.wpnCol,
            silent: b > 0,
          });
        }
        player.fireCd = playerStats.wpnFireCd;
        player.ammo--;
        if (player.ammo <= 0) player.reloadT = 1.05;
      }
      if (canCharge) input.chargeT += dt;
    } else {
      if (canCharge && input.chargeT >= 0.45 && !player.guarding) {
        player.aimYaw = targetAimYaw;
        const cm = playerStats.chargeMode;
        if (cm === 'fan') {
          for (let i = -2; i <= 2; i++) {
            fireBeam(player, targetAimYaw + i * 0.12, {
              dmg: Math.round(playerStats.chargeDmg * 0.45),
              speed: 86, width: 0.52, stagger: 14, col: playerStats.wpnCol, silent: i !== -2,
            });
          }
          audio.megaBeam();
        } else if (cm === 'mega') {
          fireMegaBeam(player, targetAimYaw, {
            dmg: playerStats.chargeDmg, stagger: 36, width: playerStats.chargeWidth, col: playerStats.wpnCol,
          });
        } else if (cm === 'tri_mega') {
          for (let i = -1; i <= 1; i++) {
            fireMegaBeam(player, targetAimYaw + i * 0.14, {
              dmg: playerStats.chargeDmg, stagger: 26, width: playerStats.chargeWidth * 0.9, col: playerStats.wpnCol, silent: i !== -1,
            });
          }
        } else if (cm === 'penta_mega') {
          for (let i = -2; i <= 2; i++) {
            fireMegaBeam(player, targetAimYaw + i * 0.13, {
              dmg: playerStats.chargeDmg, stagger: 22, width: playerStats.chargeWidth * 0.9, col: playerStats.wpnCol, silent: i !== -2,
            });
          }
        }
      }
      input.chargeT = 0;
    }

    // 6. MOVEMENT & AERIAL HOVER PHYSICS (Driven by equipped Legs + Backpack + Overload!)
    if (input.hover && !playerStats.canHover) {
      showLockHint('需拆装推进腿或背包解锁 [Space] 腾空!');
    }
    const hovering = playerStats.canHover && input.hover && player.boost > 4;
    if (hovering) player.boost = Math.max(0, player.boost - 24 * dt);
    else if (player.dashT <= 0 && !player.guarding) {
      player.boost = Math.min(player.maxBoost, player.boost + playerStats.boostRegen * dt);
    }

    const guardMoveScale = player.guarding ? 0.52 : 1.0;
    const baseAccel = (player.dashT > 0 ? 75 : hovering ? 135 : 152) * playerStats.speedMul * guardMoveScale;
    const drag = player.dashT > 0 ? 2.5 : player.guarding ? 6.5 : 4.5;
    if (player.meleeT <= 0) {
      player.vx += ix * baseAccel * dt;
      player.vz += iz * baseAccel * dt;
    }
    const damp = Math.exp(-drag * dt);
    player.vx *= damp;
    player.vz *= damp;

    const targetY = hovering ? playerStats.hoverY : (player.dashT > 0 ? 1.8 : 0.92 + (playerStats.canDash ? Math.sin(time * 5.2) * 0.14 : 0));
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

    const fwdDot = (player.vx * Math.sin(player.moveYaw) + player.vz * Math.cos(player.moveYaw)) / 32;
    const aimFwdDot = (player.vx * Math.sin(player.aimYaw) + player.vz * Math.cos(player.aimYaw)) / 30;
    const latDot = (player.vx * Math.cos(player.aimYaw) - player.vz * Math.sin(player.aimYaw)) / 30;
    player.aimFwdDot = aimFwdDot;
    player.aimLatDot = latDot;
    const dashBankBoost = player.dashT > 0 ? 1.45 : 1.0;
    player.bank += (clamp(-latDot * 0.56 * dashBankBoost, -0.68, 0.68) - player.bank) * Math.min(1, dt * 13);
    // Forward thrust leans forward (+pitch), reverse retreat leans backward (-pitch) for authentic flight feel!
    const wantPitch = (locked ? aimFwdDot * 0.44 : fwdDot * 0.42) + (player.meleeT > 0 ? 0.34 : 0);
    player.pitch += (clamp(wantPitch, -0.38, 0.56) - player.pitch) * Math.min(1, dt * 13);
    const targetWing = hovering || player.dashT > 0 ? 1.15 : 0.30 + Math.min(0.55, spd / 42);
    player.wingOpen += (targetWing - player.wingOpen) * Math.min(1, dt * 11);
    const targetLeg = playerStats.canDash
      ? (locked && aimFwdDot < -0.18
          ? clamp(aimFwdDot * 0.65, -0.58, 0) // Reverse braking: legs kick forward!
          : clamp(spd / 28 + (hovering ? 0.35 : 0), 0, 0.92))
      : Math.sin(time * 10) * clamp(spd / 14, 0, 0.35);
    player.legSweep += (targetLeg - player.legSweep) * Math.min(1, dt * 11);

    player.prevX = player.x; player.prevZ = player.z;
    player.x = clamp(player.x + player.vx * dt, -arenaHalfX, arenaHalfX);
    player.z = clamp(player.z + player.vz * dt, -arenaHalfZ, arenaHalfZ);
    resolveRockCollisions(player);

    if (spd > 10 && player.y < 2.6 && playerStats.canDash) {
      const rx = Math.cos(player.moveYaw) * 0.65, rz = -Math.sin(player.moveYaw) * 0.65;
      const str = player.dashT > 0 ? 0.55 : 0.28;
      engine.stampDriftLine(player.prevX - rx, player.prevZ - rz, player.x - rx, player.z - rz, 3.4, str);
      engine.stampDriftLine(player.prevX + rx, player.prevZ + rz, player.x + rx, player.z + rz, 3.4, str);
      player.trackTimer -= dt;
      if (player.trackTimer <= 0) {
        player.trackTimer = player.dashT > 0 ? 0.025 : 0.065;
        spawnDust(player.x - Math.sin(player.moveYaw) * 1.4, 0.35, player.z - Math.cos(player.moveYaw) * 1.4, -player.vx, -player.vz, player.dashT > 0 ? 2 : 1, true);
      }
    }

    if (playerStats.canDash) {
      const backX = player.x - Math.sin(player.aimYaw) * 1.1;
      const backZ = player.z - Math.cos(player.aimYaw) * 1.1;
      player.thrusterTrail.push({ x: backX, y: player.y + 1.0, z: backZ, w: player.dashT > 0 ? 0.72 : 0.36 });
      if (player.thrusterTrail.length > 16) player.thrusterTrail.shift();
    } else {
      player.thrusterTrail.length = 0;
    }

    if (player.dashT > 0 && Math.random() < 0.55) spawnGhost(player, [0.22, 0.92, 1.0]);
    audio.setThruster(playerStats.canDash ? clamp(spd / 45 + (hovering ? 0.45 : 0), 0, 1) : 0.05);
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
      if (e.muzzleT > 0) e.muzzleT = Math.max(0, e.muzzleT - dt);
      if (e.recoilT > 0) e.recoilT = Math.max(0, e.recoilT - dt);
      if (e.brokenT > 0) {
        e.brokenT -= dt;
        if (e.brokenT <= 0) e.stagger = 0;
      } else if (e.stagger > 0) {
        e.stagger = Math.max(0, e.stagger - 4.0 * dt);
      }

      // ─── MA WING POD SUB-TURRET ───
      if (e.kind === 'ma_pod') {
        const ma = e.parentBoss;
        if (!ma || !ma.alive) { e.alive = false; continue; }
        const cx = Math.cos(ma.aimYaw), sx = Math.sin(ma.aimYaw);
        e.x = ma.x + cx * e.podSide * 4.55 - sx * 0.25;
        e.z = ma.z - sx * e.podSide * 4.55 - cx * 0.25;
        e.y = ma.y + 0.55;
        e.vx = ma.vx; e.vz = ma.vz;
        if (player.alive && ma.brokenT <= 0 && ma.sweepActiveT <= 0) {
          const aim = Math.atan2(player.x - e.x, player.z - e.z);
          e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * 5.2));
          if (e.fireCd <= 0 && Math.hypot(player.x - e.x, player.z - e.z) < 62) {
            const fx = Math.sin(e.aimYaw), fz = Math.cos(e.aimYaw);
            fireBeam(e, e.aimYaw - 0.04, { mx: e.x + fx * 2.4, my: e.y + 0.1, mz: e.z + fz * 2.4, speed: 44, dmg: 32, width: 0.46, col: [2.5, 0.55, 0.18] });
            fireBeam(e, e.aimYaw + 0.04, { mx: e.x + fx * 2.4, my: e.y + 0.1, mz: e.z + fz * 2.4, speed: 44, dmg: 32, width: 0.46, col: [2.5, 0.55, 0.18] });
            e.fireCd = (ma.phase === 2 ? 1.55 : 2.15) + Math.random() * 0.4;
          }
        } else {
          e.aimYaw = ma.aimYaw;
        }
        continue;
      }

      // ─── COLOSSAL MA BOSS (`MA-09 ECLIPSE`) ───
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
              e.sweepActiveT = e.sweepDur;
              e.sweepCurYaw = e.sweepStartYaw;
              e.sweepDodged = false;
              audio.megaBeam();
              addShake(1.4);
            }
          } else if (e.sweepActiveT > 0) {
            e.sweepActiveT -= dt;
            const u = 1 - Math.max(0, e.sweepActiveT) / e.sweepDur;
            e.sweepCurYaw = wrapAngle(e.sweepStartYaw + e.sweepDir * e.sweepSpan * u);
            e.aimYaw = e.sweepCurYaw;
            const fx = Math.sin(e.sweepCurYaw), fz = Math.cos(e.sweepCurYaw);
            const sx0 = e.x + fx * 4.2, sz0 = e.z + fz * 4.2;
            const sx1 = sx0 + fx * 54, sz1 = sz0 + fz * 54;
            if (Math.random() < 0.45) engine.stampDriftLine(sx0 + fx * 10, sz0 + fz * 10, sx1, sz1, 5.2, 0.26, true);

            const wx = player.x - sx0, wz = player.z - sz0;
            const proj = clamp(wx * fx + wz * fz, 0, 54);
            const cx = sx0 + fx * proj, cz = sz0 + fz * proj;
            if (Math.hypot(player.x - cx, player.z - cz) <= player.radius + 1.45) {
              if (player.y > 3.1) {
                if (!e.sweepDodged) {
                  e.sweepDodged = true;
                  player.spa = Math.min(100, player.spa + 14);
                  addPopup(player.x, player.y + 1.6, player.z, 'AERIAL CLEAR! +SPA', '#6ef7ff', true);
                }
              } else if (player.iframeT <= 0) {
                const gRes = tryGuardHit(player, e, 145, player.x, player.y + 1.1, player.z, { isBeamSweep: true, iframeDur: 0.65 });
                if (gRes === 'none') {
                  damageMech(player, 120, e, { kx: fx * 26, kz: fz * 26, launchY: 7 });
                  player.iframeT = Math.max(player.iframeT, 0.45);
                  spawnSparks(player.x, player.y + 1.1, player.z, 18, [2.6, 0.55, 0.18], 24);
                }
              }
            }
          } else if (e.repulsorT > 0) {
            e.repulsorT -= dt;
            if (e.repulsorT <= 0) {
              audio.explosion(true);
              addShake(1.7);
              addRing(e.x, 0.6, e.z, 3.0, 15.5, [2.6, 0.5, 0.18], 0.45);
              const d = Math.hypot(player.x - e.x, player.z - e.z);
              if (d < 15.0 && player.y < 4.4) {
                const gRes = tryGuardHit(player, e, 130, player.x, player.y + 1.0, player.z, { isMegaBeam: true, iframeDur: 0.45 });
                if (gRes === 'none') {
                  damageMech(player, 110, e, { kx: ((player.x - e.x) / Math.max(0.1, d)) * 34, kz: ((player.z - e.z) / Math.max(0.1, d)) * 34, launchY: 9 });
                }
              }
            }
          } else {
            e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * 2.2));
            e.aiTimer -= dt;
            if (e.aiTimer <= 0) { e.aiTimer = 2.6 + Math.random() * 1.4; e.aiStrafe = -e.aiStrafe; }
            const radPush = dist > 30 ? 1 : dist < 19 ? -0.7 : 0;
            const acc = e.phase === 2 ? 26 : 19;
            e.vx += (Math.sin(aim) * radPush + Math.cos(aim) * e.aiStrafe * 0.75) * acc * dt;
            e.vz += (Math.cos(aim) * radPush - Math.sin(aim) * e.aiStrafe * 0.75) * acc * dt;

            if (e.phase === 2 && dist < 13.5 && e.repulsorCd <= 0) {
              e.repulsorT = 0.85; e.repulsorCd = 6.2;
              audio.warnBeep();
              addPopup(e.x, e.y + 3.0, e.z, 'REPULSOR PULSE! [H / SHIFT]', '#ff8444', true);
            } else if (e.fireCd <= 0) {
              if (Math.random() < 0.52) {
                e.sweepDir = Math.random() < 0.5 ? 1 : -1;
                e.sweepSpan = e.phase === 2 ? 2.55 : 2.15;
                e.sweepDur = e.phase === 2 ? 1.55 : 1.85;
                e.sweepStartYaw = wrapAngle(aim - e.sweepDir * e.sweepSpan * 0.52);
                e.sweepTelegraphT = 1.05;
                audio.warnBeep();
                addPopup(e.x, e.y + 3.2, e.z, 'SWEEP LASER! [SPACE 腾空 / H 弹反]', '#ff5838', true);
                e.fireCd = e.phase === 2 ? 4.4 : 5.4;
              } else {
                const fanN = e.phase === 2 ? 3 : 2;
                for (let k = -fanN; k <= fanN; k++) {
                  fireBeam(e, aim + k * 0.16, { mx: e.x + Math.sin(aim) * 4.0, my: e.y - 0.3, mz: e.z + Math.cos(aim) * 4.0, speed: 42, dmg: 42, width: 0.55, col: [2.6, 0.45, 0.16] });
                }
                e.fireCd = e.phase === 2 ? 1.9 : 2.5;
              }
            }
            if (e.funnelCd <= 0) {
              e.funnelCd = e.phase === 2 ? 5.2 : 6.8;
              launchMissiles(e, e.phase === 2 ? 8 : 6, false);
            }
          }
        }
        const damp = Math.exp(-3.0 * dt);
        e.vx *= damp; e.vz *= damp;
        e.x = clamp(e.x + e.vx * dt, -arenaHalfX + 5, arenaHalfX - 5);
        e.z = clamp(e.z + e.vz * dt, -arenaHalfZ + 5, arenaHalfZ - 5);
        e.moveYaw = e.aimYaw;
        e.bank = clamp(-(e.vx * Math.cos(e.aimYaw) - e.vz * Math.sin(e.aimYaw)) * 0.015, -0.18, 0.18);
        e.pitch = e.brokenT > 0 ? -0.22 : 0.05;
        continue;
      }

      // ─── NORMAL & ACE MS ENEMIES (With Broken-Part Weakening!) ───
      const isBoss = e.kind === 'boss';
      const isSniper = e.kind === 'sniper';
      const isAce = e.kind === 'gundam' || e.kind === 'ally';
      const floorY = isBoss ? 1.2 : 0.9;
      if (e.y > floorY || e.vy > 0) {
        e.vy -= 36 * dt;
        e.y += e.vy * dt;
        if (e.y < floorY) {
          e.y = floorY;
          if (e.vy < -7) { spawnDust(e.x, 0.3, e.z, 0, 0, 5, true); engine.stampScorchBlast(e.x, e.z, 1.5, 0.35); }
          e.vy = 0;
        }
      }

      const legMul = e.brokenParts.legs ? 0.52 : 1.0;
      const wpnCdMul = (e.brokenParts.weapon ? 1.7 : 1.0) * (e.fireSlow || 1.0);
      const dmgMul = e.brokenParts.arms ? 0.72 : 1.0;
      const accSpread = e.brokenParts.head ? 0.24 : 0.08;

      if (player.alive && e.stunT <= 0 && e.brokenT <= 0) {
        const dx = player.x - e.x, dz = player.z - e.z;
        const dist = Math.hypot(dx, dz) || 1;
        const aim = Math.atan2(dx, dz);

        if (e.telegraphT > 0) {
          e.telegraphT -= dt;
          if (e.telegraphT > 0.25) e.telegraphYaw = wrapAngle(e.telegraphYaw + wrapAngle(aim - e.telegraphYaw) * Math.min(1, dt * 4.2));
          e.aimYaw = e.telegraphYaw;
          if (e.telegraphT <= 0) {
            fireMegaBeam(e, e.telegraphYaw, {
              dmg: Math.round((isBoss ? 130 : isAce ? 105 : 90) * dmgMul),
              width: isBoss ? 1.65 : 1.0,
              col: isBoss ? [2.6, 0.55, 0.18] : isAce ? [0.45, 2.2, 2.6] : [2.5, 0.22, 0.65],
              dur: 0.35,
            });
          }
        } else {
          e.aimYaw = wrapAngle(e.aimYaw + wrapAngle(aim - e.aimYaw) * Math.min(1, dt * (isBoss || isAce ? 6.5 : 4.5)));
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiTimer = (isBoss || isAce ? 1.15 : 1.85) + Math.random() * 1.2;
            e.aiStrafe = -e.aiStrafe;
            if ((isBoss || isAce) && !e.brokenParts.backpack && Math.random() < 0.55) {
              const dashA = aim + e.aiStrafe * 1.2;
              e.vx += Math.sin(dashA) * 34 * legMul;
              e.vz += Math.cos(dashA) * 34 * legMul;
              spawnGhost(e, isBoss ? [1.0, 0.22, 0.18] : [0.22, 0.92, 1.0]);
              spawnDust(e.x, 0.3, e.z, -e.vx, -e.vz, 4, true);
            }
          }

          const prefer = isSniper ? 32 : isBoss || isAce ? 21 : 22;
          const radPush = dist > prefer + 4 ? 1 : dist < prefer - 5 ? -0.85 : 0;
          const spdAcc = (isBoss ? 54 : isAce ? 48 : isSniper ? 30 : 34) * legMul;
          e.vx += (Math.sin(aim) * radPush + Math.cos(aim) * e.aiStrafe * 0.85) * spdAcc * dt;
          e.vz += (Math.cos(aim) * radPush - Math.sin(aim) * e.aiStrafe * 0.85) * spdAcc * dt;

          if (e.fireCd <= 0 && dist < 52) {
            if (isSniper) {
              e.telegraphMax = 0.9; e.telegraphT = 0.9; e.telegraphYaw = aim;
              audio.warnBeep();
              e.fireCd = (3.6 + Math.random() * 1.0) * wpnCdMul;
            } else if (isBoss) {
              if (Math.random() < 0.35 && !e.brokenParts.weapon) {
                e.telegraphMax = 0.92; e.telegraphT = 0.92; e.telegraphYaw = aim;
                audio.warnBeep();
                e.fireCd = 2.7 * wpnCdMul;
              } else {
                fireBeam(e, aim - 0.09, { speed: 44, dmg: Math.round(36 * dmgMul), col: [2.4, 0.65, 0.22], width: 0.42 });
                fireBeam(e, aim + 0.09, { speed: 44, dmg: Math.round(36 * dmgMul), col: [2.4, 0.65, 0.22], width: 0.42 });
                e.fireCd = 1.3 * wpnCdMul;
              }
            } else if (isAce) {
              if (Math.random() < 0.28 && !e.brokenParts.weapon) {
                e.telegraphMax = 0.9; e.telegraphT = 0.9; e.telegraphYaw = aim;
                audio.warnBeep();
                e.fireCd = 2.8 * wpnCdMul;
              } else {
                fireBeam(e, aim + (Math.random() - 0.5) * accSpread, {
                  speed: 48, dmg: Math.round(32 * dmgMul),
                  col: e.kind === 'gundam' ? [0.45, 2.2, 2.6] : [2.4, 1.1, 0.32], width: 0.38,
                });
                e.fireCd = 1.15 * wpnCdMul;
              }
            } else {
              // Zaku II (Stage 1 lone Zaku is tuned nicely for Scrap-00 1v1 duel!)
              fireBeam(e, aim + (Math.random() - 0.5) * (accSpread + 0.08), {
                speed: e.fireSlow > 1.2 ? 32 : 38,
                dmg: Math.round(24 * dmgMul),
                col: [2.3, 0.95, 0.25],
              });
              e.fireCd = (1.6 + Math.random() * 0.8) * wpnCdMul;
            }
          }
          if ((isBoss || isAce) && !e.brokenParts.backpack && e.funnelCd <= 0 && dist < 52) {
            e.funnelCd = isBoss ? 5.6 : 6.4;
            launchMissiles(e, isBoss ? 4 : 3, false);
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
      e.wingOpen = (isBoss || isAce) ? 0.55 + Math.min(0.4, spd / 40) : 0.2;
      if (spd > 11) engine.stampDriftLine(e.prevX, e.prevZ, e.x, e.z, 2.8, 0.22);
      if (isBoss || isAce) {
        e.thrusterTrail.push({ x: e.x - Math.sin(e.aimYaw) * 1.4, y: e.y + 1.2, z: e.z - Math.cos(e.aimYaw) * 1.4, w: 0.42 });
        if (e.thrusterTrail.length > 10) e.thrusterTrail.shift();
      }
    }

    // All enemies defeated -> Enter Post-Map Live 3D Scrap Hangar!
    if (!anyAlive && mode === 'combat' && player.alive) {
      openPostSectorHangar();
    }
  }

  function stepProjectilesAndFunnels(dt) {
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
      const targets = p.team === 'player' ? enemies : [player];
      let hit = false;
      for (const t of targets) {
        if (!t || !t.alive) continue;
        if (Math.hypot(t.x - p.x, t.z - p.z) <= t.radius + 0.65 && Math.abs(t.y + 1.0 - p.y) < 4.5) {
          const gRes = tryGuardHit(t, p.owner, p.dmg, p.x, p.y, p.z, { iframeDur: 0.25 });
          if (gRes === 'none') {
            const sp = Math.hypot(p.vx, p.vz) || 1;
            damageMech(t, p.dmg, p.owner, {
              kx: (p.vx / sp) * 7, kz: (p.vz / sp) * 7,
              staggerDmg: p.stagger,
              partBreakBonus: p.partBreakBonus ?? 1.0,
            });
            spawnSparks(p.x, p.y, p.z, 8, p.col, 16);
            if (p.owner === player) audio.hitImpact(false);
          }
          hit = true;
          break;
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
      } else {
        m.vy -= 9 * dt;
      }
      m.x += m.vx * dt; m.y = Math.max(0.5, m.y + m.vy * dt); m.z += m.vz * dt;
      m.trail.push({ x: m.x, y: m.y, z: m.z });
      if (m.trail.length > 20) m.trail.shift();

      if (m.life <= 0) { spawnExplosion(m.x, m.y, m.z, false); missiles.splice(i, 1); continue; }
      const targets = m.team === 'player' ? enemies : [player];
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
          hit = true;
          break;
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
          megaBeams.push({ x0: f.x, y0: f.y, z0: f.z, x1: t.x, y1: t.y + 1.1, z1: t.z, width: 0.42, col: [0.35, 2.35, 2.6], life: 0.16, maxLife: 0.16 });
          audio.beam(1.38, 0.06);
          damageMech(t, 46, f.owner, { staggerDmg: 7 });
          spawnSparks(t.x, t.y + 1.1, t.z, 6, [0.4, 2.2, 2.5], 15);
        }
      } else {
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
      em.x += (em.vx + Math.sin(time * 1.4 + em.phase) * 0.9) * dt;
      em.y += em.vy * dt;
      em.z += (em.vz + Math.cos(time * 1.1 + em.phase) * 0.6) * dt;
      if (em.y > 16 || em.x > 62) {
        em.x = -58 + Math.random() * 90; em.y = 0.4 + Math.random() * 2.0; em.z = (Math.random() - 0.5) * 84;
      }
    }
  }

  function stepCamera(rawDt) {
    const aspect = input.viewW / Math.max(1, input.viewH);
    // Live Heroic Medium-Wide Atmospheric Orbit Camera in Title / Hangar / Codex!
    // Pulled back so sharp real-scale silhouettes, wings & night lighting look sleek and cinematic!
    if (mode === 'title' || mode === 'hangar' || mode === 'codex' || mode === 'sector_select' || mode === 'victory') {
      cam.orbitAngle += rawDt * 0.42;
      const dist = mode === 'title' ? 18.2 : mode === 'hangar' ? 16.0 : 15.8;
      const height = mode === 'title' ? 11.4 : 9.6;
      const lookOffX = mode === 'codex' ? -3.8 : 0; // Center in Hangar, open left 44% in Archive!
      const px = player ? player.x : 0;
      const pz = player ? player.z : 0;
      cam.pos = [px + Math.sin(cam.orbitAngle) * dist, height, pz + Math.cos(cam.orbitAngle) * dist];
      mat4Perspective(projMat, (40 * Math.PI) / 180, aspect, 0.5, 220.0);
      mat4LookAt(viewMat, cam.pos[0], cam.pos[1], cam.pos[2], px + lookOffX, 1.85, pz, 0, 1, 0);
      mat4Multiply(vpMat, projMat, viewMat);
      mat4Invert(invVPMat, vpMat);
      return;
    }

    let tx = 0, tz = 0;
    if (!cam.lockedCenter && player.alive) {
      const locked = getLockedEnemy();
      if (locked) { tx = player.x * 0.65 + locked.x * 0.35; tz = player.z * 0.65 + locked.z * 0.35; }
      else { tx = player.x * 0.85; tz = player.z * 0.85; }
    }
    tx = clamp(tx, -28, 28); tz = clamp(tz, -18, 20);
    cam.x += (tx - cam.x) * Math.min(1, rawDt * 4.5);
    cam.z += (tz - cam.z) * Math.min(1, rawDt * 4.5);

    if (cam.shakeMag > 0.02) {
      cam.shakeX = (Math.random() - 0.5) * 2 * cam.shakeMag;
      cam.shakeZ = (Math.random() - 0.5) * 2 * cam.shakeMag;
      cam.shakeMag *= Math.exp(-15 * rawDt);
    } else {
      cam.shakeX = 0; cam.shakeZ = 0; cam.shakeMag = 0;
    }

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

    decalFadeTimer += dt0;
    if (decalFadeTimer > 0.12) { decalFadeTimer = 0; engine.fadeDecalEmbers(); }

    // Non-combat states: keep ambient embers, rings, and heroic mech idle breathing alive!
    if (mode !== 'combat') {
      time += dt0;
      audio.setThruster(0);
      if (player) {
        player.y = 0.96 + Math.sin(time * 2.6) * 0.10;
        player.wingOpen = 0.55 + Math.sin(time * 1.8) * 0.12;
        const odCount = SLOTS.filter((s) => player.equipped[s].tier >= 2).length;
        if (odCount >= 3 && Math.random() < 0.45) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.8 + Math.random() * 1.4;
          const isMA = PARTS_DB[player.equipped.backpack.id].meshId === 'ma';
          particles.push({
            kind: 'spark',
            x: player.x + Math.cos(a) * r,
            y: player.y + 0.2 + Math.random() * 1.4,
            z: player.z + Math.sin(a) * r,
            vx: Math.cos(a) * 1.2,
            vy: 3.5 + Math.random() * 3.5,
            vz: Math.sin(a) * 1.2,
            r: isMA ? 2.6 : 0.65,
            g: isMA ? 1.45 : 2.3,
            b: isMA ? 0.35 : 2.6,
            size: 0.24 + Math.random() * 0.24,
            grow: -0.25,
            life: 0.45 + Math.random() * 0.3,
            maxLife: 0.75,
          });
        }
      }
      stepEffects(dt0);
      stepCamera(dt0);
      return;
    }

    if (hitstop > 0) { hitstop -= dt0; stepCamera(dt0); return; }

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
    if (comboT > 0) { comboT -= dt0; if (comboT <= 0) combo = 0; }

    stepPlayer(dt);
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

    if (player && player.alive) {
      const bx = player.x - Math.sin(player.aimYaw) * 1.6;
      const bz = player.z - Math.cos(player.aimYaw) * 1.6;
      const boost = player.dashT > 0 ? 1.85 : mode !== 'combat' ? 1.45 : 1.15;
      const overloaded = playerStats && playerStats.overloaded;
      addL(bx, player.y + 0.9, bz, player.dashT > 0 ? 18 : 14, overloaded ? 1.0 : 0.28, overloaded ? 0.45 : 0.85, overloaded ? 0.22 : 1.0, boost);
      if (mode !== 'combat') {
        // Warm key rim spotlight in Hangar / Title showcase!
        addL(player.x + 4.5, player.y + 4.2, player.z + 5.0, 22, 0.72, 0.88, 1.0, 1.5);
        addL(player.x - 4.5, player.y + 2.2, player.z - 4.0, 18, 1.0, 0.52, 0.22, 1.1);
      }
      if (input.chargeT > 0.3) {
        addL(player.x + Math.sin(player.aimYaw) * 2.0, player.y + 1.2, player.z + Math.cos(player.aimYaw) * 2.0, 9, 1.0, 0.30, 0.88, 1.2);
      }
      if (player.guarding) {
        const isJG = player.justGuardT > 0;
        addL(player.x + Math.sin(player.aimYaw) * 1.8, player.y + 1.4, player.z + Math.cos(player.aimYaw) * 1.8, isJG ? 15 : 11, isJG ? 1.0 : 0.28, isJG ? 0.88 : 0.92, isJG ? 0.32 : 1.0, isJG ? 2.0 : 1.3);
      }
      if (player.muzzleT > 0) {
        addL(player.x + Math.sin(player.aimYaw) * 2.4, player.y + 1.2, player.z + Math.cos(player.aimYaw) * 2.4, 10, 1.0, 0.48, 0.92, 1.4);
      }
    }

    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.kind === 'boss' || e.kind === 'gundam' || e.kind === 'ally') {
        addL(e.x, e.y + 1.4, e.z, 13, e.kind === 'gundam' ? 0.25 : 1.0, e.kind === 'gundam' ? 0.85 : 0.32, e.kind === 'gundam' ? 1.0 : 0.16, 1.2);
      } else if (e.kind === 'ma_boss') {
        const pulse = 1.4 + Math.sin(time * (e.phase === 2 ? 12 : 5)) * 0.3;
        addL(e.x, e.y + 1.6, e.z, 26, 1.0, e.phase === 2 ? 0.48 : 0.30, 0.14, pulse * 1.35);
        if (e.sweepActiveT > 0) {
          const fx = Math.sin(e.sweepCurYaw), fz = Math.cos(e.sweepCurYaw);
          addL(e.x + fx * 18, 1.8, e.z + fz * 18, 22, 1.0, 0.42, 0.16, 2.2);
          addL(e.x + fx * 36, 1.8, e.z + fz * 36, 20, 1.0, 0.35, 0.12, 1.8);
        }
      }
    }
    for (const s of slashes) {
      const k = s.life / s.maxLife;
      addL(s.x, s.y + 0.5, s.z, s.heavy ? 18 : 13, 1.0, s.warm ? 0.48 : 0.25, s.warm ? 0.16 : 0.82, k * 2.4);
    }
    for (const b of megaBeams) {
      const k = b.life / b.maxLife;
      addL((b.x0 + b.x1) * 0.5, 1.5, (b.z0 + b.z1) * 0.5, 18, b.col[0] * 0.5, b.col[1] * 0.5, b.col[2] * 0.5, k * 1.8);
    }
    let fireC = 0;
    for (const p of particles) {
      if (p.kind !== 'fire' || fireC >= 6) continue;
      addL(p.x, p.y + 1.0, p.z, 16, 1.0, 0.55, 0.15, (p.life / p.maxLife) * 1.9);
      fireC++;
    }
    for (let i = 0; i < projectiles.length && lights.length < 22; i++) {
      const p = projectiles[i];
      addL(p.x, p.y, p.z, 8.5, p.col[0] * 0.45, p.col[1] * 0.45, p.col[2] * 0.45, 0.95);
    }
    engine.setLights(lights);
  }

  function drawColossalMABoss(ma) {
    const model = assets.maBoss;
    const outline = pixelateMode ? 0.065 : 0.036;
    const drawOpts = { flash: ma.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline };

    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, ma.x, ma.y, ma.z);
    mat4RotateY(mRoot, mRoot, ma.aimYaw);
    mat4RotateZ(mRoot, mRoot, ma.bank);
    mat4RotateX(mRoot, mRoot, ma.pitch);
    engine.drawMesh(model.hull, mRoot, drawOpts);

    const corePulse = 1.0 + Math.sin(time * (ma.brokenT > 0 ? 18 : ma.phase === 2 ? 10 : 4.5)) * 0.08;
    mat4Scale(mPart, mRoot, corePulse, corePulse, corePulse);
    engine.drawMesh(model.core, mPart, {
      tint: ma.brokenT > 0 ? [1.4, 1.4, 0.6] : ma.phase === 2 ? [1.35, 0.85, 0.45] : [1, 1, 1],
      flash: ma.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline: 0,
    });

    const clawAngles = [0.68, -0.68, Math.PI - 0.68, -Math.PI + 0.68];
    for (let i = 0; i < 4; i++) {
      mat4RotateY(mPart, mRoot, clawAngles[i]);
      mat4Translate(mPart, mPart, 0, -1.15, 2.35);
      mat4RotateX(mPart, mPart, Math.sin(time * 3.2 + i * 1.57) * 0.12 + (ma.brokenT > 0 ? 0.25 : 0));
      engine.drawMesh(model.clawLeg, mPart, drawOpts);
    }

    for (const [pod, podMesh, stumpMesh, side] of [
      [ma.podL, model.wingPodL, model.podStumpL, 1],
      [ma.podR, model.wingPodR, model.podStumpR, -1],
    ]) {
      mat4Translate(mPart, mRoot, side * 3.35, 0.55, -0.25);
      if (pod && pod.alive) {
        mat4RotateY(mPart, mPart, clamp(wrapAngle(pod.aimYaw - ma.aimYaw), -0.95, 0.95));
        engine.drawMesh(podMesh, mPart, { flash: pod.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline });
      } else {
        engine.drawMesh(stumpMesh, mPart, drawOpts);
      }
    }

    const jetLen = (ma.phase === 2 ? 2.9 : 2.1) * (0.88 + Math.random() * 0.24);
    for (const sx of [-0.85, 0.85]) {
      mat4Translate(mPart, mRoot, sx, -0.15, -3.85);
      mat4Scale(mPart, mPart, 2.4, 2.4, jetLen);
      engine.drawMesh(assets.thrusterRed, mPart, { flash: 0, alpha: 0.92, outline: 0 });
    }
  }

  // Resolve 5 modular slot models for Player (with live Hangar/Codex preview!) or Enemy!
  function resolveMechModels(m) {
    if (m.equipped) {
      const getModel = (slot) => {
        let partId = m.equipped[slot].id;
        if (m === player && previewPartId && PARTS_DB[previewPartId] && PARTS_DB[previewPartId].slot === slot) {
          partId = previewPartId;
        }
        const meshId = PARTS_DB[partId] ? PARTS_DB[partId].meshId : 'scrap';
        return assets[meshId] || assets.scrap;
      };
      // Torso visually upgrades from Scrap chassis to highest non-scrap armor aesthetic!
      const bpModel = getModel('backpack');
      const armsModel = getModel('arms');
      const legsModel = getModel('legs');
      const headModel = getModel('head');
      const wpnModel = getModel('weapon');
      const torsoModel = m.equipped.arms.id !== 'arms_scrap' ? armsModel
        : m.equipped.backpack.id !== 'bp_scrap' ? bpModel
        : m.equipped.legs.id !== 'legs_scrap' ? legsModel
        : assets.scrap;
      return { headModel, torsoModel, legsModel, bpModel, armsModel, wpnModel };
    }
    const base = assets[m.kind] || assets.zaku;
    return { headModel: base, torsoModel: base, legsModel: base, bpModel: base, armsModel: base, wpnModel: base };
  }

  // Real-Time Articulated Aureate Guardian (金翼机甲.glb) Renderer:
  // Independently drives Pelvis, L/R Legs+Boots, Torso+Backpack, Helmet, L/R Sunburst Wings,
  // Golden Halberd Weapon Arm (3-hit melee combo + beam recoil), and Sun-Guard Shield Arm!
  function drawGoldWingGLB(m, isGhost = false, ghostCol = null, ghostAlpha = 1) {
    const G = goldWingModel.groups;
    const glbScale = 0.72 * m.scale;
    const pbrOpts = isGhost
      ? { tint: ghostCol, alpha: ghostAlpha, flash: 0 }
      : { tint: [1, 1, 1], alpha: 1.0, flash: m.flashT > 0 ? 1.0 : 0.0 };

    const drawPivoted = (parent, px, py, pz, rx, ry, rz, bucket) => {
      if (!bucket) return;
      mat4Translate(mPart, parent, px, py, pz);
      if (ry) mat4RotateY(mPart, mPart, ry);
      if (rx) mat4RotateX(mPart, mPart, rx);
      if (rz) mat4RotateZ(mPart, mPart, rz);
      mat4Translate(mPart, mPart, -px, -py, -pz);
      engine.drawPBRMesh(bucket, mPart, pbrOpts);
    };

    engine.beginPBRMeshes();

    // Root transform anchored cleanly under feet (Y = m.y - 0.85 hover base so feet sit right at floor height!)
    const baseY = Math.max(0.05, m.y - 0.72);
    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, m.x, baseY, m.z);
    mat4RotateY(mRoot, mRoot, m.moveYaw);
    mat4RotateZ(mRoot, mRoot, m.bank);
    mat4RotateX(mRoot, mRoot, m.pitch);
    mat4Scale(mRoot, mRoot, glbScale, glbScale, glbScale);

    // 1. LOWER BODY: Pelvis + Dynamic Flight/Reverse-Brake Leg Sweep!
    engine.drawPBRMesh(G.pelvis, mRoot, pbrOpts);
    const legAngL = m.legSweep * 0.58 + Math.sin(time * 7.5) * 0.04;
    const legAngR = m.legSweep * 0.42 - Math.sin(time * 7.5) * 0.04;
    const legSplay = Math.abs(m.bank) * 0.18;
    drawPivoted(mRoot, -0.95, 1.32, 0.05, legAngL, 0, -legSplay, G.legL);
    drawPivoted(mRoot,  0.95, 1.32, 0.05, legAngR, 0,  legSplay, G.legR);

    // 2. UPPER BODY: Independent Target-Tracking Waist Twist + Melee Follow-Through!
    let meleeTorsoYaw = 0;
    let armPitch = 0, armYaw = 0, armRoll = 0;
    const recoil = (m.recoilT || 0) * 1.4;
    if (m.meleeT > 0) {
      const u = clamp(1 - m.meleeT / Math.max(0.01, m.meleeDur), 0, 1);
      // Smooth ease-out whip curve for crisp martial weight
      const ease = 1 - Math.pow(1 - u, 3);
      if (m.meleeStep === 0) {
        // Hit 1: Wide horizontal sweep (right-to-left)
        armYaw = -1.25 + ease * 2.55;
        armPitch = -0.78 + ease * 0.42;
        armRoll = 0.65 - ease * 0.35;
        meleeTorsoYaw = -0.45 + ease * 0.95;
      } else if (m.meleeStep === 1) {
        // Hit 2: Reverse backhand upward slash
        armYaw = 1.35 - ease * 2.65;
        armPitch = 0.25 - ease * 1.15;
        armRoll = -0.58 + ease * 0.45;
        meleeTorsoYaw = 0.50 - ease * 1.0;
      } else {
        // Hit 3: Heroic overhead slam finisher cleave!
        armPitch = -1.75 + ease * 2.55;
        armYaw = -0.35 + ease * 0.72;
        armRoll = 0.28 - ease * 0.52;
        meleeTorsoYaw = -0.25 + ease * 0.55;
      }
    } else if (recoil > 0.01 || (m === player && input.chargeT > 0.15)) {
      // Aiming / shooting poise with crisp recoil kick!
      armPitch = -0.82 - recoil * 0.32;
      armYaw = 0.14;
      armRoll = 0.12;
    }

    const torsoTwist = wrapAngle(m.aimYaw - m.moveYaw) + meleeTorsoYaw;
    mat4Translate(mTorso, mRoot, 0, 1.62, 0);
    mat4RotateY(mTorso, mTorso, torsoTwist);
    mat4Translate(mTorso, mTorso, 0, -1.62, 0);
    engine.drawPBRMesh(G.torso, mTorso, pbrOpts);

    // 3. HEAD: Subtle dynamic look-into-turn anticipation
    const headYaw = clamp(-meleeTorsoYaw * 0.45 - (m.aimLatDot || 0) * 0.18, -0.35, 0.35);
    const headPitch = clamp(-m.pitch * 0.35, -0.22, 0.22);
    drawPivoted(mTorso, 0, 2.72, 0.08, headPitch, headYaw, 0, G.head);

    // 4. SUNBURST GOLDEN WINGS: Dynamic Boost Flare + Alive Hover Flutter + Drift Roll!
    const wingFlare = 0.08 + m.wingOpen * 0.46 + Math.sin(time * 4.2) * 0.04;
    const driftWing = clamp((m.aimLatDot || 0) * 0.14, -0.18, 0.18);
    drawPivoted(mTorso, -0.68, 2.25, -0.65, 0.06 * m.wingOpen, -wingFlare,  wingFlare * 0.28 + driftWing, G.wingL);
    drawPivoted(mTorso,  0.68, 2.25, -0.65, 0.06 * m.wingOpen,  wingFlare, -wingFlare * 0.28 + driftWing, G.wingR);

    // 5. RIGHT WEAPON ARM + GOLDEN HALBERD (in GLB coords: -X side!)
    drawPivoted(mTorso, -1.25, 2.28, 0.15, armPitch, armYaw, armRoll, G.armWeapon);

    // 6. LEFT SHIELD ARM + SUN GUARD (+X side: snaps across chest during Just Guard!)
    const gp = m.guardPose || 0;
    const shYaw = -gp * 1.05 + Math.sin(time * 3.0) * 0.03;
    const shPitch = -gp * 0.58 - m.pitch * 0.18;
    const shRoll = gp * 0.42;
    drawPivoted(mTorso, 1.25, 2.28, 0.15, shPitch, shYaw, shRoll, G.armShield);

    // Restore standard mesh shader for Hex Beam Shield, Muzzle Flash, Thruster Cones & other units!
    engine.beginMeshes();

    if (!isGhost && gp > 0.08 && m === player) {
      const isJG = m.justGuardT > 0;
      const shScale = (gp * (isJG ? 1.48 : 1.24)) / glbScale;
      mat4Translate(mPart, mTorso, 0.0, 2.25, 2.25);
      mat4RotateZ(mPart, mPart, time * (isJG ? 4.5 : 1.1));
      mat4Scale(mPart, mPart, shScale, shScale, shScale);
      engine.drawMesh(assets.beamShield, mPart, {
        tint: isJG ? [2.2, 1.9, 0.45] : [0.45, 1.85, 1.15],
        alpha: (isJG ? 0.88 : 0.54) * gp,
        outline: 0, doubleSided: true,
      });
    }

    if (!isGhost && m.muzzleT > 0 && m.meleeT <= 0) {
      const ms = (m.muzzleT / 0.085) * 1.65;
      mat4Translate(mPart, mTorso, -1.85, 2.45, 2.35);
      mat4RotateZ(mPart, mPart, time * 24);
      mat4Scale(mPart, mPart, ms, ms, ms);
      engine.drawMesh(assets.muzzleFlash, mPart, {
        tint: [1.4, 1.15, 0.45],
        alpha: 0.92, outline: 0, doubleSided: true,
      });
    }

    // Twin Backpack Thruster Exhaust Cones mounted directly behind Backpack | wing mount!
    if (!isGhost) {
      const spd = Math.hypot(m.vx, m.vz);
      const jetLen = (m.dashT > 0 ? 3.2 : 1.05 + Math.min(1.4, spd / 28)) * (0.86 + Math.random() * 0.28);
      const jetW = m.dashT > 0 ? 1.55 : 1.05;
      const coneMesh = m.dashT > 0 ? assets.thrusterAmber : assets.thrusterCyan;
      for (const sx of [-0.36, 0.36]) {
        mat4Translate(mPart, mTorso, sx, 2.02, -1.08);
        mat4RotateX(mPart, mPart, -0.26);
        mat4Scale(mPart, mPart, jetW, jetW, jetLen);
        engine.drawMesh(coneMesh, mPart, { flash: 0, alpha: 0.92, outline: 0 });
      }
    }
  }

  function drawArticulatedMech(m, isGhost = false, ghostCol = null, ghostAlpha = 1) {
    if (m.kind === 'ma_boss') { if (!isGhost) drawColossalMABoss(m); return; }
    if (m.kind === 'ma_pod') return;
    if ((m === player || (isGhost && m.team === 'player')) && goldWingModel && useGoldWingGLB) {
      drawGoldWingGLB(m, isGhost, ghostCol, ghostAlpha);
      return;
    }

    const { headModel, torsoModel, legsModel, bpModel, armsModel, wpnModel } = resolveMechModels(m);
    const bp = m.brokenParts || {};
    const outline = isGhost ? 0 : (pixelateMode ? 0.055 : 0.032);
    const drawOpts = isGhost
      ? { tint: ghostCol, alpha: ghostAlpha, outline: 0 }
      : { flash: m.flashT > 0 ? 1.0 : 0.0, alpha: 1.0, outline };

    mat4Identity(mRoot);
    mat4Translate(mRoot, mRoot, m.x, m.y + 1.44 * m.scale, m.z);
    mat4RotateY(mRoot, mRoot, m.moveYaw);
    mat4RotateZ(mRoot, mRoot, m.bank);
    mat4RotateX(mRoot, mRoot, m.pitch);
    mat4Scale(mRoot, mRoot, m.scale, m.scale, m.scale);

    // 1. LEGS SLOT (Lower Waist + Long 5.5-Head Articulated 2-Segment Thighs & Shins!)
    engine.drawMesh(legsModel.lower, mRoot, drawOpts);
    const swingL = -m.legSweep * 0.62 + Math.sin(time * 8) * 0.04;
    const swingR = -m.legSweep * 0.40 - Math.sin(time * 8) * 0.04;
    const kneeL = 0.24 + Math.abs(m.legSweep) * 0.55;
    const kneeR = 0.16 + Math.abs(m.legSweep) * 0.42;

    mat4Translate(mPart, mRoot, 0.22, -0.06, 0);
    mat4RotateX(mPart, mPart, swingL);
    engine.drawMesh(legsModel.thighL, mPart, drawOpts);
    if (!bp.legs) {
      mat4Translate(mPart, mPart, 0, -0.62, 0);
      mat4RotateX(mPart, mPart, kneeL);
      engine.drawMesh(legsModel.shinL, mPart, drawOpts);
    }

    mat4Translate(mPart, mRoot, -0.22, -0.06, 0);
    mat4RotateX(mPart, mPart, swingR);
    engine.drawMesh(legsModel.thighR, mPart, drawOpts);
    mat4Translate(mPart, mPart, 0, -0.62, 0);
    mat4RotateX(mPart, mPart, kneeR);
    engine.drawMesh(legsModel.shinR, mPart, drawOpts);

    // 2. CORE TORSO + INDEPENDENT REAL-SCALE HEAD SLOT
    const torsoTwist = wrapAngle(m.aimYaw - m.moveYaw);
    mat4RotateY(mTorso, mRoot, torsoTwist);
    engine.drawMesh(torsoModel.torso, mTorso, drawOpts);
    if (!bp.head) {
      engine.drawMesh(headModel.head, mTorso, drawOpts);
    }

    // 3. BACKPACK SLOT (Backpack + Wide-Span Swept Wings / Over-the-Shoulder MA Pods!)
    if (!bp.backpack) {
      engine.drawMesh(bpModel.backpack, mTorso, drawOpts);
      const wingAngle = m.wingOpen * 0.52;
      mat4Translate(mPart, mTorso, 0.34, 0.68, -0.38);
      mat4RotateY(mPart, mPart, -wingAngle * 0.45);
      mat4RotateZ(mPart, mPart, wingAngle * 0.35);
      engine.drawMesh(bpModel.wingL, mPart, drawOpts);

      mat4Translate(mPart, mTorso, -0.34, 0.68, -0.38);
      mat4RotateY(mPart, mPart, wingAngle * 0.45);
      mat4RotateZ(mPart, mPart, -wingAngle * 0.35);
      engine.drawMesh(bpModel.wingR, mPart, drawOpts);
    }

    // 4. ARMS SLOT (Left Shield Arm + Optional 3D Hex Beam Shield)
    const gp = m.guardPose || 0;
    mat4Translate(mPart, mTorso, 0.68, 0.76, 0);
    mat4RotateY(mPart, mPart, 0.20 - gp * 0.88);
    mat4RotateX(mPart, mPart, -gp * 0.38);
    engine.drawMesh(armsModel.shoulderL, mPart, drawOpts);
    if (!bp.arms) {
      mat4Translate(mPart, mPart, 0.08, -0.38, 0.02);
      mat4RotateX(mPart, mPart, -0.18 - gp * 0.42);
      mat4RotateY(mPart, mPart, -gp * 0.32);
      engine.drawMesh(armsModel.forearmL, mPart, drawOpts);
    }

    if (!isGhost && gp > 0.08 && m === player) {
      const isJG = m.justGuardT > 0;
      const shScale = gp * (isJG ? 1.24 : 1.05);
      mat4Translate(mPart, mTorso, 0.0, 0.56, 1.45);
      mat4RotateZ(mPart, mPart, time * (isJG ? 4.5 : 1.1));
      mat4Scale(mPart, mPart, shScale, shScale, shScale);
      engine.drawMesh(assets.beamShield, mPart, {
        tint: isJG ? [2.1, 1.85, 0.45] : playerStats.beamShield ? [0.45, 1.35, 1.85] : [1.0, 0.65, 0.25],
        alpha: (isJG ? 0.85 : 0.52) * gp,
        outline: 0, doubleSided: true,
      });
    }

    // 5. RIGHT ARM + INDEPENDENT REAL-SCALE WEAPON SLOT + MUZZLE FLASH + SABER!
    let armYaw = 0, armPitch = 0;
    const recoil = (m.recoilT || 0) * 1.4;
    if (m.meleeT > 0) {
      const u = 1 - m.meleeT / Math.max(0.01, m.meleeDur);
      const dir = m.meleeStep === 1 ? -1 : 1;
      armYaw = (-1.5 + u * 3.1) * dir;
      armPitch = -0.35 + u * 0.5;
    }
    mat4Translate(mPart, mTorso, -0.68, 0.76, -recoil * 0.14);
    mat4RotateY(mPart, mPart, armYaw);
    mat4RotateX(mPart, mPart, armPitch - recoil * 0.25);
    engine.drawMesh(armsModel.shoulderR, mPart, drawOpts);

    mat4Translate(mPart, mPart, -0.08, -0.38, 0.02);
    mat4RotateX(mPart, mPart, -0.10 - recoil * 0.35);
    engine.drawMesh(armsModel.forearmR, mPart, drawOpts);

    if (!bp.weapon) {
      engine.drawMesh(wpnModel.weapon, mPart, drawOpts);
      if (!isGhost && m.muzzleT > 0 && m.meleeT <= 0) {
        const ms = (m.muzzleT / 0.085) * 1.15;
        mat4Translate(mPart, mPart, 0.0, -0.01, 2.08);
        mat4RotateZ(mPart, mPart, time * 24);
        mat4Scale(mPart, mPart, ms, ms, ms);
        engine.drawMesh(assets.muzzleFlash, mPart, {
          tint: m.team === 'player' ? [1.2, 0.9, 1.2] : [1.3, 0.7, 0.3],
          alpha: 0.92, outline: 0, doubleSided: true,
        });
      }
    }

    if (!isGhost && m.saberGlow > 0.05) {
      mat4Translate(mPart, mTorso, -0.68, 0.76, 0);
      mat4RotateY(mPart, mPart, armYaw);
      mat4RotateX(mPart, mPart, armPitch);
      mat4Translate(mPart, mPart, -0.08, -0.40, 0.50);
      mat4Scale(mPart, mPart, 1, 1, m.saberGlow);
      engine.drawMesh(armsModel.saberBlade, mPart, { flash: 0, alpha: 1, outline: 0 });
    }

    // 6. JET THRUSTER CONES (Hidden on Scrap bareback!)
    const hasThrusters = m === player
      ? (PARTS_DB[m.equipped.backpack.id].rarity > 0 || PARTS_DB[m.equipped.legs.id].rarity > 0 || (previewPartId && PARTS_DB[previewPartId].rarity > 0))
      : !bp.backpack;
    if (!isGhost && hasThrusters) {
      const spd = Math.hypot(m.vx, m.vz);
      const odBoost = (m === player && SLOTS.filter((s) => m.equipped[s].tier >= 2).length >= 3) ? 1.45 : 1.0;
      const jetLen = (m.dashT > 0 ? 2.4 : 0.85 + Math.min(1.1, spd / 36)) * odBoost * (0.85 + Math.random() * 0.3);
      const tKind = bpModel.thrusterKind || 'cyan';
      const coneMesh = tKind === 'cyan' ? assets.thrusterCyan : tKind === 'amber' ? assets.thrusterAmber : assets.thrusterRed;
      for (const sx of [-0.22, 0.22]) {
        mat4Translate(mPart, mTorso, sx, 0.36, -0.58);
        mat4RotateX(mPart, mPart, -0.28);
        mat4Scale(mPart, mPart, (m.dashT > 0 ? 1.35 : 0.95) * (odBoost > 1 ? 1.2 : 1), (m.dashT > 0 ? 1.35 : 0.95) * (odBoost > 1 ? 1.2 : 1), jetLen);
        engine.drawMesh(coneMesh, mPart, { flash: 0, alpha: 0.92, outline: 0 });
      }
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
        [p0.x - nx * w0, p0.y, p0.z - nz * w0],
        [p1.x - nx * w1, p1.y, p1.z - nz * w1],
        [p1.x + nx * w1, p1.y, p1.z + nz * w1],
        [p0.x + nx * w0, p0.y, p0.z + nz * w0],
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

  function render() {
    collectLights();
    engine.beginScene(vpMat, cam.pos);
    engine.drawTerrain();

    engine.beginMeshes();
    mat4Identity(mRock);
    if (mode === 'combat' || mode === 'gameover') {
      engine.drawMesh(activeRocks().mesh, mRock, { outline: 0 });
    }

    const allMechs = [];
    if (player && player.alive) allMechs.push(player);
    if (mode === 'combat' || mode === 'gameover') {
      for (const e of enemies) if (e.alive) allMechs.push(e);
    }
    for (const m of allMechs) drawArticulatedMech(m, false);

    for (const f of funnels) {
      mat4Identity(mPart);
      mat4Translate(mPart, mPart, f.x, f.y, f.z);
      mat4RotateY(mPart, mPart, f.yaw);
      engine.drawMesh(assets.funnel, mPart, { outline: 0.025 });
    }
    for (const g of ghosts) drawArticulatedMech(g, true, g.col, (g.life / g.maxLife) * 0.45);

    // Ground shadows
    engine.fxReset();
    for (const m of allMechs) {
      if (m.kind === 'ma_pod') continue;
      const altShrink = Math.max(0.45, 1.0 - m.y * 0.07);
      const rad = (m.kind === 'ma_boss' ? 5.6 : 1.65 * m.scale) * altShrink;
      pushGroundQuad(m.x, 0.06, m.z, rad, 0.01, 0.02, 0.03, 0.68 * altShrink);
    }
    engine.fxFlush(vpMat, 1, false);

    // Dust puffs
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
      pushBillboard(p.x, p.y, p.z, p.size, r, g, b, k * 0.58);
    }
    engine.fxFlush(vpMat, 1, false);

    // Ribbons, beams, saber arcs & telegraphs
    engine.fxReset();
    if (player && player.alive && mode === 'combat') pushRibbon(player.thrusterTrail, 0.35, 1.6, 2.2, 0.62, 0.42);
    for (const e of enemies) if (e.alive && (e.kind === 'boss' || e.kind === 'gundam' || e.kind === 'ally')) pushRibbon(e.thrusterTrail, 2.2, 0.35, 0.2, 0.5, 0.42);
    for (const ms of missiles) pushRibbon(ms.trail, ms.cyan ? 0.45 : 1.05, ms.cyan ? 2.0 : 1.08, ms.cyan ? 2.5 : 1.15, ms.cyan ? 0.85 : 0.72, 0.44);
    for (const f of funnels) pushRibbon(f.trail, 0.35, 1.9, 2.4, 0.75, 0.25);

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

    if (mode === 'combat') {
      for (const e of enemies) {
        if (!e.alive) continue;
        if (e.telegraphT > 0) {
          const blink = 0.55 + 0.45 * Math.sin(time * 38);
          const urgency = 1.0 - e.telegraphT / e.telegraphMax;
          const x0 = e.x + Math.sin(e.telegraphYaw) * 1.8, z0 = e.z + Math.cos(e.telegraphYaw) * 1.8;
          pushBeamQuad(x0, e.y + 1.1, z0, x0 + Math.sin(e.telegraphYaw) * 56, e.y + 1.1, z0 + Math.cos(e.telegraphYaw) * 56, 0.22 + urgency * 0.22, 2.5, 0.18, 0.14, 0.55 * blink + 0.35 * urgency);
        }
        if (e.kind === 'ma_boss' && e.sweepTelegraphT > 0) {
          const blink = 0.5 + 0.5 * Math.sin(time * 42);
          const urgency = 1.0 - e.sweepTelegraphT / 1.05;
          for (const a of [e.sweepStartYaw, wrapAngle(e.sweepStartYaw + e.sweepDir * e.sweepSpan)]) {
            const x0 = e.x + Math.sin(a) * 4.2, z0 = e.z + Math.cos(a) * 4.2;
            pushBeamQuad(x0, 1.15, z0, x0 + Math.sin(a) * 54, 1.15, z0 + Math.cos(a) * 54, 0.45 + urgency * 0.35, 2.6, 0.22, 0.12, 0.45 + 0.45 * blink);
          }
        }
        if (e.kind === 'ma_boss' && e.sweepActiveT > 0) {
          const fx = Math.sin(e.sweepCurYaw), fz = Math.cos(e.sweepCurYaw);
          const x0 = e.x + fx * 4.2, z0 = e.z + fz * 4.2;
          const pulse = 0.88 + 0.24 * Math.sin(time * 55);
          pushBeamQuad(x0, 1.15, z0, x0 + fx * 54, 1.15, z0 + fz * 54, 3.2 * pulse, 2.7, 0.42, 0.14, 0.96);
          pushBeamQuad(x0, 1.24, z0, x0 + fx * 54, 1.24, z0 + fz * 54, 1.25 * pulse, 3.2, 2.9, 2.4, 1.0);
        }
      }
    }

    for (const s of slashes) {
      const u = 1 - s.life / s.maxLife;
      const alpha = (1 - u * u) * 0.95;
      const segs = 22;
      const a0 = s.yaw - s.span * 0.5 * s.sweepDir;
      const a1 = s.yaw + s.span * 0.5 * s.sweepDir;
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
      pushRibbon(ptsOuter, 2.5, s.warm ? 0.65 : 0.25, s.warm ? 0.18 : 1.85, alpha, 1.2);
      pushRibbon(ptsCore, 3.0, 2.7, 3.0, alpha, 0.5);
    }
    engine.fxFlush(vpMat, 0, true);

    // Fireballs, sparks, charge orb & night embers
    engine.fxReset();
    for (const p of particles) {
      if (p.kind === 'dust') continue;
      const k = p.life / p.maxLife;
      if (p.kind === 'fire') pushBillboard(p.x, p.y, p.z, p.size * 1.4, p.r * k, p.g * k * k, p.b * k * k, k * 0.92);
      else pushBillboard(p.x, p.y, p.z, p.size, p.r, p.g, p.b, k);
    }
    if (mode === 'combat' && player.alive && input.chargeT > 0.22 && playerStats.chargeMode !== 'none') {
      const ch = clamp((input.chargeT - 0.22) / 0.25, 0, 1);
      pushBillboard(player.x + Math.sin(player.aimYaw) * 2.1, player.y + 1.15, player.z + Math.cos(player.aimYaw) * 2.1, 0.9 + ch * 1.6, 2.4, 0.55 + ch * 1.6, 2.4, 0.9);
    }
    for (const em of nightEmbers) {
      const flicker = 0.6 + 0.4 * Math.sin(time * 6 + em.phase);
      pushBillboard(em.x, em.y, em.z, em.size, 2.2 * flicker, 0.85 * flicker, 0.25 * flicker, 0.65);
    }
    engine.fxFlush(vpMat, 1, true);

    // Shockwave rings + Hangar turntable pedestal glow ring!
    engine.fxReset();
    for (const r of rings) {
      const u = 1 - r.life / r.maxLife;
      const rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
      pushGroundQuad(r.x, r.y, r.z, rad, r.col[0], r.col[1], r.col[2], (1 - u) * 0.85);
    }
    if (mode === 'hangar' || mode === 'codex' || mode === 'title') {
      pushGroundQuad(player.x, 0.14, player.z, 3.2, 0.35, 1.75, 2.2, 0.55);
      pushGroundQuad(player.x, 0.15, player.z, 2.2, 1.8, 1.35, 0.45, 0.32);
    }
    if (mode === 'combat') {
      for (const e of enemies) {
        if (e.alive && e.kind === 'ma_boss' && e.repulsorT > 0) {
          const u = 1 - e.repulsorT / 0.85;
          pushGroundQuad(e.x, 0.25, e.z, 15.0, 2.6, 0.35, 0.14, 0.35 + 0.55 * u);
          pushGroundQuad(e.x, 0.28, e.z, 3.5 + 11.5 * u, 2.8, 1.4, 0.3, 0.85);
        }
      }
    }
    engine.fxFlush(vpMat, 2, true);

    engine.endSceneAndPost({ pixelate: pixelateMode, chroma, flash: screenFlash, slowMo: slowMoBlend, time });
  }

  function getCampaignState() {
    return {
      mode,
      stage,
      currentSector,
      nextSectorChoices,
      reactorCap,
      energyCores,
      lootPool,
      lootClaimed,
      previewPartId,
      equipped: player ? player.equipped : null,
      stats: playerStats,
      hp: player ? player.hp : 0,
      maxHp: player ? player.maxHp : 680,
      kills,
      evades,
      parries,
      partBreaksRun,
      victoryAchieved,
      devUnlocked,
      devPresetName: devPresetIdx >= 0 ? ULTIMATE_BUILDS[devPresetIdx].name : null,
      meta,
      evolveCosts: SLOTS.reduce((acc, s) => { acc[s] = getEvolveCost(s); return acc; }, {}),
    };
  }

  function getHudData(w, h) {
    if (mode !== 'combat') return { mode };

    const locked = getLockedEnemy();
    const playerScreen = player.alive ? projectPoint(vpMat, player.x, player.y + 1.1, player.z, w, h) : null;

    let lockScreen = null;
    const otherEnemyMarkers = [];
    const kindNames = {
      zaku: 'ZAKU II', sniper: 'DOM SNIPER', ally: 'ROGUE RED WING',
      gundam: 'ROGUE RX-F', boss: 'CRIMSON ACE', ma_boss: 'MA-09 ECLIPSE',
    };

    for (const e of enemies) {
      if (!e.alive) continue;
      const yOff = e.kind === 'ma_boss' ? 1.8 : 1.2;
      const p = projectPoint(vpMat, e.x, e.y + yOff, e.z, w, h);
      if (!p) continue;
      const isBossLike = e.kind === 'boss' || e.kind === 'ma_boss';
      const eName = e.kind === 'ma_pod'
        ? (e.podSide > 0 ? 'ECLIPSE · L-POD' : 'ECLIPSE · R-POD')
        : (kindNames[e.kind] || 'ENEMY MS');
      if (locked && e.id === locked.id) {
        const canTagPart = e.kind !== 'ma_boss' && e.kind !== 'ma_pod';
        lockScreen = {
          x: p.x, y: p.y,
          dist: Math.round(Math.hypot(e.x - player.x, e.z - player.z) * 1.8),
          isBoss: isBossLike,
          isMA: e.kind === 'ma_boss',
          broken: e.brokenT > 0,
          hpRatio: e.hp / e.maxHp,
          name: eName,
          snap: lockSnapT / 0.30,
          canTagPart,
          breakSlot: breakTargetSlot,
          breakSlotCn: SLOT_META[breakTargetSlot].cn,
          breakAlreadyDone: canTagPart && !!e.brokenParts[breakTargetSlot],
          breakRatio: canTagPart ? clamp(e.partBreakProg / Math.max(1, e.partBreakMax), 0, 1) : 0,
          brokenParts: e.brokenParts,
        };
      } else {
        otherEnemyMarkers.push({ x: p.x, y: p.y, hpRatio: e.hp / e.maxHp, isBoss: isBossLike, isPod: e.kind === 'ma_pod' });
      }
    }

    const boss = enemies.find((e) => e.alive && (e.kind === 'ma_boss' || e.kind === 'boss' || e.kind === 'gundam' || e.kind === 'ally')) || null;
    const screenPopups = [];
    for (const p of popups) {
      const sp = projectPoint(vpMat, p.x, p.y, p.z, w, h);
      if (sp) screenPopups.push({ x: sp.x, y: sp.y, text: p.text, color: p.color, big: p.big, alpha: clamp(p.life / (p.maxLife * 0.45), 0, 1) });
    }

    return {
      mode,
      time,
      wave: stage,
      sectorTitle: currentSector.title,
      waveBannerT,
      waveBannerText,
      kills,
      combo,
      comboT,
      evades,
      parries,
      partBreaksRun,
      energyCores,
      pixelateMode,
      lockOnEnabled,
      chargeRatio: (playerStats.chargeMode !== 'none' && input.chargeT > 0.22) ? clamp((input.chargeT - 0.22) / 0.23, 0, 1) : 0,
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
        guarding: player.guarding,
        justGuardActive: player.justGuardT > 0,
        guardBreakT: player.guardBreakT,
        altitude: Math.round((player.y - 0.8) * 10),
        equipped: player.equipped,
        stats: playerStats,
      },
      boss: boss ? {
        name: kindNames[boss.kind] || 'ACE TARGET',
        isMA: boss.kind === 'ma_boss',
        phase: boss.phase,
        hp: boss.hp, maxHp: boss.maxHp,
        stagger: boss.stagger, maxStagger: boss.maxStagger,
        brokenT: boss.brokenT,
        brokenMax: boss.kind === 'ma_boss' ? 6.0 : 5.0,
        podLAlive: boss.podL ? boss.podL.alive : false,
        podRAlive: boss.podR ? boss.podR.alive : false,
        podLRatio: boss.podL && boss.podL.alive ? boss.podL.hp / boss.podL.maxHp : 0,
        podRRatio: boss.podR && boss.podR.alive ? boss.podR.hp / boss.podR.maxHp : 0,
      } : null,
      popups: screenPopups,
    };
  }

  return {
    input,
    step,
    render,
    getHudData,
    getCampaignState,
    setOnStateChange(fn) { onStateChange = fn; fn(getCampaignState()); },
    get mode() { return mode; },
    // Campaign & Hangar actions
    startNewRun,
    reset: () => startNewRun(),
    spawnMABossEncounter,
    pickLoot,
    salvageAllLoot,
    evolveSlot,
    expandReactor,
    proceedFromHangar,
    continueEndless,
    selectSector,
    openCodex,
    closeCodex,
    setStarterBlueprint,
    setPreviewPart,
    devCycleUltimateBuild,
    devUnlockAllAndOpenArchive,
    devEquipPart,
    // Combat controls
    cycleTarget,
    toggleLockOn,
    cycleBreakTargetSlot,
    setBreakTargetSlot,
    togglePixelMode() { pixelateMode = !pixelateMode; return pixelateMode; },
    toggleLockedCam() { cam.lockedCenter = !cam.lockedCenter; return cam.lockedCenter; },
    adjustZoom(delta) { cam.zoom = clamp(cam.zoom + delta, 0.72, 1.45); return cam.zoom; },
  };
}
