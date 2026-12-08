// Shared Cross-Kit Modular GLB Mecha Registry (7 Real .glb Kits!), Normalized Socket Assembler & Paint/Ion Engine
// Powers BOTH the 3D Customizer Hangar (assembly-preview.html) AND live Open-World Extraction Combat (src/game3d.js)!
//
// 7 Full Cross-Kit .glb Mecha Kits (all aligned to Canonical Space!):
//   1. base     - 废土素体 (extracted matte prototype frame from crimson-mecha.glb)
//   2. iron     - 铁卫 (assets/models/iron-vanguard.glb)
//   3. crimson  - 赤曜吕布 (assets/models/crimson-mecha.glb)
//   4. qinglong - 疾风·青龙关羽 (assets/models/qinglong-mecha.glb)
//   5. baihu    - 雷电·白虎赵云 (assets/models/baihu-mecha.glb)
//   6. gold     - 金翼圣将 (assets/models/gold-wing-mecha.glb, normalized 0.78x)
//   7. abyss    - 渊狱·赤狱魔将 (assets/models/abyss-mecha.glb)

import { loadGLB } from './glb-loader.js';
import { mat4Translate, mat4Scale, mat4RotateX, mat4RotateY, mat4RotateZ } from './math.js';

export const CUSTOM_BUILD_STORAGE_KEY = 'sdg_custom_mecha_v1';

export const PAINT_SCHEMES = {
  original:  { id: 'original',  name: '原厂涂装', badge: 'RAW MIX',  accent: '#6ef6ff' },
  wasteland: { id: 'wasteland', name: '废土军绿', badge: 'COMMON',   accent: '#94a3b8' },
  cobalt:    { id: 'cobalt',    name: '寒霜钴蓝', badge: 'UNCOMMON', accent: '#38bdf8' },
  crimson:   { id: 'crimson',   name: '赤曜红黑', badge: 'RARE',     accent: '#ff4d6a' },
  emerald:   { id: 'emerald',   name: '青龙墨绿', badge: 'RARE',     accent: '#34d399' },
  lightning: { id: 'lightning', name: '白虎雷银', badge: 'EPIC',     accent: '#7dd3fc' },
  imperial:  { id: 'imperial',  name: '曜黑鎏金', badge: 'LEGEND',   accent: '#ffcf5c' },
};

// Clean game-native 7-slot definitions (Ranged Gun [J] & Melee Blade/Polearm [K] independent!)
export const MODULAR_SLOTS = [
  { key: 'head',     code: 'HD-01', label: '头部战盔', short: '头' },
  { key: 'body',     code: 'BD-02', label: '核心躯干', short: '躯' },
  { key: 'arms',     code: 'AM-03', label: '肩甲战臂', short: '臂' },
  { key: 'backpack', code: 'BP-04', label: '推进背包', short: '背' },
  { key: 'ranged',   code: 'RG-05', label: '远程枪械', short: '枪' },
  { key: 'melee',    code: 'ML-06', label: '近战武装', short: '刃' },
  { key: 'shield',   code: 'SH-07', label: '副手盾甲', short: '盾' },
];

