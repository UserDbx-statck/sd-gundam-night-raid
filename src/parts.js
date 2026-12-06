// Modular 5-Slot Equipment Catalog, Evolution Tiers (Mk-I -> Mk-II -> OVERDRIVE),
// Reactor Output / Overload Calculator, 6-Stage Branching Sectors & LocalStorage Meta Codex

export const SLOTS = ['head', 'arms', 'legs', 'backpack', 'weapon'];

export const SLOT_META = {
  head: { label: 'HEAD', cn: '头部', key: '1' },
  arms: { label: 'ARMS', cn: '臂部', key: '2' },
  legs: { label: 'LEGS', cn: '腿部', key: '3' },
  backpack: { label: 'BACKPACK', cn: '背部', key: '4' },
  weapon: { label: 'WEAPON', cn: '武器', key: '5' },
};

export const TIER_NAMES = ['Mk-I', 'Mk-II', 'OVERDRIVE'];
export const TIER_COLORS = ['#94b8d0', '#6ef7ff', '#ffe04d'];
export const RARITY_COLORS = ['#7e8d9e', '#86d67a', '#b68aff', '#ff7a52', '#ffcf48'];
export const RARITY_LABELS = ['SCRAP', 'STD', 'ELITE', 'ACE', 'MA-CLASS'];

// ─── COMPLETE 5-SLOT PART CATALOG ────────────────────────────────────────────
// Every part drives BOTH live 3D articulated mesh swapping (`meshId`) AND concrete gameplay abilities!

