// FALILO · בוט טלגרם · Cloudflare Worker (חינמי)
// מקור נתונים: bot.json (גרסה רזה של data.json שנוצרת בכל עדכון באתר). אחסון: KV בשם KV.
// סודות: TELEGRAM_TOKEN, SYNC_TOKEN, (אופציונלי) FINNHUB_KEY. טריגר: Cron כל 10 דקות (*/10 * * * *)
const SITE = 'https://gotaoren1-oss.github.io/oren-finance/';
const DATA_URL = SITE + 'bot.json';
const ORIGIN = 'https://gotaoren1-oss.github.io';
const NOTE = 'מידע לפי כללים קבועים. לא ייעוץ השקעות ולא תחזית.';
// לוח זמנים: שעון ישראל לסיכום הבוקר ולמבט השבועי, ושעון ניו יורק (ET) לשלוש ההודעות של יום המסחר, כך שמעבר השעון לא משבש אותן
const MORNING = '06:00', WEEKLY = '20:00' /* ראשון */;
const PRE_ET = '08:30', OPEN_ET = '09:35', CLOSE_ET = '16:10', CLOSE_EARLY_ET = '13:10';
const BIG_STOCK = 5, BIG_CRYPTO = 8, SECTOR_SHOCK = 3;   // סף שינוי יומי באחוזים להתראה
const RADAR_MIN = 90;   // סף דירוג (combined) להתראת "ראדר" על מניה בודדת
const CRYPTO_ALIAS = new Set(['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'DOGE', 'LTC', 'DOT', 'AVAX', 'LINK', 'BNB', 'MATIC', 'TRX']);

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n1 = (x, d = 1) => x == null || isNaN(x) ? '?' : (+x).toFixed(d);
const sg = x => x == null || isNaN(x) ? '' : (x > 0 ? '+' : '') + (+x).toFixed(1) + '%';
const usd = x => x == null ? '?' : (+x >= 1000 ? '$' + Math.round(+x).toLocaleString('en-US') : '$' + (+x).toFixed(2));
const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m };
const isCry = t => /-USD$/.test(t);
const link = (u, t) => u ? `<a href="${esc(u).replace(/"/g, '%22')}">${esc(t)}</a>` : esc(t);
const short = (s, n = 95) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s };

