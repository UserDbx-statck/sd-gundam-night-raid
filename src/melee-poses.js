// SD GUNDAM NIGHT RAID — Xianxia / Wuxia "Sword-Immortal" 9-Move 3D Mecha Melee Choreography
// Moves:
//   combo_1       : ① 掠影突刺 (Shadow-Skim Piercing Thrust)
//   combo_2       : ② 逆撩破空 (Reverse Sky-Splitter Rising Slash)
//   combo_3       : ③ 御风十字双斩 (Wind-Step Aerial X-Cross Twin Slash)
//   combo_4       : ④ 腾云旋风斩 (Cloud-Tread 360° Hurricane Cleave)
//   combo_5       : ⑤ 天坠开山纵劈 (Heaven-Fall Overhead Mountain-Splitter Slam)
//   dash_flash    : 身法 · 一闪穿身突刺 (Flash-Step Phantom Piercer)
//   air_plunge    : 身法 · 凌空坠星下劈 (Falling-Star Aerial Dive Cleave)
//   iaido_charge  : 奥义蓄势 · 居合压腰收刀 (Iaijutsu Sheath Charge Loop)
//   iaido_release : 奥义爆发 · 居合拔刀斩 (Iaijutsu Blinding Draw-Cut + Zanshin Hold)
//   execution     : 破防处决 · 瞬闪三连十字斩 (Phantom Triple-Cross Execution)

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeInCubic = (t) => t * t * t;

export const MELEE_MOVE_META = {
  combo_1:       { label: '一式 · 掠影突刺', step: 0, dur: 0.30, cancelAt: 0.50 },
  combo_2:       { label: '二式 · 逆撩破空', step: 1, dur: 0.34, cancelAt: 0.52 },
  combo_3:       { label: '三式 · 御风十字斩', step: 2, dur: 0.42, cancelAt: 0.62 },
  combo_4:       { label: '四式 · 腾云旋风斩', step: 3, dur: 0.46, cancelAt: 0.64 },
  combo_5:       { label: '终式 · 天坠开山劈', step: 4, dur: 0.62, cancelAt: 0.72 },
  dash_flash:    { label: '身法 · 一闪穿身', step: 0, dur: 0.34, cancelAt: 0.56 },
  air_plunge:    { label: '身法 · 坠星下劈', step: 4, dur: 0.48, cancelAt: 0.68 },
  iaido_release: { label: '奥义 · 居合拔刀斩', step: 4, dur: 0.52, cancelAt: 0.65 },
  execution:     { label: '处决 · 瞬闪三连斩', step: 4, dur: 0.76, cancelAt: 0.88 },
};

export function evalIaidoChargePose(chargeProgress, timeSec = 0) {
  const p = clamp(chargeProgress, 0, 1);
  const s = easeOutCubic(Math.min(1, p * 2.2));
  // High-tension micro-tremor once blade is fully charged!
  const vibe = p >= 0.92 ? Math.sin(timeSec * 62) * 0.025 : 0;
  return {
    bodyPitch: lerp(0.04, 0.22, s),
    bodyBank: lerp(0, -0.14, s),
    yOff: lerp(0, -0.18, s),
    wingBoost: lerp(0.2, 0.95, p),
    jetOn: false,
    torsoYaw: lerp(0, -0.68, s) + vibe,
    armYaw: lerp(-0.14, 0.84, s),
    armPitch: lerp(-0.14, 0.14, s) + vibe,
    armRoll: lerp(0.06, -1.24, s),
    wristYaw: lerp(0, -0.48, s),
    wristPitch: lerp(0, 0.18, s),
    shPitch: lerp(-0.16, -0.24, s),
    shYaw: lerp(0, 0.44, s),
    shRoll: lerp(0, -0.18, s),
    legAngWpn: lerp(0, -0.44, s),
    legAngShd: lerp(0, -0.52, s),
    kneeAngWpn: lerp(0.10, 0.74, s),
    kneeAngShd: lerp(0.10, 0.78, s),
    legSplay: lerp(0.04, 0.22, s),
  };
}

export function getMeleeWeightClass(wpnId, family = '') {
  if (wpnId === 'winged_greatsword' || wpnId === 'crimson' || family === 'halberd') return 'heavy';
  return 'light';
}

