import { scoreCase, auditToCsv } from "./score.js?v=3";

const state = {
  pack: null,
  current: null,
  decisions: {},
  filter: "all",
  audit: loadAudit(),
  questionIndex: 0,
  view: "pick",
  completed: loadCompleted(),
};

const els = {
  reviewer: document.getElementById("reviewer"),
  reviewerChip: document.querySelector(".reviewer-chip"),
  pick: document.getElementById("pick"),
  quiz: document.getElementById("quiz"),
  score: document.getElementById("score"),
  caseList: document.getElementById("case-list"),
  sessionTally: document.getElementById("session-tally"),
  kind: document.getElementById("case-kind"),
  title: document.getElementById("case-title"),
  narrative: document.getElementById("case-narrative"),
  model: document.getElementById("model-label"),
  quizCase: document.getElementById("quiz-case"),
  progressLabel: document.getElementById("quiz-progress-label"),
  progress: document.getElementById("progress"),
  progressFill: document.getElementById("progress-fill"),
  dots: document.getElementById("question-dots"),
  questionKicker: document.getElementById("question-kicker"),
  questionField: document.getElementById("question-field"),
  questionAi: document.getElementById("question-ai"),
  choices: document.querySelectorAll(".choices button"),
  correctBox: document.getElementById("correct-box"),
  correctValue: document.getElementById("correct-value"),
  prev: document.getElementById("prev-q"),
  next: document.getElementById("next-q"),
  stats: document.getElementById("score-stats"),
  detail: document.getElementById("score-detail"),
  scoreCase: document.getElementById("score-case"),
  nextCase: document.getElementById("next-case"),
  auditBody: document.getElementById("audit-body"),
  drawer: document.getElementById("log-drawer"),
  backdrop: document.getElementById("log-backdrop"),
  filters: document.querySelectorAll(".filter"),
};

function loadAudit() {
  try {
    return JSON.parse(localStorage.getItem("pv-sandbox-audit") || "[]");
  } catch {
    return [];
  }
}

function loadCompleted() {
  try {
    return JSON.parse(localStorage.getItem("pv-sandbox-completed") || "{}");
  } catch {
    return {};
  }
}

function saveAudit() {
  localStorage.setItem("pv-sandbox-audit", JSON.stringify(state.audit));
}

function saveCompleted() {
  localStorage.setItem("pv-sandbox-completed", JSON.stringify(state.completed));
}

function reviewerName() {
  return els.reviewer.value.trim();
}

function currentSuggestion() {
  return state.current?.suggestions[state.questionIndex] || null;
}

function showView(name) {
  state.view = name;
  els.pick.classList.toggle("hidden", name !== "pick");
  els.quiz.classList.toggle("hidden", name !== "quiz");
  els.score.classList.toggle("hidden", name !== "score");
}

function renderCases() {
  els.caseList.innerHTML = "";
  const visible = state.pack.cases.filter(
    (item) => state.filter === "all" || item.kind === state.filter
  );
  for (const item of visible) {
    const done = state.completed[item.id];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "case-btn" + (done ? " done" : "");
    const status = done
      ? `${done.caught}/${done.planted} caught`
      : `${item.kind} · ${item.suggestions.length} questions`;
    button.innerHTML = `
      <span class="case-icon">${item.id}</span>
      <span class="case-copy"><strong>${item.title}</strong><span>${status}</span></span>
      <span class="arrow" aria-hidden="true">↗</span>
    `;
    button.addEventListener("click", () => openCase(item.id));
    els.caseList.appendChild(button);
  }
  const reviewed = Object.keys(state.completed).length;
  els.sessionTally.textContent = `${reviewed} of ${state.pack.cases.length} reviewed`;
}

function openCase(id) {
  state.current = state.pack.cases.find((item) => item.id === id);
  state.decisions = {};
  state.questionIndex = 0;
  els.kind.textContent = `${state.current.kind} case ${state.current.id}`;
  els.title.textContent = state.current.title;
  els.narrative.textContent = state.current.narrative;
  els.model.textContent = `${state.pack.model.name} ${state.pack.model.version}`;
  els.quizCase.textContent = `${state.current.id} · ${state.current.kind}`;
  showView("quiz");
  renderQuestion();
}

