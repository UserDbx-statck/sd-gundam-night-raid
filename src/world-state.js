// Infinite Apocalyptic Open-World Extraction & Base Raid Data Layer (v3 — 7 Slots + White Starter Kit + Melee Styles!)
// - 7 Independent Slots: head, body, arms, backpack, ranged [J], melee [K], shield [H]
// - Complete 7-Piece White-Quality Starter Loadout (slow rusty pistol, 1-hit iron dagger, weak civilian short-dash pack, tin shield)
// - 4 Distinct Melee Weapon Styles: dagger / axe / blade (360° whirlwind!) / spear (piercing lance thrusts!)
// - Rarity-Driven Attack VFX Scaling (common -> uncommon -> rare -> epic -> legendary)
// - Diablo-Style Random Affixes driving HP, SPD, ATK, ASPD, CRIT, U/I Skill Range, Cast Speed & Power!

import { MODULAR_SLOTS, PART_CATALOG, PAINT_SCHEMES } from './modular-mecha.js';

export const OPEN_WORLD_SAVE_KEY = 'sdg_infinite_world_v3';

export const RARITY_META = {
  common:    { id: 'common',    rank: 0, label: '普通 COMMON',    short: '白', color: '#cbd5e1', rgb: [0.82, 0.86, 0.92], affixCount: 0, salvageCores: 2 },
  uncommon:  { id: 'uncommon',  rank: 1, label: '精良 UNCOMMON',  short: '蓝', color: '#38bdf8', rgb: [0.28, 0.85, 1.00], affixCount: 1, salvageCores: 4 },
  rare:      { id: 'rare',      rank: 2, label: '稀有 RARE',      short: '紫', color: '#c084fc', rgb: [0.82, 0.42, 1.00], affixCount: 2, salvageCores: 7 },
  epic:      { id: 'epic',      rank: 3, label: '史诗 EPIC',      short: '粉', color: '#f472b6', rgb: [1.00, 0.42, 0.76], affixCount: 2, salvageCores: 11 },
  legendary: { id: 'legendary', rank: 4, label: '传说 LEGENDARY', short: '金', color: '#ffd84d', rgb: [1.00, 0.82, 0.25], affixCount: 3, salvageCores: 18 },
};

export const EVO_TIERS = [
  { tier: 0, label: 'Mk-I',      color: '#cbd5e1', mult: 1.00, costNext: 6 },
  { tier: 1, label: 'Mk-II',     color: '#38bdf8', mult: 1.24, costNext: 14 },
  { tier: 2, label: 'OVERDRIVE', color: '#ffd84d', mult: 1.54, costNext: 0 },
];

export const SKILL_NAMES = {
  none:            '未解锁',
  missiles:        '铁卫追踪导弹',
  plasma_barrage:  '赤曜裂地光束阵',
  wind_vortex:     '青龙疾风刃阵',
  lightning_chain: '白虎连锁天雷',
  solar_funnels:   '金翼烈日浮游炮',
  abyss_meteor:    '赤狱焚天陨灭',
};

export const ISKILL_NAMES = {
  none:            '未解锁',
  crimson_burst:   '赤曜·全弹破军',
  azure_tempest:   '青龙·苍穹龙卷',
  thunder_storm:   '白虎·九霄雷狱',
  solar_fullburst: '金翼·烈日极光炮',
  abyss_cataclysm: '赤狱·灭世红莲',
};

export const MELEE_STYLE_LABELS = {
  dagger: '短刃 · 快刺',
  axe:    '重斧 · 猛劈',
  blade:  '大刀 · 360°横扫',
  spear:  '长枪 · 突刺连挑',
};

export const AFFIX_DEFS = [
  { key: 'moveSpd',  label: '移动速度',     unit: '%', min: 6,  max: 22, sign: '+' },
  { key: 'atkSpd',   label: '攻击速度',     unit: '%', min: 8,  max: 26, sign: '+' },
  { key: 'atkDmg',   label: '攻击威力',     unit: '%', min: 9,  max: 30, sign: '+' },
  { key: 'uRange',   label: 'U技能范围',    unit: '%', min: 12, max: 38, sign: '+' },
  { key: 'uPower',   label: 'U技能威力',    unit: '%', min: 12, max: 36, sign: '+' },
  { key: 'skillCd',  label: '技能施法加速', unit: '%', min: 8,  max: 24, sign: '+' },
  { key: 'iPower',   label: 'I技能威力',    unit: '%', min: 14, max: 44, sign: '+' },
  { key: 'iRange',   label: 'I技能范围',    unit: '%', min: 12, max: 35, sign: '+' },
  { key: 'maxHp',    label: '装甲护甲',     unit: '',  min: 45, max: 195, sign: '+' },
  { key: 'critMult', label: '暴击倍率',     unit: '%', min: 10, max: 32, sign: '+' },
];

