// FALILO · מסלולי מיטב דש (אמיתיים, מהאתר הרשמי meitav.co.il) + מנוע המלצת תמהיל
// שימוש: MEITAV.tracks('gm'|'pen'|'hs'), MEITAV.mix(product, riskId, marketCtx)
// המספרים הם מספרי קופה/קרן רשמיים כפי שמופיעים באתר מיטב דש, לאימות עצמי של המשתמש.
(function(global){
"use strict";

const TRACKS = {
  // קופת גמל להשקעה
  gm: {
    label: 'קופת גמל להשקעה',
    equity:   [['מיטב גמל להשקעה – מניות',7860], ['מיטב גמל להשקעה עוקב מדדי מניות',7867], ['מיטב גמל להשקעה עוקב מדד S&P500',13259], ['מיטב גמל להשקעה קיימות',14270], ['מיטב גמל להשקעה משולב סחיר',15349], ['מיטב גמל להשקעה מניות סחיר',15350]],
    general:  [['מיטב גמל להשקעה כללי',7978], ['מיטב גמל להשקעה עוקב מדדים גמיש',7979], ['מיטב גמל להשקעה – הלכה',7863]],
    upTo25:   [['מיטב גמל להשקעה אשראי ואג"ח עם מניות (עד 25% מניות)',7980], ['מיטב גמל להשקעה סחיר אג"ח עם מניות (עד 25% מניות)',15348], ['מיטב גמל להשקעה עוקב מדדי אג"ח עם מניות (עד 25% מניות)',15351]],
    noStocks: [['מיטב גמל להשקעה כספי (שקלי)',7861], ['מיטב גמל להשקעה אג"ח סחיר',15347], ['מיטב גמל להשקעה אשראי ואג"ח',7862], ['מיטב גמל להשקעה אג"ח ממשלות',15472]],
  },
  // קרן השתלמות
  hs: {
    label: 'קרן השתלמות',
    equity:   [['מיטב השתלמות מניות',883], ['מיטב השתלמות עוקב מדד S&P500',13245], ['מיטב השתלמות מניות סחיר',15352], ['מיטב השתלמות משולב סחיר',15355], ['מיטב השתלמות עוקב מדדי מניות',15356], ['מיטב השתלמות קיימות',15358]],
    general:  [['מיטב השתלמות מסלול כללי',880], ['מיטב השתלמות עוקב מדדים גמיש',481], ['מיטב השתלמות הלכה',768]],
    upTo25:   [['מיטב השתלמות אשראי ואג"ח עם מניות (עד 25% מניות)',8885], ['מיטב השתלמות סחיר אג"ח עם מניות (עד 25% מניות)',15354], ['מיטב השתלמות עוקב מדדי אג"ח עם מניות (עד 25% מניות)',15357]],
    noStocks: [['מיטב השתלמות כספי (שקלי)',1370], ['מיטב השתלמות אג"ח סחיר',15353], ['מיטב השתלמות אשראי ואג"ח',1240], ['מיטב השתלמות מסלול אג"ח ממשלתי',1387]],
  },
  // פנסיה מקיפה (למיטב דש יש גם "פנסיה כללית" - כאן מוצגים מסלולי פנסיה מקיפה, הנפוצים יותר)
  pen: {
    label: 'פנסיה מקיפה',
    equity:   [['מיטב מקיפה מסלול מניות',2105], ['מיטב פנסיה מקיפה עוקב מדד S&P500',13260], ['מיטב פנסיה מקיפה עוקב מדדי מניות',1589], ['מיטב מקיפה משולב סחיר',14259], ['מיטב מקיפה קיימות',14261], ['מיטב פנסיה מקיפה מניות סחיר',15360]],
    general:  [['מיטב מקיפה הלכה (עד 50% מניות)',2156]],
    upTo25:   null, // לא קיימת קטגוריה נפרדת כזו בפנסיה המקיפה של מיטב - יש "עד 50% מניות" בלבד
    noStocks: [['מיטב פנסיה מקיפה אשראי ואג"ח',2104], ['מיטב פנסיה מקיפה אג"ח סחיר',15359]],
    note: 'במיטב פנסיה מקיפה אין כרגע מסלול "כללי" גנרי נפרד (למעט הלכה, שהוא מסלול הלכתי) - ההמלצה למאוזן משלבת בין מנייתי לללא מניות.'
  }
};

// תמהיל בסיס לפי רמת סיכון, לפני התאמת שוק (ב-%, סכום = 100)
function baseMix(prod, riskId){
  const hasUp25 = !!TRACKS[prod].upTo25, hasGeneral = TRACKS[prod].general && TRACKS[prod].general.length;
  if (prod === 'pen') {
    if (riskId === 's') return {noStocks:85, equity:15};
    if (riskId === 'h') return {equity:90, noStocks:10};
    return {noStocks:55, equity:45}; // מאוזן - בלי "כללי" אמיתי, תמהיל משולב
  }
  // gm / hs
  if (riskId === 's') return {noStocks:70, upTo25:30};
  if (riskId === 'h') return {equity:80, general:20};
  return {general:45, upTo25:35, equity:20}; // מאוזן
}

// התאמת שוק: מצטמצם/מתרחב באג רבעוני לפי מד המשבר ומגמת המדדים הידועים באתר
function marketTilt(mix, ctx){
  ctx = ctx || {};
  const crisisScore = ctx.crisisScore ?? null, trendUp = ctx.trendUp ?? null; // trendUp: כמה דגלי מגמה חיוביים (0-2) מתוך market.trend
  const riskiest = mix.equity != null ? 'equity' : (mix.upTo25 != null ? 'upTo25' : null);
  const safest = mix.noStocks != null ? 'noStocks' : (mix.general != null ? 'general' : null);
  if (!riskiest || !safest || riskiest === safest) return {mix: {...mix}, tilt:'none', why:''};
  const out = {...mix};
  let tilt = 'none', why = '';
  if (crisisScore != null && (crisisScore >= 40)) {
    const shift = Math.min(10, out[riskiest] - 10 > 0 ? 10 : Math.max(0, out[riskiest]-5));
    if (shift > 0) { out[riskiest] -= shift; out[safest] += shift; tilt = 'off'; why = `מד המשבר הנוכחי (${crisisScore}) מוגבר, ולכן המערכת מטה את התמהיל ${shift} נקודות אחוז לכיוון הזהיר יותר`; }
  } else if (crisisScore != null && crisisScore <= 10 && trendUp != null && trendUp >= 1) {
    const shift = Math.min(5, out[safest] - 5 > 0 ? 5 : Math.max(0, out[safest]-5));
    if (shift > 0) { out[safest] -= shift; out[riskiest] += shift; tilt = 'on'; why = `מד המשבר נמוך (${crisisScore}) והמגמה הטכנית של המדדים חיובית, ולכן המערכת מטה את התמהיל ${shift} נקודות אחוז לכיוון הצמיחה`; }
  }
  return {mix: out, tilt, why};
}

function pickFund(list){ return list && list.length ? list[0] : null; } // הראשון ברשימה = ברירת המחדל המוצגת למשתמש

function recommend(prod, riskId, ctx){
  const p = TRACKS[prod]; if (!p) return null;
  const base = baseMix(prod, riskId);
  const {mix, tilt, why} = marketTilt(base, ctx);
  const lines = Object.keys(mix).filter(k=>mix[k]>0).sort((a,b)=>mix[b]-mix[a]).map(k=>{
    const fund = pickFund(p[k]);
    const catLabel = {equity:'מנייתי', general:'כללי/מאוזן', upTo25:'עד 25% מניות', noStocks:'ללא מניות (סולידי)'}[k];
    return {cat:k, catLabel, pct: mix[k], fund: fund ? {name:fund[0], num:fund[1]} : null};
  });
  return {product: prod, productLabel: p.label, riskId, mix, lines, tilt, why, note: p.note || null};
}

global.MEITAV = { TRACKS, recommend, baseMix, marketTilt };
})(window);
