import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4193,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4193/?month=7&hour=17.8&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 await page.evaluate(()=>{
   const v=__sv2;
   v.climate().setRunning(false);
   v.startWalking(-32,114.4,0);
   v.setFirstPerson(true);
 });
 await page.addStyleTag({content:'body > :not(#v2-canvas) { visibility:hidden!important; }'});
 for(const [name,hour] of [['noon',12],['evening',19.85],['morning',9]]){
   await page.evaluate(h=>__sv2.setHour(h),hour);
   await page.waitForTimeout(1200);
   await page.screenshot({path:'test-results/vine-'+name+'.png'});
   const info=await page.evaluate(()=>{
     const vine=__sv2.scene.getObjectByName('Kitchen eaves vine');
     const u=vine.material.userData.svUniforms;
     return {visible:vine.visible,sun:u.uVineSun.value,lamp:u.uHomeLight.value.x};
   });
   console.log(name,info);
   assert.ok(info.visible);
   if(name==='evening')assert.ok(info.sun===0 && info.lamp>.9);
   else assert.ok(info.sun>.1 && info.lamp===0);
 }
 const vineState=()=>page.evaluate(()=>{
   const vine=__sv2.scene.getObjectByName('Kitchen eaves vine');
   return [vine.visible,vine.material.userData.svUniforms.uVineSun.value];
 });
 await page.evaluate(()=>__sv2.climate().setWeather('rain'));
 await page.waitForTimeout(900);
 assert.deepEqual(await vineState(),[true,0]);
 await page.evaluate(()=>__sv2.climate().setMonth(1));
 await page.waitForTimeout(900);
 assert.deepEqual(await vineState(),[false,0]);
 assert.deepEqual(errors,[]);
} finally {await browser?.close();await server.close()}
