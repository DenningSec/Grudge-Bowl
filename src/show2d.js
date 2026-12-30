// show2d.js: the flat, cartoon version of the mascot showdown, used only when the browser has no WebGL.
// It follows the same timeline (cine-timeline.js), so the hits, health bars and results are the same as in 3D.
{
const GB=window.GB;
const W=960,H=540,GY=452;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,f)=>a+(b-a)*f,ease=f=>f<.5?2*f*f:1-(-2*f+2)**2/2;
const shade=(h,f)=>{h=h.replace("#","");const v=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));return"#"+v.map(x=>Math.round(f<0?x*(1+f):x+(255-x)*f).toString(16).padStart(2,"0")).join("")};

const limbCol=m=>m.k==="human"||m.k==="cheese"?(m.skin||"#e0b48c"):m.k==="robot"?"#9aa3af":m.fur;
/* ---------- poses: points in body units, facing right. Hip is at (0,-2). ---------- */
const P={
 idle:{eF:[.75,-3.0],fF:[1.2,-3.65],eB:[.35,-2.95],fB:[.85,-3.75],kF:[.65,-1.0],tF:[.85,0],kB:[-.45,-1.0],tB:[-.7,0],tilt:0},
 punch:{eF:[1.3,-3.45],fF:[2.5,-3.65],eB:[.3,-2.95],fB:[.8,-3.7],kF:[.9,-1.0],tF:[1.2,0],kB:[-.55,-1.0],tB:[-.9,0],tilt:.15},
 kick:{eF:[.55,-3.15],fF:[.95,-3.75],eB:[-.3,-3.0],fB:[-.6,-3.6],kF:[1.25,-2.25],tF:[2.7,-2.85],kB:[-.15,-1.0],tB:[-.3,0],tilt:-.2},
 upper:{eF:[.95,-3.95],fF:[1.25,-5.2],eB:[.2,-2.9],fB:[.5,-3.4],kF:[.75,-1.25],tF:[.9,0],kB:[-.4,-.9],tB:[-.7,0],tilt:.08},
 throw:{eF:[1.1,-3.45],fF:[2.0,-3.35],eB:[-.35,-3.1],fB:[-.85,-3.45],kF:[.95,-1.0],tF:[1.3,0],kB:[-.6,-1.0],tB:[-1.0,0],tilt:.12},
 wind:{eF:[-.3,-4.1],fF:[-.5,-5.0],eB:[-.4,-3.9],fB:[-.4,-4.9],kF:[.65,-1.0],tF:[.9,0],kB:[-.5,-1.0],tB:[-.8,0],tilt:-.2},
 smash:{eF:[1.2,-3.9],fF:[1.9,-3.3],eB:[1.1,-3.8],fB:[1.8,-3.2],kF:[.95,-1.0],tF:[1.3,0],kB:[-.6,-1.0],tB:[-1.0,0],tilt:.3},
 hit:{eF:[.1,-4.0],fF:[.5,-4.6],eB:[-.6,-3.6],fB:[-1.0,-4.2],kF:[.5,-1.0],tF:[.8,0],kB:[-.6,-1.0],tB:[-.9,0],tilt:-.4},
 dizzy:{eF:[.4,-2.9],fF:[.6,-2.2],eB:[-.3,-2.9],fB:[-.4,-2.2],kF:[.4,-1.0],tF:[.5,0],kB:[-.4,-1.0],tB:[-.5,0],tilt:-.1},
 win:{eF:[.75,-4.4],fF:[.7,-5.4],eB:[-.65,-4.4],fB:[-.6,-5.4],kF:[.5,-1.0],tF:[.7,0],kB:[-.5,-1.0],tB:[-.7,0],tilt:0}
};
const mix=(a,b,f)=>{const o={};for(const k in a)o[k]=Array.isArray(a[k])?[lerp(a[k][0],b[k][0],f),lerp(a[k][1],b[k][1],f)]:lerp(a[k],b[k],f);return o};

