/* Goodnight Kevin: Pong. One player vs a simple AI, pink ball, first to 7. */
(function () {
  const GK = window.GK;
  const W = 400, H = 640;
  const PW = 92, PH = 14, PR = 7;
  const R = 10;
  const WIN = 7;
  const PY = H - 46;     // player paddle y (top edge)
  const AY = 32;         // AI paddle y

  function create(api) {
    const canvas = api.canvas;
    const ctx = canvas.getContext("2d");
    const s = {};

    function serve(towardPlayer) {
      s.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
      s.serveT = 1.1; s.serveDir = towardPlayer ? 1 : -1; s.rally = 0;
      s.trail = [];
    }
    function reset() {
      s.px = W / 2; s.ax = W / 2; s.ps = 0; s.as = 0; s.over = false;
      s.keys = { L: false, R: false }; s.target = null; s.speed = 330;
      s.aiErr = 0; s.aiTimer = 0; s.msg = ""; s.msgT = 0;
      serve(Math.random() < 0.5);
      api.score(0); api.extra("0");
    }

    function launch() {
      const ang = GK.rand(-0.45, 0.45);
      s.speed = 330;
      s.ball.vx = Math.sin(ang) * s.speed;
      s.ball.vy = Math.cos(ang) * s.speed * s.serveDir;
    }

    function paddleHit(b, padX, padY, goingDown) {
      if (b.x + R < padX - PW / 2 || b.x - R > padX + PW / 2) return false;
      if (goingDown) { if (!(b.vy > 0 && b.y + R >= padY && b.y - R <= padY + PH)) return false; b.y = padY - R; }
      else { if (!(b.vy < 0 && b.y - R <= padY + PH && b.y + R >= padY)) return false; b.y = padY + PH + R; }
      const off = GK.clamp((b.x - padX) / (PW / 2), -1, 1);
      s.speed = Math.min(760, s.speed * 1.045 + 6);
      const ang = off * 1.0; // up to ~57 degrees
      b.vx = Math.sin(ang) * s.speed;
      b.vy = Math.cos(ang) * s.speed * (goingDown ? -1 : 1);
      if (Math.abs(b.vx) < 30 && Math.abs(off) < 0.08) b.vx = GK.rand(-60, 60);
      s.rally++;
      return true;
    }

    function update(dt) {
      if (s.over) return;
      // player keyboard
      const kv = 560;
      if (s.keys.L) { s.px -= kv * dt; s.target = null; }
      if (s.keys.R) { s.px += kv * dt; s.target = null; }
      if (s.target !== null) {
        const d = s.target - s.px, m = 1400 * dt;
        s.px += Math.abs(d) <= m ? d : Math.sign(d) * m;
      }
      s.px = GK.clamp(s.px, PW / 2 + 4, W - PW / 2 - 4);

      const b = s.ball;
      // AI: tracks the ball when it's coming up, drifts to centre otherwise, with a little error
      s.aiTimer -= dt;
      if (s.aiTimer <= 0) { s.aiTimer = 0.35; s.aiErr = GK.rand(-34, 34); }
      const aiTarget = (b.vy < 0 && s.serveT <= 0) ? b.x + s.aiErr : W / 2;
      const aiSpeed = 300 + Math.min(120, s.ps * 12);
      const ad = aiTarget - s.ax, am = aiSpeed * dt;
      s.ax += Math.abs(ad) <= am ? ad : Math.sign(ad) * am;
      s.ax = GK.clamp(s.ax, PW / 2 + 4, W - PW / 2 - 4);

      if (s.msgT > 0) s.msgT -= dt;

      if (s.serveT > 0) { s.serveT -= dt; if (s.serveT <= 0) launch(); return; }

      const steps = 4, h = dt / steps;
      for (let i = 0; i < steps; i++) {
        b.x += b.vx * h; b.y += b.vy * h;
        if (b.x - R < 4) { b.x = 4 + R; b.vx = Math.abs(b.vx); }
        if (b.x + R > W - 4) { b.x = W - 4 - R; b.vx = -Math.abs(b.vx); }
        paddleHit(b, s.px, PY, true);
        paddleHit(b, s.ax, AY, false);
        if (b.y - R > H) { point(true); break; }
        if (b.y + R < 0) { point(false); break; }
      }
      s.trail.push({ x: b.x, y: b.y }); if (s.trail.length > 6) s.trail.shift();
    }

    function point(playerScored) {
      if (playerScored) { s.ps++; s.msg = "Point for you!"; }
      else { s.as++; s.msg = "Computer scores"; }
      s.msgT = 1.0;
      api.score(s.ps); api.extra(String(s.as));
      if (s.ps >= WIN || s.as >= WIN) {
        s.over = true;
        const won = s.ps > s.as;
        api.gameOver({ score: s.ps, title: won ? "You win!" : "Computer wins", kicker: s.ps + " – " + s.as,
          bestValue: s.ps, bestLabel: "Best" });
        return;
      }
      serve(!playerScored);
    }

    function draw() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1b1342"); bg.addColorStop(0.5, "#15102f"); bg.addColorStop(1, "#1b1342");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // centre line
      ctx.strokeStyle = "rgba(185,166,255,0.35)"; ctx.lineWidth = 4; ctx.setLineDash([14, 14]);
      ctx.beginPath(); ctx.moveTo(8, H / 2); ctx.lineTo(W - 8, H / 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(185,166,255,0.25)"; ctx.lineWidth = 3; ctx.strokeRect(4, 4, W - 8, H - 8);
      // big score
      ctx.textAlign = "center"; ctx.font = "800 64px Unbounded, Montserrat, sans-serif";
      ctx.fillStyle = "rgba(185,166,255,0.18)"; ctx.fillText(String(s.as), W / 2, H / 2 - 40);
      ctx.fillStyle = "rgba(255,179,221,0.2)"; ctx.fillText(String(s.ps), W / 2, H / 2 + 92);
      ctx.font = "700 13px Montserrat, sans-serif"; ctx.fillStyle = "rgba(185,166,255,0.55)";
      ctx.fillText("COMPUTER", W / 2, 80); ctx.fillStyle = "rgba(255,179,221,0.6)"; ctx.fillText("YOU", W / 2, H - 70);

      // paddles
      const pad = (x, y, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x - PW / 2, y, PW, PH, PR); ctx.fill(); };
      pad(s.ax, AY, "#b9a6ff");
      ctx.save(); ctx.shadowColor = "rgba(255,179,221,0.7)"; ctx.shadowBlur = 14; pad(s.px, PY, "#ffb3dd"); ctx.restore();

      // ball
      const b = s.ball;
      s.trail.forEach((p, i) => { ctx.fillStyle = "rgba(255,122,195," + (0.04 + 0.025 * i) + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, R * (0.5 + i * 0.07), 0, Math.PI * 2); ctx.fill(); });
      GK.drawBubble(ctx, b.x, b.y, R);

      if (s.serveT > 0 && !s.over) {
        ctx.fillStyle = "rgba(244,238,255,0.85)"; ctx.font = "700 18px Montserrat, sans-serif";
        ctx.fillText(s.serveT > 0.4 ? "Ready…" : "Go!", W / 2, H / 2 + 150);
      }
      if (s.msgT > 0 && s.serveT > 0.2) {
        ctx.fillStyle = "#ffd6ee"; ctx.font = "800 20px Montserrat, sans-serif";
        ctx.fillText(s.msg, W / 2, H / 2 - 130);
      }
    }

    // input
    let pid = null;
    function onDown(ev) { ev.preventDefault(); pid = ev.pointerId; s.target = GK.logicalPos(canvas, ev, W, H).x; try { canvas.setPointerCapture(ev.pointerId); } catch (e) {} }
    function onMove(ev) { if (pid === null || ev.pointerId !== pid) return; ev.preventDefault(); s.target = GK.logicalPos(canvas, ev, W, H).x; }
    function onUp(ev) { if (ev.pointerId === pid) pid = null; }
    function key(ev, down) {
      const k = ev.key;
      if (["ArrowLeft", "ArrowRight", "a", "d", "A", "D"].includes(k)) ev.preventDefault();
      if (k === "ArrowLeft" || k === "a" || k === "A") s.keys.L = down;
      if (k === "ArrowRight" || k === "d" || k === "D") s.keys.R = down;
    }
    const kd = (e) => key(e, true), ku = (e) => key(e, false);
    function bind() {
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      window.addEventListener("keydown", kd);
      window.addEventListener("keyup", ku);
    }
    function unbind() {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      pid = null;
    }
    reset();
    return { W, H, reset, update, draw, bind, unbind, usePad: false, state: s,
      debug: () => ({ ps: s.ps, as: s.as, px: s.px, ax: s.ax, ball: { ...s.ball }, serveT: s.serveT, over: s.over }) };
  }

  GK.games = GK.games || {};
  GK.games.pong = {
    name: "Pong", extraLabel: "CPU", create,
    help: () => GK.isTouch()
      ? "Drag anywhere to move your paddle.\nFirst to 7 wins."
      : "← → or A / D to move your paddle.\nFirst to 7 wins.",
  };
})();
