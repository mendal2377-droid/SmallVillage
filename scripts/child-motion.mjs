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
 await page.waitForFunction(()=>window.__sv2?.avatar() && !__sv2.avatar().jumping);
 const results=await page.evaluate(()=>{
   const v=__sv2,life=v.life(),root=life.child.root,avatar=v.avatar();
   const delta=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
   let clock=performance.now();
   performance.now=()=>clock;
   try { return [30,60].map(hz=>{
     v.startWalking(-31,112,0);
     v.setFirstPerson(false);
     let t=0,maxTurn=0;
     function tick(dx=0,dz=0){
       const prev=root.rotation.y;
       v.player.position.x+=dx/hz;
       v.player.position.z+=dz/hz;
       life.update(1/hz,t+=1/hz);
       maxTurn=Math.max(maxTurn,delta(prev,root.rotation.y));
     }
     for(let i=0;i<hz;i++)tick(2,0);
     const right=delta(root.rotation.y,-Math.PI/2);
     for(let i=0;i<hz;i++)tick(.05,2);
     const back=delta(root.rotation.y,-Math.PI);
     tick(-.05,2);
     const wrap=delta(root.rotation.y,Math.PI);
     let look=0,tilt=0;
     const sync=()=>avatar.sync({free:true,gesture:life.gesture});
     for(let i=0;i<hz*15;i++){
       tick();
       if(i%5===0)sync();
       look=Math.max(look,life.gesture.look);
       tilt=Math.max(tilt,life.gesture.tilt);
     }
     const held=delta(root.rotation.y,Math.PI);
     const settled=life.gesture.look;
     life.gesture.look=.32;
     sync();
     const head=avatar.bones.head.quaternion.clone();
     for(let i=0;i<30;i++)sync();
     const drift=head.angleTo(avatar.bones.head.quaternion);
     life.gesture.look=0;
     const hips=avatar.bones.hips;
     const standing=hips.position.clone();
     let drop,initial,finished;
     try {
       life.setPosture(rig=>{rig.parts.hips.position.y-=.50});
       tick();
       for(let i=0;i<hz;i++){clock+=1000/hz;avatar.sync({free:false,gesture:life.gesture})}
       const seated=hips.position.clone();
       drop=seated.distanceTo(standing);
       life.setPosture(null);
       tick();
       clock+=1000/hz;
       sync();
       initial=hips.position.distanceTo(seated)/drop;
       for(let i=0;i<hz/2;i++){clock+=1000/hz;sync()}
       finished=hips.position.distanceTo(standing)/drop;
     } finally {life.setPosture(null)}
     return {hz,right,back,wrap,maxTurn,held,look,tilt,settled,drift,yaw:v.walk.yaw,drop,initial,finished};
   }); } finally {delete performance.now}
 });
 console.log(results);
 for(const r of results){
   assert.ok(r.drop>0 && r.initial<.05 && r.finished<.12);
   assert.ok(r.right<.01 && r.back<.04 && r.wrap<.04 && r.held<.04);
   assert.ok(r.maxTurn<=10/r.hz+.0001 && Math.abs(r.yaw)<.001);
   assert.ok(r.look>.39 && r.tilt>.15 && Math.abs(r.settled)<.001 && r.drift<.04);
 }
 assert.deepEqual(errors,[]);
} finally {await browser?.close();await server.close()}
