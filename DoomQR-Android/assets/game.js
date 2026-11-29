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

/* ---------------- wave + combat update ---------------- */
function startWave() {
  if (waveActive) return;
  wave++;
  checkUnlocks();
  var count = min(60, 4 + floor(1.6 * wave));
  var airChance = wave >= 2 ? min(.4, .08 + wave * .012) : 0;
  var groundPool = wave < 3 ? [0, 1] : wave < 5 ? [0, 1, 2] : wave < 10 ? [0, 1, 2, 7] : [0, 1, 2, 7, 8];
  var airPool = wave < 8 ? [4] : [4, 5];
  queue = [];
  for (var i = 0; i < count; i++) {
    if (rand() < airChance) queue.push(airPool[rand() * airPool.length | 0]);
    else queue.push(groundPool[rand() * groundPool.length | 0]);
  }
  if (wave % 5 === 0) queue.push(wave % 10 === 0 ? 6 : 3);
  waveActive = true; nextWaveTimer = -1; spawnTimer = 0;
  sfxWaveStart();
  banner('WAVE ' + wave + (wave % 5 === 0 ? ' BOSS' : ''), wave % 5 === 0 ? 19 : 7);
  if (wave === 1) banner('TAP CARD THEN GRASS', 7);
}

function spawnEnemy(type) {
  var def = ENEMY_TYPES[type];
  var hp = max(1, M.round(def.hp * M.pow(1.08, wave)));
  var e = {
    type: type, def: def, hp: hp, maxHp: hp, speed: def.speed, armor: def.armor, air: def.air,
    d: 9, prog: 0, x: 0, y: 0, tx: 0, ty: 0, slowTimer: 0, slowMul: 1,
    burnTimer: 0, burnDps: 0, poisonTimer: 0, poisonDps: 0, flash: 0, bob: rand() * 6.28, dead: false
  };
  if (def.air) {
    e.x = 12 + rand() * 76; e.y = 14;
    e.tx = basePos[0] + (rand() - .5) * 12;
    e.ty = basePos[1] + (rand() - .5) * 4;
  } else {
    var p = pathToXY(9); e.x = p[0]; e.y = p[1];
  }
  enemies.push(e);
}

function kill(e) {
  if (e.dead) return;
  e.dead = true; e.hp = 0;
  enemiesKilled++;
  if (e.def.hp > 99) bossesKilled++;
  sfxEnemyDie(e.def.hp > 99);
  if (e.def.hp > 99 && wave >= 20) spawnSpell(e.x, e.y);
  var now = Date.now();
  if (now - lastKillTime < 1200) { combo++; comboTimer = 1.5; }
  else { combo = 1; comboTimer = 1.5; }
  lastKillTime = now;
  var reward = e.def.reward;
  var comboBonus = max(0, combo - 1);
  var total = reward + comboBonus;
  coins += total;
  floatText(e.x, e.y - 4, '+' + total + (comboBonus ? ' x' + combo : ''), comboBonus ? 13 : 6);
  burst(e.x, e.y, e.def.pal, e.def.hp > 99 ? 30 : 8, 30);
  if (e.def.hp > 99) { shake = 8; ring(e.x, e.y, 14, 19); }
}

function hit(e, amount, opts) {
  if (e.dead) return;
  opts = opts || {};
  var dmg = opts.ignoreArmor ? amount : max(1, amount - e.armor);
  e.hp -= dmg;
  e.flash = .08;
  sfxEnemyHit();
  if (opts.crit) floatText(e.x, e.y - 6, 'CRIT', 7);
  if (opts.slow) { e.slowTimer = max(e.slowTimer, 1.5); e.slowMul = min(e.slowMul, opts.slow); }
  if (opts.burn) { e.burnTimer = max(e.burnTimer, 3); e.burnDps = max(e.burnDps, opts.burn); }
  if (opts.poison) { e.poisonTimer = max(e.poisonTimer, 5); e.poisonDps = max(e.poisonDps, opts.poison); }
  if (e.hp <= 0) kill(e);
}

function leak(e) {
  if (e.dead) return;
  e.dead = true;
  var cost = e.def.hp > 99 ? 4 : 1;
  lives = max(0, lives - cost);
  shake = 6;
  floatText(basePos[0], basePos[1] - 8, '-' + cost, 19);
  burst(basePos[0], basePos[1], [19, 5, 6], 12, 30);
  if (lives <= 0 && !gameOverAwarded) {
    gameOverAwarded = true;
    var g = max(1, floor(wave / 2) + 1);
    gems += g;
    floatText(basePos[0], basePos[1] - 16, '+ ' + g + ' GEMS', 13);
    saveMeta();
    banner('RUN OVER - ' + g + ' GEMS', 19);
  }
  if (lives <= 0) gameOver = true;
}

