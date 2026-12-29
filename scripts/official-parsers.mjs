import { parseHtml } from "./parse-html.mjs";

const text = value => String(value ?? "").replace(/\s+/gu, " ").trim();
const nameOf = value => text(value).replace(/\s/gu, "");
const emailPattern = /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i;

export function sameSiteUrl(url, base) {
  try {
    const target = new URL(url, base);
    if (target.protocol !== "https:" || target.origin !== new URL(base).origin || target.username || target.password) return null;
    return target.href;
  } catch { return null; }
}

export function parseDirectory(html, source) {
  // The directory embeds JSON. Never execute scripts from the page.
  const data = JSON.parse(html.match(/\bvar\s+ret\s*=\s*(\[[\s\S]*?\]);/u)?.[1] ?? "null");
  if (!Array.isArray(data) || data.length === 0) throw new Error("Teacher directory JSON missing or empty");
  const seen = new Set();
  return data.map(row => {
    const name = nameOf(row.showTitle);
    const noProfile = /^javascript:\s*;?$/i.test(row.url ?? "");
    const url = sameSiteUrl(row.url, source);
    if (!/^[\p{Script=Han}·]{2,15}$/u.test(name) || (!noProfile && (!url || !new URL(url).pathname.match(/^\/info\/\d+\/\d+\.htm$/u))) || seen.has(name)) {
      throw new Error("Invalid or duplicate teacher row: " + name);
    }
    seen.add(name);
    const email = text(row.fields?.dzyx ?? row.fields?.yx).split(/[;；]/u).map(text).find(item => emailPattern.test(item));
    return { name, url, title: text(row.fields?.zc), ...(emailPattern.test(email) ? { email } : {}) };
  });
}

const marker = /^\s*(?:[（(]\s*\d+\s*[）)]|\[\s*\d+\s*\]|\d+[.、．]\s*)/u;
const yearOf = value => Number(value.match(/(?:^|[^0-9])((?:19|20)\d{2})(?=[^0-9]|$)/u)?.[1]) || undefined;
const doiOf = value => value.match(/(?:doi\s*:\s*|doi\.org\/)(10\.\d{4,9}\/[-._;()/:a-z0-9]+)/iu)?.[1]?.replace(/[.,;]+$/u, "").toLowerCase();
const patentOf = value => value.match(/(?:\b(?:CN|ZL)\s*\d{12}\.[\dX]|\b\d{12}\.[\dX]\b|\b(?:CN\d{7,12}[A-Z]\d?|US\d{7,11}[A-Z]\d?|WO\d{10}[A-Z]\d?))\b/iu)?.[0]?.replace(/\s/gu, "").toUpperCase();

function sectionKind(value) {
  if (value.length > 80) return undefined;
  const heading = text(value.replace(marker, "")).replace(/[:：]/gu, "").trim();
  if (/^(?:近.{1,6}年)?(?:代表性|主要|部分|近期|发表|精选|学术|期刊|代表)?\s*(?:学术|期刊|发表)?论文(?:\s*[/／]?\s*[a-z .-]+)?$/iu.test(heading)
      || /^(?:selected|representative) publications$/i.test(heading)) return "paper";
  if (/^(?:部分|主要|代表性|国家|授权)?\s*(?:发明|国家发明|授权发明)?专利(?:\s*[/／]?\s*[a-z .-]+)?$/iu.test(heading)
      || /^(?:selected|invention) patents$/i.test(heading)) return "patent";
  if (/^(?:主要|代表性|学术)*\s*(?:著作|论著|教材|专著)(?:\s*[/／]?\s*[a-z .-]+)?$/iu.test(heading)) return "book";
  if (/^(?:主要|代表性|近期|主持|教学)*\s*(?:科研项目|科研课题|获奖情况|荣誉与奖励|学术奖励|软件著作权|工作经历|研究方向|招生信息)/u.test(heading)) return null;
  return undefined;
}

export function parseProfile(html, name) {
  const $ = parseHtml(html);
  const identity = nameOf($("title").text().split(/[-—｜|]/u)[0]);
  if (identity !== name || !/北京航空航天大学|北航/u.test($("title").text())) throw new Error("Profile identity did not match directory");
  const sections = $(".box > h3").toArray();
  if (!sections.length) throw new Error("Missing teacher profile sections");
  const directions = [];
  const works = [];
  const seen = new Set();
  for (const node of sections) {
    const heading = text($(node).text());
    const blocks = $(node).next().find("p, li, h4, h5").toArray().filter(el =>
      !(el.localName === "li" && $(el).find("p,li").length) && !(el.localName === "p" && $(el).find("p").length));
    if (/^(?:主要)?研究(?:方向|领域)$/u.test(heading)) {
      for (const el of blocks) {
        const value = text($(el).text()).replace(marker, "").trim();
        if (/^招生信息/u.test(value)) break;
        if (!/[\p{Script=Han}]/u.test(value) || /欢迎|请联系|招收|招生|电子邮箱/u.test(value)) continue;
        for (const part of value.split(/[；;]/u)) {
          const cleanPart = part.trim().replace(/[。；]+$/u, "");
          const label = cleanPart.length > 90 ? cleanPart.split(/[：:，]/u)[0].trim() : cleanPart;
          if (label.length >= 4 && label.length <= 90 && !directions.includes(label)) directions.push(label);
        }
      }
      continue;
    }
    if (!/科研成果|学术成果|发表论文|代表性论文|专利|著作/u.test(heading)) continue;
    let kind = sectionKind(heading) ?? null;
    for (const el of blocks) {
      const raw = text($(el).text());
      const classification = sectionKind(raw);
      if (classification !== undefined) { kind = classification; continue; }
      if (/^\d+[ .、]+[^a-z]{2,20}$/iu.test(raw)) { kind = null; continue; }
      const citation = raw.replace(marker, "").trim();
      if (citation.length < 18 || citation.length > 550) continue;
      const doi = doiOf(citation) ?? $(el).find('a[href*="doi.org/"]').toArray().map(a => doiOf($(a).attr("href"))).find(Boolean);
      const patentId = patentOf(citation);
      const year = yearOf(citation);
      const type = kind === "book" ? (/出版社|ISBN|出版集团|Press\b/iu.test(citation) ? "book" : null) : patentId && (kind === "patent" || /专利|申请号|Application No/u.test(citation)) ? "patent" : doi ? "paper" : kind;
      if (!type || (type === "patent" && !patentId) || (type !== "patent" && !doi && (!year || (!marker.test(raw) && el.localName !== "li")))) continue;
      const id = doi ?? patentId?.replace(/^(?:CN|ZL)(?=\d{12}\.)/u, "") ?? citation.normalize("NFKC").toLowerCase();
      if (seen.has(id)) continue;
      seen.add(id);
      if (works.filter(work => work.type === type).length >= 8) continue;
      works.push({ type, citation, ...(type === "paper" && doi ? { doi } : {}),
        ...(type === "patent" && patentId ? { patentId } : {}), ...(year ? { year } : {}) });
    }
  }
  return { directions: directions.slice(0, 12), works };
}

export function profileFields(row, profile) {
  const title = row.title.split(/[、/／]/u)[0].trim();
  const tags = [];
  if (/博士生?导师|博导/u.test(row.title)) tags.push("博士生导师");
  if (/硕士生?导师|硕导/u.test(row.title)) tags.push("硕士生导师");
  return { ...(title ? { title } : {}), tags, ...(row.email ? { email: row.email } : {}), directions: profile?.directions ?? [] };
}
