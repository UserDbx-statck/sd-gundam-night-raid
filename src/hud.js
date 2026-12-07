// Infinite Apocalyptic Open-World Tactical HUD + Live 3D-Anchored Hangar Leader-Lines
// Zero emojis — crisp military stencils, vector mecha icons, player-centered infinite radar & field extraction gauge!

import { MODULAR_SLOTS } from './modular-mecha.js';
import { RARITY_META } from './world-state.js';

function chamferRect(ctx, x, y, w, h, cut = 8) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y); ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cut); ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x, y + h); ctx.lineTo(x, y + cut);
  ctx.closePath();
}

function drawSkillSilhouette(ctx, kind, cx, cy, sc, col) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(sc, sc);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6; ctx.lineCap = 'square';
  if (kind === 'shield') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      else ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
    }
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
  } else if (kind === 'lightning_chain') {
    ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(-5, 0); ctx.lineTo(1, 0); ctx.lineTo(-3, 9); ctx.lineTo(6, -1); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
  } else if (kind === 'wind_vortex') {
    ctx.beginPath(); ctx.arc(0, 0, 8, -0.4, 2.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 2.2, 5.2); ctx.stroke();
  } else if (kind === 'abyss_meteor') {
    ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(4, 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(4, 4, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'solar_funnels' || kind === 'plasma_barrage') {
    for (const [ox, oy, rot] of [[-7, 3, -0.45], [0, -5, 0], [7, 3, 0.45]]) {
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(3, 4); ctx.lineTo(0, 2); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'missiles') {
    for (const oy of [-4, 4]) {
      ctx.beginPath(); ctx.moveTo(-9, oy); ctx.lineTo(6, oy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, oy - 2.5); ctx.lineTo(10, oy); ctx.lineTo(5, oy + 2.5); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'spa') {
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.moveTo(-8, -6); ctx.lineTo(10, -2); ctx.moveTo(-8, 6); ctx.lineTo(10, 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(-6, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function compassArrow(angle) {
  const dirs = ['↓', '↘', '→', '↗', '↑', '↖', '←', '↙'];
  const idx = Math.round((((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return dirs[idx];
}

// Draw live 3D-to-2D Armored Core Holographic Leader Lines connecting the 6 left-side callouts directly to the 3D .glb mech's sockets!
function drawHangarLeaderLines(ctx, w, h, anchors) {
  if (!anchors) return;
  const nodes = document.querySelectorAll('[data-anchor-slot]');
  if (!nodes.length) return;
  ctx.save();
  nodes.forEach((el) => {
    const slot = el.dataset.anchorSlot;
    const target = anchors[slot];
    if (!target) return;
    const rect = el.getBoundingClientRect();
    const sx = rect.right;
    const sy = rect.top + rect.height * 0.5;
    const elbowX = sx + Math.min(48, Math.max(18, (target.x - sx) * 0.35));
    const col = el.dataset.anchorColor || '#64efff';

    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(elbowX, sy);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();

    // Glowing holographic socket target ring on the 3D mech!
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(target.x, target.y, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(target.x, target.y, 7.5, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.restore();
}

export function drawTacticalHud(ctx, w, h, hud) {
  ctx.clearRect(0, 0, w, h);
  if (!hud) return;

  // In Base Hangar mode, draw real-time 3D-anchored holographic leader-lines right over the 3D mech!
  if (hud.mode === 'base_hangar') {
    drawHangarLeaderLines(ctx, w, h, hud.anchors);
    return;
  }
  if (hud.mode !== 'world') return;

  const s = Math.min(w / 1280, h / 720);
  const stats = hud.player.stats;

  // 0. World-Space Floating Loot, Beacon & Wreckage Tags
  for (const lb of hud.worldLabels || []) {
    ctx.save();
    ctx.font = `900 ${Math.round(10.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3 * s; ctx.strokeStyle = 'rgba(4, 8, 14, 0.92)';
    ctx.strokeText(lb.text, lb.x, lb.y);
    ctx.fillStyle = lb.color; ctx.fillText(lb.text, lb.x, lb.y);
    ctx.restore();
  }

  // 1. Un-locked Enemy Corner Brackets
  for (const m of hud.otherEnemyMarkers || []) {
    const r = (m.isBoss ? 22 : 16) * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 130, 88, 0.42)'; ctx.lineWidth = 1.3 * s;
    const arm = 5 * s;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath(); ctx.moveTo(m.x + sx * r, m.y + sy * (r - arm)); ctx.lineTo(m.x + sx * r, m.y + sy * r); ctx.lineTo(m.x + sx * (r - arm), m.y + sy * r); ctx.stroke();
    }
    const bw = 24 * s;
    ctx.fillStyle = 'rgba(10, 14, 20, 0.65)'; ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw, 3 * s);
    ctx.fillStyle = 'rgba(255, 110, 80, 0.82)'; ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw * Math.max(0, m.hpRatio), 3 * s);
    ctx.restore();
  }

  // 2. Rotating Orange Lock-On Reticle
  if (hud.lockScreen) {
    const lk = hud.lockScreen;
    const rad = (lk.isBoss ? 36 : 26) * s * (1.0 + lk.snap * 0.55);
    const col = lk.broken ? '#ffe04d' : '#ff9436';
    if (hud.playerScreen) {
      const ps = hud.playerScreen;
      const grad = ctx.createLinearGradient(ps.x, ps.y, lk.x, lk.y);
      grad.addColorStop(0, 'rgba(100, 239, 255, 0.14)'); grad.addColorStop(1, 'rgba(255, 148, 54, 0.36)');
      ctx.save(); ctx.strokeStyle = grad; ctx.lineWidth = 1.2 * s; ctx.setLineDash([5 * s, 6 * s]);
      ctx.beginPath(); ctx.moveTo(ps.x, ps.y); ctx.lineTo(lk.x, lk.y); ctx.stroke(); ctx.restore();
    }
    ctx.save();
    ctx.translate(lk.x, lk.y); ctx.shadowColor = col; ctx.shadowBlur = 12 * s;
    ctx.strokeStyle = 'rgba(255, 148, 54, 0.22)'; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = lk.broken ? '#ffe04d' : '#ff5842';
    ctx.beginPath(); ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, lk.hpRatio)); ctx.stroke();
    ctx.rotate(hud.time * 1.25); ctx.strokeStyle = col; ctx.lineWidth = 2.2 * s;
    for (let i = 0; i < 4; i++) { const a0 = i * (Math.PI * 0.5) + 0.18; ctx.beginPath(); ctx.arc(0, 0, rad, a0, a0 + 1.15); ctx.stroke(); }
    ctx.rotate(-hud.time * 2.5); ctx.lineWidth = 1.7 * s;
    for (let i = 0; i < 4; i++) { const a = i * (Math.PI * 0.5); ctx.beginPath(); ctx.moveTo(Math.cos(a) * (rad - 5 * s), Math.sin(a) * (rad - 5 * s)); ctx.lineTo(Math.cos(a) * (rad + 7 * s), Math.sin(a) * (rad + 7 * s)); ctx.stroke(); }
    ctx.restore();
    ctx.save();
    ctx.font = `900 ${Math.round(10.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = lk.broken ? '#ffe04d' : '#ffaa58'; ctx.textAlign = 'left';
    ctx.fillText(`${lk.name} // ${lk.dist}m`, lk.x + rad + 10 * s, lk.y - rad * 0.3);
    ctx.restore();
  }

  // 3. Floating Popups
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of hud.popups || []) {
    ctx.globalAlpha = p.alpha;
    ctx.font = `italic 900 ${Math.round((p.big ? 20 : 13.5) * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.lineWidth = Math.max(2, 3.0 * s); ctx.strokeStyle = 'rgba(6, 9, 14, 0.92)';
    ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();

  // 4. Charge Arc & Shield Ring
  if (hud.chargeRatio > 0.02 && hud.playerScreen) {
    const ps = hud.playerScreen;
    ctx.save(); ctx.translate(ps.x, ps.y);
    ctx.beginPath(); ctx.arc(0, 0, 32 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hud.chargeRatio);
    ctx.strokeStyle = hud.chargeRatio > 0.95 ? '#ff64e2' : '#64efff'; ctx.lineWidth = 3.2 * s;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12 * s; ctx.stroke(); ctx.restore();
  }
  if (hud.player.guarding && hud.playerScreen) {
    const ps = hud.playerScreen, isJG = hud.player.justGuardActive;
    ctx.save(); ctx.translate(ps.x, ps.y);
    ctx.beginPath(); ctx.arc(0, 0, (isJG ? 38 : 32) * s, 0, Math.PI * 2);
    ctx.strokeStyle = isJG ? '#ffe658' : '#64efff'; ctx.lineWidth = (isJG ? 3.5 : 2.2) * s; ctx.stroke();
    ctx.font = `italic 900 ${Math.round(10 * s)}px monospace`; ctx.textAlign = 'center';
    ctx.fillStyle = isJG ? '#ffe658' : '#7ef6ff'; ctx.fillText(isJG ? 'JUST GUARD!' : 'SHIELD', 0, -40 * s); ctx.restore();
  }

  // 5. TOP-LEFT: Current Biome + Cargo Bay + Home Compass + Live Propulsion Mode + 7 Equipped Slot Pips
  {
    const x = 16 * s, y = 14 * s, bw = 316 * s, bh = 88 * s;
    const biome = hud.biome;
    const cargoN = hud.cargoBay.length;
    const hasRisk = cargoN > 0 || hud.cargoCores > 0;

    ctx.save();
    chamferRect(ctx, x, y, bw, bh, 11 * s);
    ctx.fillStyle = 'rgba(5, 10, 18, 0.80)'; ctx.fill();
    ctx.strokeStyle = hasRisk ? 'rgba(255, 200, 66, 0.65)' : 'rgba(100, 239, 255, 0.40)';
    ctx.lineWidth = 1.3 * s; ctx.stroke();
    ctx.fillStyle = biome.color; ctx.fillRect(x, y + 11 * s, 3.5 * s, bh - 11 * s);

    ctx.textAlign = 'left';
    ctx.font = `italic 900 ${Math.round(11.5 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = biome.color;
    ctx.fillText(biome.name, x + 12 * s, y + 16 * s);

    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(11 * s)}px monospace`;
    ctx.fillStyle = '#ffe45e';
    ctx.fillText(`安全库 ◆${hud.bankedCores}`, x + bw - 10 * s, y + 16 * s);

    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(10.8 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = hasRisk ? '#ffcf56' : '#8cb2c8';
    ctx.fillText(hasRisk ? `货舱(未撤离): ${cargoN}件 · +${hud.cargoCores}◆` : '货舱: 空 (野外掠夺后需带回基地/信标)', x + 12 * s, y + 36 * s);

    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(10.5 * s)}px monospace`;
    ctx.fillStyle = hud.inPlayerBaseSafe ? '#7ef2a6' : '#64efff';
    ctx.fillText(hud.inPlayerBaseSafe ? 'BASE 安全区' : `BASE ${hud.distHome}m ${compassArrow(hud.angleHome)}`, x + bw - 10 * s, y + 36 * s);

    // Row 3: Live Movement/Propulsion + Melee Style Telemetry
    ctx.textAlign = 'left';
    ctx.font = `800 ${Math.round(9.4 * s)}px monospace`;
    const spdPct = Math.round(stats.speedMul * 100);
    ctx.fillStyle = stats.hasThrusters ? '#7ef4ff' : '#ffaa58';
    ctx.fillText(
      stats.hasThrusters
        ? `推进引擎 · 移速${spdPct}% · 近战[${stats.meleeStyleLabel}]`
        : `白装步行 (Shift短推) · 移速${spdPct}% · [${stats.meleeStyleLabel}]`,
      x + 12 * s, y + 51 * s
    );

    // Row 4: 7 Equipped Slot Pips (头 躯 臂 背 枪 刃 盾)
    const pillW = 38 * s;
    MODULAR_SLOTS.forEach((sl, i) => {
      const px = x + 12 * s + i * (pillW + 4 * s), py = y + 61 * s;
      const item = hud.equippedSlots[sl.key];
      const rm = RARITY_META[item?.rarity || 'common'] || RARITY_META.common;
      const isEmpty = !item || item.partId === 'none';
      chamferRect(ctx, px, py, pillW, 18 * s, 3.5 * s);
      ctx.fillStyle = isEmpty ? 'rgba(14, 18, 24, 0.72)' : 'rgba(12, 28, 42, 0.88)'; ctx.fill();
      ctx.strokeStyle = isEmpty ? 'rgba(100, 120, 138, 0.45)' : rm.color; ctx.lineWidth = 1.1 * s; ctx.stroke();
      ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(8.8 * s)}px monospace`;
      ctx.fillStyle = isEmpty ? '#6c7e90' : rm.color;
      ctx.fillText(`${sl.short}${item && item.tier > 0 ? '+' + item.tier : ''}`, px + pillW * 0.5, py + 12.5 * s);
    });
    ctx.restore();
  }

  // 6. TOP-CENTER: Boss OR Rival Base Raid Bar
  if (hud.bossBar) {
    const bb = hud.bossBar;
    const bw = Math.min(w * 0.36, 400 * s), bh = bb.kind === 'rival_base' ? 56 * s : 40 * s;
    const bx = (w - bw) * 0.5, by = 14 * s;
    ctx.save();
    chamferRect(ctx, bx, by, bw, bh, 10 * s);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.84)'; ctx.fill();
    ctx.strokeStyle = bb.kind === 'rival_base' ? 'rgba(255, 92, 66, 0.82)' : 'rgba(235, 92, 74, 0.65)';
    ctx.lineWidth = 1.4 * s; ctx.stroke();
    const barX = bx + 12 * s, barW = bw - 24 * s;
    ctx.textAlign = 'left'; ctx.font = `italic 900 ${Math.round(11 * s)}px "DIN Alternate", monospace`;
    if (bb.kind === 'rival_base') {
      ctx.fillStyle = '#ff7e5e'; ctx.fillText(`BASE RAID // ${bb.name}`, barX, by + 13 * s);
      ctx.textAlign = 'right'; ctx.font = `800 ${Math.round(9.5 * s)}px monospace`; ctx.fillStyle = '#ffbe42';
      ctx.fillText(`炮塔 ${bb.turretsAlive}/${bb.turretsTotal}`, barX + barW, by + 13 * s);
      ctx.fillStyle = 'rgba(26, 22, 34, 0.88)'; ctx.fillRect(barX, by + 19 * s, barW, 7 * s);
      ctx.fillStyle = bb.shieldHp > 0 ? '#38bdf8' : '#4a5568'; ctx.fillRect(barX, by + 19 * s, barW * Math.max(0, bb.shieldHp / Math.max(1, bb.shieldMaxHp)), 7 * s);
      ctx.fillStyle = 'rgba(42, 16, 18, 0.88)'; ctx.fillRect(barX, by + 31 * s, barW, 7 * s);
      ctx.fillStyle = '#ff4d42'; ctx.fillRect(barX, by + 31 * s, barW * Math.max(0, bb.guardHp / Math.max(1, bb.guardMaxHp)), 7 * s);
      ctx.textAlign = 'left'; ctx.font = `800 ${Math.round(8.8 * s)}px monospace`; ctx.fillStyle = '#b4d6e8';
      ctx.fillText(bb.shieldHp > 0 ? 'STEP 1: 击破基地护盾穹顶' : 'STEP 2: 击杀守家司令开启金库!', barX, by + 50 * s);
    } else {
      ctx.fillStyle = bb.brokenT > 0 ? '#ffe04d' : '#ff8a78';
      ctx.fillText(bb.brokenT > 0 ? `${bb.name} // STAGGER BREAK!` : bb.name, barX, by + 13 * s);
      ctx.fillStyle = 'rgba(42, 18, 20, 0.88)'; ctx.fillRect(barX, by + 19 * s, barW, 7 * s);
      ctx.fillStyle = '#eb443b'; ctx.fillRect(barX, by + 19 * s, barW * Math.max(0, bb.hp / Math.max(1, bb.maxHp)), 7 * s);
      ctx.fillStyle = 'rgba(38, 30, 16, 0.88)'; ctx.fillRect(barX, by + 29 * s, barW, 4 * s);
      ctx.fillStyle = bb.brokenT > 0 ? '#64efff' : '#f5be3d';
      const stR = bb.brokenT > 0 ? bb.brokenT / bb.brokenMax : bb.stagger / Math.max(1, bb.maxStagger);
      ctx.fillRect(barX, by + 29 * s, barW * Math.min(1, Math.max(0, stR)), 4 * s);
    }
    ctx.restore();
  }

  // 7. TOP-RIGHT: PLAYER-CENTERED INFINITE-WORLD LOCAL RADAR + [M] CONTINENT MAP PROMPT
  if (hud.radar) {
    const rSize = 152 * s, rx = w - rSize - 16 * s, ry = 14 * s;
    const rcx = rx + rSize * 0.5, rcy = ry + rSize * 0.5, mapRad = rSize * 0.44;
    const scale = mapRad / hud.radar.range;

    ctx.save();
    chamferRect(ctx, rx, ry, rSize, rSize + 24 * s, 12 * s);
    ctx.fillStyle = 'rgba(5, 10, 18, 0.82)'; ctx.fill();
    ctx.strokeStyle = hud.inCombat ? 'rgba(255, 148, 54, 0.65)' : 'rgba(100, 239, 255, 0.45)';
    ctx.lineWidth = 1.3 * s; ctx.stroke();

    for (const frac of [0.35, 0.68, 1.0]) {
      ctx.beginPath(); ctx.arc(rcx, rcy, mapRad * frac, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(100, 239, 255, 0.16)'; ctx.lineWidth = 1.0 * s; ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(100, 239, 255, 0.12)';
    ctx.beginPath(); ctx.moveTo(rcx - mapRad, rcy); ctx.lineTo(rcx + mapRad, rcy); ctx.moveTo(rcx, rcy - mapRad); ctx.lineTo(rcx, rcy + mapRad); ctx.stroke();

    const toRel = (wx, wz, clampEdge = false) => {
      let dx = (wx - hud.radar.px) * scale, dz = (wz - hud.radar.pz) * scale;
      const d = Math.hypot(dx, dz);
      if (d > mapRad) {
        if (!clampEdge) return null;
        dx = (dx / d) * mapRad; dz = (dz / d) * mapRad;
      }
      return [rcx + dx, rcy + dz];
    };

    // Patrols
    for (const p of hud.radar.patrols) {
      const pt = toRel(p.x, p.z, false); if (!pt) continue;
      ctx.fillStyle = p.tier >= 4 ? '#ff3b5c' : p.tier === 3 ? '#34d399' : p.tier === 2 ? '#38bdf8' : '#ffaa44';
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 2.4 * s, 0, Math.PI * 2); ctx.fill();
    }
    // Signal Beacons (Cyan Triangle if lit, Amber if unlit)
    for (const bc of hud.radar.beacons || []) {
      const pt = toRel(bc.x, bc.z, false); if (!pt) continue;
      ctx.fillStyle = bc.lit ? '#64efff' : '#ffbe42';
      ctx.beginPath(); ctx.moveTo(pt[0], pt[1] - 4 * s); ctx.lineTo(pt[0] + 3.5 * s, pt[1] + 3 * s); ctx.lineTo(pt[0] - 3.5 * s, pt[1] + 3 * s); ctx.closePath(); ctx.fill();
    }
    // Rival Bases
    for (const rb of hud.radar.rivalBases) {
      const pt = toRel(rb.x, rb.z, false); if (!pt) continue;
      ctx.save(); ctx.translate(pt[0], pt[1]);
      ctx.fillStyle = rb.raided ? '#566' : '#ff4a38';
      ctx.beginPath(); ctx.moveTo(0, -4.5 * s); ctx.lineTo(4.5 * s, 0); ctx.lineTo(0, 4.5 * s); ctx.lineTo(-4.5 * s, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Player Base (clamped to radar edge so you ALWAYS know direction home!)
    {
      const pt = toRel(hud.radar.playerBase.x, hud.radar.playerBase.z, true);
      ctx.fillStyle = '#38f2ff'; ctx.fillRect(pt[0] - 4 * s, pt[1] - 4 * s, 8 * s, 8 * s);
    }
    // Custom Waypoint
    if (hud.waypoint) {
      const pt = toRel(hud.waypoint.x, hud.waypoint.z, true);
      ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 1.6 * s;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 4.2 * s, 0, Math.PI * 2); ctx.stroke();
    }
    // Wreckage Beacons (clamped to edge!)
    for (const wb of hud.radar.wreckages) {
      const pt = toRel(wb.x, wb.z, true);
      ctx.strokeStyle = Math.sin(hud.time * 10) > 0 ? '#ffe45e' : '#ff3d2e'; ctx.lineWidth = 2.0 * s;
      ctx.beginPath(); ctx.moveTo(pt[0] - 4 * s, pt[1] - 4 * s); ctx.lineTo(pt[0] + 4 * s, pt[1] + 4 * s); ctx.moveTo(pt[0] + 4 * s, pt[1] - 4 * s); ctx.lineTo(pt[0] - 4 * s, pt[1] + 4 * s); ctx.stroke();
    }
    // Center Player Arrow
    ctx.save(); ctx.translate(rcx, rcy); ctx.rotate(-hud.radar.pYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -5.5 * s); ctx.lineTo(3.8 * s, 4.2 * s); ctx.lineTo(0, 2.2 * s); ctx.lineTo(-3.8 * s, 4.2 * s); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(9 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = hud.inCombat ? '#ffbe42' : '#64efff';
    ctx.fillText(hud.inCombat ? `COMBAT ZOOM // ${hud.player.camAlt}m` : `[M] 末日大地图 · CAM ${hud.player.camAlt}m`, rcx, ry + rSize + 14 * s);
    ctx.restore();
  }

  // 8. CENTER-BOTTOM INTERACTIVE PROMPTS (Extraction Holdout / Disengage / Base Hangar / Beacon)
  if (hud.extraction) {
    const bw = 310 * s, bh = 32 * s, bx = (w - bw) * 0.5, by = h - 108 * s;
    ctx.save(); chamferRect(ctx, bx, by, bw, bh, 8 * s);
    ctx.fillStyle = 'rgba(6, 24, 34, 0.90)'; ctx.fill(); ctx.strokeStyle = '#7ef2a6'; ctx.lineWidth = 1.6 * s; ctx.stroke();
    ctx.fillStyle = '#7ef2a6'; ctx.fillRect(bx + 6 * s, by + bh - 6 * s, (bw - 12 * s) * hud.extraction.ratio, 3.5 * s);
    ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(11.5 * s)}px monospace`; ctx.fillStyle = '#d4ffea';
    ctx.fillText(`信标运输机空运撤离中... ${Math.round(hud.extraction.ratio * 100)}%`, w * 0.5, by + 16 * s); ctx.restore();
  } else if (hud.inCombat && hud.engagement && hud.engagement.fleeRatio > 0.02) {
    const bw = 270 * s, bh = 28 * s, bx = (w - bw) * 0.5, by = h - 106 * s;
    ctx.save(); chamferRect(ctx, bx, by, bw, bh, 7 * s);
    ctx.fillStyle = 'rgba(18, 12, 6, 0.86)'; ctx.fill(); ctx.strokeStyle = '#ffbe42'; ctx.lineWidth = 1.5 * s; ctx.stroke();
    ctx.fillStyle = '#ffbe42'; ctx.fillRect(bx + 6 * s, by + bh - 6 * s, (bw - 12 * s) * hud.engagement.fleeRatio, 3.5 * s);
    ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(11 * s)}px monospace`; ctx.fillStyle = '#ffe680';
    ctx.fillText(`脱离交战圈中... ${Math.round(hud.engagement.fleeRatio * 100)}%`, w * 0.5, by + 14 * s); ctx.restore();
  } else if (hud.inPlayerBaseSafe && !hud.inCombat) {
    const bw = 340 * s, bh = 32 * s, bx = (w - bw) * 0.5, by = h - 98 * s;
    ctx.save(); chamferRect(ctx, bx, by, bw, bh, 8 * s);
    ctx.fillStyle = 'rgba(6, 20, 32, 0.86)'; ctx.fill(); ctx.strokeStyle = '#64efff'; ctx.lineWidth = 1.5 * s; ctx.stroke();
    ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(12 * s)}px "DIN Alternate", "PingFang SC", monospace`; ctx.fillStyle = '#e6fbff';
    ctx.fillText('按 [E] 进入个人基地机库  ·  按 [M] 展开末日大陆空投地图', w * 0.5, by + 20 * s); ctx.restore();
  } else if (hud.nearBeacon && hud.nearBeacon.lit && (hud.cargoBay.length > 0 || hud.cargoCores > 0)) {
    const bw = 340 * s, bh = 32 * s, bx = (w - bw) * 0.5, by = h - 98 * s;
    ctx.save(); chamferRect(ctx, bx, by, bw, bh, 8 * s);
    ctx.fillStyle = 'rgba(6, 28, 26, 0.88)'; ctx.fill(); ctx.strokeStyle = '#34d399'; ctx.lineWidth = 1.5 * s; ctx.stroke();
    ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(12 * s)}px monospace`; ctx.fillStyle = '#a7f3d0';
    ctx.fillText(`按 [E] 在 [${hud.nearBeacon.name}] 坚守 6 秒空运撤离货舱!`, w * 0.5, by + 20 * s); ctx.restore();
  }

  // 9. BOTTOM-RIGHT: Signature Circular HP/Boost + Vector Skill Icons + Segmented Ammo
  {
    const baseX = w - 322 * s, baseY = h - 94 * s;
    const cx = baseX + 34 * s, cy = baseY + 38 * s, rad = 30 * s;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fillStyle = 'rgba(6, 12, 20, 0.76)'; ctx.fill();
    ctx.lineWidth = 5 * s; ctx.strokeStyle = 'rgba(65, 95, 115, 0.42)'; ctx.stroke();
    const hpPct = Math.max(0, hud.player.hp / Math.max(1, hud.player.maxHp));
    ctx.beginPath(); ctx.arc(cx, cy, rad, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpPct);
    ctx.strokeStyle = hpPct > 0.35 ? '#64efff' : '#ff4d42'; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 9 * s; ctx.stroke();
    ctx.shadowBlur = 0;
    if (hud.player.maxBoost > 0) {
      const bPct = Math.max(0, hud.player.boost / hud.player.maxBoost);
      ctx.beginPath(); ctx.arc(cx, cy, rad - 8 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * bPct);
      ctx.lineWidth = 3.5 * s; ctx.strokeStyle = '#ffbe42'; ctx.stroke();
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `italic 900 ${Math.round(19 * s)}px "DIN Alternate", monospace`; ctx.fillStyle = '#e6f9ff';
    ctx.fillText(String(Math.ceil(hpPct * 100)), cx, cy + 1 * s);
    ctx.font = `800 ${Math.round(8.2 * s)}px monospace`; ctx.fillStyle = 'rgba(145, 215, 240, 0.78)';
    ctx.fillText(hud.player.maxBoost > 0 ? 'HP / BOOST' : 'HP (NO JET)', cx, cy + rad + 12 * s);
    ctx.restore();

    const drawIconSlot = (x, y, cw, ch, keyTxt, iconKind, ratio, accent, locked = false) => {
      const ready = !locked && ratio >= 0.999;
      ctx.save(); chamferRect(ctx, x, y, cw, ch, 6 * s);
      ctx.fillStyle = locked ? 'rgba(10, 12, 16, 0.58)' : ready ? 'rgba(14, 38, 52, 0.84)' : 'rgba(8, 14, 22, 0.72)'; ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(90, 100, 112, 0.32)' : ready ? accent : 'rgba(100, 145, 170, 0.42)';
      ctx.lineWidth = (ready ? 1.8 : 1.0) * s; ctx.stroke();
      if (!locked) { ctx.fillStyle = ready ? accent : 'rgba(110, 165, 195, 0.45)'; ctx.fillRect(x + 3 * s, y + ch - 4 * s, (cw - 6 * s) * Math.min(1, Math.max(0, ratio)), 2.5 * s); }
      drawSkillSilhouette(ctx, iconKind, x + cw * 0.54, y + ch * 0.46, 1.1 * s, locked ? 'rgba(120, 132, 145, 0.35)' : ready ? accent : 'rgba(155, 185, 205, 0.55)');
      ctx.fillStyle = locked ? 'rgba(90, 100, 112, 0.45)' : ready ? accent : 'rgba(120, 155, 175, 0.5)';
      ctx.fillRect(x + 3 * s, y + 3 * s, 14 * s, 12 * s);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${Math.round(9 * s)}px monospace`; ctx.fillStyle = '#050a10';
      ctx.fillText(keyTxt, x + 10 * s, y + 9.5 * s);
      if (locked) { ctx.textAlign = 'right'; ctx.font = `800 ${Math.round(7.8 * s)}px monospace`; ctx.fillStyle = 'rgba(255, 126, 94, 0.72)'; ctx.fillText('LOCK', x + cw - 4 * s, y + ch - 8 * s); }
      ctx.restore();
    };

    const guardR = hud.player.guardBreakT > 0 ? 1 - hud.player.guardBreakT / 0.95 : 1;
    drawIconSlot(baseX + 74 * s, baseY + 4 * s, 72 * s, 40 * s, 'H', 'shield', guardR, hud.player.justGuardActive ? '#ffe45e' : '#64efff', !stats.canGuard);
    const funR = 1 - hud.player.funnelCd / Math.max(0.1, hud.player.funnelMaxCd);
    drawIconSlot(baseX + 152 * s, baseY + 4 * s, 74 * s, 40 * s, 'U', stats.uSkill === 'none' ? 'missiles' : stats.uSkill, funR, '#ffbe42', stats.uSkill === 'none');
    drawIconSlot(baseX + 232 * s, baseY + 4 * s, 72 * s, 40 * s, 'I', 'spa', hud.player.spa / 100, '#64efff', !stats.canSpa);

    const ammoX = baseX + 76 * s, ammoY = baseY + 54 * s;
    if (!stats.canRanged) {
      ctx.textAlign = 'left'; ctx.font = `800 ${Math.round(10.5 * s)}px monospace`; ctx.fillStyle = '#ff8a64';
      ctx.fillText('NO RANGED WEAPON // [K] 徒手重拳', ammoX, ammoY + 10 * s);
    } else {
      const ticks = Math.min(18, hud.player.maxAmmo);
      const activeTicks = hud.player.reloadT > 0 ? 0 : Math.ceil((hud.player.ammo / Math.max(1, hud.player.maxAmmo)) * ticks);
      for (let i = 0; i < ticks; i++) {
        ctx.fillStyle = i < activeTicks ? '#64efff' : 'rgba(80, 115, 140, 0.28)';
        ctx.fillRect(ammoX + i * 6.2 * s, ammoY, 3.8 * s, 12 * s);
      }
      ctx.textAlign = 'right'; ctx.font = `italic 900 ${Math.round(14 * s)}px "DIN Alternate", monospace`;
      ctx.fillStyle = hud.player.reloadT > 0 ? '#ff9d48' : '#e4f8ff';
      ctx.fillText(hud.player.reloadT > 0 ? 'RELOAD...' : `${String(hud.player.ammo).padStart(2, '0')} / ${hud.player.maxAmmo}`, baseX + 304 * s, ammoY + 11 * s);
    }
  }

  // 10. Event Banner
  if (hud.bannerT > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, hud.bannerT); ctx.textAlign = 'center';
    ctx.font = `italic 900 ${Math.round(26 * s)}px "DIN Alternate", "PingFang SC", monospace`;
    ctx.lineWidth = 5 * s; ctx.strokeStyle = 'rgba(4, 8, 14, 0.92)';
    ctx.strokeText(hud.bannerText, w * 0.5, h * 0.24);
    ctx.fillStyle = hud.bannerColor || '#64efff'; ctx.fillText(hud.bannerText, w * 0.5, h * 0.24);
    ctx.restore();
  }

  // 11. Minimal Keycap Strip
  ctx.textAlign = 'left'; ctx.font = `700 ${Math.round(9.8 * s)}px monospace`; ctx.fillStyle = 'rgba(165, 205, 226, 0.72)';
  ctx.fillText('WASD 移动 · SHIFT 瞬步 · SPACE 腾空 · J 射击 · K 格斗 · H 盾反 · U 技能 · I 必杀 · E 基地/撤离 · M 末日大地图', 16 * s, h - 13 * s);
}
