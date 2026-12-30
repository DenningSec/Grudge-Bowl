// Grudge Bowl Arcade: 11-on-11 over-the-top arcade football.
// The rules live here. Drawing is done by r3d.js (3D, WebGL) with this file's 2D canvas as the fallback and the HUD layer.
// Field units are yards. The offense always attacks to the right: x=10 is its goal line, x=110 the end zone it scores in.
{
const {T,get,nick,esc,col,state}=GB;
const $=i=>document.getElementById(i);
const W=960,H=540,VW=34,S=W/VW,VH=H/S,FW=53.3,CY=FW/2;
let rng=Math.random;const R=()=>rng(),pick=a=>a[Math.floor(R()*a.length)],cl=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;

// Team special: [effect, seconds, backfire chance]
const SPEC={bears:["push",0],packers:["leap",0],cowboys:["stun",1.3,.35],eagles:["tank",2.5],steelers:["tank",3],ravens:["slow",2.5],chiefs:["turbo",4],raiders:["leap",0,.25],broncos:["slow",3.5],"49ers":["confuse",2.5],seahawks:["stun",1.4],patriots:["slow",2.5],jets:["stun",1.2,.45],giants:["tank",2.5],browns:["turbo",4,.35],bengals:["push",0],lions:["tank",2.5],vikings:["slow",2.5,.3],bills:["push",0],
 cardinals:["turbo",4],falcons:["leap",0,.3],panthers:["confuse",2.5],texans:["push",0],colts:["turbo",4],jaguars:["leap",0],rams:["push",0],chargers:["stun",1.3,.35],dolphins:["slow",2.5],saints:["confuse",2.5],buccaneers:["stun",1.3,.25],titans:["tank",2.5],commanders:["slow",2.5]};
const FXT={push:"Shoves every nearby opponent backward",leap:"Launches your player 7 yards forward",stun:"Freezes the whole other team",tank:"Your ball carrier cannot be tackled for a few seconds",slow:"Slows the other team to half speed",turbo:"Unlimited turbo for a few seconds",confuse:"Scrambles the other team's sense of direction"};
// Routes for WR1 (top), WR2 (bottom), RB, as waypoints relative to where each player lines up
// Routes for WR1 (top), WR2 (bottom), RB, TE and the slot receiver, as waypoints relative to where each lines up
// Offense. r = routes for WR1 (left), WR2 (right), RB, TE and the slot, as waypoints from where each lines up.
// Pass plays carry a dropback (3, 5 or 7 steps) and a protection: man, half slide (halfL/halfR) or max protect.
// Run plays carry a blocking scheme and a play side (+1 right, -1 left). See line.js for what each scheme asks of the line.
const OFF=[
 {n:"Slant city",tab:"pass",d:"Quick slants. 3-step drop, RB checks the blitz",drop:3,prot:"man",prog:["WR1","SL","WR2","TE","RB"],r:[[[5,0],[13,9]],[[5,0],[13,-9]],[[2,-6],[14,-6]],[[5,0],[11,-5]],[[4,0],[12,7]]]},
 {n:"Criss-cross",tab:"pass",d:"Crossers and a flat. 5-step drop, half-slide left",drop:5,prot:"halfL",prog:["SL","WR1","WR2","TE","RB"],r:[[[6,0],[15,24]],[[8,0],[17,-24]],[[4,0],[5,-11]],[[3,0],[12,-14]],[[5,0],[10,0],[14,10]]]},
 {n:"Max protect shot",tab:"pass",d:"7 blockers, two deep shots. 7-step drop",drop:7,prot:"man",max:true,prog:["WR1","WR2","SL"],r:[[[12,0],[26,7]],[[32,-1]],[[0.3,0]],[[0.2,0]],[[11,0],[13,8]]]},
 {n:"Hail Mary",tab:"pass",d:"Everybody deep. 7-step drop. Good luck",drop:7,prot:"halfR",prog:["WR1","WR2","SL","TE","RB"],r:[[[38,2]],[[38,-2]],[[8,-4],[30,-4]],[[34,1]],[[36,-1]]]},
 {n:"Screen pass",tab:"pass",d:"Let the rush in, dump it to the RB behind 3 linemen",scheme:"screen",side:1,drop:3,prot:"man",screen:true,prog:["RB"],r:[[[10,0],[10,5]],[[18,0]],[[-.5,5],[0,9]],[[2,0],[4,4]],[[6,0],[6,-4]]]},
 {n:"HB dive",tab:"run",d:"Man blocking. Hit the A gap",run:"dive",scheme:"dive",gap:"RA",side:1,r:[[[3,0],[6,-3]],[[3,0],[6,3]],[[2,-1.8],[8,-1.8]],[[1.5,0]],[[3,0],[6,2]]]},
 {n:"Inside zone",tab:"run",d:"Zone right, doubles climb. Read the B gap",run:"izone",scheme:"izone",side:1,r:[[[3,0],[6,-3]],[[3,0],[6,3]],[[1.5,-1],[3,-.5]],[[1.5,0]],[[3,0],[6,2]]]},
 {n:"Outside zone",tab:"run",d:"Reach blocks right. Press the edge",run:"ozone",scheme:"ozone",side:1,r:[[[3,0],[6,-3]],[[3,0],[6,3]],[[1,1.5],[2.5,4]],[[1.5,0]],[[3,0],[6,2]]]},
 {n:"Power",tab:"run",d:"Down blocks, guard pulls and leads",run:"power",scheme:"power",side:1,r:[[[3,0],[6,-3]],[[3,0],[6,3]],[[2,0],[4,0]],[[1.5,0]],[[3,0],[6,2]]]},
 {n:"Counter",tab:"run",d:"Jab right, run left behind 2 pullers",run:"counter",scheme:"counter",side:-1,r:[[[3,0],[6,-3]],[[3,0],[6,3]],[[.4,1.2],[1.6,-3],[3,-6.5]],[[1.5,0]],[[3,0],[6,2]]]},
 {n:"Trap",tab:"run",d:"Let the tackle in, trap him, hit inside",run:"trap",scheme:"trap",side:1,r:[[[3,0],[6,-3]],[[3,0],[6,3]],[[2,-1.8],[5,-1.8]],[[1.5,0]],[[3,0],[6,2]]]},
 {n:"Draw",tab:"run",d:"Fake pass, late handoff up the middle",run:"draw",scheme:"draw",side:1,prot:"man",r:[[[10,0],[14,-2]],[[10,0],[14,2]],[[.3,-.5]],[[6,0]],[[8,0]]]},
 {n:"Toss sweep",tab:"run",d:"Pitch wide behind reach blocks",run:"pitch",scheme:"toss",side:1,r:[[[3,0],[7,4]],[[3,0],[7,-2]],[[0,7],[2,14],[10,16]],[[2,0],[4,3]],[[3,0],[6,3]]]},
 {n:"QB sneak",tab:"run",d:"Wedge block, QB follows the center",run:"sneak",scheme:"sneak",side:1,r:[[[3,0],[6,-3]],[[3,0],[6,3]],[[1,-2]],[[1.5,0]],[[3,0],[6,2]]]}
];
const HAND={dive:.45,izone:.45,ozone:.42,power:.52,counter:.62,trap:.42,draw:.85,pitch:.3};
const PUNT={n:"Punt",tab:"pass",d:"Boot it away. No shame. Some shame",punt:true};
// Defense. rush = who rushes; gap = a rusher's assigned gap (A, B, C or D on the left L or right R);
// stunt = twists and loops; contain = edge rushers who must keep the QB inside them.
const DEF=[
 {n:"Man press",d:"Four-man rush, everyone else shadows a receiver",rush:["R1","R2","DE1","DE2"],man:{CB1:"WR1",CB2:"WR2",S:"SL",LB3:"TE",LB2:"RB"},zone:{LB1:[6,-8],S2:[20,0]}},
 {n:"Tackle-end twist",d:"Four rush. The right tackle crashes outside, the end loops inside behind him",rush:["R1","R2","DE1","DE2"],stunt:[{id:"R2",gap:"RC",role:"crash",delay:0},{id:"DE2",gap:"RA",role:"loop",delay:.32}],zone:{LB1:[6,-9],LB2:[7,0],LB3:[6,9],CB1:[14,-18],CB2:[14,18],S:[22,0],S2:[10,-3]}},
 {n:"Overload blitz",d:"Six rush, four of them on the right side",rush:["R1","R2","DE1","DE2","LB3","S2"],gap:{LB3:"RB",S2:"RD",DE2:"RC",R2:"RA",R1:"LA",DE1:"LD"},contain:["DE1","S2"],man:{CB1:"WR1",CB2:"WR2",S:"SL",LB2:"TE",LB1:"RB"}},
 {n:"All-out blitz",d:"Six rushers. Get to the QB or get burned",rush:["R1","R2","DE1","DE2","LB2","S"],gap:{LB2:"LA",S:"LC"},man:{CB1:"WR1",CB2:"WR2",LB1:"SL",LB3:"TE",S2:"RB"}},
 {n:"Deep zone",d:"Three rushers. Nothing gets over the top",rush:["R1","R2","DE2"],zone:{DE1:[4,-14],LB1:[7,-10],LB2:[7,0],LB3:[7,10],CB1:[14,-18],CB2:[14,18],S:[22,-8],S2:[22,8]}}
];
const TXT={
 late:["No flag. There are never flags.","The refs are at lunch.","That's going on the highlight reel and his permanent record.","Somewhere, a league office sighs.","He said sorry. He did not mean it."],
 td:["Somebody call his mom, she needs to see this.","End zone dance party!","Nobody laid a finger on him. Well, a finger.","Six points and a lifetime of bragging rights. Plus the kick."],
 sack:["He's going to feel that one on Tuesday.","Quarterback, meet grass.","That pocket collapsed like a lawn chair."],
 int:["Thrown directly to the wrong jersey.","Wrong team, buddy!","He looked at the defender the whole way."],
 inc:["Nobody home.","Threw it to the fans. Generous.","That ball had no destination."],
 big:["BOOM!","LIGHTS OUT!","DEMOLISHED!","FLATTENED!"],
 brk:["Shook him like a soda can.","Broken tackle! Where are you going?","Bounced right off him."],
 fd:["Move the chains!","Thirty yards, no problem.","First down, crowd goes mild. Then wild."]
};

const STEP=1/120;let simAcc=0,QUIET=false,fpsT=0,fpsN=0,fps=60,frameMs=16,cv,ctx,g=null,raf=0,last=0,paused=false,active=false,ready=false,muted=false,ac=null,R3=false,HK=1,rec=null,replay=null,frameDt=0;
// game events feed the 3D animations, the replay recorder and the sound
function emit(type,d={}){if(QUIET)return;if(R3)GB.r3d.ev(type,d);if(rec&&g&&(g.phase==="live"||g.phase==="dead")){const o={};for(const k in d)o[k]=d[k]&&d[k].side!==undefined?g.P.indexOf(d[k]):d[k];rec.ev.push([rec.f.length,type,o])}if(GB.audio)GB.audio.ev(type,d)}
const keys={},joy={x:0,y:0,id:null,ox:0,oy:0};
let turboBtn=false,stepT=1;

// ---------- sound (tiny synth) ----------
function sfx(type){
 if(QUIET)return;
 if(GB.audio)return GB.audio.sfx(type);
 if(muted)return;
 try{
  ac=ac||new (window.AudioContext||window.webkitAudioContext)();
  const t=ac.currentTime,o=ac.createOscillator(),v=ac.createGain();o.connect(v);v.connect(ac.destination);
  const set=(f1,f2,d,wave,vol)=>{o.type=wave;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.start(t);o.stop(t+d)};
  if(type==="whistle")set(2600,2300,.35,"sine",.08);
  else if(type==="hit")set(160,40,.25,"square",.18);
  else if(type==="thud")set(110,50,.15,"triangle",.15);
  else if(type==="snap")set(500,250,.08,"square",.06);
  else if(type==="throw")set(300,900,.2,"sine",.05);
  else if(type==="catch")set(700,500,.08,"triangle",.08);
  else if(type==="special")set(120,900,.5,"sawtooth",.08);
  else if(type==="td")set(400,1200,.7,"square",.08);
  else if(type==="spin")set(800,300,.2,"sine",.05);
 }catch(e){}
}

// ---------- game state ----------
const spd=p=>{
 let s=7.3+(g.t[p.side][5]-7)*.12;
 if(p.side===1)s*=[.9,1,1.07][g.diff];
 // position speed from the (fictional) ratings in line.js: a nose tackle is slower than a corner
 if(p.a)s*=.5+.5*Math.min(1,p.a.spd/92);else if(isOL(p))s*=.85;
 if(p.eng)s*=.3;
 if(g.fx.slow[p.side]>0)s*=.5;
 if(g.hot[p.side]>0)s*=1.1;
 if(p.turbo)s*=1.42;
 return s;
};
function newGame(h,c,diff){
 g={t:[get(h),get(c)],diff,score:[0,0],q:1,clock:60,poss:0,ballOn:25,down:1,first:55,phase:"between",betT:1.2,
  P:[],ball:{st:"none"},msg:null,shake:0,parts:[],hot:[0,0],streak:[0,0],spec:[false,false],
  fx:{slow:[0,0],conf:[0,0],tank:[0,0],turbo:[0,0]},turboM:100,cam:{x:35,y:CY},lateHits:0,x0:35,ctrl:null};
 msg("KICKOFF!");tick(`${g.t[0][1]} vs ${g.t[1][1]}. You receive.`);
}
function msg(text,small,color){g.msg={text,t:0,dur:small?1.1:1.7,small,color}}
function tick(t){if(QUIET)return;$("gtick").textContent=t}
const by=id=>g.P.find(p=>p.id===id);
const isOL=p=>p.id==="C"||p.id.startsWith("OL");
const carrier=()=>g.ball.st==="held"?g.ball.h:null;
const passMode=c=>c&&c.id==="QB"&&!g.thrown&&!g.scramble&&c.x<=g.x0+.5;
function ballPos(){const b=g.ball;if(b.st==="held")return{x:b.h.x,y:b.h.y};if(b.st==="air"||b.st==="dead")return{x:b.x,y:b.y};return{x:10+g.ballOn,y:CY}}
function changePoss(on){g.poss=1-g.poss;g.ballOn=on;g.down=1;g.first=Math.min(100,on+30);g.spec=[false,false];g.streak=[0,0]}
const downStr=()=>`${["1st","2nd","3rd","4th"][g.down-1]} & ${g.first>=100?"goal":g.first-g.ballOn}`;
const spotStr=()=>g.ballOn===50?"Midfield":g.ballOn<50?`Own ${g.ballOn}`:`Opp ${100-g.ballOn}`;

function setup(op,dp){
 const o=g.poss,d=1-o,x0=10+g.ballOn;g.x0=x0;
 const mk=(side,id,x,y,num)=>{x=cl(x,.5,119.5);return{side,id,x,y,sx:x,sy:y,vx:0,vy:0,num,stun:0,inv:0,dive:0,swat:0,spin:0,spinCD:0,fly:null,blk:0,acc:0,shed:false,ri:0,turbo:false}};
 g.P=[mk(o,"QB",x0-5,CY,7),mk(o,"C",x0-1,CY,55),mk(o,"OL1",x0-1.2,CY-2.3,64),mk(o,"OL2",x0-1.2,CY+2.3,66),mk(o,"OL3",x0-1.5,CY-4.6,71),mk(o,"OL4",x0-1.5,CY+4.6,76),
  mk(o,"TE",x0-1.5,CY+7.3,85),mk(o,"WR1",x0-1,CY-18,11),mk(o,"WR2",x0-1,CY+18,88),mk(o,"SL",x0-1.5,CY-11,17),mk(o,"RB",x0-5,CY+3,22),
  mk(d,"R1",x0+1.6,CY-1.6,90),mk(d,"R2",x0+1.6,CY+1.6,97),mk(d,"DE1",x0+1.6,CY-6.5,94),mk(d,"DE2",x0+1.6,CY+6.5,99),
  mk(d,"LB1",x0+5,CY-6,52),mk(d,"LB2",x0+5,CY,54),mk(d,"LB3",x0+5,CY+6,58),mk(d,"CB1",x0+6,CY-18,24),mk(d,"CB2",x0+6,CY+18,21),mk(d,"S",x0+12,CY-6,31),mk(d,"S2",x0+12,CY+6,43)];
 ["WR1","WR2","RB","TE","SL"].forEach((id,i)=>by(id).route=op.r[i]);
 for(const p of g.P)GB.line.rate(p,g.t[p.side],p.side===1,g.diff);
 for(const p of g.P)if(p.side===d){
  if(dp.rush.includes(p.id)){p.job="rush";if(p.x-x0>6){p.x=p.sx=x0+4.2}}
  else if(dp.man&&dp.man[p.id]){p.job="man";p.mark=by(dp.man[p.id])}
  else{p.job="zone";const z=dp.zone&&dp.zone[p.id]||[p.x-x0,p.y-CY];p.zone={x:cl(x0+z[0],1,119),y:CY+z[1]}}
 }
 rec={f:[],ev:[],poss:g.poss,x0,first:g.first,ballOn:g.ballOn,P:g.P.map(p=>({id:p.id,side:p.side,num:p.num}))};
 g.ball={st:"held",h:by("QB")};g.thrown=false;g.scramble=false;g.liveT=0;g.run=op.run||null;g.handed=false;
 g.qbT=1.1+R()*1.3-g.diff*.15;g.op=op;g.dp=dp;
 GB.line.snap(g,op,dp,HL);
 g.ctrl=o===0?by("QB"):by("S");
 g.phase="pre";g.preT=o===1?1.1:99;
}
function snap(){if(g.phase!=="pre")return;g.phase="live";if(g.run==="sneak")g.scramble=true;sfx("snap");emit("snap");tick(g.poss===0?(g.run?"Run play! You take control of the running back after the handoff. Space / ACTION to spin.":"Hit Space / ACTION to throw. Push toward a receiver to pick him."):"Chase the ball. Space / ACTION to dive.")}

// ---------- play calling ----------
function showPick(){
 g.phase="select";
 const off=g.poss===0,list=off?offList():DEF;
 $("pkTitle").textContent=off?"Call your offense":"Call your defense";
 $("pkTabs").hidden=!off;for(const b of $("pkTabs").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.tab===pkTab));
 $("pkSub").textContent=`${downStr()} · ${spotStr()} · ${nick(g.t[g.poss])} ball`;
 GB.hud.picker({off,count:list.length,team:g.t[0],ballOn:g.ballOn,first:g.first,poss:g.poss,teams:g.t});
 $("pkCards").innerHTML=list.map((p,i)=>`<button class="pc" data-i="${i}"><span class="pn">${i+1}</span>${p.r?playbook(p):p.rush?playbook(p,true):GB.hud.puntArt()}<b>${esc(p.n)}</b><small>${esc(p.d)}</small></button>`).join("");
 $("pick").hidden=false;
}
// Playbook cards: offense as O's with routes and blocks, defense as X's with rush lanes, man and zone assignments
const FORM={QB:[-5,0],C:[-1,0],OL1:[-1.2,-2.3],OL2:[-1.2,2.3],OL3:[-1.5,-4.6],OL4:[-1.5,4.6],TE:[-1.5,7.3],WR1:[-1,-18],WR2:[-1,18],SL:[-1.5,-11],RB:[-5,3],
 R1:[1.6,-1.6],R2:[1.6,1.6],DE1:[1.6,-6.5],DE2:[1.6,6.5],LB1:[5,-6],LB2:[5,0],LB3:[5,6],CB1:[6,-18],CB2:[6,18],S:[12,-6],S2:[12,6]};
