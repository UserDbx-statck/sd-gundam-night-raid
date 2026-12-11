// 3D Procedural Apocalyptic World Structures & Base Meshes (With Standard .glb Landmark Override Hooks!)
// - Fortified Helipads, Rotating Auto-Laser Turrets, Shield Domes, Rival Vaults
// - Apocalyptic Ruined City: Sheared Skyscrapers, Leaning Office Towers, Broken Highway Viaducts, Burned Vehicles
// - Polluted Toxic Sea Coast: Half-Sunken Cargo Freighters, Rusted Coastal Piers
// - Wasteland Mountains & Abyssal Badlands: Towering Craggy Cliffs, Basalt Rocks, Glowing Obsidian Monoliths
// - Discoverable World Signal Beacons (Airdrop & 6s Field Extraction Towers), Loot Pods, Wreckage Beacons

import { MeshBuilder } from './gl-engine.js';

export function createWorldMeshes(gl) {
  function buildHelipad(isPlayer) {
    const mb = new MeshBuilder();
    const deckDark = [0.09, 0.11, 0.14];
    const deckMid = [0.15, 0.18, 0.22];
    const armorTrim = isPlayer ? [0.16, 0.24, 0.30] : [0.24, 0.13, 0.13];
    const glow = isPlayer ? [0.18, 0.92, 1.0] : [1.0, 0.26, 0.18];
    const accent = isPlayer ? [1.0, 0.78, 0.22] : [1.0, 0.45, 0.14];

    mb.addCylinder(0, 0.22, 0, 13.0, 12.0, 0.44, 8, deckDark);
    mb.addCylinder(0, 0.46, 0, 10.6, 10.2, 0.14, 8, deckMid);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      mb.addBevelBox(Math.sin(a) * 11.4, 0.72, Math.cos(a) * 11.4, 3.6, 0.72, 1.25, 0.16, armorTrim, 0, 0, a, 0);
      mb.addBox(Math.sin(a) * 10.6, 0.95, Math.cos(a) * 10.6, 2.4, 0.16, 0.24, glow, 1.6, 0, a, 0);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      mb.addBox(Math.sin(a) * 5.8, 0.56, Math.cos(a) * 5.8, 3.2, 0.08, 0.34, accent, 1.1, 0, a, 0);
    }
    mb.addBox(-1.6, 0.56, 0, 0.36, 0.08, 3.8, glow, 1.3);
    mb.addBox(1.6, 0.56, 0, 0.36, 0.08, 3.8, glow, 1.3);
    mb.addBox(0, 0.56, 0, 3.2, 0.08, 0.36, glow, 1.3);

    mb.addBevelBox(0, 2.4, -9.2, 8.8, 4.4, 4.2, 0.4, armorTrim);
    mb.addBevelBox(0, 4.9, -9.4, 5.2, 1.6, 3.2, 0.28, deckMid);
    mb.addBox(0, 3.6, -7.05, 5.8, 0.42, 0.22, glow, 1.8);
    mb.addCylinder(-3.2, 6.4, -9.4, 0.22, 0.08, 3.2, 6, deckMid);
    mb.addCylinder(3.2, 6.4, -9.4, 0.22, 0.08, 3.2, 6, deckMid);
    mb.addBox(-3.2, 8.0, -9.4, 0.36, 0.36, 0.36, accent, 2.2);
    mb.addBox(3.2, 8.0, -9.4, 0.36, 0.36, 0.36, accent, 2.2);
    return mb.upload(gl);
  }

  function buildTurretBase(isPlayer) {
    const mb = new MeshBuilder();
    mb.addCylinder(0, 0.65, 0, 1.9, 1.45, 1.3, 8, [0.10, 0.12, 0.15]);
    mb.addBevelBox(0, 1.55, 0, 2.1, 0.8, 2.1, 0.18, isPlayer ? [0.18, 0.28, 0.36] : [0.28, 0.14, 0.14]);
    return mb.upload(gl);
  }

  function buildTurretHead(isPlayer) {
    const mb = new MeshBuilder();
    const glow = isPlayer ? [0.22, 0.96, 1.0] : [1.0, 0.30, 0.16];
    mb.addBevelBox(0, 0.55, -0.1, 1.85, 1.05, 2.1, 0.22, isPlayer ? [0.20, 0.32, 0.42] : [0.36, 0.15, 0.15]);
    mb.addBox(0, 1.15, 0.25, 0.85, 0.32, 0.72, glow, 1.9);
    for (const sx of [-0.46, 0.46]) {
      mb.addCylinder(sx, 0.55, 1.85, 0.22, 0.16, 2.6, 8, [0.16, 0.19, 0.23], 0, 'z');
      mb.addCylinder(sx, 0.55, 3.22, 0.18, 0.18, 0.25, 8, glow, 2.0, 'z');
    }
    return mb.upload(gl);
  }

  function buildShieldDome() {
    const mb = new MeshBuilder();
    const col = [1.0, 1.0, 1.0];
    const rings = 5, segs = 16;
    for (let r = 0; r < rings; r++) {
      const phi0 = (r / rings) * (Math.PI * 0.48), phi1 = ((r + 1) / rings) * (Math.PI * 0.48);
      const y0 = Math.sin(phi0), rad0 = Math.cos(phi0), y1 = Math.sin(phi1), rad1 = Math.cos(phi1);
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2, a1 = ((s + 1) / segs) * Math.PI * 2;
        mb.pushQuad(
          [Math.cos(a0) * rad0, y0, Math.sin(a0) * rad0], [Math.cos(a1) * rad0, y0, Math.sin(a1) * rad0],
          [Math.cos(a1) * rad1, y1, Math.sin(a1) * rad1], [Math.cos(a0) * rad1, y1, Math.sin(a0) * rad1],
          col, 0.65
        );
      }
    }
    return mb.upload(gl);
  }

  function buildVaultChest() {
    const mb = new MeshBuilder();
    mb.addBevelBox(0, 0.9, 0, 3.2, 1.8, 2.2, 0.24, [0.12, 0.14, 0.18]);
    mb.addBevelBox(0, 1.9, 0, 3.35, 0.45, 2.35, 0.14, [0.95, 0.72, 0.16], 0.25);
    mb.addBox(0, 1.15, 1.14, 1.2, 0.65, 0.14, [1.0, 0.85, 0.28], 2.0);
    mb.addBox(0, 1.15, -1.14, 1.2, 0.65, 0.14, [1.0, 0.85, 0.28], 2.0);
    return mb.upload(gl);
  }

  function buildLootPod() {
    const mb = new MeshBuilder();
    mb.addBevelBox(0, 0, 0, 1.15, 0.95, 1.15, 0.24, [0.22, 0.26, 0.32]);
    mb.addBox(0, 0, 0, 1.24, 0.28, 1.24, [1, 1, 1], 2.2);
    mb.addCylinder(0, 0.68, 0, 0.45, 0.12, 0.45, 6, [1, 1, 1], 1.8);
    mb.addCylinder(0, -0.68, 0, 0.12, 0.45, 0.45, 6, [1, 1, 1], 1.8);
    return mb.upload(gl);
  }

  function buildWreckageBeacon() {
    const mb = new MeshBuilder();
    mb.addBevelBox(-0.6, 0.42, 0.2, 1.8, 0.72, 1.4, 0.18, [0.09, 0.10, 0.12], 0, 0.22, 0.4, -0.18);
    mb.addBevelBox(0.8, 0.36, -0.4, 1.5, 0.58, 1.1, 0.14, [0.18, 0.19, 0.21], 0, -0.15, -0.5, 0.28);
    mb.addCylinder(0, 1.8, 0, 0.22, 0.10, 3.4, 6, [0.18, 0.19, 0.21]);
    mb.addBox(0, 3.65, 0, 0.55, 0.55, 0.55, [1.0, 0.28, 0.18], 2.5, 0.4, 0.6, 0.4);
    return mb.upload(gl);
  }

  // ─── APOCALYPTIC WORLD LANDMARKS ───────────────────────────────────────────
  // 1. Ruined City: Sheared Concrete Skyscraper Hull (leaning & broken top + glowing hazard beacon!)
  function buildSkyscraper(leaning = false) {
    const mb = new MeshBuilder();
    const conc = [0.12, 0.14, 0.17];
    const dark = [0.06, 0.08, 0.10];
    const rebar = [0.22, 0.14, 0.10];
    const tilt = leaning ? 0.18 : 0.03;
    const h = leaning ? 15.5 : 19.5;
    mb.addBevelBox(0, h * 0.45, 0, 8.8, h * 0.9, 8.4, 0.45, conc, 0, tilt * 0.5, 0, tilt);
    // Shattered floor ledges & dark broken window bands
    for (let fy = 3.0; fy < h - 3.5; fy += 3.2) {
      mb.addBox(0, fy, 0, 9.1, 0.48, 8.7, dark, 0, tilt * 0.5, 0, tilt);
    }
    // Sheared rooftop concrete chunk + exposed steel girders + dim red/amber fire glow
    mb.addBevelBox(-1.8, h * 0.94, 1.2, 4.4, 3.6, 4.2, 0.25, conc, 0, 0.12, 0.2, -0.14);
    mb.addBox(2.2, h * 0.96, -1.6, 0.35, 3.4, 0.35, rebar, 0, 0.2, 0, 0.15);
    mb.addBox(1.4, h * 0.94, -2.1, 0.35, 2.8, 0.35, rebar, 0, -0.15, 0, -0.2);
    mb.addBox(-1.8, h * 1.05, 1.2, 0.55, 0.55, 0.55, [1.0, 0.26, 0.14], 2.0);
    // Collapsed rubble base
    mb.addFrustum(3.6, 1.4, 2.8, 5.2, 4.6, 2.2, 2.0, 2.8, [0.10, 0.11, 0.13]);
    mb.addFrustum(-3.4, 1.1, -3.2, 4.4, 4.0, 1.8, 1.6, 2.2, [0.09, 0.10, 0.12]);
    return mb.upload(gl);
  }

  // 2. Ruined City: Broken Elevated Highway Viaduct Segment
  function buildViaduct() {
    const mb = new MeshBuilder();
    const conc = [0.13, 0.15, 0.18];
    const asphalt = [0.07, 0.08, 0.10];
    const lineCol = [0.85, 0.62, 0.18];
    // Twin concrete support piers
    mb.addBevelBox(-5.2, 3.4, 0, 2.4, 6.8, 3.2, 0.25, conc);
    mb.addBevelBox(5.2, 2.9, 0, 2.4, 5.8, 3.2, 0.25, conc);
    // Tilted collapsed roadway deck
    mb.addBevelBox(0, 6.2, 0, 18.5, 1.2, 6.8, 0.2, asphalt, 0, 0, 0, -0.11);
    mb.addBox(0, 6.85, 0, 14.0, 0.1, 0.32, lineCol, 0.5, 0, 0, -0.11);
    // Concrete guardrails
    mb.addBox(0, 7.05, 3.2, 18.0, 0.75, 0.45, conc, 0, 0, 0, -0.11);
    mb.addBox(0, 7.05, -3.2, 18.0, 0.75, 0.45, conc, 0, 0, 0, -0.11);
    return mb.upload(gl);
  }

  // 3. Polluted Toxic Sea: Half-Sunken Rusted Cargo Freighter Shipwreck!
  function buildSunkenShip() {
    const mb = new MeshBuilder();
    const rust = [0.24, 0.12, 0.08];
    const hullDark = [0.09, 0.11, 0.13];
    const containerA = [0.16, 0.26, 0.22];
    const containerB = [0.28, 0.16, 0.12];
    // Tilted giant freighter hull jutting out of toxic waves
    mb.addFrustum(0, 2.2, 0, 9.2, 24.0, 7.6, 20.5, 5.2, rust, 0, 0.16, 0, 0.26);
    mb.addBevelBox(0, 4.6, -4.5, 6.8, 4.8, 5.8, 0.35, hullDark, 0, 0.16, 0, 0.26);
    // Scattered rusted shipping containers on deck
    mb.addBox(-1.4, 4.8, 3.2, 2.6, 2.2, 5.2, containerA, 0, 0.16, 0.06, 0.26);
    mb.addBox(1.5, 4.4, 4.0, 2.6, 2.2, 5.2, containerB, 0, 0.16, -0.08, 0.26);
    // Flickering emerald/amber distress beacon on bridge mast
    mb.addCylinder(0, 8.2, -5.2, 0.22, 0.10, 4.2, 6, hullDark);
    mb.addBox(0, 10.4, -5.2, 0.65, 0.65, 0.65, [0.20, 1.0, 0.55], 2.2);
    return mb.upload(gl);
  }

  // 4. Abyssal Badlands: Glowing Obsidian Magma Monolith Spire
  function buildAbyssMonolith() {
    const mb = new MeshBuilder();
    const obs = [0.06, 0.06, 0.08];
    const magma = [1.0, 0.22, 0.10];
    mb.addFrustum(0, 7.5, 0, 6.2, 6.2, 1.6, 1.6, 15.0, obs, 0, 0.06, 0.3, -0.08);
    mb.addFrustum(2.8, 3.8, 1.8, 3.2, 3.2, 0.8, 0.8, 7.6, obs, 0, -0.14, 0.9, 0.16);
    // Vertical glowing magma vein core slits
    mb.addBox(0, 6.8, 1.9, 0.45, 9.5, 0.45, magma, 2.2, 0.06, 0.3, -0.08);
    mb.addBox(0, 6.8, -1.9, 0.45, 9.5, 0.45, magma, 2.2, 0.06, 0.3, -0.08);
    return mb.upload(gl);
  }

  // 5. Discoverable Signal Beacon Tower (Airdrop & 6s Field Extraction Relay!)
  function buildSignalBeacon() {
    const mb = new MeshBuilder();
    const dark = [0.11, 0.14, 0.18];
    const trim = [0.22, 0.28, 0.34];
    mb.addCylinder(0, 0.4, 0, 5.2, 4.6, 0.8, 8, dark);
    mb.addCylinder(0, 4.2, 0, 1.1, 0.45, 7.2, 6, trim);
    mb.addBevelBox(0, 8.2, 0, 2.2, 1.4, 2.2, 0.25, [1.0, 1.0, 1.0], 2.2);
    mb.addCylinder(0, 10.6, 0, 0.18, 0.06, 3.8, 6, trim);
    return mb.upload(gl);
  }

  // 6. Wasteland Mountain Cliffs & Basalt Rocks (S / M / L / Cliff)
  function buildRockMesh(sx, sy, sz, seed) {
    const mb = new MeshBuilder();
    mb.addFrustum(0, sy * 0.45, 0, sx, sz, sx * 0.56, sz * 0.52, sy, [0.11, 0.13, 0.17], 0, 0.06, seed, -0.05);
    mb.addFrustum(sx * 0.38, sy * 0.28, sz * 0.22, sx * 0.62, sz * 0.58, sx * 0.30, sz * 0.28, sy * 0.62, [0.08, 0.10, 0.13], 0, -0.1, seed + 1.1, 0.14);
    mb.addFrustum(-sx * 0.34, sy * 0.24, -sz * 0.24, sx * 0.54, sz * 0.52, sx * 0.24, sz * 0.24, sy * 0.52, [0.14, 0.16, 0.20], 0, 0.12, seed - 0.8, -0.12);
    return mb.upload(gl);
  }

  // 7. Hardcore Night-Raid Climbable Flat-Top Desert Mesa Plateaus (Dark gritty basalt-sandstone, zero glare!)
  function buildMesaPlateau(baseR, topR, height, seed = 0) {
    const mb = new MeshBuilder();
    const rockDark = [0.048, 0.042, 0.038];
    const rockMid = [0.078, 0.068, 0.058];
    const topSand = [0.105, 0.092, 0.078];
    const strata = [0.062, 0.054, 0.048];

    // Rugged octagonal terraced lower cliff base + upper sandstone plateau with crisp flat landable top!
    mb.addCylinder(0, height * 0.30, 0, baseR * 1.06, baseR * 0.86, height * 0.60, 8, rockDark);
    mb.addCylinder(0, height * 0.74, 0, baseR * 0.85, topR * 1.02, height * 0.44, 8, rockMid);
    mb.addCylinder(0, height - 0.14, 0, topR * 1.01, topR * 0.96, 0.28, 8, topSand);
    // Geological rock strata ribs & scree boulders around base
    for (let i = 0; i < 6; i++) {
      const a = seed + (i / 6) * Math.PI * 2 + 0.3;
      const rr = baseR * (0.78 + (i % 2) * 0.14);
      const bh = height * (0.36 + (i % 3) * 0.12);
      mb.addFrustum(Math.cos(a) * rr, bh * 0.48, Math.sin(a) * rr, 3.6, 3.2, 1.8, 1.6, bh, strata, 0, 0.08, a, -0.06);
    }
    // Small rim boulders near edge of plateau (keep center clean for mechs!)
    for (let i = 0; i < 3; i++) {
      const a = seed + i * 2.1 + 0.5;
      mb.addBevelBox(Math.cos(a) * (topR * 0.78), height + 0.28, Math.sin(a) * (topR * 0.78), 1.4, 0.62, 1.1, 0.18, rockMid, 0, 0, a, 0);
    }
    return mb.upload(gl);
  }

  // 8. Smoldering Destroyed Mecha Wreckage Hulk (stays on desert floor emitting rising black smoke & embers!)
  function buildMechWreckage() {
    const mb = new MeshBuilder();
    const charDark = [0.05, 0.055, 0.065];
    const steelMid = [0.12, 0.13, 0.15];
    const ember = [1.0, 0.32, 0.08];
    mb.addBevelBox(0, 0.42, 0, 2.1, 0.85, 1.6, 0.18, charDark, 0, 0.25, 0.3, -0.32);
    mb.addBevelBox(1.15, 0.28, 0.55, 1.4, 0.45, 0.8, 0.12, steelMid, 0, -0.15, 0.85, 0.22);
    mb.addBevelBox(-1.05, 0.32, -0.45, 1.2, 0.52, 0.9, 0.12, charDark, 0, 0.18, -0.65, -0.25);
    mb.addBox(0.15, 0.62, 0.1, 0.65, 0.32, 0.55, ember, 2.2, 0.12, 0.4, -0.18);
    mb.addCylinder(-0.5, 0.35, 0.7, 0.18, 0.12, 1.6, 6, steelMid, 0, 'z');
    return mb.upload(gl);
  }

  // 9. Autonomous Hovering Intercept Drone (Sleek dark metallic saucer with crisp pinprick emitters — zero neon blur!)
  function buildInterceptDrone() {
    const mb = new MeshBuilder();
    const hull = [0.14, 0.17, 0.22];
    const core = [1.0, 1.0, 1.0];
    mb.addCylinder(0, 0, 0, 0.68, 0.44, 0.30, 8, hull);
    mb.addCylinder(0, -0.12, 0, 0.44, 0.62, 0.20, 8, [0.08, 0.10, 0.14]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      mb.addBox(Math.cos(a) * 0.56, 0.03, Math.sin(a) * 0.56, 0.16, 0.10, 0.16, core, 0.95, 0, a, 0);
    }
    mb.addBox(0, 0.16, 0, 0.22, 0.10, 0.22, core, 1.15);
    return mb.upload(gl);
  }

  // 10. Labyrinth v1 Interactive Prop: Explosive Energy Barrel (Hex dark frame + glowing orange plasma core!)
  function buildEnergyBarrel() {
    const mb = new MeshBuilder();
    const steel = [0.09, 0.10, 0.13];
    const trim = [0.18, 0.20, 0.24];
    const core = [1.0, 0.38, 0.08];
    mb.addCylinder(0, 0.35, 0, 0.72, 0.72, 0.70, 6, steel);
    mb.addCylinder(0, 1.85, 0, 0.72, 0.72, 0.70, 6, steel);
    mb.addCylinder(0, 1.10, 0, 0.62, 0.62, 0.85, 6, core, 2.2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mb.addBox(Math.cos(a) * 0.68, 1.10, Math.sin(a) * 0.68, 0.16, 2.15, 0.16, trim, 0, 0, a, 0);
    }
    mb.addCylinder(0, 2.24, 0, 0.50, 0.45, 0.12, 6, trim);
    return mb.upload(gl);
  }

  // 11. Labyrinth v1 Interactive Prop: Shield Generator Pylon / Destructible Cover Pillar (Dark obelisk + glowing cyan core!)
  function buildShieldPylon() {
    const mb = new MeshBuilder();
    const base = [0.07, 0.09, 0.12];
    const armor = [0.13, 0.16, 0.21];
    const crystal = [0.18, 0.85, 1.0];
    mb.addCylinder(0, 0.45, 0, 1.25, 0.96, 0.90, 6, base);
    mb.addFrustum(0, 2.15, 0, 1.55, 1.55, 1.18, 1.18, 2.6, armor);
    mb.addCylinder(0, 3.65, 0, 0.48, 0.28, 1.75, 6, crystal, 2.1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      mb.addBox(Math.cos(a) * 0.74, 2.9, Math.sin(a) * 0.74, 0.24, 2.8, 0.42, base, 0, 0, -a, 0);
    }
    return mb.upload(gl);
  }

  // 12. Labyrinth v1 Emerald-Green Extraction Portal Gate (Sci-fi arch + glowing green threshold!)
  function buildExtractionGate() {
    const mb = new MeshBuilder();
    const frame = [0.08, 0.11, 0.14];
    const glow = [0.16, 1.0, 0.56];
    mb.addCylinder(0, 0.15, 0, 3.4, 3.2, 0.30, 8, frame);
    mb.addBox(-2.2, 2.4, 0, 0.65, 4.6, 0.85, frame);
    mb.addBox( 2.2, 2.4, 0, 0.65, 4.6, 0.85, frame);
    mb.addBox(0, 4.7, 0, 5.1, 0.68, 0.92, frame);
    // Glowing emerald energy archway trim
    mb.addBox(-1.82, 2.4, 0, 0.18, 4.2, 0.35, glow, 2.2);
    mb.addBox( 1.82, 2.4, 0, 0.18, 4.2, 0.35, glow, 2.2);
    mb.addBox(0, 4.32, 0, 3.8, 0.20, 0.35, glow, 2.2);
    return mb.upload(gl);
  }

  // 13. Labyrinth v1 Fast Quad-Leg Skirmisher Hound (Placeholder until user's skirmisher_hound.glb arrives!)
  function buildSkirmisherHound() {
    const mb = new MeshBuilder();
    const hull = [0.12, 0.14, 0.18];
    const dark = [0.06, 0.07, 0.09];
    const visor = [1.0, 0.18, 0.14];
    // Sleek crouched torso + predatory angular head
    mb.addBevelBox(0, 1.02, 0, 1.05, 0.62, 1.85, 0.14, hull);
    mb.addBevelBox(0, 1.18, 1.12, 0.72, 0.44, 0.78, 0.10, dark, 0, 0.18, 0, 0);
    mb.addBox(0, 1.20, 1.50, 0.56, 0.14, 0.12, visor, 2.4);
    // 4 crouched mechanical legs
    for (const sx of [-0.62, 0.62]) {
      for (const sz of [0.68, -0.68]) {
        mb.addBox(sx, 0.58, sz, 0.24, 0.88, 0.30, dark, 0, sz > 0 ? -0.22 : 0.25, 0, 0);
        mb.addBox(sx, 0.16, sz + (sz > 0 ? 0.14 : -0.14), 0.28, 0.22, 0.44, hull);
      }
    }
    // Twin rear mini-thrusters
    mb.addCylinder(-0.28, 1.12, -1.05, 0.16, 0.10, 0.42, 6, dark, 0, 'z');
    mb.addCylinder( 0.28, 1.12, -1.05, 0.16, 0.10, 0.42, 6, dark, 0, 'z');
    return mb.upload(gl);
  }

  // 14. 360° Distant Basalt Mountain & Ruined Wasteland Silhouette Ring (eliminates flat board horizon in EXVS camera!)
  function buildHorizonRing() {
    const mb = new MeshBuilder();
    const rockDark = [0.035, 0.045, 0.064];
    const rockMid = [0.050, 0.064, 0.088];
    const ruinCol = [0.042, 0.052, 0.072];
    const n = 32;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = 118 + Math.sin(i * 3.7) * 14 + Math.cos(i * 1.9) * 8;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const h = 16 + Math.abs(Math.sin(i * 2.3 + 0.5)) * 26;
      const w = 18 + Math.abs(Math.cos(i * 1.7)) * 16;
      mb.addFrustum(x, h * 0.48 - 1.5, z, w, w * 0.85, w * 0.36, w * 0.32, h, i % 2 === 0 ? rockDark : rockMid);
      if (i % 4 === 1) {
        // Distant slanted ruined colony pylon silhouette
        const rx = Math.cos(a + 0.08) * (rad - 12);
        const rz = Math.sin(a + 0.08) * (rad - 12);
        mb.addBox(rx, 11, rz, 4.5, 24, 4.5, ruinCol, 0, 0.14, a, -0.08);
      }
    }
    return mb.upload(gl);
  }

  // 15. Reference-Matched 3D Ballistic Projectiles (Dark Solid Warheads + Clean Speed Wakes!)
  function buildRifleBullet() {
    const mb = new MeshBuilder();
    const brass = [0.28, 0.24, 0.16];
    const tip = [0.95, 0.88, 0.68];
    mb.addCylinder(0, 0, -0.05, 0.072, 0.068, 0.36, 6, brass, 0.12, 'z');
    mb.addCylinder(0, 0,  0.22, 0.068, 0.012, 0.22, 6, tip,   0.85, 'z');
    return mb.upload(gl);
  }

  function buildCannonShell() {
    const mb = new MeshBuilder();
    // Dark gunmetal solid warhead matching reference screenshot (silhouettes crisply inside warm amber exhaust halo!)
    const steel = [0.05, 0.06, 0.08];
    const band = [0.42, 0.32, 0.14];
    mb.addCylinder(0, 0, -0.10, 0.16, 0.15, 0.86, 8, steel, 0.0, 'z');
    mb.addCylinder(0, 0,  0.46, 0.15, 0.02, 0.34, 8, steel, 0.0, 'z');
    mb.addCylinder(0, 0, -0.30, 0.17, 0.17, 0.10, 8, band,  0.15, 'z');
    return mb.upload(gl);
  }

  function buildTacticalMissile() {
    const mb = new MeshBuilder();
    const body = [0.18, 0.20, 0.24];
    const nose = [0.68, 0.14, 0.12];
    const fin = [0.08, 0.09, 0.11];
    mb.addCylinder(0, 0, -0.08, 0.11, 0.10, 0.78, 6, body, 0.0, 'z');
    mb.addCylinder(0, 0,  0.42, 0.10, 0.015, 0.26, 6, nose, 0.15, 'z');
    // 4 cruciform tail fins
    mb.addBox(0, 0, -0.40, 0.42, 0.03, 0.22, fin);
    mb.addBox(0, 0, -0.40, 0.03, 0.42, 0.22, fin);
    return mb.upload(gl);
  }

  function buildPhoenixFeather() {
    const mb = new MeshBuilder();
    const hotCore = [3.6, 2.8, 1.3];
    const goldMid = [3.4, 1.55, 0.28];
    const crimEdge = [3.1, 0.42, 0.14];
    // Central blazing molten-gold feather quill/spear
    mb.addCylinder(0, 0,  0.55, 0.11, 0.015, 1.45, 6, hotCore, 1.0, 'z');
    mb.addCylinder(0, 0, -0.55, 0.02, 0.11, 0.95, 6, goldMid, 1.0, 'z');
    // Swept twin crimson-gold energy feather vanes (angled diamond silhouette!)
    mb.addBox(-0.22, 0,  0.08, 0.38, 0.04, 1.18, crimEdge, 1.0);
    mb.addBox( 0.22, 0,  0.08, 0.38, 0.04, 1.18, crimEdge, 1.0);
    mb.addBox(-0.14, 0,  0.48, 0.24, 0.05, 0.72, goldMid, 1.0);
    mb.addBox( 0.14, 0,  0.48, 0.24, 0.05, 0.72, goldMid, 1.0);
    mb.addBox(-0.34, 0, -0.22, 0.24, 0.035, 0.68, crimEdge, 1.0);
    mb.addBox( 0.34, 0, -0.22, 0.24, 0.035, 0.68, crimEdge, 1.0);
    // Vertical dorsal crest for 3D silhouette from top-down 44° camera!
    mb.addBox(0, 0.12, 0.12, 0.05, 0.24, 1.25, goldMid, 1.0);
    return mb.upload(gl);
  }

  return {
    playerHelipad: buildHelipad(true),
    rivalHelipad: buildHelipad(false),
    playerTurretBase: buildTurretBase(true),
    playerTurretHead: buildTurretHead(true),
    rivalTurretBase: buildTurretBase(false),
    rivalTurretHead: buildTurretHead(false),
    shieldDome: buildShieldDome(),
    vaultChest: buildVaultChest(),
    lootPod: buildLootPod(),
    wreckageBeacon: buildWreckageBeacon(),
    // Apocalyptic Biome Landmarks (swappable with future Codex .glb landmarks via glbLandmarkOverrides!)
    skyscraperBroken: buildSkyscraper(false),
    skyscraperTilt: buildSkyscraper(true),
    viaductPier: buildViaduct(),
    sunkenShip: buildSunkenShip(),
    abyssMonolith: buildAbyssMonolith(),
    signalBeacon: buildSignalBeacon(),
    rockS: buildRockMesh(4.6, 3.2, 4.2, 0.4),
    rockM: buildRockMesh(7.6, 5.2, 6.8, 1.7),
    rockL: buildRockMesh(12.2, 8.2, 10.6, 2.9),
    mountainCliff: buildRockMesh(20.5, 14.5, 17.5, 4.1),
    // Hardcore Combat Proving Ground Climbable Mesas, Wreckages & Intercept Drones
    mesaPlateauL: buildMesaPlateau(11.4, 8.2, 6.2, 0.4),
    mesaPlateauM: buildMesaPlateau(8.4, 5.8, 4.8, 1.9),
    mechWreckage: buildMechWreckage(),
    interceptDrone: buildInterceptDrone(),
    // Night Raid Labyrinth v1 Interactive Props & Skirmisher Hound
    energyBarrel: buildEnergyBarrel(),
    shieldPylon: buildShieldPylon(),
    extractionGate: buildExtractionGate(),
    skirmisherHound: buildSkirmisherHound(),
    horizonRing: buildHorizonRing(),
    rifleBullet: buildRifleBullet(),
    cannonShell: buildCannonShell(),
    tacticalMissile: buildTacticalMissile(),
    phoenixFeather: buildPhoenixFeather(),
  };
}
