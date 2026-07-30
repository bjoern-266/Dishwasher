/* game.js — Spül dich frei
 * Sauber getrennt: STATE · DATEN · RENDER · INPUT · SCORING
 * Reines ES6 im Browser, kein Build-Step, keine Server-Abhängigkeit.
 */
(function () {
  "use strict";

  // ============================================================
  // KONFIG
  // ============================================================
  const GRID_COLS = 6;
  const GRID_ROWS = 2;
  const QUEUE_MAX = 8;              // Fließband-Kapazität -> Überlauf = Game Over
  const SPAWN_START_MS = 3200;     // Start-Spawnrate
  const SPAWN_MIN_MS = 1100;       // schnellste Spawnrate
  const SPAWN_RAMP = 90;           // Beschleunigung pro Teil (ms schneller)
  const CHECK_DELAY_MS = 900;      // "Etikett prüfen" kostet einen Moment
  const AUTOSTART_FILL = 0.85;     // Maschine startet automatisch ab dieser Füllung

  // ============================================================
  // STATE
  // ============================================================
  const state = {
    running: false,
    queue: [],            // Array von Item-Instanzen (Kopien aus ITEMS)
    active: null,         // aktuell in der Hand
    spawnTimer: null,
    spawnMs: SPAWN_START_MS,
    spawned: 0,
    checking: false,      // Etikett wird gerade geprüft (kurze Sperre)
    totalScore: 0,
    combo: 1,
    // Grids: baskets[korb] = 2D-Array von Zell-Belegung (null oder placementId)
    baskets: {
      oben: makeGrid(),
      unten: makeGrid(),
    },
    placements: [],       // { item, korb, col, row } platzierte Teile
    // Ladungs-Statistik (wird bei Maschinenlauf ausgewertet & zurückgesetzt)
    load: {
      sortCorrect: 0,
      sortTotal: 0,
      damage: 0,          // Anzahl falsch in Maschine gelegter Teile
      gagBonus: 0,
    },
  };

  function makeGrid() {
    return Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));
  }

  // ============================================================
  // DOM-Referenzen
  // ============================================================
  const el = {
    belt: document.getElementById("belt"),
    queueBar: document.getElementById("queueBar"),
    queueCount: document.getElementById("queueCount"),
    activeSlot: document.getElementById("activeSlot"),
    checkBtn: document.getElementById("checkBtn"),
    labelReveal: document.getElementById("labelReveal"),
    runBtn: document.getElementById("runBtn"),
    basketOben: document.getElementById("basketOben"),
    basketUnten: document.getElementById("basketUnten"),
    scoreTotal: document.getElementById("scoreTotal"),
    scoreLoad: document.getElementById("scoreLoad"),
    comboValue: document.getElementById("comboValue"),
    toast: document.getElementById("toast"),
    fx: document.getElementById("fx"),
    startOverlay: document.getElementById("startOverlay"),
    startBtn: document.getElementById("startBtn"),
    gameoverOverlay: document.getElementById("gameoverOverlay"),
    gameoverText: document.getElementById("gameoverText"),
    finalScores: document.getElementById("finalScores"),
    restartBtn: document.getElementById("restartBtn"),
    machine: document.querySelector(".machine"),
  };

  // ============================================================
  // DATEN-Helfer
  // ============================================================
  let instanceCounter = 0;
  function spawnInstance() {
    const template = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return Object.assign({}, template, {
      uid: "i" + (++instanceCounter),
      checked: false,
    });
  }

  function basketCells(korb) {
    return korb === "oben" ? el.basketOben : el.basketUnten;
  }

  // ============================================================
  // RENDER
  // ============================================================
  function renderBelt() {
    el.belt.innerHTML = "";
    state.queue.forEach((item, idx) => {
      const d = document.createElement("div");
      d.className = "belt-item" + (idx === 0 ? " next" : "");
      d.innerHTML = `<span>${item.emoji}</span>`;
      el.belt.appendChild(d);
    });
    const load = state.queue.length + (state.active ? 1 : 0);
    const pct = Math.min(100, (state.queue.length / QUEUE_MAX) * 100);
    el.queueBar.style.width = pct + "%";
    el.queueBar.style.background =
      pct > 75 ? "var(--bad)" : pct > 50 ? "var(--warn)" : "var(--good)";
    el.queueCount.textContent = `${state.queue.length} / ${QUEUE_MAX}`;
  }

  function renderActive() {
    el.activeSlot.innerHTML = "";
    el.labelReveal.classList.add("hidden");
    if (!state.active) {
      el.activeSlot.innerHTML = `<div class="active-empty">Warte auf Teil …</div>`;
      el.checkBtn.disabled = true;
      return;
    }
    el.checkBtn.disabled = state.active.checked || state.checking;
    const card = document.createElement("div");
    card.className = "item-card";
    card.id = "activeCard";
    card.innerHTML =
      `<span class="ic-emoji">${state.active.emoji}</span>` +
      `<span class="ic-name">${state.active.name}</span>`;
    el.activeSlot.appendChild(card);
    attachDrag(card);

    if (state.active.checked) {
      el.labelReveal.classList.remove("hidden");
      el.labelReveal.innerHTML =
        `<b>${state.active.material}</b> — ${state.active.hinweis}`;
    }
  }

  function renderGrids() {
    ["oben", "unten"].forEach((korb) => {
      const host = basketCells(korb);
      host.innerHTML = "";
      // leere Zellen als Hintergrund
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          const cell = document.createElement("div");
          cell.className = "grid-cell";
          cell.style.gridColumn = c + 1;
          cell.style.gridRow = r + 1;
          host.appendChild(cell);
        }
      }
      // platzierte Teile
      state.placements
        .filter((p) => p.korb === korb)
        .forEach((p) => {
          const [cols, rows] = p.item.groesse;
          const tile = document.createElement("div");
          tile.className = "placed";
          tile.style.gridColumn = `${p.col + 1} / span ${cols}`;
          tile.style.gridRow = `${p.row + 1} / span ${rows}`;
          tile.textContent = p.item.emoji;
          host.appendChild(tile);
        });
    });
    updateRunBtn();
  }

  function renderScores() {
    el.scoreTotal.textContent = state.totalScore;
    el.scoreLoad.textContent = currentLoadScore();
    el.comboValue.textContent = "x" + state.combo;
  }

  function updateRunBtn() {
    el.runBtn.disabled = state.placements.length === 0 || !state.running;
  }

  let toastTimer = null;
  function toast(msg, kind) {
    el.toast.textContent = msg;
    el.toast.className = "toast show " + (kind || "info");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 1600);
  }

  // ============================================================
  // FX / Gag-Reaktionen (übertrieben)
  // ============================================================
  const REACTIONS = {
    klirr:        { emojis: ["💥", "🔨"], text: "Klirr!" },
    quellen:      { emojis: ["🪵", "💦", "🌊"], text: "Das Holz quillt auf!" },
    rost_dampf:   { emojis: ["🟤", "💨", "🦠"], text: "Rost & Dampf – die Pfanne stirbt!" },
    leck:         { emojis: ["💧", "😵"], text: "Dichtung im Eimer!" },
    quietsch:     { emojis: ["🦆", "✨", "🫧"], text: "Quietsch! Ironisch perfekt." },
    funken:       { emojis: ["⚡", "🔥", "💥"], text: "FUNKENREGEN!!!" },
    katze_flucht: { emojis: ["🐈", "💨", "🙀"], text: "Die Katze springt kreischend raus!" },
  };

  function playReaction(key, x, y) {
    const r = REACTIONS[key] || REACTIONS.klirr;
    for (let i = 0; i < 8; i++) {
      const s = document.createElement("div");
      s.className = "fx-burst";
      s.textContent = r.emojis[i % r.emojis.length];
      s.style.left = (x || window.innerWidth / 2) + "px";
      s.style.top = (y || window.innerHeight / 2) + "px";
      s.style.setProperty("--dx", (Math.random() * 200 - 100) + "px");
      s.style.setProperty("--dy", (-80 - Math.random() * 160) + "px");
      s.style.setProperty("--dr", (Math.random() * 360 - 180) + "deg");
      el.fx.appendChild(s);
      setTimeout(() => s.remove(), 1050);
    }
    return r.text;
  }

  // ============================================================
  // QUEUE / SPAWNING
  // ============================================================
  function pullNextActive() {
    if (!state.active && state.queue.length > 0) {
      state.active = state.queue.shift();
      renderActive();
      renderBelt();
    }
  }

  function scheduleSpawn() {
    clearTimeout(state.spawnTimer);
    if (!state.running) return;
    state.spawnTimer = setTimeout(spawnTick, state.spawnMs);
  }

  function spawnTick() {
    if (!state.running) return;
    state.queue.push(spawnInstance());
    state.spawned++;
    // Tempo steigt langsam an
    state.spawnMs = Math.max(SPAWN_MIN_MS, SPAWN_START_MS - state.spawned * SPAWN_RAMP);
    renderBelt();
    pullNextActive();
    if (state.queue.length >= QUEUE_MAX) {
      gameOver();
      return;
    }
    scheduleSpawn();
  }

  // ============================================================
  // GRID-Platzierung
  // ============================================================
  function fits(korb, col, row, cols, rows) {
    if (col < 0 || row < 0) return false;
    if (col + cols > GRID_COLS || row + rows > GRID_ROWS) return false;
    const grid = state.baskets[korb];
    for (let r = row; r < row + rows; r++)
      for (let c = col; c < col + cols; c++)
        if (grid[r][c] !== null) return false;
    return true;
  }

  function occupy(korb, col, row, cols, rows, uid) {
    const grid = state.baskets[korb];
    for (let r = row; r < row + rows; r++)
      for (let c = col; c < col + cols; c++) grid[r][c] = uid;
  }

  // Berechnet Ziel-Zelle aus Pointer-Position relativ zum Korb
  function cellFromPoint(korb, clientX, clientY) {
    const host = basketCells(korb);
    const rect = host.getBoundingClientRect();
    const cssCell = getComputedStyle(document.documentElement)
      .getPropertyValue("--cell").trim();
    const cellPx = parseFloat(cssCell) + 4; // + gap
    const pad = 6;
    const col = Math.floor((clientX - rect.left - pad) / cellPx);
    const row = Math.floor((clientY - rect.top - pad) / cellPx);
    return { col, row };
  }

  // ============================================================
  // SORTIER-LOGIK (Drop-Auflösung)
  // ============================================================
  function handleDrop(zoneEl, clientX, clientY) {
    const item = state.active;
    if (!item) return;
    const zone = zoneEl.dataset.zone;

    if (zone === "spuelmaschine") {
      tryPlaceInMachine(zoneEl, clientX, clientY);
      return;
    }
    // Handwäsche / Müll: direkte Sortierung
    resolveSort(item, zone, clientX, clientY);
  }

  function resolveSort(item, zone, x, y) {
    const correct = item.richtigeZone === zone;
    state.load.sortTotal++;
    if (correct) {
      state.load.sortCorrect++;
      state.totalScore += item.punkte;
      toast(`✔ Richtig sortiert: ${item.name} (+${item.punkte})`, "good");
    } else {
      // Falsche Zone -> Punktabzug + übertriebene Reaktion + evtl. Gag-Trost
      const penalty = Math.round(item.punkte * 0.5);
      state.totalScore = Math.max(0, state.totalScore - penalty);
      state.combo = 1;
      const rtext = playReaction(item.reaktion, x, y);
      if (item.gagBonus) {
        state.load.gagBonus += item.gagBonus;
        state.totalScore += item.gagBonus;
        toast(`${rtext} Trostpunkt +${item.gagBonus}`, "bad");
      } else {
        toast(`✘ ${rtext} (-${penalty})`, "bad");
      }
    }
    consumeActive();
  }

  function tryPlaceInMachine(zoneEl, clientX, clientY) {
    const item = state.active;
    const korb = zoneEl.dataset.korb;
    const belongsInMachine = item.richtigeZone === "spuelmaschine";
    const [cols, rows] = item.groesse;
    const { col, row } = cellFromPoint(korb, clientX, clientY);

    // Falscher Korb (z.B. Teller nach oben)?
    if (belongsInMachine && item.korb && item.korb !== korb) {
      toast(`✋ ${item.name} gehört in den ${item.korb === "oben" ? "Oberkorb" : "Unterkorb"}!`, "bad");
      return; // Teil bleibt in der Hand
    }
    // Passt es überhaupt an diese Stelle?
    if (!fits(korb, col, row, cols, rows)) {
      toast("Kein Platz an dieser Stelle.", "info");
      return; // Teil bleibt in der Hand
    }

    // Platzieren
    occupy(korb, col, row, cols, rows, item.uid);
    state.placements.push({ item, korb, col, row });
    state.load.sortTotal++;

    if (belongsInMachine) {
      state.load.sortCorrect++;
      state.totalScore += item.punkte;
      toast(`✔ ${item.name} eingeräumt (+${item.punkte})`, "good");
    } else {
      // FALLE/GAG landet in der Maschine -> Schaden + Reaktion
      state.load.damage++;
      state.combo = 1;
      const rect = basketCells(korb).getBoundingClientRect();
      const rtext = playReaction(item.reaktion, rect.left + rect.width / 2, rect.top);
      if (item.gagBonus) {
        state.load.gagBonus += item.gagBonus;
        state.totalScore += item.gagBonus;
        toast(`${rtext} (Schaden!) Trostpunkt +${item.gagBonus}`, "bad");
      } else {
        toast(`⚠ ${rtext} — das war falsch hier!`, "bad");
      }
    }
    consumeActive();
    renderGrids();

    // Auto-Start, wenn die Maschine gut gefüllt ist
    if (gridFill() >= AUTOSTART_FILL) runMachine();
  }

  function consumeActive() {
    state.active = null;
    renderActive();
    renderScores();
    // sofort nachrücken lassen
    pullNextActive();
    renderBelt();
  }

  // ============================================================
  // MASCHINE / LADUNGS-SCORING
  // ============================================================
  function gridFill() {
    let used = 0;
    ["oben", "unten"].forEach((k) => {
      state.baskets[k].forEach((rowArr) =>
        rowArr.forEach((v) => { if (v !== null) used++; })
      );
    });
    return used / (GRID_COLS * GRID_ROWS * 2);
  }

  function currentLoadScore() {
    // Live-Vorschau der aktuellen Ladung (grobe Summe)
    let s = 0;
    state.placements.forEach((p) => {
      if (p.item.richtigeZone === "spuelmaschine") s += p.item.punkte;
    });
    return s;
  }

  function runMachine() {
    if (state.placements.length === 0) return;
    // --- Dreiteiliges Scoring pro Ladung ---
    const L = state.load;
    const sortAcc = L.sortTotal ? L.sortCorrect / L.sortTotal : 1;
    const fill = gridFill();
    const noDamage = L.damage === 0;

    const sortPts = Math.round(sortAcc * 50);
    const packPts = Math.round(fill * 50);
    const damagePts = noDamage ? 40 : Math.max(0, 40 - L.damage * 25);
    let bonus = 0;
    // Combo, wenn Ladung auf allen drei Achsen sauber ist
    const clean = sortAcc >= 0.999 && noDamage && fill >= 0.5;
    if (clean) {
      state.combo = Math.min(5, state.combo + 1);
      bonus = 30 * state.combo;
      toast(`🌟 Saubere Ladung! Combo x${state.combo} (+${bonus})`, "good");
    } else {
      state.combo = 1;
    }
    const loadTotal = sortPts + packPts + damagePts + bonus;
    state.totalScore += loadTotal;

    // Waschanimation, dann leeren
    el.machine.classList.add("running");
    el.runBtn.disabled = true;
    toast(`🫧 Maschine läuft … Ladung: Sortier ${sortPts} · Pack ${packPts} · Schaden ${damagePts}`, "info");

    setTimeout(() => {
      el.machine.classList.remove("running");
      // reset Grids + Ladungsstatistik
      state.baskets.oben = makeGrid();
      state.baskets.unten = makeGrid();
      state.placements = [];
      state.load = { sortCorrect: 0, sortTotal: 0, damage: 0, gagBonus: 0 };
      renderGrids();
      renderScores();
      if (state.running) toast("✨ Sauber! Nächste Ladung.", "good");
    }, 1400);

    renderScores();
  }

  // ============================================================
  // INPUT — Pointer-Drag & Drop
  // ============================================================
  let drag = null; // { ghost, item }

  function attachDrag(card) {
    card.addEventListener("pointerdown", onPointerDown);
  }

  function onPointerDown(e) {
    if (!state.active || state.checking) return;
    e.preventDefault();
    const card = e.currentTarget;
    card.classList.add("dragging");

    const ghost = document.createElement("div");
    ghost.className = "drag-ghost";
    ghost.innerHTML =
      `<span class="ic-emoji">${state.active.emoji}</span>` +
      `<span class="ic-name">${state.active.name}</span>`;
    document.body.appendChild(ghost);
    drag = { ghost, card };
    moveGhost(e.clientX, e.clientY);

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  function moveGhost(x, y) {
    if (!drag) return;
    drag.ghost.style.left = x + "px";
    drag.ghost.style.top = y + "px";
  }

  function highlightZoneUnder(x, y) {
    document.querySelectorAll(".dropzone.hover")
      .forEach((z) => z.classList.remove("hover"));
    const zone = zoneUnder(x, y);
    if (zone) zone.classList.add("hover");
  }

  function zoneUnder(x, y) {
    if (!drag) return null;
    drag.ghost.style.display = "none";
    const stack = document.elementsFromPoint(x, y);
    drag.ghost.style.display = "";
    for (const node of stack) {
      const dz = node.closest && node.closest(".dropzone");
      if (dz) return dz;
    }
    return null;
  }

  function onPointerMove(e) {
    moveGhost(e.clientX, e.clientY);
    highlightZoneUnder(e.clientX, e.clientY);
  }

  function onPointerUp(e) {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    if (!drag) return;

    const zone = zoneUnder(e.clientX, e.clientY);
    if (drag.card) drag.card.classList.remove("dragging");
    drag.ghost.remove();
    const dragRef = drag;
    drag = null;
    document.querySelectorAll(".dropzone.hover")
      .forEach((z) => z.classList.remove("hover"));

    if (zone && state.active) {
      handleDrop(zone, e.clientX, e.clientY);
    }
  }

  // ============================================================
  // Etikett prüfen (kostet einen Moment)
  // ============================================================
  function checkLabel() {
    if (!state.active || state.active.checked || state.checking) return;
    state.checking = true;
    el.checkBtn.disabled = true;
    el.checkBtn.textContent = "🔍 prüfe …";
    toast("Etikett wird geprüft …", "info");
    setTimeout(() => {
      state.checking = false;
      el.checkBtn.textContent = "🔍 Etikett prüfen";
      if (state.active) {
        state.active.checked = true;
        renderActive();
      }
    }, CHECK_DELAY_MS);
  }

  // ============================================================
  // GAME-OVER / START / RESET
  // ============================================================
  function gameOver() {
    state.running = false;
    clearTimeout(state.spawnTimer);
    el.gameoverText.textContent =
      `Das Fließband ist übergelaufen — ${state.spawned} Teile kamen an.`;
    el.finalScores.innerHTML =
      `<div><span>Gesamtpunkte</span><b>${state.totalScore}</b></div>` +
      `<div><span>Teile gespawnt</span><b>${state.spawned}</b></div>` +
      `<div><span>Höchste Combo</span><b>x${state.combo}</b></div>`;
    el.gameoverOverlay.classList.remove("hidden");
    playReaction("funken");
  }

  function resetState() {
    clearTimeout(state.spawnTimer);
    state.queue = [];
    state.active = null;
    state.spawnMs = SPAWN_START_MS;
    state.spawned = 0;
    state.checking = false;
    state.totalScore = 0;
    state.combo = 1;
    state.baskets.oben = makeGrid();
    state.baskets.unten = makeGrid();
    state.placements = [];
    state.load = { sortCorrect: 0, sortTotal: 0, damage: 0, gagBonus: 0 };
  }

  function startGame() {
    resetState();
    el.startOverlay.classList.add("hidden");
    el.gameoverOverlay.classList.add("hidden");
    state.running = true;
    renderBelt();
    renderActive();
    renderGrids();
    renderScores();
    // erstes Teil sofort
    state.queue.push(spawnInstance());
    state.spawned++;
    pullNextActive();
    renderBelt();
    scheduleSpawn();
  }

  // ============================================================
  // Event-Wiring
  // ============================================================
  el.startBtn.addEventListener("click", startGame);
  el.restartBtn.addEventListener("click", startGame);
  el.checkBtn.addEventListener("click", checkLabel);
  el.runBtn.addEventListener("click", runMachine);

  // Anfangs-Render
  renderGrids();
  renderScores();
})();
