// SD GUNDAM NIGHT RAID — Centralized Live-Tuning Parameter Registry (`src/game-config.js`)
// Persisted in localStorage (`sdg_tuning_v1`) and hot-reloaded in real time by both `tuning-lab.html` & `combat-demo.html`!

export const TUNING_STORAGE_KEY = 'sdg_tuning_v1';

export const DEFAULT_TUNING = {
  // 1. Weapons & Ballistics (User-Tuned Readable Heavy Ballistics!)
  rifleSpeed: 51,
  rifleCd: 0.30,
  rifleRecoil: 2.0,
  shellScale: 0.38,
  cannonSpeed: 39,
  cannonCd: 1.0,
  cannonRecoil: 10.0,
  sniperSpeed: 92,
  sniperCd: 1.15,
  sniperRecoil: 8.5,
  sniperChargeDur: 0.42,
  rarLenCommon: 0.69,
  rarLenRare: 0.92,
  rarLenEpic: 1.06,
  rarLenLegendary: 1.8,

  // 2. Melee, Parry & Cinematic Execution
  meleeSpeedMul: 1.56,      // Weighty, deliberate swings
  meleeBoostCost: 20,
  meleeCancelAt: 0.87,
  execDur: 1.55,            // Total 3-hit Phantom Cross Execution duration (s)
  execSlowMo: 0.46,         // Crisp bullet-time speed scale during Execution
  execHitstop: 0.19,        // Heavy final cleave freeze-frame impact (s)
  shakeMul: 0.7,

  // 3. 10-Ton Mecha Mobility Physics
  moveAccel: 37,
  glideDrag: 2.75,
  brakeDrag: 4.4,
  dashSpeed: 30,
  dashDur: 0.36,
  hoverDrain: 22,
  boostRegen: 34,

  // 4. Mecha Articulation & Stagger Kneel Pose Studio
  flightPitch: 0.32,        // Forward lean during hover-glide
  driftBank: 0.54,          // Max lateral bank tilt during strafing
  staggerDrop: 0.18,        // Vertical kneel drop when Staggered (zero ground clipping!)
  staggerPitch: 0.28,       // Forward torso slump angle when Staggered
  staggerHeadPitch: 0.35,   // Head bowed-down angle when Staggered
  staggerKnee: 0.78,        // Knee bend angle when Staggered
  staggerArmDroop: 0.36,    // Limp weapon arm droop when Staggered

  // 5. Camera, Lighting & Zero-Occlusion HUD
  camHeight: 35.5,
  camDist: 37.5,
  camFov: 40,
  bloomScale: 0.14,
  reticleRadius: 28,        // Outer corner-bracket clearance around mech (px)
  hideHudOnExec: 1,         // 1 = hide reticle & damage text during Execution
  showDmgPopups: 1,

  // 6. Enemy & Boss Combat Rhythm
  bossHp: 3800,
  bossShield: 1100,
  bossSpecCd: 1.35,
  antiStunlockHits: 3,
  parryWindow: 0.56,
};

