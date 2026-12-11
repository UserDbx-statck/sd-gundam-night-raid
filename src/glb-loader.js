// Zero-Dependency WebGL 2 Binary glTF 2.0 (.glb) Loader with PBR Material Packing & Sub-Assembly Support
// Supports hierarchical node transforms (matrix or TRS), indexed/non-indexed meshes,
// PBR metallic/roughness/emissive factors, and optional named sub-assembly VAOs for real-time articulation!

function quatToMat4(q) {
  const x = q[0], y = q[1], z = q[2], w = q[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  const m = new Float32Array(16);
  m[0] = 1 - (yy + zz); m[1] = xy + wz;       m[2] = xz - wy;       m[3] = 0;
  m[4] = xy - wz;       m[5] = 1 - (xx + zz); m[6] = yz + wx;       m[7] = 0;
  m[8] = xz + wy;       m[9] = yz - wx;       m[10] = 1 - (xx + yy); m[11] = 0;
  m[12] = 0;            m[13] = 0;            m[14] = 0;            m[15] = 1;
  return m;
}

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function nodeLocalMat(n) {
  if (n.matrix) return new Float32Array(n.matrix);
  const t = n.translation || [0, 0, 0];
  const r = n.rotation || [0, 0, 0, 1];
  const s = n.scale || [1, 1, 1];
  const m = quatToMat4(r);
  m[0] *= s[0]; m[1] *= s[0]; m[2] *= s[0];
  m[4] *= s[1]; m[5] *= s[1]; m[6] *= s[1];
  m[8] *= s[2]; m[9] *= s[2]; m[10] *= s[2];
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2];
  return m;
}

// Compute inverse-transpose upper 3x3 normal matrix for non-uniform scale correctness
function normalMat3(m) {
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[4], a11 = m[5], a12 = m[6];
  const a20 = m[8], a21 = m[9], a22 = m[10];
  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;
  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-8) return new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  det = 1.0 / det;
  // Column-major inverse transpose
  return new Float32Array([
    b01 * det,
    b11 * det,
    b21 * det,
    (-a22 * a01 + a02 * a21) * det,
    (a22 * a00 - a02 * a20) * det,
    (-a21 * a00 + a01 * a20) * det,
    (a12 * a01 - a02 * a11) * det,
    (-a12 * a00 + a02 * a10) * det,
    (a11 * a00 - a01 * a10) * det,
  ]);
}

function readAccessor(gltf, binBuffer, accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  const ct = acc.componentType;
  const byteSize = ct === 5126 ? 4 : (ct === 5125 ? 4 : (ct === 5123 ? 2 : 1));
  const stride = bv.byteStride || (compCount * byteSize);
  const dv = new DataView(binBuffer, byteOffset);

  if (stride === compCount * byteSize && ct === 5126) {
    return new Float32Array(binBuffer, byteOffset, acc.count * compCount);
  }
  if (stride === compCount * byteSize && ct === 5123) {
    return new Uint16Array(binBuffer, byteOffset, acc.count * compCount);
  }
  if (stride === compCount * byteSize && ct === 5125) {
    return new Uint32Array(binBuffer, byteOffset, acc.count * compCount);
  }

  const out = ct === 5126 ? new Float32Array(acc.count * compCount) : new Uint32Array(acc.count * compCount);
  for (let i = 0; i < acc.count; i++) {
    const base = i * stride;
    for (let k = 0; k < compCount; k++) {
      const off = base + k * byteSize;
      out[i * compCount + k] =
        ct === 5126 ? dv.getFloat32(off, true) :
        ct === 5125 ? dv.getUint32(off, true) :
        ct === 5123 ? dv.getUint16(off, true) :
        dv.getUint8(off);
    }
  }
  return out;
}

