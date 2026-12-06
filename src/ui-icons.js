// Crisp Military Mecha Vector SVG Silhouettes & Diegetic HUD Emblems (Zero External Assets!)

export const SLOT_SVG = {
  head: (col = 'currentColor') => `
    <svg viewBox="0 0 36 36" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="square">
      <path d="M9 24 L9 14 L13 10 L23 10 L27 14 L27 24 L23 28 L13 28 Z" fill="${col}" fill-opacity="0.14"/>
      <path d="M18 11 L6 4 M18 11 L30 4" stroke-width="2.2"/>
      <rect x="12" y="16" width="12" height="4" fill="${col}" stroke="none"/>
      <path d="M15 24 L21 24"/>
    </svg>`,
  arms: (col = 'currentColor') => `
    <svg viewBox="0 0 36 36" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="square">
      <path d="M10 8 L22 6 L28 14 L24 28 L14 30 L8 20 Z" fill="${col}" fill-opacity="0.14"/>
      <path d="M18 11 L18 24 M13 17 L23 17" stroke-width="2.2"/>
      <path d="M6 12 L10 8 M28 14 L32 18"/>
    </svg>`,
  legs: (col = 'currentColor') => `
    <svg viewBox="0 0 36 36" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="square">
      <path d="M11 6 L23 6 L25 16 L28 28 L16 30 L12 24 L14 16 Z" fill="${col}" fill-opacity="0.14"/>
      <path d="M14 16 L24 16"/>
      <path d="M8 22 L12 20 M7 26 L12 24" stroke-width="2"/>
      <path d="M15 30 L30 30" stroke-width="2.2"/>
    </svg>`,
  backpack: (col = 'currentColor') => `
    <svg viewBox="0 0 36 36" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="square">
      <rect x="13" y="12" width="10" height="13" fill="${col}" fill-opacity="0.18"/>
      <path d="M13 15 L3 7 L5 18 L13 21" fill="${col}" fill-opacity="0.12"/>
      <path d="M23 15 L33 7 L31 18 L23 21" fill="${col}" fill-opacity="0.12"/>
      <path d="M15 26 L14 31 M21 26 L22 31" stroke-width="2.2"/>
    </svg>`,
  weapon: (col = 'currentColor') => `
    <svg viewBox="0 0 36 36" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="square">
      <path d="M4 17 L24 14 L33 14 L33 18 L24 19 L21 24 L15 24 L16 19 L6 20 Z" fill="${col}" fill-opacity="0.16"/>
      <path d="M13 13 L21 12" stroke-width="2"/>
      <path d="M25 16 L31 16" stroke-width="2.2"/>
    </svg>`,
};

export const CORE_CRYSTAL_SVG = (col = '#ffe04d') => `
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="${col}" stroke-width="1.8">
    <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="${col}" fill-opacity="0.22"/>
    <polygon points="12,6 17,9 17,15 12,18 7,15 7,9" fill="${col}" fill-opacity="0.75" stroke="none"/>
  </svg>`;

export const SHIELD_HEX_SVG = (col = '#6ef7ff') => `
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="${col}" stroke-width="1.7">
    <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="${col}" fill-opacity="0.18"/>
    <path d="M12 6 L12 18 M7 12 L17 12"/>
  </svg>`;

// Segmented LED bar (game-style reactor / stat pips!)
export function renderSegmentedBar(used, cap, segs = 20, overloaded = false) {
  const ratio = cap > 0 ? used / cap : 0;
  const filled = Math.min(segs, Math.round(ratio * segs));
  let html = '<div class="seg-bar">';
  for (let i = 0; i < segs; i++) {
    const isOn = i < filled;
    const isHot = overloaded ? i >= Math.floor(segs * 0.72) : i >= Math.floor(segs * 0.82);
    const cls = !isOn ? 'seg off' : overloaded ? 'seg crit' : isHot ? 'seg warn' : 'seg on';
    html += `<span class="${cls}"></span>`;
  }
  html += '</div>';
  return html;
}

// Evolution rank chevrons (Mk-I / Mk-II / OVERDRIVE)
export function renderTierPips(tier) {
  let html = '<span class="tier-pips">';
  for (let i = 0; i < 3; i++) {
    html += `<span class="tpip ${i <= tier ? (tier === 2 ? 'max' : 'on') : ''}"></span>`;
  }
  html += '</span>';
  return html;
}

// Center diegetic holographic targeting reticle framing the live 3D rotating mech
export function renderCenterHologramReticle(callsign, subline, overloaded = false) {
  const accent = overloaded ? '#ff5838' : '#64efff';
  return `
    <div class="holo-stage">
      <svg class="holo-ring-svg" viewBox="0 0 360 360">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.65"/>
            <stop offset="50%" stop-color="${accent}" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="#ffbe48" stop-opacity="0.55"/>
          </linearGradient>
        </defs>
        <g class="spin-slow" transform-origin="180 180">
          <circle cx="180" cy="180" r="158" fill="none" stroke="url(#ringGrad)" stroke-width="1.2" stroke-dasharray="28 10 6 10"/>
          <circle cx="180" cy="180" r="144" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="1" stroke-dasharray="3 9"/>
        </g>
        <g class="spin-rev" transform-origin="180 180">
          <path d="M 180 14 L 180 28 M 180 332 L 180 346 M 14 180 L 28 180 M 332 180 L 346 180" stroke="${accent}" stroke-opacity="0.55" stroke-width="2"/>
          <path d="M 70 46 A 162 162 0 0 1 124 22" fill="none" stroke="#ffbe48" stroke-width="2.2" stroke-opacity="0.7"/>
          <path d="M 290 314 A 162 162 0 0 1 236 338" fill="none" stroke="${accent}" stroke-width="2.2" stroke-opacity="0.7"/>
        </g>
        <!-- Crisp Corner L-Brackets -->
        <path d="M 38 72 L 38 38 L 72 38" fill="none" stroke="${accent}" stroke-width="2" stroke-opacity="0.65"/>
        <path d="M 288 38 L 322 38 L 322 72" fill="none" stroke="${accent}" stroke-width="2" stroke-opacity="0.65"/>
        <path d="M 38 288 L 38 322 L 72 322" fill="none" stroke="${accent}" stroke-width="2" stroke-opacity="0.65"/>
        <path d="M 288 322 L 322 322 L 322 288" fill="none" stroke="${accent}" stroke-width="2" stroke-opacity="0.65"/>
      </svg>
      <div class="holo-caption">
        <div class="holo-callsign">${callsign}</div>
        <div class="holo-sub">${subline}</div>
      </div>
    </div>
  `;
}
