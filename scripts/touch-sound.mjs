import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:4194,strictPort:true}});
await server.listen();
let browser;
try{
  browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{

    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(out,...rest){
      if(out===this.context.destination && this instanceof GainNode && !window.meter && new Error().stack.includes('/ambience.js')){
        window.meter=this.context.createAnalyser();


        connect.call(this,window.meter);
        return connect.call(window.meter,out);
      }

      return connect.call(this,out,...rest);
    };
  });
  await page.goto('http://127.0.0.1:4194/?month=7&hour=17&quality=low&weather=clear');
  await page.waitForSelector('[data-full]',{state:'attached',timeout:90000});
  await page.locator('#v2-map .v2-pin-home').first().tap();
  await page.keyboard.press('Space');
  await page.waitForSelector('[data-navigation-mode="walk"]');
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const point=async(selector,id,x=.5,y=.5)=>{
    const box=await page.locator(selector).boundingBox();
    return {id,x:box.x+box.width*x,y:box.y+box.height*y};
  };
  const a=await point('.v2-stick',1,.58,.2);
  const look={id:2,x:215,y:466};
  await touch('touchStart',a);
  await touch('touchStart',a,look);
  await touch('touchMove',a,{...look,x:243});
  await touch('touchEnd',{...look,x:243});
  const pos=()=>page.evaluate(()=>__sv2.player.position.z);
  const z=await pos();
  await page.waitForTimeout(600);

  assert.ok(await pos()<z-.05);
  await touch('touchEnd');
  await page.waitForTimeout(500);

  const peak=await page.evaluate(()=>{
    const samples=new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(samples);
    return Math.max(...samples);
  });
  console.log('Background peak',peak);
  assert.ok(peak>.0001,JSON.stringify(errors));
  await page.evaluate(()=>{
    const sv=__sv2, f=sv.fishing();
    for(let x=-205;x<-180;x+=2){
      sv.startWalking(x,89,0);
      if(f.start())break;
    }
    f.press();f.update(.4);f.release();
    for(let i=0;i<60;i++)f.update(1/60);
    f.forceBite();f.update(.02);f.press();f.release();f.update(.02);
    f.state.clock=10;
  });
  const pull=await point('#v2-fish .v2-fish-act',1), lean=await point('#v2-fish [data-lean="-1"]',2);
  await touch('touchStart',pull);
  await touch('touchStart',pull,lean);
  await touch('touchEnd',lean);
  assert.equal(await page.evaluate(()=>__sv2.fishing().state.pull),true);
  await touch('touchEnd');
  assert.equal(await page.evaluate(()=>__sv2.fishing().state.pull),false);
  assert.deepEqual(errors,[]);
  console.log('PASS: simultaneous look and walk, lean and pull, audio and shader checks');
}finally{await browser?.close();await server.close()}