function parts(date, tz) { const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(date).forEach(x => p[x.type] = x.value); return { ds: `${p.year}-${p.month}-${p.day}`, mins: +p.hour * 60 + +p.minute, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) } }
export const ilNow = d => parts(d || new Date(), 'Asia/Jerusalem');
export const etNow = d => parts(d || new Date(), 'America/New_York');
const addDays = (ds, n) => new Date(new Date(ds + 'T12:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
export function tradingDay(d, ds) { const w = new Date(ds + 'T12:00:00Z').getUTCDay(); return w > 0 && w < 6 && !(d.calendar?.holidays || []).includes(ds) }
const nextTrading = (d, ds) => { let x = addDays(ds, 1); for (let i = 0; i < 8 && !tradingDay(d, x); i++)x = addDays(x, 1); return x };
const HEDAY = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const dayOf = ds => /^\d{4}-\d{2}-\d{2}/.test(String(ds || '')) ? HEDAY[new Date(String(ds).slice(0, 10) + 'T12:00:00Z').getUTCDay()] : '';
const dm = ds => /^\d{4}-\d{2}-\d{2}/.test(String(ds || '')) ? String(ds).slice(8, 10) + '/' + String(ds).slice(5, 7) : '';
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const BIGS = new Set(['ORCL', 'AAPL', 'MSFT', 'GOOGL', 'GOOG', 'AMZN', 'META', 'NVDA', 'TSLA', 'AVGO', 'ADBE', 'COST', 'NKE', 'MU', 'FDX', 'JPM', 'GS', 'WMT', 'NFLX', 'CRM', 'AMD', 'INTC', 'BA', 'DIS', 'LULU', 'ACN', 'CCL', 'GIS', 'PAYX', 'LEN', 'KMX', 'JBL', 'DRI', 'MKC', 'CAG']);
const sym = s => { let t = String(s || '').toUpperCase().replace(/[^A-Z0-9.\-^]/g, '').slice(0, 12); if (CRYPTO_ALIAS.has(t)) t += '-USD'; return t };

// ---------- תנאי מסחר (אותו חישוב כמו באתר) ----------
export function conditions(d) {
  const S = d.signals || {}, vx = S['^VIX'], c = d.crisis, R = []; let lv = 0;
  const add = (l, t) => { R.push(t); lv = Math.max(lv, l) };
  if (vx && vx.price != null) { const p = +vx.price; if (p >= 30) add(2, `VIX ${n1(p)}: רמת פחד גבוהה, תנודתיות חריגה`); else if (p >= 25) add(1, `VIX ${n1(p)}: תנודתיות מוגברת`); if (vx.chg != null && vx.chg >= 15) add(1, `VIX קפץ ${n1(vx.chg, 0)}% היום`) }
  if (c && c.score != null) { if (c.score >= 60) add(2, `מד סיכון למשבר ${c.score} (${c.label})`); else if (c.score >= 40) add(1, `מד סיכון למשבר ${c.score} (${c.label})`) }
  for (const [k, n] of [['SPY', 'SPY (S&P 500)'], ['QQQ', 'QQQ (נאסד"ק 100)']]) { const v = S[k]; if (v && v.chg != null) { if (v.chg <= -3) add(2, `${n} ירד ${n1(Math.abs(v.chg))}% ביום אחד`); else if (v.chg <= -1.5) add(1, `${n} ירד ${n1(Math.abs(v.chg))}% היום`) } }
  const rk = (d.market?.rules || []).filter(r => r.state === true && !/^VIX/.test(r.label)); rk.forEach(r => { if (!/3 ימים אדומים/.test(r.label)) add(1, 'כלל סיכון פעיל: ' + r.label); else lv = Math.max(lv, 1) }); if (rk.length >= 2) lv = 2;
  if (vx && vx.price != null && +vx.price >= 22 && +vx.price < 25) add(1, `VIX ${n1(vx.price)}: מעל 22 מעיד על חרדה בשוק`);
  const hot = (c?.items || []).filter(i => i.st >= 1); if (hot.length >= 2) lv = Math.max(lv, 1);
  for (const [k, n] of [['SPY', 'S&P 500'], ['QQQ', 'נאסד"ק 100']]) if (S[k]?.checks?.above150 === false && !R.some(x => x.includes(n) && /150/.test(x)) && !rk.some(r => /150/.test(r.label) && r.label.includes(n.split(' ')[0]))) add(1, `${n} מתחת ל-EMA 150: מגמה שלילית לפי האסטרטגיה`);
  return { lv, reasons: R, head: ['✅ תנאים רגילים למסחר', '⚠️ זהירות במסחר', '🚫 תנאים קשים: עדיף לא לסחור'][lv] };
}
const vixLabel = p => p < 15 ? 'רגוע מאוד' : p < 20 ? 'רגיל' : p < 25 ? 'מוגבר' : p < 30 ? 'גבוה' : p < 40 ? 'גבוה מאוד' : 'קיצוני';
const staleH = d => (Date.now() - new Date(d.updated)) / 36e5;
const stale = d => { const h = staleH(d); return h > 3 ? `\n⏳ שימו לב: הנתונים לא עודכנו כבר ${Math.round(h)} שעות (בדקו את GitHub Actions).` : '' };

// ---------- בלוקים ----------
export function asOfLine(d) {
  const sd = d.signals?.SPY?.date || d.signals?.QQQ?.date, up = d.updated ? parts(new Date(d.updated), 'Asia/Jerusalem') : null;
  const a = sd ? `מניות: נתון אחרון ${dayOf(sd)} ${dm(sd)}` : '', b = up ? `עודכן ${hhmm(up.mins)}` : '';
  return '<i>🕒 ' + [a, 'קריפטו: 24 שעות', b].filter(Boolean).join(' · ') + '</i>';
}
export function fMarket(d) {
  const S = d.signals || {}, c = conditions(d), st = d.analysis?.brief?.stance, mo = d.analysis?.mood, L = [`<b>${c.head}</b>`];
  c.reasons.forEach(r => L.push('• ' + esc(r)));
  if (st) L.push(`<b>מצב השוק:</b> ${esc(st.label)}${mo ? ` · מצב רוח בחדשות: ${esc(mo.label)} (${mo.score})` : ''}`);
  const row = [['SPY', 'SPY (S&P 500)'], ['QQQ', 'QQQ (נאסד"ק 100)'], ['BTC-USD', 'BTC (24ש׳)']].map(([k, n]) => S[k] ? `${n} ${sg(S[k].chg)}` : '').filter(Boolean).join(' · '); if (row) L.push(row);
  L.push(asOfLine(d));
  return L.join('\n');
}
export function fRisk(d) {
  const vx = d.signals?.['^VIX'], c = d.crisis, L = [];
  if (vx && vx.price != null) L.push(`<b>VIX ${n1(vx.price)}</b> · ${vixLabel(+vx.price)}${vx.chg != null ? ' (' + sg(vx.chg) + ' בנתון האחרון)' : ''}`);
  if (c && c.score != null) { L.push(`<b>מד סיכון למשבר: ${c.score}/100 · ${esc(c.label)}</b>`); if (c.say) L.push(esc(c.say)); const hot = (c.items || []).filter(x => x.st >= 1).sort((a, b) => b.st - a.st); if (hot.length) L.push('מדדים בחריגה: ' + hot.map(x => esc(x.name) + (x.st === 2 ? ' (אזהרה)' : ' (זהירות)')).join(', ')) }
  return L.join('\n') || 'אין נתוני VIX ומשבר כרגע.';
}
export function sectorRows(d) { return (d.analysis?.sectors || []).map(s => ({ name: s.name, etf: s.etf, score: s.score, chg: d.signals?.[s.etf]?.chg })).filter(x => x.chg != null).sort((a, b) => b.chg - a.chg) }
export function fSectors(d, withThemes = true) {
  const R = sectorRows(d), L = ['<b>🏭 סקטורים</b>'];
  if (!R.length) return '';
  const f = r => `${esc(r.name)} ${sg(r.chg)}`, allNeg = R.every(r => r.chg < 0), allPos = R.every(r => r.chg > 0);
  if (allNeg) { const best = R[0]; L.push(`כל הסקטורים ירדו; הירידה הקטנה ביותר הייתה ב${esc(best.name)} (${sg(best.chg)}).`) }
  else if (allPos) { const worst = R[R.length - 1]; L.push(`כל הסקטורים עלו; העלייה הקטנה ביותר הייתה ב${esc(worst.name)} (${sg(worst.chg)}).`) }
  else { L.push('מובילים: ' + R.slice(0, 3).map(f).join(' · ')); L.push('נחלשים: ' + R.slice(-3).reverse().map(f).join(' · ')) }
  if (withThemes) { const th = (d.analysis?.themes || []).slice(0, 4); if (th.length) L.push('נושאים בחדשות: ' + th.map(t => `${esc(t.topic)}${t.sentiment ? ' (' + esc(t.sentiment) + ')' : ''}`).join(' · ')) }
  return L.join('\n');
}
// ---------- בלוקים קומפקטיים להודעות המתוזמנות (תקציר בוקר / התראת שינוי / סגירה) ----------
const STRONG = p => p > 0 ? 'עלה' : 'ירד';
export function ema150Dist(s) { if (!s || s.price == null || s.e150 == null) return null; const dist = (s.price / s.e150 - 1) * 100; return { above: dist >= 0, dist: Math.abs(dist) } }
export function fEma150Line(d) {
  const S = d.signals || {}, L = [];
  for (const [k, n] of [['SPY', 'S&P 500'], ['QQQ', 'נאסד"ק 100']]) { const e = ema150Dist(S[k]); if (!e) continue; const cur = e.above ? 'a' : 'b', prev = (d._prevEma150 || {})[k]; let chg = ''; if (prev && prev !== cur) chg = e.above ? ' · חזר מעל ' : ' · ירד מתחת ל'; L.push(`${n} ${e.above ? 'מעל' : 'מתחת ל'}-EMA 150 (${n1(e.dist)}%${e.above ? ' מעל' : ' מתחת'})${chg}`) }
  return L.join(' · ');
}
export function fRedDays(d) {
  const S = d.signals || {}; if (!(S.SPY?.reds || S.QQQ?.reds)) return '';
  return '3 ימים אדומים ברצף ב-S&P 500: לפי האסטרטגיה זה סימן היסטורי אפשרי ליום ירוק, לא הבטחה.';
}
export function fCrisisLine(d) {
  const c = d.crisis; if (!c || c.score == null) return 'מד סיכון למשבר: אין נתון כרגע.';
  const word = c.score >= 60 ? (c.label || 'חריג') : c.score >= 40 ? (c.label || 'מוגבר') : c.score >= 20 ? (c.label || 'עירני') : (c.label || 'רגוע');
  const hot = (c.items || []).filter(x => x.st >= 1).sort((a, b) => b.st - a.st);
  return `סיכון משבר: ${c.score}/100 · ${esc(word)}` + (hot.length ? ` — חורג: ${hot.map(x => esc(x.name)).join(', ')}.` : '.');
}
// חדשות שוק ההון + קריפטו יחד, בעברית בלבד (נושא+משמעות, בלי כותרת אנגלית ובלי קישור), עד n, ללא כפילות נושא
export function fMarketNewsHe(d, n = 3) {
  const all = [...(d.headlines?.market || []), ...(d.headlines?.crypto || [])].filter(h => h.topic && h.meaning);
  const seen = new Set(), out = [];
  for (const h of all) { const k = h.key || h.topic; if (seen.has(k)) continue; seen.add(k); out.push(h); if (out.length >= n) break }
  if (!out.length) return '';
  const L = ['<b>📰 חדשות</b>'];
  out.forEach(h => L.push(`• ${h.tone === 'neg' ? '⚠' : h.tone === 'pos' ? '✔' : '•'} ${esc(h.topic)}: ${esc(h.meaning)}`));
  return L.join('\n');
}
// הצלבות אסטרטגיות: מניות שבהן הכללים הטכניים, מודל Falilo ועוד מקור לפחות מסכימים
export function fCrossings(d, n = 3) {
  const buy = (d.analysis?.brief?.verdict?.buy || []).slice(0, n); if (!buy.length) return '';
  const L = ['<b>🎯 הצלבת אסטרטגיות</b>'];
  buy.forEach(r => L.push(`• <b>${esc(r.ticker)}</b> ${usd(r.price)} · ${esc(r.why || 'מספר מקורות מסכימים')}`));
  return L.join('\n');
}
// עד n מניות למעקב (לא בהכרח בתיק): סטטוס אחד וסיבה אחת לכל אחת
export function fWatch(d, n = 3) {
  const o = topOpps(d, n); if (!o.length) return '';
  const L = ['<b>👀 למעקב</b>'];
  o.forEach(r => L.push(`• <b>${esc(r.ticker)}</b> ${usd(r.price)} · ${r.grp === 'buy' ? 'מעקב' : 'המתנה'} · ${esc(short(r.grp === 'wait' && r.why ? r.why : (r.pro || [])[0] || '', 90))}`));
  return L.join('\n');
}
// התיק: רק אם יש שינוי מהותי, קרבה ליעד/סטופ, דוח קרוב או אירוע חריג
export async function fPortfolioMaterial(d, env, cfg, f) {
  if (!(cfg.holdings || []).length) return '';
  const rows = await holdingsRows(d, env, cfg, f), L = [];
  for (const r of rows) {
    if (!r.p) continue;
    const near = r.stop && r.p.price <= r.stop * 1.03, nearTgt = r.tgt && r.p.price >= r.tgt * 0.97, big = r.p.chg != null && Math.abs(r.p.chg) >= 3;
    const er = (d.analysis?.earnings || []).find(e => e.ticker === r.t), ev = (d.events || []).find(e => e.ticker === r.t && e.ageH != null && e.ageH <= 24 && confidentEvent(e));
    if (!(near || nearTgt || big || er || ev)) continue;
    const bits = [r.pl != null ? sg(r.pl) + ' מהקנייה' : '', near ? 'קרוב ל-stop' : '', nearTgt ? 'קרוב ליעד' : '', er ? 'דוח קרוב ' + er.date : '', ev ? esc(ev.kindHe) : ''].filter(Boolean);
    L.push(`• <b>${esc(r.t)}</b> ${usd(r.p.price)} · ${bits.join(' · ')}`);
  }
  if (!L.length) return '';
  return ['<b>💼 התיק</b>', ...L].join('\n');
}
export function fNews(d, n = 6, mineSet) {
  const H = (d.headlines?.market || []).filter(h => h.title), L = [`<b>📰 חדשות מרכזיות</b>`];
  const pri = mineSet ? H.filter(h => [...mineSet].some(t => new RegExp('\\b' + t.replace(/[.\-]/g, '\\$&') + '\\b').test(h.title))) : [];
  [...new Set([...pri, ...H])].slice(0, n).forEach(h => L.push(`• ${link(h.url, short(h.title))} <i>(${esc(h.src)}${h.topic && h.topic !== 'חדשות שוק' ? ' · ' + esc(h.topic) : ''})</i>`));
  return L.length > 1 ? L.join('\n') : '';
}
export function fCrypto(d, withNews = true) {
  const C = d.crypto?.coins || [], L = ['<b>₿ קריפטו (פעיל גם בסופ"ש)</b>'];
  C.slice(0, 4).forEach(c => L.push(`${esc(c.sym)} ${usd(c.price)} · יממה ${sg(c.ch24)} · שבוע ${sg(c.ch7)}`));
  const f = d.crypto?.fng; if (f) L.push(`פחד וחמדנות: ${f.value} (${esc(f.label)})`);
  if (withNews) (d.headlines?.crypto || []).slice(0, 3).forEach(h => L.push(`• ${link(h.url, short(h.title))} <i>(${esc(h.src)})</i>`));
  return C.length ? L.join('\n') : '';
}
export function topOpps(d, n = 5) { const v = d.analysis?.brief?.verdict || {}, by = (a, b) => (b.combined || 0) - (a.combined || 0); return [...[...(v.buy || [])].sort(by).map(r => ({ ...r, grp: 'buy' })), ...[...(v.wait || [])].sort(by).map(r => ({ ...r, grp: 'wait' }))].slice(0, n) }
export function fOpps(d) {
  const o = topOpps(d, 5), c = conditions(d);
  if (!o.length) return 'אין כרגע מניות שעוברות את הכללים. זה מצב לגיטימי, לא חייבים להיות בשוק.';
  const L = ['<b>🎯 חמש מניות בולטות לפי הכללים</b>' + (c.lv ? `\n${c.head}: ייתכן שהזמן לא מתאים לכניסות חדשות.` : '')];
  o.forEach((r, i) => L.push(`\n${i + 1}. <b>${esc(r.ticker)}</b> ${usd(r.price)} · ${r.grp === 'buy' ? 'מקורות מסכימים' : 'עדיף להמתין'}${r.target ? ` · יעד אנליסטים ${usd(r.target)} (${r.upside > 0 ? '+' : ''}${n1(r.upside)}%)` : ''}${r.support ? ` · תמיכה ${usd(r.support)}` : ''}${r.rsi != null ? ` · RSI ${n1(r.rsi, 0)}` : ''}\n   ${esc(r.grp === 'wait' && r.why ? r.why : (r.pro || [])[0] || '')}${(r.con || [])[0] ? '\n   ⚠ ' + esc(r.con[0]) : ''}`));
  L.push('\n' + NOTE); return L.join('\n');
}
export function fDanger(d, short_ = false) {
  const v = d.analysis?.brief?.verdict || {}, L = [], ev = (d.events || []).filter(e => e.tone === 'neg' && confidentEvent(e)).slice(0, 4);
  const cr = conditions(d).reasons.join(' '); (v.mktWarn || []).forEach(x => { const t = typeof x === 'string' ? x : x.title || x.text || ''; if ((/VIX/.test(t) && /VIX/.test(cr)) || (/EMA 150/.test(t) && /EMA 150/.test(cr))) return; L.push('⚠ ' + esc(t)) });
  (d.analysis?.risks || []).filter(r => r.level >= 2).slice(0, short_ ? 2 : 3).forEach(r => L.push(`⚠ <b>${esc(r.title)}</b>: ${esc(short(r.detail, 130))}`));
  if (ev.length) { L.push('\n<b>אזהרות חברה (דיווחים וכותרות):</b>'); ev.forEach(e => L.push(`• <b>${esc(e.ticker)}</b> ${esc(e.kindHe)} · ${esc(short(e.links?.[0]?.title, 90))}`)) }
  const bw = (v.beware || []).slice(0, 5); if (bw.length && !short_) { L.push('\n<b>מניות שכדאי להיזהר מהן כרגע:</b>'); bw.forEach(r => L.push(`• <b>${esc(r.ticker)}</b> ${esc(short((r.con || [])[0] || r.why || '', 110))}`)) }
  return L.join('\n') || 'לא זוהו סכנות חריגות מעבר למצב הרגיל.';
}
export function fPension(d) {
  const c = d.crisis, cond = conditions(d), lvl = c?.score == null ? null : c.score >= 60 ? 3 : c.score >= 40 ? 2 : c.score >= 20 ? 1 : 0;
  let t = '<b>🏦 פנסיה, קרן השתלמות וקופת גמל</b>\n';
  if (lvl == null) t += 'אין כרגע נתוני מד משבר.';
  else if (lvl >= 2) t += `מד המשבר ${c.score} (${esc(c.label)}). כדאי לבדוק שהמסלול שלך מתאים לרמת הסיכון שהגדרת ולאופק החיסכון. מעבר מסלול בשיא הפחד הוא לרוב טעות ולא פתרון, ולכן זו תזכורת לבדיקה ולא קריאה לפעולה. אם האופק שלך ארוך, ירידות בדרך כלל נספגות.`;
  else if (lvl === 1) t += `מד המשבר ${c.score} (${esc(c.label)}): מעט חריגות. אין צורך בשינוי, אבל כדאי להכיר את המסלול שלך.`;
  else t += `מד המשבר ${c.score} (${esc(c.label)}): אין סימני לחץ מיוחדים.`;
  if (cond.lv >= 1) t += `\nתנאי השוק היום: ${cond.head.replace(/^\S+ /, '')}.`;
  return t + `\nמחשבון ומדריך מסלולים: ${SITE}savings.html\n${NOTE}`;
}

// ---------- מחירים ----------
export async function priceOf(d, env, t, f = fetch) {
  const s = d.signals?.[t]; if (s && s.price != null) return { price: +s.price, chg: s.chg, src: 'site' };
  if (isCry(t)) {
    const c = (d.crypto?.coins || []).find(x => x.sym === t.replace('-USD', '')); if (c) return { price: +c.price, chg: c.ch24, src: 'site' };
    try { const j = await (await f(`https://api.exchange.coinbase.com/products/${t}/stats`, { headers: { 'user-agent': 'falilo-bot' } })).json(); if (j && +j.last > 0) return { price: +j.last, chg: +j.open > 0 ? (+j.last / +j.open - 1) * 100 : null, src: 'coinbase' } } catch { }
    return null;
  }
  if (env.FINNHUB_KEY) try { const j = await (await f(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(t.replace(/-/g, '.'))}&token=${env.FINNHUB_KEY}`)).json(); if (j && j.c > 0) return { price: j.c, chg: j.pc ? (j.c / j.pc - 1) * 100 : null, src: 'finnhub' } } catch { }
  try { const j = await (await f(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t)}?range=5d&interval=1d`, { headers: { 'user-agent': 'Mozilla/5.0 falilo-bot' } })).json(), m = j?.chart?.result?.[0]?.meta; if (m && +m.regularMarketPrice > 0) { const pv = +(m.chartPreviousClose ?? m.previousClose); return { price: +m.regularMarketPrice, chg: pv > 0 ? (+m.regularMarketPrice / pv - 1) * 100 : null, src: 'yahoo' } } } catch { }
  try { const tx = await (await f(`https://stooq.com/q/l/?s=${encodeURIComponent(t.toLowerCase().replace(/\./g, '-'))}.us&f=sd2t2ohlcv&h&e=csv`)).text(), r = (tx.trim().split('\n')[1] || '').split(','), cl = +r[6], op = +r[3]; if (cl > 0) return { price: cl, chg: op > 0 ? (cl / op - 1) * 100 : null, src: 'stooq' } } catch { }
  return null;
}
export async function holdingsRows(d, env, cfg, f) { const out = []; for (const h of cfg.holdings || []) { const p = await priceOf(d, env, h.t, f); out.push({ ...h, p, pl: p && h.px ? (p.price / h.px - 1) * 100 : null }) } return out }
export function holdFlags(d, t) {
  const v = d.analysis?.brief?.verdict || {}, F = [];
  if ((v.beware || []).some(r => r.ticker === t)) F.push('⚠ ברשימת "היזהר"'); if ((v.buy || []).some(r => r.ticker === t)) F.push('✔ מקורות מסכימים');
  (d.events || []).filter(e => e.ticker === t && e.ageH != null && e.ageH <= 72 && confidentEvent(e)).forEach(e => F.push(`${e.tone === 'neg' ? '⚠' : e.tone === 'pos' ? '✔' : '•'} ${esc(e.kindHe)}: ${esc(short(e.links?.[0]?.title, 90))}`));
  const er = (d.analysis?.earnings || []).find(e => e.ticker === t); if (er) F.push(`📅 דוח רבעוני ${er.date}`);
  return F;
}
export async function fPortfolio(d, env, cfg, f, opt = {}) {
  if (!(cfg.holdings || []).length) return 'עדיין לא הוגדרו מניות. הוסיפו בדף הבוט באתר:\n' + SITE + 'bot.html\nאו בפקודה: /hold NVDA 120.5';
  let rows = await holdingsRows(d, env, cfg, f); if (opt.sort) rows = rows.sort((a, b) => (b.p?.chg ?? -99) - (a.p?.chg ?? -99));
  const L = [`<b>${opt.title || '💼 התיק שלי'}</b>`];
  rows.forEach(r => {
    const p = r.p?.price, dist = x => p && x ? ` (${sg((x / p - 1) * 100)} ממחיר)` : '';
    L.push(`\n<b>${esc(r.t)}</b> ${r.p ? usd(p) : '⚠ אין מחיר זמין כרגע'}${r.p?.chg != null ? ` (${isCry(r.t) ? 'יממה' : 'נתון אחרון'} ${sg(r.p.chg)})` : ''}`);
    const l2 = [r.px ? `קניתי ב-${usd(r.px)}${r.pl != null ? ` → <b>${sg(r.pl)}</b>` : ''}` : '', r.stop ? `סטופ ${usd(r.stop)}${dist(r.stop)}` : '', r.tgt ? `יעד ${usd(r.tgt)}${dist(r.tgt)}` : ''].filter(Boolean);
    if (l2.length) L.push('   ' + l2.join(' · '));
    if (!opt.brief) holdFlags(d, r.t).forEach(x => L.push('   ' + x));
  });
  return L.join('\n');
}
export function fEarn(d, cfg) {
  const E = d.analysis?.earnings || [], mine = new Set((cfg.holdings || []).map(h => h.t)), L = ['<b>📅 דוחות קרובים</b>'];
  const m = E.filter(e => mine.has(e.ticker)), o = E.filter(e => !mine.has(e.ticker)).slice(0, 8);
  if (m.length) { L.push('\n<b>בתיק שלך:</b>'); m.forEach(e => L.push(`• <b>${esc(e.ticker)}</b> ${e.date} · ${esc(short(e.note, 110))}`)) }
  if (o.length) { L.push('\n<b>שאר השוק:</b>'); o.forEach(e => L.push(`• ${esc(e.ticker)} ${e.date}`)) }
  return E.length ? L.join('\n') : 'אין דוחות קרובים ברשימה כרגע.';
}
export function earnLine(d, cfg, from, to, title) {
  const mine = new Set((cfg.holdings || []).map(h => h.t)), E = (d.analysis?.earnings || []).filter(e => e.date >= from && e.date <= to).sort((a, b) => a.date < b.date ? -1 : 1); if (!E.length) return '';
  const when = e => e.date === from && from === to ? '' : ` ${dayOf(e.date)} ${dm(e.date)}`, m = E.filter(e => mine.has(e.ticker)), big = E.filter(e => !mine.has(e.ticker) && BIGS.has(e.ticker)), rest = E.length - m.length - big.length;
  return `<b>📅 ${title}</b>` + (m.length ? '\nבתיק שלך: ' + m.map(e => `<b>${esc(e.ticker)}</b>${when(e)}${e.note ? ' (' + esc(short(e.note, 40)) + ')' : ''}`).join(', ') : '') + (big.length ? '\nחברות מוכרות: ' + big.map(e => `${esc(e.ticker)}${when(e)}`).join(', ') : '') + (rest > 0 ? `\nועוד ${rest} חברות קטנות יותר` : '');
}
export async function fStock(d, env, t, f) {
  const s = d.signals?.[t], p = await priceOf(d, env, t, f), v = d.analysis?.brief?.verdict || {}, row = [...(v.buy || []), ...(v.wait || []), ...(v.beware || [])].find(r => r.ticker === t);
  if (!p && !s) return `אין לי נתונים על ${esc(t)}. האתר עוקב אחרי רשימה מוגבלת של מניות. אפשר עדיין להוסיף אותה לתיק עם /hold ${esc(t)} מחיר.`;
  const L = [`<b>${esc(t)}</b> ${p ? usd(p.price) : ''}${p?.chg != null ? ' (' + sg(p.chg) + ')' : ''}`];
  if (s) { const ab = s.checks?.above150; L.push(`מצב טכני: ${ab === true ? 'מעל' : ab === false ? 'מתחת ל' : ''}־EMA 150${s.rsi != null ? ' · RSI ' + n1(s.rsi, 0) : ''}${s.cross?.state ? ' · ' + (s.cross.state === 'golden' ? 'חצייה זהב' : 'חצייה שלילית') + ' לפני ' + s.cross.daysAgo + ' ימים' : ''}`); if (s.stop) L.push(`Stop לפי ATR: ${usd(s.stop)}${s.stopPct ? ' (' + n1(s.stopPct) + '% מתחת)' : ''} · ציון ${s.combined ?? '?'} (${esc(s.status || s.verdict || '')})`) }
  if (row) { if (row.target) L.push(`יעד אנליסטים ${usd(row.target)} (${row.upside > 0 ? '+' : ''}${n1(row.upside)}%)${row.support ? ' · תמיכה ' + usd(row.support) : ''}`); (row.pro || []).slice(0, 2).forEach(x => L.push('✔ ' + esc(short(x, 120)))); (row.con || []).slice(0, 2).forEach(x => L.push('⚠ ' + esc(short(x, 120)))) }
  (d.events || []).filter(e => e.ticker === t && confidentEvent(e)).slice(0, 3).forEach(e => L.push(`${e.tone === 'neg' ? '⚠' : e.tone === 'pos' ? '✔' : '•'} <b>${esc(e.kindHe)}</b>: ${link(e.links?.[0]?.url, short(e.links?.[0]?.title, 90))}`));
  const er = (d.analysis?.earnings || []).find(e => e.ticker === t); if (er) L.push(`📅 דוח רבעוני ${er.date}`);
  const re = new RegExp('(\\$' + t.replace(/[.\-]/g, '\\$&') + '\\b|\\b' + t.replace(/[.\-]/g, '\\$&') + '\\b)'), nw = (d.news || []).filter(n => re.test(n.title)).slice(0, 3); if (nw.length) { L.push('<b>חדשות:</b>'); nw.forEach(n => L.push(`• ${link(n.url, short(n.title))} <i>(${esc(n.src)})</i>`)) }
  L.push('\n' + NOTE); return L.join('\n');
}

// ---------- הודעות מתוזמנות ----------
const warnBlock = (d, short_ = true, title = '⚠ לשים לב') => { const dg = fDanger(d, short_); return /^לא זוהו/.test(dg) ? '' : `<b>${title}</b>\n${dg}` };
// שיוך כותרת למניה נחשב בטוח רק בדיווח רשמי או התאמה ממספר מקורות — למנוע שיוך שגוי (למשל כותרת על SNAP שמיוחסת ל-META)
const confidentEvent = e => e && (e.official === true || /^[2-9]\d*\s/.test(e.conf || ''));
export async function build(kind, d, env, cfg, f, now = new Date()) {
  const il = ilNow(now), et = etNow(now), mine = new Set((cfg.holdings || []).map(h => h.t)), has = mine.size > 0, c = conditions(d), L = [];
  const dayHe = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][il.dow];
  if (kind === 'morning') {
    const closed = !tradingDay(d, il.ds), S = d.signals || {};
    const statusWord = c.lv >= 2 ? '🚫 תנאים קשים' : c.lv === 1 ? '⚠️ זהירות' : '✅ רגיל';
    const headReasons = c.reasons.filter(r => !/EMA 150/.test(r)); const rd = fRedDays(d); const e150 = fEma150Line(d);
    const concl = [...headReasons]; if (rd) concl.push('3 ימים אדומים ברצף'); if (e150) concl.push(e150.replace(/\s·.*/, '').replace(/ \(.*?\)/, '')); // תקציר קצר לכותרת
    L.push(`<b>☀️ FALILO בוקר · יום ${dayHe}${closed ? ' (שוק המניות סגור)' : ''}</b>`);
    L.push(`${statusWord}${concl.length ? ': ' + concl.join('; ') + '.' : ': אין חריגות מיוחדות.'}`);
    const row = [['SPY', 'S&P 500'], ['QQQ', 'נאסד"ק 100'], ['BTC-USD', 'BTC']].map(([k, n]) => S[k] ? `${n} ${sg(S[k].chg)}` : '').filter(Boolean).join(' · ');
    if (row) L.push('\nשוק: ' + row + (S['^VIX'] ? ' · VIX ' + n1(S['^VIX'].price) : ''));
    L.push(fCrisisLine(d));
    // מה חשוב: עד 3 נקודות — הצלבת אסטרטגיות מובילה, EMA150 אם חצה, חדשה רלוונטית אחת
    const imp = [];
    const topCross = (d.analysis?.brief?.verdict?.buy || [])[0]; if (topCross) imp.push(`הצלבת אסטרטגיות: <b>${esc(topCross.ticker)}</b> ${usd(topCross.price)} · ${esc(short(topCross.why || '', 90))}`);
    if (rd && imp.length < 3) imp.push(fRedDays(d));
    if (e150 && imp.length < 3) imp.push(e150);
    if (imp.length < 3) { const all = [...(d.headlines?.market || []), ...(d.headlines?.crypto || [])].filter(h => h.topic && h.meaning); const seenT = new Set(); for (const h of all) { if (imp.length >= 3) break; const k = h.key || h.topic; if (seenT.has(k)) continue; seenT.add(k); imp.push(`${esc(h.topic)}: ${esc(h.meaning)}`) } }
    if (imp.length) L.push('\n<b>מה חשוב:</b>\n' + imp.slice(0, 3).map(x => '• ' + x).join('\n'));
    const wt = fWatch(d, 3); if (wt) L.push('\n' + wt);
    if (has) { const pm = await fPortfolioMaterial(d, env, cfg, f); if (pm) L.push('\n' + pm) }
    const e3 = earnLine(d, cfg, il.ds, addDays(il.ds, 3), 'דוחות קרובים'); if (e3) L.push('\n' + e3);
    L.push('\n' + asOfLine(d) + '\nפירוט מלא: ' + SITE);
    L.push(NOTE);
  } else if (kind === 'pre') {
    L.push(`<b>🌅 טרום מסחר · פתיחה בעוד כשעה</b>`, fMarket(d)); { const w = warnBlock(d); if (w) L.push('\n' + w) } L.push(fRisk(d));
    const e0 = earnLine(d, cfg, et.ds, et.ds, 'דוחות היום'); if (e0) L.push('\n' + e0);
    if (has) L.push('\n' + await fPortfolio(d, env, cfg, f, { title: '💼 התיק לפני הפתיחה' }));
    const nw = fNews(d, 4, mine); if (nw) L.push('\n' + nw);
  } else if (kind === 'open') {
    L.push(`<b>🔔 פתיחת מסחר</b>`, fMarket(d));
    if (has) L.push('\n' + await fPortfolio(d, env, cfg, f, { title: '💼 התיק בפתיחה', brief: true, sort: true }));
    const sc = fSectors(d, false); if (sc) L.push('\n' + sc);
  } else if (kind === 'close') {
    const S = d.signals || {};
    L.push(`<b>🌙 סגירת מסחר</b>`);
    const row = [['SPY', 'S&P 500'], ['QQQ', 'נאסד"ק 100'], ['BTC-USD', 'BTC']].map(([k, n]) => S[k] ? `${n} ${sg(S[k].chg)}` : '').filter(Boolean).join(' · ');
    if (row) L.push(row + (S['^VIX'] ? ' · VIX ' + n1(S['^VIX'].price) : ''));
    const rd = fRedDays(d); if (rd) L.push(rd); const e150 = fEma150Line(d); if (e150) L.push(e150);
    if (has) { const pm = await fPortfolioMaterial(d, env, cfg, f); if (pm) L.push('\n' + pm) }
    const nx = nextTrading(d, et.ds), e1 = earnLine(d, cfg, et.ds, nx, 'דוחות מחר'); if (e1) L.push('\n' + e1);
    L.push('\n' + asOfLine(d) + '\n' + NOTE);
  } else if (kind === 'weekly') {
    L.push(`<b>📆 מבט לשבוע הקרוב</b>`, fMarket(d)); { const w = warnBlock(d); if (w) L.push('\n' + w) } L.push(fRisk(d)); const e = earnLine(d, cfg, il.ds, addDays(il.ds, 7), 'דוחות בשבוע הקרוב'); if (e) L.push('\n' + e);
    const sc = fSectors(d); if (sc) L.push('\n' + sc); const cr = fCrypto(d, false); if (cr) L.push('\n' + cr);
    if (has) L.push('\n' + await fPortfolio(d, env, cfg, f, { title: '💼 התיק', brief: true }));
  }
  L.push(stale(d)); return L.filter(Boolean).join('\n');
}
export const fDaily = (d, env, cfg, f) => build('morning', d, env, cfg, f);

