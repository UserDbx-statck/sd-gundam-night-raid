// Infinite Apocalyptic Open-World Extraction & Base Raid Data Layer (v2)
// - True Level-0 Bare-Metal Start (slow bipedal walking, NO thrusters/dash/ranged/blade/skills!)
// - 7 Full Real .glb Mecha Kits (base, iron, crimson, qinglong, baihu, goldwing, abyss)
// - Deep RPG Stats (HP, SPD, ATK, ASPD, CRIT, U-Skill Range/CastCD/Power, I-Skill Range/Power) + Diablo-Style Random Affixes!
// - Symmetrical Multiplayer-Ready BaseState Schema + Fog-of-War & Signal Beacon Persistence (`sdg_infinite_world_v2`)

import { MODULAR_SLOTS, PART_CATALOG, PAINT_SCHEMES } from './modular-mecha.js';

export const OPEN_WORLD_SAVE_KEY = 'sdg_infinite_world_v2';

export const RARITY_META = {
  common:    { id: 'common',    label: '普通 COMMON',    short: '白', color: '#cbd5e1', rgb: [0.85, 0.90, 0.98], affixCount: 0, salvageCores: 2 },
  uncommon:  { id: 'uncommon',  label: '精良 UNCOMMON',  short: '蓝', color: '#38bdf8', rgb: [0.28, 0.85, 1.00], affixCount: 1, salvageCores: 4 },
  rare:      { id: 'rare',      label: '稀有 RARE',      short: '紫', color: '#c084fc', rgb: [0.78, 0.45, 1.00], affixCount: 2, salvageCores: 7 },
  epic:      { id: 'epic',      label: '史诗 EPIC',      short: '粉', color: '#f472b6', rgb: [1.00, 0.42, 0.72], affixCount: 2, salvageCores: 11 },
  legendary: { id: 'legendary', label: '传说 LEGENDARY', short: '金', color: '#ffd84d', rgb: [1.00, 0.82, 0.25], affixCount: 3, salvageCores: 18 },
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

// ─── DIABLO-STYLE RANDOM AFFIX GENERATOR ──────────────────────────────────────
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
  const count = rm.affixCount;
  if (count <= 0) return [];
  const scale = rarity === 'legendary' ? 1.0 : rarity === 'epic' ? 0.85 : rarity === 'rare' ? 0.70 : 0.50;
  const pool = [...AFFIX_DEFS];
  const out = [];
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const def = pool.splice(idx, 1)[0];
    const span = def.max - def.min;
    const val = Math.round(def.min + span * (0.3 + Math.random() * 0.7) * scale);
    out.push({ key: def.key, label: def.label, val, unit: def.unit, sign: def.sign });
  }
  return out;
}

