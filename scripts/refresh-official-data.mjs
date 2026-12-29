import { supplements } from "./official-supplements.mjs";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import process from "node:process";
import { parseHtml } from "./parse-html.mjs";
import { schoolsByKey, admissionsSources } from "../src/officialSources.js";
import { parseDirectory, parseProfile, profileFields } from "./official-parsers.mjs";
import { assertCoverage, describeChanges, validateOfficialData } from "./official-validation.mjs";

const date = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const directoryPath = new URL("../src/officialDirectory.json", import.meta.url);
const worksPath = new URL("../public/academic-works.json", import.meta.url);
const reportsPath = new URL("../.codex-cache/official-review.json", import.meta.url);
const load = async (path, fallback) => {
  try { return JSON.parse(await readFile(path, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw error; }
};
const previous = await load(directoryPath, { teachers: {}, admissions: [] });
const previousWorks = await load(worksPath, {});
const teachers = Object.create(null);
const works = {};
const report = { date, profileFailures: [], unresolvedAdmissions: [], counts: {} };

async function fetchHtml(url) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const html = await response.text();
  if (html.length < 200 || html.length > 3_000_000) throw new Error("Unexpected document size");
  return html;
}

async function eachLimit(items, size, fn) {
  let position = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (position < items.length) await fn(items[position++]);
  }));
}

