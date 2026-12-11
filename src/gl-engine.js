// Zero-Dependency WebGL 2 High-End 3D Renderer + Night Normal-Mapped Terrain + HDR Bloom Pipeline
//
// Features:
// - Real 3D geometry with per-vertex color/emissive, Fresnel rim lighting, cold moonlight & 24 dynamic 3D point lights!
// - Inverted-hull crisp 3D dark silhouette outline pass for Q-version SD mechs (HD-2D anime mecha punch!)
// - High-res procedural Normal-Mapped cracked desert/ash wasteland + real-time GPU scorched drift-track decal canvas!
// - 3D additive & alpha-blended volumetric ribbon trails (saber arcs, thruster contrails, curling missile smoke, lasers)
// - Soft lit volumetric dust & smoke billboards that glow dynamically from nearby thrusters & explosions!
// - Multi-pass HDR Gaussian Bloom + ACES Filmic Tone Mapping + Vignette + Chromatic Aberration + Optional HD-2D Pixelate mode!

import { mat4Create, mat4Multiply } from './math.js';

const MAX_LIGHTS = 24;

// ─── SHADER SOURCES ──────────────────────────────────────────────────────────

const SHADOW_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uLightVP;
uniform mat4 uModel;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}
`;

const SHADOW_FS = `#version 300 es
precision highp float;
void main() {}
`;

const MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec3 aCol;
layout(location=3) in float aEmissive;

uniform mat4 uVP;
uniform mat4 uModel;
uniform float uOutlineExpand;

out vec3 vWorldPos;
out vec3 vNorm;
out vec3 vCol;
out float vEmissive;

void main() {
  vec4 wp = uModel * vec4(aPos + aNorm * uOutlineExpand, 1.0);
  vWorldPos = wp.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  vCol = aCol;
  vEmissive = aEmissive;
  gl_Position = uVP * wp;
}
`;

const MESH_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNorm;
in vec3 vCol;
in float vEmissive;

uniform vec3 uCamPos;
uniform vec3 uTint;
uniform vec4 uColorReplace; // rgb = target linear color, a = replace mix (0 = original)
uniform vec3 uPbrOverride;  // x = metallic, y = roughness, z = override mix (0 = original)
uniform float uEmissiveBoost; // extra HDR emissive intensity (0 = original, >0 = elemental glow!)
uniform float uFlash;
uniform float uAlpha;
uniform float uOutlineMode;
uniform int uLightCount;
uniform vec4 uLightPosRad[${MAX_LIGHTS}]; // xyz = pos, w = radius
uniform vec4 uLightColInt[${MAX_LIGHTS}]; // rgb = color, a = intensity
uniform mat4 uLightVP;
uniform sampler2D uShadowTex;
uniform float uUseShadow;

out vec4 fragColor;

float sampleMeshShadow(vec3 wp, vec3 N) {
  if (uUseShadow < 0.5) return 1.0;
  vec4 lp = uLightVP * vec4(wp + N * 0.24, 1.0);
  vec3 sc = lp.xyz / max(0.0001, lp.w) * 0.5 + 0.5;
  if (sc.x < 0.01 || sc.x > 0.99 || sc.y < 0.01 || sc.y > 0.99 || sc.z > 0.99) return 1.0;
  float texel = 1.0 / 1024.0;
  float lit = 0.0;
  for (int ox = -1; ox <= 1; ox += 2) {
    for (int oy = -1; oy <= 1; oy += 2) {
      float d = texture(uShadowTex, sc.xy + vec2(float(ox), float(oy)) * texel * 1.35).r;
      lit += (sc.z - 0.0045 <= d) ? 1.0 : 0.0;
    }
  }
  return mix(0.42, 1.0, lit * 0.25);
}

void main() {
  if (uOutlineMode > 0.5) {
    fragColor = vec4(0.03, 0.04, 0.06, uAlpha);
    return;
  }

  vec3 N = normalize(vNorm);
  vec3 V = normalize(uCamPos - vWorldPos);

  // Base armor color with optional tint
  vec3 albedo = vCol * uTint;

  // Emissive parts (eyes, vernier glow, beam saber core) bypass shadow & go straight into HDR!
  if (vEmissive > 0.05) {
    vec3 em = albedo * (1.0 + vEmissive * 2.4);
    em = mix(em, vec3(3.2, 3.0, 2.8), uFlash);
    fragColor = vec4(em, uAlpha);
    return;
  }

  // Cold atmospheric night moonlight key light + deep shadow fill (true linear-space night values!)
  vec3 Lmoon = normalize(vec3(-0.45, 0.85, -0.35));
  float ndl = dot(N, Lmoon);
  // Crisp anime mecha armor shading: stepped metallic key transition + smooth grazing wrap
  float diffBand = mix(0.14, 0.78, smoothstep(-0.22, 0.45, ndl));
  float celBoost = smoothstep(0.32, 0.38, ndl) * 0.14;
  vec3 Hmoon = normalize(Lmoon + V);
  float ndh = max(0.0, dot(N, Hmoon));
  // Richer metallic specular contrast: sharper highlight on beveled armor panels & gold/steel trim
  float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
  float metalHint = smoothstep(0.14, 0.55, lum);
  float specTight = pow(ndh, mix(24.0, 56.0, metalHint)) * mix(0.22, 0.58, metalHint);
  float specBroad = pow(ndh, 12.0) * 0.12 * metalHint;

  // Deep moody night ambient (keeps dark basalt rocks dark & white SD Gundam crisp!)
  float sh = sampleMeshShadow(vWorldPos, N);
  vec3 ambient = mix(vec3(0.014, 0.020, 0.034), vec3(0.048, 0.066, 0.102), N.y * 0.5 + 0.5);
  vec3 specTint = mix(vec3(0.38, 0.50, 0.70), albedo * 0.65 + vec3(0.45, 0.58, 0.78), metalHint * 0.55);
  vec3 col = albedo * (ambient + vec3(0.29, 0.37, 0.52) * (diffBand + celBoost) * sh) + specTint * (specTight + specBroad) * sh;

  // Crisp Fresnel rim light so dark mechs & rocks silhouette sharply against dark night terrain!
  float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2);
  col += mix(vec3(0.16, 0.28, 0.46), vec3(0.28, 0.46, 0.72), metalHint) * rim * 0.54;

  // Dynamic 3D combat point lights (cyan thrusters, explosions, neon saber, beams!)
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec3 lPos = uLightPosRad[i].xyz;
    float lRad = uLightPosRad[i].w;
    vec3 lVec = lPos - vWorldPos;
    float dist = length(lVec);
    if (dist < lRad) {
      vec3 L = lVec / max(dist, 0.001);
      float att = 1.0 - dist / lRad;
      att = att * att * uLightColInt[i].a;
      float ld = max(0.14, dot(N, L) * 0.86 + 0.14);
      vec3 H = normalize(L + V);
      float sp = pow(max(0.0, dot(N, H)), mix(20.0, 42.0, metalHint)) * mix(0.36, 0.78, metalHint);
      col += (albedo * ld + vec3(sp * 0.65)) * uLightColInt[i].rgb * att * 0.58;
    }
  }

  // Hit-flash white-hot metallic impact + Midnight Atmospheric Distance Fog (seamless EXVS horizon!)
  col = mix(col, vec3(2.8, 2.7, 2.5), uFlash);
  float fogD = length(uCamPos - vWorldPos);
  float fogF = smoothstep(76.0, 175.0, fogD);
  col = mix(col, vec3(0.025, 0.036, 0.056), fogF * 0.92);
  fragColor = vec4(col, uAlpha);
}
`;

// High-Craft PBR Clearcoat Shader for Modular .glb Mecha Models (24 Dynamic Night Point Lights + HDR Bloom!)
const PBR_GLB_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec3 aCol;
layout(location=3) in vec3 aPbr; // x=metallic, y=roughness, z=emissive
layout(location=4) in vec3 aSmoothNorm; // welded smooth normal for watertight 3D cartoon black outlines
layout(location=5) in vec2 aUV;

uniform mat4 uVP;
uniform mat4 uModel;
uniform vec3 uCamPos;
uniform float uOutlineExpand;

out vec3 vWorldPos;
out vec3 vNorm;
out vec3 vCol;
out vec3 vPbr;
out vec2 vUV;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vec3 wn = normalize(mat3(uModel) * aNorm);
  if (uOutlineExpand > 0.0001) {
    vec3 sn = normalize(mat3(uModel) * aSmoothNorm);
    float camDist = length(uCamPos - wp.xyz);
    // Distance-compensated world thickness so ink line stays crisp both close-up & in bird's-eye 3v3 combat!
    float distScale = clamp(camDist / 12.0, 0.72, 2.45);
    wp.xyz += sn * (uOutlineExpand * distScale);
  }
  vWorldPos = wp.xyz;
  vNorm = wn;
  vCol = aCol;
  vPbr = aPbr;
  vUV = aUV;
  gl_Position = uVP * wp;
}
`;

const PBR_GLB_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNorm;
in vec3 vCol;
in vec3 vPbr;
in vec2 vUV;

uniform vec3 uCamPos;
uniform sampler2D uBaseTex;
uniform float uHasBaseTex;
uniform vec3 uTint;
uniform vec4 uColorReplace; // rgb = target linear color, a = replace mix (0 = original)
uniform vec3 uPbrOverride;  // x = metallic (or 1.0 = anime cel in flat mode), y = roughness, z = override mix (>1.5 = flat/anime)
uniform float uEmissiveBoost; // extra HDR emissive intensity (0 = original, >0 = elemental glow!)
uniform float uOutlineMode;
uniform float uFlash;
uniform float uAlpha;
uniform int uLightCount;
uniform vec4 uLightPosRad[${MAX_LIGHTS}];
uniform vec4 uLightColInt[${MAX_LIGHTS}];
uniform mat4 uLightVP;
uniform sampler2D uShadowTex;
uniform float uUseShadow;

out vec4 fragColor;

float samplePbrShadow(vec3 wp, vec3 N) {
  if (uUseShadow < 0.5) return 1.0;
  vec4 lp = uLightVP * vec4(wp + N * 0.24, 1.0);
  vec3 sc = lp.xyz / max(0.0001, lp.w) * 0.5 + 0.5;
  if (sc.x < 0.01 || sc.x > 0.99 || sc.y < 0.01 || sc.y > 0.99 || sc.z > 0.99) return 1.0;
  float texel = 1.0 / 1024.0;
  float lit = 0.0;
  for (int ox = -1; ox <= 1; ox += 2) {
    for (int oy = -1; oy <= 1; oy += 2) {
      float d = texture(uShadowTex, sc.xy + vec2(float(ox), float(oy)) * texel * 1.35).r;
      lit += (sc.z - 0.0045 <= d) ? 1.0 : 0.0;
    }
  }
  return mix(0.32, 1.0, lit * 0.25);
}

