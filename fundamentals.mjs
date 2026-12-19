// Oren Finance · ניתוח דוחות כספיים (SEC XBRL, ציבורי וחינמי, ללא מפתח)
// כל חישוב הוא נוסחה פומבית וידועה (Piotroski / Altman / Novy-Marx), לא מודל. מדד שחסר לו נתון פשוט לא נספר, והציון מחושב על הזמינים בלבד.
// מקור: data.sec.gov/api/xbrl (company facts), www.sec.gov/files/company_tickers.json (מיפוי טיקר ← CIK). עדכון רבעוני בקצב הדיווחים (10-K/10-Q).

const pad10 = n => String(n).padStart(10, '0');
const UA = email => ({ 'User-Agent': `OrenFinance fundamentals (${email})` });

// ---- מיפוי טיקר → CIK, פעם אחת, עם מטמון שמוזרק מבחוץ (old.fundamentals?.cikMap) ----
export async function loadCikMap(jget, email, cached) {
  if (cached && Object.keys(cached).length > 1000) return cached; // מטמון קיים ותקין: אין צורך למשוך 800KB שוב בכל הרצה
  const j = await jget('https://www.sec.gov/files/company_tickers.json', UA(email));
  if (!j) return cached || {};
  const map = {}; for (const row of Object.values(j)) map[String(row.ticker).toUpperCase()] = pad10(row.cik_str);
  return map;
}

// ---- שליפת כל העובדות של חברה אחת ----
async function companyFacts(jget, cik, email) { return jget(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, UA(email)); }

// כל קונספט ב-us-gaap יכול להופיע בשם אחד מכמה (חברות שונות תייגו אחרת). מחזיר את הסדרה השנתית (10-K, FY) הכי עדכנית לכל שם, הראשון שנמצא מנצח
function annualSeries(facts, names, unit = 'USD') {
  const gaap = facts?.facts?.['us-gaap']; if (!gaap) return [];
  for (const name of names) {
    const u = gaap[name]?.units?.[unit]; if (!u?.length) continue;
    const rows = u.filter(r => r.form === '10-K' && r.fp === 'FY' && r.end && r.val != null);
    const byEnd = new Map(); for (const r of rows) { const p = byEnd.get(r.end); if (!p || r.filed > p.filed) byEnd.set(r.end, r); } // דיווח מתוקן מנצח את המקורי לאותה תקופה
    const series = [...byEnd.values()].sort((a, b) => a.end < b.end ? -1 : 1);
    if (series.length) return series.map(r => ({ end: r.end, start: r.start, val: r.val }));
  }
  return [];
}
function latest2(facts, names, unit) { const s = annualSeries(facts, names, unit); return [s.at(-1) || null, s.at(-2) || null]; }
// נקודתי (לא זורם): יתרת מאזן בסוף התקופה האחרונה
function instant(facts, names) { const gaap = facts?.facts?.['us-gaap']; if (!gaap) return null;
  for (const name of names) { const u = gaap[name]?.units?.USD; if (!u?.length) continue;
    const rows = u.filter(r => r.form === '10-K' && r.end && r.val != null).sort((a, b) => a.end < b.end ? -1 : 1); if (rows.length) return rows.at(-1).val; }
  return null;
}
function instant2(facts, names) { const gaap = facts?.facts?.['us-gaap']; if (!gaap) return [null, null];
  for (const name of names) { const u = gaap[name]?.units?.USD; if (!u?.length) continue;
    const rows = u.filter(r => r.form === '10-K' && r.end && r.val != null); const byEnd = new Map(); for (const r of rows) { const p = byEnd.get(r.end); if (!p || r.filed > p.filed) byEnd.set(r.end, r); }
    const s = [...byEnd.values()].sort((a, b) => a.end < b.end ? -1 : 1); if (s.length) return [s.at(-1)?.val ?? null, s.at(-2)?.val ?? null]; }
  return [null, null];
}

