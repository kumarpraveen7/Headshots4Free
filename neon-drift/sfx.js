(function () {
  'use strict';

  var ctx = null, master = null, noiseBuf = null;
  var lastPlay = {};
  var MIN_GAP = { shoot: 0.06, hit: 0.03, dash: 0.1, pickup: 0.05 };

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = Sfx.muted ? 0 : 0.25;
      master.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 1);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ctx = null; return false; }
  }

  // Tone with frequency sweep and gain envelope.
  function tone(type, f0, f1, dur, vol, delay) {
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, f0, f1, delay) {
    var t = ctx.currentTime + (delay || 0);
    var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuf;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5, dur + 0.02);
  }

  var sounds = {
    shoot: function () {
      tone('square', 900 + Math.random() * 100, 220, 0.09, 0.18);
    },
    hit: function () {
      tone('triangle', 420, 160, 0.07, 0.28);
      noise(0.04, 0.2, 6000, 1500);
    },
    explode: function () {
      noise(0.45, 0.7, 3200, 120);
      tone('sawtooth', 160, 35, 0.4, 0.4);
    },
    pickup: function () {
      tone('square', 660, 660, 0.07, 0.2);
      tone('square', 880, 880, 0.07, 0.2, 0.07);
      tone('square', 1320, 1320, 0.12, 0.2, 0.14);
    },
    dash: function () {
      noise(0.18, 0.35, 800, 5000);
      tone('sine', 300, 900, 0.16, 0.2);
    },
    wave: function () {
      var n = [440, 554, 659, 880];
      for (var i = 0; i < n.length; i++) tone('square', n[i], n[i], 0.12, 0.2, i * 0.09);
      tone('triangle', 880, 880, 0.35, 0.25, 0.36);
    },
    hurt: function () {
      tone('sawtooth', 300, 60, 0.3, 0.45);
      noise(0.2, 0.4, 1800, 200);
    },
    gameover: function () {
      var n = [440, 392, 330, 262, 196];
      for (var i = 0; i < n.length; i++) tone('sawtooth', n[i], n[i] * 0.95, 0.25, 0.3, i * 0.2);
      tone('square', 98, 49, 0.7, 0.3, 1.0);
    }
  };

  var Sfx = {
    muted: false,
    init: function () {
      try {
        if (!ensure()) return;
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      } catch (e) {}
    },
    play: function (name) {
      try {
        if (!ctx || this.muted || !sounds[name]) return;
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
        var now = ctx.currentTime, gap = MIN_GAP[name] || 0;
        if (gap && lastPlay[name] !== undefined && now - lastPlay[name] < gap) return;
        lastPlay[name] = now;
        sounds[name]();
      } catch (e) {}
    },
    setMuted: function (m) {
      try {
        this.muted = !!m;
        if (master) master.gain.value = this.muted ? 0 : 0.25;
      } catch (e) {}
    }
  };

  window.Sfx = Sfx;
})();
