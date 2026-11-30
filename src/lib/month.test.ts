import { test } from "node:test";
import assert from "node:assert/strict";

import { monthWindow, shiftMonth } from "./month.ts";

test("a finished month is compared with the whole month before", () => {
  const w = monthWindow("2026-11", "2026-12-05");
  assert.equal(w.from, "2026-11-01T00:00:00.000Z");
  assert.equal(w.to, "2026-11-30T23:59:59.999Z");
  assert.equal(w.prevFrom, "2026-10-01T00:00:00.000Z");
  assert.equal(w.prevTo, "2026-10-31T23:59:59.999Z");
  assert.equal(w.days, 30);
  assert.equal(w.label, "November 2026");
  assert.equal(w.prevLabel, "October 2026");
  assert.equal(w.complete, true);
});

test("the current month runs through today, against the same days before", () => {
  const w = monthWindow("2026-11", "2026-11-12");
  assert.equal(w.to, "2026-11-12T23:59:59.999Z");
  assert.equal(w.prevTo, "2026-10-12T23:59:59.999Z");
  assert.equal(w.days, 12);
  assert.equal(w.label, "Nov 1 – Nov 12");
  assert.equal(w.complete, false);
});

test("the last day of the month counts as a finished month", () => {
  assert.equal(monthWindow("2026-11", "2026-11-30").complete, true);
});

test("a longer month against a shorter one stays inside it", () => {
  const w = monthWindow("2026-03", "2026-03-30");
  assert.equal(w.prevTo, "2026-02-28T23:59:59.999Z");
});

test("shiftMonth crosses the year", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
});