// ─── 7-KIT MODULAR PART SPECS (Lv.0 Bare Starter -> Iron -> Crimson/Qinglong -> Baihu -> Goldwing/Abyss!) ───
export const MODULAR_PART_SPECS = {
  head: {
    base:     { name: '废土素体战盔',   rarity: 'common',    hp: 30,  critMult: 1.00, lockRange: 34, atkSpdAdd: 0,    desc: '老旧光学镜头 (基础锁敌)' },
    iron:     { name: '玄甲铁卫独眼盔', rarity: 'uncommon',  hp: 65,  critMult: 1.15, lockRange: 50, atkSpdAdd: 0.06, desc: '军用单眼火控 · 攻速+6%' },
    crimson:  { name: '赤曜吕布双翎冠', rarity: 'rare',      hp: 105, critMult: 1.32, lockRange: 64, atkSpdAdd: 0.12, desc: '双翎火控 · 暴击+32% 攻速+12%' },
    qinglong: { name: '青龙关羽偃月冠', rarity: 'rare',      hp: 115, critMult: 1.28, lockRange: 68, atkSpdAdd: 0.16, uRangeAdd: 0.18, desc: '青龙灵识 · U技能范围+18%' },
    baihu:    { name: '白虎赵云雷银盔', rarity: 'epic',      hp: 130, critMult: 1.44, lockRange: 76, atkSpdAdd: 0.24, skillCdAdd: 0.16, desc: '雷电神经直连 · 施法加速+16%' },
    goldwing: { name: '金翼圣将翡翠冠', rarity: 'legendary', hp: 170, critMult: 1.55, lockRange: 88, atkSpdAdd: 0.22, uRangeAdd: 0.22, desc: '圣将全频雷达 · 暴击+55%' },
    abyss:    { name: '渊狱魔将鬼角冠', rarity: 'legendary', hp: 190, critMult: 1.65, lockRange: 82, atkSpdAdd: 0.18, iPowerAdd: 0.28, desc: '渊狱瞳火 · I技能威力+28%' },
  },
  body: {
    // TRUE LEVEL-0 BARE METAL: slow bipedal walk ONLY, hasThrusters: false, canDash: false!
    base:     { name: '废土素体骨架',     rarity: 'common',    hp: 240, speedMul: 0.44, hasThrusters: false, canDash: false, dashSpd: 0,  dashCd: 9.9, maxBoost: 0,   boostRegen: 0,  desc: '无推进器 · 仅支持慢速双足步行' },
    iron:     { name: '玄甲铁卫重装躯干', rarity: 'uncommon',  hp: 380, speedMul: 0.82, hasThrusters: true,  canDash: true,  dashSpd: 36, dashCd: 0.55, maxBoost: 95,  boostRegen: 20, desc: '解锁喷射滑行 & [Shift] 基础瞬步' },
    crimson:  { name: '赤曜电镀龙鳞身躯', rarity: 'rare',      hp: 540, speedMul: 1.12, hasThrusters: true,  canDash: true,  dashSpd: 48, dashCd: 0.36, maxBoost: 130, boostRegen: 28, desc: '高机动龙鳞推进 · 疾速漂移' },
    qinglong: { name: '青龙疾风翡翠躯干', rarity: 'rare',      hp: 510, speedMul: 1.32, hasThrusters: true,  canDash: true,  dashSpd: 54, dashCd: 0.30, maxBoost: 145, boostRegen: 34, desc: '极速疾风骨架 · 移速大幅跃升' },
    baihu:    { name: '白虎雷电疾行躯干', rarity: 'epic',      hp: 580, speedMul: 1.38, hasThrusters: true,  canDash: true,  dashSpd: 60, dashCd: 0.22, maxBoost: 155, boostRegen: 38, desc: '零延迟雷光瞬步 · 极速突袭' },
    goldwing: { name: '金翼圣将黄金躯干', rarity: 'legendary', hp: 760, speedMul: 1.34, hasThrusters: true,  canDash: true,  dashSpd: 58, dashCd: 0.26, maxBoost: 180, boostRegen: 44, desc: '烈日双核反应炉 · 超长续航' },
    abyss:    { name: '渊狱魔将黑曜炉心', rarity: 'legendary', hp: 860, speedMul: 1.24, hasThrusters: true,  canDash: true,  dashSpd: 54, dashCd: 0.28, maxBoost: 170, boostRegen: 40, desc: '黑曜魔核 · 极致护甲与爆发' },
  },
  arms: {
    // TRUE LEVEL-0: Bare slow fist punch!
    base:     { name: '废土工业素臂',   rarity: 'common',    hp: 40,  meleeDmg: 28,  meleeSteps: 1, meleeRange: 3.6, atkSpdAdd: -0.22, desc: '徒手笨重拳击 (1段 · 短距离)' },
    iron:     { name: '玄甲铁卫重炮臂', rarity: 'uncommon',  hp: 95,  meleeDmg: 48,  meleeSteps: 2, meleeRange: 4.8, atkSpdAdd: 0.00,  desc: '解锁 2 段军工铁拳重击' },
    crimson:  { name: '赤曜龙鳞晶臂',   rarity: 'rare',      hp: 145, meleeDmg: 72,  meleeSteps: 3, meleeRange: 6.2, atkSpdAdd: 0.14,  desc: '解锁 3 段磁吸连斩 · 强力破韧' },
    qinglong: { name: '青龙鎏金偃月臂', rarity: 'rare',      hp: 150, meleeDmg: 78,  meleeSteps: 3, meleeRange: 7.6, atkSpdAdd: 0.20,  desc: '超大横扫范围 · 疾风偃月连斩' },
    baihu:    { name: '白虎雷弧电掣臂', rarity: 'epic',      hp: 165, meleeDmg: 86,  meleeSteps: 3, meleeRange: 6.6, atkSpdAdd: 0.34,  desc: '极速狂雷连刺 · 攻速+34%' },
    goldwing: { name: '金翼赤鳞翡翠臂', rarity: 'legendary', hp: 210, meleeDmg: 96,  meleeSteps: 3, meleeRange: 7.2, atkSpdAdd: 0.26,  desc: '圣将神力重斩 · 高额暴击' },
    abyss:    { name: '渊狱焚天魔爪臂', rarity: 'legendary', hp: 230, meleeDmg: 118, meleeSteps: 3, meleeRange: 7.5, atkSpdAdd: 0.18,  desc: '毁灭级近战威力 · 焚天撕裂' },
  },
  backpack: {
    none:     { name: '未装配背包',       rarity: 'common',    hp: 0,   canHover: false, hoverY: 0.9, speedAdd: 0.00, uSkill: 'none',            uRange: 0,  uPower: 0,   uCd: 9.0, desc: '无喷射背包 · 无法腾空/释放 U 技能' },
    iron:     { name: '铁卫双喷口推进包', rarity: 'uncommon',  hp: 65,  canHover: true,  hoverY: 3.8, speedAdd: 0.16, uSkill: 'missiles',        uRange: 34, uPower: 58,  uCd: 6.2, desc: '解锁喷射/腾空 + [U] 铁卫追踪导弹' },
    base:     { name: '军工 4 喷口推进包', rarity: 'uncommon',  hp: 75,  canHover: true,  hoverY: 4.4, speedAdd: 0.22, uSkill: 'missiles',        uRange: 38, uPower: 66,  uCd: 5.6, desc: '4 喷口稳态悬浮 + [U] 强化导弹齐射' },
    crimson:  { name: '赤曜 4 喷口短晶翼', rarity: 'rare',      hp: 130, canHover: true,  hoverY: 5.2, speedAdd: 0.28, uSkill: 'plasma_barrage',  uRange: 44, uPower: 115, uCd: 5.0, desc: '[U] 赤曜裂地光束扇形齐射' },
    qinglong: { name: '青龙疾风青翎翼',   rarity: 'rare',      hp: 135, canHover: true,  hoverY: 5.6, speedAdd: 0.42, uSkill: 'wind_vortex',     uRange: 19, uPower: 128, uCd: 4.5, desc: '极速移速+42% + [U] 青龙大范围疾风刃阵' },
    baihu:    { name: '白虎雷光瞬影翼',   rarity: 'epic',      hp: 155, canHover: true,  hoverY: 5.8, speedAdd: 0.38, uSkill: 'lightning_chain', uRange: 36, uPower: 138, uCd: 3.6, desc: '极速冷却 + [U] 白虎瞬发连锁天雷' },
    goldwing: { name: '金翼·烈日大金翼',  rarity: 'legendary', hp: 220, canHover: true,  hoverY: 6.6, speedAdd: 0.44, uSkill: 'solar_funnels',   uRange: 48, uPower: 155, uCd: 4.0, desc: '[U] 8枚烈日浮游炮 + 全空域悬浮' },
    abyss:    { name: '渊狱·魔炎焚天翼',  rarity: 'legendary', hp: 240, canHover: true,  hoverY: 6.2, speedAdd: 0.36, uSkill: 'abyss_meteor',    uRange: 26, uPower: 195, uCd: 4.8, desc: '[U] 赤狱毁灭天火超大范围轰炸' },
  },
  weapon: {
    // TRUE LEVEL-0: NO RANGED WEAPON!
    none:     { name: '徒手格斗 (无武装)', rarity: 'common',    canRanged: false, dmg: 0,   ammo: 0,  fireCd: 1.0,  chargeMode: 'none', chargeDmg: 0,   iSkill: 'none',            iRange: 0,  iPower: 0,   desc: '无远程武器 · 请近身按 [K] 徒手击倒首个铁卫抢枪!' },
    iron:     { name: '铁卫重型实弹步枪', rarity: 'uncommon',  canRanged: true,  dmg: 44,  ammo: 20, fireCd: 0.28, chargeMode: 'none', chargeDmg: 0,   iSkill: 'none',            iRange: 0,  iPower: 0,   desc: '解锁 [J] 远程连射步枪' },
    crimson:  { name: '冰青透晶·方天画戟', rarity: 'rare',      canRanged: true,  dmg: 74,  ammo: 26, fireCd: 0.19, chargeMode: 'mega', chargeDmg: 240, iSkill: 'crimson_burst',   iRange: 48, iPower: 165, desc: '蓄力贯穿炮 + 解锁 [I] 赤曜全弹破军' },
    qinglong: { name: '疾风·青龙偃月刀',  rarity: 'rare',      canRanged: true,  dmg: 78,  ammo: 28, fireCd: 0.17, chargeMode: 'mega', chargeDmg: 255, iSkill: 'azure_tempest',   iRange: 28, iPower: 185, desc: '青龙风刃波 + [I] 超大范围苍穹龙卷' },
    baihu:    { name: '雷电·亮银龙胆枪',  rarity: 'epic',      canRanged: true,  dmg: 86,  ammo: 34, fireCd: 0.12, chargeMode: 'mega', chargeDmg: 280, iSkill: 'thunder_storm',   iRange: 44, iPower: 210, desc: '极速连射电枪 + [I] 九霄雷狱瞬杀' },
    goldwing: { name: '鎏金礼仪·烈日长戟', rarity: 'legendary', canRanged: true,  dmg: 102, ammo: 36, fireCd: 0.14, chargeMode: 'mega', chargeDmg: 340, iSkill: 'solar_fullburst', iRange: 62, iPower: 245, desc: '烈日重束 + [I] 全屏烈日极光齐射' },
    abyss:    { name: '渊狱·灭世魔刃',    rarity: 'legendary', canRanged: true,  dmg: 122, ammo: 32, fireCd: 0.16, chargeMode: 'mega', chargeDmg: 410, iSkill: 'abyss_cataclysm', iRange: 34, iPower: 295, desc: '毁天灭地攻强 + [I] 灭世红莲核爆' },
  },
  shield: {
    none:     { name: '未装配盾甲',       rarity: 'common',    hp: 0,   canGuard: false, jgWindow: 0,    counterMult: 1.0, desc: '无法举盾格挡' },
    iron:     { name: '铁卫铆钉装甲盾',   rarity: 'uncommon',  hp: 75,  canGuard: true,  jgWindow: 0.18, counterMult: 1.3, desc: '解锁 [H] 举盾防御与弹反' },
    crimson:  { name: '赤曜龙纹臂盾',     rarity: 'rare',      hp: 115, canGuard: true,  jgWindow: 0.24, counterMult: 1.6, desc: '强化光束护盾 · 反击倍率 160%' },
    qinglong: { name: '青龙御风玉盾',     rarity: 'rare',      hp: 120, canGuard: true,  jgWindow: 0.25, counterMult: 1.65, speedAdd: 0.10, desc: '轻量化风盾 · 额外移速+10%' },
    baihu:    { name: '白虎雷磁偏转盾',   rarity: 'epic',      hp: 145, canGuard: true,  jgWindow: 0.28, counterMult: 1.9, desc: '雷磁偏转 · 弹反极速反击' },
    goldwing: { name: '金翼·烈日重型臂盾', rarity: 'legendary', hp: 200, canGuard: true,  jgWindow: 0.34, counterMult: 2.2, desc: '最宽弹反窗口 + 220% 烈日反击' },
    abyss:    { name: '渊狱·黑曜魔盾',    rarity: 'legendary', hp: 235, canGuard: true,  jgWindow: 0.30, counterMult: 2.4, desc: '绝对黑曜壁垒 + 240% 魔炎反击' },
  },
};

