import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4185,strictPort:true}});
let browser;
try{
  browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:980,height:540}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await page.goto('http://127.0.0.1:4185/?month=2&hour=21&weather=clear&quality=low');
  await page.waitForSelector('[data-full]',{state:'attached',timeout:60000});
  await page.locator('#v2-map .v2-pin-home').first().click();
  await page.keyboard.press('Space');
  await page.waitForSelector('[data-navigation-mode="walk"]');
  await page.waitForFunction(()=>__sv2.festival());
  await page.evaluate(()=>{
    const v=__sv2;v.build.skip();v.festival().set(true);v.setHour(21);
    v.walk.place(-36.25,5.39,111,-1.9,.26);v.setFirstPerson(false);
  });
  const capture=async name=>{
    await page.waitForTimeout(1050);
    await page.screenshot({path:'test-results/'+name+'.png'});
  };
  await page.locator('.v2-cal-chip').click();
  await page.keyboard.press('h');
  await page.waitForSelector('body[data-focus="manual"]');
  await capture('focus-night');
  for(const name of ['.v2-cal','.v2-dock','.v2-radar','.v2-coach','.v2-back'])
    assert.equal(await page.locator(name).first().isVisible(),false,name);
  await page.locator('.v2-restore').click();
  await page.locator('.v2-cal-chip').click();
  await page.waitForSelector('body[data-focus="festival"]',{timeout:20000});
  await page.keyboard.press('w');
  await page.waitForSelector('body:not([data-focus])');
  await page.evaluate(()=>{
    const v=__sv2;v.festival().set(false);v.setHour(13);
    v.startWalking(-34.87,106.8,0);v.setFirstPerson(false);
  });
  await page.locator('button[title*="Focus"]').click();
  for(const [key,axis,target,sign,name] of [
    ['w','z',104.5,-1,'stairs-first'],['w','x',-35.64,-1,'stairs-turn'],
    ['w','z',104.35,1,'stairs-cross'],['w','z',106.55,1,'stairs-up']]){
    await page.keyboard.down(key);
    try {await page.waitForFunction(([axis,target,sign])=>sign*(__sv2.player.position[axis]-target)>=0,[axis,target,sign],{timeout:15000});}
    finally{await page.keyboard.up(key);}
    await capture(name);
  }
  assert.ok(await page.evaluate(()=>Math.abs(__sv2.walk.feet-3.74)<.01));
  await page.keyboard.press('Escape');
  await page.waitForSelector('body:not([data-focus])');
  assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
