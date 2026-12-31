// FALILO FINANCE · נתוני מסלולי גמל/פנסיה/השתלמות אמיתיים לכל רמת סיכון, לקרנות מיטב דש שמוגדרות ב-meitav-tracks.js
//
// מקור ראשי (רשמי, ללא מפתח): רשות שוק ההון, ביטוח וחיסכון — גמל-נט/פנסיה-נט, דרך data.gov.il (CKAN), אותו API ש-gemelnet.mjs
// כבר משתמש בו באתר בייצור. כאן שולפים לא רק "מוביל+מיטב" אלא את הקרן הספציפית שמוגדרת בכל קטגוריית סיכון ב-meitav-tracks.js,
// עם דמי ניהול, תשואה מתחילת שנה ותשואה שנתית ממוצעת ל-3/5 שנים ורמת סיכון אמיתית לפי % חשיפה למניות (STOCK_MARKET_EXPOSURE/TOTAL_ASSETS).
// מקור משני (גיבוי, רק אם קרן ספציפית לא נמצאה ברשומות הרשמיות): Tavily (חיפוש אמיתי) + Gemini (סכמה מאולצת), באותה שיטה כמו money-market-agent.mjs.
//
// סודות: TAVILY_API_KEY, GEMINI_API_KEY (נדרשים רק לנתיב הגיבוי; אם כל הקרנות נמצאות במקור הרשמי, לא נוגעים בהם בכלל)
// פלט: savings-tracks.json (חי) + savings-tracks-history.json (ארכיון מצטבר, מוגבל ל-60 רשומות)
// כלל ברזל: כל ערך מספרי חייב source_url אמיתי. קרן שלא נמצאה בשום מקור = null + הסבר ב-note, בלי להמציא.

import fs0 from 'node:fs';
import url from 'node:url';
import path from 'node:path';
const __dir = path.dirname(url.fileURLToPath(import.meta.url));
const _win = {}; new Function('window', fs0.readFileSync(path.join(__dir, 'meitav-tracks.js'), 'utf8'))(_win);
const TRACKS = _win.MEITAV.TRACKS;

const TAVILY_KEY = process.env.TAVILY_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const BANNED_DOMAINS = ['funder.co.il', 'bizportal.co.il', 'igemel-net', 'igemel.net'];
const CAT_HE = { equity: 'מנייתי', general: 'כללי/מאוזן', upTo25: 'עד 25% מניות', noStocks: 'ללא מניות (סולידי)' };

function fail(msg) { console.error('FATAL:', msg); process.exit(1); }
function domainOf(u) { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }
function isBanned(u) { const d = domainOf(u); return BANNED_DOMAINS.some(b => d === b || d.endsWith('.' + b)) }

// ---------- מקור ראשי: data.gov.il (גמל-נט / פנסיה-נט) ----------
const CKAN = 'https://data.gov.il/api/3/action/datastore_search';
const RES = {
  gemelHs: 'a30dcbea-a1d2-482c-ae29-8f781f5025fb', // גמל-נט: קופות גמל + קרנות השתלמות, באותה טבלה
  pension: '6d47d6b5-cb08-488b-b333-f1e717b1e1bd', // פנסיה-נט: קרנות פנסיה חדשות/כלליות
};
const DATASET_URL = { gemelHs: 'https://data.gov.il/dataset/gemelnet', pension: 'https://data.gov.il/dataset/pensia-net' };

async function jget(u) {
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 falilo' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`data.gov.il ${r.status}`);
  return r.json();
}
async function latestPeriod(resId) {
  const j = await jget(`${CKAN}?resource_id=${resId}&limit=1&sort=${encodeURIComponent('REPORT_PERIOD desc')}`);
  return j?.result?.records?.[0]?.REPORT_PERIOD || null;
}
async function fetchAllForPeriod(resId, period) {
  const out = []; let offset = 0;
  for (let guard = 0; guard < 20; guard++) {
    const filters = encodeURIComponent(JSON.stringify({ REPORT_PERIOD: period }));
    const j = await jget(`${CKAN}?resource_id=${resId}&limit=1000&offset=${offset}&filters=${filters}`);
    const recs = j?.result?.records || [];
    out.push(...recs);
    if (recs.length < 1000) break;
    offset += 1000;
  }
  return out;
}

