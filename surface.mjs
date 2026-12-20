import {PNG} from 'pngjs';

// Design the inlays in the original UV islands. Coordinates below are thousandths of the atlas.
const gold=0xe3b765, highlight=0xffe0a0, bronze=0x906031, ink=0x251922, blue=0x344453,
      ruby=0x991424, red=0xbe1825, steel=0x9ca9b4, white=0xfcfcfc;
function sun(x,y){
 const r=Math.sqrt(x*x+y*y), angle=Math.atan2(y,x);
 const spoke=Math.abs(Math.sin(4*angle));
 if(r>1)return bronze;
 if(r>.93)return gold;
 if(r>.9)return highlight;
 if(r>.84)return bronze;
 if(r>.8)return ink;
 if(r>.73)return Math.cos(angle*16)>.85?gold:blue;
 if(r<.14)return 0x72e3e8;
 if(r<.18)return ink;
 if(r<.23)return gold;
 if(r<.27)return bronze;
 if(r<.75-spoke*.55)return Math.sin(angle*8)>0?gold:highlight;
 return r<.805-spoke*.55?ink:blue;
}
function banner(x,y){
 const a=Math.abs(x);
 if(a>.95)return bronze;
 if(a>.80||y<.04||y>.96)return gold;
 if(a>.76||y<.06||y>.94)return ink;
 if(a>.71||y<.08||y>.92)return red;
 if(a>.68)return gold;
 if(y>.20&&y<.39)return sun(x/.59,(y-.295)/.095);
 if(a+Math.abs(y-.44)*1.55<.53&&y>.42&&Math.abs(a-(.445-(y-.42)*1.55))<.04)return gold;
 if(a+Math.abs(y-.55)*.93<.22&&y>.38)return a<.04?highlight:gold;
 if(y>.76&&Math.abs(y-.86+a*.14)<.011)return gold;
 return a<.25?red:ruby;
}
function pigment(slot,u,v){
 if(slot===6&&u<605&&v>600&&v<756){
  const x=Math.abs(u-480-(v-615)*.06),y=v-614;
  const rim=Math.min(y-.56*x,105-y+.25*x,65-x-.45*(y-60));
  if(rim<1)return bronze;
  if(rim<9)return gold;
  if(rim<12)return ink;
  if(rim<15)return highlight;
  if(x<4||Math.abs(y-49-x*.55)<3)return gold;
  if(x+Math.abs(y-32)<12)return bronze;
  return y>49+x*.55?steel:blue;
 }
 if(slot===4)return banner((u-473.65)/31,(v-517)/260);
 if(slot===1&&u>934&&v>205&&v<370)return banner((u-966)/27,(v-211)/155);
 if(slot===0){
  if(u>498&&u<650&&v>102&&v<181)return sun((u-574.5)/72,(v-141.5)/36);
  if(u>742&&u<949&&v>146&&v<258)return sun((u-846)/87,(v-200)/44);
  if(u>411&&u<788&&v>451&&v<586){
   const d=Math.min(v-466,576-1.08*(u-590)**2/1000-v);
   if(d<3)return 0xc39960;
   if(d<5)return 0x81552e;
   if(d<6.5)return 0xffefc2;
   if(d<8)return 0x655950;
   if(d>11&&d<12.4)return 0xac8951;
   if(Math.abs(Math.abs(u-600)-Math.abs(v-518)*1.85-36)<4)return 0xb79768;
  }
  if(v>941&&v<997&&u<765){
   if(v>984||v<950)return 0xc59758;
   return Math.sin(v*.54)>.6?0x938080:white;
  }
 }
 if(slot===10){
  if(v>427)return bronze;
  if(u>522)return blue;
  const x=Math.abs(u-260),y=v-180;
  const d=Math.min(v-8-x*.41,418-v-x*.50,244-x-Math.max(0,y)*.52);
  if(d<8)return bronze;
  if(d<12)return highlight;
  if(d<28)return gold;
  if(d<33)return ink;
  if(d<41)return steel;
  if(d<45)return bronze;
  if(d<50)return gold;
  if(x*x+y*y<118*118)return sun(x/118,y/118);
  if(x<10||Math.abs(x-Math.abs(y)*.9)<7)return bronze;
  return blue;
 }
 if(slot===9&&v>589&&v<625&&u>630){
  if(v<594||v>619)return 0xdaa865;
  if(v<596||v>617)return 0x664524;
  return Math.sin(u*.212)>.92?0x95734c:white;
 }
 if(slot===5&&v>130&&v<210&&u<283){
  if(v>198||Math.abs(u-144)>128)return 0xffcb75;
  if(v>195)return 0x926a49;
 }
 return white;
}
const maps=new Map();
export function surface(slot){
 if(maps.has(slot))return maps.get(slot);
 const n=slot===2?512:slot===4?2048:1024;
 const png=new PNG({width:n,height:n});
 let seed=211;
 const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296-.5};
 const field=new Float32Array(n*n);
 for(const scale of [2,4,8,16,32,64]){
  const s=n/scale+1,grid=Float32Array.from({length:s*s},random);
  for(let i=0;i<n*n;i++){
   const x=i%n/scale,y=(i/n|0)/scale,k=(y|0)*s+(x|0),a=x%1,b=y%1;
   field[i]+=(1-b)*((1-a)*grid[k]+a*grid[k+1])+b*((1-a)*grid[k+s]+a*grid[k+s+1]);
  }
 }
 for(let i=0;i<n*n;i++){
  const x=i%n,y=i/n|0,c=pigment(slot,(x+.5)*1000/n,(y+.5)*1000/n);
  const grain=slot===1||slot===4?Math.sin(x*2)*.08+Math.cos(y*2)*.045:0;
  const gain=.90+field[i]*.108+random()*.185+grain;
  for(let j=0;j<3;j++)png.data[4*i+j]=Math.min(255,Math.max(0,((c>>(16-j*8))&255)*gain));
  png.data[4*i+3]=255;
 }
 const out=PNG.sync.write(png,{colorType:2});
 maps.set(slot,out);return out;
}
