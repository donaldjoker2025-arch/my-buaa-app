import assert from "node:assert/strict";
import { schoolsByKey, admissionsSources } from "../src/officialSources.js";

const email = /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/iu;
const name = /^[\p{Script=Han}·]{2,15}$/u;
const types = new Set(["paper", "patent", "book"]);
const tags = new Set(["硕士生导师", "博士生导师"]);
const officialHosts = new Set(["bme.buaa.edu.cn", "ygy.buaa.edu.cn", "shi.buaa.edu.cn", "baicbme.buaa.edu.cn"]);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const distinct = values => values.length === new Set(values).size;
const date = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const safeText = (value, min, max) => typeof value === "string" && value.trim() === value && value.length >= min && value.length <= max;

function profileUrl(value, hosts = officialHosts) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash && !url.search
      && hosts.has(url.hostname) && /^\/(?:info\/\d+\/\d+\.htm|[a-z0-9_-]+\/zh_CN\/index\.htm)$/iu.test(url.pathname);
  } catch { return false; }
}

export function validateOfficialData(directory, works) {
  assert.ok(isRecord(directory) && date(directory.date) && isRecord(directory.teachers) && isRecord(works), "Invalid snapshot format");
  const summary = {};
  for (const school of Object.keys(schoolsByKey)) summary[school] = { listed: 0, verified: 0, email: 0, directions: 0, works: 0, papers: 0, patents: 0, books: 0 };
  const seenUrls = new Set();
  for (const [id, teacher] of Object.entries(directory.teachers)) {
    const school = Object.hasOwn(schoolsByKey, teacher.school) && schoolsByKey[teacher.school];
    assert.ok(school && typeof teacher.name === "string" && name.test(teacher.name) && id === teacher.school + "-" + teacher.name, "Invalid teacher identity: " + id);
    const metrics = summary[teacher.school];
    metrics.listed++;
    assert.ok(teacher.url === null || profileUrl(teacher.url, new Set([new URL(school.directory).hostname])), "Invalid school profile link: " + id);
    if (teacher.url) {
      assert.ok(!seenUrls.has(teacher.url), "Shared personal profile URL: " + id);
      seenUrls.add(teacher.url);
    }
    assert.ok(teacher.listedOn === directory.date, "Invalid listing date: " + id);
    assert.ok(["verified", "unavailable", "not-linked"].includes(teacher.profileStatus), "Invalid profile status: " + id);
    if (teacher.checkedOn) assert.ok(date(teacher.checkedOn) && teacher.checkedOn <= directory.date, "Invalid profile check date: " + id);
    if (teacher.profileStatus === "verified") {
      assert.ok((teacher.url || teacher.alternateProfile) && teacher.checkedOn === directory.date, "Unverified personal profile: " + id);
      metrics.verified++;
    }
    for (const field of ["alternateProfile", "directionSource"]) {
      if (teacher[field] !== undefined) assert.ok(profileUrl(teacher[field]), "Invalid " + field + ": " + id);
    }
    assert.ok(Array.isArray(teacher.directions) && distinct(teacher.directions) && teacher.directions.every(value => safeText(value, 4, 90)), "Invalid directions: " + id);
    if (teacher.directions.length) {
      assert.ok(teacher.directionSource || teacher.url, "Missing direction source: " + id);
      metrics.directions++;
    }
    if (teacher.email !== undefined) {
      assert.ok(typeof teacher.email === "string" && email.test(teacher.email), "Invalid email: " + id);
      metrics.email++;
    }
    if (teacher.emailSource !== undefined) assert.ok(teacher.email && [admissionsSources.direct].includes(teacher.emailSource), "Invalid email source: " + id);
    assert.ok(Array.isArray(teacher.tags) && distinct(teacher.tags) && teacher.tags.every(tag => tags.has(tag)), "Invalid advisor tags: " + id);
  }
  for (const [school, metrics] of Object.entries(summary)) {
    assert.ok(metrics.listed > 0 && metrics.verified >= metrics.listed * 0.8, "Inadequate profile verification: " + school);
  }
  assert.ok(Array.isArray(directory.admissions) && directory.admissions.length === 2
    && distinct(directory.admissions.map(item => item.source)), "Invalid admissions lists");
  for (const list of directory.admissions) {
    assert.ok([admissionsSources.doctoral, admissionsSources.direct].includes(list.source)
      && Number.isInteger(list.year) && list.year >= 2026 && list.year <= Number(directory.date.slice(0, 4)) + 1
      && safeText(list.label, 6, 40) && list.label.startsWith(String(list.year)) && date(list.checkedOn) && list.checkedOn <= directory.date
      && Array.isArray(list.ids) && distinct(list.ids) && list.ids.every(id => Object.hasOwn(directory.teachers, id)), "Invalid admissions source or teacher link");
  }
  for (const [id, record] of Object.entries(works)) {
    const teacher = Object.hasOwn(directory.teachers, id) && directory.teachers[id];
    assert.ok(teacher && (teacher.url ?? teacher.alternateProfile) === record.url && profileUrl(record.url), "Work source does not match the teacher: " + id);
    assert.ok(date(record.date) && record.date <= teacher.checkedOn && Array.isArray(record.items) && record.items.length, "Invalid work source date or empty works: " + id);
    const metrics = summary[teacher.school];
    metrics.works++;
    const keys = new Set();
    for (const item of record.items) {
      assert.ok(types.has(item.type) && safeText(item.citation, 18, 550), "Invalid academic work: " + id);
      if (item.year !== undefined) assert.ok(Number.isInteger(item.year) && item.year >= 1900 && item.year <= Number(directory.date.slice(0, 4)) + 1, "Invalid academic work year: " + id);
      if (item.type === "patent") assert.ok(typeof item.patentId === "string" && /^(?:[A-Z]{2})?\d{7,12}(?:\.[0-9X]|[A-Z]\d?)?$/u.test(item.patentId), "Invalid patent number: " + id);
      else assert.equal(item.patentId, undefined, "Unexpected patent number: " + id);
      if (item.doi !== undefined) assert.ok(item.type === "paper" && typeof item.doi === "string" && /^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/u.test(item.doi), "Invalid DOI: " + id);
      const key = item.doi ?? item.patentId?.replace(/^(?:CN|ZL)(?=\d{12}\.)/u, "") ?? item.citation.normalize("NFKC").toLowerCase();
      assert.ok(!keys.has(key), "Duplicate academic work: " + id + " " + key);
      keys.add(key);
      metrics[item.type + "s"]++;
    }
  }
  return summary;
}

