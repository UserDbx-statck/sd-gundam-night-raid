# SD GUNDAM NIGHT RAID — Development Roadmap

## Milestone 0: Core Playable Prototype ✅ (Completed)
- [x] Zero-dependency WebGL 2 HDR 3D renderer + 24 dynamic point lights + ACES Gaussian Bloom
- [x] 1024×1024 normal-mapped night wasteland + persistent scorched drift tracks & glowing beam burns
- [x] Sculpted multi-faceted dark basalt rock formations
- [x] Articulated 3D Q-version SD Gundam, Red Wing Ally, Zaku II, Dom Sniper, Crimson Ace Boss & 3D Funnels
- [x] Pure-keyboard arcade controls (`WASD`, `Shift`/`L`, `Space`, `J/K/U/I`, `O`/`Tab`/`N`, `-`/`=`, `P`)
- [x] Hard Lock-On with animated orange reticle, target HP arc, rangefinder & subtle tactical tether
- [x] Newtype Just-Evade slow-mo, Boost-Cancel, 3-hit Magnetic Saber combo, Charged Mega Beam & SPA Full Burst
- [x] Procedural Web Audio sound synthesizer

---

## Milestone 1: Combat Feel, Model Detail & Visual Polish (In Progress)
- [x] **Higher-Detail 3D SD Mech Geometry**: Added chamfered armor bevels (`addBevelBox`), glowing knee/calf verniers, 2-segment articulated elbow/knee bends, 3D starburst muzzle flash meshes, and enhanced metallic specular contrast shader
- [x] **Just Guard / Beam Shield Parry**: Added dedicated `H`/`G` 3D hexagonal energy Beam Shield guard + 0.24s **JUST GUARD** parry window (zero dmg, +Boost/+SPA, counter-deflects enemy beams & mega-lasers with golden sparks & heavy stagger)
- [ ] **Melee Clash & Air-Juggle Polish**: Smooth aerial chase camera & vertical combo follow-ups when launching enemies with 3rd hit
- [~] **Enhanced Particle & Lighting Polish**: Ambient falling/drifting night ash embers added; directional shell sparks & crater smoke wisps next
- [x] **Title Screen / Hangar Quick-Start & Blueprint Codex**: Live 3D orbiting Title Screen, Post-Sector 3D Scrap Hangar with real-time part preview/evolution/reactor EN management, Branching Sector Select & `localStorage` Meta Codex

---

## Milestone 2: Modular 5-Slot Scrap-to-God Equipment Roguelite ✅ (Implemented)
- [x] **5-Slot Real-Time 3D Modular Mecha System (`HEAD / ARMS / LEGS / BACKPACK / WEAPON`)**: 31 distinct parts across Scrap, Zaku, Dom Sniper, Red Wing, RX-F Gundam, Crimson Ace & Legendary MA-09 tiers — swapping both 3D articulated geometry and core abilities
- [x] **Lone-Wolf Zero-to-Hero Scrap Prototype (`SCRAP-00`)**: Start stripped-down with slow walk & basic attack; unlock Quick Step, Aerial Hover, Beam Shield Just Guard, Funnels/Missiles & Mega Beam by looting enemy parts
- [x] **Targeted Part-Break (`V` / `1-5`)**: Mark enemy parts mid-combat to blast them visually off the 3D mech and guarantee their drop (plus physical lockable pods on MA-09)
- [x] **Energy Core Evolution (`Mk-I → Mk-II → OVERDRIVE`) & Reactor Output / OVERLOAD**: Unpicked drops auto-salvage into Energy Cores to evolve equipped slots or expand EN capacity; force-equipping over EN cap triggers `OVERLOAD`
- [x] **6-Stage Branching Night Raid + Endless Abyss + Meta Codex**: Sector 1 lone-Zaku 1v1 → branching Sectors 2/3/5 → Crimson Ace Mid-Boss → Colossal MA-09 Final Boss → Endless Sector 7+ + `localStorage` Blueprint Codex with post-clear starting blueprint unlock

---

