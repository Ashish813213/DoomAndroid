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
