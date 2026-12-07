// True Retro Pixel-Art Sprite Sheet Compiler (Hand-Crafted Pixel Matrices + 1px Crisp Outline)
// Zero 3D polygons, zero blurry vectors — 100% authentic square-pixel raster sprites on offscreen canvases!

export const PALETTE = {
  '.': null, // transparent
  // Dark outlines & obsidian armor
  k: '#141824', // obsidian dark
  K: '#090b12', // deepest outline
  g: '#2e364a', // gunmetal
  s: '#6a7894', // steel silver
  S: '#aab8d0', // bright silver
  w: '#d9e4f2', // off-white / bone
  W: '#ffffff', // pure white highlight
  // Lu Bu crimson lacquer ramp
  d: '#4d0a14', // deep crimson shadow
  r: '#a81422', // metallic crimson
  R: '#eb2f38', // crimson highlight
  // Gold & Amber (Cao Ren / Boss trim)
  o: '#9e440c', // deep amber shadow
  a: '#e67e1e', // amber orange
  A: '#ffba3b', // bright amber-gold
  y: '#d99a1e', // antique gold
  Y: '#ffe46b', // gold glint
  // Royal / Ice blue
  b: '#1f44b8', // royal blue
  i: '#7aa4c7', // ice-silver blue
  // Emissive / Crystal colors
  c: '#18b8cc', // ice-cyan crystal mid
  C: '#78ffff', // blazing cyan glow
  v: '#7c2ee6', // star violet
  V: '#f052c8', // star magenta
  m: '#d91642', // crimson laser/core
  M: '#ff6e88', // bright crimson core
  // Enemy olive-iron ramp
  e: '#25332d',
  E: '#435c4e',
  h: '#6c8a76',
};

// Compile an ASCII pixel grid into an offscreen HTMLCanvasElement with automatic 1px crisp dark outline
// Also returns a separate `emissive` canvas containing only glowing pixels (C, c, V, M, Y) for crisp pixel glow!
function compileSprite(rows, customPalette = null, addOutline = true) {
  const pal = customPalette ? { ...PALETTE, ...customPalette } : PALETTE;
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const pad = addOutline ? 1 : 0;
  const cw = w + pad * 2;
  const ch = h + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = cw;
  glowCanvas.height = ch;
  const gctx = glowCanvas.getContext('2d');

  const grid = Array.from({ length: h }, (_, y) => {
    const line = rows[y];
    return Array.from({ length: w }, (_, x) => (x < line.length ? line[x] : '.'));
  });

  // 1. Crisp 1px dark retro outline around opaque pixels (4-neighbor + diagonal corner fill for clean silhouette)
  if (addOutline) {
    ctx.fillStyle = '#070910';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y][x] !== '.' && pal[grid[y][x]]) continue;
        let touches = false;
        for (let dy = -1; dy <= 1 && !touches; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
            const ny = y + dy, nx = x + dx;
            if (ny >= 0 && ny < h && nx >= 0 && nx < w && grid[ny][nx] !== '.' && pal[grid[ny][nx]]) {
              touches = true;
              break;
            }
          }
        }
        if (touches) ctx.fillRect(x + pad, y + pad, 1, 1);
      }
    }
    // Outer border pixels
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y][x] === '.' || !pal[grid[y][x]]) continue;
        if (x === 0) ctx.fillRect(0, y + pad, 1, 1);
        if (x === w - 1) ctx.fillRect(cw - 1, y + pad, 1, 1);
        if (y === 0) ctx.fillRect(x + pad, 0, 1, 1);
        if (y === h - 1) ctx.fillRect(x + pad, ch - 1, 1, 1);
      }
    }
  }

  // 2. Fill pixel colors & extract glowing emissive pixels
  const emissiveKeys = new Set(['C', 'c', 'V', 'M', 'm']);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const chKey = grid[y][x];
      const col = pal[chKey];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x + pad, y + pad, 1, 1);
      if (emissiveKeys.has(chKey)) {
        gctx.fillStyle = col;
        gctx.fillRect(x + pad, y + pad, 1, 1);
      }
    }
  }

  // 3. Pure white flash silhouette for retro hit-flash feedback
  const flashCanvas = document.createElement('canvas');
  flashCanvas.width = cw;
  flashCanvas.height = ch;
  const fctx = flashCanvas.getContext('2d');
  fctx.fillStyle = '#ffffff';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x] !== '.' && pal[grid[y][x]]) {
        fctx.fillRect(x + pad, y + pad, 1, 1);
      }
    }
  }

  return { canvas, glowCanvas, flashCanvas, w: cw, h: ch };
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1. 赤黑吕布 (MNM-XH07 2.5头身 酷帅尖锐 SD 像素精灵 — 24×24 核心体)
// ═══════════════════════════════════════════════════════════════════════════════
const LUBU_FRONT = [
  '.......k........k.......',
  '......krk..kk..krk......',
  '....k..krkkCckrk..k.....',
  '....kk..kkCCCkk..kk.....',
  '..kkggk..kCck..kggkk....',
  '...kkkkkkkrRkkkkkkk.....',
  '.....krrRkkkkRrrk.......',
  '.....krkCCkkCCkrk.......',
  '....krrkWwwwwWkrrk......',
  '...c..kWWwwwwWWk..c.....',
  '..cC..krkRrrRkrk..Cc....',
  '.cCkkkrRRkYYkRRrkkkCc...',
  '.kRRrkdrRRrrRRrdkrRRk...',
  '.krrrk.kRWWWWkrk.krrrk..',
  '..krrk..kkyykk..krrk....',
  '..krgk..skCCks..kgrk....',
  '..kggk.kkrRRrkk.kggk....',
  '...kk.kkdRRRRdkk.kk.....',
  '.....kk.kRRRRk.kk.......',
  '.....krk.kRRk.krk.......',
  '....kRRk..kk..kRRk......',
  '....krrk......krrk......',
  '...Wkkdk......kdkkW.....',
  '...Wkkk........kkkW.....',
];

