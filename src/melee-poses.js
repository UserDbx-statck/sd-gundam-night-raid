// Shared AAA 3-Hit Mecha Melee Choreography (Inspired by SD Gundam Battle Alliance / EXVS / Armored Core)
// Full-body athletic animation: anticipation coil -> explosive snap cleave -> follow-through hold -> smooth settle.
// Hit 1: High-Right -> Low-Left Diagonal Downward Cleave ("大袈裟斜斩") with forward right-leg lunge
// Hit 2: Low-Left -> High-Right Reverse Rising Uppercut ("反手疾风挑斩") with explosive stance switch & wing flare
// Hit 3: Boost-Hop 360° Airborne Corkscrew Cleave ("喷射腾空回旋重斩") + heavy wide-stance superhero landing

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);

export function evalMeleeComboPose(step, rawU) {
  const u = clamp(rawU, 0, 1);

  if (step === 0) {
    // ── HIT 1: High-Right -> Low-Left Diagonal Overhead Cleave ──
    if (u < 0.22) {
      // Anticipation: coil back, raise saber HIGH over right shoulder, brace left shield arm forward
      const w = easeOutQuad(u / 0.22);
      return {
        bodyPitch: lerp(0, -0.10, w),
        bodyBank: lerp(0, -0.14, w),
        yOff: lerp(0, 0.06, w),
        wingBoost: lerp(0, 0.40, w),
        jetOn: false,
        torsoYaw: lerp(0, -0.78, w),
        armYaw: lerp(-0.14, -0.75, w),
        armPitch: lerp(-0.14, -0.95, w),
        armRoll: lerp(0.06, -0.75, w),
        wristYaw: lerp(0, -0.25, w),
        wristPitch: lerp(0, -0.15, w),
        shPitch: lerp(-0.16, -0.58, w),
        shYaw: lerp(0, -0.65, w),
        shRoll: lerp(0, 0.22, w),
        legAngWpn: lerp(0, 0.28, w),
        legAngShd: lerp(0, -0.22, w),
        legSplay: lerp(0, 0.08, w),
      };
    }
    if (u < 0.56) {
      // Explosive Snap Cleave: lunge forward, torso whips right->left, blade slashes high-right -> low-left
      const s = easeOutCubic((u - 0.22) / 0.34);
      return {
        bodyPitch: lerp(-0.10, 0.26, s),
        bodyBank: lerp(-0.14, 0.20, s),
        yOff: lerp(0.06, -0.05, s),
        wingBoost: lerp(0.40, 0.65, s),
        jetOn: s < 0.55,
        torsoYaw: lerp(-0.78, 0.86, s),
        armYaw: lerp(-0.75, 0.58, s),
        armPitch: lerp(-0.95, -0.05, s),
        armRoll: lerp(-0.75, -0.82, s),
        wristYaw: lerp(-0.25, 0.35, s),
        wristPitch: lerp(-0.15, 0.22, s),
        shPitch: lerp(-0.58, 0.42, s),
        shYaw: lerp(-0.65, 0.38, s),
        shRoll: lerp(0.22, -0.15, s),
        legAngWpn: lerp(0.28, -0.64, s),
        legAngShd: lerp(-0.22, 0.56, s),
        legSplay: lerp(0.08, 0.16, s),
      };
    }
    // Follow-Through Hold & Micro-Settle (seamlessly hands off to Hit 2!)
    const h = smooth((u - 0.56) / 0.44);
    return {
      bodyPitch: lerp(0.26, 0.24, h),
      bodyBank: lerp(0.20, 0.22, h),
      yOff: lerp(-0.05, -0.03, h),
      wingBoost: lerp(0.65, 0.38, h),
      jetOn: false,
      torsoYaw: lerp(0.86, 0.90, h),
      armYaw: lerp(0.58, 0.62, h),
      armPitch: lerp(-0.05, 0.03, h),
      armRoll: -0.82,
      wristYaw: 0.35,
      wristPitch: lerp(0.22, 0.24, h),
      shPitch: lerp(0.42, 0.36, h),
      shYaw: lerp(0.38, 0.32, h),
      shRoll: -0.15,
      legAngWpn: lerp(-0.64, -0.58, h),
      legAngShd: lerp(0.56, 0.52, h),
      legSplay: 0.16,
    };
  }

  if (step === 1) {
    // ── HIT 2: Low-Left -> High-Right Reverse Diagonal Rising Uppercut ──
    if (u < 0.18) {
      // Deep coil on left side seamlessly continuing Hit 1 follow-through
      const w = easeOutQuad(u / 0.18);
      return {
        bodyPitch: lerp(0.24, 0.30, w),
        bodyBank: lerp(0.22, 0.24, w),
        yOff: lerp(-0.03, -0.08, w),
        wingBoost: lerp(0.38, 0.55, w),
        jetOn: false,
        torsoYaw: lerp(0.90, 0.96, w),
        armYaw: lerp(0.62, 0.66, w),
        armPitch: lerp(0.03, 0.08, w),
        armRoll: -0.82,
        wristYaw: 0.35,
        wristPitch: 0.24,
        shPitch: lerp(0.36, 0.44, w),
        shYaw: lerp(0.32, 0.40, w),
        shRoll: -0.15,
        legAngWpn: lerp(-0.58, -0.62, w),
        legAngShd: lerp(0.52, 0.56, w),
        legSplay: 0.16,
      };
    }
    if (u < 0.56) {
      // Explosive Rising Whip: torso snaps left->right, body lifts & banks right, wings flare wide
      const t = (u - 0.18) / 0.38;
      const s = easeOutCubic(t);
      return {
        bodyPitch: lerp(0.30, -0.14, s),
        bodyBank: lerp(0.24, -0.24, s),
        yOff: -0.08 * (1 - s) + Math.sin(t * Math.PI) * 0.30,
        wingBoost: lerp(0.55, 1.05, s),
        jetOn: t < 0.65,
        torsoYaw: lerp(0.96, -0.82, s),
        armYaw: lerp(0.66, -0.88, s),
        armPitch: lerp(0.08, -0.98, s),
        armRoll: lerp(-0.82, -0.88, s),
        wristYaw: lerp(0.35, -0.40, s),
        wristPitch: lerp(0.24, -0.15, s),
        shPitch: lerp(0.44, -0.52, s),
        shYaw: lerp(0.40, -0.48, s),
        shRoll: lerp(-0.15, 0.24, s),
        legAngWpn: lerp(-0.62, 0.52, s),
        legAngShd: lerp(0.56, -0.62, s),
        legSplay: lerp(0.16, 0.14, s),
      };
    }
    // High-Right Heroic Follow-Through Hold
    const h = smooth((u - 0.56) / 0.44);
    return {
      bodyPitch: lerp(-0.14, -0.06, h),
      bodyBank: lerp(-0.24, -0.18, h),
      yOff: 0,
      wingBoost: lerp(1.05, 0.68, h),
      jetOn: false,
      torsoYaw: lerp(-0.82, -0.72, h),
      armYaw: lerp(-0.88, -0.84, h),
      armPitch: lerp(-0.98, -0.85, h),
      armRoll: -0.88,
      wristYaw: -0.40,
      wristPitch: lerp(-0.15, -0.10, h),
      shPitch: lerp(-0.52, -0.42, h),
      shYaw: lerp(-0.48, -0.40, h),
      shRoll: 0.20,
      legAngWpn: lerp(0.52, 0.46, h),
      legAngShd: lerp(-0.62, -0.54, h),
      legSplay: 0.14,
    };
  }

  // ── HIT 3: Boost-Hop Airborne 360° Corkscrew Finisher + Heavy Heroic Landing ──
  if (u < 0.20) {
    // Deep crouch coil + rear thruster ignition
    const w = easeOutQuad(u / 0.20);
    return {
      bodyPitch: lerp(-0.06, 0.28, w),
      bodyBank: lerp(-0.18, -0.14, w),
      yOff: lerp(0, -0.16, w),
      wingBoost: lerp(0.68, 1.35, w),
      jetOn: w > 0.35,
      torsoYaw: lerp(-0.72, -0.55, w),
      armYaw: lerp(-0.84, -0.92, w),
      armPitch: lerp(-0.85, -0.15, w),
      armRoll: lerp(-0.88, -0.95, w),
      wristYaw: lerp(-0.40, -0.45, w),
      wristPitch: lerp(-0.10, 0.15, w),
      shPitch: lerp(-0.42, -0.55, w),
      shYaw: lerp(-0.40, -0.68, w),
      shRoll: lerp(0.20, 0.26, w),
      legAngWpn: lerp(0.46, -0.42, w),
      legAngShd: lerp(-0.54, 0.44, w),
      legSplay: lerp(0.14, 0.20, w),
    };
  }
  if (u < 0.68) {
    // Airborne 360° Corkscrew Hurricane Cleave!
    const t = (u - 0.20) / 0.48;
    const s = 1 - Math.pow(1 - t, 2.2);
    const hop = Math.sin(t * Math.PI);
    return {
      bodyPitch: 0.24,
      bodyBank: -0.26 * Math.sin(t * Math.PI),
      yOff: -0.16 * (1 - Math.min(1, t * 4)) + hop * 0.95,
      wingBoost: 1.35,
      jetOn: true,
      torsoYaw: -0.55 + s * (Math.PI * 2 + 1.13), // full 360° + ends cleanly at +0.58!
      armYaw: lerp(-0.92, -0.68, Math.min(1, t * 3)),
      armPitch: -0.10,
      armRoll: -1.05,
      wristYaw: -0.62,
      wristPitch: 0.18,
      shPitch: 0.35,
      shYaw: 0.45,
      shRoll: -0.18,
      legAngWpn: lerp(-0.42, 0.80, Math.min(1, t * 2.6)),
      legAngShd: lerp(0.44, 0.46, Math.min(1, t * 2.6)),
      legSplay: 0.18,
    };
  }
  if (u < 0.86) {
    // Heavy Heroic Touchdown Hold (wide braced stance, blade extended forward-left!)
    const l = easeOutCubic((u - 0.68) / 0.18);
    return {
      bodyPitch: lerp(0.24, 0.20, l),
      bodyBank: lerp(0, 0.12, l),
      yOff: lerp(0.05, -0.08, l),
      wingBoost: lerp(1.35, 0.65, l),
      jetOn: false,
      torsoYaw: 0.58,
      armYaw: lerp(-0.68, 0.42, l),
      armPitch: lerp(-0.10, -0.22, l),
      armRoll: lerp(-1.05, -0.82, l),
      wristYaw: lerp(-0.62, 0.22, l),
      wristPitch: lerp(0.18, 0.15, l),
      shPitch: lerp(0.35, 0.42, l),
      shYaw: lerp(0.45, 0.36, l),
      shRoll: -0.15,
      legAngWpn: lerp(0.80, -0.60, l),
      legAngShd: lerp(0.46, 0.56, l),
      legSplay: lerp(0.18, 0.24, l),
    };
  }
  // Smooth Recovery Blend Back to Neutral Stance (Zero harsh snap!)
  const r = smooth((u - 0.86) / 0.14);
  return {
    bodyPitch: lerp(0.20, 0, r),
    bodyBank: lerp(0.12, 0, r),
    yOff: lerp(-0.08, 0, r),
    wingBoost: lerp(0.65, 0, r),
    jetOn: false,
    torsoYaw: lerp(0.58, 0, r),
    armYaw: lerp(0.42, -0.14, r),
    armPitch: lerp(-0.22, -0.14, r),
    armRoll: lerp(-0.82, 0.06, r),
    wristYaw: lerp(0.22, 0, r),
    wristPitch: lerp(0.15, 0, r),
    shPitch: lerp(0.42, -0.16, r),
    shYaw: lerp(0.36, 0, r),
    shRoll: lerp(-0.15, 0, r),
    legAngWpn: lerp(-0.60, 0, r),
    legAngShd: lerp(0.56, 0, r),
    legSplay: lerp(0.24, 0, r),
  };
}

// ─── 2-PHASE MECHANICAL QUICK-DRAW WEAPON SWAP POSE (0.24s ~ 0.30s) ──────────
// Phase 1 (0.00 -> 0.44): Reach smoothly toward target holster (Left Hip for Saber, Back-Left for Rifle, Back-Right for Cannon)
// Phase 2 (0.44 -> 1.00): Weapon latches into fist -> crisp heroic unsheathe / shoulder-draw flourish back to combat ready!
export function evalWeaponSwapPose(toKind, rawU) {
  const u = clamp(rawU, 0, 1);
  const isSaber = toKind === 'saber' || toKind === 'halberd';
  const isCannon = toKind === 'cannon';

  // Target holster grab pose at u = 0.44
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

  // Phase 2: Heroic draw & flourish settle back to neutral combat stance!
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
