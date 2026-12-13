import * as THREE from 'three';
import {makeToon} from './toon.js';

// Small, imagined details at the home gate. Group by shape so every flower
// shares a single draw with the petals, leaves and pebbles around it.
export function dressLane(scene, ground) {
  const group = new THREE.Group();
  group.name = 'Home lane · hollyhocks';
  scene.add(group);
  const batches = new Map();
  const brush = new THREE.Object3D();
  const leaf = new THREE.OctahedronGeometry(1);
  const pebble = leaf.clone();
  const stem = new THREE.CylinderGeometry(1,1,1,5);
  const pot = new THREE.CylinderGeometry(1,.72,1,10);
  const round = new THREE.CylinderGeometry(1,1,1,10);
  const slab = new THREE.BoxGeometry();
  const bloom = new THREE.IcosahedronGeometry(1);
  let seed = 723;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function dab(shape, color, x,y,z, width,height,depth, rx=0,ry=0,rz=0) {
    brush.position.set(x,ground+y,z);
    brush.scale.set(width,height,depth);
    brush.rotation.set(rx,ry,rz);
    brush.updateMatrix();
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape).push([brush.matrix.clone(), new THREE.Color(color).multiplyScalar(.91+.16*rand())]);
  }
  // A chipped brick border at the foot of the wall, interrupted by the gate.
  for (let i=0; i<42; i++) {
    const z = 104 + i*.415;
    if (z>110.8 && z<113.7) continue;
    dab(slab, i%3 ? '#957560' : '#ae8264', -37.16,.064,z,.13,.128,.402,0,rand()*.04);
  }
  for (let i=0; i<86; i++) {
    const side = rand()>.5 ? -37.32 : -39.94;
    const z = 103 + rand()*21;
    if (z>111 && z<113.6) continue;
    dab(pebble, i%2 ? '#aa9270' : '#908470', side-rand()*.22,.012,z,.025+rand()*.072,.018,.05,0,rand()*3);
  }
  function hollyhock(x,z,base,h,colour) {
    dab(stem,'#547036',x,base+h*.5,z,.011,h,.011);
    for(let i=0; i<8; i++){
      const a=i*2.4, r=.125-i*.009;
      const y=base+h*(.12+.095*i);
      dab(leaf, i%2?'#739541':'#476b36',x+Math.cos(a)*r,y,z+Math.sin(a)*r,r*1.35,.029,r*.85,0,-a,.38);
    }
    for(let i=0;i<4;i++){
      const y=base+h-i*.098, a=i*2.4, cx=x-.036, cz=z+Math.cos(a)*.055;
      const radius=i===0?.023:.042;
      for(let j=0;j<5;j++){
        const b=j*2*Math.PI/5+a;
        const out = Math.sin(b)*radius;
        dab(bloom,colour,cx+out*.72,y+Math.cos(b)*radius,cz+out*.7,.034,radius*1.25,radius*.91,b,-.78);
      }
      dab(bloom,'#f2b453',cx-.023,y,cz+.024,.021,.024,.024);
    }
  }
  for(const [z,h,colour] of [[114.6,1.05,'#df6459'],[115.13,.72,'#ffe3a4'],[110.38,1.27,'#c74a54'],[118.85,.78,'#fa9272']]){
    const x=-37.47;
    dab(pot,'#a85536',x,.155,z,.191,.31,.191);
    dab(round,'#d88659',x,.30,z,.204,.066,.204);
    dab(round,'#59392a',x,.336,z,.176,.01,.176);
    hollyhock(x,z,.34,h,colour);
    hollyhock(x-.095,z+.07,.34,h*.69,colour);
  }
  // The unruly strip beyond the paving.
  for(let i=0;i<12;i++) hollyhock(-39.95+rand()*.12,106+i*1.48,0,.3+rand()*.6,i%3?'#fff2c3':'#ef9c73');
  // An imagined neighbour's frontage. The exported plaster face is at z=98.
  for(let i=0;i<6;i++){
    dab(slab,'#c1a180',-52.85+i*.63,.018,96.94,.624,.04,2.1);
  }
  for(let row=0;row<4;row++){
    for(let i=0;i<20;i++){
      const x=-58.52+i*.46+(row%2)*.21;
      if(x>-53.5 && x<-52.1)continue;
      dab(slab,['#9d6150','#b3775e','#895845'][i%3],x,.062+row*.126,97.968,.451,.117,.072);
    }
  }
  dab(slab,'#6e392b',-52.8,1.16,97.93,1.43,2.32,.14);
  for(let i=0;i<8;i++)dab(slab,'#a23d30',-53.39+i*.169,1.13,97.849,.161,2.21,.036);
  for(const y of [.19,1.06,2.13])dab(slab,'#723028',-52.8,y,97.81,1.38,.096,.045);
  for(const x of [-52.92,-52.68])dab(bloom,'#dc9a41',x,1.01,97.758,.045,.045,.038);
  for(const x of [-56,-50.66]){
    dab(slab,'#493936',x,1.65,97.95,1.64,1.37,.135);
    for(let j=0;j<4;j++)for(let k=0;k<2;k++){
      dab(slab,k?'#8ca1a3':'#536879',x-.585+j*.39,1.34+k*.62,97.874,.35,.573,.032);
      if(k)dab(slab,'#abc5bc',x-.585+j*.39,1.77,97.85,.35,.062,.016);
    }
    dab(slab,'#b28b64',x,.946,97.837,1.84,.104,.33);
    dab(slab,'#634035',x,2.41,97.82,1.89,.11,.41);
  }
  dab(slab,'#835340',-54,2.79,97.82,9.58,.17,.45);
  for(let i=0;i<55;i++)dab(slab,'#595858',-58.65+i*.172,2.93,97.73,.165,.095,.64,-.21);
  // Small heart-shaped leaves falling away from the eaves.
  for(const x of [-58,-57.27,-55.02,-54.78,-51.78,-49.62]){
    const n=5+Math.floor(rand()*10);
    for(let i=0;i<n;i++){
      const cx=x+.10*Math.sin(i*.88), cy=2.84-i*.121;
      dab(leaf,i%2?'#608344':'#779547',cx,cy,97.51,.122,.175,.049,0,.13,(i%2?1:-1)*.62);
    }
  }
  const mat=makeToon({kind:'color'});
  for(const [shape, stamps] of batches){
    const mesh=new THREE.InstancedMesh(shape,mat,stamps.length);
    stamps.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  // Windblown leaves scoot towards a little pile on each stroke.
  const litter=new THREE.InstancedMesh(leaf,mat,14);
  group.add(litter);
  for(let i=0;i<14;i++)litter.setColorAt(i,new THREE.Color(i%2?'#aa7535':'#cc9e4f'));
  return (camera, month, neighbour, time) => {
    group.visible = Math.hypot(camera.position.x+38,camera.position.z-114)<46 && camera.position.y<28;
    const sweeping=neighbour?.shown && neighbour.mode==='sweep';
    litter.visible=sweeping;
    if(sweeping){
      const phase=(time*4.1)%(2*Math.PI);
      for(let i=0;i<14;i++){
        const drift=i<5 ? THREE.MathUtils.smoothstep(phase,.6+i*.19,2.5+i*.12)*(1-THREE.MathUtils.smoothstep(phase,4.5,6.28)) : 1;
        brush.position.set(-51.1-drift*.93+Math.sin(i*9)*.16,.155+.018*Math.sin(drift*Math.PI),96.67+.26*Math.cos(i*12.8));
        brush.rotation.set(.14,i*3.71+drift,.09);
        brush.scale.set(.09,.014,.046);
        brush.updateMatrix();
        litter.setMatrixAt(i,brush.matrix);
      }
      litter.instanceMatrix.needsUpdate=true;
    }
    for(const child of group.children) {
      if(child===litter)continue;
      const shape=child.geometry;
      if(shape===bloom) child.visible = month>=5 && month<=9;
      if(shape===leaf) child.visible = month>=3 && month<=11;
      if(shape===stem) child.visible = month>=3 && month<=11;
    }
  };
}
