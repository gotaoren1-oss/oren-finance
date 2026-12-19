// שוק ישראלי (TA-35/TA-125): נקודת כניסה עצמאית יומית, בנפרד מהצינור המהיר של 10 הדקות.
// מקור: סיומת .TA ביאהו - המקור החופשי היחיד שנמצא למחיר/נפח ישראלי (נבדק ואומת מול production אמיתי).
// אין פה API מוסדי/פונדמנטלי ישראלי חופשי (TASE סוגר לפי IP ישראלי, ומוצרי "כסף חכם" בתשלום) - מגבלה ידועה ומתועדת.
// אותו מודל טכני בדיוק כמו המניות האמריקאיות (bars+analyzeFull מ-engine.mjs) - לא פיתוח כלל חדש, רק הרחבת היקום.
import fs from 'fs';
import { bars, analyzeFull } from './engine.mjs';

const INDICES = { 'TA35.TA': 'ת"א 35', '^TA125.TA': 'ת"א 125' };
const STOCKS = {
  'TEVA.TA': 'טבע', 'ICL.TA': 'איכ"ל', 'POLI.TA': 'בנק הפועלים', 'LUMI.TA': 'בנק לאומי',
  'ESLT.TA': 'אלביט מערכות', 'NICE.TA': 'נייס'
};

export async function collectIsrael() {
  const items = {}, ok = [], bad = [];
  let benchRet = null;
  // קודם המדדים (כדי לחשב RS יחסי מול ת"א 35 למניות)
  for (const [sym, he] of Object.entries(INDICES)) {
    try {
      const r = await bars(sym);
      if (!r?.bars?.length || r.bars.length < 210) { bad.push(sym); continue; }
      const a = analyzeFull(r.bars, benchRet);
      if (sym === 'TA35.TA') benchRet = a.ret63;
      items[sym] = { he, kind: 'index', ...a };
      ok.push(sym);
    } catch { bad.push(sym); }
  }
  for (const [sym, he] of Object.entries(STOCKS)) {
    try {
      const r = await bars(sym);
      if (!r?.bars?.length || r.bars.length < 210) { bad.push(sym); continue; }
      const a = analyzeFull(r.bars, benchRet);
      items[sym] = { he, kind: 'stock', ...a };
      ok.push(sym);
    } catch { bad.push(sym); }
  }
  return { items, ok, bad, at: new Date().toISOString() };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    const r = await collectIsrael();
    let old = null; try { old = JSON.parse(fs.readFileSync('israel.json', 'utf8')); } catch {}
    // שומר מגן: אם רוב הסימולים נכשלו, נשאר הקובץ הקודם במקום לכתוב תמונה חלקית
    if (r.ok.length < Object.keys({ ...INDICES, ...STOCKS }).length * 0.5 && old) {
      console.log(`israel: רק ${r.ok.length} הצליחו מתוך ${Object.keys({ ...INDICES, ...STOCKS }).length}, נשאר הקובץ הקודם`);
      process.exit(0);
    }
    fs.writeFileSync('israel.json', JSON.stringify(r));
    console.log(`israel: ${r.ok.length} הצליחו, ${r.bad.length} נכשלו (${r.bad.join(', ') || 'אין'})`);
  })();
}
