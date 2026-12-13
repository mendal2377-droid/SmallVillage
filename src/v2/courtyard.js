import * as THREE from 'three';
import {makeToon} from './toon.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Keep the exported line, poles and footprint. Replace only its flat cloth panels.
export function prepareLaundry(geometry) {
  if (!geometry) return;
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.attributes.position, indices = [];
  for (let i=0; i<p.count; i+=3) {
    const x = (p.getX(i)+p.getX(i+1)+p.getX(i+2))/3;
    const y = (p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
    if (Math.abs(x)>1.7 || y>1.885) indices.push(i,i+1,i+2);
  }
  g.setIndex(indices);
  return g;
}

// One small printed cotton atlas for the bed linen, shirt and towel.
function calico() {
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=384;
  const c=canvas.getContext('2d');
  function rect(color,x,y,w,h){c.fillStyle=color; c.fillRect(x,y,w,h);}
  function petal(color,x,y,rx,ry,a){
    c.beginPath(); c.ellipse(x,y,rx,ry,a,0,Math.PI*2); c.fillStyle=color; c.fill();
  }
  rect('#fae6bb',0,0,512,384);
  for(let row=0;row<6;row++) for(let col=0;col<8;col++){
    const x=col*66+18+(row%2)*32,y=row*58+45;
    petal('#789071',x-10,y+8,8,3,-.6);
    petal('#96a073',x+11,y+5,7,3,.4);
    for(let j=0;j<5;j++){
      const a=j*1.257+row*.54;
      petal(j%2?'#dd8473':'#c85d59',x+Math.sin(a)*6,y+Math.cos(a)*6,4,6,-a);
    }
    petal('#f9cc74',x,y,3.4,3.4,0);
  }
  for(const y of [4,16,364,376]) rect('#bf5a4e',0,y,512,4);
  rect('#6888b0',512,0,164,384);
  for(let y=32;y<384;y+=34)rect('#b6c8d3',512,y,164,6);
  rect('#c95743',676,0,92,384);
  for(const y of [310,326,351])rect('#ffd191',676,y,92,7);
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}

// An imagined brass ring on the fixed leaf. The little door remains open.
function gateRing(scene, acts, ambience, climate) {
  const gate = new THREE.Group();
  gate.position.set(-37.055,1.65,111.9);
  gate.rotation.y = -Math.PI/2;
  scene.add(gate);
  const brass = makeToon({kind:'color',color:0xbc8540});
  // Recessed rosette and the strike plate share one vertex-coloured mesh.
  const trim=[];
  function inlay(geometry,colour){
    const part=geometry.index ? geometry.toNonIndexed() : geometry;
    const rgb=new THREE.Color(colour), n=part.attributes.position.count;
    const colors=new Float32Array(n*3);
    for(let i=0;i<n;i++) rgb.toArray(colors,3*i);
    part.setAttribute('color',new THREE.BufferAttribute(colors,3));
    trim.push(part);
  }
  function disk(radius,depth,tint,cx,cy,cz,sides=8){
    inlay(new THREE.CylinderGeometry(radius,radius,depth,sides).rotateX(Math.PI/2).translate(cx,cy,cz),tint);
  }
  disk(.12,.045,0x7f492b,0,0,0);
  disk(.109,.007,0xe1a44d,0,0,.023);
  disk(.099,.007,0x74422c,0,0,.027);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    disk(.011,.011,0xf2c475,Math.sin(a)*.081,Math.cos(a)*.081,.033,5);
  }
  disk(.061,.01,0xb87b38,0,0,.034);
  disk(.038,.03,0x693824,0,-.20,.014);
  const bronze=makeToon({kind:'color'});
  bronze.vertexColors=true;
  const plate=new THREE.Mesh(mergeGeometries(trim),bronze);
  gate.add(plate);
  const hinge = new THREE.Mesh(new THREE.SphereGeometry(.036,10,6),brass);
  hinge.position.z=.046;
  gate.add(hinge);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.1,.012,6,20).translate(0,-.1,0),brass);
  ring.position.z=.046;
  gate.add(ring);
  let elapsed=10, answer=false;
  const near = () => {
    const p=acts.api.player.position;
    return p.x < -37.16 && p.y<3 && Math.hypot(p.x-gate.position.x,p.z-gate.position.z)<2.7;
  };
  acts.all.push({
    id:'knock', zh:'敲敲门', en:'Knock', icon:'⌂', priority:8,
    available:()=>elapsed>4 && near(),
    start(){
      if (elapsed>4 && near()) { elapsed=0; answer=false; ambience.knock(); }
      acts.api.finish();
    },
    stop(){},
    always(dt){
      if(elapsed>=5)return;
      elapsed+=dt;
      // Lift, fall onto the plate and rebound twice.
      const phase=elapsed<.33?elapsed:elapsed-.33;
      ring.rotation.x=phase<.21 ? -1.05*Math.sin(Math.PI*phase/.21)
        : -.35*Math.abs(Math.sin((phase-.21)*32))*Math.exp(-9*(phase-.21));
      if (!answer && elapsed>1.42) {
        answer=true;
        const p=acts.api.player.position;
        if(!acts.api.walk.enabled || acts.active || acts.api.fishing.active ||
           Math.hypot(p.x+37,p.z-112)>7)return;
        const h=climate.state.hour;
        const reply=h<6 || h>=21 ? '轻点儿，都睡啦。\nSoftly, everyone’s asleep.'
          : h>=17 && h<20 ? '回来啦？洗洗手，吃饭了。\nYou’re home! Wash up for supper.'
          : '门没关，进来吧。\nThe door’s open. Come on in.';
        acts.api.toast(reply,3.2);
      }
    },
  });
  return gate;
}