let uidSeq = 1;
export function createPartItem(slot, partId, tier = 0, forcedRarity = null, customAffixes = null) {
  const spec = (MODULAR_PART_SPECS[slot] && MODULAR_PART_SPECS[slot][partId])
    || MODULAR_PART_SPECS[slot].base || MODULAR_PART_SPECS[slot].none;
  const rarity = forcedRarity || spec.rarity;
  const isStarter = isStarterFreePart(slot, partId);
  return {
    uid: `pt_${Date.now().toString(36)}_${uidSeq++}_${Math.floor(Math.random() * 999)}`,
    slot,
    partId,
    rarity,
    tier,
    name: spec.name,
    affixes: customAffixes !== null ? customAffixes : (isStarter ? [] : rollAffixesForRarity(rarity)),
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
    head:     createPartItem('head', 'base', 0, 'common', []),
    body:     createPartItem('body', 'base', 0, 'common', []),
    arms:     createPartItem('arms', 'base', 0, 'common', []),
    backpack: createPartItem('backpack', 'none', 0, 'common', []),
    weapon:   createPartItem('weapon', 'none', 0, 'common', []),
    shield:   createPartItem('shield', 'none', 0, 'common', []),
  };
}

export function equippedToModularBuild(equippedSlots, paint = 'original', manualIon = false) {
  let legendaryCount = 0, overdriveCount = 0;
  for (const s of MODULAR_SLOTS) {
    const it = equippedSlots[s.key];
    if (!it) continue;
    if (it.rarity === 'legendary' || it.rarity === 'epic') legendaryCount++;
    if (it.tier >= 2) overdriveCount++;
  }
  return {
    head: equippedSlots.head?.partId || 'base',
    body: equippedSlots.body?.partId || 'base',
    arms: equippedSlots.arms?.partId || 'base',
    backpack: equippedSlots.backpack?.partId || 'none',
    weapon: equippedSlots.weapon?.partId || 'none',
    shield: equippedSlots.shield?.partId || 'none',
    paint: PAINT_SCHEMES[paint] ? paint : 'original',
    ionFx: manualIon || overdriveCount >= 1 || legendaryCount >= 2,
  };
}