export function evalMeleePose(moveId, rawU, weightClass = 'light') {
  const u0 = clamp(rawU, 0, 1);
  // Explosive Snap-Slash Time Warping:
  // - 'light' (Odachi / Beam Saber): razor-short anticipation -> 2-frame whip cut -> crisp Zanshin hold!
  // - 'heavy' (Winged Greatsword / Halberd): weighty pullback hold -> devastating cleave -> deep stance follow-through!
  let u = u0;
  if (moveId !== 'execution') {
    if (weightClass === 'heavy') {
      if (u0 < 0.30) u = (u0 / 0.30) * 0.22;
      else if (u0 < 0.54) u = 0.22 + ((u0 - 0.30) / 0.24) * 0.42;
      else u = 0.64 + ((u0 - 0.54) / 0.46) * 0.36;
    } else {
      if (u0 < 0.14) u = (u0 / 0.14) * 0.20;
      else if (u0 < 0.34) u = 0.20 + ((u0 - 0.14) / 0.20) * 0.46;
      else u = 0.66 + ((u0 - 0.34) / 0.66) * 0.34;
    }
  }
  const p = evalMeleePoseCore(moveId, u);
  if (!p) return p;
  if (weightClass === 'heavy') {
    // Exaggerated greatsword torque, wider sweeping arc & heavier planted stance!
    p.torsoYaw = (p.torsoYaw || 0) * 1.18;
    p.armPitch = (p.armPitch || 0) * 1.15;
    p.armYaw = (p.armYaw || 0) * 1.14;
    p.bodyPitch = (p.bodyPitch || 0) * 1.12;
    p.yOff = (p.yOff || 0) - 0.05;
    p.kneeAngWpn = (p.kneeAngWpn || 0.3) + 0.09;
    p.kneeAngShd = (p.kneeAngShd || 0.3) + 0.09;
    p.legSplay = (p.legSplay || 0.12) + 0.05;
  } else {
    // Razor-sharp saber/odachi wrist flick, forward dash lean & flared wings!
    p.wristYaw = (p.wristYaw || 0) * 1.24;
    p.wristPitch = (p.wristPitch || 0) * 1.18;
    p.bodyPitch = (p.bodyPitch || 0) + 0.05;
    p.wingBoost = (p.wingBoost || 0) + 0.18;
  }
  return p;
}

