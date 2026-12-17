// לוח אירועי מאקרו אמריקאי: דוחות BLS (CPI, תעסוקה, PPI ועוד) מקובץ הלוח הרשמי + החלטות הריבית של הפד.
// כלל ברזל: אם הקריאה נכשלת או שהפירוק מוצא פחות מדי אירועים, נשאר הלוח הקודם כמות שהוא. לא ממציאים תאריכים.
const NAMES = [
  [/consumer price index/i, 'CPI · אינפלציה', 3],
  [/employment situation/i, 'דוח תעסוקה (NFP)', 3],
  [/producer price index/i, 'PPI · מחירי יצרנים', 2],
  [/job openings and labor turnover/i, 'JOLTS · משרות פנויות', 1],
  [/employment cost index/i, 'עלות העסקה (ECI)', 1],
  [/real earnings/i, null, 0]
];
// החלטות הפד (היום השני של כל ישיבה). מקור: הודעת הפד מ-12.11.2026. בישיבת 26-27.10.2027 אין החלטה, היא ישיבת אסטרטגיה.
export const FOMC = ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-11-17'];
export function parseIcs(txt) {
  const out = [], blocks = String(txt || '').replace(/\r/g, '').replace(/\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1);
  for (const b of blocks) {
    const sum = (/^SUMMARY[^:]*:(.*)$/m.exec(b) || [])[1] || '', st = /^DTSTART[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/m.exec(b);
    if (!sum || !st) continue;
    const hit = NAMES.find(([re]) => re.test(sum)); if (!hit || !hit[1]) continue;
    out.push({ date: `${st[1]}-${st[2]}-${st[3]}`, time: st[4] ? `${st[4]}:${st[5]}` : '', name: hit[1], imp: hit[2] });
  }
  return out;
}
const MON = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
// דף "List View" של BLS: "Thursday, November 20, 2025 08:30 AM Employment Situation for September 2025"
export function parseList(html) {
  const t = String(html || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const re = /(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})\s*(?:(\d{1,2}:\d{2}) ([AP])M)?\s*(.*?)(?= (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (?:January|February|March|April|May|June|July|August|September|October|November|December) \d|NOTE:|$)/g, out = [];
  let m;
  while ((m = re.exec(t))) {
    const hit = NAMES.find(([r]) => r.test(m[6])); if (!hit || !hit[1]) continue;
    let hh = m[4] ? +m[4].split(':')[0] % 12 + (m[5] === 'P' ? 12 : 0) : null, tm = m[4] ? String(hh).padStart(2, '0') + ':' + m[4].split(':')[1] : '';
    out.push({ date: `${m[3]}-${String(MON[m[1]]).padStart(2, '0')}-${String(+m[2]).padStart(2, '0')}`, time: tm, name: hit[1], imp: hit[2] });
  }
  return out;
}
export async function buildMacroCal(get, old = [], now = new Date()) {
  const today = now.toISOString().slice(0, 10), keep = ev => ev.date >= today;
  let ev = [];
  try { const t = await get('https://www.bls.gov/schedule/news_release/bls.ics'); ev = t ? parseIcs(t) : []; } catch { }
  if (ev.filter(keep).length < 3) { // גיבוי: דפי "List View" החודשיים של BLS
    for (let k = 0; k < 3; k++) {
      const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1));
      try { const h = await get(`https://www.bls.gov/schedule/${dt.getUTCFullYear()}/${String(dt.getUTCMonth() + 1).padStart(2, '0')}_sched_list.htm`); if (h) ev = ev.concat(parseList(h)); } catch { }
    }
  }
  const bls = ev.filter(keep);
  if (bls.length < 3) { // פירוק כושל: משאירים את הקודם
    const prev = (old || []).filter(e => keep(e) && e.imp !== 3.5);
    return { items: [...prev.filter(e => !FOMC.includes(e.date) || e.name !== 'החלטת ריבית (FOMC)'), ...FOMC.filter(d => d >= today).map(d => ({ date: d, time: '14:00', name: 'החלטת ריבית (FOMC)', imp: 3 }))].sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 60), verified: false };
  }
  const items = [...bls, ...FOMC.filter(d => d >= today).map(d => ({ date: d, time: '14:00', name: 'החלטת ריבית (FOMC)', imp: 3 }))];
  const seen = new Set(), uniq = items.filter(e => { const k = e.date + e.name; return seen.has(k) ? false : (seen.add(k), true) });
  return { items: uniq.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time < b.time ? -1 : 1)).slice(0, 60), verified: true };
}
