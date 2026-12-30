// Deadliest Rival: the weapons lab, the 1,000-battle simulator and its interactive charts.
{
const {T,RV,REAL,get,nick,esc,helmet,state}=GB;
const $=i=>document.getElementById(i);
const cats=["Long range","Mid range","Close quarters","Special weapon"];
const PHN=["Long range","Mid range","Close quarters","On points"];
const leth=w=>w[2]*.55+w[3]*.2+w[4]*.35;
const realKey=(a,b)=>REAL[a+"|"+b]?a+"|"+b:REAL[b+"|"+a]?b+"|"+a:null;
// Seeded random numbers so any single battle can be replayed exactly.
const mulberry=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
let R=Math.random;
const pick=a=>a[Math.floor(R()*a.length)];
const newSeed=()=>Math.floor(Math.random()*2**31);
const HIT=["connects with","unleashes","absolutely wallops them with","goes full send with","lands a clean shot using"];
const MISS=["swings the {w} and whiffs","fumbles the {w}","throws the {w} straight out of bounds","gets flagged for an illegal {w}"];
const PH=["Phase one: long range","Phase two: mid range","Phase three: close quarters"];
const SELF="Opponent's own weakness",DEC="Decision on points";
let timer=null,queue=[],hpPts=[],sims=null,filter=null,distM="len",colors=["#ff8a3d","#c9d3e6"];

/* ---------- color: keep both team colors visible on the dark surface and distinct from each other ---------- */
const SURF="#0a1428";
const rgb=h=>{h=h.replace("#","");if(h.length===3)h=[...h].map(x=>x+x).join("");return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lin=c=>(c/=255)<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const lum=h=>{const[r,g,b]=rgb(h).map(lin);return .2126*r+.7152*g+.0722*b};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const oklab=h=>{const[r,g,b]=rgb(h).map(lin);const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]};
const dE=(a,b)=>{const p=oklab(a),q=oklab(b);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])*100};
const mix=(h,t)=>"#"+rgb(h).map(v=>Math.round(v+(255-v)*t).toString(16).padStart(2,"0")).join("");
const lighten=h=>{let t=0,c=h;while(contrast(c,SURF)<3.2&&t<.95){t+=.05;c=mix(h,t)}return c};
function cands(t){const n=[t[2],t[3]].filter(c=>contrast(c,SURF)>=3.2);return[...n,lighten(t[2]),lighten(t[3])]}
function teamColors(A,B){
 const ca=cands(A),cb=cands(B);
 if(A[0]===B[0])return[ca[0],"#c9d3e6"];
 for(let s=0;s<ca.length+cb.length;s++)for(let i=0;i<=s;i++){const j=s-i;if(ca[i]&&cb[j]&&dE(ca[i],cb[j])>=22)return[ca[i],cb[j]]}
 return[ca[0],dE(ca[0],"#c9d3e6")>=22?"#c9d3e6":"#ff9a3d"];
}

/* ---------- tooltip ---------- */
const tip=()=>$("tip");
function showTip(html,x,y){const t=tip();t.innerHTML=html;t.hidden=false;const r=t.getBoundingClientRect();let L=x+16,Tp=y+16;if(L+r.width>innerWidth-8)L=x-r.width-16;if(Tp+r.height>innerHeight-8)Tp=y-r.height-16;t.style.left=Math.max(8,L)+"px";t.style.top=Math.max(8,Tp)+"px"}
const hideTip=()=>{tip().hidden=true};
const sw=c=>`<span class="sw" style="background:${c}"></span>`;
const pct=(n,d)=>d?(n/d*100).toFixed(1)+"%":"0%";
const fmt=n=>n.toLocaleString("en-US");

const eff=t=>t;
/* ---------- real data: ratings from the team database (data.js) ---------- */
const DB=()=>window.GBDATA;
const dbTeam=id=>DB()&&DB().teams[DB().site[id]];
function realOdds(a,b){const A=dbTeam(a),B=dbTeam(b);if(!A||!B)return null;return 1/(1+10**(-(A.rating-B.rating)/400))}
// Find the damage edge that makes the battle engine reproduce a target win probability.
const calCache={};
function calibrate(A,B,p){
 const key=A[0]+"|"+B[0]+"|"+p.toFixed(4);if(calCache[key]!=null)return calCache[key];
 let lo=-.9,hi=.9;
 for(let it=0;it<14;it++){const mid=(lo+hi)/2;let w=0;for(let n=1;n<=1200;n++)if(battle(A,B,n*7919,null,mid).w===0)w++;if(w/1200<p)lo=mid;else hi=mid}
 return calCache[key]=(lo+hi)/2;
}
const curEdge=()=>{if(!state.real)return 0;const p=realOdds(state.a,state.b);return p==null||state.a===state.b?0:calibrate(get(state.a),get(state.b),p)};
function setPair(a,b,keep){state.a=a;state.b=b;$("selA").value=a;$("selB").value=b;draw();if(!keep){$("results").hidden=true;$("fightSec").hidden=true;stop();sims=null}}