function evalMeleePoseCore(moveId, rawU) {
  const u = clamp(rawU, 0, 1);

  // ── ① 掠影突刺 (Shadow-Skim Piercing Thrust) ──────────────────────────────
  if (moveId === 'combo_1' || moveId === 0) {
    if (u < 0.22) {
      const w = easeOutQuad(u / 0.22);
      return {
        bodyPitch: lerp(0, 0.16, w),
        bodyBank: lerp(0, -0.16, w),
        yOff: lerp(0, -0.10, w),
        wingBoost: lerp(0, 0.55, w),
        jetOn: w > 0.4,
        torsoYaw: lerp(0, -0.64, w),
        armYaw: lerp(-0.14, -0.34, w),
        armPitch: lerp(-0.14, 0.12, w),
        armRoll: lerp(0.06, -0.10, w),
        wristYaw: lerp(0, 0.10, w),
        wristPitch: lerp(0, 0.08, w),
        shPitch: lerp(-0.16, -0.48, w),
        shYaw: lerp(0, -0.52, w),
        shRoll: lerp(0, 0.18, w),
        legAngWpn: lerp(0, 0.34, w),
        legAngShd: lerp(0, -0.38, w),
        kneeAngWpn: lerp(0.10, 0.48, w),
        kneeAngShd: lerp(0.10, 0.46, w),
        legSplay: lerp(0, 0.10, w),
      };
    }
    if (u < 0.54) {
      const s = easeOutCubic((u - 0.22) / 0.32);
      return {
        bodyPitch: lerp(0.16, 0.44, s),
        bodyBank: lerp(-0.16, 0.12, s),
        yOff: lerp(-0.10, -0.06, s),
        wingBoost: lerp(0.55, 0.92, s),
        jetOn: s < 0.72,
        torsoYaw: lerp(-0.64, 0.30, s),
        // Arm & blade rocket dead-straight forward like a piercing lance!
        armYaw: lerp(-0.34, 0.12, s),
        armPitch: lerp(0.12, -0.36, s),
        armRoll: lerp(-0.10, 0.0, s),
        wristYaw: lerp(0.10, -0.06, s),
        wristPitch: lerp(0.08, -0.08, s),
        shPitch: lerp(-0.48, 0.48, s),
        shYaw: lerp(-0.52, 0.46, s),
        shRoll: lerp(0.18, -0.22, s),
        legAngWpn: lerp(0.34, 0.68, s),
        legAngShd: lerp(-0.38, -0.72, s),
        kneeAngWpn: lerp(0.48, 0.28, s),
        kneeAngShd: lerp(0.46, 0.64, s),
        legSplay: lerp(0.10, 0.18, s),
      };
    }
    const h = smooth((u - 0.54) / 0.46);
    return {
      bodyPitch: lerp(0.44, 0.26, h),
      bodyBank: lerp(0.12, 0.18, h),
      yOff: lerp(-0.06, -0.04, h),
      wingBoost: lerp(0.92, 0.42, h),
      jetOn: false,
      torsoYaw: lerp(0.30, 0.52, h),
      armYaw: lerp(0.12, 0.36, h),
      armPitch: lerp(-0.36, -0.10, h),
      armRoll: lerp(0.0, -0.45, h),
      wristYaw: lerp(-0.06, 0.18, h),
      wristPitch: lerp(-0.08, 0.12, h),
      shPitch: lerp(0.48, 0.36, h),
      shYaw: lerp(0.46, 0.32, h),
      shRoll: -0.16,
      legAngWpn: lerp(0.68, 0.42, h),
      legAngShd: lerp(-0.72, -0.52, h),
      kneeAngWpn: lerp(0.28, 0.34, h),
      kneeAngShd: lerp(0.64, 0.46, h),
      legSplay: 0.16,
    };
  }

  // ── ② 逆撩破空 (Reverse Sky-Splitter Rising Slash) ────────────────────────
  if (moveId === 'combo_2' || moveId === 1) {
    if (u < 0.18) {
      const w = easeOutQuad(u / 0.18);
      return {
        bodyPitch: lerp(0.26, 0.34, w),
        bodyBank: lerp(0.18, 0.26, w),
        yOff: lerp(-0.04, -0.12, w),
        wingBoost: lerp(0.42, 0.62, w),
        jetOn: false,
        torsoYaw: lerp(0.52, 0.98, w),
        armYaw: lerp(0.36, 0.72, w),
        armPitch: lerp(-0.10, 0.24, w),
        armRoll: lerp(-0.45, -0.84, w),
        wristYaw: lerp(0.18, 0.38, w),
        wristPitch: lerp(0.12, 0.28, w),
        shPitch: lerp(0.36, 0.46, w),
        shYaw: lerp(0.32, 0.42, w),
        shRoll: -0.16,
        legAngWpn: lerp(0.42, -0.58, w),
        legAngShd: lerp(-0.52, 0.54, w),
        kneeAngWpn: 0.52,
        kneeAngShd: 0.42,
        legSplay: 0.18,
      };
    }
    if (u < 0.56) {
      const t = (u - 0.18) / 0.38;
      const s = easeOutCubic(t);
      return {
        bodyPitch: lerp(0.34, -0.22, s),
        bodyBank: lerp(0.26, -0.28, s),
        yOff: -0.12 * (1 - s) + Math.sin(t * Math.PI) * 0.38,
        wingBoost: lerp(0.62, 1.18, s),
        jetOn: t < 0.68,
        torsoYaw: lerp(0.98, -0.88, s),
        armYaw: lerp(0.72, -0.86, s),
        armPitch: lerp(0.24, -1.24, s),
        armRoll: lerp(-0.84, -0.92, s),
        wristYaw: lerp(0.38, -0.44, s),
        wristPitch: lerp(0.28, -0.26, s),
        shPitch: lerp(0.46, -0.58, s),
        shYaw: lerp(0.42, -0.52, s),
        shRoll: lerp(-0.16, 0.26, s),
        legAngWpn: lerp(-0.58, 0.54, s),
        legAngShd: lerp(0.54, -0.64, s),
        kneeAngWpn: lerp(0.52, 0.46, s),
        kneeAngShd: lerp(0.42, 0.56, s),
        legSplay: 0.16,
      };
    }
    const h = smooth((u - 0.56) / 0.44);
    return {
      bodyPitch: lerp(-0.22, -0.10, h),
      bodyBank: lerp(-0.28, -0.20, h),
      yOff: lerp(0.08, 0.04, h),
      wingBoost: lerp(1.18, 0.72, h),
      jetOn: false,
      torsoYaw: lerp(-0.88, -0.82, h),
      armYaw: lerp(-0.86, -0.80, h),
      armPitch: lerp(-1.24, -1.04, h),
      armRoll: -0.90,
      wristYaw: -0.40,
      wristPitch: -0.20,
      shPitch: lerp(-0.58, -0.46, h),
      shYaw: lerp(-0.52, -0.42, h),
      shRoll: 0.22,
      legAngWpn: lerp(0.54, 0.46, h),
      legAngShd: lerp(-0.64, -0.52, h),
      kneeAngWpn: 0.42,
      kneeAngShd: 0.48,
      legSplay: 0.15,
    };
  }

  // ── ③ 御风十字双斩 (Wind-Step Aerial X-Cross Twin Slash) ──────────────────
  if (moveId === 'combo_3') {
    const hop = Math.sin(clamp(u / 0.88, 0, 1) * Math.PI) * 0.54;
    if (u < 0.42) {
      // Cut A: High-Right -> Low-Left explosive downward diagonal slash!
      const s = easeOutCubic(u / 0.42);
      return {
        bodyPitch: lerp(-0.14, 0.30, s),
        bodyBank: lerp(-0.22, 0.26, s),
        yOff: hop,
        wingBoost: lerp(0.75, 1.15, s),
        jetOn: s < 0.65,
        torsoYaw: lerp(-0.86, 0.90, s),
        armYaw: lerp(-0.82, 0.68, s),
        armPitch: lerp(-1.08, 0.14, s),
        armRoll: lerp(-0.88, -0.78, s),
        wristYaw: lerp(-0.36, 0.42, s),
        wristPitch: lerp(-0.18, 0.26, s),
        shPitch: lerp(-0.48, 0.42, s),
        shYaw: lerp(-0.42, 0.40, s),
        shRoll: lerp(0.22, -0.18, s),
        legAngWpn: lerp(0.46, 0.52, s),
        legAngShd: lerp(-0.52, 0.24, s),
        kneeAngWpn: 0.64,
        kneeAngShd: 0.52,
        legSplay: 0.18,
      };
    }
    if (u < 0.80) {
      // Cut B: Mid-air instant reversal High-Left -> Low-Right forming crisp 'X' cross!
      const s = easeOutCubic((u - 0.42) / 0.38);
      return {
        bodyPitch: lerp(0.10, 0.28, s),
        bodyBank: lerp(0.26, -0.28, s),
        yOff: hop,
        wingBoost: 1.25,
        jetOn: s < 0.65,
        torsoYaw: lerp(0.90, -0.92, s),
        armYaw: lerp(0.72, -0.84, s),
        armPitch: lerp(-0.86, 0.18, s),
        armRoll: lerp(0.74, 0.82, s),
        wristYaw: lerp(0.38, -0.44, s),
        wristPitch: lerp(-0.16, 0.24, s),
        shPitch: lerp(0.42, -0.44, s),
        shYaw: lerp(0.40, -0.42, s),
        shRoll: lerp(-0.18, 0.22, s),
        legAngWpn: lerp(0.52, 0.26, s),
        legAngShd: lerp(0.24, 0.56, s),
        kneeAngWpn: 0.56,
        kneeAngShd: 0.66,
        legSplay: 0.20,
      };
    }
    const h = smooth((u - 0.80) / 0.20);
    return {
      bodyPitch: lerp(0.28, 0.18, h),
      bodyBank: lerp(-0.28, -0.14, h),
      yOff: lerp(0.14, -0.06, h),
      wingBoost: lerp(1.25, 0.72, h),
      jetOn: false,
      torsoYaw: lerp(-0.92, -0.68, h),
      armYaw: lerp(-0.84, -0.78, h),
      armPitch: lerp(0.18, -0.06, h),
      armRoll: lerp(0.82, -0.96, h),
      wristYaw: -0.38,
      wristPitch: 0.16,
      shPitch: -0.34,
      shYaw: -0.38,
      shRoll: 0.18,
      legAngWpn: lerp(0.26, -0.38, h),
      legAngShd: lerp(0.56, 0.42, h),
      kneeAngWpn: 0.52,
      kneeAngShd: 0.48,
      legSplay: 0.20,
    };
  }

  // ── ④ 腾云 360° 旋风斩 (Cloud-Tread 360° Hurricane Cleave) ────────────────
  if (moveId === 'combo_4' || moveId === 2) {
    if (u < 0.18) {
      const w = easeOutQuad(u / 0.18);
      return {
        bodyPitch: lerp(0.16, 0.32, w),
        bodyBank: lerp(-0.14, -0.18, w),
        yOff: lerp(-0.04, -0.14, w),
        wingBoost: lerp(0.72, 1.38, w),
        jetOn: w > 0.3,
        torsoYaw: lerp(-0.68, -0.60, w),
        armYaw: lerp(-0.78, -0.94, w),
        armPitch: lerp(-0.06, -0.12, w),
        armRoll: lerp(-0.96, -1.36, w),
        wristYaw: -0.52,
        wristPitch: 0.16,
        shPitch: -0.52,
        shYaw: -0.66,
        shRoll: 0.24,
        legAngWpn: -0.40,
        legAngShd: 0.42,
        kneeAngWpn: 0.56,
        kneeAngShd: 0.50,
        legSplay: 0.20,
      };
    }
    if (u < 0.72) {
      const t = (u - 0.18) / 0.54;
      const s = 1 - Math.pow(1 - t, 2.2);
      const hop = Math.sin(t * Math.PI) * 0.68;
      return {
        bodyPitch: 0.28,
        bodyBank: -0.28 * Math.sin(t * Math.PI),
        yOff: -0.14 * (1 - Math.min(1, t * 4)) + hop,
        wingBoost: 1.42,
        jetOn: true,
        torsoYaw: -0.60 + s * (Math.PI * 2 + 1.12),
        armYaw: lerp(-0.94, -0.72, Math.min(1, t * 3)),
        armPitch: -0.08,
        armRoll: -1.42,
        wristYaw: -0.62,
        wristPitch: 0.16,
        shPitch: 0.36,
        shYaw: 0.48,
        shRoll: -0.18,
        legAngWpn: 0.66,
        legAngShd: 0.42,
        kneeAngWpn: 0.72,
        kneeAngShd: 0.56,
        legSplay: 0.18,
      };
    }
    const h = smooth((u - 0.72) / 0.28);
    return {
      bodyPitch: lerp(0.28, 0.14, h),
      bodyBank: lerp(0, 0.10, h),
      yOff: lerp(0.06, -0.08, h),
      wingBoost: lerp(1.42, 0.75, h),
      jetOn: false,
      torsoYaw: lerp(0.52, 0.18, h),
      armYaw: lerp(-0.72, 0.24, h),
      armPitch: lerp(-0.08, -0.34, h),
      armRoll: lerp(-1.42, -0.42, h),
      wristYaw: lerp(-0.62, 0.12, h),
      wristPitch: 0.10,
      shPitch: lerp(0.36, -0.22, h),
      shYaw: lerp(0.48, -0.12, h),
      shRoll: -0.10,
      legAngWpn: lerp(0.66, -0.48, h),
      legAngShd: lerp(0.42, 0.48, h),
      kneeAngWpn: 0.58,
      kneeAngShd: 0.54,
      legSplay: 0.22,
    };
  }

  // ── ⑤ 天坠开山纵劈 (Heaven-Fall Overhead Mountain-Splitter Slam) ──────────
  if (moveId === 'combo_5') {
    if (u < 0.34) {
      // Rocket high into the air, both hands raised straight overhead for giant vertical helm-breaker!
      const t = u / 0.34;
      const s = easeOutCubic(t);
      return {
        bodyPitch: lerp(0.14, -0.34, s),
        bodyBank: 0,
        yOff: lerp(0, 1.62, s),
        wingBoost: lerp(0.75, 1.60, s),
        jetOn: t < 0.85,
        torsoYaw: lerp(0.18, -0.14, s),
        armYaw: lerp(0.24, 0.22, s),
        armPitch: lerp(-0.34, -2.08, s),
        armRoll: lerp(-0.42, 0.0, s),
        wristYaw: lerp(0.12, -0.06, s),
        wristPitch: lerp(0.10, -0.48, s),
        // Left shield arm pulls high inward for dramatic two-handed great-sword overhead silhouette!
        shPitch: lerp(-0.22, -1.52, s),
        shYaw: lerp(-0.12, -0.56, s),
        shRoll: lerp(-0.10, 0.36, s),
        legAngWpn: lerp(-0.48, 0.62, s),
        legAngShd: lerp(0.48, 0.38, s),
        kneeAngWpn: lerp(0.58, 0.82, s),
        kneeAngShd: lerp(0.54, 0.68, s),
        legSplay: lerp(0.22, 0.14, s),
      };
    }
    if (u < 0.56) {
      // Meteoric vertical slam straight down into the desert!
      const t = (u - 0.34) / 0.22;
      const s = easeInCubic(t);
      return {
        bodyPitch: lerp(-0.34, 0.46, s),
        bodyBank: 0,
        yOff: lerp(1.62, -0.22, s),
        wingBoost: 1.55,
        jetOn: true,
        torsoYaw: lerp(-0.14, 0.16, s),
        armYaw: lerp(0.22, 0.14, s),
        armPitch: lerp(-2.08, 0.34, s),
        armRoll: 0.0,
        wristYaw: -0.04,
        wristPitch: lerp(-0.48, 0.36, s),
        shPitch: lerp(-1.52, 0.42, s),
        shYaw: lerp(-0.56, 0.44, s),
        shRoll: lerp(0.36, -0.18, s),
        legAngWpn: lerp(0.62, -0.66, s),
        legAngShd: lerp(0.38, 0.56, s),
        kneeAngWpn: lerp(0.82, 0.78, s),
        kneeAngShd: lerp(0.68, 0.66, s),
        legSplay: lerp(0.14, 0.28, s),
      };
    }
    if (u < 0.82) {
      // Heavy wide-stance earthquake hold!
      const h = smooth((u - 0.56) / 0.26);
      return {
        bodyPitch: lerp(0.46, 0.36, h),
        bodyBank: 0,
        yOff: lerp(-0.22, -0.14, h),
        wingBoost: lerp(1.55, 0.72, h),
        jetOn: false,
        torsoYaw: 0.16,
        armYaw: 0.14,
        armPitch: lerp(0.34, 0.26, h),
        armRoll: 0.0,
        wristYaw: -0.04,
        wristPitch: lerp(0.36, 0.28, h),
        shPitch: 0.42,
        shYaw: 0.44,
        shRoll: -0.18,
        legAngWpn: -0.66,
        legAngShd: 0.56,
        kneeAngWpn: lerp(0.78, 0.64, h),
        kneeAngShd: lerp(0.66, 0.54, h),
        legSplay: 0.28,
      };
    }
    const r = smooth((u - 0.82) / 0.18);
    return {
      bodyPitch: lerp(0.36, 0, r),
      bodyBank: 0,
      yOff: lerp(-0.14, 0, r),
      wingBoost: lerp(0.72, 0, r),
      jetOn: false,
      torsoYaw: lerp(0.16, 0, r),
      armYaw: lerp(0.14, -0.14, r),
      armPitch: lerp(0.26, -0.14, r),
      armRoll: lerp(0.0, 0.06, r),
      wristYaw: lerp(-0.04, 0, r),
      wristPitch: lerp(0.28, 0, r),
      shPitch: lerp(0.42, -0.16, r),
      shYaw: lerp(0.44, 0, r),
      shRoll: lerp(-0.18, 0, r),
      legAngWpn: lerp(-0.66, 0, r),
      legAngShd: lerp(0.56, 0, r),
      kneeAngWpn: lerp(0.64, 0.10, r),
      kneeAngShd: lerp(0.54, 0.10, r),
      legSplay: lerp(0.28, 0, r),
    };
  }

  // ── 身法 · 一闪穿身突刺 (Flash-Step Phantom Piercer) ──────────────────────
  if (moveId === 'dash_flash') {
    if (u < 0.62) {
      // Supersonic horizontal aero-dart piercing right through the enemy!
      const s = easeOutCubic(Math.min(1, u / 0.24));
      return {
        bodyPitch: lerp(0.28, 0.60, s),
        bodyBank: lerp(0, -0.18, s),
        yOff: lerp(0, -0.06, s),
        wingBoost: 1.55,
        jetOn: true,
        torsoYaw: lerp(-0.32, 0.26, s),
        armYaw: lerp(-0.18, 0.08, s),
        armPitch: lerp(-0.18, -0.44, s),
        armRoll: 0.0,
        wristYaw: -0.05,
        wristPitch: -0.12,
        shPitch: 0.56,
        shYaw: 0.58,
        shRoll: -0.24,
        legAngWpn: 0.78,
        legAngShd: 0.62,
        kneeAngWpn: 0.42,
        kneeAngShd: 0.36,
        legSplay: 0.14,
      };
    }
    // Crisp post-pierce back-flick Zanshin brake!
    const f = easeOutCubic((u - 0.62) / 0.38);
    return {
      bodyPitch: lerp(0.60, -0.06, f),
      bodyBank: lerp(-0.18, 0.14, f),
      yOff: lerp(-0.06, 0, f),
      wingBoost: lerp(1.55, 0.48, f),
      jetOn: false,
      torsoYaw: lerp(0.26, -0.66, f),
      armYaw: lerp(0.08, -0.78, f),
      armPitch: lerp(-0.44, -0.18, f),
      armRoll: lerp(0.0, -0.82, f),
      wristYaw: lerp(-0.05, -0.32, f),
      wristPitch: lerp(-0.12, 0.14, f),
      shPitch: lerp(0.56, -0.30, f),
      shYaw: lerp(0.58, -0.34, f),
      shRoll: lerp(-0.24, 0.18, f),
      legAngWpn: lerp(0.78, -0.52, f),
      legAngShd: lerp(0.62, 0.44, f),
      kneeAngWpn: lerp(0.42, 0.58, f),
      kneeAngShd: lerp(0.36, 0.48, f),
      legSplay: 0.24,
    };
  }

  // ── 身法 · 凌空坠星下劈 (Falling-Star Aerial Dive Cleave) ─────────────────
  if (moveId === 'air_plunge') {
    if (u < 0.24) {
      const w = easeOutQuad(u / 0.24);
      return {
        bodyPitch: lerp(0.08, -0.24, w),
        bodyBank: 0,
        yOff: lerp(0, 0.45, w),
        wingBoost: 1.45,
        jetOn: true,
        torsoYaw: lerp(0, -0.18, w),
        armYaw: 0.18,
        armPitch: lerp(-0.34, -2.02, w),
        armRoll: 0.0,
        wristYaw: -0.05,
        wristPitch: -0.44,
        shPitch: -1.35,
        shYaw: -0.48,
        shRoll: 0.28,
        legAngWpn: 0.58,
        legAngShd: 0.34,
        kneeAngWpn: 0.84,
        kneeAngShd: 0.72,
        legSplay: 0.16,
      };
    }
    if (u < 0.56) {
      const s = easeInCubic((u - 0.24) / 0.32);
      return {
        bodyPitch: lerp(-0.24, 0.52, s),
        bodyBank: 0,
        yOff: lerp(0.45, -0.22, s),
        wingBoost: 1.60,
        jetOn: true,
        torsoYaw: lerp(-0.18, 0.12, s),
        armYaw: 0.14,
        armPitch: lerp(-2.02, 0.38, s),
        armRoll: 0.0,
        wristYaw: -0.04,
        wristPitch: lerp(-0.44, 0.34, s),
        shPitch: lerp(-1.35, 0.46, s),
        shYaw: lerp(-0.48, 0.48, s),
        shRoll: -0.20,
        legAngWpn: lerp(0.58, -0.68, s),
        legAngShd: lerp(0.34, 0.58, s),
        kneeAngWpn: 0.80,
        kneeAngShd: 0.68,
        legSplay: lerp(0.16, 0.28, s),
      };
    }
    const r = smooth((u - 0.56) / 0.44);
    return {
      bodyPitch: lerp(0.52, 0.06, r),
      bodyBank: 0,
      yOff: lerp(-0.22, 0, r),
      wingBoost: lerp(1.60, 0.2, r),
      jetOn: false,
      torsoYaw: lerp(0.12, 0, r),
      armYaw: lerp(0.14, -0.14, r),
      armPitch: lerp(0.38, -0.14, r),
      armRoll: lerp(0.0, 0.06, r),
      wristYaw: 0,
      wristPitch: lerp(0.34, 0, r),
      shPitch: lerp(0.46, -0.16, r),
      shYaw: lerp(0.48, 0, r),
      shRoll: lerp(-0.20, 0, r),
      legAngWpn: lerp(-0.68, 0, r),
      legAngShd: lerp(0.58, 0, r),
      kneeAngWpn: lerp(0.80, 0.12, r),
      kneeAngShd: lerp(0.68, 0.12, r),
      legSplay: lerp(0.28, 0, r),
    };
  }

  // ── 奥义 · 居合拔刀斩 (Iaijutsu Blinding Draw-Cut + Zanshin Hold) ─────────
  if (moveId === 'iaido_release') {
    if (u < 0.26) {
      // Blinding 180° horizontal unsheathe whip!
      const s = easeOutCubic(u / 0.26);
      return {
        bodyPitch: lerp(0.22, 0.34, s),
        bodyBank: lerp(-0.14, 0.24, s),
        yOff: lerp(-0.18, -0.06, s),
        wingBoost: lerp(0.95, 1.65, s),
        jetOn: true,
        torsoYaw: lerp(-0.68, 1.18, s),
        armYaw: lerp(0.84, -1.06, s),
        armPitch: lerp(0.14, -0.16, s),
        armRoll: lerp(-1.24, -1.48, s),
        wristYaw: lerp(-0.48, -0.62, s),
        wristPitch: lerp(0.18, 0.08, s),
        shPitch: lerp(-0.24, 0.52, s),
        shYaw: lerp(0.44, 0.54, s),
        shRoll: lerp(-0.18, -0.24, s),
        legAngWpn: lerp(-0.44, -0.68, s),
        legAngShd: lerp(-0.52, 0.62, s),
        kneeAngWpn: lerp(0.74, 0.56, s),
        kneeAngShd: lerp(0.78, 0.44, s),
        legSplay: 0.26,
      };
    }
    if (u < 0.78) {
      // Composed Sword-Immortal Zanshin hold (blade extended wide right as crescent wave flies out!)
      const h = smooth((u - 0.26) / 0.52);
      return {
        bodyPitch: lerp(0.34, 0.18, h),
        bodyBank: lerp(0.24, 0.16, h),
        yOff: lerp(-0.06, -0.04, h),
        wingBoost: lerp(1.65, 0.78, h),
        jetOn: false,
        torsoYaw: lerp(1.18, 0.96, h),
        armYaw: lerp(-1.06, -0.96, h),
        armPitch: lerp(-0.16, -0.10, h),
        armRoll: -1.44,
        wristYaw: -0.58,
        wristPitch: 0.08,
        shPitch: 0.44,
        shYaw: 0.46,
        shRoll: -0.20,
        legAngWpn: -0.64,
        legAngShd: 0.58,
        kneeAngWpn: 0.52,
        kneeAngShd: 0.44,
        legSplay: 0.26,
      };
    }
    const r = smooth((u - 0.78) / 0.22);
    return {
      bodyPitch: lerp(0.18, 0, r),
      bodyBank: lerp(0.16, 0, r),
      yOff: lerp(-0.04, 0, r),
      wingBoost: lerp(0.78, 0, r),
      jetOn: false,
      torsoYaw: lerp(0.96, 0, r),
      armYaw: lerp(-0.96, -0.14, r),
      armPitch: lerp(-0.10, -0.14, r),
      armRoll: lerp(-1.44, 0.06, r),
      wristYaw: lerp(-0.58, 0, r),
      wristPitch: lerp(0.08, 0, r),
      shPitch: lerp(0.44, -0.16, r),
      shYaw: lerp(0.46, 0, r),
      shRoll: lerp(-0.20, 0, r),
      legAngWpn: lerp(-0.64, 0, r),
      legAngShd: lerp(0.58, 0, r),
      kneeAngWpn: lerp(0.52, 0.10, r),
      kneeAngShd: lerp(0.44, 0.10, r),
      legSplay: lerp(0.26, 0, r),
    };
  }

  // ── 破防处决 · 瞬闪三连十字斩 (Phantom Triple-Cross Execution) ────────────
  if (moveId === 'execution') {
    if (u < 0.28) {
      // Strike 1: Lightning high-right -> low-left diagonal cleave
      const s = easeOutCubic(u / 0.28);
      return {
        bodyPitch: lerp(-0.12, 0.34, s),
        bodyBank: lerp(-0.24, 0.28, s),
        yOff: Math.sin(s * Math.PI) * 0.35,
        wingBoost: 1.55,
        jetOn: true,
        torsoYaw: lerp(-0.92, 0.96, s),
        armYaw: lerp(-0.88, 0.74, s),
        armPitch: lerp(-1.12, 0.16, s),
        armRoll: -0.84,
        wristYaw: lerp(-0.42, 0.44, s),
        wristPitch: 0.20,
        shPitch: lerp(-0.52, 0.44, s),
        shYaw: lerp(-0.46, 0.42, s),
        shRoll: -0.18,
        legAngWpn: 0.56,
        legAngShd: -0.58,
        kneeAngWpn: 0.64,
        kneeAngShd: 0.56,
        legSplay: 0.22,
      };
    }
    if (u < 0.54) {
      // Strike 2: Blink aerial counter-cross rising cut!
      const s = easeOutCubic((u - 0.28) / 0.26);
      return {
        bodyPitch: lerp(0.30, -0.26, s),
        bodyBank: lerp(0.28, -0.32, s),
        yOff: 0.30 + Math.sin(s * Math.PI) * 0.85,
        wingBoost: 1.70,
        jetOn: true,
        torsoYaw: lerp(0.96, -0.96, s),
        armYaw: lerp(0.74, -0.90, s),
        armPitch: lerp(0.16, -1.68, s),
        armRoll: lerp(0.76, 0.0, s),
        wristYaw: lerp(0.42, -0.32, s),
        wristPitch: lerp(0.20, -0.38, s),
        shPitch: lerp(0.44, -1.35, s),
        shYaw: lerp(0.42, -0.52, s),
        shRoll: 0.26,
        legAngWpn: 0.64,
        legAngShd: 0.38,
        kneeAngWpn: 0.76,
        kneeAngShd: 0.66,
        legSplay: 0.18,
      };
    }
    if (u < 0.82) {
      // Strike 3: Final Guillotine Overhead Cleave + Zanshin Sheath Flourish!
      const s = easeOutCubic((u - 0.54) / 0.28);
      return {
        bodyPitch: lerp(-0.26, 0.36, s),
        bodyBank: lerp(-0.32, 0.16, s),
        yOff: lerp(0.85, -0.14, s),
        wingBoost: lerp(1.70, 0.85, s),
        jetOn: s < 0.55,
        torsoYaw: lerp(-0.96, 0.82, s),
        armYaw: lerp(-0.90, -0.84, s),
        armPitch: lerp(-1.68, 0.22, s),
        armRoll: lerp(0.0, -1.32, s),
        wristYaw: lerp(-0.32, -0.52, s),
        wristPitch: lerp(-0.38, 0.18, s),
        shPitch: lerp(-1.35, 0.44, s),
        shYaw: lerp(-0.52, 0.46, s),
        shRoll: -0.20,
        legAngWpn: lerp(0.64, -0.64, s),
        legAngShd: lerp(0.38, 0.56, s),
        kneeAngWpn: 0.64,
        kneeAngShd: 0.52,
        legSplay: 0.28,
      };
    }
    const r = smooth((u - 0.82) / 0.18);
    return {
      bodyPitch: lerp(0.36, 0, r),
      bodyBank: lerp(0.16, 0, r),
      yOff: lerp(-0.14, 0, r),
      wingBoost: lerp(0.85, 0, r),
      jetOn: false,
      torsoYaw: lerp(0.82, 0, r),
      armYaw: lerp(-0.84, -0.14, r),
      armPitch: lerp(0.22, -0.14, r),
      armRoll: lerp(-1.32, 0.06, r),
      wristYaw: lerp(-0.52, 0, r),
      wristPitch: lerp(0.18, 0, r),
      shPitch: lerp(0.44, -0.16, r),
      shYaw: lerp(0.46, 0, r),
      shRoll: lerp(-0.20, 0, r),
      legAngWpn: lerp(-0.64, 0, r),
      legAngShd: lerp(0.56, 0, r),
      kneeAngWpn: lerp(0.64, 0.10, r),
      kneeAngShd: lerp(0.52, 0.10, r),
      legSplay: lerp(0.28, 0, r),
    };
  }

  return evalMeleePose('combo_1', u);
}

