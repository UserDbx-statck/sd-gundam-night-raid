// Unified Open-World Extraction & Base Raid Data Layer (Multiplayer-Ready BaseState Schema!)
//
// Persistent Save Key: `sdg_openworld_v1`
// - PlayerProfile: { id, name, cores, stashParts[], equippedSlots, paint, ionFx, cargoBay[], cargoCores, kills, raidsCompleted }
// - BaseState (Identical schema for Player Base AND AI Rival Bases for seamless future Online/LAN Multiplayer!):
//     { ownerId, name, faction, x, z, safeRadius, engageRadius, shieldLevel, turretLevel, garrisonLevel,
//       garrisonBuild, vaultLoot, shieldHp, shieldMaxHp, turrets[], discovered, raided, respawnTimer }
// - WorldState: { worldHalf: 600, rings, playerBase, rivalBases[], patrols[], rocks[], lootDrops[], wreckageBeacons[] }

import { MODULAR_SLOTS, PART_CATALOG, PAINT_SCHEMES } from './modular-mecha.js';

export const OPEN_WORLD_SAVE_KEY = 'sdg_openworld_v1';
export const WORLD_SIZE = 1200;
export const WORLD_HALF = WORLD_SIZE * 0.5;

// ─── INVERTED 4-RING DANGER ZONES (Outer = Base Wasteland -> Center = Abyssal Boss!) ───
export const DANGER_RINGS = [
  { ring: 4, maxR: 125, name: 'RING 4 · 渊狱禁区', tag: 'ABYSSAL CORE', color: '#ff5268', rarityHint: 'LEGENDARY' },
  { ring: 3, maxR: 255, name: 'RING 3 · 古战名将带', tag: 'ACE FRONTIER', color: '#d966ff', rarityHint: 'RARE' },
  { ring: 2, maxR: 385, name: 'RING 2 · 裂谷前哨带', tag: 'RIFT OUTPOST', color: '#38bdf8', rarityHint: 'UNCOMMON' },
  { ring: 1, maxR: 999, name: 'RING 1 · 外圈基地废土', tag: 'OUTER WASTELAND', color: '#94a3b8', rarityHint: 'COMMON' },
];

export function getDangerRingAt(x, z) {
  const r = Math.hypot(x, z);
  for (const zInfo of DANGER_RINGS) {
    if (r <= zInfo.maxR) return zInfo;
  }
  return DANGER_RINGS[DANGER_RINGS.length - 1];
}

// ─── RARITY & EVOLUTION METADATA ──────────────────────────────────────────────
export const RARITY_META = {
  common:    { id: 'common',    label: '普通 COMMON',    short: '白', color: '#cbd5e1', rgb: [0.85, 0.90, 0.98], power: 1.0, salvageCores: 2 },
  uncommon:  { id: 'uncommon',  label: '罕见 UNCOMMON',  short: '蓝', color: '#38bdf8', rgb: [0.28, 0.85, 1.00], power: 1.32, salvageCores: 4 },
  rare:      { id: 'rare',      label: '稀有 RARE',      short: '紫', color: '#e879f9', rgb: [0.95, 0.42, 1.00], power: 1.68, salvageCores: 7 },
  legendary: { id: 'legendary', label: '传说 LEGENDARY', short: '金', color: '#ffd84d', rgb: [1.00, 0.82, 0.25], power: 2.15, salvageCores: 14 },
};

export const EVO_TIERS = [
  { tier: 0, label: 'Mk-I',      color: '#cbd5e1', mult: 1.0,  costNext: 6 },
  { tier: 1, label: 'Mk-II',     color: '#38bdf8', mult: 1.24, costNext: 14 },
  { tier: 2, label: 'OVERDRIVE', color: '#ffd84d', mult: 1.52, costNext: 0 },
];

