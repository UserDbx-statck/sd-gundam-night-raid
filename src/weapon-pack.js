// SD GUNDAM NIGHT RAID — Official 13-Weapon SD Evolution Pack Registry & 3D Elemental Enchantment VFX Engine
// Exact mount & glow_bounds_m metadata directly from assets/models/weapons/sd-pack/manifest.json.
// Supports 4 elemental enchantments on ANY weapon: none | fire (烈焰) | ice (寒冰) | lightning (雷电)!

export const SD_WEAPON_CATALOG = {
  // ── 步枪进阶线 (Giant-Scale Rifle T1 1.50m -> T4 3.25m = 1.0× Mech Height!) ──
  rifle_01: {
    id: 'rifle_01', file: './assets/models/weapons/sd-pack/rifle_01.glb',
    name: '步枪 I · 战术卡宾 (1.50m)', short: '步枪 I', family: 'rifle', tier: 1, tierLabel: '普通', rarity: 'common',
    tipZ: 1.15, muzzleLocal: [0, 0.18, 1.16],
    glowBounds: [[-0.156, 0.101, 0.255], [0.156, 0.257, 1.15]],
    dmgMul: 1.00, rateMul: 1.00,
  },
  rifle_02: {
    id: 'rifle_02', file: './assets/models/weapons/sd-pack/rifle_02.glb',
    name: '步枪 II · 突击步枪 (2.05m)', short: '步枪 II', family: 'rifle', tier: 2, tierLabel: '罕见', rarity: 'uncommon',
    tipZ: 1.60, muzzleLocal: [0, 0.18, 1.61],
    glowBounds: [[-0.159, 0.100, 0.255], [0.159, 0.258, 1.60]],
    dmgMul: 1.15, rateMul: 1.06,
  },
  rifle_03: {
    id: 'rifle_03', file: './assets/models/weapons/sd-pack/rifle_03.glb',
    name: '步枪 III · 磁轨长枪 (2.65m)', short: '步枪 III', family: 'rifle', tier: 3, tierLabel: '稀有', rarity: 'rare',
    tipZ: 2.10, muzzleLocal: [0, 0.18, 2.11],
    glowBounds: [[-0.162, 0.098, 0.255], [0.162, 0.260, 2.10]],
    dmgMul: 1.32, rateMul: 1.12,
  },
  rifle_04: {
    id: 'rifle_04', file: './assets/models/weapons/sd-pack/rifle_04.glb',
    name: '步枪 IV · 传说光束长狙 (3.25m)', short: '步枪 IV', family: 'rifle', tier: 4, tierLabel: '传说', rarity: 'legendary',
    tipZ: 2.50, muzzleLocal: [0, 0.18, 2.52],
    glowBounds: [[-0.165, 0.097, 0.255], [0.165, 0.261, 2.50]],
    dmgMul: 1.55, rateMul: 1.18,
  },
  titan_gatling: {
    id: 'titan_gatling', file: './assets/models/weapons/titan_gatling.glb',
    name: '重装堡垒 · 六管旋转加特林 (2.90m)', short: '六管加特林', family: 'rifle', tier: 5, tierLabel: '重装专属', rarity: 'legendary',
    tipZ: 2.55, muzzleLocal: [0, 0.04, 2.55],
    glowBounds: [[-0.22, -0.22, 0.45], [0.22, 0.22, 2.50]],
    dmgMul: 1.48, rateMul: 1.85, gatlingVfx: true,
  },
  shadow_sniper: {
    id: 'shadow_sniper', file: './assets/models/weapons/shadow_sniper_rifle.glb',
    name: '暗影狙击 · 消音磁轨长狙 (3.16m)', short: '暗影长狙', family: 'sniper', tier: 4, tierLabel: '狙击·破甲', rarity: 'legendary',
    tipZ: 2.58, muzzleLocal: [0, 0.20, 2.58],
    glowBounds: [[-0.08, 0.12, 0.20], [0.08, 0.28, 2.52]],
    dmgMul: 1.85, shieldDmgMul: 2.2, rateMul: 0.92, sniperVfx: true,
  },

  // ── 重炮进阶线 (Giant-Scale Heavy Cannon T1 1.65m -> T4 3.40m = 1.05× Mech Height!) ──
  cannon_01: {
    id: 'cannon_01', file: './assets/models/weapons/sd-pack/cannon_01.glb',
    name: '重炮 I · 重型榴弹炮 (1.65m)', short: '重炮 I', family: 'cannon', tier: 1, tierLabel: '普通', rarity: 'common',
    tipZ: 1.20, muzzleLocal: [0, 0.24, 1.22], backblastLocal: [0, 0.12, -0.48],
    glowBounds: [[-0.211, 0.103, 0.255], [0.211, 0.377, 1.20]],
    dmgMul: 1.00, splashMul: 1.00,
  },
  cannon_02: {
    id: 'cannon_02', file: './assets/models/weapons/sd-pack/cannon_02.glb',
    name: '重炮 II · 穿甲长管炮 (2.25m)', short: '重炮 II', family: 'cannon', tier: 2, tierLabel: '罕见', rarity: 'uncommon',
    tipZ: 1.60, muzzleLocal: [0, 0.24, 1.62], backblastLocal: [0, 0.12, -0.68],
    glowBounds: [[-0.217, 0.102, 0.255], [0.217, 0.378, 1.60]],
    dmgMul: 1.18, splashMul: 1.10,
  },
  cannon_03: {
    id: 'cannon_03', file: './assets/models/weapons/sd-pack/cannon_03.glb',
    name: '重炮 III · 双联裂口炮 (2.85m)', short: '重炮 III', family: 'cannon', tier: 3, tierLabel: '稀有', rarity: 'rare',
    tipZ: 1.95, muzzleLocal: [0, 0.24, 1.97], backblastLocal: [0, 0.12, -0.92],
    glowBounds: [[-0.223, 0.028, 0.255], [0.223, 0.452, 1.95]],
    dmgMul: 1.38, splashMul: 1.22,
  },
  cannon_04: {
    id: 'cannon_04', file: './assets/models/weapons/sd-pack/cannon_04.glb',
    name: '重炮 IV · 传说双联巨炮 (3.40m)', short: '重炮 IV', family: 'cannon', tier: 4, tierLabel: '传说', rarity: 'legendary',
    tipZ: 2.20, muzzleLocal: [0, 0.24, 2.22], backblastLocal: [0, 0.12, -1.22],
    glowBounds: [[-0.229, 0.026, 0.255], [0.229, 0.454, 2.20]],
    dmgMul: 1.65, splashMul: 1.35,
  },

  // ── 军刀进阶线 + 独立 6.40m 超长太刀 (Saber T1 1.50m -> T4 3.30m + Long Saber 6.40m = 2.0× Mech Height!) ──
  saber_01: {
    id: 'saber_01', file: './assets/models/weapons/sd-pack/saber_01.glb',
    name: '军刀 I · 格斗短刃 (1.50m)', short: '军刀 I', family: 'saber', tier: 1, tierLabel: '普通', rarity: 'common',
    tipZ: 1.25, glowBounds: [[-0.030, -0.079, 0.180], [0.030, 0.008, 1.25]],
    dmgMul: 1.00, reachMul: 0.96,
  },
  saber_02: {
    id: 'saber_02', file: './assets/models/weapons/sd-pack/saber_02.glb',
    name: '军刀 II · 战术长刀 (2.10m)', short: '军刀 II', family: 'saber', tier: 2, tierLabel: '罕见', rarity: 'uncommon',
    tipZ: 1.80, glowBounds: [[-0.030, -0.089, 0.180], [0.030, 0.031, 1.80]],
    dmgMul: 1.16, reachMul: 1.08,
  },
  saber_03: {
    id: 'saber_03', file: './assets/models/weapons/sd-pack/saber_03.glb',
    name: '军刀 III · 高频斩舰刃 (2.70m)', short: '军刀 III', family: 'saber', tier: 3, tierLabel: '稀有', rarity: 'rare',
    tipZ: 2.35, glowBounds: [[-0.030, -0.101, 0.180], [0.030, 0.071, 2.35]],
    dmgMul: 1.34, reachMul: 1.22,
  },
  saber_04: {
    id: 'saber_04', file: './assets/models/weapons/sd-pack/saber_04.glb',
    name: '军刀 IV · 传说弧刃太刀 (3.30m)', short: '军刀 IV', family: 'saber', tier: 4, tierLabel: '传说', rarity: 'legendary',
    tipZ: 2.90, glowBounds: [[-0.030, -0.116, 0.180], [0.030, 0.144, 2.90]],
    dmgMul: 1.54, reachMul: 1.36,
  },
  long_saber: {
    id: 'long_saber', file: './assets/models/weapons/sd-pack/long_saber.glb',
    name: '超长太刀 · 6.40m 破空斩舰刀', short: '超长太刀', family: 'saber', tier: 5, tierLabel: '2×巨刃', rarity: 'legendary',
    tipZ: 5.55, glowBounds: [[-0.031, -0.159, 0.180], [0.031, 0.294, 5.55]],
    dmgMul: 1.75, reachMul: 1.72,
  },
  winged_greatsword: {
    id: 'winged_greatsword', file: './assets/models/weapons/winged_greatsword.glb',
    name: '光翼强袭 · 圣光斩舰大剑 (3.40m)', short: '光翼大剑', family: 'saber', tier: 5, tierLabel: '光翼专属', rarity: 'legendary',
    tipZ: 2.98, glowBounds: [[-0.22, -0.10, 0.35], [0.22, 0.10, 2.95]],
    dmgMul: 1.72, reachMul: 1.52, wingedVfx: true,
  },

  // ── 赤曜专属重兵器 ──
  crimson: {
    id: 'crimson', file: null,
    name: '赤曜 · 方天画戟', short: '方天画戟', family: 'halberd', tier: 4, tierLabel: '赤曜专属', rarity: 'legendary',
    tipZ: 2.35, glowBounds: [[-0.18, -0.15, 0.95], [0.18, 0.25, 2.35]],
    dmgMul: 1.62, reachMul: 1.42,
  },

  // ── 10套模块化单件风格专武 (`assets/models/parts/weapons/`) ──
  part_oni_samurai:      { id: 'part_oni_samurai',      file: './assets/models/parts/weapons/oni_samurai_saber.glb',       name: '鬼武修罗 · 绯红太刀',   short: '鬼武太刀', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 2.95, glowBounds: [[-0.16,-0.16,0.35],[0.16,0.16,2.92]], dmgMul: 1.70, reachMul: 1.48 },
  part_abyss_demon:      { id: 'part_abyss_demon',      file: './assets/models/parts/weapons/abyss_demon_saber.glb',       name: '深渊魔神 · 紫焰魔镰',   short: '深渊魔镰', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 2.69, glowBounds: [[-0.22,-0.18,0.40],[0.22,0.85,2.65]], dmgMul: 1.74, reachMul: 1.50 },
  part_valkyrie_halo:    { id: 'part_valkyrie_halo',    file: './assets/models/parts/weapons/valkyrie_halo_saber.glb',     name: '圣殿女武神 · 圣光长枪', short: '女武神枪', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 3.07, glowBounds: [[-0.18,-0.18,0.40],[0.18,0.18,3.04]], dmgMul: 1.72, reachMul: 1.55 },
  part_cyber_fox:        { id: 'part_cyber_fox',        file: './assets/models/parts/weapons/cyber_fox_saber.glb',         name: '赛博妖狐 · 霓虹光刃',   short: '妖狐光刃', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 2.99, glowBounds: [[-0.14,-0.10,0.35],[0.14,0.10,2.95]], dmgMul: 1.68, reachMul: 1.48 },
  part_arctic_wolf:      { id: 'part_arctic_wolf',      file: './assets/models/parts/weapons/arctic_wolf_saber.glb',       name: '极地苍狼 · 寒冰链锯剑', short: '苍狼链锯', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 2.92, glowBounds: [[-0.18,-0.18,0.35],[0.18,0.18,2.90]], dmgMul: 1.72, reachMul: 1.48 },
  part_dragon_emperor:   { id: 'part_dragon_emperor',   file: './assets/models/parts/weapons/dragon_emperor_saber.glb',    name: '苍龙帝皇 · 青龙偃月刀', short: '青龙大刀', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 2.96, glowBounds: [[-0.20,-0.20,0.45],[0.20,0.38,2.94]], dmgMul: 1.75, reachMul: 1.54 },
  part_desert_nomad:     { id: 'part_desert_nomad',     file: './assets/models/parts/weapons/desert_nomad_sniper.glb',     name: '废土游侠 · 反器材重狙', short: '废土重狙', family: 'sniper', tier: 5, tierLabel: '狙击·破甲', rarity: 'legendary', tipZ: 2.83, muzzleLocal: [0, 0.22, 2.83], glowBounds: [[-0.14,-0.06,0.30],[0.14,0.45,2.80]], dmgMul: 1.88, shieldDmgMul: 2.25, sniperVfx: true },
  part_industrial_siege: { id: 'part_industrial_siege', file: './assets/models/parts/weapons/industrial_siege_cannon.glb', name: '重工攻城 · 破城重炮',   short: '攻城重炮', family: 'cannon', tier: 5, tierLabel: '单件重炮', rarity: 'legendary', tipZ: 2.62, muzzleLocal: [0, 0.14, 2.62], backblastLocal: [0, 0.10, -0.45], glowBounds: [[-0.24,-0.24,0.30],[0.24,0.24,2.58]], dmgMul: 1.65, splashMul: 1.35 },
  part_stealth_mantis:   { id: 'part_stealth_mantis',   file: './assets/models/parts/weapons/stealth_mantis_saber.glb',    name: '暗夜螳螂 · 高周波镰刃', short: '螳螂镰刃', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 2.92, glowBounds: [[-0.14,-0.12,0.30],[0.14,0.12,2.90]], dmgMul: 1.70, reachMul: 1.46 },
  part_solar_phoenix:    { id: 'part_solar_phoenix',    file: './assets/models/parts/weapons/solar_phoenix_saber.glb',     name: '烈阳凤凰 · 日冕巨剑',   short: '烈阳巨剑', family: 'saber',  tier: 5, tierLabel: '单件专武', rarity: 'legendary', tipZ: 3.04, glowBounds: [[-0.26,-0.24,0.35],[0.26,0.24,3.00]], dmgMul: 1.76, reachMul: 1.54 },
};

