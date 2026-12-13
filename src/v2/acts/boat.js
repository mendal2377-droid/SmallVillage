import * as THREE from 'three';
import {nearestPond, inside, smoothCamera} from './common.js';
import {makeToon} from '../toon.js';

// The long axis of the folded page is local X. Both sides share the keel.
function foldedPage() {
  const points=[], colors=[];
  function panel(hex,a,b,c) {
    points.push(...a,...b,...c);
    const rgb=new THREE.Color(hex).toArray();
    colors.push(...rgb,...rgb,...rgb);
  }
  const bow=[.39,.185,0], stern=[-.39,.185,0], crest=[0,.30,0];
  for(const side of [-1,1]){
    const l=[-.22,0,.073*side], r=[.22,0,.073*side], lip=[0,.115,.147*side];
    panel(0xe7be83,l,r,lip);
    panel(0xffebbb,l,lip,stern);
    panel(0xfff4d7,r,bow,lip);
    panel(0xe2b574,stern,lip,[-.14,.072,0]);
    panel(0xf4d9a2,bow,[.14,.072,0],lip);
    panel(0xffefca,[-.17,.055,0],crest,[0,.06,.083*side]);
    panel(0xffda93,[.17,.055,0],[0,.06,.083*side],crest);
    // Red ruled margin, tucked into each fold.
    for(const end of [-1,1]){
      const tip=end>0?bow:stern;
      const foot=end>0?r:l;
      const point=(a,b)=>tip.map((n,i)=>n*(1-a-b)+lip[i]*a+foot[i]*b+(i===2?side*.001:0));
      const A=point(.07,.085), B=point(.87,.085), C=point(.82,.126), D=point(.07,.126);
      panel(0xc64d36,A,B,C);panel(0xc64d36,A,C,D);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const mat=makeToon({kind:'color',weather:false});
  mat.vertexColors=true;
  const mesh=new THREE.Mesh(g,mat);
  mesh.name='A folded letter';
  return mesh;
}

export function createBoat(api){
  const world=new THREE.Group(), boat=foldedPage(), cam=smoothCamera();
  world.visible=false;
  world.add(boat);
  api.scene.add(world);
  // A broken wash of ochre under the keel, with a darker waterline.
  const wash=document.createElement('canvas');
  wash.width=256; wash.height=96;
  const paint=wash.getContext('2d');
  for(let i=0;i<45;i++){
    const t=i/45;
    const w=(1-t*.65)*(68+Math.sin(i*2.8)*18);
    paint.fillStyle=i%4===0?'#ffe1a43b':'#dcb68785';
    paint.fillRect(128-w+Math.sin(i)*6,46+i,w*2,1.8);
  }
  const shade=paint.createRadialGradient(128,45,4,128,45,109);
  shade.addColorStop(0,'#43311fcc'); shade.addColorStop(1,'#59463600');
  paint.save();paint.translate(0,34);paint.scale(1,.24);
  paint.fillStyle=shade;paint.fillRect(0,-70,256,235);paint.restore();
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(.91,.57).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(wash),transparent:true,depthWrite:false}));
  world.add(shadow);
  const rings=[0,1,2].map(()=>{
    const m=new THREE.Mesh(new THREE.RingGeometry(.95,1,48).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:0xfff6cf,transparent:true,depthWrite:false}));
    m.visible=false;
    world.add(m);
    return m;
  });
  const origin=new THREE.Vector3(), side=new THREE.Vector3(), normal=new THREE.Vector3();
  const pos=new THREE.Vector3(), look=new THREE.Vector3(), next=new THREE.Vector3();
  let edge, age, glide, speed, launched, ringIndex, lastPush, ripple, yaw;
  const bank=()=>{
    if([12,1,2].includes(api.month()) || api.fishing.journalOpen)return null;
    const p=api.player.position;
    const b=nearestPond(api.village.data,p.x,p.z);
    if(!b || b.inside || b.e.d>4.5)return null;
    const test=b.e.p.clone().addScaledVector(b.e.n,2.2);
    return inside([test.x,test.z],b.P.outline)?b:null;
  };
  function wake(){
    const r=rings[ringIndex++%rings.length];
    r.position.copy(boat.position);
    r.position.y=edge.P.water+.019;
    r.userData.since=age;
    r.visible=true;
  }
  return {
    id:'boat', icon:'✉', zh:'放纸船', en:'Paper boat', pauseWalk:true, priority:4,
    available:()=>Boolean(bank()),
    start(){
      edge=bank();
      if(!edge){api.finish();return;}
      normal.copy(edge.e.n);
      side.set(-normal.z,0,normal.x);
      origin.copy(edge.e.p).addScaledVector(normal,2.2).setY(edge.P.water);
      yaw=Math.atan2(-side.z,side.x);
      boat.position.copy(origin);
      age=glide=ringIndex=speed=0;
      lastPush=-10; ripple=0;
      launched=false;
      world.visible=true;
      cam.reset();
      document.body.dataset.boat='ready';
      api.say('把信折成一只船。','A letter, folded into a boat.');
      api.action('放手 · Let go');
    },
    press(){
      if(age-lastPush<.65)return;
      lastPush=age;
      if(!launched){
        launched=true;
        document.body.dataset.boat='drift';
        api.say('小船，替我去看看那年夏天。','Little boat, go back to that summer for me.');
        api.action('吹一口气 · Blow');
        api.record('boat',()=>({month:api.month()}));
      }
      speed=.86;
      wake();
      api.breeze();
    },
    release(){},
    update(dt){
      age+=dt;
      if([12,1,2].includes(api.month())){api.finish();return;}
      if(launched){
        speed*=Math.exp(-1.15*dt);
        glide+=dt*(.15+.14*api.wind()+speed);
        // Settle into a small eddy instead of travelling through the far bank.
        const d=6*(1-Math.exp(-glide/6));
        next.copy(origin).addScaledVector(normal,d)
          .addScaledVector(side,.45*Math.sin(d*.85)+.14*Math.sin(age*.63));
        if(inside([next.x,next.z],edge.P.outline))boat.position.copy(next);
        if((ripple-=dt)<=0){wake();ripple=1.05;}
      }
      boat.position.y=origin.y+.01+.009*Math.sin(age*3.4);
      boat.rotation.set(.06*Math.sin(age*2.9),yaw+.23*Math.sin(age*.72)+speed*.3,.035*Math.sin(age*2.25),'YXZ');
      shadow.position.copy(boat.position).y=origin.y+.012;
      shadow.rotation.y=boat.rotation.y;
      shadow.scale.z=1+.11*Math.sin(age*3.4);
      for(const r of rings)if(r.visible){
        const u=(age-r.userData.since)/2.5;
        r.visible=u<1;
        r.scale.set(.26+.55*u,1,.12+.52*u);
        r.rotation.y=boat.rotation.y;
        r.material.opacity=.67*(1-u)**1.5;
      }
    },
    camera(camera,dt){
      const narrow=camera.aspect<1;
      pos.copy(boat.position).addScaledVector(normal,narrow?-1.95:-1.52).addScaledVector(side,-.43);
      pos.y=origin.y+(narrow?.96:.70);
      look.copy(boat.position).addScaledVector(normal,.17);
      look.y=origin.y+.12;
      cam.update(camera,pos,look,dt,3.5);
    },
    stop(){
      world.visible=false;
      for(const r of rings)r.visible=false;
      delete document.body.dataset.boat;
    },
  };
}
