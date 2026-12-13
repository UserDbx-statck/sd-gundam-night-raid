// SD GUNDAM NIGHT RAID — 《夜袭奇境 v1》Core Data Registry
// 4-Room Tactical Labyrinth, 4 Live-Swap Mecha Upgrade Modules, 8 Skill-Triggered Chips, and N1/N2/N3 Difficulty Ladder.

export const DIFFICULTY_PRESETS = {
  N1: {
    id: 'N1', label: 'N1 · 侦察标准', badge: 'N1',
    enemyHpMul: 1.15, enemyDmgMul: 1.15, bossHp: 3800, bossShield: 1100,
    telegraphMul: 1.0, safeTimeSec: 30, bossExtraMoves: false,
    desc: '单人硬核标准 · Boss 会霸体反击与多招轮换 · 考验闪避与弹刀',
  },
  N2: {
    id: 'N2', label: 'N2 · 硬核要塞', badge: 'N2',
    enemyHpMul: 1.38, enemyDmgMul: 1.35, bossHp: 4600, bossShield: 1350,
    telegraphMul: 0.90, safeTimeSec: 25, bossExtraMoves: true,
    desc: 'Boss 跳斩附带导弹齐射 + 更快出招节奏 · 轨道炮倒计时更紧',
  },
  N3: {
    id: 'N3', label: 'N3 · 噩梦魔神', badge: 'N3',
    enemyHpMul: 1.65, enemyDmgMul: 1.55, bossHp: 5400, bossShield: 1600,
    telegraphMul: 0.82, safeTimeSec: 20, bossExtraMoves: true,
    desc: '极限魔神战 · 吃两下重击大破 · 极度考验完美闪避与精准弹刀',
  },
};

// 4 Functional Mecha Modules upgraded via SP in Field Hangar (visibly swaps real 3D parts on the player mech!)
export const MECHA_MODULES = [
  {
    id: 'weapon',
    name: '武器武装',
    icon: '⚔',
    accent: '#ffe45e',
    maxLv: 4,
    costs: [1, 1, 2, 2],
    tiers: [
      { label: 'I 阶基础武装', desc: '步枪 I · 重炮 I · 军刀 I' },
      { label: 'II 阶战术武装', desc: '武装全面升至 II 阶 · 攻击与破盾 +14%' },
      { label: 'III 阶高频武装', desc: '武装升至 III 阶 · 剑气射程与削韧 +18%' },
      { label: 'IV 阶传说武装', desc: '武装升至 IV 阶 · 备弹与重炮溅射强化' },
      { label: '✦ 6.4m 破空斩舰刀', desc: '太刀进化为 6.4m 巨刃 · 居合与开山劈范围大增!' },
    ],
  },
  {
    id: 'propulsion',
    name: '核心推进',
    icon: '🚀',
    accent: '#5eeeff',
    maxLv: 2,
    costs: [1, 2],
    tiers: [
      { label: '标准推进器', desc: '基础悬浮滑行与 [Space] 冲刺闪避' },
      { label: 'Lv.1 高压喷口', desc: '推进槽上限 +30 · 闪避冷却 -15%' },
      { label: '✦ Lv.2 装配赤曜晶翼', desc: '实装背部赤曜晶翼 · 空中推进翻倍 & 闪避附带晶翼反击微弹!' },
    ],
  },
  {
    id: 'defense',
    name: '重装防御',
    icon: '🛡',
    accent: '#78ffa8',
    maxLv: 2,
    costs: [1, 2],
    tiers: [
      { label: '标准白甲素体', desc: '基础装甲与太刀精准弹刀' },
      { label: 'Lv.1 强化复合甲', desc: '最大装甲 +220 & 立即修甲 35% · 弹刀判定窗 +0.06s' },
      { label: '✦ Lv.2 装配赤曜臂盾', desc: '实装左手赤曜臂盾 · 解锁超载 EMP (范围+40%且强晕敌机)!' },
    ],
  },
  {
    id: 'firecontrol',
    name: '战术火控',
    icon: '🎯',
    accent: '#ff9b52',
    maxLv: 2,
    costs: [1, 2],
    tiers: [
      { label: '标准火控雷达', desc: '4 连肩部导弹 · 常规浮游僚机' },
      { label: 'Lv.1 扩容弹仓', desc: '全部备弹上限 +35% · 导弹齐射数 +2' },
      { label: '✦ Lv.2 解锁全弹齐射', desc: '按 [U] 同步触发肩部导弹 + 僚机锁定齐射 Full Burst!' },
    ],
  },
];

