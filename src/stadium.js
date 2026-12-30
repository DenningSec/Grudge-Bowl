// stadium.js: the Grudge Bowl venues, weather, lighting and matchday props. Original designs and code.
//
//  Three venues share one kit of parts (swept seating decks, suites, LED ribbons, roofs, boards):
//    bowl  "Grudge Field"        open-air bowl with a ring canopy
//    dome  "The Rivalry Dome"    closed roof, hanging centre board
//    yard  "Harborside Yard"     horseshoe with an open end, skyline, water and light towers
//  Weather: day, night, overcast, rain, snow. The dome always plays "indoor".
//  Everything static is merged into a few meshes, so a whole stadium costs about 40 draw calls.
//  Units are yards. Everything sits in one group that turns half a lap when possession changes, because the
//  game always attacks toward -Z: the building stays put relative to the teams, the camera swings to the other side.
"use strict";
{
const TH=window.THREE;
if(TH&&GB.field&&GB.crowd){
const {canvas,ctex,rnd,cl,lerp,ease,shade,glowTex}=GB.r3lib,{FW,HW,MX,MZ,font,crest,wordmark,sec,lum}=GB.field,TAU=Math.PI*2,hyp=Math.hypot;
const V3=(x,y,z)=>new TH.Vector3(x,y,z),CO=h=>new TH.Color(h).convertSRGBToLinear(); // artwork colours are sRGB, lighting is linear

const VENUE={bowl:{name:"Grudge Field",note:"Open-air bowl"},dome:{name:"The Rivalry Dome",note:"Indoor"},yard:{name:"Harborside Yard",note:"Open end, city skyline"}};
const WX={day:"Clear day",night:"Night",overcast:"Overcast",rain:"Rain",snow:"Snow",indoor:"Indoor"};
// lighting recipes. key = the shadow-casting light, hemi = sky and bounce light, crowd = spectator ambient/key,
// board = brightness of LED signs, lamps = brightness of the floodlight banks
const LOOK={
 day:{grade:"gbDay",sky:["#2c6fc4","#a9d0ee"],sun:[48,62,30],key:["#fff1d8",3.0],hemi:["#a9cdf5","#4b6a3c",.75],fill:["#bcd8ff",.35],crowd:["#8a94a6","#f2e6d0"],board:1.15,lamps:0,clouds:.45,greens:["#3a6b28","#4a7c33","#35602a"],shadow:.5,flash:0,window:.15,env:["#4f8fd6","#cfe3f2","#3c5a35","#7f8794",1]},
 night:{grade:"gbNight",sky:["#02040c","#10224a"],sun:[30,64,26],key:["#fff6ea",2.35],hemi:["#7e93c9","#1c2a1e",.42],fill:["#cfdcff",.75],crowd:["#606a86","#b9b4b6"],board:1.9,lamps:1,clouds:.12,greens:["#35682e","#437a39","#2b5529"],shadow:.42,flash:1,window:1,env:["#02040c","#101d3c","#173d22","#0c1220",6]},
 indoor:{grade:"gbDome",sky:["#1a2130","#2a3446"],sun:[14,66,22],key:["#fdfbf6",2.1],hemi:["#c3cfe6","#33443a",.62],fill:["#dfe8ff",.7],crowd:["#6a7288","#bdbab8"],board:1.7,lamps:1,clouds:0,greens:["#376b30","#467d3b","#2c582b"],shadow:.4,flash:.9,window:1,env:["#565f70","#39424f","#1f4428","#1a2130",5]},
 overcast:{grade:"gbGrey",sky:["#7f8d9c","#c3ccd3"],sun:[20,70,24],key:["#eef3f8",1.15],hemi:["#cfdae6","#4b5a44",1.15],fill:["#dbe6f2",.35],crowd:["#929aa6","#c3c6ca"],board:1.35,lamps:.55,clouds:1,greens:["#3a6832","#48793c","#32592d"],shadow:.62,flash:.15,window:.5,env:["#9aa6b2","#c9d1d8","#3c5238","#6a727c",1]},
 rain:{grade:"gbRain",sky:["#0d131d","#2b3644"],sun:[24,66,26],key:["#eef4ff",1.75],hemi:["#8ea3bd","#22302a",.55],fill:["#c6d8f2",.7],crowd:["#5c6675","#a3a8b0"],board:1.9,lamps:1,clouds:1,greens:["#2e5c2b","#3a6b34","#264b25"],shadow:.45,flash:.6,window:1,wet:1,env:["#141b26","#33404f","#1c3826","#141a24",7]},
 snow:{grade:"gbSnow",sky:["#8a97a6","#cdd6df"],sun:[22,66,26],key:["#f6f8ff",1.45],hemi:["#dbe5f2","#8c979c",.95],fill:["#dfe9f7",.45],crowd:["#959eac","#c6cad2"],board:1.5,lamps:.8,clouds:1,greens:["#45703c","#527d47","#5b7a5a"],shadow:.6,flash:.3,window:.7,snow:.85,env:["#aab5c1","#d8dfe6","#9aa79f","#7d858f",1.5]}
};
// colour grades live with the pipeline's own; these are additions only
Object.assign(GB.rc.GRADE,{
 gbDay:{exposure:.62,sat:1.12,contrast:1.05,lift:[.004,.006,.012],gamma:[1,1,1.01],gain:[1.02,1,.97],wb:[1.02,1,.97],vig:.2,haze:[.42,.55,.72],hazeD:.00075,hazeStart:60,ao:.9,sky:.0},
 gbNight:{exposure:.86,sat:1.08,contrast:1.07,lift:[.006,.009,.017],gamma:[1,1,1.02],gain:[1.02,1,.99],wb:[1,1,1],vig:.3,haze:[.045,.062,.11],hazeD:.0016,hazeStart:45,ao:.9,sky:.35},
 gbDome:{exposure:.86,sat:1.08,contrast:1.06,lift:[.007,.008,.012],gamma:[1,1,1],gain:[1.02,1,.98],wb:[1.01,1,.98],vig:.28,haze:[.09,.1,.125],hazeD:.0012,hazeStart:55,ao:.95,sky:.4},
 gbGrey:{exposure:.72,sat:.95,contrast:1.05,lift:[.006,.008,.012],gamma:[1,1,1.01],gain:[1,1,1],wb:[.99,1,1.02],vig:.26,haze:[.44,.48,.52],hazeD:.0017,hazeStart:45,ao:1,sky:.15},
 gbRain:{exposure:.88,sat:.98,contrast:1.08,lift:[.006,.01,.017],gamma:[1,1,1.02],gain:[.99,1,1.02],wb:[.97,1,1.04],vig:.36,haze:[.1,.125,.16],hazeD:.0042,hazeStart:30,ao:.95,sky:.6},
 gbSnow:{exposure:.64,sat:.92,contrast:1.03,lift:[.01,.012,.016],gamma:[1,1,1.01],gain:[1,1,1.01],wb:[.98,1,1.03],vig:.22,haze:[.6,.65,.71],hazeD:.0024,hazeStart:45,ao:.95,sky:.35}});
const TIERQ={high:{crowd:42000,paint:2048,led:4096,rain:4200,snow:4200,step:3,extras:true,side:1},medium:{crowd:20000,paint:2048,led:2048,rain:2200,snow:2400,step:4,extras:true,side:.75},low:{crowd:9000,paint:1024,led:2048,rain:700,snow:800,step:9,extras:false,side:.45}};

// ---------- which venue and weather ----------
// "auto" gives indoor teams the dome and draws the weather for everyone else, colder teams getting more snow
const INDOOR=/Detroit|Minnesota|New Orleans|Atlanta|Indianapolis|Houston|Arizona|Las Vegas|Dallas|Los Angeles/,COLD=/Buffalo|Green Bay|Chicago|Cleveland|Pittsburgh|New England|Denver|New York|Cincinnati|Kansas/,WET=/Seattle|Miami|Tampa|Carolina|Jacksonville|San Francisco|Philadelphia|Washington|Baltimore|Tennessee/;
let nonce=Math.floor(Math.random()*1e4);
function resolve(teams){
 const ov=GB.cfg.get("venue"),ow=GB.cfg.get("weather"),name=teams[0][1],h=k=>{let a=nonce*7+k*131;for(const c of teams[0][0]+teams[1][0])a=(a*31+c.charCodeAt(0))%99991;return a/99991};
 const venue=VENUE[ov]?ov:INDOOR.test(name)?"dome":h(1)<.5?"bowl":"yard";
 let wx=LOOK[ow]&&ow!=="indoor"?ow:null;
 if(!wx){const r=h(2),snow=COLD.test(name)?.25:.03,rain=WET.test(name)?.28:.12;wx=r<snow?"snow":r<snow+rain?"rain":r<snow+rain+.13?"overcast":r<snow+rain+.13+.32?"day":"night"}
 if(venue==="dome")wx="indoor";
 return{venue,wx,key:venue+"|"+wx,name:VENUE[venue].name,label:WX[wx]};
}

// ---------- geometry kit ----------
// a mesh being collected: positions, normals, uvs and colours of many parts that will share one draw call
function Bag(){
 const pos=[],nor=[],uv=[],col=[];const t=V3(),a=V3(),b=V3();
 const quad=(p0,p1,p2,p3,u0,v0,u1,v1,c,c2)=>{ // p0 p1 bottom, p2 p3 top (p2 above p0)
  a.set(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]);b.set(p2[0]-p0[0],p2[1]-p0[1],p2[2]-p0[2]);t.crossVectors(a,b).normalize();c2=c2||c;
  pos.push(...p0,...p1,...p2,...p2,...p1,...p3);for(let k=0;k<6;k++)nor.push(t.x,t.y,t.z);uv.push(u0,v0,u1,v0,u0,v1,u0,v1,u1,v0,u1,v1);col.push(...c,...c,...c2,...c2,...c,...c2)};
 const geo=(g,m,c)=>{const q=g.index?g.toNonIndexed():g;q.applyMatrix4(m);const P=q.attributes.position,N=q.attributes.normal,U=q.attributes.uv;for(let i=0;i<P.count;i++){pos.push(P.getX(i),P.getY(i),P.getZ(i));nor.push(N.getX(i),N.getY(i),N.getZ(i));uv.push(U?U.getX(i):0,U?U.getY(i):0);col.push(...c)}q.dispose();if(q!==g)g.dispose()};
 const M=new TH.Matrix4(),Q=new TH.Quaternion(),E=new TH.Euler();
 const at=(x,y,z,rx=0,ry=0,rz=0)=>M.compose(V3(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),V3(1,1,1));
 return{quad,geo,
  box:(x,y,z,w,h,d,c,ry=0,rx=0,rz=0)=>geo(new TH.BoxGeometry(w,h,d),at(x,y,z,rx,ry,rz),c),
  cyl:(x,y,z,r0,r1,h,c,n=12,rx=0,ry=0,rz=0)=>geo(new TH.CylinderGeometry(r1,r0,h,n),at(x,y,z,rx,ry,rz),c),
  beam:(p,q,w,h,c)=>{const d=V3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),L=d.length();const m=new TH.Matrix4().lookAt(V3(0,0,0),d,Math.abs(d.y/L)>.98?V3(1,0,0):V3(0,1,0));m.setPosition((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2);geo(new TH.BoxGeometry(w,h,L),m,c)},
  count:()=>pos.length/9,
  mesh(mat){const g=new TH.BufferGeometry();g.setAttribute("position",new TH.Float32BufferAttribute(pos,3));g.setAttribute("normal",new TH.Float32BufferAttribute(nor,3));g.setAttribute("uv",new TH.Float32BufferAttribute(uv,2));g.setAttribute("color",new TH.Float32BufferAttribute(col,3));return new TH.Mesh(g,mat)}};
}
// the bowl's plan: a rounded rectangle, sampled counter-clockwise. th = turned angle, so arc length at offset d is s + th*d
function plan(ax,az,rc,step,cuts){
 const P=[];let s=0;
 const side=(x0,z0,x1,z1,nx,nz,th,br=[])=>{const L=hyp(x1-x0,z1-z0),n=Math.max(1,Math.round(L/step)),ts=new Set();for(let i=0;i<=n;i++)ts.add(+(i/n).toFixed(4));for(const b of br)ts.add(+cl(b/L,0,1).toFixed(4));
  [...ts].sort((a,b)=>a-b).forEach((t,i,A)=>{if(i&&(t-A[i-1])*L<.35&&!br.some(b=>Math.abs(b/L-t)<1e-3))return;P.push({x:lerp(x0,x1,t),z:lerp(z0,z1,t),nx,nz,s:s+L*t,th})});s+=L};
 const corner=(cx,cz,a0)=>{const L=rc*Math.PI/2,n=Math.max(4,Math.round((L+40)/Math.max(step*2.2,7)));for(let i=1;i<n;i++){const a=a0+i/n*Math.PI/2;P.push({x:cx+Math.cos(a)*rc,z:cz+Math.sin(a)*rc,nx:Math.cos(a),nz:Math.sin(a),s:s+L*i/n,th:a})}s+=L};
 const X=ax-rc,Z=az-rc;
 side(ax,-Z,ax,Z,1,0,0);corner(X,Z,0);side(X,az,-X,az,0,1,Math.PI/2,cuts.map(c=>X-c));corner(-X,Z,Math.PI/2);side(-ax,Z,-ax,-Z,-1,0,Math.PI);corner(-X,-Z,Math.PI);side(-X,-az,X,-az,0,-1,Math.PI*1.5,cuts.map(c=>c+X));corner(X,-Z,Math.PI*1.5);
 P.push({...P[0],s,th:TAU});P.total=s;return P;
}
const at=(p,d,y)=>[p.x+p.nx*d,y,p.z+p.nz*d];
// sweep a profile [[offset,height],...] around the plan
function sweep(bag,path,prof,o={}){
 const us=o.u||8,c=o.c||[1,1,1];
 for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1];if(o.skip&&o.skip(a,b))continue;
  for(let j=0;j<prof.length-1;j++){const [d0,y0]=prof[j],[d1,y1]=prof[j+1];if(o.skipJ&&o.skipJ(a,b,j))continue;
   const v0=o.v?o.v[j%o.v.length][0]:j/(prof.length-1),v1=o.v?o.v[j%o.v.length][1]:(j+1)/(prof.length-1),k=o.cj?o.cj(j,a,b):c;
   bag.quad(at(a,d0,y0),at(b,d0,y0),at(a,d1,y1),at(b,d1,y1),(a.s+a.th*d0)/us,v0,(b.s+b.th*d0)/us,v1,k,o.cj2?o.cj2(j):k)}}
}