let ctx,D,T=0;
const emb=Array.from({length:40},(_,i)=>[(i*379)%W,(i*211)%H,((i*73)%100)/100]);
const STRIKE={jab:"punch",lead:"punch",low:"kick",cross:"punch",combo:"punch",hook:"punch",upper:"upper",kick:"kick",spin:"kick",fly:"punch",ram:"punch",smash:"smash",ability:"throw",finisher:"throw"};
/* ---------- fighter state at story time s ---------- */
function fighters(e,s){
 const u=s-e.s0,B=[320,640],S=[0,1].map(i=>({x:B[i],pose:P.idle,face:i?-1:1,rot:0,lift:0,prop:null}));
 for(const k of[0,1])S[k].lift=Math.abs(Math.sin(T*5+k))*.05;
 if(e.k==="open"){S[0].x=-300;S[1].x=1260}
 if(e.k==="introA"||e.k==="introB"){const i=e.i,q=ease(Math.min(1,u/2.6));S[i].x=lerp(i?1260:-300,480,q);if(u>3.8&&u<5.2)S[i].pose=P.win;S[1-i].x=-999}
 if(e.k==="face"){S[0].x=lerp(300,410,ease(Math.min(1,u/1.6)));S[1].x=960-S[0].x}
 if(e.k==="tape"){S[0].x=170;S[1].x=790}
 if(e.k==="x"){
  for(const h of e.hits){const a=S[h.by],d=S[1-h.by],w=s-h.s,dir=h.by?-1:1,far=h.mv==="ability"||h.mv==="finisher",st=P[STRIKE[h.mv]]||P.punch;
   if(w<-.6||w>1.3)continue;const go=w<0?ease(cl((w+.45)/.35,0,1)):1-ease(cl((w-.25)/.5,0,1));if(!far)a.x=lerp(a.x,d.x-dir*(h.mv==="low"||h.mv==="kick"||h.mv==="spin"?150:112),go);
   a.pose=w<0?mix(h.mv==="smash"||far?P.wind:P.idle,st,cl((w+.18)/.18,0,1)):mix(st,P.idle,cl((w-.2)/.25,0,1));if(e.prop&&h.mv==="smash"&&w<.1)a.prop=e.prop;
   if(w>=0&&h.kind!=="block"&&h.kind!=="whiff"){const k=h.kind==="ko"?1:1-cl((w-.5)/.4,0,1),big=h.tier>1;d.pose=mix(P.idle,P.hit,k);d.x+=dir*(big?95:40)*ease(cl(w/.25,0,1))*k;
    if(big&&(e.down||h.kind==="ko")){const g=cl(w/.5,0,1);d.lift=Math.sin(g*Math.PI)*1.5;d.rot=-dir*Math.PI/2*g*(h.kind==="ko"?1:1-cl((w-.85)/.4,0,1))}}
   if(h.kind==="whiff"&&Math.abs(w)<.25)d.x+=dir*60*(1-Math.abs(w)/.25)}
 }
 if(e.k==="rend"||e.k==="winner"||e.k==="cele"||e.k==="stats"){if(e.w>=0){const w=S[e.w],l=S[1-e.w];w.pose=P.win;l.rot=l.face*Math.PI/2;l.pose=P.hit;l.x-=l.face*60;if(e.k!=="rend"){w.x=480;l.x=-999;w.lift=Math.max(0,Math.sin(T*6))*.4}}else for(const q of S)q.pose=e.draw?P.win:P.dizzy}
 return S;
}
function draw(c,data,e,s,t){ // e: event being shown (the replayed one during a replay)
 ctx=c;D=data;T=t;const S=fighters(e,s);stage();
 for(const h of e.hits||[])if((h.mv==="ability"||h.mv==="finisher")&&s>h.s-.35&&s<h.s){const a=S[h.by],d=S[1-h.by];orb(lerp(a.x+a.face*80,d.x,(s-h.s+.35)/.35),GY-150,D.colors[h.by],D.T[h.by][3])}
 for(const i of[0,1])drawFighter(i,S[i]);
 for(const h of e.hits||[])if(h.kind!=="whiff"&&s>=h.s&&s<h.s+.25){const d=S[1-h.by];spark(d.x-d.face*30,GY-160,(s-h.s)/.25)}
}
function stage(){
 const c=ctx,now=T;
 const sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,"#07030c");sky.addColorStop(.45,"#1a0612");sky.addColorStop(.75,"#2a0d0d");sky.addColorStop(1,"#0b0508");c.fillStyle=sky;c.fillRect(0,0,W,H);
 const mg=c.createRadialGradient(480,170,10,480,170,150);mg.addColorStop(0,"rgba(255,90,60,.9)");mg.addColorStop(.35,"rgba(200,30,30,.55)");mg.addColorStop(1,"rgba(120,0,0,0)");c.fillStyle=mg;c.beginPath();c.arc(480,170,150,0,7);c.fill();
 c.fillStyle="#ff5a3c";c.beginPath();c.arc(480,170,46,0,7);c.fill();
 c.fillStyle="#12070d";c.beginPath();c.moveTo(0,310);for(let x=0;x<=W;x+=40)c.lineTo(x,262+Math.sin(x*.02)*10-(x>300&&x<660?30:0));c.lineTo(W,340);c.lineTo(0,340);c.fill();
 for(let i=0;i<70;i++){const x=(i*137)%W,y=272+((i*53)%50);c.fillStyle=`rgba(255,${120+((i*31)%100)},60,${.25+.25*Math.sin(now*3+i)})`;c.fillRect(x,y,2,2)}
 for(const x of[250,710,70,890]){const near=x<100||x>860,w=near?90:54,top=near?120:200;
  const pg=c.createLinearGradient(x-w/2,0,x+w/2,0);pg.addColorStop(0,"#2b2530");pg.addColorStop(.5,"#4a4250");pg.addColorStop(1,"#1d1822");c.fillStyle=pg;c.fillRect(x-w/2,top,w,GY-top);
  c.fillStyle="#1a1520";for(let y=top+30;y<GY;y+=34)c.fillRect(x-w/2,y,w,3);
  c.fillStyle="#3a3240";c.fillRect(x-w/2-8,top-14,w+16,16);
  const tc=D.colors[x<480?0:1];c.fillStyle=tc;c.beginPath();c.moveTo(x-w/2+8,top+8);c.lineTo(x+w/2-8,top+8);c.lineTo(x+w/2-8,top+(near?150:100));c.lineTo(x,top+(near?130:85));c.lineTo(x-w/2+8,top+(near?150:100));c.fill();
  const fy=top-26,fl=1+Math.sin(now*17+x)*.15+Math.sin(now*29+x)*.1;
  const tg=c.createRadialGradient(x,fy,2,x,fy,90*fl);tg.addColorStop(0,"rgba(255,190,80,.55)");tg.addColorStop(1,"rgba(255,90,20,0)");c.fillStyle=tg;c.fillRect(x-100,fy-100,200,200);
  c.fillStyle="#ffb43a";c.beginPath();c.ellipse(x,fy,9*fl,18*fl,0,0,7);c.fill();c.fillStyle="#fff2b0";c.beginPath();c.ellipse(x,fy+5,4,8*fl,0,0,7);c.fill()}
 const fg=c.createLinearGradient(0,GY-30,0,H);fg.addColorStop(0,"#2b2229");fg.addColorStop(1,"#0d0a0d");c.fillStyle=fg;c.fillRect(0,GY-20,W,H-GY+20);
 c.strokeStyle="rgba(255,120,80,.12)";c.lineWidth=1;for(let i=-10;i<=10;i++){c.beginPath();c.moveTo(480+i*40,GY-20);c.lineTo(480+i*130,H);c.stroke()}
 c.beginPath();c.moveTo(0,GY+20);c.lineTo(W,GY+20);c.moveTo(0,GY+55);c.lineTo(W,GY+55);c.stroke();
 for(const m of emb){c.fillStyle=`rgba(255,${120+m[2]*100},40,${.5*m[2]+.2})`;c.fillRect(m[0]+Math.sin(now+m[2]*9)*9,(((m[1]-now*(36+m[2]*40))%H)+H)%H,2.5,2.5)}
 const fog=c.createLinearGradient(0,GY-90,0,GY+10);fog.addColorStop(0,"rgba(120,60,70,0)");fog.addColorStop(1,"rgba(120,60,70,.25)");c.fillStyle=fog;c.fillRect(0,GY-90,W,100);
}
function drawFighter(i,s){
 if(s.x<-200||s.x>W+200)return;
 const c=ctx,t=D.T[i],m=D.M[i],c1=t[2]==="#000000"?"#1c1c1c":t[2],c2=t[3]==="#000000"?"#a5acaf":t[3],u=41*(m.big||1),p=s.pose,face=s.face,limb=limbCol(m);
 const X=v=>v*u,Y=v=>v*u;
 c.save();c.translate(s.x,GY);
 c.fillStyle="rgba(0,0,0,.45)";c.beginPath();c.ellipse(0,4,u*1.4*(1-Math.min(.6,s.lift/4)),u*.28,0,0,7);c.fill();
 c.translate(0,-s.lift*u);
 if(s.rot){c.translate(0,-u*1.6);c.rotate(s.rot);c.translate(0,u*1.6)}
 c.scale(face,1);
 c.lineCap="round";c.lineJoin="round";
 const seg=(a,b,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.lineTo(X(b[0]),Y(b[1]));c.stroke()};
 const boot=pt=>{c.fillStyle="#141414";c.beginPath();c.ellipse(X(pt[0]+.2),Y(pt[1])-u*.08,u*.36,u*.18,0,0,7);c.fill()};
 const fist=(pt,col)=>{c.fillStyle=col;c.strokeStyle="rgba(0,0,0,.6)";c.lineWidth=2;c.beginPath();c.arc(X(pt[0]),Y(pt[1]),u*.3,0,7);c.fill();c.stroke()};
 const pants=shade(c2,-.05);
 seg([-.15,-2],p.kB,u*.5,shade(pants,-.35));seg(p.kB,p.tB,u*.42,shade(pants,-.35));boot(p.tB);
 c.save();c.translate(0,-2*u);c.rotate(p.tilt);c.translate(0,2*u);
 seg([-.05,-3.55],p.eB,u*.42,shade(limb,-.3));seg(p.eB,p.fB,u*.36,shade(limb,-.3));fist(p.fB,shade(c2,-.3));
 c.restore();
 seg([.15,-2],p.kF,u*.52,pants);seg(p.kF,p.tF,u*.44,pants);boot(p.tF);
 c.save();c.translate(0,-2*u);c.rotate(p.tilt);c.translate(0,2*u);
 const tg=c.createLinearGradient(X(-.8),0,X(.9),0);tg.addColorStop(0,shade(c1,-.4));tg.addColorStop(.5,c1);tg.addColorStop(1,shade(c1,.25));
 c.fillStyle=tg;c.strokeStyle="rgba(0,0,0,.7)";c.lineWidth=2.5;
 c.beginPath();c.moveTo(X(-.75),Y(-3.75));c.quadraticCurveTo(X(0),Y(-4.15),X(.85),Y(-3.75));c.lineTo(X(.55),Y(-2.0));c.lineTo(X(-.5),Y(-2.0));c.closePath();c.fill();c.stroke();
 c.fillStyle=c2;c.fillRect(X(-.5),Y(-2.25),X(1.05),Y(.2));
 c.save();c.scale(face,1);c.font=`700 ${u*.8}px 'Chakra Petch', Impact, sans-serif`;c.textAlign="center";c.textBaseline="middle";c.lineWidth=3;c.strokeStyle="#000";const num=i?"2":"1";c.strokeText(num,face*X(.05),Y(-3.0));c.fillStyle=c2;c.fillText(num,face*X(.05),Y(-3.0));c.restore();
 head(m,c1,c2,X(.2),Y(-4.55),u*.72);
 if(s.prop==="chair"){c.save();c.translate(X(p.fF[0]),Y(p.fF[1]));c.rotate(p===P.smash?.6:-.5);c.strokeStyle="#7d8594";c.lineWidth=5;c.fillStyle="#b8c0cc";c.fillRect(-u*.8,-u*1.8,u*1.6,u*1.0);c.strokeRect(-u*.8,-u*1.8,u*1.6,u*1.0);c.fillRect(-u*.85,-u*.65,u*1.7,u*.28);c.beginPath();c.moveTo(-u*.7,-u*.4);c.lineTo(-u*.8,u*.6);c.moveTo(u*.7,-u*.4);c.lineTo(u*.8,u*.6);c.stroke();c.restore()}
 if(s.prop==="cooler"){c.save();c.translate(X(p.fF[0]),Y(p.fF[1])-u*.5);c.rotate(p===P.smash?1.5:-.2);const cg=c.createLinearGradient(-u*.7,0,u*.7,0);cg.addColorStop(0,"#ffb04d");cg.addColorStop(.5,"#ff8a1a");cg.addColorStop(1,"#c95f00");c.fillStyle=cg;c.beginPath();c.roundRect(-u*.7,-u,u*1.4,u*1.6,8);c.fill();c.fillStyle="#fff";c.fillRect(-u*.76,-u*1.16,u*1.52,u*.24);c.restore()}
 seg([.25,-3.6],p.eF,u*.46,limb);seg(p.eF,p.fF,u*.4,limb);fist(p.fF,c2);
 c.restore();
 c.restore();
 if(s.pose===P.dizzy){const now=T;for(let k=0;k<4;k++){const a=now*4+k*1.57,sx=s.x+Math.cos(a)*u*.9,sy=GY-u*5.6+Math.sin(a)*u*.25;star(sx,sy,u*.2)}}
}
function star(x,y,r){const c=ctx;c.fillStyle="#ffd400";c.strokeStyle="#000";c.lineWidth=1.5;c.beginPath();for(let k=0;k<10;k++){const rr=k%2?r*.45:r,a=k/10*6.283-1.57;c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}c.closePath();c.fill();c.stroke()}
/* Mascot heads, centered at (x,y), facing right */
function head(m,c1,c2,x,y,r){
 const c=ctx;c.save();c.translate(x,y);c.lineWidth=2.5;c.strokeStyle="rgba(0,0,0,.75)";
 const ol=()=>{c.lineWidth=2.5;c.strokeStyle="rgba(0,0,0,.75)"};
 const eye=(ex,ey,s=1)=>{c.fillStyle="#fff";c.beginPath();c.ellipse(ex,ey,r*.16*s,r*.13*s,0,0,7);c.fill();c.fillStyle="#d50a0a";c.beginPath();c.arc(ex+r*.05,ey,r*.07*s,0,7);c.fill();
  c.strokeStyle="#000";c.lineWidth=r*.1;c.beginPath();c.moveTo(ex-r*.2,ey-r*.24);c.lineTo(ex+r*.22,ey-r*.1);c.stroke();ol()};
 const ball=col=>{const g=c.createRadialGradient(-r*.3,-r*.35,2,0,0,r*1.1);g.addColorStop(0,shade(col,.3));g.addColorStop(1,shade(col,-.3));return g};
 if(m.k==="animal"){
  if(m.mane){c.fillStyle=m.mane;c.beginPath();for(let k=0;k<14;k++){const a=k/14*6.283,rr=r*(k%2?1.25:1.5);c.lineTo(Math.cos(a)*rr-r*.1,Math.sin(a)*rr)}c.fill()}
  if(m.ear==="round"){c.fillStyle=m.fur;for(const ex of[-.55,.25]){c.beginPath();c.arc(r*ex,-r*.85,r*.32,0,7);c.fill();c.stroke()}}
  if(m.ear==="point"){c.fillStyle=m.fur;for(const ex of[-.6,.15]){c.beginPath();c.moveTo(r*ex-r*.25,-r*.6);c.lineTo(r*ex,-r*1.35);c.lineTo(r*ex+r*.28,-r*.6);c.fill();c.stroke()}}
  c.fillStyle=ball(m.fur);c.beginPath();c.arc(0,0,r,0,7);c.fill();c.stroke();
  if(m.ear==="flop"){c.fillStyle=shade(m.fur,-.35);c.beginPath();c.ellipse(-r*.75,r*.1,r*.28,r*.6,.3,0,7);c.fill();c.stroke()}
  if(m.horns){c.strokeStyle="#e9dfc8";c.lineWidth=r*.22;c.beginPath();c.moveTo(-r*.3,-r*.75);c.quadraticCurveTo(-r*.9,-r*1.1,-r*.6,-r*1.5);c.moveTo(r*.3,-r*.8);c.quadraticCurveTo(r*.9,-r*1.15,r*.75,-r*1.55);c.stroke();ol()}
  if(m.stripes){c.strokeStyle="#111";c.lineWidth=r*.12;for(const a of[-.6,-.2,.2]){c.beginPath();c.moveTo(r*a,-r*.98);c.lineTo(r*a+r*.08,-r*.55);c.stroke()}ol()}
  c.fillStyle=m.snout;c.beginPath();c.ellipse(r*.65,r*.3,r*.55,r*.4,0,0,7);c.fill();c.stroke();
  c.fillStyle="#111";c.beginPath();c.ellipse(r*1.05,r*.15,r*.16,r*.12,0,0,7);c.fill();
  c.fillStyle="#fff";c.beginPath();c.moveTo(r*.55,r*.55);c.lineTo(r*.65,r*.82);c.lineTo(r*.75,r*.55);c.fill();
  eye(r*.3,-r*.25);
 }else if(m.k==="horse"){
  c.fillStyle=m.mane;c.beginPath();c.moveTo(-r*.2,-r*1.0);for(let k=0;k<6;k++){c.lineTo(-r*.95-k*r*.08,-r*.7+k*r*.33);c.lineTo(-r*.55-k*r*.08,-r*.55+k*r*.33)}c.lineTo(-r*.3,r*.8);c.fill();
  c.fillStyle=m.fur;c.beginPath();c.moveTo(-r*.25,-r*.8);c.lineTo(-r*.05,-r*1.4);c.lineTo(r*.15,-r*.8);c.fill();c.stroke();
  c.fillStyle=ball(m.fur);c.beginPath();c.ellipse(0,0,r*.85,r,0,0,7);c.fill();c.stroke();
  c.fillStyle=m.snout;c.beginPath();c.ellipse(r*.75,r*.45,r*.7,r*.45,.25,0,7);c.fill();c.stroke();
  c.fillStyle="#111";c.beginPath();c.ellipse(r*1.2,r*.4,r*.08,r*.12,0,0,7);c.fill();
  c.fillStyle="#fff";c.fillRect(r*.1,-r*.95,r*.25,r*.9);
  eye(r*.25,-r*.25);
 }else if(m.k==="bird"){
  c.fillStyle=m.head;c.beginPath();c.moveTo(-r*.4,-r*.8);for(let k=0;k<5;k++){c.lineTo(-r*1.3,-r*.6+k*r*.25);c.lineTo(-r*.7,-r*.45+k*r*.25)}c.lineTo(-r*.5,r*.6);c.fill();
  c.fillStyle=ball(m.head);c.beginPath();c.arc(0,0,r,0,7);c.fill();c.stroke();
  if(m.face){c.fillStyle=m.face;c.beginPath();c.ellipse(r*.35,0,r*.5,r*.6,0,0,7);c.fill()}
  c.fillStyle=m.beak;c.beginPath();c.moveTo(r*.65,-r*.25);c.quadraticCurveTo(r*1.7,-r*.15,r*1.55,r*.45);c.lineTo(r*.7,r*.35);c.closePath();c.fill();c.stroke();
  eye(r*.3,-r*.3);
 }else if(m.k==="cheese"){
  c.fillStyle="#e3b48a";c.beginPath();c.ellipse(r*.15,r*.45,r*.75,r*.65,0,0,7);c.fill();c.stroke();
  eye(r*.45,r*.3,.9);c.strokeStyle="#5a1a1a";c.lineWidth=r*.08;c.beginPath();c.moveTo(r*.4,r*.8);c.lineTo(r*.8,r*.72);c.stroke();ol();
  c.fillStyle=m.fur;c.beginPath();c.moveTo(-r*1.15,-r*.05);c.lineTo(r*1.25,-r*.05);c.lineTo(r*1.0,-r*.5);c.lineTo(-r*.8,-r*1.55);c.closePath();c.fill();c.stroke();
  c.fillStyle="#d9a50e";for(const[hx,hy,hr]of[[-.45,-.55,.14],[.0,-.3,.1],[.55,-.28,.11],[-.75,-.25,.08]]){c.beginPath();c.arc(r*hx,r*hy,r*hr,0,7);c.fill()}
 }else if(m.k==="robot"){
  c.fillStyle=ball(m.fur);c.beginPath();c.roundRect(-r*.9,-r,r*1.9,r*1.9,r*.3);c.fill();c.stroke();
  c.fillStyle="#222";c.fillRect(-r*.2,-r*.5,r*1.1,r*.45);c.fillStyle="#ff2a2a";c.fillRect(r*.05,-r*.42,r*.7,r*.28);
  c.fillStyle="#ffb612";c.fillRect(-r*.9,r*.35,r*1.9,r*.16);
  for(const[bx,by]of[[-.7,-.8],[.8,-.8],[-.7,.75],[.8,.75]]){c.fillStyle="#555";c.beginPath();c.arc(r*bx,r*by,r*.07,0,7);c.fill()}
  c.strokeStyle="#bbb";c.beginPath();c.moveTo(0,-r);c.lineTo(0,-r*1.4);c.stroke();c.fillStyle="#ff2a2a";c.beginPath();c.arc(0,-r*1.45,r*.1,0,7);c.fill();
 }else{
  if(m.beard){c.fillStyle=m.beard;c.beginPath();c.ellipse(r*.2,r*.55,r*.85,r*.75,0,0,7);c.fill()}
  c.fillStyle=ball(m.skin);c.beginPath();c.arc(0,0,r,0,7);c.fill();c.stroke();
  if(m.beard){c.fillStyle=m.beard;c.beginPath();c.moveTo(-r*.5,r*.2);c.quadraticCurveTo(r*.3,r*1.6,r*.95,r*.25);c.quadraticCurveTo(r*.4,r*.55,-r*.5,r*.2);c.fill()}
  c.fillStyle=shade(m.skin,-.2);c.beginPath();c.ellipse(r*.95,r*.05,r*.16,r*.2,0,0,7);c.fill();
  c.strokeStyle="#5a1a1a";c.lineWidth=r*.08;c.beginPath();c.moveTo(r*.35,r*.5);c.lineTo(r*.8,r*.45);c.stroke();ol();
  eye(r*.4,-r*.15);
  if(m.hat==="cowboy"){c.fillStyle="#e8e2d0";c.beginPath();c.ellipse(0,-r*.7,r*1.5,r*.28,-.08,0,7);c.fill();c.stroke();c.beginPath();c.roundRect(-r*.7,-r*1.55,r*1.4,r*.9,r*.25);c.fill();c.stroke();c.fillStyle=c1;c.fillRect(-r*.7,-r*.9,r*1.4,r*.18)}
  if(m.hat==="pirate"){c.fillStyle="#111";c.beginPath();c.arc(0,-r*.1,r*1.02,Math.PI,0);c.fill();c.beginPath();c.moveTo(-r*.95,-r*.2);c.lineTo(-r*1.5,r*.3);c.lineTo(-r*1.2,-r*.1);c.fill();
   c.beginPath();c.ellipse(r*.42,-r*.12,r*.22,r*.2,0,0,7);c.fill();c.strokeStyle="#111";c.lineWidth=r*.06;c.beginPath();c.moveTo(-r*.6,-r*.6);c.lineTo(r*.9,r*.15);c.stroke();ol();
   c.fillStyle="#fff";c.beginPath();c.arc(-r*.15,-r*.6,r*.16,0,7);c.fill();c.fillRect(-r*.28,-r*.5,r*.26,r*.1)}
  if(m.hat==="miner"){c.fillStyle="#c9a227";c.beginPath();c.arc(0,-r*.2,r*1.05,Math.PI,0);c.fill();c.stroke();c.fillRect(-r*1.15,-r*.25,r*2.4,r*.16);c.fillStyle="#fff7c0";c.beginPath();c.arc(r*.5,-r*.75,r*.2,0,7);c.fill();c.stroke()}
  if(m.hat==="tricorn"){c.fillStyle="#f2f2f2";c.beginPath();c.ellipse(-r*.85,r*.2,r*.25,r*.4,0,0,7);c.fill();
   c.fillStyle="#1d2a52";c.beginPath();c.moveTo(-r*1.3,-r*.45);c.quadraticCurveTo(0,-r*1.8,r*1.3,-r*.45);c.quadraticCurveTo(0,-r*.85,-r*1.3,-r*.45);c.fill();c.stroke();c.fillStyle="#fff";c.beginPath();c.arc(r*.6,-r*.85,r*.12,0,7);c.fill()}
  if(m.hat==="pilot"){c.fillStyle="#5a3a1e";c.beginPath();c.arc(0,-r*.05,r*1.05,Math.PI*.95,.15);c.fill();c.stroke();c.fillStyle="#7fd3ff";c.strokeStyle="#333";c.lineWidth=r*.1;
   for(const gx of[.15,.6]){c.beginPath();c.arc(r*gx,-r*.55,r*.2,0,7);c.fill();c.stroke()}ol()}
  if(m.hat==="viking"){c.fillStyle="#9aa3b0";c.beginPath();c.arc(0,-r*.15,r*1.05,Math.PI,0);c.fill();c.stroke();c.fillRect(-r*.08,-r*.2,r*.16,r*.6);
   c.fillStyle="#f3ead8";for(const s of[-1,1]){c.beginPath();c.moveTo(s*r*.8,-r*.6);c.quadraticCurveTo(s*r*1.6,-r*.9,s*r*1.4,-r*1.7);c.quadraticCurveTo(s*r*1.2,-r*1.0,s*r*.6,-r*.9);c.fill();c.stroke()}}
  if(m.hat==="none"){c.fillStyle="#3b2414";c.beginPath();c.arc(-r*.1,-r*.35,r*.85,Math.PI*1.05,-.3);c.fill();c.strokeStyle="#000";c.lineWidth=r*.14;c.beginPath();c.moveTo(r*.05,-r*.42);c.lineTo(r*.75,-r*.38);c.stroke();ol()}
 }
 c.restore();
}
function orb(x,y,col,col2){const c=ctx,g=c.createRadialGradient(x,y,2,x,y,46);g.addColorStop(0,"#fff");g.addColorStop(.3,col2==="#000000"?"#ddd":col2);g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.beginPath();c.arc(x,y,46,0,7);c.fill();
 c.strokeStyle=col;c.lineWidth=3;const a0=T*10;for(let k=0;k<3;k++){c.beginPath();c.arc(x,y,20+k*8,a0+k,a0+k+2);c.stroke()}}
function ball(x,y,rot,col){const c=ctx;c.save();c.translate(x,y);c.rotate(rot);const g=c.createRadialGradient(-8,-8,2,0,0,46);g.addColorStop(0,"#c37a3e");g.addColorStop(1,"#5a2a0e");c.fillStyle=g;c.shadowColor=col;c.shadowBlur=30;c.beginPath();c.ellipse(0,0,46,28,0,0,7);c.fill();c.shadowBlur=0;
 c.strokeStyle="#fff";c.lineWidth=4;c.beginPath();c.moveTo(-14,0);c.lineTo(14,0);for(let k=-10;k<=10;k+=5){c.moveTo(k,-5);c.lineTo(k,5)}c.stroke();c.restore()}
function spark(x,y,g){const c=ctx,s=(1-g)*1.2+.4;c.save();c.translate(x,y);c.scale(s,s);c.globalAlpha=1-g;c.fillStyle="#fff6b0";c.beginPath();for(let k=0;k<16;k++){const r=k%2?14:44,a=k/16*6.283+g;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.fill();c.restore()}
GB.show2d={draw};
}