export function rollAffixesForRarity(rarity) {
  const rm = RARITY_META[rarity] || RARITY_META.common;
  if (rm.affixCount <= 0) return [];
  const scale = rarity === 'legendary' ? 1.0 : rarity === 'epic' ? 0.85 : rarity === 'rare' ? 0.70 : 0.50;
  const pool = [...AFFIX_DEFS];
  const out = [];
  for (let i = 0; i < rm.affixCount && pool.length; i++) {
    const def = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const val = Math.round(def.min + (def.max - def.min) * (0.3 + Math.random() * 0.7) * scale);
    out.push({ key: def.key, label: def.label, val, unit: def.unit, sign: def.sign });
  }
  return out;
}

// ─── 7-SLOT MODULAR PART SPECS (Complete White Starter Kit -> 7 Real .glb Kits!) ───
export const MODULAR_PART_SPECS = {
  head: {
    base:     { name: '废土素体战盔',   rarity: 'common',    hp: 35,  critMult: 1.05, lockRange: 38, atkSpdAdd: 0.00, desc: '白品质老旧光学镜 (基础锁敌)' },
    iron:     { name: '玄甲铁卫独眼盔', rarity: 'uncommon',  hp: 70,  critMult: 1.16, lockRange: 52, atkSpdAdd: 0.06, desc: '军用单眼火控 · 攻速+6%' },
    crimson:  { name: '赤曜吕布双翎冠', rarity: 'rare',      hp: 110, critMult: 1.32, lockRange: 64, atkSpdAdd: 0.12, desc: '双翎火控 · 暴击+32% 攻速+12%' },
    qinglong: { name: '青龙关羽偃月冠', rarity: 'rare',      hp: 115, critMult: 1.28, lockRange: 68, atkSpdAdd: 0.16, uRangeAdd: 0.18, desc: '青龙灵识 · U技能范围+18%' },
    baihu:    { name: '白虎赵云雷银盔', rarity: 'epic',      hp: 135, critMult: 1.44, lockRange: 76, atkSpdAdd: 0.24, skillCdAdd: 0.16, desc: '雷电神经直连 · 施法加速+16%' },
    goldwing: { name: '金翼圣将翡翠冠', rarity: 'legendary', hp: 175, critMult: 1.55, lockRange: 88, atkSpdAdd: 0.22, uRangeAdd: 0.22, desc: '圣将全频雷达 · 暴击+55%' },
    abyss:    { name: '渊狱魔将鬼角冠', rarity: 'legendary', hp: 195, critMult: 1.65, lockRange: 82, atkSpdAdd: 0.18, iPowerAdd: 0.28, desc: '渊狱瞳火 · I技能威力+28%' },
  },
  body: {
    base:     { name: '废土素体骨架',     rarity: 'common',    hp: 260, speedMul: 0.56, hasThrusters: false, dashSpd: 0,  dashCd: 1.5, maxBoost: 0,   boostRegen: 0,  desc: '白品质双足步行骨架 (稳定迈步)' },
    iron:     { name: '玄甲铁卫重装躯干', rarity: 'uncommon',  hp: 390, speedMul: 0.88, hasThrusters: true,  dashSpd: 38, dashCd: 0.52, maxBoost: 100, boostRegen: 22, desc: '解锁高速喷射滑行与战术瞬步' },
    crimson:  { name: '赤曜电镀龙鳞身躯', rarity: 'rare',      hp: 540, speedMul: 1.14, hasThrusters: true,  dashSpd: 48, dashCd: 0.36, maxBoost: 130, boostRegen: 28, desc: '高机动龙鳞推进 · 疾速漂移' },
    qinglong: { name: '青龙疾风翡翠躯干', rarity: 'rare',      hp: 515, speedMul: 1.32, hasThrusters: true,  dashSpd: 54, dashCd: 0.30, maxBoost: 145, boostRegen: 34, desc: '极速疾风骨架 · 移速大幅跃升' },
    baihu:    { name: '白虎雷电疾行躯干', rarity: 'epic',      hp: 580, speedMul: 1.38, hasThrusters: true,  dashSpd: 60, dashCd: 0.22, maxBoost: 155, boostRegen: 38, desc: '零延迟雷光瞬步 · 极速突袭' },
    goldwing: { name: '金翼圣将黄金躯干', rarity: 'legendary', hp: 760, speedMul: 1.34, hasThrusters: true,  dashSpd: 58, dashCd: 0.26, maxBoost: 180, boostRegen: 44, desc: '烈日双核反应炉 · 超长续航' },
    abyss:    { name: '渊狱魔将黑曜炉心', rarity: 'legendary', hp: 860, speedMul: 1.24, hasThrusters: true,  dashSpd: 54, dashCd: 0.28, maxBoost: 170, boostRegen: 40, desc: '黑曜魔核 · 极致护甲与爆发' },
  },
  arms: {
    base:     { name: '废土工业素臂',   rarity: 'common',    hp: 45,  atkDmgAdd: 0.00, atkSpdAdd: -0.10, meleeStaggerMul: 1.0, desc: '白品质基础液压机械臂' },
    iron:     { name: '玄甲铁卫重炮臂', rarity: 'uncommon',  hp: 95,  atkDmgAdd: 0.12, atkSpdAdd: 0.04,  meleeStaggerMul: 1.2, desc: '攻击威力+12% · 破韧+20%' },
    crimson:  { name: '赤曜龙鳞晶臂',   rarity: 'rare',      hp: 145, atkDmgAdd: 0.24, atkSpdAdd: 0.12,  meleeStaggerMul: 1.35, desc: '攻击威力+24% · 强力破韧' },
    qinglong: { name: '青龙鎏金偃月臂', rarity: 'rare',      hp: 150, atkDmgAdd: 0.22, atkSpdAdd: 0.18,  meleeStaggerMul: 1.30, desc: '攻速+18% · 挥砍手感大幅加速' },
    baihu:    { name: '白虎雷弧电掣臂', rarity: 'epic',      hp: 165, atkDmgAdd: 0.28, atkSpdAdd: 0.30,  meleeStaggerMul: 1.40, desc: '狂雷电掣 · 攻速+30%' },
    goldwing: { name: '金翼赤鳞翡翠臂', rarity: 'legendary', hp: 210, atkDmgAdd: 0.36, atkSpdAdd: 0.24,  meleeStaggerMul: 1.50, desc: '圣将神力 · 攻强+36% 破韧+50%' },
    abyss:    { name: '渊狱焚天魔爪臂', rarity: 'legendary', hp: 230, atkDmgAdd: 0.46, atkSpdAdd: 0.16,  meleeStaggerMul: 1.60, desc: '毁灭魔爪 · 攻强+46%' },
  },
  backpack: {
    // White Starter Pack: keeps weighty bipedal march normally, allows ONLY a brief sputtering [Shift] short-dash (1.5s CD, no hover!)
    base:     { name: '老旧民用推进包',   rarity: 'common',    hp: 25,  hasThrusters: false, canDash: true,  dashSpd: 26, dashCd: 1.45, maxBoost: 55, boostRegen: 14, canHover: false, hoverY: 0.9, speedAdd: 0.00, uSkill: 'none',            uRange: 0,  uPower: 0,   uCd: 9.0, desc: '平时保持双足步行 · [Shift]短距微弱喷射 (无法腾空)' },
    iron:     { name: '铁卫双喷口推进包', rarity: 'uncommon',  hp: 65,  hasThrusters: true,  canDash: true,  dashSpd: 36, dashCd: 0.55, maxBoost: 95, boostRegen: 22, canHover: true,  hoverY: 3.8, speedAdd: 0.18, uSkill: 'missiles',        uRange: 34, uPower: 58,  uCd: 6.2, desc: '正式解锁喷射滑行/腾空 + [U] 追踪导弹' },
    crimson:  { name: '赤曜 4 喷口短晶翼', rarity: 'rare',     hp: 130, hasThrusters: true,  canDash: true,  dashSpd: 46, dashCd: 0.40, maxBoost: 125, boostRegen: 28, canHover: true,  hoverY: 5.2, speedAdd: 0.28, uSkill: 'plasma_barrage',  uRange: 44, uPower: 115, uCd: 5.0, desc: '[U] 赤曜裂地光束扇形齐射' },
    qinglong: { name: '青龙疾风青翎翼',   rarity: 'rare',      hp: 135, hasThrusters: true,  canDash: true,  dashSpd: 52, dashCd: 0.34, maxBoost: 135, boostRegen: 32, canHover: true,  hoverY: 5.6, speedAdd: 0.42, uSkill: 'wind_vortex',     uRange: 20, uPower: 128, uCd: 4.5, desc: '极速移速+42% + [U] 青龙疾风刃阵' },
    baihu:    { name: '白虎雷光瞬影翼',   rarity: 'epic',      hp: 155, hasThrusters: true,  canDash: true,  dashSpd: 58, dashCd: 0.24, maxBoost: 145, boostRegen: 36, canHover: true,  hoverY: 5.8, speedAdd: 0.38, uSkill: 'lightning_chain', uRange: 36, uPower: 138, uCd: 3.6, desc: '极速冷却 + [U] 白虎连锁天雷' },
    goldwing: { name: '金翼·烈日大金翼',  rarity: 'legendary', hp: 220, hasThrusters: true,  canDash: true,  dashSpd: 56, dashCd: 0.28, maxBoost: 170, boostRegen: 42, canHover: true,  hoverY: 6.6, speedAdd: 0.44, uSkill: 'solar_funnels',   uRange: 48, uPower: 155, uCd: 4.0, desc: '[U] 7枚烈日浮游炮 + 全空域悬浮' },
    abyss:    { name: '渊狱·魔炎焚天翼',  rarity: 'legendary', hp: 240, hasThrusters: true,  canDash: true,  dashSpd: 52, dashCd: 0.30, maxBoost: 165, boostRegen: 38, canHover: true,  hoverY: 6.2, speedAdd: 0.36, uSkill: 'abyss_meteor',    uRange: 26, uPower: 195, uCd: 4.8, desc: '[U] 赤狱焚天陨灭超大范围轰炸' },
  },
  // ─── INDEPENDENT RANGED WEAPON SLOT [J] (Safe Poke / Sustained Fire, Low Shield-Shred!) ───
  ranged: {
    base:     { name: '废土生锈小手枪',   rarity: 'common',    dmg: 22,  ammo: 8,  fireCd: 0.44, speed: 62, chargeMode: 'none', chargeDmg: 0,   iSkill: 'none',            iRange: 0,  iPower: 0,   desc: '白装小手枪 · 低攻慢射速 (8发小弹匣)' },
    iron:     { name: '铁卫实弹突击枪',   rarity: 'uncommon',  dmg: 38,  ammo: 18, fireCd: 0.26, speed: 74, chargeMode: 'none', chargeDmg: 0,   iSkill: 'none',            iRange: 0,  iPower: 0,   desc: '军工连射步枪 · 稳定中距火力压制' },
    crimson:  { name: '赤曜光束脉冲枪',   rarity: 'rare',      dmg: 62,  ammo: 24, fireCd: 0.19, speed: 86, chargeMode: 'mega', chargeDmg: 225, iSkill: 'crimson_burst',   iRange: 48, iPower: 165, desc: '光束蓄力炮 + [I] 赤曜全弹破军' },
    qinglong: { name: '青龙疾风连发弩',   rarity: 'rare',      dmg: 66,  ammo: 28, fireCd: 0.16, speed: 92, chargeMode: 'mega', chargeDmg: 240, iSkill: 'azure_tempest',   iRange: 28, iPower: 185, desc: '高速青风矢 + [I] 苍穹龙卷' },
    baihu:    { name: '白虎雷电速射枪',   rarity: 'epic',      dmg: 74,  ammo: 34, fireCd: 0.12, speed: 102, chargeMode: 'mega', chargeDmg: 270, iSkill: 'thunder_storm',  iRange: 44, iPower: 210, desc: '极速电光连射 + [I] 九霄雷狱' },
    goldwing: { name: '金翼·烈日光束炮',  rarity: 'legendary', dmg: 92,  ammo: 36, fireCd: 0.14, speed: 98, chargeMode: 'mega', chargeDmg: 330, iSkill: 'solar_fullburst', iRange: 62, iPower: 245, desc: '烈日巨束 + [I] 全屏烈日极光齐射' },
    abyss:    { name: '渊狱·魔炎射线炮',  rarity: 'legendary', dmg: 110, ammo: 30, fireCd: 0.16, speed: 94, chargeMode: 'mega', chargeDmg: 390, iSkill: 'abyss_cataclysm', iRange: 34, iPower: 295, desc: '毁灭魔炎重炮 + [I] 灭世红莲核爆' },
  },
  // ─── INDEPENDENT MELEE WEAPON SLOT [K] (2.5x Burst, 3x Stagger, 2x Shield-Shred, +Boost/+SPA on Hit!) ───
  melee: {
    base:     { name: '废土铁管短刃',     rarity: 'common',    style: 'dagger', dmg: 52,  steps: 1, range: 4.4, stagger: 26, boostGain: 14, spaGain: 8,  desc: '短刃·快刺 (1段) · 破盾x2 命中回能' },
    iron:     { name: '铁卫重型战斧',     rarity: 'uncommon',  style: 'axe',    dmg: 96,  steps: 2, range: 5.6, stagger: 42, boostGain: 18, spaGain: 11, desc: '重斧·猛劈 (2段) · 强力重砸高破韧' },
    crimson:  { name: '赤曜·方天画戟',    rarity: 'rare',      style: 'spear',  dmg: 148, steps: 3, range: 7.2, stagger: 48, boostGain: 22, spaGain: 14, desc: '长枪·突刺连挑 (3段) · 贯穿突刺+横扫' },
    qinglong: { name: '疾风·青龙偃月刀',  rarity: 'rare',      style: 'blade',  dmg: 158, steps: 3, range: 8.4, stagger: 46, boostGain: 22, spaGain: 14, desc: '大刀·360°横扫 (3段) · 超广范围清群' },
    baihu:    { name: '雷电·亮银龙胆枪',  rarity: 'epic',      style: 'spear',  dmg: 175, steps: 3, range: 7.8, stagger: 52, boostGain: 26, spaGain: 16, desc: '长枪·狂雷连刺 (3段) · 极速多段雷刺' },
    goldwing: { name: '鎏金·烈日长戟',    rarity: 'legendary', style: 'spear',  dmg: 215, steps: 3, range: 8.6, stagger: 60, boostGain: 28, spaGain: 18, desc: '长戟·烈日神斩 (3段) · 圣光横扫破盾' },
    abyss:    { name: '渊狱·灭世魔刃',    rarity: 'legendary', style: 'blade',  dmg: 245, steps: 3, range: 9.2, stagger: 66, boostGain: 28, spaGain: 18, desc: '大刀·魔炎旋风 (3段) · 毁灭级360°重斩' },
  },
  shield: {
    base:     { name: '废土铁皮小盾',     rarity: 'common',    hp: 30,  canGuard: true, jgWindow: 0.13, counterMult: 1.15, desc: '白装铁皮盾 · 基础 [H] 举盾防御' },
    iron:     { name: '铁卫铆钉装甲盾',   rarity: 'uncommon',  hp: 80,  canGuard: true, jgWindow: 0.18, counterMult: 1.35, desc: '军工重盾 · 稳定格挡与弹反' },
    crimson:  { name: '赤曜龙纹臂盾',     rarity: 'rare',      hp: 120, canGuard: true, jgWindow: 0.24, counterMult: 1.60, desc: '光束臂盾 · 反击倍率 160%' },
    qinglong: { name: '青龙御风玉盾',     rarity: 'rare',      hp: 125, canGuard: true, jgWindow: 0.25, counterMult: 1.65, speedAdd: 0.10, desc: '轻量化风盾 · 移速+10%' },
    baihu:    { name: '白虎雷磁偏转盾',   rarity: 'epic',      hp: 150, canGuard: true, jgWindow: 0.28, counterMult: 1.90, desc: '雷磁偏转 · 弹反极速反击' },
    goldwing: { name: '金翼·烈日重型臂盾', rarity: 'legendary', hp: 205, canGuard: true, jgWindow: 0.34, counterMult: 2.20, desc: '最宽弹反窗口 + 220% 反击' },
    abyss:    { name: '渊狱·黑曜魔盾',    rarity: 'legendary', hp: 240, canGuard: true, jgWindow: 0.30, counterMult: 2.40, desc: '绝对黑曜壁垒 + 240% 反击' },
  },
};

