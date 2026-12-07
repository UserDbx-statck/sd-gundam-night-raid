// Standalone WebGL 2 HDR 360° Showcase Renderer for Guofeng Mecha Plan A vs Plan B Comparison
// Features: Electroplated Metallic Clearcoat Shading, Translucent Star-Glitter Crystal Pass,
// Optional Crisp Inverted-Hull Silhouette Outline, 2-Pass HDR Gaussian Bloom + ACES Filmic Tone Mapping.

import {
  mat4Create,
  mat4Identity,
  mat4Multiply,
  mat4Perspective,
  mat4LookAt,
  mat4Translate,
  mat4RotateY,
  mat4Scale,
  clamp,
} from './math.js';
import { SculptBuilder, buildPlanA_CaoRen, buildPlanB_MNMLuBu } from './guofeng-sculpt.js';

// ─── SHADERS ──────────────────────────────────────────────────────────────────

const SOLID_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec3 aCol;
layout(location = 3) in float aEm;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vNorm;
out vec3 vCol;
out float vEm;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  vCol = aCol;
  vEm = aEm;
  gl_Position = uViewProj * wp;
}
`;

const SOLID_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNorm;
in vec3 vCol;
in float vEm;

uniform vec3 uCamPos;
uniform int uLightMode; // 0 = Night Wasteland, 1 = Studio Toy-Kit
uniform vec3 uAccentA;
uniform vec3 uAccentB;
uniform vec3 uAccentPosA;
uniform vec3 uAccentPosB;

out vec4 outColor;

void main() {
  vec3 N = normalize(vNorm);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndv = max(dot(N, V), 0.001);

  // Convert sRGB vertex paint to linear space for physically rich metallic contrast
  vec3 albedo = pow(max(vCol, vec3(0.0001)), vec3(2.15));

  // Detect dark obsidian/gunmetal vs vibrant metallic electroplated armor
  float lum = dot(vCol, vec3(0.299, 0.587, 0.114));
  float sat = max(max(vCol.r, vCol.g), vCol.b) - min(min(vCol.r, vCol.g), vCol.b);
  float metallic = clamp(0.45 + sat * 0.65, 0.35, 0.92);

  vec3 color = vec3(0.0);

  if (uLightMode == 1) {
    // Clean Motor Nuclear studio photography softbox rig
    vec3 skyCol = vec3(0.30, 0.33, 0.38);
    vec3 gndCol = vec3(0.07, 0.08, 0.10);
    vec3 hemi = mix(gndCol, skyCol, N.y * 0.5 + 0.5);
    color += albedo * hemi * 1.15;

    // Key softbox (front-top-right)
    vec3 L1 = normalize(vec3(0.58, 0.78, 0.65));
    vec3 H1 = normalize(L1 + V);
    float diff1 = max(dot(N, L1), 0.0);
    float spec1 = pow(max(dot(N, H1), 0.0), 26.0);
    float coat1 = pow(max(dot(N, H1), 0.0), 110.0);
    color += albedo * diff1 * vec3(1.18, 1.15, 1.10);
    color += mix(vec3(1.0), albedo, metallic) * spec1 * 0.55 + vec3(1.0) * coat1 * 0.65;

    // Cool fill softbox (left-front)
    vec3 L2 = normalize(vec3(-0.75, 0.45, 0.45));
    vec3 H2 = normalize(L2 + V);
    float diff2 = max(dot(N, L2), 0.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 32.0);
    color += albedo * diff2 * vec3(0.55, 0.64, 0.78);
    color += mix(vec3(0.85, 0.92, 1.0), albedo, metallic) * spec2 * 0.32;

    // Crisp rim kicker from behind
    vec3 L3 = normalize(vec3(-0.25, 0.52, -0.82));
    vec3 H3 = normalize(L3 + V);
    float rimSpec = pow(max(dot(N, H3), 0.0), 20.0);
    float fresnel = pow(1.0 - ndv, 3.0);
    color += vec3(0.75, 0.85, 1.0) * (fresnel * 0.38 + rimSpec * 0.35);
  } else {
    // Dramatic Night Wasteland high-contrast lighting
    vec3 skyCol = vec3(0.08, 0.12, 0.21);
    vec3 gndCol = vec3(0.025, 0.03, 0.045);
    vec3 hemi = mix(gndCol, skyCol, N.y * 0.5 + 0.5);
    color += albedo * hemi * 1.25;

    // Cool moonlight key (top-front-right)
    vec3 L1 = normalize(vec3(0.45, 0.82, 0.52));
    vec3 H1 = normalize(L1 + V);
    float diff1 = max(dot(N, L1), 0.0);
    float spec1 = pow(max(dot(N, H1), 0.0), 24.0);
    float coat1 = pow(max(dot(N, H1), 0.0), 96.0);
    color += albedo * diff1 * vec3(0.82, 0.90, 1.12);
    color += mix(vec3(0.88, 0.94, 1.0), albedo, metallic) * spec1 * 0.62 + vec3(0.95, 0.98, 1.0) * coat1 * 0.75;

    // Warm fiery horizon fill (lower-left)
    vec3 L2 = normalize(vec3(-0.72, 0.22, 0.55));
    vec3 H2 = normalize(L2 + V);
    float diff2 = max(dot(N, L2), 0.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 28.0);
    color += albedo * diff2 * vec3(0.42, 0.26, 0.16);
    color += mix(vec3(1.0, 0.72, 0.45), albedo, metallic) * spec2 * 0.30;

    // Dynamic accent point lights (crystal wings / thruster bounce)
    vec3 dA = uAccentPosA - vWorldPos;
    float attA = 1.0 / (1.0 + dot(dA, dA) * 0.09);
    vec3 LA = normalize(dA);
    vec3 HA = normalize(LA + V);
    color += (albedo * max(dot(N, LA), 0.0) * 0.9 + mix(uAccentA, albedo, 0.4) * pow(max(dot(N, HA), 0.0), 30.0) * 0.55) * uAccentA * attA * 1.15;

    vec3 dB = uAccentPosB - vWorldPos;
    float attB = 1.0 / (1.0 + dot(dB, dB) * 0.09);
    vec3 LB = normalize(dB);
    vec3 HB = normalize(LB + V);
    color += (albedo * max(dot(N, LB), 0.0) * 0.9 + mix(uAccentB, albedo, 0.4) * pow(max(dot(N, HB), 0.0), 30.0) * 0.55) * uAccentB * attB * 1.15;

    // Sharp cyan/moon rim highlight for razor-crisp silhouette separation in the dark
    float fresnel = pow(1.0 - ndv, 2.8);
    color += mix(vec3(0.38, 0.70, 1.0), albedo * 1.4 + 0.2, 0.35) * fresnel * 0.55;
  }

  // Subtle metallic chrome reflection band along world Y normal for electroplated lacquer feel
  vec3 R = reflect(-V, N);
  float envBand = smoothstep(0.18, 0.65, R.y) * 0.16 + smoothstep(-0.15, 0.12, R.y) * smoothstep(0.32, 0.08, R.y) * 0.22;
  color += mix(vec3(0.9), albedo * 1.35, metallic) * envBand * (0.35 + lum * 0.65);

  // HDR Emissive parts (eyes, chest core, energy diamonds)
  if (vEm > 0.01) {
    color += albedo * vEm * 2.15;
  }

  outColor = vec4(color, 1.0);
}
`;

const OUTLINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uThickness;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vec3 wn = normalize(mat3(uModel) * aNorm);
  wp.xyz += wn * uThickness;
  gl_Position = uViewProj * wp;
}
`;

const OUTLINE_FS = `#version 300 es
precision highp float;
uniform int uLightMode;
out vec4 outColor;
void main() {
  vec3 c = uLightMode == 1 ? vec3(0.025, 0.028, 0.036) : vec3(0.008, 0.012, 0.022);
  outColor = vec4(c, 1.0);
}
`;

// Translucent Star-Glitter Crystal Shader (for MNP-XH02CE starry wings/blade & MNM-XH07 crystal spikes/halberd!)
const CRYSTAL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec3 aCol;
layout(location = 3) in float aEm;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNorm;
out vec3 vCol;
out float vEm;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNorm = normalize(mat3(uModel) * aNorm);
  vCol = aCol;
  vEm = aEm;
  gl_Position = uViewProj * wp;
}
`;

const CRYSTAL_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNorm;
in vec3 vCol;
in float vEm;

uniform vec3 uCamPos;
uniform float uTime;
uniform int uLightMode;

out vec4 outColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec3 N = normalize(vNorm);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndv = abs(dot(N, V));

  vec3 base = pow(max(vCol, vec3(0.001)), vec3(1.85));

  // Sharp glass/crystal specular facet glint
  vec3 L = normalize(vec3(0.5, 0.85, 0.55));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 72.0);
  float fresnel = pow(1.0 - ndv, 2.0);

  // Subtle star-glitter micro-sparkle suspended inside translucent crystal (MNP-XH02CE "星辰色" effect!)
  vec3 cell = floor(vLocalPos * 26.0);
  float h = hash31(cell);
  float viewPhase = sin(h * 45.0 + dot(V, vec3(12.0, 9.0, 14.0)) + uTime * 2.2);
  float sparkle = smoothstep(0.92, 0.995, h) * smoothstep(0.65, 1.0, viewPhase);

  float glowBoost = uLightMode == 1 ? 0.72 : 1.15;
  vec3 col = base * (0.48 + fresnel * 0.95 + vEm * 0.58 * glowBoost);
  col += vec3(0.95, 0.98, 1.0) * (spec * 1.1 + sparkle * 2.6);

  float alpha = clamp(0.46 + fresnel * 0.42 + spec * 0.25, 0.42, 0.94);
  outColor = vec4(col, alpha);
}
`;

// Stage Floor Shader (procedural wasteland / sleek studio mirror-slate + under-mech glow pools)
const FLOOR_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aXZ;
uniform mat4 uViewProj;
out vec3 vWorldPos;
void main() {
  vWorldPos = vec3(aXZ.x, 0.0, aXZ.y);
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}
`;

