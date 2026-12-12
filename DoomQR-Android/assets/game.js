/* GRIMHOLD v4.1 - offline pixel-art tower defense for Android (WebView shell).
   Every run generates a big random battlefield with 2-3 roads into the keep:
   drag to pan, pinch or +/- to zoom. 5 towers (cannon, mortar, frost, archer,
   tesla) and 3 coin-priced area spells (heal, rage, lightning) live in a
   swipeable 5-card bar. Enemies damage and destroy towers (FIX or HEAL them),
   bombers and balloons blow them up, bosses enrage, and night waves bring
   shades and dark monsters. Hard by design, built for long runs. */
(function () {
'use strict';

/* ================= basics ================= */
var M = Math, sin = M.sin, cos = M.cos, hypot = M.hypot, min = M.min, max = M.max, floor = M.floor,
  ceil = M.ceil, abs = M.abs, round = M.round, pow = M.pow;
var doc = document;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function nowMs() { return window.performance && window.performance.now ? window.performance.now() : Date.now(); }
function inRect(b, x, y) { return x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h; }
function inRectPad(b, x, y, p) { return x >= b.x - p && x < b.x + b.w + p && y >= b.y - p && y < b.y + b.h + p; }

var PAL = '000211423742a52e72fa3fd8ffe453564786cb83a58e664aa7dbbcdeec23f6537b7ce766a98'.match(/.../g).map(function (h) { return '#' + h; });
var SPRITE_DATA = '0000000100120141013111111111011100001000110111111131121100110001000301220124012212121222012101103000031111111131111111441211011000000011012201123333034403433333000000000011012211223333343433330003002301230122001200010444444400010012012300120123123300040004';
/* Full 3x5 pixel font. The original game only encoded digits and a-i, so the
   expanded UI needs its own complete alphabet. */
var FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111',
  '3': '111001111001111', '4': '101101111001001', '5': '111100111001111',
  '6': '111100111101111', '7': '111001010010010', '8': '111101111101111',
  '9': '111101111001111',
  'A': '010101111101101', 'B': '110101110101110', 'C': '011100100100011',
  'D': '110101101101110', 'E': '111100110100111', 'F': '111100110100100',
  'G': '011100101101011', 'H': '101101111101101', 'I': '111010010010111',
  'J': '001001001101010', 'K': '101101110101101', 'L': '100100100100111',
  'M': '101111111101101', 'N': '101111111111101', 'O': '010101101101010',
  'P': '110101110100100', 'Q': '010101101111011', 'R': '110101110101101',
  'S': '011100010001110', 'T': '111010010010010', 'U': '101101101101111',
  'V': '101101101101010', 'W': '101101111111101', 'X': '101101010101101',
  'Y': '101101010010010', 'Z': '111001010100111',
  '-': '000000111000000', '+': '000010111010000', '.': '000000000000010',
  ',': '000000000010100', ':': '000010000010000', '/': '001001010100100',
  '%': '101001010100101', '!': '010010010000010', '?': '110001010000010',
  "'": '010010000000000', '(': '001010010010001', ')': '100010010010100',
  '=': '000111000111000', '*': '000101010101000', '<': '001010100010001',
  '>': '100010001010100', '#': '101111101111101', '_': '000000000000111'
};

/* ================= layout ================= */
/* Logical screen is 100 x 238. The canvas renders it R times larger so the
   battlefield can zoom out and still keep crisp pixels. */
var W = 100, H = 238, R = 5;
var HUD_H = 12, MAP_Y = 12, MAP_H = 186, MAP_B = MAP_Y + MAP_H;
var CARD_Y = 199, CARD_H = 18, CARD_W = 18, CARD_STEP = 20, CARD_SLOTS = 5;
var BAR_Y = 221, BAR_H = 16;

var cv = doc.createElement('canvas');
cv.width = W * R;
cv.height = H * R;
doc.body.style.cssText = 'margin:0;background:#211';
doc.body.appendChild(cv);
var screen = cv.getContext('2d');

/* ================= drawing helpers ================= */
function makeCanvas(w, h) { var c = doc.createElement('canvas'); c.width = w; c.height = h; return c; }
function fill(g, x, y, w, h, c) { g.fillStyle = PAL[c] || c; g.fillRect(x | 0, y | 0, w, h); }
function drawSprite(g, img, x, y, size) { g.drawImage(img, 0, 0, 10, 10, x | 0, y | 0, size || 10, size || 10); }

/* the original packed 8x8 mirrored sprites, outlined to 10x10 */
function sprite(index, colors) {
  var c = makeCanvas(10, 10), g = c.getContext('2d'), r, x, y, a, col;
  for (r = 0; r < 128; r++) {
    x = 7 & r; y = r >> 3 & 7;
    a = SPRITE_DATA[32 * index + 4 * y + (x > 3 ? 7 - x : x)];
    if (a > 0) {
      col = r < 64 ? 1 : colors[a - 1];
      g.fillStyle = PAL[col] || col || '#fff';
      g.fillRect(x + (r > 63 ? 1 : 0), y + (r > 63 ? 1 : 0), r < 64 ? 3 : 1, r < 64 ? 3 : 1);
    }
  }
  return c;
}
/* hand drawn 8x8 art in the same outlined style; legend maps letters to colours */
function artSprite(rows, legend) {
  var c = makeCanvas(10, 10), g = c.getContext('2d'), x, y, ch, v;
  g.fillStyle = PAL[1];
  for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) if (rows[y].charAt(x) !== '.') g.fillRect(x, y, 3, 3);
  for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) {
    ch = rows[y].charAt(x);
    if (ch === '.') continue;
    v = legend[ch];
    g.fillStyle = PAL[v] || v || '#f0f';
    g.fillRect(x + 1, y + 1, 1, 1);
  }
  return c;
}

function text(str, x, y, color, scale) {
  var g = screen;
  scale = scale || 1; str = String(str).toUpperCase();
  var n = str.length, r, ch, glyph, b;
  g.fillStyle = PAL[color] || color || '#fff';
  for (r = 0; r < n; r++) {
    ch = str.charAt(r);
    if (ch === ' ') continue;
    glyph = FONT[ch];
    if (!glyph) continue;
    for (b = 0; b < 15; b++) {
      if (glyph.charAt(b) === '1') {
        g.fillRect((x + (4 * r + b % 3 - 2 * n) * scale) | 0, (y + ((b / 3) | 0) * scale) | 0, scale, scale);
      }
    }
  }
}
function textW(str) { return String(str).length * 4 - 1; }
function textL(str, x, y, color, scale) { str = String(str); text(str, x + 2 * str.length * (scale || 1), y, color, scale); }
function textS(str, x, y, color, scale) { var s = scale || 1; text(str, x + s, y + s, 1, s); text(str, x, y, color, s); }

var ICONS = {
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  coin: ['.###.', '#####', '#####', '#####', '.###.'],
  gem: ['.###.', '#####', '.###.', '..#..'],
  lock: ['.##.', '#..#', '####', '####'],
  pause: ['##.##', '##.##', '##.##', '##.##', '##.##'],
  play: ['#....', '###..', '#####', '###..', '#....'],
  fast: ['#..#...', '##.##..', '#######', '##.##..', '#..#...'],
  note: ['..###', '..#.#', '..#..', '###..', '###..'],
  spk: ['...#', '..##', '####', '####', '..##', '...#'],
  xs: ['#.#', '.#.', '#.#'],
  plus: ['.#.', '###', '.#.'],
  minus: ['###'],
  home: ['#.#.#', '#####', '##.##', '##.##'],
  left: ['.#', '#.', '.#'],
  right: ['#.', '.#', '#.']
};
function icon(name, x, y, c) {
  var rows = ICONS[name], r, k, ox = x | 0, oy = y | 0;
  screen.fillStyle = PAL[c] || c;
  for (r = 0; r < rows.length; r++) for (k = 0; k < rows[r].length; k++) if (rows[r].charAt(k) === '#') screen.fillRect(ox + k, oy + r, 1, 1);
}
function coinIcon(x, y) { icon('coin', x, y, 6); fill(screen, x + 1, y + 1, 1, 1, 8); fill(screen, x + 3, y + 3, 1, 1, 4); }
function gemIcon(x, y) { icon('gem', x, y, 14); fill(screen, x + 1, y + 1, 1, 1, 8); }
function border(b, c) {
  fill(screen, b.x, b.y, b.w, 1, c); fill(screen, b.x, b.y + b.h - 1, b.w, 1, c);
  fill(screen, b.x, b.y, 1, b.h, c); fill(screen, b.x + b.w - 1, b.y, 1, b.h, c);
}
function circle(g, x, y, r, color) {
  g.strokeStyle = PAL[color] || color;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x, y, max(1, r), 0, 6.2832);
  g.stroke();
}
function disc(g, x, y, r, color) { g.fillStyle = PAL[color] || color; g.beginPath(); g.arc(x, y, max(1, r), 0, 6.2832); g.fill(); }

/* ================= random battlefield ================= */
var seed = (M.random() * 2147483646 + 1) | 0;
function rand() { seed = (16807 * seed) % 2147483647; return seed / 2147483647; }
function pick(a) { return a[floor(rand() * a.length)]; }

var COLS = 24, ROWS = 42, TILE = 10, WORLD_W = COLS * TILE, WORLD_H = ROWS * TILE, NCELL = COLS * ROWS;
var G_EMPTY = 0, G_ROAD = 1, G_TREE = 2, G_BASE = 3, G_HALL = 4, G_TOWER = 5, G_KEEP = 6, G_PLAN = 7;
var DIG_WAVE = 6; /* hidden roads can only start being dug from this wave */
var ZONE_R1 = 7.5, ZONE_R2 = 13.5, ZONE2_WAVE = 3, ZONE3_WAVE = 8;
var grid = [], zoneOf = [], routes = [], trees = [];
var baseCell = [0, 0], basePos = [0, 0], zoneLabel = [];
var SIDE_DIR = { T: [0, -1], B: [0, 1], L: [-1, 0], R: [1, 0] };

function cellAt(c, r) { return r * COLS + c; }
function inMap(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS; }
function cheb(c, r, k) { return max(abs(c - k[0]), abs(r - k[1])); }

function walkLeg(out, a, b, style) {
  var x = a[0], y = a[1], tx = b[0], ty = b[1];
  function stepX(to) { while (x !== to) { x += to > x ? 1 : -1; out.push([x, y]); } }
  function stepY(to) { while (y !== to) { y += to > y ? 1 : -1; out.push([x, y]); } }
  if (style === 0) { stepX(tx); stepY(ty); }
  else if (style === 1) { stepY(ty); stepX(tx); }
  else if (style === 2) { stepX(x + round((tx - x) * (.3 + rand() * .4))); stepY(ty); stepX(tx); }
  else { stepY(y + round((ty - y) * (.3 + rand() * .4))); stepX(tx); stepY(ty); }
}
function legStyle() { return rand() < .55 ? 2 + floor(rand() * 2) : floor(rand() * 2); }
/* The keep sits near the middle of the map and 3 or 4 roads attack it from
   different edges. Each road winds through its own wedge of the map
   (a = depth from its edge, b = sideways) and runs the last 3 tiles straight in. */
function sideCell(s, a, b) { return s === 'T' ? [b, a] : s === 'B' ? [b, ROWS - 1 - a] : s === 'L' ? [a, b] : [COLS - 1 - a, b]; }
function sideDepth(s, c, r) { return s === 'T' ? r : s === 'B' ? ROWS - 1 - r : s === 'L' ? c : COLS - 1 - c; }
function sideLat(s, c, r) { return s === 'T' || s === 'B' ? c : r; }
function chooseSides(n, kc) {
  var lr = kc < COLS / 2 ? 'R' : 'L', x = rand();
  if (n === 4) return ['T', 'B', 'L', 'R'];
  if (n === 3) return ['T', 'B', lr];
  return x < .6 ? ['T', 'B'] : x < .8 ? ['T', lr] : ['B', lr];
}
/* deep[k][cell] = the cell and everything within 2 tiles belongs to wedge k */
function wedgeMasks(sides, kc, kr) {
  var own = [], deep = [], i, k, c, r, u, v, sc, bs, dx, dy, ok;
  for (i = 0; i < NCELL; i++) {
    c = i % COLS; r = floor(i / COLS); u = (c - kc) / (COLS / 2); v = (r - kr) / (ROWS / 2); bs = -9;
    for (k = 0; k < sides.length; k++) {
      sc = sides[k] === 'T' ? -v : sides[k] === 'B' ? v : sides[k] === 'L' ? -u : u;
      if (sc > bs) { bs = sc; own[i] = k; }
    }
  }
  for (k = 0; k < sides.length; k++) {
    deep[k] = [];
    for (i = 0; i < NCELL; i++) {
      c = i % COLS; r = floor(i / COLS); ok = own[i] === k;
      for (dy = -2; dy <= 2 && ok; dy++) for (dx = -2; dx <= 2; dx++) {
        if (inMap(c + dx, r + dy) && own[cellAt(c + dx, r + dy)] !== k) { ok = false; break; }
      }
      deep[k][i] = ok;
    }
  }
  return deep;
}
function genRoute(s, mask, kc, kr) {
  var ak = sideDepth(s, kc, kr), span = s === 'T' || s === 'B' ? COLS : ROWS, d = SIDE_DIR[s];
  var n = ak >= 16 ? 3 + floor(rand() * 2) : 2 + floor(rand() * 2), wps = [], i, a, b, cands, best, c2, j, cell, prev = 0;
  for (i = 0; i < n; i++) {
    a = round(lerp(2, ak - 5, i / (n - 1)));
    if (i > 0 && i < n - 1) a += floor(rand() * 3) - 1;
    cands = [];
    for (b = 1; b < span - 1; b++) { cell = sideCell(s, a, b); if (inMap(cell[0], cell[1]) && mask[cellAt(cell[0], cell[1])]) cands.push(b); }
    if (!cands.length) return null;
    best = pick(cands);
    if (i > 0) for (j = 0; j < 2; j++) { c2 = pick(cands); if (abs(c2 - prev) > abs(best - prev)) best = c2; }
    prev = best;
    wps.push(sideCell(s, a, best));
  }
  var gate = [kc + d[0] * 3, kr + d[1] * 3], start = sideCell(s, -1, sideLat(s, wps[0][0], wps[0][1])), cells = [start];
  walkLeg(cells, start, wps[0], 0);
  for (i = 1; i < n; i++) walkLeg(cells, wps[i - 1], wps[i], legStyle());
  walkLeg(cells, wps[n - 1], gate, legStyle());
  walkLeg(cells, gate, [kc, kr], 0);
  return cells;
}
/* valid = inside the map, never crosses or hugs itself, never touches another
   road except right at the keep */
function routeOK(cells, taken, kc, kr, minLen, maxLen) {
  var n = cells.length, idx = {}, i, c, k, dx, dy, x, y, near, K = [kc, kr];
  if (n - 1 < minLen || n - 1 > maxLen) return false;
  for (i = 1; i < n; i++) {
    c = cells[i];
    if (!inMap(c[0], c[1])) return false;
    k = cellAt(c[0], c[1]);
    if (idx[k] !== undefined) return false;
    if (i < n - 2 && cheb(c[0], c[1], K) <= 1) return false;
    idx[k] = i;
  }
  for (i = 1; i < n; i++) {
    c = cells[i]; near = cheb(c[0], c[1], K) <= 1;
    for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
      x = c[0] + dx; y = c[1] + dy;
      if (!inMap(x, y)) continue;
      k = cellAt(x, y);
      if ((dx || dy) && idx[k] !== undefined && abs(idx[k] - i) > 2) return false;
      if (taken[k] && !(near && cheb(x, y, K) <= 1)) return false;
    }
  }
  return true;
}
function makeRoute(cells, side) { return { cells: cells, len: (cells.length - 1) * TILE, side: side, ent: cells[1], pulse: 0 }; }
function fallbackRoutes() {
  var defs = [['T', [[5, -1], [5, 4], [18, 4], [18, 10], [6, 10], [6, 15], [12, 15], [12, 21]]],
    ['B', [[18, ROWS], [18, 37], [5, 37], [5, 31], [17, 31], [17, 27], [12, 27], [12, 21]]]], out = [], i, k, cells;
  for (k = 0; k < defs.length; k++) {
    cells = [defs[k][1][0]];
    for (i = 1; i < defs[k][1].length; i++) walkLeg(cells, defs[k][1][i - 1], defs[k][1][i], 1);
    out.push(makeRoute(cells, defs[k][0]));
  }
  return out;
}
function buildMap() {
  var att, k, t, i, kc = 12, kr = 21, sides, deep, taken, cells, cand, ak, ok = false, dx, dy, d;
  /* 3 or 4 roads per map (1 open + the rest dug later); if a 4-road map
     will not fit, fall back to 3, then 2 */
  var want = rand() < .5 ? 3 : 4;
  for (att = 0; att < 60 && !ok; att++) {
    kc = 9 + floor(rand() * 6); kr = 17 + floor(rand() * 8);
    sides = chooseSides(att < 30 ? want : att < 50 ? 3 : 2, kc);
    deep = wedgeMasks(sides, kc, kr);
    taken = {}; routes = []; ok = true;
    for (k = 0; k < sides.length && ok; k++) {
      ak = sideDepth(sides[k], kc, kr); cells = null;
      for (t = 0; t < 300 && !cells; t++) {
        cand = genRoute(sides[k], deep[k], kc, kr);
        if (cand && routeOK(cand, taken, kc, kr, max(26, ak + 16), ak * 3 + 30)) cells = cand;
      }
      if (!cells) { ok = false; break; }
      for (i = 1; i < cells.length; i++) taken[cellAt(cells[i][0], cells[i][1])] = 1;
      routes.push(makeRoute(cells, sides[k]));
    }
  }
  if (!ok) { kc = 12; kr = 21; routes = fallbackRoutes(); }
  /* only the longest road is open at the start; the others are hidden plans
     that get dug out, a few tiles per monster that reaches the keep */
  routes.sort(function (a, b) { return b.cells.length - a.cells.length; });
  for (k = 0; k < routes.length; k++) { routes[k].open = k === 0; routes[k].built = k === 0 ? routes[k].cells.length - 1 : 0; }
  for (i = 0; i < NCELL; i++) grid[i] = G_EMPTY;
  for (k = routes.length - 1; k >= 0; k--) for (i = 1; i < routes[k].cells.length; i++) grid[cellAt(routes[k].cells[i][0], routes[k].cells[i][1])] = k === 0 ? G_ROAD : G_PLAN;
  baseCell = [kc, kr];
  grid[cellAt(kc, kr)] = G_BASE;
  for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
    if (inMap(kc + dx, kr + dy) && grid[cellAt(kc + dx, kr + dy)] === G_EMPTY) grid[cellAt(kc + dx, kr + dy)] = G_KEEP;
  }
  basePos = [kc * TILE + 5, kr * TILE + 5];
  for (i = 0; i < NCELL; i++) {
    d = hypot(i % COLS - kc, floor(i / COLS) - kr);
    zoneOf[i] = d <= ZONE_R1 ? 1 : d <= ZONE_R2 ? 2 : 3;
  }
  plantTrees();
  computeZoneLabels();
}
/* only 4 or 5 lone trees per map, spread out and away from the road */
function plantTrees() {
  var want = 4 + (rand() < .5 ? 1 : 0), tries = 0, c, r, ok, dx, dy, k;
  trees = [];
  while (trees.length < want && tries++ < 5000) {
    c = 1 + floor(rand() * (COLS - 2)); r = 1 + floor(rand() * (ROWS - 2)); ok = true;
    for (dy = -1; dy <= 1 && ok; dy++) for (dx = -1; dx <= 1; dx++) if (grid[cellAt(c + dx, r + dy)] !== G_EMPTY) { ok = false; break; }
    if (!ok || hypot(c - baseCell[0], r - baseCell[1]) < 4) continue;
    for (k = 0; k < trees.length; k++) if (hypot(c - trees[k][0], r - trees[k][1]) < 7) { ok = false; break; }
    if (!ok) continue;
    trees.push([c, r]);
    grid[cellAt(c, r)] = G_TREE;
  }
}
/* put the "WAVE n" zone labels in the direction that keeps them farthest from any road */
function computeZoneLabels() {
  var dirs = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]], best = null, bs = -1, k, z, i, j, q, dd;
  for (k = 0; k < dirs.length; k++) {
    var l = hypot(dirs[k][0], dirs[k][1]), ux = dirs[k][0] / l, uy = dirs[k][1] / l, pts = [], score = 999;
    for (z = 2; z <= 3; z++) {
      var rr = (z === 2 ? ZONE_R1 + 2.2 : ZONE_R2 + 2.5) * TILE;
      var p = [clamp(basePos[0] + ux * rr, 22, WORLD_W - 22), clamp(basePos[1] + uy * rr, 8, WORLD_H - 8)];
      pts[z] = p;
      for (j = 0; j < routes.length; j++) for (i = 1; i < routes[j].cells.length; i++) {
        q = routes[j].cells[i];
        dd = hypot(q[0] * TILE + 5 - p[0], q[1] * TILE + 5 - p[1]);
        if (dd < score) score = dd;
      }
    }
    if (score > bs) { bs = score; best = pts; }
  }
  zoneLabel[2] = best[2]; zoneLabel[3] = best[3];
}
function pathToXY(rt, d) {
  var cs = rt.cells, f = d / TILE, i = clamp(floor(f), 0, cs.length - 2), k = clamp(f - i, 0, 1), a = cs[i], b = cs[i + 1];
  return [(a[0] + (b[0] - a[0]) * k) * TILE + 5, (a[1] + (b[1] - a[1]) * k) * TILE + 5];
}
function canPlace(c, r) {
  if (!inMap(c, r)) return false;
  var i = cellAt(c, r);
  return grid[i] === G_EMPTY && zoneOf[i] <= zonesUnlocked;
}

var mapCanvas = makeCanvas(WORLD_W, WORLD_H), mapCtx = mapCanvas.getContext('2d');
var lockCanvas = makeCanvas(WORLD_W, WORLD_H), lockCtx = lockCanvas.getContext('2d');
var scorchCount = 0, rubbleCount = 0;

function chevron(g, cx, cy, dx, dy) {
  for (var k = -1; k <= 1; k++) {
    var o = abs(k);
    fill(g, cx + dx * (1 - o) + (dy ? k : 0) - dx, cy + dy * (1 - o) + (dx ? k : 0) - dy, 1, 1, 24);
  }
}
/* paint road cells a+1..b of a route (segment k joins cell k and k+1) */
function paintRoad(rt, a, b) {
  var g = mapCtx, cs = rt.cells, i, k, x, y, pass, s0;
  if (b <= a) return;
  for (pass = 0; pass < 2; pass++) {
    s0 = pass ? max(0, a - 1) : a;
    for (i = s0; i < b; i++) {
      var p = cs[i], q = cs[i + 1];
      fill(g, min(p[0], q[0]) * TILE + pass, min(p[1], q[1]) * TILE + pass,
        (abs(p[0] - q[0]) + 1) * TILE - 2 * pass, (abs(p[1] - q[1]) + 1) * TILE - 2 * pass, pass ? 12 : 24);
    }
  }
  for (i = a + 1; i <= b; i++) {
    x = cs[i][0] * TILE; y = cs[i][1] * TILE;
    for (k = 0; k < 3; k++) fill(g, x + 2 + rand() * 6, y + 2 + rand() * 6, 1, 1, rand() < .5 ? 24 : '#b9a679');
  }
  /* direction chevrons on cells that later digging will not paint over again */
  for (i = max(3, a - 1); i <= (b >= cs.length - 1 ? b - 1 : b - 2); i++) {
    if ((i - 3) % 5 === 0 && i < cs.length - 4) chevron(g, cs[i][0] * TILE + 5, cs[i][1] * TILE + 5, cs[i + 1][0] - cs[i][0], cs[i + 1][1] - cs[i][1]);
  }
}
/* a monster reached the keep: dig the next hidden road one step further.
   Steps are sized to the road so 5 hits open it (a boss hit counts as 3) -
   before, 2 tiles per hit meant you ran out of lives long before a road opened. */
var DIG_STEPS = 5;
function digRoute(steps) {
  var rt = null, i, c, k, fresh = [];
  /* keep digging the road already started; otherwise pick a random hidden one */
  for (i = 0; i < routes.length; i++) if (!routes[i].open) { if (routes[i].built > 0) { rt = routes[i]; break; } fresh.push(routes[i]); }
  if (!rt && fresh.length) rt = pick(fresh);
  if (!rt) return;
  var n0 = rt.built, last = rt.cells.length - 1;
  var b = min(last, n0 + steps * max(3, ceil(last / DIG_STEPS)));
  if (n0 === 0) { pushBanner('NEW ROAD BEING DUG!', 19); pushBanner('LEAKS DIG IT DEEPER', 3); }
  rt.built = b;
  for (i = n0 + 1; i <= b; i++) {
    c = rt.cells[i]; k = cellAt(c[0], c[1]);
    if (grid[k] === G_PLAN) grid[k] = G_ROAD;
    burst(c[0] * TILE + 5, c[1] * TILE + 5, [24, 23, 12, 3], 6, 20);
  }
  paintRoad(rt, n0, b);
  rt.pulse = .8;
  c = rt.cells[b];
  floatText(c[0] * TILE + 5, c[1] * TILE - 2, b >= last ? 'OPEN!' : 'DIG ' + round(b / last * 100) + '%', 24);
  if (b >= last) {
    rt.open = true;
    pushBanner('NEW ROAD OPEN!', 19);
    captain('road', 19);
    SFX.bossWarn(); haptic(60); shake = max(shake, 5);
  } else SFX.smash();
}
function paintMap() {
  var g = mapCtx, i, k, x, y, pass;
  fill(g, 0, 0, WORLD_W, WORLD_H, 10);
  for (i = 0; i < 30; i++) {
    var px = rand() * WORLD_W, py = rand() * WORLD_H, pr = 10 + rand() * 22;
    g.fillStyle = rand() < .5 ? '#4e5d41' : '#62744d';
    g.globalAlpha = .22;
    for (k = 0; k < 50; k++) { var a = rand() * 6.283, rr = rand() * pr; g.fillRect((px + cos(a) * rr) | 0, (py + sin(a) * rr) | 0, 3, 2); }
  }
  g.globalAlpha = 1;
  for (i = 0; i < 9000; i++) fill(g, rand() * WORLD_W, rand() * WORLD_H, 1, 1, rand() < .85 ? 9 : '#6b7c52');
  for (i = 0; i < 70; i++) fill(g, rand() * WORLD_W, rand() * WORLD_H, 1, 1, pick([6, 7, 18, 20, 16]));
  for (i = 0; i < 120; i++) { x = rand() * WORLD_W | 0; y = rand() * WORLD_H | 0; fill(g, x, y, 1, 2, '#6f8455'); fill(g, x + 2, y + 1, 1, 1, '#6f8455'); }
  var j, cs;
  /* planned (not yet dug) roads: a faint dotted trail */
  for (j = 0; j < routes.length; j++) {
    cs = routes[j].cells;
    for (i = routes[j].built + 1; i < cs.length; i++) {
      x = cs[i][0] * TILE; y = cs[i][1] * TILE;
      g.globalAlpha = .45; fill(g, x + 4, y + 4, 2, 2, 24); fill(g, x + 1, y + 1, 1, 1, 24); fill(g, x + 8, y + 8, 1, 1, 24); g.globalAlpha = 1;
    }
  }
  for (j = 0; j < routes.length; j++) paintRoad(routes[j], 0, routes[j].built);
  for (i = 0; i < trees.length; i++) {
    x = trees[i][0] * TILE; y = trees[i][1] * TILE;
    g.globalAlpha = .3; fill(g, x + 1, y + 8, 9, 2, 1); g.globalAlpha = 1;
    drawSprite(g, treeSprite, x, y - 1, 10);
  }
}
function dash(g, x, y, dx, dy) {
  g.fillStyle = PAL[6];
  for (var k = 0; k < TILE; k++) if (((x + y + k) >> 1) % 2 === 0) g.fillRect(x + dx * k, y + dy * k, 1, 1);
}
function paintLocks() {
  var g = lockCtx, i, c, r, x, y, xx, yy;
  g.clearRect(0, 0, WORLD_W, WORLD_H);
  for (i = 0; i < NCELL; i++) {
    if (zoneOf[i] <= zonesUnlocked) continue;
    c = i % COLS; r = floor(i / COLS); x = c * TILE; y = r * TILE;
    g.globalAlpha = .5; fill(g, x, y, TILE, TILE, 1);
    g.globalAlpha = .4; g.fillStyle = PAL[3];
    for (yy = 0; yy < TILE; yy++) for (xx = 0; xx < TILE; xx++) if ((x + xx + y + yy) % 6 === 0) g.fillRect(x + xx, y + yy, 1, 1);
    g.globalAlpha = .95;
    if (r > 0 && zoneOf[i - COLS] <= zonesUnlocked) dash(g, x, y, 1, 0);
    if (r < ROWS - 1 && zoneOf[i + COLS] <= zonesUnlocked) dash(g, x, y + TILE - 1, 1, 0);
    if (c > 0 && zoneOf[i - 1] <= zonesUnlocked) dash(g, x, y, 0, 1);
    if (c < COLS - 1 && zoneOf[i + 1] <= zonesUnlocked) dash(g, x + TILE - 1, y, 0, 1);
  }
  g.globalAlpha = 1;
}

