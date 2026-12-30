// Grudge Bowl players: realistic skinned football athletes.
// One rigged model (assets/gb-player.glb) serves all 32 teams and every position:
//  - body: MakeHuman CC0 base mesh with Grudge Bowl's own kit, pads, UVs and baked AO (see pipeline/players/)
//  - nine position body types blend the model's muscle / heavy / lean / mass / tall morph targets
//  - team colours, stripes and per-player numbers are shader uniforms, so no per-team textures or models
//  - three detail levels (about 17.5k / 5.9k / 2.7k triangles plus helmet)
// Falls back to the procedural GB.athlete model when the asset is missing or WebGL lacks support.
(function(){
"use strict";
const TH=THREE,YD=1.0936;           // metres -> yards
const A=GB.athlete;                  // procedural fallback, also the role table
const ROLE=A.ROLE,SKIN=A.SKIN;
// ---------- position body types (fictional builds, typical real-world heights) ----------
// morph weights: muscle, heavy (fat + mass), lean, mass (muscle x weight), tall; h = standing height in metres
const PROFILE={
 QB:{muscle:.15,heavy:.4,lean:0,mass:.1,tall:.6,h:1.91},
 RB:{muscle:.6,heavy:.7,lean:0,mass:.45,tall:-.4,h:1.79},
 WR:{muscle:.1,heavy:0,lean:.7,mass:0,tall:.45,h:1.86},
 TE:{muscle:.45,heavy:1.3,lean:0,mass:.55,tall:.9,h:1.96},
 OL:{muscle:0,heavy:3.2,lean:0,mass:1.0,tall:.95,h:1.96},
 DL:{muscle:.35,heavy:2.6,lean:0,mass:.9,tall:.85,h:1.93},
 DE:{muscle:.5,heavy:1.6,lean:0,mass:.7,tall:.95,h:1.94},
 LB:{muscle:.6,heavy:1.1,lean:0,mass:.6,tall:.5,h:1.88},
 CB:{muscle:.15,heavy:0,lean:.55,mass:0,tall:0,h:1.80},
 S:{muscle:.35,heavy:.3,lean:.25,mass:.15,tall:.3,h:1.84}};
const BONE_NAMES=["body","spine","chest","neck","head","clavL","shL","elL","handL","thumbL","thumbBL","fingL","fingBL","hipL","knL","anL","toeL","clavR","shR","elR","handR","thumbR","thumbBR","fingR","fingBR","hipR","knR","anR","toeR"];
GB.assets.MANIFEST.player={url:"assets/gb-player.glb",kind:"character",use:"All 22 players and the sideline (skinned, 3 LODs, 9 body types)",license:"Body CC0 (MakeHuman); kit, pads, rig mapping and bake original",fallback:"procedural athlete"};
let M=null,loading=null,failed=false;
const geoCache=new Map(),helmetGeo={};
// ---------- loading ----------
function load(){
 if(loading)return loading;
 loading=GB.assets.get("player").then(async res=>{
  if(!res||!res.json.extras||!res.json.extras.gb){failed=true;return null}
  const gb=res.json.extras.gb,lods=[];
  res.scene.traverse(o=>{if(o.isSkinnedMesh){const n=o.parent&&o.parent.name||o.name;const m=/lod(\d)/.exec(n);if(m)lods[+m[1]]=o}});
  if(lods.length<3||lods.some(x=>!x)){failed=true;return null}
  const ao=lods[0].material.aoMap;if(ao){ao.encoding=TH.LinearEncoding;ao.needsUpdate=true}
  M={gb,lods:lods.map(o=>o.geometry),ao,bones:gb.bones,boneIndex:Object.fromEntries(gb.bones.map((b,i)=>[b.name,i]))};
  for(const g of M.lods){g.setAttribute("pat",g.attributes.uv2);g.setAttribute("uv2",g.attributes.uv)}
  M.welds=M.lods.map(weldGroups);
  M.helmet=false;
  if(GB.helmet3d&&GB.helmet3d.ready){try{await GB.helmet3d.ready;M.helmet=!!GB.helmet3d.make({lod:1})}catch(e){M.helmet=false}}
  if(GB.r3d&&GB.r3d.rebuild)GB.r3d.rebuild();
  return M}).catch(e=>{console.warn("player model failed, using the procedural athlete",e);failed=true;return null});
 return loading}
function ready(){return !!M}
// group vertices that share a position (UV seams) so composed normals stay smooth
function weldGroups(g){const p=g.attributes.position.array,n=p.length/3,map=new Map(),grp=new Int32Array(n);let k=0;
 for(let i=0;i<n;i++){const key=Math.round(p[i*3]*2e4)+","+Math.round(p[i*3+1]*2e4)+","+Math.round(p[i*3+2]*2e4);let v=map.get(key);if(v===undefined){v=k++;map.set(key,v)}grp[i]=v}
 return{grp,count:k}}
// ---------- body types ----------
function weights(role){const P=PROFILE[role]||PROFILE.LB;return M.gb.morphs.map(m=>P[m]||0)}
function joints(role){const w=weights(role),J=M.bones.map(b=>b.head.slice());
 M.gb.morphs.forEach((m,k)=>{if(!w[k])return;const d=M.gb.jointDeltas[m];for(let i=0;i<J.length;i++)for(let c=0;c<3;c++)J[i][c]+=w[k]*d[i][c]});
 const fl=M.gb.morphs.reduce((s,m,k)=>s+w[k]*M.gb.floorDelta[m],0);for(const j of J)j[1]-=fl;return{J,floor:fl}}
function bodyHeight(role){const w=weights(role);let h=M.gb.height;const g=M.lods[2],tall=M.gb.morphs.indexOf("tall");
 // height change of the composed body, measured on the lowest LOD
 const p=g.attributes.position.array,mp=g.morphAttributes.position;let top=-1e9,bot=1e9;
 for(let i=0;i<p.length/3;i++){let y=p[i*3+1];for(let k=0;k<mp.length;k++)y+=w[k]*mp[k].array[i*3+1];if(y>top)top=y;if(y<bot)bot=y}
 return top-bot}
function composed(role,lod){const key=role+"|"+lod;if(geoCache.has(key))return geoCache.get(key);
 const src=M.lods[lod],w=weights(role),{floor}=joints(role),pos=src.attributes.position.array,n=pos.length/3,mp=src.morphAttributes.position;
 const out=new Float32Array(pos);for(let k=0;k<mp.length;k++){if(!w[k])continue;const d=mp[k].array,wk=w[k];for(let i=0;i<out.length;i++)out[i]+=wk*d[i]}
 for(let i=1;i<out.length;i+=3)out[i]-=floor;
 const g=new TH.BufferGeometry();g.setAttribute("position",new TH.BufferAttribute(out,3));
 for(const a of["uv","uv2","pat","region","skinIndex","skinWeight"])g.setAttribute(a,src.attributes[a]);
 g.setIndex(src.index);
 // smooth normals across UV seams
 const W=M.welds[lod],acc=new Float32Array(W.count*3),idx=src.index.array,nrm=new Float32Array(n*3);
 for(let t=0;t<idx.length;t+=3){const a=idx[t],b=idx[t+1],c=idx[t+2];
  const ax=out[a*3],ay=out[a*3+1],az=out[a*3+2],ux=out[b*3]-ax,uy=out[b*3+1]-ay,uz=out[b*3+2]-az,vx=out[c*3]-ax,vy=out[c*3+1]-ay,vz=out[c*3+2]-az;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const v of[a,b,c]){const q=W.grp[v]*3;acc[q]+=nx;acc[q+1]+=ny;acc[q+2]+=nz}}
 for(let i=0;i<n;i++){const q=W.grp[i]*3,l=Math.hypot(acc[q],acc[q+1],acc[q+2])||1;nrm[i*3]=acc[q]/l;nrm[i*3+1]=acc[q+1]/l;nrm[i*3+2]=acc[q+2]/l}
 g.setAttribute("normal",new TH.BufferAttribute(nrm,3));
 const merged=withHelmet(g,role,lod);merged.computeBoundingSphere();merged.boundingSphere.radius*=1.6;// posed limbs reach further than the rest pose
 geoCache.set(key,merged);return merged}
// ---------- helmet (placeholder until the shared helmet asset lands; same contract: metres, origin at the head centre, +Z forward) ----------
const HREG={shell:20,facemask:21,stripe:22,visor:23,padding:24,strap:25,hardware:26};
function helmetParts(lod){if(helmetGeo[lod])return helmetGeo[lod];
 const parts=[],seg=lod?14:28,rings=lod?9:18;
 // shell: an egg-shaped dome with a face opening and a flared back
 const shell=new TH.SphereGeometry(1,seg,rings,0,Math.PI*2,0,Math.PI*.78);shell.rotateX(0);
 const p=shell.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const back=z<0?1:0;y=y*.142+.022;x*=.128*(1+.05*back);z=z*.158-.012;if(y<-.02&&z<0)y-=.025*(-z/.16);p.setXYZ(i,x,y,z)}
 shell.deleteAttribute("uv");shell.computeVertexNormals();
 const keep=[],ix=shell.index.array;for(let t=0;t<ix.length;t+=3){const c=[0,1,2].map(k=>new TH.Vector3().fromBufferAttribute(p,ix[t+k]));
  const m=c[0].clone().add(c[1]).add(c[2]).multiplyScalar(1/3);if(m.z>.035&&m.y<.045&&Math.abs(m.x)<.1)continue;keep.push(ix[t],ix[t+1],ix[t+2])}
 shell.setIndex(keep);
 const reg=new Float32Array(p.count);for(let i=0;i<p.count;i++)reg[i]=Math.abs(p.getX(i))<.016&&p.getY(i)>.03&&p.getZ(i)>-.15?HREG.stripe:HREG.shell;
 shell.setAttribute("region",new TH.BufferAttribute(reg,1));parts.push(shell);
 // inner liner (dark padding), facing inward
 const lin=new TH.SphereGeometry(1,lod?10:18,lod?6:10,Math.PI*.15,Math.PI*1.7,0,Math.PI*.7);lin.scale(.112,.122,.138);lin.translate(0,.026,-.02);lin.deleteAttribute("uv");
 lin.index&&lin.setIndex(Array.from(lin.index.array).reduce((a,v,i,arr)=>{if(i%3===0)a.push(arr[i],arr[i+2],arr[i+1]);return a},[]));lin.computeVertexNormals();
 lin.setAttribute("region",new TH.BufferAttribute(new Float32Array(lin.attributes.position.count).fill(HREG.padding),1));parts.push(lin);
 // facemask: bent bars in front of the face
 const bar=(pts,r,regn)=>{const c=new TH.CatmullRomCurve3(pts.map(a=>new TH.Vector3(...a)));const g=new TH.TubeGeometry(c,lod?10:22,r,lod?4:6,false);g.deleteAttribute("uv");
  g.setAttribute("region",new TH.BufferAttribute(new Float32Array(g.attributes.position.count).fill(regn),1));parts.push(g)};
 const arc=(y,zf,wid,dip=0)=>[[-wid,y+.012,zf-.055],[-wid*.62,y-dip*.5,zf-.012],[0,y-dip,zf],[wid*.62,y-dip*.5,zf-.012],[wid,y+.012,zf-.055]];
 bar(arc(.03,.168,.112),.0045,HREG.facemask);bar(arc(-.012,.178,.108,.006),.0045,HREG.facemask);bar(arc(-.058,.168,.092,.012),.0045,HREG.facemask);
 if(!lod){bar([[-.03,.03,.166],[-.033,-.012,.177],[-.03,-.06,.166]],.004,HREG.facemask);bar([[.03,.03,.166],[.033,-.012,.177],[.03,-.06,.166]],.004,HREG.facemask)}
 bar([[-.112,.04,.11],[-.118,-.02,.115],[-.1,-.065,.12]],.0045,HREG.facemask);bar([[.112,.04,.11],[.118,-.02,.115],[.1,-.065,.12]],.0045,HREG.facemask);
 // chin cup and straps
 const cup=new TH.SphereGeometry(1,10,6,0,Math.PI*2,Math.PI*.45,Math.PI*.55);cup.scale(.04,.03,.032);cup.translate(0,-.098,.088);cup.deleteAttribute("uv");
 cup.setAttribute("region",new TH.BufferAttribute(new Float32Array(cup.attributes.position.count).fill(HREG.strap),1));parts.push(cup);
 bar([[-.03,-.095,.085],[-.08,-.07,.07],[-.112,-.03,.06]],.004,HREG.strap);bar([[.03,-.095,.085],[.08,-.07,.07],[.112,-.03,.06]],.004,HREG.strap);
 // ear-hole hardware
 for(const sx of[-1,1]){const s=new TH.CylinderGeometry(.012,.012,.006,lod?8:14);s.rotateZ(Math.PI/2);s.translate(sx*.13,-.005,.01);s.deleteAttribute("uv");
  s.setAttribute("region",new TH.BufferAttribute(new Float32Array(s.attributes.position.count).fill(HREG.hardware),1));parts.push(s)}
 const out=mergeGeos(parts);helmetGeo[lod]=out;return out}
