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

  // 3. Primary Locked Target Reticle (Crisp Orange-Amber Tactical Ring + Corner Brackets)
  if (hud.locked) {
    const lk = hud.locked;
    const r = 21 * s;
    const arm = 7 * s;
    ctx.save();
    ctx.translate(lk.x, lk.y);
    // Thin circular HP ring
    ctx.strokeStyle = 'rgba(255, 170, 72, 0.25)';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath(); ctx.arc(0, 0, r + 4 * s, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = lk.staggered ? '#ffe45e' : '#ff9038';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, lk.hpRatio));
    ctx.stroke();

    // Crisp outer brackets
    ctx.strokeStyle = 'rgba(255, 245, 232, 0.85)';
    ctx.lineWidth = 1.5 * s;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(sx * r, sy * (r - arm));
      ctx.lineTo(sx * r, sy * r);
      ctx.lineTo(sx * (r - arm), sy * r);
      ctx.stroke();
    }
    // Minimal altitude/distance tag
    ctx.font = `800 ${Math.round(9.5 * s)}px "SF Mono", "DIN Alternate", monospace`;
    ctx.fillStyle = 'rgba(255, 210, 148, 0.88)';
    ctx.textAlign = 'left';
    ctx.fillText(`${lk.dist}m${lk.alt > 2 ? ` ▲${lk.alt}m` : ''}`, r + 8 * s, -r * 0.4);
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

    // Row 3: Rapid Autocannon (`[J]  90 / 1080`)
    drawWeaponIcon(ctx, 'rifle', sx + 14 * s, baseY + 49 * s, 1.0 * s, pl.reloadT > 0 ? '#ff9d48' : '#ffffff');
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(13.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = pl.reloadT > 0 ? '#ff9d48' : '#ffffff';
    ctx.fillText(pl.reloadT > 0 ? 'RELOAD' : `${String(pl.ammo).padStart(2, '0')} / ${pl.reserveAmmo}`, rx, baseY + 51 * s);

    // Row 4: Heavy HE Cannon (`[L/F]  14 / 45`) with Video-Style Amber Bullet Pips!
    drawWeaponIcon(ctx, 'cannon', sx + 14 * s, baseY + 69 * s, 0.92 * s, '#ff9c42');
    const hePips = 10;
    const heActive = Math.ceil((pl.heAmmo / 14) * hePips);
    for (let i = 0; i < hePips; i++) {
      ctx.fillStyle = i < heActive ? '#ff9838' : 'rgba(255, 152, 56, 0.22)';
      ctx.fillRect(sx + 38 * s + i * 5.8 * s, baseY + 65 * s, 3.6 * s, 8 * s);
    }
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(12 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = '#ff9c42';
    ctx.fillText(`${String(pl.heAmmo).padStart(2, '0')} / ${pl.heReserve}`, rx, baseY + 71 * s);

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
