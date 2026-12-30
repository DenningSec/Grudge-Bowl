// Grudge Bowl animation lab: a practice room for the skeletal animation system (anim.js).
// Every state plays here on the real player rigs, driven by scripted inputs shaped exactly like the game's simulation
// (positions, velocities, engagements and the same events r3d.js forwards), with foot-contact and hand-target markers.
// "Check all" steps every scenario at 60 frames a second and measures foot sliding, turf contact, chest overlap,
// joint jumps and how close the hands land to their targets. Open it with #animlab, the button in the practice panel,
// or GB.animlab.open(). Nothing here touches the game's simulation.
(()=>{
"use strict";
const GB=window.GB=window.GB||{},TH=window.THREE;if(!TH)return;
const PI=Math.PI,hyp=Math.hypot,cl=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const CY=53.3/2,wx=y=>y-CY,wz=x=>60-x,CD=1.05;
const IDS=["QB","C","OL1","OL2","OL3","OL4","TE","WR1","WR2","SL","RB","R1","R2","DE1","DE2","LB1","LB2","LB3","CB1","CB2","S","S2"];
const NUM=[7,55,64,66,71,76,88,11,84,15,28,93,97,91,99,54,50,52,24,21,31,33];

// ---------- scenario helpers ----------
function mk(slot,x,y){return{slot,id:IDS[slot],side:slot<11?0:1,num:NUM[slot],x,y,vx:0,vy:0,fly:null,dive:0,spin:0,stun:0,blk:0,turbo:false,eng:null,lookAt:null,asg:null}}
function go(p,vx,vy,dt){p.vx=vx;p.vy=vy;p.x+=vx*dt;p.y+=vy*dt}
function toward(p,tx,ty,s,dt){const dx=tx-p.x,dy=ty-p.y,d=hyp(dx,dy);if(d<1e-3){go(p,0,0,dt);return 0}const v=Math.min(s,d/dt);go(p,dx/d*v,dy/d*v,dt);return d}
function engage(b,d,kind,move){const E={b,d,h:null,kind,move,st:"engaging",push:.3,ang:0,lev:0,t:0};b.eng=d.eng=E;b.blk=d.blk=.1;return E}
function unengage(E){for(const p of[E.b,E.d,E.h])if(p&&p.eng===E){p.eng=null;p.blk=0}}
// keep an engaged pair at the game's contact distance, like line.js does
function pair(E,ang){const b=E.b,d=E.d,a=Math.atan2(d.y-b.y,d.x-b.x)+(ang||0)*.02;const nx=b.x+Math.cos(a)*CD,ny=b.y+Math.sin(a)*CD;d.vx=b.vx;d.vy=b.vy;d.x=nx;d.y=ny}
const air=(S,fx,fy,tx,ty,T,z,hi)=>{S.v.ball={st:"air",fx,fy,tx,ty,x:fx,y:fy,z:z||0,hi:hi||0,t:0,T,h:null,pitch:false}};
const hold=(S,p)=>{S.v.ball={st:"held",h:p};S.v.carrier=p};

// each scenario: cast (rig slots and field spots), dur, step(S,t,dt) moves the players and fires events
const SC=[
 {g:"Stances",id:"stances",n:"Pre-snap stances, every position",dur:3,cast:[[0,45,CY],[1,49,CY],[2,48.8,CY-2.3],[6,48.5,CY+7.3],[7,49,CY-12],[10,45,CY+3],[11,51,CY-1.2],[13,51,CY+5.5],[15,54,CY-2],[18,51.2,CY-12],[20,60,CY+2]],pre:99},
 {g:"Stances",id:"snap",n:"Snap and get-off: center, guards, tackles against a four-man line",dur:2.6,cast:[[1,49,CY],[2,48.8,CY-2.3],[3,48.8,CY+2.3],[4,48.5,CY-4.6],[5,48.5,CY+4.6],[0,45,CY],[11,50.6,CY-1.3],[12,50.6,CY+1.3],[13,50.6,CY-5.6],[14,50.6,CY+5.6]],pre:1,
  step(S,t,dt){for(const p of S.P){if(p.side===0&&p.id!=="QB"){if(t<1.5)go(p,-1.1,0,dt);else go(p,0,0,dt)}else if(p.side===1){if(t<1.4)go(p,-2.2,0,dt);else go(p,0,0,dt)}else go(p,t<1.9?-3:0,0,dt)}}},
 {g:"Movement",id:"idle",n:"Idle between plays",dur:4,cast:[[15,50,CY]],phase:"dead"},
 {g:"Movement",id:"walk",n:"Walk",dur:4,cast:[[7,44,CY]],step(S,t,dt){go(S.P[0],1.5,0,dt)}},
 {g:"Movement",id:"jog",n:"Jog",dur:3.5,cast:[[7,40,CY]],step(S,t,dt){go(S.P[0],4.5,0,dt)}},
 {g:"Movement",id:"sprint",n:"Sprint with turbo",dur:3,cast:[[7,32,CY]],step(S,t,dt){const p=S.P[0];p.turbo=true;go(p,8.8,0,dt)}},
 {g:"Movement",id:"accel",n:"Accelerate, top speed, stop",dur:4.5,cast:[[10,36,CY]],step(S,t,dt){const s=t<1.6?9*sm(t/1.6):t<2.6?9:t<3.7?9*(1-sm((t-2.6)/1.1)):0;go(S.P[0],s,0,dt)}},
 {g:"Movement",id:"cut",n:"Plant and cut (75 degrees)",dur:2.8,cast:[[10,40,CY-4]],step(S,t,dt){const a=t<1.2?0:1.31*sm((t-1.2)/.18);go(S.P[0],7*Math.cos(a),7*Math.sin(a),dt)}},
 {g:"Movement",id:"curve",n:"Curved run",dur:4,cast:[[7,50,CY-6]],step(S,t,dt){const p=S.P[0],a=t*1;go(p,6*Math.cos(a),6*Math.sin(a),dt)}},
 {g:"Movement",id:"backpedal",n:"Backpedal, then plant and drive",dur:3.2,cast:[[18,56,CY]],cover:[44,CY],step(S,t,dt){const p=S.P[0];if(t<2)go(p,3.4,0,dt);else go(p,t<2.15?0:-6*sm((t-2.15)/.4),0,dt)}},
 {g:"Movement",id:"shuffle",n:"Lateral shuffle",dur:3.6,cast:[[15,54,CY]],cover:[44,CY],step(S,t,dt){go(S.P[0],0,t%2.4<1.2?3:-3,dt)}},
 {g:"Movement",id:"turn",n:"Turn in place",dur:4,cast:[[15,54,CY]],cover:[44,CY],step(S,t,dt){const a=t*1.6;S.v.ballXY={x:54+6*Math.cos(a),y:CY+6*Math.sin(a)};go(S.P[0],0,0,dt)}},
 {g:"Movement",id:"pull",n:"Pulling guard kicks out the end",dur:3.2,cast:[[2,49,CY-2.3],[13,51,CY+6]],run:true,step(S,t,dt){const [g,de]=S.P;
  if(t<1.25){g.asg={type:"pull"};go(g,-.4,4.8,dt);go(de,-.3,-.5,dt)}else{if(!g.eng){g.asg=null;toward(g,de.x-CD,de.y,4,dt);if(hyp(g.x-de.x,g.y-de.y)<CD+.05)S.E=engage(g,de,"run","bull")}else{go(g,.6,.4,dt);pair(S.E,0);S.E.push=1;S.E.st="driving"}}}},
 {g:"Quarterback",id:"drop",n:"Shotgun drop, set and throw",dur:3.2,cast:[[0,45,CY],[7,58,CY-5]],pre:.3,pass:true,step(S,t,dt){const [q,w]=S.P;
  if(t<.3)return;if(S.v.ball.st==="held"){go(q,t<1.1?-3.2:0,0,dt);if(t>1.75){S.ev("throw",{p:q});air(S,q.x,q.y,w.x+4,w.y+1,1,2);S.v.passMode=false}}else go(q,0,0,dt);go(w,t>.3?3.5:0,t>.3?1:0,dt)}},
 {g:"Quarterback",id:"handoff",n:"Handoff (paired)",dur:2.6,cast:[[0,45,CY],[10,43.5,CY+3.2]],pre:.3,step(S,t,dt){const [q,rb]=S.P;if(t<.3)return;
  go(q,t<.8?-.5:-.2,t<.8?.45:0,dt);go(rb,t<.75?3:5,t<.75?-4.2:-.8,dt);if(t>.72&&!S.done){S.done=1;S.ev("handoff",{p:q,to:rb});hold(S,rb);S.v.runPlay=true;S.v.passMode=false}}},
 {g:"Quarterback",id:"pitch",n:"Pitch to the back",dur:2.4,cast:[[0,45,CY],[10,45,CY+3]],pre:.3,step(S,t,dt){const [q,rb]=S.P;if(t<.3)return;
  go(rb,1,5.5,dt);go(q,-.3,.8,dt);if(t>.7&&!S.done){S.done=1;S.ev("pitch",{p:q,to:rb});S.v.ball={st:"air",fx:q.x,fy:q.y,tx:rb.x+.6,ty:rb.y+2,x:q.x,y:q.y,z:0,t:0,T:.4,pitch:true};S.v.passMode=false;S.v.runPlay=true}
  if(S.done===1&&S.v.ball.t>=S.v.ball.T){S.done=2;hold(S,rb);S.ev("catch",{p:rb})}}},
 {g:"Receiving",id:"catch",n:"Catch on the run",dur:2.6,cast:[[7,50,CY-6]],step(S,t,dt){const w=S.P[0];go(w,6.5,1.2,dt);
  if(t>.3&&!S.done){S.done=1;air(S,40,CY,50+6.5*1.4,CY-6+1.2*1.4,1.1,1.8)}if(S.done===1&&S.v.ball.t>=S.v.ball.T){S.done=2;hold(S,w);S.ev("catch",{p:w})}}},
 {g:"Receiving",id:"contest",n:"Contested catch, high point",dur:2.6,cast:[[7,58,CY-6],[18,58.6,CY-5.2]],step(S,t,dt){const [w,c]=S.P;
  if(t<1.2){go(w,4,0,dt);go(c,4,0,dt)}else{go(w,0,0,dt);go(c,0,0,dt)}
  if(t>.2&&!S.done){S.done=1;air(S,44,CY,58+4*1.0,CY-5.8,1.1,2,1.1)}if(S.done===1&&S.v.ball.t>=S.v.ball.T){S.done=2;hold(S,w);S.ev("catch",{p:w})}}},
 {g:"Receiving",id:"swat",n:"Pass breakup",dur:2.4,cast:[[7,58,CY-6],[18,58.8,CY-5.4]],step(S,t,dt){const [w,c]=S.P;go(w,t<1.2?4:0,0,dt);go(c,t<1.2?4:0,0,dt);
  if(t>.2&&!S.done){S.done=1;air(S,44,CY,58+4.8,CY-5.7,1.05,2,.6)}if(S.done===1&&S.v.ball.t>=S.v.ball.T-.05){S.done=2;S.ev("swat",{p:c});S.v.ball={st:"dead",x:63,y:CY-5}}}},
 {g:"Receiving",id:"int",n:"Interception and return",dur:3.2,cast:[[18,58,CY-6]],step(S,t,dt){const c=S.P[0];if(S.done===2)go(c,-6,0,dt);else go(c,3,0,dt);
  if(t>.2&&!S.done){S.done=1;air(S,44,CY,58+3*1.05,CY-6,.95,1.8)}if(S.done===1&&S.v.ball.t>=S.v.ball.T){S.done=2;hold(S,c);S.v.poss=1;S.ev("int",{p:c})}}},
 ...["bull","speed","rip","swim","club","spin"].map(m=>({g:"Line play",id:"rush-"+m,n:"Pass protection against a "+m+(m==="speed"?" rush":m==="spin"?" move":m==="bull"?" rush":""),dur:3.4,cast:[[5,48.5,CY+4.6],[14,51.6,CY+5.4],[0,44,CY]],pre:.25,pass:true,
  step(S,t,dt){const [b,d,q]=S.P;if(t<.25)return;go(q,0,0,dt);
   if(!S.E&&!S.shed){go(b,-1.4,.25,dt);toward(d,b.x+CD,b.y+.2,4.5,dt);if(hyp(d.x-b.x,d.y-b.y)<CD+.05){S.E=engage(b,d,"pass",m);d.lookAt=q}}
   else if(S.E){const E=S.E;E.t+=dt;E.st=E.t<.18?"engaging":m==="bull"?"driving":"sustaining";E.lev=Math.min(1,E.t*.4);E.push=m==="bull"?1:.3;E.ang=m==="bull"?0:.6*Math.sin(E.t*2.4);
    const k=m==="bull"?.7:.25;go(b,-k,0,dt);pair(E,E.ang);
    if(m!=="bull"&&E.t>1.9||m==="bull"&&E.t>2.3){unengage(E);S.E=null;S.shed=1;S.ev("shed",{p:d,b,move:m});if(m==="bull")b.stun=.55}}
   else{toward(d,q.x+1,q.y,6,dt);go(b,0,0,dt);if(b.stun>0)b.stun-=dt}}})),
 {g:"Line play",id:"double",n:"Double team on the nose tackle",dur:3,cast:[[1,49,CY],[2,48.8,CY-2.3],[12,51,CY-.8]],pre:.25,pass:true,step(S,t,dt){const [c,g,n]=S.P;if(t<.25)return;
  if(!S.E){go(c,-.6,0,dt);go(g,-.4,.5,dt);toward(n,c.x+CD,c.y,3,dt);if(hyp(n.x-c.x,n.y-c.y)<CD+.05){S.E=engage(c,n,"pass","bull");S.E.h=g;g.eng=S.E;g.blk=.1}}
  else{const E=S.E;E.t+=dt;E.st="sustaining";E.push=.2;go(c,-.15,0,dt);pair(E,0);const a=Math.atan2(n.y-c.y,n.x-c.x)-.9,hx=n.x-Math.cos(a)*CD,hy=n.y-Math.sin(a)*CD;g.x+=(hx-g.x)*Math.min(1,dt*8);g.y+=(hy-g.y)*Math.min(1,dt*8);g.vx=c.vx;g.vy=c.vy}}},
 {g:"Line play",id:"drive",n:"Run block: drive block",dur:3,cast:[[3,48.8,CY+2.3],[12,50.6,CY+2.6]],pre:.25,run:true,step(S,t,dt){const [b,d]=S.P;if(t<.25)return;
  if(!S.E){go(b,2,0,dt);go(d,-1,0,dt);if(hyp(d.x-b.x,d.y-b.y)<CD+.05)S.E=engage(b,d,"run","bull")}else{const E=S.E;E.t+=dt;E.st="driving";E.push=1.4;go(b,1.3,.15,dt);pair(E,0)}}},
 {g:"Line play",id:"stack",n:"Run block: defender stacks and sheds",dur:3,cast:[[3,48.8,CY+2.3],[16,51.2,CY+2.3],[10,46,CY]],pre:.25,run:true,step(S,t,dt){const [b,d,rb]=S.P;if(t<.25)return;hold(S,rb);go(rb,4,.6,dt);
  if(!S.E&&!S.shed){go(b,2,0,dt);go(d,-1.5,0,dt);if(hyp(d.x-b.x,d.y-b.y)<CD+.05)S.E=engage(b,d,"run","bull")}
  else if(S.E){const E=S.E;E.t+=dt;E.st="sustaining";E.push=-.5;go(b,-.5,0,dt);pair(E,0);if(E.t>1.5){unengage(E);S.E=null;S.shed=1;S.ev("shed",{p:d,b,move:"rip"})}}
  else{toward(d,rb.x,rb.y,5,dt);go(b,0,0,dt)}}},
 {g:"Contact",id:"tackle",n:"Head-on tackle",dur:3.8,cast:[[10,44,CY],[15,54,CY+.2]],run:true,step(S,t,dt){const [c,l]=S.P;hold(S,c);
  if(!S.done){go(c,6,0,dt);go(l,-5,0,dt);if(hyp(c.x-l.x,c.y-l.y)<1.1){S.done=1;S.ev("tackle",{c,d:l});c.stun=1.2;l.stun=.8}}else{go(c,0,0,dt);go(l,0,0,dt);c.stun=Math.max(0,c.stun-dt);l.stun=Math.max(0,l.stun-dt)}}},
 {g:"Contact",id:"tackle-behind",n:"Tackle from behind",dur:3.8,cast:[[10,44,CY],[17,40,CY-.4]],run:true,step(S,t,dt){const [c,l]=S.P;hold(S,c);
  if(!S.done){go(c,5,0,dt);go(l,7,.1,dt);if(hyp(c.x-l.x,c.y-l.y)<1.1){S.done=1;S.ev("tackle",{c,d:l});c.stun=1.2}}else{go(c,0,0,dt);go(l,0,0,dt);c.stun=Math.max(0,c.stun-dt)}}},
 {g:"Contact",id:"dive",n:"Diving tackle",dur:3.6,cast:[[10,46,CY],[16,53,CY+2.5]],run:true,step(S,t,dt){const [c,l]=S.P;hold(S,c);
  if(!S.done){go(c,4,0,dt);toward(l,c.x+.4,c.y,6,dt);if(t>.55&&!l.dive&&!S.dv){S.dv=1;l.dive=.5}if(l.dive>0){l.dive=Math.max(0,l.dive-dt)}if(hyp(c.x-l.x,c.y-l.y)<1.1){S.done=1;S.ev("tackle",{c,d:l,big:false});c.stun=1.2}}
  else{l.dive=Math.max(0,l.dive-dt);go(c,0,0,dt);go(l,0,0,dt);c.stun=Math.max(0,c.stun-dt)}}},
 {g:"Contact",id:"bighit",n:"Arcade big hit: flight, landing, get up",dur:4.2,cast:[[10,48,CY],[15,54,CY]],run:true,step(S,t,dt){const [c,l]=S.P;hold(S,c);
  if(!S.done){go(c,5,0,dt);go(l,-5,0,dt);if(hyp(c.x-l.x,c.y-l.y)<1.1){S.done=1;S.ft=0;S.ev("bighit",{x:c.x,y:c.y});c.stun=2.2}}
  else if(S.ft<.9){S.ft+=dt;const u=S.ft/.9;c.fly={z:3.2*u*(1-u)*1.4,rot:u*PI*1.3};go(c,-4.5,.4,dt);go(l,0,0,dt)}else{c.fly=null;go(c,0,0,dt);c.stun=Math.max(0,c.stun-dt)}}},
 {g:"Contact",id:"broke",n:"Broken tackle: stiff arm and a missed tackle",dur:3,cast:[[10,44,CY],[16,52,CY-.6]],run:true,step(S,t,dt){const [c,l]=S.P;hold(S,c);go(c,6,0,dt);
  if(!S.done){go(l,-3,0,dt);if(hyp(c.x-l.x,c.y-l.y)<1.3){S.done=1;S.ev("broke",{c,d:l});l.stun=.9}}else{go(l,-1,-1,dt);l.stun=Math.max(0,l.stun-dt)}}},
 {g:"Contact",id:"spin",n:"Spin move",dur:2.8,cast:[[10,44,CY]],run:true,step(S,t,dt){const c=S.P[0];hold(S,c);go(c,t>1&&t<1.45?3:6,0,dt);if(t>1&&!S.done){S.done=1;c.spin=.45}if(c.spin>0)c.spin=Math.max(0,c.spin-dt)}},
 {g:"Contact",id:"getup-front",n:"Fall forward and get up",dur:3.4,cast:[[16,50,CY]],run:true,step(S,t,dt){const p=S.P[0];go(p,0,0,dt);if(t>.4&&!S.done){S.done=1;S.ev("fall",{p,dir:1,by:{vx:-3,vy:0}})}}},
 {g:"Contact",id:"getup-back",n:"Knocked onto the back and get up",dur:3.4,cast:[[16,50,CY]],run:true,step(S,t,dt){const p=S.P[0];go(p,0,0,dt);if(t>.4&&!S.done){S.done=1;S.ev("fall",{p,by:{vx:3,vy:0}})}}},
 ...[0,1,2,3,4].map(k=>({g:"Celebrations",id:"td"+k,n:["Spike","Jump and punch the air","Double biceps flex","High-knee strut","Airplane"][k],dur:3.6,cast:[[10,50,CY]],phase:"dead",fire:{at:.3,type:"td",v:k}})),
 {g:"Celebrations",id:"cheer",n:"Teammates cheer, opponents hang their heads",dur:3.6,cast:[[10,50,CY],[7,48,CY-2],[3,48.5,CY+2],[15,52,CY+1.5],[18,52.5,CY-2]],phase:"dead",fire:{at:.3,type:"td",v:1}},
 {g:"Celebrations",id:"power",n:"Arcade special: power-up",dur:2.4,cast:[[15,50,CY]],phase:"dead",fire:{at:.4,type:"power"}},
];

// ---------- the lab ----------
let L=null;
function lum(h){const c=new TH.Color(h);return .2126*c.r+.7152*c.g+.0722*c.b}
function kitFor(t,away){const pc=GB.col(t),sc=t[3]==="#000000"?"#a5acaf":t[3],jersey=away?"#f2f3f5":pc;let num=away?(lum(pc)>.75?sc:pc):(Math.abs(lum(sc)-lum(pc))>.25?sc:"#ffffff");let trim=away?sc:(num==="#ffffff"?sc:"#ffffff");if(trim===jersey)trim=pc;
 return{t,away,pc,sc,jersey,num,trim,pants:away?pc:(lum(pc)<.35?"#e7e9ee":"#f4f5f7"),helmet:pc,socks:pc,glove:away?"#f2f2f2":"#151515",mats:{},jerseys:{}}}
function fieldTex(){const c=document.createElement("canvas");c.width=c.height=1024;const x=c.getContext("2d");
 for(let i=0;i<8;i++){x.fillStyle=i%2?"#2f8a45":"#287c3d";x.fillRect(0,i*128,1024,128)}
 x.strokeStyle="rgba(255,255,255,.9)";x.lineWidth=5;for(let i=0;i<=8;i++){x.beginPath();x.moveTo(0,i*128);x.lineTo(1024,i*128);x.stroke()}
 x.lineWidth=3;for(let i=0;i<40;i++){x.beginPath();x.moveTo(500,i*25.6);x.lineTo(524,i*25.6);x.stroke()}
 const t=new TH.CanvasTexture(c);t.encoding=TH.sRGBEncoding;t.anisotropy=8;return t}
function teamPair(){const a=GB.get&&GB.get(GB.state&&GB.state.h||"broncos")||GB.T[0],b=GB.get&&GB.get(GB.state&&GB.state.c||"raiders")||GB.T[1];return[a,b]}
function makeWorld(renderer){
 const S=new TH.Scene();S.background=new TH.Color("#0d1626");S.fog=new TH.Fog("#0d1626",60,140);
 try{S.environment=GB.rc.environment(renderer,{sky:["#5d7fb0","#c9d6e6"],ground:"#2b5a33"})}catch(e){}
 const g=new TH.Mesh(new TH.PlaneGeometry(40,40),new TH.MeshStandardMaterial({map:fieldTex(),roughness:.95}));g.rotation.x=-PI/2;g.receiveShadow=true;S.add(g);
 S.add(new TH.HemisphereLight(0xdfe9ff,0x2a4a2a,.55));const sun=new TH.DirectionalLight(0xfff3e0,1.6);sun.position.set(-12,26,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 const sc=sun.shadow.camera;sc.left=sc.bottom=-14;sc.right=sc.top=14;sc.near=1;sc.far=80;sun.shadow.bias=-.0004;S.add(sun);S.add(sun.target);L.sun=sun;
 const ball=new TH.Mesh(new TH.SphereGeometry(.1,16,10),new TH.MeshStandardMaterial({color:0x6b3410,roughness:.6}));ball.scale.set(1,1,1.65);ball.castShadow=true;S.add(ball);L.ball=ball;
 // markers: planted feet (green), swinging feet (amber), hand targets (cyan)
 const mg=new TH.RingGeometry(.07,.13,20);mg.rotateX(-PI/2);L.mk=[];for(let i=0;i<44;i++){const m=new TH.Mesh(mg,new TH.MeshBasicMaterial({color:0x3ddc84,transparent:true,opacity:.85,depthTest:false}));m.renderOrder=5;m.visible=false;S.add(m);L.mk.push(m)}
 const hg=new TH.SphereGeometry(.05,10,8);L.hm=[];for(let i=0;i<44;i++){const m=new TH.Mesh(hg,new TH.MeshBasicMaterial({color:0x37d5ff,depthTest:false}));m.renderOrder=6;m.visible=false;S.add(m);L.hm.push(m)}
 return S}
function ui(){
 const d=document.createElement("div");d.id="animlab";d.setAttribute("role","dialog");d.setAttribute("aria-label","Animation lab");
 d.style.cssText="position:fixed;inset:0;z-index:9999;background:#0b1220;color:#e8eef8;font:14px/1.35 system-ui,sans-serif;display:grid;grid-template-columns:270px 1fr;grid-template-rows:auto 1fr auto";
 const groups=[...new Set(SC.map(s=>s.g))];
 d.innerHTML=`<div style="grid-column:1/3;display:flex;gap:10px;align-items:center;padding:8px 12px;background:#111b2e;border-bottom:1px solid #22314f">
  <b style="letter-spacing:.06em">ANIMATION LAB</b><span id="alN" style="opacity:.85;flex:1"></span>
  <button data-a="replay">Replay</button><button data-a="slow">Slow motion</button><button data-a="mk">Markers on</button><button data-a="check">Check all states</button><button data-a="close">Close (Esc)</button></div>
  <div style="overflow:auto;padding:8px 10px;border-right:1px solid #22314f">${groups.map(g=>`<div style="margin:8px 0 4px;opacity:.7;font-size:12px;text-transform:uppercase;letter-spacing:.08em">${g}</div>`+SC.filter(s=>s.g===g).map(s=>`<button data-s="${s.id}" style="display:block;width:100%;text-align:left;margin:2px 0">${s.n}</button>`).join("")).join("")}</div>
  <div id="alV" style="position:relative;overflow:hidden"></div>
  <div id="alS" style="grid-column:1/3;padding:6px 12px;background:#111b2e;border-top:1px solid #22314f;font:12px ui-monospace,monospace;white-space:pre-wrap;max-height:40vh;overflow:auto"></div>`;
 for(const b of d.querySelectorAll("button"))b.style.cssText+=";background:#1d2b47;color:#e8eef8;border:1px solid #33476f;border-radius:6px;padding:5px 9px;cursor:pointer";
 d.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.s)play(b.dataset.s);const a=b.dataset.a;
  if(a==="replay")play(L.sc.id);if(a==="slow"){L.speed=L.speed<1?1:.25;b.textContent=L.speed<1?"Normal speed":"Slow motion"}if(a==="mk"){L.markers=!L.markers;b.textContent=L.markers?"Markers on":"Markers off"}if(a==="check")showCheck();if(a==="close")close()});
 return d}