const LUBU_BACK = [
  '.......k........k.......',
  '......krk..kk..krk......',
  '....k..krkkkkkrk..k.....',
  '....kk..kkrRrkk..kk.....',
  '..kkggk..krrk..kggkk....',
  '...kkkkkkrrrrkkkkkk.....',
  '.....krrRRRRRRrrk.......',
  '.....krrrrrrrrrrk.......',
  '....krrrkkkkkkrrrk......',
  '...c..kkddddddkk..c.....',
  '..cC..kkgkkkkggk..Cc....',
  '.cCkkkrkggggggkrkkkCc...',
  '.kRRrkdkgCggCgkdgrRRk...',
  '.krrrk.kggggggk.krrrk...',
  '..krrk..kkddkk..krrk....',
  '..krgk..krrrrk..kgrk....',
  '..kggk.kkrRRrkk.kggk....',
  '...kk.kkdrrrrdkk.kk.....',
  '.....kk.krrrrk.kk.......',
  '.....krk.krrk.krk.......',
  '....krrk..kk..krrk......',
  '....kddk......kddk......',
  '...Wkkdk......kdkkW.....',
  '...Wkkk........kkkW.....',
];

// ═══════════════════════════════════════════════════════════════════════════════
// 2. 玉罗刹·曹仁 (MNP-XH02CE 修长真比例星辰机甲像素精灵 — 22×28 核心体)
// ═══════════════════════════════════════════════════════════════════════════════
const CAOREN_FRONT = [
  '.....W....rr....W.....',
  '......W..rCCr..W......',
  '....r..WWrrrrWW..r....',
  '.....rk.krrrrk.kr.....',
  '......kkCCkkCCkk......',
  '.......kWwwwwWk.......',
  '..k.....kkrRkk.....k..',
  '.krk.bb..kAAk..bb.krk.',
  'krAkbAAkaAAAAakAAbkArk',
  'kAAkkAAkAACCAAkAAkkAAk',
  '.krrkAAkaAAAAakAAkrrk.',
  '..kikk..kaAAak..kkik..',
  '..kisk...kssk...ksik..',
  '.kAAk....kssk....kAAk.',
  '.kaAk...kaCCak...kAak.',
  '.kaak..kAAaaAAk..kaak.',
  '..kk..kAAkAAkAAk..kk..',
  '.....kAAk.AA.kAAk.....',
  '.....kWk.kWWk.kWk.....',
  '.....kiW..kk..Wik.....',
  '.....kii......iik.....',
  '....kbCk......kCbk....',
  '....kAAk......kAAk....',
  '....kAAk......kAAk....',
  '....kaak......kaak....',
  '...krrak......karrk...',
  '...kYYk........kYYk...',
  '..WWkk..........kkWW..',
];