## Milestone 3: Stages, Giant MA Bosses & Progression
- [ ] **Stage 2: Ruined Night Highway & Airfield** (based on `docs/references/concept-4b-night-ruins.jpg` — broken overpass piers, smoldering asphalt craters, burning wreckage)
- [ ] **Stage 3: Orbital Colony Debris Field** (low-gravity night orbit with floating structural girders)
- [x] **Colossal Mobile Armor (MA) Boss Fights**: Implemented **`MA-09 ECLIPSE`** (Wave 2+ & instant `[B]` encounter) with multi-part articulated claw legs, 2 destructible lockable Wing Beam Pods (`PART BREAK!!`), Phase 2 Overdrive repulsor pulse, aerial dorsal core weak-point bonus, and sweeping floor Mega-Particle Beam requiring `Space` aerial hover or `H` Just Guard parry

---

## Milestone 4: Packaging, Engineering & Release
- [ ] Optional migration to **Vite + TypeScript** once codebase exceeds ~15 modules (for strict type safety & hot reload)
- [ ] Gamepad (`navigator.getGamepads()`) support alongside pure keyboard
- [ ] High-score / mission rank (`S / A / B`) summary screen
- [ ] Deploy to custom/anonymous domain (Netlify / Cloudflare Pages) when ready for public sharing

---

## Milestone 5: 1200m Open-World Hardcore Extraction & Personal Base Raid ✅ (Implemented)
- [x] **`1200m × 1200m` Continuous Night Wasteland & Inverted 4-Ring Zones**: Seamless world-space tiled normal-mapped terrain with macro variation, 4 concentric danger zones (`Ring 1 Outer Bases` → `Ring 2 Rift Outpost` → `Ring 3 Ancient Ace Frontier` → `Ring 4 Abyssal Boss Core`), and local `160m × 160m` sliding high-res scorch drift-track decal window (`src/gl-engine.js`)
- [x] **Seamless 3-State Damped Camera (`95m ↔ 48m ↔ Base Hangar`)**: Zero scene cuts — wide panoramic exploration zooms smoothly in `~0.45s` into combat with a crisp 72-segment holographic Tactical Engagement Ring and `1.2s` push-out disengage mechanic (`src/game3d.js`)
- [x] **Extreme Hardcore Extraction & Corpse-Run Loop**: Starter `⚪ 废土基础素体` progression, field loot light pillars → on-board Cargo Bay → auto-bank & heal at Player Base Safe Dome; dying in the wild drops 100% Cargo + 1–2 random equipped non-base parts into a timed `☠ 阵亡残骸信标` for corpse-runs (with free starter fallback to prevent soft-locks)
- [x] **Streamlined 2-Core Personal Base (`机甲工坊` & `基地防卫`)**: 6-slot cross-kit `.glb` modular assembly from Stash, live 3D hover preview, 7 unified paint schemes, `Mk-I → Mk-II → OVERDRIVE` evolution & Ion FX, plus real-time 3D Base Turrets (Lv.1–5), Shield Dome (Lv.1–5), and `.glb` Garrison AI Defender (Lv.1–5) (`src/hangar-ui.js`, `src/world-meshes.js`)
- [x] **3 Raidable AI Rival Bases & Multiplayer-Ready `BaseState` Schema**: Symmetrical `BaseState` data layer (`src/world-state.js`) powering Player Base & 3 outer-ring AI Rival Bases (breakable Shield Dome, targetable rotating Laser Turrets, `.glb` Garrison AI Ace, and burst-open Loot Vault) + Wide Tactical Radar HUD (`src/hud.js`)

---