/* ================= data ================= */
/* atk = damage to towers, ar = attack reach, acd = attack cooldown, asp = splash,
   rng = shoots from range, bomb = charges a tower and explodes */
var ENEMY_TYPES = [
  { n: 'IMP',      hp: 11,  speed: 19, reward: 2,  armor: 0, air: false, shape: 0, size: 10, pal: [13, 14, 1, 8], atk: 2, ar: 15, acd: 1.5 },
  { n: 'RUNNER',   hp: 8,   speed: 31, reward: 2,  armor: 0, air: false, shape: 1, size: 10, pal: [15, 16, 20, 1] },
  { n: 'BRUTE',    hp: 30,  speed: 13, reward: 4,  armor: 2, air: false, shape: 2, size: 10, pal: [23, 18, 6, 1], atk: 5, ar: 15, acd: 1.6 },
  { n: 'BOSS',     hp: 300, speed: 9,  reward: 25, armor: 2, air: false, shape: 3, size: 20, pal: [19, 20, 6, 1], boss: true, atk: 26, ar: 21, acd: 1.9, asp: 14 },
  { n: 'FLYER',    hp: 10,  speed: 21, reward: 3,  armor: 0, air: true,  shape: 1, size: 10, pal: [22, 18, 21, 17] },
  { n: 'WASP',     hp: 18,  speed: 17, reward: 4,  armor: 1, air: true,  shape: 1, size: 10, pal: [3, 2, 16, 4], atk: 3, ar: 18, acd: 1.8, rng: true },
  { n: 'SKY BOSS', hp: 240, speed: 11, reward: 25, armor: 1, air: true,  shape: 3, size: 20, pal: [21, 22, 18, 17], boss: true, atk: 18, ar: 26, acd: 2.1, asp: 12, rng: true },
  { n: 'SWARM',    hp: 5,   speed: 34, reward: 1,  armor: 0, air: false, shape: 0, size: 8,  pal: [14, 15, 8, 24], atk: 1, ar: 15, acd: 1.2 },
  { n: 'KNIGHT',   hp: 45,  speed: 11, reward: 6,  armor: 4, air: false, shape: 2, size: 10, pal: [11, 17, 10, 24], atk: 9, ar: 15, acd: 2.0 },
  { n: 'BOMBER',   hp: 22,  speed: 22, reward: 5,  armor: 1, air: false, shape: 0, size: 10, pal: [3, 5, 1, 6], bomb: true, atk: 34, ar: 24, asp: 16 },
  { n: 'BALLOON',  hp: 70,  speed: 8,  reward: 8,  armor: 1, air: true,  shape: 1, size: 12, pal: [19, 20, 3, 1], balloon: true, atk: 24, ar: 22, acd: 2.6, asp: 14, rng: true },
  { n: 'SHADE',    hp: 22,  speed: 24, reward: 4,  armor: 1, air: false, shape: 1, size: 10, pal: [1, 15, 16, 2], shadow: true, atk: 3, ar: 15, acd: 1.4 },
  /* stops and hurls rocks at towers up to 4 tiles away */
  { n: 'SLINGER',  hp: 16,  speed: 16, reward: 4,  armor: 0, air: false, shape: 0, size: 10, pal: [3, 24, 1, 6], atk: 4, ar: 40, acd: 2.0, rng: true,
    intro: 'HITS TOWERS FROM 4 TILES' },
  /* heals every monster around it */
  { n: 'SHAMAN',   hp: 26,  speed: 14, reward: 6,  armor: 1, air: false, shape: 2, size: 10, pal: [13, 14, 1, 7], healer: true,
    intro: 'HEALS NEARBY MONSTERS' },
  /* digs underground where towers cannot hit it, then pops back up */
  { n: 'MOLE',     hp: 30,  speed: 15, reward: 5,  armor: 2, air: false, shape: 2, size: 10, pal: [3, 2, 24, 1], burrow: true, atk: 4, ar: 15, acd: 1.6,
    intro: 'DIGS UNDER YOUR TOWERS' },
  /* breaks into 3 fast swarmers when it dies */
  { n: 'SPLITTER', hp: 34,  speed: 13, reward: 5,  armor: 1, air: false, shape: 2, size: 10, pal: [14, 13, 1, 8], split: true, atk: 3, ar: 15, acd: 1.5,
    intro: 'SPLITS IN 3 WHEN KILLED' },
  /* curses a tower from 3 tiles so it cannot fire for a while */
  { n: 'HEXER',    hp: 24,  speed: 15, reward: 6,  armor: 1, air: false, shape: 1, size: 10, pal: [16, 15, 1, 18], hexer: true, atk: 1, ar: 30, acd: 4.5, rng: true,
    intro: 'CURSES TOWERS: NO FIRE' },
  /* slowly grows its health back */
  { n: 'TROLL',    hp: 42,  speed: 12, reward: 6,  armor: 1, air: false, shape: 2, size: 12, pal: [14, 23, 1, 6], regen: true, atk: 4, ar: 15, acd: 1.6,
    intro: 'REGROWS ITS HEALTH' },
  /* fades out of this world now and then: nothing can hit it */
  { n: 'GHOST',    hp: 20,  speed: 18, reward: 5,  armor: 0, air: false, shape: 1, size: 10, pal: [17, 22, 1, 8], phase: true,
    intro: 'FADES OUT: CANNOT BE HIT' },
  /* sprints in short bursts */
  { n: 'CHARGER',  hp: 24,  speed: 15, reward: 5,  armor: 1, air: false, shape: 0, size: 10, pal: [19, 6, 1, 7], dash: true, atk: 3, ar: 15, acd: 1.5,
    intro: 'SPRINTS IN SUDDEN BURSTS' },
  /* gives nearby monsters a magic shield (+3 armor) */
  { n: 'WARDEN',   hp: 36,  speed: 12, reward: 7,  armor: 2, air: false, shape: 2, size: 10, pal: [11, 22, 1, 8], warden: true,
    intro: 'SHIELDS NEARBY MONSTERS' },
  /* flying statue: turns to stone midair, stops and cannot be hurt */
  { n: 'GARGOYLE', hp: 28,  speed: 15, reward: 6,  armor: 2, air: true,  shape: 1, size: 10, pal: [24, 23, 1, 19], stone: true,
    intro: 'TURNS TO STONE MIDAIR' },
  /* huge, slow, armored and frost cannot slow it */
  { n: 'JUGGERNAUT', hp: 90, speed: 9, reward: 12, armor: 3, air: false, shape: 2, size: 13, pal: [18, 11, 1, 19], noslow: true, atk: 7, ar: 15, acd: 2.2,
    intro: 'IMMUNE TO FROST SLOW' },
  /* fast thief: if it reaches the keep it steals your coins */
  { n: 'THIEF',    hp: 14,  speed: 27, reward: 6,  armor: 0, air: false, shape: 0, size: 10, pal: [6, 24, 1, 8], thief: true,
    intro: 'STEALS COINS AT THE KEEP' },
  /* stone giant: stops 5 tiles away and hurls a boulder. The boulder smashes
     every tower it flies over and bounces 3 times, losing half its power each bounce */
  { n: 'GOLEM',    hp: 85,  speed: 9,  reward: 10, armor: 3, air: false, shape: 2, size: 14, pal: [23, 11, 1, 24], golem: true, atk: 1, ar: 50, acd: 3.5, rng: true,
    intro: 'BOULDERS BOUNCE 3 TIMES' },
  /* stomps the ground: a shockwave hurts every tower around it */
  { n: 'QUAKER',   hp: 70,  speed: 10, reward: 10, armor: 2, air: false, shape: 3, size: 14, pal: [3, 24, 1, 19], quake: true, atk: 1, ar: 32, acd: 4,
    intro: 'STOMPS ALL NEARBY TOWERS' },
  /* SECRET: a rare goblin running off with a sack of gold. Catch him! */
  { n: 'GOLD GOBLIN', hp: 40, speed: 30, reward: 0, armor: 1, air: false, shape: 0, size: 10, pal: [6, 7, 1, 8], goblin: true }
];
var BOMBER = 9, BALLOON = 10, SHADE = 11, SLINGER = 12, SHAMAN = 13, MOLE = 14, SPLITTER = 15, HEXER = 16;
var TROLL = 17, GHOST = 18, CHARGER = 19, WARDEN = 20, GARGOYLE = 21, JUGGERNAUT = 22, THIEF = 23;
var GOLEM = 24, QUAKER = 25, GOBLIN = 26;
/* seasons: 8 waves each, SUMMER -> WINTER -> RAIN -> SUMMER ... Day and night
   keep cycling inside every season. WINTER: frost towers 2x damage, +25% range,
   deeper slow. RAIN: lightning spell drops 7 bolts at 1.5x power, tesla +30%. */
var SEASONS = ['SUMMER', 'WINTER', 'RAIN'], SEASON_LEN = 8, season = 0;
function seasonOf(n) { return floor((max(1, n) - 1) / SEASON_LEN) % 3; }
var weather = [], seasonFade = 0;
/* flying monsters only show up after wave 10 */
var AIR_WAVE = 11;
/* night waves: the map goes dark, shades and dark monsters come out */
/* day/night cycle starts after wave 15: 2 night waves, then 3 day waves.
   Every new night is darker and its dark monsters are stronger. */
var NIGHT_START = 16;
function isNight(n) { return n >= NIGHT_START && (n - NIGHT_START) % 5 < 2; }
function nightIdx(n) { return max(0, floor((n - NIGHT_START) / 5)); }
var TOWER_TYPES = [
  { id: 'cannon', n: 'CANNON', cost: 40, range: 30, cd: 1.25, dmg: 8, kind: 'proj', splash: 13, air: false, ps: 150, hp: 70, unlock: 1, pc: 17,
    tag: 'GROUND SPLASH', d: 'HEAVY SHELLS BLAST GROUPS OF GROUND ENEMIES.' },
  { id: 'mortar', n: 'MORTAR', cost: 70, range: 46, minRange: 14, cd: 2.5, dmg: 15, kind: 'mortar', splash: 20, air: false, hp: 55, unlock: 4, pc: 5,
    tag: 'LONG RANGE', d: 'LONG RANGE AND BIG BLASTS. EVERY UPGRADE ADDS 15% RANGE. CANNOT HIT FOES TOO CLOSE.' },
  { id: 'frost', n: 'FROST', cost: 35, range: 24, cd: 1.0, dmg: 1, kind: 'aoe', slow: .5, air: true, hp: 55, unlock: 1, pc: 22,
    tag: 'SLOWS ALL', d: 'ICY PULSE SLOWS AIR AND GROUND ENEMIES.' },
  { id: 'archer', n: 'ARCHER', cost: 30, range: 34, cd: .5, dmg: 2.88, kind: 'proj', splash: 0, air: true, ps: 240, hp: 54, unlock: 1, pc: 14,
    tag: 'AIR+GROUND', d: 'FAST ARROWS HIT AIR AND GROUND.' },
  { id: 'tesla', n: 'TESLA', cost: 90, range: 30, cd: 1.1, dmg: 7, kind: 'chain', chains: 3, air: true, hp: 50, unlock: 6, pc: 22,
    tag: 'CHAIN LIGHTNING', d: 'ELECTRIC ARCS CHAIN THROUGH GROUPS, AIR TOO.' },
  { id: 'mine', n: 'GOLD MINE', cost: 120, range: 0, cd: 1, dmg: 0, kind: 'mine', air: false, hp: 60, unlock: 3, pc: 6,
    tag: '+1 COIN/SEC', d: 'DIGS UP 1 COIN EVERY SECOND. BALLOONS HUNT MINES AND BOMB THEM. BOSSES CAN HURT IT TOO.' },
  /* armor-piercing shots, 25% crit chance for 2.5x */
  { id: 'sniper', n: 'SNIPER', cost: 110, range: 77, cd: 1.7, dmg: 44, kind: 'proj', splash: 0, air: true, ps: 480, hp: 45, unlock: 10, pc: 19,
    pierce: true, critB: .2, critM: 2.5,
    tag: 'HUGE RANGE', d: 'HEAVY ARMOR-PIERCING SHOTS FROM VERY FAR AWAY. BIG CRITS. HITS AIR TOO.' },
  /* fire ignores armor and keeps burning */
  { id: 'flame', n: 'FLAMER', cost: 80, range: 24, cd: .3, dmg: 3.5, kind: 'flame', air: false, hp: 80, unlock: 12, pc: 5,
    tag: 'BURNS GROUPS', d: 'SPRAYS FIRE THAT IGNORES ARMOR AT GROUND ENEMIES CLOSE BY AND SETS THEM BURNING.' },
  /* rapid siege crossbow: straight bolts that pierce up to 3 enemies in a line
     (100% / 75% / 56% damage), air and ground */
  { id: 'xbow', n: 'XBOW', cost: 140, range: 52, cd: .25, dmg: 6, kind: 'bolt', air: true, hp: 90, unlock: 14, pc: 23,
    tag: 'PIERCES 3', d: 'RAPID HEAVY BOLTS FLY STRAIGHT AND PIERCE UP TO 3 ENEMIES IN A LINE. HITS AIR TOO.' }
];
var TOWER_ART = {
  cannon: ['...bb...', '...bb...', '..abba..', '.ahaaaa.', '.aaaaaa.', '..aaaa..'],
  mortar: ['........', '..bbbb..', '.bddddb.', '.bbbbbb.', '.abbbba.', '.aaaaaa.'],
  frost:  ['...wi...', '..wiic..', '..iicc..', '.wiiccc.', '..iicc..', '...ic...'],
  archer: ['...pff..', '...pfff.', '...p....', '.wwwwww.', '.wdwwdw.', '.wwwwww.'],
  tesla:  ['..oooo..', '.ohoooo.', '.oooooo.', '..oooo..', '...cc...', '..cccc..'],
  mine:   ['.p....p.', '.pppppp.', '..gGgg..', '.gggggg.', '.bbbbbb.', '.bdbbdb.'],
  sniper: ['....l...', '....l...', '...lrl..', '...ww...', '..wwww..', '.wdwwdw.'],
  flame:  ['...ff...', '..fFFf..', '..fFFf..', '.bbnbbb.', '.bdbbdb.', '.bbbbbb.'],
  xbow:   ['l..bb..l', '.l.bb.l.', '..lbbl..', '..wwww..', '.wwddww.', '.wdwwdw.']
};
var TOWER_LEG = {
  cannon: { a: ['#6f7689', '#7f8aa2', '#93a2c0', '#a9b8d8', '#ffd36a'], b: '#3a3c50', h: [17, 18, 18, 8, 8] },
  mortar: { a: ['#6a4a2a', '#7a5630', '#8a6438', '#9a7040', '#e0b050'], b: ['#9a7040', '#a87a46', '#b6864c', '#c89656', '#ffd36a'], d: '#1c1418' },
  frost:  { i: [22, 22, 22, 18, 18], c: [21, 21, '#4b8fd6', 22, '#a6e8ff'], w: [18, 8, 8, 8, 8] },
  archer: { f: [13, 14, 14, 6, 7], p: '#4a3020', w: ['#8a5a2b', '#986432', '#a87038', '#b87e42', '#d8a24e'], d: '#2a1a10' },
  tesla:  { o: [22, 22, 18, 18, 8], h: 8, c: [4, 5, 5, 6, 7] },
  mine:   { p: '#4a3020', g: [6, 6, 7, 7, 7], G: 8, b: ['#8a5a2b', '#986432', '#a87038', '#b87e42', '#d8a24e'], d: '#2a1a10' },
  sniper: { l: '#2a2a3a', r: [19, 19, 20, 20, 8], w: ['#5a4a3a', '#6a5640', '#7a6248', '#8a6e50', '#c8a050'], d: '#1c1418' },
  flame:  { f: [5, 5, 19, 19, 20], F: [7, 7, 7, 8, 8], b: ['#5a5a6a', '#66667a', '#72728a', '#80809a', '#c0a060'], n: 19, d: '#1c1418' },
  xbow:   { l: ['#3a2a1c', '#3a2a1c', '#4a4a5a', '#5a5a70', '#c8a050'], b: [17, 17, 18, 8, 7], w: ['#7a5228', '#86592c', '#946232', '#a26c38', '#d8a24e'], d: '#2a1a10' }
};
var STONE_S = [11, 11, 23, 23, 3], STONE_H = [17, 18, 24, 6, 7];
function towerSprite(id, lv) {
  var src = TOWER_LEG[id], leg = { s: STONE_S[lv], S: STONE_H[lv] }, k;
  for (k in src) leg[k] = Array.isArray(src[k]) ? src[k][lv] : src[k];
  return artSprite(TOWER_ART[id].concat(['.ssSSss.', 'ssssssss']), leg);
}
var SPELLS = [
  { id: 'heal', n: 'HEAL', color: 14, cost: 180, rad: 100, unlock: 4, d: 'FIXES EVERY TOWER IN 10 TILES, THEN KEEPS HEALING THEM FOR 12 SECONDS. +3 LIVES IF THE KEEP IS INSIDE.',
    art: ['..hggg..', '..hggg..', 'hhhggggg', 'hggggggg', 'gggggggg', 'gggggggg', '..gggg..', '..gggg..'], legend: { g: 13, h: 14 } },
  { id: 'rage', n: 'RAGE', color: 20, cost: 150, rad: 60, unlock: 3, d: 'TOWERS IN 6 TILES FIRE TWICE AS FAST FOR 12 SECONDS.',
    art: ['....r...', '...rr...', '..rrr.r.', '.rrorrr.', '.rooorr.', 'rroyyorr', 'royyyyor', '.rooyor.'], legend: { r: 19, o: 5, y: 7 } },
  { id: 'lightning', n: 'LIGHTNING', color: 22, cost: 250, rad: 60, unlock: 6, d: '5 BOLTS STRIKE THE GROUND IN 6 TILES, BLASTING AND STUNNING ENEMIES WHERE THEY LAND.',
    art: ['....yyy.', '...yYy..', '..yYy...', '.yyyyyy.', '...yYy..', '..yYy...', '.yyy....', '.yy.....'], legend: { y: 7, Y: 8 } }
];
var HALL_ART = ['...rr...', '..rRrr..', '.rRrrrr.', 'rrrrrrrr', '.wwwwww.', '.wdwwyw.', '.wdwwww.', '.wdwwww.'];
var GEM_ART = ['..gggg..', '.gGgggg.', 'gGgggggg', 'gggggggg', '.gggggg.', '..gggg..', '...gg...', '........'];
/* the 5-card bar: 5 towers, then swipe for the 3 spells */
var CARD_ITEMS = [{ t: 0, s: -1 }, { t: 1, s: -1 }, { t: 2, s: -1 }, { t: 3, s: -1 }, { t: 4, s: -1 }, { t: 5, s: -1 }, { t: 6, s: -1 }, { t: 7, s: -1 }, { t: 8, s: -1 },
  { t: -1, s: 0 }, { t: -1, s: 1 }, { t: -1, s: 2 }];
var SPELL_CARD0 = 9; /* card index of the first spell */
var CARD_MAX = (CARD_ITEMS.length - CARD_SLOTS) * CARD_STEP;
var AIM = ['FIRST', 'LAST', 'TOUGH', 'WEAK', 'CLOSE'];
var DMG = [1, 1.6, 2.4, 3.5, 5], MAX_LEVEL = 4;

var treeSprite = sprite(7, [4, 5, 6, 3]);
var keepSprite = sprite(4, [19, 20, 23, 24]);
var hallSprite = artSprite(HALL_ART, { r: 19, R: 20, w: 12, d: 3, y: 7 });
var gemSprite = artSprite(GEM_ART, { g: 14, G: 8 });
ENEMY_TYPES.forEach(function (e) { e.sprite = sprite(e.shape, e.pal); });
TOWER_TYPES.forEach(function (t) { t.sprites = [0, 1, 2, 3, 4].map(function (lv) { return towerSprite(t.id, lv); }); });
SPELLS.forEach(function (s) { s.icon = artSprite(s.art, s.legend); });

/* ================= storage + native bridge ================= */
function nativeCall(name) {
  try {
    if (window.Android && typeof window.Android[name] === 'function') {
      return window.Android[name].apply(window.Android, Array.prototype.slice.call(arguments, 1));
    }
  } catch (e) {}
  return null;
}
var HAS_NATIVE = !!(window.Android && typeof window.Android.getPerk === 'function');
function storeGet(key) {
  if (HAS_NATIVE) { var v = nativeCall('getPerk', key); return (typeof v === 'number' ? v : parseInt(v, 10)) || 0; }
  try { return parseInt(window.localStorage.getItem('grim.' + key), 10) || 0; } catch (e) { return 0; }
}
function storeSet(key, val) {
  val = max(0, val | 0);
  if (HAS_NATIVE) { nativeCall('setPerk', key, val); return; }
  try { window.localStorage.setItem('grim.' + key, String(val)); } catch (e) {}
}
function achGet(id) {
  if (HAS_NATIVE && typeof window.Android.getAch === 'function') return !!nativeCall('getAch', id);
  try { return window.localStorage.getItem('grim.ach_' + id) === '1'; } catch (e) { return false; }
}
function achSet(id) {
  if (HAS_NATIVE && typeof window.Android.setAch === 'function') { nativeCall('setAch', id, true); return; }
  try { window.localStorage.setItem('grim.ach_' + id, '1'); } catch (e) {}
}
function haptic(ms) {
  try { if (window.Android && typeof window.Android.vibrate === 'function') { window.Android.vibrate(ms | 0); return; } } catch (e) {}
  try { if (navigator.vibrate) navigator.vibrate(ms | 0); } catch (e) {}
}
/* soft tick for every mortar shell landing (throttled so volleys don't blur together) */
var lastBuzz = 0;
function softBuzz() { var t = nowMs(); if (t - lastBuzz < 140) return; lastBuzz = t; haptic(12); }

/* ================= meta progression ================= */
var PERKS = [
  { id: 'perkDmg',   n: 'POWER',     d: '+8% DAMAGE',      cost: [10, 20, 40, 70, 110] },
  { id: 'perkHp',    n: 'WALLS',     d: '+15% TOWER HP',   cost: [10, 20, 40, 70, 110] },
  { id: 'perkCoins', n: 'BOUNTY',    d: '+10% COINS',      cost: [12, 24, 45, 80, 120] },
  { id: 'perkStart', n: 'WAR CHEST', d: '+25 START COINS', cost: [8, 16, 32, 60, 100] },
  { id: 'perkLives', n: 'BULWARK',   d: '+2 START LIVES',  cost: [8, 16, 32, 60, 100] }
];
var DAILY_GIFTS = [5, 8, 12, 16, 22, 30, 50];
var meta = { gems: 0, best: 0, sfxOff: 0, speed: 1, tut: 0, runs: 0, dailyDay: 0, dailyStreak: 0, perks: {} };
var achDone = {};
function perkLvl(id) { return meta.perks[id] || 0; }
function dmgMult() { return 1 + .08 * perkLvl('perkDmg'); }
function hpMult() { return 1 + .15 * perkLvl('perkHp'); }
function coinMult() { return 1 + .1 * perkLvl('perkCoins'); }
function startCoins() { return 250 + 25 * perkLvl('perkStart'); }
function startLives() { return 15 + 2 * perkLvl('perkLives'); }
function loadMeta() {
  var i;
  meta.gems = storeGet('gems');
  meta.best = storeGet('bestWave');
  meta.sfxOff = storeGet('sfxOff');
  meta.speed = clamp(storeGet('speedPref') || 1, 1, 3);
  meta.tut = storeGet('tutDone');
  meta.runs = storeGet('runs');
  meta.dailyDay = storeGet('dailyDay');
  meta.dailyStreak = storeGet('dailyStreak');
  for (i = 0; i < PERKS.length; i++) meta.perks[PERKS[i].id] = clamp(storeGet(PERKS[i].id), 0, 5);
  for (i = 0; i < ACH.length; i++) achDone[ACH[i].id] = achGet(ACH[i].id);
}
function saveGems() { storeSet('gems', meta.gems); }
function addGems(n) { meta.gems += n; stats.gemsRun += n; gemPulse = .6; saveGems(); }
/* daily gift: consecutive days build a streak (capped at day 7) */
function claimDailyGift() {
  var today = floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  if (meta.dailyDay === today) return null;
  var streak = meta.dailyDay === today - 1 ? min(7, meta.dailyStreak + 1) : 1;
  var g = DAILY_GIFTS[streak - 1];
  meta.dailyDay = today; meta.dailyStreak = streak; meta.gems += g;
  storeSet('dailyDay', today); storeSet('dailyStreak', streak); saveGems();
  return { day: streak, gems: g };
}