function renderDots() {
  els.dots.innerHTML = "";
  state.current.suggestions.forEach((suggestion, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dot";
    if (state.decisions[suggestion.id]?.action) button.classList.add("answered");
    if (index === state.questionIndex) button.classList.add("current");
    button.setAttribute("aria-label", `Question ${index + 1}`);
    button.addEventListener("click", () => {
      state.questionIndex = index;
      renderQuestion();
    });
    els.dots.appendChild(button);
  });
}

function decisionReady(suggestion) {
  const decision = state.decisions[suggestion.id];
  if (!decision?.action) return false;
  if (decision.action === "correct" && !decision.corrected_value) return false;
  return true;
}

function allReady() {
  return state.current.suggestions.every((suggestion) => decisionReady(suggestion));
}

function renderQuestion() {
  const suggestion = currentSuggestion();
  const total = state.current.suggestions.length;
  const decision = state.decisions[suggestion.id];
  els.questionKicker.textContent = `Question ${state.questionIndex + 1} of ${total}`;
  els.questionField.textContent = suggestion.field;
  els.questionAi.textContent = suggestion.ai_value;
  els.progressLabel.textContent = `Question ${state.questionIndex + 1} of ${total}`;
  const answered = state.current.suggestions.filter((item) => decisionReady(item)).length;
  const percent = Math.round((answered / total) * 100);
  els.progressFill.style.width = `${percent}%`;
  els.progress.setAttribute("aria-valuenow", String(percent));
  els.choices.forEach((button) => {
    button.classList.toggle("chosen", decision?.action === button.dataset.action);
  });
  const correcting = decision?.action === "correct";
  els.correctBox.classList.toggle("hidden", !correcting);
  if (document.activeElement !== els.correctValue) {
    els.correctValue.value = correcting ? decision.corrected_value || "" : "";
  }
  els.prev.disabled = state.questionIndex === 0;
  updateNextState();
  renderDots();
  if (correcting && document.activeElement !== els.correctValue) {
    requestAnimationFrame(() => els.correctValue.focus());
  }
}

function updateNextState() {
  if (!state.current) return;
  const last = state.questionIndex === state.current.suggestions.length - 1;
  els.next.textContent = last ? "See score" : "Next";
  els.next.disabled = last ? !allReady() : !decisionReady(currentSuggestion());
}

function choose(action) {
  const suggestion = currentSuggestion();
  if (!suggestion) return;
  const previous = state.decisions[suggestion.id];
  state.decisions[suggestion.id] = {
    action,
    corrected_value: action === "correct" ? previous?.corrected_value || "" : "",
  };
  renderQuestion();
}

function goNext() {
  if (!state.current) return;
  const last = state.questionIndex === state.current.suggestions.length - 1;
  if (last) {
    if (allReady()) finishReview();
    return;
  }
  if (!decisionReady(currentSuggestion())) return;
  state.questionIndex += 1;
  renderQuestion();
}

function goPrev() {
  if (state.questionIndex === 0) return;
  state.questionIndex -= 1;
  renderQuestion();
}

function requireReviewer() {
  if (reviewerName()) {
    els.reviewerChip.classList.remove("needed");
    return true;
  }
  els.reviewerChip.classList.add("needed");
  els.reviewer.focus();
  return false;
}

function finishReview() {
  if (!requireReviewer()) return;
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
  const score = scoreCase(item, state.decisions);
  state.completed[item.id] = {
    caught: score.caught,
    planted: score.planted,
    missed: score.missed,
  };
  saveCompleted();
  showScore(score);
}

