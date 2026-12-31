// FALILO · כפתור מניפה משותף — עיגול צף אחד שפותח את כל 14 תחומי האתר, מעל כל עמוד.
// מחליף את מנגנון הניווט הישן במובייל (כפתור "עוד" + מגירת mac-sidebar/mnav).
// שימוש: <script src="assets/fan-nav.js"></script><script>initFanNav('index.html')</script>
!function(){
"use strict";
var DOMAINS=[
 {id:"markets",label:"שווקים",sub:"מדדים חיים ותנודה",href:"index.html#markets",group:"g1",icon:'<path d="M3 17l5-5 4 3 6-7 3 3"/>'},
 {id:"brief",label:"המסקנה",sub:"FALILO BRIEF",href:"index.html#brief",group:"g1",icon:'<path d="M9 13l2 2 4-4"/><circle cx="12" cy="12" r="9"/>'},
 {id:"macro",label:"מאקרו",sub:"ריבית, אינפלציה ותעסוקה",href:"index.html#macro",group:"g1",icon:'<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>'},
 {id:"crypto",label:"קריפטו",sub:"BTC · ETH ופחד וחמדנות",href:"index.html#crypto",group:"g1",icon:'<circle cx="12" cy="12" r="9"/><path d="M10 8h3a2 2 0 1 1 0 4H9m1 0h3a2 2 0 1 1 0 4h-4M11 7v10"/>'},
 {id:"earn",label:"דוחות",sub:"לוח דוחות קרובים",href:"index.html#earn",group:"g1",icon:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h3"/>'},
 {id:"radar",label:"רדאר",sub:"אירועי מניות בזמן אמת",href:"index.html#radar",group:"g1",icon:'<circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="9"/>'},
 {id:"scan",label:"סורק",sub:"בקטסט אסטרטגיות",href:"backtest.html",group:"g1",icon:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>'},
 {id:"stock",label:"מניות",sub:"ניתוח טכני לכל מניה",href:"stock.html",group:"g2",icon:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'},
 {id:"investors",label:"משקיעים",sub:"13F ותנועות מוסדיות",href:"investors.html",group:"g2",icon:'<path d="M3 20h18M6 20V10M12 20V4M18 20v7"/>'},
 {id:"portfolio",label:"התיק שלי",sub:"מעקב והחזקות",href:"portfolio.html",group:"g2",icon:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'},
 {id:"savings",label:"חיסכון ופנסיה",sub:"גמל, השתלמות וחסכונות",href:"savings.html",group:"g3",icon:'<path d="M19 9a5 5 0 0 0-5-5H9a6 6 0 0 0-6 6c0 2 1 3 1 3v4h3v-2h6v2h3v-5s2-1 2-3Z"/>'},
 {id:"loans",label:"משכנתאות והלוואות",sub:"החזר חודשי וריבית",href:"loans.html",group:"g3",icon:'<path d="M3 11l9-7 9 7"/><path d="M5 10v9h14v-9"/>'},
 {id:"mmf",label:"קרנות כספיות",sub:"טופ 3 שבועי",href:"money-market.html",group:"g3",icon:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>'},
 {id:"bot",label:"בוט טלגרם",sub:"עדכונים ישירות לטלגרם",href:"bot.html",group:"g4",icon:'<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9V5m-4 8v2m8-2v2"/>'}
];
var GROUPS={g1:{name:"שוק וניתוח",color:"#1d7a40"},g2:{name:"מניות והשקעות",color:"#4a82c4"},g3:{name:"הכסף שלי",color:"#ffd60a"},g4:{name:"אוטומציה",color:"#5ec9d9"}};

var CSS='.fnw{position:fixed;inset-inline-end:auto;inset-inline-start:16px;bottom:max(16px,env(safe-area-inset-bottom));z-index:9000;font-family:Heebo,system-ui,Arial,sans-serif}'+
'.fnbtn{display:flex;align-items:center;gap:8px;background:linear-gradient(145deg,#1d7a40,#135029);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:999px;height:58px;padding:0 10px 0 0;cursor:pointer;box-shadow:0 10px 26px rgba(0,0,0,.4),0 0 0 0 rgba(29,122,64,.5);transition:box-shadow .25s,background .25s;min-width:58px;min-height:44px}'+
'.fnbtn .fnc{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;flex:none;position:relative;transition:transform .3s}'+
'.fnbtn .fnc svg{width:26px;height:26px;transition:transform .3s}'+
'.fnbtn .fnlabel{font-size:13px;font-weight:700;white-space:nowrap;padding-inline-end:14px;transition:opacity .2s,width .2s}'+
'.fnbtn .fnbadge{position:absolute;top:-2px;inset-inline-end:-2px;background:#ffd60a;color:#1d1d1f;font:800 10px Inter,sans-serif;min-width:17px;height:17px;border-radius:99px;display:grid;place-items:center;padding:0 3px}'+
'@media(prefers-reduced-motion:no-preference){.fnbtn{animation:fnpulse 2.6s ease-in-out infinite}}'+
'@keyframes fnpulse{0%,100%{box-shadow:0 10px 26px rgba(0,0,0,.4),0 0 0 0 rgba(29,122,64,.45)}50%{box-shadow:0 10px 26px rgba(0,0,0,.4),0 0 0 10px rgba(29,122,64,0)}}'+
'.fnw.open .fnbtn{background:#0d2417;animation:none}.fnw.open .fnbtn .fnc{box-shadow:0 0 0 2px #1d7a40}.fnw.open .fnbtn .fnc svg{transform:rotate(135deg)}.fnw.open .fnbtn .fnlabel{opacity:0;width:0;padding:0;overflow:hidden}'+
'.fnbackdrop{position:fixed;inset:0;background:rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .2s;z-index:8999}.fnw.open~.fnbackdrop,.fnbackdrop.on{opacity:1;pointer-events:auto}'+
'.fnpanel{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom) + 70px);inset-inline-start:16px;width:588px;max-width:calc(100vw - 32px);max-height:70vh;overflow:auto;background:color-mix(in srgb,#111113 92%,transparent);backdrop-filter:blur(18px);border:1px solid #1c1c1e;border-radius:22px;box-shadow:0 24px 60px rgba(0,0,0,.55);padding:16px;display:none;z-index:9001;color:#f5f5f7}'+
'.fnw.open .fnpanel{display:block}'+
'.fnpanel h4{margin:14px 0 8px;font-size:11px;letter-spacing:.06em;color:#8e8e93;text-transform:uppercase}.fnpanel h4:first-child{margin-top:0}'+
'.fngrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}'+
'.fntile{display:flex;align-items:center;gap:9px;padding:10px;border-radius:14px;background:#17181b;border:1px solid #1c1c1e;text-decoration:none;color:#f5f5f7;min-height:54px;opacity:0;transform:translateY(10px) scale(.9);transition:transform .2s,opacity .2s,background .15s}'+
'.fnw.open .fntile.in{opacity:1;transform:none}'+
'.fntile:hover,.fntile:focus-visible{background:#1c1c1e}.fntile.cur{outline:2px solid var(--fnc,#1d7a40)}'+
'.fntile .fi{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--fnc,#1d7a40) 20%,transparent);color:var(--fnc,#1d7a40)}'+
'.fntile .fi svg{width:16px;height:16px}'+
'.fntile b{display:block;font-size:12.5px;line-height:1.3}.fntile span{display:block;font-size:10.5px;color:#8e8e93;line-height:1.3}'+
'.fnlegend{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid #1c1c1e}.fnlegend span{display:flex;align-items:center;gap:5px;font-size:10.5px;color:#8e8e93}.fnlegend i{width:8px;height:8px;border-radius:50%}'+
'@media(min-width:768px) and (max-width:1023px){.fnpanel{width:min(474px,calc(100vw - 32px))}}'+
'@media(max-width:767px){.fnw{inset-inline-start:max(12px,env(safe-area-inset-left))}.fnbtn .fnc{width:64px;height:64px}.fnbtn{height:64px}.fnpanel{inset-inline-start:12px;width:calc(100vw - 24px);max-height:75vh}.fngrid{grid-template-columns:repeat(2,1fr)}.fntile{min-height:54px}}'+
'@media(prefers-reduced-motion:reduce){.fntile{transition:none;opacity:1;transform:none}.fnbtn{animation:none}}';

function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}

window.initFanNav=function(cur){
 if(document.querySelector(".fnw"))return; // לא כפול אם כבר אותחל
 var style=document.createElement("style");style.textContent=CSS;document.head.appendChild(style);
 var wrap=document.createElement("div");wrap.className="fnw";
 var btn=document.createElement("button");btn.type="button";btn.className="fnbtn";btn.setAttribute("aria-haspopup","true");btn.setAttribute("aria-expanded","false");btn.setAttribute("aria-label","כל התחומים");
 btn.innerHTML='<span class="fnc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></svg><span class="fnbadge">14</span></span><span class="fnlabel">כל התחומים</span>';
 var panel=document.createElement("div");panel.className="fnpanel";panel.setAttribute("role","menu");
 var order=["g1","g2","g3","g4"],html="";
 order.forEach(function(g){
  html+='<h4>'+esc(GROUPS[g].name)+'</h4><div class="fngrid">'+DOMAINS.filter(function(d){return d.group===g}).map(function(d){
   var isCur=(d.href===cur)||(cur&&d.href.indexOf(cur+"#")===0);
   return '<a class="fntile'+(isCur?" cur":"")+'" role="menuitem" href="'+d.href+'" style="--fnc:'+GROUPS[g].color+'"'+(isCur?' aria-current="page"':"")+'><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d.icon+'</svg></span><span><b>'+esc(d.label)+'</b><span>'+esc(d.sub)+'</span></span></a>';
  }).join("")+'</div>';
 });
 html+='<div class="fnlegend">'+order.map(function(g){return '<span><i style="background:'+GROUPS[g].color+'"></i>'+esc(GROUPS[g].name)+'</span>'}).join("")+'</div>';
 panel.innerHTML=html;
 var backdrop=document.createElement("div");backdrop.className="fnbackdrop";
 wrap.appendChild(btn);wrap.appendChild(panel);
 document.body.appendChild(backdrop);document.body.appendChild(wrap);

 var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 function open(){
  wrap.classList.add("open");btn.setAttribute("aria-expanded","true");backdrop.classList.add("on");
  var tiles=panel.querySelectorAll(".fntile");
  tiles.forEach(function(t,i){
   if(reduced){t.classList.add("in");return}
   t.classList.remove("in");
   setTimeout(function(){t.classList.add("in")},26*i);
  });
  document.addEventListener("keydown",onKey);
 }
 function close(){
  wrap.classList.remove("open");btn.setAttribute("aria-expanded","false");backdrop.classList.remove("on");
  document.removeEventListener("keydown",onKey);
 }
 function onKey(e){
  if(e.key==="Escape"){close();btn.focus()}
 }
 btn.onclick=function(){wrap.classList.contains("open")?close():open()};
 backdrop.onclick=close;
 document.addEventListener("click",function(e){if(wrap.classList.contains("open")&&!wrap.contains(e.target)&&e.target!==backdrop)close()});
 panel.querySelectorAll(".fntile").forEach(function(a){a.addEventListener("click",function(){close()})});
};
}();
