/* Goodnight Kevin: screens, HUD, overlays and the game loop. */
(function () {
  const GK = window.GK;
  const $ = (id) => document.getElementById(id);
  const home = $("screen-home"), gameScreen = $("screen-game");
  const canvas = $("cv"), stage = $("stage");
  const ovStart = $("overlay-start"), ovPause = $("overlay-pause"), ovOver = $("overlay-over");

  let current = null;     // active game instance
  let currentKey = null;
  let mode = "home";      // home | start | play | pause | over
  let raf = 0, last = 0;

  function refreshBest() {
    document.querySelectorAll("[data-best]").forEach((el) => {
      const v = GK.store.get(el.getAttribute("data-best"));
      el.textContent = v > 0 ? "Best " + v : "";
    });
  }

  function resize() {
    if (!current) return;
    GK.fitCanvas(canvas, stage, current.W, current.H);
    current.draw();
  }

  function showHome() {
    stopLoop();
    if (current) { current.unbind(); current = null; }
    currentKey = null; mode = "home";
    gameScreen.hidden = true; home.hidden = false;
    refreshBest();
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }

  function openGame(key, pushHash) {
    const def = GK.games[key];
    if (!def) return showHome();
    if (current) current.unbind();
    stopLoop();
    currentKey = key;
    home.hidden = true; gameScreen.hidden = false;
    $("hud-title").textContent = def.name;
    $("hud-extra-label").textContent = def.extraLabel;
    $("hud-best").textContent = GK.store.get(key);

    const api = {
      canvas,
      score: (v) => { $("hud-score").textContent = v; },
      extra: (v) => { $("hud-extra").textContent = v; },
      gameOver: onGameOver,
    };
    current = def.create(api);
    gameScreen.classList.toggle("show-pad", !!current.usePad);
    $("start-title").textContent = def.name;
    $("start-help").textContent = def.help();
    ovStart.hidden = false; ovPause.hidden = true; ovOver.hidden = true;
    mode = "start";
    resize();
    if (pushHash !== false && location.hash !== "#" + key) history.pushState({ game: key }, "", "#" + key);
    $("btn-start").focus({ preventScroll: true });
  }

  function startPlay() {
    if (!current) return;
    current.reset();
    ovStart.hidden = true; ovPause.hidden = true; ovOver.hidden = true;
    mode = "play";
    current.bind();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    startLoop();
  }

  function pause() {
    if (mode !== "play") return;
    mode = "pause"; stopLoop(); current.unbind();
    ovPause.hidden = false;
  }
  function resume() {
    if (mode !== "pause") return;
    mode = "play"; ovPause.hidden = true; current.bind();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    startLoop();
  }

  function onGameOver(res) {
    if (mode !== "play") return;
    mode = "over"; stopLoop(); current.unbind();
    current.draw();
    const best = GK.store.get(currentKey);
    const isBest = res.score > best;
    if (isBest) GK.store.set(currentKey, res.score);
    $("hud-best").textContent = GK.store.get(currentKey);
    $("over-kicker").textContent = res.kicker || "Game over";
    $("over-title").textContent = isBest && res.score > 0 ? "New best!" : (res.title || "Nice run!");
    $("over-score").textContent = currentKey === "pong" ? res.score + (res.score === 1 ? " point" : " points") : res.score;
    $("over-best").textContent = "Best " + GK.store.get(currentKey);
    ovOver.hidden = false;
    $("btn-again").focus({ preventScroll: true });
  }

  function loop(ts) {
    if (mode !== "play") return;
    const dt = Math.min(0.033, Math.max(0, (ts - last) / 1000 || 0));
    last = ts;
    current.update(dt);
    current.draw();
    if (mode === "play") raf = requestAnimationFrame(loop);
  }
  function startLoop() { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }

  // buttons
  document.querySelectorAll(".game-btn").forEach((b) => b.addEventListener("click", () => openGame(b.dataset.game)));
  $("btn-start").addEventListener("click", startPlay);
  $("btn-again").addEventListener("click", startPlay);
  $("btn-home").addEventListener("click", showHome);
  $("btn-quit").addEventListener("click", showHome);
  $("btn-over-home").addEventListener("click", showHome);
  $("btn-pause").addEventListener("click", () => { if (mode === "play") pause(); else if (mode === "pause") resume(); });
  $("btn-resume").addEventListener("click", resume);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "p" || e.key === "P") {
      if (mode === "play") { e.preventDefault(); pause(); }
      else if (mode === "pause") { e.preventDefault(); resume(); }
    }
    if ((e.key === "Enter" || e.key === " ") && mode === "start" && e.target === document.body) { e.preventDefault(); startPlay(); }
    if ((e.key === "Enter") && mode === "over" && e.target === document.body) { e.preventDefault(); startPlay(); }
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 150));
  window.addEventListener("popstate", () => {
    const key = location.hash.replace("#", "");
    if (GK.games[key]) openGame(key, false); else showHome();
  });

  // on-screen pad (only shown for games that ask for it)
  document.querySelectorAll(".tp").forEach((tp) => {
    const which = tp.classList.contains("tp-left") ? "L" : "R";
    const set = (down) => (e) => { e.preventDefault(); tp.classList.toggle("on", down); if (current && current.setPad) current.setPad(which, down); };
    tp.addEventListener("pointerdown", set(true));
    tp.addEventListener("pointerup", set(false));
    tp.addEventListener("pointercancel", set(false));
    tp.addEventListener("pointerleave", set(false));
  });

  // debug hook for testing
  window.__gk = { get game() { return current; }, get key() { return currentKey; }, get mode() { return mode; } };

  refreshBest();
  const initial = location.hash.replace("#", "");
  if (GK.games[initial]) openGame(initial, false);
})();
