import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $=selector=>document.querySelector(selector);
const status=$('#status'),clip=$('#clip'),slider=$('input'),time=$('output');
const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=.80;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
$('#stage').append(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.3,2000);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.enableDamping=true;
orbit.dampingFactor=.12;
orbit.autoRotateSpeed=1;
orbit.maxDistance=800;
const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
scene.environment=pmrem.fromScene(room,.04).texture;
scene.environmentIntensity=.57;
room.dispose();pmrem.dispose();
function light(color,intensity,x,y,z){
 const l=new T.DirectionalLight(color,intensity);
 l.position.set(x,y,z);l.target.position.y=55;scene.add(l,l.target);return l;
}
const key=light(0xffe6c3,2.05,105,210,110);
key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-115,right:115,bottom:-115,top:115,near:1,far:410});
key.shadow.normalBias=.22;
key.shadow.bias=-.0001;
key.shadow.radius=3;
light(0x8bc6ff,.83,-150,110,90);
light(0xffda9a,3.5,-70,160,-120);
scene.add(new T.HemisphereLight(0xfff3e1,0x9ba6b4,.35));

const ground=new T.Group();scene.add(ground);
const floor=new T.Mesh(new T.PlaneGeometry(500,500),new T.ShadowMaterial({opacity:.47}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;ground.add(floor);
const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(256,256,5,256,256,256);
fade.addColorStop(0,'#030a13da');fade.addColorStop(.45,'#050c15a3');fade.addColorStop(1,'#070d1600');
ctx.fillStyle=fade;ctx.fillRect(0,0,512,512);
ctx.strokeStyle='#ecd19a65';ctx.lineWidth=.8;
for(const radius of [158,164]){
 ctx.beginPath();ctx.arc(256,256,radius,0,Math.PI*2);ctx.stroke();
}
for(let i=0;i<64;i++){
 const a=i*Math.PI/32,l=i%8===0?173:166;
 ctx.beginPath();ctx.moveTo(256+164*Math.cos(a),256+164*Math.sin(a));
 ctx.lineTo(256+l*Math.cos(a),256+l*Math.sin(a));ctx.stroke();
}
const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
const base=new T.Mesh(new T.PlaneGeometry(184,184),mat);
base.rotation.x=-Math.PI/2;base.position.y=-.15;ground.add(base);
const loader=new GLTFLoader(),cache=new Map();
let model,action,mixer,meshes,portrait=false,paused=false,wire=false,serial=0,alphaKeys;
const framing={
 'Attack 1':[67,230,211],'Attack 2':[67,230,211],Base:[67,230,211],
 'Death 1':[49,225,200],'Stand Channel 1':[86,265,145],
 'Stand Victory 1':[86,265,145],'Spell 1':[86,266,184],Dissipate:[76,291,195]
};
let moved=false;
orbit.addEventListener('start',()=>{moved=true});
function focus(){
 moved=false;
 const [level,h,w]=framing[clip.value]||[54,174,141];
 const center=portrait?new T.Vector3(2,87,1):new T.Vector3(0,level,0);
 const height=(portrait?80:h)*Math.max(1,1+(800-innerHeight)/1500), width=portrait?79:w;
 const distance=Math.max(height,width/camera.aspect)/(2*Math.tan(camera.fov*Math.PI/360));
 orbit.target.copy(center);
 camera.position.copy(center).addScaledVector(new T.Vector3(portrait?.40:.24,.20,1).normalize(),distance);
 orbit.minDistance=portrait?12:32;orbit.update();
}
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 renderer.setSize(innerWidth,innerHeight);if(!moved)focus();
}
resize();window.addEventListener('resize',resize);
function selectClip(){
 mixer.stopAllAction();
 const i=clip.selectedIndex;
 action=mixer.clipAction(model.animations[i]).reset().play();
 alphaKeys=model.parser.json.animations[i].extras?.opacity;
 mixer.update(0);
 slider.max=action.getClip().duration;
 if(!moved)focus();
 timeline();
}
function timeline(){
 const t=action.time,duration=action.getClip().duration;
 slider.value=t;
 slider.style.setProperty('--pos',100*t/duration+'%');
 time.textContent=t.toFixed(2)+' / '+duration.toFixed(2)+'s';
 let opacity=1;
 if(alphaKeys?.length>2){
  const i=alphaKeys.findIndex(entry=>entry[0]>=t);
  if(i>0){
   const [a,u]=alphaKeys[i-1],[b,v]=alphaKeys[i];
   opacity=T.MathUtils.lerp(u,v,(t-a)/(b-a));
  }else if(i<0)opacity=alphaKeys.at(-1)[1];
 }
 for(const mesh of meshes){
   const mat=mesh.material;
   mesh.visible=opacity>.001;
   mesh.castShadow=!wire&&opacity>.5;
   if(mat.transparent!==(opacity<1)){mat.transparent=opacity<1;mat.needsUpdate=true;}
   mat.opacity=opacity;mat.wireframe=wire;
 }
}
const portraitSource=new URLSearchParams(location.search).get('portrait');
async function load(variant){
 const id=++serial,isPortrait=variant!=='body',isGarithos=variant==='garithos',isGarithosDaz=variant==='garithos-daz';
 const blender=isGarithos||isGarithosDaz||(isPortrait&&portraitSource==='blender');
 const path=isGarithosDaz?'/static/garithos-daz/Inquisitor_Garithos_Daz_portrait.glb':
  isGarithos?'/static/garithos/Inquisitor_Garithos_portrait.glb':
  blender?'/static/blender/Inquisitor_portrait.glb':
  isPortrait?'/static/Inquisitor_portrait.glb':'/static/Inquisitor.glb';
 status.hidden=false;
 try{
  if(!cache.has(path))cache.set(path,loader.loadAsync(path));
  const data=await cache.get(path);
  if(serial!==id)return;
  mixer?.stopAllAction();
  if(model)scene.remove(model.scene);
  portrait=isPortrait;model=data;
  // The Blender scene is in metres, the viewer is framed in MDX units.
  if(blender)model.scene.scale.setScalar(100);
  scene.add(model.scene);ground.visible=!portrait;
  $('#stage').classList.toggle('portrait-bg',portrait && model.parser.json.materials.some(m=>m.normalTexture));
  meshes=[];
  model.scene.traverse(obj=>{
    if(obj.isMesh){
     if(blender&&obj.material.transparent){
      // These MDX cutouts were exported with alpha blending. Opaque
      // animation frames must write depth or rear surfaces cover the face.
      obj.material.alphaTest=.5;
      obj.material.depthWrite=true;
     }
     meshes.push(obj);obj.frustumCulled=false;obj.receiveShadow=true;
    }
  });
  mixer=new T.AnimationMixer(model.scene);
  clip.replaceChildren(...model.animations.map(a=>new Option(a.name,a.name)));
  clip.value=portrait?'Portrait 1':'Stand 1';
  const titleText=isGarithosDaz?'Inquisitor Garithos (Daz)':isGarithos?'Inquisitor Garithos':'Inquisitor';
  $('h1').textContent=titleText;
  document.title=titleText+' · Warcraft III';
  $('#body').setAttribute('aria-pressed',variant==='body');
  $('#portrait').setAttribute('aria-pressed',variant==='portrait');
  $('#garithos').setAttribute('aria-pressed',isGarithos);
  $('#garithos-daz').setAttribute('aria-pressed',isGarithosDaz);
  $('.download').href=path;
  $('.download').title=isGarithosDaz?'Download Inquisitor Garithos (Daz) GLB':isGarithos?'Download Inquisitor Garithos GLB':blender?'Download Blender portrait GLB':'Download GLB';
  selectClip();focus();
  $('footer').hidden=false;status.hidden=true;
 }catch(error){
  cache.delete(path);status.textContent='Unable to open the model. Reload to retry.';console.error(error);
 }
}
function pause(value){
 paused=value;
 $('#symbol').setAttribute('d',paused?'M6 3l14 9L6 21Z':'M6 4h4v16H6zm8 0h4v16h-4z');
 $('#play').title=paused?'Play (Space)':'Pause (Space)';
 $('#play').setAttribute('aria-label',paused?'Play':'Pause');
}
function skip(step){
 clip.selectedIndex=(clip.selectedIndex+step+clip.length)%clip.length;selectClip();
}
$('#prev').onclick=()=>skip(-1);$('#next').onclick=()=>skip(1);
$('#play').onclick=()=>pause(!paused);
clip.onchange=selectClip;
slider.oninput=()=>{
 pause(true);action.time=Math.min(+slider.value,+slider.max-.000001);mixer.update(0);timeline();
};
$('#body').onclick=()=>load('body');
$('#portrait').onclick=()=>load('portrait');
$('#garithos').onclick=()=>load('garithos');
$('#garithos-daz').onclick=()=>load('garithos-daz');
$('#reset').onclick=focus;
$('#spin').onclick=e=>e.currentTarget.setAttribute('aria-pressed',orbit.autoRotate=!orbit.autoRotate);
$('#wire').onclick=e=>{e.currentTarget.setAttribute('aria-pressed',wire=!wire);if(action)timeline()};
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
addEventListener('keydown',e=>{
 if(['SELECT','INPUT'].includes(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();pause(!paused)}
 if(e.code==='KeyR')focus();
 if(e.code==='KeyF')$('#full').click();
});
load((portraitSource==='garithos-daz'||portraitSource==='daz')?'garithos-daz':portraitSource==='garithos'?'garithos':(portraitSource==='blender'||portraitSource==='mdx')?'portrait':'body');
let last=performance.now();
renderer.setAnimationLoop(now=>{
 const dt=Math.min(.1,(now-last)*.001);last=now;
 if(action&&!paused){mixer.update(dt*Number($('#speed').value));timeline()}
 orbit.update(dt);renderer.render(scene,camera);
});
