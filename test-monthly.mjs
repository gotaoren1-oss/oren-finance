// בדיקת יחידה ל-monthly.mjs: נרות סינתטיים בלבד, בלי רשת
import { sma, swingPoints, nearestLevels, monthlyEscape } from './monthly.mjs';

let pass = 0, fail = 0;
function check(name, cond) { if (cond) pass++; else { fail++; console.log('❌', name); } }

const mkMonth = (d, c, h, l) => ({ d, c, h: h ?? c + 1, l: l ?? c - 1, v: 1000 });

// --- SMA: ממוצע נע פשוט ---
{
  const closes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const s = sma(closes, 5);
  check('SMA null לפני שיש מספיק נתונים', s[3] === null);
  check('SMA מחושב נכון בנקודה הראשונה האפשרית (ממוצע 1..5)', s[4] === 3);
  check('SMA מחושב נכון בהמשך (ממוצע 6..10)', s[9] === 8);
}

// --- Swing points: שיא/שפל מקומי מזוהה נכון ---
{
  const bars = [
    mkMonth('2026-01', 100), mkMonth('2026-02', 105), mkMonth('2026-03', 120, 125), // שיא מקומי
    mkMonth('2026-04', 110), mkMonth('2026-05', 105),
    mkMonth('2026-06', 95, 100, 90), // שפל מקומי
    mkMonth('2026-07', 100), mkMonth('2026-08', 108),
  ];
  const { highs, lows } = swingPoints(bars, { leftBars: 2, rightBars: 2 });
  check('שיא מקומי מזוהה (מרץ)', highs.some(h => h.date === '2026-03'));
  check('שפל מקומי מזוהה (יוני)', lows.some(l => l.date === '2026-06'));
}

// --- nearestLevels: תמיכה מתחת, התנגדות מעל ---
{
  const bars = [
    mkMonth('2026-01', 100), mkMonth('2026-02', 105), mkMonth('2026-03', 120, 125),
    mkMonth('2026-04', 110), mkMonth('2026-05', 105),
    mkMonth('2026-06', 95, 100, 90),
    mkMonth('2026-07', 100), mkMonth('2026-08', 108),
  ];
  const lv = nearestLevels(bars, 103);
  check('תמיכה נמצאה מתחת למחיר', lv.support && lv.support.price < 103);
  check('התנגדות נמצאה מעל למחיר', lv.resistance && lv.resistance.price > 103);
  check('distPct לתמיכה שלילי או אפס (המחיר מעל התמיכה)', lv.support.distPct >= 0);
}

// --- monthlyEscape: תרחיש אזהרה מלאה (מתחת ל-SMA, שפל 3 חודשים, קרוב לתמיכה) ---
{
  // 11 חודשים: ה-10 הראשונים יורדים בהדרגה מ-120 ל-101 (SMA יורד יחד), החודש ה-11 קורס ל-95 (מתחת לממוצע, שפל 3 חודשים, וקרוב לשפל קודם בתור תמיכה)
  const bars = [];
  for (let i = 0; i < 10; i++) bars.push(mkMonth(`m${i}`, 120 - i * 2));
  bars.push(mkMonth('m10', 95, 97, 94)); // קריסה
  const e = monthlyEscape(bars, { smaLen: 10, lowLookback: 3 });
  check('belowSma מזוהה נכון', e.belowSma === true);
  check('threeMoLow מזוהה נכון', e.threeMoLow === true);
  check('escapeScore לפחות 2 (אזהרה)', e.escapeScore >= 2);
  check('label = אזהרה', e.label === 'אזהרה');
}

// --- monthlyEscape: תרחיש תקין (מעל הממוצע, לא בשפל) ---
{
  const bars = [];
  for (let i = 0; i < 10; i++) bars.push(mkMonth(`m${i}`, 100 + i * 2));
  bars.push(mkMonth('m10', 125)); // ממשיך לעלות
  const e = monthlyEscape(bars, { smaLen: 10, lowLookback: 3 });
  check('מגמת עלייה: belowSma = false', e.belowSma === false);
  check('מגמת עלייה: label = תקין', e.label === 'תקין');
}

// --- monthlyEscape: מחזיר null כשאין מספיק נתונים ---
{
  const bars = [mkMonth('m0', 100), mkMonth('m1', 101)];
  check('null כשאין מספיק חודשים', monthlyEscape(bars, { smaLen: 10 }) === null);
}

console.log(`\n${pass} עברו, ${fail} נכשלו`);
if (fail) process.exit(1);
