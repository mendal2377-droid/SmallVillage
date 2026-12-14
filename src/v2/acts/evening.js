import * as THREE from 'three';
import {smoothCamera, toon} from './common.js';

function bambooChair(){
  const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,7),toon(0xffffff),48);
  const up=new THREE.Vector3(0,1,0), brush=new THREE.Object3D();
  poles.count=0;
  function rod(a,b,r=.023,c=0xca934d){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    brush.position.lerpVectors(start,end,.5);
    brush.scale.set(r,start.distanceTo(end),r);
    brush.quaternion.setFromUnitVectors(up,end.sub(start).normalize());
    brush.updateMatrix();
    poles.setMatrixAt(poles.count,brush.matrix);
    poles.setColorAt(poles.count++,new THREE.Color(c));
  }
  for(const x of [-.23,.23]){
    rod([x,0,-.2],[x,.51,-.2]);
    rod([x,0,.19],[x,.81,.29]);
    rod([x,.51,-.23],[x,.51,.26]);
    rod([x,.13,-.2],[x,.13,.21],.015);
    for(const z of [-.2,.23])rod([x,.305,z],[x,.34,z],.029,0x71442a);
  }
  for(const z of [-.2,.23])rod([-.25,.32,z],[.25,.32,z]);
  for(let i=-8;i<=8;i++)rod([i*.025,.35,-.21],[i*.025,.35,.23],.013,i%2?0xe7b964:0xdba657);
  for(let i=-4;i<=4;i++)rod([i*.048,.35,.23],[i*.048,.79,.28],.018,0xe3b66e);
  rod([-.26,.8,.29],[.26,.8,.29],.03);
  poles.position.set(-54.98,.1,96.48);
  poles.rotation.y=.44;
  return poles;
}

export function fireflyLights(count){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),wash=ctx.createRadialGradient(32,32,0,32,32,32);
  wash.addColorStop(0,'#ffffef');wash.addColorStop(.12,'#fffdbb');
  wash.addColorStop(.21,'#edff7477');wash.addColorStop(1,'#edff6400');
  ctx.fillStyle=wash;ctx.fillRect(0,0,64,64);
  const dots=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}),count);
  dots.frustumCulled=false;
  return dots;
}

export function createEvening(api,people,hour,audio){
  const group=new THREE.Group(),chair=bambooChair();
  group.name='Summer by the red door';
  group.add(chair);
  group.visible=false;
  api.scene.add(group);
  const panes=new THREE.InstancedMesh(new THREE.PlaneGeometry(.35,.56),
    new THREE.MeshBasicMaterial({color:0xffbd75,transparent:true,depthWrite:false,side:THREE.DoubleSide}),8);
  const matrix=new THREE.Matrix4(),scale=new THREE.Vector3();
  for(let i=0;i<8;i++)panes.setMatrixAt(i,matrix.makeTranslation(-56.585+i%4*.39,1.44+Math.floor(i/4)*.62,97.795));
  group.add(panes);
  const dots=fireflyLights(32);
  group.add(dots);
  const grandpa=people.byId('grandpa'),cam=smoothCamera();
  const eye=new THREE.Vector3(-54.98,1.04,96.36),look=new THREE.Vector3();
  let age=0,time=0,watch=false,tune=1,buzz=12;
  const season=()=>api.month()>=6 && api.month()<=8 && hour()>=18.5 && hour()<21.5 && !api.wet();
  function turn(){
    grandpa.seatedVisitor=document.body.dataset.evening=watch?'lane':'fan';
    api.action(watch?'转过头 · Grandpa':'看萤火虫 · Fireflies');
  }
  return {
    id:'evening',icon:'🌙',zh:'乘凉',en:'Sit outside',priority:8,pauseWalk:true,
    available(){
      return season() && grandpa.shown && api.player.position.z<97.93 &&
        chair.position.distanceToSquared(api.player.position)<23;
    },
    always(dt){
      const near=season() && api.walk.enabled && chair.position.distanceToSquared(api.player.position)<32*32;
      if(group.visible!==near){
        group.visible=near;
        api.walk.setDynamic('summer chair',near?{cx:-54.98,cz:96.48,hx:.23,hz:.22,c:Math.cos(.44),s:Math.sin(.44),low:.1,high:.93}:null);
      }
      if(!near)return;
      time+=dt;
      panes.material.opacity=.55+.05*Math.sin(time*4)+.028*Math.sin(time*11);
      for(let i=0;i<dots.count;i++){
        const a=i*2.39996;
        const x=-60+Math.sin(a)*4.8+Math.cos(time*.51+a)*.57;
        const z=90+Math.cos(a)*1.76+Math.sin(time*.67+a)*.48;
        const y=.84+.36*Math.sin(a*8+time*.71)+.17*Math.cos(time*1.3+a);
        const r=.218*Math.max(0,Math.sin(a+time*(1.15+.026*i)))**1.4;
        matrix.makeRotationFromQuaternion(api.camera.quaternion).scale(scale.setScalar(r));
        matrix.setPosition(x,y,z);
        dots.setMatrixAt(i,matrix);
      }
      dots.instanceMatrix.needsUpdate=true;
      if((tune-=dt)<0){audio()?.eveningSound('tv');tune=32+Math.random()*14;}
    },
    start(){
      age=0;watch=false;buzz=12;cam.reset();turn();
      api.say('来，坐这儿，有风。','Sit here. There’s a breeze.');
    },
    press(){
      watch=!watch;
      turn();
      if(watch)api.breeze();
    },
    update(dt){
      if(!season() || !grandpa.shown){api.finish();return;}
      const prev=age;
      age+=dt;
      if(prev<5 && age>=5){
        api.say('再坐一会儿，就一会儿。','Just one more minute.');
        api.record('evening',()=>({month:api.month()}));
      }
      if(prev<11 && age>=11)api.say('');
      if((buzz-=dt)<0){audio()?.eveningSound('buzz');buzz=38+Math.random()*24;}
    },
    camera(camera,dt){
      api.life.child.root.visible=false;
      eye.y=1.04+.43*Math.exp(-age*3);
      if(watch)look.set(-59.5,1.24,90);
      else look.set(-56.35,1.03,97.18);
      cam.update(camera,eye,look,dt,2.6);
    },
    stop(){grandpa.seatedVisitor=null;delete document.body.dataset.evening;},
  };
}