let uidSeq = 1;
export function createPartItem(slot, partId, tier = 0, forcedRarity = null, customAffixes = null) {
  const realSlot = slot === 'weapon' ? (Math.random() < 0.5 ? 'ranged' : 'melee') : slot;
  const spec = (MODULAR_PART_SPECS[realSlot] && MODULAR_PART_SPECS[realSlot][partId])
    || MODULAR_PART_SPECS[realSlot].base;
  const rarity = forcedRarity || spec.rarity;
  const isStarter = isStarterFreePart(realSlot, partId);
  return {
    uid: `pt_${Date.now().toString(36)}_${uidSeq++}_${Math.floor(Math.random() * 999)}`,
    slot: realSlot,
    partId,
    rarity,
    tier,
    name: spec.name,
    affixes: customAffixes !== null ? customAffixes : (isStarter ? [] : rollAffixesForRarity(rarity)),
  };
}

export function isStarterFreePart(_slot, partId) {
  return partId === 'base';
}

export function getStarterPartId(_slot) {
  return 'base';
}

// Complete 7-Piece White-Quality Starter Kit!
export function createStarterEquippedSlots() {
  return {
    head:     createPartItem('head', 'base', 0, 'common', []),
    body:     createPartItem('body', 'base', 0, 'common', []),
    arms:     createPartItem('arms', 'base', 0, 'common', []),
    backpack: createPartItem('backpack', 'base', 0, 'common', []),
    ranged:   createPartItem('ranged', 'base', 0, 'common', []),
    melee:    createPartItem('melee', 'base', 0, 'common', []),
    shield:   createPartItem('shield', 'base', 0, 'common', []),
  };
}