const CAOREN_BACK = [
  '.....W....rr....W.....',
  '......W..rrrr..W......',
  '....r..WWrrrrWW..r....',
  '.....rk.krrrrk.kr.....',
  '......kkrrrrrrkk......',
  '.......krrrrrrk.......',
  '..k.....kkggkk.....k..',
  '.krk.bb..krrk..bb.krk.',
  'krAkbAAkrRRRRrkAAbkArk',
  'kAAkkAAkrgVVgrkAAkkAAk',
  '.krrkAAkrggggkrAAkrrk.',
  '..kikk..krrrrk..kkik..',
  '..kisk...kggk...ksik..',
  '.kAAk....kssk....kAAk.',
  '.kaAk...kAAAAk...kAak.',
  '.kaak..kAAaaAAk..kaak.',
  '..kk..kAAkAAkAAk..kk..',
  '.....kaak.aa.kaak.....',
  '.....kis.kssk.sik.....',
  '.....kii..kk..iik.....',
  '.....kii......iik.....',
  '....kggk......kggk....',
  '....kaak......kaak....',
  '....kaak......kaak....',
  '....kork......krok....',
  '...krrk........krrk...',
  '...kYYk........kYYk...',
  '..WWkk..........kkWW..',
];

// ═══════════════════════════════════════════════════════════════════════════════
// 3. 曜黑鎏金·星宿魔将 Boss (34×34 压迫感巨型像素 Boss)
// ═══════════════════════════════════════════════════════════════════════════════
const BOSS_FRONT = [
  '..........Y............Y..........',
  '.........yY.....kk.....Yy.........',
  '........yYk....kYYk....kYy........',
  '........kYk...kYMMYk...kYk........',
  '........kYkkkkkYMMYkkkkkYk........',
  '.........kYYYYkggggkYYYYk.........',
  '..........kggggkkkkggggk..........',
  '..........kgkkMMMMMMkkgk..........',
  '....kk....kggkggggggkggk....kk....',
  '...kYk..kkkggkYYYYYYkggkkk..kYk...',
  '..kYYk.kYYYYkggggggggkYYYYk.kYYk..',
  '.kYYkkkYggggkYggggggYkggggYkYYk...',
  '.kYgggYYggggkgYYMMYYgkggggYYgggYk.',
  '.kggggYYggggkgYMMMMYgkggggYYggggk.',
  '.kggggYYkggkkgYMMMMYgkggkkYYggggk.',
  '..kgggYk.kk.kggYMMYggk.kk.kYgggk..',
  '..kggkYk....kgggYYgggk....kYkggk..',
  '..kggkYk...kYYggggggYYk...kYkggk..',
  '..kYYkggk..kYgYMMMMYgYk..kggkYYk..',
  '..kgggggk..kggYYYYYYggk..kgggggk..',
  '..kgggggk.kYYkggggggkYYk.kgggggk..',
  '...kgggk.kYggkYggggYkggYk.kgggk...',
  '...kYYk..kgggkYggggYkgggk..kYYk...',
  '....kk..kYgggkYggggYkgggYk..kk....',
  '........kggggk.kYYk.kggggk........',
  '.......kYggggk..kk..kggggYk.......',
  '.......kggggk........kggggk.......',
  '.......kYYYYk........kYYYYk.......',
  '......kYggggk........kggggYk......',
  '......kgggggk........kgggggk......',
  '......kgggggk........kgggggk......',
  '.....kYggggYk........kYggggYk.....',
  '.....kYYYYYYk........kYYYYYYk.....',
  '.....kkkkkkkk........kkkkkkkk.....',
];

// ═══════════════════════════════════════════════════════════════════════════════
// 4. 铁卫杂兵机甲 (18×18 经典暗绿/铁灰独眼像素兵)
// ═══════════════════════════════════════════════════════════════════════════════
const ENEMY_FRONT = [
  '.......kkkk.......',
  '......kEEEEk......',
  '.....kEEhhEEk.....',
  '.....kEkkkkEk.....',
  '.....kEkMMkEk.....',
  '....kEEeeeeEEk....',
  '..kkEEEkggkEEEkk..',
  '.kEEhhEkggkEhhEEk.',
  '.kEEEEkEEEEkEEEEk.',
  '.keeeEkEhhEkEeeek.',
  '..kEEk.kggk.kEEk..',
  '..kggk.kEEk.kggk..',
  '...kk.kEEEEk.kk...',
  '.....kEEkkEEk.....',
  '.....kEE..EEk.....',
  '....khhE..Ehhk....',
  '....keee..eeek....',
  '...kkkk....kkkk...',
];

export function buildPixelSpriteBank() {
  return {
    lubuFront: compileSprite(LUBU_FRONT),
    lubuBack: compileSprite(LUBU_BACK),
    caorenFront: compileSprite(CAOREN_FRONT),
    caorenBack: compileSprite(CAOREN_BACK),
    bossFront: compileSprite(BOSS_FRONT),
    enemyFront: compileSprite(ENEMY_FRONT),
  };
}