// Upload interleaved 17-float PBR vertex buffer:
// loc 0: pos(3), loc 1: norm(3), loc 2: linearAlbedo(3), loc 3: pbrParams(3: metallic, roughness, emissive), loc 4: smoothNorm(3), loc 5: uv(2)
function uploadPBRBucket(gl, floatArr, idxArr, baseTex = null) {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ebo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, floatArr, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxArr, gl.STATIC_DRAW);

  const stride = 17 * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 36);
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, stride, 48);
  gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, stride, 60);
  gl.bindVertexArray(null);
  return { vao, vbo, ebo, indexCount: idxArr.length, tris: Math.floor(idxArr.length / 3), baseTex };
}

/**
 * Load a .glb binary file into WebGL 2 PBR VAOs grouped by optional classifier function.
 * @param {WebGL2RenderingContext} gl
 * @param {string} url
 * @param {{
 *   classify?: (groupName: string, nodeName: string, matName: string) => string | null,
 *   mapMaterial?: (matName: string, info: { col: number[], met: number, rough: number, em: number }, nodeName: string) => ({ col: number[], met: number, rough: number, em: number })
 * }} opts
 */
export async function loadGLB(gl, url, opts = {}) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch GLB ${url}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);

  const magic = dv.getUint32(0, true);
  if (magic !== 0x46546C67) throw new Error('Invalid GLB magic header');
  const jsonLen = dv.getUint32(12, true);
  const jsonBytes = new Uint8Array(buf, 20, jsonLen);
  const gltf = JSON.parse(new TextDecoder('utf-8').decode(jsonBytes));

  const binOffset = 20 + jsonLen;
  const binLen = dv.getUint32(binOffset, true);
  const binBuffer = buf.slice(binOffset + 8, binOffset + 8 + binLen);

  // Decode any embedded GLB image textures (e.g. baked concept enamel PNG atlases) into WebGL 2 RGBA8 textures!
  const glTextures = [];
  if (gltf.images && gltf.images.length > 0) {
    for (const img of gltf.images) {
      let tex = null;
      if (img.bufferView !== undefined) {
        try {
          const bv = gltf.bufferViews[img.bufferView];
          const bytes = new Uint8Array(binBuffer, bv.byteOffset || 0, bv.byteLength);
          const blob = new Blob([bytes], { type: img.mimeType || 'image/png' });
          const bmp = await createImageBitmap(blob);
          tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
          bmp.close?.();
        } catch { tex = null; }
      }
      glTextures.push(tex);
    }
  }

  const classify = opts.classify || (() => 'all');
  const mapMaterial = opts.mapMaterial || null;
  const buckets = new Map(); // key -> { verts: [], indices: [], vertCount: 0 }

  function getBucket(key) {
    let b = buckets.get(key);
    if (!b) {
      b = { verts: [], indices: [], vertCount: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
      buckets.set(key, b);
    }
    return b;
  }

  const globalMin = [1e9, 1e9, 1e9];
  const globalMax = [-1e9, -1e9, -1e9];
  const scene = gltf.scenes[gltf.scene || 0];
  const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  // First pass: count sizes and collect primitives per bucket
  const drawTasks = [];
  function walk(nodeIdx, parentMat, topGroupName, depth) {
    const n = gltf.nodes[nodeIdx];
    const worldMat = mulMat4(parentMat, nodeLocalMat(n));
    const nm = n.name || '';
    const grp = depth === 1 ? nm : topGroupName;

    if (n.mesh !== undefined) {
      const mesh = gltf.meshes[n.mesh];
      for (const prim of mesh.primitives) {
        const mat = prim.material !== undefined ? gltf.materials[prim.material] : {};
        const matName = (mat.name || '');
        const bucketKey = classify(grp || nm, nm, matName);
        if (!bucketKey) continue; // Allow filtering out primitives cleanly!
        drawTasks.push({ prim, worldMat, bucketKey, nodeName: nm });
      }
    }
    if (n.children) {
      for (const c of n.children) walk(c, worldMat, grp, depth + 1);
    }
  }
  for (const r of scene.nodes) walk(r, identity, '', 0);

  // Measure total verts/indices per bucket for fast typed-array pre-allocation
  const counts = new Map();
  for (const t of drawTasks) {
    const posAcc = gltf.accessors[t.prim.attributes.POSITION];
    const idxCount = t.prim.indices !== undefined ? gltf.accessors[t.prim.indices].count : posAcc.count;
    let c = counts.get(t.bucketKey);
    if (!c) { c = { v: 0, i: 0 }; counts.set(t.bucketKey, c); }
    c.v += posAcc.count;
    c.i += idxCount;
  }

  for (const [key, c] of counts.entries()) {
    const b = getBucket(key);
    b.vArr = new Float32Array(c.v * 17);
    b.iArr = new Uint32Array(c.i);
    b.vPtr = 0;
    b.iPtr = 0;
    b.baseTex = null;
  }

  // Track smooth welded normals per part prefix (e.g. `head`, `torso`, `wpn`) so inverted-hull cartoon ink outlines have ZERO hard-edge cracks!
  const smoothAccumByPart = new Map();
  function getPartAccum(bucketKey) {
    const part = bucketKey.split('__')[0] || bucketKey;
    let m = smoothAccumByPart.get(part);
    if (!m) { m = new Map(); smoothAccumByPart.set(part, m); }
    return m;
  }

  // Fill typed arrays directly (zero GC pressure!)
  for (const t of drawTasks) {
    const b = buckets.get(t.bucketKey);
    const prim = t.prim;
    const pos = readAccessor(gltf, binBuffer, prim.attributes.POSITION);
    const norm = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, binBuffer, prim.attributes.NORMAL) : null;
    const uv = prim.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, binBuffer, prim.attributes.TEXCOORD_0) : null;
    const idx = prim.indices !== undefined ? readAccessor(gltf, binBuffer, prim.indices) : null;

    const mat = prim.material !== undefined ? gltf.materials[prim.material] : {};
    const pbr = mat.pbrMetallicRoughness || {};
    if (!b.baseTex && pbr.baseColorTexture !== undefined && gltf.textures) {
      const tDef = gltf.textures[pbr.baseColorTexture.index];
      if (tDef && tDef.source !== undefined && glTextures[tDef.source]) {
        b.baseTex = glTextures[tDef.source];
      }
    }
    let col = pbr.baseColorFactor ? [...pbr.baseColorFactor] : [0.7, 0.7, 0.7, 1];
    let met = pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.5;
    let rough = pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.35;
    const emVec = mat.emissiveFactor || [0, 0, 0];
    const rawMatName = mat.name || '';
    const matName = rawMatName.toLowerCase();
    // Boost emissive glow for glowing gems/eyes/lights so HDR Bloom makes them shine in night combat!
    let em = Math.max(emVec[0], emVec[1], emVec[2]) * 6.5;
    if (matName.includes('greenlight') || matName.includes('optic')) em = Math.max(em, 2.2);
    else if (matName.includes('emerald') || matName.includes('exhaust')) em = Math.max(em, 1.15);
    else if (matName.includes('redlight')) em = Math.max(em, 0.35);

    if (mapMaterial) {
      const mapped = mapMaterial(rawMatName, { col, met, rough, em }, t.nodeName);
      if (mapped) {
        col = mapped.col; met = mapped.met; rough = mapped.rough; em = mapped.em;
      }
    }

    const m = t.worldMat;
    const nm = normalMat3(m);
    const baseVertex = b.vPtr / 17;
    const vCount = pos.length / 3;
    const vArr = b.vArr;
    const accMap = getPartAccum(t.bucketKey);

    for (let i = 0; i < vCount; i++) {
      const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
      const wx = m[0] * px + m[4] * py + m[8] * pz + m[12];
      const wy = m[1] * px + m[5] * py + m[9] * pz + m[13];
      const wz = m[2] * px + m[6] * py + m[10] * pz + m[14];

      if (wx < globalMin[0]) globalMin[0] = wx;
      if (wy < globalMin[1]) globalMin[1] = wy;
      if (wz < globalMin[2]) globalMin[2] = wz;
      if (wx > globalMax[0]) globalMax[0] = wx;
      if (wy > globalMax[1]) globalMax[1] = wy;
      if (wz > globalMax[2]) globalMax[2] = wz;

      let nx = 0, ny = 1, nz = 0;
      if (norm) {
        const ox = norm[i * 3], oy = norm[i * 3 + 1], oz = norm[i * 3 + 2];
        nx = nm[0] * ox + nm[3] * oy + nm[6] * oz;
        ny = nm[1] * ox + nm[4] * oy + nm[7] * oz;
        nz = nm[2] * ox + nm[5] * oy + nm[8] * oz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
      }

      const ix = Math.round(wx * 500), iy = Math.round(wy * 500), iz = Math.round(wz * 500);
      const pk = ((ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)) | 0;
      let sum = accMap.get(pk);
      if (!sum) { sum = [nx, ny, nz]; accMap.set(pk, sum); }
      else { sum[0] += nx; sum[1] += ny; sum[2] += nz; }

      const o = b.vPtr;
      vArr[o] = wx; vArr[o + 1] = wy; vArr[o + 2] = wz;
      vArr[o + 3] = nx; vArr[o + 4] = ny; vArr[o + 5] = nz;
      vArr[o + 6] = col[0]; vArr[o + 7] = col[1]; vArr[o + 8] = col[2];
      vArr[o + 9] = met; vArr[o + 10] = rough; vArr[o + 11] = em;
      vArr[o + 12] = nx; vArr[o + 13] = ny; vArr[o + 14] = nz;
      vArr[o + 15] = uv ? uv[i * 2] : 0;
      vArr[o + 16] = uv ? uv[i * 2 + 1] : 0;
      b.vPtr += 17;
    }

    const iArr = b.iArr;
    if (idx) {
      for (let i = 0; i < idx.length; i++) {
        iArr[b.iPtr++] = baseVertex + idx[i];
      }
    } else {
      for (let i = 0; i < vCount; i++) {
        iArr[b.iPtr++] = baseVertex + i;
      }
    }
  }

  const groups = {};
  let totalTris = 0;
  for (const [key, b] of buckets.entries()) {
    // Write normalized welded smooth normals into loc 4 (offsets +12..+14) for seamless cartoon outlines
    const accMap = getPartAccum(key);
    const vArr = b.vArr;
    for (let o = 0; o < vArr.length; o += 17) {
      const ix = Math.round(vArr[o] * 500), iy = Math.round(vArr[o + 1] * 500), iz = Math.round(vArr[o + 2] * 500);
      const pk = ((ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)) | 0;
      const sum = accMap.get(pk);
      if (sum) {
        const l = Math.hypot(sum[0], sum[1], sum[2]);
        if (l > 1e-4) {
          vArr[o + 12] = sum[0] / l;
          vArr[o + 13] = sum[1] / l;
          vArr[o + 14] = sum[2] / l;
        }
      }
    }
    const gpu = uploadPBRBucket(gl, b.vArr, b.iArr, b.baseTex);
    groups[key] = gpu;
    totalTris += gpu.tris;
  }

  return {
    groups,
    totalTris,
    bounds: {
      min: globalMin,
      max: globalMax,
      size: [globalMax[0] - globalMin[0], globalMax[1] - globalMin[1], globalMax[2] - globalMin[2]],
      center: [
        (globalMin[0] + globalMax[0]) * 0.5,
        (globalMin[1] + globalMax[1]) * 0.5,
        (globalMin[2] + globalMax[2]) * 0.5,
      ],
    },
  };
}