const HMAT={shell:20,facemask:21,visor:23,padding:24,strap:25,hardware:26,hardware_metal:27};
function sharedHelmet(mask,visor,lod){const key="s"+mask+(visor?1:0)+lod;if(helmetGeo[key])return helmetGeo[key];
 const G=GB.helmet3d.make({team:"broncos",mask,visor,strap:true,lod});if(!G)return null;G.updateMatrixWorld(true);const list=[];
 const PT=GB.helmet3d.paint("broncos")||{},matName=m=>Object.keys(PT).find(k=>PT[k]===m)||m.name;
 G.traverse(o=>{if(!o.isMesh)return;const src=o.geometry,g=new TH.BufferGeometry(),m=Array.isArray(o.material)?o.material[0]:o.material;
  g.setAttribute("position",src.attributes.position.clone());g.setAttribute("normal",src.attributes.normal?src.attributes.normal.clone():null);if(!src.attributes.normal)g.computeVertexNormals();
  if(src.index)g.setIndex(src.index.clone());g.applyMatrix4(o.matrix);
  const n=g.attributes.position.count,reg=HMAT[matName(m)]??20;g.setAttribute("region",new TH.BufferAttribute(new Float32Array(n).fill(reg),1));
  g.setAttribute("hp",src.attributes.uv?src.attributes.uv.clone():new TH.BufferAttribute(new Float32Array(n*2),2));list.push(g)});
 return helmetGeo[key]=mergeGeos(list,true)}
