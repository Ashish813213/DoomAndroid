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