const HELP = `<b>פקודות</b>
/menu תפריט · /market מצב שוק · /risk VIX ומשבר · /sectors סקטורים · /news חדשות · /crypto קריפטו
/opps חמש בולטות · /danger סכנות · /portfolio התיק · /earn דוחות · /pension פנסיה וגמל
כתבו סמל מניה (למשל NVDA) או /stock NVDA לכרטיס מנייה מלא
/hold NVDA 120.5 · /hold NVDA 120.5 stop 110 tgt 150 · /unhold NVDA
/alert NVDA above 150 · /alert NVDA below 120 · /alert NVDA move 5
/alerts רשימה · /del מספר · /week מבט שבועי
/mute 2h השתקת הודעות לא דחופות · /unmute
/daily on|off · /digest on|off (פתיחה, טרום וסגירה) · /riskpush on|off
עריכה נוחה: ${SITE}bot.html`;
const MENU = { inline_keyboard: [[{ text: '📊 מצב שוק', callback_data: 'm' }, { text: '😨 VIX ומשבר', callback_data: 'v' }], [{ text: '🎯 5 בולטות', callback_data: 'o' }, { text: '⚠ סכנות', callback_data: 'd' }], [{ text: '🏭 סקטורים', callback_data: 's' }, { text: '📰 חדשות', callback_data: 'w' }], [{ text: '₿ קריפטו', callback_data: 'c' }, { text: '💼 התיק שלי', callback_data: 'p' }], [{ text: '📅 דוחות', callback_data: 'e' }, { text: '🏦 פנסיה וגמל', callback_data: 'n' }], [{ text: '🔔 התראות', callback_data: 'a' }, { text: '❓ עזרה', callback_data: 'h' }]] };
const CB = { m: '/market', v: '/risk', o: '/opps', d: '/danger', p: '/portfolio', e: '/earn', n: '/pension', a: '/alerts', s: '/sectors', w: '/news', c: '/crypto', h: '/help' };