// 8 Pure Skill-Triggered Tactical Chips (ZERO boring flat-attack bloat — rewards player skill!)
export const TACTICAL_CHIPS = [
  {
    id: 'evade_iaido',
    family: '极限闪避流',
    name: '瞬步凝刃',
    color: '#5eeeff',
    icon: '⚡',
    desc: '触发 [Space] 极限闪避后 2.5s 内，下一次拔刀/居合斩伤害 ×1.65 且必破防暴击',
  },
  {
    id: 'evade_counter',
    family: '极限闪避流',
    name: '反击追魂弹',
    color: '#5eeeff',
    icon: '🚀',
    desc: '每次触发极限闪避子弹时间，自动向攻击者齐射 2 枚高削韧反击追踪导弹',
  },
  {
    id: 'swap_shred',
    family: '武器切换流',
    name: '破盾追斩',
    color: '#ff9b52',
    icon: '🔄',
    desc: '用重炮 [2] 击碎蓝盾后 2.5s 内切太刀 [3] 命中，削韧效率 ×2.0 极速逼出处决',
  },
  {
    id: 'exec_emp',
    family: '武器切换流',
    name: '处决超频',
    color: '#ff9b52',
    icon: '💥',
    desc: '发动破防处决瞬间立刻重置 [L/H] EMP 冷却，并回复 180 点机体装甲',
  },
  {
    id: 'backstab_flash',
    family: '背刺身法流',
    name: '背刺一闪',
    color: '#c084fc',
    icon: '🗡',
    desc: '[Space+J] 一闪穿身从敌机侧后方命中时，伤害 +45% 且削韧翻倍',
  },
  {
    id: 'highground_plunge',
    family: '背刺身法流',
    name: '居高临下',
    color: '#c084fc',
    icon: '🦅',
    desc: '在高台俯射时破盾加成由 +25% 增至 +55%，空中 [坠星下劈] 命中返还 50% 推进槽',
  },
  {
    id: 'perfect_iaido',
    family: '精准居合流',
    name: '完美拔刀 · 断弹',
    color: '#ffe45e',
    icon: '✦',
    desc: '居合蓄满后的 0.30s 黄金窗口松手，释放双倍穿透月牙波并劈碎沿途敌方炮弹',
  },
  {
    id: 'phantom_echo',
    family: '精准居合流',
    name: '残影回响斩',
    color: '#ffe45e',
    icon: '👻',
    desc: '一闪穿身或满蓄居合留下的 3D 残影 0.65s 后原地补斩一次，造成 65% 追加伤害',
  },
];

