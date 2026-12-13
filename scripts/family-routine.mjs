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
   v.climate().setRunning(false);v.setHour(17.6);
   v.startWalking(-34.49,108.23,2.38);
   v.setFirstPerson(true);
 });
 const talk=page.locator('.v2-offer').filter({hasText:'Talk to Mum'});
 await talk.waitFor({timeout:8000});
 await page.keyboard.press('h');
 await page.waitForTimeout(1400);
 await page.screenshot({path:'test-results/mum-kitchen.png'});
 await page.keyboard.press('h');
 await talk.click();
 await page.waitForTimeout(900);
 await page.screenshot({path:'test-results/mum-talk.png'});
 assert.ok((await page.locator('#v2-act').innerText()).includes('tomatoes'));
 await page.keyboard.press('Escape');
 await page.evaluate(()=>__sv2.startWalking(-34.87,106.8,0));
 await talk.waitFor({state:'hidden',timeout:4000});
 const route=await page.evaluate(()=>{
   const v=__sv2,dog=v.life().dog;
   let lag=0,maxStep=0;
   v.walk.input('forward',true);
   for(let i=0;i<690;i++){
     const last=dog.pos.clone();
     v.walk.update(1/60);v.life().update(1/60,i/60);
     maxStep=Math.max(maxStep,last.distanceTo(dog.pos));
     lag=Math.max(lag,v.walk.feet-dog.pos.y);
   }
   v.walk.input('forward',false);
   for(let i=0;i<160;i++){v.walk.update(1/60);v.life().update(1/60,12+i/60);}
   return {lag,maxStep,height:dog.pos.y,sit:dog.sit};
 });
 console.log(route);
 assert.ok(route.lag>.25 && route.maxStep<.12 && route.sit>.8 && Math.abs(route.height-3.74)<.01);
 await page.evaluate(()=>__sv2.setHour(13));
 await page.waitForFunction(()=>!__sv2.people().byId('mother').shown && !__sv2.people().byId('grandpa').shown);
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
