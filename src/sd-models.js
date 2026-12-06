// High-Craft Articulated 3D Q-Version SD Mecha Meshes + 3D Funnels + Sculpted Dark Rock Ridge
//
// Coordinate convention per mech local space:
//   +Y = up, +Z = forward (facing direction), +X = mech's left (Wait: right-handed: +X left when facing +Z!)
//   Wait: let's keep it crystal clear:
//   When yaw = 0, mech faces +Z:
//   +Y = up, +Z = forward, -X = right arm, +X = left shield arm!
//   Every part is built around its true articulation pivot so legs kick back in boost flight,
//   upper torso aims independently at the target, wings flare open, and the saber arm swings in 3D!

import { MeshBuilder } from './gl-engine.js';

const C = {
  white: [0.90, 0.93, 0.98],
  offWhite: [0.74, 0.78, 0.86],
  blue: [0.16, 0.38, 0.86],
  deepBlue: [0.09, 0.21, 0.56],
  red: [0.88, 0.17, 0.20],
  darkRed: [0.54, 0.09, 0.12],
  gold: [0.98, 0.78, 0.20],
  gunmetal: [0.22, 0.25, 0.31],
  darkMetal: [0.12, 0.14, 0.18],
  visor: [0.05, 0.06, 0.09],
  eyeGreen: [0.28, 1.0, 0.68],
  eyeGold: [1.0, 0.86, 0.28],
  eyePink: [1.0, 0.22, 0.58],
  cyanGlow: [0.28, 0.92, 1.0],
  amberGlow: [1.0, 0.64, 0.18],
  pinkSaber: [1.0, 0.22, 0.78],
  saberCore: [1.0, 0.92, 1.0],
  olive: [0.34, 0.45, 0.30],
  darkOlive: [0.21, 0.28, 0.19],
  purple: [0.34, 0.25, 0.48],
  darkPurple: [0.20, 0.15, 0.30],
  steel: [0.54, 0.58, 0.64],
  crimson: [0.76, 0.13, 0.18],
  rockDark: [0.075, 0.082, 0.095],
  rockMid: [0.11, 0.12, 0.135],
  rockTop: [0.155, 0.165, 0.185],
};

