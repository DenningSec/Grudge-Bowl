// cine-timeline.js: turns the 1,000 simulated battles into the showdown's event timeline.
//
// Nothing here is invented. The fight is a picture of the tally:
//   * Three rounds cover battles 1-333, 334-666 and 667-1,000. Whoever won more of them wins the round.
//   * Each round is five exchanges. An exchange is a run of about 67 battles. The side that won more of
//     them lands the clean hit. The side that won fewer lands a glancing hit, or has it blocked, or misses
//     completely if it won none.
//   * Health is a literal count: every battle a team wins takes the same amount off the other team's bar,
//     so the round winner's opponent reaches zero exactly when the last of those wins is counted.
//   * The move used comes from the weapons that actually finished those battles.
//   * The champion is the team with more wins out of 1,000. An exact 500-500 split is a draw.
//
// Two clocks: "story time" s is what the fighters do; "screen time" t is what the viewer sees. Slow motion,
// hit-stop and the replay are only a mapping from t to s, so pausing and scrubbing always give the same frame.
{
const GB=window.GB=window.GB||{};
const mul=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,f)=>a+(b-a)*f,sm=f=>{f=cl(f,0,1);return f*f*(3-2*f)};
const XN=5,THIRDS=[[0,333],[333,666],[666,1000]];
const SELF="Opponent's own weakness",DEC="Decision on points";
const MOVE={0:["ram","fly"],1:["kick","spin"],2:["combo","hook","upper"],3:["ability"],self:["smash"],dec:["combo","cross"]};

function count(list,a,b){const s=[0,0];for(let i=a;i<b;i++)s[list[i].w]++;return s}
// which weapon finished the most of side w's wins in battles a..b, compared with how often it does so overall
function topFinish(sims,w,a,b,base,used){
 const wp=(w===0?sims.A:sims.B)[8].map(x=>x[0]),n={};let tot=0;
 const cat=r=>r.by===SELF?"self":r.by===DEC?"dec":wp.indexOf(r.by);
 for(let i=a;i<b;i++){const r=sims.list[i];if(r.w!==w)continue;const c=cat(r);n[c]=(n[c]||0)+1;tot++}
 let best=null,bs=-1;for(const c in n){if(used&&used.has(c))continue;const sc=n[c]/tot/Math.max(.02,base[c]||.02)*(1+.02*n[c]);if(sc>bs){bs=sc;best=c}}
 if(best===null){for(const c in n)if(best===null||n[c]>n[best])best=c}
 return{cat:best,n:best===null?0:n[best],name:best==="self"?SELF:best==="dec"?DEC:best===null?"":wp[best]};
}

