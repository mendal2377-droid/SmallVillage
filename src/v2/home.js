import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
import {makeToon,toonUniforms} from './toon.js';
import {particles} from './acts/common.js';

const {smoothstep,damp}=T.MathUtils;
// One clock for the sound of chopping, hot lids and the fire in the tiled stove.
export const supperAt=h=>Math.max(0,Math.min(1,(h-16.8)*2,(18.6-h)*3));

function clothPrint(){
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle='#387e81';c.fillRect(0,0,128,512);
  for(let i=0;i<128;i+=4){
    c.fillStyle=i%8?'#fff5ce0e':'#062d3612';
    c.fillRect(i,0,2,512);
  }
  for(const y of [5,13,461,488,495]){
    c.fillStyle='#a1c9b3';c.fillRect(0,y,128,2);
  }
  for(let y=53;y<489;y+=70)for(let x=14;x<128;x+=44){
    c.fillStyle=y===473?'#ffdda0':'#b4d7bf96';
    const cy=y+(x===58 && y!==473?24:0);
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5;
      c.beginPath();c.ellipse(x+3*Math.sin(a),cy+3*Math.cos(a),1.6,2.7,-a,0,2*Math.PI);c.fill();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

function curtain(group,x,z,yaw,width,material){
  const door=new T.Group();
  door.position.set(x,2.57,z);door.rotation.y=yaw;group.add(door);
  const panels=[-1,1].map(side=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(1,1,16,14),material);
    mesh.name='Cotton door panel';
    // The hem moves, so use a conservative bound from the fixed rail.
    mesh.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,-1,0),1.6);
    door.add(mesh);
    return {side,geometry:mesh.geometry};
  });
  const here=new T.Vector3();
  let open=0;
  return (dt,time,wind,player)=>{
    here.copy(player).sub(door.position).applyAxisAngle(door.up,-yaw);
    const near=Math.abs(here.y)<1.15 && Math.abs(here.x)<.85;
    open=damp(open,near?1-smoothstep(Math.abs(here.z),.14,1.05):0,near?10:4,dt);
    for(const {side,geometry} of panels){
      const {position,uv}=geometry.attributes;
      for(let i=0;i<position.count;i++){
        const u=uv.getX(i),v=1-uv.getY(i),drop=2.15*v;
        const along=side>0?u:1-u;
        const wave=Math.sin(time*1.25+v*2+side*.4+x);
        const fold=Math.sin(u*19+.7*v+wave*.4);
        const lift=(.425*open+.025*(1+wave))*(1-along)*smoothstep(v,0,.42);
        const depth=.031*fold+v*v*wave*(.06+.16*wind)+open*.14*v;
        position.setXYZ(i,side*(.028+along*(width/2-.028)+lift),
          -drop+.05*v*fold*fold+lift*lift*.5,depth);
      }
      position.needsUpdate=true;
      geometry.computeVertexNormals();
    }
  };
}