// ---------- textures ----------
// Low quality paints the scenery at half size: same drawing code, a quarter of the memory. Boards and LEDs stay sharp.
let texScale=1;
const pic=(w,h)=>{const r=canvas(w*texScale,h*texScale);r[1].scale(texScale,texScale);return r};
const T0=(k,f)=>GB.rc.cache.tex("gbst|"+k+(texScale<1?"|half":""),f);
function seatTex(c1,c2,full){
 const [c,x]=pic(512,256);x.fillStyle="#4c5057";x.fillRect(0,128,512,128);
 for(let i=0;i<900;i++){x.fillStyle=i%2?"rgba(0,0,0,.08)":"rgba(255,255,255,.06)";x.fillRect(rnd(i)*512,128+rnd(i*3)*128,3,2)}
 x.fillStyle="#8d8a70";x.fillRect(0,250,512,6);
 x.fillStyle="#3a3d43";x.fillRect(0,0,512,128);
 for(let i=0;i<8;i++){const cc=i%8===7?c2:c1;x.fillStyle=shade(cc,-.35);x.fillRect(i*64+5,40,54,88);x.fillStyle=cc;x.beginPath();x.roundRect?x.roundRect(i*64+7,8,50,78,9):x.rect(i*64+7,8,50,78);x.fill();x.fillStyle="rgba(255,255,255,.16)";x.fillRect(i*64+12,14,40,8);x.fillStyle="rgba(0,0,0,.25)";x.fillRect(i*64+12,60,40,4)}
 // on lower settings a painted crowd fills the gaps between the instanced fans
 if(full)for(let i=0;i<8;i++){if(rnd(i*3.1)<.15)continue;const X=i*64+32,cc=[c1,c2,"#d9dce2","#2a3142","#6d2b2b","#38486a"][Math.floor(rnd(i*7.7)*6)],sk=GB.crowd.SKINS[Math.floor(rnd(i*5.3)*6)];x.fillStyle=cc;x.beginPath();x.ellipse(X,96,25,44,0,0,TAU);x.fill();x.fillStyle=sk;x.beginPath();x.ellipse(X,34,12,16,0,0,TAU);x.fill();x.fillStyle=rnd(i*9)<.5?"#1a1310":cc;x.beginPath();x.ellipse(X,24,13,10,0,0,TAU);x.fill()}
 return ctex(c,{rep:true,aniso:8});
}
// luxury suites: glazed rooms with people, screens and warm light
const suiteTex=()=>T0("suite",()=>{const [c,x]=pic(2048,256);x.fillStyle="#0b0d12";x.fillRect(0,0,2048,256);
 for(let i=0;i<16;i++){const X=i*128,w=128,on=rnd(i*3.3)>.12,warm=["#ffcf8a","#ffdba8","#ffe6c4","#cfe0ff"][Math.floor(rnd(i*7.1)*4)];const g=x.createLinearGradient(0,20,0,236);g.addColorStop(0,on?shade(warm,-.18):"#141821");g.addColorStop(.35,on?shade(warm,-.5):"#0e1118");g.addColorStop(1,on?shade(warm,-.86):"#0a0c11");x.fillStyle=g;x.fillRect(X+5,18,w-10,214);
  if(on){for(let k=0;k<3;k++){x.fillStyle="#fff6df";x.beginPath();x.ellipse(X+24+k*40,30,12,4,0,0,TAU);x.fill()}x.fillStyle=rnd(i*11)>.5?"#3d7bd8":"#c43b46";x.fillRect(X+w/2-24,60,48,28);x.fillStyle="rgba(255,255,255,.5)";x.fillRect(X+w/2-18,66,20,4);
   const n=2+Math.floor(rnd(i*5)*4);for(let k=0;k<n;k++){const px=X+16+rnd(i*9+k*3)*(w-32),h=78+rnd(i+k*7)*26,cc=["#1d222d","#30384a","#5a2730","#d8dbe2","#26412f"][Math.floor(rnd(i*2+k*5)*5)];x.fillStyle=cc;x.beginPath();x.ellipse(px,232-h*.36,13,h*.42,0,0,TAU);x.fill();x.fillStyle=GB.crowd.SKINS[Math.floor(rnd(i*4+k*9)*6)];x.beginPath();x.ellipse(px,232-h*.86,7,9,0,0,TAU);x.fill()}}
  x.fillStyle="#cfd4dc";x.fillRect(X,14,5,226);x.fillStyle="rgba(190,215,255,.13)";x.beginPath();x.moveTo(X+20,18);x.lineTo(X+56,18);x.lineTo(X+22,232);x.lineTo(X+5,232);x.lineTo(X+5,100);x.fill()}
 x.fillStyle="#b9bfc9";x.fillRect(0,0,2048,16);x.fillStyle="#6b717c";x.fillRect(0,14,2048,3);x.fillStyle="#9aa1ad";x.fillRect(0,232,2048,24);return ctex(c,{rep:true,aniso:8})});
// outside wall: open concourses behind a screen of metal fins, raking concrete frames and glass gates.
// em=true paints only what glows at night, on black
const facadeTex=em=>T0("facade"+(em?"E":""),()=>{const [c,x]=pic(1024,1024),W=1024;const g=x.createLinearGradient(0,0,0,W);g.addColorStop(0,"#5d6675");g.addColorStop(1,"#3a414d");x.fillStyle=em?"#000":g;x.fillRect(0,0,W,W);
 // two tall open concourses, lit from inside
 for(const [y,h] of[[250,190],[520,210]]){const k=x.createLinearGradient(0,y,0,y+h);if(em){k.addColorStop(0,"#ffcf8a");k.addColorStop(.35,"#7a552c");k.addColorStop(1,"#120c06")}else{k.addColorStop(0,"#6d5a44");k.addColorStop(.3,"#2c2a2c");k.addColorStop(1,"#14171d")}x.fillStyle=k;x.fillRect(0,y,W,h);
  for(let i=0;i<9;i++){x.fillStyle=em?"rgba(0,0,0,.75)":"rgba(10,12,16,.8)";const X=rnd(i*7+y)*W;x.fillRect(X,y+h*.35,18+rnd(i*3+y)*60,h*.65)}
  if(!em){x.fillStyle="#a9b1bd";x.fillRect(0,y+h,W,16);x.fillStyle="#1b2029";x.fillRect(0,y+h+16,W,10);x.fillStyle="#8a93a1";x.fillRect(0,y+h*.72,W,5)}}
 // metal fin screen across the top
 for(let i=0;i<64;i++){const X=i*16;x.fillStyle=em?"#000":i%2?"#77818f":"#4b5361";x.fillRect(X,0,9,232);if(!em){x.fillStyle="rgba(255,255,255,.16)";x.fillRect(X,0,2,232)}}
 if(!em){x.fillStyle="#c4121f";x.fillRect(0,232,W,10)}
 // glass gates at street level
 for(let i=0;i<16;i++){x.fillStyle=em?(rnd(i*5)>.3?"#e8b878":"#4a3a28"):"#20303f";x.fillRect(i*64+4,790,56,234);if(!em){x.fillStyle="rgba(190,215,240,.18)";x.fillRect(i*64+8,790,16,234)}}
 if(!em){x.fillStyle="#9aa3b0";x.fillRect(0,776,W,14)}
 // raking frames
 for(let i=0;i<4;i++){x.fillStyle=em?"#000":"#aab2bd";x.beginPath();x.moveTo(i*256+20,240);x.lineTo(i*256+58,240);x.lineTo(i*256+92,W);x.lineTo(i*256+44,W);x.fill();if(!em){x.fillStyle="rgba(0,0,0,.4)";x.beginPath();x.moveTo(i*256+58,240);x.lineTo(i*256+66,240);x.lineTo(i*256+102,W);x.lineTo(i*256+92,W);x.fill()}}
 return ctex(c,{rep:true,aniso:8})});
const lampTex=()=>T0("lamp",()=>{const [c,x]=pic(256,128);x.fillStyle="#0a0c10";x.fillRect(0,0,256,128);for(let j=0;j<3;j++)for(let i=0;i<7;i++){const g=x.createRadialGradient(20+i*36,22+j*42,1,20+i*36,22+j*42,17);g.addColorStop(0,"#fff");g.addColorStop(.7,"#fff7e6");g.addColorStop(1,"#6d6a60");x.fillStyle=g;x.beginPath();x.arc(20+i*36,22+j*42,16,0,TAU);x.fill()}return ctex(c)});
const tunnelTex=c1=>{const [c,x]=pic(256,160);x.fillStyle="#07090d";x.fillRect(0,0,256,160);
 for(let k=0;k<7;k++){const s=1/(1+k*.55),w=256*s,h=160*s,X=128-w/2,Y=92-h*.575;const v=Math.round(26+k*17);x.fillStyle=`rgb(${v},${v+2},${v+7})`;x.fillRect(X,Y,w,h);x.fillStyle=c1;x.fillRect(X,Y+h*.5,w*.07,h*.18);x.fillRect(X+w*.93,Y+h*.5,w*.07,h*.18);x.fillStyle="#fff3d8";x.fillRect(X+w*.38,Y+h*.03,w*.24,h*.05);x.fillStyle="rgba(0,0,0,.35)";x.fillRect(X,Y+h*.86,w,h*.14)}
 x.fillStyle="#fff";x.globalAlpha=.7;x.fillRect(108,70,40,34);x.globalAlpha=1;return ctex(c)};
