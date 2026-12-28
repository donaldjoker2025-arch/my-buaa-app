import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, RotateCcw } from "lucide-react";
import { BMETI_QUESTIONS } from "./bmetiConfig.js";
import { matchMentors, restoreAnswers } from "./lib/quiz.js";
import { safeReadLocalJson, writeLocalJson } from "./lib/storage.js";

const KEY = "bmeti_answers";

export default function MatchQuiz({ supervisors, onOpenMentor }) {
  const [answers, setAnswers] = useState(() => restoreAnswers(safeReadLocalJson(KEY, {})));
  const [saved, setSaved] = useState(true);
  const heading = useRef(null);
  const count = Object.keys(answers).length;
  const question = BMETI_QUESTIONS[count];
  const result = useMemo(() => matchMentors(answers, supervisors), [answers, supervisors]);

  useEffect(() => {
    if (heading.current && document.activeElement?.closest('.quiz-body')) heading.current.focus({ preventScroll: true });
  }, [count]);

  function save(next) {
    setSaved(writeLocalJson(KEY, next));
    heading.current?.focus({ preventScroll: true });
    setAnswers(next);
  }

  return (
    <section className="content-section quiz-body" aria-labelledby="quiz-title">
      <div className="section-title">
        <h2 id="quiz-title">BMETI 科研兴趣测验</h2>
        <p>用 {BMETI_QUESTIONS.length} 道题探索适合进一步了解的研究方向。结果按公开方向标签匹配，仅供择导参考。</p>
      </div>
      {!saved && <p role="status">进度无法保存到此浏览器，离开本页前请完成测验。</p>}
      <div className="rmti-wizard">
        <div className="quiz-controls">
          <span>{count} / {BMETI_QUESTIONS.length} 题已完成</span>
          {count > 0 && <div className="inline-actions">
            <button type="button" className="link-button" onClick={() => save(Object.fromEntries(Object.entries(answers).slice(0, -1)))}><ChevronLeft size={16} /> 上一题</button>
            <button type="button" className="link-button" onClick={() => save({})}><RotateCcw size={16} /> 重新作答</button>
          </div>}
        </div>
        <progress aria-label="测验进度" max={BMETI_QUESTIONS.length} value={count} />
        <h3 ref={heading} tabIndex={-1} className="rmti-q-title">{question ? "第 " + (count + 1) + " 题 · " + question.text : result?.profile.title}</h3>
        {question ? <div className="rmti-options">
          {question.options.map(option => (
            <button type="button" key={option.id} className="rmti-option-card" onClick={() => save({ ...answers, [question.id]: option.id })}>
              <span className="rmti-opt-letter" aria-hidden="true">{option.id}</span>
              <span className="quiz-option-copy"><strong>{option.text}</strong><span>{option.desc}</span></span>
            </button>
          ))}
        </div> : result && <>
          <p className="quiz-directions">主要兴趣 <strong>{result.top1}</strong> · 次要兴趣 <strong>{result.top2}</strong></p>
          <p>{result.profile.desc}</p>
          <h3>建议了解的导师</h3>
          {result.mentors.length === 0 && <p>当前暂无候选导师。</p>}
          <ul className="quiz-mentor-list">
            {result.mentors.map(item => (
              <li key={item.id}>
                <div><strong>{item.name}</strong> <span>{item.school}</span>
                  <p>{item.matchedTags.slice(0, 4).join("、") || "可浏览公开研究方向"}</p>
                </div>
                <span className="quiz-match-label" style={{ color: item.badgeColor }}>{item.badgeText}</span>
                <button type="button" className="link-button" onClick={() => onOpenMentor(item)}>查看导师资料</button>
              </li>
            ))}
          </ul>
        </>}
      </div>
    </section>
  );
}