export function assertCoverage(previous, candidate, previousLists = [], nextLists = []) {
  for (const [school, metrics] of Object.entries(previous)) {
    for (const [name, count] of Object.entries(metrics)) {
      if (count > 0 && (candidate[school]?.[name] ?? 0) < Math.ceil(count * 0.9)) {
        throw new Error("Coverage fell by more than 10%: " + school + " " + name + " " + count + " -> " + (candidate[school]?.[name] ?? 0));
      }
    }
  }
  for (const list of previousLists) {
    const next = nextLists.find(item => item.source === list.source);
    if (!next || next.ids.length < Math.ceil(list.ids.length * 0.9)) throw new Error("Admissions coverage fell by more than 10%: " + list.source);
  }
}

// Ignore timestamps when deciding whether a refreshed snapshot needs review.
export function describeChanges(previous, candidate, previousWorks, candidateWorks) {
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const keys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  const withoutDates = entry => Object.fromEntries(Object.entries(entry).filter(([key]) => key !== "listedOn" && key !== "checkedOn"));
  const teacherChanges = keys(previous.teachers, candidate.teachers).flatMap(id => {
    const before = previous.teachers[id];
    const after = candidate.teachers[id];
    if (!before || !after) return [{ id, kind: before ? "removed" : "added" }];
    const a = withoutDates(before);
    const b = withoutDates(after);
    const fields = keys(a, b).filter(field => !equal(a[field], b[field]));
    return fields.length ? [{ id, kind: "changed", fields }] : [];
  });
  const admissionsChanges = candidate.admissions.filter(list => !equal(withoutDates(list), withoutDates(previous.admissions.find(item => item.source === list.source) ?? {}))).map(list => list.source);
  const academicChanges = keys(previousWorks, candidateWorks).filter(id => !equal(previousWorks[id]?.items, candidateWorks[id]?.items) || previousWorks[id]?.url !== candidateWorks[id]?.url);
  return { teacherChanges, admissionsChanges, academicChanges, changed: Boolean(teacherChanges.length || admissionsChanges.length || academicChanges.length) };
}
