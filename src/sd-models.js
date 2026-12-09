// Sleek 5.5-Head Real-Scale Hardcore Mecha Modular 3D Geometry (Armored Core × MG/RG Gundam Proportions!)
//
// Proportions & Joint Skeleton (Local space: hip pivot at y = 0, total height ~2.85m, +Z forward, -X right weapon, +X left shield):
//   LEGS:     lower (y = -0.22..+0.26), thighL/R (hip y = 0 -> knee y = -0.62), shinL/R (knee y = 0 -> sole y = -0.82)
//   TORSO:    slender hydraulic waist + broad heroic inverted-V armored chest (y = +0.16..+0.92)
//   HEAD:     sleek real-scale angular helmet (~0.46 wide, y = +0.96..+1.44)
//   BACKPACK: thrusters (y = +0.48..+0.84, z = -0.36) + wide-span swept wing binders / shoulder pods (pivot x = ±0.34, y = +0.68, z = -0.36)
//   ARMS:     shoulderL/R (pivot x = ±0.72, y = +0.76 -> elbow y = -0.38), forearmL/R (elbow y = 0 -> hand z = +0.46)
//   WEAPON:   long real-scale rifle/autocannon/railgun/siege cannon mounted at right hand!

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
  frameGray: [0.30, 0.34, 0.41],
  rust: [0.38, 0.24, 0.17],
  scrapGray: [0.26, 0.28, 0.33],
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
  maHull: [0.17, 0.16, 0.21],
  maCrimson: [0.60, 0.09, 0.13],
  maTrim: [0.98, 0.76, 0.20],
  rockDark: [0.075, 0.082, 0.095],
  rockMid: [0.11, 0.12, 0.135],
  rockTop: [0.155, 0.165, 0.185],
};

// ─── 1. SCRAP PROTOTYPE (`SCRAP-00` — Sleek Battle-Scarred Armored-Core Bare Skeleton!) ───
function buildScrapArchetype(gl) {
  // Exposed skeletal pelvis & hydraulic pistons (lean real-scale frame!)
  const lowerB = new MeshBuilder();
  lowerB.addBevelBox(0, 0.02, 0, 0.54, 0.18, 0.36, 0.03, C.darkMetal);
  lowerB.addFrustum(0, -0.06, 0.16, 0.16, 0.10, 0.22, 0.14, 0.28, C.rust, 0, -0.15, 0, 0);
  lowerB.addBox(-0.28, -0.04, 0, 0.08, 0.22, 0.28, C.scrapGray, 0, 0, 0, -0.22);
  lowerB.addBox(0.28, -0.04, 0, 0.08, 0.22, 0.28, C.scrapGray, 0, 0, 0, 0.22);
  // Hydraulic waist spine struts
  lowerB.addCylinder(-0.12, 0.18, 0.02, 0.045, 0.045, 0.28, 6, C.silver, 0, 'y');
  lowerB.addCylinder(0.12, 0.18, 0.02, 0.045, 0.045, 0.28, 6, C.silver, 0, 'y');

  // Long skeletal mechanical legs (hip 0 -> knee -0.62 -> sole -0.82!)
  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addCylinder(0, -0.30, 0, 0.085, 0.095, 0.58, 8, C.darkMetal, 0, 'y'); // exposed leg strut
    b.addBevelBox(0, -0.24, 0.06, 0.20, 0.36, 0.16, 0.03, C.scrapGray, 0, -0.06, 0, 0); // bolted scrap shin plate
    b.addCylinder(0, -0.60, 0, 0.10, 0.10, 0.24, 8, C.rust, 0, 'x'); // knee joint drum
    return b.upload(gl);
  };
  const buildShin = () => {
    const b = new MeshBuilder();
    b.addFrustum(0, 0.04, 0.14, 0.18, 0.10, 0.10, 0.06, 0.24, C.rust, 0, -0.22, 0, 0); // sharp knee spike
    b.addCylinder(0, -0.34, -0.02, 0.08, 0.095, 0.64, 8, C.darkMetal, 0, 'y'); // exposed tibia rod
    b.addBevelBox(0, -0.30, 0.08, 0.20, 0.44, 0.16, 0.03, C.scrapGray);
    b.addCylinder(0, -0.34, -0.13, 0.045, 0.045, 0.42, 6, C.silver, 0, 'y'); // rear hydraulic piston
    // Split mechanical claw-foot
    b.addFrustum(0, -0.74, 0.14, 0.22, 0.34, 0.14, 0.22, 0.16, C.darkMetal);
    b.addBox(0, -0.75, -0.14, 0.18, 0.14, 0.20, C.rust);
    return b.upload(gl);
  };

  // Lean Armored-Core exposed ribcage torso (y = 0.26 .. 0.90)
  const torsoB = new MeshBuilder();
  torsoB.addCylinder(0, 0.28, 0, 0.16, 0.20, 0.26, 8, C.darkMetal, 0, 'y'); // slim waist core
  torsoB.addFrustum(0, 0.60, 0, 0.56, 0.38, 0.88, 0.52, 0.52, C.scrapGray); // inverted-V chest!
  torsoB.addBevelBox(0, 0.62, 0.24, 0.30, 0.36, 0.18, 0.04, C.rust, 0, -0.18, 0, 0);
  torsoB.addBox(0, 0.66, 0.33, 0.12, 0.08, 0.04, C.amberGlow, 1.3); // dim exposed reactor core
  torsoB.addBox(-0.32, 0.84, 0.06, 0.24, 0.12, 0.30, C.darkMetal); // exposed collar bars
  torsoB.addBox(0.32, 0.84, 0.06, 0.24, 0.12, 0.30, C.darkMetal);

  // Sleek, menacing small real-scale Recon/Scrap Head (~0.44 wide, NOT a bobblehead!)
  const headB = new MeshBuilder();
  const hy = 1.14;
  headB.addCylinder(0, 0.94, 0, 0.10, 0.12, 0.18, 6, C.darkMetal, 0, 'y'); // articulated neck
  headB.addFrustum(0, hy, -0.02, 0.46, 0.50, 0.34, 0.42, 0.38, C.scrapGray); // sleek tapered cranium
  headB.addBox(0, hy + 0.02, 0.23, 0.38, 0.12, 0.08, C.visor); // narrow tactical visor
  headB.addBox(0, hy + 0.02, 0.27, 0.28, 0.055, 0.04, C.amberGlow, 1.8); // sharp amber optic slit!
  headB.addFrustum(0, hy - 0.15, 0.16, 0.18, 0.14, 0.30, 0.20, 0.14, C.rust); // angular jaw guard
  // Swept asymmetric recon antenna blade!
  headB.addBox(0.24, hy + 0.24, -0.06, 0.04, 0.44, 0.08, C.silver, 0, -0.35, 0, -0.22);

  // Exposed skeletal spine pack (no wings)
  const bpB = new MeshBuilder();
  bpB.addBevelBox(0, 0.62, -0.34, 0.50, 0.42, 0.22, 0.03, C.darkMetal);
  bpB.addCylinder(-0.16, 0.52, -0.45, 0.06, 0.08, 0.18, 6, C.rust, 0, 'y');
  bpB.addCylinder(0.16, 0.52, -0.45, 0.06, 0.08, 0.18, 6, C.rust, 0, 'y');
  const emptyWingB = new MeshBuilder();
  emptyWingB.addBox(0, 0, 0, 0.04, 0.04, 0.04, C.darkMetal);

  // Sleek articulated skeleton arms (shoulder y = 0 -> elbow y = -0.38)
  const buildShoulder = (side) => {
    const b = new MeshBuilder();
    b.addFrustum(side * 0.12, 0.08, 0, 0.38, 0.36, 0.22, 0.28, 0.28, C.scrapGray, 0, 0, 0, -side * 0.22);
    b.addCylinder(side * 0.08, -0.18, 0, 0.08, 0.085, 0.34, 6, C.darkMetal, 0, 'y');
    b.addCylinder(side * 0.08, -0.36, 0, 0.085, 0.085, 0.20, 6, C.rust, 0, 'x');
    return b.upload(gl);
  };
  const buildForearm = () => {
    const b = new MeshBuilder();
    b.addBevelBox(0, -0.04, 0.20, 0.16, 0.18, 0.44, 0.03, C.scrapGray);
    b.addBox(0, -0.04, 0.44, 0.13, 0.14, 0.14, C.darkMetal);
    return b.upload(gl);
  };

  // Industrial scrap autocannon (sleek long barrel!)
  const wpnB = new MeshBuilder();
  wpnB.addBevelBox(0, -0.02, 0.85, 0.11, 0.16, 1.08, 0.02, C.rust);
  wpnB.addCylinder(0, -0.02, 1.56, 0.04, 0.04, 0.54, 6, C.darkMetal, 0, 'z');
  wpnB.addBox(0, -0.14, 0.72, 0.08, 0.14, 0.22, C.darkMetal);

  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 1.15, 0.055, 0.025, 2.0, 6, [1.0, 0.52, 0.18], 1.7, 'z');

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(), thighR: buildThigh(),
    shinL: buildShin(), shinR: buildShin(),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: emptyWingB.upload(gl), wingR: emptyWingB.upload(gl),
    shoulderL: buildShoulder(1), forearmL: buildForearm(),
    shoulderR: buildShoulder(-1), forearmR: buildForearm(),
    weapon: wpnB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol: C.amberGlow,
    thrusterKind: 'amber',
  };
}