// ---------- אחסון ----------
const loadCfg = async env => (await env.KV.get('cfg', 'json')) || { chat: null, holdings: [], alerts: [], daily: true, digests: true, riskPush: true };
const saveCfg = (env, c) => env.KV.put('cfg', JSON.stringify(c));
const loadSt = async env => (await env.KV.get('st', 'json')) || {};
const saveSt = (env, s) => env.KV.put('st', JSON.stringify(s));
export function cleanCfg(inp, old) {
  const c = { ...old }, num = x => x === '' || x == null ? null : (+x > 0 ? +x : null);
  if (Array.isArray(inp.holdings)) c.holdings = inp.holdings.map(h => { const t = sym(h.t); if (!t) return null; const o = (old.holdings || []).find(x => x.t === t), r = { t, px: num(h.px), stop: num(h.stop), tgt: num(h.tgt), note: String(h.note || '').slice(0, 60) }; r.hit = o && o.stop === r.stop && o.tgt === r.tgt ? o.hit || null : null; return r }).filter(Boolean).slice(0, 60);
  if (Array.isArray(inp.alerts)) c.alerts = inp.alerts.map(a => { const id = String(a.id || Math.random().toString(36).slice(2, 8)).slice(0, 12), t = sym(a.t), type = ['above', 'below', 'move'].includes(a.type) ? a.type : null, val = +a.val; if (!t || !type || !(val > 0)) return null; const o = (old.alerts || []).find(x => x.id === id && x.t === t && x.type === type && x.val === val); return { id, t, type, val, fired: o?.fired || null } }).filter(Boolean).slice(0, 60);
  for (const k of ['daily', 'digests', 'riskPush']) if (typeof inp[k] === 'boolean') c[k] = inp[k];
  return c;
}

