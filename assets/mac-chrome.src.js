/* readable source — edit here, then regen with terser into mac-chrome.js */
/* FALILO FINANCE — shared desktop chrome: a floating window frame with a Finder-style sidebar.
   Desktop only (CSS hides it all below 900px — see the @media(max-width:899px) rule in fin.css / each page's <style>).
   Wraps the page's real content (the ".w" container, or a container you pass) without destroying/recreating it,
   so every existing id-based script on the page keeps working untouched.
   Also builds the mobile bottom nav (".mnav", shown only below 900px) with 5 shortcuts, so phones/tablets
   always have a way to navigate even though the sidebar is hidden there. */
!function(){
var nav=[
 {group:"ראשי"},
 {href:"index.html",label:"שוק",icon:'<path d="M3 17l5-5 4 3 6-7 3 3"/>'},
 {group:"ההשקעות שלי"},
 {href:"portfolio.html",label:"התיק שלי",icon:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'},
 {href:"gemel.html",label:"גמל ופנסיה",icon:'<path d="M12 3v18M7 7h7a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8"/>'},
 {href:"savings.html",label:"חיסכון",icon:'<path d="M19 9a5 5 0 0 0-5-5H9a6 6 0 0 0-6 6c0 2 1 3 1 3v4h3v-2h6v2h3v-5s2-1 2-3Z"/><circle cx="15" cy="7" r=".6" fill="currentColor"/>'},
 {href:"loans.html",label:"הלוואות",icon:'<path d="M3 11l9-7 9 7"/><path d="M5 10v9h14v-9"/>'},
 {href:"investors.html",label:"משקיעים",icon:'<path d="M3 20h18M6 20V10M12 20V4M18 20v7"/>'},
 {group:"כלים וניתוח"},
 {href:"stock.html",label:"ניתוח מניה",icon:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'},
 {href:"backtest.html",label:"בקטסט אסטרטגיות",icon:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>'},
 {href:"money-market.html",label:"קרנות כספיות",icon:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>'},
 {href:"israel.html",label:"שוק ישראלי",icon:'<path d="M4 3v18"/><path d="M4 4h12l-2 4 2 4H4"/>'},
 {href:"alerts.html",label:"התראות",icon:'<path d="M6 8a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 20a2 2 0 0 0 4 0"/>'},
 {group:"מדריכים"},
 {href:"trading-guide.html",label:"בקרה למסחר",icon:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'},
 {href:"us-market-guide.html",label:"מדריך שוק אמריקאי",icon:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18"/>'},
 {group:"מערכת"},
 {href:"bot.html",label:"בוט",icon:'<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9V5m-4 8v2m8-2v2"/><circle cx="9" cy="4.5" r="1" fill="currentColor" stroke="none"/>'},
 {href:"about.html",label:"אודות",icon:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.01"/>'}
];
function renderItem(e,cur){
 if(e.group) return '<div class="ms-group">'+e.group+'</div>';
 return '<a href="'+e.href+'"'+(e.href===cur?' class="cur"':"")+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+e.icon+'</svg><span>'+e.label+'</span></a>';
}
window.initMacChrome=function(cur,opt){
 opt=opt||{};
 var w=document.querySelector(opt.contentSelector||".w");
 if(!w)return;
 var win=document.createElement("div");
 win.className="mac-window";win.id="macWindow";
 var side=document.createElement("aside");
 side.className="mac-sidebar";
 side.innerHTML='<div class="ms-brand"><img src="assets/logo-mark.png" alt=""><div><b>falilo</b><small>FINANCE</small></div></div>'+
  '<nav class="ms-nav">'+nav.map(function(e){return renderItem(e,cur)}).join("")+'</nav>'+
  '<div class="ms-sp"></div>'+
  '<div class="ms-user"><i>F</i><span>משתמש אישי</span></div>';
 var content=document.createElement("div");
 content.className="mac-content";
 w.parentNode.insertBefore(win,w);
 win.appendChild(side);
 win.appendChild(content);
 content.appendChild(w);
 var mnav=document.createElement("nav");mnav.className="mnav";mnav.setAttribute("aria-label","ניווט ראשי");
 mnav.innerHTML=["index.html","portfolio.html","gemel.html","investors.html","bot.html"].map(function(h){var e=nav.filter(function(x){return x.href===h})[0];return e?'<a href="'+e.href+'"'+(e.href===cur?' class="cur" aria-current="page"':"")+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+e.icon+'</svg><span>'+e.label+'</span></a>':""}).join("");
 var more=document.createElement("button");more.type="button";more.className="mmore";more.setAttribute("aria-haspopup","true");more.setAttribute("aria-expanded","false");more.setAttribute("aria-label","עוד עמודים");
 more.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg><span>עוד</span>';
 mnav.appendChild(more);
 document.body.appendChild(mnav);
 var backdrop=document.createElement("div");backdrop.className="mdrawer-backdrop";
 document.body.appendChild(backdrop);
 var closeBtn=document.createElement("button");closeBtn.type="button";closeBtn.className="ms-close";closeBtn.setAttribute("aria-label","סגירה");closeBtn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
 side.insertBefore(closeBtn,side.firstChild);
 function openDrawer(){document.body.classList.add("mdrawer-open");more.setAttribute("aria-expanded","true")}
 function closeDrawer(){document.body.classList.remove("mdrawer-open");more.setAttribute("aria-expanded","false")}
 more.onclick=function(){document.body.classList.contains("mdrawer-open")?closeDrawer():openDrawer()};
 backdrop.onclick=closeDrawer;closeBtn.onclick=closeDrawer;
 side.querySelectorAll("nav.ms-nav a").forEach(function(a){a.addEventListener("click",closeDrawer)});
 document.addEventListener("keydown",function(e){if(e.key==="Escape")closeDrawer()});
};
window.tickBadge=function(t){
 for(var h=0,i=0;i<t.length;i++)h=(31*h+t.charCodeAt(i))%360;
 return '<span class="tickbadge"><i class="tb-ic" style="background:hsl('+h+' 55% 42%)">'+t.charAt(0)+'</i><b>'+t+'</b></span>';
};
}();
