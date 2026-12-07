// Diegetic Military Cockpit UI for Open-World Hardcore Extraction & 2-Core Personal Base
// Modes:
//   - 'title'       : Live 3D Fortified Base Landing Pad overview -> [ENTER] Zero-Cut Launch!
//   - 'base_hangar' : Streamlined 2-Core Personal Base Interface:
//       1) 机甲工坊 (6-Slot Cross-Kit .glb Assembly from Stash + Part Evolution + Paint + Live Ion FX)
//       2) 基地防卫 (Upgrade Auto-Laser Turrets Lv.1-5, Base Shield Dome Lv.1-5, Garrison AI Defender Lv.1-5 + Rival Base Recon)
//   - 'kia'         : Extreme Hardcore Death Report (Dropped Cargo + Blown-Off Equipped Parts + Wreckage Beacon Corpse-Run!)

import { MODULAR_SLOTS, PAINT_SCHEMES } from './modular-mecha.js';
import {
  RARITY_META, EVO_TIERS, MODULAR_PART_SPECS,
  TURRET_UPGRADES, SHIELD_UPGRADES, GARRISON_UPGRADES,
  isStarterFreePart,
} from './world-state.js';
import { CORE_CRYSTAL_SVG, renderTierPips, renderCenterHologramReticle } from './ui-icons.js';

