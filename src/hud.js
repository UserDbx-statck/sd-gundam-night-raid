// Military Mecha Cockpit Combat HUD (Matched to concept-4a-night-wasteland.jpg)
// Features 45° chamfered armor plates, crisp Canvas vector silhouettes (Shield/Funnel/Missile/SPA/Mecha),
// segmented LED Reactor EN & Bullet Ammo ticks, and World-Space Targeted Part-Break reticle!

import { SLOTS, SLOT_META, PARTS_DB, RARITY_COLORS } from './parts.js';

// Helper: draw 45-degree chamfered military plate path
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

// Helper: crisp canvas vector silhouettes for bottom-right tactical slots (like concept-4a!)
function drawSkillSilhouette(ctx, kind, cx, cy, sc, col) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'square';

  if (kind === 'shield') {
    // Hexagonal Beam Shield silhouette
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * 10, py = Math.sin(a) * 10;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.globalAlpha *= 0.22;
    ctx.fill();
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(0, 6);
    ctx.moveTo(-5, 0); ctx.lineTo(5, 0);
    ctx.stroke();
  } else if (kind === 'funnels' || kind === 'hybrid') {
    // 3 angled floating Funnels / Bit Staves!
    for (const [ox, oy, rot] of [[-7, 3, -0.45], [0, -5, 0], [7, 3, 0.45]]) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(3, 4); ctx.lineTo(0, 2); ctx.lineTo(-3, 4); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'missiles') {
    // Twin curving missile silhouettes
    for (const oy of [-4, 4]) {
      ctx.beginPath();
      ctx.moveTo(-9, oy); ctx.lineTo(5, oy); ctx.lineTo(9, oy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(5, oy - 2.5); ctx.lineTo(10, oy); ctx.lineTo(5, oy + 2.5); ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'ma_barrage') {
    // Twin MA Wing Beam Cannons!
    ctx.fillRect(-10, -6, 12, 4);
    ctx.fillRect(-10, 2, 12, 4);
    ctx.beginPath();
    ctx.moveTo(2, -4); ctx.lineTo(11, -4);
    ctx.moveTo(2, 4); ctx.lineTo(11, 4);
    ctx.stroke();
  } else if (kind === 'spa') {
    // Full Burst Mega-Beam Wing Starburst!
    ctx.beginPath();
    ctx.moveTo(-11, 0); ctx.lineTo(11, 0);
    ctx.moveTo(-8, -6); ctx.lineTo(10, -2);
    ctx.moveTo(-8, 6); ctx.lineTo(10, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Mini SD Mecha head silhouette for top-left chassis badge
function drawMiniMechaEmblem(ctx, x, y, sc, col, isScrap) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 1.6;
  // Helmet silhouette
  ctx.beginPath();
  ctx.moveTo(-7, 6); ctx.lineTo(-7, -3); ctx.lineTo(-4, -7); ctx.lineTo(4, -7); ctx.lineTo(7, -3); ctx.lineTo(7, 6);
  ctx.closePath();
  ctx.globalAlpha = 0.2;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  if (!isScrap) {
    // Iconic V-fin!
    ctx.beginPath();
    ctx.moveTo(0, -5); ctx.lineTo(-10, -11);
    ctx.moveTo(0, -5); ctx.lineTo(10, -11);
    ctx.stroke();
  }
  // Glowing visor eye slit
  ctx.fillRect(-4.5, -1.5, 9, 2.5);
  ctx.restore();
}

export function drawTacticalHud(ctx, w, h, hud) {
  ctx.clearRect(0, 0, w, h);
  if (!hud || hud.mode !== 'combat') return;

  const s = Math.min(w / 1280, h / 720);
  const stats = hud.player.stats;

  // 0. Un-locked Enemy Corner Brackets
  for (const m of hud.otherEnemyMarkers || []) {
    const r = (m.isBoss ? 22 : 16) * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 130, 88, 0.38)';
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
    ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
    ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw, 3 * s);
    ctx.fillStyle = 'rgba(255, 110, 80, 0.78)';
    ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw * Math.max(0, m.hpRatio), 3 * s);
    ctx.restore();
  }

  // 1. World-space Hard Lock-On Reticle + Targeted Part-Break Gauge
  if (hud.lockScreen) {
    const lk = hud.lockScreen;
    const snapScale = 1.0 + lk.snap * 0.65;
    const rad = (lk.isMA ? 48 : lk.isBoss ? 38 : 28) * s * snapScale;
    const col = lk.broken ? '#ffe04d' : '#ff9436';

    if (hud.playerScreen) {
      const ps = hud.playerScreen;
      const grad = ctx.createLinearGradient(ps.x, ps.y, lk.x, lk.y);
      grad.addColorStop(0, 'rgba(100, 239, 255, 0.16)');
      grad.addColorStop(0.5, 'rgba(255, 148, 54, 0.08)');
      grad.addColorStop(1, 'rgba(255, 148, 54, 0.36)');
      ctx.save();
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2 * s;
      ctx.setLineDash([5 * s, 6 * s]);
      ctx.beginPath();
      ctx.moveTo(ps.x, ps.y);
      ctx.lineTo(lk.x, lk.y);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(lk.x, lk.y);
    ctx.shadowColor = col;
    ctx.shadowBlur = 12 * s;

    // Outer HP arc
    ctx.strokeStyle = 'rgba(255, 148, 54, 0.22)';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = lk.broken ? '#ffe04d' : '#ff5842';
    ctx.beginPath();
    ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, lk.hpRatio));
    ctx.stroke();

    // Rotating tactical lock ring + cardinal ticks (matching concept-4a!)
    ctx.rotate(hud.time * 1.25);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2 * s;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI * 0.5) + 0.18;
      ctx.beginPath();
      ctx.arc(0, 0, rad, a0, a0 + 1.15);
      ctx.stroke();
    }
    ctx.rotate(-hud.time * 2.5);
    ctx.lineWidth = 1.8 * s;
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (rad - 6 * s), Math.sin(a) * (rad - 6 * s));
      ctx.lineTo(Math.cos(a) * (rad + 8 * s), Math.sin(a) * (rad + 8 * s));
      ctx.stroke();
    }
    ctx.restore();

    // Crisp angled target telemetry tag + Part-Break segmented gauge
    ctx.save();
    const tx = lk.x + rad + 12 * s;
    const ty = lk.y - rad * 0.42;
    ctx.font = `900 ${Math.round(10.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = lk.broken ? '#ffe04d' : '#ffaa58';
    ctx.textAlign = 'left';
    ctx.fillText(`${lk.name} // ${lk.dist}m`, tx, ty);

    if (lk.canTagPart) {
      ctx.font = `800 ${Math.round(9.8 * s)}px "SF Mono", monospace`;
      ctx.fillStyle = lk.breakAlreadyDone ? '#78e8a0' : '#ffe45e';
      ctx.fillText(
        lk.breakAlreadyDone ? `✓ ${lk.breakSlotCn} BROKEN [V]` : `BREAK ▶ [${lk.breakSlotCn}]  [V / 1-5]`,
        tx,
        ty + 13 * s
      );
      if (!lk.breakAlreadyDone) {
        const segs = 12;
        const filled = Math.round(Math.min(1, lk.breakRatio) * segs);
        for (let i = 0; i < segs; i++) {
          ctx.fillStyle = i < filled ? '#ffe45e' : 'rgba(18, 26, 36, 0.75)';
          ctx.fillRect(tx + i * 8.5 * s, ty + 17 * s, 6.5 * s, 4 * s);
        }
      }
    }
    if (lk.broken) {
      ctx.fillStyle = '#ffe04d';
      ctx.fillText('STAGGER BREAK!', tx, ty + 32 * s);
    }
    ctx.restore();
  }

  // 2. Floating World-Space Damage Popups
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of hud.popups) {
    ctx.globalAlpha = p.alpha;
    const fz = Math.round((p.big ? 22 : 14) * s);
    ctx.font = `italic 900 ${fz}px "DIN Alternate", "SF Mono", monospace`;
    ctx.lineWidth = Math.max(2, 3.2 * s);
    ctx.strokeStyle = 'rgba(6, 9, 14, 0.92)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();

  // 3. Around-Mech Charge Arc & Beam Shield Ring
  if (hud.chargeRatio > 0.02 && hud.playerScreen) {
    const ps = hud.playerScreen;
    ctx.save();
    ctx.translate(ps.x, ps.y);
    ctx.beginPath();
    ctx.arc(0, 0, 34 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hud.chargeRatio);
    ctx.strokeStyle = hud.chargeRatio > 0.95 ? '#ff64e2' : '#64efff';
    ctx.lineWidth = 3.2 * s;
    ctx.shadowColor = hud.chargeRatio > 0.95 ? '#ff64e2' : '#64efff';
    ctx.shadowBlur = 12 * s;
    ctx.stroke();
    ctx.restore();
  }
  if (hud.player.guarding && hud.playerScreen) {
    const ps = hud.playerScreen;
    const isJG = hud.player.justGuardActive;
    ctx.save();
    ctx.translate(ps.x, ps.y);
    ctx.beginPath();
    ctx.arc(0, 0, (isJG ? 38 : 33) * s, 0, Math.PI * 2);
    ctx.strokeStyle = isJG ? '#ffe658' : '#64efff';
    ctx.lineWidth = (isJG ? 3.5 : 2.2) * s;
    ctx.shadowColor = isJG ? '#ffe658' : '#64efff';
    ctx.shadowBlur = 14 * s;
    ctx.stroke();
    ctx.font = `italic 900 ${Math.round(10 * s)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = isJG ? '#ffe658' : '#7ef6ff';
    ctx.fillText(isJG ? 'JUST GUARD!' : 'SHIELD', 0, -42 * s);
    ctx.restore();
  }

  // 4. Top-Left 45°-Chamfered Military Chassis Strip + Mini Mecha Emblem + Segmented LED EN Gauge!
  {
    const x = 16 * s, y = 14 * s, bw = 248 * s, bh = 54 * s;
    ctx.save();
    chamferRect(ctx, x, y, bw, bh, 10 * s);
    ctx.fillStyle = 'rgba(6, 12, 20, 0.78)';
    ctx.fill();
    ctx.strokeStyle = stats.overloaded ? 'rgba(255, 86, 64, 0.9)' : 'rgba(100, 239, 255, 0.42)';
    ctx.lineWidth = 1.3 * s;
    ctx.stroke();

    // Left accent stripe
    ctx.fillStyle = stats.overloaded ? '#ff5640' : stats.nonScrapCount === 0 ? '#ffbe42' : '#64efff';
    ctx.fillRect(x, y + 10 * s, 3 * s, bh - 10 * s);

    // Mini Mecha Head Silhouette Emblem!
    drawMiniMechaEmblem(ctx, x + 22 * s, y + 27 * s, 1.05 * s, stats.nonScrapCount === 0 ? '#ffbe42' : '#64efff', stats.nonScrapCount === 0);

    const tx = x + 42 * s;
    ctx.textAlign = 'left';
    ctx.font = `italic 900 ${Math.round(11 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = stats.nonScrapCount === 0 ? '#ffbe42' : '#e4f8ff';
    ctx.fillText(stats.nonScrapCount === 0 ? 'SCRAP-00' : `CUSTOM // ${stats.nonScrapCount}/5`, tx, y + 14 * s);

    // Energy Core crystal counter
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(11 * s)}px monospace`;
    ctx.fillStyle = '#ffe45e';
    ctx.fillText(`◆ ${hud.energyCores}`, x + bw - 10 * s, y + 14 * s);

    // Segmented LED EN Gauge
    const enSegs = 16;
    const enFilled = Math.min(enSegs, Math.round((stats.enUsed / Math.max(1, stats.enCap)) * enSegs));
    const segW = 6.2 * s;
    for (let i = 0; i < enSegs; i++) {
      ctx.fillStyle = i >= enFilled
        ? 'rgba(70, 105, 130, 0.25)'
        : stats.overloaded ? '#ff5640' : i >= 13 ? '#ffbe42' : '#64efff';
      ctx.fillRect(tx + i * (segW + 1.8 * s), y + 20 * s, segW, 5 * s);
    }
    ctx.textAlign = 'right';
    ctx.font = `800 ${Math.round(8.5 * s)}px monospace`;
    ctx.fillStyle = stats.overloaded ? '#ff6b4a' : '#8ec4de';
    ctx.fillText(stats.overloaded ? 'OVERLOAD!' : `${stats.enUsed}/${stats.enCap}EN`, x + bw - 10 * s, y + 25.5 * s);

    // 5 Skewed Slot Hardware Pips (`头 臂 腿 背 武`)
    const pillW = 36 * s;
    SLOTS.forEach((slot, i) => {
      const px = tx + i * (pillW + 3.5 * s);
      const py = y + 34 * s;
      const entry = hud.player.equipped[slot];
      const part = PARTS_DB[entry.id];
      const rCol = RARITY_COLORS[part.rarity];
      chamferRect(ctx, px, py, pillW, 14 * s, 3 * s);
      ctx.fillStyle = part.rarity === 0 ? 'rgba(20, 26, 34, 0.72)' : 'rgba(14, 34, 48, 0.88)';
      ctx.fill();
      ctx.strokeStyle = rCol;
      ctx.lineWidth = 1 * s;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(8.5 * s)}px monospace`;
      ctx.fillStyle = rCol;
      ctx.fillText(`${SLOT_META[slot].cn[0]}${entry.tier > 0 ? '+' + entry.tier : ''}`, px + pillW * 0.5, py + 10 * s);
    });
    ctx.restore();
  }

  // 5. Top-Center 45°-Chamfered Boss / MA HP + Stagger + Wing Pod Bar
  if (hud.boss) {
    const isMA = hud.boss.isMA;
    const bw = Math.min(w * 0.34, (isMA ? 420 : 350) * s);
    const bh = (isMA ? 52 : 36) * s;
    const bx = (w - bw) * 0.5;
    const by = 14 * s;

    ctx.save();
    chamferRect(ctx, bx, by, bw, bh, 10 * s);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.80)';
    ctx.fill();
    ctx.strokeStyle = hud.boss.brokenT > 0 ? 'rgba(255, 224, 72, 0.92)' : isMA && hud.boss.phase === 2 ? 'rgba(255, 96, 52, 0.9)' : 'rgba(235, 92, 74, 0.52)';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `italic 900 ${Math.round(10.5 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = hud.boss.brokenT > 0 ? '#ffe04d' : isMA ? '#ff9c68' : '#ff8a78';
    const phaseTag = isMA ? (hud.boss.phase === 2 ? 'PHASE 2 OVERDRIVE' : 'COLOSSAL MA') : `SECTOR 0${hud.wave}`;
    ctx.fillText(
      hud.boss.brokenT > 0 ? `${hud.boss.name} // STAGGER BREAK x1.7` : `${hud.boss.name} // ${phaseTag}`,
      bx + 12 * s,
      by + 12 * s
    );

    const barX = bx + 12 * s, barW = bw - 24 * s;
    ctx.fillStyle = 'rgba(42, 18, 20, 0.88)';
    ctx.fillRect(barX, by + 18 * s, barW, 7 * s);
    ctx.fillStyle = isMA && hud.boss.phase === 2 ? '#ff5828' : '#eb443b';
    ctx.fillRect(barX, by + 18 * s, barW * Math.max(0, hud.boss.hp / hud.boss.maxHp), 7 * s);

    ctx.fillStyle = 'rgba(38, 30, 16, 0.88)';
    ctx.fillRect(barX, by + 27.5 * s, barW, 3.8 * s);
    ctx.fillStyle = hud.boss.brokenT > 0 ? '#64efff' : '#f5be3d';
    const stR = hud.boss.brokenT > 0 ? hud.boss.brokenT / (hud.boss.brokenMax || 5.0) : hud.boss.stagger / Math.max(1, hud.boss.maxStagger);
    ctx.fillRect(barX, by + 27.5 * s, barW * Math.min(1, Math.max(0, stR)), 3.8 * s);

    if (isMA) {
      const subW = (barW - 14 * s) * 0.5;
      const drawPod = (px, label, alive, ratio) => {
        ctx.font = `800 ${Math.round(8.8 * s)}px monospace`;
        ctx.fillStyle = alive ? 'rgba(255, 195, 130, 0.92)' : 'rgba(130, 145, 160, 0.5)';
        ctx.fillText(alive ? label : `${label} [BROKEN]`, px, by + 41.5 * s);
        ctx.fillStyle = 'rgba(30, 22, 24, 0.85)';
        ctx.fillRect(px, by + 44.5 * s, subW, 3.5 * s);
        if (alive) {
          ctx.fillStyle = '#ff9838';
          ctx.fillRect(px, by + 44.5 * s, subW * Math.max(0, ratio), 3.5 * s);
        }
      };
      drawPod(barX, 'L-WING POD', hud.boss.podLAlive, hud.boss.podLRatio);
      drawPod(barX + subW + 14 * s, 'R-WING POD', hud.boss.podRAlive, hud.boss.podRRatio);
    }
    ctx.restore();
  }

  // 6. Top-Right Telemetry & Kinetic Italic Combo Counter
  ctx.textAlign = 'right';
  ctx.font = `800 ${Math.round(10.5 * s)}px "DIN Alternate", monospace`;
  ctx.fillStyle = 'rgba(175, 215, 235, 0.78)';
  ctx.fillText(`S0${hud.wave} // K${String(hud.kills).padStart(2, '0')} // ALT ${hud.player.altitude}m // ${hud.pixelateMode ? 'HD-2D' : 'HD-3D'}`, w - 18 * s, 26 * s);

  if (hud.combo >= 2) {
    const pulse = 1 + Math.min(0.24, hud.comboT * 0.08);
    ctx.save();
    ctx.font = `italic 900 ${Math.round(30 * s * pulse)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = 'rgba(6, 10, 16, 0.92)';
    const txt = `${hud.combo} HITS!`;
    ctx.strokeText(txt, w - 20 * s, 64 * s);
    ctx.fillStyle = hud.combo >= 15 ? '#64efff' : '#ffe45e';
    ctx.fillText(txt, w - 20 * s, 64 * s);
    ctx.restore();
  }

  // 7. Bottom-Right Signature Concept-4a Mecha Cluster (Circular HP/Boost + Vector Icon Skill Slots + Segmented Ammo Ticks!)
  {
    const baseX = w - 322 * s;
    const baseY = h - 94 * s;
    const cx = baseX + 34 * s;
    const cy = baseY + 38 * s;
    const rad = 30 * s;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 12, 20, 0.74)';
    ctx.fill();
    ctx.lineWidth = 5 * s;
    ctx.strokeStyle = 'rgba(65, 95, 115, 0.42)';
    ctx.stroke();

    const hpPct = Math.max(0, hud.player.hp / hud.player.maxHp);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpPct);
    ctx.strokeStyle = hpPct > 0.35 ? '#64efff' : '#ff4d42';
    ctx.shadowColor = hpPct > 0.35 ? '#64efff' : '#ff4d42';
    ctx.shadowBlur = 9 * s;
    ctx.stroke();

    ctx.shadowBlur = 0;
    const bPct = Math.max(0, hud.player.boost / hud.player.maxBoost);
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 8 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * bPct);
    ctx.lineWidth = 3.5 * s;
    ctx.strokeStyle = stats.overloaded ? '#ff5640' : '#ffbe42';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 900 ${Math.round(19 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = '#e6f9ff';
    ctx.fillText(String(Math.ceil(hpPct * 100)), cx, cy + 1 * s);
    ctx.font = `800 ${Math.round(8.5 * s)}px monospace`;
    ctx.fillStyle = 'rgba(145, 215, 240, 0.78)';
    ctx.fillText('HP / BOOST', cx, cy + rad + 12 * s);
    ctx.restore();

    // Chamfered Vector-Icon Tactical Skill Slots (like concept-4a!)
    const drawIconSlot = (x, y, cw, ch, keyTxt, iconKind, ratio, accent, locked = false) => {
      const ready = !locked && ratio >= 0.999;
      ctx.save();
      chamferRect(ctx, x, y, cw, ch, 6 * s);
      ctx.fillStyle = locked ? 'rgba(10, 12, 16, 0.58)' : ready ? 'rgba(14, 38, 52, 0.84)' : 'rgba(8, 14, 22, 0.72)';
      ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(90, 100, 112, 0.32)' : ready ? accent : 'rgba(100, 145, 170, 0.42)';
      ctx.lineWidth = (ready ? 1.8 : 1.0) * s;
      ctx.stroke();

      // Cooldown fill bar at bottom
      if (!locked) {
        ctx.fillStyle = ready ? accent : 'rgba(110, 165, 195, 0.45)';
        ctx.fillRect(x + 3 * s, y + ch - 4 * s, (cw - 6 * s) * Math.min(1, Math.max(0, ratio)), 2.5 * s);
      }

      // Vector Silhouette Icon centered!
      drawSkillSilhouette(
        ctx,
        iconKind,
        x + cw * 0.54,
        y + ch * 0.46,
        1.1 * s,
        locked ? 'rgba(120, 132, 145, 0.35)' : ready ? accent : 'rgba(155, 185, 205, 0.55)'
      );

      // Tiny keycap badge in top-left corner
      ctx.fillStyle = locked ? 'rgba(90, 100, 112, 0.45)' : ready ? accent : 'rgba(120, 155, 175, 0.5)';
      ctx.fillRect(x + 3 * s, y + 3 * s, 14 * s, 12 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(9 * s)}px monospace`;
      ctx.fillStyle = '#050a10';
      ctx.fillText(keyTxt, x + 10 * s, y + 9.5 * s);

      if (locked) {
        ctx.textAlign = 'right';
        ctx.font = `800 ${Math.round(7.8 * s)}px monospace`;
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

    // Segmented Glowing Vertical Bullet Ticks + Ammo Counter (Signature concept-4a detail!)
    const ammoX = baseX + 76 * s;
    const ammoY = baseY + 54 * s;
    const ticks = Math.min(18, hud.player.maxAmmo);
    const activeTicks = hud.player.reloadT > 0 ? 0 : Math.ceil((hud.player.ammo / Math.max(1, hud.player.maxAmmo)) * ticks);
    for (let i = 0; i < ticks; i++) {
      ctx.fillStyle = i < activeTicks ? '#64efff' : 'rgba(80, 115, 140, 0.28)';
      ctx.fillRect(ammoX + i * 6.2 * s, ammoY, 3.8 * s, 12 * s);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `italic 900 ${Math.round(14 * s)}px "DIN Alternate", monospace`;
    ctx.fillStyle = hud.player.reloadT > 0 ? '#ff9d48' : '#e4f8ff';
    ctx.fillText(
      hud.player.reloadT > 0 ? 'RELOAD...' : `${String(hud.player.ammo).padStart(2, '0')} / ${hud.player.maxAmmo}`,
      baseX + 304 * s,
      ammoY + 11 * s
    );
  }

  // 8. Sector Banner (Kinetic Italic Stencil!)
  if (hud.waveBannerT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, hud.waveBannerT);
    ctx.textAlign = 'center';
    ctx.font = `italic 900 ${Math.round(32 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.lineWidth = 5 * s;
    ctx.strokeStyle = 'rgba(4, 8, 14, 0.92)';
    const txt = hud.waveBannerText || `SECTOR 0${hud.wave}`;
    ctx.strokeText(txt, w * 0.5, h * 0.27);
    ctx.fillStyle = txt.includes('MA-09') || txt.includes('绯红') ? '#ff7a48' : '#e6f9ff';
    ctx.fillText(txt, w * 0.5, h * 0.27);
    ctx.restore();
  }

  // 9. Minimal Bottom-Left Keycap Telemetry Strip
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(10 * s)}px monospace`;
  ctx.fillStyle = 'rgba(165, 205, 226, 0.68)';
  ctx.fillText(
    'WASD 移动 · J 射击/蓄力 · K 近战 · SHIFT 瞬步 · SPACE 腾空 · H 盾反 · U 背技 · O/TAB 切锁 · V/1-5 拆件 · B 巨型MA',
    16 * s,
    h - 13 * s
  );
}
