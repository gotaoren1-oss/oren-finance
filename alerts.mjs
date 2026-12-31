// מערכת התראות מורחבת: אותם כללים טכניים/פונדמנטליים שכבר קיימים במערכת, מורחבים לכל היקום הנסרק.
// לא תחזית ולא שורט - המערכת לא עושה שורטים (כלל קבוע). זה רק דגל זהירות לפי כללים, שכל משתמש מיישם
// בעצמו מול התיק הפרטי שלו (מחזיק = "למכור", לא מחזיק = "להימנע") - האתר לא יודע מה המשתמש מחזיק.
// פועל אך ורק על נתונים שכבר קיימים בזיכרון (S/monthly/fundamentals/leaders) - אין קריאות רשת חדשות.

const HARD = (t, S, monthly, fundamentals, leaders) => {
  const reasons = [];
  const s = S[t];
  if (s?.status === 'red') reasons.push('מודל טכני (א׳): אדום');
  if (s?.verdict === 'חלש') reasons.push('מודל ב׳ (Oren Finance): חלש');
  if (s?.cross?.state === 'death' && s.cross.daysAgo != null && s.cross.daysAgo <= 15) reasons.push(`חציית מוות טרייה (EMA 50/200, ${s.cross.daysAgo===0?'היום':'לפני '+s.cross.daysAgo+' ימים'})`);
  const alt = fundamentals?.items?.[t]?.altman;
  if (alt?.zone === 'מצוקה') reasons.push(`Altman Z-Score באזור מצוקה (${alt.z})`);
  const ld = leaders?.items?.[t];
  if (ld && ld.max && ld.score <= 1) reasons.push(`נכשל כמעט בכל קריטריוני המגמה (${ld.score}/${ld.max})`);
  return reasons;
};
const SOFT = (t, monthly) => {
  const reasons = [];
  const sup = monthly?.stocks?.[t]?.support;
  if (sup && sup.distPct <= 3) reasons.push(`קרוב מאוד לתמיכה חודשית ($${(+sup.price).toFixed(2)}, ${sup.distPct}% מעליה)`);
  return reasons;
};

// excludeKeys: מדדים/תעודות שלא רלוונטי לסמן אותם "למכור/להימנע" באותו אופן (כגון מדדים כלליים)
export function computeAlerts(S, monthly, fundamentals, leaders, { excludeKeys = new Set() } = {}) {
  const items = {};
  for (const t of Object.keys(S || {})) {
    if (excludeKeys.has(t)) continue;
    const hard = HARD(t, S, monthly, fundamentals, leaders);
    const soft = SOFT(t, monthly);
    if (!hard.length && !soft.length) continue;
    const level = hard.length >= 2 ? 'severe' : hard.length === 1 ? 'warn' : 'watch';
    items[t] = { level, reasons: [...hard, ...soft], hardCount: hard.length };
  }
  // התראה כללית לשוק: מילוט חודשי אצל SPY/QQQ (מהמודול monthly.mjs), תנאי מפעיל נוסף שמחמיר את כל ההתראות האחרות
  const mkt = monthly?.market || {};
  const marketWarn = ['SPY', 'QQQ'].filter(k => mkt[k]?.label === 'אזהרה');
  return { items, marketWarn, n: Object.keys(items).length, at: new Date().toISOString() };
}