// Compute FULL RPG Combat Stats (combining all 6 equipped slots + evolution tiers + Diablo random affixes!)
export function computeModularCombatStats(equippedSlots) {
  const get = (slot) => {
    const it = equippedSlots[slot];
    const pid = it ? it.partId : getStarterPartId(slot);
    const tier = it ? (it.tier || 0) : 0;
    const spec = (MODULAR_PART_SPECS[slot] && MODULAR_PART_SPECS[slot][pid]) || MODULAR_PART_SPECS[slot][getStarterPartId(slot)];
    const tMult = EVO_TIERS[Math.min(2, Math.max(0, tier))].mult;
    return { it, pid, tier, spec, tMult };
  };

  const head = get('head');
  const body = get('body');
  const arms = get('arms');
  const bp   = get('backpack');
  const wpn  = get('weapon');
  const shd  = get('shield');

  // Aggregate all random affixes across the 6 slots!
  const af = { moveSpd: 0, atkSpd: 0, atkDmg: 0, uRange: 0, uPower: 0, skillCd: 0, iPower: 0, iRange: 0, maxHp: 0, critMult: 0 };
  let nonStarterCount = 0, overdriveCount = 0;
  for (const s of MODULAR_SLOTS) {
    const it = equippedSlots[s.key];
    if (!it) continue;
    if (!isStarterFreePart(s.key, it.partId)) nonStarterCount++;
    if (it.tier >= 2) overdriveCount++;
    for (const a of (it.affixes || [])) {
      if (af[a.key] !== undefined) af[a.key] += a.val;
    }
  }

  const moveAffixMul  = 1 + af.moveSpd / 100;
  const atkSpdMul     = Math.max(0.60, 1 + (head.spec.atkSpdAdd || 0) + (arms.spec.atkSpdAdd || 0) + af.atkSpd / 100);
  const atkDmgMul     = 1 + af.atkDmg / 100;
  const uRangeMul     = 1 + (head.spec.uRangeAdd || 0) + af.uRange / 100;
  const uPowerMul     = 1 + af.uPower / 100;
  const castSpeedMul  = 1 + (head.spec.skillCdAdd || 0) + af.skillCd / 100;
  const iPowerMul     = 1 + (head.spec.iPowerAdd || 0) + af.iPower / 100;
  const iRangeMul     = 1 + af.iRange / 100;

  // Thrusters & Dash unlock as soon as EITHER Body has thrusters OR a Backpack is equipped!
  const hasThrusters = !!body.spec.hasThrusters || bp.pid !== 'none';
  const canDash = !!body.spec.canDash || bp.pid !== 'none';
  const baseDashSpd = body.spec.dashSpd > 0 ? body.spec.dashSpd : (bp.pid !== 'none' ? 34 : 0);
  const baseMaxBoost = Math.max(body.spec.maxBoost, bp.pid !== 'none' ? 90 : 0);
  const baseBoostRegen = Math.max(body.spec.boostRegen, bp.pid !== 'none' ? 20 : 0);

  const maxHp = Math.round(
    head.spec.hp * head.tMult + body.spec.hp * body.tMult + arms.spec.hp * arms.tMult +
    bp.spec.hp * bp.tMult + shd.spec.hp * shd.tMult + af.maxHp
  );

  const speedMul = (body.spec.speedMul + (bp.spec.speedAdd || 0) + (shd.spec.speedAdd || 0)) * (1 + body.tier * 0.06) * moveAffixMul;
  const wpnDmg = wpn.spec.canRanged ? Math.round(wpn.spec.dmg * wpn.tMult * atkDmgMul) : 0;
  const meleeDmg = Math.round(arms.spec.meleeDmg * arms.tMult * atkDmgMul);

  const uSkill = bp.spec.uSkill || 'none';
  const uRange = uSkill === 'none' ? 0 : Math.round(bp.spec.uRange * (1 + bp.tier * 0.12) * uRangeMul);
  const uPower = uSkill === 'none' ? 0 : Math.round(bp.spec.uPower * bp.tMult * uPowerMul);
  const uCd    = uSkill === 'none' ? 0 : Math.max(1.6, +(bp.spec.uCd / castSpeedMul * (1 - bp.tier * 0.10)).toFixed(2));

  const iSkill = wpn.spec.iSkill || 'none';
  const iRange = iSkill === 'none' ? 0 : Math.round(wpn.spec.iRange * (1 + wpn.tier * 0.14) * iRangeMul);
  const iPower = iSkill === 'none' ? 0 : Math.round(wpn.spec.iPower * wpn.tMult * iPowerMul);

  return {
    maxHp: Math.max(260, maxHp),
    speedMul,
    atkSpdMul,
    atkDmgMul,
    hasThrusters,
    canDash,
    dashSpd: Math.round(baseDashSpd * (1 + body.tier * 0.08) * Math.min(1.45, moveAffixMul)),
    dashCd: Math.max(0.18, (body.spec.dashCd < 5 ? body.spec.dashCd : 0.55) / Math.min(1.5, castSpeedMul)),
    maxBoost: Math.round(baseMaxBoost * (1 + body.tier * 0.10)),
    boostRegen: Math.round(baseBoostRegen * (1 + body.tier * 0.12)),
    canHover: !!bp.spec.canHover,
    hoverY: bp.spec.hoverY || 0.9,
    canRanged: !!wpn.spec.canRanged,
    wpnDmg,
    wpnAmmo: wpn.spec.canRanged ? (wpn.spec.ammo + wpn.tier * 4) : 0,
    wpnFireCd: wpn.spec.canRanged ? Math.max(0.08, wpn.spec.fireCd / atkSpdMul) : 1.0,
    chargeMode: wpn.spec.chargeMode || 'none',
    chargeDmg: Math.round((wpn.spec.chargeDmg || 0) * wpn.tMult * atkDmgMul),
    meleeDmg,
    meleeSteps: arms.spec.meleeSteps,
    meleeRange: +(arms.spec.meleeRange * (1 + arms.tier * 0.08)).toFixed(1),
    meleeStaggerMul: 1.0 + arms.tier * 0.22,
    uSkill,
    uSkillName: SKILL_NAMES[uSkill] || '未解锁',
    uRange,
    uPower,
    uCd,
    castSpeedMul,
    iSkill,
    iSkillName: ISKILL_NAMES[iSkill] || '未解锁',
    canSpa: iSkill !== 'none',
    iRange,
    iPower,
    canGuard: !!shd.spec.canGuard,
    jgWindow: (shd.spec.jgWindow || 0) + shd.tier * 0.03,
    counterMult: (shd.spec.counterMult || 1.2) * (1 + shd.tier * 0.18),
    critMult: +(head.spec.critMult + head.tier * 0.10 + af.critMult / 100).toFixed(2),
    lockRange: head.spec.lockRange + head.tier * 8,
    nonStarterCount,
    overdriveCount,
  };
}

