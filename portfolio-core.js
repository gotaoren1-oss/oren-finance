/* FALILO · portfolio-core.js
   לוגיקת חישוב טהורה של התיק האישי, בלי DOM ובלי רשת. נטענת בדף ונבדקת ב-Node.
   מודל נתונים (v2):
     trades:   { id, t, side:'buy'|'sell', px, qty, date, fee?, reason, custom?, note?, meaning?, snap? }
     splits:   { id, t, date, num, den }   // num מניות חדשות מכל den ישנות. 1:3 = פיצול הפוך, 2:1 = פיצול רגיל
     deposits: { id, date, type:'in'|'out', ils, rate }   // סכום בשקלים ושער ההמרה בפועל
   כללים: ממוצע משוקלל. עמלה לכל עסקה. פיצול חל על עסקאות שתאריכן לפני תאריך הפיצול. */
(function (g) {
  'use strict';
  const EPS = 1e-3;
  const feeOf = (t, DB) => t.fee ?? DB.fee ?? 0;
  const byDate = (a, b) => a.date.localeCompare(b.date) || a.id - b.id;
  const num = (x, d = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

  function normalize(DB) { DB = DB && typeof DB === 'object' ? DB : {}; DB.v = 2; DB.fee ??= 7; DB.minProfit ??= 5; DB.trades ||= []; DB.splits ||= []; DB.deposits ||= []; return DB; }
  // מכפיל הכמות של עסקה בתאריך date, לפי כל הפיצולים שאחריו
  const factor = (DB, t, date) => DB.splits.filter(s => s.t === t && s.date > date).reduce((a, s) => a * s.num / s.den, 1);

  function calc(DB, PX = {}) {
    const H = {}, cycles = [];
    for (const tr of [...DB.trades].sort(byDate)) {
      const h = H[tr.t] ||= { t: tr.t, qty: 0, cost: 0, real: 0, spent: 0, got: 0, fees: 0, first: tr.date, trades: [], cyc: null, splits: DB.splits.filter(s => s.t === tr.t).sort((a, b) => a.date.localeCompare(b.date)) };
      const f = factor(DB, tr.t, tr.date), q = tr.qty * f, fee = feeOf(tr, DB), gross = tr.px * tr.qty;
      h.trades.push({ ...tr, fee, f, aq: q, ap: tr.px / f }); h.fees += fee;
      if (tr.side === 'buy') {
        if (h.qty <= EPS) h.cyc = { t: tr.t, buys: [], sells: [], cost: 0, proceeds: 0, start: tr.date };
        const c = gross + fee; h.cost += c; h.qty += q; h.spent += c; h.cyc.buys.push({ ...tr, fee, aq: q }); h.cyc.cost += c;
      } else {
        const sq = Math.min(q, h.qty), avg = h.qty > 0 ? h.cost / h.qty : 0, pr = gross * (q ? sq / q : 0) - fee, cb = avg * sq;
        h.real += pr - cb; h.cost -= cb; h.qty -= sq; h.got += pr;
        if (h.cyc) { h.cyc.sells.push({ ...tr, fee, aq: sq }); h.cyc.proceeds += pr; }
        if (h.qty <= EPS && h.cyc) { // הפוזיציה נסגרה: מחזור שלם
          h.real -= h.cost; h.cost = 0; h.qty = 0; const c = h.cyc;
          c.end = tr.date; c.pl = c.proceeds - c.cost; c.pct = c.cost ? c.pl / c.cost * 100 : 0;
          c.days = Math.max(0, Math.round((new Date(c.end) - new Date(c.start)) / 864e5)); c.lastSellAp = tr.px / f;
          cycles.push(c); h.cyc = null;
        }
      }
    }
    const all = Object.values(H);
    for (const h of all) {
      const p = PX[h.t]?.price;
      h.price = p ?? null; h.day = PX[h.t]?.chg ?? null; h.avg = h.qty > 0 ? h.cost / h.qty : 0;
      h.exit = h.qty > EPS ? (h.cost + (DB.fee ?? 0) + (DB.minProfit ?? 0)) / h.qty : null; // מחיר מכירה שבו, אחרי עמלת המכירה, נשאר רווח מינימלי; h.cost כבר כולל את עמלות הקנייה
      h.mv = p != null ? h.qty * p : null; h.unreal = h.mv != null && h.qty > 0 ? h.mv - h.cost : null;
      h.total = h.real + (h.unreal || 0); h.pct = h.spent ? h.total / h.spent * 100 : 0;
    }
    const open = all.filter(h => h.qty > 0), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
    const real = sum(all, h => h.real), unr = sum(open, h => h.unreal || 0);
    return {
      all, open, closed: all.filter(h => h.qty <= 0), cycles: cycles.sort((a, b) => b.end.localeCompare(a.end) || b.start.localeCompare(a.start)),
      totals: { inv: sum(open, h => h.cost), mv: sum(open, h => h.mv ?? h.cost), unr, real, total: real + unr, spent: sum(all, h => h.spent), fees: sum(all, h => h.fees), unpriced: open.filter(h => h.price == null).length },
    };
  }

  // האם עסקה יוצרת יתרה שלילית באיזשהו שלב (מכירה ביותר ממה שהחזקת)
  function validate(DB) {
    const q = {};
    for (const tr of [...DB.trades].sort(byDate)) {
      const a = tr.qty * factor(DB, tr.t, tr.date), had = q[tr.t] || 0; q[tr.t] = had + (tr.side === 'buy' ? a : -a);
      if (q[tr.t] < -0.01) return { t: tr.t, date: tr.date, have: Math.max(0, had), need: a };
    }
    return null;
  }

  // כסף בתיק ושער דולר-שקל. rate = השער הנוכחי. פירוק: רווח מהמניות + רווח מהשער + שער ממומש במשיכות
  function fxCalc(DB, C, rate) {
    let usd = 0, ils = 0, fxReal = 0, inIls = 0, outIls = 0;
    for (const d of [...DB.deposits].sort(byDate)) {
      const u = d.ils / d.rate;
      if (d.type === 'out') { const avg = usd > 0 ? ils / usd : d.rate; fxReal += (d.rate - avg) * u; usd -= u; ils -= avg * u; outIls += d.ils; }
      else { usd += u; ils += d.ils; inIls += d.ils; }
    }
    let net = 0; for (const t of DB.trades) { const g = t.px * t.qty, f = feeOf(t, DB); net += t.side === 'buy' ? -(g + f) : g - f; }
    const cash = usd + net, total = cash + C.totals.mv, G = total - usd, avg = usd > 0 ? ils / usd : null;
    const r = { has: DB.deposits.length > 0, usd, ils, avg, cash, openVal: C.totals.mv, total, G, rate: rate || null, fxReal, inIls, outIls, negative: cash < -0.5 };
    if (r.has && rate) { r.stockIls = G * rate; r.fxIls = avg ? usd * (rate - avg) : 0; r.totalIls = r.stockIls + r.fxIls + fxReal; r.valueIls = total * rate; }
    return r;
  }

  // עובדות על שינוי הפוזיציה של מניה בעקבות עסקה (לטקסט המשמעות)
  function positionFacts(DBb, DBa, tr, PX = {}) {
    const get = (DB) => calc(DB, PX).all.find(h => h.t === tr.t), b = get(DBb), a = get(DBa), cb = calc(DBb, PX).cycles.length, ca = calc(DBa, PX);
    const f = factor(DBa, tr.t, tr.date), q = tr.qty * f;
    return {
      qB: b?.qty || 0, qA: a?.qty || 0, avgB: b?.avg || 0, avgA: a?.avg || 0, aq: q, realDelta: (a?.real || 0) - (b?.real || 0),
      basis: (b?.avg || 0) * q, closed: ca.cycles.length > cb ? ca.cycles.find(c => c.t === tr.t && c.end === tr.date) || null : null,
    };
  }

  // ניתוח עסקאות שנסגרו. מחזיר סטטיסטיקה ומשפטים לפי כללים (לא תחזיות)
  function insights(C, DB, PX = {}) {
    const cy = C.cycles, n = cy.length, wins = cy.filter(c => c.pl > 0), losses = cy.filter(c => c.pl < 0), mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
    const s = { n, wins: wins.length, losses: losses.length, wr: n ? wins.length / n * 100 : 0, avgWin: mean(wins.map(c => c.pct)), avgLoss: mean(losses.map(c => c.pct)), total: cy.reduce((a, c) => a + c.pl, 0), avgDays: mean(cy.map(c => c.days)), avg: mean(cy.map(c => c.pct)), best: cy.slice().sort((a, b) => b.pct - a.pct)[0] || null, worst: cy.slice().sort((a, b) => a.pct - b.pct)[0] || null, fees: cy.reduce((a, c) => a + [...c.buys, ...c.sells].reduce((x, t) => x + t.fee, 0), 0), cost: cy.reduce((a, c) => a + c.cost, 0) };
    const out = []; if (!n) return { s, out };
    if (n < 5) out.push({ tone: 'wt', text: `יש עד כה ${n} ${n === 1 ? 'עסקה סגורה' : 'עסקאות סגורות'}, ולכן המסקנות כאן הן תצפיות ראשוניות ולא מגמה.` });
    out.push({ tone: s.avg >= 0 ? 'ok' : 'bad', text: `ממוצע לעסקה סגורה: ${s.avg >= 0 ? '+' : ''}${num(s.avg)}%, אחוז הצלחה ${num(s.wr, 0)}% (${s.wins} מתוך ${n}).` });
    if (wins.length && losses.length) {
      const L = Math.abs(s.avgLoss);
      out.push(s.avgWin >= L ? { tone: 'ok', text: `כשאתה מרוויח זה בממוצע +${num(s.avgWin)}%, וכשאתה מפסיד -${num(L)}%: הרווחים גדולים מההפסדים.` }
        : { tone: 'bad', text: `ההפסד הממוצע (-${num(L)}%) גדול מהרווח הממוצע (+${num(s.avgWin)}%). שווה לבדוק אם מוכרים בהפסד מאוחר מדי.` });
      const dw = mean(wins.map(c => c.days)), dl = mean(losses.map(c => c.days));
      if (dl > dw * 1.5 && dl - dw >= 5) out.push({ tone: 'wt', text: `עסקאות מפסידות נמשכו בממוצע ${num(dl, 0)} ימים לעומת ${num(dw, 0)} ברווחיות: ההפסדים מוחזקים זמן ארוך יותר.` });
      else if (dw > dl * 1.5 && dw - dl >= 5) out.push({ tone: 'ok', text: `עסקאות רווחיות נמשכו בממוצע ${num(dw, 0)} ימים לעומת ${num(dl, 0)} במפסידות: אתה נותן לרווחים זמן ומקצר הפסדים.` });
    }
    // לפי סיבת קנייה (הסיבה של הקנייה הראשונה במחזור). מציגים רק סיבה עם 2 מחזורים ומעלה
    const R = {}; for (const c of cy) { const k = c.buys[0].reason === 'custom' ? 'custom' : c.buys[0].reason; (R[k] ||= []).push(c); }
    const rs = Object.entries(R).filter(([, a]) => a.length >= 2).map(([k, a]) => ({ k, n: a.length, avg: mean(a.map(c => c.pct)) })).sort((x, y) => y.avg - x.avg);
    if (rs.length >= 2) { const b = rs[0], w = rs.at(-1); out.push({ tone: 'in', text: `לפי סיבת הקנייה: "${g.PFC.RL[b.k] || b.k}" הניבה הכי טוב (ממוצע ${b.avg >= 0 ? '+' : ''}${num(b.avg)}% ב-${b.n} עסקאות), ו"${g.PFC.RL[w.k] || w.k}" הכי חלש (${w.avg >= 0 ? '+' : ''}${num(w.avg)}% ב-${w.n}).` }); }
    // השפעת DCA
    const d1 = cy.filter(c => c.buys.length > 1), d0 = cy.filter(c => c.buys.length === 1);
    if (d1.length >= 2 && d0.length >= 2) out.push({ tone: 'in', text: `עסקאות עם DCA: ממוצע ${num(mean(d1.map(c => c.pct)))}% (${d1.length}), בלי DCA: ${num(mean(d0.map(c => c.pct)))}% (${d0.length}).` });
    // מה קרה אחרי המכירה
    const aft = cy.map(c => ({ c, p: PX[c.t]?.price })).filter(x => x.p != null && x.c.lastSellAp > 0).map(x => (x.p / x.c.lastSellAp - 1) * 100);
    if (aft.length) { const up = aft.filter(x => x > 10).length, dn = aft.filter(x => x < -10).length;
      if (up) out.push({ tone: 'wt', text: `ב-${up} מתוך ${aft.length} מניות שנמכרו, המחיר היום גבוה ביותר מ-10% ממחיר המכירה.` });
      if (dn) out.push({ tone: 'ok', text: `ב-${dn} מתוך ${aft.length} מניות שנמכרו, המחיר היום נמוך ביותר מ-10% ממחיר המכירה: המכירה חסכה ירידה.` }); }
    if (s.cost > 0) out.push({ tone: 'in', text: `עמלות בעסקאות שנסגרו: $${num(s.fees, 2)} (${num(s.fees / s.cost * 100, 2)}% מהסכום שהושקע).` });
    return { s, out };
  }

  const BUY = [['golden', 'חציית זהב (EMA 50 מעל 200)'], ['agree', 'המקורות מסכימים'], ['ema150', 'מעל EMA 150'], ['breakout', 'פריצה'], ['analysts', 'אנליסטים חיוביים'], ['smart', 'קרנות מגדילות (13F)'], ['personal', 'סיבה אישית'], ['custom', 'כתיבה חופשית']];
  const SELL = [['death', 'חציית מוות'], ['broke150', 'שבירת EMA 150'], ['target', 'הגעה ליעד'], ['caution', 'אצלנו זהירות'], ['analysts_down', 'אנליסטים שליליים'], ['smart_sell', 'קרנות מקצצות (13F)'], ['radar', 'אירוע הנהלה (רדאר)'], ['personal', 'סיבה אישית'], ['custom', 'כתיבה חופשית']];
  const RL = Object.fromEntries([...BUY, ...SELL]);

  // דוח: סיכום קניות, מכירות, עמלות ומס משוער לכל מניה ולכל התיק, לפי טווח תאריכים (ממוצע משוקלל, כמו ב-calc)
  function report(DB, from = '', to = '9999-12-31', taxRate = 25) {
    const H = {}, per = {}, sales = [], inR = d => d >= (from || '0000-00-00') && d <= to;
    for (const tr of [...DB.trades].sort(byDate)) {
      const h = H[tr.t] ||= { qty: 0, cost: 0 }, r = per[tr.t] ||= { t: tr.t, nBuy: 0, nSell: 0, buyQty: 0, sellQty: 0, buyGross: 0, sellGross: 0, buyFees: 0, sellFees: 0, real: 0 };
      const f = factor(DB, tr.t, tr.date), q = tr.qty * f, fee = feeOf(tr, DB), gross = tr.px * tr.qty, rng = inR(tr.date);
      if (tr.side === 'buy') {
        h.cost += gross + fee; h.qty += q;
        if (rng) { r.nBuy++; r.buyQty += tr.qty; r.buyGross += gross; r.buyFees += fee; }
      } else {
        const sq = Math.min(q, h.qty), avg = h.qty > 0 ? h.cost / h.qty : 0, net = gross * (q ? sq / q : 0) - fee, cb = avg * sq;
        let pl = net - cb; h.cost -= cb; h.qty -= sq;
        if (h.qty <= EPS) { pl -= h.cost; h.cost = 0; h.qty = 0; }
        if (rng) { r.nSell++; r.sellQty += tr.qty; r.sellGross += gross; r.sellFees += fee; r.real += pl; sales.push({ id: tr.id, t: tr.t, date: tr.date, qty: tr.qty, px: tr.px, gross, fee, net, cost: net - pl, pl }); }
      }
    }
    const rows = Object.values(per).filter(r => r.nBuy || r.nSell).sort((a, b) => a.t.localeCompare(b.t));
    const sum = k => rows.reduce((s, r) => s + r[k], 0);
    const years = {};
    for (const x of sales) { const y = x.date.slice(0, 4); (years[y] ||= { y, gain: 0, loss: 0 })[x.pl >= 0 ? 'gain' : 'loss'] += x.pl; }
    const yl = Object.values(years).sort((a, b) => a.y.localeCompare(b.y)).map(o => ({ ...o, net: o.gain + o.loss, tax: Math.max(0, o.gain + o.loss) * taxRate / 100 }));
    const dep = DB.deposits.filter(d => inR(d.date)), money = { nIn: 0, nOut: 0, ilsIn: 0, ilsOut: 0, usdIn: 0, usdOut: 0 };
    for (const d of dep) { const k = d.type === 'in' ? 'In' : 'Out'; money['n' + k]++; money['ils' + k] += d.ils; money['usd' + k] += d.ils / d.rate; }
    return { rows, sales, years: yl, money, taxRate,
      tot: { nBuy: sum('nBuy'), nSell: sum('nSell'), buyGross: sum('buyGross'), sellGross: sum('sellGross'), buyFees: sum('buyFees'), sellFees: sum('sellFees'), fees: sum('buyFees') + sum('sellFees'), real: sum('real'), tax: yl.reduce((s, y) => s + y.tax, 0) } };
  }
  const api = { report, EPS, normalize, factor, calc, validate, fxCalc, positionFacts, insights, feeOf, byDate, BUY, SELL, RL };
  g.PFC = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
