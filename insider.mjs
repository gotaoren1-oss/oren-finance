// Oren Finance · מעקב רכישות/מכירות מנהלים (Form 4, SEC EDGAR, ציבורי וחינמי, ללא מפתח)
// מקור: data.sec.gov/submissions (רשימת דיווחים אחרונים לכל חברה) + הקובץ המובנה (XML) של כל דיווח Form 4 בארכיון www.sec.gov/Archives
// מחקר: רכישות מצטברות (2+ מנהלים שונים קונים בחלון קצר) מראות תשואת-עודף ממוצעת בחודש שלאחריהן (מחקרים אקדמיים על cluster insider buying).
// זה לא תחזית: זיהוי לפי כללים קבועים בלבד (קוד עסקה P = רכישה בשוק הפתוח, לא מענק/מימוש אופציה/מתנה).

const UA = email => ({ 'User-Agent': `OrenFinance insider (${email})` });
const tag = (s, t) => ((s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || '').trim();
const val = (s, t) => tag(tag(s, t), 'value'); // שדות מספריים עטופים ב-<value>...</value>
const parts = (x, t) => x.split(new RegExp(`<${t}[ >]`)).slice(1).map(p => p.split(new RegExp(`</${t}>`))[0]);

// קודי עסקה רלוונטיים (רשמי, SEC Form 4 Transaction Code Table): P=רכישה בשוק הפתוח, S=מכירה, A=מענק/הקצאה, M=מימוש אופציה, G=מתנה, F=ניכוי מס
const CODE_HE = { P: 'רכישה בשוק הפתוח', S: 'מכירה', A: 'מענק/הקצאה', M: 'מימוש אופציה', G: 'מתנה', F: 'ניכוי מס (לא עסקת שוק)' };

// פענוח דיווח Form 4 בודד (XML גולמי): מחזיר רשימת עסקאות עם פרטי המדווח
export function parseForm4(xml, { ticker, filed, url }) {
  const owner = tag(xml, 'rptOwnerName') || tag(xml, 'rptOwnerCik');
  const rel = tag(xml, 'reportingOwnerRelationship') || xml; // אם אין קיבוץ, מחפש בכל המסמך
  const isOfficer = /<isOfficer>\s*(1|true)/i.test(rel), isDirector = /<isDirector>\s*(1|true)/i.test(rel), isTenPct = /<isTenPercentOwner>\s*(1|true)/i.test(rel);
  const title = tag(rel, 'officerTitle') || null;
  const role = isOfficer ? (title || 'נושא משרה') : isDirector ? 'דירקטור' : isTenPct ? 'בעל 10%+' : 'מדווח';
  const out = [];
  for (const t of parts(xml, 'nonDerivativeTransaction')) {
    const code = tag(tag(t, 'transactionCoding'), 'transactionCode'), ad = val(t, 'transactionAcquiredDisposedCode');
    const shares = +val(t, 'transactionShares') || 0, price = +val(t, 'transactionPricePerShare') || 0, date = val(t, 'transactionDate');
    if (!code || !shares) continue;
    out.push({ ticker, owner, role, isOfficer, isDirector, isTenPct, code, codeHe: CODE_HE[code] || code, ad, shares, price, value: Math.round(shares * price), date, filed, url });
  }
  return out;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const MAX_FILINGS_PER_CO = 15; // תקרת ביטחון: מדווחים פוריים (כמו AAPL/META) מגישים עשרות Form 4 בשנה, רוב זה מכירות מתוזמנות (10b5-1) שלא מעניינות את הסיגנל

// שליפת כל הדיווחים האחרונים (submissions) לחברה, סינון Form 4 בחלון הזמן, הבאת ה-XML של כל דיווח ופענוחו
// קצב איטי בכוונה (השהיה בין בקשות לארכיון) כי www.sec.gov/Archives מחזיר 429 (יותר מדי בקשות) בקלות מ-IP משותף של ראנרים ב-GitHub Actions
async function companyInsider(get, cik, ticker, email, lookbackDays) {
  const subRaw = await get(`https://data.sec.gov/submissions/CIK${cik}.json`, UA(email)); if (!subRaw) return [];
  let j; try { j = JSON.parse(subRaw); } catch { return []; }
  const r = j?.filings?.recent; if (!r) return [];
  const now = Date.now(), cikNum = String(+cik), out = [];
  const idx = []; for (let k = 0; k < (r.form || []).length; k++) { if (r.form[k] !== '4') continue; const d = r.filingDate?.[k]; const age = d ? (now - new Date(d + 'T12:00:00Z')) / 864e5 : 999; if (age <= lookbackDays) idx.push(k); }
  idx.sort((a, b) => b - a); // מהחדש לישן
  for (const k of idx.slice(0, MAX_FILINGS_PER_CO)) {
    const acc = String(r.accessionNumber[k]).replace(/-/g, ''), doc = r.primaryDocument?.[k]; if (!doc) continue;
    const base = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${acc}`;
    await sleep(250);
    let xml = await get(`${base}/${doc}`, UA(email));
    if (!xml || !/<ownershipDocument/i.test(xml)) { await sleep(600); xml = await get(`${base}/${doc}`, UA(email)); } // ניסיון חוזר אחד אם הראשון נחסם (429)
    if (!xml || !/<ownershipDocument/i.test(xml)) { // עדיין לא: המסמך הראשי אולי לא ה-XML הגולמי, מחפשים בתיקיית הדיווח קובץ xml מתאים
      await sleep(250);
      try { const dirRaw = await get(`${base}/index.json`, UA(email)); const dirJ = JSON.parse(dirRaw || '{}'); const f = (dirJ?.directory?.item || []).find(it => /\.xml$/i.test(it.name) && !/index/i.test(it.name));
        if (f) { await sleep(250); xml = await get(`${base}/${f.name}`, UA(email)); } } catch {}
    }
    if (!xml || !/<ownershipDocument/i.test(xml)) continue;
    out.push(...parseForm4(xml, { ticker, filed: r.filingDate[k], url: `${base}/` }));
  }
  return out;
}

// ניתוח פר-מניה: קנייה מצטברת (2+ מדווחים שונים קנו ב-30 יום), קנייה בודדת גדולה, סה"כ קנייה/מכירה נטו
export function scoreInsider(txns, { clusterDays = 30, bigBuyUSD = 100000, lookbackDays = 90 } = {}) {
  const buys = txns.filter(t => t.code === 'P' && t.ad === 'A'), sells = txns.filter(t => t.code === 'S');
  const now = Date.now(), recentBuys = buys.filter(t => t.date && (now - new Date(t.date)) / 864e5 <= clusterDays);
  const distinctBuyers = new Set(recentBuys.map(t => t.owner)).size;
  const clusterBuy = distinctBuyers >= 2;
  const bigBuys = buys.filter(t => t.value >= bigBuyUSD);
  const buyUSD = buys.reduce((s, t) => s + t.value, 0), sellUSD = sells.reduce((s, t) => s + t.value, 0);
  const flags = [], good = [];
  if (clusterBuy) good.push(`קנייה מצטברת: ${distinctBuyers} מדווחים שונים קנו ב-${clusterDays} הימים האחרונים`);
  if (bigBuys.length) good.push(`רכישה בודדת גדולה: ${bigBuys.map(b => `${b.role} · $${Math.round(b.value / 1000)}K`).slice(0, 3).join(', ')}`);
  if (sellUSD > 0 && buyUSD === 0) flags.push(`רק מכירות ב-${lookbackDays} הימים האחרונים, אין רכישות`);
  return { buys, sells, clusterBuy, distinctBuyers90d: new Set(buys.map(t => t.owner)).size, bigBuys, buyUSD, sellUSD, flags, good, n: txns.length };
}

export async function collectInsider(get, tickers, { email, cikMap, lookbackDays = 90 } = {}) {
  const out = {}, ok = [], bad = []; let i = 0; const T = [...new Set(tickers)];
  // 2 במקביל בלבד (לא 4 כמו fundamentals): www.sec.gov/Archives רגיש יותר ל-429 מ-data.sec.gov
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (i < T.length) {
      const t = T[i++], cik = cikMap[t]; if (!cik) { bad.push(t); continue; }
      try { const txns = await companyInsider(get, cik, t, email, lookbackDays); out[t] = scoreInsider(txns, { lookbackDays }); ok.push(t); }
      catch (e) { bad.push(t); }
    }
  }));
  return { items: out, ok, bad, at: new Date().toISOString() };
}
