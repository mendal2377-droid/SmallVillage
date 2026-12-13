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
 const v=await page.addStyleTag({content:'body > :not(#v2-canvas) { visibility:hidden!important; }'});
 await page.evaluate(()=>__sv2.climate().setRunning(false));
 for(const [name,x,z,yaw,pitch,h] of [
   ['supper',-35.84,108.1,Math.PI,-.31,17.95],
   ['prep',-35.3,108.7,2.38,-.45,17.95],
   ['doorway',-31,108.35,Math.PI/2,0,18.05],
   ['at-home',-32,114.4,0,0,19.65],
   ['lamplight',-35.84,108.1,Math.PI,-.28,19.65],
   ['morning',-32,114.4,0,0,8],
 ]){
   await page.evaluate(([x,z,yaw,pitch,h])=>{
     const g=__sv2;g.setHour(h);g.walk.place(x,2.07,z,yaw,pitch);
   },[x,z,yaw,pitch,h]);
   await page.waitForTimeout(1400);
   await page.screenshot({path:'test-results/home-'+name+'.png'});
   const lit=await page.evaluate(()=>__sv2.scene.getObjectByName('Stove embers').visible);
   assert.equal(lit,h<18.6 && h>16.8);
 }
 for(const [x,z,yaw,axis,limit] of [[-33.175,107.45,0,'z',106.16],[-32.55,108.275,Math.PI/2,'x',-33.84]]){
   await page.evaluate(([x,z,yaw])=>__sv2.startWalking(x,z,yaw),[x,z,yaw]);
   await page.keyboard.down('w');
   try{
     await page.waitForFunction(([axis,limit])=>__sv2.player.position[axis]<limit-.4,[axis,limit],{timeout:8000});
   }finally{await page.keyboard.up('w');}
 }
 await v.evaluate(el=>el.remove());
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
