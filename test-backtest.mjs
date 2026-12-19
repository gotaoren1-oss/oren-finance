import { simulateBacktest } from './backtest.mjs';
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL:', name); } };

// בונה סדרת נרות סינתטית: n ימים, מתחיל ב-start, משנה לפי פונקציית step(i)
function mkBars(n, start, stepFn, startDate = '2015-01-01') {
  const out = []; let c = start; const d0 = new Date(startDate);
  for (let i = 0; i < n; i++) {
    c = Math.max(1, c + stepFn(i, c));
    const d = new Date(d0); d.setDate(d0.getDate() + i);
    const h = c * 1.003, l = c * 0.997;
    out.push({ d: d.toISOString().slice(0, 10), h, l, c, v: 1000000 });
  }
  return out;
}
// SPY: עלייה מתונה ויציבה לאורך כל התקופה (בלי תנודתיות קיצונית) - בנצ׳מרק "שקט"
const SPY_LEN = 500;
const spy = mkBars(SPY_LEN, 300, () => 0.15);

// --- תרחיש 1: מניה חלשה לאורך זמן, ואז עלייה חדה וברורה (אמורה להיפתח עסקה) ---
{
  const weak = mkBars(260, 100, (i) => -0.05); // יורדת לאט 260 ימים - ברור 'red'
  const rally = mkBars(SPY_LEN - 260, weak.at(-1).c, () => 0.8, weak.at(-1).d); // עלייה חדה וארוכה אחרי זה
  rally.shift(); // למנוע כפילות תאריך
  const A = [...weak, ...rally];
  const r = simulateBacktest({ SPY: spy, A }, { minHistory: 220 });
  ok('trade opened on strong rally', r.trades.length >= 1);
  if (r.trades.length) {
    const t = r.trades[0];
    ok('pnl matches entry/exit formula', Math.abs(t.pnl - (t.exit / t.entry - 1) * 100) < 0.01);
    ok('exit reason is valid', ['stop', 'target', 'trend-break', 'max-days'].includes(t.why));
    ok('days held is positive', t.days > 0);
    ok('ticker is A', t.ticker === 'A');
  }
}

// --- תרחיש 2: מניה שנשארת חלשה לאורך כל התקופה - לעולם לא אמורה להיפתח עסקה ---
{
  const alwaysWeak = mkBars(SPY_LEN, 100, () => -0.02);
  const r = simulateBacktest({ SPY: spy, B: alwaysWeak }, { minHistory: 220 });
  ok('no trade opened on permanently weak stock', r.trades.length === 0);
}

// --- תרחיש 3: מניה עולה אבל קורסת מייד אחרי הכניסה - אמור לצאת ב-stop ---
{
  const weak = mkBars(260, 100, () => -0.05);
  const rally = mkBars(40, weak.at(-1).c, () => 1.2, weak.at(-1).d); rally.shift();
  const crash = mkBars(SPY_LEN - 260 - 40 + 1, rally.at(-1).c, () => -6, rally.at(-1).d); crash.shift();
  const C = [...weak, ...rally, ...crash];
  const r = simulateBacktest({ SPY: spy, C }, { minHistory: 220 });
  ok('crash scenario produces at least one losing trade', r.trades.some(t => t.pnl < 0));
}

// --- בדיקת summarize(): סטטיסטיקות הגיוניות ---
{
  const weak = mkBars(260, 100, () => -0.05);
  const rally = mkBars(SPY_LEN - 260, weak.at(-1).c, () => 0.8, weak.at(-1).d); rally.shift();
  const A = [...weak, ...rally];
  const r = simulateBacktest({ SPY: spy, A }, { minHistory: 220 });
  if (r.trades.length) {
    ok('stats.n matches trades length', r.stats.n === r.trades.length);
    ok('winRate between 0 and 100', r.stats.winRate >= 0 && r.stats.winRate <= 100);
    ok('curve starts at 100', r.stats.curve[0] === 100);
    ok('maxDrawdownPct non-negative', r.stats.maxDrawdownPct >= 0);
  }
}

// --- קצה: אין מספיק נתוני בנצ'מרק ---
{
  const r = simulateBacktest({ SPY: spy.slice(0, 50), A: spy.slice(0, 50) }, { minHistory: 220 });
  ok('insufficient benchmark history returns error', !!r.error && r.trades.length === 0);
}

console.log(`\n${pass} עברו, ${fail} נכשלו`);
process.exit(fail ? 1 : 0);
