// cine-hud.js: the showdown's on-screen graphics, drawn on the 960 x 540 canvas above the 3D picture.
// All numbers come from the timeline's tally of the 1,000 battles.
{
const GB=window.GB,W=960,H=540;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,f)=>a+(b-a)*f,sm=f=>{f=cl(f,0,1);return f*f*(3-2*f)},out=f=>1-Math.pow(1-cl(f,0,1),3);
const DSP="'Chakra Petch', 'Arial Narrow', Impact, sans-serif",TXT="Inter, system-ui, sans-serif",NUM="'JetBrains Mono', Consolas, monospace";
const nick=t=>GB.nick(t),fmt=n=>Math.round(n).toLocaleString("en-US"),up=s=>s.toUpperCase();
const winsW=t=>`${up(nick(t))} WIN${nick(t).endsWith("s")?"":"S"}`,leth=w=>w[2]*.55+w[3]*.2+w[4]*.35;
let c,D,TL,col;
const INK="rgba(6,10,19,.86)",INK2="rgba(6,10,19,.62)",DIM="#aebad3",GOLD="#ffc861";
function text(s,x,y,size,o={}){c.font=`${o.w||700} ${size}px ${o.f||DSP}`;c.textAlign=o.a||"left";c.textBaseline=o.b||"alphabetic";if(o.ls&&"letterSpacing" in c)c.letterSpacing=o.ls+"px";if(o.sh){c.shadowColor="rgba(0,0,0,.65)";c.shadowBlur=o.sh}c.fillStyle=o.c||"#fff";if(o.max)c.fillText(s,x,y,o.max);else c.fillText(s,x,y);c.shadowBlur=0;if("letterSpacing" in c)c.letterSpacing="0px"}
const wid=(s,size,o={})=>{c.font=`${o.w||700} ${size}px ${o.f||DSP}`;return c.measureText(s).width};
const SK=.22; // slant shared by every panel
function slab(x,y,w,h,fill,sl=SK){const k=h*sl;c.fillStyle=fill;c.beginPath();c.moveTo(x+k,y);c.lineTo(x+w+k,y);c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();c.fill()}
const env=(t,a,b,i=.35,o=.3)=>Math.min(out((t-a)/i),1-sm((t-b+o)/o));  // in and out envelope
function letterbox(k){if(k<=0)return;const h=46*k;c.fillStyle="#000";c.fillRect(0,0,W,h);c.fillRect(0,H-h,W,h)}
function title(s,sub,k,y=248,size=84,co="#fff",acc){if(k<=0)return;c.save();c.globalAlpha=k;const x=W/2+(1-k)*-26;let sz=size;while(wid(s,sz)>W-120&&sz>30)sz-=3;const w=wid(s,sz)+70;
 slab(W/2-w/2*k-sz*.1,y-sz*.82,w*k,sz*1.12,"rgba(5,9,18,.72)");slab(W/2-w/2*k-sz*.1-14,y-sz*.82,8,sz*1.12,acc||GOLD);
 text(s,x,y,sz,{a:"center",c:co,sh:14});if(sub)text(sub,W/2+(1-k)*30,y+sz*.3+24,20,{a:"center",f:TXT,w:600,c:"#e8eefb",sh:10});c.restore()}

function nameplate(i,k,k2){if(k<=0)return;const t=TL.sims[i?"B":"A"],m=D.M[i],x=i?W-60:60,al=i?"right":"left",y=H-182;c.save();c.globalAlpha=k;const w=430*out(k),x0=i?W-60-w:60;
 slab(x0,y,w,62,INK);slab(i?x0+w-8:x0,y,8,62,col[i]);text(up(m.name.replace(/^the /i,"The ")),i?x-22:x+30,y+45,40,{a:al,max:380});
 c.globalAlpha=k2;slab(x0+(i?40:0),y+66,w-40,58,INK2);text(t[1],i?x-16:x+20,y+87,16,{a:al,f:TXT,w:600,c:"#e8eefb"});text("Signature: "+t[8][3][0],i?x-16:x+20,y+116,14,{a:al,f:TXT,w:500,c:GOLD,sh:8,max:400});c.restore()}

