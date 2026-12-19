// בדיקת היתכנות: מניות ומדדים ישראליים דרך סיומת .TA ביאהו - המקור החופשי היחיד שנמצא (ללא API מוסדי/פונדמנטלי חינמי לישראל)
import { bars, analyzeFull } from './engine.mjs';
const SYMS = ['TA35.TA', 'TA125.TA', 'TEVA.TA', 'ICL.TA', 'POLI.TA', 'LUMI.TA', 'ESLT.TA', 'NICE.TA'];
for (const s of SYMS) {
  try {
    const r = await bars(s);
    const n = r?.bars?.length || 0;
    const last = r?.bars?.at(-1);
    console.log(`${s}: ${n} נרות, אחרון: ${last ? `${last.d} close=${last.c} vol=${last.v}` : 'אין'}`);
    if (n > 210) {
      const a = analyzeFull(r.bars, null);
      console.log(`  analyzeFull: status=${a.status} verdict=${a.verdict} combined=${a.combined} price=${a.price}`);
    } else {
      console.log('  (פחות מ-210 נרות, לא מריץ analyzeFull)');
    }
  } catch (e) {
    console.log(`${s}: שגיאה - ${e.message}`);
  }
}
