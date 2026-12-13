import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4195,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];
 page.on('pageerror',e=>{console.log(e.message); errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
 await page.goto('http://127.0.0.1:4195/?quality=low&month=7&hour=17&weather=clear');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 await page.locator('#v2-map .v2-pin-home').first().click();
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.renderer.debug.checkShaderErrors=true;__sv2.renderer.compile(__sv2.scene,__sv2.camera)});
 const controls=await page.evaluate(()=>{
   const {walk,player}=__sv2;
   const sample=(x,y)=>{
     const p=player.position.clone();
     walk.setStick(x,y);
     for(let i=0;i<12;i++)walk.update(1/60);
     walk.setStick(0,0);
     const stop=player.position.clone();
     walk.update(.1);
     if(!player.position.equals(stop))throw Error('slide after release');
     return stop.sub(p).toArray();
   };
   return [sample(.04,.03),sample(.14,.54),sample(0,1)];
 });
 console.log('Joystick',controls);
 assert.equal(controls[0][2],0);
 assert.ok(controls[1][0]>0 && controls[1][0]<-controls[1][2]*.35 && controls[2][2]<controls[1][2]);
 await page.evaluate(()=>{
   const sv=__sv2, f=sv.fishing();
   for(let x=-205;x<-180;x+=2){
     sv.startWalking(x,89,0);
     if(f.start())break;
   }
   if(!f.active)throw Error('bank unavailable');
   f.press(); for(let i=0;i<27;i++) f.update(1/60); f.release();
 });
 await page.waitForFunction(()=>__sv2.fishing().state.phase==='wait');
 await page.waitForTimeout(800);
 assert.equal(await page.locator('.v2-dock').isVisible(),false);
 assert.equal(await page.locator('.v2-coach').isVisible(),false);
 await page.screenshot({path:'test-results/bank.png'});
 const result=await page.evaluate(()=>{
   const f=__sv2.fishing(),s=f.state;
   function tick(n){for(let i=0;i<n;i++)f.update(1/60)}
   function hook(){
     f.forceBite(); s.sp='carp'; tick(1);
     if(s.phase!=='bite')throw Error(s.phase);
     f.press();
     Object.assign(s,{size:.55,strength:1.12,d:2.35,stamina:.8,clock:2,jumps:2});
     tick(1);
     if(!s.warning)throw Error('missing warning');
   }
   hook();
   for(let i=0;i<3000 && s.phase==='fight';i++){
     if(s.warning||s.surge||s.tension>.68) f.release(); else f.press();
     tick(1);
   }
   tick(90);
   if(s.phase!=='show')throw Error('landing '+s.phase);
   f.finishCatch(false);tick(55);
   const released=f.journal.entries.at(-1).kept===false;
   f.press();tick(30);f.release();tick(60);hook();
   s.tension=.96;tick(100);
   const lost=s.phase==='lost';
   f.stop();
   return {released,lost,walking:!__sv2.walk.paused,audio:__sv2.ambience().enabled};
 });
 console.log(result);
 assert.deepEqual(result,{released:true,lost:true,walking:true,audio:true});
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
