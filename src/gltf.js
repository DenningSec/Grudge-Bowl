// gltf.js: glTF 2.0 / GLB support for Grudge Bowl. Original code written for Grudge Bowl.
//  GB.gltf.parse(data)      -> Promise<{scene, animations}>  (GLB binary or .gltf JSON with embedded data: URIs)
//  GB.gltf.exportGLB(root,clips) -> ArrayBuffer               (meshes, skins, PBR factors/base colour, animations)
//  GB.gltf.clone(object)    -> deep copy that re-links skinned meshes to the copied skeleton
//  GB.assets                -> manifest-driven loader with offline embedded data, IndexedDB user uploads and
//                              procedural fallbacks (a missing or broken asset never breaks the game)
// Supported: triangles, indexed or not; POSITION, NORMAL, TANGENT, TEXCOORD_0/1, COLOR_0, JOINTS_0, WEIGHTS_0, custom _ATTRIBUTES, morph target positions;
// pbrMetallicRoughness + normal/occlusion/emissive textures; alphaMode; doubleSided; node TRS/matrix;
// skins with inverse bind matrices; animations (translation/rotation/scale; LINEAR, STEP, CUBICSPLINE).
"use strict";
(function(){
const TH=window.THREE;if(!TH)return;
const GB=window.GB=window.GB||{};
const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
const NORM={5120:127,5121:255,5122:32767,5123:65535};

function b64ToBuf(s){const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer}
function bufToB64(buf){const u=new Uint8Array(buf);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}
function dataURI(uri){const m=/^data:([^;,]*)(;base64)?,(.*)$/.exec(uri);if(!m)throw new Error("Only embedded (data:) URIs are supported offline: "+uri.slice(0,40));
 return m[2]?b64ToBuf(m[3]):new TextEncoder().encode(decodeURIComponent(m[3])).buffer}

// ---------- parse ----------
async function parse(data){
 let json,bin=null;
 if(typeof data==="string")json=JSON.parse(data);
 else{const dv=new DataView(data);
  if(dv.getUint32(0,true)===0x46546C67){// "glTF"
   if(dv.getUint32(4,true)!==2)throw new Error("Only glTF 2.0 is supported");
   let off=12;while(off<dv.byteLength){const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true);
    if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(new Uint8Array(data,off+8,len)));else if(type===0x004E4942)bin=data.slice(off+8,off+8+len);off+=8+len}}
  else json=JSON.parse(new TextDecoder().decode(new Uint8Array(data)))}
 if(!json||!json.asset||String(json.asset.version)[0]!=="2")throw new Error("Not a glTF 2.0 asset");
 const req=(json.extensionsRequired||[]).filter(e=>!["KHR_materials_emissive_strength"].includes(e));if(req.length)throw new Error("Unsupported required extensions: "+req.join(", "));
 const buffers=(json.buffers||[]).map((b,i)=>b.uri===undefined?bin:dataURI(b.uri));
 const viewCache=[];
 function view(i){if(viewCache[i])return viewCache[i];const v=json.bufferViews[i];return viewCache[i]={buf:buffers[v.buffer],off:v.byteOffset||0,len:v.byteLength,stride:v.byteStride||0}}
 const accCache=[];
 function accessor(i){if(accCache[i])return accCache[i];const a=json.accessors[i],n=NC[a.type],T=CT[a.componentType],count=a.count;
  if(a.sparse)throw new Error("Sparse accessors are not supported");
  let arr;if(a.bufferView===undefined)arr=new T(count*n);
  else{const v=view(a.bufferView),es=T.BYTES_PER_ELEMENT,base=v.off+(a.byteOffset||0);
   if(!v.stride||v.stride===n*es)arr=new T(v.buf.slice(base,base+count*n*es));
   else{arr=new T(count*n);const dv=new DataView(v.buf);const get={5120:"getInt8",5121:"getUint8",5122:"getInt16",5123:"getUint16",5125:"getUint32",5126:"getFloat32"}[a.componentType];
    for(let k=0;k<count;k++)for(let c=0;c<n;c++)arr[k*n+c]=dv[get](base+k*v.stride+c*es,true)}}
  return accCache[i]={arr,n,norm:!!a.normalized,ct:a.componentType,count}}
 function attr(i,forceFloat){const a=accessor(i);let arr=a.arr;
  if(forceFloat&&a.ct!==5126){const f=new Float32Array(arr.length),d=a.norm?NORM[a.ct]:1;for(let k=0;k<arr.length;k++)f[k]=arr[k]/d;arr=f;return new TH.BufferAttribute(arr,a.n)}
  return new TH.BufferAttribute(arr,a.n,a.norm)}
 // textures
 const texCache=[];
 async function texture(ti,srgb){const key=ti+(srgb?"s":"l");if(texCache[key])return texCache[key];
  const t=json.textures[ti],img=json.images[t.source];let blob;
  if(img.bufferView!==undefined){const v=view(img.bufferView);blob=new Blob([new Uint8Array(v.buf,v.off,v.len)],{type:img.mimeType||"image/png"})}
  else blob=new Blob([dataURI(img.uri)],{type:img.mimeType||(/^data:([^;,]*)/.exec(img.uri)||[])[1]||"image/png"});
  const bmp=await createImageBitmap(blob,{imageOrientation:"none",premultiplyAlpha:"none"});
  const tex=new TH.Texture(bmp);tex.flipY=false;tex.encoding=srgb?TH.sRGBEncoding:TH.LinearEncoding;tex.needsUpdate=true;
  const s=t.sampler!==undefined?json.samplers[t.sampler]:{};const W={33071:TH.ClampToEdgeWrapping,33648:TH.MirroredRepeatWrapping,10497:TH.RepeatWrapping};
  tex.wrapS=W[s.wrapS]||TH.RepeatWrapping;tex.wrapT=W[s.wrapT]||TH.RepeatWrapping;tex.anisotropy=(GB.rc&&GB.rc.aniso)||4;
  return texCache[key]=tex}
 const mats=[];
 for(const m of json.materials||[]){const p=m.pbrMetallicRoughness||{},o={};
  o.color=new TH.Color().fromArray(p.baseColorFactor||[1,1,1,1]);o.opacity=(p.baseColorFactor||[1,1,1,1])[3];
  o.metalness=p.metallicFactor??1;o.roughness=p.roughnessFactor??1;
  if(p.baseColorTexture)o.map=await texture(p.baseColorTexture.index,true);
  if(p.metallicRoughnessTexture)o.metalnessMap=o.roughnessMap=await texture(p.metallicRoughnessTexture.index,false);
  if(m.normalTexture){o.normalMap=await texture(m.normalTexture.index,false);const s=m.normalTexture.scale??1;o.normalScale=new TH.Vector2(s,-s)}
  if(m.occlusionTexture){o.aoMap=await texture(m.occlusionTexture.index,false);o.aoMapIntensity=m.occlusionTexture.strength??1}
  if(m.emissiveTexture)o.emissiveMap=await texture(m.emissiveTexture.index,true);
  o.emissive=new TH.Color().fromArray(m.emissiveFactor||[0,0,0]);const es=m.extensions&&m.extensions.KHR_materials_emissive_strength;if(es)o.emissiveIntensity=es.emissiveStrength;
  if(m.alphaMode==="BLEND"){o.transparent=true;o.depthWrite=false}else if(m.alphaMode==="MASK")o.alphaTest=m.alphaCutoff??.5;else o.opacity=1;
  o.side=m.doubleSided?TH.DoubleSide:TH.FrontSide;
  const mat=new TH.MeshStandardMaterial(o);mat.name=m.name||"";mats.push(mat)}
 const defMat=new TH.MeshStandardMaterial({color:0xcccccc,roughness:.7});
 // joints become Bones
 const isJoint=new Set();for(const s of json.skins||[])for(const j of s.joints)isJoint.add(j);
 const nodes=(json.nodes||[]).map((n,i)=>{const o=isJoint.has(i)?new TH.Bone():new TH.Object3D();o.name=(n.name||"node_"+i).replace(/[\[\]\.:\/ ]/g,"_");
  if(n.matrix)new TH.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);
  else{if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale)}
  return o});
 // meshes
 const meshGeo=(json.meshes||[]).map(m=>m.primitives.map(p=>{
  if(p.mode!==undefined&&p.mode!==4)return null;const g=new TH.BufferGeometry(),A=p.attributes;
  if(A.POSITION!==undefined)g.setAttribute("position",attr(A.POSITION,true));
  if(A.NORMAL!==undefined)g.setAttribute("normal",attr(A.NORMAL,true));
  if(A.TANGENT!==undefined)g.setAttribute("tangent",attr(A.TANGENT,true));
  if(A.TEXCOORD_0!==undefined)g.setAttribute("uv",attr(A.TEXCOORD_0,true));
  if(A.COLOR_0!==undefined)g.setAttribute("color",attr(A.COLOR_0,true));
  if(A.JOINTS_0!==undefined){const a=accessor(A.JOINTS_0);g.setAttribute("skinIndex",new TH.BufferAttribute(new Uint16Array(a.arr),4))}
  if(A.WEIGHTS_0!==undefined)g.setAttribute("skinWeight",attr(A.WEIGHTS_0,true));
  for(const k in A){if(k==="TEXCOORD_1")g.setAttribute("uv2",attr(A[k],true));else if(k[0]==="_")g.setAttribute(k.slice(1).toLowerCase(),attr(A[k],true))}// custom attributes: _REGION -> "region"
  if(p.targets&&p.targets.length){g.morphAttributes.position=p.targets.map(t=>t.POSITION!==undefined?attr(t.POSITION,true):new TH.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3));g.morphTargetsRelative=true}
  if(p.indices!==undefined){const a=accessor(p.indices);g.setIndex(new TH.BufferAttribute(a.ct===5125?new Uint32Array(a.arr):new Uint16Array(a.arr),1))}
  if(!g.attributes.normal)g.computeVertexNormals();
  return{g,mat:p.material!==undefined?mats[p.material]:defMat,color:A.COLOR_0!==undefined}}));
 const skinned=[];
 (json.nodes||[]).forEach((n,i)=>{const o=nodes[i];
  for(const c of n.children||[])o.add(nodes[c]);
  if(n.mesh!==undefined){for(const pr of meshGeo[n.mesh]){if(!pr)continue;let mat=pr.mat;if(pr.color&&!mat.vertexColors){mat=mat.clone();mat.vertexColors=true}
   const mesh=n.skin!==undefined?new TH.SkinnedMesh(pr.g,mat):new TH.Mesh(pr.g,mat);mesh.castShadow=mesh.receiveShadow=true;o.add(mesh);if(n.skin!==undefined)skinned.push([mesh,n.skin])}}});
 const sceneIdx=json.scene??0,root=new TH.Group();root.name="gltf";
 const sc=(json.scenes||[])[sceneIdx];if(sc)for(const k of sc.nodes)root.add(nodes[k]);else nodes.forEach(o=>{if(!o.parent)root.add(o)});
 root.updateMatrixWorld(true);
 for(const [mesh,si] of skinned){const s=json.skins[si],bones=s.joints.map(j=>nodes[j]);
  let inv;if(s.inverseBindMatrices!==undefined){const a=accessor(s.inverseBindMatrices).arr;inv=bones.map((b,k)=>new TH.Matrix4().fromArray(a,k*16))}
  else inv=bones.map(()=>new TH.Matrix4());
  mesh.bind(new TH.Skeleton(bones,inv),new TH.Matrix4())}// glTF: joints alone place skinned vertices
 // animations
 const animations=(json.animations||[]).map((an,ai)=>{const tracks=[];
  for(const ch of an.channels){const t=ch.target;if(t.node===undefined)continue;const smp=an.samplers[ch.sampler],inp=accessor(smp.input).arr,outA=accessor(smp.output);
   let out=outA.arr;if(outA.ct!==5126){const d=outA.norm?NORM[outA.ct]:1;out=Float32Array.from(out,v=>v/d)}
   const n=t.path==="rotation"?4:3,interp=smp.interpolation||"LINEAR";
   if(interp==="CUBICSPLINE"){const k=inp.length,v=new Float32Array(k*n);for(let i=0;i<k;i++)for(let c=0;c<n;c++)v[i*n+c]=out[(i*3+1)*n+c];out=v}
   const name=nodes[t.node].name,mode=interp==="STEP"?TH.InterpolateDiscrete:TH.InterpolateLinear;
   if(t.path==="translation")tracks.push(new TH.VectorKeyframeTrack(name+".position",Array.from(inp),Array.from(out),mode));
   else if(t.path==="rotation")tracks.push(new TH.QuaternionKeyframeTrack(name+".quaternion",Array.from(inp),Array.from(out),mode));
   else if(t.path==="scale")tracks.push(new TH.VectorKeyframeTrack(name+".scale",Array.from(inp),Array.from(out),mode))}
  return new TH.AnimationClip(an.name||"clip_"+ai,-1,tracks)});
 return{scene:root,animations,json};
}

