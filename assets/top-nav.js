// FALILO · סרגל ניווט עליון משותף (מחליף את הסיידבר הכהה + mnav התחתון הישנים)
// שימוש: <script src="assets/top-nav.js"></script><script>initTopNav('savings.html','חסכונות')</script>
!function(){
"use strict";
var NAV = [
 {href:"index.html", label:"בית"},
 {href:"tracks-pension.html", label:"פנסיה"},
 {href:"tracks-gemel.html", label:"קופת גמל"},
 {href:"money-market.html", label:"קרנות כספיות"},
 {href:"trading-guide.html", label:"מדריכים"},
 {href:"savings-calc.html", label:"מחשבונים"},
 {href:"savings.html", label:"חסכונות"}
];
var CSS =
'.ftn-wrap{position:sticky;top:0;z-index:500;background:color-mix(in srgb,var(--panel,var(--card,#111113)) 92%,transparent);backdrop-filter:blur(14px);border-bottom:1px solid var(--line,var(--bd,#1c1c1e));margin:0 -24px 18px;padding:0 24px}'+
'.ftn-bar{max-width:1280px;margin:0 auto;display:flex;align-items:center;gap:18px;min-height:60px;flex-wrap:wrap}'+
'.ftn-logo{display:flex;align-items:center;gap:8px;margin-inline-start:auto;text-decoration:none;color:inherit;order:3}'+
'.ftn-logo img{width:26px;height:26px;object-fit:contain}.ftn-logo b{font:800 13.5px Inter,sans-serif;letter-spacing:.1em;color:var(--ink,var(--tx,#f5f5f7))}.ftn-logo small{display:block;font:700 7px Inter;letter-spacing:.25em;color:var(--mut,#8e8e93)}'+
'.ftn-links{display:flex;gap:4px;flex-wrap:wrap;order:2}'+
'.ftn-links a{display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border-radius:99px;color:var(--mut,#8e8e93);text-decoration:none;font:600 13.5px Heebo,sans-serif;white-space:nowrap;border-bottom:2px solid transparent}'+
'.ftn-links a:hover{color:var(--ink,var(--tx,#f5f5f7));background:color-mix(in srgb,var(--ink,#fff) 6%,transparent)}'+
'.ftn-links a.cur{color:var(--g2,#1d7a40);border-bottom-color:var(--g2,#1d7a40);font-weight:700}'+
'.ftn-tools{display:flex;align-items:center;gap:6px;order:1}'+
'.ftn-tools button,.ftn-tools a{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;border:0;background:transparent;color:var(--mut,#8e8e93);cursor:pointer}'+
'.ftn-tools button:hover,.ftn-tools a:hover{background:color-mix(in srgb,var(--ink,#fff) 8%,transparent);color:var(--ink,var(--tx,#f5f5f7))}'+
'.ftn-tools svg{width:19px;height:19px}'+
'.ftn-login{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 14px;border-radius:99px;background:var(--panel2,var(--bd,#1c1c1e));color:var(--ink,var(--tx,#f5f5f7));text-decoration:none;font:600 12.5px Heebo,sans-serif;white-space:nowrap}'+
'.ftn-crumb{max-width:1280px;margin:10px auto 0;display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mut,#8e8e93)}'+
'.ftn-crumb svg{width:14px;height:14px}'+
'@media(max-width:860px){.ftn-links{order:3;width:100%;justify-content:flex-start;overflow-x:auto;gap:2px;padding-bottom:6px;-webkit-overflow-scrolling:touch}.ftn-links a{padding:8px 11px;font-size:12.5px}.ftn-logo{order:1}.ftn-tools{order:2;margin-inline-start:0}.ftn-login span{display:none}}';

function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}

window.initTopNav = function(cur, pageLabel){
 if(document.querySelector(".ftn-wrap")) return;
 var style=document.createElement("style"); style.textContent=CSS; document.head.appendChild(style);

 // מסירים סיידבר/חלון/mnav ישנים אם קיימים בעמוד (מ-initMacChrome הישן או מ-markup סטטי)
 var oldWin=document.getElementById("macWindow");
 if(oldWin){
  var contentEl=oldWin.querySelector(".mac-content");
  if(contentEl){ while(contentEl.firstChild) oldWin.parentNode.insertBefore(contentEl.firstChild, oldWin); }
  oldWin.remove();
 }
 document.querySelectorAll("nav.mnav, .mdrawer-backdrop").forEach(function(n){ n.remove() });

 var wrap=document.createElement("div"); wrap.className="ftn-wrap";
 var links=NAV.map(function(n){ return '<a href="'+n.href+'"'+(n.href===cur?' class="cur" aria-current="page"':'')+'>'+esc(n.label)+'</a>' }).join("");
 wrap.innerHTML =
  '<div class="ftn-bar">'+
   '<div class="ftn-tools">'+
    '<button type="button" aria-label="חיפוש"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></button>'+
    '<button type="button" aria-label="התראות"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 20a2 2 0 0 0 4 0"/></svg></button>'+
    '<a class="ftn-login" href="about.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg><span>התחברות</span></a>'+
   '</div>'+
   '<nav class="ftn-links" aria-label="ניווט ראשי">'+links+'</nav>'+
   '<a class="ftn-logo" href="index.html"><div><b>falilo</b><small>FINANCE</small></div><img src="assets/logo-mark.png" alt=""></a>'+
  '</div>';
 document.body.insertBefore(wrap, document.body.firstChild);

 if(pageLabel){
  var crumb=document.createElement("div"); crumb.className="ftn-crumb";
  crumb.innerHTML='<a href="index.html" style="color:inherit;text-decoration:none">FALILO FINANCE</a><span>/</span><span>'+esc(pageLabel)+'</span>';
  var w=document.querySelector(".w");
  if(w) w.insertBefore(crumb, w.firstChild);
 }
};
}();
