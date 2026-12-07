// Open-World Hardcore Extraction & Base Raid Tactical HUD
// Features:
// - Top-Right Wide Tactical Radar (1200x1200 4-Ring overview, Player Base, 3 Rival Bases, Patrols, Boss, Loot & Wreckage Beacons)
// - Top-Left Danger Ring + On-Board Cargo Bay (AT RISK!) + Home Base Direction Compass + 6 Equipped Modular Slot Pips
// - Top-Center Boss / Rival Base Fortress Raid Bar (Shield Dome + Garrison HP + Turrets)
// - World-Space Rotating Lock-On Reticle, Loot/Wreckage Floating Tags & Disengage Flee Gauge
// - Bottom-Right Signature Circular HP/Boost + Vector Skill Icons + Segmented Ammo Ticks

import { MODULAR_SLOTS } from './modular-mecha.js';
import { RARITY_META } from './world-state.js';

function chamferRect(ctx, x, y, w, h, cut = 8) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

function drawSkillSilhouette(ctx, kind, cx, cy, sc, col) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'square';

  if (kind === 'shield') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * 10, py = Math.sin(a) * 10;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.globalAlpha *= 0.22; ctx.fill();
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.22);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
  } else if (kind === 'funnels' || kind === 'hybrid') {
    for (const [ox, oy, rot] of [[-7, 3, -0.45], [0, -5, 0], [7, 3, 0.45]]) {
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(3, 4); ctx.lineTo(0, 2); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'missiles') {
    for (const oy of [-4, 4]) {
      ctx.beginPath(); ctx.moveTo(-9, oy); ctx.lineTo(5, oy); ctx.lineTo(9, oy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, oy - 2.5); ctx.lineTo(10, oy); ctx.lineTo(5, oy + 2.5); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'spa') {
    ctx.beginPath();
    ctx.moveTo(-11, 0); ctx.lineTo(11, 0);
    ctx.moveTo(-8, -6); ctx.lineTo(10, -2);
    ctx.moveTo(-8, 6); ctx.lineTo(10, 2);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(-6, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function compassArrow(angle) {
  // angle = atan2(dx, dz) where +Z is South (screen down), -Z is North (screen up), +X is East (screen right)
  const dirs = ['↓', '↘', '→', '↗', '↑', '↖', '←', '↙'];
  const idx = Math.round((((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return dirs[idx];
}

export function drawTacticalHud(ctx, w, h, hud) {
  ctx.clearRect(0, 0, w, h);
  if (!hud || hud.mode !== 'world') return;

  const s = Math.min(w / 1280, h / 720);
  const stats = hud.player.stats;

  // 0. World-Space Floating Loot & Wreckage Tags
  for (const lb of hud.worldLabels || []) {
    ctx.save();
    ctx.font = `900 ${Math.round(10.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = 'rgba(4, 8, 14, 0.92)';
    ctx.strokeText(lb.text, lb.x, lb.y);
    ctx.fillStyle = lb.color;
    ctx.fillText(lb.text, lb.x, lb.y);
    ctx.restore();
  }

  // 1. Un-locked Enemy Corner Brackets
  for (const m of hud.otherEnemyMarkers || []) {
    const r = (m.isBoss ? 22 : 16) * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 130, 88, 0.42)';
    ctx.lineWidth = 1.3 * s;
    const arm = 5 * s;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(m.x + sx * r, m.y + sy * (r - arm));
      ctx.lineTo(m.x + sx * r, m.y + sy * r);
      ctx.lineTo(m.x + sx * (r - arm), m.y + sy * r);
      ctx.stroke();
    }
    const bw = 24 * s;
    ctx.fillStyle = 'rgba(10, 14, 20, 0.65)';
    ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw, 3 * s);
    ctx.fillStyle = 'rgba(255, 110, 80, 0.82)';
    ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw * Math.max(0, m.hpRatio), 3 * s);
    ctx.restore();
  }

  // 2. World-space Rotating Orange Lock-On Reticle
  if (hud.lockScreen) {
    const lk = hud.lockScreen;
    const rad = (lk.isMA ? 46 : lk.isBoss ? 36 : 26) * s * (1.0 + lk.snap * 0.55);
    const col = lk.broken ? '#ffe04d' : '#ff9436';

    if (hud.playerScreen) {
      const ps = hud.playerScreen;
      const grad = ctx.createLinearGradient(ps.x, ps.y, lk.x, lk.y);
      grad.addColorStop(0, 'rgba(100, 239, 255, 0.16)');
      grad.addColorStop(1, 'rgba(255, 148, 54, 0.36)');
      ctx.save();
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2 * s;
      ctx.setLineDash([5 * s, 6 * s]);
      ctx.beginPath(); ctx.moveTo(ps.x, ps.y); ctx.lineTo(lk.x, lk.y); ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(lk.x, lk.y);
    ctx.shadowColor = col; ctx.shadowBlur = 12 * s;
    ctx.strokeStyle = 'rgba(255, 148, 54, 0.22)';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = lk.broken ? '#ffe04d' : '#ff5842';
    ctx.beginPath(); ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, lk.hpRatio)); ctx.stroke();

    ctx.rotate(hud.time * 1.25);
    ctx.strokeStyle = col; ctx.lineWidth = 2.2 * s;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI * 0.5) + 0.18;
      ctx.beginPath(); ctx.arc(0, 0, rad, a0, a0 + 1.15); ctx.stroke();
    }
    ctx.rotate(-hud.time * 2.5);
    ctx.lineWidth = 1.7 * s;
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (rad - 5 * s), Math.sin(a) * (rad - 5 * s));
      ctx.lineTo(Math.cos(a) * (rad + 7 * s), Math.sin(a) * (rad + 7 * s));
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.font = `900 ${Math.round(10.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = lk.broken ? '#ffe04d' : '#ffaa58';
    ctx.textAlign = 'left';
    ctx.fillText(`${lk.name} // ${lk.dist}m`, lk.x + rad + 10 * s, lk.y - rad * 0.3);
    if (lk.broken) {
      ctx.fillStyle = '#ffe04d';
      ctx.fillText('STAGGER BREAK!', lk.x + rad + 10 * s, lk.y - rad * 0.3 + 14 * s);
    }
    ctx.restore();
  }

  // 3. Floating Damage & Status Popups
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of hud.popups || []) {
    ctx.globalAlpha = p.alpha;
    const fz = Math.round((p.big ? 21 : 13.5) * s);
    ctx.font = `italic 900 ${fz}px "DIN Alternate", "SF Mono", monospace`;
    ctx.lineWidth = Math.max(2, 3.0 * s);
    ctx.strokeStyle = 'rgba(6, 9, 14, 0.92)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();

  // 4. Around-Mech Charge Arc & Beam Shield Ring
  if (hud.chargeRatio > 0.02 && hud.playerScreen) {
    const ps = hud.playerScreen;
    ctx.save();
    ctx.translate(ps.x, ps.y);
    ctx.beginPath();
    ctx.arc(0, 0, 32 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hud.chargeRatio);
    ctx.strokeStyle = hud.chargeRatio > 0.95 ? '#ff64e2' : '#64efff';
    ctx.lineWidth = 3.2 * s;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12 * s;
    ctx.stroke();
    ctx.restore();
  }
  if (hud.player.guarding && hud.playerScreen) {
    const ps = hud.playerScreen;
    const isJG = hud.player.justGuardActive;
    ctx.save();
    ctx.translate(ps.x, ps.y);
    ctx.beginPath(); ctx.arc(0, 0, (isJG ? 38 : 32) * s, 0, Math.PI * 2);
    ctx.strokeStyle = isJG ? '#ffe658' : '#64efff';
    ctx.lineWidth = (isJG ? 3.5 : 2.2) * s;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14 * s;
    ctx.stroke();
    ctx.font = `italic 900 ${Math.round(10 * s)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = isJG ? '#ffe658' : '#7ef6ff';
    ctx.fillText(isJG ? 'JUST GUARD!' : 'SHIELD', 0, -40 * s);
    ctx.restore();
  }

  // 5. TOP-LEFT: Danger Zone + Extraction Cargo Bay (AT RISK!) + Home Base Compass + 6 Modular Slot Pips!
  {
    const x = 16 * s, y = 14 * s, bw = 296 * s, bh = 86 * s;
    const ring = hud.dangerRing;
    const cargoN = hud.cargoBay.length;
    const hasRiskLoot = cargoN > 0 || hud.cargoCores > 0;

    ctx.save();
    chamferRect(ctx, x, y, bw, bh, 11 * s);
    ctx.fillStyle = 'rgba(5, 10, 18, 0.80)';
    ctx.fill();
    ctx.strokeStyle = hasRiskLoot ? 'rgba(255, 200, 66, 0.65)' : 'rgba(100, 239, 255, 0.40)';
    ctx.lineWidth = 1.3 * s;
    ctx.stroke();

    // Left accent bar in current Danger Ring color
    ctx.fillStyle = ring.color;
    ctx.fillRect(x, y + 11 * s, 3.5 * s, bh - 11 * s);

    // Row 1: Current Danger Zone + Safe Banked Cores
    ctx.textAlign = 'left';
    ctx.font = `italic 900 ${Math.round(11.5 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = ring.color;
    ctx.fillText(ring.name, x + 12 * s, y + 16 * s);

    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(11 * s)}px monospace`;
    ctx.fillStyle = '#ffe45e';
    ctx.fillText(`安全库 ◆${hud.bankedCores}`, x + bw - 10 * s, y + 16 * s);

    // Row 2: Cargo Bay (Unbanked Loot!) + Home Base Compass
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(11 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = hasRiskLoot ? '#ffcf56' : '#8cb2c8';
    const cargoTxt = hasRiskLoot
      ? `货舱(未撤离): ${cargoN}件 · +${hud.cargoCores}◆`
      : '货舱: 空 (击杀敌机/抄家掠夺)';
    ctx.fillText(cargoTxt, x + 12 * s, y + 36 * s);

    // Home Base distance & direction compass
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(10.5 * s)}px monospace`;
    ctx.fillStyle = hud.inPlayerBaseSafe ? '#7ef2a6' : '#64efff';
    const homeTxt = hud.inPlayerBaseSafe
      ? '⌂ 基地安全区'
      : `⌂ ${hud.distHome}m ${compassArrow(hud.angleHome)}`;
    ctx.fillText(homeTxt, x + bw - 10 * s, y + 36 * s);

    // Row 3: Cargo Rarity Dots (if carrying unbanked parts) or Status Line
    if (cargoN > 0) {
      let cx = x + 12 * s;
      for (let i = 0; i < Math.min(10, cargoN); i++) {
        const rm = RARITY_META[hud.cargoBay[i].rarity] || RARITY_META.common;
        ctx.fillStyle = rm.color;
        ctx.fillRect(cx, y + 44 * s, 18 * s, 6 * s);
        cx += 21 * s;
      }
      if (cargoN > 10) {
        ctx.textAlign = 'left';
        ctx.font = `800 ${Math.round(9 * s)}px monospace`;
        ctx.fillStyle = '#ffe45e';
        ctx.fillText(`+${cargoN - 10}`, cx, y + 50 * s);
      }
    } else {
      ctx.textAlign = 'left';
      ctx.font = `700 ${Math.round(9.2 * s)}px monospace`;
      ctx.fillStyle = 'rgba(150, 195, 220, 0.72)';
      ctx.fillText(hud.inCombat ? '⚔ 战术交战圈激活 · 满推冲出圈外1.2s可脱战' : '✈ 广域巡航视角 · 靠近敌军无缝拉近战斗', x + 12 * s, y + 50 * s);
    }

    // Row 4: 6 Equipped Modular Slot Pips (`头 躯 臂 背 武 盾`)
    const slotCn = { head: '头', body: '躯', arms: '臂', backpack: '背', weapon: '武', shield: '盾' };
    const pillW = 42 * s;
    MODULAR_SLOTS.forEach((sl, i) => {
      const px = x + 12 * s + i * (pillW + 4 * s);
      const py = y + 60 * s;
      const item = hud.equippedSlots[sl.key];
      const rm = RARITY_META[item?.rarity || 'common'] || RARITY_META.common;
      const isEmpty = item && item.partId === 'none';
      chamferRect(ctx, px, py, pillW, 17 * s, 3.5 * s);
      ctx.fillStyle = isEmpty ? 'rgba(14, 18, 24, 0.72)' : 'rgba(12, 28, 42, 0.88)';
      ctx.fill();
      ctx.strokeStyle = isEmpty ? 'rgba(100, 120, 138, 0.45)' : rm.color;
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(9 * s)}px monospace`;
      ctx.fillStyle = isEmpty ? '#6c7e90' : rm.color;
      const tierStr = item && item.tier > 0 ? `+${item.tier}` : '';
      ctx.fillText(`${slotCn[sl.key]}${tierStr}`, px + pillW * 0.5, py + 12 * s);
    });
    ctx.restore();
  }

  // 6. TOP-CENTER: Boss OR Rival Base Fortress Raid Status Bar
  if (hud.bossBar) {
    const bb = hud.bossBar;
    const bw = Math.min(w * 0.36, 400 * s);
    const bh = bb.kind === 'rival_base' ? 56 * s : 40 * s;
    const bx = (w - bw) * 0.5;
    const by = 14 * s;
    ctx.save();
    chamferRect(ctx, bx, by, bw, bh, 10 * s);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.84)';
    ctx.fill();
    ctx.strokeStyle = bb.kind === 'rival_base' ? 'rgba(255, 92, 66, 0.82)' : (bb.brokenT > 0 ? '#ffe04d' : 'rgba(235, 92, 74, 0.65)');
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();

    const barX = bx + 12 * s, barW = bw - 24 * s;
    ctx.textAlign = 'left';
    ctx.font = `italic 900 ${Math.round(11 * s)}px "DIN Alternate", monospace`;

    if (bb.kind === 'rival_base') {
      ctx.fillStyle = '#ff7e5e';
      ctx.fillText(`BASE RAID // ${bb.name}`, barX, by + 13 * s);
      ctx.textAlign = 'right';
      ctx.font = `800 ${Math.round(9.5 * s)}px monospace`;
      ctx.fillStyle = '#ffbe42';
      ctx.fillText(`炮塔 ${bb.turretsAlive}/${bb.turretsTotal}`, barX + barW, by + 13 * s);

      // Shield Dome bar
      ctx.fillStyle = 'rgba(26, 22, 34, 0.88)';
      ctx.fillRect(barX, by + 19 * s, barW, 7 * s);
      ctx.fillStyle = bb.shieldHp > 0 ? '#38bdf8' : '#4a5568';
      ctx.fillRect(barX, by + 19 * s, barW * Math.max(0, bb.shieldHp / Math.max(1, bb.shieldMaxHp)), 7 * s);

      // Garrison Defender HP bar
      ctx.fillStyle = 'rgba(42, 16, 18, 0.88)';
      ctx.fillRect(barX, by + 31 * s, barW, 7 * s);
      ctx.fillStyle = '#ff4d42';
      ctx.fillRect(barX, by + 31 * s, barW * Math.max(0, bb.guardHp / Math.max(1, bb.guardMaxHp)), 7 * s);

      ctx.textAlign = 'left';
      ctx.font = `800 ${Math.round(8.8 * s)}px monospace`;
      ctx.fillStyle = '#b4d6e8';
      ctx.fillText(
        bb.shieldHp > 0 ? '① 击破基地护盾穹顶' : (bb.guardAlive ? '✓ 护盾已破 · ② 击杀守家王牌掠夺金库!' : '金库开启中...'),
        barX, by + 50 * s
      );
    } else {
      ctx.fillStyle = bb.brokenT > 0 ? '#ffe04d' : '#ff8a78';
      ctx.fillText(bb.brokenT > 0 ? `${bb.name} // STAGGER BREAK!` : bb.name, barX, by + 13 * s);
      ctx.fillStyle = 'rgba(42, 18, 20, 0.88)';
      ctx.fillRect(barX, by + 19 * s, barW, 7 * s);
      ctx.fillStyle = '#eb443b';
      ctx.fillRect(barX, by + 19 * s, barW * Math.max(0, bb.hp / Math.max(1, bb.maxHp)), 7 * s);

      ctx.fillStyle = 'rgba(38, 30, 16, 0.88)';
      ctx.fillRect(barX, by + 29 * s, barW, 4 * s);
      ctx.fillStyle = bb.brokenT > 0 ? '#64efff' : '#f5be3d';
      const stR = bb.brokenT > 0 ? bb.brokenT / bb.brokenMax : bb.stagger / Math.max(1, bb.maxStagger);
      ctx.fillRect(barX, by + 29 * s, barW * Math.min(1, Math.max(0, stR)), 4 * s);
    }
    ctx.restore();
  }

  // 7. TOP-RIGHT: WIDE TACTICAL RADAR (1200x1200 4-Ring World Map!)
  if (hud.radar) {
    const rSize = 152 * s;
    const rx = w - rSize - 16 * s;
    const ry = 14 * s;
    const rcx = rx + rSize * 0.5;
    const rcy = ry + rSize * 0.5;
    const mapRad = rSize * 0.45;
    const scale = mapRad / hud.radar.worldHalf;

    ctx.save();
    chamferRect(ctx, rx, ry, rSize, rSize + 20 * s, 12 * s);
    ctx.fillStyle = 'rgba(5, 10, 18, 0.82)';
    ctx.fill();
    ctx.strokeStyle = hud.inCombat ? 'rgba(255, 148, 54, 0.65)' : 'rgba(100, 239, 255, 0.45)';
    ctx.lineWidth = 1.3 * s;
    ctx.stroke();

    // 4 Concentric Danger Rings
    const ringCircles = [
      { r: 580, col: 'rgba(148, 163, 184, 0.20)' },
      { r: 385, col: 'rgba(56, 189, 248, 0.30)' },
      { r: 255, col: 'rgba(217, 102, 255, 0.34)' },
      { r: 125, col: 'rgba(255, 82, 104, 0.48)' },
    ];
    for (const rc of ringCircles) {
      ctx.beginPath();
      ctx.arc(rcx, rcy, rc.r * scale, 0, Math.PI * 2);
      ctx.strokeStyle = rc.col;
      ctx.lineWidth = 1.0 * s;
      ctx.stroke();
    }
    // Crosshairs
    ctx.strokeStyle = 'rgba(100, 239, 255, 0.12)';
    ctx.beginPath();
    ctx.moveTo(rcx - mapRad, rcy); ctx.lineTo(rcx + mapRad, rcy);
    ctx.moveTo(rcx, rcy - mapRad); ctx.lineTo(rcx, rcy + mapRad);
    ctx.stroke();

    const toRadar = (wx, wz) => [rcx + wx * scale, rcy + wz * scale];

    // Patrols (ring-colored dots; Ring 4 Center Boss pulses!)
    for (const p of hud.radar.patrols) {
      const [px, py] = toRadar(p.x, p.z);
      ctx.fillStyle = p.ring === 4 ? '#ff3b5c' : p.ring === 3 ? '#e879f9' : p.ring === 2 ? '#38bdf8' : '#ffaa44';
      const dotR = p.ring === 4 ? (3.8 + Math.sin(hud.time * 6) * 0.9) * s : 2.1 * s;
      ctx.beginPath(); ctx.arc(px, py, dotR, 0, Math.PI * 2); ctx.fill();
    }

    // Loot Drops
    for (const ld of hud.radar.lootDrops) {
      const [lx, ly] = toRadar(ld.x, ld.z);
      ctx.fillStyle = (RARITY_META[ld.rarity] || RARITY_META.common).color;
      ctx.fillRect(lx - 1.8 * s, ly - 1.8 * s, 3.6 * s, 3.6 * s);
    }

    // 3 AI Rival Bases (Red Fortresses!)
    for (const rb of hud.radar.rivalBases) {
      const [bx, by] = toRadar(rb.x, rb.z);
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = rb.raided ? 'rgba(120, 130, 140, 0.45)' : rb.discovered ? '#ff4a38' : 'rgba(255, 90, 68, 0.48)';
      ctx.beginPath();
      ctx.moveTo(0, -4.5 * s); ctx.lineTo(4.5 * s, 0); ctx.lineTo(0, 4.5 * s); ctx.lineTo(-4.5 * s, 0); ctx.closePath();
      ctx.fill();
      if (!rb.raided) {
        ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 0.9 * s; ctx.stroke();
      }
      ctx.restore();
    }

    // Player Base (Glowing Cyan Home Fortress!)
    {
      const [bx, by] = toRadar(hud.radar.playerBase.x, hud.radar.playerBase.z);
      ctx.fillStyle = '#38f2ff';
      ctx.shadowColor = '#38f2ff'; ctx.shadowBlur = 7 * s;
      ctx.fillRect(bx - 4 * s, by - 4 * s, 8 * s, 8 * s);
      ctx.shadowBlur = 0;
    }

    // Hardcore Wreckage Beacons (Flashing Red-Gold Skull X!)
    for (const wb of hud.radar.wreckages) {
      const [wx, wy] = toRadar(wb.x, wb.z);
      const blink = Math.sin(hud.time * 10) > 0;
      ctx.strokeStyle = blink ? '#ffe45e' : '#ff3d2e';
      ctx.lineWidth = 2.0 * s;
      ctx.beginPath();
      ctx.moveTo(wx - 4 * s, wy - 4 * s); ctx.lineTo(wx + 4 * s, wy + 4 * s);
      ctx.moveTo(wx + 4 * s, wy - 4 * s); ctx.lineTo(wx - 4 * s, wy + 4 * s);
      ctx.stroke();
    }

    // Player Position Arrow
    {
      const [px, py] = toRadar(hud.radar.px, hud.radar.pz);
      ctx.save();
      ctx.translate(px, py);
      // moveYaw=0 is +Z (down on radar), +PI/2 is +X (right on radar) -> rotate by -pYaw + PI
      ctx.rotate(-hud.radar.pYaw + Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#64efff'; ctx.shadowBlur = 6 * s;
      ctx.beginPath();
      ctx.moveTo(0, -5.5 * s); ctx.lineTo(3.8 * s, 4.2 * s); ctx.lineTo(0, 2.2 * s); ctx.lineTo(-3.8 * s, 4.2 * s); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Radar footer bar (Camera Mode & Altitude)
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(9.2 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = hud.inCombat ? '#ffbe42' : '#64efff';
    ctx.fillText(
      hud.inCombat ? `COMBAT ZOOM // ${hud.player.camAlt}m` : `OPEN WORLD // CAM ${hud.player.camAlt}m`,
      rcx, ry + rSize + 12 * s
    );
    ctx.restore();
  }

  // Combo Counter below radar
  if (hud.combo >= 2) {
    const pulse = 1 + Math.min(0.24, hud.comboT * 0.08);
    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = `italic 900 ${Math.round(28 * s * pulse)}px "DIN Alternate", monospace`;
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = 'rgba(6, 10, 16, 0.92)';
    const txt = `${hud.combo} HITS!`;
    ctx.strokeText(txt, w - 18 * s, 214 * s);
    ctx.fillStyle = hud.combo >= 15 ? '#64efff' : '#ffe45e';
    ctx.fillText(txt, w - 18 * s, 214 * s);
    ctx.restore();
  }

  // 8. CENTER-BOTTOM PROMPTS (Base Safe Zone [E] Hangar Prompt OR Flee Disengage Progress Bar!)
  if (hud.inCombat && hud.engagement && hud.engagement.fleeRatio > 0.02) {
    const bw = 270 * s, bh = 28 * s;
    const bx = (w - bw) * 0.5, by = h - 106 * s;
    ctx.save();
    chamferRect(ctx, bx, by, bw, bh, 7 * s);
    ctx.fillStyle = 'rgba(18, 12, 6, 0.86)';
    ctx.fill();
    ctx.strokeStyle = '#ffbe42'; ctx.lineWidth = 1.5 * s; ctx.stroke();
    ctx.fillStyle = '#ffbe42';
    ctx.fillRect(bx + 6 * s, by + bh - 6 * s, (bw - 12 * s) * hud.engagement.fleeRatio, 3.5 * s);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(11 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = '#ffe680';
    ctx.fillText(`脱离交战圈中... ${Math.round(hud.engagement.fleeRatio * 100)}%`, w * 0.5, by + 14 * s);
    ctx.restore();
  } else if (hud.inPlayerBaseSafe && !hud.inCombat) {
    const bw = 340 * s, bh = 32 * s;
    const bx = (w - bw) * 0.5, by = h - 98 * s;
    ctx.save();
    chamferRect(ctx, bx, by, bw, bh, 8 * s);
    ctx.fillStyle = 'rgba(6, 20, 32, 0.86)';
    ctx.fill();
    ctx.strokeStyle = '#64efff'; ctx.lineWidth = 1.5 * s; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(12 * s)}px "DIN Alternate", "PingFang SC", monospace`;
    ctx.fillStyle = '#e6fbff';
    ctx.fillText('按 [E] 进入个人基地 · 机甲工坊 / 基地防卫', w * 0.5, by + 20 * s);
    ctx.restore();
  }

  // 9. BOTTOM-RIGHT: Signature Circular HP/Boost + Vector Skill Slots + Segmented Ammo Ticks
  {
    const baseX = w - 322 * s;
    const baseY = h - 94 * s;
    const cx = baseX + 34 * s, cy = baseY + 38 * s, rad = 30 * s;

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 12, 20, 0.76)'; ctx.fill();
    ctx.lineWidth = 5 * s; ctx.strokeStyle = 'rgba(65, 95, 115, 0.42)'; ctx.stroke();

    const hpPct = Math.max(0, hud.player.hp / Math.max(1, hud.player.maxHp));
    ctx.beginPath(); ctx.arc(cx, cy, rad, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpPct);
    ctx.strokeStyle = hpPct > 0.35 ? '#64efff' : '#ff4d42';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 9 * s; ctx.stroke();

    ctx.shadowBlur = 0;
    const bPct = Math.max(0, hud.player.boost / Math.max(1, hud.player.maxBoost));
    ctx.beginPath(); ctx.arc(cx, cy, rad - 8 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * bPct);
    ctx.lineWidth = 3.5 * s; ctx.strokeStyle = '#ffbe42'; ctx.stroke();

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `italic 900 ${Math.round(19 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = '#e6f9ff';
    ctx.fillText(String(Math.ceil(hpPct * 100)), cx, cy + 1 * s);
    ctx.font = `800 ${Math.round(8.5 * s)}px monospace`;
    ctx.fillStyle = 'rgba(145, 215, 240, 0.78)';
    ctx.fillText('HP / BOOST', cx, cy + rad + 12 * s);
    ctx.restore();

    const drawIconSlot = (x, y, cw, ch, keyTxt, iconKind, ratio, accent, locked = false) => {
      const ready = !locked && ratio >= 0.999;
      ctx.save();
      chamferRect(ctx, x, y, cw, ch, 6 * s);
      ctx.fillStyle = locked ? 'rgba(10, 12, 16, 0.58)' : ready ? 'rgba(14, 38, 52, 0.84)' : 'rgba(8, 14, 22, 0.72)';
      ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(90, 100, 112, 0.32)' : ready ? accent : 'rgba(100, 145, 170, 0.42)';
      ctx.lineWidth = (ready ? 1.8 : 1.0) * s; ctx.stroke();
      if (!locked) {
        ctx.fillStyle = ready ? accent : 'rgba(110, 165, 195, 0.45)';
        ctx.fillRect(x + 3 * s, y + ch - 4 * s, (cw - 6 * s) * Math.min(1, Math.max(0, ratio)), 2.5 * s);
      }
      drawSkillSilhouette(ctx, iconKind, x + cw * 0.54, y + ch * 0.46, 1.1 * s, locked ? 'rgba(120, 132, 145, 0.35)' : ready ? accent : 'rgba(155, 185, 205, 0.55)');
      ctx.fillStyle = locked ? 'rgba(90, 100, 112, 0.45)' : ready ? accent : 'rgba(120, 155, 175, 0.5)';
      ctx.fillRect(x + 3 * s, y + 3 * s, 14 * s, 12 * s);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(9 * s)}px monospace`;
      ctx.fillStyle = '#050a10';
      ctx.fillText(keyTxt, x + 10 * s, y + 9.5 * s);
      if (locked) {
        ctx.textAlign = 'right'; ctx.font = `800 ${Math.round(7.8 * s)}px monospace`;
        ctx.fillStyle = 'rgba(255, 126, 94, 0.72)';
        ctx.fillText('LOCK', x + cw - 4 * s, y + ch - 8 * s);
      }
      ctx.restore();
    };

    const guardR = hud.player.guardBreakT > 0 ? 1 - hud.player.guardBreakT / 0.95 : 1;
    drawIconSlot(baseX + 74 * s, baseY + 4 * s, 72 * s, 40 * s, 'H', 'shield', guardR, hud.player.justGuardActive ? '#ffe45e' : '#64efff', !stats.canGuard);
    const bpIcon = stats.bpSkill === 'none' ? 'funnels' : stats.bpSkill;
    const funR = 1 - hud.player.funnelCd / Math.max(0.1, hud.player.funnelMaxCd);
    drawIconSlot(baseX + 152 * s, baseY + 4 * s, 74 * s, 40 * s, 'U', bpIcon, funR, '#ffbe42', stats.bpSkill === 'none');
    drawIconSlot(baseX + 232 * s, baseY + 4 * s, 72 * s, 40 * s, 'I', 'spa', hud.player.spa / 100, '#64efff', !stats.canSpa);

    const ammoX = baseX + 76 * s, ammoY = baseY + 54 * s;
    const ticks = Math.min(18, hud.player.maxAmmo);
    const activeTicks = hud.player.reloadT > 0 ? 0 : Math.ceil((hud.player.ammo / Math.max(1, hud.player.maxAmmo)) * ticks);
    for (let i = 0; i < ticks; i++) {
      ctx.fillStyle = i < activeTicks ? '#64efff' : 'rgba(80, 115, 140, 0.28)';
      ctx.fillRect(ammoX + i * 6.2 * s, ammoY, 3.8 * s, 12 * s);
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.font = `italic 900 ${Math.round(14 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = hud.player.reloadT > 0 ? '#ff9d48' : '#e4f8ff';
    ctx.fillText(
      hud.player.reloadT > 0 ? 'RELOAD...' : `${String(hud.player.ammo).padStart(2, '0')} / ${hud.player.maxAmmo}`,
      baseX + 304 * s, ammoY + 11 * s
    );
  }

  // 10. Event / Zone / Extraction Banner
  if (hud.bannerT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, hud.bannerT);
    ctx.textAlign = 'center';
    ctx.font = `italic 900 ${Math.round(28 * s)}px "DIN Alternate", "PingFang SC", monospace`;
    ctx.lineWidth = 5 * s;
    ctx.strokeStyle = 'rgba(4, 8, 14, 0.92)';
    ctx.strokeText(hud.bannerText, w * 0.5, h * 0.24);
    ctx.fillStyle = hud.bannerColor || '#64efff';
    ctx.fillText(hud.bannerText, w * 0.5, h * 0.24);
    ctx.restore();
  }

  // 11. Minimal Bottom-Left Keycap Strip
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(10 * s)}px monospace`;
  ctx.fillStyle = 'rgba(165, 205, 226, 0.72)';
  ctx.fillText(
    'WASD 巡航 · SHIFT 瞬步 · SPACE 腾空 · J 射击/蓄力 · K 近战 · H 盾反 · U 背技 · I SPA · O/TAB 切锁 · E 基地机库',
    16 * s,
    h - 13 * s
  );
}
