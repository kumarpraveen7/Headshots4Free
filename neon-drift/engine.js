// engine.js — window.Engine: canvas, input, loop, state machine, waves, collisions.
(function () {
  'use strict';
  const W = 960, H = 640, HI_KEY = 'neondrift_hi';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let scale = 1, dpr = 1;

  function loadHi() { try { return parseInt(localStorage.getItem(HI_KEY), 10) || 0; } catch (e) { return 0; } }
  function saveHi(v) { try { localStorage.setItem(HI_KEY, String(v)); } catch (e) {} }

  const input = { up: false, down: false, left: false, right: false, mouseX: W / 2, mouseY: H / 2, firing: false, dash: false };
  let dashQueued = false;

  function newWorld(state) {
    return {
      w: W, h: H, time: 0, player: Entities.createPlayer(W / 2, H / 2),
      enemies: [], bullets: [], enemyBullets: [], particles: [], pickups: [],
      score: 0, wave: 0, combo: 1, comboTimer: 0, shake: 0,
      state: state || 'menu', highScore: loadHi(),
    };
  }
  let world = newWorld('menu');
  let spawns = [], waveTime = 0, bannerTime = 0, bannerText = '', clock = 0, prevHi = 0;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    const vw = window.innerWidth, vh = window.innerHeight;
    scale = Math.min(vw / W, vh / H);
    const cw = Math.floor(W * scale), ch = Math.floor(H * scale);
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
  }
  window.addEventListener('resize', resize);
  resize();
  canvas.style.cursor = 'none';

  function startRun() {
    try { Sfx.init(); } catch (e) {}
    world = newWorld('playing');
    prevHi = world.highScore;
    startWave(1);
  }
  function startWave(n) {
    world.wave = n;
    spawns = (Waves.build(n, world) || []).slice().sort((a, b) => a.t - b.t);
    waveTime = 0;
    world.state = 'playing';
    try { Sfx.play('wave'); } catch (e) {}
  }
  function togglePause() {
    if (world.state === 'playing') world.state = 'paused';
    else if (world.state === 'paused') world.state = 'playing';
  }

  const keyMap = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
  window.addEventListener('keydown', (e) => {
    try { Sfx.init(); } catch (err) {}
    if (keyMap[e.code]) { input[keyMap[e.code]] = true; e.preventDefault(); }
    if (e.code === 'Space') { if (!e.repeat) dashQueued = true; e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    if (e.code === 'KeyM') { try { Sfx.setMuted(!Sfx.muted); } catch (err) {} }
  });
  window.addEventListener('keyup', (e) => { if (keyMap[e.code]) input[keyMap[e.code]] = false; });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.firing = false;
    if (world.state === 'playing') world.state = 'paused';
  });
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (W / r.width);
    input.mouseY = (e.clientY - r.top) * (H / r.height);
  }
  canvas.addEventListener('mousemove', toLogical);
  canvas.addEventListener('mousedown', (e) => {
    toLogical(e);
    if (e.button !== 0) return;
    if (world.state === 'menu' || world.state === 'gameover') { startRun(); return; }
    if (world.state === 'paused') { world.state = 'playing'; return; }
    input.firing = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) input.firing = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function hit(a, b) { const dx = a.x - b.x, dy = a.y - b.y, r = a.r + b.r; return dx * dx + dy * dy < r * r; }
  function alive(e) { return !e.dead; }

  function hurtPlayer() {
    const p = world.player;
    if (p.invuln > 0) return;
    p.hp -= 1; p.invuln = 1;
    world.shake = Math.max(world.shake, 10);
    world.combo = 1; world.comboTimer = 0;
    try { Sfx.play('hurt'); } catch (e) {}
    Entities.spawnParticles(world, p.x, p.y, '#3cf2ff', 16, 220);
    if (p.hp <= 0) gameOver();
  }
  function gameOver() {
    world.state = 'gameover';
    world.newBest = world.score > prevHi;
    if (world.score >= world.highScore) world.highScore = world.score;
    if (world.newBest) saveHi(world.score);
    world.shake = 20;
    Entities.spawnParticles(world, world.player.x, world.player.y, '#3cf2ff', 60, 400);
    try { Sfx.play('gameover'); } catch (e) {}
  }

  function collisions() {
    const p = world.player;
    for (const b of world.bullets) {
      if (b.dead) continue;
      for (const e of world.enemies) {
        if (e.dead || !hit(b, e)) continue;
        b.dead = true;
        e.hp -= b.dmg || 1; e.flash = 0.1;
        try { Sfx.play('hit'); } catch (err) {}
        if (e.hp <= 0) {
          e.dead = true;
          world.score += Math.round((e.score || 10) * world.combo);
          if (world.comboTimer > 0) world.combo = Math.min(8, world.combo + 1);
          world.comboTimer = 2;
          if (world.score > world.highScore) world.highScore = world.score;
          Entities.onEnemyDeath(e, world);
          try { Sfx.play('explode'); } catch (err) {}
          world.shake = Math.max(world.shake, e.type === 'boss' ? 18 : 5);
        }
        break;
      }
    }
    if (world.state !== 'playing') return;
    for (const e of world.enemies) if (!e.dead && hit(e, p)) { hurtPlayer(); if (world.state !== 'playing') return; }
    for (const b of world.enemyBullets) if (!b.dead && hit(b, p)) {
      if (p.invuln <= 0) b.dead = true;
      hurtPlayer(); if (world.state !== 'playing') return;
    }
    for (const pk of world.pickups) if (!pk.dead && hit(pk, p)) {
      pk.dead = true;
      if (pk.kind === 'heal') p.hp = Math.min(p.maxHp, p.hp + 1);
      else if (pk.kind === 'power') p.power = Math.min(3, (p.power || 1) + 1);
      try { Sfx.play('pickup'); } catch (err) {}
    }
  }

  function updateEntities(dt) {
    for (const b of world.bullets) Entities.updateBullet(b, dt, world);
    for (const e of world.enemies) { if (e.flash > 0) e.flash -= dt; Entities.updateEnemy(e, dt, world); }
    for (const b of world.enemyBullets) Entities.updateBullet(b, dt, world);
    for (const pk of world.pickups) Entities.updatePickup(pk, dt, world);
  }
  function updateParticles(dt) { for (const pt of world.particles) Entities.updateParticle(pt, dt); }
  function filterDead() {
    world.enemies = world.enemies.filter(alive);
    world.bullets = world.bullets.filter(alive);
    world.enemyBullets = world.enemyBullets.filter(alive);
    world.particles = world.particles.filter(alive);
    world.pickups = world.pickups.filter(alive);
  }

  function update(dt) {
    clock += dt;
    const s = world.state;
    if (s === 'playing' || s === 'waveclear') {
      world.time += dt;
      input.dash = dashQueued; dashQueued = false;
      Entities.updatePlayer(world.player, input, dt, world);
      input.dash = false;
      if (s === 'playing') {
        waveTime += dt;
        while (spawns.length && spawns[0].t <= waveTime) {
          const sp = spawns.shift();
          world.enemies.push(Entities.createEnemy(sp.type, sp.x, sp.y));
        }
      }
      updateEntities(dt);
      collisions();
      if (world.comboTimer > 0) { world.comboTimer -= dt; if (world.comboTimer <= 0) { world.comboTimer = 0; world.combo = 1; } }
      filterDead();
      if (world.state === 'playing' && !spawns.length && !world.enemies.length) {
        world.state = 'waveclear';
        bannerTime = 0;
        bannerText = Waves.name(world.wave + 1);
        try { Sfx.play('wave'); } catch (e) {}
      } else if (world.state === 'waveclear') {
        bannerTime += dt;
        if (bannerTime >= 2) startWave(world.wave + 1);
      }
    } else {
      dashQueued = false;
    }
    if (s !== 'paused') { updateParticles(dt); world.particles = world.particles.filter(alive); }
    world.shake = Math.max(0, world.shake - dt * 30);
  }

  function draw() {
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.fillStyle = '#07060f';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (world.shake > 0 && world.state !== 'paused') {
      ctx.translate((Math.random() * 2 - 1) * world.shake, (Math.random() * 2 - 1) * world.shake);
    }
    UI.drawBackground(ctx, world, clock);
    if (world.state !== 'menu') {
      for (const pk of world.pickups) Entities.drawPickup(ctx, pk, world);
      for (const pt of world.particles) Entities.drawParticle(ctx, pt);
      for (const b of world.bullets) Entities.drawBullet(ctx, b);
      for (const e of world.enemies) Entities.drawEnemy(ctx, e);
      if (world.state !== 'gameover') Entities.drawPlayer(ctx, world.player, world);
      for (const b of world.enemyBullets) Entities.drawBullet(ctx, b);
    }
    ctx.restore();
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    switch (world.state) {
      case 'menu': UI.drawMenu(ctx, world, clock); break;
      case 'playing': UI.drawHUD(ctx, world); break;
      case 'waveclear': UI.drawHUD(ctx, world); UI.drawWaveBanner(ctx, world, bannerText, Math.min(1, bannerTime / 2)); break;
      case 'paused': UI.drawHUD(ctx, world); UI.drawPaused(ctx, world); break;
      case 'gameover': UI.drawGameOver(ctx, world, clock); break;
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    UI.drawCrosshair(ctx, input.mouseX, input.mouseY, clock);
  }

  let last = 0;
  function frame(ts) {
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts;
    try { update(dt); draw(); } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  }

  window.Engine = {
    get world() { return world; }, input,
    start: startRun, togglePause,
  };
  requestAnimationFrame(frame);
})();
