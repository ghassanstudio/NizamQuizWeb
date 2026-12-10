/**
 * مؤثر احتفالي خفيف (ألعاب نارية) يُرسم على Canvas فوق الواجهة
 * عند كل 10 إجابات صحيحة، ثم يتوقف تلقائياً دون التأثير على الأداء.
 */
(function (root) {
  "use strict";

  var canvas = null;
  var ctx = null;
  var particles = [];
  var animationId = null;
  var lastBurst = 0;
  var endTime = 0;
  var reduceMotion = false;

  var COLORS = ["#E4C16C", "#F3E3B5", "#7FB8A7", "#C98B5A", "#FFFFFF"];

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.className = "fireworks-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
    try {
      reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      reduceMotion = false;
    }
  }

  function resize() {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burst(x, y) {
    var color = COLORS[Math.floor(Math.random() * COLORS.length)];
    var count = reduceMotion ? 10 : 34;
    for (var i = 0; i < count; i++) {
      var angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      var speed = 1.6 + Math.random() * 3.4;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.012 + Math.random() * 0.016,
        color: color,
        size: 1.5 + Math.random() * 2.2
      });
    }
  }

  function frame(now) {
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    if (now - lastBurst > 420 && now < endTime - 500) {
      lastBurst = now;
      burst(
        window.innerWidth * (0.2 + Math.random() * 0.6),
        window.innerHeight * (0.15 + Math.random() * 0.4)
      );
    }

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.045;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (now < endTime || particles.length) {
      animationId = window.requestAnimationFrame(frame);
    } else {
      stop();
    }
  }

  function stop() {
    if (animationId !== null) {
      window.cancelAnimationFrame(animationId);
      animationId = null;
    }
    particles = [];
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  /** إطلاق الاحتفال لمدة قصيرة. */
  function celebrate() {
    ensureCanvas();
    endTime = performance.now() + (reduceMotion ? 900 : 2200);
    lastBurst = 0;
    if (animationId === null) {
      animationId = window.requestAnimationFrame(frame);
    }
  }

  root.NizamEffects = { celebrate: celebrate, stop: stop };
})(window);