function draw(){
 const A=get(state.a),B=get(state.b),Ae=eff(A),Be=eff(B);
 colors=teamColors(A,B);
 const root=document.querySelector('[data-view="lab"]');root.style.setProperty("--ca",colors[0]);root.style.setProperty("--cb",colors[1]);
 $("spA").innerHTML=helmet(A,false);$("spB").innerHTML=helmet(B,true);
 // tale of the tape
 const rows=[...cats.map((c,i)=>[c+" lethality",leth(A[8][i]),leth(B[8][i]),`${esc(A[8][i][0])} vs ${esc(B[8][i][0])}`,i]),
  ["Toughness",Ae[4],Be[4],"Extra health and damage soaked up per hit"],
  ["Rage",Ae[5],Be[5],"Boosts every hit they land"],
  ["Self-harm risk (%)",A[7]*100,B[7]*100,"Chance each turn their weakness kicks in. Lower is better"]];
 $("tape").innerHTML=`<div class="hd"><span>${GB.helmetThumb(A,"right")}<i style="background:${colors[0]}"></i>${esc(nick(A))}</span><span></span><span>${esc(nick(B))}<i style="background:${colors[1]}"></i>${GB.helmetThumb(B,"left")}</span></div>`+
  rows.map((r,k)=>{const w=v=>Math.min(100,v/10*100);const better=k===6?(r[1]<r[2]?0:r[2]<r[1]?1:-1):(r[1]>r[2]?0:r[2]>r[1]?1:-1);
   return `<div class="tr" data-k="${k}"><div class="side l"><i style="width:${w(r[1])}%;background:${colors[0]};opacity:${better===1?.55:1}"></i><b>${r[1].toFixed(1)}</b></div><div class="lbl">${esc(r[0])}</div><div class="side r"><i style="width:${w(r[2])}%;background:${colors[1]};opacity:${better===0?.55:1}"></i><b>${r[2].toFixed(1)}</b></div></div>`}).join("");
 $("tape").onpointermove=e=>{const tr=e.target.closest(".tr");if(!tr)return hideTip();const r=rows[+tr.dataset.k];
  showTip(`<b>${esc(r[0])}</b><br>${sw(colors[0])}${esc(nick(A))}: <b>${r[1].toFixed(1)}</b><br>${sw(colors[1])}${esc(nick(B))}: <b>${r[2].toFixed(1)}</b><br><span style="color:var(--dim)">${r[3]}</span>`,e.clientX,e.clientY)};
 $("tape").onpointerleave=hideTip;
 $("labTests").innerHTML=cats.map((c,i)=>{
  const wa=A[8][i],wb=B[8][i],la=leth(wa),lb=leth(wb);
  const row=(t,w,l,ci)=>`<div class="wp"><b>${esc(nick(t))}: ${esc(w[0])}</b><small>${esc(w[1])}</small><div class="bar"><i style="width:${Math.round(l*10)}%;background:${colors[ci]}"></i></div></div>`;
  const ed=Math.abs(la-lb)<.3?"Dead even":`Edge: ${nick(la>lb?A:B)}`;
  return `<div class="test card"><h3>${c.toUpperCase()}</h3>${row(A,wa,la,0)}${row(B,wb,lb,1)}<div class="edge"><span>${esc(ed)}</span></div></div>`;
 }).join("");
 const tr=t=>`<div class="card"><strong>${esc(t[1])}</strong><br>Toughness ${t[4]}/10, rage ${t[5]}/10.<br>Known weakness: ${esc(t[6])}.</div>`;
 $("traits").innerHTML=tr(Ae)+tr(Be);
 const key=realKey(state.a,state.b),box=$("realBox"),rb=$("real");
 rb.setAttribute("aria-pressed",!!state.real);
 rb.textContent="Real data mode: "+(state.real?"on":"off");
 const dA=dbTeam(state.a),dB=dbTeam(state.b);
 if(!dA||!dB||A[0]===B[0]){box.hidden=true;return}
 const p=realOdds(state.a,state.b),fav=p>=.5?0:1,F=[A,B],D=[dA,dB];
 const pk=[dA.code,dB.code].sort(),h=DB().h2h[pk.join("|")];
 let series="These two have never met.";
 if(h){const [x,y,tt]=h.rec,first=pk[0]===dA.code?0:1,wa=first===0?x:y,wb=first===0?y:x;series=wa===wb?`All-time series tied ${wa}–${wb}${tt?`–${tt}`:""}`:`${nick(wa>wb?A:B)} lead ${Math.max(wa,wb)}–${Math.min(wa,wb)}${tt?`–${tt}`:""}`}
 const rec=t=>`${t.cur.w}–${t.cur.l}${t.cur.t?`–${t.cur.t}`:""}`;
 const card=(t,i)=>`<div>${esc(t.name)}<b>${rec(t)} · #${t.rank}</b>Elo ${Math.round(t.elo)}${t.injuries.penalty?`, injuries −${Math.round(t.injuries.penalty)}`:""} · ${Math.round(t.proj.playoffs*100)}% playoff odds</div>`;
 const last=h?h.last.slice().reverse().slice(0,3).map(m=>`<li>${esc(m[0])}: ${esc(m[3])} ${m[4]} at ${esc(m[1])} ${m[2]}</li>`).join(""):"";
 const facts=key?REAL[key].facts.map(f=>`<li>${esc(f)}</li>`).join(""):"";
 box.innerHTML=`<h3>Real data: ${esc(nick(A))} vs ${esc(nick(B))}</h3><div class="gms">${card(dA,0)}${card(dB,1)}<div>Neutral-field win chance<b>${esc(nick(F[fav]))} ${Math.round(Math.max(p,1-p)*100)}%</b>From ratings, injuries included</div><div>Head to head<b>${h?`${h.rec[0]+h.rec[1]+h.rec[2]} games`:"0 games"}</b>${esc(series)}</div></div>${last||facts?`<ul>${last}${facts}</ul>`:""}<div class="bst">${state.real?`<span>Real data mode is on</span> The 1,000 battles are tuned so the ${esc(nick(F[fav]))} win about ${Math.round(Math.max(p,1-p)*100)}% of the time, matching their real-world odds.`:`Turn on Real data mode to tune the 1,000 battles to these real-world odds.`} <a href="#data" data-team="${esc(dA.code)}">Open the team database</a> · data through ${esc(DB().asof)}</div>`;
 box.hidden=false;
}