function tape(u){const T=[TL.sims.A,TL.sims.B],k=env(u,.15,6.9);if(k<=0)return;const w=360,x=(W-w)/2,y=66,h=400;c.save();c.globalAlpha=k;c.fillStyle=INK;c.fillRect(x,y,w,h);c.fillStyle=GOLD;c.fillRect(x,y,w*out(u/.6),4);
 text("TALE OF THE TAPE",W/2,y+38,25,{a:"center"});for(const i of[0,1]){text(up(nick(T[i])),i?x+w-22:x+22,y+68,17,{a:i?"right":"left",c:col[i],max:150})}
 const R=[...["Long range","Mid range","Close quarters","Special weapon"].map((n,q)=>[n,leth(T[0][8][q]),leth(T[1][8][q]),11]),["Toughness",T[0][4],T[1][4],10],["Rage",T[0][5],T[1][5],10],["Slip-up risk",T[0][7]*100,T[1][7]*100,10,"%"]];
 R.forEach(([n,a,b,mx,un],q)=>{const v=out((u-.5-q*.16)/.7),yy=y+86+q*43;c.globalAlpha=k*v;text(n,W/2,yy+13,13.5,{a:"center",f:TXT,w:600,c:DIM});const bw=116,by=yy+20;
  [a,b].forEach((q2,i)=>{const better=un?q2<[b,a][i]:q2>[b,a][i],l=bw*cl(q2/mx,.03,1)*v,bx=i?W/2+8:W/2-8-l;c.fillStyle="rgba(255,255,255,.1)";c.fillRect(i?W/2+8:W/2-8-bw,by,bw,9);c.fillStyle=col[i];c.globalAlpha=k*v*(better||a===b?1:.55);c.fillRect(bx,by,l,9);c.globalAlpha=k*v;
   text((un?Math.round(q2*v)+un:(q2*v).toFixed(1)),i?x+w-14:x+14,by+9,15,{a:i?"right":"left",f:NUM,c:better?"#fff":DIM})})});
 c.restore()}

function bars(e,s,t,k){if(k<=0)return;const q=TL.tally(e,s),g=TL.tally(e,s-.55),T=[TL.sims.A,TL.sims.B],bw=344,y=24,h=20;c.save();c.globalAlpha=k;c.translate(0,(1-k)*-30);
 for(const i of[0,1]){const x=i?W-34-bw:34,f=q.hp[i]/100,f2=Math.max(f,g.hp[i]/100),sl=i?-SK:SK;slab(x-4,y-4,bw+8,h+8,INK,sl);
  c.save();c.beginPath();const kk=h*sl;c.moveTo(x+kk,y);c.lineTo(x+bw+kk,y);c.lineTo(x+bw,y+h);c.lineTo(x,y+h);c.closePath();c.clip();
  const from=r=>i?[x-6,(bw+6)*r]:[x+bw*(1-r),bw*r+6];c.fillStyle="rgba(255,255,255,.09)";c.fillRect(x-6,y,bw+12,h);let [a,b]=from(f2);c.fillStyle="rgba(255,255,255,.75)";if(f2>.001)c.fillRect(a,y,b,h);[a,b]=from(f);const gr=c.createLinearGradient(0,y,0,y+h);gr.addColorStop(0,mixc(col[i],"#ffffff",.35));gr.addColorStop(.5,col[i]);gr.addColorStop(1,mixc(col[i],"#000000",.3));c.fillStyle=gr;if(f>.001)c.fillRect(a,y,b,h);c.restore();
  const nm=up(nick(T[i])),nx=i?x+bw:x;text(nm,nx,y+45,20,{a:i?"right":"left",sh:8});const nw=wid(nm,20);
  for(let p=0;p<3;p++){const px=nx+(i?-1:1)*(nw+20+p*19);c.beginPath();c.arc(px,y+38,5.5,0,7);c.fillStyle=q.score[i]>p?GOLD:"rgba(10,16,30,.75)";c.fill();c.strokeStyle="rgba(255,255,255,.7)";c.lineWidth=1.4;c.stroke()}
  // literal wins counted so far
  text(fmt(q.c[i]),i?x+4:x+bw-4,y+47,24,{a:i?"left":"right",f:NUM,sh:8});text(e.r===3||e.k==="replay"||e.k==="deciderIn"?"battles won":"won this round",i?x+4+wid(fmt(q.c[i]),24,{f:NUM})+8:x+bw-4-wid(fmt(q.c[i]),24,{f:NUM})-8,y+45,12,{a:i?"left":"right",f:TXT,w:600,c:"#d5deef",sh:8})}
 slab(W/2-52,14,104,58,INK,0);c.fillStyle=GOLD;c.fillRect(W/2-52,14,104,3);const fin=e.r===3||e.k==="deciderIn"||e.k==="replay";
 text(fin?"ALL":`ROUND ${e.r+1}`,W/2,34,14,{a:"center",c:GOLD});text(fmt(q.bat),W/2,60,26,{a:"center",f:NUM});text("BATTLES",W/2,69,8,{a:"center",f:NUM,c:DIM});c.restore()}
