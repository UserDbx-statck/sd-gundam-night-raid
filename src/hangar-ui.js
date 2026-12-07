// Game-Native Diegetic UI (Armored Core 3D Spatial Leader-Lines + Tarkov Grid Inventory + [M] Apocalyptic Continent Map!)
// ZERO web-page card lists, ZERO emojis — pure vector blueprint silhouettes, beveled armor tiles, green/red stat delta comparisons & Canvas tactical map!

import { MODULAR_SLOTS, PAINT_SCHEMES } from './modular-mecha.js';
import {
  RARITY_META, EVO_TIERS, MODULAR_PART_SPECS,
  TURRET_UPGRADES, SHIELD_UPGRADES, GARRISON_UPGRADES,
  isStarterFreePart, computeModularCombatStats,
} from './world-state.js';

// Crisp Game-Native SVG Blueprint Silhouettes (7 Equipment Slots, ZERO emojis!)
const SLOT_SVG = {
  head: (c) => `<svg viewBox="0 0 28 28" fill="none" stroke="${c}" stroke-width="1.8"><path d="M7 20V11L11 7h6l4 4v9H7z" fill="${c}" fill-opacity="0.14"/><path d="M14 9L5 3M14 9l9-6"/><rect x="10" y="13" width="8" height="2.6" fill="${c}" stroke="none"/></svg>`,
  body: (c) => `<svg viewBox="0 0 28 28" fill="none" stroke="${c}" stroke-width="1.8"><path d="M6 6h16l-2 9-6 7-6-7L6 6z" fill="${c}" fill-opacity="0.14"/><path d="M10 10h8M14 6v16"/></svg>`,
  arms: (c) => `<svg viewBox="0 0 28 28" fill="none" stroke="${c}" stroke-width="1.8"><path d="M4 9l6-3h8l6 3-2 7-5-1v7h-6v-7l-5 1-2-7z" fill="${c}" fill-opacity="0.14"/></svg>`,
  backpack: (c) => `<svg viewBox="0 0 28 28" fill="none" stroke="${c}" stroke-width="1.8"><path d="M10 8h8v12h-8z" fill="${c}" fill-opacity="0.14"/><path d="M10 10L3 5v10l7 3M18 10l7-5v10l-7 3"/></svg>`,
  ranged: (c) => `<svg viewBox="0 0 28 28" fill="none" stroke="${c}" stroke-width="1.8"><path d="M3 13h17l4-2v4l-4-1H12l-2 7H6l2-6H3v-2z" fill="${c}" fill-opacity="0.16"/><path d="M7 10h9"/></svg>`,
  melee: (c) => `<svg viewBox="0 0 28 28" fill="none" stroke="${c}" stroke-width="1.8"><path d="M5 23L21 7l3-3-1 5-16 16-2-2z" fill="${c}" fill-opacity="0.16"/><path d="M13 11l4 4"/></svg>`,
  shield: (c) => `<svg viewBox="0 0 28 28" fill="none" stroke="${c}" stroke-width="1.8"><path d="M14 3l9 4v7c0 6-4 9-9 11-5-2-9-5-9-11V7l9-4z" fill="${c}" fill-opacity="0.16"/><path d="M14 8v11M9 12h10"/></svg>`,
};

const KIT_TAG = {
  base: '素体', iron: '铁卫', crimson: '赤曜', qinglong: '青龙', baihu: '白虎', goldwing: '金翼', abyss: '赤狱', none: '空槽',
};