// Detailed gameplay catalog per modular `.glb` slot & partId (maps directly to modular-mecha.js!)
export const MODULAR_PART_SPECS = {
  head: {
    base:     { name: '基础素体战盔',   rarity: 'common',    hp: 40,  critMult: 1.05, lockRange: 52, desc: '标准量产光学感应器' },
    crimson:  { name: '赤曜吕布双翎冠', rarity: 'rare',      hp: 110, critMult: 1.35, lockRange: 72, desc: '双翎火控 · 暴击倍率+35%' },
    goldwing: { name: '金翼圣将翡翠冠', rarity: 'legendary', hp: 160, critMult: 1.55, lockRange: 85, desc: '圣将全频雷达 · 暴击+55%' },
  },
  body: {
    base:     { name: '废土军工素体躯干', rarity: 'common',    hp: 340, speedMul: 0.90, maxBoost: 95,  boostRegen: 22, canDash: true,  dashSpd: 38, desc: '基础推进腿部 · 轻型瞬步' },
    crimson:  { name: '赤曜电镀龙鳞身躯', rarity: 'rare',      hp: 580, speedMul: 1.15, maxBoost: 135, boostRegen: 30, canDash: true,  dashSpd: 50, desc: '高机动龙鳞骨架 · 疾速漂移' },
    goldwing: { name: '金翼圣将黄金躯干', rarity: 'legendary', hp: 760, speedMul: 1.24, maxBoost: 165, boostRegen: 38, canDash: true,  dashSpd: 56, desc: '烈日核心反应炉 · 极速续航' },
  },
  arms: {
    base:     { name: '基础工业战臂',   rarity: 'common',    hp: 60,  meleeDmg: 36, meleeSteps: 1, meleeRange: 4.5, desc: '基础格斗冲撞 (1段)' },
    crimson:  { name: '赤曜龙鳞晶臂',   rarity: 'rare',      hp: 140, meleeDmg: 62, meleeSteps: 3, meleeRange: 6.2, desc: '解锁 3 段磁吸连斩 · 强破韧' },
    goldwing: { name: '金翼赤鳞翡翠臂', rarity: 'legendary', hp: 195, meleeDmg: 82, meleeSteps: 3, meleeRange: 6.8, desc: '3 段极速重斩 · 暴击破防' },
  },
  backpack: {
    none:     { name: '轻装无背包',     rarity: 'common',    hp: 0,   canHover: false, hoverY: 1.2, bpSkill: 'none',    bpCount: 0, bpCd: 6.0, speedAdd: 0,    desc: '无腾空推进与浮游武装' },
    base:     { name: '军工 4 喷口推进包', rarity: 'uncommon', hp: 70,  canHover: true,  hoverY: 4.4, bpSkill: 'missiles', bpCount: 4, bpCd: 5.5, speedAdd: 0.10, desc: '解锁 [SPACE] 腾空 + [U] 4连追踪导弹' },
    crimson:  { name: '赤曜 4 喷口短晶翼', rarity: 'rare',     hp: 130, canHover: true,  hoverY: 5.4, bpSkill: 'funnels',  bpCount: 6, bpCd: 4.6, speedAdd: 0.16, desc: '高空悬浮 + [U] 6枚浮游晶炮' },
    goldwing: { name: '金翼·烈日大金翼', rarity: 'legendary', hp: 210, canHover: true,  hoverY: 6.2, bpSkill: 'hybrid',   bpCount: 6, bpCd: 4.0, speedAdd: 0.24, desc: '烈日羽翼全开 + 浮游炮与导弹齐射' },
  },
  weapon: {
    none:     { name: '废土脉冲手枪',   rarity: 'common',    dmg: 42,  ammo: 18, fireCd: 0.24, chargeMode: 'none', chargeDmg: 0,   canSpa: false, desc: '基础光束点射 (无蓄力大炮)' },
    crimson:  { name: '冰青透晶·方天画戟', rarity: 'rare',    dmg: 74,  ammo: 28, fireCd: 0.16, chargeMode: 'mega', chargeDmg: 250, canSpa: true,  desc: '高能光束连射 + 蓄力贯穿炮 + [I] SPA' },
    goldwing: { name: '鎏金礼仪·烈日长戟', rarity: 'legendary', dmg: 96, ammo: 34, fireCd: 0.14, chargeMode: 'mega', chargeDmg: 340, canSpa: true,  desc: '烈日重炮连发 + 极速蓄力巨束 + [I] SPA' },
  },
  shield: {
    none:     { name: '无副手盾牌',     rarity: 'common',    hp: 0,   canGuard: false, jgWindow: 0,    counterMult: 1.0, desc: '无法举盾格挡' },
    crimson:  { name: '赤曜红黑龙纹小盾', rarity: 'uncommon', hp: 90,  canGuard: true,  jgWindow: 0.22, counterMult: 1.5, desc: '解锁 [H] 举盾防御与完美弹反' },
    goldwing: { name: '金翼·烈日重型臂盾', rarity: 'legendary', hp: 175, canGuard: true,  jgWindow: 0.30, counterMult: 2.0, desc: '宽容弹反窗口 + 200% 反击光束' },
  },
};

