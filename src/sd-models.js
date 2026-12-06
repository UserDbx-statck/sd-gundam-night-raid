// Modular 5-Slot Articulated 3D SD Mecha Meshes + Scrap Prototype + Wearable MA Parts + Colossal MA Boss + 4 Arena Rock Layouts
//
// Every wearable archetype (`scrap`, `zaku`, `sniper`, `ally`, `gundam`, `boss`, `ma`) exposes the exact same modular interface:
//   LEGS:     lower, thighL, thighR, shinL, shinR
//   CHASSIS:  torso (core chest)
//   HEAD:     head (swappable 3D helmet / V-fin / mono-eye / tri-eye crown!)
//   BACKPACK: backpack, wingL, wingR (swappable thrusters / missile pods / Hi-MAT wings / MA twin wing cannons!)
//   ARMS:     shoulderL, forearmL, shoulderR, forearmR, saberBlade (swappable shield / spiked pauldrons / claws!)
//   WEAPON:   weapon (swappable 3D gun mounted at right forearm hand!)
//
// Coordinate convention per mech local space:
//   +Y = up, +Z = forward, -X = right weapon arm, +X = left shield arm!

import { MeshBuilder } from './gl-engine.js';

const C = {
  white: [0.92, 0.95, 0.99],
  offWhite: [0.74, 0.78, 0.86],
  silver: [0.68, 0.73, 0.80],
  blue: [0.15, 0.39, 0.88],
  deepBlue: [0.08, 0.20, 0.56],
  red: [0.89, 0.16, 0.20],
  darkRed: [0.50, 0.08, 0.11],
  gold: [1.0, 0.80, 0.22],
  gunmetal: [0.22, 0.25, 0.32],
  darkMetal: [0.11, 0.13, 0.18],
  frameGray: [0.32, 0.36, 0.43],
  rust: [0.36, 0.24, 0.18],
  scrapGray: [0.27, 0.29, 0.33],
  visor: [0.04, 0.05, 0.08],
  eyeGreen: [0.28, 1.0, 0.68],
  eyeGold: [1.0, 0.86, 0.28],
  eyePink: [1.0, 0.22, 0.58],
  cyanGlow: [0.28, 0.94, 1.0],
  amberGlow: [1.0, 0.64, 0.18],
  redGlow: [1.0, 0.26, 0.14],
  pinkSaber: [1.0, 0.22, 0.78],
  saberCore: [1.0, 0.92, 1.0],
  olive: [0.34, 0.46, 0.30],
  darkOlive: [0.20, 0.27, 0.18],
  purple: [0.35, 0.25, 0.50],
  darkPurple: [0.19, 0.14, 0.30],
  steel: [0.56, 0.60, 0.67],
  crimson: [0.76, 0.12, 0.17],
  maHull: [0.18, 0.17, 0.22],
  maCrimson: [0.58, 0.09, 0.13],
  maTrim: [0.96, 0.74, 0.20],
  rockDark: [0.075, 0.082, 0.095],
  rockMid: [0.11, 0.12, 0.135],
  rockTop: [0.155, 0.165, 0.185],
};

// ─── 1. SCRAP PROTOTYPE ARCHETYPE (`SCRAP-00` — Barebone Wasteland Frame!) ───
function buildScrapArchetype(gl) {
  // Bare metal skeletal waist
  const lowerB = new MeshBuilder();
  lowerB.addBox(0, 0, 0, 0.62, 0.22, 0.44, C.scrapGray);
  lowerB.addBox(0, -0.06, 0, 0.46, 0.18, 0.34, C.darkMetal);
  lowerB.addBox(0, -0.04, 0.22, 0.20, 0.28, 0.12, C.rust);

  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addBox(0, -0.16, 0, 0.22, 0.30, 0.22, C.scrapGray);
    b.addCylinder(0, -0.32, 0, 0.10, 0.10, 0.26, 8, C.rust, 0, 'x');
    return b.upload(gl);
  };
  const buildShin = () => {
    const b = new MeshBuilder();
    b.addBox(0, -0.18, 0, 0.24, 0.36, 0.26, C.scrapGray);
    b.addBox(0, 0.02, 0.14, 0.18, 0.16, 0.08, C.rust);
    b.addBox(0, -0.42, 0.06, 0.32, 0.14, 0.44, C.darkMetal);
    return b.upload(gl);
  };

  // Exposed skeletal chassis torso
  const torsoB = new MeshBuilder();
  torsoB.addBox(0, 0.12, 0, 0.46, 0.16, 0.36, C.darkMetal);
  torsoB.addBevelBox(0, 0.40, 0, 0.72, 0.48, 0.54, 0.04, C.scrapGray);
  torsoB.addBox(0, 0.40, 0.29, 0.28, 0.28, 0.08, C.rust);
  torsoB.addBox(0, 0.44, 0.33, 0.10, 0.10, 0.04, C.amberGlow, 1.0); // exposed dim reactor pilot LED!

  // Industrial boxy GM-scrap head with dim amber slit visor
  const headB = new MeshBuilder();
  const hy = 1.14;
  headB.addBevelBox(0, hy, 0, 0.78, 0.68, 0.72, 0.06, C.scrapGray);
  headB.addBox(0, hy + 0.04, 0.36, 0.62, 0.20, 0.08, C.visor);
  headB.addBox(0, hy + 0.04, 0.40, 0.46, 0.08, 0.04, C.amberGlow, 1.3);
  headB.addCylinder(0.32, hy + 0.44, -0.10, 0.03, 0.02, 0.38, 6, C.rust, 0, 'y'); // bent antenna rod!

  // Empty industrial battery rack backpack (NO wings!)
  const bpB = new MeshBuilder();
  bpB.addBox(0, 0.42, -0.38, 0.56, 0.42, 0.22, C.darkMetal);
  bpB.addBox(0, 0.44, -0.49, 0.18, 0.14, 0.06, C.rust);
  const emptyWingB = new MeshBuilder();
  emptyWingB.addBox(0, 0, 0, 0.06, 0.06, 0.06, C.darkMetal);

  // Skeletal arms (no shield!)
  const shLB = new MeshBuilder();
  shLB.addBox(0.08, 0.04, 0, 0.30, 0.28, 0.32, C.scrapGray);
  shLB.addBox(0.08, -0.14, 0, 0.18, 0.22, 0.20, C.darkMetal);
  const faLB = new MeshBuilder();
  faLB.addBox(0, -0.04, 0.12, 0.20, 0.20, 0.32, C.scrapGray);

  const shRB = new MeshBuilder();
  shRB.addBox(-0.08, 0.04, 0, 0.30, 0.28, 0.32, C.scrapGray);
  shRB.addBox(-0.08, -0.14, 0, 0.18, 0.22, 0.20, C.darkMetal);
  const faRB = new MeshBuilder();
  faRB.addBox(0, -0.04, 0.14, 0.20, 0.20, 0.34, C.scrapGray);

  // Rusted pipe rifle
  const wpnB = new MeshBuilder();
  wpnB.addBox(0, -0.02, 0.65, 0.12, 0.16, 0.85, C.rust);
  wpnB.addCylinder(0, -0.02, 1.18, 0.045, 0.045, 0.36, 6, C.darkMetal, 0, 'z');

  // Heated scrap iron baton
  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.95, 0.06, 0.04, 1.6, 6, [1.0, 0.52, 0.18], 1.4, 'z');

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(),
    thighR: buildThigh(),
    shinL: buildShin(),
    shinR: buildShin(),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: emptyWingB.upload(gl),
    wingR: emptyWingB.upload(gl),
    shoulderL: shLB.upload(gl),
    forearmL: faLB.upload(gl),
    shoulderR: shRB.upload(gl),
    forearmR: faRB.upload(gl),
    weapon: wpnB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol: C.amberGlow,
    thrusterKind: 'amber',
  };
}

