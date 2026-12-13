import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4191,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4191/?month=1&hour=9&weather=snow&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.screenshot({path:'test-results/summer-map.png'});
 await page.setViewportSize({width:920,height:560});
 await page.evaluate(()=>{
   const sound=__sv2.ambience();
   window.cues={bell:0,sweep:0};
   for(const key of Object.keys(cues)){const orig=sound[key]; sound[key]=(...args)=>{cues[key]++; orig(...args)}}
 });
 await page.locator('.v2-summer').click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip(); __sv2.setFirstPerson(true)});
 await page.waitForFunction(()=>window.cues.bell && window.cues.sweep,null,{timeout:15000});
 assert.equal(await page.locator('.v2-coach').isVisible(),false);
 const ui=await page.addStyleTag({content:'body > :not(#v2-canvas) {visibility:hidden!important}'});
 await page.waitForFunction(()=>__sv2.traffic().list.find(c=>c.evening).x>-58);
 await page.screenshot({path:'test-results/summer-lane.png'});
 await ui.evaluate(node=>node.remove());
 await page.waitForSelector('body[data-memory="evening"]');
 await page.waitForTimeout(1500);
 await page.screenshot({path:'test-results/summer-letter.png'});
 const route=await page.evaluate(()=>{
   const {walk,player}=__sv2;
   function go(axis,target,yaw){
     walk.place(...player.position.toArray(),yaw);
     walk.input('forward',true);
     for(let i=0;i<1100 && player.position[axis]<target;i++)walk.update(1/60);
     walk.input('forward',false);
     walk.update(1/60);
     return player.position.toArray();
   }
   return [go('x',-38.73,-Math.PI/2), go('z',112.62,Math.PI),go('x',-32.6,-Math.PI/2)];
 });
 console.log('Walk home',route);
 assert.ok(route[2][0]>-33 && Math.abs(route[2][2]-112.65)<.1);
 await page.evaluate(()=>{__sv2.startWalking(-52.6,94.3,-2.76);__sv2.setFirstPerson(true)});
 await page.waitForTimeout(550);
 await page.screenshot({path:'test-results/sweeper.png'});
 await page.evaluate(()=>{__sv2.startWalking(-47,94,0);__sv2.setFirstPerson(true)});
 await page.waitForTimeout(600);
 await page.screenshot({path:'test-results/chase.png'});
 await page.evaluate(()=>__sv2.setWeather('rain'));
 await page.waitForFunction(()=>!__sv2.people().byId('washer').shown && !__sv2.traffic().list.find(c=>c.evening).g.visible);
 await page.locator('#v2-back').click();
 assert.deepEqual(await page.evaluate(()=>{const s=__sv2.climate().state;return [s.month,s.hour,s.weather,s.runs]}),[1,9,'snow',false]);
 assert.deepEqual(errors,[]);
 console.log('PASS: afternoon, weather shelter and calendar restoration');
}finally{await browser?.close();await server.close()}