export function createHangarUI(container, game) {
  let state = game.getUIState();
  let slotFilter = 'all';
  let hoveredStashUid = null;

  function render() {
    state = game.getUIState();
    const mode = state.mode;
    if (mode === 'world') {
      container.className = '';
      container.innerHTML = '';
      return;
    }
    container.className = 'active';
    if (mode === 'title') renderTitle();
    else if (mode === 'base_hangar') renderSpatialHangar();
    else if (mode === 'world_map') renderContinentMap();
    else if (mode === 'kia') renderKiaOverlay();
  }

  // ─── 1. GAME-NATIVE FULL-BLEED TITLE SCREEN (Zero Web Cards, 80% Open 3D Scene!) ───
  function renderTitle() {
    const { profile, stats } = state;
    const isStarter = stats.nonStarterCount === 0;

    container.innerHTML = `
      <div class="cockpit-shell" style="background:linear-gradient(90deg, rgba(4,8,14,0.84) 0%, rgba(4,8,14,0.22) 48%, rgba(4,8,14,0.08) 100%);">
        <div class="cockpit-layer" style="display:flex;flex-direction:column;justify-content:space-between;padding:42px 54px;">
          <div>
            <div style="display:flex;align-items:center;gap:12px;font-size:11px;letter-spacing:4px;color:#64efff;font-weight:900;">
              <span style="width:36px;height:2px;background:#64efff;display:inline-block;"></span>
              INFINITE APOCALYPTIC EXTRACTION PROTOCOL
            </div>
            <div style="font-size:62px;font-weight:900;font-style:italic;letter-spacing:4px;line-height:0.96;margin-top:10px;color:#f4fcff;text-shadow:0 0 32px rgba(100,239,255,0.38), 4px 4px 0 rgba(8,22,34,0.95);">
              SD GUNDAM<br/><span style="color:#ffbe42;font-size:44px;letter-spacing:8px;">NIGHT RAID</span>
            </div>
            <div style="margin-top:14px;font-size:11.5px;letter-spacing:2px;color:rgba(175,212,232,0.78);">
              ${isStarter ? 'UNIT // 7槽白装废土机甲 (小手枪 · 铁管短刃 · 老旧推进包)' : `CUSTOM UNIT // ${stats.nonStarterCount}/7 实模武装 · ${stats.meleeStyleLabel} · ◆${profile.cores}`}
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:flex-end;">
            <div style="display:flex;flex-direction:column;gap:10px;width:330px;">
              <button class="cmd-trigger primary" id="btn-launch" style="padding:13px 20px;font-size:15px;">
                <span class="keycap gold">ENTER</span>
                <span>开始末日远征</span>
              </button>
              <button class="cmd-trigger" id="btn-open-base" style="padding:11px 18px;font-size:13.5px;">
                <span class="keycap">E</span>
                <span>进入基地整备</span>
              </button>
              <button class="cmd-trigger danger" id="btn-reset-save" style="padding:9px 18px;font-size:12px;">
                <span class="keycap red">R</span>
                <span>重置白装新手存档</span>
              </button>
            </div>

            <div style="text-align:right;font-size:10.5px;letter-spacing:2px;color:rgba(160,205,228,0.62);line-height:1.85;">
              <div>[WASD] 移动 · [K] 近战 · [J] 射击 · [U/I] 技能</div>
              <div>[E] 基地/信标撤离 · [M] 末日大地图 · [F9] 7机全神装演示</div>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-launch').onclick = () => game.launchFromTitle();
    container.querySelector('#btn-open-base').onclick = () => game.openBaseHangar('workshop');
    container.querySelector('#btn-reset-save').onclick = () => game.resetSaveFresh();
  }

  // ─── 2. ARMORED CORE 3D SPATIAL HANGAR + TARKOV GRID INVENTORY + GREEN/RED STAT DELTA ───
  function renderStatDeltaHtml(candItem) {
    if (!candItem) return '';
    const curStats = state.stats;
    const simSlots = { ...state.profile.equippedSlots, [candItem.slot]: candItem };
    const newStats = computeModularCombatStats(simSlots);
    const rm = RARITY_META[candItem.rarity] || RARITY_META.common;
    const spec = (MODULAR_PART_SPECS[candItem.slot] && MODULAR_PART_SPECS[candItem.slot][candItem.partId]) || {};
    const evo = EVO_TIERS[Math.min(2, candItem.tier || 0)];

    const row = (label, cur, next, unit = '', lowerBetter = false) => {
      const diff = +(next - cur).toFixed(2);
      if (Math.abs(diff) < 0.01 && cur === 0) return '';
      const good = lowerBetter ? diff < 0 : diff > 0;
      const col = Math.abs(diff) < 0.01 ? '#8aa8bc' : good ? '#4ade80' : '#f87171';
      const arrow = Math.abs(diff) < 0.01 ? '=' : diff > 0 ? '▲' : '▼';
      return `<div style="display:flex;justify-content:space-between;font-size:10.5px;line-height:1.55;">
        <span style="color:#8db0c4;">${label}</span>
        <span style="color:${col};font-weight:900;">${cur}${unit} → ${next}${unit} ${arrow}</span>
      </div>`;
    };

    const affixRows = (candItem.affixes || []).map((a) =>
      `<div style="font-size:10.5px;color:#7dd3fc;font-weight:800;">+ ${a.label} ${a.sign}${a.val}${a.unit}</div>`
    ).join('');

    return `
      <div class="armor-plate" style="position:fixed;right:clamp(340px, 31vw, 415px);top:74px;width:250px;padding:12px 14px;border-left-color:${rm.color};background:rgba(4,10,18,0.94);z-index:30;pointer-events:none;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:9.5px;font-weight:900;letter-spacing:1.5px;color:${rm.color};">${rm.label}</span>
          <span style="font-size:9.5px;font-weight:900;color:${evo.color};">${evo.label}</span>
        </div>
        <div style="font-size:14.5px;font-weight:900;color:${rm.color};margin-top:2px;">${candItem.name}</div>
        <div style="font-size:10px;color:#9cc0d4;margin:3px 0 7px;">${spec.desc || ''}</div>
        ${affixRows ? `<div style="padding:5px 0;border-top:1px solid rgba(100,239,255,0.2);border-bottom:1px solid rgba(100,239,255,0.2);margin-bottom:7px;">${affixRows}</div>` : ''}
        ${row('护甲 HP', curStats.maxHp, newStats.maxHp)}
        ${row('移动速度', Math.round(curStats.speedMul * 100), Math.round(newStats.speedMul * 100), '%')}
        ${row('攻击速度', Math.round(curStats.atkSpdMul * 100), Math.round(newStats.atkSpdMul * 100), '%')}
        ${row('远程攻击', curStats.wpnDmg, newStats.wpnDmg)}
        ${row('近战威力', curStats.meleeDmg, newStats.meleeDmg)}
        ${candItem.slot === 'melee' ? row('近战破盾/失衡', curStats.meleeStagger, newStats.meleeStagger) : ''}
        ${candItem.slot === 'melee' ? row('命中回能', curStats.meleeBoostGain, newStats.meleeBoostGain) : ''}
        ${row('U技能范围', curStats.uRange, newStats.uRange, 'm')}
        ${row('U技能威力', curStats.uPower, newStats.uPower)}
        ${newStats.uCd > 0 ? row('U技能冷却', curStats.uCd || 9, newStats.uCd, 's', true) : ''}
        ${row('I技能威力', curStats.iPower, newStats.iPower)}
        ${candItem.slot === 'melee' ? `<div style="margin-top:4px;font-size:10px;color:#34d399;font-weight:900;">流派: ${newStats.meleeStyleLabel} · 2×破盾 · 命中回能</div>` : ''}
        <div style="margin-top:7px;font-size:9.5px;color:#ffe45e;letter-spacing:1px;">[左键点击] 立即焊装 · [右键] 分解换晶核</div>
      </div>
    `;
  }

  function renderSpatialHangar() {
    const { hangarTab, profile, stats, playerBase, rivalBases, customBuild } = state;
    const hoveredItem = hoveredStashUid ? profile.stashParts.find((it) => it.uid === hoveredStashUid) : null;

    const topBar = `
      <div class="hud-strip" style="display:flex;justify-content:space-between;align-items:center;padding:7px 18px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="font-size:14px;font-weight:900;font-style:italic;letter-spacing:2.5px;color:#64efff;">BASE HANGAR // ${playerBase.name.split(' ')[0]}</span>
          <button class="cmd-trigger ${hangarTab === 'workshop' ? 'primary' : ''}" id="tab-workshop" style="padding:5px 14px;font-size:11.5px;gap:6px;">
            <span class="keycap ${hangarTab === 'workshop' ? 'gold' : ''}">1</span><span>机甲整备</span>
          </button>
          <button class="cmd-trigger ${hangarTab === 'defense' ? 'primary' : ''}" id="tab-defense" style="padding:5px 14px;font-size:11.5px;gap:6px;">
            <span class="keycap ${hangarTab === 'defense' ? 'gold' : ''}">2</span><span>要塞防卫</span>
          </button>
          <button class="cmd-trigger" id="btn-open-map" style="padding:5px 14px;font-size:11.5px;gap:6px;">
            <span class="keycap">M</span><span>末日大地图 / 空投</span>
          </button>
        </div>
        <div style="display:flex;align-items:center;gap:16px;font-size:12px;font-weight:900;">
          <span style="color:#ffe45e;letter-spacing:1px;">CORES ◆ ${profile.cores}</span>
          <button class="cmd-trigger" id="btn-sortie-out" style="padding:5px 14px;font-size:11.5px;">
            <span class="keycap">E / ESC</span><span>出击大世界</span>
          </button>
        </div>
      </div>
    `;

    let mainContent = '';
    if (hangarTab === 'workshop') {
      // LEFT COLUMN: 7 Spatial Callout Nodes connected via Live 3D Leader-Lines to your spinning .glb mech!
      const slotCallouts = MODULAR_SLOTS.map((sl) => {
        const it = profile.equippedSlots[sl.key];
        const rm = RARITY_META[it?.rarity || 'common'] || RARITY_META.common;
        const evo = EVO_TIERS[Math.min(2, it.tier || 0)];
        const isStarter = isStarterFreePart(sl.key, it.partId);
        const canEvo = !isStarter && it.tier < 2 && profile.cores >= evo.costNext;
        const active = slotFilter === sl.key;
        const affCnt = (it.affixes || []).length;

        return `
          <div data-anchor-slot="${sl.key}" data-anchor-color="${rm.color}" data-filter-slot="${sl.key}"
               style="position:relative;display:flex;align-items:center;gap:7px;padding:5px 8px;cursor:pointer;
                      background:${active ? 'rgba(54,42,14,0.88)' : 'rgba(5,12,20,0.78)'};
                      border-left:3px solid ${active ? '#ffe45e' : rm.color};
                      border-bottom:1px solid rgba(100,239,255,0.14);
                      clip-path:polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%);">
            <div style="width:26px;height:26px;flex-shrink:0;border:1px solid ${rm.color}55;background:rgba(4,9,15,0.9);display:flex;align-items:center;justify-content:center;">
              ${(SLOT_SVG[sl.key] || SLOT_SVG.melee)(rm.color)}
            </div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                <span style="font-size:11px;font-weight:900;color:${rm.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.name}</span>
                <span style="font-size:8.5px;color:#7ca4bc;">${sl.code}</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px;">
                <span style="font-size:9px;color:${evo.color};font-weight:800;">${evo.label}${affCnt > 0 ? ` · ${affCnt}词条` : ''}</span>
                <div style="display:flex;gap:4px;">
                  ${!isStarter ? `<button data-unequip="${sl.key}" style="background:rgba(20,30,42,0.9);border:1px solid #476072;color:#b8d4e6;font-size:8.5px;padding:1px 5px;cursor:pointer;">入库</button>` : ''}
                  ${!isStarter && it.tier < 2
                    ? `<button data-evolve="${sl.key}" ${canEvo ? '' : 'disabled'} style="background:${canEvo ? 'rgba(92,68,14,0.92)' : 'rgba(18,24,32,0.6)'};border:1px solid ${canEvo ? '#ffe45e' : '#354554'};color:${canEvo ? '#ffe45e' : '#667'};font-size:8.5px;font-weight:900;padding:1px 5px;cursor:${canEvo ? 'pointer' : 'not-allowed'};">进阶-${evo.costNext}◆</button>`
                    : (!isStarter ? `<span style="font-size:8.5px;color:#ffe45e;font-weight:900;">MAX</span>` : '')}
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      // RIGHT COLUMN: Compact Tarkov-Style Beveled Equipment Grid (4x4+ icon tiles, zero web text-card lists!)
      const filtered = profile.stashParts.filter((it) => slotFilter === 'all' || it.slot === slotFilter);
      const totalCells = Math.max(16, Math.ceil(filtered.length / 4) * 4);
      let gridHtml = '';
      for (let i = 0; i < totalCells; i++) {
        const it = filtered[i];
        if (!it) {
          gridHtml += `<div style="aspect-ratio:1;background:rgba(4,9,15,0.52);border:1px solid rgba(75,115,140,0.16);"></div>`;
        } else {
          const rm = RARITY_META[it.rarity] || RARITY_META.common;
          const isHov = hoveredStashUid === it.uid;
          const dots = '•'.repeat((it.affixes || []).length);
          gridHtml += `
            <div data-grid-uid="${it.uid}"
                 style="position:relative;aspect-ratio:1;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;
                        background:${isHov ? 'rgba(22,52,72,0.92)' : 'rgba(8,17,28,0.86)'};
                        border:1.5px solid ${isHov ? '#ffffff' : rm.color};
                        box-shadow:inset 0 0 12px ${rm.color}28;
                        clip-path:polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);">
              <div style="width:32px;height:32px;">${(SLOT_SVG[it.slot] || SLOT_SVG.melee)(rm.color)}</div>
              <div style="font-size:9.5px;font-weight:900;color:${rm.color};margin-top:2px;letter-spacing:0.5px;">${KIT_TAG[it.partId] || it.partId}</div>
              ${it.tier > 0 ? `<span style="position:absolute;top:2px;right:4px;font-size:9px;font-weight:900;color:#ffe45e;">+${it.tier}</span>` : ''}
              ${dots ? `<span style="position:absolute;bottom:1px;left:4px;font-size:10px;color:#7dd3fc;line-height:1;">${dots}</span>` : ''}
            </div>
          `;
        }
      }

      const paintSwatches = Object.values(PAINT_SCHEMES).map((p) => `
        <button data-paint="${p.id}" title="${p.name}"
                style="flex:1;height:18px;cursor:pointer;border:1.5px solid ${profile.paint === p.id ? '#fff' : 'rgba(100,140,165,0.3)'};background:${p.accent};opacity:${profile.paint === p.id ? 1 : 0.65};"></button>
      `).join('');

      mainContent = `
        ${renderStatDeltaHtml(hoveredItem)}
        <div style="display:flex;justify-content:space-between;align-items:center;flex:1;margin:8px 0;min-height:0;">
          <!-- LEFT: 7 Spatial Socket Callouts (Tracked to 3D Mech via Canvas Leader Lines!) -->
          <div style="width:248px;display:flex;flex-direction:column;gap:5px;">
            ${slotCallouts}
          </div>

          <!-- RIGHT: Compact Tarkov-Style Equipment Grid + Paint Bar -->
          <div style="width:clamp(290px, 27vw, 340px);display:flex;flex-direction:column;gap:8px;max-height:100%;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(100,239,255,0.28);padding-bottom:4px;font-size:10.5px;font-weight:900;letter-spacing:1.5px;color:#64efff;">
              <span>STASH GRID // ${filtered.length} 件</span>
              ${slotFilter !== 'all' ? `<button id="btn-clear-filter" style="background:none;border:none;color:#ffe45e;font-size:10px;font-weight:900;cursor:pointer;">[显示全部]</button>` : `<span style="color:#8cb2c8;">左键焊装 · 右键分解</span>`}
            </div>
            <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:6px;overflow-y:auto;padding:2px;">
              ${gridHtml}
            </div>
            <div style="background:rgba(5,12,20,0.82);border-left:2px solid #64efff;padding:7px 9px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;font-size:9.5px;font-weight:900;letter-spacing:1px;color:#8cb2c8;">
                <span>涂装方案</span>
                <button id="btn-toggle-ion" style="background:none;border:1px solid ${customBuild.ionFx ? '#ffe45e' : '#456'};color:${customBuild.ionFx ? '#ffe45e' : '#79a'};font-size:9px;padding:1px 6px;cursor:pointer;font-weight:900;">ION FX: ${customBuild.ionFx ? 'ON' : 'OFF'}</button>
              </div>
              <div style="display:flex;gap:4px;">${paintSwatches}</div>
            </div>
          </div>
        </div>
      `;
    } else {
      // TAB 2: STREAMLINED BASE DEFENSE MODULES (No Web Cards!)
      const tCur = TURRET_UPGRADES[playerBase.turretLevel], tNext = TURRET_UPGRADES[playerBase.turretLevel + 1];
      const sCur = SHIELD_UPGRADES[playerBase.shieldLevel], sNext = SHIELD_UPGRADES[playerBase.shieldLevel + 1];
      const gCur = GARRISON_UPGRADES[playerBase.garrisonLevel], gNext = GARRISON_UPGRADES[playerBase.garrisonLevel + 1];
      const makeDefRow = (key, code, title, lv, curD, nextS) => {
        const can = nextS && profile.cores >= nextS.cost;
        return `
          <div style="background:rgba(5,12,20,0.84);border-left:3px solid ${nextS ? '#64efff' : '#ffe45e'};padding:10px 14px;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:12.5px;font-weight:900;color:#e8f9ff;letter-spacing:1px;">${code} // ${title}</span>
              <span style="font-size:11px;font-weight:900;color:#ffe45e;">LV.${lv} / 5</span>
            </div>
            <div style="font-size:10.5px;color:#8cb2c8;margin-top:3px;">${curD}</div>
            ${nextS
              ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:7px;">
                   <span style="font-size:10px;color:#4ade80;">NEXT: ${nextS.desc}</span>
                   <button class="cmd-trigger ${can ? 'primary' : ''}" data-upgrade-def="${key}" ${can ? '' : 'disabled'} style="padding:3px 10px;font-size:10px;">升级 -${nextS.cost}◆</button>
                 </div>`
              : `<div style="font-size:10px;color:#ffe45e;font-weight:900;margin-top:5px;">MAX FORTIFICATION</div>`}
          </div>
        `;
      };
      const knownList = rivalBases.slice(0, 5).map((rb) => `
        <div style="display:flex;justify-content:space-between;padding:5px 8px;background:rgba(12,16,24,0.72);border-left:2px solid ${rb.raided ? '#4ade80' : '#ff5640'};font-size:10.5px;">
          <span style="color:#dff4ff;font-weight:800;">${rb.name}</span>
          <span style="color:${rb.raided ? '#4ade80' : '#ff7e5e'};font-weight:900;">${rb.raided ? '已洗劫' : `(${Math.round(rb.x)}, ${Math.round(rb.z)})`}</span>
        </div>
      `).join('');

      mainContent = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex:1;margin:8px 0;">
          <div style="width:360px;display:flex;flex-direction:column;gap:10px;">
            ${makeDefRow('turret', 'DEF-01', '自动防御激光炮塔', playerBase.turretLevel, tCur.desc, tNext)}
            ${makeDefRow('shield', 'DEF-02', '基地护盾穹顶', playerBase.shieldLevel, sCur.desc, sNext)}
            ${makeDefRow('garrison', 'DEF-03', '驻防 .GLB 守家王牌', playerBase.garrisonLevel, gCur.desc, gNext)}
          </div>
          <div style="width:320px;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:10.5px;font-weight:900;letter-spacing:2px;color:#ff7e5e;border-bottom:1px solid rgba(255,86,64,0.35);padding-bottom:4px;">已侦测敌方竞争基地 (${rivalBases.length})</div>
            ${knownList || '<div style="font-size:10.5px;color:#79a;">按 [M] 查看末日大陆，向未知区块远征侦查敌方基地</div>'}
          </div>
        </div>
      `;
    }

    // BOTTOM LIVE RPG STAT TELEMETRY STRIP (Full visibility of SPD / ATK / ASPD / Melee Style / U-Skill / I-Skill!)
    const bottomTelemetry = `
      <div class="hud-strip" style="display:flex;justify-content:space-between;align-items:center;padding:6px 16px;font-size:10.8px;font-weight:900;letter-spacing:0.7px;">
        <span>HP <b style="color:#4ade80;">${stats.maxHp}</b></span>
        <span>移速 <b style="color:${stats.hasThrusters ? '#64efff' : '#ff9d48'};">${Math.round(stats.speedMul * 100)}%</b></span>
        <span>攻速 <b style="color:#64efff;">${Math.round(stats.atkSpdMul * 100)}%</b></span>
        <span>枪械[J] <b style="color:#ffe45e;">${stats.wpnDmg}</b></span>
        <span>近战[K] <b style="color:#34d399;">${stats.meleeDmg} · ${stats.meleeStyleLabel}</b></span>
        <span>U技能 <b style="color:#c084fc;">${stats.uSkillName}</b> ${stats.uSkill !== 'none' ? `(${stats.uRange}m/${stats.uCd}s)` : ''}</span>
        <span>I必杀 <b style="color:#ffd84d;">${stats.iSkillName}</b> ${stats.iSkill !== 'none' ? `(${stats.iRange}m/威${stats.iPower})` : ''}</span>
      </div>
    `;

    container.innerHTML = `
      <div class="cockpit-shell">
        <div class="cockpit-layer" style="display:flex;flex-direction:column;justify-content:space-between;padding:12px 18px;">
          ${topBar}
          ${mainContent}
          ${bottomTelemetry}
        </div>
      </div>
    `;

    // Bind events cleanly
    container.querySelector('#tab-workshop').onclick = () => game.setHangarTab('workshop');
    container.querySelector('#tab-defense').onclick = () => game.setHangarTab('defense');
    container.querySelector('#btn-open-map').onclick = () => game.toggleWorldMap();
    container.querySelector('#btn-sortie-out').onclick = () => game.closeBaseHangar();

    if (hangarTab === 'workshop') {
      container.querySelectorAll('[data-filter-slot]').forEach((el) => {
        el.onclick = (e) => {
          if (e.target.closest('button')) return;
          slotFilter = slotFilter === el.dataset.filterSlot ? 'all' : el.dataset.filterSlot;
          hoveredStashUid = null; game.setWorkshopPreview(null); render();
        };
      });
      const clr = container.querySelector('#btn-clear-filter');
      if (clr) clr.onclick = () => { slotFilter = 'all'; hoveredStashUid = null; render(); };
      container.querySelectorAll('[data-unequip]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); game.unequipToStash(b.dataset.unequip); }; });
      container.querySelectorAll('[data-evolve]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); game.evolveEquippedSlot(b.dataset.evolve); }; });
      container.querySelectorAll('[data-grid-uid]').forEach((tile) => {
        const uid = tile.dataset.gridUid;
        tile.onmouseenter = () => { if (hoveredStashUid !== uid) { hoveredStashUid = uid; game.setWorkshopPreview(uid); render(); } };
        tile.onmouseleave = () => { if (hoveredStashUid === uid) { hoveredStashUid = null; game.setWorkshopPreview(null); render(); } };
        tile.onclick = () => { hoveredStashUid = null; game.equipFromStash(uid); };
        tile.oncontextmenu = (e) => { e.preventDefault(); hoveredStashUid = null; game.salvageStashItem(uid); };
      });
      container.querySelectorAll('[data-paint]').forEach((b) => { b.onclick = () => game.setPaintScheme(b.dataset.paint); });
      container.querySelector('#btn-toggle-ion').onclick = () => game.toggleManualIon();
    } else {
      container.querySelectorAll('[data-upgrade-def]').forEach((b) => { b.onclick = () => game.upgradeBaseDefense(b.dataset.upgradeDef); });
    }
  }

  // ─── 3. FULLSCREEN [M] APOCALYPTIC CONTINENT TACTICAL MAP WITH FOG OF WAR & AIRDROP! ───
  function renderContinentMap() {
    const { playerPos, playerBase, rivalBases, litBeacons, visitedChunks, wreckages, waypoint, inPlayerBaseSafe, sampleBiomeField, chunkSize } = state;

    container.innerHTML = `
      <div class="cockpit-shell" style="background:rgba(3,7,12,0.94);">
        <div class="cockpit-layer" style="display:flex;flex-direction:column;padding:16px 22px;gap:10px;">
          <div class="hud-strip" style="display:flex;justify-content:space-between;align-items:center;padding:8px 16px;">
            <div style="display:flex;align-items:center;gap:14px;">
              <span style="font-size:15px;font-weight:900;font-style:italic;letter-spacing:2.5px;color:#64efff;">CONTINENT TACTICAL MAP // 无限流式末日大陆</span>
              <span style="font-size:10.5px;color:#8cb2c8;">已探索区块 ${visitedChunks.length} · 已点亮信标 ${litBeacons.length}</span>
            </div>
            <div style="display:flex;align-items:center;gap:14px;font-size:10.5px;">
              <span style="color:#94a3b8;">■ 荒野山区</span>
              <span style="color:#38bdf8;">■ 破败都市</span>
              <span style="color:#34d399;">■ 污染黑海</span>
              <span style="color:#ff5268;">■ 赤狱焦土</span>
              <button class="cmd-trigger" id="btn-close-map" style="padding:5px 12px;font-size:11px;"><span class="keycap">M / ESC</span><span>关闭地图</span></button>
            </div>
          </div>

          <div style="position:relative;flex:1;min-height:0;border:1px solid rgba(100,239,255,0.32);overflow:hidden;">
            <canvas id="world-map-canvas" style="position:relative;width:100%;height:100%;display:block;cursor:crosshair;"></canvas>
            <div style="position:absolute;bottom:12px;left:14px;background:rgba(4,10,18,0.88);border-left:3px solid #ffe45e;padding:7px 12px;font-size:11px;color:#d6ecf8;">
              左键点击地图任意位置设置 <b>导航航点</b> ${inPlayerBaseSafe ? '· 点击已点亮的 <b style="color:#64efff;">▲ 青色信标塔</b> 可立即从基地 <b>空投降落</b>!' : '· 回到自家基地后可点击已点亮信标发起空投'}
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-close-map').onclick = () => game.toggleWorldMap();

    const canvas = container.querySelector('#world-map-canvas');
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(600, Math.round(rect.width)), ch = Math.max(360, Math.round(rect.height));
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');

    // View window centered on player, spanning 3600m horizontally!
    const worldSpanX = 3600;
    const mpp = worldSpanX / cw; // meters per pixel
    const centerX = playerPos.x, centerZ = playerPos.z;
    const toScreen = (wx, wz) => [cw * 0.5 + (wx - centerX) / mpp, ch * 0.5 + (wz - centerZ) / mpp];
    const toWorld = (sx, sy) => [centerX + (sx - cw * 0.5) * mpp, centerZ + (sy - ch * 0.5) * mpp];

    // 1. Render crisp organic Apocalyptic Biome Topography + Tactical Fog of War!
    const visitedSet = new Set(visitedChunks);
    const step = 5;
    for (let py = 0; py < ch; py += step) {
      for (let px = 0; px < cw; px += step) {
        const [wx, wz] = toWorld(px + step * 0.5, py + step * 0.5);
        const cx = Math.round(wx / chunkSize), cz = Math.round(wz / chunkSize);
        const seen = visitedSet.has(`${cx},${cz}`) || Math.hypot(wx - centerX, wz - centerZ) < 420;
        const sm = sampleBiomeField(wx, wz);
        let fill = sm.biome === 'wasteland' ? '#242e3b'
          : sm.biome === 'ruined_city' ? '#243c54'
          : sm.biome === 'toxic_sea' ? (sm.isDeepOcean ? '#0a332a' : '#125042')
          : '#4a1b24';
        ctx.fillStyle = fill;
        ctx.fillRect(px, py, step, step);
        // Crisp glowing shoreline contour line for Polluted Black Sea!
        if (sm.seaVal > 0.52 && sm.seaVal < 0.57) {
          ctx.fillStyle = 'rgba(52, 211, 153, 0.45)';
          ctx.fillRect(px, py, step, step);
        }
        if (!seen) {
          ctx.fillStyle = 'rgba(4, 8, 14, 0.48)';
          ctx.fillRect(px, py, step, step);
        }
      }
    }

    // Subtle regional biome watermark labels so player can immediately plan expeditions!
    ctx.save();
    ctx.font = '900 11px "DIN Alternate", "PingFang SC", monospace';
    ctx.textAlign = 'center';
    for (let gz = -2; gz <= 2; gz++) {
      for (let gx = -2; gx <= 2; gx++) {
        if (gx === 0 && gz === 0) continue;
        const wx = Math.round(centerX / chunkSize + gx) * chunkSize;
        const wz = Math.round(centerZ / chunkSize + gz) * chunkSize;
        const [sx, sy] = toScreen(wx, wz);
        if (sx < 60 || sx > cw - 60 || sy < 40 || sy > ch - 50) continue;
        const sm = sampleBiomeField(wx, wz);
        ctx.fillStyle = sm.meta.color;
        ctx.globalAlpha = 0.52;
        ctx.fillText(sm.meta.name.split(' · ')[0], sx, sy);
      }
    }
    ctx.restore();

    // 2. Subtle 600m Chunk Grid lines
    ctx.strokeStyle = 'rgba(100, 239, 255, 0.09)'; ctx.lineWidth = 1;
    const minCx = Math.floor((centerX - worldSpanX * 0.5) / chunkSize);
    const maxCx = Math.ceil((centerX + worldSpanX * 0.5) / chunkSize);
    const worldSpanZ = ch * mpp;
    const minCz = Math.floor((centerZ - worldSpanZ * 0.5) / chunkSize);
    const maxCz = Math.ceil((centerZ + worldSpanZ * 0.5) / chunkSize);
    for (let gx = minCx; gx <= maxCx; gx++) {
      const [sx] = toScreen(gx * chunkSize - chunkSize * 0.5, 0);
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, ch); ctx.stroke();
    }
    for (let gz = minCz; gz <= maxCz; gz++) {
      const [, sy] = toScreen(0, gz * chunkSize - chunkSize * 0.5);
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(cw, sy); ctx.stroke();
    }

    // 3. Draw Player Base, Discovered Rival Bases, Lit Beacons, Wreckages, Waypoint & Player!
    const drawMarker = (wx, wz, label, col, shape = 'square') => {
      const [sx, sy] = toScreen(wx, wz);
      if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) return null;
      ctx.save(); ctx.translate(sx, sy); ctx.fillStyle = col; ctx.strokeStyle = col;
      if (shape === 'square') { ctx.fillRect(-6, -6, 12, 12); }
      else if (shape === 'diamond') { ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(7, 0); ctx.lineTo(0, 7); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); }
      else if (shape === 'triangle') { ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, 6); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill(); }
      else if (shape === 'x') { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.stroke(); }
      ctx.font = '900 10px monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f9ff'; ctx.fillText(label, 0, -11);
      ctx.restore();
      return { sx, sy };
    };

    drawMarker(playerBase.x, playerBase.z, 'HOME BASE', '#38f2ff', 'square');
    for (const rb of rivalBases) {
      if (rb.discovered || rb.raided) drawMarker(rb.x, rb.z, rb.raided ? `${rb.name} [已抄]` : rb.name, rb.raided ? '#678' : '#ff4d42', 'diamond');
    }
    const clickableBeacons = [];
    for (const bc of litBeacons) {
      const pos = drawMarker(bc.x, bc.z, `${bc.name} [可空投]`, '#64efff', 'triangle');
      if (pos) clickableBeacons.push({ ...bc, sx: pos.sx, sy: pos.sy });
    }
    for (const wb of wreckages) drawMarker(wb.x, wb.z, `残骸 (${wb.parts.length}件)`, '#ff6448', 'x');
    if (waypoint) drawMarker(waypoint.x, waypoint.z, waypoint.label, '#ffe45e', 'diamond');

    // Player Arrow
    {
      const [px, py] = toScreen(playerPos.x, playerPos.z);
      ctx.save(); ctx.translate(px, py); ctx.rotate(-playerPos.yaw + Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    canvas.onclick = (ev) => {
      const r = canvas.getBoundingClientRect();
      const mx = (ev.clientX - r.left) * (cw / r.width);
      const my = (ev.clientY - r.top) * (ch / r.height);
      // Check click on a lit Signal Beacon -> Airdrop!
      for (const bc of clickableBeacons) {
        if (Math.hypot(mx - bc.sx, my - bc.sy) < 18) {
          game.airdropToBeacon(bc.id);
          return;
        }
      }
      const [wx, wz] = toWorld(mx, my);
      game.setWaypoint(wx, wz, `航点 (${Math.round(wx)}, ${Math.round(wz)})`);
    };
  }

  // ─── 4. HARDCORE KIA REPORT ────────────────────────────────────────────────
  function renderKiaOverlay() {
    const r = state.lastKiaReport || { droppedCargoCount: 0, droppedCores: 0, blownParts: [], distFromBase: 0, hasWreckage: false };
    const blownHtml = r.blownParts.length
      ? r.blownParts.map((it) => `<div style="color:${(RARITY_META[it.rarity] || RARITY_META.common).color};font-weight:900;">爆落部位: ${it.name} ${it.tier > 0 ? `+${it.tier}` : ''}</div>`).join('')
      : `<div style="color:#9cc0d4;">基础素体无进阶装备爆落</div>`;

    container.innerHTML = `
      <div class="cockpit-shell" style="background:radial-gradient(circle at 50% 50%, rgba(52,10,10,0.52), rgba(4,7,12,0.92));">
        <div class="cockpit-layer" style="display:flex;justify-content:center;align-items:center;">
          <div class="armor-plate red" style="width:540px;padding:26px 32px;">
            <div class="hazard-bar crit" style="padding:4px 12px;font-size:11px;font-weight:900;letter-spacing:2.5px;color:#ff9480;margin-bottom:12px;">EXTRACTION FAILED // 野外阵亡爆装</div>
            <div style="font-size:38px;font-weight:900;font-style:italic;letter-spacing:2px;color:#ff5640;">MECHA DESTROYED</div>
            <div style="margin:14px 0;padding:12px 14px;background:rgba(12,8,10,0.82);border-left:3px solid #ff5640;font-size:12px;line-height:1.75;">
              <div style="color:#ffb4a2;font-weight:900;">货舱全数掉落: ${r.droppedCargoCount} 件装备 · ${r.droppedCores}◆ 晶核</div>
              ${blownHtml}
              ${r.hasWreckage ? `<div style="color:#ffe45e;margin-top:6px;font-weight:900;">原地已生成 [残骸信标] (距基地 ${r.distFromBase}m · 300秒内可按 [M] 寻迹捡尸)</div>` : ''}
            </div>
            <button class="cmd-trigger primary" id="btn-respawn" style="width:100%;">
              <span class="keycap gold">ENTER</span><span>返回个人基地紧急重生</span>
            </button>
          </div>
        </div>
      </div>
    `;
    container.querySelector('#btn-respawn').onclick = () => game.respawnAtBase();
  }

  function handleKeyDown(e) {
    const mode = game.mode;
    if (mode === 'world') return false;
    if (mode === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); game.launchFromTitle(); return true; }
      if (e.code === 'KeyE') { e.preventDefault(); game.openBaseHangar('workshop'); return true; }
      if (e.code === 'KeyR') { e.preventDefault(); game.resetSaveFresh(); return true; }
      return true;
    }
    if (mode === 'base_hangar') {
      if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); game.closeBaseHangar(); return true; }
      if (e.code === 'Digit1') { e.preventDefault(); game.setHangarTab('workshop'); return true; }
      if (e.code === 'Digit2') { e.preventDefault(); game.setHangarTab('defense'); return true; }
      if (e.code === 'KeyM') { e.preventDefault(); game.toggleWorldMap(); return true; }
      return true;
    }
    if (mode === 'world_map') {
      if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); game.toggleWorldMap(); return true; }
      return true;
    }
    if (mode === 'kia') {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') { e.preventDefault(); game.respawnAtBase(); return true; }
      return true;
    }
    return false;
  }

  game.setOnStateChange(render);
  return { render, handleKeyDown };
}
