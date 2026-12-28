const MONTHS = [
  ["2027-01", "January 2027", 31],
  ["2027-02", "February 2027", 28],
  ["2027-03", "March 2027", 31],
  ["2027-04", "April 2027", 30],
  ["2027-05", "May 2027", 31],
  ["2027-06", "June 2027", 30],
  ["2027-07", "July 2027", 31],
  ["2027-08", "August 2027", 31],
  ["2027-09", "September 2027", 30],
  ["2027-10", "October 2027", 31],
  ["2027-11", "November 2027", 30],
  ["2027-12", "December 2027", 31]
];

const STORAGE_KEY = "habit_pwa_2027_v1";
const DEFAULT_HABITS = [
  { id: "h1", name: "5:00 AM Morning Run" },
  { id: "h2", name: "PW Lecture (1.25x)" },
  { id: "h3", name: "PCB Revision" }
];

let state = loadState();
let activeMonth = MONTHS[0][0];

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (raw && Array.isArray(raw.habits) && raw.checks) return raw;
  } catch (_) {}
  return { habits: DEFAULT_HABITS, checks: {} };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function renderMonths() {
  const sel = document.getElementById("monthSelect");
  sel.innerHTML = MONTHS.map(([k, label]) => `<option value="${k}">${label}</option>`).join("");
  sel.value = activeMonth;
  sel.onchange = () => { activeMonth = sel.value; render(); };
}

function drawDailyChart(dayScores) {
  const canvas = document.getElementById("dailyChart");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(300, rect.width || 600);
  const h = 170;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const padL = 32, padR = 10, padT = 10, padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.strokeStyle = "#d7d0c2";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#556860";
  ctx.font = "11px system-ui, sans-serif";
  [0, 50, 100].forEach(p => {
    const y = padT + plotH - (p / 100) * plotH;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
    ctx.fillText(p + "%", 2, y + 4);
  });

  const n = dayScores.length;
  const gap = 3;
  const bw = Math.max(4, (plotW - gap * (n - 1)) / n);
  dayScores.forEach((pct, i) => {
    const bh = (pct / 100) * plotH;
    const x = padL + i * (bw + gap);
    const y = padT + plotH - bh;
    ctx.fillStyle = pct === 100 ? "#1f5a46" : pct > 0 ? "#4a9677" : "#e3dcd0";
    ctx.beginPath();
    ctx.roundRect(x, y, bw, Math.max(2, bh), [3, 3, 0, 0]);
    ctx.fill();
    if ((i + 1) % 5 === 0 || i === 0) {
      ctx.fillStyle = "#556860";
      ctx.fillText(String(i + 1), x, h - 5);
    }
  });
}

function render() {
  const [mKey, mLabel, days] = MONTHS.find(([k]) => k === activeMonth);
  document.getElementById("monthTitle").textContent = mLabel;
  const table = document.getElementById("trackerTable");

  let head = `<tr><th class="habit-col">${mLabel}</th>`;
  for (let d = 1; d <= days; d++) head += `<th>${d}</th>`;
  head += `<th>Done</th></tr>`;

  let doneTotal = 0;
  const possibleTotal = state.habits.length * days;
  const dayCounts = new Array(days).fill(0);
  const habitBarsHtml = [];

  let body = "";
  for (const h of state.habits) {
    let rowDone = 0;
    body += `<tr><td class="habit-col"><div class="habit-row-inner"><span>${escapeHtml(h.name)}</span><button class="del-btn" data-del="${h.id}" title="Delete">✕</button></div></td>`;
    for (let d = 1; d <= days; d++) {
      const key = `${mKey}-${String(d).padStart(2, "0")}:${h.id}`;
      const checked = !!state.checks[key];
      if (checked) { rowDone++; doneTotal++; dayCounts[d - 1]++; }
      body += `<td><input type="checkbox" data-key="${key}" ${checked ? "checked" : ""} /></td>`;
    }
    body += `<td><strong>${rowDone}/${days}</strong></td></tr>`;

    const hpct = days ? Math.round((rowDone / days) * 100) : 0;
    habitBarsHtml.push(`
      <div class="hbar-row">
        <div class="hbar-meta"><span>${escapeHtml(h.name)}</span><span>${rowDone}/${days} (${hpct}%)</span></div>
        <div class="hbar-track"><div class="hbar-fill" style="width:${hpct}%"></div></div>
      </div>
    `);
  }

  table.innerHTML = `<thead>${head}</thead><tbody>${body || `<tr><td colspan="${days + 2}">Upar se apni marzi ki habit add karo.</td></tr>`}</tbody>`;
  document.getElementById("habitBars").innerHTML = habitBarsHtml.join("") || `<div class="hbar-meta"><span>No habits yet</span></div>`;

  const dayScores = dayCounts.map(c => state.habits.length ? Math.round((c / state.habits.length) * 100) : 0);
  drawDailyChart(dayScores);

  const pct = possibleTotal ? Math.round((doneTotal / possibleTotal) * 100) : 0;
  document.getElementById("statsBar").innerHTML = `
    <div class="stat"><div class="k">Habits</div><div class="v">${state.habits.length}</div></div>
    <div class="stat"><div class="k">Completed</div><div class="v">${doneTotal}</div></div>
    <div class="stat"><div class="k">Planned</div><div class="v">${possibleTotal}</div></div>
    <div class="stat"><div class="k">Completion</div><div class="v">${pct}%</div></div>
  `;

  table.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.onchange = () => {
      state.checks[cb.dataset.key] = cb.checked;
      saveState();
      render();
    };
  });

  table.querySelectorAll("[data-del]").forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.del;
      state.habits = state.habits.filter(x => x.id !== id);
      saveState();
      render();
    };
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}

document.getElementById("addHabitBtn").onclick = () => {
  const inp = document.getElementById("habitInput");
  const name = inp.value.trim();
  if (!name) return;
  state.habits.push({ id: "h_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), name });
  inp.value = "";
  saveState();
  render();
};

document.getElementById("exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `habits-${activeMonth}-backup.json`;
  a.click();
};

document.getElementById("importInput").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data.habits) && data.checks) {
      state = data;
      saveState();
      render();
    }
  } catch (_) {}
};

window.addEventListener("resize", () => render());

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

renderMonths();
render();