const windowTex=em=>T0("windows"+(em?"E":""),()=>{const [c,x]=pic(256,512);x.fillStyle=em?"#000":"#4a5360";x.fillRect(0,0,256,512);for(let j=0;j<40;j++){const fl=rnd(j*3.1)>.8;for(let i=0;i<14;i++){const on=rnd(i*3.7+j*11.3)>(fl?.3:.8);x.fillStyle=on?(em?["#c99d5c","#b9a884","#6f86a8"][Math.floor(rnd(i+j*5)*3)]:"#5f6b78"):em?"#000":"#27303c";x.fillRect(i*18+3,j*12.8+3,14,8)}}return ctex(c,{rep:true,aniso:4})});
const signTex=(key,w,h,f)=>T0("sign"+key,()=>{const [c,x]=pic(w,h);f(x,w,h);return ctex(c,{aniso:8})});

// ---------- LED boards. Messages are original; sponsors are invented jokes ----------
const ADS=[["GRUDGE BOWL","#c4121f"],["LATE HIT ENERGY","#ff8a00"],["BRAGGING RIGHTS MUTUAL","#0b2f66"],["NO REFS. NO MERCY.","#111722"],["UNCLE GARY'S NACHO BUNKER","#a85b00"],["SORE LOSER MATTRESS CO.","#3c2a78"],["FOURTH AND LONG JOHNS","#8c1d2c"],["THE GROUP CHAT IS WATCHING","#075e54"]];
function ribbonCanvas(size){const [c,x]=canvas(size,size/32);const t=ctex(c,{rep:true,aniso:8});return{c,x,t,state:""}}
function paintRibbon(R,st,teams,poss){
 const key=[st.kind,st.side,poss,teams[0][0],teams[1][0]].join();if(R.state===key)return;R.state=key;const {c,x,t}=R,W=c.width,H=c.height;
 const cell=(px,w,txt,bg,fg,mark)=>{x.fillStyle=bg;x.fillRect(px,0,w,H);const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"rgba(255,255,255,.12)");g.addColorStop(1,"rgba(0,0,0,.25)");x.fillStyle=g;x.fillRect(px,0,w,H);if(mark)crest(x,px+H*.75,H/2,H*.4);x.fillStyle=fg;x.font=font(H*.66,800,"italic");x.textAlign="center";x.textBaseline="middle";x.fillText(txt,px+w/2+(mark?H*.45:0),H*.54,w-H*(mark?1.8:.6))};
 if(st.kind==="td"||st.kind==="int"||st.kind==="noise"||st.kind==="special"||st.kind==="first"){const tm=teams[st.side??0],a=GB.col(tm),b=sec(tm),txt={td:"TOUCHDOWN",int:"INTERCEPTION",noise:"MAKE SOME NOISE",special:"SPECIAL WEAPON",first:"FIRST DOWN"}[st.kind],n=8,w=W/n;
  for(let i=0;i<n;i++)cell(i*w,w,i%2?GB.nick(tm).toUpperCase()+"!":txt,i%2?b:a,i%2?(lum(b)>.4?"#0b0d12":"#fff"):(lum(a)>.5?"#0b0d12":"#fff"))}
 else{const L=[...ADS];L.splice(2,0,[GB.nick(teams[0]).toUpperCase(),GB.col(teams[0])]);L.splice(6,0,[GB.nick(teams[1]).toUpperCase(),GB.col(teams[1])]);const w=W/L.length;L.forEach(([s,bg],i)=>cell(i*w,w,s,bg,lum(bg)>.5?"#0b0d12":"#fff",i===0))}
 t.needsUpdate=true;
}
// emissive panels with a visible LED pixel grid up close
function ledMat(map,power,rows,cols){
 const m=new TH.MeshBasicMaterial({map,side:TH.DoubleSide});m.color.setScalar(power);
 m.onBeforeCompile=s=>{s.uniforms.uGrid={value:new TH.Vector2(cols,rows)};s.fragmentShader="uniform vec2 uGrid;\n"+s.fragmentShader.replace("#include <map_fragment>",TH.ShaderChunk.map_fragment+`
  {vec2 gg=vUv*uGrid;float fw=max(fwidth(gg.x),fwidth(gg.y));vec2 f=abs(fract(gg)-.5);float dotm=smoothstep(.5,.34,max(f.x,f.y));diffuseColor.rgb*=mix(1.,.35+.95*dotm,smoothstep(.6,.2,fw));}`)};
 m.customProgramCacheKey=()=>"gbled";return m;
}

// ---------- the video board ----------
function drawBoard(B,v){
 const cs=Math.ceil(Math.max(0,v.clock)),key=[v.score,v.q,cs,v.msg&&v.msg.text,v.replay,v.down,v.poss,v.t[0][0],v.t[1][0]].join("|");
 if(key===B.key)return;B.key=key;const {c,x}=B,W=c.width,H=c.height;
 x.fillStyle="#04070d";x.fillRect(0,0,W,H);
 const poss=v.poss;
 for(const i of[0,1]){const t=v.t[i],a=GB.col(t),px=i?W-352:0,fg=lum(a)>.5?"#0b0d12":"#fff";const g=x.createLinearGradient(0,70,0,H-84);g.addColorStop(0,shade(a,.12));g.addColorStop(1,shade(a,-.35));x.fillStyle=g;x.beginPath();if(i){x.moveTo(px+34,70);x.lineTo(W,70);x.lineTo(W,H-84);x.lineTo(px,H-84)}else{x.moveTo(0,70);x.lineTo(352,70);x.lineTo(318,H-84);x.lineTo(0,H-84)}x.fill();
  x.fillStyle=sec(t);x.fillRect(px,H-94,352,10);x.textAlign="center";x.textBaseline="middle";x.fillStyle=fg;x.font=font(58,800,"italic");x.fillText(GB.nick(t).toUpperCase(),px+(i?192:160),112,270);x.font=font(196,800);x.fillText(v.score[i],px+(i?192:160),242);
  if(poss===i){x.fillStyle="#ffd21f";x.beginPath();x.ellipse(px+(i?192:160),338,20,10,0,0,TAU);x.fill()}}
 x.fillStyle="#0d1523";x.fillRect(0,0,W,70);x.fillStyle="#c4121f";x.fillRect(0,66,W,5);x.fillStyle="#fff";x.font=font(46,800,"italic");x.fillText(v.replay?"INSTANT REPLAY":"GRUDGE BOWL",W/2,36);crest(x,W/2-230,34,27);crest(x,W/2+230,34,27);
 x.fillStyle="#fff";x.font=font(48,700);x.fillText(v.q<5?["1ST","2ND","3RD","4TH"][v.q-1]:"OT",W/2,128);x.font=font(112,800);x.fillText(`${Math.floor(cs/60)}:${String(cs%60).padStart(2,"0")}`,W/2,214);x.fillStyle="#ffd21f";x.font=font(44,700);x.fillText((v.down||"").split("  ")[0].toUpperCase(),W/2,300);
 const m=v.msg&&!v.replay&&v.msg.text;x.fillStyle=m?"#c4121f":"#0d1523";x.fillRect(0,H-84,W,84);x.fillStyle="#fff";x.font=font(m?64:44,800,"italic");x.fillText(m||(v.down?(v.down.split("  ")[1]||"").toUpperCase():"BRAGGING RIGHTS ON THE LINE"),W/2,H-40,W-40);
 B.t.needsUpdate=true;
}

