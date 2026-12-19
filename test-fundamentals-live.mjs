// בדיקה חיה חד-פעמית מול SEC אמיתי, להרצה ידנית ב-Actions בלבד (workflow_dispatch). לא כותב ל-data.json ולא נוגע בשום דבר קיים.
import { loadCikMap, collectFundamentals } from './fundamentals.mjs';
const EMAIL = process.env.CONTACT_EMAIL || 'test@example.com';
const UA = { 'User-Agent': `OrenFinance fundamentals-test (${EMAIL})` };
const jget = async (u, h) => { try { const r = await fetch(u, { headers: { ...UA, ...h }, signal: AbortSignal.timeout(20000) }); if (!r.ok) { console.log('HTTP', r.status, u); return null; } return await r.json(); } catch (e) { console.log('שגיאה:', u, e.message); return null; } };

const cikMap = await loadCikMap(jget, EMAIL, {});
console.log('מפת CIK נטענה:', Object.keys(cikMap).length, 'טיקרים. MSFT =', cikMap.MSFT, '| AAPL =', cikMap.AAPL, '| NVDA =', cikMap.NVDA);

const tickers = ['MSFT', 'AAPL', 'NVDA', 'KO', 'INTC']; // תמהיל: חזקה טכנולוגית, חברת צריכה יציבה, וחברה בקשיים ידועים (אינטל) לבדיקת דגלים
// מחיר נוכחי מ-Yahoo (אותו מקור ואותו דפוס בדיוק כמו ב-engine.mjs הקיים), כדי לחשב שווי שוק מקורב ל-Altman המלא
const UAY = { 'User-Agent': 'Mozilla/5.0 (compatible; OrenFinance/1.0 fundamentals-test)' };
async function lastPrice(sym) { try { const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=5d&interval=1d`, { headers: UAY, signal: AbortSignal.timeout(12000) }); if (!r.ok) return null; const j = await r.json(); return j?.chart?.result?.[0]?.meta?.regularMarketPrice ?? null } catch { return null } }
const prices = {}; await Promise.all(tickers.map(async t => { prices[t] = await lastPrice(t) })); console.log('מחירים:', prices);
const res = await collectFundamentals(jget, tickers, { email: EMAIL, cikMap, prices });
console.log('\n=== תוצאה ===');
console.log('הצליחו:', res.ok, '| נכשלו:', res.bad);
for (const t of res.ok) {
  const s = res.items[t];
  console.log(`\n--- ${t} ---`);
  console.log('Piotroski:', s.piotroski ? `${s.piotroski.score}/${s.piotroski.max} (${s.piotroski.label})` : 'אין מספיק נתונים');
  console.log('Altman Z:', s.altman ? `${s.altman.z} (${s.altman.zone})${s.altman.hasMarketCap ? '' : ' [בלי שווי שוק]'}` : 'אין מספיק נתונים');
  console.log('רווחיות גולמית:', s.quality.grossProfitability != null ? (s.quality.grossProfitability * 100).toFixed(1) + '%' : '–');
  console.log('תשואת FCF (על נכסים):', s.quality.fcfYieldAssets != null ? (s.quality.fcfYieldAssets * 100).toFixed(1) + '%' : '–');
  console.log('שינוי מניות:', s.quality.shareChangePct != null ? s.quality.shareChangePct.toFixed(2) + '%' : '–');
  console.log('שווי שוק מקורב:', s.marketCap ? '$' + (s.marketCap / 1e9).toFixed(1) + 'B' : '–');
  console.log('כיסוי:', s.coverage + '/3');
  console.log('דגלים:', s.flags.length ? s.flags.map(f => f.text).join(' | ') : 'אין');
  console.log('חיובי:', s.good.length ? s.good.join(' | ') : 'אין');
}
console.log('\nסיום.');