function open(id){
 if(L){if(id)play(id);return L};if(!GB.players||!GB.players.ready()||!GB.anim){console.warn("animlab: player models not loaded yet");return null}
 L={speed:1,markers:true,rigs:{},az:.9,el:.32,dist:9,t:0};
 L.el_=ui();document.body.appendChild(L.el_);const box=L.el_.querySelector("#alV");
 const r=new TH.WebGLRenderer({antialias:true});r.outputEncoding=TH.sRGBEncoding;r.toneMapping=TH.ACESFilmicToneMapping;r.toneMappingExposure=.8;r.shadowMap.enabled=true;r.shadowMap.type=TH.PCFSoftShadowMap;r.setPixelRatio(Math.min(2,devicePixelRatio||1));box.appendChild(r.domElement);L.r=r;
 L.cam=new TH.PerspectiveCamera(40,1,.1,300);L.scene=makeWorld(r);
 const [ta,tb]=teamPair();L.kits=[kitFor(ta,false),kitFor(tb,true)];
 let drag=null;r.domElement.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY,L.az,L.el]});addEventListener("pointerup",()=>drag=null);
 r.domElement.addEventListener("pointermove",e=>{if(!drag)return;L.az=drag[2]-(e.clientX-drag[0])*.008;L.el=cl(drag[3]+(e.clientY-drag[1])*.006,.05,1.3)});
 r.domElement.addEventListener("wheel",e=>{e.preventDefault();L.dist=cl(L.dist*(e.deltaY>0?1.1:.9),2.5,40)},{passive:false});
 L.key=e=>{if(e.key==="Escape")close()};addEventListener("keydown",L.key);
 L.last=performance.now();const loop=()=>{if(!L)return;L.raf=requestAnimationFrame(loop);const n=performance.now(),dt=Math.min(.05,(n-L.last)/1000)*L.speed;L.last=n;frame(dt);draw()};
 play(id||"stances");loop();return L}
