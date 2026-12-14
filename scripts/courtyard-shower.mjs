import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4193,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
 await page.goto('http://127.0.0.1:4193/?month=7&hour=17.8&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:120000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 await page.evaluate(()=>{
   const v=__sv2;
   v.climate().setRunning(false);v.setHour(13);
   v.startWalking(-31.52,114.35,0);v.setFirstPerson(true);
   v.walk.place(-31.52,1.835,114.35,0,-.22);
   v.setWeather('rain');
 });
 await page.addStyleTag({content:'body > :not(#v2-canvas) { visibility:hidden!important; }'});
 await page.waitForFunction(()=>__sv2.climate().state.wet>.94,null,{timeout:60000});
 const shot=async n=>page.screenshot({path:'test-results/shower-'+n+'.png'});
 await shot('rain');
 const levels=await page.evaluate(()=>{
   const v=__sv2,c=v.climate(),light=()=>v.village.kitMat.userData.svUniforms.uSunGlint.value;
   const rain=light();
   v.setWeather('clear');
   const start=light();
   for(let i=0;i<30;i++)c.update(.1,v.camera);
   const middle=light();
   for(let i=0;i<32;i++)c.update(.1,v.camera);
   return {rain,start,middle,end:light(),wet:c.state.wet};
 });
 console.log(levels);
 assert.ok(Math.abs(levels.rain-levels.start)<.001 && levels.middle>levels.start && levels.middle<levels.end && levels.wet>.75);
 await page.waitForTimeout(800);
 await shot('sun');
 await page.evaluate(()=>__sv2.setHour(20.3));
 await page.waitForTimeout(900);
 await shot('night');
 const mat=()=>page.evaluate(()=>__sv2.scene.getObjectByName('Courtyard summer mat').visible);
 assert.equal(await mat(),false);
 await page.evaluate(()=>{
   const v=__sv2;
   for(let i=0;i<90;i++)v.climate().update(1,v.camera);
 });
 assert.ok(await page.evaluate(()=>__sv2.climate().state.wet<.01));
 await page.waitForFunction(()=>__sv2.scene.getObjectByName('Courtyard summer mat').visible);
 assert.deepEqual(errors,[]);
} finally {await browser?.close();await server.close()}