const OIDS=["QB","C","OL1","OL2","OL3","OL4","TE","WR1","WR2","SL","RB"],DIDS=["R1","R2","DE1","DE2","LB1","LB2","LB3","CB1","CB2","S","S2"];
const sv=([dx,dy])=>[dy,-dx*.6];
function playbook(p,def){
 const ink="#eaf0fa",red="#ff6257",blue="#79b8ff",board="#101c30";let out=""; // chalk on a dark board
 const arrow=(pts,color,w=1,dash="")=>{const a=pts[pts.length-1],b=pts[pts.length-2],dx=a[0]-b[0],dy=a[1]-b[1],m=hyp(dx,dy)||1,ux=dx/m,uy=dy/m;
  return `<polyline points="${pts.map(q=>q.map(n=>n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${dash?`stroke-dasharray="${dash}"`:""}/><path d="M${a[0]+ux*1.6},${a[1]+uy*1.6} L${a[0]-uy*1.1},${a[1]+ux*1.1} L${a[0]+uy*1.1},${a[1]-ux*1.1}Z" fill="${color}"/>`};
 const block=(from,dir)=>{const [x,y]=from,e=[x+dir[0],y+dir[1]],m=hyp(dir[0],dir[1])||1,px=-dir[1]/m*1.2,py=dir[0]/m*1.2;
  return `<line x1="${x}" y1="${y}" x2="${e[0]}" y2="${e[1]}" stroke="${ink}" stroke-width=".8"/><line x1="${e[0]+px}" y1="${e[1]+py}" x2="${e[0]-px}" y2="${e[1]-py}" stroke="${ink}" stroke-width=".9"/>`};
 const O=(id,faint)=>{const [x,y]=sv(FORM[id]);return id==="C"?`<rect x="${x-1.2}" y="${y-1.2}" width="2.4" height="2.4" fill="${board}" stroke="${faint?"#5f7190":ink}" stroke-width=".6"/>`:`<circle cx="${x}" cy="${y}" r="1.25" fill="${board}" stroke="${faint?"#5f7190":ink}" stroke-width=".6"/>`};
 const X=(id,faint)=>{const [x,y]=sv(FORM[id]),c=faint?"#80505a":red,r=1.1;return `<path d="M${x-r},${y-r}L${x+r},${y+r}M${x+r},${y-r}L${x-r},${y+r}" stroke="${c}" stroke-width=".8"/>`};
 if(!def){
  const run=p.run;
  ["WR1","WR2","RB","TE","SL"].forEach((id,i)=>{const st=FORM[id],r=p.r[i];const pts=[st,...r.map(w=>[st[0]+w[0],st[1]+w[1]])].map(sv);
   const isRun=run&&id==="RB",last=pts[pts.length-1],prev=pts[pts.length-2],dx=last[0]-prev[0],dy=last[1]-prev[1],m=hyp(dx,dy)||1;
   pts.push([last[0]+dx/m*(isRun?5:3),last[1]+dy/m*(isRun?5:3)]);
   out+=arrow(pts,isRun?red:id==="WR1"?blue:ink,isRun?1.3:.8)});
  for(const id of["C","OL1","OL2","OL3","OL4"]){const f=sv(FORM[id]);out+=block(f,run?[0,-2.2]:[0,1.6])}
  if(run==="dive"){const q=sv(FORM.QB),r=sv(FORM.RB);out+=`<line x1="${q[0]}" y1="${q[1]}" x2="${(q[0]+r[0])/2+1}" y2="${q[1]-1}" stroke="${red}" stroke-width=".7" stroke-dasharray="1 1"/>`}
  if(run==="pitch"){const q=sv(FORM.QB);out+=`<path d="M${q[0]},${q[1]} Q${q[0]+5},${q[1]+3} ${q[0]+9},${q[1]-1}" fill="none" stroke="${red}" stroke-width=".7" stroke-dasharray="1.2 1"/>`}
  if(!run){const q=sv(FORM.QB);out+=`<line x1="${q[0]}" y1="${q[1]}" x2="${q[0]}" y2="${q[1]+3}" stroke="${ink}" stroke-width=".7" stroke-dasharray="1 .8"/>`}
  out+=OIDS.map(id=>O(id)).join("");
 }else{
  out+=OIDS.map(id=>O(id,true)).join("");
  for(const id of DIDS){const f=sv(FORM[id]);
   if(p.rush.includes(id)){out+=arrow([f,sv([-3.5,FORM[id][1]*.35])],red,.9)}
   else if(p.man&&p.man[id]){const t=sv(FORM[p.man[id]]);out+=`<line x1="${f[0]}" y1="${f[1]}" x2="${t[0]}" y2="${t[1]-1.4}" stroke="${red}" stroke-width=".7" stroke-dasharray="1.4 1"/>`}
   else{const z=p.zone&&p.zone[id]||[FORM[id][0],FORM[id][1]],c=sv(z);out+=`<ellipse cx="${c[0]}" cy="${c[1]}" rx="5" ry="2.2" fill="rgba(121,184,255,.16)" stroke="${blue}" stroke-width=".5"/><line x1="${f[0]}" y1="${f[1]}" x2="${c[0]}" y2="${c[1]}" stroke="${blue}" stroke-width=".6"/>`}}
  out+=DIDS.map(id=>X(id)).join("");
 }
 return `<svg viewBox="${!def&&p.run?"-15 -13 30 19":"-27 -25 54 31"}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-27" y="-25" width="54" height="31" fill="${board}"/>${[-21,-15,-9,-3].map(y=>`<line x1="-27" y1="${y}" x2="27" y2="${y}" stroke="#22324d" stroke-width=".4"/>`).join("")}<line x1="-27" y1="0" x2="27" y2="0" stroke="#ffd21f" stroke-width=".45" stroke-dasharray="1.5 1"/>${out}</svg>`;
}
let pkTab="pass";
const offList=()=>{const l=OFF.filter(p=>p.tab===pkTab);return g.down===4&&pkTab==="pass"?[...l,PUNT]:l};
// CPU play calling: short yardage leans on the run, long yardage on the pass
function cpuOff(){const togo=g.first-g.ballOn,runW=togo<=2?.75:togo<=6?.5:.3,tab=R()<runW?"run":"pass";let l=OFF.filter(p=>p.tab===tab&&!(p.n==="QB sneak"&&togo>2)&&!(p.n==="Hail Mary"&&g.clock>8&&R()<.7));return pick(l)}
function choose(i){
 if(g.phase!=="select")return;
 const off=g.poss===0,list=off?offList():DEF;
 if(!list[i])return;
 $("pick").hidden=true;
 let op,dp;
 if(off){op=list[i];dp=pick(DEF)}
 else{dp=list[i];op=g.down===4&&g.ballOn<55&&g.first-g.ballOn>8?PUNT:cpuOff()}
 if(op.punt){
  const land=g.ballOn+42;msg("PUNT!");tick(`${nick(g.t[g.poss])} punt it away.`);
  changePoss(land>=100?20:100-land);g.clock-=5;return nextPlay();
 }
 if(!off)tick(`${nick(g.t[1])} line up. You called ${dp.n}.`);
 setup(op,dp);
}