function close(){if(!L)return;cancelAnimationFrame(L.raf);removeEventListener("keydown",L.key);clearCast();GB.rc&&GB.rc.disposeTree?GB.rc.disposeTree(L.scene):null;L.r.dispose();L.el_.remove();L=null;if(location.hash==="#animlab")history.replaceState(null,"",location.pathname+location.search)}
function clearCast(){if(!L||!L.cast)return;for(const c of L.cast){L.scene.remove(c.r.root);c.r.mesh.material&&c.r.mesh.material!==c.r.mesh.material.__shared&&0}L.cast=null}
// a scenario run, usable with or without a window (the check steps it headless)
function setup(sc,scene,kits){
 const P=sc.cast.map(([s,x,y])=>mk(s,x,y));
 const v={phase:sc.pre?"pre":sc.phase||"live",P,poss:0,carrier:null,passMode:!!sc.pass,ball:{st:"held",h:P.find(p=>p.id==="QB")||null},ballXY:{x:44,y:CY},runPlay:!!sc.run,frozenSide:[false,false],replay:false,fx:{slow:[0,0],tank:[0,0]},camX:0,camY:CY};
 if(v.ball.h)v.carrier=v.ball.h;else v.ball={st:"none"};
 if(sc.cover)v.ballXY={x:sc.cover[0],y:sc.cover[1]};
 const rigs=P.map((p,i)=>{const r=GB.players.rig(p.slot);r.pose=new Float32Array(32);r.yaw=p.side===0?PI:0;r.slot=p.slot;r.os=null;
  GB.players.dress(r,kits[p.side],p.num,(p.slot*5+p.side)%6,0,GB.rc.TIER.high);r.mesh.frustumCulled=false;scene.add(r.root);return r});
 const S={sc,P,v,rigs,t:0,done:0,E:null,
  rigOf:q=>{const j=P.indexOf(q);return j>=0?rigs[j]:null},
  ev(type,d){const os=(p,type,dur,extra)=>{const r=S.rigOf(p);if(r)r.os={type,t:0,dur,...extra}};
   switch(type){
    case"throw":os(d.p,"throw",.55);break;case"pitch":os(d.p,"pitch",.45,{to:d.to});break;case"handoff":os(d.p,"handoff",.5,{to:d.to});os(d.to,"take",.4);break;
    case"catch":os(d.p,"catch",.4);break;case"int":os(d.p,"int",2.6);break;case"swat":os(d.p,"swat",.6);break;
    case"tackle":if(!d.big)os(d.c,"fall",1.9,{dir:1,by:d.d});os(d.d,"tackle",1.8,{c:d.c});break;
    case"fall":os(d.p,"fall",1.9,{dir:d.dir||1,by:d.by});break;
    case"broke":os(d.d,"stumble",.9);os(d.c,"stiff",.45,{d:d.d});break;
    case"shed":os(d.p,"shed",.5,{move:d.move});if(d.move==="bull")os(d.b,"stumble",.6);else os(d.b,"beaten",.55,{dir:d.p.y>d.b.y?-1:1});break;
    case"bighit":break;
    case"td":{const sc0=d.p;os(sc0,"celebrate",3.4,{v:d.v});for(const q of P)if(q!==sc0){if(q.side===sc0.side)os(q,"cheer",2.6,{delay:(q.slot%3)*.15});else os(q,"dejected",3,{v:q.slot})}
     const r=S.rigOf(sc0);if(r&&r.os)r.os.forceV=d.v;break}
    case"power":os(d.p,"power",.9);break;
   }}};
 S.ballPos=new TH.Vector3();
 for(const r of rigs)GB.anim.reset(r);
 return S}
