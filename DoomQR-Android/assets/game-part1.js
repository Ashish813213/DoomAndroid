/* GRIMHOLD - an expanded tower-defense built on the game decoded from siddubey.com/q.
   Zones, town halls, air/ground enemies, 14 towers, speed control and custom looping music. */
(function () {
'use strict';

var M = Math, cos = M.cos, sin = M.sin, hypot = M.hypot, min = M.min, max = M.max, floor = M.floor;
var doc = document;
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

var W = 100, H = 238, MAP_Y = 12, MAP_H = 150;
var CARD_TOP = 164, CARD_STEP_X = 20, CARD_STEP_Y = 19, CARD_W = 18, CARD_H = 17;
var UTIL_TOP = 222, UTIL_H = 13;

var cv = doc.createElement('canvas');
cv.width = W; cv.height = H;
doc.body.style.cssText = 'margin:0;background:#211';
doc.body.appendChild(cv);
var screen = cv.getContext('2d');

function makeCanvas(w, h) { var c = doc.createElement('canvas'); c.width = w; c.height = h; return c; }
function fill(g, x, y, w, h, c) { g.fillStyle = PAL[c] || c; g.fillRect(x | 0, y | 0, w, h); }
function drawSprite(g, img, x, y, size) { g.drawImage(img, 0, 0, 10, 10, x | 0, y | 0, size || 10, size || 10); }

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

/* ---------------- map ---------------- */
var seed = (M.random() * 2147483646 + 1) | 0;
function rand() { seed = (16807 * seed) % 2147483647; return seed / 2147483647; }

var path = [], v = 2 + (5 * rand() | 0), T = -1;
var grid = [];
for (var gi = 0; gi < 150; gi++) grid[gi] = 0;
function pathStep(dx, dy) { v += dx; T += dy; path.push([v, T]); grid[10 * T + v] = 1; }
path.push([v, T]);
while (T < 14) {
  var k = 3;
  while (k-- && T < 14) pathStep(0, 1);
  k = 2 + ((v - 2 + 3 + 5 * rand()) % 6 | 0);
  while (T < 14 && v !== k) pathStep(k > v ? 1 : -1, 0);
}
for (var g2 = 0; g2 < 150; g2++) {
  var gcol = g2 % 10;
  if (gcol < 2 || gcol > 7) continue; /* keep left/right wings clear for expansion */
  if (!grid[g2] && rand() > .09) grid[g2] = 2;
}
grid[10 * T + v] = 3;

function pathToXY(d) {
  var i = min(d / 10 | 0, path.length - 2), f = d / 10 - i, a = path[i], b = path[i + 1] || a;
  return [10 * (a[0] + (b[0] - a[0]) * f) + 5, 10 * (a[1] + (b[1] - a[1]) * f) + 17];
}
var basePos = pathToXY(10 * (path.length - 1));

var treeSprite = sprite(7, [4, 5, 6, 3]);
var baseSprite = sprite(4, [19, 20, 23, 24]);
var mapCanvas = makeCanvas(100, 150);
var mapCtx = mapCanvas.getContext('2d');
fill(mapCtx, 0, 0, 100, 150, 10);
for (var sp = 2000; sp--;) fill(mapCtx, 100 * rand(), 150 * rand(), 1, 1, 9);
for (var pass = 0; pass < 2; pass++) {
  for (var pi = 0; pi < path.length; pi++) {
    var p = path[pi], q = path[pi + 1] || p;
    fill(mapCtx, 10 * min(p[0], q[0]) + pass, 10 * min(p[1], q[1]) + pass,
      (p[0] - q[0]) * (p[0] - q[0]) * 10 + 10 - 2 * pass,
      (p[1] - q[1]) * (p[1] - q[1]) * 10 + 10 - 2 * pass, pass ? 12 : 24);
  }
}
for (var mi = 0; mi < 150; mi++) {
  if (grid[mi] > 1) drawSprite(mapCtx, grid[mi] > 2 ? baseSprite : treeSprite, (mi % 10) * 10, ((mi / 10) | 0) * 10, 10);
}

/* ---------------- units ---------------- */
var ENEMY_TYPES = [
  { n: 'IMP',     hp: 10,  speed: 11, reward: 3,  armor: 0, air: false, shape: 0, size: 10, pal: [13, 14, 1, 8] },
  { n: 'RUNNER',  hp: 6,   speed: 21, reward: 3,  armor: 0, air: false, shape: 1, size: 10, pal: [15, 16, 20, 1] },
  { n: 'BRUTE',   hp: 18,  speed: 8,  reward: 5,  armor: 3, air: false, shape: 2, size: 10, pal: [23, 18, 6, 1] },
  { n: 'BOSS',    hp: 140, speed: 5,  reward: 30, armor: 2, air: false, shape: 3, size: 20, pal: [19, 20, 6, 1] },
  { n: 'FLYER',   hp: 8,   speed: 26, reward: 4,  armor: 0, air: true,  shape: 1, size: 10, pal: [22, 18, 21, 17] },
  { n: 'WASP',    hp: 14,  speed: 18, reward: 6,  armor: 1, air: true,  shape: 1, size: 12, pal: [3, 2, 16, 4] },
  { n: 'SKY BOSS',hp: 120, speed: 12, reward: 35, armor: 1, air: true,  shape: 3, size: 20, pal: [21, 22, 18, 17] },
  { n: 'SWARM',   hp: 4,   speed: 30, reward: 1,  armor: 0, air: false, shape: 0, size: 8,  pal: [14, 15, 8, 24] },
  { n: 'KNIGHT',  hp: 35,  speed: 7,  reward: 8,  armor: 5, air: false, shape: 2, size: 11, pal: [11, 17, 10, 24] }
];
ENEMY_TYPES.forEach(function (e, i) { e.sprite = sprite(i < 4 ? i : (e.shape), e.pal); });

function towerSprites(shape, pal) {
  var variants = [
    [pal[0], pal[1], 23, 24],
    [pal[1], pal[2], 24, 7],
    [pal[2], pal[3], 7, 8],
    [pal[3], 6, 7, 8],
    [6, 7, 8, 8]
  ];
  return variants.map(function (c) { return sprite(shape, c); });
}
var TOWER_TYPES = [
  { n: 'FIRE',      cost: 25,  range: 24, cd: .5,  dmg: 3,  kind: 'proj', splash: 11, air: false, shape: 4, pal: [6, 7, 5, 3],   unlock: 1,  pc: 6,  ps: 170, hp: 30 },
  { n: 'CANNON',    cost: 45,  range: 28, cd: 1.6, dmg: 8,  kind: 'proj', splash: 14, air: false, shape: 5, pal: [11, 17, 10, 24],unlock: 1,  pc: 7,  ps: 150, hp: 50 },
  { n: 'FROST',     cost: 35,  range: 20, cd: 1.2, dmg: 1,  kind: 'aoe',  slow: .55, air: true,  shape: 6, pal: [22, 18, 21, 17],unlock: 1,  pc: 22, ps: 0,   hp: 40 },
  { n: 'ARROW',     cost: 60,  range: 34, cd: .7,  dmg: 4,  kind: 'proj', splash: 4,  air: true,  shape: 4, pal: [15, 14, 8, 24], unlock: 5,  pc: 15, ps: 220, hp: 35 },
  { n: 'SNIPER',    cost: 90,  range: 48, cd: 2,   dmg: 18, kind: 'proj', splash: 3,  air: true,  shape: 5, pal: [16, 18, 21, 17],unlock: 15, pc: 18, ps: 280, hp: 25 },
  { n: 'INFERNO',   cost: 120, range: 18, cd: .9,  dmg: 2,  kind: 'aoe',  burn: 4,   air: false, shape: 6, pal: [5, 6, 19, 20],  unlock: 30, pc: 6,  ps: 0,   hp: 45 },
  { n: 'MORTAR',    cost: 160, range: 52, cd: 2.6, dmg: 14, kind: 'mortar',splash: 22, air: false, shape: 5, pal: [10, 24, 23, 17],unlock: 30, pc: 20, ps: 120, hp: 40 },
  { n: 'LIGHTNING', cost: 200, range: 26, cd: 1,   dmg: 6,  kind: 'chain',chains: 3, air: true,  shape: 4, pal: [21, 22, 18, 17],unlock: 30, pc: 21, ps: 0,   hp: 30 },
  { n: 'VENOM',     cost: 260, range: 22, cd: 1.2, dmg: 1,  kind: 'aoe',  poison: 3, air: false, shape: 6, pal: [14, 15, 8, 24], unlock: 40, pc: 14, ps: 0,   hp: 35 },
  { n: 'VOID',      cost: 340, range: 26, cd: 1.4, dmg: 5,  kind: 'aoe',  slow: .4,  air: true,  shape: 4, pal: [3, 2, 16, 4],   unlock: 50, pc: 3,  ps: 0,   hp: 30 },
  { n: 'RAILGUN',   cost: 440, range: 60, cd: 2.2, dmg: 20, kind: 'beam', air: true,  shape: 5, pal: [21, 18, 8, 17],  unlock: 60, pc: 18, ps: 0,   hp: 25 },
  { n: 'PLASMA',    cost: 560, range: 24, cd: .5,  dmg: 4,  kind: 'aoe',  air: true,  shape: 6, pal: [7, 3, 20, 4],    unlock: 70, pc: 7,  ps: 0,   hp: 35 },
  { n: 'METEOR',    cost: 700, range: 60, cd: 3.5, dmg: 30, kind: 'meteor',splash: 30, air: false, shape: 5, pal: [19, 5, 6, 20],  unlock: 80, pc: 19, ps: 100, hp: 40 },
  { n: 'QUAKE',     cost: 880, range: 40, cd: 4,   dmg: 12, kind: 'quake', slow: .5,  air: false, shape: 4, pal: [23, 24, 10, 17],unlock: 90, pc: 24, ps: 0,   hp: 50 }
];
TOWER_TYPES.forEach(function (t) { t.sprites = towerSprites(t.shape, t.pal); });

/* ---------------- state ---------------- */
var towers = [], enemies = [], queue = [], projectiles = [];
var particles = [], rings = [], texts = [], beams = [], arcs = [], flashes = [];
var coins = 100, lives = 20, wave = 0, zonesUnlocked = 1, wingsUnlocked = 0, selected = 0, speed = 1, overcharge = 0;
var townHalls = [];
var waveActive = false, nextWaveTimer = 0, spawnTimer = 0, gameOver = false, gameOverAwarded = false, shake = 0;
var unlocked = TOWER_TYPES.map(function (t) { return t.unlock <= 1; });
var bannerQueue = [], bannerText = '', bannerLife = 0, bannerColor = 7, lastMusicName = '';
var DMG = [1, 1.7, 2.7, 4.2, 6.5];
var MAX_LEVEL = 4;

/* ---------------- procedural sound effects (Web Audio, no files needed) ---------------- */
var sfxCtx = null, sfxOn = true;
function sfx() {
  if (!sfxCtx) {
    try { sfxCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { sfxCtx = false; }
  }
  return sfxCtx;
}
function sfxTone(freq, type, dur, vol, when) {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = when || ctx.currentTime;
  var osc = ctx.createOscillator();
  var g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}
function sfxNoise(dur, vol, when) {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = when || ctx.currentTime;
  var bufSize = ctx.sampleRate * dur;
  var buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  var data = buf.getChannelData(0);
  for (var i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (vol || 0.08);
  var noise = ctx.createBufferSource();
  noise.buffer = buf;
  var g = ctx.createGain();
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  noise.connect(g);
  g.connect(ctx.destination);
  noise.start(t);
  noise.stop(t + dur);
}
function sfxVibrate(ms) {
  try { if (window.Android && typeof window.Android.vibrate === 'function') window.Android.vibrate(ms); }
  catch (e) {}
  // browser fallback: vibrate API
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}

/* Tower fire sounds (pitch varies by tower) */
function sfxTower(def) {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = ctx.currentTime;
  var base = def.pc * 28 + 110; // pc is palette color -> pseudo-random pitch
  if (def.kind === 'mortar') { sfxTone(base * 0.5, 'triangle', 0.12, 0.15, t); sfxVibrate(30); }
  else if (def.kind === 'meteor') { sfxTone(base * 0.4, 'sawtooth', 0.2, 0.18, t); sfxVibrate(35); }
  else if (def.kind === 'quake') { sfxTone(base * 0.3, 'square', 0.18, 0.16, t); sfxVibrate(25); }
  else if (def.kind === 'beam') { sfxTone(900, 'sine', 0.06, 0.09, t); }
  else if (def.kind === 'chain') { sfxTone(1100, 'sine', 0.05, 0.09, t); }
  else { sfxTone(base, 'square', 0.05, 0.1, t); }
}

/* Enemy / impact sounds */
function sfxEnemyHit() {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = ctx.currentTime;
  sfxTone(180 + Math.random() * 60, 'square', 0.07, 0.1, t);
}
function sfxEnemyDie(boss) {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = ctx.currentTime;
  if (boss) { sfxNoise(0.35, 0.16, t); sfxTone(90, 'sawtooth', 0.5, 0.14, t); sfxVibrate(40); }
  else { sfxNoise(0.18, 0.11, t); sfxTone(140, 'square', 0.12, 0.1, t); }
}
function sfxMortarLand() {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = ctx.currentTime;
  sfxNoise(0.4, 0.18, t);
  sfxTone(60, 'sawtooth', 0.6, 0.16, t);
  sfxVibrate(45);
}
function sfxBuild() {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = ctx.currentTime;
  sfxTone(700, 'sine', 0.06, 0.09, t);
  sfxTone(1000, 'sine', 0.06, 0.09, t + 0.04);
}
function sfxUpgrade() {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = ctx.currentTime;
  sfxTone(900, 'sine', 0.08, 0.1, t);
  sfxTone(1300, 'sine', 0.12, 0.1, t + 0.08);
}
function sfxWaveStart() {
  if (!sfxOn) return;
  var ctx = sfx();
  if (!ctx) return;
  var t = ctx.currentTime;
  [220, 270, 330, 440].forEach(function (f, i) { sfxTone(f, 'square', 0.12, 0.09, t + i * 0.07); });
}

/* ---------------- meta progression (gems + perks + achievements) ---------------- */
/* Gems are earned on game over and spent on permanent perks that survive runs. */
var gems = 0, perkDmg = 0, perkHp = 0, perkCoins = 0;
var PERK_COST_DMG = [25, 50, 100, 200, 400];
var PERK_COST_HP = [20, 40, 80, 160, 320];
var PERK_COST_COINS = [30, 60, 120, 240, 480];
var perkLvl = { dmg: 0, hp: 0, coins: 0 };

var ACH = [
  { id: 'wave5',  n: 'FIVE WAVES',  d: 'Reach wave 5',  need: function(){ return wave >= 5; } },
  { id: 'wave25', n: 'QUARTER CENTURY', d: 'Reach wave 25', need: function(){ return wave >= 25; } },
  { id: 'wave50', n: 'HALF CENTURY', d: 'Reach wave 50', need: function(){ return wave >= 50; } },
  { id: 'wave100',n: 'CENTURY',     d: 'Reach wave 100', need: function(){ return wave >= 100; } },
  { id: 'tower10',n: 'BUILDER',     d: 'Build 10 towers', need: function(){ return towersBuilt >= 10; } },
  { id: 'tower50',n: 'ARCHITECT',   d: 'Build 50 towers', need: function(){ return towersBuilt >= 50; } },
  { id: 'kill100',n: 'SLAYER',      d: 'Kill 100 enemies', need: function(){ return enemiesKilled >= 100; } },
  { id: 'kill500',n: 'SLAYER-X',    d: 'Kill 500 enemies', need: function(){ return enemiesKilled >= 500; } },
  { id: 'gems50', n: 'GEM HOARDER', d: 'Own 50 gems', need: function(){ return gems >= 50; } },
  { id: 'boss10', n: 'BOSS HUNTER', d: 'Down 10 bosses', need: function(){ return bossesKilled >= 10; } }
];
var achUnlocked = {};
var towersBuilt = 0, enemiesKilled = 0, bossesKilled = 0;

/* ---------------- combo / crit ---------------- */
var combo = 0, comboTimer = 0, lastKillTime = 0;

/* ---------------- spells (lightning / heal / rage) ---------------- */
/* Spell orbs drop from bosses after wave 20. Tap an orb to activate. */
var SPELLS = {
  lightning: { n: 'LIGHTNING', d: 'Chain bolts strike all enemies for heavy damage.', color: 21, icon: 'L' },
  heal:      { n: 'HEAL',      d: 'Restore 3 lives and a little health to all towers.', color: 13, icon: 'H' },
  rage:      { n: 'RAGE',      d: 'All towers fire 2x faster for 8 seconds.', color: 6, icon: 'R' }
};
var spells = [];            // active spell orbs on the map
var spellTutShown = {};     // first-time popup per spell type
var spellActive = null;     // {type, endTime}
var spellOrbSprite = null;

function spawnSpell(x, y) {
  if (wave < 20) return;
  var types = Object.keys(SPELLS);
  var type = types[Math.random() * types.length | 0];
  spells.push({ type: type, x: x, y: y, life: 12, bob: Math.random() * 6.28, taken: false });
}
function activateSpell(type) {
  var s = SPELLS[type];
  if (!s) return;
  // first-time popup knowledge dialog
  if (!spellTutShown[type]) {
    spellTutShown[type] = true;
    spellPopup = { type: type, title: s.n, text: s.d };
    return; // wait for user to dismiss, then apply
  }
  applySpell(type);
}
function applySpell(type) {
  var now = Date.now();
  if (type === 'lightning') {
    var dmg = 12 + wave;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.dead) continue;
      hit(e, dmg, {});
      beam(e.x, e.y, e.x, e.y - 16, 21);
    }
    shake = max(shake, 3);
    burst(50, MAP_Y + 60, [21, 22, 7], 20, 40);
    sfxNoise(0.3, 0.14);
  } else if (type === 'heal') {
    lives = min(30, lives + 3);
    for (var i = 0; i < towers.length; i++) {
      var t = towers[i];
      t.hp = min(TOWER_TYPES[t.type].hp * perkMult('hp') * (1 + 0.5 * t.level), t.hp + 15);
    }
    burst(50, MAP_Y + 60, [13, 14, 7], 20, 40);
    sfxTone(600, 'sine', 0.2, 0.12);
    sfxTone(900, 'sine', 0.2, 0.12, 0.15);
  } else if (type === 'rage') {
    spellActive = { type: 'rage', endTime: now + 8000 };
    burst(50, MAP_Y + 60, [6, 7, 21], 20, 40);
    sfxTone(150, 'sawtooth', 0.3, 0.14);
    sfxTone(220, 'sawtooth', 0.3, 0.14, 0.12);
  }
}
function updateSpells(dt) {
  for (var i = 0; i < spells.length; i++) {
    var s = spells[i];
    if (s.taken) continue;
    s.bob += dt * 6;
    s.life -= dt;
    if (s.life <= 0) s.taken = true;
  }
  spells = spells.filter(function (s) { return !s.taken && s.life > 0; });
  // rage expiry
  if (spellActive && Date.now() > spellActive.endTime) spellActive = null;
}
function spellRageMult() {
  return spellActive && spellActive.type === 'rage' ? 0.5 : 1;
}

var spellPopup = null;
function perkMult(which) {
  var l = perkLvl[which];
  if (which === 'dmg') return 1 + perkDmg * 0.10 * l;
  if (which === 'hp')  return 1 + perkHp * 0.15 * l;
  if (which === 'coins') return 1 + perkCoins * 0.10 * l;
  return 1;
}
var TARGET_MODES = ['FIRST','LAST','STRONG','WEAK','CLOSE'];
function targetName(t) { return TARGET_MODES[t.mode] || TARGET_MODES[0]; }

function checkAch() {
  var any = false;
  for (var i = 0; i < ACH.length; i++) {
    var a = ACH[i];
    if (achUnlocked[a.id]) continue;
    if (a.need()) {
      achUnlocked[a.id] = true;
      any = true;
      banner('ACHIEVEMENT: ' + a.n, 15);
      // award gems
      gems += 5;
      floatText(50, 66, '+5 GEMS', 6);
    }
  }
  if (any) saveMeta();
}
function saveMeta() {
  if (nativeCall) {
    nativeCall('setGems', gems);
    nativeCall('setPerk', 'perkDmg', perkDmg);
    nativeCall('setPerk', 'perkHp', perkHp);
    nativeCall('setPerk', 'perkCoins', perkCoins);
    for (var i = 0; i < ACH.length; i++) {
      if (achUnlocked[ACH[i].id]) nativeCall('setAch', ACH[i].id, true);
    }
  }
}
function loadMeta() {
  if (nativeCall) {
    gems = nativeCall('getGems') || 0;
    perkDmg = nativeCall('getPerk', 'perkDmg') || 0;
    perkHp = nativeCall('getPerk', 'perkHp') || 0;
    perkCoins = nativeCall('getPerk', 'perkCoins') || 0;
    perkLvl.dmg = perkDmg; perkLvl.hp = perkHp; perkLvl.coins = perkCoins;
    for (var i = 0; i < ACH.length; i++) {
      achUnlocked[ACH[i].id] = nativeCall('getAch', ACH[i].id) || false;
    }
  }
}

function dist(a, b) { return hypot(a.x - b.x, a.y - b.y); }
function zoneOfRow(row) { return row < 5 ? 3 : row < 10 ? 2 : 1; }
function canBuild(row, col) {
  if (col <= 1) return wingsUnlocked >= 1;
  if (col >= 8) return wingsUnlocked >= 2;
  return zoneOfRow(row) <= zonesUnlocked;
}

function banner(t, c) { bannerQueue.push({ t: t, c: c || 7 }); }
function updateBanner(dt) {
  if (bannerLife > 0) bannerLife -= dt;
  if (bannerLife <= 0 && bannerQueue.length) {
    var b = bannerQueue.shift();
    bannerText = b.t; bannerColor = b.c; bannerLife = 1.8;
  }
}
function floatText(x, y, t, c) { texts.push({ x: x, y: y, vy: -12, life: 1, max: 1, text: t, color: c || 7 }); }
function burst(x, y, colors, count, spread) {
  for (var i = 0; i < count; i++) {
    particles.push({ x: x, y: y, vx: (rand() - .5) * spread, vy: (rand() - .5) * spread, g: 35,
      life: .35 + rand() * .45, max: .8, color: colors[i % colors.length], size: 1 });
  }
}
function ring(x, y, r, c) { rings.push({ x: x, y: y, r: r, maxR: r + 12, life: .35, max: .35, color: c }); }
function beam(x1, y1, x2, y2, c) { beams.push({ x1: x1, y1: y1, x2: x2, y2: y2, life: .14, max: .14, color: c }); }
function flash(x, y, w, h, c) { flashes.push({ x: x, y: y, w: w, h: h, life: .6, max: .6, color: c || '#fff' }); }

function spawnTownHall(side) {
  var x = side === 'left' ? 0 : 80, y = 120;
  var cols = side === 'left' ? [0, 1] : [8, 9], r, c;
  for (r = 0; r < 2; r++) for (c = 0; c < 2; c++) grid[(12 + r) * 10 + cols[c]] = 4;
  townHalls.push({ x: x, y: y, side: side });
  coins += 25;
  banner((side === 'left' ? 'LEFT' : 'RIGHT') + ' TOWN HALL', 15);
  flash(x, MAP_Y + y, 20, 20, '#ffe08a');
  burst(x + 10, MAP_Y + y + 10, [6, 7, 8], 20, 30);
}
function unlockWing(side) {
  if (side === 'left') wingsUnlocked = max(wingsUnlocked, 1); else wingsUnlocked = 2;
  spawnTownHall(side);
}
function unlockZone(z) {
  zonesUnlocked = z; coins += 50; lives = min(30, lives + 3);
  banner('ZONE ' + z + ' UNLOCKED', 15);
  var cy = MAP_Y + (z === 2 ? 75 : 35);
  floatText(50, cy, '50', 6);
  flash(0, MAP_Y + (z === 2 ? 50 : 0), 100, 50, '#ffe08a');
  burst(50, cy, [6, 7, 8], 24, 40);
}
function checkUnlocks() {
  if (wave >= 3 && zonesUnlocked < 2) unlockZone(2);
  if (wave >= 3 && wingsUnlocked < 1) unlockWing('left');
  if (wave >= 6 && zonesUnlocked < 3) unlockZone(3);
  if (wave >= 6 && wingsUnlocked < 2) unlockWing('right');
  for (var i = 0; i < TOWER_TYPES.length; i++) {
    if (!unlocked[i] && wave >= TOWER_TYPES[i].unlock) {
      unlocked[i] = true;
      banner(TOWER_TYPES[i].n + ' UNLOCKED', 15);
    }
  }
  if (wave >= 100 && wave % 10 === 0) {
    overcharge += .1;
    banner('OVERCHARGE ' + Math.round(overcharge * 100), 6);
  }
}

window.__music = window.__music || { playing: false, muted: false, name: '', volume: 70 };
window.onMusicState = function (playing, muted, name, volume) {
  window.__music.playing = !!playing;
  window.__music.muted = !!muted;
  window.__music.name = name || '';
  if (typeof volume === 'number') window.__music.volume = volume;
};

/* resize: integer device-pixel scaling, centered by CSS in index.html */
function resize() {
  var dpr = window.devicePixelRatio || 1;
  var scale = floor(min(window.innerWidth / W, window.innerHeight / H) * dpr) / dpr;
  if (!(scale > 0)) scale = 1;
  cv.style.cssText = 'image-rendering:pixelated;display:block;margin:auto;height:' + (H * scale) + 'px';
}
window.addEventListener('resize', resize);
resize();
