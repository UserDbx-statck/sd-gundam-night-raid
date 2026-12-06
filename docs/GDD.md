# SD GUNDAM NIGHT RAID — Game Design Document (GDD)

## 1. High Concept
**Genre**: Pure-Keyboard 3D Top-Down / Bird's-Eye Aerial Mecha Action RPG
**Core Fantasy**: Pilot an ultra-agile chibi 3D SD Gundam with AI wingmen across dark, apocalyptic night battlefields—drifting at blazing speed, leaving glowing scorched tracks, soaring over jagged rock ridges, chaining Boost-Cancel beam-saber combos, deploying 6 independent 3D funnels, and shattering towering Boss Mobile Armors.

---

## 2. Core Gameplay Loop
1. **High-Speed Positioning & Reading**: Skate across the dark wasteland using `WASD`, read enemy red telegraph beams, and weave around (or `Space`-hover over) central rock cover.
2. **Hard Lock-On & Target Priority**: Use `O` / `Tab` to snap onto priority threats (Sniper Doms first, then flanking Zakus, then the Crimson Ace Boss).
3. **Aggressive Combo & Resource Cycle**:
   - Chip & pressure at range with Beam Rifle (`J`) and 6 Floating Funnels (`U`).
   - Trigger **Newtype Just-Evade** (`Shift`) on incoming shots to refill Boost and gain SPA meter.
   - Close distance instantaneously with **Magnetic 3-Hit Beam Saber Rush** (`K`), **Boost-Cancel** (`Shift`) out of recovery, and release a **Charged Piercing Mega Beam** (`Hold J`).
4. **Stagger / BREAK & Execution**: Fill the Boss's yellow Stagger/Balancer bar to trigger **`STAGGER BREAK!!`** (5s vulnerable window, 1.7× critical damage) and finish with **SPA Full Burst** (`I`).

---

## 3. Player & Ally Mecha Roster (Current & Planned)
| Unit | Role | Signature Mobility & Weapons | Status |
| :--- | :--- | :--- | :--- |
| **RX-F Gundam** (Player) | All-Rounder Ace | Hi-MAT Wing Binders, Beam Rifle / Charged Mega Beam, 3-Hit Neon Beam Saber, 6 Cyan Funnels, Full Burst SPA | Implemented (v0.2) |
| **Red Wing Ally** (AI) | Fire Support | Swept crimson wings, amber thrusters, rapid beams & curving micro-missile salvos | Implemented (v0.2) |
| **Heavy Buster Ally** (Planned) | Sharpshooter | Long-range railgun & suppression missile barrages | Planned (M2) |
| **Brawler Exia-Type** (Planned) | Infighter | Dual physical/beam blades, 5-hit air-juggle combo, Trans-Am overdrive | Planned (M2) |

---

## 4. Enemy Archetypes & Boss Design
- **Zaku II Assault** *(Implemented)*: Agile flankers firing orange plasma bursts.
- **Dom Sniper** *(Implemented)*: Keeps range behind rocks; projects a 0.85s blinking red laser sightline before firing a high-speed piercing beam.
- **Crimson Ace Commander** *(Implemented)*: Armored crimson Boss with Stagger/BREAK gauge, lateral boost-dashes with red afterimages, curving missile volleys, and telegraphed sweeping Mega Particle Beam.
- **Giant Mobile Armor (MA) Bosses** *(Planned — M3)*: Multi-part colossal bosses (e.g., Big Zam / Shamblo / Hashmal inspired) occupying an entire flank with destructible sub-turrets, wide beam sweeps, and aerial weak-point cores.

---

## 5. Visual & Audio Direction
- **Lighting**: Night-time wasteland with procedural normal-mapped sand ripples & dry cracks, illuminated by up to 24 real-time dynamic 3D point lights + HDR ACES Bloom.
- **Tactile Feedback**: Persistent scorched skid tracks & hot glowing beam-burn lines, dynamically lit billowing dust plumes, 3D hologram afterimages, shockwave rings, and toggleable HD-2D pixel aesthetic (`[P]`).
- **Audio**: Crisp sci-fi beam sweeps, chunky metallic saber impacts, Newtype chime on Just-Evade, funnel deploy arpeggios, warning beeps, and dynamic thruster roar.
