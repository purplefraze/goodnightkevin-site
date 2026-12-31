/* Shared helpers for Goodnight Kevin */
(function () {
  const GK = (window.GK = window.GK || {});

  GK.store = {
    get(key) {
      try { const v = parseInt(localStorage.getItem("gk_best_" + key) || "0", 10); return isNaN(v) ? 0 : v; } catch (e) { return 0; }
    },
    set(key, val) {
      try { localStorage.setItem("gk_best_" + key, String(val)); } catch (e) { /* storage blocked: best just won't persist */ }
    },
  };

  GK.isTouch = function () {
    return window.matchMedia && (window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
  };

  GK.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  GK.rand = (a, b) => a + Math.random() * (b - a);

  // Pink bubble drawing, used by every game.
  GK.drawBubble = function (ctx, x, y, r, glow) {
    ctx.save();
    if (glow !== false) { ctx.shadowColor = "rgba(255,122,195,0.85)"; ctx.shadowBlur = r * 1.6; }
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.08, x, y, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.18, "#ffd6ee");
    g.addColorStop(0.55, "#ff7ac3");
    g.addColorStop(1, "#c93d8f");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 220, 240, 0.75)"; ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.stroke();
    // little shine
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.4, r * 0.2, r * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // Fit a logical W x H playfield into the stage, crisp on retina.
  GK.fitCanvas = function (canvas, stage, W, H) {
    const rect = stage.getBoundingClientRect();
    const pad = 8;
    const aw = Math.max(50, rect.width - pad * 2), ah = Math.max(50, rect.height - pad * 2);
    const scale = Math.min(aw / W, ah / H);
    const cssW = Math.floor(W * scale), cssH = Math.floor(H * scale);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    return { cssW, cssH, scale };
  };

  // Pointer position in logical coordinates.
  GK.logicalPos = function (canvas, ev, W, H) {
    const r = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H,
             fx: (ev.clientX - r.left) / r.width, fy: (ev.clientY - r.top) / r.height };
  };
})();