// 4-Room 1-Floor Tactical Labyrinth Definitions (Reuses basalt mesas & cover rocks with distinct layouts & mechanics!)
export const LABYRINTH_ROOMS = {
  room1_outpost: {
    id: 'room1_outpost',
    roomNum: 1,
    name: 'ROOM 1/4 · 前哨突围战',
    sub: '清完首波开启撤退门 · 引爆橙色聚能罐可重创突进猎犬！',
    baseSp: 3,
    exitPos: [44, -28],
    mesas: [
      { id: 'center', x: 0,   z: -4,  baseR: 11.4, wallR: 9.8, topR: 8.2, height: 6.2, mesh: 'mesaPlateauL', yaw: 0.25 },
      { id: 'west',   x: -36, z: 14,  baseR: 8.8,  wallR: 7.6, topR: 6.2, height: 4.8, mesh: 'mesaPlateauM', yaw: 1.4 },
      { id: 'east',   x: 38,  z: -16, baseR: 8.8,  wallR: 7.6, topR: 6.2, height: 4.8, mesh: 'mesaPlateauM', yaw: 2.6 },
    ],
    barrels: [
      { x: 14, z: -8 }, { x: -16, z: -14 }, { x: 24, z: 12 }, { x: -8, z: 18 },
    ],
    pylons: [],
    enemies: [
      { role: 'grunt', x: 18, z: -12, hp: 480, shield: 180 },
      { role: 'hound', x: -14, z: -18, hp: 310, shield: 0 },
      { role: 'hound', x: 26, z: 6, hp: 310, shield: 0 },
    ],
    nextChoices: [
      { id: 'room2_fortress', title: '路线 A · 护盾要塞强攻', badge: '4 SP · 充能塔', desc: '1.6× 重盾双炮精英 + 护盾充能塔连线，先斩塔再破盾！', accent: '#5eeeff' },
      { id: 'room2_sniper',   title: '路线 B · 狙击高台压制', badge: '3 SP · 修甲+25%', desc: '高台狙击群 + 猎犬伏击，制高点抢夺与极限闪避考场', accent: '#78ffa8' },
    ],
  },
  room2_fortress: {
    id: 'room2_fortress',
    roomNum: 2,
    name: 'ROOM 2/4 · 护盾要塞强攻',
    sub: '优先斩毁青色护盾充能塔断绝回盾 · 诱爆能量罐破防重盾精英！',
    baseSp: 4,
    exitPos: [-44, -26],
    mesas: [
      { id: 'center', x: 2,   z: -6,  baseR: 11.4, wallR: 9.8, topR: 8.2, height: 6.2, mesh: 'mesaPlateauL', yaw: 1.1 },
      { id: 'north',  x: -26, z: -28, baseR: 8.8,  wallR: 7.6, topR: 6.2, height: 4.8, mesh: 'mesaPlateauM', yaw: 3.1 },
      { id: 'east',   x: 36,  z: 10,  baseR: 8.8,  wallR: 7.6, topR: 6.2, height: 4.8, mesh: 'mesaPlateauM', yaw: 0.4 },
    ],
    barrels: [
      { x: 16, z: -14 }, { x: -14, z: 6 }, { x: 24, z: -26 },
    ],
    pylons: [
      { x: 20, z: -6, kind: 'shield_gen', hp: 220 },
      { x: -18, z: -22, kind: 'shield_gen', hp: 220 },
    ],
    enemies: [
      { role: 'bastion', x: 10, z: -14, hp: 820, shield: 480 },
      { role: 'hound', x: -16, z: -10, hp: 330, shield: 0 },
      { role: 'grunt', x: 2, z: -6, hp: 500, shield: 220, onMesa: 0 },
    ],
    nextChoices: [
      { id: 'room3_gauntlet', title: '路线 A · 双精英绞杀房', badge: '4 SP · 高风险', desc: '重盾精英 + 赤曜近战精英联手夹击，丰厚 SP 冲满级！', accent: '#ff6b57' },
      { id: 'room3_supply',   title: '路线 B · 战地补给拦截', badge: '3 SP · 全满修甲', desc: '拦截轻量运输卫队，稳健回复装甲并整理配置迎战魔神', accent: '#78ffa8' },
    ],
  },
  room2_sniper: {
    id: 'room2_sniper',
    roomNum: 2,
    name: 'ROOM 2/4 · 狙击高台压制',
    sub: '跃上玄武岩高台享受 +25% 破盾增益 · [Space] 闪避狙击压制！',
    baseSp: 3,
    healPct: 0.25,
    exitPos: [44, -26],
    mesas: [
      { id: 'center', x: 0,   z: -8,  baseR: 11.4, wallR: 9.8, topR: 8.2, height: 6.2, mesh: 'mesaPlateauL', yaw: 2.0 },
      { id: 'west',   x: -34, z: -14, baseR: 8.8,  wallR: 7.6, topR: 6.2, height: 4.8, mesh: 'mesaPlateauM', yaw: 0.9 },
      { id: 'east',   x: 34,  z: -14, baseR: 8.8,  wallR: 7.6, topR: 6.2, height: 4.8, mesh: 'mesaPlateauM', yaw: 4.2 },
    ],
    barrels: [
      { x: 0, z: -4 }, { x: -20, z: 8 }, { x: 20, z: 8 },
    ],
    pylons: [],
    enemies: [
      { role: 'grunt', x: -34, z: -14, hp: 480, shield: 240, onMesa: 1 },
      { role: 'grunt', x: 34, z: -14, hp: 480, shield: 240, onMesa: 2 },
      { role: 'hound', x: -10, z: -22, hp: 330, shield: 0 },
      { role: 'hound', x: 14, z: -20, hp: 330, shield: 0 },
    ],
    nextChoices: [
      { id: 'room3_gauntlet', title: '路线 A · 双精英绞杀房', badge: '4 SP · 高风险', desc: '重盾精英 + 赤曜近战精英联手夹击，丰厚 SP 冲满级！', accent: '#ff6b57' },
      { id: 'room3_supply',   title: '路线 B · 战地补给拦截', badge: '3 SP · 全满修甲', desc: '拦截轻量运输卫队，稳健回复装甲并整理配置迎战魔神', accent: '#78ffa8' },
    ],
  },
  room3_gauntlet: {
    id: 'room3_gauntlet',
    roomNum: 3,
    name: 'ROOM 3/4 · 双精英绞杀房',
    sub: '高危考场！看准金光挥刀弹反近战精英，借爆裂罐速破重盾！',
    baseSp: 4,
    exitPos: [0, -44],
    mesas: [
      { id: 'west',  x: -28, z: -8, baseR: 11.4, wallR: 9.8, topR: 8.2, height: 6.2, mesh: 'mesaPlateauL', yaw: 0.5 },
      { id: 'east',  x: 28,  z: -8, baseR: 11.4, wallR: 9.8, topR: 8.2, height: 6.2, mesh: 'mesaPlateauL', yaw: 3.6 },
    ],
    barrels: [
      { x: 0, z: -6 }, { x: -12, z: -22 }, { x: 12, z: -22 }, { x: 0, z: 12 },
    ],
    pylons: [
      { x: 0, z: -26, kind: 'shield_gen', hp: 250 },
    ],
    enemies: [
      { role: 'bastion', x: -14, z: -14, hp: 860, shield: 520 },
      { role: 'samurai', x: 14, z: -14, hp: 780, shield: 320 },
      { role: 'hound', x: 0, z: -20, hp: 340, shield: 0 },
    ],
    nextChoices: [
      { id: 'room4_boss', title: '最终决战 · 魔神巨岩祭坛', badge: '7.5m BOSS', desc: '迎战 2.3× 人形重装魔神！利用可破坏掩体柱挡激光、精准弹刀破防！', accent: '#ff4842' },
    ],
  },
  room3_supply: {
    id: 'room3_supply',
    roomNum: 3,
    name: 'ROOM 3/4 · 战地补给拦截',
    sub: '击溃护卫小队夺取满额修甲补给，整装迎战关底魔神！',
    baseSp: 3,
    healPct: 0.65,
    exitPos: [0, -44],
    mesas: [
      { id: 'center', x: 0, z: -6, baseR: 11.4, wallR: 9.8, topR: 8.2, height: 6.2, mesh: 'mesaPlateauL', yaw: 1.7 },
    ],
    barrels: [
      { x: -16, z: -6 }, { x: 16, z: -6 }, { x: 0, z: 14 },
    ],
    pylons: [],
    enemies: [
      { role: 'samurai', x: 0, z: -6, hp: 720, shield: 280, onMesa: 0 },
      { role: 'hound', x: -18, z: -12, hp: 320, shield: 0 },
      { role: 'hound', x: 18, z: -12, hp: 320, shield: 0 },
    ],
    nextChoices: [
      { id: 'room4_boss', title: '最终决战 · 魔神巨岩祭坛', badge: '7.5m BOSS', desc: '迎战 2.3× 人形重装魔神！利用可破坏掩体柱挡激光、精准弹刀破防！', accent: '#ff4842' },
    ],
  },
  room4_boss: {
    id: 'room4_boss',
    roomNum: 4,
    isBossRoom: true,
    name: 'ROOM 4/4 · 魔神降临 · 巨岩祭坛',
    sub: '7.5m 重装魔神降临！掩体柱可挡红线激光 · 金光挥斩可 [J] 弹刀！',
    baseSp: 0,
    exitPos: null,
    mesas: [
      { id: 'altar', x: 0, z: -6, baseR: 11.4, wallR: 9.8, topR: 8.2, height: 6.2, mesh: 'mesaPlateauL', yaw: 0.2 },
    ],
    barrels: [
      { x: -18, z: 4 }, { x: 18, z: 4 }, { x: -18, z: -18 }, { x: 18, z: -18 },
    ],
    pylons: [
      { x: -15, z: -6, kind: 'cover_pillar', hp: 180 },
      { x:  15, z: -6, kind: 'cover_pillar', hp: 180 },
      { x: 0,   z: 10, kind: 'cover_pillar', hp: 180 },
      { x: 0,   z: -22, kind: 'cover_pillar', hp: 180 },
    ],
    enemies: [
      { role: 'warlord_boss', x: 0, z: -6, onMesa: 0 },
    ],
    nextChoices: [],
  },
};