function buildGundamArchetype(gl, isAlly = false) {
  const mainBody = isAlly ? C.red : C.blue;
  const wingCol = isAlly ? C.red : C.deepBlue;
  const eyeCol = isAlly ? C.eyeGold : C.eyeGreen;
  const glowCol = isAlly ? C.amberGlow : C.cyanGlow;

  // 1. LOWER BODY (waist & layered skirt armor, pivot at hip y = 0)
  const lowerB = new MeshBuilder();
  lowerB.addBox(0, 0.0, 0, 0.72, 0.28, 0.52, C.white);
  lowerB.addBox(0, -0.04, 0.26, 0.26, 0.34, 0.16, C.red); // central crotch block
  // Front & side armored skirt flaps
  lowerB.addFrustum(-0.24, -0.10, 0.26, 0.28, 0.10, 0.24, 0.10, 0.28, C.white, 0, -0.16, 0, 0);
  lowerB.addFrustum(0.24, -0.10, 0.26, 0.28, 0.10, 0.24, 0.10, 0.28, C.white, 0, -0.16, 0, 0);
  lowerB.addBox(-0.24, -0.10, 0.31, 0.12, 0.08, 0.05, C.gold);
  lowerB.addBox(0.24, -0.10, 0.31, 0.12, 0.08, 0.05, C.gold);
  lowerB.addBox(-0.42, -0.06, 0, 0.12, 0.26, 0.42, C.white, 0, 0, 0, -0.18);
  lowerB.addBox(0.42, -0.06, 0, 0.12, 0.26, 0.42, C.white, 0, 0, 0, 0.18);
  lowerB.addBox(0, -0.08, -0.26, 0.62, 0.24, 0.14, C.offWhite, 0, 0.15, 0, 0);

  // 2. ARTICULATED LEGS (pivot at hip joint y = 0, extends downward to y = -0.78)
  const buildLeg = (side) => {
    const b = new MeshBuilder();
    // Thigh + knee armor
    b.addBox(0, -0.20, 0, 0.28, 0.34, 0.30, C.offWhite);
    b.addBox(0, -0.32, 0.16, 0.22, 0.20, 0.12, C.white);
    // Flared chunky SD shin & calf vernier
    b.addFrustum(0, -0.50, -0.02, 0.38, 0.42, 0.30, 0.34, 0.36, C.white);
    b.addBox(0, -0.50, -0.22, 0.16, 0.20, 0.10, C.gunmetal);
    // Armored red Gundam boot + ankle guard
    b.addFrustum(0, -0.72, 0.08, 0.42, 0.62, 0.34, 0.44, 0.22, C.red);
    b.addBox(0, -0.63, 0.02, 0.36, 0.12, 0.38, C.white);
    return b.upload(gl);
  };

  // 3. UPPER TORSO + ICONIC OVERSIZED SD HEAD + BACKPACK (pivot at waist y = 0)
  const torsoB = new MeshBuilder();
  // Torso chest (tapered heroic V-shape)
  torsoB.addFrustum(0, 0.38, 0, 0.72, 0.54, 0.92, 0.64, 0.56, mainBody);
  torsoB.addBox(0, 0.36, 0.32, 0.28, 0.38, 0.14, C.red);   // cockpit hatch
  torsoB.addBox(-0.28, 0.40, 0.31, 0.22, 0.16, 0.10, C.gold); // right chest vent
  torsoB.addBox(0.28, 0.40, 0.31, 0.22, 0.16, 0.10, C.gold);  // left chest vent
  torsoB.addBox(0, 0.68, 0.02, 0.52, 0.12, 0.46, C.white);    // crisp white collar
  // Backpack + twin vernier pods
  torsoB.addBox(0, 0.44, -0.44, 0.76, 0.54, 0.34, C.gunmetal);
  torsoB.addCylinder(-0.22, 0.22, -0.58, 0.11, 0.16, 0.26, 8, C.darkMetal, 0, 'y');
  torsoB.addCylinder(0.22, 0.22, -0.58, 0.11, 0.16, 0.26, 8, C.darkMetal, 0, 'y');
  torsoB.addCylinder(-0.22, 0.10, -0.58, 0.08, 0.08, 0.08, 8, glowCol, 1.3, 'y');
  torsoB.addCylinder(0.22, 0.10, -0.58, 0.08, 0.08, 0.08, 8, glowCol, 1.3, 'y');
  // Twin beam saber hilts on backpack shoulders
  torsoB.addCylinder(-0.34, 0.80, -0.42, 0.055, 0.055, 0.42, 6, C.white, 0, 'y');
  torsoB.addCylinder(0.34, 0.80, -0.42, 0.055, 0.055, 0.42, 6, C.white, 0, 'y');

  // OVERSIZED HEROIC SD HEAD (y = 0.74 .. 1.66 — unmistakable Q-version Gundam silhouette!)
  const hy = 1.16;
  // Helmet main dome & angled cheek guards
  torsoB.addFrustum(0, hy, -0.02, 0.96, 0.88, 0.84, 0.78, 0.76, C.white);
  torsoB.addFrustum(0, hy + 0.42, -0.02, 0.82, 0.74, 0.56, 0.52, 0.16, C.white);
  // Central mohawk sensor crest (with glowing front & rear emerald cameras!)
  torsoB.addBox(0, hy + 0.46, 0.0, 0.24, 0.28, 0.86, C.white);
  torsoB.addBox(0, hy + 0.48, 0.42, 0.18, 0.14, 0.08, eyeCol, 1.2);
  torsoB.addBox(0, hy + 0.48, -0.42, 0.18, 0.14, 0.08, eyeCol, 1.0);
  // Dark recessed visor + BIG glowing Gundam dual eyes!
  torsoB.addBox(0, hy - 0.02, 0.41, 0.72, 0.22, 0.10, C.visor);
  torsoB.addBox(-0.20, hy - 0.02, 0.45, 0.24, 0.12, 0.06, eyeCol, 1.5);
  torsoB.addBox(0.20, hy - 0.02, 0.45, 0.24, 0.12, 0.06, eyeCol, 1.5);
  // Faceplate mask & iconic red chin
  torsoB.addBox(0, hy - 0.22, 0.42, 0.48, 0.22, 0.10, C.white);
  torsoB.addBox(0, hy - 0.32, 0.45, 0.18, 0.12, 0.08, C.red);
  // DRAMATIC 3D GOLDEN V-FIN ANTENNA!
  torsoB.addBox(0, hy + 0.22, 0.48, 0.16, 0.18, 0.12, C.red); // center V-crest jewel
  torsoB.addBox(-0.36, hy + 0.42, 0.46, 0.68, 0.10, 0.08, C.gold, 0.15, 0, 0.22, -0.52);
  torsoB.addBox(0.36, hy + 0.42, 0.46, 0.68, 0.10, 0.08, C.gold, 0.15, 0, -0.22, 0.52);
  // Secondary smaller sub-antenna blades (Freedom/Strike style!)
  torsoB.addBox(-0.24, hy + 0.56, 0.42, 0.42, 0.07, 0.06, C.white, 0, 0, 0.18, -0.82);
  torsoB.addBox(0.24, hy + 0.56, 0.42, 0.42, 0.07, 0.06, C.white, 0, 0, -0.18, 0.82);

  // 4. ARTICULATED HI-MAT WING BINDERS (pivot at backpack side, spreads wide when boosting/SPA!)
  const buildWing = (side) => {
    const b = new MeshBuilder();
    // Main swept upper wing blade
    b.addBox(side * 0.68, 0.28, -0.28, 1.35, 0.22, 0.42, wingCol, 0, 0.15, -side * 0.36, side * 0.30);
    b.addBox(side * 0.92, 0.40, -0.34, 0.88, 0.12, 0.22, C.white, 0, 0.15, -side * 0.36, side * 0.32);
    // Glowing cyan/amber energy trim stripe inside wing!
    b.addBox(side * 0.72, 0.26, -0.24, 1.05, 0.06, 0.10, glowCol, 1.25, 0.15, -side * 0.36, side * 0.30);
    // Lower swept sub-wing
    b.addBox(side * 0.56, -0.14, -0.22, 1.05, 0.16, 0.28, wingCol, 0, -0.10, -side * 0.28, -side * 0.22);
    return b.upload(gl);
  };

  // 5. LEFT SHIELD ARM (pivot at left shoulder x = +0.64, y = 0.52)
  const shieldB = new MeshBuilder();
  // Chunky beveled shoulder pauldron
  shieldB.addFrustum(0.08, 0.06, 0, 0.44, 0.48, 0.34, 0.38, 0.38, C.white);
  shieldB.addBox(0.08, -0.22, 0.06, 0.24, 0.32, 0.26, C.offWhite); // arm
  // Iconic Gundam Shield (white outer trim, crimson face, gold cross!)
  shieldB.addBox(0.28, -0.18, 0.22, 0.12, 0.92, 0.66, C.white, 0, 0, 0.18, 0);
  shieldB.addBox(0.32, -0.18, 0.24, 0.08, 0.76, 0.50, C.red, 0, 0, 0.18, 0);
  shieldB.addBox(0.35, -0.18, 0.25, 0.06, 0.48, 0.10, C.gold, 0, 0, 0.18, 0);
  shieldB.addBox(0.35, -0.14, 0.25, 0.06, 0.10, 0.32, C.gold, 0, 0, 0.18, 0);

  // 6. RIGHT WEAPON ARM + BEAM RIFLE (pivot at right shoulder x = -0.64, y = 0.52)
  const weaponB = new MeshBuilder();
  weaponB.addFrustum(-0.08, 0.06, 0, 0.44, 0.48, 0.34, 0.38, 0.38, C.white);
  weaponB.addBox(-0.10, -0.20, 0.16, 0.24, 0.26, 0.38, C.white); // forearm aiming forward
  // High-detail Beam Rifle
  weaponB.addBox(-0.10, -0.18, 0.82, 0.14, 0.22, 1.18, C.gunmetal);
  weaponB.addCylinder(-0.10, -0.16, 1.44, 0.05, 0.06, 0.32, 6, C.darkMetal, 0, 'z'); // barrel tip
  weaponB.addBox(-0.10, -0.02, 0.72, 0.12, 0.12, 0.24, C.gold, 0.4); // glowing targeting scope

  // 7. IGNITABLE 3D BEAM SABER BLADE (attached to right hand pivot, extends +Z)
  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.18, 0.055, 0.055, 0.34, 6, C.white, 0, 'z'); // hilt
  saberB.addCylinder(0, 0, 1.55, 0.11, 0.03, 2.55, 8, C.pinkSaber, 2.2, 'z'); // blazing neon outer blade
  saberB.addCylinder(0, 0, 1.50, 0.055, 0.015, 2.40, 6, C.saberCore, 2.8, 'z'); // white-hot core

  return {
    lower: lowerB.upload(gl),
    legL: buildLeg(1),
    legR: buildLeg(-1),
    torso: torsoB.upload(gl),
    wingL: buildWing(1),
    wingR: buildWing(-1),
    shieldArm: shieldB.upload(gl),
    weaponArm: weaponB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol,
  };
}