// שמות GAAP חלופיים לכל שדה, מהנפוץ לנדיר
const TAGS = {
  revenue: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'SalesRevenueNet'],
  cogs: ['CostOfGoodsAndServicesSold', 'CostOfRevenue', 'CostOfServices', 'CostOfGoodsSold'],
  grossProfit: ['GrossProfit'],
  netIncome: ['NetIncomeLoss', 'ProfitLoss'],
  ebit: ['OperatingIncomeLoss'],
  interestExpense: ['InterestExpense', 'InterestExpenseDebt', 'InterestAndDebtExpense'],
  cfo: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsForCapitalImprovements'],
  buyback: ['PaymentsForRepurchaseOfCommonStock', 'PaymentsForRepurchaseOfCommonStockAndWarrants'],
  dividends: ['PaymentsOfDividendsCommonStock', 'PaymentsOfDividends'],
  dilutedShares: ['WeightedAverageNumberOfDilutedSharesOutstanding', 'WeightedAverageNumberOfSharesOutstandingBasic'],
  assets: ['Assets'],
  assetsCurrent: ['AssetsCurrent'],
  liabilitiesCurrent: ['LiabilitiesCurrent'],
  liabilities: ['Liabilities'],
  equity: ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
  retainedEarnings: ['RetainedEarningsAccumulatedDeficit'],
  longTermDebt: ['LongTermDebtNoncurrent', 'LongTermDebt'],
};

// ---- Piotroski F-Score: 9 מבחנים בינאריים, לפי Piotroski (2000). כל מבחן שחסר לו נתון פשוט לא נספר ----
export function piotroski(facts) {
  const [ni1, ni0] = latest2(facts, TAGS.netIncome), [cfo1, cfo0] = latest2(facts, TAGS.cfo);
  const [a1, a0] = instant2(facts, TAGS.assets), [ac1, ac0] = instant2(facts, TAGS.assetsCurrent), [lc1, lc0] = instant2(facts, TAGS.liabilitiesCurrent);
  const [ltd1, ltd0] = instant2(facts, TAGS.longTermDebt), [sh1, sh0] = latest2(facts, TAGS.dilutedShares, 'shares');
  const [rev1, rev0] = latest2(facts, TAGS.revenue), [cogs1, cogs0] = latest2(facts, TAGS.cogs), [gp1x, gp0x] = latest2(facts, TAGS.grossProfit);
  const gp1 = gp1x?.val ?? (rev1 && cogs1 ? rev1.val - cogs1.val : null), gp0 = gp0x?.val ?? (rev0 && cogs0 ? rev0.val - cogs0.val : null);
  const roa1 = ni1 && a1 != null ? ni1.val / a1 : null, roa0 = ni0 && a0 != null ? ni0.val / a0 : null;
  const tests = [], add = (key, label, state) => { if (state != null) tests.push({ key, label, pass: !!state }) };
  add('roa', 'תשואה על הנכסים חיובית', roa1 != null ? roa1 > 0 : null);
  add('cfo', 'תזרים מזומנים מפעילות חיובי', cfo1 ? cfo1.val > 0 : null);
  add('droa', 'תשואה על הנכסים השתפרה', roa1 != null && roa0 != null ? roa1 > roa0 : null);
  add('accrual', 'תזרים גבוה מהרווח החשבונאי (איכות רווח)', cfo1 && ni1 ? cfo1.val > ni1.val : null);
  add('lever', 'המינוף (חוב ארוך טווח/נכסים) ירד', ltd1 != null && a1 != null && ltd0 != null && a0 != null ? (ltd1 / a1) < (ltd0 / a0) : null);
  add('liquid', 'היחס השוטף השתפר', ac1 != null && lc1 != null && ac0 != null && lc0 != null && lc1 && lc0 ? (ac1 / lc1) > (ac0 / lc0) : null);
  add('dilution', 'אין הנפקת מניות מדללת', sh1 && sh0 ? sh1.val <= sh0.val * 1.01 : null);
  add('margin', 'שולי הרווח הגולמי השתפרו', gp1 != null && rev1 && gp0 != null && rev0 ? (gp1 / rev1.val) > (gp0 / rev0.val) : null);
  add('turnover', 'יעילות הנכסים (מחזור) השתפרה', rev1 && a1 != null && rev0 && a0 != null ? (rev1.val / a1) > (rev0.val / a0) : null);
  if (tests.length < 5) return null; // פחות מ-5 מבחנים זמינים: לא מספיק כדי לתת ציון אמין
  const score = tests.filter(t => t.pass).length;
  return { score, max: tests.length, tests, label: score >= 8 ? 'חזק מאוד' : score >= 6 ? 'חזק' : score >= 4 ? 'בינוני' : 'חלש' };
}