// השוואת שמות: מתעלמים מרווחים/גרשיים/תחיליות "קרן"/"קופת" כדי להתאים "מיטב מקיפה מסלול מניות" (אצלנו) ל-"מיטב פנסיה מקיפה מניות" (ברשומה הרשמית)
function norm(s) { return String(s || '').replace(/["'׳״]/g, '').replace(/\s+/g, ' ').trim(); }
function tokens(s) { return norm(s).split(' ').filter(w => w.length > 1 && !['קרן', 'קופת', 'מסלול', 'מיטב'].includes(w)); }
function matchScore(ourName, rec) {
  const a = new Set(tokens(ourName)), b = new Set(tokens(rec.FUND_NAME));
  let hit = 0; for (const t of a) if (b.has(t)) hit++;
  return hit / Math.max(a.size, 1);
}
function bestMatch(ourName, pool) {
  let best = null, bestScore = 0;
  for (const r of pool) { const s = matchScore(ourName, r); if (s > bestScore) { bestScore = s; best = r } }
  return bestScore >= 0.6 ? best : null; // רף זהירות: עדיף "לא נמצא" מהתאמה שגויה
}
function riskFromExposure(pct) {
  if (pct == null) return null;
  if (pct < 10) return 'בטוח (כמעט ללא מניות)';
  if (pct < 35) return 'סולידי';
  if (pct < 65) return 'מאוזן';
  return 'סיכון גבוה (מנייתי)';
}

async function officialLookup() {
  const [gPeriod, pPeriod] = await Promise.all([latestPeriod(RES.gemelHs), latestPeriod(RES.pension)]);
  if (!gPeriod || !pPeriod) return { ok: false, detail: 'לא נמצאה תקופת דיווח אחרונה' };
  const [gRows, pRows] = await Promise.all([fetchAllForPeriod(RES.gemelHs, gPeriod), fetchAllForPeriod(RES.pension, pPeriod)]);
  if (gRows.length < 50 || pRows.length < 50) return { ok: false, detail: `מעט מדי שורות (גמל/השתלמות ${gRows.length}, פנסיה ${pRows.length}) — ככל הנראה תקלה זמנית במקור` };

  const gmPool = gRows.filter(r => r.FUND_CLASSIFICATION === 'תגמולים ואישית לפיצויים' && /מיטב/.test(r.MANAGING_CORPORATION || ''));
  const hsPool = gRows.filter(r => r.FUND_CLASSIFICATION === 'קרנות השתלמות' && /מיטב/.test(r.MANAGING_CORPORATION || ''));
  const penPool = pRows.filter(r => r.FUND_CLASSIFICATION === 'קרנות חדשות' && /מיטב/.test(r.MANAGING_CORPORATION || ''));
  return { ok: true, period: { g: gPeriod, p: pPeriod }, pools: { gm: gmPool, hs: hsPool, pen: penPool } };
}

function fmtPeriod(p) { return p ? String(p).slice(0, 4) + '-' + String(p).slice(4, 6) : null; }

function toOfficialItem(prod, cat, name, num, rec, period) {
  const stockPct = (rec.STOCK_MARKET_EXPOSURE != null && rec.TOTAL_ASSETS) ? (rec.STOCK_MARKET_EXPOSURE / rec.TOTAL_ASSETS * 100) : null;
  return {
    product: prod, category: cat, fund_num: num, name,
    management_fee_pct: rec.AVG_ANNUAL_MANAGEMENT_FEE ?? null,
    return_1m_pct: rec.MONTHLY_YIELD ?? null,
    return_3m_pct: null, // הדיווח הרשמי לא כולל תשואת רבעון נפרדת
    return_12m_pct: rec.YEAR_TO_DATE_YIELD ?? null, // תשואה מתחילת השנה (לא 12 חודשים מדויק - ראו as_of)
    return_3y_avg_pct: rec.AVG_ANNUAL_YIELD_TRAILING_3YRS ?? null,
    return_5y_avg_pct: rec.AVG_ANNUAL_YIELD_TRAILING_5YRS ?? null,
    stock_exposure_pct: stockPct != null ? +stockPct.toFixed(1) : null,
    risk_label: riskFromExposure(stockPct),
    as_of: fmtPeriod(period),
    source_url: DATASET_URL[prod === 'pen' ? 'pension' : 'gemelHs'],
    note: `נתון רשמי אוטומטי (גמל-נט/פנסיה-נט), תקופת דיווח ${fmtPeriod(period)}. תשואת 12 חודשים מלאה אינה מדווחת במקור זה - המוצג הוא תשואה מתחילת השנה (YTD).`
  };
}

// ---------- מקור משני: Tavily + Gemini, רק לקרנות שלא נמצאו רשמית ----------
async function tavilySearch(query) {
  const r = await fetch('https://api.tavily.com/search', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${TAVILY_KEY}` },
    body: JSON.stringify({ query, search_depth: 'advanced', max_results: 5, include_answer: false })
  });
  if (!r.ok) throw new Error(`tavily ${r.status}: ${await r.text().catch(() => '')}`);
  const j = await r.json();
  return (j.results || []).filter(x => x.url && !isBanned(x.url));
}
const ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    product: { type: 'STRING' }, category: { type: 'STRING' }, fund_num: { type: 'NUMBER' }, name: { type: 'STRING' },
    management_fee_pct: { type: 'NUMBER', nullable: true },
    return_1m_pct: { type: 'NUMBER', nullable: true },
    return_3m_pct: { type: 'NUMBER', nullable: true },
    return_12m_pct: { type: 'NUMBER', nullable: true },
    as_of: { type: 'STRING', nullable: true },
    source_url: { type: 'STRING', nullable: true },
    note: { type: 'STRING' }
  },
  required: ['product', 'category', 'fund_num', 'name', 'note']
};
const RESPONSE_SCHEMA = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: ITEM_SCHEMA } }, required: ['items'] };
const SYSTEM = `אתה עוזר מחקר פיננסי. קיבלת קטעי חיפוש אמיתיים מהרשת על קרנות ספציפיות של מיטב דש שלא נמצאו במאגר הרשמי של רשות שוק ההון.
לכל קרן ברשימת המשימות: אם נמצא בקטעי החיפוש נתון אמיתי של תשואה או דמי ניהול, מלא אותו עם source_url מדויק מהקטע שבו נמצא. אם לא נמצא נתון אמין, השאר את השדה null ואל תמציא מספר - וכתוב ב-note מדוע. להחזיר רשומה אחת לכל קרן ברשימה, גם כשאין נתונים. JSON בלבד לפי הסכמה.`;
async function callGemini(context, taskList) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM }] },
      contents: [{ parts: [{ text: `רשימת הקרנות (מלא רשומה לכל אחת):\n${taskList}\n\nקטעי חיפוש:\n${context}` }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA, temperature: 0.2 }
    })
  });
  if (!r.ok) throw new Error(`gemini ${r.status}: ${await r.text().catch(() => '')}`);
  const j = await r.json();
  const text = j?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  try { return JSON.parse(text) } catch { throw new Error('gemini לא החזיר JSON תקין: ' + text.slice(0, 300)) }
}
async function fallbackLookup(missingTasks) {
  if (!TAVILY_KEY || !GEMINI_KEY) {
    // אין סודות גיבוי מוגדרים - לא כשל קטלני, רק מחזירים "לא נמצא" ישר בלי לנסות Tavily/Gemini
    return missingTasks.map(t => ({ product: t.product, category: t.category, fund_num: t.num, name: t.name, management_fee_pct: null, return_1m_pct: null, return_3m_pct: null, return_12m_pct: null, as_of: null, source_url: null, note: 'לא נמצא במאגר הרשמי (גמל-נט/פנסיה-נט), ומפתחות החיפוש הנוסף (TAVILY_API_KEY/GEMINI_API_KEY) לא מוגדרים.' }));
  }
  const taskList = missingTasks.map(t => `- ${t.name} (מספר ${t.num})`).join('\n');
  let context = '';
  for (const t of missingTasks) {
    let results = [];
    try { results = await tavilySearch(`מיטב דש "${t.name}" מספר ${t.num} תשואה דמי ניהול`) } catch (e) { console.error('tavily failed for', t.name, e.message) }
    context += `\n### ${t.name} (${t.num})\n` + results.map(r => `[${r.url}] ${r.title}\n${(r.content || '').slice(0, 500)}`).join('\n\n');
  }
  let out;
  try { out = await callGemini(context, taskList) } catch (e) { console.error('gemini fallback failed:', e.message); return missingTasks.map(t => ({ product: t.product, category: t.category, fund_num: t.num, name: t.name, management_fee_pct: null, return_1m_pct: null, return_3m_pct: null, return_12m_pct: null, as_of: null, source_url: null, note: 'שגיאה בחיפוש הגיבוי: ' + e.message })) }
  return out.items || [];
}

function validate(items, expected) {
  if (items.length !== expected.length) throw new Error(`צפויות ${expected.length} רשומות, התקבלו ${items.length}`);
  const seen = new Set();
  for (const it of items) {
    if (!it.product || !it.category || !it.fund_num || !it.name || !it.note) throw new Error('רשומה חסרה שדות: ' + JSON.stringify(it));
    const key = it.product + '|' + it.category;
    if (seen.has(key)) throw new Error('כפילות: ' + key);
    seen.add(key);
    for (const f of ['management_fee_pct', 'return_1m_pct', 'return_3m_pct', 'return_12m_pct']) {
      if (it[f] != null && !it.source_url) throw new Error(`רשומה ${key} עם ערך ב-${f} אבל בלי source_url`);
    }
  }
}

async function main() {
  const tasks = [];
  for (const [prod, def] of Object.entries(TRACKS)) {
    for (const cat of ['equity', 'general', 'upTo25', 'noStocks']) {
      const list = def[cat]; if (!list || !list.length) continue;
      const [name, num] = list[0];
      tasks.push({ product: prod, category: cat, name, num });
    }
  }

  let off;
  try { off = await officialLookup() } catch (e) { off = { ok: false, detail: 'שגיאה: ' + e.message } }
  if (!off.ok) fail('מקור רשמי (גמל-נט/פנסיה-נט) לא זמין: ' + off.detail);

  const items = [], missing = [];
  for (const t of tasks) {
    const pool = off.pools[t.product];
    const rec = bestMatch(t.name, pool);
    const period = t.product === 'pen' ? off.period.p : off.period.g;
    if (rec) items.push(toOfficialItem(t.product, t.category, t.name, t.num, rec, period));
    else missing.push(t);
  }
  if (missing.length) {
    console.error(`${missing.length} קרנות לא נמצאו במאגר הרשמי, עוברים לגיבוי:`, missing.map(m => m.name).join(', '));
    const fb = await fallbackLookup(missing);
    items.push(...fb);
  }

  try { validate(items, tasks) } catch (e) { fail('הפלט לא עבר אימות: ' + e.message) }

  const fs = await import('node:fs/promises');
  const officialCount = tasks.length - missing.length;
  const live = {
    updated_at: new Date().toISOString(),
    source: `רשות שוק ההון, ביטוח וחיסכון — גמל-נט/פנסיה-נט (data.gov.il), ${officialCount}/${tasks.length} קרנות; השאר (אם יש) ממחקר שבועי Tavily+Gemini`,
    cadence: 'weekly',
    items
  };
  await fs.writeFile('savings-tracks.json', JSON.stringify(live, null, 1));
  let hist = [];
  try { hist = JSON.parse(await fs.readFile('savings-tracks-history.json', 'utf8')) } catch { }
  hist.push({ at: live.updated_at, items: live.items }); if (hist.length > 60) hist = hist.slice(-60);
  await fs.writeFile('savings-tracks-history.json', JSON.stringify(hist));
  console.log(`ok, official: ${officialCount}/${tasks.length}, items:`, items.map(i => `${i.product}/${i.category}=${i.return_12m_pct ?? 'null'}`).join(', '));
}

main().catch(e => fail(e.message || String(e)));
