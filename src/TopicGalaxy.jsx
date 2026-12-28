import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import "./TopicGalaxy.css";

function getTopics(mentors) {
  const topics = new Map();
  for (const mentor of mentors) {
    for (const topic of new Set(mentor.topicTags)) {
      if (!topics.has(topic)) topics.set(topic, []);
      topics.get(topic).push(mentor);
    }
  }
  return [...topics].sort(([a, first], [b, second]) => second.length - first.length || a.localeCompare(b, "zh-Hans-CN"));
}

const nodes = Array.from({ length: 10 }, (_, i) => {
  const angle = 2 * Math.PI * i / 10 - Math.PI / 2;
  return { x: 220 + 155 * Math.cos(angle), y: 170 + 120 * Math.sin(angle) };
});

export default function TopicGalaxy({ supervisors, onOpenMentor }) {
  const topics = useMemo(() => getTopics(supervisors), [supervisors]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const heading = useRef(null);
  const input = useRef(null);
  const matching = topics.filter(([topic]) => topic.toLowerCase().includes(query.normalize("NFKC").trim().toLowerCase()));
  const featured = matching.slice(0, 10);
  const mentors = selected ? topics.find(([topic]) => topic === selected)?.[1] : null;

  function select(topic) {
    setSelected(topic);
    heading.current.focus();
  }

  return (
    <section className="content-section galaxy-wrapper" aria-labelledby="galaxy-title">
      <div className="galaxy-intro">
        <h2 id="galaxy-title" tabIndex={-1} ref={heading}>{selected ?? "研究方向星图"}</h2>
        <p>{selected ? mentors?.length + " 位导师有此公开方向标签" : "点选星点或搜索标签，查看同一方向下的导师。星点大小对应导师数量。"}</p>
      </div>
      {selected ? <>
        <button type="button" className="galaxy-button galaxy-back" onClick={() => { setSelected(null); heading.current.focus(); }}><ArrowLeft size={16}/> 返回方向星图</button>
        <ul className="galaxy-mentors">{mentors?.map(item => (
          <li key={item.id}><button type="button" className="galaxy-button" onClick={() => onOpenMentor(item)}>
            <span><strong>{item.name}</strong><small>{item.school} · {item.title}</small></span><ArrowUpRight size={16}/>
          </button></li>
        ))}</ul>
      </> : <div className="galaxy-layout">
        <div className="galaxy-map">
          <svg viewBox="0 0 440 340" focusable="false" aria-hidden="true">
            <ellipse cx="220" cy="170" rx="155" ry="120" />
            <ellipse cx="220" cy="170" rx="98" ry="72" />
            <circle className="galaxy-core" cx="220" cy="170" r="11" />
            {featured.map(([topic, items], i) => <g key={topic}>
              <line x1="220" y1="170" x2={nodes[i].x} y2={nodes[i].y} />
              <circle className="galaxy-halo" cx={nodes[i].x} cy={nodes[i].y} r={13 + Math.sqrt(items.length) * 2.5} />
              <circle className="galaxy-point" cx={nodes[i].x} cy={nodes[i].y} r={4 + Math.sqrt(items.length) * 1.5} />
              <text x={nodes[i].x} y={nodes[i].y + 4}>{i + 1}</text>
            </g>)}
          </svg>
          {featured.map(([topic, items], i) => <button key={topic} type="button" tabIndex={-1} className="galaxy-node" aria-label={topic} title={topic + " · " + items.length + " 位导师"} style={{left: nodes[i].x / 4.4 + "%", top: nodes[i].y / 3.4 + "%"}} onClick={() => select(topic)} />)}
        </div>
        <div className="galaxy-key">
          <label className="galaxy-search">搜索研究方向<input ref={input} type="search" value={query} onChange={event => { setQuery(event.target.value); setShowAll(false); }} placeholder="例如 运动生物力学" /></label>
          <p role="status">{matching.length ? matching.length + " 个方向标签" : "未找到方向，请尝试其他关键词。"}</p>
          <ul className="galaxy-topics">{(showAll ? matching : featured).map(([topic, items], i) => (
            <li key={topic}><button type="button" className="galaxy-button" onClick={() => select(topic)}>
              <span><span className="galaxy-number" aria-hidden="true">{i + 1}</span> {topic}</span><small>{items.length} 位</small>
            </button></li>
          ))}</ul>
          {matching.length > 10 && <button className="galaxy-button" type="button" onClick={() => { if (showAll) input.current.focus(); setShowAll(!showAll); }}>{showAll ? "只显示前 10 个方向" : "查看全部方向"}</button>}
        </div>
      </div>}
    </section>
  );
}
