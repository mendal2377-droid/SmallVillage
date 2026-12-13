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
 await page.evaluate(()=>{__sv2.startWalking(-38.65,111.95,-Math.PI/2);__sv2.setFirstPerson(true);});
 await page.waitForFunction(()=>__sv2.acts().offers.some(a=>a.id==='knock'));
 await page.locator('.v2-offer').filter({hasText:'Knock'}).click();
 await page.waitForFunction(()=>document.querySelector('#v2-toast').innerText.includes('supper'));
 assert.equal(await page.evaluate(()=>__sv2.walk.paused),false);
 const hideUI=await page.addStyleTag({content:'body > :not(#v2-canvas) { visibility:hidden!important; }'});
 for(const [name,x,z,yaw] of [['gate',-39,112.6,-Math.PI/2],['yard',-32,114.4,0],['wall',-32,107.5,Math.PI],['kitchen',-28.6,111,Math.PI/2]]){
  await page.evaluate(([x,z,yaw])=>{__sv2.startWalking(x,z,yaw);__sv2.setFirstPerson(true)},[x,z,yaw]);
  await page.waitForTimeout(650);
  await page.screenshot({path:'test-results/'+name+'.png'});
 }
 await hideUI.evaluate(node=>node.remove());
 await page.evaluate(()=>{__sv2.startWalking(-32,108,Math.PI); __sv2.setFirstPerson(true);});
 await page.waitForFunction(()=>document.body.dataset.memory==='linen');
 await page.waitForTimeout(1650);
 await page.screenshot({path:'test-results/linen.png'});
 const route=await page.evaluate(()=>{
   const {walk,startWalking,player}=__sv2;
   startWalking(-38.7,112.64,-Math.PI/2);
   walk.input('forward',true);
   for(let i=0;i<200;i++) walk.update(1/60);
   walk.input('forward',false);
   return player.position.toArray();
 });
 console.log('Gate crossing',route);
 assert.ok(route[0]>-34);
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
