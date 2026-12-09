/* ============================================================
   ALIEN INVASION — game core
   ============================================================ */
(function () {
  'use strict';

  const AI = window.AI;
  const V = AI.Visuals;
  const Audio = AI.Audio;
  const { TAU, clamp, rand, randInt, pick, chance, pad, hexToRgba } = AI;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');

  const dom = {
    score: $('score-value'),
    best: $('best-value'),
    combo: $('combo'),
    comboValue: $('combo-value'),
    wave: $('wave-value'),
    waveSub: $('wave-sub'),
    hearts: $('hearts'),
    shields: $('shields'),
    bombs: $('bombs'),
    power: $('power-pips'),
    dash: $('dash-fill'),
    rapid: $('rapid-tag'),
    bossHud: $('boss-hud'),
    bossFill: $('boss-fill'),
    bossPercent: $('boss-percent'),
    bossPhase: $('boss-phase'),
    banner: $('banner'),
    bannerKicker: $('banner-kicker'),
    bannerTitle: $('banner-title'),
    bannerSub: $('banner-sub'),
    hint: $('hint'),
    menuBest: $('menu-best'),
    menuWave: $('menu-wave'),
    overScore: $('over-score'),
    overBest: $('over-best'),
    overWave: $('over-wave'),
    overKills: $('over-kills'),
    btnStart: $('btn-start'),
    btnResume: $('btn-resume'),
    btnPause: $('btn-pause'),
    btnMute: $('btn-mute'),
    btnPauseRestart: $('btn-pause-restart'),
    btnPauseMenu: $('btn-pause-menu'),
    btnOverRestart: $('btn-over-restart'),
    btnOverMenu: $('btn-over-menu'),
    touchDash: $('touch-dash'),
    touchNova: $('touch-nova'),
    screens: {
      start: $('screen-start'),
      pause: $('screen-pause'),
      over: $('screen-over'),
    },
  };

  /* ==========================================================
     DATA
     ========================================================== */
  const ENEMY_TYPES = {
    scout: { hp: 1, r: 15, score: 100, color: '#6dffc4' },
    weaver: { hp: 1, r: 16, score: 150, color: '#ff5dd9' },
    brute: { hp: 3, r: 22, score: 300, color: '#ff9b5c' },
    sniper: { hp: 2, r: 17, score: 250, color: '#b78bff' },
    ufo: { hp: 4, r: 27, score: 700, color: '#ffd166' },
  };
  AI.ENEMY_TYPES = ENEMY_TYPES;

  const WAVE_NAMES = [
    'FIRST CONTACT', 'THE SWARM', 'DEEP SIGNAL', 'HIVE MIND',
    'VOID RUN', 'BROKEN ORBIT', 'RED HORIZON', 'LAST LIGHT',
    'GHOST FREQUENCY', 'SINGULARITY',
  ];
  const waveName = (w) => (w % 5 === 0 ? 'MOTHERSHIP' : WAVE_NAMES[(w - 1) % WAVE_NAMES.length]);

  const DASH_CD = 1.35;
  const MAX_PARTICLES = 520;
  const STORAGE_BEST = 'alienInvasion.best';
  const STORAGE_WAVE = 'alienInvasion.bestWave';
  const STORAGE_MUTED = 'alienInvasion.muted';

  /* ==========================================================
     STATE
     ========================================================== */
  const G = {
    state: 'menu',
    time: 0,
    gameTime: 0,
    menuTime: 0,
    score: 0,
    best: Math.max(0, parseInt(AI.store.get(STORAGE_BEST, '0'), 10) || 0),
    bestWave: Math.max(1, parseInt(AI.store.get(STORAGE_WAVE, '1'), 10) || 1),
    wave: 1,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    comboPulse: 0,
    player: null,
    boss: null,
    bossDefeated: false,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    particles: [],
    pickups: [],
    rings: [],
    texts: [],
    afterimages: [],
    keys: Object.create(null),
    input: {
      mode: 'keys',
      x: 0,
      y: 0,
      down: false,
      active: false,
      touch: false,
      pointerId: null,
    },
    form: { cols: 0, rows: 0, spacing: 70, rowSpacing: 60, topY: 110, t: 0, baseX: 0 },
    diveTimer: 2,
    clearTimer: null,
    killsSinceDrop: 0,
    hitstop: 0,
    slowmo: 0,
    shake: 0,
    flash: 0,
    flashColor: '#ffffff',
    hintTimer: 0,
    overDelay: 0,
    deathFx: 0,
    deathFxTimer: 0,
    deathX: 0,
    deathY: 0,
    pad: null,
    padPrev: { dash: false, nova: false, pause: false, fire: false },
    idSeq: 0,
    bannerTimer: 0,
    hudCache: {},
    enemySfxCd: 0,
    lastBest: 0,
  };

  let lastTime = performance.now();
  let screenName = 'start';

  /* ==========================================================
     SMALL HELPERS
     ========================================================== */
  function setState(state) {
    G.state = state;
    document.body.dataset.state = state;
  }

  function showScreen(name) {
    screenName = name;
    for (const key of Object.keys(dom.screens)) {
      const el = dom.screens[key];
      const active = key === name;
      el.classList.toggle('active', active);
      el.setAttribute('aria-hidden', active ? 'false' : 'true');
    }
  }

  function blurFocus() {
    const active = document.activeElement;
    if (active && typeof active.blur === 'function') active.blur();
  }

  function onResize(w, h) {
    if (G.player) {
      G.player.x = clamp(G.player.x, 26, w - 26);
      G.player.y = clamp(G.player.y, 80, h - 46);
    }
    if (G.boss) {
      G.boss.targetY = Math.max(170, h * 0.265);
      G.boss.r = clamp(w * 0.13, 62, 96);
      G.boss.x = clamp(G.boss.x, G.boss.r, w - G.boss.r);
    }
    if (G.state === 'menu' || G.state === 'gameover') {
      /* decorative ships are positioned procedurally during render */
    }
  }

  function saveBest() {
    if (G.score > G.best) {
      G.best = G.score;
      AI.store.set(STORAGE_BEST, G.best);
    }
    if (G.wave > G.bestWave) {
      G.bestWave = G.wave;
      AI.store.set(STORAGE_WAVE, G.bestWave);
    }
    G.lastBest = G.best;
  }

  function updateMenuStats() {
    const best = pad(Math.max(G.best, G.score));
    if (dom.menuBest) dom.menuBest.textContent = best;
    if (dom.best) dom.best.textContent = best;
    if (dom.menuWave) dom.menuWave.textContent = 'WAVE ' + pad(Math.max(G.bestWave, G.wave), 2);
  }

  /* ==========================================================
     SCREENS / FLOW
     ========================================================== */
  function startGame() {
    Audio.init();
    Audio.resume();
    Audio.setMusic(true);
    blurFocus();
    hideBanner();
    clearField();

    G.score = 0;
    G.wave = 1;
    G.kills = 0;
    G.combo = 0;
    G.comboTimer = 0;
    G.comboPulse = 0;
    G.gameTime = 0;
    G.hitstop = 0;
    G.slowmo = 0;
    G.shake = 0;
    G.flash = 0;
    G.clearTimer = null;
    G.diveTimer = 2;
    G.killsSinceDrop = 0;
    G.hintTimer = 9;
    G.overDelay = 0;
    G.deathFx = 0;
    G.bossDefeated = false;
    G.player = createPlayer();
    G.form.t = 0;

    setState('playing');
    showScreen(null);
    dom.hint.classList.add('show');
    updateMenuStats();
    spawnWave();
    updateHUD(true);
  }

  function pauseGame() {
    if (G.state !== 'playing') return;
    setState('paused');
    showScreen('pause');
    Audio.setMusic(false);
    Audio.click();
  }

  function resumeGame() {
    if (G.state !== 'paused') return;
    blurFocus();
    Audio.init();
    Audio.resume();
    Audio.setMusic(true);
    setState('playing');
    showScreen(null);
    Audio.click();
  }

  function togglePause() {
    if (G.state === 'playing') pauseGame();
    else if (G.state === 'paused') resumeGame();
  }

  function goMenu() {
    Audio.setMusic(false);
    hideBanner();
    clearField();
    G.player = null;
    G.boss = null;
    G.enemies.length = 0;
    G.clearTimer = null;
    setState('menu');
    showScreen('start');
    updateMenuStats();
    updateHUD(true);
  }

  function clearField() {
    G.bullets.length = 0;
    G.enemyBullets.length = 0;
    G.enemies.length = 0;
    G.particles.length = 0;
    G.pickups.length = 0;
    G.rings.length = 0;
    G.texts.length = 0;
    G.afterimages.length = 0;
    G.form.cols = 0;
    G.form.rows = 0;
    G.boss = null;
    dom.bossHud.classList.remove('active', 'phase2');
    dom.hint.classList.remove('show');
  }

  function playerDeath() {
    const p = G.player;
    if (!p || p.dead) return;
    p.dead = true;
    G.deathX = p.x;
    G.deathY = p.y;
    G.deathFx = 1.5;
    G.deathFxTimer = 0;
    G.shake = 26;
    G.flash = 0.8;
    G.flashColor = '#ff5470';
    G.slowmo = 0;
    Audio.setMusic(false);
    Audio.explosion(2);
    Audio.gameover();
    explosion(p.x, p.y, '#ff5470', 2.2, 50);
    addRing(p.x, p.y, '#ffd166', 8, 170, 0.7, 3);
    clearEnemyBullets(false);

    saveBest();
    updateMenuStats();
    setState('gameover');
    showScreen(null);
    G.overDelay = 1.15;
    dom.hint.classList.remove('show');
  }

  function populateGameOver() {
    dom.overScore.textContent = pad(G.score);
    dom.overBest.textContent = pad(G.best);
    dom.overWave.textContent = pad(Math.max(1, G.wave), 2);
    dom.overKills.textContent = String(G.kills);
    showScreen('over');
  }

  function endOverlay() {
    if (G.state === 'gameover') {
      G.overDelay = 0;
      saveBest();
      updateMenuStats();
      populateGameOver();
    }
  }

  /* ==========================================================
     INPUT
     ========================================================== */
  function keyName(e) {
    switch (e.code) {
      case 'ArrowUp': case 'KeyW': return 'up';
      case 'ArrowDown': case 'KeyS': return 'down';
      case 'ArrowLeft': case 'KeyA': return 'left';
      case 'ArrowRight': case 'KeyD': return 'right';
      case 'Space': return 'fire';
      case 'ShiftLeft': case 'ShiftRight': return 'shift';
      case 'KeyX': return 'nova';
      case 'KeyP': return 'pause';
      case 'KeyM': return 'mute';
      case 'Enter': return 'enter';
      case 'Escape': return 'escape';
      default: return (e.key || '').toLowerCase();
    }
  }

  function isButtonTarget(e) {
    const t = e.target;
    return !!(t && t.closest && t.closest('button, a, input, select, textarea'));
  }

  function onKeyDown(e) {
    const name = keyName(e);
    const button = isButtonTarget(e);
    const movement = name === 'up' || name === 'down' || name === 'left' || name === 'right';

    if (movement || name === 'fire') {
      if (!button) e.preventDefault();
    }
    if (name === 'enter' || name === 'escape' || name === 'pause') {
      if (!button) e.preventDefault();
    }

    if (movement) {
      G.keys[name] = true;
      G.input.mode = 'keys';
    } else {
      G.keys[name] = true;
    }

    if (e.repeat) return;

    switch (name) {
      case 'shift':
        tryDash();
        break;
      case 'nova':
        tryNova();
        break;
      case 'pause':
        if (!button) togglePause();
        break;
      case 'escape':
        if (!button && (G.state === 'playing' || G.state === 'paused')) togglePause();
        break;
      case 'mute':
        if (!button) Audio.toggleMute();
        break;
      case 'enter':
        if (button) break;
        if (G.state === 'menu' || G.state === 'gameover') startGame();
        else if (G.state === 'paused') resumeGame();
        break;
      case 'fire':
        if (button) break;
        if (G.state === 'menu' || G.state === 'gameover') startGame();
        else if (G.state === 'paused') resumeGame();
        break;
      default:
        break;
    }
  }

  function onKeyUp(e) {
    const name = keyName(e);
    G.keys[name] = false;
  }

  function pointerPosition(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * V.W,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * V.H,
    };
  }

  function onPointerDown(e) {
    if (G.state !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button === 2) {
      e.preventDefault();
      tryDash();
      return;
    }
    e.preventDefault();
    Audio.init();
    Audio.resume();
    const pos = pointerPosition(e);
    G.input.mode = 'pointer';
    G.input.active = true;
    G.input.down = true;
    G.input.touch = e.pointerType !== 'mouse';
    G.input.x = pos.x;
    G.input.y = pos.y;
    G.input.pointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }

  function onPointerMove(e) {
    if (G.state !== 'playing') return;
    if (e.pointerType !== 'mouse' && !G.input.down) return;
    const pos = pointerPosition(e);
    G.input.mode = 'pointer';
    G.input.active = true;
    G.input.touch = e.pointerType !== 'mouse';
    G.input.x = pos.x;
    G.input.y = pos.y;
  }

  function onPointerUp(e) {
    G.input.down = false;
    G.input.pointerId = null;
    if (e.pointerType !== 'mouse') G.input.active = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }

  function bindEvents() {
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => {
      if (G.state === 'playing') pauseGame();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && G.state === 'playing') pauseGame();
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.btnStart.addEventListener('click', startGame);
    dom.btnResume.addEventListener('click', resumeGame);
    dom.btnPause.addEventListener('click', togglePause);
    dom.btnMute.addEventListener('click', () => Audio.toggleMute());
    dom.btnPauseRestart.addEventListener('click', startGame);
    dom.btnPauseMenu.addEventListener('click', goMenu);
    dom.btnOverRestart.addEventListener('click', startGame);
    dom.btnOverMenu.addEventListener('click', goMenu);

    const dashBtn = dom.touchDash;
    const novaBtn = dom.touchNova;
    if (dashBtn) dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); tryDash(); });
    if (novaBtn) novaBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); tryNova(); });
  }

  /* ==========================================================
     GAMEPAD
     ========================================================== */
  function readPad() {
    if (!navigator.getGamepads) return null;
    let pad = null;
    try {
      const pads = navigator.getGamepads();
      for (const p of pads) {
        if (p && p.connected) { pad = p; break; }
      }
    } catch (err) {
      return null;
    }
    if (!pad) return null;
    const dz = 0.26;
    let x = Math.abs(pad.axes[0] || 0) > dz ? pad.axes[0] : 0;
    let y = Math.abs(pad.axes[1] || 0) > dz ? pad.axes[1] : 0;
    const b = pad.buttons;
    const pressed = (i) => !!(b[i] && b[i].pressed);
    if (pressed(12)) y = -1;
    if (pressed(13)) y = 1;
    if (pressed(14)) x = -1;
    if (pressed(15)) x = 1;
    return {
      x, y,
      fire: pressed(0) || pressed(7),
      dash: pressed(2),
      nova: pressed(1),
      pause: pressed(9),
      moving: x !== 0 || y !== 0,
    };
  }

  function handlePad() {
    const pad = readPad();
    G.pad = pad;
    if (!pad) return;
    if (pad.moving || pad.fire) {
      G.input.mode = 'pad';
    }
    const prev = G.padPrev;
    if (pad.pause && !prev.pause) {
      if (G.state === 'playing' || G.state === 'paused') {
        togglePause();
      } else if (G.state === 'menu' || G.state === 'gameover') {
        startGame();
      }
    }
    if (pad.fire && !prev.fire) {
      if (G.state === 'menu' || G.state === 'gameover') startGame();
      else if (G.state === 'paused') resumeGame();
    }
    if (G.state === 'playing') {
      if (pad.dash && !prev.dash) tryDash();
      if (pad.nova && !prev.nova) tryNova();
    }
    G.padPrev.pause = pad.pause;
    G.padPrev.dash = pad.dash;
    G.padPrev.nova = pad.nova;
    G.padPrev.fire = pad.fire;
  }

  /* ==========================================================
     EFFECTS / FEEDBACK
     ========================================================== */
  function addParticle(opts) {
    if (G.particles.length >= MAX_PARTICLES) G.particles.shift();
    const life = opts.life ?? 0.6;
    G.particles.push({
      x: opts.x, y: opts.y,
      vx: opts.vx ?? 0, vy: opts.vy ?? 0,
      life, maxLife: life,
      size: opts.size ?? 2,
      color: opts.color ?? '#5df6ff',
      shape: opts.shape ?? 'dot',
      glow: opts.glow !== false,
      hot: !!opts.hot,
      alpha: opts.alpha ?? 1,
      friction: opts.friction ?? 2.4,
      gravity: opts.gravity ?? 0,
    });
  }

  function sparkBurst(x, y, color, count = 10, speed = 220, size = 2, life = 0.6) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const s = rand(speed * 0.2, speed);
      const l = rand(life * 0.45, life);
      addParticle({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: l,
        size: rand(size * 0.45, size),
        color,
        shape: chance(0.55) ? 'spark' : 'dot',
        hot: chance(0.28),
        friction: rand(2, 4.5),
      });
    }
  }

  function smokePuff(x, y, color, count = 5, size = 4) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const s = rand(15, 70);
      const l = rand(0.35, 0.8);
      addParticle({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 12,
        life: l,
        size: rand(size * 0.7, size * 1.5),
        color,
        shape: 'smoke',
        glow: false,
        alpha: 0.55,
        friction: 2,
      });
    }
  }

  function addRing(x, y, color, startR, maxR, life = 0.5, width = 2, alpha = 1) {
    G.rings.push({ x, y, r: startR, maxR, life, maxLife: life, color, width, alpha });
    if (G.rings.length > 40) G.rings.shift();
  }

  function addText(x, y, text, color = '#eaffff', size = 13) {
    G.texts.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95, vy: -38 });
    if (G.texts.length > 28) G.texts.shift();
  }

  function explosion(x, y, color, scale = 1, count = 26) {
    addRing(x, y, color, 4, 52 * scale, 0.48 * Math.min(1.4, scale), 2.2, 0.9);
    sparkBurst(x, y, color, count, 250 * scale, 2.6 * Math.min(1.5, scale), 0.75 * Math.max(0.7, scale));
    sparkBurst(x, y, '#ffffff', Math.max(3, Math.floor(count * 0.2)), 340 * scale, 1.7, 0.35);
    smokePuff(x, y, color, Math.min(8, Math.floor(count * 0.22)), 5 * scale);
    G.shake = Math.max(G.shake, 3.5 * scale);
  }

  function muzzleFlash(x, y, color) {
    sparkBurst(x, y, color, 4, 130, 1.4, 0.2);
    for (let i = 0; i < 2; i++) {
      addParticle({
        x, y,
        vx: rand(-20, 20),
        vy: rand(-90, -45),
        life: rand(0.12, 0.25),
        size: rand(1.5, 2.8),
        color: '#ffffff',
        shape: 'dot',
        friction: 1,
      });
    }
  }

  /* ==========================================================
     PLAYER
     ========================================================== */
  function createPlayer() {
    return {
      x: V.W / 2,
      y: V.H - 100,
      vx: 0,
      vy: 0,
      speed: 440,
      r: 8,
      hp: 3,
      maxHp: 3,
      power: 1,
      shield: 1,
      bombs: 1,
      invuln: 1.6,
      dash: 0,
      dashCd: 0,
      dashDir: { x: 0, y: -1 },
      dashHits: new Set(),
      rapidTimer: 0,
      fireCd: 0,
      bank: 0,
      seed: rand(0, 10),
      dead: false,
    };
  }

  function playerShoot() {
    const p = G.player;
    if (!p || p.dead) return;
    const rapid = p.rapidTimer > 0;
    p.fireCd = rapid ? 0.072 : 0.138;
    const level = clamp(p.power, 1, 5);
    const speed = 990;
    const patterns = {
      1: [{ x: 0, a: 0 }],
      2: [{ x: -6, a: 0 }, { x: 6, a: 0 }],
      3: [{ x: 0, a: 0 }, { x: -9, a: -0.1 }, { x: 9, a: 0.1 }],
      4: [{ x: -5, a: 0 }, { x: 5, a: 0 }, { x: -14, a: -0.16 }, { x: 14, a: 0.16 }],
      5: [{ x: 0, a: 0 }, { x: -8, a: -0.08 }, { x: 8, a: 0.08 }, { x: -16, a: -0.19 }, { x: 16, a: 0.19 }],
    };
    const shots = patterns[level];
    for (const s of shots) {
      G.bullets.push({
        x: p.x + s.x,
        y: p.y - 22,
        vx: Math.sin(s.a) * speed,
        vy: -Math.cos(s.a) * speed,
        r: rapid ? 3 : 3.6,
        dmg: 1,
        life: 1.7,
        rapid,
        seed: rand(0, TAU),
      });
    }
    muzzleFlash(p.x, p.y - 26, rapid ? '#6dffc4' : '#5df6ff');
    Audio.shoot();
    G.shake = Math.max(G.shake, 0.35);
  }

  function tryDash() {
    const p = G.player;
    if (!p || p.dead || G.state !== 'playing' || p.dash > 0 || p.dashCd > 0) return;
    let dx = 0;
    let dy = 0;
    if (G.keys.left) dx -= 1;
    if (G.keys.right) dx += 1;
    if (G.keys.up) dy -= 1;
    if (G.keys.down) dy += 1;
    if (!dx && !dy && G.pad) {
      dx = G.pad.x;
      dy = G.pad.y;
    }
    if (!dx && !dy) {
      if (Math.hypot(p.vx, p.vy) > 80) {
        dx = p.vx;
        dy = p.vy;
      } else {
        dy = -1;
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    p.dashDir.x = dx / len;
    p.dashDir.y = dy / len;
    p.dash = 0.19;
    p.dashCd = DASH_CD;
    p.invuln = Math.max(p.invuln, 0.34);
    p.dashHits.clear();
    addRing(p.x, p.y, '#5df6ff', 8, 54, 0.32, 2, 0.8);
    sparkBurst(p.x, p.y, '#5df6ff', 16, 300, 2, 0.4);
    Audio.dash();
    G.shake = Math.max(G.shake, 3);
  }

  function tryNova() {
    const p = G.player;
    if (!p || p.dead || G.state !== 'playing' || p.bombs <= 0) return;
    p.bombs--;
    p.invuln = Math.max(p.invuln, 1.25);
    G.flash = 0.9;
    G.flashColor = '#c8fdff';
    G.shake = Math.max(G.shake, 22);
    G.hitstop = Math.max(G.hitstop, 0.07);
    Audio.bomb();

    const maxR = Math.max(V.W, V.H) * 0.85;
    addRing(p.x, p.y, '#5df6ff', 14, maxR, 0.95, 4.5);
    addRing(p.x, p.y, '#ffd166', 8, maxR * 0.65, 0.7, 2.5);
    sparkBurst(p.x, p.y, '#5df6ff', 70, 720, 3, 1.15);
    sparkBurst(p.x, p.y, '#ffd166', 45, 520, 2.6, 0.9);
    addText(p.x, p.y - 48, 'NOVA', '#c8fdff', 20);

    const bulletCount = G.enemyBullets.length;
    for (const b of G.enemyBullets) {
      addParticle({
        x: b.x, y: b.y,
        vx: rand(-40, 40), vy: rand(-40, 40),
        life: rand(0.2, 0.45), size: rand(1, 2.2),
        color: b.color || '#ffd166', shape: 'dot', friction: 2,
      });
    }
    G.enemyBullets.length = 0;
    if (bulletCount > 0) {
      G.score += bulletCount * 10;
      addText(p.x + 40, p.y - 20, `+${bulletCount * 10}`, '#ffd166', 11);
    }

    const enemies = [...G.enemies];
    for (const e of enemies) {
      if (!e.dead) damageEnemy(e, 4);
    }
    if (G.boss && !G.boss.dying) damageBoss(G.boss, 34);
    updateHUD(true);
  }

  function updatePlayer(dt) {
    const p = G.player;
    if (!p || p.dead) return;

    p.invuln = Math.max(0, p.invuln - dt);
    p.rapidTimer = Math.max(0, p.rapidTimer - dt);
    p.fireCd -= dt;
    p.dashCd = Math.max(0, p.dashCd - dt);

    const pad = G.state === 'playing' ? G.pad : null;
    let inputX = 0;
    let inputY = 0;
    if (G.keys.left) inputX -= 1;
    if (G.keys.right) inputX += 1;
    if (G.keys.up) inputY -= 1;
    if (G.keys.down) inputY += 1;
    if (!inputX && !inputY && pad) {
      inputX = pad.x;
      inputY = pad.y;
    }
    const hasDigital = inputX !== 0 || inputY !== 0;

    let targetVX = 0;
    let targetVY = 0;
    const pointerMode = G.input.mode === 'pointer' && G.input.active && !hasDigital;

    if (pointerMode) {
      const touchLift = G.input.touch ? 62 : 0;
      const tx = G.input.x;
      const ty = G.input.y - touchLift;
      targetVX = clamp((tx - p.x) * 15, -1250, 1250);
      targetVY = clamp((ty - p.y) * 15, -1250, 1250);
    } else if (hasDigital) {
      const len = Math.hypot(inputX, inputY) || 1;
      targetVX = (inputX / len) * p.speed;
      targetVY = (inputY / len) * p.speed;
    }

    if (p.dash > 0) {
      p.dash -= dt;
      p.x += p.dashDir.x * 1480 * dt;
      p.y += p.dashDir.y * 1480 * dt;
      p.vx = p.dashDir.x * 1480;
      p.vy = p.dashDir.y * 1480;
      p.dashHits = p.dashHits || new Set();
      for (const e of G.enemies) {
        if (e.dead || p.dashHits.has(e.id)) continue;
        if (AI.dist2(p.x, p.y, e.x, e.y) < (p.r + e.r + 10) ** 2) {
          p.dashHits.add(e.id);
          damageEnemy(e, 2);
        }
      }
      if (chance(0.85)) {
        G.afterimages.push({
          x: p.x, y: p.y, bank: p.bank,
          life: 0.3, maxLife: 0.3,
        });
        if (G.afterimages.length > 22) G.afterimages.shift();
      }
      addParticle({
        x: p.x + rand(-6, 6), y: p.y + rand(4, 16),
        vx: -p.dashDir.x * rand(20, 80), vy: -p.dashDir.y * rand(20, 80),
        life: rand(0.15, 0.3), size: rand(1.5, 3), color: '#5df6ff', shape: 'spark', friction: 1,
      });
    } else {
      const smooth = 1 - Math.exp(-dt * (pointerMode ? 22 : 18));
      p.vx = AI.lerp(p.vx, targetVX, smooth);
      p.vy = AI.lerp(p.vy, targetVY, smooth);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    p.x = clamp(p.x, 26, V.W - 26);
    p.y = clamp(p.y, 78, V.H - 44);
    if (p.x <= 26 || p.x >= V.W - 26) p.vx *= 0.4;
    if (p.y <= 78 || p.y >= V.H - 44) p.vy *= 0.4;

    const targetBank = clamp(p.vx / 1400, -1, 1) * 0.3;
    p.bank = AI.lerp(p.bank, targetBank, 1 - Math.exp(-dt * 12));

    /* engine trail */
    G.engineTimer = (G.engineTimer || 0) - dt;
    if (G.engineTimer <= 0) {
      G.engineTimer = p.dash > 0 ? 0.012 : 0.035;
      addParticle({
        x: p.x + rand(-4, 4),
        y: p.y + 20,
        vx: rand(-18, 18) - p.vx * 0.05,
        vy: rand(70, 170),
        life: rand(0.2, 0.4),
        size: rand(1, 2.3),
        color: chance(0.25) ? '#9a6bff' : '#5df6ff',
        shape: 'dot',
        friction: 1.2,
        alpha: 0.8,
      });
    }

    const pointerFire = G.input.mode === 'pointer' && G.input.down;
    const padFire = !!(pad && pad.fire);
    if ((G.keys.fire || pointerFire || padFire) && p.fireCd <= 0) {
      playerShoot();
    }

    /* body collisions */
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (p.dash > 0) continue;
      const reach = p.r + e.r * 0.82;
      if (AI.dist2(p.x, p.y, e.x, e.y) < reach * reach) {
        if (p.invuln <= 0) {
          e.dead = true;
          explosion(e.x, e.y, ENEMY_TYPES[e.type]?.color || '#ff5b8a', 1, 22);
          Audio.explosion(1);
          hitPlayer();
          if (p.dead) return;
        }
      }
    }
  }

  function hitPlayer() {
    const p = G.player;
    if (!p || p.dead || G.state !== 'playing') return;
    if (p.invuln > 0 || p.dash > 0) return;

    G.combo = 0;
    G.comboTimer = 0;
    G.shake = Math.max(G.shake, 13);
    G.hitstop = Math.max(G.hitstop, 0.05);

    if (p.shield > 0) {
      p.shield--;
      p.invuln = 0.95;
      G.flash = 0.28;
      G.flashColor = '#5df6ff';
      addRing(p.x, p.y, '#5df6ff', 12, 82, 0.45, 3);
      sparkBurst(p.x, p.y, '#5df6ff', 26, 340, 2.2, 0.55);
      addText(p.x, p.y - 44, 'SHIELD DOWN', '#5df6ff', 12);
      clearBulletsNear(p.x, p.y, 130);
      Audio.shieldBreak();
    } else {
      p.hp--;
      p.invuln = 1.65;
      G.flash = 0.55;
      G.flashColor = '#ff5470';
      G.slowmo = Math.max(G.slowmo, 0.28);
      addRing(p.x, p.y, '#ff5470', 10, 110, 0.55, 3.5);
      sparkBurst(p.x, p.y, '#ff5470', 34, 380, 2.6, 0.7);
      sparkBurst(p.x, p.y, '#ffd166', 12, 260, 1.8, 0.45);
      addText(p.x, p.y - 44, 'HULL DAMAGE', '#ff5470', 13);
      clearBulletsNear(p.x, p.y, 165);
      Audio.damage();
      if (p.hp <= 0) playerDeath();
    }
    updateHUD(true);
  }

  function clearEnemyBullets(fx = true) {
    if (fx) {
      for (let i = 0; i < G.enemyBullets.length; i += 2) {
        const b = G.enemyBullets[i];
        addParticle({
          x: b.x, y: b.y,
          vx: rand(-30, 30), vy: rand(-30, 30),
          life: rand(0.15, 0.35), size: rand(1, 2),
          color: b.color || '#ff5bd0', shape: 'dot', friction: 2,
        });
      }
    }
    G.enemyBullets.length = 0;
  }

  function clearBulletsNear(x, y, radius) {
    const r2 = radius * radius;
    for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
      const b = G.enemyBullets[i];
      if (AI.dist2(x, y, b.x, b.y) < r2) {
        addParticle({
          x: b.x, y: b.y,
          vx: rand(-40, 40), vy: rand(-40, 40),
          life: rand(0.15, 0.35), size: rand(1, 2.2),
          color: b.color || '#ff5bd0', shape: 'dot', friction: 2,
        });
        G.enemyBullets.splice(i, 1);
      }
    }
  }

  /* ==========================================================
     PICKUPS
     ========================================================== */
  const PICKUP_META = {
    power: { color: '#ffd166', label: 'POWER UP', size: 13 },
    shield: { color: '#5df6ff', label: 'SHIELD +1', size: 12 },
    heal: { color: '#ff5f86', label: 'HULL +1', size: 12 },
    rapid: { color: '#6dffc4', label: 'OVERDRIVE', size: 12 },
    bomb: { color: '#ff9b5c', label: 'NOVA BOMB', size: 12 },
  };

  function rollPickupType() {
    const p = G.player;
    const options = [
      ['power', p && p.power < 5 ? 34 : 6],
      ['shield', p && p.shield < 3 ? 20 : 7],
      ['heal', p && p.hp < 3 ? 24 : 6],
      ['rapid', 20],
      ['bomb', p && p.bombs < 3 ? 13 : 4],
    ];
    let total = 0;
    for (const [, w] of options) total += w;
    let roll = Math.random() * total;
    for (const [type, w] of options) {
      roll -= w;
      if (roll <= 0) return type;
    }
    return 'power';
  }

  function dropPickup(x, y, type) {
    if (G.pickups.length >= 18) return;
    G.pickups.push({
      type: type || rollPickupType(),
      x: clamp(x, 24, V.W - 24),
      y,
      vy: rand(52, 76),
      seed: rand(0, TAU),
      r: 17,
      life: 17,
    });
  }

  function collectPickup(pk) {
    const p = G.player;
    if (!p) return;
    const meta = PICKUP_META[pk.type] || PICKUP_META.power;
    let label = meta.label;
    let color = meta.color;

    switch (pk.type) {
      case 'power':
        if (p.power < 5) {
          p.power++;
          label = `POWER LV.${p.power}`;
        } else {
          G.score += 500;
          label = '+500';
        }
        break;
      case 'shield':
        if (p.shield < 3) {
          p.shield++;
        } else {
          G.score += 400;
          label = '+400';
        }
        break;
      case 'heal':
        if (p.hp < 3) {
          p.hp++;
        } else {
          G.score += 400;
          label = '+400';
        }
        break;
      case 'rapid':
        p.rapidTimer = 9;
        break;
      case 'bomb':
        if (p.bombs < 3) {
          p.bombs++;
        } else {
          G.score += 500;
          label = '+500';
        }
        break;
      default:
        break;
    }

    addText(p.x, p.y - 50, label, color, meta.size);
    addRing(pk.x, pk.y, color, 6, 64, 0.45, 2.2);
    sparkBurst(pk.x, pk.y, color, 18, 260, 2, 0.5);
    G.flash = Math.max(G.flash, 0.1);
    G.flashColor = color;
    Audio.powerup();
    updateHUD(true);
  }

  function updatePickups(dt) {
    const p = G.player;
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const pk = G.pickups[i];
      pk.life -= dt;
      pk.y += pk.vy * dt;
      pk.x += Math.sin((G.gameTime + pk.seed) * 2.2) * 18 * dt;

      if (p && !p.dead) {
        const dx = p.x - pk.x;
        const dy = p.y - pk.y;
        const d = Math.hypot(dx, dy);
        if (d < 120) {
          const pull = (1 - d / 120) * 620;
          pk.x += (dx / Math.max(1, d)) * pull * dt;
          pk.y += (dy / Math.max(1, d)) * pull * dt;
        }
        if (d < p.r + pk.r + 8) {
          collectPickup(pk);
          G.pickups.splice(i, 1);
          continue;
        }
      }

      if (pk.y > V.H + 40 || pk.life <= 0) {
        G.pickups.splice(i, 1);
      }
    }
  }

  /* ==========================================================
     WAVES
     ========================================================== */
  function spawnWave() {
    if (G.state !== 'playing') return;
    const w = G.wave;
    G.clearTimer = null;
    G.form.t = 0;
    G.diveTimer = 1.7;
    G.bossDefeated = false;

    if (w % 5 === 0) {
      showBanner('WARNING // MASSIVE SIGNATURE', 'MOTHERSHIP INBOUND', 'DESTROY THE CORE', 'boss', 3200);
      Audio.bossAlarm();
      spawnBoss(w);
      return;
    }

    showBanner('INCOMING TRANSMISSION', 'WAVE ' + pad(w, 2), waveName(w), 'wave', 2100);
    Audio.wave();
    spawnFormation(w);
    if (w >= 2 && chance(0.78)) spawnUfo(w);
  }

  function chooseEnemyType(w) {
    const pool = [['scout', w < 3 ? 8 : 5]];
    if (w >= 2) pool.push(['weaver', w >= 5 ? 4 : 2]);
    if (w >= 3) pool.push(['brute', 2 + Math.min(2, Math.floor(w / 4))]);
    if (w >= 4) pool.push(['sniper', 2]);
    let total = 0;
    for (const [, weight] of pool) total += weight;
    let roll = Math.random() * total;
    for (const [type, weight] of pool) {
      roll -= weight;
      if (roll <= 0) return type;
    }
    return 'scout';
  }

  function spawnFormation(w) {
    const maxCols = V.W < 430 ? 5 : V.W < 620 ? 6 : V.W < 900 ? 7 : 8;
    const cols = Math.min(maxCols, 4 + Math.ceil(w / 2));
    const rows = Math.min(4, 2 + Math.ceil(w / 3));
    const spacing = Math.min(88, (V.W - 100) / Math.max(1, cols - 1));
    const rowSpacing = Math.min(72, spacing * 0.82);
    const topY = Math.max(94, V.H * 0.145);
    const center = (cols - 1) / 2;

    G.form = { cols, rows, spacing, rowSpacing, topY, t: 0, baseX: V.W / 2 };

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const type = chooseEnemyType(w);
        const stats = ENEMY_TYPES[type];
        const extraHp = Math.floor((w - 1) / 5) + (type === 'brute' ? Math.floor(w / 6) : 0);
        const hp = stats.hp + extraHp;
        const homeX = V.W / 2 + (col - center) * spacing;
        const delay = row * 0.1 + Math.abs(col - center) * 0.05 + rand(0, 0.14);
        G.enemies.push({
          id: ++G.idSeq,
          type,
          r: stats.r,
          hp,
          maxHp: hp,
          score: stats.score,
          color: stats.color,
          x: homeX,
          y: -80 - row * 34 - delay * 140,
          homeX,
          homeY: topY + row * rowSpacing,
          col,
          row,
          state: 'enter',
          delay,
          phase: rand(0, TAU),
          seed: rand(0, 100),
          shootTimer: rand(2.6, 5.5) + row * 0.4,
          charging: 0,
          chargeMax: 0.55,
          diveT: 0,
          diveBaseX: 0,
          diveSpeed: 0,
          flash: 0,
          tilt: 0,
          dead: false,
        });
      }
    }
  }

  function spawnUfo(w) {
    const dir = chance(0.5) ? 1 : -1;
    const hp = 3 + Math.floor(w / 3);
    const y = rand(V.H * 0.12, V.H * 0.23);
    G.enemies.push({
      id: ++G.idSeq,
      type: 'ufo',
      r: ENEMY_TYPES.ufo.r,
      hp,
      maxHp: hp,
      score: ENEMY_TYPES.ufo.score,
      color: ENEMY_TYPES.ufo.color,
      x: dir > 0 ? -90 : V.W + 90,
      y,
      baseY: y,
      homeX: 0,
      homeY: y,
      col: 0,
      row: 0,
      vx: dir * rand(72, 100),
      state: 'ufo',
      delay: 0,
      phase: rand(0, TAU),
      seed: rand(0, 100),
      shootTimer: rand(1.4, 2.6),
      charging: 0,
      chargeMax: 0.55,
      flash: 0,
      tilt: 0,
      dead: false,
    });
  }

  function updateFormation(dt) {
    const f = G.form;
    if (!f.cols) return;
    f.t += dt;
    const halfWidth = ((f.cols - 1) * f.spacing) / 2;
    const swayAmt = Math.min(72, V.W * 0.09);
    const sway = Math.sin(f.t * 0.55) * swayAmt;
    f.baseX = clamp(V.W / 2 + sway, halfWidth + 42, V.W - halfWidth - 42);
    const drop = Math.min(105, f.t * 2.1);
    const topY = f.topY + drop;

    for (const e of G.enemies) {
      if (e.type === 'ufo' || e.dead) continue;
      e.homeX = f.baseX + (e.col - (f.cols - 1) / 2) * f.spacing;
      e.homeY = topY + e.row * f.rowSpacing;
    }

    G.diveTimer -= dt;
    if (G.diveTimer <= 0) {
      const divers = G.enemies.filter((e) => e.state === 'dive' && !e.dead).length;
      const candidates = G.enemies.filter((e) => e.state === 'form' && !e.dead);
      const maxDivers = 1 + Math.floor(G.wave / 4);
      if (candidates.length && divers < maxDivers && chance(0.85)) {
        startDive(pick(candidates));
      }
      G.diveTimer = Math.max(1.05, 2.7 - G.wave * 0.075) * rand(0.75, 1.25);
    }
  }

  function startDive(e) {
    e.state = 'dive';
    e.diveT = 0;
    e.diveBaseX = e.x;
    e.diveSpeed = 205 + G.wave * 8 + rand(0, 45);
    e.shootTimer = rand(0.5, 1.2);
    e.charging = 0;
    addRing(e.x, e.y, e.color, 4, 30, 0.3, 1.5, 0.7);
  }

  function updateEnemies(dt) {
    const p = G.player;
    for (const e of G.enemies) {
      if (e.dead) continue;
      e.flash = Math.max(0, e.flash - dt * 5);
      e.phase += dt;

      if (e.type === 'ufo') {
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.phase * 1.8) * 18;
        e.tilt = clamp(e.vx / 1200, -1, 1) * 0.12;
        if (e.x < -120 || e.x > V.W + 120) {
          e.dead = true;
          continue;
        }
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && p && !p.dead) {
          fireEnemy(e);
          e.shootTimer = rand(1.8, 3);
        }
        continue;
      }

      if (e.state === 'enter') {
        if (e.delay > 0) {
          e.delay -= dt;
          e.y -= 12 * dt;
          continue;
        }
        const dx = e.homeX - e.x;
        const dy = e.homeY - e.y;
        const k = 1 - Math.exp(-dt * 5);
        e.x += dx * k;
        e.y += dy * k;
        e.tilt = Math.sin(e.phase * 2) * 0.03;
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
          e.x = e.homeX;
          e.y = e.homeY;
          e.state = 'form';
          e.shootTimer = Math.max(e.shootTimer, rand(1.6, 3.4));
        }
        continue;
      }

      if (e.state === 'form') {
        const k = 1 - Math.exp(-dt * 6.5);
        e.x += (e.homeX - e.x) * k;
        e.y += (e.homeY - e.y) * k;
        e.tilt = Math.sin(e.phase * 2.2) * 0.04;
      } else if (e.state === 'dive') {
        e.diveT += dt;
        e.y += e.diveSpeed * dt;
        const swayAmt = Math.min(115, V.W * 0.14);
        e.x = e.diveBaseX + Math.sin(e.diveT * 4.2 + e.seed) * swayAmt * Math.min(1, e.diveT * 1.7);
        if (p && !p.dead) {
          e.x += (p.x - e.x) * Math.min(0.7, e.diveT * 0.4) * dt;
        }
        e.tilt = Math.cos(e.diveT * 4.2 + e.seed) * 0.25;
        if (e.y > V.H + 70) {
          e.state = 'enter';
          e.delay = rand(0.05, 0.4);
          e.x = clamp(rand(50, V.W - 50), 50, V.W - 50);
          e.y = -70 - rand(0, 90);
          e.shootTimer = rand(2, 4);
          e.charging = 0;
          continue;
        }
      }

      if (e.charging > 0) {
        e.charging -= dt;
        if (e.charging <= 0) {
          fireChargedShot(e);
          e.charging = 0;
        }
      } else {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && e.y > 0 && p && !p.dead) {
          if (e.state === 'dive') {
            fireEnemy(e);
            e.shootTimer = rand(1.15, 2);
          } else {
            e.shootTimer = rand(3.1, 6.4) / (1 + G.wave * 0.035);
            if (chance(0.62)) fireEnemy(e);
          }
        }
      }
    }
    G.enemies = G.enemies.filter((e) => !e.dead);
  }

  function fireEnemy(e) {
    const p = G.player;
    if (!p || p.dead || G.enemyBullets.length > 165) return;
    if (e.type === 'sniper') {
      e.charging = 0.55;
      e.chargeMax = 0.55;
      e.shootTimer = rand(3.4, 6);
      return;
    }
    const leadX = p.x + p.vx * 0.1;
    const leadY = p.y + p.vy * 0.04;
    const aim = Math.atan2(leadY - e.y, leadX - e.x);
    const spec = {
      scout: { angles: [0], speed: 250, color: '#7dffd6', r: 5 },
      weaver: { angles: [-0.1, 0.1], speed: 265, color: '#ff7ae2', r: 5 },
      brute: { angles: [-0.26, 0, 0.26], speed: 200, color: '#ffb066', r: 6.5 },
      ufo: { angles: [-0.2, 0, 0.2], speed: 230, color: '#ffd166', r: 5.5 },
    }[e.type] || { angles: [0], speed: 230, color: '#ff7ae2', r: 5 };

    for (const offset of spec.angles) {
      addEnemyBullet(
        e.x, e.y + e.r * 0.4,
        aim + offset + rand(-0.035, 0.035),
        spec.speed * rand(0.92, 1.08),
        'orb', spec.color, spec.r
      );
    }
    if (G.enemySfxCd <= 0) {
      Audio.enemyShoot();
      G.enemySfxCd = 0.09;
    }
  }

  function fireChargedShot(e) {
    const p = G.player;
    if (!p || p.dead || G.enemyBullets.length > 165) return;
    const aim = Math.atan2(p.y - e.y, p.x - e.x);
    addEnemyBullet(e.x, e.y + 6, aim, 560, 'bolt', '#cbb3ff', 5);
    if (G.enemySfxCd <= 0) {
      Audio.enemyShoot();
      G.enemySfxCd = 0.09;
    }
    sparkBurst(e.x, e.y, '#cbb3ff', 5, 120, 1.5, 0.25);
  }

  function addEnemyBullet(x, y, angle, speed, kind, color, r) {
    if (G.enemyBullets.length >= 180) return;
    G.enemyBullets.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: r || 5,
      kind: kind || 'orb',
      color: color || '#ff5bd0',
      life: 9,
      seed: rand(0, TAU),
    });
  }

  function updateBullets(dt) {
    const boss = G.boss;
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y < -40 || b.x < -40 || b.x > V.W + 40) {
        G.bullets.splice(i, 1);
        continue;
      }

      let hit = false;
      if (boss && !boss.dying && boss.state !== 'enter') {
        const rr = boss.r * 0.84 + b.r;
        if (AI.dist2(b.x, b.y, boss.x, boss.y) < rr * rr) {
          damageBoss(boss, b.dmg);
          hit = true;
        }
      }
      if (!hit) {
        for (const e of G.enemies) {
          if (e.dead) continue;
          const rr = e.r + b.r;
          if (AI.dist2(b.x, b.y, e.x, e.y) < rr * rr) {
            damageEnemy(e, b.dmg);
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        addParticle({
          x: b.x, y: b.y,
          vx: rand(-40, 40), vy: rand(20, 80),
          life: rand(0.12, 0.25), size: rand(0.8, 1.6),
          color: b.rapid ? '#6dffc4' : '#ffffff', shape: 'dot', friction: 2,
        });
        G.bullets.splice(i, 1);
      }
    }
  }

  function updateEnemyBullets(dt) {
    const p = G.player;
    for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
      const b = G.enemyBullets[i];
      if (!b) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y > V.H + 50 || b.y < -70 || b.x < -60 || b.x > V.W + 60) {
        G.enemyBullets.splice(i, 1);
        continue;
      }
      if (!p || p.dead) continue;
      const rr = p.r + b.r * 0.8;
      if (AI.dist2(p.x, p.y, b.x, b.y) < rr * rr) {
        G.enemyBullets.splice(i, 1);
        if (p.invuln > 0 || p.dash > 0) {
          addParticle({
            x: b.x, y: b.y,
            vx: rand(-20, 20), vy: rand(-20, 20),
            life: 0.18, size: 1.2, color: '#ffffff', shape: 'dot',
          });
        } else {
          sparkBurst(b.x, b.y, b.color, 5, 120, 1.4, 0.25);
          hitPlayer();
          return;
        }
      }
    }
  }

  function updateWaveState(dt) {
    const blocking = G.enemies.some((e) => !e.dead && e.type !== 'ufo');
    if (blocking || G.boss) {
      G.clearTimer = null;
      return;
    }
    if (G.clearTimer === null) {
      G.clearTimer = 0;
      const bonus = 400 + G.wave * 200;
      G.score += bonus;
      addText(V.W / 2, V.H * 0.43, `SECTOR CLEAR  +${bonus}`, '#6dffc4', 16);
      addRing(V.W / 2, V.H * 0.43, '#6dffc4', 10, Math.min(V.W, 500) * 0.5, 0.7, 2, 0.6);
      Audio.clear();
    } else {
      G.clearTimer += dt;
      if (G.clearTimer >= 2.0) {
        G.clearTimer = null;
        G.wave++;
        G.killsSinceDrop = 0;
        spawnWave();
      }
    }
  }

  function updateCombo(dt) {
    if (G.combo > 0) {
      G.comboTimer -= dt;
      if (G.comboTimer <= 0) {
        G.combo = 0;
        G.comboTimer = 0;
      }
    }
    G.comboPulse = Math.max(0, G.comboPulse - dt);
    G.enemySfxCd = Math.max(0, G.enemySfxCd - dt);
  }

  function comboMult() {
    return 1 + Math.min(G.combo, 40) * 0.1;
  }

  function registerKill(e) {
    const mult = comboMult();
    const pts = Math.round(e.score * mult);
    G.score += pts;
    G.kills++;
    addText(e.x, e.y - 12, '+' + pts, mult >= 2 ? '#ffd166' : '#eaffff', mult >= 2 ? 14 : 11);
    G.combo++;
    G.comboTimer = 2.6;
    G.comboPulse = 0.12;
  }

  function damageEnemy(e, dmg) {
    if (e.dead) return;
    e.hp -= dmg;
    e.flash = Math.max(e.flash, 0.14);
    sparkBurst(e.x, e.y, e.color, 2, 120, 1.2, 0.18);
    if (e.hp <= 0) {
      killEnemy(e);
    } else {
      Audio.hit();
    }
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const big = e.type === 'ufo' ? 1.5 : e.type === 'brute' ? 1.35 : 1;
    const count = e.type === 'ufo' ? 44 : e.type === 'brute' ? 32 : 22;
    explosion(e.x, e.y, e.color, big, count);
    Audio.explosion(big);
    G.hitstop = Math.max(G.hitstop, e.type === 'ufo' ? 0.05 : 0.015);
    registerKill(e);
    maybeDrop(e);
    if (e.type === 'ufo') {
      addRing(e.x, e.y, '#ffd166', 12, 150, 0.7, 2.5);
      G.shake = Math.max(G.shake, 7);
    }
  }

  function maybeDrop(e) {
    G.killsSinceDrop++;
    const force = G.killsSinceDrop >= 18;
    const dropChance = e.type === 'ufo' ? 1 : e.type === 'brute' ? 0.22 : 0.065;
    if (force || chance(dropChance)) {
      dropPickup(e.x, e.y);
      G.killsSinceDrop = 0;
    }
  }

  /* ==========================================================
     BOSS
     ========================================================== */
  function spawnBoss(w) {
    G.form.cols = 0;
    G.boss = {
      id: ++G.idSeq,
      x: V.W / 2,
      y: -200,
      targetY: Math.max(170, V.H * 0.265),
      r: clamp(V.W * 0.13, 62, 96),
      hp: 130 + w * 24,
      maxHp: 130 + w * 24,
      t: 0,
      state: 'enter',
      enterT: 0,
      flash: 0,
      dying: false,
      deathT: 0,
      deathFx: 0,
      pattern: -1,
      attackTimer: 1.6,
      spiral: 0,
      spiralFire: 0,
      spiralAngle: rand(0, TAU),
      phase2: false,
    };
    dom.bossHud.classList.add('active');
    dom.bossHud.classList.remove('phase2');
    updateHUD(true);
  }

  function addBossBullet(b, angle, speed, color, rad, kind) {
    if (G.enemyBullets.length >= 180) return;
    const dist = b.r * 0.42;
    G.enemyBullets.push({
      x: b.x + Math.cos(angle) * dist,
      y: b.y + Math.sin(angle) * dist,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: rad || 6,
      kind: kind || 'orb',
      color: color || '#ff6bcf',
      life: 10,
      seed: rand(0, TAU),
    });
  }

  function updateBoss(dt) {
    const b = G.boss;
    if (!b) return;
    b.flash = Math.max(0, b.flash - dt * 5);

    if (b.dying) {
      b.deathT += dt;
      b.deathFx -= dt;
      if (b.deathFx <= 0) {
        b.deathFx = 0.14;
        explosion(
          b.x + rand(-b.r * 0.75, b.r * 0.75),
          b.y + rand(-b.r * 0.35, b.r * 0.55),
          chance(0.5) ? '#ff3bd4' : '#ffd166',
          rand(0.65, 1.45),
          randInt(12, 22)
        );
        G.shake = Math.max(G.shake, 7);
        if (chance(0.3)) Audio.explosion(0.7);
      }
      if (b.deathT >= 2.2) finishBoss();
      return;
    }

    b.t += dt;
    if (b.state === 'enter') {
      b.enterT += dt;
      const k = Math.min(1, b.enterT / 1.7);
      b.y = AI.lerp(-200, b.targetY, AI.easeOutCubic(k));
      if (k >= 1) {
        b.state = 'fight';
        b.attackTimer = 1.2;
      }
      return;
    }

    b.x = clamp(
      V.W / 2 + Math.sin(b.t * 0.5) * Math.min(250, V.W * 0.3),
      b.r * 0.95,
      V.W - b.r * 0.95
    );
    b.y = b.targetY + Math.sin(b.t * 1.3) * 9;

    if (!b.phase2 && b.hp / b.maxHp < 0.5) {
      b.phase2 = true;
      G.flash = 0.38;
      G.flashColor = '#ff5470';
      G.shake = Math.max(G.shake, 11);
      showBanner('WARNING // CORE CRITICAL', 'PHASE II', 'THE HULL IS CRACKING', 'boss', 2000);
      Audio.bossAlarm();
      clearEnemyBullets(true);
      dom.bossHud.classList.add('phase2');
    }

    if (b.spiral > 0) {
      b.spiral -= dt;
      b.spiralFire -= dt;
      if (b.spiralFire <= 0) {
        b.spiralFire = 0.095;
        const count = b.phase2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          addBossBullet(b, b.spiralAngle + (i / count) * TAU, 168, '#ff6bcf', 6, 'orb');
        }
        b.spiralAngle += 0.29;
      }
      b.attackTimer = Math.max(b.attackTimer, 0.45);
    } else {
      b.attackTimer -= dt;
      if (b.attackTimer <= 0) bossAttack(b);
    }
  }

  function bossAttack(b) {
    const p = G.player;
    const aim = p ? Math.atan2(p.y - b.y, p.x - b.x) : Math.PI / 2;
    b.pattern = (b.pattern + 1) % 4;
    const p2 = b.phase2;
    addRing(b.x, b.y, b.phase2 ? '#ff5470' : '#ff6bcf', b.r * 0.4, b.r * 1.45, 0.45, 2, 0.5);

    if (b.pattern === 0) {
      const count = p2 ? 26 : 18;
      const offset = rand(0, TAU);
      for (let i = 0; i < count; i++) {
        addBossBullet(
          b, offset + (i / count) * TAU,
          (i % 2 === 0 ? 150 : 195) + (p2 ? 25 : 0),
          i % 3 === 0 ? '#ffd166' : '#ff6bcf',
          6
        );
      }
      b.attackTimer = (p2 ? 1.5 : 2.0) * rand(0.9, 1.1);
    } else if (b.pattern === 1) {
      const count = p2 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 0.16;
        addBossBullet(b, aim + off, 255, '#ff8bd0', 6);
      }
      for (const side of [-1, 1]) {
        addEnemyBullet(b.x + side * b.r * 0.7, b.y + 20, Math.PI / 2 + side * 0.08, 320, 'bolt', '#ffd166', 5);
      }
      b.attackTimer = (p2 ? 1.25 : 1.8) * rand(0.9, 1.1);
    } else if (b.pattern === 2) {
      b.spiral = 2.25;
      b.spiralFire = 0;
      b.spiralAngle = rand(0, TAU);
      b.attackTimer = 2.5;
    } else {
      for (let i = -2; i <= 2; i++) {
        addEnemyBullet(
          b.x + i * b.r * 0.32,
          b.y + b.r * 0.25,
          Math.PI / 2 + i * 0.1 + rand(-0.02, 0.02),
          155 + Math.abs(i) * 8,
          'shard', i === 0 ? '#ffd166' : '#ff6bcf', 5.5
        );
      }
      b.attackTimer = (p2 ? 1.5 : 2.1) * rand(0.9, 1.1);
    }
    if (G.enemySfxCd <= 0) {
      Audio.enemyShoot();
      G.enemySfxCd = 0.1;
    }
  }

  function damageBoss(b, dmg) {
    if (!b || b.dying) return;
    b.hp -= dmg;
    b.flash = Math.max(b.flash, 0.12);
    sparkBurst(b.x + rand(-b.r * 0.5, b.r * 0.5), b.y + rand(-b.r * 0.3, b.r * 0.3), '#ffd166', 2, 140, 1.4, 0.2);
    if (b.hp <= 0) bossDeath(b);
  }

  function bossDeath(b) {
    b.hp = 0;
    b.dying = true;
    b.deathT = 0;
    b.deathFx = 0;
    G.flash = 0.8;
    G.flashColor = '#ffd166';
    G.shake = 24;
    G.hitstop = 0.08;
    Audio.explosion(2);
    clearEnemyBullets(true);
    showBanner('HULL BREACH', 'CORE DESTABILIZED', 'GET CLEAR OF THE BLAST', 'boss', 2200);
    dom.bossHud.classList.remove('active');
  }

  function finishBoss() {
    const b = G.boss;
    if (!b) return;
    const bonus = 2500 + G.wave * 350;
    G.score += bonus;
    G.kills++;
    addText(b.x, b.y, '+' + bonus, '#ffd166', 22);
    explosion(b.x, b.y, '#ffd166', 3, 80);
    explosion(b.x - b.r * 0.5, b.y + 20, '#ff3bd4', 2.2, 50);
    addRing(b.x, b.y, '#ffd166', 20, Math.max(V.W, V.H) * 0.7, 1.1, 5);
    G.flash = 0.55;
    G.flashColor = '#ffd166';
    G.shake = 20;
    const types = ['power', 'heal', rollPickupType()];
    for (let i = 0; i < 3; i++) {
      dropPickup(
        clamp(b.x + rand(-90, 90), 30, V.W - 30),
        clamp(b.y + rand(-10, 60), 80, V.H - 90),
        types[i]
      );
    }
    G.boss = null;
    G.bossDefeated = true;
    dom.bossHud.classList.remove('active');
    showBanner('SECTOR SECURED', 'MOTHERSHIP DESTROYED', '+' + bonus + ' PTS', 'clear', 2300);
    Audio.clear();
    updateHUD(true);
  }

  /* ==========================================================
     BANNER
     ========================================================== */
  function hideBanner() {
    clearTimeout(G.bannerTimer);
    dom.banner.classList.remove('show');
  }

  function showBanner(kicker, title, sub, kind = 'wave', duration = 2200) {
    dom.bannerKicker.textContent = kicker;
    dom.bannerTitle.textContent = title;
    dom.bannerSub.textContent = sub;
    dom.banner.className = 'banner ' + kind;
    void dom.banner.offsetWidth;
    dom.banner.classList.add('show');
    clearTimeout(G.bannerTimer);
    G.bannerTimer = setTimeout(() => {
      dom.banner.classList.remove('show');
    }, duration);
  }

  /* ==========================================================
     UPDATE LOOP
     ========================================================== */
  function updateGame(dt) {
    let sim = dt;
    if (G.slowmo > 0) {
      G.slowmo = Math.max(0, G.slowmo - dt);
      sim *= 0.45;
    }
    if (G.hitstop > 0) {
      G.hitstop = Math.max(0, G.hitstop - dt);
      sim *= 0.12;
    }
    G.gameTime += sim;

    updatePlayer(sim);
    updateFormation(sim);
    updateEnemies(sim);
    updateBoss(sim);
    updateBullets(sim);
    updateEnemyBullets(sim);
    if (G.state !== 'playing') return;
    updatePickups(sim);
    updateWaveState(sim);
    updateCombo(dt);

    G.shake *= Math.exp(-6.5 * dt);
    if (G.shake < 0.08) G.shake = 0;
    G.flash = Math.max(0, G.flash - dt * 2.4);

    if (G.hintTimer > 0) {
      G.hintTimer -= dt;
      if (G.hintTimer <= 0) dom.hint.classList.remove('show');
    }
  }

  function updateEffects(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        G.particles.splice(i, 1);
        continue;
      }
      const f = Math.exp(-(p.friction || 0) * dt);
      p.vx *= f;
      p.vy *= f;
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = G.rings.length - 1; i >= 0; i--) {
      G.rings[i].life -= dt;
      if (G.rings[i].life <= 0) G.rings.splice(i, 1);
    }
    for (let i = G.texts.length - 1; i >= 0; i--) {
      const t = G.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.2 * dt);
      if (t.life <= 0) G.texts.splice(i, 1);
    }
    for (let i = G.afterimages.length - 1; i >= 0; i--) {
      G.afterimages[i].life -= dt;
      if (G.afterimages[i].life <= 0) G.afterimages.splice(i, 1);
    }
  }

  function updateGameover(dt) {
    G.shake *= Math.exp(-3.8 * dt);
    if (G.shake < 0.08) G.shake = 0;
    G.flash = Math.max(0, G.flash - dt * 1.8);

    if (G.overDelay > 0) {
      G.overDelay -= dt;
      if (G.overDelay <= 0) populateGameOver();
    }

    if (G.deathFx > 0) {
      G.deathFx -= dt;
      G.deathFxTimer -= dt;
      if (G.deathFxTimer <= 0) {
        G.deathFxTimer = rand(0.1, 0.22);
        const x = G.deathX + rand(-55, 55);
        const y = G.deathY + rand(-45, 45);
        explosion(x, y, chance(0.55) ? '#ff5470' : '#ffd166', rand(0.45, 1.1), randInt(8, 18));
        G.shake = Math.max(G.shake, 7);
        if (chance(0.3)) Audio.explosion(0.6);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);

    if (G.state !== 'paused') {
      G.time += dt;
      V.updateStars(dt, G.state === 'playing' ? 1.15 : 0.4);
    }

    handlePad();

    if (G.state === 'playing') {
      updateGame(dt);
      updateEffects(dt);
    } else if (G.state === 'gameover') {
      updateGameover(dt);
      updateEffects(dt);
    } else if (G.state === 'menu') {
      G.menuTime += dt;
    }

    render();
    updateHUD();
  }

  /* ==========================================================
     RENDER
     ========================================================== */
  function renderMenuScene() {
    const g = V.ctx;
    const t = G.menuTime;
    g.save();
    g.globalAlpha = 0.92;
    const specs = [
      { type: 'scout', x: 0.16, y: 0.36, phase: 0.4 },
      { type: 'weaver', x: 0.84, y: 0.31, phase: 1.9 },
      { type: 'sniper', x: 0.9, y: 0.66, phase: 2.8 },
      { type: 'brute', x: 0.1, y: 0.7, phase: 4.3 },
      { type: 'ufo', x: 0.53, y: 0.15, phase: 5.4 },
    ];
    for (const s of specs) {
      const conf = ENEMY_TYPES[s.type];
      const x = V.W * (s.x + Math.sin(t * 0.17 + s.phase) * 0.015);
      const y = V.H * s.y + Math.sin(t * 0.75 + s.phase) * 12;
      V.drawAlien({
        type: s.type,
        x, y,
        r: conf.r,
        phase: s.phase + t * 0.6,
        tilt: Math.sin(t * 0.6 + s.phase) * 0.05,
        flash: 0,
        hp: 1,
        maxHp: 1,
      }, t);
    }
    V.drawPlayer({
      x: V.W * 0.5,
      y: V.H - Math.min(118, V.H * 0.17),
      bank: Math.sin(t * 0.7) * 0.06,
      shield: 0,
      invuln: 0,
      rapidTimer: 0,
      dash: 0,
      seed: 2,
      dead: false,
    }, t);
    g.restore();
  }

  function render() {
    const g = V.ctx;
    g.setTransform(V.DPR, 0, 0, V.DPR, 0, 0);
    V.drawBackground(G.time);

    if (G.state === 'menu') {
      renderMenuScene();
      return;
    }

    g.save();
    if (G.shake > 0.12) {
      const s = G.shake;
      g.translate(rand(-s, s), rand(-s, s));
    }

    for (const e of G.enemies) {
      if (!e.dead) V.drawAlien(e, G.time);
    }
    if (G.boss) V.drawBoss(G.boss, G.time);
    for (const pk of G.pickups) V.drawPickup(pk, G.time);
    for (const b of G.bullets) V.drawPlayerBullet(b, G.time);
    V.drawAfterimages(G.afterimages);
    if (G.player && !G.player.dead) V.drawPlayer(G.player, G.time);
    for (const b of G.enemyBullets) V.drawEnemyBullet(b, G.time);
    V.drawParticles(G.particles);
    V.drawRings(G.rings);
    V.drawTexts(G.texts);
    g.restore();

    if (G.state === 'playing' && G.player && !G.player.dead && G.player.hp === 1) {
      const pulse = 0.55 + Math.sin(G.time * 4) * 0.45;
      const cx = V.W / 2;
      const cy = V.H / 2;
      const grad = g.createRadialGradient(
        cx, cy, Math.min(V.W, V.H) * 0.26,
        cx, cy, Math.max(V.W, V.H) * 0.68
      );
      grad.addColorStop(0, 'rgba(255,40,70,0)');
      grad.addColorStop(1, `rgba(255,40,70,${0.1 + pulse * 0.1})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, V.W, V.H);
    }

    if (G.flash > 0.002) V.drawFlash(G.flashColor, G.flash);
  }

  /* ==========================================================
     HUD
     ========================================================== */
  function pipHTML(count, max, glyph) {
    let html = '';
    for (let i = 0; i < max; i++) {
      html += `<span class="${i < count ? 'on' : ''}">${glyph}</span>`;
    }
    return html;
  }

  function powerHTML(count) {
    let html = '';
    for (let i = 0; i < 5; i++) {
      html += `<i class="${i < count ? 'on' : ''}"></i>`;
    }
    return html;
  }

  function updateHUD(force = false) {
    const cache = G.hudCache;
    const p = G.player;
    const scoreText = pad(G.score);
    if (force || cache.score !== scoreText) {
      dom.score.textContent = scoreText;
      cache.score = scoreText;
    }
    const bestText = pad(Math.max(G.best, G.score));
    if (force || cache.best !== bestText) {
      dom.best.textContent = bestText;
      cache.best = bestText;
    }

    const waveText = 'WAVE ' + pad(G.wave, 2);
    const subText = waveName(G.wave);
    if (force || cache.wave !== waveText) {
      dom.wave.textContent = waveText;
      cache.wave = waveText;
    }
    if (force || cache.sub !== subText) {
      dom.waveSub.textContent = subText;
      cache.sub = subText;
    }

    const hp = p ? p.hp : 0;
    if (force || cache.hp !== hp) {
      dom.hearts.innerHTML = pipHTML(hp, 3, '♥');
      cache.hp = hp;
    }
    const shield = p ? p.shield : 0;
    if (force || cache.shield !== shield) {
      dom.shields.innerHTML = pipHTML(shield, 3, '◆');
      cache.shield = shield;
    }
    const bombs = p ? p.bombs : 0;
    if (force || cache.bombs !== bombs) {
      dom.bombs.innerHTML = pipHTML(bombs, 3, '✦');
      cache.bombs = bombs;
    }

    const power = p ? p.power : 1;
    if (force || cache.power !== power) {
      dom.power.innerHTML = powerHTML(power);
      cache.power = power;
    }

    const dashPct = p ? clamp(1 - p.dashCd / DASH_CD, 0, 1) : 0;
    dom.dash.style.width = (dashPct * 100).toFixed(1) + '%';

    const rapidOn = !!(p && p.rapidTimer > 0);
    dom.rapid.classList.toggle('on', rapidOn);
    if (rapidOn) {
      dom.rapid.textContent = 'OVERDRIVE ' + Math.ceil(p.rapidTimer);
    }

    const comboOn = G.combo >= 2;
    dom.combo.classList.toggle('on', comboOn);
    if (comboOn) {
      dom.comboValue.textContent = '×' + comboMult().toFixed(1);
    }
    dom.combo.classList.toggle('pop', G.comboPulse > 0);

    const boss = G.boss;
    const bossActive = !!(boss && !boss.dying);
    dom.bossHud.classList.toggle('active', bossActive);
    if (bossActive) {
      const pct = clamp(boss.hp / boss.maxHp, 0, 1);
      dom.bossFill.style.width = (pct * 100).toFixed(1) + '%';
      dom.bossPercent.textContent = Math.ceil(pct * 100) + '%';
      dom.bossPhase.textContent = boss.phase2 ? 'CORE CRITICAL' : 'CORE INTACT';
      dom.bossHud.classList.toggle('phase2', boss.phase2);
    }
  }

  /* ==========================================================
     BOOT
     ========================================================== */
  function boot() {
    V.init(canvas);
    V.onResize = onResize;
    Audio.setMuted(Audio.muted);
    bindEvents();
    updateMenuStats();
    setState('menu');
    showScreen('start');
    updateHUD(true);
    lastTime = performance.now();
    AI.game = G;
    requestAnimationFrame(frame);
  }

  boot();
})();