const FLOOR_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;

uniform int uLightMode;
uniform float uTime;
uniform vec2 uPedA;
uniform vec2 uPedB;
uniform float uShowA;
uniform float uShowB;

out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 p = vWorldPos.xz;
  float dist = length(p);
  float fade = smoothstep(32.0, 4.0, dist);

  // Fine tactical grid + subtle cracked surface grain
  vec2 g = abs(fract(p * 0.5 - 0.5) - 0.5) / fwidth(p * 0.5);
  float gridLine = 1.0 - min(min(g.x, g.y), 1.0);
  float grain = hash21(floor(p * 7.5)) * 0.015;

  vec3 col;
  if (uLightMode == 1) {
    // Clean Motor Nuclear dark-slate glossy studio backdrop floor
    col = mix(vec3(0.055, 0.062, 0.075), vec3(0.115, 0.125, 0.145), fade) + grain * 0.35;
    col += vec3(0.10, 0.12, 0.16) * gridLine * fade * 0.22;
  } else {
    // Deep moody night wasteland floor
    col = mix(vec3(0.008, 0.012, 0.022), vec3(0.024, 0.032, 0.052), fade) + grain;
    col += vec3(0.04, 0.14, 0.24) * gridLine * fade * 0.42;
  }

  // Holographic turntable base glow rings under active pedestals
  float pulse = 0.88 + 0.12 * sin(uTime * 2.4);
  if (uShowA > 0.5) {
    float rA = length(p - uPedA);
    float ringA1 = exp(-pow((rA - 2.02) * 14.0, 2.0));
    float ringA2 = exp(-pow((rA - 2.38) * 18.0, 2.0));
    float poolA = exp(-rA * rA * 0.14);
    col += vec3(0.45, 0.32, 1.0) * ringA1 * 0.95 * pulse;
    col += vec3(1.0, 0.48, 0.14) * ringA2 * 0.55;
    col += vec3(0.28, 0.16, 0.55) * poolA * (uLightMode == 1 ? 0.12 : 0.32);
  }
  if (uShowB > 0.5) {
    float rB = length(p - uPedB);
    float ringB1 = exp(-pow((rB - 2.02) * 14.0, 2.0));
    float ringB2 = exp(-pow((rB - 2.38) * 18.0, 2.0));
    float poolB = exp(-rB * rB * 0.14);
    col += vec3(0.12, 0.86, 1.0) * ringB1 * 0.95 * pulse;
    col += vec3(1.0, 0.16, 0.18) * ringB2 * 0.55;
    col += vec3(0.10, 0.40, 0.52) * poolB * (uLightMode == 1 ? 0.12 : 0.32);
  }

  outColor = vec4(col, 1.0);
}
`;

// Fullscreen Quad Vertex Shader (for Bloom + ACES Composite)
const QUAD_VS = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUV;
void main() {
  vec2 p = POS[gl_VertexID];
  vUV = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uScene;
out vec4 outColor;
void main() {
  vec3 c = texture(uScene, vUV).rgb;
  float br = max(max(c.r, c.g), c.b);
  float soft = clamp((br - 0.85) / 0.55, 0.0, 1.0);
  outColor = vec4(c * soft * soft, 1.0);
}
`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 outColor;
void main() {
  const float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 sum = texture(uTex, vUV).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uDir * float(i) * 1.65;
    sum += texture(uTex, vUV + off).rgb * w[i];
    sum += texture(uTex, vUV - off).rgb * w[i];
  }
  outColor = vec4(sum, 1.0);
}
`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform int uLightMode;
out vec4 outColor;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 hdr = texture(uScene, vUV).rgb;
  vec3 bloom = texture(uBloom, vUV).rgb;
  float bloomAmt = uLightMode == 1 ? 0.30 : 0.62;
  vec3 col = hdr + bloom * bloomAmt;

  // Subtle camera vignette
  vec2 d = vUV - 0.5;
  col *= 1.0 - dot(d, d) * (uLightMode == 1 ? 0.25 : 0.42);

  col = aces(col * (uLightMode == 1 ? 1.05 : 1.08));
  col = pow(col, vec3(1.0 / 2.2));
  outColor = vec4(col, 1.0);
}
`;

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link error');
  }
  return p;
}

