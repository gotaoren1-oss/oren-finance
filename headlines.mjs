// FALILO · כותרות חדשות בזמן אמת (שוק אמריקאי וקריפטו), בנפרד מניתוח האתר.
// כותרת, מקור וקישור בלבד (בלי העתקת כתבות). "משמעות" נוצרת לפי נושא וגוון, בכללים קבועים. אין כאן תחזית כיוון.

export const CRYPTO_FEEDS = [
  ['CoinDesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml'],
  ['The Block', 'https://www.theblock.co/rss.xml'],
  ['Decrypt', 'https://decrypt.co/feed'],
];

const NEG = /\b(plunge[sd]?|crash(es|ed)?|tumble[sd]?|slump[sd]?|sell-?off|selloff|drop[s]?|fall[s]?|fell|slide[s]?|hack(ed|s|er|ers)?|exploit(ed|s)?|drain(ed|s)?|stolen|breach|ban(s|ned)?|lawsuit|sues?|fraud|bankrupt\w*|liquidat\w+|outflows?|downgrade[sd]?|warns?|fears?|recession|default[s]?|layoffs?|cuts? (forecast|outlook|guidance)|miss(es|ed)?)\b/i;
const POS = /\b(surge[sd]?|soar[s]?|rall(y|ies|ied)|jump[s]?|climb[s]?|gain[s]?|record( high)?|all-time high|approv(e|es|ed|al)|inflows?|upgrade[sd]?|beat[s]?|boost[s]?|rebound[s]?|win[s]?|launch(es|ed)?|rate cut)\b/i;

