import assert from "node:assert/strict";
import { test } from "node:test";
import { createMentorSearch } from "../src/lib/search.js";
import { safeReadLocalJson, writeLocalJson } from "../src/lib/storage.js";
import { bmeDirections, msePeople } from "../src/roster.js";

const blank = { title: "", topicTags: [], directions: [], groups: [], categories: [], tags: [] };
const first = { ...blank, name: "陈建安", school: "生医工", schoolKey: "bme", topicTags: ["生物力学"], categories: ["生物力学"], email: "test@example.com" };
const second = { ...blank, name: "陈小年", school: "医工", schoolKey: "mse", researchSummary: "医学图像" };
const search = createMentorSearch([first, second]);

test("search combines normalized terms with school and category", () => {
  assert.deepEqual(search("  ＢＭＥ　陈建安  生物力学 ", "生医工", "生物力学"), [first]);
  assert.deepEqual(search("TEST@EXAMPLE.COM"), [first]);
  assert.deepEqual(search("陈建安 医学图像"), []);
  assert.deepEqual(search("陈", "医工"), [second]);
});

test("app and audit share populated rosters for both schools", () => {
  const bmeNames = new Set(bmeDirections.flatMap(area => area.mentors.map(name => name.replace("★", ""))));
  assert.equal(bmeNames.size, 87);
  assert.equal(new Set(msePeople.map(([name]) => name)).size, 76);
});

test("local writes are read back and denied storage fails safely", () => {
  const storage = new Map();
  globalThis.window = { localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) } };
  try {
    assert.equal(writeLocalJson("state", { saved: true }), true);
    assert.deepEqual(safeReadLocalJson("state", {}), { saved: true });
    storage.set("state", "broken JSON");
    assert.deepEqual(safeReadLocalJson("state", {}), {});
    window.localStorage = { setItem() { throw new Error("storage denied"); } };
    assert.equal(writeLocalJson("state", []), false);
    window.localStorage = { setItem() {}, getItem() { return "[]"; } };
    assert.equal(writeLocalJson("state", ["id"]), false);
  } finally { delete globalThis.window; }
});