let uidSeq = 1;
export function createPartItem(slot, partId, tier = 0, forcedRarity = null) {
  const spec = (MODULAR_PART_SPECS[slot] && MODULAR_PART_SPECS[slot][partId]) || MODULAR_PART_SPECS[slot].base || MODULAR_PART_SPECS[slot].none;
  return {
    uid: `pt_${Date.now().toString(36)}_${uidSeq++}_${Math.floor(Math.random() * 999)}`,
    slot,
    partId,
    rarity: forcedRarity || spec.rarity,
    tier,
    name: spec.name,
  };
}

export function isStarterFreePart(slot, partId) {
  if (slot === 'head' || slot === 'body' || slot === 'arms') return partId === 'base';
  return partId === 'none';
}

export function getStarterPartId(slot) {
  return (slot === 'head' || slot === 'body' || slot === 'arms') ? 'base' : 'none';
}

export function createStarterEquippedSlots() {
  return {
    head:     createPartItem('head', 'base', 0),
    body:     createPartItem('body', 'base', 0),
    arms:     createPartItem('arms', 'base', 0),
    backpack: createPartItem('backpack', 'none', 0),
    weapon:   createPartItem('weapon', 'none', 0),
    shield:   createPartItem('shield', 'none', 0),
  };
}

// Convert equipped PartItems into the build object expected by `modular-mecha.js`!
export function equippedToModularBuild(equippedSlots, paint = 'original', manualIon = false) {
  let legendaryCount = 0;
  let overdriveCount = 0;
  for (const s of MODULAR_SLOTS) {
    const it = equippedSlots[s.key];
    if (!it) continue;
    if (it.rarity === 'legendary') legendaryCount++;
    if (it.tier >= 2) overdriveCount++;
  }
  const hasIon = manualIon || overdriveCount >= 1 || legendaryCount >= 2;
  return {
    head: equippedSlots.head?.partId || 'base',
    body: equippedSlots.body?.partId || 'base',
    arms: equippedSlots.arms?.partId || 'base',
    backpack: equippedSlots.backpack?.partId || 'none',
    weapon: equippedSlots.weapon?.partId || 'none',
    shield: equippedSlots.shield?.partId || 'none',
    paint: PAINT_SCHEMES[paint] ? paint : 'original',
    ionFx: hasIon,
  };
}