// ---------- טלגרם ----------
async function tg(env, method, body, f = fetch) { try { return await (await f(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json() } catch (e) { return { ok: false, error: String(e) } } }
export async function send(env, chat, text, kb, f) { const parts_ = []; let cur = ''; for (const ln of String(text).split('\n')) { if ((cur + '\n' + ln).length > 3800) { parts_.push(cur); cur = ln } else cur += (cur ? '\n' : '') + ln } if (cur) parts_.push(cur); for (let i = 0; i < parts_.length; i++)await tg(env, 'sendMessage', { chat_id: chat, text: parts_[i], parse_mode: 'HTML', disable_web_page_preview: true, ...(i === parts_.length - 1 && kb ? { reply_markup: kb } : {}) }, f) }
const hook = async env => { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('falilo|' + env.TELEGRAM_TOKEN)); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32) };
const same = (a, b) => { a = String(a || ''); b = String(b || ''); if (a.length !== b.length || !a) return false; let r = 0; for (let i = 0; i < a.length; i++)r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0 };
async function getData(env, f = fetch) { const r = await f(DATA_URL + '?t=' + Date.now(), { cf: { cacheTtl: 0 } }); if (!r.ok) throw new Error('data ' + r.status); return r.json() }

// ---------- פקודות ----------
export function fAlerts(cfg) { return cfg.alerts.length ? '<b>🔔 התראות</b>\n' + cfg.alerts.map(x => `#${x.id} ${x.t} ${x.type === 'above' ? 'מעל ' + usd(x.val) : x.type === 'below' ? 'מתחת ל-' + usd(x.val) : 'שינוי יומי מעל ' + x.val + '%'}${x.fired ? ' (הופעלה ' + x.fired + ')' : ''}`).join('\n') + '\n/del מספר למחיקה' : 'אין התראות. דוגמה: /alert NVDA above 150' }
export async function handleText(env, cfg, text, f, st = {}) {
  const [cmd0, ...a] = text.trim().split(/\s+/); let cmd = cmd0.toLowerCase().replace(/@\w+$/, '');
  if (!cmd.startsWith('/') && /^\$?[A-Za-z][A-Za-z.\-]{0,9}$/.test(cmd0) && cmd0.length <= 10) { a.unshift(cmd0.replace('$', '')); cmd = '/stock' }
  const onoff = (v, k, nm) => { if (!['on', 'off'].includes((v || '').toLowerCase())) return `שימוש: ${cmd} on|off`; cfg[k] = v.toLowerCase() === 'on'; return `${nm}: ${cfg[k] ? 'פעיל' : 'כבוי'}` };
  if (cmd === '/help' || cmd === '/start') return { t: HELP, kb: MENU };
  if (cmd === '/menu') return { t: 'מה תרצו לדעת?', kb: MENU };
  if (cmd === '/hold') { const t = sym(a[0]), px = +a[1] || null, kv = {}; for (let i = 2; i < a.length - 1; i += 2) kv[a[i].toLowerCase()] = +a[i + 1]; if (!t) return { t: 'שימוש: /hold NVDA 120.5 [stop 110] [tgt 150]' }; let h = cfg.holdings.find(x => x.t === t); if (!h) { h = { t, px: null, stop: null, tgt: null, note: '' }; cfg.holdings.push(h) } if (px) h.px = px; if (kv.stop > 0) { h.stop = kv.stop; h.hit = null } if (kv.tgt > 0) { h.tgt = kv.tgt; h.hit = null } return { t: `נשמר: ${t}${h.px ? ' · קנייה ' + usd(h.px) : ''}${h.stop ? ' · stop ' + usd(h.stop) : ''}${h.tgt ? ' · יעד ' + usd(h.tgt) : ''}`, save: true } }
  if (cmd === '/unhold') { const t = sym(a[0]); cfg.holdings = cfg.holdings.filter(h => h.t !== t); return { t: `הוסר: ${t}`, save: true } }
  if (cmd === '/alert') { const t = sym(a[0]), type = (a[1] || '').toLowerCase(), val = +a[2]; if (!t || !['above', 'below', 'move'].includes(type) || !(val > 0)) return { t: 'שימוש: /alert NVDA above 150 | below 120 | move 5' }; const id = Math.random().toString(36).slice(2, 6); cfg.alerts.push({ id, t, type, val, fired: null }); return { t: `התראה #${id} נוצרה: ${t} ${type === 'above' ? 'מעל ' + usd(val) : type === 'below' ? 'מתחת ל-' + usd(val) : 'שינוי יומי מעל ' + val + '%'}`, save: true } }
  if (cmd === '/alerts') return { t: fAlerts(cfg) };
  if (cmd === '/del') { const n = cfg.alerts.length; cfg.alerts = cfg.alerts.filter(x => x.id !== a[0]); return { t: n === cfg.alerts.length ? 'לא נמצאה התראה כזו' : 'נמחקה', save: n !== cfg.alerts.length } }
  if (cmd === '/daily') return { t: onoff(a[0], 'daily', 'סיכום בוקר ב-06:00'), save: true };
  if (cmd === '/digest') return { t: onoff(a[0], 'digests', 'טרום מסחר, פתיחה וסגירה'), save: true };
  if (cmd === '/riskpush') return { t: onoff(a[0], 'riskPush', 'התראות סיכון'), save: true };
  if (cmd === '/mute') { const m = /^(\d+)(h|m)?$/i.exec(a[0] || ''); if (!m) return { t: 'שימוש: /mute 2h או /mute 30m' }; const ms = +m[1] * (m[2] && m[2].toLowerCase() === 'm' ? 60e3 : 36e5); return { t: `הודעות לא דחופות מושתקות עד ${new Date(Date.now() + ms).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })}. התראות סיכון חמורות, stop ויעד והתראות המחיר שלך ימשיכו להישלח.`, mute: Date.now() + ms } }
  if (cmd === '/unmute') return { t: 'ההשתקה בוטלה.', mute: 0 };
  const d = await getData(env, f), K = { '/market': () => fMarket(d) + stale(d), '/risk': () => fRisk(d), '/opps': () => fOpps(d), '/danger': () => fDanger(d), '/pension': () => fPension(d), '/earn': () => fEarn(d, cfg), '/sectors': () => fSectors(d) || 'אין נתוני סקטורים כרגע.', '/news': () => fNews(d, 8, new Set((cfg.holdings || []).map(h => h.t))) || 'אין חדשות כרגע.', '/crypto': () => fCrypto(d) || 'אין נתוני קריפטו כרגע.' };
  if (cmd === '/portfolio') return { t: await fPortfolio(d, env, cfg, f) + stale(d), kb: MENU };
  if (cmd === '/week') return { t: await build('weekly', d, env, cfg, f), kb: MENU };
  if (cmd === '/stock') { const t = sym(a[0]); if (!t) return { t: 'שימוש: /stock NVDA' }; return { t: await fStock(d, env, t, f), kb: MENU } }
  if (K[cmd]) return { t: K[cmd](), kb: MENU };
  return { t: 'לא הבנתי. כתבו סמל מניה, או /menu או /help.', kb: MENU };
}
async function onUpdate(env, u, f) {
  const cb = u.callback_query, from = cb ? cb.message?.chat?.id : u.message?.chat?.id; if (!from) return;
  let cfg = await loadCfg(env); const text = cb ? CB[cb.data] || '/menu' : (u.message?.text || '');
  if (!cfg.chat) {
    const mm = /^\/start\s+(\S+)/.exec(text);
    if (mm && same(mm[1], env.SYNC_TOKEN)) { cfg.chat = from; await saveCfg(env, cfg); if (u.message?.message_id) await tg(env, 'deleteMessage', { chat_id: from, message_id: u.message.message_id }, f); await send(env, from, '✅ הבוט חובר. מעכשיו הוא עונה רק לך.\n\n' + HELP, MENU, f); return }
    await send(env, from, 'כדי לחבר את הבוט שלחו: /start ואחריו קוד החיבור שהגדרתם.', null, f); return;
  }
  if (from !== cfg.chat) { await send(env, from, 'הבוט פרטי ולא מורשה לשיחה זו.', null, f); return }
  if (cb) await tg(env, 'answerCallbackQuery', { callback_query_id: cb.id }, f);
  if (!text) return;
  let r; try { r = await handleText(env, cfg, text, f) } catch (e) { r = { t: 'שגיאה בקריאת נתוני האתר: ' + esc(e.message) } }
  if (r.save) await saveCfg(env, cfg); if (r.mute != null) { const st = await loadSt(env); st.mute = r.mute; await saveSt(env, st) }
  await send(env, from, r.t, r.kb, f);
}