function visorGeo(lod){const k="v"+lod;if(helmetGeo[k])return helmetGeo[k];
 const v=new TH.SphereGeometry(1,lod?10:20,lod?4:8,Math.PI*.2,Math.PI*.6,Math.PI*.42,Math.PI*.17);v.rotateY(0);v.scale(.125,.15,.152);v.translate(0,.035,-.012);v.deleteAttribute("uv");
 v.setAttribute("region",new TH.BufferAttribute(new Float32Array(v.attributes.position.count).fill(HREG.visor),1));return helmetGeo[k]=v}
function mergeGeos(list,uv){let n=0,ni=0;for(const g of list){n+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
 const P=new Float32Array(n*3),N=new Float32Array(n*3),R=new Float32Array(n),H=new Float32Array(n*2),I=new Uint32Array(ni);let o=0,oi=0;
 for(const g of list){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);R.set(g.attributes.region.array,o);if(uv)H.set(g.attributes.hp.array,o*2);
  if(g.index){for(const v of g.index.array)I[oi++]=v+o}else{for(let i=0;i<c;i++)I[oi++]=i+o}o+=c}
 const g=new TH.BufferGeometry();g.setAttribute("position",new TH.BufferAttribute(P,3));g.setAttribute("normal",new TH.BufferAttribute(N,3));g.setAttribute("region",new TH.BufferAttribute(R,1));if(uv)g.setAttribute("hp",new TH.BufferAttribute(H,2));g.setIndex(new TH.BufferAttribute(I,1));return g}