/* ---------- one battle ---------- */
function battle(A,B,seed,log,edge=0){
 R=mulberry(seed);
 const F=[A,B],hp=[100+A[4]*3,100+B[4]*3],max=[...hp];
 const used=[0,0];let turns=0,ph=-1;
 const L=(t,k)=>log&&log.push({t,k,hp:hp.map((h,i)=>Math.max(0,h)/max[i])});
 const end=(w,by,kind)=>{L(kind==="dec"?`Both sides collapse from exhaustion. ${nick(F[w])} win on the judges' scorecards.`:`${nick(F[w]).toUpperCase()} WIN${nick(F[w]).endsWith("s")?"":"S"}! Finished by ${by==="SELF"?"their own weakness":by}.`,"ko");
  R=Math.random;return{w,by:by==="SELF"?SELF:by,kind,phase:kind==="dec"?3:ph,len:turns,hpw:Math.max(0,hp[w])/max[w],hpl:Math.max(0,hp[1-w])/max[1-w]}};
 for(let tick=0;tick<30;tick++){
  const r=tick<2?0:tick<4?1:2;
  if(r!==ph){ph=r;L(PH[r],"ph")}
  const order=F[0][8][r][3]+R()*3>F[1][8][r][3]+R()*3?[0,1]:[1,0];
  for(const i of order){
   turns++;
   const me=F[i],op=1-i,o=F[op];
   if(R()<me[7]){const d=4+Math.round(R()*6);hp[i]-=d;L(`${nick(me)} ${me[6]}. Loses ${d} HP.`,"flaw");if(hp[i]<=0)return end(op,"SELF","self");continue}
   let w=me[8][r],sp=false;
   if(!used[i]&&tick>0&&R()<.14){w=me[8][3];used[i]=1;sp=true}
   if(R()<.32+w[4]*.065){
    const d=Math.max(3,Math.round((w[2]*(2+R()*2.4)*(1+me[5]/25)-o[4]*.8)*(i===0?1+edge:1-edge)));
    hp[op]-=d;
    L(`${sp?"SPECIAL! ":""}${nick(me)} ${pick(HIT)} the ${w[0]}. ${d} damage.`,"");
    if(hp[op]<=0)return end(i,w[0],"ko");
   }else L(`${nick(me)} ${pick(MISS).replace("{w}",w[0])}.`,"");
  }
 }
 const w=hp[0]/max[0]>=hp[1]/max[1]?0:1;
 return end(w,DEC,"dec");
}

