(() => {
  const $ = (sel) => document.querySelector(sel);
  const load = (key, fallback = []) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const todayKey = () => new Date().toISOString().slice(0, 10);
  const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const trashIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';

  /* Toast */
  let toastTimer;
  function toast(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* Confetti */
  const canvas = $("#confetti");
  const ctx = canvas.getContext("2d");
  let particles = [];
  let confettiRunning = false;
  function confetti(x = innerWidth / 2, y = innerHeight / 3, count = 80) {
    if (prefersReducedMotion) return;
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const colors = ["#7c7cff", "#c6f36b", "#ff6bd5", "#ffc65c", "#5ce1ff"];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 6;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        size: 4 + Math.random() * 5,
        rot: Math.random() * 360,
        vr: -8 + Math.random() * 16,
        color: colors[i % colors.length],
        life: 1,
      });
    }
    if (!confettiRunning) { confettiRunning = true; requestAnimationFrame(tickConfetti); }
  }
  function tickConfetti() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    particles = particles.filter((p) => p.life > 0);
    for (const p of particles) {
      p.vy += 0.25; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.012;
      ctx.save();
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (particles.length) requestAnimationFrame(tickConfetti);
    else { confettiRunning = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* Theme */
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  function applyTheme(theme) {
    root.dataset.theme = theme;
    meta.setAttribute("content", theme === "light" ? "#f4f5fa" : "#0b0d12");
    localStorage.setItem("theme", theme);
  }
  applyTheme(localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
  const toggleTheme = () => applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
  $("#themeBtn").addEventListener("click", toggleTheme);

  /* Hero: greeting, date, quote */
  const quotes = [
    "Small steps every day add up to big results.",
    "Focus on progress, not perfection.",
    "The expert in anything was once a beginner.",
    "Discipline is choosing what you want most over what you want now.",
    "You don't have to be great to start, but you have to start to be great.",
    "Learning never exhausts the mind.",
    "Study hard what interests you the most in the most undisciplined way.",
  ];
  const now = new Date();
  const hour = now.getHours();
  $("#greeting").textContent = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  $("#today").textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  $("#quote").textContent = quotes[Math.floor(now / 86400000) % quotes.length];

  /* Stats + streak */
  const stats = load("stats", { focusByDay: {}, activeDays: [] });
  function markActive() {
    const day = todayKey();
    if (!stats.activeDays.includes(day)) { stats.activeDays.push(day); save("stats", stats); }
    renderStats();
  }
  function streak() {
    const days = new Set(stats.activeDays);
    let count = 0;
    const d = new Date();
    if (!days.has(todayKey())) d.setDate(d.getDate() - 1);
    while (days.has(d.toISOString().slice(0, 10))) { count++; d.setDate(d.getDate() - 1); }
    return count;
  }
  function renderStats() {
    $("#statFocus").textContent = stats.focusByDay[todayKey()] || 0;
    const tasks = load("tasks");
    $("#statTasks").textContent = `${tasks.filter((t) => t.done).length}/${tasks.length}`;
    $("#statStreak").textContent = streak();
  }

  /* Search */
  const engines = [
    { id: "google", label: "Google", url: "https://www.google.com/search?q=" },
    { id: "youtube", label: "YouTube", url: "https://www.youtube.com/results?search_query=" },
    { id: "wiki", label: "Wikipedia", url: "https://en.wikipedia.org/w/index.php?search=" },
    { id: "khan", label: "Khan Academy", url: "https://www.khanacademy.org/search?page_search_query=" },
    { id: "scholar", label: "Scholar", url: "https://scholar.google.com/scholar?q=" },
  ];
  let engine = localStorage.getItem("engine") || "google";
  const enginesEl = $("#engines");
  function renderEngines() {
    enginesEl.replaceChildren(...engines.map((e) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(e.id === engine));
      b.textContent = e.label;
      b.onclick = () => { engine = e.id; localStorage.setItem("engine", engine); renderEngines(); $("#search").focus(); };
      return b;
    }));
  }
  renderEngines();
  $("#searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const query = $("#search").value.trim();
    const target = engines.find((e) => e.id === engine) || engines[0];
    if (query) window.open(target.url + encodeURIComponent(query), "_blank", "noopener");
  });

  /* Tasks */
  let tasks = load("tasks").map((t) => ({ id: t.id || uid(), text: t.text, done: !!t.done, priority: t.priority || "med" }));
  save("tasks", tasks);
  let taskFilter = "all";
  const prioRank = { high: 0, med: 1, low: 2 };

  function renderTasks() {
    const list = $("#taskList");
    const visible = tasks
      .filter((t) => taskFilter === "all" || (taskFilter === "done" ? t.done : !t.done))
      .sort((a, b) => a.done - b.done || prioRank[a.priority] - prioRank[b.priority]);

    list.replaceChildren(...visible.map((t) => {
      const li = document.createElement("li");
      li.className = "item" + (t.done ? " done" : "");

      const check = document.createElement("input");
      check.type = "checkbox";
      check.className = "check";
      check.checked = t.done;
      check.setAttribute("aria-label", `Mark "${t.text}" as ${t.done ? "not done" : "done"}`);
      check.onchange = () => {
        t.done = check.checked;
        save("tasks", tasks);
        if (t.done) {
          const r = check.getBoundingClientRect();
          confetti(r.left + r.width / 2, r.top, 40);
          markActive();
          if (tasks.every((x) => x.done)) { toast("All tasks done. Amazing work!"); confetti(innerWidth / 2, innerHeight / 3, 140); }
        }
        renderTasks();
      };

      const dot = document.createElement("span");
      dot.className = `prio ${t.priority}`;
      dot.title = `${t.priority === "med" ? "Medium" : t.priority[0].toUpperCase() + t.priority.slice(1)} priority`;

      const text = document.createElement("span");
      text.className = "item-text";
      text.textContent = t.text;

      const del = document.createElement("button");
      del.className = "del";
      del.innerHTML = trashIcon;
      del.setAttribute("aria-label", `Delete "${t.text}"`);
      del.onclick = () => {
        li.classList.add("leaving");
        setTimeout(() => { tasks = tasks.filter((x) => x.id !== t.id); save("tasks", tasks); renderTasks(); }, prefersReducedMotion ? 0 : 180);
      };

      li.append(check, dot, text, del);
      return li;
    }));

    const done = tasks.filter((t) => t.done).length;
    $("#taskProgress").style.width = tasks.length ? `${(done / tasks.length) * 100}%` : "0";
    $("#taskEmpty").hidden = visible.length > 0;
    $("#taskEmpty").textContent = tasks.length ? "Nothing here for this filter." : "No tasks yet. Add one above to get started.";
    $("#clearDone").hidden = done === 0;
    renderStats();
  }

  $("#taskForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#taskInput");
    const text = input.value.trim();
    if (!text) return;
    tasks.push({ id: uid(), text, done: false, priority: $("#taskPriority").value });
    save("tasks", tasks);
    input.value = "";
    renderTasks();
  });
  $("#taskFilters").addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-filter]");
    if (!btn) return;
    taskFilter = btn.dataset.filter;
    $("#taskFilters").querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
    renderTasks();
  });
  $("#clearDone").addEventListener("click", () => {
    const removed = tasks.filter((t) => t.done).length;
    tasks = tasks.filter((t) => !t.done);
    save("tasks", tasks);
    renderTasks();
    toast(`Cleared ${removed} completed task${removed === 1 ? "" : "s"}`);
  });

  /* Schedule */
  let schedule = load("schedule").map((s) => ({ id: s.id || uid(), text: s.text, when: (s.when || "").replace(" ", "T") }));
  save("schedule", schedule);

  function relative(date) {
    const diff = date - Date.now();
    const abs = Math.abs(diff);
    const mins = Math.round(abs / 60000);
    let label;
    if (mins < 1) label = "now";
    else if (mins < 60) label = `${mins}m`;
    else if (mins < 1440) label = `${Math.floor(mins / 60)}h ${mins % 60}m`;
    else label = `${Math.round(mins / 1440)}d`;
    if (label === "now") return "Now";
    return diff > 0 ? `in ${label}` : `${label} ago`;
  }

  function renderSchedule() {
    const list = $("#scheduleList");
    const sorted = [...schedule].sort((a, b) => new Date(a.when) - new Date(b.when));
    const nextItem = sorted.find((s) => new Date(s.when) > Date.now());

    list.replaceChildren(...sorted.map((s) => {
      const date = new Date(s.when);
      const valid = !isNaN(date);
      const li = document.createElement("li");
      li.className = "item" + (s === nextItem ? " next" : "") + (valid && date < Date.now() ? " past" : "");

      const badge = document.createElement("span");
      badge.className = "when-badge";
      const month = document.createElement("small");
      month.textContent = valid ? date.toLocaleDateString(undefined, { month: "short" }) : "—";
      badge.append(month, valid ? String(date.getDate()) : "?");

      const text = document.createElement("span");
      text.className = "item-text";
      text.textContent = s.text;
      const sub = document.createElement("span");
      sub.className = "item-sub";
      sub.textContent = valid ? date.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }) : "No time set";
      text.append(sub);

      const countdown = document.createElement("span");
      countdown.className = "countdown";
      countdown.textContent = valid ? relative(date) : "";

      const del = document.createElement("button");
      del.className = "del";
      del.innerHTML = trashIcon;
      del.setAttribute("aria-label", `Delete "${s.text}"`);
      del.onclick = () => {
        li.classList.add("leaving");
        setTimeout(() => { schedule = schedule.filter((x) => x.id !== s.id); save("schedule", schedule); renderSchedule(); }, prefersReducedMotion ? 0 : 180);
      };

      li.append(badge, text, countdown, del);
      return li;
    }));

    $("#scheduleEmpty").hidden = schedule.length > 0;
    const nextUp = $("#nextUp");
    nextUp.hidden = !nextItem;
    if (nextItem) nextUp.textContent = `Next ${relative(new Date(nextItem.when))}`;
  }

  $("#scheduleForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = $("#scheduleText").value.trim();
    const when = $("#scheduleWhen").value;
    if (!text || !when) return;
    schedule.push({ id: uid(), text, when });
    save("schedule", schedule);
    event.target.reset();
    renderSchedule();
    toast("Added to your schedule");
  });
  setInterval(renderSchedule, 30000);

  /* Focus timer */
  const durations = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
  const labels = { focus: "Time to focus", short: "Take a breather", long: "Enjoy a long break" };
  const circumference = 2 * Math.PI * 52;
  const timerCard = $(".timer-card");
  let mode = "focus";
  let remaining = durations.focus;
  let endAt = null;
  let interval = null;
  let sessions = load("sessions", { day: todayKey(), count: 0 });
  if (sessions.day !== todayKey()) sessions = { day: todayKey(), count: 0 };

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  function renderTimer() {
    $("#timeLeft").textContent = fmt(remaining);
    $("#ringProgress").style.strokeDashoffset = String(circumference * (1 - remaining / durations[mode]));
    $("#startBtn").textContent = interval ? "Pause" : remaining < durations[mode] ? "Resume" : "Start";
    $("#timeLabel").textContent = interval ? labels[mode] : remaining < durations[mode] ? "Paused" : mode === "focus" ? "Ready to focus" : "Ready for a break";
    $("#sessionCount").textContent = `${sessions.count} session${sessions.count === 1 ? "" : "s"}`;
    timerCard.dataset.mode = mode;
    timerCard.classList.toggle("running", !!interval);
    document.title = interval ? `${fmt(remaining)} · ${mode === "focus" ? "Focus" : "Break"} — StudyHub` : "StudyHub — Focus. Plan. Learn.";
  }

  function chime() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18, 0.36].forEach((t, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.frequency.value = [660, 880, 1046][i];
        g.gain.setValueAtTime(0.0001, ac.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.2, ac.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.4);
        o.connect(g).connect(ac.destination);
        o.start(ac.currentTime + t);
        o.stop(ac.currentTime + t + 0.45);
      });
    } catch {}
  }

  function setMode(next) {
    pause();
    mode = next;
    remaining = durations[mode];
    $("#modes").querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === mode)));
    renderTimer();
  }

  function complete() {
    pause();
    chime();
    if (mode === "focus") {
      sessions.count++;
      save("sessions", sessions);
      const day = todayKey();
      stats.focusByDay[day] = (stats.focusByDay[day] || 0) + durations.focus / 60;
      save("stats", stats);
      markActive();
      confetti(innerWidth / 2, innerHeight / 3, 120);
      toast("Focus session complete. Take a break!");
      setMode(sessions.count % 4 === 0 ? "long" : "short");
    } else {
      toast("Break's over. Ready to focus?");
      setMode("focus");
    }
  }

  function tick() {
    remaining = Math.max(0, Math.round((endAt - Date.now()) / 1000));
    renderTimer();
    if (remaining === 0) complete();
  }
  function start() {
    endAt = Date.now() + remaining * 1000;
    interval = setInterval(tick, 250);
    renderTimer();
  }
  function pause() {
    clearInterval(interval);
    interval = null;
    renderTimer();
  }
  const toggleTimer = () => (interval ? pause() : start());

  $("#startBtn").addEventListener("click", toggleTimer);
  $("#resetBtn").addEventListener("click", () => setMode(mode));
  $("#modes").addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-mode]");
    if (btn) setMode(btn.dataset.mode);
  });
  $("#ringProgress").style.strokeDasharray = String(circumference);

  /* Flashcards */
  let cards = load("cards");
  let cardIndex = 0;
  const flip = $("#flipCard");

  function renderCards() {
    if (cardIndex >= cards.length) cardIndex = Math.max(0, cards.length - 1);
    const card = cards[cardIndex];
    flip.classList.remove("flipped");
    $("#cardFront").textContent = card ? card.q : "Add your first card below";
    $("#cardBack").textContent = card ? card.a : "Tap to flip between sides";
    $("#cardPos").textContent = cards.length ? `${cardIndex + 1} / ${cards.length}` : "0 / 0";
    $("#flashCount").textContent = `${cards.length} card${cards.length === 1 ? "" : "s"}`;
    ["#prevCard", "#nextCard", "#shuffleCards", "#deleteCard"].forEach((id) => ($(id).disabled = cards.length === 0));
  }
  const flipCard = () => flip.classList.toggle("flipped");
  const step = (dir) => {
    if (!cards.length) return;
    cardIndex = (cardIndex + dir + cards.length) % cards.length;
    renderCards();
  };

  flip.addEventListener("click", flipCard);
  $("#prevCard").addEventListener("click", () => step(-1));
  $("#nextCard").addEventListener("click", () => step(1));
  $("#shuffleCards").addEventListener("click", () => {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    cardIndex = 0;
    save("cards", cards);
    renderCards();
    toast("Cards shuffled");
  });
  $("#deleteCard").addEventListener("click", () => {
    if (!cards.length) return;
    cards.splice(cardIndex, 1);
    save("cards", cards);
    renderCards();
  });
  $("#cardForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const q = $("#cardQ").value.trim();
    const a = $("#cardA").value.trim();
    if (!q || !a) return;
    cards.push({ id: uid(), q, a });
    cardIndex = cards.length - 1;
    save("cards", cards);
    event.target.reset();
    renderCards();
    $("#cardQ").focus();
  });

  /* Notes */
  const notes = $("#notes");
  const saveState = $("#saveState");
  let notesTimer;
  notes.value = localStorage.getItem("notes") || "";
  const countWords = () => {
    const n = notes.value.trim() ? notes.value.trim().split(/\s+/).length : 0;
    $("#wordCount").textContent = `${n} word${n === 1 ? "" : "s"} · ${notes.value.length} chars`;
  };
  notes.addEventListener("input", () => {
    saveState.textContent = "Saving...";
    saveState.classList.add("saving");
    countWords();
    clearTimeout(notesTimer);
    notesTimer = setTimeout(() => {
      localStorage.setItem("notes", notes.value);
      saveState.textContent = "Saved";
      saveState.classList.remove("saving");
    }, 400);
  });
  $("#downloadNotes").addEventListener("click", () => {
    const blob = new Blob([notes.value], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `studyhub-notes-${todayKey()}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  /* Keyboard shortcuts */
  const dialog = $("#shortcuts");
  $("#shortcutsBtn").addEventListener("click", () => dialog.showModal());
  document.addEventListener("keydown", (event) => {
    const tag = event.target.tagName;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || event.metaKey || event.ctrlKey || event.altKey || dialog.open) return;
    const key = event.key;
    if (key === "/") { event.preventDefault(); $("#search").focus(); }
    else if (key === " " && tag !== "BUTTON") { event.preventDefault(); toggleTimer(); }
    else if (key.toLowerCase() === "n") { event.preventDefault(); $("#taskInput").focus(); }
    else if (key.toLowerCase() === "f") flipCard();
    else if (key === "ArrowLeft") step(-1);
    else if (key === "ArrowRight") step(1);
    else if (key.toLowerCase() === "t") toggleTheme();
    else if (key === "?") dialog.showModal();
  });

  renderTasks();
  renderSchedule();
  renderTimer();
  renderCards();
  countWords();
  renderStats();
})();
