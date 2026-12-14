import * as T from 'three';
import {fireflyLights} from './evening.js';
import {summerMat} from './rooftop.js';

const ease=T.MathUtils.smoothstep;
const seat=new T.Vector3(-32,.21,113.35);

// Split bamboo strips alternate over and under. A bound rim follows the curved blade.
function wovenFan(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  c.translate(128,128);c.rotate(Math.PI/4);
  for(let i=-23;i<=23;i++)for(let j=-23;j<=23;j++){
    c.fillStyle=(i+j)%2 ? '#c28e49' : '#f6d995';
    c.fillRect(i*8,j*8,8,8);
    c.fillStyle=(i+j)%2 ? '#e5b870' : '#d8a969';
    c.fillRect(i*8,j*8,(i+j)%2?7:8,(i+j)%2?8:7);
  }
  // Pale split ribs catch the light from the window.
  c.setTransform(1,0,0,1,128,250);
  for(let i=-4;i<=4;i++){
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(i*9,-102,i*43,-242);
    c.strokeStyle='#72432959';c.lineWidth=2.4;c.stroke();
    c.strokeStyle='#fff0b977';c.lineWidth=1;c.stroke();
  }
  const shade=c.createRadialGradient(91,34,8,121,85,180);
  shade.addColorStop(0,'#ffecb23a');shade.addColorStop(1,'#481c263d');
  c.fillStyle=shade;c.fillRect(-128,-250,256,256);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const fan=new T.Group();
  fan.name='Woven bamboo fan';
  const face=new T.CircleGeometry(.135,48);
  const coords=face.attributes.position,ring=[];
  for(let i=1;i<coords.count;i++){
    const x=coords.getX(i),y=coords.getY(i);
    const v=new T.Vector3(x*(1+.14*y/.135),.27+y*1.1,-x*x*1.45);
    coords.setXYZ(i,v.x,v.y,v.z);
    if(i<coords.count-1)ring.push(v);
  }
  coords.setY(0,.27);
  face.computeVertexNormals();
  const blade=new T.Mesh(face,new T.MeshBasicMaterial({map,color:0xbbabb0,side:T.DoubleSide}));
  const edge=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ring,true),48,.005,6,true),
    new T.MeshBasicMaterial({color:0x9c5330}));
  fan.add(blade,edge);
  function stem(y,h,r,color){
    const part=new T.Mesh(new T.CylinderGeometry(r*.78,r,h,8),new T.MeshBasicMaterial({color}));
    part.position.set(0,y,.003);fan.add(part);
  }
  stem(.127,.29,.009,0xab723b);
  stem(.113,.041,.011,0x9e3724);
  return fan;
}

// The one that comes close enough to see. Fold its wings when it lands.
function littleBeetle(){
  const bug=new T.Group(),shell=new T.SphereGeometry(1,8,6);
  function oval(x,y,w,h,colour){
    const part=new T.Mesh(shell,new T.MeshBasicMaterial({color:colour}));
    part.position.set(x,y,0);
    part.scale.set(w,h,w);
    bug.add(part);return part;
  }
  oval(0,.004,.003,.004,0x382527);
  oval(0,.009,.0023,.0023,0x7d4421);
  const lantern=oval(0,0,.0029,.0034,0xf2ff69);
  const wings=[-1,1].map(s=>oval(s*.003,.004,.0019,.004,0x978465));
  return {bug,lantern,wings};
}