// ---- Altman Z-Score (מודל 1968 לחברות ציבוריות תעשייתיות). X4 דורש שווי שוק (מועבר מבחוץ, כי אין כאן מחיר) ----
export function altmanZ(facts, marketCap) {
  const a = instant(facts, TAGS.assets), ac = instant(facts, TAGS.assetsCurrent), lc = instant(facts, TAGS.liabilitiesCurrent);
  const re = instant(facts, TAGS.retainedEarnings);
  const eq = instant(facts, TAGS.equity), liabDirect = instant(facts, TAGS.liabilities);
  const liab = liabDirect ?? (a != null && eq != null ? a - eq : null); // חלק מהחברות (למשל אינטל) לא מתייגות Liabilities ישירות: נכסים פחות הון הוא אותו דבר
  const [ebit1] = latest2(facts, TAGS.ebit), [rev1] = latest2(facts, TAGS.revenue);
  if (a == null || a <= 0) return null;
  const x1 = ac != null && lc != null ? (ac - lc) / a : null, x2 = re != null ? re / a : null, x3 = ebit1 ? ebit1.val / a : null;
  const x4 = marketCap && liab ? marketCap / liab : null, x5 = rev1 ? rev1.val / a : null;
  const parts = [[x1, 1.2], [x2, 1.4], [x3, 3.3], [x4, 0.6], [x5, 1.0]].filter(([v]) => v != null);
  if (parts.length < 4) return null; // בלי שווי שוק עדיין אפשר לחשב קירוב סביר מ-4 מתוך 5
  const z = parts.reduce((s, [v, w]) => s + v * w, 0);
  return { z: +z.toFixed(2), zone: z > 2.99 ? 'בטוח' : z > 1.81 ? 'אפור' : 'מצוקה', hasMarketCap: x4 != null, components: { x1, x2, x3, x4, x5 } };
}

// ---- איכות ותמחור: רווחיות גולמית, תשואת תזרים חופשי, חוב, דילול/רכישה עצמית ----
export function quality(facts, marketCap) {
  const a = instant(facts, TAGS.assets); const [gp1x] = latest2(facts, TAGS.grossProfit), [rev1] = latest2(facts, TAGS.revenue), [cogs1] = latest2(facts, TAGS.cogs);
  const gp = gp1x?.val ?? (rev1 && cogs1 ? rev1.val - cogs1.val : null);
  const grossProfitability = gp != null && a ? gp / a : null;
  const [cfo1] = latest2(facts, TAGS.cfo), [capex1] = latest2(facts, TAGS.capex), [ni1] = latest2(facts, TAGS.netIncome);
  const fcf = cfo1 && capex1 ? cfo1.val - Math.abs(capex1.val) : null;
  const fcfYieldAssets = fcf != null && a ? fcf / a : null, fcfYieldMcap = fcf != null && marketCap ? fcf / marketCap : null;
  const accrualRatio = ni1 && cfo1 && a ? (ni1.val - cfo1.val) / a : null; // גבוה וחיובי = רווח "נייר", נשען פחות על מזומן
  const ltd = instant(facts, TAGS.longTermDebt), debtToAssets = ltd != null && a ? ltd / a : null;
  const [sh1, sh0] = latest2(facts, TAGS.dilutedShares, 'shares'), shareChangePct = sh1 && sh0 ? (sh1.val / sh0.val - 1) * 100 : null;
  const [buy1] = latest2(facts, TAGS.buyback);
  return { grossProfitability, fcf, fcfYieldAssets, fcfYieldMcap, accrualRatio, debtToAssets, shareChangePct,
    buybackUSD: buy1 ? Math.abs(buy1.val) : null, netIncomeUSD: ni1?.val ?? null, revenueUSD: rev1?.val ?? null };
}

