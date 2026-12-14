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
 const result=await page.evaluate(()=>{
   const v=__sv2,life=v.life(),people=v.people(),dt=1/30;
   v.climate().setRunning(false);
   v.setHour(10);
   v.startWalking(-136,96,0);
   const p=people.byId('postman');
   p.greetT=0;
   people.update(dt,0,v.camera);
   const x=p.pos.x;
   const paused=[];
   for(let i=1;i<=75;i++){
     v.setHour(10+i*dt/40);
     people.update(dt,i*dt,v.camera);
     if(i<=45)paused.push(Math.abs(p.pos.x-x));
   }
   const progress=p.pos.x-x;
   const dog=life.dog;
   dog.greeting=null;
   dog.pos.set(v.player.position.x+.8,v.walk.feet,v.player.position.z+1.3);
   dog.speed=dog.idle=0;
   dog.goal=null;
   let stretch=0,sit=0;
   for(let i=0;i<200;i++){
     life.update(dt,i*dt);
     stretch=Math.max(stretch,dog.stretch);
     sit=Math.max(sit,dog.sit);
   }
   const hen=life.animals.find(a=>a.yard && a.sp.startsWith('hen'));
   v.player.position.x=hen.pos.x+2;
   v.player.position.z=hen.pos.z;
   // Start beside the flock without treating the move from the postman's lane as a sprint.
   life.kid.last.copy(v.player.position);
   life.kid.speed=0;
   hen.yaw=0;hen.goal=null;hen.cool=hen.react=0;hen.wait=4;
   for(let i=0;i<15;i++)life.update(dt,i*dt);
   const watch=Math.abs(hen.watch);
   for(let i=0;i<50;i++)life.update(dt,i*dt);
   const relax=Math.abs(hen.watch);
   v.player.position.x=hen.pos.x+.9;
   life.update(dt,3);
   return {stretch,sit,watch,relax,scatter:hen.react,paused:Math.max(...paused),progress};
 });
 console.log(result);
 assert.ok(result.stretch>.9 && result.sit>.95);
 assert.ok(result.watch>.5 && result.relax<.05 && result.scatter>0);
 assert.ok(result.paused<.001 && result.progress>1 && result.progress<1.6);
 assert.deepEqual(errors,[]);
} finally {await browser?.close();await server.close()}
