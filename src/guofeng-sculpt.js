// Sculpted Hard-Surface & Translucent Crystal 3D Geometry Builder for Guofeng Mecha Comparison Showcase
// Zero boxy cubes! Uses lofted curved armor shells, faceted diamond feather blades, 3D spline tubes (phoenix tails & pheasant plumes),
// and dual material buckets: electroplated metallic lacquer (`solid`) + glittering translucent crystal (`crystal`)!

export class SculptBuilder {
  constructor() {
    this.solid = [];   // interleaved 10 floats: px,py,pz, nx,ny,nz, r,g,b, emissive
    this.crystal = []; // interleaved 10 floats: px,py,pz, nx,ny,nz, r,g,b, emissive
  }

  _buf(isCrystal) {
    return isCrystal ? this.crystal : this.solid;
  }

  pushTri(p0, p1, p2, c0, c1, c2, em = 0, isCrystal = false) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const dst = this._buf(isCrystal);
    dst.push(
      p0[0], p0[1], p0[2], nx, ny, nz, c0[0], c0[1], c0[2], em,
      p1[0], p1[1], p1[2], nx, ny, nz, c1[0], c1[1], c1[2], em,
      p2[0], p2[1], p2[2], nx, ny, nz, c2[0], c2[1], c2[2], em
    );
  }

  pushQuad(p0, p1, p2, p3, c0, c1, c2, c3, em = 0, isCrystal = false) {
    this.pushTri(p0, p1, p2, c0, c1, c2, em, isCrystal);
    this.pushTri(p0, p2, p3, c0, c2, c3, em, isCrystal);
  }

  // Smooth lofted multi-ring sculpted armor shell (curved greaves, contoured chest, sculpted helmet, organic thighs!)
  // rings: array of { y, rx, rz, ox, oz, col } along local Y, optionally rotated around center
  addLoft(cx, cy, cz, rings, segs = 12, em = 0, isCrystal = false, rotX = 0, rotY = 0, rotZ = 0) {
    const cxR = Math.cos(rotX), sxR = Math.sin(rotX);
    const cyR = Math.cos(rotY), syR = Math.sin(rotY);
    const czR = Math.cos(rotZ), szR = Math.sin(rotZ);
    const xf = (x, y, z) => {
      const x1 = x * czR - y * szR, y1 = x * szR + y * czR, z1 = z;
      const y2 = y1 * cxR - z1 * sxR, z2 = y1 * sxR + z1 * cxR, x2 = x1;
      const x3 = x2 * cyR + z2 * syR, z3 = -x2 * syR + z2 * cyR, y3 = y2;
      return [x3 + cx, y3 + cy, z3 + cz];
    };

    const ringPts = rings.map((r) => {
      const pts = [];
      const ox = r.ox || 0, oz = r.oz || 0;
      const pinch = r.pinchZ || 0; // sharp front ridge prow!
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const ridge = sa > 0 ? Math.pow(sa, 3) * pinch : 0;
        pts.push(xf(ox + ca * r.rx, r.y, oz + sa * r.rz + ridge));
      }
      return { pts, col: r.col, center: xf(ox, r.y, oz) };
    });

    for (let t = 0; t < ringPts.length - 1; t++) {
      const r0 = ringPts[t], r1 = ringPts[t + 1];
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        this.pushQuad(r0.pts[ni], r0.pts[i], r1.pts[i], r1.pts[ni], r0.col, r0.col, r1.col, r1.col, em, isCrystal);
      }
    }
    // Cap bottom & top (outward normals)
    const first = ringPts[0], last = ringPts[ringPts.length - 1];
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      this.pushTri(first.center, first.pts[i], first.pts[ni], first.col, first.col, first.col, em, isCrystal);
      this.pushTri(last.center, last.pts[ni], last.pts[i], last.col, last.col, last.col, em, isCrystal);
    }
  }

  // Razor-sharp faceted diamond blade / spike / crystal wing feather / crown horn!
  // Extends from pBase to pTip with mid-ridge thickness (wSide along side axis, wThick perpendicular)
  addFacetBlade(pBase, pTip, sideHint, midFrac, wSide, wThick, colBase, colMid, colTip, em = 0, isCrystal = false) {
    const dx = pTip[0] - pBase[0], dy = pTip[1] - pBase[1], dz = pTip[2] - pBase[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const fx = dx / len, fy = dy / len, fz = dz / len;
    // Construct orthonormal basis (right = side, up = thick)
    let sx = sideHint[0], sy = sideHint[1], sz = sideHint[2];
    // Gram-Schmidt orthogonalize sideHint against forward
    const dot = sx * fx + sy * fy + sz * fz;
    sx -= fx * dot; sy -= fy * dot; sz -= fz * dot;
    let sl = Math.hypot(sx, sy, sz);
    if (sl < 1e-4) { sx = 1; sy = 0; sz = 0; sl = 1; }
    sx /= sl; sy /= sl; sz /= sl;
    // up = forward x side
    const ux = fy * sz - fz * sy;
    const uy = fz * sx - fx * sz;
    const uz = fx * sy - fy * sx;

    const mx = pBase[0] + dx * midFrac, my = pBase[1] + dy * midFrac, mz = pBase[2] + dz * midFrac;
    const pR = [mx + sx * wSide, my + sy * wSide, mz + sz * wSide];
    const pL = [mx - sx * wSide, my - sy * wSide, mz - sz * wSide];
    const pU = [mx + ux * wThick, my + uy * wThick, mz + uz * wThick];
    const pD = [mx - ux * wThick, my - uy * wThick, mz - uz * wThick];

    // 4 base-to-mid facets + 4 mid-to-tip facets (8 razor-sharp diamond faces!)
    const ring = [pR, pU, pL, pD];
    for (let i = 0; i < 4; i++) {
      const ni = (i + 1) % 4;
      this.pushTri(pBase, ring[ni], ring[i], colBase, colMid, colMid, em, isCrystal);
      this.pushTri(pTip, ring[i], ring[ni], colTip, colMid, colMid, em, isCrystal);
    }
  }

  // Smooth multi-segment curved 3D spline tube (for articulated Phoenix Whip-Tails & Pheasant Plumes!)
  addSplineTube(points, radii, segs, colA, colB, em = 0, isCrystal = false, addBarbs = false, barbCol = null) {
    const rings = [];
    for (let k = 0; k < points.length; k++) {
      const p = points[k];
      const prev = points[Math.max(0, k - 1)];
      const next = points[Math.min(points.length - 1, k + 1)];
      let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      // Reference up vector
      let ux = 0, uy = 1, uz = 0;
      if (Math.abs(ty) > 0.92) { ux = 0; uy = 0; uz = 1; }
      let rx = uy * tz - uz * ty, ry = uz * tx - ux * tz, rz = ux * ty - uy * tx;
      const rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl; ry /= rl; rz /= rl;
      ux = ty * rz - tz * ry; uy = tz * rx - tx * rz; uz = tx * ry - ty * rx;

      const rad = radii[k];
      const frac = k / Math.max(1, points.length - 1);
      const col = [
        colA[0] + (colB[0] - colA[0]) * frac,
        colA[1] + (colB[1] - colA[1]) * frac,
        colA[2] + (colB[2] - colA[2]) * frac,
      ];
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const c = Math.cos(a) * rad, s = Math.sin(a) * rad;
        ring.push([p[0] + rx * c + ux * s, p[1] + ry * c + uy * s, p[2] + rz * c + uz * s]);
      }
      rings.push({ ring, col, p, rx, ry, rz, ux, uy, uz, tx, ty, tz, rad });

      // Articulated feather barbs along pheasant-tail plumes (`雉鸡翎`)!
      if (addBarbs && k > 0 && k < points.length - 1) {
        const bCol = barbCol || col;
        const bLen = rad * 5.2;
        for (const sgn of [-1, 1]) {
          const tip = [
            p[0] + rx * sgn * bLen * 0.72 + tx * bLen * 0.65 + ux * bLen * 0.25,
            p[1] + ry * sgn * bLen * 0.72 + ty * bLen * 0.65 + uy * bLen * 0.25,
            p[2] + rz * sgn * bLen * 0.72 + tz * bLen * 0.65 + uz * bLen * 0.25,
          ];
          this.addFacetBlade(p, tip, [ux, uy, uz], 0.35, rad * 0.85, rad * 0.38, col, bCol, bCol, em, isCrystal);
        }
      }
    }
    for (let k = 0; k < rings.length - 1; k++) {
      const r0 = rings[k], r1 = rings[k + 1];
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        this.pushQuad(r0.ring[i], r0.ring[ni], r1.ring[ni], r1.ring[i], r0.col, r0.col, r1.col, r1.col, em, isCrystal);
      }
    }
    if (rings.length >= 2) {
      const first = rings[0], last = rings[rings.length - 1];
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        this.pushTri(first.p, first.ring[ni], first.ring[i], first.col, first.col, first.col, em, isCrystal);
        this.pushTri(last.p, last.ring[i], last.ring[ni], last.col, last.col, last.col, em, isCrystal);
      }
    }
  }

  uploadBucket(gl, arr) {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const data = new Float32Array(arr);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 10 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    gl.bindVertexArray(null);
    return { vao, vbo, count: data.length / 10 };
  }

  upload(gl) {
    return {
      solid: this.uploadBucket(gl, this.solid),
      crystal: this.uploadBucket(gl, this.crystal),
    };
  }

  // Sculpted sharp beveled armor plate (6-facet chamfered mecha panel — zero boxy edges!)
  addBevelPlate(cx, cy, cz, rx, ry, rz, colFront, colSide, colBack, rotX = 0, rotY = 0, rotZ = 0, em = 0, isCrystal = false) {
    this.addLoft(cx, cy, cz, [
      { y: -ry, rx: rx * 0.58, rz: rz * 0.55, col: colBack },
      { y: -ry * 0.35, rx: rx, rz: rz, pinchZ: rz * 0.38, col: colSide },
      { y: ry * 0.35, rx: rx * 0.96, rz: rz * 0.96, pinchZ: rz * 0.42, col: colFront },
      { y: ry, rx: rx * 0.55, rz: rz * 0.52, col: colFront },
    ], 6, em, isCrystal, rotX, rotY, rotZ);
  }
}