// Compute live combat stats from the 6 equipped `.glb` modular PartItems!
export function computeModularCombatStats(equippedSlots) {
  const getSpec = (slot) => {
    const it = equippedSlots[slot];
    const pid = it ? it.partId : getStarterPartId(slot);
    const tier = it ? (it.tier || 0) : 0;
    const base = MODULAR_PART_SPECS[slot][pid] || MODULAR_PART_SPECS[slot][getStarterPartId(slot)];
    const tMult = EVO_TIERS[Math.min(2, Math.max(0, tier))].mult;
    return { item: it, spec: base, tier, tMult };
  };

  const head = getSpec('head');
  const body = getSpec('body');
  const arms = getSpec('arms');
  const bp = getSpec('backpack');
  const wpn = getSpec('weapon');
  const shd = getSpec('shield');

  let nonStarterCount = 0;
  let overdriveCount = 0;
  let legendaryCount = 0;
  for (const s of MODULAR_SLOTS) {
    const it = equippedSlots[s.key];
    if (!it) continue;
    if (!isStarterFreePart(s.key, it.partId)) nonStarterCount++;
    if (it.tier >= 2) overdriveCount++;
    if (it.rarity === 'legendary') legendaryCount++;
  }

  const maxHp = Math.round(
    head.spec.hp * head.tMult +
    body.spec.hp * body.tMult +
    arms.spec.hp * arms.tMult +
    bp.spec.hp * bp.tMult +
    shd.spec.hp * shd.tMult
  );

  return {
    maxHp: Math.max(420, maxHp),
    speedMul: (body.spec.speedMul + (bp.spec.speedAdd || 0)) * (1 + body.tier * 0.06),
    maxBoost: Math.round(body.spec.maxBoost * (1 + body.tier * 0.10)),
    boostRegen: Math.round(body.spec.boostRegen * (1 + body.tier * 0.12)),
    canDash: !!body.spec.canDash,
    dashSpd: Math.round(body.spec.dashSpd * (1 + body.tier * 0.08)),
    canHover: !!bp.spec.canHover,
    hoverY: bp.spec.hoverY || 1.2,
    bpSkill: bp.spec.bpSkill || 'none',
    bpSkillCount: (bp.spec.bpCount || 0) + (bp.tier >= 2 ? 2 : bp.tier >= 1 ? 1 : 0),
    bpSkillCd: Math.max(2.6, (bp.spec.bpCd || 6.0) * (1 - bp.tier * 0.12)),
    meleeDmg: Math.round(arms.spec.meleeDmg * arms.tMult),
    meleeSteps: arms.spec.meleeSteps + (arms.tier >= 2 && arms.spec.meleeSteps === 1 ? 1 : 0),
    meleeRange: arms.spec.meleeRange + arms.tier * 0.35,
    meleeStaggerMul: 1.0 + arms.tier * 0.20,
    wpnDmg: Math.round(wpn.spec.dmg * wpn.tMult),
    wpnAmmo: wpn.spec.ammo + wpn.tier * 4,
    wpnFireCd: Math.max(0.11, wpn.spec.fireCd * (1 - wpn.tier * 0.08)),
    chargeMode: wpn.spec.chargeMode || 'none',
    chargeDmg: Math.round((wpn.spec.chargeDmg || 0) * wpn.tMult),
    canSpa: !!wpn.spec.canSpa || nonStarterCount >= 3,
    canGuard: !!shd.spec.canGuard,
    jgWindow: (shd.spec.jgWindow || 0) + shd.tier * 0.03,
    beamShield: shd.spec.partId !== 'none',
    counterMult: (shd.spec.counterMult || 1.2) * (1 + shd.tier * 0.18),
    critMult: head.spec.critMult + head.tier * 0.10,
    lockRange: head.spec.lockRange + head.tier * 8,
    evadeBonus: body.tier * 0.6,
    nonStarterCount,
    overdriveCount,
    legendaryCount,
    overloaded: false,
    enUsed: nonStarterCount * 15,
    enCap: 100,
  };
}

// ─── BASE DEFENSE UPGRADE TABLES (Shared between Player & AI Rival Bases!) ────
export const TURRET_UPGRADES = [
  null,
  { level: 1, count: 2, dmg: 26, fireCd: 1.55, hp: 320, cost: 0,  desc: '2座基础自动激光炮塔' },
  { level: 2, count: 2, dmg: 38, fireCd: 1.25, hp: 460, cost: 8,  desc: '2座强化双联激光炮塔' },
  { level: 3, count: 3, dmg: 48, fireCd: 1.05, hp: 620, cost: 16, desc: '3座高能连射激光炮塔' },
  { level: 4, count: 4, dmg: 60, fireCd: 0.90, hp: 820, cost: 28, desc: '4座全方位脉冲防卫炮塔' },
  { level: 5, count: 4, dmg: 78, fireCd: 0.72, hp: 1100, cost: 42, desc: '4座超载烈日防御炮塔' },
];