// append the helmet to the body geometry, rigidly skinned to the head bone (one draw call per player)
function withHelmet(body,role,lod){
 const hl=Math.min(lod,1),wantVisor=["QB","WR","CB","S"].includes(role),mask=role==="QB"?"qb":["OL","DL","DE"].includes(role)?"line":"skill";
 const sh=M.helmet?sharedHelmet(mask,wantVisor,hl):null;
 const parts=sh?[sh]:wantVisor?[helmetParts(hl),visorGeo(hl)]:[helmetParts(hl)];const hd=M.boneIndex.head,{J}=joints(role);
 // centre of the head moves with the body type like the head joint does
 const hc=M.gb.headCenter,hj=M.bones[hd].head,c=[hc[0]+J[hd][0]-hj[0],hc[1]+J[hd][1]-hj[1],hc[2]+J[hd][2]-hj[2]];
 const nb=body.attributes.position.count;let nh=0,nhi=0;for(const g of parts){nh+=g.attributes.position.count;nhi+=g.index.count}
 const n=nb+nh,P=new Float32Array(n*3),N=new Float32Array(n*3),UV=new Float32Array(n*2),PT=new Float32Array(n*2),R=new Float32Array(n),SI=new Uint16Array(n*4),SW=new Float32Array(n*4);
 P.set(body.attributes.position.array);N.set(body.attributes.normal.array);UV.set(body.attributes.uv.array);PT.set(body.attributes.pat.array);R.set(body.attributes.region.array);
 const si=body.attributes.skinIndex.array,sw=body.attributes.skinWeight.array;SI.set(si);SW.set(sw);
 const bi=body.index.array,I=new Uint32Array(bi.length+nhi);I.set(bi);let o=nb,oi=bi.length;
 const sc=lod?1.0:1.0;
 for(const g of parts){const p=g.attributes.position.array,nn=g.attributes.normal.array,rr=g.attributes.region.array,c0=g.attributes.position.count;
  for(let i=0;i<c0;i++){const q=(o+i)*3;P[q]=p[i*3]*sc+c[0];P[q+1]=p[i*3+1]*sc+c[1];P[q+2]=p[i*3+2]*sc+c[2];N[q]=nn[i*3];N[q+1]=nn[i*3+1];N[q+2]=nn[i*3+2];
   R[o+i]=rr[i];UV[(o+i)*2]=.995;UV[(o+i)*2+1]=.995;if(g.attributes.hp){PT[(o+i)*2]=g.attributes.hp.array[i*2];PT[(o+i)*2+1]=g.attributes.hp.array[i*2+1]}else{PT[(o+i)*2]=p[i*3];PT[(o+i)*2+1]=p[i*3+1]}SI[(o+i)*4]=hd;SW[(o+i)*4]=1}
  for(const v of g.index.array)I[oi++]=v+o;o+=c0}
 const g=new TH.BufferGeometry();g.setAttribute("position",new TH.BufferAttribute(P,3));g.setAttribute("normal",new TH.BufferAttribute(N,3));
 g.setAttribute("uv",new TH.BufferAttribute(UV,2));g.setAttribute("uv2",g.attributes.uv);g.setAttribute("pat",new TH.BufferAttribute(PT,2));g.setAttribute("region",new TH.BufferAttribute(R,1));
 g.setAttribute("skinIndex",new TH.BufferAttribute(SI,4));g.setAttribute("skinWeight",new TH.BufferAttribute(SW,4));g.setIndex(new TH.BufferAttribute(I,1));
 body.dispose&&0;return g}
// ---------- digits for jersey numbers (original block style, drawn from vector strokes so they look the same everywhere) ----------
let digitTex=null;
// each digit: polylines on a 4 x 6 grid (x right, y down)
const DIG=[[[0,0,4,0,4,6,0,6,0,0]],[[1,1,2,0,2,6],[1,6,3,6]],[[0,0,4,0,4,3,0,3,0,6,4,6]],[[0,0,4,0,4,6,0,6],[1,3,4,3]],[[0,0,0,3,4,3],[4,0,4,6]],
 [[4,0,0,0,0,3,4,3,4,6,0,6]],[[4,0,0,0,0,6,4,6,4,3,0,3]],[[0,0,4,0,2.2,6]],[[0,0,4,0,4,6,0,6,0,0],[0,3,4,3]],[[4,3,0,3,0,0,4,0,4,6,0,6]]];