function showScore(score) {
  els.scoreCase.textContent = `${state.current.id} · ${state.current.title}`;
  els.stats.innerHTML = `
    <div><dt>Planted errors</dt><dd>${score.planted}</dd></div>
    <div><dt>Caught</dt><dd class="caught">${score.caught}</dd></div>
    <div><dt>Missed</dt><dd class="missed">${score.missed}</dd></div>
    <div><dt>False alarms</dt><dd>${score.false_alarms}</dd></div>
  `;
  els.detail.innerHTML = "";
  for (const suggestion of state.current.suggestions) {
    const row = score.rows.find((item) => item.suggestion_id === suggestion.id);
    const label =
      row.result === "caught" || row.result === "caught_partial"
        ? "Caught"
        : row.result === "missed"
          ? "Missed"
          : row.result === "false_alarm"
            ? "False alarm"
            : "Confirmed";
    const block = document.createElement("div");
    block.className = "score-row";
    block.innerHTML = `
      <h3>${suggestion.field}: ${label}</h3>
      <p>AI suggestion: ${suggestion.ai_value}</p>
      <p>Training answer: ${suggestion.correct_value}</p>
      <p>${suggestion.explanation}</p>
    `;
    els.detail.appendChild(block);
  }
  const remaining = state.pack.cases.find((item) => !state.completed[item.id]);
  els.nextCase.textContent = remaining ? "Next case" : "Back to cases";
  showView("score");
}

function nextCase() {
  const remaining = state.pack.cases.find((item) => !state.completed[item.id]);
  if (remaining) openCase(remaining.id);
  else backToCases();
}

function backToCases() {
  state.current = null;
  showView("pick");
  renderCases();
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

function setLogOpen(open) {
  els.drawer.classList.toggle("hidden", !open);
  els.backdrop.classList.toggle("hidden", !open);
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
  if (reviewerName()) els.reviewerChip.classList.remove("needed");
});
els.choices.forEach((button) => {
  button.addEventListener("click", () => choose(button.dataset.action));
});
els.correctValue.addEventListener("input", () => {
  const suggestion = currentSuggestion();
  if (state.decisions[suggestion.id]?.action === "correct") {
    state.decisions[suggestion.id].corrected_value = els.correctValue.value.trim();
    updateNextState();
    renderDots();
    const answered = state.current.suggestions.filter((item) => decisionReady(item)).length;
    const percent = Math.round((answered / state.current.suggestions.length) * 100);
    els.progressFill.style.width = `${percent}%`;
    els.progress.setAttribute("aria-valuenow", String(percent));
  }
});
els.next.addEventListener("click", goNext);
els.prev.addEventListener("click", goPrev);
document.getElementById("back-cases").addEventListener("click", backToCases);
document.getElementById("score-cases").addEventListener("click", backToCases);
document.getElementById("retry-case").addEventListener("click", () => {
  if (state.current) openCase(state.current.id);
});
els.nextCase.addEventListener("click", nextCase);
document.getElementById("open-log").addEventListener("click", () => setLogOpen(true));
document.getElementById("close-log").addEventListener("click", () => setLogOpen(false));
els.backdrop.addEventListener("click", () => setLogOpen(false));
document.getElementById("export-csv").addEventListener("click", () => {
  download("pv-review-audit.csv", auditToCsv(state.audit), "text/csv");
});
document.getElementById("clear-log").addEventListener("click", () => {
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
document.addEventListener("keydown", (event) => {
  if (state.view !== "quiz") return;
  if (event.target.matches("input, textarea")) {
    if (event.key === "Enter") {
      event.preventDefault();
      goNext();
    }
    return;
  }
  const key = event.key.toLowerCase();
  if (key === "a" || key === "1") {
    event.preventDefault();
    choose("accept");
  }
  if (key === "c" || key === "2") {
    event.preventDefault();
    choose("correct");
  }
  if (key === "r" || key === "3") {
    event.preventDefault();
    choose("reject");
  }
  if (event.key === "Enter" || event.key === "ArrowRight") {
    event.preventDefault();
    goNext();
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    goPrev();
  }
});

const response = await fetch("data/cases.json?v=3");
state.pack = await response.json();
renderCases();
renderAudit();
showView("pick");
