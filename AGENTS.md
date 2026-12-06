---
description: Core project context, architecture, visual pillars, and engineering conventions for SD GUNDAM NIGHT RAID.
---

# SD GUNDAM NIGHT RAID — Project Context (`AGENTS.md`)

## 1. Project Vision
A high-speed, pure-keyboard **3D Q-version (SD) Gundam Night Combat Action Game** inspired by:
- **Gameplay & Combat Loop**: *SD Gundam Battle Alliance* (`激斗同盟`) + *Gundam EXVS* agility (3-unit squad synergy, Boost-Cancel combos, aerial hovering, floating 3D funnels, Stagger/BREAK boss fights, Newtype Just-Evade slow motion).
- **Camera & Atmosphere**: Steep wide bird's-eye night arena (~56° fixed-angle, full-screen dark wasteland with zero sky/horizon, small ~6–9% height articulated 3D mechs), high-contrast dynamic point lights (cyan/amber thruster pools illuminating dark cracked sand & craggy basalt rock ridges), persistent scorched boost-drift skid tracks, billowing lit dust clouds, and minimal translucent tactical HUD.
- **Visual References**:
  - Primary visual north star: `docs/references/concept-4a-night-wasteland.jpg`
  - Secondary ruined-outpost & melee reference: `docs/references/concept-4b-night-ruins.jpg`
  - Current live WebGL 2 prototype baseline: `docs/references/prototype-live-v2.png`

## 2. Current Architecture (Zero-Dependency WebGL 2 HDR Engine)
All code lives in `src/` as native ES Modules with zero build step (runs directly via any static HTTP server):
- `index.html` — Dual stacked canvases (`#gl` WebGL 2 3D scene + `#hud` Retina 2D tactical HUD).
- `src/math.js` — Column-major `mat4` perspective, lookAt, TRS transforms, ray-plane intersection, screen projection.
- `src/gl-engine.js` — Custom WebGL 2 HDR renderer (`RGBA16F` FBO), 1024×1024 procedural normal-mapped night wasteland, 1024×1024 real-time scorched drift-track decal canvas, 24 dynamic 3D point lights, inverted-hull 3D dark outlines, volumetric ribbon/billboard FX batches, 4-pass Gaussian HDR Bloom + ACES Filmic tone mapping + optional HD-2D pixelate mode (`[P]`).
- `src/sd-models.js` — Hierarchical multi-part articulated 3D Q-version SD mechs (`gundam`, `ally`, `zaku`, `sniper`, `boss`), 3D floating funnels, flickering jet thruster cones, and sculpted dark basalt rock formations.
- `src/game3d.js` — Core combat simulation: boost-skating drift physics, true 3D aerial hover (`Space`), Quick Step + Newtype Just-Evade slow-mo (`Shift`/`L`), magnetic 3-hit Beam Saber lunge (`K`), tap Beam Rifle / hold Charged Mega Beam (`J`), 6 independent 3D Funnels (`U`), SPA Full Burst (`I`), Hard Lock-On (`O`/`Tab`/`N`), telegraphed red laser enemy/Boss AI, and Stagger/BREAK system.
- `src/hud.js` — Translucent tactical HUD: rotating orange lock-on reticle + target HP arc + rangefinder + subtle tether line, around-mech charge arc, compact bottom-right circular HP/Boost gauge, Boss HP/Stagger bar, and floating damage/status callouts.
- `src/audio.js` — Zero-dependency procedural Web Audio synthesizer.
- `src/main.js` — Bootstrap, DPR-aware resize, pure-keyboard input bindings, 60fps loop.

## 3. Hard Conventions & Invariants
1. **Coordinate System**: Right-handed 3D (`+Y` up, `+Z` forward at `yaw = 0`, `+X` left arm / `-X` right weapon arm). Forward vector for yaw is `(sin(yaw), 0, cos(yaw))`.
2. **Pure Keyboard First**: Do NOT re-introduce mouse aiming or cursor reticles. All combat controls must stay comfortable with two hands on keyboard (`WASD`/`Arrows` + `Shift`/`Space` + `J/K/L/U/I/O/Tab`).
3. **True Articulated 3D Mechs**: Never replace mechs with flat 2D sprites or rigid boxes. Maintain independent lower-body flight orientation (`moveYaw`) and upper-torso target tracking (`aimYaw`), animated leg sweep, flaring wings, and dynamic 3D bank/pitch.
4. **Linear-Space Night Lighting**: Because `COMPOSITE_FS` applies `pow(col, 1/2.2)` gamma, keep linear terrain/rock ambient low (`~0.02–0.07`) so the battlefield stays moody dark night and glowing thrusters/beams/explosions pop with high contrast.
5. **Local Dev & Verification**:
   - Run locally: `python3 -m http.server 8765`
   - Always visually inspect in browser after rendering/shader/HUD changes and verify zero console/WebGL errors.

## 4. Living Docs
- Read `docs/GDD.md` for full gameplay, mecha roster, weapon, and boss design specs.
- Read `docs/ROADMAP.md` before starting any new feature to see current milestone priorities and backlog.
- Keep `docs/ROADMAP.md` updated as tasks are completed.
