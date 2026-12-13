import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4188,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4188/?month=7&hour=13&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 await page.addStyleTag({content:'body > :not(#v2-canvas){visibility:hidden!important}'});
 for(const [name,h,x,z,yaw,m] of [['light',13,-56,93,0,7],['lane-light',17,-50,94,Math.PI,7],['shade-night',23,-56,93,0,7],['shade-winter',13,-56,93,0,1]]){
  await page.evaluate(([h,x,z,yaw,m])=>{__sv2.setMonth(m);__sv2.setHour(h);__sv2.startWalking(x,z,yaw);__sv2.setFirstPerson(false)},[h,x,z,yaw,m]);
  await page.waitForTimeout(1200);
  await page.screenshot({path:'test-results/'+name+'.png'});
  const result=await page.evaluate(()=>{const u=__sv2.village.kitMat.userData.svUniforms;return [u.uShadeStrength.value,u.uSunDir.value.toArray(),!!__sv2.avatar()]});
  console.log(name,result);
  assert.ok(m===1||h===23?result[0]===0:result[0]>0);
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
