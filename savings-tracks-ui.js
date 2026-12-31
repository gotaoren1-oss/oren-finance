// FALILO · תצוגת מסלול חיסכון בודד (פנסיה / גמל / השתלמות): טבלת מסלולים אמיתית + מחשבון גיל-וסיכון
// שימוש: <script>initTrackPage('pen'|'gm'|'hs')</script> אחרי טעינת meitav-tracks.js ואחרי שה-DOM (עם האלמנטים שלמטה) קיים בעמוד.
(function(global){
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const nf=(x,d=1)=>x==null?'—':(+x).toLocaleString('he-IL',{maximumFractionDigits:d,minimumFractionDigits:d});
const RISK_HE={s:'סולידי — תנודתיות נמוכה, ירידות קטנות וקצרות',b:'מאוזן — תנודתיות בינונית, שילוב מניות ואג"ח',h:'מנייתי — תנודתיות גבוהה, פוטנציאל צמיחה גבוה יותר'};
const CAT_HE={equity:'מנייתי',general:'כללי/מאוזן',upTo25:'עד 25% מניות',noStocks:'ללא מניות (סולידי)'};

async function loadTracksData(){
  try{const r=await fetch('savings-tracks.json?_='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;return await r.json()}catch{return null}
}

function fundRow(prod,cat,fund,data){
  const item=data&&data.items&&data.items.find(i=>i.product===prod&&i.category===cat);
  const ytd=item&&item.return_12m_pct!=null?nf(item.return_12m_pct,1)+'%':'<span class="hint">אין נתון מאומת</span>';
  const y5=item&&item.return_5y_avg_pct!=null?nf(item.return_5y_avg_pct,1)+'%':'—';
  const fee=item&&item.management_fee_pct!=null?nf(item.management_fee_pct,2)+'%':'<span class="hint">אין נתון מאומת</span>';
  const risk=item&&item.risk_label?item.risk_label:'—';
  const asof=item&&item.as_of?`<span class="hint" style="font-size:10.5px">${esc(item.as_of)}</span>`:'';
  const src=item&&item.source_url?`<a href="${esc(item.source_url)}" target="_blank" rel="noopener">מקור</a> ${asof}`:(asof||'');
  return `<tr><td>${esc(CAT_HE[cat])}</td><td>${esc(fund[0])}<div class="hint" style="margin:0">מספר קופה/קרן: ${fund[1]}</div></td><td>${esc(risk)}</td><td class="n">${y5}</td><td class="n"><b>${ytd}</b></td><td class="n">${fee}</td><td class="hint">${src}</td></tr>`;
}

async function initTrackPage(prod){
  const def=window.MEITAV&&MEITAV.TRACKS[prod];if(!def)return;
  const data=await loadTracksData();
  const rows=[];
  for(const cat of ['equity','general','upTo25','noStocks']){
    const fund=def[cat]&&def[cat][0];if(!fund)continue;
    rows.push(fundRow(prod,cat,fund,data));
  }
  $('tbl').innerHTML=`<tr><th>מסלול</th><th>קרן (לדוגמה)</th><th>רמת סיכון</th><th>ממוצע שנתי 5 שנים</th><th>תשואה מתחילת השנה</th><th>דמי ניהול</th><th>מקור</th></tr>${rows.join('')}`;
  if(data){
    const dt=new Date(data.updated_at);
    $('tblSrc').innerHTML=`<span style="font-size:11px">עודכן: ${esc(dt.toLocaleDateString('he-IL'))} ${esc(dt.toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}))} · מקור: ${esc(data.source||'')}</span>`;
  } else {
    $('tblSrc').textContent='הנתונים ממתינים לריצה הראשונה של סוכן הנתונים השבועי. בינתיים מוצגים שם ומספר הקרן בלבד.';
  }
  $('tblNote').textContent=(def.note?def.note+' · ':'')+'תשואת "מתחילת השנה" אינה תשואת 12 חודשים מלאה — כך מדווח המקור הרשמי (גמל-נט/פנסיה-נט).';

  // מחשבון גיל וסיכון
  function recalc(){
    const age=+$('age').value||0,hor=+$('hor').value||0,tol=$('tol').value;
    let rec='b';if(hor&&hor<5||tol==='l')rec='s';else if(hor>=15&&tol==='h')rec='h';else if(age>=55&&rec==='h')rec='b';
    window.fetch('data.json?_='+Date.now()).then(r=>r.json()).then(d=>{
      const ctx=d.crisis?{crisisScore:d.crisis.score,trendUp:(d.market?.trend||[]).filter(x=>x.state===true).length}:{};
      renderRec(prod,rec,ctx);
    }).catch(()=>renderRec(prod,rec,{}));
    $('riskWhy').innerHTML=`התאמה ראשונית לפי מה שהזנת: <b>${esc(RISK_HE[rec].split(' — ')[0])}</b>. ${esc(RISK_HE[rec].split(' — ')[1]||'')}`;
  }
  function renderRec(prod,riskId,ctx){
    const R=MEITAV.recommend(prod,riskId,ctx);if(!R){$('recBox').innerHTML='';return}
    const rowsR=R.lines.filter(l=>l.fund).map(l=>`<tr><td>${esc(l.catLabel)}</td><td class="n"><b>${l.pct}%</b></td><td>${esc(l.fund.name)}<div class="hint" style="margin:0">מספר ${l.fund.num}</div></td></tr>`).join('');
    const tiltNote=R.why?`<div class="hint" style="margin-top:6px">⚖️ ${esc(R.why)}</div>`:'';
    $('recBox').innerHTML=`<div class="card" style="margin-top:10px;--c:var(--gold)"><h2 style="margin:0 0 6px">התמהיל המוצע ל${esc(R.productLabel)}</h2><div style="overflow:auto"><table><tr><th>קטגוריה</th><th>אחוז</th><th>מסלול לדוגמה</th></tr>${rowsR}</table></div>${tiltNote}${R.note?`<div class="hint" style="margin-top:6px">ℹ️ ${esc(R.note)}</div>`:''}<div class="hint" style="margin-top:8px">התמהיל נקבע לפי כללים קבועים (רמת סיכון + מצב שוק ידוע כרגע), ואינו תחזית ואינו ייעוץ אישי. יש לאמת דמי ניהול ותשואות מול הגוף המנהל לפני החלטה.</div></div>`;
  }
  ['age','hor','tol'].forEach(id=>$(id)&&($(id).oninput=recalc));
  recalc();
}
global.initTrackPage=initTrackPage;
})(window);