function buildEnemyArchetype(gl, variant = 'zaku') {
  const isBoss = variant === 'boss';
  const isSniper = variant === 'sniper';
  const mainCol = isBoss ? C.crimson : isSniper ? C.purple : C.olive;
  const darkCol = isBoss ? C.darkRed : isSniper ? C.darkPurple : C.darkOlive;
  const trimCol = isBoss ? C.gold : C.steel;
  const eyeCol = isBoss ? C.eyeGreen : C.eyePink;
  const glowCol = isBoss ? C.amberGlow : [1.0, 0.45, 0.22];

  // Lower body
  const lowerB = new MeshBuilder();
  lowerB.addBox(0, 0, 0, 0.80, 0.30, 0.58, darkCol);
  lowerB.addBox(0, -0.06, 0.28, 0.72, 0.26, 0.12, mainCol, 0, -0.12, 0, 0);
  lowerB.addBox(0, -0.06, -0.28, 0.72, 0.26, 0.12, mainCol, 0, 0.12, 0, 0);

  // Heavy flared Zeon legs
  const buildLeg = () => {
    const b = new MeshBuilder();
    b.addBox(0, -0.20, 0, 0.30, 0.32, 0.32, darkCol);
    b.addFrustum(0, -0.52, 0, 0.50, 0.52, 0.34, 0.36, 0.44, mainCol);
    b.addFrustum(0, -0.76, 0.06, 0.54, 0.64, 0.46, 0.52, 0.18, C.darkMetal);
    return b.upload(gl);
  };

  // Torso + Iconic Domed Mono-Eye SD Head!
  const torsoB = new MeshBuilder();
  torsoB.addFrustum(0, 0.38, 0, 0.80, 0.60, 0.96, 0.68, 0.58, mainCol);
  torsoB.addBox(0, 0.38, 0.34, 0.36, 0.44, 0.14, darkCol);
  if (isBoss) {
    torsoB.addBox(0, 0.40, 0.41, 0.18, 0.16, 0.08, C.gold, 1.1); // abdominal mega particle cannon!
  }
  // Backpack + thrusters
  torsoB.addBox(0, 0.44, -0.46, 0.78, 0.54, 0.36, C.gunmetal);
  torsoB.addCylinder(-0.22, 0.16, -0.60, 0.10, 0.14, 0.20, 8, glowCol, 1.3, 'y');
  torsoB.addCylinder(0.22, 0.16, -0.60, 0.10, 0.14, 0.20, 8, glowCol, 1.3, 'y');

  // Iconic Domed SD Head
  const hy = 1.14;
  torsoB.addCylinder(0, hy, 0, 0.50, 0.44, 0.68, 10, mainCol, 0, 'y');
  torsoB.addCylinder(0, hy + 0.38, 0, 0.42, 0.24, 0.18, 10, mainCol, 0, 'y');
  // Black mono-eye track + piercing glowing mono-eye!
  torsoB.addCylinder(0, hy + 0.02, 0.04, 0.48, 0.48, 0.20, 10, C.visor, 0, 'y');
  torsoB.addBox(0, hy + 0.02, 0.50, 0.20, 0.16, 0.10, eyeCol, 1.8);
  // Power cables & snout
  torsoB.addBox(0, hy - 0.18, 0.46, 0.28, 0.20, 0.22, darkCol);
  torsoB.addCylinder(0, hy - 0.18, 0.14, 0.50, 0.50, 0.12, 10, trimCol, 0, 'y');

  if (isBoss) {
    // Imposing Commander Double Horn & Crest!
    torsoB.addBox(0, hy + 0.48, 0.36, 0.14, 0.44, 0.22, C.gold, 0.2, -0.35, 0, 0);
    torsoB.addBox(-0.28, hy + 0.56, 0.28, 0.52, 0.10, 0.08, C.gold, 0.2, 0, 0.2, -0.65);
    torsoB.addBox(0.28, hy + 0.56, 0.28, 0.52, 0.10, 0.08, C.gold, 0.2, 0, -0.2, 0.65);
  }

  // Boss flaring shoulder binders / Zaku minimal wing stub
  const buildWing = (side) => {
    const b = new MeshBuilder();
    if (isBoss) {
      b.addBox(side * 0.65, 0.24, -0.25, 1.10, 0.36, 0.42, C.crimson, 0, 0.15, -side * 0.35, side * 0.25);
      b.addBox(side * 0.72, 0.24, -0.22, 0.82, 0.10, 0.12, C.gold, 0.5, 0.15, -side * 0.35, side * 0.25);
    } else if (isSniper) {
      b.addBox(side * 0.32, 0.15, -0.15, 0.52, 0.20, 0.28, darkCol);
    } else {
      b.addBox(side * 0.18, 0.05, -0.10, 0.24, 0.18, 0.18, C.gunmetal);
    }
    return b.upload(gl);
  };

  // Left spiked shoulder pauldron / shield arm
  const shieldB = new MeshBuilder();
  shieldB.addCylinder(0.12, 0.06, 0, 0.32, 0.28, 0.42, 8, mainCol, 0, 'x');
  shieldB.addCylinder(0.42, 0.10, 0, 0.09, 0.01, 0.28, 6, trimCol, 0, 'x'); // iconic shoulder spike!
  shieldB.addBox(0.12, -0.24, 0.06, 0.26, 0.34, 0.28, darkCol);
  if (isBoss) {
    shieldB.addBox(0.36, -0.16, 0.22, 0.14, 0.96, 0.68, C.crimson, 0, 0, 0.15, 0);
    shieldB.addBox(0.42, -0.16, 0.24, 0.06, 0.62, 0.16, C.gold, 0.3, 0, 0.15, 0);
  }

  // Right shoulder shield + weapon arm
  const weaponB = new MeshBuilder();
  weaponB.addBox(-0.18, 0.06, 0, 0.24, 0.54, 0.52, mainCol); // Zaku rectangular shoulder shield!
  weaponB.addBox(-0.10, -0.22, 0.18, 0.24, 0.26, 0.38, darkCol);
  if (isSniper) {
    // Extra-long Sniper Beam Cannon!
    weaponB.addBox(-0.10, -0.16, 1.12, 0.16, 0.22, 1.95, C.gunmetal);
    weaponB.addBox(-0.10, -0.02, 0.90, 0.12, 0.12, 0.34, C.eyePink, 1.2);
  } else if (isBoss) {
    weaponB.addBox(-0.10, -0.18, 0.95, 0.24, 0.28, 1.38, C.darkMetal);
    weaponB.addBox(-0.10, -0.18, 1.62, 0.16, 0.16, 0.20, C.amberGlow, 1.2);
  } else {
    weaponB.addBox(-0.10, -0.18, 0.78, 0.14, 0.20, 1.05, C.gunmetal);
    weaponB.addCylinder(-0.10, -0.04, 0.70, 0.18, 0.18, 0.12, 8, C.darkMetal, 0, 'y'); // drum mag!
  }

  // Boss Beam Tomahawk / Heat Hawk
  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.2, 0.06, 0.06, 0.4, 6, C.darkMetal, 0, 'z');
  saberB.addBox(0, 0, 1.45, 0.10, 0.46, 2.1, [1.0, 0.42, 0.12], 2.0);

  return {
    lower: lowerB.upload(gl),
    legL: buildLeg(),
    legR: buildLeg(),
    torso: torsoB.upload(gl),
    wingL: buildWing(1),
    wingR: buildWing(-1),
    shieldArm: shieldB.upload(gl),
    weaponArm: weaponB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol,
  };
}

