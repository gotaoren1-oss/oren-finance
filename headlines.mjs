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

export function classify(item, kind) {
  const text = `${item.title || ''} ${item.desc || ''}`.slice(0, 600), t = item.title || '';
  const rule = (kind === 'crypto' ? CRYPTO : MARKET).find(r => r[2].test(t)) || (kind === 'crypto' ? CRYPTO : MARKET).find(r => r[2].test(text));
  const [key, topic, , meaning] = rule || FALLBACK[kind];
  const neg = NEG.test(t), pos = POS.test(t), tone = neg && !pos ? 'neg' : pos && !neg ? 'pos' : 'neu';
  return { key, topic, tone, meaning };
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
