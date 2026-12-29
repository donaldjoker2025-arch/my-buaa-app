import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import "./AcademicWorks.css";

const types = { paper: "论文", patent: "专利", book: "著作" };
const pageSize = 24;
const searchText = value => String(value ?? "").normalize("NFKC").toLowerCase();
const doiLink = value => "https://doi.org/" + value.split("/").map(encodeURIComponent).join("/");

export default function AcademicWorks({ mentors, selectedMentor, onOpenMentor }) {
  const [profiles, setProfiles] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mentorId, setMentorId] = useState(selectedMentor);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [year, setYear] = useState("");
  const [school, setSchool] = useState("");
  const [limit, setLimit] = useState(pageSize);

  useEffect(() => {
    const controller = new AbortController();
    fetch(import.meta.env.BASE_URL + "academic-works.json", {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
    }).then(response => {
      if (!response.ok) throw new Error("Unreachable works");
      return response.json().then(data => {
        if (!data || typeof data !== "object" || Array.isArray(data) || !Object.values(data).every(record => record && Array.isArray(record.items))) {
          throw new Error("Invalid works index");
        }
        return data;
      });
    }).then(data => { if (!controller.signal.aborted) setProfiles(data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const entries = useMemo(() => mentors.flatMap(mentor => {
    const profile = profiles?.[mentor.id];
    if (!profile || profile.url !== mentor.officialUrl) return [];
    return profile.items.map((work, index) => ({
      ...work, mentor, profile, id: mentor.id + ":" + index,
      text: searchText([mentor.name, work.citation, work.doi, work.patentId, ...mentor.topicTags].join(" ")),
    }));
  }).sort((a, b) => (b.year ?? 0) - (a.year ?? 0)), [mentors, profiles]);
  const years = useMemo(() => [...new Set(entries.map(work => work.year).filter(Boolean))], [entries]);
  const matches = useMemo(() => {
    const terms = searchText(query).trim().split(/\s+/u).filter(Boolean);
    return entries.filter(work => (!mentorId || mentorId === work.mentor.id) && (!school || school === work.mentor.school)
      && (kind === "all" || kind === work.type) && (!year || Number(year) === work.year) && terms.every(term => work.text.includes(term)));
  }, [entries, mentorId, school, kind, year, query]);
  const currentMentor = mentors.find(item => item.id === mentorId);

  function filter(setter, value) {
    setter(value);
    setLimit(pageSize);
  }

  return <section className="content-section academic-section" aria-labelledby="academic-title">
    <header className="section-title">
      <h2 id="academic-title">沿着成果看研究方向</h2>
      <p>按导师、关键词、类型或年份查找学院个人页列出的论文、专利和著作。每条都能回到原页核对，收录数量不用于导师排名。</p>
    </header>
    <div className="filter-panel academic-filters">
      <label className="field field--search"><span>关键词</span><div className="input-with-icon"><Search aria-hidden="true" />
        <input type="search" value={query} placeholder="姓名、研究主题、DOI 或专利号" onChange={event => filter(setQuery, event.target.value)} /></div></label>
      <div className="academic-selects">
        <label className="field"><span>学院</span><select value={school} onChange={event => filter(setSchool, event.target.value)}>
          <option value="">全部学院</option>{[...new Set(mentors.map(item => item.school))].map(name => <option key={name}>{name}</option>)}
        </select></label>
        <label className="field"><span>成果类型</span><select value={kind} onChange={event => filter(setKind, event.target.value)}>
          <option value="all">全部类型</option>{Object.entries(types).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <label className="field"><span>年份</span><select value={year} onChange={event => filter(setYear, event.target.value)}>
          <option value="">不限年份</option>{years.map(value => <option key={value}>{value}</option>)}
        </select></label>
      </div>
      {currentMentor && <div className="academic-mentor-filter"><strong>{currentMentor.name} · {currentMentor.school}</strong>
        <button className="link-button" type="button" onClick={() => filter(setMentorId, "")}>查看所有导师的成果</button></div>}
    </div>
    {failed ? <div className="mentor-lab-empty"><p role="status">成果索引暂时无法加载。</p><button className="link-button" type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>重新加载</button></div>
      : !profiles ? <p role="status">正在加载学术成果…</p>
        : <><p role="status" className="academic-count">找到 {matches.length} 条公开成果线索{matches.length > limit ? "，已显示 " + limit + " 条" : ""}</p>
          {!matches.length && <div className="mentor-lab-empty"><h3>没有符合条件的线索</h3>
            <p>可以缩短关键词或清除筛选。公开网页未收录的成果仍可通过导师主页核对。</p>
            <button type="button" className="link-button" onClick={() => { setMentorId(""); setQuery(""); setYear(""); setKind("all"); setSchool(""); setLimit(pageSize); }}>清除筛选</button></div>}
          <ul className="academic-list">{matches.slice(0, limit).map(work => <li key={work.id}>
            <div className="academic-meta"><span>{types[work.type]}{work.year ? " · " + work.year : ""}</span><button type="button" onClick={() => onOpenMentor(work.mentor)}>{work.mentor.name} <span>{work.mentor.school}</span></button></div>
            <p className="academic-citation">{work.citation}</p>
            <div className="academic-links">
              <a href={work.profile.url} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" /> 学院个人页 · {work.profile.date}</a>
              {work.doi && <a href={doiLink(work.doi)} target="_blank" rel="noreferrer">DOI 原文</a>}
              {work.patentId && <span>官网列示编号 {work.patentId} · 法律状态请另查</span>}
            </div>
          </li>)}</ul>
          {matches.length > limit && <button type="button" className="link-button academic-more" onClick={() => setLimit(value => value + pageSize)}>再显示 {Math.min(pageSize, matches.length - limit)} 条</button>}
        </>}
  </section>;
}
