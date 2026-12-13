import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:4184,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:850,height:520}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:4184/?month=7&hour=13&weather=clear&quality=low');
 await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
 page.on('pageerror',e=>console.log(e.message));
 await page.setViewportSize({width:375,height:812});
 await page.screenshot({path:'test-results/valley-map.png'});
 await page.locator('.valley-pin').click();
 await page.setViewportSize({width:850,height:520});
 await page.keyboard.press('Space');
 await page.waitForSelector('[data-navigation-mode="walk"]');
 await page.evaluate(()=>{__sv2.build.skip();__sv2.setFirstPerson(true)});
 const enter=page.locator('.v2-offer').filter({hasText:'Enter Dino'});
 await enter.waitFor({timeout:12000});
 await page.screenshot({path:'test-results/dino-gate.png'});
 await enter.click();
 await page.waitForSelector('#valley',{timeout:15000});
 await page.waitForTimeout(1100);
 await page.screenshot({path:'test-results/valley.png'});
 const field=page.locator('#valley'),marker=page.locator('.v-mark');
 // Plain left click must override auto aim, even without a prior right click.
 async function expectAim(x,y){
   await page.waitForFunction(([x,y])=>{
     const r=document.querySelector('.v-mark').getBoundingClientRect();
     return Math.abs(r.x+r.width/2-x)<2 && Math.abs(r.y+r.height/2-y)<2;
   },[x,y],{timeout:3000});
 }
 await page.mouse.click(160,330);
 await expectAim(160,330);
 await page.screenshot({path:'test-results/valley-left.png'});
 await page.mouse.move(660,320);
 await page.mouse.down({button:'right'});
 await marker.waitFor({state:'visible'});
 await page.mouse.move(705,335);
 await page.mouse.down();
 await page.waitForSelector('#valley[data-pulse]');
 const first=await field.getAttribute('data-pulse');
 await page.waitForFunction(value=>document.querySelector('#valley').dataset.pulse!==value,first,{timeout:4000});
 await page.mouse.up();
 await page.mouse.up({button:'right'});
 const spot=await marker.boundingBox();
 assert.ok(Math.abs(spot.x+spot.width/2-705)<3);
 await page.screenshot({path:'test-results/valley-aim.png'});
 await page.mouse.move(145,340);
 await page.mouse.down();
 await expectAim(145,340);
 await page.mouse.move(710,330);
 await expectAim(710,330);
 await page.mouse.up();
 await page.screenshot({path:'test-results/valley-right.png'});
 await page.keyboard.press('f');
 assert.equal(await marker.isVisible(),false);
 await page.keyboard.press('2');
 await page.keyboard.down('w');
 await page.keyboard.down('Space');
 await page.waitForTimeout(2600);
 await page.keyboard.up('w');
 await page.keyboard.up('Space');
 await page.screenshot({path:'test-results/valley-tank.png'});
 await page.setViewportSize({width:390,height:800});
 await page.locator('.v-pick button').nth(2).click();
 await page.waitForTimeout(700);
 await page.screenshot({path:'test-results/valley-phone.png'});
 await page.keyboard.press('Escape');
 await page.locator('[data-resume]').click();
 await page.setViewportSize({width:850,height:520});
 await page.keyboard.down('Space');
 await page.evaluate(()=>{
   const stick=document.querySelector('.v-stick'), rect=stick.getBoundingClientRect();
   const move=()=>{
     if(document.querySelector('.v-sheet').hidden===false)return;
     const a=parseFloat(document.querySelector('.v-arrow').style.transform.slice(7));
     const x=rect.left+rect.width/2+Math.cos(a)*50,y=rect.top+rect.height/2+Math.sin(a)*50;
     const input=document.querySelector('#valley');
     input.onpointermove({clientX:x,clientY:y,pointerId:window.steering});
     requestAnimationFrame(move);
   };
   window.go=move;
 });
 const box=await page.locator('.v-stick').boundingBox();
 await page.mouse.move(box.x+65,box.y+65);
 await page.evaluate(()=>document.querySelector('.v-stick').addEventListener('pointerdown',e=>window.steering=e.pointerId,{once:true}));
 await page.mouse.down();
 await page.evaluate(()=>window.go());
 await page.waitForSelector('.v-sheet:not([hidden])',{timeout:100000});
 await page.mouse.up();
 await page.keyboard.up('Space');
 await page.screenshot({path:'test-results/valley-end.png'});
 await page.setViewportSize({width:390,height:800});
 await page.waitForTimeout(450);
 await page.screenshot({path:'test-results/valley-hatchlings.png'});
 assert.ok(await page.evaluate(()=>__sv2.acts().api.diary.valley?.rescued));
 await page.locator('[data-resume]').click();
 await page.waitForFunction(()=>document.querySelector('#valley strong').textContent.includes('0/3'));
 // Look at the frog and butterfly in the live level from a closer camera.
 await page.setViewportSize({width:850,height:520});
 await page.evaluate(()=>{
   const r=__sv2.renderer, render=r.render;
   document.querySelector('#valley').style.visibility='hidden';
   r.render=function(scene,camera){
     if(camera!==__sv2.camera){
       camera.position.set(-15,2.1,12);
       camera.lookAt(-17,1.55,6);
     }
     return render.call(this,scene,camera);
   };
   window.restoreView=()=>{r.render=render;document.querySelector('#valley').style.visibility=''};
 });
 await page.waitForTimeout(600);
 await page.screenshot({path:'test-results/valley-frog.png'});
 await page.evaluate(()=>window.restoreView());
 await page.locator('#valley header button').first().click();
 await page.waitForFunction(()=>!__sv2.walk.paused && !__sv2.acts().active);
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
