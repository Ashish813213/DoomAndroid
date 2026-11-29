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