// ---------- export (original asset authoring: procedural models -> GLB) ----------
function exportGLB(root,clips=[],opt={}){
 root.updateMatrixWorld(true);
 const json={asset:{version:"2.0",generator:"Grudge Bowl gltf.js"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]};
 const chunks=[];let len=0;
 const pushView=(u8,target)=>{const pad=(4-len%4)%4;if(pad){chunks.push(new Uint8Array(pad));len+=pad}const bv={buffer:0,byteOffset:len,byteLength:u8.byteLength};if(target)bv.target=target;json.bufferViews.push(bv);chunks.push(u8);len+=u8.byteLength;return json.bufferViews.length-1};
 const acc=(arr,type,ct,target,minmax,norm)=>{const u8=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength),bv=pushView(u8.slice(),target),n=NC[type];
  const a={bufferView:bv,componentType:ct,count:arr.length/n,type};if(norm)a.normalized=true;
  if(minmax){const mn=Array(n).fill(Infinity),mx=Array(n).fill(-Infinity);for(let i=0;i<arr.length;i++){const c=i%n;mn[c]=Math.min(mn[c],arr[i]);mx[c]=Math.max(mx[c],arr[i])}a.min=mn;a.max=mx}
  json.accessors.push(a);return json.accessors.length-1};
 const idx=new Map(),matIdx=new Map();
 const nodeOf=o=>{const n={name:o.name||undefined};
  if(!o.position.equals(new TH.Vector3()))n.translation=o.position.toArray();
  if(o.quaternion.w!==1)n.rotation=o.quaternion.toArray();
  if(!o.scale.equals(new TH.Vector3(1,1,1)))n.scale=o.scale.toArray();
  json.nodes.push(n);const i=json.nodes.length-1;idx.set(o,i);return n};
 const material=m=>{if(matIdx.has(m))return matIdx.get(m);const c=m.color||new TH.Color(1,1,1);
  const out={name:m.name||undefined,pbrMetallicRoughness:{baseColorFactor:[c.r,c.g,c.b,m.opacity??1],metallicFactor:m.metalness??0,roughnessFactor:m.roughness??1}};
  if(m.map&&m.map.image&&opt.textures!==false){const img=m.map.image,cv=document.createElement("canvas");cv.width=img.width;cv.height=img.height;cv.getContext("2d").drawImage(img,0,0);
   const b64=cv.toDataURL("image/png").split(",")[1],bv=pushView(new Uint8Array(b64ToBuf(b64)));json.images=json.images||[];json.textures=json.textures||[];json.samplers=json.samplers||[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}];
   json.images.push({bufferView:bv,mimeType:"image/png"});json.textures.push({source:json.images.length-1,sampler:0});out.pbrMetallicRoughness.baseColorTexture={index:json.textures.length-1}}
  if(m.emissive&&(m.emissive.r||m.emissive.g||m.emissive.b))out.emissiveFactor=m.emissive.toArray();
  if(m.side===TH.DoubleSide)out.doubleSided=true;
  json.materials.push(out);matIdx.set(m,json.materials.length-1);return json.materials.length-1};
 const walk=(o,parentNode)=>{const n=nodeOf(o);if(parentNode)(parentNode.children=parentNode.children||[]).push(idx.get(o));else json.scenes[0].nodes.push(idx.get(o));
  for(const c of o.children)walk(c,n)};
 walk(root,null);
 // meshes after the hierarchy, so skins can reference joint nodes
 const skins=[];
 root.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,n=json.nodes[idx.get(o)],A=g.attributes,attrs={};
  attrs.POSITION=acc(Float32Array.from(A.position.array),"VEC3",5126,34962,true);
  if(A.normal)attrs.NORMAL=acc(Float32Array.from(A.normal.array),"VEC3",5126,34962);
  if(A.uv)attrs.TEXCOORD_0=acc(Float32Array.from(A.uv.array),"VEC2",5126,34962);
  if(A.color)attrs.COLOR_0=acc(Float32Array.from(A.color.array),"VEC3",5126,34962);
  if(o.isSkinnedMesh&&A.skinIndex){attrs.JOINTS_0=acc(Uint16Array.from(A.skinIndex.array),"VEC4",5123,34962);attrs.WEIGHTS_0=acc(Float32Array.from(A.skinWeight.array),"VEC4",5126,34962)}
  const prim={attributes:attrs,material:material(Array.isArray(o.material)?o.material[0]:o.material)};
  if(g.index)prim.indices=acc(Uint32Array.from(g.index.array),"SCALAR",5125,34963);
  json.meshes.push({primitives:[prim]});n.mesh=json.meshes.length-1;
  if(o.isSkinnedMesh){const sk=o.skeleton,ib=new Float32Array(sk.bones.length*16);sk.boneInverses.forEach((m,k)=>ib.set(m.elements,k*16));
   json.skins=json.skins||[];json.skins.push({joints:sk.bones.map(b=>idx.get(b)),inverseBindMatrices:acc(ib,"MAT4",5126)});n.skin=json.skins.length-1}});
 // animations
 if(clips.length){json.animations=[];const byName=new Map();root.traverse(o=>byName.set(o.name,o));
  for(const c of clips){const an={name:c.name,channels:[],samplers:[]};
   for(const t of c.tracks){const dot=t.name.lastIndexOf("."),node=byName.get(t.name.slice(0,dot)),prop=t.name.slice(dot+1);if(!node||!idx.has(node))continue;
    const path=prop==="quaternion"?"rotation":prop==="position"?"translation":prop==="scale"?"scale":null;if(!path)continue;
    const inp=acc(Float32Array.from(t.times),"SCALAR",5126,undefined,true),out=acc(Float32Array.from(t.values),path==="rotation"?"VEC4":"VEC3",5126);
    an.samplers.push({input:inp,output:out,interpolation:"LINEAR"});an.channels.push({sampler:an.samplers.length-1,target:{node:idx.get(node),path}})}
   json.animations.push(an)}}
 if(!json.materials.length)delete json.materials;
 const binLen=len+((4-len%4)%4);json.buffers[0].byteLength=binLen;
 const bin=new Uint8Array(binLen);let o=0;for(const c of chunks){bin.set(c,o);o+=c.byteLength}
 let js=new TextEncoder().encode(JSON.stringify(json));const jpad=(4-js.length%4)%4;if(jpad){const t=new Uint8Array(js.length+jpad);t.set(js);t.fill(32,js.length);js=t}
 const total=12+8+js.length+8+binLen,out=new ArrayBuffer(total),dv=new DataView(out),u=new Uint8Array(out);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);
 dv.setUint32(12,js.length,true);dv.setUint32(16,0x4E4F534A,true);u.set(js,20);
 dv.setUint32(20+js.length,binLen,true);dv.setUint32(24+js.length,0x004E4942,true);u.set(bin,28+js.length);
 return out;
}

