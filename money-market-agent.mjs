// FALILO FINANCE · סוכן מחקר שבועי לקרנות כספיות שקליות
// רץ פעם בשבוע (ראו .github/workflows/money-market.yml). מטרה: לאתר את שלוש הקרנות הכספיות
// השקליות עם השילוב הטוב ביותר של תשואה גבוהה + דמי ניהול נמוכים, מתוך חיפוש אמיתי ברשת -
// לא העתקה של טבלה/דירוג של אתר אחר. ראו מפרט: "מפרט קרנות כספיות לאתר.md".
//
// סודות נדרשים (GitHub Actions secrets): TAVILY_API_KEY, GEMINI_API_KEY
// GEMINI_API_KEY: מפתח חינמי מ-Google AI Studio (aistudio.google.com) - tier חינמי, ללא כרטיס אשראי, מספיק בנוחות
// לנפח השימוש כאן (ריצה אחת בשבוע). מודל: gemini-2.5-flash (ניתן לשנות ע"י GEMINI_MODEL).
// פלט: money-market-top3.json (הקובץ החי שהאתר קורא) + money-market-top3-history.json (ארכיון שבועי).
// כלל ברזל: אם משהו נכשל (API, סכמה, אין תוצאות) - הסקריפט יוצא עם קוד שגיאה ולא כותב כלום,
// כך שהקובץ הקודם (האחרון שאומת) נשאר כפי שהוא. לעולם לא להמציא נתון חסר.

const TAVILY_KEY = process.env.TAVILY_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const BANNED_DOMAINS = ['funder.co.il', 'bizportal.co.il', 'igemel-net', 'igemel.net']; // מקורות אסורים לשימוש אוטומטי (ללא אישור כתוב)

const QUERIES = [
  'קרנות כספיות שקליות תשואה חודשית רבעונית שנתית דמי ניהול',
  'דירוג קרנות כספיות ישראל תשואה 12 חודשים דמי ניהול',
  'קרן כספית מומלצת תשואה דמי ניהול 2026',
  'קרן כספית שקלית דמי ניהול נמוכים השוואה'
];

function fail(msg) { console.error('FATAL:', msg); process.exit(1); }

function domainOf(url) { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }
function isBanned(url) { const d = domainOf(url); return BANNED_DOMAINS.some(b => d === b || d.endsWith('.' + b)) }

async function tavilySearch(query) {
  const r = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TAVILY_KEY}` },
    body: JSON.stringify({ query, search_depth: 'advanced', max_results: 6, include_answer: false })
  });
  if (!r.ok) throw new Error(`tavily ${r.status}: ${await r.text().catch(() => '')}`);
  const j = await r.json();
  return (j.results || []).filter(x => x.url && !isBanned(x.url));
}

// הסכמה ש-Gemini חייב למלא (responseSchema מאולץ, לא טקסט חופשי) - כך מובטח JSON תקין ושדות קבועים.
// פורמט הסכמה הוא OpenAPI-subset שגוגל דורשים (type באותיות גדולות, nullable במקום union type).
const FUND_SCHEMA = {
  type: 'OBJECT',
  properties: {
    fund_id: { type: 'STRING', nullable: true },
    name: { type: 'STRING' },
    manager: { type: 'STRING' },
    management_fee_pct: { type: 'NUMBER', nullable: true },
    trustee_fee_pct: { type: 'NUMBER', nullable: true },
    addition_fee_pct: { type: 'NUMBER', nullable: true },
    minimum_units: { type: 'NUMBER', nullable: true },
    aum_ils: { type: 'NUMBER', nullable: true },
    return_1m_pct: { type: 'NUMBER', nullable: true },
    return_3m_pct: { type: 'NUMBER', nullable: true },
    return_12m_pct: { type: 'NUMBER', nullable: true },
    as_of: { type: 'STRING', nullable: true },
    is_new: { type: 'BOOLEAN' },
    note: { type: 'STRING' },
    source_url: { type: 'STRING' }
  },
  required: ['name', 'manager', 'is_new', 'note', 'source_url']
};

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    as_of: { type: 'STRING', description: 'תאריך נכונות הנתונים (YYYY-MM-DD), לפי מה שנמצא במקורות' },
    funds: { type: 'ARRAY', items: FUND_SCHEMA, description: 'עד 3 קרנות מדורגות, עם היסטוריה מלאה (חודש+רבעון+שנה)' },
    new_funds: { type: 'ARRAY', items: FUND_SCHEMA, description: 'קרנות חדשות מעניינות בלי שנה מלאה - לא מדורגות, מוצגות בנפרד' },
    sources: { type: 'ARRAY', items: { type: 'STRING' }, description: 'כל כתובות ה-URL ששימשו בפועל' },
    summary: { type: 'STRING', description: 'פסקה מקורית קצרה (2-4 משפטים) בנוסח האתר: למה אלו שלוש הקרנות המובילות השבוע' }
  },
  required: ['as_of', 'funds', 'sources', 'summary']
};

const SYSTEM = `את/ה סוכן מחקר פיננסי של אתר FALILO FINANCE (ישראלי, בעברית). המשימה: מתוך קטעי חיפוש שסופקו (ולא מהידע הכללי שלך), לזהות קרנות כספיות שקליות ישראליות ולדרג את שלוש המובילות.
כללים מחייבים:
1. השתמש/י אך ורק בעובדות שמופיעות במפורש בקטעי המקור שסופקו. אם נתון לא מופיע באף מקור - השדה חייב להיות null, לעולם לא לנחש/להמציא.
2. לכל קרן חובה source_url אמיתי מתוך המקורות שסופקו.
3. דרג/י רק קרנות עם תשואת חודש+רבעון+שנה (12 חודשים) מלאה ומאומתת. קרן בלי שנה מלאה - שימי ב-new_funds, לא ב-funds, וסמני is_new=true.
4. שיטת הניקוד (לשימוש פנימי שלך, אין צורך להחזיר מספר ציון): 50% אחוזון תשואת 12 חודשים, 20% אחוזון תשואת 3 חודשים, 10% אחוזון תשואת חודש, 20% אחוזון דמי ניהול נמוכים (ביחס לכל הקרנות שנמצאו במקורות).
5. summary הוא ניתוח מקורי שלך בעברית, לא העתקה או תרגום-קרוב של משפט מאחד המקורות.
6. אם אין מספיק מידע מהימן לדרג 3 קרנות - החזר/י פחות קרנות (אפילו מערך funds ריק) ואל תמלא/י מקום בניחוש.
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