function stepS(S,dt){
 const sc=S.sc,v=S.v;S.t+=dt;
 if(sc.pre&&S.t>=sc.pre&&v.phase==="pre")v.phase="live";
 if(sc.step&&!(sc.pre&&v.phase==="pre"))sc.step(S,S.t-(sc.pre&&sc.pre<99?0:0),dt);
 else for(const p of S.P){p.vx=p.vy=0}
 if(sc.fire&&!S.fired&&S.t>=sc.fire.at){S.fired=1;if(sc.fire.type==="td")S.ev("td",{p:S.P[0],v:sc.fire.v});else S.ev(sc.fire.type,{p:S.P[0]})}
 const b=v.ball;if(b.st==="air"){b.t+=dt;const f=cl(b.t/b.T,0,1);b.x=lerp(b.fx,b.tx,f);b.y=lerp(b.fy,b.ty,f);const dist=hyp(b.tx-b.fx,b.ty-b.fy),hm=b.pitch?.6:Math.min(7,dist*.18+1);
  S.ballPos.set(wx(b.y),b.pitch?lerp(1.1,1.0,f)+.6*f*(1-f):lerp(2.1,1.3,f)+(b.z||0)*4*f*(1-f)+(b.hi||0)*f,wz(b.x));}
 if(b.st==="held"&&b.h)v.carrier=b.h;
 v.ballXY=sc.cover?v.ballXY:{x:b.st==="air"?b.x:v.carrier?v.carrier.x:44,y:b.st==="air"?b.y:v.carrier?v.carrier.y:CY};
 const ctx={rigOf:S.rigOf,ballW:b.st==="air"?S.ballPos:null};
 S.P.forEach((p,i)=>{const r=S.rigs[i];if(r.os&&r.os.forceV!==undefined&&r.os.type==="celebrate"&&r.os.t>0)r.os.v=r.os.forceV;GB.anim.update(r,p,v,dt,S.t,new TH.Vector3(wx(p.y),0,wz(p.x)),ctx);if(r.os&&r.os.forceV!==undefined)r.os.v=r.os.forceV})}