// ---------- clone with skeleton re-linking ----------
function clone(src){
 const map=new Map(),dst=src.clone(true);
 const pair=(a,b)=>{map.set(a,b);for(let i=0;i<a.children.length;i++)pair(a.children[i],b.children[i])};pair(src,dst);
 src.traverse(a=>{if(!a.isSkinnedMesh)return;const b=map.get(a),sk=a.skeleton;b.bind(new TH.Skeleton(sk.bones.map(x=>map.get(x)),sk.boneInverses.map(m=>m.clone())),a.bindMatrix.clone())});
 return dst;
}

// ---------- asset manager ----------
// The manifest lists every external asset. Each entry has a fallback so a missing or broken file never breaks the game.
// Sources, in order: a user upload saved in this browser (IndexedDB) -> embedded data (GB.assetData, works offline
// from file://) -> the url (works when served over http) -> the procedural fallback.
const MANIFEST={
 athlete:{url:"assets/gb-athlete.glb",kind:"character",use:"Sideline reserve players (skinned, animated idle)",license:"Original, generated by Grudge Bowl's own exporter",fallback:"procedural"},
 mascotHome:{url:null,kind:"character",use:"Showdown mascot, left corner (optional user upload)",license:"User-provided",fallback:"procedural mascot"},
 mascotAway:{url:null,kind:"character",use:"Showdown mascot, right corner (optional user upload)",license:"User-provided",fallback:"procedural mascot"}
};
const DB="gb-assets",ST="files";
function idb(){return new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error("no IndexedDB"));const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(ST);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function idbGet(k){try{const db=await idb();return await new Promise(res=>{const q=db.transaction(ST).objectStore(ST).get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}catch(e){return null}}
async function idbPut(k,v){const db=await idb();return new Promise((res,rej)=>{const t=db.transaction(ST,"readwrite");v===null?t.objectStore(ST).delete(k):t.objectStore(ST).put(v,k);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
const loaded=new Map(),status={},listeners=[];
async function source(id){
 const u=await idbGet(id);if(u&&u.data){status[id]={src:"upload",name:u.name};return u.data}
 const m=MANIFEST[id],emb=GB.assetData&&m&&m.url&&GB.assetData[m.url.split("/").pop()];if(emb){status[id]={src:"embedded",name:m.url};return b64ToBuf(emb)}
 if(m&&m.url&&location.protocol!=="file:"){try{const r=await fetch(m.url);if(r.ok){status[id]={src:"url",name:m.url};return await r.arrayBuffer()}}catch(e){}}
 status[id]={src:"fallback",name:m?m.fallback:"procedural"};return null}
function get(id){
 if(!loaded.has(id))loaded.set(id,(async()=>{try{const d=await source(id);if(!d)return null;const t0=performance.now(),r=await parse(d);status[id].ms=+(performance.now()-t0).toFixed(1);status[id].clips=r.animations.map(a=>a.name);return r}
  catch(e){console.warn("Asset "+id+" failed, using the fallback:",e.message);status[id]={src:"fallback",error:e.message,name:MANIFEST[id]&&MANIFEST[id].fallback};return null}})());
 return loaded.get(id)}
async function upload(id,file){const data=await file.arrayBuffer();await parse(data);// validate before saving
 await idbPut(id,{name:file.name,data});loaded.delete(id);listeners.forEach(f=>f(id));return true}
async function clear(id){await idbPut(id,null);loaded.delete(id);listeners.forEach(f=>f(id))}
// scale/center a loaded character so its feet sit on y=0 and it stands `height` tall
function fit(obj,height){const b=new TH.Box3().setFromObject(obj),s=height/Math.max(.001,b.max.y-b.min.y);obj.scale.multiplyScalar(s);obj.updateMatrixWorld(true);const b2=new TH.Box3().setFromObject(obj);obj.position.y-=b2.min.y;obj.position.x-=(b2.min.x+b2.max.x)/2;obj.position.z-=(b2.min.z+b2.max.z)/2;return obj}

GB.gltf={parse,exportGLB,clone,b64ToBuf,bufToB64};
GB.assets={MANIFEST,get,upload,clear,status,fit,on:f=>listeners.push(f)};
})();