/* ---------- 1,000 battles ---------- */
function run(scroll){
 const A=eff(get(state.a)),B=eff(get(state.b));
 const list=[],cum=[];let a=0;
 const edge=curEdge();
 for(let n=0;n<1000;n++){const seed=newSeed(),r=battle(A,B,seed,null,edge);r.n=n+1;r.seed=seed;list.push(r);if(r.w===0)a++;cum.push(a/(n+1))}
 sims={A,B,list,cum,edge,target:state.real?realOdds(state.a,state.b):null};filter=null;
 render(scroll);
 fight();
}
function render(scroll){
 const {A,B,list}=sims,F=[A,B],c=colors;
 const wins=[0,1].map(i=>list.filter(r=>r.w===i).length),W=wins[0]>=wins[1]?0:1;
 $("resTitle").textContent=A[0]===B[0]?"A team cannot fight itself (usually)":`After 1,000 battles: the ${nick(F[W])}`;
 const kos=list.filter(r=>r.kind!=="dec").length,avg=list.reduce((s,r)=>s+r.len,0)/1000,self=list.filter(r=>r.kind==="self").length,close=list.filter(r=>r.hpw<.15).length;
 $("kpis").innerHTML=F.map((t,i)=>`<div class="kpi card team ${i===W?"win":""}" style="--c:${c[i]}">${helmet(t,i===1,"")}<small>${esc(nick(t))} win rate</small><b>${(wins[i]/10).toFixed(1)}%</b><span>${fmt(wins[i])} wins</span></div>`).join("")+
  [["Knockouts",pct(kos,1000),`${fmt(1000-kos)} went to points`],["Avg fight",avg.toFixed(1),"exchanges per battle"],["Self-destructs",fmt(self),"lost to their own weakness"],["Nail-biters",fmt(close),"winner had under 15% health"]]
  .map(([l,v,s])=>`<div class="kpi card"><small>${l}</small><b>${v}</b><span>${s}</span></div>`).join("");
 convChart();methods();phaseChart();distChart();waffle();table();
 GB.show.load(sims,colors,A,B);
 const m=Math.abs(wins[0]-wins[1]),top=Object.entries(count(list.filter(r=>r.w===W),r=>r.by)).sort((x,y)=>y[1]-x[1])[0]||["nothing"];
 $("verdict").textContent=m<60?`Too close to call. The ${nick(F[W])} edge it, and the ${top[0]} did most of the damage. Expect a rematch and a lot of yelling.`:m<250?`A clear but not humiliating win. The ${top[0]} proved to be the ${nick(F[W])}' most reliable weapon.`:`A blowout. The ${nick(F[1-W])} should probably stay home next time. The ${top[0]} was simply too much.`;
 if(sims.target!=null){const tw=sims.target>=.5?0:1;$("verdict").textContent+=` Real data mode: the target was ${nick(F[tw])} ${(Math.max(sims.target,1-sims.target)*100).toFixed(1)}%, and the battles came out ${(wins[tw]/10).toFixed(1)}%.`}
 $("results").hidden=false;
 if(scroll)$("results").scrollIntoView({behavior:"smooth"});
}
const count=(arr,f)=>{const o={};for(const r of arr){const k=f(r);o[k]=(o[k]||0)+1}return o};
const ax=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
// SVG point from a pointer event, in viewBox units
function svgPt(svg,e){const r=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal;return[(e.clientX-r.left)/r.width*vb.width,(e.clientY-r.top)/r.height*vb.height]}