function digits(){if(digitTex)return digitTex;
 const W=128,H=160,cv=document.createElement("canvas");cv.width=W*10;cv.height=H;const x=cv.getContext("2d");
 x.fillStyle="#000";x.fillRect(0,0,cv.width,H);x.globalCompositeOperation="lighter";x.lineJoin="miter";x.lineCap="square";x.miterLimit=4;
 const draw=(d,lw,colr)=>{x.strokeStyle=colr;x.lineWidth=lw;const sx=(W-56)/4,sy=(H-50)/6;
  for(const pl of DIG[d]){x.beginPath();for(let k=0;k<pl.length;k+=2){const px=d*W+28+pl[k]*sx,py=25+pl[k+1]*sy;k?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}};
 for(let d=0;d<10;d++)draw(d,34,"#00ff00");  // G: outline
 for(let d=0;d<10;d++)draw(d,20,"#ff0000");  // R: fill
 digitTex=new TH.CanvasTexture(cv);digitTex.encoding=TH.LinearEncoding;digitTex.anisotropy=4;return digitTex}
// ---------- the kit material ----------
const col=c=>new TH.Color(c);
function lum(h){const c=col(h);return .2126*c.r+.7152*c.g+.0722*c.b}
function kitColors(k){
 const pc=k.pc,sc=k.sc,dark=lum(k.jersey)<.4;
 return{jersey:k.jersey,stripe:k.trim,num:k.num,numTrim:k.trim===k.num?(dark?"#ffffff":pc):k.trim,pants:k.pants,pantsStripe:k.away?sc:pc,
  sock:k.socks,sockStripe:k.away?sc:"#ffffff",glove:k.glove,cleat:lum(pc)<.3||k.away?"#f2f2f2":"#151515",belt:lum(k.pants)>.6?pc:"#151515",
  shell:k.helmet,helmStripe:sc===pc?"#ffffff":sc,mask:lum(pc)<.25?"#9aa0a6":"#2a2c30"}}
const SRC_VERT_PARS=`attribute float region;attribute vec2 pat;varying float vReg;varying vec2 vPat;varying vec3 vObj;`;
const SRC_FRAG_PARS=`varying float vReg;varying vec2 vPat;varying vec3 vObj;
uniform vec3 kJersey,kStripe,kNum,kNumTrim,kPants,kPantsStripe,kSock,kSockStripe,kGlove,kCleat,kBelt,kShell,kHelmStripe,kMask,kSkin,kSleeve;
uniform float kNumber,kSleeveOn,kWaist,kShellOn,kShellR,kShellM;uniform sampler2D kShellMap;uniform vec3 kStrap;uniform sampler2D kDigits;uniform vec4 kFront,kBack;
float kRough;float kFab;float kMetal;float kCoat;
float glyph(vec2 q,float d,int ch){vec2 uv=vec2((d+clamp(q.x,0.,1.))/10.,clamp(q.y,0.,1.));vec4 t=texture2D(kDigits,uv);return ch==0?t.r:t.g;}
vec2 number(vec2 p,vec4 box){// returns (fill, outline) for the player's number inside box (cx,cy,w,h)
 vec2 q=(p-box.xy)/box.zw+.5;if(q.x<-.08||q.x>1.08||q.y<-.08||q.y>1.08)return vec2(0.);
 float n=floor(kNumber+.5),tens=floor(n/10.),ones=n-tens*10.;bool two=n>=10.;
 vec2 r=vec2(0.);
 if(two){vec2 a=vec2(q.x*2.,q.y),b=vec2(q.x*2.-1.,q.y);if(q.x<.5)r=vec2(glyph(a,tens,0),glyph(a,tens,1));else r=vec2(glyph(b,ones,0),glyph(b,ones,1));}
 else{vec2 a=vec2(q.x*2.-.5,q.y);if(a.x>=0.&&a.x<=1.)r=vec2(glyph(a,ones,0),glyph(a,ones,1));}
 return r;}
// anti-aliased bands: stripes and piping stay clean at a distance, fine seams and mesh fade out instead of breaking up
#if __VERSION__>=300 || defined(GL_OES_standard_derivatives)
#define FW(x) fwidth(x)
#else
#define FW(x) 0.002
#endif
float band(float d,float w){float f=max(FW(d),1e-5);return 1.-smoothstep(w-f,w+f,d);}
float line(float d,float w){float f=max(FW(d),1e-5);return (1.-smoothstep(w-f,w+f,d))*(1.-smoothstep(w*.6,w*2.5,f));}
vec3 kitColor(){
 int r=int(vReg+.5);vec3 c=kSkin;kRough=.52;kFab=0.;kMetal=0.;kCoat=0.;
 if(r==1||r==2||r==13){if(vObj.y<kWaist-.02)discard;// tucked in: never shows below the belt
  c=kJersey;kRough=.62;kFab=1.;
  if(r==1){bool back=vPat.y>5.;vec2 p=vec2(back?-vPat.x:vPat.x,back?vPat.y-10.:vPat.y);vec2 nm=number(p,back?kBack:kFront);c=mix(c,kNumTrim,nm.y);c=mix(c,kNum,nm.x);
   // mesh side panels and side seams
   float side=smoothstep(.13,.15,abs(p.x));if(side>0.){vec2 g=fract(vPat*260.)-.5;float fw=FW(vPat.x*260.);float dots=mix(step(length(g),.28),.246,smoothstep(.25,.7,fw));c*=1.-.18*side*dots;}
   c*=1.-.25*line(abs(abs(p.x)-.14),.004);}
  if(r==2){float t=vPat.y,a=vPat.x;// sleeve: two stripes near the cuff, TV number on top of the shoulder
   float st=max(band(abs(t-.1225),.0075),band(abs(t-.1475),.0075));c=mix(c,kStripe,st);
   vec2 nm=number(vec2(a*.07,-t),vec4(0.,-.065,.075,.075));c=mix(c,kNumTrim,nm.y);c=mix(c,kNum,nm.x);
   c*=1.-.25*line(abs(t-.012),.003);}
  if(r==13)c*=.8;}
 else if(r==3||r==11){c=kPants;kRough=.45;kFab=.7;float a=vPat.x;r=vObj.y>kWaist?11:3;
  float st=band(abs(abs(a)-.031),.017);c=mix(c,kPantsStripe,st);
  c*=1.-.22*line(abs(abs(a)-1.5708)*.09,.004);
  if(r==11){c=kBelt;kRough=.4;kFab=.2;}}
 else if(r==12){c=kStripe;kRough=.6;kFab=1.;}
 else if(r==4){c=kSock;kRough=.7;kFab=1.;}
 else if(r==5){c=kCleat;kRough=.32;kCoat=.6;}
 else if(r==6){c=vec3(.05);kRough=.7;}
 else if(r==7){c=kGlove;kRough=.42;kFab=.35;}
 else if(r==8){c=vec3(.06,.05,.05);kRough=.15;}
 else if(r==9){if(kSleeveOn>.5){c=kSleeve;kRough=.4;kFab=.5;}}
 else if(r==10){c=vec3(.92);kRough=.75;kFab=1.;}
 else if(r==20||r==22){if(kShellOn>.5){c=texture2D(kShellMap,vPat).rgb;kRough=kShellR;kMetal=kShellM;kCoat=1.;}
  else{c=kShell;kRough=.18;kCoat=1.;float sw=smoothstep(.016,.013,abs(vPat.x))*step(-.01,vPat.y);c=mix(c,kHelmStripe,sw);}}
 else if(r==21){c=kMask;kRough=.35;kMetal=.6;}
 else if(r==23){c=vec3(.03,.035,.04);kRough=.05;kCoat=1.;kMetal=.2;}
 else if(r==24){c=vec3(.03);kRough=.9;}
 else if(r==25){c=kStrap;kRough=.6;}
 else if(r==26){c=vec3(.006);kRough=.45;}
 else if(r==27){c=vec3(.55);kRough=.28;kMetal=1.;}
 return c;}`;
function kitMaterial(k,tier){
 if(k.pmat)return k.pmat;
 const kc=kitColors(k),det=GB.athlete.detailAtlases?null:null;
 const o={color:0xffffff,roughness:1,metalness:0,aoMap:M.ao,aoMapIntensity:1,name:"gb_player_kit"};
 if(fabric())Object.assign(o,{normalMap:fabric(),normalScale:new TH.Vector2(.55,.55)});
 const m=tier&&tier.coat?new TH.MeshPhysicalMaterial({...o,clearcoat:1,clearcoatRoughness:.1,sheen:.35,sheenRoughness:.6,sheenColor:new TH.Color(.5,.5,.5)}):new TH.MeshStandardMaterial(o);
 const U={kDigits:{value:digits()},kNumber:{value:0},kWaist:{value:1},kSleeveOn:{value:0},kFront:{value:new TH.Vector4()},kBack:{value:new TH.Vector4()},kSkin:{value:new TH.Color(.6,.42,.3)},kSleeve:{value:new TH.Color(0)}};
 for(const [n,v] of Object.entries({kJersey:kc.jersey,kStripe:kc.stripe,kNum:kc.num,kNumTrim:kc.numTrim,kPants:kc.pants,kPantsStripe:kc.pantsStripe,kSock:kc.sock,kSockStripe:kc.sockStripe,kGlove:kc.glove,kCleat:kc.cleat,kBelt:kc.belt,kShell:kc.shell,kHelmStripe:kc.helmStripe,kMask:kc.mask}))U[n]={value:col(v).convertSRGBToLinear()};
 U.kShellOn={value:0};U.kShellR={value:.28};U.kShellM={value:0};U.kShellMap={value:white()};U.kStrap={value:new TH.Color(.7,.7,.7)};
 if(M.helmet&&GB.helmet3d.paint){try{const pt=GB.helmet3d.paint(k.t[0]);if(pt&&pt.shell&&pt.shell.map){U.kShellOn.value=1;U.kShellMap.value=pt.shell.map;U.kShellR.value=pt.shell.roughness;U.kShellM.value=pt.shell.metalness;
  U.kMask.value=pt.facemask.color.clone();U.kStrap.value=pt.strap.color.clone()}}catch(e){}}
 const nb=M.gb.numbers;U.kFront.value.set(nb.front.cx,nb.front.cy,nb.front.w,nb.front.h);U.kBack.value.set(nb.back.cx,nb.back.cy,nb.back.w,nb.back.h);
 m.userData.kit=U;
 m.onBeforeCompile=function(sh){Object.assign(sh.uniforms,this.userData.kit);
  sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+SRC_VERT_PARS).replace("#include <begin_vertex>","#include <begin_vertex>\nvReg=region;vPat=pat;vObj=position;");
  sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+SRC_FRAG_PARS)
   .replace("vec4 diffuseColor = vec4( diffuse, opacity );","vec4 diffuseColor = vec4( diffuse*kitColor(), opacity );")
   .replace("#include <roughnessmap_fragment>","float roughnessFactor = kRough;")
   .replace("#include <metalnessmap_fragment>","float metalnessFactor = kMetal;")
   .replace("#include <normal_fragment_maps>","#ifdef USE_NORMALMAP\n vec3 mapN = texture2D( normalMap, vUv*vec2(46.) ).xyz * 2.0 - 1.0; mapN.xy *= normalScale*kFab;\n #ifdef USE_TANGENT\n normal = normalize( vTBN * mapN );\n #else\n normal = perturbNormal2Arb( - vViewPosition, normal, mapN, faceDirection );\n #endif\n#endif");
  sh.fragmentShader=sh.fragmentShader.replace("#include <lights_physical_fragment>",TH.ShaderChunk.lights_physical_fragment.replace("material.clearcoat = clearcoat;","material.clearcoat = clearcoat*kCoat;").replace("material.sheenColor = sheenColor;","material.sheenColor = sheenColor*kFab;"))};
 m.customProgramCacheKey=()=>"gbplayer"+(tier&&tier.coat?1:0);
 k.pmat=m;k.pmats=[];return m}
