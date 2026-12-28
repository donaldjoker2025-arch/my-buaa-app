import assert from "node:assert/strict";
import { test } from "node:test";
import { recordVisit, weekDates, visitSeries } from "../src/lib/visits.js";

test("weekly chart uses Beijing midnight and never increases a count locally", () => {
  const week = weekDates(new Date("2026-12-27T16:00:00Z"));
  assert.deepEqual(week[0], { date: "2026-12-22", label: "二" });
  assert.deepEqual(week[6], { date: "2026-12-28", label: "一" });
  assert.equal(visitSeries(week, [])[6].visits, 0);
  assert.equal(visitSeries(week, [{ visit_date: week[6].date, visits: 4 }])[6].visits, 4);
});

test("concurrent visits share one increment and errors do not persist a success marker", async () => {
  let calls = 0;
  const store = new Map();
  globalThis.window = { sessionStorage: { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) } };
  const client = { rpc: () => ({ abortSignal: () => Promise.resolve({ error: ++calls === 1 ? new Error("unavailable") : null }) }) };
  try {
    const day = "2026-12-28";
    await Promise.all([recordVisit(client, day), recordVisit(client, day)]);
    assert.equal(calls, 1);
    assert.equal(store.size, 0);
    await recordVisit(client, day);
    assert.equal(store.get("buaa_visited"), day);
    await recordVisit(client, day);
    assert.equal(calls, 2);
  } finally { delete globalThis.window; }
});