// ---------- action buttons ----------
function inputVec(){
 let x=(keys.arrowright||keys.d?1:0)-(keys.arrowleft||keys.a?1:0),y=(keys.arrowdown||keys.s?1:0)-(keys.arrowup||keys.w?1:0);
 x+=joy.x;y+=joy.y;const m=hyp(x,y);if(m>1){x/=m;y/=m}
 if(g.fx.conf[0]>0){x=-x;y=-y}
 // turn the stick into field directions for the current camera view. Behind the offense: up = downfield (+x), right = +y
 return R3&&GB.cam?GB.cam.steer(x,y):[-y,x];
}
function bestRec(dir){
 const qb=carrier();let best=null,bs=-1e9;
 for(const p of g.P){
  if(p.side!==g.poss||p.id==="QB"||isOL(p)||p.fly)continue;
  let open=99;for(const d of g.P)if(d.side!==g.poss)open=Math.min(open,hyp(d.x-p.x,d.y-p.y));
  let sc=open+(p.x-g.x0)*.06;
  if(dir){const dx=p.x-qb.x,dy=p.y-qb.y,m=hyp(dx,dy)||1;sc=(dx/m*dir[0]+dy/m*dir[1])*10+open*.3}
  if(sc>bs){bs=sc;best={p,open}}
 }
 return best;
}
function throwTo(r,err){
 const q=carrier();
 let T=hyp(r.x-q.x,r.y-q.y)/20+.3,tx=r.x+r.vx*T,ty=r.y+r.vy*T;
 T=hyp(tx-q.x,ty-q.y)/20+.3;tx=r.x+r.vx*T+(R()-.5)*err*2;ty=cl(r.y+r.vy*T+(R()-.5)*err*2,1,FW-1);
 g.ball={st:"air",fx:q.x,fy:q.y,x:q.x,y:q.y,z:0,tx,ty,t:0,T,tg:r};g.thrown=true;sfx("throw");emit("throw",{p:q,r});
 if(g.poss===0&&!g.practice)g.ctrl=r;
}
function spin(p){if(p.spinCD>0)return;p.inv=.45;p.spin=.45;p.spinCD=1.3;sfx("spin");emit("spin",{p})}
function doAction(){
 if(!g||paused)return;
 if(g.phase==="intro")return endIntro();
 if(g.phase==="pre"&&g.poss===0)return snap();
 const p=g.ctrl;if(!p||p.fly)return;
 if(g.phase==="dead"){
  let v=null,bd=2.3;for(const q of g.P)if(q.side!==p.side&&!q.fly){const d=hyp(q.x-p.x,q.y-p.y);if(d<bd){bd=d;v=q}}
  if(v){knock(v,p);g.lateHits++}
  return;
 }
 if(g.phase!=="live"||p.stun>0)return;
 const c=carrier();
 if(c===p){
  if(passMode(p)){if(g.run)return;const [x,y]=inputVec(),r=bestRec(hyp(x,y)>.3?[x,y]:null);if(r)throwTo(r.p,.4)}
  else spin(p);
  return;
 }
 if(p.side!==g.poss){
  if(g.ball.st==="air"){p.swat=.5;return}
  if(p.dive>0)return;
  let [dx,dy]=inputVec();if(hyp(dx,dy)<.3&&c){dx=c.x-p.x;dy=c.y-p.y}
  const m=hyp(dx,dy)||1;p.vx=dx/m*13;p.vy=dy/m*13;p.dive=.35;
 }
}
function doSwitch(){
 if(!g||g.poss===0||!g.P.length)return;
 const b=ballPos();let best=null,bd=1e9;
 for(const p of g.P)if(p.side===0&&!p.fly){const d=hyp(p.x-b.x,p.y-b.y);if(d<bd){bd=d;best=p}}
 if(best)g.ctrl=best;
}
function special(s){
 if(!g||g.phase!=="live"||g.spec[s]||paused)return;
 g.spec[s]=true;
 const t=g.t[s],sp=SPEC[t[0]]||["slow",2.5],o=1-s,name=t[8][3][0];
 if(sp[2]&&R()<sp[2]){
  {const b=ballPos();emit("special",{side:s,type:"backfire",dur:1.1,backfire:true,x:b.x,y:b.y,col:t[3]})}
  msg("BACKFIRE!");tick(`${nick(t)} tried the ${name}. It backfired. Classic.`);
  for(const p of g.P)if(p.side===s&&!p.fly)p.stun=1.1;g.shake=6;sfx("thud");return;
 }
 msg(name.toUpperCase(),false,t[3]==="#ffffff"?"#fff":t[3]);tick(`${nick(t)} unleash the ${name}!`);sfx("special");g.shake=8;
 const [ty,dur]=sp,b=ballPos();emit("special",{side:s,type:ty,dur,x:b.x,y:b.y,col:t[3]=="#000000"?"#ffd400":t[3]});
 if(ty==="slow")g.fx.slow[o]=dur;
 if(ty==="tank")g.fx.tank[s]=dur;
 if(ty==="turbo")g.fx.turbo[s]=dur;
 if(ty==="confuse")g.fx.conf[o]=dur;
 if(ty==="stun")for(const p of g.P)if(p.side===o&&!p.fly)p.stun=dur;
 if(ty==="push")for(const p of g.P)if(p.side===o&&!p.fly){const dx=p.x-b.x,dy=p.y-b.y,d=hyp(dx,dy)||1;if(d<14){p.vx=dx/d*14;p.vy=dy/d*14;p.stun=.7;p.dive=0}}
 if(ty==="leap"){
  const c=carrier();
  if(c&&c.side===s){c.x+=7;c.inv=.8}
  else{let me=s===0?g.ctrl:null;if(!me){let bd=1e9;for(const p of g.P)if(p.side===s){const d=hyp(p.x-b.x,p.y-b.y);if(d<bd){bd=d;me=p}}}
   if(me){me.x+=(b.x-me.x)*.7;me.y+=(b.y-me.y)*.7}}
 }
}
function knock(v,h){
 v.fly={z:.1,vz:8+R()*3,rot:0,vr:(R()<.5?-1:1)*14};
 const dx=v.x-h.x,dy=v.y-h.y,d=hyp(dx,dy)||1;v.vx=dx/d*9;v.vy=dy/d*9;
 g.shake=12;sfx("hit");burst(v.x,v.y,["#fff","#ffd400"],14);msg("LATE HIT!");emit("late",{v,h});emit("bighit",{x:v.x,y:v.y});tick(pick(TXT.late));
}
function burst(x,y,cols,n){for(let i=0;i<n;i++){const a=R()*6.28,s=2+R()*6;g.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.6+R()*.4,max:1,col:pick(cols),sz:.25+R()*.25})}}

// ---------- opening: a stadium tour with the matchup titles, skipped with Space or a tap ----------
const calm=()=>GB.cfg.get("reduced")||GB.cfg.get("camera")==="stable";
function beginIntro(){if(!R3||!GB.cam||calm()||!GB.cfg.get("intro"))return;g.phase="intro";g.introT=0;g.msg=null}
function endIntro(){if(!g||g.phase!=="intro")return;g.phase="between";g.betT=1.2;msg("KICKOFF!");GB.hud.wipe()}

// ---------- whistle and results ----------
function whistle(kind,x){
 if(g.phase!=="live")return;
 g.phase="dead";g.deadT=g.deadDur=kind==="td"&&!QUIET&&!g.practice&&R3&&!calm()?4.3:1.8;g.res={kind,x};sfx("whistle");emit("whistle",{kind});
 if(g.L){const S=g.L.stats;S.result=kind;S.endT=g.L.t;if(kind==="sack")S.sackT=g.L.t;S.yards=Math.round(((kind==="inc"?g.x0:x)-g.x0)*10)/10}
 GB.line.clear(g);
 const c=carrier();
 if(c&&c.side===0&&R()<[.2,.35,.5][g.diff]){
  let best=null,bd=7;for(const p of g.P)if(p.side===1&&!p.fly){const d=hyp(p.x-c.x,p.y-c.y);if(d<bd&&d>.3){bd=d;best=p}}
  if(best)best.late=c;
 }
}
function apply(){
 const r=g.res,o=g.poss;
 g.clock-=5;g.autoReplay=r.kind==="td"||r.kind==="int";
 if(g.hot[o]>0)g.hot[o]--;
 if(r.kind==="td"){g.score[o]+=7;g.hot[1-o]=0;if(g.q===5)return end();changePoss(25)}
 else if(r.kind==="int"){g.streak[o]=0;changePoss(cl(Math.round(100-(r.x-10)),1,99))}
 else{
  let on=r.kind==="inc"?g.ballOn:Math.round(r.x-10);
  if(on<=0){g.score[1-o]+=2;msg("SAFETY!");if(g.q===5)return end();changePoss(25)}
  else{
   on=Math.min(99,on);g.ballOn=on;
   if(on>=g.first){g.down=1;g.first=Math.min(100,on+30);msg("FIRST DOWN!",true);tick(pick(TXT.fd));emit("first",{side:o})}
   else if(++g.down>4){msg("TURNOVER ON DOWNS");tick("Should have punted. Or prayed.");changePoss(100-on)}
  }
 }
 nextPlay();
}
function nextPlay(){
 if(g.clock<=0){
  if(g.q>=5)return end();
  g.q++;g.clock=60;
  if(g.q===5){if(g.score[0]!==g.score[1])return end();msg("OVERTIME!");tick("Next score wins. If time runs out, everybody loses.")}
  else msg(g.q===3?"HALFTIME":`END OF Q${g.q-1}`,true);
 }
 g.P.forEach(p=>p.late=null);
 g.phase="between";g.betT=1.1;
}
function end(){
 g.phase="over";
 const [a,b]=g.score,w=a>b?0:b>a?1:-1;
 $("goTitle").textContent=w===0?`${nick(g.t[0]).toUpperCase()} WIN!`:w===1?`${nick(g.t[1]).toUpperCase()} WIN.`:"TIE GAME";
 $("goScore").textContent=`${nick(g.t[0])} ${a}, ${nick(g.t[1])} ${b}`;
 $("goNote").textContent=(w===0?"Bragging rights secured for a full calendar year.":w===1?"The group chat is going to be brutal.":"Nobody wins. Everybody's mad.")+` Late hits thrown: ${g.lateHits}.`;
 GB.hud.final(g);$("gover").hidden=false;
}

