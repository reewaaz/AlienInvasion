/* ============================================================
   ALIEN INVASION — shared helpers + synthesized audio engine
   ============================================================ */
window.AI = window.AI || {};

(function () {
  'use strict';

  const AI = window.AI;
  const TAU = Math.PI * 2;

  AI.TAU = TAU;
  AI.clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  AI.lerp = (a, b, t) => a + (b - a) * t;
  AI.rand = (min, max) => min + Math.random() * (max - min);
  AI.randInt = (min, max) => Math.floor(AI.rand(min, max + 1));
  AI.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  AI.chance = (p) => Math.random() < p;
  AI.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  AI.dist2 = (ax, ay, bx, by) => {
    const dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  };
  AI.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  AI.easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  AI.pad = (n, len = 8) => String(Math.max(0, Math.floor(n))).padStart(len, '0');

  AI.COLORS = {
    cyan: '#5df6ff',
    mint: '#6dffc4',
    magenta: '#ff3bd4',
    violet: '#9a6bff',
    gold: '#ffd166',
    orange: '#ff9b5c',
    red: '#ff5470',
    white: '#f2ffff',
  };

  AI.hexToRgba = function (hex, alpha) {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const num = parseInt(h, 16);
    if (Number.isNaN(num)) return `rgba(255,255,255,${alpha})`;
    return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
  };

  const store = {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw === null ? fallback : raw;
      } catch (err) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, String(value));
      } catch (err) {
        /* storage unavailable — run without persistence */
      }
    },
  };
  AI.store = store;

  AI.prefersReducedMotion = false;
  try {
    AI.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (err) {
    AI.prefersReducedMotion = false;
  }

  /* ==========================================================
     AUDIO — every sound is synthesized at runtime
     ========================================================== */
  const Audio = {
    ctx: null,
    master: null,
    sfxBus: null,
    musicBus: null,
    noiseBuffer: null,
    muted: store.get('alienInvasion.muted', '0') === '1',
    musicOn: false,
    step: 0,
    nextNote: 0,
    timer: null,
    lastShoot: 0,
    ready: false,

    init() {
      if (this.ctx) {
        this.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;

      try {
        this.ctx = new Ctx();
      } catch (err) {
        return;
      }

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.64;
      this.master.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.55;
      this.sfxBus.connect(this.master);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.24;
      this.musicBus.connect(this.master);

      const length = Math.floor(this.ctx.sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;

      this.nextNote = this.ctx.currentTime + 0.08;
      this.timer = setInterval(() => this.scheduleMusic(), 110);
      this.ready = true;
      this.resume();
    },

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },

    setMuted(muted) {
      this.muted = !!muted;
      store.set('alienInvasion.muted', this.muted ? '1' : '0');
      if (this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.64, now, 0.03);
      }
      document.body.classList.toggle('muted', this.muted);
      const btn = document.getElementById('btn-mute');
      if (btn) {
        btn.setAttribute('aria-pressed', this.muted ? 'true' : 'false');
        btn.setAttribute('aria-label', this.muted ? 'Unmute sound' : 'Mute sound');
        btn.setAttribute('title', this.muted ? 'Unmute sound (M)' : 'Mute sound (M)');
      }
    },

    toggleMute() {
      this.init();
      this.setMuted(!this.muted);
    },

    setMusic(on) {
      this.musicOn = !!on;
      if (this.ctx) {
        this.nextNote = Math.max(this.nextNote, this.ctx.currentTime + 0.05);
        if (on) this.step = 0;
      }
    },

    tone(opts) {
      if (!this.ctx) return;
      const {
        type = 'sine', f0 = 440, f1 = f0, dur = 0.15, vol = 0.1,
        attack = 0.005, when = 0, dest = null,
      } = opts;
      const ctx = this.ctx;
      const t = ctx.currentTime + when;
      if (t < 0) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(18, f0), t);
      if (Math.abs(f1 - f0) > 0.01) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(attack, dur * 0.5));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(dest || this.sfxBus);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    },

    noise(opts) {
      if (!this.ctx || !this.noiseBuffer) return;
      const {
        dur = 0.3, vol = 0.15, cutoff = 1200, when = 0, rate = 1, dest = null,
      } = opts;
      const ctx = this.ctx;
      const t = ctx.currentTime + when;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = rate;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.max(80, cutoff), t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, cutoff * 0.16), t + dur);
      filter.Q.value = 0.9;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest || this.sfxBus);
      src.start(t, 0);
      src.stop(t + dur + 0.03);
    },

    /* ---------- game sounds ---------- */
    shoot() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastShoot < 0.045) return;
      this.lastShoot = now;
      this.tone({ type: 'sawtooth', f0: 1250, f1: 260, dur: 0.075, vol: 0.045 });
      this.tone({ type: 'square', f0: 2100, f1: 900, dur: 0.035, vol: 0.016 });
    },

    enemyShoot() {
      this.tone({ type: 'triangle', f0: 260, f1: 130, dur: 0.1, vol: 0.035 });
    },

    hit() {
      this.tone({ type: 'square', f0: 330, f1: 90, dur: 0.045, vol: 0.025 });
    },

    explosion(size = 1) {
      const s = AI.clamp(size, 0.5, 2);
      this.noise({ dur: 0.26 + s * 0.22, vol: 0.11 + s * 0.08, cutoff: 900 + s * 400, rate: 0.9 });
      this.tone({ type: 'sine', f0: 120 - s * 10, f1: 26, dur: 0.3 + s * 0.2, vol: 0.06 + s * 0.05 });
      this.tone({ type: 'sawtooth', f0: 180, f1: 40, dur: 0.18, vol: 0.025 });
    },

    powerup() {
      const notes = [660, 880, 1320];
      notes.forEach((f, i) => this.tone({
        type: 'triangle', f0: f, f1: f * 1.01, dur: 0.13, vol: 0.07, when: i * 0.065,
      }));
    },

    shieldBreak() {
      this.tone({ type: 'sine', f0: 1100, f1: 280, dur: 0.22, vol: 0.09 });
      this.noise({ dur: 0.18, vol: 0.07, cutoff: 5000, rate: 1.4 });
    },

    damage() {
      this.tone({ type: 'sawtooth', f0: 160, f1: 44, dur: 0.32, vol: 0.13 });
      this.noise({ dur: 0.3, vol: 0.12, cutoff: 700 });
    },

    dash() {
      this.noise({ dur: 0.22, vol: 0.08, cutoff: 3400, rate: 1.5 });
      this.tone({ type: 'sine', f0: 240, f1: 1100, dur: 0.16, vol: 0.045 });
    },

    bomb() {
      this.tone({ type: 'sine', f0: 90, f1: 22, dur: 0.9, vol: 0.2 });
      this.noise({ dur: 0.85, vol: 0.2, cutoff: 3000, rate: 0.8 });
      this.tone({ type: 'sawtooth', f0: 700, f1: 90, dur: 0.45, vol: 0.06 });
    },

    wave() {
      [220, 330, 440].forEach((f, i) => this.tone({
        type: 'triangle', f0: f, f1: f, dur: 0.22, vol: 0.05, when: i * 0.1,
      }));
    },

    bossAlarm() {
      [0, 0.34, 0.68].forEach((when, i) => {
        const f = i % 2 === 0 ? 520 : 390;
        this.tone({ type: 'sawtooth', f0: f, f1: f * 0.98, dur: 0.3, vol: 0.05, when });
      });
      this.noise({ dur: 0.8, vol: 0.04, cutoff: 900 });
    },

    clear() {
      [440, 554, 659, 880].forEach((f, i) => this.tone({
        type: 'triangle', f0: f, f1: f, dur: 0.24, vol: 0.055, when: i * 0.09,
      }));
    },

    gameover() {
      [330, 247, 196, 110].forEach((f, i) => this.tone({
        type: 'sawtooth', f0: f, f1: f * 0.97, dur: 0.55, vol: 0.055, when: i * 0.22,
      }));
    },

    click() {
      this.tone({ type: 'square', f0: 680, f1: 360, dur: 0.05, vol: 0.035 });
    },

    /* ---------- procedural synthwave loop ---------- */
    scheduleMusic() {
      if (!this.ctx || !this.ready) return;
      if (!this.musicOn) {
        this.nextNote = this.ctx.currentTime + 0.1;
        return;
      }
      const eighth = 60 / 100 / 2; // 100 bpm, eighth notes
      while (this.nextNote < this.ctx.currentTime + 0.16) {
        this.playStep(this.step, Math.max(0, this.nextNote - this.ctx.currentTime));
        this.step = (this.step + 1) % 32;
        this.nextNote += eighth;
      }
    },

    playStep(step, when) {
      const bar = Math.floor(step / 8) % 4;
      const roots = [55, 43.65, 65.41, 49]; // A1, F1, C2, G1
      const root = roots[bar];
      const s = step % 8;

      // driving bass
      if (s === 0 || s === 3) {
        this.tone({
          type: 'triangle', f0: root, f1: root, dur: 0.42, vol: 0.075,
          when, dest: this.musicBus, attack: 0.01,
        });
      }
      if (s === 4) {
        this.tone({
          type: 'sawtooth', f0: root * 2, f1: root * 2, dur: 0.2, vol: 0.03,
          when, dest: this.musicBus, attack: 0.02,
        });
      }

      // sparse arpeggio
      if (step % 2 === 0 && (step % 8 === 2 || step % 8 === 5 || step % 8 === 7)) {
        const arp = [220, 261.63, 329.63, 392, 440, 523.25, 659.25, 783.99];
        const note = arp[(step * 3 + bar * 5) % arp.length];
        this.tone({
          type: 'sine', f0: note, f1: note, dur: 0.5, vol: 0.024,
          when, dest: this.musicBus, attack: 0.02,
        });
      }

      // wide pad every two bars
      if (step === 0 || step === 16) {
        const chord = [root * 4, root * 6, root * 8];
        chord.forEach((f, i) => this.tone({
          type: 'sawtooth', f0: f, f1: f, dur: 2.3, vol: 0.012,
          when, dest: this.musicBus, attack: 0.5,
        }));
        this.noise({
          dur: 2.0, vol: 0.015, cutoff: 400, when, dest: this.musicBus, rate: 0.5,
        });
      }
    },
  };

  AI.Audio = Audio;
  Audio.setMuted(Audio.muted);
})();
