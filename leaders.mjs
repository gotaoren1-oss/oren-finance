// Oren Finance · סורק "מובילים" (Trend Template, בסגנון Minervini/O'Neil - שיטה פומבית וידועה, לא תחזית)
// 7 קריטריונים טכניים קבועים + דירוג חוזק יחסי (RS) באחוזון מול שאר היקום הנסרק. אין כאן בקשת רשת נוספת - חישוב טהור על B/S שכבר נשלפו.
// "מוביל" = עומד ברוב הקריטריונים וגם ב-RS גבוה (אחוזון 70+). זו עדיין לא המלצת קנייה - רק סינון לפי כללים.

const ema = (a, n) => { const k = 2 / (n + 1); let e = a[0]; return a.map(x => (e = x * k + e * (1 - k))); };

// דירוג אחוזון (0-99, כמו IBD RS Rating) של כל סימול לפי תשואת 63 יום (ret63) מול שאר היקום הנסרק
export function rsPercentile(bySymbolRet) {
  const entries = Object.entries(bySymbolRet).filter(([, r]) => r != null);
  const sorted = [...entries].sort((a, b) => a[1] - b[1]);
  const n = sorted.length, rank = {};
  sorted.forEach(([sym], i) => { rank[sym] = n > 1 ? Math.round(i / (n - 1) * 99) : 50; });
  return rank;
}

// 7 קריטריוני Trend Template על נר יומי בודד + ה-EMA-ים שכבר חושבו ב-signal (e50/e150/e200/price)
export function leaderChecks(bars, signal) {
  const n = bars?.length; if (!n || n < 252 || !signal || signal.e50 == null || signal.e150 == null || signal.e200 == null) return null;
  const c = bars.map(b => b.c), price = c[n - 1];
  const win = bars.slice(-252), hi52 = Math.max(...win.map(b => b.h)), lo52 = Math.min(...win.map(b => b.l));
  const e200series = ema(c, 200), e200Now = e200series[n - 1], e200Month = e200series[Math.max(0, n - 22)];
  const checks = {
    above150and200: price > signal.e150 && price > signal.e200,
    ma150above200: signal.e150 > signal.e200,
    trend200Up: e200Now > e200Month,
    ma50aboveBoth: signal.e50 > signal.e150 && signal.e50 > signal.e200,
    priceAbove50: price > signal.e50,
    aboveLow30: lo52 > 0 && price >= lo52 * 1.3,
    withinHigh25: hi52 > 0 && price >= hi52 * 0.75,
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score, max: Object.keys(checks).length, hi52: +hi52.toFixed(2), lo52: +lo52.toFixed(2), price };
}

// סריקה מלאה: B=מפת סימול←נרות, S=מפת סימול←ניתוח (עם e50/e150/e200/ret63). excludeKeys = ETF/מדדים/קריפטו שלא רוצים לסרוק כ"מניה מובילה"
export function scanLeaders(B, S, { excludeKeys = new Set(), minScore = 6, minRS = 70 } = {}) {
  const rets = {}; for (const [sym, sig] of Object.entries(S)) if (!excludeKeys.has(sym)) rets[sym] = sig?.ret63 ?? null;
  const rsRank = rsPercentile(rets);
  const out = {};
  for (const [sym, bars] of Object.entries(B)) {
    if (excludeKeys.has(sym)) continue;
    const sig = S[sym]; if (!sig) continue;
    const lc = leaderChecks(bars, sig); if (!lc) continue;
    const rs = rsRank[sym] ?? null;
    out[sym] = { ...lc, rs, isLeader: lc.score >= minScore && rs != null && rs >= minRS };
  }
  return out;
}