const mixc=(a,b,f)=>{const p=h=>{h=h.replace("#","");return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))},x=p(a),y=p(b);return`rgb(${x.map((v,i)=>Math.round(lerp(v,y[i],f))).join()})`};

// what this exchange stands for, in plain numbers
function lower(e,s,t){const u=t-e.t0,k=env(u,.1,e.d-.02,.3,.22);if(k<=0)return;const T=[TL.sims.A,TL.sims.B],A=e.a,hitS=e.s0+e.at,done=s>=hitS-.02;let l,r="";
 const span=e.final?"All 1,000 battles":`Battles ${fmt(e.p+1)} to ${fmt(e.q)}`;
 if(e.type==="clash")l=done?`${span}: dead even, ${e.n[0]} each`:span;
 else{const H1=e.n[A]>=e.n[1-A]?A:1-A;l=done?`${span}: ${nick(T[H1])} win ${fmt(e.n[H1])}, ${nick(T[1-H1])} ${fmt(e.n[1-H1])}`:span;
  // a round can be settled in a stretch the round winner did not win; say so plainly
  if(done&&H1!==A)r=`${nick(T[A])} still finish the round ahead, ${e.cum[A]} to ${e.cum[1-A]}`;else
  if(done&&e.fin&&e.fin.n){const nm=e.fin.name;r=nm===GB.cineTL.SELF?`${e.fin.n} came from ${nick(T[1-A])} beating themselves`:nm===GB.cineTL.DEC?`${e.fin.n} went to a decision`:e.final?`Top finisher: ${nm} (${e.fin.n})`:`${nm} finished ${e.fin.n} of them`}}
 c.save();c.globalAlpha=k;const g=r?out((s-hitS-.1)/.3):0,w1=Math.max(wid(l,17,{f:TXT,w:600}),r?Math.min(760,wid(r,14,{f:TXT,w:600}))*g:0)+48,h=30+21*g,y=H-32-h;slab(W/2-w1/2,y,w1,h,INK);if(A!=null&&done)slab(W/2-w1/2-10,y,6,h,col[A]);text(l,W/2+3,y+21,17,{a:"center",f:TXT,w:600});
 if(r){c.globalAlpha=k*g;text(r,W/2,y+21+21*g,14,{a:"center",f:TXT,w:600,c:GOLD,max:760})}
 // the lead changed hands in this exchange
 const last=Math.max(...e.hits.map(h=>h.s));if(e.shift>=0&&s>last+.15){const v=env(t,TL.t2(last+.15),e.t1,.3,.2),z=`MOMENTUM SHIFT: ${up(nick(T[e.shift]))} TAKE THE LEAD ${e.cum[e.shift]}-${e.cum[1-e.shift]}`;c.globalAlpha=v;const w=wid(z,20)+50;slab(W/2-w/2,96,w,34,INK);slab(W/2-w/2-10,96,6,34,col[e.shift]);text(z,W/2+4,120,20,{a:"center"})}
 c.restore()}