// ─── 2. REAL-SCALE MG/RG GUNDAM & RED WING INTERCEPTOR ARCHETYPES ───────────
function buildGundamArchetype(gl, isAlly = false) {
  const mainBody = isAlly ? C.red : C.blue;
  const wingCol = isAlly ? C.red : C.deepBlue;
  const eyeCol = isAlly ? C.eyeGold : C.eyeGreen;
  const glowCol = isAlly ? C.amberGlow : C.cyanGlow;

  // LEGS: Sharp V-skirt waist + Long Heroic 1.44m Articulated Gundam Legs!
  const lowerB = new MeshBuilder();
  lowerB.addBevelBox(0, 0.04, 0, 0.60, 0.20, 0.42, 0.04, C.white);
  lowerB.addBox(0, -0.06, 0, 0.44, 0.18, 0.32, C.darkMetal);
  lowerB.addFrustum(0, -0.08, 0.20, 0.16, 0.10, 0.24, 0.16, 0.34, C.red);
  lowerB.addBox(0, 0.02, 0.28, 0.11, 0.10, 0.04, C.gold);
  // Sharp sloped front & side armor skirt blades!
  lowerB.addFrustum(-0.22, -0.14, 0.22, 0.26, 0.08, 0.18, 0.10, 0.38, C.white, 0, -0.22, 0, 0);
  lowerB.addFrustum(0.22, -0.14, 0.22, 0.26, 0.08, 0.18, 0.10, 0.38, C.white, 0, -0.22, 0, 0);
  lowerB.addBox(-0.22, -0.14, 0.27, 0.11, 0.09, 0.04, C.gold, 0, -0.22, 0, 0);
  lowerB.addBox(0.22, -0.14, 0.27, 0.11, 0.09, 0.04, C.gold, 0, -0.22, 0, 0);
  lowerB.addFrustum(-0.38, -0.14, 0, 0.10, 0.38, 0.12, 0.32, 0.38, C.white, 0, 0, 0, -0.20);
  lowerB.addFrustum(0.38, -0.14, 0, 0.10, 0.38, 0.12, 0.32, 0.38, C.white, 0, 0, 0, 0.20);
  lowerB.addBevelBox(0, -0.12, -0.22, 0.56, 0.30, 0.14, 0.03, C.offWhite, 0, 0.22, 0, 0);

  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addFrustum(0, -0.30, 0, 0.22, 0.24, 0.28, 0.30, 0.58, C.offWhite);
    b.addBevelBox(0, -0.28, 0.12, 0.18, 0.44, 0.10, 0.03, C.white);
    b.addCylinder(0, -0.60, 0, 0.105, 0.105, 0.26, 8, C.frameGray, 0, 'x');
    return b.upload(gl);
  };
  const buildShin = (side) => {
    const b = new MeshBuilder();
    // Pointed blade-like MG Gundam knee armor!
    b.addFrustum(0, 0.06, 0.16, 0.20, 0.12, 0.08, 0.08, 0.34, C.white, 0, -0.18, 0, 0);
    b.addBox(0, 0.10, 0.22, 0.09, 0.08, 0.04, C.gold);
    // Sleek long tapered armored shin & flaring ankle cuff
    b.addFrustum(0, -0.34, -0.02, 0.34, 0.38, 0.22, 0.26, 0.64, C.white);
    b.addBevelBox(side * 0.16, -0.30, -0.04, 0.09, 0.30, 0.20, 0.02, C.gunmetal);
    b.addCylinder(side * 0.19, -0.45, -0.06, 0.04, 0.06, 0.09, 6, glowCol, 1.5, 'y');
    // Rear calf twin thrust verniers
    b.addBox(0, -0.28, -0.18, 0.18, 0.28, 0.12, C.gunmetal);
    b.addCylinder(-0.055, -0.42, -0.21, 0.04, 0.06, 0.10, 6, glowCol, 1.6, 'y');
    b.addCylinder(0.055, -0.42, -0.21, 0.04, 0.06, 0.10, 6, glowCol, 1.6, 'y');
    // Sharp pointed armored Gundam boot + armored high heel
    b.addBevelBox(0, -0.64, 0.02, 0.28, 0.12, 0.32, 0.03, C.white);
    b.addFrustum(0, -0.74, 0.16, 0.28, 0.44, 0.18, 0.26, 0.18, C.red);
    b.addBevelBox(0, -0.75, -0.14, 0.24, 0.16, 0.22, 0.03, C.darkMetal);
    return b.upload(gl);
  };

  // TORSO (Slim athletic Barbatos/Freedom waist -> Broad heroic inverted-V chest!)
  const torsoB = new MeshBuilder();
  torsoB.addCylinder(0, 0.24, 0, 0.20, 0.24, 0.26, 8, C.darkMetal, 0, 'y');
  torsoB.addBevelBox(0, 0.24, 0.14, 0.28, 0.22, 0.16, 0.03, C.red);
  torsoB.addFrustum(0, 0.60, 0, 0.62, 0.44, 1.02, 0.58, 0.56, mainBody);
  torsoB.addBevelBox(-0.28, 0.62, 0.26, 0.36, 0.34, 0.16, 0.04, mainBody, 0, -0.18, 0.12, 0);
  torsoB.addBevelBox(0.28, 0.62, 0.26, 0.36, 0.34, 0.16, 0.04, mainBody, 0, -0.18, -0.12, 0);
  torsoB.addBox(-0.30, 0.60, 0.34, 0.20, 0.14, 0.06, C.gold);
  torsoB.addBox(0.30, 0.60, 0.34, 0.20, 0.14, 0.06, C.gold);
  torsoB.addBevelBox(0, 0.58, 0.32, 0.24, 0.42, 0.16, 0.04, C.red);
  torsoB.addBevelBox(0, 0.89, 0.02, 0.48, 0.12, 0.40, 0.03, C.white);

  // HEAD (Sleek Real-Scale MG Gundam Helmet + Huge Swept Golden V-Fin!)
  const headB = new MeshBuilder();
  const hy = 1.15;
  headB.addCylinder(0, 0.94, 0, 0.11, 0.12, 0.16, 6, C.darkMetal, 0, 'y');
  headB.addFrustum(0, hy, -0.02, 0.48, 0.50, 0.38, 0.44, 0.40, C.white);
  headB.addBevelBox(0, hy + 0.23, 0, 0.14, 0.16, 0.52, 0.03, C.white); // sleek mohawk crest
  headB.addBox(0, hy + 0.24, 0.26, 0.10, 0.08, 0.05, eyeCol, 1.6);
  headB.addBox(0, hy + 0.24, -0.26, 0.10, 0.08, 0.05, eyeCol, 1.3);
  headB.addBox(0, hy + 0.02, 0.24, 0.40, 0.12, 0.08, C.visor);
  headB.addBox(-0.11, hy + 0.02, 0.28, 0.13, 0.065, 0.04, eyeCol, 1.9);
  headB.addBox(0.11, hy + 0.02, 0.28, 0.13, 0.065, 0.04, eyeCol, 1.9);
  headB.addFrustum(0, hy - 0.12, 0.22, 0.18, 0.10, 0.30, 0.14, 0.16, C.white);
  headB.addBox(0, hy - 0.19, 0.26, 0.10, 0.07, 0.06, C.red);
  // HUGE dramatic swept-back MG Freedom V-Fin + white sub-blades!
  headB.addBox(0, hy + 0.14, 0.29, 0.11, 0.12, 0.09, C.red);
  headB.addBox(-0.34, hy + 0.30, 0.24, 0.72, 0.065, 0.06, C.gold, 0.25, 0, 0.32, -0.44);
  headB.addBox(0.34, hy + 0.30, 0.24, 0.72, 0.065, 0.06, C.gold, 0.25, 0, -0.32, 0.44);
  headB.addBox(-0.22, hy + 0.42, 0.18, 0.48, 0.05, 0.05, C.white, 0, 0, 0.26, -0.78);
  headB.addBox(0.22, hy + 0.42, 0.18, 0.48, 0.05, 0.05, C.white, 0, 0, -0.26, 0.78);

  // BACKPACK + MASSIVE 3-BLADED HI-MAT FEATHER WING BINDERS!
  const bpB = new MeshBuilder();
  bpB.addBevelBox(0, 0.64, -0.38, 0.72, 0.50, 0.32, 0.04, C.gunmetal);
  for (const sx of [-0.21, 0.21]) {
    bpB.addCylinder(sx, 0.40, -0.52, 0.09, 0.15, 0.28, 8, C.darkMetal, 0, 'y');
    bpB.addCylinder(sx, 0.26, -0.52, 0.075, 0.075, 0.08, 8, glowCol, 1.7, 'y');
    bpB.addCylinder(sx * 1.45, 0.96, -0.36, 0.04, 0.04, 0.44, 6, C.white, 0, 'y');
  }
  const buildWing = (side) => {
    const b = new MeshBuilder();
    // 3 dramatic swept aero-wing blades (wide iconic Freedom Gundam silhouette!)
    b.addFrustum(side * 1.05, 0.52, -0.36, 1.95, 0.16, 1.35, 0.08, 0.34, wingCol, 0, 0.18, -side * 0.42, side * 0.34);
    b.addBox(side * 1.08, 0.50, -0.30, 1.55, 0.05, 0.09, glowCol, 1.7, 0.18, -side * 0.42, side * 0.34);
    b.addFrustum(side * 0.92, 0.10, -0.28, 1.65, 0.14, 1.15, 0.08, 0.26, C.white, 0, 0.06, -side * 0.36, side * 0.10);
    b.addFrustum(side * 0.78, -0.32, -0.22, 1.42, 0.12, 0.95, 0.08, 0.22, wingCol, 0, -0.14, -side * 0.30, -side * 0.24);
    b.addBox(side * 0.80, -0.32, -0.18, 1.05, 0.04, 0.07, glowCol, 1.3, -0.14, -side * 0.30, -side * 0.24);
    return b.upload(gl);
  };

  // ARMS: Sharp Angled Layered Pauldrons + Pointed Kite-Diamond Gundam Shield!
  const shoulderLB = new MeshBuilder();
  shoulderLB.addFrustum(0.14, 0.10, 0, 0.56, 0.46, 0.28, 0.32, 0.36, C.white, 0, 0, 0, -0.20);
  shoulderLB.addBevelBox(0.36, 0.12, 0, 0.14, 0.24, 0.38, 0.03, mainBody, 0, 0, 0, -0.25);
  shoulderLB.addBox(0.14, 0.28, 0, 0.22, 0.06, 0.22, C.gold);
  shoulderLB.addBevelBox(0.08, -0.18, 0, 0.18, 0.32, 0.20, 0.02, C.offWhite);
  shoulderLB.addCylinder(0.08, -0.36, 0, 0.085, 0.085, 0.22, 8, C.frameGray, 0, 'x');

  const forearmLB = new MeshBuilder();
  forearmLB.addBevelBox(0, -0.04, 0.22, 0.20, 0.20, 0.46, 0.03, C.white);
  forearmLB.addBox(0.13, -0.04, 0.24, 0.07, 0.12, 0.26, glowCol, 1.4);
  // Pointed Kite-Shaped Real-Scale Gundam Shield (tapered tip!)
  forearmLB.addFrustum(0.24, 0.04, 0.30, 0.12, 0.46, 0.12, 0.68, 0.66, C.white, 0, 0, 0.20, 0);
  forearmLB.addFrustum(0.24, -0.52, 0.30, 0.10, 0.10, 0.12, 0.46, 0.48, C.white, 0, 0, 0.20, 0);
  forearmLB.addFrustum(0.29, 0.02, 0.32, 0.07, 0.34, 0.07, 0.52, 0.56, C.red, 0, 0, 0.20, 0);
  forearmLB.addBox(0.32, 0.0, 0.33, 0.05, 0.52, 0.09, C.gold, 0, 0, 0.20, 0);
  forearmLB.addBox(0.32, 0.08, 0.33, 0.05, 0.09, 0.34, C.gold, 0, 0, 0.20, 0);

  const shoulderRB = new MeshBuilder();
  shoulderRB.addFrustum(-0.14, 0.10, 0, 0.56, 0.46, 0.28, 0.32, 0.36, C.white, 0, 0, 0, 0.20);
  shoulderRB.addBevelBox(-0.36, 0.12, 0, 0.14, 0.24, 0.38, 0.03, mainBody, 0, 0, 0, 0.25);
  shoulderRB.addBox(-0.14, 0.28, 0, 0.22, 0.06, 0.22, C.gold);
  shoulderRB.addBevelBox(-0.08, -0.18, 0, 0.18, 0.32, 0.20, 0.02, C.offWhite);
  shoulderRB.addCylinder(-0.08, -0.36, 0, 0.085, 0.085, 0.22, 8, C.frameGray, 0, 'x');

  const forearmRB = new MeshBuilder();
  forearmRB.addBevelBox(0, -0.04, 0.22, 0.20, 0.20, 0.46, 0.03, C.white);
  forearmRB.addBox(0, -0.04, 0.48, 0.14, 0.14, 0.14, C.darkMetal);

  // WEAPON: Long Sleek 2.1m High-Output Twin-Rail Beam Rifle!
  const wpnB = new MeshBuilder();
  wpnB.addBevelBox(0, -0.02, 1.02, 0.14, 0.22, 1.48, 0.03, C.gunmetal);
  wpnB.addBox(0, 0.02, 1.24, 0.16, 0.08, 0.68, C.silver);
  wpnB.addBox(0, 0.01, 1.38, 0.17, 0.04, 0.52, glowCol, 1.3);
  wpnB.addCylinder(0, -0.01, 1.92, 0.048, 0.06, 0.46, 8, C.darkMetal, 0, 'z');
  wpnB.addBox(0, 0.15, 0.88, 0.10, 0.12, 0.34, C.gold, 0.45);
  wpnB.addBox(0, 0.15, 1.06, 0.08, 0.08, 0.04, glowCol, 1.8);

  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.20, 0.048, 0.048, 0.38, 6, C.white, 0, 'z');
  saberB.addCylinder(0, 0, 1.85, 0.11, 0.02, 3.10, 8, C.pinkSaber, 2.4, 'z');
  saberB.addCylinder(0, 0, 1.78, 0.05, 0.012, 2.92, 6, C.saberCore, 3.0, 'z');

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(), thighR: buildThigh(),
    shinL: buildShin(1), shinR: buildShin(-1),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: buildWing(1), wingR: buildWing(-1),
    shoulderL: shoulderLB.upload(gl), forearmL: forearmLB.upload(gl),
    shoulderR: shoulderRB.upload(gl), forearmR: forearmRB.upload(gl),
    weapon: wpnB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol,
    thrusterKind: isAlly ? 'amber' : 'cyan',
  };
}

