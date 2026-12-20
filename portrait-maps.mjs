import fs from 'node:fs';
import path from 'node:path';

const folder=new URL('./assets/source/portrait-textures/',import.meta.url);
export const hasPortraitMaps=fs.existsSync(folder);

// HD materials identify maps by layer. Mesh names alone cannot distinguish
// the two Gregory materials, and several geosets share the same atlases.
export function portraitMaterial(model,geo,name,embed){
 const layers=model.Materials[geo.MaterialID].Layers;
 function map(layer,suffix,converted){
  const image=model.Textures[layers[layer].TextureID].Image;
  const stem=path.win32.basename(image).replace(/\.[^.]+$/,'');
  if(!stem.endsWith(suffix))throw Error('Unexpected MDX map: '+image);
  const filename=stem.slice(0,-suffix.length)+converted+'.png';
  return {index:embed(filename,()=>fs.readFileSync(new URL(filename,folder)))};
 }
 const baseColorTexture=map(0,'_Diffuse','_BaseColor');
 const normalTexture=map(1,'_Normal','_Normal_GL');
 const orm=map(2,'_ORM','_ORM');
 const material={name,doubleSided:true,
  pbrMetallicRoughness:{baseColorTexture,metallicRoughnessTexture:orm},
  normalTexture,occlusionTexture:orm};
 if(layers[0].FilterMode===1){
  material.alphaMode='MASK';
  material.alphaCutoff=.5;
 }
 const glow=model.Textures[layers[3].TextureID].Image;
 if(!/Black32\.blp$/i.test(glow)){
  material.emissiveTexture=map(3,'_Emissive','_Emissive');
  material.emissiveFactor=[1,1,1];
 }
 return material;
}

export function copyPortraitBackground(){
 // Use the backdrop in screen space so its enormous plane can't obscure
 // the bust while orbiting or change the framing in external GLB viewers.
 fs.copyFileSync(new URL('Portrait_BG_BaseColor.png',folder),'static/Portrait_BG.png');
}