// ─── 2. GUNDAM & RED WING ALLY ARCHETYPES ────────────────────────────────────
function buildGundamArchetype(gl, isAlly = false) {
  const mainBody = isAlly ? C.red : C.blue;
  const wingCol = isAlly ? C.red : C.deepBlue;
  const eyeCol = isAlly ? C.eyeGold : C.eyeGreen;
  const glowCol = isAlly ? C.amberGlow : C.cyanGlow;

  // LEGS: Waist + Thighs + Shins with knee/calf verniers
  const lowerB = new MeshBuilder();
  lowerB.addBevelBox(0, 0.02, 0, 0.74, 0.26, 0.52, 0.05, C.white);
  lowerB.addBox(0, -0.06, 0, 0.54, 0.18, 0.38, C.darkMetal);
  lowerB.addBevelBox(0, -0.04, 0.26, 0.26, 0.36, 0.18, 0.04, C.red);
  lowerB.addBox(0, 0.04, 0.35, 0.12, 0.10, 0.04, C.gold);
  lowerB.addFrustum(-0.25, -0.11, 0.27, 0.28, 0.11, 0.23, 0.10, 0.29, C.white, 0, -0.18, 0, 0);
  lowerB.addFrustum(0.25, -0.11, 0.27, 0.28, 0.11, 0.23, 0.10, 0.29, C.white, 0, -0.18, 0, 0);
  lowerB.addBox(-0.25, -0.10, 0.33, 0.13, 0.09, 0.05, C.gold);
  lowerB.addBox(0.25, -0.10, 0.33, 0.13, 0.09, 0.05, C.gold);
  lowerB.addBevelBox(-0.44, -0.07, 0.0, 0.13, 0.28, 0.44, 0.03, C.white, 0, 0, 0, -0.18);
  lowerB.addBevelBox(0.44, -0.07, 0.0, 0.13, 0.28, 0.44, 0.03, C.white, 0, 0, 0, 0.18);
  lowerB.addBevelBox(0, -0.08, -0.27, 0.64, 0.26, 0.16, 0.04, C.offWhite, 0, 0.16, 0, 0);
  lowerB.addCylinder(-0.18, -0.16, -0.34, 0.05, 0.07, 0.10, 6, glowCol, 1.1, 'y');
  lowerB.addCylinder(0.18, -0.16, -0.34, 0.05, 0.07, 0.10, 6, glowCol, 1.1, 'y');

  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addBevelBox(0, -0.16, 0, 0.29, 0.32, 0.31, 0.04, C.offWhite);
    b.addBox(0, -0.16, 0.13, 0.18, 0.22, 0.08, C.white);
    b.addCylinder(0, -0.32, 0, 0.11, 0.11, 0.30, 8, C.frameGray, 0, 'x');
    return b.upload(gl);
  };
  const buildShin = (side) => {
    const b = new MeshBuilder();
    b.addBevelBox(0, 0.02, 0.17, 0.23, 0.22, 0.13, 0.04, C.white, 0, -0.12, 0, 0);
    b.addBox(0, 0.07, 0.23, 0.12, 0.07, 0.05, C.gold);
    b.addFrustum(0, -0.17, -0.02, 0.40, 0.44, 0.31, 0.35, 0.34, C.white);
    b.addBevelBox(side * 0.20, -0.16, -0.04, 0.10, 0.20, 0.22, 0.02, C.gunmetal);
    b.addCylinder(side * 0.22, -0.25, -0.06, 0.045, 0.06, 0.08, 6, glowCol, 1.35, 'y');
    b.addBox(0, -0.16, -0.22, 0.22, 0.22, 0.12, C.gunmetal);
    b.addCylinder(-0.06, -0.26, -0.24, 0.04, 0.06, 0.09, 6, glowCol, 1.4, 'y');
    b.addCylinder(0.06, -0.26, -0.24, 0.04, 0.06, 0.09, 6, glowCol, 1.4, 'y');
    b.addBevelBox(0, -0.31, 0.03, 0.36, 0.12, 0.38, 0.03, C.white);
    b.addFrustum(0, -0.41, 0.12, 0.40, 0.44, 0.32, 0.34, 0.19, C.red);
    b.addBevelBox(0, -0.42, -0.14, 0.34, 0.16, 0.22, 0.03, C.darkMetal);
    b.addBox(0, -0.48, 0.06, 0.42, 0.05, 0.56, C.darkMetal);
    return b.upload(gl);
  };

  // TORSO (Chest core only)
  const torsoB = new MeshBuilder();
  torsoB.addBox(0, 0.12, 0, 0.52, 0.16, 0.42, C.darkMetal);
  torsoB.addFrustum(0, 0.40, 0, 0.74, 0.56, 0.96, 0.66, 0.54, mainBody);
  torsoB.addBevelBox(-0.27, 0.43, 0.29, 0.34, 0.32, 0.16, 0.04, mainBody, 0, -0.14, 0.08, 0);
  torsoB.addBevelBox(0.27, 0.43, 0.29, 0.34, 0.32, 0.16, 0.04, mainBody, 0, -0.14, -0.08, 0);
  torsoB.addBox(-0.28, 0.42, 0.37, 0.22, 0.16, 0.07, C.gold);
  torsoB.addBox(-0.28, 0.42, 0.40, 0.16, 0.05, 0.03, C.visor);
  torsoB.addBox(0.28, 0.42, 0.37, 0.22, 0.16, 0.07, C.gold);
  torsoB.addBox(0.28, 0.42, 0.40, 0.16, 0.05, 0.03, C.visor);
  torsoB.addBevelBox(0, 0.38, 0.34, 0.28, 0.40, 0.16, 0.04, C.red);
  torsoB.addBox(0, 0.54, 0.39, 0.14, 0.08, 0.06, C.white);
  torsoB.addBevelBox(0, 0.69, 0.02, 0.56, 0.14, 0.48, 0.03, C.white);
  torsoB.addBox(-0.32, 0.68, 0.14, 0.16, 0.08, 0.18, C.gold);
  torsoB.addBox(0.32, 0.68, 0.14, 0.16, 0.08, 0.18, C.gold);

  // HEAD (Swappable Iconic SD Gundam V-Fin Head!)
  const headB = new MeshBuilder();
  const hy = 1.18;
  headB.addFrustum(0, hy, -0.02, 0.98, 0.90, 0.86, 0.80, 0.78, C.white);
  headB.addBevelBox(0, hy + 0.41, -0.02, 0.84, 0.18, 0.76, 0.05, C.white);
  headB.addBevelBox(-0.48, hy - 0.10, 0.04, 0.14, 0.38, 0.48, 0.03, C.offWhite);
  headB.addBevelBox(0.48, hy - 0.10, 0.04, 0.14, 0.38, 0.48, 0.03, C.offWhite);
  headB.addCylinder(-0.28, hy + 0.20, 0.42, 0.035, 0.035, 0.14, 6, C.gold, 0, 'z');
  headB.addCylinder(0.28, hy + 0.20, 0.42, 0.035, 0.035, 0.14, 6, C.gold, 0, 'z');
  headB.addBevelBox(0, hy + 0.48, 0.0, 0.26, 0.30, 0.88, 0.04, C.white);
  headB.addBox(0, hy + 0.50, 0.44, 0.18, 0.14, 0.07, eyeCol, 1.4);
  headB.addBox(0, hy + 0.50, -0.44, 0.18, 0.14, 0.07, eyeCol, 1.1);
  headB.addBox(0, hy + 0.12, 0.44, 0.78, 0.10, 0.14, C.white);
  headB.addBox(0, hy - 0.02, 0.42, 0.74, 0.24, 0.10, C.visor);
  headB.addBox(-0.20, hy - 0.02, 0.46, 0.24, 0.12, 0.06, eyeCol, 1.65);
  headB.addBox(0.20, hy - 0.02, 0.46, 0.24, 0.12, 0.06, eyeCol, 1.65);
  headB.addBevelBox(0, hy - 0.22, 0.43, 0.50, 0.24, 0.12, 0.03, C.white);
  headB.addBox(0, hy - 0.33, 0.46, 0.18, 0.13, 0.09, C.red);
  headB.addBevelBox(0, hy + 0.22, 0.50, 0.18, 0.20, 0.14, 0.03, C.red);
  headB.addBox(-0.38, hy + 0.44, 0.48, 0.74, 0.10, 0.08, C.gold, 0.18, 0, 0.22, -0.52);
  headB.addBox(0.38, hy + 0.44, 0.48, 0.74, 0.10, 0.08, C.gold, 0.18, 0, -0.22, 0.52);
  headB.addBox(-0.25, hy + 0.58, 0.44, 0.46, 0.07, 0.06, C.white, 0, 0, 0.18, -0.82);
  headB.addBox(0.25, hy + 0.58, 0.44, 0.46, 0.07, 0.06, C.white, 0, 0, -0.18, 0.82);

  // BACKPACK + HI-MAT WING BINDERS
  const bpB = new MeshBuilder();
  bpB.addBevelBox(0, 0.44, -0.45, 0.78, 0.56, 0.36, 0.05, C.gunmetal);
  bpB.addBox(0, 0.48, -0.63, 0.56, 0.34, 0.08, C.darkMetal);
  for (const sx of [-0.23, 0.23]) {
    bpB.addCylinder(sx, 0.22, -0.60, 0.11, 0.17, 0.28, 8, C.darkMetal, 0, 'y');
    bpB.addCylinder(sx, 0.09, -0.60, 0.085, 0.085, 0.08, 8, glowCol, 1.5, 'y');
    bpB.addCylinder(sx * 1.48, 0.82, -0.42, 0.055, 0.055, 0.44, 6, C.white, 0, 'y');
    bpB.addBox(sx * 1.48, 1.02, -0.42, 0.08, 0.06, 0.08, C.gold);
  }
  const buildWing = (side) => {
    const b = new MeshBuilder();
    b.addBevelBox(side * 0.72, 0.30, -0.28, 1.44, 0.24, 0.44, 0.04, wingCol, 0, 0.15, -side * 0.36, side * 0.30);
    b.addBevelBox(side * 0.96, 0.42, -0.34, 0.94, 0.12, 0.24, 0.03, C.white, 0, 0.15, -side * 0.36, side * 0.32);
    b.addBox(side * 0.74, 0.28, -0.23, 1.12, 0.06, 0.11, glowCol, 1.45, 0.15, -side * 0.36, side * 0.30);
    b.addBox(side * 1.28, 0.48, -0.44, 0.18, 0.14, 0.22, C.gold, 0.2, 0.15, -side * 0.36, side * 0.30);
    b.addBevelBox(side * 0.58, -0.14, -0.22, 1.10, 0.16, 0.28, 0.03, wingCol, 0, -0.10, -side * 0.28, -side * 0.22);
    b.addBox(side * 0.62, -0.15, -0.18, 0.72, 0.05, 0.08, glowCol, 1.1, -0.10, -side * 0.28, -side * 0.22);
    return b.upload(gl);
  };

  // ARMS (Shoulders + Forearms + Gundam Shield + Beam Saber)
  const shoulderLB = new MeshBuilder();
  shoulderLB.addFrustum(0.10, 0.08, 0, 0.48, 0.52, 0.36, 0.40, 0.40, C.white);
  shoulderLB.addBevelBox(0.28, 0.08, 0, 0.14, 0.22, 0.38, 0.02, mainBody);
  shoulderLB.addBox(0.10, 0.26, 0, 0.24, 0.06, 0.26, C.gold);
  shoulderLB.addBox(0.08, -0.13, 0.02, 0.22, 0.24, 0.24, C.offWhite);
  shoulderLB.addCylinder(0.08, -0.24, 0.02, 0.09, 0.09, 0.24, 8, C.frameGray, 0, 'x');

  const forearmLB = new MeshBuilder();
  forearmLB.addBevelBox(0.0, -0.06, 0.14, 0.24, 0.24, 0.36, 0.03, C.white);
  forearmLB.addBox(0.14, -0.06, 0.16, 0.08, 0.14, 0.22, glowCol, 1.1);
  forearmLB.addBevelBox(0.22, -0.04, 0.26, 0.13, 0.96, 0.68, 0.03, C.white, 0, 0, 0.18, 0);
  forearmLB.addBevelBox(0.27, -0.04, 0.28, 0.08, 0.78, 0.52, 0.02, C.red, 0, 0, 0.18, 0);
  forearmLB.addBox(0.30, -0.04, 0.29, 0.06, 0.50, 0.10, C.gold, 0, 0, 0.18, 0);
  forearmLB.addBox(0.30, 0.00, 0.29, 0.06, 0.10, 0.34, C.gold, 0, 0, 0.18, 0);
  forearmLB.addBox(0.29, 0.28, 0.29, 0.06, 0.07, 0.30, C.visor, 0, 0, 0.18, 0);

  const shoulderRB = new MeshBuilder();
  shoulderRB.addFrustum(-0.10, 0.08, 0, 0.48, 0.52, 0.36, 0.40, 0.40, C.white);
  shoulderRB.addBevelBox(-0.28, 0.08, 0, 0.14, 0.22, 0.38, 0.02, mainBody);
  shoulderRB.addBox(-0.10, 0.26, 0, 0.24, 0.06, 0.26, C.gold);
  shoulderRB.addBox(-0.08, -0.13, 0.02, 0.22, 0.24, 0.24, C.offWhite);
  shoulderRB.addCylinder(-0.08, -0.24, 0.02, 0.09, 0.09, 0.24, 8, C.frameGray, 0, 'x');

  const forearmRB = new MeshBuilder();
  forearmRB.addBevelBox(0.0, -0.04, 0.16, 0.24, 0.24, 0.38, 0.03, C.white);
  forearmRB.addBox(0.0, -0.04, 0.38, 0.16, 0.16, 0.14, C.darkMetal);

  // WEAPON (Independent Swappable High-Detail Beam Rifle!)
  const wpnB = new MeshBuilder();
  wpnB.addBevelBox(0.0, -0.02, 0.78, 0.16, 0.24, 1.12, 0.03, C.gunmetal);
  wpnB.addBox(0.0, -0.16, 0.68, 0.12, 0.12, 0.26, C.darkMetal);
  wpnB.addBox(0.0, 0.02, 0.96, 0.18, 0.10, 0.42, C.silver);
  wpnB.addBox(0.0, 0.01, 1.06, 0.19, 0.04, 0.28, glowCol, 1.0);
  wpnB.addCylinder(0.0, -0.01, 1.44, 0.055, 0.07, 0.36, 8, C.darkMetal, 0, 'z');
  wpnB.addBox(0.0, 0.15, 0.68, 0.12, 0.13, 0.28, C.gold, 0.45);
  wpnB.addBox(0.0, 0.15, 0.82, 0.09, 0.09, 0.04, glowCol, 1.6);

  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.18, 0.055, 0.055, 0.36, 6, C.white, 0, 'z');
  saberB.addCylinder(0, 0, 1.58, 0.12, 0.03, 2.65, 8, C.pinkSaber, 2.3, 'z');
  saberB.addCylinder(0, 0, 1.52, 0.06, 0.015, 2.48, 6, C.saberCore, 2.9, 'z');

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(),
    thighR: buildThigh(),
    shinL: buildShin(1),
    shinR: buildShin(-1),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: buildWing(1),
    wingR: buildWing(-1),
    shoulderL: shoulderLB.upload(gl),
    forearmL: forearmLB.upload(gl),
    shoulderR: shoulderRB.upload(gl),
    forearmR: forearmRB.upload(gl),
    weapon: wpnB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol,
    thrusterKind: isAlly ? 'amber' : 'cyan',
  };
}

