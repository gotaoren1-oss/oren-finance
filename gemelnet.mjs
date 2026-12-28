// גמל-נט ופנסיה-נט: מסלולים מובילים להשוואה, אוטומטית מהמקור הרשמי
// מקור: רשות שוק ההון, ביטוח וחיסכון (משרד האוצר), דרך הפורטל הממשלתי לנתונים פתוחים data.gov.il (CKAN, ציבורי, ללא צורך במפתח)
// גמל-נט: https://data.gov.il/dataset/gemelnet · פנסיה-נט: https://data.gov.il/dataset/... (ראה RES.pension)
// כלל ברזל: אם משהו נכשל/נראה חשוד, מחזירים ok:false והקובץ הקודם (savings-data.json) נשאר כמות שהוא — בלי לערבב ישן עם חדש.

const BASE = 'https://data.gov.il/api/3/action/datastore_search';
const RES = {
  gemel: 'a30dcbea-a1d2-482c-ae29-8f781f5025fb',   // גמל-נט: קופות גמל וקרנות השתלמות
  pension: '6d47d6b5-cb08-488b-b333-f1e717b1e1bd', // פנסיה-נט: קרנות פנסיה מקיפות חדשות
};

async function latestPeriod(jget, resId) {
  const j = await jget(`${BASE}?resource_id=${resId}&limit=1&sort=${encodeURIComponent('REPORT_PERIOD desc')}`);
  return j?.result?.records?.[0]?.REPORT_PERIOD || null;
}

async function fetchAllForPeriod(jget, resId, period) {
  const out = []; let offset = 0;
  for (let guard = 0; guard < 20; guard++) { // 20×1000 = עד 20,000 רשומות, הרבה מעבר למה שצפוי לחודש אחד
    const filters = encodeURIComponent(JSON.stringify({ REPORT_PERIOD: period }));
    const j = await jget(`${BASE}?resource_id=${resId}&limit=1000&offset=${offset}&filters=${filters}`);
    const recs = j?.result?.records || [];
    out.push(...recs);
    if (recs.length < 1000) break;
    offset += 1000;
  }
  return out;
}

const fmtPeriod = p => p ? String(p).slice(0, 4) + '-' + String(p).slice(4, 6) : '';
const isMeitav = s => /מיטב/.test(s || '');

function pickLeaderAndMeitav(rows, metric = 'AVG_ANNUAL_YIELD_TRAILING_5YRS') {
  const ranked = rows.filter(r => r[metric] != null).slice().sort((a, b) => b[metric] - a[metric]);
  if (!ranked.length) return [];
  const leader = ranked[0];
  const meitav = ranked.find(r => isMeitav(r.MANAGING_CORPORATION));
  const out = [leader];
  if (meitav && meitav.FUND_ID !== leader.FUND_ID) out.push(meitav);
  return out;
}

function toTrack(r, type, period) {
  return {
    name: r.FUND_NAME, type, company: r.MANAGING_CORPORATION,
    feeBal: r.AVG_ANNUAL_MANAGEMENT_FEE ?? null,
    y3: r.AVG_ANNUAL_YIELD_TRAILING_3YRS ?? null,
    y5: r.AVG_ANNUAL_YIELD_TRAILING_5YRS ?? null,
    note: `תקופת דיווח ${fmtPeriod(period)} · נתון רשמי אוטומטי (גמל-נט/פנסיה-נט)`
  };
}

export async function collectGemelNet(jget) {
  try {
    const [gPeriod, pPeriod] = await Promise.all([latestPeriod(jget, RES.gemel), latestPeriod(jget, RES.pension)]);
    if (!gPeriod || !pPeriod) return { ok: false, detail: 'לא נמצאה תקופת דיווח אחרונה' };

    const [gRows, pRows] = await Promise.all([
      fetchAllForPeriod(jget, RES.gemel, gPeriod),
      fetchAllForPeriod(jget, RES.pension, pPeriod),
    ]);
    if (gRows.length < 50 || pRows.length < 50) return { ok: false, detail: `מעט מדי שורות (גמל ${gRows.length}, פנסיה ${pRows.length}) — ככל הנראה תקלה זמנית במקור` };

    const gGeneral = gRows.filter(r => r.TARGET_POPULATION === 'כלל האוכלוסיה' && r.SPECIALIZATION === 'כללי');
    const byClass = cls => gGeneral.filter(r => r.FUND_CLASSIFICATION === cls);

    const tracks = [
      ...pickLeaderAndMeitav(byClass('תגמולים ואישית לפיצויים')).map(r => toTrack(r, 'קופת גמל', gPeriod)),
      ...pickLeaderAndMeitav(byClass('קרנות השתלמות')).map(r => toTrack(r, 'קרן השתלמות', gPeriod)),
    ];

    // פנסיה מקיפה: לקרנות החדשות אין מסלול "כללי" אחיד — ברירת המחדל הרגולטורית היא מסלול גיל, "לבני 50 ומטה" הוא מסלול העובדים הפעילים העיקרי
    const pGeneral = pRows.filter(r => r.FUND_CLASSIFICATION === 'קרנות חדשות' && /לבני 50 ומטה/.test(r.FUND_NAME || ''));
    tracks.push(...pickLeaderAndMeitav(pGeneral).map(r => toTrack(r, 'פנסיה מקיפה', pPeriod)));

    if (tracks.length < 4) return { ok: false, detail: 'לא נמצאו מספיק מסלולים תקינים לאחר הסינון' };

    return {
      ok: true,
      updated: fmtPeriod(gPeriod),
      source: 'רשות שוק ההון, ביטוח וחיסכון — גמל-נט ופנסיה-נט, נמשך אוטומטית דרך data.gov.il (הפורטל הממשלתי לנתונים פתוחים). תשואות ברוטו, לפני דמי ניהול, ממוצע שנתי. נתוני קרן כספית/חיסכון בנק בטבלה זו הם עדכון ידני נפרד.',
      tracks,
      detail: `${tracks.length} מסלולים · גמל-נט ${fmtPeriod(gPeriod)} · פנסיה-נט ${fmtPeriod(pPeriod)}`
    };
  } catch (e) {
    return { ok: false, detail: 'שגיאה: ' + e.message };
  }
}
