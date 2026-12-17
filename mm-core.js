// FALILO · מנוע חישוב קרן כספית (מתמטיקה בלבד, ללא תחזיות). כל הנחה נבחרת על ידי המשתמש.
// מודל המס (לפי פקודת מס הכנסה, קרן נאמנות פטורה): בפדיון, 25% על הרווח הריאלי = רווח נומינלי פחות הסכום האינפלציוני.
// הסכום האינפלציוני = עלות היחידות שנמכרו × עליית המדד מיום הקנייה. המס מנוכה מתמורת הפדיון.
// מס יסף (אופציונלי, אומדן): 3% על הכנסה חייבת מעל הסף, ועוד 2% על החלק ההוני שמעל הסף.
(function (g) {
  const EPS = 1e-9;
  function surtaxOf(rg, other, o) {
    if (!o.surtax) return 0;
    const T = o.threshold || 721560, a = Math.max(0, (other || 0) + rg - T) - Math.max(0, (other || 0) - T), b = Math.max(0, rg - T);
    return 0.03 * a + 0.02 * b;
  }
  // חישוב מס על משיכה ברוטו W מתוך יתרה B ועלות C (עלות נומינלית של כל היחידות שנותרו), במדד מצטבר I
  function taxOn(W, B, C, I, o, other) {
    if (W <= 0 || B <= 0) return { rg: 0, tax: 0, sur: 0, net: Math.max(0, W) };
    W = Math.min(W, B);
    const costPart = W * C / B, nominal = W - costPart, infl = o.real ? costPart * (I - 1) : 0;
    const rg = Math.max(0, nominal - infl), tax = (o.rate / 100) * rg, sur = surtaxOf(rg, other, o);
    return { rg, tax, sur, net: W - tax - sur, gross: W, costPart };
  }
  // מוצא משיכה ברוטו שנותנת נטו מבוקש (חיפוש בינארי; הנטו עולה עם הברוטו)
  function grossForNet(N, B, C, I, o, other) {
    if (N <= 0) return 0;
    if (taxOn(B, B, C, I, o, other).net <= N) return B;
    let lo = 0, hi = B;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (taxOn(m, B, C, I, o, other).net < N) lo = m; else hi = m }
    return (lo + hi) / 2;
  }
  // o: {P, years, ret, fee, infl, rate, real, surtax, other, threshold, yields:{t:%}, plan:{mode:'gross'|'net', amt, from}, wd:{t:amt|null}}
  function simulate(o) {
    const rows = []; let B = o.P, C = o.P, tot = { gross: 0, tax: 0, sur: 0, net: 0, gain: 0, fee: 0 };
    for (let t = 1; t <= o.years; t++) {
      const y = o.yields && o.yields[t] != null && o.yields[t] !== '' ? +o.yields[t] : o.ret, start = B;
      const gross0 = B * (1 + y / 100), after = gross0 * (1 - (o.fee || 0) / 100), I = Math.pow(1 + (o.infl || 0) / 100, t);
      tot.gain += after - B; tot.fee += gross0 - after; B = after;
      const ov = o.wd && o.wd[t] != null && o.wd[t] !== '' ? +o.wd[t] : null, pl = o.plan || { mode: 'net', amt: 0 };
      const amt = ov != null ? ov : (t >= (pl.from || 1) ? pl.amt || 0 : 0), mode = pl.mode === 'gross' ? 'gross' : 'net';
      let W = 0; if (amt > 0 && B > EPS) W = mode === 'net' ? grossForNet(amt, B, C, I, o, o.other) : Math.min(amt, B);
      const x = taxOn(W, B, C, I, o, o.other), wasB = B;
      if (W > 0) { C -= x.costPart; B -= W; if (B < 1e-6) { B = 0; C = 0 } }
      tot.gross += W; tot.tax += x.tax; tot.sur += x.sur; tot.net += x.net;
      rows.push({ t, start, ret: y, gain: after - start, bal0: wasB, W, tax: x.tax, sur: x.sur, net: x.net, rg: x.rg, eff: W > 0 ? (x.tax + x.sur) / W : 0, end: B, cost: C, I, wanted: amt, short: amt > 0 && mode === 'net' && x.net + 0.5 < amt });
    }
    return { rows, end: B, cost: C, ...tot, taxAll: tot.tax + tot.sur };
  }
  // משיכה נטו קבועה מדי שנה כך שהיתרה בסוף >= target (חיפוש בינארי)
  function sustainable(o, target, from) {
    let lo = 0, hi = o.P * 2;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, r = simulate({ ...o, wd: {}, plan: { mode: 'net', amt: m, from: from || 1 } }); const ok = r.end >= target - 0.5 && !r.rows.some(x => x.short); if (ok) lo = m; else hi = m }
    return lo;
  }
  // שיעור המס האפקטיבי על משיכה ראשונה בשנה t (אם לא משכת קודם)
  function firstWithdrawEff(o) {
    const out = []; let B = o.P;
    for (let t = 1; t <= o.years; t++) {
      const y = o.yields && o.yields[t] != null && o.yields[t] !== '' ? +o.yields[t] : o.ret;
      B = B * (1 + y / 100) * (1 - (o.fee || 0) / 100);
      const I = Math.pow(1 + (o.infl || 0) / 100, t), x = taxOn(1000, B, o.P, I, { ...o, surtax: false }, 0);
      out.push({ t, eff: x.tax / 1000 });
    }
    return out;
  }
  g.MM = { simulate, sustainable, firstWithdrawEff, taxOn, grossForNet };
  if (typeof module !== 'undefined') module.exports = g.MM;
})(typeof window !== 'undefined' ? window : globalThis);