// נושאים לפי סדר עדיפות. meaning: הסבר כללי למה הנושא חשוב. {neg}/{pos}: תוספת לפי גוון הכותרת
const MARKET = [
  ['fed', 'הפד וריבית', /\b(Fed|Federal Reserve|FOMC|Powell|Warsh|rate (cut|hike|decision)|interest rates?)\b/i, 'הפד קובע את מחיר הכסף. ציפייה להורדת ריבית בדרך כלל תומכת במניות צמיחה, ומסר מצמצם לוחץ עליהן.'],
  ['inflation', 'אינפלציה', /\b(CPI|PPI|PCE|inflation|consumer prices?)\b/i, 'נתוני אינפלציה משפיעים על ציפיות הריבית: מספר גבוה מהצפוי מקשה על הפד להוריד ריבית, ונמוך מהצפוי מקל.'],
  ['jobs', 'תעסוקה', /\b(jobs report|payrolls?|unemployment|jobless claims|labor market|hiring)\b/i, 'שוק עבודה חזק תומך בצריכה אבל מקשה על הורדת ריבית. חולשה מעלה חשש מהאטה ומחזקת ציפיות להורדת ריבית.'],
  ['tariff', 'סחר ומכסים', /\b(tariffs?|trade (war|deal|talks)|export controls?|sanctions?)\b/i, 'מכסים וסנקציות מעלים עלויות ופוגעים בחברות עם שרשרת אספקה בינלאומית. הסיכון נוגע בעיקר לשבבים, תעשייה וקמעונאות.'],
  ['filing', 'דיווחים ורגולציה', /\b(10-Q|10-K|8-K|SEC (filing|probe|investigation|charges)|restat\w+|delayed? (its )?(filing|report)|accounting|auditor|subpoena|probe|investigation)\b/i, 'עיכוב או תיקון של דוחות כספיים, וחקירות רגולטוריות, נחשבים דגל אדום כי הם פוגעים באמון המשקיעים. כדאי לעקוב אם המסמך פורסם בסוף ומה נכתב בו.'],
  ['ai', 'בינה מלאכותית ושבבים', /\b(AI|artificial intelligence|Nvidia|chips?|semiconductors?|data centers?|OpenAI)\b/i, 'שוק ה-AI והשבבים מוביל חלק גדול ממדדי המניות. חדשות כאן משפיעות על חברות הטכנולוגיה הגדולות ועל המדדים שמהן מורכבים.'],
  ['earn', 'דוחות חברות', /\b(earnings|quarterly results|revenue|guidance|profit|EPS|forecast|outlook)\b/i, 'דוחות והנחיות של חברות גדולות משפיעים על מניית החברה ולעיתים על כל הסקטור. מה שחשוב הוא ההנחיה קדימה, לא רק התוצאה.'],
  ['oil', 'נפט ואנרגיה', /\b(oil|crude|OPEC|natural gas|brent|WTI)\b/i, 'מחירי אנרגיה משפיעים על אינפלציה ועל רווחי חברות האנרגיה. עלייה חדה מייקרת את הכלכלה כולה.'],
  ['yield', 'אג"ח ותשואות', /\b(Treasury|yields?|bond market|10-year)\b/i, 'תשואות גבוהות מתחרות במניות על כסף ומכבידות על הערכות שווי. ירידה בתשואות בדרך כלל מקלה על השוק.'],
  ['bank', 'בנקים ואשראי', /\b(banks?|credit|lenders?|loan|private credit|downgrade)\b/i, 'בנקים ואשראי משקפים את מצב הכלכלה. פגיעה ביציבות פיננסית משפיעה על כל השוק, ולא רק על הסקטור.'],
  ['geo', 'גיאופוליטיקה', /\b(war|Iran|Russia|Ukraine|China|Taiwan|Israel|Middle East|missile|conflict)\b/i, 'אירועים גיאופוליטיים מגדילים אי ודאות, ובדרך כלל מעלים תנודתיות. ההשפעה תלויה אם הם נוגעים באנרגיה, בסחר או בשבבים.'],
  ['deal', 'מיזוגים והנפקות', /\b(acquisition|acquire[sd]?|merger|buyout|takeover|IPO|deal worth)\b/i, 'מיזוגים והנפקות משקפים תיאבון לסיכון. מחיר הרכישה משפיע על מניית החברה הנרכשת בעיקר.'],
  ['mkt', 'תנועת שוק', /\b(Dow|S&P 500|Nasdaq|stocks?|Wall Street|stock market|futures)\b/i, 'תנועת מדדים ביום אחד היא תמונת מצב. מה שנותן הקשר הוא המגמה, והיא מופיעה בניתוח הטכני של האתר.'],
];
const CRYPTO = [
  ['hack', 'פריצה ואבטחה', /\b(hack(ed|s|er|ers)?|exploit(ed|s)?|stolen|breach|rug pull|drain(ed)?|scam)\b/i, 'פריצות פוגעות באמון בפרוטוקול או בבורסה הנפגעים, ולפעמים במחיר המטבע שלהם. כדאי לבדוק אם הכסף שלך שם.'],
  ['etf', 'קרנות סל (ETF)', /\b(ETF|ETFs|inflows?|outflows?|BlackRock|IBIT|Grayscale|Fidelity)\b/i, 'זרימות כסף לקרנות סל משקפות ביקוש מוסדי. כניסות רצופות נחשבות לתמיכה, ויציאות רצופות ללחץ.'],
  ['reg', 'רגולציה ומשפט', /\b(SEC|CFTC|regulat\w*|lawmakers?|bill|Senate|Congress|court|lawsuit|sues?|ban(s|ned)?|legal|Treasury|stablecoin act|CLARITY)\b/i, 'רגולציה ברורה מקטינה אי ודאות ומקלה על כניסת כסף מוסדי. הגבלות או תביעות מגדילות סיכון לנכסים הנוגעים בהם.'],
  ['stable', 'סטייבלקוינס', /\b(Tether|USDT|USDC|Circle|stablecoins?|depeg\w*)\b/i, 'סטייבלקוינס הם נזילות השוק. גידול בהיצע מעיד על כסף שמוכן להיכנס, וחשש מאובדן הצמדה הוא סימן סיכון.'],
  ['exch', 'בורסות והנפקות', /\b(Binance|Coinbase|Kraken|OKX|Bybit|exchange|listing|delist\w*|IPO)\b/i, 'חדשות בורסה משפיעות על נזילות ועל נגישות. רישום חדש יכול להעלות ביקוש, והסרה מורידה אותו.'],
  ['treasury', 'חברות ואימוץ', /\b(Strategy|MicroStrategy|Saylor|treasury|reserve|adopt\w*|corporate|bank(s)?)\b/i, 'אימוץ על ידי חברות ומדינות מרחיב את הביקוש ארוך הטווח, אך הוא תלוי בכך שהחברות ממשיכות לקנות.'],
  ['macro', 'מאקרו ושוק המניות', /\b(Fed|rate cut|rate hike|inflation|CPI|tariffs?|dollar|Nasdaq|S&P|stocks?|recession)\b/i, 'קריפטו מגיב לעיתים קרובות לריבית, לדולר ולמניות הטכנולוגיה. חדשות מאקרו משפיעות עליו גם בלי קשר לחדשות הענף.'],
  ['defi', 'רשתות ופרוטוקולים', /\b(Ethereum|ETH|Solana|SOL|upgrade|fork|layer ?2|DeFi|staking|protocol|airdrop|mainnet)\b/i, 'שדרוגים ופרוטוקולים משפיעים על השימוש ברשת ועל הביקוש למטבע שלה, אבל ההשפעה על המחיר עקיפה ואיטית.'],
  ['price', 'מחיר ושוק', /\b(Bitcoin|BTC|price|rall(y|ies)|plunge[sd]?|liquidat\w+|all-time high|record|crash)\b/i, 'תנועות מחיר חדות מלוות לעיתים בפירוק פוזיציות ממונפות, שמגדיל את התנודה. כותרת מחיר מתארת את מה שקרה ולא את מה שיקרה.'],
];
const FALLBACK = { market: ['general', 'חדשות שוק', 'כותרת כללית. אי אפשר לקבוע ממנה השפעה ישירה, ולכן היא מוצגת למידע בלבד.'], crypto: ['general', 'חדשות קריפטו', 'כותרת כללית. אי אפשר לקבוע ממנה השפעה ישירה, ולכן היא מוצגת למידע בלבד.'] };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', mdash: '\u2014', ndash: '\u2013', hellip: '\u2026' };
export const decode = s => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/&amp;/g, '&');
// כותרות שלא שייכות לחדשות שוק: שאלות אישיות (טורי עצות), פשע וחדשות כלליות
export const OFFTOPIC = /^(I|I'm|I've|We|My|Our)\b|\b(my (husband|wife|sister|brother|dad|mom|father|mother|parents?|in-laws?|son|daughter|boss)|should (I|we)|can (I|we)|am I|evict\w*|inherit\w*|estate plan\w*|firing squad|executed|murder\w*|shooting|killed|sentenced|dies|obituary|horoscope|recipe)\b/i;


