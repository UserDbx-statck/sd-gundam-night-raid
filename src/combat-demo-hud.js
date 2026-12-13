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
  } else if (kind === 'blade') {
    ctx.beginPath();
    ctx.moveTo(-13, 3); ctx.lineTo(-7, 3); ctx.lineTo(-7, -3); ctx.lineTo(-5, -3);
    ctx.lineTo(-5, -1.5); ctx.lineTo(13, -1.5); ctx.lineTo(16, 0.5); ctx.lineTo(-5, 2);
    ctx.lineTo(-5, 3.5); ctx.lineTo(-13, 3.5); ctx.closePath();
    ctx.fill();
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
  if (!hud || hud.labyrinth?.hangarOpen) return;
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

  // 2. Un-locked Enemy Micro Corner Brackets (Hidden during Cinematic Execution!)
  const hideForExec = !!(hud.inExecution && hud.hideHudOnExec);
  if (!hideForExec) for (const e of hud.enemyMarkers || []) {
    const r = 20 * s;
    const arm = 4 * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 240, 245, 0.36)';
    ctx.lineWidth = 1.1 * s;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(e.x + sx * r, e.y + sy * (r - arm));
      ctx.lineTo(e.x + sx * r, e.y + sy * r);
      ctx.lineTo(e.x + sx * (r - arm), e.y + sy * r);
      ctx.stroke();
    }
    // Ultra-slim overhead micro-bar cleanly ABOVE the mech (100% unobstructed mech body!)
    const bw = 28 * s, bx = e.x - bw * 0.5, by = e.y - r - 7 * s;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
    ctx.fillRect(bx, by, bw, 3 * s);
    ctx.fillStyle = 'rgba(255, 118, 64, 0.85)';
    ctx.fillRect(bx, by, bw * Math.max(0, e.hpRatio), 3 * s);
    if (e.hasShield && e.shieldRatio > 0) {
      ctx.fillStyle = 'rgba(72, 232, 255, 0.90)';
      ctx.fillRect(bx, by - 3 * s, bw * Math.max(0, e.shieldRatio), 2 * s);
    }
    ctx.restore();
  }

  // 2.5 Shootable Enemy Floating Drone Markers (Crisp Red Diamond + Mini HP)
  for (const d of hud.enemyDroneMarkers || []) {
    const r = 8 * s;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.strokeStyle = d.aiming ? '#ffeb6b' : '#ff5648';
    ctx.lineWidth = (d.aiming ? 2.0 : 1.3) * s;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0); ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 86, 72, 0.25)';
    ctx.fillRect(-10 * s, r + 3 * s, 20 * s, 2.5 * s);
    ctx.fillStyle = '#ff6858';
    ctx.fillRect(-10 * s, r + 3 * s, 20 * s * Math.max(0, d.hpRatio), 2.5 * s);
    ctx.restore();
  }

  // 3. ZERO-OCCLUSION LOCKED TARGET RETICLE (Hollow Wide Corners + Overhead Micro-Bar — Mech Body 100% Visible!)
  if (hud.locked && !hideForExec) {
    const lk = hud.locked;
    const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * 18);
    const baseR = hud.reticleRadius || 28;
    const r = (lk.staggered ? baseR + 2 + pulse * 2.0 : baseR) * s;
    const arm = 6 * s;
    ctx.save();
    ctx.translate(lk.x, lk.y);

    // Wide crisp 4-corner brackets OUTSIDE the mech silhouette (ZERO center rings covering the model!)
    ctx.strokeStyle = lk.staggered ? '#ffe866' : lk.hasShield ? 'rgba(126, 244, 255, 0.85)' : 'rgba(255, 245, 232, 0.80)';
    ctx.lineWidth = (lk.staggered ? 1.8 : 1.35) * s;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(sx * r, sy * (r - arm));
      ctx.lineTo(sx * r, sy * r);
      ctx.lineTo(sx * (r - arm), sy * r);
      ctx.stroke();
    }

    // Ultra-slim overhead status micro-bars cleanly ABOVE the mech's head!
    const bw = 42 * s, bx = -bw * 0.5, by = -r - 10 * s;
    // Shield bar (top, 2.5px)
    if (lk.hasShield && lk.shieldRatio > 0) {
      ctx.fillStyle = 'rgba(10, 20, 30, 0.60)';
      ctx.fillRect(bx, by - 4 * s, bw, 2.5 * s);
      ctx.fillStyle = '#48e8ff';
      ctx.fillRect(bx, by - 4 * s, bw * Math.max(0, lk.shieldRatio), 2.5 * s);
    }
    // HP bar (middle, 3.5px)
    ctx.fillStyle = 'rgba(10, 14, 20, 0.65)';
    ctx.fillRect(bx, by, bw, 3.5 * s);
    ctx.fillStyle = lk.staggered ? '#ffe45e' : '#ff6842';
    ctx.fillRect(bx, by, bw * Math.max(0, lk.hpRatio), 3.5 * s);
    // Golden Stagger bar (bottom, 2px)
    const stag = Math.max(0, Math.min(1, lk.staggerRatio || 0));
    if (stag > 0.01 || lk.staggered) {
      ctx.fillStyle = 'rgba(255, 224, 90, 0.22)';
      ctx.fillRect(bx, by + 4.5 * s, bw, 2 * s);
      ctx.fillStyle = lk.staggered ? (pulse > 0.45 ? '#fff28a' : '#ff9b24') : '#ffd54a';
      ctx.fillRect(bx, by + 4.5 * s, bw * stag, 2 * s);
    }

    // Minimal distance tag off to top-right corner
    ctx.font = `800 ${Math.round(9 * s)}px "SF Mono", "DIN Alternate", monospace`;
    ctx.fillStyle = lk.staggered ? '#ffe866' : 'rgba(255, 218, 165, 0.80)';
    ctx.textAlign = 'left';
    ctx.fillText(`${lk.dist}m`, r + 5 * s, -r + 5 * s);

    // Compact Zero-Occlusion [J] Badge cleanly ABOVE overhead bars when staggered (never covers the kneeling mech!)
    if (lk.staggered) {
      const py = by - (lk.hasShield ? 15 : 11) * s;
      const pillTxt = lk.canExecute ? '[J]' : `⚡ ${lk.staggerTimeLeft.toFixed(1)}s`;
      ctx.font = `900 ${Math.round(10.5 * s)}px "SF Mono", sans-serif`;
      const tw = ctx.measureText(pillTxt).width + 10 * s;
      ctx.fillStyle = lk.canExecute ? 'rgba(145, 48, 10, 0.88)' : 'rgba(34, 24, 8, 0.78)';
      ctx.fillRect(-tw * 0.5, py - 7 * s, tw, 14 * s);
      ctx.strokeStyle = '#ffe45e';
      ctx.lineWidth = 1.2 * s;
      ctx.strokeRect(-tw * 0.5, py - 7 * s, tw, 14 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff6a8';
      ctx.fillText(pillTxt, 0, py);
    }
    if (lk.occluded) {
      const oy = r + 14 * s;
      const oTxt = '⚠ 掩体遮挡';
      ctx.font = `900 ${Math.round(9.5 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      const ow = ctx.measureText(oTxt).width + 10 * s;
      ctx.fillStyle = 'rgba(42, 18, 10, 0.82)';
      ctx.fillRect(-ow * 0.5, oy - 7 * s, ow, 14 * s);
      ctx.strokeStyle = '#ff9442';
      ctx.lineWidth = 1.0 * s;
      ctx.strokeRect(-ow * 0.5, oy - 7 * s, ow, 14 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd294';
      ctx.fillText(oTxt, 0, oy);
    }
    ctx.restore();
  }

  // 3.4 Top-Left Compact Night Raid Labyrinth Objective Tracker (Room X/4 + SP + Free-Aim/Locked Tag!)
  const isHardcore = hud.visualStyle === 'hardcore';
  const lab = hud.labyrinth;
  if (hud.mission && !isHardcore) {
    const ms = hud.mission;
    const mins = Math.floor((ms.elapsed || 0) / 60);
    const secs = Math.floor((ms.elapsed || 0) % 60);
    const tStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const roomTitle = lab ? (lab.roomName || `ROOM ${lab.roomIndex}/4`) : `PHASE ${ms.phase}/${ms.maxPhase}`;
    const aimTag = lab ? (lab.lockedMode ? 'LOCKED' : 'FREE AIM') : '';
    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 18, 0.72)';
    ctx.fillRect(14 * s, 14 * s, 268 * s, 52 * s);
    ctx.fillStyle = lab?.orbital?.active ? '#ff4842' : lab?.exitOpen ? '#52ffa8' : ms.phase >= 4 ? '#ff5248' : '#64efff';
    ctx.fillRect(14 * s, 14 * s, 3 * s, 52 * s);
    ctx.strokeStyle = 'rgba(100, 239, 255, 0.25)';
    ctx.lineWidth = 1.0 * s;
    ctx.strokeRect(14 * s, 14 * s, 268 * s, 52 * s);

    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(11 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    ctx.fillStyle = lab?.orbital?.active ? '#ff7c72' : lab?.exitOpen ? '#6effb8' : '#7ef4ff';
    ctx.fillText(`${roomTitle} [${lab?.difficulty || 'N1'}]`, 24 * s, 31 * s);
    ctx.font = `800 ${Math.round(10 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    ctx.fillStyle = '#c8e0f0';
    const spText = lab ? `SP ${lab.sp}${lab.bonusSp > 0 ? `+${lab.bonusSp}` : ''}` : '';
    ctx.fillText(`剩余 ${ms.enemiesLeft} · ${spText} · ${aimTag} · ${tStr}`, 24 * s, 51 * s);
    ctx.restore();
  }

  // 3.45 TOP-CENTER EXTRACTION SAFE COUNTDOWN / ACCELERATING ORBITAL SATELLITE LASER ALERT!
  if (lab && (lab.exitOpen || lab.orbital?.active) && !hud.boss) {
    const orb = lab.orbital;
    const isOrb = orb && orb.active;
    const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * (isOrb ? 22 : 8));
    const pw = 360 * s, ph = 36 * s;
    const px = (w - pw) * 0.5, py = 14 * s;
    ctx.save();
    ctx.fillStyle = isOrb ? `rgba(88, 12, 16, ${0.78 + pulse * 0.16})` : 'rgba(10, 32, 26, 0.80)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = isOrb ? '#ff4a42' : '#52ffa8';
    ctx.lineWidth = 1.6 * s;
    ctx.strokeRect(px, py, pw, ph);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(12 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    if (isOrb) {
      ctx.fillStyle = pulse > 0.45 ? '#fff2b0' : '#ff7a72';
      ctx.fillText(`☄ 轨道即死激光已激活！间隔 ${orb.nextInterval.toFixed(1)}s · 冲进绿门撤离！`, w * 0.5, py + ph * 0.5);
    } else {
      const st = Math.ceil(lab.safeTimer || 0);
      ctx.fillStyle = st <= 10 ? '#ffd86b' : '#7effc0';
      ctx.fillText(`✦ 撤退光门已开 · 安全撤离倒计时 ${st}s（留场贪刷 +SP）`, w * 0.5, py + ph * 0.5);
    }
    ctx.restore();
  }

  // 3.46 PROJECTED EMERALD EXTRACTION PORTAL INDICATOR + 0.8s HOLD RING
  if (lab?.exitOpen && lab.exitScreenPos) {
    const ep = lab.exitScreenPos;
    const r = 22 * s;
    ctx.save();
    ctx.translate(ep.x, ep.y);
    ctx.strokeStyle = 'rgba(82, 255, 168, 0.88)';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    if (lab.exitHoldRatio > 0.01) {
      ctx.strokeStyle = '#d8ffec';
      ctx.lineWidth = 4.0 * s;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lab.exitHoldRatio);
      ctx.stroke();
    }
    ctx.font = `900 ${Math.round(11 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7effc4';
    ctx.fillText(lab.exitHoldRatio > 0.05 ? `撤离中 ${Math.round(lab.exitHoldRatio * 100)}%` : '▲ 撤退出口', 0, -r - 8 * s);
    ctx.restore();
  }

  // 3.47 CRISP JUST-EVADE / JUST-PARRY MICRO BADGES
  if (lab && (lab.evadeBadgeT > 0 || lab.parryBadgeT > 0)) {
    const isParry = lab.parryBadgeT > 0;
    const a = Math.min(1, (isParry ? lab.parryBadgeT : lab.evadeBadgeT) * 2.2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = `900 italic ${Math.round(20 * s)}px "DIN Alternate", "SF Mono", sans-serif`;
    ctx.lineWidth = 3.5 * s;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    const msg = isParry ? '⚔ JUST PARRY! 完美弹反' : '⚡ JUST EVADE! 极限闪避';
    ctx.strokeText(msg, w * 0.5, h * 0.28);
    ctx.fillStyle = isParry ? '#ffe866' : '#72f4ff';
    ctx.fillText(msg, w * 0.5, h * 0.28);
    ctx.restore();
  }

  // 3.5 GRAND CINEMATIC BIG BOSS BAR (Slimmer restrained bar in Cold Hardcore mode, grand wide bar in Anime mode!)
  if (hud.boss) {
    const b = hud.boss;
    const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * 16);
    const bw = isHardcore ? Math.min(340 * s, w * 0.30) : Math.min(620 * s, w * 0.50);
    const bx = (w - bw) * 0.5;
    const by = 16 * s;
    const hasShieldBar = b.maxShield > 0 && b.shield > 0;
    const extraAlert = b.staggered || b.telegraph;
    const plateH = (hasShieldBar ? 62 : 52) + (extraAlert ? 20 : 0);

    ctx.save();
    // Sleek dark chamfered command plate
    ctx.fillStyle = 'rgba(8, 10, 16, 0.78)';
    ctx.fillRect(bx - 14 * s, by - 6 * s, bw + 28 * s, plateH * s);
    ctx.strokeStyle = b.staggered ? '#ffe45e' : b.phase >= 2 ? 'rgba(255, 72, 60, 0.72)' : 'rgba(255, 110, 96, 0.40)';
    ctx.lineWidth = 1.4 * s;
    ctx.strokeRect(bx - 14 * s, by - 6 * s, bw + 28 * s, plateH * s);

    // Boss Nameplate + Phase Badge + Exact HP / Shield Numbers
    ctx.font = `900 ${Math.round(13.5 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = b.staggered ? '#ffe866' : '#ff685c';
    ctx.fillText(`${b.name || 'CRIMSON SOVEREIGN // 赤曜领主'}${b.phase >= 3 ? '  [P3 终局]' : b.phase >= 2 ? '  [P2 狂暴]' : ''}`, bx, by + 10 * s);

    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(12 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = '#f2f7fc';
    ctx.fillText(
      hasShieldBar ? `SHIELD ${b.shield}  |  HP ${b.hp} / ${b.maxHp}` : `HP ${b.hp} / ${b.maxHp}`,
      bx + bw, by + 10 * s
    );

    let curY = by + 18 * s;

    // Blue Energy Shield Bar (when shield active — Heavy Cannon [2] & Melee [3] melt this!)
    if (hasShieldBar) {
      ctx.fillStyle = 'rgba(72, 232, 255, 0.16)';
      ctx.fillRect(bx, curY, bw, 7 * s);
      const sGrd = ctx.createLinearGradient(bx, curY, bx + bw, curY);
      sGrd.addColorStop(0, '#22b8ff');
      sGrd.addColorStop(1, '#7cf6ff');
      ctx.fillStyle = sGrd;
      ctx.fillRect(bx, curY, bw * Math.max(0, Math.min(1, b.shieldRatio)), 7 * s);
      curY += 10 * s;
    }

    // LARGE BOSS HP BAR (13px thick with delayed white damage trail & crisp 10% armor ticks!)
    const hpH = 13 * s;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(bx, curY, bw, hpH);
    // White delayed chunk damage trail
    const trailW = bw * Math.max(0, Math.min(1, b.hpTrailRatio ?? b.hpRatio));
    ctx.fillStyle = 'rgba(255, 245, 220, 0.85)';
    ctx.fillRect(bx, curY, trailW, hpH);
    // Vivid Crimson Main HP Fill
    const hpGrd = ctx.createLinearGradient(bx, curY, bx + bw, curY);
    hpGrd.addColorStop(0, b.staggered ? '#ff9d24' : '#b8182a');
    hpGrd.addColorStop(1, b.staggered ? '#ffe45e' : '#ff3d47');
    ctx.fillStyle = hpGrd;
    ctx.fillRect(bx, curY, bw * Math.max(0, Math.min(1, b.hpRatio)), hpH);
    // Subtle 10% armor notch ticks
    ctx.fillStyle = 'rgba(8, 10, 16, 0.42)';
    for (let i = 1; i < 10; i++) ctx.fillRect(bx + (bw * i) / 10, curY, 1.2 * s, hpH);
    // 70% (P2) & 35% (P3) Phase Shield-Reconstruct threshold markers!
    for (const [ratio, lbl, crossed] of [[0.70, 'P2', (b.phase || 1) >= 2], [0.35, 'P3', (b.phase || 1) >= 3]]) {
      const tx = bx + bw * ratio;
      ctx.fillStyle = crossed ? 'rgba(255, 255, 255, 0.25)' : '#7cf6ff';
      ctx.fillRect(tx - 1.1 * s, curY - 2 * s, 2.2 * s, hpH + 4 * s);
      if (!crossed) {
        ctx.font = `900 ${Math.round(8.5 * s)}px "SF Mono", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#a8f8ff';
        ctx.fillText(lbl, tx, curY - 3 * s);
      }
    }

    // Golden ACS / STAGGER Overload Bar directly beneath HP
    const stY = curY + hpH + 4 * s;
    ctx.fillStyle = 'rgba(255, 224, 90, 0.16)';
    ctx.fillRect(bx, stY, bw, 6 * s);
    ctx.fillStyle = b.staggered ? (pulse > 0.45 ? '#fff69c' : '#ff9824') : '#ffd23f';
    ctx.fillRect(bx, stY, bw * Math.max(0, Math.min(1, b.staggerRatio)), 6 * s);

    if (b.staggered) {
      const heldSlot = hud.player?.heldSlot || 'rifle';
      ctx.font = `900 ${Math.round(12 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = b.canExecute ? '#fff69e' : '#ffd258';
      const stagText = heldSlot === 'melee'
        ? (b.canExecute
          ? `⚡ BOSS 破防瘫痪！立即按 [J] 近战处决 (${b.staggerTimeLeft.toFixed(1)}s) ⚡`
          : `⚡ BOSS STAGGER! 贴近 17m 内按 [J] 发动处决 (${b.staggerTimeLeft.toFixed(1)}s)`)
        : `⚡ BOSS 破防瘫痪！[J] 远程弱点暴击 ×1.85 ｜ 切 [3] 发动近战处决 (${b.staggerTimeLeft.toFixed(1)}s) ⚡`;
      ctx.fillText(stagText, w * 0.5, stY + 19 * s);
    } else if (b.telegraph) {
      ctx.font = `900 ${Math.round(12 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = pulse > 0.45 ? '#ff7466' : '#ffd258';
      ctx.fillText(b.telegraph, w * 0.5, stY + 19 * s);
    }
    ctx.restore();
  }

  // 3.6 Center-Top Phase Transition / Warning Banner (suppressed in Cold Hardcore naked-screen style!)
  if (hud.mission && hud.mission.bannerText && !isHardcore) {
    const ms = hud.mission;
    const by = hud.boss ? 112 * s : (lab && (lab.exitOpen || lab.orbital?.active)) ? 76 * s : 52 * s;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, ms.bannerAlpha));
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(18 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    ctx.lineWidth = 3.5 * s;
    ctx.strokeStyle = 'rgba(5, 8, 14, 0.92)';
    ctx.strokeText(ms.bannerText, w * 0.5, by);
    ctx.fillStyle = ms.bannerCol || '#7ef4ff';
    ctx.fillText(ms.bannerText, w * 0.5, by);
    if (ms.bannerSub) {
      ctx.font = `800 ${Math.round(11.5 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      ctx.strokeText(ms.bannerSub, w * 0.5, by + 20 * s);
      ctx.fillStyle = '#e6f4ff';
      ctx.fillText(ms.bannerSub, w * 0.5, by + 20 * s);
    }
    ctx.restore();
  }

  // 4. Sleek Off-Center Micro Damage Numbers (offset upper-right so text NEVER covers mechs or Bosses!)
  if (!isHardcore) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const p of hud.popups || []) {
      ctx.globalAlpha = p.alpha * 0.88;
      ctx.font = `italic 800 ${Math.round((p.big ? 13 : 10.5) * s)}px "DIN Alternate", "SF Mono", monospace`;
      ctx.lineWidth = 2.0 * s;
      ctx.strokeStyle = 'rgba(6, 8, 12, 0.82)';
      const ox = p.x + 26 * s;
      const oy = p.y - 12 * s;
      ctx.strokeText(p.text, ox, oy);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, ox, oy);
    }
    ctx.restore();
  }

  // 5. BOTTOM-RIGHT VIDEO-STYLE COMPACT MILITARY INSTRUMENT CLUSTER (With Active 3-Weapon Slot Highlight!)
  if (hud.player) {
    const pl = hud.player;
    const held = pl.heldSlot || 'rifle';
    const baseX = w - 294 * s;
    const baseY = h - 118 * s;
    const cx = baseX + 36 * s;
    const cy = baseY + 56 * s;
    const rad = 28 * s;

    ctx.save();
    // Subtle dark vignette plate behind cluster only (no heavy borders!)
    const grd = ctx.createRadialGradient(baseX + 135 * s, baseY + 54 * s, 14 * s, baseX + 135 * s, baseY + 54 * s, 178 * s);
    grd.addColorStop(0, 'rgba(6, 9, 14, 0.62)');
    grd.addColorStop(1, 'rgba(6, 9, 14, 0.0)');
    ctx.fillStyle = grd;
    ctx.fillRect(baseX - 24 * s, baseY - 18 * s, 316 * s, 138 * s);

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

    // Mode B ("红线矢量"): Continuous shrinking orange-red arc around boost ring + live available action pill!
    if (pl.redline && pl.redline.active) {
      const rPct = Math.max(0, Math.min(1, pl.redline.ratio || 0));
      const rPulse = 0.65 + 0.35 * Math.sin((hud.time || 0) * 28);
      ctx.beginPath();
      ctx.arc(cx, cy, rad + 10.5 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * rPct);
      ctx.strokeStyle = rPct < 0.30 ? `rgba(255, 62, 42, ${0.75 + 0.25 * rPulse})` : '#ff8c3a';
      ctx.lineWidth = 3.6 * s;
      ctx.stroke();

      const remStr = pl.redline.remaining.toFixed(1);
      const rlTxt = held === 'melee'
        ? `🔥 红线 ${remStr}s · [松方向+Space 逆喷急停]`
        : (held === 'cannon'
          ? (pl.heAmmo > 0 ? `🔥 红线 ${remStr}s · [松+Space急停 / 重按J反推]` : `🔥 红线 ${remStr}s · 空仓! [松+Space 急停]`)
          : (pl.ammo > 0 ? `🔥 红线 ${remStr}s · [松+Space急停 / 重按J急停]` : `🔥 红线 ${remStr}s · 空仓! [松+Space 急停]`));
      ctx.font = `900 ${Math.round(10.5 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      const rlW = ctx.measureText(rlTxt).width + 14 * s;
      const rlX = baseX + 274 * s - rlW;
      const rlY = baseY - (pl.canExecute ? 46 : 22) * s;
      ctx.fillStyle = `rgba(128, 32, 12, ${0.76 + rPulse * 0.18})`;
      ctx.fillRect(rlX, rlY, rlW, 19 * s);
      ctx.strokeStyle = '#ff8c3a';
      ctx.lineWidth = 1.2 * s;
      ctx.strokeRect(rlX, rlY, rlW, 19 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe5b8';
      ctx.fillText(rlTxt, rlX + rlW * 0.5, rlY + 9.5 * s);
    }

    // RIGHT STACK: Altitude + Aux Systems + 3 Switchable Primary Weapons ([1] Rifle / [2] Cannon / [3] Blade)!
    const sx = baseX + 86 * s;
    const rx = baseX + 274 * s;
    const rowW = rx - sx + 8 * s;

    const drawActiveRowBg = (yTop, isActive, accent) => {
      if (!isActive) return;
      ctx.fillStyle = 'rgba(20, 56, 76, 0.42)';
      ctx.fillRect(sx - 6 * s, yTop, rowW, 18 * s);
      ctx.fillStyle = accent;
      ctx.fillRect(sx - 6 * s, yTop, 3 * s, 18 * s);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.0 * s;
      ctx.strokeRect(sx - 6 * s, yTop, rowW, 18 * s);
    };

    // Row 1: Altitude (`▲ 12m`) + Drone (`[I]`) + Missiles (`[U]`) compact telemetry
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(10 * s)}px "SF Mono", "PingFang SC", monospace`;
    const tierTag = pl.altTier === 'air' ? '高空' : pl.altTier === 'mesa' ? '制高' : '低空';
    ctx.fillStyle = pl.altTier === 'air' ? '#7ef4ff' : pl.altTier === 'mesa' ? '#6effb8' : 'rgba(225, 238, 248, 0.85)';
    ctx.fillText(`▲${String(pl.alt).padStart(2, ' ')}m ${tierTag}`, sx - 18 * s, baseY + 12 * s);

    drawWeaponIcon(ctx, 'missile', sx + 44 * s, baseY + 10 * s, 0.78 * s, pl.missiles > 0 ? '#d8ecff' : '#6c7c8c');
    ctx.fillStyle = pl.missiles > 0 ? '#d8ecff' : '#ff6a52';
    ctx.fillText(String(pl.missiles).padStart(2, '0'), sx + 58 * s, baseY + 12 * s);

    drawWeaponIcon(ctx, 'drone', sx + 88 * s, baseY + 10 * s, 0.82 * s, pl.droneEnergy >= 10 ? '#9beeff' : '#6c7c8c');
    ctx.fillStyle = pl.droneEnergy >= 10 ? '#eaf6ff' : '#ff6a52';
    ctx.fillText(String(Math.floor(pl.droneEnergy)).padStart(2, '0'), sx + 98 * s, baseY + 12 * s);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(150, 198, 224, 0.82)';
    ctx.fillText('[K/Q] 切武器', rx, baseY + 12 * s);

    // Row 2: [1] Rapid Rifle (HP Shredder · Finite Reserve!)
    const rActive = held === 'rifle';
    const rEmpty = pl.ammo <= 0 && pl.reserveAmmo <= 0;
    drawActiveRowBg(baseY + 23 * s, rActive, '#7ef4ff');
    ctx.globalAlpha = rActive ? 1.0 : 0.48;
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(9.5 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = rActive ? '#7ef4ff' : '#9bb4c8';
    ctx.fillText('1', sx, baseY + 35 * s);
    drawWeaponIcon(ctx, 'rifle', sx + 26 * s, baseY + 32 * s, 0.92 * s, rEmpty ? '#ff5248' : pl.reloadT > 0 ? '#ff9d48' : '#ffffff');
    if (pl.reloadT > 0) {
      const rPct = 1 - Math.max(0, Math.min(1, pl.reloadT / Math.max(0.1, pl.reloadDur || 1.25)));
      ctx.fillStyle = 'rgba(255, 160, 72, 0.22)';
      ctx.fillRect(sx + 50 * s, baseY + 29 * s, 64 * s, 6 * s);
      ctx.fillStyle = '#ff9d48';
      ctx.fillRect(sx + 50 * s, baseY + 29 * s, 64 * s * rPct, 6 * s);
    } else {
      ctx.font = `800 ${Math.round(9 * s)}px "PingFang SC", sans-serif`;
      ctx.fillStyle = '#9fd8f0';
      ctx.fillText('削血', sx + 48 * s, baseY + 35 * s);
    }
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(12.5 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = rEmpty ? '#ff5248' : pl.reloadT > 0 ? '#ff9d48' : '#ffffff';
    ctx.fillText(rEmpty ? 'EMPTY' : pl.reloadT > 0 ? 'RELOAD' : `${String(pl.ammo).padStart(2, '0')} / ${pl.reserveAmmo}`, rx, baseY + 35 * s);
    ctx.globalAlpha = 1.0;

    // Row 3: [2] Heavy HE Cannon OR Rail Sniper (Armor/Shield Breaker · Finite Reserve!)
    const cActive = held === 'cannon';
    const isSnp = !!pl.isSniperSlot2;
    const cEmpty = pl.heAmmo <= 0 && pl.heReserve <= 0;
    drawActiveRowBg(baseY + 46 * s, cActive, isSnp ? '#38f2d8' : '#ffae42');
    ctx.globalAlpha = cActive ? 1.0 : 0.48;
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(9.5 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = cActive ? (isSnp ? '#68ffea' : '#ffbe42') : '#9bb4c8';
    ctx.fillText('2', sx, baseY + 58 * s);
    const maxHe = pl.maxHeAmmo || 4;
    drawWeaponIcon(ctx, 'cannon', sx + 26 * s, baseY + 55 * s, 0.88 * s, cEmpty ? '#ff5248' : pl.heReloadT > 0 ? '#ff6b42' : (isSnp ? '#58ffe8' : '#ff9c42'));
    if (pl.heReloadT > 0) {
      const hrPct = 1 - Math.max(0, Math.min(1, pl.heReloadT / Math.max(0.1, pl.heReloadDur || 1.85)));
      ctx.fillStyle = 'rgba(255, 110, 62, 0.22)';
      ctx.fillRect(sx + 50 * s, baseY + 52 * s, 64 * s, 6 * s);
      ctx.fillStyle = isSnp ? '#58ffe8' : '#ff7638';
      ctx.fillRect(sx + 50 * s, baseY + 52 * s, 64 * s * hrPct, 6 * s);
    } else {
      ctx.font = `800 ${Math.round(9 * s)}px "PingFang SC", sans-serif`;
      ctx.fillStyle = isSnp ? '#68ffea' : '#64f0ff';
      ctx.fillText(isSnp ? '狙击' : '破盾', sx + 48 * s, baseY + 58 * s);
      const pipW = 8.5;
      for (let i = 0; i < maxHe; i++) {
        ctx.fillStyle = i < pl.heAmmo ? (isSnp ? '#48ffe4' : '#ff9838') : 'rgba(255, 152, 56, 0.22)';
        ctx.fillRect(sx + 74 * s + i * (pipW + 3) * s, baseY + 51 * s, pipW * s, 8 * s);
      }
    }
    ctx.textAlign = 'right';
    ctx.font = `900 ${Math.round(12 * s)}px "DIN Alternate", "SF Mono", monospace`;
    ctx.fillStyle = cEmpty ? '#ff5248' : pl.heReloadT > 0 ? '#ff7638' : (isSnp ? '#68ffea' : '#ff9c42');
    ctx.fillText(cEmpty ? 'EMPTY' : pl.heReloadT > 0 ? 'LOAD' : `${String(pl.heAmmo).padStart(2, '0')} / ${pl.heReserve}`, rx, baseY + 58 * s);
    ctx.globalAlpha = 1.0;

    // Row 4: [3] Melee Blade (5-Hit Xianxia Sword-Immortal Stance + Iaido Indicator!)
    const mActive = held === 'melee';
    drawActiveRowBg(baseY + 69 * s, mActive, '#ffe45e');
    ctx.globalAlpha = mActive || pl.canExecute ? 1.0 : 0.52;
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(9.5 * s)}px "SF Mono", monospace`;
    ctx.fillStyle = mActive ? '#ffe45e' : '#9bb4c8';
    ctx.fillText('3', sx, baseY + 81 * s);
    drawWeaponIcon(ctx, 'blade', sx + 26 * s, baseY + 78 * s, 0.90 * s, mActive || pl.canExecute ? '#ffe45e' : '#d6ecff');
    ctx.font = `900 ${Math.round(10.5 * s)}px "SF Mono", "PingFang SC", sans-serif`;
    ctx.fillStyle = pl.iaidoCharging ? '#fff5a2' : mActive ? '#fff2a6' : '#cfe6f6';
    ctx.fillText(pl.meleeMoveLabel || pl.meleeLabel || '太刀', sx + 48 * s, baseY + 81 * s);
    ctx.textAlign = 'right';
    if (mActive && pl.meleeComboStep > 0 && !pl.iaidoCharging) {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i < pl.meleeComboStep ? (i === 4 ? '#ff8b42' : '#ffe45e') : 'rgba(255, 228, 94, 0.22)';
        ctx.fillRect(rx - (5 - i) * 11 * s + 2 * s, baseY + 74 * s, 8 * s, 6 * s);
      }
    } else {
      ctx.fillStyle = mActive ? '#7ef4ff' : '#8cb2ca';
      ctx.fillText(pl.iaidoCharging ? `${Math.round((pl.iaidoCharge || 0) * 100)}%` : '双克·补给', rx, baseY + 81 * s);
    }
    ctx.globalAlpha = 1.0;

    // Around-Mech Sleek Iaido Charge Arc (appears ONLY while holding [J] to coil Iaijutsu Sheath Stance!)
    if (pl.iaidoCharging && pl.screenPos) {
      const sp = pl.screenPos;
      const pct = Math.max(0, Math.min(1, pl.iaidoCharge || 0));
      const full = pct >= 0.95;
      const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * 28);
      const ar = 34 * s;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.strokeStyle = 'rgba(255, 230, 118, 0.22)';
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath(); ctx.arc(0, 0, ar, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = full ? (pulse > 0.45 ? '#ffffff' : '#ffe45e') : '#7ef4ff';
      ctx.lineWidth = (full ? 4.4 : 3.4) * s;
      ctx.beginPath(); ctx.arc(0, 0, ar, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct); ctx.stroke();
      ctx.font = `900 ${Math.round(10 * s)}px "SF Mono", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = full ? '#fff6a8' : '#b2f4ff';
      ctx.fillText(full ? '✦ 松开 [J] 居合拔刀斩' : '居合蓄势...', 0, ar + 14 * s);
      ctx.restore();
    }

    // Execution-Ready Golden Pill above bottom-right cluster when a staggered enemy is in [J] auto-draw range!
    if (pl.canExecute) {
      const pulse = 0.5 + 0.5 * Math.sin((hud.time || 0) * 18);
      const exTxt = held === 'melee'
        ? '⚡ [J] 破防处决就绪 · 命中回满推进'
        : '⚡ [J] 远程弱点 ×1.85 · 切 [3] 可发动处决';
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