function damageTower(t, amount) {
  t.hp = max(0, t.hp - amount);
  t.flash = .25;
  t.dmgFlash = .25;
  shake = max(shake, 3);
  burst(t.x, t.y - 2, [19, 5, 6], 6, 18);
  floatText(t.x, t.y - 9, '-' + amount, 19);
  ring(t.x, t.y, 7, 19);
  if (t.hp <= 0) dismantleTower(t);
}
function dismantleTower(t, refund) {
  var idx = t.row * 10 + t.col;
  if (typeof refund === 'number' && refund > 0) {
    coins += refund;
    floatText(t.x, t.y - 14, '+' + refund, 6);
  }
  burst(t.x, t.y, [6, 7, 8], 16, 30);
  ring(t.x, t.y, 10, 6);
  grid[idx] = 0;
  delete towerGrid[idx];
  towers = towers.filter(function (tt) { return tt !== t; });
  banner(refund ? 'TOWER SOLD' : 'TOWER DISMANTLED', refund ? 6 : 19);
}
function targetY(p) { return p.target && !p.target.dead ? p.target.y : p.ty; }
function landMissile(p) {
  var j, e;
  for (j = 0; j < enemies.length; j++) {
    e = enemies[j];
    if (e.dead || (e.air && !p.air)) continue;
    if (hypot(e.x - p.tx, e.y - p.ty) <= p.splash) hit(e, p.dmg, { crit: p.crit });
  }
  ring(p.tx, p.ty, p.splash, p.color);
  burst(p.tx, p.ty, [p.color, 7], 8, 28);
  if (p.splash >= 20) shake = max(shake, 4);
  // mortar hit: boom + vibration
  if (p.arc === 1) { sfxMortarLand(); sfxVibrate(50); }
  // meteor impact flash
  if (p.arc === 2) { flash(p.tx - 6, p.ty - 6, 12, 12, '#ffe'); shake = max(shake, 5); }
}
function fire(t, def, target, dmg, range, crit) {
  sfxTower(def);
  var i, e, list, last, used;
  if (def.kind === 'proj') {
    projectiles.push({
      x: t.x, y: t.y - 3, target: target, tx: target.x, ty: target.y, speed: def.ps,
      dmg: dmg, splash: def.splash, color: def.pc, air: def.air, life: 2.5, arc: 0, crit: !!crit
    });
    ring(t.x, t.y, 4, def.pc);
    return;
  }
  if (def.kind === 'mortar') {
    projectiles.push({
      x: t.x, y: t.y - 3, target: target, tx: target.x, ty: target.y, speed: def.ps * .45,
      dmg: dmg, splash: def.splash, color: def.pc, air: def.air, life: 1.6, arc: 1,
      startY: t.y - 3, apexY: t.y - 40
    });
    ring(t.x, t.y, 4, def.pc);
    return;
  }
  if (def.kind === 'meteor') {
    projectiles.push({
      x: target.x + (rand() - .5) * 14, y: -12, target: target, tx: target.x, ty: target.y,
      speed: def.ps * .5, dmg: dmg, splash: def.splash, color: def.pc, air: false,
      life: 2.6, arc: 2, startY: -12, apexY: -12, fall: 0, shadow: target.x
    });
    ring(t.x, t.y, 6, def.pc);
    return;
  }
  if (def.kind === 'quake') {
    rings.push({ x: t.x, y: t.y, r: 0, maxR: range, life: .6, max: .6, color: def.pc, quake: 1 });
    burst(t.x, t.y, [def.pc, 7], 14, 40);
    shake = max(shake, 4);
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || (e.air && !def.air)) continue;
      if (dist(t, e) <= range) hit(e, dmg, { slow: def.slow });
    }
    return;
  }
  if (def.kind === 'aoe') {
    ring(t.x, t.y, range, def.pc);
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || (e.air && !def.air)) continue;
      if (dist(t, e) <= range) hit(e, dmg, { slow: def.slow, burn: def.burn, poison: def.poison });
    }
    if (def.shake) shake = max(shake, def.shake);
    burst(t.x, t.y, [def.pc, 7], 8, 30);
    return;
  }
  if (def.kind === 'chain') {
    list = [];
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (!e.dead && (!e.air || def.air)) list.push(e);
    }
    list.sort(function (a, b) { return dist(a, t) - dist(b, t); });
    last = t; used = 0;
    for (i = 0; i < list.length && used < def.chains; i++) {
      e = list[i];
      if (dist(last, e) > (used === 0 ? range : 34)) continue;
      beam(last.x, last.y, e.x, e.y, 21);
      hit(e, dmg * (used === 0 ? 1 : .75), {});
      last = e; used++;
    }
    if (used) ring(t.x, t.y, range, 21);
    return;
  }
  if (def.kind === 'beam') {
    beam(t.x, t.y, target.x, target.y, def.pc);
    var x1 = t.x, y1 = t.y, x2 = target.x, y2 = target.y;
    var dx = x2 - x1, dy = y2 - y1, len = hypot(dx, dy) || 1;
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || (e.air && !def.air)) continue;
      var u = ((e.x - x1) * dx + (e.y - y1) * dy) / (len * len);
      if (u < 0 || u > 1) continue;
      var px = x1 + dx * u, py = y1 + dy * u;
      if (hypot(e.x - px, e.y - py) < 5) hit(e, dmg, {});
    }
    shake = max(shake, 2);
  }
}

function updateTowers(dt) {
  for (var i = 0; i < towers.length; i++) {
    var t = towers[i], def = TOWER_TYPES[t.type], range = def.range + 4 * t.level;
    t.cd -= dt; t.flash -= dt;
    if (t.cd > 0) continue;
    var target = pickTarget(t, def, range);
    if (!target) continue;
    t.cd = def.cd * (1 - .12 * t.level) * spellRageMult();
    t.flash = .08;
    var dmg = def.dmg * DMG[t.level] * (1 + overcharge) * perkMult('dmg');
    // critical hit chance grows with tower level
    var crit = rand() < (0.05 + 0.06 * t.level);
    if (crit) dmg *= 2;
    fire(t, def, target, dmg, range, crit);
  }
}

function pickTarget(t, def, range) {
  var best = null, j, e, d;
  var mode = t.mode || 0;
  for (j = 0; j < enemies.length; j++) {
    e = enemies[j];
    if (e.dead || (e.air && !def.air)) continue;
    d = dist(t, e);
    if (d > range) continue;
    var take = false;
    if (!best) take = true;
    else {
      var bd = dist(t, best);
      if (mode === 0) take = e.prog > best.prog;                 // FIRST (furthest along)
      else if (mode === 1) take = e.prog < best.prog;            // LAST
      else if (mode === 2) take = e.hp > best.hp;                // STRONG
      else if (mode === 3) take = e.hp < best.hp;                // WEAK
      else if (mode === 4) take = d < bd;                        // CLOSE
    }
    if (take) best = e;
  }
  return best;
}