/* ================= sound (synthesised, no files) ================= */
var actx = null, master = null, noiseBuf = null, sfxLast = {};
function audio() {
  if (actx === null) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      actx = AC ? new AC() : false;
      if (actx) {
        master = actx.createGain(); master.gain.value = .5; master.connect(actx.destination);
        var len = actx.sampleRate | 0, d, i;
        noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
        d = noiseBuf.getChannelData(0);
        for (i = 0; i < len; i++) d[i] = M.random() * 2 - 1;
      }
    } catch (e) { actx = false; }
  }
  return actx;
}
function audioUnlock() { var c = audio(); if (c && c.state === 'suspended' && c.resume) { try { c.resume(); } catch (e) {} } }
function sfxOK(key, gap) {
  if (meta.sfxOff) return false;
  var c = audio();
  if (!c) return false;
  if (gap) { var t = nowMs(); if (sfxLast[key] && t - sfxLast[key] < gap) return false; sfxLast[key] = t; }
  return true;
}
function tone(f0, f1, type, dur, vol, delay) {
  try {
    var c = actx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .008);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .03);
  } catch (e) {}
}
function noise(dur, vol, ftype, freq, delay) {
  try {
    var c = actx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), g = c.createGain(), node = s;
    s.buffer = noiseBuf;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    if (ftype) { var f = c.createBiquadFilter(); f.type = ftype; f.frequency.value = freq || 1000; s.connect(f); node = f; }
    node.connect(g); g.connect(master);
    s.start(t, M.random() * .4, dur + .03);
  } catch (e) {}
}
function arp(notes, type, len, vol, step) { for (var i = 0; i < notes.length; i++) tone(notes[i], notes[i], type, len, vol, i * step); }
var SFX = {
  tap: function () { if (sfxOK('tap', 40)) tone(660, 520, 'sine', .05, .05); },
  deny: function () { if (sfxOK('deny', 120)) tone(170, 120, 'square', .1, .05); },
  build: function () { if (sfxOK('build', 60)) { noise(.08, .15, 'lowpass', 600); tone(520, 780, 'triangle', .09, .08, .03); tone(780, 1040, 'sine', .1, .06, .09); } },
  upgrade: function () { if (sfxOK('up', 80)) arp([523, 659, 784, 1046], 'square', .09, .05, .06); },
  sell: function () { if (sfxOK('sell', 80)) { tone(988, 659, 'triangle', .12, .08); tone(659, 440, 'triangle', .14, .06, .08); } },
  coin: function () { if (sfxOK('coin', 55)) { tone(1318, 1318, 'square', .04, .03); tone(1760, 1760, 'square', .06, .028, .04); } },
  hit: function () { if (sfxOK('hit', 45)) tone(240 + M.random() * 60, 120, 'square', .05, .03); },
  die: function (boss) {
    if (boss) { if (sfxOK('bossdie', 200)) { noise(.6, .35, 'lowpass', 900); tone(160, 40, 'sawtooth', .7, .16); } }
    else if (sfxOK('die', 40)) { noise(.09, .11, 'bandpass', 1800); tone(420, 180, 'square', .08, .045); }
  },
  fire: function (id) {
    if (id === 'archer') { if (sfxOK('f-a', 70)) tone(1400, 700, 'triangle', .05, .035); }
    else if (id === 'cannon') { if (sfxOK('f-c', 90)) { noise(.12, .16, 'lowpass', 500); tone(140, 60, 'sine', .14, .11); } }
    else if (id === 'mortar') { if (sfxOK('f-m', 120)) { tone(110, 70, 'sine', .2, .13); noise(.15, .1, 'lowpass', 300); } }
    else if (id === 'xbow') { if (sfxOK('f-x', 90)) { tone(700, 300, 'triangle', .06, .05); noise(.04, .06, 'highpass', 3500); } }
    else if (id === 'sniper') { if (sfxOK('f-s', 150)) { noise(.08, .18, 'highpass', 2500); tone(900, 200, 'square', .1, .06); } }
    else if (id === 'flame') { if (sfxOK('f-fl', 160)) noise(.25, .06, 'bandpass', 700); }
    else if (id === 'frost') { if (sfxOK('f-f', 120)) { tone(1500, 2200, 'sine', .12, .03); tone(1900, 2600, 'sine', .14, .025, .03); } }
    else if (sfxOK('f-t', 100)) { tone(90, 70, 'sawtooth', .12, .06); noise(.1, .07, 'highpass', 3000); }
  },
  boom: function () { if (sfxOK('boom', 90)) { noise(.35, .26, 'lowpass', 700); tone(90, 40, 'sine', .35, .15); } },
  waveStart: function () { if (sfxOK('ws', 300)) arp([220, 330, 440], 'square', .16, .06, .13); },
  waveClear: function () { if (sfxOK('wc', 300)) arp([523, 659, 784, 1046, 1318], 'triangle', .14, .07, .08); },
  leak: function () { if (sfxOK('leak', 120)) { tone(180, 70, 'sawtooth', .3, .13); noise(.2, .14, 'lowpass', 400); } },
  bossWarn: function () { if (sfxOK('bw', 500)) { tone(110, 90, 'sawtooth', .25, .1); tone(110, 90, 'sawtooth', .25, .1, .3); tone(110, 90, 'sawtooth', .25, .1, .6); } },
  lightning: function () { if (sfxOK('sp-l', 200)) { noise(.5, .4, 'highpass', 1200); tone(80, 40, 'sawtooth', .5, .12, .05); } },
  heal: function () { if (sfxOK('sp-h', 200)) arp([523, 784, 1046, 1568], 'sine', .3, .07, .07); },
  rage: function () { if (sfxOK('sp-r', 200)) { tone(90, 220, 'sawtooth', .45, .12); tone(60, 160, 'square', .45, .06); } },
  unlock: function () { if (sfxOK('unl', 300)) arp([784, 988, 1175, 1568, 1976], 'sine', .22, .06, .07); },
  best: function () { if (sfxOK('best', 500)) arp([523, 659, 784, 659, 784, 1046], 'square', .16, .055, .1); },
  smash: function () { if (sfxOK('smash', 120)) { noise(.18, .24, 'lowpass', 500); tone(100, 50, 'square', .18, .09); } },
  heartbeat: function () { if (sfxOK('hb', 950)) { tone(70, 50, 'sine', .12, .2); tone(70, 50, 'sine', .12, .16, .18); } },
  orb: function () { if (sfxOK('orb', 200)) arp([1046, 1318, 1568, 2093], 'triangle', .12, .06, .05); },
  ready: function () { if (sfxOK('ready', 300)) { tone(880, 1320, 'sine', .15, .05); tone(1320, 1760, 'sine', .18, .045, .1); } },
  thump: function () { if (sfxOK('thump', 90)) { tone(150, 90, 'square', .06, .04); noise(.05, .06, 'lowpass', 600); } },
  crumble: function () { if (sfxOK('crumble', 150)) { noise(.6, .35, 'lowpass', 500); tone(120, 35, 'sawtooth', .5, .14); tone(70, 30, 'square', .4, .08, .1); } },
  repair: function () { if (sfxOK('repair', 100)) { tone(440, 660, 'triangle', .08, .06); tone(660, 990, 'triangle', .1, .05, .07); noise(.05, .08, 'highpass', 2500, .02); } },
  alarm: function () { if (sfxOK('alarm', 1500)) { tone(880, 660, 'square', .12, .05); tone(880, 660, 'square', .12, .05, .18); } },
  enrage: function () { if (sfxOK('enr', 500)) { tone(70, 140, 'sawtooth', .6, .16); noise(.4, .2, 'lowpass', 400); } },
  fuse: function () { if (sfxOK('fuse', 400)) { noise(.3, .05, 'highpass', 4000); tone(1200, 1500, 'square', .05, .02); } },
  bomb: function () { if (sfxOK('bomb', 100)) { noise(.5, .32, 'lowpass', 800); tone(110, 35, 'sine', .45, .18); } },
  gameOver: function () { if (sfxOK('go', 1000)) arp([392, 330, 262, 196], 'triangle', .35, .09, .25); }
};

/* ================= camera ================= */
var ZOOMS = [.4, .6, .8, 1, 1.2], zoomIdx = 0, zoom = ZOOMS[0];
var camX = 0, camY = 0, camVX = 0, camVY = 0, camTween = null;
function clampCam() {
  var vw = W / zoom, vh = MAP_H / zoom;
  camX = vw >= WORLD_W ? (WORLD_W - vw) / 2 : clamp(camX, 0, WORLD_W - vw);
  camY = vh >= WORLD_H ? (WORLD_H - vh) / 2 : clamp(camY, 0, WORLD_H - vh);
}
function worldToScreen(x, y) { return [(x - camX) * zoom, MAP_Y + (y - camY) * zoom]; }
function screenToWorld(x, y) { return [camX + x / zoom, camY + (y - MAP_Y) / zoom]; }
function inView(x, y, m) { return x >= camX - m && x <= camX + W / zoom + m && y >= camY - m && y <= camY + MAP_H / zoom + m; }
function setZoom(idx, ax, ay) {
  idx = clamp(idx, 0, ZOOMS.length - 1);
  camTween = null;
  if (idx === zoomIdx && zoom === ZOOMS[idx]) return;
  if (ax === undefined) { ax = W / 2; ay = MAP_Y + MAP_H / 2; }
  var wx = camX + ax / zoom, wy = camY + (ay - MAP_Y) / zoom;
  zoomIdx = idx; zoom = ZOOMS[idx];
  camX = wx - ax / zoom; camY = wy - (ay - MAP_Y) / zoom;
  clampCam();
}
function tweenCam(wx, wy, idx, dur) {
  idx = clamp(idx, 0, ZOOMS.length - 1);
  camTween = { x0: camX, y0: camY, z0: zoom, z1: ZOOMS[idx], idx: idx, wx: wx, wy: wy, t: 0, dur: dur };
  camVX = camVY = 0;
}
function finishTween() {
  if (!camTween) return;
  var tw = camTween;
  camTween = null; zoomIdx = tw.idx; zoom = tw.z1;
  camX = tw.wx - W / zoom / 2; camY = tw.wy - MAP_H / zoom / 2;
  clampCam();
}
function updateCam(dt) {
  if (camTween) {
    var tw = camTween, k;
    tw.t += dt;
    k = min(1, tw.t / tw.dur);
    k = k < .5 ? 2 * k * k : 1 - pow(-2 * k + 2, 2) / 2;
    zoom = lerp(tw.z0, tw.z1, k);
    camX = lerp(tw.x0, tw.wx - W / zoom / 2, k);
    camY = lerp(tw.y0, tw.wy - MAP_H / zoom / 2, k);
    clampCam();
    if (tw.t >= tw.dur) finishTween();
  } else if (camVX || camVY) {
    camX += camVX * dt; camY += camVY * dt;
    var damp = M.exp(-5 * dt);
    camVX *= damp; camVY *= damp;
    if (abs(camVX) < 3 && abs(camVY) < 3) camVX = camVY = 0;
    clampCam();
  }
}

/* ================= state ================= */
var gameState = 'title';
var coins = 0, lives = 0, maxLives = 0, wave = 0, zonesUnlocked = 1, speed = 1, overcharge = 0;
var towers = [], enemies = [], projectiles = [], orbs = [], halls = [], towerAt = {}, eshots = [], zones = [];
var particles = [], rings = [], texts = [], beams = [], flashes = [], flyers = [];
var unlockedT = [false, false, false, false, false, false, false, false, false], unlockedS = [false, false, false];
var spellGlow = [0, 0, 0], spellAff = [false, false, false], spellChime = [0, 0, 0], spellSel = -1, dragSpell = null, freeSpells = 0;
var waveActive = false, nextWaveTimer = 0, spawnTimer = 0, queue = [], waveTotal = 0, waveDone = 0, waveLeaks = 0;
var slowMo = 0, shake = 0;
var redFlash = 0, whiteFlash = 0, greenFlash = 0;
var selected = 0, selTower = null, sellArmed = 0, infoT = 0, dragBuild = null;
var popupQ = [], popup = null, popupT = 0, perkOpen = false, musicOpen = false, paused = false;
var bannerQ = [], bannerCur = null;
var stats = { kills: 0, bosses: 0, built: 0, gemsRun: 0, newBest: false, spells: 0, lost: 0 };
var shownCoins = 0, coinPulse = 0, coinFlash = 0, livesPulse = 0, gemPulse = 0;
var cardScroll = 0, cardTarget = 0, cardPulseIdx = -1, cardPulseT = 0, arrowPulse = 0;
var overT = 0, realTime = 0, tutStep = 0, lockFade = null, firstAirShown = false, firstHurt = false, firstBomber = false, firstBalloon = false;
var seenTypes = {};
var nightOn = false, nightLvl = 0;

var ACH = [
  { id: 'wave5',   n: 'FIVE WAVES',  need: function () { return wave >= 5; } },
  { id: 'wave25',  n: 'WAVE 25',     need: function () { return wave >= 25; } },
  { id: 'wave50',  n: 'WAVE 50',     need: function () { return wave >= 50; } },
  { id: 'wave100', n: 'WAVE 100',    need: function () { return wave >= 100; } },
  { id: 'tower10', n: 'BUILDER',     need: function () { return stats.built >= 10; } },
  { id: 'tower50', n: 'ARCHITECT',   need: function () { return stats.built >= 50; } },
  { id: 'kill100', n: 'SLAYER',      need: function () { return stats.kills >= 100; } },
  { id: 'kill500', n: 'WARLORD',     need: function () { return stats.kills >= 500; } },
  { id: 'gems50',  n: 'GEM HOARDER', need: function () { return meta.gems >= 50; } },
  { id: 'boss10',  n: 'BOSS HUNTER', need: function () { return stats.bosses >= 10; } }
];
function checkAch() {
  for (var i = 0; i < ACH.length; i++) {
    var a = ACH[i];
    if (achDone[a.id] || !a.need()) continue;
    achDone[a.id] = true;
    achSet(a.id);
    addGems(5);
    pushBanner('TROPHY: ' + a.n, 13);
    SFX.unlock();
  }
}

/* ================= feedback helpers ================= */
function burst(x, y, colors, n, spread) {
  for (var i = 0; i < n; i++) {
    if (particles.length > 450) particles.shift();
    particles.push({ x: x, y: y, vx: (rand() - .5) * spread, vy: (rand() - .6) * spread, g: 45,
      life: .3 + rand() * .45, max: .75, color: colors[i % colors.length], size: rand() < .25 ? 2 : 1 });
  }
}
function ring(x, y, r, c) { rings.push({ x: x, y: y, r: r * .25, maxR: r, life: .35, max: .35, color: c }); }
function smoke(x, y) {
  if (particles.length > 450) return;
  particles.push({ x: x + (rand() - .5) * 6, y: y, vx: (rand() - .5) * 4, vy: -7 - rand() * 6, g: 0, life: .9, max: .9, color: rand() < .5 ? 23 : 11, size: 2 });
}
function zap(x1, y1, x2, y2, c, life) {
  var pts = [[x1, y1]], i;
  for (i = 1; i < 3; i++) pts.push([lerp(x1, x2, i / 3) + (rand() - .5) * 7, lerp(y1, y2, i / 3) + (rand() - .5) * 7]);
  pts.push([x2, y2]);
  beams.push({ pts: pts, life: life || .14, max: life || .14, color: c || 22 });
}
function rubble(x, y) {
  if (rubbleCount > 60) return;
  rubbleCount++;
  mapCtx.globalAlpha = .2; fill(mapCtx, x - 5, y - 4, 10, 8, 1); mapCtx.globalAlpha = 1;
  for (var i = 0; i < 10; i++) fill(mapCtx, x - 4 + rand() * 8, y - 3 + rand() * 7, rand() < .4 ? 2 : 1, 1, pick([23, 11, 3, 17]));
}
function scorch(x, y) {
  if (scorchCount > 90) return;
  scorchCount++;
  mapCtx.globalAlpha = .09;
  fill(mapCtx, x - 5, y - 3, 10, 6, 1); fill(mapCtx, x - 3, y - 4, 6, 8, 1);
  mapCtx.globalAlpha = 1;
}
function floatText(x, y, s, c) {
  if (texts.length > 50) texts.shift();
  texts.push({ x: x, y: y, s: String(s), c: c === undefined ? 7 : c, life: 1.1, off: 0 });
}
var HUD_COIN = [27, 5];
function coinFlyer(wx, wy) {
  if (flyers.length > 30) return;
  var p = worldToScreen(wx, wy), sx = clamp(p[0], 3, W - 3), sy = clamp(p[1], MAP_Y + 3, MAP_B - 3);
  flyers.push({ x0: sx, y0: sy, cx: sx + (rand() - .5) * 40, cy: sy - 15 - rand() * 25, t: 0, dur: .45 + rand() * .3 });
}
function coinRain(n, sx, sy) {
  for (var i = 0; i < n && flyers.length < 40; i++) {
    flyers.push({ x0: sx + (rand() - .5) * 30, y0: sy + (rand() - .5) * 8, cx: sx + (rand() - .5) * 60, cy: sy - 30 - rand() * 30, t: -i * .05, dur: .55 + rand() * .3 });
  }
}
function pushBanner(t, c) {
  if (bannerCur && bannerCur.t === t) { bannerCur.life = max(bannerCur.life, 1); return; }
  for (var i = 0; i < bannerQ.length; i++) if (bannerQ[i].t === t) return;
  if (bannerQ.length > 4) bannerQ.shift();
  bannerQ.push({ t: t, c: c === undefined ? 7 : c });
}
function tickBanner(dt) {
  if (bannerCur) { bannerCur.life -= dt * (bannerQ.length > 1 ? 1.6 : 1); if (bannerCur.life <= 0) bannerCur = null; }
  if (!bannerCur && bannerQ.length) { var b = bannerQ.shift(); bannerCur = { t: b.t, c: b.c, life: 1.6, max: 1.6 }; }
}
function queuePopup(p) { popupQ.push(p); }
function closePopup() {
  if (!popup || popupT < .35) return;
  var p = popup;
  popup = null;
  if (p.kind === 'spell') { cardTarget = CARD_MAX; cardPulseIdx = SPELL_CARD0 + p.idx; cardPulseT = 3; }
  else if (p.kind === 'tower') { cardTarget = p.idx >= CARD_SLOTS ? (p.idx - CARD_SLOTS + 1) * CARD_STEP : 0; selected = p.idx; infoT = 2.5; cardPulseIdx = p.idx; cardPulseT = 3; }
  SFX.tap();
}
function wrap(s, n) {
  var words = String(s).split(' '), lines = [], cur = '', i;
  for (i = 0; i < words.length; i++) {
    if (cur && cur.length + 1 + words[i].length > n) { lines.push(cur); cur = words[i]; }
    else cur = cur ? cur + ' ' + words[i] : words[i];
  }
  if (cur) lines.push(cur);
  return lines;
}

/* ================= waves ================= */
function planWave(n) {
  var list = [], i, t, def, theme = '';
  var ground = [0];
  if (n >= 2) ground.push(1);
  if (n >= 4) ground.push(2);
  if (n >= 9) ground.push(8);
  /* waves 1-15 stay simple (basic monsters + bosses); the tower-wrecking
     specialists only join from wave 16 */
  if (n >= 16) ground.push(SLINGER, BOMBER);
  if (n >= 20) ground.push(SPLITTER);
  if (n >= 22) ground.push(SHAMAN);
  if (n >= 24) ground.push(MOLE);
  if (n >= 26) ground.push(HEXER);
  /* the newest monsters only come after wave 25, one new kind per wave */
  if (n >= 26) ground.push(TROLL, CHARGER);
  if (n >= 27) ground.push(GHOST);
  if (n >= 28) ground.push(THIEF);
  if (n >= 30) ground.push(WARDEN);
  if (n >= 31) ground.push(JUGGERNAUT);
  if (n >= 21) ground.push(GOLEM);
  if (n >= 31) ground.push(QUAKER); /* area-damage monster after wave 30 */
  /* no flying monsters until wave 11 */
  var air = n >= AIR_WAVE ? (n >= AIR_WAVE + 2 ? [4, 5] : [4]) : [];
  if (n >= 29) air.push(GARGOYLE);
  if (n >= 18) air.push(BALLOON);
  var airChance = air.length ? min(.3, .02 + n * .01) : 0;
  var count = min(80, 6 + floor(n * 1.8));
  if (n % 5 === 0) theme = 'BOSS';
  else if (n >= 12 && n % 5 === 2) theme = 'AIR RAID';
  else if (n >= 8 && n % 5 === 3) theme = 'SWARM';
  else if (n >= 9 && n % 5 === 4) theme = 'ARMORED';
  else if (n >= 21 && n % 5 === 1) theme = 'BOMBERS';
  if (theme === 'SWARM') count = min(100, floor(count * 1.5));
  var eliteChance = n >= 8 ? min(.2, (n - 7) * .015) : 0;
  for (i = 0; i < count; i++) {
    if (theme === 'AIR RAID') t = rand() < .7 ? pick(air) : pick(ground);
    else if (theme === 'SWARM') t = rand() < .7 ? 7 : pick(ground);
    else if (theme === 'ARMORED') t = rand() < .55 ? (n >= 31 && rand() < .3 ? JUGGERNAUT : rand() < .5 ? 8 : 2) : pick(ground);
    else if (theme === 'BOMBERS') t = rand() < .45 ? BOMBER : pick(ground);
    else t = rand() < airChance ? pick(air) : pick(ground);
    def = ENEMY_TYPES[t];
    list.push({ type: t, elite: rand() < eliteChance, wait: (t === 7 ? .22 : def.air ? .65 : .55) * max(.5, 1 - n * .013) });
  }
  /* day and night change in the MIDDLE of a wave: dusk falls 40% into the
     first night wave, dawn breaks halfway through the first day wave after */
  var nNow = isNight(n), nPrev = isNight(n - 1), na = 0, nb = 0;
  if (nNow && nPrev) { na = 0; nb = list.length; }
  else if (nNow) { na = floor(list.length * .4); nb = list.length; list[na].dusk = true; }
  else if (nPrev) { na = 0; nb = floor(list.length * .5); list[nb].dawn = true; }
  if (nb > na) {
    var ni = nightIdx(nNow ? n : n - 1), shadeP = min(.6, .35 + ni * .04), darkP = min(.85, .45 + ni * .06);
    for (i = na; i < nb; i++) {
      if (ENEMY_TYPES[list[i].type].air) { list[i].dark = rand() < darkP * .8; continue; }
      /* only basic monsters turn into shades - specialists keep their tricks
         (before, slingers/bombers became shades and night barely hurt towers) */
      if (list[i].type <= 2 || list[i].type === 7) { if (rand() < shadeP) { list[i].type = SHADE; continue; } }
      list[i].dark = rand() < darkP;
    }
  }
  /* enemies come down the OPEN roads in small groups, switching road every few */
  var open = [];
  for (i = 0; i < routes.length; i++) if (routes[i].open) open.push(i);
  var nr = open.length, gsz = 2 + floor(rand() * 3), ri = floor(rand() * nr);
  for (i = 0; i < list.length; i++) {
    if (i % gsz === 0) ri = (ri + 1 + floor(rand() * max(1, nr - 1))) % nr;
    list[i].route = open[ri];
  }
  if (theme === 'BOSS') {
    var bt = n >= 20 && n % 10 === 0 ? 6 : 3; /* first sky boss at wave 20 */
    list.push({ type: bt, elite: false, wait: 2.2, route: pick(open) });
    if (n >= 20 && n % 10 === 0) list.push({ type: 3, elite: false, wait: 3, route: pick(open) });
    if (n >= 30) list.push({ type: bt === 6 ? 3 : 6, elite: false, wait: 3, route: pick(open) });
  }
  /* SECRET: now and then a gold goblin sneaks into the wave */
  if (n >= 6 && rand() < .12) list.splice(floor(rand() * list.length), 0, { type: GOBLIN, elite: false, wait: .4, route: pick(open) });
  return { list: list, theme: theme, night: isNight(n) };
}
function nightFalls() {
  if (nightOn) return;
  nightOn = true;
  pushBanner('NIGHT ' + (nightIdx(wave) + 1) + ' FALLS...', 16);
  pushBanner('SHADES HIDE IN THE DARK', 15);
  pushBanner('NO LIGHTNING AT NIGHT', 3);
  captain('night', 16);
  if (spellSel === 2) spellSel = -1;
  SFX.bossWarn(); haptic(50); shake = max(shake, 3);
}
function dawnBreaks() {
  if (!nightOn) return;
  nightOn = false;
  addGems(1);
  pushBanner('DAWN! SURVIVED +1 GEM', 7);
  captain('dawn', 7);
  whiteFlash = max(whiteFlash, .25); SFX.unlock(); haptic(25);
}
function earlyBonus() { return ceil(nextWaveTimer / 2) * (1 + floor(wave / 10)); }
function startWave(early) {
  if (waveActive || gameState !== 'play') return;
  if (early && nextWaveTimer > 0) {
    var bonus = earlyBonus();
    coins += bonus;
    pushBanner('EARLY CALL +' + bonus, 6);
    SFX.coin();
    coinRain(min(8, ceil(bonus / 5)), 18, BAR_Y + 6);
  }
  wave++;
  if (wave >= 100 && wave % 10 === 0) overcharge += .1;
  /* seasons change every 8 waves */
  var ns = seasonOf(wave);
  if (ns !== season) {
    season = ns; seasonFade = 1;
    pushBanner(SEASONS[season] + ' ARRIVES!', season === 1 ? 18 : season === 2 ? 22 : 6);
    if (season === 1) pushBanner('FROST TOWERS 2X POWER', 18);
    else if (season === 2) pushBanner('LIGHTNING 7 BOLTS 1.5X', 22);
    captain(SEASONS[season].toLowerCase(), season === 1 ? 18 : season === 2 ? 22 : 6);
    SFX.unlock();
  } else if (wave === 1) captain('start', 7);
  var plan = planWave(wave), i;
  queue = plan.list; waveTotal = queue.length; waveDone = 0; waveLeaks = 0;
  waveActive = true; nextWaveTimer = 0; spawnTimer = .5;
  SFX.waveStart(); haptic(15);
  pushBanner('WAVE ' + wave + (plan.theme ? ' - ' + plan.theme : ''), plan.theme === 'BOSS' ? 19 : 7);
  if (plan.night && !nightOn) pushBanner('SUNSET... STAY READY', 6);
  /* first time a new monster type shows up, explain its trick */
  for (i = 0; i < queue.length; i++) {
    var qd = ENEMY_TYPES[queue[i].type];
    if (qd.intro && !seenTypes[queue[i].type]) { seenTypes[queue[i].type] = true; pushBanner(qd.n + 'S INCOMING!', 5); pushBanner(qd.intro, 19); }
  }
  if (!firstAirShown) {
    for (i = 0; i < queue.length; i++) if (ENEMY_TYPES[queue[i].type].air) {
      firstAirShown = true;
      pushBanner('FLYERS INCOMING!', 22);
      pushBanner('CANNON+MORTAR MISS AIR', 3);
      break;
    }
  }
  if (!firstBalloon) {
    for (i = 0; i < queue.length; i++) if (queue[i].type === BALLOON) {
      firstBalloon = true;
      pushBanner('BOMB BALLOONS!', 19);
      pushBanner('ARCHER+FROST+TESLA HIT AIR', 22);
      break;
    }
  }
  if (!firstBomber) {
    for (i = 0; i < queue.length; i++) if (queue[i].type === BOMBER) {
      firstBomber = true;
      pushBanner('BOMBERS INCOMING!', 5);
      pushBanner('THEY BLOW UP TOWERS', 19);
      break;
    }
  }
  if (tutStep === 2) tutStep = 3;
  checkAch();
}
function makeEnemy(type, elite, route, dark) {
  var def = ENEMY_TYPES[type];
  /* at night every monster is 1.5x stronger, a boss 1.3x */
  var nightM = (dark || nightOn || def.shadow) ? (def.boss ? 1.3 : 1.5) : 1;
  var hp = max(1, round(def.hp * pow(1.09, wave - 1) * (def.boss ? 1 + (wave - 1) * .02 : 1) * (elite ? 2.2 : 1) * nightM));
  return { burnT: 0, burnD: 0, mineT: null, mineCd: .8, hx: 0, hy: 0, said: false, def: def, type: type, hp: hp, maxHp: hp, armor: def.armor + (elite ? 1 : 0) + (dark ? 1 : 0), air: def.air, elite: elite, route: route, dark: !!dark || !!def.shadow,
    speed: def.speed * (elite ? .9 : 1) * (dark ? 1.1 : 1), d: 0, x: 0, y: 0, rem: 9999, slowT: 0, slowMul: 1, flash: 0,
    bob: rand() * 6.28, atkCd: .6 + rand() * .8, stun: 0, dead: false, size: def.size, enraged: false, minion: false,
    charge: null, off: false, fuse: 0, healCd: 2 + rand(), burT: 1.5 + rand() * 2, under: false,
    ph: false, phT: 1.5 + rand() * 2, dash: 0, dashT: 1.5 + rand() * 2, shieldT: 0, wardCd: .5 };
}
/* warden: keeps a shield (+3 armor) on ground monsters around it */
function wardenAura(e) {
  var j, o;
  for (j = 0; j < enemies.length; j++) {
    o = enemies[j];
    if (!o.dead && !o.air && hypot(o.x - e.x, o.y - e.y) <= 24) o.shieldT = .8;
  }
}
/* shaman: every few seconds heals monsters around it */
function shamanHeal(e) {
  var j, o, n = 0;
  for (j = 0; j < enemies.length; j++) {
    o = enemies[j];
    if (o.dead || o.hp >= o.maxHp || hypot(o.x - e.x, o.y - e.y) > 28) continue;
    o.hp = min(o.maxHp, o.hp + max(3, round(o.maxHp * (o.def.boss ? .04 : .12))));
    if (inView(o.x, o.y, 10)) particles.push({ x: o.x, y: o.y - 6, vx: 0, vy: -10, g: 0, life: .5, max: .5, color: 14, size: 1 });
    n++;
  }
  if (n) { rings.push({ x: e.x, y: e.y, r: 3, maxR: 28, life: .4, max: .4, color: 14 }); floatText(e.x, e.y - 10, '+HEAL', 14); }
}
/* splitter: breaks into 3 swarmers on death */
function splitEnemy(e) {
  var k, m;
  for (k = 0; k < 3; k++) {
    m = makeEnemy(7, false, e.route);
    m.minion = true; m.d = max(0, e.d - k * 3);
    var p = pathToXY(routes[e.route], m.d); m.x = p[0]; m.y = p[1];
    enemies.push(m);
  }
  waveTotal += 3;
  burst(e.x, e.y, [14, 13, 8], 12, 30);
  floatText(e.x, e.y - 12, 'SPLIT!', 14);
}
function spawnEnemy(q) {
  var ri = (q.route || 0) % routes.length;
  if (!routes[ri].open) ri = 0;
  var rt = routes[ri], e = makeEnemy(q.type, q.elite, ri, q.dark);
  if (e.air) {
    /* flyers ignore the roads: they come in from a random point on any map edge */
    var edge = floor(rand() * 4), ex, ey;
    if (edge === 0) { ex = 10 + rand() * (WORLD_W - 20); ey = -8; }
    else if (edge === 1) { ex = 10 + rand() * (WORLD_W - 20); ey = WORLD_H + 8; }
    else if (edge === 2) { ex = -8; ey = 10 + rand() * (WORLD_H - 20); }
    else { ex = WORLD_W + 8; ey = 10 + rand() * (WORLD_H - 20); }
    e.x = ex; e.y = ey;
    e.tx = basePos[0] + (rand() - .5) * 8; e.ty = basePos[1] + (rand() - .5) * 8;
    e.hx = e.tx; e.hy = e.ty;
  } else {
    var p = pathToXY(rt, 0);
    e.x = p[0]; e.y = p[1];
  }
  enemies.push(e);
  rt.pulse = .6;
  if (e.def.boss) { shake = max(shake, 3); haptic(30); say(e, pick(BOSS_TALK), 19, 3); }
  else if (e.def.goblin) { say(e, 'HEHE! CATCH ME!', 6, 2.5); pushBanner('A GOLD GOBLIN?!', 6); SFX.unlock(); }
  else if (e.def.golem && !e.minion && rand() < .3) say(e, 'ME THROW ROCK', 23, 2);
  else if (rand() < .04) say(e, pick(MOB_TALK), 19, 1.8);
}
/* an enraged boss calls for help */
function spawnMinions(b) {
  var n = 2, k, m;
  for (k = 0; k < n; k++) {
    m = makeEnemy(b.air ? 4 : 0, false, b.route);
    m.minion = true; m.x = b.x + (rand() - .5) * 8; m.y = b.y + (rand() - .5) * 8;
    if (b.air) { m.tx = b.tx; m.ty = b.ty; } else m.d = max(0, b.d - 4 - k * 5);
    enemies.push(m);
  }
  waveTotal += n;
  burst(b.x, b.y, [16, 15, 8], 16, 40);
}
function enrage(e) {
  e.enraged = true; e.speed *= 1.2;
  pushBanner('BOSS ENRAGED!', 19);
  say(e, pick(['NOW I AM ANGRY!', 'YOU WILL PAY!', 'MINIONS! TO ME!']), 20, 2.5);
  floatText(e.x, e.y - 16, 'ENRAGED!', 19);
  ring(e.x, e.y, 22, 19); shake = max(shake, 6); haptic(45); SFX.enrage();
  spawnMinions(e);
}
function updateEnemies(dt) {
  var i, e, sp, p, rt;
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (e.dead) continue;
    if (e.flash > 0) e.flash -= dt;
    e.bob += dt * (e.air ? 7 : 5);
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowMul = 1; }
    if (e.def.burrow) {
      e.burT -= dt;
      if (e.burT <= 0) {
        e.under = !e.under; e.burT = e.under ? 2.6 : 2.4 + rand();
        burst(e.x, e.y + 2, [3, 24, 23], 6, 16);
      }
    }
    if (e.def.healer) { e.healCd -= dt; if (e.healCd <= 0) { e.healCd = 3; shamanHeal(e); } }
    if (e.def.phase || e.def.stone) {
      e.phT -= dt;
      if (e.phT <= 0) {
        e.ph = !e.ph;
        e.phT = e.ph ? (e.def.stone ? 1.6 : 1.4) : 2.6 + rand() * 1.5;
        if (e.def.stone) { if (e.ph) { burst(e.x, e.y - 5, [23, 11, 24], 6, 14); if (inView(e.x, e.y, 10)) floatText(e.x, e.y - 14, 'STONE', 23); } }
        else burst(e.x, e.y, [17, 22, 8], 6, 16);
      }
    }
    if (e.def.regen && e.hp < e.maxHp) {
      e.hp = min(e.maxHp, e.hp + e.maxHp * .03 * dt);
      if (rand() < dt * 3 && inView(e.x, e.y, 10) && particles.length < 450) particles.push({ x: e.x + (rand() - .5) * 8, y: e.y - 4, vx: 0, vy: -8, g: 0, life: .4, max: .4, color: 14, size: 1 });
    }
    if (e.def.warden) { e.wardCd -= dt; if (e.wardCd <= 0) { e.wardCd = .5; wardenAura(e); } }
    if (e.shieldT > 0) e.shieldT -= dt;
    /* flamer fire keeps burning for a while */
    if (e.burnT > 0) {
      e.burnT -= dt;
      if (!e.under && !e.ph) {
        e.hp -= e.burnD * dt;
        if (rand() < dt * 8 && particles.length < 450) particles.push({ x: e.x + (rand() - .5) * 6, y: e.y - 3, vx: 0, vy: -12, g: 0, life: .3, max: .3, color: rand() < .5 ? 5 : 7, size: 1 });
        if (e.hp <= 0) { kill(e); continue; }
      }
    }
    if (e.def.dash) {
      if (e.dash > 0) e.dash -= dt;
      e.dashT -= dt;
      if (e.dashT <= 0) { e.dash = .7; e.dashT = 3 + rand() * 1.5; }
    }
    if (e.def.atk && !e.def.bomb && !e.under && !e.mineT && canAttackTowers(e)) { e.atkCd -= dt; if (e.atkCd <= 0 && e.stun <= 0) enemyAttack(e); }
    if (e.stun > 0) { e.stun -= dt; continue; }
    if (e.ph && e.def.stone) continue; /* a stone gargoyle hangs still */
    sp = e.speed * (e.slowT > 0 ? e.slowMul : 1) * (e.under ? 1.4 : 1) * (e.dash > 0 ? 2.6 : 1);
    if (e.dash > 0 && rand() < dt * 20 && particles.length < 450) particles.push({ x: e.x, y: e.y + 3, vx: (rand() - .5) * 10, vy: -4, g: 0, life: .3, max: .3, color: 3, size: 1 });
    if (e.def.bomb && bomberStep(e, dt, sp)) continue;
    if (e.def.balloon && balloonStep(e, dt, sp)) continue;
    if (e.air) {
      var dx = e.tx - e.x, dy = e.ty - e.y, dd = hypot(dx, dy);
      if (dd < 3) { leak(e); continue; }
      var st = min(dd, sp * dt);
      e.x += dx / dd * st; e.y += dy / dd * st; e.rem = dd;
    } else {
      rt = routes[e.route];
      e.d += sp * dt;
      if (e.d >= rt.len - 2) { leak(e); continue; }
      p = pathToXY(rt, e.d); e.x = p[0]; e.y = p[1]; e.rem = rt.len - e.d;
    }
  }
  enemies = enemies.filter(function (q) { return !q.dead; });
}
/* Enemies hit the towers they pass. Damage is capped by the tower's size:
   a monster deals at most 3% of max HP once every 3 seconds, a boss 6% every
   second. Before wave 16 only bosses attack towers. Gold mines can only be
   hit by balloons and bosses. Damage stays until FIX or HEAL. */
