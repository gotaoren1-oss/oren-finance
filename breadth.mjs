// Oren Finance · נפח מסחר ורוחב שוק: RVOL, ימי הפצה (distribution days), יחס נפח עולה/יורד, אחוז מעל EMA150
// חשוב: אין כאן אף בקשת רשת חדשה - הכל חישוב טהור על הנתונים שכבר נשלפים ב-fetch.mjs (B=נרות, S=ניתוח). אפס סיכון קצב/זמינות.
// ימי הפצה: הגדרה קלאסית ומוכרת (O'Neil/IBD) - ירידה של 0.2%+ בנפח גבוה מהיום הקודם. לא תחזית, רק ספירת ימים לפי כלל קבוע.

// RVOL: נפח היום (הנר האחרון) חלקי ממוצע הנפח ב-lookback הימים שלפניו (לא כולל היום)
export function rvol(bars, lookback = 20) {
  const n = bars?.length; if (!n || n < lookback + 2) return null;
  const last = bars[n - 1]; if (last.v == null) return null;
  const win = bars.slice(n - 1 - lookback, n - 1).filter(b => b.v != null);
  if (win.length < Math.max(5, lookback * 0.5)) return null;
  const avg = win.reduce((s, b) => s + b.v, 0) / win.length;
  if (!avg) return null;
  return +(last.v / avg).toFixed(2);
}

// ימי הפצה בחלון האחרון (ברירת מחדל 25 ימי מסחר, כמו IBD): ירידה 0.2%+ בנפח גבוה מהיום הקודם
export function distributionDays(bars, { window = 25, minDownPct = 0.2 } = {}) {
  const n = bars?.length; if (!n || n < window + 1) return { count: 0, days: [] };
  const days = [];
  for (let i = Math.max(1, n - window); i < n; i++) {
    const b = bars[i], p = bars[i - 1]; if (b.v == null || p.v == null || !p.c) continue;
    const chgPct = (b.c / p.c - 1) * 100;
    if (chgPct <= -minDownPct && b.v > p.v) days.push(b.d);
  }
  return { count: days.length, days, window };
}

// יחס נפח עולה/יורד: ביום המסחר האחרון, סכום נפח המניות שעלו חלקי סכום נפח המניות שירדו, על פני יקום נתון (לא "כל השוק" הרשמי - קירוב על היקום שלנו)
export function advanceDeclineVolume(bySymbolBars) {
  let upV = 0, downV = 0, upN = 0, downN = 0;
  for (const bars of Object.values(bySymbolBars)) {
    const n = bars?.length; if (!n || n < 2) continue;
    const last = bars[n - 1], prev = bars[n - 2]; if (last.v == null || !prev.c) continue;
    if (last.c > prev.c) { upV += last.v; upN++; } else if (last.c < prev.c) { downV += last.v; downN++; }
  }
  const ratio = downV > 0 ? +(upV / downV).toFixed(2) : (upV > 0 ? Infinity : null);
  return { upV, downV, upN, downN, ratio };
}

// אחוז מהיקום שמעל EMA150: קירוב לרוחב שוק (לא המדד הרשמי S5FI, אבל מחושב מהנתונים שכבר יש לנו, ללא בקשת רשת נוספת)
export function breadthPct(signals, excludeKeys = new Set()) {
  const entries = Object.entries(signals || {}).filter(([k, v]) => !excludeKeys.has(k) && v?.checks?.above150 != null);
  if (!entries.length) return null;
  const above = entries.filter(([, v]) => v.checks.above150).length;
  return { pct: Math.round(above / entries.length * 100), above, total: entries.length };
}

// עטיפה נוחה: מקבלת B (מפת סימול←נרות) ו-S (מפת סימול←ניתוח), ETF/תבנית להחרגה מרוחב השוק, ורשימת סמלי מדד ראשי לימי הפצה
export function computeBreadth(B, S, { excludeFromBreadth = new Set(), distributionSymbols = ['SPY', 'QQQ'] } = {}) {
  const rvolBySym = {}; for (const [sym, bars] of Object.entries(B)) { const r = rvol(bars); if (r != null) rvolBySym[sym] = r; }
  const distribution = {}; for (const sym of distributionSymbols) if (B[sym]) distribution[sym] = distributionDays(B[sym]);
  const advDecl = advanceDeclineVolume(Object.fromEntries(Object.entries(B).filter(([k]) => !excludeFromBreadth.has(k))));
  const breadth = breadthPct(S, excludeFromBreadth);
  return { rvol: rvolBySym, distribution, advDecl, breadth, at: new Date().toISOString() };
}
