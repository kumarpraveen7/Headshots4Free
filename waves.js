(function () {
  'use strict';
  var MARGIN = 28, SAFE = 150;

  var NAMES = {
    1: 'FIRST CONTACT', 2: 'DRIFT ZONE', 3: 'CROSSFIRE', 4: 'SPLITTER STORM',
    5: 'OVERLORD', 6: 'THE SWARM', 7: 'PINCER', 8: 'GUN LINE',
    9: 'FRACTURE', 10: 'OVERLORD II'
  };
  var CYCLE = ['THE SWARM', 'CROSSFIRE', 'SPLITTER STORM', 'PINCER', 'GUN LINE', 'FRACTURE', 'DRIFT STORM'];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function edgePoint(world, edge, along) {
    var w = world.w || 960, h = world.h || 640;
    switch (edge) {
      case 0: return { x: along * w, y: MARGIN };
      case 1: return { x: w - MARGIN, y: along * h };
      case 2: return { x: along * w, y: h - MARGIN };
      default: return { x: MARGIN, y: along * h };
    }
  }

  function farEnough(p, pl) {
    var dx = p.x - pl.x, dy = p.y - pl.y;
    return dx * dx + dy * dy >= (SAFE + 5) * (SAFE + 5);
  }

  // Random point on an edge (optionally fixed edge), never within SAFE px of player.
  function spawnPoint(world, edge) {
    var pl = world.player || { x: (world.w || 960) / 2, y: (world.h || 640) / 2 };
    for (var i = 0; i < 40; i++) {
      var e = (edge === undefined || i > 20) ? Math.floor(Math.random() * 4) : edge;
      var p = edgePoint(world, e, rnd(0.04, 0.96));
      if (farEnough(p, pl)) return p;
    }
    // fallback: farthest corner
    var w = world.w || 960, h = world.h || 640, best = null, bd = -1;
    [[MARGIN, MARGIN], [w - MARGIN, MARGIN], [MARGIN, h - MARGIN], [w - MARGIN, h - MARGIN]].forEach(function (c) {
      var d = (c[0] - pl.x) * (c[0] - pl.x) + (c[1] - pl.y) * (c[1] - pl.y);
      if (d > bd) { bd = d; best = { x: c[0], y: c[1] }; }
    });
    return best;
  }

  // Wave recipes: counts, duration, style. Returns {c:{type:count}, dur, style}
  function recipe(n) {
    var k = Math.max(0, n - 10), s = 1 + 0.1 * k; // endless scaling factor
    var r;
    switch (n) {
      case 1: r = { c: { chaser: 6 }, dur: 9, style: 'trickle' }; break;
      case 2: r = { c: { chaser: 6, drifter: 3 }, dur: 11, style: 'trickle' }; break;
      case 3: r = { c: { chaser: 5, drifter: 2, shooter: 3 }, dur: 12, style: 'trickle' }; break;
      case 4: r = { c: { chaser: 5, drifter: 2, shooter: 1, splitter: 3 }, dur: 13, style: 'trickle' }; break;
      case 5: r = { c: { boss: 1, chaser: 6, drifter: 2 }, dur: 14, style: 'boss' }; break;
      case 6: r = { c: { chaser: 22, drifter: 3 }, dur: 14, style: 'burst' }; break;
      case 7: r = { c: { chaser: 8, drifter: 4, shooter: 3, splitter: 2 }, dur: 14, style: 'pincer' }; break;
      case 8: r = { c: { shooter: 7, drifter: 5, chaser: 6 }, dur: 15, style: 'trickle' }; break;
      case 9: r = { c: { splitter: 7, chaser: 8, drifter: 3, shooter: 2 }, dur: 15, style: 'burst' }; break;
      case 10: r = { c: { boss: 1, shooter: 4, chaser: 8, splitter: 2 }, dur: 16, style: 'boss' }; break;
      default: {
        var themes = [
          { c: { chaser: 22, drifter: 4 }, style: 'burst' },
          { c: { shooter: 8, drifter: 5, chaser: 8 }, style: 'trickle' },
          { c: { splitter: 8, chaser: 8, shooter: 3 }, style: 'burst' },
          { c: { chaser: 12, drifter: 5, shooter: 4, splitter: 4 }, style: 'pincer' },
          { c: { shooter: 9, splitter: 4, drifter: 6 }, style: 'trickle' },
          { c: { splitter: 9, chaser: 10, shooter: 3 }, style: 'burst' },
          { c: { drifter: 14, chaser: 8, shooter: 3 }, style: 'trickle' }
        ];
        var th = themes[(n - 11) % themes.length];
        r = { c: {}, dur: 16 + Math.min(8, k * 0.4), style: th.style };
        Object.keys(th.c).forEach(function (t) { r.c[t] = Math.round(th.c[t] * s); });
        if (n % 5 === 0) {
          r.c.boss = 1 + Math.floor(n / 15);
          r.style = 'boss';
        }
      }
    }
    return r;
  }

  function build(n, world) {
    n = Math.max(1, n | 0);
    var r = recipe(n), events = [];
    var list = [];
    Object.keys(r.c).forEach(function (t) { for (var i = 0; i < r.c[t]; i++) list.push(t); });
    // shuffle
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    }
    var dur = r.dur, t0 = 0.5;

    function add(t, type, p) { events.push({ t: Math.round(t * 100) / 100, type: type, x: p.x, y: p.y }); }

    if (r.style === 'boss') {
      // bosses first, escorts trickle in after
      var bosses = list.filter(function (t) { return t === 'boss'; });
      var rest = list.filter(function (t) { return t !== 'boss'; });
      bosses.forEach(function (t, bi) { add(1.5 + bi * 4, t, spawnPoint(world)); });
      rest.forEach(function (t, idx) { add(t0 + 3 + (idx / rest.length) * dur, t, spawnPoint(world)); });
    } else if (r.style === 'burst') {
      // groups of 3-6 from one edge at once
      var t = t0, idx = 0;
      while (idx < list.length) {
        var size = Math.min(list.length - idx, 3 + Math.floor(Math.random() * 4));
        var edge = Math.floor(Math.random() * 4);
        for (var g = 0; g < size; g++) add(t + g * 0.12, list[idx + g], spawnPoint(world, edge));
        idx += size;
        t += dur / Math.max(1, Math.ceil(list.length / 4.5)) * rnd(0.8, 1.2);
      }
    } else if (r.style === 'pincer') {
      // pairs from opposite edges
      var tp = t0, ix = 0;
      while (ix < list.length) {
        var e1 = Math.floor(Math.random() * 4), e2 = (e1 + 2) % 4;
        add(tp, list[ix++], spawnPoint(world, e1));
        if (ix < list.length) add(tp + 0.05, list[ix++], spawnPoint(world, e2));
        tp += dur / Math.max(1, list.length / 2) * rnd(0.8, 1.2);
      }
    } else {
      // trickle: evenly spaced with jitter, ramping a little faster toward the end
      var m = list.length;
      list.forEach(function (type, idx) {
        var f = m > 1 ? idx / (m - 1) : 0;
        add(t0 + (Math.pow(f, 0.85) * dur) + rnd(-0.2, 0.2), type, spawnPoint(world));
      });
    }

    events.forEach(function (e) { if (e.t < 0.3) e.t = 0.3; });
    events.sort(function (a, b) { return a.t - b.t; });
    return events;
  }

  function name(n) {
    n = Math.max(1, n | 0);
    if (NAMES[n]) return NAMES[n];
    var base = CYCLE[(n - 11) % CYCLE.length];
    return n % 5 === 0 ? 'OVERLORD ' + n + ': ' + base : base;
  }

  window.Waves = { build: build, name: name };
})();
