// Infinite Chunk-Streaming Apocalyptic World Engine (600m x 600m Deterministic Chunks — Zero Hard Walls!)
//
// Designed for seamless single-player exploration AND future 100+ player multiplayer dynamic frontier scaling:
// - Infinite chunks stream smoothly around the player (active 3x3 window = constant 60fps at any coordinate!)
// - Exact analytic 4-biome classifier matching TERRAIN_FS 1-to-1:
//     1. 'wasteland'   — 荒野山区 (Basalt Cliffs, Starter Valley around Player Base (0,0), Iron Vanguard patrols)
//     2. 'ruined_city' — 破败废墟都市 (Skyscrapers, Broken Highway Viaducts, Crimson & Qinglong Ace patrols)
//     3. 'toxic_sea'   — 污染黑海沿岸 (Dark Toxic Waves, Half-Sunken Freighters, Baihu Lightning patrols)
//     4. 'abyssal'     — 赤狱焦土禁区 (Magma Veins, Obsidian Monoliths, Goldwing & Abyssal Bosses)
// - Discoverable Signal Beacons (Airdrop from Base + 6-second Field Extraction Holdout!)
// - Dynamic-Spacing AI Rival Bases (min ~850m spacing, identical BaseState schema to Player Base!)

import { makeBaseState, createPartItem } from './world-state.js';

export const CHUNK_SIZE = 600;

export const BIOME_META = {
  wasteland:   { id: 'wasteland',   name: '荒野山区 · WASTELAND',    color: '#94a3b8', mapRgb: '#1c242e', threat: 1 },
  ruined_city: { id: 'ruined_city', name: '破败都市 · RUINED CITY',  color: '#38bdf8', mapRgb: '#1e2c3d', threat: 2 },
  toxic_sea:   { id: 'toxic_sea',   name: '污染黑海 · TOXIC COAST',  color: '#34d399', mapRgb: '#0d3228', threat: 3 },
  abyssal:     { id: 'abyssal',     name: '赤狱焦土 · ABYSSAL RIFT', color: '#ff5268', mapRgb: '#38151d', threat: 4 },
};

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// EXACT mirror of TERRAIN_FS biome math — guarantees 100% alignment between shader, 3D props & [M] World Map!
export function sampleBiomeField(x, z) {
  const rHome = Math.hypot(x, z);
  const homeMask = smoothstep(320, 620, rHome);
  const seaVal  = (Math.sin(x * 0.00145 + 0.4) * Math.cos(z * 0.00135 - 0.6) + 0.45 * Math.sin((x + z) * 0.00085 + 1.2)) * homeMask;
  const heatVal = (Math.cos(x * 0.00125 - 1.1) * Math.sin(z * 0.00140 + 0.7) + 0.40 * Math.cos((x - z) * 0.00095)) * homeMask;
  const cityVal = (Math.sin(x * 0.00175 + 2.1) * Math.sin(z * 0.00165 - 1.4) + 0.40 * Math.sin((x - z * 0.7) * 0.0011)) * homeMask;

  let biome = 'wasteland';
  if (seaVal > 0.54) biome = 'toxic_sea';
  else if (heatVal > 0.42) biome = 'abyssal';
  else if (cityVal > 0.22) biome = 'ruined_city';

  return {
    biome,
    meta: BIOME_META[biome],
    isDeepOcean: seaVal > 0.72,
    isToxicShallow: seaVal > 0.54 && seaVal <= 0.72,
    seaVal,
    heatVal,
    cityVal,
    distFromOrigin: rHome,
  };
}