// ─── 3. ZEON / SNIPER / CRIMSON ACE ARCHETYPES ──────────────────────────────
function buildEnemyArchetype(gl, variant = 'zaku') {
  const isBoss = variant === 'boss';
  const isSniper = variant === 'sniper';
  const mainCol = isBoss ? C.crimson : isSniper ? C.purple : C.olive;
  const darkCol = isBoss ? C.darkRed : isSniper ? C.darkPurple : C.darkOlive;
  const trimCol = isBoss ? C.gold : C.steel;
  const eyeCol = isBoss ? C.eyeGreen : C.eyePink;
  const glowCol = isBoss ? C.amberGlow : [1.0, 0.45, 0.22];

  const lowerB = new MeshBuilder();
  lowerB.addBevelBox(0, 0, 0, 0.82, 0.30, 0.60, 0.05, darkCol);
  lowerB.addBevelBox(0, -0.06, 0.29, 0.76, 0.28, 0.14, 0.03, mainCol, 0, -0.14, 0, 0);
  lowerB.addBevelBox(0, -0.06, -0.29, 0.76, 0.28, 0.14, 0.03, mainCol, 0, 0.14, 0, 0);
  lowerB.addCylinder(-0.36, 0.08, 0, 0.075, 0.075, 0.46, 6, trimCol, 0, 'z');
  lowerB.addCylinder(0.36, 0.08, 0, 0.075, 0.075, 0.46, 6, trimCol, 0, 'z');

  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addBevelBox(0, -0.16, 0, 0.32, 0.32, 0.34, 0.04, darkCol);
    b.addCylinder(0, -0.32, 0, 0.12, 0.12, 0.32, 8, C.darkMetal, 0, 'x');
    return b.upload(gl);
  };
  const buildShin = (side) => {
    const b = new MeshBuilder();
    b.addBevelBox(0, 0.02, 0.18, 0.26, 0.20, 0.14, 0.03, isBoss ? C.gold : mainCol);
    b.addFrustum(0, -0.18, 0, 0.52, 0.54, 0.35, 0.38, 0.40, mainCol);
    b.addCylinder(side * 0.22, -0.24, -0.10, 0.05, 0.075, 0.10, 6, glowCol, 1.25, 'y');
    b.addFrustum(0, -0.42, 0.06, 0.54, 0.66, 0.46, 0.52, 0.18, C.darkMetal);
    return b.upload(gl);
  };

  // TORSO
  const torsoB = new MeshBuilder();
  torsoB.addFrustum(0, 0.38, 0, 0.82, 0.62, 0.98, 0.70, 0.58, mainCol);
  torsoB.addBevelBox(0, 0.38, 0.35, 0.38, 0.44, 0.16, 0.04, darkCol);
  if (isBoss) {
    torsoB.addBox(0, 0.40, 0.44, 0.20, 0.18, 0.08, C.gold, 1.3);
    torsoB.addBox(-0.32, 0.48, 0.34, 0.22, 0.08, 0.08, C.gold);
    torsoB.addBox(0.32, 0.48, 0.34, 0.22, 0.08, 0.08, C.gold);
  }

  // HEAD (Swappable Domed Mono-Eye / Commander Horn Head!)
  const headB = new MeshBuilder();
  const hy = 1.15;
  headB.addCylinder(0, hy, 0, 0.52, 0.45, 0.70, 12, mainCol, 0, 'y');
  headB.addCylinder(0, hy + 0.39, 0, 0.43, 0.24, 0.18, 12, mainCol, 0, 'y');
  headB.addCylinder(0, hy + 0.02, 0.04, 0.50, 0.50, 0.21, 12, C.visor, 0, 'y');
  headB.addBox(0, hy + 0.02, 0.52, 0.22, 0.16, 0.10, eyeCol, 2.0);
  headB.addBevelBox(0, hy - 0.18, 0.48, 0.30, 0.22, 0.24, 0.03, darkCol);
  headB.addCylinder(0, hy - 0.18, 0.14, 0.52, 0.52, 0.12, 12, trimCol, 0, 'y');
  if (isBoss) {
    headB.addBox(0, hy + 0.50, 0.38, 0.15, 0.46, 0.24, C.gold, 0.25, -0.35, 0, 0);
    headB.addBox(-0.30, hy + 0.58, 0.30, 0.56, 0.10, 0.08, C.gold, 0.25, 0, 0.2, -0.65);
    headB.addBox(0.30, hy + 0.58, 0.30, 0.56, 0.10, 0.08, C.gold, 0.25, 0, -0.2, 0.65);
  }

  // BACKPACK + WINGS / MISSILE PODS
  const bpB = new MeshBuilder();
  bpB.addBevelBox(0, 0.44, -0.47, 0.80, 0.56, 0.38, 0.05, C.gunmetal);
  bpB.addCylinder(-0.23, 0.16, -0.62, 0.11, 0.15, 0.22, 8, glowCol, 1.35, 'y');
  bpB.addCylinder(0.23, 0.16, -0.62, 0.11, 0.15, 0.22, 8, glowCol, 1.35, 'y');

  const buildWing = (side) => {
    const b = new MeshBuilder();
    if (isBoss) {
      b.addBevelBox(side * 0.68, 0.24, -0.25, 1.18, 0.38, 0.44, 0.05, C.crimson, 0, 0.15, -side * 0.35, side * 0.25);
      b.addBox(side * 0.74, 0.24, -0.21, 0.86, 0.10, 0.12, C.gold, 0.7, 0.15, -side * 0.35, side * 0.25);
      b.addBox(side * 0.56, -0.12, -0.22, 0.82, 0.18, 0.28, C.darkRed, 0, -0.1, -side * 0.25, -side * 0.2);
    } else if (isSniper) {
      b.addBevelBox(side * 0.36, 0.18, -0.16, 0.58, 0.24, 0.34, 0.03, darkCol);
      b.addBox(side * 0.42, 0.18, -0.32, 0.20, 0.14, 0.12, C.eyePink, 1.2);
    } else {
      // Zaku shoulder-mounted twin missile pods!
      b.addBevelBox(side * 0.26, 0.18, -0.12, 0.34, 0.28, 0.32, 0.03, C.olive);
      b.addBox(side * 0.26, 0.22, 0.06, 0.22, 0.14, 0.06, C.red, 0.4);
    }
    return b.upload(gl);
  };

  // ARMS
  const shoulderLB = new MeshBuilder();
  shoulderLB.addCylinder(0.12, 0.06, 0, 0.34, 0.30, 0.44, 10, mainCol, 0, 'x');
  shoulderLB.addCylinder(0.42, 0.10, 0, 0.09, 0.01, 0.30, 6, trimCol, 0, 'x');
  shoulderLB.addCylinder(0.36, 0.12, 0.20, 0.07, 0.01, 0.24, 6, trimCol, 0, 'x');
  shoulderLB.addCylinder(0.36, 0.12, -0.20, 0.07, 0.01, 0.24, 6, trimCol, 0, 'x');
  shoulderLB.addBox(0.10, -0.14, 0.02, 0.24, 0.24, 0.26, darkCol);

  const forearmLB = new MeshBuilder();
  forearmLB.addBevelBox(0.0, -0.06, 0.12, 0.26, 0.26, 0.36, 0.03, darkCol);
  if (isBoss) {
    forearmLB.addBevelBox(0.24, -0.04, 0.24, 0.14, 1.00, 0.70, 0.03, C.crimson, 0, 0, 0.15, 0);
    forearmLB.addBox(0.30, -0.04, 0.26, 0.06, 0.66, 0.18, C.gold, 0.35, 0, 0.15, 0);
  } else {
    forearmLB.addBevelBox(0.20, -0.04, 0.18, 0.10, 0.56, 0.46, 0.02, mainCol, 0, 0, 0.12, 0);
  }

  const shoulderRB = new MeshBuilder();
  shoulderRB.addBevelBox(-0.20, 0.06, 0, 0.24, 0.56, 0.54, 0.04, mainCol);
  shoulderRB.addBox(-0.32, 0.06, 0, 0.04, 0.42, 0.40, darkCol);
  shoulderRB.addBox(-0.10, -0.14, 0.02, 0.24, 0.24, 0.26, darkCol);

  const forearmRB = new MeshBuilder();
  forearmRB.addBevelBox(0.0, -0.04, 0.16, 0.24, 0.26, 0.38, 0.03, darkCol);

  // WEAPON (Swappable independent gun!)
  const wpnB = new MeshBuilder();
  if (isSniper) {
    wpnB.addBevelBox(0.0, -0.02, 1.12, 0.18, 0.24, 2.02, 0.03, C.gunmetal);
    wpnB.addBox(0.0, 0.14, 0.90, 0.12, 0.12, 0.36, C.eyePink, 1.4);
    wpnB.addCylinder(0.0, -0.02, 2.18, 0.06, 0.08, 0.34, 8, C.darkMetal, 0, 'z');
  } else if (isBoss) {
    wpnB.addBevelBox(0.0, -0.02, 0.95, 0.26, 0.30, 1.44, 0.04, C.darkMetal);
    wpnB.addBox(0.0, -0.02, 1.68, 0.18, 0.18, 0.24, C.amberGlow, 1.4);
  } else {
    wpnB.addBevelBox(0.0, -0.02, 0.78, 0.15, 0.22, 1.08, 0.03, C.gunmetal);
    wpnB.addCylinder(0.0, 0.12, 0.70, 0.19, 0.19, 0.13, 8, C.darkMetal, 0, 'y');
  }

  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.2, 0.06, 0.06, 0.4, 6, C.darkMetal, 0, 'z');
  saberB.addBox(0, 0, 1.45, 0.10, 0.46, 2.1, [1.0, 0.42, 0.12], 2.0);

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(),
    thighR: buildThigh(),
    shinL: buildShin(1),
    shinR: buildShin(-1),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: buildWing(1),
    wingR: buildWing(-1),
    shoulderL: shoulderLB.upload(gl),
    forearmL: forearmLB.upload(gl),
    shoulderR: shoulderRB.upload(gl),
    forearmR: forearmRB.upload(gl),
    weapon: wpnB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol,
    thrusterKind: 'red',
  };
}