function play(id){
 const sc=SC.find(s=>s.id===id)||SC[0];clearCast();L.sc=sc;L.S=setup(sc,L.scene,L.kits);L.cast=L.S.rigs.map(r=>({r}));
 L.el_.querySelector("#alN").textContent=sc.g+": "+sc.n;L.el_.querySelector("#alS").textContent=note(sc);
 for(const b of L.el_.querySelectorAll("button[data-s]"))b.style.outline=b.dataset.s===sc.id?"2px solid #ffd400":"none"}
function note(sc){return"Drag to orbit, scroll to zoom. Green discs: planted feet. Amber: a foot in the air. Cyan: where a hand is being placed. The scene loops every "+sc.dur+" s."}
function frame(dt){const S=L.S;if(!S)return;stepS(S,dt);if(S.t>S.sc.dur+.8)play(S.sc.id)}
function draw(){
 const S=L.S,box=L.el_.querySelector("#alV"),w=box.clientWidth,h=box.clientHeight;if(L.r.domElement.width!==Math.round(w*L.r.getPixelRatio())||L.r.domElement.height!==Math.round(h*L.r.getPixelRatio())){L.r.setSize(w,h);L.cam.aspect=w/Math.max(1,h);L.cam.updateProjectionMatrix()}
 // camera follows the middle of the cast
 const fr=L.focus!=null&&S.rigs[L.focus],c=new TH.Vector3();if(fr)c.copy(fr.root.position);else{for(const r of S.rigs)c.add(r.root.position);c.divideScalar(S.rigs.length)}c.y=L.yoff?L.yoff:1;
 const spread=fr?0:Math.max(...S.rigs.map(r=>r.root.position.distanceTo(c)));const D=Math.max(L.dist,spread*2.2);
 L.cam.position.set(c.x+Math.sin(L.az)*Math.cos(L.el)*D,c.y+Math.sin(L.el)*D,c.z+Math.cos(L.az)*Math.cos(L.el)*D);L.cam.lookAt(c);
 L.sun.position.set(c.x-12,26,c.z+14);L.sun.target.position.copy(c);
 // ball
 const b=S.v.ball,bm=L.ball;bm.visible=true;
 if(b.st==="air")bm.position.copy(S.ballPos);
 else if(b.st==="held"&&b.h){const r=S.rigOf(b.h);const inHand=(S.v.passMode&&b.h===S.v.carrier)||(r.os&&["throw","pitch","handoff","int","celebrate"].includes(r.os.type)&&(r.os.type!=="celebrate"||r.os.v!==2));(inHand?r.handBall:r.ball).getWorldPosition(bm.position)}
 else if(S.sc.cast[0][0]===1&&S.v.phase==="pre"){const p=S.P[0];bm.position.set(wx(p.y),.16,wz(p.x)-.55)}
 else bm.visible=false;
 if(S.sc.id==="stances"||S.sc.id==="snap"){const C=S.P.find(p=>p.id==="C");if(C&&S.v.phase==="pre"){bm.visible=true;bm.position.set(wx(C.y),.16,wz(C.x)-.55)}}
 // markers
 let k=0,j=0;for(const m of L.mk)m.visible=false;for(const m of L.hm)m.visible=false;
 if(L.markers)for(const r of S.rigs){const A=r.A;if(!A)continue;if(A.ikW>.5)for(const f of A.F){const m=L.mk[k++];if(!m)break;m.visible=true;m.position.set(f.p.x,.02,f.p.z);m.material.color.set(f.pl?0x3ddc84:0xffb000)}
  for(const hh of A.hs){if(hh.w<.3)continue;const m=L.hm[j++];if(!m)break;m.visible=true;m.position.copy(hh.T)}}
 L.r.render(L.scene,L.cam)}

