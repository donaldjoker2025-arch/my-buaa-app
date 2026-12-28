function normalize(value) {
  return value.normalize("NFKC").toLowerCase().trim();
}

export function createMentorSearch(mentors) {
  const collator = new Intl.Collator("zh-Hans-CN");
  const index = mentors.map(item => ({
    item,
    text: normalize([
      item.name, item.school, item.schoolKey, item.title, ...item.topicTags,
      ...item.directions, ...item.groups, ...item.categories, ...item.tags,
      item.researchSummary, item.profileUrl, item.officialUrl, item.teacherHomeUrl,
      item.email, ...(item.admissions ?? []).map(entry => entry.label),
    ].join(" ")),
  })).sort(({ item: a }, { item: b }) =>
    collator.compare(a.school, b.school) || collator.compare(a.name, b.name));

  return (query, school = "全部", category = "全部") => {
    const terms = normalize(query).split(/\s+/u).filter(Boolean);
    return index.filter(({ item, text }) =>
      (school === "全部" || item.school === school) &&
      (category === "全部" || item.categories.includes(category)) &&
      terms.every(term => text.includes(term)),
    ).map(({ item }) => item);
  };
}