// ---------- משימה מתוזמנת (כל 10 דקות) ----------
export async function tick(env, now = new Date(), f = fetch) {
  const cfg = await loadCfg(env); if (!cfg.chat) return 'no chat'; const st = await loadSt(env), il = ilNow(now), et = etNow(now), log = [];
  let d; try { d = await getData(env, f) } catch (e) { return 'no data' }
  st.k = st.k || {}; const once = (k, v) => st.k[k] === v ? false : (st.k[k] = v, true);
  const muted = (st.mute || 0) > now.getTime(), chat = cfg.chat, mine = new Set((cfg.holdings || []).map(h => h.t));
  const N = async (t, o = {}) => { if (!o.crit && muted) return; await send(env, chat, t, o.kb, f) };
  const td = tradingDay(d, et.ds), early = (d.calendar?.early || []).includes(et.ds), ext = td && et.mins >= 240 && et.mins < 1200;   // 04:00-20:00 ET
  const win = (mins, start, len) => mins >= start && mins < start + len;
  // 1) סיכום בוקר (כל יום, גם בשבת)
  if (cfg.daily !== false && win(il.mins, toMin(MORNING), 90) && once('morning', il.ds)) { await N(await build('morning', d, env, cfg, f, now), { kb: MENU }); log.push('morning') }
  // 2) טרום מסחר, פתיחה, סגירה (שעון ניו יורק, ימי מסחר)
  if (cfg.digests !== false && td) for (const [k, hm, len] of [['pre', PRE_ET, 60], ['open', OPEN_ET, 45], ['close', early ? CLOSE_EARLY_ET : CLOSE_ET, 90]]) if (win(et.mins, toMin(hm), len) && once(k, et.ds)) { await N(await build(k, d, env, cfg, f, now)); log.push(k) }
  // 3) מבט שבועי: ראשון 20:00
  if (cfg.digests !== false && il.dow === 0 && win(il.mins, toMin(WEEKLY), 90) && once('weekly', il.ds)) { await N(await build('weekly', d, env, cfg, f, now)); log.push('weekly') }
  // 4) התראות מחיר שהוגדרו (מניות בשעות מסחר מורחבות, קריפטו תמיד)
  let chg = false;
  for (const a of cfg.alerts || []) { if (!isCry(a.t) && !ext) continue; const p = await priceOf(d, env, a.t, f); if (!p) continue; let msg = ''; if (a.type === 'above' && p.price >= a.val && !a.fired) msg = `${a.t} עלתה מעל ${usd(a.val)} (עכשיו ${usd(p.price)})`; else if (a.type === 'below' && p.price <= a.val && !a.fired) msg = `${a.t} ירדה מתחת ל-${usd(a.val)} (עכשיו ${usd(p.price)})`; else if (a.type === 'move' && p.chg != null && Math.abs(p.chg) >= a.val && a.fired !== il.ds) msg = `${a.t} זזה ${sg(p.chg)} (סף ${a.val}%)`; if (msg) { a.fired = il.ds; chg = true; await N('🔔 <b>התראת מחיר</b>\n' + esc(msg), { crit: true }); log.push('alert ' + a.id) } }
  // 5) stop, יעד וקרבה ל-stop בתיק
  for (const h of cfg.holdings || []) { if (!isCry(h.t) && !ext) continue; if (!h.stop && !h.tgt) continue; const p = await priceOf(d, env, h.t, f); if (!p) continue; h.hit = h.hit || {};
    if (h.stop && p.price <= h.stop && !h.hit.stop) { h.hit.stop = il.ds; chg = true; await N(`🛑 <b>${esc(h.t)} הגיעה ל-stop שהגדרת</b> (${usd(h.stop)})\nמחיר עכשיו ${usd(p.price)}${h.px ? ' · ' + sg((p.price / h.px - 1) * 100) + ' מקנייה' : ''}`, { crit: true }); log.push('stop ' + h.t) }
    else if (h.stop && !h.hit.stop && !h.hit.near && p.price <= h.stop * 1.02) { h.hit.near = il.ds; chg = true; await N(`⚠️ <b>${esc(h.t)}</b> במרחק של פחות מ-2% מה-stop (${usd(h.stop)}). מחיר ${usd(p.price)}`, { crit: true }); log.push('near ' + h.t) }
    if (h.tgt && p.price >= h.tgt && !h.hit.tgt) { h.hit.tgt = il.ds; chg = true; await N(`🎯 <b>${esc(h.t)} הגיעה ליעד שהגדרת</b> (${usd(h.tgt)})\nמחיר עכשיו ${usd(p.price)}`, { crit: true }); log.push('tgt ' + h.t) } }
  if (chg) await saveCfg(env, cfg);
  // 6) התראות סיכון כלליות: רק על החמרה (או הקלה)
  const c = conditions(d); if (st.lv == null) st.lv = c.lv; else if (c.lv !== st.lv) { if (cfg.riskPush !== false && c.lv > st.lv) { await N(`🚨 <b>${c.head}</b>\n${c.reasons.map(r => '• ' + esc(r)).join('\n')}\n\nפירוט: ${SITE}\n${NOTE}`, { crit: c.lv >= 2, kb: MENU }); log.push('risk up') } else if (cfg.riskPush !== false) { await N(`ℹ️ הרמה ירדה: <b>${c.head}</b>`); log.push('risk down') } st.lv = c.lv }
  if (cfg.riskPush !== false) {
    // 7) תנועות חריגות בנכסים שבתיק
    for (const h of cfg.holdings || []) { const p = await priceOf(d, env, h.t, f); if (!p || p.chg == null) continue; const lim = isCry(h.t) ? BIG_CRYPTO : BIG_STOCK; if (Math.abs(p.chg) >= lim && (isCry(h.t) || ext) && once('mv|' + h.t, il.ds)) { await N(`${p.chg > 0 ? '📈' : '📉'} <b>${esc(h.t)} ${sg(p.chg)} ${isCry(h.t) ? 'ביממה' : 'היום'}</b> · ${usd(p.price)}${holdFlags(d, h.t).slice(0, 2).map(x => '\n' + x).join('')}`, { crit: true }); log.push('move ' + h.t) } }
    // 8) שינוי מצב טכני בנכסים שבתיק
    st.tech = st.tech || {}; for (const h of cfg.holdings || []) { const s = d.signals?.[h.t]; if (!s) continue; const cur = { a: s.checks?.above150 ?? null, c: s.cross?.state || null }, old = st.tech[h.t]; st.tech[h.t] = cur; if (!old) continue;
      if (old.a === true && cur.a === false) { await N(`📉 <b>${esc(h.t)}</b> ירדה מתחת ל-EMA 150 (${usd(s.price)})`); log.push('ema- ' + h.t) } else if (old.a === false && cur.a === true) { await N(`📈 <b>${esc(h.t)}</b> חזרה מעל EMA 150 (${usd(s.price)})`); log.push('ema+ ' + h.t) }
      if (cur.c && cur.c !== old.c) { await N(`${cur.c === 'golden' ? '✨' : '⚠️'} <b>${esc(h.t)}</b>: ${cur.c === 'golden' ? 'חצייה זהב (EMA 50 מעל 200)' : 'חצייה שלילית (EMA 50 מתחת ל-200)'}`); log.push('cross ' + h.t) }
      if (s.rsi != null && (s.rsi >= 75 || s.rsi <= 25) && once('rsi|' + h.t, il.ds)) { await N(`ℹ️ <b>${esc(h.t)}</b> RSI ${n1(s.rsi, 0)}: ${s.rsi >= 75 ? 'קנייה מוגזמת, תנועה חדה כלפי מעלה' : 'מכירה מוגזמת, תנועה חדה כלפי מטה'}`); log.push('rsi ' + h.t) } }
    // 8.4) הצלבת אסטרטגיות: התראה נפרדת רק כשמניה חדשה נכנסת לרשימת "המקורות מסכימים" (לא על כל רענון)
    for (const r of (d.analysis?.brief?.verdict?.buy || [])) { if (once('crossing|' + r.ticker, il.ds)) { await N(`🎯 <b>הצלבת אסטרטגיות: ${esc(r.ticker)}</b> ${usd(r.price)}\n${esc(r.why || 'מספר מקורות מסכימים על המניה הזו.')}\n${NOTE}`, { crit: true, kb: MENU }); log.push('crossing ' + r.ticker) } }
    // 8.5) ראדר: כל מניה (לא רק בתיק) שהגיעה לדירוג גבוה (90-100) לפי המודל הטכני של האתר
    for (const [t, s] of Object.entries(d.signals || {})) {
      if (t === '^VIX' || isCry(t) || /^[\^]/.test(t) || s?.combined == null) continue;
      if (s.combined >= RADAR_MIN && once('radar|' + t, il.ds)) { await N(`🎯 <b>${esc(t)} קיבלה דירוג גבוה (${s.combined}/100)</b> · ${esc(s.verdict)} · ${usd(s.price)}${s.chg != null ? ` (${sg(s.chg)})` : ''}\n${NOTE}`, { crit: true, kb: MENU }); log.push('radar ' + t) }
    }
    // 9) הלם סקטוריאלי וקריפטו בלחץ (למי שמחזיק קריפטו)
    for (const r of sectorRows(d)) if (Math.abs(r.chg) >= SECTOR_SHOCK && ext && once('sec|' + r.etf, il.ds)) { await N(`🏭 <b>סקטור ${esc(r.name)} ${sg(r.chg)} היום</b> (${esc(r.etf)})`); log.push('sector ' + r.etf) }
    const holdsCry = [...mine].some(isCry), btc = d.signals?.['BTC-USD'] || (d.crypto?.coins || []).find(x => x.sym === 'BTC'), btcChg = btc?.chg ?? btc?.ch24;
    if (holdsCry && btcChg != null && btcChg <= -BIG_CRYPTO && once('btc', il.ds)) { await N(`📉 <b>קריפטו בלחץ</b>: BTC ${sg(btcChg)} ביממה${d.crypto?.fng ? ` · פחד וחמדנות ${d.crypto.fng.value} (${esc(d.crypto.fng.label)})` : ''}`, { crit: true }); log.push('crypto stress') }
    // 10) אירועים על מניות בתיק: אזהרה, חיובי ומעורב
    const seen = new Set(st.seen || []), first = !st.seen; let sent = 0;
    for (const e of d.events || []) { if (seen.has(e.id)) continue; seen.add(e.id); if (first || !mine.has(e.ticker) || e.ageH == null || e.ageH > 24 || sent >= 5 || !confidentEvent(e)) continue; sent++; await N(`${e.tone === 'neg' ? '⚠️' : e.tone === 'pos' ? '✅' : 'ℹ️'} <b>${esc(e.ticker)}</b> · ${esc(e.kindHe)} (${esc(e.conf || '')})\n${esc(e.links?.[0]?.title || '')}${e.links?.[0]?.url ? '\n' + e.links[0].url : ''}`, { crit: e.tone === 'neg' }); log.push('event ' + e.id) }
    st.seen = [...seen].slice(-300);
  }
  // 11) נתונים לא מעודכנים (פעם בשש שעות)
  if (staleH(d) > 3 && now.getTime() - (st.staleAt || 0) > 6 * 36e5) { st.staleAt = now.getTime(); await N(`⏳ הנתונים באתר לא התעדכנו כבר ${Math.round(staleH(d))} שעות. ההתראות עלולות להתעכב. בדקו את GitHub Actions.`, { crit: true }); log.push('stale') }
  const ks = Object.keys(st.k); if (ks.length > 400) for (const k of ks.slice(0, ks.length - 300)) delete st.k[k];
  await saveSt(env, st); return log.join(', ') || 'ok';
}

