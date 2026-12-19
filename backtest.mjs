// בקטבק היסטורי אמיתי (לא ה"בקרה" החיה, שהיא מעקב-קדימה בזמן אמת על עסקה היפותטית אחת).
// כאן מריצים את אותם כללים בדיוק (analyzeFull מ-engine.mjs: status/verdict/combined, stop=ATR×2, יעד R×הסיכון)
// הליכה יום-אחר-יום על נתונים היסטוריים אמיתיים, לא תחזית ולא סימולציה היפותטית עם ידיעה מוקדמת (no look-ahead):
// בכל יום משתמשים רק בנתונים עד אותו יום (bars.slice(0, i+1)), בדיוק כמו שהיה קורה בזמן אמת.
// כלל קבוע: עסקת מעקב אחת פתוחה בכל רגע נתון על פני כל היקום (כמו control.mjs), long-only, בלי שורטים.
import { analyzeFull, analyze } from './engine.mjs';

export function simulateBacktest(histBars, { R = 2, maxDays = 60, minHistory = 220, benchSym = 'SPY' } = {}) {
  const symbols = Object.keys(histBars).filter(s => s !== benchSym);
  const bench = histBars[benchSym];
  if (!bench || bench.length < minHistory) return { trades: [], stats: null, error: 'אין מספיק נתוני בנצ׳מרק (SPY)' };
  const dateIdx = {}; // symbol -> Map(date -> index בתוך bars של אותו סימול)
  for (const s of [benchSym, ...symbols]) { dateIdx[s] = new Map(); histBars[s].forEach((b, i) => dateIdx[s].set(b.d, i)); }

  let open = null; // {ticker, date, entry, stop, target, days, entryIdxBench}
  const trades = [];
  const benchClose = i => bench[i].c;

  for (let di = minHistory; di < bench.length; di++) {
    const date = bench[di].d;
    if (open) {
      const si = dateIdx[open.ticker].get(date);
      if (si == null) continue; // הסימול לא נסחר ביום הזה (פער נתונים) - לא עושים כלום
      const slice = histBars[open.ticker].slice(0, si + 1), today = slice[slice.length - 1];
      let exit = null;
      if (today.l <= open.stop) exit = { price: open.stop, why: 'stop' };
      else if (today.h >= open.target) exit = { price: open.target, why: 'target' };
      else {
        const a = analyze(slice);
        if (!a.checks.above150) exit = { price: today.c, why: 'trend-break' };
      }
      open.days++;
      if (!exit && open.days >= maxDays) exit = { price: today.c, why: 'max-days' };
      if (exit) {
        const pnl = (exit.price / open.entry - 1) * 100;
        const bi = dateIdx[benchSym].get(date);
        const benchRet = bi != null ? (benchClose(bi) / benchClose(open.entryIdxBench) - 1) * 100 : null;
        trades.push({ ticker: open.ticker, entryDate: open.date, exitDate: date, entry: +open.entry.toFixed(2), exit: +exit.price.toFixed(2), days: open.days, pnl: +pnl.toFixed(2), alpha: benchRet != null ? +(pnl - benchRet).toFixed(2) : null, why: exit.why });
        open = null;
      }
    }
    if (!open) {
      const benchSlice = bench.slice(0, di + 1), benchA = benchSlice.length >= minHistory ? analyzeFull(benchSlice, null) : null;
      const benchRet63 = benchA ? benchA.ret63 : null;
      let best = null;
      for (const s of symbols) {
        const si = dateIdx[s].get(date); if (si == null || si + 1 < minHistory) continue;
        const slice = histBars[s].slice(0, si + 1);
        const a = analyzeFull(slice, benchRet63);
        if (a.status === 'green' && (!best || a.combined > best.a.combined)) best = { s, a };
      }
      if (best) open = { ticker: best.s, date, entry: best.a.price, stop: best.a.stop, target: best.a.price + R * (best.a.price - best.a.stop), days: 0, entryIdxBench: di };
    }
  }
  const stats = summarize(trades);
  return { trades, stats, openAtEnd: open ? open.ticker : null };
}

function summarize(trades) {
  if (!trades.length) return { n: 0 };
  const wins = trades.filter(t => t.pnl > 0).length;
  const avgPnl = trades.reduce((a, t) => a + t.pnl, 0) / trades.length;
  const withAlpha = trades.filter(t => t.alpha != null);
  const avgAlpha = withAlpha.length ? withAlpha.reduce((a, t) => a + t.alpha, 0) / withAlpha.length : null;
  // עקומת הון: מכפילים כל עסקה ברצף (עסקה אחת בכל רגע, בלי מינוף), התחלה מ-100
  let eq = 100, peak = 100, maxDD = 0; const curve = [100];
  for (const t of trades) { eq *= (1 + t.pnl / 100); curve.push(+eq.toFixed(2)); peak = Math.max(peak, eq); maxDD = Math.max(maxDD, (peak - eq) / peak * 100); }
  const years = trades.length ? Math.max(1, (new Date(trades.at(-1).exitDate) - new Date(trades[0].entryDate)) / (365.25 * 864e5)) : 1;
  const cagr = (Math.pow(eq / 100, 1 / years) - 1) * 100;
  return { n: trades.length, wins, winRate: +(wins / trades.length * 100).toFixed(1), avgPnl: +avgPnl.toFixed(2), avgAlpha: avgAlpha != null ? +avgAlpha.toFixed(2) : null, maxDrawdownPct: +maxDD.toFixed(1), finalEquity: +eq.toFixed(1), cagrPct: +cagr.toFixed(1), years: +years.toFixed(1), curve };
}
