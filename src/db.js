// Grudge Bowl team database page: real NFL data from data.js (window.GBDATA).
{
const $=i=>document.getElementById(i);
const esc=GB.esc;
const D=()=>window.GBDATA;
const COL={ARI:"#97233f",ATL:"#a71930",BAL:"#241773",BUF:"#00338d",CAR:"#0085ca",CHI:"#0b162a",CIN:"#fb4f14",CLE:"#ff3c00",DAL:"#869397",DEN:"#fb4f14",DET:"#0076b6",GB:"#ffb612",HOU:"#a71930",IND:"#002c5f",JAX:"#006778",KC:"#e31837",LA:"#ffa300",LAC:"#0080c6",LV:"#a5acaf",MIA:"#008e97",MIN:"#4f2683",NE:"#c60c30",NO:"#d3bc8d",NYG:"#0b2265",NYJ:"#125740",PHI:"#004c54",PIT:"#ffb612",SEA:"#69be28",SF:"#aa0000",TB:"#d50a0a",TEN:"#4b92db",WAS:"#5a1414"};
const SURF="#0a1428";
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lin=c=>(c/=255)<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const lum=h=>{const[r,g,b]=rgb(h).map(lin);return .2126*r+.7152*g+.0722*b};
const mixW=(h,t)=>"#"+rgb(h).map(v=>Math.round(v+(255-v)*t).toString(16).padStart(2,"0")).join("");
const vis=h=>{let t=0,c=h;while((lum(c)+.05)/(lum(SURF)+.05)<3.2&&t<.9){t+=.05;c=mixW(h,t)}return c};
const tc=code=>vis(COL[code]||"#8fb4ff");
const pct=v=>`${Math.round(v*100)}%`,fmt=n=>n.toLocaleString("en-US");
const rec=r=>`${r.w}–${r.l}${r.t?`–${r.t}`:""}`;
let sel="SEA",sortK="rank",inited=false;
const tip=()=>$("tip");
function showTip(html,x,y){const t=tip();t.innerHTML=html;t.hidden=false;const r=t.getBoundingClientRect();let L=x+16,Tp=y+16;if(L+r.width>innerWidth-8)L=x-r.width-16;if(Tp+r.height>innerHeight-8)Tp=y-r.height-16;t.style.left=Math.max(8,L)+"px";t.style.top=Math.max(8,Tp)+"px"}
const hideTip=()=>{tip().hidden=true};
function svgPt(svg,e){const r=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal;return[(e.clientX-r.left)/r.width*vb.width,(e.clientY-r.top)/r.height*vb.height]}

function init(){
 if(inited||!D())return;inited=true;
 const d=D();
 $("dbAsof").textContent=`Games through ${d.asof} · ${fmt(d.games)} games since ${d.first_season} · ${fmt(d.sims)} season simulations`;
 $("dbMethod").innerHTML=`<li><b>Ratings.</b> ${esc(d.method.elo)}</li><li><b>Injuries.</b> ${esc(d.method.injuries)}</li><li><b>Projections.</b> ${esc(d.method.projection)}</li><li><b>Sources.</b> FiveThirtyEight's NFL Elo game archive for 1920 to 1998, and nflverse game results, weekly injury reports and rosters for 1999 to today. Records include the AAFC years (1946 to 1949) for the 49ers and Browns, and count playoff games.</li><li><b>Limits.</b> No model can be 100% accurate: these are probabilities, not guarantees. Weather, coaching, trades and in-game luck are not modeled.</li>`;
 const codes=Object.keys(d.teams).sort((a,b)=>d.teams[a].name.localeCompare(d.teams[b].name));
 $("dbTeam").innerHTML=codes.map(c=>`<option value="${c}">${esc(d.teams[c].name)}</option>`).join("");
 $("dbTeam").onchange=e=>{sel=e.target.value;team()};
 document.addEventListener("click",e=>{const a=e.target.closest("a[data-team]");if(a){sel=a.dataset.team;if(inited){$("dbTeam").value=sel;team()}}});
 $("dbSort").onclick=e=>{const b=e.target.closest("button");if(!b)return;sortK=b.dataset.k;for(const x of $("dbSort").children)x.setAttribute("aria-pressed",x===b);table()};
 table();team();
}
function show(){init();if(inited){$("dbTeam").value=sel;team()}}

/* Power rankings: every team, sortable, with bars */
function table(){
 const d=D(),rows=Object.values(d.teams).sort((a,b)=>sortK==="rank"?a.rank-b.rank:sortK==="po"?b.proj.playoffs-a.proj.playoffs:sortK==="all"?b.all.pct-a.all.pct:b.sb.length-a.sb.length||a.rank-b.rank);
 const maxSb=Math.max(...rows.map(r=>r.sb.length));
 $("dbRank").innerHTML=`<table class="rk"><thead><tr><th>#</th><th>Team</th><th>2026</th><th class="n">Rating</th><th>Playoff odds</th><th>All-time</th><th>Super Bowls</th></tr></thead><tbody>${rows.map(t=>`<tr data-c="${t.code}" class="${t.code===sel?"on":""}" tabindex="0">
 <td class="mono">${t.rank}</td><td>${GB.helmetThumb(t.code,"right")||`<i class="dot" style="background:${tc(t.code)}"></i>`}${esc(t.name)}</td><td class="mono">${rec(t.cur)}</td><td class="n mono">${Math.round(t.rating)}</td>
 <td><div class="hb"><i style="width:${t.proj.playoffs*100}%;background:${tc(t.code)}"></i></div><span class="mono">${pct(t.proj.playoffs)}</span></td>
 <td class="mono">${(t.all.pct*100).toFixed(1)}%</td><td><span class="sbs">${"▮".repeat(t.sb.length)}</span>${t.sb.length?` <span class="mono">${t.sb.length}</span>`:`<span class="mono dim">0</span>`}</td></tr>`).join("")}</tbody></table>`;
 $("dbRank").onclick=e=>{const r=e.target.closest("tr[data-c]");if(r){sel=r.dataset.c;$("dbTeam").value=sel;team();$("dbProfile").scrollIntoView({behavior:"smooth"})}};
 $("dbRank").onkeydown=e=>{if(e.key==="Enter"){const r=e.target.closest("tr[data-c]");if(r)r.click()}};
 $("dbRank").onpointermove=e=>{const r=e.target.closest("tr[data-c]");if(!r)return hideTip();const t=d.teams[r.dataset.c];
  showTip(`<b>${esc(t.name)}</b><br>Rating ${Math.round(t.rating)} (Elo ${Math.round(t.elo)}${t.injuries.penalty?`, −${Math.round(t.injuries.penalty)} injuries`:""})<br>Projected ${t.proj.wins.toFixed(1)} wins · division ${pct(t.proj.division)}<br><span style="color:var(--dim)">Click for the full profile</span>`,e.clientX,e.clientY)};
 $("dbRank").onpointerleave=hideTip;
}

/* One team's profile */
function team(){
 const d=D(),t=d.teams[sel],c=tc(sel);
 for(const r of document.querySelectorAll("#dbRank tr[data-c]"))r.classList.toggle("on",r.dataset.c===sel);
 $("dbProfile").style.setProperty("--c",c);
 $("dbName").textContent=t.name;$("dbHel").src=GB.helmetSrc(sel,"right");$("dbHel").alt=`${t.name} helmet`;
 $("dbSub").textContent=`${t.div} · since ${t.first} · ${t.seasons} seasons · current QB ${t.cur.qb||"unknown"}`;
 const tiles=[["All-time record",rec(t.all),`${(t.all.pct*100).toFixed(1)}% wins, playoffs included`],["Super Bowl titles",String(t.sb.length),t.sb.length?`${t.sb.join(", ")} season${t.sb.length>1?"s":""}`:"Still waiting"],
  ["Best season",`${t.best.season}`,`${rec(t.best)}`],["2026 record",rec(t.cur),`${t.cur.pf} scored, ${t.cur.pa} allowed`],
  ["Power rank",`#${t.rank}`,`Rating ${Math.round(t.rating)}${t.peak?` · peak ${t.peak[0]} in ${t.peak[1]}`:""}`],["Playoff odds",pct(t.proj.playoffs),`Division ${pct(t.proj.division)} · #1 seed ${pct(t.proj.seed1)}`]];
 $("dbTiles").innerHTML=tiles.map(([l,v,s])=>`<div class="kpi card"><small>${l}</small><b>${esc(v)}</b><span>${esc(s)}</span></div>`).join("");
 history(t,c);decades(t,c);proj(t,c);
 $("dbForm").innerHTML=t.cur.form.map(g=>`<li class="${g.r}"><b>${g.r}</b> ${g.home?"vs":"at"} ${esc(g.opp)} ${g.pf}–${g.pa}<small>${esc(g.date)}</small></li>`).join("")||"<li>No games yet</li>";
 $("dbNext").innerHTML=t.cur.next.map(g=>{const o=d.teams[g.opp],hf=g.home?40:-40,p=1/(1+10**(-((t.rating-o.rating)+hf)/400));
  return `<li><span>${GB.helmetThumb(g.opp,"left")}Week ${g.week} · ${g.home?"vs":"at"} <a href="#data" data-team="${g.opp}">${esc(o.name)}</a><small>${esc(g.date)}</small></span><span class="pb"><i style="width:${p*100}%;background:${c}"></i></span><b class="mono">${pct(p)}</b></li>`}).join("")||"<li>Regular season complete</li>";
 const inj=t.injuries;
 $("dbInjHead").textContent=inj.week?`Week ${inj.week} ${inj.pending?"practice report (game statuses not posted yet)":"injury report"} · rating impact −${inj.penalty}`:"No injury report";
 $("dbInj").innerHTML=inj.players.length?inj.players.map(p=>`<tr><td>${esc(p.name)}</td><td class="mono">${esc(p.pos)}</td><td>${esc(p.injury)}</td><td><span class="st ${p.status.replace(/\s/g,"")}">${esc(p.status)}</span></td><td class="n mono">−${p.cost}</td></tr>`).join(""):`<tr><td colspan="5">Nobody listed. Clean bill of health.</td></tr>`;
}
/* Season-by-season win % since the first season, with Super Bowl seasons marked */
function history(t,c){
 const H=t.hist,W=900,Ht=240,l=40,r=14,tp=12,b=26,pw=W-l-r,ph=Ht-tp-b,y0=H[0][0],y1=Math.max(H[H.length-1][0],y0+1);
 const X=y=>l+(y-y0)/(y1-y0)*pw,Y=v=>tp+(1-v)*ph,wp=s=>(s[1]+s[3]*.5)/Math.max(1,s[1]+s[2]+s[3]);
 const path=H.map((s,i)=>`${i&&H[i][0]-H[i-1][0]===1?"L":"M"}${X(s[0]).toFixed(1)} ${Y(wp(s)).toFixed(1)}`).join("");
 const sb=new Set(t.sb);
 $("dbHist").innerHTML=`<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="${esc(t.name)} win percentage by season, ${y0} to ${y1}">
 <g class="axis">${[0,.5,1].map(v=>`<line x1="${l}" x2="${l+pw}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${l-8}" y="${Y(v)+4}" text-anchor="end">${v*100}%</text>`).join("")}
 ${Array.from({length:Math.floor(y1/10)-Math.ceil(y0/10)+1},(_,k)=>(Math.ceil(y0/10)+k)*10).map(y=>`<text x="${X(y)}" y="${Ht-6}" text-anchor="middle">${y}</text>`).join("")}</g>
 <path d="${path}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
 ${H.filter(s=>sb.has(s[0])).map(s=>`<circle cx="${X(s[0])}" cy="${Y(wp(s))}" r="5" fill="#ffd400" stroke="${SURF}" stroke-width="2"/>`).join("")}
 <g id="dbX" visibility="hidden"><line y1="${tp}" y2="${tp+ph}" stroke="rgba(255,255,255,.5)"/><circle r="5" fill="${c}" stroke="#fff" stroke-width="2"/></g>
 <rect id="dbHit" x="${l}" y="${tp}" width="${pw}" height="${ph}" fill="transparent"/></svg>`;
 const svg=$("dbHist").firstElementChild,g=$("dbX"),[ln,dot]=g.children;
 $("dbHit").onpointermove=e=>{const[x]=svgPt(svg,e),yr=Math.round(y0+(x-l)/pw*(y1-y0));let s=H[0];for(const h of H)if(Math.abs(h[0]-yr)<Math.abs(s[0]-yr))s=h;
  ln.setAttribute("x1",X(s[0]));ln.setAttribute("x2",X(s[0]));dot.setAttribute("cx",X(s[0]));dot.setAttribute("cy",Y(wp(s)));g.setAttribute("visibility","visible");
  showTip(`<b>${s[0]}${sb.has(s[0])?" · Super Bowl champs":""}</b><br>${s[1]}–${s[2]}${s[3]?`–${s[3]}`:""} (${(wp(s)*100).toFixed(0)}%)<br>${s[4]} points scored, ${s[5]} allowed`,e.clientX,e.clientY)};
 $("dbHit").onpointerleave=()=>{g.setAttribute("visibility","hidden");hideTip()};
}
function decades(t,c){
 const Dd=t.decades,W=420,Ht=200,l=34,r=6,tp=10,b=24,pw=W-l-r,ph=Ht-tp-b,bw=pw/Dd.length;
 const Y=v=>tp+(1-v)*ph,wp=s=>(s[1]+s[3]*.5)/Math.max(1,s[1]+s[2]+s[3]);
 $("dbDec").innerHTML=`<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Win percentage by decade"><g class="axis">${[0,.5,1].map(v=>`<line x1="${l}" x2="${l+pw}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${v*100}%</text>`).join("")}
 ${Dd.map((s,i)=>`<text x="${l+i*bw+bw/2}" y="${Ht-6}" text-anchor="middle">${String(s[0]).slice(2)}s</text>`).join("")}</g>
 ${Dd.map((s,i)=>{const v=wp(s),x=l+i*bw+2,w=Math.max(2,bw-4),y=Y(v),h=tp+ph-y;return `<g class="hit" data-i="${i}"><rect x="${x-1}" y="${tp}" width="${w+2}" height="${ph}" fill="transparent"/><path d="M${x} ${tp+ph}V${y+Math.min(3,h)}q0 -3 3 -3h${w-6}q3 0 3 3V${tp+ph}Z" fill="${c}" opacity="${v>=.5?1:.6}"/></g>`}).join("")}
 <line x1="${l}" x2="${l+pw}" y1="${Y(.5)}" y2="${Y(.5)}" stroke="rgba(255,255,255,.35)" stroke-dasharray="4 4"/></svg>`;
 const svg=$("dbDec").firstElementChild;
 svg.onpointermove=e=>{const g=e.target.closest(".hit");if(!g)return hideTip();const s=Dd[+g.dataset.i];showTip(`<b>${s[0]}s</b><br>${s[1]}–${s[2]}${s[3]?`–${s[3]}`:""} · ${(wp(s)*100).toFixed(1)}%`,e.clientX,e.clientY)};
 svg.onpointerleave=hideTip;
}
function proj(t,c){
 const dist=t.proj.dist,W=420,Ht=200,l=34,r=6,tp=10,b=24,pw=W-l-r,ph=Ht-tp-b,lo=dist[0][0],hi=dist[dist.length-1][0],n=hi-lo+1,bw=pw/Math.max(n,1),mx=Math.max(...dist.map(x=>x[1]));
 const Y=v=>tp+(1-v/mx)*ph;
 $("dbProjSub").textContent=`Average ${t.proj.wins.toFixed(1)} wins from ${fmt(D().sims)} simulations of the rest of the season. Hover a bar.`;
 $("dbProj").innerHTML=`<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Projected final win total"><g class="axis"><line x1="${l}" x2="${l+pw}" y1="${tp+ph}" y2="${tp+ph}"/>${dist.map(([w],i)=>`<text x="${l+i*bw+bw/2}" y="${Ht-6}" text-anchor="middle">${w}</text>`).join("")}</g>
 ${dist.map(([w,v],i)=>{const x=l+i*bw+2,wd=Math.max(2,bw-4),y=Y(v),h=tp+ph-y;return `<g class="hit" data-i="${i}"><rect x="${x-1}" y="${tp}" width="${wd+2}" height="${ph}" fill="transparent"/><path d="M${x} ${tp+ph}V${y+Math.min(3,h)}q0 -3 3 -3h${wd-6}q3 0 3 3V${tp+ph}Z" fill="${c}"/>${v>.08?`<text class="lab-t" x="${x+wd/2}" y="${y-5}" text-anchor="middle">${Math.round(v*100)}%</text>`:""}</g>`}).join("")}</svg>`;
 const svg=$("dbProj").firstElementChild;
 svg.onpointermove=e=>{const g=e.target.closest(".hit");if(!g)return hideTip();const[w,v]=dist[+g.dataset.i];showTip(`<b>${w} wins</b><br>${(v*100).toFixed(1)}% of simulations`,e.clientX,e.clientY)};
 svg.onpointerleave=hideTip;
}
GB.db={show};
}
