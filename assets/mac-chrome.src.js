/* readable source — edit here, then regen with terser/csso into mac-chrome.js / fin.css */
/* FALILO FINANCE — shared macOS desktop chrome (menu bar, traffic lights, Finder sidebar, Dock).
   Desktop only (CSS hides it all below 900px — see the @media(max-width:899px) rule in fin.css / each page's <style>).
   Wraps the page's real content (the ".w" container, or a container you pass) without destroying/recreating it,
   so every existing id-based script on the page keeps working untouched. */
(function(){
  var PAGES=[
    {href:'index.html',label:'שוק',icon:'<path d="M3 17l5-5 4 3 6-7 3 3"/>'},
    {href:'portfolio.html',label:'התיק שלי',icon:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'},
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

    // ---- menu bar ----
    var navLinks=PAGES.map(function(p){return '<a href="'+p.href+'">'+p.label+'</a>'}).join('');
    var menubar=document.createElement('div');
    menubar.className='mac-menubar';
    menubar.id='macMenubar';
    menubar.innerHTML=
      '<span class="mm-app">FALILO FINANCE</span>'+
      '<div class="mm-item" data-menu="nav"><span>ניווט</span><div class="mm-drop">'+navLinks+'</div></div>'+
      '<div class="mm-item" data-menu="view"><span>תצוגה</span><div class="mm-drop"><button data-act="toggle-theme">מצב יום / לילה</button></div></div>'+
      '<div class="mm-item" data-menu="history"><span>היסטוריה</span><div class="mm-drop" id="mmHistory"></div></div>'+
      '<div class="mm-item" data-menu="window"><span>חלון</span><div class="mm-drop"><button data-act="toggle-max">הגדלה / גודל רגיל</button><button data-act="toggle-fullscreen">מסך מלא</button></div></div>'+
      '<div class="mm-item" data-menu="help"><span>עזרה</span><div class="mm-drop"><button data-act="show-help">גילוי נאות</button><a href="about.html">על falilo</a></div></div>'+
      '<span class="mm-sp"></span>'+
      '<span class="mm-sys">'+
        svg('<path d="M2 8.5a16 16 0 0 1 20 0M5.5 12a11 11 0 0 1 13 0M9 15.5a6 6 0 0 1 6 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/>')+
        svg('<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4" stroke-linecap="round"/><rect x="4" y="9" width="12" height="6" fill="currentColor" stroke="none"/>')+
        '<span class="mm-clock" id="mmClock">--:--</span>'+
      '</span>';
    document.body.insertBefore(menubar,document.body.firstChild);

    // ---- help popover ----
    var help=document.createElement('div');
    help.className='mac-help-pop';help.id='macHelp';
    help.innerHTML='<div class="box"><h3>גילוי נאות</h3><p>כלי מחקר המבוסס על מקורות חיצוניים ולא ייעוץ השקעות. ניתוח אוטומטי עלול לטעות, ויש לבדוק בעצמך לפני כל החלטה. האתר לא ממליץ על פוזיציות שורט — תמיד Long Only.</p><button>הבנתי</button></div>';
    help.querySelector('button').onclick=function(){help.classList.remove('on')};
    document.body.insertBefore(help,menubar.nextSibling);

    // ---- window wrap (real DOM move, keeps all ids/listeners on contentEl intact) ----
    var win=document.createElement('div');win.className='mac-window';win.id='macWindow';
    var traffic=document.createElement('div');traffic.className='mac-traffic';
    traffic.innerHTML='<button class="tr-r" title="מזער" data-act="minimize"></button><button class="tr-y" title="מזער" data-act="minimize"></button><button class="tr-g" title="הגדל" data-act="toggle-max"></button>';
    var sidebar=document.createElement('aside');sidebar.className='mac-sidebar';
    sidebar.innerHTML=
      '<div class="ms-brand"><img src="assets/logo-mark.png" alt=""><div><b>falilo</b><small>FINANCE</small></div></div>'+
      '<nav class="ms-nav">'+PAGES.map(function(p){return '<a href="'+p.href+'"'+(p.href===curHref?' class="cur"':'')+'>'+svg(p.icon)+p.label+'</a>'}).join('')+'</nav>'+
      '<div class="ms-sp"></div>'+
      '<div class="ms-user"><i>F</i><span>משתמש אישי</span></div>';
    var contentWrap=document.createElement('div');contentWrap.className='mac-content';

    contentEl.parentNode.insertBefore(win,contentEl);
    win.appendChild(traffic);win.appendChild(sidebar);win.appendChild(contentWrap);
    contentWrap.appendChild(contentEl);

    // ---- dock ----
    var dock=document.createElement('div');dock.className='mac-dock';
    dock.innerHTML=
      '<div class="md-ic" title=""> '+svg('<path d="M4 20V10l8-6 8 6v10"/><path d="M9 20v-6h6v6"/>')+'</div>'+
      '<div class="md-ic" title=""> '+svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z"/>')+'</div>'+
      '<div class="md-ic" title=""> '+svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>')+'</div>'+
      '<div class="md-ic" title=""> '+svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4m8-4v4"/>')+'</div>'+
      '<div class="md-ic" title=""> '+svg('<path d="M4 19.5V6a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v13.5"/><path d="M4 19.5h15M8 8h7M8 12h7"/>')+'</div>'+
      '<div class="md-ic" title=""> '+svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>')+'</div>'+
      '<div class="md-sep"></div>'+
      '<div class="md-ic md-falilo" id="dockFalilo" title="falilo FINANCE"><img src="assets/logo-mark.png" alt=""></div>';
    document.body.appendChild(dock);

    // ---- interactions ----
    menubar.querySelectorAll('.mm-item').forEach(function(it){
      it.addEventListener('click',function(e){
        var wasOpen=it.classList.contains('open');
        menubar.querySelectorAll('.mm-item').forEach(function(x){x.classList.remove('open')});
        if(!wasOpen)it.classList.add('open');
        e.stopPropagation();
      });
    });
    document.addEventListener('click',function(){menubar.querySelectorAll('.mm-item').forEach(function(x){x.classList.remove('open')})});

    var mc=menubar.querySelector('#mmClock');
    function tickClock(){mc.textContent=new Date().toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})}
    tickClock();setInterval(tickClock,15000);

    var hist=[];try{hist=JSON.parse(sessionStorage.getItem('falilo_hist')||'[]')}catch(e){}
    function renderHist(){
      var el=menubar.querySelector('#mmHistory');
      if(!hist.length){el.innerHTML='<span style="display:block;padding:7px 10px;color:var(--mut);font-size:12.5px">אין עדיין היסטוריית דפדוף בסשן הזה</span>';return}
      el.innerHTML=hist.map(function(h){return '<span style="display:flex;justify-content:space-between;gap:10px;padding:7px 10px;font-size:12.5px"><b style="font-weight:600">'+h.label+'</b><span style="color:var(--mut)">'+h.t+'</span></span>'}).join('');
    }
    renderHist();
    var curPage=PAGES.filter(function(p){return p.href===curHref})[0];
    if(curPage){
      hist.unshift({label:curPage.label,t:new Date().toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})});
      if(hist.length>8)hist.length=8;
      try{sessionStorage.setItem('falilo_hist',JSON.stringify(hist))}catch(e){}
    }

    var themeBtn=menubar.querySelector('[data-act=toggle-theme]');
    if(themeBtn)themeBtn.onclick=function(){var tg=document.getElementById('tg');if(tg)tg.click()};
    menubar.querySelector('[data-act=show-help]').onclick=function(){help.classList.add('on')};

    function toggleMax(){win.classList.toggle('maxed')}
    function toggleFullscreen(){if(!document.fullscreenElement){if(win.requestFullscreen)win.requestFullscreen().catch(function(){})}else if(document.exitFullscreen)document.exitFullscreen()}
    function minimize(){win.classList.add('minimized');var df=document.getElementById('dockFalilo');if(df)df.style.animation='mdbounce 1s ease infinite'}
    menubar.querySelector('[data-act=toggle-max]').onclick=toggleMax;
    menubar.querySelector('[data-act=toggle-fullscreen]').onclick=toggleFullscreen;
    traffic.querySelectorAll('[data-act=minimize]').forEach(function(b){b.onclick=minimize});
    traffic.querySelectorAll('[data-act=toggle-max]').forEach(function(b){b.onclick=toggleMax});
    document.getElementById('dockFalilo').onclick=function(){
      var df=document.getElementById('dockFalilo');
      if(win.classList.contains('minimized')){win.classList.remove('minimized');df.style.animation=''}
      else window.scrollTo({top:0,behavior:'smooth'});
    };
  };

  // generic hashed-color ticker badge (never a real company logo)
  window.tickBadge=function(sym){
    var h=0;for(var i=0;i<sym.length;i++)h=(h*31+sym.charCodeAt(i))%360;
    var col='hsl('+h+' 55% 42%)';
    return '<span class="tickbadge"><i class="tb-ic" style="background:'+col+'">'+sym.charAt(0)+'</i><b>'+sym+'</b></span>';
  };
})();