// ================= the build =================
function build(o){
 const {scene,teams,renderer,tierName,tier}=o,E=resolve(teams),L=LOOK[E.wx],q=TIERQ[tierName]||TIERQ.medium,low=tierName==="low",gl2=renderer.capabilities.isWebGL2;texScale=low?.5:1;
 const root=new TH.Group(),venue=E.venue,dome=venue==="dome",yard=venue==="yard";scene.add(root);
 const ST={root,env:E,look:L,q,lamps:[],U:{uTime:{value:0}},t:0,hype:0,wave:0,led:{kind:"idle"}};
 const AX=HW+MX,AZ=60+MZ,TX=19,TW=3.6,cuts=[TX-TW,TX+TW,-TX-TW,-TX+TW],path=plan(AX,AZ,21,q.step,cuts),wide=plan(AX,AZ,21,Math.max(9,q.step*2),[]);
 const c1=GB.col(teams[0]),c2=sec(teams[0]),v1=GB.col(teams[1]),v2=sec(teams[1]);
 const G=k=>{k=k*k*.62;return[k,k*1.01,k*1.05]}; // neutral concrete tint
 // open end: the horseshoe loses its upper decks beyond this point
 const openEnd=(a,b)=>yard&&a.nz<-.35&&b.nz<-.35;

 // ----- lights and reflections -----
 const hemi=new TH.HemisphereLight(CO(L.hemi[0]),CO(L.hemi[1]),L.hemi[2]);scene.add(hemi);
 const key=new TH.DirectionalLight(CO(L.key[0]),L.key[1]);ST.key=key;key.castShadow=tier.shadow>0;
 if(tier.shadow){key.shadow.mapSize.set(tier.shadow,tier.shadow);const sc=key.shadow.camera;sc.left=sc.bottom=-30;sc.right=sc.top=30;sc.near=10;sc.far=190;key.shadow.bias=-.0004;key.shadow.normalBias=.03;key.shadow.radius=E.wx==="day"?1.5:3.5}
 scene.add(key,key.target);
 const fill=new TH.DirectionalLight(CO(L.fill[0]),L.fill[1]);fill.position.set(-45,46,-40);scene.add(fill);const rim=new TH.DirectionalLight(0xffffff,L.fill[1]*.6);rim.position.set(6,26,-80);scene.add(rim);
 const e=L.env,night=L.lamps>.7;
 ST.envMap=GB.rc.environment(renderer,{sky:[e[0],e[1]],ground:e[2],bowl:e[3],banks:night?[{color:"#fff6e8",intensity:e[4],count:14,height:26,radius:44,w:7,h:2.2},{color:"#a9c4ff",intensity:e[4]*.35,count:6,height:8,radius:50,w:14,h:2,off:.3}]:[{color:"#fff4dc",intensity:E.wx==="day"?22:4,count:1,height:38,radius:30,w:9,h:9,off:.6}]});

 // ----- sky -----
 if(!dome){const [c,x]=pic(1024,512),g=x.createLinearGradient(0,0,0,300);g.addColorStop(0,L.sky[0]);g.addColorStop(1,L.sky[1]);x.fillStyle=g;x.fillRect(0,0,1024,512);
  const im=x.getImageData(0,0,1024,300),D=im.data,cov=L.clouds,cc=E.wx==="night"?[26,36,62]:E.wx==="rain"?[58,68,82]:[250,251,253];
  if(cov)for(let j=0;j<300;j++){const el=(256-j)/256,per=1/(.12+Math.max(0,el));for(let i=0;i<1024;i++){const u=i/1024*16,n=GB.rc.fbm(u,j/300*8*(.6+per*.25),16,61,5),a=cl((n-(.72-cov*.42))*4.2,0,1)*cl((256-j)/46,0,1)*(cov>.9?.75:.9),sh=.72+.28*cl((n-.4)*3,0,1),k=(j*1024+i)*4;for(let z=0;z<3;z++)D[k+z]=D[k+z]*(1-a)+cc[z]*sh*a}}
  x.putImageData(im,0,0);
  if(E.wx==="night")for(let i=0;i<900;i++){x.globalAlpha=.25+rnd(i*3)*.7;x.fillStyle="#dfe8ff";x.fillRect(rnd(i)*1024,rnd(i*1.9)*210,1,1)}x.globalAlpha=1;
  const m=new TH.Mesh(new TH.SphereGeometry(1100,48,24),new TH.MeshBasicMaterial({map:ctex(c),side:TH.BackSide,depthWrite:false}));m.material.color.setScalar(E.wx==="day"?1.9:E.wx==="night"?1:1.55);m.position.y=-20;m.renderOrder=-10;root.add(m);
  if(E.wx==="day"){const s=new TH.Sprite(new TH.SpriteMaterial({map:glowTex(),color:CO(0xfff0cc),transparent:true,depthWrite:false,blending:TH.AdditiveBlending}));s.material.color.multiplyScalar(4);const d=V3(...L.sun).normalize().multiplyScalar(900);s.position.copy(d);s.scale.setScalar(190);root.add(s)}}

 // ----- field -----
 const F=GB.field.build({teams,tier,q,gl2,look:{greens:L.greens,wet:L.wet,snow:dome?0:L.snow}});root.add(F.mesh);ST.field=F.mesh;

 // ----- materials -----
 const grit=T0("grit",()=>{const s=256,c=GB.rc.canvas(s,s),x=c.getContext("2d"),im=x.createImageData(s,s);for(let j=0;j<s;j++)for(let i=0;i<s;i++){const k=(j*s+i)*4,v=205+GB.rc.fbm(i/s*8,j/s*8,8,71,4)*50-(i%128<2||j%128<2?26:0);im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=255}x.putImageData(im,0,0);return GB.rc.texOf(c,{rep:true,srgb:true,aniso:4})});
 const conc=new TH.MeshStandardMaterial({map:grit,vertexColors:true,roughness:.88,metalness:0,side:TH.DoubleSide,envMapIntensity:.45});
 const steel=new TH.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.45,side:TH.DoubleSide,envMapIntensity:.9});
 const seatT=seatTex(c1==="#1c1c1c"?"#2a2d33":c1,c2,q.crowd<15000);ST.own=[seatT];
 const seatM=new TH.MeshStandardMaterial({map:seatT,vertexColors:true,roughness:.72,side:TH.DoubleSide,envMapIntensity:.35});if(tier.direct)seatM.color.setScalar(.45);
 const B=Bag(),S=Bag(),M=Bag(),W1=Bag(),LED=Bag(),LED2=Bag();

 // ----- field wall: padding with an LED board on the sidelines -----
 const tun=(a,b)=>Math.abs(a.nz)>.99&&Math.abs(b.nz)>.99&&Math.abs(Math.abs((a.x+b.x)/2)-TX)<TW;
 const pad=CO(shade(c1,-.12)),padC=[pad.r,pad.g,pad.b];
 sweep(B,path,[[-.18,0],[-.18,1.5],[.1,1.62],[1.6,1.62]],{skip:tun,cj:j=>j<2?padC:G(.42),u:4});
 for(const p of[0]){const lw=plan(AX-.24,AZ-.24,20.76,9,[]);sweep(LED,lw,[[0,.22],[0,1.34]],{u:44,skip:(a,b)=>!(Math.abs(a.nx)>.99&&Math.abs(b.nx)>.99)})}

 // ----- seating decks -----
 const seats=[],decks=[];
 const tier3=(name,d0,y0,rows,tread,h0,h1,skip,sh)=>{
  const prof=[[d0,y0]];let d=d0,y=y0;const rowAt=[];
  for(let r=0;r<rows;r++){const h=lerp(h0,h1,r/rows);rowAt.push([d,y,h]);d+=tread;prof.push([d,y]);y+=h;prof.push([d,y])}
  const k=r=>{const s=sh(r/rows);return[s,s,s]};
  if(low){const p2=[];for(let r=0;r<=rows;r+=2){const w=r<rows?rowAt[r]:[d,y];p2.push([w[0],w[1]])}sweep(S,path,p2,{u:5.2,v:[[.5,1]],skip,cj:j=>k(j*2)})}
  else sweep(S,path,prof,{u:5.2,v:[[0,.5],[.5,1]],skip,cj:j=>k(j>>1),skipJ:(a,b,j)=>name==="lower"&&j<TROW*2&&tun(a,b)});
  decks.push({name,rowAt,tread,d1:d,y1:y,sh,rows,skip});return[d,y]};
 const TROW=9;
 const [ld,ly]=tier3("lower",1.6,1.85,26,.92,.36,.58,null,t=>1-.38*Math.max(0,t-.55)/.45);
 // aisles: evenly spaced along the straights, fanned round the corners
 const aisles=[];{let last=-99;for(const p of path){if(p===path[path.length-1])break;const len=p.s+p.th*14;if(len-last>=13.5){aisles.push(p);last=len}}}
 for(const D of decks)for(const a of aisles){if(D.skip&&D.skip(a,a))continue;const tx=-a.nz*.55,tz=a.nx*.55,g=G(.95);D.rowAt.forEach(([d,y,h],r)=>{if(low&&r%3)return;if(D.name==="lower"&&r<TROW&&Math.abs(a.nz)>.99&&Math.abs(Math.abs(a.x)-TX)<TW+1)return;
  const st=low?3:1,P=(dd,yy,s)=>[a.x+a.nx*dd+tx*s,yy,a.z+a.nz*dd+tz*s],T=D.tread*st,H=h*st;B.quad(P(d,y+.04,-1),P(d,y+.04,1),P(d+T,y+.04+(low?H:0),-1),P(d+T,y+.04+(low?H:0),1),0,0,.2,.1,g);if(!low)B.quad(P(d+D.tread-.05,y,-1),P(d+D.tread-.05,y,1),P(d+D.tread-.05,y+h+.04,-1),P(d+D.tread-.05,y+h+.04,1),0,0,.2,.1,G(.6))})}
 // concourse level behind the lower deck: first ring of suites, tucked under the club deck
 const CD=21.8,CY0=17.4;
 sweep(W1,path,[[ld,ly],[ld,CY0-1.7]],{u:22,skip:openEnd});
 // club deck
 const [cd,cy]=tier3("club",CD,CY0,7,.95,.5,.58,openEnd,()=>.92);
 sweep(LED,wide,[[CD-.05,CY0-1.55],[CD-.05,CY0+.12]],{u:44,skip:openEnd});
 sweep(B,wide,[[CD-.02,CY0-1.72],[CD,CY0-1.55]],{skip:openEnd,c:G(.8)});
 sweep(B,wide,[[CD-.02,CY0-1.72],[ld+.4,CY0-1.72]],{skip:openEnd,c:G(.2)});
 // main suite level: two storeys of glass, with the press level painted on
 sweep(W1,path,[[cd,cy],[cd,cy+4.1]],{u:26,skip:openEnd});
 const UD=cd-3.4,UY=cy+5.8;
 sweep(LED2,wide,[[UD-.05,UY-1.5],[UD-.05,UY+.15]],{u:58,skip:openEnd});
 sweep(B,wide,[[UD-.02,UY-1.68],[cd+.2,cy+4.1]],{skip:openEnd,c:G(.22)});
 const URow=yard?21:25;
 const [ud,uy]=tier3("upper",UD,UY,URow,.88,.56,.78,openEnd,t=>dome||!yard?1-.42*Math.max(0,t-.35)/.65:1);
 sweep(B,wide,[[ud,uy],[ud,uy+4],[ud+1.2,uy+4]],{skip:openEnd,c:G(.5),u:10});
 // horseshoe: a low deck of standing terrace closes the open end, with a cap wall where the decks stop
 if(yard){sweep(B,wide,[[ld,ly],[ld,ly+1.3],[ld+5,ly+1.3],[ld+5,0]],{skip:(a,b)=>!openEnd(a,b),c:G(.55),u:8});
  const ends=[];path.forEach((p,i)=>{if(i<path.length-1){const n=path[i+1],o1=openEnd(p,n),pr=path[i?i-1:path.length-2],o0=openEnd(pr,p);if(o1!==o0)ends.push(p)}});
  for(const p of ends){const prof=[[CD,CY0-1.7],[CD,CY0],[cd,cy],[cd,cy+4.1],[UD,UY-1.6],[UD,UY],[ud,uy],[ud+1.2,uy+4],[ud+1.2,0]];for(let j=0;j<prof.length-1;j++){const[a0,b0]=prof[j],[a1,b1]=prof[j+1];if(Math.abs(a1-a0)<.3)continue;const lo=(d)=>d<cd+.5?CY0-1.7:0;const y0=j===3?UY-1.6:b0;if(j===3)continue;B.quad(at(p,a0,j<3?CY0-1.7:cy),at(p,a1,j<3?CY0-1.7:cy),at(p,a0,b0),at(p,a1,b1),0,0,(a1-a0)/6,.8,G(.6))}B.quad(at(p,ld,0),at(p,ud+1.2,0),at(p,ld,CY0-1.7),at(p,ud+1.2,CY0-1.7),0,0,4,2,G(.5));B.quad(at(p,cd,CY0-1.7),at(p,ud+1.2,CY0-1.7),at(p,cd,cy+4.1),at(p,ud+1.2,cy+4.1),0,0,3,1,G(.55))}}

 // ----- spectators -----
 {const all=[],vis=(p,x,z)=>{ // visiting fans: one corner block of the lower deck and a scatter elsewhere
   return p.nx<-.2&&p.nz>.2?1:0};
  for(const D of decks)D.rowAt.forEach(([d,y],r)=>{const dd=d+D.tread*.45;for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1];if(D.skip&&D.skip(a,b))continue;if(D.name==="lower"&&r<TROW+1&&tun(a,b))continue;
    const s0=a.s+a.th*dd,s1=b.s+b.th*dd,n0=Math.ceil(s0/.62);for(let k=n0;k*.62<s1;k++){const s=k*.62,f=(s-s0)/(s1-s0);let near=9;for(const w of aisles){const ds=Math.abs(w.s+w.th*dd-s);if(ds<near)near=ds}if(near<.85)continue;
     const px=lerp(a.x+a.nx*dd,b.x+b.nx*dd,f),pz=lerp(a.z+a.nz*dd,b.z+b.nz*dd,f);all.push([px,y,pz,D.sh(r/D.rows)*(D.name==="upper"?.9:1),vis(a,px,pz)&&D.name==="lower"?.9:rnd(k*3.3+r*9.1)<.05?.9:0])}}});
  // vomitories (stairway portals) clear a few seats in the middle of alternate sections
  const D=decks[0],vom=[];for(let i=0;i<aisles.length;i+=2){const a=aisles[i];if(Math.abs(a.nz)>.99&&Math.abs(Math.abs(a.x)-TX)<9)continue;vom.push(a)}
  if(!low)for(const a of vom){const r=13,[d,y,h]=D.rowAt[r],yaw=Math.atan2(-a.nx,-a.nz),c=(dd,yy)=>[a.x+a.nx*dd,yy,a.z+a.nz*dd],p0=c(d+1.6,y+1.35);B.box(p0[0],p0[1]+.95,p0[2],3.4,.3,3.6,G(.6),yaw);for(const s of[-1,1])B.box(p0[0]-a.nz*s*1.55,p0[1]-.05,p0[2]+a.nx*s*1.55,.3,2.1,3.6,G(.5),yaw);const p1=c(d+.6,y+1.2);B.box(p1[0],p1[1],p1[2],2.8,2,.05,[.015,.017,.022],yaw)}
  const keep=low?all:all.filter(s=>{for(const a of vom){const dx=s[0]-a.x-a.nx*14,dz=s[2]-a.z-a.nz*14;if(Math.abs(-dx*a.nz+dz*a.nx)<2&&Math.abs(dx*a.nx+dz*a.nz)<2.6&&s[1]<CY0-4)return false}return true});
  const occ=Math.min(.94,q.crowd/keep.length),pick=[];for(let i=0;i<keep.length;i++)if(rnd(i*1.7+.3)<occ)pick.push(keep[i]);
  const snowy=E.wx==="snow";const crowd=GB.crowd.stands(renderer,pick,[[c1==="#1c1c1c"?"#1a1b1f":c1,c2],[v1,v2]],{cell:low?64:128,amb:L.crowd[0],key:L.crowd[1],flash:L.flash,a2c:!tier.direct&&tier.msaa>0});root.add(crowd);ST.crowd=crowd;ST.crowdN=pick.length;
  ST.flashSeats=pick}

 // ----- tunnels: the two team entrances and two service gates -----
 const TI=[tunnelTex(c1),tunnelTex(v1)];ST.own.push(...TI);
 const lowRow=decks[0].rowAt[TROW],tY=lowRow[1],tD=lowRow[0];
 for(const sz of[-1,1])for(const sx of[-1,1]){const own=sx<0?0:1,x0=sx*TX,z0=sz*AZ,tc=CO(own?v1:c1),tcc=[tc.r,tc.g,tc.b],zz=d=>z0+sz*d;
  for(const s of[-1,1]){const X=x0+s*TW;B.quad([X,0,zz(-.2)],[X,0,zz(tD)],[X,1.75,zz(-.2)],[X,tY+.9,zz(tD)],0,0,2,1,tcc);M.beam([X,1.95,zz(-.1)],[X,tY+1.15,zz(tD)],.1,.16,G(.45))}
  B.quad([x0-TW,tY-.02,zz(tD)],[x0+TW,tY-.02,zz(tD)],[x0-TW,tY+1,zz(tD)],[x0+TW,tY+1,zz(tD)],0,0,1,.3,G(.6));
  const p=new TH.Mesh(new TH.PlaneGeometry(TW*2,tY),new TH.MeshBasicMaterial({map:TI[own]}));p.position.set(x0,tY/2,zz(tD-.05));p.rotation.y=sz>0?Math.PI:0;p.material.color.setScalar(night?.8:.6);root.add(p);
  B.quad([x0-TW,.03,zz(-.2)],[x0+TW,.03,zz(-.2)],[x0-TW,.03,zz(tD)],[x0+TW,.03,zz(tD)],0,0,1,1,G(.35));
  // lit gate arch at field level
  for(const s of[-1,1])M.box(x0+s*(TW+.15),1.9,zz(-.55),.55,3.8,.55,tcc);M.box(x0,4.05,zz(-.55),TW*2+1.4,1,.7,tcc);
  const name=GB.nick(teams[own]).toUpperCase(),st=signTex("gate"+teams[own][0],512,64,(x,w,h)=>{x.fillStyle=own?v1:c1;x.fillRect(0,0,w,h);x.fillStyle=lum(own?v1:c1)>.5?"#0b0d12":"#fff";x.font=font(52,800,"italic");x.textAlign="center";x.textBaseline="middle";x.fillText(name,w/2,h*.55,w-30)});
  const sg=new TH.Mesh(new TH.PlaneGeometry(TW*2+1.2,.86),new TH.MeshBasicMaterial({map:st}));sg.material.color.setScalar(L.board);sg.position.set(x0,4.05,zz(-.92));sg.rotation.y=sz>0?Math.PI:0;root.add(sg)}

 // ----- roofs, trusses, floodlights -----
 const lampB=Bag(),RY=uy+11,white=[1,1,1];
 const lampAt=(x,y,z,w,h)=>{const m=new TH.Matrix4().lookAt(V3(x,y,z),V3(x*.12,0,z*.25),V3(0,1,0));m.setPosition(x,y,z);const n=V3(0,0,1).transformDirection(m);
  // lookAt points +Z away from the target; build the panel facing the field
  const g=new TH.PlaneGeometry(w,h);g.rotateY(Math.PI);lampB.geo(g,m.clone(),white);M.geo(new TH.BoxGeometry(w+.3,h+.3,.5),m.clone().multiply(new TH.Matrix4().makeTranslation(0,0,.35)),G(.12));ST.lamps.push(V3(x,y,z))};
 if(!yard){
  const ri=UD+1,ro=ud+7;
  sweep(B,wide,[[ro,RY-1.5],[ri,RY+1.2]],{c:G(E.wx==="snow"?.95:.5),u:16});sweep(B,wide,[[ri,RY-.6],[ro,RY-3]],{c:G(dome?.62:.8),u:8});sweep(M,wide,[[ri,RY-1.1],[ri,RY+1.4]],{c:G(.85),u:6});
  for(let i=0;i<wide.length-1;i++){const p=wide[i];M.beam(at(p,ri,RY-1.2),at(p,ro,RY-4.6),.45,.6,G(.55));M.beam(at(p,ri+1,RY-.4),at(p,(ri+ro)/2,RY-3.2),.22,.22,G(.6));M.beam(at(p,(ri+ro)/2,RY-3.2),at(p,ro,RY-2),.22,.22,G(.6));if(i%2===0)M.beam(at(p,ud+.8,uy+3.6),at(p,ud+2.4,RY-3.2),.7,.7,G(.7))}
  if(!dome){const lp=plan(AX,AZ,21,low?26:15,[]);for(let i=0;i<lp.length-1;i++){const p=at(lp[i],ri-.4,RY-.5);lampAt(p[0],p[1],p[2],5.6,1.7)}}
  // signage on the canopy fascia
 }
 if(dome){
  const ring=f=>wide.map(p=>{const [x,,z]=at(p,(UD+1),0);return[x*f,RY+1.2+15*(1-f*f),z*f]}),fs=[1,.86,.7,.52,.33,.14,0];
  const PB=Bag();for(let k=0;k<fs.length-1;k++){const A=ring(fs[k]),C=ring(fs[k+1]);for(let i=0;i<A.length-1;i++){const g=k%2===0&&k<5?[1.0,1.03,1.08]:[.16,.17,.2];PB.quad(A[i],A[i+1],C[i],C[i+1],i,k,i+1,k+1,g)}}
  const pm=new TH.MeshBasicMaterial({vertexColors:true,side:TH.DoubleSide});pm.color.setScalar(.34);root.add(PB.mesh(pm));
  for(const f of[.86,.7,.52,.33]){const A=ring(f);for(let i=0;i<A.length-1;i++){M.beam([A[i][0],A[i][1]-1,A[i][2]],[A[i+1][0],A[i+1][1]-1,A[i+1][2]],.4,.9,G(.5))}}
  for(let i=0;i<wide.length-1;i+=low?4:2)for(let k=0;k<5;k++){const a=ring(fs[k])[i],b=ring(fs[k+1])[i];M.beam([a[0],a[1]-1.6,a[2]],[b[0],b[1]-1.6,b[2]],.5,1.3,G(.42))}
  for(const sx of[-1,1])for(let k=-3;k<=3;k++)for(const f of[17,34]){lampAt(sx*f,RY+(f<20?8.5:4.5),k*19,6,1.6)}
 }
 if(yard){ // six light towers and a slim canopy over the upper deck
  sweep(B,wide,[[ud-9,uy+11],[ud+4,uy+8.4]],{skip:openEnd,c:G(E.wx==="snow"?.95:.5),u:14});sweep(B,wide,[[ud-9,uy+10.7],[ud+4,uy+8]],{skip:openEnd,c:G(.35),u:8});for(let i=0;i<wide.length-1;i++){const p=wide[i];if(openEnd(p,wide[i+1]))continue;M.beam(at(p,ud+1,uy+3.5),at(p,ud+2,uy+8.6),.6,.6,G(.7));M.beam(at(p,ud+1.6,uy+7),at(p,ud-8,uy+10.4),.3,.45,G(.6))}
  for(const [x,z] of[[-1,-58],[1,-58],[-1,0],[1,0],[-1,58],[1,58]]){const X=x*(AX+ud+5),Y=uy+27;for(const [a,b] of[[-1,-1],[1,-1],[-1,1],[1,1]])M.beam([X+a*1.6,0,z+b*1.6],[X+a*.7,Y,z+b*.7],.35,.35,G(.6));for(let k=1;k<9;k++){const y=k*Y/9,w=1.6-.9*k/9;M.beam([X-w,y,z-w],[X+w,y,z+w],.18,.18,G(.55));M.beam([X-w,y,z+w],[X+w,y,z-w],.18,.18,G(.55))}lampAt(X,Y+3,z,13,8)}}
 {const m=lampB.mesh(new TH.MeshBasicMaterial({map:lampTex(),side:TH.DoubleSide}));m.material.color.setScalar(L.lamps?1.2+L.lamps*5:.35);root.add(m);
  if(L.lamps>.3){const pos=new Float32Array(ST.lamps.length*3);ST.lamps.forEach((p,i)=>pos.set([p.x*.985,p.y,p.z*.985],i*3));const g=new TH.BufferGeometry();g.setAttribute("position",new TH.BufferAttribute(pos,3));
   const gm=new TH.PointsMaterial({map:glowTex(),color:CO(E.wx==="rain"?0xdfeaff:0xfff3dc),size:yard?34:17,transparent:true,opacity:.42*L.lamps,depthWrite:false,blending:TH.AdditiveBlending});root.add(new TH.Points(g,gm))}}

 // ----- light shafts -----
 if(q.extras&&night&&E.wx!=="snow"){const sb=Bag();
  ST.lamps.forEach((p,i)=>{if(i%(yard?1:5))return;const bot=V3(p.x*.3,2,p.z*.45),d=p.clone().sub(bot),L2=d.length(),m=new TH.Matrix4().compose(p.clone().add(bot).multiplyScalar(.5),new TH.Quaternion().setFromUnitVectors(V3(0,1,0),d.normalize()),V3(1,1,1));sb.geo(new TH.CylinderGeometry(2,11,L2,16,1,true),m,white)});
  // soft volumetric cones: brightest through the middle, fading out toward their edges
  const m=sb.mesh(new TH.ShaderMaterial({uniforms:{uA:{value:E.wx==="rain"?.075:dome?.02:.034}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,vertexShader:"varying vec2 vU;varying vec3 vN,vP;void main(){vU=uv;vN=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);vP=m.xyz;gl_Position=projectionMatrix*m;}",
   fragmentShader:"uniform float uA;varying vec2 vU;varying vec3 vN,vP;void main(){float f=abs(dot(normalize(vN),normalize(vP)));gl_FragColor=vec4(vec3(1.,.97,.9)*pow(f,2.5)*vU.y*vU.y*uA,1.);}"}));root.add(m)}

 // ----- video boards -----
 {const [c,x]=canvas(1024,448);ST.board={c,x,t:ctex(c,{aniso:8}),key:""};ST.own.push(ST.board.t);const mat=ledMat(ST.board.t,L.board*.9,112,256);
  const screen=(x,y,z,w,yaw,frame=true)=>{const h=w*448/1024,g=new TH.Group();const s=new TH.Mesh(new TH.PlaneGeometry(w,h),mat);s.position.z=.75;g.add(s);g.position.set(x,y,z);g.rotation.y=yaw;root.add(g);if(frame){const f=new TH.Matrix4().compose(g.position,new TH.Quaternion().setFromEuler(g.rotation),V3(1,1,1));M.geo(new TH.BoxGeometry(w+1.6,h+1.6,1.4),f,G(.1));
    M.geo(new TH.BoxGeometry(w+3,.5,2),f.clone().multiply(new TH.Matrix4().makeTranslation(0,h/2+1,0)),G(.5))}return g};
  const crestSign=ST.sign=(x,y,z,w,h,yaw)=>{const t=signTex("mark",1024,160,(X,W,H)=>{X.fillStyle="#0a1220";X.fillRect(0,0,W,H);X.fillStyle="#c4121f";X.fillRect(0,H-12,W,12);crest(X,90,H*.48,66);crest(X,W-90,H*.48,66);X.fillStyle="#fff";X.font=font(128,800,"italic");X.textAlign="center";X.textBaseline="middle";X.fillText("GRUDGE BOWL",W/2,H*.5,W-330)});const s=new TH.Mesh(new TH.PlaneGeometry(w,h),new TH.MeshBasicMaterial({map:t,side:TH.FrontSide}));s.material.color.setScalar(L.board*.95);s.position.set(x,y,z);s.rotation.y=yaw;root.add(s)};
  if(dome){ // centre-hung board
   for(const [dx,dz,yaw,w] of[[0,7.4,0,22],[0,-7.4,Math.PI,22],[11.4,0,Math.PI/2,14],[-11.4,0,-Math.PI/2,14]])screen(dx,RY-1.5,dz,w,yaw);for(const a of[-9,9])for(const b of[-5,5])M.beam([a,RY+3,b],[a,RY+15,b],.25,.25,G(.4));
   for(const z of[-1,1]){screen(0,UY+9,z*(AZ+UD+3.5),46,z>0?Math.PI:0);crestSign(0,UY+20.6,z*(AZ+UD+3.6),40,4,z>0?Math.PI:0)}}
  else if(yard){ // the open end carries one giant board on legs
   const z=-(AZ+ld+13);screen(0,30,z,58,0);crestSign(0,45.8,z+.8,46,5.2,0);for(const s of[-22,22]){M.box(s,9,z-1,2.4,18,2.4,G(.6))}M.box(0,16.4,z-1,58,.8,3,G(.5));screen(0,uy+9,AZ+ud+1,34,Math.PI);crestSign(0,uy+18,AZ+ud+1-.8,30,3.4,Math.PI)}
  else for(const z of[-1,1]){screen(0,UY+10.5,z*(AZ+UD+4.5),52,z>0?Math.PI:0);crestSign(0,UY+23.6,z*(AZ+UD+4.4),44,4.6,z>0?Math.PI:0)}
  ST.screenZ=yard?-(AZ+ld+13):-(AZ+UD+4)}

 // ----- broadcast positions: camera platforms in the stands, press level sign -----
 const TV=[];
 for(const [x,z] of[[1,0],[-1,0],[1,-34],[1,34],[0,1]]){const lat=x!==0,r=x&&!z?22:18,[d,y]=decks[0].rowAt[r],px=lat?x*(AX+d-1.5):13,pz=lat?z:(AZ+d-1.5),w=lat?3.6:7,dd=lat?7:3.6;B.box(px,y+.35,pz,w,.25,dd,G(.35));B.box(lat?px-x*1.75:px,y+1,lat?pz:pz-1.75,lat?.1:7,1.1,lat?7:.1,[.03,.05,.1]);
  for(const k of[-1.7,1.7])TV.push({x:lat?px+x*.5:px+k,y:y+.48,z:lat?pz+k:pz+.5,yaw:Math.atan2(-px,-pz+(lat?z:0)*.4)})}
 {const t=signTex("press",1024,72,(x,w,h)=>{x.fillStyle="#0a1220";x.fillRect(0,0,w,h);x.fillStyle="#fff";x.font=font(50,700);x.textAlign="center";x.textBaseline="middle";x.fillText("PRESS LEVEL  ·  GRUDGE BOWL BROADCAST CENTER",w/2,h*.54,w-30)});
  for(const s of[-1,1]){const m=new TH.Mesh(new TH.PlaneGeometry(26,1.5),new TH.MeshBasicMaterial({map:t}));m.material.color.setScalar(L.board*.7);m.position.set(s*(AX+cd-.3),cy+4.5,0);m.rotation.y=-s*Math.PI/2;root.add(m)}}

 // ----- goalposts: 10 ft crossbar, 18 ft 6 in wide, uprights 35 ft above it, gooseneck base behind the end line -----
 ST.posts=[];
 {const pm=new TH.MeshStandardMaterial({color:CO(0xffc40a),roughness:.34,metalness:.15,envMapIntensity:1}),padM=new TH.MeshStandardMaterial({color:CO(c1),roughness:.62});
  for(const end of[-1,1]){const g=new TH.Group(),zb=end*62.4,zl=end*60;
   const curve=new TH.CatmullRomCurve3([V3(0,0,zb),V3(0,1.7,zb),V3(0,2.55,zb-end*.12),V3(0,3.05,zb-end*.75),V3(0,3.24,zb-end*1.5),V3(0,3.31,zl)]);
   const add=(geo,mat)=>{const m=new TH.Mesh(geo,mat);m.castShadow=true;g.add(m);return m};
   const P=Bag();P.geo(new TH.TubeGeometry(curve,24,.115,10),new TH.Matrix4(),white);P.cyl(0,3.333,zl,.085,.085,6.34,white,10,0,0,Math.PI/2);
   for(const s of[-1,1])P.cyl(s*3.13,3.333+5.83,zl,.06,.06,11.67,white,10);
   const pg=P.mesh(pm);pg.castShadow=true;g.add(pg);
   const pd=add(new TH.CylinderGeometry(.36,.36,2,16),padM);pd.position.set(0,1.02,zb);
   for(const s of[-1,1]){const rb=add(new TH.PlaneGeometry(.12,1.17,1,6),new TH.MeshBasicMaterial({color:CO(0xff5a1f),side:TH.DoubleSide}));rb.castShadow=false;rb.position.set(s*3.13+.06,15.55,zl);(ST.ribbons=ST.ribbons||[]).push(rb)}
   root.add(g);ST.posts.push(g)}
  // pylons
  const py=Bag();for(const z of[-60.1,-50,50,60.1])for(const x of[-HW-.09,HW+.09])py.box(x,.25,z,.17,.5,.17,[1,.32,.02]);const m=py.mesh(new TH.MeshStandardMaterial({vertexColors:true,roughness:.5}));m.castShadow=true;root.add(m)}

 sideline(ST,{B:Bag(),teams,AX,AZ,c1,c2,v1,v2,q,low,E,TV,root});

 // ----- outside: shell, plaza, city -----
 const out=new TH.Group();root.add(out);ST.outside=out;
 {const O=Bag(),oh=yard?uy+8.2:RY-2.6,od=yard?ud+3.8:ud+7.2;sweep(O,wide,[[od,0],[od,oh]],{u:34,skip:openEnd,c:white});if(yard)sweep(O,wide,[[ld+5.1,0],[ld+5.1,ly+1.3]],{u:34,skip:(a,b)=>!openEnd(a,b),c:white});
  const fm=new TH.MeshStandardMaterial({map:facadeTex(false),vertexColors:true,roughness:.6,side:TH.DoubleSide,emissive:0xffffff,emissiveMap:facadeTex(true),emissiveIntensity:L.window*1.1,envMapIntensity:.6});out.add(O.mesh(fm));
  for(const k of[-1,1])ST.sign(k*(AX+od+.5),oh-3.4,0,46,5,k*Math.PI/2);
  const [c,x]=pic(1024,1024);x.fillStyle="#3d4148";x.fillRect(0,0,1024,1024);const sc=1024/900;x.translate(512,512);x.scale(sc,sc);
  x.fillStyle="#2d4a30";for(let i=0;i<70;i++){const a=rnd(i)*TAU,r=300+rnd(i*3)*160;x.beginPath();x.ellipse(Math.cos(a)*r,Math.sin(a)*r,20+rnd(i*5)*40,14+rnd(i*7)*26,rnd(i)*3,0,TAU);x.fill()}
  x.fillStyle="#6d727b";x.beginPath();x.ellipse(0,0,165,205,0,0,TAU);x.fill();
  // car parks full of cars
  const cars=["#c9ced6","#20242c","#7a1f28","#29436e","#8b9099","#e8e8ea","#3a5a44"];for(let j=-1;j<=1;j+=2)for(let r=0;r<13;r++)for(let k=0;k<70;k++){const X=j*(185+r*13),Z=-230+k*6.6;if(rnd(r*71+k*3+j)<.12)continue;x.fillStyle=cars[Math.floor(rnd(k*7+r*13)*7)];x.fillRect(X-2.4,Z-1,4.8,2.1);x.fillStyle="rgba(0,0,0,.35)";x.fillRect(X-1.1,Z-.8,2,1.7)}
  x.fillStyle="#24272d";for(const p of[-1,1]){x.fillRect(-450,p*262-9,900,18);x.fillRect(p*375-9,-450,18,900)}x.strokeStyle="#d9c65a";x.lineWidth=.6;x.setLineDash([6,6]);for(const p of[-1,1]){x.beginPath();x.moveTo(-450,p*262);x.lineTo(450,p*262);x.moveTo(p*375,-450);x.lineTo(p*375,450);x.stroke()}
  if(E.wx==="snow"){x.fillStyle="rgba(230,236,244,.6)";x.fillRect(-450,-450,900,900)}
  const gt=ctex(c,{aniso:8});const gm=new TH.Mesh(new TH.PlaneGeometry(900,900),new TH.MeshStandardMaterial({map:gt,color:new TH.Color().setScalar(night?.3:E.wx==="snow"?.8:.62),roughness:L.wet?.5:.95,envMapIntensity:.4}));gm.rotation.x=-Math.PI/2;gm.position.y=-.35;out.add(gm);
  const far=new TH.Mesh(new TH.RingGeometry(430,1080,48),new TH.MeshStandardMaterial({color:CO(E.wx==="snow"?0xaab3bb:night?0x1a211c:0x38453a),roughness:1}));far.rotation.x=-Math.PI/2;far.position.y=-.8;out.add(far);
  if(yard){const wt=new TH.Mesh(new TH.PlaneGeometry(1500,190),new TH.MeshStandardMaterial({color:CO(E.wx==="night"||E.wx==="rain"?0x0a1626:0x2b5674),roughness:.16,metalness:.1,envMapIntensity:1.4}));wt.rotation.x=-Math.PI/2;wt.position.set(0,-.25,-262);out.add(wt)}
  // skyline
  const nB=low?70:180,bg=new TH.BoxGeometry(1,1,1);bg.translate(0,.5,0);const wm=new TH.MeshStandardMaterial({map:windowTex(false),roughness:.55,emissive:0xffffff,emissiveMap:windowTex(true),emissiveIntensity:L.window*.6,envMapIntensity:.7}),im=new TH.InstancedMesh(bg,wm,nB),mm=new TH.Matrix4(),cc=new TH.Color();
  for(let i=0;i<nB;i++){const front=i<nB*.6,a=front?-Math.PI/2+(rnd(i*3)-.5)*1.5:rnd(i*5)*TAU,r=front?600+rnd(i*7)*260:560+rnd(i*7)*330,core=Math.exp(-Math.pow((a+Math.PI/2-.12)*2.6,2)),h=(front?22+core*rnd(i*11)*135+rnd(i*13)*26:14+rnd(i*11)*34),w=16+rnd(i*17)*22;mm.compose(V3(Math.cos(a)*r,-1,Math.sin(a)*r),new TH.Quaternion().setFromAxisAngle(V3(0,1,0),rnd(i*19)*1.5),V3(w,h,16+rnd(i*23)*20));im.setMatrixAt(i,mm);cc.setHSL(.6,.08+rnd(i)*.1,.18+rnd(i*29)*.3);im.setColorAt(i,cc)}
  im.frustumCulled=false;out.add(im)}

 // ----- finish the merged meshes -----
 ST.r1=ribbonCanvas(q.led);ST.r2=ribbonCanvas(q.led);ST.own.push(ST.r1.t,ST.r2.t);paintRibbon(ST.r1,ST.led,teams,0);paintRibbon(ST.r2,{kind:"idle"},teams,0);
 const lr=q.led/16;root.add(LED.mesh(ledMat(ST.r1.t,L.board,14,lr*1.2)),LED2.mesh(ledMat(ST.r2.t,L.board,14,lr*1.2)));
 root.add(S.mesh(seatM),B.mesh(conc),M.mesh(steel));
 root.add(W1.mesh(new TH.MeshStandardMaterial({map:suiteTex(),roughness:.18,metalness:.1,side:TH.DoubleSide,emissive:0xffffff,emissiveMap:suiteTex(),emissiveIntensity:L.window*.85+.12,envMapIntensity:.8})));

 // Low quality skips the HDR grade, so hold the exposure down here instead
 if(tier.direct)renderer.toneMappingExposure=.72;
 // ----- weather in the air -----
 weather(ST,q,E);
 confetti(ST,q,[c1,c2,"#ffffff",v1,v2]);
 root.traverse(n=>{if(n.isMesh&&n.matrixAutoUpdate&&!n.userData.live){n.updateMatrix()}});
 return ST;
}