function updateEnemies(dt) {
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead) continue;
    e.flash -= dt;
    if (e.burnTimer > 0) {
      e.burnTimer -= dt;
      hit(e, e.burnDps * dt, { ignoreArmor: true });
      if (e.dead) continue;
      if (rand() < dt * 6) burst(e.x, e.y, [6, 7], 1, 10);
    }
    if (e.poisonTimer > 0) {
      e.poisonTimer -= dt;
      hit(e, e.poisonDps * dt, { ignoreArmor: true });
      if (e.dead) continue;
      if (rand() < dt * 6) burst(e.x, e.y, [14, 15], 1, 10);
    }
    if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) e.slowMul = 1; }
    var sp = e.speed * (e.slowTimer > 0 ? e.slowMul : 1);
    if (e.air) {
      var dx = e.tx - e.x, dy = e.ty - e.y, dd = hypot(dx, dy);
      if (dd < 8) { leak(e); continue; }
      e.x += dx / dd * sp * dt; e.y += dy / dd * sp * dt;
      e.prog += sp * dt; e.bob += dt * 7;
    } else {
      e.d += sp * dt; e.prog = e.d;
      var p = pathToXY(e.d); e.x = p[0]; e.y = p[1]; e.bob += dt * 5;
      if (e.d > 10 * (path.length - 1) - 10) { leak(e); continue; }
    }
    // enemy collides with any tower -> damage it (bosses hit harder)
    var tdmg = e.def.hp > 99 ? 14 : (e.def.armor > 0 ? 6 : 3);
    for (var ti = 0; ti < towers.length; ti++) {
      var tt = towers[ti];
      if (hypot(e.x - tt.x, e.y - tt.y) < (e.def.size / 2) + 7) {
        damageTower(tt, tdmg);
        e.hp = max(1, e.hp - 2);
        break;
      }
    }
  }
  enemies = enemies.filter(function (e) { return !e.dead; });
}

function updateProjectiles(dt) {
  for (var i = 0; i < projectiles.length; i++) {
    var p = projectiles[i], j, e;
    if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y; }
    var dx = p.tx - p.x, dy = p.ty - p.y, d = hypot(dx, dy) || 1, step = p.speed * dt;
    if (p.arc === 1) {
      // mortar: high arc, lands at target
      p.life -= dt;
      var tfrac = 1 - p.life / 1.6;
      p.x = p.x + (p.tx - p.x) * dt * 1.6;
      var h = sin(tfrac * 3.1416) * 42;
      p.y = p.startY + (p.tx > p.x ? 0 : 0) + 0;
      p.y = p.startY + (targetY(p) - p.startY) * tfrac - h;
      if (p.life <= 0) {
        landMissile(p);
        p.life = 0;
      }
      continue;
    }
    if (p.arc === 2) {
      // meteor: falls from top, shadow at target
      p.fall += dt * 90;
      p.y = -12 + p.fall;
      if (p.y >= p.ty - 2) { landMissile(p); p.life = 0; continue; }
      p.life -= dt;
      if (p.life <= 0) { p.life = 0; continue; }
      continue;
    }
    if (d <= step + 2) {
      landMissile(p);
      p.life = 0;
    } else {
      p.x += dx / d * step; p.y += dy / d * step; p.life -= dt;
      if (rand() < .5) particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, g: 0, life: .15, max: .15, color: p.color, size: 1 });
    }
  }
  projectiles = projectiles.filter(function (p) { return p.life > 0; });
}

function updateEffects(dt) {
  var i;
  for (i = 0; i < particles.length; i++) {
    var p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt;
  }
  particles = particles.filter(function (p) { return p.life > 0; });
  for (i = 0; i < rings.length; i++) rings[i].life -= dt;
  rings = rings.filter(function (r) { return r.life > 0; });
  for (i = 0; i < texts.length; i++) { texts[i].y += texts[i].vy * dt; texts[i].life -= dt; }
  texts = texts.filter(function (t) { return t.life > 0; });
  for (i = 0; i < beams.length; i++) beams[i].life -= dt;
  beams = beams.filter(function (b) { return b.life > 0; });
  for (i = 0; i < flashes.length; i++) flashes[i].life -= dt;
  flashes = flashes.filter(function (f) { return f.life > 0; });
  shake = max(0, shake - dt * 20);
}

function update(dt) {
  if (gameOver) return;
  if (!waveActive && nextWaveTimer > 0) {
    nextWaveTimer -= dt;
    if (nextWaveTimer <= 0) startWave();
  }
  if (waveActive) {
    if (queue.length) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) { spawnEnemy(queue.shift()); spawnTimer = .55; }
    } else if (!enemies.length) {
      waveActive = false;
      var bonus = 15 + wave * 3 + townHalls.length * 5;
      coins += bonus;
      floatText(basePos[0], basePos[1] - 12, '+' + bonus, 6);
      banner('WAVE CLEAR', 15);
      nextWaveTimer = 8;
    }
  }
  updateTowers(dt);
  updateEnemies(dt);
  updateProjectiles(dt);
  updateSpells(dt);
  updateEffects(dt);
}

/* ---------------- music bridge + fallback ---------------- */
var music = window.__music;
if (typeof music.volume !== 'number') music.volume = 70;
var audioEl = null, fileInput = null;

function nativeCall(name) {
  try {
    if (window.Android && typeof window.Android[name] === 'function') {
      return window.Android[name].apply(window.Android, Array.prototype.slice.call(arguments, 1));
    }
  } catch (e) {}
  return null;
}
function cleanName(n) {
  n = String(n || '');
  n = n.replace(/^.*[\\\/]/, '').replace(/\.[^.]+$/, '');
  return n;
}
function truncate(s, n) {
  s = String(s || '');
  return s.length > n ? s.slice(0, n) : s;
}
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
  else { music.muted = !music.muted; }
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

/* ---------------- draw helpers ---------------- */
function circle(g, x, y, r, color) {
  g.strokeStyle = PAL[color] || color;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x + .5, y + .5, max(1, r), 0, 6.2832);
  g.stroke();
}
function line(g, x1, y1, x2, y2, color, width) {
  g.strokeStyle = PAL[color] || color;
  g.lineWidth = width || 1;
  g.beginPath();
  g.moveTo(x1 + .5, y1 + .5);
  g.lineTo(x2 + .5, y2 + .5);
  g.stroke();
}
function inRect(b, x, y) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