export const TUNING_GROUPS = [
  {
    id: 'weapons', label: '枪炮弹道', icon: '🔫',
    items: [
      { key: 'rifleSpeed',   label: '步枪子弹飞行速度 (m/s)', min: 45,  max: 200, step: 2 },
      { key: 'rifleCd',      label: '步枪射击间隔 (s)',       min: 0.08, max: 0.45, step: 0.01 },
      { key: 'rifleRecoil',  label: '步枪后坐微推 (m/s)',     min: 0,   max: 4.0, step: 0.1 },
      { key: 'shellScale',   label: '3D 黄铜抛壳尺寸',        min: 0.12, max: 0.70, step: 0.02 },
      { key: 'cannonSpeed',     label: '重炮炮弹飞行速度 (m/s)', min: 35,  max: 160, step: 2 },
      { key: 'cannonCd',        label: '重炮装填间隔 (s)',       min: 0.40, max: 1.80, step: 0.02 },
      { key: 'cannonRecoil',    label: '重炮后坐后滑 (m/s)',     min: 0,   max: 16,  step: 0.4 },
      { key: 'sniperSpeed',     label: '狙击磁轨弹速 (m/s)',     min: 55,  max: 180, step: 2 },
      { key: 'sniperCd',        label: '狙击拉栓间隔 (s)',       min: 0.55, max: 2.00, step: 0.05 },
      { key: 'sniperRecoil',    label: '狙击重后坐滑退 (m/s)',   min: 0,   max: 16,  step: 0.5 },
      { key: 'sniperChargeDur', label: '狙击屏息蓄力时长 (s)',   min: 0.18, max: 1.00, step: 0.02 },
      { key: 'rarLenCommon',    label: '⚪ 普通品质武器长度倍率', min: 0.45, max: 1.40, step: 0.02 },
      { key: 'rarLenRare',      label: '🔵 精良品质武器长度倍率', min: 0.50, max: 1.50, step: 0.02 },
      { key: 'rarLenEpic',      label: '🟣 史诗品质武器长度倍率', min: 0.60, max: 1.60, step: 0.02 },
      { key: 'rarLenLegendary', label: '🟡 传说品质武器长度倍率', min: 0.70, max: 1.80, step: 0.02 },
    ],
  },
  {
    id: 'execution', label: '近战与处决', icon: '⚔',
    items: [
      { key: 'execDur',        label: '处决演出总时长 (s)',      min: 0.65, max: 2.40, step: 0.05 },
      { key: 'execSlowMo',     label: '处决子弹时间流速倍率',     min: 0.12, max: 0.85, step: 0.02 },
      { key: 'execHitstop',    label: '终结一刀顿帧定格 (s)',     min: 0.04, max: 0.30, step: 0.01 },
      { key: 'meleeSpeedMul',  label: '挥刀重量时长倍率 (越大约慢)', min: 0.80, max: 2.00, step: 0.04 },
      { key: 'meleeBoostCost', label: '每次挥刀消耗推进槽',       min: 0,    max: 30,   step: 1 },
      { key: 'meleeCancelAt',  label: '连段取消帧门槛 (0-1)',     min: 0.45, max: 0.95, step: 0.02 },
      { key: 'shakeMul',       label: '全局镜头震动倍率',         min: 0,    max: 2.0,  step: 0.1 },
    ],
  },
  {
    id: 'movement', label: '10吨机动', icon: '🚀',
    items: [
      { key: 'moveAccel',  label: '地面起步加速度',        min: 18,  max: 85,  step: 1 },
      { key: 'glideDrag',  label: '滑行惯性阻尼 (越小越滑)', min: 0.8, max: 5.5, step: 0.05 },
      { key: 'brakeDrag',  label: '反向急刹阻尼',          min: 1.8, max: 8.0, step: 0.1 },
      { key: 'dashSpeed',  label: '[Space] 冲刺初速 (m/s)', min: 18, max: 46,  step: 0.5 },
      { key: 'dashDur',    label: '[Space] 冲刺滑行时长 (s)', min: 0.18, max: 0.65, step: 0.02 },
      { key: 'hoverDrain', label: '[Shift] 升空每秒耗能',  min: 6,   max: 45,  step: 1 },
      { key: 'boostRegen', label: '落地每秒回能速率',       min: 12,  max: 65,  step: 1 },
    ],
  },
  {
    id: 'pose', label: '机体姿态', icon: '🤖',
    items: [
      { key: 'flightPitch',      label: '飞行滑行前倾角 (rad)',    min: 0.05, max: 0.65, step: 0.02 },
      { key: 'driftBank',        label: '横向漂移最大倾角 (rad)',  min: 0.10, max: 0.85, step: 0.02 },
      { key: 'staggerDrop',      label: '破防跪地下沉高度 (m)',    min: 0.10, max: 0.85, step: 0.02 },
      { key: 'staggerPitch',     label: '破防瘫痪躬身前倾 (rad)',  min: 0.05, max: 0.85, step: 0.02 },
      { key: 'staggerHeadPitch', label: '破防瘫痪垂头角度 (rad)',  min: 0.05, max: 0.90, step: 0.02 },
      { key: 'staggerKnee',      label: '破防跪地弯膝角度 (rad)',  min: 0.30, max: 1.55, step: 0.03 },
      { key: 'staggerArmDroop',  label: '破防武器臂垂落角 (rad)',  min: 0.05, max: 0.95, step: 0.02 },
    ],
  },
  {
    id: 'cameraHud', label: '镜头与准星', icon: '📷',
    items: [
      { key: 'camHeight',     label: '44° 主视角高度 (m)',       min: 18,   max: 64,   step: 0.5 },
      { key: 'camDist',       label: '44° 主视角后撤距离 (m)',    min: 20,   max: 60,   step: 0.5 },
      { key: 'camFov',        label: '主相机视场角 FOV (°)',      min: 28,   max: 60,   step: 1 },
      { key: 'bloomScale',    label: 'HDR 泛光强度 (越低越硬核)',  min: 0.02, max: 0.35, step: 0.01 },
      { key: 'reticleRadius', label: '锁定框外扩留白半径 (px)',   min: 18,   max: 52,   step: 1 },
      { key: 'hideHudOnExec', label: '处决演出自动清屏 (0关/1开)', min: 0,    max: 1,    step: 1 },
      { key: 'showDmgPopups', label: '显示伤害跳字 (0关/1开)',     min: 0,    max: 1,    step: 1 },
    ],
  },
  {
    id: 'enemies', label: 'Boss与反制', icon: '☠',
    items: [
      { key: 'bossHp',           label: 'Boss 最大血量 (N1)',     min: 1200, max: 8000, step: 100 },
      { key: 'bossShield',       label: 'Boss 最大护盾 (N1)',     min: 300,  max: 2500, step: 50 },
      { key: 'bossSpecCd',       label: 'Boss 大招冷却间隔 (s)',  min: 0.50, max: 5.0,  step: 0.05 },
      { key: 'antiStunlockHits', label: '防连砍霸体反击刀数',      min: 2,    max: 8,    step: 1 },
      { key: 'parryWindow',      label: '金光弹刀判定窗口 (s)',   min: 0.25, max: 0.95, step: 0.02 },
    ],
  },
];

export function loadTuning() {
  try {
    const raw = localStorage.getItem(TUNING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TUNING };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_TUNING, ...parsed };
  } catch {
    return { ...DEFAULT_TUNING };
  }
}

export function saveTuning(cfg) {
  const merged = { ...DEFAULT_TUNING, ...cfg };
  try {
    localStorage.setItem(TUNING_STORAGE_KEY, JSON.stringify(merged));
  } catch {}
  return merged;
}

export function resetTuning() {
  try { localStorage.removeItem(TUNING_STORAGE_KEY); } catch {}
  return { ...DEFAULT_TUNING };
}