var TOWER_HIT_WAVE = 16;
function canAttackTowers(e) { return e.def.boss || wave >= TOWER_HIT_WAVE; }
function canHitMine(e) { return !!(e.def.boss || e.def.balloon); }
function nearestTower(x, y, reach, e) {
  var best = null, bd = reach, j, t, d;
  for (j = 0; j < towers.length; j++) {
    t = towers[j];
    if (t.drop > 0) continue;
    if (TOWER_TYPES[t.type].kind === 'mine' && !(e && canHitMine(e))) continue;
    d = hypot(t.x - x, t.y - y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function capDmg(t, boss) { return max(1, round(t.maxHp * (boss ? .06 : .03))); }
function enemyAttack(e) {
  var def = e.def, t = nearestTower(e.x, e.y, def.ar, e);
  if (!t) { e.atkCd = .2; return; }
  e.atkCd = def.boss ? 1 : max(3, def.acd || 3) * (1 + rand() * .15);
  if (def.golem) { throwBoulder(e, t); return; }
  if (def.quake) { quakeStomp(e); return; }
  if (def.rng) {
    var d = hypot(t.x - e.x, t.y - e.y);
    eshots.push({ x: e.x, y: e.y - 5, sx: e.x, sy: e.y - 5, t: 0, dur: def.balloon ? .7 : max(.2, d / 80), tower: t, boss: !!def.boss,
      splash: def.balloon ? def.asp : 0, big: !!def.boss || !!def.balloon, bomb: !!def.balloon, hex: !!def.hexer, rock: e.type === SLINGER, mine: canHitMine(e) });
    if (def.balloon) SFX.fuse();
    if (!e.air) e.stun = max(e.stun, .35); /* ground shooters stop to throw */
  } else {
    e.stun = max(e.stun, def.boss ? .45 : .25);
    strikeTower(t, !!def.boss, 0, !!def.boss, canHitMine(e));
  }
}
/* bombers walk the road until a tower is in reach, then leave the road,
   rush it and explode. Kill them first! */
function bomberStep(e, dt, sp) {
  if (!e.charge || towers.indexOf(e.charge) < 0) {
    e.charge = nearestTower(e.x, e.y, e.def.ar + (e.off ? 40 : 0), e);
    if (e.charge) {
      if (!e.off) { e.off = true; floatText(e.x, e.y - 10, '!!', 5); SFX.fuse(); }
    } else if (e.off) { bombBlast(e, null); return true; }
    else return false;
  }
  var t = e.charge, dx = t.x - e.x, dy = t.y - e.y, dd = hypot(dx, dy);
  e.fuse += dt;
  if (rand() < dt * 12 && particles.length < 450) particles.push({ x: e.x + 2, y: e.y - 7, vx: (rand() - .5) * 8, vy: -10, g: 0, life: .25, max: .25, color: rand() < .5 ? 7 : 5, size: 1 });
  if (dd < 5) { bombBlast(e, t); return true; }
  var st = min(dd, sp * 1.5 * dt);
  e.x += dx / dd * st; e.y += dy / dd * st;
  return true;
}
function bombBlast(e, t) {
  if (e.dead) return;
  e.dead = true; e.hp = 0; waveDone++;
  var x = t ? t.x : e.x, y = t ? t.y : e.y, list = [], j, u;
  for (j = 0; j < towers.length; j++) {
    u = towers[j];
    if (TOWER_TYPES[u.type].kind === 'mine') continue;
    if (u === t || hypot(u.x - x, u.y - y) <= e.def.asp) list.push(u);
  }
  for (j = 0; j < list.length; j++) damageTower(list[j], capDmg(list[j], false), true);
  burst(x, y, [5, 6, 7, 1, 23], 26, 55);
  ring(x, y, e.def.asp + 4, 5); ring(x, y, 8, 7);
  scorch(x, y);
  shake = max(shake, 6); SFX.bomb(); haptic(40);
}
function strikeTower(t, boss, splash, big, mineOK) {
  var list = [t], j, u;
  if (splash) for (j = 0; j < towers.length; j++) {
    u = towers[j];
    if (u === t || (TOWER_TYPES[u.type].kind === 'mine' && !mineOK)) continue;
    if (hypot(u.x - t.x, u.y - t.y) <= splash) list.push(u);
  }
  for (j = 0; j < list.length; j++) damageTower(list[j], capDmg(list[j], boss), big);
  if (big) { ring(t.x, t.y, max(9, splash), 19); shake = max(shake, 4); SFX.smash(); haptic(20); }
  else SFX.thump();
}
function damageTower(t, dmg, big) {
  if (towers.indexOf(t) < 0) return;
  t.hp -= dmg; t.hurt = .25;
  if (big || dmg >= 6 || nightOn) floatText(t.x, t.y - 10, '-' + dmg, 19); /* always show hits in the dark */
  burst(t.x, t.y - 2, [23, 11, 19], big ? 8 : 3, big ? 24 : 14);
  if (!firstHurt) { firstHurt = true; pushBanner('ENEMIES HIT TOWERS!', 19); pushBanner('TAP A TOWER > FIX', 7); }
  if (t.hp <= 0) { destroyTower(t); return; }
  if (!t.warned && t.hp < t.maxHp * .35) { t.warned = true; floatText(t.x, t.y - 16, 'FIX ME!', 19); SFX.alarm(); haptic(25); }
}
function destroyTower(t) {
  var def = TOWER_TYPES[t.type], i = cellAt(t.c, t.r), k = towers.indexOf(t), s;
  if (k < 0) return;
  towers.splice(k, 1); delete towerAt[i]; grid[i] = G_EMPTY;
  if (selTower === t) selTower = null;
  stats.lost++;
  rubble(t.x, t.y);
  burst(t.x, t.y, [23, 11, 6, 19, 1], 26, 50);
  ring(t.x, t.y, 14, 19); ring(t.x, t.y, 7, 6);
  for (s = 0; s < 6; s++) smoke(t.x, t.y - 2);
  shake = max(shake, 7);
  SFX.crumble(); haptic(90);
  pushBanner(def.n + ' DESTROYED!', 19);
  if (rand() < .5) captain('lost', 19);
}
function updateEShots(dt) {
  var i, s, k;
  for (i = 0; i < eshots.length; i++) {
    s = eshots[i];
    if (s.boulder) { updateBoulder(s, dt); continue; }
    if (towers.indexOf(s.tower) < 0) { s.done = true; continue; }
    s.t += dt; k = min(1, s.t / s.dur);
    if (s.bomb) { s.x = lerp(s.sx, s.tower.x, k); s.y = lerp(s.sy, s.tower.y - 3, k * k); }
    else { s.x = lerp(s.sx, s.tower.x, k); s.y = lerp(s.sy, s.tower.y - 3, k) - sin(k * M.PI) * (s.big ? 10 : 4); }
    if (k >= 1) {
      s.done = true;
      if (s.bomb) { burst(s.tower.x, s.tower.y, [5, 6, 7, 1], 16, 40); ring(s.tower.x, s.tower.y, s.splash, 5); scorch(s.tower.x, s.tower.y); SFX.bomb(); }
      if (s.hex) {
        s.tower.hex = 4; ring(s.tower.x, s.tower.y, 10, 16); burst(s.tower.x, s.tower.y, [16, 15, 18], 10, 24);
        floatText(s.tower.x, s.tower.y - 12, 'HEXED!', 16); SFX.deny();
      }
      if (s.mineDmg) { damageTower(s.tower, max(1, round(s.tower.maxHp * s.mineDmg)), true); shake = max(shake, 3); }
      else strikeTower(s.tower, s.boss, s.splash, s.big, s.mine);
    }
  }
  if (eshots.length) eshots = eshots.filter(function (q) { return !q.done; });
}
function hit(e, amount, opts) {
  if (e.dead || e.under || e.ph) return;
  var arm = e.armor + (e.shieldT > 0 ? 3 : 0);
  var dmg = opts && opts.pierce ? amount : max(amount * .25, amount - arm);
  e.hp -= dmg;
  e.flash = .06;
  if (opts && opts.slow && !e.def.noslow) { e.slowT = max(e.slowT, 1.4); e.slowMul = min(e.slowMul, opts.slow); }
  if (opts && opts.crit) burst(e.x, e.y - 2, [8, 7], 3, 18);
  SFX.hit();
  if (e.hp <= 0) kill(e);
  else if (e.def.boss && !e.enraged && e.hp < e.maxHp * .5) enrage(e);
}
function kill(e) {
  if (e.dead) return;
  e.dead = true; e.hp = 0;
  waveDone++; stats.kills++;
  var boss = !!e.def.boss, k;
  var reward = e.minion ? 1 : max(1, round(e.def.reward * (e.elite ? 2 : 1) * (e.dark ? 1.5 : 1) * coinMult() * (1 + (wave - 1) * .02)));
  coins += reward;
  floatText(e.x, e.y - 6, '+' + reward, 6);
  coinFlyer(e.x, e.y);
  SFX.coin(); SFX.die(boss);
  burst(e.x, e.y, e.def.pal.concat([8]), boss ? 40 : 10, boss ? 70 : 30);
  rings.push({ x: e.x, y: e.y, r: 2, maxR: boss ? 26 : 9, life: .25, max: .25, color: 8 });
  if (e.elite) { floatText(e.x, e.y - 14, 'ELITE!', 6); coinFlyer(e.x, e.y); }
  if (e.def.goblin) goblinCaught(e);
  if (boss) say(e, pick(['THIS... IS NOT OVER', 'IMPOSSIBLE!', 'ARGH! TOO STRONG!']), 19, 2.2);
  /* a shot bomber goes off where it stands and hurts nearby enemies instead */
  if (e.def.split) splitEnemy(e);
  if (e.def.bomb) {
    ring(e.x, e.y, 16, 5); burst(e.x, e.y, [5, 6, 7], 14, 40); SFX.bomb();
    var near = enemies.filter(function (o) { return !o.dead && !o.air && hypot(o.x - e.x, o.y - e.y) <= 16; });
    for (k = 0; k < near.length; k++) hit(near[k], 10 + wave * 2, { pierce: true });
  }
  if (boss) {
    stats.bosses++;
    addGems(1);
    floatText(e.x, e.y - 18, '+1 GEM', 14);
    shake = max(shake, 9); slowMo = .5; whiteFlash = max(whiteFlash, .3); haptic(45);
    coinRain(8, worldToScreen(e.x, e.y)[0], clamp(worldToScreen(e.x, e.y)[1], MAP_Y + 10, MAP_B - 10));
    orbs.push({ x: e.x, y: e.y, life: 20, bob: 0 });
    gainLives(5, 'BOSS SLAIN +5 LIVES');
    setTimeout(function () { if (gameState === 'play') captain('boss', 14); }, 1500);
  }
  checkAch();
}
/* lives can be won back only by killing a boss: +5 each.
   This can go above the starting maximum. */
function gainLives(n, msg) {
  if (gameState !== 'play') return;
  lives += n; maxLives = max(maxLives, lives); livesPulse = .9;
  floatText(basePos[0], basePos[1] - 20, '+' + n + ' LIVES', 14);
  ring(basePos[0], basePos[1], 16, 14); burst(basePos[0], basePos[1], [13, 14, 8], 10, 26);
  pushBanner(msg, 14);
}
function leak(e) {
  if (e.dead) return;
  if (e.def.goblin) {
    /* the gold goblin just runs off with his sack - no lives lost */
    e.dead = true; waveDone++;
    say(e, 'BYE BYE! HEHE!', 6, 2); pushBanner('THE GOBLIN GOT AWAY!', 3);
    return;
  }
  e.dead = true; waveDone++; waveLeaks++;
  var cost = e.def.boss ? 5 : 1;
  lives = max(0, lives - cost);
  shake = max(shake, 6); redFlash = .6; livesPulse = .6;
  haptic(60); SFX.leak();
  floatText(basePos[0], basePos[1] - 14, '-' + cost, 19);
  if (e.def.thief) {
    var stolen = min(coins, 20 + wave * 2);
    if (stolen > 0) { coins -= stolen; coinFlash = .6; floatText(basePos[0], basePos[1] - 22, 'STOLEN -' + stolen, 6); pushBanner('THIEF STOLE ' + stolen + ' COINS', 6); }
  }
  burst(basePos[0], basePos[1], [19, 20, 6], 14, 30);
  if (wave >= DIG_WAVE && gameState === 'play' && lives > 0) digRoute(e.def.boss ? 3 : 1);
  if (lives > 0 && lives <= 5 && rand() < .5) captain('low', 19);
  if (lives <= 0) gameOverNow();
}
function waveCleared() {
  waveActive = false;
  var base = 4 + floor(wave * .8), hallB = halls.length * 3, total = base + hallB, i, hurt = 0;
  coins += total;
  SFX.waveClear(); haptic(25);
  pushBanner('WAVE ' + wave + ' CLEAR +' + total, 15);
  coinRain(min(8, 2 + floor(total / 6)), 50, MAP_Y + 40);
  for (i = 0; i < halls.length; i++) floatText(halls[i].x + 10, halls[i].y - 4, '+3', 6);
  /* damage is NOT repaired between waves: FIX towers or cast HEAL */
  for (i = 0; i < towers.length; i++) if (towers[i].hp < towers[i].maxHp * .6) hurt++;
  if (hurt) pushBanner(hurt + (hurt > 1 ? ' TOWERS NEED FIX' : ' TOWER NEEDS FIX'), 19);
  if (!nightOn && isNight(wave + 1)) pushBanner('NIGHT FALLS NEXT WAVE!', 16);
  if (nightOn && !isNight(wave + 1)) pushBanner('DAWN COMES NEXT WAVE', 7);
  if (wave > meta.best) {
    if (!stats.newBest && meta.best > 0) { pushBanner('NEW BEST WAVE! +3 GEMS', 6); addGems(3); SFX.best(); }
    stats.newBest = true;
    meta.best = wave;
    storeSet('bestWave', wave);
  }
  checkUnlocks(wave + 1, false);
  if ((wave + 1) % 5 === 0) pushBanner('BOSS NEXT WAVE!', 19);
  nextWaveTimer = 12;
  if (!meta.tut && wave >= 3) { meta.tut = 1; storeSet('tutDone', 1); }
  checkAch();
}
function gameOverNow() {
  if (gameState === 'over') return;
  gameState = 'over'; overT = 0;
  selTower = null; dragBuild = null; dragSpell = null; spellSel = -1; paused = false; perkOpen = false; musicOpen = false;
  addGems(floor(wave / 2) + 1);
  meta.runs++; storeSet('runs', meta.runs);
  SFX.gameOver(); haptic(220);
  checkAch();
}

/* ================= dialogs: speech bubbles over the keep and monsters ================= */
var bubbles = [];
var CAPTAIN = {
  start: ['HOLD THE LINE, MY LORD!', 'BUILD BY THE ROAD!', 'HERE THEY COME!'],
  night: ['LIGHT THE TORCHES!', 'I HEAR THEM IN THE DARK', 'STAY AWAKE, LADS!'],
  dawn: ['WE SURVIVED THE NIGHT!', 'THE SUN! WE LIVE!'],
  low: ['THE GATE IS CRACKING!', 'WE CANNOT HOLD LONG!', 'MY LORD, HELP US!'],
  boss: ['HUZZAH! THE BEAST FELL!', 'GLORY TO GRIMHOLD!'],
  road: ['THEY DUG A NEW ROAD!', 'GUARD THE NEW PATH!'],
  lost: ['WE LOST A TOWER!', 'REBUILD IT, QUICK!'],
  winter: ['BRR! WINTER IS HERE', 'FROST TOWERS LOVE SNOW'],
  rain: ['STORM CLOUDS ABOVE!', 'RAIN FEEDS LIGHTNING'],
  summer: ['SUMMER AGAIN. NICE.', 'WARM DAYS, HOT FIGHTS'],
  poke: ['YES, MY LORD?', 'I AM ON DUTY!', 'STOP POKING ME', 'THE TEA IS COLD AGAIN', 'DO I GET A RAISE?',
    'I SAW A GOLD GOBLIN!', 'TREES HIDE SECRETS...', 'OUCH. MY ARMOR.', 'KEEP TAPPING. MAYBE.']
};
var BOSS_TALK = ['YOUR WALLS WILL FALL!', 'I SMELL FRESH STONE', 'NONE SHALL STAND!', 'I EAT TOWERS FOR LUNCH', 'BOW TO ME, LITTLE KEEP'];
var MOB_TALK = ['GRR!', 'FOR THE HORDE!', 'SNACK TIME', 'I SEE YOU...', 'CHAAARGE!', 'WHO BUILT THAT?'];
var keepSpeaker = { x: 0, y: 0, size: 14 };
function say(o, s, c, dur) {
  if (!o || !s) return;
  for (var i = 0; i < bubbles.length; i++) if (bubbles[i].o === o) { bubbles.splice(i, 1); break; }
  bubbles.push({ o: o, x: o.x, y: o.y, s: s, c: c || 8, life: dur || 2.6, max: dur || 2.6 });
  if (bubbles.length > 3) bubbles.shift();
}
function captain(kind, c) {
  keepSpeaker.x = basePos[0]; keepSpeaker.y = basePos[1] - 4;
  say(keepSpeaker, pick(CAPTAIN[kind]), c || 7, 3);
}
function updateBubbles(dt) {
  for (var i = 0; i < bubbles.length; i++) {
    var b = bubbles[i];
    b.life -= dt;
    if (b.o && !b.o.dead) { b.x = b.o.x; b.y = b.o.y; }
  }
  if (bubbles.length) bubbles = bubbles.filter(function (b) { return b.life > 0; });
}
function drawBubbles() {
  var g = screen, i, b, p, w, bx, by, sz;
  for (i = 0; i < bubbles.length; i++) {
    b = bubbles[i]; sz = (b.o && b.o.size) || 10;
    p = worldToScreen(b.x, b.y - sz * .6 - 4);
    w = textW(b.s) + 5;
    bx = clamp(p[0], w / 2 + 1, W - w / 2 - 1); by = p[1] - 10;
    if (by < MAP_Y + 1 || by > MAP_B - 9) continue;
    g.globalAlpha = clamp(b.life * 3, 0, 1);
    fill(g, bx - w / 2, by, w, 9, 1);
    fill(g, bx - w / 2, by, w, 1, b.c); fill(g, bx - w / 2, by + 8, w, 1, b.c);
    fill(g, bx - w / 2, by, 1, 9, b.c); fill(g, bx + w / 2 - 1, by, 1, 9, b.c);
    fill(g, clamp(p[0], bx - w / 2 + 2, bx + w / 2 - 3), by + 9, 2, 2, b.c);
    text(b.s, bx + 1, by + 2, 8);
  }
  g.globalAlpha = 1;
}

/* ================= secrets ================= */
/* tap a tree 5 times fast and it drops what it was hiding (once per tree);
   poke the keep and the captain talks - poke him 13 times for a royal gift */
var treeTaps = {}, treeDone = {}, keepTaps = 0, keepGift = false, keepTapT = 0;
function secretTap(c, r) {
  var k = cellAt(c, r), now = nowMs();
  if (grid[k] === G_TREE) {
    if (treeDone[k]) { floatText(c * TILE + 5, r * TILE - 2, 'EMPTY', 3); return true; }
    var tt = treeTaps[k] || { n: 0, t: 0 };
    tt.n = now - tt.t < 700 ? tt.n + 1 : 1; tt.t = now; treeTaps[k] = tt;
    var tx = c * TILE + 5, ty = r * TILE + 5;
    burst(tx, ty - 6, [4, 5, 6], 4, 14); shake = max(shake, 1.5); SFX.tap();
    if (tt.n === 3) say({ x: tx, y: ty, size: 12 }, 'OUCH! STOP IT!', 13, 1.8);
    if (tt.n >= 5) {
      treeDone[k] = true;
      var gold = 15 + wave * 2;
      coins += gold; floatText(tx, ty - 10, '+' + gold, 6); coinFlyer(tx, ty); coinFlyer(tx, ty);
      if (rand() < .2) { addGems(1); floatText(tx, ty - 18, '+1 GEM!', 14); }
      pushBanner('SECRET: TREE STASH!', 6);
      say({ x: tx, y: ty, size: 12 }, 'FINE! TAKE IT!', 13, 2.2);
      SFX.coin(); haptic(30); stats.secrets = (stats.secrets || 0) + 1;
    }
    return true;
  }
  if (grid[k] === G_BASE || grid[k] === G_KEEP) {
    keepTaps = now - keepTapT < 900 ? keepTaps + 1 : 1; keepTapT = now;
    if (keepTaps >= 13 && !keepGift) {
      keepGift = true; keepTaps = 0;
      freeSpells = min(MAX_FREE, freeSpells + 1);
      keepSpeaker.x = basePos[0]; keepSpeaker.y = basePos[1] - 4;
      say(keepSpeaker, 'THE KING SENDS A GIFT', 14, 3);
      pushBanner("SECRET: KING'S GIFT!", 14); pushBanner('+1 FREE SPELL', 16);
      ring(basePos[0], basePos[1], 24, 14); burst(basePos[0], basePos[1], [14, 16, 8], 20, 40); SFX.orb(); haptic(40);
    } else captain('poke', 7);
    SFX.tap();
    return true;
  }
  return false;
}
/* gold goblin: worth a fortune if you catch him, gone if he reaches the keep */
function goblinCaught(e) {
  var gold = 60 + wave * 3;
  coins += gold; addGems(1);
  floatText(e.x, e.y - 14, '+' + gold + ' +1 GEM', 6);
  coinRain(8, worldToScreen(e.x, e.y)[0], clamp(worldToScreen(e.x, e.y)[1], MAP_Y + 10, MAP_B - 10));
  pushBanner('GOLD GOBLIN CAUGHT!', 6);
  say(e, 'NOOO! MY GOLD!', 6, 2.2);
  stats.secrets = (stats.secrets || 0) + 1;
  SFX.best(); haptic(40);
}

/* ================= special monster attacks ================= */
function nearestMine(x, y) {
  var b = null, bd = 1e9, j, t, d;
  for (j = 0; j < towers.length; j++) {
    t = towers[j];
    if (t.drop > 0 || TOWER_TYPES[t.type].kind !== 'mine') continue;
    d = hypot(t.x - x, t.y - y);
    if (d < bd) { bd = d; b = t; }
  }
  return b;
}
/* balloons fly to the nearest gold mine, hover over it and bomb it until it
   is gone (20% of its HP per bomb), then go for the next mine or the keep */
function balloonStep(e, dt, sp) {
  if (e.mineT && towers.indexOf(e.mineT) < 0) { e.mineT = null; e.tx = e.hx; e.ty = e.hy; }
  if (!e.mineT) {
    e.mineT = nearestMine(e.x, e.y);
    if (!e.mineT) return false;
    if (!e.said) { e.said = true; say(e, 'I SMELL GOLD!', 6, 2); }
  }
  var m = e.mineT, dx = m.x - e.x, dy = m.y - 4 - e.y, dd = hypot(dx, dy);
  e.rem = dd + hypot(m.x - basePos[0], m.y - basePos[1]);
  if (dd > 2) { var st = min(dd, sp * dt); e.x += dx / dd * st; e.y += dy / dd * st; return true; }
  e.mineCd -= dt;
  if (e.mineCd <= 0) {
    e.mineCd = 2.4;
    eshots.push({ x: e.x, y: e.y - 5, sx: e.x, sy: e.y - 5, t: 0, dur: .6, tower: m, boss: false, splash: 0, big: true, bomb: true, mineDmg: .2 });
    SFX.fuse();
  }
  return true;
}
/* golem boulder: flies at a tower, smashes every tower it passes over, then
   bounces to the next tower up to 3 times, losing half its power each bounce */
function throwBoulder(e, t) {
  var d = hypot(t.x - e.x, t.y - e.y);
  eshots.push({ boulder: true, x: e.x, y: e.y - 6, sx: e.x, sy: e.y, ex: t.x, ey: t.y, t: 0, dur: max(.35, d / 70), tower: t, mult: 1, bounces: 3, hit: [] });
  e.stun = max(e.stun, .6);
  SFX.thump();
}
function boulderHit(u, mult) {
  damageTower(u, max(1, round(u.maxHp * .06 * mult)), mult >= 1);
  burst(u.x, u.y, [23, 11, 24, 3], mult >= 1 ? 10 : 6, 24);
  shake = max(shake, 2 + 2 * mult); SFX.thump();
}
function updateBoulder(s, dt) {
  s.t += dt;
  var k = min(1, s.t / s.dur), gx = lerp(s.sx, s.ex, k), gy = lerp(s.sy, s.ey, k), j, u;
  s.x = gx; s.y = gy - 4 - sin(k * M.PI) * (6 + s.mult * 6);
  /* anything in the way gets smashed */
  for (j = 0; j < towers.length; j++) {
    u = towers[j];
    if (u === s.tower || s.hit.indexOf(u) >= 0 || TOWER_TYPES[u.type].kind === 'mine') continue;
    if (hypot(u.x - gx, u.y - gy) < 6) { s.hit.push(u); boulderHit(u, s.mult); }
  }
  if (k < 1) return;
  var last = s.tower;
  if (towers.indexOf(last) >= 0 && s.hit.indexOf(last) < 0) boulderHit(last, s.mult);
  else { burst(gx, gy, [23, 11, 3], 8, 20); scorch(gx, gy); }
  if (s.bounces > 0) {
    var nb = null, nd = 40;
    for (j = 0; j < towers.length; j++) {
      u = towers[j];
      if (u === last || TOWER_TYPES[u.type].kind === 'mine') continue;
      var dd = hypot(u.x - gx, u.y - gy);
      if (dd < nd) { nd = dd; nb = u; }
    }
    if (nb) {
      s.sx = gx; s.sy = gy; s.ex = nb.x; s.ey = nb.y; s.tower = nb; s.t = 0; s.dur = max(.3, nd / 70);
      s.mult *= .5; s.bounces--; s.hit = [last];
      floatText(gx, gy - 8, 'BOUNCE', 23);
      return;
    }
  }
  s.done = true;
}
/* quaker stomp: a shockwave that hurts every tower around it */
function quakeStomp(e) {
  var j, u, n = 0;
  for (j = 0; j < towers.length; j++) {
    u = towers[j];
    if (u.drop > 0 || TOWER_TYPES[u.type].kind === 'mine' || hypot(u.x - e.x, u.y - e.y) > e.def.ar) continue;
    damageTower(u, capDmg(u, false), true); n++;
  }
  ring(e.x, e.y, e.def.ar, 23); ring(e.x, e.y, e.def.ar * .6, 3);
  burst(e.x, e.y + 2, [3, 24, 23], 14, 34); scorch(e.x, e.y);
  e.stun = max(e.stun, .6);
  if (n) { shake = max(shake, 5); SFX.smash(); softBuzz(); }
}

/* ================= towers ================= */
function towerRange(t) {
  var def = TOWER_TYPES[t.type];
  if (def.kind === 'mortar') return def.range * pow(1.15, t.level); /* +15% range per upgrade */
  if (def.kind === 'aoe' && season === 1) return (def.range + 3 * t.level) * 1.25; /* winter: frost reaches further */
  return def.range + 3 * t.level;
}
function towerDmg(t) {
  var def = TOWER_TYPES[t.type], sm = 1;
  if (season === 1 && def.kind === 'aoe') sm = 2;      /* winter: frost hits twice as hard */
  if (season === 2 && def.kind === 'chain') sm = 1.3;  /* rain: tesla arcs hit harder */
  return def.dmg * DMG[t.level] * (1 + overcharge) * dmgMult() * sm;
}
function upgradeCost(t) { return round(TOWER_TYPES[t.type].cost * (.75 + .5 * t.level)); }
function sellValue(t) { return floor(t.spent * .5); }
function towerMaxHp(t) { return round(TOWER_TYPES[t.type].hp * hpMult() * (1 + .5 * t.level)); }
function repairCost(t) { return t.hp >= t.maxHp ? 0 : max(1, ceil((1 - t.hp / t.maxHp) * t.spent * .45)); }
function repairTower(t) {
  var cost = repairCost(t);
  if (!cost) { floatText(t.x, t.y - 8, 'FULL HP', 7); SFX.tap(); return; }
  if (coins < cost) { floatText(t.x, t.y - 8, 'NEED ' + cost, 19); coinFlash = .5; SFX.deny(); return; }
  coins -= cost; t.hp = t.maxHp; t.warned = false;
  floatText(t.x, t.y - 10, 'FIXED!', 14);
  ring(t.x, t.y, 9, 14); burst(t.x, t.y, [13, 14, 8], 10, 22);
  SFX.repair(); haptic(12);
}
function tryBuild(type, c, r) {
  var def = TOWER_TYPES[type], i = cellAt(c, r), wx = c * TILE + 5, wy = r * TILE + 5;
  if (!unlockedT[type]) return false;
  if (grid[i] !== G_EMPTY) { floatText(wx, wy, grid[i] === G_ROAD ? 'ROAD' : grid[i] === G_PLAN ? 'FUTURE ROAD' : 'BLOCKED', 3); SFX.deny(); return false; }
  if (zoneOf[i] > zonesUnlocked) { floatText(wx, wy, 'OPENS W' + (zoneOf[i] === 2 ? ZONE2_WAVE : ZONE3_WAVE), 19); SFX.deny(); return false; }
  if (coins < def.cost) { floatText(wx, wy, 'NEED ' + def.cost, 19); coinFlash = .5; SFX.deny(); return false; }
  var t = { type: type, level: 0, mode: 0, spent: def.cost, x: wx, y: wy, c: c, r: r, cd: .3, recoil: 0, hurt: 0, drop: .3, rage: 0, warned: false };
  t.maxHp = towerMaxHp(t); t.hp = t.maxHp;
  towers.push(t); towerAt[i] = t; grid[i] = G_TOWER;
  coins -= def.cost; stats.built++;
  floatText(wx, wy - 8, '-' + def.cost, 3);
  ring(wx, wy, 8, def.pc);
  SFX.build(); haptic(12);
  if (tutStep === 1) { tutStep = 2; pushBanner('NOW TAP START!', 13); }
  checkAch();
  return true;
}
function upgradeTower(t) {
  var def = TOWER_TYPES[t.type];
  if (def.kind === 'mine') { pushBanner('MINES CANNOT UPGRADE', 7); SFX.deny(); return; }
  if (t.level >= MAX_LEVEL) { pushBanner('MAX LEVEL', 7); return; }
  var cost = upgradeCost(t);
  if (coins < cost) { floatText(t.x, t.y - 8, 'NEED ' + cost, 19); coinFlash = .5; SFX.deny(); return; }
  coins -= cost; t.spent += cost; t.level++;
  var oldMax = t.maxHp;
  t.maxHp = towerMaxHp(t); t.hp = min(t.maxHp, t.hp + (t.maxHp - oldMax)); /* upgrading adds HP but does not repair */
  floatText(t.x, t.y - 10, 'LV' + (t.level + 1) + '!', 6);
  ring(t.x, t.y, 11, 7); ring(t.x, t.y, 6, 6);
  burst(t.x, t.y, [6, 7, 8], 16, 30);
  SFX.upgrade(); haptic(15);
  if (t.level === MAX_LEVEL) pushBanner(def.n + ' MAXED!', 6);
}
function sellTower(t) {
  var v = sellValue(t), i = cellAt(t.c, t.r);
  coins += v;
  floatText(t.x, t.y - 8, '+' + v, 6);
  coinFlyer(t.x, t.y);
  burst(t.x, t.y, [24, 23, 6], 12, 26); ring(t.x, t.y, 9, 6);
  grid[i] = G_EMPTY; delete towerAt[i];
  towers.splice(towers.indexOf(t), 1);
  if (selTower === t) selTower = null;
  SFX.sell(); haptic(15);
}
function pickTarget(t, def, range) {
  var best = null, bv = 0, j, e, d, v, mode = def.kind === 'aoe' ? 4 : t.mode, mr = def.minRange || 0;
  for (j = 0; j < enemies.length; j++) {
    e = enemies[j];
    if (e.dead || (e.air && !def.air)) continue;
    d = hypot(e.x - t.x, e.y - t.y);
    if (d > range || d < mr) continue;
    if (e.def.shadow && d > range * .6) continue; /* shades can only be seen up close */
    if (e.under || e.ph) continue; /* burrowed moles, faded ghosts and stone gargoyles cannot be targeted */
    v = mode === 0 ? -e.rem : mode === 1 ? e.rem : mode === 2 ? e.hp : mode === 3 ? -e.hp : -d;
    if (!best || v > bv) { best = e; bv = v; }
  }
  return best;
}
function updateTowers(dt) {
  var i, t, def, range, target, dmg, crit;
  for (i = 0; i < towers.length; i++) {
    t = towers[i]; def = TOWER_TYPES[t.type];
    if (t.recoil > 0) t.recoil -= dt;
    if (t.hurt > 0) t.hurt -= dt;
    if (t.rage > 0) t.rage = max(0, t.rage - dt);
    if (t.hex > 0) { t.hex -= dt; if (rand() < dt * 6 && particles.length < 450) particles.push({ x: t.x + (rand() - .5) * 8, y: t.y - 4, vx: 0, vy: -8, g: 0, life: .4, max: .4, color: 16, size: 1 }); continue; }
    if (t.hp < t.maxHp * .35 && rand() < dt * 2) smoke(t.x, t.y - 4);
    if (def.kind === 'mine') {
      /* gold mine: +1 coin every second (stops while hexed) */
      if (t.drop > 0) continue;
      t.gold = (t.gold || 0) + dt;
      if (t.gold >= 1) {
        t.gold -= 1; coins += 1; t.recoil = .12; coinPulse = .12;
        if (inView(t.x, t.y, 0)) floatText(t.x, t.y - 8, '+1', 6);
      }
      continue;
    }
    t.cd -= dt;
    if (t.cd > 0 || t.drop > 0) continue;
    range = towerRange(t);
    target = pickTarget(t, def, range);
    if (!target) { t.cd = .08; continue; }
    t.cd = def.cd * (1 - .08 * t.level) * (t.rage > 0 ? .5 : 1);
    t.recoil = .1;
    dmg = towerDmg(t);
    crit = rand() < .05 + .03 * t.level + (def.critB || 0);
    if (crit) dmg *= def.critM || 2;
    fire(t, def, target, dmg, range, crit);
  }
}
function fire(t, def, target, dmg, range, crit) {
  var i, e;
  SFX.fire(def.id);
  if (def.kind === 'proj') {
    projectiles.push({ kind: def.id, x: t.x, y: t.y - 4, target: target, tx: target.x, ty: target.y, speed: def.ps,
      dmg: dmg, splash: def.splash, air: def.air, life: 2.5, crit: crit, vx: 0, vy: -1, pierce: !!def.pierce });
    if (def.id === 'cannon') burst(t.x, t.y - 7, [17, 23], 3, 10);
  } else if (def.kind === 'mortar') {
    var flight = .9 + min(.6, hypot(target.x - t.x, target.y - t.y) / 120);
    projectiles.push({ kind: 'mortar', x: t.x, y: t.y - 4, sx: t.x, sy: t.y - 4, gx: t.x, gy: t.y, target: target, tx: target.x, ty: target.y,
      t: 0, dur: flight, dmg: dmg, splash: def.splash, air: false, crit: crit, life: 9 });
    burst(t.x, t.y - 6, [23, 17], 4, 12);
  } else if (def.kind === 'aoe') {
    rings.push({ x: t.x, y: t.y, r: 3, maxR: range, life: .45, max: .45, color: 22 });
    var slow = def.slow - .05 * t.level - (season === 1 ? .15 : 0); /* winter: deeper freeze */
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || (e.air && !def.air)) continue;
      if (hypot(e.x - t.x, e.y - t.y) <= range) hit(e, dmg, { slow: slow });
    }
    for (i = 0; i < 5; i++) particles.push({ x: t.x + (rand() - .5) * range * 1.2, y: t.y + (rand() - .5) * range * 1.2, vx: 0, vy: 6, g: 0, life: .5, max: .5, color: 18, size: 1 });
  } else if (def.kind === 'bolt') {
    /* straight bolt aimed slightly ahead of the target; pierces up to 3 */
    var lead = target.air ? 0 : .12, ax = target.x, ay = target.y;
    if (!target.air && routes[target.route]) { var ap = pathToXY(routes[target.route], target.d + target.speed * lead); ax = ap[0]; ay = ap[1]; }
    var bdx = ax - t.x, bdy = ay - (t.y - 4), bl = hypot(bdx, bdy) || 1;
    projectiles.push({ kind: 'xbow', x: t.x, y: t.y - 4, vx: bdx / bl, vy: bdy / bl, speed: 320, dist: range + 14, dmg: dmg,
      left: 3, mult: 1, hitList: [], crit: crit, life: 2 });
  } else if (def.kind === 'flame') {
    /* fire cone toward the target: hits every ground enemy inside it and sets it burning */
    var ang = M.atan2(target.y - t.y, target.x - t.x), da;
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || e.air || e.under || e.ph) continue;
      var fd = hypot(e.x - t.x, e.y - t.y);
      if (fd > range) continue;
      da = abs(((M.atan2(e.y - t.y, e.x - t.x) - ang + 9.4248) % 6.2832) - 3.1416);
      if (da > .8 && fd > 6) continue;
      hit(e, dmg, { crit: crit && e === target, pierce: true });
      e.burnT = 3; e.burnD = max(e.burnD || 0, dmg * 1.5);
    }
    for (i = 0; i < 4 && particles.length < 450; i++) {
      var sp2 = 30 + rand() * 30, a2 = ang + (rand() - .5) * 1;
      particles.push({ x: t.x + cos(ang) * 4, y: t.y - 3 + sin(ang) * 4, vx: cos(a2) * sp2, vy: sin(a2) * sp2, g: 0, life: .3, max: .3, color: pick([5, 7, 19, 6]), size: 1 });
    }
  } else if (def.kind === 'chain') {
    var last = t, used = 0, done = [], maxChains = def.chains + t.level, cur = target, mult = 1;
    while (cur && used < maxChains) {
      zap(last.x, last.y - (last === t ? 6 : 0), cur.x, cur.y, 22);
      hit(cur, dmg * mult, { crit: crit && used === 0 });
      done.push(cur); used++; mult *= .8; last = cur;
      var nb = null, nd = 32;
      for (i = 0; i < enemies.length; i++) {
        e = enemies[i];
        if (e.dead || done.indexOf(e) >= 0 || (e.air && !def.air)) continue;
        var dd = hypot(e.x - last.x, e.y - last.y);
        if (dd < nd) { nd = dd; nb = e; }
      }
      cur = nb;
    }
  }
}
function explode(p) {
  for (var j = 0; j < enemies.length; j++) {
    var e = enemies[j];
    if (e.dead || (e.air && !p.air)) continue;
    var d = hypot(e.x - p.tx, e.y - p.ty);
    if (d <= p.splash) hit(e, p.dmg * (d < p.splash * .4 ? 1 : .7), { crit: p.crit });
  }
  var mort = p.kind === 'mortar';
  ring(p.tx, p.ty, p.splash, mort ? 5 : 17);
  burst(p.tx, p.ty, mort ? [5, 6, 23, 1] : [17, 24, 23], mort ? 14 : 7, mort ? 40 : 24);
  if (mort) { shake = max(shake, 3); SFX.boom(); scorch(p.tx, p.ty); softBuzz(); }
}
function updateProjectiles(dt) {
  var i, p, dx, dy, d, step, k;
  for (i = 0; i < projectiles.length; i++) {
    p = projectiles[i];
    if (p.kind === 'xbow') {
      step = p.speed * dt;
      p.x += p.vx * step; p.y += p.vy * step; p.dist -= step;
      for (k = 0; k < enemies.length && p.left > 0; k++) {
        var be = enemies[k];
        if (be.dead || be.under || be.ph || p.hitList.indexOf(be) >= 0) continue;
        if (hypot(be.x - p.x, be.y - p.y) > 6) continue;
        p.hitList.push(be);
        hit(be, p.dmg * p.mult, { crit: p.crit && p.mult === 1 });
        p.left--; p.mult *= .75;
        if (p.hitList.length === 3) floatText(be.x, be.y - 10, 'x3!', 23);
      }
      if (p.left <= 0 || p.dist <= 0) p.life = 0;
      continue;
    }
    if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y; }
    if (p.kind === 'mortar') {
      p.t += dt;
      k = min(1, p.t / p.dur);
      p.gx = lerp(p.sx, p.tx, k); p.gy = lerp(p.sy + 4, p.ty, k);
      p.x = p.gx; p.y = lerp(p.sy, p.ty, k) - sin(k * M.PI) * (22 + p.dur * 14);
      if (k >= 1) { explode(p); p.life = 0; }
      continue;
    }
    dx = p.tx - p.x; dy = p.ty - p.y; d = hypot(dx, dy) || 1; step = p.speed * dt;
    if (d <= step + 1) {
      if (p.splash > 0) explode(p);
      else if (p.target && !p.target.dead) {
        hit(p.target, p.dmg, { crit: p.crit, pierce: p.pierce });
        if (p.kind === 'sniper' && p.crit) floatText(p.target.x, p.target.y - 12, 'HEADSHOT!', 7);
      }
      p.life = 0;
    } else {
      p.vx = dx / d; p.vy = dy / d;
      p.x += p.vx * step; p.y += p.vy * step; p.life -= dt;
      if (p.kind === 'cannon' && rand() < .4 && particles.length < 450) particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, g: 0, life: .18, max: .18, color: 17, size: 1 });
    }
  }
  projectiles = projectiles.filter(function (q) { return q.life > 0; });
}

