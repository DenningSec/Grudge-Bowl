// camera.js: the broadcast director. Every frame it picks a shot, and the shot says where the camera stands,
// what it looks at and how long the lens is. Moves inside a shot are damped; a new shot is a hard cut, like television.
//
//  Gameplay views (key V or the camera button): behind the quarterback, sideline broadcast, end zone, tactical.
//  Automatic shots: stadium tour before kickoff, pre-snap overview (hold T to keep it), ball-carrier tracking,
//  touchdown celebration, and four slow-motion replay angles.
//  Controls always follow the chosen view: "up" on the stick is always "away from the camera".
"use strict";
{
const TH=window.THREE;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),hyp=Math.hypot;
const VIEWS=["qb","broadcast","endzone","tactical"],NAMES={qb:"Behind the QB",broadcast:"Sideline broadcast",endzone:"End zone",tactical:"Tactical overview"};
const view=()=>{const v=GB.cfg.get("view");return VIEWS.includes(v)?v:"qb"};
const ANGLES=[["sideline","Sideline"],["endzone","End zone"],["field","Field level"],["high","High 50"]];
const INTRO=10.5;
if(TH){
const V=(x,y,z)=>new TH.Vector3(x,y,z),pos=V(0,14,90),look=V(0,0,0),wp=V(),wl=V(),vp=V(),vl=V();let shot="",fovNow=40,init=false,tShot=0,phaseT=0,lastPhase="",swing=0,lastPoss=null,broll=0,trk=V(0,0,1),roll=0;
const wx=y=>y-160/6,wz=x=>60-x;
// critically damped follow: smooth, no overshoot, independent of frame rate
function damp(cur,want,vel,time,dt){if(time<=0){cur.copy(want);vel.set(0,0,0);return}const w=2/time,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(const k of["x","y","z"]){const ch=cur[k]-want[k],t=(vel[k]+w*ch)*dt;vel[k]=(vel[k]-w*t)*e;cur[k]=want[k]+(ch+t)*e}}

function gameplay(v,F,dt){
 const c=v.carrier,vw=view(),fov=GB.cfg.get("fov"),b=v.ball,air=b.st==="air"&&!b.pitch,run=v.phase==="live"&&c&&!v.passMode||v.phase==="dead"&&!!c;
 const e=air?cl(hyp(b.tx-b.fx,b.ty-b.fy)/45,0,1):0,mine=!v.ctrl||v.ctrl.side===v.poss;
 // where the play is heading: used to lead a runner
 if(run){const sp=hyp(c.vx,c.vy);if(sp>1.5){trk.x=lerp(trk.x,c.vy/sp,Math.min(1,dt*2));trk.z=lerp(trk.z,-c.vx/sp,Math.min(1,dt*2))}}
 if(vw==="broadcast"){const w=9*e;wp.set(37,13.5+w*.35,F.z+(run?trk.z*3:0));wl.set(lerp(0,F.x,.55),.6,F.z+(run?trk.z*5:-3)-w*.5);if(wp.x)wp.z=cl(wp.z,-66,66);return{fov:fov*(run?.86:.98)+e*7,t:.55,id:"broadcast"}}
 if(vw==="endzone"){wp.set(F.x*.5,13+e*2,F.z-37-e*8);wl.set(F.x*.9,1,F.z+2);wp.z=Math.max(-74,wp.z);return{fov:fov+2,t:.55,id:"endzone"}}
 if(vw==="tactical"){wp.set(F.x*.45,38+e*4,F.z+17+e*2);wl.set(F.x*.55,0,F.z-7-e*7);return{fov:fov+7,t:.6,id:"tactical"}}
 // behind the quarterback; once somebody runs with it, drop in close behind him
 let D=24.5,H=9.6,L=19,y=1.9,f=fov+2,t=.42;
 if(air){D+=9*e;H+=5.5*e;L+=9*e}
 else if(run&&mine){D=18.5;H=7.6;L=15;f=fov+4;t=.36}
 else if(!mine){D=23;H=10.6;L=16}
 wp.set(F.x+(run?-trk.x*3.2:0),H,F.z+D);wl.set(F.x+(run?trk.x*4:0),y,F.z-L);
 if(!mine&&v.ctrl){const cx=wx(v.ctrl.y);wp.x=lerp(wp.x,cx,.35);wl.x=lerp(wl.x,cx,.25);const back=wz(v.ctrl.x)+13;if(back>wp.z)wp.z=back}
 return{fov:f,t,id:"play"};
}
function overview(v,F){wp.set(F.x*.5,27,F.z+19);wl.set(F.x*.6,0,F.z-9);return{fov:46,t:.5,id:"overview"}}
// stadium tour: exterior aerial, a drop through the bowl, then field level
function tour(v,env){const t=v.introT,yard=env==="yard",dome=env==="dome";
 if(t<4){const u=t/4,a=(yard?2.15:.85)+u*.42,r=lerp(215,165,ease(u));wp.set(Math.cos(a)*r,lerp(108,82,u),Math.sin(a)*r*1.15);wl.set(0,14,0);return{fov:40,cut:"tourA",t:0}}
 if(t<7.6){const u=(t-4)/3.6,k=ease(u);wp.set(lerp(-37,-12,k),lerp(38,13,k),lerp(62,36,k));wl.set(lerp(6,2,k),lerp(7,13,k),-46);return{fov:lerp(56,48,k),cut:"tourB",t:0}}
 const u=(t-7.6)/2.9;wp.set(lerp(-14,-5,u),lerp(1.1,1.5,u),lerp(21,16.5,u));wl.set(lerp(12,3,u),lerp(9,11,u),-60);return{fov:50,cut:"tourC",t:0}}
// something to look at while plays are being called: the formation from up high, then beauty shots
function between(v,F,reduced,dt){
 const t=tShot;if(v.phase==="between"||reduced||view()!=="qb"&&phaseT<7){const s=gameplay(v,F,dt);if(view()==="qb"){wp.y+=5;wp.z+=6}return{...s,t:.9,id:"settle"}}
 if(phaseT<6){const u=phaseT/6;wp.set(F.x*.4-9+u*5,15.5-u*1.5,F.z+31);wl.set(F.x*.4+2,7.5,F.z-34);return{fov:46,t:1.1,id:"wide"}}
 const n=Math.floor((phaseT-6)/6.5),k=(n+broll)%4,u=((phaseT-6)%6.5)/6.5;
 if(k===0){wp.set(-HWs+4,1.9,-15+u*7);wl.set(-40,2.4,-24+u*12);return{fov:36,cut:"b0"+n,t:0}}
 if(k===1){wp.set(16-u*5,3.4,34-u*6);wl.set(43,12.5,2+u*8);return{fov:30,cut:"b1"+n,t:0}}
 if(k===2){wp.set(-22+u*12,20+u*6,52);wl.set(8,13,-50);return{fov:44,cut:"b2"+n,t:0}}
 wp.set(33,3.2,58-u*8);wl.set(-8,11,-26);return{fov:42,cut:"b3"+n,t:0}}
const HWs=22;
// touchdown: low hero orbit, then a crane up over the end zone with the crowd behind
function celebrate(v){const p=v.tdP,t=v.tdT,c=V(wx(p.y),1.5,wz(p.x)),s=c.x>0?-1:1;
 if(t<2.3){const a=s*(.75+t*.42),r=8.8-t*.5;wp.set(cl(c.x+Math.sin(a)*r,-34,34),1.35+t*.35,cl(c.z+Math.cos(a)*r,-72,72));wl.set(c.x,.95,c.z);return{fov:42,cut:"tdA",t:.12}}
 const u=ease((t-2.3)/2);wp.set(cl(c.x*.4+s*7,-20,20),3.2+u*6,-36+u*7);wl.set(c.x*.7,4+u*5,-70);return{fov:lerp(44,54,u),cut:"tdB",t:.1}}
function replay(v){const b=v.ballW||V(0,1,0),k=v.replay.angle,z=b.z;
 if(k==="endzone"){wp.set(cl(b.x*.4,-9,9),4.6,cl(Math.min(z-20,-52),-72,40));wl.set(b.x,1.4,z);const d=wp.distanceTo(wl);return{fov:cl(Math.atan(5.2/d)*115,11,44),cut:"rE"+v.replay.pass,t:.3}}
 if(k==="field"){const s=b.x>0?-1:1;wp.set(cl(b.x+s*8.5,-31,31),1.15,z+7.5);wl.set(b.x,1.7,z-.8);return{fov:43,cut:"rF"+v.replay.pass,t:.32}}
 if(k==="high"){wp.set(-39,29,cl(z*.35,-24,24));wl.set(b.x,0,z);const d=wp.distanceTo(wl);return{fov:cl(Math.atan(11/d)*115,20,40),cut:"rH"+v.replay.pass,t:.35}}
 wp.set(34,5.2,cl(z+3,-66,66));wl.set(b.x,1.4,z-1);const d=wp.distanceTo(wl);return{fov:cl(Math.atan(5.4/d)*115,13,44),cut:"rS"+v.replay.pass,t:.28}}

function update(cam,v,dt,o){
 const D=GB.cam.debug;if(D){cam.position.set(...D.pos);cam.lookAt(...D.look);cam.fov=D.fov||40;cam.updateProjectionMatrix();return{x:D.look[0],z:D.look[2]}}
 const reduced=GB.cfg.get("reduced"),stable=GB.cfg.get("camera")==="stable",F={x:wx(v.cam.y),z:wz(v.cam.x)};
 if(v.phase!==lastPhase){if(v.phase==="select"&&lastPhase!=="select")broll++;lastPhase=v.phase;phaseT=0}phaseT+=dt;
 if(lastPoss!==null&&v.poss!==lastPoss&&!v.replay&&!reduced&&!stable)swing=1;lastPoss=v.poss;
 let s;
 if(v.replay)s=replay(v);
 else if(v.phase==="intro")s=tour(v,o.venue);
 else if(v.idle){const a=v.idleT*.05;wp.set(Math.sin(a)*24,17+Math.sin(a*1.7)*5,46+Math.cos(a)*8);wl.set(-Math.sin(a)*8,11,-30);s={fov:50,t:.8,id:"idle"}}
 else if(v.tdP&&v.phase==="dead"&&!stable&&!reduced)s=celebrate(v);
 else if(v.phase==="select"||v.phase==="between")s=between(v,F,reduced||stable,dt);
 else if(v.phase==="pre"&&v.overview)s=overview(v,F);
 else if(v.phase==="pre"&&view()==="qb"&&!stable&&!reduced){ // sweep down from the overview into position
  const g=gameplay(v,F,dt),p=wp.clone(),l=wl.clone(),u=ease((phaseT-(v.poss?0:.55))/(v.poss?.9:1.05));overview(v,F);wp.lerp(p,u);wl.lerp(l,u);s={fov:lerp(46,g.fov,u),t:.14,id:"presnap"}}
 else s=gameplay(v,F,dt);
 // possession changed: walk round to the other side of the field
 if(swing>0&&!v.replay&&v.phase!=="dead"&&v.phase!=="intro"&&!s.cut){const a=Math.PI*ease(swing),ox=wp.x-F.x,oz=wp.z-F.z,lx=wl.x-F.x,lz=wl.z-F.z,c=Math.cos(a),n=Math.sin(a);wp.x=F.x+ox*c+oz*n;wp.z=F.z-ox*n+oz*c;wl.x=F.x+lx*c+lz*n;wl.z=F.z-lx*n+lz*c;swing=Math.max(0,swing-dt/1.7);s.t=.1}
 const id=s.cut||(s.id==="play"||s.id==="presnap"||s.id==="overview"||s.id==="settle"||s.id==="wide"?"game":s.id);tShot+=dt;
 const cut=!init||(id!==shot&&(s.cut||/^(td|r|b\d|tour)/.test(shot)||reduced||stable));if(id!==shot){shot=id;tShot=0}
 if(cut){pos.copy(wp);look.copy(wl);vp.set(0,0,0);vl.set(0,0,0);fovNow=s.fov;init=true}
 else{const k=stable&&!v.replay?1.7:1;damp(pos,wp,vp,s.t*k,dt);damp(look,wl,vl,s.t*k*.85,dt);fovNow+=(s.fov-fovNow)*(1-Math.exp(-dt*5))}
 cam.position.copy(pos);
 // keep out of the ground and the seats
 cam.position.y=Math.max(.7,cam.position.y);
 if(v.shake&&!reduced&&!stable&&!v.replay){const q=v.shake*.012;cam.position.x+=(Math.random()-.5)*q;cam.position.y+=(Math.random()-.5)*q}
 cam.lookAt(look);
 // hand-held breathing on the low shots
 if(!reduced&&!stable&&/^(td|rF|b0|tourC)/.test(shot)){const n=o.now;cam.rotateZ(Math.sin(n*1.1)*.004);cam.rotateX(Math.sin(n*1.7)*.0022)}
 const aspect=cam.aspect,f=aspect<1.5?2*Math.atan(Math.tan(fovNow*Math.PI/360)*Math.min(1.35,1.6/aspect))*180/Math.PI:fovNow;
 if(Math.abs(cam.fov-f)>.02){cam.fov=f;cam.updateProjectionMatrix()}
 cam.updateMatrixWorld();
 // where shadows should be sharpest
 const h=v.replay||id.startsWith("td")||id==="game"?1:.6;
 if(v.replay||id.startsWith("td")){const b=v.replay?v.ballW:V(wx(v.tdP.y),0,wz(v.tdP.x));if(b)return{x:b.x,z:b.z}}
 if(id==="game"||id==="broadcast"||id==="endzone"||id==="tactical")return{x:F.x*h,z:F.z-9};
 return{x:look.x*.5+pos.x*.5,z:look.z*.35+pos.z*.65};
}
// turn a stick direction (screen right, screen down) into field directions (downfield, across) for the current view
function steer(sx,sy){const w=view();if(w==="broadcast")return[sx,sy];if(w==="endzone")return[sy,-sx];return[-sy,sx]}
GB.cam={update,steer,view,VIEWS,NAMES,ANGLES,INTRO,name:()=>NAMES[view()],cycle(){const i=VIEWS.indexOf(view());GB.cfg.set("view",VIEWS[(i+1)%VIEWS.length]);return NAMES[view()]},cut(){init=false},shot:()=>shot,debug:null};
}
}