// ---------- AI ----------
function steer(p,tx,ty,s,dt){const dx=tx-p.x,dy=ty-p.y,d=hyp(dx,dy);let vx=0,vy=0;if(d>.15){const k=Math.min(s,d*6)/d;vx=dx*k;vy=dy*k}accel(p,vx,vy,dt)}
function accel(p,vx,vy,dt){const a=Math.min(1,dt*(p.a?3.5+p.a.acc/100*6.5:9));p.vx+=(vx-p.vx)*a;p.vy+=(vy-p.vy)*a}
function pursue(p,q,s,dt){const T=hyp(q.x-p.x,q.y-p.y)/(s+.1)*.5;steer(p,q.x+q.vx*T,q.y+q.vy*T,s,dt)}
const HL={spd:p=>spd(p),steer,accel,carrier:()=>carrier(),passMode:c=>passMode(c),emit,input:()=>inputVec()};
GB.rnd=R;
function ai(p,dt){
 const o=g.poss,c=carrier(),air=g.ball.st==="air";
 if(g.fx.conf[p.side]>0){p.wd=(p.wd??R()*6.28)+(R()-.5)*dt*8;return accel(p,Math.cos(p.wd)*3,Math.sin(p.wd)*3,dt)}
 p.turbo=!!c&&c.side!==p.side&&!passMode(c)&&hyp(c.x-p.x,c.y-p.y)<6;
 if(p.side===o&&p===c){if(passMode(p))return qbAI(p,dt);return runAI(p,dt)}
 // linemen, protectors and pass rushers: assignments and engagements live in line.js
 if(GB.line.think(g,p,dt,HL))return;
 if(p.side===o){
  const s=spd(p);
  if(air&&g.ball.tg===p)return steer(p,g.ball.tx,g.ball.ty,s*1.05,dt);
  const qbHas=passMode(c);
  if(!qbHas&&!air){
   // downfield blocking once the ball is run or caught: take the defender closest to the ball carrier
   const ref=c||p;let best=null,bd=1e9;
   for(const d of g.P)if(d.side!==o&&!d.fly&&!(d.eng&&d.eng.h)){const dd=hyp(d.x-ref.x,d.y-ref.y)+hyp(d.x-p.x,d.y-p.y)*.5;if(dd<bd){bd=dd;best=d}}
   if(best){if(hyp(best.x-p.x,best.y-p.y)<GB.line.CD+.15&&p!==c){GB.line.engage(g,p,best,"run",HL);return}steer(p,best.x-.6,best.y,s,dt)}
   return;
  }
  if(air)return accel(p,p.vx*.9,p.vy*.9,dt);
  const r=p.route||[];
  if(p.ri<r.length){const w=r[p.ri],tx=p.sx+w[0],ty=p.sy+w[1];if(hyp(tx-p.x,ty-p.y)<.8)p.ri++;return steer(p,tx,ty,s,dt)}
  const a=r[r.length-1]||[1,0],b=r[r.length-2]||[0,0];let dx=a[0]-b[0],dy=a[1]-b[1];const m=hyp(dx,dy)||1;
  if(p.y<3&&dy<0||p.y>FW-3&&dy>0)dy=0;
  return accel(p,dx/m*s*.85,dy/m*s*.85,dt);
 }
 const s=spd(p);
 // linebackers and the secondary need a beat to read run or pass
 const read=p.job!=="rush"&&c&&!passMode(c)&&g.liveT<(p.a?.55-(p.a.awr-60)/100:.3);
 if(c&&!passMode(c)&&!read)return pursue(p,c,s,dt);
 // defenders break on the ball after a short reaction time
 if(air&&!g.ball.pitch&&g.ball.t>.22&&hyp(g.ball.tx-p.x,g.ball.ty-p.y)<9)return steer(p,g.ball.tx,g.ball.ty,s*.96,dt);
 if(p.job==="rush"&&c)return pursue(p,c,s*.85,dt);
 // man coverage: shadow the receiver, but don't follow a back into the backfield before he's a threat
 if(p.job==="man"&&p.mark){const m=p.mark,tx=m.x+m.vx*.35+1.2;return steer(p,m.x<g.x0?Math.max(tx,g.x0+2.5):tx,m.y+m.vy*.35,s*.97,dt)}
 const z=p.zone||{x:p.sx,y:p.sy};let tgt=null,bd=9;
 for(const q of g.P)if(q.side===o&&q.id!=="QB"&&!isOL(q)){const d=hyp(q.x-z.x,q.y-z.y);if(d<bd){bd=d;tgt=q}}
 if(tgt)return steer(p,tgt.x+1,tgt.y,s*.97,dt);
 steer(p,z.x,z.y,s,dt);
}
// CPU quarterback: drop to the play's depth, read receivers in order, feel pressure, step up, escape or throw it away
// how open a receiver will be when the ball arrives: both he and the defenders keep moving for the flight time
const openness=r=>{const q=carrier()||r,T=Math.min(1.6,hyp(r.x-q.x,r.y-q.y)/20+.3);let o=99;for(const d of g.P)if(d.side!==r.side&&!d.fly&&!d.eng){o=Math.min(o,hyp(d.x+d.vx*T*.85-(r.x+r.vx*T),d.y+d.vy*T*.85-(r.y+r.vy*T)))}return o};
function qbAI(p,dt){
 const op=g.op||{},drop=op.drop||5,depth=drop===3?6.2:drop===7?8.6:7.4,t=g.liveT;
 let thr=null,td=99;for(const d of g.P)if(d.side!==p.side&&!d.fly&&!d.eng){const dd=hyp(d.x-p.x,d.y-p.y);if(dd<td){td=dd;thr=d}}
 let tx=g.x0-depth,ty=p.sy;
 if(g.L&&g.L.scheme==="screen"&&t>.5)tx=g.x0-depth-1.5;
 if(thr&&td<4.2&&t>.4){
  // pressure off the edge: climb the pocket; pressure up the middle: slide away from it
  const edge=Math.abs(thr.y-p.y)>Math.abs(thr.x-p.x)*.8;
  if(edge){tx=Math.min(g.x0-3.6,p.x+1.8);ty=p.y+(CY-p.y)*.4}else{ty=p.y+(thr.y<p.y?2.6:-2.6);tx=p.x-.4}
 }
 steer(p,tx,ty,spd(p)*(td<4.2?.95:.75),dt);
 if(g.practice&&g.practice.hold)return;
 const L=g.L,first=drop===3?.7:drop===7?1.75:1.2;
 if(op.screen){const rb=by("RB");if(t>1.0&&rb)return throwTo(rb,.4);return}
 if(t<first&&td>1.6)return;
 const list=(op.prog||["WR1","SL","WR2","TE","RB"]).map(by).filter(r=>r&&!r.fly&&!(r.asg&&r.asg.type!=="route")&&!r.eng);
 const press=td<2.4,moving=hyp(p.vx,p.vy)>3,err=(2-g.diff)*.4+.4+(press?.8:0)+(moving?.4:0);
 const k=Math.min(list.length-1,Math.floor(Math.max(0,t-first)/.5)),cur=list[k];
 if(cur&&openness(cur)>2.4)return throwTo(cur,err);
 // hot: a rusher nobody picked up means the ball comes out now, to whoever is open
 const hot=L&&L.stats.hot&&L.stats.unblocked>0;
 let best=null,bo=0;for(const r of list){const o=openness(r);if(o>bo){bo=o;best=r}}
 if(hot&&best&&bo>2.1)return throwTo(best,err);
 if(hot&&t>first+.4&&td<3)return throwAway(p);
 if(press){
  if(best&&bo>2.2)return throwTo(best,err);
  if(Math.abs(p.y-CY)>4.5||td<1.3)return throwAway(p);
  if(td<1.8&&!g.scramble&&R()<dt*2){g.scramble=true;return}
  return;
 }
 if(t>first+list.length*.5+.5){if(best&&bo>2.1)return throwTo(best,err);if(t>4.2)return throwAway(p);if(t>3.4&&!g.scramble&&R()<dt)g.scramble=true}
}
function throwAway(q){
 const left=q.y<CY,r=g.P.filter(x=>x.side===q.side&&x!==q&&!isOL(x)).sort((a,b)=>(left?a.y-b.y:b.y-a.y))[0]||q;
 const tx=g.x0+6,ty=left?-2.5:FW+2.5,T=hyp(tx-q.x,ty-q.y)/20+.3;
 g.ball={st:"air",fx:q.x,fy:q.y,x:q.x,y:q.y,z:0,tx,ty,t:0,T,tg:r,away:true};g.thrown=true;sfx("throw");emit("throw",{p:q,r});tick("Thrown away. Live to fight another down.");
 if(g.L)g.L.stats.away=true;
}
function runAI(p,dt){
 const L=g.L;
 // behind the line: follow the scheme's lane, read it, bounce or cut back if a free defender fills it, stay behind a pulling lead blocker
 if(L&&L.hole&&p.x<g.x0+1.5&&p.side===g.poss){
  const free=g.P.filter(d=>d.side!==p.side&&!d.eng&&!d.fly);
  const open=h=>{let o=99;for(const d of free)o=Math.min(o,hyp(d.x-h.x-1,d.y-h.y));return o};
  let h=L.hole;const oh=open(h);
  if(oh<1.6){let best=h,bs=oh;for(const k in L.G){const c={x:g.x0,y:L.G[k]},sc=open(c)-Math.abs(c.y-p.y)*.12;if(sc>bs+.6){bs=sc;best=c}}if(best!==h){L.hole=best;h=best;L.stats.cut=(L.stats.cut||0)+1}}
  let tx=h.x+2.5,ty=h.y;
  const lead=L.pulls.find(q=>!q.fly&&q.x>p.x&&hyp(q.x-p.x,q.y-p.y)<5);if(lead&&!lead.eng){ty=lead.y+(h.y-lead.y)*.3}
  p.turbo=open(h)<3;
  return steer(p,tx,ty,spd(p),dt);
 }
 let vx=1,vy=0,close=99;
 for(const d of g.P){if(d.side===p.side||d.fly||d.stun>0||d.eng)continue;const dx=p.x-d.x,dy=p.y-d.y,dd=hyp(dx,dy)||.1;close=Math.min(close,dd);if(dd<7&&dx<2){const w=(7-dd)/7;vy+=dy/dd*w*1.8;vx+=dx/dd*w*.5}}
 if(p.y<4)vy+=(4-p.y)*.4;if(p.y>FW-4)vy-=(p.y-FW+4)*.4;
 if(vx<.3)vx=.3;
 const m=hyp(vx,vy);p.turbo=close<5;
 if(close<1.8&&p.spinCD<=0){if(R()<.35)spin(p);else p.spinCD=.8}
 const s=spd(p);accel(p,vx/m*s,vy/m*s,dt);
}

// ---------- main update ----------
function update(dt){
 if(g.msg){g.msg.t+=dt;if(g.msg.t>g.msg.dur)g.msg=null}
 g.shake=Math.max(0,g.shake-dt*30);
 for(const q of g.parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.95;q.vy*=.95;q.life-=dt}
 g.parts=g.parts.filter(q=>q.life>0);
 if(g.phase==="intro"){g.introT+=dt;if(g.introT>=GB.cam.INTRO)endIntro();return}
 const b=ballPos();
 const cx=cl(b.x-(g.phase==="live"?1:3),0,112),cy=cl(b.y,17,FW-17);
 const k=Math.min(1,dt*4);g.cam.x+=(cx-g.cam.x)*k;g.cam.y+=(cy-g.cam.y)*k;
 if(g.phase==="between"&&g.practice){practiceNext();return}
 if(g.phase==="between"){if(g.autoReplay){g.autoReplay=false;if(GB.cfg.get("replays")&&startReplay())return}g.betT-=dt;if(g.betT<=0)showPick();return}
 if(g.phase==="select"||g.phase==="over")return;
 if(g.phase==="pre"){g.preT-=dt;if(g.preT<=0)snap();return}
 const live=g.phase==="live";
 if(live&&g.run&&g.run!=="sneak"&&!g.handed&&g.ball.st==="held"&&g.ball.h.id==="QB"&&g.liveT>(HAND[g.run]||.45)){
  const rb=by("RB"),qb=g.ball.h;g.handed=true;g.thrown=true;
  if(g.run!=="pitch"){g.ball={st:"held",h:rb};msg("HANDOFF",true,"#ffffff");sfx("catch");emit("handoff",{p:qb,to:rb});if(g.poss===0&&!g.practice)g.ctrl=rb}
  else{const T=.32,tx=rb.x+rb.vx*T,ty=rb.y+rb.vy*T;g.ball={st:"air",fx:qb.x,fy:qb.y,x:qb.x,y:qb.y,z:0,tx,ty,t:0,T,tg:rb,pitch:true};sfx("throw");emit("pitch",{p:qb,to:rb});msg("PITCH!",true,"#ffffff");if(g.poss===0&&!g.practice)g.ctrl=rb}
 }
 if(live){g.liveT+=dt;g.clock-=dt;for(const key in g.fx)for(const i of[0,1])g.fx[key][i]=Math.max(0,g.fx[key][i]-dt)}
 const turboHeld=keys.shift||keys.k||turboBtn;
 for(const p of g.P){
  for(const f of["stun","inv","swat","spin","spinCD","blk"])p[f]=Math.max(0,p[f]-dt);
  if(p.eng&&live&&!p.fly)continue; // engaged pairs are moved together by line.js
  if(p.fly){
   p.fly.vz-=28*dt;p.fly.z+=p.fly.vz*dt;p.fly.rot+=p.fly.vr*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.98;p.vy*=.98;
   if(p.fly.z<=0){p.fly=null;p.stun=.7;p.vx*=.3;p.vy*=.3}
   continue;
  }
  if(p.dive>0){p.dive-=dt;if(p.dive<=0&&live)p.stun=.6}
  else if(p.stun>0){const f=1-Math.min(1,dt*4);p.vx*=f;p.vy*=f}
  else if(!live){
   if(p===g.ctrl){const [x,y]=inputVec(),s=spd(p);accel(p,x*s,y*s,dt)}
   else if(p.late&&!p.late.fly){const v=p.late;p.turbo=true;steer(p,v.x,v.y,spd(p)*1.1,dt);if(hyp(v.x-p.x,v.y-p.y)<1.1){knock(v,p);p.late=null}}
   else accel(p,0,0,dt*.5);
  }
  else if(p===g.ctrl){
   const [x,y]=inputVec();
   p.turbo=turboHeld&&(g.turboM>1||g.fx.turbo[0]>0||g.hot[0]>0);
   const s=spd(p);
   if(g.ball.st==="air"&&g.ball.tg===p&&hyp(x,y)<.2)steer(p,g.ball.tx,g.ball.ty,s,dt);
   else accel(p,x*s,y*s,dt);
   if(p.turbo&&!g.fx.turbo[0]&&!g.hot[0])g.turboM=Math.max(0,g.turboM-40*dt);
  }
  else ai(p,dt);
  if(p.side===1&&g.fx.turbo[1]>0)p.turbo=true;
  p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(p!==carrier()){p.x=cl(p.x,0,120);p.y=cl(p.y,-2,FW+2)}
 }
 const me=g.ctrl;if(!(me&&me.turbo&&turboHeld))g.turboM=Math.min(100,g.turboM+18*dt);
 // block engagements (line.js), then keep bodies from overlapping. Heavier players move less.
 if(live)GB.line.step(g,dt,HL);
 const c=carrier(),BD=GB.line.BODY*2;
 for(let i=0;i<g.P.length;i++)for(let j=i+1;j<g.P.length;j++){
  const a=g.P[i],e=g.P[j];if(a.fly||e.fly||GB.line.paired(a,e))continue;
  const dx=e.x-a.x,dy=e.y-a.y,d=hyp(dx,dy);if(d>=BD||d===0)continue;
  if(a.side!==e.side&&(a===c||e===c))continue;
  const wa=a.eng?1e4:(a.a?a.a.wt:220),we=e.eng?1e4:(e.a?e.a.wt:220),ka=we/(wa+we),ke=wa/(wa+we);
  const pu=(BD-d);if(!(a.eng&&e.eng)){a.x-=dx/d*pu*ka;a.y-=dy/d*pu*ka;e.x+=dx/d*pu*ke;e.y+=dy/d*pu*ke}
 }
 // ball in the air
 if(g.ball.st==="air"){
  const bl=g.ball;bl.t+=dt;const f=Math.min(1,bl.t/bl.T);
  bl.x=bl.fx+(bl.tx-bl.fx)*f;bl.y=bl.fy+(bl.ty-bl.fy)*f;bl.z=4*Math.min(7,hyp(bl.tx-bl.fx,bl.ty-bl.fy)*.18+1)*f*(1-f);
  if(f>=1&&live)resolvePass();
 }
 if(!live){g.deadT-=dt;if(g.deadT<=0){if(g.practice)practiceNext();else apply()}return}
 // ball carrier checks
 const cr=carrier();
 if(cr){
  if(g.hot[cr.side]>0)g.parts.push({x:cr.x-.6,y:cr.y+(R()-.5)*.6,vx:-2-R()*2,vy:(R()-.5),life:.35,max:.35,col:pick(["#ff7a00","#ffd400","#ff3b1f"]),sz:.35});
  if(cr.x>=110){msg("TOUCHDOWN!",false,"#ffd400");tick(pick(TXT.td));sfx("td");emit("td",{p:cr});burst(cr.x,cr.y,["#ffd400","#fff",col(g.t[cr.side]),g.t[cr.side][3]],40);return whistle("td",cr.x)}
  if(cr.y<0||cr.y>FW){msg("OUT OF BOUNDS",true);return whistle("out",cr.x)}
  for(const d of g.P){
   if(d.side===cr.side||d.fly||d.stun>0||cr.inv>0||d.eng)continue;
   if(hyp(d.x-cr.x,d.y-cr.y)>(d.dive>0?1.5:1.05))continue;
   let br=.1+(g.t[cr.side][4]-g.t[d.side][4])*.03+(cr.turbo?.06:0)-(d.dive>0?.06:0)+(g.hot[cr.side]?.1:0)+(cr.side===1?(g.diff-1)*.04:0);
   if(g.fx.tank[cr.side]>0)br=1;
   if(R()<br){d.stun=.9;cr.inv=.5;emit("broke",{c:cr,d});msg("BROKE THE TACKLE!",true);tick(pick(TXT.brk));burst(cr.x,cr.y,["#fff"],8);sfx("thud");continue}
   const sack=cr.id==="QB"&&!g.thrown&&cr.x<g.x0&&g.run!=="sneak",big=d.dive>0||d.turbo,x=cr.x;
   emit("tackle",{c:cr,d,big,sack});if(big)emit("bighit",{x:cr.x,y:cr.y});
   if(big){cr.fly={z:.1,vz:6,rot:0,vr:10};cr.vx=d.vx*.6;cr.vy=d.vy*.6;g.shake=9;sfx("hit");burst(cr.x,cr.y,["#fff","#ffd400"],12)}else sfx("thud");
   if(sack){msg("SACKED!");tick(pick(TXT.sack));g.streak[cr.side]=0}
   else if(big){msg(pick(TXT.big),true)}
   return whistle(sack?"sack":"tackle",x);
  }
 }
 if(!g.spec[1]&&!g.practice&&g.liveT>.8&&R()<dt*.08)special(1);
}
function resolvePass(){
 const b=g.ball,o=g.poss;let rec=null,rd=1.9,def=null,dd=1.7;
 if(b.pitch){const rb=b.tg;if(R()<.04||rb.fly){g.ball={st:"dead",x:b.tx,y:b.ty};msg("FUMBLE!",true);tick("The pitch hits the turf. Ball is dead.");emit("inc",{p:rb});return whistle("inc")}g.ball={st:"held",h:rb};sfx("catch");emit("catch",{p:rb});return}
 for(const p of g.P){
  if(p.fly||p.stun>0)continue;const d=hyp(p.x-b.tx,p.y-b.ty);
  if(p.side===o&&p.id!=="QB"&&!isOL(p)&&d<rd){rd=d;rec=p}
  if(p.side!==o){const e=d-(p.swat>0?.9:0);if(e<dd){dd=e;def=p}}
 }
 g.ball={st:"dead",x:b.tx,y:b.ty};
 if(def&&(!rec||dd<rd+.3)){
  g.streak[o]=0;
  if(R()<(def.swat>0?.45:.28)){msg("PICKED OFF!");tick(pick(TXT.int));g.ball={st:"held",h:def};emit("int",{p:def});return whistle("int",def.x)}
  emit("swat",{p:def});if(b.tg)emit("inc",{p:b.tg});msg("SWATTED!",true);tick("Get that weak stuff out of here!");return whistle("inc");
 }
 if(rec&&R()>.07){
  g.ball={st:"held",h:rec};g.streak[o]++;sfx("catch");emit("catch",{p:rec});
  if(g.streak[o]>=3&&!g.hot[o]){g.hot[o]=4;msg("RED HOT!",false,"#ff7a00");tick(`${nick(g.t[o])} are red hot. Unlimited turbo, extra speed.`)}
  if(o===0&&!g.practice)g.ctrl=rec;else if(!g.practice)doSwitch();
  return;
 }
 g.streak[o]=0;msg("INCOMPLETE",true);tick(pick(TXT.inc));emit("inc",{p:b.tg});whistle("inc");
}

