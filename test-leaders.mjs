// בדיקת יחידה ל-leaders.mjs: נרות סינתטיים (300 ימים), בלי רשת
import { rsPercentile, leaderChecks, scanLeaders } from './leaders.mjs';

let pass = 0, fail = 0;
function check(name, cond) { if (cond) pass++; else { fail++; console.log('❌', name); } }

const ema = (a, n) => { const k = 2 / (n + 1); let e = a[0]; return a.map(x => (e = x * k + e * (1 - k))); };

// בונה 300 נרות עם מחיר שעולה בהדרגה מ-base ל-base*mult (מגמת עלייה חלקה, שולטת על כל הבדיקות)
function mkUptrend(base, mult, len = 300) {
  const out = []; for (let i = 0; i < len; i++) { const c = base * (1 + (mult - 1) * i / (len - 1)); out.push({ d: `d${i}`, c, h: c * 1.01, l: c * 0.99, v: 1000 }); } return out;
}
function mkDowntrend(base, mult, len = 300) {
  const out = []; for (let i = 0; i < len; i++) { const c = base * (1 - (1 - mult) * i / (len - 1)); out.push({ d: `d${i}`, c, h: c * 1.01, l: c * 0.99, v: 1000 }); } return out;
}

// --- rsPercentile: הסימול עם התשואה הגבוהה ביותר מקבל את האחוזון הגבוה ביותר ---
{
  const r = rsPercentile({ A: 0.5, B: 0.1, C: -0.2, D: 0.3 });
  check('הסימול עם התשואה הגבוהה ביותר מקבל אחוזון 99', r.A === 99);
  check('הסימול עם התשואה הנמוכה ביותר מקבל אחוזון 0', r.C === 0);
  check('סימול null מתעלמים ממנו', rsPercentile({ A: 0.5, B: null }).B === undefined);
}

// --- leaderChecks: מגמת עלייה חלקה אמורה לעבור את רוב/כל הקריטריונים ---
{
  const bars = mkUptrend(100, 2.5); // מ-100 ל-250 לאורך 300 ימים - עלייה חדה וחלקה
  const c = bars.map(b => b.c), n = c.length;
  const e50 = ema(c, 50)[n - 1], e150 = ema(c, 150)[n - 1], e200 = ema(c, 200)[n - 1];
  const signal = { e50, e150, e200 };
  const lc = leaderChecks(bars, signal);
  check('לא null כשיש מספיק נתונים', lc !== null);
  check('above150and200 עובר במגמת עלייה', lc.checks.above150and200 === true);
  check('ma150above200 עובר במגמת עלייה', lc.checks.ma150above200 === true);
  check('trend200Up עובר במגמת עלייה', lc.checks.trend200Up === true);
  check('priceAbove50 עובר במגמת עלייה', lc.checks.priceAbove50 === true);
  check('withinHigh25 עובר (המחיר הוא השיא עצמו)', lc.checks.withinHigh25 === true);
  check('score גבוה (6 ומעלה מתוך 7)', lc.score >= 6);
}

// --- leaderChecks: מגמת ירידה חדה אמורה ליפול ברוב הקריטריונים ---
{
  const bars = mkDowntrend(100, 0.4); // מ-100 ל-40 - קריסה
  const c = bars.map(b => b.c), n = c.length;
  const e50 = ema(c, 50)[n - 1], e150 = ema(c, 150)[n - 1], e200 = ema(c, 200)[n - 1];
  const lc = leaderChecks(bars, { e50, e150, e200 });
  check('above150and200 לא עובר במגמת ירידה', lc.checks.above150and200 === false);
  check('aboveLow30 לא עובר (המחיר הוא השפל עצמו)', lc.checks.aboveLow30 === false);
  check('score נמוך', lc.score <= 2);
}

// --- leaderChecks: מחזיר null כשאין מספיק נתונים (פחות מ-252 ימים) ---
{
  check('null כשפחות מ-252 ימים', leaderChecks(mkUptrend(100, 1.5, 100), { e50: 1, e150: 1, e200: 1 }) === null);
  check('null כשחסר e150/e200', leaderChecks(mkUptrend(100, 1.5, 300), { e50: 1 }) === null);
}

// --- scanLeaders: עטיפה מלאה, מזהה מוביל אמיתי לעומת מניה חלשה, ומחריגה ETF ---
{
  const strong = mkUptrend(100, 2.5), weak = mkDowntrend(100, 0.4);
  const B = { AAA: strong, BBB: weak, SPY: mkUptrend(400, 1.3) };
  const mkSig = bars => { const c = bars.map(b => b.c), n = c.length; return { e50: ema(c, 50)[n - 1], e150: ema(c, 150)[n - 1], e200: ema(c, 200)[n - 1], ret63: c[n - 1] / c[n - 64] - 1 }; };
  const S = { AAA: mkSig(strong), BBB: mkSig(weak), SPY: mkSig(B.SPY) };
  const res = scanLeaders(B, S, { excludeKeys: new Set(['SPY']) });
  check('SPY מוחרג מהתוצאה', !('SPY' in res));
  check('AAA (עלייה חדה) מזוהה כמוביל', res.AAA.isLeader === true);
  check('BBB (קריסה) לא מזוהה כמוביל', res.BBB.isLeader === false);
  check('AAA מקבל RS גבוה יותר מ-BBB', res.AAA.rs > res.BBB.rs);
}

console.log(`\n${pass} עברו, ${fail} נכשלו`);
if (fail) process.exit(1);
