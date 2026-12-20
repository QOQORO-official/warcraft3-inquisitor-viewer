import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const baseURL=process.env.VIEWER_URL || 'http://127.0.0.1:5000';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1280,height:840}});
page.on('console',m=>console.log(m.type(),m.text().slice(0,200)));
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.goto(baseURL+'/');
await page.locator('footer').waitFor({timeout:12000});
await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0);
await page.click('#play');
await page.screenshot({path:'body.png'});
async function exercise(count,expected){
 const options=await page.locator('#clip option').allTextContents();
 assert.equal(options.length,count);
 for(const name of options){
  await page.selectOption('#clip',name);
  await page.locator('input').evaluate(el=>{el.value=el.max*.4;el.dispatchEvent(new Event('input'))});
  const value=await page.locator('output').textContent();
  console.log(name,value);assert.ok(parseFloat(value)>0);
  if(name==='Attack 1'||name==='Spell 1')await page.screenshot({path:name+'.png'});
 }
 const download=page.waitForEvent('download');
 await page.click('.download');
 const save=await download;
 assert.equal(await save.failure(),null);
 assert.ok(fs.readFileSync(await save.path()).equals(fs.readFileSync(expected)),'Download differs from '+expected);
 console.log('Download OK',save.suggestedFilename());
}
await exercise(13,'static/Inquisitor.glb');
await page.click('#portrait');
await page.waitForFunction(()=>document.querySelector('select').value==='Portrait 1');
await page.waitForTimeout(200);
await page.screenshot({path:'portrait.png'});
await exercise(2,'static/Inquisitor_portrait.glb');
await page.click('#body');
await page.waitForFunction(()=>document.querySelector('select').value==='Stand 1');
await page.setViewportSize({width:390,height:844});
await page.waitForTimeout(400);
await page.screenshot({path:'mobile.png'});
for(const id of ['#wire','#spin']){
 await page.click(id);assert.equal(await page.getAttribute(id,'aria-pressed'),'true');await page.click(id);
}
await page.click('#reset');
const blender='static/blender/Inquisitor_portrait.glb';
const garithos='static/garithos/Inquisitor_Garithos_portrait.glb';
const garithosDaz='static/garithos-daz/Inquisitor_Garithos_Daz_portrait.glb';
await page.setViewportSize({width:1120,height:820});
if(fs.existsSync(garithos)){
 await page.click('#garithos');
 await page.waitForFunction(()=>document.querySelector('#clip').value==='Portrait 1'&&document.querySelector('h1').textContent==='Inquisitor Garithos');
 await page.waitForTimeout(300);
 await page.screenshot({path:'portrait-garithos.png'});
 await exercise(2,garithos);
 await page.selectOption('#clip','Portrait Talk 1');
 await page.locator('input').evaluate(el=>{el.value='1.08';el.dispatchEvent(new Event('input'))});
 await page.waitForTimeout(200);
 await page.screenshot({path:'portrait-garithos-talk.png'});
}
if(fs.existsSync(garithosDaz)){
 await page.click('#garithos-daz');
 await page.waitForFunction(()=>document.querySelector('#clip').value==='Portrait 1'&&document.querySelector('h1').textContent==='Inquisitor Garithos (Daz)');
 await page.waitForTimeout(300);
 await page.screenshot({path:'portrait-garithos-daz.png'});
 await exercise(2,garithosDaz);
}
const sources=['mdx',...(fs.existsSync(blender)?['blender']:[]),...(fs.existsSync(garithos)?['garithos']:[]),...(fs.existsSync(garithosDaz)?['garithos-daz']:[])];
for(const source of sources){
 await page.goto(baseURL+'/?portrait='+source);
 await page.waitForFunction(()=>document.querySelector('#clip').value==='Portrait 1');
 await page.click('#play');
 assert.equal(await page.getAttribute(source==='garithos-daz'?'#garithos-daz':source==='garithos'?'#garithos':'#portrait','aria-pressed'),'true');
 if(fs.existsSync('assets/source/portrait-textures')){
  assert.equal(await page.locator('#stage').evaluate(el=>el.classList.contains('portrait-bg')),true);
 }
 if(source==='blender'){
  await exercise(2,blender);
  await page.waitForTimeout(300);
  await page.screenshot({path:'portrait-blender.png'});
  await page.click('#body');
  await page.waitForFunction(()=>document.querySelector('#clip').value==='Stand 1');
  assert.equal(await page.locator('#stage').evaluate(el=>el.classList.contains('portrait-bg')),false);
  await page.click('#portrait');
  await page.waitForFunction(()=>document.querySelector('#clip').value==='Portrait 1');
 }
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