let fabTex=null,whiteTex=null;
function white(){return whiteTex||(whiteTex=new TH.DataTexture(new Uint8Array([255,255,255,255]),1,1))}
function fabric(){if(fabTex!==null)return fabTex;const RC=GB.rc;if(!RC||!RC.pbr||!RC.pbr.knit){fabTex=false;return false}
 try{const t=RC.pbr.knit(128);fabTex=t&&(t.normal||t.n||t)||false;if(fabTex&&fabTex.isTexture){fabTex.wrapS=fabTex.wrapT=TH.RepeatWrapping}else fabTex=false}catch(e){fabTex=false}return fabTex}
function playerMaterial(k,tier,num,skin,sleeve,waist){
 const base=kitMaterial(k,tier),m=base.clone();m.onBeforeCompile=base.onBeforeCompile;m.customProgramCacheKey=base.customProgramCacheKey;
 const U={};for(const n in base.userData.kit)U[n]={value:base.userData.kit[n].value};U.kNumber={value:num};U.kSkin={value:col(skin).convertSRGBToLinear()};
 U.kSleeveOn={value:sleeve?1:0};U.kWaist={value:waist};U.kSleeve={value:col(sleeve||"#000").convertSRGBToLinear()};
 m.userData.kit=U;k.pmats.push(m);return m}
