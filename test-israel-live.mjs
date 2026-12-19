// בדיקת היתכנות: מניות ומדדים ישראליים דרך סיומת .TA ביאהו - המקור החופשי היחיד שנמצא (ללא API מוסדי/פונדמנטלי חינמי לישראל)
import { bars, analyzeFull } from './engine.mjs';
const SYMS = ['^TA125.TA', 'TA125-INDEX.TA', 'TA125.TA', 'TASE.TA', 'TLV.TA'];
for (const s of SYMS) {
  try {
    const r = await bars(s);
    const n = r?.bars?.length || 0;
    const last = r?.bars?.at(-1);
    console.log(`${s}: ${n} נרות, אחרון: ${last ? `${last.d} close=${last.c} vol=${last.v}` : 'אין'}`);
  } catch (e) {
    console.log(`${s}: שגיאה - ${e.message}`);
  }
}
