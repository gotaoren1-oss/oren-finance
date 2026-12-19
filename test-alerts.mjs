import { computeAlerts } from './alerts.mjs';
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };

// 1. מניה חזקה בלי שום דגל - לא אמורה להופיע
{
  const S = { GOOD: { status: 'green', verdict: 'חזק', cross: { state: 'golden', daysAgo: 5 } } };
  const r = computeAlerts(S, {}, {}, {});
  ok('strong stock not flagged', !r.items.GOOD);
}

// 2. מניה עם סטטוס אדום בלבד - warn, סיבה אחת
{
  const S = { BAD1: { status: 'red', verdict: 'ניטרלי', cross: { state: 'golden' } } };
  const r = computeAlerts(S, {}, {}, {});
  ok('single red flag => warn', r.items.BAD1?.level === 'warn');
  ok('single red flag => 1 reason', r.items.BAD1?.reasons.length === 1);
}

// 3. שני דגלים קשים -> severe
{
  const S = { BAD2: { status: 'red', verdict: 'חלש', cross: { state: 'golden' } } };
  const r = computeAlerts(S, {}, {}, {});
  ok('two hard flags => severe', r.items.BAD2?.level === 'severe');
  ok('two hard flags => 2 reasons', r.items.BAD2?.reasons.length === 2);
}

// 4. חציית מוות טרייה (<=15 יום) מזוהה, ישנה (>15 יום) לא
{
  const S = {
    FRESH: { status: 'green', verdict: 'חזק', cross: { state: 'death', daysAgo: 5 } },
    OLD:   { status: 'green', verdict: 'חזק', cross: { state: 'death', daysAgo: 90 } }
  };
  const r = computeAlerts(S, {}, {}, {});
  ok('fresh death cross flagged', !!r.items.FRESH);
  ok('old death cross not flagged', !r.items.OLD);
}

// 5. Altman מצוקה
{
  const S = { DIST: { status: 'green', verdict: 'חזק', cross: {} } };
  const fundamentals = { items: { DIST: { altman: { zone: 'מצוקה', z: 0.8 } } } };
  const r = computeAlerts(S, {}, fundamentals, {});
  ok('altman distress flagged', !!r.items.DIST);
  ok('altman distress reason text', r.items.DIST.reasons[0].includes('מצוקה'));
}

// 6. נכשל כמעט בכל קריטריוני leaders
{
  const S = { WEAKLD: { status: 'green', verdict: 'חזק', cross: {} } };
  const leaders = { items: { WEAKLD: { score: 1, max: 7 } } };
  const r = computeAlerts(S, {}, {}, leaders);
  ok('weak leader score flagged', !!r.items.WEAKLD);
}

// 7. קרוב לתמיכה חודשית (soft) - level 'watch', לא severe/warn
{
  const S = { NEARSUP: { status: 'green', verdict: 'חזק', cross: {} } };
  const monthly = { stocks: { NEARSUP: { support: { price: 100, distPct: 1.5 } } } };
  const r = computeAlerts(S, monthly, {}, {});
  ok('near support => watch level', r.items.NEARSUP?.level === 'watch');
}
// רחוק מתמיכה - לא מסומן
{
  const S = { FARSUP: { status: 'green', verdict: 'חזק', cross: {} } };
  const monthly = { stocks: { FARSUP: { support: { price: 100, distPct: 25 } } } };
  const r = computeAlerts(S, monthly, {}, {});
  ok('far from support not flagged', !r.items.FARSUP);
}

// 8. excludeKeys מדלג
{
  const S = { SPY: { status: 'red', verdict: 'חלש', cross: {} } };
  const r = computeAlerts(S, {}, {}, {}, { excludeKeys: new Set(['SPY']) });
  ok('excluded key skipped', !r.items.SPY);
}

// 9. marketWarn מזהה SPY/QQQ באזהרה חודשית
{
  const monthly = { market: { SPY: { label: 'אזהרה' }, QQQ: { label: 'תקין' } } };
  const r = computeAlerts({}, monthly, {}, {});
  ok('market warn detects SPY only', r.marketWarn.length === 1 && r.marketWarn[0] === 'SPY');
}

// 10. n תואם למספר הפריטים
{
  const S = { A: { status: 'red', verdict: 'ניטרלי', cross: {} }, B: { status: 'green', verdict: 'חזק', cross: {} } };
  const r = computeAlerts(S, {}, {}, {});
  ok('n matches items count', r.n === Object.keys(r.items).length && r.n === 1);
}

console.log(`\n${pass} עברו, ${fail} נכשלו`);
process.exit(fail ? 1 : 0);
