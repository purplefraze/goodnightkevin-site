/* Goodnight Kevin: Snake. The snake eats pink balls and grows a little each time. */
(function () {
  const GK = window.GK;
  const COLS = 15, ROWS = 24, C = 26;
  const W = COLS * C, H = ROWS * C;

  function create(api) {
    const canvas = api.canvas;
    const ctx = canvas.getContext("2d");
    const s = {};

    function placeFood() {
      const free = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
        if (!s.snake.some((p) => p.x === x && p.y === y)) free.push({ x, y });
      s.food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
    }
    function reset() {
      const cy = Math.floor(ROWS / 2);
      s.snake = [{ x: 7, y: cy }, { x: 6, y: cy }, { x: 5, y: cy }, { x: 4, y: cy }];
      s.dir = { x: 1, y: 0 }; s.queue = [];
      s.score = 0; s.eaten = 0; s.grow = 0; s.acc = 0; s.over = false; s.dead = false; s.deadT = 0;
      s.pops = []; s.t = 0;
      placeFood();
      api.score(0); api.extra(s.snake.length);
    }
    const interval = () => Math.max(0.075, 0.16 - s.eaten * 0.0035);

    function turn(dx, dy) {
      const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
      if (dx === -last.x && dy === -last.y) return;       // no reversing
      if (dx === last.x && dy === last.y) return;
      if (s.queue.length < 3) s.queue.push({ x: dx, y: dy });
    }

    function stepOnce() {
      if (s.queue.length) s.dir = s.queue.shift();
      const h = s.snake[0];
      const n = { x: h.x + s.dir.x, y: h.y + s.dir.y };
      const willEat = s.food && n.x === s.food.x && n.y === s.food.y;
      const body = (willEat || s.grow > 0) ? s.snake : s.snake.slice(0, -1); // tail moves away unless growing
      if (n.x < 0 || n.y < 0 || n.x >= COLS || n.y >= ROWS || body.some((p) => p.x === n.x && p.y === n.y)) {
        s.dead = true; s.deadT = 0.9; return;
      }
      s.snake.unshift(n);
      if (willEat) {
        s.eaten++; s.grow += 2; s.score += 10;
        s.pops.push({ x: n.x, y: n.y, t: 0.5 });
        api.score(s.score);
        placeFood();
      }
      if (s.grow > 0) s.grow--; else s.snake.pop();
      api.extra(s.snake.length);
      if (!s.food) { s.dead = true; s.deadT = 0.9; s.won = true; }
    }

    function update(dt) {
      if (s.over) return;
      s.t += dt;
      s.pops.forEach((p) => (p.t -= dt)); s.pops = s.pops.filter((p) => p.t > 0);
      if (s.dead) {
        s.deadT -= dt;
        if (s.deadT <= 0) { s.over = true; api.gameOver({ score: s.score, title: s.won ? "You filled the bed!" : "Caught!", kicker: "Game over" }); }
        return;
      }
      s.acc += dt;
      let guard = 0;
      while (s.acc >= interval() && guard++ < 5) { s.acc -= interval(); stepOnce(); if (s.dead) { s.acc = 0; break; } }
    }

    function draw() {
      ctx.fillStyle = "#141033"; ctx.fillRect(0, 0, W, H);
      // blanket checks
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if ((x + y) % 2 === 0) { ctx.fillStyle = "rgba(185,166,255,0.045)"; ctx.fillRect(x * C, y * C, C, C); }
      }
      // pillow hint at top
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      ctx.beginPath(); ctx.roundRect(30, 14, W - 60, 70, 26); ctx.fill();

      // pink ball food (pulsing)
      if (s.food) {
        const p = 1 + Math.sin(s.t * 6) * 0.07;
        GK.drawBubble(ctx, s.food.x * C + C / 2, s.food.y * C + C / 2, C * 0.36 * p);
      }

      // snake body: connected rounded segments
      const sn = s.snake;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = s.dead && Math.floor(s.t * 10) % 2 ? "#4f9e82" : "#7ee0b8";
      ctx.lineWidth = C * 0.74;
      ctx.beginPath();
      sn.forEach((p, i) => { const x = p.x * C + C / 2, y = p.y * C + C / 2; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      if (sn.length === 1) ctx.lineTo(sn[0].x * C + C / 2 + 0.1, sn[0].y * C + C / 2);
      ctx.stroke();
      // belly stripe
      ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = C * 0.22;
      ctx.beginPath();
      sn.forEach((p, i) => { const x = p.x * C + C / 2, y = p.y * C + C / 2; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();

      // head with eyes looking in direction of travel
      const h = sn[0], hx = h.x * C + C / 2, hy = h.y * C + C / 2;
      ctx.fillStyle = "#8ff0c8"; ctx.beginPath(); ctx.arc(hx, hy, C * 0.44, 0, Math.PI * 2); ctx.fill();
      const d = s.dir, px = -d.y, py = d.x;
      [-1, 1].forEach((k) => {
        const ex = hx + d.x * C * 0.14 + px * k * C * 0.18, ey = hy + d.y * C * 0.14 + py * k * C * 0.18;
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex, ey, C * 0.12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1b1438"; ctx.beginPath(); ctx.arc(ex + d.x * C * 0.04, ey + d.y * C * 0.04, C * 0.06, 0, Math.PI * 2); ctx.fill();
      });

      // eat pops
      s.pops.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.t * 2); ctx.strokeStyle = "#ffb3dd"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x * C + C / 2, p.y * C + C / 2, C * (0.4 + (0.5 - p.t) * 1.2), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      });
    }

    // input
    let start = null;
    function onDown(ev) { ev.preventDefault(); start = { x: ev.clientX, y: ev.clientY, id: ev.pointerId, used: false }; }
    function onMove(ev) {
      if (!start || ev.pointerId !== start.id) return;
      const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
      if (Math.hypot(dx, dy) < 22) return;
      if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
      start.x = ev.clientX; start.y = ev.clientY; start.used = true;
    }
    function onUp(ev) {
      if (!start || ev.pointerId !== start.id) return;
      if (!start.used) {
        // tap: turn toward the tapped side relative to the head, in the perpendicular axis
        const p = GK.logicalPos(canvas, ev, W, H);
        const h = s.snake[0];
        const hx = h.x * C + C / 2, hy = h.y * C + C / 2;
        if (s.dir.x !== 0) { if (Math.abs(p.y - hy) > C * 0.5) turn(0, p.y < hy ? -1 : 1); }
        else { if (Math.abs(p.x - hx) > C * 0.5) turn(p.x < hx ? -1 : 1, 0); }
      }
      start = null;
    }
    function kd(ev) {
      const k = ev.key;
      const map = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
      if (map[k]) { ev.preventDefault(); turn(map[k][0], map[k][1]); }
    }
    function bind() {
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("keydown", kd);
    }
    function unbind() {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", kd);
    }
    reset();
    return { W, H, reset, update, draw, bind, unbind, usePad: false, state: s,
      debug: () => ({ score: s.score, len: s.snake.length, dir: { ...s.dir }, head: { ...s.snake[0] }, food: s.food && { ...s.food }, dead: s.dead, over: s.over }) };
  }

  GK.games = GK.games || {};
  GK.games.snake = {
    name: "Snake", extraLabel: "Length", create,
    help: () => GK.isTouch()
      ? "Swipe to steer, or tap the side you want to turn to.\nEvery pink ball makes the snake a little longer."
      : "Arrow keys or WASD to steer.\nEvery pink ball makes the snake a little longer.",
  };
})();