export const PARTS_DB = {
  // ══ HEAD (Lock range, Part-Break rate, Crit mult, Just-Guard bonus) ═══════
  head_scrap: {
    id: 'head_scrap', slot: 'head', meshId: 'scrap', rarity: 0, enCost: 0,
    name: 'SCRAP SENSOR', cnName: '残破传感器',
    desc: '基础工业目镜，无额外索敌加成',
    tiers: [
      { desc: '基础锁敌 · 部位破坏 x1.0', lockRange: 44, critMult: 1.0, breakMult: 1.0, jgBonus: 0.0, hpBonus: 0 },
      { desc: '超频目镜 · 部位破坏 x1.25', lockRange: 52, critMult: 1.1, breakMult: 1.25, jgBonus: 0.03, hpBonus: 60 },
      { desc: '废土直觉 · 部位破坏 x1.5 + 暴击+20%', lockRange: 62, critMult: 1.2, breakMult: 1.5, jgBonus: 0.06, hpBonus: 120 },
    ],
  },
  head_zaku: {
    id: 'head_zaku', slot: 'head', meshId: 'zaku', rarity: 1, enCost: 8,
    name: 'ZAKU MONO-EYE', cnName: '扎古独眼头',
    desc: '强袭单眼传感器，提升部位破坏效率与装甲',
    tiers: [
      { desc: '部位破坏 x1.25 · HP +100', lockRange: 52, critMult: 1.08, breakMult: 1.25, jgBonus: 0.02, hpBonus: 100 },
      { desc: '高敏独眼 · 部位破坏 x1.50 · 暴击+15%', lockRange: 58, critMult: 1.15, breakMult: 1.5, jgBonus: 0.04, hpBonus: 170 },
      { desc: '红色有角共振 · 部位破坏 x1.85 · 暴击+25%', lockRange: 68, critMult: 1.25, breakMult: 1.85, jgBonus: 0.07, hpBonus: 260 },
    ],
  },
  head_sniper: {
    id: 'head_sniper', slot: 'head', meshId: 'sniper', rarity: 2, enCost: 14,
    name: 'DOM SNIPER DOME', cnName: '大魔狙击雷达头',
    desc: '超远距火控雷达，大幅提升暴击与部位精准拆解',
    tiers: [
      { desc: '暴击 x1.22 · 部位破坏 x1.45', lockRange: 66, critMult: 1.22, breakMult: 1.45, jgBonus: 0.04, hpBonus: 110 },
      { desc: '弱点锁定 · 暴击 x1.35 · 部位破坏 x1.75', lockRange: 76, critMult: 1.35, breakMult: 1.75, jgBonus: 0.06, hpBonus: 180 },
      { desc: '零秒火控 · 暴击 x1.52 · 部位破坏 x2.1', lockRange: 90, critMult: 1.52, breakMult: 2.1, jgBonus: 0.09, hpBonus: 260 },
    ],
  },
  head_ally: {
    id: 'head_ally', slot: 'head', meshId: 'ally', rarity: 2, enCost: 16,
    name: 'RED WING VISOR', cnName: '红翼强袭头',
    desc: '高速近战光学镜，拓宽精准格挡与擦弹判定',
    tiers: [
      { desc: '弹反窗口 +0.06s · 暴击 x1.15', lockRange: 60, critMult: 1.15, breakMult: 1.3, jgBonus: 0.06, hpBonus: 150 },
      { desc: '预判芯片 · 弹反窗口 +0.10s · 暴击 x1.25', lockRange: 68, critMult: 1.25, breakMult: 1.55, jgBonus: 0.10, hpBonus: 230 },
      { desc: '赤翼觉醒 · 弹反窗口 +0.14s · 暴击 x1.38', lockRange: 78, critMult: 1.38, breakMult: 1.85, jgBonus: 0.14, hpBonus: 320 },
    ],
  },
  head_gundam: {
    id: 'head_gundam', slot: 'head', meshId: 'gundam', rarity: 3, enCost: 22,
    name: 'RX-F V-FIN HEAD', cnName: '高达 V-Fin 塞可缪头',
    desc: '经典双目 V 天线与塞可缪感应器，全面增幅暴击、弹反与拆件',
    tiers: [
      { desc: '弹反 +0.08s · 暴击 x1.28 · 拆件 x1.5', lockRange: 74, critMult: 1.28, breakMult: 1.5, jgBonus: 0.08, hpBonus: 220 },
      { desc: '新人类感召 · 弹反 +0.12s · 暴击 x1.40', lockRange: 84, critMult: 1.40, breakMult: 1.8, jgBonus: 0.12, hpBonus: 320 },
      { desc: 'NT-D 极限共鸣 · 弹反 +0.16s · 暴击 x1.58', lockRange: 96, critMult: 1.58, breakMult: 2.2, jgBonus: 0.16, hpBonus: 440 },
    ],
  },
  head_boss: {
    id: 'head_boss', slot: 'head', meshId: 'boss', rarity: 3, enCost: 24,
    name: 'CRIMSON HORN CREST', cnName: '绯红指挥官双角头',
    desc: '王牌指挥官冠饰，极限输出与霸道装甲',
    tiers: [
      { desc: '暴击 x1.32 · HP +260 · 拆件 x1.55', lockRange: 74, critMult: 1.32, breakMult: 1.55, jgBonus: 0.07, hpBonus: 260 },
      { desc: '王牌威压 · 暴击 x1.46 · HP +380', lockRange: 84, critMult: 1.46, breakMult: 1.85, jgBonus: 0.11, hpBonus: 380 },
      { desc: '赤色彗星 · 暴击 x1.65 · HP +520', lockRange: 96, critMult: 1.65, breakMult: 2.25, jgBonus: 0.15, hpBonus: 520 },
    ],
  },
  head_ma: {
    id: 'head_ma', slot: 'head', meshId: 'ma', rarity: 4, enCost: 30,
    name: 'ECLIPSE TRI-EYE CROWN', cnName: '蚀日 MA 三眼冠',
    desc: '巨型 MA 中枢火控冠饰，全域索敌与恐怖暴击增幅',
    tiers: [
      { desc: '暴击 x1.45 · 弹反 +0.12s · HP +380', lockRange: 95, critMult: 1.45, breakMult: 1.8, jgBonus: 0.12, hpBonus: 380 },
      { desc: '广域歼灭脑 · 暴击 x1.62 · HP +520', lockRange: 110, critMult: 1.62, breakMult: 2.15, jgBonus: 0.15, hpBonus: 520 },
      { desc: '日蚀神谕 · 暴击 x1.85 · 弹反 +0.18s', lockRange: 130, critMult: 1.85, breakMult: 2.6, jgBonus: 0.18, hpBonus: 700 },
    ],
  },

  // ══ ARMS (Melee combo K + Guard / Just Guard H!) ══════════════════════════
  arms_scrap: {
    id: 'arms_scrap', slot: 'arms', meshId: 'scrap', rarity: 0, enCost: 0,
    name: 'SCRAP FRAME ARMS', cnName: '裸露废铁臂',
    desc: '无盾牌、仅限缓慢 1 段撞击（无法举盾弹反）',
    tiers: [
      { desc: '1段基础敲击 · 不可举盾', meleeSteps: 1, meleeDmg: 68, meleeRange: 4.8, canGuard: false, jgWindow: 0, counterMult: 1.0, beamShield: false },
      { desc: '加固臂架 · 2段铁棍斩 · 基础物理格挡', meleeSteps: 2, meleeDmg: 95, meleeRange: 5.6, canGuard: true, jgWindow: 0.16, counterMult: 1.2, beamShield: false },
      { desc: '废土狂战臂 · 2段重劈 · 弹反反击', meleeSteps: 2, meleeDmg: 130, meleeRange: 6.4, canGuard: true, jgWindow: 0.20, counterMult: 1.5, beamShield: false },
    ],
  },
  arms_zaku: {
    id: 'arms_zaku', slot: 'arms', meshId: 'zaku', rarity: 1, enCost: 10,
    name: 'ZAKU SPIKED ARMS', cnName: '扎古钉刺盾臂',
    desc: '解锁 [H] 盾牌格挡与弹反 + 热能斧 2 连斩！',
    tiers: [
      { desc: '解锁举盾/弹反 · 热能斧 2 连斩', meleeSteps: 2, meleeDmg: 115, meleeRange: 6.4, canGuard: true, jgWindow: 0.21, counterMult: 1.35, beamShield: false },
      { desc: '高热斧刃 · 3 连重斩 + 火焰震波', meleeSteps: 3, meleeDmg: 148, meleeRange: 7.2, canGuard: true, jgWindow: 0.24, counterMult: 1.65, beamShield: false },
      { desc: '赤热旋风斧 · 360° 烈焰终结 + 强反击', meleeSteps: 3, meleeDmg: 195, meleeRange: 8.4, canGuard: true, jgWindow: 0.27, counterMult: 2.0, beamShield: true },
    ],
  },
  arms_sniper: {
    id: 'arms_sniper', slot: 'arms', meshId: 'sniper', rarity: 2, enCost: 14,
    name: 'DOM STABILIZER ARMS', cnName: '大魔稳像机械臂',
    desc: '解锁防反盾 + 提升射击装填与反击激光威力',
    tiers: [
      { desc: '解锁举盾/弹反 · 反击伤害 x1.6 · 2连斩', meleeSteps: 2, meleeDmg: 110, meleeRange: 6.2, canGuard: true, jgWindow: 0.23, counterMult: 1.6, beamShield: true },
      { desc: '电磁稳像盾 · 弹反回气翻倍 · 3连斩', meleeSteps: 3, meleeDmg: 140, meleeRange: 7.0, canGuard: true, jgWindow: 0.26, counterMult: 1.95, beamShield: true },
      { desc: '绝对力场臂 · 弹反必发反击米加炮！', meleeSteps: 3, meleeDmg: 175, meleeRange: 7.8, canGuard: true, jgWindow: 0.29, counterMult: 2.4, beamShield: true, forceCounterMega: true },
    ],
  },
  arms_gundam: {
    id: 'arms_gundam', slot: 'arms', meshId: 'gundam', rarity: 3, enCost: 22,
    name: 'RX-F BEAM SHIELD ARMS', cnName: '高达光束盾斩击臂',
    desc: '展开 3D 六边形光束盾精准弹反 + 磁吸 3 连光束军刀！',
    tiers: [
      { desc: '3D光束盾弹反 · 磁吸3连光束军刀', meleeSteps: 3, meleeDmg: 155, meleeRange: 7.6, canGuard: true, jgWindow: 0.25, counterMult: 1.85, beamShield: true },
      { desc: '高能光束刃 · 3连斩范围+25% + 强弹反', meleeSteps: 3, meleeDmg: 200, meleeRange: 8.8, canGuard: true, jgWindow: 0.28, counterMult: 2.2, beamShield: true },
      { desc: '新人类剑圣 · 弹反必发反击米加炮 + 超大月牙斩', meleeSteps: 3, meleeDmg: 255, meleeRange: 10.0, canGuard: true, jgWindow: 0.31, counterMult: 2.6, beamShield: true, forceCounterMega: true },
    ],
  },
  arms_boss: {
    id: 'arms_boss', slot: 'arms', meshId: 'boss', rarity: 3, enCost: 24,
    name: 'CRIMSON TOMAHAWK ARMS', cnName: '绯红王牌战斧臂',
    desc: '超重型光束战斧 3 连劈砍，极高失衡破坏力',
    tiers: [
      { desc: '光束盾弹反 · 重型战斧3连(失衡x1.5)', meleeSteps: 3, meleeDmg: 185, meleeRange: 8.2, canGuard: true, jgWindow: 0.24, counterMult: 1.9, beamShield: true, staggerBonus: 1.5 },
      { desc: '炽红处刑斧 · 伤害暴涨 + 破防必爆', meleeSteps: 3, meleeDmg: 235, meleeRange: 9.2, canGuard: true, jgWindow: 0.27, counterMult: 2.3, beamShield: true, staggerBonus: 1.8 },
      { desc: '修罗双刃觉醒 · 极限劈砍 + 反击米加炮', meleeSteps: 3, meleeDmg: 300, meleeRange: 10.5, canGuard: true, jgWindow: 0.30, counterMult: 2.75, beamShield: true, staggerBonus: 2.2, forceCounterMega: true },
    ],
  },
  arms_ma: {
    id: 'arms_ma', slot: 'arms', meshId: 'ma', rarity: 4, enCost: 34,
    name: 'ECLIPSE REPULSOR ARMS', cnName: '蚀日 MA 斥力重爪臂',
    desc: '巨型 MA 斥力装甲臂，近战附带范围震爆，弹反必轰反击米加炮',
    tiers: [
      { desc: '斥力3连重击 · 弹反必发反击米加炮', meleeSteps: 3, meleeDmg: 230, meleeRange: 9.6, canGuard: true, jgWindow: 0.28, counterMult: 2.4, beamShield: true, staggerBonus: 1.9, forceCounterMega: true },
      { desc: '日蚀破灭爪 · 毁灭性斩波 + 失衡x2.3', meleeSteps: 3, meleeDmg: 295, meleeRange: 10.8, canGuard: true, jgWindow: 0.31, counterMult: 2.8, beamShield: true, staggerBonus: 2.3, forceCounterMega: true },
      { desc: 'MA 绝望力场 · 全屏级斩击弧 + 极限弹反', meleeSteps: 3, meleeDmg: 370, meleeRange: 12.2, canGuard: true, jgWindow: 0.34, counterMult: 3.3, beamShield: true, staggerBonus: 2.8, forceCounterMega: true },
    ],
  },

  // ══ LEGS (Move speed, Shift Quick Step, Space Aerial Hover!) ══════════════
  legs_scrap: {
    id: 'legs_scrap', slot: 'legs', meshId: 'scrap', rarity: 0, enCost: 0,
    name: 'SCRAP WALKER LEGS', cnName: '生锈步行腿',
    desc: '仅限缓慢步行（无法瞬步、无法腾空）',
    tiers: [
      { desc: '缓慢步行 · 无瞬步 · 无腾空', speedMul: 0.52, canDash: false, dashSpd: 0, canHover: false, hoverY: 1.0, evadeBonus: 0 },
      { desc: '紧急液压腿 · 移速提升 + 解锁短距微步', speedMul: 0.72, canDash: true, dashSpd: 40, canHover: false, hoverY: 1.0, evadeBonus: 0 },
      { desc: '废土改装腿 · 解锁瞬步与低空跳跃', speedMul: 0.88, canDash: true, dashSpd: 50, canHover: true, hoverY: 4.2, evadeBonus: 1.0 },
    ],
  },
  legs_zaku: {
    id: 'legs_zaku', slot: 'legs', meshId: 'zaku', rarity: 1, enCost: 10,
    name: 'ZAKU THRUSTER LEGS', cnName: '扎古推进滑行腿',
    desc: '解锁 [Shift/L] 高速瞬步漂移与擦弹慢动作！',
    tiers: [
      { desc: '解锁瞬步/擦弹 · 高速滑行漂移', speedMul: 0.96, canDash: true, dashSpd: 56, canHover: false, hoverY: 1.0, evadeBonus: 1.0 },
      { desc: '高机动推进腿 · 解锁 [Space] 腾空悬停！', speedMul: 1.08, canDash: true, dashSpd: 62, canHover: true, hoverY: 5.2, evadeBonus: 1.5 },
      { desc: '三倍速特装腿 · 极速漂移 + 高空飞跃', speedMul: 1.22, canDash: true, dashSpd: 72, canHover: true, hoverY: 6.0, evadeBonus: 2.2 },
    ],
  },
  legs_sniper: {
    id: 'legs_sniper', slot: 'legs', meshId: 'sniper', rarity: 2, enCost: 16,
    name: 'DOM HOVER SKIRT LEGS', cnName: '大魔热核悬浮裙腿',
    desc: '解锁超高速贴地滑行、瞬步与低空热核悬停！',
    tiers: [
      { desc: '解锁瞬步 + 腾空 · 超快贴地滑行', speedMul: 1.12, canDash: true, dashSpd: 64, canHover: true, hoverY: 5.0, evadeBonus: 1.6 },
      { desc: '热带型大魔腿 · 瞬步残影强化 + 滞空提升', speedMul: 1.24, canDash: true, dashSpd: 70, canHover: true, hoverY: 5.8, evadeBonus: 2.2 },
      { desc: '音速悬浮裙 · 极限机动 + 擦弹回满气槽', speedMul: 1.38, canDash: true, dashSpd: 78, canHover: true, hoverY: 6.6, evadeBonus: 3.0 },
    ],
  },
  legs_gundam: {
    id: 'legs_gundam', slot: 'legs', meshId: 'gundam', rarity: 3, enCost: 20,
    name: 'RX-F VERNIER LEGS', cnName: '高达双喷口高机动腿',
    desc: '全能高空悬停 + 极速瞬步，轻松飞跃岩石与 MA 扫地炮',
    tiers: [
      { desc: '解锁瞬步 + 高空腾空(6m) · 灵活漂移', speedMul: 1.14, canDash: true, dashSpd: 64, canHover: true, hoverY: 5.8, evadeBonus: 1.8 },
      { desc: '磁气覆膜关节 · 极速变向 + 瞬步极低耗气', speedMul: 1.26, canDash: true, dashSpd: 72, canHover: true, hoverY: 6.4, evadeBonus: 2.4 },
      { desc: '光之翼推进腿 · 超音速瞬步 + 滞空无视重力', speedMul: 1.40, canDash: true, dashSpd: 82, canHover: true, hoverY: 7.2, evadeBonus: 3.2 },
    ],
  },
  legs_boss: {
    id: 'legs_boss', slot: 'legs', meshId: 'boss', rarity: 3, enCost: 22,
    name: 'CRIMSON ACE THRUSTERS', cnName: '绯红三倍速喷射腿',
    desc: '猩红残影爆发冲刺，全游戏最快瞬步突进',
    tiers: [
      { desc: '解锁瞬步 + 腾空 · 极速猩红冲刺', speedMul: 1.20, canDash: true, dashSpd: 70, canHover: true, hoverY: 5.8, evadeBonus: 2.0 },
      { desc: '赤色彗星推力 · 移速与瞬步速度再爆发', speedMul: 1.34, canDash: true, dashSpd: 78, canHover: true, hoverY: 6.5, evadeBonus: 2.7 },
      { desc: '残像分身推进 · 极速闪避必触发新人类慢动作', speedMul: 1.48, canDash: true, dashSpd: 88, canHover: true, hoverY: 7.2, evadeBonus: 3.6 },
    ],
  },
  legs_ma: {
    id: 'legs_ma', slot: 'legs', meshId: 'ma', rarity: 4, enCost: 30,
    name: 'ECLIPSE HOVER CLAWS', cnName: '蚀日 MA 悬浮巨爪腿',
    desc: '巨型 MA 悬浮力场，常态悬空高速巡航，免疫低地冲击',
    tiers: [
      { desc: '解锁瞬步 + 超高空悬浮(6.8m) · 霸体推进', speedMul: 1.24, canDash: true, dashSpd: 72, canHover: true, hoverY: 6.8, evadeBonus: 2.4 },
      { desc: '米诺夫斯基悬浮 · 极高机动 + 极低悬停耗气', speedMul: 1.36, canDash: true, dashSpd: 80, canHover: true, hoverY: 7.5, evadeBonus: 3.0 },
      { desc: '天穹支配爪 · 永久高空制霸 + 极速漂移', speedMul: 1.50, canDash: true, dashSpd: 90, canHover: true, hoverY: 8.2, evadeBonus: 3.8 },
    ],
  },

  // ══ BACKPACK (Boost capacity + Hover + U-Key Tactical Skill!) ═════════════
  bp_scrap: {
    id: 'bp_scrap', slot: 'backpack', meshId: 'scrap', rarity: 0, enCost: 0,
    name: 'EMPTY FRAME BACK', cnName: '裸露机架背',
    desc: '无推进翼、无 [U] 战术武装，极小气槽',
    tiers: [
      { desc: '气槽 45 · 无 [U] 武装', maxBoost: 45, boostRegen: 22, skill: 'none', skillCount: 0, skillCd: 8, canHoverGrant: false },
      { desc: '备用燃料罐 · 气槽 75 · 解锁基础微推进', maxBoost: 75, boostRegen: 28, skill: 'none', skillCount: 0, skillCd: 7, canHoverGrant: true },
      { desc: '废土应急包 · 气槽 100 · [U] 应急烟幕导弹 x3', maxBoost: 100, boostRegen: 34, skill: 'missiles', skillCount: 3, skillCd: 6.5, canHoverGrant: true },
    ],
  },
  bp_zaku: {
    id: 'bp_zaku', slot: 'backpack', meshId: 'zaku', rarity: 1, enCost: 10,
    name: 'ZAKU MISSILE POD', cnName: '扎古推进导弹背',
    desc: '解锁 [U] 追踪微导弹齐射 + [Space] 辅助升空！',
    tiers: [
      { desc: '气槽 85 · [U] 追踪导弹 x4 · 辅助升空', maxBoost: 85, boostRegen: 32, skill: 'missiles', skillCount: 4, skillCd: 5.8, canHoverGrant: true },
      { desc: '双联导弹舱 · [U] 追踪导弹 x7 · 冷却缩短', maxBoost: 105, boostRegen: 38, skill: 'missiles', skillCount: 7, skillCd: 5.0, canHoverGrant: true },
      { desc: '板野马戏团弹幕 · [U] 12发曲射追踪导弹！', maxBoost: 125, boostRegen: 44, skill: 'missiles', skillCount: 12, skillCd: 4.4, canHoverGrant: true },
    ],
  },
  bp_sniper: {
    id: 'bp_sniper', slot: 'backpack', meshId: 'sniper', rarity: 2, enCost: 15,
    name: 'DOM BOOSTER PACK', cnName: '大魔狙击推进背',
    desc: '高出力喷射背 + [U] 狙击支援浮游光束 x3',
    tiers: [
      { desc: '气槽 105 · [U] 浮游炮 x3 · 极速回气', maxBoost: 105, boostRegen: 42, skill: 'funnels', skillCount: 3, skillCd: 6.0, canHoverGrant: true },
      { desc: '增压冷凝背 · [U] 浮游炮 x5 · 气槽 125', maxBoost: 125, boostRegen: 48, skill: 'funnels', skillCount: 5, skillCd: 5.4, canHoverGrant: true },
      { desc: '全域激光阵 · [U] 浮游炮 x7 · 无限悬停感', maxBoost: 145, boostRegen: 56, skill: 'funnels', skillCount: 7, skillCd: 4.8, canHoverGrant: true },
    ],
  },
  bp_ally: {
    id: 'bp_ally', slot: 'backpack', meshId: 'ally', rarity: 2, enCost: 18,
    name: 'RED WING BINDERS', cnName: '红翼掠空飞翼',
    desc: '拉风赤红掠翼 + [U] 6发高爆曲射导弹齐射',
    tiers: [
      { desc: '气槽 110 · [U] 导弹齐射 x6 · 高空悬停', maxBoost: 110, boostRegen: 40, skill: 'missiles', skillCount: 6, skillCd: 5.2, canHoverGrant: true },
      { desc: '赤翼疾风 · [U] 10发导弹 + 3浮游炮联动', maxBoost: 130, boostRegen: 46, skill: 'hybrid', skillCount: 4, skillCd: 5.0, canHoverGrant: true },
      { desc: '绯红流星翼 · [U] 12发导弹 + 5浮游炮全弹发射', maxBoost: 155, boostRegen: 54, skill: 'hybrid', skillCount: 6, skillCd: 4.5, canHoverGrant: true },
    ],
  },
  bp_gundam: {
    id: 'bp_gundam', slot: 'backpack', meshId: 'gundam', rarity: 3, enCost: 24,
    name: 'HI-MAT FUNNEL WINGS', cnName: '高达 Hi-MAT 浮游翼',
    desc: '展开标志性 Hi-MAT 飞翼 + [U] 释放 6 枚独立 3D 浮游炮！',
    tiers: [
      { desc: '气槽 125 · [U] 6枚独立 3D 浮游炮！', maxBoost: 125, boostRegen: 44, skill: 'funnels', skillCount: 6, skillCd: 6.2, canHoverGrant: true },
      { desc: '全武装展开 · [U] 8枚浮游炮 + 高速回气', maxBoost: 145, boostRegen: 52, skill: 'funnels', skillCount: 8, skillCd: 5.4, canHoverGrant: true },
      { desc: '强袭自由觉醒 · [U] 10枚超级龙骑兵 + 导弹齐射', maxBoost: 170, boostRegen: 62, skill: 'hybrid', skillCount: 8, skillCd: 4.6, canHoverGrant: true },
    ],
  },
  bp_boss: {
    id: 'bp_boss', slot: 'backpack', meshId: 'boss', rarity: 3, enCost: 24,
    name: 'CRIMSON ACE BINDERS', cnName: '绯红王牌推进翼',
    desc: '王牌推进翼 + [U] 导弹浮游混合压制弹幕',
    tiers: [
      { desc: '气槽 130 · [U] 6导弹 + 4浮游炮混编', maxBoost: 130, boostRegen: 46, skill: 'hybrid', skillCount: 4, skillCd: 5.8, canHoverGrant: true },
      { desc: '王牌领域 · [U] 8导弹 + 6浮游炮', maxBoost: 150, boostRegen: 54, skill: 'hybrid', skillCount: 6, skillCd: 5.0, canHoverGrant: true },
      { desc: '彗星全弹解放 · [U] 12导弹 + 8浮游炮', maxBoost: 175, boostRegen: 64, skill: 'hybrid', skillCount: 8, skillCd: 4.4, canHoverGrant: true },
    ],
  },
  bp_ma: {
    id: 'bp_ma', slot: 'backpack', meshId: 'ma', rarity: 4, enCost: 36,
    name: 'ECLIPSE WING PODS', cnName: '蚀日 MA 双联光束翼舱',
    desc: '拆自巨型 MA 的双翼炮舱！[U] 发射双联穿透粒子炮 + 浮游弹幕',
    tiers: [
      { desc: '气槽 150 · [U] 双联穿透米加炮 + 4浮游炮', maxBoost: 150, boostRegen: 50, skill: 'ma_barrage', skillCount: 4, skillCd: 5.5, canHoverGrant: true },
      { desc: '日蚀过载炮舱 · [U] 3联米加炮 + 6浮游炮', maxBoost: 175, boostRegen: 58, skill: 'ma_barrage', skillCount: 6, skillCd: 4.8, canHoverGrant: true },
      { desc: 'MA 灭世全弹 · [U] 5联扇形米加炮 + 8浮游炮', maxBoost: 205, boostRegen: 70, skill: 'ma_barrage', skillCount: 8, skillCd: 4.2, canHoverGrant: true },
    ],
  },

  // ══ WEAPON (Primary J shot + Hold-J Charged Mega Attack!) ═════════════════
  wpn_scrap: {
    id: 'wpn_scrap', slot: 'weapon', meshId: 'scrap', rarity: 0, enCost: 0,
    name: 'RUSTED PIPE RIFLE', cnName: '残破废铁步枪',
    desc: '射速慢、弹速低的旧时代步枪（无蓄力炮）',
    tiers: [
      { desc: '基础慢速点射 · 无蓄力炮', dmg: 38, fireCd: 0.34, speed: 54, ammo: 14, stagger: 5, burst: 1, col: [1.8, 1.3, 0.55], chargeMode: 'none' },
      { desc: '打磨枪管 · 射速加快 · 伤害提升', dmg: 54, fireCd: 0.24, speed: 66, ammo: 20, stagger: 7, burst: 1, col: [2.1, 1.4, 0.45], chargeMode: 'none' },
      { desc: '废土改装炮 · 解锁蓄力重弹', dmg: 74, fireCd: 0.20, speed: 74, ammo: 24, stagger: 10, burst: 1, col: [2.4, 1.2, 0.35], chargeMode: 'mega', chargeDmg: 190 },
    ],
  },
  wpn_zaku: {
    id: 'wpn_zaku', slot: 'weapon', meshId: 'zaku', rarity: 1, enCost: 10,
    name: 'ZAKU DRUM MACHINEGUN', cnName: '扎古鼓匣机炮',
    desc: '高射速压制实弹/等离子机炮，清场拆部位极顺手',
    tiers: [
      { desc: '高速连射 · 弹匣 32 发', dmg: 44, fireCd: 0.12, speed: 70, ammo: 32, stagger: 6, burst: 1, col: [2.4, 1.15, 0.25], chargeMode: 'none' },
      { desc: '双联加特林 · 每次2连发 + 解锁蓄力爆裂弹', dmg: 42, fireCd: 0.13, speed: 76, ammo: 42, stagger: 7, burst: 2, col: [2.6, 0.95, 0.22], chargeMode: 'fan', chargeDmg: 170 },
      { desc: '烈焰风暴机炮 · 3连扇射 + 高爆蓄力弹幕', dmg: 52, fireCd: 0.12, speed: 84, ammo: 54, stagger: 9, burst: 3, col: [2.8, 0.72, 0.18], chargeMode: 'fan', chargeDmg: 240 },
    ],
  },
  wpn_sniper: {
    id: 'wpn_sniper', slot: 'weapon', meshId: 'sniper', rarity: 2, enCost: 16,
    name: 'DOM SNIPER RAIL-BEAM', cnName: '大魔长管狙击炮',
    desc: '极高单发穿甲光束，长按 [J] 发射超远距穿透狙击炮！',
    tiers: [
      { desc: '高伤点射 · 长按 [J] 穿透狙击米加炮', dmg: 96, fireCd: 0.32, speed: 96, ammo: 14, stagger: 16, burst: 1, col: [2.5, 0.28, 0.85], chargeMode: 'mega', chargeDmg: 280 },
      { desc: '超导狙击管 · 极高部位破坏与失衡', dmg: 132, fireCd: 0.28, speed: 108, ammo: 18, stagger: 22, burst: 1, col: [2.7, 0.28, 1.15], chargeMode: 'mega', chargeDmg: 380 },
      { desc: '轨炮歼星者 · 蓄力超粗贯通光束！', dmg: 172, fireCd: 0.24, speed: 120, ammo: 22, stagger: 28, burst: 1, col: [2.9, 0.45, 1.65], chargeMode: 'mega', chargeDmg: 520, chargeWidth: 2.3 },
    ],
  },
  wpn_gundam: {
    id: 'wpn_gundam', slot: 'weapon', meshId: 'gundam', rarity: 3, enCost: 22,
    name: 'RX-F BEAM RIFLE', cnName: '高达高能光束步枪',
    desc: '均衡极品光束步枪，长按 [J] 轰出灼地穿透米加粒子炮！',
    tiers: [
      { desc: '高能点射 · 长按 [J] 灼地米加炮', dmg: 76, fireCd: 0.16, speed: 84, ammo: 24, stagger: 10, burst: 1, col: [2.3, 0.38, 1.85], chargeMode: 'mega', chargeDmg: 285 },
      { desc: '双联高出力步枪 · 双发点射 + 强化米加炮', dmg: 68, fireCd: 0.15, speed: 92, ammo: 30, stagger: 11, burst: 2, col: [2.5, 0.42, 2.0], chargeMode: 'mega', chargeDmg: 390 },
      { desc: '流星破坏步枪 · 双发高伤 + 三联扇形米加炮！', dmg: 88, fireCd: 0.14, speed: 100, ammo: 36, stagger: 14, burst: 2, col: [0.55, 2.4, 2.8], chargeMode: 'tri_mega', chargeDmg: 320 },
    ],
  },
  wpn_boss: {
    id: 'wpn_boss', slot: 'weapon', meshId: 'boss', rarity: 3, enCost: 24,
    name: 'CRIMSON TWIN CANNON', cnName: '绯红双管粒子炮',
    desc: '王牌双联猩红重炮，超高爆发 + 蓄力三向粒子轰击',
    tiers: [
      { desc: '双联重炮 · 长按 [J] 猩红米加炮', dmg: 62, fireCd: 0.18, speed: 82, ammo: 26, stagger: 11, burst: 2, col: [2.6, 0.52, 0.18], chargeMode: 'mega', chargeDmg: 310 },
      { desc: '赤色超导炮 · 三联扇射 + 爆裂米加炮', dmg: 70, fireCd: 0.17, speed: 90, ammo: 32, stagger: 13, burst: 3, col: [2.8, 0.48, 0.15], chargeMode: 'tri_mega', chargeDmg: 270 },
      { desc: '彗星终焉炮 · 毁灭性三向粗光束！', dmg: 90, fireCd: 0.15, speed: 98, ammo: 40, stagger: 16, burst: 3, col: [3.0, 0.65, 0.22], chargeMode: 'tri_mega', chargeDmg: 380 },
    ],
  },
  wpn_ma: {
    id: 'wpn_ma', slot: 'weapon', meshId: 'ma', rarity: 4, enCost: 34,
    name: 'ECLIPSE MEGA CANNON', cnName: '蚀日 MA 粒子主炮',
    desc: '巨型 MA 舰首粒子炮移植！点射扇形重弹，长按轰出三联日蚀米加炮',
    tiers: [
      { desc: '三向粒子扇射 · 长按 [J] 三联日蚀米加炮', dmg: 76, fireCd: 0.20, speed: 86, ammo: 28, stagger: 14, burst: 3, col: [2.8, 0.45, 0.14], chargeMode: 'tri_mega', chargeDmg: 320 },
      { desc: 'MA 过载炉炮 · 高频三射 + 超宽日蚀炮', dmg: 96, fireCd: 0.18, speed: 94, ammo: 36, stagger: 17, burst: 3, col: [3.0, 0.58, 0.18], chargeMode: 'tri_mega', chargeDmg: 430, chargeWidth: 2.2 },
      { desc: '日蚀灭世炮 · 五向全屏粒子风暴 + 蓄力毁天灭地！', dmg: 105, fireCd: 0.16, speed: 102, ammo: 48, stagger: 20, burst: 5, col: [3.2, 0.85, 0.25], chargeMode: 'penta_mega', chargeDmg: 390, chargeWidth: 2.4 },
    ],
  },
};

