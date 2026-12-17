(() => {
  const root = document.getElementById("ghori-design");
  const element = (name) => root.querySelector("#ghori-" + name);
  const create = (tag, className, value) => {
    const node = document.createElement(tag);
    node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };

  const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  const hourFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: true });
  const dateFormat = new Intl.DateTimeFormat("en-CA", { weekday: "long", month: "long", day: "numeric" });
  const shortDate = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric" });
  const weekdayFormat = new Intl.DateTimeFormat("en-CA", { weekday: "short" });
  const localISO = (time) => {
    const offset = new Date(time).getTimezoneOffset() * 60000;
    return new Date(time - offset).toISOString();
  };
  const dateKey = (time) => localISO(time).slice(0, 10);
  const inputTime = (time) => localISO(time).slice(0, 19);
  const notify = (message) => { element("announcement").textContent = message; };
  const isTimestamp = (value) => Number.isFinite(value) && Math.abs(value) <= 8.64e15;
  const isTimeEntry = (entry) => typeof entry?.task === "string" &&
    isTimestamp(entry.start) && isTimestamp(entry.end) && entry.end > entry.start;

  const hourMs = 3600000;
  const demoMode = new URLSearchParams(window.location.search).has("demo");
  const demoStart = new Date().setHours(14, 28, 42, 0);
  const openedAt = performance.now();
  const currentTime = demoMode ? () => demoStart + Math.floor(performance.now() - openedAt) : Date.now;
  const trackerStorageKey = "ghori-tracker-v1";
  let trackerSnapshot = null;
  let entries = demoMode ? makeSampleEntries(demoStart) : [];
  let active = demoMode ? createSession("App design", atTime(demoStart, "14:06")) : null;
  let reportDays = 7;
  let timelineDay = startOfDay(currentTime());
  let editing = null;

  const palette = ["#2256ce", "#24377a", "#5498ed", "#14869d", "#839de1", "#7867ac", "#42628e", "#4ba5a0"];
  const taskColors = new Map(["App design", "Development", "Planning", "Team sync", "Admin"]
    .map((task, index) => [task, palette[index]]));
  const reminderStorageKey = "ghori-reminders-v1";
  const repeatLabels = { never: "", daily: "Daily", weekly: "Weekly", monthly: "Monthly" };
  let reminders = loadReminders();
  let editingReminder = null;
  let reminderToDelete = null;
  let reminderMinute;

  function startOfDay(time, offset = 0) {
    const date = new Date(time);
    date.setDate(date.getDate() + offset);
    return date.setHours(0, 0, 0, 0);
  }

  function atTime(day, time) {
    return Date.parse(dateKey(day) + "T" + time);
  }

  function createSession(task, start) {
    return { task, startedAt: start, runningSince: start, elapsedMs: 0 };
  }

  function makeSampleEntries(today) {
    const schedules = [
      [
        ["Planning", "08:50", "09:20"], ["Development", "09:20", "11:15"],
        ["App design", "11:25", "12:20"], ["Development", "13:20", "15:20"],
        ["Admin", "15:35", "16:20"]
      ],
      [
        ["Admin", "09:05", "09:30"], ["App design", "09:30", "11:00"],
        ["Team sync", "11:10", "11:55"], ["Development", "13:05", "14:30"],
        ["App design", "14:50", "15:30"]
      ],
      [
        ["Planning", "09:15", "09:40"], ["App design", "09:40", "10:50"],
        ["Development", "11:10", "12:25"], ["Team sync", "13:05", "13:40"],
        ["Admin", "14:00", "14:25"]
      ],
      [
        ["Development", "08:40", "10:35"], ["Team sync", "10:45", "11:30"],
        ["Planning", "11:30", "12:00"], ["App design", "13:00", "15:10"],
        ["Development", "15:25", "16:35"]
      ]
    ];
    const todaySchedule = [
      ["Planning", "08:45", "09:10"], ["App design", "09:10", "10:40"],
      ["Team sync", "10:55", "11:30"], ["Admin", "11:30", "12:05"],
      ["Development", "13:00", "14:06"]
    ];
    const weekendSchedule = [["Planning", "10:00", "10:35"], ["Admin", "10:35", "11:05"]];
    const result = [];
    for (let age = 0; age < 30; age++) {
      const day = startOfDay(today, -age);
      const weekday = new Date(day).getDay();
      let schedule = schedules[age % schedules.length];
      if (weekday === 0) schedule = [];
      if (weekday === 6) schedule = age % 2 === 0 ? weekendSchedule : [];
      if (age === 0) schedule = todaySchedule;
      for (const [task, start, end] of schedule) {
        result.push({ task, start: atTime(day, start), end: atTime(day, end) });
      }
    }
    return result;
  }

  function clipEntries(from, through, source = entries) {
    return source.map((entry) => ({
      task: entry.task, start: Math.max(entry.start, from), end: Math.min(entry.end, through)
    })).filter((entry) => entry.end > entry.start);
  }

  const totalTime = (items) => items.reduce((sum, entry) => sum + entry.end - entry.start, 0);
  const timeRange = (entry) => timeFormat.format(entry.start) + " – " + timeFormat.format(entry.end);

  function duration(ms) {
    const seconds = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    if (hours) return hours + "h " + minutes + "m";
    if (minutes) return minutes + "m";
    return seconds + "s";
  }

  function renderClock(now = currentTime()) {
    const currentInterval = Math.max(0, now - (active?.runningSince ?? now));
    const seconds = Math.floor(((active?.elapsedMs ?? 0) + currentInterval) / 1000);
    element("clock").textContent = [
      Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60
    ].map((value) => String(value).padStart(2, "0")).join(":");
  }

  function makeEntry(entry, editable) {
    const row = create("li", "gh-entry");
    const details = create("div", "");
    details.append(create("p", "gh-entry-name", entry.task), create("p", "gh-muted gh-entry-time", timeRange(entry)));
    row.append(details, create("span", "gh-entry-duration", duration(entry.end - entry.start)));
    if (editable) {
      const edit = create("button", "gh-text-button", "Edit");
      edit.type = "button";
      edit.setAttribute("aria-label", "Edit " + entry.task + " at " + timeFormat.format(entry.start));
      edit.addEventListener("click", () => openEditor(entry));
      row.append(edit);
    }
    return row;
  }

  function renderLog(now) {
    const dayStart = startOfDay(now);
    const dayEnd = startOfDay(now, 1);
    const sorted = [...entries].sort((a, b) => b.start - a.start);
    const todays = clipEntries(dayStart, dayEnd, sorted);
    const total = totalTime(todays);
    const hasTodayEntries = todays.length > 0;
    element("day-total").textContent = hasTodayEntries ? duration(total) + " logged" : "";
    element("day-total").hidden = !hasTodayEntries;
    element("day-empty").hidden = hasTodayEntries;
    element("day-entries").hidden = !hasTodayEntries;
    element("day-entries").replaceChildren(...todays.map((entry) => makeEntry(entry, false)));
    const history = element("history-entries");
    element("history-empty").hidden = entries.length > 0;
    history.replaceChildren();
    const groups = new Map();
    for (const entry of sorted) {
      const day = dateKey(entry.start);
      if (!groups.has(day)) {
        const group = create("section", "gh-day");
        const list = create("ul", "");
        group.append(create("h3", "", dateFormat.format(entry.start)), list);
        history.append(group);
        groups.set(day, list);
      }
      groups.get(day).append(makeEntry(entry, true));
    }
  }

  function taskColor(task) {
    if (!taskColors.has(task)) taskColors.set(task, palette[taskColors.size % palette.length]);
    return taskColors.get(task);
  }

  function swatch(task) {
    const marker = create("span", "gh-swatch");
    marker.style.setProperty("--task-color", taskColor(task));
    marker.setAttribute("aria-hidden", "true");
    return marker;
  }

  function renderTaskMix(byTask, total) {
    const stops = [];
    let degrees = 0;
    const ranked = [...byTask].sort((a, b) => b[1] - a[1]);
    element("breakdown").replaceChildren(...ranked.map(([task, ms], index) => {
      const share = ms / total;
      const end = index === ranked.length - 1 ? 360 : degrees + share * 360;
      stops.push(taskColor(task) + " " + degrees + "deg " + end + "deg");
      degrees = end;
      const percent = share < .01 ? "<1%" : Math.round(share * 100) + "%";
      const row = create("li", "");
      row.append(swatch(task), create("span", "gh-entry-name", task),
        create("span", "gh-legend-value", duration(ms) + " · " + percent));
      return row;
    }));
    const fill = ranked.length === 1 ? taskColor(ranked[0][0]) : "conic-gradient(" + stops.join(", ") + ")";
    element("donut").style.setProperty("--task-mix", fill);
  }

  function renderTrend(days, selected) {
    const byDay = days.length > 1;
    const dense = days.length > 7;
    const buckets = byDay ? days.map(({ day, elapsed }) => ({
      elapsed, label: weekdayFormat.format(day), description: dateFormat.format(day), selected: day === selected.day
    })) : Array.from({ length: 4 }, (_, index) => {
      const hour = index * 6;
      const start = new Date(selected.day).setHours(hour, 0, 0, 0);
      const end = new Date(selected.day).setHours(hour + 6, 0, 0, 0);
      return {
        elapsed: totalTime(clipEntries(start, end, selected.entries)),
        label: hourFormat.format(start),
        description: timeRange({ start, end }),
        selected: false
      };
    });
    const stepHours = Math.max(1, Math.ceil(Math.max(...buckets.map(({ elapsed }) => elapsed)) / (3 * hourMs)));
    const maximum = 3 * stepHours * hourMs;
    element("trend-title").textContent = byDay ? "Daily activity" : "Time of day";
    const detail = element("trend-detail");
    detail.hidden = !byDay;
    detail.textContent = shortDate.format(selected.day) + " · " + duration(selected.elapsed);
    element("trend").style.setProperty("--columns", String(buckets.length));
    element("trend-scale").replaceChildren(...Array.from({ length: 4 }, (_, index) => {
      const label = create("span", "", (3 - index) * stepHours + "h");
      label.style.top = (index * 100 / 3) + "%";
      return label;
    }));

    const bars = element("trend-bars");
    bars.dataset.dense = String(dense);
    if (bars.children.length !== buckets.length) {
      bars.replaceChildren(...buckets.map(() => {
        const slot = create("li", "gh-trend-slot");
        slot.append(create("span", "gh-trend-bar"), create("span", "gh-sr"));
        return slot;
      }));
    }
    buckets.forEach(({ elapsed, description, selected: highlighted }, index) => {
      const slot = bars.children[index];
      const text = description + " · " + duration(elapsed);
      slot.dataset.selected = String(highlighted);
      slot.setAttribute("data-tooltip", text);
      slot.children[0].style.height = (elapsed / maximum * 100) + "%";
      slot.children[1].textContent = text;
    });

    const labels = element("trend-labels");
    labels.dataset.dense = String(dense);
    const ticks = dense ? [days[0], days[Math.floor(days.length / 2)], days.at(-1)]
      .map(({ day }) => shortDate.format(day)) : buckets.map(({ label }) => label);
    labels.replaceChildren(...ticks.map((label) => create("span", "", label)));
  }

  function renderTimeline(selected) {
    const items = [...selected.entries].sort((a, b) => a.start - b.start);
    const hasEntries = items.length > 0;
    element("timeline-empty").hidden = hasEntries;
    element("timeline-data").hidden = !hasEntries;
    const tracks = element("timeline-tracks");
    tracks.replaceChildren();
    if (!hasEntries) return;

    const day = selected.day;
    const from = day + Math.floor((items[0].start - day) / hourMs) * hourMs;
    const latest = Math.max(...items.map(({ end }) => end));
    const through = day + Math.ceil((latest - day) / hourMs) * hourMs;
    const span = through - from;
    const lanes = [];
    for (const entry of items) {
      let lane = lanes.find(({ end }) => end <= entry.start);
      if (!lane) {
        lane = { row: create("div", "gh-timeline-lane"), end: entry.end };
        lanes.push(lane);
        tracks.append(lane.row);
      }
      lane.end = entry.end;
      const block = create("span", "gh-timeline-block");
      const description = entry.task + " · " + timeRange(entry) + " · " + duration(entry.end - entry.start);
      block.setAttribute("role", "img");
      block.setAttribute("aria-label", description);
      block.setAttribute("data-tooltip", description);
      block.style.setProperty("--start", ((entry.start - from) / span * 100) + "%");
      block.style.setProperty("--length", ((entry.end - entry.start) / span * 100) + "%");
      block.style.setProperty("--task-color", taskColor(entry.task));
      lane.row.append(block);
    }
    element("timeline-labels").replaceChildren(...Array.from({ length: 5 }, (_, index) =>
      create("span", "", timeFormat.format(from + span * index / 4))));
    const tasks = [...new Set(items.map(({ task }) => task))];
    element("timeline-key").replaceChildren(...tasks.map((task) => {
      const label = create("li", "");
      label.append(swatch(task), create("span", "gh-entry-name", task));
      return label;
    }));
  }

  function renderStats(now = currentTime()) {
    const periodEntries = clipEntries(startOfDay(now, 1 - reportDays), startOfDay(now, 1));
    const total = totalTime(periodEntries);
    element("stats-empty").hidden = total > 0;
    element("stats-data").hidden = total === 0;
    if (!total) return;

    const byTask = new Map();
    for (const { task, start, end } of periodEntries) {
      byTask.set(task, (byTask.get(task) || 0) + end - start);
    }
    element("stats-total").textContent = duration(total);
    element("stats-count").textContent = periodEntries.length;
    element("stats-tasks").textContent = byTask.size;
    renderTaskMix(byTask, total);

    const days = Array.from({ length: reportDays }, (_, index) => {
      const day = startOfDay(now, index + 1 - reportDays);
      const dailyEntries = clipEntries(day, startOfDay(day, 1), periodEntries);
      return { day, entries: dailyEntries, elapsed: totalTime(dailyEntries) };
    });
    const selected = days.find(({ day }) => day === timelineDay) || days.at(-1);
    timelineDay = selected.day;
    const picker = element("timeline-day");
    element("timeline-picker").hidden = reportDays === 1;
    picker.replaceChildren(...[...days].reverse().map(({ day }) => {
      const option = create("option", "", weekdayFormat.format(day) + ", " + shortDate.format(day));
      option.value = String(day);
      return option;
    }));
    picker.value = String(timelineDay);
    renderTrend(days, selected);
    renderTimeline(selected);
  }

  function renderEntries(now = currentTime()) {
    const date = element("today-date");
    date.dateTime = dateKey(now);
    date.textContent = dateFormat.format(now);
    renderLog(now);
    renderStats(now);
  }

  function renderTracker() {
    renderTimer();
    renderPicker(!active);
    renderEntries();
  }

  function showStorageNotice(message = "") {
    const notice = element("storage-notice");
    notice.textContent = message;
    notice.hidden = !message;
  }

  function restoreTracker() {
    let snapshot;
    try {
      snapshot = window.localStorage.getItem(trackerStorageKey);
    } catch {
      showStorageNotice("Browser storage is unavailable. Time records are kept in this tab.");
      return "unavailable";
    }
    if (snapshot === trackerSnapshot) return "ready";

    let saved;
    try {
      saved = snapshot === null ? { entries: [], active: null } : JSON.parse(snapshot);
      const validEntries = Array.isArray(saved?.entries) && saved.entries.every(isTimeEntry);
      const session = saved?.active;
      const validSession = session === null || (typeof session?.task === "string" &&
        isTimestamp(session.startedAt) && (session.runningSince === null || isTimestamp(session.runningSince)) &&
        Number.isFinite(session.elapsedMs) && session.elapsedMs >= 0);
      if (!validEntries || !validSession) throw new Error("Invalid time log");
    } catch {
      showStorageNotice("Ghori couldn’t load your saved log. Time changes are kept in this tab.");
      return "unavailable";
    }

    entries = saved.entries;
    active = saved.active;
    trackerSnapshot = snapshot;
    if (editing) {
      const original = editing;
      editing = entries.find(({ task, start, end }) =>
        task === original.task && start === original.start && end === original.end) ?? null;
      if (!editing) element("editor").hidden = true;
    }
    showStorageNotice();
    return "restored";
  }

  function saveTracker() {
    const snapshot = JSON.stringify({ entries, active });
    if (snapshot === trackerSnapshot) return;
    try {
      window.localStorage.setItem(trackerStorageKey, snapshot);
      trackerSnapshot = snapshot;
      showStorageNotice();
    } catch {
      showStorageNotice("Ghori couldn’t save the time log. Changes are kept in this tab.");
    }
  }

  function updateTracker(change) {
    if (demoMode) {
      change();
      return;
    }
    const priorSnapshot = trackerSnapshot;
    withTrackerLock(() => {
      const status = restoreTracker();
      if (status === "restored") renderTracker();
      if (trackerSnapshot !== priorSnapshot) {
        notify("The time log was updated. Try that action again.");
        return;
      }
      change();
      if (status !== "unavailable") saveTracker();
    });
  }

  function withTrackerLock(apply) {
    // Serialize changes across tabs when the browser supports Web Locks.
    const locks = window.navigator?.locks;
    if (!locks) {
      apply();
      return;
    }
    let acquired = false;
    locks.request(trackerStorageKey, () => {
      acquired = true;
      apply();
    }).catch((error) => {
      if (acquired) throw error;
      apply();
    });
  }

  function finishInterval(end) {
    const { task, runningSince } = active;
    if (runningSince === null) return;

    if (end > runningSince) {
      entries.push({ task, start: runningSince, end });
      active.elapsedMs += end - runningSince;
    }
    active.runningSince = null;
  }

  function startTask(task) {
    updateTracker(() => {
      if (element("picker").hidden) return;
      const now = currentTime();
      const previous = active?.task;
      if (previous === task) {
        closePicker();
        return;
      }
      if (active) finishInterval(now);
      active = createSession(task, now);
      renderTimer();
      renderPicker(false);
      renderEntries(now);
      element("switch").focus();
      notify(previous ? "Switched to " + task + "." : "Started " + task + ".");
    });
  }

  function renderTimer() {
    const paused = active?.runningSince === null;
    element("task").textContent = active ? active.task : "Timer";
    element("state").hidden = !paused;
    element("started").textContent = active ? "Started at " + timeFormat.format(active.startedAt) : "";
    element("started").hidden = !active;
    element("running-actions").hidden = !active;
    element("pause-resume").textContent = paused ? "Resume" : "Pause";
    element("pause-resume").toggleAttribute("data-main", paused);
    element("switch").toggleAttribute("data-main", !paused);
    renderClock();
  }

  function renderPicker(open) {
    element("picker").hidden = !open;
    element("switch").setAttribute("aria-expanded", String(Boolean(active) && open));
    if (!open) return;
    element("task-label").textContent = active ? "Next task" : "Task";
    element("task-submit").textContent = active ? "Switch" : "Start";
    element("cancel-switch").hidden = !active;
    const input = element("task-input");
    input.value = "";
    input.setCustomValidity("");
    renderRecents();
  }

  function renderRecents() {
    const latest = [...entries].sort((a, b) => b.end - a.end).map((entry) => entry.task);
    const recent = [...new Set(latest)].filter((task) => task !== active?.task).slice(0, 3);
    const list = element("recent");
    list.hidden = recent.length === 0;
    list.replaceChildren();
    if (!recent.length) return;
    list.append(create("span", "", "Recent tasks"));
    for (const task of recent) {
      const button = create("button", "gh-task-chip", task);
      button.type = "button";
      button.setAttribute("aria-label", (active ? "Switch to " : "Start ") + task);
      button.addEventListener("click", () => startTask(task));
      list.append(button);
    }
  }

  function closePicker() {
    renderPicker(false);
    element("switch").focus();
  }

  function openEditor(entry) {
    editing = entry;
    element("editor-title").textContent = entry ? "Edit entry" : "Add entry";
    element("editor-task").value = entry?.task ?? "";
    element("editor-start").value = entry ? inputTime(entry.start) : "";
    element("editor-end").value = entry ? inputTime(entry.end) : "";
    element("editor-task").setCustomValidity("");
    element("editor-end").setCustomValidity("");
    element("editor").hidden = false;
    element("editor-task").focus();
  }

  element("switch").addEventListener("click", () => {
    if (!element("picker").hidden) {
      closePicker();
      return;
    }
    renderPicker(true);
    element("task-input").focus();
  });
  element("pause-resume").addEventListener("click", () => {
    updateTracker(() => {
      if (!active) return;
      const now = currentTime();
      const resuming = active.runningSince === null;
      if (resuming) {
        active.runningSince = now;
      } else {
        finishInterval(now);
        renderEntries(now);
      }
      renderTimer();
      notify((resuming ? "Resumed " : "Paused ") + active.task + ".");
    });
  });
  element("end").addEventListener("click", () => {
    updateTracker(() => {
      if (!active) return;
      const task = active.task;
      const now = currentTime();
      finishInterval(now);
      active = null;
      renderTimer();
      renderPicker(true);
      renderEntries(now);
      element("task-input").focus();
      notify("Ended " + task + ".");
    });
  });
  element("cancel-switch").addEventListener("click", closePicker);
  element("task-input").addEventListener("input", () => element("task-input").setCustomValidity(""));
  element("picker").addEventListener("keydown", (event) => {
    if (event.key === "Escape" && active) closePicker();
  });
  element("task-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = element("task-input");
    const task = input.value.trim();
    if (task) startTask(task);
    else {
      input.setCustomValidity("Enter a task name.");
      input.reportValidity();
    }
  });

  element("add").addEventListener("click", () => openEditor(null));
  element("cancel-edit").addEventListener("click", () => {
    element("editor").hidden = true;
    editing = null;
    element("add").focus();
  });
  element("editor-task").addEventListener("input", () => element("editor-task").setCustomValidity(""));
  for (const field of ["editor-start", "editor-end"]) {
    element(field).addEventListener("input", () => element("editor-end").setCustomValidity(""));
  }
  element("editor").addEventListener("submit", (event) => {
    event.preventDefault();
    const taskInput = element("editor-task");
    const startInput = element("editor-start");
    const endInput = element("editor-end");
    const task = taskInput.value.trim();
    const start = Date.parse(startInput.value);
    const end = Date.parse(endInput.value);
    if (!task) {
      taskInput.setCustomValidity("Enter a task name.");
      taskInput.reportValidity();
      return;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      endInput.setCustomValidity("End time must be after start time.");
      endInput.reportValidity();
      return;
    }
    const editedEntry = editing;
    updateTracker(() => {
      if (element("editor").hidden || editing !== editedEntry) return;
      if (editedEntry) Object.assign(editedEntry, { task, start, end });
      else entries.push({ task, start, end });
      editing = null;
      element("editor").hidden = true;
      renderEntries();
      if (!element("picker").hidden) renderRecents();
      element("add").focus();
      notify("Saved " + task + ".");
    });
  });

  function loadReminders() {
    if (!demoMode) {
      try {
        const stored = JSON.parse(window.localStorage.getItem(reminderStorageKey));
        if (Array.isArray(stored)) {
          return stored.filter(isReminder).map(normalizeReminder);
        }
      } catch {
        // Reminders can still be used in this tab if storage is unavailable.
      }
      return [];
    }
    const now = Date.now();
    return [
      { name: "Design review", hours: 4, task: "Team sync", notes: "Bring the latest mockup.", repeat: "never" },
      { name: "Weekly planning", hours: 26, task: "Planning", notes: "", repeat: "weekly" },
      { name: "Send progress update", hours: 96, task: "", notes: "", repeat: "never" }
    ].map(({ name, hours, task, notes, repeat }) => ({
      name, when: localISO(now + hours * hourMs).slice(0, 16), task, notes, repeat,
      showOnToday: true, dismissedDate: null, canceledAt: null
    }));
  }

  function saveReminders() {
    if (!demoMode) {
      try {
        window.localStorage.setItem(reminderStorageKey, JSON.stringify(reminders));
      } catch {
        // Keep changes in memory for this tab.
      }
    }
    renderReminders();
  }

  function isReminder(reminder) {
    return typeof reminder?.name === "string" && typeof reminder.when === "string" &&
      reminder.when.includes("T") && Number.isFinite(Date.parse(reminder.when)) &&
      Object.hasOwn(repeatLabels, reminder.repeat);
  }

  function normalizeReminder(reminder) {
    return {
      name: reminder.name,
      when: reminder.when,
      repeat: reminder.repeat,
      task: typeof reminder.task === "string" ? reminder.task : "",
      notes: typeof reminder.notes === "string" ? reminder.notes : "",
      showOnToday: reminder.showOnToday === true,
      dismissedDate: typeof reminder.dismissedDate === "string" ? reminder.dismissedDate : null,
      canceledAt: isTimestamp(reminder.canceledAt) ? reminder.canceledAt : null
    };
  }

  function showBackupStatus(message) {
    const status = element("backup-status");
    status.textContent = message;
    status.hidden = !message;
  }

  function exportBackup() {
    const backup = { format: "ghori-backup", version: 1, entries, reminders };
    const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = create("a", "");
    link.href = url;
    link.download = "ghori-backup-" + dateKey(Date.now()) + ".json";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showBackupStatus("Backup exported.");
  }

  function mergeRecords(existing, incoming, getKey) {
    const counts = new Map();
    for (const record of existing) {
      const key = getKey(record);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const additions = incoming.filter((record) => {
      const key = getKey(record);
      const count = counts.get(key) ?? 0;
      if (count === 0) return true;
      counts.set(key, count - 1);
      return false;
    });
    return [...existing, ...additions];
  }

  function importBackup(backup) {
    withTrackerLock(() => {
      const status = restoreTracker();
      if (status === "unavailable") {
        showBackupStatus("Browser storage is unavailable. Ghori couldn’t save the backup.");
        return;
      }
      if (status === "restored") renderTracker();

      try {
        const storage = window.localStorage;
        const storedReminders = storage.getItem(reminderStorageKey);
        const reminderList = storedReminders === null ? reminders : JSON.parse(storedReminders);
        if (!Array.isArray(reminderList) || !reminderList.every(isReminder)) {
          showBackupStatus("Ghori couldn’t read your saved reminders.");
          return;
        }
        const savedReminders = reminderList.map(normalizeReminder);
        const mergedEntries = mergeRecords(entries, backup.entries, ({ task, start, end }) =>
          JSON.stringify([task, start, end]));
        const mergedReminders = mergeRecords(savedReminders, backup.reminders, (reminder) =>
          JSON.stringify(reminder));
        const previousSnapshot = trackerSnapshot;
        const importedSnapshot = JSON.stringify({ entries: mergedEntries, active });

        storage.setItem(trackerStorageKey, importedSnapshot);
        try {
          storage.setItem(reminderStorageKey, JSON.stringify(mergedReminders));
        } catch (error) {
          if (previousSnapshot === null) storage.removeItem(trackerStorageKey);
          else storage.setItem(trackerStorageKey, previousSnapshot);
          throw error;
        }

        const added = mergedEntries.length - entries.length + mergedReminders.length - savedReminders.length;
        trackerSnapshot = importedSnapshot;
        entries = mergedEntries;
        reminders = mergedReminders;
        if (editingReminder) closeReminderEditor();
        showStorageNotice();
        renderTracker();
        renderReminders();
        showBackupStatus(added > 0 ? "Backup imported." : "These records are already saved.");
      } catch {
        showBackupStatus("Ghori couldn’t save the backup to browser storage.");
      }
    });
  }

  element("export-data").addEventListener("click", () => {
    if (!demoMode) exportBackup();
  });
  element("import-data").addEventListener("click", () => {
    if (!demoMode) element("import-file").click();
  });
  element("import-file").addEventListener("change", async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file || demoMode) return;

    showBackupStatus("");
    let backup;
    try {
      backup = JSON.parse(await file.text());
      if (backup?.format !== "ghori-backup" || backup.version !== 1 ||
          !Array.isArray(backup.entries) || !backup.entries.every(isTimeEntry) ||
          !Array.isArray(backup.reminders) || !backup.reminders.every(isReminder)) {
        throw new Error("Invalid backup");
      }
    } catch {
      showBackupStatus("Choose a valid Ghori backup file.");
      return;
    }
    importBackup({
      entries: backup.entries.map(({ task, start, end }) => ({ task, start, end })),
      reminders: backup.reminders.map(normalizeReminder)
    });
  });

  function nextReminderTime(reminder, now) {
    const first = Date.parse(reminder.when);
    const reference = reminder.canceledAt ?? now;
    if (first > reference || reminder.repeat === "never") return first;

    const firstDay = startOfDay(first);
    const time = reminder.when.split("T")[1];
    if (reminder.repeat === "monthly") {
      const original = new Date(firstDay);
      const current = new Date(reference);
      const months = (current.getFullYear() - original.getFullYear()) * 12 + current.getMonth() - original.getMonth();
      const occurrence = (offset) => {
        const date = new Date(firstDay);
        date.setMonth(original.getMonth() + offset, 1);
        const lastDay = new Date(date);
        lastDay.setMonth(date.getMonth() + 1, 0);
        date.setDate(Math.min(original.getDate(), lastDay.getDate()));
        return atTime(date.getTime(), time);
      };
      const candidate = occurrence(months);
      return candidate > reference ? candidate : occurrence(months + 1);
    }
    const elapsedDays = Math.round((startOfDay(reference) - firstDay) / (24 * hourMs));
    const interval = reminder.repeat === "weekly" ? 7 : 1;
    const offset = Math.floor(elapsedDays / interval) * interval;
    const candidate = atTime(startOfDay(firstDay, offset), time);
    return candidate > reference ? candidate : atTime(startOfDay(firstDay, offset + interval), time);
  }

  function reminderButton(label, reminder, onClick) {
    const button = create("button", "gh-text-button", label);
    button.type = "button";
    button.setAttribute("aria-label", label + " " + reminder.name);
    button.addEventListener("click", onClick);
    return button;
  }

  function reminderRow(reminder, due, onToday, now) {
    const row = create("li", "gh-reminder-entry");
    const details = create("div", "gh-reminder-details");
    const timing = weekdayFormat.format(due) + ", " + shortDate.format(due) + " · " + timeFormat.format(due);
    const status = reminder.canceledAt !== null ? "Canceled"
      : due <= now ? "Past"
      : reminder.dismissedDate === dateKey(due) ? "Dismissed" : "";
    const metadata = [timing, repeatLabels[reminder.repeat], status].filter(Boolean).join(" · ");
    details.append(create("p", "gh-entry-name", reminder.name), create("p", "gh-muted", metadata));
    if (!onToday && reminder.notes) details.append(create("p", "gh-muted gh-notes", reminder.notes));
    if (!onToday && reminder.task) details.append(create("p", "gh-muted", "Task · " + reminder.task));
    const actions = create("div", "gh-actions gh-reminder-actions");
    if (onToday) {
      actions.append(reminderButton("Dismiss", reminder, () => {
        reminder.dismissedDate = dateKey(due);
        saveReminders();
        element("today-add-reminder").focus();
        notify("Dismissed " + reminder.name + ".");
      }));
    } else {
      actions.append(reminderButton("Edit", reminder, () => openReminderEditor(reminder)));
      if (reminder.canceledAt === null && due > now) {
        actions.append(reminderButton("Cancel", reminder, () => {
          reminder.canceledAt = Date.now();
          saveReminders();
          element("add-reminder").focus();
          notify("Canceled " + reminder.name + ".");
        }));
      }
      actions.append(reminderButton("Delete", reminder, () => {
        reminderToDelete = reminder;
        element("reminder-delete-name").textContent = reminder.name;
        element("reminder-delete-dialog").showModal();
      }));
    }
    row.append(details, actions);
    return row;
  }

  function renderReminders(now = Date.now()) {
    reminderMinute = Math.floor(now / 60000);
    const schedule = reminders.map((reminder) => ({ reminder, due: nextReminderTime(reminder, now) }))
      .sort((a, b) => a.due - b.due);
    const upcoming = schedule.filter(({ reminder, due }) =>
      reminder.showOnToday && reminder.canceledAt === null && due > now &&
      due <= now + 48 * hourMs && reminder.dismissedDate !== dateKey(due));
    element("upcoming-empty").hidden = upcoming.length > 0;
    element("upcoming-reminders").hidden = upcoming.length === 0;
    element("upcoming-reminders").replaceChildren(...upcoming.map(({ reminder, due }) =>
      reminderRow(reminder, due, true, now)));
    element("reminders-empty").hidden = schedule.length > 0;
    element("reminder-list").replaceChildren(...schedule.map(({ reminder, due }) =>
      reminderRow(reminder, due, false, now)));
  }

  function openReminderEditor(reminder = null) {
    editingReminder = reminder;
    const [date, time] = reminder?.when.split("T") ?? ["", ""];
    element("reminder-form-title").textContent = reminder ? "Edit reminder" : "Add reminder";
    element("reminder-name").value = reminder?.name ?? "";
    element("reminder-name").setCustomValidity("");
    element("reminder-date").value = date;
    element("reminder-time").value = time;
    element("reminder-time").setCustomValidity("");
    element("reminder-repeat").value = reminder?.repeat ?? "never";
    element("reminder-notes").value = reminder?.notes ?? "";
    element("reminder-show").checked = reminder?.showOnToday ?? true;
    const taskPicker = element("reminder-task");
    const tasks = [...new Set([active?.task, reminder?.task, ...entries.map(({ task }) => task)].filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
    taskPicker.replaceChildren(...["", ...tasks].map((task) => {
      const option = create("option", "", task || "None");
      option.value = task;
      return option;
    }));
    taskPicker.value = reminder?.task ?? "";
    element("reminder-form").hidden = false;
    element("reminder-name").focus();
  }

  function closeReminderEditor() {
    element("reminder-form").hidden = true;
    editingReminder = null;
    element("add-reminder").focus();
  }

  const navigation = [...root.querySelectorAll("[data-view]")];
  function showView(view) {
    for (const item of navigation) {
      const selected = item.dataset.view === view;
      if (selected) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
      element(item.dataset.view).hidden = !selected;
    }
  }

  for (const button of navigation) {
    button.addEventListener("click", () => showView(button.dataset.view));
  }
  element("today-add-reminder").addEventListener("click", () => {
    showView("reminders");
    openReminderEditor();
  });
  element("add-reminder").addEventListener("click", () => openReminderEditor());
  element("close-reminder-form").addEventListener("click", closeReminderEditor);
  element("reminder-name").addEventListener("input", () => element("reminder-name").setCustomValidity(""));
  for (const field of ["reminder-date", "reminder-time"]) {
    element(field).addEventListener("input", () => element("reminder-time").setCustomValidity(""));
  }
  element("reminder-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const nameInput = element("reminder-name");
    const timeInput = element("reminder-time");
    const name = nameInput.value.trim();
    const when = element("reminder-date").value + "T" + timeInput.value;
    if (!name) {
      nameInput.setCustomValidity("Enter an event name.");
      nameInput.reportValidity();
      return;
    }
    if (!Number.isFinite(Date.parse(when))) {
      timeInput.setCustomValidity("Choose a valid date and time.");
      timeInput.reportValidity();
      return;
    }
    const repeat = element("reminder-repeat").value;
    const showOnToday = element("reminder-show").checked;
    const reminder = editingReminder ?? { dismissedDate: null, canceledAt: null };
    if (reminder.when !== when || reminder.repeat !== repeat || (showOnToday && !reminder.showOnToday)) {
      reminder.dismissedDate = null;
    }
    Object.assign(reminder, {
      name, when, repeat, showOnToday,
      notes: element("reminder-notes").value.trim(),
      task: element("reminder-task").value
    });
    if (!editingReminder) reminders.push(reminder);
    saveReminders();
    closeReminderEditor();
    notify("Saved " + name + ".");
  });
  element("keep-reminder").addEventListener("click", () => element("reminder-delete-dialog").close());
  element("reminder-delete-dialog").addEventListener("close", () => { reminderToDelete = null; });
  element("confirm-delete-reminder").addEventListener("click", () => {
    const index = reminders.indexOf(reminderToDelete);
    if (index === -1) return;
    const [reminder] = reminders.splice(index, 1);
    reminderToDelete = null;
    element("reminder-delete-dialog").close();
    if (editingReminder === reminder) closeReminderEditor();
    saveReminders();
    element("add-reminder").focus();
    notify("Deleted " + reminder.name + ".");
  });

  const periods = [...root.querySelectorAll("[data-days]")];
  for (const button of periods) {
    button.addEventListener("click", () => {
      reportDays = Number(button.dataset.days);
      for (const item of periods) item.setAttribute("aria-pressed", String(item === button));
      renderStats();
    });
  }
  element("timeline-day").addEventListener("change", (event) => {
    timelineDay = Number(event.target.value);
    renderStats();
  });

  if (demoMode) {
    element("sample-link").href = "./index.html";
    element("sample-link").textContent = "Exit sample data";
    element("backup-actions").hidden = true;
  } else {
    restoreTracker();
    window.addEventListener("storage", (event) => {
      if ((event.key === trackerStorageKey || event.key === null) && restoreTracker() === "restored") {
        renderTracker();
      }
    });
  }
  renderTracker();
  renderReminders();
  window.setInterval(() => {
    const now = currentTime();
    renderClock(now);
    if (element("today-date").dateTime !== dateKey(now)) renderEntries(now);
    const reminderNow = Date.now();
    if (Math.floor(reminderNow / 60000) !== reminderMinute) renderReminders(reminderNow);
  }, 1000);
})();
