// Video-Matched Minimal Hardcore Military HUD (95% Naked Night-Battlefield Screen!)
// Pure vector silhouettes: Circular Armor/Heat Gauge + Real-Time Altitude Meter + 4-Weapon AC6 Telemetry + Micro Target Brackets

function drawWeaponIcon(ctx, kind, x, y, sc, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.4;
  if (kind === 'rifle') {
    ctx.beginPath();
    ctx.moveTo(-14, -2); ctx.lineTo(10, -2); ctx.lineTo(15, 0); ctx.lineTo(15, 2);
    ctx.lineTo(4, 2); ctx.lineTo(2, 6); ctx.lineTo(-2, 6); ctx.lineTo(-1, 2);
    ctx.lineTo(-10, 2); ctx.lineTo(-14, 5); ctx.closePath();
    ctx.fill();
  } else if (kind === 'cannon') {
    ctx.fillRect(-13, -3.5, 22, 5.5);
    ctx.fillRect(9, -4.5, 5, 7.5);
    ctx.fillRect(-11, 2, 6, 4);
  } else if (kind === 'missile') {
    for (const oy of [-3, 2.5]) {
      ctx.beginPath();
      ctx.moveTo(-10, oy); ctx.lineTo(6, oy); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(5, oy - 2); ctx.lineTo(10, oy); ctx.lineTo(5, oy + 2); ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'drone') {
    ctx.beginPath();
    ctx.moveTo(0, -5); ctx.lineTo(6, 0); ctx.lineTo(0, 5); ctx.lineTo(-6, 0); ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawCombatDemoHud(ctx, w, h, hud) {
  ctx.clearRect(0, 0, w, h);
  if (!hud) return;
  const s = Math.min(w / 1280, h / 720);

  // 1. Subtle Allied Wingman Chevrons
  for (const a of hud.allyMarkers || []) {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 225, 255, 0.55)';
    ctx.lineWidth = 1.4 * s;
    const r = 13 * s;
    ctx.beginPath();
    ctx.moveTo(a.x - 5 * s, a.y - r - 6 * s);
    ctx.lineTo(a.x, a.y - r - 1 * s);
    ctx.lineTo(a.x + 5 * s, a.y - r - 6 * s);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Un-locked Enemy Micro Corner Brackets (Video 00:06-00:18 style!)
  for (const e of hud.enemyMarkers || []) {
    const r = 17 * s;
    const arm = 5 * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 240, 245, 0.45)';
    ctx.lineWidth = 1.2 * s;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(e.x + sx * r, e.y + sy * (r - arm));
      ctx.lineTo(e.x + sx * r, e.y + sy * r);
      ctx.lineTo(e.x + sx * (r - arm), e.y + sy * r);
      ctx.stroke();
    }
    // Tiny arc HP hugger
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 3 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, e.hpRatio));
    ctx.strokeStyle = 'rgba(255, 118, 64, 0.72)';
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Primary Locked Target Reticle (Crisp Orange-Amber HP Ring + Inner Golden STAGGER Ring + Execution Callout!)
  if (hud.locked) {
    const lk = hud.locked;
    const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * 18);
    const r = (lk.staggered ? 24 + pulse * 2.5 : 21) * s;
    const arm = 7 * s;
    ctx.save();
    ctx.translate(lk.x, lk.y);

    // Outer circular HP ring
    ctx.strokeStyle = 'rgba(255, 170, 72, 0.24)';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath(); ctx.arc(0, 0, r + 4 * s, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = lk.staggered ? '#ffe45e' : '#ff9038';
    ctx.lineWidth = 2.3 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, lk.hpRatio));
    ctx.stroke();

    // Inner Golden STAGGER / ACS Overload Ring (fills up as ranged/melee hits land; drains during execution window!)
    const stag = Math.max(0, Math.min(1, lk.staggerRatio || 0));
    if (stag > 0.01 || lk.staggered) {
      ctx.strokeStyle = 'rgba(255, 224, 90, 0.20)';
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath(); ctx.arc(0, 0, r - 3.5 * s, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = lk.staggered ? (pulse > 0.45 ? '#fff28a' : '#ff9b24') : '#ffd54a';
      ctx.lineWidth = (lk.staggered ? 3.2 : 2.4) * s;
      ctx.beginPath();
      ctx.arc(0, 0, r - 3.5 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * stag);
      ctx.stroke();
    }

    // Crisp outer brackets
    ctx.strokeStyle = lk.staggered ? '#ffe866' : 'rgba(255, 245, 232, 0.85)';
    ctx.lineWidth = (lk.staggered ? 2.0 : 1.5) * s;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(sx * r, sy * (r - arm));
      ctx.lineTo(sx * r, sy * r);
      ctx.lineTo(sx * (r - arm), sy * r);
      ctx.stroke();
    }
    // Minimal altitude/distance tag
    ctx.font = `800 ${Math.round(9.5 * s)}px "SF Mono", "DIN Alternate", monospace`;
    ctx.fillStyle = lk.staggered ? '#ffe866' : 'rgba(255, 210, 148, 0.88)';
    ctx.textAlign = 'left';
    ctx.fillText(`${lk.dist}m${lk.alt > 2 ? ` ▲${lk.alt}m` : ''}`, r + 8 * s, -r * 0.4);

    // Execution Prompt Pill directly below broken target!
    if (lk.staggered) {
      const txt = lk.canExecute
        ? `⚡ [K] 破防处决 (${lk.staggerTimeLeft.toFixed(1)}s)`
        : `⚡ STAGGER 靠近 [K] 处决 (${lk.staggerTimeLeft.toFixed(1)}s)`;
      ctx.font = `900 ${Math.round(11 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      const tw = ctx.measureText(txt).width + 14 * s;
      const py = r + 14 * s;
      ctx.fillStyle = lk.canExecute ? 'rgba(130, 42, 10, 0.90)' : 'rgba(34, 24, 8, 0.84)';
      ctx.fillRect(-tw * 0.5, py - 9 * s, tw, 18 * s);
      ctx.strokeStyle = lk.canExecute ? '#ffe45e' : 'rgba(255, 212, 84, 0.72)';
      ctx.lineWidth = 1.4 * s;
      ctx.strokeRect(-tw * 0.5, py - 9 * s, tw, 18 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = lk.canExecute ? '#fff6a8' : '#ffd86b';
      ctx.fillText(txt, 0, py);
    }
    ctx.restore();
  }

  // 3.5 Slim Minimalist Top Boss Bar (HP + ACS/STAGGER Bar + Execution Window Banner)
  if (hud.boss) {
    const b = hud.boss;
    const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * 16);
    const bw = Math.min(360 * s, w * 0.36);
    const bx = (w - bw) * 0.5;
    const by = 16 * s;
    ctx.save();
    // Subtle dark backing gradient
    ctx.fillStyle = 'rgba(7, 10, 16, 0.58)';
    ctx.fillRect(bx - 10 * s, by - 6 * s, bw + 20 * s, (b.staggered ? 48 : 34) * s);

    ctx.font = `900 ${Math.round(10 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = b.staggered ? '#ffe45e' : '#ff8c78';
    ctx.fillText(`${b.name} // 赤曜领主`, bx, by + 5 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(235, 244, 252, 0.85)';
    ctx.fillText(`${b.hp} / ${b.maxHp}`, bx + bw, by + 5 * s);

    // Slim Boss HP Bar
    const hpY = by + 11 * s;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(bx, hpY, bw, 5.5 * s);
    ctx.fillStyle = b.staggered ? '#ffbe42' : '#e63946';
    ctx.fillRect(bx, hpY, bw * Math.max(0, Math.min(1, b.hpRatio)), 5.5 * s);

    // Slim Boss STAGGER / ACS Overload Bar directly below HP
    const stY = hpY + 8.5 * s;
    ctx.fillStyle = 'rgba(255, 224, 90, 0.16)';
    ctx.fillRect(bx, stY, bw, 4.2 * s);
    ctx.fillStyle = b.staggered ? (pulse > 0.45 ? '#fff28c' : '#ff9824') : '#ffd23f';
    ctx.fillRect(bx, stY, bw * Math.max(0, Math.min(1, b.staggerRatio)), 4.2 * s);

    if (b.staggered) {
      ctx.font = `900 ${Math.round(10.5 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = b.canExecute ? '#fff49c' : '#ffd258';
      ctx.fillText(
        b.canExecute
          ? `⚡ BOSS 破防瘫痪！立即按 [K] 发动处决斩 (${b.staggerTimeLeft.toFixed(1)}s) ⚡`
          : `⚡ BOSS STAGGER! 贴近 17m 内按 [K] 处决 (${b.staggerTimeLeft.toFixed(1)}s)`,
        w * 0.5, stY + 16 * s
      );
    }
    ctx.restore();
  }

  // 4. Floating Hit Sparks / EMP / Kill Callouts (Ultra subtle & crisp)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of hud.popups || []) {
    ctx.globalAlpha = p.alpha;
    ctx.font = `italic 900 ${Math.round((p.big ? 17 : 11.5) * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.lineWidth = 2.6 * s;
    ctx.strokeStyle = 'rgba(6, 8, 12, 0.88)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();

  // 5. BOTTOM-RIGHT VIDEO-STYLE COMPACT MILITARY INSTRUMENT CLUSTER!
  if (hud.player) {
    const pl = hud.player;
    const baseX = w - 278 * s;
    const baseY = h - 98 * s;
    const cx = baseX + 36 * s;
    const cy = baseY + 48 * s;
    const rad = 28 * s;

    ctx.save();
    // Subtle dark vignette plate behind cluster only (no heavy borders!)
    const grd = ctx.createRadialGradient(baseX + 125 * s, baseY + 45 * s, 12 * s, baseX + 125 * s, baseY + 45 * s, 165 * s);
    grd.addColorStop(0, 'rgba(6, 9, 14, 0.56)');
    grd.addColorStop(1, 'rgba(6, 9, 14, 0.0)');
    ctx.fillStyle = grd;
    ctx.fillRect(baseX - 24 * s, baseY - 18 * s, 295 * s, 118 * s);

    // Outer segmented Boost / Thermal Arc (Red-White tactical look from video 00:00-00:18!)
    const startA = Math.PI * 0.72;
    const sweepA = Math.PI * 1.56;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath(); ctx.arc(cx, cy, rad + 8 * s, startA, startA + sweepA); ctx.stroke();

    const boostPct = Math.max(0, Math.min(1, pl.boost / Math.max(1, pl.maxBoost)));
    ctx.strokeStyle = boostPct < 0.28 ? '#ff4a38' : '#f2f6fa';
    ctx.lineWidth = 3.6 * s;
    ctx.beginPath(); ctx.arc(cx, cy, rad + 8 * s, startA, startA + sweepA * boostPct); ctx.stroke();

    // Inner Armor Percentage Ring
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 12, 18, 0.55)'; ctx.fill();
    ctx.strokeStyle = 'rgba(220, 232, 244, 0.24)';
    ctx.lineWidth = 2.2 * s; ctx.stroke();

    const hpPct = Math.max(0, Math.min(1, pl.hp / Math.max(1, pl.maxHp)));
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpPct);
    ctx.strokeStyle = hpPct > 0.35 ? '#eef5fc' : '#ff4636';
    ctx.lineWidth = 3.2 * s; ctx.stroke();

    // Big Crisp Armor Percentage Number (`94`, `88`!)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(20 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = hpPct > 0.35 ? '#ffffff' : '#ff6858';
    ctx.fillText(String(Math.ceil(hpPct * 100)), cx, cy + 1 * s);

    // EMP / Guard readiness tiny bar under circle
    const empPct = Math.max(0, Math.min(1, 1 - pl.empCd / Math.max(0.1, pl.empMaxCd)));
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(cx - 20 * s, cy + rad + 12 * s, 40 * s, 2.5 * s);
    ctx.fillStyle = empPct >= 0.99 ? '#7ef4ff' : '#ff9442';
    ctx.fillRect(cx - 20 * s, cy + rad + 12 * s, 40 * s * empPct, 2.5 * s);

    // RIGHT STACK: Altitude + 4-Weapon Minimal White/Amber Telemetry (Exact video layout!)
    const sx = baseX + 86 * s;
    const rx = baseX + 258 * s;

    // Row 1: Altitude Meter (`▲ 12m`) + Drone Energy Bar (`40`)
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(10.5 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = pl.alt >= 4 ? '#7ef4ff' : 'rgba(225, 238, 248, 0.85)';
    ctx.fillText(`▲ ${String(pl.alt).padStart(2, ' ')}m`, sx, baseY + 12 * s);

    // Segmented drone bar
    const droneSegs = 10;
    const droneFill = Math.round((pl.droneEnergy / 40) * droneSegs);
    for (let i = 0; i < droneSegs; i++) {
      ctx.fillStyle = i < droneFill ? '#eaf6ff' : 'rgba(255,255,255,0.20)';
      ctx.fillRect(sx + 54 * s + i * 7.2 * s, baseY + 7 * s, 5 * s, 6.5 * s);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = pl.droneEnergy >= 10 ? '#ffffff' : '#ff6a52';
    ctx.fillText(String(Math.floor(pl.droneEnergy)).padStart(2, '0'), rx, baseY + 12 * s);

    // Row 2: Shoulder Micro-Missiles (`[U]`)
    drawWeaponIcon(ctx, 'missile', sx + 10 * s, baseY + 29 * s, 0.88 * s, pl.missiles > 0 ? '#eef6ff' : '#7a8a98');
    const misSegs = 8;
    const misFill = Math.ceil((pl.missiles / 16) * misSegs);
    for (let i = 0; i < misSegs; i++) {
      ctx.fillStyle = i < misFill ? '#d6ecff' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(sx + 54 * s + i * 9 * s, baseY + 26 * s, 6.5 * s, 4.5 * s);
    }
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(10.5 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = pl.missiles > 0 ? '#eef6ff' : '#ff6a52';
    ctx.fillText(String(pl.missiles).padStart(2, '0'), rx, baseY + 31 * s);

    // Row 3: Rapid Autocannon (`[J]  30 / 360`) with live reload progress bar!
    drawWeaponIcon(ctx, 'rifle', sx + 14 * s, baseY + 49 * s, 1.0 * s, pl.reloadT > 0 ? '#ff9d48' : '#ffffff');
    if (pl.reloadT > 0) {
      const rPct = 1 - Math.max(0, Math.min(1, pl.reloadT / Math.max(0.1, pl.reloadDur || 1.25)));
      ctx.fillStyle = 'rgba(255, 160, 72, 0.22)';
      ctx.fillRect(sx + 38 * s, baseY + 46 * s, 66 * s, 6 * s);
      ctx.fillStyle = '#ff9d48';
      ctx.fillRect(sx + 38 * s, baseY + 46 * s, 66 * s * rPct, 6 * s);
    }
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(13.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = pl.reloadT > 0 ? '#ff9d48' : '#ffffff';
    ctx.fillText(pl.reloadT > 0 ? 'RELOAD' : `${String(pl.ammo).padStart(2, '0')} / ${pl.reserveAmmo}`, rx, baseY + 51 * s);

    // Row 4: Heavy HE Cannon (`[L/F]  4 / 24`) with Amber Shell Pips & Reload Progress!
    const maxHe = pl.maxHeAmmo || 4;
    drawWeaponIcon(ctx, 'cannon', sx + 14 * s, baseY + 69 * s, 0.92 * s, pl.heReloadT > 0 ? '#ff6b42' : '#ff9c42');
    if (pl.heReloadT > 0) {
      const hrPct = 1 - Math.max(0, Math.min(1, pl.heReloadT / Math.max(0.1, pl.heReloadDur || 1.85)));
      ctx.fillStyle = 'rgba(255, 110, 62, 0.22)';
      ctx.fillRect(sx + 38 * s, baseY + 66 * s, 66 * s, 6 * s);
      ctx.fillStyle = '#ff7638';
      ctx.fillRect(sx + 38 * s, baseY + 66 * s, 66 * s * hrPct, 6 * s);
    } else {
      const pipW = Math.min(11, 56 / maxHe);
      for (let i = 0; i < maxHe; i++) {
        ctx.fillStyle = i < pl.heAmmo ? '#ff9838' : 'rgba(255, 152, 56, 0.22)';
        ctx.fillRect(sx + 38 * s + i * (pipW + 3.5) * s, baseY + 65 * s, pipW * s, 8 * s);
      }
    }
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(12 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = pl.heReloadT > 0 ? '#ff7638' : '#ff9c42';
    ctx.fillText(pl.heReloadT > 0 ? 'LOAD' : `${String(pl.heAmmo).padStart(2, '0')} / ${pl.heReserve}`, rx, baseY + 71 * s);

    // Execution-Ready Golden Pill above bottom-right cluster when a staggered enemy is in [K] range!
    if (pl.canExecute) {
      const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * 18);
      const exTxt = '⚡ [K] 处决就绪 · 命中回满推进';
      ctx.font = `900 ${Math.round(11 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      const exW = ctx.measureText(exTxt).width + 16 * s;
      const exX = rx - exW;
      const exY = baseY - 22 * s;
      ctx.fillStyle = `rgba(145, 48, 12, ${0.78 + pulse * 0.20})`;
      ctx.fillRect(exX, exY, exW, 20 * s);
      ctx.strokeStyle = '#ffe45e';
      ctx.lineWidth = 1.4 * s;
      ctx.strokeRect(exX, exY, exW, 20 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff5a2';
      ctx.fillText(exTxt, exX + exW * 0.5, exY + 10 * s);
    }

    ctx.restore();
  }

  // 6. Optional Debug Telemetry Strip (Only shown when Minimal HUD is OFF!)
  if (hud.showTelemetry && hud.telemetry) {
    const t = hud.telemetry;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 10, 16, 0.72)';
    ctx.fillRect(14 * s, 12 * s, 450 * s, 26 * s);
    ctx.strokeStyle = 'rgba(100, 239, 255, 0.42)';
    ctx.lineWidth = 1.1 * s;
    ctx.strokeRect(14 * s, 12 * s, 450 * s, 26 * s);
    ctx.font = `800 ${Math.round(10.5 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = '#a8e6ff';
    ctx.textAlign = 'left';
    ctx.fillText(
      `FPS ${t.fps} · CAM ${t.camLabel} · AAA-VFX ${t.aaaVfx ? 'ON' : 'OFF'} · FX ${t.particles} · 残骸 ${t.wreckages} · 击毁 ${t.kills}`,
      22 * s, 29 * s
    );
    ctx.restore();
  }
}