// Map enemy archetypes -> their exact 5-slot drop table (for Targeted Part-Break & loot pool!)
export const ENEMY_PART_TABLES = {
  zaku: {
    head: 'head_zaku',
    arms: 'arms_zaku',
    legs: 'legs_zaku',
    backpack: 'bp_zaku',
    weapon: 'wpn_zaku',
  },
  sniper: {
    head: 'head_sniper',
    arms: 'arms_sniper',
    legs: 'legs_sniper',
    backpack: 'bp_sniper',
    weapon: 'wpn_sniper',
  },
  ally: {
    head: 'head_ally',
    arms: 'arms_gundam',
    legs: 'legs_gundam',
    backpack: 'bp_ally',
    weapon: 'wpn_gundam',
  },
  gundam: {
    head: 'head_gundam',
    arms: 'arms_gundam',
    legs: 'legs_gundam',
    backpack: 'bp_gundam',
    weapon: 'wpn_gundam',
  },
  boss: {
    head: 'head_boss',
    arms: 'arms_boss',
    legs: 'legs_boss',
    backpack: 'bp_boss',
    weapon: 'wpn_boss',
  },
  ma_boss: {
    head: 'head_ma',
    arms: 'arms_ma',
    legs: 'legs_ma',
    backpack: 'bp_ma',
    weapon: 'wpn_ma',
  },
  ma_pod: {
    head: 'head_ma',
    arms: 'arms_ma',
    legs: 'legs_ma',
    backpack: 'bp_ma',
    weapon: 'wpn_ma',
  },
};

