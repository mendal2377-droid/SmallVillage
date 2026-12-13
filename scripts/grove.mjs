import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4189,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4189/?month=7&hour=13&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 await page.evaluate(()=>{
   const life=__sv2.acts().api.life;
   const hen=life.animals.find(a=>a.yard);
   hen.react=.012; hen.fly=.012; hen.goal=null;
   life.update(.035,1);
   if(hen.fly)throw Error('Hen still flapping after startle');
 });
 await page.addStyleTag({content:'body > :not(#v2-canvas){visibility:hidden!important}'});
 for(const [name,x,z,yaw,pitch,m] of [['grove',-60,84,0,.24,7],['lane-trees',-67,94,-1.02,.32,7],['autumn-trees',-60,84,0,.24,10],['winter-trees',-60,84,0,.24,1]]){
   await page.evaluate(([x,z,yaw,pitch,m])=>{__sv2.setMonth(m);__sv2.startWalking(x,z,yaw);__sv2.setFirstPerson(true);__sv2.player.rotation.x=pitch},[x,z,yaw,pitch,m]);
   await page.waitForTimeout(1200);
   await page.screenshot({path:'test-results/'+name+(process.argv[2]||'')+'.png'});
   assert.ok(await page.evaluate(m=>{const g=__sv2.scene.getObjectByName('Painted grove');return g.visible===(m!==1) && g.count<=1600},m));
   console.log(name,await page.evaluate(()=>{const {renderer,scene}=__sv2;const r=renderer.info.render;const g=scene.getObjectByName('Painted grove');return [r.calls,r.triangles,g?.visible,g?.count]}));
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
