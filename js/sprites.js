/* ============================================================
   ALIEN INVASION — ship, alien, boss, projectile & pickup art
   ============================================================ */
(function () {
  'use strict';

  const AI = window.AI;
  const V = AI.Visuals;
  const { TAU, clamp, hexToRgba } = AI;

  const PICKUP_LOOK = {
    power: { color: '#ffd166', label: 'P' },
    shield: { color: '#5df6ff', label: 'S' },
    heal: { color: '#ff5f86', label: 'H' },
    rapid: { color: '#6dffc4', label: 'R' },
    bomb: { color: '#ff9b5c', label: 'B' },
  };

  function shipPath(g) {
    g.beginPath();
    g.moveTo(0, -27);
    g.lineTo(4.5, -16);
    g.lineTo(8, -6);
    g.lineTo(10, 3);
    g.lineTo(24, 10);
    g.lineTo(23, 14);
    g.lineTo(11, 10);
    g.lineTo(7, 18);
    g.lineTo(2.5, 15);
    g.lineTo(1.5, 20);
    g.lineTo(-1.5, 20);
    g.lineTo(-2.5, 15);
    g.lineTo(-7, 18);
    g.lineTo(-11, 10);
    g.lineTo(-23, 14);
    g.lineTo(-24, 10);
    g.lineTo(-10, 3);
    g.lineTo(-8, -6);
    g.lineTo(-4.5, -16);
    g.closePath();
  }

  /* ==========================================================
     PLAYER
     ========================================================== */
  V.drawPlayer = function (p, time) {
    if (!p || p.dead) return;
    const g = V.ctx;
    const flicker = 0.8 + Math.sin(time * 37 + (p.seed || 0)) * 0.2;
    const blink = p.invuln > 0 ? 0.62 + Math.sin(time * 26) * 0.3 : 1;
    const dashBoost = p.dash > 0 ? 1.8 : 1;

    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.bank || 0);

    /* engine bloom */
    g.save();
    g.globalCompositeOperation = 'lighter';
    V.glow('#2fb8ff', 0, 22, 28 * dashBoost, 0.42);
    V.glow('#7b6bff', 0, 16, 18, 0.35);
    g.globalAlpha = blink;
    g.fillStyle = 'rgba(120,245,255,0.85)';
    g.beginPath();
    g.moveTo(-5.5, 15);
    g.quadraticCurveTo(0, 30 + flicker * 11 * dashBoost, 5.5, 15);
    g.quadraticCurveTo(0, 21, -5.5, 15);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.beginPath();
    g.moveTo(-2.2, 15);
    g.quadraticCurveTo(0, 23 + flicker * 6 * dashBoost, 2.2, 15);
    g.fill();
    if (p.dash > 0) {
      const grd = g.createLinearGradient(0, 10, 0, 90);
      grd.addColorStop(0, 'rgba(93,246,255,0.5)');
      grd.addColorStop(1, 'rgba(93,246,255,0)');
      g.fillStyle = grd;
      g.fillRect(-10, 10, 20, 80);
    }
    g.restore();

    /* hull */
    g.globalAlpha = blink;
    shipPath(g);
    const hull = g.createLinearGradient(0, -27, 0, 20);
    hull.addColorStop(0, '#f6ffff');
    hull.addColorStop(0.28, '#a9f4ff');
    hull.addColorStop(0.55, '#4aa9d9');
    hull.addColorStop(0.8, '#17365e');
    hull.addColorStop(1, '#0a142c');
    g.fillStyle = hull;
    g.fill();
    g.lineWidth = 1.4;
    g.strokeStyle = 'rgba(160,250,255,0.95)';
    g.stroke();

    /* wing plate accents */
    g.strokeStyle = 'rgba(255,59,212,0.65)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-20, 10);
    g.lineTo(-11, 6);
    g.moveTo(20, 10);
    g.lineTo(11, 6);
    g.stroke();

    g.strokeStyle = 'rgba(6,22,40,0.8)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-7, 1);
    g.lineTo(-18, 8);
    g.moveTo(7, 1);
    g.lineTo(18, 8);
    g.stroke();

    /* canopy */
    g.beginPath();
    g.ellipse(0, -8, 4.2, 8.5, 0, 0, TAU);
    const canopy = g.createLinearGradient(0, -16, 0, 0);
    canopy.addColorStop(0, '#e8ffff');
    canopy.addColorStop(0.35, '#3ecfe8');
    canopy.addColorStop(1, '#071426');
    g.fillStyle = canopy;
    g.fill();
    g.strokeStyle = 'rgba(93,246,255,0.75)';
    g.lineWidth = 0.9;
    g.stroke();

    /* nose light */
    g.save();
    g.globalCompositeOperation = 'lighter';
    V.glow('#5df6ff', 0, -26, 10, 0.7);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(0, -24, 1.5, 0, TAU);
    g.fill();
    g.restore();

    /* shield bubble */
    if (p.shield > 0) {
      const r = 34 + Math.sin(time * 3) * 1.6;
      g.save();
      g.rotate(time * 0.35);
      g.globalCompositeOperation = 'lighter';
      const bubble = g.createRadialGradient(0, 0, r * 0.6, 0, 0, r);
      bubble.addColorStop(0, 'rgba(93,246,255,0)');
      bubble.addColorStop(0.82, 'rgba(93,246,255,0.035)');
      bubble.addColorStop(1, 'rgba(93,246,255,0.13)');
      g.fillStyle = bubble;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(93,246,255,0.3)';
      g.lineWidth = 1;
      g.setLineDash([4, 11]);
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = 'rgba(93,246,255,0.7)';
      g.lineWidth = 1.6;
      for (let i = 0; i < p.shield && i < 3; i++) {
        const a = time * 0.9 + (i / 3) * TAU;
        g.beginPath();
        g.arc(0, 0, r, a, a + 0.55);
        g.stroke();
      }
      g.restore();
    }

    /* overdrive aura */
    if (p.rapidTimer > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.rotate(time * 2.2);
      g.strokeStyle = 'rgba(109,255,196,0.55)';
      g.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        g.beginPath();
        g.arc(0, 0, 27 + i * 4, a, a + 0.5);
        g.stroke();
      }
      g.restore();
    }

    g.restore();
    g.globalAlpha = 1;
  };

  /* ==========================================================
     ALIENS
     ========================================================== */
  V.drawAlien = function (e, time) {
    if (!e) return;
    const g = V.ctx;
    const conf = (AI.ENEMY_TYPES && AI.ENEMY_TYPES[e.type]) || { color: '#6dffc4' };
    const color = conf.color;
    const phase = e.phase || 0;
    const wing = Math.sin(time * 7.5 + phase) * 0.5;
    const pulse = 0.75 + Math.sin(time * 3.4 + phase) * 0.25;

    g.save();
    g.translate(e.x, e.y);
    if (e.tilt) g.rotate(e.tilt);

    /* under glow */
    g.save();
    g.globalCompositeOperation = 'lighter';
    V.glow(color, 0, 0, e.r * 2.3, 0.3 + pulse * 0.1);
    g.restore();

    if (e.type === 'scout') {
      /* flapping fins */
      g.fillStyle = hexToRgba(color, 0.16);
      g.strokeStyle = hexToRgba(color, 0.85);
      g.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(4, -6);
        g.quadraticCurveTo(20, -12 + wing * 5, 25, 1 + wing * 3);
        g.quadraticCurveTo(14, 8, 5, 7);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      /* body */
      g.beginPath();
      g.ellipse(0, 1, 8.5, 13.5, 0, 0, TAU);
      const body = g.createLinearGradient(0, -13, 0, 14);
      body.addColorStop(0, '#ecfff8');
      body.addColorStop(0.4, color);
      body.addColorStop(1, '#0a2b2a');
      g.fillStyle = body;
      g.fill();
      g.strokeStyle = 'rgba(220,255,248,0.9)';
      g.lineWidth = 1;
      g.stroke();
      /* eyes */
      g.fillStyle = '#041014';
      g.beginPath();
      g.ellipse(-3.2, 2, 2, 2.6, 0.2, 0, TAU);
      g.ellipse(3.2, 2, 2, 2.6, -0.2, 0, TAU);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(-3.5, 1.2, 0.7, 0, TAU);
      g.arc(2.9, 1.2, 0.7, 0, TAU);
      g.fill();
      /* antennae */
      g.strokeStyle = hexToRgba(color, 0.7);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-4, -11);
      g.quadraticCurveTo(-8, -18, -4, -21);
      g.moveTo(4, -11);
      g.quadraticCurveTo(8, -18, 4, -21);
      g.stroke();
      g.fillStyle = color;
      g.beginPath();
      g.arc(-4, -21, 1.5, 0, TAU);
      g.arc(4, -21, 1.5, 0, TAU);
      g.fill();
    } else if (e.type === 'weaver') {
      /* swept wings */
      g.strokeStyle = hexToRgba(color, 0.9);
      g.fillStyle = hexToRgba(color, 0.14);
      g.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(5, -2);
        g.quadraticCurveTo(22, -14 + wing * 4, 31, -4 + wing * 2);
        g.lineTo(17, 6);
        g.lineTo(5, 6);
        g.closePath();
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(8, 2);
        g.quadraticCurveTo(16, 6 + wing * 3, 22, 13);
        g.strokeStyle = hexToRgba(color, 0.5);
        g.stroke();
        g.restore();
      }
      /* dart body */
      g.beginPath();
      g.moveTo(0, -17);
      g.lineTo(7, -3);
      g.lineTo(4.5, 13);
      g.lineTo(0, 18);
      g.lineTo(-4.5, 13);
      g.lineTo(-7, -3);
      g.closePath();
      const body = g.createLinearGradient(0, -17, 0, 18);
      body.addColorStop(0, '#fff0fb');
      body.addColorStop(0.35, color);
      body.addColorStop(1, '#2a0630');
      g.fillStyle = body;
      g.fill();
      g.strokeStyle = 'rgba(255,210,250,0.9)';
      g.stroke();
      /* eye */
      g.beginPath();
      g.ellipse(0, -1, 3, 7.5, 0, 0, TAU);
      g.fillStyle = '#1a0418';
      g.fill();
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(0, -1, 1.6, 4.8, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(0, -3, 1, 0, TAU);
      g.fill();
      /* engine trail */
      g.save();
      g.globalCompositeOperation = 'lighter';
      V.glow(color, 0, 20, 11, 0.5);
      g.restore();
    } else if (e.type === 'brute') {
      /* horns/claws */
      g.fillStyle = 'rgba(255,155,92,0.18)';
      g.strokeStyle = 'rgba(255,190,120,0.9)';
      g.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(8, -8);
        g.lineTo(25, -20 + wing * 3);
        g.lineTo(23, -4);
        g.lineTo(13, 2);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      /* carapace */
      g.beginPath();
      g.ellipse(0, 2, 20, 15.5, 0, 0, TAU);
      const body = g.createRadialGradient(-5, -6, 2, 0, 2, 23);
      body.addColorStop(0, '#ffe6c4');
      body.addColorStop(0.3, color);
      body.addColorStop(0.72, '#8a3d14');
      body.addColorStop(1, '#21100a');
      g.fillStyle = body;
      g.fill();
      g.strokeStyle = 'rgba(255,210,160,0.85)';
      g.lineWidth = 1.4;
      g.stroke();
      /* plates */
      g.strokeStyle = 'rgba(30,10,5,0.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(0, 1, 12, 9, 0, 0, TAU);
      g.moveTo(-19, 4);
      g.quadraticCurveTo(0, 12, 19, 4);
      g.stroke();
      /* eyes */
      g.fillStyle = '#fff7df';
      g.beginPath();
      g.ellipse(-6.5, 2, 2.6, 3, 0, 0, TAU);
      g.ellipse(6.5, 2, 2.6, 3, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#ff5a1f';
      g.beginPath();
      g.arc(-6.5, 2, 1.3, 0, TAU);
      g.arc(6.5, 2, 1.3, 0, TAU);
      g.fill();
      /* mandibles */
      g.strokeStyle = 'rgba(255,190,120,0.8)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-7, 14);
      g.lineTo(-11, 21);
      g.moveTo(7, 14);
      g.lineTo(11, 21);
      g.stroke();
    } else if (e.type === 'sniper') {
      /* prongs */
      g.strokeStyle = hexToRgba(color, 0.9);
      g.fillStyle = 'rgba(154,107,255,0.12)';
      g.lineWidth = 1.3;
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(7, -6);
        g.lineTo(18, -12);
        g.lineTo(16, 12);
        g.lineTo(8, 4);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      /* diamond hull */
      g.beginPath();
      g.moveTo(0, -18);
      g.lineTo(10, 0);
      g.lineTo(0, 17);
      g.lineTo(-10, 0);
      g.closePath();
      const body = g.createLinearGradient(0, -18, 0, 17);
      body.addColorStop(0, '#f4ecff');
      body.addColorStop(0.4, color);
      body.addColorStop(1, '#190a3a');
      g.fillStyle = body;
      g.fill();
      g.strokeStyle = 'rgba(225,210,255,0.9)';
      g.stroke();
      /* rail/lens */
      g.fillStyle = '#0d0620';
      g.beginPath();
      g.ellipse(0, 2, 4.5, 8, 0, 0, TAU);
      g.fill();
      g.fillStyle = e.charging > 0 ? '#ffffff' : hexToRgba(color, 0.9);
      g.beginPath();
      g.ellipse(0, 2, 2.2, 5, 0, 0, TAU);
      g.fill();
      if (e.charging > 0) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        const charge = 1 - e.charging / (e.chargeMax || 0.55);
        V.glow('#cbb3ff', 0, 2, 14 + charge * 24, 0.7);
        g.strokeStyle = `rgba(203,179,255,${0.3 + charge * 0.5})`;
        g.lineWidth = 1;
        g.beginPath();
        g.arc(0, 2, 12 + (1 - charge) * 22, 0, TAU);
        g.stroke();
        g.restore();
      }
    } else if (e.type === 'ufo') {
      /* under-glow beam */
      g.save();
      g.globalCompositeOperation = 'lighter';
      const beam = g.createLinearGradient(0, 10, 0, 42);
      beam.addColorStop(0, 'rgba(255,209,102,0.33)');
      beam.addColorStop(1, 'rgba(255,209,102,0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(-10, 8);
      g.lineTo(10, 8);
      g.lineTo(24, 42);
      g.lineTo(-24, 42);
      g.closePath();
      g.fill();
      g.restore();
      /* saucer */
      g.beginPath();
      g.ellipse(0, 5, 30, 10, 0, 0, TAU);
      const hull = g.createLinearGradient(0, -3, 0, 15);
      hull.addColorStop(0, '#fff8dd');
      hull.addColorStop(0.4, color);
      hull.addColorStop(1, '#5d2d08');
      g.fillStyle = hull;
      g.fill();
      g.strokeStyle = 'rgba(255,240,190,0.9)';
      g.lineWidth = 1.3;
      g.stroke();
      /* dome */
      g.beginPath();
      g.ellipse(0, -3, 14, 11, 0, Math.PI, TAU);
      const dome = g.createLinearGradient(0, -14, 0, 5);
      dome.addColorStop(0, 'rgba(255,255,255,0.95)');
      dome.addColorStop(0.45, 'rgba(160,255,230,0.75)');
      dome.addColorStop(1, 'rgba(20,80,80,0.4)');
      g.fillStyle = dome;
      g.fill();
      g.strokeStyle = 'rgba(190,255,240,0.7)';
      g.stroke();
      /* lights */
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + time * 0.9;
        const x = Math.cos(a) * 22;
        const y = 6 + Math.sin(a) * 5;
        g.fillStyle = i % 2 === 0 ? '#fff2be' : '#ff9b5c';
        g.globalAlpha = 0.55 + Math.sin(time * 4 + i) * 0.35;
        g.beginPath();
        g.arc(x, y, 1.8, 0, TAU);
        g.fill();
        V.glow('#ffd166', x, y, 7, 0.5);
      }
      g.restore();
    }

    /* hit flash */
    if (e.flash > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      V.glow('#ffffff', 0, 0, e.r * 2.1, clamp(e.flash * 7, 0, 0.95));
      g.restore();
    }

    g.restore();

    /* small health bar for tough invaders */
    if (e.maxHp > 1 && e.hp < e.maxHp && !e.dead) {
      const w = e.r * 1.6;
      const x = e.x - w / 2;
      const y = e.y - e.r - 9;
      g.save();
      g.fillStyle = 'rgba(2,5,12,0.7)';
      g.fillRect(x, y, w, 2.5);
      g.fillStyle = color;
      g.fillRect(x, y, w * clamp(e.hp / e.maxHp, 0, 1), 2.5);
      g.restore();
    }
  };

  /* ==========================================================
     BOSS — the mothership
     ========================================================== */
  V.drawBoss = function (b, time) {
    if (!b) return;
    const g = V.ctx;
    const scale = (b.r || 92) / 92;
    const phase2 = b.hp / b.maxHp < 0.5;
    const pulse = 0.7 + Math.sin(time * 2.4) * 0.3;
    const flicker = b.dying ? 0.55 + Math.random() * 0.45 : 1;

    g.save();
    g.translate(b.x, b.y);
    g.scale(scale, scale);
    g.globalAlpha = flicker;

    /* aura */
    g.save();
    g.globalCompositeOperation = 'lighter';
    V.glow(phase2 ? '#ff2d55' : '#ff3bd4', 0, 8, 165, 0.24 + pulse * 0.07);
    V.glow('#ff9b5c', 0, 26, 95, 0.16);
    g.restore();

    /* tendrils */
    g.strokeStyle = 'rgba(90,20,80,0.9)';
    g.lineWidth = 9;
    g.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(i * 30, 35);
      g.bezierCurveTo(
        i * 42 + Math.sin(time * 2 + i) * 12, 68,
        i * 26 + Math.sin(time * 1.6 + i) * 18, 92,
        i * 46 + Math.sin(time * 2.3 + i) * 10, 122
      );
      g.stroke();
      g.strokeStyle = 'rgba(255,90,190,0.35)';
      g.lineWidth = 2;
      g.stroke();
      g.strokeStyle = 'rgba(90,20,80,0.9)';
      g.lineWidth = 9;
    }

    /* side arms */
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      g.beginPath();
      g.moveTo(35, -6);
      g.lineTo(80, 2);
      g.lineTo(112, -16);
      g.lineTo(118, 2);
      g.lineTo(102, 18);
      g.lineTo(88, 46);
      g.lineTo(68, 40);
      g.lineTo(74, 18);
      g.lineTo(40, 26);
      g.closePath();
      const arm = g.createLinearGradient(40, -10, 110, 40);
      arm.addColorStop(0, '#3c0d44');
      arm.addColorStop(0.55, '#781b6e');
      arm.addColorStop(1, '#2b082f');
      g.fillStyle = arm;
      g.fill();
      g.strokeStyle = 'rgba(255,105,210,0.55)';
      g.lineWidth = 1.5;
      g.stroke();
      /* claw light */
      g.save();
      g.globalCompositeOperation = 'lighter';
      V.glow('#ff3bd4', 112, -4, 18, 0.55);
      g.restore();
      /* gun pod */
      g.fillStyle = '#1c061f';
      g.beginPath();
      g.arc(78, 32, 10, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(255,170,90,0.7)';
      g.lineWidth = 1.3;
      g.stroke();
      g.save();
      g.globalCompositeOperation = 'lighter';
      V.glow(phase2 ? '#ff5470' : '#ffd166', 78, 35, 11 + pulse * 4, 0.75);
      g.restore();
      g.restore();
    }

    /* lower armour */
    g.beginPath();
    g.ellipse(0, 26, 70, 34, 0, 0, TAU);
    const lower = g.createLinearGradient(0, 2, 0, 60);
    lower.addColorStop(0, '#3b103f');
    lower.addColorStop(0.6, '#19061f');
    lower.addColorStop(1, '#0a020d');
    g.fillStyle = lower;
    g.fill();
    g.strokeStyle = 'rgba(255,80,200,0.35)';
    g.lineWidth = 1.4;
    g.stroke();

    /* rotating ring segments */
    g.save();
    g.rotate(time * 0.35);
    g.strokeStyle = 'rgba(255,105,210,0.32)';
    g.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(0, 8, 82, i * 2.1, i * 2.1 + 0.9);
      g.stroke();
    }
    g.restore();

    /* main hull */
    g.beginPath();
    g.ellipse(0, 4, 58, 46, 0, 0, TAU);
    const hull = g.createRadialGradient(-14, -16, 4, 0, 4, 60);
    hull.addColorStop(0, '#ffd9f6');
    hull.addColorStop(0.16, '#d34dae');
    hull.addColorStop(0.48, '#6f1468');
    hull.addColorStop(0.78, '#360a3e');
    hull.addColorStop(1, '#16041c');
    g.fillStyle = hull;
    g.fill();
    g.strokeStyle = 'rgba(255,150,230,0.6)';
    g.lineWidth = 1.6;
    g.stroke();

    /* carapace ridges */
    g.strokeStyle = 'rgba(255,160,230,0.16)';
    g.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.ellipse(0, 4, 46 - Math.abs(i) * 5, 34 - Math.abs(i) * 4, 0, 0.15 * i, Math.PI + 0.15 * i);
      g.stroke();
    }

    /* cracks */
    if (b.hp / b.maxHp < 0.55) {
      g.strokeStyle = 'rgba(255,220,180,0.45)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-30, -18);
      g.lineTo(-20, -2);
      g.lineTo(-28, 10);
      g.moveTo(26, -22);
      g.lineTo(18, -6);
      g.lineTo(30, 4);
      g.lineTo(22, 18);
      g.stroke();
    }

    /* core */
    g.save();
    g.globalCompositeOperation = 'lighter';
    const coreR = 23 + pulse * 3;
    V.glow(phase2 ? '#ff3355' : '#ffb347', 0, 8, 70, 0.34);
    V.glow('#ffffff', 0, 8, 17, 0.5);
    g.restore();
    g.beginPath();
    g.arc(0, 8, coreR, 0, TAU);
    const core = g.createRadialGradient(0, 8, 2, 0, 8, coreR);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.22, '#ffe7a8');
    core.addColorStop(0.55, phase2 ? '#ff3355' : '#ff9b2f');
    core.addColorStop(0.85, '#8a1037');
    core.addColorStop(1, 'rgba(30,3,12,0.9)');
    g.fillStyle = core;
    g.fill();
    g.strokeStyle = 'rgba(255,230,190,0.9)';
    g.lineWidth = 1.4;
    g.stroke();
    /* pupil */
    g.beginPath();
    g.ellipse(0, 8, 4.5, 12 + pulse * 2, 0, 0, TAU);
    g.fillStyle = '#18020a';
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.arc(-2.5, 2, 1.8, 0, TAU);
    g.fill();

    /* maw lights */
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = time * 0.7 + (i / 6) * TAU;
      const x = Math.cos(a) * 44;
      const y = 8 + Math.sin(a) * 27;
      g.fillStyle = 'rgba(255,180,210,0.75)';
      g.beginPath();
      g.arc(x, y, 1.4, 0, TAU);
      g.fill();
    }
    g.restore();

    /* phase 2 plating glow */
    if (phase2) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = `rgba(255,60,90,${0.22 + pulse * 0.2})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, 4, 58, 46, 0, -0.3, 1.2);
      g.stroke();
      g.restore();
    }

    /* hit flash */
    if (b.flash > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      V.glow('#ffffff', 0, 0, 130, clamp(b.flash * 5, 0, 0.8));
      g.restore();
    }

    g.restore();
    g.globalAlpha = 1;
  };

  /* ==========================================================
     PROJECTILES
     ========================================================== */
  V.drawPlayerBullet = function (b, time) {
    const g = V.ctx;
    const color = b.rapid ? '#6dffc4' : '#5df6ff';
    g.save();
    g.globalCompositeOperation = 'lighter';
    const angle = Math.atan2(b.vy, b.vx);
    g.translate(b.x, b.y);
    g.rotate(angle);

    const trail = g.createLinearGradient(-34, 0, 0, 0);
    trail.addColorStop(0, 'rgba(93,246,255,0)');
    trail.addColorStop(0.7, hexToRgba(color, 0.35));
    trail.addColorStop(1, hexToRgba(color, 0.9));
    g.strokeStyle = trail;
    g.lineWidth = b.r * 0.9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-34, 0);
    g.lineTo(0, 0);
    g.stroke();

    V.glow(color, 0, 0, b.r * 4.2, 0.75);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(0, 0, b.r * 1.9, b.r * 0.66, 0, 0, TAU);
    g.fill();
    g.fillStyle = color;
    g.globalAlpha = 0.55;
    g.beginPath();
    g.ellipse(-b.r * 0.8, 0, b.r * 2.5, b.r * 0.35, 0, 0, TAU);
    g.fill();
    g.restore();
    g.globalAlpha = 1;
  };

  V.drawEnemyBullet = function (b, time) {
    const g = V.ctx;
    const color = b.color || '#ff5bd0';
    const pulse = 0.82 + Math.sin(time * 9 + (b.seed || 0)) * 0.18;
    g.save();
    g.globalCompositeOperation = 'lighter';

    if (b.kind === 'bolt') {
      const angle = Math.atan2(b.vy, b.vx);
      g.translate(b.x, b.y);
      g.rotate(angle);
      const trail = g.createLinearGradient(-52, 0, 0, 0);
      trail.addColorStop(0, hexToRgba(color, 0));
      trail.addColorStop(1, hexToRgba(color, 0.85));
      g.strokeStyle = trail;
      g.lineWidth = b.r * 0.9;
      g.beginPath();
      g.moveTo(-52, 0);
      g.lineTo(0, 0);
      g.stroke();
      V.glow(color, 0, 0, b.r * 4.6, 0.8);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(b.r * 2.2, 0);
      g.lineTo(0, b.r);
      g.lineTo(-b.r * 1.4, 0);
      g.lineTo(0, -b.r);
      g.closePath();
      g.fill();
    } else if (b.kind === 'shard') {
      const angle = Math.atan2(b.vy, b.vx);
      g.translate(b.x, b.y);
      g.rotate(angle + time * 2);
      V.glow(color, 0, 0, b.r * 4, 0.6);
      g.fillStyle = color;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(b.r * 1.8, 0);
      g.lineTo(0, b.r);
      g.lineTo(-b.r * 1.5, 0);
      g.lineTo(0, -b.r);
      g.closePath();
      g.fill();
      g.stroke();
    } else {
      const r = b.r * pulse;
      V.glow(color, b.x, b.y, r * 4.6, 0.58);
      g.strokeStyle = hexToRgba(color, 0.55);
      g.lineWidth = 1;
      g.beginPath();
      g.arc(b.x, b.y, r * 1.9, 0, TAU);
      g.stroke();
      const orb = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 1.5);
      orb.addColorStop(0, '#ffffff');
      orb.addColorStop(0.4, color);
      orb.addColorStop(1, hexToRgba(color, 0.1));
      g.fillStyle = orb;
      g.beginPath();
      g.arc(b.x, b.y, r * 1.5, 0, TAU);
      g.fill();
    }
    g.restore();
  };

  /* ==========================================================
     PICKUPS
     ========================================================== */
  V.drawPickup = function (p, time) {
    const look = PICKUP_LOOK[p.type] || PICKUP_LOOK.power;
    const g = V.ctx;
    const bob = Math.sin(time * 3 + (p.seed || 0)) * 4;
    const spin = time * 1.6 + (p.seed || 0);
    const pulse = 0.8 + Math.sin(time * 4 + (p.seed || 0)) * 0.2;

    g.save();
    g.translate(p.x, p.y + bob);

    g.save();
    g.globalCompositeOperation = 'lighter';
    V.glow(look.color, 0, 0, 30 * pulse, 0.5);
    g.restore();

    /* outer ring */
    g.save();
    g.rotate(spin);
    g.strokeStyle = hexToRgba(look.color, 0.75);
    g.lineWidth = 1.4;
    g.setLineDash([5, 6]);
    g.beginPath();
    g.arc(0, 0, 17, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.restore();

    /* hex capsule */
    g.save();
    g.rotate(spin * 0.55);
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 2;
      const x = Math.cos(a) * 13;
      const y = Math.sin(a) * 13;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    const fill = g.createLinearGradient(0, -13, 0, 13);
    fill.addColorStop(0, 'rgba(255,255,255,0.9)');
    fill.addColorStop(0.5, hexToRgba(look.color, 0.35));
    fill.addColorStop(1, 'rgba(5,7,18,0.85)');
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = look.color;
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();

    /* letter */
    g.fillStyle = '#ffffff';
    g.font = '700 14px "Cascadia Mono", Consolas, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = look.color;
    g.shadowBlur = 10;
    g.fillText(look.label, 0, 1);
    g.shadowBlur = 0;

    /* falling sparkle */
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = hexToRgba(look.color, 0.5);
    g.beginPath();
    g.arc(0, 19 + Math.sin(time * 5 + (p.seed || 0)) * 3, 1.2, 0, TAU);
    g.fill();
    g.restore();

    g.restore();
  };
})();