// ---------- measured check of every state ----------
const V=TH.Vector3;
function measure(sc,scene,kits){
 const S=setup(sc,scene,kits),dt=1/60,M={frames:0,stance:0,slide:0,bad:0,lowAnkle:9,lowBody:9,overlap:0,snap:0,snapN:0,handErr:0,handN:0,handMax:0,chestHands:0,chestN:0},prev=new Map();
 const ankles=r=>[r.anL,r.anR].map(b=>new V().setFromMatrixPosition(b.matrixWorld));
 for(let f=0;f<Math.round(sc.dur*60);f++){stepS(S,dt);M.frames++;
  S.rigs.forEach((r,i)=>{const p=S.P[i],F=ankles(r),q=r.bones.map(b=>b.quaternion.clone()),up=!p.fly&&!(p.dive>0)&&!(r.A&&r.A.down)&&!(r.A&&r.A.ikW<.5);
   const low=Math.min(F[0].y,F[1].y);if(up)M.lowAnkle=Math.min(M.lowAnkle,low);
   for(const b of[r.body,r.chest,r.head,r.handL,r.handR,r.knL,r.knR])M.lowBody=Math.min(M.lowBody,new V().setFromMatrixPosition(b.matrixWorld).y);
   const pv=prev.get(r);
   if(pv&&up&&pv.up){const kk=F[0].y<=F[1].y?0:1,sp=hyp(p.vx,p.vy);if(sp>1&&F[kk].y<low+.02){const d=hyp(F[kk].x-pv.F[kk].x,F[kk].z-pv.F[kk].z)*60;M.stance++;M.slide+=d/sp;if(d>.5*sp)M.bad++}}
   if(pv){let mx=0;for(let k=0;k<q.length;k++)mx=Math.max(mx,q[k].angleTo(pv.q[k]));M.snapN++;if(mx>.6)M.snap++}
   for(const [h,hb] of[[r.A.hs[0],r.handL],[r.A.hs[1],r.handR]])if(h.w>.95){const e=new V().setFromMatrixPosition(hb.matrixWorld).distanceTo(h.T);M.handErr+=e;M.handN++;M.handMax=Math.max(M.handMax,e)}
   prev.set(r,{F,q,up})});
  for(let a=0;a<S.rigs.length;a++)for(let b=a+1;b<S.rigs.length;b++){const pa=S.P[a],pb=S.P[b];if(pa.fly||pb.fly||pa.stun>0||pb.stun>0)continue;
   const d=new V().setFromMatrixPosition(S.rigs[a].chest.matrixWorld).distanceTo(new V().setFromMatrixPosition(S.rigs[b].chest.matrixWorld));if(d<.6)M.overlap++}}
 for(const r of S.rigs)scene.remove(r.root);
 return{id:sc.id,state:sc.n,frames:M.frames,footSlide:M.stance?+(M.slide/M.stance).toFixed(3):null,slidingShare:M.stance?+(M.bad/M.stance).toFixed(3):null,lowestAnkle:+M.lowAnkle.toFixed(3),lowestBodyPoint:+M.lowBody.toFixed(3),
  chestOverlapPerFrame:+(M.overlap/M.frames).toFixed(3),jointJumps:+(M.snap/Math.max(1,M.snapN)).toFixed(4),handError:M.handN?+(M.handErr/M.handN).toFixed(3):null,handErrorMax:M.handN?+M.handMax.toFixed(3):null}}
