// חישובי חיסכון והלוואות. מתמטיקה בלבד, ללא תחזיות. כל הנחה (ריבית, אינפלציה) נבחרת על ידי המשתמש.
(function(g){
const mr = a => Math.pow(1 + a / 100, 1 / 12) - 1;               // ריבית שנתית אפקטיבית לחודשית
// ===== חיסכון =====
// o: {bal, dep (חודשי), years, ret (% שנתי קבוע), feeDep (% מההפקדה), feeBal (% שנתי מהצבירה), infl (% שנתי), depGrow (% גידול שנתי בהפקדה)}
function grow(o) {
  const n = Math.round(o.years * 12), r = mr(o.ret || 0), fb = (o.feeBal || 0) / 100 / 12, fd = (o.feeDep || 0) / 100, gi = mr(o.infl || 0), dg = mr(o.depGrow || 0);
  let bal = o.bal || 0, dep = o.dep || 0, paid = o.bal || 0, feesPaid = 0, idxDep = o.bal || 0, zero = o.bal || 0, zdep = o.dep || 0;
  const rows = [{ y: 0, bal, paid, real: bal }];
  for (let m = 1; m <= n; m++) {
    const f1 = dep * fd; feesPaid += f1;
    bal = bal * (1 + r) + dep - f1; const f2 = bal * fb; bal -= f2; feesPaid += f2; paid += dep;
    idxDep = idxDep * (1 + gi) + dep; dep *= (1 + dg);
    zero = zero * (1 + r) + zdep; zdep *= (1 + dg);                   // אותה הפקדה בלי דמי ניהול
    if (m % 12 === 0 || m === n) rows.push({ y: m / 12, bal, paid, real: bal / Math.pow(1 + gi, m) });
  }
  const gain = bal - paid, realGain = bal - idxDep;                    // רווח נומינלי ורווח ריאלי (אחרי הצמדת ההפקדות למדד)
  return { rows, final: bal, paid, gain, realGain: Math.max(0, realGain), feesPaid, feeCost: zero - bal, noFee: zero, real: bal / Math.pow(1 + gi, n), idxDep };
}
// ===== הלוואות =====
// t: {amt, years, rate (% שנתי), method: 'spitzer'|'equal', infl (% הצמדה למדד, 0 אם לא צמוד), reset (חודשים עד שינוי ריבית, 0=קבועה), shock (נק׳ אחוז)}
function amort(t) {
  const n = Math.round(t.years * 12), rows = [], im = mr(t.infl || 0);
  let bal = t.amt, tot = 0, totInt = 0, maxPay = 0;
  for (let m = 1; m <= n; m++) {
    if (t.infl) bal *= (1 + im);
    const rate = (t.rate || 0) + (t.reset && m > t.reset ? (t.shock || 0) : 0), r = Math.max(0, mr(Math.max(0, rate))), k = n - m + 1, int = bal * r;
    let pay, pr;
    if (t.method === 'equal') { pr = bal / k; pay = pr + int } else { pay = r === 0 ? bal / k : bal * r / (1 - Math.pow(1 + r, -k)); pr = pay - int }
    bal = Math.max(0, bal - pr); tot += pay; totInt += int; maxPay = Math.max(maxPay, pay);
    rows.push({ m, pay, int, pr, bal });
  }
  return { rows, total: tot, interest: totInt, indexation: tot - t.amt - totInt, first: rows[0]?.pay || 0, max: maxPay, last: rows.at(-1)?.pay || 0 };
}
function mix(tracks) {
  const rs = tracks.filter(t => t.amt > 0 && t.years > 0).map(amort), n = Math.max(0, ...rs.map(r => r.rows.length)), rows = [];
  for (let i = 0; i < n; i++) rows.push({ m: i + 1, pay: rs.reduce((s, r) => s + (r.rows[i]?.pay || 0), 0), bal: rs.reduce((s, r) => s + (r.rows[i]?.bal || 0), 0) });
  const sum = k => rs.reduce((s, r) => s + r[k], 0);
  return { rows, tracks: rs, total: sum('total'), interest: sum('interest'), indexation: sum('indexation'), first: rows[0]?.pay || 0, max: Math.max(0, ...rows.map(r => r.pay)), amt: tracks.reduce((s, t) => s + (t.amt || 0), 0) };
}
g.FIN = { grow, amort, mix, mr };
if (typeof module !== 'undefined') module.exports = g.FIN;
})(typeof window !== 'undefined' ? window : globalThis);