## Milestone 6: Infinite Chunk-Streaming Apocalyptic World, 7-Mecha .glb Roster & Game-Native 3D Spatial UI ✅ (Implemented)
- [x] **Infinite Chunk-Streaming World (`src/chunk-world.js`, Zero Hard Walls)**: Deterministic `600m × 600m` streaming chunks around the player (constant 60fps at any distance) with dynamic-spacing AI Rival Bases (`≥ 850m` spacing) and discoverable **Signal Beacons** (Base Airdrop + 6-second Field Extraction Holdout) — built for seamless 100+ player future scaling
- [x] **4 Organic Apocalyptic Biomes & 3D Landmarks (`src/gl-engine.js`, `src/world-meshes.js`)**: Shared analytic multi-biome terrain shader + procedural 3D landmarks (Wasteland Mountain Cliffs, Ruined City Skyscrapers & Broken Highway Viaducts, Polluted Black Sea Oil-Slick Waves & Half-Sunken Freighters, Abyssal Magma Fissures & Obsidian Monoliths) with `.glb` override hooks
- [x] **7 Full Cross-Kit Real `.glb` Mecha Kits (`src/modular-mecha.js`)**: Imported `iron-vanguard.glb` (铁卫), `qinglong-mecha.glb` (青龙关羽), `baihu-mecha.glb` (白虎赵云), and `abyss-mecha.glb` (赤狱魔将) alongside `base`, `crimson-mecha.glb`, and `gold-wing-mecha.glb` — all 100% socket-aligned across 6 slots for player assembly AND live biome enemies/bosses
- [x] **True Lv.0 Bare-Metal Start + Diablo Random Affixes + 5 Elemental U/I Skills (`src/world-state.js`, `src/game3d.js`)**: Strict Lv.0 slow bipedal walking with zero thrusters/dash/gun/blade (punch damaged starter scouts to earn first gear); every looted part rolls 1–3 random affixes (`SPD`, `ASPD`, `ATK`, `U-Range`, `U-Power`, `Cast-CD`, `I-Range`, `I-Power`) driving 5 distinct elemental skills (Iron Missiles, Crimson Plasma, Qinglong Wind Vortex, Baihu Chain Lightning, Goldwing Funnels, Abyss Cataclysm)
- [x] **Game-Native Armored Core 3D Spatial Hangar + Tarkov Grid Stash + `[M]` Fog-of-War Continent Map (`src/hangar-ui.js`, `src/hud.js`)**: Eliminated emojis & web-card lists — live 3D-to-2D holographic leader-lines pointing directly to the spinning `.glb` mech's 6 sockets, beveled SVG blueprint grid inventory with green/red stat delta comparison tooltip, and fullscreen clickable `[M]` Apocalyptic Continent Map with Fog of War & Beacon Airdrop

---

## Milestone 7: 7-Slot White-Starter Progression, EXVS Dual-Synergy Melee Styles & 41° Heroic Action Camera ✅ (Implemented)
- [x] **7-Slot Modular Loadout & Full White-Quality Starter Kit (`src/modular-mecha.js`, `src/world-state.js`)**: Split main-hand into independent **`ranged [J]`** and **`melee [K]`** slots (`head`, `body`, `arms`, `backpack`, `ranged`, `melee`, `shield`); players start with a complete 7-piece White Starter loadout (`废土生锈小手枪`, `废土铁管短刃`, `老旧民用推进包` with weighty bipedal march + `[Shift]` short spark-dash, `废土铁皮小盾`, starter armor) and dynamically swap held `.glb` ranged/melee weapon meshes mid-combat
- [x] **EXVS / Armored Core VI Dual-Synergy Melee vs Ranged (`src/game3d.js`)**: Ranged `[J]` provides safe sustained poke (ammo/reload, `×0.55` vs Rival Base Shield Domes), while Melee `[K]` excels with **2.5× burst & 3× Stagger**, **2.0× Base Shield-Shred**, **instant Hit-to-Refill Boost & SPA**, and zero ammo
- [x] **4 Distinct Melee Weapon Choreographies & 5-Tier Rarity VFX (`src/game3d.js`)**: `dagger` (rapid tight jab), `axe` (2-hit heavy overhead slam + ground scorch), `blade` (3-hit sweeping crescent ending in **360° spinning whirlwind**), and `spear` (piercing forward dragon-lance thrusts + halberd finisher), with bullet/muzzle/slash/shockwave VFX scaling across `⚪ common → 🔵 uncommon → 🟣 rare → 🌸 epic → 🟡 legendary`
- [x] **Heroic ~41° 3D Action Camera & 7-Slot Spatial Hangar/HUD (`src/game3d.js`, `src/hangar-ui.js`, `src/hud.js`)**: Adjusted exploration/combat pitch from steep top-down to heroic ~41° 3D perspective (`46m` walk / `68m` flight / `34m` combat zoom) with full-body bipedal mecha march animation, 7 live 3D holographic Hangar leader-lines (`HD-01`..`SH-07`), and 7 color-coded HUD slot pips (`头 躯 臂 背 枪 刃 盾`)