// מספר מניות מדולל אחרון, לחישוב שווי שוק מקירוב (מחיר × מניות). מניה אחת ולא זוג-שנים, כי כאן אין צורך בהשוואה
function dilutedSharesLatest(facts) { const [sh1] = latest2(facts, TAGS.dilutedShares, 'shares'); return sh1?.val ?? null }

// ---- הרכבה: ציון אחד למניה, לפי כללים קבועים (לא משוקלל על ידי מודל) ----
// price: מחיר מניה נוכחי (מהמחירים הקיימים באתר, S[sym].price) ← משמש לחישוב שווי שוק מקורב למודל Altman המלא ולתשואת FCF על שווי שוק
export function scoreFundamentals(facts, price) {
  const shares = dilutedSharesLatest(facts), marketCap = (price && shares) ? price * shares : null;
  const pio = piotroski(facts), z = altmanZ(facts, marketCap), q = quality(facts, marketCap);
  const flags = [];
  if (pio && pio.score <= 3) flags.push({ level: 2, text: `ציון Piotroski נמוך (${pio.score}/${pio.max}): כמה ממבחני האיכות הפיננסית נכשלים יחד` });
  if (z && z.zone === 'מצוקה') flags.push({ level: 2, text: `Altman Z בטווח מצוקה (${z.z}): דגם הפשיטת-רגל הקלאסי מסמן סיכון` });
  if (q.shareChangePct != null && q.shareChangePct > 3) flags.push({ level: 1, text: `דילול מניות: כ-${q.shareChangePct.toFixed(1)}% יותר מניות מדוללות מול השנה הקודמת` });
  if (q.accrualRatio != null && q.accrualRatio > 0.1) flags.push({ level: 1, text: 'הרווח נשען הרבה על הנהלת חשבונות ופחות על מזומן בפועל' });
  if (q.debtToAssets != null && q.debtToAssets > 0.5) flags.push({ level: 1, text: `חוב ארוך טווח גבוה יחסית לנכסים (${(q.debtToAssets * 100).toFixed(0)}%)` });
  const good = [];
  if (pio && pio.score >= 7) good.push(`ציון Piotroski חזק (${pio.score}/${pio.max})`);
  if (z && z.zone === 'בטוח') good.push(`Altman Z בטווח בטוח (${z.z})`);
  if (q.shareChangePct != null && q.shareChangePct < -1) good.push(`צמצום מניות: כ-${Math.abs(q.shareChangePct).toFixed(1)}% פחות מניות (רכישה עצמית נטו)`);
  if (q.grossProfitability != null && q.grossProfitability > 0.33) good.push('רווחיות גולמית גבוהה ביחס לנכסים (Novy-Marx)');
  const n = [pio, z, q.grossProfitability != null].filter(Boolean).length;
  return { piotroski: pio, altman: z, quality: q, flags, good, coverage: n, marketCap, shares, asOf: new Date().toISOString().slice(0, 10) };
}

// ---- איסוף לכל הרשימה. prices: מפה אופציונלית {TICKER: מחיר מניה בדולר} מהמחירים הקיימים באתר (S[sym].price) ----
export async function collectFundamentals(jget, tickers, { email, cikMap, prices = {} } = {}) {
  const out = {}, ok = [], bad = [];
  let i = 0; const T = [...new Set(tickers)];
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (i < T.length) {
      const t = T[i++], cik = cikMap[t]; if (!cik) { bad.push(t); continue; }
      try { const facts = await companyFacts(jget, cik, email); if (!facts?.facts?.['us-gaap']) { bad.push(t); continue; }
        const s = scoreFundamentals(facts, prices[t]); out[t] = s; ok.push(t);
      } catch (e) { bad.push(t); }
    }
  }));
  return { items: out, ok, bad, at: new Date().toISOString() };
}
