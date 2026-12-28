// Both the site and the scheduled badge use the campus calendar (UTC+8).
export function weekDates(now = new Date()) {
  const local = new Date(now.getTime() + 8 * 3600000);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(local.getTime() - (6 - i) * 86400000);
    return { date: date.toISOString().slice(0, 10), label: "日一二三四五六"[date.getUTCDay()] };
  });
}

export function visitSeries(week, rows) {
  const byDate = new Map(rows.map(row => [row.visit_date, row.visits]));
  return week.map(({ date, label }, i) => ({
    day: i === 6 ? "今日" : "周" + label,
    visits: byDate.get(date) ?? 0,
  }));
}

let recordedDate;
let recording;
export function recordVisit(client, date) {
  if (recordedDate === date) return recording;
  try {
    if (window.sessionStorage.getItem("buaa_visited") === date) return;
  } catch { /* Session storage is optional. */ }
  recordedDate = date;
  recording = (async () => {
    let { error } = await client.rpc("increment_page_visit", { p_date: date }).abortSignal(AbortSignal.timeout(6000));
    if (error?.code === "PGRST202") {
      // Older deployments used this name for the same counter.
      ({ error } = await client.rpc("increment_visit", { visit_date_param: date }).abortSignal(AbortSignal.timeout(6000)));
    }
    if (error) throw error;
    try { window.sessionStorage.setItem("buaa_visited", date); } catch { /* In-memory only. */ }
  })().catch(() => { if (recordedDate === date) recordedDate = undefined; });
  return recording;
}