export function createFan(api,climate){
  const mat=summerMat(seat,.08), lights=fireflyLights(17), fan=wovenFan();
  const {bug,lantern,wings}=littleBeetle();
  mat.visible=lights.visible=fan.visible=bug.visible=false;
  mat.name='Courtyard summer mat';
  lights.name='Courtyard fireflies';
  api.scene.add(mat,lights,fan,bug);
  const from=new T.Vector3(),rotation=new T.Quaternion(),eye=new T.Vector3();
  const brush=new T.Object3D(),rim=new T.Vector3(),visitor=new T.Vector3();
  let age=0,clock=0,still=0,stroke=0,active=false,landed=false;
  const season=()=>{
    const {hour,month,weather,wet}=climate.state;
    return month>=6 && month<=8 && hour>=19 && hour<22 &&
      wet<.32 && !['rain','storm','snow'].includes(weather) && !api.wet();
  };
  return {
    id:'fan',zh:'院里摇扇',en:'Bamboo fan',icon:'✨',priority:9,pauseWalk:true,
    stopLabel:'起身 · Get up',
    available(){
      const p=api.player.position;
      return season() && api.walk.feet<.65 && p.x> -33.7 && p.x< -29.8 && p.z>110.7 && p.z<114.95;
    },
    always(dt){
      const near=api.walk.enabled && api.player.position.distanceToSquared(seat)<24*24;
      mat.visible=lights.visible=near && season();
      if(!mat.visible)return;
      clock+=dt;
      if(!active)draw(api.camera,dt);
    },
    start(){
      active=true;age=still=0;stroke=2;landed=false;
      from.copy(api.camera.position);rotation.copy(api.camera.quaternion);
      visitor.set(-31.25,1.1,110.85);
      document.body.dataset.fan='sitting';
      api.say('竹席还留着白天的暖意。','The bamboo mat still holds the warmth of the day.');
      api.action('摇一摇 · Fan');
    },
    press(){
      if(stroke<.82)return;
      stroke=still=0;
      api.breeze();
    },
    update(dt){
      if(!season()){api.finish();return;}
      age+=dt;still+=dt;stroke+=dt;
      if(age>4 && document.body.dataset.fan!=='quiet'){
        api.say('');document.body.dataset.fan='quiet';
      }
      if(!landed && still>=8){
        landed=true;
        api.record('fan',()=>({month:api.month(),hour:Math.floor(climate.state.hour)}));
      }
    },
    camera(camera,dt){
      api.life.child.root.visible=false;
      const settle=ease(age,0,1.65);
      eye.copy(seat);eye.y+=.82+.009*Math.sin(age*1.45);
      camera.position.copy(eye);
      camera.lookAt(-31.65,1.63,106.8);
      camera.quaternion.slerp(rotation,1-settle);
      camera.position.lerpVectors(from,eye,settle);
      // Keep the handle just below the frame in both portrait and landscape.
      const half=.56*Math.tan(T.MathUtils.degToRad(camera.fov*.5));
      const size=Math.min(1,camera.aspect)*half/.34;
      const swing=Math.sin(Math.PI*2*Math.min(1,stroke/.82))*Math.sin(Math.PI*Math.min(1,stroke/.82));
      fan.visible=age>.55;
      fan.scale.setScalar(size);
      fan.position.set(half*camera.aspect*.59,-half-size*(.135+.44*(1-ease(age,.55,2))),-.56);
      fan.position.applyQuaternion(camera.quaternion).add(camera.position);
      fan.quaternion.copy(camera.quaternion);
      fan.rotateZ(.18+.026*Math.sin(age*1.2)+swing*.35);
      fan.rotateX(-.32+.045*Math.sin(age*.92)+swing*.93);
      rim.set(0,.427,0);
      fan.localToWorld(rim);
      draw(camera,dt);
    },
    stop(){
      active=false;fan.visible=bug.visible=false;
      delete document.body.dataset.fan;
    },
  };

  function draw(camera,dt){
    for(let i=0;i<lights.count;i++){
      const a=i*2.39996;
      const x=-31.75+Math.sin(a)*(i%3===0?.8:1.95)+.32*Math.sin(clock*.8+a);
      const z=110.35+Math.cos(a*3)*1.48+.38*Math.cos(clock*.59+a);
      const y=.86+.44*Math.cos(a*5+clock*.61)+.18*Math.sin(clock*1.17+a);
      const blink=(.5+.5*Math.cos(clock*(1.9+i*.035)+a))**3;
      brush.position.set(x,y,z);
      let radius=.01+.079*blink;
      if(active && i===0){
        const approach=ease(still,3,7.6);
        brush.position.set(-31.24+.32*Math.sin(age*1.5),1.11+.17*Math.sin(age*2.3),110.85);
        brush.position.lerp(rim,approach);
        visitor.lerp(brush.position,1-Math.exp(-dt*(stroke<1?2:6)));
        brush.position.copy(visitor);
        radius=T.MathUtils.lerp(.085,.028,approach)*(.42+.58*blink);
        bug.visible=true;
        bug.position.copy(visitor);
        bug.quaternion.copy(camera.quaternion);
        bug.rotateZ(-.42+.26*Math.sin(age*3)*(1-approach));
        const spread=(1-approach)*(.81+.45*Math.sin(age*38))+.12;
        wings[0].rotation.z=-spread;wings[1].rotation.z=spread;
        lantern.material.color.setRGB(.42+.58*blink,.54+.46*blink,.06);
        // Keep the halo in front of the rim, even when the fan tips forward.
        brush.position.lerp(camera.position,.012);
      }
      brush.quaternion.copy(camera.quaternion);
      brush.scale.setScalar(radius);
      brush.updateMatrix();lights.setMatrixAt(i,brush.matrix);
    }
    lights.instanceMatrix.needsUpdate=true;
  }
}
