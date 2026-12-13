import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4186,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4186/?month=7&hour=13&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 await page.evaluate(()=>{
   __sv2.startWalking(-54,91.25,Math.PI);
   __sv2.setFirstPerson(true);
   const audio=__sv2.ambience(), drip=audio.drip;
   window.drips=0;
   audio.drip=(...args)=>{drips++;drip(...args)};
   __sv2.setWeather('rain');
 });
 await page.waitForFunction(()=>__sv2.climate().state.wet>.8 && window.drips>0);
 await page.evaluate(()=>{window.drips=0;__sv2.setWeather('clear')});
 await page.waitForFunction(()=>__sv2.climate().state.rain<.04 && window.drips>0);
 const ui=await page.addStyleTag({content:'body > :not(#v2-canvas){visibility:hidden!important}'});
 await page.evaluate(()=>__sv2.player.rotation.x=-.34);
 await page.screenshot({path:'test-results/after-rain.png'});
 await ui.evaluate(n=>n.remove());
 await page.waitForFunction(()=>document.body.dataset.memory==='afterRain',null,{timeout:25000});
 await page.waitForTimeout(1600);
 await page.screenshot({path:'test-results/eaves.png'});
 await page.evaluate(()=>{
   __sv2.walk.input('forward',true);
 });
 await page.waitForFunction(()=>__sv2.village.kitMat.userData.svUniforms.uStepRipple.value.y>93);
 await page.evaluate(()=>{
   __sv2.walk.input('forward',false);
   const c=__sv2.climate();
   for(let i=0;i<90;i++)c.update(1,__sv2.camera);
 });
 assert.ok(await page.evaluate(()=>__sv2.climate().state.afterRain===0 && __sv2.climate().state.wet<.01));
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