export const WEAPON_FAMILIES = [
  { id: 'rifle',  label: '突击步枪', items: ['rifle_01', 'rifle_02', 'rifle_03', 'rifle_04'] },
  { id: 'cannon', label: '重型火炮', items: ['cannon_01', 'cannon_02', 'cannon_03', 'cannon_04'] },
  { id: 'saber',  label: '近战军刀', items: ['saber_01', 'saber_02', 'saber_03', 'saber_04', 'long_saber'] },
];

// ─── 4 ELEMENTAL ENCHANTMENTS (无属性 / 烈焰 / 寒冰 / 雷电) ───────────────────
export const WEAPON_ELEMENTS = {
  none: {
    id: 'none', name: '无属性', badge: 'RAW', hex: '#94a3b8',
    glowLinear: null, bladeTint: null, emissiveBase: 0.0,
    lightCol: null, lightInt: 0,
    slashCol: [0.35, 2.15, 2.45],
    projCol: [2.35, 1.55, 0.55],
    heavyCol: [2.55, 1.25, 0.35],
    statusLabel: '标准物理',
  },
  fire: {
    id: 'fire', name: '🔥 烈焰', badge: 'FIRE', hex: '#ff551a',
    glowLinear: [1.0, 0.24, 0.02],
    bladeTint: [0.95, 0.32, 0.08],
    emissiveBase: 1.65,
    lightCol: [1.0, 0.42, 0.10], lightInt: 1.35,
    slashCol: [2.85, 0.85, 0.16],
    projCol: [2.95, 0.92, 0.18],
    heavyCol: [3.2, 0.68, 0.12],
    statusLabel: '灼烧引爆 (+18% 持续火伤)',
  },
  ice: {
    id: 'ice', name: '❄️ 寒冰', badge: 'ICE', hex: '#38e8ff',
    glowLinear: [0.16, 0.84, 1.0],
    bladeTint: [0.46, 0.90, 1.0],
    emissiveBase: 1.55,
    lightCol: [0.28, 0.86, 1.0], lightInt: 1.25,
    slashCol: [0.42, 2.45, 3.1],
    projCol: [0.55, 2.45, 3.1],
    heavyCol: [0.38, 2.15, 3.2],
    statusLabel: '极寒霜冻 (命中减速 35%)',
  },
  lightning: {
    id: 'lightning', name: '⚡ 雷电', badge: 'VOLT', hex: '#a855ff',
    glowLinear: [0.46, 0.34, 1.0],
    bladeTint: [0.58, 0.62, 1.0],
    emissiveBase: 1.85,
    lightCol: [0.52, 0.68, 1.0], lightInt: 1.45,
    slashCol: [0.85, 1.45, 3.3],
    projCol: [0.95, 1.65, 3.3],
    heavyCol: [1.25, 0.85, 3.4],
    statusLabel: '高压电弧 (+35% 破防削韧)',
  },
};