async function refresh() {
  for (const [key, school] of Object.entries(schoolsByKey)) {
    const rows = parseDirectory(await fetchHtml(school.directory), school.directory);
    const priorSize = Object.values(previous.teachers).filter(item => item.school === key).length;
    if (rows.length < Math.max(20, priorSize * 0.8)) throw new Error("Unexpected roster shrinkage for " + key);
    const byName = {};
    await eachLimit(rows, 4, async row => {
      const id = key + "-" + row.name;
      const prior = previous.teachers[id];
      const existing = prior?.url === row.url ? prior : undefined;
      let profile;
      let html;
      try {
        if (row.url) {
          html = await fetchHtml(row.url);
          profile = parseProfile(html, row.name);
        }
      } catch (error) {
        report.profileFailures.push({ id, source: row.url, reason: error.message });
      }
      const fields = profileFields(row, profile);
      if (!profile && existing?.directions.length) {
        fields.directions = existing.directions;
        if (existing.directionSource) fields.directionSource = existing.directionSource;
      }
      const supplement = supplements[id];
      if (supplement && (!row.url || !fields.directions.length)) {
        try {
          const $ = parseHtml(supplement.url === row.url ? html : await fetchHtml(supplement.url));
          $("script, style, noscript").remove();
          const title = $("title").text().trim();
          if (!title.startsWith(row.name + "-") && !title.includes("主页平台系统 " + row.name + "--")) throw new Error("Supplement name mismatch");
          const body = $("body").text().replace(/\s+/gu, "");
          if (!supplement.terms.every(term => body.includes(term))) throw new Error("Reviewed direction missing from source");
          fields.directions = supplement.terms;
          fields.directionSource = supplement.url;
          if (!row.url) {
            fields.alternateProfile = supplement.url;
            profile = { works: [] };
          }
        } catch (error) {
          report.profileFailures.push({ id, source: supplement.url, reason: error.message });
        }
      }
      if (profile) {
        if (profile.works.length) works[id] = { date, url: row.url, items: profile.works };
      } else if (previousWorks[id] && previousWorks[id].url === row.url) {
        works[id] = previousWorks[id];
      }
      byName[id] = { name: row.name, school: key, url: row.url, ...fields,
        listedOn: date, ...(profile ? { checkedOn: date } : existing?.checkedOn ? { checkedOn: existing.checkedOn } : {}),
        profileStatus: profile ? "verified" : row.url ? "unavailable" : "not-linked" };
    });
    const verified = Object.values(byName).filter(item => item.profileStatus === "verified").length;
    if (verified < rows.length * 0.8) throw new Error("Too many profile failures for " + key + ": " + verified + "/" + rows.length);
    report.counts[key] = { listed: rows.length, verified };
    Object.assign(teachers, byName);
    console.log(key + ": " + verified + "/" + rows.length + " profile names verified");
  }

  const clean = value => String(value ?? "").replace(/\s+/gu, " ").trim();
  const compact = value => clean(value).replace(/\s/gu, "");
  function parseAdmissionList(html, kind, source) {
    const $ = parseHtml(html);
    const year = Number($("title").text().match(/(20\d{2})\s*年/u)?.[1]);
    const rows = $(".v_news_content tr").toArray().map(row => $(row).find("td").toArray().map(cell => {
      if (kind === "direct") return clean($(cell).text());
      const content = $(cell).clone();
      content.find("br").replaceWith("、");
      content.find("p").each((_, paragraph) => $(paragraph).append("、"));
      return clean(content.text()).replace(/、+$/u, "");
    }));
    if (!year || rows.length < 5 || !rows.some(row => row.some(cell => /导师姓名|^姓名$/u.test(cell)))) throw new Error("Admission list format changed: " + source);
    const byName = new Map();
    for (const [id, entry] of Object.entries(teachers)) {
      const matches = byName.get(entry.name) ?? [];
      matches.push(id);
      byName.set(entry.name, matches);
    }
    const ids = new Set();
    const unresolved = new Set();
    for (const row of rows) {
      if (kind === "direct") {
        if (!/^\d+$/u.test(row[0]) || row.length < 4) continue;
        const name = compact(row[1]);
        const school = Object.keys(schoolsByKey).find(key => row[2] === schoolsByKey[key].name);
        if (!name || !school) continue;
        const id = school + "-" + name;
        if (teachers[id] && (!teachers[id].email || teachers[id].email.toLowerCase() === row[3].toLowerCase())) {
          ids.add(id);
          if (!teachers[id].email && /^[\w.+-]+@buaa\.edu\.cn$/iu.test(row[3])) {
            teachers[id].email = row[3];
            teachers[id].emailSource = source;
          }
        }
        else unresolved.add(name);
      } else {
        const code = row.findIndex(cell => /^\d{6}(?:[、,，]\s*\d{6})*$/u.test(cell));
        if (code < 0 || !row[code + 1]) continue;
        for (const name of row[code + 1].replace(/[（(][^）)]*[）)]/gu, "").split(/[、，,；;]/u).map(compact).filter(Boolean)) {
          const matches = byName.get(name);
          if (matches?.length === 1) ids.add(matches[0]); else unresolved.add(name);
        }
      }
    }
    if (ids.size < 10) throw new Error("Too few unambiguous admissions matches: " + source);
    report.unresolvedAdmissions.push({ kind, source, names: [...unresolved].sort() });
    return { year, source, checkedOn: date, label: year + (kind === "direct" ? "推免直博名单线索" : "博士资格名单线索"), ids: [...ids].sort() };
  }
  const admissions = [];
  for (const kind of ["doctoral", "direct"]) {
    const source = admissionsSources[kind];
    try {
      admissions.push(parseAdmissionList(await fetchHtml(source), kind, source));
    } catch (error) {
      console.warn(error.message);
      const old = previous.admissions.find(entry => entry.source === source);
      if (!old) throw error;
      admissions.push({ ...old, ids: old.ids.filter(id => teachers[id]) });
      report.unresolvedAdmissions.push({ kind, source, error: error.message });
    }
  }
  const sortObject = object => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b, "zh-Hans-CN")));
  const payload = { date, teachers: sortObject(teachers), admissions };
  const academic = sortObject(works);
  report.missingEmail = Object.keys(teachers).filter(id => !teachers[id].email).sort();
  report.missingDirections = Object.keys(teachers).filter(id => !teachers[id].directions.length).sort();
  report.missingWorks = Object.keys(teachers).filter(id => !works[id]).sort();
  report.coverage = validateOfficialData(payload, academic);
  report.changes = describeChanges(previous, payload, previousWorks, academic);
  report.admissions = admissions.map(({ label, ids }) => ({ label, matches: ids.length }));
  if (Object.keys(previous.teachers).length) {
    assertCoverage(validateOfficialData(previous, previousWorks), report.coverage, previous.admissions, admissions);
  }
  if (report.profileFailures.length || report.unresolvedAdmissions.some(item => item.error)) {
    throw new Error("One or more official pages could not be verified; retained the published snapshot");
  }
  if (!process.argv.includes("--check") && (report.changes.changed || process.argv.includes("--record-check"))) {
    const entries = [[directoryPath, payload], [worksPath, academic]];
    for (const [path, content] of entries) {
      await writeFile(fileURLToPath(path) + ".tmp", JSON.stringify(content, null, 2) + "\n", "utf8");
    }
    for (const [path] of entries) await rename(fileURLToPath(path) + ".tmp", path);
  }
}

try {
  await refresh();
} catch (error) {
  report.error = error.message;
  console.error(error);
  process.exitCode = 1;
} finally {
  console.log(JSON.stringify(report, null, 2));
  await mkdir(new URL("../.codex-cache/", import.meta.url), { recursive: true });
  await writeFile(reportsPath, JSON.stringify(report, null, 2) + "\n", "utf8");
}
