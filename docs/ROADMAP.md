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