export function createStarterLoadout(bonusPartId = null) {
  const eq = {
    head: { id: 'head_scrap', tier: 0 },
    arms: { id: 'arms_scrap', tier: 0 },
    legs: { id: 'legs_scrap', tier: 0 },
    backpack: { id: 'bp_scrap', tier: 0 },
    weapon: { id: 'wpn_scrap', tier: 0 },
  };
  if (bonusPartId && PARTS_DB[bonusPartId]) {
    const p = PARTS_DB[bonusPartId];
    eq[p.slot] = { id: p.id, tier: 0 };
  }
  return eq;
}

export function getPartEffectiveCost(partId, tier = 0) {
  const p = PARTS_DB[partId];
  if (!p) return 0;
  return Math.max(0, p.enCost - tier * 3);
}

export function getPartTierSpec(partId, tier = 0) {
  const p = PARTS_DB[partId];
  if (!p) return null;
  const idx = Math.max(0, Math.min(p.tiers.length - 1, tier));
  return p.tiers[idx];
}

// Aggregate all 5 equipped slots + Reactor Output Cap + OVERLOAD penalty!
export function computeLoadoutStats(equipped, reactorCap) {
  const hSpec = getPartTierSpec(equipped.head.id, equipped.head.tier);
  const aSpec = getPartTierSpec(equipped.arms.id, equipped.arms.tier);
  const lSpec = getPartTierSpec(equipped.legs.id, equipped.legs.tier);
  const bSpec = getPartTierSpec(equipped.backpack.id, equipped.backpack.tier);
  const wSpec = getPartTierSpec(equipped.weapon.id, equipped.weapon.tier);

  let enUsed = 0;
  let nonScrapCount = 0;
  for (const s of SLOTS) {
    const entry = equipped[s];
    enUsed += getPartEffectiveCost(entry.id, entry.tier);
    if (PARTS_DB[entry.id].rarity > 0 || entry.tier > 0) nonScrapCount++;
  }

  const overloaded = enUsed > reactorCap;
  const overloadExcess = Math.max(0, enUsed - reactorCap);
  // Overload slows Boost regeneration & slightly dampens top speed, never hard-locks equipment!
  const overloadBoostMul = overloaded ? Math.max(0.32, 1.0 - overloadExcess * 0.022) : 1.0;
  const overloadSpeedMul = overloaded ? Math.max(0.76, 1.0 - overloadExcess * 0.008) : 1.0;

  return {
    enUsed,
    enCap: reactorCap,
    overloaded,
    overloadExcess,
    nonScrapCount,
    maxHp: 680 + (hSpec.hpBonus || 0) + Math.round((reactorCap - 35) * 4.5),
    // Head
    lockRange: hSpec.lockRange,
    critMult: hSpec.critMult,
    breakMult: hSpec.breakMult,
    // Arms
    meleeSteps: aSpec.meleeSteps,
    meleeDmg: aSpec.meleeDmg,
    meleeRange: aSpec.meleeRange,
    meleeStaggerMul: aSpec.staggerBonus || 1.0,
    canGuard: aSpec.canGuard,
    jgWindow: aSpec.canGuard ? aSpec.jgWindow + (hSpec.jgBonus || 0) : 0,
    counterMult: aSpec.counterMult,
    beamShield: aSpec.beamShield,
    forceCounterMega: !!aSpec.forceCounterMega,
    // Legs
    speedMul: lSpec.speedMul * overloadSpeedMul,
    canDash: lSpec.canDash,
    dashSpd: lSpec.dashSpd,
    canHover: lSpec.canHover || bSpec.canHoverGrant,
    hoverY: lSpec.canHover ? lSpec.hoverY : (bSpec.canHoverGrant ? 4.8 : 1.0),
    evadeBonus: lSpec.evadeBonus,
    // Backpack
    maxBoost: bSpec.maxBoost,
    boostRegen: bSpec.boostRegen * overloadBoostMul,
    bpSkill: bSpec.skill,
    bpSkillCount: bSpec.skillCount,
    bpSkillCd: bSpec.skillCd,
    // Weapon
    wpnDmg: wSpec.dmg,
    wpnFireCd: wSpec.fireCd,
    wpnSpeed: wSpec.speed,
    wpnAmmo: wSpec.ammo,
    wpnStagger: wSpec.stagger,
    wpnBurst: wSpec.burst,
    wpnCol: wSpec.col,
    chargeMode: wSpec.chargeMode,
    chargeDmg: wSpec.chargeDmg || 220,
    chargeWidth: wSpec.chargeWidth || 1.55,
    // SPA unlocks once at least 1 enemy part or evolution is installed
    canSpa: nonScrapCount >= 1,
  };
}