export function equippedToModularBuild(equippedSlots, paint = 'original', manualIon = false) {
  let highCount = 0, overdriveCount = 0;
  for (const s of MODULAR_SLOTS) {
    const it = equippedSlots[s.key];
    if (!it) continue;
    if (it.rarity === 'legendary' || it.rarity === 'epic') highCount++;
    if (it.tier >= 2) overdriveCount++;
  }
  return {
    head: equippedSlots.head?.partId || 'base',
    body: equippedSlots.body?.partId || 'base',
    arms: equippedSlots.arms?.partId || 'base',
    backpack: equippedSlots.backpack?.partId || 'base',
    ranged: equippedSlots.ranged?.partId || 'base',
    melee: equippedSlots.melee?.partId || 'base',
    shield: equippedSlots.shield?.partId || 'base',
    paint: PAINT_SCHEMES[paint] ? paint : 'original',
    ionFx: manualIon || overdriveCount >= 1 || highCount >= 2,
  };
}

// Compute FULL 7-Slot RPG Combat Stats (combining Ranged, Melee style/rarity, Affixes & Evolution!)
export function computeModularCombatStats(equippedSlots) {
  const get = (slot) => {
    const it = equippedSlots[slot];
    const pid = it ? it.partId : 'base';
    const tier = it ? (it.tier || 0) : 0;
    const spec = (MODULAR_PART_SPECS[slot] && MODULAR_PART_SPECS[slot][pid]) || MODULAR_PART_SPECS[slot].base;
    const tMult = EVO_TIERS[Math.min(2, Math.max(0, tier))].mult;
    return { it, pid, tier, spec, tMult, rarity: it?.rarity || spec.rarity };
  };

  const head = get('head');
  const body = get('body');
  const arms = get('arms');
  const bp   = get('backpack');
  const rng  = get('ranged');
  const mel  = get('melee');
  const shd  = get('shield');

  const af = { moveSpd: 0, atkSpd: 0, atkDmg: 0, uRange: 0, uPower: 0, skillCd: 0, iPower: 0, iRange: 0, maxHp: 0, critMult: 0 };
  let nonStarterCount = 0, overdriveCount = 0;
  for (const s of MODULAR_SLOTS) {
    const it = equippedSlots[s.key];
    if (!it) continue;
    if (!isStarterFreePart(s.key, it.partId)) nonStarterCount++;
    if (it.tier >= 2) overdriveCount++;
    for (const a of (it.affixes || [])) { if (af[a.key] !== undefined) af[a.key] += a.val; }
  }

  const moveAffixMul = 1 + af.moveSpd / 100;
  const atkSpdMul    = Math.max(0.65, 1 + (head.spec.atkSpdAdd || 0) + (arms.spec.atkSpdAdd || 0) + af.atkSpd / 100);
  const atkDmgMul    = 1 + (arms.spec.atkDmgAdd || 0) + af.atkDmg / 100;
  const uRangeMul    = 1 + (head.spec.uRangeAdd || 0) + af.uRange / 100;
  const uPowerMul    = 1 + af.uPower / 100;
  const castSpeedMul = 1 + (head.spec.skillCdAdd || 0) + af.skillCd / 100;
  const iPowerMul    = 1 + (head.spec.iPowerAdd || 0) + af.iPower / 100;
  const iRangeMul    = 1 + af.iRange / 100;

  // Sustained flight thrusters unlock once Body or Backpack is Uncommon+ (White starter walks + brief [Shift] dash!)
  const hasThrusters = !!body.spec.hasThrusters || !!bp.spec.hasThrusters;
  const canDash = !!body.spec.hasThrusters || !!bp.spec.canDash;
  const baseDashSpd = Math.max(body.spec.dashSpd || 0, bp.spec.dashSpd || 0);
  const baseDashCd  = Math.min(body.spec.dashCd || 1.5, bp.spec.dashCd || 1.5);
  const baseMaxBoost = Math.max(body.spec.maxBoost || 0, bp.spec.maxBoost || 0);
  const baseBoostRegen = Math.max(body.spec.boostRegen || 0, bp.spec.boostRegen || 0);

  const maxHp = Math.round(
    head.spec.hp * head.tMult + body.spec.hp * body.tMult + arms.spec.hp * arms.tMult +
    bp.spec.hp * bp.tMult + shd.spec.hp * shd.tMult + af.maxHp
  );

  const speedMul = (body.spec.speedMul + (bp.spec.speedAdd || 0) + (shd.spec.speedAdd || 0)) * (1 + body.tier * 0.06) * moveAffixMul;
  const wpnDmg = Math.round(rng.spec.dmg * rng.tMult * atkDmgMul);
  const meleeDmg = Math.round(mel.spec.dmg * mel.tMult * atkDmgMul);

  const uSkill = bp.spec.uSkill || 'none';
  const uRange = uSkill === 'none' ? 0 : Math.round(bp.spec.uRange * (1 + bp.tier * 0.12) * uRangeMul);
  const uPower = uSkill === 'none' ? 0 : Math.round(bp.spec.uPower * bp.tMult * uPowerMul);
  const uCd    = uSkill === 'none' ? 0 : Math.max(1.6, +(bp.spec.uCd / castSpeedMul * (1 - bp.tier * 0.10)).toFixed(2));

  const iSkill = rng.spec.iSkill || 'none';
  const iRange = iSkill === 'none' ? 0 : Math.round(rng.spec.iRange * (1 + rng.tier * 0.14) * iRangeMul);
  const iPower = iSkill === 'none' ? 0 : Math.round(rng.spec.iPower * rng.tMult * iPowerMul);

  return {
    maxHp: Math.max(300, maxHp),
    speedMul, atkSpdMul, atkDmgMul,
    hasThrusters, canDash,
    dashSpd: Math.round(baseDashSpd * (1 + Math.max(body.tier, bp.tier) * 0.08) * Math.min(1.45, moveAffixMul)),
    dashCd: Math.max(0.18, +(baseDashCd / Math.min(1.5, castSpeedMul)).toFixed(2)),
    maxBoost: Math.round(baseMaxBoost * (1 + Math.max(body.tier, bp.tier) * 0.10)),
    boostRegen: Math.round(baseBoostRegen * (1 + Math.max(body.tier, bp.tier) * 0.12)),
    canHover: !!bp.spec.canHover,
    hoverY: bp.spec.hoverY || 0.9,
    // Ranged Weapon Stats
    canRanged: true,
    rangedRarity: rng.rarity,
    rangedKit: rng.pid,
    wpnDmg,
    wpnAmmo: rng.spec.ammo + rng.tier * 4,
    wpnFireCd: Math.max(0.08, rng.spec.fireCd / atkSpdMul),
    wpnBulletSpd: rng.spec.speed || 76,
    chargeMode: rng.spec.chargeMode || 'none',
    chargeDmg: Math.round((rng.spec.chargeDmg || 0) * rng.tMult * atkDmgMul),
    // Melee Weapon Stats (4 Weapon Styles + Rarity VFX + Shield Shred + Boost/SPA Gain!)
    meleeRarity: mel.rarity,
    meleeKit: mel.pid,
    meleeStyle: mel.spec.style || 'dagger',
    meleeStyleLabel: MELEE_STYLE_LABELS[mel.spec.style || 'dagger'],
    meleeDmg,
    meleeSteps: mel.spec.steps || 1,
    meleeRange: +(mel.spec.range * (1 + mel.tier * 0.08)).toFixed(1),
    meleeStagger: Math.round((mel.spec.stagger || 26) * (arms.spec.meleeStaggerMul || 1.0) * (1 + mel.tier * 0.15)),
    meleeBoostGain: mel.spec.boostGain || 16,
    meleeSpaGain: mel.spec.spaGain || 10,
    // Skills
    uSkill, uSkillName: SKILL_NAMES[uSkill] || '未解锁', uRange, uPower, uCd, castSpeedMul,
    iSkill, iSkillName: ISKILL_NAMES[iSkill] || '未解锁', canSpa: iSkill !== 'none', iRange, iPower,
    // Shield & Head
    canGuard: !!shd.spec.canGuard,
    jgWindow: (shd.spec.jgWindow || 0.13) + shd.tier * 0.03,
    counterMult: (shd.spec.counterMult || 1.15) * (1 + shd.tier * 0.18),
    critMult: +(head.spec.critMult + head.tier * 0.10 + af.critMult / 100).toFixed(2),
    lockRange: head.spec.lockRange + head.tier * 8,
    nonStarterCount, overdriveCount,
  };
}

