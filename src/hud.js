// High-Craft Translucent Tactical HUD Overlay (Inspired by the Douyin Night Mecha Video + Concept 4-A)

export function drawTacticalHud(ctx, w, h, hud) {
  ctx.clearRect(0, 0, w, h);
  const s = Math.min(w / 1280, h / 720);

  // 0. Subtle Un-locked Enemy Tactical Corner Ticks + Tiny HP Sliver (so player sees targets to switch to!)
  for (const m of hud.otherEnemyMarkers || []) {
    const r = (m.isBoss ? 22 : 16) * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 130, 88, 0.35)';
    ctx.lineWidth = 1.2 * s;
    const arm = 5 * s;
    // 4 subtle corner brackets
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(m.x + sx * r, m.y + sy * (r - arm));
      ctx.lineTo(m.x + sx * r, m.y + sy * r);
      ctx.lineTo(m.x + sx * (r - arm), m.y + sy * r);
      ctx.stroke();
    }
    // Tiny HP bar below unlocked target
    const bw = 24 * s;
    ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
    ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw, 3 * s);
    ctx.fillStyle = 'rgba(255, 110, 80, 0.72)';
    ctx.fillRect(m.x - bw * 0.5, m.y + r + 4 * s, bw * Math.max(0, m.hpRatio), 3 * s);
    ctx.restore();
  }

  // 1. World-space Hard Lock-On System: Subtle Tactical Tether + Snappy Rotating Orange Reticle + Target HP Arc!
  if (hud.lockScreen) {
    const lk = hud.lockScreen;
    const snapScale = 1.0 + lk.snap * 0.65;
    const rad = (lk.isBoss ? 38 : 28) * s * snapScale;
    const col = lk.broken ? '#ffe04d' : '#ff9436';

    // Subtle fading tactical lock-on tether line from Gundam to locked target!
    if (hud.playerScreen) {
      const ps = hud.playerScreen;
      const grad = ctx.createLinearGradient(ps.x, ps.y, lk.x, lk.y);
      grad.addColorStop(0, 'rgba(110, 240, 255, 0.16)');
      grad.addColorStop(0.5, 'rgba(255, 148, 54, 0.08)');
      grad.addColorStop(1, 'rgba(255, 148, 54, 0.34)');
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

    // Target mini HP arc around outer rim of reticle
    ctx.strokeStyle = 'rgba(255, 148, 54, 0.22)';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = lk.broken ? '#ffe04d' : '#ff5842';
    ctx.beginPath();
    ctx.arc(0, 0, rad + 5 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, lk.hpRatio));
    ctx.stroke();

    // Outer broken rotating tactical ring
    ctx.rotate(hud.time * 1.25);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2 * s;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI * 0.5) + 0.18;
      const a1 = a0 + 1.15;
      ctx.beginPath();
      ctx.arc(0, 0, rad, a0, a1);
      ctx.stroke();
    }
    // Inner counter-rotating corner ticks
    ctx.rotate(-hud.time * 2.5);
    ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (rad - 6 * s), Math.sin(a) * (rad - 6 * s));
      ctx.lineTo(Math.cos(a) * (rad + 8 * s), Math.sin(a) * (rad + 8 * s));
      ctx.stroke();
    }
    ctx.restore();

    // Crisp target tag & rangefinder readout ("LOCK · CRIMSON ACE · 34m")
    ctx.save();
    ctx.font = `800 ${Math.round(10.5 * s)}px "SF Mono", "Courier New", monospace`;
    ctx.fillStyle = lk.broken ? '#ffe04d' : '#ffaa58';
    ctx.textAlign = 'left';
    ctx.fillText(`LOCK · ${lk.name}`, lk.x + rad + 10 * s, lk.y - rad * 0.45);
    ctx.font = `700 ${Math.round(10 * s)}px "SF Mono", "Courier New", monospace`;
    ctx.fillStyle = 'rgba(255, 200, 145, 0.88)';
    ctx.fillText(`${lk.dist}m  [O/Tab 切锁]`, lk.x + rad + 10 * s, lk.y - rad * 0.45 + 13 * s);
    if (lk.broken) {
      ctx.fillStyle = '#ffe04d';
      ctx.fillText('STAGGER BREAK!', lk.x + rad + 10 * s, lk.y - rad * 0.45 + 26 * s);
    }
    ctx.restore();
  }

  // 2. Floating World-Space Damage Popups & Status Callouts
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of hud.popups) {
    ctx.globalAlpha = p.alpha;
    const fz = Math.round((p.big ? 21 : 14) * s);
    ctx.font = `900 ${fz}px "SF Mono", "Courier New", monospace`;
    ctx.lineWidth = Math.max(2, 3.2 * s);
    ctx.strokeStyle = 'rgba(6, 9, 14, 0.9)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();

  // 3. Mega-Beam Charge Arc right around the Player Gundam (no mouse cursor needed!)
  if (hud.chargeRatio > 0.02 && hud.playerScreen) {
    const ps = hud.playerScreen;
    ctx.save();
    ctx.translate(ps.x, ps.y);
    ctx.beginPath();
    ctx.arc(0, 0, 34 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hud.chargeRatio);
    ctx.strokeStyle = hud.chargeRatio > 0.95 ? '#ff64e2' : '#70f0ff';
    ctx.lineWidth = 3.2 * s;
    ctx.shadowColor = hud.chargeRatio > 0.95 ? '#ff64e2' : '#70f0ff';
    ctx.shadowBlur = 12 * s;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Top-Left Minimal Squad Status Strip
  const drawSquadBar = (x, y, tag, name, ratio, barCol, tagCol) => {
    const bw = 148 * s, bh = 22 * s;
    ctx.fillStyle = 'rgba(10, 15, 22, 0.62)';
    ctx.strokeStyle = 'rgba(130, 185, 220, 0.32)';
    ctx.lineWidth = 1 * s;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeRect(x, y, bw, bh);

    ctx.fillStyle = tagCol;
    ctx.fillRect(x + 3 * s, y + 3 * s, 22 * s, bh - 6 * s);
    ctx.fillStyle = '#080c12';
    ctx.font = `900 ${Math.round(11 * s)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, x + 14 * s, y + bh * 0.52);

    ctx.fillStyle = 'rgba(200, 225, 240, 0.78)';
    ctx.font = `700 ${Math.round(9.5 * s)}px monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(name, x + 31 * s, y + 7.5 * s);

    const bx = x + 31 * s, by = y + 13.5 * s, barW = bw - 37 * s, barH = 4.5 * s;
    ctx.fillStyle = 'rgba(28, 38, 52, 0.85)';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = barCol;
    ctx.fillRect(bx, by, Math.max(0, barW * Math.max(0, ratio)), barH);
  };

  drawSquadBar(20 * s, 18 * s, '01', 'RX-F GUNDAM', hud.player.hp / hud.player.maxHp, '#66efb0', '#6ef2ff');
  if (hud.allies[0]) {
    const a = hud.allies[0];
    drawSquadBar(20 * s, 46 * s, '02', 'RED WING ALLY', a.alive ? a.hp / a.maxHp : 0, a.alive ? '#ffaa44' : '#554444', '#ee4a42');
  }

  // 5. Top-Center Slim Boss HP + Amber Stagger/BREAK Gauge
  if (hud.boss) {
    const bw = 380 * s;
    const bx = (w - bw) * 0.5;
    const by = 18 * s;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.68)';
    ctx.strokeStyle = hud.boss.brokenT > 0 ? 'rgba(255, 224, 72, 0.85)' : 'rgba(235, 92, 74, 0.45)';
    ctx.lineWidth = 1.2 * s;
    ctx.fillRect(bx, by, bw, 36 * s);
    ctx.strokeRect(bx, by, bw, 36 * s);

    ctx.textAlign = 'left';
    ctx.font = `800 ${Math.round(11 * s)}px monospace`;
    ctx.fillStyle = hud.boss.brokenT > 0 ? '#ffe04d' : '#ff8a78';
    ctx.fillText(
      hud.boss.brokenT > 0 ? 'CRIMSON ACE  ·  [STAGGER BREAK — CRIT x1.7]' : `CRIMSON ACE COMMANDER  ·  WAVE ${hud.wave}`,
      bx + 10 * s,
      by + 11 * s
    );

    const barX = bx + 10 * s, barW = bw - 20 * s;
    ctx.fillStyle = 'rgba(42, 20, 22, 0.85)';
    ctx.fillRect(barX, by + 18 * s, barW, 7 * s);
    ctx.fillStyle = '#eb443b';
    ctx.fillRect(barX, by + 18 * s, barW * (hud.boss.hp / hud.boss.maxHp), 7 * s);

    ctx.fillStyle = 'rgba(38, 30, 16, 0.85)';
    ctx.fillRect(barX, by + 27.5 * s, barW, 4 * s);
    ctx.fillStyle = hud.boss.brokenT > 0 ? '#6ef7ff' : '#f5be3d';
    const stR = hud.boss.brokenT > 0 ? hud.boss.brokenT / 5.0 : hud.boss.stagger / hud.boss.maxStagger;
    ctx.fillRect(barX, by + 27.5 * s, barW * Math.min(1, Math.max(0, stR)), 4 * s);
  }

  // 6. Top-Right Telemetry & Pulsing Combo Counter
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(12 * s)}px monospace`;
  ctx.fillStyle = 'rgba(180, 215, 235, 0.78)';
  const modeLabel = hud.pixelateMode ? 'HD-2D PIXEL' : 'HD NIGHT 3D';
  const lockLabel = hud.lockOnEnabled ? 'LOCK-ON' : 'FREE AIM';
  ctx.fillText(`WAVE ${hud.wave}  ·  KILLS ${String(hud.kills).padStart(2, '0')}  ·  ALT ${hud.player.altitude}m  ·  [${lockLabel}]  ·  [${modeLabel}]`, w - 22 * s, 28 * s);

  if (hud.combo >= 2) {
    const pulse = 1 + Math.min(0.24, hud.comboT * 0.08);
    ctx.save();
    ctx.font = `900 ${Math.round(28 * s * pulse)}px "SF Mono", "Courier New", monospace`;
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = 'rgba(6, 10, 16, 0.9)';
    const txt = `${hud.combo} HITS!`;
    ctx.strokeText(txt, w - 22 * s, 64 * s);
    ctx.fillStyle = hud.combo >= 15 ? '#6ef7ff' : '#ffd84d';
    ctx.fillText(txt, w - 22 * s, 64 * s);
    ctx.restore();
  }

  // 7. Bottom-Right Signature Translucent Tactical Mecha Cluster (Douyin Video + 4-A!)
  {
    const baseX = w - 265 * s;
    const baseY = h - 94 * s;
    const cx = baseX + 36 * s;
    const cy = baseY + 38 * s;
    const rad = 30 * s;

    // Outer HP Arc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 13, 20, 0.65)';
    ctx.fill();
    ctx.lineWidth = 5 * s;
    ctx.strokeStyle = 'rgba(65, 95, 115, 0.45)';
    ctx.stroke();

    const hpPct = Math.max(0, hud.player.hp / hud.player.maxHp);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpPct);
    ctx.strokeStyle = hpPct > 0.35 ? '#72f0ff' : '#ff4d42';
    ctx.shadowColor = hpPct > 0.35 ? '#72f0ff' : '#ff4d42';
    ctx.shadowBlur = 8 * s;
    ctx.stroke();

    // Inner Boost Arc
    ctx.shadowBlur = 0;
    const bPct = Math.max(0, hud.player.boost / hud.player.maxBoost);
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 8 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * bPct);
    ctx.lineWidth = 3.5 * s;
    ctx.strokeStyle = '#ffbc42';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(19 * s)}px monospace`;
    ctx.fillStyle = '#e6f9ff';
    ctx.fillText(String(Math.ceil(hpPct * 100)), cx, cy + 1 * s);
    ctx.font = `700 ${Math.round(9.5 * s)}px monospace`;
    ctx.fillStyle = 'rgba(145, 215, 240, 0.72)';
    ctx.fillText('HP / BOOST', cx, cy + rad + 13 * s);
    ctx.restore();

    // Compact Weapon / Funnel / SPA Skill Cards
    const drawCard = (x, y, cw, ch, keyTxt, label, ratio, accent) => {
      const ready = ratio >= 0.999;
      ctx.fillStyle = ready ? 'rgba(18, 42, 56, 0.76)' : 'rgba(10, 14, 22, 0.65)';
      ctx.strokeStyle = ready ? accent : 'rgba(105, 140, 165, 0.38)';
      ctx.lineWidth = (ready ? 1.8 : 1.0) * s;
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeRect(x, y, cw, ch);

      ctx.fillStyle = ready ? accent : 'rgba(130, 165, 195, 0.45)';
      ctx.fillRect(x + 2 * s, y + ch - 4.5 * s, (cw - 4 * s) * Math.min(1, Math.max(0, ratio)), 2.5 * s);

      ctx.textAlign = 'left';
      ctx.font = `800 ${Math.round(10.5 * s)}px monospace`;
      ctx.fillStyle = ready ? accent : 'rgba(165, 190, 210, 0.65)';
      ctx.fillText(`[${keyTxt}] ${label}`, x + 7 * s, y + 13 * s);

      ctx.textAlign = 'right';
      ctx.font = `700 ${Math.round(10 * s)}px monospace`;
      ctx.fillStyle = ready ? '#ffffff' : 'rgba(150, 175, 195, 0.65)';
      ctx.fillText(ready ? 'READY' : `${Math.floor(ratio * 100)}%`, x + cw - 7 * s, y + ch - 11 * s);
    };

    const funR = 1 - hud.player.funnelCd / hud.player.funnelMaxCd;
    drawCard(baseX + 78 * s, baseY + 6 * s, 82 * s, 36 * s, 'U', 'FUNNELS', funR, '#ffbe48');
    drawCard(baseX + 166 * s, baseY + 6 * s, 78 * s, 36 * s, 'I', 'SPA', hud.player.spa / 100, '#6ef7ff');

    // Beam Rifle & Charged Mega Beam indicator
    ctx.textAlign = 'right';
    ctx.font = `800 ${Math.round(14 * s)}px monospace`;
    ctx.fillStyle = hud.player.reloadT > 0 ? '#ff9d48' : '#e0f6ff';
    const ammoStr = hud.player.reloadT > 0
      ? 'RELOADING...'
      : `[J] BEAM   ${String(hud.player.ammo).padStart(2, '0')} / ${hud.player.maxAmmo}`;
    ctx.fillText(ammoStr, baseX + 244 * s, baseY + 62 * s);
  }

  // 8. Wave Banner & Game Over Overlay
  if (hud.waveBannerT > 0 && !hud.gameOver) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, hud.waveBannerT);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(32 * s)}px "SF Mono", "Courier New", monospace`;
    ctx.lineWidth = 5 * s;
    ctx.strokeStyle = 'rgba(6, 9, 15, 0.9)';
    const txt = `WAVE ${hud.wave}  ·  NIGHT RAID`;
    ctx.strokeText(txt, w * 0.5, h * 0.30);
    ctx.fillStyle = '#e0f8ff';
    ctx.fillText(txt, w * 0.5, h * 0.30);
    ctx.restore();
  }

  if (hud.gameOver) {
    ctx.fillStyle = 'rgba(6, 9, 15, 0.68)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(42 * s)}px monospace`;
    ctx.fillStyle = '#ff5448';
    ctx.fillText('UNIT DESTROYED', w * 0.5, h * 0.44);
    ctx.font = `700 ${Math.round(17 * s)}px monospace`;
    ctx.fillStyle = '#d8f0ff';
    ctx.fillText(`WAVE ${hud.wave}  ·  KILLS ${hud.kills}  ·  NEWTYPE EVADES ${hud.evades}   —   PRESS [R] TO REDEPLOY`, w * 0.5, h * 0.54);
  }

  // 9. Clean Minimal Pure-Keyboard Control Hint Strip (bottom-left)
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(11.5 * s)}px monospace`;
  ctx.fillStyle = 'rgba(165, 200, 220, 0.72)';
  ctx.fillText(
    'WASD/方向键 漂移 · Shift/L 瞬步/擦弹 · Space 腾空 · J 点射/长按米加炮 · K 磁吸三连斩 · U 6浮游炮 · I SPA · O/Tab 切锁 · N 开关锁 · P 切画风 · R 重开',
    20 * s,
    h - 14 * s
  );
}