// ─── 4. WEARABLE MA-09 ECLIPSE LEGENDARY PARTS (Scaled to SD Gundam!) ────────
function buildWearableMAArchetype(gl) {
  const lowerB = new MeshBuilder();
  lowerB.addBevelBox(0, 0.0, 0, 0.96, 0.34, 0.72, 0.06, C.maHull);
  lowerB.addBevelBox(0, -0.08, 0.34, 0.86, 0.30, 0.18, 0.04, C.maCrimson, 0, -0.18, 0, 0);
  lowerB.addBox(0, -0.08, 0.43, 0.54, 0.09, 0.06, C.maTrim, 0.35);

  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addBevelBox(0, -0.16, 0, 0.36, 0.34, 0.38, 0.05, C.maHull);
    return b.upload(gl);
  };
  const buildShin = () => {
    const b = new MeshBuilder();
    b.addBevelBox(0, -0.18, 0, 0.48, 0.42, 0.50, 0.06, C.maCrimson);
    b.addCylinder(0, -0.32, -0.12, 0.14, 0.20, 0.18, 8, C.redGlow, 1.8, 'y');
    b.addFrustum(0, -0.44, 0.14, 0.46, 0.74, 0.28, 0.36, 0.22, C.darkMetal);
    b.addBox(0, -0.14, 0.26, 0.24, 0.10, 0.06, C.maTrim, 0.4);
    return b.upload(gl);
  };

  const torsoB = new MeshBuilder();
  torsoB.addFrustum(0, 0.40, 0, 0.88, 0.68, 1.06, 0.78, 0.62, C.maCrimson);
  torsoB.addBox(0, 0.44, 0.42, 0.30, 0.26, 0.10, C.amberGlow, 2.0);

  // Eclipse Tri-Eye Command Crown Head!
  const headB = new MeshBuilder();
  const hy = 1.18;
  headB.addCylinder(0, hy, 0, 0.56, 0.42, 0.74, 8, C.maCrimson, 0, 'y');
  headB.addBevelBox(0, hy + 0.02, 0.26, 0.86, 0.26, 0.42, 0.04, C.visor);
  headB.addBox(0, hy + 0.02, 0.49, 0.28, 0.14, 0.08, C.redGlow, 2.4);
  headB.addBox(-0.28, hy + 0.02, 0.46, 0.14, 0.10, 0.06, C.amberGlow, 2.0);
  headB.addBox(0.28, hy + 0.02, 0.46, 0.14, 0.10, 0.06, C.amberGlow, 2.0);
  headB.addBox(-0.46, hy + 0.52, 0.34, 0.88, 0.12, 0.10, C.maTrim, 0.4, 0, 0.26, -0.58);
  headB.addBox(0.46, hy + 0.52, 0.34, 0.88, 0.12, 0.10, C.maTrim, 0.4, 0, -0.26, 0.58);

  // MA Twin Wing Beam Cannon Pods Backpack!
  const bpB = new MeshBuilder();
  bpB.addBevelBox(0, 0.44, -0.48, 0.96, 0.64, 0.46, 0.06, C.maHull);
  bpB.addCylinder(-0.26, 0.16, -0.68, 0.14, 0.20, 0.28, 8, C.amberGlow, 1.8, 'y');
  bpB.addCylinder(0.26, 0.16, -0.68, 0.14, 0.20, 0.28, 8, C.amberGlow, 1.8, 'y');

  const buildWing = (side) => {
    const b = new MeshBuilder();
    b.addBevelBox(side * 0.72, 0.24, -0.10, 0.82, 0.58, 1.48, 0.06, C.maCrimson);
    b.addBox(side * 0.72, 0.56, -0.10, 0.32, 0.12, 1.05, C.amberGlow, 1.9);
    b.addCylinder(side * 0.58, 0.18, 0.86, 0.11, 0.13, 0.72, 8, C.darkMetal, 0, 'z');
    b.addCylinder(side * 0.86, 0.18, 0.86, 0.11, 0.13, 0.72, 8, C.darkMetal, 0, 'z');
    b.addCylinder(side * 0.58, 0.18, 1.24, 0.09, 0.09, 0.10, 8, C.redGlow, 2.2, 'z');
    b.addCylinder(side * 0.86, 0.18, 1.24, 0.09, 0.09, 0.10, 8, C.redGlow, 2.2, 'z');
    return b.upload(gl);
  };

  // MA Repulsor Claw Arms
  const shLB = new MeshBuilder();
  shLB.addBevelBox(0.14, 0.08, 0, 0.54, 0.48, 0.56, 0.06, C.maCrimson);
  shLB.addBox(0.36, 0.10, 0, 0.14, 0.24, 0.40, C.maTrim, 0.35);
  shLB.addBox(0.10, -0.14, 0, 0.26, 0.26, 0.26, C.maHull);

  const faLB = new MeshBuilder();
  faLB.addBevelBox(0, -0.05, 0.16, 0.30, 0.30, 0.42, 0.04, C.maHull);
  faLB.addBevelBox(0.28, -0.04, 0.26, 0.16, 1.10, 0.78, 0.04, C.maCrimson, 0, 0, 0.18, 0);
  faLB.addBox(0.35, -0.04, 0.28, 0.08, 0.72, 0.24, C.amberGlow, 1.4, 0, 0.18, 0);

  const shRB = new MeshBuilder();
  shRB.addBevelBox(-0.14, 0.08, 0, 0.54, 0.48, 0.56, 0.06, C.maCrimson);
  shRB.addBox(-0.36, 0.10, 0, 0.14, 0.24, 0.40, C.maTrim, 0.35);
  shRB.addBox(-0.10, -0.14, 0, 0.26, 0.26, 0.26, C.maHull);

  const faRB = new MeshBuilder();
  faRB.addBevelBox(0, -0.05, 0.18, 0.30, 0.30, 0.42, 0.04, C.maHull);

  // MA Eclipse Mega-Particle Cannon Weapon!
  const wpnB = new MeshBuilder();
  wpnB.addBevelBox(0, -0.02, 0.96, 0.36, 0.38, 1.62, 0.05, C.maHull);
  wpnB.addBox(0, 0.18, 0.96, 0.24, 0.10, 1.15, C.maTrim, 0.4);
  wpnB.addCylinder(0, -0.02, 1.88, 0.22, 0.18, 0.42, 8, C.darkMetal, 0, 'z');
  wpnB.addCylinder(0, -0.02, 2.10, 0.16, 0.16, 0.14, 8, C.amberGlow, 2.6, 'z');

  // Massive Crimson-Gold Repulsor Energy Blade
  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.22, 0.08, 0.08, 0.42, 6, C.maHull, 0, 'z');
  saberB.addCylinder(0, 0, 1.85, 0.18, 0.04, 3.15, 8, [1.0, 0.38, 0.12], 2.6, 'z');
  saberB.addCylinder(0, 0, 1.78, 0.09, 0.02, 2.95, 6, [1.0, 0.95, 0.72], 3.1, 'z');

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(),
    thighR: buildThigh(),
    shinL: buildShin(),
    shinR: buildShin(),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: buildWing(1),
    wingR: buildWing(-1),
    shoulderL: shLB.upload(gl),
    forearmL: faLB.upload(gl),
    shoulderR: shRB.upload(gl),
    forearmR: faRB.upload(gl),
    weapon: wpnB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol: C.amberGlow,
    thrusterKind: 'red',
  };
}

