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

## Milestone 1: Combat Feel, Model Detail & Visual Polish (Next Up)
- [ ] **Higher-Detail 3D SD Mech Geometry**: Add panel bevels, knee verniers, articulated elbow/knee bends, muzzle flash meshes, and richer metallic specular contrast
- [ ] **Just Guard / Beam Shield Parry**: Add dedicated guard/parry mechanic (deflecting beams with sparks & counter-stagger)
- [ ] **Melee Clash & Air-Juggle Polish**: Smooth aerial chase camera & vertical combo follow-ups when launching enemies with 3rd hit
- [ ] **Enhanced Particle & Lighting Polish**: Directional shell sparks, volumetric smoke wisps rising from craters, and subtle ambient falling night ash/embers (doomsday atmosphere!)
- [ ] **Title Screen / Hangar Quick-Start & Pause Menu**: Clean start screen with live background camera orbit + customizable keybindings

---

## Milestone 2: Multi-Mecha Roster & Loadout System
- [ ] Playable **3-Class Roster** (All-Rounder / Infighter / Sharpshooter) switchable between sorties or mid-battle
- [ ] Second AI Wingman (**3-Unit Full Squad** like *SD Gundam Battle Alliance*) + simple squad command (`Focus Target` / `Cover Me`)
- [ ] Upgradeable parts / chips (Boost capacity, Funnel count, Saber damage, Evade window) earned from defeated waves

---

## Milestone 3: Stages, Giant MA Bosses & Progression
- [ ] **Stage 2: Ruined Night Highway & Airfield** (based on `docs/references/concept-4b-night-ruins.jpg` — broken overpass piers, smoldering asphalt craters, burning wreckage)
- [ ] **Stage 3: Orbital Colony Debris Field** (low-gravity night orbit with floating structural girders)
- [ ] **Colossal Mobile Armor (MA) Boss Fights**: Multi-phase giant boss with destructible parts, sweeping floor beams requiring `Space` aerial hover, and dramatic finisher sequence

---

## Milestone 4: Packaging, Engineering & Release
- [ ] Optional migration to **Vite + TypeScript** once codebase exceeds ~15 modules (for strict type safety & hot reload)
- [ ] Gamepad (`navigator.getGamepads()`) support alongside pure keyboard
- [ ] High-score / mission rank (`S / A / B`) summary screen
- [ ] Deploy to custom/anonymous domain (Netlify / Cloudflare Pages) when ready for public sharing
