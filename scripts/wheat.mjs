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
 await page.goto('http://127.0.0.1:4186/?month=5&hour=18.25&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map [data-place="wheat"]').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 await page.evaluate(()=>{
   const v=__sv2;
   v.climate().setRunning(false);v.setHour(18.25);
   v.setFirstPerson(false);

 });
 const offer=page.locator('.v2-offer').filter({hasText:'Watch the sunset'});
 await offer.waitFor({timeout:8000});
 assert.ok(await page.locator('.v2-offer').filter({hasText:'Glean wheat'}).isVisible());
 await offer.click();
 const shot=async n=>{
   await page.mouse.move(14,480);await page.waitForTimeout(1250);
   await page.screenshot({path:'test-results/wheat-'+n+'.png'});
 };
 await page.waitForSelector('body[data-wheat="quiet"]');
 await shot('sun');
 assert.ok(await page.evaluate(()=>__sv2.scene.getObjectByName('Wheat close up')?.count>0));
 await page.keyboard.press('e');
 await page.waitForTimeout(1000);
 await shot('ears');
 await page.setViewportSize({width:390,height:800});
 await page.locator('#v2-act .v2-fish-act').click();
 await page.waitForTimeout(1000);
 await shot('phone');
 await page.evaluate(()=>__sv2.setHour(19.25));
 await page.waitForFunction(()=>__sv2.acts().api.diary.wheat?.sunset);
 await shot('dusk');
 await page.locator('.v2-act-stop').click();
 await page.waitForFunction(()=>!__sv2.walk.paused && !document.body.dataset.wheat);
 await page.waitForFunction(()=>!__sv2.scene.getObjectByName('Wheat close up').visible);
 await page.evaluate(()=>{__sv2.setHour(18);__sv2.setMonth(6)});
 await offer.waitFor({state:'hidden',timeout:3000});
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
