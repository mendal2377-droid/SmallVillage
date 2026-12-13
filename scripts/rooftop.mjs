import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4185,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4185/?month=7&hour=13&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 await page.evaluate(()=>{
   const v=__sv2;
   v.climate().setRunning(false);v.setHour(18.9);
   v.walk.place(-35.55,5.39,112.3,2.4);
   v.setFirstPerson(false);
   window.cues=[];
   const sound=v.ambience();
   for(const key of ['eveningSound','bowls']){
     const orig=sound[key]; sound[key]=(...args)=>{window.cues.push(args[0]||key);orig(...args)};
   }
 });
 const offer=page.locator('.v2-offer').filter({hasText:'Sit on the roof'});
 await offer.click({timeout:15000});
 const shot=async name=>{
   await page.waitForTimeout(650);
   await page.screenshot({path:'test-results/'+name+'.png'});
 };
 await page.waitForFunction(()=>__sv2.acts().api.diary.rooftop?.month===7);
 await shot('roof-dusk');
 await page.waitForFunction(()=>window.cues.includes('bowls'));
 await shot('roof-call');
 await page.evaluate(()=>__sv2.setHour(21));
 await page.keyboard.press('e');
 await page.waitForSelector('body[data-rooftop="quiet"]');
 await page.mouse.move(10,200);
 await shot('roof-stars');
 await page.setViewportSize({width:390,height:800});
 await page.locator('#v2-act .v2-fish-act').click();
 await page.waitForTimeout(3300);
 await shot('roof-mobile');
 await page.evaluate(()=>__sv2.acts().update(90));
 assert.ok(await page.evaluate(()=>window.cues.includes('rooftop') && __sv2.walk.paused));
 await page.locator('.v2-act-stop').click();
 await page.waitForFunction(()=>!__sv2.walk.paused && !document.body.dataset.rooftop);
 await page.evaluate(()=>__sv2.walk.place(-35.55,2.07,112.3));
 await offer.waitFor({state:'hidden',timeout:5000});
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
