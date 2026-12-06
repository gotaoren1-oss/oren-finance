// לוח מסחר: חישוב לפי כללים (calendar.js) + אימות מול דף החגים הרשמי של Nasdaq בכל הרצה.
// הלוח של Nasdaq גובר על החישוב כשהוא נקרא בהצלחה ושונה. אם הקריאה נכשלת, נשאר החישוב והסטטוס "לא אומת".
import { createRequire } from 'module';
const MKT = createRequire(import.meta.url)('./calendar.js');
const MON = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
const p2 = n => String(n).padStart(2, '0');
export function parseNasdaq(html) {
  const t = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const out = {}, re = new RegExp(`(${Object.keys(MON).join('|')})\\s+(\\d{1,2})\\s*(Closed|\\d{1,2}:\\d{2}\\s*[ap]\\.?m\\.?)`, 'gi');
  let m;
  while ((m = re.exec(t))) {
    const before = t.slice(0, m.index), ys = [...before.matchAll(/\b(20\d\d)\b/g)];
    if (!ys.length) continue;
    const y = +ys[ys.length - 1][1], r = (out[y] ||= { holidays: [], early: [] }), ds = `${y}-${p2(MON[m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()])}-${p2(+m[2])}`;
    (/closed/i.test(m[3]) ? r.holidays : r.early).push(ds);
  }
  return out;
}
export async function buildCalendar(get, now = new Date()) {
  const y = now.getUTCFullYear(), base = MKT.build(y, y + 1), cal = { holidays: base.holidays, early: base.early, verified: null, note: 'חישוב לפי כללי NYSE/Nasdaq' };
  try {
    const html = await get('https://www.nasdaq.com/market-activity/stock-market-holiday-schedule');
    const P = html ? parseNasdaq(html) : {};
    for (const yr of [y, y + 1]) {
      const r = P[yr];
      if (!r || r.holidays.length < 8) continue;               // לא מקבלים פירוק חלקי
      const mine = MKT.build(yr, yr), a = JSON.stringify([...new Set(r.holidays)].sort()), b = JSON.stringify(mine.holidays);
      const ea = JSON.stringify([...new Set(r.early)].sort()), eb = JSON.stringify(mine.early);
      if (a !== b || ea !== eb) {
        cal.holidays = cal.holidays.filter(d => !d.startsWith(yr + '-')).concat(r.holidays).sort();
        cal.early = cal.early.filter(d => !d.startsWith(yr + '-')).concat(r.early).sort();
        cal.note = `הלוח של ${yr} נלקח מ-Nasdaq (שונה מהחישוב)`;
      } else if (yr === y) cal.note = 'אומת מול Nasdaq';
      if (yr === y) cal.verified = now.toISOString();
    }
  } catch { /* נשאר החישוב */ }
  return cal;
}