// The existing worktop is 1.325 m high. Keep the small still life in one draw.
function supperThings(){
  const parts=[];
  function part(g,c,x,y,z){
    const geometry=g.index?g.toNonIndexed():g;
    geometry.translate(x,y,z);
    const rgb=new T.Color(c),colors=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    geometry.deleteAttribute('uv');
    parts.push(geometry);
  }
  const up=new T.Vector3(0,1,0);
  function stem(c,a,b,r){
    const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v);
    const mid=v.addScaledVector(d,.5);
    const g=new T.CylinderGeometry(r*.83,r,d.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()));
    part(g,c,mid.x,mid.y,mid.z);
  }
  const x=-36.49,z=109.74;
  const profile=[[0,0],[.082,0],[.145,.052],[.182,.13],[.171,.13],[.137,.062],[.075,.012],[0,.012]];
  part(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),0xffedce,x,1.326,z);
  for(const [h,r] of [[1.456,.177],[1.429,.17]])
    part(new T.TorusGeometry(r,.006,5,24).rotateX(Math.PI/2),0x255381,x,h,z);
  for(const [dx,dy,dz,c] of [[-.065,0,.03,0xdc4830],[.06,0,.046,0xf06630],[.012,.045,-.061,0xc43222]]){
    part(new T.IcosahedronGeometry(.073,1).scale(1,.89,1),c,x+dx,1.453+dy,z+dz);
    for(let i=0;i<5;i++){
      const a=i*1.257;
      stem(0x527837,[x+dx,1.52+dy,z+dz],[x+dx+.035*Math.cos(a),1.506+dy,z+dz+.035*Math.sin(a)],.008);
    }
  }
  for(let i=0;i<3;i++){
    const a=-36.42-i*.061;
    stem(0xf1edd2,[a+.05,1.344,109.06],[a,1.342,109.21],.018);
    for(const s of [-1,1])stem(s===1?0x598e42:0x84a94c,[a,1.342,109.21],[a-.063+s*.035,1.35+i*.011,109.51-i*.03],.013);
  }
  for(const s of [-1,1])stem(0x874631,[-36.27+s*.015,1.339,109.53],[-36.23+s*.018,1.339,109.83],.006);
  for(const x of [-36.28,-35.36]){
    for(const s of [-1,1])stem(0x482f24,[x+s*.065,1.404,110.65],[x+s*.065,1.47,110.65],.012);
    stem(0x75432e,[x-.077,1.47,110.65],[x+.077,1.47,110.65],.019);
  }
  for(const [x,h,c] of [[-36.68,.22,0x965132],[-36.49,.15,0x355d64]]){
    part(new T.CylinderGeometry(.076,.082,h,14),c,x,1.325+h/2,110.095);
    part(new T.CylinderGeometry(.084,.084,.026,14),0xd7a353,x,1.338+h,110.095);
    part(new T.CylinderGeometry(.026,.02,.025,10),0x774632,x,1.36+h,110.095);
  }
  const mat=makeToon({kind:'color',weather:false});mat.vertexColors=true;
  const counter=new T.Mesh(mergeGeometries(parts),mat);
  counter.name='Tomatoes in an enamel bowl';
  return counter;
}

