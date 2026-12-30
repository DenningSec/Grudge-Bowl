// crowd.js: people for the Grudge Bowl stadium. Original code and models.
//
//  person()  builds a smooth low-poly human from lofted limbs in any pose. It is used twice:
//            1. sideline staff, photographers, security and the chain crew (real 3D, instanced);
//            2. the spectator atlas: 8 body types x 8 poses, rendered once on the GPU into one texture that stores
//               shading and clothing masks instead of colours.
//  stands()  draws every spectator as one instanced card that reads that atlas. Each fan gets their own shirt, skin and
//            hair colours, seat, body type and timing, so tens of thousands of fans cost a single draw call.
"use strict";
{
const TH=window.THREE;
if(TH&&GB.r3lib){
const {rnd,cl,lerp}=GB.r3lib,TAU=Math.PI*2;

// ---------- a tiny mesh builder: tapered limbs and lofted shells, tagged with a body part ----------
// part: 0 hair/trousers/other, 1 shirt, 2 skin
function Builder(){
 const pos=[],nor=[],part=[],col=[],idx=[];
 const V=(x,y,z)=>new TH.Vector3(x,y,z);
 // stack of elliptical rings; each ring = {c:center, x:side axis*radius, y:front axis*radius}
 function rings(rs,p,c,cap=true){
  const n=rs.n||10,base=pos.length/3;
  rs.forEach((r,k)=>{for(let i=0;i<n;i++){const a=i/n*TAU,ca=Math.cos(a),sa=Math.sin(a);
   const q=r.c.clone().addScaledVector(r.x,ca).addScaledVector(r.y,sa);
   const nn=r.x.clone().normalize().multiplyScalar(ca/Math.max(.01,r.x.length())).addScaledVector(r.y.clone().normalize(),sa/Math.max(.01,r.y.length())).normalize();
   if(cap&&(k===0||k===rs.length-1)){const o=rs[k===0?1:rs.length-2].c;nn.addScaledVector(r.c.clone().sub(o).normalize(),.9).normalize()}
   pos.push(q.x,q.y,q.z);nor.push(nn.x,nn.y,nn.z);part.push(p);col.push(...c)}});
  for(let k=0;k<rs.length-1;k++)for(let i=0;i<n;i++){const a=base+k*n+i,b=base+k*n+(i+1)%n,d=a+n,e=b+n;idx.push(a,d,b,b,d,e)}
  for(const k of cap?[0,rs.length-1]:[]){const o=pos.length/3,r=rs[k],d=r.c.clone().sub(rs[k?k-1:1].c).normalize();pos.push(r.c.x,r.c.y,r.c.z);nor.push(d.x,d.y,d.z);part.push(p);col.push(...c);
   for(let i=0;i<n;i++){const a=base+k*n+i,b=base+k*n+(i+1)%n;k?idx.push(a,o,b):idx.push(a,b,o)}}
 }
 // limb through points with radii
 function limb(pts,rad,p,c,n=8,flat=1){
  const rs=pts.map((q,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],d=b.clone().sub(a).normalize();
   const s=Math.abs(d.x)>.9?V(0,0,1):V(1,0,0),x=s.clone().addScaledVector(d,-s.dot(d)).normalize(),y=d.clone().cross(x).normalize();
   return{c:q,x:x.multiplyScalar(rad[i]),y:y.multiplyScalar(rad[i]*flat)}});rs.n=n;rings(rs,p,c)}
 // vertical loft: [y, rx, rz, z offset]
 const loft=(list,p,c,n=12,ox=0)=>{const rs=list.map(([y,rx,rz,oz=0])=>({c:V(ox,y,oz),x:V(rx,0,0),y:V(0,0,rz)}));rs.n=n;rings(rs,p,c)};
 const box=(x,y,z,w,h,d,p,c)=>{const g=new TH.BoxGeometry(w,h,d).toNonIndexed(),o=pos.length/3;const P=g.attributes.position,N=g.attributes.normal;
  for(let i=0;i<P.count;i++){pos.push(P.getX(i)+x,P.getY(i)+y,P.getZ(i)+z);nor.push(N.getX(i),N.getY(i),N.getZ(i));part.push(p);col.push(...c);idx.push(o+i)}g.dispose()};
 return{V,limb,loft,box,rings,
  geometry(){const g=new TH.BufferGeometry();g.setAttribute("position",new TH.Float32BufferAttribute(pos,3));g.setAttribute("normal",new TH.Float32BufferAttribute(nor,3));
   g.setAttribute("part",new TH.Float32BufferAttribute(part,1));g.setAttribute("color",new TH.Float32BufferAttribute(col,3));g.setIndex(idx);return g}};
}
const C=h=>{const c=new TH.Color(h).convertSRGBToLinear();return[c.r,c.g,c.b]};

// ---------- one person. Height is about 1.95 yards standing. The person faces +Z. ----------
// o: {pose, wide, hair:"short|long|bun|cap|beanie|bald", skin, shirt, pants, hairCol, shoe, sleeve, prop, seg}
function person(o={}){
 const B=Builder(),{V}=B,w=o.wide||1,seg=o.seg||8;
 const skin=C(o.skin||"#c58c64"),shirt=C(o.shirt||"#234"),pants=C(o.pants||"#2b2f3a"),hair=C(o.hairCol||"#2a1a10"),shoe=C(o.shoe||"#15161a"),cap=C(o.capCol||o.shirt||"#223");
 const pose=o.pose||"stand",sit=pose.startsWith("sit"),kneel=pose==="kneel",hip=sit?.52:kneel?.55:1,lean=o.lean??(sit?.05:kneel?.18:.02);
 // legs
 for(const s of[-1,1]){const hx=s*.105*w;
  if(sit){B.limb([V(hx,hip,0),V(hx*1.35,hip+.02,.3),V(hx*1.4,hip-.03,.46)],[.105*w,.09*w,.07],0,pants,seg);B.limb([V(hx*1.4,hip-.02,.46),V(hx*1.4,.28,.44),V(hx*1.4,.07,.42)],[.072,.062,.045],0,pants,seg);B.limb([V(hx*1.4,.05,.36),V(hx*1.4,.04,.62)],[.055,.045],0,shoe,6,.8)}
  else if(kneel){const f=s<0;if(f){B.limb([V(hx,hip,0),V(hx,.56,.42)],[.105*w,.08],0,pants,seg);B.limb([V(hx,.56,.42),V(hx,.08,.4)],[.075,.045],0,pants,seg);B.limb([V(hx,.05,.34),V(hx,.04,.62)],[.055,.045],0,shoe,6,.8)}
   else{B.limb([V(hx,hip,0),V(hx,.1,.1)],[.105*w,.08],0,pants,seg);B.limb([V(hx,.09,.1),V(hx,.09,-.38)],[.07,.045],0,pants,seg)}}
  else{const st=(o.step||0)*s;B.limb([V(hx,hip,0),V(hx*1.15,.52,.02+st*.12),V(hx*1.2,.08,-.02+st*.25)],[.115*w,.08,.052],0,pants,seg);B.limb([V(hx*1.2,.05,-.08+st*.25),V(hx*1.25,.04,.2+st*.25)],[.058,.046],0,shoe,6,.8)}}
 // torso: hips, waist, chest, shoulders, neck
 const T=(y,k)=>[hip+y,...k];const zl=y=>y*lean;
 B.loft([[-.06,.17,.115],[.06,.185,.125],[.2,.17,.115],[.36,.19,.125],[.5,.215,.125],[.58,.2,.11],[.635,.09,.075]].map(([y,rx,rz])=>[hip+y,rx*w,rz*w*(o.belly||1),zl(y)]),1,shirt,12);
 const sh=hip+.555,neck=hip+.62,hz=zl(.66)+.012;
 B.limb([V(0,neck-.02,hz-.012),V(0,neck+.1,hz)],[.06,.055],2,skin,8);
 // head, face, ears, hair or hat
 const hy=neck+.215;
 B.loft([[-.135,.045,.05,.02],[-.1,.07,.078,.012],[-.03,.088,.104,.004],[.05,.094,.112,0],[.11,.08,.1,-.004],[.15,.045,.06,-.006]].map(([y,rx,rz,z])=>[hy+y,rx,rz,hz+z]),2,skin,12);
 B.limb([V(0,hy-.0,hz+.09),V(0,hy-.03,hz+.125)],[.014,.02],2,skin,5);
 const H=o.hair||"short";
 if(H==="cap"||H==="visor"){B.loft([[.035,.101,.118,-.004],[.09,.096,.114,-.006],[.14,.065,.08,-.008],[.165,.02,.03,-.008]].map(([y,rx,rz,z])=>[hy+y,rx,rz,hz+z]),1,cap,12);B.limb([V(0,hy+.055,hz+.09),V(0,hy+.04,hz+.215)],[.082,.07],1,cap,8,.14)}
 else if(H==="beanie"){B.loft([[.02,.104,.12,-.004],[.07,.106,.122,-.004],[.14,.08,.095,-.006],[.18,.03,.035,-.006]].map(([y,rx,rz,z])=>[hy+y,rx,rz,hz+z]),1,cap,12);B.loft([[.17,.03,.03,-.006],[.21,.035,.035,-.006],[.235,.012,.012,-.006]].map(([y,rx,rz,z])=>[hy+y,rx,rz,hz+z]),0,[.9,.9,.9],8)}
 else if(H!=="bald"){B.loft([[-.03,.098,.075,-.05],[.04,.103,.1,-.028],[.1,.095,.105,-.014],[.155,.055,.07,-.008],[.17,.02,.03,-.006]].map(([y,rx,rz,z])=>[hy+y,rx,rz,hz+z]),0,hair,12);
  if(H==="long")B.limb([V(0,hy+.02,hz-.07),V(0,hy-.14,hz-.09),V(0,hy-.3,hz-.08)],[.1,.105,.06],0,hair,8,.55);
  if(H==="bun")B.limb([V(0,hy+.12,hz-.1),V(0,hy+.17,hz-.13)],[.045,.04],0,hair,8)}
 if(o.beard)B.loft([[-.14,.05,.055,.022],[-.1,.074,.084,.012],[-.05,.086,.1,.006]].map(([y,rx,rz,z])=>[hy+y,rx,rz,hz+z]),0,hair,10);
 // arms: hand targets by pose, elbow solved with a simple bend
 const S=s=>V(s*.225*w,sh,zl(.55));
 const HT={stand:[[-.27,hip-.02,.06],[.27,hip-.02,.06]],hips:[[-.2,hip+.08,.05],[.2,hip+.08,.05]],fold:[[.1,hip+.34,.2],[-.1,hip+.3,.2]],
  sit:[[-.13,hip+.1,.34],[.13,hip+.1,.34]],sitclap:[[-.03,hip+.42,.3],[.03,hip+.42,.3]],clap:[[-.03,sh-.02,.32],[.03,sh-.02,.32]],
  up:[[-.3,sh+.62,.05],[.3,sh+.62,.05]],up2:[[-.16,sh+.68,.1],[.2,sh+.5,.16]],wave:[[-.25,hip+.1,.08],[.36,sh+.6,.02]],sign:[[-.3,sh+.5,.12],[.3,sh+.5,.12]],phone:[[-.05,sh+.24,.36],[.24,hip+.1,.08]],
  point:[[-.24,hip+.05,.05],[.38,sh+.18,.42]],clip:[[-.1,hip+.28,.28],[.12,hip+.34,.26]],headset:[[-.13,hy-.05,.1],[.14,hip+.3,.26]],kneel:[[-.1,hy-.05,.26],[.12,hy-.05,.26]],shoulder:[[.1,hip+.5,.3],[.17,hy-.02,.2]],pole:[[.3,sh-.12,.22],[.3,sh-.42,.22]],back:[[-.08,hip+.1,-.17],[.08,hip+.1,-.17]]}[pose]||[[-.27,hip,.05],[.27,hip,.05]];
 HT.forEach((h,i)=>{const s=i?1:-1,a=S(s),b=V(...h),L1=.33,L2=.31,d=b.clone().sub(a);let D=Math.min(d.length(),L1+L2-.01);d.normalize();b.copy(a).addScaledVector(d,D);
  const k=(L1*L1-L2*L2+D*D)/(2*D),hgt=Math.sqrt(Math.max(0,L1*L1-k*k)),up=h[1]>sh+.3;let pole=up?V(s*.9,0,.25):V(s*.7,-.5,-.6);pole.addScaledVector(d,-pole.dot(d)).normalize();
  const e=a.clone().addScaledVector(d,k).addScaledVector(pole,hgt),ls=o.sleeve==="short";
  B.limb([a.clone().add(V(-s*.03,.01,0)),a.clone().lerp(e,.5),e],[.078*w,.066,.05],1,shirt,seg);
  B.limb([e,e.clone().lerp(b,.55),b],[.05,.045,.032],ls?2:1,ls?skin:shirt,seg);
  B.limb([b,b.clone().addScaledVector(b.clone().sub(e).normalize(),.1)],[.042,.03],2,skin,6,.6);
  if(i===1&&o.prop==="foam"){const f=b.clone();B.box(f.x,f.y+.2,f.z,.22,.3,.07,1,shirt);B.box(f.x+.04,f.y+.45,f.z,.07,.24,.07,1,shirt)}
  if(i===1&&o.prop==="towel")B.box(b.x+.08,b.y+.12,b.z,.34,.2,.02,1,shirt);
  if(i===0&&o.prop==="phone")B.box(b.x+.03,b.y+.12,b.z+.03,.08,.15,.015,0,[.02,.02,.03])});
 if(o.prop==="sign"){B.box(0,sh+.68,.14,.78,.42,.02,2,[.95,.95,.9])}
 if(o.prop==="headset"||o.headset){B.limb([V(-.1,hy+.02,hz),V(-.075,hy+.13,hz),V(0,hy+.172,hz),V(.075,hy+.13,hz),V(.1,hy+.02,hz)],[.014,.014,.014,.014,.014],0,[.03,.03,.035],5);for(const s of[-1,1])B.limb([V(s*.088,hy,hz),V(s*.118,hy,hz)],[.042,.038],0,[.03,.03,.035],8);B.limb([V(-.11,hy-.01,hz+.02),V(-.07,hy-.09,hz+.12)],[.008,.012],0,[.03,.03,.035],4)}
 if(o.prop==="clip"){B.box(.02,hip+.33,.33,.26,.34,.015,0,[.85,.85,.82]);B.box(.02,hip+.49,.335,.1,.03,.03,0,[.3,.3,.32])}
 if(o.prop==="dslr"){B.box(0,hy-.03,hz+.22,.18,.13,.1,0,[.03,.03,.035]);B.limb([V(0,hy-.03,hz+.27),V(0,hy-.04,hz+.62)],[.05,.075],0,[.82,.82,.8],10)}
 if(o.prop==="tvcam"){B.box(.17,hy+.03,.12,.17,.24,.52,0,[.05,.05,.06]);B.limb([V(.17,hy+.03,.38),V(.17,hy+.03,.62)],[.07,.085],0,[.02,.02,.025],10);B.box(.17,hy+.19,.05,.04,.05,.3,0,[.08,.08,.09])}
 if(o.prop==="pole"){B.limb([V(.3,.05,.3),V(.3,2.4,.3)],[.028,.028],0,C(o.poleCol||"#ff6a00"),8);if(o.top==="box")B.box(.3,2.45,.3,.42,.42,.06,0,C("#ff6a00"));else B.rings(Object.assign([{c:V(.3,2.45,.27),x:V(.23,0,0),y:V(0,.23,0)},{c:V(.3,2.45,.33),x:V(.23,0,0),y:V(0,.23,0)}],{n:18}),0,C("#ff6a00"))}
 if(o.vest){B.loft([[.1,.19,.135],[.36,.2,.14],[.53,.205,.13]].map(([y,rx,rz])=>[hip+y,rx*w,rz*w,zl(y)]),1,C(o.vest),12)}
 return B.geometry();
}

// ---------- spectator atlas ----------
// columns: 0 sit, 1 sit clapping, 2 stand, 3 clap, 4 arms up, 5 arms up (other beat), 6 waving a prop, 7 phone or sign
const COLS=8,ROWS=8;
let atlas=null,atlasFor=null;
function makeAtlas(renderer,cell){
 if(atlas&&atlasFor===renderer&&atlas.userCell===cell)return atlas;
 if(atlas)atlas.dispose();
 const W=COLS*cell,H=ROWS*cell*1.5,rt=new TH.WebGLRenderTarget(W,H,{minFilter:TH.LinearMipmapLinearFilter,magFilter:TH.LinearFilter,generateMipmaps:true,samples:renderer.capabilities.isWebGL2?4:0});
 rt.texture.anisotropy=2;
 const S=new TH.Scene(),mat=new TH.ShaderMaterial({side:TH.DoubleSide,vertexShader:"attribute float part;varying vec3 vN;varying float vP,vY;void main(){vN=normalize(normalMatrix*normal);vP=part;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  // R shading (light from above and the front, darker toward the legs), G shirt mask, B skin mask
  fragmentShader:"varying vec3 vN;varying float vP,vY;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float l=.34+.5*max(0.,dot(n,normalize(vec3(.25,.85,.55))))+.2*max(0.,n.z);l*=mix(.55,1.,smoothstep(.1,1.05,vY));gl_FragColor=vec4(clamp(l,0.,1.),step(.5,vP)*step(vP,1.5),step(1.5,vP),1.);}"});
 const VAR=[{hair:"short",wide:1},{hair:"cap",wide:1.08},{hair:"long",wide:.88},{hair:"beanie",wide:1.12},{hair:"bald",beard:true,wide:1.22,belly:1.25},{hair:"bun",wide:.9,sleeve:"short"},{hair:"cap",beard:true,wide:1.12,sleeve:"short"},{hair:"short",wide:.95,sleeve:"short"}];
 const POSE=[["sit"],["sitclap"],["stand"],["clap"],["up"],["up2"],["wave","foam"],["phone","phone"]];
 for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const [pose,prop]=POSE[c];let pr=prop,ps=pose;if(c===6&&r%2)pr="towel";if(c===7&&r%3===2){pr="sign";ps="sign"}
  const m=new TH.Mesh(person({...VAR[r],pose:ps,prop:pr,seg:8}),mat);m.position.set(c*2+1,(ROWS-1-r)*3+.05,0);m.rotation.y=(rnd(r*7+c)-.5)*.7;m.scale.setScalar(1);S.add(m)}
 const cam=new TH.OrthographicCamera(0,COLS*2,ROWS*3,0,-5,5),old=renderer.getRenderTarget(),oc=new TH.Color(),oa=renderer.getClearAlpha(),tm=renderer.toneMapping;renderer.getClearColor(oc);
 cam.position.z=0;cam.rotation.x=-.12;cam.position.y=0;cam.rotation.x=0;
 renderer.toneMapping=TH.NoToneMapping;renderer.setRenderTarget(rt);renderer.setClearColor(0,0);renderer.clear();renderer.render(S,cam);renderer.setRenderTarget(old);renderer.setClearColor(oc,oa);renderer.toneMapping=tm;
 S.traverse(n=>n.geometry&&n.geometry.dispose());mat.dispose();
 rt.userCell=cell;atlas=rt;atlasFor=renderer;return rt;
}