// ===== תקציר בעברית: מניות וסקטורים שנוגעים בכותרת + משמעות קצרה (לפי כללים, בלי תחזית) =====
const CO = [ // [regex, טיקר, סקטור]
  [/\bNvidia\b/i,'NVDA','שבבים'],[/\bBroadcom\b/i,'AVGO','שבבים'],[/\bAMD\b/,'AMD','שבבים'],[/\bIntel\b/i,'INTC','שבבים'],[/\bMicron\b/i,'MU','שבבים'],[/\bTSMC|Taiwan Semiconductor\b/i,'TSM','שבבים'],[/\bQualcomm\b/i,'QCOM','שבבים'],[/\bASML\b/,'ASML','שבבים'],
  [/\bApple\b/,'AAPL','טכנולוגיה'],[/\bMicrosoft\b/i,'MSFT','טכנולוגיה'],[/\bGoogle|Alphabet\b/i,'GOOGL','טכנולוגיה'],[/\bMeta\b|Facebook/,'META','טכנולוגיה'],[/\bAmazon|AWS\b/i,'AMZN','טכנולוגיה וצריכה'],[/\bTesla\b/i,'TSLA','רכב חשמלי'],[/\bNetflix\b/i,'NFLX','מדיה'],[/\bOracle\b/i,'ORCL','טכנולוגיה'],[/\bPalantir\b/i,'PLTR','טכנולוגיה'],[/\bSalesforce\b/i,'CRM','תוכנה'],[/\bAdobe\b/i,'ADBE','תוכנה'],[/\bOpenAI\b/i,'','בינה מלאכותית'],
  [/\bModerna\b/i,'MRNA','בריאות'],[/\bMerck\b/i,'MRK','בריאות'],[/\bPfizer\b/i,'PFE','בריאות'],[/\bEli Lilly|Lilly\b/i,'LLY','בריאות'],[/\bNovo Nordisk\b/i,'NVO','בריאות'],[/\bUnitedHealth\b/i,'UNH','בריאות'],
  [/\bLennar\b/i,'LEN','בנייה ונדל"ן'],[/\bD\.?R\.? Horton\b/i,'DHI','בנייה ונדל"ן'],
  [/\bJPMorgan\b/i,'JPM','בנקים'],[/\bGoldman\b/i,'GS','בנקים'],[/\bMorgan Stanley\b/i,'MS','בנקים'],[/\bBank of America\b/i,'BAC','בנקים'],[/\bCitigroup|Citi\b/,'C','בנקים'],[/\bWells Fargo\b/i,'WFC','בנקים'],[/\bBlackRock\b/i,'BLK','פיננסים'],
  [/\bExxon\b/i,'XOM','אנרגיה'],[/\bChevron\b/i,'CVX','אנרגיה'],[/\bBoeing\b/i,'BA','תעופה'],[/\bWalmart\b/i,'WMT','קמעונאות'],[/\bCostco\b/i,'COST','קמעונאות'],[/\bNike\b/i,'NKE','צריכה'],[/\bFedEx\b/i,'FDX','לוגיסטיקה'],[/\bMicroStrategy|Strategy\b/,'MSTR','קריפטו'],[/\bCoinbase\b/i,'COIN','קריפטו'],
];
const SEC = { fed:'מדדים, בנקים, נדל"ן, צמיחה', inflation:'מדדים, נדל"ן, צמיחה', jobs:'מדדים, צריכה', tariff:'שבבים, תעשייה, קמעונאות', ai:'שבבים, טכנולוגיה', oil:'אנרגיה', yield:'נדל"ן, צמיחה, בנקים', bank:'בנקים, פיננסים', geo:'אנרגיה, ביטחון, שבבים', mkt:'מדדים', deal:'החברה הנרכשת', earn:'החברה והסקטור שלה' };
const TONE_VERB = { neg:'לחץ', pos:'חיובי', neu:'' };
const SHORT = { // משמעות קצרה (שורה אחת). חלק מהנושאים עם גוון
  fed:{ neg:'ריבית גבוהה לאורך זמן מכבידה על מניות צמיחה ונדל"ן', pos:'ריבית נמוכה יותר תומכת במניות צמיחה', neu:'הריבית משפיעה על כל הסקטורים, בעיקר צמיחה ונדל"ן' },
  inflation:{ neg:'אינפלציה גבוהה מרחיקה הורדת ריבית', pos:'אינפלציה נמוכה מקרבת הורדת ריבית', neu:'משפיע על ציפיות הריבית' },
  jobs:{ neg:'חולשה בתעסוקה מעלה חשש מהאטה', pos:'שוק עבודה חזק תומך בצריכה, אך מרחיק הורדת ריבית', neu:'משפיע על ציפיות הריבית והצריכה' },
  tariff:{ neg:'מכסים מייקרים עלויות ופוגעים בחברות עם שרשרת אספקה עולמית', pos:'הקלה בסחר תומכת בשבבים ובתעשייה', neu:'סיכון בעיקר לשבבים, תעשייה וקמעונאות' },
  filing:{ neg:'דגל אדום: עיכוב או חקירה פוגעים באמון המשקיעים', pos:'', neu:'כדאי לעקוב אם המסמך פורסם ומה נכתב בו' },
  ai:{ neg:'לחץ על מניות ה-AI והשבבים, שמובילות את המדדים', pos:'תמיכה במניות ה-AI והשבבים, שמובילות את המדדים', neu:'משפיע על חברות ה-AI והשבבים ועל המדדים שהן מניעות' },
  earn:{ neg:'הנחיה חלשה קדימה לוחצת על המניה, ולפעמים על הסקטור', pos:'תוצאות והנחיה טובות תומכות במניה ובסקטור', neu:'מה שחשוב הוא ההנחיה קדימה' },
  oil:{ neg:'ירידת מחירי אנרגיה מקלה על אינפלציה אך פוגעת בחברות הנפט', pos:'עליית נפט מייקרת את הכלכלה ותומכת במניות אנרגיה', neu:'משפיע על אינפלציה ועל מניות אנרגיה' },
  yield:{ neg:'', pos:'', neu:'תשואות גבוהות מכבידות על הערכות שווי, ירידה מקלה' },
  bank:{ neg:'פגיעה ביציבות פיננסית משפיעה על כל השוק', pos:'', neu:'משקף את מצב האשראי והכלכלה' },
  geo:{ neg:'אי ודאות מעלה תנודתיות', pos:'', neu:'משפיע לפי הקשר: אנרגיה, סחר או שבבים' },
  deal:{ neg:'', pos:'', neu:'משפיע בעיקר על מניית החברה הנרכשת' },
  mkt:{ neg:'מניות בלחץ היום. כדאי לבדוק אם אתה מחזיק', pos:'מניות בתנועה חיובית חריגה היום', neu:'מניות בתנועה חריגה היום. כדאי לבדוק אם אתה מחזיק' },
  hack:{ neg:'פוגע באמון בפרוטוקול או בבורסה שנפגעו', pos:'', neu:'כדאי לבדוק אם הכסף שלך שם' },
  etf:{ neg:'יציאות כספים מקרנות סל = לחץ', pos:'כניסות כספים מוסדיים = תמיכה', neu:'משקף ביקוש מוסדי' },
  reg:{ neg:'הגבלות מגדילות סיכון', pos:'בהירות רגולטורית מקלה על כסף מוסדי', neu:'משפיע על אי הוודאות בענף' },
  stable:{ neg:'', pos:'', neu:'סטייבלקוינס הם הנזילות של השוק' },
  exch:{ neg:'', pos:'', neu:'משפיע על נזילות ונגישות' },
  treasury:{ neg:'', pos:'', neu:'אימוץ מרחיב ביקוש לטווח ארוך' },
  macro:{ neg:'', pos:'', neu:'קריפטו מגיב לריבית, לדולר ולמניות טכנולוגיה' },
  defi:{ neg:'', pos:'', neu:'השפעה עקיפה ואיטית על המחיר' },
  price:{ neg:'פירוק פוזיציות ממונפות מגדיל את התנודה', pos:'', neu:'מתאר מה שקרה, לא מה שיקרה' },
  general:{ neg:'', pos:'', neu:'' },
};
const TK_RE = /\(([A-Z]{1,5})\)|\$([A-Z]{1,5})\b/g;
function extras(title, key, tone) {
  const tk = [], secs = new Set();
  for (const [re, t, sec] of CO) if (re.test(title)) { if (t && !tk.includes(t)) tk.push(t); if (sec) secs.add(sec); }
  let m; while ((m = TK_RE.exec(title))) { const t = m[1] || m[2]; if (t && !tk.includes(t)) tk.push(t) } TK_RE.lastIndex = 0;
  const pct = (title.match(/(\d{1,3}(?:\.\d+)?)\s?%/) || [])[1];
  const verb = pct ? ((tone === 'neg' ? 'ירידה' : tone === 'pos' ? 'עלייה' : 'תנועה') + ' של ' + pct + '%') : '';
  const sectors = tk.length && secs.size ? [...secs].slice(0, 2).join(', ') : (SEC[key] || [...secs].join(', ') || '');
  const short = (SHORT[key] || SHORT.general); const why = short[tone] || short.neu || '';
  return { tk: tk.slice(0, 4), sectors, verb, why };
}