/* ================= spells + orbs ================= */
/* Spells cost coins (no timers) and hit an area around the point you tap:
   LIGHTNING and RAGE 6 tiles, HEAL 10 tiles. Boss orbs give free casts. */
function spellPrice(i) { return freeSpells > 0 ? 0 : SPELLS[i].cost; }
function armSpell(i) {
  var s = SPELLS[i];
  if (!unlockedS[i]) { pushBanner(s.n + ' AT WAVE ' + s.unlock, 19); SFX.deny(); return; }
  if (spellSel === i) { spellSel = -1; SFX.tap(); return; }
  if (s.id === 'lightning' && nightOn) { pushBanner('NO LIGHTNING AT NIGHT', 3); SFX.deny(); return; }
  if (coins < spellPrice(i)) { pushBanner(s.n + ' NEEDS ' + s.cost, 19); coinFlash = .5; SFX.deny(); return; }
  spellSel = i; selTower = null;
  pushBanner('TAP MAP TO CAST ' + s.n, s.color);
  SFX.tap();
}
function castSpellAt(i, wx, wy) {
  var s = SPELLS[i], k, e, t, list = [], price = spellPrice(i), keepIn;
  if (gameState !== 'play' || !unlockedS[i]) return false;
  if (s.id === 'lightning' && nightOn) { pushBanner('NO LIGHTNING AT NIGHT', 3); SFX.deny(); spellSel = -1; return false; }
  if (coins < price) { pushBanner(s.n + ' NEEDS ' + s.cost, 19); coinFlash = .5; SFX.deny(); spellSel = -1; return false; }
  if (s.id === 'lightning') {
    for (k = 0; k < enemies.length; k++) { e = enemies[k]; if (!e.dead && hypot(e.x - wx, e.y - wy) <= s.rad) list.push(e); }
    if (!list.length) { floatText(wx, wy, 'NO ENEMIES HERE', 3); SFX.deny(); return false; }
    /* 5 bolts hit the ground one after another inside the circle */
    /* rain: 7 bolts at 1.5x power */
    var nb = season === 2 ? 7 : BOLT_COUNT, pw = season === 2 ? 1.5 : 1;
    for (k = 0; k < nb; k++) bolts.push({ t: k * .24, x: wx, y: wy, r: s.rad, pw: pw });
    zones.push({ x: wx, y: wy, r: s.rad, c: 22, life: nb * .24 + .3, max: nb * .24 + .3 });
  } else if (s.id === 'heal') {
    var inRad = 0;
    for (k = 0; k < towers.length; k++) {
      t = towers[k];
      if (hypot(t.x - wx, t.y - wy) > s.rad) continue;
      inRad++;
      if (t.hp < t.maxHp) list.push(t);
    }
    keepIn = hypot(basePos[0] - wx, basePos[1] - wy) <= s.rad && lives < maxLives;
    if (!inRad && !keepIn) { floatText(wx, wy, 'NO TOWERS HERE', 3); SFX.deny(); return false; }
    for (k = 0; k < list.length; k++) {
      t = list[k]; t.hp = t.maxHp; t.warned = false;
      ring(t.x, t.y, 9, 14); burst(t.x, t.y, [13, 14, 8], 6, 18); floatText(t.x, t.y - 10, 'FULL', 14);
    }
    if (keepIn) { lives = min(maxLives, lives + 3); livesPulse = .8; floatText(basePos[0], basePos[1] - 18, '+3 LIVES', 14); }
    /* the healing circle stays for 12 seconds and keeps mending towers inside */
    zones.push({ x: wx, y: wy, r: s.rad, c: 14, life: SPELL_TIME, max: SPELL_TIME, heal: true });
    greenFlash = .35; SFX.heal(); haptic(30);
  } else {
    for (k = 0; k < towers.length; k++) { t = towers[k]; if (hypot(t.x - wx, t.y - wy) <= s.rad) list.push(t); }
    if (!list.length) { floatText(wx, wy, 'NO TOWERS HERE', 3); SFX.deny(); return false; }
    for (k = 0; k < list.length; k++) { t = list[k]; t.rage = SPELL_TIME; t.cd = min(t.cd, .1); ring(t.x, t.y, 10, 19); }
    zones.push({ x: wx, y: wy, r: s.rad, c: 19, life: SPELL_TIME, max: SPELL_TIME });
    shake = max(shake, 4); SFX.rage(); haptic(40);
  }
  rings.push({ x: wx, y: wy, r: 4, maxR: s.rad, life: .5, max: .5, color: s.color });
  if (price === 0) { freeSpells--; floatText(wx, wy - 12, 'FREE!', 16); }
  else { coins -= price; floatText(wx, wy - 12, '-' + price, 3); }
  spellSel = -1; stats.spells++;
  pushBanner(s.n + '!', s.color);
  return true;
}
/* lightning: each bolt picks an enemy inside the circle (or open ground)
   and blasts everything within 1.6 tiles of where it lands */
var BOLT_COUNT = 5, BOLT_R = 16, SPELL_TIME = 12, bolts = [];
function updateBolts(dt) {
  var i;
  for (i = 0; i < bolts.length; i++) { bolts[i].t -= dt; if (bolts[i].t <= 0) { bolts[i].done = true; strikeBolt(bolts[i]); } }
  if (bolts.length) bolts = bolts.filter(function (b) { return !b.done; });
}
function strikeBolt(b) {
  var cand = [], k, e, x, y, a, rr;
  for (k = 0; k < enemies.length; k++) { e = enemies[k]; if (!e.dead && !e.under && !e.ph && hypot(e.x - b.x, e.y - b.y) <= b.r) cand.push(e); }
  if (cand.length) { e = pick(cand); x = e.x + (rand() - .5) * 4; y = e.y + (rand() - .5) * 4; }
  else { a = rand() * 6.283; rr = M.sqrt(rand()) * b.r * .8; x = b.x + cos(a) * rr; y = b.y + sin(a) * rr; }
  zap(x + (rand() - .5) * 16, y - 70, x, y, 22, .35);
  burst(x, y, [22, 8, 21, 7], 12, 34);
  ring(x, y, BOLT_R, 22); ring(x, y, 6, 8);
  scorch(x, y);
  for (k = 0; k < enemies.length; k++) {
    e = enemies[k];
    if (e.dead || hypot(e.x - x, e.y - y) > BOLT_R) continue;
    e.stun = max(e.stun, e.def.boss ? .3 : 1);
    hit(e, max(25 + wave * 4, e.maxHp * (e.def.boss ? .1 : .4)) * (b.pw || 1), { pierce: true });
  }
  whiteFlash = max(whiteFlash, .22); shake = max(shake, 5); SFX.lightning(); haptic(60);
}
/* a lasting HEAL circle mends 8% of max HP per second for towers inside */
function healZone(z, dt) {
  var k, t;
  for (k = 0; k < towers.length; k++) {
    t = towers[k];
    if (t.hp >= t.maxHp || hypot(t.x - z.x, t.y - z.y) > z.r) continue;
    t.hp = min(t.maxHp, t.hp + t.maxHp * .08 * dt);
    if (t.hp > t.maxHp * .35) t.warned = false;
    if (rand() < dt * 4 && particles.length < 450) particles.push({ x: t.x + (rand() - .5) * 8, y: t.y - 2, vx: 0, vy: -10, g: 0, life: .4, max: .4, color: 14, size: 1 });
  }
}
function cardVisible(k) { var x = k * CARD_STEP - cardScroll; return x >= -2 && x <= W - CARD_STEP + 2; }
function spellReady(i) {
  spellGlow[i] = 1.2;
  if (!cardVisible(SPELL_CARD0 + i)) arrowPulse = 3;
  SFX.ready();
}
function updateOrbs(dt) {
  for (var i = 0; i < orbs.length; i++) {
    orbs[i].life -= dt; orbs[i].bob += dt * 5;
    /* an orb you didn't tap is not lost: it stores itself if there is room */
    if (orbs[i].life <= 0 && freeSpells < MAX_FREE) { collectOrb(i); i--; }
  }
  orbs = orbs.filter(function (o) { return o.life > 0; });
}
/* free spells from boss orbs are stored, up to 3 */
var MAX_FREE = 3;
function collectOrb(i) {
  var o = orbs[i], k;
  if (freeSpells >= MAX_FREE) {
    floatText(o.x, o.y - 10, 'FULL ' + MAX_FREE + '/' + MAX_FREE, 3); SFX.deny();
    pushBanner('USE A FREE SPELL FIRST', 3);
    return;
  }
  orbs.splice(i, 1);
  freeSpells = min(MAX_FREE, freeSpells + 1);
  for (k = 0; k < 3; k++) if (unlockedS[k]) spellGlow[k] = 1.2;
  if (!cardVisible(SPELL_CARD0)) arrowPulse = 3;
  floatText(o.x, o.y - 10, 'FREE SPELL', 16);
  pushBanner('FREE SPELL STORED ' + freeSpells + '/' + MAX_FREE, 16);
  ring(o.x, o.y, 16, 16); burst(o.x, o.y, [16, 15, 8], 18, 40);
  SFX.orb(); haptic(25);
}