/* ---------------- music panel layout ---------------- */
var MP = { x: 6, y: 40, w: 88, h: 104 };
var MB = {
  pick:   { x: 12, y: 76, w: 76, h: 11 },
  play:   { x: 12, y: 91, w: 36, h: 11 },
  mute:   { x: 52, y: 91, w: 36, h: 11 },
  volDn:  { x: 12, y: 106, w: 20, h: 11 },
  volUp:  { x: 68, y: 106, w: 20, h: 11 },
  clear:  { x: 12, y: 121, w: 36, h: 10 },
  close:  { x: 52, y: 121, w: 36, h: 10 }
};
function panelButton(b, label, color) {
  fill(screen, b.x, b.y, b.w, b.h, 1);
  fill(screen, b.x, b.y, b.w, 1, 3);
  fill(screen, b.x, b.y + b.h - 1, b.w, 1, 3);
  text(label, b.x + b.w / 2, b.y + 3, color);
}

/* ---------------- render ---------------- */
function drawTownHalls() {
  for (var i = 0; i < townHalls.length; i++) {
    var h = townHalls[i], x = h.x, y = MAP_Y + h.y;
    screen.globalAlpha = .28;
    fill(screen, x - 2, y - 2, 24, 24, 6);
    screen.globalAlpha = 1;
    drawSprite(screen, baseSprite, x, y, 20);
    fill(screen, x + 3, y + 1, 2, 9, 19);
    fill(screen, x + 3, y + 1, 2, 2, 6);
    fill(screen, x + 16, y + 5, 2, 2, 6);
    text('HALL', x + 10, y - 5, 7);
  }
}
function drawZoneLocks() {
  var zones = [
    { z: 3, y0: 0, y1: 50, wave: 6 },
    { z: 2, y0: 50, y1: 100, wave: 3 }
  ];
  for (var i = 0; i < zones.length; i++) {
    var zn = zones[i];
    if (zonesUnlocked >= zn.z) continue;
    screen.globalAlpha = .38;
    fill(screen, 0, MAP_Y + zn.y0, 100, zn.y1 - zn.y0, 1);
    screen.globalAlpha = 1;
    for (var hx = 0; hx < 100; hx += 8) {
      line(screen, hx, MAP_Y + zn.y0, hx + 8, MAP_Y + zn.y1, 2, 1);
    }
    var cy = MAP_Y + (zn.y0 + zn.y1) / 2;
    fill(screen, 20, cy - 4, 60, 9, 1);
    fill(screen, 20, cy - 4, 60, 1, 3);
    text('ZONE ' + zn.z + ' - WAVE ' + zn.wave, 50, cy - 2, 7);
  }
  var wy = MAP_Y + 105;
  if (wingsUnlocked < 1) {
    screen.globalAlpha = .42; fill(screen, 0, MAP_Y, 20, 150, 1); screen.globalAlpha = 1;
    fill(screen, 3, wy - 4, 14, 8, 1); text('W3', 10, wy - 2, 7);
  }
  if (wingsUnlocked < 2) {
    screen.globalAlpha = .42; fill(screen, 80, MAP_Y, 20, 150, 1); screen.globalAlpha = 1;
    fill(screen, 83, wy - 4, 14, 8, 1); text('W6', 90, wy - 2, 7);
  }
  for (var by = 50; by < 150; by += 50) {
    for (var bx = 0; bx < 100; bx += 6) fill(screen, bx, MAP_Y + by, 3, 1, 3);
  }
}
function drawBuildHints() {
  if (waveActive || gameOver) return;
  for (var row = 0; row < 15; row++) {
    for (var col = 0; col < 10; col++) {
      var idx = row * 10 + col;
      if (grid[idx] !== 0 || towerGrid[idx] || !canBuild(row, col)) continue;
      fill(screen, col * 10 + 4, MAP_Y + row * 10 + 4, 2, 2, 13);
    }
  }
}
function drawTowers() {
  for (var i = 0; i < towers.length; i++) {
    var t = towers[i], def = TOWER_TYPES[t.type];
    var hpRatio = t.hp / def.hp;
    // HP bar above tower
    var bh = 2, bw = 10;
    fill(screen, t.x - bw / 2, t.y - 11, bw, bh, 1);
    fill(screen, t.x - bw / 2, t.y - 11, bw * hpRatio, bh, hpRatio > .5 ? 13 : hpRatio > .25 ? 6 : 19);
    if (t.cd > 0 && t.flash > 0) circle(screen, t.x, t.y, def.range + 4 * t.level, 3);
    drawSprite(screen, def.sprites[t.level], t.x - 5, t.y - 5, 10);
    for (var p = 0; p <= t.level; p++) fill(screen, t.x - 3 + p * 3, t.y + 4, 2, 1, 6);
    if (t.flash > 0) fill(screen, t.x - 1, t.y - 7, 2, 2, 7);
    if (t.dmgFlash > 0) { screen.globalAlpha = .5; fill(screen, t.x - 5, t.y - 5, 10, 10, 19); screen.globalAlpha = 1; t.dmgFlash -= dtGlobal; }
  }
  if (preview && preview.life > 0) {
    circle(screen, preview.x, preview.y, preview.range, 7);
    screen.globalAlpha = .18;
    fill(screen, preview.x - preview.range, preview.y - preview.range, preview.range * 2, preview.range * 2, 7);
    screen.globalAlpha = 1;
  }
}
function drawEnemies(now) {
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i], size = e.def.size;
    var bob = e.air ? sin(e.bob) * 2 : sin(e.bob) * .7;
    var ex = e.x - size / 2, ey = e.y - size / 2 + bob;
    if (e.air) {
      screen.globalAlpha = .3;
      fill(screen, e.x - 4, e.y + size / 2 + 1, 8, 2, 1);
      screen.globalAlpha = 1;
      var flap = sin(e.bob * 2) * 2;
      fill(screen, ex - 3, ey + size / 2 - 2 + flap, 3, 1, 22);
      fill(screen, ex + size, ey + size / 2 - 2 - flap, 3, 1, 22);
    }
    if (e.def.hp > 99) {
      screen.globalAlpha = .35 + sin(now / 120) * .15;
      circle(screen, e.x, e.y, size * .7, 19);
      screen.globalAlpha = 1;
    }
    drawSprite(screen, e.def.sprite, ex, ey, size);
    if (e.flash > 0) {
      screen.globalAlpha = .6;
      fill(screen, ex + 2, ey + 2, size - 4, size - 4, 8);
      screen.globalAlpha = 1;
    }
    if (e.hp < e.maxHp || e.def.hp > 99) {
      var bw = size, ratio = max(0, e.hp / e.maxHp);
      var by = ey - 3;
      fill(screen, e.x - bw / 2, by, bw, 1, 1);
      fill(screen, e.x - bw / 2, by, bw * ratio, 1, ratio > .5 ? 13 : ratio > .25 ? 6 : 19);
    }
    if (e.slowTimer > 0) fill(screen, ex, ey - 1, 2, 2, 22);
    if (e.burnTimer > 0) fill(screen, ex + size - 2, ey - 1, 2, 2, 6);
    if (e.poisonTimer > 0) fill(screen, ex + size - 2, ey + 1, 2, 2, 14);
  }
}
function drawProjectiles() {
  for (var i = 0; i < projectiles.length; i++) {
    var p = projectiles[i];
    fill(screen, p.x - 1, p.y - 1, 2, 2, p.color);
    if (p.splash > 15) fill(screen, p.x - 2, p.y - 2, 4, 4, p.color === 19 ? 5 : 3);
  }
}
function drawSpells() {
  for (var i = 0; i < spells.length; i++) {
    var s = spells[i];
    var bob = Math.sin(s.bob) * 2;
    var ex = s.x - 6, ey = MAP_Y + s.y - 6 + bob;
    // pulse glow
    var glow = 6 + Math.sin(Date.now() / 100) * 3;
    fill(screen, s.x - glow / 2, MAP_Y + s.y - glow / 2 + bob, glow, glow, s.color === 21 ? 21 : s.color === 13 ? 13 : 6);
    fill(screen, ex, ey, 12, 12, 1);
    fill(screen, ex + 1, ey + 1, 10, 10, s.color);
    text(s.icon, s.x, MAP_Y + s.y + 3 + bob, 7, 1);
  }
  // rage active indicator
  if (spellActive) {
    var pct = (spellActive.endTime - Date.now()) / 8000;
    if (pct > 0) {
      fill(screen, 0, 206, 100 * pct, 4, 6);
      text('RAGE ' + Math.ceil(pct * 8) + 'S', 50, 212, 6);
    }
  }
}
function drawEffects() {
  var i, e;
  for (i = 0; i < particles.length; i++) {
    e = particles[i];
    screen.globalAlpha = min(1, e.life * 3);
    fill(screen, e.x, e.y, e.size || 1, e.size || 1, e.color);
  }
  screen.globalAlpha = 1;
  for (i = 0; i < rings.length; i++) {
    e = rings[i];
    var rr = e.r + (e.maxR - e.r) * (1 - e.life / e.max);
    screen.globalAlpha = max(0, e.life / e.max);
    circle(screen, e.x, e.y, rr, e.color);
  }
  screen.globalAlpha = 1;
  for (i = 0; i < beams.length; i++) {
    e = beams[i];
    screen.globalAlpha = max(0, e.life / e.max);
    line(screen, e.x1, e.y1, e.x2, e.y2, e.color, 1);
    screen.globalAlpha = 1;
  }
  for (i = 0; i < flashes.length; i++) {
    e = flashes[i];
    screen.globalAlpha = max(0, e.life / e.max) * .5;
    fill(screen, e.x, e.y, e.w, e.h, e.color);
  }
  screen.globalAlpha = 1;
  for (i = 0; i < texts.length; i++) {
    e = texts[i];
    screen.globalAlpha = min(1, e.life * 2);
    text(e.text, e.x, e.y, e.color);
  }
  screen.globalAlpha = 1;
}

