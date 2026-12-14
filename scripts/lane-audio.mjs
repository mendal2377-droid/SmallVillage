import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const server=await createServer({server:{host:'127.0.0.1',port:4198,strictPort:true}});
await server.listen();
let browser;
try {
  browser=await chromium.launch({channel:'msedge'});
  const render=async (scene,yaw=0)=>{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:4198/src/v2/ambience.js');
    const result=await page.evaluate(async ({scene,yaw})=>{
      const {createAmbience}=await import('/src/v2/ambience.js');
      const {sounds}=await import('/src/v2/sounds.js');
      const ctx=new OfflineAudioContext(2,48000,24000);
      // Isolate pitched events from the wind and rain beds.
      sounds.unlock=()=>ctx;
      sounds.noise=()=>ctx.createBuffer(1,24000,24000);
      Math.random=()=>.45;
      const state={
        month:scene==='summer'||scene==='rain'?7:4,el:50,hour:15,
        wind:.2,rain:0,weather:scene==='rain'?'rain':'clear',nearWater:90,outdoors:true,
        listener:{position:{x:0,z:0},rotation:{y:yaw}},crowns:[{x:3,z:0}],supper:0,
        speaker:scene==='lane'?{pos:{x:4,z:0},chat:0}:null
      };
      if(scene==='home'){
        state.supper=1;
        state.listener.position={x:-31,z:108.275};
      }
      const button=document.createElement('button');
      const ambience=createAmbience({button,getState:()=>state});
      dispatchEvent(new Event('pointerdown'));
      ambience.update(.05);
      const paused=ctx.suspend(.8);
      const rendering=ctx.startRendering();
      await paused;
      ambience.update(.05);
      await ctx.resume();
      const buffer=await rendering;
      return [0,1].map(i=>{
        const data=buffer.getChannelData(i);
        return Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length);
      });
    },{scene,yaw});
    await page.close();
    return result;
  };
  const lane=await render('lane'), reverse=await render('lane',Math.PI);
  const summer=await render('summer'), rain=await render('rain'), home=await render('home');
  console.log({lane,reverse,summer,rain,home});
  assert.ok(lane[1]>lane[0]*2 && lane[1]>.0001 && reverse[0]>reverse[1]*2);
  assert.ok(summer[1]>summer[0] && summer[1]>.0001 && rain.every(x=>x===0));
  assert.ok(home[0]>home[1]*2 && home[0]>.0001);
} finally {await browser?.close();await server.close()}
