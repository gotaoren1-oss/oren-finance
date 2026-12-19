// FALILO · הרצת מודול המעקב אחרי מנהלים (Form 4, insider.mjs). רץ פעם ביום בלבד (insider.yml), כותב insider.json בנפרד.
// למה לא בתוך fetch.mjs (כל 10 דקות): דיווחי Form 4 מדווחים תוך יומיים עסקים מהעסקה, אין טעם לרענון כל 10 דקות.
// וגם מבחינת ביצועים: www.sec.gov/Archives רגיש ל-429 (יותר מדי בקשות), ולכן insider.mjs עובד לאט בכוונה (השהיות בין בקשות) -
// הרצה חיה הראתה שזה לוקח מעל 100 שניות גם ל-5 מניות, מה שהיה חורג מתקציב הזמן של update.yml (10 דקות) ומסכן את כל הפייפליין המהיר.
import fs from 'fs';
import { loadCikMap } from './fundamentals.mjs';
import { collectInsider } from './insider.mjs';
import { SECTORS } from './analyst.mjs';

const EMAIL = process.env.CONTACT_EMAIL || 'user@example.com';
const UA = { 'User-Agent': `Mozilla/5.0 (compatible; OrenFinance/1.0; ${EMAIL})` };
const get = async (u, h = {}) => { try { const r = await fetch(u, { headers: { ...UA, ...h }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(String(r.status)); return await r.text(); } catch (e) { console.error('נכשל:', u, e.message); return ''; } };
const jget = async (u, h) => { try { return JSON.parse(await get(u, h)); } catch { return null; } };

const old = (() => { try { return JSON.parse(fs.readFileSync('insider.json', 'utf8')); } catch { return {}; } })();
const cikMapCache = (() => { try { return JSON.parse(fs.readFileSync('cik-map.json', 'utf8')); } catch { return null; } })();
const data = (() => { try { return JSON.parse(fs.readFileSync('data.json', 'utf8')); } catch { return {}; } })(); // קריאה בלבד: לא כותבים חזרה ל-data.json מכאן

// יקום המניות: אחזקות פתוחות + ההמלצות/האזהרות של המערכת + 15 הנכסים החזקים ביותר במודל הטכני (לא ETF/קריפטו/מדדים)
const ETF = new Set(['SPY', 'QQQ', '^VIX', 'BTC-USD', 'ETH-USD', ...Object.keys(SECTORS)]);
const held = (data.control?.open || []).map(p => p.ticker);
const picks = (data.analysis?.picks || []).map(p => p.ticker), avoid = (data.analysis?.avoid || []).map(p => p.ticker);
const topSignals = Object.entries(data.signals || {}).filter(([k]) => !ETF.has(k) && !k.startsWith('^') && !k.includes('-')).sort((a, b) => (b[1].combined || 0) - (a[1].combined || 0)).slice(0, 15).map(([k]) => k);
const tickers = [...new Set([...held, ...picks, ...avoid, ...topSignals])].slice(0, 25);

console.log(`יקום: ${tickers.length} מניות (${tickers.join(', ')})`);
if (!tickers.length) { console.log('אין יקום מניות (data.json ריק או חסר) - לא רץ'); process.exit(0); }

let cikMap; try { cikMap = await loadCikMap(jget, EMAIL, cikMapCache); } catch (e) { console.error('loadCikMap נכשל:', e.message); cikMap = cikMapCache || {}; }
if (cikMap && Object.keys(cikMap).length > 1000 && cikMap !== cikMapCache) { try { fs.writeFileSync('cik-map.json', JSON.stringify(cikMap)); } catch {} }

let result;
try {
  const r = await collectInsider(get, tickers, { email: EMAIL, cikMap, lookbackDays: 90 });
  result = { items: r.items, ok: r.ok, bad: r.bad, at: r.at, universe: tickers };
  console.log(`\u05d4\u05e6\u05dc\u05d7\u05d4: ${r.ok.length}/${tickers.length} (\u05e0\u05db\u05e9\u05dc\u05d5: ${r.bad.join(', ') || '\u05d0\u05d9\u05df'})`);
  for (const t of r.ok) { const s = r.items[t]; if (s.clusterBuy || s.bigBuys.length) console.log(`  ${t}: ${s.good.join(' | ')}`); }
} catch (e) {
  console.error('collectInsider נכשל לגמרי:', e.message);
  result = old.items ? old : { items: {}, ok: [], bad: tickers, at: new Date().toISOString(), universe: tickers };
}

// שער איכות קל: אם הצליח פחות מרבע מהיקום, משאירים את הקובץ הקודם (לא כותבים נתון חלקי/לא אמין)
if (result.ok && result.ok.length < tickers.length * 0.25 && old.items) {
  console.log('פחות מרבע מהיקום הצליח - נשאר הקובץ הקודם');
  fs.writeFileSync('insider.json', JSON.stringify({ ...old, lastRun: { ok: false, at: new Date().toISOString() } }));
} else {
  fs.writeFileSync('insider.json', JSON.stringify({ ...result, lastRun: { ok: true, at: new Date().toISOString() } }));
  console.log('insider.json עודכן');
}