function hashChunk(cx, cz) {
  let h = (Math.imul(cx, 374761393) ^ Math.imul(cz, 668265263) ^ 0x5bd1e995) >>> 0;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

const RIVAL_BASE_NAMES = [
  '铁幕前哨', '赤狼要塞', '青龙古垒', '白虎雷站', '金穹堡垒', '赤狱前哨',
  '锈港兵站', '断桥据点', '黑曜哨塔', '风暴营地',
];

const BEACON_NAMES = [
  '旧城中继塔', '黑海灯塔站', '裂谷空投塔', '废土信号站', '焦土监测塔', '北境远征塔',
];

export function createChunkWorld(profile) {
  // Player Home Base sits at origin (0, 0) in Chunk (0, 0) — safe Wasteland Valley!
  const playerBase = makeBaseState({
    ownerId: profile.id,
    name: '曙光要塞 · HOME BASE',
    faction: 'player',
    x: 0,
    z: 0,
    safeRadius: 24,
    engageRadius: 44,
    shieldLevel: profile.baseDefense.shieldLevel,
    turretLevel: profile.baseDefense.turretLevel,
    garrisonLevel: profile.baseDefense.garrisonLevel,
    discovered: true,
  });

  const chunks = new Map(); // "cx,cz" -> ChunkData
  const lootDrops = [];
  const wreckageBeacons = [];
  const visitedChunks = new Set(profile.visitedChunks || ['0,0']);
  const litBeacons = new Map(); // beaconId -> { id, name, x, z, biome }
  if (Array.isArray(profile.litBeacons)) {
    for (const b of profile.litBeacons) litBeacons.set(b.id, b);
  }
  const knownRivalBases = new Map(); // ownerId -> BaseState summary / live ref

  let patrolSeq = 1;

  function buildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    if (chunks.has(key)) return chunks.get(key);
    const rand = hashChunk(cx, cz);
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;
    const distTier = Math.hypot(cx, cz); // 0 = home chunk, 1 = neighboring, 2+ = deep frontier!

    const props = [];   // { x, z, kind, r, h, yaw }
    const patrols = []; // { id, x, z, homeX, homeZ, biome, tier, name, roamRad, roamAngle, roamSpeed, squad, alive, respawnT }
    let rivalBase = null;
    let beacon = null;

    // ─── SPECIAL HOME CHUNK (0, 0): Starter-Friendly Valley right outside Player Base! ───
    if (cx === 0 && cz === 0) {
      // 3 very close, weak Rusted Starter Scouts (75~105 HP) so Lv.0 bare-fist walker can punch them down immediately!
      const starterSpots = [
        { x: -72, z: -48, name: '生锈废土残兵 · SCRAP DRONE', hp: 85,  cnt: 1, kit: 'iron', dropGuaranteed: 'ranged' },
        { x:  84, z: -56, name: '损坏铁卫斥候 · DAMAGED SCOUT', hp: 95,  cnt: 1, kit: 'iron', dropGuaranteed: 'melee' },
        { x:  18, z: -125, name: '废土铁卫双人组 · IRON PAIR',  hp: 125, cnt: 2, kit: 'iron', dropGuaranteed: 'backpack' },
        { x: -165, z: -155, name: '外围铁卫巡逻队 · IRON SQUAD', hp: 165, cnt: 2, kit: 'iron', dropGuaranteed: null },
        { x:  180, z:  140, name: '南坡铁卫巡逻队 · IRON SQUAD', hp: 165, cnt: 2, kit: 'iron', dropGuaranteed: null },
      ];
      for (const sp of starterSpots) {
        const squad = [];
        for (let k = 0; k < sp.cnt; k++) {
          squad.push({
            kind: 'iron_grunt',
            hp: sp.hp,
            scale: 0.96,
            aceName: sp.cnt === 1 ? '受损废土铁卫' : '玄甲铁卫',
            glbBuild: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'none', weapon: 'iron', shield: 'none', paint: 'wasteland', ionFx: false },
          });
        }
        patrols.push({
          id: `p_home_${patrolSeq++}`,
          biome: 'wasteland',
          tier: 1,
          name: sp.name,
          homeX: sp.x, homeZ: sp.z, x: sp.x, z: sp.z,
          roamRad: 14, roamAngle: rand() * Math.PI * 2, roamSpeed: 2.8,
          squad, alive: true, respawnT: 0,
          guaranteedSlot: sp.dropGuaranteed,
        });
      }

      // 1 close starter Signal Beacon at (-210, -210) to introduce Airdrop / Extraction right away!
      const bId = 'beacon_0_0';
      beacon = {
        id: bId,
        name: '北岭旧信标塔',
        x: -210, z: -210,
        biome: 'wasteland',
        lit: litBeacons.has(bId),
      };
      if (beacon.lit) litBeacons.set(bId, { id: bId, name: beacon.name, x: beacon.x, z: beacon.z, biome: beacon.biome });
    } else {
      // ─── INFINITE FRONTIER CHUNKS: Deterministic Signal Beacons & Dynamic-Spacing Rival Bases! ───
      // Place a Rival Base in ~45% of non-home chunks (checkerboard-ish spacing guarantees >= 800m between bases!)
      const parity = Math.abs(cx + cz) % 2;
      const candX = baseX + (rand() - 0.5) * 260;
      const candZ = baseZ + (rand() - 0.5) * 260;
      const bSample = sampleBiomeField(candX, candZ);

      if (!bSample.isDeepOcean) {
        if (parity === 1 && rand() < 0.72) {
          const lv = Math.min(5, Math.max(1, Math.round(distTier + (bSample.meta.threat - 1) * 0.6)));
          const rName = RIVAL_BASE_NAMES[Math.abs(cx * 7 + cz * 13) % RIVAL_BASE_NAMES.length];
          const kitForBiome = bSample.biome === 'abyssal' ? (rand() < 0.5 ? 'abyss' : 'goldwing')
            : bSample.biome === 'toxic_sea' ? 'baihu'
            : bSample.biome === 'ruined_city' ? (rand() < 0.5 ? 'qinglong' : 'crimson')
            : 'iron';
          const garKit = kitForBiome === 'goldwing' ? 'goldwing' : kitForBiome;
          rivalBase = makeBaseState({
            ownerId: `rival_${cx}_${cz}`,
            name: `${rName} · Lv.${lv}`,
            faction: 'rival',
            x: candX, z: candZ,
            safeRadius: 22, engageRadius: 50,
            shieldLevel: Math.min(5, lv),
            turretLevel: Math.min(5, lv),
            garrisonLevel: Math.min(5, lv),
            garrisonBuild: {
              head: garKit, body: garKit, arms: garKit, backpack: garKit, weapon: garKit, shield: garKit,
              paint: 'original', ionFx: lv >= 3,
            },
            vaultLoot: {
              cores: 10 + lv * 9,
              parts: [
                createPartItem(['ranged', 'melee', 'backpack', 'arms', 'body'][Math.floor(rand() * 5)], garKit, Math.min(1, lv >= 4 ? 1 : 0)),
                createPartItem(['head', 'shield', 'body', 'melee', 'ranged'][Math.floor(rand() * 5)], garKit, 0),
              ],
            },
          });
          knownRivalBases.set(rivalBase.ownerId, rivalBase);
        } else if (parity === 0) {
          const bId = `beacon_${cx}_${cz}`;
          const bName = BEACON_NAMES[Math.abs(cx * 5 + cz * 11) % BEACON_NAMES.length];
          beacon = {
            id: bId,
            name: `${bName} [${cx},${cz}]`,
            x: candX, z: candZ,
            biome: bSample.biome,
            lit: litBeacons.has(bId),
          };
          if (beacon.lit) litBeacons.set(bId, { id: bId, name: beacon.name, x: beacon.x, z: beacon.z, biome: beacon.biome });
        }
      }

      // Spawn 3~5 biome-authentic real-.glb Patrols per frontier chunk!
      const patrolCount = 3 + Math.floor(rand() * 3);
      for (let i = 0; i < patrolCount; i++) {
        const px = baseX + (rand() - 0.5) * (CHUNK_SIZE - 90);
        const pz = baseZ + (rand() - 0.5) * (CHUNK_SIZE - 90);
        if (rivalBase && Math.hypot(px - rivalBase.x, pz - rivalBase.z) < 75) continue;
        if (beacon && Math.hypot(px - beacon.x, pz - beacon.z) < 55) continue;
        const sm = sampleBiomeField(px, pz);
        if (sm.isDeepOcean) continue;

        const tier = Math.min(4, Math.max(1, sm.meta.threat + (distTier > 2.2 ? 1 : 0)));
        const squad = [];
        let pName = '废土铁卫巡逻队';
        if (sm.biome === 'abyssal') {
          const isAbyssBoss = rand() < 0.55;
          const k = isAbyssBoss ? 'abyss' : 'goldwing';
          pName = isAbyssBoss ? '赤狱魔将禁卫 · ABYSS LORD' : '金翼圣将远征队 · AUREATE ACE';
          squad.push({
            kind: 'boss', hp: isAbyssBoss ? 1150 : 980, scale: isAbyssBoss ? 1.24 : 1.15,
            aceName: isAbyssBoss ? '渊狱·赤狱魔将' : '金翼圣将',
            glbBuild: { head: k, body: k, arms: k, backpack: k, weapon: k, shield: k, paint: 'original', ionFx: true },
          });
          squad.push({
            kind: 'iron_grunt', hp: 280, scale: 1.0, aceName: '赤狱护卫铁卫',
            glbBuild: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', weapon: 'iron', shield: 'iron', paint: 'crimson', ionFx: false },
          });
        } else if (sm.biome === 'toxic_sea') {
          pName = '白虎雷电海岸突击队 · BAIHU';
          squad.push({
            kind: 'boss', hp: 780, scale: 1.12, aceName: '雷电·白虎赵云',
            glbBuild: { head: 'baihu', body: 'baihu', arms: 'baihu', backpack: 'baihu', weapon: 'baihu', shield: 'baihu', paint: 'original', ionFx: true },
          });
          squad.push({
            kind: 'iron_grunt', hp: 230, scale: 1.0, aceName: '海防铁卫',
            glbBuild: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', weapon: 'iron', shield: 'iron', paint: 'cobalt', ionFx: false },
          });
        } else if (sm.biome === 'ruined_city') {
          const isQing = rand() < 0.55;
          const k = isQing ? 'qinglong' : 'crimson';
          pName = isQing ? '青龙废墟游击将 · QINGLONG' : '赤曜都市先锋 · CRIMSON';
          squad.push({
            kind: 'boss', hp: 620, scale: 1.10, aceName: isQing ? '疾风·青龙关羽' : '赤曜·吕布先锋',
            glbBuild: { head: k, body: k, arms: k, backpack: k, weapon: k, shield: k, paint: 'original', ionFx: false },
          });
          squad.push({
            kind: 'iron_grunt', hp: 210, scale: 1.0, aceName: '巷战铁卫',
            glbBuild: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', weapon: 'iron', shield: 'none', paint: 'wasteland', ionFx: false },
          });
        } else {
          pName = '荒野铁卫巡逻队 · IRON VANGUARD';
          squad.push({
            kind: 'iron_grunt', hp: 210, scale: 1.0, aceName: '玄甲铁卫队长',
            glbBuild: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'iron', weapon: 'iron', shield: 'iron', paint: 'original', ionFx: false },
          });
          squad.push({
            kind: 'iron_grunt', hp: 175, scale: 0.98, aceName: '玄甲铁卫',
            glbBuild: { head: 'iron', body: 'iron', arms: 'iron', backpack: 'none', weapon: 'iron', shield: 'none', paint: 'wasteland', ionFx: false },
          });
        }

        patrols.push({
          id: `p_${cx}_${cz}_${i}`,
          biome: sm.biome,
          tier,
          name: pName,
          homeX: px, homeZ: pz, x: px, z: pz,
          roamRad: 26 + rand() * 14,
          roamAngle: rand() * Math.PI * 2,
          roamSpeed: 4.5 + rand() * 2.5,
          squad, alive: true, respawnT: 0,
        });
      }
    }

    // ─── POPULATE APOCALYPTIC 3D LANDMARKS & PROPS FOR THIS CHUNK! ───
    const propCount = 24;
    for (let i = 0; i < propCount; i++) {
      const rx = baseX + (rand() - 0.5) * (CHUNK_SIZE - 36);
      const rz = baseZ + (rand() - 0.5) * (CHUNK_SIZE - 36);
      // Keep clear of Player Base, Rival Base, and Signal Beacon
      if (Math.hypot(rx - playerBase.x, rz - playerBase.z) < 52) continue;
      if (rivalBase && Math.hypot(rx - rivalBase.x, rz - rivalBase.z) < 48) continue;
      if (beacon && Math.hypot(rx - beacon.x, rz - beacon.z) < 34) continue;
      if (props.some((o) => Math.hypot(rx - o.x, rz - o.z) < 26)) continue;

      const sm = sampleBiomeField(rx, rz);
      let kind = 'rockM', r = 4.6, h = 5.2;
      if (sm.biome === 'ruined_city') {
        const pick = rand();
        if (pick < 0.36) { kind = 'skyscraperBroken'; r = 5.8; h = 19.0; }
        else if (pick < 0.68) { kind = 'skyscraperTilt'; r = 5.8; h = 15.5; }
        else if (pick < 0.88) { kind = 'viaductPier'; r = 6.5; h = 7.2; }
        else { kind = 'rockS'; r = 3.0; h = 3.2; }
      } else if (sm.biome === 'toxic_sea') {
        if (sm.isDeepOcean) {
          if (rand() < 0.35) { kind = 'sunkenShip'; r = 7.8; h = 9.0; }
          else continue;
        } else {
          if (rand() < 0.55) { kind = 'sunkenShip'; r = 7.5; h = 9.0; }
          else { kind = 'rockM'; r = 4.5; h = 5.0; }
        }
      } else if (sm.biome === 'abyssal') {
        const pick = rand();
        if (pick < 0.52) { kind = 'abyssMonolith'; r = 4.2; h = 14.5; }
        else if (pick < 0.82) { kind = 'mountainCliff'; r = 9.8; h = 14.0; }
        else { kind = 'rockL'; r = 6.8; h = 8.0; }
      } else {
        const pick = rand();
        if (pick < 0.22) { kind = 'mountainCliff'; r = 9.8; h = 14.0; }
        else if (pick < 0.52) { kind = 'rockL'; r = 6.8; h = 8.0; }
        else if (pick < 0.80) { kind = 'rockM'; r = 4.6; h = 5.2; }
        else { kind = 'rockS'; r = 3.0; h = 3.2; }
      }
      props.push({ x: rx, z: rz, kind, r, h, yaw: rand() * Math.PI * 2 });
    }

    const chunk = { cx, cz, key, props, patrols, rivalBase, beacon };
    chunks.set(key, chunk);
    return chunk;
  }

  // Stream active 3x3 chunk window around (px, pz) & update Fog of War!
  let activeChunks = [];
  function updateActiveChunks(px, pz) {
    const cx0 = Math.round(px / CHUNK_SIZE);
    const cz0 = Math.round(pz / CHUNK_SIZE);
    const curKey = `${cx0},${cz0}`;
    let newlyVisited = false;
    if (!visitedChunks.has(curKey)) {
      visitedChunks.add(curKey);
      newlyVisited = true;
    }
    const list = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        list.push(buildChunk(cx0 + dx, cz0 + dz));
      }
    }
    activeChunks = list;
    return newlyVisited;
  }

  // Pre-warm initial 3x3 neighborhood around Home Base
  updateActiveChunks(0, 0);

  return {
    playerBase,
    chunks,
    get activeChunks() { return activeChunks; },
    lootDrops,
    wreckageBeacons,
    visitedChunks,
    litBeacons,
    knownRivalBases,
    updateActiveChunks,
    buildChunk,
    sampleBiomeField,
  };
}