// ---------- developer practice scenarios: repeatable line-play situations with metrics ----------
const mulberry=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const SCN=[
 {id:"clean",n:"Clean pocket vs four-man rush",op:"Criss-cross",dp:"Man press",hold:true,note:"QB holds the ball so the clock measures protection"},
 {id:"interior",n:"Interior pressure (bull-rushing tackles)",op:"Criss-cross",dp:{n:"Interior bull rush",rush:["R1","R2","DE1","DE2"],moves:{R1:"bull",R2:"bull"},man:{CB1:"WR1",CB2:"WR2",S:"SL",LB3:"TE",LB2:"RB"},zone:{LB1:[6,-8],S2:[20,0]}},hold:true},
 {id:"edge",n:"Outside edge rush (wide ends, speed rush)",op:"Criss-cross",dp:{n:"Wide-nine speed rush",rush:["R1","R2","DE1","DE2"],moves:{DE1:"speed",DE2:"speed"},man:{CB1:"WR1",CB2:"WR2",S:"SL",LB3:"TE",LB2:"RB"},zone:{LB1:[6,-8],S2:[20,0]}},place:{DE1:[1.6,-9.5],DE2:[1.6,10.5]},hold:true},
 {id:"blitz6",n:"Six-man blitz",op:"Slant city",dp:"All-out blitz",hold:true,note:"QB holds the ball to show how fast unblocked blitzers arrive"},
 {id:"pickup",n:"Running back blitz pickup",op:"Criss-cross",dp:{n:"Sam linebacker blitz",rush:["R1","R2","DE1","DE2","LB3"],gap:{LB3:"RB"},man:{CB1:"WR1",CB2:"WR2",S:"SL",LB1:"TE",LB2:"RB"},zone:{S2:[20,0]}},hold:true,note:"The line half-slides left, so the back owns the linebacker blitzing on the right"},
 {id:"double",n:"Offensive double-team block",op:"Criss-cross",dp:"Deep zone",hold:true,note:"Three rushers against five linemen: the spare linemen double team"},
 {id:"izone",n:"Inside-zone run",op:"Inside zone",dp:"Man press"},
 {id:"ozone",n:"Outside-zone run",op:"Outside zone",dp:"Man press"},
 {id:"screen",n:"Screen pass vs blitz",op:"Screen pass",dp:"All-out blitz"},
 {id:"goal",n:"Goal-line defense vs HB dive",op:"HB dive",on:97,dp:{n:"Goal-line crash",rush:["R1","R2","DE1","DE2","LB1","LB2","LB3"],gap:{LB1:"LB",LB2:"RA",LB3:"RB"},man:{CB1:"WR1",CB2:"WR2",S:"SL",S2:"TE"}}}
];
function scnSetup(sc){
 const op=typeof sc.op==="string"?OFF.find(p=>p.n===sc.op):sc.op,dp=typeof sc.dp==="string"?DEF.find(p=>p.n===sc.dp):sc.dp;
 g.poss=0;g.ballOn=sc.on||35;g.down=1;g.first=Math.min(100,g.ballOn+10);g.clock=60;g.spec=[true,true];g.hot=[0,0];g.streak=[0,0];g.res=null;g.ball={st:"none"};
 for(const k in g.fx)g.fx[k]=[0,0];
 setup(op,dp);
 if(sc.place)for(const id in sc.place){const p=g.P.find(q=>q.side===1&&q.id===id);if(p){p.x=p.sx=g.x0+sc.place[id][0];p.y=p.sy=CY+sc.place[id][1]}}
 if(sc.place)GB.line.snap(g,op,dp,HL);
 if(dp.moves)for(const id in dp.moves){const p=g.P.find(q=>q.side===1&&q.id===id);if(p&&p.rush)p.rush.force=dp.moves[id]}
 g.ctrl=null;g.practice={sc,hold:!!sc.hold,watch:g.practice&&g.practice.watch};
}
function practiceRun(id,reps=100,seed=12345){
 const sc=SCN.find(s=>s.id===id);if(!sc)return null;
 const save={g,rng,rec},h=$("gH").value,c=$("gC").value,out=[];
 QUIET=true;rng=mulberry(seed);
 try{
  for(let i=0;i<reps;i++){
   newGame(h,c,state.diff??1);g.practice={};scnSetup(sc);snap();
   let t=0;const dt=1/120;while(g.phase==="live"&&t<(sc.hold?5:8)){update(dt);t+=dt}
   const S={...g.L.stats};if(g.phase==="live"){S.result="timeout";S.endT=t}
   out.push(S);
  }
 }finally{QUIET=false;g=save.g;rng=save.rng;rec=save.rec}
 const n=out.length,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,med=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)]};
 const pr=out.filter(s=>s.pressT!=null).map(s=>s.pressT),thr=out.filter(s=>s.throwT!=null).map(s=>s.throwT);
 const held=out.reduce((a,s)=>a+(s.held||0),0),sheds=out.reduce((a,s)=>a+(s.sheds||0),0);
 const runs=!sc.hold&&OFF.find(p=>p.n===(typeof sc.op==="string"?sc.op:""))?.tab==="run";
 const yds=out.filter(s=>s.yards!=null&&s.result!=="int").map(s=>s.yards);
 return{id,name:sc.n,reps:n,seed,sacks:out.filter(s=>s.result==="sack").length,pressures:pr.length,pressRate:pr.length/n,medPress:med(pr),meanPress:mean(pr),
  noPressure4s:out.filter(s=>s.pressT==null||s.pressT>4).length/n,meanThrow:mean(thr),sheds:sheds/n,repsHeld:held/n,blockWin:held+sheds?held/(held+sheds):null,
  unblocked:out.filter(s=>s.unblocked>0).length/n,doubles:out.filter(s=>s.dbl>0).length/n,pickups:out.filter(s=>s.pickup>0).length/n,yards:mean(yds),medYards:med(yds),tds:out.filter(s=>s.result==="td").length,
  ints:out.filter(s=>s.result==="int").length,comps:out.filter(s=>s.result==="tackle"&&!runs).length,cutbacks:out.filter(s=>s.cut).length/n,timeouts:out.filter(s=>s.result==="timeout").length,runs};
}
function practiceTrace(id,seed=1,T=3){
 const sc=SCN.find(s=>s.id===id),save={g,rng,rec},fr=[];QUIET=true;rng=mulberry(seed);
 try{newGame($("gH").value,$("gC").value,1);g.practice={};scnSetup(sc);snap();let t=0,k=0;const dt=1/120;
  while(g.phase==="live"&&t<T){update(dt);t+=dt;if(++k%24===0)fr.push({t:+t.toFixed(2),P:g.P.map(p=>`${p.pos||p.id}${p.side}:${p.x.toFixed(1)},${p.y.toFixed(1)}${p.eng?"*"+p.eng.kind[0]+(p.eng.st||"")+(p.eng.move?"/"+p.eng.move:"")+(p.eng.h?"/dbl":""):""}${p.asg?"["+p.asg.type+(p.asg.tgt?">"+(p.asg.tgt.pos||p.asg.tgt.id):"")+"]":""}${p.free?"!":""}`).join(" "),c:g.ball.st+(g.ball.h?g.ball.h.id:"")+" pm="+passMode(carrier())+" th="+g.thrown+" sc="+g.scramble+" x0="+g.x0,L:g.L&&{...g.L.stats,eng:g.L.eng.length}})}
  fr.push({end:g.res,phase:g.phase,stats:g.L&&g.L.stats});
 }finally{QUIET=false;g=save.g;rng=save.rng;rec=save.rec}
 return fr;
}
function practiceWatch(id){
 const sc=SCN.find(s=>s.id===id);if(!sc)return;
 if(!g||g.phase==="over"){newGame($("gH").value,$("gC").value,state.diff??1);$("gsetup").hidden=true;$("gover").hidden=true;$("pick").hidden=true}
 g.practice={sc,watch:true};practiceNext();setPause(false);
 if(GB.audio){GB.audio.ensure();GB.audio.crowd(true)}
}
function practiceNext(){const sc=g.practice.sc;scnSetup(sc);g.practice.watch=true;g.phase="pre";g.preT=1.1;msg(sc.n.toUpperCase(),true);tick(`Practice: ${sc.n}.${sc.note?" "+sc.note+".":""} Press the backquote key for the debug overlay.`)}
function practiceStop(){if(!g||!g.practice)return;g=null;replay=null;$("gsetup").hidden=false;$("pick").hidden=true;tick("Practice ended. Pick your teams and kick off.")}