function check(ids){
 const scene=L?L.scene:new TH.Scene(),[ta,tb]=teamPair(),kits=L?L.kits:[kitFor(ta,false),kitFor(tb,true)];
 return SC.filter(s=>!ids||ids.includes(s.id)).map(s=>measure(s,scene,kits))}
function showCheck(){const out=L.el_.querySelector("#alS");out.textContent="Checking every state...";setTimeout(()=>{const R=check();L.lastCheck=R;
 const cols=["state","footSlide","slidingShare","lowestAnkle","lowestBodyPoint","chestOverlapPerFrame","jointJumps","handError"];
 out.textContent="Planted-foot speed is a share of body speed (0 = no sliding). Heights in yards above the turf. Hand error in yards from the target.\n"+cols.join(" | ")+"\n"+R.map(r=>cols.map(c=>r[c]===null?"-":r[c]).join(" | ")).join("\n");play(L.sc.id)},30)}

GB.animlab={open,close,check,_step:dt=>{if(L)frame(dt)},_draw:()=>{if(L)draw()},scenarios:SC.map(s=>({id:s.id,group:s.g,name:s.n,dur:s.dur})),_L:()=>L};
// entry points: #animlab and a button next to the practice controls
function hook(){if(location.hash==="#animlab"){const t=setInterval(()=>{if(GB.players&&GB.players.ready()&&GB.anim){clearInterval(t);open()}},200)}
 const w=document.getElementById("devW");if(w&&!document.getElementById("devAnim")){const b=document.createElement("button");b.id="devAnim";b.type="button";b.textContent="Animation lab";b.className=w.className;b.title="Play and measure every animation state";b.onclick=()=>open();w.insertAdjacentElement("afterend",b)}}
addEventListener("hashchange",()=>{if(location.hash==="#animlab")hook()});
if(document.readyState==="loading")addEventListener("DOMContentLoaded",hook);else setTimeout(hook,0);
})();