// ─── BASE DEFENSE UPGRADE TABLES ──────────────────────────────────────────────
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
  { level: 1, hp: 420,  name: '铁卫驻防哨兵',   build: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', weapon: 'iron', shield: 'iron', paint: 'cobalt', ionFx: false }, cost: 0,  desc: '1台玄甲铁卫守家' },
  { level: 2, hp: 680,  name: '赤曜驻防先锋',   build: { head: 'crimson', body: 'crimson', arms: 'crimson', backpack: 'crimson', weapon: 'crimson', shield: 'crimson', paint: 'original', ionFx: false }, cost: 10, desc: '赤曜吕布先锋驻防' },
  { level: 3, hp: 980,  name: '青龙疾风守卫',   build: { head: 'qinglong', body: 'qinglong', arms: 'qinglong', backpack: 'qinglong', weapon: 'qinglong', shield: 'qinglong', paint: 'original', ionFx: false }, cost: 20, desc: '青龙关羽王牌驻防' },
  { level: 4, hp: 1380, name: '白虎雷电要塞将', build: { head: 'baihu', body: 'baihu', arms: 'baihu', backpack: 'baihu', weapon: 'baihu', shield: 'baihu', paint: 'original', ionFx: true }, cost: 34, desc: '白虎赵云雷电驻防' },
  { level: 5, hp: 1950, name: '金翼赤狱守护神', build: { head: 'abyss', body: 'goldwing', arms: 'baihu', backpack: 'goldwing', weapon: 'abyss', shield: 'goldwing', paint: 'imperial', ionFx: true }, cost: 50, desc: '传说混搭神机坐镇' },
];

