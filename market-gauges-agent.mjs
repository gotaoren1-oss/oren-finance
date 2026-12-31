// FALILO FINANCE · סוכן מחקר שבועי למחוונים שאין להם מקור חינמי יציב בזמן-אמת
// S5FI (אחוז מניות S&P 500 מעל ממוצע נע 50 יום), DXY (מדד הדולר), תשואת אג"ח ממשלתי אמריקאי ל-10 שנים.
// אותה שיטה בדיוק כמו money-market-agent.mjs: Tavily (חיפוש אמיתי) → Gemini (responseSchema מאולץ) → אימות → כתיבה.
//
// סודות נדרשים (GitHub Actions secrets, זהים לאלו של money-market-agent): TAVILY_API_KEY, GEMINI_API_KEY
// מודל: gemini-2.5-flash (ניתן לשנות ע"י GEMINI_MODEL). עלות: 0 ₪/חודש (שני השירותים ב-tier חינמי).
// פלט: market-gauges.json (הקובץ החי שהדשבורד קורא) + market-gauges-history.json (ארכיון שבועי).
// כלל ברזל: אם משהו נכשל (API, סכמה, אין תוצאות) - הסקריפט יוצא עם קוד שגיאה ולא כותב כלום,
// כך שהקובץ הקודם (האחרון שאומת) נשאר כפי שהוא. לעולם לא להמציא נתון חסר - שדה חסר נשאר null
// והדשבורד מציג "לא זמין", לא ניחוש.

const TAVILY_KEY = process.env.TAVILY_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const QUERIES = [
  'S&P 500 percent of stocks above 50 day moving average today S5FI breadth',
  'US Dollar Index DXY current value today',
  '10 year treasury yield today US10Y current rate',
];

function fail(msg) { console.error('FATAL:', msg); process.exit(1); }

function domainOf(url) { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }

async function tavilySearch(query) {
  const r = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TAVILY_KEY}` },
    body: JSON.stringify({ query, search_depth: 'advanced', max_results: 6, include_answer: false })
  });
  if (!r.ok) throw new Error(`tavily ${r.status}: ${await r.text().catch(() => '')}`);
  const j = await r.json();
  return (j.results || []).filter(x => x.url);
}

// פורמט הסכמה הוא OpenAPI-subset שגוגל דורשים (type באותיות גדולות, nullable במקום union type) - כמו ב-money-market-agent.
const GAUGE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    id: { type: 'STRING', description: "אחד משלושה: 's5fi', 'dxy', 'us10y'" },
    value: { type: 'NUMBER', nullable: true, description: 'הערך המספרי בלבד, בלי סימן % או יחידה' },
    unit: { type: 'STRING', nullable: true, description: "'%' עבור s5fi, '' (נקודות מדד) עבור dxy, '%' עבור us10y" },
    as_of: { type: 'STRING', nullable: true, description: 'תאריך נכונות הנתון (YYYY-MM-DD), לפי המקור' },
    source_url: { type: 'STRING', nullable: true },
    note: { type: 'STRING', description: 'משפט קצר בעברית: משמעות הערך כרגע (למשל רוחב שוק חיובי/שלילי, דולר מתחזק/נחלש)' }
  },
  required: ['id', 'note']
};

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    gauges: { type: 'ARRAY', items: GAUGE_SCHEMA, description: 'בדיוק שלושה פריטים: s5fi, dxy, us10y - גם אם value הוא null לחלק מהם' },
    sources: { type: 'ARRAY', items: { type: 'STRING' }, description: 'כל כתובות ה-URL ששימשו בפועל' }
  },
  required: ['gauges', 'sources']
};

const SYSTEM = `את/ה סוכן מחקר פיננסי של אתר FALILO FINANCE (ישראלי, בעברית). המשימה: מתוך קטעי חיפוש שסופקו (ולא מהידע הכללי שלך), לאתר שלושה נתוני שוק עדכניים: S5FI (אחוז המניות ב-S&P 500 שנסחרות מעל הממוצע הנע ל-50 יום), DXY (מדד הדולר האמריקאי מול סל מטבעות) ותשואת אג"ח ממשלת ארה"ב ל-10 שנים (US10Y, באחוזים).
כללים מחייבים:
1. השתמש/י אך ורק בעובדות שמופיעות במפורש בקטעי המקור שסופקו. אם נתון לא מופיע באף מקור בבירור - value חייב להיות null, לעולם לא לנחש/להמציא מספר.
2. value הוא מספר נקי בלבד (למשל 52.3 או 104.2 או 4.28), לא מחרוזת עם % או סימנים.
3. לכל פריט עם value לא-null חובה source_url אמיתי מתוך המקורות שסופקו ו-as_of עם התאריך שמופיע במקור.
4. note הוא משפט קצר מקורי בעברית שמסביר את המשמעות (לדוגמה: "רוחב שוק חיובי - רוב המניות במגמת עלייה" או "לא נמצא נתון אמין היום").
5. החזר/י תמיד מערך gauges עם בדיוק שלושה אובייקטים (s5fi, dxy, us10y) בסדר הזה, גם כש-value הוא null.
תמיד החזר/י אך ורק JSON לפי הסכמה שנקבעה - בלי טקסט חופשי נוסף.`;

async function callGemini(context) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: context }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.2
      }
    })
  });
  if (!r.ok) throw new Error(`gemini ${r.status}: ${await r.text().catch(() => '')}`);
  const j = await r.json();
  const text = j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  if (!text) throw new Error('gemini returned no content (possibly blocked: ' + JSON.stringify(j?.candidates?.[0]?.finishReason || j?.promptFeedback || {}) + ')');
  try { return JSON.parse(text) } catch (e) { throw new Error('gemini response is not valid JSON: ' + e.message) }
}

const IDS = ['s5fi', 'dxy', 'us10y'];

function validate(out) {
  if (!out || typeof out !== 'object') return 'not an object';
  if (!Array.isArray(out.gauges) || out.gauges.length !== 3) return 'gauges must be an array of exactly 3 items';
  for (const g of out.gauges) {
    if (!IDS.includes(g.id)) return `unknown gauge id: ${g.id}`;
    if (!g.note || g.note.length < 3) return `gauge ${g.id} missing note`;
    if (g.value != null && !g.source_url) return `gauge ${g.id} has a value but no source_url`;
    if (typeof g.value === 'string') return `gauge ${g.id} value must be a number, not a string`;
  }
  const seen = new Set(out.gauges.map(g => g.id));
  if (seen.size !== 3) return 'duplicate gauge ids';
  return null;
}

async function main() {
  if (!TAVILY_KEY) fail('חסר TAVILY_API_KEY');
  if (!GEMINI_KEY) fail('חסר GEMINI_API_KEY');

  const fs = await import('node:fs/promises');
  let allResults = [];
  for (const q of QUERIES) {
    try {
      const res = await tavilySearch(q);
      allResults.push({ query: q, results: res });
    } catch (e) { console.error('search failed for', q, e.message) }
  }
  const total = allResults.reduce((n, r) => n + r.results.length, 0);
  if (!total) fail('אין תוצאות חיפוש כלל (כל החיפושים נכשלו)');

  const context = allResults.map(r =>
    `### שאילתה: ${r.query}\n` + r.results.map(x => `- מקור: ${x.url}\nכותרת: ${x.title}\nתוכן: ${(x.content || '').slice(0, 1500)}`).join('\n\n')
  ).join('\n\n');

  let out;
  try { out = await callGemini(context) } catch (e) { fail('קריאה ל-Gemini נכשלה: ' + e.message) }

  const err = validate(out);
  if (err) fail('הפלט לא עבר אימות סכמה: ' + err);

  const byId = Object.fromEntries(out.gauges.map(g => [g.id, g]));
  const final = {
    updated_at: new Date().toISOString(),
    source: 'סוכן מחקר אוטומטי שבועי (חיפוש ציבורי + ניתוח) - לא נתון חי',
    cadence: 'weekly',
    sources: out.sources || [],
    gauges: {
      s5fi: byId.s5fi || null,
      dxy: byId.dxy || null,
      us10y: byId.us10y || null
    }
  };

  await fs.writeFile('market-gauges.json', JSON.stringify(final, null, 2));

  let hist = [];
  try { hist = JSON.parse(await fs.readFile('market-gauges-history.json', 'utf8')) } catch { }
  hist.push({ at: final.updated_at, s5fi: final.gauges.s5fi?.value ?? null, dxy: final.gauges.dxy?.value ?? null, us10y: final.gauges.us10y?.value ?? null });
  if (hist.length > 104) hist = hist.slice(-104); // שנתיים של היסטוריה שבועית, לא לצבור לנצח
  await fs.writeFile('market-gauges-history.json', JSON.stringify(hist, null, 2));

  console.log('ok, gauges:', Object.entries(final.gauges).map(([k, v]) => `${k}=${v?.value ?? 'null'}`).join(', '));
}

main().catch(e => fail(e.stack || String(e)));