// ─── 6-STAGE BRANCHING NIGHT RAID SECTOR DEFINITIONS ─────────────────────────
export function getSectorChoices(stage) {
  if (stage === 1) {
    return [{
      id: 's1_scrap_duel',
      title: 'SECTOR 01 · 废土苏醒',
      subtitle: '1v1 单挑残损巡逻扎古 · 夺取你的第一块机动/武装部件',
      rockLayout: 0,
      badge: '首战 1v1',
      enemies: [{ kind: 'zaku', x: 20, z: -12, hp: 210, fireSlow: 1.55 }],
      dropHint: '扎古腿部(解锁瞬步) / 钉刺盾臂(解锁弹反) / 鼓匣机炮',
      bonusCores: 0,
    }];
  }

  if (stage === 2) {
    return [
      {
        id: 's2_sniper_ridge',
        title: '狙击高地 · 废墟峡谷',
        subtitle: '猎杀大魔狙击手，抢夺超长狙击炮与热核悬浮裙腿',
        rockLayout: 1,
        badge: '狙击 / 悬浮流',
        enemies: [
          { kind: 'sniper', x: 26, z: -14, hp: 290 },
          { kind: 'zaku', x: 16, z: 14, hp: 230 },
        ],
        dropHint: '大魔狙击炮 / 热核悬浮腿 / 狙击雷达头',
        bonusCores: 0,
      },
      {
        id: 's2_outpost_raid',
        title: '扎古补给哨站 · 突击战',
        subtitle: '正面迎击双机巡逻队，稳定凑齐防反盾臂与导弹背包',
        rockLayout: 2,
        badge: '近战 / 导弹流',
        enemies: [
          { kind: 'zaku', x: 22, z: -12, hp: 260 },
          { kind: 'zaku', x: 24, z: 12, hp: 260 },
        ],
        dropHint: '扎古钉刺盾臂 / 推进导弹背 / 额外 +1 能量核心',
        bonusCores: 1,
      },
    ];
  }

  if (stage === 3) {
    return [
      {
        id: 's3_prototype_vault',
        title: '失落高达试验场 · 暴走原型机',
        subtitle: '拦截失控的 RX-F 高达无人试作机！高风险高回报',
        rockLayout: 3,
        badge: '高达神装池',
        enemies: [
          { kind: 'gundam', x: 24, z: -12, hp: 620, maxStagger: 85 },
          { kind: 'zaku', x: 18, z: 16, hp: 280 },
        ],
        dropHint: '高达 V-Fin 头 / 光束盾斩击臂 / Hi-MAT 6浮游翼 / 光束步枪',
        bonusCores: 0,
      },
      {
        id: 's3_redwing_intercept',
        title: '赤翼截击空域 · 高机动缠斗',
        subtitle: '对抗失控红翼截击机与狙击大魔，夺取掠空飞翼与悬浮武装',
        rockLayout: 1,
        badge: '机动 / 弹幕池',
        enemies: [
          { kind: 'ally', x: 24, z: -10, hp: 560, maxStagger: 80 },
          { kind: 'sniper', x: 30, z: 14, hp: 330 },
        ],
        dropHint: '红翼掠空飞翼 / 高达光束步枪 / 大魔稳像臂 / +1 核心',
        bonusCores: 1,
      },
    ];
  }

  if (stage === 4) {
    return [{
      id: 's4_crimson_ace',
      title: 'SECTOR 04 · 绯红王牌拦截战',
      subtitle: '中段 Boss：绯红王牌指挥官率队袭来！击破夺取三倍速与战斧重炮',
      rockLayout: 0,
      badge: 'MID-BOSS',
      enemies: [
        { kind: 'boss', x: 24, z: -12, hp: 1280, maxStagger: 100 },
        { kind: 'zaku', x: 16, z: 16, hp: 320 },
      ],
      dropHint: '绯红双角头 / 战斧臂 / 三倍速腿 / 王牌翼 / 双管粒子炮',
      bonusCores: 1,
    }];
  }

  if (stage === 5) {
    return [
      {
        id: 's5_psycommu_arsenal',
        title: '塞可缪兵器库 · 终战前整备',
        subtitle: '挑战高能高达原型机 + 大魔狙击手，补齐顶级浮游/光束神装',
        rockLayout: 2,
        badge: '顶级高达池',
        enemies: [
          { kind: 'gundam', x: 24, z: -14, hp: 780, maxStagger: 95 },
          { kind: 'sniper', x: 32, z: 10, hp: 400 },
          { kind: 'zaku', x: -16, z: -20, hp: 360 },
        ],
        dropHint: '高达全套 Ace 部件 + 额外 +2 能量核心',
        bonusCores: 2,
      },
      {
        id: 's5_crimson_vanguard',
        title: '赤红亲卫防线 · 极限试炼',
        subtitle: '突破绯红重装先遣队，获取高额进化核心与满额修复',
        rockLayout: 3,
        badge: '核心富矿',
        enemies: [
          { kind: 'boss', x: 26, z: -10, hp: 1050, maxStagger: 100 },
          { kind: 'ally', x: 20, z: 16, hp: 580, maxStagger: 80 },
        ],
        dropHint: '绯红王牌部件 + 额外 +3 能量核心 + 战后装甲修复',
        bonusCores: 3,
        bonusHeal: 260,
      },
    ];
  }

  if (stage === 6) {
    return [{
      id: 's6_ma_eclipse',
      title: 'SECTOR 06 · 巨型 MA-09 ECLIPSE',
      subtitle: '最终决战：击碎左右双联翼舱，以腾空与精准弹反讨伐绝望巨兽！',
      rockLayout: 0,
      badge: 'FINAL MA BOSS',
      isMABoss: true,
      enemies: [],
      dropHint: 'MA-09 传说部件（双联光束翼舱 / 蚀日粒子主炮 / 斥力重爪）',
      bonusCores: 3,
    }];
  }

  // Stage 7+ Endless Abyss Mode!
  const scale = 1 + (stage - 6) * 0.28;
  const isMA = stage % 2 === 0;
  return [
    {
      id: `endless_a_${stage}`,
      title: `无尽深渊 ${stage} 层 · ${isMA ? '日蚀 MA 再临' : '王牌猎杀阵'}`,
      subtitle: isMA ? '强化型 MA-09 ECLIPSE 与精锐护卫队' : '双王牌 + 狙击手高压混战，爆刷进化核心',
      rockLayout: stage % 4,
      badge: isMA ? 'ENDLESS MA' : 'ENDLESS ACE',
      isMABoss: isMA,
      endlessScale: scale,
      enemies: isMA ? [] : [
        { kind: 'boss', x: 24, z: -12, hp: Math.round(1250 * scale), maxStagger: 110 },
        { kind: 'gundam', x: 18, z: 16, hp: Math.round(820 * scale), maxStagger: 95 },
        { kind: 'sniper', x: -18, z: -20, hp: Math.round(450 * scale) },
      ],
      dropHint: isMA ? 'MA-CLASS 传说部件 + 3 核心' : 'ACE 级部件 + 2 核心',
      bonusCores: isMA ? 3 : 2,
    },
    {
      id: `endless_b_${stage}`,
      title: `无尽深渊 ${stage} 层 · 极限机群突围`,
      subtitle: '高速多机围剿战，通关获得巨量能量核心用于全装觉醒',
      rockLayout: (stage + 2) % 4,
      badge: 'CORE RUSH',
      endlessScale: scale,
      enemies: [
        { kind: 'ally', x: 24, z: -16, hp: Math.round(680 * scale), maxStagger: 85 },
        { kind: 'sniper', x: 30, z: 12, hp: Math.round(460 * scale) },
        { kind: 'zaku', x: -18, z: -18, hp: Math.round(420 * scale) },
        { kind: 'zaku', x: 14, z: 20, hp: Math.round(420 * scale) },
      ],
      dropHint: '全系部件池 + 额外 +4 能量核心 + 300 装甲修复',
      bonusCores: 4,
      bonusHeal: 300,
    },
  ];
}