// ─── 3. REAL-SCALE ZEON / DOM SNIPER / SAZABI-STYLE CRIMSON ACE ─────────────
function buildEnemyArchetype(gl, variant = 'zaku') {
  const isBoss = variant === 'boss';
  const isSniper = variant === 'sniper';
  const mainCol = isBoss ? C.crimson : isSniper ? C.purple : C.olive;
  const darkCol = isBoss ? C.darkRed : isSniper ? C.darkPurple : C.darkOlive;
  const trimCol = isBoss ? C.gold : C.steel;
  const eyeCol = isBoss ? C.eyeGreen : C.eyePink;
  const glowCol = isBoss ? C.amberGlow : [1.0, 0.45, 0.22];

  // Armored Zeon waist & flared tactical skirt
  const lowerB = new MeshBuilder();
  lowerB.addBevelBox(0, 0.02, 0, 0.68, 0.22, 0.48, 0.04, darkCol);
  lowerB.addFrustum(0, -0.14, 0.24, 0.66, 0.14, 0.56, 0.12, 0.38, mainCol, 0, -0.18, 0, 0);
  lowerB.addFrustum(0, -0.14, -0.24, 0.68, 0.16, 0.58, 0.12, 0.40, mainCol, 0, 0.18, 0, 0);
  lowerB.addCylinder(-0.34, 0.12, 0, 0.065, 0.065, 0.42, 6, trimCol, 0, 'z');
  lowerB.addCylinder(0.34, 0.12, 0, 0.065, 0.065, 0.42, 6, trimCol, 0, 'z');

  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addFrustum(0, -0.30, 0, 0.26, 0.28, 0.32, 0.32, 0.58, darkCol);
    b.addCylinder(0, -0.60, 0, 0.11, 0.11, 0.28, 8, C.darkMetal, 0, 'x');
    return b.upload(gl);
  };
  const buildShin = (side) => {
    const b = new MeshBuilder();
    b.addFrustum(0, 0.06, 0.18, 0.22, 0.14, 0.12, 0.08, 0.32, isBoss ? C.gold : mainCol, 0, -0.16, 0, 0);
    // Iconic heavy flared Sinanju / Dom hover leg bell!
    b.addFrustum(0, -0.36, -0.02, isSniper ? 0.54 : 0.46, isSniper ? 0.56 : 0.48, 0.28, 0.30, 0.66, mainCol);
    b.addCylinder(side * 0.22, -0.46, -0.12, 0.05, 0.08, 0.12, 6, glowCol, 1.5, 'y');
    b.addFrustum(0, -0.75, 0.08, 0.44, 0.58, 0.34, 0.42, 0.18, C.darkMetal);
    return b.upload(gl);
  };

  // Broad Armored Zeon / Sazabi Torso
  const torsoB = new MeshBuilder();
  torsoB.addCylinder(0, 0.24, 0, 0.22, 0.26, 0.26, 8, darkCol, 0, 'y');
  torsoB.addFrustum(0, 0.60, 0, 0.68, 0.50, 1.06, 0.64, 0.58, mainCol);
  torsoB.addBevelBox(0, 0.60, 0.30, 0.34, 0.44, 0.18, 0.04, darkCol);
  if (isBoss) {
    torsoB.addBox(0, 0.56, 0.39, 0.18, 0.16, 0.06, C.gold, 1.5);
    torsoB.addBox(-0.34, 0.70, 0.30, 0.24, 0.07, 0.08, C.gold);
    torsoB.addBox(0.34, 0.70, 0.30, 0.24, 0.07, 0.08, C.gold);
  }

  // Sleek Real-Scale Zeon Mono-Eye / Sazabi Commander Head!
  const headB = new MeshBuilder();
  const hy = 1.14;
  headB.addCylinder(0, 0.94, 0, 0.12, 0.13, 0.16, 6, C.darkMetal, 0, 'y');
  headB.addCylinder(0, hy, 0, 0.28, 0.22, 0.38, 12, mainCol, 0, 'y');
  headB.addCylinder(0, hy + 0.21, 0, 0.22, 0.12, 0.10, 12, mainCol, 0, 'y');
  headB.addCylinder(0, hy + 0.02, 0.02, 0.27, 0.27, 0.12, 12, C.visor, 0, 'y');
  headB.addBox(0, hy + 0.02, 0.29, 0.12, 0.09, 0.06, eyeCol, 2.2);
  headB.addBevelBox(0, hy - 0.11, 0.26, 0.18, 0.14, 0.16, 0.02, darkCol);
  headB.addCylinder(0, hy - 0.11, 0.06, 0.28, 0.28, 0.07, 10, trimCol, 0, 'y');
  if (isBoss) {
    headB.addBox(0, hy + 0.30, 0.22, 0.09, 0.36, 0.18, C.gold, 0.3, -0.35, 0, 0);
    headB.addBox(-0.24, hy + 0.36, 0.16, 0.48, 0.07, 0.06, C.gold, 0.3, 0, 0.24, -0.58);
    headB.addBox(0.24, hy + 0.36, 0.16, 0.48, 0.07, 0.06, C.gold, 0.3, 0, -0.24, 0.58);
  }

  // Backpack + Swept Binders / Missile Pods
  const bpB = new MeshBuilder();
  bpB.addBevelBox(0, 0.64, -0.40, 0.74, 0.52, 0.34, 0.04, C.gunmetal);
  bpB.addCylinder(-0.22, 0.36, -0.56, 0.10, 0.15, 0.24, 8, glowCol, 1.5, 'y');
  bpB.addCylinder(0.22, 0.36, -0.56, 0.10, 0.15, 0.24, 8, glowCol, 1.5, 'y');

  const buildWing = (side) => {
    const b = new MeshBuilder();
    if (isBoss) {
      b.addFrustum(side * 0.96, 0.40, -0.32, 1.68, 0.26, 1.05, 0.14, 0.46, C.crimson, 0, 0.16, -side * 0.38, side * 0.28);
      b.addBox(side * 1.00, 0.40, -0.24, 1.24, 0.08, 0.10, C.gold, 0.8, 0.16, -side * 0.38, side * 0.28);
      b.addFrustum(side * 0.72, -0.22, -0.26, 1.22, 0.18, 0.78, 0.12, 0.28, C.darkRed, 0, -0.14, -side * 0.28, -side * 0.24);
    } else if (isSniper) {
      b.addBevelBox(side * 0.44, 0.22, -0.20, 0.68, 0.26, 0.38, 0.03, darkCol);
      b.addBox(side * 0.50, 0.22, -0.38, 0.22, 0.14, 0.12, C.eyePink, 1.4);
    } else {
      b.addBevelBox(side * 0.32, 0.24, -0.14, 0.38, 0.32, 0.38, 0.03, C.olive);
      b.addBox(side * 0.32, 0.28, 0.06, 0.24, 0.16, 0.06, C.red, 0.5);
    }
    return b.upload(gl);
  };

  // Left Spiked Pauldron Arm + Right Heavy Shield Shoulder Arm
  const shoulderLB = new MeshBuilder();
  shoulderLB.addCylinder(0.14, 0.08, 0, 0.34, 0.28, 0.46, 10, mainCol, 0, 'x');
  shoulderLB.addCylinder(0.46, 0.14, 0, 0.085, 0.01, 0.36, 6, trimCol, 0, 'x');
  shoulderLB.addCylinder(0.38, 0.16, 0.22, 0.065, 0.01, 0.28, 6, trimCol, 0, 'x');
  shoulderLB.addCylinder(0.38, 0.16, -0.22, 0.065, 0.01, 0.28, 6, trimCol, 0, 'x');
  shoulderLB.addBevelBox(0.08, -0.18, 0, 0.20, 0.32, 0.22, 0.02, darkCol);

  const forearmLB = new MeshBuilder();
  forearmLB.addBevelBox(0, -0.04, 0.20, 0.22, 0.22, 0.44, 0.03, darkCol);
  if (isBoss) {
    forearmLB.addFrustum(0.26, 0.0, 0.28, 0.14, 0.54, 0.14, 0.74, 0.78, C.crimson, 0, 0, 0.18, 0);
    forearmLB.addFrustum(0.26, -0.58, 0.28, 0.10, 0.12, 0.14, 0.54, 0.44, C.crimson, 0, 0, 0.18, 0);
    forearmLB.addBox(0.34, -0.04, 0.30, 0.06, 0.76, 0.16, C.gold, 0.4, 0, 0.18, 0);
  } else {
    forearmLB.addBevelBox(0.20, -0.04, 0.22, 0.10, 0.62, 0.46, 0.02, mainCol, 0, 0, 0.12, 0);
  }

  const shoulderRB = new MeshBuilder();
  shoulderRB.addBevelBox(-0.22, 0.06, 0, 0.22, 0.66, 0.54, 0.04, mainCol);
  shoulderRB.addBevelBox(-0.08, -0.18, 0, 0.20, 0.32, 0.22, 0.02, darkCol);

  const forearmRB = new MeshBuilder();
  forearmRB.addBevelBox(0, -0.04, 0.20, 0.22, 0.22, 0.44, 0.03, darkCol);

  // WEAPONS (Real-scale sleek long cannons!)
  const wpnB = new MeshBuilder();
  if (isSniper) {
    wpnB.addBevelBox(0, -0.02, 1.45, 0.16, 0.22, 2.55, 0.03, C.gunmetal);
    wpnB.addBox(0, 0.14, 1.10, 0.10, 0.10, 0.48, C.eyePink, 1.6);
    wpnB.addCylinder(0, -0.02, 2.86, 0.055, 0.075, 0.42, 8, C.darkMetal, 0, 'z');
  } else if (isBoss) {
    wpnB.addBevelBox(0, -0.02, 1.18, 0.26, 0.28, 1.78, 0.04, C.darkMetal);
    wpnB.addBox(0, -0.02, 2.08, 0.18, 0.16, 0.28, C.amberGlow, 1.6);
  } else {
    wpnB.addBevelBox(0, -0.02, 0.96, 0.14, 0.20, 1.38, 0.03, C.gunmetal);
    wpnB.addCylinder(0, 0.12, 0.88, 0.18, 0.18, 0.12, 8, C.darkMetal, 0, 'y');
  }

  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.24, 0.055, 0.055, 0.44, 6, C.darkMetal, 0, 'z');
  saberB.addBox(0, 0, 1.75, 0.09, 0.52, 2.65, [1.0, 0.42, 0.12], 2.2);

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(), thighR: buildThigh(),
    shinL: buildShin(1), shinR: buildShin(-1),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: buildWing(1), wingR: buildWing(-1),
    shoulderL: shoulderLB.upload(gl), forearmL: forearmLB.upload(gl),
    shoulderR: shoulderRB.upload(gl), forearmR: forearmRB.upload(gl),
    weapon: wpnB.upload(gl),
    saberBlade: saberB.upload(gl),
    glowCol,
    thrusterKind: 'red',
  };
}

