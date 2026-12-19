// בדיקה חיה (רק בתוך GitHub Actions): שולפת נרות חודשיים אמיתיים מ-Yahoo ומריצה עליהם את מנוע התמיכה/התנגדות ואיתות המילוט
import { monthlyBars } from './engine.mjs';
import { monthlyEscape, nearestLevels } from './monthly.mjs';

const SYMS = ['SPY', 'QQQ', 'INTC'];
for (const s of SYMS) {
  const b = await monthlyBars(s);
  console.log(`--- ${s} ---`);
  if (!b) { console.log('נכשל לגמרי'); continue; }
  console.log(`נרות: ${b.length} (ראשון: ${b[0]?.d}, אחרון: ${b.at(-1)?.d})`);
  const e = monthlyEscape(b);
  console.log('escape:', JSON.stringify(e));
  console.log();
}