// ---------- נקודות כניסה ----------
const cors = req => { const o = req.headers.get('origin'); return { 'access-control-allow-origin': o === ORIGIN ? o : ORIGIN, 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS', vary: 'origin' } };
const J = (o, req, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...cors(req) } });
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (u.pathname === '/tg' && req.method === 'POST') { if (!same(req.headers.get('x-telegram-bot-api-secret-token'), await hook(env))) return new Response('no', { status: 401 }); const up = await req.json().catch(() => null); if (up) await onUpdate(env, up); return new Response('ok') }
    if (u.pathname === '/setup') { if (!same(u.searchParams.get('key'), env.SYNC_TOKEN)) return new Response('no', { status: 401 }); const a = await tg(env, 'setWebhook', { url: u.origin + '/tg', secret_token: await hook(env), allowed_updates: ['message', 'callback_query'] }); await tg(env, 'setMyCommands', { commands: [['menu', 'תפריט'], ['market', 'מצב שוק'], ['risk', 'VIX ומשבר'], ['sectors', 'סקטורים'], ['news', 'חדשות'], ['crypto', 'קריפטו'], ['opps', 'חמש בולטות'], ['danger', 'סכנות'], ['portfolio', 'התיק שלי'], ['earn', 'דוחות קרובים'], ['pension', 'פנסיה וגמל'], ['alerts', 'התראות'], ['week', 'מבט שבועי'], ['mute', 'השתקה'], ['help', 'עזרה']].map(([command, description]) => ({ command, description })) }); const me = await tg(env, 'getMe', {}); return new Response(JSON.stringify({ webhook: a, bot: me.result?.username }, null, 1), { headers: { 'content-type': 'application/json' } }) }
    if (u.pathname === '/price' && req.method === 'GET') {
      // מחיר בזמן אמת לכל טיקר (לא רק לרשימת המעקב של הדשבורד) — לשימוש "התיק שלי" (portfolio.html).
      // קריאה ציבורית בלי טוקן: רק נתוני מחיר (קריאה), אותו סיכון כמו data.json הציבורי של האתר. מוגבל ל-CORS של מקור האתר בלבד.
      const raw = (u.searchParams.get('t') || '').split(',').map(s => s.trim().toUpperCase()).filter(s => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s));
      const syms = [...new Set(raw)].slice(0, 15);
      if (!syms.length) return J({ error: 'missing t' }, req, 400);
      let d = {}; try { d = await getData(env) } catch { }
      const out = {};
      await Promise.all(syms.map(async t => { const p = await priceOf(d, env, t); if (p) out[t] = p }));
      return J(out, req);
    }
    if (u.pathname === '/state' || u.pathname === '/sync') {
      const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!same(auth, env.SYNC_TOKEN)) return J({ error: 'unauthorized' }, req, 401);
      let cfg = await loadCfg(env);
      if (u.pathname === '/sync' && req.method === 'POST') { const inp = await req.json().catch(() => null); if (!inp) return J({ error: 'bad json' }, req, 400); cfg = cleanCfg(inp, cfg); await saveCfg(env, cfg) }
      let bot = null; try { bot = (await tg(env, 'getMe', {})).result?.username || null } catch { }
      return J({ bot, paired: !!cfg.chat, holdings: cfg.holdings, alerts: cfg.alerts, daily: cfg.daily !== false, digests: cfg.digests !== false, riskPush: cfg.riskPush !== false }, req);
    }
    return new Response('FALILO bot', { status: 200 });
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(tick(env)) }
};