// ─── LOCALSTORAGE META CODEX & BLUEPRINT PERSISTENCE ─────────────────────────
const META_KEY = 'sd_gundam_night_raid_meta_v1';

export function loadMetaCodex() {
  const fallback = {
    discovered: ['head_scrap', 'arms_scrap', 'legs_scrap', 'bp_scrap', 'wpn_scrap'],
    maxTiers: {},
    runsCompleted: 0,
    bestStage: 1,
    totalKills: 0,
    totalPartBreaks: 0,
    selectedStarterPart: null,
  };
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      discovered: Array.isArray(parsed.discovered) ? parsed.discovered : fallback.discovered,
      maxTiers: parsed.maxTiers && typeof parsed.maxTiers === 'object' ? parsed.maxTiers : {},
    };
  } catch {
    return fallback;
  }
}

export function saveMetaCodex(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function recordDiscoveredPart(meta, partId, tier = 0) {
  if (!PARTS_DB[partId]) return false;
  let changed = false;
  if (!meta.discovered.includes(partId)) {
    meta.discovered.push(partId);
    changed = true;
  }
  const prevTier = meta.maxTiers[partId] ?? -1;
  if (tier > prevTier) {
    meta.maxTiers[partId] = tier;
    changed = true;
  }
  if (changed) saveMetaCodex(meta);
  return changed;
}

export function getMetaStarterEnBonus(meta) {
  // Every 5 discovered non-scrap parts grants +3 base Reactor Output (up to +15)!
  const nonScrap = meta.discovered.filter((id) => PARTS_DB[id] && PARTS_DB[id].rarity > 0).length;
  return Math.min(15, Math.floor(nonScrap / 5) * 3);
}