// ─── BASE DEFENSE TABLES ──────────────────────────────────────────────────────
export const TURRET_UPGRADES = [
  null,
  { level: 1, count: 2, dmg: 26, fireCd: 1.55, hp: 320,  cost: 0,  desc: '2座基础激光炮塔' },
  { level: 2, count: 2, dmg: 38, fireCd: 1.25, hp: 460,  cost: 8,  desc: '2座双联强化炮塔' },
  { level: 3, count: 3, dmg: 48, fireCd: 1.05, hp: 620,  cost: 16, desc: '3座高能连射炮塔' },
  { level: 4, count: 4, dmg: 60, fireCd: 0.90, hp: 820,  cost: 28, desc: '4座全方位脉冲塔' },
  { level: 5, count: 4, dmg: 78, fireCd: 0.72, hp: 1100, cost: 42, desc: '4座烈日超载炮塔' },
];

export const SHIELD_UPGRADES = [
  null,
  { level: 1, maxHp: 450,  healRate: 85,  cost: 0,  desc: '基础穹顶 (450护盾)' },
  { level: 2, maxHp: 780,  healRate: 135, cost: 8,  desc: '强化穹顶 (780护盾)' },
  { level: 3, maxHp: 1200, healRate: 200, cost: 16, desc: '高密穹顶 (1200护盾)' },
  { level: 4, maxHp: 1750, healRate: 280, cost: 28, desc: '重装穹顶 (1750护盾)' },
  { level: 5, maxHp: 2500, healRate: 400, cost: 42, desc: '曜金绝对领域 (2500)' },
];