// A trailing vine over the kitchen eaves. Draw the same leaves into a small
// overhead mask once, so the sun can project them without a shadow-map pass.
function kitchenVine(group) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.scale(64,64);
  const pos=[], colours=[], colour=new T.Color();
  const point=(x,y,z)=>new T.Vector3(x-34.25,y,z+107.15);
  function triangle(a,b,c,shade){
    for(const v of [a,b,c]) {
      pos.push(v.x,v.y,v.z);
      colours.push(colour.r*shade,colour.g*shade,colour.b*shade);
    }
  }
  // Local seed keeps the vine identical across visits without changing other scenery.
  let seed=873;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  // Two bamboo crosspieces beneath the trailing stems.
  colour.setHex(0x99774a);
  for (const x of [1.05,1.56]) {
    const y=3.31-.16*x;
    const a=point(x,y,.23),b=point(x,y,3.69);
    const c=point(x,y-.038,.23),d=point(x,y-.038,3.69);
    triangle(a,b,c,1);triangle(c,b,d,.88);
  }
  for(let row=0;row<8;row++){
    const length=1.35+rand()*1.7, z0=.44+row*.43;
    let last=point(.15,3.27,z0);
    for(let i=1;i<=16;i++){
      const u=i/16,x=.15+u*length,z=z0+.11*Math.sin(6*u+row);
      const y=3.27-.13*u-.48*u**6+.055*Math.sin(row+u*9);
      const stem=point(x,y,z),offset=new T.Vector3(0,.022,.012);
      colour.setHex(0x697334);
      const a=last.clone().add(offset), b=stem.clone().add(offset);
      triangle(last,stem,b,1);triangle(last,b,a,1);
      last=stem;
      const angle=(i%2?1:-1)*(.64+rand()*1.15), size=.21+rand()*.21;
      const dx=Math.cos(angle)*size,dz=Math.sin(angle)*size,drop=.02+rand()*.14+u**5*.16;
      const leaf=(f,w)=>point(x+dx*f-dz*w,y-drop*f-.055*Math.abs(w),z+dz*f+dx*w);
      const tip=leaf(1,0),mid=leaf(.45,0);
      colour.setHex([0x799a39,0x538039,0x94ae43,0x457743,0xa7ba4e][Math.floor(rand()*5)]);
      for(const side of [-1,1]){
        const edge=[stem,leaf(.18,.31*side),leaf(.55,.41*side),leaf(.63,.24*side),tip];
        ctx.beginPath();
        edge.forEach((v,j)=>{
          ctx.lineTo(v.x+34.25,v.z-107.15);
          if(j)triangle(mid,edge[j-1],v,side<0?.8:1);
        });
        ctx.fill();
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  const mat=makeToon({kind:'color',weather:false,sway:true});
  mat.vertexColors=true;
  const vine=new T.Mesh(geometry,mat);
  vine.name='Kitchen eaves vine';
  group.add(vine);
  const mask=new T.CanvasTexture(canvas);
  mask.flipY=false;
  toonUniforms.uVineMap.value=mask;
  return vine;
}

export function createHome(scene){
  const group=new T.Group();group.name='Family home';scene.add(group);
  group.add(supperThings());
  const vine=kitchenVine(group);
  const cotton=makeToon({kind:'color',map:clothPrint(),weather:false});
  const living=curtain(group,-33.175,106.165,0,1.09,cotton);
  const kitchen=curtain(group,-33.84,108.275,Math.PI/2,1.15,cotton);
  const steam=particles(group,{n:36,size:.27,color:0xe7eeff,opacity:.32,gravity:.12,drag:.3});
  steam.points.name='Steam from supper';
  const coals=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial(),12);
  coals.name='Stove embers';group.add(coals);
  const brush=new T.Object3D(),color=new T.Color();
  let time=0,emit=0;
  return (dt,camera,player,state)=>{
    const h=state.hour,supper=supperAt(h);
    const lit=smoothstep(h,16.9,18.3)*(1-smoothstep(h,21,22.3));
    toonUniforms.uHomeLight.value.set(lit,supper);
    vine.visible=state.month>=5 && state.month<=10;
    // At night the sky reuses the directional light for the moon.
    const daylight=state.override ? 1-toonUniforms.uNightGlow.value : smoothstep(state.sun.el,0,9);
    const clear=state.override ? 1 : ({clear:1,cloudy:.65,overcast:.12,fog:.15}[state.weather] ?? 0);
    toonUniforms.uVineSun.value=vine.visible ? toonUniforms.uSunGlint.value*daylight*clear : 0;
    toonUniforms.uVineLeaves.value=vine.visible ? 1 : 0;
    const distance=Math.hypot(camera.position.x+34,camera.position.z-108);
    group.visible=distance<80 && camera.position.y<32;
    if(!group.visible)return;
    time+=dt;
    if(distance<24 || !group.userData.ready){
      living(dt,time,state.wind,player.position);
      kitchen(dt,time,state.wind,player.position);
      group.userData.ready=true;
    }
    coals.visible=supper>0 && distance<16;
    if(coals.visible){
      for(let i=0;i<12;i++){
        const flame=.5+.3*Math.sin(time*5+i)+.2*Math.sin(time*9.7+i*4);
        brush.position.set(-36.28+(i>=6?.92:0)+(i%6-2.5)*.043,.739,110.277);
        brush.scale.set(.026,.015+.045*flame,.016);
        brush.updateMatrix();coals.setMatrixAt(i,brush.matrix);
        coals.setColorAt(i,color.setRGB(1,.085+.34*flame,.018).multiplyScalar(supper));
      }
      coals.instanceColor.needsUpdate=coals.instanceMatrix.needsUpdate=true;
      if((emit-=dt)<=0){
        emit=.095/Math.max(.05,supper);
        for(const x of [-36.28,-35.36]){
          steam.emit(x+.2*Math.sin(time*2),1.39,110.47,.05*Math.cos(time*3),.33,.012,1.44);
        }
      }
    }else emit=0;
    steam.update(dt);
  };
}
