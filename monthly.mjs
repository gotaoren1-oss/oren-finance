// Oren Finance · תמיכה/התנגדות ואיתות מילוט על בסיס נרות חודשיים (לא יומי/שבועי - פחות רעש)
// רעיון: סגירה חודשית מתחת ל-SMA 10 חודשים + שפל 3 חודשים + קרבה לתמיכה = איתות זהירות (לא תחזית, רק כלל קבוע)
// זה לא איתות שורט - אנחנו לא עושים שורטים (כלל קבוע של המערכת). זה רק דגל זהירות למי שמחזיק את הנכס, או לשוק הכללי.

export function sma(closes, n) {
  if (closes.length < n) return closes.map(() => null);
  const out = new Array(closes.length).fill(null);
  let s = 0; for (let i = 0; i < closes.length; i++) { s += closes[i]; if (i >= n) s -= closes[i - n]; if (i >= n - 1) out[i] = s / n; }
  return out;
}

// נקודות קיצון מקומיות (swing high/low): שיא/שפל גבוה/נמוך מ-leftBars לפניו ו-rightBars אחריו
export function swingPoints(bars, { leftBars = 2, rightBars = 2 } = {}) {
  const highs = [], lows = [];
  for (let i = leftBars; i < bars.length - rightBars; i++) {
    const win = bars.slice(i - leftBars, i + rightBars + 1);
    if (bars[i].h === Math.max(...win.map(b => b.h))) highs.push({ idx: i, price: bars[i].h, date: bars[i].d });
    if (bars[i].l === Math.min(...win.map(b => b.l))) lows.push({ idx: i, price: bars[i].l, date: bars[i].d });
  }
  return { highs, lows };
}

// מאתר את התמיכה הקרובה ביותר מתחת למחיר ואת ההתנגדות הקרובה ביותר מעליו, מתוך נקודות הקיצון ב-lookback החודשים האחרונים
export function nearestLevels(bars, price, { lookback = 36 } = {}) {
  const win = bars.slice(-lookback);
  const { highs, lows } = swingPoints(win);
  const below = lows.filter(l => l.price < price).sort((a, b) => b.price - a.price)[0] || null;
  const above = highs.filter(h => h.price > price).sort((a, b) => a.price - b.price)[0] || null;
  const support = below ? { ...below, distPct: +((price / below.price - 1) * 100).toFixed(2) } : null;
  const resistance = above ? { ...above, distPct: +((above.price / price - 1) * 100).toFixed(2) } : null;
  return { support, resistance };
}

// איתות מילוט חודשי (לשוק הכללי, SPY/QQQ בעיקר): לא תחזית, שלושה תנאים רשמיים קבועים
export function monthlyEscape(bars, { smaLen = 10, lowLookback = 3, nearPct = 3 } = {}) {
  if (!bars || bars.length < smaLen + 1) return null;
  const closes = bars.map(b => b.c), n = closes.length, last = n - 1;
  const smaArr = sma(closes, smaLen), smaValue = smaArr[last];
  if (smaValue == null) return null;
  const belowSma = closes[last] < smaValue;
  const recentLows = closes.slice(Math.max(0, last - lowLookback + 1), last + 1);
  const threeMoLow = closes[last] <= Math.min(...recentLows);
  const levels = nearestLevels(bars.slice(0, last + 1), closes[last]);
  const nearSupport = !!(levels.support && Math.abs(levels.support.distPct) <= nearPct);
  const escapeScore = [belowSma, threeMoLow, nearSupport].filter(Boolean).length;
  const label = escapeScore >= 2 ? 'אזהרה' : escapeScore === 1 ? 'לבדיקה' : 'תקין';
  return { belowSma, threeMoLow, nearSupport, smaValue: +smaValue.toFixed(2), price: closes[last], levels, escapeScore, label, date: bars[last].d, monthsAvailable: n };
}