function disposeKit(k){if(!k)return;if(k.pmats)for(const m of k.pmats)m.dispose();if(k.pmat)k.pmat.dispose();k.pmat=null;k.pmats=[];A.disposeKit(k)}
function tint(k,c,amt){if(!k)return;for(const m of k.pmats||[]){m.emissive.set(c);m.emissiveIntensity=amt}A.tint(k,c,amt)}
// ---------- rig ----------
// The model rests in an A-pose; the game's pose code speaks in an arms-down "I-pose" with identity bone frames.
// C[b] turns a bone's A-pose direction into straight down; local rotations are conjugated so old poses still read right.
const DOWN=new TH.Vector3(0,-1,0);
function rig(slot){
 if(!M)return A.rig(slot);
 const role=ROLE[slot],{J}=joints(role),P=PROFILE[role]||PROFILE.LB;
 const root=new TH.Object3D(),scale=new TH.Object3D();root.add(scale);
 const hgt=bodyHeight(role),s=YD*P.h/hgt;scale.scale.setScalar(s);
 const bones=M.bones.map(b=>{const o=new TH.Bone();o.name=b.name;return o}),by={};bones.forEach(b=>by[b.name]=b);
 M.bones.forEach((b,i)=>{const pi=b.parent?M.boneIndex[b.parent]:-1,o=bones[i];if(pi<0){o.position.fromArray(J[i]);scale.add(o)}else{o.position.set(J[i][0]-J[pi][0],J[i][1]-J[pi][1],J[i][2]-J[pi][2]);bones[pi].add(o)}});
 const C={},Ci={},dir=(a,b)=>new TH.Vector3(J[M.boneIndex[b]][0]-J[M.boneIndex[a]][0],J[M.boneIndex[b]][1]-J[M.boneIndex[a]][1],J[M.boneIndex[b]][2]-J[M.boneIndex[a]][2]).normalize();
 for(const sd of"LR"){
  for(const [b,a,e] of[["sh","sh","el"],["el","el","hand"],["hip","hip","kn"],["kn","kn","an"]]){const q=new TH.Quaternion().setFromUnitVectors(dir(a+sd,e+sd),DOWN);C[b+sd]=q;Ci[b+sd]=q.clone().invert()}
  C["hand"+sd]=C["el"+sd];Ci["hand"+sd]=Ci["el"+sd];C["an"+sd]=C["kn"+sd];Ci["an"+sd]=Ci["kn"+sd]}
 const mesh=new TH.SkinnedMesh(composed(role,0),null);mesh.castShadow=true;mesh.receiveShadow=true;scale.add(mesh);
 root.updateMatrixWorld(true);
 mesh.bind(new TH.Skeleton(bones,J.map(j=>new TH.Matrix4().makeTranslation(-j[0],-j[1],-j[2]))),new TH.Matrix4());
 const r={slot,role,root,scaleNode:scale,...by,bones,mesh,lod:-1,sys:API,C,Ci,hipY:J[M.boneIndex.body][1],realistic:true,waist:M.gb.waistY+(J[M.boneIndex.hipL][1]-M.bones[M.boneIndex.hipL].head[1])-.035};
 // ball sockets: tucked high and tight under the right arm, and in the right hand
 r.ball=new TH.Object3D();r.ball.position.set(-.17,.13,.15);r.ball.rotation.set(-.45,0,.15);by.chest.add(r.ball);
 r.handBall=new TH.Object3D();r.handBall.position.set(0,-.08,.05);by.handR.add(r.handBall);
 r.applyPose=(Pz,I)=>applyPose(r,Pz,I);
 return r}
const qa=new TH.Quaternion(),qb=new TH.Quaternion(),eu=new TH.Euler();
function setLocal(r,b,x,y,z){// game local rotation (XYZ euler, I-pose frame) -> A-pose bone
 const bone=r[b];eu.set(x,y,z);qa.setFromEuler(eu);
 const par={sh:null,el:"sh",hand:"el",hip:null,kn:"hip",an:"kn"}[b.slice(0,-1)];
 // n_b = C_parent^-1 * g_b * C_b
 qb.copy(r.C[b]);qa.multiply(qb);if(par){qb.copy(r.Ci[par+b.slice(-1)]);qa.premultiply(qb)}
 bone.quaternion.copy(qa)}