// 3D Floating Funnel (Bit Stave) Mesh!
function buildFunnelMesh(gl) {
  const b = new MeshBuilder();
  b.addBox(0, 0, 0, 0.22, 0.14, 0.78, C.white);
  b.addBox(-0.14, 0, -0.06, 0.10, 0.08, 0.56, C.blue);
  b.addBox(0.14, 0, -0.06, 0.10, 0.08, 0.56, C.blue);
  b.addBox(0, 0, 0.42, 0.10, 0.10, 0.14, C.cyanGlow, 2.0); // emitter muzzle
  b.addBox(0, 0, -0.40, 0.12, 0.08, 0.12, C.cyanGlow, 1.6); // rear thruster
  return b.upload(gl);
}

// Glowing Jet Thruster Cone Mesh (extends -Z from nozzle)
function buildThrusterMesh(gl, col) {
  const b = new MeshBuilder();
  b.addCylinder(0, 0, -0.55, 0.01, 0.22, 1.15, 8, col, 2.2, 'z');
  b.addCylinder(0, 0, -0.32, 0.01, 0.11, 0.65, 6, [1.0, 0.97, 1.0], 2.8, 'z');
  return b.upload(gl);
}

// Sculpted Organic Multi-Faceted Basalt Rock Crags & Boulders (NO boxy slabs!)
function buildRockFormations(gl) {
  const formations = [
    // Sleek central dark rocky mesa outcrop (leaving wide open wasteland space around it like Douyin video!)
    { x: -1.5, z: -1.5, rx: 4.8, rz: 3.4, h: 3.2, seed: 1.3 },
    { x: 3.8, z: -3.2, rx: 5.2, rz: 3.8, h: 4.5, seed: 2.7 },
    { x: 8.6, z: 0.2, rx: 4.0, rz: 3.3, h: 2.9, seed: 4.1 },
    { x: -6.8, z: 0.6, rx: 3.4, rz: 2.8, h: 2.1, seed: 5.9 },
    // Outer flank dark jagged boulders
    { x: -24.5, z: 9.5, rx: 2.9, rz: 2.4, h: 2.0, seed: 7.3 },
    { x: 25.0, z: -10.5, rx: 3.2, rz: 2.6, h: 2.4, seed: 9.1 },
    { x: -20.5, z: -17.5, rx: 2.8, rz: 2.3, h: 1.9, seed: 11.4 },
    { x: 19.5, z: 17.0, rx: 3.0, rz: 2.5, h: 2.1, seed: 13.8 },
  ];

  const b = new MeshBuilder();
  for (const f of formations) {
    // Organic 10-sided craggy rock mound with 4 tapered irregular height rings!
    const segs = 10;
    const rings = [];
    const tiers = 4;
    for (let t = 0; t <= tiers; t++) {
      const frac = t / tiers;
      const y = frac === 0 ? -0.2 : f.h * Math.pow(frac, 0.85);
      const shrink = t === tiers ? 0.18 : 1.0 - frac * 0.62;
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2 + f.seed;
        // Organic craggy rock profile perturbation
        const jag = 0.78 + 0.26 * Math.sin(a * 3 + f.seed * 2.1 + t * 1.3) + 0.16 * Math.cos(a * 5 - f.seed * 1.7);
        const rx = f.rx * shrink * jag;
        const rz = f.rz * shrink * jag;
        const py = t === 0 ? -0.2 : y * (0.88 + 0.22 * Math.sin(a * 2 + f.seed + t));
        ring.push([f.x + Math.cos(a) * rx, py, f.z + Math.sin(a) * rz]);
      }
      rings.push(ring);
    }

    // Stitch rocky faceted cliff faces with natural dark basalt color variation
    for (let t = 0; t < tiers; t++) {
      const r0 = rings[t];
      const r1 = rings[t + 1];
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        const v = 0.82 + 0.34 * ((Math.sin(i * 4.3 + t * 2.7 + f.seed) * 0.5) + 0.5);
        const base = t >= 2 ? C.rockTop : t === 1 ? C.rockMid : C.rockDark;
        const col = [base[0] * v, base[1] * v, base[2] * v];
        b.pushQuad(r0[ni], r0[i], r1[i], r1[ni], col, 0);
      }
    }
    // Cap top rocky peak (CCW outward when viewed from +Y)
    const topRing = rings[tiers];
    const peak = [f.x, f.h * 1.04, f.z];
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      b.pushTri(peak, topRing[ni], topRing[i], C.rockTop, 0);
    }
  }

  return {
    mesh: b.upload(gl),
    colliders: formations.map((f) => ({
      x: f.x,
      z: f.z,
      r: (f.rx + f.rz) * 0.44,
      h: f.h,
    })),
  };
}

export function createSDAssets(gl) {
  return {
    gundam: buildGundamArchetype(gl, false),
    ally: buildGundamArchetype(gl, true),
    zaku: buildEnemyArchetype(gl, 'zaku'),
    sniper: buildEnemyArchetype(gl, 'sniper'),
    boss: buildEnemyArchetype(gl, 'boss'),
    funnel: buildFunnelMesh(gl),
    thrusterCyan: buildThrusterMesh(gl, C.cyanGlow),
    thrusterAmber: buildThrusterMesh(gl, C.amberGlow),
    thrusterRed: buildThrusterMesh(gl, [1.0, 0.36, 0.18]),
    rocks: buildRockFormations(gl),
  };
}
