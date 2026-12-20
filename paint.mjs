import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { components } from './parts.mjs';
import fs from 'node:fs';

const gold=0xe8b363, brass=0xb78242, steel=0x6b839a, plate=0x37485f, silver=0xb4c5d2,
      leather=0x562d27, dark=0x241e27, cloth=0xa31522, scarf=0xe62c2c, skin=0xb37159;
const colors=[
 [skin,gold,gold,plate,leather,dark,gold,steel,steel,brass,brass,brass,brass,cloth,gold,gold,0xede1c4,0xede1c4,0x623234],
 [cloth,cloth,scarf,scarf], [leather,0xf2d9ac,gold,gold],
 [steel,steel,steel,gold,gold,brass,brass,gold,gold,dark,dark,dark],
 [cloth], [plate], [gold,gold,brass,brass,brass,brass,gold,gold,steel,steel],
 [gold], [0x392425], [gold,silver,brass,plate,gold,gold,brass,gold,gold,gold,gold,gold,gold,gold,gold,leather,leather],
 [plate,leather,gold], [0x62f9ff,0x62f9ff]
];
export const labels=['Mantle','Cape','Tome','Armor','Tabard','Helm','Greaves and trim','Crest','Beard','Hammer','Shield','Eyes'];
export const remap=[0,1,8,-1,5,6,7,11];
const portraitColors={0:[skin,steel,gold,gold,plate,steel,steel,brass,brass,brass,brass,cloth,0xede1c4,0xede1c4,0x623234],1:[cloth,scarf,scarf]};
function pigment(slot,part,portrait,x,y,z,u,v){
 let c=((portrait&&portraitColors[slot])||colors[slot])[part]??steel;
 if(slot===4||slot===10&&part===0||slot===1&&c===scarf)c=0xffffff;
 if(slot===0){
   if((portrait?[9,10]:[11,12,6]).includes(part))c=0xffffff;
   if(part===(portrait?4:3))c=0x941426;
 }
 if(slot===6&&part<2&&!portrait)c=0xffffff;
 if(slot===3){
   if(part===0 && Math.abs(y)>32)c=plate;
   if(part===1||part===2){
     if(z<7||z>35)c=plate;
     if((z>32&&z<35)||(z>9&&z<11))c=brass;
   }
 }
 if(slot===0 && part===0 && z<(portrait?98:100))c=0x87503c;
 if(slot===0 && (portrait?[2,3]:[1,2]).includes(part)){
   c=brass;
   if(u>.41&&v>.45&&v<.59){
     const edge=.579-1.10*(u-.59)**2;
     c=(v<.479||v>edge-.012||u<.448||u>.75)?gold:silver;
   }
 }
 return c;
}

// Bake short-range ambient occlusion in bind space for the custom vertex paint.
export function bake(gs,portrait){
 const file=portrait?'portrait.ao':'body.ao';
 const geo=new T.BufferGeometry(), pos=[],idx=[];
 for(const g of gs){
   const offset=pos.length/3;
   for(const i of g.Faces)idx.push(i+offset);
   pos.push(...g.Vertices);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);
 if(fs.existsSync(file)&&fs.statSync(file).size===pos.length/3)return fs.readFileSync(file);
 const tree=new MeshBVH(geo), ao=Buffer.alloc(pos.length/3);
 const ray=new T.Ray(),n=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,0,1);
 const rays=Array.from({length:48},(_,i)=>{
   const r=Math.sqrt((i+.5)/48),a=i*2.39996323;
   return new T.Vector3(Math.cos(a)*r, Math.sin(a)*r, Math.sqrt(1-r*r));
 });
 let k=0;
 for(const g of gs)for(let i=0;i<g.Vertices.length;i+=3){
   n.fromArray(g.Normals,i).normalize();q.setFromUnitVectors(up,n);
   ray.origin.fromArray(g.Vertices,i).addScaledVector(n,.065);
   let occlusion=0;
   for(const dir of rays){
     ray.direction.copy(dir).applyQuaternion(q);
     const hit=tree.raycastFirst(ray,T.DoubleSide,.03,10);
     if(hit)occlusion+=1-hit.distance/10;
   }
   ao[k++]=Math.round(255*(1-.85*occlusion/rays.length));
 }
 fs.writeFileSync(file,ao);return ao;
}
export function paint(g,slot,portrait,ao){
 const rgb=new Float32Array(g.Vertices.length);
 components(g).forEach((indices,part)=>{
  for(const i of indices){
   const c=pigment(slot,part,portrait,...g.Vertices.subarray(i*3,i*3+3),...g.TVertices[0].subarray(i*2,i*2+2));
   const color=new T.Color(c).multiplyScalar(ao[i]/255);
   color.toArray(rgb,3*i);
  }
 });
 const fabric=[1,2,4,8,11].includes(slot), mixed=slot===0;
 return {rgb,material:{name:labels[slot],doubleSided:true,
   pbrMetallicRoughness:{metallicFactor:fabric?.04:mixed?.38:.68,roughnessFactor:fabric?.77:mixed?.47:.34},
   ...(slot===11?{emissiveFactor:[.08,.86,1]}:{})}};
}