export const PART_CATALOG = {
  head: [
    { id: 'white_sd', kit: 'white_sd', name: '白甲厚装素体盔',   rarity: 'common' },
    { id: 'base',     kit: 'base',     name: '废土素体战盔',     rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '玄甲铁卫独眼盔',   rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜吕布双翎冠',   rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '青龙关羽偃月冠',   rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '白虎赵云雷银盔',   rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '金翼圣将翡翠冠',   rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '渊狱魔将鬼角冠',   rarity: 'legendary' },
  ],
  body: [
    { id: 'white_sd', kit: 'white_sd', name: '白甲厚装素体躯干', rarity: 'common' },
    { id: 'base',     kit: 'base',     name: '废土素体骨架',     rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '玄甲铁卫重装躯干', rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜电镀龙鳞身躯', rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '青龙疾风翡翠躯干', rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '白虎雷电疾行躯干', rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '金翼圣将黄金躯干', rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '渊狱魔将黑曜炉心', rarity: 'legendary' },
  ],
  arms: [
    { id: 'white_sd', kit: 'white_sd', name: '白甲厚装素体战臂', rarity: 'common' },
    { id: 'base',     kit: 'base',     name: '废土工业素臂',     rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '玄甲铁卫重炮臂',   rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜龙鳞晶臂',     rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '青龙鎏金偃月臂',   rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '白虎雷弧电掣臂',   rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '金翼赤鳞翡翠臂',   rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '渊狱焚天魔爪臂',   rarity: 'legendary' },
  ],
  backpack: [
    { id: 'white_sd', kit: 'white_sd', name: '白甲裸背接口',     rarity: 'common' },
    { id: 'base',     kit: 'base',     name: '老旧民用推进包',   rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '铁卫双喷口推进包', rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜 4 喷口短晶翼', rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '青龙疾风青翎翼',   rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '白虎雷光瞬影翼',   rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '金翼·烈日大金翼',  rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '渊狱·魔炎焚天翼',  rarity: 'legendary' },
  ],
  ranged: [
    { id: 'base',     kit: null,       name: '废土生锈小手枪',   rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '铁卫实弹突击枪',   rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜光束脉冲枪',   rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '青龙疾风连发弩',   rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '白虎雷电速射枪',   rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '金翼·烈日光束炮',  rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '渊狱·魔炎射线炮',  rarity: 'legendary' },
  ],
  melee: [
    { id: 'base',     kit: null,       name: '废土铁管短刃',     rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '铁卫重型战斧',     rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜·方天画戟',    rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '疾风·青龙偃月刀',  rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '雷电·亮银龙胆枪',  rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '鎏金·烈日长戟',    rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '渊狱·灭世魔刃',    rarity: 'legendary' },
  ],
  weapon: [
    { id: 'none',     kit: null,       name: '空手',             rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '铁卫步枪',         rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜方天画戟',     rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '青龙偃月刀',       rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '白虎龙胆枪',       rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '金翼烈日长戟',     rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '赤狱灭世魔刃',     rarity: 'legendary' },
  ],
  shield: [
    { id: 'base',     kit: null,       name: '废土铁皮小盾',     rarity: 'common' },
    { id: 'iron',     kit: 'iron',     name: '铁卫铆钉装甲盾',   rarity: 'uncommon' },
    { id: 'crimson',  kit: 'crimson',  name: '赤曜龙纹臂盾',     rarity: 'rare' },
    { id: 'qinglong', kit: 'qinglong', name: '青龙御风玉盾',     rarity: 'rare' },
    { id: 'baihu',    kit: 'baihu',    name: '白虎雷磁偏转盾',   rarity: 'epic' },
    { id: 'goldwing', kit: 'gold',     name: '金翼·烈日重型臂盾', rarity: 'legendary' },
    { id: 'abyss',    kit: 'abyss',    name: '渊狱·黑曜魔盾',    rarity: 'legendary' },
  ],
};

export const MECHA_PRESETS = {
  starter: {
    name: '废土素体',
    head: 'base', body: 'base', arms: 'base', backpack: 'none', weapon: 'none', shield: 'none',
    paint: 'wasteland', ionFx: false,
  },
  iron_full: {
    name: '玄甲铁卫完全体',
    head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', weapon: 'iron', shield: 'iron',
    paint: 'original', ionFx: false,
  },
  crimson_full: {
    name: '赤曜吕布完全体',
    head: 'crimson', body: 'crimson', arms: 'crimson', backpack: 'crimson', weapon: 'crimson', shield: 'crimson',
    paint: 'original', ionFx: false,
  },
  qinglong_full: {
    name: '疾风·青龙关羽',
    head: 'qinglong', body: 'qinglong', arms: 'qinglong', backpack: 'qinglong', weapon: 'qinglong', shield: 'qinglong',
    paint: 'original', ionFx: false,
  },
  baihu_full: {
    name: '雷电·白虎赵云',
    head: 'baihu', body: 'baihu', arms: 'baihu', backpack: 'baihu', weapon: 'baihu', shield: 'baihu',
    paint: 'original', ionFx: true,
  },
  gold_full: {
    name: '金翼圣将完全体',
    head: 'goldwing', body: 'goldwing', arms: 'goldwing', backpack: 'goldwing', weapon: 'goldwing', shield: 'goldwing',
    paint: 'original', ionFx: true,
  },
  abyss_full: {
    name: '渊狱·赤狱魔将',
    head: 'abyss', body: 'abyss', arms: 'abyss', backpack: 'abyss', weapon: 'abyss', shield: 'abyss',
    paint: 'original', ionFx: true,
  },
  ultimate_hybrid: {
    name: '终极混搭·金翼赤曜神机',
    head: 'crimson', body: 'abyss', arms: 'baihu', backpack: 'goldwing', weapon: 'qinglong', shield: 'goldwing',
    paint: 'imperial', ionFx: true,
  },
};

export function loadSavedCustomBuild() {
  try {
    const raw = localStorage.getItem(CUSTOM_BUILD_STORAGE_KEY);
    if (raw) return { ...MECHA_PRESETS.ultimate_hybrid, ...JSON.parse(raw) };
  } catch (_) {}
  return { ...MECHA_PRESETS.ultimate_hybrid };
}

export function saveCustomBuild(build) {
  try { localStorage.setItem(CUSTOM_BUILD_STORAGE_KEY, JSON.stringify(build)); } catch (_) {}
}

// ─── MATERIAL REMAPPER FOR UNIFIED PAINT SCHEMES ──────────────────────────────
function makePaintMapper(paintId, isBaseKit) {
  return (matName, m) => {
    const n = (matName || '').toLowerCase();
    const eff = (paintId === 'original' && isBaseKit) ? 'wasteland' : paintId;
    const isGlow = (
      n === 'optic' || n === 'greenlight' || n === 'emerald' || n === 'cyan' ||
      n === 'ice' || n === 'teal' || n === 'exhaust' || n === 'redglow' ||
      n === 'ember' || n === 'glassred' || n === 'violet' || n === 'glass'
    );

    if (eff === 'original') {
      if (isGlow) return { ...m, em: Math.max(m.em, n === 'redglow' || n === 'ember' ? 1.15 : 0.65) };
      return m;
    }

    const isPrimary = (
      n === 'red' || n === 'redlight' || n === 'gold' || n === 'goldlight' ||
      n === 'olive' || n === 'lightolive' || n === 'jade' || n === 'pearl' ||
      n === 'white' || n === 'burgundy' || n === 'obsidian'
    );
    const isSecondary = (n === 'ruby' || n === 'amber' || n === 'brass' || n === 'blue' || n === 'navy' || n === 'shadowgreen' || n === 'bronze' || n === 'rust');
    const isTrim = (n === 'silver' || n === 'lightgold');

    if (eff === 'wasteland') {
      if (isPrimary) return { col: [0.14, 0.17, 0.13], met: 0.34, rough: 0.60, em: 0 };
      if (isSecondary) return { col: [0.07, 0.09, 0.08], met: 0.42, rough: 0.62, em: 0 };
      if (isTrim) return { col: [0.30, 0.33, 0.36], met: 0.28, rough: 0.56, em: 0 };
      if (n === 'optic' || n === 'redglow' || n === 'exhaust') return { col: [0.92, 0.44, 0.06], met: 0.2, rough: 0.26, em: 0.9 };
      if (isGlow) return { col: [0.16, 0.19, 0.21], met: 0.45, rough: 0.50, em: 0 };
      return m;
    }
    if (eff === 'cobalt') {
      if (isPrimary) return { col: [0.06, 0.20, 0.42], met: 0.68, rough: 0.28, em: 0 };
      if (isSecondary) return { col: [0.02, 0.08, 0.20], met: 0.72, rough: 0.30, em: 0 };
      if (isTrim) return { col: [0.76, 0.80, 0.86], met: 0.75, rough: 0.24, em: 0 };
      if (isGlow) return { col: [0.10, 0.90, 0.72], met: 0.22, rough: 0.16, em: 1.55 };
      return m;
    }
    if (eff === 'crimson') {
      if (isPrimary) return { col: [0.64, 0.01, 0.02], met: 0.74, rough: 0.24, em: 0 };
      if (isSecondary) return { col: [0.16, 0.005, 0.02], met: 0.76, rough: 0.26, em: 0 };
      if (isGlow) return { col: [0.10, 0.82, 1.0], met: 0.25, rough: 0.14, em: 1.45 };
      return m;
    }
    if (eff === 'imperial') {
      if (isPrimary) return { col: [0.04, 0.045, 0.06], met: 0.78, rough: 0.22, em: 0 };
      if (isSecondary) return { col: [0.02, 0.025, 0.035], met: 0.80, rough: 0.24, em: 0 };
      if (isTrim || n === 'gold' || n === 'goldlight') return { col: [1.0, 0.48, 0.02], met: 0.84, rough: 0.20, em: 0.14 };
      if (isGlow) return { col: [0.16, 0.94, 1.0], met: 0.25, rough: 0.14, em: 1.85 };
      return m;
    }
    if (eff === 'emerald') {
      if (isPrimary) return { col: [0.01, 0.24, 0.11], met: 0.72, rough: 0.24, em: 0 };
      if (isSecondary) return { col: [0.005, 0.11, 0.06], met: 0.75, rough: 0.26, em: 0 };
      if (isTrim) return { col: [0.98, 0.50, 0.03], met: 0.82, rough: 0.22, em: 0.06 };
      if (isGlow) return { col: [0.08, 0.95, 0.68], met: 0.22, rough: 0.14, em: 1.65 };
      return m;
    }
    if (eff === 'lightning') {
      if (isPrimary) return { col: [0.84, 0.87, 0.92], met: 0.45, rough: 0.24, em: 0 };
      if (isSecondary) return { col: [0.03, 0.06, 0.20], met: 0.72, rough: 0.26, em: 0 };
      if (isGlow) return { col: [0.22, 0.78, 1.0], met: 0.24, rough: 0.14, em: 1.95 };
      return m;
    }
    return m;
  };
}

// Canonical GLB model paths for the 6 canonical-pivot kits (plus gold-wing-mecha.glb at 0.78x)
const CANONICAL_KIT_URLS = {
  white_sd: './assets/models/white-sd-heavy.glb',
  base:     './assets/models/crimson-mecha.glb',
  iron:     './assets/models/iron-vanguard.glb',
  crimson:  './assets/models/crimson-mecha.glb',
  qinglong: './assets/models/qinglong-mecha.glb',
  baihu:    './assets/models/baihu-mecha.glb',
  abyss:    './assets/models/abyss-mecha.glb',
};

// Exact per-kit Hand-Grip Normalization around canonical fist pivot H = [-1.35, 0.98, 0.46]!
// Maps each .glb polearm/blade's authored tip vector cleanly forward-upward (+Z, +10°) so it NEVER clips legs or aims sideways!
const HAND_GRIP_PIVOT = [-1.35, 0.98, 0.46];
const WEAPON_GRIP_ALIGN = {
  crimson:  { rx:  0.355, ry:  1.539, needsTail: true },
  qinglong: { rx: -0.735, ry:  0.805, needsTail: false },
  baihu:    { rx: -0.448, ry: -1.372, needsTail: false },
  abyss:    { rx: -0.914, ry:  1.234, needsTail: false },
  iron:     { rx: -1.213, ry:  0.890, needsTail: false },
};

const _armMat = new Float32Array(16);
const _handMat = new Float32Array(16);

export function createModularMechaLibrary(gl) {
  const cache = new Map();
  const syncMap = new Map();

  function loadKit(kitKey, paintId = 'original') {
    const cacheKey = `${kitKey}:${paintId}`;
    if (cache.has(cacheKey)) return cache.get(cacheKey);

    let promise;
    if (CANONICAL_KIT_URLS[kitKey]) {
      const isBase = kitKey === 'base';
      promise = loadGLB(gl, CANONICAL_KIT_URLS[kitKey], {
        classify(_grp, nodeName, matName) {
          if (nodeName === 'Wing L') return isBase ? null : 'plumeL';
          if (nodeName === 'Wing R') return isBase ? null : 'plumeR';
          if (nodeName === 'Helmet') return 'head';
          if (nodeName === 'Torso') return 'torso';
          if (nodeName === 'Pelvis' || nodeName === 'Rear Skirt') return 'pelvis';
          if (nodeName === 'Leg L' || nodeName === 'Boot L') return 'legWpn';
          if (nodeName === 'Leg R' || nodeName === 'Boot R') return 'legShd';
          if (nodeName === 'Backpack') return 'backpack';
          if (nodeName === 'Wing_L') return isBase ? null : 'wingWpn';
          if (nodeName === 'Wing_R') return isBase ? null : 'wingShd';
          if (nodeName === 'Weapon') return isBase ? null : 'weapon';
          if (nodeName === 'Shield') return isBase ? null : 'shield';
          if (nodeName === 'Arm L' || nodeName === 'Pauldron L') {
            if (isBase && (matName === 'cyan' || matName === 'ice' || matName === 'teal')) return null;
            return 'armWpn';
          }
          if (nodeName === 'Arm R' || nodeName === 'Pauldron R') {
            if (isBase && (matName === 'cyan' || matName === 'ice' || matName === 'teal')) return null;
            return 'armShd';
          }
          return 'torso';
        },
        mapMaterial: makePaintMapper(paintId, isBase),
      }).then((m) => ({
        kitKey,
        scale: 1.0,
        groups: m.groups,
        slotOffset: {
          head: [0, 0, 0], body: [0, 0, 0], arms: [0, 0, 0],
          backpack: [0, 0, 0], weapon: [0, 0, 0], shield: [0, 0, 0],
        },
      }));
    } else if (kitKey === 'gold') {
      promise = loadGLB(gl, './assets/models/gold-wing-mecha.glb', {
        classify(grp) {
          if (grp.includes('Helmet')) return 'head';
          if (grp.includes('Pelvis')) return 'pelvis';
          if (grp.includes('Leg L') || grp.includes('Boot L')) return 'legWpn';
          if (grp.includes('Leg R') || grp.includes('Boot R')) return 'legShd';
          if (grp.includes('L · Articulated') || grp.includes('L · Dragon')) return 'armWpn';
          if (grp.includes('R · Articulated') || grp.includes('R · Dragon')) return 'armShd';
          if (grp.includes('Backpack')) return 'backpack';
          if (grp.includes('L · Sunburst wing')) return 'wingWpn';
          if (grp.includes('R · Sunburst wing')) return 'wingShd';
          if (grp.includes('Ceremonial staff')) return 'weapon';
          if (grp.includes('Sun guard')) return 'shield';
          return 'torso';
        },
        mapMaterial: makePaintMapper(paintId, false),
      }).then((m) => ({
        kitKey,
        scale: 0.78,
        groups: m.groups,
        slotOffset: {
          head: [0, -0.08, -0.14],
          body: [0, 0.0, -0.06],
          arms: [0, -0.06, -0.10],
          backpack: [0, 0.02, -0.06],
          weapon: [0.06, 0.02, -0.12],
          shield: [-0.20, -0.02, 0.04],
        },
      }));
    } else {
      return loadKit('base', paintId);
    }

    cache.set(cacheKey, promise);
    promise.then((res) => syncMap.set(cacheKey, res)).catch(() => {});
    return promise;
  }

  async function ensureBuildLoaded(build) {
    const paint = build.paint || 'original';
    const needed = new Set();
    for (const s of MODULAR_SLOTS) {
      const val = build[s.key] ?? (s.key === 'ranged' || s.key === 'melee' ? build.weapon : null);
      const opt = PART_CATALOG[s.key].find((o) => o.id === val);
      if (opt && opt.kit) needed.add(opt.kit);
    }
    const loaded = {};
    await Promise.all([...needed].map(async (k) => { loaded[k] = await loadKit(k, paint); }));
    return loaded;
  }

  function getLoadedSync(kitKey, paintId = 'original') {
    const key = `${kitKey}:${paintId}`;
    if (!syncMap.has(key)) {
      syncMap.set(key, null);
      loadKit(kitKey, paintId);
    }
    return syncMap.get(key);
  }

  function drawArticulatedModularMecha(drawBucketFn, scratchMat, rootMat, torsoMat, build, anim = {}) {
    const paint = build.paint || 'original';
    const getSlotKit = (slotKey, overrideId = null) => {
      const val = overrideId ?? build[slotKey];
      const opt = PART_CATALOG[slotKey] && PART_CATALOG[slotKey].find((o) => o.id === val);
      if (!opt || !opt.kit) return null;
      return getLoadedSync(opt.kit, paint);
    };

    const bodyKit = getSlotKit('body');
    const headKit = getSlotKit('head');
    const armsKit = getSlotKit('arms');
    const bpKit = getSlotKit('backpack');
    // Support BOTH legacy 6-slot `build.weapon` AND new 7-slot `build.ranged` / `build.melee` (swaps visibly during melee!)
    const activeWpnSlot = anim.preferMeleeMesh ? 'melee' : 'ranged';
    const wpnKit = build.melee || build.ranged
      ? (getSlotKit(activeWpnSlot) || getSlotKit(activeWpnSlot === 'melee' ? 'ranged' : 'melee'))
      : getSlotKit('weapon');
    const shdKit = getSlotKit('shield');
    if (!bodyKit) return false;

    const drawInCanonical = (parentMat, kit, slotName, bucketName, px, py, pz, rx, ry, rz) => {
      const bucket = kit && kit.groups[bucketName];
      if (!bucket) return;
      const off = kit.slotOffset[slotName] || [0, 0, 0];
      const sc = kit.scale;
      mat4Translate(scratchMat, parentMat, px, py, pz);
      if (ry) mat4RotateY(scratchMat, scratchMat, ry);
      if (rx) mat4RotateX(scratchMat, scratchMat, rx);
      if (rz) mat4RotateZ(scratchMat, scratchMat, rz);
      mat4Translate(scratchMat, scratchMat, -px + off[0], -py + off[1], -pz + off[2]);
      if (sc !== 1.0) mat4Scale(scratchMat, scratchMat, sc, sc, sc);
      drawBucketFn(bucket, scratchMat);
    };

    const {
      legAngWpn = 0, legAngShd = 0, legSplay = 0,
      headPitch = 0, headYaw = 0,
      plumeSway = 0, plumePitch = 0,
      wingFlare = 0.14, wingDrift = 0,
      armPitch = 0, armYaw = 0, armRoll = 0,
      shPitch = 0, shYaw = 0, shRoll = 0,
      hideGlbWeapon = false,
      wristYaw = 0,
      wristPitchComp = 0,
      outHandMat = null,
      outWpnMeta = null,
    } = anim;

    drawInCanonical(rootMat, bodyKit, 'body', 'pelvis', 0, 1.19, -0.02, 0, 0, 0);
    drawInCanonical(rootMat, bodyKit, 'body', 'legWpn', -0.54, 0.93, -0.04, legAngWpn, 0, -legSplay);
    drawInCanonical(rootMat, bodyKit, 'body', 'legShd',  0.54, 0.93, -0.04, legAngShd, 0,  legSplay);
    drawInCanonical(torsoMat, bodyKit, 'body', 'torso', 0, 1.42, -0.03, 0, 0, 0);

    if (headKit) {
      drawInCanonical(torsoMat, headKit, 'head', 'head', 0, 2.03, -0.02, headPitch, headYaw, 0);
      drawInCanonical(torsoMat, headKit, 'head', 'plumeL', -0.42, 3.12, -0.06, plumePitch, headYaw * 0.5, -plumeSway);
      drawInCanonical(torsoMat, headKit, 'head', 'plumeR',  0.42, 3.12, -0.06, plumePitch, headYaw * 0.5,  plumeSway);
    }
    if (bpKit) {
      drawInCanonical(torsoMat, bpKit, 'backpack', 'backpack', 0, 1.74, -0.62, 0, 0, 0);
      drawInCanonical(torsoMat, bpKit, 'backpack', 'wingWpn', -0.48, 1.82, -0.64, 0.06 * wingFlare, -wingFlare,  wingFlare * 0.28 + wingDrift);
      drawInCanonical(torsoMat, bpKit, 'backpack', 'wingShd',  0.48, 1.82, -0.64, 0.06 * wingFlare,  wingFlare, -wingFlare * 0.28 + wingDrift);
    }

    // Build exact right-arm matrix around Shoulder Pivot S = [-0.84, 1.74, -0.04]
    const sx = -0.84, sy = 1.74, sz = -0.04;
    mat4Translate(_armMat, torsoMat, sx, sy, sz);
    if (armYaw) mat4RotateY(_armMat, _armMat, armYaw);
    if (armPitch) mat4RotateX(_armMat, _armMat, armPitch);
    if (armRoll) mat4RotateZ(_armMat, _armMat, armRoll);
    mat4Translate(_armMat, _armMat, -sx, -sy, -sz);

    if (armsKit) {
      const bucket = armsKit.groups.armWpn;
      if (bucket) {
        const off = armsKit.slotOffset.arms || [0, 0, 0];
        mat4Translate(scratchMat, _armMat, off[0], off[1], off[2]);
        if (armsKit.scale !== 1.0) mat4Scale(scratchMat, scratchMat, armsKit.scale, armsKit.scale, armsKit.scale);
        drawBucketFn(bucket, scratchMat);
      }
    }

    // Exact world-space Hand-Grip Matrix at fist center H = [-1.35, 0.98, 0.46]!
    const [hx, hy, hz] = HAND_GRIP_PIVOT;
    mat4Translate(_handMat, _armMat, hx, hy, hz);
    if (wristYaw) mat4RotateY(_handMat, _handMat, wristYaw);
    if (wristPitchComp) mat4RotateX(_handMat, _handMat, wristPitchComp);
    if (outHandMat) outHandMat.set(_handMat);

    // Draw aligned .GLB Melee Weapon locked cleanly inside fist H (unless overridden by 3D Rifle/Bazooka!)
    const align = wpnKit ? WEAPON_GRIP_ALIGN[wpnKit.kitKey] : null;
    if (outWpnMeta) {
      outWpnMeta.needsTail = !hideGlbWeapon && !!(align && align.needsTail);
      outWpnMeta.kitKey = wpnKit ? wpnKit.kitKey : null;
    }
    if (wpnKit && !hideGlbWeapon) {
      const bucket = wpnKit.groups.weapon;
      if (bucket) {
        const off = wpnKit.slotOffset.weapon || [0, 0, 0];
        if (align) {
          // Rotate weapon cleanly around fist pivot H (inheriting wristYaw & wristPitchComp) so blade/spear points dead straight forward (+Z)!
          scratchMat.set(_handMat);
          if (align.rx) mat4RotateX(scratchMat, scratchMat, align.rx);
          if (align.ry) mat4RotateY(scratchMat, scratchMat, align.ry);
          mat4Translate(scratchMat, scratchMat, -hx + off[0], -hy + off[1], -hz + off[2]);
        } else {
          mat4Translate(scratchMat, _armMat, off[0], off[1], off[2]);
        }
        if (wpnKit.scale !== 1.0) mat4Scale(scratchMat, scratchMat, wpnKit.scale, wpnKit.scale, wpnKit.scale);
        drawBucketFn(bucket, scratchMat);
      }
    }

    if (armsKit) drawInCanonical(torsoMat, armsKit, 'arms', 'armShd', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll);
    if (shdKit)  drawInCanonical(torsoMat, shdKit,  'shield', 'shield', 0.84, 1.74, -0.04, shPitch, shYaw, shRoll);

    return true;
  }

  return { loadKit, ensureBuildLoaded, drawArticulatedModularMecha };
}
