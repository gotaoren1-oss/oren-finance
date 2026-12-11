// מד סיכון למשבר כלכלי: שבעה מדדים מוכרים, כל אחד עם סף קבוע. אין מודל וניחוש. המד מראה כמה מדדים דולקים, לא מנבא מתי.
// מקור: FRED (CSV ציבורי). מדד שלא נטען פשוט לא נספר, והציון מחושב על המדדים הזמינים בלבד.
export const IDS = { c3m: 'T10Y3M', c2y: 'T10Y2Y', un: 'UNRATE', hy: 'BAMLH0A0HYM2', nf: 'NFCI', cl: 'ICSA', vx: 'VIXCLS', sp: 'SP500', rec: 'USREC' };
export const LEVELS = [
  { id: 'calm', min: 0, label: 'רגוע', color: '#35d08a', say: 'רוב המדדים שקטים. אין כרגע אות מצטבר למשבר.' },
  { id: 'watch', min: 20, label: 'זהירות', color: '#e3b341', say: 'מדד אחד או שניים מתחילים להזהיר. זה קורה גם בלי משבר, ושווה לעקוב.' },
  { id: 'risk', min: 40, label: 'סיכון גבוה', color: '#ff9a3c', say: 'כמה מדדים מזהירים בו זמנית. בעבר זה מצב שקדם לפעמים לירידות חדות ולמיתון.' },
  { id: 'alert', min: 60, label: 'אזהרה', color: '#ff5a4d', say: 'רוב המדדים דולקים, כמו לפני או במהלך משברים קודמים. מתאים לבחון את רמת הסיכון בתיק.' }
];
const lvl = s => [...LEVELS].reverse().find(l => s >= l.min);
const dayMs = 864e5, T = d => Date.parse(d + 'T00:00:00Z');
const upto = (a, asof) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m].d <= asof) lo = m + 1; else hi = m; } return a.slice(0, lo); };
const since = (a, days, asof) => a.filter(x => T(x.d) >= T(asof) - days * dayMs);
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
// כל מדד מחזיר {st: 0|1|2|null, v, u, note} כשהנתונים עד תאריך asof
export const IND = {
  curve(S, asof) { const a = upto(S.c3m?.length ? S.c3m : (S.c2y || []), asof); if (a.length < 50) return null; const cur = a.at(-1).v, mn = Math.min(...since(a, 365, asof).map(x => x.v));
    return { st: cur < 0 ? 2 : (mn < 0 || cur < 0.25) ? 1 : 0, v: cur, u: ' נק׳', d: a.at(-1).d, note: cur < 0 ? 'העקום הפוך: הריבית הקצרה גבוהה מהארוכה' : mn < 0 ? 'העקום היה הפוך בשנה האחרונה' : 'העקום תקין' } },
  sahm(S, asof) { const a = upto(S.un || [], asof); if (a.length < 16) return null; const m3 = i => mean(a.slice(i - 2, i + 1).map(x => x.v)), n = a.length - 1, cur = m3(n); let mn = Infinity; for (let i = n - 12; i < n; i++) if (i >= 2) mn = Math.min(mn, m3(i)); const v = cur - mn;
    return { st: v >= .5 ? 2 : v >= .3 ? 1 : 0, v, u: ' נק׳', d: a.at(-1).d, note: v >= .5 ? 'אבטלה עלתה חדות: כלל סאהם הופעל' : v >= .3 ? 'האבטלה מתחילה לעלות' : 'האבטלה יציבה' } },
  credit(S, asof) { const a = upto(S.hy || [], asof); if (!a.length) return null; const v = a.at(-1).v; return { st: v >= 7 ? 2 : v >= 5 ? 1 : 0, v, u: '%', d: a.at(-1).d, note: v >= 7 ? 'חששות אשראי חריפים באג"ח הסיכון' : v >= 5 ? 'מרווחי אשראי מתרחבים' : 'מרווחי אשראי רגועים' } },
  fin(S, asof) { const a = upto(S.nf || [], asof); if (!a.length) return null; const v = a.at(-1).v; return { st: v >= 0 ? 2 : v >= -.3 ? 1 : 0, v, u: '', d: a.at(-1).d, note: v >= 0 ? 'תנאי המימון הדוקים מהרגיל' : v >= -.3 ? 'תנאי המימון מתהדקים' : 'תנאי המימון קלים' } },
  vix(S, asof, live) { let v = live, d = asof; if (v == null) { const a = upto(S.vx || [], asof); if (!a.length) return null; v = a.at(-1).v; d = a.at(-1).d } return { st: v >= 30 ? 2 : v >= 22 ? 1 : 0, v, u: '', d, note: v >= 30 ? 'פחד גבוה בשוק' : v >= 22 ? 'תנודתיות מוגברת' : 'תנודתיות רגילה' } },
  stocks(S, asof) { const a = upto(S.sp || [], asof); if (a.length < 210) return null; const cur = a.at(-1).v, hi = Math.max(...a.slice(-756).map(x => x.v)), dd = (cur / hi - 1) * 100, ma = mean(a.slice(-200).map(x => x.v));
    return { st: dd <= -20 ? 2 : (dd <= -10 || cur < ma) ? 1 : 0, v: dd, u: '%', d: a.at(-1).d, note: dd <= -20 ? 'שוק דובי: ירידה של 20% ויותר מהשיא' : cur < ma ? 'S&P 500 מתחת לממוצע 200 יום' : 'S&P 500 קרוב לשיא ומעל הממוצע' } },
  claims(S, asof) { const a = upto(S.cl || [], asof); if (a.length < 60) return null; const av = i => mean(a.slice(i - 3, i + 1).map(x => x.v)), n = a.length - 1; let mn = Infinity; for (let i = Math.max(3, n - 52); i <= n; i++) mn = Math.min(mn, av(i)); const v = (av(n) / mn - 1) * 100;
    return { st: v >= 40 ? 2 : v >= 25 ? 1 : 0, v, u: '%', d: a.at(-1).d, note: v >= 40 ? 'תביעות האבטלה זינקו' : v >= 25 ? 'תביעות האבטלה עולות' : 'תביעות האבטלה יציבות' } }
};
export const NAMES = { curve: ['עקום תשואות', 'הפרש התשואה בין אג"ח ל-10 שנים ל-3 חודשים. היפוך קדם לרוב המיתונות בארה"ב, חצי שנה עד שנתיים לפניהם.'], sahm: ['כלל סאהם (אבטלה)', 'עלייה של 0.5 נקודות באבטלה מהמינימום של השנה האחרונה. מזהה מיתון שכבר התחיל.'], credit: ['מרווחי אשראי', 'הפער בין תשואת אג"ח סיכון גבוה לאג"ח ממשלתי. מתרחב כשיש חשש לפשיטות רגל.'], fin: ['תנאים פיננסיים', 'מדד שיקגו (NFCI): כמה קל לקבל מימון. מעל אפס פירושו הדוק מהרגיל.'], vix: ['VIX (פחד)', 'תנודתיות צפויה ב-S&P 500. מזנק בזמן הלם בשוק.'], stocks: ['שוק המניות', 'ירידה מהשיא ומיקום מול ממוצע 200 יום.'], claims: ['תביעות אבטלה', 'ממוצע 4 שבועות של דורשי אבטלה חדשים לעומת המינימום של השנה.'] };
export function compute(S, asof, liveVix) {
  const items = Object.keys(IND).map(id => { const r = id === 'vix' ? IND.vix(S, asof, liveVix) : IND[id](S, asof); return r && { id, name: NAMES[id][0], what: NAMES[id][1], ...r } }).filter(Boolean);
  if (items.length < 4) return null;
  const score = Math.round(items.reduce((s, x) => s + x.st, 0) / (2 * items.length) * 100), L = lvl(score);
  return { asof, score, level: L.id, label: L.label, color: L.color, say: L.say, n: items.length, on: items.filter(x => x.st === 2).length, warn: items.filter(x => x.st === 1).length, items };
}
export function history(S, from = '2005-01-01', now = new Date()) {
  const out = [], y0 = +from.slice(0, 4);
  for (let y = y0; y <= now.getUTCFullYear(); y++) for (let m = 1; m <= 12; m++) { const d = `${y}-${String(m).padStart(2, '0')}-28`; if (T(d) > +now) break;
    const items = Object.keys(IND).filter(i => i !== 'vix').map(id => IND[id](S, d)).concat([IND.vix(S, d, null)]).filter(Boolean); if (items.length < 4) continue; out.push([d.slice(0, 7), Math.round(items.reduce((s, x) => s + x.st, 0) / (2 * items.length) * 100)]) }
  return out;
}
export function recessions(rec) { const out = []; let s = null; for (const r of rec || []) { if (r.v === 1 && !s) s = r.d; if (r.v === 0 && s) { out.push([s.slice(0, 7), r.d.slice(0, 7)]); s = null } } if (s) out.push([s.slice(0, 7), null]); return out }
export async function collectCrisis(getText, liveVix, now = new Date()) {
  const S = {}, ok = [], bad = [];
  await Promise.all(Object.entries(IDS).map(async ([k, id]) => { try { const t = await getText(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${k === 'sp' ? now.getUTCFullYear() - 10 : '1999'}-01-01`);
    S[k] = t.trim().split('\n').slice(1).map(l => l.split(',')).filter(r => r[1] && r[1] !== '.' && !isNaN(+r[1])).map(r => ({ d: r[0], v: +r[1] })); (S[k].length ? ok : bad).push(id) } catch { bad.push(id) } }));
  const asof = now.toISOString().slice(0, 10), cur = compute(S, asof, liveVix);
  if (!cur) return { error: true, ok, bad };
  return { ...cur, history: history(S, '2005-01-01', now), rec: recessions(S.rec), ok, bad };
}