/* ================= unlocks: towers, spells, zones, town halls ================= */
function checkUnlocks(nextWave, silent) {
  var i;
  for (i = 0; i < TOWER_TYPES.length; i++) if (!unlockedT[i] && nextWave >= TOWER_TYPES[i].unlock) {
    unlockedT[i] = true;
    if (!silent) queuePopup({ kind: 'tower', idx: i, head: 'NEW TOWER', title: TOWER_TYPES[i].n, text: TOWER_TYPES[i].d, icon: TOWER_TYPES[i].sprites[0], color: 6 });
  }
  for (i = 0; i < SPELLS.length; i++) if (!unlockedS[i] && nextWave >= SPELLS[i].unlock) {
    unlockedS[i] = true;
    if (!silent) queuePopup({ kind: 'spell', idx: i, head: 'NEW SPELL', title: SPELLS[i].n, text: SPELLS[i].d + ' TAP CARD THEN MAP.', icon: SPELLS[i].icon, color: SPELLS[i].color });
  }
  if (zonesUnlocked < 2 && nextWave >= ZONE2_WAVE) unlockZone(2, silent);
  if (zonesUnlocked < 3 && nextWave >= ZONE3_WAVE) unlockZone(3, silent);
}
function unlockZone(z, silent) {
  var fc = makeCanvas(WORLD_W, WORLD_H);
  fc.getContext('2d').drawImage(lockCanvas, 0, 0);
  zonesUnlocked = z;
  paintLocks();
  if (silent) return;
  lockFade = { c: fc, t: 1 };
  coins += 30;
  floatText(basePos[0], basePos[1] - 20, '+30', 6);
  pushBanner('ZONE ' + z + ' OPEN  +30', 15);
  spawnHall(z);
  SFX.unlock(); haptic(25);
}
function hallSpotOK(c, r, z, strict) {
  var dx, dy, i;
  for (dy = 0; dy < 2; dy++) for (dx = 0; dx < 2; dx++) {
    if (!inMap(c + dx, r + dy)) return false;
    i = cellAt(c + dx, r + dy);
    if (grid[i] !== G_EMPTY || zoneOf[i] > z || (strict && zoneOf[i] !== z)) return false;
  }
  if (strict) for (dy = -1; dy <= 2; dy++) for (dx = -1; dx <= 2; dx++) {
    if (inMap(c + dx, r + dy) && (grid[cellAt(c + dx, r + dy)] === G_ROAD || grid[cellAt(c + dx, r + dy)] === G_PLAN)) return false;
  }
  return true;
}
function spawnHall(z) {
  var spot = null, tries, c, r, dx, dy;
  for (tries = 0; tries < 900 && !spot; tries++) {
    c = floor(rand() * (COLS - 1)); r = floor(rand() * (ROWS - 1));
    if (hallSpotOK(c, r, z, tries < 600)) spot = [c, r];
  }
  if (!spot) return;
  for (dy = 0; dy < 2; dy++) for (dx = 0; dx < 2; dx++) grid[cellAt(spot[0] + dx, spot[1] + dy)] = G_HALL;
  var h = { x: spot[0] * TILE, y: spot[1] * TILE };
  halls.push(h);
  pushBanner('TOWN HALL: +3 EACH WAVE', 6);
  ring(h.x + 10, h.y + 10, 16, 6);
  burst(h.x + 10, h.y + 10, [6, 7, 8], 20, 36);
}

/* ================= update ================= */
function updateEffects(dt) {
  var i, p;
  for (i = 0; i < particles.length; i++) { p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt; }
  particles = particles.filter(function (q) { return q.life > 0; });
  for (i = 0; i < rings.length; i++) rings[i].life -= dt;
  rings = rings.filter(function (q) { return q.life > 0; });
  for (i = 0; i < beams.length; i++) beams[i].life -= dt;
  beams = beams.filter(function (q) { return q.life > 0; });
  for (i = 0; i < flashes.length; i++) flashes[i].life -= dt;
  flashes = flashes.filter(function (q) { return q.life > 0; });
  for (i = 0; i < zones.length; i++) { zones[i].life -= dt; if (zones[i].heal) healZone(zones[i], dt); }
  if (zones.length) zones = zones.filter(function (q) { return q.life > 0; });
}
function update(dt) {
  var i;
  if (!waveActive && nextWaveTimer > 0) {
    nextWaveTimer -= dt;
    if (nextWaveTimer <= 0) { nextWaveTimer = 0; startWave(false); }
  }
  if (waveActive) {
    if (queue.length) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        var nq = queue.shift();
        if (nq.dusk) nightFalls();
        if (nq.dawn) dawnBreaks();
        spawnEnemy(nq);
        spawnTimer = queue.length ? queue[0].wait : 0;
        if (queue.length && ENEMY_TYPES[queue[0].type].boss) { SFX.bossWarn(); pushBanner('BOSS INCOMING!', 19); }
      }
    }
    if (lives <= 5) SFX.heartbeat();
  }
  updateTowers(dt);
  updateEnemies(dt);
  updateProjectiles(dt);
  updateEShots(dt);
  updateBolts(dt);
  updateOrbs(dt);
  updateEffects(dt);
  updateBubbles(dt);
  if (waveActive && !queue.length && !enemies.length && gameState === 'play') waveCleared();
}
/* real-time UI animation (keeps running while paused) */
function tickUI(dt) {
  var i, f, t;
  updateCam(dt);
  if (seasonFade > 0) seasonFade = max(0, seasonFade - dt * .5);
  if (!(gest && gest.mode === 'scroll')) {
    cardScroll += (cardTarget - cardScroll) * min(1, dt * 14);
    if (abs(cardTarget - cardScroll) < .2) cardScroll = cardTarget;
  }
  tickBanner(dt);
  if (!popup && popupQ.length && gameState !== 'over') { popup = popupQ.shift(); popupT = 0; SFX.unlock(); haptic(20); }
  if (popup) popupT += dt;
  for (i = 0; i < flyers.length; i++) { f = flyers[i]; f.t += dt; if (f.t >= f.dur) { f.done = true; coinPulse = .15; } }
  if (flyers.length) flyers = flyers.filter(function (q) { return !q.done; });
  for (i = 0; i < texts.length; i++) { texts[i].off += dt * 12; texts[i].life -= dt; }
  if (texts.length) texts = texts.filter(function (q) { return q.life > 0; });
  for (i = 0; i < towers.length; i++) {
    t = towers[i];
    if (t.drop > 0) { t.drop -= dt; if (t.drop <= 0) { t.drop = 0; burst(t.x, t.y + 3, [24, 23, 12], 8, 22); shake = max(shake, 1.5); } }
  }
  if (shownCoins !== coins) {
    var dc = coins - shownCoins;
    shownCoins += abs(dc) < 2 ? dc : dc * min(1, dt * 12);
    if (abs(coins - shownCoins) < .5) shownCoins = coins;
  }
  coinPulse = max(0, coinPulse - dt); coinFlash = max(0, coinFlash - dt); livesPulse = max(0, livesPulse - dt); gemPulse = max(0, gemPulse - dt);
  whiteFlash = max(0, whiteFlash - dt * 1.6); greenFlash = max(0, greenFlash - dt * 1.4); redFlash = max(0, redFlash - dt * 1.5);
  for (i = 0; i < routes.length; i++) routes[i].pulse = max(0, routes[i].pulse - dt * 2);
  shake = max(0, shake - dt * 18);
  /* chime when you can afford a spell again */
  if (gameState === 'play') for (i = 0; i < 3; i++) {
    var aff = unlockedS[i] && coins >= spellPrice(i) && !(nightOn && SPELLS[i].id === 'lightning');
    if (aff && !spellAff[i] && realTime > spellChime[i]) { spellReady(i); spellChime[i] = realTime + 10; }
    spellAff[i] = aff;
  }
  sellArmed = max(0, sellArmed - dt); infoT = max(0, infoT - dt); cardPulseT = max(0, cardPulseT - dt); arrowPulse = max(0, arrowPulse - dt);
  for (i = 0; i < 3; i++) spellGlow[i] = max(0, spellGlow[i] - dt);
  if (lockFade) { lockFade.t -= dt * .9; if (lockFade.t <= 0) lockFade = null; }
  if (gameState === 'over') overT += dt;
  nightLvl += ((nightOn && gameState !== 'title' ? 1 : 0) - nightLvl) * min(1, dt * 1.5);
  if (selTower && towers.indexOf(selTower) < 0) selTower = null;
}
function startGame() {
  if (gameState !== 'title') return;
  gameState = 'play';
  perkOpen = false;
  coins = startCoins(); lives = startLives(); maxLives = lives + 10; shownCoins = coins;
  tweenCam(basePos[0], basePos[1], 1, .9);
  SFX.unlock(); haptic(15);
  if (!meta.tut) { tutStep = 1; pushBanner('DRAG MAP  PINCH ZOOM', 8); pushBanner('TAP GRASS TO BUILD', 7); }
  else pushBanner('DEFEND THE KEEP!', 6);
  if (routes.length > 1) pushBanner('DOTS = FUTURE ROADS', 3);
}
/* play again: reset everything in place and roll a brand new map
   (no page reload, which is unreliable inside the Android WebView) */
function restart() {
  towers = []; enemies = []; projectiles = []; orbs = []; halls = []; towerAt = {}; eshots = []; zones = []; bolts = []; bubbles = [];
  season = 0; seasonFade = 0; treeTaps = {}; treeDone = {}; keepTaps = 0; keepGift = false;
particles = []; rings = []; texts = []; beams = []; flashes = []; flyers = [];
  unlockedT = [false, false, false, false, false, false, false, false, false]; unlockedS = [false, false, false];
  spellGlow = [0, 0, 0]; spellAff = [false, false, false]; spellChime = [0, 0, 0]; spellSel = -1; dragSpell = null; freeSpells = 0;
  waveActive = false; nextWaveTimer = 0; spawnTimer = 0; queue = []; waveTotal = 0; waveDone = 0; waveLeaks = 0;
  slowMo = 0; shake = 0; redFlash = 0; whiteFlash = 0; greenFlash = 0;
  selected = 0; selTower = null; sellArmed = 0; infoT = 0; dragBuild = null;
  popupQ = []; popup = null; popupT = 0; perkOpen = false; musicOpen = false; paused = false;
  bannerQ = []; bannerCur = null;
  stats = { kills: 0, bosses: 0, built: 0, gemsRun: 0, newBest: false, spells: 0, lost: 0 };
  wave = 0; zonesUnlocked = 1; overcharge = 0; scorchCount = 0; rubbleCount = 0;
  tutStep = 0; lockFade = null; firstAirShown = false; firstHurt = false; firstBomber = false; firstBalloon = false; seenTypes = {};
  nightOn = false; nightLvl = 0; cardScroll = 0; cardTarget = 0; cardPulseT = 0; arrowPulse = 0;
  tapTrack.t = null; tapTrack.n = 0; gest = null; pinch = null; ptrs = {};
  seed = (M.random() * 2147483646 + 1) | 0;
  buildMap(); paintMap(); paintLocks();
  coins = startCoins(); lives = startLives(); maxLives = lives + 10; shownCoins = coins;
  checkUnlocks(1, true);
  camTween = null; camVX = camVY = 0; zoomIdx = 0; zoom = ZOOMS[0]; clampCam();
  overT = 0; gameState = 'title';
  startGame();
}

/* ================= music bridge + browser fallback ================= */
window.__music = window.__music || { playing: false, muted: false, name: '', volume: 70 };
window.onMusicState = function (playing, muted, name, volume) {
  window.__music.playing = !!playing;
  window.__music.muted = !!muted;
  window.__music.name = name || '';
  if (typeof volume === 'number') window.__music.volume = volume;
};
var music = window.__music;
if (typeof music.volume !== 'number') music.volume = 70;
var audioEl = null, fileInput = null;
function cleanName(n) { return String(n || '').replace(/^.*[\\\/]/, '').replace(/\.[^.]+$/, ''); }
function truncate(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) : s; }
function syncFallbackMusic() {
  if (!audioEl) return;
  music.playing = !!(audioEl.src && !audioEl.paused && !audioEl.ended);
  music.muted = !!audioEl.muted;
  music.volume = Math.round(audioEl.volume * 100);
  music.name = audioEl.getAttribute('data-name') || '';
}
function ensureAudioFallback() {
  if (audioEl || nativeCall('hasMusicApi')) return;
  audioEl = new Audio();
  audioEl.loop = true;
  audioEl.volume = (music.volume || 70) / 100;
  audioEl.addEventListener('play', syncFallbackMusic);
  audioEl.addEventListener('pause', syncFallbackMusic);
  audioEl.addEventListener('volumechange', syncFallbackMusic);
  fileInput = doc.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'audio/*';
  fileInput.style.display = 'none';
  fileInput.addEventListener('change', function () {
    var f = fileInput.files && fileInput.files[0];
    if (!f) return;
    if (audioEl.src) URL.revokeObjectURL(audioEl.src);
    audioEl.src = URL.createObjectURL(f);
    audioEl.setAttribute('data-name', f.name);
    music.name = f.name;
    audioEl.play().catch(function () {});
  });
  doc.body.appendChild(fileInput);
}
function pickMusic() {
  if (nativeCall('pickMusic') !== null) return;
  ensureAudioFallback();
  if (fileInput) { fileInput.value = ''; fileInput.click(); }
}
function toggleMusic() {
  if (nativeCall('toggleMusic') !== null) return;
  ensureAudioFallback();
  if (!audioEl || !audioEl.src) { pickMusic(); return; }
  if (audioEl.paused) audioEl.play().catch(function () {}); else audioEl.pause();
}
function toggleMute() {
  if (nativeCall('toggleMute') !== null) return;
  ensureAudioFallback();
  if (audioEl) { audioEl.muted = !audioEl.muted; syncFallbackMusic(); }
  else music.muted = !music.muted;
}
function changeVolume(delta) {
  var v = max(0, min(100, (music.volume || 0) + delta));
  music.volume = v;
  if (nativeCall('setVolume', v) !== null) return;
  ensureAudioFallback();
  if (audioEl) { audioEl.volume = v / 100; syncFallbackMusic(); }
}
function clearMusic() {
  if (nativeCall('clearMusic') !== null) return;
  ensureAudioFallback();
  if (audioEl) {
    audioEl.pause();
    if (audioEl.src) URL.revokeObjectURL(audioEl.src);
    audioEl.removeAttribute('src');
    audioEl.removeAttribute('data-name');
  }
  music.playing = false; music.name = '';
}
function refreshMusic() {
  if (nativeCall('getMusicState') !== null) return;
  syncFallbackMusic();
}
var MP = { x: 6, y: 40, w: 88, h: 104 };
var MB = {
  pick:  { x: 12, y: 76, w: 76, h: 11 },
  play:  { x: 12, y: 91, w: 36, h: 11 },
  mute:  { x: 52, y: 91, w: 36, h: 11 },
  volDn: { x: 12, y: 106, w: 20, h: 11 },
  volUp: { x: 68, y: 106, w: 20, h: 11 },
  clear: { x: 12, y: 121, w: 36, h: 10 },
  close: { x: 52, y: 121, w: 36, h: 10 }
};
function panelButton(b, label, color) {
  fill(screen, b.x, b.y, b.w, b.h, 1);
  fill(screen, b.x, b.y, b.w, 1, 3);
  fill(screen, b.x, b.y + b.h - 1, b.w, 1, 3);
  text(label, b.x + b.w / 2, b.y + 3, color);
}
function drawMusicPanel() {
  screen.globalAlpha = .78; fill(screen, 0, 0, W, H, 1); screen.globalAlpha = 1;
  fill(screen, MP.x, MP.y, MP.w, MP.h, 2);
  fill(screen, MP.x, MP.y, MP.w, 1, 7);
  fill(screen, MP.x, MP.y + MP.h - 1, MP.w, 1, 3);
  textS('MUSIC', 50, MP.y + 6, 7, 2);
  text(truncate(music.name ? cleanName(music.name) : 'NO TRACK', 18), 50, MP.y + 20, 8);
  text(music.muted ? 'MUTED' : music.playing ? 'PLAYING' : 'PAUSED', 50, MP.y + 27, music.playing && !music.muted ? 13 : 3);
  panelButton(MB.pick, 'PICK TRACK', 7);
  panelButton(MB.play, music.playing ? 'PAUSE' : 'PLAY', 8);
  panelButton(MB.mute, music.muted ? 'UNMUTE' : 'MUTE', music.muted ? 3 : 8);
  panelButton(MB.volDn, 'VOL-', 8);
  panelButton(MB.volUp, 'VOL+', 8);
  fill(screen, 36, 108, 28, 7, 1);
  fill(screen, 37, 109, 26 * (music.volume || 0) / 100, 5, 13);
  panelButton(MB.clear, 'CLEAR', 3);
  panelButton(MB.close, 'CLOSE', 8);
  text('TRACK LOOPS', 50, MP.y + 94, 3);
}
function handleMusicClick(x, y) {
  if (!inRect(MP, x, y)) { musicOpen = false; return; }
  if (inRect(MB.pick, x, y)) pickMusic();
  else if (inRect(MB.play, x, y)) toggleMusic();
  else if (inRect(MB.mute, x, y)) toggleMute();
  else if (inRect(MB.volDn, x, y)) changeVolume(-10);
  else if (inRect(MB.volUp, x, y)) changeVolume(10);
  else if (inRect(MB.clear, x, y)) clearMusic();
  else if (inRect(MB.close, x, y)) musicOpen = false;
  else if (x >= 36 && x <= 64 && y >= 108 && y <= 115) {
    var v = max(0, min(100, (x - 37) / 26 * 100));
    music.volume = v;
    if (nativeCall('setVolume', v | 0) === null) { ensureAudioFallback(); if (audioEl) audioEl.volume = v / 100; }
  }
}

