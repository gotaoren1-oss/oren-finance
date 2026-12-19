// בדיקה חיה (רק בתוך GitHub Actions, אינטרנט מלא): שולפת Form 4 אמיתיים מ-SEC עבור כמה חברות ומדפיסה תוצאה לבדיקה ידנית
// לא כותבת ל-data.json, לא נוגעת בפייפליין האמיתי. מטרה: לוודא שהפענוח האמיתי מול דיווחים אמיתיים לא נשבר (ולתפוס טעויות סכמה לפני שמחברים לייצור)
import { loadCikMap } from './fundamentals.mjs';
import { collectInsider } from './insider.mjs';

const email = process.env.CONTACT_EMAIL || 'test@example.com';
const get = async (u, h) => { try { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(String(r.status)); return await r.text(); } catch (e) { console.log('נכשל:', u, e.message); return ''; } };
const jget = async (u, h) => { try { return JSON.parse(await get(u, h)); } catch { return null; } };

const TICKERS = ['AAPL', 'MSFT', 'TSLA', 'META', 'INTC']; // חברות עם היסטוריית Form 4 ציבורית ידועה, לבדיקה בלבד
let cikMap = null;
try { cikMap = await loadCikMap(jget, email, null); } catch (e) { console.log('loadCikMap נכשל:', e.message); process.exit(1); }
console.log('CIK map size:', Object.keys(cikMap).length);

const res = await collectInsider(get, TICKERS, { email, cikMap, lookbackDays: 180 });
console.log(`\nתוצאה: ${res.ok.length} הצליחו, ${res.bad.length} נכשלו (${res.bad.join(', ')})\n`);

for (const t of TICKERS) {
  const s = res.items[t];
  console.log(`--- ${t} ---`);
  if (!s) { console.log('אין נתון'); continue; }
  console.log(`סה"כ עסקאות: ${s.n} · רכישות: ${s.buys.length} ($${s.buyUSD}) · מכירות: ${s.sells.length} ($${s.sellUSD})`);
  console.log(`קונים שונים (90 יום, כולל כל סוגי העסקאות): ${s.distinctBuyers90d} · קלאסטר: ${s.clusterBuy}`);
  if (s.buys.length) console.log('דוגמת רכישה:', JSON.stringify(s.buys[0]));
  if (s.flags.length) console.log('דגלים:', s.flags.join(' | '));
  if (s.good.length) console.log('חיובי:', s.good.join(' | '));
  console.log();
}
