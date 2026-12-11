// בדיקה חד-פעמית: האם מאגרי המידע הממשלתיים של קופות הגמל/הפנסיה נגישים מהרצה אוטומטית. כותב את התוצאה ל-savings-probe.json
const out = { at: new Date().toISOString(), tests: [] };
async function t(name, url) {
  const r = { name, url };
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 falilo-probe' }, signal: AbortSignal.timeout(30000) });
    r.status = res.status; r.type = res.headers.get('content-type');
    const txt = await res.text(); r.bytes = txt.length; r.sample = txt.slice(0, 600);
    try { const j = JSON.parse(txt); r.json = true; if (j.result?.results) r.datasets = j.result.results.map(x => ({ title: x.title, name: x.name, org: x.organization?.title, modified: x.metadata_modified, resources: (x.resources || []).slice(0, 6).map(y => ({ name: y.name, format: y.format, id: y.id, url: y.url })) })); } catch { r.json = false; }
  } catch (e) { r.error = String(e.message || e); }
  out.tests.push(r);
}
await t('data.gov.il: גמל', 'https://data.gov.il/api/3/action/package_search?q=' + encodeURIComponent('קופות גמל') + '&rows=10');
await t('data.gov.il: פנסיה', 'https://data.gov.il/api/3/action/package_search?q=' + encodeURIComponent('קרנות פנסיה') + '&rows=10');
await t('data.gov.il: השתלמות', 'https://data.gov.il/api/3/action/package_search?q=' + encodeURIComponent('קרנות השתלמות') + '&rows=10');
await t('data.gov.il: גמל-נט', 'https://data.gov.il/api/3/action/package_search?q=gemelnet&rows=10');
await t('gemelnet', 'https://gemelnet.cma.gov.il/views/dataservices.aspx');
await t('pensyanet', 'https://pensyanet.cma.gov.il/');
await t('BoI interest', 'https://www.boi.org.il/PublicApi/GetInterest');
await import('node:fs').then(fs => fs.writeFileSync('savings-probe.json', JSON.stringify(out, null, 1)));
console.log(out.tests.map(x => `${x.name}: ${x.status || x.error} ${x.datasets ? x.datasets.length + ' datasets' : ''}`).join('\n'));
