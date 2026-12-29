import assert from "node:assert/strict";
import { test } from "node:test";
import directory from "../src/officialDirectory.json" with { type: "json" };
import works from "../public/academic-works.json" with { type: "json" };
import { schoolsByKey } from "../src/officialSources.js";
import { parseDirectory, parseProfile } from "../scripts/official-parsers.mjs";
import { assertCoverage, describeChanges, validateOfficialData } from "../scripts/official-validation.mjs";

const base = schoolsByKey.bme.directory;
const html = rows => "<script>var ret = " + JSON.stringify(rows) + ";</script>";
const row = { showTitle: "李 阳", url: "/info/1016/1234.htm", fields: { dzyx: "none；li@buaa.edu.cn" } };

test("directory parser rejects duplicate identity and off-site profiles", () => {
  assert.equal(parseDirectory(html([row]), base)[0].email, "li@buaa.edu.cn");
  assert.throws(() => parseDirectory(html([row, { ...row, showTitle: "李阳" }]), base), /duplicate/);
  assert.throws(() => parseDirectory(html([{ ...row, url: "https://example.org/info/1016/1234.htm" }]), base), /Invalid/);
});

test("profile parser checks identity and groups alternate spellings of a patent number", () => {
  const page = '<title>李阳-北航</title><div class="box"><h3>研究方向</h3><div><p>生物材料与组织修复</p></div><h3>科研成果</h3><div><p>授权专利</p><p>1. 用于生物材料研究的实验测试装置 ZL202410001234.5</p><p>2. 用于生物材料研究的实验测试装置 202410001234.5</p><p>代表性论文</p><p>1. Example journal reference, 2026. DOI:10.1234/abc-12.</p><p>科研项目</p><p>1. 某个不应当出现在成果里的科研项目，2025年立项</p></div></div>';
  assert.throws(() => parseProfile(page, "其他姓名"), /identity/);
  const result = parseProfile(page, "李阳");
  assert.deepEqual(result.directions, ["生物材料与组织修复"]);
  assert.deepEqual(result.works.map(item => item.type), ["patent", "paper"]);
  assert.equal(result.works[1].doi, "10.1234/abc-12");
});

test("production snapshot links schools, work sources and admissions to the correct record", () => {
  const coverage = validateOfficialData(directory, works);
  assert.ok(coverage.bme.listed >= 75 && coverage.mse.listed >= 58);
  assert.ok(Object.values(directory.teachers).every(teacher => teacher.directions.length));
  assert.ok(Object.values(coverage).some(row => row.books));
  const firstId = Object.keys(works)[0];
  const other = Object.keys(works)[1];
  assert.throws(() => validateOfficialData(directory, { ...works, [firstId]: works[other] }), /source does not match/);
  const wrongAdmission = { ...directory, admissions: [{ ...directory.admissions[0], ids: ["invalid-李阳"] }, directory.admissions[1]] };
  assert.throws(() => validateOfficialData(wrongAdmission, works), /admissions source or teacher link/);
  if (directory.teachers["bme-李阳"] && directory.teachers["mse-李阳"]) {
    assert.notEqual(directory.teachers["bme-李阳"].url, directory.teachers["mse-李阳"].url);
  }
});

test("coverage protects each school, each work type and earlier admissions matches", () => {
  const metrics = { bme: { listed: 100, verified: 100, email: 90, directions: 100, works: 90, papers: 100, patents: 35 } };
  assert.doesNotThrow(() => assertCoverage(metrics, { bme: { ...metrics.bme, papers: 90 } }));
  assert.throws(() => assertCoverage(metrics, { bme: { ...metrics.bme, papers: 89 } }), /papers/);
  assert.throws(() => assertCoverage(metrics, { bme: { ...metrics.bme, patents: 31 } }), /patents/);
  assert.throws(() => assertCoverage(metrics, {}), /listed/);
  assert.throws(() => assertCoverage(metrics, metrics, [{ source: "admission", ids: ["teacher"] }], []), /Admissions coverage/);
});

test("date-only fetches do not create updates but field and work changes do", () => {
  const next = structuredClone(directory);
  const nextWorks = structuredClone(works);
  const id = Object.keys(works)[0];
  next.date = next.teachers[id].listedOn = next.teachers[id].checkedOn = nextWorks[id].date = next.admissions[0].checkedOn = "2026-12-30";
  assert.equal(describeChanges(directory, next, works, nextWorks).changed, false);
  next.teachers[id].email = "new@buaa.edu.cn";
  nextWorks[id].items.pop();
  const changes = describeChanges(directory, next, works, nextWorks);
  assert.deepEqual(changes.teacherChanges, [{ id, kind: "changed", fields: ["email"] }]);
  assert.deepEqual(changes.academicChanges, [id]);
});
