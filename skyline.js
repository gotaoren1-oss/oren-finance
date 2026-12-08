// שמי מנהטן: ציורים מקוריים בקנבס (צללית). מגדלים: וואן וורלד טרייד סנטר, אמפייר סטייט, קרייזלר, 432 פארק אבניו, וגם פסל החירות.
(function(g){
const PALS={green:{bld:'#06140b',far:'#0d2f1a',stone:'#143a22',stone2:'#1c4a2d',stone3:'#0f2f1a',deck:'#0c2b19',deckEdge:'#1d4d2e',strut:'#0a2415',w0:'rgba(20,70,40,.35)',w1:'rgba(0,0,0,.55)',base:'#06140b',glow:'#e7c778',plane:'#020a05'},
 dusk:{bld:'#1a2c52',far:'#7d93c4',stone:'#6b6577',stone2:'#827b8c',stone3:'#4f4a5c',deck:'#2b3052',deckEdge:'#59608a',strut:'#22284a',w0:'rgba(150,170,215,.55)',w1:'rgba(60,80,130,.7)',base:'#2a3d68',glow:'#ffd98a',plane:'#020a05'}};
let K=PALS.green;
const poly=(c,p)=>{c.beginPath();c.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)c.lineTo(p[i][0],p[i][1]);c.closePath();c.fill()};
// ===== מגדלים: x מרכז, b קו בסיס, k קנה מידה, גובה ביחידות =====
const T={
 oneWTC(c,x,b,k){const h=450*k,w=54*k,r=b-h*.77; // גג בגובה 1368 מתוך 1776
  poly(c,[[x-w/2,b],[x-w/2,b-h*.12],[x-w*.47,r+h*.03],[x-w*.34,r],[x+w*.34,r],[x+w*.47,r+h*.03],[x+w/2,b-h*.12],[x+w/2,b]]);
  poly(c,[[x-w*.3,r+1],[x-w*.18,r-h*.05],[x+w*.18,r-h*.05],[x+w*.3,r+1]]);                       // פרפט זכוכית
  c.fillRect(x-1.1*k,b-h,2.2*k,h*.28);return{tipX:x,tipY:b-h,lit:[x-w*.32,r+h*.04,w*.64,b-r]}},
 empire(c,x,b,k){const h=400*k,u=k,L=[[104,.0,.075],[88,.075,.16],[62,.16,.6],[50,.6,.7],[38,.7,.78],[26,.78,.835],[16,.835,.87]];
  for(const[w,a,z]of L)c.fillRect(x-w*u/2,b-h*z,w*u,h*(z-a)+1);
  poly(c,[[x-9*u,b-h*.87],[x+9*u,b-h*.87],[x+4.5*u,b-h*.93],[x-4.5*u,b-h*.93]]);               // החרוט העליון
  c.fillRect(x-1.4*u,b-h,2.8*u,h*.12);c.fillRect(x-4*u,b-h*.945,8*u,h*.012);return{tipX:x,tipY:b-h,lit:[x-31*u,b-h*.6,62*u,h*.6]}},
 chrysler(c,x,b,k){const h=370*k,u=k;c.fillRect(x-30*u,b-h*.62,60*u,h*.62+1);c.fillRect(x-22*u,b-h*.69,44*u,h*.08);c.fillRect(x-17*u,b-h*.74,34*u,h*.06);
  // כתר של קשתות מצטמצמות
  for(let i=0;i<6;i++){const rw=(20-i*3)*u,top=b-h*(.74+i*.032);c.beginPath();c.ellipse(x,top+h*.02,rw,h*.058,0,Math.PI,0);c.fill();c.fillRect(x-rw,top,rw*2,h*.022)}
  poly(c,[[x-3.2*u,b-h*.9],[x+3.2*u,b-h*.9],[x+.9*u,b-h],[x-.9*u,b-h]]);
  // נשרי הפינות
  for(const s of[-1,1])poly(c,[[x+s*30*u,b-h*.62],[x+s*37*u,b-h*.64],[x+s*30*u,b-h*.655]]);return{tipX:x,tipY:b-h,lit:[x-28*u,b-h*.6,56*u,h*.6]}},
 slim(c,x,b,k){const h=425*k,w=24*k;c.fillRect(x-w/2,b-h,w,h+1);c.fillRect(x-w*.36,b-h-3*k,w*.72,3*k);return{tipX:x,tipY:b-h-3*k,lit:[x-w/2,b-h,w,h]}},                 // 432 פארק
 setback(c,x,b,k,h,w){h*=k;w*=k;c.fillRect(x-w/2,b-h*.8,w,h*.8+1);c.fillRect(x-w*.36,b-h*.92,w*.72,h*.12+1);c.fillRect(x-w*.2,b-h,w*.4,h*.08+1);return{lit:[x-w/2,b-h*.8,w,h*.8]}},
 box(c,x,b,k,h,w,tank){h*=k;w*=k;c.fillRect(x-w/2,b-h,w,h+1);if(tank){c.fillRect(x-w*.25,b-h-5*k,w*.2,5*k);c.fillRect(x+w*.1,b-h-9*k,2*k,9*k)}return{lit:[x-w/2,b-h,w,h]}},
 glass(c,x,b,k,h,w){h*=k;w*=k;c.fillRect(x-w/2,b-h*.94,w,h*.94+1);poly(c,[[x-w/2,b-h*.94],[x-w*.38,b-h],[x+w*.38,b-h],[x+w/2,b-h*.94]]);return{lit:[x-w/2,b-h,w,h]}},
 spirePyr(c,x,b,k,h,w){h*=k;w*=k;c.fillRect(x-w/2,b-h*.84,w,h*.84+1);poly(c,[[x-w/2,b-h*.84],[x+w/2,b-h*.84],[x,b-h]]);return{lit:[x-w/2,b-h*.84,w,h*.84]}},
};
// ===== פסל החירות =====
function liberty(c,x,b,k){const u=k; // b = קו המים, x = מרכז
 // אי וביצור בצורת כוכב
 poly(c,[[x-70*u,b],[x-52*u,b-9*u],[x+52*u,b-9*u],[x+70*u,b]]);
 poly(c,[[x-46*u,b-9*u],[x-38*u,b-30*u],[x+38*u,b-30*u],[x+46*u,b-9*u]]);                      // בסיס הכוכב
 c.fillRect(x-31*u,b-30*u,62*u,6*u);                                                             // רצועה
 poly(c,[[x-27*u,b-36*u],[x+27*u,b-36*u],[x+22*u,b-84*u],[x-22*u,b-84*u]]);                   // הכן
 c.fillRect(x-25*u,b-90*u,50*u,7*u);                                                             // כרכוב
 const by=b-90*u;                                                                                // רגלי הפסל
 // גוף: גלימה מתרחבת מהכתפיים עד לרגליים
 poly(c,[[x-17*u,by],[x+17*u,by],[x+14*u,by-18*u],[x+12*u,by-42*u],[x+9*u,by-66*u],[x-8*u,by-66*u],[x-13*u,by-42*u],[x-16*u,by-18*u]]);
 poly(c,[[x-9*u,by-62*u],[x+10*u,by-62*u],[x+11*u,by-74*u],[x-8*u,by-74*u]]);                  // כתפיים
 c.beginPath();c.arc(x+1*u,by-80*u,6.3*u,0,7);c.fill();                                          // ראש
 for(let i=-3;i<=3;i++){const a=-Math.PI/2+i*.36,sx=x+1*u+Math.cos(a)*5.5*u,sy=by-80*u+Math.sin(a)*5.5*u,ex=x+1*u+Math.cos(a)*(16-Math.abs(i)*1.3)*u,ey=by-80*u+Math.sin(a)*(16-Math.abs(i)*1.3)*u;
  c.lineWidth=2.1*u;c.strokeStyle=c.fillStyle;c.beginPath();c.moveTo(sx,sy);c.lineTo(ex,ey);c.stroke()}   // קרני הכתר
 // זרוע ימין מורמת עם לפיד
 c.lineWidth=5.4*u;c.strokeStyle=c.fillStyle;c.lineCap='round';c.beginPath();c.moveTo(x+8*u,by-68*u);c.lineTo(x+19*u,by-92*u);c.lineTo(x+21*u,by-118*u);c.stroke();
 poly(c,[[x+15*u,by-120*u],[x+27*u,by-120*u],[x+25*u,by-126*u],[x+17*u,by-126*u]]);            // גלריית הלפיד
 const fl={x:x+21*u,y:by-126*u};poly(c,[[fl.x-4*u,fl.y],[fl.x+4*u,fl.y],[fl.x,fl.y-14*u]]);
 // זרוע שמאל עם הלוח
 poly(c,[[x-13*u,by-60*u],[x-22*u,by-52*u],[x-27*u,by-34*u],[x-22*u,by-33*u],[x-17*u,by-48*u],[x-10*u,by-54*u]]);
 poly(c,[[x-30*u,by-58*u],[x-17*u,by-62*u],[x-15*u,by-40*u],[x-28*u,by-37*u]]);                 // לוח
 return fl}
// ===== גשר ברוקלין =====
function bridge(c,W,b,k,t,items,glow){const xt=W*.60,u=k,top=b-250*u,dk=b-84*u,dl=b-128*u,dr=b-70*u,hw=40*u,deck=x=>x<=xt?dl+(dk-dl)*Math.pow(Math.max(0,x/xt),1.35):dk+(dr-dk)*((x-xt)/(W-xt)),dep=x=>(x<=xt?13-5*(x/xt):8-1*((x-xt)/(W-xt)))*u;
 c.fillStyle=K.bld;
 // כבלים ראשיים (קטנאריה) משני צדי המגדל
 c.strokeStyle=K.bld;c.lineCap='round';
 const cab=(x0,y0,x1,y1,sag)=>{c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo((x0+x1)/2,Math.max(y0,y1)+sag,x1,y1);c.stroke()};
 for(const o of[-1,1]){const cx=xt+o*13*u;c.lineWidth=2.3*u;cab(cx,top+10*u,o<0?-20:W+20,o<0?dl-26*u:dr-18*u,o<0?-60*u:-30*u);}
 // כבלים אלכסוניים (רשת ברוקלין)
 c.lineWidth=.9*u;c.globalAlpha=.9;
 for(let i=1;i<=26;i++){const dx=i*(xt/28),x=xt-dx;if(x<0)break;c.beginPath();c.moveTo(xt-hw*.28,top+22*u);c.lineTo(x,deck(x)-1);c.stroke()}
 for(let i=1;i<=22;i++){const dx=i*((W-xt)/24),x=xt+dx;c.beginPath();c.moveTo(xt+hw*.28,top+22*u);c.lineTo(x,deck(x)-1);c.stroke()}
 c.lineWidth=.6*u;c.globalAlpha=.6;for(let x=6*u;x<W;x+=11*u){if(Math.abs(x-xt)<hw)continue;const y=deck(x),cy=x<xt?Math.max(top+10*u,y-(y-top)*(1-Math.pow(Math.abs(x-xt)/xt,1.6)))*0+ (()=>{const q=x<xt?(xt-x)/xt:(x-xt)/(W-xt);return y-(y-(top+16*u))*Math.max(0,1-q)*.9-8*u*q})():y-40*u;c.beginPath();c.moveTo(x,y);c.lineTo(x,cy);c.stroke()}
 c.globalAlpha=1;
 // סיפון הגשר
 c.beginPath();c.moveTo(0,deck(0)-dep(0)*.4);for(let x=0;x<=W;x+=8)c.lineTo(x,deck(x)-dep(x)*.4);for(let x=W;x>=0;x-=8)c.lineTo(x,deck(x)+dep(x)*.9);c.closePath();c.fillStyle=K.deck;c.fill();c.strokeStyle=K.deckEdge;c.lineWidth=1*u;c.stroke();
 // תומכי סיפון ומעקה
 c.fillStyle=K.strut;for(let x=0;x<W;x+=9*u){const y=deck(x);c.fillRect(x,y-dep(x)*.4,1.3*u,dep(x)*1.3)}
 // מגדל האבן: רגליים מלאות בשני מישורים וקשתות מחודדות
 const bw=84*u,x0=xt-bw/2;c.fillStyle=K.stone;c.beginPath();c.rect(x0,top,bw,b-top+8);
 for(const o of[-1,1]){const cx=xt+o*18*u,w=26*u,y1=top+40*u,y2=dk-6*u;c.moveTo(cx-w/2,y2);c.lineTo(cx-w/2,y1+34*u);c.quadraticCurveTo(cx-w/2,y1+10*u,cx,y1);c.quadraticCurveTo(cx+w/2,y1+10*u,cx+w/2,y1+34*u);c.lineTo(cx+w/2,y2);c.closePath()}
 c.fill('evenodd');
 c.fillStyle=K.stone2;c.fillRect(x0-4*u,top-6*u,bw+8*u,8*u);c.fillRect(x0-3*u,top+112*u,bw+6*u,4*u);c.fillStyle=K.stone3;c.fillRect(x0,top,3*u,b-top);                 // כרכובים
 // חלונות הדגל: קשת קטנה מעל כל פתח
 for(const o of[-1,1]){c.fillStyle=glow;c.globalAlpha=.55+.15*Math.sin(t*1.3+o);c.beginPath();c.ellipse(xt+o*18*u,top+86*u,2.3*u,6*u,0,0,7);c.fill()}c.globalAlpha=1;
 // עמוד בסיס: האבן יורדת למים
 c.fillStyle=K.stone;c.fillRect(x0-6*u,dk+8*u,bw+12*u,b-dk);c.fillStyle=K.stone3;c.fillRect(x0-6*u,dk+8*u,4*u,b-dk);
 // אורות לאורך הסיפון, עם הילה
 const lights=[];for(let x=3*u;x<W;x+=21*u){const y=deck(x)-dep(x)*.55;lights.push([x,y]);}
 c.save();c.globalCompositeOperation='lighter';for(const[x,y]of lights){const g=c.createRadialGradient(x,y,0,x,y,5*u);g.addColorStop(0,'rgba(255,214,130,.7)');g.addColorStop(1,'rgba(255,214,130,0)');c.fillStyle=g;c.fillRect(x-6*u,y-6*u,12*u,12*u)}c.restore();
 c.fillStyle='#ffe6a6';for(const[x,y]of lights)c.fillRect(x-.7*u,y-.7*u,1.4*u,1.4*u);
 return{deck,lights,xt}}
// ===== מטוס נוסעים (סגנון דרימליינר): גוף לבן, כנפיים מעוקלות בקצה, מנוע גדול, זנב כחול עם ה-F של FALILO =====
function plane(c,x,y,k,t,dir){const u=k*1.45,P=(pts,fill)=>{c.fillStyle=fill;poly(c,pts.map(p=>[p[0]*u,p[1]*u]))};
 c.save();c.translate(x,y);c.scale(dir,1);
 // כנף רחוקה ומייצב רחוק (כהים יותר)
 P([[-14,-3.5],[0,-5],[20,-15],[40,-29],[47,-32],[46,-27],[40,-24],[32,-3.5]],'#aebbd0');
 P([[44,-2],[60,-2],[68,-8],[64,-8]],'#b4c0d3');
 // זנב אנכי
 P([[40,-4],[50,-4],[67,-31],[75,-31],[62,-4]],'#1b49a8');P([[44,-5],[50,-5],[58,-17],[54,-17]],'#2a5fd0');
 c.fillStyle='#fff';c.font=`800 ${8*u}px Inter,Arial`;c.textAlign='center';c.save();c.translate(60*u,-14*u);c.rotate(-.02);c.fillText('F',0,3*u);c.restore();
 // גוף
 const gr=c.createLinearGradient(0,-7*u,0,7*u);gr.addColorStop(0,'#ffffff');gr.addColorStop(.55,'#e9eef6');gr.addColorStop(1,'#a9b8cd');c.fillStyle=gr;
 c.beginPath();c.moveTo(-64*u,1*u);c.bezierCurveTo(-64*u,-4*u,-56*u,-6.6*u,-46*u,-6.8*u);c.lineTo(30*u,-6.4*u);c.bezierCurveTo(46*u,-5.6*u,60*u,-3.4*u,70*u,-.6*u);c.lineTo(70*u,1.6*u);c.bezierCurveTo(56*u,4.8*u,40*u,6.6*u,24*u,6.8*u);c.lineTo(-44*u,6.2*u);c.bezierCurveTo(-56*u,5.6*u,-64*u,4.4*u,-64*u,1*u);c.closePath();c.fill();
 // פס כחול דק לאורך הגוף
 c.strokeStyle='#2a5fd0';c.lineWidth=1.3*u;c.beginPath();c.moveTo(-60*u,2.6*u);c.lineTo(10*u,3.1*u);c.quadraticCurveTo(40*u,3.2*u,66*u,.2*u);c.stroke();
 // חלונות: תא טייס ושורת נוסעים
 c.fillStyle='#142a4a';c.beginPath();c.moveTo(-57*u,-3.9*u);c.lineTo(-50*u,-4.5*u);c.lineTo(-50.5*u,-2.2*u);c.lineTo(-57.5*u,-2*u);c.closePath();c.fill();
 for(let i=0;i<30;i++){const wx=-45+i*3.55;if(i>14&&i<17)continue;c.beginPath();c.ellipse(wx*u,-1.6*u,.9*u,1.25*u,0,0,7);c.fill()}
 // כנף קרובה (למטה), מנוע וממוצע
 P([[-14,3.5],[0,4.8],[20,12],[40,22],[47,25],[46,20.5],[40,19],[32,4.8]],'#e3eaf5');
 P([[0,5],[32,4.8],[40,19],[34,15],[14,8]],'#c2cfe1');
 const eg=c.createLinearGradient(0,4*u,0,16*u);eg.addColorStop(0,'#f3f6fb');eg.addColorStop(1,'#98a8bf');c.fillStyle=eg;c.beginPath();c.ellipse(4*u,11*u,13*u,5.4*u,.03,0,7);c.fill();
 c.fillStyle='#223750';c.beginPath();c.ellipse(-8.4*u,11*u,2.2*u,4.6*u,0,0,7);c.fill();P([[2,6],[12,6],[11,9],[3,9]],'#c6d2e3');
 // מייצב קרוב
 P([[42,3],[66,3.4],[76,10],[70,10.5],[58,6]],'#d3dceb');
 c.restore();
 // אורות ניווט
 const blink=Math.sin(t*5.2)>.7,ph=(t*1.3)%1,strobe=ph<.07||(ph>.15&&ph<.21);
 c.save();c.translate(x,y);c.scale(dir,1);c.globalCompositeOperation='lighter';
 const dot=(px,py,col,r)=>{const g=c.createRadialGradient(px*u,py*u,0,px*u,py*u,r*u);g.addColorStop(0,col);g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect((px-r)*u,(py-r)*u,r*2*u,r*2*u)};
 if(blink)dot(0,6.6,'rgba(255,70,55,1)',4.2);if(strobe){dot(46,23,'rgba(255,255,255,1)',5.5);dot(46,-29.5,'rgba(255,255,255,1)',4.5);dot(74,-31,'rgba(255,255,255,1)',4)}
 dot(45,-27,'rgba(70,255,120,.9)',2.4);dot(-63,1.4,'rgba(255,255,255,.95)',2.6);
 c.restore()}
// ===== ציור כל הסצנה =====
function scene(c,W,H,t,o={}){
 K=PALS[o.pal||'green'];
 const k=Math.min(Math.max(W/1000,H/1700),W/560,H/560),b=H-Math.max(34,H*.13),dark=K.bld,far=K.far,glow=K.glow;
 const rise=(dl,dur=1.1)=>{const q=Math.max(0,Math.min(1,(t-dl)/dur));return 1-Math.pow(1-q,3)};
 const items=[],R=mulberry(o.seed||7);
 // מטוס ברקע: חולף מימין לשמאל, שוב ושוב
 const PD=o.planeEvery||11,pt=((t-.4)%PD+PD)%PD,pd=o.planeDur||7.5;
 if(t>.3&&pt<pd){const p=pt/pd,px=W+80-(W+160)*p,py=H*.15+p*H*.035;c.save();c.globalAlpha=.20;const cg=c.createLinearGradient(px,0,px+Math.min(W*.5,520*k),0);cg.addColorStop(0,'rgba(255,255,255,.55)');cg.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=cg;c.fillRect(px,py-1.3*k,Math.min(W*.5,520*k),2*k);c.restore();plane(c,px,py,k*.9,t,1)}
 // שכבה רחוקה: קווי מידטאון בערפל (אמפייר סטייט, קרייזלר, 432 פארק) וגושים נמוכים
 c.fillStyle=far;const farItem=(fn,fx,dl,...a)=>{const e=rise(dl,1.4);c.save();c.translate(0,(1-e)*H*.4);fn(c,W*fx,b,k*.78,...a);c.restore()};
 for(let x=W*.02;x<W*.98;x+=14*k+R()*22*k){const h=(45+R()*120)*k,w=(12+R()*20)*k;c.fillRect(x,b-h*rise(.1+x/W*.9,1.4),w,h+2)}
 farItem(T.empire,.215,.6);farItem(T.slim,.76,.7);
 const place=(fx,fn,dl,...a)=>{const e=rise(dl);c.save();c.translate(0,(1-e)*H*.55);c.fillStyle=dark;const r=fn(c,W*fx,b,k,...a);c.restore();if(r&&r.lit)items.push({r,e,dy:(1-e)*H*.55})};
 // מנהטן התחתית
 place(.255,T.spirePyr,.3,200,40);place(.30,T.spirePyr,.35,168,46);place(.345,T.glass,.4,205,52);place(.395,T.glass,.45,170,46);place(.44,T.setback,.5,150,44);place(.485,T.glass,.55,230,50);place(.525,T.box,.5,128,40,1);place(.745,T.glass,.55,175,40);place(.795,T.box,.5,140,44,1);
 place(.842,T.oneWTC,.5);place(.905,T.glass,.7,205,56);place(.955,T.glass,.78,175,46);place(.99,T.box,.8,130,34);
 // חלונות מוארים (כולל בגבולות כל מגדל)
 for(const it of items){const[lx,ly,lw,lh]=it.r.lit;if(it.e<.7)continue;c.save();c.beginPath();c.rect(lx,ly+it.dy,lw,lh);c.clip();
  for(let wy=ly+it.dy+6*k;wy<b-3;wy+=7*k)for(let wx=lx+3*k;wx<lx+lw-3*k;wx+=6*k){const q=Math.sin(wx*12.9+wy*78.2)*.5+.5;if(q<.34+.16*Math.sin(t*.8+wx*.7)){c.globalAlpha=.3+.55*q;c.fillStyle=glow;c.fillRect(wx,wy,2.2*k,3.2*k)}}c.restore()}
 c.globalAlpha=1;
 // גשר ברוקלין מעל קו הרקיע
 const br=bridge(c,W,b,k,t,items,glow);
 // מים
 c.fillStyle=K.base;c.fillRect(0,b,W,H-b);const wg=c.createLinearGradient(0,b,0,H);wg.addColorStop(0,K.w0);wg.addColorStop(1,K.w1);c.fillStyle=wg;c.fillRect(0,b,W,H-b);
 // השתקפויות בנהר: פסים אנכיים מתחת למגדלים ולגשר
 c.save();c.globalAlpha=.10;c.fillStyle=glow;for(let i=0;i<46;i++){const x=R()*W+Math.sin(t*.8+i)*5,y=b+4+R()*(H-b-4);c.fillRect(x,y,(2+R()*5)*k,(5+R()*18)*k*.5)}c.globalAlpha=.22;for(const[lx]of br.lights){if(lx>W)continue;c.fillRect(lx-.7*k+Math.sin(t*1.2+lx)*1.4,b+5+Math.abs(Math.sin(lx))*6*k,1.4*k,5*k+Math.abs(Math.cos(lx*3))*8*k)}c.restore();
 // פסל החירות במים משמאל, בחזית
 const lib=Math.min(1,Math.max(0,(t-.9)/1));c.globalAlpha=lib;c.fillStyle=dark;c.save();c.translate(0,(1-lib)*30);const fl=liberty(c,W*.085,b+Math.max(14,H*.05),k*1.25);c.restore();c.globalAlpha=1;
 if(lib>.9){const gl=c.createRadialGradient(fl.x,fl.y-9*k,1,fl.x,fl.y-9*k,26*k);gl.addColorStop(0,'rgba(255,214,120,.95)');gl.addColorStop(1,'rgba(255,214,120,0)');c.fillStyle=gl;c.fillRect(fl.x-30*k,fl.y-40*k,60*k,60*k);c.fillStyle='#ffd878';c.beginPath();c.ellipse(fl.x,fl.y-6*k,3*k,6.5*k,0,0,7);c.fill()}
 for(const it of items){if(it.r.tipY!=null&&it.e>.95&&Math.sin(t*2.1+it.r.tipX)>.2){c.fillStyle='#ff5a4d';c.beginPath();c.arc(it.r.tipX,it.r.tipY,2.2*k+.6,0,7);c.fill()}}
 return{b}}
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
g.NYSKY={scene,liberty,T,plane};
})(window);