// running share of battles won, along the bottom edge
function share(e,s,k){if(k<=0)return;const n=TL.tally(e,s).full;if(!n)return;const p=TL.sims.cum[n-1];   // moves once a whole stretch has been counted, so it never disagrees with the wins above
 c.save();c.globalAlpha=k;c.fillStyle="rgba(0,0,0,.6)";c.fillRect(0,H-22,W,22);c.fillStyle=col[0];c.fillRect(34,H-9,(W-68)*p-1,5);c.fillStyle=col[1];c.fillRect(34+(W-68)*p+1,H-9,(W-68)*(1-p)-1,5);
 text(`${(p*100).toFixed(1)}%`,34,H-12,10.5,{f:NUM});text(`${((1-p)*100).toFixed(1)}%`,W-34,H-12,10.5,{f:NUM,a:"right"});text(`after ${fmt(n)} battles`,76,H-12,10.5,{f:TXT,w:600,c:DIM});c.restore()}

function stats(u,e){const {sims}=TL,{A,B,list,cum}=sims,T=[A,B],w=TL.tot,k=out(u/.5),x=54,y=40,bw=W-108,bh=446;c.save();c.globalAlpha=k;c.fillStyle="rgba(6,10,19,.9)";c.fillRect(x,y,bw,bh);c.fillStyle=TL.draw?GOLD:col[TL.champ];c.fillRect(x,y,bw*out(u/.8),5);
 const nv=v=>out((u-.35)/1.5)*v,X=x+28,XW=bw-56;
 text(TL.draw?"DRAW":winsW(T[TL.champ]),X,y+44,32);text(TL.draw?`500 battles each. Rounds ${TL.all.score[0]}-${TL.all.score[1]}.`:`Rounds won: ${nick(T[0])} ${TL.all.score[0]}, ${nick(T[1])} ${TL.all.score[1]}`,X+XW,y+40,16,{a:"right",f:TXT,w:600,c:DIM});
 // 1,000 battles split
 const by=y+62,f=out((u-.35)/1.5),p=w[0]/1000;c.fillStyle="rgba(255,255,255,.08)";c.fillRect(X,by,XW,26);c.fillStyle=col[0];c.fillRect(X,by,Math.max(0,XW*p*f-1),26);c.fillStyle=col[1];c.fillRect(X+XW-XW*(1-p)*f+1,by,Math.max(0,XW*(1-p)*f-1),26);
 text(fmt(nv(w[0])),X,by+58,30,{f:NUM});text(`${nick(T[0])}, ${(w[0]/10).toFixed(1)}%`,X+wid("0000",30,{f:NUM})*(w[0]>999?1.3:.82)+8,by+56,15,{f:TXT,w:600,c:DIM});text(fmt(nv(w[1])),X+XW,by+58,30,{f:NUM,a:"right"});text(`${nick(T[1])}, ${(w[1]/10).toFixed(1)}%`,X+XW-wid("0000",30,{f:NUM})*(w[1]>999?1.3:.82)-8,by+56,15,{f:TXT,w:600,c:DIM,a:"right"});
 // win share as the battles pile up
 const gx=X+40,gy=y+158,gw=390,gh=170,f2=cl((u-1.4)/3.2,0,1),n=Math.max(2,Math.round(1000*sm(f2)));text(`${nick(T[0])} win share, battle by battle`,X,gy-12,14,{f:TXT,w:600,c:"#e8eefb"});
 for(const g of[0,.5,1]){c.strokeStyle=g===.5?"rgba(255,255,255,.35)":"rgba(255,255,255,.13)";c.lineWidth=1;c.beginPath();c.moveTo(gx,gy+gh*(1-g)+.5);c.lineTo(gx+gw,gy+gh*(1-g)+.5);c.stroke();text(g*100+"%",gx-8,gy+gh*(1-g)+4,11.5,{a:"right",f:NUM,c:DIM,w:500})}
 for(const r of[333,666]){c.strokeStyle="rgba(255,255,255,.13)";c.beginPath();c.moveTo(gx+gw*r/1000,gy);c.lineTo(gx+gw*r/1000,gy+gh);c.stroke()}["Round 1","Round 2","Round 3"].forEach((r,i)=>text(r,gx+gw*(i+.5)/3,gy+gh+17,11.5,{a:"center",f:TXT,w:500,c:DIM}));
 if(f2>0){c.strokeStyle=col[0];c.lineWidth=2.4;c.lineJoin="round";c.beginPath();for(let i=0;i<n;i+=i<60?1:3){const xx=gx+gw*i/999,yy=gy+gh*(1-cum[i]);i?c.lineTo(xx,yy):c.moveTo(xx,yy)}c.stroke();const v=cum[n-1],xx=gx+gw*(n-1)/999,yy=gy+gh*(1-v);c.fillStyle="#fff";c.beginPath();c.arc(xx,yy,4,0,7);c.fill();text((v*100).toFixed(1)+"%",Math.min(xx+8,gx+gw-40),yy+(v>.8?20:-10),14,{f:NUM,sh:6})}
 // comparison table
 const best=[0,0];let run=0,pv=-1;for(const r of list){run=r.w===pv?run+1:1;pv=r.w;if(run>best[r.w])best[r.w]=run}const ko=i=>list.filter(r=>r.w===i&&r.kind==="ko").length,avg=i=>{const q=list.filter(r=>r.w===i);return q.length?(q.reduce((a,r)=>a+r.len,0)/q.length).toFixed(1):"none"};
 const top=i=>{const m={};for(const r of list)if(r.w===i&&r.kind==="ko")m[r.by]=(m[r.by]||0)+1;const z=Object.entries(m).sort((a,b)=>b[1]-a[1])[0];return z?z:["none",0]};
 const tx=X+470,tw=XW-470,rows=[...TL.rounds.map((r,i)=>[`Round ${i+1}`,r.w[0],r.w[1]]),["Longest win streak",best[0],best[1]],["Knockout wins",ko(0),ko(1)],["Turns per win",avg(0),avg(1)]];
 for(const i of[0,1]){text(nick(T[i]),i?tx+tw:tx,gy-12,14,{a:i?"right":"left",f:TXT,w:700,c:col[i]})}
 rows.forEach(([l,a,b],i)=>{const v=out((u-1.7-i*.22)/.5),yy=gy+i*31;c.globalAlpha=k*v;if(i%2===0){c.fillStyle="rgba(255,255,255,.05)";c.fillRect(tx-8,yy-2,tw+16,30)}text(l,tx+tw/2,yy+18,14,{a:"center",f:TXT,w:500,c:DIM});const na=parseFloat(a),nb=parseFloat(b);text(String(a),tx,yy+19,17,{f:NUM,c:na>=nb||i===5?"#fff":DIM});text(String(b),tx+tw,yy+19,17,{f:NUM,a:"right",c:nb>=na||i===5?"#fff":DIM})});
 c.globalAlpha=k*out((u-3.2)/.6);const fy=y+bh-58;for(const i of[0,1]){const [nm,cn]=top(i);if(cn)text(`${nick(T[i])}' favorite finisher: ${nm}, ${cn} times`.replace("' f",nick(T[i]).endsWith("s")?"' f":"'s f"),X,fy+i*21,14.5,{f:TXT,w:600,c:"#e8eefb",max:560})}
 if(sims.target!=null)text(`Real data target: ${nick(T[0])} ${(sims.target*100).toFixed(1)}%`,X+XW,fy,14,{a:"right",f:TXT,w:600,c:"#7fe0a8"});
 c.restore()}

