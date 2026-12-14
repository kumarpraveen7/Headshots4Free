(function () {
  'use strict';

  var MAG = '#ff2bd6', CYAN = '#3cf2ff', WHITE = '#ffffff', BG = '#07060f';
  var FONT = '"SF Mono", Menlo, Consolas, "Courier New", monospace';

  function font(size, bold) { return (bold ? 'bold ' : '') + size + 'px ' + FONT; }
  function W(world) { return (world && world.w) || 960; }
  function H(world) { return (world && world.h) || 640; }

  // Glow text with ctx state saved/restored.
  function glowText(ctx, text, x, y, size, color, glow, align, bold, alpha) {
    ctx.save();
    ctx.font = font(size, bold !== false);
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.shadowColor = glow || color;
    ctx.shadowBlur = size * 0.6;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = size * 0.25;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function scanlines(ctx, w, h, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (var y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
    // moving bright band
    var by = ((t * 60) % (h + 120)) - 60;
    var g = ctx.createLinearGradient(0, by - 60, 0, by + 60);
    g.addColorStop(0, 'rgba(60,242,255,0)');
    g.addColorStop(0.5, 'rgba(60,242,255,0.05)');
    g.addColorStop(1, 'rgba(60,242,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, by - 60, w, 120);
    // vignette
    var v = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.9);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function dim(ctx, w, h, a) {
    ctx.save();
    ctx.fillStyle = 'rgba(7,6,15,' + a + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // deterministic pseudo random for stars
  function rnd(i) {
    var s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  var UI = {};

  UI.drawBackground = function (ctx, world, t) {
    var w = W(world), h = H(world);
    t = t || 0;
    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    var hor = h * 0.42;
    // sky gradient
    var sky = ctx.createLinearGradient(0, 0, 0, hor);
    sky.addColorStop(0, '#07060f');
    sky.addColorStop(1, '#1a0a33');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, hor);
    var floor = ctx.createLinearGradient(0, hor, 0, h);
    floor.addColorStop(0, '#12082a');
    floor.addColorStop(1, '#07060f');
    ctx.fillStyle = floor;
    ctx.fillRect(0, hor, w, h - hor);

    // parallax stars (3 layers), offset by player position when available
    var px = 0, py = 0;
    if (world && world.player) {
      px = (world.player.x - w / 2) / w;
      py = (world.player.y - h / 2) / h;
    }
    for (var layer = 0; layer < 3; layer++) {
      var count = 28 + layer * 14;
      var par = (layer + 1) * 6;
      var speed = (layer + 1) * 3;
      for (var i = 0; i < count; i++) {
        var seed = i + layer * 100;
        var sx = (rnd(seed) * w - px * par + t * speed * 0.3 + w * 4) % w;
        var sy = (rnd(seed + 7.3) * hor * 1.05 - py * par * 0.5 + h * 4) % hor;
        var tw = 0.5 + 0.5 * Math.sin(t * (1 + rnd(seed + 3) * 2) + seed);
        ctx.globalAlpha = (0.25 + 0.5 * tw) * (0.5 + layer * 0.25);
        ctx.fillStyle = (i % 5 === 0) ? CYAN : (i % 7 === 0 ? MAG : WHITE);
        var s = 0.8 + layer * 0.5;
        ctx.fillRect(sx, sy, s, s);
      }
    }
    ctx.globalAlpha = 1;

    // sun
    var sunR = 62, sunX = w / 2 + px * -14, sunY = hor - 8;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, hor);
    ctx.clip();
    var sg = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sg.addColorStop(0, '#ffb400');
    sg.addColorStop(0.5, MAG);
    sg.addColorStop(1, '#6a1bff');
    ctx.shadowColor = MAG;
    ctx.shadowBlur = 40;
    ctx.fillStyle = sg;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // horizon glow line
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = CYAN;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, hor);
    ctx.lineTo(w, hor);
    ctx.stroke();

    // perspective grid
    ctx.shadowBlur = 6;
    ctx.shadowColor = MAG;
    ctx.strokeStyle = MAG;
    ctx.lineWidth = 1;
    var vx = w / 2 - px * 40;
    var n = 22;
    for (var k = -n; k <= n; k++) {
      var bx = vx + k * (w / 9);
      ctx.globalAlpha = 0.14 + 0.3 * (1 - Math.abs(k) / n);
      ctx.beginPath();
      ctx.moveTo(vx + k * 6, hor);
      ctx.lineTo(bx + (bx - vx) * 1.5, h);
      ctx.stroke();
    }
    // horizontal lines scroll toward viewer
    var rows = 14;
    var phase = (t * 0.35) % 1;
    for (var r = 0; r < rows; r++) {
      var f = (r + phase) / rows;       // 0..1
      var yy = hor + (h - hor) * f * f; // perspective ease
      ctx.globalAlpha = 0.1 + 0.45 * f;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(w, yy);
      ctx.stroke();
    }
    ctx.restore();

    // subtle dim so gameplay stays readable
    dim(ctx, w, h, 0.28);
  };

  UI.drawHUD = function (ctx, world) {
    var w = W(world);
    var p = world.player;
    ctx.save();

    // HP pips
    if (p) {
      var max = p.maxHp || 5, hp = Math.max(0, p.hp);
      for (var i = 0; i < max; i++) {
        var x = 22 + i * 24, y = 26, on = i < hp;
        ctx.save();
        ctx.shadowColor = on ? CYAN : '#335';
        ctx.shadowBlur = on ? 12 : 0;
        ctx.strokeStyle = on ? CYAN : '#335a66';
        ctx.fillStyle = on ? CYAN : 'rgba(0,0,0,0)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 8, y);
        ctx.lineTo(x, y + 9);
        ctx.lineTo(x - 8, y);
        ctx.closePath();
        if (on) ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // low hp pulse
      if (hp <= 1 && hp > 0) {
        var a = 0.1 + 0.08 * Math.sin((world.time || 0) * 8);
        ctx.fillStyle = 'rgba(255,40,80,' + a + ')';
        ctx.fillRect(0, 0, w, H(world));
      }
    }

    // Score (top center)
    glowText(ctx, String(Math.floor(world.score || 0)).padStart(7, '0'), w / 2, 26, 28, WHITE, CYAN, 'center', true);

    // Combo
    var combo = world.combo || 1;
    if (combo > 1) {
      var pulse = 1 + 0.06 * Math.sin((world.time || 0) * 10);
      var col = combo >= 6 ? '#ffe14a' : MAG;
      glowText(ctx, 'x' + combo + ' COMBO', w / 2, 58, 18 * pulse, col, col, 'center', true);
      var frac = Math.max(0, Math.min(1, (world.comboTimer || 0) / 2));
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(w / 2 - 50, 72, 100, 3);
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 8;
      ctx.fillStyle = col;
      ctx.fillRect(w / 2 - 50, 72, 100 * frac, 3);
      ctx.restore();
    }

    // Wave + high score (right)
    glowText(ctx, 'WAVE ' + (world.wave || 0), w - 20, 24, 20, CYAN, CYAN, 'right', true);
    glowText(ctx, 'BEST ' + Math.floor(world.highScore || 0), w - 20, 48, 13, MAG, MAG, 'right', false, 0.9);

    // Dash cooldown bar under hp
    if (p) {
      var dc = p.dashCooldown || 0;
      var ready = dc <= 0;
      var frac2 = ready ? 1 : Math.max(0, 1 - dc / 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(14, 48, 80, 3);
      ctx.save();
      ctx.shadowColor = ready ? CYAN : MAG;
      ctx.shadowBlur = ready ? 8 : 0;
      ctx.fillStyle = ready ? CYAN : MAG;
      ctx.fillRect(14, 48, 80 * Math.min(1, frac2), 3);
      ctx.restore();
    }

    // mute hint (bottom left)
    var muted = !!(window.Sfx && window.Sfx.muted);
    glowText(ctx, '[M] ' + (muted ? 'SOUND OFF' : 'SOUND ON') + '   [P] PAUSE', 16, H(world) - 14, 11,
      muted ? '#ff6a8a' : '#7a8aa8', muted ? '#ff3366' : '#3cf2ff', 'left', false, 0.8);
    ctx.restore();
  };

  UI.drawMenu = function (ctx, world, t) {
    var w = W(world), h = H(world);
    t = t || 0;
    ctx.save();
    dim(ctx, w, h, 0.35);

    // title with chromatic wobble
    var cy = h * 0.24;
    var off = 3 + 2 * Math.sin(t * 2);
    var size = 84;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowText(ctx, 'NEON DRIFT', w / 2 - off, cy, size, 'rgba(255,43,214,0.9)', MAG, 'center', true);
    glowText(ctx, 'NEON DRIFT', w / 2 + off, cy, size, 'rgba(60,242,255,0.9)', CYAN, 'center', true);
    ctx.restore();
    glowText(ctx, 'NEON DRIFT', w / 2, cy, size, WHITE, '#ffffff', 'center', true, 0.9);

    glowText(ctx, '// TWIN-STICK ARENA SHOOTER //', w / 2, cy + 56, 14, CYAN, CYAN, 'center', false, 0.85);

    // controls panel
    var px = w / 2 - 230, py = h * 0.42, pw = 460, ph = 190;
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,30,0.6)';
    ctx.strokeStyle = CYAN;
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 1.5;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);
    ctx.restore();
    glowText(ctx, 'CONTROLS', w / 2, py + 22, 16, MAG, MAG, 'center', true);
    var rows = [
      ['WASD', 'Move'],
      ['MOUSE', 'Aim'],
      ['CLICK / HOLD', 'Fire'],
      ['SPACE', 'Dash'],
      ['P', 'Pause'],
      ['M', 'Mute']
    ];
    for (var i = 0; i < rows.length; i++) {
      var y = py + 52 + i * 24;
      glowText(ctx, rows[i][0], px + 150, y, 15, CYAN, CYAN, 'right', true);
      glowText(ctx, rows[i][1], px + 175, y, 15, '#dfe6ff', '#8899ff', 'left', false, 0.9);
    }

    // start prompt
    var blink = 0.55 + 0.45 * Math.sin(t * 4);
    glowText(ctx, 'CLICK TO START', w / 2, h * 0.84, 30, WHITE, MAG, 'center', true, blink);

    if (world && world.highScore > 0) {
      glowText(ctx, 'HIGH SCORE  ' + Math.floor(world.highScore), w / 2, h * 0.93, 15, '#ffe14a', '#ffb400', 'center', true, 0.9);
    }
    ctx.restore();
    scanlines(ctx, w, h, t);
  };

  UI.drawPaused = function (ctx, world) {
    var w = W(world), h = H(world);
    ctx.save();
    dim(ctx, w, h, 0.6);
    glowText(ctx, 'PAUSED', w / 2, h * 0.42, 72, WHITE, CYAN, 'center', true);
    glowText(ctx, 'PRESS P TO RESUME', w / 2, h * 0.42 + 64, 20, MAG, MAG, 'center', true, 0.6 + 0.4 * Math.sin((world.time || 0) * 5 + Date.now() / 300));
    glowText(ctx, 'WAVE ' + (world.wave || 0) + '   SCORE ' + Math.floor(world.score || 0), w / 2, h * 0.42 + 104, 14, CYAN, CYAN, 'center', false, 0.8);
    ctx.restore();
  };

  UI.drawGameOver = function (ctx, world, t) {
    var w = W(world), h = H(world);
    t = t || 0;
    ctx.save();
    dim(ctx, w, h, 0.7);

    var jitter = (Math.sin(t * 30) > 0.97) ? (Math.random() - 0.5) * 8 : 0;
    glowText(ctx, 'GAME OVER', w / 2 + jitter, h * 0.25, 80, '#ff3366', MAG, 'center', true);

    var score = Math.floor(world.score || 0);
    var best = Math.floor(world.highScore || 0);
    var newBest = (world.newBest !== undefined) ? !!world.newBest : (score > 0 && score >= best);

    glowText(ctx, 'SCORE', w / 2, h * 0.43, 16, CYAN, CYAN, 'center', false, 0.85);
    glowText(ctx, String(score), w / 2, h * 0.43 + 46, 56, WHITE, CYAN, 'center', true);
    glowText(ctx, 'REACHED WAVE ' + (world.wave || 0), w / 2, h * 0.43 + 92, 16, '#dfe6ff', '#8899ff', 'center', false, 0.85);

    if (newBest) {
      var s = 1 + 0.08 * Math.sin(t * 6);
      var hue = (t * 120) % 360;
      var col = 'hsl(' + hue + ',100%,65%)';
      ctx.save();
      ctx.translate(w / 2, h * 0.7);
      ctx.scale(s, s);
      glowText(ctx, '* NEW BEST *', 0, 0, 34, col, col, 'center', true);
      ctx.restore();
    } else {
      glowText(ctx, 'BEST ' + best, w / 2, h * 0.7, 20, MAG, MAG, 'center', true, 0.9);
    }

    var blink = 0.55 + 0.45 * Math.sin(t * 4);
    glowText(ctx, 'CLICK TO RESTART', w / 2, h * 0.86, 26, WHITE, MAG, 'center', true, blink);
    ctx.restore();
    scanlines(ctx, w, h, t);
  };

  UI.drawWaveBanner = function (ctx, world, text, progress) {
    var w = W(world), h = H(world);
    var p = Math.max(0, Math.min(1, progress || 0));
    // fade in over first 25%, hold, fade out last 25%
    var a = p < 0.25 ? p / 0.25 : (p > 0.75 ? (1 - p) / 0.25 : 1);
    a = Math.max(0, Math.min(1, a));
    var slide = (1 - Math.min(1, p / 0.25)) * 60;
    var y = h * 0.36;
    ctx.save();
    ctx.globalAlpha = a;
    // band
    var g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,43,214,0)');
    g.addColorStop(0.5, 'rgba(255,43,214,0.22)');
    g.addColorStop(1, 'rgba(60,242,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - 52, w, 104);
    ctx.restore();
    glowText(ctx, 'WAVE ' + ((world.wave || 0) + (world.state === 'waveclear' ? 1 : 0)), w / 2 - slide, y - 14, 40, CYAN, CYAN, 'center', true, a);
    glowText(ctx, String(text || '').toUpperCase(), w / 2 + slide, y + 28, 24, WHITE, MAG, 'center', true, a);
  };

  UI.drawCrosshair = function (ctx, x, y, t) {
    t = t || 0;
    var r = 11 + 1.5 * Math.sin(t * 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = MAG;
    ctx.shadowColor = MAG;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(t * 1.5);
    ctx.strokeStyle = CYAN;
    ctx.shadowColor = CYAN;
    ctx.beginPath();
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 2;
      ctx.moveTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
      ctx.lineTo(Math.cos(a) * (r + 9), Math.sin(a) * (r + 9));
    }
    ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.shadowColor = WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  window.UI = UI;
})();