// Catmull-Rom spline subdivision for silky-smooth curved tails & pheasant plumes!
function smoothSpline(pts, radii, sub = 3) {
  const outP = [], outR = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const r1 = radii[i], r2 = radii[i + 1];
    const steps = i === n - 2 ? sub : sub - 1;
    for (let s = 0; s <= steps; s++) {
      const t = s / sub;
      const t2 = t * t, t3 = t2 * t;
      const interp = (a, b, c, d) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      outP.push([
        interp(p0[0], p1[0], p2[0], p3[0]),
        interp(p0[1], p1[1], p2[1], p3[1]),
        interp(p0[2], p1[2], p2[2], p3[2]),
      ]);
      outR.push(r1 + (r2 - r1) * t);
    }
  }
  return { pts: outP, rads: outR };
}

// ─── HELPER: MIRRORED SYMMETRY BUILDER ───────────────────────────────────────
function mirror(side, fn) {
  fn(1);
  fn(-1);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PLAN A: MNP-XH02CE 天速星·玉罗刹·曹仁（星辰色精制版 · 6.5头身旗舰真实比例）
// ═══════════════════════════════════════════════════════════════════════════════
export function buildPlanA_CaoRen(gl) {
  const b = new SculptBuilder();

  const P = {
    amber: [0.96, 0.56, 0.14],
    amberHi: [1.0, 0.72, 0.26],
    amberDeep: [0.76, 0.34, 0.08],
    iceBlue: [0.64, 0.78, 0.88],
    silver: [0.76, 0.82, 0.88],
    white: [0.94, 0.96, 1.0],
    gunmetal: [0.18, 0.21, 0.27],
    obsidian: [0.09, 0.10, 0.14],
    crimson: [0.88, 0.14, 0.18],
    royalBlue: [0.12, 0.26, 0.78],
    gold: [1.0, 0.82, 0.22],
    cyanGlow: [0.25, 0.96, 1.0],
    // Star-color translucent crystal gradient (deep blue -> electric violet -> neon magenta-pink!)
    starBlue: [0.22, 0.32, 1.0],
    starViolet: [0.64, 0.22, 1.0],
    starMagenta: [1.0, 0.26, 0.72],
  };

  // 1. HEROIC LONG SCULPTED LEGS (y = 0.00 .. 1.92, athletic dynamic A-stance!)
  mirror(1, (s) => {
    const hipX = s * 0.30;
    const kneeX = s * 0.44;
    const ankleX = s * 0.58;

    // Slender tapered ice-silver-blue sculpted thigh!
    b.addLoft(hipX, 1.56, 0, [
      { y: -0.58, rx: 0.13, rz: 0.15, ox: s * 0.12, oz: 0.02, col: P.gunmetal },
      { y: -0.40, rx: 0.17, rz: 0.20, ox: s * 0.09, oz: 0.03, pinchZ: 0.06, col: P.iceBlue },
      { y: -0.15, rx: 0.21, rz: 0.23, ox: s * 0.04, oz: 0.02, pinchZ: 0.07, col: P.iceBlue },
      { y: 0.08, rx: 0.18, rz: 0.20, ox: 0, oz: 0, col: P.silver },
    ], 10, 0, false);
    // Sharp outer thigh amber armor blade
    b.addFacetBlade([hipX + s * 0.16, 1.68, 0.02], [kneeX + s * 0.18, 0.96, 0.08], [0, 0, 1], 0.45, 0.11, 0.06, P.amberDeep, P.amber, P.amberHi);

    // Sculpted jagged knee armor crest (royal blue + amber + black!)
    b.addFacetBlade([kneeX, 0.94, 0.14], [kneeX + s * 0.02, 1.24, 0.32], [1, 0, 0], 0.42, 0.12, 0.08, P.royalBlue, P.amber, P.gold);
    b.addFacetBlade([kneeX, 1.02, 0.18], [kneeX, 1.18, 0.36], [1, 0, 0], 0.5, 0.05, 0.04, P.cyanGlow, P.cyanGlow, P.white, 1.6);

    // Long sharply-faceted amber-orange curved shin greave!
    b.addLoft(kneeX, 0.54, 0, [
      { y: -0.38, rx: 0.11, rz: 0.15, ox: s * 0.13, oz: -0.02, col: P.crimson },
      { y: -0.12, rx: 0.19, rz: 0.24, ox: s * 0.09, oz: 0.02, pinchZ: 0.12, col: P.amber },
      { y: 0.18, rx: 0.22, rz: 0.26, ox: s * 0.04, oz: 0.04, pinchZ: 0.14, col: P.amberHi },
      { y: 0.42, rx: 0.16, rz: 0.18, ox: 0, oz: 0.02, col: P.obsidian },
    ], 10, 0, false);
    // Swept calf thruster fin
    b.addFacetBlade([kneeX + s * 0.08, 0.72, -0.16], [ankleX + s * 0.10, 0.24, -0.44], [1, 0, 0], 0.35, 0.09, 0.06, P.obsidian, P.amberDeep, P.crimson);

    // Pointed armored Phoenix Claw Sabaton foot (gold toe + white talons + crimson cuff!)
    b.addLoft(ankleX, 0.10, 0.06, [
      { y: -0.10, rx: 0.14, rz: 0.28, oz: 0.08, pinchZ: 0.14, col: P.obsidian },
      { y: 0.02, rx: 0.16, rz: 0.26, oz: 0.05, pinchZ: 0.16, col: P.gold },
      { y: 0.12, rx: 0.13, rz: 0.18, oz: -0.02, col: P.crimson },
    ], 8, 0, false);
    b.addFacetBlade([ankleX, 0.08, 0.24], [ankleX + s * 0.02, 0.02, 0.56], [1, 0, 0], 0.35, 0.08, 0.05, P.gold, P.white, P.white);
    b.addFacetBlade([ankleX + s * 0.10, 0.10, 0.10], [ankleX + s * 0.28, 0.03, 0.26], [0, 1, 0], 0.4, 0.05, 0.04, P.crimson, P.white, P.white);
    b.addFacetBlade([ankleX, 0.10, -0.10], [ankleX - s * 0.02, 0.01, -0.36], [1, 0, 0], 0.4, 0.06, 0.04, P.obsidian, P.gunmetal, P.white);
  });

  // 2. ULTRA-SLIM ARTICULATED WAIST & LAYERED SHARP V-SKIRT ARMOR (y = 1.62 .. 2.24)
  b.addLoft(0, 1.94, 0, [
    { y: -0.22, rx: 0.26, rz: 0.22, pinchZ: 0.08, col: P.obsidian },
    { y: -0.04, rx: 0.22, rz: 0.20, col: P.gunmetal },
    { y: 0.16, rx: 0.20, rz: 0.19, col: P.iceBlue },
    { y: 0.34, rx: 0.28, rz: 0.24, col: P.gunmetal },
  ], 10, 0, false);
  // Central dagger crotch armor + cyan core
  b.addFacetBlade([0, 1.94, 0.18], [0, 1.38, 0.36], [1, 0, 0], 0.35, 0.16, 0.10, P.amber, P.amberHi, P.crimson);
  b.addFacetBlade([0, 1.90, 0.24], [0, 1.72, 0.34], [1, 0, 0], 0.5, 0.06, 0.04, P.gold, P.cyanGlow, P.white, 1.5);
  // Layered pointed front & sweeping side skirt blades!
  mirror(1, (s) => {
    b.addFacetBlade([s * 0.16, 1.88, 0.16], [s * 0.42, 1.32, 0.30], [s, 0, -0.3], 0.35, 0.17, 0.07, P.amber, P.amberHi, P.white);
    b.addFacetBlade([s * 0.26, 1.86, 0.02], [s * 0.72, 1.38, -0.10], [0, 0, 1], 0.35, 0.18, 0.07, P.amberDeep, P.amber, P.crimson);
    b.addFacetBlade([s * 0.28, 1.80, -0.06], [s * 0.64, 1.24, -0.24], [0, 0, 1], 0.40, 0.12, 0.05, P.obsidian, P.royalBlue, P.white);
  });

  // 3. HEROIC INVERTED-V CHEST ARMOR WITH LAYERED PECTORAL PLATES (y = 2.20 .. 2.98)
  b.addLoft(0, 2.58, 0, [
    { y: -0.34, rx: 0.25, rz: 0.22, pinchZ: 0.06, col: P.obsidian },
    { y: -0.06, rx: 0.42, rz: 0.30, pinchZ: 0.14, col: P.gunmetal },
    { y: 0.24, rx: 0.48, rz: 0.32, pinchZ: 0.14, col: P.amberDeep },
    { y: 0.38, rx: 0.36, rz: 0.26, col: P.obsidian },
  ], 8, 0, false);
  // Central sternum armor prow + glowing cyan cockpit core!
  b.addFacetBlade([0, 2.92, 0.28], [0, 2.22, 0.56], [1, 0, 0], 0.42, 0.17, 0.12, P.obsidian, P.amberHi, P.gold);
  b.addFacetBlade([0, 2.70, 0.46], [0, 2.46, 0.56], [1, 0, 0], 0.5, 0.09, 0.06, P.cyanGlow, P.cyanGlow, P.white, 2.2);
  // Layered sculpted left/right angled pectoral plates + royal-blue collarbone vents + high collar fins!
  mirror(1, (s) => {
    b.addBevelPlate(s * 0.27, 2.66, 0.26, 0.24, 0.24, 0.15, P.amberHi, P.amber, P.amberDeep, -0.14, s * 0.36, s * -0.18);
    b.addFacetBlade([s * 0.18, 2.84, 0.32], [s * 0.52, 2.66, 0.38], [0, 1, 0], 0.42, 0.10, 0.06, P.obsidian, P.royalBlue, P.white);
    b.addFacetBlade([s * 0.14, 2.50, 0.36], [s * 0.48, 2.38, 0.32], [0, 1, 0], 0.45, 0.08, 0.05, P.crimson, P.amber, P.gold);
    b.addFacetBlade([s * 0.20, 2.94, 0.14], [s * 0.36, 3.18, 0.28], [0, 0, 1], 0.45, 0.09, 0.055, P.white, P.amber, P.gold);
  });

  // 4. FIERCE AVIAN/DEMONIC HEAD WITH GLOWING EYES, SHARP MASK & WHITE V-FIN (y = 3.00 .. 3.92)
  b.addLoft(0, 3.24, 0.02, [
    { y: -0.22, rx: 0.11, rz: 0.12, col: P.gunmetal },
    { y: -0.10, rx: 0.18, rz: 0.20, pinchZ: 0.08, col: P.white },
    { y: 0.04, rx: 0.21, rz: 0.23, pinchZ: 0.08, col: P.obsidian },
    { y: 0.20, rx: 0.16, rz: 0.20, col: P.crimson },
  ], 8, 0, false);
  // Sculpted white angular faceplate jaw + crimson chin gem
  b.addFacetBlade([0, 3.20, 0.26], [0, 3.04, 0.36], [1, 0, 0], 0.42, 0.13, 0.08, P.white, P.white, P.silver);
  b.addFacetBlade([0, 3.12, 0.35], [0, 3.05, 0.39], [1, 0, 0], 0.5, 0.04, 0.03, P.crimson, P.crimson, P.amberHi);
  // Swept crimson forehead crown + glowing cyan jewel
  b.addFacetBlade([0, 3.30, 0.28], [0, 3.74, 0.46], [1, 0, 0], 0.36, 0.085, 0.07, P.crimson, P.crimson, P.gold);
  b.addFacetBlade([0, 3.38, 0.38], [0, 3.56, 0.45], [1, 0, 0], 0.5, 0.045, 0.035, P.cyanGlow, P.cyanGlow, P.white, 2.4);
  mirror(1, (s) => {
    // Fierce piercing glowing cyan-green Gundam/Guofeng eyes proudly forward of the dark visor!
    b.addFacetBlade([s * 0.03, 3.22, 0.36], [s * 0.18, 3.27, 0.31], [0, 1, 0], 0.5, 0.042, 0.03, P.cyanGlow, P.white, P.cyanGlow, 2.6);
    // Sharp white angular cheek guards framing the eyes
    b.addFacetBlade([s * 0.15, 3.20, 0.28], [s * 0.24, 3.08, 0.32], [0, 0, 1], 0.42, 0.07, 0.04, P.white, P.silver, P.obsidian);
    // Razor-sharp sweeping white V-fin antennae!
    b.addFacetBlade([s * 0.04, 3.34, 0.34], [s * 0.62, 3.82, 0.12], [0, 0, 1], 0.32, 0.075, 0.032, P.white, P.white, P.silver);
    b.addFacetBlade([s * 0.06, 3.32, 0.32], [s * 0.44, 3.60, 0.24], [0, 0, 1], 0.35, 0.055, 0.028, P.gold, P.amberHi, P.white);
    // Tall jagged swept-back black & crimson crown plumes!
    b.addFacetBlade([s * 0.14, 3.32, 0.10], [s * 0.50, 3.96, -0.34], [0, 1, 0], 0.38, 0.095, 0.038, P.obsidian, P.crimson, P.amberHi);
    b.addFacetBlade([s * 0.18, 3.26, 0.02], [s * 0.62, 3.70, -0.30], [0, 1, 0], 0.40, 0.085, 0.032, P.obsidian, P.obsidian, P.crimson);
  });

  // 5. AGGRESSIVE ANGULAR LAYERED WINGED SHOULDER PAULDRONS & SLEEK ARMS!
  mirror(1, (s) => {
    const shX = s * 0.72, shY = 2.86;
    // Inner dark mechanical shoulder joint block
    b.addLoft(shX, shY, 0, [
      { y: -0.16, rx: 0.19, rz: 0.20, col: P.obsidian },
      { y: 0.14, rx: 0.21, rz: 0.22, col: P.gunmetal },
    ], 6, 0, false);
    // Razor-sharp angular 3-tier Guofeng shoulder armor plates (NO round pillow look!)
    b.addBevelPlate(shX + s * 0.06, shY + 0.10, 0.02, 0.26, 0.16, 0.24, P.crimson, P.royalBlue, P.obsidian, 0.06, 0, s * -0.34);
    b.addBevelPlate(shX + s * 0.16, shY - 0.04, 0.04, 0.24, 0.18, 0.24, P.amberHi, P.amber, P.amberDeep, 0.08, s * 0.18, s * -0.45);
    b.addFacetBlade([shX - s * 0.04, shY + 0.16, 0.18], [shX + s * 0.38, shY + 0.34, 0.30], [0, 1, 0], 0.4, 0.11, 0.06, P.royalBlue, P.amberHi, P.gold);
    // 4 soaring stacked black & crimson feather-blade shoulder spikes!
    const spikes = [
      { dx: 0.62, dy: 0.68, dz: -0.22, w: 0.14, col: P.obsidian, tip: P.crimson },
      { dx: 0.78, dy: 0.46, dz: -0.12, w: 0.13, col: P.obsidian, tip: P.gold },
      { dx: 0.68, dy: 0.22, dz: 0.12, w: 0.12, col: P.royalBlue, tip: P.amberHi },
      { dx: 0.48, dy: 0.54, dz: 0.16, w: 0.105, col: P.crimson, tip: P.amber },
    ];
    for (const sp of spikes) {
      b.addFacetBlade([shX + s * 0.10, shY + 0.08, 0], [shX + s * sp.dx, shY + sp.dy, sp.dz], [0, 0, 1], 0.36, sp.w, 0.045, P.obsidian, sp.col, sp.tip);
    }

    // Sleek upper arm (ice-blue) -> sharp faceted forearm gauntlet (amber-orange + obsidian trim)
    const elbX = s * 0.96, elbY = 2.28;
    const handX = s * 1.12, handY = 2.02, handZ = 0.44;
    b.addSplineTube([[shX, shY - 0.08, 0], [elbX, elbY, -0.04]], [0.12, 0.105], 6, P.iceBlue, P.gunmetal);
    b.addSplineTube([[elbX, elbY, -0.04], [handX, handY, handZ]], [0.13, 0.145], 6, P.amber, P.amberHi);
    b.addFacetBlade([elbX + s * 0.08, elbY + 0.04, 0.04], [handX + s * 0.14, handY + 0.06, handZ + 0.08], [0, 1, 0], 0.45, 0.09, 0.055, P.obsidian, P.amberHi, P.gold);
    b.addFacetBlade([elbX + s * 0.06, elbY + 0.04, -0.08], [elbX + s * 0.26, elbY - 0.16, -0.36], [0, 1, 0], 0.4, 0.085, 0.042, P.obsidian, P.crimson, P.gold);
  });

  // 6. WEAPONS: JU LAN GREATSWORD (巨澜剑 — right hand -X) + POINTED FOREARM SHIELD (left arm +X)
  {
    const hx = -1.12, hy = 2.02, hz = 0.44;
    // Crimson winged crossguard + gold hex gem
    b.addSplineTube([[hx, hy - 0.38, hz - 0.14], [hx, hy + 0.14, hz + 0.10]], [0.045, 0.058], 8, P.crimson, P.gunmetal);
    b.addFacetBlade([hx, hy + 0.10, hz + 0.08], [hx - 0.42, hy + 0.30, hz + 0.20], [0, 0, 1], 0.4, 0.11, 0.055, P.crimson, P.crimson, P.gold);
    b.addFacetBlade([hx, hy + 0.10, hz + 0.08], [hx + 0.38, hy + 0.02, hz + 0.14], [0, 0, 1], 0.4, 0.10, 0.055, P.crimson, P.crimson, P.gold);
    // Massive Ju Lan Broadsword sweeping up & forward dramatically!
    const tip = [hx - 0.46, hy + 2.55, hz + 1.15];
    b.addFacetBlade([hx, hy + 0.12, hz + 0.10], tip, [0.8, 0, -0.5], 0.32, 0.17, 0.055, P.obsidian, P.gunmetal, P.gold);
    // Blazing Star-Color Translucent Energy Blade Overlay (Blue -> Violet -> Magenta-Pink!)
    b.addFacetBlade([hx - 0.02, hy + 0.22, hz + 0.14], [tip[0] - 0.08, tip[1] + 0.32, tip[2] + 0.16], [0.8, 0, -0.5], 0.36, 0.29, 0.036, P.starBlue, P.starViolet, P.starMagenta, 1.9, true);
  }
  // Left Arm Pointed Angular Wing-Shield (angled proudly outward so its profile pops in front 3/4 view!)
  {
    const sx = 1.24, sy = 2.08, sz = 0.42;
    b.addFacetBlade([sx - 0.08, sy + 0.22, sz - 0.26], [sx + 0.42, sy - 0.22, sz + 0.84], [0.2, 1, 0], 0.38, 0.32, 0.075, P.obsidian, P.amber, P.gold);
    b.addFacetBlade([sx - 0.02, sy + 0.18, sz - 0.16], [sx + 0.36, sy - 0.14, sz + 0.72], [0.2, 1, 0], 0.42, 0.20, 0.09, P.crimson, P.amberHi, P.white);
    b.addFacetBlade([sx + 0.08, sy + 0.08, sz + 0.08], [sx + 0.28, sy - 0.06, sz + 0.52], [0.2, 1, 0], 0.5, 0.10, 0.05, P.cyanGlow, P.cyanGlow, P.white, 2.0);
  }

  // 7. SIGNATURE X-SHAPED 2-TIER STAR-COLOR TRANSLUCENT LIGHT-WINGS (`星辰色光翼`)!
  b.addLoft(0, 2.66, -0.44, [
    { y: -0.26, rx: 0.34, rz: 0.24, col: P.obsidian },
    { y: 0.04, rx: 0.42, rz: 0.28, col: P.crimson },
    { y: 0.28, rx: 0.30, rz: 0.20, col: P.amber },
  ], 10, 0, false);

  mirror(1, (s) => {
    const root = [s * 0.36, 2.74, -0.46];
    // Mechanical amber-orange & crimson upper wing binder strut
    b.addFacetBlade(root, [s * 1.65, 4.18, -0.92], [0, 0, 1], 0.35, 0.18, 0.08, P.crimson, P.amber, P.amberHi);
    b.addFacetBlade(root, [s * 1.48, 2.18, -0.82], [0, 0, 1], 0.38, 0.14, 0.07, P.crimson, P.amberDeep, P.gunmetal);

    // UPPER HUGE JAGGED TRANSLUCENT STAR-COLOR LIGHT-WING (7 soaring crystal feathers per side: Blue -> Violet -> Magenta!)
    const upperFeathers = [
      { ox: 0.55, oy: 3.10, oz: -0.58, tx: 2.85, ty: 5.15, tz: -1.35, w: 0.24 },
      { ox: 0.72, oy: 3.04, oz: -0.62, tx: 3.25, ty: 4.55, tz: -1.25, w: 0.22 },
      { ox: 0.78, oy: 2.94, oz: -0.60, tx: 3.15, ty: 3.92, tz: -1.12, w: 0.20 },
      { ox: 0.74, oy: 2.82, oz: -0.58, tx: 2.82, ty: 3.38, tz: -1.02, w: 0.18 },
      { ox: 0.66, oy: 2.72, oz: -0.55, tx: 2.38, ty: 2.92, tz: -0.92, w: 0.16 },
      { ox: 0.56, oy: 2.64, oz: -0.52, tx: 1.92, ty: 2.54, tz: -0.84, w: 0.14 },
    ];
    for (const f of upperFeathers) {
      b.addFacetBlade(
        [s * f.ox, f.oy, f.oz],
        [s * f.tx, f.ty, f.tz],
        [0, 0, 1],
        0.34,
        f.w,
        0.032,
        P.starBlue,
        P.starViolet,
        P.starMagenta,
        1.75,
        true
      );
    }

    // LOWER JAGGED TRANSLUCENT STAR-COLOR SUB-WINGS (4 downward sweeping feathers completing the X-shape!)
    const lowerFeathers = [
      { ox: 0.58, oy: 2.48, oz: -0.54, tx: 2.35, ty: 1.48, tz: -0.98, w: 0.18 },
      { ox: 0.62, oy: 2.40, oz: -0.56, tx: 2.02, ty: 1.15, tz: -0.94, w: 0.16 },
      { ox: 0.54, oy: 2.32, oz: -0.54, tx: 1.56, ty: 0.92, tz: -0.88, w: 0.14 },
      { ox: 0.44, oy: 2.26, oz: -0.52, tx: 1.14, ty: 0.80, tz: -0.80, w: 0.12 },
    ];
    for (const f of lowerFeathers) {
      b.addFacetBlade(
        [s * f.ox, f.oy, f.oz],
        [s * f.tx, f.ty, f.tz],
        [0, 0, 1],
        0.35,
        f.w,
        0.028,
        P.starBlue,
        P.starViolet,
        P.starMagenta,
        1.65,
        true
      );
    }
  });

  // 8. TRIPLE ARTICULATED METALLIC SILVER PHOENIX WHIP-TAILS (`凤尾3条`) WITH CYAN SPEAR-TIPS!
  const tails = [
    // Left soaring S-curve whip tail
    [
      [0.18, 2.20, -0.44], [0.65, 1.92, -0.78], [1.22, 1.62, -0.82],
      [1.76, 1.48, -0.45], [2.25, 1.62, 0.02], [2.56, 2.02, 0.34],
    ],
    // Right soaring S-curve whip tail
    [
      [-0.18, 2.20, -0.44], [-0.68, 1.88, -0.78], [-1.32, 1.58, -0.88],
      [-1.92, 1.40, -0.52], [-2.34, 1.58, -0.05], [-2.62, 1.98, 0.28],
    ],
    // Lower sweeping center-right tail
    [
      [0.0, 2.12, -0.48], [-0.36, 1.65, -0.92], [-0.88, 1.12, -1.04],
      [-1.35, 0.68, -0.78], [-1.62, 0.42, -0.26], [-1.52, 0.38, 0.26],
    ],
  ];
  for (const pts of tails) {
    const rads = [0.068, 0.062, 0.056, 0.050, 0.044, 0.026];
    const sm = smoothSpline(pts, rads, 3);
    b.addSplineTube(sm.pts, sm.rads, 8, P.gunmetal, P.silver, 0, false);
    const prev = sm.pts[sm.pts.length - 2], last = sm.pts[sm.pts.length - 1];
    const dx = last[0] - prev[0], dy = last[1] - prev[1], dz = last[2] - prev[2];
    const dl = Math.hypot(dx, dy, dz) || 1;
    const fx = dx / dl, fy = dy / dl, fz = dz / dl;
    const tip = [last[0] + fx * 0.46, last[1] + fy * 0.46, last[2] + fz * 0.46];
    b.addFacetBlade(last, tip, [0, 1, 0], 0.36, 0.115, 0.045, P.silver, P.white, P.white);
    b.addFacetBlade(last, [last[0] + fx * 0.30, last[1] + fy * 0.30, last[2] + fz * 0.30], [0, 1, 0], 0.5, 0.055, 0.055, P.cyanGlow, P.cyanGlow, P.white, 2.2);
  }

  return b.upload(gl);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PLAN B: MNM-XH07 星甲魂将·赤黑吕布（2.5头身摩动核潮玩 SD 国风机甲！）
// ═══════════════════════════════════════════════════════════════════════════════
export function buildPlanB_MNMLuBu(gl) {
  const b = new SculptBuilder();

  const P = {
    crimson: [0.84, 0.09, 0.14],
    crimsonHi: [1.0, 0.22, 0.24],
    crimsonDark: [0.46, 0.04, 0.07],
    obsidian: [0.08, 0.09, 0.12],
    gunmetal: [0.22, 0.24, 0.30],
    white: [0.95, 0.96, 0.98],
    bone: [0.88, 0.89, 0.92],
    gold: [1.0, 0.80, 0.20],
    eyeBlue: [0.22, 0.68, 1.0],
    // Glowing translucent ice-cyan crystal effect parts (like MNM-XH07 shoulder spikes & halberd!)
    iceCyan: [0.14, 0.86, 0.92],
    iceBright: [0.55, 1.0, 1.0],
    iceDeep: [0.06, 0.48, 0.58],
    // Translucent golden phoenix wings (subtle optional back energy crest)
    goldCrystal: [1.0, 0.72, 0.18],
    goldTip: [1.0, 0.95, 0.55],
  };

  // 1. STOUT HEROIC 2.5-HEAD ARMORED DRAGON-CLAW LEGS (y = 0.00 .. 0.98)
  mirror(1, (s) => {
    const lx = s * 0.38;
    // Chunky sculpted armored metallic-red shin & knee crest (ZERO square blocks!)
    b.addLoft(lx, 0.44, 0, [
      { y: -0.36, rx: 0.24, rz: 0.32, oz: 0.06, pinchZ: 0.12, col: P.obsidian },
      { y: -0.10, rx: 0.26, rz: 0.28, oz: 0.02, pinchZ: 0.10, col: P.crimson },
      { y: 0.16, rx: 0.24, rz: 0.26, oz: 0.02, pinchZ: 0.12, col: P.crimsonHi },
      { y: 0.40, rx: 0.20, rz: 0.22, col: P.obsidian },
    ], 10, 0, false);
    // Sharp white claw toe fang + obsidian side talons
    b.addFacetBlade([lx + s * 0.14, 0.08, 0.18], [lx + s * 0.28, 0.24, 0.42], [0, 1, 0], 0.36, 0.09, 0.06, P.obsidian, P.white, P.white);
    b.addFacetBlade([lx, 0.12, 0.24], [lx, 0.06, 0.52], [1, 0, 0], 0.35, 0.11, 0.07, P.crimson, P.obsidian, P.obsidian);
    // Sculpted knee dragon-scale spike
    b.addFacetBlade([lx, 0.54, 0.20], [lx + s * 0.04, 0.80, 0.36], [1, 0, 0], 0.4, 0.12, 0.06, P.obsidian, P.crimsonHi, P.gold);
  });

  // 2. ORNATE MOUNTAIN-SCALE WAIST APRON (`山文甲前裙`) + SIDE ARMOR TASSESTS (y = 0.72 .. 1.24)
  b.addLoft(0, 1.00, 0, [
    { y: -0.22, rx: 0.42, rz: 0.34, pinchZ: 0.12, col: P.obsidian },
    { y: 0.02, rx: 0.38, rz: 0.32, col: P.crimsonDark },
    { y: 0.22, rx: 0.34, rz: 0.28, col: P.gold },
  ], 10, 0, false);
  // Central glowing sapphire-cyan waist buckle + ornate dragon-scale front apron!
  b.addFacetBlade([0, 1.12, 0.28], [0, 0.38, 0.46], [1, 0, 0], 0.36, 0.26, 0.10, P.obsidian, P.crimson, P.obsidian);
  b.addFacetBlade([0, 1.02, 0.34], [0, 0.56, 0.48], [1, 0, 0], 0.42, 0.16, 0.06, P.crimsonHi, P.crimson, P.crimsonDark);
  b.addFacetBlade([0, 1.18, 0.33], [0, 1.04, 0.42], [1, 0, 0], 0.5, 0.12, 0.06, P.eyeBlue, P.iceBright, P.white, 1.8);
  mirror(1, (s) => {
    // Sweeping flared black & silver samurai hip skirt blades!
    b.addFacetBlade([s * 0.26, 1.08, 0.14], [s * 0.86, 0.48, 0.28], [0, 0, 1], 0.34, 0.22, 0.07, P.bone, P.obsidian, P.obsidian);
    b.addFacetBlade([s * 0.30, 1.02, 0.02], [s * 0.94, 0.58, -0.14], [0, 0, 1], 0.38, 0.20, 0.06, P.crimson, P.obsidian, P.bone);
  });

  // 3. COMPACT FIERCE METALLIC-CRIMSON TORSO WITH DRAGON-MOUTH BREASTPLATE (y = 1.16 .. 1.72)
  b.addLoft(0, 1.44, 0, [
    { y: -0.24, rx: 0.32, rz: 0.26, pinchZ: 0.08, col: P.gold },
    { y: 0.02, rx: 0.46, rz: 0.34, pinchZ: 0.10, col: P.crimsonDark },
    { y: 0.26, rx: 0.48, rz: 0.36, pinchZ: 0.08, col: P.obsidian },
  ], 8, 0, false);
  // Fierce sculpted chest dragon-fang armor plates + golden abdomen trim
  b.addFacetBlade([0, 1.66, 0.34], [0, 1.24, 0.56], [1, 0, 0], 0.45, 0.24, 0.10, P.obsidian, P.crimsonHi, P.gold);
  mirror(1, (s) => {
    b.addBevelPlate(s * 0.28, 1.50, 0.28, 0.22, 0.18, 0.14, P.crimsonHi, P.crimson, P.obsidian, -0.10, s * 0.38, s * -0.12);
    b.addFacetBlade([s * 0.12, 1.48, 0.44], [s * 0.34, 1.32, 0.54], [0, 1, 0], 0.4, 0.075, 0.05, P.white, P.bone, P.white);
  });

  // 4. ICONIC OVERSIZED SPIKY MNM-XH07 LU BU HELMET + PIERCING BLUE EYES + WHITE PHEASANT PLUMES (`双长白雉鸡翎`)!
  b.addLoft(0, 2.12, 0.02, [
    { y: -0.34, rx: 0.28, rz: 0.28, pinchZ: 0.08, col: P.white },
    { y: -0.10, rx: 0.38, rz: 0.36, pinchZ: 0.08, col: P.obsidian },
    { y: 0.16, rx: 0.40, rz: 0.38, pinchZ: 0.08, col: P.crimson },
    { y: 0.36, rx: 0.26, rz: 0.28, col: P.obsidian },
  ], 10, 0, false);
  // Crisp white sculpted V-shaped mecha mouthplate / chin mask!
  b.addFacetBlade([0, 2.02, 0.38], [0, 1.76, 0.52], [1, 0, 0], 0.42, 0.22, 0.12, P.white, P.white, P.bone);
  b.addFacetBlade([0, 1.88, 0.48], [0, 1.76, 0.54], [1, 0, 0], 0.5, 0.08, 0.05, P.crimson, P.crimsonHi, P.obsidian);

  // Piercing glowing cyan-blue SD eyes proudly sitting on the obsidian visor band + white curved dragon-fang cheeks!
  mirror(1, (s) => {
    // Huge fierce slanted glowing blue MNM-XH07 eyes!
    b.addFacetBlade([s * 0.05, 2.00, 0.47], [s * 0.32, 2.09, 0.39], [0, 1, 0], 0.48, 0.082, 0.045, P.eyeBlue, P.iceBright, P.white, 2.6);
    // White curved samurai cheek tusks (iconic XH07 silhouette!)
    b.addFacetBlade([s * 0.14, 1.84, 0.42], [s * 0.48, 1.98, 0.50], [0, 1, 0], 0.42, 0.11, 0.065, P.white, P.white, P.bone);
    // Crimson flaring layered helmet side guards
    b.addFacetBlade([s * 0.34, 2.08, 0.18], [s * 0.72, 1.84, 0.28], [0, 0, 1], 0.4, 0.18, 0.075, P.crimson, P.crimsonHi, P.obsidian);
  });

  // GIGANTIC LOW-SWEPT BLACK MULTI-HORNED LU BU CROWN + GLOWING EMERALD-CYAN FOREHEAD GEM!
  b.addFacetBlade([0, 2.12, 0.46], [0, 2.94, 0.58], [1, 0, 0], 0.42, 0.24, 0.13, P.obsidian, P.gunmetal, P.obsidian);
  b.addFacetBlade([0, 2.28, 0.56], [0, 2.76, 0.64], [1, 0, 0], 0.5, 0.115, 0.075, P.iceDeep, P.iceCyan, P.iceBright, 2.1, true);
  mirror(1, (s) => {
    // Huge sweeping black crescent brow horns arching right over the piercing blue eyes!
    b.addFacetBlade([s * 0.06, 2.18, 0.48], [s * 1.18, 2.86, 0.26], [0, 0, 1], 0.36, 0.20, 0.065, P.obsidian, P.obsidian, P.gunmetal);
    // Tall inner black-and-crimson crown prongs!
    b.addFacetBlade([s * 0.14, 2.34, 0.36], [s * 0.52, 3.22, 0.18], [0, 0, 1], 0.38, 0.13, 0.055, P.obsidian, P.crimson, P.obsidian);
    b.addFacetBlade([s * 0.28, 2.32, 0.20], [s * 0.70, 2.98, -0.08], [0, 0, 1], 0.40, 0.11, 0.048, P.crimson, P.crimsonHi, P.obsidian);

    // TWO MASSIVE SILKY-SMOOTH ARTICULATED WHITE PHEASANT-TAIL PLUMES (`双长白雉鸡翎` — XH07 signature!)
    const plumePts = [
      [s * 0.24, 2.58, 0.12],
      [s * 0.54, 3.20, -0.02],
      [s * 1.06, 3.48, -0.20],
      [s * 1.62, 3.16, -0.34],
      [s * 2.18, 2.62, -0.44],
      [s * 2.74, 2.26, -0.52],
      [s * 3.28, 1.96, -0.58],
    ];
    const smP = smoothSpline(plumePts, [0.076, 0.086, 0.082, 0.072, 0.060, 0.044, 0.018], 3);
    b.addSplineTube(smP.pts, smP.rads, 7, P.white, P.bone, 0.10, false, true, P.white);
  });

  // 5. SHARP LAYERED CRIMSON DRAGON-SCALE PAULDRONS + GLOWING TRANSLUCENT ICE-CYAN CRYSTAL SHOULDER SPIKES!
  mirror(1, (s) => {
    const shX = s * 0.78, shY = 1.56;
    // Inner dark shoulder joint core
    b.addLoft(shX, shY, 0, [
      { y: -0.18, rx: 0.22, rz: 0.24, col: P.obsidian },
      { y: 0.14, rx: 0.24, rz: 0.24, col: P.gunmetal },
    ], 6, 0, false);
    // Sharp angular 2-tier obsidian & crimson dragon-scale shoulder armor (NO round ball look!)
    b.addBevelPlate(shX + s * 0.06, shY + 0.08, 0.04, 0.28, 0.18, 0.26, P.obsidian, P.crimsonDark, P.obsidian, 0.08, s * 0.15, s * -0.32);
    b.addBevelPlate(shX + s * 0.18, shY - 0.10, 0.06, 0.26, 0.16, 0.26, P.crimsonHi, P.crimson, P.crimsonDark, 0.10, s * 0.22, s * -0.50);
    // Crimson lamellar outer shoulder wing-flap
    b.addFacetBlade([shX + s * 0.14, shY + 0.04, 0.08], [shX + s * 0.62, shY - 0.34, 0.16], [0, 0, 1], 0.4, 0.24, 0.075, P.obsidian, P.crimson, P.crimsonHi);
    // White dragon tusk protrusion on shoulder
    b.addFacetBlade([shX + s * 0.10, shY + 0.14, 0.16], [shX + s * 0.46, shY + 0.38, 0.34], [0, 1, 0], 0.4, 0.10, 0.06, P.white, P.white, P.bone);
    // GLOWING TRANSLUCENT ICE-CYAN CRYSTAL SHOULDER FLAME SPIKES (signature XH07 effect parts!)
    b.addFacetBlade([shX + s * 0.08, shY + 0.18, 0.0], [shX + s * 0.36, shY + 0.78, -0.06], [0, 0, 1], 0.36, 0.17, 0.065, P.iceDeep, P.iceCyan, P.iceBright, 1.95, true);
    b.addFacetBlade([shX + s * 0.20, shY + 0.12, -0.04], [shX + s * 0.72, shY + 0.46, -0.14], [0, 0, 1], 0.38, 0.16, 0.06, P.iceDeep, P.iceCyan, P.iceBright, 1.85, true);

    // Armored metallic-red forearm with sharp black gauntlet cuff & stout gunmetal mecha fist
    const handX = s * 1.06, handY = 0.94, handZ = 0.24;
    b.addSplineTube([[shX, shY - 0.10, 0], [s * 0.94, 1.18, 0.04], [handX, handY, handZ]], [0.15, 0.16, 0.15], 6, P.crimson, P.obsidian);
    b.addFacetBlade([s * 0.94, 1.24, 0.12], [handX + s * 0.12, handY + 0.08, handZ + 0.14], [0, 1, 0], 0.45, 0.11, 0.06, P.obsidian, P.crimsonHi, P.gold);
    b.addLoft(handX, handY, handZ, [
      { y: -0.14, rx: 0.15, rz: 0.15, col: P.gunmetal },
      { y: 0.10, rx: 0.16, rz: 0.16, col: P.obsidian },
    ], 6, 0, false);
  });

  // 6. BACKPACK + GLOWING TRANSLUCENT SOLAR-GOLD CRYSTAL PHOENIX WINGS (Giving MNM huge 56° game presence!)
  b.addLoft(0, 1.54, -0.44, [
    { y: -0.22, rx: 0.34, rz: 0.22, col: P.obsidian },
    { y: 0.18, rx: 0.38, rz: 0.24, col: P.crimsonDark },
  ], 8, 0, false);
  mirror(1, (s) => {
    const wingFeathers = [
      { oy: 1.66, tx: 2.05, ty: 2.38, tz: -0.96, w: 0.20 },
      { oy: 1.58, tx: 2.26, ty: 1.92, tz: -0.92, w: 0.18 },
      { oy: 1.50, tx: 2.08, ty: 1.46, tz: -0.86, w: 0.16 },
      { oy: 1.42, tx: 1.72, ty: 1.08, tz: -0.78, w: 0.14 },
    ];
    for (const f of wingFeathers) {
      b.addFacetBlade([s * 0.30, f.oy, -0.46], [s * f.tx, f.ty, f.tz], [0, 0, 1], 0.34, f.w, 0.032, P.crimsonHi, P.goldCrystal, P.goldTip, 1.65, true);
    }
  });

  // 7. SIGNATURE MNM-XH07 ICE-CYAN TRANSLUCENT CRYSTAL FANGTIAN HUAJI HALBERD (`青晶方天画戟`)!
  {
    const hx = -1.06, hy = 0.94, hz = 0.24;
    const dir = [-0.56, 0.56, 0.42];
    const pBot = [hx - dir[0] * 0.95, hy - dir[1] * 0.95, hz - dir[2] * 0.95];
    const pCollar = [hx + dir[0] * 1.12, hy + dir[1] * 1.12, hz + dir[2] * 1.12];
    const pTip = [hx + dir[0] * 2.48, hy + dir[1] * 2.48, hz + dir[2] * 2.48];

    // Dark-red lacquered shaft
    b.addSplineTube([pBot, pCollar], [0.048, 0.058], 8, P.crimsonDark, P.obsidian);
    // Golden sculpted dragon-head halberd collar
    b.addFacetBlade(
      [hx + dir[0] * 0.92, hy + dir[1] * 0.92, hz + dir[2] * 0.92],
      [hx + dir[0] * 1.48, hy + dir[1] * 1.48, hz + dir[2] * 1.48],
      [0, 1, 0], 0.45, 0.16, 0.11, P.obsidian, P.gold, P.gold
    );
    // Central razor-sharp translucent ice-cyan crystal spear blade!
    b.addFacetBlade(pCollar, pTip, [0, 1, 0], 0.32, 0.22, 0.055, P.iceDeep, P.iceCyan, P.iceBright, 1.95, true);
    // Twin curved crescent side crystal blades!
    b.addFacetBlade(
      [hx + dir[0] * 1.24, hy + dir[1] * 1.24, hz + dir[2] * 1.24],
      [hx + dir[0] * 1.75 - 0.22, hy + dir[1] * 1.75 + 0.68, hz + dir[2] * 1.75 + 0.18],
      [0, 0, 1], 0.38, 0.18, 0.04, P.iceDeep, P.iceCyan, P.iceBright, 1.9, true
    );
    b.addFacetBlade(
      [hx + dir[0] * 1.24, hy + dir[1] * 1.24, hz + dir[2] * 1.24],
      [hx + dir[0] * 1.75 - 0.56, hy + dir[1] * 1.75 - 0.38, hz + dir[2] * 1.75 + 0.22],
      [0, 0, 1], 0.38, 0.18, 0.04, P.iceDeep, P.iceCyan, P.iceBright, 1.9, true
    );
  }

  return b.upload(gl);
}