// Backwards-compatible wrapper for legacy callers (`openworld.html` / `game3d.js`)
export function evalMeleeComboPose(step, rawU) {
  const map = ['combo_1', 'combo_2', 'combo_4'];
  return evalMeleePose(typeof step === 'string' ? step : (map[step] || 'combo_1'), rawU);
}

// ─── 2-PHASE MECHANICAL QUICK-DRAW WEAPON SWAP POSE (0.24s ~ 0.30s) ──────────
export function evalWeaponSwapPose(toKind, rawU) {
  const u = clamp(rawU, 0, 1);
  const isSaber = toKind === 'saber' || toKind === 'halberd';
  const isCannon = toKind === 'cannon';

  const grab = isSaber
    ? { torsoYaw: -0.34, armYaw: 0.68, armPitch: -0.22, armRoll: -0.22, wristYaw: -0.28, wristPitch: 0.15, shPitch: -0.10, shYaw: 0.38, shRoll: -0.10 }
    : isCannon
      ? { torsoYaw: -0.42, armYaw: -0.38, armPitch: -1.62, armRoll: -0.38, wristYaw: 0.10, wristPitch: 0.25, shPitch: -0.35, shYaw: -0.38, shRoll: 0.15 }
      : { torsoYaw: 0.32, armYaw: 0.28, armPitch: -1.48, armRoll: -0.28, wristYaw: -0.15, wristPitch: 0.22, shPitch: -0.32, shYaw: 0.22, shRoll: -0.08 };

  if (u < 0.44) {
    const t = easeOutQuad(u / 0.44);
    return {
      torsoYaw: lerp(0, grab.torsoYaw, t),
      armYaw: lerp(-0.08, grab.armYaw, t),
      armPitch: lerp(-0.14, grab.armPitch, t),
      armRoll: lerp(0.02, grab.armRoll, t),
      wristYaw: lerp(0.08, grab.wristYaw, t),
      wristPitch: lerp(0.08, grab.wristPitch, t),
      shPitch: lerp(-0.14, grab.shPitch, t),
      shYaw: lerp(0, grab.shYaw, t),
      shRoll: lerp(0, grab.shRoll, t),
      swapDone: false,
    };
  }

  const t = (u - 0.44) / 0.56;
  const s = easeOutCubic(t);
  const flourish = isSaber ? Math.sin(t * Math.PI) * -0.42 : Math.sin(t * Math.PI) * -0.14;
  return {
    torsoYaw: lerp(grab.torsoYaw, 0, s) + (isSaber ? Math.sin(t * Math.PI) * 0.22 : 0),
    armYaw: lerp(grab.armYaw, -0.08, s) + flourish,
    armPitch: lerp(grab.armPitch, isSaber ? -0.28 : -0.18, s),
    armRoll: lerp(grab.armRoll, isSaber ? -0.14 : 0.02, s),
    wristYaw: lerp(grab.wristYaw, isSaber ? 0.18 : 0.08, s),
    wristPitch: lerp(grab.wristPitch, isSaber ? -0.16 : 0.08, s),
    shPitch: lerp(grab.shPitch, -0.14, s),
    shYaw: lerp(grab.shYaw, 0, s),
    shRoll: lerp(grab.shRoll, 0, s),
    swapDone: true,
  };
}