export function createHangarUI(container, game) {
  let state = game.getUIState();
  let slotFilter = 'all';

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
    else if (mode === 'base_hangar') renderBaseHangar();
    else if (mode === 'kia') renderKiaReport();
  }

  function renderTitle() {
    const { profile, stats, playerBase } = state;
    const isStarter = stats.nonStarterCount === 0;
    const callsign = isStarter ? 'UNIT // BASE FRAME-00' : `CUSTOM FRAME // ${stats.nonStarterCount}/6 ARMED`;
    const sub = isStarter
      ? '废土基础素体 · 停泊于个人基地停机坪 · [ENTER] 起飞搜打撤'
      : `已武装 ${stats.nonStarterCount} 件战利品部件 · 安全库 ◆${profile.cores} · 仓库 ${profile.stashParts.length} 件`;

    container.innerHTML = `
      <div class="cockpit-shell">
        ${renderCenterHologramReticle(callsign, sub, false)}
        <div class="cockpit-layer" style="display:flex;flex-direction:column;justify-content:space-between;padding:24px 32px;background:radial-gradient(circle at 50% 50%, transparent 26%, rgba(3,6,11,0.74) 100%);">

          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div>
              <div style="display:flex;align-items:center;gap:10px;font-size:11px;letter-spacing:3px;color:#64efff;font-weight:900;">
                <span style="width:28px;height:2px;background:#64efff;display:inline-block;"></span>
                OPEN WORLD EXTRACTION // 1200m DARK WASTELAND
              </div>
              <div style="font-size:48px;font-weight:900;font-style:italic;letter-spacing:3px;line-height:1.0;margin-top:4px;color:#f2fbff;text-shadow:0 0 28px rgba(100,239,255,0.45), 3px 3px 0 rgba(10,30,45,0.9);">
                SD GUNDAM<br/><span style="color:#ffbe42;font-size:36px;letter-spacing:5px;">NIGHT RAID</span>
              </div>
              <div style="margin-top:8px;display:flex;align-items:center;gap:16px;font-size:11px;letter-spacing:1.2px;color:#9cc4da;">
                <span>BASE <b style="color:#64efff;">${playerBase.name.split(' ')[0]}</b></span>
                <span>CORES <b style="color:#ffe45e;">◆ ${profile.cores}</b></span>
                <span>STASH <b style="color:#7ef2a6;">${profile.stashParts.length}</b></span>
                <span>RAIDS <b style="color:#ff8464;">${profile.stats.raidsCompleted}</b></span>
              </div>
            </div>

            <div style="text-align:right;font-size:10.5px;letter-spacing:1.8px;color:rgba(150,205,230,0.72);line-height:1.75;">
              <div>WORLD // <b style="color:#64efff;">1200m × 1200m 反转四圈</b></div>
              <div>RIVAL BASES // <b style="color:#ff5640;">3 座可抄家 AI 基地</b></div>
              <div>RULES // <b style="color:#ffe45e;">极硬核搜打撤 · 阵亡爆装可捡尸</b></div>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:24px;">
            <div style="display:flex;flex-direction:column;gap:8px;width:410px;">
              <button class="cmd-trigger primary" id="btn-launch">
                <span class="keycap gold">ENTER</span>
                <span>DEPLOY // 从基地起飞 · 探索大世界</span>
              </button>
              <button class="cmd-trigger" id="btn-open-base">
                <span class="keycap">E</span>
                <span>BASE HANGAR // 机甲工坊 &amp; 基地防卫</span>
              </button>
              <div style="display:flex;gap:8px;">
                <a href="./assembly-preview.html" class="cmd-trigger" style="flex:1;text-decoration:none;padding:7px 12px;font-size:11.5px;">
                  <span class="keycap dim">3D</span>
                  <span>自由涂装预览舱</span>
                </a>
                <button class="cmd-trigger danger" id="btn-reset-save" style="padding:7px 12px;font-size:11.5px;">
                  <span class="keycap red">R</span>
                  <span>重开素体存档</span>
                </button>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:11px;color:rgba(190,224,242,0.84);text-shadow:0 1px 6px #000;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="keycap dim">WASD</span><span>巡航</span>
                <span class="keycap dim">SHIFT</span><span>瞬步</span>
                <span class="keycap dim">SPACE</span><span>腾空</span>
                <span class="keycap dim">J / K</span><span>射击/连斩</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="keycap dim">H</span><span>盾反</span>
                <span class="keycap dim">U / I</span><span>背技/SPA</span>
                <span class="keycap gold">E</span><span style="color:#ffe45e;font-weight:800;">回基地进机库</span>
                <span class="keycap dim">F9</span><span>体验满配神机</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    `;

    container.querySelector('#btn-launch').onclick = () => game.launchFromTitle();
    container.querySelector('#btn-open-base').onclick = () => game.openBaseHangar('workshop');
    container.querySelector('#btn-reset-save').onclick = () => game.resetSaveFresh();
  }

  function renderBaseHangar() {
    const { hangarTab, profile, stats, playerBase, rivalBases, customBuild } = state;

    const topBar = `
      <div class="hud-strip" style="display:flex;justify-content:space-between;align-items:center;padding:8px 16px;gap:14px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:15px;font-weight:900;font-style:italic;letter-spacing:2px;color:#64efff;">${playerBase.name}</span>
          <button class="cmd-trigger ${hangarTab === 'workshop' ? 'primary' : ''}" id="tab-workshop" style="padding:5px 14px;font-size:12px;gap:7px;">
            <span class="keycap ${hangarTab === 'workshop' ? 'gold' : ''}">1</span>
            <span>机甲工坊</span>
          </button>
          <button class="cmd-trigger ${hangarTab === 'defense' ? 'primary' : ''}" id="tab-defense" style="padding:5px 14px;font-size:12px;gap:7px;">
            <span class="keycap ${hangarTab === 'defense' ? 'gold' : ''}">2</span>
            <span>基地防卫</span>
          </button>
        </div>

        <div style="display:flex;align-items:center;gap:16px;font-size:12px;font-weight:900;">
          <div style="display:flex;align-items:center;gap:5px;">
            <span style="font-size:10px;color:#8ab0c4;">HP</span>
            <span style="color:#66efb0;">${stats.maxHp}</span>
          </div>
          <div style="display:flex;align-items:center;gap:5px;">
            ${CORE_CRYSTAL_SVG('#ffe45e')}
            <span style="color:#ffe45e;font-size:15px;">${profile.cores}</span>
          </div>
          <button class="cmd-trigger" id="btn-sortie-out" style="padding:6px 14px;font-size:12px;">
            <span class="keycap">E / ESC</span>
            <span>离开机库起飞巡航 ▶</span>
          </button>
        </div>
      </div>
    `;

    let bodyHtml = '';
    if (hangarTab === 'workshop') {
      // LEFT COLUMN: 6 Equipped Modular .glb Slots + Evolution
      const equippedRows = MODULAR_SLOTS.map((sl) => {
        const it = profile.equippedSlots[sl.key];
        const rm = RARITY_META[it?.rarity || 'common'] || RARITY_META.common;
        const spec = (MODULAR_PART_SPECS[sl.key] && MODULAR_PART_SPECS[sl.key][it.partId]) || {};
        const evo = EVO_TIERS[Math.min(2, it.tier || 0)];
        const isStarter = isStarterFreePart(sl.key, it.partId);
        const canEvo = !isStarter && it.tier < 2 && profile.cores >= evo.costNext;
        const activeFilter = slotFilter === sl.key;

        return `
          <div class="slot-node" data-filter-slot="${sl.key}" style="cursor:pointer;border-left-color:${activeFilter ? '#ffe45e' : rm.color};${activeFilter ? 'background:linear-gradient(90deg, rgba(46,38,14,0.88), rgba(10,16,24,0.68));' : ''}">
            <div style="font-size:18px;width:28px;text-align:center;">${sl.icon}</div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <span style="font-size:12.5px;font-weight:900;color:${rm.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.name}</span>
                <span style="font-size:9.5px;color:#8eb8ce;white-space:nowrap;">${sl.label.split(' · ')[0]}</span>
              </div>
              <div style="font-size:10px;color:#9cc0d4;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${spec.desc || ''}</div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:6px;">
                <div style="display:flex;align-items:center;gap:6px;">
                  ${renderTierPips(it.tier || 0)}
                  <span style="font-size:9.5px;font-weight:900;color:${evo.color};">${evo.label}</span>
                </div>
                <div style="display:flex;gap:5px;">
                  ${!isStarter ? `<button class="cmd-trigger" data-unequip="${sl.key}" style="padding:2px 7px;font-size:9.5px;border-left-width:2px;">卸下</button>` : ''}
                  ${!isStarter && it.tier < 2
                    ? `<button class="cmd-trigger ${canEvo ? 'primary' : ''}" data-evolve="${sl.key}" ${canEvo ? '' : 'disabled'} style="padding:2px 8px;font-size:9.5px;border-left-width:2px;">进阶 -${evo.costNext}◆</button>`
                    : (!isStarter ? `<span style="font-size:9.5px;color:#ffe45e;font-weight:900;">★ MAX</span>` : '')}
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      // RIGHT COLUMN: Stash Inventory + Unified Paint & Ion Overdrive
      const stashList = profile.stashParts.filter((it) => slotFilter === 'all' || it.slot === slotFilter);
      const stashHtml = stashList.length
        ? stashList.map((it) => {
            const rm = RARITY_META[it.rarity] || RARITY_META.common;
            const sl = MODULAR_SLOTS.find((s) => s.key === it.slot);
            const spec = (MODULAR_PART_SPECS[it.slot] && MODULAR_PART_SPECS[it.slot][it.partId]) || {};
            const salvGain = rm.salvageCores + (it.tier || 0) * 3;
            return `
              <div class="loot-plate" data-stash-uid="${it.uid}" style="border-right-color:${rm.color};padding:7px 10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span style="font-size:12.5px;font-weight:900;color:${rm.color};">${sl ? sl.icon : ''} ${it.name} ${it.tier > 0 ? `+${it.tier}` : ''}</span>
                  <span style="font-size:9.5px;font-weight:900;color:${rm.color};">${rm.label.split(' ')[0]}</span>
                </div>
                <div style="font-size:10px;color:#a8cadc;margin-top:2px;">${spec.desc || ''}</div>
                <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:5px;">
                  <button class="cmd-trigger primary" data-equip-uid="${it.uid}" style="padding:3px 10px;font-size:10px;">焊装上机</button>
                  <button class="cmd-trigger" data-salvage-uid="${it.uid}" style="padding:3px 9px;font-size:10px;">分解 +${salvGain}◆</button>
                </div>
              </div>
            `;
          }).join('')
        : `<div class="armor-plate" style="padding:14px;text-align:center;">
             <div style="font-size:12px;font-weight:900;color:#8cb2c8;">仓库暂无${slotFilter === 'all' ? '' : '该部位'}备用部件</div>
             <div style="font-size:10.5px;color:#6f93a8;margin-top:5px;">前往大世界击杀巡逻队或抄家 AI 基地，带回基地即可安全入库！<br/>提示：按 <b style="color:#ffe45e;">[F9]</b> 可一键发放全套金翼赤曜神机体验</div>
           </div>`;

      const paintBtns = Object.values(PAINT_SCHEMES).map((p) => `
        <button data-paint="${p.id}" style="padding:4px 7px;font-size:10px;font-weight:900;cursor:pointer;border:1px solid ${profile.paint === p.id ? '#ffe45e' : 'rgba(100,239,255,0.28)'};background:${profile.paint === p.id ? 'rgba(65,50,12,0.88)' : 'rgba(8,18,28,0.8)'};color:${p.accent};">
          ${p.name.slice(0, 4)}
        </button>
      `).join('');

      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:stretch;flex:1;margin:10px 0;gap:16px;min-height:0;">
          <div style="width:clamp(290px, 28vw, 355px);display:flex;flex-direction:column;gap:6px;overflow-y:auto;">
            <div style="display:flex;justify-content:space-between;padding:0 4px 4px;border-bottom:1px solid rgba(100,239,255,0.3);font-size:10.5px;font-weight:900;letter-spacing:1.5px;color:#64efff;">
              <span>6 槽位实时 .GLB 拼装</span>
              <span style="color:#ffe45e;">点击筛选仓库</span>
            </div>
            ${equippedRows}
          </div>

          <div style="width:clamp(310px, 30vw, 375px);display:flex;flex-direction:column;gap:8px;min-height:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;padding:0 4px 4px;border-bottom:1px solid rgba(255,224,77,0.35);font-size:10.5px;font-weight:900;letter-spacing:1.5px;color:#ffe45e;">
              <span>基地安全仓库 (${profile.stashParts.length} 件)</span>
              ${slotFilter !== 'all' ? `<button id="btn-clear-filter" style="background:none;border:none;color:#64efff;font-size:10px;font-weight:900;cursor:pointer;">显示全部</button>` : '<span>悬停 3D 实时试穿</span>'}
            </div>
            <div style="flex:1;display:flex;flex-direction:column;gap:6px;overflow-y:auto;padding-right:4px;">
              ${stashHtml}
            </div>
            <div class="armor-plate" style="padding:8px 10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-size:10px;font-weight:900;color:#64efff;letter-spacing:1px;">统一涂装 &amp; 离子光效</span>
                <button id="btn-toggle-ion" style="padding:2px 8px;font-size:10px;font-weight:900;cursor:pointer;border:1px solid ${customBuild.ionFx ? '#ffe45e' : '#557'};background:${customBuild.ionFx ? 'rgba(65,48,12,0.88)' : 'rgba(12,18,26,0.8)'};color:${customBuild.ionFx ? '#ffe45e' : '#8ab'};">
                  ⚡ 离子特效: ${customBuild.ionFx ? 'ON' : 'OFF'}
                </button>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:4px;">${paintBtns}</div>
            </div>
          </div>
        </div>
      `;
    } else {
      // TAB 2: BASE DEFENSE (3 Clean Fortification Modules + Rival Base Recon Status!)
      const tCur = TURRET_UPGRADES[playerBase.turretLevel];
      const tNext = TURRET_UPGRADES[playerBase.turretLevel + 1];
      const sCur = SHIELD_UPGRADES[playerBase.shieldLevel];
      const sNext = SHIELD_UPGRADES[playerBase.shieldLevel + 1];
      const gCur = GARRISON_UPGRADES[playerBase.garrisonLevel];
      const gNext = GARRISON_UPGRADES[playerBase.garrisonLevel + 1];

      const makeDefCard = (key, icon, title, lv, curDesc, nextSpec) => {
        const canUp = nextSpec && profile.cores >= nextSpec.cost;
        return `
          <div class="slot-node" style="border-left-color:${nextSpec ? '#64efff' : '#ffe45e'};padding:10px 12px;">
            <div style="font-size:22px;width:30px;text-align:center;">${icon}</div>
            <div style="flex:1;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:13.5px;font-weight:900;color:#e8f9ff;">${title}</span>
                <span style="font-size:11px;font-weight:900;color:#ffe45e;">Lv.${lv} / 5</span>
              </div>
              <div style="font-size:10.5px;color:#9cc4da;margin-top:3px;">当前: ${curDesc}</div>
              ${nextSpec
                ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
                     <span style="font-size:10px;color:#7ef2a6;">下一级: ${nextSpec.desc}</span>
                     <button class="cmd-trigger ${canUp ? 'primary' : ''}" data-upgrade-def="${key}" ${canUp ? '' : 'disabled'} style="padding:4px 10px;font-size:10.5px;">升级 -${nextSpec.cost}◆</button>
                   </div>`
                : `<div style="font-size:10px;color:#ffe45e;font-weight:900;margin-top:5px;">★ 已达最高要塞防卫等级</div>`}
            </div>
          </div>
        `;
      };

      const rivalRows = rivalBases.map((rb) => {
        const status = rb.raided ? '<span style="color:#7ef2a6;">✓ 已洗劫 (重建中)</span>'
          : rb.discovered ? '<span style="color:#ff7256;">⚠ 已侦查 · 可强攻抄家</span>'
          : '<span style="color:#8aa4b8;">? 未发现 (外圈探索)</span>';
        return `
          <div class="slot-node" style="border-left-color:${rb.raided ? '#7ef2a6' : '#ff5640'};padding:8px 10px;">
            <div style="flex:1;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:12.5px;font-weight:900;color:#f2fbff;">${rb.name}</span>
                <span style="font-size:10px;font-weight:900;">${status}</span>
              </div>
              <div style="font-size:10px;color:#9cc0d4;margin-top:3px;">
                炮塔 Lv.${rb.turretLevel} · 护盾 Lv.${rb.shieldLevel} · 守家王牌 Lv.${rb.garrisonLevel} · 金库悬赏 +${rb.vaultLoot.cores}◆ &amp; ${rb.vaultLoot.parts.length}件装备
              </div>
            </div>
          </div>
        `;
      }).join('');

      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex:1;margin:10px 0;gap:16px;">
          <div style="width:clamp(320px, 32vw, 400px);display:flex;flex-direction:column;gap:9px;">
            <div style="padding:0 4px 4px;border-bottom:1px solid rgba(100,239,255,0.3);font-size:10.5px;font-weight:900;letter-spacing:1.5px;color:#64efff;">
              个人基地防卫设施 (实时映射大地图实体基地)
            </div>
            ${makeDefCard('turret', '🔫', '自动防御激光炮塔', playerBase.turretLevel, tCur.desc, tNext)}
            ${makeDefCard('shield', '🛡️', '基地护盾穹顶', playerBase.shieldLevel, sCur.desc, sNext)}
            ${makeDefCard('garrison', '🤖', '驻防 AI 守家机甲', playerBase.garrisonLevel, gCur.desc, gNext)}
          </div>

          <div style="width:clamp(310px, 30vw, 385px);display:flex;flex-direction:column;gap:8px;">
            <div style="padding:0 4px 4px;border-bottom:1px solid rgba(255,86,64,0.4);font-size:10.5px;font-weight:900;letter-spacing:1.5px;color:#ff8468;">
              外圈 AI 竞争基地情报 (支持攻防抄家)
            </div>
            ${rivalRows}
            <div class="armor-plate amber" style="padding:10px 12px;font-size:10.5px;color:#d6e8f4;line-height:1.55;">
              <b style="color:#ffe45e;">联机扩展架构已就绪：</b>玩家基地与 3 座 AI 对手基地共享完全一致的 <code>BaseState</code> 数据结构（炮塔、护盾、守家机甲配置、金库战利品），未来可直接接入好友或局域网互抄基地！
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="cockpit-shell">
        ${renderCenterHologramReticle(
          hangarTab === 'workshop' ? 'MECHA WORKSHOP // 3D 实时装配' : 'BASE DEFENSE // 实体要塞防卫',
          `HP ${stats.maxHp} · 速度 ${Math.round(stats.speedMul * 100)}% · 近战 ${stats.meleeSteps}段 · ${customBuild.ionFx ? '⚡ 离子觉醒激活' : '进阶至 OVERDRIVE 解锁离子光效'}`,
          false
        )}
        <div class="cockpit-layer" style="display:flex;flex-direction:column;justify-content:space-between;padding:14px 20px;">
          ${topBar}
          ${bodyHtml}
          <div style="display:flex;justify-content:space-between;font-size:10px;letter-spacing:1.4px;color:rgba(155,198,220,0.62);">
            <span>PERSONAL FORTRESS // BASE STATE SYNCED TO LOCAL STORAGE</span>
            <span>[1] 机甲工坊 · [2] 基地防卫 · [E / ESC] 起飞巡航</span>
          </div>
        </div>
      </div>
    `;

    // Bind events
    container.querySelector('#tab-workshop').onclick = () => game.setHangarTab('workshop');
    container.querySelector('#tab-defense').onclick = () => game.setHangarTab('defense');
    container.querySelector('#btn-sortie-out').onclick = () => game.closeBaseHangar();

    if (hangarTab === 'workshop') {
      container.querySelectorAll('[data-filter-slot]').forEach((el) => {
        el.onclick = (e) => {
          if (e.target.closest('button')) return;
          const k = el.dataset.filterSlot;
          slotFilter = slotFilter === k ? 'all' : k;
          render();
        };
      });
      const clr = container.querySelector('#btn-clear-filter');
      if (clr) clr.onclick = () => { slotFilter = 'all'; render(); };

      container.querySelectorAll('[data-unequip]').forEach((btn) => {
        btn.onclick = (e) => { e.stopPropagation(); game.unequipToStash(btn.dataset.unequip); };
      });
      container.querySelectorAll('[data-evolve]').forEach((btn) => {
        btn.onclick = (e) => { e.stopPropagation(); game.evolveEquippedSlot(btn.dataset.evolve); };
      });
      container.querySelectorAll('[data-stash-uid]').forEach((el) => {
        el.onmouseenter = () => game.setWorkshopPreview(el.dataset.stashUid);
        el.onmouseleave = () => game.setWorkshopPreview(null);
      });
      container.querySelectorAll('[data-equip-uid]').forEach((btn) => {
        btn.onclick = (e) => { e.stopPropagation(); game.equipFromStash(btn.dataset.equipUid); };
      });
      container.querySelectorAll('[data-salvage-uid]').forEach((btn) => {
        btn.onclick = (e) => { e.stopPropagation(); game.salvageStashItem(btn.dataset.salvageUid); };
      });
      container.querySelectorAll('[data-paint]').forEach((btn) => {
        btn.onclick = () => game.setPaintScheme(btn.dataset.paint);
      });
      container.querySelector('#btn-toggle-ion').onclick = () => game.toggleManualIon();
    } else {
      container.querySelectorAll('[data-upgrade-def]').forEach((btn) => {
        btn.onclick = () => game.upgradeBaseDefense(btn.dataset.upgradeDef);
      });
    }
  }

  function renderKiaReport() {
    const r = state.lastKiaReport || { droppedCargoCount: 0, droppedCores: 0, blownParts: [], distFromBase: 0, hasWreckage: false };
    const blownHtml = r.blownParts.length
      ? r.blownParts.map((it) => {
          const rm = RARITY_META[it.rarity] || RARITY_META.common;
          return `<div style="color:${rm.color};font-weight:900;">☠ 爆落装备: ${it.name} ${it.tier > 0 ? `+${it.tier}` : ''}</div>`;
        }).join('')
      : `<div style="color:#9cc0d4;">身上仅着基础素体件，无进阶装备爆落</div>`;

    container.innerHTML = `
      <div class="cockpit-shell" style="background:radial-gradient(circle at 50% 50%, rgba(52,10,10,0.52), rgba(4,7,12,0.92));">
        <div class="cockpit-layer" style="display:flex;justify-content:center;align-items:center;">
          <div class="armor-plate red" style="width:560px;padding:26px 32px;">
            <div class="hazard-bar crit" style="padding:4px 12px;font-size:11px;font-weight:900;letter-spacing:2.5px;color:#ff9480;margin-bottom:12px;">
              HARDCORE EXTRACTION FAILED // 野外阵亡爆装
            </div>
            <div style="font-size:38px;font-weight:900;font-style:italic;letter-spacing:2px;color:#ff5640;">MECHA DESTROYED</div>
            <div style="margin:14px 0;padding:12px 14px;background:rgba(12,8,10,0.82);border-left:3px solid #ff5640;font-size:12px;line-height:1.7;">
              <div style="color:#ffb4a2;font-weight:900;">货舱全数掉落: ${r.droppedCargoCount} 件零件 · ${r.droppedCores}◆ 晶核</div>
              ${blownHtml}
              ${r.hasWreckage
                ? `<div style="color:#ffe45e;margin-top:6px;font-weight:900;">★ 原地已生成 [☠ 阵亡残骸信标] (距基地 ${r.distFromBase}m · 限时 300s 可冒险飞回捡尸!)</div>`
                : ''}
            </div>
            <div style="font-size:11px;color:#9cc0d4;margin-bottom:16px;">
              已为空缺部位自动补发免费 ⚪ 废土基础素体件；回到个人基地后也可从仓库换上备用神装！
            </div>
            <button class="cmd-trigger primary" id="btn-respawn" style="width:100%;">
              <span class="keycap gold">ENTER</span>
              <span>RESPAWN AT BASE // 返回个人基地紧急重生</span>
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