// ---------- the view handed to the 3D renderer ----------
const ROLE_NAME=id=>id==="QB"?"QB":id==="RB"?"RB":id==="TE"?"TE":id.startsWith("WR")||id==="SL"?"WR":id==="C"||id.startsWith("OL")?"OL":id==="R1"||id==="R2"?"DT":id.startsWith("DE")?"DE":id.startsWith("LB")?"LB":id.startsWith("CB")?"CB":"S";
function liveView(){
 const c=carrier(),pm=passMode(c);let pk=null;
 if(g.phase==="live"&&pm&&c===g.ctrl&&g.poss===0&&!g.run){const [x,y]=inputVec(),r=bestRec(hyp(x,y)>.3?[x,y]:null);pk=r&&r.p}
 return{t:g.t,P:g.P,ball:g.ball,poss:g.poss,phase:g.phase,cam:g.cam,x0:g.x0,first:g.first,ballOn:g.ballOn,parts:g.parts,fx:g.fx,hot:g.hot,ctrl:g.ctrl,res:g.res,deadT:g.deadT,
  score:g.score,q:g.q,clock:g.clock,msg:g.msg,shake:g.shake,carrier:c,passMode:pm,ballXY:ballPos(),runPlay:!!g.run&&g.handed,tdP:g.res&&g.res.kind==="td"?c:null,pick:pk,down:downStr()+"  "+spotStr(),replay:false,
  introT:g.introT||0,tdT:g.phase==="dead"?g.deadDur-g.deadT:0,overview:overviewOn()};
}
// hold T (or the Tactical button) before the snap to look down on the formation
const overviewOn=()=>!!(g&&g.phase==="pre"&&(keys.t||lookDown));let lookDown=false;
const idleFx={slow:[0,0],conf:[0,0],tank:[0,0],turbo:[0,0]};
function idleView(){
 const h=get($("gH").value)||T[0],c=get($("gC").value)||T[1];
 return{t:[h,c],P:[],ball:{st:"none"},poss:0,phase:"select",cam:{x:60+Math.sin(performance.now()/6000)*30,y:CY},x0:35,first:100,ballOn:25,parts:[],fx:idleFx,hot:[0,0],ctrl:null,res:null,deadT:0,
  score:[0,0],q:1,clock:60,msg:null,shake:0,carrier:null,passMode:false,ballXY:{x:60,y:CY},runPlay:false,tdP:null,pick:null,down:"",replay:false,idle:true,idleT:performance.now()/1000};
}
// ---------- instant replay: records each frame of the last play, then plays it back in slow motion from two or more angles ----------
function recFrame(dt){
 if(!rec||rec.f.length>4000)return;
 const b=g.ball;
 rec.f.push({dt,P:g.P.map(p=>[p.x,p.y,p.vx,p.vy,p.fly?p.fly.z:-1,p.fly?p.fly.rot:0,p.dive,p.spin,p.stun,p.blk,p.turbo?1:0]),
  b:{st:b.st,h:b.h?g.P.indexOf(b.h):-1,x:b.x,y:b.y,z:b.z,tx:b.tx,ty:b.ty,fx:b.fx,fy:b.fy,t:b.t,T:b.T,pitch:b.pitch},
  phase:g.phase,deadT:g.deadT,res:g.res,c:g.P.indexOf(carrier()),pm:passMode(carrier()),msg:g.msg&&{...g.msg},parts:g.parts.map(q=>({...q}))});
}
// The recording keeps one sample per drawn frame. Replays run slower than that, so replayView blends between samples.
// Each pass is one camera angle: [angle, playback speed, seconds before the whistle to start (0 = from the snap), seconds after].
const PASSES={td:[["sideline",.75,6.5,.7],["endzone",.36,2.4,1.3]],int:[["sideline",.7,5,.6],["field",.34,1.7,1.1]],any:[["sideline",.65,6,.7],["field",.38,1.8,.9]]};
function startReplay(){
 if(!rec||rec.f.length<30||!R3)return false;
 const T=[];let t=0,dead=0;for(const f of rec.f){t+=f.dt;T.push(t);if(!dead&&f.phase==="dead")dead=t}
 if(!dead)dead=t;
 const kind=rec.f[rec.f.length-1].res?.kind;
 replay={T,dead,passes:PASSES[kind]||PASSES.any,pass:-1,lead:GB.hud.wipe()?.3:0,pickWas:!$("pick").hidden};
 $("pick").hidden=true;tick("Instant replay. Space skips it, V changes the angle.");
 if(!replay.lead)nextPass();
 return true;
}
function nextPass(){
 const r=replay;r.pass++;if(r.pass>=r.passes.length)return endReplay();
 const [angle,rate,before,after]=r.passes[r.pass],end=r.T[r.T.length-1];
 r.angle=angle;r.rate=rate;r.t0=before?Math.max(r.T[0],r.dead-before):r.T[0];r.t1=Math.min(end,r.dead+after);r.t=r.t0;r.i=0;r.wiped=false;
 // fresh player objects tell the 3D renderer that this is a new take
 r.P=rec.P.map(p=>({...p,x:0,y:0,vx:0,vy:0,fly:null,dive:0,spin:0,stun:0,blk:0,turbo:false}));
 while(r.i<r.T.length-2&&r.T[r.i+1]<=r.t)r.i++;
 r.ev=0;while(r.ev<rec.ev.length&&rec.ev[r.ev][0]<=r.i)r.ev++;
}
function replayAngle(){const r=replay,A=GB.cam.ANGLES.map(a=>a[0]);if(r&&r.angle)r.angle=A[(A.indexOf(r.angle)+1)%A.length]}
function endReplay(){if(!replay)return;const w=replay.pickWas;replay=null;if(w&&g&&g.phase==="select")$("pick").hidden=false}
const mix=(a,b,u)=>a+(b-a)*u;
function replayView(dt){
 const r=replay,F=rec.f;r.t+=dt*r.rate;
 while(r.i<F.length-2&&r.T[r.i+1]<=r.t){r.i++;
  while(r.ev<rec.ev.length&&rec.ev[r.ev][0]<=r.i){const [,type,d]=rec.ev[r.ev++];GB.r3d.ev(type,d)}}
 const f=F[r.i],n=F[r.i+1]||f,u=cl((r.t-r.T[r.i])/Math.max(1e-4,n.dt),0,1);
 f.P.forEach((a,i)=>{const p=r.P[i],e=n.P[i],k=hyp(e[0]-a[0],e[1]-a[1])>2.5?0:u; // a leap is a jump cut in the data: don't smear it
  p.x=mix(a[0],e[0],k);p.y=mix(a[1],e[1],k);p.vx=mix(a[2],e[2],u);p.vy=mix(a[3],e[3],u);
  p.fly=a[4]>=0?{z:e[4]>=0?mix(a[4],e[4],u):a[4],rot:e[4]>=0?mix(a[5],e[5],u):a[5]}:null;
  p.dive=a[6];p.spin=a[7]>0&&e[7]>0?mix(a[7],e[7],u):a[7];p.stun=a[8];p.blk=a[9];p.turbo=!!a[10]});
 const b={...f.b,h:f.b.h>=0?r.P[f.b.h]:null},c=f.c>=0?r.P[f.c]:null,same=n.b.st===f.b.st&&n.b.h===f.b.h;
 if(same&&b.st==="air")for(const k of["x","y","z","t"])b[k]=mix(f.b[k],n.b[k],u);
 const bx=b.st==="held"&&b.h?b.h.x:b.x??rec.x0,by=b.st==="held"&&b.h?b.h.y:b.y??CY;
 // wipe to the next angle just before this one runs out
 if(!r.wiped&&(r.t1-r.t)/r.rate<.3){r.wiped=true;GB.hud.wipe()}
 const out={t:g.t,P:r.P,ball:b,poss:rec.poss,phase:f.phase,cam:{x:bx,y:by},x0:rec.x0,first:rec.first,ballOn:rec.ballOn,parts:f.parts,fx:idleFx,hot:[0,0],ctrl:null,res:f.res,deadT:f.deadT,
  score:g.score,q:g.q,clock:g.clock,msg:null,shake:0,carrier:c,passMode:f.pm,ballXY:{x:bx,y:by},runPlay:false,tdP:f.res&&f.res.kind==="td"?c:null,pick:null,down:"",rate:r.rate,replay:{angle:r.angle,pass:r.pass}};
 if(r.t>=r.t1)nextPass();
 return out;
}
// ---------- what the broadcast graphics need to know (hud.js draws them) ----------
function hudState(){
 const inf=g.fx.turbo[0]>0||g.hot[0]>0,res=g.phase==="dead"&&g.res,rp=replay&&replay.angle?replay:null;
 return{t:g.t,score:g.score,q:g.q,clock:g.clock,poss:g.poss,down:downStr(),spot:spotStr(),redzone:g.ballOn>=80,phase:g.phase,introT:g.introT||0,practice:!!g.practice,paused,
  msg:g.msg,td:!!res&&res.kind==="td",me:g.ctrl?`#${g.ctrl.num} ${ROLE_NAME(g.ctrl.id)}`:"",turbo:inf?1:g.turboM/100,inf,hot:g.hot,special:g.t[0][8][3][0],used:g.spec[0],
  yards:res&&(res.kind==="tackle"||res.kind==="out"||res.kind==="sack")?Math.round(res.x-g.x0):null,
  snap:g.phase==="pre"&&g.poss===0&&!g.practice&&!replay,canReplay:R3&&!replay&&!!rec&&rec.f.length>30&&(g.phase==="between"||g.phase==="select"),
  view:R3&&GB.cam?GB.cam.name():"",three:R3,overview:overviewOn(),replay:rp&&{name:(GB.cam.ANGLES.find(a=>a[0]===rp.angle)||["",""])[1],n:rp.pass+1,of:rp.passes.length,rate:rp.rate,u:cl((rp.t-rp.t0)/(rp.t1-rp.t0||1),0,1)}};
}
// Tactical overlay: routes, runs and blitzes painted over the real formation. Shown while T is held and as the camera drops in.
function tactics(){
 if(g.phase!=="pre"||!g.op||replay)return;
 const held=overviewOn()||GB.cam.view()==="tactical",el=(g.poss===1?1.1:99)-g.preT,a=held?1:calm()?0:cl((1.5-el)*2,0,1);if(a<=0)return;
 const c=ctx,pr=(x,y)=>GB.r3d.project(x,y,.05,W,H);c.setTransform(HK,0,0,HK,0,0);c.globalAlpha=a;c.lineJoin=c.lineCap="round";
 const path=(pts,color,w,dash)=>{const q=pts.map(p=>pr(p[0],p[1]));if(q.some(p=>!p))return;
  for(const [col,lw] of[["rgba(0,0,0,.45)",w+3],[color,w]]){c.strokeStyle=col;c.lineWidth=lw;c.setLineDash(dash||[]);c.beginPath();q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke()}c.setLineDash([]);
  const e=q[q.length-1],f=q[q.length-2],m=hyp(e[0]-f[0],e[1]-f[1])||1,ux=(e[0]-f[0])/m,uy=(e[1]-f[1])/m;c.fillStyle=color;c.beginPath();c.moveTo(e[0]+ux*9,e[1]+uy*9);c.lineTo(e[0]-uy*6,e[1]+ux*6);c.lineTo(e[0]+uy*6,e[1]-ux*6);c.fill()};
 if(g.poss===0)for(const id of["WR1","WR2","RB","TE","SL"]){const p=by(id);if(!p||!p.route)continue;const run=g.run&&id==="RB";path([[p.x,p.y],...p.route.map(w=>[p.sx+w[0],p.sy+w[1]])],run?"#ff6257":id===(g.op.prog||[])[0]?"#ffd21f":"#ffffff",run?4:3)}
 else for(const p of g.P)if(p.side===0){if(p.job==="rush")path([[p.x,p.y],[g.x0-2.5,p.y+(CY-p.y)*.35]],"#ff6257",3);else if(p.job==="man"&&p.mark)path([[p.x,p.y],[p.mark.x+1,p.mark.y]],"#ffd21f",2,[7,6]);else if(p.zone)path([[p.x,p.y],[p.zone.x,p.zone.y]],"#79b8ff",3)}
 c.globalAlpha=1;
}
function draw(dt){
 if(R3){
  if(replay&&replay.lead>0&&(replay.lead-=dt)<=0)nextPass();
  const v=replay&&replay.angle?replayView(dt):g?liveView():idleView();
  GB.r3d.render(v,dt);
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  if(g)tactics();
  GB.hud.update(g?hudState():null);
  if(g&&!replay&&GB.cfg.get("debug")){ctx.setTransform(HK,0,0,HK,0,0);GB.line.debug(ctx,g,(x,y,z)=>GB.r3d.project(x,y,z||0,W,H),{fps,ms:frameMs,labels:true,vel:true,bodies:true})}
  return;
 }
 draw2d();if(!g)GB.hud.update(null);
 if(g&&!replay&&PJ&&GB.cfg.get("debug")){ctx.setTransform(HK,0,0,HK,0,0);GB.line.debug(ctx,g,(x,y,z)=>PJ(x,y,z||0),{fps,ms:frameMs,labels:true,vel:true,bodies:true})}
}
// ---------- 2D fallback drawing (used only when WebGL is unavailable) ----------
// World (x yards downfield, y yards across, z height) -> screen. Things farther downfield are smaller and higher on screen.
const CAM={D:34,F:850,Hc:15,anchor:405};
let PJ=null;
function makeProj(sx,sy){
 const hor=CAM.anchor-CAM.Hc*CAM.F/CAM.D,fx=g.cam.x,cy=g.cam.y;
 return (x,y,z=0)=>{const dz=Math.max(4,CAM.D+(x-fx)),s=CAM.F/dz;return[W/2+(y-cy)*s+sx,hor+CAM.Hc*s-z*s+sy,s]};
}
const CROWD=Array.from({length:997},(_,i)=>{const a=Math.sin(i*12.9898)*43758.5453;return a-Math.floor(a)});
function quad(c,pts){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath()}
function draw2d(){
 const c=ctx;c.setTransform(HK,0,0,HK,0,0);
 const sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,"#02060f");sky.addColorStop(.3,"#081a3a");sky.addColorStop(1,"#0b2a1a");
 c.fillStyle=sky;c.fillRect(0,0,W,H);
 if(!g)return;
 const shx=g.shake?(R()-.5)*g.shake:0,shy=g.shake?(R()-.5)*g.shake:0;
 const P=PJ=makeProj(shx,shy),xn=g.cam.x-CAM.D+6,xf=Math.min(g.cam.x+95,135);
 for(const lx of[.12,.5,.88]){const gr=c.createRadialGradient(W*lx,0,4,W*lx,0,240);gr.addColorStop(0,"rgba(220,235,255,.32)");gr.addColorStop(1,"rgba(220,235,255,0)");c.fillStyle=gr;c.fillRect(0,0,W,240)}
 for(const lx of[70,W-70]){c.fillStyle="#1b2335";c.fillRect(lx-3,20,6,90);c.fillStyle="#232c42";c.fillRect(lx-46,8,92,30);
  for(let i=0;i<6;i++)for(let j=0;j<2;j++){c.fillStyle="#fffbe8";c.fillRect(lx-42+i*14.5,11+j*13,11,10)}
  const gl=c.createRadialGradient(lx,22,4,lx,22,120);gl.addColorStop(0,"rgba(255,250,225,.55)");gl.addColorStop(1,"rgba(255,250,225,0)");c.fillStyle=gl;c.fillRect(lx-130,0,260,150)}
 const fan=[col(g.t[0]),g.t[0][3],col(g.t[1]),g.t[1][3],"#d9dee8","#39465e"],now=performance.now(),hype=g.msg?3:1;
 // stands on both sidelines and behind the far end zone, drawn far to near
 const fansAt=(px,py,ps,h)=>{const bob=Math.sin(now/170+h*40)*ps*.07*hype;c.fillStyle=fan[Math.floor(h*fan.length)];c.fillRect(px-ps*.3,py-ps*.95+bob,ps*.6,ps*.66);c.fillStyle="#e7c7a8";c.fillRect(px-ps*.18,py-ps*1.25+bob,ps*.36,ps*.3)};
 if(xf>118){for(let r=10;r>=0;r--){const xx=124+r*1.2,zz=r*.8+.8;const a=P(xx,-20,zz),b=P(xx,FW+20,zz);c.fillStyle=r%2?"#111c36":"#0d1730";c.fillRect(a[0],a[1]-a[2]*.9,b[0]-a[0],a[2]*1.2);
  for(let k=-20;k<FW+20;k+=1.2){const h=CROWD[((Math.round(k*3)+r*53)%997+997)%997];const [px,py,ps]=P(xx,k,zz);fansAt(px,py,ps,h)}}
  const a=P(121.5,-20,1.4),b=P(121.5,FW+20,0);c.fillStyle="#013369";c.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);c.fillStyle="#d50a0a";c.fillRect(a[0],b[1]-a[2]*.15,b[0]-a[0],a[2]*.15)}
 for(let xx=Math.floor(xf);xx>=Math.floor(xn);xx-=1.3){
  for(const side of[0,1]){for(let r=7;r>=0;r--){const yy=side?FW+4.5+r*1.1:-4.5-r*1.1,zz=r*.8+.8,h=CROWD[((Math.round(xx*7)+r*31+side*400)%997+997)%997];const [px,py,ps]=P(xx,yy,zz);
   if(px<-30||px>W+30)continue;c.fillStyle=r%2?"#111c36":"#0d1730";c.fillRect(px-ps*.7,py-ps*.6,ps*1.4,ps*1.1);fansAt(px,py,ps,h)}}
 }
 // sideline ad walls
 for(const yy of[-3,FW+3]){c.fillStyle="#013369";quad(c,[P(xn,yy,1.5),P(xf,yy,1.5),P(xf,yy,0),P(xn,yy,0)]);c.fill();
  c.strokeStyle="#d50a0a";c.lineWidth=2;c.beginPath();const a=P(xn,yy,0),b=P(xf,yy,0);c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}
 // sideline turf and field
 c.fillStyle="#123d24";quad(c,[P(xn,-3),P(Math.max(xf,121),-3),P(Math.max(xf,121),FW+3),P(xn,FW+3)]);c.fill();
 for(let k=0;k<40;k++){const xa=10+k*2.5;if(xa+2.5<xn||xa>xf)continue;const a=P(Math.max(xa,xn),0),b=P(xa+2.5,FW),gr=c.createLinearGradient(0,b[1],0,a[1]);
  gr.addColorStop(0,k%2?"#2a8a43":"#247a3a");gr.addColorStop(1,k%2?"#3aa556":"#329a4c");c.fillStyle=gr;quad(c,[P(Math.max(xa,xn),0),P(xa+2.5,0),P(xa+2.5,FW),P(Math.max(xa,xn),FW)]);c.fill()}
 if(xn<66&&xf>54){const ring=(r,col)=>{c.beginPath();for(let k=0;k<=40;k++){const a=k/40*6.283,q=P(60+Math.cos(a)*r,CY+Math.sin(a)*r);k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.fillStyle=col;c.fill()};
  ring(6.2,"#fff");ring(5.6,"#d50a0a");ring(4.9,"#013369");
  const [mx,my,ms]=P(60,CY);c.save();c.translate(mx,my);c.scale(1,.42);c.font=`700 ${ms*2.6}px 'Chakra Petch', Impact, sans-serif`;c.textAlign="center";c.textBaseline="middle";c.fillStyle="#fff";c.fillText("GB",0,0);c.restore()}
 const oT=g.t[g.poss],dT=g.t[1-g.poss];
 if(xn<10){c.fillStyle=col(oT);quad(c,[P(Math.max(0,xn),0),P(10,0),P(10,FW),P(Math.max(0,xn),FW)]);c.fill();
  if(xn<3){const [px,py,s]=P(5,CY);c.save();c.translate(px,py);c.scale(1,.5);c.font=`700 ${s*4.2}px 'Chakra Petch', Impact, sans-serif`;c.textAlign="center";c.textBaseline="middle";c.fillStyle=oT[3]==="#000000"?"#fff":oT[3];c.globalAlpha=.85;c.fillText(nick(oT).toUpperCase(),0,0);c.restore()}}
 if(xf>110){c.fillStyle=col(dT);quad(c,[P(110,0),P(120,0),P(120,FW),P(110,FW)]);c.fill();
  const [px,py,s]=P(115,CY);c.save();c.translate(px,py);c.scale(1,.5);c.font=`700 ${s*4.2}px 'Chakra Petch', Impact, sans-serif`;c.textAlign="center";c.textBaseline="middle";c.fillStyle=dT[3]==="#000000"?"#fff":dT[3];c.globalAlpha=.85;c.fillText(nick(dT).toUpperCase(),0,0);c.restore()}
 c.textAlign="center";c.textBaseline="middle";
 c.strokeStyle="rgba(255,255,255,.85)";c.lineWidth=2;c.beginPath();
 for(let k=0;k<=20;k++){const xa=10+k*5;if(xa<xn||xa>xf)continue;const a=P(xa,0),b=P(xa,FW);c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);
  for(let h=1;h<5;h++)if(xa+h<=110)for(const hy of[FW/2-3,FW/2+3]){const p=P(xa+h,hy-.3),q=P(xa+h,hy+.3);c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1])}}
 c.stroke();
 c.lineWidth=3;c.strokeStyle="#fff";c.beginPath();for(const yy of[0,FW]){const a=P(Math.max(0,xn),yy),b=P(Math.min(120,xf),yy);c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1])}if(xf>120){const a=P(120,0),b=P(120,FW);c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1])}c.stroke();
 for(let k=1;k<=9;k++){const xa=10+k*10;if(xa<xn+2||xa>xf)continue;const n=k<=5?k*10:100-k*10;
  for(const yy of[7,FW-7]){const [px,py,s]=P(xa,yy);c.save();c.translate(px,py);c.scale(1,.45);c.font=`700 ${s*2.2}px 'Chakra Petch', Impact, sans-serif`;c.fillStyle="rgba(255,255,255,.85)";c.fillText(n,0,0);c.restore()}}
 const los=g.phase==="live"||g.phase==="dead"||g.phase==="pre"?g.x0:10+g.ballOn;
 const line=(x,cl,w)=>{if(x<xn||x>xf)return;const a=P(x,0),b=P(x,FW);c.strokeStyle=cl;c.lineWidth=w*a[2]/24;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()};
 line(los,"#3b8bff",4);if(g.first<100)line(10+g.first,"#ffd400",4);
 for(const q of g.parts){const [px,py,s]=P(q.x,q.y,.6);c.globalAlpha=Math.max(0,q.life/q.max);c.fillStyle=q.col;c.fillRect(px-q.sz*s/2,py-q.sz*s/2,q.sz*s,q.sz*s)}
 c.globalAlpha=1;
 const PL=[...g.P].filter(p=>p.x>xn-1).sort((a,b)=>b.x-a.x);
 const b=g.ball;let ballDrawn=b.st!=="air";
 for(const p of PL){if(!ballDrawn&&b.x>p.x){drawAirBall(P,b);ballDrawn=true}drawP(p)}
 if(!ballDrawn)drawAirBall(P,b);
 if(b.st==="dead"){const [bx,by,s]=P(b.x,b.y,.2);drawBall(bx,by,0,s)}
 GB.hud.update(hudState());
}
function drawAirBall(P,b){const c=ctx,[gx,gy,s]=P(b.x,b.y);c.fillStyle="rgba(0,0,0,.3)";c.beginPath();c.ellipse(gx,gy,s*.35,s*.14,0,0,7);c.fill();const [bx,by,bs]=P(b.x,b.y,b.z+1);drawBall(bx,by,-1.2,bs)}
function drawBall(x,y,a,s){const c=ctx;s=s||S;c.save();c.translate(x,y);c.rotate(a);c.fillStyle="#8a4b1f";c.beginPath();c.ellipse(0,0,s*.42,s*.26,0,0,7);c.fill();c.strokeStyle="#fff";c.lineWidth=Math.max(1,s*.06);c.beginPath();c.moveTo(-s*.15,0);c.lineTo(s*.15,0);c.stroke();c.restore()}
// Players: chunky, shaded arcade bodies seen from behind (offense) or from the front (defense)
const shade=(h,f)=>{h=h.replace("#","");const v=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));return"#"+v.map(x=>Math.round(f<0?x*(1+f):x+(255-x)*f).toString(16).padStart(2,"0")).join("")};
const SHC={};const shd=(h,f)=>SHC[h+f]??=shade(h,f);
function drawP(p){
 const c=ctx,t=g.t[p.side],[fx,fy,s]=PJ(p.x,p.y),z=p.fly?p.fly.z*s*.6:0;
 if(fx<-80||fx>W+80||fy>H+s*3)return;
 const c1=col(t),c2=t[3]==="#000000"?"#a5acaf":t[3],pants=t[3]==="#ffffff"?"#e9ecef":shd(c2,.1),u=s*1.08;
 const back=p.side===g.poss?p.vx>-1:p.vx>1.5,sp=hyp(p.vx,p.vy),big=isOL(p)||p.id==="R1"||p.id==="R2"||p.id.startsWith("DE"),bw=big?1.18:1;
 // stadium-light shadows
 c.fillStyle="rgba(0,0,0,.18)";for(const o of[-.5,.5]){c.beginPath();c.ellipse(fx+o*u,fy+u*.05,u*.7,u*.2,o*.6,0,7);c.fill()}
 c.fillStyle="rgba(0,0,0,.3)";c.beginPath();c.ellipse(fx,fy,u*.62*bw,u*.2,0,0,7);c.fill();
 if(p===g.ctrl){c.strokeStyle="#ffd400";c.lineWidth=Math.max(2,u*.09);c.beginPath();c.ellipse(fx,fy,u*1.05,u*.38,0,0,7);c.stroke()}
 c.save();c.translate(fx,fy-z);
 if(p.fly){c.translate(0,-u*1.1);c.rotate(p.fly.rot);c.translate(0,u*1.1)}
 else if(p.dive>0){c.translate(0,-u*.3);c.rotate((p.vy>=0?1:-1)*(back?1:-1)*1.2)}
 if(p.spin>0)c.scale(Math.cos(p.spin*28),1);
 if(p.stun>0&&!p.fly)c.scale(1.12,.8);
 c.rotate(cl(p.vy*.02*(back?1:-1),-.25,.25));
 c.scale(bw,1);
 const ph=now0()/(sp>7?65:90)+p.num,sw=sp>.6&&!p.fly?Math.sin(ph):0,l1=Math.max(0,sw)*u*.3,l2=Math.max(0,-sw)*u*.3;
 const lg=(x0,x1)=>{const gr=c.createLinearGradient(x0,0,x1,0);return gr};
 c.lineCap="round";c.lineJoin="round";
 // cleats, socks, legs
 for(const [sx,lift] of[[-1,l1],[1,l2]]){
  const x=sx*u*.2,top=-u*1.0,knee=-u*.5-lift*.6,foot=-u*.1-lift;
  c.strokeStyle=shd(c1,-.15);c.lineWidth=u*.22;c.beginPath();c.moveTo(x,knee);c.lineTo(x,foot);c.stroke();
  c.strokeStyle="#fff";c.lineWidth=u*.22;c.beginPath();c.moveTo(x,foot-u*.16);c.lineTo(x,foot-u*.05);c.stroke();
  c.fillStyle="#141414";c.beginPath();c.ellipse(x,foot+u*.02,u*.16,u*.09,0,0,7);c.fill();
  const gr=lg(x-u*.18,x+u*.18);gr.addColorStop(0,shd(pants,.25));gr.addColorStop(1,shd(pants,-.3));
  c.fillStyle=gr;c.beginPath();c.moveTo(x-u*.2,top);c.lineTo(x+u*.2,top);c.lineTo(x+u*.15,knee+u*.06);c.lineTo(x-u*.15,knee+u*.06);c.closePath();c.fill();
  c.fillStyle=c1;c.fillRect(x+sx*u*.13-u*.025,top,u*.05,knee-top);
 }
 // arms with sleeves and gloves
 for(const sx of[-1,1]){const swing=sx*sw*u*.18;
  c.strokeStyle=shd(c1,-.2);c.lineWidth=u*.24;c.beginPath();c.moveTo(sx*u*.55,-u*1.62);c.lineTo(sx*u*.68,-u*1.28+swing);c.stroke();
  c.strokeStyle="#c99a74";c.lineWidth=u*.18;c.beginPath();c.moveTo(sx*u*.68,-u*1.28+swing);c.lineTo(sx*u*.66,-u*1.0+swing);c.stroke();
  c.fillStyle=p.side?"#f2f2f2":"#1a1a1a";c.beginPath();c.arc(sx*u*.66,-u*.96+swing,u*.1,0,7);c.fill()}
 // torso: shaded jersey with huge shoulder pads
 const tg=lg(-u*.7,u*.7);tg.addColorStop(0,shd(c1,.28));tg.addColorStop(.45,c1);tg.addColorStop(1,shd(c1,-.45));
 c.fillStyle=tg;c.strokeStyle="rgba(0,0,0,.6)";c.lineWidth=Math.max(1,u*.045);
 c.beginPath();c.moveTo(-u*.74,-u*1.62);c.quadraticCurveTo(-u*.7,-u*1.95,-u*.2,-u*1.98);c.lineTo(u*.2,-u*1.98);c.quadraticCurveTo(u*.7,-u*1.95,u*.74,-u*1.62);
 c.lineTo(u*.58,-u*1.45);c.lineTo(u*.4,-u*.98);c.lineTo(-u*.4,-u*.98);c.lineTo(-u*.58,-u*1.45);c.closePath();c.fill();c.stroke();
 c.strokeStyle=c2;c.lineWidth=u*.07;c.beginPath();c.moveTo(-u*.66,-u*1.56);c.lineTo(-u*.52,-u*1.5);c.moveTo(u*.66,-u*1.56);c.lineTo(u*.52,-u*1.5);c.stroke();
 c.fillStyle="#141414";c.fillRect(-u*.4,-u*1.04,u*.8,u*.07);
 // number with outline
 c.font=`700 ${Math.round(u*(back?.62:.42))}px 'Chakra Petch', Impact, sans-serif`;c.textAlign="center";c.textBaseline="middle";
 c.lineWidth=u*.07;c.strokeStyle=t[3]==="#ffffff"?shd(c1,-.4):"#111";const ny=back?-u*1.42:-u*1.36;c.strokeText(p.num,0,ny);c.fillStyle=t[3]==="#ffffff"?"#fff":c2;c.fillText(p.num,0,ny);
 // glossy helmet
 const hx=0,hy=-u*2.16,hr=u*.38,hg=c.createRadialGradient(hx-hr*.35,hy-hr*.4,hr*.08,hx,hy,hr*1.05);
 hg.addColorStop(0,"#fff");hg.addColorStop(.18,shd(c1,.35));hg.addColorStop(.6,c1);hg.addColorStop(1,shd(c1,-.55));
 c.fillStyle=hg;c.beginPath();c.arc(hx,hy,hr,0,7);c.fill();c.stroke();
 c.fillStyle=c2;c.fillRect(-u*.07,hy-hr,u*.14,hr*1.2);
 if(back){c.fillStyle=shd(c1,-.5);c.fillRect(-u*.2,hy+hr*.55,u*.4,u*.12)}
 else{c.fillStyle="#c99a74";c.beginPath();c.ellipse(0,hy+hr*.2,hr*.55,hr*.45,0,0,7);c.fill();
  c.strokeStyle="#d8dde4";c.lineWidth=u*.055;c.beginPath();c.moveTo(-hr*.7,hy+hr*.05);c.lineTo(hr*.7,hy+hr*.05);c.moveTo(-hr*.6,hy+hr*.4);c.lineTo(hr*.6,hy+hr*.4);
  c.moveTo(0,hy-hr*.05);c.lineTo(0,hy+hr*.7);c.moveTo(-hr*.7,hy+hr*.05);c.quadraticCurveTo(-hr*.55,hy+hr*.75,0,hy+hr*.78);c.quadraticCurveTo(hr*.55,hy+hr*.75,hr*.7,hy+hr*.05);c.stroke()}
 if(g.ball.st==="held"&&g.ball.h===p){const bg=c.createRadialGradient(u*.5,-u*1.32,1,u*.55,-u*1.25,u*.3);bg.addColorStop(0,"#b06a33");bg.addColorStop(1,"#5c2e10");c.fillStyle=bg;c.beginPath();c.ellipse(u*.55,-u*1.25,u*.3,u*.19,-.5,0,7);c.fill()}
 c.restore();
 if(p===g.ctrl){const ty=fy-z-u*2.9;c.fillStyle="#ffd400";c.strokeStyle="#000";c.lineWidth=2;c.beginPath();c.moveTo(fx-u*.3,ty);c.lineTo(fx+u*.3,ty);c.lineTo(fx,ty+u*.34);c.closePath();c.fill();c.stroke()}
}
const now0=()=>performance.now();

