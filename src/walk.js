import * as THREE from 'three';
import {inCoastWater} from './coast-layout.js';

// A grounded camera with a small circular footprint. Axis separation lets it slide along walls.
// The same floor/collision queries serve vehicles and thrown toys while the game layer is active.
export function createWalkController(camera, canvas, onChange, {smooth = false, stairAssist = false} = {}) {
  let enabled=false, paused=false, driving=false, nav, boxes=[], yaw=0, pitch=0, drag=null, feet=0, sensitivity=1, captureMouse=false;
  const eyeHeight=1.65, maxStep=.26;let activityPace=1;
  const keys=new Set(), touches=new Set(), dynamic=new Map();
  const radius=.16;
  let stickX=0, stickY=0, vx=0, vz=0;
  let bend=null, flights=[], manualTurn=false;
  function clearInput(){bend=null;manualTurn=false;stickX=stickY=vx=vz=0;keys.clear();touches.clear();drag=null;}
  function tightSpace(){return feet>1||(nav?.surfaces||[]).some(s=>s.rise&&camera.position.x>=s.rect[0]&&camera.position.x<=s.rect[2]&&camera.position.z>=s.rect[1]&&camera.position.z<=s.rect[3]);}
  // Blend through the approach and the shared landing of steep indoor flights.
  // A gentle bridge ramp should never change the camera.
  function stairBlend(){
    const {x,z}=camera.position;
    let nearest=Infinity;
    for(const s of nav?.surfaces||[]){
      if(!s.rise)continue;
      const [l,n,r,b]=s.rect;
      if(Math.abs(s.rise)<.4*(s.axis==='x'?r-l:b-n))continue;
      const u=THREE.MathUtils.clamp(s.axis==='x'?(x-l)/(r-l):(z-n)/(b-n),0,1);
      const dy=Math.abs(feet-s.height-u*s.rise);
      if(dy>.6)continue;
      nearest=Math.min(nearest,Math.hypot(Math.max(l-x,0,x-r),Math.max(n-z,0,z-b)));
    }
    return 1-THREE.MathUtils.smoothstep(nearest,.35,2.15);
  }
  // The home flights share a north landing. Steer through two quarter
  // circles while walking straight ahead. Normal collisions still apply.
  function guideLanding(forward,strafe,dt,speed){
    if(flights.length!==2)return;
    const {x,z}=camera.position;
    const [west,east]=flights;
    const edge=east.rect[1];
    if(z>east.rect[3]+1)manualTurn=false;
    if(Math.abs(strafe)>.15||forward<0){if(bend)manualTurn=true;bend=null;return;}
    if(manualTurn||forward<=0)return;
    // Ease toward the flight centre so small approach angles don't carry
    // the child off the lower treads or into the divider.
    if(!bend && Math.cos(yaw)>.93 && z>edge+.13 && z<=east.rect[3]+1){
      const lane=flights.find(s=>x>=s.rect[0]&&x<=s.rect[2]);
      if(!lane)return;
      const progress=Math.min(1,(z-edge)/(lane.rect[3]-edge));
      if(Math.abs(feet-lane.height-progress*lane.rise)>.26)return;
      const error=x-(lane.rect[0]+lane.rect[2])/2;
      const desired=THREE.MathUtils.clamp(error*1.35,-.32,.32);
      const delta=desired-yaw;
      yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-9*dt));
      camera.rotation.set(pitch,yaw,0,'YXZ');
      return;
    }
    if(!bend){
      if(z>edge+.13||z<edge-.22||Math.abs(feet-east.height)>.15||Math.cos(yaw)<.93)return;
      const from=flights.find(s=>x>=s.rect[0]&&x<=s.rect[2]);
      if(!from)return;
      const to=from===east?west:east;
      bend={sign:from===east?1:-1,target:(to.rect[0]+to.rect[2])/2};
    }
    const {sign,target}=bend;
    const angle=Math.atan2(Math.sin(yaw),Math.cos(yaw))*sign;
    const radius=.56, step=speed*dt/radius;
    const goal=(x-target)*sign>radius && angle<=Math.PI/2+.001?Math.PI/2:Math.PI;
    const next=Math.min(goal,angle+step);
    yaw+=sign*(next-angle);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    if(next>=Math.PI-.0001)bend=null;
  }
  function look(dx,dy){if(bend && Math.abs(dx)>1){bend=null;manualTurn=true;}
    const rate=(tightSpace()?.0015:.002)*sensitivity;yaw-=THREE.MathUtils.clamp(dx,-160,160)*rate;pitch=THREE.MathUtils.clamp(pitch-THREE.MathUtils.clamp(dy,-160,160)*rate,-1.15,1.15);if(!driving)camera.rotation.set(pitch,yaw,0,'YXZ');}
  function floorAt(x,z,level=feet,step=maxStep){
    const candidates=[nav.ground ?? .2];
    for(const surface of nav.surfaces||[]){
      const [x0,z0,x1,z1]=surface.rect;
      if(x<x0||x>x1||z<z0||z>z1)continue;
      const t=surface.axis==='x'?(x-x0)/(x1-x0):(z-z0)/(z1-z0);
      candidates.push(surface.height+(surface.rise||0)*t);
    }
    // Only take a reachable surface; never drop through an upper floor or jump up a storey.
    return candidates.filter(h=>Math.abs(h-level)<=step).sort((a,b)=>b-a)[0];
  }
  function inWater(x,z,r=radius){
    if(inCoastWater(nav,x,z,r))return true;
    if((nav.bridges||[]).some(([x0,z0,x1,z1])=>x>=x0&&x<=x1&&z>=z0&&z<=z1))return false;
    return (nav.waterZones||[]).some(zone=>{
      if(zone.shape==='ellipse')return ((x-zone.center[0])/(zone.radius[0]+r))**2+((z-zone.center[1])/(zone.radius[1]+r))**2<1;
      const [x0,z0,x1,z1]=zone.rect;return x>x0-r&&x<x1+r&&z>z0-r&&z<z1+r;
    });
  }
  function hitBox(list,x,z,low,high,r,skip){
    return list.find(b=>{
      if(skip&&b.owner===skip)return false;
      if(b.high<=low||b.low>=high)return false;
      const localX=b.c*(x-b.cx)-b.s*(z-b.cz),localZ=b.s*(x-b.cx)+b.c*(z-b.cz);
      const dx=Math.max(0,Math.abs(localX)-b.hx),dz=Math.max(0,Math.abs(localZ)-b.hz);
      return dx*dx+dz*dz<r*r;
    });
  }
  // Solid geometry between world heights low and high within r of (x,z); water and bounds count as solid.
  // A coarse grid over the static boxes so a query only tests the boxes nearby (thousands in the 2027 village).
  const CELL=8;let grid=new Map(),stamp=0;
  function indexBoxes(){grid=new Map();for(const b of boxes){const R=Math.hypot(b.hx,b.hz);for(let gx=Math.floor((b.cx-R)/CELL);gx<=Math.floor((b.cx+R)/CELL);gx++)for(let gz=Math.floor((b.cz-R)/CELL);gz<=Math.floor((b.cz+R)/CELL);gz++){const k=gx*100003+gz;let c=grid.get(k);if(!c)grid.set(k,c=[]);c.push(b);}}}
  function nearBoxes(x,z,r){stamp++;const out=[];for(let gx=Math.floor((x-r)/CELL);gx<=Math.floor((x+r)/CELL);gx++)for(let gz=Math.floor((z-r)/CELL);gz<=Math.floor((z+r)/CELL);gz++){const c=grid.get(gx*100003+gz);if(c)for(const b of c)if(b.q!==stamp){b.q=stamp;out.push(b);}}return out;}
  function solidAt(x,z,low,high,r=radius,skip){
    const [xmin,zmin,xmax,zmax]=nav.bounds;
    if(x<xmin+r||x>xmax-r||z<zmin+r||z>zmax-r)return true;
    if(low<(nav.ground??.2)+.5&&inWater(x,z,r))return true;
    return Boolean(hitBox(nearBoxes(x,z,r),x,z,low,high,r,skip)||(dynamic.size&&hitBox([...dynamic.values()],x,z,low,high,r,skip)));
  }
  function blocked(x,z,height){return solidAt(x,z,height+.04,height+eyeHeight+.08);}
  function move(dx,dz){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.06));
    for(let i=0;i<steps;i++){
      for(const [ax,az] of [[dx/steps,0],[0,dz/steps]]){
        const x=camera.position.x+ax,z=camera.position.z+az,height=floorAt(x,z);
        if(height!==undefined&&!blocked(x,z,height)){feet=height;camera.position.x=x;camera.position.z=z;}
      }
    }
  }
  function axis(){
    return {
      forward:Number(keys.has('KeyW')||keys.has('ArrowUp')||touches.has('forward'))-Number(keys.has('KeyS')||keys.has('ArrowDown')||touches.has('back')),
      strafe:Number(keys.has('KeyD')||keys.has('ArrowRight')||touches.has('right'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')||touches.has('left')),
      fast:keys.has('ShiftLeft')||keys.has('ShiftRight')||touches.has('fast'),brake:keys.has('Space')||touches.has('brake'),
      descend:keys.has('ControlLeft')||keys.has('ControlRight')||touches.has('descend'),
    };
  }
  const codes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','ControlLeft','ControlRight'];
  window.addEventListener('keydown',e=>{
    if(!enabled||paused||e.target.closest?.('input,textarea,select'))return;
    if(codes.includes(e.code)){e.preventDefault();keys.add(e.code);}
    if(e.code==='Escape'){clearInput();if(document.pointerLockElement===canvas)document.exitPointerLock();}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',clearInput);
  document.addEventListener('visibilitychange',clearInput);
  document.addEventListener('pointerlockchange',clearInput);
  canvas.addEventListener('pointerdown',e=>{
    if(!enabled||paused||e.pointerType==='mouse'&&e.button===2)return;
    canvas.focus({preventScroll:true});
    if(captureMouse&&e.pointerType==='mouse' && !document.pointerLockElement){
      try{canvas.requestPointerLock?.()?.catch(()=>{});}catch{}
    }
    if(!document.pointerLockElement){drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId);}catch{/* Pointer lock can acquire the mouse before pointer capture completes. */}}
  });
  canvas.addEventListener('pointermove',e=>{
    if(!enabled||paused||document.pointerLockElement===canvas||drag?.id!==e.pointerId)return;
    look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
  });
  function endLook(e){if(drag?.id===e.pointerId)drag=null;}
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,endLook);
  window.addEventListener('pointerup',endLook);
  document.addEventListener('mousemove',e=>{if(enabled&&!paused&&document.pointerLockElement===canvas)look(e.movementX,e.movementY);});
  return {
    get enabled(){return enabled;},get paused(){return paused;},get nav(){return nav;},
    get yaw(){return yaw;},get pitch(){return pitch;},eyeHeight,
    get driving(){return driving;},set driving(value){driving=value;if(!value){feet=camera.position.y-eyeHeight;camera.rotation.set(pitch,yaw,0,'YXZ');}},
    get feet(){return feet;},get careful(){return tightSpace();},get stairs(){return stairBlend();},
    setLookOptions(options){if(options.sensitivity!==undefined)sensitivity=THREE.MathUtils.clamp(Number(options.sensitivity)||1,.3,1.5);if(options.captureMouse!==undefined){captureMouse=Boolean(options.captureMouse);if(!captureMouse&&document.pointerLockElement===canvas)document.exitPointerLock();}},
    levelLook(){pitch=0;camera.rotation.set(0,yaw,0,'YXZ');},
    axis,floorAt,solidAt,inWater,
    setActivityPace(value){activityPace=THREE.MathUtils.clamp(value,.3,1);},
    // Moving props (vehicles) register oriented boxes in the same shape as the exported colliders.
    setDynamic(id,box){if(box)dynamic.set(id,box);else dynamic.delete(id);},
    place(x,y,z,lookYaw=yaw,lookPitch=0){bend=null;manualTurn=false;camera.position.set(x,y,z);feet=y-eyeHeight;yaw=lookYaw;pitch=lookPitch;camera.rotation.set(pitch,yaw,0,'YXZ');},
    standAt(x,z,feet){const height=floorAt(x,z,feet,.6);return height!==undefined&&!blocked(x,z,height)?height:undefined;},
    enter(data){nav=data;
      flights=stairAssist?(nav.surfaces||[]).filter(s=>s.axis==='z'&&Math.abs(s.rise)>1).sort((a,b)=>a.rect[0]-b.rect[0]):[];
      boxes=nav.boxes.map(([cx,cz,hx,hz,a,low=-100,high=100])=>({cx,cz,hx,hz,c:Math.cos(a),s:Math.sin(a),low,high}));indexBoxes();enabled=true;paused=false;driving=false;clearInput();yaw=nav.yaw||0;pitch=nav.pitch||0;camera.position.fromArray(nav.spawn);feet=camera.position.y-eyeHeight;camera.rotation.set(pitch,yaw,0,'YXZ');camera.fov=64;camera.near=.04;camera.updateProjectionMatrix();canvas.focus({preventScroll:true});onChange(true);},
    exit(){enabled=false;driving=false;clearInput();if(document.pointerLockElement===canvas)document.exitPointerLock();onChange(false);},
    pause(value){paused=value;if(value){clearInput();if(document.pointerLockElement===canvas)document.exitPointerLock();}},
    setStick(x,y){
      if(!enabled||paused)return;
      const m=Math.hypot(x,y), gain=m>.14 ? Math.min(1,(m-.14)/.86)/m : 0;
      stickX=x*gain; stickY=y*gain;
    },
    input(direction,pressed){if(!enabled||paused)return;if(pressed)touches.add(direction);else touches.delete(direction);},
    reset(){if(enabled)this.enter(nav);},
    update(dt){
      if(!enabled||paused||driving)return;
      let {forward,strafe,fast}=axis();
      const analog=Math.hypot(stickX,stickY);
      if(analog){strafe=stickX;forward=stickY;}
      const length=Math.hypot(forward,strafe);
      if(smooth && length){
        const pace=analog ? (analog<.7 ? 2*analog/.7 : 2+1.8*(analog-.7)/.3) : fast?3.8:2;
        const limit=tightSpace()?1.15:THREE.MathUtils.lerp(3.8,1.15,stairBlend());
        const speed=Math.min(pace,activityPace<1?2*activityPace:limit)/length;
        if(stairAssist)guideLanding(forward,strafe,Math.min(dt,.1),speed*length);
        const x=(strafe*Math.cos(yaw)-forward*Math.sin(yaw))*speed;
        const z=(-forward*Math.cos(yaw)-strafe*Math.sin(yaw))*speed;
        const step=Math.min(dt,.1);
        // Integrate exponential acceleration over the frame. Stop on release for precise footing.
        const rate=vx*x+vz*z<0 ? 32 : 19;
        const blend=1-Math.exp(-rate*step);
        move(x*step+(vx-x)*blend/rate,z*step+(vz-z)*blend/rate);
        vx+=(x-vx)*blend; vz+=(z-vz)*blend;
      }else if(!length){vx=vz=0;}
      else if(length){const speed=(activityPace<1?2*activityPace:tightSpace()?1.15:fast?3.8:2)*Math.min(dt,.1)/length;
      move((strafe*Math.cos(yaw)-forward*Math.sin(yaw))*speed,(-forward*Math.cos(yaw)-strafe*Math.sin(yaw))*speed);}
      // Collision follows the actual floor; the eye eases over stair treads and landings.
      camera.position.y=THREE.MathUtils.damp(camera.position.y,feet+eyeHeight,14,Math.min(dt,.1));
    }
  };
}