/* ---------------- HUD, cards, utility ---------------- */
var towerGrid = {}, preview = null;
var musicOpen = false, paused = false, lastTime = 0, dtGlobal = 0;
var perkOpen = false;

function drawHUD() {
  fill(screen, 0, 0, 100, 12, 1);
  fill(screen, 0, 11, 100, 1, 3);
  text('L' + lives, 17, 3, 7);
  text('C' + coins, 50, 3, 7);
  text('W' + wave, 83, 3, 7);
  text('G' + gems, 83, 10, 13);
}
function drawCards(now) {
  for (var i = 0; i < 15; i++) {
    var col = i % 5, row = floor(i / 5);
    var x = col * 20 + 1, y = CARD_TOP + row * 19;
    var isWave = i === 14;
    var locked = !isWave && !unlocked[i];
    var bg = locked ? 1 : (selected === i || (isWave && !waveActive && nextWaveTimer <= 0) ? 3 : 2);
    fill(screen, x, y, 18, 17, bg);
    if (!isWave && !locked) {
      screen.globalAlpha = .16;
      fill(screen, x, y, 18, 17, TOWER_TYPES[i].pc);
      screen.globalAlpha = 1;
    }
    var border = locked ? 3 : (selected === i ? 7 : 1);
    fill(screen, x, y, 18, 1, border);
    fill(screen, x, y + 16, 18, 1, border);
    fill(screen, x, y, 1, 17, border);
    fill(screen, x + 17, y, 1, 17, border);
    if (isWave) {
      var cx = x + 9, cy = y + 7;
      var pulse = (!waveActive && nextWaveTimer <= 0) ? (sin(now / 180) + 1) * 1.2 : 0;
      screen.fillStyle = PAL[waveActive ? 3 : 6];
      screen.beginPath();
      screen.moveTo(cx - 3 - pulse, cy - 5);
      screen.lineTo(cx + 5 + pulse, cy);
      screen.lineTo(cx - 3 - pulse, cy + 5);
      screen.closePath();
      screen.fill();
      screen.fillStyle = PAL[7];
      screen.beginPath();
      screen.moveTo(cx - 1 - pulse, cy - 3);
      screen.lineTo(cx + 3 + pulse, cy);
      screen.lineTo(cx - 1 - pulse, cy + 3);
      screen.closePath();
      screen.fill();
      var wt = waveActive ? '...' : nextWaveTimer > 0 ? String(M.ceil(nextWaveTimer)) : 'GO';
      text(wt, x + 9, y + 11, waveActive ? 3 : 7);
    } else {
      var def = TOWER_TYPES[i];
      if (locked) screen.globalAlpha = .42;
      drawSprite(screen, def.sprites[0], x + 4, y + 1, 10);
      screen.globalAlpha = 1;
      if (locked) {
        text('W' + def.unlock, x + 9, y + 11, 3);
        fill(screen, x + 14, y + 2, 2, 2, 7);
        fill(screen, x + 13, y + 4, 4, 3, 7);
      } else {
        text('' + def.cost, x + 9, y + 11, coins >= def.cost ? 7 : 3);
      }
    }
  }
}
function drawUtility() {
  fill(screen, 0, UTIL_TOP, 100, UTIL_H, 1);
  fill(screen, 0, UTIL_TOP, 100, 1, 2);
  fill(screen, 25, UTIL_TOP + 1, 1, UTIL_H - 1, 3);
  fill(screen, 50, UTIL_TOP + 1, 1, UTIL_H - 1, 3);
  fill(screen, 75, UTIL_TOP + 1, 1, UTIL_H - 1, 3);
  text('SPD x' + speed, 12, UTIL_TOP + 4, speed > 1 ? 7 : 8);
  text(paused ? 'RESUME' : 'PAUSE', 37, UTIL_TOP + 4, paused ? 7 : 8);
  text('MUSIC', 62, UTIL_TOP + 4, musicOpen ? 7 : 8);
  text(music.muted ? 'SND OFF' : 'SND ON', 88, UTIL_TOP + 4, music.muted ? 3 : 8);
  if (music.playing && !music.muted) fill(screen, 82, UTIL_TOP + 3, 2, 2, 13);
}
function drawSelectedInfo() {
  if (waveActive || gameOver || selected < 0 || selected > 13) return;
  var d = TOWER_TYPES[selected];
  var info = d.n + ' ' + d.cost + ' R' + d.range + (d.air ? ' AIR' : ' GND');
  fill(screen, 0, 153, 100, 9, 1);
  fill(screen, 0, 153, 100, 1, 3);
  text(info, 50, 155, 7);
}
function drawBanner() {
  if (!bannerText || bannerLife <= 0) return;
  var w = bannerText.length * 4 + 8;
  var y = 66;
  screen.globalAlpha = min(1, bannerLife * 3);
  fill(screen, 50 - w / 2, y, w, 9, 1);
  fill(screen, 50 - w / 2, y, w, 1, bannerColor);
  fill(screen, 50 - w / 2, y + 8, w, 1, bannerColor);
  text(bannerText, 50, y + 2, bannerColor);
  screen.globalAlpha = 1;
}
function drawPause() {
  screen.globalAlpha = .75;
  fill(screen, 0, 0, 100, 238, 1);
  screen.globalAlpha = 1;
  text('PAUSED', 50, 92, 19, 2);
  text('TAP PAUSE TO RESUME', 50, 114, 7);
  text('L' + lives + '  C' + coins + '  W' + wave, 50, 130, 7);
}
function drawSpellPopup() {
  if (!spellPopup) return;
  screen.globalAlpha = .82;
  fill(screen, 0, 0, 100, 238, 1);
  screen.globalAlpha = 1;
  var sp = SPELLS[spellPopup.type];
  fill(screen, 12, 84, 76, 46, 2);
  fill(screen, 12, 84, 76, 1, sp.color);
  fill(screen, 12, 130, 76, 1, 3);
  fill(screen, 12, 84, 1, 46, sp.color);
  fill(screen, 88, 84, 1, 46, 3);
  text(spellPopup.title, 50, 93, sp.color, 2);
  text('NEW SPELL', 50, 101, 7);
  // description wrapped at ~18 chars per line
  var desc = spellPopup.text;
  var lines = [];
  while (desc.length > 18) {
    var cut = desc.lastIndexOf(' ', 18);
    if (cut < 0) cut = 18;
    lines.push(desc.slice(0, cut));
    desc = desc.slice(cut + 1);
  }
  lines.push(desc);
  var y = 110;
  for (var l = 0; l < lines.length; l++) text(lines[l], 50, y + l * 7, 8);
  text('TAP TO ACTIVATE', 50, 110 + lines.length * 7 + 6, 3);
}
function drawMusicPanel() {
  screen.globalAlpha = .74;
  fill(screen, 0, 0, 100, 238, 1);
  screen.globalAlpha = 1;
  fill(screen, MP.x, MP.y, MP.w, MP.h, 2);
  fill(screen, MP.x, MP.y, MP.w, 1, 7);
  fill(screen, MP.x, MP.y + MP.h - 1, MP.w, 1, 3);
  text('MUSIC', 50, MP.y + 6, 7, 2);
  var nm = music.name ? cleanName(music.name) : 'NO TRACK';
  text(truncate(nm, 18), 50, MP.y + 20, 8);
  var st = music.muted ? 'MUTED' : music.playing ? 'PLAYING' : 'PAUSED';
  text(st, 50, MP.y + 27, music.playing && !music.muted ? 13 : 3);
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
var PP = { x: 6, y: 40, w: 88, h: 155 };
var PB = {
  dmg: { x: 12, y: 72, w: 30, h: 10 },
  hp:  { x: 52, y: 72, w: 30, h: 10 },
  coins:{ x: 12, y: 96, w: 30, h: 10 },
  close:{ x: 52, y: 132, w: 30, h: 10 }
};
function drawPerkShop() {
  screen.globalAlpha = .75;
  fill(screen, 0, 0, 100, 238, 1);
  screen.globalAlpha = 1;
  fill(screen, PP.x, PP.y, PP.w, PP.h, 2);
  fill(screen, PP.x, PP.y, PP.w, 1, 7);
  fill(screen, PP.x, PP.y + PP.h - 1, PP.w, 1, 3);
  text('PERKS', 50, PP.y + 6, 7, 2);
  text('GEMS ' + gems, 50, PP.y + 15, 13);
  // Dmg
  fill(screen, PB.dmg.x, PB.dmg.y, PB.dmg.w, PB.dmg.h, 1);
  text('DMG+' + perkLvl.dmg, PB.dmg.x + 15, PB.dmg.y + 3, 7);
  var cd = perkLvl.dmg < 5 ? PERK_COST_DMG[perkLvl.dmg] : 0;
  text(cd ? cd : 'MAX', PB.dmg.x + 15, PB.dmg.y + 10, gems >= cd ? 7 : 3);
  // Hp
  fill(screen, PB.hp.x, PB.hp.y, PB.hp.w, PB.hp.h, 1);
  text('HP+' + perkLvl.hp, PB.hp.x + 15, PB.hp.y + 3, 7);
  var ch = perkLvl.hp < 5 ? PERK_COST_HP[perkLvl.hp] : 0;
  text(ch ? ch : 'MAX', PB.hp.x + 15, PB.hp.y + 10, gems >= ch ? 7 : 3);
  // Coins
  fill(screen, PB.coins.x, PB.coins.y, PB.coins.w, PB.coins.h, 1);
  text('C$+' + perkLvl.coins, PB.coins.x + 15, PB.coins.y + 3, 7);
  var cc = perkLvl.coins < 5 ? PERK_COST_COINS[perkLvl.coins] : 0;
  text(cc ? cc : 'MAX', PB.coins.x + 15, PB.coins.y + 10, gems >= cc ? 7 : 3);
  fill(screen, PB.close.x, PB.close.y, PB.close.w, PB.close.h, 1);
  text('CLOSE', PB.close.x + 15, PB.close.y + 3, 8);
  text('PERMANENT UPGRADES', 50, PP.y + 120, 3);
  text('SURVIVE RUNS', 50, PP.y + 128, 3);
}
function drawCombo() {
  if (combo < 2 || comboTimer <= 0) return;
  screen.globalAlpha = min(1, comboTimer);
  text('COMBO x' + combo, 50, 142, 13, 2);
  screen.globalAlpha = 1;
}
function drawGameOver() {
  screen.globalAlpha = .84;
  fill(screen, 0, 0, 100, 238, 1);
  screen.globalAlpha = 1;
  text('GAME OVER', 50, 70, 19, 2);
  text('WAVE ' + wave, 50, 92, 7);
  text('TAP TO RESTART', 50, 108, 8);
  if (music.playing) text('MUSIC KEEPS PLAYING', 50, 124, 3);
}
function render(now) {
  screen.setTransform(1, 0, 0, 1, 0, 0);
  fill(screen, 0, 0, W, H, 1);
  var sx = 0, sy = 0;
  if (shake > .5) { sx = (rand() - .5) * shake; sy = (rand() - .5) * shake; }
  screen.save();
  screen.translate(sx | 0, sy | 0);
  screen.drawImage(mapCanvas, 0, MAP_Y);
  drawZoneLocks();
  drawTownHalls();
  drawBuildHints();
  drawTowers();
  drawSpells();
  drawEnemies(now);
  drawProjectiles();
  drawEffects();
  screen.restore();
  drawHUD();
  drawCards(now);
  drawUtility();
  drawSelectedInfo();
  drawBanner();
  if (paused) drawPause();
  if (musicOpen) drawMusicPanel();
  if (perkOpen) drawPerkShop();
  if (spellPopup) drawSpellPopup();
  drawCombo();
  if (gameOver) drawGameOver();
}

/* ---------------- input ---------------- */
function handlePerkClick(x, y) {
  if (!inRect(PP, x, y)) { perkOpen = false; return; }
  if (inRect(PB.dmg, x, y)) buyPerk('dmg');
  else if (inRect(PB.hp, x, y)) buyPerk('hp');
  else if (inRect(PB.coins, x, y)) buyPerk('coins');
  else if (inRect(PB.close, x, y)) perkOpen = false;
}
function buyPerk(which) {
  var lvl = perkLvl[which];
  if (lvl >= 5) { banner('PERK MAXED', 19); return; }
  var cost = which === 'dmg' ? PERK_COST_DMG[lvl] :
             which === 'hp'  ? PERK_COST_HP[lvl] : PERK_COST_COINS[lvl];
  if (gems < cost) { banner('NEED ' + cost + ' GEMS', 19); return; }
  gems -= cost;
  perkLvl[which]++;
  if (which === 'dmg') perkDmg++; else if (which === 'hp') perkHp++; else perkCoins++;
  saveMeta();
  banner('PERK UP: ' + which.toUpperCase(), 13);
  burst(50, 100, [6, 7, 13], 14, 30);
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
    if (nativeCall('setVolume', v | 0) === null) {
      ensureAudioFallback();
      if (audioEl) audioEl.volume = v / 100;
    }
  }
}
function buildTower(row, col, x, y) {
  var def = TOWER_TYPES[selected];
  if (coins < def.cost) { floatText(x, y, 'NEED ' + def.cost, 3); return; }
  var t = {
    type: selected, level: 0, mode: 0, spent: 0, x: col * 10 + 5, y: row * 10 + 17,
    cd: 0, flash: 0, row: row, col: col
  };
  t.hp = def.hp * perkMult('hp');
  towers.push(t);
  towerGrid[row * 10 + col] = t;
  grid[row * 10 + col] = 5;
  towersBuilt++;
  checkAch();
  coins -= def.cost;
  floatText(t.x, t.y - 6, '-' + def.cost, 3);
  ring(t.x, t.y, 6, def.pc);
  burst(t.x, t.y, [def.pc, 7], 10, 26);
  sfxBuild();
}
function upgradeTower(t) {
  var def = TOWER_TYPES[t.type];
  if (t.level >= MAX_LEVEL) { floatText(t.x, t.y - 8, 'MAX', 7); return; }
  var cost = floor(def.cost * (t.level + 1) * .8);
  if (coins < cost) { floatText(t.x, t.y - 8, 'NEED ' + cost, 3); return; }
  coins -= cost;
  t.spent += cost;
  t.level++;
  t.hp = def.hp * perkMult('hp') * (1 + 0.5 * t.level);
  floatText(t.x, t.y - 8, 'LV' + (t.level + 1), 6);
  ring(t.x, t.y, 8 + 2 * t.level, 7);
  burst(t.x, t.y, [6, 7, 8], 14, 26);
  preview = { x: t.x, y: t.y, range: def.range + 4 * t.level, life: 1.6 };
  sfxUpgrade();
}
function pointerUp(e) {
  var r = cv.getBoundingClientRect();
  var x = (e.clientX - r.left) * W / r.width;
  var y = (e.clientY - r.top) * H / r.height;
  e.preventDefault();
  if (gameOver) { location.reload(); return; }
  if (spellPopup) {
    applySpell(spellPopup.type);
    spellPopup = null;
    return;
  }
  if (perkOpen) { handlePerkClick(x, y); return; }
  if (y < 12 && x >= 70) { perkOpen = !perkOpen; musicOpen = false; return; }
  if (musicOpen) { handleMusicClick(x, y); return; }
  if (y >= UTIL_TOP) {
    if (x < 25) {
      speed = speed % 3 + 1;
      banner('SPEED x' + speed, 6);
    } else if (x < 50) {
      paused = !paused;
      banner(paused ? 'PAUSED' : 'RESUMED', paused ? 3 : 7);
    } else if (x < 75) {
      musicOpen = true;
      refreshMusic();
    } else {
      toggleMute();
    }
    return;
  }
  if (y >= CARD_TOP) {
    var c = floor(x / 20), rr = floor((y - CARD_TOP) / 19);
    if (c < 0 || c > 4 || rr < 0 || rr > 2) return;
    var idx = rr * 5 + c;
    if (idx === 14) {
      if (waveActive) banner('WAVE IN PROGRESS', 19);
      else startWave();
      return;
    }
    if (!unlocked[idx]) {
      banner('UNLOCK AT WAVE ' + TOWER_TYPES[idx].unlock, 19);
      return;
    }
    selected = idx;
    return;
  }
  // tap a spell orb on the map
  if (y >= MAP_Y && y < MAP_Y + 150) {
    for (var si = 0; si < spells.length; si++) {
      var sb = spells[si];
      if (sb.taken) continue;
      if (hypot(x - sb.x, y - (MAP_Y + sb.y)) < 10) {
        activateSpell(sb.type);
        return;
      }
    }
  }
  var row = floor((y - MAP_Y) / 10), col = floor(x / 10);
  if (row < 0 || row > 14 || col < 0 || col > 9) return;
  var cell = row * 10 + col;
  var t = towerGrid[cell];
  if (t) {
    if (t.level >= MAX_LEVEL) {
      // max-level tap cycles targeting mode
      t.mode = (t.mode + 1) % 5;
      banner('TARGET: ' + targetName(t), 7);
    } else {
      upgradeTower(t);
    }
    return;
  }
  if (grid[cell] !== 0) { floatText(x, y, 'BLOCKED', 3); return; }
  if (!canBuild(row, col)) {
    var need = col <= 1 ? 3 : col >= 8 ? 6 : zoneOfRow(row) === 2 ? 3 : 6;
    floatText(x, y, 'WAVE ' + need, 19);
    return;
  }
  buildTower(row, col, x, y);
}
cv.addEventListener('pointerup', pointerUp);

