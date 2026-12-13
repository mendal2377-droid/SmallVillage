import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera} from 'three';
import {createWalkController} from '../src/walk.js';
import {createFollowCamera} from '../src/v2/creatures.js';
globalThis.window=new EventTarget();
globalThis.document=new EventTarget();
const canvas=new EventTarget(); canvas.focus=()=>{};
const {nav}=JSON.parse(readFileSync('public/models/v2/village.json','utf8'));
for(const fps of [60,24,12]){
  const eye=new PerspectiveCamera(),view=new PerspectiveCamera(),dt=1/fps;
  const walk=createWalkController(eye,canvas,()=>{},{smooth:true});
  walk.enter({...nav,spawn:[-33.3,1.85,106.8],yaw:0});
  const follow=createFollowCamera(view,walk);
  follow.update(eye,dt,true);
  let largest=0,turn=0;
  function travel(key,axis,to,height){
    const sign=Math.sign(to-eye.position[axis]);
    walk.input(key,true);
    for(let i=0;i<fps*10;i++){
      const before=view.position.clone(),q=view.quaternion.clone();
      walk.update(dt);
      follow.update(eye,dt);
      largest=Math.max(largest,before.distanceTo(view.position));
      turn=Math.max(turn,q.angleTo(view.quaternion));
      if((eye.position[axis]-to)*sign>=0)break;
    }
    walk.input(key,false);
    assert.ok(Math.abs(eye.position[axis]-to)<.18,key+' blocked at '+eye.position.toArray());
    assert.ok(Math.abs(walk.feet-height)<.03,'wrong elevation '+walk.feet);
  }
  travel('left','x',-34.87,.42);
  travel('forward','z',102.3,2.08);
  travel('left','x',-36.26,2.08);
  travel('back','z',106.7,3.74);
  travel('back','z',111,3.74);
  travel('forward','z',102.3,2.08);
  travel('right','x',-34.87,2.08);
  travel('back','z',106.7,.42);
  const assisted=createWalkController(eye,canvas,()=>{},{smooth:true,stairAssist:true});
  for(const up of [true,false])for(const offset of [-.38,0,.38])for(const yaw of [-.18,0,.18]){
    assisted.enter({...nav,spawn:[(up?-34.87:-36.26)+offset,(up?.42:3.74)+1.65,106.7],yaw});
    if(up)assisted.input('forward',true);else assisted.setStick(0,1);
    for(let i=0;i<fps*11;i++){
      assisted.update(dt);
      if(eye.position.z>106.5 && Math.cos(assisted.yaw)<-.95)break;
    }
    assert.ok(Math.abs(assisted.feet-(up?3.74:.42))<.01,'assisted '+eye.position.toArray());
    assert.ok(eye.position.z>106.5);
  }
  console.log({fps,largest,turn});
  assert.ok(largest<dt*10 && turn<dt*3);
}
