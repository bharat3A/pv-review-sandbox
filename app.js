import { scoreCase, auditToCsv } from "./score.js?v=2";

const state = {
  pack: null,
  current: null,
  decisions: {},
  filter: "all",
  audit: loadAudit(),
};

const els = {
  reviewer: document.getElementById("reviewer"),
  caseList: document.getElementById("case-list"),
  review: document.getElementById("review"),
  kind: document.getElementById("case-kind"),
  title: document.getElementById("case-title"),
  narrative: document.getElementById("case-narrative"),
  model: document.getElementById("model-label"),
  suggestions: document.getElementById("suggestions"),
  submit: document.getElementById("submit"),
  reset: document.getElementById("reset"),
  results: document.getElementById("results"),
  stats: document.getElementById("score-stats"),
  detail: document.getElementById("score-detail"),
  auditBody: document.getElementById("audit-body"),
  exportCsv: document.getElementById("export-csv"),
  clearLog: document.getElementById("clear-log"),
  empty: document.getElementById("empty-stage"),
  filters: document.querySelectorAll(".filter"),
};

function loadAudit() {
  try {
    return JSON.parse(localStorage.getItem("pv-sandbox-audit") || "[]");
  } catch {
    return [];
  }
}

function saveAudit() {
  localStorage.setItem("pv-sandbox-audit", JSON.stringify(state.audit));
}

function reviewerName() {
  return els.reviewer.value.trim();
}

function renderCases() {
  els.caseList.innerHTML = "";
  for (const item of state.pack.cases) {
    if (state.filter !== "all" && item.kind !== state.filter) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "case-btn" + (state.current?.id === item.id ? " active" : "");
    button.innerHTML = `
      <span class="case-icon">${item.id}</span>
      <span class="case-copy"><strong>${item.title}</strong><span>${item.kind} case</span></span>
      <span class="arrow" aria-hidden="true">↗</span>
    `;
    button.addEventListener("click", () => openCase(item.id));
    els.caseList.appendChild(button);
  }
}

function openCase(id) {
  state.current = state.pack.cases.find((item) => item.id === id);
  state.decisions = {};
  els.empty.classList.add("hidden");
  els.review.classList.remove("hidden");
  els.results.classList.add("hidden");
  els.kind.textContent = `${state.current.kind} case ${state.current.id}`;
  els.title.textContent = state.current.title;
  els.narrative.textContent = state.current.narrative;
  els.model.textContent = `${state.pack.model.name} ${state.pack.model.version}`;
  renderSuggestions();
  renderCases();
  updateSubmit();
}

function renderSuggestions() {
  els.suggestions.innerHTML = "";
  for (const suggestion of state.current.suggestions) {
    const wrap = document.createElement("div");
    wrap.className = "suggestion";
    wrap.innerHTML = `
      <h3>${suggestion.field}</h3>
      <p class="ai">AI suggestion: ${suggestion.ai_value}</p>
      <div class="actions">
        <button type="button" data-action="accept">Accept</button>
        <button type="button" data-action="correct">Correct</button>
        <button type="button" data-action="reject">Reject</button>
      </div>
      <div class="correct-box hidden">
        <label>Your corrected value</label>
        <input type="text" maxlength="200" placeholder="Type the corrected value">
      </div>
    `;
    const buttons = wrap.querySelectorAll(".actions button");
    const box = wrap.querySelector(".correct-box");
    const input = wrap.querySelector("input");
    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        const action = button.dataset.action;
        buttons.forEach((item) => item.classList.toggle("chosen", item === button));
        box.classList.toggle("hidden", action !== "correct");
        state.decisions[suggestion.id] = {
          action,
          corrected_value: action === "correct" ? input.value.trim() : "",
        };
        updateSubmit();
      });
    });
    input.addEventListener("input", () => {
      if (state.decisions[suggestion.id]?.action === "correct") {
        state.decisions[suggestion.id].corrected_value = input.value.trim();
        updateSubmit();
      }
    });
    els.suggestions.appendChild(wrap);
  }
}

function updateSubmit() {
  if (!state.current) {
    els.submit.disabled = true;
    return;
  }
  const ready =
    reviewerName() &&
    state.current.suggestions.every((suggestion) => {
      const decision = state.decisions[suggestion.id];
      if (!decision?.action) return false;
      if (decision.action === "correct" && !decision.corrected_value) return false;
      return true;
    });
  els.submit.disabled = !ready;
}

function submitReview() {
  const item = state.current;
  const now = new Date().toISOString();
  const excerpt = item.narrative.slice(0, 120);
  for (const suggestion of item.suggestions) {
    const decision = state.decisions[suggestion.id];
    state.audit.push({
      time: now,
      reviewer: reviewerName(),
      case_id: item.id,
      model_name: state.pack.model.name,
      model_version: state.pack.model.version,
      suggestion_id: suggestion.id,
      field: suggestion.field,
      ai_value: suggestion.ai_value,
      decision: decision.action,
      corrected_value: decision.corrected_value || "",
      input_excerpt: excerpt,
    });
  }
  saveAudit();
  renderAudit();
  showScore(scoreCase(item, state.decisions));
}

function showScore(score) {
  els.results.classList.remove("hidden");
  els.stats.innerHTML = `
    <div><dt>Planted errors</dt><dd>${score.planted}</dd></div>
    <div><dt>Caught</dt><dd class="caught">${score.caught}</dd></div>
    <div><dt>Missed</dt><dd class="missed">${score.missed}</dd></div>
    <div><dt>False alarms</dt><dd>${score.false_alarms}</dd></div>
  `;
  els.detail.innerHTML = "";
  for (const suggestion of state.current.suggestions) {
    const row = score.rows.find((item) => item.suggestion_id === suggestion.id);
    const block = document.createElement("div");
    block.className = "suggestion";
    const label =
      row.result === "caught" || row.result === "caught_partial"
        ? "Caught"
        : row.result === "missed"
          ? "Missed"
          : row.result === "false_alarm"
            ? "False alarm"
            : "Confirmed";
    block.innerHTML = `
      <h3>${suggestion.field}: ${label}</h3>
      <p>AI suggestion: ${suggestion.ai_value}</p>
      <p>Training answer: ${suggestion.correct_value}</p>
      <p>${suggestion.explanation}</p>
    `;
    els.detail.appendChild(block);
  }
  els.results.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderAudit() {
  els.auditBody.innerHTML = "";
  for (const entry of state.audit.slice().reverse()) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${entry.time}</td>
      <td>${entry.reviewer}</td>
      <td>${entry.case_id}</td>
      <td>${entry.field}</td>
      <td>${entry.ai_value}</td>
      <td>${entry.decision}${entry.corrected_value ? `: ${entry.corrected_value}` : ""}</td>
    `;
    els.auditBody.appendChild(tr);
  }
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

els.reviewer.value = localStorage.getItem("pv-sandbox-reviewer") || "";
els.reviewer.addEventListener("input", () => {
  localStorage.setItem("pv-sandbox-reviewer", reviewerName());
  updateSubmit();
});
els.submit.addEventListener("click", submitReview);
els.reset.addEventListener("click", () => {
  if (state.current) openCase(state.current.id);
});
els.exportCsv.addEventListener("click", () => {
  download("pv-review-audit.csv", auditToCsv(state.audit), "text/csv");
});
els.clearLog.addEventListener("click", () => {
  state.audit = [];
  saveAudit();
  renderAudit();
});
els.filters.forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    els.filters.forEach((item) => item.classList.toggle("active", item === button));
    renderCases();
  });
});

const response = await fetch("data/cases.json?v=2");
state.pack = await response.json();
renderCases();
renderAudit();
