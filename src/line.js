// Grudge Bowl 3.0 football fundamentals: line play.
// Positions, fictional ratings, blocking assignments (pass protection and run schemes),
// two-player block engagements and the pass rush. Rules only: game.js calls in, the renderers draw.
// Field units are yards. The offense attacks +x; the line of scrimmage is g.x0; y<CY is the offense's left.
// Every rating here is FICTIONAL and derived for gameplay. None of them is an official NFL player rating.
{
const hyp=Math.hypot,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),FW=53.3,CY=FW/2,rnd=()=>(GB.rnd||Math.random)();
const CD=1.05;            // distance between two engaged players' centers
const BODY=.5;           // collision radius
const unit=(x,y)=>{const m=hyp(x,y)||1;return[x/m,y/m]};
const rot=([x,y],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
const angOf=([x,y])=>Math.atan2(y,x);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// ---------- positions and fictional ratings ----------
// ids used by game.js mapped to football positions (LT=OL3, LG=OL1, C, RG=OL2, RT=OL4)
const POS={QB:"QB",C:"C",OL3:"LT",OL1:"LG",OL2:"RG",OL4:"RT",TE:"TE",WR1:"WR",WR2:"WR",SL:"WR",RB:"RB",
 R1:"DT",R2:"NT",DE1:"DE",DE2:"DE",LB1:"LB",LB2:"LB",LB3:"LB",CB1:"CB",CB2:"CB",S:"S",S2:"S"};
const OL_ORDER=["OL3","OL1","C","OL2","OL4"]; // left to right
// physical profile per position: weight (lb) and 0-100 ratings
// spd speed, acc acceleration, agi agility, str strength, foot footwork, awr awareness, sta stamina,
// pbk pass block, rbk run block, bsh block shedding, prs pass rush, tkl tackling
const PROF={
 QB:{wt:222,spd:78,acc:78,agi:74,str:55,foot:70,awr:82,sta:88,pbk:20,rbk:20,bsh:30,prs:30,tkl:30},
 LT:{wt:316,spd:56,acc:62,agi:58,str:84,foot:80,awr:76,sta:84,pbk:85,rbk:77,bsh:40,prs:30,tkl:40},
 LG:{wt:322,spd:53,acc:58,agi:54,str:88,foot:69,awr:74,sta:84,pbk:79,rbk:84,bsh:40,prs:30,tkl:40},
 C: {wt:306,spd:55,acc:60,agi:56,str:84,foot:72,awr:86,sta:86,pbk:80,rbk:80,bsh:40,prs:30,tkl:40},
 RG:{wt:320,spd:53,acc:58,agi:54,str:87,foot:68,awr:74,sta:84,pbk:78,rbk:84,bsh:40,prs:30,tkl:40},
 RT:{wt:318,spd:55,acc:61,agi:57,str:85,foot:76,awr:74,sta:84,pbk:81,rbk:79,bsh:40,prs:30,tkl:40},
 TE:{wt:252,spd:80,acc:78,agi:72,str:72,foot:66,awr:74,sta:86,pbk:62,rbk:68,bsh:50,prs:40,tkl:50},
 WR:{wt:195,spd:92,acc:90,agi:88,str:52,foot:70,awr:72,sta:90,pbk:30,rbk:48,bsh:40,prs:30,tkl:40},
 RB:{wt:214,spd:90,acc:91,agi:88,str:66,foot:72,awr:70,sta:86,pbk:60,rbk:50,bsh:50,prs:40,tkl:45},
 DT:{wt:304,spd:62,acc:73,agi:60,str:87,foot:66,awr:70,sta:80,pbk:30,rbk:30,bsh:80,prs:76,tkl:76},
 NT:{wt:332,spd:55,acc:64,agi:52,str:93,foot:60,awr:70,sta:76,pbk:30,rbk:30,bsh:84,prs:66,tkl:74},
 DE:{wt:266,spd:81,acc:85,agi:77,str:77,foot:78,awr:72,sta:84,pbk:30,rbk:30,bsh:74,prs:84,tkl:74},
 LB:{wt:240,spd:84,acc:84,agi:78,str:72,foot:76,awr:76,sta:86,pbk:40,rbk:40,bsh:68,prs:68,tkl:82},
 CB:{wt:192,spd:93,acc:92,agi:90,str:52,foot:88,awr:74,sta:90,pbk:30,rbk:30,bsh:45,prs:55,tkl:62},
 S: {wt:206,spd:89,acc:88,agi:84,str:60,foot:82,awr:78,sta:88,pbk:30,rbk:30,bsh:52,prs:60,tkl:74}
};
const hash=(s,n)=>{let h=2166136261;for(const c of s+"|"+n){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return((h>>>0)%1000)/1000};
// team traits from teams.js: [4]=toughness, [5]=rage (1-10). Difficulty nudges the CPU team.
function rate(p,team,cpu,diff){
 const pos=POS[p.id]||"WR",b=PROF[pos],a={...b},tough=(team[4]-7)*1.6,rage=(team[5]-7)*1.4,dl=cpu?[-5,0,4][diff]:0;
 for(const k of["str","pbk","rbk","bsh","tkl"])a[k]+=tough;
 for(const k of["prs","acc"])a[k]+=rage;
 for(const k in a)if(k!=="wt"){a[k]=cl(Math.round(a[k]+dl+(hash(team[0]+p.id,p.num)-.5)*6),25,99)}
 a.wt=Math.round(b.wt+(hash(p.id,p.num)-.5)*14);
 p.pos=pos;p.a=a;p.sta=100;
}

// ---------- gaps ----------
function gapMap(g){
 const y=id=>{const p=g.P.find(q=>q.id===id&&q.side===g.poss);return p?p.sy:CY},C=y("C"),LG=y("OL1"),RG=y("OL2"),LT=y("OL3"),RT=y("OL4");
 const te=g.P.find(q=>q.id==="TE"&&q.side===g.poss),teIn=te&&Math.abs(te.sx-g.x0)<2.6&&Math.abs(te.sy-RT)<4.2;
 return{LA:(C+LG)/2,LB:(LG+LT)/2,LC:LT-1.4,LD:LT-3.4,RA:(C+RG)/2,RB:(RG+RT)/2,RC:teIn?(RT+te.sy)/2:RT+1.4,RD:teIn?te.sy+1.7:RT+3.4};
}
const GAPS=["LD","LC","LB","LA","RA","RB","RC","RD"];
function nearestGap(G,y){let b="LA",bd=1e9;for(const k of GAPS){const d=Math.abs(G[k]-y);if(d<bd){bd=d;b=k}}return b}

// ---------- engine state ----------
// g.L = {eng:[], G:gaps, plan, t, stats}
function snap(g,op,dp,H){
 const o=g.poss,O=id=>g.P.find(p=>p.id===id&&p.side===o),D=id=>g.P.find(p=>p.id===id&&p.side!==o);
 for(const p of g.P){p.eng=null;p.asg=null;p.free=false;p.shedT=0;p.recover=0;p.rush=null;p.lookAt=null;p.move=null}
 const G=gapMap(g);
 const L=g.L={eng:[],G,t:0,op,dp,scheme:op.scheme||(op.run?"dive":op.screen?"screen":"pass"),side:op.side||1,
  stats:{pressT:null,sackT:null,throwT:null,sheds:0,engs:0,held:0,blockWins:0,blockLoss:0,unblocked:0,hot:false},hole:null,pulls:[]};
 const olp=OL_ORDER.map(O),qb=O("QB"),rb=O("RB"),te=O("TE");
 // ---- defense: every rusher gets a gap, a path, a contain job and a plan of moves
 const rushers=g.P.filter(p=>p.side!==o&&p.job==="rush");
 for(const p of rushers){
  const gp=(dp.gap&&dp.gap[p.id])||(p.pos==="DE"?(p.sy<CY?"LD":"RD"):nearestGap(G,p.sy));
  const st=dp.stunt&&dp.stunt.find(s=>s.id===p.id);
  p.rush={gap:st?st.gap:gp,via:st&&st.via||null,delay:(st?st.delay:0)+.06+(100-p.a.acc)/100*.22,contain:(dp.contain||["DE1","DE2"]).includes(p.id)&&!st,tried:[],role:st?st.role:null};
 }
 // ---- offense
 const S=L.side,scheme=L.scheme;
 const downDL=()=>g.P.filter(p=>p.side!==o&&Math.abs(p.sx-g.x0)<2.4);
 const across=(ol,pool,used)=>{let b=null,bd=2.1;for(const d of pool){if(used.has(d))continue;const dd=Math.abs(d.sy-ol.sy);if(dd<bd){bd=dd;b=d}}return b};
 const lbNear=(y,used)=>{let b=null,bd=1e9;for(const d of g.P)if(d.side!==o&&d.pos==="LB"&&!used.has(d)){const dd=Math.abs(d.sy-y);if(dd<bd){bd=dd;b=d}}return b};
 if(scheme==="pass"||scheme==="screen"||scheme==="draw"){
  // pass protection. Count the box, then hand out man or slide assignments.
  const prot=op.prot||"man",used=new Set(),DL=downDL().sort((a,b)=>a.sy-b.sy);
  const slide=prot.startsWith("half")||prot.startsWith("slide")?(prot.endsWith("L")?-1:1):0,full=prot.startsWith("slide");
  olp.forEach((ol,i)=>{
   const pos=ol.pos,zoneSide=full||(slide<0?i<=2:slide>0?i>=2:false);
   if(slide&&zoneSide){
    // slide: own the gap on the slide side of you
    const gp=slide<0?["LC","LB","LA","RA","RB"][i]:["LB","LA","RA","RB","RC"][i];
    ol.asg={type:"zone",gap:gp};
   }else{
    let t=across(ol,DL,used);
    if(!t&&pos==="C"){t=lbNear(CY,used);if(t&&!t.rush)t=null}
    if(t){used.add(t);ol.asg={type:"man",tgt:t}}else ol.asg={type:"help"};
   }
   ol.asg.set=pos==="LT"||pos==="RT"?(op.drop>=7?"vertical":"angle"):"short";
  });
  // the back: check the side the line slid away from (or both) for a blitzer, then release
  if(rb&&!op.runOnly){
   const side=slide?-slide:0;rb.asg={type:"check",side,until:op.max?99:.95};
  }
  if(te){
   const de=g.P.find(d=>d.side!==o&&d.pos==="DE"&&d.sy>CY);
   if(op.max)te.asg={type:"man",tgt:de||null,set:"angle"};
   else if(de&&op.chip!==false&&Math.abs(te.sx-g.x0)<2.6)te.asg={type:"chip",tgt:de,until:.5};
  }
  if(op.max&&rb)rb.asg={type:"check",side:0,until:99};
  if(scheme==="screen"){L.release=.7;L.hole={x:g.x0,y:CY+S*12};if(rb)rb.asg=null}
  if(scheme==="draw"){L.convert=.6;L.hole={x:g.x0,y:G[S>0?"RA":"LA"]}}
 }else{
  // run schemes. Playside is S (+1 right, -1 left).
  const used=new Set(),DL=downDL(),ps=i=>(i-2)*S>0,bs=i=>(i-2)*S<0;
  const inGap=(ol,dir)=>DL.find(d=>!used.has(d)&&((d.sy-ol.sy)*dir>-.6)&&((d.sy-ol.sy)*dir<2.4));
  const fwd=[1,0];
  const asg=(ol,type,tgt,drive)=>{if(tgt)used.add(tgt);ol.asg={type,tgt:tgt||null,drive:drive||fwd}};
  const climb=(ol)=>{const lb=lbNear(ol.sy-S*.5,used);asg(ol,"climb",lb,unit(1,-S*.4))};
  const holeGap=(k)=>({x:g.x0,y:G[(S>0?"R":"L")+k]});
  if(scheme==="dive"||scheme==="sneak"){
   olp.forEach(ol=>{const t=across(ol,DL,used);if(t)asg(ol,scheme==="sneak"?"wedge":"drive",t,scheme==="sneak"?unit(1,(CY-ol.sy)*.15):fwd);else climb(ol)});
   L.hole=scheme==="sneak"?{x:g.x0,y:CY}:{x:g.x0,y:G[op.gap||"LA"]};
  }else if(scheme==="izone"||scheme==="ozone"||scheme==="toss"){
   const wide=scheme!=="izone",dr=unit(wide?.7:1,-S*(wide?.85:.35));
   const order=S>0?[4,3,2,1,0]:[0,1,2,3,4];
   for(const i of order){const ol=olp[i];
    if(bs(i)&&Math.abs(i-2)===2){const t=inGap(ol,S);asg(ol,"cut",t,unit(.4,-S));continue}
    const t=inGap(ol,S);if(t)asg(ol,wide?"reach":"izb",t,dr);else climb(ol)}
   L.hole=scheme==="izone"?holeGap("B"):scheme==="ozone"?holeGap("C"):{x:g.x0,y:G[S>0?"RD":"LD"]+S*3};
  }else if(scheme==="power"||scheme==="counter"||scheme==="trap"){
   const bsG=olp[2-S],bsT=olp[2-2*S],down=unit(.75,-S*.65);
   for(let i=0;i<5;i++){const ol=olp[i];if(ol===bsG||(scheme==="counter"&&ol===bsT))continue;
    if(scheme==="trap"&&i===2+S){climb(ol);continue} // the playside guard leaves the trap target alone
    if(ps(i)||i===2){const t=DL.find(d=>!used.has(d)&&(d.sy-ol.sy)*S<.8&&(d.sy-ol.sy)*S>-2.6);if(t)asg(ol,"down",t,down);else climb(ol)}
    else{const t=inGap(ol,S);asg(ol,"cut",t,unit(.4,-S))}}
   // pullers
   const emol=DL.filter(d=>!used.has(d)&&(d.sy-CY)*S>0).sort((a,b)=>(b.sy-a.sy)*S)[0];
   const trapT=DL.filter(d=>!used.has(d)&&(d.sy-CY)*S>-.5).sort((a,b)=>(a.sy-b.sy)*S)[0];
   if(scheme==="trap"){bsG.asg={type:"pull",tgt:trapT||emol||null,role:"kick",drive:unit(.3,S)};if(trapT)used.add(trapT);L.hole=holeGap("A")}
   else if(scheme==="counter"){bsG.asg={type:"pull",tgt:emol||null,role:"kick",drive:unit(.3,S)};if(emol)used.add(emol);bsT.asg={type:"pull",tgt:lbNear(CY+S*3,used),role:"lead",drive:unit(1,-S*.2)};L.hole=holeGap("B")}
   else{bsG.asg={type:"pull",tgt:lbNear(CY+S*3,used),role:"lead",drive:unit(1,-S*.2)};L.hole=holeGap("B")}
   for(const ol of[bsG,bsT])if(ol.asg&&ol.asg.type==="pull"){if(ol.asg.tgt)used.add(ol.asg.tgt);L.pulls.push(ol)}
   if(te&&scheme==="power"&&emol&&!used.has(emol)){te.asg={type:"kick",tgt:emol,drive:unit(.3,S)};used.add(emol)}
  }
  if(te&&!te.asg){const de=g.P.find(d=>d.side!==o&&d.pos==="DE"&&(d.sy-CY)*(te.sy-CY)>0);te.asg={type:scheme==="ozone"||scheme==="toss"?"reach":"drive",tgt:de&&!used.has(de)?de:lbNear(te.sy,used),drive:scheme==="ozone"||scheme==="toss"?unit(.7,-S*.8):[1,0]}}
 }
 L.qb=qb;L.rb=rb;
 if(L.hole)L.hole0={...L.hole};
}

// ---------- engagements ----------
function engage(g,b,d,kind,H){
 if(d.eng){ // join as the second blocker of a double team
  const E=d.eng;if(!E.h&&E.b!==b&&b.side!==d.side){E.h=b;b.eng=E;g.L.stats.engs++;g.L.stats.dbl=(g.L.stats.dbl||0)+1;return E}return null}
 if(b.eng||d.shedT>0&&d.lastB===b)return null;
 const ax=unit(d.x-b.x,d.y-b.y);
 const E={b,d,h:null,kind,t:0,ang:0,abs:angOf(ax),lev:0,move:null,moveT:.35+rnd()*.3,tries:0,push:0,chip:b.asg&&b.asg.type==="chip",drive:b.asg&&b.asg.drive||[1,0]};
 b.eng=d.eng=E;g.L.eng.push(E);g.L.stats.engs++;if(d.rush)d.rush.touched=true;
 if(b.pos==="RB"&&kind==="pass"&&d.pos!=="DT"&&d.pos!=="NT"&&d.pos!=="DE")g.L.stats.pickup=(g.L.stats.pickup||0)+1;
 // where around the blocker the defender starts: relative to the line from the QB through the blocker
 if(kind==="pass"){const Q=protectPt(g),out=unit(b.x-Q.x,b.y-Q.y);E.ang=cl(wrap(angOf(ax)-angOf(out)),-.95,.95)}
 b.blk=d.blk=.1;
 return E;
}
function protectPt(g){const q=g.L&&g.L.qb;return q?{x:q.x,y:q.y}:{x:g.x0-6,y:CY}}
function end(g,E,why,H){
 const L=g.L;L.eng=L.eng.filter(e=>e!==E);
 for(const p of[E.b,E.d,E.h])if(p&&p.eng===E){p.eng=null;p.lookAt=null}
 if(why==="shed"){E.d.free=true;E.d.shedT=.7;E.d.lastB=E.b;E.b.recover=.45;if(E.h)E.h.recover=.3;L.stats.sheds++;L.stats.blockLoss++;H.emit("shed",{p:E.d,b:E.b,move:E.move})}
 if(why==="release"){E.d.shedT=.35;E.d.lastB=E.b}
}
// rush moves: what each move is good against and which way it takes the rusher around the blocker
const MOVES={
 bull:{lat:0,push:1,k:"str"},speed:{lat:1,push:.2,k:"acc"},rip:{lat:.7,push:.4,k:"prs"},
 swim:{lat:-.8,push:.3,k:"prs"},spin:{lat:-1.2,push:.2,k:"agi"},club:{lat:.5,push:.5,k:"str"}
};
function pickMove(d,E,g){
 const r0=d.rush||{};if(r0.force){(r0.tried||(r0.tried=[])).push(r0.force);return r0.force}
 const pos=d.pos,r=d.rush||{},tried=r.tried||[],c=r.contain,pool=pos==="NT"?["bull","bull","club","swim"]:pos==="DT"?["bull","swim","rip","club"]:pos==="DE"?["speed","speed","rip","bull","spin"]:["rip","speed","swim"];
 let opts=pool.filter(m=>!(c&&(m==="swim"||m==="spin")));
 // counter: after a move fails, go the other way
 const last=tried[tried.length-1];if(last){const lat=MOVES[last].lat;const ctr=opts.filter(m=>Math.sign(MOVES[m].lat)!==Math.sign(lat)||m==="bull");if(ctr.length)opts=ctr}
 const m=opts[Math.floor(rnd()*opts.length)];tried.push(m);return m;
}
// one rep of hand fighting: chance the rusher wins it
function repWin(g,E,H){
 const b=E.b,d=E.d,mv=MOVES[E.move]||MOVES.bull,ba=b.a,da=d.a,pass=E.kind==="pass";
 const fat=p=>.85+.15*p.sta/100;
 let bS=(pass?ba.pbk:ba.rbk)*.6+ba.str*.2+ba.foot*.2;bS*=fat(b);
 let rS=(pass?da.prs:da.bsh)*.55+da[mv.k]*.3+da.bsh*.15;rS*=fat(d);
 // weight and leverage: heavier and lower wins the bull rush
 if(E.move==="bull")rS+=(da.wt-ba.wt)*.05;
 // set versus move: a deep vertical set is good against speed and weak against an inside counter
 const set=b.asg&&b.asg.set;
 if(set==="vertical"){if(E.move==="speed")bS+=6;if(E.move==="spin"||E.move==="swim")rS+=5}
 if(set==="angle"){if(E.move==="speed")rS+=4;if(E.move==="bull")bS+=3}
 if(E.h){bS+=(E.h.a[pass?"pbk":"rbk"])*.32}
 if(E.chip)bS+=8;
 const arcade=(g.cfgArcade??1);
 const base=pass?.05:.07;
 const p=cl(base*Math.exp((rS-bS)/9)*arcade,.01,.75);
 return rnd()<p;
}
function stepEng(g,E,dt,H){
 const L=g.L,b=E.b,d=E.d,pass=E.kind==="pass";E.t+=dt;
 const c=H.carrier(),pm=H.passMode(c);
 // a pass rusher stays a pass rusher until the ball is gone, then peels off; a chip ends on its timer
 if(E.chip&&(E.t>.35||L.t>(b.asg&&b.asg.until||.5))){b.asg={type:"route"};d.rush&&(d.rush.delay=0);return end(g,E,"release",H)}
 if(pass&&!pm){E.kind="run";}
 if(L.release&&L.t>L.release&&b.asg&&b.asg.type!=="screenRelease"&&(b.pos==="C"||b.pos==="RG"&&L.side>0||b.pos==="LG"&&L.side<0||b.pos==="RT"&&L.side>0||b.pos==="LT"&&L.side<0)){b.asg={type:"screenRelease"};return end(g,E,"release",H)}
 if(g.ball.st==="air"&&!g.ball.pitch&&E.t>.2&&rnd()<dt*3)return end(g,E,"release",H);
 // engagement state for the debug view and the animations
 E.st=E.t<.18?"engaging":E.push>.6?"driving":"sustaining";
 // hand-fighting reps
 const user=g.ctrl===d;
 E.moveT-=dt;
 if(E.moveT<=0||E.userMove){
  E.userMove=false;
  if(!E.move||E.tries>0)E.move=pickMove(d,E,g);E.tries++;
  if(repWin(g,E,H)){E.st="shedding";return shed(g,E,H)}
  E.moveT=.75+rnd()*.45;E.lev=Math.min(1,E.lev+.25);
  L.stats.held++;
  d.move=null;
 }else d.move=E.move;
 const mv=MOVES[E.move]||MOVES.bull;
 // stamina: both players tire while engaged
 for(const p of[b,d,E.h])if(p)p.sta=Math.max(40,p.sta-dt*(p===d?3.2:2.6));
 const qs=(d.a.str-b.a.str)*.03+(E.h?-.9:0);
 if(E.kind==="pass"){
  const Q=protectPt(g),out=unit(b.x-Q.x,b.y-Q.y),outS=b.y<CY?-1:1;
  // lateral work around the blocker, the blocker mirrors back toward head-up
  const lat=(user?(()=>{const [ix,iy]=H.input();return (iy*out[0]-ix*out[1])})():mv.lat*outS)*(d.rush&&d.rush.contain&&mv.lat*outS*(-outS)>0?0:1);
  E.ang+=(lat*.9*(d.a.agi/80)-E.ang*1.6*(b.a.foot/78)*(E.h?1.5:1))*dt;
  E.ang=cl(E.ang,-1.3,1.3);
  // push: the pair slides toward the quarterback (the pocket shrinks) at a rate set by strength
  const push=cl((.18+mv.push*.5+qs*(mv.push))*(E.h?.35:1),-.2,1.6);E.push=push;
  const dst=hyp(b.x-Q.x,b.y-Q.y),minD=E.b.pos==="RB"?1.2:1.6;
  const k=dst>minD?push:0;
  b.vx=-out[0]*k;b.vy=-out[1]*k;
  // the blocker also slides with the rusher's lateral work
  const perp=[-out[1],out[0]];b.vx+=perp[0]*E.ang*.9;b.vy+=perp[1]*E.ang*.9;
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  const dir=rot(out,E.ang);const nx=b.x+dir[0]*CD,ny=b.y+dir[1]*CD;
  d.vx=(nx-d.x)/dt;d.vy=(ny-d.y)/dt;d.x=nx;d.y=ny;
  if(E.h){const hd=rot(out,E.ang+(E.h.y<b.y?-1:1)*.9);E.h.x+=((d.x-hd[0]*CD)-E.h.x)*Math.min(1,dt*8);E.h.y+=((d.y-hd[1]*CD)-E.h.y)*Math.min(1,dt*8);E.h.vx=b.vx;E.h.vy=b.vy}
  if(Math.abs(E.ang)>1.18){E.st="shedding";return shed(g,E,H)}
  b.lookAt=d;d.lookAt=Q;
 }else{
  // run block: the blocker drives the defender along the scheme's drive direction; a winning defender works toward the ball
  const tgt=c||protectPt(g),want=unit(tgt.x-b.x,tgt.y-b.y),drv=E.drive;
  const bS=b.a.rbk*.6+b.a.str*.4+(E.h?E.h.a.rbk*.3:0),rS=d.a.bsh*.6+d.a.str*.4;
  const v=cl(.3+(bS-rS)*.06+(E.h?.8:0),-.6,2.4);E.push=v;
  const dir=v>=0?drv:want;
  b.vx=dir[0]*Math.abs(v);b.vy=dir[1]*Math.abs(v);b.x+=b.vx*dt;b.y+=b.vy*dt;
  // the defender sits in front of the blocker, rotating toward the drive line (blocker winning) or the ball (defender winning)
  const goal=angOf(v>=0?drv:want);E.abs+=wrap(goal-E.abs)*Math.min(1,dt*(v>=0?1.4:.9));
  const nx=b.x+Math.cos(E.abs)*CD,ny=b.y+Math.sin(E.abs)*CD;d.vx=(nx-d.x)/dt;d.vy=(ny-d.y)/dt;d.x=nx;d.y=ny;
  if(E.h){const s=E.h.y<b.y?-1:1,hp=[d.x-Math.cos(E.abs+s*.9)*CD,d.y-Math.sin(E.abs+s*.9)*CD];E.h.x+=(hp[0]-E.h.x)*Math.min(1,dt*8);E.h.y+=(hp[1]-E.h.y)*Math.min(1,dt*8);E.h.vx=b.vx;E.h.vy=b.vy;
   // combo block: the second blocker climbs to a linebacker who gets close
   const lb=g.P.find(q=>q.side===d.side&&q.pos==="LB"&&!q.eng&&hyp(q.x-E.h.x,q.y-E.h.y)<3.2);
   if(lb&&E.t>.35){const hh=E.h;E.h=null;hh.eng=null;hh.asg={type:"climb",tgt:lb,drive:unit(1,-L.side*.4)}}}
  // the ball carrier running right past: the defender can come off to make the play
  if(c&&c!==b&&!E.nearTried&&hyp(c.x-d.x,c.y-d.y)<1.6){E.nearTried=true;if(rnd()<cl(.22*Math.exp((rS-bS)/12),.05,.6))return shed(g,E,H)}
  b.lookAt=d;d.lookAt=tgt;
 }
 b.blk=d.blk=.1;if(E.h)E.h.blk=.1;
 // a stuck pair never drifts out of bounds
 for(const p of[b,d,E.h])if(p){p.x=cl(p.x,.5,119.5);p.y=cl(p.y,-1,FW+1)}
}
function shed(g,E,H){
 const b=E.b,d=E.d,mv=E.move;
 // finish the move: the rusher clears the blocker's shoulder; a won bull rush knocks the blocker back
 const Q=E.kind==="pass"?protectPt(g):(H.carrier()||protectPt(g)),to=unit(Q.x-d.x,Q.y-d.y);
 const side=Math.sign(E.ang||((d.y-b.y)||1));
 if(mv==="bull"){b.stun=.55;b.vx=to[0]*2.5;b.vy=to[1]*2.5}
 const sd=[-to[1]*side,to[0]*side];d.x+=sd[0]*.45;d.y+=sd[1]*.45;
 d.vx=to[0]*4;d.vy=to[1]*4;d.burst=.7;
 end(g,E,"shed",H);
}

// ---------- per-player AI for blockers and rushers. Returns true if it moved the player. ----------
function think(g,p,dt,H){
 const L=g.L;if(!L)return false;
 if(p.eng)return true;// engagement moves the pair
 if(p.recover>0){p.recover-=dt;H.accel(p,p.vx*.6,p.vy*.6,dt);return true}
 const o=g.poss,c=H.carrier(),pm=H.passMode(c),air=g.ball.st==="air";
 if(p.side===o)return offense(g,p,dt,H,c,pm,air);
 return defense(g,p,dt,H,c,pm,air);
}
function offense(g,p,dt,H,c,pm,air){
 const L=g.L,a=p.asg,o=g.poss;if(!a||p===c)return false;
 const s=H.spd(p),Q=protectPt(g);
 const tryEngage=(t,kind)=>{if(t&&!t.fly&&hyp(t.x-p.x,t.y-p.y)<CD+.3){engage(g,p,t,kind,H);return true}return false};
 if(a.type==="route")return false;
 if(a.type==="screenRelease"){
  // lead blocker on the screen: get to the flat and pick off the first defender in front of the back
  const rb=L.rb,tx=g.x0+2,ty=CY+L.side*11;
  let tgt=null,bd=6;for(const d of g.P)if(d.side!==o&&!d.eng&&!d.fly){const dd=hyp(d.x-(rb?rb.x+3:tx),d.y-(rb?rb.y:ty));if(dd<bd){bd=dd;tgt=d}}
  if(tgt&&L.t>L.release+.5){if(tryEngage(tgt,"run"))return true;H.steer(p,tgt.x-.8,tgt.y,s,dt);return true}
  H.steer(p,tx-(OL_ORDER.indexOf(p.id)%2)*1.2,ty-L.side*(OL_ORDER.indexOf(p.id)-2)*1.5,s,dt);return true;
 }
 // once the ball is handed off or the QB takes off, everybody run-blocks whoever is closest to the play
 const runNow=!pm&&c&&(c.id!=="QB"||g.scramble||(L.scheme==="sneak"));
 if(a.type==="check"){
  // back in protection: find a blitzer nobody has, else release into the route
  // blitzers (linebackers and defensive backs) first; a down lineman only once he's loose
  const fr=freeRushers(g).filter(d=>blockersOn(g,d)===0||a.tgt===d),bl=fr.filter(d=>d.pos==="LB"||d.pos==="CB"||d.pos==="S"),dl=L.t>.5?fr.filter(d=>!bl.includes(d)):[];
  const thr=[...bl,...dl].sort((u,v)=>hyp(u.x-Q.x,u.y-Q.y)-hyp(v.x-Q.x,v.y-Q.y))[0];
  if(runNow||air||(L.t>a.until&&!thr)){p.asg={type:"route"};return false}
  if(thr&&hyp(thr.x-Q.x,thr.y-Q.y)<9){a.tgt=thr;
   if(tryEngage(thr,"pass"))return true;
   const t=unit(thr.x-Q.x,thr.y-Q.y);H.steer(p,Q.x+t[0]*1.9,Q.y+t[1]*1.9,s*1.05,dt);return true}
  H.steer(p,Q.x+.6,Q.y+(a.side||(p.sy>CY?1:-1))*1.4,s*.6,dt);return true;
 }
 if(runNow){
  if(a.type==="pull"||a.type==="kick"||a.type==="climb"||a.type==="drive"||a.type==="down"||a.type==="reach"||a.type==="izb"||a.type==="cut"||a.type==="wedge")return runBlock(g,p,dt,H,c,a,s);
  // pass protector turned run blocker on a scramble or draw: take the nearest defender heading for the ball
  let t=null,bd=4.5;for(const d of g.P)if(d.side!==g.poss&&!d.fly&&!(d.eng&&d.eng.h)){const dd=hyp(d.x-p.x,d.y-p.y);if(dd<bd){bd=dd;t=d}}
  if(t){if(tryEngage(t,"run"))return true;H.steer(p,(t.x+c.x)/2,(t.y+c.y)/2,s,dt);return true}
  H.accel(p,p.vx*.8,p.vy*.8,dt);return true;
 }
 if(L.convert&&L.t>L.convert&&!a.converted){a.converted=true}
 if(a.type==="pull"||a.type==="kick"||a.type==="climb"||a.type==="drive"||a.type==="down"||a.type==="reach"||a.type==="izb"||a.type==="cut"||a.type==="wedge"){
  if(pm&&g.run&&!g.handed&&a.type!=="pull")return runBlock(g,p,dt,H,c,a,s);
  return runBlock(g,p,dt,H,c,a,s);
 }
 if(!pm||air){H.accel(p,p.vx*.85,p.vy*.85,dt);return true}
 // ---- pass protection
 if(a.type==="chip"){if(a.tgt&&!a.tgt.eng&&tryEngage(a.tgt,"pass"))return true;if(L.t>a.until||!a.tgt){p.asg={type:"route"};return false}H.steer(p,a.tgt.x-.3,a.tgt.y-.5,s,dt);return true}
 let tgt=null;
 if(a.type==="man"){tgt=a.tgt;if(tgt&&(!isRushing(g,tgt)||tgt.fly)){if(L.t>.45){p.asg={type:"help",set:a.set};tgt=null}}}
 else if(a.type==="zone"){
  const gy=L.G[a.gap];if(!a.tgt||!isRushing(g,a.tgt)||a.tgt.eng&&a.tgt.eng.b!==p){
   // only rushers inside this gap's window, so neighbours don't steal each other's man
   a.tgt=null;let bd=2.4;for(const d of freeRushers(g,true)){const dy=Math.abs(d.y-gy);if(dy>1.7)continue;const dd=dy+Math.max(0,d.x-g.x0-1)*.4;if(dd<bd&&blockersOn(g,d)<1){bd=dd;a.tgt=d}}}
  tgt=a.tgt;
 }
 if(a.type==="help"||(a.type==="zone"||a.type==="man")&&!tgt&&L.t>.55){
  // free blocker (or a zone/man blocker whose man dropped into coverage): an unblocked rusher first, otherwise double the closest fight
  const f=freeRushers(g).filter(d=>blockersOn(g,d)===0).sort((u,v)=>hyp(u.x-p.x,u.y-p.y)-hyp(v.x-p.x,v.y-p.y))[0];
  if(f&&hyp(f.x-p.x,f.y-p.y)<6)tgt=f;
  else{let best=null,bd=3.2;for(const E of g.L.eng)if(!E.h&&E.kind==="pass"&&E.b.side===p.side){const dd=hyp(E.d.x-p.x,E.d.y-p.y);if(dd<bd){bd=dd;best=E}}
   if(best){if(hyp(best.d.x-p.x,best.d.y-p.y)<CD+.5){engage(g,p,best.d,"pass",H);return true}H.steer(p,best.d.x-.9,best.d.y+(p.y<best.d.y?-.7:.7),s*.8,dt);return true}}
 }
 // pass set: get to the set point, then stay square between the rusher and the quarterback
 const depth=a.set==="vertical"?Math.min(3.6,L.t*5.5):a.set==="angle"?Math.min(2.2,L.t*4.5):Math.min(1.3,L.t*4);
 const outY=(p.sy-CY)*(a.set==="vertical"?.18:.08);
 let tx=p.sx-depth,ty=p.sy+outY;
 if(tgt){
  if(tryEngage(tgt,"pass"))return true;
  // aim where the rusher is going, on his quarterback side, and never step upfield to meet him
  const px=tgt.x+tgt.vx*.35,py=tgt.y+tgt.vy*.35,u=unit(Q.x-px,Q.y-py);tx=px+u[0]*CD;ty=py+u[1]*CD;
  tx=cl(Math.min(tx,p.x+.15,p.sx-depth*.6),Q.x+1.1,g.x0);
 }
 H.steer(p,tx,ty,s*(a.set==="vertical"?.95:.85),dt);
 p.lookAt=tgt||{x:p.x+5,y:p.y};
 return true;
}
function runBlock(g,p,dt,H,c,a,s){
 const L=g.L;let t=a.tgt;
 const tryEngage=(t)=>{if(t&&!t.fly&&hyp(t.x-p.x,t.y-p.y)<CD+.3){const E=engage(g,p,t,"run",H);if(E&&E.b===p)E.drive=a.drive||[1,0];return!!E}return false};
 if(t&&(t.fly||t.eng&&t.eng.b!==p&&t.eng.h))t=a.tgt=null;
 if(a.type==="pull"){
  // pulling guard or tackle: run flat behind the line to the point of attack, then turn up on the target
  const hole=L.hole||{x:g.x0,y:CY},pre=L.t<.55;
  if(pre||!t){const tx=g.x0-1.3,ty=hole.y-(a.role==="kick"?-L.side*.5:L.side*.8);if(hyp(tx-p.x,ty-p.y)>.8&&L.t<1.4){H.steer(p,tx,ty,s*1.1,dt);return true}}
  if(!t){let bd=5;for(const d of g.P)if(d.side!==p.side&&!d.eng&&!d.fly){const dd=hyp(d.x-hole.x-1.5,d.y-hole.y);if(dd<bd){bd=dd;t=d}}a.tgt=t}
  if(t){if(tryEngage(t))return true;H.steer(p,t.x-.7,t.y-(a.role==="kick"?-L.side*.6:0),s*1.1,dt);return true}
  H.steer(p,hole.x+2,hole.y,s,dt);return true;
 }
 if(a.type==="climb"&&!t){let bd=6;for(const d of g.P)if(d.side!==p.side&&(d.pos==="LB"||d.pos==="S")&&!d.eng){const dd=hyp(d.x-p.x,d.y-p.y);if(dd<bd){bd=dd;t=d}}a.tgt=t}
 if(!t){
  // no one left: help on the nearest fight or seal the closest defender
  let best=null,bd=3;for(const E of L.eng)if(!E.h&&E.b.side===p.side){const dd=hyp(E.d.x-p.x,E.d.y-p.y);if(dd<bd){bd=dd;best=E}}
  if(best){if(hyp(best.d.x-p.x,best.d.y-p.y)<CD+.45){engage(g,p,best.d,"run",H);return true}H.steer(p,best.d.x-.8,best.d.y,s,dt);return true}
  let n=null,nd=4;for(const d of g.P)if(d.side!==p.side&&!d.fly){const dd=hyp(d.x-p.x,d.y-p.y);if(dd<nd&&blockersOn(g,d)===0){nd=dd;n=d}}
  if(n){a.tgt=n;return true}
  H.steer(p,p.x+1.5,p.y,s*.6,dt);return true;
 }
 if(tryEngage(t))return true;
 // approach on the correct shoulder: reach steps playside, down blocks come from the outside
 const dv=a.drive||[1,0],tx=t.x-dv[0]*CD*.9,ty=t.y-dv[1]*CD*.9;
 H.steer(p,tx,ty,s*(a.type==="climb"?1.05:1),dt);p.lookAt=t;return true;
}
function isRushing(g,d){return d.job==="rush"||d.free||(d.x<g.x0+.5&&!d.fly)}
function blockersOn(g,d){let n=0;for(const p of g.P)if(p.side!==d.side&&p.asg&&p.asg.tgt===d)n++;if(d.eng)n=Math.max(n,d.eng.h?2:1);return n}
function freeRushers(g,any){const L=g.L;return g.P.filter(d=>d.side!==g.poss&&!d.eng&&!d.fly&&(d.job==="rush"&&L.t>=(d.rush?d.rush.delay:0)||any&&d.x<g.x0+1&&d.job==="rush"))}

function defense(g,p,dt,H,c,pm,air){
 const L=g.L;if(p.job!=="rush"||!p.rush)return false;
 if(p.shedT>0)p.shedT-=dt;
 if(p.burst>0)p.burst-=dt;
 if(!c||air||!pm)return false; // ball gone or a runner: normal pursuit takes over
 const r=p.rush,s=H.spd(p)*(p.burst>0?1.15:1);
 if(L.t<r.delay){H.accel(p,0,0,dt);return true}
 const Q=protectPt(g),gy=L.G[r.gap]??p.sy;
 // reaching the quarterback: an unblocked rusher counts as pressure from three yards
 const dq=hyp(Q.x-p.x,Q.y-p.y);
 if(dq<3&&L.stats.pressT===null)L.stats.pressT=L.t;
 // nobody assigned to him a beat after the snap: an unblocked rusher
 // a rusher who gets within two and a half yards of the passer without anyone ever touching him was unblocked
 if(!r.checked&&!r.touched&&dq<2.4){r.checked=true;L.stats.unblocked++;r.unblocked=true}
 // nobody has him a beat after the snap: the quarterback should know he's hot
 if(!r.hotChk&&L.t>r.delay+.3){r.hotChk=true;if(blockersOn(g,p)===0&&!p.eng)L.stats.hot=true}
 let tx,ty;
 if(r.via&&L.t<r.delay+.45){tx=g.x0+.2;ty=L.G[r.via]}
 else if(p.x>g.x0-.4&&!p.free){tx=g.x0-1;ty=gy}
 else if(r.contain&&dq>2.6){tx=Q.x+.5;ty=Q.y+(p.sy<CY?-2.2:2.2)}
 else{tx=Q.x+(c.vx||0)*.2;ty=Q.y+(c.vy||0)*.2}
 // a blocker in the way: the rush lane bends around his outside shoulder unless engaged
 H.steer(p,tx,ty,s*(p.free?1.05:1),dt);p.turbo=p.free&&dq<5;
 // contact with any blocker who wants him starts a fight
 for(const b of g.P){if(b.side===p.side||b.eng||b.fly||b.recover>0)continue;
  const dd=hyp(b.x-p.x,b.y-p.y);if(dd>CD+.3)continue;
  const wants=b.asg&&(b.asg.tgt===p||b.asg.type==="help"||b.asg.type==="zone"&&!b.asg.tgt);
  if(wants&&!(p.shedT>0&&p.lastB===b)){if(b.asg.type!=="help"&&b.asg.type!=="zone")b.asg.tgt=p;else b.asg.tgt=p;engage(g,b,p,"pass",H);return true}}
 return true;
}

// ---------- step: engagements and stats ----------
function step(g,dt,H){
 const L=g.L;if(!L||g.phase!=="live")return;
 L.t+=dt;
 for(const E of[...L.eng]){if(E.d.fly||E.b.fly||E.b.stun>0||E.d.stun>0){end(g,E,"release",H);continue}stepEng(g,E,dt,H)}
 const c=H.carrier(),pm=H.passMode(c);
 // a rusher who runs into a protector gets blocked: protectors react to whoever arrives, not only their assigned man
 if(pm&&c){const Q=protectPt(g);
  for(const d of g.P){if(d.side===g.poss||d.eng||d.fly||d.job!=="rush"||L.t<(d.rush?d.rush.delay:0))continue;
   let best=null,bd=CD+.35;
   for(const b of g.P){if(b.side!==g.poss||b.eng||b.fly||b.recover>0||b===c)continue;const a=b.asg;if(!a||!(a.type==="man"||a.type==="zone"||a.type==="help"||a.type==="check"&&a.tgt===d))continue;
    if(d.shedT>0&&d.lastB===b)continue;
    const dd=hyp(b.x-d.x,b.y-d.y);if(dd>=bd)continue;
    // the protector must be between the rusher and the passer, or at least level with the rusher
    if(hyp(b.x-Q.x,b.y-Q.y)>hyp(d.x-Q.x,d.y-Q.y)+.6)continue;
    const mine=a.tgt===d,busy=a.tgt&&a.tgt!==d&&!a.tgt.eng&&hyp(a.tgt.x-b.x,a.tgt.y-b.y)<2.5;
    if(busy&&!mine)continue;
    bd=dd;best=b}
   if(best){if(best.asg.tgt!==d&&best.asg.type!=="check")best.asg.tgt=d;engage(g,best,d,"pass",H)}
  }}
 if(pm&&c){
  // pressure: a free rusher within three yards of the passer, or the pocket pushed into his lap
  for(const d of g.P)if(d.side!==g.poss&&!d.fly&&hyp(d.x-c.x,d.y-c.y)<(d.eng?1.7:3)){if(L.stats.pressT===null)L.stats.pressT=L.t;break}
 }
 if(g.ball.st==="air"&&L.stats.throwT===null)L.stats.throwT=L.t;
}
function clear(g){if(g.L){for(const E of g.L.eng)for(const p of[E.b,E.d,E.h])if(p){p.eng=null;p.blk=0}g.L.eng=[]}}
// players in the same engagement don't push each other apart
function paired(a,b){return a.eng&&a.eng===b.eng}

// ---------- debug overlay ----------
const STC={approaching:"#7fd3ff",engaging:"#ffd400",sustaining:"#ffd400",driving:"#3ddc84",shedding:"#ff3d4d",free:"#ff3d4d"};
function debug(c,g,P,info){
 const L=g.L;c.save();c.lineCap="round";c.lineJoin="round";
 const line=(a,b,col,w=2,dash)=>{const p=P(a.x,a.y,a.z||0),q=P(b.x,b.y,b.z||0);if(!p||!q)return;c.strokeStyle=col;c.lineWidth=w;c.setLineDash(dash||[]);c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);c.stroke();c.setLineDash([])};
 const text=(x,y,z,s,col,sz=11)=>{const p=P(x,y,z);if(!p)return;c.font=`700 ${sz}px ui-monospace, Consolas, monospace`;c.textAlign="center";c.textBaseline="middle";c.lineWidth=3;c.strokeStyle="rgba(0,0,0,.85)";c.strokeText(s,p[0],p[1]);c.fillStyle=col;c.fillText(s,p[0],p[1])};
 const ring=(x,y,r,col,w=1.5,fill)=>{c.beginPath();for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,p=P(x+Math.cos(a)*r,y+Math.sin(a)*r,0);if(!p)continue;i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])}if(fill){c.fillStyle=fill;c.fill()}c.strokeStyle=col;c.lineWidth=w;c.stroke()};
 if(L&&g.P.length){
  // gaps on the line of scrimmage
  for(const k of GAPS){const y=L.G[k];line({x:g.x0,y:y-.4},{x:g.x0,y:y+.4},"rgba(255,255,255,.5)",2);text(g.x0+.6,y,0,k[1],"#fff",10)}
  // pocket outline through the five linemen and the passer
  const ol=OL_ORDER.map(id=>g.P.find(p=>p.id===id&&p.side===g.poss)).filter(Boolean),q=L.qb;
  if(q&&ol.length===5&&g.phase==="live"){const pts=[...ol,{x:q.x-1.2,y:ol[4].y+.5},{x:q.x-1.2,y:ol[0].y-.5}];c.beginPath();pts.forEach((p,i)=>{const s=P(p.x,p.y,0);i?c.lineTo(s[0],s[1]):c.moveTo(s[0],s[1])});c.closePath();c.fillStyle="rgba(61,220,132,.10)";c.fill();c.strokeStyle="rgba(61,220,132,.55)";c.lineWidth=1.5;c.stroke()}
  // running lane
  if(L.hole){line({x:L.hole.x-3,y:L.hole.y},{x:L.hole.x+3,y:L.hole.y},"rgba(61,220,132,.85)",5);text(L.hole.x+3.8,L.hole.y,0,"LANE","#3ddc84",10)}
 }
 for(const p of g.P){
  if(p.fly)continue;
  // collision body and velocity
  if(info.bodies)ring(p.x,p.y,BODY,p.side===g.poss?"rgba(127,211,255,.6)":"rgba(255,120,120,.6)",1);
  if(info.vel&&hyp(p.vx,p.vy)>.5)line(p,{x:p.x+p.vx*.35,y:p.y+p.vy*.35},"rgba(255,255,255,.75)",1.5);
  const a=p.asg;
  if(a&&a.tgt&&!p.eng&&g.phase==="live")line(p,a.tgt,STC.approaching,1.6,[5,4]);
  if(p.side!==g.poss&&p.rush&&g.phase==="live"&&!p.eng&&L){
   const Q=protectPt(g),gy=L.G[p.rush.gap];
   if(p.x>g.x0-.4)line(p,{x:g.x0-1,y:gy},p.free?"#ff3d4d":"rgba(255,90,90,.85)",2,[6,4]);
   line({x:Math.min(p.x,g.x0-1),y:p.x>g.x0-.4?gy:p.y},Q,"rgba(255,90,90,.55)",1.5,[3,5]);
  }
  if(p.job==="zone"&&p.zone&&g.phase!=="dead")ring(p.zone.x,p.zone.y,4.5,"rgba(127,170,255,.7)",1.2,"rgba(127,170,255,.08)");
  if(p.job==="man"&&p.mark&&g.phase==="live")line(p,p.mark,"rgba(255,200,80,.6)",1,[2,4]);
  if(p.route&&p.side===g.poss&&p.ri<p.route.length&&g.phase!=="dead"){let prev=p;for(let i=p.ri;i<p.route.length;i++){const w={x:p.sx+p.route[i][0],y:p.sy+p.route[i][1]};line(prev,w,"rgba(255,255,255,.45)",1.5,[4,4]);prev=w}}
  // short labels on the line only: position plus assignment (offense) or gap (rushers)
  if(info.labels&&(p.asg&&p.asg.type!=="route"||p.rush)&&!p.eng){const lbl=(p.pos||p.id)+(p.asg?" "+p.asg.type:"")+(p.rush?" "+p.rush.gap:"");text(p.x,p.y,2.9,lbl,p.side===g.poss?"#bfe6ff":"#ffc2c2",9)}
 }
 if(L)for(const E of L.eng){
  const col=STC[E.st]||"#ffd400";line(E.b,E.d,col,4);if(E.h)line(E.h,E.d,col,3);
  const mid={x:(E.b.x+E.d.x)/2,y:(E.b.y+E.d.y)/2};
  text(mid.x,mid.y,3.6,(E.st||"").toUpperCase()+(E.move?" · "+E.move:"")+(E.h?" · DOUBLE":""),col,10);
 }
 // the passer's pressure ring
 if(L&&L.qb&&g.phase==="live"){const q=L.qb;let near=99;for(const d of g.P)if(d.side!==g.poss&&!d.eng)near=Math.min(near,hyp(d.x-q.x,d.y-q.y));
  const col=near<2.2?"#ff3d4d":near<4?"#ffd400":"#3ddc84";ring(q.x,q.y,1.6,col,3)}
 c.restore();
 // panel
 c.save();c.fillStyle="rgba(4,9,20,.82)";const w=232,h=118;c.fillRect(10,10,w,h);c.font="600 11px ui-monospace, Consolas, monospace";c.fillStyle="#fff";c.textAlign="left";c.textBaseline="top";
 const S=L&&L.stats||{},f=v=>v==null?"–":v.toFixed(2)+"s";
 [`DEBUG  ${info.fps.toFixed(0)} fps  ${info.ms.toFixed(1)} ms`,`play ${L?L.op.n:"–"} / ${L?L.dp.n:"–"}`,`scheme ${L?L.scheme+(L.op.prot?" ("+L.op.prot+")":""):"–"}`,`t ${L?L.t.toFixed(2):"–"}  pressure ${f(S.pressT)}  throw ${f(S.throwT)}`,`engaged ${L?L.eng.length:0}  sheds ${S.sheds||0}  reps held ${S.held||0}`,`unblocked ${S.unblocked||0}  pickups ${S.pickup||0}`,"` toggles overlay"].forEach((s,i)=>c.fillText(s,18,16+i*15));
 c.restore();
}

GB.line={POS,PROF,rate,snap,think,step,clear,paired,engage,debug,gapMap,protectPt,CD,BODY};
}