function applyPose(r,P,I){
 const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 r.body.position.y=r.hipY*(1-P[I.crouch]+P[I.lift]);
 r.body.rotation.set(P[I.bodyP],0,P[I.bodyR]);
 r.spine.rotation.set(P[I.lean]*.55,P[I.twist]*.5,P[I.side]*.5);r.chest.rotation.set(P[I.lean]*.45,P[I.twist]*.5,P[I.side]*.5);
 r.neck.rotation.set(P[I.head]*.4,-P[I.twist]*.3,0);r.head.rotation.set(P[I.head]*.6,-P[I.twist]*.3,0);
 setLocal(r,"shL",-P[I.shL],0,P[I.abL]);setLocal(r,"shR",-P[I.shR],0,-P[I.abR]);
 setLocal(r,"elL",-P[I.elL],0,0);setLocal(r,"elR",-P[I.elR],0,0);
 setLocal(r,"handL",0,0,0);setLocal(r,"handR",0,0,0);
 setLocal(r,"hipL",-P[I.hipL],0,P[I.lgL]);setLocal(r,"hipR",-P[I.hipR],0,-P[I.lgR]);
 setLocal(r,"knL",P[I.knL],0,0);setLocal(r,"knR",P[I.knR],0,0);
 setLocal(r,"anL",cl(P[I.hipL]-P[I.knL]-P[I.bodyP],-1,1),0,0);setLocal(r,"anR",cl(P[I.hipR]-P[I.knR]-P[I.bodyP],-1,1),0,0);
 // relaxed grip: fingers curl a little, more when the arm is working
 const g=.35+.25*Math.min(1,(P[I.elR]+P[I.elL])*.3);for(const sd of"LR"){r["fing"+sd].rotation.set(g,0,0);r["fingB"+sd].rotation.set(g*1.2,0,0);r["thumb"+sd].rotation.set(.2,0,0)}}
function dress(r,k,num,skinIdx,lod,tier){
 if(!r.realistic)return A.dress(r,k,num,skinIdx,lod,tier);
 const l=Math.min(2,lod),skin=SKIN[skinIdx%SKIN.length];
 const sleeve=["WR","CB","RB","S","QB","LB"].includes(r.role)&&((num*7+r.slot)%3!==0)?(((num>>1)&1)?"#111111":k.jersey):null;
 if(r.mesh.material&&r.mesh.material.userData.kit&&r.matKey===k.t[0]+num+skinIdx)r.mesh.material.userData.kit.kNumber.value=num;
 else{r.mesh.material=playerMaterial(k,tier,num,skin,sleeve,r.waist);r.matKey=k.t[0]+num+skinIdx}
 r.mesh.geometry=composed(r.role,l);r.lod=lod}
// detail level from the projected size in pixels (with hysteresis); Low quality never uses the top level
function lodFor(r,px,tier){const q=tier&&tier.lod||1,e=px*Math.min(1,q*1.15),cur=r.lod;
 let l=e>(cur===0?95:120)?0:e>(cur===1?30:38)?1:2;if(q<.6&&l===0)l=1;return l}
// ---------- sideline reserves: real player models with a light procedural idle (cheer on touchdowns) ----------
const PK=["lean","twist","side","head","crouch","bodyP","bodyR","lift","shL","abL","elL","shR","abR","elR","hipL","knL","hipR","knR","lgL","lgR","yawOff"],PI={};PK.forEach((k,i)=>PI[k]=i);
function reserve(k,tier,i,side){
 const slot=[3,5,8,9,10,2,1,6,4,7,0][i%11],r=rig(slot);if(!r.realistic)return null;
 const num=10+((i*37+side*11)%80);dress(r,k,num,(i*5+side)%SKIN.length,2,tier);r.mesh.frustumCulled=false;
 const P=new Float32Array(PK.length),T=new Float32Array(PK.length);let t=(i*1.37)%6,cheer=0;
 const upd=(dt,want)=>{t+=dt;cheer+=((want?1:0)-cheer)*Math.min(1,dt*6);T.fill(0);
  const a=t*(.8+(i%5)*.07)+i;
  T[PI.lean]=.04+.02*Math.sin(a*.7);T[PI.head]=.05+.1*Math.sin(a*.31);T[PI.twist]=.12*Math.sin(a*.23);
  T[PI.abL]=.13+.03*Math.sin(a);T[PI.abR]=.13+.03*Math.sin(a+1);T[PI.elL]=.35;T[PI.elR]=.3;T[PI.shL]=.05;T[PI.shR]=.08;
  T[PI.hipL]=.05+.03*Math.sin(a*.5);T[PI.knL]=.1;T[PI.hipR]=.02;T[PI.knR]=.06;T[PI.lgL]=.07;T[PI.lgR]=.07;
  if(cheer>.01){const u=Math.max(0,Math.sin(t*7+i)),c=cheer;
   T[PI.shL]+=(2.7-T[PI.shL])*c;T[PI.shR]+=(2.7-T[PI.shR])*c;T[PI.abL]+=(.4-T[PI.abL])*c;T[PI.abR]+=(.4-T[PI.abR])*c;T[PI.elL]*=1-c*.7;T[PI.elR]*=1-c*.7;
   T[PI.lift]=.06*u*c;T[PI.head]-=.3*c}
  for(let j=0;j<P.length;j++)P[j]+=(T[j]-P[j])*Math.min(1,dt*8);applyPose(r,P,PI)};
 upd(.016,false);return{o:r.root,rig:r,side,update:upd,cheering:false}}
function stats(){if(!M)return A.stats();const t=l=>(M.lods[l].index.count/3)|0;
 return{model:"gb-player.glb",lodTris:[t(0),t(1),t(2)],helmetTris:[helmetParts(0).index.count/3,helmetParts(1).index.count/3],bones:M.bones.length,bodyTypes:Object.keys(PROFILE).length,cached:geoCache.size}}
function dispose(){for(const g of geoCache.values())g.dispose();geoCache.clear()}
const API={load,ready,rig,dress,lodFor,reserve,kitMaterial,disposeKit,tint,stats,dispose,PROFILE,ROLE,SKIN,BONE_NAMES,composed,joints,
 get model(){return M},get failed(){return failed},lods:3};
GB.players=API;
if(window.THREE)setTimeout(load,0);
})();