/* Running win-rate line chart with crosshair */
function convChart(){
 const {A,B,cum}=sims,Wd=640,H=250,l=40,r=96,t=12,b=28,pw=Wd-l-r,ph=H-t-b;
 const X=i=>l+i/999*pw,Y=v=>t+(1-v)*ph;
 const path=f=>cum.map((v,i)=>`${i?"L":"M"}${X(i).toFixed(1)} ${Y(f(v)).toFixed(1)}`).join("");
 const last=cum[999];let ya=Y(last),yb=Y(1-last);if(Math.abs(ya-yb)<26){const m=(ya+yb)/2,s=ya<yb?-1:1;ya=m+s*13;yb=m-s*13}
 $("cConv").innerHTML=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Running win rate. Final: ${esc(nick(A))} ${(last*100).toFixed(1)} percent, ${esc(nick(B))} ${((1-last)*100).toFixed(1)} percent.">
 <g class="axis">${[0,.25,.5,.75,1].map(v=>`${ax(l,Y(v),l+pw,Y(v))}<text x="${l-8}" y="${Y(v)+4}" text-anchor="end">${v*100}%</text>`).join("")}
 ${[1,250,500,750,1000].map(n=>`<text x="${X(n-1)}" y="${H-8}" text-anchor="middle">${n===1?"Battle 1":fmt(n)}</text>`).join("")}</g>
 <line x1="${l}" x2="${l+pw}" y1="${Y(.5)}" y2="${Y(.5)}" stroke="rgba(255,255,255,.35)" stroke-dasharray="4 4"/>
 <path d="${path(v=>1-v)}" fill="none" stroke="${colors[1]}" stroke-width="2" stroke-linejoin="round"/>
 <path d="${path(v=>v)}" fill="none" stroke="${colors[0]}" stroke-width="2" stroke-linejoin="round"/>
 <circle cx="${X(999)}" cy="${Y(last)}" r="4" fill="${colors[0]}" stroke="${SURF}" stroke-width="2"/><circle cx="${X(999)}" cy="${Y(1-last)}" r="4" fill="${colors[1]}" stroke="${SURF}" stroke-width="2"/>
 <text class="lab-t" x="${X(999)+10}" y="${ya+4}">${esc(nick(A))} ${(last*100).toFixed(1)}%</text>
 <text class="lab-t" x="${X(999)+10}" y="${yb+4}">${esc(nick(B))} ${((1-last)*100).toFixed(1)}%</text>
 <g id="cvX" visibility="hidden"><line y1="${t}" y2="${t+ph}" stroke="rgba(255,255,255,.5)"/><circle r="5" fill="${colors[0]}" stroke="#fff" stroke-width="2"/><circle r="5" fill="${colors[1]}" stroke="#fff" stroke-width="2"/></g>
 <rect x="${l}" y="${t}" width="${pw}" height="${ph}" fill="transparent" id="cvHit"/></svg>`;
 const svg=$("cConv").firstElementChild,g=$("cvX"),[ln,d1,d2]=g.children;
 $("cvHit").onpointermove=e=>{const[x]=svgPt(svg,e),i=Math.max(0,Math.min(999,Math.round((x-l)/pw*999))),v=cum[i];
  ln.setAttribute("x1",X(i));ln.setAttribute("x2",X(i));d1.setAttribute("cx",X(i));d1.setAttribute("cy",Y(v));d2.setAttribute("cx",X(i));d2.setAttribute("cy",Y(1-v));g.setAttribute("visibility","visible");
  showTip(`<b>After battle ${fmt(i+1)}</b><br>${sw(colors[0])}${esc(nick(A))}: <b>${(v*100).toFixed(1)}%</b><br>${sw(colors[1])}${esc(nick(B))}: <b>${((1-v)*100).toFixed(1)}%</b>`,e.clientX,e.clientY)};
 $("cvHit").onpointerleave=()=>{g.setAttribute("visibility","hidden");hideTip()};
}

/* Finishing-move rows, clickable as filters */
function methods(){
 const {A,B,list}=sims,F=[A,B];
 const rows=[];for(const i of[0,1]){const won=list.filter(r=>r.w===i);for(const[k,v]of Object.entries(count(won,r=>r.by)))rows.push({i,by:k,v,tot:won.length})}
 rows.sort((x,y)=>y.v-x.v);const mx=rows[0]?.v||1;
 $("cMeth").innerHTML=rows.slice(0,9).map(r=>{const on=filter&&filter.type==="by"&&filter.i===r.i&&filter.by===r.by;
  return `<button class="mrow" data-i="${r.i}" data-by="${esc(r.by)}" aria-pressed="${!!on}"><div><span class="who" style="background:${colors[r.i]}"></span>${esc(nick(F[r.i]))} · ${esc(r.by)}<div class="bar"><i style="width:${r.v/mx*100}%;background:${colors[r.i]}"></i></div></div><b>${fmt(r.v)}</b></button>`}).join("")+(rows.length>9?`<p class="ps" style="margin:4px 8px 0">${rows.length-9} rarer finishing moves are in the table below.</p>`:"");
 $("cMeth").onclick=e=>{const b=e.target.closest(".mrow");if(!b)return;const i=+b.dataset.i,by=b.dataset.by;
  setFilter(filter&&filter.type==="by"&&filter.i===i&&filter.by===by?null:{type:"by",i,by,label:`${nick(F[i])} wins by ${by}`,f:r=>r.w===i&&r.by===by})};
 $("cMeth").onpointermove=e=>{const b=e.target.closest(".mrow");if(!b)return hideTip();const r=rows.find(x=>x.i===+b.dataset.i&&x.by===b.dataset.by);
  showTip(`${sw(colors[r.i])}<b>${esc(nick(F[r.i]))}</b> · ${esc(r.by)}<br><b>${fmt(r.v)}</b> wins, ${pct(r.v,r.tot)} of their victories<br><span style="color:var(--dim)">Click to highlight</span>`,e.clientX,e.clientY)};
 $("cMeth").onpointerleave=hideTip;
}

/* Grouped columns: phase in which the fight ended */
function phaseChart(){
 const {A,B,list}=sims,F=[A,B],Wd=520,H=240,l=40,r=8,t=14,b=30,pw=Wd-l-r,ph=H-t-b;
 const v=[0,1].map(i=>[0,1,2,3].map(p=>list.filter(x=>x.w===i&&x.phase===p).length));
 const mx=Math.max(1,...v.flat()),nice=Math.ceil(mx/50)*50||50,Y=n=>t+ph-n/nice*ph,gw=pw/4,bw=Math.min(40,(gw-22)/2);
 $("phLeg").innerHTML=F.map((t,i)=>`<span><i style="background:${colors[i]}"></i>${esc(nick(t))}</span>`).join("");
 let bars="";
 for(let p=0;p<4;p++)for(const i of[0,1]){const x=l+p*gw+gw/2-bw-1+i*(bw+2),y=Y(v[i][p]),h=t+ph-y,on=filter&&filter.type==="ph"&&filter.i===i&&filter.p===p;
  bars+=`<g class="hit" data-i="${i}" data-p="${p}"><rect x="${x-3}" y="${t}" width="${bw+6}" height="${ph}" fill="transparent"/>${h>0?`<path d="M${x} ${t+ph}V${y+Math.min(4,h)}q0 -4 4 -4h${bw-8}q4 0 4 4V${t+ph}Z" fill="${colors[i]}" ${on?'stroke="#fff" stroke-width="2"':""}/>`:""}${v[i][p]?`<text class="lab-t" x="${x+bw/2}" y="${y-5}" text-anchor="middle" style="font-size:10.5px">${v[i][p]}</text>`:""}</g>`}
 $("cPhase").innerHTML=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Wins by phase where the fight ended"><g class="axis">${[0,.5,1].map(f=>`${ax(l,Y(nice*f),l+pw,Y(nice*f))}<text x="${l-8}" y="${Y(nice*f)+4}" text-anchor="end">${nice*f}</text>`).join("")}
 ${PHN.map((n,p)=>`<text x="${l+p*gw+gw/2}" y="${H-8}" text-anchor="middle" style="font-size:11px">${n}</text>`).join("")}</g>${bars}</svg>`;
 const svg=$("cPhase").firstElementChild;
 svg.onpointermove=e=>{const g=e.target.closest(".hit");if(!g)return hideTip();const i=+g.dataset.i,p=+g.dataset.p,tot=list.filter(x=>x.w===i).length;
  showTip(`${sw(colors[i])}<b>${esc(nick(F[i]))}</b> · ${PHN[p]}<br><b>${v[i][p]}</b> wins (${pct(v[i][p],tot)} of their wins)<br><span style="color:var(--dim)">Click to highlight</span>`,e.clientX,e.clientY)};
 svg.onpointerleave=hideTip;
 svg.onclick=e=>{const g=e.target.closest(".hit");if(!g)return;const i=+g.dataset.i,p=+g.dataset.p;
  setFilter(filter&&filter.type==="ph"&&filter.i===i&&filter.p===p?null:{type:"ph",i,p,label:`${nick(F[i])} wins ${p===3?"on points":"in "+PHN[p].toLowerCase()}`,f:r=>r.w===i&&r.phase===p})};
}

