// field.js: the playing surface. Original code and artwork for Grudge Bowl.
//
// Markings follow the published pro football layout, in yards: 120 x 53 1/3 field, 10-yard end zones, 4-inch lines,
// 8-inch goal lines, a 6-foot white border, inbounds marks 70 ft 9 in from each sideline, 6-foot numerals whose
// bottoms sit 12 yards in, and pylons. On High and Medium every line is computed in the turf shader, so it stays sharp at any
// distance; numerals, end zones and logos come from one "paint" atlas and are blended into the blades like real paint.
// On Low the same layout is painted into a single texture.
"use strict";
{
const TH=window.THREE;
if(TH&&GB.r3lib){
// average brightness of the blade texture, so detail never lightens or darkens the field overall
const meanLum=c=>{const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let s=0;const f=v=>Math.pow(v/255,2.2);for(let i=0;i<d.length;i+=64)s+=.2126*f(d[i])+.7152*f(d[i+1])+.0722*f(d[i+2]);return s/(d.length/64)};
const {canvas,ctex,rnd,shade}=GB.r3lib,FW=160/3,HW=FW/2,MX=15,MZ=14; // MX, MZ: turf beyond the sidelines and end lines
const F=(s,w=800,it="")=>`${it} ${w} ${Math.round(s)}px 'Barlow Condensed','Arial Narrow',Impact,sans-serif`;
const lum=h=>{const c=new TH.Color(h);return .2126*c.r+.7152*c.g+.0722*c.b};
const sec=t=>t[3]==="#000000"?"#a5acaf":t[3];

// ---------- original artwork ----------
// the Grudge Bowl crest: a shield split by a crack, with a football in the middle
function crest(x,cx,cy,r,o={}){
 x.save();x.translate(cx,cy);
 const path=k=>{x.beginPath();x.moveTo(0,-r*k);x.lineTo(r*.86*k,-r*.7*k);x.lineTo(r*.78*k,r*.25*k);x.quadraticCurveTo(r*.5*k,r*.75*k,0,r*k);x.quadraticCurveTo(-r*.5*k,r*.75*k,-r*.78*k,r*.25*k);x.lineTo(-r*.86*k,-r*.7*k);x.closePath()};
 x.fillStyle="#fff";path(1);x.fill();
 x.save();path(.9);x.clip();x.fillStyle=o.a||"#0b2f66";x.fillRect(-r,-r,r,2*r);x.fillStyle=o.b||"#c4121f";x.fillRect(0,-r,r,2*r);
 x.fillStyle="#fff";x.beginPath();x.moveTo(-r*.05,-r);x.lineTo(r*.1,-r*.52);x.lineTo(-r*.08,-r*.4);x.lineTo(r*.02,-r*.1);x.lineTo(r*.09,-r*.1);x.lineTo(0,-r*.36);x.lineTo(r*.18,-r*.47);x.lineTo(r*.05,-r);x.closePath();x.fill();
 x.restore();
 // football
 x.save();x.translate(0,r*.1);x.rotate(-.5);x.fillStyle="#fff";x.beginPath();x.moveTo(-r*.6,0);x.quadraticCurveTo(0,-r*.56,r*.6,0);x.quadraticCurveTo(0,r*.56,-r*.6,0);x.fill();
 x.fillStyle="#7b3d18";x.beginPath();x.moveTo(-r*.53,0);x.quadraticCurveTo(0,-r*.47,r*.53,0);x.quadraticCurveTo(0,r*.47,-r*.53,0);x.fill();
 x.strokeStyle="#fff";x.lineWidth=r*.045;x.beginPath();x.moveTo(-r*.2,0);x.lineTo(r*.2,0);for(let k=-2;k<=2;k++){x.moveTo(k*r*.08,-r*.07);x.lineTo(k*r*.08,r*.07)}x.stroke();x.restore();
 x.restore();
}
function wordmark(x,cx,cy,w,h,text,fill,line,lw){
 x.save();x.font=F(200,800,"italic");x.textAlign="center";x.textBaseline="alphabetic";const m=x.measureText(text),tw=m.width*1.02,th=140;
 x.translate(cx,cy+h/2);x.scale(w/tw,h/th);x.lineJoin="round";if(lw){x.lineWidth=lw;x.strokeStyle=line;x.strokeText(text,0,0)}x.fillStyle=fill;x.fillText(text,0,0);x.restore();
}
function endZone(x,ox,oy,W,H,t){
 const pc=GB.col(t),sc=sec(t),name=GB.nick(t).toUpperCase();
 x.save();x.beginPath();x.rect(ox,oy,W,H);x.clip();x.fillStyle=pc;x.fillRect(ox,oy,W,H);
 // tonal chevrons running out from the middle
 x.fillStyle=shade(pc,lum(pc)<.08?.1:-.14);for(let k=0;k<16;k++)for(const s of[-1,1]){const a=ox+W/2+s*(k*2+1)*W*.034;x.beginPath();x.moveTo(a,oy);x.lineTo(a+s*W*.034,oy);x.lineTo(a+s*W*.075,oy+H/2);x.lineTo(a+s*W*.034,oy+H);x.lineTo(a,oy+H);x.lineTo(a+s*W*.041,oy+H/2);x.closePath();x.fill()}
 const light=lum(pc)>.55,fill=light?"#10131a":"#fff",edge=Math.abs(lum(sc)-lum(pc))>.06&&sc!==pc?sc:light?"#fff":"#0b0d12";
 const w=W*Math.min(.64,.09*name.length+.1);wordmark(x,ox+W/2,oy+H/2,w,H*.56,name,fill,edge,24);
 for(const s of[-1,1])crest(x,ox+W/2+s*(w/2+(W/2-w/2)*.5),oy+H/2,H*.36);
 x.restore();
}
function midfield(x,cx,cy,r){crest(x,cx,cy,r);}
function glyph(x,ch,ox,oy,w,h){
 x.save();x.beginPath();x.rect(ox,oy,w,h);x.clip();x.fillStyle="#fff";
 if(ch==="arrow"){x.beginPath();x.moveTo(ox+w*.04,oy+h*.5);x.lineTo(ox+w*.96,oy+h*.29);x.lineTo(ox+w*.96,oy+h*.71);x.closePath();x.fill()}
 else{x.font=F(200,800);x.textAlign="center";x.textBaseline="alphabetic";const tw=x.measureText("0").width,th=140;x.translate(ox+w/2,oy+h*.985);x.scale(w*.94/tw,h*.97/th);x.fillText(ch,0,0)}
 x.restore();
}

// ---------- the paint atlas, laid out on a 2048 grid ----------
function paintAtlas(teams,size){
 const k=size/2048,[c,x]=canvas(size,size);x.scale(k,k);
 endZone(x,0,0,2048,384,teams[1]);endZone(x,0,400,2048,384,teams[0]);
 x.save();x.beginPath();x.rect(0,800,768,768);x.clip();midfield(x,384,1184,372);x.restore();
 ["0","1","2","3","4","5","arrow"].forEach((g,i)=>glyph(x,g,784+i*176,804,160,240));
 const t=ctex(c,{aniso:16});t.flipY=false;t.premultiplyAlpha=true;t.needsUpdate=true;return t;
}

// ---------- low tier: everything in one painted texture ----------
function paintedField(teams,size,look){
 const AW=FW+2*MX,AL=120+2*MZ,W=size/2,H=size,sx=W/AW,sy=H/AL,[c,x]=canvas(W,H),X=v=>(v+AW/2)*sx,Z=v=>(v+AL/2)*sy,G=look.greens.map(g=>GB.r3lib.shade(g,-.28));
 const L=(x0,z0,x1,z1,w)=>{x.lineWidth=Math.max(1.6,w*sx);x.beginPath();x.moveTo(X(x0),Z(z0));x.lineTo(X(x1),Z(z1));x.stroke()};
 x.fillStyle=G[2];x.fillRect(0,0,W,H);for(let k=0;k<20;k++){x.fillStyle=G[k%2];x.fillRect(X(-HW),Z(-50+k*5),FW*sx,5*sy)}
 for(let i=0;i<9000;i++){x.fillStyle=i%2?"rgba(0,0,0,.09)":"rgba(255,255,255,.05)";x.fillRect(rnd(i)*W,rnd(i*1.7)*H,1.5,3)}
 if(look.snow){x.fillStyle="rgba(236,242,250,.75)";for(let i=0;i<2600;i++){const px=rnd(i*3)*W,py=rnd(i*5)*H;x.globalAlpha=.25+rnd(i)*.4;x.beginPath();x.ellipse(px,py,4+rnd(i*7)*16,3+rnd(i*9)*10,rnd(i)*3,0,7);x.fill()}x.globalAlpha=1}
 x.save();x.translate(X(-HW),Z(-60));x.scale(FW*sx/2048,10*sy/384);endZone(x,0,0,2048,384,teams[1]);x.restore();
 x.save();x.translate(X(HW),Z(60));x.rotate(Math.PI);x.scale(FW*sx/2048,10*sy/384);endZone(x,0,0,2048,384,teams[0]);x.restore();
 x.fillStyle=x.strokeStyle="#f4f6f5";const bw=2;x.fillRect(X(-HW-bw),Z(-62),bw*sx,124*sy);x.fillRect(X(HW),Z(-62),bw*sx,124*sy);x.fillRect(X(-HW),Z(-62),FW*sx,2*sy);x.fillRect(X(-HW),Z(60),FW*sx,2*sy);
 for(let z=-50;z<=50;z+=5)L(-HW,z,HW,z,Math.abs(z)===50?.24:.13);
 for(let z=-49;z<50;z++)if(z%5)for(const s of[-1,1]){L(s*3.083,z,s*3.75,z,.12);L(s*(HW-.9),z,s*(HW-.22),z,.12)}
 for(const z of[-48,48])L(-.5,z,.5,z,.12);
 x.save();x.translate(X(0),Z(0));midfield(x,0,0,5.6*sx);x.restore();
 for(let k=-4;k<=4;k++)for(const s of[-1,1]){const n=String(50-Math.abs(k)*10);x.save();x.translate(X(s*(HW-13)),Z(k*10));x.scale(sx,sy);x.rotate(-s*Math.PI/2);glyph(x,n[0],-1.62,-1,1.334,2);glyph(x,"0",.28,-1,1.334,2);
  if(k){const d=(k<0?1:-1)*s;x.save();x.scale(d<0?1:-1,1);glyph(x,"arrow",-3.1,-1.3,1.1,1.6);x.restore()}x.restore()}
 x.strokeStyle="#ffd21f";x.setLineDash([1*sx,1*sx]);for(const s of[-1,1])L(s*(HW+5),-50,s*(HW+5),50,.13);x.setLineDash([]);
 return ctex(c,{aniso:8});
}

// ---------- build. look: {greens:[a,b,apron], wet, snow, wear} ----------
function build(o){
 const {teams,tier,q,look}=o,AW=FW+2*MX,AL=120+2*MZ,geo=new TH.PlaneGeometry(AW,AL);geo.rotateX(-Math.PI/2);
 let mat,paint=null;
 if(tier.direct||!o.gl2)mat=new TH.MeshStandardMaterial({map:paint=paintedField(teams,1536,look),color:0xe6ffd0,roughness:look.wet?.5:.92,metalness:0,envMapIntensity:look.wet?.7:.35});
 else{
  const n=tier.tex>=1024?512:256,t=GB.rc.pbr.turf(n),R=GB.rc;
  const nT=R.cache.tex("turfN"+n,()=>R.texOf(t.normal,{rep:true,aniso:16})),rT=R.cache.tex("turfR"+n,()=>R.texOf(t.rough,{rep:true,aniso:16})),aT=R.cache.tex("turfA"+n,()=>R.texOf(t.map,{rep:true,srgb:true,aniso:16}));
  // low-frequency variation: wear, damp patches, drifting snow
  const mT=R.cache.tex("turfMacro",()=>{const s=256,c=R.canvas(s,s),x=c.getContext("2d"),im=x.createImageData(s,s);for(let j=0;j<s;j++)for(let i=0;i<s;i++){const k=(j*s+i)*4;im.data[k]=R.fbm(i/s*6,j/s*6,6,21,5)*255;im.data[k+1]=R.fbm(i/s*14,j/s*14,14,33,4)*255;im.data[k+2]=R.fbm(i/s*32,j/s*32,32,47,3)*255;im.data[k+3]=255}x.putImageData(im,0,0);return R.texOf(c,{rep:true})});
  paint=paintAtlas(teams,q.paint||2048);
  mat=new TH.MeshStandardMaterial({color:0xffffff,normalMap:nT,normalScale:new TH.Vector2(.55,.55),roughnessMap:rT,roughness:1,metalness:0,envMapIntensity:look.wet?.9:.22});
  const U={uPaint:{value:paint},uTurfA:{value:aT},uMacro:{value:mT},uG0:{value:new TH.Color(look.greens[0]).convertSRGBToLinear()},uG1:{value:new TH.Color(look.greens[1]).convertSRGBToLinear()},uG2:{value:new TH.Color(look.greens[2]).convertSRGBToLinear()},uWet:{value:look.wet||0},uSnow:{value:look.snow||0},uWear:{value:look.wear??.35},uMean:{value:GB.rc.cache.tex("turfMean"+n,()=>({userData:{},dispose(){},v:meanLum(t.map)})).v}};
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
   sh.vertexShader="varying vec3 vFP;varying vec3 vFW;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvFP=position;vFW=(modelMatrix*vec4(position,1.)).xyz;");
   sh.fragmentShader=`varying vec3 vFP;varying vec3 vFW;uniform sampler2D uPaint,uTurfA,uMacro;uniform vec3 uG0,uG1,uG2;uniform float uWet,uSnow,uWear,uMean;float gRough=1.,gPaint=0.,gFade=1.,gSnow=0.;
   // anti-aliased stripe: keeps its brightness when it gets thinner than a pixel
   float stripe(float d,float hw,float fw){float w=max(hw,fw*.6);return clamp((w-abs(d))/max(fw,1e-4)+.5,0.,1.)*min(1.,hw/w+.12);}
   float span(float v,float a,float b,float fw){return clamp((v-a)/fw+.5,0.,1.)*clamp((b-v)/fw+.5,0.,1.);}
   vec4 cell(vec2 p,vec4 r,vec2 gx,vec2 gy){vec2 k=(r.zw)/2048.;vec2 uv=(r.xy+clamp(p,.004,.996)*r.zw)/2048.;return (p.x<0.||p.y<0.||p.x>1.||p.y>1.)?vec4(0.):textureGrad(uPaint,uv,gx*k,gy*k);}
   \n`+sh.fragmentShader
    .replace("#include <map_fragment>",`
    vec2 p=vFP.xz,a=abs(p),gx=dFdx(p),gy=dFdy(p);float fx=max(length(vec2(gx.x,gy.x)),1e-4),fz=max(length(vec2(gx.y,gy.y)),1e-4);
    float dist=length(vViewPosition);gFade=smoothstep(85.,10.,dist);
    vec3 mac=texture2D(uMacro,p/47.).rgb,mac2=texture2D(uMacro,p/11.3+.37).rgb;
    float inF=span(p.x,-${HW.toFixed(4)},${HW.toFixed(4)},fx)*span(p.y,-60.,60.,fz);
    // mowing pattern: the blades lean opposite ways, so alternate bands catch the light differently
    float band=smoothstep(-1.,1.,sin((p.y+2.5)*3.14159/5.)*min(8.,1.6/fz));vec3 V=normalize(cameraPosition-vFW);
    vec3 g=mix(uG0,uG1,band);g*=1.+(band-.5)*.22*clamp(V.z,-1.,1.);g=mix(uG2,g,inF);
    // blade detail at two scales, thatch and wear between the inbounds marks
    vec3 d1=texture2D(uTurfA,p/1.6).rgb,d2=texture2D(uTurfA,p.yx/4.3+.21).rgb;float t1=dot(d1,vec3(.2126,.7152,.0722))/uMean,t2=dot(d2,vec3(.2126,.7152,.0722))/uMean;
    g*=mix(1.,clamp(t1,.35,1.7),.62*gFade+.06)*mix(1.,clamp(t2,.6,1.4),.22)*(.8+.4*mac.r);
    float wear=uWear*smoothstep(13.,2.,a.x)*smoothstep(54.,30.,a.y)*smoothstep(.45,.75,mac.g*.6+mac2.r*.5);g=mix(g,vec3(.10,.085,.05)*(.7+.5*t1),wear*.55);
    // snow settles in drifts; crews keep the lines clear
    float zl=abs(fract((p.y+2.5)/5.)*5.-2.5);
    if(uSnow>0.){float cl=smoothstep(.35,1.1,zl)*smoothstep(.2,1.,abs(a.x-${HW.toFixed(3)}));float sn=smoothstep(.78-uSnow*.28,.98-uSnow*.22,mac.g*.55+mac2.g*.45+mac.b*.15);gSnow=clamp(sn*(.35+.65*cl)*uSnow*1.1,0.,1.);if(a.x>${(HW+2).toFixed(3)}||a.y>62.)gSnow=max(gSnow,.75*uSnow);}
    // ----- paint -----
    vec4 pt=vec4(0.);
    if(a.y>50.&&a.y<60.&&a.x<${HW.toFixed(4)}){float s=p.y<0.?1.:-1.;vec2 q=vec2(s*p.x/${FW.toFixed(4)}+.5,s*p.y/10.+6.),k=s/vec2(${FW.toFixed(4)},10.);pt=cell(q,s>0.?vec4(0.,0.,2048.,384.):vec4(0.,400.,2048.,384.),gx*k,gy*k);}
    else if(a.x<5.8&&a.y<5.8){pt=cell(p/11.6+.5,vec4(0.,800.,768.,768.),gx/11.6,gy/11.6);}
    else if(a.y<45.&&a.x>12.&&a.x<16.){
     float s=sign(p.x),z0=floor(p.y/10.+.5)*10.,r=-s*(p.y-z0),dn=s*p.x-${(HW-13).toFixed(4)};vec2 k=vec2(1./1.334,.5);
     vec2 G1=vec2(-s*gx.y,s*gx.x),G2=vec2(-s*gy.y,s*gy.x);float n=(50.-abs(z0))/10.;
     float c=r<0.?-.95:.95,dg=r<0.?n:0.;vec2 q=vec2((r-c)*k.x+.5,dn*k.y+.5);
     if(abs(r)<1.75)pt=cell(q,vec4(784.+176.*dg,804.,160.,240.),G1*k,G2*k);
     else if(abs(z0)>1.){float dir=-sign(z0)*s;float rr=r*dir;vec2 q2=vec2((-rr-1.95)/1.1,(dn+.45)/1.6+.5);q2.x=1.-q2.x;vec2 k2=vec2(dir/1.1,1./1.6);pt=cell(q2,vec4(1840.,804.,160.,240.),G1*k2,G2*k2);}
    }
    float ln=0.;float inX=span(a.x,-1.,${(HW-.22).toFixed(4)},fx);
    if(a.y<50.6){float hw=a.y>49.?.111:.062;ln=max(ln,stripe(zl,hw,fz)*inX*step(a.y,50.6));
     float z1=abs(fract(p.y+.5)-.5),m=span(a.x,3.083,3.75,fx)+span(a.x,${(HW-.9).toFixed(4)},${(HW-.22).toFixed(4)},fx);ln=max(ln,stripe(z1,.062,fz)*m*step(a.y,49.5));
     ln=max(ln,stripe(a.y-48.,.062,fz)*span(a.x,-1.,.5,fx));}
    float bord=(1.-span(p.x,-${HW.toFixed(4)},${HW.toFixed(4)},fx)*span(p.y,-60.,60.,fz))*span(p.x,-${(HW+2).toFixed(4)},${(HW+2).toFixed(4)},fx)*span(p.y,-62.,62.,fz);ln=max(ln,bord);
    float yel=stripe(a.x-${(HW+5).toFixed(3)},.08,fx)*step(fract(p.y*.5),.5)*step(a.y,50.);float bx=stripe(a.x-${(HW+9.4).toFixed(3)},.08,fx)*step(a.y,20.);
    // paint sits on the blades: gaps show between them up close, and it fades a little where it is worn
    float grip=mix(1.,smoothstep(.25,.8,t1),.55*gFade)*(1.-.25*wear)*(.93+.14*mac2.b);
    vec3 pc=pt.a>.001?pt.rgb/pt.a:vec3(0.);
    g=mix(g,pc*(.85+.15*clamp(t1,0.,1.4)),pt.a*grip*.96);g=mix(g,vec3(.86,.88,.87)*(.86+.14*clamp(t1,0.,1.3)),max(ln,bx)*grip*.97);g=mix(g,vec3(.9,.6,.02),yel*grip*.95);
    gPaint=max(max(ln,bx),max(pt.a,yel))*grip;
    g=mix(g,vec3(.78,.84,.93)*(.86+.2*mac2.r),gSnow*(1.-.85*max(max(ln,yel),pt.a)));
    float pud=uWet*smoothstep(.6,.76,mac.g*.7+mac2.g*.35);g*=1.-uWet*.32-pud*.12;
    gRough=mix(1.,.5,uWet);gRough=mix(gRough,.2,pud*.85);
    diffuseColor.rgb=g;`)
    .replace("#include <normal_fragment_maps>",TH.ShaderChunk.normal_fragment_maps.split("texture2D( normalMap, vUv )").join(`mix(vec4(.5,.5,1.,1.),texture2D( normalMap, vFP.xz/1.6 ),gFade*(1.-.6*gPaint)*(1.-.7*gSnow)*(1.-uWet*.45))`))
    .replace("#include <roughnessmap_fragment>","float roughnessFactor=mix(.92,texture2D(roughnessMap,vFP.xz/1.6).g,gFade)*gRough;")};
  // grass scatters light: keep the mirror-like glare only for wet turf
  const obc=mat.onBeforeCompile;mat.onBeforeCompile=sh=>{obc(sh);sh.fragmentShader=sh.fragmentShader.replace("#include <lights_fragment_end>","#include <lights_fragment_end>\nreflectedLight.directSpecular*=mix(.22,.35,uWet);reflectedLight.directSpecular/=1.+3.*uWet*reflectedLight.directSpecular;reflectedLight.indirectSpecular*=mix(.4,.85,uWet);")};
  mat.customProgramCacheKey=()=>"gbfield3";
 }
 const m=new TH.Mesh(geo,mat);m.receiveShadow=true;
 return{mesh:m,paint};
}
GB.field={build,crest,wordmark,endZone,font:F,FW,HW,MX,MZ,lum,sec};
}
}