export const SHIELD_UPGRADES = [
  null,
  { level: 1, maxHp: 450,  healRate: 90,  cost: 0,  desc: '基础安全穹顶 (450 护盾)' },
  { level: 2, maxHp: 780,  healRate: 140, cost: 8,  desc: '强化偏转穹顶 (780 护盾)' },
  { level: 3, maxHp: 1200, healRate: 200, cost: 16, desc: '高密离子穹顶 (1200 护盾)' },
  { level: 4, maxHp: 1750, healRate: 280, cost: 28, desc: '军团重装穹顶 (1750 护盾)' },
  { level: 5, maxHp: 2500, healRate: 400, cost: 42, desc: '绝对领域·曜金穹顶 (2500 护盾)' },
];

export const GARRISON_UPGRADES = [
  null,
  { level: 1, hp: 420,  name: '基础守家铁卫',   build: { head: 'base', body: 'base', arms: 'base', backpack: 'base', weapon: 'none', shield: 'none', paint: 'cobalt', ionFx: false }, cost: 0,  desc: '1台量产守卫机甲驻防' },
  { level: 2, hp: 680,  name: '钴蓝精锐守卫',   build: { head: 'base', body: 'base', arms: 'crimson', backpack: 'base', weapon: 'crimson', shield: 'crimson', paint: 'cobalt', ionFx: false }, cost: 10, desc: '装备光束长戟与护盾的精锐守卫' },
  { level: 3, hp: 980,  name: '赤曜驻防王牌',   build: { head: 'crimson', body: 'crimson', arms: 'crimson', backpack: 'crimson', weapon: 'crimson', shield: 'crimson', paint: 'crimson', ionFx: false }, cost: 20, desc: '全套赤曜吕布驻防王牌' },
  { level: 4, hp: 1380, name: '金翼要塞司令',   build: { head: 'goldwing', body: 'crimson', arms: 'goldwing', backpack: 'goldwing', weapon: 'crimson', shield: 'goldwing', paint: 'imperial', ionFx: true }, cost: 34, desc: '跨机混搭离子觉醒守家王牌' },
  { level: 5, hp: 1850, name: '传说·烈日守护神', build: { head: 'goldwing', body: 'goldwing', arms: 'goldwing', backpack: 'goldwing', weapon: 'goldwing', shield: 'goldwing', paint: 'lightning', ionFx: true }, cost: 50, desc: '满配传说离子神机坐镇要塞' },
];

// Build runtime turrets array for any BaseState (Player or Rival)
export function createBaseTurrets(base) {
  const spec = TURRET_UPGRADES[base.turretLevel] || TURRET_UPGRADES[1];
  const turrets = [];
  const rad = 14.5;
  for (let i = 0; i < spec.count; i++) {
    const a = (i / spec.count) * Math.PI * 2 + Math.PI * 0.25;
    turrets.push({
      idx: i,
      x: base.x + Math.sin(a) * rad,
      z: base.z + Math.cos(a) * rad,
      aimYaw: a,
      hp: spec.hp,
      maxHp: spec.hp,
      alive: true,
      fireCd: 0.9 + i * 0.35,
      flashT: 0,
    });
  }
  return turrets;
}

export function makeBaseState(cfg) {
  const shSpec = SHIELD_UPGRADES[cfg.shieldLevel || 1];
  const garSpec = GARRISON_UPGRADES[cfg.garrisonLevel || 1];
  const base = {
    ownerId: cfg.ownerId,
    name: cfg.name,
    faction: cfg.faction, // 'player' | 'rival'
    x: cfg.x,
    z: cfg.z,
    safeRadius: cfg.safeRadius ?? 22,
    engageRadius: cfg.engageRadius ?? 48,
    shieldLevel: cfg.shieldLevel ?? 1,
    turretLevel: cfg.turretLevel ?? 1,
    garrisonLevel: cfg.garrisonLevel ?? 1,
    garrisonBuild: cfg.garrisonBuild || { ...garSpec.build },
    vaultLoot: cfg.vaultLoot || { cores: 0, parts: [] },
    shieldHp: shSpec.maxHp,
    shieldMaxHp: shSpec.maxHp,
    turrets: [],
    discovered: cfg.faction === 'player' || !!cfg.discovered,
    raided: !!cfg.raided,
    respawnTimer: 0,
  };
  base.turrets = createBaseTurrets(base);
  return base;
}

