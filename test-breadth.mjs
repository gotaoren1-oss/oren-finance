// בדיקת יחידה ל-breadth.mjs: נרות סינתטיים בלבד, בלי רשת
import { rvol, distributionDays, advanceDeclineVolume, breadthPct, computeBreadth } from './breadth.mjs';

let pass = 0, fail = 0;
function check(name, cond) { if (cond) pass++; else { fail++; console.log('❌', name); } }

const mkBars = n => { const out = []; let c = 100; for (let i = 0; i < n; i++) { out.push({ d: `2026-01-${String(i + 1).padStart(2, '0')}`, c, v: 1000000 }); } return out; };

// --- RVOL: נפח היום פי 3 מהממוצע ---
{
  const b = mkBars(25); b[b.length - 1].v = 3000000; // היום: פי 3 מהממוצע (שאר הימים 1,000,000)
  const r = rvol(b);
  check('RVOL מחושב נכון (פי 3)', r === 3);
}
{
  const r = rvol(mkBars(5)); // מעט מדי נתונים
  check('RVOL מחזיר null כשאין מספיק היסטוריה', r === null);
}

// --- ימי הפצה: יום ירידה חדה בנפח גבוה נספר, יום עלייה לא נספר ---
{
  const b = mkBars(30);
  // יום 20: ירידה 1% בנפח כפול מהקודם -> יום הפצה
  b[20] = { ...b[20], c: b[19].c * 0.99, v: 2000000 };
  // יום 22: ירידה 1% אבל בנפח נמוך מהקודם -> לא יום הפצה
  b[22] = { ...b[22], c: b[21].c * 0.99, v: 500000 };
  // יום 24: עלייה בנפח גבוה -> לא יום הפצה (זה לא ירידה)
  b[24] = { ...b[24], c: b[23].c * 1.02, v: 5000000 };
  const d = distributionDays(b, { window: 25 });
  check('יום ירידה בנפח גבוה נספר כיום הפצה', d.days.includes(b[20].d));
  check('יום ירידה בנפח נמוך לא נספר', !d.days.includes(b[22].d));
  check('יום עלייה לא נספר גם אם הנפח גבוה', !d.days.includes(b[24].d));
}

// --- יחס נפח עולה/יורד ---
{
  const up = mkBars(3); up[2] = { ...up[2], c: up[1].c * 1.05, v: 2000000 };
  const down = mkBars(3); down[2] = { ...down[2], c: down[1].c * 0.95, v: 1000000 };
  const ad = advanceDeclineVolume({ UP: up, DOWN: down });
  check('upV מחושב נכון', ad.upV === 2000000);
  check('downV מחושב נכון', ad.downV === 1000000);
  check('ratio מחושב נכון (2)', ad.ratio === 2);
  check('upN/downN נכונים', ad.upN === 1 && ad.downN === 1);
}

// --- אחוז מעל EMA150 ---
{
  const signals = { AAA: { checks: { above150: true } }, BBB: { checks: { above150: true } }, CCC: { checks: { above150: false } }, DDD: { checks: { above150: false } } };
  const b = breadthPct(signals);
  check('breadthPct מחושב נכון (50%)', b.pct === 50 && b.above === 2 && b.total === 4);
}
{
  const signals = { SPY: { checks: { above150: true } }, AAA: { checks: { above150: false } } };
  const b = breadthPct(signals, new Set(['SPY']));
  check('breadthPct מחריג סמלים כנדרש (ETF/מדד)', b.total === 1 && b.above === 0 && b.pct === 0);
}

// --- עטיפה מלאה computeBreadth: לא נופלת גם עם נתונים חסרים/חלקיים ---
{
  const B = { SPY: mkBars(30), QQQ: mkBars(30), AAA: mkBars(30) };
  const S = { SPY: { checks: { above150: true } }, QQQ: { checks: { above150: true } }, AAA: { checks: { above150: false } } };
  const r = computeBreadth(B, S, { excludeFromBreadth: new Set(['SPY', 'QQQ']), distributionSymbols: ['SPY', 'QQQ'] });
  check('computeBreadth מחזיר rvol לכל סמל עם מספיק נתונים', Object.keys(r.rvol).length === 3);
  check('computeBreadth מחזיר distribution ל-SPY ו-QQQ', !!r.distribution.SPY && !!r.distribution.QQQ);
  check('computeBreadth מחריג SPY/QQQ מהרוחב', r.breadth.total === 1);
}
{
  const r = computeBreadth({}, {}); // ריק לגמרי
  check('computeBreadth לא קורס על קלט ריק', r.breadth === null && Object.keys(r.rvol).length === 0);
}

console.log(`\n${pass} עברו, ${fail} נכשלו`);
if (fail) process.exit(1);
