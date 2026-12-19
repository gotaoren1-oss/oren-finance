// בדיקת יחידה ידנית למודול fundamentals.mjs, מול חברה מומצאת עם מספרים פשוטים לאימות ביד. אין כאן קריאת רשת.
import { piotroski, altmanZ, quality, scoreFundamentals } from './fundamentals.mjs';

const row = (end, start, val) => ({ form: '10-K', fp: 'FY', end, start, val, filed: end });
const gaap = (y1, y0) => ({
  Assets: { units: { USD: [row('2024-12-31', '2024-01-01', y0.a), row('2025-12-31', '2025-01-01', y1.a)] } },
  AssetsCurrent: { units: { USD: [row('2024-12-31', '2024-01-01', y0.ac), row('2025-12-31', '2025-01-01', y1.ac)] } },
  LiabilitiesCurrent: { units: { USD: [row('2024-12-31', '2024-01-01', y0.lc), row('2025-12-31', '2025-01-01', y1.lc)] } },
  Liabilities: { units: { USD: [row('2024-12-31', '2024-01-01', y0.liab), row('2025-12-31', '2025-01-01', y1.liab)] } },
  StockholdersEquity: { units: { USD: [row('2024-12-31', '2024-01-01', y0.a - y0.liab), row('2025-12-31', '2025-01-01', y1.a - y1.liab)] } },
  RetainedEarningsAccumulatedDeficit: { units: { USD: [row('2024-12-31', '2024-01-01', y0.re), row('2025-12-31', '2025-01-01', y1.re)] } },
  NetIncomeLoss: { units: { USD: [row('2024-12-31', '2024-01-01', y0.ni), row('2025-12-31', '2025-01-01', y1.ni)] } },
  OperatingIncomeLoss: { units: { USD: [row('2024-12-31', '2024-01-01', y0.ebit), row('2025-12-31', '2025-01-01', y1.ebit)] } },
  Revenues: { units: { USD: [row('2024-12-31', '2024-01-01', y0.rev), row('2025-12-31', '2025-01-01', y1.rev)] } },
  CostOfGoodsAndServicesSold: { units: { USD: [row('2024-12-31', '2024-01-01', y0.cogs), row('2025-12-31', '2025-01-01', y1.cogs)] } },
  NetCashProvidedByUsedInOperatingActivities: { units: { USD: [row('2024-12-31', '2024-01-01', y0.cfo), row('2025-12-31', '2025-01-01', y1.cfo)] } },
  PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: [row('2024-12-31', '2024-01-01', y0.capex), row('2025-12-31', '2025-01-01', y1.capex)] } },
  PaymentsForRepurchaseOfCommonStock: { units: { USD: [row('2024-12-31', '2024-01-01', y0.buy), row('2025-12-31', '2025-01-01', y1.buy)] } },
  WeightedAverageNumberOfDilutedSharesOutstanding: { units: { shares: [row('2024-12-31', '2024-01-01', y0.sh), row('2025-12-31', '2025-01-01', y1.sh)] } },
  LongTermDebtNoncurrent: { units: { USD: [row('2024-12-31', '2024-01-01', y0.ltd), row('2025-12-31', '2025-01-01', y1.ltd)] } },
});

// חברה "חזקה" לפי כל התבחינים: רווח גדל, תזרים גבוה מהרווח, חוב יורד, יחס שוטף משתפר, בלי דילול, שוליים ומחזור משתפרים
const facts = { facts: { 'us-gaap': gaap(
  { a: 1000, ac: 500, lc: 200, liab: 400, re: 300, ni: 150, ebit: 180, rev: 1200, cogs: 700, cfo: 200, capex: 50, buy: 30, sh: 95, ltd: 150 },
  { a: 900, ac: 420, lc: 210, liab: 420, re: 220, ni: 90, ebit: 120, rev: 1000, cogs: 650, cfo: 140, capex: 40, buy: 20, sh: 100, ltd: 200 },
) } };

let fails = 0;
const chk = (label, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) { fails++; console.log('✗', label, 'got', got, 'want', want); } else console.log('✓', label); };

const pio = piotroski(facts);
chk('piotroski score 9/9 (חברה חזקה בכל המבחנים)', pio.score, 9);
chk('piotroski max = 9 מבחנים זמינים', pio.max, 9);
chk('piotroski label', pio.label, 'חזק מאוד');