// ─── RANDOM LOOT ROLLER BY DANGER RING ────────────────────────────────────────
export function rollLootPartForRing(ringNum) {
  // Ring 1: Common / Uncommon | Ring 2: Uncommon / Rare | Ring 3: Rare / Legendary | Ring 4: Legendary!
  const r = Math.random();
  if (ringNum >= 4) {
    const goldSlots = ['backpack', 'weapon', 'shield', 'head', 'body', 'arms'];
    const slot = goldSlots[Math.floor(Math.random() * goldSlots.length)];
    return createPartItem(slot, 'goldwing', Math.random() < 0.35 ? 1 : 0);
  }
  if (ringNum === 3) {
    if (r < 0.32) {
      const slot = ['head', 'body', 'arms', 'backpack', 'weapon', 'shield'][Math.floor(Math.random() * 6)];
      return createPartItem(slot, 'goldwing', 0);
    }
    const slot = ['head', 'body', 'arms', 'backpack', 'weapon', 'shield'][Math.floor(Math.random() * 6)];
    return createPartItem(slot, 'crimson', 0);
  }
  if (ringNum === 2) {
    if (r < 0.45) {
      const slot = ['head', 'body', 'arms', 'backpack', 'weapon', 'shield'][Math.floor(Math.random() * 6)];
      return createPartItem(slot, 'crimson', 0);
    }
    return Math.random() < 0.5
      ? createPartItem('backpack', 'base', 0)
      : createPartItem('shield', 'crimson', 0);
  }
  // Ring 1 (Outer Wasteland): great starter gear (Jet Backpack, Crimson Shield, or lucky Crimson Weapon/Arms!)
  if (r < 0.42) return createPartItem('backpack', 'base', 0);
  if (r < 0.74) return createPartItem('shield', 'crimson', 0);
  if (r < 0.90) return createPartItem('arms', 'crimson', 0);
  return createPartItem('weapon', 'crimson', 0);
}

// ─── DEFAULT PROFILE & PERSISTENCE ────────────────────────────────────────────
export function createDefaultProfile() {
  return {
    id: 'pilot_local_01',
    name: 'NIGHT RAIDER',
    cores: 6, // Enough for an early test upgrade or save for Turret Lv.2!
    equippedSlots: createStarterEquippedSlots(),
    stashParts: [
      // Give 1 spare starter Jet Backpack blueprint only after looting — start clean & authentic!
    ],
    paint: 'wasteland',
    manualIon: false,
    cargoBay: [],     // Unbanked PartItems carried in field (100% dropped on death!)
    cargoCores: 0,    // Unbanked Cores carried in field (100% dropped on death!)
    baseDefense: {
      shieldLevel: 1,
      turretLevel: 1,
      garrisonLevel: 1,
    },
    stats: {
      kills: 0,
      extractions: 0,
      raidsCompleted: 0,
      deaths: 0,
    },
  };
}

export function loadPlayerProfile() {
  try {
    const raw = localStorage.getItem(OPEN_WORLD_SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const def = createDefaultProfile();
      // Merge safely
      const equipped = createStarterEquippedSlots();
      if (parsed.equippedSlots) {
        for (const s of MODULAR_SLOTS) {
          if (parsed.equippedSlots[s.key] && PART_CATALOG[s.key].some((o) => o.id === parsed.equippedSlots[s.key].partId)) {
            equipped[s.key] = parsed.equippedSlots[s.key];
          }
        }
      }
      return {
        ...def,
        ...parsed,
        equippedSlots: equipped,
        stashParts: Array.isArray(parsed.stashParts) ? parsed.stashParts : [],
        cargoBay: Array.isArray(parsed.cargoBay) ? parsed.cargoBay : [],
        cargoCores: Number(parsed.cargoCores) || 0,
        baseDefense: { ...def.baseDefense, ...(parsed.baseDefense || {}) },
        stats: { ...def.stats, ...(parsed.stats || {}) },
      };
    }
  } catch (_) {}
  return createDefaultProfile();
}