/* Mirrored histogram: Corner A wins above the axis, Corner B wins below */
function distChart(){
 const {A,B,list}=sims,F=[A,B],Wd=520,H=260,l=40,r=8,t=10,b=26,pw=Wd-l-r,ph=H-t-b,mid=t+ph/2;
 const len=distM==="len",maxLen=Math.max(...list.map(x=>x.len)),bw=len?Math.max(2,Math.ceil(maxLen/16)):10,nb=len?Math.ceil((maxLen+1)/bw):10;
 const val=x=>len?x.len:Math.min(99.9,x.hpw*100),bins=[0,1].map(()=>Array(nb).fill(0));
 for(const x of list)bins[x.w][Math.min(nb-1,Math.floor(val(x)/bw))]++;
 const mx=Math.max(1,...bins.flat()),S=n=>n/mx*(ph/2-4),cw=pw/nb;
 $("distSub").textContent=len?`How many exchanges each battle lasted. ${nick(A)} wins rise above the line, ${nick(B)} wins hang below it. Click a bar to highlight.`:`How much health the winner had left. Tall bars on the left mean lots of nail-biters. ${nick(A)} above, ${nick(B)} below. Click a bar to highlight.`;
 let s="";
 for(let k=0;k<nb;k++)for(const i of[0,1]){const n=bins[i][k],h=S(n),x=l+k*cw+1,w=cw-2,on=filter&&filter.type==="d"&&filter.m===distM&&filter.k===k&&filter.i===i;
  const y=i?mid+1:mid-1-h;
  s+=`<g class="hit" data-i="${i}" data-k="${k}"><rect x="${x}" y="${i?mid:t}" width="${w}" height="${ph/2}" fill="transparent"/>${n?`<rect x="${x}" y="${y}" width="${w}" height="${Math.max(1,h)}" rx="${Math.min(3,w/3)}" fill="${colors[i]}" ${on?'stroke="#fff" stroke-width="2"':""}/>`:""}</g>`}
 const lab=k=>len?k*bw:k*10+"%";
 $("cDist").innerHTML=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Distribution of ${len?"fight length":"winner health left"}"><g class="axis">${ax(l,mid,l+pw,mid)}
 ${Array.from({length:nb+1},(_,k)=>k%(len?2:2)===0?`<text x="${l+k*cw}" y="${H-6}" text-anchor="middle">${len?k*bw:k*10+"%"}</text>`:"").join("")}
 <text x="${l-6}" y="${t+10}" text-anchor="end" style="fill:${colors[0]}">▲</text><text x="${l-6}" y="${t+ph-2}" text-anchor="end" style="fill:${colors[1]}">▼</text></g>
 <text class="lab-t" x="${l+pw}" y="${t+12}" text-anchor="end">${esc(nick(A))} wins</text><text class="lab-t" x="${l+pw}" y="${t+ph-4}" text-anchor="end">${esc(nick(B))} wins</text>${s}</svg>`;
 const svg=$("cDist").firstElementChild,rng=k=>len?`${k*bw} to ${k*bw+bw-1} exchanges`:`${k*10}% to ${k*10+10}% health left`;
 svg.onpointermove=e=>{const g=e.target.closest(".hit");if(!g)return hideTip();const i=+g.dataset.i,k=+g.dataset.k;
  showTip(`${sw(colors[i])}<b>${esc(nick(F[i]))} wins</b><br>${rng(k)}<br><b>${bins[i][k]}</b> battles<br><span style="color:var(--dim)">Click to highlight</span>`,e.clientX,e.clientY)};
 svg.onpointerleave=hideTip;
 svg.onclick=e=>{const g=e.target.closest(".hit");if(!g)return;const i=+g.dataset.i,k=+g.dataset.k,m=distM;
  setFilter(filter&&filter.type==="d"&&filter.m===m&&filter.k===k&&filter.i===i?null:{type:"d",m,k,i,label:`${nick(F[i])} wins, ${rng(k)}`,f:r=>r.w===i&&Math.min(nb-1,Math.floor(val(r)/bw))===k})};
}

/* Waffle: one square per battle, click to replay */
function waffle(){
 const {A,B,list}=sims,F=[A,B],cols=50,cs=13,g=3,Wd=cols*(cs+g)-g,H=20*(cs+g)-g;
 $("wLeg").innerHTML=F.map((t,i)=>`<span><i style="background:${colors[i]}"></i>${esc(nick(t))} win</span>`).join("")+`<span><i class="hollow"></i>Outline = won on points</span>`;
 const match=filter?list.filter(filter.f).length:0;
 $("filt").innerHTML=filter?`<span class="chip">${esc(filter.label)}</span><span>${fmt(match)} of 1,000 battles</span><button id="fclr">Clear highlight</button>`:`<span>Tip: click a bar in any chart to highlight matching battles here.</span>`;
 if(filter)$("fclr").onclick=()=>setFilter(null);
 $("cWaf").innerHTML=`<svg viewBox="-2 -2 ${Wd+4} ${H+4}" role="img" aria-label="Grid of all 1,000 battles colored by winner">${list.map((r,n)=>{const x=(n%cols)*(cs+g),y=Math.floor(n/cols)*(cs+g),dim=filter&&!filter.f(r),c=colors[r.w];
  return r.kind==="dec"?`<rect class="cell" data-n="${n}" x="${x+1}" y="${y+1}" width="${cs-2}" height="${cs-2}" rx="2.5" fill="${SURF}" stroke="${c}" stroke-width="2" opacity="${dim?.12:1}"/>`:`<rect class="cell" data-n="${n}" x="${x}" y="${y}" width="${cs}" height="${cs}" rx="2.5" fill="${c}" opacity="${dim?.12:1}"/>`}).join("")}</svg>`;
 const svg=$("cWaf").firstElementChild;
 svg.onpointermove=e=>{const c=e.target.closest(".cell");if(!c)return hideTip();const r=list[+c.dataset.n];
  showTip(`<b>Battle #${r.n}</b><br>${sw(colors[r.w])}${esc(nick(F[r.w]))} win${r.kind==="dec"?" on points":""}<br>${r.kind==="dec"?"Nobody fell":`Finished by ${esc(r.by)}, ${PHN[r.phase].toLowerCase()}`}<br>${r.len} exchanges · winner kept ${Math.round(r.hpw*100)}% health<br><span style="color:var(--dim)">Click to replay this fight</span>`,e.clientX,e.clientY)};
 svg.onpointerleave=hideTip;
 svg.onclick=e=>{const c=e.target.closest(".cell");if(!c)return;hideTip();const r=list[+c.dataset.n];fight(r.seed,r.n);$("fightSec").scrollIntoView({behavior:"smooth"})};
}
function setFilter(f){filter=f;methods();phaseChart();distChart();waffle()}
function table(){
 const {A,B,list}=sims,F=[A,B];
 $("tbl").innerHTML=`<table><thead><tr><th>Team</th><th>Finishing move</th><th class="n">Wins</th></tr></thead><tbody>${[0,1].map(i=>Object.entries(count(list.filter(r=>r.w===i),r=>r.by)).sort((x,y)=>y[1]-x[1]).map(([k,v])=>`<tr><td>${esc(nick(F[i]))}</td><td>${esc(k)}</td><td class="n">${v}</td></tr>`).join("")).join("")}</tbody></table>`;
}