const zNoMcap = altmanZ(facts, null);
// ביד: x1=(500-200)/1000=.3 x2=300/1000=.3 x3=180/1000=.18 x5=1200/1000=1.2 ; z=1.2*.3+1.4*.3+3.3*.18+1*1.2=2.574
chk('Altman Z בלי שווי שוק (4 רכיבים)', zNoMcap.z, 2.57);
chk('Altman Z zone בלי שווי שוק = אפור', zNoMcap.zone, 'אפור');
chk('Altman Z hasMarketCap=false', zNoMcap.hasMarketCap, false);

const zMcap = altmanZ(facts, 5000);
// ביד: x4=5000/400=12.5 ; z = 2.574 + .6*12.5 = 2.574+7.5=10.074
chk('Altman Z עם שווי שוק גבוה (תוספת x4)', zMcap.z, 10.07);
chk('Altman Z zone עם שווי שוק = בטוח', zMcap.zone, 'בטוח');

// שווי שוק משוחזר כ-price*מניות מדוללות (95), לצורך בדיקת scoreFundamentals/quality דרך price ולא דרך marketCap ישירות
const PRICE = 5000 / 95;
const q = quality(facts, 5000);
chk('רווחיות גולמית (GP/Assets) = 0.5', q.grossProfitability, 0.5);
chk('FCF = CFO-capex = 150', q.fcf, 150);
chk('FCF yield על נכסים = 0.15', q.fcfYieldAssets, 0.15);
chk('FCF yield על שווי שוק = 0.03', q.fcfYieldMcap, 0.03);
chk('accrual ratio שלילי (תזרים גבוה מהרווח, איכות טובה)', +q.accrualRatio.toFixed(2), -0.05);
chk('חוב/נכסים = 0.15', q.debtToAssets, 0.15);
chk('שינוי מניות = -5% (רכישה עצמית נטו)', +q.shareChangePct.toFixed(1), -5);

const full = scoreFundamentals(facts, PRICE);
chk('אין דגלים אדומים/צהובים בחברה חזקה', full.flags.length, 0);
chk('יש לפחות 3 נקודות חיוביות', full.good.length >= 3, true);
chk('כיסוי מלא (3/3: piotroski+altman+gp)', full.coverage, 3);
chk('שווי שוק מחושב נכון מ-price×מניות', Math.round(full.marketCap), 5000);

// --- מקרה שני: חברה חלשה (מדללת, ממונפת, תזרים נמוך מהרווח) כדי לוודא שהדגלים נדלקים ---
const weak = { facts: { 'us-gaap': gaap(
  { a: 1000, ac: 300, lc: 350, liab: 800, re: 50, ni: 40, ebit: 30, rev: 900, cogs: 700, cfo: 10, capex: 20, buy: 0, sh: 120, ltd: 600 },
  { a: 950, ac: 320, lc: 300, liab: 700, re: 60, ni: 45, ebit: 40, rev: 880, cogs: 660, cfo: 60, capex: 20, buy: 0, sh: 100, ltd: 500 },
) } };
const pioW = piotroski(weak), zW = altmanZ(weak, 200), fullW = scoreFundamentals(weak, 200 / 120);
chk('חברה חלשה: ציון Piotroski נמוך', pioW.score <= 3, true);
chk('חברה חלשה: Altman Z במצוקה', zW.zone, 'מצוקה');
chk('חברה חלשה: יש דגל אדום (level 2) לפחות אחד', fullW.flags.some(f => f.level === 2), true);
chk('חברה חלשה: יש דגל דילול מניות', fullW.flags.some(f => f.text.includes('דילול')), true);

// --- חברה שלא מתייגת Liabilities ישירות (כמו אינטל בפועל): x4 צריך להיגזר מ-Assets-Equity ---
const noLiabFacts = JSON.parse(JSON.stringify(facts)); delete noLiabFacts.facts['us-gaap'].Liabilities;
const zFallback = altmanZ(noLiabFacts, 5000);
chk('Altman Z: גזירת Liabilities מ-Assets-Equity כש-Liabilities חסר', zFallback.z, zMcap.z);
chk('Altman Z: hasMarketCap=true גם בגזירה (התיקון לבאג אינטל)', zFallback.hasMarketCap, true);

console.log(fails ? `\n${fails} בדיקות נכשלו` : '\nכל הבדיקות עברו ✔');
process.exit(fails ? 1 : 0);
