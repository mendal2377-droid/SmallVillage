import * as T from 'three';

const {sin,cos,PI}=Math;
const {smoothstep,damp,degToRad}=T.MathUtils;

// A handful of fork-tailed silhouettes, each banking and gliding between wing beats.
function swallows(scene){
  const vertices=[];
  const wing=new T.BufferGeometry();
  for(const s of [-1,1]){
    vertices.push(0,0,-.08,s*.15,.025,-.03,s*.06,0,.03,
      s*.06,0,.03,s*.15,.025,-.03,s*.31,0,.095,
      0,0,-.08,s*.06,0,.03,0,0,.12,
      0,0,.03,s*.068,0,.22,0,0,.11);
  }
  const pos=new T.Float32BufferAttribute(vertices,3);
  wing.setAttribute('position',pos);
  const flock=new T.InstancedMesh(wing,new T.MeshBasicMaterial({color:0x493345,side:T.DoubleSide}),7);
  flock.name='Swallows over wheat';flock.frustumCulled=false;flock.visible=false;
  scene.add(flock);
  const bird=new T.Object3D();
  return {hide(){flock.visible=false;},update(time,anchor,angle){
    const t=time%32;
    flock.visible=t<16;
    if(!flock.visible)return;
    for(let i=0;i<pos.count;i++){
      const x=Math.abs(vertices[3*i]);
      if(x>.1)pos.setY(i,vertices[3*i+1]+x*.64*sin(time*24)*smoothstep(sin(time*3),-.65,.4));
    }
    pos.needsUpdate=true;
    for(let i=0;i<flock.count;i++){
      const drift=5.1*t-32-i*1.35;
      const depth=19+4*sin(i*3.9)+2*sin(t*.51+i);
      bird.position.set(anchor.x-depth*sin(angle)+drift*cos(angle),4.3+1.6*sin(i*1.7)+.52*cos(t*1.3+i),
        anchor.z-depth*cos(angle)-drift*sin(angle));
      bird.rotation.set(.08*cos(t+i),angle-PI/2,.27*sin(t*1.5+i),'YXZ');
      bird.updateMatrix();flock.setMatrixAt(i,bird.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  }};
}

export function createWheatEvening(api,climate,audio){
  const flock=swallows(api.scene);
  const from=new T.Vector3(),initial=new T.Quaternion(),eye=new T.Vector3(),look=new T.Vector3();
  const base=new T.Vector3(),sunward=new T.Vector3(),side=new T.Vector3();
  let elapsed=0,low=false,blend=0,angle=0,nextGust=0,sunset=false,fade=0;
  function line(zh,en){
    api.say(zh,en);fade=elapsed+5.5;
    document.body.dataset.wheat='listening';
  }
  function fair(){
    const s=climate.state;
    return api.month()===5 && !s.override && ['clear','cloudy'].includes(s.weather);
  }
  return {
    id:'wheat',icon:'☀',zh:'看麦浪',en:'Watch the sunset',stopLabel:'回去 · Leave',pauseWalk:true,priority:5,
    available(){
      const {x,z}=api.player.position,s=climate.state;
      return fair() && s.hour>=17 && s.sun.el>0 && api.crops.fieldAt(x,z)==='wheat-maize' && !api.crops.onRoad(x,z);
    },
    start(){
      from.copy(api.camera.position);initial.copy(api.camera.quaternion);
      base.copy(api.player.position);base.y=api.walk.feet;
      // The forward axis is -Z and solar azimuth increases towards +X.
      api.crops.sunsetView(base);
      angle=-degToRad(climate.state.sun.az);
      elapsed=blend=0;low=sunset=false;nextGust=2;
      api.action('俯身 · Among the wheat');
      line('风从田那头，一直跑到我脚边。','The wind ran all the way across the field to my feet.');
    },
    press(){
      low=!low;
      api.action(low?'抬头 · Sunset':'俯身 · Among the wheat');
    },
    update(dt){
      if(!fair() || climate.state.hour<16){api.finish();return;}
      const last=elapsed;elapsed+=dt;
      blend=damp(blend,low?1:0,2.2,dt);
      const sun=climate.state.sun;
      angle=damp(angle,-degToRad(sun.az),1.6,dt);
      if(elapsed>=nextGust){api.breeze();nextGust=elapsed+10+Math.random()*6;}
      if(last<5 && elapsed>=5)api.record('wheat',old=>({...old,watched:true}));
      if(!sunset && sun.el<0){
        sunset=true;
        line('太阳下去了，麦穗上还留着一点亮。','The sun was gone. A little light stayed on the wheat.');
        api.record('wheat',()=>({watched:true,sunset:true}));
      }
      if(last<fade && elapsed>=fade){api.say('');document.body.dataset.wheat='quiet';}
      if(last%32<6 && elapsed%32>=6 && sun.el> -3)audio()?.fieldCall();
      if(sun.el> -3)flock.update(elapsed,base,angle);else flock.hide();
    },
    posture(rig,t){
      const delta=angle-api.walk.yaw;
      rig.root.rotation.y=api.walk.yaw+Math.atan2(sin(delta),cos(delta))*smoothstep(elapsed,0,1.3);
      rig.parts.head.rotation.y=.12*sin(t*.59);
      rig.parts['arm R'].rotation.z=.22+.09*sin(t*1.33);
    },
    camera(camera){
      const settle=smoothstep(elapsed,0,2.2);
      const wide=smoothstep(camera.aspect,.6,1.6);
      sunward.set(-sin(angle),0,-cos(angle));side.set(cos(angle),0,-sin(angle));
      const offset=.56+.57*wide;
      eye.copy(base).addScaledVector(sunward,-3.36+3.69*blend).addScaledVector(side,offset);
      eye.y+=1.99-.92*blend;
      look.copy(eye).addScaledVector(sunward,10).addScaledVector(side,-1.02*(1-blend));
      look.y+=.21+Math.max(0,climate.state.sun.el)*.066-.19*blend;
      camera.position.copy(eye);camera.lookAt(look);
      camera.quaternion.slerp(initial,1-settle);
      camera.position.lerpVectors(from,eye,settle);
    },
    stop(){api.crops.sunsetView(null);flock.hide();delete document.body.dataset.wheat;}
  };
}