vec3 evalPBR(vec3 N, vec3 V, vec3 L, vec3 lCol, vec3 albedo, float met, float rough) {
  vec3 H = normalize(L + V);
  float ndl = max(dot(N, L), 0.0);
  if (ndl <= 0.0) return vec3(0.0);
  float ndh = max(dot(N, H), 0.0);
  float vdh = max(dot(V, H), 0.0);
  vec3 F0 = mix(vec3(0.04), albedo, met);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
  float specPow = mix(150.0, 16.0, rough * rough);
  float specNorm = (specPow + 8.0) / 25.1327;
  vec3 spec = F * pow(ndh, specPow) * specNorm * 0.42;
  float coat = pow(ndh, 108.0) * 0.42;
  vec3 diff = albedo * (1.0 - met * 0.82) * 0.96;
  return (diff + spec + vec3(coat)) * lCol * ndl;
}

void main() {
  if (uOutlineMode > 0.5) {
    // Crisp deep anime ink outline (never blooms)
    fragColor = vec4(0.008, 0.011, 0.018, 1.0);
    return;
  }

  vec3 N = normalize(vNorm);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndv = max(dot(N, V), 0.001);

  // Ghost afterimage translucent holographic trail
  if (uAlpha < 0.98) {
    float rim = pow(1.0 - ndv, 2.0);
    vec3 gCol = uTint * (0.45 + rim * 1.65);
    fragColor = vec4(gCol, uAlpha * (0.35 + rim * 0.65));
    return;
  }

  vec3 texCol = uHasBaseTex > 0.5 ? pow(texture(uBaseTex, vUV).rgb, vec3(2.2)) : vec3(1.0);
  vec3 albedo = vCol * texCol * uTint; // Linear RGB directly from glTF 2.0 + embedded enamel texture!
  bool isFlatSolid = uPbrOverride.z > 1.5;
  if (uColorReplace.a > 0.001) {
    if (isFlatSolid) {
      // Pure solid color replacement: exact chosen color with zero texture/luminance mottling!
      albedo = mix(albedo, uColorReplace.rgb, uColorReplace.a);
    } else {
      // Preserve subtle panel-to-panel shade variation (e.g. ruby vs red, ivory vs white) while replacing base color!
      float origLum = dot(vCol, vec3(0.299, 0.587, 0.114));
      float shadeMod = clamp(0.74 + origLum * 0.42, 0.72, 1.14);
      albedo = mix(albedo, uColorReplace.rgb * shadeMod, uColorReplace.a);
    }
  }

  // Pure Solid Flat / Anime Cel Mode (纯色无光 / 二次元赛璐璐) + Basalt Env Rock Mode (uPbrOverride.z > 2.5)!
  // Zero specular, zero clearcoat, zero metallic sheen, zero rim glow, zero body emissive!
  if (isFlatSolid) {
    bool isEnvRock = uPbrOverride.z > 2.5;
    vec3 Lkey = isEnvRock ? normalize(vec3(-0.42, 0.72, -0.52)) : normalize(vec3(-0.35, 0.86, 0.44));
    vec3 Lfill = normalize(vec3(0.55, 0.25, -0.68));
    bool isAnimeCel = uPbrOverride.x > 0.5;
    vec3 col;
    if (isEnvRock) {
      // Sculpted dark night basalt rock shading: deep charcoal mood matching night desert + crisp moonlight facets + real-time shadow map + combat lights!
      float sh = samplePbrShadow(vWorldPos, N);
      float ndl = max(0.0, dot(N, Lkey));
      float celStep = isAnimeCel ? mix(0.20, 1.0, smoothstep(0.08, 0.24, ndl)) : (0.20 + 0.80 * ndl);
      vec3 rockAmb = mix(vec3(0.075, 0.092, 0.125), vec3(0.145, 0.178, 0.235), N.y * 0.5 + 0.5);
      // Darken top-facing flat mesa plateau slightly less than sheer cliff shadow faces so stratifications stay super legible without ever looking bright grey
      vec3 moonKey = isAnimeCel ? vec3(0.36, 0.42, 0.52) : vec3(0.32, 0.37, 0.46);
      col = albedo * (rockAmb * (0.55 + 0.45 * sh) + moonKey * celStep * sh);
      for (int i = 0; i < ${MAX_LIGHTS}; i++) {
        if (i >= uLightCount) break;
        vec3 lPos = uLightPosRad[i].xyz;
        float lRad = uLightPosRad[i].w;
        vec3 lVec = lPos - vWorldPos;
        float dist = length(lVec);
        if (dist < lRad) {
          vec3 L = lVec / max(dist, 0.001);
          float att = 1.0 - dist / lRad;
          att = att * att * uLightColInt[i].a;
          float pndl = max(0.12, dot(N, L) * 0.88 + 0.12);
          col += albedo * uLightColInt[i].rgb * att * pndl * 0.72;
        }
      }
      fragColor = vec4(col, 1.0);
      return;
    }
    if (isAnimeCel) {
      // Crisp 2-tone Japanese Mecha Anime Cel-Shading (SD Gundam / Guilty Gear style):
      // Razor-sharp light/shadow boundary, clean cool-tinted anime shadow, zero plastic highlight!
      float ndl = dot(N, Lkey);
      float celBand = smoothstep(0.06, 0.14, ndl);
      vec3 shadowTint = vec3(0.48, 0.52, 0.64);
      vec3 litTint = vec3(0.86, 0.86, 0.87);
      col = albedo * mix(shadowTint, litTint, celBand);
    } else {
      float key = dot(N, Lkey) * 0.5 + 0.5;
      float fill = max(dot(N, Lfill), 0.0);
      // Clean neutral soft-diffuse ramp [0.50 .. 0.86] -> crisp readable 3D geometry in pure flat color!
      float shade = 0.50 + key * 0.32 + fill * 0.04;
      col = albedo * shade;
    }
    // Very subtle neutral combat diffuse bounce so mechs sit naturally in night combat without ever glowing or shining
    vec3 ptDiff = vec3(0.0);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= uLightCount) break;
      vec3 lPos = uLightPosRad[i].xyz;
      float lRad = uLightPosRad[i].w;
      vec3 lVec = lPos - vWorldPos;
      float dist = length(lVec);
      if (dist < lRad) {
        vec3 L = lVec / max(dist, 0.001);
        float att = 1.0 - dist / lRad;
        att = att * att * uLightColInt[i].a;
        float ndl = max(dot(N, L), 0.0);
        ptDiff += albedo * uLightColInt[i].rgb * att * ndl * (isAnimeCel ? 0.07 : 0.12);
      }
    }
    col = min(col + ptDiff, vec3(0.88)); // Hard-capped below bloom threshold (0.92) -> ZERO body bloom!
    // Only allow explicit weapon elemental ignition (uEmissiveBoost > 0), ignore GLB body emissive completely!
    if (uEmissiveBoost > 0.01) {
      col += albedo * uEmissiveBoost * 2.4;
    }
    col = mix(col, vec3(2.4, 2.3, 2.2), uFlash);
    float fogD0 = length(uCamPos - vWorldPos);
    col = mix(col, vec3(0.025, 0.036, 0.056), smoothstep(82.0, 180.0, fogD0) * 0.88);
    fragColor = vec4(col, 1.0);
    return;
  }

  float met = mix(vPbr.x, uPbrOverride.x, clamp(uPbrOverride.z, 0.0, 1.0));
  float rough = clamp(mix(vPbr.y, uPbrOverride.y, clamp(uPbrOverride.z, 0.0, 1.0)), 0.08, 0.95);
  float em = vPbr.z;

  // Dramatic night hemisphere + metallic clearcoat reflection band
  vec3 hemi = mix(vec3(0.032, 0.044, 0.068), vec3(0.11, 0.16, 0.27), N.y * 0.5 + 0.5);
  vec3 R = reflect(-V, N);
  float envBand = smoothstep(0.08, 0.65, R.y) * 0.20 + smoothstep(-0.12, 0.14, R.y) * smoothstep(0.38, 0.12, R.y) * 0.25;
  float glossMul = clamp(1.15 - rough * 0.95, 0.15, 1.0);
  vec3 col = albedo * hemi * (1.0 - met * 0.38) + mix(vec3(0.55, 0.72, 1.0), albedo * 1.45, met) * envBand * 0.92 * glossMul;

  // Cold night moonlight key + warm horizon counter-rim
  col += evalPBR(N, V, normalize(vec3(-0.38, 0.84, 0.42)), vec3(1.12, 1.22, 1.48), albedo, met, rough);
  col += evalPBR(N, V, normalize(vec3(0.62, 0.22, -0.74)), vec3(0.45, 0.68, 0.96), albedo, met, rough);

  // Crisp Fresnel silhouette rim so gold & crimson armor pops sharply against dark wasteland!
  float rim = pow(1.0 - ndv, 3.0);
  col += mix(vec3(0.28, 0.62, 0.96), albedo * 1.45 + 0.14, 0.42) * rim * 0.56;

  // 24 Real-time Dynamic 3D Combat Point Lights!
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec3 lPos = uLightPosRad[i].xyz;
    float lRad = uLightPosRad[i].w;
    vec3 lVec = lPos - vWorldPos;
    float dist = length(lVec);
    if (dist < lRad) {
      vec3 L = lVec / max(dist, 0.001);
      float att = 1.0 - dist / lRad;
      att = att * att * uLightColInt[i].a;
      col += evalPBR(N, V, L, uLightColInt[i].rgb * att * 0.72, albedo, met, rough);
    }
  }

  // HDR Emissive gems/eyes & dynamically ignited elemental weapon conduits!
  float effEm = em + uEmissiveBoost;
  if (effEm > 0.01) {
    col += albedo * effEm * 2.4;
  }

  col = mix(col, vec3(2.8, 2.7, 2.5), uFlash);
  fragColor = vec4(col, 1.0);
}
`;

// High-craft Normal-Mapped Infinite Apocalyptic Biome Terrain Shader + Sliding Local Scorch Decals!
const TERRAIN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;

uniform mat4 uVP;
uniform vec2 uGroundOrigin;
out vec3 vWorldPos;
out vec2 vUV;

void main() {
  vec3 wp = vec3(aPos.x + uGroundOrigin.x, aPos.y, aPos.z + uGroundOrigin.y);
  vWorldPos = wp;
  vUV = aUV;
  gl_Position = uVP * vec4(wp, 1.0);
}
`;

const TERRAIN_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec2 vUV;