export function classify(item, kind) {
  const text = `${item.title || ''} ${item.desc || ''}`.slice(0, 600), t = item.title || '';
  const rule = (kind === 'crypto' ? CRYPTO : MARKET).find(r => r[2].test(t)) || (kind === 'crypto' ? CRYPTO : MARKET).find(r => r[2].test(text));
  const [key, topic, , meaning] = rule || FALLBACK[kind];
  const neg = NEG.test(t), pos = POS.test(t), tone = neg && !pos ? 'neg' : pos && !neg ? 'pos' : 'neu';
  return { key, topic, tone, meaning, ...extras(t, key, tone) };
}

// בניית רשימה: טריות, בלי כפילויות, מגבלה למקור אחד כדי שלא יציף, ממוין מהחדש לישן
export function buildHeadlines(items, kind, { maxAgeH = 24, perSrc = 4, max = 12 } = {}) {
  const seen = new Set(), cnt = {}, out = [];
  for (const i of [...items].map(x => ({ ...x, title: decode(x.title), desc: decode(x.desc) })).filter(x => x.title && x.url && x.ageH != null && x.ageH <= maxAgeH && !OFFTOPIC.test(x.title) && (kind === 'crypto' || classify(x, kind).key !== 'general')).sort((a, b) => new Date(b.date) - new Date(a.date))) {
    const k = i.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (seen.has(k)) continue;
    const src = i.src.replace(/ ·.*$/, ''); if ((cnt[src] || 0) >= perSrc) continue;
    seen.add(k); cnt[src] = (cnt[src] || 0) + 1;
    out.push({ src, title: i.title.replace(/\s+/g, ' ').trim().slice(0, 200), url: i.url, date: i.date, ...classify(i, kind) });
    if (out.length >= max) break;
  }
  return out;
}

// תרגום כותרת לעברית ("מה קרה"): שירות תרגום חינמי ללא מפתח. אם נכשל, השדה לא נוצר והתצוגה חוזרת לכותרת המקור.
// תרגום מכונה ולכן עלול להיות לא מדויק. כותרות שכבר תורגמו נלקחות מהריצה הקודמת (לפי כתובת), כדי לא להעמיס.
export async function translateHeadlines(list, oldList, get) {
  const cache = new Map((oldList || []).filter(h => h.he && h.url).map(h => [h.url, h.he]));
  for (const h of list) {
    if (cache.has(h.url)) { h.he = cache.get(h.url); continue; }
    try {
      const raw = await get('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=iw&dt=t&q=' + encodeURIComponent(h.title));
      const j = JSON.parse(raw), he = (j[0] || []).map(x => x[0]).join('').replace(/\s+/g, ' ').trim();
      if (he && /[\u0590-\u05FF]/.test(he)) h.he = he.slice(0, 220);
    } catch { }
  }
  return list;
}