// ---------- sidelines: benches, equipment, staff, photographers, chain crew ----------
function sideline(ST,o){
 const {B,teams,AX,AZ,c1,c2,v1,v2,q,low,E,TV,root}=o,P=GB.crowd.person,rgb=h=>{const c=CO(h);return[c.r,c.g,c.b]},G=k=>[k,k*1.01,k*1.03],bx=HW+10.6;
 const cold=E.wx==="snow"||E.wx==="rain";
 for(const [sx,a,b,t] of[[-1,c1,c2,teams[0]],[1,v1,v2,teams[1]]]){const A=rgb(a),C=rgb(b);
  for(const z of[-13,-4.4,4.4,13]){ // heated benches with team-coloured backs
   B.box(sx*(bx+1),.52,z,.62,.1,7.6,G(.62));for(const k of[-3.4,-1.1,1.1,3.4])B.box(sx*(bx+1),.26,z+k,.5,.5,.1,G(.35));B.box(sx*(bx+1.4),.95,z,.12,.62,7.6,A);B.box(sx*(bx+1.4),1.3,z,.16,.1,7.6,C);
   if(!low)for(let k=0;k<5;k++)if(rnd(z*3+k*7+sx)>.4){B.box(sx*(bx+.95),.62,z-3+k*1.5,.34,.08,.44,k%2?[.9,.9,.92]:A,rnd(k)*1.2);B.cyl(sx*(bx+.6),.1,z-2.6+k*1.5,.06,.06,.2,k%2?[.95,.45,.05]:[.2,.6,.95],8)}}
  // drinks tables, coolers and cups
  for(const z of[-19.6,19.6]){B.box(sx*(bx+.6),.86,z,.9,.07,2.6,[.92,.92,.94]);for(const k of[-1.2,1.2])B.box(sx*(bx+.6),.43,z+k,.8,.84,.06,G(.3));for(const k of[-.75,.15]){B.cyl(sx*(bx+.6),1.22,z+k,.27,.29,.64,[.95,.36,.03],14);B.cyl(sx*(bx+.6),1.57,z+k,.3,.3,.09,[.95,.95,.95],14)}for(let k=0;k<(low?0:8);k++)B.cyl(sx*(bx+.35),.97,z+.6+(k%4)*.14,.045,.055,.14,[.95,.95,.95],6)}
  // equipment trunks, medical cart, tablets, fans or heaters, kicking net
  for(let k=0;k<4;k++)B.box(sx*(bx+1.7),.45,-23.6-k*1.35,1,.9,1.15,k%2?A:[.05,.055,.07]),B.box(sx*(bx+1.7),.93,-23.6-k*1.35,1.05,.06,1.2,G(.5));
  B.box(sx*(bx+1.4),.75,25.5,1.5,.5,3.2,[.9,.91,.93]);B.box(sx*(bx+1.4),1.3,26.6,1.4,.8,.9,[.9,.91,.93]);B.box(sx*(bx+.64),1.35,26.6,.02,.42,.14,[.85,.05,.08]);B.box(sx*(bx+.64),1.35,26.6,.02,.14,.42,[.85,.05,.08]);for(const k of[-1.1,1.1])for(const j of[-.55,.55])B.cyl(sx*(bx+1.4)+j,.3,25.5+k,.3,.3,.2,[.03,.03,.035],14,0,0,Math.PI/2);
  for(const z of[-17,17]){B.cyl(sx*(bx+1.8),.8,z,.05,.05,1.6,G(.3),6);B.cyl(sx*(bx+1.7),1.7,z,.42,.42,.22,cold?[1,.35,.08]:G(.2),16,0,0,Math.PI/2)}
  {const z=31,X=sx*(bx+.6);for(const [k,j] of[[-1.1,0],[1.1,0]])B.cyl(X+j,1.5,z+k,.05,.05,3,[.95,.8,.1],8);B.cyl(X,3,z,.05,.05,2.2,[.95,.8,.1],8,Math.PI/2);for(let k=-4;k<=4&&!low;k++){B.box(X+sx*.3,1.6,z+k*.25,.015,2.6,.015,[.85,.85,.85]);B.box(X+sx*.3,1.6+k*.3,z,.015,.015,2.1,[.85,.85,.85])}}
  // medical tent
  B.box(sx*(bx+1.4),1.25,-31.5,2.6,2.5,3.2,A);B.geo(new TH.ConeGeometry(2.35,1,4),new TH.Matrix4().makeRotationY(Math.PI/4).setPosition(sx*(bx+1.4),3,-31.5),C)}
 // the officials' bench, permanently empty
 {const z=38.5,X=bx+1;B.box(X,.5,z,.6,.1,4,G(.6));for(const k of[-1.6,1.6])B.box(X,.25,z+k,.5,.48,.1,G(.3));const t=signTex("refs",256,96,(x,w,h)=>{x.fillStyle="#f4f1e6";x.fillRect(0,0,w,h);x.fillStyle="#15181f";x.font=font(34,800);x.textAlign="center";x.fillText("OFFICIALS",w/2,38);x.fillStyle="#c4121f";x.font=font(38,800,"italic");x.fillText("OUT TO LUNCH",w/2,78)});const m=new TH.Mesh(new TH.PlaneGeometry(2.4,.9),new TH.MeshBasicMaterial({map:t}));m.material.color.setScalar(ST.look.lamps>.7?.75:1.2);m.position.set(X+.35,1.25,z);m.rotation.y=-Math.PI/2;root.add(m);B.box(X+.4,1.25,z,.06,1,2.5,G(.2));for(const k of[-1.1,1.1])B.box(X+.45,.45,z+k,.06,.9,.06,G(.2))}
 // sideline camera carts, end-zone jib, cable-cam towers, parabolic microphones
 for(const [x,z] of[[HW+7.4,-30],[-(HW+7.4),30]]){B.box(x,.45,z,1.6,.3,3.2,[.04,.045,.06]);for(const k of[-1.2,1.2])for(const j of[-.7,.7])B.cyl(x+j,.28,z+k,.28,.28,.2,[.02,.02,.025],12,0,0,Math.PI/2);B.cyl(x,1.6,z,.12,.09,2.2,G(.25),10);B.box(x,2.75,z,1.5,.12,1.6,[.05,.055,.07]);TV.push({x,y:2.8,z,yaw:x>0?-Math.PI/2:Math.PI/2})}
 for(const e of[-1,1]){const z=e*(AZ-3.4);B.cyl(-9.5,1,z,.5,.16,2,G(.15),8);B.beam([-9.5,2,z],[-2.4,5.2,z-e*2.2],.18,.22,G(.6));B.box(-2.4,5.05,z-e*2.3,.35,.4,.7,[.03,.03,.04]);B.box(-10.8,1.6,z+e*.4,.9,.7,.7,[.05,.05,.06])}
 const mat=new TH.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.05,side:TH.DoubleSide,envMapIntensity:.6});const pm=B.mesh(mat);pm.castShadow=true;pm.receiveShadow=true;root.add(pm);
 // people
 const pmat=new TH.MeshStandardMaterial({vertexColors:true,roughness:.8,envMapIntensity:.4}),SK=GB.crowd.SKINS,seg=low?5:8,sk=k=>SK[k%6],khaki="#b5a27c",blk="#17191f",yel="#d9e021",cut=l=>low?l.filter((_,i)=>i%2===0):l;
 const add=(opt,list)=>{list=cut(list);if(!list.length)return;const m=GB.crowd.staff(P({seg,...opt}),list,pmat);root.add(m);return m};
 for(const [sx,a,t] of[[-1,c1,teams[0]],[1,v1,teams[1]]]){const f=-sx*Math.PI/2,X=k=>sx*(HW+6.2+k),hat=lum(a)>.7?"#222":a;
  add({pose:"clip",hair:"cap",shirt:a,pants:khaki,capCol:hat,prop:"clip",headset:true,skin:sk(1+(sx>0)),wide:1.12,belly:1.2},[{x:X(0),z:2+sx,yaw:f},{x:X(1.2),z:-11,yaw:f+.3},{x:X(.8),z:14,yaw:f-.4}]);
  add({pose:"fold",hair:cold?"beanie":"cap",shirt:shade(a,-.2),pants:blk,capCol:hat,headset:true,skin:sk(3),wide:1.1},[{x:X(.4),z:-4,yaw:f},{x:X(1.4),z:8,yaw:f-.2},{x:X(1.7),z:-17,yaw:f+.4}]);
  add({pose:"point",hair:"cap",shirt:"#eceef2",pants:blk,capCol:hat,skin:sk(4),headset:true},[{x:X(.2),z:-7.4,yaw:f+.25},{x:X(.9),z:10.6,yaw:f}]);
  add({pose:"hips",hair:"bun",shirt:"#f2f3f5",pants:khaki,skin:sk(0),sleeve:"short",wide:.92},[{x:X(2.4),z:19,yaw:f+.8},{x:X(2.8),z:-20.5,yaw:f},{x:X(2),z:24,yaw:f-.6}])}
 const rim=(z,x0,n,e)=>Array.from({length:n},(_,i)=>({x:x0+i*1.25+rnd(i*3+z)*.4,z:z+rnd(i*7)*.5*e,yaw:(e>0?Math.PI:0)+(rnd(i*5+z)-.5)*.5}));
 add({pose:"kneel",hair:"cap",shirt:"#2a2f3a",pants:blk,capCol:"#15181f",prop:"dslr",vest:"#ff7a1a",skin:sk(2)},[...rim(65.4,8,7,1),...rim(-65.4,-15,7,-1)]);
 add({pose:"kneel",hair:"short",shirt:"#445",pants:"#3a4150",prop:"dslr",vest:"#ff7a1a",skin:sk(5),wide:1.1},[...rim(66.3,-16,5,1),...rim(-66.3,9,5,-1),{x:HW+6,z:44,yaw:-Math.PI/2-.3},{x:-(HW+6),z:-44,yaw:Math.PI/2-.3}]);
 add({pose:"shoulder",hair:"short",shirt:"#20242e",pants:blk,prop:"tvcam",headset:true,skin:sk(1),beard:true},[{x:HW+4.6,z:-40,yaw:-Math.PI/2-.4},{x:-(HW+4.6),z:36,yaw:Math.PI/2+.4},{x:6,z:-66,yaw:.2},...TV]);
 add({pose:"back",hair:"cap",shirt:yel,pants:blk,capCol:"#111",vest:yel,skin:sk(4),wide:1.15},[-46,-26,26,46].flatMap(z=>[{x:AX-1.3,z,yaw:Math.PI/2},{x:-(AX-1.3),z,yaw:-Math.PI/2}]).concat([[-12,1],[12,1],[-12,-1],[12,-1]].map(([x,e])=>({x,z:e*(AZ-1.4),yaw:e>0?0:Math.PI}))));
 // chain crew: three poles that follow the line of scrimmage and the line to gain, moved every play
 const crew={shirt:"#f0f0f0",pants:blk,hair:"cap",capCol:"#111",vest:"#ff6a00",prop:"pole",pose:"pole",seg};
 const pole=GB.crowd.staff(P({...crew,skin:sk(3)}),[{x:0,z:0},{x:0,z:0}],pmat),box=GB.crowd.staff(P({...crew,skin:sk(1),top:"box"}),[{x:0,z:0}],pmat);root.add(pole,box);ST.chain={pole,box,X:HW+3.1,z:[NaN,NaN]};
 const dn=canvas(64,64),dt=ctex(dn[0]);const dm=new TH.Mesh(new TH.PlaneGeometry(.4*1.08,.4*1.08),new TH.MeshBasicMaterial({map:dt,side:TH.DoubleSide}));root.add(dm);ST.chain.num=dm;ST.chain.cv=dn[1];ST.chain.tex=dt;ST.own.push(dt);
}
function moveChains(ST,v){
 const C=ST.chain,los=v.phase==="live"||v.phase==="dead"||v.phase==="pre"?v.x0:10+v.ballOn,s=v.poss?-1:1,zl=s*(60-los),zf=s*(60-(10+Math.min(v.first,100))),dn=(v.down||"1").slice(0,1)+"|"+(v.poss);
 if(C.z[0]===zl&&C.z[1]===zf&&C.dn===dn)return;C.z=[zl,zf];const M=new TH.Matrix4(),Q=new TH.Quaternion().setFromAxisAngle(V3(0,1,0),-Math.PI/2),S=V3(1.08,1.08,1.08);
 const zb=zf+s*30*(v.first>=100?0:1);C.box.setMatrixAt(0,M.compose(V3(C.X,0,zl),Q,S));C.pole.setMatrixAt(0,M.compose(V3(C.X+1,0,zf),Q,S));C.pole.setMatrixAt(1,M.compose(V3(C.X+1,0,cl(zb,-50,50)),Q,S));C.box.instanceMatrix.needsUpdate=C.pole.instanceMatrix.needsUpdate=true;
 C.num.position.set(C.X-.3*1.08-.05,2.45*1.08,zl+.3*1.08);C.num.rotation.y=-Math.PI/2;
 if(C.dn!==dn){C.dn=dn;const x=C.cv;x.fillStyle="#ff6a00";x.fillRect(0,0,64,64);x.fillStyle="#111";x.font=font(60,800);x.textAlign="center";x.textBaseline="middle";x.fillText(dn[0],32,36);C.tex.needsUpdate=true}
}

