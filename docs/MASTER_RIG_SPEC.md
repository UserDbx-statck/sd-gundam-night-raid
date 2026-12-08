# Master Mecha Rig & Weapon Asset Spec (`v1.0`)

> **Goal**: Hand-craft **1 gold-standard Master Prototype Mecha (`master-proto-v1.glb`) + Standalone Weapon `.glb` Pack** using local **Blender 5.3.0 Python (`bpy`)**, then validate every combat motion (Walk, Mach Boost, Retro Brake, Hover, Rifle Recoil, Heavy Cannon, 3-Hit Melee, Guard) in `action-studio.html` before mass-producing any other mecha variants.

---

## 1. Why We Are Building a Master Rig First

Previous Meshy/Image-to-3D `.glb` assets had 4 structural blockers:
1. **No Elbow / Knee / Wrist joints**: Entire arm and leg were rigid single blocks, limiting animation expressiveness.
2. **Fused, inconsistent weapons**: Weapons were fused into the right fist with mismatched axes (`baihu` pointed `+X`, `qinglong` clipped legs, `crimson` was missing its rear shaft tail).
3. **No standard Sockets**: Muzzle flash, backblast, main thrusters, and chest retro-thrusters relied on guessed hardcoded offsets.
4. **Inconsistent scales & proportions**: Needed per-kit scale hacks (`0.78×`) and oversized SD proportions caused clipping during wide combat poses.

---

## 2. Local Tooling Already Installed (100% Free, Zero Credits)

- **Blender 5.3.0 CLI**: `/opt/homebrew/bin/blender --background --python scripts/build_master_mecha.py`
  - Builds beveled hard-surface mecha armor, inner dark mechanical frame, glowing visor/thrusters, exact joint pivots, and Empty Socket nodes.
  - Exports directly to `assets/models/master-proto-v1.glb` and `assets/models/weapons/*.glb` with `export_yup=True`, `export_apply=False` (preserving local joint origins & node hierarchy!).
  - Can also render multi-angle Cycles/EEVEE inspection turnarounds straight to disk for rapid visual iteration.
- **Live WebGL 2 Preview**:
  - Local HTTP server: `http://localhost:8766/action-studio.html` (or start `python3 -m http.server 8766`)
  - WebGL 2 Engine & Loader: `src/glb-loader.js`, `src/modular-mecha.js`, `src/gl-engine.js`, `src/action-studio.js`

---

## 3. Coordinate System & Scale Contract (Strict Engine Invariants)

Exported glTF (after Blender `export_yup=True`):
- **Up**: `+Y` (feet sole resting cleanly at `Y = 0.0`)
- **Forward (Facing)**: `+Z`
- **Right Side (Main Weapon Arm)**: `-X`
- **Left Side (Shield / Off-Hand Arm)**: `+X`
- **Total Height**: `~3.2 m` (heroic compact-mecha / 2.8–3.2 head-tall tactical proportion — clean silhouette from 38° elevated side camera, long enough arms & legs for sweeping melee and two-handed/braced aiming without clipping)

*(Note: In Blender world space before `export_yup=True`, Blender `+Y` is glTF `-Z` and Blender `+Z` is glTF `+Y`. Always verify final exported `.glb` bounds & forward vector with a quick Node/Python glTF audit script!)*

---

## 4. Standard 18-Joint Hierarchical Node Tree (Rigid Hard-Surface Rig)

Every joint node's **origin (pivot)** MUST sit cleanly at its true mechanical hinge center so rotating the node locally in WebGL 2 never detaches armor or shifts pivots:

```text
Root (0, 0, 0)
└── Pelvis                  # Hip / Waist core pivot (~Y=1.25)
    ├── Thigh_R             # Right hip ball joint (-X)
    │   └── Shin_R          # Right knee hinge (rotates backward +X)
    │       └── Foot_R      # Right ankle hinge (keeps sole flat on ground)
    ├── Thigh_L             # Left hip ball joint (+X)
    │   └── Shin_L          # Left knee hinge
    │       └── Foot_L      # Left ankle hinge
    └── Torso               # Waist twist & lean pivot (~Y=1.45)
        ├── Head            # Neck pivot (~Y=2.25)
        ├── Backpack        # Back thruster pack (-Z)
        │   ├── Wing_R      # Right binder / stabilizer (-X)
        │   ├── Wing_L      # Left binder / stabilizer (+X)
        │   ├── Socket_Thruster_Back_R  (Empty, local +Z = flame exit -Z)
        │   └── Socket_Thruster_Back_L  (Empty, local +Z = flame exit -Z)
        ├── Socket_Thruster_Retro_R     (Empty on front-right chest, forward +Z)
        ├── Socket_Thruster_Retro_L     (Empty on front-left chest, forward +Z)
        ├── UpperArm_R      # Right shoulder ball joint (-X)
        │   └── Forearm_R   # Right ELBOW hinge!
        │       └── Hand_R  # Right WRIST / closed empty fist (NO fused weapon!)
        │           └── Socket_Weapon_R  (Empty at fist grip center, +Z forward, +Y up)
        └── UpperArm_L      # Left shoulder ball joint (+X)
            └── Forearm_L   # Left ELBOW hinge!
                └── Hand_L  # Left WRIST / empty fist
                    └── Socket_Weapon_L  (Empty for shield / off-hand weapon)
```

---

## 5. Standalone Weapon `.glb` Specification (`assets/models/weapons/`)

All weapons are separate `.glb` files attached dynamically to `Socket_Weapon_R` or `Socket_Weapon_L`:
- **Grip frame (v1.1 amendment)**: `Socket_Weapon_*` local **`+Y` = fist grip-bore axis** (handle direction), local **`+Z` = forward, perpendicular to the bore**. Pistol-grip weapons (rifle/bazooka) therefore keep barrel `+Z`; **polearms / sabers run their shaft along `+Y`** (blade tip `+Y`) because the shaft must pass through the fist bore. Optional `Socket_Shield_L` lives on `Forearm_L` (forearm-mounted shields).
- **Origin `(0, 0, 0)`**: Exact grip center where the mech's fist closes around the handle.
- **Orientation**: Barrel / blade points strictly along **`+Z`**, top rail / sight points **`+Y`**.
- **Required Empty Sockets inside each weapon `.glb`**:
  - Ranged (`rifle.glb`, `bazooka.glb`): `Socket_Muzzle` (barrel tip), `Socket_Eject` (shell casing port), `Socket_Backblast` (bazooka rear exhaust).
  - Melee (`saber.glb`, `spear.glb`, `axe.glb`): `Socket_BladeBase`, `Socket_BladeTip` (drives exact 3D weapon-trail ribbon!).
  - Shield (`shield.glb`): origin at forearm mount clamp.

---

## 6. Material Guidelines (Matches `src/gl-engine.js` PBR Shader)

- `src/glb-loader.js` reads per-material `baseColorFactor`, `metallicFactor`, `roughnessFactor`, and `emissiveFactor` (no external textures required — clean flat/beveled hard-surface geometry + vertex/face PBR shading renders razor-sharp under our HDR ACES bloom pipeline!).
- Keep armor base colors slightly desaturated/matte-metallic (`roughness 0.28–0.55`, `metallic 0.35–0.80`) so night-raid point lights catch crisp specular bevels without washing out.
- Use `emissiveFactor` **only** on eyes/visor, sensor lenses, reactor slits, and thruster inner bells so HDR Bloom accents key silhouettes cleanly.

---

## 7. Implementation Milestones for the New Session

1. **Design Lock**: Confirm silhouette & proportion (Hardcore Tactical 3-head mecha vs Chunky SD-Plus 2.4-head mecha) + color palette.
2. **Blender Generator (`scripts/build_master_mecha.py`)**: Build `master-proto-v1.glb` (18-joint rig + empty sockets) + `rifle.glb`, `bazooka.glb`, `blade.glb`, `shield.glb`. Render 4-view Blender preview PNGs and inspect visually.
3. **Engine Rig Upgrade (`src/glb-loader.js` + `src/rig-mecha.js`)**: Parse parent-child node hierarchy & `Socket_*` world transforms cleanly in WebGL 2 (keeping legacy `modular-mecha.js` 100% intact).
4. **Action Studio Polish (`action-studio.html`)**: Wire all 10 actions with **true elbow bend, knee bend, ankle plant, two-step melee cleave, and Socket-exact muzzle/thruster VFX**. Verify at 120 FPS with zero WebGL errors.
5. **Template Lock**: Once `master-proto-v1.glb` feels awesome, use its exact joint coordinates & socket contract to stamp out all future squad & enemy mechs.
