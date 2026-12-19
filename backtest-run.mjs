// בקטבק היסטורי: טוען נתונים יומיים ארוכי-טווח (יאהו, עד 20 שנה) - נפרד מ-bars() בשימוש היומיומי שמוגבל ל-2 שנה.
import fs from 'fs';
import { simulateBacktest } from './backtest.mjs';

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; OrenFinance/1.0)' };
async function longBars(s, years = 20) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=${years}y&interval=1d`, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('yahoo ' + r.status);
  const j = (await r.json()).chart.result[0], q = j.indicators.quote[0];
  return j.timestamp.map((t, i) => ({ d: new Date(t * 1000).toISOString().slice(0, 10), h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] })).filter(b => b.c != null && b.h != null && b.l != null);
}

// יקום: מניות גדולות ונזילות עם היסטוריה ארוכה (לא תלוי ברשימה החיה הנוכחית - זה בקטבק נפרד, לא ה"בקרה" החיה)
const UNIVERSE = ['AAPL', 'MSFT', 'AMZN', 'GOOGL', 'JPM', 'JNJ', 'HD', 'PG', 'KO', 'WMT', 'XOM', 'UNH', 'V', 'MA', 'DIS'];

export async function runFullBacktest({ years = 20 } = {}) {
  const T0 = Date.now();
  const histBars = {};
  let spy = null;
  try { spy = await longBars('SPY', years); } catch (e) { return { error: 'נכשל לטעון SPY: ' + e.message }; }
  histBars.SPY = spy;
  const ok = [], bad = [];
  for (const s of UNIVERSE) {
    try { const b = await longBars(s, years); if (b.length > 250) { histBars[s] = b; ok.push(s); } else bad.push(s); }
    catch { bad.push(s); }
  }
  const r = simulateBacktest(histBars, { minHistory: 220 });
  return { ...r, universe: { ok, bad, years }, seconds: Math.round((Date.now() - T0) / 1000) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    const r = await runFullBacktest({ years: 20 });
    if (r.error) { console.log('נכשל:', r.error); process.exit(1); }
    console.log(`הורצו ${r.universe.ok.length}/${UNIVERSE.length} מניות, ${r.seconds} שניות`);
    console.log('stats:', JSON.stringify(r.stats));
    console.log('openAtEnd:', r.openAtEnd);
    // שומר מגן: אם רוב היקום נכשל לטעון, נשאר הקובץ הקודם במקום בקטבק חלקי/מוטה
    let old = null; try { old = JSON.parse(fs.readFileSync('backtest.json', 'utf8')); } catch {}
    if (r.universe.ok.length < UNIVERSE.length * 0.6 && old) {
      console.log(`backtest: רק ${r.universe.ok.length}/${UNIVERSE.length} נטענו, נשאר הקובץ הקודם`);
      process.exit(0);
    }
    fs.writeFileSync('backtest.json', JSON.stringify({ trades: r.trades, stats: r.stats, universe: r.universe, openAtEnd: r.openAtEnd, at: new Date().toISOString() }));
  })();
}