export function createCourtyard(scene, village, life, people, acts, ambience, climate) {
  const gate=gateRing(scene,acts,ambience,climate);
  const [x,y,z]=village.data.instances['laundry line'][0];
  const pieces=[];
  function fabric(cx,cy,w,h,u0,u1,v=1){
    const g=new THREE.PlaneGeometry(w,h,Math.ceil(w*10),Math.ceil(h*9));
    g.translate(cx,cy,0);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(u0+uv.getX(i)*(u1-u0))/768,1-(1-uv.getY(i))*v);
    pieces.push(g);
  }
  fabric(-.45,1.315,1.7,1.15,3,508);
  fabric(.85,1.56,.5,.66,516,671);
  fabric(.515,1.79,.17,.19,516,671,.29);
  fabric(1.185,1.79,.17,.19,516,671,.29);
  fabric(1.48,1.615,.32,.55,681,763);
  const cloth=new THREE.Mesh(mergeGeometries(pieces),makeToon({kind:'color', map:calico()}));
  cloth.name='Yard · sun-dried cotton';
  cloth.position.set(x,y,z);
  cloth.receiveShadow=true;
  scene.add(cloth);
  const pos=cloth.geometry.attributes.position, rest=pos.array.slice();
  pos.setUsage(THREE.DynamicDrawUsage);
  const props=[];
  for(const [key,rows] of Object.entries(village.data.instances)){
    if(!/^(stool |basin |potted plant|kid chair|washing machine|bicycle|e-scooter)/.test(key))continue;
    for(const [px,py,pz] of rows){
      if(Math.hypot(px-x,pz-z)>12)continue;
      const long=key==='bicycle'||key==='e-scooter';
      props.push([px,py,pz,long?1.95:.84,long?.56:.7]);
    }
  }
  // One transparent draw for soft contact shadows, including the moving feet.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const c=canvas.getContext('2d'), radial=c.createRadialGradient(32,32,1,32,32,32);
  radial.addColorStop(0,'#28140788');radial.addColorStop(.54,'#36251844');radial.addColorStop(1,'#35231100');
  c.fillStyle=radial;c.fillRect(0,0,64,64);
  const shade=new THREE.InstancedMesh(new THREE.PlaneGeometry().rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,opacity:.75}),96);
  shade.name='Soft footing';
  shade.frustumCulled=false;
  scene.add(shade);
  const matrix=new THREE.Matrix4();
  function shadow(px,py,pz,w,d){
    if(shade.count>=96)return;
    const floor=px>-37&&px<-25&&pz>106&&pz<115 ? Math.max(py,.2) : py;
    shade.setMatrixAt(shade.count++,matrix.makeScale(w,1,d).setPosition(px,floor+.013,pz));
  }
  let time=0;
  return function update(camera,dt,wind){
    time+=dt;
    const distance=Math.hypot(camera.position.x-x,camera.position.z-z);
    gate.visible=distance<35;
    cloth.visible=distance<140;
    if(distance<34 && camera.position.y<22){
      for(let i=0;i<pos.count;i++){
        const px=rest[i*3], py=rest[i*3+1], drop=Math.max(0,1.89-py);
        const sway=(.025+.13*wind)*Math.sin(time*1.8+px*2.2+drop*1.6);
        const fold=.028*Math.sin(px*18+time*.65)+.014*Math.sin(px*32-time*.8);
        const dz=drop*(sway+fold);
        pos.setXYZ(i,px,py+dz*dz/(2*drop+.001),dz);
      }
      pos.needsUpdate=true;
      cloth.geometry.computeVertexNormals();
    }
    shade.count=0;
    if(camera.position.y<20){
      if(distance<32)for(const row of props)shadow(...row);
      if(life.dog.active&&!life.dog.ride){
        const p=life.dogRig.root.position;
        shadow(p.x,p.y,p.z,.72,.72);
        const k=life.kid.pos;
        if(!life.firstPerson)shadow(k.x,k.y,k.z,.84,.74);
      }
      for(const p of people.people)if(p.shown)shadow(p.pos.x,p.pos.y,p.pos.z,.85,.75);
      for(const a of life.animals){
        if(a.fly||a.pose==='swim')continue;
        const size=a.sp==='goat'?1:a.sp==='sparrow'?.23:.5;
        shadow(a.pos.x,a.pos.y,a.pos.z,size,size);
      }
    }
    shade.visible=shade.count>0;
    if(shade.visible)shade.instanceMatrix.needsUpdate=true;
  };
}