uniform sampler2D uAlbedoTex;
uniform sampler2D uNormalTex;
uniform sampler2D uDecalTex;
uniform sampler2D uShadowTex;
uniform mat4 uLightVP;
uniform float uUseShadow;
uniform vec3 uCamPos;
uniform vec2 uArenaHalf;
uniform vec2 uDecalCenter;
uniform float uDecalSpan;
uniform float uOpenWorld;
uniform float uTime;
uniform int uLightCount;
uniform vec4 uLightPosRad[${MAX_LIGHTS}];
uniform vec4 uLightColInt[${MAX_LIGHTS}];

out vec4 fragColor;

void main() {
  vec2 sampleUV = uOpenWorld > 0.5 ? (vWorldPos.xz / 92.0) : (vWorldPos.xz / 72.0);
  vec3 baseCol = texture(uAlbedoTex, sampleUV).rgb;
  vec3 nMap = texture(uNormalTex, sampleUV).rgb * 2.0 - 1.0;

  if (uOpenWorld > 0.5) {
    vec2 macroUV = vec2(vWorldPos.x * 0.78 - vWorldPos.z * 0.62, vWorldPos.x * 0.62 + vWorldPos.z * 0.78) / 235.0;
    vec3 macroAlb = texture(uAlbedoTex, macroUV).rgb;
    vec3 macroN = texture(uNormalTex, macroUV).rgb * 2.0 - 1.0;
    baseCol = mix(baseCol, macroAlb, 0.36);
    nMap = normalize(mix(nMap, macroN, 0.32));
  }

  vec3 N = normalize(vec3(nMap.x * 1.45, max(0.22, nMap.z), nMap.y * 1.45));

  // Sliding local high-res scorch drift-track decal window
  vec2 dUV = uOpenWorld > 0.5
    ? ((vWorldPos.xz - uDecalCenter) / max(1.0, uDecalSpan) + 0.5)
    : vUV;
  float inDecal = step(0.01, dUV.x) * step(dUV.x, 0.99) * step(0.01, dUV.y) * step(dUV.y, 0.99);
  vec4 decal = texture(uDecalTex, clamp(dUV, 0.0, 1.0)) * inDecal;
  float scorch = decal.r;
  float glowEmber = decal.g;

  vec3 biomeTint = vec3(1.0);
  vec3 biomeEmission = vec3(0.0);
  float specMul = 1.0;

  if (uOpenWorld > 0.5) {
    // EXACT shared analytic multi-biome field matching src/chunk-world.js!
    float x = vWorldPos.x;
    float z = vWorldPos.z;
    float rHome = length(vWorldPos.xz);
    float homeMask = smoothstep(320.0, 620.0, rHome);

    float seaVal  = (sin(x * 0.00145 + 0.4) * cos(z * 0.00135 - 0.6) + 0.45 * sin((x + z) * 0.00085 + 1.2)) * homeMask;
    float heatVal = (cos(x * 0.00125 - 1.1) * sin(z * 0.00140 + 0.7) + 0.40 * cos((x - z) * 0.00095)) * homeMask;
    float cityVal = (sin(x * 0.00175 + 2.1) * sin(z * 0.00165 - 1.4) + 0.40 * sin((x - z * 0.7) * 0.0011)) * homeMask;

    float seaMask  = smoothstep(0.48, 0.58, seaVal);
    float deepSea  = smoothstep(0.66, 0.78, seaVal);
    float heatMask = smoothstep(0.36, 0.48, heatVal) * (1.0 - seaMask);
    float cityMask = smoothstep(0.16, 0.28, cityVal) * (1.0 - seaMask) * (1.0 - heatMask);

    // 1. Ruined City Biome: dark weathered cracked asphalt + orthogonal highway street grid!
    if (cityMask > 0.01) {
      vec2 grid = abs(fract(vWorldPos.xz / 44.0) - 0.5);
      float road = smoothstep(0.09, 0.05, min(grid.x, grid.y));
      float laneDash = smoothstep(0.012, 0.004, min(grid.x, grid.y)) * step(0.45, fract((vWorldPos.x + vWorldPos.z) * 0.14));
      baseCol = mix(baseCol, baseCol * (0.58 - road * 0.22), cityMask);
      biomeTint = mix(biomeTint, vec3(0.84, 0.90, 1.00), cityMask);
      biomeEmission += vec3(0.42, 0.34, 0.14) * laneDash * cityMask * 0.25;
    }

    // 2. Abyssal Scorched Badlands: obsidian basalt + pulsing crimson-amber magma fissures!
    if (heatMask > 0.01) {
      biomeTint = mix(biomeTint, vec3(0.92, 0.62, 0.66), heatMask);
      float crack = smoothstep(0.36, 0.16, baseCol.r);
      float pulse = 0.62 + 0.38 * sin(uTime * 2.2 + x * 0.03 - z * 0.025);
      biomeEmission += vec3(1.45, 0.22, 0.08) * crack * heatMask * pulse * 0.65;
    }

    // 3. Polluted Toxic Black Sea: organic scrolling dark oil-slick waves + toxic acid-emerald currents (NO polka dots!)
    if (seaMask > 0.01) {
      vec2 wUV1 = vWorldPos.xz / 68.0 + vec2(uTime * 0.028, -uTime * 0.019);
      vec2 wUV2 = vec2(vWorldPos.x * 0.7 - vWorldPos.z * 0.7, vWorldPos.x * 0.7 + vWorldPos.z * 0.7) / 44.0 + vec2(-uTime * 0.022, uTime * 0.031);
      vec3 wN1 = texture(uNormalTex, wUV1).rgb * 2.0 - 1.0;
      vec3 wN2 = texture(uNormalTex, wUV2).rgb * 2.0 - 1.0;
      float wTex = texture(uAlbedoTex, wUV1).r * 0.6 + texture(uAlbedoTex, wUV2).r * 0.4;
      vec3 waterN = normalize(vec3((wN1.x + wN2.x) * 0.55, 1.0, (wN1.y + wN2.y) * 0.55));
      N = normalize(mix(N, waterN, seaMask));
      baseCol = mix(baseCol, mix(vec3(0.05, 0.14, 0.12), vec3(0.02, 0.06, 0.08), deepSea), seaMask);
      biomeTint = mix(biomeTint, vec3(0.64, 1.15, 0.90), seaMask);
      float foam = smoothstep(0.49, 0.56, seaVal) * (1.0 - smoothstep(0.56, 0.64, seaVal));
      float rippleVein = smoothstep(0.56, 0.78, wTex) * seaMask;
      biomeEmission += vec3(0.08, 0.68, 0.38) * (foam * 0.45 + rippleVein * 0.18);
      specMul = mix(1.0, 2.8, seaMask);
      scorch *= (1.0 - seaMask);
    }
  }

  baseCol *= (1.0 - scorch * 0.82);

  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 Lmoon = normalize(vec3(-0.42, 0.72, -0.52));
  float moonDiff = max(0.0, dot(N, Lmoon));
  vec3 Hmoon = normalize(Lmoon + V);
  float moonSpec = pow(max(0.0, dot(N, Hmoon)), 34.0) * (1.0 - scorch) * 0.09 * specMul;

  // Real-time 4-tap PCF Directional Shadow Map (grounds mechs, mesas & rocks with crisp night shadows!)
  float sh = 1.0;
  if (uUseShadow > 0.5) {
    vec4 lp = uLightVP * vec4(vWorldPos + vec3(0.0, 0.12, 0.0), 1.0);
    vec3 sc = lp.xyz / max(0.0001, lp.w) * 0.5 + 0.5;
    if (sc.x > 0.01 && sc.x < 0.99 && sc.y > 0.01 && sc.y < 0.99 && sc.z < 0.99) {
      float texel = 1.0 / 1024.0;
      float lit = 0.0;
      for (int ox = -1; ox <= 1; ox += 2) {
        for (int oy = -1; oy <= 1; oy += 2) {
          float d = texture(uShadowTex, sc.xy + vec2(float(ox), float(oy)) * texel * 1.5).r;
          lit += (sc.z - 0.0018 <= d) ? 1.0 : 0.0;
        }
      }
      // Smooth edge fade near shadow frustum boundary
      float edge = min(min(sc.x, 1.0 - sc.x), min(sc.y, 1.0 - sc.y));
      float fade = smoothstep(0.01, 0.09, edge);
      sh = mix(1.0, mix(0.32, 1.0, lit * 0.25), fade);
    }
  }

  vec3 col = baseCol * biomeTint * (vec3(0.022, 0.030, 0.046) * (0.68 + 0.32 * sh) + vec3(0.068, 0.084, 0.114) * moonDiff * sh)
           + vec3(0.12, 0.16, 0.24) * moonSpec * sh + biomeEmission;

  col += vec3(2.8, 0.72, 0.18) * glowEmber;

  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec3 lPos = uLightPosRad[i].xyz;
    float lRad = uLightPosRad[i].w;
    vec3 lVec = lPos - vWorldPos;
    float dist = length(lVec);
    if (dist < lRad) {
      vec3 L = lVec / max(dist, 0.001);
      float att = 1.0 - dist / lRad;
      att = att * att * uLightColInt[i].a;
      float ld = max(0.16, dot(N, L));
      vec3 H = normalize(L + V);
      float sp = pow(max(0.0, dot(N, H)), 24.0) * (1.0 - scorch * 0.65) * 0.28 * specMul;
      col += (baseCol * 0.62 * ld + vec3(sp)) * uLightColInt[i].rgb * att;
    }
  }

  // Soft holographic tactical arena boundary + Seamless Midnight Atmospheric Horizon Fog!
  if (uOpenWorld < 0.5) {
    float edge = min(uArenaHalf.x - abs(vWorldPos.x), uArenaHalf.y - abs(vWorldPos.z));
    if (edge < 2.2) {
      float stripe = step(0.5, fract((vWorldPos.x + vWorldPos.z) * 0.35));
      float line = smoothstep(0.55, 0.0, abs(edge - 0.8));
      col += vec3(0.32, 0.72, 0.92) * line * (0.18 + 0.28 * stripe);
    }
  }
  float tFogD = length(uCamPos - vWorldPos);
  float tFogF = smoothstep(62.0, 148.0, tFogD);
  col = mix(col, vec3(0.025, 0.036, 0.056), tFogF);

  fragColor = vec4(col, 1.0);
}
`;

// Volumetric 3D Effects Shader (Ribbons, Soft Dust, AAA Lit FBM Volumetric Smoke, Blackbody Fireballs & Crisp EMP Rings)
const FX_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
layout(location=2) in vec4 aCol;

uniform mat4 uVP;
out vec2 vUV;
out vec4 vCol;
out vec3 vWorldPos;

void main() {
  vUV = aUV;
  vCol = aCol;
  vWorldPos = aPos;
  gl_Position = uVP * vec4(aPos, 1.0);
}
`;

