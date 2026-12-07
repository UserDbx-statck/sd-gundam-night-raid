// 3D Procedural World Structures for Open-World Extraction & Base Raid:
// - Fortified Helipad & Command Bunker (Player Base & AI Rival Bases)
// - Rotating Dual-Barrel Auto-Laser Defense Turrets (Base + Turret Head)
// - Geodesic Translucent Base Shield Dome
// - Raidable Armored Loot Vault Chest
// - Floating Rarity Supply Pod (Field Loot Drops)
// - Wreckage Beacon Pylon (Hardcore Death Corpse-Run Marker)
// - Instanced Dark Basalt Rock Formations (S / M / L)

import { MeshBuilder } from './gl-engine.js';

export function createWorldMeshes(gl) {
  // 1. Octagonal Fortified Base Helipad (radius ~12m)
  function buildHelipad(isPlayer) {
    const mb = new MeshBuilder();
    const deckDark = [0.09, 0.11, 0.14];
    const deckMid = [0.15, 0.18, 0.22];
    const armorTrim = isPlayer ? [0.16, 0.24, 0.30] : [0.24, 0.13, 0.13];
    const glow = isPlayer ? [0.18, 0.92, 1.0] : [1.0, 0.26, 0.18];
    const accent = isPlayer ? [1.0, 0.78, 0.22] : [1.0, 0.45, 0.14];

    // Main armored octagonal base slab
    mb.addCylinder(0, 0.22, 0, 13.0, 12.0, 0.44, 8, deckDark);
    mb.addCylinder(0, 0.46, 0, 10.6, 10.2, 0.14, 8, deckMid);

    // 8 perimeter armored ramparts & glowing beacon strips
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const cx = Math.sin(a) * 11.4;
      const cz = Math.cos(a) * 11.4;
      mb.addBevelBox(cx, 0.72, cz, 3.6, 0.72, 1.25, 0.16, armorTrim, 0, 0, a, 0);
      mb.addBox(Math.sin(a) * 10.6, 0.95, Math.cos(a) * 10.6, 2.4, 0.16, 0.24, glow, 1.6, 0, a, 0);
    }

    // Inner landing pad H / tactical ring markings
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      mb.addBox(Math.sin(a) * 5.8, 0.56, Math.cos(a) * 5.8, 3.2, 0.08, 0.34, accent, 1.1, 0, a, 0);
    }
    mb.addBox(-1.6, 0.56, 0, 0.36, 0.08, 3.8, glow, 1.3);
    mb.addBox(1.6, 0.56, 0, 0.36, 0.08, 3.8, glow, 1.3);
    mb.addBox(0, 0.56, 0, 3.2, 0.08, 0.36, glow, 1.3);

    // Rear Command Bunker & Hangar Arch (at -Z side of pad)
    mb.addBevelBox(0, 2.4, -9.2, 8.8, 4.4, 4.2, 0.4, armorTrim);
    mb.addBevelBox(0, 4.9, -9.4, 5.2, 1.6, 3.2, 0.28, deckMid);
    mb.addBox(0, 3.6, -7.05, 5.8, 0.42, 0.22, glow, 1.8);
    // Twin comms masts
    mb.addCylinder(-3.2, 6.4, -9.4, 0.22, 0.08, 3.2, 6, deckMid);
    mb.addCylinder(3.2, 6.4, -9.4, 0.22, 0.08, 3.2, 6, deckMid);
    mb.addBox(-3.2, 8.0, -9.4, 0.36, 0.36, 0.36, accent, 2.2);
    mb.addBox(3.2, 8.0, -9.4, 0.36, 0.36, 0.36, accent, 2.2);

    return mb.upload(gl);
  }

  // 2. Auto-Laser Defense Turret (Pedestal + Rotating Head)
  function buildTurretBase(isPlayer) {
    const mb = new MeshBuilder();
    const dark = [0.10, 0.12, 0.15];
    const trim = isPlayer ? [0.18, 0.28, 0.36] : [0.28, 0.14, 0.14];
    mb.addCylinder(0, 0.65, 0, 1.9, 1.45, 1.3, 8, dark);
    mb.addBevelBox(0, 1.55, 0, 2.1, 0.8, 2.1, 0.18, trim);
    return mb.upload(gl);
  }

  function buildTurretHead(isPlayer) {
    const mb = new MeshBuilder();
    const body = isPlayer ? [0.20, 0.32, 0.42] : [0.36, 0.15, 0.15];
    const barrel = [0.16, 0.19, 0.23];
    const glow = isPlayer ? [0.22, 0.96, 1.0] : [1.0, 0.30, 0.16];
    mb.addBevelBox(0, 0.55, -0.1, 1.85, 1.05, 2.1, 0.22, body);
    mb.addBox(0, 1.15, 0.25, 0.85, 0.32, 0.72, glow, 1.9);
    // Twin forward laser barrels (+Z)
    for (const sx of [-0.46, 0.46]) {
      mb.addCylinder(sx, 0.55, 1.85, 0.22, 0.16, 2.6, 8, barrel, 0, 'z');
      mb.addCylinder(sx, 0.55, 3.22, 0.18, 0.18, 0.25, 8, glow, 2.0, 'z');
    }
    return mb.upload(gl);
  }

  // 3. Geodesic Translucent Base Shield Dome (unit radius = 1, scale to safeRadius)
  function buildShieldDome() {
    const mb = new MeshBuilder();
    const col = [1.0, 1.0, 1.0];
    const rings = 5;
    const segs = 16;
    for (let r = 0; r < rings; r++) {
      const phi0 = (r / rings) * (Math.PI * 0.48);
      const phi1 = ((r + 1) / rings) * (Math.PI * 0.48);
      const y0 = Math.sin(phi0), rad0 = Math.cos(phi0);
      const y1 = Math.sin(phi1), rad1 = Math.cos(phi1);
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        const p0 = [Math.cos(a0) * rad0, y0, Math.sin(a0) * rad0];
        const p1 = [Math.cos(a1) * rad0, y0, Math.sin(a1) * rad0];
        const p2 = [Math.cos(a1) * rad1, y1, Math.sin(a1) * rad1];
        const p3 = [Math.cos(a0) * rad1, y1, Math.sin(a0) * rad1];
        // Emissive subtle energy shell
        mb.pushQuad(p0, p1, p2, p3, col, 0.65);
      }
    }
    return mb.upload(gl);
  }

  // 4. Raidable Rival Base Vault Chest
  function buildVaultChest() {
    const mb = new MeshBuilder();
    const dark = [0.12, 0.14, 0.18];
    const gold = [0.95, 0.72, 0.16];
    const glow = [1.0, 0.85, 0.28];
    mb.addBevelBox(0, 0.9, 0, 3.2, 1.8, 2.2, 0.24, dark);
    mb.addBevelBox(0, 1.9, 0, 3.35, 0.45, 2.35, 0.14, gold, 0.25);
    mb.addBox(0, 1.15, 1.14, 1.2, 0.65, 0.14, glow, 2.0);
    mb.addBox(0, 1.15, -1.14, 1.2, 0.65, 0.14, glow, 2.0);
    return mb.upload(gl);
  }

  // 5. Floating Field Loot Supply Pod (tinted by rarity in drawMesh!)
  function buildLootPod() {
    const mb = new MeshBuilder();
    const hull = [0.22, 0.26, 0.32];
    const core = [1.0, 1.0, 1.0];
    mb.addBevelBox(0, 0, 0, 1.15, 0.95, 1.15, 0.24, hull);
    mb.addBox(0, 0, 0, 1.24, 0.28, 1.24, core, 2.2);
    mb.addCylinder(0, 0.68, 0, 0.45, 0.12, 0.45, 6, core, 1.8);
    mb.addCylinder(0, -0.68, 0, 0.12, 0.45, 0.45, 6, core, 1.8);
    return mb.upload(gl);
  }

  // 6. Hardcore Wreckage Beacon (Broken chassis debris + pulsing distress pylon)
  function buildWreckageBeacon() {
    const mb = new MeshBuilder();
    const charred = [0.09, 0.10, 0.12];
    const scrap = [0.18, 0.19, 0.21];
    const beacon = [1.0, 0.28, 0.18];
    mb.addBevelBox(-0.6, 0.42, 0.2, 1.8, 0.72, 1.4, 0.18, charred, 0, 0.22, 0.4, -0.18);
    mb.addBevelBox(0.8, 0.36, -0.4, 1.5, 0.58, 1.1, 0.14, scrap, 0, -0.15, -0.5, 0.28);
    mb.addCylinder(0, 1.8, 0, 0.22, 0.10, 3.4, 6, scrap);
    mb.addBox(0, 3.65, 0, 0.55, 0.55, 0.55, beacon, 2.5, 0.4, 0.6, 0.4);
    return mb.upload(gl);
  }

  // 7. Reusable Dark Basalt Wasteland Rock Clusters (S / M / L)
  function buildRockMesh(scaleX, scaleY, scaleZ, seed) {
    const mb = new MeshBuilder();
    const c1 = [0.11, 0.13, 0.17];
    const c2 = [0.08, 0.10, 0.13];
    const c3 = [0.14, 0.16, 0.20];
    mb.addFrustum(0, scaleY * 0.45, 0, scaleX, scaleZ, scaleX * 0.58, scaleZ * 0.54, scaleY, c1, 0, 0.06, seed, -0.05);
    mb.addFrustum(scaleX * 0.38, scaleY * 0.28, scaleZ * 0.22, scaleX * 0.62, scaleZ * 0.58, scaleX * 0.30, scaleZ * 0.28, scaleY * 0.62, c2, 0, -0.1, seed + 1.1, 0.14);
    mb.addFrustum(-scaleX * 0.34, scaleY * 0.24, -scaleZ * 0.24, scaleX * 0.54, scaleZ * 0.52, scaleX * 0.24, scaleZ * 0.24, scaleY * 0.52, c3, 0, 0.12, seed - 0.8, -0.12);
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
    rockS: buildRockMesh(4.6, 3.2, 4.2, 0.4),
    rockM: buildRockMesh(7.6, 5.2, 6.8, 1.7),
    rockL: buildRockMesh(11.5, 7.6, 9.8, 2.9),
  };
}