/* ================= render: world layer ================= */
function drawPortal(rt) {
  var g = screen, cx = rt.ent[0] * TILE + 5, cy = rt.ent[1] * TILE + 5, k, side = rt.side;
  var vert = side === 'L' || side === 'R';
  var ex = side === 'L' ? 0 : side === 'R' ? WORLD_W : cx;
  var ey = side === 'T' ? 0 : side === 'B' ? WORLD_H : cy;
  var pulse = .5 + .5 * sin(realTime * 4) + rt.pulse;
  for (k = 3; k >= 0; k--) {
    g.globalAlpha = clamp(.16 + .08 * pulse, 0, 1);
    var w = vert ? 4 + k * 3 : 14 + k * 4, h = vert ? 14 + k * 4 : 4 + k * 3;
    fill(g, ex - w / 2, ey - h / 2, w, h, k ? 16 : 15);
  }
  g.globalAlpha = 1;
  if (vert) { fill(g, ex - 2, cy - 9, 4, 3, 23); fill(g, ex - 2, cy + 6, 4, 3, 23); }
  else { fill(g, cx - 9, ey - 2, 3, 4, 23); fill(g, cx + 6, ey - 2, 3, 4, 23); }
}
function drawRouteHint() {
  var g = screen, off = (realTime * 26) % 34, d, p, j;
  g.globalAlpha = .5;
  for (j = 0; j < routes.length; j++) if (routes[j].open) for (d = off; d < routes[j].len; d += 34) { p = pathToXY(routes[j], d); if (inView(p[0], p[1], 4)) fill(g, p[0] - 1, p[1] - 1, 2, 2, 8); }
  g.globalAlpha = 1;
}
function drawZones() {
  var g = screen, i, z;
  for (i = 0; i < zones.length; i++) {
    z = zones[i];
    g.globalAlpha = (.07 + .04 * sin(realTime * 8)) * min(1, z.life);
    disc(g, z.x, z.y, z.r, z.c);
    g.globalAlpha = .45 * min(1, z.life); circle(g, z.x, z.y, z.r, z.c);
  }
  g.globalAlpha = 1;
}
function drawBuildHints() {
  if (spellSel >= 0 || dragSpell) return;
  if (!(dragBuild || (selected >= 0 && !selTower && !waveActive && gameState === 'play'))) return;
  var g = screen, c, r;
  var c0 = max(0, floor(camX / TILE)), c1 = min(COLS - 1, floor((camX + W / zoom) / TILE));
  var r0 = max(0, floor(camY / TILE)), r1 = min(ROWS - 1, floor((camY + MAP_H / zoom) / TILE));
  g.globalAlpha = .55; g.fillStyle = PAL[14];
  for (r = r0; r <= r1; r++) for (c = c0; c <= c1; c++) if (canPlace(c, r)) g.fillRect(c * TILE + 4, r * TILE + 4, 2, 2);
  g.globalAlpha = 1;
}
function drawHalls() {
  var g = screen;
  for (var i = 0; i < halls.length; i++) {
    var h = halls[i];
    g.globalAlpha = .3; fill(g, h.x + 2, h.y + 17, 16, 3, 1); g.globalAlpha = 1;
    drawSprite(g, hallSprite, h.x, h.y - 1, 20);
    coinIcon(h.x + 8, h.y - 8 + sin(realTime * 3 + i) * 1.5);
  }
}
function drawKeep() {
  var g = screen, x = basePos[0], y = basePos[1];
  g.globalAlpha = .3; fill(g, x - 9, y + 6, 18, 3, 1); g.globalAlpha = 1;
  drawSprite(g, keepSprite, x - 10, y - 13, 20);
  fill(g, x, y - 20, 1, 8, 1);
  var wv = sin(realTime * 6) > 0 ? 1 : 0;
  fill(g, x + 1, y - 20 + wv, 5, 3, 19);
  fill(g, x + 1, y - 20 + wv, 5, 1, 20);
  if (redFlash > 0) { g.globalAlpha = min(1, redFlash); fill(g, x - 9, y - 12, 18, 18, 19); g.globalAlpha = 1; }
  if (lives <= 5 && rand() < .15) smoke(x + (rand() - .5) * 10, y - 8);
}
function drawRanges() {
  var g = screen;
  if (!selTower) return;
  if (TOWER_TYPES[selTower.type].kind === 'mine') return;
  var r = towerRange(selTower), mr = TOWER_TYPES[selTower.type].minRange;
  g.globalAlpha = .12; disc(g, selTower.x, selTower.y, r, 8);
  g.globalAlpha = .7; circle(g, selTower.x, selTower.y, r, 8);
  if (mr) { g.globalAlpha = .5; circle(g, selTower.x, selTower.y, mr, 19); }
  g.globalAlpha = 1;
}
function drawTowers() {
  var g = screen, i, t, def, yoff, p, hr;
  for (i = 0; i < towers.length; i++) {
    t = towers[i]; def = TOWER_TYPES[t.type];
    if (!inView(t.x, t.y, 14)) continue;
    yoff = t.drop > 0 ? -pow(t.drop / .3, 2) * 16 : 0;
    g.globalAlpha = .28; fill(g, t.x - 4, t.y + 3, 8, 2, 1); g.globalAlpha = 1;
    drawSprite(g, def.sprites[t.level], t.x - 5, t.y - 6 + yoff + (t.recoil > 0 ? 1 : 0), 10);
    if (t.rage > 0) { g.globalAlpha = .18 + .12 * sin(realTime * 14 + i); fill(g, t.x - 5, t.y - 6, 10, 10, 19); g.globalAlpha = 1; }
    if (t.hex > 0) { g.globalAlpha = .3 + .15 * sin(realTime * 10 + i); fill(g, t.x - 5, t.y - 6, 10, 10, 16); g.globalAlpha = 1; }
    if (t.hp < t.maxHp * .35 && (realTime * 5 | 0) % 2) { g.globalAlpha = .35; fill(g, t.x - 5, t.y - 6, 10, 10, 19); g.globalAlpha = 1; }
    if (t.hurt > 0) { g.globalAlpha = min(1, t.hurt * 1.6); fill(g, t.x - 5, t.y - 6, 10, 10, 19); g.globalAlpha = 1; }
    for (p = 0; p < t.level; p++) fill(g, t.x - t.level + p * 2, t.y + 5, 1, 1, t.level === MAX_LEVEL ? 7 : 6);
    if (t.hp < t.maxHp) {
      hr = t.hp / t.maxHp;
      fill(g, t.x - 5, t.y - 9, 10, 2, 1);
      fill(g, t.x - 5, t.y - 9, 10 * hr, 2, hr > .5 ? 13 : hr > .25 ? 6 : 19);
    }
    if (t === selTower && (realTime * 4 | 0) % 2 === 0) {
      fill(g, t.x - 6, t.y - 7, 12, 1, 8); fill(g, t.x - 6, t.y + 5, 12, 1, 8);
      fill(g, t.x - 6, t.y - 7, 1, 13, 8); fill(g, t.x + 5, t.y - 7, 1, 13, 8);
    }
  }
}
function drawEnemies(airPass) {
  var g = screen, i, e, size, bob, ex, ey;
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (e.dead || e.air !== airPass || !inView(e.x, e.y, 16)) continue;
    size = e.size;
    bob = e.air ? sin(e.bob) * 2 : sin(e.bob) * .6;
    ex = e.x - size / 2; ey = e.y - size / 2 + bob - (e.air ? 5 : 1);
    if (e.under) {
      /* burrowed mole: just a moving dirt mound */
      fill(g, e.x - 4, e.y - 1, 8, 3, 3); fill(g, e.x - 3, e.y - 2, 6, 1, 24); fill(g, e.x - 1, e.y - 3, 2, 1, 23);
      continue;
    }
    g.globalAlpha = e.air ? .18 : .3;
    fill(g, e.x - size * .35, e.y + (e.air ? 4 : size * .35), size * .7, 2, 1);
    g.globalAlpha = 1;
    if (e.def.boss || e.elite) {
      g.globalAlpha = .35 + sin(realTime * 8) * .15;
      circle(g, e.x, ey + size / 2, size * .7, e.elite ? 6 : 19);
      g.globalAlpha = 1;
    }
    if (e.air && !e.def.balloon) {
      var flap = sin(e.bob * 2.5) * 2;
      fill(g, ex - 3, ey + size / 2 - 2 + flap, 3, 1, 22);
      fill(g, ex + size, ey + size / 2 - 2 - flap, 3, 1, 22);
    }
    if (e.def.balloon) {
      var bx = e.x, by = ey + 4;
      disc(g, bx, by, 6, 19);
      fill(g, bx - 1, by - 6, 2, 12, 20); fill(g, bx - 4, by - 2, 1, 4, 20); fill(g, bx + 3, by - 2, 1, 4, 20);
      fill(g, bx - 2, by - 4, 1, 1, 8);
      fill(g, bx - 3, by + 6, 1, 3, 1); fill(g, bx + 2, by + 6, 1, 3, 1);
      fill(g, bx - 3, by + 9, 6, 3, 3); fill(g, bx - 3, by + 9, 6, 1, 24);
      fill(g, bx - 1, by + 12, 2, 2, 1);
    } else {
      if (e.def.shadow) g.globalAlpha = .45 + .15 * sin(realTime * 5 + i);
      if (e.def.phase) g.globalAlpha = e.ph ? .18 + .08 * sin(realTime * 12 + i) : .8;
      drawSprite(g, e.def.sprite, ex, ey, size);
      g.globalAlpha = 1;
    }
    if (e.ph && e.def.stone) {
      g.globalAlpha = .75; fill(g, ex + 1, ey + 1, size - 2, size - 2, 23); g.globalAlpha = 1;
      fill(g, ex + 3, ey + 3, 1, 3, 11); fill(g, ex + 6, ey + 5, 2, 1, 11);
    }
    if (e.shieldT > 0 && !e.def.warden) {
      g.globalAlpha = .3 + .1 * sin(realTime * 9 + i); circle(g, e.x, ey + size / 2, size * .6, 22); g.globalAlpha = 1;
    }
    if (e.def.warden) {
      fill(g, e.x + 3, ey + 2, 3, 4, 22); fill(g, e.x + 4, ey + 3, 1, 2, 8);
      g.globalAlpha = .12; circle(g, e.x, e.y, 24, 22); g.globalAlpha = 1;
    } else if (e.def.thief) {
      fill(g, e.x + 3, ey + 4, 3, 3, 6); fill(g, e.x + 4, ey + 3, 1, 1, 24);
    } else if (e.def.noslow) {
      fill(g, ex + 1, ey - 1, 2, 2, 23); fill(g, ex + size - 3, ey - 1, 2, 2, 23);
    } else if (e.def.regen && e.hp < e.maxHp && (realTime * 3 + i | 0) % 2) {
      fill(g, e.x - 1, ey - 5, 3, 1, 14); fill(g, e.x, ey - 6, 1, 3, 14);
    }
    if (e.def.bomb) {
      fill(g, e.x - 2, ey - 3, 4, 4, 1); fill(g, e.x - 1, ey - 2, 1, 1, 23);
      fill(g, e.x + 1, ey - 5, 1, 2, 24);
      if ((realTime * (e.off ? 16 : 6) | 0) % 2) fill(g, e.x + 1, ey - 6, 1, 1, e.off ? 19 : 7);
    }
    if (e.def.healer) {
      fill(g, e.x + 4, ey + 1, 1, 9, 3);
      fill(g, e.x + 3, ey - 1, 3, 2, (realTime * 4 | 0) % 2 ? 14 : 13);
    } else if (e.type === SLINGER) {
      var sa = realTime * 14 + i;
      fill(g, e.x + 3 + cos(sa) * 2, ey + 1 + sin(sa) * 2, 1, 1, 23);
    } else if (e.def.hexer) {
      fill(g, e.x - 1, ey - 4 + sin(realTime * 5 + i), 2, 2, 16);
      fill(g, e.x, ey - 4 + sin(realTime * 5 + i), 1, 1, 18);
    } else if (e.def.split) {
      fill(g, e.x, ey + 2, 1, 6, 1); fill(g, e.x - 1, ey + 4, 1, 1, 1);
    } else if (e.def.goblin) {
      /* sack of gold + sparkle */
      fill(g, e.x + 2, ey + 1, 5, 5, 6); fill(g, e.x + 3, ey, 3, 1, 24); fill(g, e.x + 3, ey + 2, 1, 1, 7);
      if ((realTime * 6 + i | 0) % 3 === 0) fill(g, e.x - 4 + M.random() * 8, ey - 2 + M.random() * 4, 1, 1, 8);
    } else if (e.def.golem) {
      fill(g, e.x + 4, ey - 1, 4, 4, 23); fill(g, e.x + 5, ey, 1, 1, 11);
    } else if (e.def.quake) {
      fill(g, ex + 1, ey + size - 2, 4, 2, 24); fill(g, ex + size - 5, ey + size - 2, 4, 2, 24);
    }
    if (e.dark && !e.def.shadow) { g.globalAlpha = .5; fill(g, ex + 1, ey + 1, size - 2, size - 2, 1); g.globalAlpha = 1; }
    if (e.dark) { fill(g, e.x - 2, ey + 3, 1, 1, 16); fill(g, e.x + 1, ey + 3, 1, 1, 16); }
    if (e.enraged && (realTime * 6 | 0) % 2) { g.globalAlpha = .3; fill(g, ex + 1, ey + 1, size - 2, size - 2, 19); g.globalAlpha = 1; }
    if (e.flash > 0) { g.globalAlpha = .7; fill(g, ex + 1, ey + 1, size - 2, size - 2, 8); g.globalAlpha = 1; }
    else if (e.slowT > 0) { g.globalAlpha = .28; fill(g, ex + 1, ey + 1, size - 2, size - 2, 22); g.globalAlpha = 1; }
    if (e.hp < e.maxHp || e.def.boss) {
      var bw = max(8, size), ratio = clamp(e.hp / e.maxHp, 0, 1), by = ey - 3;
      fill(g, e.x - bw / 2, by, bw, 1, 1);
      fill(g, e.x - bw / 2, by, bw * ratio, 1, ratio > .5 ? 13 : ratio > .25 ? 6 : 19);
    }
  }
}
function drawProjectiles() {
  var g = screen, i, p;
  for (i = 0; i < projectiles.length; i++) {
    p = projectiles[i];
    if (p.kind === 'mortar') {
      g.globalAlpha = .3; fill(g, p.gx - 2, p.gy, 4, 2, 1); g.globalAlpha = 1;
      fill(g, p.x - 1, p.y - 1, 3, 3, 1); fill(g, p.x, p.y - 1, 1, 1, 23);
    } else if (p.kind === 'xbow') {
      fill(g, p.x - p.vx * 4, p.y - p.vy * 4, 1, 1, 24);
      fill(g, p.x - p.vx * 2, p.y - p.vy * 2, 1, 1, 17);
      fill(g, p.x, p.y, 1, 1, 8); fill(g, p.x + p.vx, p.y + p.vy, 1, 1, 18);
    } else if (p.kind === 'sniper') {
      g.globalAlpha = .5; fill(g, p.x - p.vx * 6, p.y - p.vy * 6, 1, 1, 8); fill(g, p.x - p.vx * 3, p.y - p.vy * 3, 1, 1, 8); g.globalAlpha = 1;
      fill(g, p.x - 1, p.y - 1, 2, 2, 7);
    } else if (p.kind === 'archer') {
      fill(g, p.x - p.vx * 3, p.y - p.vy * 3, 1, 1, 24);
      fill(g, p.x - p.vx * 1.5, p.y - p.vy * 1.5, 1, 1, 24);
      fill(g, p.x, p.y, 1, 1, 8);
    } else {
      fill(g, p.x - 1, p.y - 1, 2, 2, 1); fill(g, p.x - 1, p.y - 1, 1, 1, 17);
    }
  }
}
var nightCanvas = makeCanvas(WORLD_W, WORLD_H), nightCtx = nightCanvas.getContext('2d');
function nightLight(g, x, y, r) {
  var gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.55, 'rgba(0,0,0,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
/* night: darkness over the battlefield, light only around the keep, towers and blasts */
function drawNight() {
  if (nightLvl < .02) return;
  var g = nightCtx, i, t, e, ey;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, WORLD_W, WORLD_H);
  g.fillStyle = 'rgba(6,4,24,' + (min(.9, .72 + .04 * nightIdx(wave)) * nightLvl).toFixed(3) + ')';
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  g.globalCompositeOperation = 'destination-out';
  nightLight(g, basePos[0], basePos[1], 30 + sin(realTime * 3) * 1.5);
  for (i = 0; i < towers.length; i++) { t = towers[i]; nightLight(g, t.x, t.y, (t.rage > 0 ? 22 : 19) + t.level * 2); }
  for (i = 0; i < eshots.length; i++) nightLight(g, eshots[i].x, eshots[i].y, 8);
  for (i = 0; i < halls.length; i++) nightLight(g, halls[i].x + 10, halls[i].y + 10, 14);
  for (i = 0; i < projectiles.length; i++) nightLight(g, projectiles[i].x, projectiles[i].y, 7);
  for (i = 0; i < rings.length; i++) if (rings[i].life > rings[i].max * .4) nightLight(g, rings[i].x, rings[i].y, min(30, rings[i].maxR + 4));
  for (i = 0; i < orbs.length; i++) nightLight(g, orbs[i].x, orbs[i].y - 8, 12);
  g.globalCompositeOperation = 'source-over';
  screen.drawImage(nightCanvas, 0, 0);
  /* glowing eyes so you can still see what is coming */
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (e.dead || e.under || !inView(e.x, e.y, 10)) continue;
    ey = e.y - e.size / 2 + 3 - (e.air ? 5 : 1);
    if (e.def.shadow && (realTime * 3 + i | 0) % 3 === 0) continue;
    fill(screen, e.x - 2, ey, 1, 1, e.dark ? 16 : 19);
    fill(screen, e.x + 1, ey, 1, 1, e.dark ? 16 : 19);
  }
}
function drawEShots() {
  var g = screen, i, s;
  for (i = 0; i < eshots.length; i++) {
    s = eshots[i];
    if (s.bomb) { fill(g, s.x - 1, s.y - 1, 3, 3, 1); fill(g, s.x, s.y - 2, 1, 1, (realTime * 12 | 0) % 2 ? 7 : 5); }
    else if (s.hex) { fill(g, s.x - 1, s.y - 1, 3, 3, 15); fill(g, s.x, s.y, 1, 1, 18); }
    else if (s.boulder) {
      g.globalAlpha = .3; fill(g, lerp(s.sx, s.ex, min(1, s.t / s.dur)) - 2, lerp(s.sy, s.ey, min(1, s.t / s.dur)) + 1, 5, 2, 1); g.globalAlpha = 1;
      var bs = s.mult >= 1 ? 2 : s.mult >= .5 ? 1.5 : 1;
      disc(g, s.x, s.y, bs + 1, 24); disc(g, s.x, s.y, bs, 23); fill(g, s.x - 1, s.y - 1, 1, 1, 17);
    }
    else if (s.rock) { fill(g, s.x - 1, s.y - 1, 2, 2, 23); fill(g, s.x - 1, s.y - 1, 1, 1, 17); }
    else { fill(g, s.x - 1, s.y - 1, s.big ? 3 : 2, s.big ? 3 : 2, s.big ? 19 : 5); fill(g, s.x, s.y, 1, 1, 7); }
  }
}
function drawSpellGhost() {
  if (!dragSpell || dragSpell.y < MAP_Y || dragSpell.y >= MAP_B) return;
  var g = screen, s = SPELLS[dragSpell.s], w = screenToWorld(dragSpell.x, dragSpell.y), ok = coins >= spellPrice(dragSpell.s), c = ok ? s.color : 19;
  g.globalAlpha = .15; disc(g, w[0], w[1], s.rad, c);
  g.globalAlpha = .85; circle(g, w[0], w[1], s.rad, c);
  g.globalAlpha = .9; drawSprite(g, s.icon, w[0] - 5, w[1] - 5, 10);
  g.globalAlpha = 1;
}
function drawOrbs() {
  var g = screen;
  for (var i = 0; i < orbs.length; i++) {
    var o = orbs[i];
    if (o.life < 3 && (realTime * 8 | 0) % 2) continue;
    var y = o.y - 8 + sin(o.bob) * 2;
    g.globalAlpha = .25 + .15 * sin(realTime * 7); fill(g, o.x - 6, y - 6, 12, 12, 16); g.globalAlpha = 1;
    fill(g, o.x - 3, y - 2, 6, 4, 16); fill(g, o.x - 2, y - 3, 4, 6, 16);
    fill(g, o.x - 2, y - 2, 4, 4, 15); fill(g, o.x - 1, y - 2, 1, 1, 8);
  }
}
function drawEffects() {
  var g = screen, i, e, k;
  for (i = 0; i < particles.length; i++) { e = particles[i]; g.globalAlpha = clamp(e.life * 3, 0, 1); fill(g, e.x, e.y, e.size, e.size, e.color); }
  for (i = 0; i < rings.length; i++) { e = rings[i]; g.globalAlpha = clamp(e.life / e.max, 0, 1); circle(g, e.x, e.y, e.r + (e.maxR - e.r) * (1 - e.life / e.max), e.color); }
  for (i = 0; i < beams.length; i++) {
    e = beams[i];
    g.globalAlpha = clamp(e.life / e.max, 0, 1);
    g.beginPath(); g.moveTo(e.pts[0][0], e.pts[0][1]);
    for (k = 1; k < e.pts.length; k++) g.lineTo(e.pts[k][0], e.pts[k][1]);
    g.strokeStyle = PAL[e.color] || e.color; g.lineWidth = 1.4; g.stroke();
    g.strokeStyle = PAL[8]; g.lineWidth = .5; g.stroke();
  }
  for (i = 0; i < flashes.length; i++) { e = flashes[i]; g.globalAlpha = clamp(e.life / e.max, 0, 1) * .5; fill(g, e.x, e.y, e.w, e.h, e.color); }
  g.globalAlpha = 1;
}
function drawGhost() {
  if (!dragBuild || dragBuild.y < MAP_Y || dragBuild.y >= MAP_B) return;
  var g = screen, w = screenToWorld(dragBuild.x, dragBuild.y), c = floor(w[0] / TILE), r = floor(w[1] / TILE);
  if (!inMap(c, r)) return;
  var def = TOWER_TYPES[dragBuild.type], ok = canPlace(c, r) && coins >= def.cost, x = c * TILE + 5, y = r * TILE + 5, col = ok ? 14 : 19;
  if (def.range) {
    g.globalAlpha = .14; disc(g, x, y, def.range, ok ? 8 : 19);
    g.globalAlpha = .8; circle(g, x, y, def.range, ok ? 8 : 19);
  }
  g.globalAlpha = .9;
  fill(g, c * TILE, r * TILE, TILE, 1, col); fill(g, c * TILE, r * TILE + 9, TILE, 1, col);
  fill(g, c * TILE, r * TILE, 1, TILE, col); fill(g, c * TILE + 9, r * TILE, 1, TILE, col);
  g.globalAlpha = ok ? .85 : .45; drawSprite(g, def.sprites[0], x - 5, y - 6, 10);
  g.globalAlpha = 1;
}
function drawWorld() {
  var g = screen;
  fill(g, -3, -3, WORLD_W + 6, WORLD_H + 6, 2);
  g.drawImage(mapCanvas, 0, 0);
  if (zonesUnlocked < 3) g.drawImage(lockCanvas, 0, 0);
  if (lockFade) { g.globalAlpha = clamp(lockFade.t, 0, 1); g.drawImage(lockFade.c, 0, 0); g.globalAlpha = 1; }
  for (var i = 0; i < routes.length; i++) {
    var rt = routes[i];
    if (!rt.built) continue;
    if (!rt.open) g.globalAlpha = .5;
    drawPortal(rt);
    g.globalAlpha = 1;
    if (!rt.open) {
      /* digging front: dust and a blinking marker where the road ends */
      var fc = rt.cells[rt.built], fx = fc[0] * TILE + 5, fy = fc[1] * TILE + 5;
      if ((realTime * 3 | 0) % 2) { fill(g, fx - 3, fy - 3, 6, 6, 19); fill(g, fx - 2, fy - 2, 4, 4, 24); }
      if (rand() < .08) smoke(fx, fy);
    }
  }
  if (!waveActive && gameState !== 'over') drawRouteHint();
  drawBuildHints();
  drawZones();
  drawHalls();
  drawKeep();
  drawRanges();
  drawTowers();
  drawEnemies(false);
  drawEnemies(true);
  drawProjectiles();
  drawEShots();
  drawNight();
  drawOrbs();
  drawEffects();
  drawGhost();
  drawSpellGhost();
}

/* ================= render: screen layer ================= */
var ZB = { zin: { x: 89, y: MAP_Y + 3, w: 9, h: 9 }, zout: { x: 89, y: MAP_Y + 14, w: 9, h: 9 }, home: { x: 89, y: MAP_Y + 25, w: 9, h: 9 } };
function edgeFrame(c, w) { fill(screen, 0, MAP_Y, W, w, c); fill(screen, 0, MAP_B - w, W, w, c); fill(screen, 0, MAP_Y, w, MAP_H, c); fill(screen, W - w, MAP_Y, w, MAP_H, c); }
function mapBtn(b, ic, on) {
  var g = screen, rows = ICONS[ic];
  g.globalAlpha = .75; fill(g, b.x, b.y, b.w, b.h, 1); g.globalAlpha = 1;
  border(b, 3);
  icon(ic, b.x + ((b.w - rows[0].length) >> 1), b.y + ((b.h - rows.length) >> 1), on ? 7 : 3);
}
function drawInfoLine() {
  var s = null, d, t, col = 7;
  if (dragSpell || spellSel >= 0) {
    var si = dragSpell ? dragSpell.s : spellSel, sp = SPELLS[si], pr = spellPrice(si);
    s = (dragSpell ? 'DROP: ' : 'TAP MAP: ') + sp.n + ' ' + (pr ? pr : 'FREE'); col = sp.color;
  } else if (selTower) {
    t = selTower; d = TOWER_TYPES[t.type];
    s = d.n + ' LV' + (t.level + 1) + ' HP ' + max(0, ceil(t.hp)) + '/' + t.maxHp;
    if (t.hp < t.maxHp * .35) col = 19;
  } else if (dragBuild) { d = TOWER_TYPES[dragBuild.type]; s = d.n + ' ' + d.cost + ' ' + d.tag; }
  else if (infoT > 0 && selected >= 0) { d = TOWER_TYPES[selected]; s = d.n + ' ' + d.cost + ' ' + d.tag; }
  if (!s) return;
  var y = MAP_B - 10;
  screen.globalAlpha = .85; fill(screen, 0, y, W, 10, 1); screen.globalAlpha = 1;
  fill(screen, 0, y, W, 1, 3);
  text(s, 50, y + 3, col);
}
function drawBossBar() {
  var b = null, i, e;
  for (i = 0; i < enemies.length; i++) { e = enemies[i]; if (!e.dead && e.def.boss && (!b || e.hp > b.hp)) b = e; }
  if (!b) return;
  var g = screen, y = MAP_Y + 2, ratio = clamp(b.hp / b.maxHp, 0, 1);
  g.globalAlpha = .8; fill(g, 1, y - 1, 86, 7, 1); g.globalAlpha = 1;
  text(b.enraged ? 'RAGE' : 'BOSS', 10, y, b.enraged && (realTime * 6 | 0) % 2 ? 20 : 19);
  fill(g, 19, y, 66, 5, 2);
  fill(g, 19, y, 66 * ratio, 5, b.enraged ? 20 : 19);
  fill(g, 52, y, 1, 5, 1);
}
/* season weather drawn over the map: falling snow in winter, slanted rain
   with the odd far-off lightning flash in the rainy season */
