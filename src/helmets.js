// helmets.js: Grudge Bowl's original football helmet, as studio renders for the pages and as a 3D model for the game.
//  GB.helmetSrc(team,"right"|"left",small) -> data: URI of a transparent render. team = id ("broncos"), data code ("DEN") or a T row
//  GB.helmetThumb(team,facing)             -> small decorative <img> markup for chips, tables and labels
//  GB.helmet3d.ready                       -> Promise; resolves when the shared .glb is decoded (offline, from assets-helmet3d.js)
//  GB.helmet3d.make({team,mask,visor,strap,lod}) -> THREE.Group. mask "qb"|"skill"|"line", lod 0|1. Real metres, origin at the head centre, +Y up, facing +Z
// Geometry is shared by every helmet; only the paint differs. The art is rendered from pipeline/helmet (Blender), never mirrored.
"use strict";
(function(){
const GB=window.GB,A=()=>GB.helmetAssets||{};
const CODE={cardinals:"ARI",falcons:"ATL",ravens:"BAL",bills:"BUF",panthers:"CAR",bears:"CHI",bengals:"CIN",browns:"CLE",cowboys:"DAL",broncos:"DEN",lions:"DET",packers:"GB",texans:"HOU",colts:"IND",jaguars:"JAX",chiefs:"KC",raiders:"LV",chargers:"LAC",rams:"LA",dolphins:"MIA",vikings:"MIN",patriots:"NE",saints:"NO",giants:"NYG",jets:"NYJ",eagles:"PHI",steelers:"PIT","49ers":"SF",seahawks:"SEA",buccaneers:"TB",titans:"TEN",commanders:"WAS"};
const ID={};for(const k in CODE)ID[CODE[k]]=k;
const id=t=>{const k=Array.isArray(t)?t[0]:t;return CODE[k]?k:ID[k]||null};
const src=(t,f,small)=>{const k=id(t),e=k&&(small?A().thumb:A().full)?.[k];return e?"data:image/webp;base64,"+e[f==="left"?1:0]:""};
const thumb=(t,f)=>{const s=src(t,f,true);return s?`<img class="helt" src="${s}" alt="" width="144" height="129" decoding="async">`:""};
Object.assign(GB,{helmetId:id,helmetSrc:src,helmetThumb:thumb});

// ---------- arcade: team selection and final score ----------
const $=i=>document.getElementById(i);
function versus(el,a,b,win){if(!el||!GB.get(a)||!GB.get(b))return;const one=(t,flip,i)=>`<div class="${win==null||win<0?"":win===i?"won":"lost"}">${GB.helmet(GB.get(t),flip)}</div>`;el.innerHTML=one(a,false,0)+'<span class="vs">VS</span>'+one(b,true,1)}
const setup=()=>versus($("gMatch"),$("gH")?.value,$("gC")?.value);
addEventListener("DOMContentLoaded",()=>{
 const s=$("gsetup"),o=$("gover");if(!s||!o||!window.MutationObserver)return;
 // the art rows are added here, so the setup and final cards can be redesigned without touching this file
 const row=(box,i)=>{const e=document.createElement("div"),card=box.querySelector(".mu"),h=box.querySelector("h3");e.className="match";e.id=i;card?card.before(e):i==="gMatch"?h.after(e):h.before(e)};row(s,"gMatch");row(o,"goArt");
 s.addEventListener("change",setup);
 new MutationObserver(setup).observe(s,{attributes:true,attributeFilter:["hidden"]});
 new MutationObserver(()=>{if(o.hidden)return;const g=GB.game?._g?.();if(!g)return;const [a,b]=g.score||[0,0];versus($("goArt"),g.t[0][0],g.t[1][0],a>b?0:b>a?1:-1)}).observe(o,{attributes:true,attributeFilter:["hidden"]});
 new MutationObserver(setup).observe($("gH"),{childList:true});
 addEventListener("hashchange",()=>setTimeout(setup,0));setTimeout(setup,0);
});

// ---------- 3D helmet for the game ----------
const TH=window.THREE;if(!TH)return;
let parts=null,nrm=null;const paints={},common={};
const CM=TH.ColorManagement,raw=!CM||CM.legacyMode===true||CM.enabled===false;const hex=h=>{const c=new TH.Color(h);return raw?c.convertSRGBToLinear():c}; // r149 leaves hex colours in sRGB
function texture(uri,srgb,wait){const im=new Image(),t=new TH.Texture(im);t.flipY=false;t.anisotropy=4;if(srgb)t.encoding=TH.sRGBEncoding;const p=new Promise((ok,no)=>{im.onload=()=>{t.needsUpdate=true;ok(t)};im.onerror=()=>no(new Error("helmet texture"))});im.src=uri;if(wait)return p;p.catch(()=>{});return t}
const ready=new Promise((ok,no)=>addEventListener("DOMContentLoaded",()=>{const d=A();if(!d.glb||!GB.gltf)return no(new Error("helmet model not embedded"));
 Promise.all([GB.gltf.parse(GB.gltf.b64ToBuf(d.glb)),texture("data:image/webp;base64,"+d.normal,false,true)]).then(([g,n])=>{nrm=n;parts={};g.scene.updateMatrixWorld(true);
  g.scene.traverse(o=>{if(!o.isMesh)return;let k=o;while(k&&!/^(shell|padding|facemask_\w+|visor|chinstrap|hardware|helmet_lod1)$/.test(k.name))k=k.parent;if(k)(parts[k.name]=parts[k.name]||[]).push(o)});ok(GB.helmet3d)}).catch(no)},{once:true}));
ready.catch(()=>{});
// lacquered, satin or matte paint; the clear coat is only used on the high tier
const FIN={gloss:[0,.28,1],metallic:[.45,.32,1],pearl:[.2,.3,1],satin:[.25,.42,.2],matte:[0,.62,0]};
function paint(team){const d=A().paint?.[team];if(!d)return null;const q=GB.cfg?.quality?.()||"high",key=team+q;if(paints[key])return paints[key];
 const [m,r,c]=FIN[d.finish]||FIN.gloss,hi=q==="high",P=(o,cc)=>{const x=hi&&cc?new TH.MeshPhysicalMaterial({clearcoat:cc,clearcoatRoughness:.06}):new TH.MeshStandardMaterial();x.setValues(o);x.userData.shared=true;return x};
 const shell=P({map:texture("data:image/webp;base64,"+A().map[team],true),normalMap:q==="low"?null:nrm,metalness:m,roughness:r},c);shell.name="shell";
 const mask=P({color:hex(d.mask),metalness:.25,roughness:.3},.6);mask.name="facemask";
 const strap=P({color:hex(d.strap),roughness:.7,side:TH.DoubleSide},0);strap.name="strap";
 const g=(k,o)=>common[k]||(common[k]=P(o,0));
 return paints[key]={shell,facemask:mask,strap,padding:g("padding",{color:hex(0x1c1d20),roughness:.75}),hardware:g("hardware",{color:hex(0x111113),roughness:.45}),hardware_metal:g("metal",{color:hex(0xc4c6ca),metalness:1,roughness:.28}),visor:g("visor",{color:hex(0x07090d),roughness:.06,metalness:.2,transparent:true,opacity:.62,depthWrite:false,side:TH.DoubleSide})}}
function make({team="broncos",mask="skill",visor=true,strap=true,lod=0}={}){
 if(!parts)return null;const M=paint(id(team)||"broncos"),G=new TH.Group();G.name="helmet";
 const put=k=>{for(const o of parts[k]||[]){const m=Array.isArray(o.material)?o.material[0]:o.material,x=new TH.Mesh(o.geometry,M[m.name]||M.shell);x.name=k;x.matrix.copy(o.matrixWorld);x.matrix.decompose(x.position,x.quaternion,x.scale);x.castShadow=m.name!=="visor";x.receiveShadow=true;if(m.name==="visor")x.renderOrder=2;G.add(x)}};
 if(lod)put("helmet_lod1");else{put("shell");put("padding");put("facemask_"+(parts["facemask_"+mask]?mask:"skill"));put("hardware");if(visor)put("visor");if(strap)put("chinstrap")}
 return G}
GB.helmet3d={ready,make,paint};
})();