export function xformLocalPt(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

// ─── 3D ELEMENTAL WEAPON AURA & LIGHTNING BOLT VFX SYSTEM ────────────────────
export function createElementalWeaponVFX() {
  const flames = [];  // Blackbody rising fire tongues (FX Mode 4)
  const mists = [];   // Cold frost mist puffs (FX Mode 3)
  const sparks = [];  // Embers / Ice shards / Electric sparks (FX Mode 1)
  const bolts = [];   // Live 3D jagged lightning arc polylines (FX Mode 0)
  let emitAcc = 0;

  function emitWeaponAura(handMat, weaponId, elementId, dt) {
    if (!handMat || !elementId || elementId === 'none' || !weaponId || weaponId === 'none') return;
    const spec = SD_WEAPON_CATALOG[weaponId];
    if (!spec || !spec.glowBounds) return;
    const [bMin, bMax] = spec.glowBounds;
    const zSpan = Math.max(0.25, bMax[2] - bMin[2]);
    const densityMul = Math.min(4.2, 0.85 + zSpan * 0.72);

    emitAcc += dt * 36 * densityMul;
    const count = Math.min(8, Math.floor(emitAcc));
    emitAcc -= count;

    const randOnZone = () => {
      const u = Math.random();
      const lx = bMin[0] + (bMax[0] - bMin[0]) * Math.random();
      const ly = bMin[1] + (bMax[1] - bMin[1]) * Math.random();
      const lz = bMin[2] + (bMax[2] - bMin[2]) * u;
      return xformLocalPt(handMat, lx, ly, lz);
    };

    if (elementId === 'fire') {
      for (let i = 0; i < count; i++) {
        const p = randOnZone();
        if (flames.length < 85 && Math.random() < 0.56) {
          flames.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 0.30, vy: 0.70 + Math.random() * 0.78, vz: (Math.random() - 0.5) * 0.30,
            size: 0.14 + Math.random() * 0.11, grow: 0.15,
            r: 0.80, g: 0.50, b: 0.22,
            life: 0.14 + Math.random() * 0.09, maxLife: 0.23, seed: (Math.random() * 250) | 0,
          });
        }
        if (sparks.length < 120 && Math.random() < 0.62) {
          sparks.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 1.35, vy: 1.15 + Math.random() * 1.45, vz: (Math.random() - 0.5) * 1.35,
            g: -1.5, r: 2.2, gr: 0.92, b: 0.18,
            size: 0.065 + Math.random() * 0.05, life: 0.20 + Math.random() * 0.14, maxLife: 0.34,
          });
        }
      }
    } else if (elementId === 'ice') {
      for (let i = 0; i < count; i++) {
        const p = randOnZone();
        if (mists.length < 80 && Math.random() < 0.52) {
          mists.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 0.32, vy: -0.32 - Math.random() * 0.38, vz: (Math.random() - 0.5) * 0.32,
            size: 0.19 + Math.random() * 0.14, grow: 0.32,
            r: 0.45, g: 0.88, b: 1.0, alpha: 0.25,
            life: 0.26 + Math.random() * 0.15, maxLife: 0.41, seed: (Math.random() * 250) | 0,
          });
        }
        if (sparks.length < 120 && Math.random() < 0.60) {
          sparks.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 0.82, vy: -0.70 - Math.random() * 0.82, vz: (Math.random() - 0.5) * 0.82,
            g: -2.0, r: 0.65, gr: 1.95, b: 2.55,
            size: 0.065 + Math.random() * 0.05, life: 0.28 + Math.random() * 0.16, maxLife: 0.44,
          });
        }
      }
    } else if (elementId === 'lightning') {
      // Spawn crackling 3D jagged lightning bolts leaping strictly along the weapon's glowBounds (scales to full 5.5m blade!)
      const maxBolts = zSpan > 3.5 ? 6 : 4;
      if (bolts.length < maxBolts && Math.random() < dt * 20 * densityMul) {
        const segs = Math.max(6, Math.min(16, Math.round(5 + zSpan * 2.5)));
        const z0 = bMin[2] + (bMax[2] - bMin[2]) * (Math.random() * 0.22);
        const z1 = bMin[2] + (bMax[2] - bMin[2]) * (0.68 + Math.random() * 0.32);
        const midX = (bMin[0] + bMax[0]) * 0.5;
        const midY = (bMin[1] + bMax[1]) * 0.5;
        const pts = [];
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const jitter = (s === 0 || s === segs) ? 0.03 : (0.14 + 0.12 * Math.sin(t * Math.PI));
          const lx = midX + (Math.random() - 0.5) * 2 * jitter;
          const ly = midY + (Math.random() - 0.5) * 2 * jitter;
          const lz = z0 + (z1 - z0) * t;
          pts.push(xformLocalPt(handMat, lx, ly, lz));
        }
        bolts.push({
          pts,
          life: 0.075 + Math.random() * 0.06,
          maxLife: 0.135,
          col: Math.random() < 0.35 ? [1.6, 0.75, 3.4] : [0.55, 2.0, 3.5],
        });
      }
      for (let i = 0; i < count; i++) {
        if (sparks.length < 220 && Math.random() < 0.72) {
          const p = randOnZone();
          sparks.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 4.8, vy: (Math.random() - 0.5) * 4.8, vz: (Math.random() - 0.5) * 4.8,
            g: 0, r: 1.25, gr: 1.85, b: 3.4,
            size: 0.09 + Math.random() * 0.07, life: 0.16 + Math.random() * 0.12, maxLife: 0.28,
          });
        }
      }
    }
  }

  function getDynamicLight(handMat, weaponId, elementId, time) {
    if (!handMat || !elementId || elementId === 'none' || !weaponId || weaponId === 'none') return null;
    const el = WEAPON_ELEMENTS[elementId];
    const spec = SD_WEAPON_CATALOG[weaponId];
    if (!el || !el.lightCol || !spec || !spec.glowBounds) return null;
    const [bMin, bMax] = spec.glowBounds;
    const mid = xformLocalPt(handMat, (bMin[0] + bMax[0]) * 0.5, (bMin[1] + bMax[1]) * 0.5, (bMin[2] + bMax[2]) * 0.55);
    const flicker = elementId === 'lightning'
      ? (0.72 + Math.random() * 0.55)
      : elementId === 'fire'
        ? (0.86 + Math.sin(time * 22) * 0.14 + Math.random() * 0.12)
        : (0.92 + Math.sin(time * 4.5) * 0.08);
    return {
      x: mid[0], y: mid[1], z: mid[2],
      r: 7.5, cr: el.lightCol[0], cg: el.lightCol[1], cb: el.lightCol[2],
      intensity: el.lightInt * flicker,
    };
  }

  function step(dt) {
    for (let i = flames.length - 1; i >= 0; i--) {
      const f = flames[i]; f.life -= dt;
      if (f.life <= 0) { flames.splice(i, 1); continue; }
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.size += f.grow * dt;
    }
    for (let i = mists.length - 1; i >= 0; i--) {
      const m = mists[i]; m.life -= dt;
      if (m.life <= 0) { mists.splice(i, 1); continue; }
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; m.size += m.grow * dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      bolts[i].life -= dt;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }
  }

  function clear() {
    flames.length = 0; mists.length = 0; sparks.length = 0; bolts.length = 0;
  }

  function render(engine, vpMat, camRight, camUp, time) {
    const pushBill = (x, y, z, size, r, g, b, a, seed = -1) => {
      const hs = size * 0.5;
      const rx = camRight[0] * hs, ry = camRight[1] * hs, rz = camRight[2] * hs;
      const ux = camUp[0] * hs, uy = camUp[1] * hs, uz = camUp[2] * hs;
      const p0 = [x - rx - ux, y - ry - uy, z - rz - uz], p1 = [x + rx - ux, y + ry - uy, z + rz - uz];
      const p2 = [x + rx + ux, y + ry + uy, z + rz + uz], p3 = [x - rx + ux, y - ry + uy, z - rz + uz];
      if (seed >= 0) engine.fxQuadSeeded(p0, p1, p2, p3, r, g, b, a, seed);
      else engine.fxQuad(p0, p1, p2, p3, r, g, b, a);
    };

    // 1. Cold Frost Volumetric Mist (FX Mode 3)
    if (mists.length > 0) {
      engine.fxReset();
      for (const m of mists) {
        const k = m.life / m.maxLife;
        const fade = Math.min(1, (1 - k) * 5) * Math.pow(k, 0.75);
        pushBill(m.x, m.y, m.z, m.size, m.r, m.g, m.b, m.alpha * fade, m.seed);
      }
      engine.fxFlush(vpMat, 3, false, { time, softDepth: false });
    }

    // 2. Blackbody Fire Tongues (FX Mode 4)
    if (flames.length > 0) {
      engine.fxReset();
      for (const f of flames) {
        const k = Math.max(0, Math.min(1, f.life / f.maxLife));
        pushBill(f.x, f.y, f.z, f.size, f.r, f.g, f.b, Math.min(1, k * 1.15), f.seed);
      }
      engine.fxFlush(vpMat, 4, false, { time, softDepth: false });
    }

    // 3. 3D Crackling Lightning Arcs (FX Mode 0 Additive Ribbons)
    if (bolts.length > 0) {
      engine.fxReset();
      for (const bt of bolts) {
        const a = Math.max(0, bt.life / bt.maxLife);
        for (let i = 1; i < bt.pts.length; i++) {
          const p0 = bt.pts[i - 1], p1 = bt.pts[i];
          const wO = 0.036, wC = 0.014;
          const ox = camUp[0] * wO, oy = camUp[1] * wO, oz = camUp[2] * wO;
          const cx = camUp[0] * wC, cy = camUp[1] * wC, cz = camUp[2] * wC;
          engine.fxQuad(
            [p0[0] - ox, p0[1] - oy, p0[2] - oz], [p1[0] - ox, p1[1] - oy, p1[2] - oz],
            [p1[0] + ox, p1[1] + oy, p1[2] + oz], [p0[0] + ox, p0[1] + oy, p0[2] + oz],
            bt.col[0] * 0.75, bt.col[1] * 0.75, bt.col[2] * 0.75, a * 0.76
          );
          engine.fxQuad(
            [p0[0] - cx, p0[1] - cy, p0[2] - cz], [p1[0] - cx, p1[1] - cy, p1[2] - cz],
            [p1[0] + cx, p1[1] + cy, p1[2] + cz], [p0[0] + cx, p0[1] + cy, p0[2] + cz],
            2.1, 2.1, 2.4, a * 0.85
          );
        }
      }
      engine.fxFlush(vpMat, 0, true);
    }

    // 4. Embers / Ice Shards / Electric Sparks (FX Mode 1 Additive)
    if (sparks.length > 0) {
      engine.fxReset();
      for (const s of sparks) {
        pushBill(s.x, s.y, s.z, s.size, s.r, s.gr, s.b, Math.max(0, s.life / s.maxLife), -1);
      }
      engine.fxFlush(vpMat, 1, true);
    }
  }

  return { emitWeaponAura, getDynamicLight, step, clear, render };
}
