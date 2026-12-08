// SD GUNDAM NIGHT RAID — Official 13-Weapon SD Evolution Pack Registry & 3D Elemental Enchantment VFX Engine
// Exact mount & glow_bounds_m metadata directly from assets/models/weapons/sd-pack/manifest.json.
// Supports 4 elemental enchantments on ANY weapon: none | fire (烈焰) | ice (寒冰) | lightning (雷电)!

export const SD_WEAPON_CATALOG = {
  // ── 步枪进阶线 (Rifle T1 -> T4) ──
  rifle_01: {
    id: 'rifle_01', file: './assets/models/weapons/sd-pack/rifle_01.glb',
    name: '步枪 I · 制式卡宾', short: '步枪 I', family: 'rifle', tier: 1, tierLabel: '普通', rarity: 'common',
    tipZ: 0.488, muzzleLocal: [0, 0.18, 0.50],
    glowBounds: [[-0.106, 0.121, 0.057], [0.106, 0.237, 0.488]],
    dmgMul: 1.00, rateMul: 1.00,
  },
  rifle_02: {
    id: 'rifle_02', file: './assets/models/weapons/sd-pack/rifle_02.glb',
    name: '步枪 II · 加长突击', short: '步枪 II', family: 'rifle', tier: 2, tierLabel: '罕见', rarity: 'uncommon',
    tipZ: 0.668, muzzleLocal: [0, 0.18, 0.68],
    glowBounds: [[-0.106, 0.121, 0.057], [0.106, 0.237, 0.668]],
    dmgMul: 1.15, rateMul: 1.06,
  },
  rifle_03: {
    id: 'rifle_03', file: './assets/models/weapons/sd-pack/rifle_03.glb',
    name: '步枪 III · 磁轨长枪', short: '步枪 III', family: 'rifle', tier: 3, tierLabel: '稀有', rarity: 'rare',
    tipZ: 0.858, muzzleLocal: [0, 0.18, 0.87],
    glowBounds: [[-0.106, 0.121, 0.057], [0.106, 0.237, 0.858]],
    dmgMul: 1.32, rateMul: 1.12,
  },
  rifle_04: {
    id: 'rifle_04', file: './assets/models/weapons/sd-pack/rifle_04.glb',
    name: '步枪 IV · 传说光束狙', short: '步枪 IV', family: 'rifle', tier: 4, tierLabel: '传说', rarity: 'legendary',
    tipZ: 1.068, muzzleLocal: [0, 0.18, 1.08],
    glowBounds: [[-0.106, 0.121, 0.057], [0.106, 0.237, 1.068]],
    dmgMul: 1.55, rateMul: 1.18,
  },

  // ── 重炮进阶线 (Heavy Cannon T1 -> T4) ──
  cannon_01: {
    id: 'cannon_01', file: './assets/models/weapons/sd-pack/cannon_01.glb',
    name: '重炮 I · 榴弹筒', short: '重炮 I', family: 'cannon', tier: 1, tierLabel: '普通', rarity: 'common',
    tipZ: 0.538, muzzleLocal: [0, 0.24, 0.56], backblastLocal: [0, 0.24, -0.32],
    glowBounds: [[-0.151, 0.136, 0.057], [0.151, 0.344, 0.538]],
    dmgMul: 1.00, splashMul: 1.00,
  },
  cannon_02: {
    id: 'cannon_02', file: './assets/models/weapons/sd-pack/cannon_02.glb',
    name: '重炮 II · 穿甲重炮', short: '重炮 II', family: 'cannon', tier: 2, tierLabel: '罕见', rarity: 'uncommon',
    tipZ: 0.708, muzzleLocal: [0, 0.24, 0.72], backblastLocal: [0, 0.24, -0.32],
    glowBounds: [[-0.151, 0.136, 0.057], [0.151, 0.344, 0.708]],
    dmgMul: 1.18, splashMul: 1.10,
  },
  cannon_03: {
    id: 'cannon_03', file: './assets/models/weapons/sd-pack/cannon_03.glb',
    name: '重炮 III · 双联裂口炮', short: '重炮 III', family: 'cannon', tier: 3, tierLabel: '稀有', rarity: 'rare',
    tipZ: 0.897, muzzleLocal: [0, 0.24, 0.92], backblastLocal: [0, 0.24, -0.32],
    glowBounds: [[-0.151, 0.081, 0.057], [0.151, 0.399, 0.897]],
    dmgMul: 1.38, splashMul: 1.22,
  },
  cannon_04: {
    id: 'cannon_04', file: './assets/models/weapons/sd-pack/cannon_04.glb',
    name: '重炮 IV · 传说聚能炮', short: '重炮 IV', family: 'cannon', tier: 4, tierLabel: '传说', rarity: 'legendary',
    tipZ: 1.107, muzzleLocal: [0, 0.24, 1.13], backblastLocal: [0, 0.24, -0.32],
    glowBounds: [[-0.151, 0.081, 0.057], [0.151, 0.399, 1.107]],
    dmgMul: 1.65, splashMul: 1.35,
  },

  // ── 军刀进阶线 + 独立超长太刀 (Saber T1 -> T4 + Long Saber) ──
  saber_01: {
    id: 'saber_01', file: './assets/models/weapons/sd-pack/saber_01.glb',
    name: '军刀 I · 格斗短刃', short: '军刀 I', family: 'saber', tier: 1, tierLabel: '普通', rarity: 'common',
    tipZ: 0.683, glowBounds: [[-0.023, -0.054, 0.153], [0.023, 0.006, 0.683]],
    dmgMul: 1.00, reachMul: 0.92,
  },
  saber_02: {
    id: 'saber_02', file: './assets/models/weapons/sd-pack/saber_02.glb',
    name: '军刀 II · 战术长刀', short: '军刀 II', family: 'saber', tier: 2, tierLabel: '罕见', rarity: 'uncommon',
    tipZ: 0.913, glowBounds: [[-0.023, -0.060, 0.153], [0.023, 0.021, 0.913]],
    dmgMul: 1.16, reachMul: 1.02,
  },
  saber_03: {
    id: 'saber_03', file: './assets/models/weapons/sd-pack/saber_03.glb',
    name: '军刀 III · 高频斩舰刃', short: '军刀 III', family: 'saber', tier: 3, tierLabel: '稀有', rarity: 'rare',
    tipZ: 1.123, glowBounds: [[-0.023, -0.074, 0.153], [0.023, 0.052, 1.123]],
    dmgMul: 1.34, reachMul: 1.12,
  },
  saber_04: {
    id: 'saber_04', file: './assets/models/weapons/sd-pack/saber_04.glb',
    name: '军刀 IV · 传说弧刃', short: '军刀 IV', family: 'saber', tier: 4, tierLabel: '传说', rarity: 'legendary',
    tipZ: 1.373, glowBounds: [[-0.023, -0.083, 0.153], [0.023, 0.103, 1.373]],
    dmgMul: 1.54, reachMul: 1.24,
  },
  long_saber: {
    id: 'long_saber', file: './assets/models/weapons/sd-pack/long_saber.glb',
    name: '超长太刀 · 破空斩舰刀', short: '超长太刀', family: 'saber', tier: 5, tierLabel: '独立款', rarity: 'legendary',
    tipZ: 1.923, glowBounds: [[-0.023, -0.078, 0.153], [0.023, 0.165, 1.923]],
    dmgMul: 1.68, reachMul: 1.48,
  },

  // ── 赤曜专属重兵器 ──
  crimson: {
    id: 'crimson', file: null,
    name: '赤曜 · 方天画戟', short: '方天画戟', family: 'halberd', tier: 4, tierLabel: '赤曜专属', rarity: 'legendary',
    tipZ: 2.35, glowBounds: [[-0.18, -0.15, 0.95], [0.18, 0.25, 2.35]],
    dmgMul: 1.62, reachMul: 1.42,
  },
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
    const densityMul = Math.min(2.4, 0.85 + zSpan * 0.9);

    emitAcc += dt * 36 * densityMul;
    const count = Math.min(4, Math.floor(emitAcc));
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
        if (flames.length < 75 && Math.random() < 0.65) {
          flames.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 0.6, vy: 1.2 + Math.random() * 1.4, vz: (Math.random() - 0.5) * 0.6,
            size: 0.22 + Math.random() * 0.16, grow: 0.35,
            r: 0.85, g: 0.62, b: 0.35,
            life: 0.22 + Math.random() * 0.16, maxLife: 0.36, seed: (Math.random() * 250) | 0,
          });
        }
        if (sparks.length < 140) {
          sparks.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 2.2, vy: 1.8 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 2.2,
            g: -1.5, r: 3.1, gr: 1.25, b: 0.22,
            size: 0.09 + Math.random() * 0.08, life: 0.32 + Math.random() * 0.22, maxLife: 0.52,
          });
        }
      }
    } else if (elementId === 'ice') {
      for (let i = 0; i < count; i++) {
        const p = randOnZone();
        if (mists.length < 85 && Math.random() < 0.72) {
          mists.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 0.55, vy: -0.45 - Math.random() * 0.55, vz: (Math.random() - 0.5) * 0.55,
            size: 0.28 + Math.random() * 0.22, grow: 0.65,
            r: 0.45, g: 0.88, b: 1.0, alpha: 0.42,
            life: 0.42 + Math.random() * 0.25, maxLife: 0.65, seed: (Math.random() * 250) | 0,
          });
        }
        if (sparks.length < 140 && Math.random() < 0.75) {
          sparks.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 1.1, vy: -0.9 - Math.random() * 1.1, vz: (Math.random() - 0.5) * 1.1,
            g: -2.2, r: 0.72, gr: 2.45, b: 3.2,
            size: 0.08 + Math.random() * 0.07, life: 0.45 + Math.random() * 0.28, maxLife: 0.72,
          });
        }
      }
    } else if (elementId === 'lightning') {
      // Spawn crackling 3D jagged lightning bolts leaping strictly along the weapon's glowBounds!
      if (bolts.length < 6 && Math.random() < dt * 26 * densityMul) {
        const segs = Math.max(5, Math.min(10, Math.round(4 + zSpan * 3.5)));
        const z0 = bMin[2] + (bMax[2] - bMin[2]) * (Math.random() * 0.25);
        const z1 = bMin[2] + (bMax[2] - bMin[2]) * (0.65 + Math.random() * 0.35);
        const midX = (bMin[0] + bMax[0]) * 0.5;
        const midY = (bMin[1] + bMax[1]) * 0.5;
        const pts = [];
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const jitter = (s === 0 || s === segs) ? 0.02 : (0.12 + 0.08 * Math.sin(t * Math.PI));
          const lx = midX + (Math.random() - 0.5) * 2 * jitter;
          const ly = midY + (Math.random() - 0.5) * 2 * jitter;
          const lz = z0 + (z1 - z0) * t;
          pts.push(xformLocalPt(handMat, lx, ly, lz));
        }
        bolts.push({
          pts,
          life: 0.065 + Math.random() * 0.055,
          maxLife: 0.12,
          col: Math.random() < 0.35 ? [1.6, 0.75, 3.4] : [0.55, 2.0, 3.5],
        });
      }
      for (let i = 0; i < count; i++) {
        if (sparks.length < 140 && Math.random() < 0.7) {
          const p = randOnZone();
          sparks.push({
            x: p[0], y: p[1], z: p[2],
            vx: (Math.random() - 0.5) * 4.5, vy: (Math.random() - 0.5) * 4.5, vz: (Math.random() - 0.5) * 4.5,
            g: 0, r: 1.25, gr: 1.85, b: 3.4,
            size: 0.08 + Math.random() * 0.06, life: 0.14 + Math.random() * 0.10, maxLife: 0.24,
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
          const wO = 0.055, wC = 0.020;
          const ox = camUp[0] * wO, oy = camUp[1] * wO, oz = camUp[2] * wO;
          const cx = camUp[0] * wC, cy = camUp[1] * wC, cz = camUp[2] * wC;
          engine.fxQuad(
            [p0[0] - ox, p0[1] - oy, p0[2] - oz], [p1[0] - ox, p1[1] - oy, p1[2] - oz],
            [p1[0] + ox, p1[1] + oy, p1[2] + oz], [p0[0] + ox, p0[1] + oy, p0[2] + oz],
            bt.col[0], bt.col[1], bt.col[2], a * 0.92
          );
          engine.fxQuad(
            [p0[0] - cx, p0[1] - cy, p0[2] - cz], [p1[0] - cx, p1[1] - cy, p1[2] - cz],
            [p1[0] + cx, p1[1] + cy, p1[2] + cz], [p0[0] + cx, p0[1] + cy, p0[2] + cz],
            2.9, 2.9, 3.2, a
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
