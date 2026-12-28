import assert from "node:assert/strict";
import { test } from "node:test";
import { BMETI_QUESTIONS, getBMETIArchetype, TAG_CLUSTERS } from "../src/bmetiConfig.js";
import { matchMentors, restoreAnswers } from "../src/lib/quiz.js";

const complete = Object.fromEntries(BMETI_QUESTIONS.map(({ id, options }) => [id, options[0].id]));

test("unknown or invalid saved answers cannot create a blank or completed quiz", () => {
  assert.deepEqual(restoreAnswers(null), {});
  assert.deepEqual(restoreAnswers({ q1: "A", q2: "invalid", q3: "A", obsolete: "A" }), { q1: "A" });
  assert.deepEqual(restoreAnswers({ ...complete, obsolete: "A" }), complete);
  assert.equal(matchMentors({ q1: "A" }, []), null);
});

test("all 28 topic combinations have an archetype in either order", () => {
  const topics = Object.keys(TAG_CLUSTERS);
  for (const [i, a] of topics.entries()) for (const b of topics.slice(i + 1)) {
    assert.deepEqual(getBMETIArchetype(a, b), getBMETIArchetype(b, a));
    assert.ok(!getBMETIArchetype(a, b).title.includes(" × "));
  }
});

test("dual matches come first and deterministic recommendations contain at most six unique names", () => {
  const { top1, top2 } = matchMentors(complete, []);
  const supervisors = Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: String(i), topicTags: [] }));
  supervisors.push({ id: "dual", name: "7", topicTags: [TAG_CLUSTERS[top1][0], TAG_CLUSTERS[top2][0]] });
  const first = matchMentors(complete, supervisors);
  assert.equal(first.mentors[0].id, "dual");
  assert.equal(first.mentors.length, 6);
  assert.equal(new Set(first.mentors.map(item => item.name)).size, 6);
  assert.deepEqual(first, matchMentors(complete, supervisors));
});
