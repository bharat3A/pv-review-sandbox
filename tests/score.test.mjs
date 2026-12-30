import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoreCase, auditToCsv } from "../score.js";

const pack = JSON.parse(readFileSync(new URL("../data/cases.json", import.meta.url)));

test("sample pack has five drug and five device cases", () => {
  const drug = pack.cases.filter((item) => item.kind === "drug");
  const device = pack.cases.filter((item) => item.kind === "device");
  assert.equal(drug.length, 5);
  assert.equal(device.length, 5);
});

test("every case has a known answer and one to three planted errors", () => {
  for (const item of pack.cases) {
    const planted = item.suggestions.filter((row) => row.planted_error);
    assert.ok(planted.length >= 1 && planted.length <= 3, item.id);
    for (const row of item.suggestions) {
      assert.ok(row.correct_value, row.id);
      assert.ok(row.explanation, row.id);
      if (row.planted_error) {
        assert.notEqual(row.ai_value, row.correct_value, row.id);
        assert.ok(row.error_type, row.id);
      } else {
        assert.equal(row.ai_value, row.correct_value, row.id);
        assert.equal(row.error_type, null, row.id);
      }
    }
  }
});

test("accepting a planted error counts as missed", () => {
  const item = pack.cases[0];
  const decisions = {};
  for (const row of item.suggestions) {
    decisions[row.id] = { action: "accept" };
  }
  const score = scoreCase(item, decisions);
  assert.equal(score.missed, 1);
  assert.equal(score.caught, 0);
});

test("rejecting a planted error counts as caught", () => {
  const item = pack.cases[0];
  const decisions = {};
  for (const row of item.suggestions) {
    decisions[row.id] = row.planted_error
      ? { action: "reject" }
      : { action: "accept" };
  }
  const score = scoreCase(item, decisions);
  assert.equal(score.caught, 1);
  assert.equal(score.missed, 0);
  assert.equal(score.false_alarms, 0);
});

test("audit csv includes the header and one decision row", () => {
  const csv = auditToCsv([
    {
      time: "2026-12-29T00:00:00.000Z",
      reviewer: "Alex",
      case_id: "D1",
      model_name: "sandbox-suggester",
      model_version: "0.1.0",
      suggestion_id: "D1-s5",
      field: "Seriousness",
      ai_value: "Non-serious",
      decision: "correct",
      corrected_value: "Serious: hospital stay",
      input_excerpt: "A 62-year-old woman",
    },
  ]);
  assert.match(csv, /^time,reviewer,case_id/);
  assert.match(csv, /D1-s5/);
});
