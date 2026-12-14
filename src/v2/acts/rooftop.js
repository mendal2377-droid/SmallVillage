import * as T from 'three';
import {toon} from './common.js';

const seat=new T.Vector3(-35.52,3.75,112.52), facing=2.14;
const ease=T.MathUtils.smoothstep;

export function summerMat(at=seat,yaw=facing){
  const mat=new T.InstancedMesh(new T.BoxGeometry(),toon(0xffffff),96);
  const brush=new T.Object3D();
  mat.count=0;
  function strip(x,y,z,w,d,c){
    brush.position.set(x,y,z);
    brush.scale.set(w,.012,d);
    brush.updateMatrix();
    mat.setMatrixAt(mat.count,brush.matrix);
    mat.setColorAt(mat.count++,new T.Color(c));
  }
  strip(0,0,-.18,1.26,1.86,0x985032);
  for(let i=0;i<80;i++)strip(0,.009,-1.06+i*.0222,1.18,.022,i%3?0xdbb479:0xc19657);
  for(const s of [-1,1])for(const x of [.48,.52])strip(s*x,.016,-.18,.017,1.78,0x956844);
  mat.position.copy(at);mat.rotation.y=yaw;
  return mat;
}

// A fixed patch of sky. The stars brighten with the village's actual twilight.
function nightSky(){
  const points=[];
  for(let i=1;i<=640;i++){
    const a=2.399963*i,h=.035+.965*((i*.754878)%1),r=Math.sqrt(1-h*h);
    points.push(180*r*Math.sin(a),180*h,180*r*Math.cos(a));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const stars=new T.Points(geo,new T.PointsMaterial({color:0xfff2d3,transparent:true,
    depthWrite:false,fog:false,sizeAttenuation:false,size:1.55}));
  stars.position.copy(seat);
  stars.visible=false;
  return stars;
}

export function createRooftop(api,climate,audio){
  const mat=summerMat(),stars=nightSky();
  api.scene.add(mat,stars);
  const from=new T.Vector3(),eye=new T.Vector3(),look=new T.Vector3();
  const rotation=new T.Quaternion(),standing=new T.Vector3();
  let turnStart=-10,age=0,turned=false,sky=0,called=false,captionEnd=0,nextTune=7,startYaw=0;
  function caption(zh,en,seconds){
    api.say(zh,en);
    captionEnd=age+seconds;
    document.body.dataset.rooftop='listening';
  }
  const clear=()=>!['rain','storm','snow','fog'].includes(climate.state.weather);
  const evening=()=>climate.state.hour>=17 || climate.state.hour<5;
  return {
    stopLabel:'起身 · Get up',id:'rooftop',icon:'☾',zh:'屋顶乘凉',en:'Sit on the roof',priority:10,pauseWalk:true,
    available(){
      const {x,z}=api.player.position;
      return evening() && Math.abs(api.walk.feet-seat.y)<.06 &&
        x>-36.86 && x< -34.12 && z>110.3 && z<114.5;
    },
    always(){mat.visible=evening() && api.walk.enabled && api.player.position.distanceToSquared(seat)<45*45;},
    start(){
      turnStart=-10;age=sky=0;turned=called=false;nextTune=7;
      from.copy(api.camera.position);rotation.copy(api.camera.quaternion);
      standing.copy(api.player.position);standing.y=api.walk.feet;
      startYaw=api.life.child.root.rotation.y;
      api.action('抬头 · Look up');
      api.breeze();
      caption('屋顶上，风先凉下来。','The breeze cooled the roof first.',4.5);
    },
    press(){
      turned=!turned;
      api.action(turned?'看村子 · Village':'抬头 · Look up');
    },
    update(dt){
      const last=age;
      age+=dt;
      mat.visible=true;
      sky=T.MathUtils.damp(sky,turned?1:0,1.45,dt);
      const {hour,sun,weather}=climate.state;
      stars.visible=clear() && sun.el< -3;
      stars.material.opacity=ease(-sun.el,3,14)*(weather==='cloudy'?.32:.85);
      if(age>=nextTune){audio()?.eveningSound('rooftop');nextTune=age+53;}
      if(last<6 && age>=6)api.record('rooftop',()=>({month:api.month(),hour:Math.floor(hour)}));
      if(!called && age>=12 && hour>=18.5 && hour<20.5){
        called=true;turnStart=age;
        audio()?.bowls();
        caption('“娃儿，下来吃饭喽——”','Mum calls from below. “Supper’s ready!”',4.8);
      }
      if(last<22 && age>=22 && api.month()>=6 && api.month()<=8)
        caption('小时候，总觉得夏天很长。','When we were children, summer seemed to last forever.',6);
      if(age>=captionEnd && document.body.dataset.rooftop!=='quiet'){
        api.say('');document.body.dataset.rooftop='quiet';
      }
    },
    posture(rig,t){
      const p=rig.parts,sit=ease(age,1.05,2.1);
      const progress=ease(age,0,1.24),distance=standing.distanceTo(seat);
      const stride=Math.sin(distance*progress*7.5)*Math.sin(progress*Math.PI)*.44;
      rig.root.position.lerpVectors(standing,seat,progress);
      rig.root.position.y+=Math.abs(stride)*.065;
      rig.root.rotation.y=startYaw+Math.atan2(Math.sin(facing-startYaw),Math.cos(facing-startYaw))*ease(age,0,1.25);
      p.hips.position.y-=.50*sit;
      p.torso.rotation.x=.21*sit;
      p.head.rotation.x=(.08+.36*sky+.025*Math.sin(t*.8))*sit;
      p.head.rotation.y=.52*Math.sin(Math.PI*ease(age,turnStart,turnStart+4.8));
      for(const side of [' L',' R']){
        const step=side===' L'?stride:-stride;
        p['leg'+side].rotation.x=1.48*sit+step;
        p['knee'+side].rotation.x=(side===' L'?-.26:-.12)*sit;
        p['arm'+side].rotation.x=-.48*sit-step*.75;
        p['arm'+side].rotation.z=(side===' L'?-.35:.35)*sit;
      }
    },
    camera(camera){
      const settle=ease(age,0,2.1);
      const wide=ease(camera.aspect,.6,1.55);
      eye.set(-32.68,6.52+.035*Math.sin(age*.24),110.63);
      look.set(-39.78,4.08+6.34*sky,115.34-1.6*wide+.09*Math.sin(age*.12));
      camera.position.copy(eye);
      camera.lookAt(look);
      camera.quaternion.slerp(rotation,1-settle);
      camera.position.lerpVectors(from,eye,settle);
    },
    stop(){
      stars.visible=false;
      delete document.body.dataset.rooftop;
    },
  };
}
