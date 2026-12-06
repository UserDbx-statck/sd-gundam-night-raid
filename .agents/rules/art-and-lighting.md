---
description: Art direction, WebGL 2 linear lighting, HDR bloom, and 3D Q-version SD mech modeling guidelines.
---

# Art Direction & Rendering Rules

1. **Dark Night High-Contrast Palette**:
   - Base wasteland terrain and basalt rocks must remain cold, desaturated dark slate/charcoal in final sRGB (linear base illumination `0.02–0.07`).
   - All visual energy comes from dynamic combat light sources: cyan-white player thrusters, warm amber ally thrusters, neon-pink beam sabers & rifles, red sniper telegraph lasers, and fiery orange-amber explosions.
2. **HDR Bloom Discipline**:
   - Only emissive parts (`aEmissive > 0.05`) and additive FX (`> 1.0` linear luminance) should trigger bloom.
   - Standard white Gundam armor (`[0.90, 0.93, 0.98]`) must NEVER blow out into a featureless white blob; preserve crisp blue torso, golden V-fin, crimson shield, and glowing emerald eyes.
3. **3D Geometry & Winding Order**:
   - `gl.cullFace(gl.BACK)` is enabled for all solid meshes.
   - All procedural triangles/quads must use **counter-clockwise (CCW) outward winding** when viewed from outside. Verify custom rock/armor geometry in-browser to catch inverted faces immediately.
4. **SD (Q-Version) Proportions**:
   - Maintain heroic ~2.3–2.5 head-tall SD proportions: oversized expressive helmet with dramatic golden V-fin and glowing eyes, compact tapered V-chest, chunky beveled pauldrons/shield, flaring Hi-MAT wings, and dynamic sweeping boots.
   - Keep mechs small relative to the pulled-back arena (~6–9% of screen height at default `cam.zoom = 1.0`) for grand tactical scale.
5. **Dual Render Modes**:
   - Preserve `[P]` toggle between **HD Night 3D** (smooth high-DPI tactical realism) and **HD-2D Pixel 3D** (quantized crisp pixel art with thicker inverted-hull dark outlines).