// ─── COLOSSAL MOBILE ARMOR BOSS (`MA-09 ECLIPSE`) ────────────────────────────
function buildColossalMABoss(gl) {
  const hullB = new MeshBuilder();
  hullB.addCylinder(0, -1.05, 0, 3.65, 2.95, 1.35, 8, C.maHull, 0, 'y');
  hullB.addCylinder(0, -1.72, 0, 3.40, 3.55, 0.32, 8, C.darkMetal, 0, 'y');
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5 + Math.PI * 0.25;
    hullB.addBevelBox(Math.sin(a) * 3.15, -0.85, Math.cos(a) * 3.15, 1.65, 0.92, 0.55, 0.08, C.maCrimson, 0, 0.22, a, 0);
    hullB.addBox(Math.sin(a) * 3.42, -0.95, Math.cos(a) * 3.42, 1.15, 0.18, 0.16, C.maTrim, 0.25, 0.22, a, 0);
  }
  hullB.addCylinder(0, 0.35, 0, 3.15, 2.05, 1.65, 8, C.maCrimson, 0, 'y');
  hullB.addCylinder(0, 1.50, 0, 2.05, 1.10, 0.82, 8, C.maHull, 0, 'y');
  hullB.addBevelBox(0, 0.55, 2.35, 2.15, 1.15, 2.45, 0.16, C.maCrimson, 0, 0.18, 0, 0);
  hullB.addBevelBox(0, 1.28, 1.85, 1.20, 0.58, 1.85, 0.10, C.maHull, 0, 0.12, 0, 0);
  hullB.addBox(0, 0.72, 3.48, 1.85, 0.42, 0.24, C.visor);
  hullB.addBox(0, 0.72, 3.60, 0.62, 0.26, 0.14, C.redGlow, 2.4);
  hullB.addBox(-0.62, 0.72, 3.56, 0.22, 0.18, 0.10, C.amberGlow, 1.9);
  hullB.addBox(0.62, 0.72, 3.56, 0.22, 0.18, 0.10, C.amberGlow, 1.9);
  hullB.addCylinder(0, -0.45, 3.45, 0.62, 0.48, 1.25, 8, C.darkMetal, 0, 'z');
  hullB.addCylinder(0, -0.45, 4.02, 0.44, 0.44, 0.24, 8, C.amberGlow, 2.2, 'z');
  hullB.addBox(-1.05, 2.05, 1.45, 1.65, 0.22, 0.20, C.maTrim, 0.25, 0, 0.28, -0.58);
  hullB.addBox(1.05, 2.05, 1.45, 1.65, 0.22, 0.20, C.maTrim, 0.25, 0, -0.28, 0.58);
  hullB.addBevelBox(-1.45, 1.55, -0.65, 0.95, 0.65, 1.55, 0.08, C.gunmetal);
  hullB.addBevelBox(1.45, 1.55, -0.65, 0.95, 0.65, 1.55, 0.08, C.gunmetal);
  hullB.addBevelBox(-1.65, 1.35, -2.55, 0.34, 1.75, 2.65, 0.06, C.maCrimson, 0, -0.24, -0.22, -0.25);
  hullB.addBevelBox(1.65, 1.35, -2.55, 0.34, 1.75, 2.65, 0.06, C.maCrimson, 0, -0.24, 0.22, 0.25);
  hullB.addBevelBox(0, 0.15, -3.10, 2.65, 1.55, 1.35, 0.14, C.darkMetal);
  hullB.addCylinder(-0.85, -0.15, -3.78, 0.42, 0.58, 0.65, 8, C.amberGlow, 1.6, 'z');
  hullB.addCylinder(0.85, -0.15, -3.78, 0.42, 0.58, 0.65, 8, C.amberGlow, 1.6, 'z');

  const coreB = new MeshBuilder();
  coreB.addCylinder(0, 1.96, 0.05, 0.98, 0.78, 0.46, 10, C.darkMetal, 0, 'y');
  coreB.addCylinder(0, 2.15, 0.05, 0.76, 0.55, 0.42, 10, [1.0, 0.72, 0.18], 2.2, 'y');
  coreB.addCylinder(0, 2.34, 0.05, 0.44, 0.20, 0.26, 8, [1.0, 0.96, 0.75], 2.9, 'y');

  const clawB = new MeshBuilder();
  clawB.addBevelBox(0, -0.45, 0.65, 0.78, 0.72, 1.55, 0.08, C.maHull, 0, 0.35, 0, 0);
  clawB.addBevelBox(0, -1.25, 1.45, 0.62, 1.45, 0.76, 0.08, C.maCrimson, 0, -0.22, 0, 0);
  clawB.addFrustum(0, -2.10, 1.75, 0.46, 0.95, 0.24, 0.38, 0.46, C.darkMetal, 0, 0.15, 0, 0);
  clawB.addFrustum(-0.34, -2.08, 1.55, 0.30, 0.75, 0.16, 0.28, 0.42, C.gunmetal, 0, 0.12, -0.35, 0);
  clawB.addFrustum(0.34, -2.08, 1.55, 0.30, 0.75, 0.16, 0.28, 0.42, C.gunmetal, 0, 0.12, 0.35, 0);
  clawB.addCylinder(0, -1.65, 1.05, 0.22, 0.32, 0.30, 8, C.redGlow, 1.5, 'y');

  const buildWingPod = (side) => {
    const b = new MeshBuilder();
    b.addBevelBox(side * 0.45, 0.0, 0, 1.15, 0.68, 1.15, 0.08, C.maHull);
    b.addBevelBox(side * 1.15, 0.08, 0.55, 1.38, 1.08, 2.75, 0.12, C.maCrimson);
    b.addBevelBox(side * 1.55, 0.15, 0.15, 0.65, 0.46, 2.15, 0.08, C.maTrim, 0.15);
    b.addBox(side * 1.15, 0.66, 0.45, 0.55, 0.18, 1.65, C.amberGlow, 1.9);
    b.addCylinder(side * 0.92, -0.08, 2.35, 0.20, 0.24, 1.35, 8, C.darkMetal, 0, 'z');
    b.addCylinder(side * 1.38, -0.08, 2.35, 0.20, 0.24, 1.35, 8, C.darkMetal, 0, 'z');
    b.addCylinder(side * 0.92, -0.08, 3.02, 0.15, 0.15, 0.16, 8, C.redGlow, 2.2, 'z');
    b.addCylinder(side * 1.38, -0.08, 3.02, 0.15, 0.15, 0.16, 8, C.redGlow, 2.2, 'z');
    return b.upload(gl);
  };
  const buildPodStump = (side) => {
    const b = new MeshBuilder();
    b.addBevelBox(side * 0.35, 0, 0, 0.78, 0.52, 0.82, 0.06, C.darkMetal);
    b.addBox(side * 0.72, 0.05, 0.12, 0.24, 0.26, 0.32, [0.95, 0.35, 0.10], 1.4);
    return b.upload(gl);
  };

  return {
    hull: hullB.upload(gl),
    core: coreB.upload(gl),
    clawLeg: clawB.upload(gl),
    wingPodL: buildWingPod(1),
    wingPodR: buildWingPod(-1),
    podStumpL: buildPodStump(1),
    podStumpR: buildPodStump(-1),
  };
}

