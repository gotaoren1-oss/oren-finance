// בדיקת יחידה ל-insider.mjs: פיקסצ'ר XML תחבירי של Form 4 אמיתי (ללא רשת), בלי נתונים ממשיים
import { scoreInsider, parseForm4 } from './insider.mjs';

let pass = 0, fail = 0;
function check(name, cond) { if (cond) { pass++; } else { fail++; console.log('❌', name); } }

// --- פענוח XML: בדיקה ישירה של הפונקציה הפנימית דרך require מחדש של הקובץ עם parseForm4 מיוצא זמנית ---
// מכיוון ש-parseForm4 לא מיוצאת, בודקים אותה דרך תוצאת scoreInsider על טרנזקציות שנבנו ידנית בפורמט הפלט שלה (לפני השינוי: נבדוק גם פענוח XML אמיתי בנפרד)
const buyTxn = (owner, role, date, shares, price, code = 'P', ad = 'A') => ({ ticker: 'TEST', owner, role, isOfficer: role !== 'דירקטור', isDirector: role === 'דירקטור', isTenPct: false, code, codeHe: code, ad, shares, price, value: Math.round(shares * price), date, filed: date, url: 'https://example.com/' });

// --- תרחיש 1: קנייה מצטברת (2 מדווחים שונים קנו ב-30 יום) ---
{
  const txns = [buyTxn('Jane Doe', 'CEO', '2026-12-01', 1000, 50), buyTxn('John Roe', 'דירקטור', '2026-12-10', 500, 52)];
  const s = scoreInsider(txns, { clusterDays: 30 });
  check('קנייה מצטברת מזוהה כש-2 מדווחים שונים קנו', s.clusterBuy === true);
  check('distinctBuyers90d = 2', s.distinctBuyers90d === 2);
  check('buyUSD מחושב נכון (1000*50 + 500*52)', s.buyUSD === 1000 * 50 + 500 * 52);
  check('good מכיל הודעת קנייה מצטברת', s.good.some(g => g.includes('קנייה מצטברת')));
}

// --- תרחיש 2: קונה יחיד, לא אמור להיחשב קלאסטר ---
{
  const txns = [buyTxn('Jane Doe', 'CEO', '2026-12-01', 1000, 50)];
  const s = scoreInsider(txns, { clusterDays: 30 });
  check('קונה יחיד: אין קלאסטר', s.clusterBuy === false);
  check('distinctBuyers90d = 1', s.distinctBuyers90d === 1);
}

// --- תרחיש 3: רכישה בודדת גדולה (מעל הסף) ---
{
  const txns = [buyTxn('Big Buyer', 'CEO', '2026-12-01', 10000, 50)]; // $500,000
  const s = scoreInsider(txns, { bigBuyUSD: 100000 });
  check('רכישה בודדת גדולה מזוהה', s.bigBuys.length === 1);
  check('good מכיל רכישה בודדת גדולה', s.good.some(g => g.includes('רכישה בודדת גדולה')));
}

// --- תרחיש 4: רק מכירות, אין רכישות ---
{
  const txns = [buyTxn('Seller', 'CFO', '2026-12-01', 2000, 60, 'S', 'D')];
  const s = scoreInsider(txns);
  check('מזהה רק מכירות', s.flags.some(f => f.includes('רק מכירות')));
  check('buyUSD = 0', s.buyUSD === 0);
  check('sellUSD מחושב נכון', s.sellUSD === 2000 * 60);
}

// --- תרחיש 5: קוד M (מימוש אופציה) לא נספר כרכישה בשוק הפתוח ---
{
  const txns = [buyTxn('Exerciser', 'CTO', '2026-12-01', 5000, 1, 'M', 'A')];
  const s = scoreInsider(txns);
  check('מימוש אופציה (M) לא נחשב רכישת שוק', s.buys.length === 0);
}

// --- תרחיש 6: פענוח XML אמיתי מול פיקסצ'ר תחבירי של Form 4 ---
{
  const fixture = `<?xml version="1.0"?>
<ownershipDocument>
  <issuer><issuerCik>0000320193</issuerCik><issuerTradingSymbol>TEST</issuerTradingSymbol></issuer>
  <reportingOwner>
    <reportingOwnerId><rptOwnerCik>0001234567</rptOwnerCik><rptOwnerName>Jane Q. Doe</rptOwnerName></reportingOwnerId>
    <reportingOwnerRelationship><isDirector>0</isDirector><isOfficer>1</isOfficer><isTenPercentOwner>0</isTenPercentOwner><officerTitle>Chief Executive Officer</officerTitle></reportingOwnerRelationship>
  </reportingOwner>
  <nonDerivativeTable>
    <nonDerivativeTransaction>
      <transactionDate><value>2026-12-05</value></transactionDate>
      <transactionCoding><transactionFormType>4</transactionFormType><transactionCode>P</transactionCode><equitySwapInvolved>0</equitySwapInvolved></transactionCoding>
      <transactionAmounts>
        <transactionShares><value>1500</value></transactionShares>
        <transactionPricePerShare><value>123.45</value></transactionPricePerShare>
        <transactionAcquiredDisposedCode><value>A</value></transactionAcquiredDisposedCode>
      </transactionAmounts>
      <postTransactionAmounts><sharesOwnedFollowingTransaction><value>50000</value></sharesOwnedFollowingTransaction></postTransactionAmounts>
    </nonDerivativeTransaction>
  </nonDerivativeTable>
</ownershipDocument>`;
  // משתמשים בפונקציית הפענוח האמיתית מהמודול עצמו, לא בשכפול שלה, כדי שהבדיקה תתפוס רגרסיות אמיתיות
  const res = parseForm4(fixture, { ticker: 'TEST', filed: '2026-12-05', url: 'https://example.com/' });
  check('נמצאה בדיוק עסקה אחת', res.length === 1);
  const t0 = res[0] || {};
  check('owner name מופק נכון מה-XML', t0.owner === 'Jane Q. Doe');
  check('role מזוהה כתפקיד הקצין (isOfficer)', t0.isOfficer === true && t0.role === 'Chief Executive Officer');
  check('transactionCode מופק נכון (P)', t0.code === 'P');
  check('acquiredDisposedCode מופק נכון (A), גם כשהוא מקונן ב-value', t0.ad === 'A');
  check('shares מופק נכון מתוך ערך מקונן', t0.shares === 1500);
  check('price מופק נכון מתוך ערך מקונן', t0.price === 123.45);
  check('value מחושב נכון (shares*price)', t0.value === Math.round(1500 * 123.45));
}

console.log(`\n${pass} עברו, ${fail} נכשלו`);
if (fail) process.exit(1);