/* ---------- live replay with health chart ---------- */
function stop(){clearInterval(timer);timer=null}
function fight(seed,num){
 stop();
 const A=sims?sims.A:eff(get(state.a)),B=sims?sims.B:eff(get(state.b)),log=[];
 battle(A,B,seed??newSeed(),log,sims?sims.edge:curEdge());
 $("fightTag").textContent=num?`REPLAYING BATTLE #${num} OF 1,000.`:"A FRESH RANDOM FIGHT.";
 $("hpw").innerHTML=[A,B].map((t,i)=>`<div class="hpc">${GB.helmetThumb(t,i?"left":"right")}<b>${esc(t[1])}</b><div class="hp"><i id="hp${i}" style="width:100%;background:${colors[i]}"></i></div></div>`).join("");
 $("log").innerHTML="";$("fightSec").hidden=false;
 queue=log;hpPts=[{hp:[1,1],t:"The fight begins",k:""}];hpChart();
 if(matchMedia("(prefers-reduced-motion:reduce)").matches){while(queue.length)step();return}
 timer=setInterval(()=>{if(!queue.length)return stop();step()},850);
}
function step(){
 const e=queue.shift(),li=document.createElement("li");
 li.className=e.k;li.textContent=e.t;
 $("log").appendChild(li);
 $("hp0").style.width=e.hp[0]*100+"%";$("hp1").style.width=e.hp[1]*100+"%";
 if(e.k!=="ph"){hpPts.push(e);hpChart()}
}
function hpChart(){
 const A=sims?sims.A:get(state.a),B=sims?sims.B:get(state.b),Wd=900,H=190,l=40,r=12,t=10,b=22,pw=Wd-l-r,ph=H-t-b;
 const n=Math.max(hpPts.length-1,12),X=i=>l+i/n*pw,Y=v=>t+(1-v)*ph;
 const line=i=>hpPts.map((p,k)=>`${k?"L":"M"}${X(k).toFixed(1)} ${Y(p.hp[i]).toFixed(1)}`).join("");
 $("cHP").innerHTML=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Health of both teams over the fight"><g class="axis">${[0,.5,1].map(v=>`${ax(l,Y(v),l+pw,Y(v))}<text x="${l-8}" y="${Y(v)+4}" text-anchor="end">${v*100}%</text>`).join("")}<text x="${l}" y="${H-4}">Start</text><text x="${l+pw}" y="${H-4}" text-anchor="end">Move ${n}</text></g>
 ${[1,0].map(i=>`<path d="${line(i)}" fill="none" stroke="${colors[i]}" stroke-width="2.2" stroke-linejoin="round"/>`).join("")}
 ${hpPts.map((p,k)=>p.k==="flaw"?`<circle cx="${X(k)}" cy="${t+ph+2}" r="3" fill="var(--red2)"/>`:"").join("")}
 <g id="hpX" visibility="hidden"><line y1="${t}" y2="${t+ph}" stroke="rgba(255,255,255,.5)"/></g>
 <rect id="hpHit" x="${l}" y="${t}" width="${pw}" height="${ph}" fill="transparent"/></svg>`;
 const svg=$("cHP").firstElementChild,g=$("hpX"),ln=g.firstElementChild;
 $("hpHit").onpointermove=e=>{const[x]=svgPt(svg,e),k=Math.round((x-l)/pw*n);if(k<0||k>=hpPts.length){g.setAttribute("visibility","hidden");return hideTip()}const p=hpPts[k];
  ln.setAttribute("x1",X(k));ln.setAttribute("x2",X(k));g.setAttribute("visibility","visible");
  showTip(`<b>Move ${k}</b><br>${esc(p.t)}<br>${sw(colors[0])}${esc(nick(A))}: <b>${Math.round(p.hp[0]*100)}%</b> · ${sw(colors[1])}${esc(nick(B))}: <b>${Math.round(p.hp[1]*100)}%</b>`,e.clientX,e.clientY)};
 $("hpHit").onpointerleave=()=>{g.setAttribute("visibility","hidden");hideTip()};
}

function init(){
 const opts=T.map(t=>`<option value="${t[0]}">${esc(t[1])}</option>`).join("");
 $("selA").innerHTML=opts;$("selB").innerHTML=opts;
 $("rivals").innerHTML=RV.map(([a,b])=>`<button data-a="${a}" data-b="${b}">${GB.helmetThumb(a,"right")}${esc(nick(get(a)))} vs ${esc(nick(get(b)))}${GB.helmetThumb(b,"left")}</button>`).join("");
 $("selA").onchange=()=>setPair($("selA").value,state.b);
 $("selB").onchange=()=>setPair(state.a,$("selB").value);
 $("rivals").onclick=e=>{const b=e.target.closest("button");if(b)setPair(b.dataset.a,b.dataset.b)};
 $("rand").onclick=()=>{const [a,b]=RV[Math.floor(Math.random()*RV.length)];Math.random()<.5?setPair(a,b):setPair(b,a)};
 $("run").onclick=()=>run(true);
 $("real").onclick=()=>{state.real=!state.real;draw();if(!$("results").hidden)run(false)};
 $("skip").onclick=()=>{stop();while(queue.length)step()};
 $("again").onclick=()=>fight();
 document.querySelector(".seg").onclick=e=>{const b=e.target.closest("button");if(!b||!sims)return;distM=b.dataset.m;for(const x of b.parentNode.children)x.setAttribute("aria-pressed",x===b);if(filter&&filter.type==="d")filter=null;setFilter(filter)};
 addEventListener("scroll",hideTip,{passive:true});
 setPair(get(state.a)?state.a:"broncos",get(state.b)?state.b:"raiders");
}
GB.sim={init,stop:()=>{stop();GB.show?.stop()}};
}