function buildBeamShieldMesh(gl) {
  const b = new MeshBuilder();
  const rad = 1.45, segs = 6, center = [0, 0, 0.08], innerR = rad * 0.72;
  const ringIn = [], ringOut = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + Math.PI / 6;
    ringIn.push([Math.cos(a) * innerR, Math.sin(a) * innerR, 0.04]);
    ringOut.push([Math.cos(a) * rad, Math.sin(a) * rad, -0.08]);
  }
  const coreCol = [0.22, 0.88, 1.0], rimCol = [0.85, 0.98, 1.0];
  for (let i = 0; i < segs; i++) {
    const ni = (i + 1) % segs;
    b.pushTri(center, ringIn[i], ringIn[ni], coreCol, 1.25);
    b.pushQuad(ringIn[i], ringOut[i], ringOut[ni], ringIn[ni], coreCol, 1.55);
    const mx = (ringOut[i][0] + ringOut[ni][0]) * 0.5;
    const my = (ringOut[i][1] + ringOut[ni][1]) * 0.5;
    const ang = Math.atan2(ringOut[ni][1] - ringOut[i][1], ringOut[ni][0] - ringOut[i][0]);
    b.addBox(mx, my, -0.06, rad * 1.02, 0.08, 0.06, rimCol, 2.4, 0, 0, ang);
  }
  b.addCylinder(0, 0, 0.12, 0.24, 0.05, 0.16, 6, rimCol, 2.6, 'z');
  return b.upload(gl);
}