const FX_FS = `#version 300 es
precision highp float;
in vec2 vUV;
in vec4 vCol;
in vec3 vWorldPos;

uniform int uMode; // 0 = ribbon, 1 = soft radial, 2 = glowing ring, 3 = AAA lit volumetric FBM smoke, 4 = AAA blackbody fireball, 5 = crisp EMP shock ring
uniform float uTime;
uniform vec2 uRes;
uniform float uNear;
uniform float uFar;
uniform float uUseSoftDepth;
uniform sampler2D uDepthTex;
uniform int uLightCount;
uniform vec4 uLightPosRad[${MAX_LIGHTS}];
uniform vec4 uLightColInt[${MAX_LIGHTS}];
uniform mat4 uLightVP;
uniform sampler2D uShadowTex;
uniform float uUseShadow;

out vec4 fragColor;

float samplePbrShadow(vec3 wp, vec3 N) {
  if (uUseShadow < 0.5) return 1.0;
  vec4 lp = uLightVP * vec4(wp + N * 0.24, 1.0);
  vec3 sc = lp.xyz / max(0.0001, lp.w) * 0.5 + 0.5;
  if (sc.x < 0.01 || sc.x > 0.99 || sc.y < 0.01 || sc.y > 0.99 || sc.z > 0.99) return 1.0;
  float texel = 1.0 / 1024.0;
  float lit = 0.0;
  for (int ox = -1; ox <= 1; ox += 2) {
    for (int oy = -1; oy <= 1; oy += 2) {
      float d = texture(uShadowTex, sc.xy + vec2(float(ox), float(oy)) * texel * 1.35).r;
      lit += (sc.z - 0.0045 <= d) ? 1.0 : 0.0;
    }
  }
  return mix(0.32, 1.0, lit * 0.25);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.54;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += amp * vnoise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(0.001, (uFar + uNear - z * (uFar - uNear)));
}

float computeSoftDepth(float fadeRange) {
  if (uUseSoftDepth < 0.5) return 1.0;
  vec2 screenUV = gl_FragCoord.xy / max(vec2(1.0), uRes);
  float sceneD = texture(uDepthTex, screenUV).r;
  float sceneZ = linearizeDepth(sceneD);
  float fragZ = linearizeDepth(gl_FragCoord.z);
  return clamp((sceneZ - fragZ) / max(0.1, fadeRange), 0.0, 1.0);
}

void main() {
  if (uMode == 3) {
    // AAA Domain-Warped Lit Volumetric FBM Smoke / Sand Dust / Seamless Missile Plume (eliminates circular dot edges!)
    float seed = floor(vUV.x);
    vec2 luv = vec2(vUV.x - seed, vUV.y);
    vec2 d = luv * 2.0 - 1.0;
    float r = length(d);
    if (r > 1.0) discard;

    float ang = seed * 1.37 + uTime * (0.24 + fract(seed * 0.19) * 0.22) * (mod(seed, 2.0) < 0.5 ? 1.0 : -1.0);
    float cs = cos(ang), sn = sin(ang);
    vec2 rp = mat2(cs, -sn, sn, cs) * d;
    // Domain-warp turbulence makes overlapping puffs merge into continuous curling clouds!
    float w1 = fbm(rp * 1.85 + vec2(seed * 2.3, -uTime * 0.28));
    vec2 warped = rp * 2.15 + vec2((w1 - 0.5) * 0.85, (w1 - 0.5) * 0.65);
    float n = fbm(warped + vec2(seed * 3.7, -uTime * 0.42));
    float mask = smoothstep(0.98, 0.14, r + (n - 0.50) * 0.72);
    mask *= mask * (3.0 - 2.0 * mask);
    if (mask < 0.015) discard;

    // Volumetric pseudo-normal for directional moonlight + 24 dynamic point lights!
    vec3 N = normalize(vec3(d.x * 0.68 + (n - 0.5) * 0.65, 0.82, d.y * 0.68 + (w1 - 0.5) * 0.45));
    vec3 Lmoon = normalize(vec3(-0.42, 0.72, -0.52));
    float moonDiff = 0.46 + 0.54 * max(0.0, dot(N, Lmoon));
    vec3 lit = vCol.rgb * (0.30 + 0.70 * moonDiff) * (0.76 + 0.44 * n);

    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= uLightCount) break;
      vec3 lv = uLightPosRad[i].xyz - vWorldPos;
      float dist = length(lv);
      float rad = uLightPosRad[i].w * 1.15;
      if (dist < rad) {
        float att = 1.0 - dist / max(0.01, rad);
        att = att * att * uLightColInt[i].a;
        // Wrap diffuse lighting lets fire/thruster glow scatter richly through billowing smoke!
        float wrap = clamp((dot(N, lv / max(0.01, dist)) + 0.55) / 1.55, 0.15, 1.0);
        lit += vCol.rgb * uLightColInt[i].rgb * att * wrap * 1.05;
      }
    }

    float softZ = computeSoftDepth(2.6);
    fragColor = vec4(lit, clamp(vCol.a * mask * softZ, 0.0, 0.94));
  } else if (uMode == 4) {
    // AAA Blackbody Volumetric Fireball (white-hot core -> blazing orange -> dark billowing soot edge)
    float seed = floor(vUV.x);
    vec2 luv = vec2(vUV.x - seed, vUV.y);
    vec2 d = luv * 2.0 - 1.0;
    float r = length(d);
    if (r > 1.0) discard;

    float ang = seed * 2.13 + uTime * 1.25;
    float cs = cos(ang), sn = sin(ang);
    vec2 rp = mat2(cs, -sn, sn, cs) * d;
    float n = fbm(rp * 2.8 + vec2(seed * 4.7, -uTime * 1.4));
    float heat = clamp((1.0 - r * 0.96) * (0.68 + 0.68 * n) * vCol.a, 0.0, 1.4);
    float edgeMask = smoothstep(0.08, 0.32, (1.0 - r) + (n - 0.5) * 0.52);
    if (edgeMask < 0.02) discard;

    // Multi-temperature blackbody ramp
    vec3 soot   = vec3(0.09, 0.07, 0.07);
    vec3 ember  = vec3(1.55, 0.24, 0.05) * vCol.rgb;
    vec3 flame  = vec3(3.15, 1.02, 0.16) * vCol.rgb;
    vec3 core   = vec3(4.20, 3.25, 1.65);

    vec3 col = mix(soot, ember, smoothstep(0.10, 0.34, heat));
    col = mix(col, flame, smoothstep(0.32, 0.68, heat));
    col = mix(col, core,  smoothstep(0.68, 1.08, heat));

    float softZ = computeSoftDepth(2.0);
    float alpha = clamp(edgeMask * smoothstep(0.0, 0.22, vCol.a) * 0.96 * softZ, 0.0, 0.98);
    fragColor = vec4(col, alpha);
  } else if (uMode == 5) {
    // Razor-Sharp Hardcore EMP / Blast Shockwave Ring (video 00:09 signature ring)
    vec2 d = vUV * 2.0 - 1.0;
    float r = length(d);
    float outer = smoothstep(0.045, 0.0, abs(r - 0.91));
    float innerGlow = smoothstep(0.24, 0.0, 0.91 - r) * step(r, 0.91) * 0.28;
    float mask = outer + innerGlow;
    if (mask < 0.01) discard;
    fragColor = vec4(vCol.rgb * (outer * 1.65 + innerGlow), clamp(vCol.a * mask, 0.0, 1.0));
  } else if (uMode == 1) {
    vec2 d = vUV * 2.0 - 1.0;
    float r2 = dot(d, d);
    if (r2 > 1.0) discard;
    float soft = pow(1.0 - r2, 1.65);
    fragColor = vec4(vCol.rgb, vCol.a * soft);
  } else if (uMode == 2) {
    vec2 d = vUV * 2.0 - 1.0;
    float r = length(d);
    float ring = smoothstep(0.18, 0.0, abs(r - 0.82));
    if (ring < 0.01) discard;
    fragColor = vec4(vCol.rgb * ring, vCol.a * ring);
  } else {
    // Ribbon cross-section soft core fade (vUV.y = 0..1 across width)
    float edge = sin(clamp(vUV.y, 0.0, 1.0) * 3.14159265);
    float core = pow(edge, 0.65);
    fragColor = vec4(vCol.rgb, vCol.a * core);
  }
}
`;

