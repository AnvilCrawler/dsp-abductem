// ABDUCTEM — zero-dependency WebAudio chiptune music + procedural SFX engine.
(function () {
  'use strict';

  function makeAudio() {
    var ctx = null;
    var master = null, musicBus = null, sfxBus = null;
    var noiseBuf = null;
    var muted = false;
    var timer = null;
    var current = null; // { name, def, gain, step, nextTime, stopAt }
    var pendingFade = []; // gains to disconnect after fade

    var LOOKAHEAD = 0.15, TICK_MS = 40;
    var STEPS_PER_BAR = 16, BARS = 4;

    // ---------- helpers ----------
    function alive() { return !!(ctx && master); }

    function ensureNoise() {
      if (noiseBuf || !ctx) return noiseBuf;
      var len = Math.floor(ctx.sampleRate * 1.0);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return noiseBuf;
    }

    // osc voice: oscillator -> gain envelope -> dest
    function osc(type, freq, t0, dur, peak, dest, opts) {
      opts = opts || {};
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (opts.glide) o.frequency.exponentialRampToValueAtTime(opts.glide, t0 + dur);
      var atk = opts.attack != null ? opts.attack : 0.005;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      var out = opts.filter ? applyFilter(g, opts.filter, t0, dest) : g;
      out.connect(dest);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
      return { osc: o, gain: g };
    }

    function applyFilter(node, f, t0, dest) {
      var bq = ctx.createBiquadFilter();
      bq.type = f.type || 'lowpass';
      bq.frequency.setValueAtTime(f.freq, t0);
      if (f.glide) bq.frequency.exponentialRampToValueAtTime(f.glide, t0 + (f.dur || 0.3));
      if (f.q != null) bq.Q.value = f.q;
      node.connect(bq);
      return bq;
    }

    // noise burst voice: buffer source -> optional filter -> gain env -> dest
    function noise(t0, dur, peak, dest, f, sweepTo, fFrom) {
      var src = ctx.createBufferSource();
      src.buffer = ensureNoise();
      src.loop = true;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      var out = g;
      if (f) {
        var bq = ctx.createBiquadFilter();
        bq.type = f;
        bq.frequency.setValueAtTime(fFrom || 800, t0);
        if (sweepTo) bq.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
        g.connect(bq);
        out = bq;
      }
      out.connect(dest);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
      return src;
    }

    function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

    // ---------- pattern generators ----------
    // Deterministic pseudo-random per track step so loops are stable.
    function seeded(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

    function scaleNotes(base, penta) { return penta.map(function (s) { return base + s; }); }

    // ---------- track definitions ----------
    var TRACKS = {
      title: {
        bpm: 90,
        chords: [0, 7, 9, 5], // G A B? whimsical: I V vi IV degrees (semitone roots rel G)
        roots: [55, 55, 57, 53], // G2 G2 A2 F2
        scale: [0, 2, 4, 7, 9], leadBase: 79, // G pentatonic
        gen: function (bar, step, track, t, dt) {
          var spb = dt * 60 / track.bpm / 4;
          var p = bar * 16 + step;
          // triangle lead: pentatonic with rests
          if (step % 2 === 0 && seeded(p * 3 + 1) > 0.45) {
            var d = [0, 2, 4, 2, 7, 4, 9, 7][Math.floor(seeded(p * 7 + 2) * 8)] % 12;
            var oct = seeded(p * 11) > 0.8 ? 12 : 0;
            osc('triangle', midiHz(track.leadBase + d + oct), t, spb * 1.7, 0.14, track.gain.gainNode);
          }
          // sparse square arp
          if (step % 8 === 0) {
            var arp = [0, 4, 7, 12];
            for (var i = 0; i < 3; i++) {
              osc('square', midiHz(track.roots[bar] + 24 + arp[i]), t + i * spb * 2, spb * 1.5, 0.035, track.gain.gainNode);
            }
          }
          // triangle bass roots
          if (step === 0 || step === 8) {
            osc('triangle', midiHz(track.roots[bar]), t, spb * 7, 0.18, track.gain.gainNode);
          }
        }
      },
      farmside: {
        bpm: 105,
        chordsI: [0, 3, 4, 3], // I IV V IV
        scale: [0, 2, 4, 7, 9], leadBase: 72, // C pentatonic
        gen: function (bar, step, track, t, dt) {
          var spb = dt * 60 / track.bpm / 4;
          var p = bar * 16 + step;
          var deg = track.chordsI[bar];
          var rootMidi = 48 + deg; // C3-ish
          // silly lead: 8th/quarter mix
          var isQ = step % 4 === 0, isE = step % 2 === 0;
          if ((isQ || isE) && seeded(p * 5 + 3) > 0.35) {
            var pool = [0, 2, 4, 7, 9, 12, 4, 2, 7, 0];
            var d = pool[Math.floor(seeded(p * 13 + 7) * pool.length)];
            osc('triangle', midiHz(track.leadBase + d), t, spb * (isQ ? 1.8 : 0.9), 0.12, track.gain.gainNode);
          }
          // square 8th arp following chord
          if (step % 2 === 0) {
            var chordTones = [deg, deg + 4, deg + 7, deg + 12];
            osc('square', midiHz(60 + chordTones[(step / 2) % 4]), t, spb * 0.8, 0.03, track.gain.gainNode);
          }
          // lowpass saw bass root/fifth
          if (step === 0 || step === 6 || step === 8 || step === 14) {
            var fifth = (step === 6 || step === 14) ? 7 : 0;
            osc('sawtooth', midiHz(rootMidi + fifth), t, spb * 3.5, 0.16, track.gain.gainNode,
              { filter: { type: 'lowpass', freq: 380, q: 4 } });
          }
          // noise hats on offbeats
          if (step % 2 === 1) noise(t, 0.04, 0.05, track.gain.gainNode, 'highpass', null, 6000);
          // kick + sub on beats 1 & 3
          if (step === 0 || step === 8) {
            osc('triangle', 150, t, 0.12, 0.25, track.gain.gainNode, { glide: 45 });
            osc('sine', 55, t, 0.18, 0.22, track.gain.gainNode);
          }
        }
      },
      murder: {
        bpm: 132,
        scale: [0, 3, 5, 7, 10], leadBase: 69, // A minor pentatonic
        gen: function (bar, step, track, t, dt) {
          var spb = dt * 60 / track.bpm / 4;
          var p = bar * 16 + step;
          var roots = [45, 45, 48, 43]; // A2 A2 C2 G2
          var root = roots[bar];
          // urgent 16th arp
          var tones = [0, 3, 7, 10, 12, 10, 7, 3];
          osc('square', midiHz(57 + tones[step % 8]), t, spb * 0.6, 0.035, track.gain.gainNode);
          // tense lead stabs
          if (step % 4 === 2 && seeded(p * 3 + 5) > 0.5) {
            var d = track.scale[Math.floor(seeded(p * 17 + 1) * 5)];
            osc('triangle', midiHz(track.leadBase + 12 + d), t, spb * 1.2, 0.1, track.gain.gainNode);
          }
          // bass root/fifth
          if (step === 0 || step === 4 || step === 8 || step === 12) {
            var fifth = (step === 4 || step === 12) ? 7 : 0;
            osc('sawtooth', midiHz(root + fifth), t, spb * 3, 0.17, track.gain.gainNode,
              { filter: { type: 'lowpass', freq: 340, q: 5 } });
          }
          // hats
          if (step % 2 === 1) noise(t, 0.035, 0.045, track.gain.gainNode, 'highpass', null, 7000);
          // kick + sub
          if (step === 0 || step === 8) {
            osc('triangle', 155, t, 0.11, 0.26, track.gain.gainNode, { glide: 42 });
            osc('sine', 50, t, 0.16, 0.24, track.gain.gainNode);
          }
        }
      }
    };

    // ---------- scheduler ----------
    function scheduleTick() {
      if (!alive() || !current) return;
      var now = ctx.currentTime;
      var spb = 60 / current.def.bpm / 4;
      try {
        while (current.nextTime < now + LOOKAHEAD) {
          var totalSteps = STEPS_PER_BAR * BARS;
          var s = current.step % totalSteps;
          var bar = Math.floor(s / STEPS_PER_BAR);
          current.def.gen(bar, s % STEPS_PER_BAR, current, current.nextTime, 60 / current.def.bpm);
          current.nextTime += spb;
          current.step++;
        }
      } catch (e) { /* never let scheduler throw */ }
      if (current && current.stopAt != null && now >= current.stopAt) {
        try { current.gain.gainNode.disconnect(); } catch (e2) {}
        if (current.timerKill) clearTimeout(current.timerKill);
        current = null;
      }
      drainPending(now);
    }

    function drainPending(now) {
      for (var i = pendingFade.length - 1; i >= 0; i--) {
        if (now >= pendingFade[i].until) {
          try { pendingFade[i].node.disconnect(); } catch (e) {}
          pendingFade.splice(i, 1);
        }
      }
    }

    function startTrack(name) {
      var def = TRACKS[name];
      if (!def || !alive()) return;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 0.6);
      g.connect(musicBus);
      var live = Object.create(def); // inherits bpm/scale/gen; carries live gain
      live.gain = { gainNode: g };
      live.step = 0;
      live.nextTime = ctx.currentTime + 0.05;
      live.stopAt = null;
      live.name = name;
      live.def = def;
      current = live;
      if (!timer) timer = setInterval(scheduleTick, TICK_MS);
    }

    // ---------- public API ----------
    function initAudio() {
      if (ctx) {
        try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) {}
        return;
      }
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0.0001 : 0.8;
        master.connect(ctx.destination);
        musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
        sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
        ensureNoise();
        if (ctx.state === 'suspended') ctx.resume();
      } catch (e) { ctx = null; master = null; }
    }

    function playMusic(name) {
      if (!alive()) return;
      try {
        if (current && current.name === name) return;
        if (current) {
          var old = current;
          var t = ctx.currentTime;
          old.gain.gainNode.gain.cancelScheduledValues(t);
          old.gain.gainNode.gain.setValueAtTime(Math.max(old.gain.gainNode.gain.value, 0.0001), t);
          old.gain.gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
          old.stopAt = t + 0.65;
          pendingFade.push({ node: old.gain.gainNode, until: t + 0.7 });
          current = null;
        }
        startTrack(name);
      } catch (e) { current = null; }
    }

    function toggleMute() {
      muted = !muted;
      if (alive()) {
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setTargetAtTime(muted ? 0.0001 : 0.8, ctx.currentTime, 0.02);
        } catch (e) {}
      }
      return muted;
    }

    function isMuted() { return muted; }

    // ---------- SFX ----------
    var SFX = {
      gunshot: function (t) {
        noise(t, 0.15, 0.5, sfxBus, 'lowpass', 300, 2500);
        osc('sine', 90, t, 0.2, 0.45, sfxBus, { glide: 40 });
      },
      chicken_idle: function (t) {
        peep(t, 1400); peep(t + 0.11, 1750);
      },
      cow_idle: function (t) {
        var o = osc('sawtooth', 110, t, 0.7, 0.16, sfxBus, { glide: 90, attack: 0.06, filter: { type: 'lowpass', freq: 600, q: 2 } });
        var lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 5; lg.gain.value = 6;
        lfo.connect(lg); lg.connect(o.osc.frequency);
        lfo.start(t); lfo.stop(t + 0.75);
      },
      goat_idle: function (t) {
        var o = osc('square', 300, t, 0.6, 0.1, sfxBus, { glide: 220, attack: 0.04, filter: { type: 'lowpass', freq: 1400, q: 3 } });
        var lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.type = 'triangle'; lfo.frequency.value = 14; lg.gain.value = 22;
        lfo.connect(lg); lg.connect(o.osc.frequency);
        lfo.start(t); lfo.stop(t + 0.65);
      },
      human_cursing: function (t) {
        curse(t, 350, 900, 0.14); curse(t + 0.2, 700, 300, 0.16); curse(t + 0.42, 500, 1000, 0.13);
      },
      cow_abduct: function (t) {
        osc('sine', 200, t, 0.5, 0.2, sfxBus, { glide: 800 });
        cow_idle(t + 0.45);
      },
      goat_abduct: function (t) {
        osc('square', 320, t, 0.45, 0.1, sfxBus, { glide: 1300, filter: { type: 'lowpass', freq: 2200, q: 2 } });
        goat_idle(t + 0.4);
      },
      chicken_abduct: function (t) {
        for (var i = 0; i < 5; i++) peep(t + i * 0.08, 1200 + i * 220);
      },
      beam_on: function (t) {
        var o = osc('sine', 300, t, 0.4, 0.12, sfxBus, { glide: 500 });
        var lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 18; lg.gain.value = 15;
        lfo.connect(lg); lg.connect(o.osc.frequency);
        lfo.start(t); lfo.stop(t + 0.45);
      },
      beam_off: function (t) { osc('sine', 500, t, 0.35, 0.1, sfxBus, { glide: 220 }); },
      beam_hold: function (t) {
        osc('triangle', 420, t, 0.09, 0.08, sfxBus, { glide: 520 });
        osc('triangle', 480, t + 0.12, 0.09, 0.07, sfxBus, { glide: 380 });
      },
      movement_woosh: function (t, v) {
        var amp = 0.04 + 0.12 * v;
        noise(t, 0.18, amp, sfxBus, 'bandpass', 400 + 2600 * v, 2000);
      },
      hay_heal: function (t) {
        var n = [76, 79, 83, 88];
        for (var i = 0; i < 4; i++) osc('sine', midiHz(n[i]), t + i * 0.07, 0.25, 0.09, sfxBus);
      },
      crow_caw: function (t) {
        osc('sawtooth', 900, t, 0.14, 0.09, sfxBus, { glide: 400, filter: { type: 'bandpass', freq: 1200, q: 2 } });
        osc('sawtooth', 800, t + 0.2, 0.16, 0.09, sfxBus, { glide: 350, filter: { type: 'bandpass', freq: 1100, q: 2 } });
      },
      ship_hit: function (t) {
        osc('square', 800, t, 0.15, 0.12, sfxBus);
        osc('square', 1200, t, 0.15, 0.1, sfxBus);
        osc('sine', 180, t, 0.4, 0.12, sfxBus);
      },
      points: function (t) {
        osc('square', 1046, t, 0.07, 0.08, sfxBus);
        osc('square', 1568, t + 0.07, 0.12, 0.08, sfxBus);
      },
      game_over: function (t) {
        var n = [69, 67, 65, 62, 57]; // A minor descent
        for (var i = 0; i < 5; i++) osc('triangle', midiHz(n[i]), t + i * 0.16, 0.3, 0.12, sfxBus);
      },
      ui_click: function (t) { osc('square', 660, t, 0.05, 0.06, sfxBus); },
      scarecrow_puff: function (t) { noise(t, 0.25, 0.18, sfxBus, 'bandpass', 300, 1500); },
      farmer_shout: function (t) { noise(t, 0.3, 0.2, sfxBus, 'bandpass', 600, 1600); },
      explosion: function (t) {
        noise(t, 0.6, 0.5, sfxBus, 'lowpass', 120, 4000);
        osc('sine', 70, t, 0.5, 0.4, sfxBus, { glide: 30 });
      }
    };

    function peep(t, f) {
      osc('sine', f, t, 0.07, 0.09, sfxBus, { glide: f * 0.8 });
    }

    function curse(t, f1, f2, dur) {
      var src = ctx.createBufferSource();
      src.buffer = ensureNoise(); src.loop = true;
      var bq = ctx.createBiquadFilter();
      bq.type = 'bandpass'; bq.Q.value = 4;
      bq.frequency.setValueAtTime(f1, t);
      bq.frequency.exponentialRampToValueAtTime(f2, t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bq); bq.connect(g); g.connect(sfxBus);
      src.start(t); src.stop(t + dur + 0.02);
    }

    function sfx(name, v) {
      if (!alive()) return;
      var fn = SFX[name];
      if (typeof fn !== 'function') return; // unknown names: ignore
      try { fn(ctx.currentTime + 0.01, typeof v === 'number' ? Math.min(Math.max(v, 0), 1) : 0.5); } catch (e) {}
    }

    return {
      initAudio: initAudio,
      playMusic: playMusic,
      sfx: sfx,
      toggleMute: toggleMute,
      isMuted: isMuted
    };
  }

  window.makeAudio = makeAudio;
})();
