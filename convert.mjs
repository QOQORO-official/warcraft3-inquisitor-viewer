import fs from 'node:fs';
import {parseMDX} from 'war3-model';
import {bake,paint,labels,remap} from './paint.mjs';
import {validateBytes} from 'gltf-validator';
import {surface} from './surface.mjs';
import {hasPortraitMaps,portraitMaterial,copyPortraitBackground} from './portrait-maps.mjs';

fs.mkdirSync('static',{recursive:true});
const orient=([x,y,z])=>[y,z,x];
const unit=a=>{const length=Math.hypot(...a);return a.map(x=>x/length)};
const range=(v,n,fn)=>Array.from({length:n},(_,i)=>fn(...v.filter((_,j)=>j%n===i)));

async function convert(portrait){
 const name=portrait?'Inquisitor_portrait':'Inquisitor';
 const m=parseMDX(Uint8Array.from(fs.readFileSync('assets/source/'+name+'.mdx')).buffer);
 const d={asset:{version:'2.0',generator:'Inquisitor MDX converter',extras:{author:'ZoomMan'}},
  scene:0,scenes:[{name,nodes:[]}],nodes:[],meshes:[],skins:[],materials:[],animations:[],buffers:[],bufferViews:[],accessors:[]};
 let size=0;
 const data=[];
 function accessor(array,type,limits=false){
  const n={VEC3:3,VEC4:4,SCALAR:1,MAT4:16,VEC2:2}[type];
  const a=array instanceof Uint16Array?array:new Float32Array(array);
  if(!a.every(Number.isFinite))throw Error('Invalid data in '+type);
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:size,byteLength:a.byteLength})-1;
  const pad=(-a.byteLength)&3;
  data.push(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.alloc(pad));size+=a.byteLength+pad;
  return d.accessors.push({bufferView,componentType:a instanceof Uint16Array?5123:5126,count:a.length/n,type,
   ...(limits?{min:range(a,n,Math.min),max:range(a,n,Math.max)}:{})})-1;
 }
 // The MDX joint transforms rotate around absolute pivots. Store local offsets and inverse bind translations.
 const pivots=m.Bones.map(b=>orient(b.PivotPoint));
 const roots=d.scenes[0].nodes;
 for(const [i,b] of m.Bones.entries()){
  if(b.ObjectId!==i)throw Error('Unexpected joint order');
  const parent=pivots[b.Parent]||[0,0,0];
  d.nodes.push({name:b.Name,translation:pivots[i].map((x,j)=>x-parent[j])});
 }
 for(const [i,b] of m.Bones.entries()){
  if(b.Parent===null)roots.push(i);
  else (d.nodes[b.Parent].children??=[]).push(i);
 }
 const skeleton=d.nodes.push({name:'Armature',children:roots.splice(0)})-1;
 roots.push(skeleton);
 d.skins.push({skeleton,joints:m.Bones.map(b=>b.ObjectId),inverseBindMatrices:accessor(pivots.flatMap(([x,y,z])=>
  [1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1]),'MAT4')});
 const mapped=portrait && hasPortraitMaps;
 const ao=mapped?null:bake(m.Geosets.filter(g=>g.Name!=='Portrait_Background'),portrait);
 d.images=[];d.textures=[];
 const textureIds=new Map();
 function embed(key,load){
  if(textureIds.has(key))return textureIds.get(key);
  const png=load(),pad=(-png.length)&3;
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:size,byteLength:png.length})-1;
  data.push(png,Buffer.alloc(pad));size+=png.length+pad;
  const source=d.images.push({bufferView,mimeType:'image/png',...(typeof key==='string'?{name:key}:{})})-1;
  const index=d.textures.push({source})-1;
  textureIds.set(key,index);
  return index;
 }
 let offset=0;
 for(const [id,g] of m.Geosets.entries()){
  if(g.Name==='Portrait_Background')continue;
  const slot=portrait?remap[id]:id;
  let material,rgb;
  if(mapped){
   material=portraitMaterial(m,g,labels[slot],embed);
  }else{
   ({rgb,material}=paint(g,slot,portrait,ao.subarray(offset)));
   offset+=g.Vertices.length/3;
   if(slot!==11){
    const mapId=[2,3,7,8].includes(slot)?2:slot;
    material.pbrMetallicRoughness.baseColorTexture={index:embed(mapId,()=>surface(mapId))};
   }
  }
  const pos=[],norm=[],joints=[],weights=[],tangents=[];
  for(let i=0;i<g.Vertices.length/3;i++){
   pos.push(...orient(g.Vertices.subarray(i*3,i*3+3)));
   const n=unit(orient(g.Normals.subarray(i*3,i*3+3)));
   norm.push(...n);
   if(mapped){
    // The cyclic basis change has determinant +1. Preserve the tangent
    // handedness of mirrored islands for the supplied OpenGL normals.
    const t=orient(g.Tangents.subarray(i*4,i*4+3));
    const dot=t.reduce((sum,v,k)=>sum+v*n[k],0);
    tangents.push(...unit(t.map((v,k)=>v-dot*n[k])),g.Tangents[i*4+3]);
   }
   const w=Array.from(g.SkinWeights.subarray(i*8+4,i*8+8)),sum=w.reduce((a,b)=>a+b);
   joints.push(...w.map((v,k)=>v?g.SkinWeights[i*8+k]:0));weights.push(...w.map(x=>x/sum));
  }
  const attributes={POSITION:accessor(pos,'VEC3',true),NORMAL:accessor(norm,'VEC3'),TEXCOORD_0:accessor(g.TVertices[0],'VEC2'),
   ...(mapped?{TANGENT:accessor(tangents,'VEC4')}:{COLOR_0:accessor(rgb,'VEC3')}),
   JOINTS_0:accessor(new Uint16Array(joints),'VEC4'),WEIGHTS_0:accessor(weights,'VEC4')};
  const mesh=d.meshes.push({name:labels[slot],primitives:[{attributes,indices:accessor(g.Faces,'SCALAR'),material:d.materials.push(material)-1}]})-1;
  roots.push(d.nodes.push({name:labels[slot],mesh,skin:0})-1);
 }
 const clips=new Map();
 for(const seq of m.Sequences){
  const [start,end]=seq.Interval,key=start+'-'+end;
  if(!clips.has(key)){
   const channels=[],samplers=[],times=new Map();
   for(const [node,bone] of m.Bones.entries())for(const path of ['translation','rotation']){
    const rotation=path==='rotation',track=rotation?bone.Rotation:bone.Translation;
    const keys=track?.Keys.filter(k=>k.Frame>=start&&k.Frame<=end);
    if(!keys?.length)continue;
    if(track.LineType!==1)throw Error('Unexpected interpolation');
    const t=keys.map(k=>(k.Frame-start)/1000);
    if(!times.has(t.join()))times.set(t.join(),accessor(t,'SCALAR',true));
    const values=keys.flatMap(({Vector:v})=>rotation?unit([...orient(v),v[3]]):orient(v).map((x,i)=>x+d.nodes[node].translation[i]));
    const sampler=samplers.push({input:times.get(t.join()),output:accessor(values,rotation?'VEC4':'VEC3')})-1;
    channels.push({sampler,target:{node,path}});
   }
   const opacity=m.Materials[0].Layers[0].Alpha?.Keys?.filter(k=>k.Frame>=start&&k.Frame<=end).map(k=>[(k.Frame-start)/1000,k.Vector[0]]);
   clips.set(key,{channels,samplers,extras:{opacity}});
  }
  d.animations.push({name:seq.Name,...clips.get(key)});
 }
 d.buffers.push({byteLength:size});
 const json=Buffer.from(JSON.stringify(d)),pad=Buffer.alloc((-json.length)&3,32);
 const header=Buffer.alloc(20),binary=Buffer.alloc(8);
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(size+json.length+pad.length+28,8);
 header.writeUInt32LE(json.length+pad.length,12);header.write('JSON',16);
 binary.writeUInt32LE(size);binary.write('BIN',4);
 const out=Buffer.concat([header,json,pad,binary,...data]);
 const report=await validateBytes(new Uint8Array(out));
 console.log(name,report.issues.numErrors,'errors',report.issues.numWarnings,'warnings',report.issues.messages.filter(m=>m.severity<2).slice(0,3));
 if(report.issues.numErrors)throw Error('GLB validation failed');
 if(mapped)copyPortraitBackground();
 fs.writeFileSync('static/'+name+'.glb',out);
}
if(!process.argv.includes('--portrait'))await convert(false);
await convert(true);

// Publish byte-for-byte copies of optional Blender exports separately.
// The MDX build must never write back into the artist's working folder.