const SKINS=["#f0c8a8","#dba680","#bd8159","#8f5d3c","#6b432b","#4c2f1f"],HAIRS=["#17110d","#2c1c12","#5a3a1e","#8a6236","#b9a07a","#777777","#1c2433","#33363d"];
const NEUTRAL=["#20242e","#d9dce2","#38486a","#6d2b2b","#15161a","#b9bec8","#4d5a44","#8a6d3b","#5d6470","#7c8aa5"];
// seats: [x,y,z,shade 0..1, side -1..1]; cols: two fan palettes; k: crowd lighting
function stands(renderer,seats,palettes,o){
 const n=seats.length,cell=o.cell||128,at=makeAtlas(renderer,cell);
 const base=new TH.PlaneGeometry(1.3,2.4);base.translate(0,1.2,0);
 const g=new TH.InstancedBufferGeometry();g.index=base.index;g.setAttribute("position",base.attributes.position);g.setAttribute("uv",base.attributes.uv);
 const P=new Float32Array(n*4),A=new Float32Array(n*4),S=new Uint8Array(n*4),K=new Uint8Array(n*4),H=new Uint8Array(n*4),c=new TH.Color();
 const put=(arr,i,hex,a)=>{c.set(hex);c.r=Math.pow(c.r,1.75);c.g=Math.pow(c.g,1.75);c.b=Math.pow(c.b,1.75);arr[i*4]=Math.sqrt(c.r)*255;arr[i*4+1]=Math.sqrt(c.g)*255;arr[i*4+2]=Math.sqrt(c.b)*255;arr[i*4+3]=a*255};
 for(let i=0;i<n;i++){const s=seats[i],r1=rnd(i*1.31+3),r2=rnd(i*2.17+7),r3=rnd(i*3.73+1),r4=rnd(i*5.11+9);
  P.set([s[0]+(r3-.5)*.12,s[1],s[2]+(r4-.5)*.12,s[3]],i*4);
  A.set([r1,Math.floor(r2*ROWS),.9+r3*.18,r4],i*4);
  // home fans fill most of the building; visitors gather in one corner section
  const pal=palettes[s[4]>.5?1:0],q=rnd(i*7.7+2);
  put(S,i,q<.5?pal[0]:q<.7?pal[1]:q<.78?"#eef0f3":NEUTRAL[Math.floor(rnd(i*9.3)*NEUTRAL.length)],rnd(i*4.9));
  put(K,i,SKINS[Math.floor(rnd(i*6.1+4)*SKINS.length)],1);put(H,i,HAIRS[Math.floor(rnd(i*8.3+5)*HAIRS.length)],1)}
 g.setAttribute("iPos",new TH.InstancedBufferAttribute(P,4));g.setAttribute("iA",new TH.InstancedBufferAttribute(A,4));
 g.setAttribute("iShirt",new TH.InstancedBufferAttribute(S,4,true));g.setAttribute("iSkin",new TH.InstancedBufferAttribute(K,4,true));g.setAttribute("iHair",new TH.InstancedBufferAttribute(H,4,true));g.instanceCount=n;
 const U={uAtlas:{value:at.texture},uTime:{value:0},uHype:{value:0},uWave:{value:0},uAmb:{value:new TH.Color(o.amb||"#444").convertSRGBToLinear()},uKey:{value:new TH.Color(o.key||"#888").convertSRGBToLinear()},uSun:{value:(o.sun||new TH.Vector3(0,1,0)).clone().normalize()},uFlash:{value:o.flash??0}};
 const mat=new TH.ShaderMaterial({uniforms:U,side:TH.DoubleSide,alphaToCoverage:!!o.a2c,
  vertexShader:`attribute vec4 iPos,iA,iShirt,iSkin,iHair;uniform float uTime,uHype,uWave;varying vec2 vU;varying vec3 vSh,vSk,vHa;varying float vL,vF;varying vec2 vC;
  void main(){float h=iA.x,h2=iA.w;vec3 ip=(modelMatrix*vec4(iPos.xyz,1.)).xyz;
   // decide what this fan is doing: calm fans sit, a rising mood gets more of them up and cheering, and the wave lifts whole sections
   float beat=floor(uTime*(1.6+h*1.5)+h*17.);float r=fract(sin(beat*12.9+h*78.2)*43758.5);
   float ang=atan(iPos.x,iPos.z),wv=uWave*smoothstep(.8,.97,cos(ang-uTime*1.7));
   float mood=uHype+wv*1.4;float stand=step(h2,.16+mood*1.1);
   float col=stand<.5?(r<.18+mood*.6?1.:0.):(mood<.12?(r<.12?3.:r<.2?7.:2.):(r<.3?4.:r<.6?5.:r<.75?6.:r<.92?3.:7.));
   float bob=stand*max(0.,sin(uTime*(5.+h*4.)+h*40.))*(.02+.16*min(mood,1.));
   vec3 toC=cameraPosition-ip;toC.y=0.;toC=normalize(toC);vec3 right=vec3(toC.z,0.,-toC.x);
   float flip=h>.5?1.:-1.;
   vec3 w=ip+right*position.x*iA.z*flip+vec3(0.,position.y*iA.z+bob,0.);
   vec2 uv0=vec2(uv.x,uv.y);vU=(vec2(col,7.-iA.y)+vec2(uv0.x*.65+.175,uv0.y*.8))/vec2(8.,8.);
   vSh=iShirt.rgb*iShirt.rgb;vSk=iSkin.rgb*iSkin.rgb;vHa=iHair.rgb*iHair.rgb;vL=iPos.w;vC=uv;
   vF=step(.9992-min(uHype,1.)*.004,fract(h*13.7+floor(uTime*9.)*.6180339+h2*7.3))*step(5.,col);
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:`uniform sampler2D uAtlas;uniform vec3 uAmb,uKey;uniform float uFlash;varying vec2 vU;varying vec3 vSh,vSk,vHa;varying float vL,vF;varying vec2 vC;
  void main(){vec4 t=texture2D(uAtlas,vU);
   // a camera flash is a small spark at head height, not a lit-up person
   float fl=vF*exp(-dot((vC-vec2(.5,.66))*vec2(1.3,2.4),(vC-vec2(.5,.66))*vec2(1.3,2.4))*90.);
   if(t.a<.35&&fl<.25)discard;t.rgb/=max(t.a,.01);float s=t.r;vec3 alb=vSh*t.g+vSk*t.b+vHa*max(0.,1.-t.g-t.b);
   vec3 c=alb*(uAmb*(.55+.45*s)+uKey*s*s*1.25)*vL;if(t.a<.35)c=vec3(0.);c+=fl*uFlash*vec3(5.,5.2,6.);gl_FragColor=vec4(c,max(smoothstep(.35,.62,t.a),smoothstep(.25,.5,fl)));
   #include <tonemapping_fragment>
   #include <encodings_fragment>
  }`});
 const m=new TH.Mesh(g,mat);m.frustumCulled=false;m.userData.U=U;
 return m;
}

// ---------- instanced 3D staff. list: [{x,y,z,yaw,s}] ----------
function staff(geo,list,mat){
 const m=new TH.InstancedMesh(geo,mat,list.length),M=new TH.Matrix4(),q=new TH.Quaternion(),e=new TH.Euler();
 list.forEach((p,i)=>{M.compose(new TH.Vector3(p.x,p.y||0,p.z),q.setFromEuler(e.set(0,p.yaw||0,0)),new TH.Vector3(1,1,1).multiplyScalar(p.s||1.08));m.setMatrixAt(i,M)});
 m.castShadow=true;m.frustumCulled=false;return m;
}
GB.crowd={person,stands,staff,Builder,SKINS};
}
}