function validate(out) {
  if (!out || typeof out !== 'object') return 'not an object';
  if (!Array.isArray(out.funds)) return 'funds not array';
  if (out.funds.length > 3) return 'too many funds';
  for (const f of [...out.funds, ...(out.new_funds || [])]) {
    if (!f.name || !f.manager || !f.source_url) return 'fund missing name/manager/source_url';
    if (isBanned(f.source_url)) return `banned source used: ${f.source_url}`;
  }
  if (!out.summary || out.summary.length < 10) return 'summary missing/too short';
  return null;
}

function diffAgainstPrevious(prev, cur) {
  const changes = [];
  if (!prev || !Array.isArray(prev.funds)) { if (cur.funds.length) changes.push('דירוג ראשוני - אין נתון קודם להשוואה'); return changes; }
  const prevById = Object.fromEntries(prev.funds.map(f => [f.fund_id || f.name, f]));
  const curIds = cur.funds.map(f => f.fund_id || f.name);
  const prevIds = prev.funds.map(f => f.fund_id || f.name);
  for (const f of cur.funds) {
    const id = f.fund_id || f.name;
    const was = prevById[id];
    if (!was) { changes.push(`${f.name} נכנסה לשלשת המובילות`); continue; }
    if (was.management_fee_pct != null && f.management_fee_pct != null && was.management_fee_pct !== f.management_fee_pct) {
      changes.push(`${f.name}: דמי ניהול השתנו מ-${was.management_fee_pct}% ל-${f.management_fee_pct}%`);
    }
  }
  for (const id of prevIds) if (!curIds.includes(id)) { const was = prevById[id]; changes.push(`${was.name} ירדה משלשת המובילות`) }
  return changes;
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
  if (!total) fail('אין תוצאות חיפוש כלל (כל החיפושים נכשלו או סוננו)');

  const context = allResults.map(r =>
    `### שאילתה: ${r.query}\n` + r.results.map(x => `- מקור: ${x.url}\nכותרת: ${x.title}\nתוכן: ${(x.content || '').slice(0, 1500)}`).join('\n\n')
  ).join('\n\n');

  let out;
  try { out = await callGemini(context) } catch (e) { fail('קריאה ל-Gemini נכשלה: ' + e.message) }

  const err = validate(out);
  if (err) fail('הפלט לא עבר אימות סכמה: ' + err);

  let prev = null;
  try { prev = JSON.parse(await fs.readFile('money-market-top3.json', 'utf8')) } catch { }
  const changes = diffAgainstPrevious(prev, out);

  const final = {
    updated_at: new Date().toISOString(),
    as_of: out.as_of || null,
    source: 'סוכן מחקר אוטומטי (חיפוש ציבורי + ניתוח) · ללא שימוש בפאנדר/ביזפורטל',
    sources: out.sources || [],
    methodology_version: '1.0',
    methodology_text: 'הדירוג משקלל תשואה שנתית, רבעונית וחודשית ודמי ניהול נמוכים. תשואת עבר אינה מבטיחה תשואה עתידית. אין באמור ייעוץ השקעות.',
    funds: out.funds,
    new_funds: out.new_funds || [],
    summary: out.summary,
    changes
  };

  await fs.writeFile('money-market-top3.json', JSON.stringify(final, null, 2));

  let hist = [];
  try { hist = JSON.parse(await fs.readFile('money-market-top3-history.json', 'utf8')) } catch { }
  hist.push({ at: final.updated_at, as_of: final.as_of, funds: final.funds.map(f => ({ name: f.name, management_fee_pct: f.management_fee_pct, return_12m_pct: f.return_12m_pct })) });
  if (hist.length > 104) hist = hist.slice(-104); // שנתיים של היסטוריה שבועית, לא לצבור לנצח
  await fs.writeFile('money-market-top3-history.json', JSON.stringify(hist, null, 2));

  console.log('ok, funds:', final.funds.length, 'changes:', changes.length);
}

main().catch(e => fail(e.stack || String(e)));
