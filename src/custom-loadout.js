// Unified 12-Slot White-SD × Crimson Loadout Store, Real Stat Calculator, Boss Part Drop Progression,
// & Shared 4-Channel PBR Mecha + 13-Weapon SD Evolution Pack Renderer (with Elemental Enchantment Ignition!).

import { loadGLB } from './glb-loader.js?v=perf1';
import { mat4Create, mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ } from './math.js';
import { SD_WEAPON_CATALOG, WEAPON_ELEMENTS } from './weapon-pack.js?v=clean1';

export const LOADOUT_STORAGE_KEY = 'sdg_hq_loadout_v2';

const isNormKit = (k) => k === 'shadow' || k === 'winged' || k === 'titan' || k === 'phoenix' || k === 'blackgold';

export const MODULAR_SLOTS = [
  { id: 'head',      label: '头部战盔', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜战盔', cls: 'crimson' }, { id: 'shadow', name: '暗影狙击盔', cls: 'shadow' }, { id: 'winged', name: '光翼强袭盔', cls: 'winged' }, { id: 'titan', name: '重装防弹盔', cls: 'titan' }, { id: 'phoenix', name: '星焰凤凰盔', cls: 'crimson' }, { id: 'blackgold', name: '黑金悬臂盔', cls: 'titan' }] },
  { id: 'plumes',    label: '头盔双翎', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜双翎', cls: 'crimson' }, { id: 'shadow', name: '暗影通讯天线', cls: 'shadow' }, { id: 'winged', name: '光翼金色V天线', cls: 'winged' }, { id: 'titan', name: '重装雷达阵列', cls: 'titan' }, { id: 'phoenix', name: '星焰凤冠', cls: 'crimson' }, { id: 'blackgold', name: '黑金双角', cls: 'titan' }] },
  { id: 'torso',     label: '核心胸甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜胸甲', cls: 'crimson' }, { id: 'shadow', name: '暗影隐身胸', cls: 'shadow' }, { id: 'winged', name: '光翼强袭胸', cls: 'winged' }, { id: 'titan', name: '重装反应炉胸', cls: 'titan' }, { id: 'phoenix', name: '星焰凤凰胸', cls: 'crimson' }, { id: 'blackgold', name: '黑金悬臂胸', cls: 'titan' }] },
  { id: 'pelvis',    label: '腰胯裙甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜裙甲', cls: 'crimson' }, { id: 'shadow', name: '暗影战术裙', cls: 'shadow' }, { id: 'winged', name: '光翼机动裙', cls: 'winged' }, { id: 'titan', name: '重装警戒长裙', cls: 'titan' }, { id: 'phoenix', name: '星焰长裙', cls: 'crimson' }, { id: 'blackgold', name: '黑金长裙', cls: 'titan' }] },
  { id: 'pauldrons', label: '双肩重甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜龙肩', cls: 'crimson' }, { id: 'shadow', name: '暗影狙击盾肩', cls: 'shadow' }, { id: 'winged', name: '光翼飞翼肩', cls: 'winged' }, { id: 'titan', name: '重装导弹荚肩', cls: 'titan' }, { id: 'phoenix', name: '星焰凤肩', cls: 'crimson' }, { id: 'blackgold', name: '黑金战肩', cls: 'titan' }] },
  { id: 'arms',      label: '双臂手甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜战臂', cls: 'crimson' }, { id: 'shadow', name: '暗影战术臂', cls: 'shadow' }, { id: 'winged', name: '光翼强袭臂', cls: 'winged' }, { id: 'titan', name: '重装铁甲臂', cls: 'titan' }, { id: 'phoenix', name: '星焰凤臂', cls: 'crimson' }, { id: 'blackgold', name: '黑金战臂', cls: 'titan' }] },
  { id: 'legs',      label: '大腿护甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜腿甲', cls: 'crimson' }, { id: 'shadow', name: '暗影机动腿', cls: 'shadow' }, { id: 'winged', name: '光翼空战腿', cls: 'winged' }, { id: 'titan', name: '重装液压腿', cls: 'titan' }, { id: 'phoenix', name: '星焰凤腿', cls: 'crimson' }, { id: 'blackgold', name: '黑金战腿', cls: 'titan' }] },
  { id: 'boots',     label: '战靴脚甲', options: [{ id: 'white_sd', name: '白甲素体' }, { id: 'crimson', name: '赤曜战靴', cls: 'crimson' }, { id: 'shadow', name: '暗影静音靴', cls: 'shadow' }, { id: 'winged', name: '光翼高机靴', cls: 'winged' }, { id: 'titan', name: '重装铁履靴', cls: 'titan' }, { id: 'phoenix', name: '星焰战靴', cls: 'crimson' }, { id: 'blackgold', name: '黑金战靴', cls: 'titan' }] },
  { id: 'backpack',  label: '推进背包', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜背包', cls: 'crimson' }, { id: 'shadow', name: '暗影迷彩包', cls: 'shadow' }, { id: 'winged', name: '光翼双喷包', cls: 'winged' }, { id: 'titan', name: '重装双炉背包', cls: 'titan' }, { id: 'phoenix', name: '星焰凤凰包', cls: 'crimson' }, { id: 'blackgold', name: '黑金悬臂包', cls: 'titan' }] },
  { id: 'wings',     label: '背部晶翼', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜晶翼', cls: 'crimson' }, { id: 'shadow', name: '暗影隐匿折翼', cls: 'shadow' }, { id: 'winged', name: '光翼宽幅羽翼', cls: 'winged' }, { id: 'titan', name: '重装导弹翼架', cls: 'titan' }, { id: 'phoenix', name: '星焰烈凤翼', cls: 'crimson' }, { id: 'blackgold', name: '黑金悬臂翼', cls: 'titan' }] },
  { id: 'shield',    label: '左手盾甲', options: [{ id: 'none', name: '无' }, { id: 'crimson', name: '赤曜臂盾', cls: 'crimson' }, { id: 'shadow', name: '暗影折叠臂盾', cls: 'shadow' }, { id: 'winged', name: '光翼光束盾', cls: 'winged' }, { id: 'titan', name: '重装防爆重盾', cls: 'titan' }, { id: 'phoenix', name: '星焰凤盾', cls: 'crimson' }, { id: 'blackgold', name: '黑金重盾', cls: 'titan' }] },
  { id: 'weapon',    label: '右手武装', options: [] }, // Rendered via dedicated Armory Weapon Evolution Selector!
];

export const CHANNEL_KEYS = ['primary', 'secondary', 'frame', 'glow'];

export const FINISH_PRESETS = {
  anime_ink: { label: '二次元+黑描边', vec: [1.0, 1.0, 2.0], outline: 0.022 },
  flat_ink:  { label: '纯色+黑描边',  vec: [0.0, 1.0, 2.0], outline: 0.022 },
  anime:     { label: '二次元赛璐璐', vec: [1.0, 1.0, 2.0], outline: 0 },
  flat:      { label: '纯色无光',     vec: [0.0, 1.0, 2.0], outline: 0 },
  factory:   { label: '原厂',         vec: [0, 0, 0],       outline: 0 },
  matte:     { label: '哑光实战',     vec: [0.14, 0.72, 1.0], outline: 0 },
  metallic:  { label: '金属烤漆',     vec: [0.76, 0.26, 1.0], outline: 0 },
  chrome:    { label: '镜面电镀',     vec: [0.95, 0.12, 1.0], outline: 0 },
};

export function makeEmptyColors(defaultFinish = 'anime_ink') {
  const c = {};
  for (const s of MODULAR_SLOTS) c[s.id] = { primary: null, secondary: null, frame: null, glow: null, finish: defaultFinish };
  return c;
}

export function makeUniformColors(paintObj) {
  const c = {};
  for (const s of MODULAR_SLOTS) c[s.id] = { primary: null, secondary: null, frame: null, glow: null, finish: 'anime_ink', ...paintObj };
  return c;
}

export const DEFAULT_BUILD = {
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
  shield: 'crimson',
  weapon: 'long_saber',     // Showcase preview weapon
  rifleId: 'rifle_03',      // Active [J] Rifle in Combat
  cannonId: 'cannon_03',    // Active [L] Heavy Cannon in Combat
  meleeId: 'long_saber',    // Active [J] Melee Weapon when Blade selected
  element: 'fire',          // Active Elemental Enchantment: none | fire | ice | lightning
  droneMode: 'missile_pod', // [I] Floating Drone Weapon: 'intercept' (Beam/Anti-Missile) | 'missile_pod' (Multi-Missile Lock-On)
};

export const PURE_WHITE_BUILD = {
  head: 'white_sd', plumes: 'none', torso: 'white_sd', pelvis: 'white_sd',
  pauldrons: 'white_sd', arms: 'white_sd', legs: 'white_sd', boots: 'white_sd',
  backpack: 'none', wings: 'none', shield: 'none',
  weapon: 'rifle_01', rifleId: 'rifle_01', cannonId: 'cannon_01', meleeId: 'saber_01', element: 'none', droneMode: 'intercept',
};

export const FULL_CRIMSON_BUILD = {
  head: 'crimson', plumes: 'crimson', torso: 'crimson', pelvis: 'crimson',
  pauldrons: 'crimson', arms: 'crimson', legs: 'crimson', boots: 'crimson',
  backpack: 'crimson', wings: 'crimson', shield: 'crimson',
  weapon: 'crimson', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'crimson', element: 'fire', droneMode: 'missile_pod',
};

// Unified Squad & Enemy Faction Loadouts (100% consistent Anime Cel + 3D Cartoon Black Outline art direction!)
export const ALLY_LOADOUT_A = {
  build: { ...PURE_WHITE_BUILD, weapon: 'rifle_02', rifleId: 'rifle_02', cannonId: 'cannon_02', meleeId: 'saber_02', element: 'ice' },
  colors: makeUniformColors({ primary: '#e4ecf5', secondary: '#2563eb', frame: '#1e293b', glow: '#22e4ff', finish: 'anime_ink' }),
};
export const ALLY_LOADOUT_B = {
  build: { ...PURE_WHITE_BUILD, weapon: 'rifle_02', rifleId: 'rifle_02', cannonId: 'cannon_02', meleeId: 'saber_02', element: 'lightning' },
  colors: makeUniformColors({ primary: '#dce3dc', secondary: '#059669', frame: '#1f2933', glow: '#10f59d', finish: 'anime_ink' }),
};
export const ENEMY_GRUNT_LOADOUT_A = {
  build: { ...PURE_WHITE_BUILD, weapon: 'rifle_01', rifleId: 'rifle_01', cannonId: 'cannon_01', meleeId: 'saber_01', element: 'none' },
  colors: makeUniformColors({ primary: '#252b35', secondary: '#c2410c', frame: '#0d1016', glow: '#ff2a44', finish: 'anime_ink' }),
};
export const ENEMY_GRUNT_LOADOUT_B = {
  build: { ...PURE_WHITE_BUILD, pauldrons: 'crimson', weapon: 'rifle_02', rifleId: 'rifle_02', cannonId: 'cannon_02', meleeId: 'saber_02', element: 'none' },
  colors: makeUniformColors({ primary: '#31382e', secondary: '#b45309', frame: '#111418', glow: '#ff4824', finish: 'anime_ink' }),
};
export const ENEMY_CRIMSON_BOSS_LOADOUT = {
  build: { ...FULL_CRIMSON_BUILD, element: 'fire' },
  colors: makeEmptyColors('anime_ink'),
};

// Ace Rival Boss 1: Star Phoenix (1.10x Ace Scale + Legendary 1.8x Phantom Fiery Greatsword!)
export const ENEMY_PHOENIX_BOSS_LOADOUT = {
  build: {
    head: 'phoenix', plumes: 'phoenix', torso: 'phoenix', pelvis: 'phoenix',
    pauldrons: 'phoenix', arms: 'phoenix', legs: 'phoenix', boots: 'phoenix',
    backpack: 'phoenix', wings: 'phoenix', shield: 'phoenix',
    weapon: 'winged_greatsword', rifleId: 'rifle_04', cannonId: 'cannon_04', meleeId: 'winged_greatsword',
    element: 'fire', droneMode: 'missile_pod',
  },
  colors: {
    ...makeEmptyColors('anime_ink'),
    weapon: { primary: '#fff1e0', secondary: '#f5b82e', frame: '#2a1d1a', glow: '#ff6a22', finish: 'anime_ink', scale: [1.08, 1.06, 1.80], legendaryFx: true },
  },
};

// Ace Rival Boss 2: BlackGold Cantilever Wing (1.10x Ace Scale + Legendary 1.8x Phantom Super-Long Odachi!)
export const ENEMY_BLACKGOLD_BOSS_LOADOUT = {
  build: {
    head: 'blackgold', plumes: 'blackgold', torso: 'blackgold', pelvis: 'blackgold',
    pauldrons: 'blackgold', arms: 'blackgold', legs: 'blackgold', boots: 'blackgold',
    backpack: 'blackgold', wings: 'blackgold', shield: 'blackgold',
    weapon: 'long_saber', rifleId: 'rifle_04', cannonId: 'shadow_sniper', meleeId: 'long_saber',
    element: 'lightning', droneMode: 'missile_pod',
  },
  colors: {
    ...makeEmptyColors('anime_ink'),
    weapon: { primary: '#1e222c', secondary: '#f5c542', frame: '#10131a', glow: '#38f2ff', finish: 'anime_ink', scale: [1.06, 1.04, 1.80], legendaryFx: true },
  },
};

// Classic Protagonist Gundam (Strike Freedom / Wing Zero) Per-Part Hero Colorway for Winged Assault!
export function makeWingedHeroColors() {
  const c = makeUniformColors({ primary: '#eef3f9', secondary: '#1d4ed8', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' });
  c.plumes    = { primary: '#f5b82e', secondary: '#f5b82e', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' };
  c.torso     = { primary: '#1d4ed8', secondary: '#f5b82e', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' };
  c.pelvis    = { primary: '#eef3f9', secondary: '#f5b82e', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' };
  c.pauldrons = { primary: '#eef3f9', secondary: '#1d4ed8', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' };
  c.boots     = { primary: '#1d4ed8', secondary: '#f5b82e', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' };
  c.backpack  = { primary: '#1e293b', secondary: '#f5b82e', frame: '#18202c', glow: '#22e8ff', finish: 'anime_ink' };
  c.wings     = { primary: '#f2f7fc', secondary: '#1d4ed8', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' };
  c.shield    = { primary: '#1d4ed8', secondary: '#f5b82e', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink' };
  c.weapon    = { primary: '#eef3f9', secondary: '#f5b82e', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink', legendaryFx: true };
  return c;
}

// 4-Tier Weapon Quality Visual Presets (Same GLB geometry -> 4 unmistakable rarity tiers via 4-channel PBR + VFX!)
export const WEAPON_RARITY_PRESETS = {
  common: {
    label: '普通 · 制式量产 (0.69×长度)',
    color: { primary: '#6c7480', secondary: '#454c57', frame: '#2a2f38', glow: '#49525e', finish: 'matte', scale: [0.84, 0.86, 0.69], legendaryFx: false },
    element: 'none',
  },
  rare: {
    label: '精良 · 战术特装 (0.92×长度)',
    color: { primary: '#b8c8dc', secondary: '#2563eb', frame: '#242f40', glow: '#38bdf8', finish: 'anime_ink', scale: [0.92, 0.94, 0.92], legendaryFx: false },
    element: 'none',
  },
  epic: {
    label: '史诗 · 原型特化 (1.06×长度)',
    color: { primary: '#2b3040', secondary: '#c084fc', frame: '#171a24', glow: '#a855f7', finish: 'metallic', scale: [1.00, 1.00, 1.06], legendaryFx: false },
    element: 'lightning',
  },
  legendary: {
    label: '传说 · 圣光神兵 (1.80×虚影光晕)',
    color: { primary: '#f2f7fc', secondary: '#f5b82e', frame: '#232c3b', glow: '#22e8ff', finish: 'anime_ink', scale: [1.08, 1.06, 1.80], legendaryFx: true },
    element: 'ice',
  },
};

export function loadSavedLoadout() {
  try {
    const raw = localStorage.getItem(LOADOUT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const colors = makeEmptyColors('anime_ink');
      const needsAnimeInkMigration = !parsed.animeInkV1Migrated;
      if (parsed.colors) {
        for (const s of MODULAR_SLOTS) {
          if (parsed.colors[s.id]) {
            colors[s.id] = { ...colors[s.id], ...parsed.colors[s.id] };
            if (needsAnimeInkMigration) colors[s.id].finish = 'anime_ink';
          }
        }
      }
      const loaded = {
        build: { ...DEFAULT_BUILD, ...(parsed.build || {}) },
        colors,
        unlockedCrimson: Array.isArray(parsed.unlockedCrimson) ? parsed.unlockedCrimson : ['pauldrons', 'backpack'],
        freeShowcaseMode: parsed.freeShowcaseMode !== false,
      };
      if (needsAnimeInkMigration) saveLoadout(loaded);
      return loaded;
    }
  } catch (_) {}
  return {
    build: { ...DEFAULT_BUILD },
    colors: makeEmptyColors('anime_ink'),
    unlockedCrimson: ['pauldrons', 'backpack'],
    freeShowcaseMode: true,
  };
}

export function saveLoadout(data) {
  try {
    localStorage.setItem(LOADOUT_STORAGE_KEY, JSON.stringify({
      build: data.build,
      colors: data.colors,
      unlockedCrimson: data.unlockedCrimson || [],
      freeShowcaseMode: data.freeShowcaseMode !== false,
      flatV1Migrated: true,
      animeInkV1Migrated: true,
    }));
  } catch (_) {}
}

export function unlockRandomCrimsonPart() {
  const data = loadSavedLoadout();
  const allIds = MODULAR_SLOTS.map((s) => s.id);
  const locked = allIds.filter((id) => !data.unlockedCrimson.includes(id));
  if (locked.length === 0) return { slotId: null, label: '全套赤曜核心部件已全部解锁！', unlockedCount: allIds.length, totalCount: allIds.length, alreadyComplete: true };
  const pick = locked[(Math.random() * locked.length) | 0];
  data.unlockedCrimson.push(pick);
  saveLoadout(data);
  const slot = MODULAR_SLOTS.find((s) => s.id === pick);
  const optName = pick === 'weapon' ? '赤曜·方天画戟' : (slot?.options.find((o) => o.id === 'crimson')?.name || '赤曜部件');
  return {
    slotId: pick,
    label: `${slot ? slot.label : pick} · ${optName}`,
    unlockedCount: data.unlockedCrimson.length,
    totalCount: allIds.length,
    alreadyComplete: false,
  };
}

export function computeLoadoutStats(build = DEFAULT_BUILD) {
  let maxHp = 1000, maxBoost = 100, speedMul = 1.0, boostRegenMul = 1.0;
  let rangedDmgMul = 1.0, cannonDmgMul = 1.0, meleeDmgMul = 1.0, meleeReachMul = 1.0;
  let staggerMul = 1.0, armorMit = 0.0, empCdMul = 1.0, crimsonCount = 0;

  if (build.head === 'crimson')      { crimsonCount++; rangedDmgMul += 0.10; maxHp += 60; }
  if (build.plumes === 'crimson')    { crimsonCount++; speedMul += 0.04; boostRegenMul += 0.08; }
  if (build.torso === 'crimson')     { crimsonCount++; maxHp += 180; armorMit += 0.08; }
  if (build.pelvis === 'crimson')    { crimsonCount++; armorMit += 0.05; speedMul += 0.03; }
  if (build.pauldrons === 'crimson') { crimsonCount++; maxHp += 120; armorMit += 0.07; }
  if (build.arms === 'crimson')      { crimsonCount++; meleeDmgMul += 0.12; staggerMul += 0.10; }
  if (build.legs === 'crimson')      { crimsonCount++; speedMul += 0.06; maxBoost += 15; }
  if (build.boots === 'crimson')     { crimsonCount++; speedMul += 0.05; armorMit += 0.04; }
  if (build.backpack === 'crimson')  { crimsonCount++; maxBoost += 30; speedMul += 0.08; }
  if (build.wings === 'crimson')     { crimsonCount++; maxBoost += 25; boostRegenMul += 0.18; }
  if (build.shield === 'crimson')    { crimsonCount++; armorMit += 0.10; empCdMul -= 0.22; }
  if (build.meleeId === 'crimson' || build.weapon === 'crimson') { crimsonCount++; }

  // Shadow Sniper stealth-recon bonuses (high crit/ranged precision + stealth dash agility!)
  let shadowCount = 0;
  if (build.head === 'shadow')      { shadowCount++; rangedDmgMul += 0.14; }
  if (build.plumes === 'shadow')    { shadowCount++; rangedDmgMul += 0.06; boostRegenMul += 0.10; }
  if (build.torso === 'shadow')     { shadowCount++; maxHp += 120; speedMul += 0.05; }
  if (build.pelvis === 'shadow')    { shadowCount++; speedMul += 0.05; }
  if (build.pauldrons === 'shadow') { shadowCount++; armorMit += 0.06; rangedDmgMul += 0.08; }
  if (build.arms === 'shadow')      { shadowCount++; rangedDmgMul += 0.10; }
  if (build.legs === 'shadow')      { shadowCount++; speedMul += 0.08; maxBoost += 18; }
  if (build.boots === 'shadow')     { shadowCount++; speedMul += 0.07; }
  if (build.backpack === 'shadow')  { shadowCount++; maxBoost += 28; speedMul += 0.10; }
  if (build.wings === 'shadow')     { shadowCount++; maxBoost += 24; boostRegenMul += 0.22; }
  if (build.shield === 'shadow')    { shadowCount++; armorMit += 0.08; empCdMul -= 0.15; }

  const rSpec = SD_WEAPON_CATALOG[build.rifleId] || SD_WEAPON_CATALOG.rifle_01;
  const cSpec = SD_WEAPON_CATALOG[build.cannonId] || SD_WEAPON_CATALOG.cannon_01;
  const mSpec = SD_WEAPON_CATALOG[build.meleeId] || SD_WEAPON_CATALOG.saber_01;
  rangedDmgMul *= (rSpec.dmgMul || 1.0);
  cannonDmgMul *= (cSpec.dmgMul || 1.0);
  meleeDmgMul *= (mSpec.dmgMul || 1.0);
  meleeReachMul *= (mSpec.reachMul || 1.0);

  if (build.element === 'fire') { rangedDmgMul *= 1.12; meleeDmgMul *= 1.15; }
  if (build.element === 'lightning') { staggerMul *= 1.35; }

  return {
    maxHp: Math.round(maxHp),
    maxBoost: Math.round(maxBoost),
    speedMul, boostRegenMul, rangedDmgMul, cannonDmgMul, meleeDmgMul, meleeReachMul,
    staggerMul, armorMit: Math.min(0.42, armorMit), empCdMul: Math.max(0.65, empCdMul),
    crimsonCount,
  };
}

// ─── COLOR HELPERS & SHARED 4-CHANNEL HQ PBR RENDERER ────────────────────────
export const HAND_GRIP_PIVOT = [-1.35, 0.98, 0.46];
const CRIMSON_HALBERD_ALIGN = { rx: 0.355, ry: 1.539 };

const _hexCache = new Map();
export function hexToLinearRgb(hex) {
  if (!hex) return null;
  let v = _hexCache.get(hex);
  if (v) return v;
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  v = [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
  _hexCache.set(hex, v);
  return v;
}

function classifyMechaChannel(kitKey, nodeName, matName) {
  const n = (matName || '').toLowerCase();
  if (n === 'primary' || n === 'secondary' || n === 'frame' || n === 'glow') return n;
  if (kitKey === 'shadow') {
    if (n.includes('glow') || n.includes('glass')) return 'glow';
    if (n.includes('obsidian')) return 'primary';
    if (n.includes('titanium') || n.includes('steel')) return 'secondary';
    return 'frame';
  }
  if (kitKey === 'white_sd') {
    if (n === 'cyan') return 'glow';
    if (n === 'white' || n === 'ivory') return 'primary';
    if (n === 'orange' || n === 'edge') return 'secondary';
    return 'frame';
  }
  if (n === 'cyan' || n === 'ice' || n === 'teal' || n === 'optic' || n === 'blue' || n === 'exhaust') return 'glow';
  if (nodeName === 'Wing L' || nodeName === 'Wing R') {
    if (n === 'pearl' || n === 'white') return 'primary';
    if (n === 'red' || n === 'ruby' || n === 'redlight') return 'secondary';
    return 'frame';
  }
  if (n === 'red' || n === 'redlight' || n === 'ruby') return 'primary';
  if (n === 'gold' || n === 'brass' || n === 'pearl' || n === 'white' || n === 'silver') return 'secondary';
  return 'frame';
}

// Exact material channel mapping for the 13 SD Weapon Pack GLBs:
// mats: [graphite, dark, ivory, orange, edge, blade, glow]
function classifySDWeaponChannel(matName) {
  const n = (matName || '').toLowerCase();
  if (n === 'primary' || n === 'secondary' || n === 'frame' || n === 'glow') return n;
  if (n.includes('glow')) return 'glow';
  if (n === 'blade') return 'blade';
  if (n === 'ivory' || n === 'white' || n.includes('obsidian')) return 'primary';
  if (n === 'orange' || n === 'edge' || n.includes('titanium') || n.includes('steel')) return 'secondary';
  return 'frame'; // graphite, dark, M_frame
}

function classifyShadowNodeToPart(nodeName) {
  const n = (nodeName || '').toLowerCase();
  if (n === 'head') return 'head';
  if (n === 'plumes') return 'plumeL';
  if (n === 'torso') return 'torso';
  if (n === 'pelvis') return 'pelvis';
  if (n === 'pauldron_r') return 'pauldronWpn';
  if (n === 'pauldron_l') return 'pauldronShd';
  if (n.startsWith('arm_r')) return 'armWpn';
  if (n.startsWith('arm_l')) return 'armShd';
  if (n.startsWith('leg_r')) return 'legWpn';
  if (n.startsWith('leg_l')) return 'legShd';
  if (n === 'boot_r') return 'bootWpn';
  if (n === 'boot_l') return 'bootShd';
  if (n === 'backpack') return 'backpack';
  if (n === 'wing_r') return 'wingWpn';
  if (n === 'wing_l') return 'wingShd';
  if (n === 'shield') return 'shield';
  return 'torso';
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

export function createHQMechaRenderer(gl) {
  const kits = { white_sd: null, crimson: null, shadow: null };
  const SHADOW_NORM_SCALE = 3.245 / 2.471; // Exact canonical normalization to match white_sd height (3.245m)!
  const _mShadowNorm = mat4Create();
  const weaponCache = new Map();
  const weaponPromises = new Map();
  let ready = false;

  const _mArm = mat4Create();
  const _mHand = mat4Create();
  const _mLeg = mat4Create();
  const _mPart = mat4Create();

  function ensureWeaponLoaded(weaponId) {
    if (!weaponId || weaponId === 'none' || weaponId === 'crimson') return Promise.resolve(null);
    if (weaponCache.has(weaponId)) return Promise.resolve(weaponCache.get(weaponId));
    if (weaponPromises.has(weaponId)) return weaponPromises.get(weaponId);
    const spec = SD_WEAPON_CATALOG[weaponId];
    if (!spec || !spec.file) return Promise.resolve(null);
    const p = loadGLB(gl, spec.file, {
      classify(_g, _nodeName, matName) { return `wpn__${classifySDWeaponChannel(matName)}`; },
    }).then((m) => {
      weaponCache.set(weaponId, m);
      return m;
    }).catch(() => null);
    weaponPromises.set(weaponId, p);
    return p;
  }

  const KIT_LAZY_SPECS = {
    shadow:    { url: './assets/models/shadow-sniper.glb?v=shd_axis1', emBoost: 1.35 },
    winged:    { url: './assets/models/winged-assault.glb?v=skirt2', emBoost: 1.45, secBase: [0.06, 0.22, 0.72] },
    titan:     { url: './assets/models/titan-fortress.glb?v=titan1', emBoost: 1.55 },
    phoenix:   { url: './assets/models/star-phoenix.glb?v=tex1', emBoost: 1.45 },
    blackgold: { url: './assets/models/blackgold-wing.glb?v=tex1', emBoost: 1.45 },
  };
  const kitLoading = new Set();
  function ensureKitLoaded(kitKey) {
    if (!kitKey || kits[kitKey] || kitLoading.has(kitKey)) return;
    const spec = KIT_LAZY_SPECS[kitKey];
    if (!spec) return;
    kitLoading.add(kitKey);
    loadGLB(gl, spec.url, {
      classify(_g, nodeName, matName) {
        return `${classifyShadowNodeToPart(nodeName)}__${classifyMechaChannel(kitKey, nodeName, matName)}`;
      },
      mapMaterial(matName, m) {
        const n = (matName || '').toLowerCase();
        if (n.includes('glow')) return { ...m, em: Math.max(m.em, spec.emBoost) };
        if (spec.secBase && n === 'secondary') return { ...m, base: spec.secBase };
        return m;
      },
    }).then((loaded) => {
      if (loaded) kits[kitKey] = loaded;
    }).catch(() => {});
  }

  // Preload core mechs only; high-poly hero kits lazy-load on demand (saves ~75% startup RAM & eliminates stutter!)
  const loadPromise = Promise.all([
    loadGLB(gl, './assets/models/white-sd-heavy.glb', {
      classify(_g, nodeName, matName) {
        return `${classifyNodeToPart(nodeName)}__${classifyMechaChannel('white_sd', nodeName, matName)}`;
      },
    }),
    loadGLB(gl, './assets/models/crimson-mecha.glb', {
      classify(_g, nodeName, matName) {
        return `${classifyNodeToPart(nodeName)}__${classifyMechaChannel('crimson', nodeName, matName)}`;
      },
      mapMaterial(matName, m) {
        const n = (matName || '').toLowerCase();
        if (n === 'optic' || n === 'cyan' || n === 'ice' || n === 'exhaust' || n === 'blue') {
          return { ...m, em: Math.max(m.em, 0.85) };
        }
        return m;
      },
    }),
    ensureWeaponLoaded('rifle_01'),
    ensureWeaponLoaded('rifle_03'),
    ensureWeaponLoaded('cannon_01'),
    ensureWeaponLoaded('cannon_03'),
    ensureWeaponLoaded('saber_01'),
    ensureWeaponLoaded('long_saber'),
  ]).then(([wsd, crm]) => {
    kits.white_sd = wsd;
    kits.crimson = crm;
    ready = true;
    return true;
  });

  let curAlpha = 1.0;
  let curGhostTint = null;

  function drawBucketGroup(engine, groupMap, prefix, slotId, mat, colors, hitFlash = 0, slotFlash = 0, elementId = 'none', timeSec = 0) {
    if (!groupMap) return;
    if (curAlpha < 0.98) {
      const tint = curGhostTint || [0.32, 1.55, 2.15];
      for (const ch of ['primary', 'secondary', 'frame', 'blade', 'glow']) {
        const bucket = groupMap[`${prefix}__${ch}`];
        if (!bucket) continue;
        engine.drawPBRMesh(bucket, mat, { tint, alpha: curAlpha, outline: 0 });
      }
      return;
    }
    const colCfg = (colors && colors[slotId]) || { primary: null, secondary: null, frame: null, glow: null, finish: 'anime_ink' };
    const finishKey = colCfg.finish || 'anime_ink';
    const finPreset = FINISH_PRESETS[finishKey] || FINISH_PRESETS.anime_ink;
    const fin = finPreset.vec;
    const isFlat = fin[2] > 1.5;
    const outline = finPreset.outline || 0;
    const flash = Math.max(hitFlash, slotFlash);
    const el = (slotId === 'weapon' && elementId && elementId !== 'none') ? WEAPON_ELEMENTS[elementId] : null;
    const pulse = el ? (0.82 + 0.24 * Math.sin(timeSec * (elementId === 'lightning' ? 28 : elementId === 'fire' ? 11 : 4.5))) : 0;

    for (const ch of ['primary', 'secondary', 'frame', 'blade', 'glow']) {
      const bucket = groupMap[`${prefix}__${ch}`];
      if (!bucket) continue;

      let colorReplace = [0, 0, 0, 0];
      // In Pure Solid Flat / Anime Cel modes, ALL channels (including body `glow`/optics/vents) render non-glowing!
      let pbrOverride = (ch === 'glow' && !isFlat) ? [0, 0, 0] : fin;
      let emissiveBoost = 0;

      if (ch === 'glow' && el && el.glowLinear) {
        // Dynamically ignite the weapon's dedicated `glow` conduit/edge in the active elemental color!
        colorReplace = [el.glowLinear[0], el.glowLinear[1], el.glowLinear[2], 1.0];
        emissiveBoost = el.emissiveBase * pulse * (colCfg.legendaryFx ? 1.85 : 1.0);
        pbrOverride = [0.15, 0.18, 1.0];
      } else if (ch === 'blade') {
        if (el && el.bladeTint) {
          colorReplace = [el.bladeTint[0], el.bladeTint[1], el.bladeTint[2], 0.42];
          emissiveBoost = el.emissiveBase * 0.22 * pulse;
        } else if (colCfg.secondary) {
          const rgb = hexToLinearRgb(colCfg.secondary);
          colorReplace = [rgb[0], rgb[1], rgb[2], isFlat ? 1.0 : 0.85];
        }
      } else {
        const hex = colCfg[ch];
        if (hex) {
          const rgb = hexToLinearRgb(hex);
          colorReplace = [rgb[0], rgb[1], rgb[2], 1.0];
          if (slotId === 'weapon' && colCfg.legendaryFx) {
            if (ch === 'glow') { emissiveBoost = 2.6 + 0.9 * Math.sin(timeSec * 6.5); pbrOverride = [0.15, 0.18, 1.0]; }
            else if (ch === 'secondary') { emissiveBoost = 0.85 + 0.35 * Math.sin(timeSec * 4.5); }
          } else if (ch === 'glow' && slotId === 'weapon' && !isFlat) {
            emissiveBoost = 1.25;
          }
        }
      }

      // Performance & crispness: skip black ink outline pass on dark inner `frame` & luminous `glow` channels (~40% fewer outline tris + cleaner eyes!)
      const chOutline = (ch === 'glow' || ch === 'frame') ? 0 : outline;
      engine.drawPBRMesh(bucket, mat, { tint: [1, 1, 1], alpha: 1.0, flash, colorReplace, pbrOverride, emissiveBoost, outline: chOutline });
    }
  }

  const _mWpnScale = mat4Create();
  const _mWpnGhost = mat4Create();
  function drawSDWeapon(engine, weaponId, handMat, colors, hitFlash = 0, slotFlash = 0, elementId = 'none', timeSec = 0) {
    if (!weaponId || weaponId === 'none') return false;
    const w = weaponCache.get(weaponId);
    if (!w) {
      ensureWeaponLoaded(weaponId);
      return false;
    }
    const sc = colors?.weapon?.scale;
    const effMat = (sc && (sc[0] !== 1 || sc[1] !== 1 || sc[2] !== 1))
      ? (mat4Scale(_mWpnScale, handMat, sc[0], sc[1], sc[2]), _mWpnScale)
      : handMat;
    drawBucketGroup(engine, w.groups, 'wpn', 'weapon', effMat, colors, hitFlash, slotFlash, elementId, timeSec);

    // LEGENDARY GOD-TIER SIGNATURE VFX: Single Grand 1.5x Ethereal Phantom Energy Blade (sharp pointed silhouette!)
    if (colors?.weapon?.legendaryFx && curAlpha >= 0.98) {
      const pulse = 0.88 + 0.12 * Math.sin(timeSec * 5.2);
      mat4Scale(_mWpnGhost, effMat, 1.52, 1.48, 1.45);
      for (const ch of ['primary', 'secondary', 'blade', 'glow']) {
        const bkt = w.groups[`wpn__${ch}`];
        if (!bkt) continue;
        engine.drawPBRMesh(bkt, _mWpnGhost, {
          tint: [0.28 * pulse, 2.10 * pulse, 3.35 * pulse],
          alpha: 0.11, outline: 0, emissiveBoost: 1.9,
        });
      }
    }
    return true;
  }

  function drawHQMecha(engine, assets, mRoot, mTorso, build, colors, anim = {}, opts = {}) {
    if (!ready) return false;
    curAlpha = opts.alpha ?? 1.0;
    curGhostTint = opts.ghostTint || null;
    const b = build || DEFAULT_BUILD;
    const e = opts.explode || 0;
    const hitFlash = opts.hitFlash || 0;
    const flashSlot = opts.flashSlot || null;
    const flashVal = opts.flashVal || 0;
    const timeSec = opts.time || 0;
    const elementId = opts.element ?? b.element ?? 'none';
    const sf = (slotId) => (flashSlot === slotId ? flashVal : 0);

    const {
      legAngWpn = 0, legAngShd = 0, legSplay = 0,
      kneeAngWpn = 0, kneeAngShd = 0,
      headPitch = 0, headYaw = 0,
      plumeSway = 0, plumePitch = 0,
      wingFlare = 0.14, wingDrift = 0,
      armPitch = -0.10, armYaw = -0.08, armRoll = 0.02, armKickZ = 0,
      wristYaw = 0.08, wristPitch = 0.08,
      shPitch = -0.12, shYaw = 0, shRoll = 0,
      weaponOverride = null,
      outHandMat = null,
    } = anim;

    const drawPart = (parentMat, kitKey, partKey, slotId, px, py, pz, rx, ry, rz, expX = 0, expY = 0, expZ = 0) => {
      if (!kitKey || kitKey === 'none') return;
      if (!kits[kitKey]) { ensureKitLoaded(kitKey); return; }
      const kit = kits[kitKey];
      mat4Translate(_mPart, parentMat, px + expX * e, py + expY * e, pz + expZ * e);
      if (ry) mat4RotateY(_mPart, _mPart, ry);
      if (rx) mat4RotateX(_mPart, _mPart, rx);
      if (rz) mat4RotateZ(_mPart, _mPart, rz);
      mat4Translate(_mPart, _mPart, -px, -py, -pz);
      if (isNormKit(kitKey)) {
        mat4Scale(_mShadowNorm, _mPart, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE);
        drawBucketGroup(engine, kit.groups, partKey, slotId, _mShadowNorm, colors, hitFlash, sf(slotId), 'none', timeSec);
      } else {
        drawBucketGroup(engine, kit.groups, partKey, slotId, _mPart, colors, hitFlash, sf(slotId), 'none', timeSec);
      }
    };

    engine.beginPBRMeshes();

    // 1. Pelvis, Thighs & Hierarchical Knee-Articulated Boots (`mRoot -> mLeg -> mBoot`!)
    drawPart(mRoot, b.pelvis, 'pelvis', 'pelvis', 0, 1.19, -0.02, 0, 0, 0, 0, -0.12, 0);
    const drawLegChain = (sideSign, legPart, bootPart, hipAng, kneeAng) => {
      const hx = sideSign * 0.54, hy = 0.93, hz = -0.04;
      const kx = sideSign * 0.72, ky = 0.44, kz = -0.03;
      mat4Translate(_mLeg, mRoot, hx + sideSign * 0.45 * e, hy - 0.30 * e, hz);
      if (hipAng) mat4RotateX(_mLeg, _mLeg, hipAng);
      if (legSplay) mat4RotateZ(_mLeg, _mLeg, sideSign * legSplay);
      mat4Translate(_mLeg, _mLeg, -hx, -hy, -hz);
      if (b.legs && b.legs !== 'none') {
        if (!kits[b.legs]) ensureKitLoaded(b.legs);
        else {
          const legMat = isNormKit(b.legs)
            ? (mat4Scale(_mShadowNorm, _mLeg, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE), _mShadowNorm)
            : _mLeg;
          drawBucketGroup(engine, kits[b.legs].groups, legPart, 'legs', legMat, colors, hitFlash, sf('legs'), 'none', timeSec);
        }
      }
      if (b.boots && b.boots !== 'none') {
        if (!kits[b.boots]) ensureKitLoaded(b.boots);
        else {
          mat4Translate(_mPart, _mLeg, kx + sideSign * 0.17 * e, ky - 0.38 * e, kz + 0.10 * e);
          if (kneeAng) mat4RotateX(_mPart, _mPart, kneeAng);
          mat4Translate(_mPart, _mPart, -kx, -ky, -kz);
          const bootMat = isNormKit(b.boots)
            ? (mat4Scale(_mShadowNorm, _mPart, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE), _mShadowNorm)
            : _mPart;
          drawBucketGroup(engine, kits[b.boots].groups, bootPart, 'boots', bootMat, colors, hitFlash, sf('boots'), 'none', timeSec);
        }
      }
    };
    drawLegChain(-1, 'legWpn', 'bootWpn', legAngWpn, kneeAngWpn);
    drawLegChain( 1, 'legShd', 'bootShd', legAngShd, kneeAngShd);

    // 2. Torso, Head & Plumes (ONLY soft crimson pheasant feathers sway; rigid V-fins/antennas/crowns lock rigidly to head!)
    drawPart(mTorso, b.torso, 'torso', 'torso', 0, 1.42, -0.03, 0, 0, 0, 0, 0.08, 0);
    drawPart(mTorso, b.head, 'head', 'head', 0, 2.03, -0.02, headPitch, headYaw, 0, 0, 0.72, 0);
    if (b.plumes && b.plumes !== 'none') {
      if (b.plumes === 'crimson') {
        drawPart(mTorso, b.plumes, 'plumeL', 'plumes', -0.42, 3.12, -0.06, plumePitch, headYaw * 0.5, -plumeSway, -0.52, 1.25, -0.20);
        drawPart(mTorso, b.plumes, 'plumeR', 'plumes',  0.42, 3.12, -0.06, plumePitch, headYaw * 0.5,  plumeSway,  0.52, 1.25, -0.20);
      } else {
        // Rigid metal V-fin / comms antenna / radar array / horn crown: bolted 100% solidly to head (ZERO jitter/wobble!)
        drawPart(mTorso, b.plumes, 'plumeL', 'plumes', 0, 2.03, -0.02, headPitch, headYaw, 0, 0, 0.92, 0);
      }
    }

    // 3. Backpack & Wings
    if (b.backpack && b.backpack !== 'none') {
      drawPart(mTorso, b.backpack, 'backpack', 'backpack', 0, 1.74, -0.62, 0, 0, 0, 0, 0.16, -0.82);
    }
    if (b.wings && b.wings !== 'none') {
      drawPart(mTorso, b.wings, 'wingWpn', 'wings', -0.48, 1.82, -0.64, 0.06 * wingFlare, -wingFlare,  wingFlare * 0.28 + wingDrift, -0.85, 0.38, -1.25);
      drawPart(mTorso, b.wings, 'wingShd', 'wings',  0.48, 1.82, -0.64, 0.06 * wingFlare,  wingFlare, -wingFlare * 0.28 + wingDrift,  0.85, 0.38, -1.25);
    }

    // 4. Right Arm + Independent Pauldron + Exact Hand-Grip Weapon
    const sx = -0.84, sy = 1.74, sz = -0.04;
    mat4Translate(_mArm, mTorso, sx - 0.55 * e, sy + 0.08 * e, sz - armKickZ);
    if (armYaw) mat4RotateY(_mArm, _mArm, armYaw);
    if (armPitch) mat4RotateX(_mArm, _mArm, armPitch);
    if (armRoll) mat4RotateZ(_mArm, _mArm, armRoll);
    mat4Translate(_mArm, _mArm, -sx, -sy, -sz);

    if (b.arms && b.arms !== 'none') {
      if (!kits[b.arms]) ensureKitLoaded(b.arms);
      else {
        const armMat = isNormKit(b.arms)
          ? (mat4Scale(_mShadowNorm, _mArm, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE), _mShadowNorm)
          : _mArm;
        drawBucketGroup(engine, kits[b.arms].groups, 'armWpn', 'arms', armMat, colors, hitFlash, sf('arms'), 'none', timeSec);
      }
    }
    if (b.pauldrons && b.pauldrons !== 'none') {
      if (!kits[b.pauldrons]) ensureKitLoaded(b.pauldrons);
      else {
        mat4Translate(_mPart, _mArm, -0.42 * e, 0.36 * e, 0);
        const pldMat = isNormKit(b.pauldrons)
          ? (mat4Scale(_mShadowNorm, _mPart, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE, SHADOW_NORM_SCALE), _mShadowNorm)
          : _mPart;
        drawBucketGroup(engine, kits[b.pauldrons].groups, 'pauldronWpn', 'pauldrons', pldMat, colors, hitFlash, sf('pauldrons'), 'none', timeSec);
      }
    }

    const [hx, hy, hz] = isNormKit(b.arms) ? [-0.90, 1.12, 0.08] : HAND_GRIP_PIVOT;
    mat4Translate(_mHand, _mArm, hx - 0.38 * e, hy, hz + 0.32 * e);
    if (wristYaw) mat4RotateY(_mHand, _mHand, wristYaw);
    if (wristPitch) mat4RotateX(_mHand, _mHand, wristPitch);
    if (outHandMat) outHandMat.set(_mHand);

    const effWpn = weaponOverride !== null ? weaponOverride : b.weapon;
    if (effWpn === 'crimson') {
      _mPart.set(_mHand);
      mat4RotateX(_mPart, _mPart, CRIMSON_HALBERD_ALIGN.rx);
      mat4RotateY(_mPart, _mPart, CRIMSON_HALBERD_ALIGN.ry);
      mat4Translate(_mPart, _mPart, -hx, -hy, -hz);
      drawBucketGroup(engine, kits.crimson.groups, 'weapon', 'weapon', _mPart, colors, hitFlash, sf('weapon'), elementId, timeSec);
    } else if (effWpn && effWpn !== 'none' && SD_WEAPON_CATALOG[effWpn]) {
      drawSDWeapon(engine, effWpn, _mHand, colors, hitFlash, sf('weapon'), elementId, timeSec);
    }

    // 5. Left Shield Arm + Independent Pauldron + Shield
    drawPart(mTorso, b.arms, 'armShd', 'arms', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll, 0.55, 0.08, 0);
    drawPart(mTorso, b.pauldrons, 'pauldronShd', 'pauldrons', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll, 0.96, 0.44, 0);
    if (b.shield && b.shield !== 'none') {
      drawPart(mTorso, b.shield, 'shield', 'shield', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll, 1.15, 0.06, 0.28);
    }

    // 6. Stowed / Holstered Backup Weapons on Back X-Rack (Rifle Left + Cannon Right) & Left Hip Scabbard (Saber / 6.4m Odachi)!
    // Holstered weapons stay un-ignited ('none') until drawn into the right hand so elemental aura ignites on draw!
    if (opts.showHolsters !== false && curAlpha >= 0.98) {
      const zBack = b.backpack === 'crimson' ? -1.14 : -0.84;

      // 6a. Stowed Rifle on Back-Left Diagonal Rack (symmetric Gundam X-Rack with Cannon, zero ground/head clipping!)
      if (b.rifleId && b.rifleId !== 'none' && b.rifleId !== effWpn) {
        mat4Translate(_mPart, mTorso, 0.42 + 0.48 * e, 1.54 + 0.25 * e, zBack - 0.55 * e);
        mat4RotateZ(_mPart, _mPart, -0.56);
        mat4RotateX(_mPart, _mPart, -Math.PI * 0.5 - 0.08);
        drawSDWeapon(engine, b.rifleId, _mPart, colors, hitFlash, 0, 'none', timeSec);
      }

      // 6b. Stowed Heavy Cannon on Back-Right Diagonal Rack (forms symmetric Gundam X-Rack with Rifle!)
      if (b.cannonId && b.cannonId !== 'none' && b.cannonId !== effWpn) {
        mat4Translate(_mPart, mTorso, -0.42 - 0.48 * e, 1.60 + 0.28 * e, (zBack - 0.12) - 0.65 * e);
        mat4RotateZ(_mPart, _mPart, 0.56);
        mat4RotateX(_mPart, _mPart, -Math.PI * 0.5 - 0.10);
        drawSDWeapon(engine, b.cannonId, _mPart, colors, hitFlash, 0, 'none', timeSec);
      }

      // 6c. Stowed Melee Saber / 6.4m Super-Long Odachi / Halberd on Left Hip (Astray Red-Frame Samurai Cross-Draw!)
      if (b.meleeId && b.meleeId !== 'none' && b.meleeId !== effWpn) {
        if (b.meleeId === 'crimson') {
          // Mount Crimson Halberd cleanly on left hip scabbard axis
          mat4Translate(_mPart, mRoot, 0.92 + 0.50 * e, 1.32, 0.18 + 0.22 * e);
          mat4RotateY(_mPart, _mPart, 2.94);
          mat4RotateX(_mPart, _mPart, -0.55);
          mat4RotateX(_mPart, _mPart, CRIMSON_HALBERD_ALIGN.rx);
          mat4RotateY(_mPart, _mPart, CRIMSON_HALBERD_ALIGN.ry);
          mat4Translate(_mPart, _mPart, -hx, -hy, -hz);
          drawBucketGroup(engine, kits.crimson.groups, 'weapon', 'weapon', _mPart, colors, hitFlash, 0, 'none', timeSec);
        } else if (SD_WEAPON_CATALOG[b.meleeId]) {
          mat4Translate(_mPart, mRoot, 0.92 + 0.50 * e, 1.32, 0.18 + 0.22 * e);
          mat4RotateY(_mPart, _mPart, 2.94);
          mat4RotateX(_mPart, _mPart, -0.55);
          drawSDWeapon(engine, b.meleeId, _mPart, colors, hitFlash, 0, 'none', timeSec);
        }
      }
    }

    // Complete Crimson halberd's rear shaft tail cleanly if equipped in hand
    if (effWpn === 'crimson' && assets && assets.halberdTail) {
      engine.beginMeshes();
      const wCol = colors && colors.weapon && colors.weapon.primary ? hexToLinearRgb(colors.weapon.primary).map((c) => 0.42 + c * 1.1) : [1, 1, 1];
      mat4RotateX(_mPart, _mHand, -0.18);
      engine.drawMesh(assets.halberdTail, _mPart, { tint: wCol, flash: hitFlash, outline: 0.01 });
    }

    return true;
  }

  return {
    get ready() { return ready; },
    whenReady: () => loadPromise,
    ensureKitLoaded,
    ensureWeaponLoaded,
    drawHQMecha,
    drawSDWeapon,
  };
}
