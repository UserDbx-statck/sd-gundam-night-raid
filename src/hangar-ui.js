// Diegetic Military Mecha Game UI (Armored Core / SD Gundam Cockpit Aesthetic)
// Zero web-card boxes — 45° chamfered armor plates, rotating SVG hologram reticles, LED segmented gauges & vector mecha silhouettes!

import {
  SLOTS, SLOT_META, PARTS_DB, TIER_NAMES, TIER_COLORS, RARITY_COLORS, RARITY_LABELS,
  getPartEffectiveCost, getPartTierSpec, getMetaStarterEnBonus,
} from './parts.js';
import {
  SLOT_SVG, CORE_CRYSTAL_SVG, renderSegmentedBar, renderTierPips, renderCenterHologramReticle,
} from './ui-icons.js';

const EVOLVE_KEYS = { head: 'Q', arms: 'W', legs: 'E', backpack: 'R', weapon: 'T' };

export function createHangarUI(container, game) {
  let state = game.getCampaignState();
  let selectedLootIdx = 0;
  let selectedSectorIdx = 0;
  let codexSlotFilter = 'all';

  function render() {
    state = game.getCampaignState();
    const mode = state.mode;
    if (mode === 'combat') {
      container.className = '';
      container.innerHTML = '';
      return;
    }
    container.className = 'active';
    if (mode === 'title') renderTitle();
    else if (mode === 'hangar') renderHangar();
    else if (mode === 'sector_select') renderSectorSelect();
    else if (mode === 'codex') renderCodex();
    else if (mode === 'victory') renderVictory();
    else if (mode === 'gameover') renderGameOver();
  }

  function renderTitle() {
    const totalParts = Object.keys(PARTS_DB).length;
    const discovered = state.meta.discovered.length;
    const enBonus = getMetaStarterEnBonus(state.meta);
    const starterPart = state.meta.runsCompleted > 0 && state.meta.selectedStarterPart
      ? PARTS_DB[state.meta.selectedStarterPart]
      : null;

    const titleCallsign = state.devPresetName
      ? state.devPresetName.split(' // ')[0]
      : state.stats && state.stats.nonScrapCount > 0 ? `CUSTOM FRAME // ${state.stats.nonScrapCount}/5` : 'UNIT // SCRAP-00';
    const titleSub = state.devPresetName
      ? state.devPresetName.split(' // ')[1] + ' · 按 [B] 直接出击 MA-09'
      : 'WASTELAND SALVAGE FRAME · STANDBY · [` / F9] 终极神机预览';

    container.innerHTML = `
      <div class="cockpit-shell">
        ${renderCenterHologramReticle(titleCallsign, titleSub, false)}
        <div class="cockpit-layer" style="display:flex;flex-direction:column;justify-content:space-between;padding:24px 32px;background:radial-gradient(circle at 50% 50%, transparent 24%, rgba(3,6,11,0.72) 100%);">

          <!-- Top Cockpit Telemetry Header -->
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div style="position:relative;">
              <div style="display:flex;align-items:center;gap:10px;font-size:11px;letter-spacing:3.5px;color:#64efff;font-weight:900;">
                <span style="width:28px;height:2px;background:#64efff;display:inline-block;"></span>
                NIGHT RAID // SOLO SALVAGE PROTOCOL
              </div>
              <div style="font-size:50px;font-weight:900;font-style:italic;letter-spacing:3px;line-height:1.0;margin-top:4px;color:#f2fbff;text-shadow:0 0 28px rgba(100,239,255,0.45), 3px 3px 0 rgba(10,30,45,0.9);">
                SD GUNDAM<br/><span style="color:#ffbe42;font-size:38px;letter-spacing:6px;">NIGHT RAID</span>
              </div>
              <div style="margin-top:8px;display:flex;align-items:center;gap:14px;font-size:11px;letter-spacing:1.2px;color:#9cc4da;">
                <span>ARCHIVE <b style="color:#64efff;">${discovered}/${totalParts}</b></span>
                <span>EN BONUS <b style="color:#ffe45e;">+${enBonus}</b></span>
                <span>CLEARS <b style="color:#7ef2a6;">${state.meta.runsCompleted}</b></span>
              </div>
            </div>

            <!-- Right-top diegetic flight telemetry ticks -->
            <div style="text-align:right;font-size:10.5px;letter-spacing:2px;color:rgba(150,205,230,0.68);line-height:1.7;">
              <div>SYS.LINK // <b style="color:#64efff;">ONLINE</b></div>
              <div>ARENA // <b style="color:#ffbe42;">DARK WASTELAND 01-06</b></div>
              <div>TARGET // <b style="color:#ff5640;">MA-09 ECLIPSE</b></div>
            </div>
          </div>

          <!-- Bottom Asymmetric Arcade Command Menu (Floating directly over the 3D scene!) -->
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:24px;">
            <div style="display:flex;flex-direction:column;gap:8px;width:390px;">
              ${starterPart ? `
                <div class="hazard-bar" style="padding:4px 12px;font-size:11px;font-weight:900;color:#ffe45e;letter-spacing:1px;">
                  ★ STARTER BLUEPRINT // ${starterPart.cnName} (${SLOT_META[starterPart.slot].cn})
                </div>` : ''}
              <button class="cmd-trigger primary" id="btn-start">
                <span class="keycap gold">ENTER</span>
                <span>SORTIE // 废土素体孤狼突袭</span>
              </button>
              <button class="cmd-trigger" id="btn-codex">
                <span class="keycap">C</span>
                <span>ARCHIVE // 机库蓝图图鉴 (${discovered}/${totalParts})</span>
              </button>
              <button class="cmd-trigger danger" id="btn-ma-rush">
                <span class="keycap red">B</span>
                <span>INTERCEPT // 直面巨型 MA-09</span>
              </button>
            </div>

            <!-- Compact Diegetic Keycap Legend (No Card Box!) -->
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:11px;color:rgba(190,224,242,0.82);text-shadow:0 1px 6px #000;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="keycap dim">WASD</span><span>移动</span>
                <span class="keycap dim">J</span><span>射击/蓄力</span>
                <span class="keycap dim">K</span><span>近战</span>
                <span class="keycap dim">H</span><span>盾反</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="keycap dim">SHIFT</span><span>瞬步</span>
                <span class="keycap dim">SPACE</span><span>腾空</span>
                <span class="keycap dim">U</span><span>背技</span>
                <span class="keycap gold">V / 1-5</span><span style="color:#ffe45e;font-weight:800;">定向拆件</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    `;

    container.querySelector('#btn-start').onclick = () => game.startNewRun();
    container.querySelector('#btn-codex').onclick = () => game.openCodex();
    container.querySelector('#btn-ma-rush').onclick = () => game.spawnMABossEncounter();
  }

  function renderHangar() {
    const { equipped, stats, reactorCap, energyCores, lootPool, lootClaimed, evolveCosts, stage, hp, maxHp } = state;
    if (selectedLootIdx >= lootPool.length) selectedLootIdx = Math.max(0, lootPool.length - 1);
    const previewItem = !lootClaimed && lootPool[selectedLootIdx] ? PARTS_DB[lootPool[selectedLootIdx].partId] : null;
    game.setPreviewPart(previewItem ? previewItem.id : null);

    const slotRows = SLOTS.map((slot) => {
      const entry = equipped[slot];
      const part = PARTS_DB[entry.id];
      const tierSpec = getPartTierSpec(entry.id, entry.tier);
      const enCost = getPartEffectiveCost(entry.id, entry.tier);
      const evoCost = evolveCosts[slot];
      const canEvo = entry.tier < 2 && energyCores >= evoCost;
      const rCol = RARITY_COLORS[part.rarity];
      const isBeingPreviewed = previewItem && previewItem.slot === slot;

      return `
        <div class="slot-node" style="border-left-color:${isBeingPreviewed ? '#ffe45e' : rCol};${isBeingPreviewed ? 'background:linear-gradient(90deg, rgba(66,48,12,0.88), rgba(14,12,8,0.58));' : ''}">
          <div class="slot-icon" style="border:1px solid ${rCol}55;">
            ${SLOT_SVG[slot](rCol)}
          </div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                <span style="font-size:9.5px;font-weight:900;color:#64efff;letter-spacing:1px;">${SLOT_META[slot].label}</span>
                <span style="font-size:13px;font-weight:900;color:${rCol};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${part.cnName}</span>
              </div>
              <span style="font-size:10.5px;font-weight:800;color:#9cc4da;white-space:nowrap;">${enCost} EN</span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:3px;">
              <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                ${renderTierPips(entry.tier)}
                <span style="font-size:10px;color:#b2d0e2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tierSpec.desc}</span>
              </div>
              ${entry.tier < 2
                ? `<button class="cmd-trigger ${canEvo ? 'primary' : ''}" data-evolve="${slot}" ${canEvo ? '' : 'disabled'} style="padding:3px 9px 3px 6px;font-size:10px;gap:5px;flex-shrink:0;">
                     <span class="keycap ${canEvo ? 'gold' : 'dim'}" style="min-width:17px;height:16px;font-size:9.5px;">${EVOLVE_KEYS[slot]}</span>
                     <span>EVO -${evoCost}◆</span>
                   </button>`
                : `<span style="font-size:10px;font-weight:900;color:#ffe45e;letter-spacing:1px;">OVERDRIVE</span>`}
            </div>
          </div>
        </div>
      `;
    }).join('');

    const lootCards = lootClaimed
      ? `<div class="armor-plate" style="padding:16px 14px;text-align:center;">
           <div style="font-size:13px;font-weight:900;letter-spacing:2px;color:#7ef2a6;">ASSEMBLY LOCKED // 整备就绪</div>
           <div style="font-size:11px;color:#a8cce0;margin-top:6px;">可继续使用能量晶核进化左侧部位或扩容反应炉，按 <b style="color:#ffe45e;">[ENTER]</b> 突入下一战区</div>
         </div>`
      : lootPool.map((item, idx) => {
          const p = PARTS_DB[item.partId];
          const spec = getPartTierSpec(item.partId, 0);
          const curEntry = equipped[p.slot];
          const samePart = curEntry.id === p.id;
          const projectedEn = stats.enUsed - getPartEffectiveCost(curEntry.id, curEntry.tier) + p.enCost;
          const willOverload = projectedEn > reactorCap;
          const rCol = RARITY_COLORS[p.rarity];

          return `
            <div class="loot-plate ${item.guaranteed ? 'guaranteed' : ''} ${idx === selectedLootIdx ? 'active' : ''}" data-loot-idx="${idx}">
              <div style="display:flex;align-items:center;gap:10px;">
                <div class="slot-icon" style="border:1px solid ${rCol}88;width:38px;height:38px;">
                  ${SLOT_SVG[p.slot](rCol)}
                </div>
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span class="keycap ${item.guaranteed ? 'gold' : ''}">${idx + 1}</span>
                      <span style="font-size:10px;font-weight:900;letter-spacing:1px;color:${item.guaranteed ? '#ffe45e' : '#64efff'};">
                        ${item.guaranteed ? '★ ' + item.reason : RARITY_LABELS[p.rarity] + ' · ' + SLOT_META[p.slot].cn}
                      </span>
                    </div>
                    <span style="font-size:11px;font-weight:900;color:${willOverload ? '#ff6a4a' : '#7ef4ff'};">${p.enCost} EN${willOverload ? ' ⚠' : ''}</span>
                  </div>
                  <div style="font-size:14.5px;font-weight:900;color:${rCol};margin-top:3px;letter-spacing:0.5px;">${p.cnName}</div>
                  <div style="font-size:10.5px;color:#cde4f2;margin-top:2px;">${spec.desc}</div>
                  ${samePart ? `<div style="font-size:10px;color:#ffe45e;font-weight:800;margin-top:2px;">▲ 同型号融合：直接进化 +1 阶</div>` : ''}
                </div>
              </div>
            </div>
          `;
        }).join('');

    const canExpand = energyCores >= 2;
    const centerLabel = previewItem
      ? `PREVIEW // ${previewItem.name}`
      : stats.nonScrapCount === 0 ? 'UNIT // SCRAP-00' : `CUSTOM FRAME // ${stats.nonScrapCount}/5 ARMED`;
    const centerSub = previewItem
      ? `3D 实时试穿：${previewItem.cnName} (${SLOT_META[previewItem.slot].cn}) · 按 [${selectedLootIdx + 1}] 焊装`
      : 'ASSEMBLY COMPLETE · READY FOR SORTIE';

    container.innerHTML = `
      <div class="cockpit-shell">
        ${renderCenterHologramReticle(centerLabel, centerSub, stats.overloaded)}
        <div class="cockpit-layer" style="display:flex;flex-direction:column;justify-content:space-between;padding:14px 20px;">

          <!-- Top Military Cockpit Telemetry Strip -->
          <div class="hud-strip" style="display:flex;justify-content:space-between;align-items:center;padding:8px 16px;gap:14px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <span style="font-size:15px;font-weight:900;font-style:italic;letter-spacing:2px;color:#64efff;">SECTOR 0${stage} // ASSEMBLY BAY</span>
              <span style="font-size:10.5px;letter-spacing:1.2px;color:#8cb2c8;">A/D 试穿 · 1-3 焊装</span>
            </div>

            <div style="display:flex;align-items:center;gap:18px;font-size:12px;font-weight:900;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:10px;color:#8ab0c4;">ARMOR</span>
                <span style="color:#66efb0;">${Math.round(hp)}/${maxHp}</span>
              </div>
              <div style="display:flex;align-items:center;gap:5px;">
                ${CORE_CRYSTAL_SVG('#ffe45e')}
                <span style="color:#ffe45e;font-size:15px;">${energyCores}</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:10px;color:${stats.overloaded ? '#ff5640' : '#64efff'};">EN ${stats.enUsed}/${reactorCap}</span>
                ${renderSegmentedBar(stats.enUsed, reactorCap, 16, stats.overloaded)}
              </div>
              ${stats.overloaded ? `<div class="hazard-bar crit" style="padding:2px 8px;font-size:10.5px;color:#ff9480;letter-spacing:1px;">OVERLOAD</div>` : ''}
            </div>
          </div>

          <!-- Flanking Floating Assembly Columns (ZERO enclosing box!) -->
          <div style="display:flex;justify-content:space-between;align-items:center;flex:1;margin:10px 0;gap:16px;min-height:0;">

            <!-- LEFT: 5 Equipped Hardware Nodes -->
            <div style="width:clamp(290px, 29vw, 355px);display:flex;flex-direction:column;gap:7px;">
              <div style="display:flex;justify-content:space-between;align-items:center;padding:0 4px 4px;border-bottom:1px solid rgba(100,239,255,0.28);font-size:10.5px;font-weight:900;letter-spacing:2px;color:#64efff;">
                <span>HARDPOINTS // 5 SLOTS</span>
                <span style="color:#ffe45e;">[Q-T] EVOLVE</span>
              </div>
              ${slotRows}
            </div>

            <!-- RIGHT: Salvage Loot Modules & Kinetic Triggers -->
            <div style="width:clamp(300px, 30vw, 370px);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;padding:0 4px 4px;border-bottom:1px solid rgba(255,224,77,0.35);font-size:10.5px;font-weight:900;letter-spacing:2px;color:#ffe45e;">
                <span>SALVAGE POOL // 选 1 焊装</span>
                <span>${lootClaimed ? 'READY' : '未选转 +1◆'}</span>
              </div>
              ${lootCards}

              <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;">
                ${!lootClaimed ? `
                  <button class="cmd-trigger" id="btn-salvage" style="padding:7px 12px;font-size:12px;">
                    <span class="keycap">X</span>
                    <span>SALVAGE ALL // 全分解 +3◆ &amp; 32%修复</span>
                  </button>` : ''}
                <button class="cmd-trigger ${canExpand ? 'primary' : ''}" id="btn-reactor" ${canExpand ? '' : 'disabled'} style="padding:7px 12px;font-size:12px;">
                  <span class="keycap ${canExpand ? 'gold' : 'dim'}">F</span>
                  <span>REACTOR UP // +15 EN · +70 HP (-2◆)</span>
                </button>
                <button class="cmd-trigger ${lootClaimed ? 'primary' : ''}" id="btn-proceed" style="padding:9px 14px;font-size:13px;">
                  <span class="keycap ${lootClaimed ? 'gold' : ''}">ENTER</span>
                  <span>${stage === 6 && state.victoryAchieved ? 'MISSION COMPLETE // 凯旋结算 ▶' : `NEXT SORTIE // SECTOR 0${stage + 1} ▶`}</span>
                </button>
              </div>
            </div>

          </div>

          <!-- Bottom Minimal Telemetry Line -->
          <div style="display:flex;justify-content:space-between;font-size:10px;letter-spacing:1.8px;color:rgba(155,198,220,0.58);">
            <span>SYS.ASSEMBLY // LIVE 3D CHASSIS PROJECTION</span>
            <span>PURE KEYBOARD: [A/D] PREVIEW · [1-3] EQUIP · [X] SALVAGE · [Q/W/E/R/T] EVO · [F] EN+ · [ENTER] DEPLOY</span>
          </div>

        </div>
      </div>
    `;

    container.querySelectorAll('[data-evolve]').forEach((btn) => {
      btn.onclick = () => game.evolveSlot(btn.dataset.evolve);
    });
    container.querySelectorAll('[data-loot-idx]').forEach((el) => {
      const idx = Number(el.dataset.lootIdx);
      el.onmouseenter = () => {
        if (selectedLootIdx !== idx) {
          selectedLootIdx = idx;
          render();
        }
      };
      el.onclick = () => game.pickLoot(idx);
    });
    const salvageBtn = container.querySelector('#btn-salvage');
    if (salvageBtn) salvageBtn.onclick = () => game.salvageAllLoot();
    container.querySelector('#btn-reactor').onclick = () => game.expandReactor();
    container.querySelector('#btn-proceed').onclick = () => game.proceedFromHangar();
  }

  function renderSectorSelect() {
    const choices = state.nextSectorChoices;
    if (selectedSectorIdx >= choices.length) selectedSectorIdx = 0;

    const cards = choices.map((sec, idx) => `
      <div class="radar-node ${idx === selectedSectorIdx ? 'active' : ''}" data-sec-idx="${idx}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="keycap ${idx === selectedSectorIdx ? 'gold' : ''}">${idx + 1}</span>
            <span style="font-size:11px;font-weight:900;letter-spacing:2px;color:#64efff;">VECTOR ${idx === 0 ? 'ALPHA' : 'BRAVO'}</span>
          </div>
          <span class="hazard-bar" style="padding:2px 8px;font-size:10px;font-weight:900;color:#ffe45e;letter-spacing:1px;">${sec.badge}</span>
        </div>
        <div style="font-size:21px;font-weight:900;font-style:italic;color:#f2fbff;letter-spacing:1px;margin-bottom:6px;">${sec.title}</div>
        <div style="font-size:12px;color:#a8cadc;line-height:1.5;margin-bottom:14px;">${sec.subtitle}</div>
        <div style="padding:8px 10px;background:rgba(4,12,20,0.84);border-left:3px solid #ffe45e;font-size:11.5px;color:#ffe680;">
          <span style="font-size:9.5px;letter-spacing:1.5px;color:#9cc0d4;display:block;margin-bottom:2px;">SALVAGE INTEL // 掉落情报</span>
          ${sec.dropHint}
        </div>
        <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;letter-spacing:1.5px;color:#64efff;">
          <span>ENGAGE SECTOR ▶</span>
          <span style="color:rgba(155,198,220,0.6);">[KEY ${idx + 1} / ENTER]</span>
        </div>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="cockpit-shell" style="background:radial-gradient(circle at 50% 50%, rgba(8,22,34,0.58) 0%, rgba(4,8,14,0.88) 80%);">
        <!-- Tactical Night Radar Background Grid SVG -->
        <svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.42;" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">
          <circle cx="640" cy="360" r="140" fill="none" stroke="#64efff" stroke-opacity="0.22" stroke-dasharray="4 8"/>
          <circle cx="640" cy="360" r="280" fill="none" stroke="#64efff" stroke-opacity="0.18"/>
          <circle cx="640" cy="360" r="440" fill="none" stroke="#64efff" stroke-opacity="0.12" stroke-dasharray="14 10"/>
          <line x1="0" y1="360" x2="1280" y2="360" stroke="#64efff" stroke-opacity="0.14"/>
          <line x1="640" y1="0" x2="640" y2="720" stroke="#64efff" stroke-opacity="0.14"/>
          <!-- Flight trajectory vectors from bottom center to Alpha / Bravo nodes -->
          <path d="M 640 620 L 420 430 M 640 620 L 860 430" stroke="#ffbe42" stroke-width="1.8" stroke-dasharray="6 6" stroke-opacity="0.65"/>
          <polygon points="640,608 650,624 640,632 630,624" fill="#64efff"/>
        </svg>

        <div class="cockpit-layer" style="display:flex;flex-direction:column;justify-content:center;align-items:center;padding:28px;">
          <div style="width:min(920px, 92vw);">
            <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:16px;border-bottom:1px solid rgba(100,239,255,0.35);padding-bottom:8px;">
              <div>
                <div style="font-size:11px;letter-spacing:3px;color:#64efff;font-weight:900;">TACTICAL RADAR // NEXT DEPLOYMENT</div>
                <div style="font-size:28px;font-weight:900;font-style:italic;letter-spacing:2px;color:#f2fbff;">SECTOR 0${state.stage} — 选择突击航线</div>
              </div>
              <div style="font-size:11px;letter-spacing:1.5px;color:#ffe45e;font-weight:800;">[A/D] 切换航线 · [1 / 2 / ENTER] 突入</div>
            </div>
            <div style="display:flex;gap:22px;">${cards}</div>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-sec-idx]').forEach((el) => {
      const idx = Number(el.dataset.secIdx);
      el.onmouseenter = () => { if (selectedSectorIdx !== idx) { selectedSectorIdx = idx; render(); } };
      el.onclick = () => game.selectSector(idx);
    });
  }

  function renderCodex() {
    const allParts = Object.values(PARTS_DB).filter((p) => codexSlotFilter === 'all' || p.slot === codexSlotFilter);
    const unlockedStarterMode = state.meta.runsCompleted > 0;

    const filterBtns = ['all', ...SLOTS].map((f) => `
      <button class="cmd-trigger ${codexSlotFilter === f ? 'primary' : ''}" data-filter="${f}" style="padding:5px 12px;font-size:11px;gap:6px;">
        <span>${f === 'all' ? 'ALL' : SLOT_META[f].cn}</span>
      </button>
    `).join('');

    const items = allParts.map((p) => {
      const found = state.meta.discovered.includes(p.id);
      const maxT = state.meta.maxTiers[p.id] ?? 0;
      const isStarter = state.meta.selectedStarterPart === p.id;
      const rCol = found ? RARITY_COLORS[p.rarity] : '#4a5a68';
      return `
        <div class="slot-node" data-codex-id="${p.id}" style="cursor:${found ? 'pointer' : 'default'};opacity:${found ? 1 : 0.42};border-left-color:${isStarter ? '#ffe45e' : rCol};">
          <div class="slot-icon" style="border:1px solid ${rCol}66;">${SLOT_SVG[p.slot](rCol)}</div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span style="font-size:12px;font-weight:900;color:${rCol};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${found ? p.cnName : 'UNKNOWN // 未拆解蓝图'}</span>
              <span style="font-size:10px;color:#8cb2c8;">${found ? p.enCost + ' EN' : '--'}</span>
            </div>
            <div style="font-size:10px;color:#9fc0d4;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${found ? p.desc : '战区定向拆件解锁该机甲部件'}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:9.5px;color:#7fa2b8;">
              <span>${found ? renderTierPips(maxT) : 'LOCKED'}</span>
              ${state.devUnlocked
                ? `<span style="color:${state.equipped && state.equipped[p.slot].id === p.id ? '#ffe45e' : '#64efff'};font-weight:900;">${state.equipped && state.equipped[p.slot].id === p.id ? '★ EQUIPPED (OD)' : 'CLICK 满阶直装'}</span>`
                : found && unlockedStarterMode && p.rarity > 0
                  ? `<span style="color:${isStarter ? '#ffe45e' : '#64efff'};font-weight:900;">${isStarter ? '★ STARTER' : 'SET STARTER'}</span>`
                  : `<span>${SLOT_META[p.slot].label}</span>`}
            </div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="cockpit-shell">
        <div class="cockpit-layer" style="display:flex;justify-content:flex-end;padding:18px 24px;background:linear-gradient(90deg, transparent 0%, rgba(5,10,18,0.88) 44%);">
          <div style="width:min(660px, 56vw);height:100%;display:flex;flex-direction:column;gap:10px;">
            <div class="hud-strip" style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;">
              <div>
                <div style="font-size:16px;font-weight:900;font-style:italic;letter-spacing:2px;color:#64efff;">BLUEPRINT ARCHIVE // ${state.meta.discovered.length} / ${Object.keys(PARTS_DB).length} ${state.devUnlocked ? '· [DEV 自由拼装]' : ''}</div>
                <div style="font-size:10.5px;color:#9cc0d4;">${state.devUnlocked ? '点击任意部件立即满阶(OVERDRIVE)焊装到左侧 3D 机体 · 按 [B] 直接携带此神机迎战 MA-09！' : `悬停部件左侧 3D 实时试穿 · ${unlockedStarterMode ? '点击可设为开局蓝图' : '按 [F8] 可开启全图鉴自由试装后门'}`}</div>
              </div>
              <div style="display:flex;gap:8px;flex-shrink:0;">
                ${state.devUnlocked ? `<button class="cmd-trigger danger" id="btn-dev-ma" style="padding:6px 12px;font-size:11px;white-space:nowrap;"><span class="keycap red">B</span><span>战 MA-09</span></button>` : ''}
                <button class="cmd-trigger" id="btn-close-codex" style="padding:6px 12px;font-size:11px;white-space:nowrap;"><span class="keycap">ESC</span><span>返回</span></button>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">${filterBtns}</div>
            <div style="display:grid;grid-template-columns:repeat(2, minmax(0, 1fr));gap:7px;overflow-y:auto;padding-right:4px;">
              ${items}
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-close-codex').onclick = () => game.closeCodex();
    const devMaBtn = container.querySelector('#btn-dev-ma');
    if (devMaBtn) devMaBtn.onclick = () => game.spawnMABossEncounter();
    container.querySelectorAll('[data-filter]').forEach((b) => {
      b.onclick = () => { codexSlotFilter = b.dataset.filter; render(); };
    });
    container.querySelectorAll('[data-codex-id]').forEach((el) => {
      const pid = el.dataset.codexId;
      if (!state.meta.discovered.includes(pid) && !state.devUnlocked) return;
      el.onmouseenter = () => game.setPreviewPart(pid);
      el.onclick = () => {
        if (state.devUnlocked) game.devEquipPart(pid, 2);
        else if (unlockedStarterMode) game.setStarterBlueprint(pid);
      };
    });
  }

  function renderVictory() {
    container.innerHTML = `
      <div class="cockpit-shell" style="background:radial-gradient(circle at 50% 50%, rgba(12,32,46,0.45), rgba(4,8,14,0.88));">
        <div class="cockpit-layer" style="display:flex;justify-content:center;align-items:center;">
          <div class="armor-plate amber" style="width:560px;padding:26px 32px;">
            <div class="hazard-bar" style="padding:4px 12px;font-size:11px;font-weight:900;letter-spacing:2.5px;color:#ffe45e;margin-bottom:12px;">
              OPERATION COMPLETE // MA-09 ECLIPSE DESTROYED
            </div>
            <div style="font-size:38px;font-weight:900;font-style:italic;letter-spacing:3px;color:#64efff;">MISSION ACCOMPLISHED</div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0;padding:12px 0;border-top:1px solid rgba(100,239,255,0.2);border-bottom:1px solid rgba(100,239,255,0.2);text-align:center;">
              <div><div style="font-size:10px;color:#8cb2c8;">KILLS</div><div style="font-size:22px;font-weight:900;color:#fff;">${state.kills}</div></div>
              <div><div style="font-size:10px;color:#8cb2c8;">PART BREAKS</div><div style="font-size:22px;font-weight:900;color:#ffe45e;">${state.partBreaksRun}</div></div>
              <div><div style="font-size:10px;color:#8cb2c8;">PARRIES</div><div style="font-size:22px;font-weight:900;color:#64efff;">${state.parries}</div></div>
              <div><div style="font-size:10px;color:#8cb2c8;">EVADES</div><div style="font-size:22px;font-weight:900;color:#7ef2a6;">${state.evades}</div></div>
            </div>
            <div style="font-size:11.5px;color:#ffe680;margin-bottom:18px;">★ 已永久解锁：可在蓝图图鉴中任选 1 件已收集部件作为下局初始装备！</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <button class="cmd-trigger primary" id="btn-endless"><span class="keycap gold">ENTER</span><span>ENDLESS ABYSS // 突入无尽深渊 (SECTOR 07+)</span></button>
              <button class="cmd-trigger" id="btn-newrun"><span class="keycap">R</span><span>NEW SORTIE // 返回废土开启新周目</span></button>
            </div>
          </div>
        </div>
      </div>
    `;
    container.querySelector('#btn-endless').onclick = () => game.continueEndless();
    container.querySelector('#btn-newrun').onclick = () => game.startNewRun();
  }

  function renderGameOver() {
    container.innerHTML = `
      <div class="cockpit-shell" style="background:radial-gradient(circle at 50% 50%, rgba(46,10,10,0.48), rgba(4,7,12,0.90));">
        <div class="cockpit-layer" style="display:flex;justify-content:center;align-items:center;">
          <div class="armor-plate red" style="width:540px;padding:26px 32px;">
            <div class="hazard-bar crit" style="padding:4px 12px;font-size:11px;font-weight:900;letter-spacing:2.5px;color:#ff9480;margin-bottom:12px;">
              SIGNAL LOST // SECTOR 0${state.stage}
            </div>
            <div style="font-size:40px;font-weight:900;font-style:italic;letter-spacing:3px;color:#ff5640;">UNIT DESTROYED</div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0;padding:12px 0;border-top:1px solid rgba(255,86,64,0.28);border-bottom:1px solid rgba(255,86,64,0.28);text-align:center;">
              <div><div style="font-size:10px;color:#b89898;">SECTOR</div><div style="font-size:22px;font-weight:900;color:#fff;">0${state.stage}</div></div>
              <div><div style="font-size:10px;color:#b89898;">KILLS</div><div style="font-size:22px;font-weight:900;color:#fff;">${state.kills}</div></div>
              <div><div style="font-size:10px;color:#b89898;">BREAKS</div><div style="font-size:22px;font-weight:900;color:#ffe45e;">${state.partBreaksRun}</div></div>
              <div><div style="font-size:10px;color:#b89898;">PARRIES</div><div style="font-size:22px;font-weight:900;color:#64efff;">${state.parries}</div></div>
            </div>
            <div style="font-size:11.5px;color:#b6d0e0;margin-bottom:16px;">新拆解的部件已永久收录至蓝图图鉴 (${state.meta.discovered.length}/${Object.keys(PARTS_DB).length})</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <button class="cmd-trigger primary" id="btn-retry"><span class="keycap gold">R</span><span>REDEPLOY // 重新以废土素体出击</span></button>
              <button class="cmd-trigger" id="btn-codex2"><span class="keycap">C</span><span>ARCHIVE // 查看蓝图图鉴</span></button>
            </div>
          </div>
        </div>
      </div>
    `;
    container.querySelector('#btn-retry').onclick = () => game.startNewRun();
    container.querySelector('#btn-codex2').onclick = () => game.openCodex();
  }

  function handleKeyDown(e) {
    const mode = game.mode;
    if (mode === 'combat') return false;

    if (mode === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); game.startNewRun(); return true; }
      if (e.code === 'KeyC' || e.code === 'KeyG') { e.preventDefault(); game.openCodex(); return true; }
      if (e.code === 'KeyB') { e.preventDefault(); game.spawnMABossEncounter(); return true; }
      return true;
    }

    if (mode === 'hangar') {
      if (!state.lootClaimed && state.lootPool.length) {
        if (e.code === 'Digit1') { game.pickLoot(0); return true; }
        if (e.code === 'Digit2') { game.pickLoot(1); return true; }
        if (e.code === 'Digit3') { game.pickLoot(2); return true; }
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          selectedLootIdx = (selectedLootIdx - 1 + state.lootPool.length) % state.lootPool.length;
          render();
          return true;
        }
        if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          selectedLootIdx = (selectedLootIdx + 1) % state.lootPool.length;
          render();
          return true;
        }
        if (e.code === 'KeyX') { game.salvageAllLoot(); return true; }
      }
      if (e.code === 'KeyQ') { game.evolveSlot('head'); return true; }
      if (e.code === 'KeyW') { game.evolveSlot('arms'); return true; }
      if (e.code === 'KeyE') { game.evolveSlot('legs'); return true; }
      if (e.code === 'KeyR') { game.evolveSlot('backpack'); return true; }
      if (e.code === 'KeyT') { game.evolveSlot('weapon'); return true; }
      if (e.code === 'KeyF') { game.expandReactor(); return true; }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (!state.lootClaimed && state.lootPool[selectedLootIdx]) game.pickLoot(selectedLootIdx);
        else game.proceedFromHangar();
        return true;
      }
      return true;
    }

    if (mode === 'sector_select') {
      if (e.code === 'Digit1') { game.selectSector(0); return true; }
      if (e.code === 'Digit2') { game.selectSector(1); return true; }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyD' || e.code === 'ArrowRight') {
        selectedSectorIdx = (selectedSectorIdx + 1) % Math.max(1, state.nextSectorChoices.length);
        render();
        return true;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        game.selectSector(selectedSectorIdx);
        return true;
      }
      return true;
    }

    if (mode === 'codex') {
      if (e.code === 'Escape' || e.code === 'KeyC') { game.closeCodex(); return true; }
      if (e.code === 'KeyB' && state.devUnlocked) { game.spawnMABossEncounter(); return true; }
      return true;
    }

    if (mode === 'victory') {
      if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); game.continueEndless(); return true; }
      if (e.code === 'KeyR') { game.startNewRun(); return true; }
      return true;
    }

    if (mode === 'gameover') {
      if (e.code === 'KeyR' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); game.startNewRun(); return true; }
      if (e.code === 'KeyC') { game.openCodex(); return true; }
      return true;
    }

    return false;
  }

  game.setOnStateChange(render);
  return { render, handleKeyDown };
}
