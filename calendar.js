// לוח מסחר של NYSE/Nasdaq מחושב לפי הכללים הרשמיים, לכל שנה, בלי עדכון ידני.
// fetch.mjs משווה אותו לדף החגים של Nasdaq בכל הרצה, ואם יש הבדל, הלוח של Nasdaq גובר.
(function(g){
const p2=n=>String(n).padStart(2,'0'),iso=(y,m,d)=>`${y}-${p2(m)}-${p2(d)}`;
const dow=(y,m,d)=>new Date(Date.UTC(y,m-1,d,12)).getUTCDay();
const nth=(y,m,w,n)=>{let c=0;for(let d=1;d<=31;d++){const x=new Date(Date.UTC(y,m-1,d,12));if(x.getUTCMonth()!==m-1)break;if(x.getUTCDay()===w&&++c===n)return d}};
const last=(y,m,w)=>{for(let d=31;d>0;d--){const x=new Date(Date.UTC(y,m-1,d,12));if(x.getUTCMonth()===m-1&&x.getUTCDay()===w)return d}};
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),h=Math.floor((b-f+1)/3),i=(19*a+b-d-h+15)%30,k=c%4,l=(32+2*e+2*(Math.floor(c/4))-i-k)%7,m=Math.floor((a+11*i+22*l)/451),mo=Math.floor((i+l-7*m+114)/31),da=(i+l-7*m+114)%31+1;return[mo,da]}
const shift=(y,m,d)=>{const w=dow(y,m,d);if(w===6)return new Date(Date.UTC(y,m-1,d-1,12));if(w===0)return new Date(Date.UTC(y,m-1,d+1,12));return new Date(Date.UTC(y,m-1,d,12))};
const D2=x=>x.toISOString().slice(0,10);
function year(y){
 const H={},E={},add=(ds,n)=>{H[ds]=n};
 // יום השנה החדשה: אם חל בשבת אין סגירה ביום שישי הקודם (כלל NYSE)
 if(dow(y,1,1)!==6)add(D2(shift(y,1,1)),'New Year');
 add(iso(y,1,nth(y,1,1,3)),'MLK');add(iso(y,2,nth(y,2,1,3)),'Presidents');
 const[em,ed]=easter(y);add(D2(new Date(Date.UTC(y,em-1,ed-2,12))),'Good Friday');
 add(iso(y,5,last(y,5,1)),'Memorial');add(D2(shift(y,6,19)),'Juneteenth');add(D2(shift(y,7,4)),'Independence');
 add(iso(y,9,nth(y,9,1,1)),'Labor');const tg=nth(y,11,4,4);add(iso(y,11,tg),'Thanksgiving');add(D2(shift(y,12,25)),'Christmas');
 const wk=ds=>{const w=new Date(ds+'T12:00:00Z').getUTCDay();return w>0&&w<6&&!H[ds]};
 const bf=iso(y,11,tg+1);if(wk(bf))E[bf]='Day after Thanksgiving';
 const j3=iso(y,7,3);if(wk(j3))E[j3]='Jul 3';
 const d24=iso(y,12,24);if(wk(d24))E[d24]='Christmas Eve';
 return{H,E}}
function build(from,to){const H={},E={};for(let y=from;y<=to;y++){const r=year(y);Object.assign(H,r.H);Object.assign(E,r.E)}return{holidays:Object.keys(H).sort(),early:Object.keys(E).sort()}}
g.MKT={build,year};if(typeof module!=='undefined')module.exports=g.MKT;
})(typeof window!=='undefined'?window:globalThis);
