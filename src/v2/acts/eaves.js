import * as T from 'three';
import {toon} from './common.js';
import {fallingDrops} from '../drips.js';

const x=-31.45,z=107.65;
// Close-up ripples distort a painted reflection of the bright sky and rail.
function waterSurface(){
  return new T.ShaderMaterial({
    uniforms:{age:{value:5},light:{value:1}},
    vertexShader:`varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform float age,light;
      void main(){
        float r=length(p);
        float offset=r-1.42*age;
        float wave=sin(39.*offset)*exp(-9.*abs(offset+.16))*(1.-smoothstep(.48,1.08,age));
        vec2 q=p+p/max(.01,r)*.055*wave;
        float y=q.y+.23*q.x+.035*sin(11.*q.x);
        float sky=smoothstep(-.32,-.28,y)*(1.-smoothstep(.68,.74,y));
        float bar=1.-smoothstep(.025,.038,abs(q.x+.08*q.y-.38));
        vec3 col=mix(vec3(.085,.225,.245),vec3(.42,.61,.65),sky*(1.-.7*bar));
        col+=vec3(.18,.21,.23)*smoothstep(.69,.8,y);
        col*=1.-.36*smoothstep(.72,1.,r);
        col+=max(wave,0.)*.6+min(wave,0.)*.075;
        gl_FragColor=vec4(col*light,1.);
        #include <colorspace_fragment>
      }`
  });
}

// The wide weather field is sparse at arm's length. Keep these short
// streaks between the balcony edge, side sheds and courtyard wall.
function closeRain(scene){
  const n=340,g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(n*6),3);
  g.setAttribute('position',pos);
  const lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0xd9eeff,transparent:true,depthWrite:false}));
  lines.name='Courtyard rain';lines.frustumCulled=false;scene.add(lines);
  const seeds=Array.from({length:n},()=>[Math.random(),Math.random(),Math.random()]);
  let t=0;
  return (dt,state,near)=>{
    lines.visible=near && state.rain>.03;
    if(!lines.visible)return;
    t+=dt;
    lines.material.opacity=.16+.21*state.rain;
    const count=Math.floor(n*state.rain);
    g.setDrawRange(0,count*2);
    for(let i=0;i<count;i++){
      const [a,b,c]=seeds[i],height=4*((b+t*(2.15+.52*c))%1);
      const px=-33.78+5.33*a+.1*height*state.wind,pz=107.75+6.84*c;
      pos.setXYZ(2*i,px,4.24-height,pz);
      pos.setXYZ(2*i+1,px-.023*state.wind,4.4+.12*a-height,pz);
    }
    pos.needsUpdate=true;
  };
}

function enamelBasin(water){
  const group=new T.Group();
  group.position.set(x,.208,z);
  group.name='Rain basin';
  function add(geometry,material,y){
    const part=new T.Mesh(geometry,material);
    part.position.y=y;group.add(part);
  }
  const profile=[[0,0],[.19,0],[.226,.022],[.298,.162],[.305,.174],[.282,.174],[.214,.035],[.19,.018],[0,.018]];
  add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40),toon(0xfff0cc),0);
  for(const [r,h] of [[.301,.173],[.279,.127]])
    add(new T.TorusGeometry(r,.009,6,40).rotateX(Math.PI/2),toon(0x235785),h);
  add(new T.CircleGeometry(.261,40).rotateX(-Math.PI/2),
    water,.135);
  add(new T.CircleGeometry(.24,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x332732,transparent:true,opacity:.25,depthWrite:false}),-.003);
  return group;
}

export function createEaves(api,climate,audio){
  const water=waterSurface(),basin=enamelBasin(water),showers=closeRain(api.scene);
  api.scene.add(basin);
  const slots=[-1.42,-.8,0,.54,1.08,1.67,2.1].map((offset,i)=>({
    x:x+offset,age:-i*.18,basin:offset===0,floor:offset===0?.347:.218
  }));
  const rain=fallingDrops(api.scene,slots,3.54,z,x,16,(d,z)=>{
    const a=audio();
    if(d.basin){water.uniforms.age.value=0;a?.basinDrop(d.x,z);}
    else a?.drip(d.x,z);
  });
  const eye=new T.Vector3(),look=new T.Vector3(),from=new T.Vector3(),rotation=new T.Quaternion();
  let elapsed=0,close=false,blend=0,dry=false,fade=0;
  const amount=()=>Math.max(climate.state.rain,climate.state.afterRain);
  function line(zh,en){
    api.say(zh,en);
    fade=elapsed+5;
    document.body.dataset.eaves='listen';
  }
  return {
    id:'eaves',zh:'檐下听雨',en:'Listen to rain',icon:'☂',priority:9,pauseWalk:true,
    stopLabel:'起身 · Get up',
    available(){
      const p=api.player.position;
      return amount()>.07 && api.walk.feet<.6 && p.z>106.05 && p.z<109.6 && Math.abs(p.x-x)<2.35;
    },
    always(dt){
      basin.visible=(amount()>.025 || !!document.body.dataset.eaves) && api.camera.position.distanceToSquared(basin.position)<32*32;
      water.uniforms.age.value=Math.min(5,water.uniforms.age.value+dt);
      water.uniforms.light.value=.14+.86*T.MathUtils.smoothstep(climate.state.sun.el,-7,4);
      showers(dt,climate.state,basin.visible && api.camera.position.y<7);
      rain(dt,api.camera,climate.state);
    },
    start(){
      from.copy(api.camera.position);rotation.copy(api.camera.quaternion);
      elapsed=blend=0;close=false;dry=climate.state.rain<.04;
      api.action('看水纹 · Ripples');
      if(dry)line('雨停了，屋檐还在滴。','The rain has stopped. The eaves are still dripping.');
      else line('接一盆雨水，等会儿浇花。','We’ll save this rain for the flowers.');
    },
    press(){
      close=!close;
      api.action(close?'看院子 · Courtyard':'看水纹 · Ripples');
    },
    update(dt){
      const last=elapsed;elapsed+=dt;
      blend=T.MathUtils.damp(blend,close?1:0,2.6,dt);
      if(last<5 && elapsed>=5)api.record('eaves',()=>({month:api.month()}));
      if(!dry && climate.state.rain<.04){
        dry=true;
        line('雨停了，屋檐还在滴。','The rain has stopped. The eaves are still dripping.');
      }
      if(last<fade && elapsed>=fade){api.say('');document.body.dataset.eaves='quiet';}
    },
    camera(camera){
      api.life.child.root.visible=false;
      const settle=T.MathUtils.smoothstep(elapsed,0,1.7);
      eye.set(x+.32-.19*blend,1.27-.18*blend,106.34+.48*blend);
      look.set(x-.26+.26*blend,.48-.16*blend,109.28-1.63*blend);
      camera.position.copy(eye);camera.lookAt(look);
      camera.quaternion.slerp(rotation,1-settle);
      camera.position.lerpVectors(from,eye,settle);
    },
    stop(){delete document.body.dataset.eaves;}
  };
}