function buildPedestal(gl, ringCol) {
  const b = new SculptBuilder();
  const dark = [0.09, 0.10, 0.14];
  const slate = [0.16, 0.18, 0.24];
  b.addLoft(0, 0, 0, [
    { y: -0.22, rx: 1.92, rz: 1.92, col: dark },
    { y: -0.05, rx: 1.72, rz: 1.72, col: slate },
    { y: 0.0, rx: 1.56, rz: 1.56, col: dark },
  ], 24, 0, false);
  // Subtle glowing accent trim ring around the top bevel
  b.addLoft(0, 0, 0, [
    { y: -0.045, rx: 1.735, rz: 1.735, col: ringCol },
    { y: -0.025, rx: 1.70, rz: 1.70, col: ringCol },
  ], 24, 1.55, false);
  return b.upload(gl);
}

// ─── MAIN SHOWCASE APP ────────────────────────────────────────────────────────

export function initShowcase(canvas, uiCallbacks = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) {
    throw new Error('WebGL 2 is not supported in this browser.');
  }

  const floatExt = gl.getExtension('EXT_color_buffer_float');
  const halfFloatExt = gl.getExtension('EXT_color_buffer_half_float');
  const texLinear = gl.getExtension('OES_texture_float_linear');
  const hdrFormat = floatExt ? gl.RGBA16F : (halfFloatExt ? gl.RGBA16F : gl.RGBA8);
  const hdrType = hdrFormat === gl.RGBA16F ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const hdrFilter = (hdrFormat === gl.RGBA8 || texLinear || hdrType === gl.HALF_FLOAT) ? gl.LINEAR : gl.NEAREST;

  // Programs
  const progSolid = createProgram(gl, SOLID_VS, SOLID_FS);
  const progOutline = createProgram(gl, OUTLINE_VS, OUTLINE_FS);
  const progCrystal = createProgram(gl, CRYSTAL_VS, CRYSTAL_FS);
  const progFloor = createProgram(gl, FLOOR_VS, FLOOR_FS);
  const progBright = createProgram(gl, QUAD_VS, BRIGHT_FS);
  const progBlur = createProgram(gl, QUAD_VS, BLUR_FS);
  const progComp = createProgram(gl, QUAD_VS, COMPOSITE_FS);

  // Uniform locations
  const uSolid = {
    model: gl.getUniformLocation(progSolid, 'uModel'),
    vp: gl.getUniformLocation(progSolid, 'uViewProj'),
    cam: gl.getUniformLocation(progSolid, 'uCamPos'),
    mode: gl.getUniformLocation(progSolid, 'uLightMode'),
    accA: gl.getUniformLocation(progSolid, 'uAccentA'),
    accB: gl.getUniformLocation(progSolid, 'uAccentB'),
    accPosA: gl.getUniformLocation(progSolid, 'uAccentPosA'),
    accPosB: gl.getUniformLocation(progSolid, 'uAccentPosB'),
  };
  const uOutline = {
    model: gl.getUniformLocation(progOutline, 'uModel'),
    vp: gl.getUniformLocation(progOutline, 'uViewProj'),
    thick: gl.getUniformLocation(progOutline, 'uThickness'),
    mode: gl.getUniformLocation(progOutline, 'uLightMode'),
  };
  const uCrystal = {
    model: gl.getUniformLocation(progCrystal, 'uModel'),
    vp: gl.getUniformLocation(progCrystal, 'uViewProj'),
    cam: gl.getUniformLocation(progCrystal, 'uCamPos'),
    time: gl.getUniformLocation(progCrystal, 'uTime'),
    mode: gl.getUniformLocation(progCrystal, 'uLightMode'),
  };
  const uFloor = {
    vp: gl.getUniformLocation(progFloor, 'uViewProj'),
    mode: gl.getUniformLocation(progFloor, 'uLightMode'),
    time: gl.getUniformLocation(progFloor, 'uTime'),
    pedA: gl.getUniformLocation(progFloor, 'uPedA'),
    pedB: gl.getUniformLocation(progFloor, 'uPedB'),
    showA: gl.getUniformLocation(progFloor, 'uShowA'),
    showB: gl.getUniformLocation(progFloor, 'uShowB'),
  };

  // Build both sculpted 3D Guofeng Mecha models + twin pedestals!
  const modelA = buildPlanA_CaoRen(gl);
  const modelB = buildPlanB_MNMLuBu(gl);
  const pedA = buildPedestal(gl, [0.58, 0.36, 1.0]);
  const pedB = buildPedestal(gl, [0.16, 0.88, 1.0]);

  // Floor quad VAO
  const floorVao = gl.createVertexArray();
  const floorVbo = gl.createBuffer();
  gl.bindVertexArray(floorVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, floorVbo);
  const S = 38;
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-S, -S, S, -S, S, S, -S, -S, S, S, -S, S]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const emptyVao = gl.createVertexArray();

  // FBOs for HDR + Bloom
  let sceneFbo = null, sceneTex = null, sceneDepth = null;
  let bloomFboA = null, bloomTexA = null, bloomFboB = null, bloomTexB = null;
  let fboW = 0, fboH = 0, bw = 0, bh = 0;

  function makeTex(w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, hdrFormat, w, h, 0, gl.RGBA, hdrType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, hdrFilter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, hdrFilter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function resizeFBOs(w, h) {
    if (w === fboW && h === fboH) return;
    fboW = w; fboH = h;
    bw = Math.max(2, w >> 1);
    bh = Math.max(2, h >> 1);

    if (sceneFbo) {
      gl.deleteFramebuffer(sceneFbo); gl.deleteTexture(sceneTex); gl.deleteRenderbuffer(sceneDepth);
      gl.deleteFramebuffer(bloomFboA); gl.deleteTexture(bloomTexA);
      gl.deleteFramebuffer(bloomFboB); gl.deleteTexture(bloomTexB);
    }

    sceneFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    sceneTex = makeTex(w, h);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
    sceneDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, sceneDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, sceneDepth);

    bloomFboA = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA);
    bloomTexA = makeTex(bw, bh);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bloomTexA, 0);

    bloomFboB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboB);
    bloomTexB = makeTex(bw, bh);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bloomTexB, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Interactive Showcase State
  const state = {
    viewMode: 'split',   // 'split' | 'planA' | 'planB'
    lightMode: 0,        // 0 = Night Wasteland, 1 = Studio
    outline: true,
    autoRotate: true,
    camPreset: 'hero',

    // Orbit camera (current & target for silky damping)
    yaw: 0.28,
    pitch: 0.20,
    dist: 13.4,
    targetY: 2.15,

    tYaw: 0.28,
    tPitch: 0.20,
    tDist: 13.4,
    tTargetY: 2.15,

    modelSpin: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  };

  function applyPreset(preset) {
    state.camPreset = preset;
    const isSplit = state.viewMode === 'split';
    const baseY = state.viewMode === 'planB' ? 1.76 : (state.viewMode === 'planA' ? 2.38 : 2.15);

    if (preset === 'hero') {
      state.tYaw = 0.28;
      state.tPitch = 0.20;
      state.tDist = isSplit ? 13.4 : (state.viewMode === 'planB' ? 8.8 : 9.8);
      state.tTargetY = baseY;
      state.autoRotate = true;
    } else if (preset === 'front') {
      state.tYaw = 0.0;
      state.tPitch = 0.14;
      state.tDist = isSplit ? 13.0 : (state.viewMode === 'planB' ? 8.4 : 9.4);
      state.tTargetY = baseY;
      state.autoRotate = false;
      state.modelSpin = 0;
    } else if (preset === 'back') {
      state.tYaw = Math.PI - 0.28;
      state.tPitch = 0.22;
      state.tDist = isSplit ? 13.6 : (state.viewMode === 'planB' ? 9.0 : 10.0);
      state.tTargetY = baseY;
      state.autoRotate = false;
      state.modelSpin = 0;
    } else if (preset === 'game56') {
      // Exact ~56° steep top-down bird's-eye angle matching SD GUNDAM NIGHT RAID in-game camera!
      state.tYaw = 0.24;
      state.tPitch = (56 * Math.PI) / 180;
      state.tDist = isSplit ? 18.8 : 15.8;
      state.tTargetY = 1.1;
      state.autoRotate = true;
    }
    if (uiCallbacks.onStateChange) uiCallbacks.onStateChange(state);
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    applyPreset(state.camPreset);
  }

  function setLightMode(m) {
    state.lightMode = m;
    if (uiCallbacks.onStateChange) uiCallbacks.onStateChange(state);
  }

  function setAutoRotate(v) {
    state.autoRotate = v;
    if (uiCallbacks.onStateChange) uiCallbacks.onStateChange(state);
  }

  function setOutline(v) {
    state.outline = v;
    if (uiCallbacks.onStateChange) uiCallbacks.onStateChange(state);
  }

  // Pointer 360° Orbit + Wheel Zoom
  canvas.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.autoRotate = false;
    canvas.setPointerCapture(e.pointerId);
    if (uiCallbacks.onStateChange) uiCallbacks.onStateChange(state);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.tYaw -= dx * 0.0085;
    state.tPitch = clamp(state.tPitch + dy * 0.007, 0.04, 1.44);
  });

  const endDrag = () => { state.dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.tDist = clamp(state.tDist * (1 + e.deltaY * 0.0011), 3.6, 26.0);
  }, { passive: false });

  // Resize handling
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(2, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    resizeFBOs(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  // Scratch matrices
  const proj = mat4Create();
  const view = mat4Create();
  const vp = mat4Create();
  const mMat = mat4Create();

  function drawBucket(bucket) {
    if (!bucket || !bucket.count) return;
    gl.bindVertexArray(bucket.vao);
    gl.drawArrays(gl.TRIANGLES, 0, bucket.count);
  }

  let lastTs = performance.now();
  let elapsed = 0;

  function render(now) {
    const dt = Math.min((now - lastTs) * 0.001, 0.05);
    lastTs = now;
    elapsed += dt;

    resize();

    // Smooth camera damping
    const k = 1 - Math.exp(-dt * 8.5);
    if (state.autoRotate && !state.dragging) {
      state.tYaw += dt * 0.34;
    }
    state.yaw += (state.tYaw - state.yaw) * k;
    state.pitch += (state.tPitch - state.pitch) * k;
    state.dist += (state.tDist - state.dist) * k;
    state.targetY += (state.tTargetY - state.targetY) * k;

    const cp = Math.cos(state.pitch);
    const sp = Math.sin(state.pitch);
    const camX = Math.sin(state.yaw) * cp * state.dist;
    const camY = state.targetY + sp * state.dist;
    const camZ = Math.cos(state.yaw) * cp * state.dist;

    const aspect = canvas.width / Math.max(1, canvas.height);
    mat4Perspective(proj, (38 * Math.PI) / 180, aspect, 0.2, 120);
    mat4LookAt(view, camX, camY, camZ, 0, state.targetY, 0, 0, 1, 0);
    mat4Multiply(vp, proj, view);

    // Positions of models & pedestals
    const showA = state.viewMode === 'split' || state.viewMode === 'planA';
    const showB = state.viewMode === 'split' || state.viewMode === 'planB';
    const posAX = state.viewMode === 'split' ? -2.85 : 0.0;
    const posBX = state.viewMode === 'split' ? 2.85 : 0.0;
    const bobA = Math.sin(elapsed * 2.1) * 0.032;
    const bobB = Math.sin(elapsed * 2.1 + 1.4) * 0.028;

    // ─── PASS 1: HDR SCENE ───
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.viewport(0, 0, fboW, fboH);
    if (state.lightMode === 1) {
      gl.clearColor(0.085, 0.095, 0.118, 1.0);
    } else {
      gl.clearColor(0.008, 0.012, 0.024, 1.0);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // 1A. Floor Plane
    gl.disable(gl.CULL_FACE);
    gl.useProgram(progFloor);
    gl.uniformMatrix4fv(uFloor.vp, false, vp);
    gl.uniform1i(uFloor.mode, state.lightMode);
    gl.uniform1f(uFloor.time, elapsed);
    gl.uniform2f(uFloor.pedA, posAX, 0);
    gl.uniform2f(uFloor.pedB, posBX, 0);
    gl.uniform1f(uFloor.showA, showA ? 1 : 0);
    gl.uniform1f(uFloor.showB, showB ? 1 : 0);
    gl.bindVertexArray(floorVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Build model matrices
    const drawList = [];
    if (showA) {
      const mPed = mat4Create();
      mat4Identity(mPed);
      mat4Translate(mPed, mPed, posAX, 0.22, 0);

      const mMech = mat4Create();
      mat4Identity(mMech);
      mat4Translate(mMech, mMech, posAX, 0.22 + bobA, 0);
      mat4RotateY(mMech, mMech, state.modelSpin);
      drawList.push({ ped: pedA, mech: modelA, mPed, mMech, outlineThick: 0.014 });
    }
    if (showB) {
      const mPed = mat4Create();
      mat4Identity(mPed);
      mat4Translate(mPed, mPed, posBX, 0.22, 0);

      const mMech = mat4Create();
      mat4Identity(mMech);
      mat4Translate(mMech, mMech, posBX, 0.22 + bobB, 0);
      mat4RotateY(mMech, mMech, state.modelSpin);
      // Slight scale boost in split view so MNM's 2.5-head Chibi form commands comparable visual weight on its pedestal
      const scB = state.viewMode === 'split' ? 1.08 : 1.0;
      mat4Scale(mMech, mMech, scB, scB, scB);
      drawList.push({ ped: pedB, mech: modelB, mPed, mMech, outlineThick: 0.015 });
    }

    // 1B. Solid Electroplated Metallic Armor + Pedestals
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.useProgram(progSolid);
    gl.uniformMatrix4fv(uSolid.vp, false, vp);
    gl.uniform3f(uSolid.cam, camX, camY, camZ);
    gl.uniform1i(uSolid.mode, state.lightMode);
    // Star-violet accent near Plan A & ice-cyan accent near Plan B
    gl.uniform3f(uSolid.accA, 0.72, 0.34, 1.0);
    gl.uniform3f(uSolid.accB, 0.18, 0.92, 1.0);
    gl.uniform3f(uSolid.accPosA, posAX, 2.8, -1.6);
    gl.uniform3f(uSolid.accPosB, posBX, 2.2, 1.4);

    for (const item of drawList) {
      gl.uniformMatrix4fv(uSolid.model, false, item.mPed);
      drawBucket(item.ped.solid);

      gl.uniformMatrix4fv(uSolid.model, false, item.mMech);
      drawBucket(item.mech.solid);
    }

    // 1C. Optional Inverted-Hull Mecha Silhouette Outlines
    if (state.outline) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.useProgram(progOutline);
      gl.uniformMatrix4fv(uOutline.vp, false, vp);
      gl.uniform1i(uOutline.mode, state.lightMode);
      for (const item of drawList) {
        gl.uniformMatrix4fv(uOutline.model, false, item.mMech);
        gl.uniform1f(uOutline.thick, item.outlineThick);
        drawBucket(item.mech.solid);
      }
      gl.cullFace(gl.BACK);
    }

    // 1D. Translucent Star-Glitter Crystal Effect Parts (wings, blades, shoulder crystal flames!)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(progCrystal);
    gl.uniformMatrix4fv(uCrystal.vp, false, vp);
    gl.uniform3f(uCrystal.cam, camX, camY, camZ);
    gl.uniform1f(uCrystal.time, elapsed);
    gl.uniform1i(uCrystal.mode, state.lightMode);

    for (const item of drawList) {
      gl.uniformMatrix4fv(uCrystal.model, false, item.mMech);
      drawBucket(item.mech.crystal);
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // ─── PASS 2: BLOOM BRIGHT EXTRACT + 2-PASS GAUSSIAN BLUR ───
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(emptyVao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA);
    gl.viewport(0, 0, bw, bh);
    gl.useProgram(progBright);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(progBlur);
    const uBlurDir = gl.getUniformLocation(progBlur, 'uDir');
    for (let pass = 0; pass < 2; pass++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboB);
      gl.bindTexture(gl.TEXTURE_2D, bloomTexA);
      gl.uniform2f(uBlurDir, 1.0 / bw, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA);
      gl.bindTexture(gl.TEXTURE_2D, bloomTexB);
      gl.uniform2f(uBlurDir, 0.0, 1.0 / bh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ─── PASS 3: ACES FILMIC TONE MAPPING COMPOSITE ───
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(progComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(gl.getUniformLocation(progComp, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomTexA);
    gl.uniform1i(gl.getUniformLocation(progComp, 'uBloom'), 1);
    gl.uniform1i(gl.getUniformLocation(progComp, 'uLightMode'), state.lightMode);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);

  const api = {
    state,
    stats: {
      planATris: Math.round((modelA.solid.count + modelA.crystal.count) / 3),
      planBTris: Math.round((modelB.solid.count + modelB.crystal.count) / 3),
    },
    setViewMode,
    applyPreset,
    setLightMode,
    setAutoRotate,
    setOutline,
  };
  window.__showcase = api;
  return api;
}