function buildMuzzleFlashMesh(gl) {
  const b = new MeshBuilder();
  b.addBox(0, 0, 0.42, 0.12, 0.78, 0.88, [1.0, 0.48, 0.92], 2.5);
  b.addBox(0, 0, 0.42, 0.78, 0.12, 0.88, [1.0, 0.48, 0.92], 2.5);
  b.addBox(0, 0, 0.34, 0.52, 0.52, 0.52, [1.0, 0.96, 1.0], 3.0, 0, 0, Math.PI * 0.25);
  return b.upload(gl);
}

function buildFunnelMesh(gl) {
  const b = new MeshBuilder();
  b.addBevelBox(0, 0, 0, 0.24, 0.15, 0.82, 0.03, C.white);
  b.addBevelBox(-0.15, 0, -0.06, 0.11, 0.09, 0.58, 0.02, C.blue);
  b.addBevelBox(0.15, 0, -0.06, 0.11, 0.09, 0.58, 0.02, C.blue);
  b.addBox(0, 0, 0.44, 0.10, 0.10, 0.14, C.cyanGlow, 2.2);
  b.addBox(0, 0, -0.42, 0.12, 0.08, 0.12, C.cyanGlow, 1.8);
  return b.upload(gl);
}

function buildThrusterMesh(gl, col) {
  const b = new MeshBuilder();
  b.addCylinder(0, 0, -0.55, 0.01, 0.22, 1.15, 8, col, 2.2, 'z');
  b.addCylinder(0, 0, -0.32, 0.01, 0.11, 0.65, 6, [1.0, 0.97, 1.0], 2.8, 'z');
  return b.upload(gl);
}