function build(sims){
 const list=sims.list,N=list.length,R=mul(list[0].seed^0x51ed27),tot=count(list,0,N);
 const draw=tot[0]===tot[1],champ=draw?-1:tot[0]>tot[1]?0:1;
 const base=[{},{}];for(const w of[0,1]){const wp=(w===0?sims.A:sims.B)[8].map(x=>x[0]);for(const r of list)if(r.w===w){const c=r.by===SELF?"self":r.by===DEC?"dec":wp.indexOf(r.by);base[w][c]=(base[w][c]||0)+1/tot[w]}}
 const ev=[],stops=[],slow=[],hits=[];let s=0;
 const add=(k,d,o={})=>{const e={k,s0:s,sd:d,...o};ev.push(e);s+=d;return e};
 // a hit: story time, who lands it, how many battle wins it counts, and what kind of contact it is
 const hit=(e,at,by,kind,n,o={})=>{const h={s:e.s0+at,by,kind,n,...o};(e.hits=e.hits||[]).push(h);hits.push(h);return h};

 add("open",7.6);add("introA",6.4,{i:0});add("introB",6.4,{i:1});add("face",4.4);add("tape",7);
 const score=[0,0],rounds=[];let prevLead=-1;
 THIRDS.forEach(([a,b],r)=>{
  const w=count(list,a,b),rw=w[0]===w[1]?-1:w[0]>w[1]?0:1,need=Math.max(w[0],w[1]);
  // exchange boundaries; the last one is widened if needed so it holds the round winner's last win
  const cut=[];for(let k=0;k<=XN;k++)cut.push(Math.round(a+(b-a)*k/XN));
  while(cut.length>2&&(rw<0?[0,1]:[rw]).some(q=>count(list,cut[cut.length-2],b)[q]===0))cut.splice(cut.length-2,1);
  const rd={r,a,b,w,rw,need};rounds.push(rd);
  add("round",3,{r,rd});
  const used=[new Set(),new Set()];let lastMv="";const cum=[0,0];
  for(let k=0;k<cut.length-1;k++){
   const p=cut[k],q=cut[k+1],n=count(list,p,q),last=k===cut.length-2,tie=n[0]===n[1];
   let W=tie?-1:n[0]>n[1]?0:1;
   // the closing exchange always ends on the round winner's last win, because that is when the bar empties
   const closer=last&&rw>=0?rw:W,L=1-closer;
   const x=add("x",1,{r,rd,kx:k,p,q,n,W,last,first:list[p].w});
   if(closer<0||(last&&rw<0)){ // dead-even run: both land together
    x.type="clash";x.sd=last?3.6:3;x.at=1.35;
    hit(x,x.at,0,last?"ko":"clash",n[0],{mv:"cross",tier:last?2:1});hit(x,x.at,1,last?"ko":"clash",n[1],{mv:"cross",tier:last?2:1});
    if(last){x.double=true;slow.push([x.s0+x.at-.05,x.s0+x.at+.7,.45])}
   }else{
    const A=closer,share=n[L]/(n[0]+n[1]),fin=topFinish(sims,A,p,q,base[A],used[A]);
    if(fin.cat==="3")used[A].add("3");
    const pool=MOVE[fin.cat]||MOVE.dec;let mv=pool[Math.floor(R()*pool.length)];if(mv===lastMv&&pool.length>1)mv=pool[(pool.indexOf(mv)+1)%pool.length];lastMv=mv;
    x.a=A;x.fin=fin;x.mv=mv;x.share=share;
    x.prop=mv==="smash"?(R()<.5?"chair":"cooler"):null;
    const margin=1-2*share,big=last||mv==="ability"||mv==="upper"||margin>.4;
    const tier=last?3:big?2:1,dn=last||mv==="ability"||mv==="spin"||margin>.45; // does the loser go down?
    // the side that won fewer battles: missed, blocked or a glancing hit, by how many it really won
    const chip=n[L]===0?"whiff":share<.3?"block":"glance",cmv=["jab","lead","low"][Math.floor(R()*3)];
    const wind={cross:.62,combo:1,hook:.72,upper:.78,kick:.72,spin:.95,ram:.95,fly:1,smash:1,ability:1.55}[mv];
    const chipFirst=last||x.first!==A||mv==="ability"||dn;
    x.chip={mv:cmv,kind:chip,by:L,dodge:R()<.5?"slip":"duck",whiff:R()<.7};
    let c=.55;
    if(chipFirst){
     // the trailing side attacks first, then gets answered
     if(x.chip.whiff&&chip!=="whiff"){x.chip.sW=c+.35;c+=.55}else x.chip.whiff=false;
     x.chip.s=c+.42;c=x.chip.s+.28;x.at=c+wind;
     hit(x,x.chip.s,L,chip,n[L],{mv:cmv,tier:0});hit(x,x.at,A,last?"ko":"clean",n[A],{mv,tier});
     x.sd=x.at+(last?1.5:dn?2.35:1.25);
    }else{
     x.at=c+wind;x.chip.whiff=false;x.chip.s=x.at+1.05;
     hit(x,x.at,A,"clean",n[A],{mv,tier});hit(x,x.chip.s,L,chip,n[L],{mv:cmv,tier:0});
     x.sd=x.chip.s+.85;
    }
    x.down=dn;x.tier=tier;
    if(mv==="combo"){x.pre=[x.at-.52,x.at-.27]}
    if(last)slow.push([x.s0+x.at-.1,x.s0+x.at+.75,.42]);else if(mv==="ability")slow.push([x.s0+x.at-.1,x.s0+x.at+.35,.55]);
   }
   s=x.s0+x.sd;
   for(const h of x.hits)if(h.kind!=="whiff")stops.push([h.s,h.tier===0?.03:h.tier===1?.06:h.tier===2?.085:.11]);
   cum[0]+=n[0];cum[1]+=n[1];x.cum=[...cum];
   const lead=cum[0]===cum[1]?prevLead:cum[0]>cum[1]?0:1;
   x.shift=k>0&&lead!==prevLead&&lead>=0?lead:-1;prevLead=lead;   // the round lead changed hands here
  }
  prevLead=-1;
  if(rw>=0)score[rw]++;rd.score=[...score];
  add("rend",3.4,{r,rd,w:rw});
 });
 // the decider: the whole 1,000 at once
 const all={r:3,a:0,b:N,w:tot,rw:champ,need:Math.max(...tot),score:[...score]};
 add("deciderIn",3.2,{rd:all});
 const x=add("x",6,{r:3,rd:all,kx:0,p:0,q:N,n:tot,W:champ,last:true,final:true,cum:tot,shift:-1,first:0});
 if(draw){x.type="clash";x.at=1.6;x.sd=4;hit(x,x.at,0,"ko",tot[0],{mv:"cross",tier:3});hit(x,x.at,1,"ko",tot[1],{mv:"cross",tier:3});x.double=false}
 else{
  const L=1-champ,share=tot[L]/N;x.a=champ;x.mv="finisher";x.share=share;x.down=true;x.tier=4;
  x.fin=topFinish(sims,champ,0,N,{0:1,1:1,2:1,3:1,self:1,dec:1});
  x.chip={mv:"lead",kind:tot[L]===0?"whiff":share<.3?"block":"glance",by:L,dodge:"duck",whiff:true,sW:.95,s:1.6};
  x.at=4.35;x.sd=6.4;
  hit(x,x.chip.s,L,x.chip.kind,tot[L],{mv:"lead",tier:0});hit(x,x.at,champ,"ko",tot[champ],{mv:"finisher",tier:4});
  if(x.chip.kind!=="whiff")stops.push([x.s0+x.chip.s,.05]);
 }
 x.sd=Math.ceil((x.s0+x.sd)*240)/240+1e-9-x.s0;s=x.s0+x.sd;   // the replay starts on a whole clock tick
 stops.push([x.s0+x.at,.14]);slow.push([x.s0+x.at-.14,x.s0+x.at+.8,.36]);
 const repS=s;   // the replay is inserted here on the screen clock
 const win=add("winner",4.6,{w:champ,rd:all,draw});
 add("cele",6.4,{w:champ,rd:all,draw});
 add("stats",11,{w:champ,rd:all,draw});
 const S=s;

 // ---- screen clock ----
 const H=240,nS=Math.ceil(S*H)+1,tOf=new Float32Array(nS);
 const rate=u=>{let r=1;for(const [a,b,v] of slow){const w=Math.min(sm((u-a+.12)/.12),1-sm((u-b)/.3));r=Math.min(r,lerp(1,v,cl(w,0,1)))}return r};
 const stopAt=new Map();for(const [u,d] of stops)stopAt.set(Math.round(u*H),Math.max(stopAt.get(Math.round(u*H))||0,d));
 const xf=x,REP=[xf.s0+xf.at-.95,xf.s0+xf.at+1.0],repRate=u=>lerp(.42,.2,sm(1-Math.abs(u-(xf.s0+xf.at))/.5));
 const rS=[];for(let u=REP[0];u<REP[1];){rS.push(u);u+=repRate(u)/120}
 const repD=rS.length/120,repI=Math.round(repS*H);
 let t=0;for(let i=0;i<nS;i++){if(i===repI)t+=repD;tOf[i]=t;t+=1/H/rate(i/H)+(stopAt.get(i)||0)}
 const TOT=tOf[nS-1],t2=u=>{const f=cl(u*H,0,nS-1.001),i=Math.floor(f);return i===repI-1?tOf[i]:lerp(tOf[i],tOf[i+1],f-i)};
 const nT=Math.ceil(TOT*120)+2,sOf=new Float32Array(nT);let j=0;
 const rT0=tOf[repI]-repD;
 for(let i=0;i<nT;i++){const tt=i/120;while(j<nS-2&&tOf[j+1]<=tt)j++;
  if(tt>=rT0&&tt<rT0+repD)sOf[i]=rS[Math.min(rS.length-1,Math.floor((tt-rT0)*120))];
  else{const span=tOf[j+1]-tOf[j];sOf[i]=(j+Math.min(1,span>1/60&&j!==repI-1?Math.max(0,1-(tOf[j+1]-tt)*H):(tt-tOf[j])/Math.max(1e-6,span)))/H;}}
 // no event may straddle the inserted replay
 for(const e of ev){e.t0=e.s0>=repS-1e-6?t2(e.s0+1e-4):t2(e.s0);const s1=e.s0+e.sd;e.t1=Math.abs(s1-repS)<1e-6?rT0:t2(Math.min(s1,S))}
 const rep={k:"replay",t0:rT0,t1:rT0+repD,s0:REP[0],sd:REP[1]-REP[0],rd:all,x:xf,w:champ,draw};
 ev.splice(ev.indexOf(win),0,rep);
 for(const e of ev)e.d=e.t1-e.t0;
 for(const h of hits)h.t=t2(h.s);
 const TL={sims,ev,hits,rounds,all,tot,draw,champ,TOT,S,rep,x:xf,seed:list[0].seed,t2};
 TL.s=tt=>{const f=cl(tt*120,0,nT-1.001),i=Math.floor(f),a=sOf[i],b=sOf[i+1];return Math.abs(b-a)>.05?a:lerp(a,b,f-i)};
 TL.at=tt=>{let e=ev[0];for(const q of ev)if(q.t0<=tt)e=q;return e};
 // the tally on screen at story time s: health, wins counted so far in this round and the battle number
 TL.flawless=!draw&&ev.filter(e=>e.k==="x"&&!e.final).every(e=>e.W===champ);
 TL.tally=(e,s)=>{
  const o={hp:[100,100],c:[0,0],bat:0,score:[0,0],full:0};
  const ri=e.k==="round"||e.k==="x"||e.k==="rend"?e.r:e.k==="deciderIn"||e.k==="replay"||e.k==="winner"||e.k==="cele"||e.k==="stats"?3:-1;
  if(ri<0)return o;
  const rd=ri===3?all:rounds[ri];o.score=ri===0?[0,0]:ri===3?[...all.score]:[...rounds[ri-1].score];
  o.bat=rd.a;o.full=ri===3?rd.b:rd.a;if(e.k==="rend"){o.score=[...rd.score]}
  if(e.k==="round"||e.k==="deciderIn")return o;
  if(e.k!=="x"&&e.k!=="replay"){o.c=[...rd.w];o.bat=o.full=rd.b}
  else{for(const q of ev){if(q.k!=="x"||q.r!==ri||q.s0>s)continue;
    for(const h of q.hits)o.c[h.by]+=h.n*sm((s-h.s)/.28);
    if(s>=Math.max(...q.hits.map(h=>h.s))+.28)o.full=q.q}
   o.bat=rd.a+Math.round(o.c[0])+Math.round(o.c[1])}
  o.hp=[0,1].map(i=>100*(1-o.c[1-i]/rd.need));return o;
 };
 return TL;
}
GB.cineTL={build,SELF,DEC};
}