/* ---------------- loop + boot ---------------- */
function frame(now) {
  requestAnimationFrame(frame);
  var dt = lastTime ? min(.05, (now - lastTime) / 1000) : .016;
  lastTime = now;
  dtGlobal = dt;
  if (!paused && !musicOpen && !gameOver && !perkOpen) {
    for (var s = 0; s < speed; s++) update(dt);
    updateBanner(dt);
    if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }
    if (preview) {
      preview.life -= dt;
      if (preview.life <= 0) preview = null;
    }
  }
  try {
    render(now);
  } catch (err) {
    window.__lastErr = (err && err.stack) || String(err);
  }
}
document.addEventListener('visibilitychange', function () {
  paused = document.hidden;
  lastTime = 0;
});
window.addEventListener('resize', function () { lastTime = 0; });
/* Small local debug/QA hook. It is not linked from the UI. */
window.__grim = {
  state: function () {
    return {
      coins: coins, lives: lives, wave: wave, selected: selected, speed: speed,
      zones: zonesUnlocked, wings: wingsUnlocked, towers: towers.length,
      enemies: enemies.length, queue: queue.length, waveActive: waveActive,
      unlocked: unlocked.slice(), musicOpen: musicOpen,
      gems: gems, perk: perkLvl, combo: combo,
      music: { playing: music.playing, muted: music.muted, name: music.name, volume: music.volume }
    };
  },
  jump: function (n) { wave = max(0, n | 0); coins = max(coins, 4000); checkUnlocks(); },
  coins: function (n) { coins += n; },
  build: function (type, row, col) {
    selected = type;
    if (grid[row * 10 + col] === 0 && !towerGrid[row * 10 + col]) {
      buildTower(row, col, col * 10 + 5, row * 10 + 17);
    }
  },
  buildAny: function (type) {
    selected = type;
    for (var row = 0; row < 15; row++) {
      for (var col = 0; col < 10; col++) {
        if (grid[row * 10 + col] === 0 && !towerGrid[row * 10 + col] && canBuild(row, col)) {
          buildTower(row, col, col * 10 + 5, row * 10 + 17);
          return [row, col];
        }
      }
    }
    return null;
  },
  gridAt: function (row, col) {
    return { grid: grid[row * 10 + col], tower: !!towerGrid[row * 10 + col], can: canBuild(row, col) };
  },
  findBuildable: function () {
    for (var row = 10; row < 15; row++) for (var col = 2; col < 8; col++) {
      if (grid[row * 10 + col] === 0 && !towerGrid[row * 10 + col] && canBuild(row, col)) return [row, col];
    }
    return null;
  },
  giveGems: function (n) { gems += n; saveMeta(); },
  givePerk: function (which) {
    if (perkLvl[which] >= 5) return;
    perkLvl[which]++;
    if (which === 'dmg') perkDmg++; else if (which === 'hp') perkHp++; else perkCoins++;
    saveMeta();
  },
  spawn: function (type) { spawnEnemy(type); },
  start: function () { if (!waveActive) startWave(); },
  clear: function () { enemies = []; queue = []; waveActive = false; nextWaveTimer = 0; },
  tick: function (seconds) { for (var i = 0; i < seconds * 60; i++) update(1 / 60); },
  openMusic: function () { musicOpen = true; refreshMusic(); },
  closeMusic: function () { musicOpen = false; }
};
banner('TAP CARD + GRASS', 8);
banner('ZONE 2 WAVE 3', 3);
refreshMusic();
loadMeta();
requestAnimationFrame(frame);

})();

