// entities.js — NEON DRIFT entities (player, bullets, enemies, pickups, particles)
(function () {
  'use strict';
  var TAU = Math.PI * 2;
  function sfx(n) { try { if (window.Sfx && Sfx.play) Sfx.play(n); } catch (e) {} }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  var ACCEL = 2600, MAX_SPEED = 300, FRICTION = 9, DASH_SPEED = 820;

  function createPlayer(x, y) {
    return { x: x, y: y, vx: 0, vy: 0, r: 12, hp: 5, maxHp: 5, fireCooldown: 0, dashCooldown: 0,
      invuln: 0, angle: 0, power: 1, dead: false, dashTime: 0, trail: [], ghosts: [], trailTimer: 0 };
  }

  function updatePlayer(p, input, dt, world) {
    var ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    var ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    var len = Math.hypot(ax, ay);
    if (len > 0) { ax /= len; ay /= len; }
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.dashTime = Math.max(0, (p.dashTime || 0) - dt);

    p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);

    if (input.dash && p.dashCooldown <= 0) {
      var dx = ax, dy = ay;
      if (len === 0) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
      p.vx = dx * DASH_SPEED; p.vy = dy * DASH_SPEED;
      p.dashTime = 0.18; p.dashCooldown = 0.8;
      p.invuln = Math.max(p.invuln, 0.3);
      sfx('dash');
      spawnParticles(world, p.x, p.y, '#3cf2ff', 12, 160);
    }

    if (p.dashTime > 0) {
      p.ghosts.push({ x: p.x, y: p.y, angle: p.angle, life: 0.25 });
    } else {
      p.vx += ax * ACCEL * dt; p.vy += ay * ACCEL * dt;
      var f = Math.exp(-FRICTION * dt);
      if (len === 0) { p.vx *= f; p.vy *= f; } else { p.vx *= Math.exp(-3 * dt); p.vy *= Math.exp(-3 * dt); }
      var sp = Math.hypot(p.vx, p.vy);
      if (sp > MAX_SPEED) { p.vx *= MAX_SPEED / sp; p.vy *= MAX_SPEED / sp; }
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < p.r) { p.x = p.r; p.vx = 0; }
    if (p.x > world.w - p.r) { p.x = world.w - p.r; p.vx = 0; }
    if (p.y < p.r) { p.y = p.r; p.vy = 0; }
    if (p.y > world.h - p.r) { p.y = world.h - p.r; p.vy = 0; }

    for (var i = p.ghosts.length - 1; i >= 0; i--) { p.ghosts[i].life -= dt; if (p.ghosts[i].life <= 0) p.ghosts.splice(i, 1); }
    p.trailTimer += dt;
    if (p.trailTimer > 0.016) {
      p.trailTimer = 0;
      p.trail.push({ x: p.x - Math.cos(p.angle) * 12, y: p.y - Math.sin(p.angle) * 12 });
      if (p.trail.length > 14) p.trail.shift();
    }

    if (input.firing && p.fireCooldown <= 0) {
      var lvl = clamp(p.power | 0, 1, 3);
      var nx = p.x + Math.cos(p.angle) * 16, ny = p.y + Math.sin(p.angle) * 16;
      var angles = lvl === 1 ? [0] : lvl === 2 ? [-0.09, 0.09] : [-0.2, -0.07, 0.07, 0.2];
      if (lvl === 3) angles.push(0);
      for (var k = 0; k < angles.length; k++) world.bullets.push(createBullet(nx, ny, p.angle + angles[k], 760, false));
      p.fireCooldown = lvl === 3 ? 0.1 : 0.12;
      p.vx -= Math.cos(p.angle) * 18; p.vy -= Math.sin(p.angle) * 18; // recoil
      sfx('shoot');
    }
  }

  function createBullet(x, y, angle, speed, fromEnemy) {
    return { x: x, y: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: fromEnemy ? 5 : 3.5, life: fromEnemy ? 5 : 1.4, dmg: 1, fromEnemy: !!fromEnemy, dead: false };
  }

  function updateBullet(b, dt, world) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.y < -20 || b.x > world.w + 20 || b.y > world.h + 20) b.dead = true;
  }

  var DEFS = {
    chaser:   { hp: 2,   r: 13, speed: 150, score: 100,  color: '#ff2bd6' },
    drifter:  { hp: 3,   r: 15, speed: 120, score: 150,  color: '#ff9a1f' },
    shooter:  { hp: 4,   r: 16, speed: 110, score: 250,  color: '#9dff3c' },
    splitter: { hp: 5,   r: 18, speed: 80,  score: 300,  color: '#a45cff' },
    boss:     { hp: 160, r: 52, speed: 70,  score: 5000, color: '#ff2b6a' }
  };

  function createEnemy(type, x, y) {
    var d = DEFS[type] || DEFS.chaser;
    var e = { type: type, x: x, y: y, vx: 0, vy: 0, r: d.r, hp: d.hp, maxHp: d.hp, speed: d.speed,
      score: d.score, color: d.color, dead: false, flash: 0, rot: Math.random() * TAU, t: 0,
      fireTimer: rand(1, 2), spawnT: 0.4 };
    if (type === 'drifter') { var a = Math.random() * TAU; e.vx = Math.cos(a) * d.speed; e.vy = Math.sin(a) * d.speed; }
    if (type === 'shooter') e.orbitDir = Math.random() < 0.5 ? -1 : 1;
    if (type === 'boss') { e.pattern = 0; e.patternTimer = 0; e.fireTimer = 1.5; }
    return e;
  }

  function steer(e, tx, ty, speed, dt, agility) {
    var dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
    var k = 1 - Math.exp(-agility * dt);
    e.vx += (dx / d * speed - e.vx) * k; e.vy += (dy / d * speed - e.vy) * k;
  }

  function updateEnemy(e, dt, world) {
    e.t += dt;
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
    if (e.spawnT > 0) e.spawnT -= dt;
    var p = world.player || { x: world.w / 2, y: world.h / 2 };
    var dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1;
    var ang = Math.atan2(dy, dx);

    switch (e.type) {
      case 'chaser':
        steer(e, p.x, p.y, e.speed, dt, 3.5);
        e.rot = Math.atan2(e.vy, e.vx);
        break;
      case 'drifter':
        e.rot += dt * 1.5;
        break;
      case 'shooter': {
        var want = 260;
        var radial = dist > want + 30 ? 1 : dist < want - 30 ? -1 : 0;
        var tx = Math.cos(ang) * radial - Math.sin(ang) * e.orbitDir * 0.8;
        var ty = Math.sin(ang) * radial + Math.cos(ang) * e.orbitDir * 0.8;
        steer(e, e.x + tx * 100, e.y + ty * 100, e.speed, dt, 2.5);
        e.rot = ang;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.spawnT <= 0) {
          e.fireTimer = rand(1.4, 2.2);
          world.enemyBullets.push(createBullet(e.x, e.y, ang, 260, true));
          spawnParticles(world, e.x + Math.cos(ang) * e.r, e.y + Math.sin(ang) * e.r, e.color, 4, 80);
        }
        break;
      }
      case 'splitter':
        steer(e, p.x + Math.sin(e.t * 2) * 60, p.y + Math.cos(e.t * 2) * 60, e.speed, dt, 1.5);
        e.rot += dt * 2;
        break;
      case 'boss': {
        steer(e, world.w / 2 + Math.cos(e.t * 0.5) * 250, world.h / 2 + Math.sin(e.t * 0.8) * 150, e.speed, dt, 1);
        e.rot += dt * (0.6 + (1 - e.hp / e.maxHp) * 1.2);
        e.patternTimer += dt;
        if (e.patternTimer > 6) { e.patternTimer = 0; e.pattern = (e.pattern + 1) % 3; }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          var i;
          if (e.pattern === 0) { // radial ring
            var n = 16;
            for (i = 0; i < n; i++) world.enemyBullets.push(createBullet(e.x, e.y, e.rot + i * TAU / n, 180, true));
            e.fireTimer = 1.1;
          } else if (e.pattern === 1) { // spiral
            for (i = 0; i < 3; i++) world.enemyBullets.push(createBullet(e.x, e.y, e.t * 3 + i * TAU / 3, 220, true));
            e.fireTimer = 0.09;
          } else { // aimed fan
            for (i = -2; i <= 2; i++) world.enemyBullets.push(createBullet(e.x, e.y, ang + i * 0.16, 280, true));
            e.fireTimer = 0.7;
          }
        }
        break;
      }
    }
    e.x += e.vx * dt; e.y += e.vy * dt;
    // walls
    if (e.x < e.r) { e.x = e.r; e.vx = Math.abs(e.vx); }
    if (e.x > world.w - e.r) { e.x = world.w - e.r; e.vx = -Math.abs(e.vx); }
    if (e.y < e.r) { e.y = e.r; e.vy = Math.abs(e.vy); }
    if (e.y > world.h - e.r) { e.y = world.h - e.r; e.vy = -Math.abs(e.vy); }
  }

  function onEnemyDeath(e, world) {
    spawnParticles(world, e.x, e.y, e.color, e.type === 'boss' ? 90 : 22, e.type === 'boss' ? 420 : 260);
    spawnParticles(world, e.x, e.y, '#ffffff', e.type === 'boss' ? 30 : 6, 180);
    if (e.type === 'splitter') {
      for (var i = 0; i < 2; i++) {
        var a = Math.random() * TAU;
        var c = createEnemy('chaser', e.x + Math.cos(a) * 12, e.y + Math.sin(a) * 12);
        c.r = 9; c.hp = c.maxHp = 1; c.score = 50; c.speed = 190; c.spawnT = 0;
        c.vx = Math.cos(a) * 200; c.vy = Math.sin(a) * 200;
        world.enemies.push(c);
      }
    }
    if (e.type === 'boss') {
      world.pickups.push(createPickup(e.x - 20, e.y, 'heal'));
      world.pickups.push(createPickup(e.x + 20, e.y, 'power'));
    } else if (Math.random() < 0.15) {
      world.pickups.push(createPickup(e.x, e.y, Math.random() < 0.5 ? 'heal' : 'power'));
    }
  }

  function createPickup(x, y, kind) {
    return { x: x, y: y, vx: 0, vy: 0, r: 10, kind: kind, life: 8, t: 0, dead: false };
  }
  function updatePickup(pk, dt, world) {
    pk.t += dt; pk.life -= dt;
    if (pk.life <= 0) { pk.dead = true; return; }
    var p = world.player;
    if (p) { // gentle magnet
      var dx = p.x - pk.x, dy = p.y - pk.y, d = Math.hypot(dx, dy);
      if (d < 110 && d > 0) { var s = (1 - d / 110) * 320 * dt; pk.x += dx / d * s; pk.y += dy / d * s; }
    }
  }

  function spawnParticles(world, x, y, color, count, speed) {
    count = count || 10; speed = speed || 200;
    for (var i = 0; i < count; i++) {
      var a = Math.random() * TAU, s = speed * (0.2 + Math.random() * 0.8);
      var life = rand(0.3, 0.8);
      world.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rand(1.2, 3),
        life: life, maxLife: life, color: color, dead: false });
    }
  }
  function updateParticle(pt, dt) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    var f = Math.exp(-3 * dt); pt.vx *= f; pt.vy *= f;
    pt.life -= dt; if (pt.life <= 0) pt.dead = true;
  }

  // ---------- drawing ----------
  function shipPath(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(18 * s, 0); ctx.lineTo(-11 * s, -11 * s); ctx.lineTo(-5 * s, 0); ctx.lineTo(-11 * s, 11 * s);
    ctx.closePath();
  }

  function drawPlayer(ctx, p, world) {
    var t = world ? world.time : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // engine trail
    for (var i = 1; i < p.trail.length; i++) {
      var a = i / p.trail.length;
      ctx.strokeStyle = 'rgba(60,242,255,' + (a * 0.5) + ')';
      ctx.lineWidth = a * 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y); ctx.lineTo(p.trail[i].x, p.trail[i].y); ctx.stroke();
    }
    // dash afterimages
    for (var g = 0; g < p.ghosts.length; g++) {
      var gh = p.ghosts[g];
      ctx.save(); ctx.translate(gh.x, gh.y); ctx.rotate(gh.angle);
      ctx.globalAlpha = gh.life / 0.25 * 0.5;
      ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 2; shipPath(ctx, 1); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    if (p.invuln > 0 && p.dashTime <= 0 && Math.floor(t * 20) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    // engine flame
    var fl = 8 + Math.random() * 6 + Math.hypot(p.vx, p.vy) * 0.03;
    ctx.shadowBlur = 16; ctx.shadowColor = '#ff9a1f';
    ctx.fillStyle = 'rgba(255,170,60,0.85)';
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-6 - fl, 0); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 20; ctx.shadowColor = '#3cf2ff';
    ctx.fillStyle = 'rgba(60,242,255,0.18)';
    shipPath(ctx, 1); ctx.fill();
    ctx.strokeStyle = '#3cf2ff'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(4, 0, 2.5, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function polyPath(ctx, n, r, off) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) { var a = (off || 0) + i * TAU / n; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath();
  }
  function starPath(ctx, n, r1, r2) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n, r = i % 2 ? r2 : r1; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath();
  }

  function drawEnemy(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    var sc = e.spawnT > 0 ? 1 - e.spawnT / 0.4 : 1;
    ctx.scale(sc, sc);
    var col = e.flash > 0 ? '#ffffff' : e.color;
    ctx.shadowBlur = e.type === 'boss' ? 30 : 16; ctx.shadowColor = col;
    ctx.strokeStyle = col; ctx.lineWidth = e.type === 'boss' ? 4 : 2.5; ctx.lineJoin = 'round';
    ctx.rotate(e.rot);
    var r = e.r;
    switch (e.type) {
      case 'chaser': polyPath(ctx, 3, r, 0); break;
      case 'drifter': polyPath(ctx, 4, r, Math.PI / 4); break;
      case 'shooter': polyPath(ctx, 6, r, 0); break;
      case 'splitter': ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(0, -r * 0.7); ctx.lineTo(-r, 0); ctx.lineTo(0, r * 0.7); ctx.closePath(); break;
      case 'boss': starPath(ctx, 7, r, r * 0.5); break;
      default: ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    }
    ctx.globalAlpha = e.flash > 0 ? 0.9 : 0.22; ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = 1; ctx.stroke();
    // inner detail
    ctx.lineWidth = 1.5;
    if (e.type === 'shooter') { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r + 6, 0); ctx.stroke(); }
    if (e.type === 'splitter') { ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(r * 0.5, 0); ctx.stroke(); }
    if (e.type === 'boss') {
      ctx.rotate(-e.rot * 2); polyPath(ctx, 6, r * 0.35, 0); ctx.stroke();
      ctx.restore(); ctx.save(); ctx.translate(e.x, e.y);
      // hp ring
      ctx.shadowBlur = 10; ctx.shadowColor = e.color; ctx.strokeStyle = e.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r + 12, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, e.hp / e.maxHp)); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullet(ctx, b) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (b.fromEnemy) {
      ctx.shadowBlur = 14; ctx.shadowColor = '#ff2bd6';
      ctx.fillStyle = '#ff6ae6'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.45, 0, TAU); ctx.fill();
    } else {
      var sp = Math.hypot(b.vx, b.vy) || 1, tl = 14;
      ctx.shadowBlur = 12; ctx.shadowColor = '#3cf2ff';
      ctx.strokeStyle = '#3cf2ff'; ctx.lineWidth = b.r * 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x - b.vx / sp * tl, b.y - b.vy / sp * tl); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = b.r * 0.7; ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticle(ctx, pt) {
    var a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a; ctx.fillStyle = pt.color;
    ctx.shadowBlur = 8; ctx.shadowColor = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (0.5 + a * 0.5), 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawPickup(ctx, pk, world) {
    if (pk.life < 2 && Math.floor(pk.life * 10) % 2 === 0) return;
    var col = pk.kind === 'heal' ? '#9dff3c' : '#ffd23c';
    var bob = Math.sin(pk.t * 4) * 3, pulse = 1 + Math.sin(pk.t * 6) * 0.1;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob); ctx.scale(pulse, pulse);
    ctx.shadowBlur = 18; ctx.shadowColor = col; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.save(); ctx.rotate(pk.t * 1.5); polyPath(ctx, 4, pk.r + 3, 0); ctx.stroke(); ctx.restore();
    ctx.fillStyle = col; ctx.lineWidth = 3;
    if (pk.kind === 'heal') { ctx.fillRect(-2, -6, 4, 12); ctx.fillRect(-6, -2, 12, 4); }
    else { ctx.beginPath(); ctx.moveTo(-5, -1); ctx.lineTo(0, -7); ctx.lineTo(5, -1); ctx.moveTo(-5, 5); ctx.lineTo(0, -1); ctx.lineTo(5, 5); ctx.stroke(); }
    ctx.restore();
  }

  window.Entities = {
    createPlayer: createPlayer, updatePlayer: updatePlayer,
    createBullet: createBullet, updateBullet: updateBullet,
    createEnemy: createEnemy, updateEnemy: updateEnemy, onEnemyDeath: onEnemyDeath,
    createPickup: createPickup, updatePickup: updatePickup,
    spawnParticles: spawnParticles, updateParticle: updateParticle,
    drawPlayer: drawPlayer, drawEnemy: drawEnemy, drawBullet: drawBullet,
    drawParticle: drawParticle, drawPickup: drawPickup
  };
})();
