/* ============================================================
   ALIEN INVASION — background, particles, post effects
   ============================================================ */
(function () {
  'use strict';

  const AI = window.AI;
  const { TAU, clamp, rand, hexToRgba } = AI;

  const V = (AI.Visuals = AI.Visuals || {});
  V.W = 0;
  V.H = 0;
  V.DPR = 1;
  V.stars = [];
  V.bg = null;
  V.onResize = null;

  let canvas = null;
  let ctx = null;
  let glowCache = new Map();
  let mountTime = 0;

  V.init = function (canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d', { alpha: false });
    V.ctx = ctx;
    V.resize();
    window.addEventListener('resize', () => V.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => V.resize(), 160));
  };

  V.resize = function () {
    V.W = Math.max(1, window.innerWidth);
    V.H = Math.max(1, window.innerHeight);
    V.DPR = clamp(window.devicePixelRatio || 1, 1, 2);
    canvas.width = Math.round(V.W * V.DPR);
    canvas.height = Math.round(V.H * V.DPR);
    canvas.style.width = V.W + 'px';
    canvas.style.height = V.H + 'px';
    ctx.setTransform(V.DPR, 0, 0, V.DPR, 0, 0);
    V.buildBackground();
    V.buildStars();
    if (typeof V.onResize === 'function') V.onResize(V.W, V.H);
  };

  /* ----------------------------------------------------------
     glow sprites (cheap fake bloom)
     ---------------------------------------------------------- */
  V.glowSprite = function (color) {
    let sprite = glowCache.get(color);
    if (sprite) return sprite;
    const size = 128;
    sprite = document.createElement('canvas');
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext('2d');
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255,255,255,0.98)');
    grd.addColorStop(0.16, hexToRgba(color, 0.96));
    grd.addColorStop(0.42, hexToRgba(color, 0.38));
    grd.addColorStop(0.75, hexToRgba(color, 0.08));
    grd.addColorStop(1, hexToRgba(color, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    glowCache.set(color, sprite);
    return sprite;
  };

  V.glow = function (color, x, y, radius, alpha = 1) {
    if (radius <= 0 || alpha <= 0) return;
    const sprite = V.glowSprite(color);
    const previous = ctx.globalAlpha;
    ctx.globalAlpha = previous * alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = previous;
  };

  /* ----------------------------------------------------------
     stars
     ---------------------------------------------------------- */
  V.buildStars = function () {
    const count = clamp(Math.floor((V.W * V.H) / 9500), 70, 240);
    V.stars = [];
    for (let i = 0; i < count; i++) {
      V.stars.push({
        x: rand(0, V.W),
        y: rand(0, V.H),
        z: rand(0.18, 1),
        r: rand(0.35, 1.65),
        tw: rand(0, TAU),
        twSpeed: rand(0.7, 2.4),
        speed: rand(5, 25),
        tint: Math.random() < 0.16 ? '#8fd9ff' : Math.random() < 0.12 ? '#ffc6ee' : '#dffaff',
      });
    }
    V.stars.sort((a, b) => a.z - b.z);
  };

  V.updateStars = function (dt, speed = 1) {
    for (const s of V.stars) {
      s.y += s.speed * s.z * dt * speed;
      s.tw += dt * s.twSpeed;
      if (s.y > V.H + 4) {
        s.y = -4;
        s.x = rand(0, V.W);
      }
    }
  };

  V.drawBackground = function (time) {
    if (V.bg) ctx.drawImage(V.bg, 0, 0, V.W, V.H);

    /* dynamic starfield */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of V.stars) {
      const twinkle = 0.62 + Math.sin(s.tw) * 0.38;
      const alpha = (0.18 + s.z * 0.7) * twinkle;
      const size = s.r * (0.55 + s.z * 0.9);
      ctx.globalAlpha = alpha;
      if (s.r > 1.25) {
        V.glow(s.tint, s.x, s.y, size * 5, alpha * 0.22);
      }
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    /* rare drifting comet */
    const cycle = 13.0;
    const local = time % cycle;
    if (local < 1.6) {
      const p = local / 1.6;
      const x = V.W * 0.86 - p * V.W * 0.25;
      const y = V.H * 0.12 + p * V.H * 0.18;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grd = ctx.createLinearGradient(x, y, x + 110, y - 72);
      grd.addColorStop(0, 'rgba(210,255,255,0.8)');
      grd.addColorStop(1, 'rgba(93,246,255,0)');
      ctx.strokeStyle = grd;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 110, y - 72);
      ctx.stroke();
      V.glow('#5df6ff', x, y, 18, 0.5 * Math.sin(p * Math.PI));
      ctx.restore();
    }
  };

  /* ----------------------------------------------------------
     static backdrop: gradient, nebulae, distant planet
     ---------------------------------------------------------- */
  V.buildBackground = function () {
    mountTime += 1;
    const bg = document.createElement('canvas');
    bg.width = Math.max(1, Math.round(V.W * V.DPR));
    bg.height = Math.max(1, Math.round(V.H * V.DPR));
    const g = bg.getContext('2d');
    g.setTransform(V.DPR, 0, 0, V.DPR, 0, 0);

    /* deep space gradient */
    const base = g.createLinearGradient(0, 0, 0, V.H);
    base.addColorStop(0, '#05020f');
    base.addColorStop(0.45, '#04020c');
    base.addColorStop(1, '#020107');
    g.fillStyle = base;
    g.fillRect(0, 0, V.W, V.H);

    /* milky band */
    g.save();
    g.translate(V.W * 0.5, V.H * 0.45);
    g.rotate(-0.34);
    g.scale(1.9, 0.56);
    const band = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(V.W, V.H) * 0.56);
    band.addColorStop(0, 'rgba(72,38,150,0.16)');
    band.addColorStop(0.35, 'rgba(54,34,128,0.1)');
    band.addColorStop(0.62, 'rgba(18,80,140,0.055)');
    band.addColorStop(0.82, 'rgba(255,59,212,0.025)');
    band.addColorStop(1, 'rgba(255,59,212,0)');
    g.fillStyle = band;
    g.beginPath();
    g.arc(0, 0, Math.max(V.W, V.H) * 0.56, 0, TAU);
    g.fill();
    g.restore();

    /* nebula clouds */
    g.save();
    g.globalCompositeOperation = 'lighter';
    const clouds = [
      [0.16, 0.28, 0.42, 'rgba(93,45,220,0.2)'],
      [0.8, 0.14, 0.34, 'rgba(0,160,210,0.14)'],
      [0.66, 0.72, 0.46, 'rgba(255,40,150,0.1)'],
      [0.26, 0.9, 0.38, 'rgba(30,100,220,0.1)'],
    ];
    for (const [nx, ny, nr, color] of clouds) {
      const x = V.W * nx;
      const y = V.H * ny;
      const r = Math.max(V.W, V.H) * nr;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, color);
      grd.addColorStop(0.45, color.replace(/[\d.]+\)$/, '0.035)'));
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();

    /* planet */
    V.drawPlanet(g);

    /* faint technical arcs */
    g.save();
    g.strokeStyle = 'rgba(93,246,255,0.05)';
    g.lineWidth = 1;
    const cx = V.W * 0.5;
    const cy = V.H * 0.62;
    const maxR = Math.max(V.W, V.H) * 0.7;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(cx, cy, maxR * (0.38 + i * 0.13), -0.2, Math.PI * 0.55);
      g.stroke();
    }
    g.restore();

    /* darken edges a touch */
    const edge = g.createRadialGradient(
      V.W * 0.5, V.H * 0.48, Math.min(V.W, V.H) * 0.24,
      V.W * 0.5, V.H * 0.5, Math.max(V.W, V.H) * 0.76
    );
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.36)');
    g.fillStyle = edge;
    g.fillRect(0, 0, V.W, V.H);

    V.bg = bg;
  };

  V.drawPlanet = function (g) {
    const r = Math.min(V.W, V.H) * 0.15;
    const cx = V.W * 0.83;
    const cy = V.H * 0.17;

    g.save();
    g.globalCompositeOperation = 'lighter';

    /* atmosphere */
    const halo = g.createRadialGradient(cx, cy, r * 0.92, cx, cy, r * 1.6);
    halo.addColorStop(0, 'rgba(74,142,255,0.12)');
    halo.addColorStop(0.4, 'rgba(74,142,255,0.05)');
    halo.addColorStop(1, 'rgba(74,142,255,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(cx, cy, r * 1.6, 0, TAU);
    g.fill();

    /* ring plane behind the planet */
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.38);
    g.scale(1, 0.25);
    g.strokeStyle = 'rgba(120,185,255,0.13)';
    g.lineWidth = r * 0.16;
    g.beginPath();
    g.arc(0, 0, r * 1.5, 0.2, Math.PI - 0.35);
    g.stroke();
    g.strokeStyle = 'rgba(255,160,230,0.08)';
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.arc(0, 0, r * 1.68, 0.25, Math.PI - 0.4);
    g.stroke();
    g.restore();

    /* sphere */
    const sphere = g.createRadialGradient(cx - r * 0.32, cy - r * 0.38, r * 0.08, cx, cy, r);
    sphere.addColorStop(0, 'rgba(96,130,210,0.72)');
    sphere.addColorStop(0.28, 'rgba(38,70,150,0.6)');
    sphere.addColorStop(0.62, 'rgba(16,28,72,0.55)');
    sphere.addColorStop(1, 'rgba(4,6,20,0.7)');
    g.fillStyle = sphere;
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();

    /* surface bands */
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.clip();
    g.strokeStyle = 'rgba(140,190,255,0.06)';
    g.lineWidth = r * 0.09;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.ellipse(cx, cy + i * r * 0.26, r * 1.1, r * 0.2, -0.18, 0, TAU);
      g.stroke();
    }
    g.restore();

    /* rim light */
    g.strokeStyle = 'rgba(150,210,255,0.22)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(cx, cy, r - 0.5, -Math.PI * 0.9, -Math.PI * 0.1);
    g.stroke();

    g.restore();
  };

  /* ----------------------------------------------------------
     entity effect drawing
     ---------------------------------------------------------- */
  V.drawParticles = function (particles) {
    if (!particles.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const t = clamp(p.life / p.maxLife, 0, 1);
      const alpha = t * (p.alpha ?? 1);
      ctx.globalAlpha = 1;
      if (p.shape === 'spark') {
        V.glow(p.color, p.x, p.y, p.size * 3.2, alpha * 0.35);
        ctx.globalAlpha = alpha;
        const len = 0.03;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.6, p.size * t);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * len, p.y - p.vy * len);
        ctx.stroke();
      } else if (p.shape === 'smoke') {
        V.glow(p.color, p.x, p.y, p.size * (2.4 - t * 0.6), alpha * 0.22);
      } else {
        if (p.glow !== false) V.glow(p.color, p.x, p.y, p.size * 3.4, alpha * 0.5);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.4, p.size * (0.45 + t * 0.55)), 0, TAU);
        ctx.fill();
        if (p.hot) {
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.3, p.size * 0.35), 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  V.drawRings = function (rings) {
    if (!rings.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of rings) {
      const t = 1 - clamp(r.life / r.maxLife, 0, 1);
      const radius = r.r + (r.maxR - r.r) * (1 - Math.pow(1 - t, 2.2));
      const alpha = (1 - t) * (r.alpha ?? 1);
      if (alpha <= 0.002) continue;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.6, (r.width || 2) * (1 - t * 0.75));
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(1, radius), 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.22;
      ctx.lineWidth = Math.max(1, (r.width || 2) * 3.5 * (1 - t));
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(1, radius), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  V.drawTexts = function (texts) {
    if (!texts.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of texts) {
      const life = clamp(t.life / t.maxLife, 0, 1);
      const alpha = Math.min(1, life * 2.2);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${t.size || 14}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = t.color || '#eaffff';
      ctx.shadowColor = t.color || '#5df6ff';
      ctx.shadowBlur = 12;
      ctx.letterSpacing = '1px';
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  V.drawAfterimages = function (list) {
    if (!list.length) return;
    const g = V.ctx;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const a of list) {
      const alpha = clamp(a.life / a.maxLife, 0, 1) * 0.32;
      g.save();
      g.globalAlpha = alpha;
      g.translate(a.x, a.y);
      g.rotate(a.bank || 0);
      g.fillStyle = '#5df6ff';
      g.beginPath();
      g.moveTo(0, -24);
      g.lineTo(8, -4);
      g.lineTo(22, 9);
      g.lineTo(8, 7);
      g.lineTo(5, 16);
      g.lineTo(0, 12);
      g.lineTo(-5, 16);
      g.lineTo(-8, 7);
      g.lineTo(-22, 9);
      g.lineTo(-8, -4);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.restore();
    g.globalAlpha = 1;
  };

  V.drawFlash = function (color, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, V.W, V.H);
    ctx.restore();
    ctx.globalAlpha = 1;
  };
})();