export const GARRISON_UPGRADES = [
  null,
  { level: 1, hp: 420,  name: '铁卫驻防哨兵',   build: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', ranged: 'iron', melee: 'iron', shield: 'iron', paint: 'cobalt', ionFx: false }, cost: 0,  desc: '1台玄甲铁卫守家' },
  { level: 2, hp: 680,  name: '赤曜驻防先锋',   build: { head: 'crimson', body: 'crimson', arms: 'crimson', backpack: 'crimson', ranged: 'crimson', melee: 'crimson', shield: 'crimson', paint: 'original', ionFx: false }, cost: 10, desc: '赤曜吕布先锋驻防' },
  { level: 3, hp: 980,  name: '青龙疾风守卫',   build: { head: 'qinglong', body: 'qinglong', arms: 'qinglong', backpack: 'qinglong', ranged: 'qinglong', melee: 'qinglong', shield: 'qinglong', paint: 'original', ionFx: false }, cost: 20, desc: '青龙关羽王牌驻防' },
  { level: 4, hp: 1380, name: '白虎雷电要塞将', build: { head: 'baihu', body: 'baihu', arms: 'baihu', backpack: 'baihu', ranged: 'baihu', melee: 'baihu', shield: 'baihu', paint: 'original', ionFx: true }, cost: 34, desc: '白虎赵云雷电驻防' },
  { level: 5, hp: 1950, name: '金翼赤狱守护神', build: { head: 'abyss', body: 'goldwing', arms: 'baihu', backpack: 'goldwing', ranged: 'goldwing', melee: 'abyss', shield: 'goldwing', paint: 'imperial', ionFx: true }, cost: 50, desc: '传说混搭神机坐镇' },
];

export function createBaseTurrets(base) {
  const spec = TURRET_UPGRADES[base.turretLevel] || TURRET_UPGRADES[1];
  const turrets = [];
  const rad = 14.5;
  for (let i = 0; i < spec.count; i++) {
    const a = (i / spec.count) * Math.PI * 2 + Math.PI * 0.25;
    turrets.push({ idx: i, x: base.x + Math.sin(a) * rad, z: base.z + Math.cos(a) * rad, aimYaw: a, hp: spec.hp, maxHp: spec.hp, alive: true, fireCd: 0.9 + i * 0.35, flashT: 0 });
  }
  return turrets;
}

export function makeBaseState(cfg) {
  const shSpec = SHIELD_UPGRADES[cfg.shieldLevel || 1];
  const garSpec = GARRISON_UPGRADES[cfg.garrisonLevel || 1];
  const base = {
    ownerId: cfg.ownerId, name: cfg.name, faction: cfg.faction, x: cfg.x, z: cfg.z,
    safeRadius: cfg.safeRadius ?? 24, engageRadius: cfg.engageRadius ?? 48,
    shieldLevel: cfg.shieldLevel ?? 1, turretLevel: cfg.turretLevel ?? 1, garrisonLevel: cfg.garrisonLevel ?? 1,
    garrisonBuild: cfg.garrisonBuild || { ...garSpec.build },
    vaultLoot: cfg.vaultLoot || { cores: 0, parts: [] },
    shieldHp: shSpec.maxHp, shieldMaxHp: shSpec.maxHp,
    turrets: [], discovered: cfg.faction === 'player' || !!cfg.discovered, raided: !!cfg.raided, respawnTimer: 0,
  };
  base.turrets = createBaseTurrets(base);
  return base;
}

export function rollLootPartForBiome(biome, guaranteedSlot = null) {
  const slots = ['head', 'body', 'arms', 'backpack', 'ranged', 'melee', 'shield'];
  const slot = guaranteedSlot === 'weapon' ? 'ranged' : (guaranteedSlot || slots[Math.floor(Math.random() * slots.length)]);
  const r = Math.random();
  if (biome === 'abyssal') return createPartItem(slot, r < 0.55 ? 'abyss' : 'goldwing', Math.random() < 0.3 ? 1 : 0);
  if (biome === 'toxic_sea') return createPartItem(slot, r < 0.65 ? 'baihu' : (r < 0.85 ? 'goldwing' : 'qinglong'), 0);
  if (biome === 'ruined_city') return createPartItem(slot, r < 0.52 ? 'qinglong' : (r < 0.88 ? 'crimson' : 'baihu'), 0);
  return createPartItem(slot, r < 0.82 ? 'iron' : 'crimson', 0);
}

export function createDefaultProfile() {
  return {
    id: 'pilot_local_01', name: 'NIGHT RAIDER', cores: 4,
    equippedSlots: createStarterEquippedSlots(), stashParts: [],
    paint: 'wasteland', manualIon: false, cargoBay: [], cargoCores: 0,
    visitedChunks: ['0,0'], litBeacons: [],
    baseDefense: { shieldLevel: 1, turretLevel: 1, garrisonLevel: 1 },
    stats: { kills: 0, extractions: 0, raidsCompleted: 0, deaths: 0 },
  };
}

export function loadPlayerProfile() {
  try {
    const raw = localStorage.getItem(OPEN_WORLD_SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const def = createDefaultProfile();
      const equipped = createStarterEquippedSlots();
      if (parsed.equippedSlots) {
        for (const s of MODULAR_SLOTS) {
          if (parsed.equippedSlots[s.key] && PART_CATALOG[s.key].some((o) => o.id === parsed.equippedSlots[s.key].partId)) {
            equipped[s.key] = parsed.equippedSlots[s.key];
          }
        }
      }
      return {
        ...def, ...parsed, equippedSlots: equipped,
        stashParts: Array.isArray(parsed.stashParts) ? parsed.stashParts : [],
        cargoBay: Array.isArray(parsed.cargoBay) ? parsed.cargoBay : [],
        cargoCores: Number(parsed.cargoCores) || 0,
        visitedChunks: Array.isArray(parsed.visitedChunks) ? parsed.visitedChunks : ['0,0'],
        litBeacons: Array.isArray(parsed.litBeacons) ? parsed.litBeacons : [],
        baseDefense: { ...def.baseDefense, ...(parsed.baseDefense || {}) },
        stats: { ...def.stats, ...(parsed.stats || {}) },
      };
    }
  } catch (_) {}
  return createDefaultProfile();
}

export function savePlayerProfile(profile) {
  try { localStorage.setItem(OPEN_WORLD_SAVE_KEY, JSON.stringify(profile)); } catch (_) {}
}