// slanted wipe in team colors across the biggest scene changes
function wipe(t){for(const e of TL.ev){if(!(e.k==="introA"||e.k==="introB"||e.k==="tape"||e.k==="round"||e.k==="deciderIn"||e.k==="replay"||e.k==="winner"))continue;const u=(t-e.t0+.26)/.56;if(u<=0||u>=1)continue;const x=lerp(-1500,1160,u*u*(3-2*u));slab(x,0,760,H,"#070b15",.5);slab(x-70,0,60,H,col[0],.5);slab(x+770,0,60,H,col[1],.5);slab(x+700,0,14,H,GOLD,.5)}}
const LINE="Stylized visualization of a fictional simulation. Not a real-world prediction.";

function draw(ctx,data,tl,e,t,s,o={}){c=ctx;D=data;TL=tl;col=data.colors;const u=t-e.t0,T=[TL.sims.A,TL.sims.B],k=e.k;
 const cine=q=>["open","introA","introB","face","replay","winner"].includes(q),prev=TL.ev[TL.ev.indexOf(e)-1],nx=cine(k)?1:0,pv=prev?(cine(prev.k)?1:0):1;letterbox(lerp(pv,nx,sm(u/.45)));
 const hud=q=>["round","x","rend","deciderIn"].includes(q),hk=hud(k)?(prev&&hud(prev.k)?1:out((u-.3)/.4)):0;
 if(k==="open"){title("GRUDGE BOWL","MASCOT SHOWDOWN",env(u,3.1,7.5,.6,.4),246,92);if(u>4){c.save();c.globalAlpha=env(u,4.1,7.5,.5,.4);text(`${nick(T[0])} vs ${nick(T[1])}. 1,000 simulated battles, one champion.`,W/2,H-66,18,{a:"center",f:TXT,w:600,sh:10});c.restore()}}
 else if(k==="introA"||k==="introB")nameplate(e.i,env(u,2.7,e.d-.05),env(u,3.1,e.d-.05));
 else if(k==="face"){for(const i of[0,1]){const v=env(u,.3,1.9);c.save();c.globalAlpha=v;text(up(D.M[i].name.replace(/^the /i,"")),i?W-60:60,H-66,28,{a:i?"right":"left",sh:12});slab(i?W-60-120:60,H-58,120,4,col[i],0);c.restore()}}
 else if(k==="tape")tape(u);
 if(hk>0){bars(e,s,t,hk);share(e,s,hk)}
 if(k==="round"){title(`ROUND ${e.r+1}`,`Battles ${fmt(e.rd.a+1)} to ${fmt(e.rd.b)}`,env(u,.35,1.85),262,86);title("FIGHT",null,env(u,1.9,2.95,.18,.25),262,96,GOLD)}
 else if(k==="deciderIn")title("THE DECIDER","All 1,000 battles counted together",env(u,.35,2.95),262,80);
 else if(k==="x")lower(e,s,t);
 else if(k==="rend"){if(e.w<0)title("ROUND EVEN",`${e.rd.w[0]} battles each`,env(u,.4,e.d),424,56);else title(`${up(nick(T[e.w]))} TAKE ROUND ${e.r+1}`.replace(/^(\S*[^S]) TAKE/,"$1 TAKES"),`${e.rd.w[e.w]} battles to ${e.rd.w[1-e.w]}`,env(u,.4,e.d),424,56,"#fff",col[e.w])}
 else if(k==="replay"){const v=env(u,.15,e.d);c.save();c.globalAlpha=v;slab(56,62,142,34,INK);slab(50,62,6,34,GOLD);text("REPLAY",74,87,23);if(t%1<.62){c.fillStyle="#ff4a4a";c.beginPath();c.arc(180,79,5,0,7);c.fill()}text(TL.draw?"The final exchange":`The deciding blow: ${e.x.fin&&e.x.fin.cat==="3"?e.x.fin.name:T[e.w][8][3][0]}`,60,H-66,18,{f:TXT,w:600,sh:10,max:800});c.restore()}
 else if(k==="winner"){if(e.draw)title("DRAW","500 battles each out of 1,000",env(u,.5,e.d),H-120,72);else title(winsW(T[e.w]),`${fmt(TL.tot[e.w])} of 1,000 battles`,env(u,1.9,e.d,.4),H-120,72,"#fff",col[e.w])}
 else if(k==="cele"){const v=env(u,.3,e.d);c.save();c.globalAlpha=v;if(!e.draw){const nm=up(D.M[e.w].name.replace(/^the /i,"The "));slab(60,H-112,Math.max(300,wid(nm,34)+50),50,INK);slab(52,H-112,7,50,col[e.w]);text(nm,84,H-75,34);slab(60,H-60,250,26,INK2);text(TL.flawless?"Champion. Won every exchange.":"Grudge Bowl champion",76,H-42,16,{f:TXT,w:600,c:GOLD,sh:8})}c.restore()}
 else if(k==="stats")stats(u,e);
 if(!o.calm)wipe(t);
 text(LINE,W/2,cine(k)?H-14:k==="stats"?H-26:hud(k)?H-12:H-14,hud(k)?10.5:11,{a:"center",f:TXT,w:500,c:"rgba(255,255,255,.66)",sh:4});
}
GB.cineHud={draw,SK};
}