export function savePlayerProfile(profile) {
  try {
    localStorage.setItem(OPEN_WORLD_SAVE_KEY, JSON.stringify(profile));
  } catch (_) {}
}

// ─── GENERATE 1200x1200 INVERTED 4-RING OPEN WORLD ────────────────────────────
function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateOpenWorld(profile) {
  const rand = seededRand(20261207);

  // 1. Player Base on South Outer Ring (r = 455m)
  const playerBase = makeBaseState({
    ownerId: profile.id,
    name: '曙光要塞 · HOME BASE',
    faction: 'player',
    x: 0,
    z: 455,
    safeRadius: 24,
    engageRadius: 44,
    shieldLevel: profile.baseDefense.shieldLevel,
    turretLevel: profile.baseDefense.turretLevel,
    garrisonLevel: profile.baseDefense.garrisonLevel,
    discovered: true,
  });

  // 2. Three Raidable AI Rival Bases distributed around Outer Ring 1!
  const rivalBases = [
    makeBaseState({
      ownerId: 'rival_iron',
      name: '铁幕前哨 · IRON OUTPOST',
      faction: 'rival',
      x: -360,
      z: 275, // Closest raidable base (West-Southwest, ~390m from home!)
      safeRadius: 22,
      engageRadius: 48,
      shieldLevel: 1,
      turretLevel: 1,
      garrisonLevel: 1,
      vaultLoot: {
        cores: 12,
        parts: [createPartItem('backpack', 'base', 0), createPartItem('shield', 'crimson', 0)],
      },
    }),
    makeBaseState({
      ownerId: 'rival_crimson',
      name: '赤狼要塞 · CRIMSON FORT',
      faction: 'rival',
      x: 415,
      z: 115, // East Outer Ring
      safeRadius: 22,
      engageRadius: 50,
      shieldLevel: 2,
      turretLevel: 2,
      garrisonLevel: 3,
      vaultLoot: {
        cores: 22,
        parts: [createPartItem('weapon', 'crimson', 0), createPartItem('arms', 'crimson', 0)],
      },
    }),
    makeBaseState({
      ownerId: 'rival_aureate',
      name: '金穹堡垒 · AUREATE CITADEL',
      faction: 'rival',
      x: 20,
      z: -455, // North Outer Ring (strongest AI Rival Base!)
      safeRadius: 24,
      engageRadius: 54,
      shieldLevel: 3,
      turretLevel: 3,
      garrisonLevel: 4,
      vaultLoot: {
        cores: 38,
        parts: [createPartItem('backpack', 'goldwing', 0), createPartItem('shield', 'goldwing', 0)],
      },
    }),
  ];

  // 3. Roaming Patrol Encounters across the 4 Concentric Rings
  const patrols = [];
  let pIdx = 1;
  const addPatrol = (x, z, ring, tierName, squad, roamRad = 32) => {
    patrols.push({
      id: `patrol_${pIdx++}`,
      ring,
      name: tierName,
      homeX: x,
      homeZ: z,
      x,
      z,
      roamRad,
      roamAngle: rand() * Math.PI * 2,
      roamSpeed: 4.5 + rand() * 3.5,
      squad, // [{ kind, hp, scale, glbBuild? }]
      alive: true,
      respawnT: 0,
    });
  };

  // Two immediate starter patrols near Player Base so action is right outside the gate (~75-115m away!)
  addPatrol(-62, 378, 1, '废土斥候队 · SCOUT', [
    { kind: 'zaku', hp: 170, scale: 1.0 },
    { kind: 'zaku', hp: 170, scale: 1.0 },
  ], 18);
  addPatrol(76, 385, 1, '铁卫巡逻队 · IRON PATROL', [
    { kind: 'zaku', hp: 190, scale: 1.02 },
    { kind: 'zaku', hp: 180, scale: 1.0 },
  ], 22);

  // Additional Ring 1 outer patrols
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.45;
    const dist = 420 + (rand() - 0.5) * 65;
    const x = Math.sin(a) * dist;
    const z = Math.cos(a) * dist;
    if (Math.hypot(x - playerBase.x, z - playerBase.z) < 90) continue;
    if (rivalBases.some((b) => Math.hypot(x - b.x, z - b.z) < 85)) continue;
    addPatrol(x, z, 1, '外圈铁卫巡逻', [
      { kind: 'zaku', hp: 200, scale: 1.02 },
      { kind: 'zaku', hp: 200, scale: 1.02 },
    ], 28);
  }

  // Ring 2 Rift Outpost Patrols (Uncommon Elites: Sniper + Zaku)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.22;
    const dist = 315 + (rand() - 0.5) * 45;
    addPatrol(Math.sin(a) * dist, Math.cos(a) * dist, 2, '裂谷精锐小队 · RIFT ELITE', [
      { kind: 'sniper', hp: 290, scale: 1.08 },
      { kind: 'zaku', hp: 230, scale: 1.04 },
      { kind: 'zaku', hp: 230, scale: 1.04 },
    ], 34);
  }

  // Ring 3 Ancient Ace Patrols (Rare Guofeng Aces rendered in real .glb!)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    const dist = 188 + (rand() - 0.5) * 32;
    const isGold = i % 2 === 1;
    addPatrol(Math.sin(a) * dist, Math.cos(a) * dist, 3, isGold ? '古战圣将巡逻 · GOLD ACE' : '赤曜游击王牌 · CRIMSON ACE', [
      {
        kind: 'boss',
        hp: 760,
        scale: 1.12,
        aceName: isGold ? '金翼游击将' : '赤曜吕布先锋',
        glbBuild: isGold
          ? { head: 'goldwing', body: 'goldwing', arms: 'goldwing', backpack: 'goldwing', weapon: 'goldwing', shield: 'goldwing', paint: 'original', ionFx: false }
          : { head: 'crimson', body: 'crimson', arms: 'crimson', backpack: 'crimson', weapon: 'crimson', shield: 'crimson', paint: 'original', ionFx: false },
      },
      { kind: 'sniper', hp: 310, scale: 1.06 },
    ], 30);
  }

  // Ring 4 Center Forbidden Boss (MA-09 ECLIPSE / 渊狱魔将!)
  addPatrol(0, 0, 4, '渊狱终极魔将 · MA-09 ECLIPSE', [
    { kind: 'ma_boss', hp: 2800, scale: 1.0 },
  ], 14);

  // 4. Procedural Basalt Rock Clusters across 1200x1200 (kept clear of bases & center arena!)
  const rocks = [];
  const allBases = [playerBase, ...rivalBases];
  for (let i = 0; i < 88; i++) {
    const rx = (rand() - 0.5) * (WORLD_SIZE - 90);
    const rz = (rand() - 0.5) * (WORLD_SIZE - 90);
    // Keep clear of center boss arena (r < 42) and all bases (r < 44)
    if (Math.hypot(rx, rz) < 42) continue;
    if (allBases.some((b) => Math.hypot(rx - b.x, rz - b.z) < 46)) continue;
    // Keep clear of other rocks
    if (rocks.some((o) => Math.hypot(rx - o.x, rz - o.z) < 22)) continue;
    const sz = rand();
    const kind = sz < 0.45 ? 'rockS' : sz < 0.82 ? 'rockM' : 'rockL';
    const r = kind === 'rockS' ? 3.0 : kind === 'rockM' ? 4.8 : 7.0;
    const h = kind === 'rockS' ? 3.2 : kind === 'rockM' ? 5.2 : 7.4;
    rocks.push({ x: rx, z: rz, kind, r, h, yaw: rand() * Math.PI * 2 });
  }

  return {
    worldSize: WORLD_SIZE,
    worldHalf: WORLD_HALF,
    playerBase,
    rivalBases,
    patrols,
    rocks,
    lootDrops: [],       // [{ id, x, z, partItem?, cores?, rarity, life }]
    wreckageBeacons: [], // [{ id, x, z, parts: PartItem[], cores: number, life, maxLife }]
  };
}
