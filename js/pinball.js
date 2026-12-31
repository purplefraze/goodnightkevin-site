/* Goodnight Kevin: Pinball. Pink bubble ball, 69-second rounds. */
(function () {
  const GK = window.GK;
  const W = 400, H = 700;
  const R = 11;                 // ball radius
  const ROUND = 69;             // seconds
  const G = 950;                // gravity
  const MAXV = 1700;

  // Static geometry -----------------------------------------------------
  // segments: [x1,y1,x2,y2, radius, bounce, kind]
  const SEGS = [
    [16, 190, 16, 684, 6, 0.45, "wall"],            // left wall
    [384, 190, 384, 684, 6, 0.45, "wall"],          // right wall
    [344, 684, 344, 150, 5, 0.3, "wall"],           // plunger lane divider
    [56, 486, 108, 548, 9, 0.95, "sling"],          // left slingshot
    [340, 486, 292, 548, 9, 0.95, "sling"],         // right slingshot
    [22, 540, 104, 592, 6, 0.4, "inlane"],          // left inlane
    [338, 540, 296, 592, 6, 0.4, "inlane"],         // right inlane
  ];
  const GATE = { x1: 346, y1: 118, x2: 382, y2: 118 }; // one-way gate at the top of the plunger lane
  // arcs: cx, cy, r (inner radius of wall), a0, a1
  const ARCS = [
    { cx: 200, cy: 190, r: 184 },
  ];
  const BUMPERS = [
    { x: 140, y: 215, r: 30 },
    { x: 262, y: 215, r: 30 },
    { x: 201, y: 315, r: 32 },
  ];
  const POSTS = [ { x: 92, y: 330, r: 9 }, { x: 282, y: 330, r: 9 } ];

  const FL = { px: 112, py: 596, len: 70, r: 9 };   // left flipper pivot
  const FR = { px: 288, py: 596, len: 70, r: 9 };
  const REST_L = 0.48, UP_L = -0.48;                // radians, y down
  const REST_R = Math.PI - 0.48, UP_R = Math.PI + 0.48;
  const FLIP_SPEED = 24;                           // rad/s

  function create(api) {
    const canvas = api.canvas;
    const ctx = canvas.getContext("2d");

    const s = {
      ball: null, score: 0, time: ROUND, balls: 3, state: "ready", // ready | play | drain | over
      left: false, right: false,
      aL: REST_L, aR: REST_R, wL: 0, wR: 0,
      plunger: 0, charging: false,
      drainT: 0, flash: [], msg: "", msgT: 0, bump: [0, 0, 0], sling: [0, 0],
      trail: [], elapsed: 0,
    };

    function newBall() {
      s.ball = { x: 364, y: 640, vx: 0, vy: 0, held: true };
      s.state = "ready"; s.plunger = 0; s.charging = false; s.trail.length = 0;
    }
    function reset() {
      s.score = 0; s.time = ROUND; s.balls = 3; s.elapsed = 0; s.flash.length = 0;
      s.left = s.right = false; s.aL = REST_L; s.aR = REST_R;
      newBall();
      api.score(0); api.extra(Math.ceil(ROUND));
    }

    function launch() {
      if (s.state !== "ready" || !s.ball.held) return;
      const power = 0.55 + 0.45 * s.plunger;
      s.ball.held = false;
      s.ball.vy = -(1180 + 380 * power);
      s.ball.vx = 0;
      s.state = "play"; s.charging = false;
    }

    function addScore(n, x, y, label) {
      s.score += n; api.score(s.score);
      if (label) s.flash.push({ x, y, t: 0.8, text: label });
    }

    // --- collisions -----------------------------------------------------
    function hitSegment(b, x1, y1, x2, y2, rad, bounce, kind, idx, surfVx, surfVy) {
      const dx = x2 - x1, dy = y2 - y1;
      const L2 = dx * dx + dy * dy || 1;
      let t = ((b.x - x1) * dx + (b.y - y1) * dy) / L2;
      t = GK.clamp(t, 0, 1);
      const cx = x1 + dx * t, cy = y1 + dy * t;
      let nx = b.x - cx, ny = b.y - cy;
      let d = Math.hypot(nx, ny);
      const minD = R + rad;
      if (d >= minD) return false;
      if (d < 1e-6) { nx = -dy; ny = dx; d = Math.hypot(nx, ny); }
      nx /= d; ny /= d;
      b.x = cx + nx * minD; b.y = cy + ny * minD;
      const rvx = b.vx - (surfVx || 0), rvy = b.vy - (surfVy || 0);
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        b.vx -= (1 + bounce) * vn * nx;
        b.vy -= (1 + bounce) * vn * ny;
        if (kind === "sling" && -vn > 60) {
          b.vx += nx * 260; b.vy += ny * 260;
          addScore(50, cx, cy, "+50"); s.sling[idx] = 0.15;
        } else if (kind === "flipper" && -vn > 40) {
          addScore(5, cx, cy);
        }
      }
      return true;
    }

    function hitCircle(b, c, bounce, kind, idx) {
      let nx = b.x - c.x, ny = b.y - c.y;
      let d = Math.hypot(nx, ny);
      const minD = R + c.r;
      if (d >= minD) return false;
      if (d < 1e-6) { nx = 0; ny = -1; d = 1; }
      nx /= d; ny /= d;
      b.x = c.x + nx * minD; b.y = c.y + ny * minD;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + bounce) * vn * nx;
        b.vy -= (1 + bounce) * vn * ny;
        if (kind === "bumper") {
          const kick = 330;
          b.vx += nx * kick; b.vy += ny * kick;
          addScore(100, c.x, c.y - c.r - 14, "+100");
          s.bump[idx] = 0.18;
        }
      }
      return true;
    }

    function hitArc(b, a) {
      // ball is inside the dome; wall is outside radius a.r
      const dx = b.x - a.cx, dy = b.y - a.cy;
      const ang = Math.atan2(dy, dx);
      const inArc = dy <= 0; // upper half
      const d = Math.hypot(dx, dy);
      if (!inArc) return;
      const maxD = a.r - R;
      if (d > maxD) {
        const nx = -dx / d, ny = -dy / d; // inward normal
        b.x = a.cx - nx * maxD; b.y = a.cy - ny * maxD;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; }
      }
    }

    function flipperTip(f, a) { return { x: f.px + Math.cos(a) * f.len, y: f.py + Math.sin(a) * f.len }; }

    function step(dt) {
      const b = s.ball;
      // flippers
      const tgtL = s.left ? UP_L : REST_L, tgtR = s.right ? UP_R : REST_R;
      const prevL = s.aL, prevR = s.aR;
      const mv = (cur, tgt) => { const d = tgt - cur, m = FLIP_SPEED * dt * (Math.abs(tgt - cur) > 0.3 && ((tgt < cur && tgt === UP_L) || (tgt > cur && tgt === UP_R)) ? 1.25 : 0.8); return Math.abs(d) <= m ? tgt : cur + Math.sign(d) * m; };
      s.aL = mv(s.aL, tgtL); s.aR = mv(s.aR, tgtR);
      s.wL = (s.aL - prevL) / dt; s.wR = (s.aR - prevR) / dt;

      if (s.state === "ready") {
        if (s.charging) s.plunger = Math.min(1, s.plunger + dt * 1.2);
        return;
      }
      if (s.state !== "play") return;

      b.vy += G * dt;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;

      for (let i = 0; i < SEGS.length; i++) {
        const g = SEGS[i];
        hitSegment(b, g[0], g[1], g[2], g[3], g[4], g[5], g[6], g[6] === "sling" ? (g[0] < 200 ? 0 : 1) : 0);
      }
      // one-way gate: the launched bubble passes upward, nothing falls back into the lane
      if (b.x > 344 && b.vy > 0) hitSegment(b, GATE.x1, GATE.y1, GATE.x2, GATE.y2, 3, 0.3, "gate", 0);
      // plunger lane floor
      hitSegment(b, 344, 684, 384, 684, 6, 0.2, "wall", 0);
      // bottom walls under the flippers' outer sides (keep ball from escaping sideways)
      hitSegment(b, 16, 684, 60, 684, 6, 0.3, "wall", 0);
      hitSegment(b, 340, 684, 384, 684, 6, 0.3, "wall", 0);
      for (const a of ARCS) hitArc(b, a);
      // lane exit curve: guide the ball from the lane over the top to the left
      BUMPERS.forEach((c, i) => hitCircle(b, c, 0.6, "bumper", i));
      POSTS.forEach((c) => hitCircle(b, c, 0.8, "post", 0));

      // flippers: surface velocity at contact ~ omega x r
      const tL = flipperTip(FL, s.aL), tR = flipperTip(FR, s.aR);
      const surf = (f, w, bx, by) => { const rx = bx - f.px, ry = by - f.py; return { vx: -w * ry, vy: w * rx }; };
      let sv = surf(FL, s.wL, b.x, b.y);
      hitSegment(b, FL.px, FL.py, tL.x, tL.y, FL.r, 0.45, "flipper", 0, sv.vx, sv.vy);
      sv = surf(FR, s.wR, b.x, b.y);
      hitSegment(b, FR.px, FR.py, tR.x, tR.y, FR.r, 0.45, "flipper", 0, sv.vx, sv.vy);

      // safety: if the bubble ends up resting in the plunger lane mid-play, fire it again
      if (b.x > 346 && b.y > 600 && Math.hypot(b.vx, b.vy) < 30) {
        s.laneRest = (s.laneRest || 0) + dt;
        if (s.laneRest > 0.6) { b.vy = -1450; b.vx = 0; s.laneRest = 0; }
      } else s.laneRest = 0;
      // safety: nudge a bubble that gets wedged anywhere for too long
      if (Math.hypot(b.vx, b.vy) < 12) {
        s.still = (s.still || 0) + dt;
        if (s.still > 2.5) { b.vy -= 420; b.vx += (b.x < 200 ? 160 : -160); s.still = 0; }
      } else s.still = 0;

      s.trail.push({ x: b.x, y: b.y }); if (s.trail.length > 7) s.trail.shift();

      if (b.y > H + 30) {
        s.state = "drain"; s.drainT = 1.0; s.balls -= 1;
      }
    }

    function update(dt) {
      if (s.state === "over") return;
      s.elapsed += dt;
      s.time -= dt;
      api.extra(Math.max(0, Math.ceil(s.time)));
      for (let i = 0; i < 3; i++) s.bump[i] = Math.max(0, s.bump[i] - dt);
      for (let i = 0; i < 2; i++) s.sling[i] = Math.max(0, s.sling[i] - dt);
      s.flash.forEach((f) => { f.t -= dt; f.y -= dt * 30; });
      s.flash = s.flash.filter((f) => f.t > 0);

      if (s.state === "drain") {
        s.drainT -= dt;
        if (s.drainT <= 0) {
          if (s.balls <= 0 || s.time <= 0) return end();
          newBall();
        }
      }
      const sub = 6, h = dt / sub;
      for (let i = 0; i < sub; i++) step(h);

      if (s.time <= 0 && s.state !== "drain") return end();
      if (s.time <= 0 && s.state === "drain" && s.drainT < 0.9) return end();
    }

    function end() {
      if (s.state === "over") return;
      s.state = "over";
      api.gameOver({ score: s.score, title: s.time <= 0 ? "Time's up!" : "Out of balls!", kicker: "Round over" });
    }

    // --- drawing ----------------------------------------------------------
    function draw() {
      // table background: cozy blanket pattern
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1d1446"); bg.addColorStop(1, "#120c2e");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(185,166,255,0.06)"; ctx.lineWidth = 2;
      for (let y = -W; y < H; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + W); ctx.stroke(); }

      // stars
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      [[60, 90], [300, 70], [110, 400], [300, 410], [200, 150]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); });

      // walls
      ctx.lineCap = "round";
      ctx.strokeStyle = "#8f7ae0"; ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(16, 684); ctx.lineTo(16, 190);
      ctx.arc(200, 190, 184, Math.PI, Math.PI * 2);
      ctx.lineTo(384, 684);
      ctx.stroke();
      ctx.strokeStyle = "#6d59b8"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(344, 684); ctx.lineTo(344, 150); ctx.stroke();
      // lane floor
      ctx.beginPath(); ctx.moveTo(344, 684); ctx.lineTo(384, 684); ctx.stroke();

      // inlanes
      ctx.strokeStyle = "#b9a6ff"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(22, 540); ctx.lineTo(104, 592); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(338, 540); ctx.lineTo(296, 592); ctx.stroke();
      // one-way gate
      ctx.strokeStyle = "rgba(255,179,221,0.7)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(GATE.x1, GATE.y1); ctx.lineTo(GATE.x2, GATE.y2); ctx.stroke();
      // slingshots
      [[56, 486, 108, 548, 0], [340, 486, 292, 548, 1]].forEach(([x1, y1, x2, y2, i]) => {
        ctx.strokeStyle = s.sling[i] > 0 ? "#ffffff" : "#ff9ad5"; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });

      // posts
      POSTS.forEach((p) => { ctx.fillStyle = "#cdbfff"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });

      // bumpers
      BUMPERS.forEach((c, i) => {
        const lit = s.bump[i] > 0;
        ctx.save();
        ctx.shadowColor = "rgba(255,122,195,0.8)"; ctx.shadowBlur = lit ? 34 : 16;
        ctx.fillStyle = lit ? "#ffd3ec" : "#ff7ac3";
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = lit ? "#ffffff" : "#3a1d5c";
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r - 4, 0, Math.PI * 2); ctx.stroke();
      });

      // flippers
      const drawFlip = (f, a) => {
        const t = flipperTip(f, a);
        ctx.lineCap = "round";
        ctx.strokeStyle = "#ffb3dd"; ctx.lineWidth = f.r * 2;
        ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(t.x, t.y); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(f.px, f.py, 4, 0, Math.PI * 2); ctx.fill();
      };
      drawFlip(FL, s.aL); drawFlip(FR, s.aR);

      // plunger
      const py = 668 + s.plunger * 12;
      ctx.fillStyle = "#b9a6ff"; ctx.fillRect(352, py, 24, 8);
      ctx.fillStyle = "#8f7ae0"; ctx.fillRect(361, py + 8, 6, 684 - py - 8);

      // ball trail + pink bubble
      const b = s.ball;
      if (b && s.state !== "drain") {
        s.trail.forEach((p, i) => { ctx.fillStyle = "rgba(255,122,195," + (0.05 + 0.03 * i) + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, R * (0.5 + i * 0.06), 0, Math.PI * 2); ctx.fill(); });
        GK.drawBubble(ctx, b.x, b.y, R);
      }

      // balls left
      for (let i = 0; i < s.balls; i++) GK.drawBubble(ctx, 36 + i * 24, 668, 8, false);

      // hints
      ctx.textAlign = "center"; ctx.fillStyle = "rgba(244,238,255,0.85)";
      if (s.state === "ready") {
        ctx.font = "700 18px Montserrat, sans-serif";
        ctx.fillText(GK.isTouch() ? "Hold, then release to launch" : "Hold Space, release to launch", 190, 440);
      }
      s.flash.forEach((f) => {
        ctx.globalAlpha = Math.min(1, f.t * 2); ctx.fillStyle = "#ffd6ee"; ctx.font = "800 18px Montserrat, sans-serif";
        ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1;
      });
    }

    // --- input ------------------------------------------------------------
    const pointers = new Map();
    function side(ev) { return GK.logicalPos(canvas, ev, W, H).fx < 0.5 ? "L" : "R"; }
    function onDown(ev) {
      if (s.state === "over") return;
      ev.preventDefault();
      const sd = side(ev); pointers.set(ev.pointerId, sd);
      if (sd === "L") s.left = true; else s.right = true;
      if (s.state === "ready") s.charging = true;
    }
    function onUp(ev) {
      const sd = pointers.get(ev.pointerId); pointers.delete(ev.pointerId);
      const still = [...pointers.values()];
      if (sd === "L" && !still.includes("L")) s.left = false;
      if (sd === "R" && !still.includes("R")) s.right = false;
      if (s.state === "ready" && pointers.size === 0 && s.charging) launch();
    }
    const keys = {};
    function onKey(ev, down) {
      const k = ev.key;
      if (["ArrowLeft", "ArrowRight", " ", "a", "d", "A", "D", "ArrowDown", "ArrowUp"].includes(k)) ev.preventDefault();
      if (k === "ArrowLeft" || k === "a" || k === "A") s.left = down;
      if (k === "ArrowRight" || k === "d" || k === "D") s.right = down;
      if (k === " " || k === "ArrowDown" || k === "ArrowUp" || k === "Enter") {
        if (down && !keys.launch) { keys.launch = true; if (s.state === "ready") s.charging = true; }
        if (!down && keys.launch) { keys.launch = false; if (s.state === "ready") launch(); }
      }
    }
    const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);

    function bind() {
      canvas.addEventListener("pointerdown", onDown);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      window.addEventListener("keydown", kd);
      window.addEventListener("keyup", ku);
    }
    function unbind() {
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      pointers.clear();
    }
    function setPad(which, down) { // on-screen pad buttons
      if (which === "L") s.left = down; else s.right = down;
      if (s.state === "ready") { if (down) s.charging = true; else if (!s.left && !s.right) launch(); }
    }

    reset();
    return { W, H, reset, update, draw, bind, unbind, setPad, usePad: false, state: s,
      debug: () => ({ state: s.state, score: s.score, time: s.time, balls: s.balls, ball: s.ball && { ...s.ball } }) };
  }

  GK.games = GK.games || {};
  GK.games.pinball = {
    name: "Pinball", extraLabel: "Time", create,
    help: () => GK.isTouch()
      ? "Tap the left or right side to flip.\nHold, then let go to launch the pink bubble.\n3 bubbles, 69 seconds."
      : "← → or A / D to flip.\nHold Space, then release to launch the pink bubble.\n3 bubbles, 69 seconds.",
  };
})();