// ─── 4. REAL-SCALE WEARABLE `MA-09 ECLIPSE` OVERLORD ARMOR PARTS ─────────────
function buildWearableMAArchetype(gl) {
  const lowerB = new MeshBuilder();
  lowerB.addBevelBox(0, 0.04, 0, 0.78, 0.26, 0.56, 0.05, C.maHull);
  lowerB.addFrustum(0, -0.16, 0.28, 0.74, 0.16, 0.62, 0.14, 0.44, C.maCrimson, 0, -0.20, 0, 0);
  lowerB.addBox(0, -0.16, 0.36, 0.46, 0.08, 0.05, C.maTrim, 0.45, -0.20, 0, 0);

  const buildThigh = () => {
    const b = new MeshBuilder();
    b.addFrustum(0, -0.30, 0, 0.28, 0.32, 0.36, 0.36, 0.60, C.maHull);
    return b.upload(gl);
  };
  const buildShin = () => {
    const b = new MeshBuilder();
    b.addFrustum(0, 0.08, 0.20, 0.24, 0.16, 0.10, 0.08, 0.38, C.maTrim, 0.2, -0.22, 0, 0);
    b.addFrustum(0, -0.36, 0, 0.44, 0.48, 0.30, 0.32, 0.68, C.maCrimson);
    b.addCylinder(0, -0.52, -0.14, 0.12, 0.18, 0.20, 8, C.redGlow, 2.0, 'y');
    b.addFrustum(0, -0.76, 0.18, 0.38, 0.72, 0.22, 0.30, 0.20, C.darkMetal);
    return b.upload(gl);
  };

  const torsoB = new MeshBuilder();
  torsoB.addCylinder(0, 0.24, 0, 0.22, 0.28, 0.28, 8, C.maHull, 0, 'y');
  torsoB.addFrustum(0, 0.62, 0, 0.74, 0.56, 1.14, 0.70, 0.62, C.maCrimson);
  torsoB.addBox(0, 0.64, 0.38, 0.26, 0.24, 0.09, C.amberGlow, 2.2);

  // Sleek Menacing Eclipse Valkyrie Tri-Eye Crown!
  const headB = new MeshBuilder();
  const hy = 1.16;
  headB.addCylinder(0, 0.95, 0, 0.12, 0.13, 0.16, 6, C.darkMetal, 0, 'y');
  headB.addFrustum(0, hy, 0, 0.50, 0.54, 0.34, 0.42, 0.42, C.maCrimson);
  headB.addBox(0, hy + 0.02, 0.26, 0.44, 0.14, 0.08, C.visor);
  headB.addBox(0, hy + 0.02, 0.31, 0.16, 0.08, 0.05, C.redGlow, 2.5);
  headB.addBox(-0.16, hy + 0.02, 0.29, 0.09, 0.06, 0.04, C.amberGlow, 2.1);
  headB.addBox(0.16, hy + 0.02, 0.29, 0.09, 0.06, 0.04, C.amberGlow, 2.1);
  // Sweeping Golden Valkyrie Crown Antlers!
  headB.addBox(-0.36, hy + 0.34, 0.18, 0.78, 0.08, 0.07, C.maTrim, 0.45, 0, 0.32, -0.52);
  headB.addBox(0.36, hy + 0.34, 0.18, 0.78, 0.08, 0.07, C.maTrim, 0.45, 0, -0.32, 0.52);

  // Over-the-Shoulder Armored-Core Style Twin MA Wing Beam Cannon Pods!
  const bpB = new MeshBuilder();
  bpB.addBevelBox(0, 0.64, -0.42, 0.88, 0.58, 0.42, 0.05, C.maHull);
  bpB.addCylinder(-0.24, 0.34, -0.62, 0.12, 0.18, 0.28, 8, C.amberGlow, 1.9, 'y');
  bpB.addCylinder(0.24, 0.34, -0.62, 0.12, 0.18, 0.28, 8, C.amberGlow, 1.9, 'y');

  const buildWing = (side) => {
    const b = new MeshBuilder();
    // Forward-projecting Twin Shoulder Mega-Beam Pods + Swept Crimson Aero-Blades!
    b.addBevelBox(side * 0.76, 0.38, 0.08, 0.62, 0.44, 1.65, 0.05, C.maCrimson);
    b.addBox(side * 0.76, 0.62, 0.08, 0.24, 0.09, 1.20, C.amberGlow, 2.1);
    b.addCylinder(side * 0.64, 0.34, 1.20, 0.09, 0.11, 0.85, 8, C.darkMetal, 0, 'z');
    b.addCylinder(side * 0.88, 0.34, 1.20, 0.09, 0.11, 0.85, 8, C.darkMetal, 0, 'z');
    b.addCylinder(side * 0.64, 0.34, 1.64, 0.075, 0.075, 0.10, 8, C.redGlow, 2.4, 'z');
    b.addCylinder(side * 0.88, 0.34, 1.64, 0.075, 0.075, 0.10, 8, C.redGlow, 2.4, 'z');
    // Rear swept crimson stabilizer fin
    b.addFrustum(side * 1.15, 0.22, -0.58, 1.45, 0.14, 0.85, 0.08, 0.26, C.maHull, 0, 0.15, -side * 0.45, side * 0.28);
    return b.upload(gl);
  };

  // MA Repulsor Claw Arms
  const buildMAShoulder = (side) => {
    const b = new MeshBuilder();
    b.addFrustum(side * 0.18, 0.12, 0, 0.64, 0.54, 0.30, 0.36, 0.44, C.maCrimson, 0, 0, 0, -side * 0.24);
    b.addBox(side * 0.40, 0.14, 0, 0.12, 0.22, 0.38, C.maTrim, 0.4, 0, 0, -side * 0.24);
    b.addBevelBox(side * 0.08, -0.18, 0, 0.22, 0.32, 0.24, 0.03, C.maHull);
    return b.upload(gl);
  };

  const faLB = new MeshBuilder();
  faLB.addBevelBox(0, -0.04, 0.22, 0.24, 0.24, 0.48, 0.03, C.maHull);
  faLB.addFrustum(0.28, 0.0, 0.30, 0.16, 0.58, 0.16, 0.78, 0.88, C.maCrimson, 0, 0, 0.20, 0);
  faLB.addFrustum(0.28, -0.66, 0.30, 0.10, 0.12, 0.16, 0.58, 0.50, C.maCrimson, 0, 0, 0.20, 0);
  faLB.addBox(0.36, -0.04, 0.32, 0.07, 0.84, 0.20, C.amberGlow, 1.7, 0, 0.20, 0);

  const faRB = new MeshBuilder();
  faRB.addBevelBox(0, -0.04, 0.22, 0.24, 0.24, 0.48, 0.03, C.maHull);

  // MA Eclipse Siege Mega-Particle Cannon!
  const wpnB = new MeshBuilder();
  wpnB.addBevelBox(0, -0.02, 1.24, 0.32, 0.34, 2.02, 0.05, C.maHull);
  wpnB.addBox(0, 0.16, 1.24, 0.20, 0.09, 1.48, C.maTrim, 0.5);
  wpnB.addCylinder(0, -0.02, 2.38, 0.20, 0.16, 0.52, 8, C.darkMetal, 0, 'z');
  wpnB.addCylinder(0, -0.02, 2.66, 0.14, 0.14, 0.16, 8, C.amberGlow, 2.7, 'z');

  const saberB = new MeshBuilder();
  saberB.addCylinder(0, 0, 0.24, 0.07, 0.07, 0.44, 6, C.maHull, 0, 'z');
  saberB.addCylinder(0, 0, 2.15, 0.18, 0.03, 3.65, 8, [1.0, 0.38, 0.12], 2.7, 'z');
  saberB.addCylinder(0, 0, 2.08, 0.09, 0.015, 3.45, 6, [1.0, 0.95, 0.72], 3.2, 'z');

  return {
    lower: lowerB.upload(gl),
    thighL: buildThigh(), thighR: buildThigh(),
    shinL: buildShin(), shinR: buildShin(),
    torso: torsoB.upload(gl),
    head: headB.upload(gl),
    backpack: bpB.upload(gl),
    wingL: buildWing(1), wingR: buildWing(-1),
    shoulderL: buildMAShoulder(1), forearmL: faLB.upload(gl),
    shoulderR: buildMAShoulder(-1), forearmR: faRB.upload(gl),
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
  const rad = 1.65, segs = 6, center = [0, 0, 0.08], innerR = rad * 0.72;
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
    [
      { x: -1.5, z: -1.5, rx: 4.8, rz: 3.4, h: 3.2, seed: 1.3 },
      { x: 3.8, z: -3.2, rx: 5.2, rz: 3.8, h: 4.5, seed: 2.7 },
      { x: 8.6, z: 0.2, rx: 4.0, rz: 3.3, h: 2.9, seed: 4.1 },
      { x: -6.8, z: 0.6, rx: 3.4, rz: 2.8, h: 2.1, seed: 5.9 },
      { x: -24.5, z: 9.5, rx: 2.9, rz: 2.4, h: 2.0, seed: 7.3 },
      { x: 25.0, z: -10.5, rx: 3.2, rz: 2.6, h: 2.4, seed: 9.1 },
    ],
    [
      { x: -10, z: -11, rx: 4.4, rz: 3.8, h: 4.2, seed: 3.1 },
      { x: 10, z: -12, rx: 4.6, rz: 3.6, h: 4.4, seed: 6.4 },
      { x: -10, z: 11, rx: 4.2, rz: 3.4, h: 3.4, seed: 8.2 },
      { x: 11, z: 10, rx: 4.0, rz: 3.5, h: 3.8, seed: 10.7 },
      { x: 0, z: -20, rx: 3.8, rz: 2.8, h: 2.8, seed: 12.1 },
    ],
    [
      { x: -14, z: 0, rx: 4.0, rz: 4.8, h: 3.5, seed: 1.9 },
      { x: 14, z: 0, rx: 4.0, rz: 4.8, h: 3.5, seed: 4.5 },
      { x: 0, z: -13, rx: 5.4, rz: 3.2, h: 3.8, seed: 7.1 },
      { x: 0, z: 13, rx: 5.4, rz: 3.2, h: 3.0, seed: 9.8 },
    ],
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

// ─── HANDHELD 3D TACTICAL FIREARMS (Grip centered at local (0,0,0), barrel straight along +Z!) ───
function buildHandheldRifleMesh(gl) {
  const b = new MeshBuilder();
  const gun = [0.13, 0.16, 0.20];
  const dark = [0.06, 0.08, 0.10];
  const trim = [0.34, 0.39, 0.46];
  const optic = [0.22, 0.92, 1.0];
  const muzzle = [1.0, 0.72, 0.25];
  // Pistol grip centered right inside mech's fist (0,0,0)
  b.addBevelBox(0, -0.02, -0.02, 0.14, 0.36, 0.18, 0.03, dark, 0, 0.16, 0, 0);
  // Buttstock extending behind forearm
  b.addBevelBox(0, 0.18, -0.46, 0.18, 0.24, 0.56, 0.04, gun);
  // Chamfered upper receiver & side rails
  b.addBevelBox(0, 0.22, 0.28, 0.24, 0.28, 1.05, 0.05, gun);
  b.addBox(0, 0.26, 0.32, 0.27, 0.08, 0.85, trim);
  // Angled rifle magazine
  b.addBevelBox(0, -0.06, 0.56, 0.13, 0.38, 0.22, 0.02, dark, 0, -0.22, 0, 0);
  // Tactical holographic scope on top rail
  b.addBevelBox(0, 0.44, 0.20, 0.14, 0.16, 0.46, 0.03, dark);
  b.addBox(0, 0.44, 0.44, 0.10, 0.10, 0.04, optic, 2.2);
  // Ventilated barrel shroud + heavy rifled barrel + muzzle brake (exact tip at y=0.22, z=2.05!)
  b.addBevelBox(0, 0.22, 1.12, 0.19, 0.20, 0.78, 0.04, dark);
  b.addCylinder(0, 0.22, 1.72, 0.065, 0.060, 0.62, 8, trim, 0, 'z');
  b.addCylinder(0, 0.22, 2.02, 0.095, 0.085, 0.16, 8, dark, 0, 'z');
  b.addBox(0, 0.22, 2.06, 0.07, 0.07, 0.04, muzzle, 1.4);
  return b.upload(gl);
}

function buildHandheldBazookaMesh(gl) {
  const b = new MeshBuilder();
  const hull = [0.16, 0.19, 0.22];
  const dark = [0.06, 0.07, 0.09];
  const armor = [0.28, 0.22, 0.16];
  const glow = [1.0, 0.48, 0.14];
  // Grip at (0,0,0)
  b.addBevelBox(0, -0.02, 0, 0.16, 0.36, 0.20, 0.03, dark, 0, 0.14, 0, 0);
  // Massive rear exhaust tube & breech over shoulder
  b.addCylinder(0, 0.28, -0.78, 0.24, 0.20, 1.15, 10, dark, 0, 'z');
  b.addCylinder(0, 0.28, -1.36, 0.28, 0.22, 0.22, 10, hull, 0, 'z');
  // Main armored cannon breech + twin side orange thermal cooling coils
  b.addBevelBox(0, 0.28, 0.36, 0.44, 0.44, 1.35, 0.07, hull);
  b.addBevelBox(0, 0.30, 0.45, 0.48, 0.16, 0.85, 0.03, armor);
  b.addBox(-0.24, 0.28, 0.45, 0.04, 0.10, 0.72, glow, 1.8);
  b.addBox(0.24, 0.28, 0.45, 0.04, 0.10, 0.72, glow, 1.8);
  // Heavy thick artillery barrel + flared muzzle brake (exact tip at y=0.28, z=2.45!)
  b.addCylinder(0, 0.28, 1.62, 0.17, 0.15, 1.35, 10, dark, 0, 'z');
  b.addBevelBox(0, 0.28, 2.34, 0.34, 0.34, 0.28, 0.05, hull);
  b.addCylinder(0, 0.28, 2.44, 0.13, 0.13, 0.08, 8, glow, 1.5, 'z');
  return b.upload(gl);
}

// Rear halberd shaft extension for crimson-mecha.glb (whose authored GLB shaft ends at the palm!)
function buildHalberdTailMesh(gl) {
  const b = new MeshBuilder();
  b.addCylinder(0, 0, -0.52, 0.055, 0.055, 1.05, 8, [0.42, 0.08, 0.12], 0, 'z');
  b.addCylinder(0, 0, -1.08, 0.085, 0.03, 0.22, 8, [0.85, 0.65, 0.18], 0.2, 'z');
  return b.upload(gl);
}

// Jagged 3D Armor Shard Mesh for high-impact ballistic / melee armor plate debris!
function buildArmorShardMesh(gl) {
  const b = new MeshBuilder();
  const base = [0.92, 0.93, 0.95];
  const inner = [0.18, 0.20, 0.24];
  b.addBevelBox(0, 0, 0, 0.36, 0.08, 0.52, 0.025, base, 0, 0.14, 0.18, -0.12);
  b.addBox(0.06, -0.04, -0.05, 0.22, 0.05, 0.26, inner);
  return b.upload(gl);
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
    mechRifle: buildHandheldRifleMesh(gl),
    mechBazooka: buildHandheldBazookaMesh(gl),
    halberdTail: buildHalberdTailMesh(gl),
    armorShard: buildArmorShardMesh(gl),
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