function fitCanvas(){
 const w=cv.clientWidth||W,k=Math.min(2.5,Math.max(1,(w*(devicePixelRatio||1))/W));
 const cw=Math.round(W*k),ch=Math.round(H*k);if(cv.width!==cw){cv.width=cw;cv.height=ch}HK=cw/W;
}

// ---------- loop and wiring ----------
function loop(t){
 raf=requestAnimationFrame(loop);
 const dt=Math.min(.05,last?(t-last)/1000:0);last=t;
 fpsT+=dt;fpsN++;if(fpsT>=.5){fps=fpsN/fpsT;frameMs=fpsT/fpsN*1000;fpsT=0;fpsN=0}
 // fixed 120 Hz simulation steps, independent of the display's frame rate
 if(g&&!paused&&!replay){simAcc=Math.min(simAcc+dt,.1);while(simAcc>=STEP&&g){update(STEP);simAcc-=STEP}if(!g)return;if(g.phase==="live"||g.phase==="dead")recFrame(dt);
  const me=g.ctrl;if(g.phase==="live"&&me&&!me.fly){const sp=hyp(me.vx,me.vy);if(sp>2.5){stepT-=dt*sp*.45;if(stepT<=0){stepT=1;GB.audio&&GB.audio.sfx("step")}}}}
 draw(paused?0:dt);
 const lab=!g?"ACTION":replay||g.phase==="intro"?"SKIP":g.phase==="pre"&&g.poss===0?"HIKE":g.phase==="dead"?"HIT":carrier()===g.ctrl&&g.ctrl?passMode(g.ctrl)?"PASS":"SPIN":g.poss===1?g.ball.st==="air"?"SWAT":"DIVE":"ACTION";
 const bA=$("bA");if(bA.textContent!==lab)bA.textContent=lab;
}
function changeView(){if(!R3||!GB.cam)return;if(replay)return replayAngle();GB.hud.toast("Camera: "+GB.cam.cycle())}
function setPause(v){paused=v;$("gpause").hidden=!v;$("gpb").textContent=v?"Resume":"Pause"}
function start(rematch){
 replay=null;
 const h=$("gH").value,c=$("gC").value;
 state.h=h;state.c=c;state.diff=+$("gD").value;
 newGame(h,c,state.diff);
 if(GB.audio){GB.audio.ensure();GB.audio.crowd(true);GB.audio.sfx("whistle")}
 if(rematch!==true)beginIntro();
 $("gsetup").hidden=true;$("gover").hidden=true;setPause(false);
 document.activeElement?.blur?.();
 $("stage").focus({preventScroll:true});
}
function setTeams(h,c){state.h=h;state.c=c;if(ready){$("gH").value=h;$("gC").value=c;$("gH").onchange();g=null;replay=null;$("gover").hidden=true;$("pick").hidden=true;$("gsetup").hidden=false}}
function init(){
 if(ready)return;ready=true;
 cv=$("gcv");ctx=cv.getContext("2d");
 try{R3=!!(window.THREE&&GB.r3d&&GB.r3d.create($("stage"),cv))}catch(e){console.warn(e);R3=false}
 $("stage").classList.toggle("is3d",R3);
 GB.hud.init($("stage"),{three:R3,camera:changeView,look:v=>{lookDown=v}});
 cv.addEventListener("pointerdown",()=>{if(g&&g.phase==="intro")endIntro()});
 new ResizeObserver(fitCanvas).observe(cv);fitCanvas();
 GB.cfg.on(k=>{if(k==="quality"&&R3)GB.r3d.rebuild()});
 $("grp").onclick=()=>{if(g&&(g.phase==="between"||g.phase==="select")&&!replay)startReplay()};
 const opts=T.map(t=>`<option value="${t[0]}">${esc(t[1])}</option>`).join("");
 $("gH").innerHTML=opts;$("gC").innerHTML=opts;
 $("gH").value=get(state.h)?state.h:"broncos";$("gC").value=get(state.c)?state.c:"raiders";$("gD").value=String(state.diff??1);
 const showSpec=()=>{GB.hud.matchup(get($("gH").value),get($("gC").value));const t=get($("gH").value),sp=SPEC[t[0]];$("gSpec").textContent=`Your special: ${t[8][3][0]}. ${FXT[sp[0]]}.${sp[2]?" Warning: it can backfire.":""}`};
 $("gH").onchange=$("gC").onchange=showSpec;showSpec();
 $("kick").onclick=()=>start();$("grem").onclick=()=>start(true);
 $("gnew").onclick=()=>{g=null;replay=null;if(GB.stadium)GB.stadium.reroll();$("gover").hidden=true;$("gsetup").hidden=false};
 // developer practice panel (visible in debug mode)
 const devSync=()=>{$("devp").hidden=!GB.cfg.get("debug")};GB.cfg.on(k=>{if(k==="debug")devSync()});devSync();
 $("devS").innerHTML=SCN.map(x=>`<option value="${x.id}">${esc(x.n)}</option>`).join("");
 const f2=v=>v==null?"–":v.toFixed(2),pc=v=>v==null?"–":Math.round(v*100)+"%";
 const devTable=rows=>`<table class="devt"><thead><tr><th>Scenario</th><th>Reps</th><th>Sacks</th><th>Pressured</th><th>Median s to pressure</th><th>No pressure by 4 s</th><th>Mean s to throw</th><th>Sheds per play</th><th>Reps won by blockers</th><th>Unblocked rusher</th><th>RB pickups</th><th>Double teams</th><th>Mean yards</th><th>TD</th><th>INT</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${r.reps}</td><td>${r.sacks}</td><td>${pc(r.pressRate)}</td><td>${f2(r.medPress)}</td><td>${pc(r.noPressure4s)}</td><td>${f2(r.meanThrow)}</td><td>${f2(r.sheds)}</td><td>${pc(r.blockWin)}</td><td>${pc(r.unblocked)}</td><td>${pc(r.pickups)}</td><td>${pc(r.doubles)}</td><td>${r.yards==null?"–":r.yards.toFixed(1)}</td><td>${r.tds}</td><td>${r.ints}</td></tr>`).join("")}</tbody></table><p style="font-size:12px;color:var(--dim)">Seeded runs (seed 12345), so the same build gives the same numbers. Ratings are fictional and derived for gameplay.</p>`;
 $("devW").onclick=()=>{practiceWatch($("devS").value);$("stage").focus({preventScroll:true})};
 $("devX").onclick=practiceStop;
 $("devR").onclick=()=>{$("devOut").textContent="Running...";setTimeout(()=>{$("devOut").innerHTML=devTable([practiceRun($("devS").value,100)])},20)};
 $("devA").onclick=()=>{const rows=[];let i=0;$("devOut").textContent="Running...";const nx=()=>{if(i>=SCN.length){$("devOut").innerHTML=devTable(rows);return}rows.push(practiceRun(SCN[i++].id,60));$("devOut").textContent=`Running ${i} of ${SCN.length}...`;setTimeout(nx,10)};setTimeout(nx,20)};
 $("pkTabs").onclick=e=>{const b=e.target.closest("button");if(b&&g&&g.phase==="select"){pkTab=b.dataset.tab;showPick()}};
 $("pkCards").onclick=e=>{const b=e.target.closest(".pc");if(b){choose(+b.dataset.i);document.activeElement?.blur?.()}};
 $("gpb").onclick=()=>g&&setPause(!paused);
 $("gres").onclick=()=>setPause(false);
 const muteLabel=()=>{const m=GB.cfg.get("muted");$("gmute").textContent=m?"Sound: off":"Sound: on";$("gmute").setAttribute("aria-pressed",String(!m))};
 $("gmute").onclick=()=>{GB.cfg.set("muted",!GB.cfg.get("muted"));GB.audio&&GB.audio.ensure()};GB.cfg.on(k=>{if(k==="muted")muteLabel()});muteLabel();
 $("gfull").onclick=()=>{const s=$("stage");try{(document.fullscreenElement?document.exitFullscreen():s.requestFullscreen?.())?.catch?.(()=>{})}catch(e){}};
 addEventListener("keydown",e=>{
  if(!active||!document.getElementById("settings").hidden)return;const tg=e.target.tagName;if(tg==="SELECT"||tg==="INPUT"||tg==="TEXTAREA")return;
  const k=e.key.length===1?e.key.toLowerCase():e.key.toLowerCase();
  if([" ","arrowup","arrowdown","arrowleft","arrowright","tab"].includes(k)&&(g||k!=="tab"))e.preventDefault();
  keys[k]=true;if(e.repeat)return;
  if(replay&&k==="v")return replayAngle();
  if(replay){if(k===" "||k==="j"||k==="r"||k==="escape")endReplay();return}
  if(k==="r"&&g&&(g.phase==="between"||g.phase==="select"))return void startReplay();
  if(g&&g.phase==="select"&&/^[1-9]$/.test(k))return choose(+k-1);
  if(g&&g.phase==="select"&&g.poss===0&&(k==="q"||k==="tab")){pkTab=pkTab==="pass"?"run":"pass";return showPick()}
  if(k==="v"&&g)return changeView();
  if(k==="`"){GB.cfg.set("debug",!GB.cfg.get("debug"));return}
  if(k===" "||k==="j")doAction();
  else if(k==="e"||k==="l")special(0);
  else if(k==="c"||k==="tab")doSwitch();
  else if((k==="escape"||k==="p")&&g)setPause(!paused);
 });
 addEventListener("keyup",e=>{keys[(e.key.length===1?e.key.toLowerCase():e.key.toLowerCase())]=false});
 addEventListener("blur",()=>{for(const k in keys)keys[k]=false;turboBtn=false});
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&g&&g.phase!=="over")setPause(true)});
 // touch joystick
 const pad=$("pad"),knob=$("knob");
 pad.addEventListener("pointerdown",e=>{e.preventDefault();joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;pad.setPointerCapture(e.pointerId);knob.style.cssText=`display:block;left:${e.offsetX}px;top:${e.offsetY}px`;knob.dataset.x=e.offsetX;knob.dataset.y=e.offsetY});
 pad.addEventListener("pointermove",e=>{if(e.pointerId!==joy.id)return;let dx=(e.clientX-joy.ox)/45,dy=(e.clientY-joy.oy)/45;const m=hyp(dx,dy);if(m>1){dx/=m;dy/=m}joy.x=dx;joy.y=dy;knob.style.transform=`translate(${dx*30}px,${dy*30}px)`});
 const up=e=>{if(e.pointerId!==joy.id)return;joy.id=null;joy.x=joy.y=0;knob.style.display="none";knob.style.transform=""};
 pad.addEventListener("pointerup",up);pad.addEventListener("pointercancel",up);
 const tap=(id,f)=>$(id).addEventListener("pointerdown",e=>{e.preventDefault();f()});
 tap("bA",()=>replay?endReplay():doAction());tap("bS",()=>special(0));tap("bW",doSwitch);
 const bT=$("bT");bT.addEventListener("pointerdown",e=>{e.preventDefault();turboBtn=true});
 for(const ev of["pointerup","pointercancel","pointerleave"])bT.addEventListener(ev,()=>turboBtn=false);
}
function show(){init();active=true;fitCanvas();if(g&&GB.audio&&GB.audio.ensure())GB.audio.crowd(true);if(!raf){last=0;raf=requestAnimationFrame(loop)}}
function hide(){active=false;GB.audio&&GB.audio.crowd(false);if(raf){cancelAnimationFrame(raf);raf=0}if(g&&g.phase!=="over")setPause(true)}
GB.game={init,show,hide,setTeams,_g:()=>g,practiceRun,practiceTrace,practiceWatch,practiceStop,SCN,OFF,DEF,pause:()=>{if(g&&g.phase!=="over")setPause(true)}};
}