// Fullscreen Quad Vertex Shader
const QUAD_VS = `#version 300 es
precision highp float;
out vec2 vUV;
void main() {
  vec2 p = vec2((gl_VertexID & 1) * 4 - 1, (gl_VertexID & 2) * 2 - 1);
  vUV = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uScene;
out vec4 fragColor;
void main() {
  vec3 c = texture(uScene, vUV).rgb;
  float lum = max(c.r, max(c.g, c.b));
  float soft = smoothstep(0.92, 1.85, lum);
  fragColor = vec4(c * soft * 0.85, 1.0);
}
`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 fragColor;
void main() {
  vec3 sum = texture(uTex, vUV).rgb * 0.227027;
  sum += texture(uTex, vUV + uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUV - uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUV + uDir * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUV - uDir * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uPixelate; // 0 = crisp HD 3D, 1 = HD-2D crisp pixel art (640x360 style!)
uniform float uChroma;
uniform float uFlash;
uniform float uSlowMo;
uniform float uTime;
uniform float uBloomScale;
uniform int uShockCount;
uniform vec4 uShockwaves[4]; // xy = screen UV center, z = ring radius, w = refraction strength

out vec4 fragColor;

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = vUV;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 shockDisp = vec2(0.0);
  float shockRingGlow = 0.0;

  // Optical Screen-Space Shockwave Refraction (EMP & Heavy Artillery Blasts!)
  for (int i = 0; i < 4; i++) {
    if (i >= uShockCount) break;
    vec4 sw = uShockwaves[i];
    vec2 delta = uv - sw.xy;
    vec2 ad = vec2(delta.x * aspect, delta.y);
    float dist = length(ad);
    float band = 0.055;
    float diff = dist - sw.z;
    if (abs(diff) < band && dist > 0.0005) {
      float fall = 1.0 - abs(diff) / band;
      float wave = sin(fall * 3.14159265);
      vec2 dir = normalize(ad);
      shockDisp += vec2(dir.x / aspect, dir.y) * (diff / band) * wave * sw.w;
      shockRingGlow += wave * sw.w * 7.5;
    }
  }
  uv = clamp(uv + shockDisp, 0.001, 0.999);

  if (uPixelate > 0.5) {
    vec2 grid = vec2(600.0, 600.0 * (uRes.y / max(1.0, uRes.x)));
    uv = (floor(uv * grid) + 0.5) / grid;
  }

  // Subtle chromatic aberration pulse on heavy impacts / shockwaves / BREAK / SPA
  vec2 off = (uv - 0.5) * uChroma * 0.014 + shockDisp * 0.45;
  float r = texture(uScene, clamp(uv + off, 0.001, 0.999)).r;
  float g = texture(uScene, uv).g;
  float b = texture(uScene, clamp(uv - off, 0.001, 0.999)).b;
  vec3 scene = vec3(r, g, b);

  vec3 bloom = texture(uBloom, uv).rgb;
  vec3 col = scene + bloom * uBloomScale + vec3(0.75, 0.85, 0.95) * shockRingGlow;

  // Newtype Just-Evade / BREAK cool cyan-silver cinematic tint
  if (uSlowMo > 0.01) {
    float gray = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 cool = vec3(gray * 0.72, gray * 0.98, gray * 1.28);
    col = mix(col, mix(col, cool, 0.42), uSlowMo);
  }

  // Explosion screen flash
  col += vec3(1.1, 0.92, 0.78) * uFlash * 0.32;

  // ACES Filmic Tone Mapping + Gamma
  col = aces(col * 1.12);
  col = pow(col, vec3(1.0 / 2.2));

  // Crisp subtle color quantization in HD-2D pixel mode for authentic 32-bit retro feel
  if (uPixelate > 0.5) {
    col = floor(col * 28.0 + 0.5) / 28.0;
  }

  // Subtle cinematic dark vignette
  vec2 d = (vUV - 0.5) * 1.45;
  float vig = 1.0 - dot(d, d) * 0.34;
  col *= clamp(vig, 0.45, 1.0);

  // Micro film grain (adds subtle tactile richness to dark night wasteland)
  float grain = fract(sin(dot(gl_FragCoord.xy + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453);
  col += (grain - 0.5) * 0.016;

  fragColor = vec4(col, 1.0);
}
`;

// ─── GEOMETRY BUILDER ────────────────────────────────────────────────────────

export class MeshBuilder {
  constructor() {
    this.verts = []; // interleaved: px, py, pz, nx, ny, nz, r, g, b, emissive (10 floats)
  }

  pushTri(p0, p1, p2, col, emissive = 0) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const [r, g, b] = col;
    this.verts.push(
      p0[0], p0[1], p0[2], nx, ny, nz, r, g, b, emissive,
      p1[0], p1[1], p1[2], nx, ny, nz, r, g, b, emissive,
      p2[0], p2[1], p2[2], nx, ny, nz, r, g, b, emissive
    );
  }

  pushQuad(p0, p1, p2, p3, col, emissive = 0) {
    this.pushTri(p0, p1, p2, col, emissive);
    this.pushTri(p0, p2, p3, col, emissive);
  }

  // Oriented box centered at (cx, cy, cz) with half-extents (hx, hy, hz), optional tilt around X/Z
  addBox(cx, cy, cz, sx, sy, sz, col, emissive = 0, rotX = 0, rotY = 0, rotZ = 0) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const corners = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
    ];
    const cxR = Math.cos(rotX), sxR = Math.sin(rotX);
    const cyR = Math.cos(rotY), syR = Math.sin(rotY);
    const czR = Math.cos(rotZ), szR = Math.sin(rotZ);

    const pts = corners.map(([x, y, z]) => {
      // rotZ
      let x1 = x * czR - y * szR, y1 = x * szR + y * czR, z1 = z;
      // rotX
      let y2 = y1 * cxR - z1 * sxR, z2 = y1 * sxR + z1 * cxR, x2 = x1;
      // rotY
      let x3 = x2 * cyR + z2 * syR, z3 = -x2 * syR + z2 * cyR, y3 = y2;
      return [x3 + cx, y3 + cy, z3 + cz];
    });

    // 6 faces (CCW outward)
    this.pushQuad(pts[4], pts[5], pts[6], pts[7], col, emissive); // +Z front
    this.pushQuad(pts[1], pts[0], pts[3], pts[2], col, emissive); // -Z back
    this.pushQuad(pts[5], pts[1], pts[2], pts[6], col, emissive); // +X right
    this.pushQuad(pts[0], pts[4], pts[7], pts[3], col, emissive); // -X left
    this.pushQuad(pts[7], pts[6], pts[2], pts[3], col, emissive); // +Y top
    this.pushQuad(pts[0], pts[1], pts[5], pts[4], col, emissive); // -Y bottom
  }

  // Tapered prism / beveled armor piece (top width/depth can differ from bottom!)
  addFrustum(cx, cy, cz, bw, bd, tw, td, h, col, emissive = 0, rotX = 0, rotY = 0, rotZ = 0) {
    const hbw = bw * 0.5, hbd = bd * 0.5;
    const htw = tw * 0.5, htd = td * 0.5;
    const hh = h * 0.5;
    const corners = [
      [-hbw, -hh, -hbd], [hbw, -hh, -hbd], [htw, hh, -htd], [-htw, hh, -htd],
      [-hbw, -hh, hbd], [hbw, -hh, hbd], [htw, hh, htd], [-htw, hh, htd],
    ];
    const cxR = Math.cos(rotX), sxR = Math.sin(rotX);
    const cyR = Math.cos(rotY), syR = Math.sin(rotY);
    const czR = Math.cos(rotZ), szR = Math.sin(rotZ);
    const pts = corners.map(([x, y, z]) => {
      let x1 = x * czR - y * szR, y1 = x * szR + y * czR, z1 = z;
      let y2 = y1 * cxR - z1 * sxR, z2 = y1 * sxR + z1 * cxR, x2 = x1;
      let x3 = x2 * cyR + z2 * syR, z3 = -x2 * syR + z2 * cyR, y3 = y2;
      return [x3 + cx, y3 + cy, z3 + cz];
    });
    this.pushQuad(pts[4], pts[5], pts[6], pts[7], col, emissive);
    this.pushQuad(pts[1], pts[0], pts[3], pts[2], col, emissive);
    this.pushQuad(pts[5], pts[1], pts[2], pts[6], col, emissive);
    this.pushQuad(pts[0], pts[4], pts[7], pts[3], col, emissive);
    this.pushQuad(pts[7], pts[6], pts[2], pts[3], col, emissive);
    this.pushQuad(pts[0], pts[1], pts[5], pts[4], col, emissive);
  }

  // Chamfered / beveled armor block: catches crisp moonlight & dynamic point-light edge speculars!
  addBevelBox(cx, cy, cz, sx, sy, sz, bevel, col, emissive = 0, rotX = 0, rotY = 0, rotZ = 0) {
    const b = Math.min(bevel, sx * 0.32, sy * 0.32, sz * 0.32);
    const midH = Math.max(0.005, sy - b * 2);
    const iw = sx - b * 2;
    const id = sz - b * 2;
    const cxR = Math.cos(rotX), sxR = Math.sin(rotX);
    const cyR = Math.cos(rotY), syR = Math.sin(rotY);
    const czR = Math.cos(rotZ), szR = Math.sin(rotZ);
    const xform = (x, y, z) => {
      const x1 = x * czR - y * szR, y1 = x * szR + y * czR, z1 = z;
      const y2 = y1 * cxR - z1 * sxR, z2 = y1 * sxR + z1 * cxR, x2 = x1;
      const x3 = x2 * cyR + z2 * syR, z3 = -x2 * syR + z2 * cyR, y3 = y2;
      return [x3 + cx, y3 + cy, z3 + cz];
    };
    const ring = (w, d, y) => {
      const hw = w * 0.5, hd = d * 0.5;
      return [
        xform(-hw, y, -hd),
        xform(hw, y, -hd),
        xform(hw, y, hd),
        xform(-hw, y, hd),
      ];
    };
    const r0 = ring(iw, id, -sy * 0.5);
    const r1 = ring(sx, sz, -midH * 0.5);
    const r2 = ring(sx, sz, midH * 0.5);
    const r3 = ring(iw, id, sy * 0.5);
    const stitch = (lo, hi) => {
      this.pushQuad(lo[3], lo[2], hi[2], hi[3], col, emissive); // +Z
      this.pushQuad(lo[1], lo[0], hi[0], hi[1], col, emissive); // -Z
      this.pushQuad(lo[2], lo[1], hi[1], hi[2], col, emissive); // +X
      this.pushQuad(lo[0], lo[3], hi[3], hi[0], col, emissive); // -X
    };
    stitch(r0, r1);
    stitch(r1, r2);
    stitch(r2, r3);
    this.pushQuad(r3[3], r3[2], r3[1], r3[0], col, emissive); // +Y top
    this.pushQuad(r0[0], r0[1], r0[2], r0[3], col, emissive); // -Y bottom
  }

  // Octagonal cylinder / cone along Y or Z axis (great for Zaku domes, pipes, thruster cones, cannons!)
  addCylinder(cx, cy, cz, rBot, rTop, len, segs, col, emissive = 0, axis = 'y') {
    const half = len * 0.5;
    const ring = (r, pos) => {
      const arr = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const c = Math.cos(a) * r, s = Math.sin(a) * r;
        if (axis === 'y') arr.push([cx + c, cy + pos, cz + s]);
        else if (axis === 'z') arr.push([cx + c, cy + s, cz + pos]);
        else arr.push([cx + pos, cy + c, cz + s]);
      }
      return arr;
    };
    const bRing = ring(rBot, -half);
    const tRing = ring(rTop, half);
    const bCenter = axis === 'y' ? [cx, cy - half, cz] : axis === 'z' ? [cx, cy, cz - half] : [cx - half, cy, cz];
    const tCenter = axis === 'y' ? [cx, cy + half, cz] : axis === 'z' ? [cx, cy, cz + half] : [cx + half, cy, cz];

    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      this.pushQuad(bRing[i], bRing[ni], tRing[ni], tRing[i], col, emissive);
      if (rTop > 0.001) this.pushTri(tCenter, tRing[i], tRing[ni], col, emissive);
      if (rBot > 0.001) this.pushTri(bCenter, bRing[ni], bRing[i], col, emissive);
    }
  }

  upload(gl) {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const data = new Float32Array(this.verts);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 10 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    gl.bindVertexArray(null);
    return { vao, vbo, count: data.length / 10 };
  }
}

// ─── ENGINE FACTORY ──────────────────────────────────────────────────────────

export function createGLEngine(canvas, arenaW = 116, arenaH = 84) {
  const preserveBuf = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('trailer') === '1';
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: preserveBuf });
  if (!gl) throw new Error('WebGL 2 is required');

  const extFloat = gl.getExtension('EXT_color_buffer_float');
  const hdrInternal = extFloat ? gl.RGBA16F : gl.RGBA8;
  const hdrType = extFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  function createProg(vsSrc, fsSrc) {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog));
    }
    const u = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      const cleanName = info.name.replace(/\[0\]$/, '');
      u[cleanName] = gl.getUniformLocation(prog, info.name);
    }
    return { prog, u };
  }

  const shadowProg = createProg(SHADOW_VS, SHADOW_FS);
  const meshProg = createProg(MESH_VS, MESH_FS);
  const pbrProg = createProg(PBR_GLB_VS, PBR_GLB_FS);
  const terrainProg = createProg(TERRAIN_VS, TERRAIN_FS);
  const fxProg = createProg(FX_VS, FX_FS);
  const bloomExtractProg = createProg(QUAD_VS, BLOOM_EXTRACT_FS);
  const blurProg = createProg(QUAD_VS, BLUR_FS);
  const compositeProg = createProg(QUAD_VS, COMPOSITE_FS);

  // 1024x1024 Real-Time Directional Shadow Map FBO
  const SHADOW_SIZE = 1024;
  const shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const shadowFBO = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let inShadowPass = false;
  let hasShadowMap = false;
  const curLightVP = new Float32Array(16);

  // Fullscreen empty VAO for post passes
  const emptyVAO = gl.createVertexArray();

  // Dynamic FX streaming VAO/VBO (pos3 + uv2 + rgba4 = 9 floats per vertex)
  const fxVAO = gl.createVertexArray();
  const fxVBO = gl.createBuffer();
  const FX_MAX_VERTS = 42000;
  const fxBuf = new Float32Array(FX_MAX_VERTS * 9);
  gl.bindVertexArray(fxVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, fxVBO);
  gl.bufferData(gl.ARRAY_BUFFER, fxBuf.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);
  gl.bindVertexArray(null);

  // ─── PROCEDURAL 1024x1024 NIGHT WASTELAND ALBEDO + NORMAL MAP + DECAL CANVAS ─
  const TEX_SIZE = 1024;
  const albedoData = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const normalData = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const heightField = new Float32Array(TEX_SIZE * TEX_SIZE);

  function hash2(x, y) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vNoise(x, y, s) {
    const per = Math.max(1, Math.round(TEX_SIZE / s));
    const sx = (x / TEX_SIZE) * per;
    const sy = (y / TEX_SIZE) * per;
    const ix = Math.floor(sx), iy = Math.floor(sy);
    const fx = sx - ix, fy = sy - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % per) + per) % per, x1 = (x0 + 1) % per;
    const y0 = ((iy % per) + per) % per, y1 = (y0 + 1) % per;
    const a = hash2(x0, y0), b = hash2(x1, y0), c = hash2(x0, y1), d = hash2(x1, y1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // Tile-safe craters well inside [0.22..0.78] so UV REPEAT has zero seams
  const craters = [
    { u: 0.24, v: 0.72, r: 0.075 },
    { u: 0.76, v: 0.26, r: 0.082 },
    { u: 0.62, v: 0.68, r: 0.055 },
  ];

  const CELL = 64; // Divides 1024 cleanly into 16 periodic cells!
  const CELLS = TEX_SIZE / CELL;
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const n1 = vNoise(x, y, 128);
      const n2 = vNoise(x + 256, y + 128, 32);
      const n3 = vNoise(x + 32, y + 320, 8);
      const fineSand = vNoise(x + 512, y + 128, 4);
      // Seamless periodic wind-blown night desert sand ripples
      const ripple = Math.sin((x / TEX_SIZE) * Math.PI * 2 * 12 + (y / TEX_SIZE) * Math.PI * 2 * 6 + n1 * 7.0 + n2 * 2.5) * 0.5 + 0.5;

      // Subtle sporadic dry-earth fracture lines (periodic across tile boundary!)
      const px = (x + (n2 - 0.5) * 16) / CELL;
      const py = (y + (n2 - 0.5) * 16) / CELL;
      const cx = Math.floor(px), cy = Math.floor(py);
      let d1 = 9, d2 = 9;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const gx = cx + ox, gy = cy + oy;
          const wgX = ((gx % CELLS) + CELLS) % CELLS;
          const wgY = ((gy % CELLS) + CELLS) % CELLS;
          const sx = gx + 0.12 + hash2(wgX * 17 + 3, wgY * 31 + 9) * 0.76;
          const sy = gy + 0.12 + hash2(wgX * 29 + 11, wgY * 13 + 5) * 0.76;
          const d = Math.hypot(px - sx, py - sy);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
        }
      }
      const dryMask = Math.max(0, 1.0 - n1 * 1.65);
      const crackDepth = d2 - d1 < 0.028 ? (1.0 - (d2 - d1) / 0.028) * dryMask * 0.55 : 0.0;

      // Scattered tiny pebbles
      const pebble = fineSand > 0.87 ? (fineSand - 0.87) * 4.5 : 0.0;

      let h = n1 * 0.42 + n2 * 0.24 + n3 * 0.14 + ripple * 0.20 + pebble * 0.35 - crackDepth * 0.55;

      // Carve impact craters
      const uvX = x / TEX_SIZE, uvY = y / TEX_SIZE;
      let craterDark = 1.0;
      for (const cr of craters) {
        const d = Math.hypot(uvX - cr.u, uvY - cr.v) / cr.r;
        if (d < 1.35) {
          if (d < 0.85) {
            const bowl = Math.cos((d / 0.85) * Math.PI * 0.5);
            h -= bowl * 1.8;
            craterDark *= 0.38 + 0.62 * (d / 0.85);
          } else {
            const rim = Math.exp(-Math.pow((d - 0.96) / 0.14, 2));
            h += rim * 0.48;
          }
        }
      }

      const idx = y * TEX_SIZE + x;
      heightField[idx] = h;

      // Rich gritty night desert/ash dust albedo (warm sandy hints mixed with cold dark basalt ash)
      const shade = (0.58 + h * 0.36 - crackDepth * 0.32) * craterDark;
      const o = idx * 4;
      albedoData[o] = Math.max(18, Math.min(255, (142 * shade + ripple * 12) | 0));
      albedoData[o + 1] = Math.max(20, Math.min(255, (138 * shade + ripple * 10) | 0));
      albedoData[o + 2] = Math.max(24, Math.min(255, (148 * shade) | 0));
      albedoData[o + 3] = 255;
    }
  }

  // Derive crisp tangent-space Normal Map from heightField!
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const xm = (x - 1 + TEX_SIZE) & (TEX_SIZE - 1);
      const xp = (x + 1) & (TEX_SIZE - 1);
      const ym = (y - 1 + TEX_SIZE) & (TEX_SIZE - 1);
      const yp = (y + 1) & (TEX_SIZE - 1);
      const dx = (heightField[y * TEX_SIZE + xp] - heightField[y * TEX_SIZE + xm]) * 3.8;
      const dy = (heightField[yp * TEX_SIZE + x] - heightField[ym * TEX_SIZE + x]) * 3.8;
      let nx = -dx, ny = -dy, nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const o = (y * TEX_SIZE + x) * 4;
      normalData[o] = ((nx * 0.5 + 0.5) * 255) | 0;
      normalData[o + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
      normalData[o + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
      normalData[o + 3] = 255;
    }
  }

  function makeTex2D(w, h, data, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }

  const isOpenWorld = arenaW >= 400;
  const albedoTex = makeTex2D(TEX_SIZE, TEX_SIZE, albedoData, gl.LINEAR, gl.REPEAT);
  const normalTex = makeTex2D(TEX_SIZE, TEX_SIZE, normalData, gl.LINEAR, gl.REPEAT);

  // Real-time persistent scorched drift tracks & crater scorch decal canvas (1024x1024)!
  // In Open-World mode (1200x1200), this slides smoothly in a high-res 160m x 160m local window around the player!
  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = 1024;
  decalCanvas.height = 1024;
  const decalCtx = decalCanvas.getContext('2d');
  decalCtx.fillStyle = '#000000';
  decalCtx.fillRect(0, 0, 1024, 1024);
  const decalScratch = document.createElement('canvas');
  decalScratch.width = 1024;
  decalScratch.height = 1024;
  const decalScratchCtx = decalScratch.getContext('2d');
  const decalTex = makeTex2D(1024, 1024, decalCanvas, gl.LINEAR, gl.CLAMP_TO_EDGE);
  let decalDirty = false;
  let decalCenterX = 0;
  let decalCenterZ = 0;
  const decalSpan = isOpenWorld ? 160 : arenaW;

  // Ground quad VAO covering [-arenaW/2..arenaW/2] x [-arenaH/2..arenaH/2] at y = 0
  const hw = arenaW * 0.5, hh = arenaH * 0.5;
  const groundVerts = new Float32Array([
    -hw, 0, -hh, 0, 0,
    -hw, 0, hh, 0, 1,
    hw, 0, hh, 1, 1,
    -hw, 0, -hh, 0, 0,
    hw, 0, hh, 1, 1,
    hw, 0, -hh, 1, 0,
  ]);
  const groundVAO = gl.createVertexArray();
  const groundVBO = gl.createBuffer();
  gl.bindVertexArray(groundVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, groundVBO);
  gl.bufferData(gl.ARRAY_BUFFER, groundVerts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);

  // ─── HDR SCENE + DEPTH SNAPSHOT + BLOOM FRAMEBUFFERS ─────────────────────────
  let viewW = 1, viewH = 1;
  let sceneFBO = null, sceneTex = null, depthTex = null;
  let depthCopyFBO = null, depthCopyTex = null;
  let hasDepthSnapshot = false;
  let bloomFBO = [null, null], bloomTex = [null, null];
  let bloomW = 1, bloomH = 1;

  function resize(w, h) {
    if (w === viewW && h === viewH && sceneFBO) return;
    viewW = Math.max(2, w);
    viewH = Math.max(2, h);
    bloomW = Math.max(2, viewW >> 1);
    bloomH = Math.max(2, viewH >> 1);

    const del = (f, t, t2) => {
      if (f) gl.deleteFramebuffer(f);
      if (t) gl.deleteTexture(t);
      if (t2) gl.deleteTexture(t2);
    };
    del(sceneFBO, sceneTex, depthTex);
    del(depthCopyFBO, depthCopyTex, null);
    del(bloomFBO[0], bloomTex[0], null);
    del(bloomFBO[1], bloomTex[1], null);

    sceneFBO = gl.createFramebuffer();
    sceneTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, hdrInternal, viewW, viewH, 0, gl.RGBA, hdrType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const makeDepthTex = () => {
      const dt = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, dt);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, viewW, viewH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return dt;
    };
    depthTex = makeDepthTex();
    depthCopyTex = makeDepthTex();

    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);

    depthCopyFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, depthCopyFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthCopyTex, 0);

    for (let i = 0; i < 2; i++) {
      bloomFBO[i] = gl.createFramebuffer();
      bloomTex[i] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, bloomTex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, hdrInternal, bloomW, bloomH, 0, gl.RGBA, hdrType, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBO[i]);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bloomTex[i], 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    hasDepthSnapshot = false;
  }

  // Zero-feedback-loop GPU blit of opaque scene depth into depthCopyTex for AAA Depth-Softened Particles!
  function snapshotDepth() {
    if (!sceneFBO || !depthCopyFBO) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sceneFBO);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, depthCopyFBO);
    gl.blitFramebuffer(0, 0, viewW, viewH, 0, 0, viewW, viewH, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
    hasDepthSnapshot = true;
  }

  // Light uniform upload buffers
  const lightPosRad = new Float32Array(MAX_LIGHTS * 4);
  const lightColInt = new Float32Array(MAX_LIGHTS * 4);
  let lightCount = 0;

  function setLights(lights) {
    lightCount = Math.min(MAX_LIGHTS, lights.length);
    for (let i = 0; i < lightCount; i++) {
      const L = lights[i];
      const o = i * 4;
      lightPosRad[o] = L.x;
      lightPosRad[o + 1] = L.y;
      lightPosRad[o + 2] = L.z;
      lightPosRad[o + 3] = L.r;
      lightColInt[o] = L.cr;
      lightColInt[o + 1] = L.cg;
      lightColInt[o + 2] = L.cb;
      lightColInt[o + 3] = L.intensity;
    }
  }

  // Persistent scorched boost-drift tracks on local sliding decal canvas!
  function updateDecalCenter(px, pz) {
    if (!isOpenWorld) return;
    const dx = px - decalCenterX;
    const dz = pz - decalCenterZ;
    if (Math.hypot(dx, dz) < 32) return;
    const pixPerWorld = 1024 / decalSpan;
    const shiftPxX = Math.round(dx * pixPerWorld);
    const shiftPxZ = Math.round(dz * pixPerWorld);
    decalCenterX += shiftPxX / pixPerWorld;
    decalCenterZ += shiftPxZ / pixPerWorld;
    decalScratchCtx.clearRect(0, 0, 1024, 1024);
    decalScratchCtx.drawImage(decalCanvas, 0, 0);
    decalCtx.fillStyle = '#000000';
    decalCtx.fillRect(0, 0, 1024, 1024);
    decalCtx.drawImage(decalScratch, -shiftPxX, -shiftPxZ);
    decalDirty = true;
  }

  function worldToDecal(x, z) {
    if (isOpenWorld) {
      return [((x - decalCenterX) / decalSpan + 0.5) * 1024, ((z - decalCenterZ) / decalSpan + 0.5) * 1024];
    }
    return [((x / arenaW) + 0.5) * 1024, ((z / arenaH) + 0.5) * 1024];
  }

  function stampDriftLine(x0, z0, x1, z1, width = 4.5, alpha = 0.52, ember = false) {
    const [u0, v0] = worldToDecal(x0, z0);
    const [u1, v1] = worldToDecal(x1, z1);
    if ((u0 < -40 && u1 < -40) || (u0 > 1064 && u1 > 1064) || (v0 < -40 && v1 < -40) || (v0 > 1064 && v1 > 1064)) return;
    decalCtx.save();
    decalCtx.globalCompositeOperation = 'lighter';
    decalCtx.strokeStyle = ember
      ? `rgba(${Math.round(alpha * 255)}, 220, 0, 1)`
      : `rgba(${Math.round(alpha * 255)}, 0, 0, 1)`;
    decalCtx.lineWidth = width;
    decalCtx.lineCap = 'round';
    decalCtx.beginPath();
    decalCtx.moveTo(u0, v0);
    decalCtx.lineTo(u1, v1);
    decalCtx.stroke();
    decalCtx.restore();
    decalDirty = true;
  }

  function stampScorchBlast(x, z, radWorld = 2.6, alpha = 0.65) {
    const [u, v] = worldToDecal(x, z);
    const r = (radWorld / (isOpenWorld ? decalSpan : arenaW)) * 1024;
    if (u + r < 0 || u - r > 1024 || v + r < 0 || v - r > 1024) return;
    const grad = decalCtx.createRadialGradient(u, v, r * 0.1, u, v, r);
    grad.addColorStop(0, `rgba(${Math.round(alpha * 255)}, 95, 0, 1)`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    decalCtx.save();
    decalCtx.globalCompositeOperation = 'lighter';
    decalCtx.fillStyle = grad;
    decalCtx.beginPath();
    decalCtx.arc(u, v, r, 0, Math.PI * 2);
    decalCtx.fill();
    decalCtx.restore();
    decalDirty = true;
  }

  function fadeDecalEmbers() {
    // Gently cool down glowing orange beam embers (green channel) while keeping black scorch tracks (red channel)!
    decalCtx.save();
    decalCtx.globalCompositeOperation = 'multiply';
    decalCtx.fillStyle = 'rgb(254, 232, 255)';
    decalCtx.fillRect(0, 0, 1024, 1024);
    decalCtx.restore();
    decalDirty = true;
  }

  function clearDecals() {
    decalCtx.fillStyle = '#000000';
    decalCtx.fillRect(0, 0, 1024, 1024);
    decalDirty = true;
  }

  // FX batch helper
  let fxCount = 0;
  function fxReset() { fxCount = 0; }
  function fxPushVert(x, y, z, u, v, r, g, b, a) {
    if (fxCount >= FX_MAX_VERTS) return;
    const o = fxCount * 9;
    fxBuf[o] = x; fxBuf[o + 1] = y; fxBuf[o + 2] = z;
    fxBuf[o + 3] = u; fxBuf[o + 4] = v;
    fxBuf[o + 5] = r; fxBuf[o + 6] = g; fxBuf[o + 7] = b; fxBuf[o + 8] = a;
    fxCount++;
  }
  function fxQuad(p0, p1, p2, p3, r, g, b, a) {
    if (fxCount + 6 > FX_MAX_VERTS) return;
    fxPushVert(p0[0], p0[1], p0[2], 0, 0, r, g, b, a);
    fxPushVert(p1[0], p1[1], p1[2], 1, 0, r, g, b, a);
    fxPushVert(p2[0], p2[1], p2[2], 1, 1, r, g, b, a);
    fxPushVert(p0[0], p0[1], p0[2], 0, 0, r, g, b, a);
    fxPushVert(p2[0], p2[1], p2[2], 1, 1, r, g, b, a);
    fxPushVert(p3[0], p3[1], p3[2], 0, 1, r, g, b, a);
  }
  function fxQuadSeeded(p0, p1, p2, p3, r, g, b, a, seedInt = 0) {
    if (fxCount + 6 > FX_MAX_VERTS) return;
    const s = Math.floor(seedInt) & 255;
    const u0 = s + 0.001, u1 = s + 0.999;
    fxPushVert(p0[0], p0[1], p0[2], u0, 0, r, g, b, a);
    fxPushVert(p1[0], p1[1], p1[2], u1, 0, r, g, b, a);
    fxPushVert(p2[0], p2[1], p2[2], u1, 1, r, g, b, a);
    fxPushVert(p0[0], p0[1], p0[2], u0, 0, r, g, b, a);
    fxPushVert(p2[0], p2[1], p2[2], u1, 1, r, g, b, a);
    fxPushVert(p3[0], p3[1], p3[2], u0, 1, r, g, b, a);
  }
  let curTimeSec = 0;
  let curNear = 0.5, curFar = 560.0;
  function setCameraClip(near, far) { curNear = near; curFar = far; }

  function fxFlush(vp, mode, additive, opts = {}) {
    if (fxCount === 0) return;
    gl.useProgram(fxProg.prog);
    gl.uniformMatrix4fv(fxProg.u.uVP, false, vp);
    gl.uniform1i(fxProg.u.uMode, mode);
    if (fxProg.u.uTime !== undefined) gl.uniform1f(fxProg.u.uTime, opts.time ?? curTimeSec);
    if (fxProg.u.uRes !== undefined) gl.uniform2f(fxProg.u.uRes, viewW, viewH);
    if (fxProg.u.uNear !== undefined) gl.uniform1f(fxProg.u.uNear, curNear);
    if (fxProg.u.uFar !== undefined) gl.uniform1f(fxProg.u.uFar, curFar);
    const useSoft = (mode === 3 || mode === 4) && hasDepthSnapshot && (opts.softDepth !== false);
    if (fxProg.u.uUseSoftDepth !== undefined) gl.uniform1f(fxProg.u.uUseSoftDepth, useSoft ? 1.0 : 0.0);
    if (fxProg.u.uDepthTex !== undefined && depthCopyTex) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, depthCopyTex);
      gl.uniform1i(fxProg.u.uDepthTex, 3);
    }
    if (mode === 3 && fxProg.u.uLightCount !== undefined) {
      gl.uniform1i(fxProg.u.uLightCount, lightCount);
      gl.uniform4fv(fxProg.u.uLightPosRad, lightPosRad);
      gl.uniform4fv(fxProg.u.uLightColInt, lightColInt);
    }

    gl.enable(gl.BLEND);
    if (additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    gl.bindVertexArray(fxVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, fxVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, fxBuf.subarray(0, fxCount * 9));
    gl.drawArrays(gl.TRIANGLES, 0, fxCount);
    gl.bindVertexArray(null);

    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    fxCount = 0;
  }

  let curVP = null;
  let curCamPos = [0, 30, 15];

  function beginScene(vp, camPos) {
    curVP = vp;
    curCamPos = camPos;
    hasDepthSnapshot = false;
    if (decalDirty) {
      gl.bindTexture(gl.TEXTURE_2D, decalTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, decalCanvas);
      decalDirty = false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
    gl.viewport(0, 0, viewW, viewH);
    gl.clearColor(0.025, 0.036, 0.056, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  function beginShadowPass(lightVP) {
    curLightVP.set(lightVP);
    inShadowPass = true;
    hasShadowMap = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(shadowProg.prog);
    gl.uniformMatrix4fv(shadowProg.u.uLightVP, false, curLightVP);
  }

  function endShadowPass() {
    inShadowPass = false;
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }

  function drawTerrain(timeSec = 0) {
    curTimeSec = timeSec;
    gl.useProgram(terrainProg.prog);
    gl.uniformMatrix4fv(terrainProg.u.uVP, false, curVP);
    gl.uniform2f(terrainProg.u.uGroundOrigin, isOpenWorld ? curCamPos[0] : 0, isOpenWorld ? curCamPos[2] : 0);
    gl.uniform3fv(terrainProg.u.uCamPos, curCamPos);
    gl.uniform2f(terrainProg.u.uArenaHalf, arenaW * 0.5, arenaH * 0.5);
    gl.uniform2f(terrainProg.u.uDecalCenter, decalCenterX, decalCenterZ);
    gl.uniform1f(terrainProg.u.uDecalSpan, decalSpan);
    gl.uniform1f(terrainProg.u.uOpenWorld, isOpenWorld ? 1.0 : 0.0);
    gl.uniform1f(terrainProg.u.uTime, timeSec);
    gl.uniform1i(terrainProg.u.uLightCount, lightCount);
    gl.uniform4fv(terrainProg.u.uLightPosRad, lightPosRad);
    gl.uniform4fv(terrainProg.u.uLightColInt, lightColInt);
    if (terrainProg.u.uLightVP !== undefined) gl.uniformMatrix4fv(terrainProg.u.uLightVP, false, curLightVP);
    if (terrainProg.u.uUseShadow !== undefined) gl.uniform1f(terrainProg.u.uUseShadow, hasShadowMap ? 1.0 : 0.0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, albedoTex);
    gl.uniform1i(terrainProg.u.uAlbedoTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, normalTex);
    gl.uniform1i(terrainProg.u.uNormalTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, decalTex);
    gl.uniform1i(terrainProg.u.uDecalTex, 2);
    if (terrainProg.u.uShadowTex !== undefined) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(terrainProg.u.uShadowTex, 3);
    }

    gl.bindVertexArray(groundVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  function beginMeshes() {
    if (inShadowPass) return;
    gl.useProgram(meshProg.prog);
    gl.uniformMatrix4fv(meshProg.u.uVP, false, curVP);
    gl.uniform3fv(meshProg.u.uCamPos, curCamPos);
    gl.uniform1i(meshProg.u.uLightCount, lightCount);
    gl.uniform4fv(meshProg.u.uLightPosRad, lightPosRad);
    gl.uniform4fv(meshProg.u.uLightColInt, lightColInt);
    if (meshProg.u.uLightVP !== undefined) gl.uniformMatrix4fv(meshProg.u.uLightVP, false, curLightVP);
    if (meshProg.u.uUseShadow !== undefined) gl.uniform1f(meshProg.u.uUseShadow, hasShadowMap ? 1.0 : 0.0);
    if (meshProg.u.uShadowTex !== undefined) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(meshProg.u.uShadowTex, 3);
    }
  }

  function drawMesh(mesh, modelMat, opts = {}) {
    const alpha = opts.alpha ?? 1;
    if (inShadowPass) {
      if (alpha < 0.99 || !mesh || !mesh.count) return;
      gl.bindVertexArray(mesh.vao);
      gl.uniformMatrix4fv(shadowProg.u.uModel, false, modelMat);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      return;
    }
    const tint = opts.tint || [1, 1, 1];
    const flash = opts.flash || 0;
    const outline = opts.outline || 0;
    const doubleSided = !!opts.doubleSided;

    gl.bindVertexArray(mesh.vao);
    gl.uniformMatrix4fv(meshProg.u.uModel, false, modelMat);

    if (alpha < 0.99) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
    }
    if (doubleSided) gl.disable(gl.CULL_FACE);

    // Optional inverted-hull crisp dark silhouette outline for Q-version anime mecha pop!
    if (outline > 0 && alpha >= 0.99 && !doubleSided) {
      gl.cullFace(gl.FRONT);
      gl.uniform1f(meshProg.u.uOutlineMode, 1.0);
      gl.uniform1f(meshProg.u.uOutlineExpand, outline);
      gl.uniform1f(meshProg.u.uAlpha, 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      gl.cullFace(gl.BACK);
    }

    gl.uniform1f(meshProg.u.uOutlineMode, 0.0);
    gl.uniform1f(meshProg.u.uOutlineExpand, 0.0);
    gl.uniform3fv(meshProg.u.uTint, tint);
    gl.uniform1f(meshProg.u.uFlash, flash);
    gl.uniform1f(meshProg.u.uAlpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);

    if (doubleSided) gl.enable(gl.CULL_FACE);
    if (alpha < 0.99) {
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  function beginPBRMeshes() {
    if (inShadowPass) return;
    gl.useProgram(pbrProg.prog);
    gl.uniformMatrix4fv(pbrProg.u.uVP, false, curVP);
    gl.uniform3fv(pbrProg.u.uCamPos, curCamPos);
    gl.uniform1i(pbrProg.u.uLightCount, lightCount);
    gl.uniform4fv(pbrProg.u.uLightPosRad, lightPosRad);
    gl.uniform4fv(pbrProg.u.uLightColInt, lightColInt);
    if (pbrProg.u.uLightVP !== undefined) gl.uniformMatrix4fv(pbrProg.u.uLightVP, false, curLightVP);
    if (pbrProg.u.uUseShadow !== undefined) gl.uniform1f(pbrProg.u.uUseShadow, hasShadowMap ? 1.0 : 0.0);
    if (pbrProg.u.uShadowTex !== undefined) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(pbrProg.u.uShadowTex, 3);
    }
  }

  function drawPBRMesh(bucket, modelMat, opts = {}) {
    if (!bucket || !bucket.indexCount) return;
    const alpha = opts.alpha ?? 1;
    if (inShadowPass) {
      if (alpha < 0.99) return;
      gl.bindVertexArray(bucket.vao);
      gl.uniformMatrix4fv(shadowProg.u.uModel, false, modelMat);
      gl.drawElements(gl.TRIANGLES, bucket.indexCount, gl.UNSIGNED_INT, 0);
      return;
    }
    const tint = opts.tint || [1, 1, 1];
    const flash = opts.flash || 0;
    const colorReplace = opts.colorReplace || [0, 0, 0, 0];
    const pbrOverride = opts.pbrOverride || [0, 0, 0];
    const emissiveBoost = opts.emissiveBoost || 0;
    const outline = opts.outline || 0;

    gl.bindVertexArray(bucket.vao);
    gl.uniformMatrix4fv(pbrProg.u.uModel, false, modelMat);

    // Optional watertight 3D inverted-hull cartoon black ink outline pass!
    if (outline > 0 && alpha >= 0.99) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      if (pbrProg.u.uOutlineMode !== undefined) gl.uniform1f(pbrProg.u.uOutlineMode, 1.0);
      if (pbrProg.u.uOutlineExpand !== undefined) gl.uniform1f(pbrProg.u.uOutlineExpand, outline);
      gl.uniform1f(pbrProg.u.uAlpha, 1.0);
      gl.drawElements(gl.TRIANGLES, bucket.indexCount, gl.UNSIGNED_INT, 0);
      gl.cullFace(gl.BACK);
    }

    if (pbrProg.u.uOutlineMode !== undefined) gl.uniform1f(pbrProg.u.uOutlineMode, 0.0);
    if (pbrProg.u.uOutlineExpand !== undefined) gl.uniform1f(pbrProg.u.uOutlineExpand, 0.0);
    gl.uniform3fv(pbrProg.u.uTint, tint);
    if (pbrProg.u.uColorReplace !== undefined) gl.uniform4fv(pbrProg.u.uColorReplace, colorReplace);
    if (pbrProg.u.uPbrOverride !== undefined) gl.uniform3fv(pbrProg.u.uPbrOverride, pbrOverride);
    if (pbrProg.u.uEmissiveBoost !== undefined) gl.uniform1f(pbrProg.u.uEmissiveBoost, emissiveBoost);
    gl.uniform1f(pbrProg.u.uFlash, flash);
    gl.uniform1f(pbrProg.u.uAlpha, alpha);
    if (pbrProg.u.uBaseTex !== undefined) {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, bucket.baseTex || null);
      gl.uniform1i(pbrProg.u.uBaseTex, 4);
      if (pbrProg.u.uHasBaseTex !== undefined) gl.uniform1f(pbrProg.u.uHasBaseTex, bucket.baseTex ? 1.0 : 0.0);
    }

    // GLB materials are double-sided; support translucent dash ghosts seamlessly!
    gl.disable(gl.CULL_FACE);
    if (alpha < 0.99) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
    }
    gl.drawElements(gl.TRIANGLES, bucket.indexCount, gl.UNSIGNED_INT, 0);
    if (alpha < 0.99) {
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }

  function endSceneAndPost(postOpts) {
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(emptyVAO);

    // 1. Bright-pass extract -> bloomFBO[0]
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBO[0]);
    gl.viewport(0, 0, bloomW, bloomH);
    gl.useProgram(bloomExtractProg.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(bloomExtractProg.u.uScene, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Two-round separable Gaussian blur for silky HDR glow
    gl.useProgram(blurProg.prog);
    for (let pass = 0; pass < 2; pass++) {
      const spread = pass === 0 ? 1.0 : 2.1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBO[1]);
      gl.bindTexture(gl.TEXTURE_2D, bloomTex[0]);
      gl.uniform1i(blurProg.u.uTex, 0);
      gl.uniform2f(blurProg.u.uDir, spread / bloomW, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBO[0]);
      gl.bindTexture(gl.TEXTURE_2D, bloomTex[1]);
      gl.uniform2f(blurProg.u.uDir, 0, spread / bloomH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. Final ACES Filmic Composite to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, viewW, viewH);
    gl.useProgram(compositeProg.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(compositeProg.u.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomTex[0]);
    gl.uniform1i(compositeProg.u.uBloom, 1);
    gl.uniform2f(compositeProg.u.uRes, viewW, viewH);
    gl.uniform1f(compositeProg.u.uPixelate, postOpts.pixelate ? 1.0 : 0.0);
    gl.uniform1f(compositeProg.u.uChroma, postOpts.chroma || 0);
    gl.uniform1f(compositeProg.u.uFlash, postOpts.flash || 0);
    gl.uniform1f(compositeProg.u.uSlowMo, postOpts.slowMo || 0);
    gl.uniform1f(compositeProg.u.uTime, postOpts.time || 0);
    if (compositeProg.u.uBloomScale !== undefined) gl.uniform1f(compositeProg.u.uBloomScale, postOpts.bloomScale ?? 0.92);
    const swList = postOpts.shockwaves || [];
    const swCnt = Math.min(4, swList.length);
    const swArr = new Float32Array(16);
    for (let i = 0; i < swCnt; i++) {
      swArr[i * 4] = swList[i].ux;
      swArr[i * 4 + 1] = swList[i].uy;
      swArr[i * 4 + 2] = swList[i].rad;
      swArr[i * 4 + 3] = swList[i].str;
    }
    if (compositeProg.u.uShockCount !== undefined) gl.uniform1i(compositeProg.u.uShockCount, swCnt);
    if (compositeProg.u.uShockwaves !== undefined) gl.uniform4fv(compositeProg.u.uShockwaves, swArr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
  }

  return {
    gl,
    arenaW,
    arenaH,
    resize,
    setLights,
    beginShadowPass,
    endShadowPass,
    beginScene,
    drawTerrain,
    beginMeshes,
    drawMesh,
    beginPBRMeshes,
    drawPBRMesh,
    fxReset,
    fxQuad,
    fxQuadSeeded,
    fxFlush,
    snapshotDepth,
    setCameraClip,
    stampDriftLine,
    stampScorchBlast,
    updateDecalCenter,
    fadeDecalEmbers,
    clearDecals,
    endSceneAndPost,
  };
}