// Build 1 sculpted basalt rock formation set from a preset array
function buildRockSet(gl, formations) {
  const b = new MeshBuilder();
  for (const f of formations) {
    const segs = 10, rings = [], tiers = 4;
    for (let t = 0; t <= tiers; t++) {
      const frac = t / tiers;
      const y = frac === 0 ? -0.2 : f.h * Math.pow(frac, 0.85);
      const shrink = t === tiers ? 0.18 : 1.0 - frac * 0.62;
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2 + f.seed;
        const jag = 0.78 + 0.26 * Math.sin(a * 3 + f.seed * 2.1 + t * 1.3) + 0.16 * Math.cos(a * 5 - f.seed * 1.7);
        const rx = f.rx * shrink * jag, rz = f.rz * shrink * jag;
        const py = t === 0 ? -0.2 : y * (0.88 + 0.22 * Math.sin(a * 2 + f.seed + t));
        ring.push([f.x + Math.cos(a) * rx, py, f.z + Math.sin(a) * rz]);
      }
      rings.push(ring);
    }
    for (let t = 0; t < tiers; t++) {
      const r0 = rings[t], r1 = rings[t + 1];
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        const v = 0.82 + 0.34 * ((Math.sin(i * 4.3 + t * 2.7 + f.seed) * 0.5) + 0.5);
        const base = t >= 2 ? C.rockTop : t === 1 ? C.rockMid : C.rockDark;
        b.pushQuad(r0[ni], r0[i], r1[i], r1[ni], [base[0] * v, base[1] * v, base[2] * v], 0);
      }
    }
    const topRing = rings[tiers], peak = [f.x, f.h * 1.04, f.z];
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      b.pushTri(peak, topRing[ni], topRing[i], C.rockTop, 0);
    }
  }
  return {
    mesh: b.upload(gl),
    colliders: formations.map((f) => ({ x: f.x, z: f.z, r: (f.rx + f.rz) * 0.44, h: f.h })),
  };
}

function buildAllRockLayouts(gl) {
  const presets = [
    // Layout 0: Classic central basalt mesa ridge
    [
      { x: -1.5, z: -1.5, rx: 4.8, rz: 3.4, h: 3.2, seed: 1.3 },
      { x: 3.8, z: -3.2, rx: 5.2, rz: 3.8, h: 4.5, seed: 2.7 },
      { x: 8.6, z: 0.2, rx: 4.0, rz: 3.3, h: 2.9, seed: 4.1 },
      { x: -6.8, z: 0.6, rx: 3.4, rz: 2.8, h: 2.1, seed: 5.9 },
      { x: -24.5, z: 9.5, rx: 2.9, rz: 2.4, h: 2.0, seed: 7.3 },
      { x: 25.0, z: -10.5, rx: 3.2, rz: 2.6, h: 2.4, seed: 9.1 },
    ],
    // Layout 1: Twin Sniper Canyon pillars (wide central shooting alley!)
    [
      { x: -10, z: -11, rx: 4.4, rz: 3.8, h: 4.2, seed: 3.1 },
      { x: 10, z: -12, rx: 4.6, rz: 3.6, h: 4.4, seed: 6.4 },
      { x: -10, z: 11, rx: 4.2, rz: 3.4, h: 3.4, seed: 8.2 },
      { x: 11, z: 10, rx: 4.0, rz: 3.5, h: 3.8, seed: 10.7 },
      { x: 0, z: -20, rx: 3.8, rz: 2.8, h: 2.8, seed: 12.1 },
    ],
    // Layout 2: Outpost Ring Cover (4 tactical ambush rocks surrounding center)
    [
      { x: -14, z: 0, rx: 4.0, rz: 4.8, h: 3.5, seed: 1.9 },
      { x: 14, z: 0, rx: 4.0, rz: 4.8, h: 3.5, seed: 4.5 },
      { x: 0, z: -13, rx: 5.4, rz: 3.2, h: 3.8, seed: 7.1 },
      { x: 0, z: 13, rx: 5.4, rz: 3.2, h: 3.0, seed: 9.8 },
    ],
    // Layout 3: Jagged Diagonal Crag Corridor
    [
      { x: -14, z: -12, rx: 4.8, rz: 3.6, h: 4.1, seed: 2.2 },
      { x: -2, z: -3, rx: 4.2, rz: 3.4, h: 3.6, seed: 5.5 },
      { x: 10, z: 7, rx: 4.8, rz: 3.8, h: 4.3, seed: 8.8 },
      { x: 20, z: -14, rx: 3.6, rz: 3.0, h: 2.8, seed: 11.1 },
      { x: -20, z: 13, rx: 3.6, rz: 3.0, h: 2.6, seed: 13.4 },
    ],
  ];
  return presets.map((p) => buildRockSet(gl, p));
}

export function createSDAssets(gl) {
  const rockLayouts = buildAllRockLayouts(gl);
  return {
    scrap: buildScrapArchetype(gl),
    gundam: buildGundamArchetype(gl, false),
    ally: buildGundamArchetype(gl, true),
    zaku: buildEnemyArchetype(gl, 'zaku'),
    sniper: buildEnemyArchetype(gl, 'sniper'),
    boss: buildEnemyArchetype(gl, 'boss'),
    ma: buildWearableMAArchetype(gl),
    maBoss: buildColossalMABoss(gl),
    beamShield: buildBeamShieldMesh(gl),
    muzzleFlash: buildMuzzleFlashMesh(gl),
    funnel: buildFunnelMesh(gl),
    thrusterCyan: buildThrusterMesh(gl, C.cyanGlow),
    thrusterAmber: buildThrusterMesh(gl, C.amberGlow),
    thrusterRed: buildThrusterMesh(gl, [1.0, 0.36, 0.18]),
    rockLayouts,
    rocks: rockLayouts[0],
  };
}
