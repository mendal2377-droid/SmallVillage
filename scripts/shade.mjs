import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4198,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4198/?month=7&hour=13&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 for(const [name,x,z,month] of [['scholar',-56,89.5,7],['paulownia',-73,89,4],['ginkgo',-56,-164.5,10]]){
   await page.evaluate(([x,z,m])=>{__sv2.setMonth(m);__sv2.startWalking(x+2,z+2,Math.PI/4);__sv2.setFirstPerson(true)},[x,z,month]);
   assert.ok(await page.evaluate(([x,z])=>__sv2.walk.solidAt(x,z,.2,1.5),[x,z]));
   const b=page.locator('.v2-offer').filter({hasText:'Rest in shade'});
   await b.click({timeout:12000});
   await page.evaluate(()=>{for(let i=0;i<120;i++)__sv2.step(1/30)});
   await page.screenshot({path:'test-results/'+name+'-nap.png'});
   await page.evaluate(()=>__sv2.acts().update(6));
   assert.equal(await page.evaluate(()=>__sv2.acts().api.diary.shade.month),month);
   if(name==='paulownia'){
     await page.setViewportSize({width:390,height:844});
     await page.waitForTimeout(400);
     await page.screenshot({path:'test-results/nap-phone.png'});
     await page.locator('#v2-act .v2-fish-act').click();
     await page.setViewportSize({width:850,height:520});
   }else await page.keyboard.press('Escape');
   assert.ok(await page.evaluate(()=>!__sv2.walk.paused));
   const ui=await page.addStyleTag({content:'body > :not(#v2-canvas){visibility:hidden!important}'});
   await page.evaluate(([x,z])=>{__sv2.startWalking(x-12,z+4,-1.25);__sv2.player.rotation.x=.32},[x,z]);
   await page.waitForTimeout(450);
   await page.screenshot({path:'test-results/'+name+'.png'});
   await ui.evaluate(n=>n.remove());
 }
 await page.evaluate(()=>{__sv2.setMonth(1);__sv2.startWalking(-54,91,0)});
 await page.waitForTimeout(1100);
 assert.equal(await page.locator('.v2-offer').filter({hasText:'Rest in shade'}).count(),0);
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