// ---------- rain, snow and drifting haze: particles wrap round the camera, all motion in the vertex shader ----------
function weather(ST,q,E){
 const U=ST.wxU={uTime:{value:0},uCam:{value:V3()},uUp:{value:V3(0,1,0)}};
 if(E.wx==="rain"||E.wx==="snow"){const rain=E.wx==="rain",n=rain?q.rain:q.snow,g=new TH.InstancedBufferGeometry(),b=new TH.PlaneGeometry(1,1);g.index=b.index;g.setAttribute("position",b.attributes.position);g.setAttribute("uv",b.attributes.uv);
  const r=new Float32Array(n*4);for(let i=0;i<n*4;i++)r[i]=rnd(i*1.37+5);g.setAttribute("iR",new TH.InstancedBufferAttribute(r,4));g.instanceCount=n;
  const m=new TH.Mesh(g,new TH.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:TH.DoubleSide,vertexShader:`attribute vec4 iR;uniform float uTime;uniform vec3 uCam;varying vec2 vU;varying float vA;
   void main(){vec3 box=vec3(${rain?"56.,30.,56.":"64.,34.,64."});vec3 vel=${rain?"vec3(3.2,-31.-6.*iR.w,1.5)":"vec3(1.3+1.6*sin(uTime*.5+iR.w*6.),-2.5-1.8*iR.w,.8*cos(uTime*.7+iR.x*9.))"};
    vec3 p=iR.xyz*box+${rain?"vel*uTime":"vec3(uTime*1.3+.9*sin(uTime*.8+iR.w*30.),vel.y*uTime,.9*cos(uTime*.6+iR.x*30.))"};p=mod(p-uCam+box*.5,box)-box*.5+uCam;
    vec3 toC=normalize(uCam-p);float d=length(uCam-p);vU=uv;vA=smoothstep(1.2,5.,d)*smoothstep(28.,14.,d)*step(0.,p.y);
    ${rain?"vec3 dir=normalize(vel);vec3 sd=normalize(cross(dir,toC));vec3 w=p+dir*position.y*(.9+iR.w*.7)+sd*position.x*.014*(1.+d*.05);":"vec3 rt=normalize(cross(vec3(0.,1.,0.),toC)),up=cross(toC,rt);vec3 w=p+(rt*position.x+up*position.y)*(.07+.07*iR.w);"}
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
   fragmentShader:`varying vec2 vU;varying float vA;void main(){${rain?"float a=(1.-abs(vU.x-.5)*2.)*smoothstep(0.,.5,vU.y)*smoothstep(1.,.7,vU.y);gl_FragColor=vec4(.62,.7,.82,a*.34*vA);":"float a=smoothstep(.5,.15,length(vU-.5));gl_FragColor=vec4(1.,1.02,1.06,a*.85*vA);"}
    #include <tonemapping_fragment>
    #include <encodings_fragment>
   }`}));m.frustumCulled=false;m.renderOrder=5;ST.root.parent.add(m);ST.air=m;
  if(rain&&q.extras){ // splashes on the turf
   const k=700,pg=new TH.BufferGeometry(),pr=new Float32Array(k*3);for(let i=0;i<k*3;i++)pr[i]=rnd(i*2.11+1);pg.setAttribute("position",new TH.BufferAttribute(pr,3));
   const s=new TH.Points(pg,new TH.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`uniform float uTime;uniform vec3 uCam;varying float vT;void main(){float c=uTime*(2.6+position.z)+position.z*20.;vT=fract(c);float k=floor(c);vec2 r=fract(sin(vec2(k*12.9+position.x*91.,k*78.2+position.y*57.))*43758.5);vec3 p=vec3(uCam.x+(r.x-.5)*50.,.04,uCam.z-22.+(r.y-.5)*56.);vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=clamp((1.+vT*3.)*46./-mv.z,1.,9.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float vT;void main(){float d=length((gl_PointCoord-.5)*vec2(1.,2.));float a=smoothstep(.5,.4,d)*smoothstep(.2,.38,d);gl_FragColor=vec4(.7,.78,.88,a*(1.-vT)*.5);}`}));s.frustumCulled=false;ST.root.parent.add(s);ST.splash=s}}
}
// ---------- touchdown confetti and flame jets ----------
function confetti(ST,q,cols){
 const n=q.extras?900:250,g=new TH.InstancedBufferGeometry(),b=new TH.PlaneGeometry(.2,.13);g.index=b.index;g.setAttribute("position",b.attributes.position);const r=new Float32Array(n*4),c=new Float32Array(n*3),k=new TH.Color();
 for(let i=0;i<n;i++){for(let j=0;j<4;j++)r[i*4+j]=rnd(i*4.7+j*1.9);k.copy(CO(cols[i%cols.length]));c.set([k.r,k.g,k.b],i*3)}g.setAttribute("iR",new TH.InstancedBufferAttribute(r,4));g.setAttribute("iC",new TH.InstancedBufferAttribute(c,3));g.instanceCount=n;
 const U={uT:{value:0},uC:{value:V3()}};const lit=ST.look.crowd[1],lc=CO(lit);
 const m=new TH.Mesh(g,new TH.ShaderMaterial({uniforms:{...U,uL:{value:lc}},side:TH.DoubleSide,vertexShader:`attribute vec4 iR;attribute vec3 iC;uniform float uT;uniform vec3 uC;varying vec3 vC;varying float vS;
  void main(){float a=iR.x*6.283,s=1.-step(.5,iR.y)*2.;vec3 v=vec3(cos(a)*7.*iR.z,13.+9.*iR.w,sin(a)*7.*iR.z);vec3 p=uC+vec3(s*17.,1.,0.)+v*(1.-exp(-uT*1.3))/1.3;p.y=max(.03,p.y-max(0.,uT-.3)*(2.6+iR.w*2.));p.x+=sin(uT*3.+iR.w*20.)*.6;p.z+=cos(uT*2.4+iR.x*20.)*.6;
   float w=uT*(5.+iR.z*6.)+iR.y*30.,cw=cos(w),sw=sin(w);vec3 q=vec3(position.x,position.y*cw,position.y*sw);vC=iC;vS=.55+.45*abs(cw);gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`,
  fragmentShader:`uniform vec3 uL;varying vec3 vC;varying float vS;void main(){gl_FragColor=vec4(vC*uL*vS*2.,1.);
   #include <tonemapping_fragment>
   #include <encodings_fragment>
  }`}));m.frustumCulled=false;m.visible=false;ST.root.parent.add(m);ST.conf={m,U,t:-1};
 // flame jets at the corners of the scoring end zone
 const fn=q.extras?320:120,fp=new Float32Array(fn*3);for(let i=0;i<fn*3;i++)fp[i]=rnd(i*3.31+2);const fg=new TH.BufferGeometry();fg.setAttribute("position",new TH.BufferAttribute(fp,3));
 const fU={uT:{value:0},uZ:{value:-64}};const fm=new TH.Points(fg,new TH.ShaderMaterial({uniforms:fU,transparent:true,depthWrite:false,blending:TH.AdditiveBlending,vertexShader:`uniform float uT,uZ;varying float vL;void main(){float l=fract(position.x*7.+uT*1.7);float side=floor(position.y*4.);float x=(side<1.?-22.:side<2.?-13.:side<3.?13.:22.);float on=step(.04,uT)*step(uT-l*.6,1.5)*step(l*.6,uT);vL=on*(1.-l);
   vec3 p=vec3(x+(position.z-.5)*(.3+l*1.7),.4+l*(6.5+position.z*2.),uZ+(fract(position.z*17.)-.5)*(.3+l*1.4));vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=on*(1.+l*2.2)*620./-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vL;void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(mix(vec3(1.6,.25,.03),vec3(3.,1.8,.6),vL)*a*vL*.55,1.);}`}));fm.frustumCulled=false;fm.visible=false;ST.root.parent.add(fm);ST.fire={m:fm,U:fU};
}

// ---------- per frame ----------
function event(ST,type,d,v){
 if(type==="td"){ST.led={kind:"td",side:d.side,t:5};ST.conf.t=0;ST.conf.U.uC.value.set(d.x,0,Math.max(-58,d.z));}
 else if(type==="int")ST.led={kind:"int",side:d.side,t:3.5};else if(type==="special")ST.led={kind:"special",side:d.side,t:2.5};else if(type==="first")ST.led={kind:"first",side:d.side,t:2};
}
function update(ST,v,dt,cam,o){
 const reduced=GB.cfg.get("reduced");ST.t+=dt;const now=ST.t,flip=v.poss?Math.PI:0;if(ST.root.rotation.y!==flip)ST.root.rotation.y=flip;
 const C=ST.crowd.userData.U;C.uTime.value=now;C.uHype.value=Math.min(1.2,o.hype)*(reduced?.4:1);C.uWave.value=reduced?0:o.wave;C.uFlash.value=reduced?0:ST.look.flash;
 // LED boards: idle ads, or whatever just happened
 if(ST.led.t!==undefined&&(ST.led.t-=dt)<=0)ST.led={kind:"idle"};
 const loud=ST.led.kind==="idle"&&v.phase==="pre"&&v.poss===1&&/^[34]/.test(v.down||"");paintRibbon(ST.r1,loud?{kind:"noise",side:0}:ST.led,v.t,0);
 const sp=ST.led.kind==="idle"?.0035:.02;ST.r1.t.offset.x=(ST.r1.t.offset.x+dt*(reduced?.002:sp))%1;ST.r2.t.offset.x=(ST.r2.t.offset.x-dt*.0028+1)%1;
 drawBoard(ST.board,v);moveChains(ST,v);
 if(ST.ribbons)for(const r of ST.ribbons)r.rotation.y=Math.sin(now*2.3+r.position.x)*.7;
 if(ST.air){ST.wxU.uTime.value=now%600;ST.wxU.uCam.value.copy(cam.position)}
 if(ST.conf.t>=0){ST.conf.t+=dt;ST.conf.m.visible=!reduced&&!v.replay&&ST.conf.t<7;ST.conf.U.uT.value=ST.conf.t;ST.fire.m.visible=!reduced&&!v.replay&&ST.conf.t<2.4;ST.fire.U.uT.value=ST.conf.t;if(ST.conf.t>7)ST.conf.t=-1}
 // the near goalpost steps aside when the camera sits behind it
 for(const [i,g] of ST.posts.entries()){const z=(i?1:-1)*(v.poss?-1:1)*60;g.visible=!(v.phase!=="intro"&&Math.abs(cam.position.x)<16&&z>0&&cam.position.z>z-3&&cam.position.z<z+34&&cam.position.y<20)}
 // the city is only drawn when it can be seen
 ST.outside.visible=ST.env.venue==="yard"||cam.position.y>34||Math.abs(cam.position.x)>95||Math.abs(cam.position.z)>125;
}
function setSun(ST,F){const s=ST.look.sun,k=ST.key,f=ST.root.rotation.y?-1:1;k.position.set(F.x+s[0]*f*1.2,s[1]*1.2,F.z+s[2]*f*1.2);k.target.position.set(F.x,0,F.z);k.target.updateMatrixWorld()}
function dispose(ST){for(const t of ST.own)t.dispose()}
GB.stadium={build,update,event,setSun,resolve,dispose,VENUE,WX,LOOK,reroll:()=>{nonce=Math.floor(Math.random()*1e4)}};
}
}