export function createBaseTurrets(base) {
  const spec = TURRET_UPGRADES[base.turretLevel] || TURRET_UPGRADES[1];
  const turrets = [];
  const rad = 14.5;
  for (let i = 0; i < spec.count; i++) {
    const a = (i / spec.count) * Math.PI * 2 + Math.PI * 0.25;
    turrets.push({
      idx: i, x: base.x + Math.sin(a) * rad, z: base.z + Math.cos(a) * rad,
      aimYaw: a, hp: spec.hp, maxHp: spec.hp, alive: true, fireCd: 0.9 + i * 0.35, flashT: 0,
    });
  }
  return turrets;
}

export function makeBaseState(cfg) {
  const shSpec = SHIELD_UPGRADES[cfg.shieldLevel || 1];
  const garSpec = GARRISON_UPGRADES[cfg.garrisonLevel || 1];
  const base = {
    ownerId: cfg.ownerId, name: cfg.name, faction: cfg.faction,
    x: cfg.x, z: cfg.z,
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

// Roll biome-authentic modular part drops!
export function rollLootPartForBiome(biome, guaranteedSlot = null) {
  const slots = ['head', 'body', 'arms', 'backpack', 'weapon', 'shield'];
  const slot = guaranteedSlot || slots[Math.floor(Math.random() * slots.length)];
  const r = Math.random();
  if (biome === 'abyssal') {
    const kit = r < 0.55 ? 'abyss' : 'goldwing';
    return createPartItem(slot, kit, Math.random() < 0.3 ? 1 : 0);
  }
  if (biome === 'toxic_sea') {
    const kit = r < 0.65 ? 'baihu' : (r < 0.85 ? 'goldwing' : 'qinglong');
    return createPartItem(slot, kit, 0);
  }
  if (biome === 'ruined_city') {
    const kit = r < 0.52 ? 'qinglong' : (r < 0.88 ? 'crimson' : 'baihu');
    return createPartItem(slot, kit, 0);
  }
  // Wasteland starter biome: guarantees Iron Vanguard progression (plus occasional lucky Crimson!)
  const kit = r < 0.82 ? 'iron' : 'crimson';
  return createPartItem(slot, kit, 0);
}

// ─── PROFILE PERSISTENCE ──────────────────────────────────────────────────────
export function createDefaultProfile() {
  return {
    id: 'pilot_local_01',
    name: 'NIGHT RAIDER',
    cores: 4,
    equippedSlots: createStarterEquippedSlots(),
    stashParts: [],
    paint: 'wasteland',
    manualIon: false,
    cargoBay: [],
    cargoCores: 0,
    visitedChunks: ['0,0'],
    litBeacons: [],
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
        ...def, ...parsed,
        equippedSlots: equipped,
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
