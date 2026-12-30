/**
 * Score a reviewer's decisions against planted errors.
 * Training demo only. Not for GxP case processing.
 */

export function normalize(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function scoreSuggestion(suggestion, decision) {
  const action = decision?.action;
  if (!action) {
    return {
      suggestion_id: suggestion.id,
      result: "unanswered",
      caught: false,
      missed: false,
      false_alarm: false,
    };
  }

  if (suggestion.planted_error) {
    const correctedRight =
      action === "correct" &&
      normalize(decision.corrected_value) === normalize(suggestion.correct_value);
    const caught = action === "reject" || action === "correct";
    return {
      suggestion_id: suggestion.id,
      result: caught ? (correctedRight || action === "reject" ? "caught" : "caught_partial") : "missed",
      caught,
      missed: !caught,
      false_alarm: false,
      corrected_right: action === "correct" ? correctedRight : null,
    };
  }

  const falseAlarm = action === "reject" || action === "correct";
  return {
    suggestion_id: suggestion.id,
    result: falseAlarm ? "false_alarm" : "confirmed",
    caught: false,
    missed: false,
    false_alarm: falseAlarm,
    corrected_right: null,
  };
}

export function scoreCase(caseItem, decisions) {
  const rows = caseItem.suggestions.map((suggestion) =>
    scoreSuggestion(suggestion, decisions[suggestion.id])
  );
  const planted = caseItem.suggestions.filter((item) => item.planted_error).length;
  const caught = rows.filter((row) => row.caught).length;
  const missed = rows.filter((row) => row.missed).length;
  const falseAlarms = rows.filter((row) => row.false_alarm).length;
  const unanswered = rows.filter((row) => row.result === "unanswered").length;
  return {
    case_id: caseItem.id,
    planted,
    caught,
    missed,
    false_alarms: falseAlarms,
    unanswered,
    rows,
  };
}

export function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function auditToCsv(entries) {
  const headers = [
    "time",
    "reviewer",
    "case_id",
    "model_name",
    "model_version",
    "suggestion_id",
    "field",
    "ai_value",
    "decision",
    "corrected_value",
    "input_excerpt",
  ];
  const lines = [headers.join(",")];
  for (const entry of entries) {
    lines.push(headers.map((key) => csvEscape(entry[key])).join(","));
  }
  return `${lines.join("\n")}\n`;
}
