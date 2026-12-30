// cine-fx.js: impacts, dust, signature abilities, entrance effects and confetti for the showdown.
// Every effect is a formula of story time, not a running simulation, so slow motion, scrubbing and the replay
// show the same sparks in the same places. Effects start at the contact points the choreography worked out.
{
const TH=window.THREE,GB=window.GB;
if(TH&&GB.cineArena){
const L=GB.r3lib,{glowTex,rnd,cl,lerp}=L,TAU=Math.PI*2,sm=GB.cineArena.sm,CA=GB.cineArena;
const C=h=>new TH.Color(h),WHITE=C("#ffffff"),GOLD=C("#ffc861"),DUST=C("#8d8a86"),HOT=C("#ff8a2a"),_c=new TH.Color(),V=(x=0,y=0,z=0)=>new TH.Vector3(x,y,z);
const std=o=>new TH.MeshStandardMaterial(o),addM=o=>new TH.MeshBasicMaterial({transparent:true,depthWrite:false,blending:TH.AdditiveBlending,toneMapped:false,fog:false,...o});
const MAXP=1400;

function projMesh(kind,col){
 const g=new TH.Group(),m=(geo,mat,x=0,y=0,z=0)=>{const o=new TH.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
 if(kind==="cheese"){const s=new TH.Shape();s.moveTo(-.34,0);s.lineTo(.34,0);s.lineTo(-.18,.42);s.closePath();const e=new TH.ExtrudeGeometry(s,{depth:.32,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2});e.translate(0,-.18,-.16);const y=std({color:"#f2c230",roughness:.45,emissive:"#5a3a00",emissiveIntensity:.5});m(e,y);for(let k=0;k<4;k++)m(new TH.SphereGeometry(.05+rnd(k)*.03,8,6),std({color:"#c98f0c",roughness:.6}),-.12+k*.09,-.1+rnd(k*3)*.12,.17)}
 else if(kind==="cannon")m(new TH.SphereGeometry(.24,20,14),std({color:"#1a1a1d",metalness:.75,roughness:.35}));
 else if(kind==="bone"){const b=std({color:"#efe6cf",roughness:.55});m(new TH.CylinderGeometry(.06,.06,.6,10),b).rotation.z=Math.PI/2;for(const x of[-.3,.3])for(const y of[-.07,.07])m(new TH.SphereGeometry(.09,10,8),b,x,y,0)}
 else if(kind==="axe"){m(new TH.CylinderGeometry(.035,.04,.85,8),std({color:"#6b4423",roughness:.7}));const s=new TH.Shape();s.moveTo(0,-.1);s.quadraticCurveTo(.22,-.12,.34,-.26);s.quadraticCurveTo(.44,0,.34,.26);s.quadraticCurveTo(.22,.12,0,.1);const e=new TH.ExtrudeGeometry(s,{depth:.03,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1});m(e,std({color:"#c9d1db",metalness:.9,roughness:.25}),.02,.3,-.015)}
 else if(kind==="nugget")for(let k=0;k<6;k++)m(new TH.IcosahedronGeometry(.08+rnd(k*7)*.07,0),std({color:"#ffcc33",metalness:.95,roughness:.25,emissive:"#553300",emissiveIntensity:.6,flatShading:true}),(rnd(k)-.5)*.6,(rnd(k*2+1)-.5)*.5,(rnd(k*3+2)-.5)*.4);
 else m(new TH.SphereGeometry(.2,20,14),new TH.MeshBasicMaterial({color:C(col).lerp(WHITE,.6),toneMapped:false}));
 return g;
}

function create(A,q){
 const S=A.scene,X={},low=q==="low",group=new TH.Group();S.add(group);
 // glowing points
 const pos=new Float32Array(MAXP*3),col=new Float32Array(MAXP*3),siz=new Float32Array(MAXP);
 const g=new TH.BufferGeometry(),at=(n,a,k)=>{const b=new TH.BufferAttribute(a,k);b.setUsage(TH.DynamicDrawUsage);g.setAttribute(n,b);return b};const aP=at("position",pos,3),aC=at("aC",col,3),aS=at("aS",siz,1);
 const pm=new TH.ShaderMaterial({uniforms:{uH:{value:540}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,
  vertexShader:"attribute vec3 aC;attribute float aS;uniform float uH;varying vec3 vC;void main(){vC=aC;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(aS*uH/-m.z,1.,64.);gl_Position=projectionMatrix*m;}",
  fragmentShader:"varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(vC*(a*a*1.6+pow(a,6.)),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}"});
 const pts=new TH.Points(g,pm);pts.frustumCulled=false;pts.renderOrder=8;group.add(pts);let n=0;X.pm=pm;
 const pt=(x,y,z,s,c,k)=>{if(n>=MAXP||k<=.01)return;pos[n*3]=x;pos[n*3+1]=y;pos[n*3+2]=z;col[n*3]=c.r*k;col[n*3+1]=c.g*k;col[n*3+2]=c.b*k;siz[n]=s;n++};
 const smoke=CA.puffs(low?60:130);group.add(smoke.mesh);
 // pooled rings (shock waves and sound waves) and soft glows
 const ringG=new TH.RingGeometry(.9,1,64),bandG=new TH.RingGeometry(.84,1,64),rings=[],glows=[];
 for(let k=0;k<10;k++){const m=new TH.Mesh(k<5?ringG:bandG,addM({side:TH.DoubleSide,color:0xffffff}));m.visible=false;m.renderOrder=7;group.add(m);rings.push(m)}
 for(let k=0;k<8;k++){const m=new TH.Sprite(new TH.SpriteMaterial({map:glowTex(),transparent:true,depthWrite:false,blending:TH.AdditiveBlending,fog:false}));m.visible=false;m.renderOrder=7;group.add(m);glows.push(m)}
 let nr=[0,0],ng=0;
 const ring=(p,r,c,k,mode,band,cam,dir)=>{const b=band?1:0;if(nr[b]>=5||k<=.01)return;const m=rings[b*5+nr[b]++];m.visible=true;m.position.copy(p);m.scale.setScalar(Math.max(.01,r));m.material.color.copy(c).multiplyScalar(k);
  if(mode==="flat")m.rotation.set(-Math.PI/2,0,0);else if(mode==="dir")m.lookAt(p.x+dir.x,p.y,p.z+dir.z);else m.quaternion.copy(cam.quaternion)};
 const glow=(p,s,c,k)=>{if(ng>=8||k<=.01)return;const m=glows[ng++];m.visible=true;m.position.copy(p);m.scale.setScalar(s);m.material.color.copy(c);m.material.opacity=Math.min(1,k)};
 // rock shards for ground slams, and the ravens
 const rockN=26,rocks=new TH.InstancedMesh(new TH.DodecahedronGeometry(.16,0),std({color:0x3b3f4a,roughness:.9,flatShading:true}),rockN);rocks.castShadow=true;rocks.frustumCulled=false;rocks.visible=false;group.add(rocks);
 let birds=null;const birdGeo=()=>{const b=new TH.BufferGeometry();b.setAttribute("position",new TH.Float32BufferAttribute([0,0,.22,-.05,0,-.16,.05,0,-.16, 0,.02,.06,-.42,.0,-.1,0,.02,-.1, 0,.02,.06,0,.02,-.1,.42,.0,-.1],3));b.computeVertexNormals();return b};
 // confetti: one draw call, falls and flutters by formula in the vertex shader
 const cn=low?160:520,cg=new TH.InstancedBufferGeometry(),pl=new TH.PlaneGeometry(.075,.13);cg.index=pl.index;cg.setAttribute("position",pl.attributes.position);
 {const a=new Float32Array(cn*4),c=new Float32Array(cn*3),pal=[...A.cols,WHITE,GOLD];for(let i=0;i<cn;i++){a.set([(rnd(i*1.3)-.5)*17,rnd(i*2.7)*4.2,(rnd(i*3.9)-.5)*13,rnd(i*5.1)],i*4)}
  cg.setAttribute("a",new TH.InstancedBufferAttribute(a,4));cg.setAttribute("aC",new TH.InstancedBufferAttribute(c,3));cg.instanceCount=cn;
  X.confCol=(w)=>{if(X._cw===w)return;X._cw=w;const p=w<0?[A.cols[0],A.cols[1],WHITE,GOLD]:[A.cols[w],A.cols[w],WHITE,GOLD];for(let i=0;i<cn;i++){const k=p[i%4];c.set([k.r,k.g,k.b],i*3)}cg.attributes.aC.needsUpdate=true}}
 const cm=new TH.ShaderMaterial({uniforms:{uT:{value:0}},side:TH.DoubleSide,vertexShader:`attribute vec4 a;attribute vec3 aC;uniform float uT;varying vec3 vC;void main(){float t=uT-a.y;float sp=1.05+a.w*.7;float y=11.5-t*sp;float land=step(y,.03+a.w*.02);y=max(y,.03+a.w*.02);float tt=min(t,11.4/sp);
  float r=tt*(3.+a.w*4.)+a.w*30.,u=tt*(2.+a.w*3.);vec3 p=position;mat3 X=mat3(1.,0.,0.,0.,cos(r),sin(r),0.,-sin(r),cos(r));mat3 Y=mat3(cos(u),0.,-sin(u),0.,1.,0.,sin(u),0.,cos(u));vec3 q=Y*X*p;q=mix(q,vec3(p.x,0.,p.y),land);
  vec3 w=vec3(a.x+sin(tt*1.3+a.w*20.)*.55,y,a.z+cos(tt*1.1+a.w*17.)*.45)+q;float l=.35+.65*abs((Y*X*vec3(0.,0.,1.)).y);vC=aC*mix(l,.6,land);gl_Position=t<0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:"varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}"});
 const conf=new TH.Mesh(cg,cm);conf.frustumCulled=false;conf.visible=false;group.add(conf);
 // special objects, made on first use
 const objs={};const obj=(k,f)=>{if(!objs[k]){objs[k]=f();group.add(objs[k])}objs[k].visible=true;return objs[k]};
 const m4=new TH.Matrix4(),q4=new TH.Quaternion(),e4=new TH.Euler(),v1=V(),v2=V(),v3=V(),sv=V(1,1,1),UP=V(0,1,0);

 // sparks thrown from a point: closed-form flight with drag and one bounce off the floor
 function sparks(p,dir,seed,cnt,u,o){const {spd=5,up=1.5,life=.5,size=.05,col=GOLD,col2=WHITE,grav=8,spread=1,k=1}=o;if(u<0||u>life*1.4)return;
  const N=low?Math.ceil(cnt*.5):cnt;for(let i=0;i<N;i++){const s=seed+i*1.7,li=life*(.5+rnd(s*3.1)*.9);if(u>li)continue;const a=rnd(s)*TAU,b=(rnd(s*2.3)-.35)*2,v=spd*(.3+rnd(s*5.7)),dr=(1-Math.exp(-2.6*u))/2.6;
   const vx=(Math.cos(a)*spread+dir.x*1.3)*v,vz=(Math.sin(a)*spread+dir.z*1.3)*v,vy=b*v*.6+up;let y=p.y+vy*dr-grav*.5*u*u;if(y<.03)y=.03+Math.abs(Math.sin(u*9+i))*.05;const f=1-u/li;
   pt(p.x+vx*dr,y,p.z+vz*dr,size*(.6+rnd(s*7)*.8)*(.5+.5*f),i%3?col:col2,f*f*k*1.4)}}
 function dust(p,seed,cnt,u,o={}){const life=o.life||1.1;if(u<0||u>life)return;const N=low?Math.ceil(cnt*.5):cnt,f=u/life;for(let i=0;i<N;i++){const s=seed+i*2.3,a=rnd(s)*TAU,r=(.15+rnd(s*2)*.9)*(o.r||1)*(1-Math.exp(-3.2*u));
   smoke.add(p.x+Math.cos(a)*r,p.y+.08+(.12+rnd(s*3)*.5)*f*(o.rise||1),p.z+Math.sin(a)*r,(.35+rnd(s*5)*.5)*(1+f*1.8)*(o.size||1),s+u*(rnd(s)-.5),(o.a||.3)*(1-f)*Math.min(1,u*14),o.col||DUST)}}

 const ab={};       // one drawing function per kind of ability; u is seconds after release, T the travel time
 const hand=(R,o)=>o.copy(R.w.wrL).lerp(R.w.wrR,.5);
 const path=(e,u,arc,o)=>{const f=cl(u/(e.s-e.rel),0,1);return o.copy(e.from).lerp(e.to,f).setY(lerp(e.from.y,e.to.y,f)+Math.sin(f*Math.PI)*arc)};
 ab.proj=(e,s,c)=>{const T=e.s-e.rel,u=s-e.rel;if(u<0||u>T)return;const o=obj("proj|"+e.proj+"|"+e.a,()=>projMesh(e.proj,"#"+c.getHexString())),arc=e.proj==="cannon"?.35:.25;path(e,u,arc,o.position);const k=1+(e.final?.5:0);o.scale.setScalar(k);
  if(e.proj==="axe")o.rotation.set(0,Math.atan2(-e.dir.z,e.dir.x),-u*26);else if(e.proj==="bone")o.rotation.set(0,Math.atan2(-e.dir.z,e.dir.x),-u*22);else o.rotation.set(u*9,u*7,u*5);
  glow(o.position,1.6*k,c,.75);for(let i=1;i<(low?10:22);i++){const w=u-i*.009;if(w<0)break;path(e,w,arc,v1);const j=i*3.3;pt(v1.x+(rnd(j)-.5)*.02*i,v1.y+(rnd(j*2)-.5)*.02*i,v1.z+(rnd(j*3)-.5)*.02*i,.16*(1-i/24),i%3?c:WHITE,(1-i/23)*.9)}};
 ab.smoke=(e,s,c)=>{ab.proj({...e,proj:"cannon"},s,c);const u=s-e.rel;dust(v1.copy(e.from).addScaledVector(e.dir,.4),e.s*7,16,u,{r:.9,a:.42,life:1.6,size:1.3,rise:1.4,col:C("#b9bcc4")});sparks(e.from,e.dir,e.s*3,18,u,{spd:5,life:.3,col:HOT,spread:.4,size:.06})};
 ab.lasso=(e,s,c)=>{const u=s-e.rel,T=e.s-e.rel;if(u<-.5||u>T+.45)return;const loop=obj("loop",()=>new TH.Mesh(new TH.TorusGeometry(.5,.028,8,40),std({color:"#c79a5b",roughness:.8,emissive:"#5a3a10",emissiveIntensity:.5}))),rope=obj("rope",()=>new TH.Mesh(new TH.CylinderGeometry(.02,.02,1,6),loop.material));
  const R=e.a?c.rig[1].w.wrL:c.rig[0].w.wrR;if(u<0){loop.position.set(R.x+Math.cos(u*22)*.12,R.y+.45,R.z+Math.sin(u*22)*.12);loop.rotation.set(Math.PI/2+Math.sin(u*22)*.2,Math.cos(u*22)*.2,0);loop.scale.setScalar(1)}
  else{const f=cl(u/T,0,1);v1.copy(e.from).lerp(e.to,f);v1.y+=Math.sin(f*Math.PI)*.8+(1-f)*.3;if(u>T)v1.copy(c.rig[e.d].w.chest);loop.position.copy(v1);loop.rotation.set(Math.PI/2+(1-f)*.6,0,0);loop.scale.setScalar(u>T?lerp(1,.78,sm((u-T)/.12)):1.1)}
  v2.copy(loop.position).sub(R);const l=v2.length();rope.position.copy(R).addScaledVector(v2,.5);rope.scale.set(1,l,1);rope.quaternion.setFromUnitVectors(UP,v2.normalize());glow(loop.position,1.3,c,.35)};
 ab.beam=(e,s,c)=>{const T=e.s-e.rel,u=s-e.rel;if(u<0||u>T+.28)return;const o=obj("beam",()=>{const G=new TH.Group(),b=new TH.CylinderGeometry(1,1,1,18,1,true);G.add(new TH.Mesh(b,addM({color:0xffffff})),new TH.Mesh(b,addM({color:0xffffff,opacity:.35})));return G});
  const f=cl(u/T,0,1),k=1-sm((u-T-.08)/.2);v1.copy(e.from).lerp(e.to,f);v2.copy(v1).sub(e.from);const l=Math.max(.05,v2.length());o.position.copy(e.from).addScaledVector(v2,.5);o.quaternion.setFromUnitVectors(UP,v2.normalize());const w=(.05+.015*Math.sin(s*40))*k*(e.final?1.6:1);o.children[0].scale.set(w,l,w);o.children[1].scale.set(w*2.8,l,w*2.8);o.children[1].material.color.copy(c);
  glow(e.from,1.3,c,k*.8);glow(v1,1.7,c,k*.9);for(let i=0;i<(low?8:18);i++){const h=(rnd(i*3)+s*2.2)%1;v3.copy(e.from).lerp(v1,h);const a=i*2.4+s*14;pt(v3.x+Math.cos(a)*.12*0,v3.y+Math.sin(a)*.16,v3.z+Math.cos(a)*.16,.07,c,k*.8)}};
 ab.swarm=(e,s,c)=>{const T=e.s-e.rel,u=s-e.rel;if(u<-.25||u>T+.8)return;if(!birds){birds=new TH.InstancedMesh(birdGeo(),std({color:0x15121f,roughness:.6,side:TH.DoubleSide}),22);birds.frustumCulled=false;group.add(birds)}birds.visible=true;
  for(let i=0;i<22;i++){const d=(rnd(i*3.7)-.5)*.3,f=(u-d*.5)/T,a=i*2.4+s*(5+rnd(i)*3),r=.25+rnd(i*2)*.65,fl=.45+.55*Math.sin(s*30+i*2);v1.copy(e.from).lerp(e.to,cl(f,-.2,3));if(f>1)v1.y+=(f-1)*1.6*(.5+rnd(i));v1.x+=Math.cos(a)*r*.4;v1.y+=Math.sin(a)*r;v1.z+=Math.cos(a)*r;
   e4.set(-.15-(f>1?.6:0),Math.atan2(e.dir.x,e.dir.z)+Math.cos(a)*.4,Math.sin(a)*.5);const k=f<-.15||f>2.6?0:1.0;m4.compose(v1,q4.setFromEuler(e4),v2.set(k*(.55+.45*Math.abs(fl)),k,k));birds.setMatrixAt(i,m4);if(i%2===0)pt(v1.x,v1.y,v1.z,.12,c,.35*k)}birds.instanceMatrix.needsUpdate=true};
 ab.sonic=(e,s,c)=>{const T=e.s-e.rel,u=s-e.rel;for(let i=0;i<4;i++){const w=u-i*.075;if(w<0||w>T+.16)continue;const f=w/T;v1.copy(e.from).lerp(e.to,Math.min(1.25,f));ring(v1,.18+f*.72,c,(1-Math.max(0,f-.7)*1.7)*.85*(i%2?.6:1),"dir",i%2,null,e.dir)}if(u>0&&u<.5)glow(e.from,1.1,c,.5*(1-u*2))};
 ab.quake=(e,s,c)=>{const T=e.s-e.rel,u=s-e.rel;if(u<0||u>1.5)return;v1.copy(e.from).setY(.05);ring(v1,.4+u*7,c,.9*Math.exp(-u*4),"flat",0);ring(v1,.2+u*5,WHITE,.4*Math.exp(-u*5),"flat",1);
  rocks.visible=true;const D=e.from.distanceTo(e.to);for(let i=0;i<rockN;i++){const f=(i+1)/rockN,ts=f*T,w=u-ts;v2.copy(e.from).lerp(e.to,f).setY(0);const pz=(rnd(i*3)-.5)*.7,h=w<0?-1:Math.max(-.05,(2.6+rnd(i)*2)*w-6.5*w*w);const sc=(.45+rnd(i*5)*.9)*(w<0?0:1-sm((u-1)/.45));m4.compose(v3.set(v2.x+e.dir.z*pz+(rnd(i*7)-.5)*w,h,v2.z-e.dir.x*pz+(rnd(i*9)-.5)*w),q4.setFromEuler(e4.set(w*7+i,w*5,i)),sv.setScalar(Math.max(.0001,sc)));rocks.setMatrixAt(i,m4);if(w>0&&i%3===0)dust(v2,e.s+i,2,w,{a:.3,life:.9});if(w>-.05&&w<.25)pt(v2.x,.1,v2.z,.35,c,1-Math.abs(w)*4)}sv.set(1,1,1);rocks.instanceMatrix.needsUpdate=true};
 const trail=(e,s,c,o)=>{const u=s-e.rel;if(u<0||u>e.s-e.rel+.35)return;const N=low?14:34;for(let i=0;i<N;i++){const w=s-i*.012;if(w<e.rel||w>e.s+.05)continue;const p=o.at(w,i);const k=(1-i/N);pt(p.x+(rnd(i*3)-.5)*.3,p.y+(rnd(i*5)-.5)*.9,p.z+(rnd(i*7)-.5)*.3,.15*k+.03,i%4?c:WHITE,k*.7)}};
 ab.dash=(e,s,c,h)=>{trail(e,s,c,{at:w=>h.at(e.a,w,v1).setY(1.1)});const u=s-e.rel;if(u>0&&s<e.s)for(let i=0;i<6;i++){const w=s-i*.05;if(w<e.rel)break;h.at(e.a,w,v1).setY(0);dust(v1,i+e.s,3,i*.05+.02,{a:.34,life:.6})}if(e.flame&&u>0&&s<e.s+.1){for(let i=0;i<(low?12:26);i++){const f=(rnd(i*3)+s*5)%1;h.at(e.a,s,v1);pt(v1.x-e.dir.x*(.3+f*1.1),1+(rnd(i*7)-.5)*.3,v1.z-e.dir.z*(.3+f*1.1),.2*(1-f)+.04,i%2?HOT:GOLD,(1-f))}}};
 ab.dive=(e,s,c,h)=>{trail(e,s,c,{at:(w,i)=>h.solve(e.a,w,i%2?"wrL":"wrR",v1)});const u=s-e.s;if(u>0){v1.copy(e.to);ring(v1,.3+u*4,c,.7*Math.exp(-u*7),"cam",0,h.cam)}};
 ab.slash=(e,s,c,h)=>{const u=s-e.s;if(u<-.09||u>.4)return;const G=obj("slash",()=>{const G=new TH.Group();for(let k=0;k<3;k++){const m=new TH.Mesh(new TH.RingGeometry(.86,1,40,1,.15,2.2),addM({side:TH.DoubleSide,color:0xffffff}));G.add(m)}return G});G.position.copy(e.to);G.quaternion.copy(h.cam.quaternion);const sd=e.screen;
  G.children.forEach((m,k)=>{const w=u+.09-k*.02,f=cl(w/.09,0,1);m.visible=w>0;m.position.set(-sd*.35,(k-1)*.2-.35,.05*k);m.rotation.set(0,sd>0?0:Math.PI,.35);m.scale.set(.75,.95,1);m.geometry.setDrawRange(0,Math.floor(40*f)*6);m.material.color.copy(k===1?WHITE:c).multiplyScalar(1-sm((u-.05)/.32))})};
 X.abilities=Object.keys(ab);

 X.update=(s,ev,h)=>{ // h: {rig, cam, at(i,s,o), solve(i,s,joint,o), height}
  n=0;nr=[0,0];ng=0;for(const m of rings)m.visible=false;for(const m of glows)m.visible=false;for(const k in objs)objs[k].visible=false;rocks.visible=false;if(birds)birds.visible=false;smoke.begin();pm.uniforms.uH.value=h.height;
  A.point.intensity=0;let light=0;const lightAt=(p,c,k)=>{if(k>light){light=k;A.point.position.copy(p);A.point.color.copy(c);A.point.intensity=k*.5}};
  for(const e of ev){
   if(e.s>s+2)break;const u=s-e.s;
   if(e.k==="spark"){if(u<0||u>.6)continue;sparks(e.pos,e.dir,e.s*13,e.tier?16:9,u,{spd:3.2,up:.6,life:.3,size:.035,col:A.cols[e.a]});glow(e.pos,.55,WHITE,.6*Math.exp(-u*16))}
   else if(e.k==="impact"){if(u<0||u>1.6)continue;const T=e.tier,c=A.cols[e.a],K=[.5,.75,1,1.25,1.6][T],ex=Math.exp(-u*9);
    sparks(e.pos,e.dir,e.s*13,[10,18,30,44,80][T],u,{spd:3.5+T*1.1,up:1+T*.35,life:.4+T*.11,size:.04+T*.004,col:e.mv==="clash"?GOLD:c});
    ring(e.pos,.15+(1-Math.exp(-u*7))*(.7+.45*T),WHITE,.42*K*Math.exp(-u*10),"cam",0,h.cam);if(T>1)ring(e.pos,.1+(1-Math.exp(-u*5))*(1+.5*T),c,.2*K*Math.exp(-u*7),"cam",1,h.cam);
    glow(e.pos,.9+T*.45,_c.copy(c).lerp(WHITE,.55),.75*ex);lightAt(e.pos,c,(3+3*T)*ex);
    dust(v1.copy(e.pos),e.s*5,4+T*3,u,{r:.5+.2*T,a:.16,life:.8,col:C("#c9c4bd")});
    if(T>2){v1.copy(e.pos).setY(.04);ring(v1,.5+(1-Math.exp(-u*4))*3.6,c,.55*Math.exp(-u*4.5),"flat",1)}
    if(e.mv==="smash"&&e.prop==="cooler")sparks(e.pos,e.dir,e.s*17,60,u,{spd:3.4,up:2.4,life:1,size:.075,col:C("#7fd3ff"),grav:9,k:.8})}
   else if(e.k==="dust"){if(u<0||u>1.2)continue;h.at(e.i,e.s,v1).setY(0);dust(v1,e.s*3,e.n,u,{r:.6+e.n*.035,a:.3})}
   else if(e.k==="ringburst"){if(u<0||u>1.4)continue;h.at(e.i,e.s,v1).setY(.05);ring(v1,.5+u*5,A.cols[e.i],.8*Math.exp(-u*2.6),"flat",1);ring(v1,.4+u*6,WHITE,.4*Math.exp(-u*3),"flat",0);sparks(v1.setY(.2),V(),e.s,26,u,{spd:3,up:4.5,life:.9,size:.05,col:A.cols[e.i]});lightAt(v1.setY(1.2),A.cols[e.i],6*Math.exp(-u*2.5))}
   else if(e.k==="powerup"){if(u<0||u>e.d+.5)continue;h.at(e.i,e.s+e.d,v1);const k=Math.min(sm(u/.4),1-sm((u-e.d)/.5));for(let i=0;i<(low?26:70);i++){const f=(rnd(i*3.1)+u*.55*(.6+rnd(i)))%1,a=i*2.4+f*5,r=.95*(1-f*.4);pt(v1.x+Math.cos(a)*r,f*3,v1.z+Math.sin(a)*r,.07,i%3?A.cols[e.i]:WHITE,(1-f)*k)}v1.y=.05;ring(v1,1+.06*Math.sin(u*9),A.cols[e.i],.6*k,"flat",1);lightAt(v1.setY(1),A.cols[e.i],5*k)}
   else if(e.k==="entrance"){if(u<0||u>e.d)continue;const x0=(e.i?1:-1),c=A.cols[e.i],k=Math.min(sm(u/.35),1-sm((u-2.7)/.9));if(k<=0)continue;
    // two rows of cold-spark fountains and rolling smoke along the ramp
    for(const j of[0,1,2])for(const z of[-2.2,2.2]){const x=x0*(8.4+j*2.6),d=j*.12,uu=u-d;if(uu<0)continue;for(let i=0;i<(low?5:12);i++){const f=(rnd(i*3+j*7+z)+uu*1.5)%1,a=rnd(i*5+j)*TAU,r=f*.45;pt(x+Math.cos(a)*r,-.45+(4.6*f-4*f*f)*(1+.2*rnd(i*9)),z+Math.sin(a)*r,.06,i%3?c:WHITE,(1-f)*k)}}
    const N=low?9:20;for(let i=0;i<N;i++){const f=((rnd(i*2.9)+u*.32)%1),z=(i%2?1:-1)*(1.3+rnd(i*7)*1.6);_c.copy(c).lerp(WHITE,.45).multiplyScalar(.45);smoke.add(x0*(15.6-f*6.5),-.1+rnd(i*4)*1.1+f*.9,z+Math.sin(u+i)*.2,1.6+f*2.6,i+u*.3,.34*k*Math.sin(f*Math.PI),_c)}
    lightAt(v1.set(x0*12,2.2,0),c,7*k)}
   else if(e.k==="ability"){const end=e.s;if(s<e.s0||s>end+1.6)continue;const c=_ab.copy(A.cols[e.a]);c.rig=h.rig;const R=h.rig[e.a];
    // gathering energy: light streams into the hands
    const uc=(s-e.s0)/(e.rel-e.s0);if(uc>=0&&uc<1.04){const k=sm(uc*1.4)*(1-sm((uc-.94)/.1));if(e.sp==="sonic")v3.copy(R.w.head);else if(e.sp==="proj"||e.sp==="smoke"||e.sp==="lasso")v3.copy(e.a?R.w.wrL:R.w.wrR);else hand(R,v3);
     const N=low?20:54,w=e.final?1.45:1;for(let i=0;i<N;i++){const f=(rnd(i*3.7)+s*(1.1+rnd(i)*.7))%1,a=i*2.399+f*2.4,el=(rnd(i*5.1)-.5)*2.4,r=(1-f)*(1-f)*1.5*w;pt(v3.x+Math.cos(a)*Math.cos(el)*r,Math.max(.05,v3.y+Math.sin(el)*r),v3.z+Math.sin(a)*Math.cos(el)*r,.05+.05*f,i%4?c:WHITE,f*k*1.1)}
     glow(v3,(.5+uc*.8)*w,c,.8*k);h.at(e.a,s,v1).setY(.05);ring(v1,(1.25-.35*uc)*w,c,.55*k,"flat",1);lightAt(v3,c,(4+5*uc)*k*w)}
    if(s>=e.rel&&s<end){lightAt(v1.copy(e.from).lerp(e.to,cl((s-e.rel)/(end-e.rel),0,1)),c,9)}
    (ab[e.sp]||ab.proj)({...e,s:end},s,c,h)}
  }
  if(light>0&&A.q==="low")A.point.intensity*=.8;
  // confetti for the champion
  const cs=h.conf;conf.visible=cs!=null&&s>=cs;if(conf.visible){X.confCol(h.champ);cm.uniforms.uT.value=s-cs+(h.calm?0:0)}
  g.setDrawRange(0,n);aP.needsUpdate=aC.needsUpdate=aS.needsUpdate=true;smoke.end();X.n=n;
 };
 const _ab=new TH.Color();
 return X;
}
GB.cineFx={create,projMesh};
}
}
