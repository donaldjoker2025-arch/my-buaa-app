import { BMETI_QUESTIONS, BMETI_ARCHETYPES, getBMETIArchetype, TAG_CLUSTERS } from "../bmetiConfig.js";

export function restoreAnswers(saved) {
  const answers = {};
  for (const { id, options } of BMETI_QUESTIONS) {
    if (!options.some(option => option.id === saved?.[id])) break;
    answers[id] = saved[id];
  }
  return answers;
}

const levels = [
  ["SSR 双方向匹配", "#936008"], ["SR 主方向匹配", "#7741ac"],
  ["S 次方向匹配", "#255cc1"], ["A 拓展阅读", "#52647b"],
];

export function matchMentors(answers, supervisors) {
  const scores = Object.fromEntries(Object.keys(TAG_CLUSTERS).map(tag => [tag, 0]));
  for (const question of BMETI_QUESTIONS) {
    const option = question.options.find(({ id }) => id === answers[question.id]);
    if (!option) return null;
    for (const [tag, points] of Object.entries(option.points)) scores[tag] += points;
  }
  const [top1, top2] = Object.keys(scores).sort((a, b) => scores[b] - scores[a]);
  const profile = getBMETIArchetype(top1, top2);
  const archInfo = BMETI_ARCHETYPES[profile.class] ?? BMETI_ARCHETYPES["生医工全栈海王"];
  const ranked = supervisors.map(item => {
    const hits = [top1, top2].map(topic => item.topicTags.filter(tag =>
      TAG_CLUSTERS[topic].some(keyword => tag.toLowerCase().includes(keyword.toLowerCase()))));
    const rank = (hits[0].length ? 0 : 2) + (hits[1].length ? 0 : 1);
    const matchedTags = [...new Set(hits.flat())];
    return { item, rank, matchedTags };
  }).sort((a, b) => a.rank - b.rank || b.matchedTags.length - a.matchedTags.length);
  const seen = new Set();
  const mentors = [];
  for (const { item, rank, matchedTags } of ranked) {
    if (seen.has(item.name)) continue;
    const [badgeText, badgeColor] = levels[rank];
    mentors.push({ ...item, matchedTags, badgeText, badgeColor });
    seen.add(item.name);
    if (mentors.length === 6) break;
  }
  return { top1, top2, profile, archInfo, mentors };
}