function drawWeather() {
  if (gameState === 'title') return;
  var g = screen, k, x, y, fade = 1 - seasonFade;
  if (season === 1) {
    g.globalAlpha = .1 * fade; fill(g, 0, MAP_Y, W, MAP_H, 8);
    g.globalAlpha = .85 * fade;
    for (k = 0; k < 45; k++) {
      y = MAP_Y + ((k * 41.3 + realTime * (10 + k % 5 * 3)) % MAP_H);
      x = ((k * 23.7 + sin(realTime * 1.3 + k) * 4) % W + W) % W;
      fill(g, x, y, k % 4 ? 1 : 2, k % 4 ? 1 : 2, 8);
    }
  } else if (season === 2) {
    g.globalAlpha = .14 * fade; fill(g, 0, MAP_Y, W, MAP_H, 2);
    g.globalAlpha = .55 * fade;
    for (k = 0; k < 55; k++) {
      y = MAP_Y + ((k * 53.1 + realTime * (140 + k % 4 * 20)) % MAP_H);
      x = ((k * 29.3 - (y - MAP_Y) * .35) % W + W) % W;
      fill(g, x, y, 1, 3, 22);
    }
    /* distant thunder flash now and then */
    var ph = (realTime * .23) % 1;
    if (ph < .02) { g.globalAlpha = (.02 - ph) * 12 * fade; fill(g, 0, MAP_Y, W, MAP_H, 8); }
  }
  g.globalAlpha = 1;
  if (season > 0 && gameState === 'play') {
    var lbl = SEASONS[season] + (nightOn ? ' NIGHT' : '');
    g.globalAlpha = .7; fill(g, 0, MAP_B - 20, textW(lbl) + 4, 8, 1); g.globalAlpha = 1;
    textL(lbl, 2, MAP_B - 19, season === 1 ? 18 : 22);
  }
}
function drawMapOverlay() {
  var g = screen, i, z;
  g.save(); g.beginPath(); g.rect(0, MAP_Y, W, MAP_H); g.clip();
  for (z = 2; z <= 3; z++) {
    if (zonesUnlocked >= z || !zoneLabel[z]) continue;
    var lp = worldToScreen(zoneLabel[z][0], zoneLabel[z][1]);
    if (lp[0] < -30 || lp[0] > W + 30 || lp[1] < MAP_Y - 10 || lp[1] > MAP_B + 10) continue;
    var ls = 'WAVE ' + (z === 2 ? ZONE2_WAVE : ZONE3_WAVE), lw = textW(ls) + 9;
    g.globalAlpha = .85; fill(g, lp[0] - lw / 2, lp[1] - 4, lw, 9, 1); g.globalAlpha = 1;
    icon('lock', lp[0] - lw / 2 + 2, lp[1] - 2, 6);
    text(ls, lp[0] + 3, lp[1] - 2, 6);
  }
  for (i = 0; i < texts.length; i++) {
    var t = texts[i], tp = worldToScreen(t.x, t.y);
    g.globalAlpha = clamp(t.life * 2.5, 0, 1);
    textS(t.s, tp[0], tp[1] - 3 - t.off, t.c);
  }
  g.globalAlpha = 1;
  drawWeather();
  drawBubbles();
  if (gameState === 'play') {
    for (i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.dead || inView(e.x, e.y, -3)) continue;
      var q = worldToScreen(e.x, e.y), mx = clamp(q[0], 2, W - 5), my = clamp(q[1], MAP_Y + 2, MAP_B - 5), big = e.def.boss ? 1 : 0;
      fill(g, mx - 1, my - 1, 4 + big, 4 + big, 1);
      fill(g, mx, my, 2 + big, 2 + big, e.def.boss ? 19 : e.air ? 22 : 5);
    }
  }
  if (whiteFlash > 0) { g.globalAlpha = min(.8, whiteFlash); fill(g, 0, MAP_Y, W, MAP_H, 8); }
  if (greenFlash > 0) { g.globalAlpha = greenFlash * .45; fill(g, 0, MAP_Y, W, MAP_H, 14); }
  if (redFlash > 0) { g.globalAlpha = min(1, redFlash * .6); edgeFrame(19, 4); }
  if (spellSel >= 0) { g.globalAlpha = .35 + .2 * sin(realTime * 8); edgeFrame(SPELLS[spellSel].color, 2); }
  if (lives <= 5 && waveActive && gameState === 'play') { g.globalAlpha = .15 + .15 * sin(realTime * 6); edgeFrame(19, 3); }
  g.globalAlpha = 1;
  g.restore();
  if (gameState === 'play') {
    mapBtn(ZB.zin, 'plus', zoomIdx < ZOOMS.length - 1);
    mapBtn(ZB.zout, 'minus', zoomIdx > 0);
    mapBtn(ZB.home, 'home', true);
    drawBossBar();
    drawInfoLine();
  }
}
function drawHUD() {
  var g = screen, low = lives <= 5, blink = (realTime * 4 | 0) % 2;
  fill(g, 0, 0, W, HUD_H, 1); fill(g, 0, HUD_H - 1, W, 1, 3);
  icon('heart', 2, 3, low && blink ? 20 : 19);
  textL(lives, 9, 3, livesPulse > 0 || low ? 20 : 7);
  coinIcon(25, 3);
  textL(round(shownCoins), 32, 3, coinFlash > 0 ? 19 : coinPulse > 0 ? 8 : 7);
  textL('W' + wave, 58, 3, 18);
  gemIcon(78, 3);
  textL(meta.gems, 85, 3, gemPulse > 0 ? 8 : 13);
  if (waveActive && waveTotal) { fill(g, 0, HUD_H - 1, W, 1, 2); fill(g, 0, HUD_H - 1, W * clamp(waveDone / waveTotal, 0, 1), 1, 6); }
}
function drawCard(it, x, y, k) {
  var g = screen, isT = it.t >= 0, i = isT ? it.t : it.s;
  var locked = isT ? !unlockedT[i] : !unlockedS[i];
  var sel = isT ? selected === i && spellSel < 0 && !dragSpell : spellSel === i, yy = y - (sel ? 1 : 0), tint = isT ? TOWER_TYPES[i].pc : SPELLS[i].color;
  var nightOff = !isT && nightOn && SPELLS[i].id === 'lightning', afford = isT || (coins >= spellPrice(i) && !nightOff);
  fill(g, x, yy, CARD_W, CARD_H, locked ? 1 : 2);
  if (!locked) { g.globalAlpha = sel ? .3 : .16; fill(g, x, yy, CARD_W, CARD_H, tint); g.globalAlpha = 1; }
  var bc = sel ? 7 : locked ? 2 : 3;
  if (!isT && !locked && afford) bc = tint;
  if (!isT && (sel || spellGlow[i] > 0) && (realTime * 6 | 0) % 2) bc = 8;
  if (cardPulseIdx === k && cardPulseT > 0 && (realTime * 6 | 0) % 2) bc = 6;
  border({ x: x, y: yy, w: CARD_W, h: CARD_H }, bc);
  if (isT) {
    var def = TOWER_TYPES[i];
    if (locked) g.globalAlpha = .3;
    drawSprite(g, def.sprites[0], x + 4, yy + 1, 10);
    g.globalAlpha = 1;
    if (locked) { icon('lock', x + 13, yy + 2, 7); text('W' + def.unlock, x + 9, yy + 12, 3); }
    else {
      text(def.cost, x + 9, yy + 12, coins >= def.cost ? 7 : 19);
      if (def.air) fill(g, x + 2, yy + 2, 2, 2, 22);
    }
  } else {
    var sp = SPELLS[i];
    if (locked) g.globalAlpha = .3;
    drawSprite(g, sp.icon, x + 4, yy + 1, 10);
    g.globalAlpha = 1;
    if (locked) { icon('lock', x + 13, yy + 2, 7); text('W' + sp.unlock, x + 9, yy + 12, 3); }
    else {
      var pr = spellPrice(i);
      if (!afford) { g.globalAlpha = .45; fill(g, x + 1, yy + 1, CARD_W - 2, 10, 1); g.globalAlpha = 1; }
      if (nightOff) text('OFF', x + 9, yy + 12, 3);
      else text(pr ? pr : 'FREE', x + 9, yy + 12, !pr ? 16 : afford ? (spellGlow[i] > 0 ? 8 : 7) : 19);
      /* badge: how many free spells are stored */
      if (freeSpells > 0 && !nightOff) { disc(g, x + CARD_W - 4, yy + 3, 3, 16); text(freeSpells, x + CARD_W - 4, yy + 1, 8); }
    }
  }
}
function drawCards() {
  var g = screen, k, x;
  g.save(); g.beginPath(); g.rect(0, MAP_B, W, BAR_Y - MAP_B - 1); g.clip();
  for (k = 0; k < CARD_ITEMS.length; k++) {
    x = k * CARD_STEP + 1 - cardScroll;
    if (x < -CARD_STEP || x > W) continue;
    drawCard(CARD_ITEMS[k], x, CARD_Y, k);
  }
  g.restore();
  var trackX = 12, trackW = W - 24, thumbW = trackW * CARD_SLOTS / CARD_ITEMS.length;
  fill(g, trackX, 218, trackW, 1, 2);
  fill(g, trackX + (trackW - thumbW) * clamp(cardScroll / CARD_MAX, 0, 1), 218, thumbW, 1, 24);
  if (cardScroll > 1) icon('left', 4, 217, 24);
  if (cardScroll < CARD_MAX - 1) icon('right', 94, 217, arrowPulse > 0 && (realTime * 6 | 0) % 2 ? 6 : 24);
}
function panelBtn(x, y, w, bg, l1, l2, c2) {
  fill(screen, x, y, w, CARD_H, bg);
  border({ x: x, y: y, w: w, h: CARD_H }, 3);
  text(l1, x + w / 2, y + 3, 7);
  text(l2, x + w / 2, y + 10, c2);
}
function drawTowerPanel() {
  var g = screen, t = selTower, def = TOWER_TYPES[t.type], y = CARD_Y, maxed = t.level >= MAX_LEVEL || def.kind === 'mine', cost = upgradeCost(t), can = coins >= cost;
  var rc = repairCost(t), hr = clamp(t.hp / t.maxHp, 0, 1), canFix = rc > 0 && coins >= rc;
  fill(g, 0, MAP_B, W, BAR_Y - MAP_B - 1, 2); fill(g, 0, MAP_B, W, 1, 6);
  drawSprite(g, def.sprites[t.level], 3, y, 10);
  fill(g, 2, y + 11, 12, 2, 1); fill(g, 2, y + 11, 12 * hr, 2, hr > .5 ? 13 : hr > .25 ? 6 : 19);
  text('LV' + (t.level + 1), 8, y + 13, maxed ? 6 : 7);
  panelBtn(16, y, 21, maxed ? 1 : can ? 13 : 1, 'UP', maxed ? 'MAX' : cost, maxed ? 6 : can ? 8 : 19);
  if (!maxed && can && (realTime * 2 | 0) % 2) { g.globalAlpha = .2; fill(g, 16, y, 21, CARD_H, 8); g.globalAlpha = 1; }
  panelBtn(37, y, 21, canFix ? 13 : 1, 'FIX', rc > 0 ? rc : 'FULL', rc > 0 ? (canFix ? 8 : 19) : 3);
  if (rc > 0 && hr < .5 && (realTime * 4 | 0) % 2) { g.globalAlpha = .25; fill(g, 37, y, 21, CARD_H, 19); g.globalAlpha = 1; }
  panelBtn(58, y, 21, 1, def.kind === 'mine' ? 'GOLD' : 'AIM', def.kind === 'mine' ? '+1/S' : def.kind === 'aoe' ? 'AREA' : AIM[t.mode], def.kind === 'mine' ? 6 : 22);
  panelBtn(79, y, 21, sellArmed > 0 ? 19 : 1, sellArmed > 0 ? 'SURE?' : 'SELL', '+' + sellValue(t), 6);
}
function drawBar() {
  var g = screen, y = BAR_Y, ready = !waveActive && nextWaveTimer <= 0;
  fill(g, 0, y, W, BAR_H, 1); fill(g, 0, y, W, 1, 3);
  fill(g, 1, y + 2, 34, BAR_H - 3, waveActive ? 2 : ready ? 13 : 3);
  if (ready || (!waveActive && tutStep === 2)) { g.globalAlpha = .2 + .25 * sin(realTime * 6); fill(g, 1, y + 2, 34, BAR_H - 3, 8); g.globalAlpha = 1; }
  if (waveActive) {
    text('WAVE ' + wave, 18, y + 4, 7);
    fill(g, 4, y + 11, 28, 2, 1);
    fill(g, 4, y + 11, 28 * clamp(waveDone / max(1, waveTotal), 0, 1), 2, 6);
  } else if (nextWaveTimer > 0) {
    text('GO ' + ceil(nextWaveTimer), 18, y + 4, 8);
    text('+' + earlyBonus(), 18, y + 10, 7);
  } else text(wave === 0 ? 'START' : 'GO!', 18, y + 6, 8);
  fill(g, 35, y + 3, 1, BAR_H - 5, 2); fill(g, 51, y + 3, 1, BAR_H - 5, 2);
  fill(g, 67, y + 3, 1, BAR_H - 5, 2); fill(g, 83, y + 3, 1, BAR_H - 5, 2);
  icon('fast', 40, y + 3, speed > 1 ? 6 : 24);
  text('X' + speed, 44, y + 10, speed > 1 ? 7 : 24);
  icon(paused ? 'play' : 'pause', 57, y + 5, paused ? 6 : 17);
  icon('note', 74, y + 5, music.playing && !music.muted ? 14 : 17);
  icon('spk', 88, y + 5, meta.sfxOff ? 3 : 17);
  if (meta.sfxOff) icon('xs', 93, y + 6, 19);
  else { fill(g, 93, y + 6, 1, 1, 17); fill(g, 94, y + 7, 1, 2, 17); fill(g, 93, y + 9, 1, 1, 17); }
}
function drawBanner() {
  if (!bannerCur) return;
  var g = screen, b = bannerCur, age = b.max - b.life, w = min(99, textW(b.t) + 9);
  var slide = age < .15 ? (1 - age / .15) * 30 : 0, y = MAP_Y + 34;
  g.globalAlpha = clamp(b.life * 4, 0, 1);
  fill(g, 50 - w / 2 + slide, y, w, 11, 1);
  fill(g, 50 - w / 2 + slide, y, w, 1, b.c);
  fill(g, 50 - w / 2 + slide, y + 10, w, 1, b.c);
  text(b.t, 50 + slide, y + 3, b.c);
  g.globalAlpha = 1;
}
function drawFlyers() {
  for (var i = 0; i < flyers.length; i++) {
    var f = flyers[i];
    if (f.t < 0) continue;
    var k = clamp(f.t / f.dur, 0, 1), u = 1 - k;
    coinIcon(u * u * f.x0 + 2 * u * k * f.cx + k * k * HUD_COIN[0] - 2, u * u * f.y0 + 2 * u * k * f.cy + k * k * HUD_COIN[1] - 2);
  }
}
var TB = { play: { x: 20, y: 150, w: 60, h: 18 }, perks: { x: 26, y: 174, w: 48, h: 13 } };
function drawTitle() {
  var g = screen, p = (sin(realTime * 4) + 1) / 2, gs = meta.gems + ' GEMS';
  g.globalAlpha = .45; fill(g, 0, 0, W, H, 1); g.globalAlpha = 1;
  g.globalAlpha = .85; fill(g, 0, 22, W, 64, 1); g.globalAlpha = 1;
  fill(g, 0, 22, W, 1, 3); fill(g, 0, 85, W, 1, 3);
  textS('GRIMHOLD', 50, 29, 6, 2);
  text('TOWER DEFENSE', 50, 46, 24);
  text('A NEW MAP EVERY RUN', 50, 54, 17);
  text(meta.best > 0 ? 'BEST WAVE ' + meta.best : 'HOLD THE KEEP', 50, 66, 7);
  gemIcon(50 - textW(gs) / 2 - 7, 76);
  text(gs, 50, 76, 13);
  fill(g, TB.play.x, TB.play.y, TB.play.w, TB.play.h, 13);
  g.globalAlpha = .15 + .3 * p; fill(g, TB.play.x, TB.play.y, TB.play.w, TB.play.h, 8); g.globalAlpha = 1;
  border(TB.play, 14);
  textS('PLAY', 50, TB.play.y + 4, 8, 2);
  fill(g, TB.perks.x, TB.perks.y, TB.perks.w, TB.perks.h, 2); border(TB.perks, 3);
  text('PERKS', 50, TB.perks.y + 4, 7);
  text('DRAG MAP - PINCH ZOOM', 50, 200, 24);
  text('DRAG A CARD ONTO GRASS', 50, 208, 24);
}
function drawPause() {
  var g = screen;
  g.globalAlpha = .75; fill(g, 0, 0, W, H, 1); g.globalAlpha = 1;
  textS('PAUSED', 50, 84, 7, 2);
  text('WAVE ' + wave + '  BEST ' + meta.best, 50, 104, 17);
  text('TAP TO RESUME', 50, 124, (realTime * 2 | 0) % 2 ? 8 : 24);
}
var PS = { x: 4, y: 24, w: 92, h: 180 };
var PS_CLOSE = { x: 30, y: PS.y + PS.h - 18, w: 40, h: 13 };
function perkRow(i) { return { x: PS.x + 4, y: PS.y + 26 + i * 25, w: PS.w - 8, h: 22 }; }
function drawPerkShop() {
  var g = screen, i, k, gs = meta.gems + ' GEMS';
  g.globalAlpha = .82; fill(g, 0, 0, W, H, 1); g.globalAlpha = 1;
  fill(g, PS.x, PS.y, PS.w, PS.h, 2); border(PS, 7);
  textS('PERKS', 50, PS.y + 5, 6, 2);
  gemIcon(50 - textW(gs) / 2 - 7, PS.y + 17);
  text(gs, 50, PS.y + 17, 13);
  for (i = 0; i < PERKS.length; i++) {
    var pk = PERKS[i], b = perkRow(i), lv = perkLvl(pk.id), maxed = lv >= 5, cost = maxed ? 0 : pk.cost[lv], bx = b.x + b.w - 20;
    fill(g, b.x, b.y, b.w, b.h, 1);
    textL(pk.n, b.x + 3, b.y + 3, 7);
    textL(pk.d, b.x + 3, b.y + 12, 24);
    for (k = 0; k < 5; k++) fill(g, b.x + 44 + k * 4, b.y + 4, 3, 3, k < lv ? 6 : 3);
    fill(g, bx, b.y + 2, 18, b.h - 4, maxed ? 2 : meta.gems >= cost ? 13 : 3);
    if (maxed) text('MAX', bx + 9, b.y + 8, 7);
    else { text(cost, bx + 9, b.y + 5, 8); gemIcon(bx + 7, b.y + 12); }
  }
  fill(g, PS_CLOSE.x, PS_CLOSE.y, PS_CLOSE.w, PS_CLOSE.h, 1); border(PS_CLOSE, 3);
  text('CLOSE', 50, PS_CLOSE.y + 4, 8);
  text('PERKS LAST FOREVER', 50, PS.y + PS.h + 4, 24);
}
function drawPopup() {
  var g = screen, p = popup, y0 = 58, h = 108, i;
  g.globalAlpha = .8; fill(g, 0, 0, W, H, 1); g.globalAlpha = 1;
  var a = clamp(popupT * 5, 0, 1), top = y0 + (1 - a) * 20;
  g.globalAlpha = a;
  fill(g, 8, top, 84, h, 2);
  border({ x: 8, y: top, w: 84, h: h }, p.color);
  textS(p.head, 50, top + 6, p.color);
  if (p.icon) {
    g.globalAlpha = a * (.25 + .15 * sin(realTime * 5));
    fill(g, 36, top + 16, 28, 28, p.color);
    g.globalAlpha = a;
    drawSprite(g, p.icon, 40, top + 20, 20);
  }
  textS(p.title, 50, top + 48, 8, p.title.length <= 10 ? 2 : 1);
  var lines = wrap(p.text, 19);
  for (i = 0; i < lines.length; i++) text(lines[i], 50, top + 63 + i * 7, 17);
  if (popupT > .4) text('TAP TO CONTINUE', 50, top + h - 9, (realTime * 2 | 0) % 2 ? 8 : 3);
  g.globalAlpha = 1;
}
function drawGameOver() {
  var g = screen;
  g.globalAlpha = min(.86, overT * 2); fill(g, 0, 0, W, H, 1); g.globalAlpha = 1;
  if (overT < .3) return;
  textS('GAME OVER', 50, 48, 19, 2);
  text('YOU REACHED', 50, 70, 24);
  textS('WAVE ' + wave, 50, 79, 8, 2);
  if (stats.newBest) text('NEW BEST!', 50, 98, (realTime * 4 | 0) % 2 ? 6 : 7);
  else text('BEST ' + meta.best, 50, 98, 7);
  text('KILLS ' + stats.kills + '  BOSSES ' + stats.bosses, 50, 110, 17);
  var gs = '+' + stats.gemsRun + ' GEMS';
  gemIcon(50 - textW(gs) / 2 - 7, 122);
  text(gs, 50, 122, 13);
  if (overT > 1.2) text('TAP TO PLAY AGAIN', 50, 150, (realTime * 2 | 0) % 2 ? 8 : 24);
  text('NEW MAP EVERY RUN', 50, 160, 3);
}
function render() {
  var g = screen;
  g.setTransform(R, 0, 0, R, 0, 0);
  g.imageSmoothingEnabled = false;
  g.globalAlpha = 1;
  fill(g, 0, 0, W, H, 1);
  var sx = 0, sy = 0;
  if (shake > .3) { sx = (M.random() - .5) * shake * .7; sy = (M.random() - .5) * shake * .7; }
  g.save();
  g.beginPath(); g.rect(0, MAP_Y, W, MAP_H); g.clip();
  var s = R * zoom;
  g.setTransform(s, 0, 0, s, round((sx - camX * zoom) * R), round((MAP_Y + sy - camY * zoom) * R));
  g.imageSmoothingEnabled = false;
  drawWorld();
  g.restore();
  g.imageSmoothingEnabled = false;
  drawMapOverlay();
  if (gameState === 'title') {
    drawTitle();
    if (perkOpen) drawPerkShop();
    if (popup) drawPopup();
    drawBanner();
    return;
  }
  drawHUD();
  if (selTower) drawTowerPanel(); else drawCards();
  drawBar();
  drawFlyers();
  if (paused) drawPause();
  if (musicOpen) drawMusicPanel();
  if (perkOpen) drawPerkShop();
  if (gameState === 'over') drawGameOver();
  if (popup) drawPopup();
  drawBanner();
}

/* ================= input: tap, drag-pan, pinch-zoom, card swipe, drag-to-build ================= */
var ptrs = {}, gest = null, pinch = null;
function evtPos(e) {
  var r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) * W / (r.width || 1), (e.clientY - r.top) * H / (r.height || 1)];
}
function ptrCount() { return Object.keys(ptrs).length; }
function overlayOpen() { return gameState !== 'play' || !!popup || perkOpen || musicOpen || paused; }
function zoneAt(x, y) {
  if (overlayOpen()) return 'ui';
  if (y >= MAP_Y && y < MAP_B) return inRectPad(ZB.zin, x, y, 2) || inRectPad(ZB.zout, x, y, 2) || inRectPad(ZB.home, x, y, 2) ? 'ui' : 'map';
  if (y >= MAP_B && y < BAR_Y - 1 && !selTower) return 'cards';
  return 'ui';
}
function snapCards(dx) {
  var f = cardScroll / CARD_STEP, k = dx < -6 ? ceil(f) : dx > 6 ? floor(f) : round(f);
  cardTarget = clamp(k, 0, CARD_ITEMS.length - CARD_SLOTS) * CARD_STEP;
}
function finishDragBuild(db) {
  if (db.y < MAP_Y || db.y >= MAP_B) return;
  var w = screenToWorld(db.x, db.y), c = floor(w[0] / TILE), r = floor(w[1] / TILE);
  if (inMap(c, r)) tryBuild(db.type, c, r);
}
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault();
  audioUnlock();
  var p = evtPos(e);
  ptrs[e.pointerId] = p;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  var n = ptrCount();
  if (n === 1) {
    camVX = camVY = 0;
    var z = zoneAt(p[0], p[1]);
    if (z === 'map') finishTween();
    gest = { id: e.pointerId, x0: p[0], y0: p[1], x: p[0], y: p[1], lt: nowMs(), mode: null, zone: z, scroll0: cardScroll, vx: 0, vy: 0,
      card: z === 'cards' ? floor((p[0] + cardScroll) / CARD_STEP) : -1 };
  } else if (n === 2 && gest && gest.zone === 'map' && gest.mode !== 'build' && gest.mode !== 'cast') {
    var ids = Object.keys(ptrs), a = ptrs[ids[0]], b = ptrs[ids[1]];
    pinch = { d0: max(6, hypot(a[0] - b[0], a[1] - b[1])), z0: zoom, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
    gest.mode = 'dead';
  }
}, { passive: false });
cv.addEventListener('pointermove', function (e) {
  if (!ptrs[e.pointerId]) return;
  e.preventDefault();
  var p = evtPos(e), k;
  ptrs[e.pointerId] = p;
  if (pinch) {
    var ids = Object.keys(ptrs);
    if (ids.length < 2) return;
    var a = ptrs[ids[0]], b = ptrs[ids[1]], d = max(6, hypot(a[0] - b[0], a[1] - b[1])), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    camX -= (mx - pinch.mx) / zoom; camY -= (my - pinch.my) / zoom; clampCam();
    pinch.mx = mx; pinch.my = my;
    var want = pinch.z0 * d / pinch.d0, bi = 0;
    for (k = 1; k < ZOOMS.length; k++) if (abs(ZOOMS[k] - want) < abs(ZOOMS[bi] - want)) bi = k;
    setZoom(bi, mx, my);
    return;
  }
  if (!gest || gest.id !== e.pointerId) return;
  var dx = p[0] - gest.x0, dy = p[1] - gest.y0, t = nowMs();
  if (!gest.mode && hypot(dx, dy) > 3) {
    if (gest.zone === 'map') gest.mode = 'pan';
    else if (gest.zone === 'cards') {
      var it = CARD_ITEMS[gest.card], up = dy < -2 && abs(dy) > abs(dx) * .8;
      if (it && it.t >= 0 && unlockedT[it.t] && up) {
        gest.mode = 'build'; dragBuild = { type: it.t, x: p[0], y: p[1] }; selected = it.t; selTower = null; spellSel = -1;
      } else if (it && it.s >= 0 && unlockedS[it.s] && up) {
        gest.mode = 'cast'; dragSpell = { s: it.s, x: p[0], y: p[1] }; spellSel = -1; selTower = null;
      } else gest.mode = 'scroll';
    } else gest.mode = 'none';
  }
  if (gest.mode === 'pan') {
    var mx2 = (p[0] - gest.x) / zoom, my2 = (p[1] - gest.y) / zoom, dtm = max(.008, (t - gest.lt) / 1000);
    camX -= mx2; camY -= my2; clampCam();
    gest.vx = lerp(gest.vx, -mx2 / dtm, .5); gest.vy = lerp(gest.vy, -my2 / dtm, .5);
  } else if (gest.mode === 'scroll') cardScroll = clamp(gest.scroll0 - dx, -14, CARD_MAX + 14);
  else if (gest.mode === 'build') { dragBuild.x = p[0]; dragBuild.y = p[1]; }
  else if (gest.mode === 'cast') { dragSpell.x = p[0]; dragSpell.y = p[1]; }
  gest.x = p[0]; gest.y = p[1]; gest.lt = t;
}, { passive: false });
function endPointer(e, cancelled) {
  if (!ptrs[e.pointerId]) return;
  delete ptrs[e.pointerId];
  try { cv.releasePointerCapture(e.pointerId); } catch (er) {}
  if (pinch) {
    if (ptrCount() < 2) pinch = null;
    if (!ptrCount()) gest = null;
    return;
  }
  if (!gest || gest.id !== e.pointerId) return;
  var g = gest;
  gest = null;
  if (g.mode === 'build') { var db = dragBuild; dragBuild = null; if (!cancelled && db) finishDragBuild(db); return; }
  if (g.mode === 'cast') {
    var ds = dragSpell; dragSpell = null;
    if (!cancelled && ds && ds.y >= MAP_Y && ds.y < MAP_B) { var cw = screenToWorld(ds.x, ds.y); castSpellAt(ds.s, cw[0], cw[1]); }
    return;
  }
  if (g.mode === 'scroll') { snapCards(g.x - g.x0); return; }
  if (g.mode === 'pan') { if (nowMs() - g.lt < 90) { camVX = clamp(g.vx, -900, 900); camVY = clamp(g.vy, -900, 900); } return; }
  if (cancelled || g.mode) return;
  handleTap(g.x0, g.y0);
}
cv.addEventListener('pointerup', function (e) { e.preventDefault(); endPointer(e, false); }, { passive: false });
cv.addEventListener('pointercancel', function (e) { endPointer(e, true); });
cv.addEventListener('wheel', function (e) {
  e.preventDefault();
  var p = evtPos(e);
  if (gameState === 'play' && p[1] >= MAP_Y && p[1] < MAP_B) setZoom(zoomIdx + (e.deltaY < 0 ? 1 : -1), p[0], p[1]);
}, { passive: false });

function handleTap(x, y) {
  haptic(8);
  if (popup) { closePopup(); return; }
  if (gameState === 'title') {
    if (perkOpen) { perkTap(x, y); return; }
    if (inRectPad(TB.perks, x, y, 2)) { perkOpen = true; SFX.tap(); return; }
    if (inRectPad(TB.play, x, y, 3) || (y > MAP_Y && y < 140)) startGame();
    return;
  }
  if (gameState === 'over') { if (overT > 1.2) restart(); return; }
  if (perkOpen) { perkTap(x, y); return; }
  if (musicOpen) { handleMusicClick(x, y); return; }
  if (paused) { paused = false; pushBanner('GO!', 13); SFX.tap(); return; }
  if (y < HUD_H) { if (x >= 76) { perkOpen = true; SFX.tap(); } return; }
  if (y >= BAR_Y - 1) { barTap(x); return; }
  if (y >= MAP_B) { if (selTower) panelTap(x); else cardTap(x); return; }
  mapTap(x, y);
}
var tapTrack = { t: null, n: 0, time: 0 };
function mapTap(x, y) {
  var i;
  if (inRectPad(ZB.zin, x, y, 2)) { setZoom(zoomIdx + 1); SFX.tap(); return; }
  if (inRectPad(ZB.zout, x, y, 2)) { setZoom(zoomIdx - 1); SFX.tap(); return; }
  if (inRectPad(ZB.home, x, y, 2)) { tweenCam(basePos[0], basePos[1], zoomIdx, .45); SFX.tap(); return; }
  for (i = 0; i < orbs.length; i++) {
    var o = orbs[i], s = worldToScreen(o.x, o.y - 8);
    if (hypot(s[0] - x, s[1] - y) < max(8, 8 * zoom)) { collectOrb(i); return; }
  }
  var w = screenToWorld(x, y), c = floor(w[0] / TILE), r = floor(w[1] / TILE);
  if (spellSel >= 0) { castSpellAt(spellSel, w[0], w[1]); return; }
  if (!inMap(c, r)) { selTower = null; return; }
  var t = towerAt[cellAt(c, r)];
  if (t) {
    /* triple tap a tower = instant upgrade */
    var now = nowMs();
    if (tapTrack.t === t && now - tapTrack.time < 450) tapTrack.n++; else tapTrack.n = 1;
    tapTrack.t = t; tapTrack.time = now;
    if (tapTrack.n >= 3) { tapTrack.n = 0; selTower = t; sellArmed = 0; upgradeTower(t); return; }
    selTower = selTower === t ? null : t; sellArmed = 0; SFX.tap(); return;
  }
  if (!dragBuild && secretTap(c, r)) { selTower = null; return; }
  if (selTower) { selTower = null; return; }
  if (selected < 0) { if (canPlace(c, r)) pushBanner('PICK A TOWER CARD', 7); return; }
  tryBuild(selected, c, r);
}
function cardTap(x) {
  var k = floor((x + cardScroll) / CARD_STEP), it = CARD_ITEMS[k];
  if (!it) return;
  if (it.t >= 0) {
    var def = TOWER_TYPES[it.t];
    if (!unlockedT[it.t]) { pushBanner(def.n + ' AT WAVE ' + def.unlock, 19); SFX.deny(); return; }
    if (spellSel >= 0) { spellSel = -1; selected = it.t; }
    else selected = selected === it.t ? -1 : it.t;
    infoT = selected >= 0 ? 2.5 : 0;
    SFX.tap();
  } else armSpell(it.s);
}
function panelTap(x) {
  var t = selTower;
  if (!t) return;
  if (x < 16) { selTower = null; SFX.tap(); return; }
  if (x < 37) { sellArmed = 0; upgradeTower(t); return; }
  if (x < 58) { sellArmed = 0; repairTower(t); return; }
  if (x < 79) { if (TOWER_TYPES[t.type].kind !== 'aoe' && TOWER_TYPES[t.type].kind !== 'mine') { t.mode = (t.mode + 1) % AIM.length; SFX.tap(); } return; }
  if (sellArmed > 0) { sellArmed = 0; sellTower(t); }
  else { sellArmed = 2.5; SFX.tap(); }
}
function barTap(x) {
  if (x < 36) {
    if (waveActive) pushBanner('WAVE IN PROGRESS', 3);
    else startWave(true);
  } else if (x < 52) {
    speed = speed % 3 + 1; meta.speed = speed; storeSet('speedPref', speed);
    pushBanner('SPEED X' + speed, 6); SFX.tap();
  } else if (x < 68) { paused = !paused; SFX.tap(); }
  else if (x < 84) { musicOpen = true; refreshMusic(); SFX.tap(); }
  else {
    meta.sfxOff = meta.sfxOff ? 0 : 1; storeSet('sfxOff', meta.sfxOff);
    pushBanner(meta.sfxOff ? 'SOUND OFF' : 'SOUND ON', 7); SFX.tap();
  }
}
function perkTap(x, y) {
  if (inRect(PS_CLOSE, x, y) || !inRect(PS, x, y)) { perkOpen = false; SFX.tap(); return; }
  for (var i = 0; i < PERKS.length; i++) if (inRect(perkRow(i), x, y)) { buyPerk(i); return; }
}
function buyPerk(i) {
  var pk = PERKS[i], lv = perkLvl(pk.id), k;
  if (lv >= 5) { pushBanner(pk.n + ' MAXED', 7); return; }
  var cost = pk.cost[lv];
  if (meta.gems < cost) { pushBanner('NEED ' + cost + ' GEMS', 19); SFX.deny(); return; }
  meta.gems -= cost; saveGems();
  meta.perks[pk.id] = lv + 1; storeSet(pk.id, lv + 1);
  pushBanner(pk.n + ' LV' + (lv + 1) + '!', 6);
  SFX.upgrade(); haptic(15); gemPulse = .4;
  if (pk.id === 'perkHp') for (k = 0; k < towers.length; k++) { var r = towers[k].hp / towers[k].maxHp; towers[k].maxHp = towerMaxHp(towers[k]); towers[k].hp = round(towers[k].maxHp * r); }
}

/* ================= loop + boot ================= */
var lastT = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  var dt = lastT ? min(.05, max(0, (ts - lastT) / 1000)) : .016;
  lastT = ts;
  realTime += dt;
  try {
    tickUI(dt);
    if (gameState === 'play' && !paused && !popup && !perkOpen && !musicOpen) {
      var gdt = dt;
      if (slowMo > 0) { slowMo -= dt; gdt *= .35; }
      for (var s = 0; s < speed; s++) update(gdt);
    } else if (gameState === 'over') updateEffects(dt);
  } catch (err) { window.__lastErr = String((err && err.stack) || err); }
  try { render(); } catch (err2) { window.__lastErr = String((err2 && err2.stack) || err2); }
}
function resize() {
  var dpr = window.devicePixelRatio || 1, iw = window.innerWidth || W, ih = window.innerHeight || H;
  var sc = floor(min(iw / W, ih / H) * dpr) / dpr;
  if (!(sc > 0)) sc = min(iw / W, ih / H) || 1;
  cv.style.cssText = 'image-rendering:pixelated;display:block;margin:auto;width:' + (W * sc) + 'px;height:' + (H * sc) + 'px';
}
window.addEventListener('resize', function () { resize(); lastT = 0; });
doc.addEventListener('visibilitychange', function () { if (doc.hidden && gameState === 'play') paused = true; lastT = 0; });

/* Small local QA hook. Not linked from the UI. */
window.__grim = {
  state: function () {
    return { state: gameState, wave: wave, coins: coins, lives: lives, towers: towers.length, enemies: enemies.length,
      zoom: zoom, routes: routes.map(function (r) { return r.cells.length - 1; }).join(','), trees: trees.length, err: window.__lastErr || null };
  },
  coins: function (n) { coins += n | 0; },
  start: function () { if (gameState === 'title') startGame(); startWave(false); },
  tick: function (sec) { for (var i = 0; i < sec * 60; i++) update(1 / 60); }
};

loadMeta();
buildMap();
paintMap();
paintLocks();
coins = startCoins(); lives = startLives(); maxLives = lives + 10; shownCoins = coins;
speed = meta.speed;
checkUnlocks(1, true);
clampCam();
var daily = claimDailyGift();
if (daily) queuePopup({ kind: 'daily', head: 'DAILY GIFT', title: 'DAY ' + daily.day, text: '+' + daily.gems + ' GEMS! COME BACK TOMORROW FOR A BIGGER GIFT.', icon: gemSprite, color: 13 });
resize();
refreshMusic();
requestAnimationFrame(frame);

})();
