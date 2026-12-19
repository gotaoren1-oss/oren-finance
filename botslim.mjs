// גרסה רזה של data.json עבור בוט הטלגרם (קטנה ומהירה לפענוח). אותו מבנה, רק השדות שהבוט צריך.
const pick = (o, ks) => Object.fromEntries(ks.filter(k => o && o[k] !== undefined).map(k => [k, o[k]]));
const H = h => ({ ...pick(h, ['title', 'url', 'src', 'topic', 'tone', 'date', 'tk', 'sectors', 'verb', 'why', 'key', 'he']) });
export function botSlim(d) {
  const v = d.analysis?.brief?.verdict || {};
  const row = r => ({ ...pick(r, ['ticker', 'price', 'support', 'target', 'upside', 'rsi', 'combined', 'why', 'analyst']), pro: (r.pro || []).slice(0, 3), con: (r.con || []).slice(0, 2) });
  return {
    updated: d.updated, macroCal: (d.macroCal?.items || []).slice(0, 40), calendar: { holidays: d.calendar?.holidays || [], early: d.calendar?.early || [] },
    signals: Object.fromEntries(Object.entries(d.signals || {}).map(([k, s]) => [k, { ...pick(s, ['price', 'chg', 'date', 'e50', 'e150', 'e200', 'rsi', 'stop', 'stopPct', 'combined', 'status', 'verdict']), checks: s.checks ? pick(s.checks, ['above150', 'above50', 'rsi50', 'cross']) : undefined, cross: s.cross ? pick(s.cross, ['state', 'daysAgo']) : undefined }])),
    market: { rules: (d.market?.rules || []).map(r => pick(r, ['label', 'state', 'value'])) },
    crisis: d.crisis ? { ...pick(d.crisis, ['score', 'level', 'label', 'say', 'asof']), items: (d.crisis.items || []).map(i => pick(i, ['id', 'name', 'st'])) } : null,
    events: (d.events || []).map(e => ({ ...pick(e, ['id', 'ticker', 'kind', 'kindHe', 'tone', 'conf', 'ageH']), links: (e.links || []).slice(0, 2).map(l => pick(l, ['title', 'url', 'src'])) })),
    macro: (d.macro?.items || []).map(i => pick(i, ['name', 'value', 'status', 'tone'])),
    crypto: { fng: d.crypto?.fng?.now || null, coins: (d.crypto?.coins || []).map(c => pick(c, ['sym', 'price', 'ch24', 'ch7'])) },
    headlines: { market: (d.headlines?.market || []).slice(0, 14).map(H), crypto: (d.headlines?.crypto || []).slice(0, 8).map(H) },
    news: (d.news || []).slice(0, 90).map(n => pick(n, ['title', 'url', 'src', 'ageH'])),
    analysis: {
      mood: d.analysis?.mood ? pick(d.analysis.mood, ['label', 'score']) : null,
      brief: { stance: d.analysis?.brief?.stance || null, verdict: { buy: (v.buy || []).map(row), wait: (v.wait || []).map(row), beware: (v.beware || []).map(row), mktWarn: v.mktWarn || [], crossEvents: (v.crossEvents || []).map(c => pick(c, ['ticker', 'kind', 'age', 'unit', 'tf'])) } },
      risks: (d.analysis?.risks || []).map(r => pick(r, ['title', 'detail', 'level'])),
      earnings: (d.analysis?.earnings || []).map(e => pick(e, ['ticker', 'date', 'note'])),
      sectors: (d.analysis?.sectors || []).map(s => pick(s, ['name', 'etf', 'score', 'note'])),
      themes: (d.analysis?.themes || []).slice(0, 8).map(t => pick(t, ['topic', 'count', 'tickers', 'sentiment'])),
      crypto: d.analysis?.crypto ? pick(d.analysis.crypto, ['view', 'btc', 'eth']) : null
    },
    alerts: d.alerts ? { marketWarn: d.alerts.marketWarn || [], n: d.alerts.n, items: Object.fromEntries(Object.entries(d.alerts.items || {}).filter(([, v]) => v.level === 'severe').map(([k, v]) => [k, pick(v, ['level', 'reasons'])])) } : null
  };
}
