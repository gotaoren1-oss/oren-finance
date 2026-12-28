/* readable source — edit here, then regen with terser into mac-chrome.js */
/* FALILO FINANCE — shared desktop chrome: a floating window frame with a Finder-style sidebar.
   Desktop only (CSS hides it all below 900px — see the @media(max-width:899px) rule in fin.css / each page's <style>).
   Wraps the page's real content (the ".w" container, or a container you pass) without destroying/recreating it,
   so every existing id-based script on the page keeps working untouched. */
(function(){
  var PAGES=[
    {href:'index.html',label:'שוק',icon:'<path d="M3 17l5-5 4 3 6-7 3 3"/>'},
    {href:'portfolio.html',label:'התיק שלי',icon:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'},
    {href:'gemel.html',label:'גמל ופנסיה',icon:'<path d="M12 3v18M7 7h7a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8"/>'},
    {href:'investors.html',label:'משקיעים',icon:'<path d="M3 20h18M6 20V10M12 20V4M18 20v7"/>'},
    {href:'savings.html',label:'חיסכון',icon:'<path d="M19 9a5 5 0 0 0-5-5H9a6 6 0 0 0-6 6c0 2 1 3 1 3v4h3v-2h6v2h3v-5s2-1 2-3Z"/><circle cx="15" cy="7" r=".6" fill="currentColor"/>'},
    {href:'loans.html',label:'הלוואות',icon:'<path d="M3 11l9-7 9 7"/><path d="M5 10v9h14v-9"/>'},
    {href:'bot.html',label:'בוט',icon:'<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9V5m-4 8v2m8-2v2"/><circle cx="9" cy="4.5" r="1" fill="currentColor" stroke="none"/>'},
    {href:'about.html',label:'אודות',icon:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.01"/>'}
  ];

  function svg(d){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'}

  window.initMacChrome=function(curHref,opts){
    opts=opts||{};
    var contentEl=document.querySelector(opts.contentSelector||'.w');
    if(!contentEl)return;

    // ---- window wrap (real DOM move, keeps all ids/listeners on contentEl intact) ----
    var win=document.createElement('div');win.className='mac-window';win.id='macWindow';
    var sidebar=document.createElement('aside');sidebar.className='mac-sidebar';
    sidebar.innerHTML=
      '<div class="ms-brand"><img src="assets/logo-mark.png" alt=""><div><b>falilo</b><small>FINANCE</small></div></div>'+
      '<nav class="ms-nav">'+PAGES.map(function(p){return '<a href="'+p.href+'"'+(p.href===curHref?' class="cur"':'')+'>'+svg(p.icon)+'<span>'+p.label+'</span></a>'}).join('')+'</nav>'+
      '<div class="ms-sp"></div>'+
      '<div class="ms-user"><i>F</i><span>משתמש אישי</span></div>';
    var contentWrap=document.createElement('div');contentWrap.className='mac-content';

    contentEl.parentNode.insertBefore(win,contentEl);
    win.appendChild(sidebar);win.appendChild(contentWrap);
    contentWrap.appendChild(contentEl);
  };

  // generic hashed-color ticker badge (never a real company logo)
  window.tickBadge=function(sym){
    var h=0;for(var i=0;i<sym.length;i++)h=(h*31+sym.charCodeAt(i))%360;
    var col='hsl('+h+' 55% 42%)';
    return '<span class="tickbadge"><i class="tb-ic" style="background:'+col+'">'+sym.charAt(0)+'</i><b>'+sym+'</b></span>';
  };
})();
