import * as THREE from 'three';
import {toonUniforms} from '../toon.js';
import {smoothCamera} from './common.js';

const V = THREE.Vector3;
function paintedMap(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'),size);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Paint a spray once, then turn it in three dimensions around the ends of the boughs.
function leafWash(rand, gold) {
  return paintedMap(384, (ctx,w) => {
    const colors = gold ? ['#99532a','#d68a29','#fbbd30','#ffdc56','#ffef91']
      : ['#234d3a','#367551','#579b51','#97c852','#d7e974'];
    for (let i=0;i<114;i++) {
      const a = i*2.4, r = 142*Math.sqrt(rand());
      const x = w/2+r*Math.cos(a), y = w/2+r*Math.sin(a);
      for (let j=0;j<126;j++) {
        const b = rand()*6.28, d = 41*Math.sqrt(rand());
        const dy = Math.sin(b)*d;
        const light = (w-y)/w*3.8 - dy/36 + rand()*1.5 - .6;
        ctx.fillStyle = colors[THREE.MathUtils.clamp(Math.floor(light),0,4)];
        ctx.beginPath();
        ctx.ellipse(x+Math.cos(b)*d,y+dy,1.5+rand()*2.6,2+rand()*3,b,0,6.29);
        ctx.fill();
      }
    }
  });
}

// Small flared corollas with curled lips and a warm throat, all in one instanced draw.
function trumpets(points,rand) {
  const vertices=[], colors=[], indices=[];
  const rows=[[0,.024,0x866249],[.035,.033,0xb37ac2],[.135,.052,0xc29bea],[.18,.083,0xfff1ff],[.162,.054,0xe0c1fa],[.082,.024,0xffdd81]];
  const segments=10;
  rows.forEach(([h,r,color],j)=>{
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments, flute=Math.cos(5*a);
      vertices.push(r*Math.sin(a),-h+(j===3?.017*flute:0),r*Math.cos(a)+h*h);
      colors.push(...new THREE.Color(color).toArray());
      const k=j*segments+i, n=j*segments+(i+1)%segments;
      if(j)indices.push(k,n,n-segments,k,n-segments,k-segments);
      if(j===rows.length-1 && i>0 && i<segments-1)indices.push(j*segments,k,n);
    }
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mesh=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),points.length);
  const o=new THREE.Object3D();
  points.forEach(([p,a,s],i)=>{
    o.position.copy(p);
    o.rotation.set(-.28-rand()*.59,a,0,'YXZ');
    o.scale.setScalar(s);
    o.updateMatrix();
    mesh.setMatrixAt(i,o.matrix);
  });
  return mesh;
}

function oldTree(api,x,z,ginkgo,maps,rand,paulownia=false) {
  const root = new THREE.Group();
  root.name = paulownia ? 'Lane paulownia' : ginkgo ? 'School ginkgo' : 'Lane scholar tree';
  root.position.set(x,api.village.data.nav.ground,z);
  api.scene.add(root);
  api.walk.setDynamic(root.name,{cx:x,cz:z,hx:.57,hz:.57,c:1,s:0,low:0,high:4});
  const bark = [], crowns = [], brush = new THREE.Object3D();
  const up = new V(0,1,0);
  function limb(a,b,r) {
    const dir = b.clone().sub(a);
    brush.position.lerpVectors(a,b,.5);
    brush.scale.set(r,dir.length()+r*.42,r);
    brush.quaternion.setFromUnitVectors(up,dir.normalize());
    brush.updateMatrix();
    bark.push(brush.matrix.clone());
  }
  const buds=[];
  function cluster(p) {
    const top=p.clone().add(new V(.1,.68,.09));
    limb(p,top,.027);
    for(let i=0;i<13;i++){
      const a=i*2.4, s=1.34-i*.046;
      const base=p.clone().lerp(top,i/13);
      const end=base.clone().add(new V(Math.sin(a)*.16*s,.068,Math.cos(a)*.16*s));
      limb(base,end,.012);
      buds.push([end,a,s]);
    }
  }
  function spray(tip,size) {
    if(paulownia) {
      cluster(tip);
      const branch=tip.clone().add(new V(.66*Math.cos(tip.x),.49,.66*Math.sin(tip.x)));
      limb(tip,branch,.03);
      cluster(branch);
    }
    for (let i=0;i<3;i++) {
      brush.rotation.set(0,0,rand()*.88-.44);
      brush.position.copy(tip);
      const spread=i===0?0:1.12;
      brush.position.x += spread*Math.cos(i*3+tip.x);
      brush.position.z += spread*Math.sin(i*3+tip.x);
      brush.position.y += i*.28;
      brush.scale.set(size*1.37,size*1.18,1);
      brush.updateMatrix();
      crowns.push(brush.matrix.clone());
    }
  }
  function fork(base,a,length,r,depth) {
    const tip = base.clone().add(new V(Math.cos(a)*length, length*(.38+rand()*.7),Math.sin(a)*length));
    limb(base,tip,r);
    if (!depth) { spray(tip,2.1+rand()*1.55); return; }
    for (const sign of [-1,1]) fork(tip,a+sign*(.33+rand()*.76),length*.65,r*.54,depth-1);
  }
  let trunk = new V();
  const spine=[trunk];
  for (let i=0;i<9;i++) {
    const a = i*2.4;
    limb(new V(0,.32,0),new V(Math.cos(a)*1.44,-.11,Math.sin(a)*1.44),.22);
  }
  const levels = ginkgo ? 12 : 6;
  for (let i=0;i<levels;i++) {
    const top = new V(Math.sin(i*1.2)*.19,i+1,Math.cos(i*.73)*.15);
    spine.push(top);
    trunk=top;
    if (i<2) continue;
    for (let j=0;j<(ginkgo?1:2);j++) {
      const a = i*2.4+j*2.95;
      fork(top,a,ginkgo ? 2.3-i*.123 : 2.35+rand()*.75,.32-i*.014,2);
    }
  }
  fork(trunk,1.4,1.3,.21,2);
  if(!paulownia) {
    for(let i=0;i<9;i++)spray(new V(2.2*Math.cos(i*2.4),5.6+i*.35,2.2*Math.sin(i*2.4)),2.9);
  }
  if(paulownia) {
    const low=new V(.65,3.3,.61);
    limb(new V(0,2.7,0),low,.13);
    for(let i=0;i<5;i++){
      const p=new V(1.1+i*.29,3.28+rand()*.53,1.53-i*.26);
      limb(low,p,.037);
      cluster(p);
    }
  }
  const wood = new THREE.InstancedMesh(new THREE.CylinderGeometry(.81,1,1,11),
    new THREE.MeshLambertMaterial({map:maps.bark}),bark.length);
  bark.forEach((m,i)=>{
    wood.setMatrixAt(i,m);
    wood.setColorAt(i,new THREE.Color(0x806c54).multiplyScalar(.76+rand()*.45));
  });
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({map:maps.green,side:THREE.DoubleSide,alphaTest:.42}),crowns.length);
  // Face each painted tuft toward the viewer, including when seen from underneath.
  const fullness={value:1};
  leaves.material.onBeforeCompile = shader => {
    shader.uniforms.fullness=fullness;
    shader.vertexShader='uniform float fullness;\n'+shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      mvPosition.xy += mat2(instanceMatrix) * position.xy * fullness;
      gl_Position = projectionMatrix * mvPosition;
    `);
  };
  crowns.forEach((m,i)=>{
    leaves.setMatrixAt(i,m);
    leaves.setColorAt(i,new THREE.Color().setScalar(Math.min(1,.46+m.elements[13]*.057)));
  });
  // One continuous, tapered trunk, with a slight flare where the roots meet it.
  const stem=new THREE.CylinderGeometry(.22,.72,1,12,levels*4,true);
  const path=new THREE.CatmullRomCurve3(spine);
  const pos=stem.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=pos.getY(i)+.5, center=path.getPoint(u);
    const width=1+.19*Math.exp(-u*levels*2)+.035*Math.cos(21*pos.getX(i));
    pos.setXYZ(i,center.x+pos.getX(i)*width,center.y,center.z+pos.getZ(i)*width);
  }
  stem.computeVertexNormals();
  root.add(new THREE.Mesh(stem,new THREE.MeshLambertMaterial({map:maps.bark,color:0x806c54})),wood,leaves);
  const flowers=paulownia ? trumpets(buds,rand) : null;
  if(flowers) root.add(flowers);
  return {root,leaves,ginkgo,flowers,fullness};
}

// Take a few samples from the actual leafy meshes, preserving their distinct outlines.
// Only nearby trees need individual sprays. The original meshes carry the distant colour.
function paintedGrove(api,maps) {
  const {village,camera}=api;
  const trees=[];
  village.kitMatSway.userData.svUniforms.uLeafWash.value=maps.green;
  for(const [key,records] of Object.entries(village.data.instances)){
    const asset=village.data.assets[key];
    if(!asset?.lods.leafy || !['poplar','broadleaf'].includes(asset.family))continue;
    const g=village.geometryByName(asset.lods.leafy[0]);
    if(!g)continue;
    const points=g.attributes.position;
    g.computeBoundingBox();
    const top=g.boundingBox.max.y;
    const poplar=asset.family==='poplar';
    const samples=[];
    // Farthest-point sampling distributes tufts evenly without favouring dense geometry.
    const gaps=new Float32Array(points.count).fill(Infinity);
    const seed=new V(0,top*.28,0), p=new V();
    for(let k=0;k<20;k++){
      let best=-1, index=-1;
      for(let j=0;j<points.count;j++){
        p.fromBufferAttribute(points,j);
        if(p.y<top*(poplar?.32:.47))continue;
        gaps[j]=Math.min(gaps[j],p.distanceToSquared(seed));
        if(gaps[j]>best){best=gaps[j];index=j;}
      }
      if(index<0 || best<.09)break;
      seed.fromBufferAttribute(points,index);
      samples.push(seed.clone());
    }
    for(const r of records)trees.push({r,samples,poplar,months:asset.months.leafy,d:0});
  }
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({map:maps.green,alphaTest:.46}),1600);
  mesh.name='Painted grove';
  mesh.frustumCulled=false;
  mesh.count=0;
  api.scene.add(mesh);
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.uTime=toonUniforms.uTime;
    shader.uniforms.uWind=toonUniforms.uWind;
    shader.vertexShader='uniform float uTime, uWind;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec3 center=instanceMatrix[3].xyz;
      float fade=1.-smoothstep(25.,44.,distance(cameraPosition,center));
      float phase=uTime*(1.3+uWind*1.6)+center.x*.21+center.z*.17;
      float amount=(.035*center.y+.0035*center.y*center.y)*(.15+uWind)*.5;
      center.xz+=amount*vec2(sin(phase)+.45*sin(phase*2.3+1.7),.6*cos(phase*.8+.6));
      vec4 mvPosition=modelViewMatrix*vec4(center,1.);
      // Bring the painted surface just in front of the angular crown.
      mvPosition.xyz*=1.-min(.17,.38*length(instanceMatrix[0].xy)*fade/max(.1,length(mvPosition.xyz)));
      mvPosition.xy+=mat2(instanceMatrix)*position.xy*fade;
      gl_Position=projectionMatrix*mvPosition;
    `);
  };
  const last=new V(Infinity,0,0), brush=new THREE.Object3D(), near=[];
  let previous=0;
  return month=>{
    mesh.material.color.setScalar(.88-.76*toonUniforms.uNightGlow.value);
    if(previous===month && last.distanceToSquared(camera.position)<16)return;
    last.copy(camera.position);
    previous=month;
    mesh.material.map=month===10?maps.gold:maps.green;
    near.length=0;
    for(const t of trees){
      if(!t.months.includes(month))continue;
      t.d=(last.x-t.r[0])**2+(last.z-t.r[2])**2;
      if(t.d<52**2 && last.y<60)near.push(t);
    }
    near.sort((a,b)=>a.d-b.d);
    let n=0;
    for(const {r,samples,poplar} of near){
      if(n+samples.length>mesh.instanceMatrix.count)break;
      const [x,y,z,a,sx,sz,sy]=r, c=Math.cos(a),s=Math.sin(a);
      for(const p of samples){
        brush.position.set(x+.96*(c*p.x*sx+s*p.z*sz),y+p.y*sy-.12,z+.96*(-s*p.x*sx+c*p.z*sz));
        brush.scale.set((poplar?1.82:3.12)*sx,(poplar?2.36:2.52)*sy,1);
        brush.rotation.z=.29*Math.sin(p.y*5+a);
        brush.updateMatrix();
        mesh.setMatrixAt(n++,brush.matrix);
      }
    }
    mesh.count=n;
    mesh.visible=n>0;
    mesh.instanceMatrix.needsUpdate=true;
  };
}

export function createShade(api) {
  let seed=9876;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const maps={green:leafWash(rand,false),gold:leafWash(rand,true),
    bark:paintedMap(256,(c,w)=>{
      c.fillStyle='#dbcdb5';c.fillRect(0,0,w,w);
      for(let i=0;i<750;i++){
        const x=rand()*w,y=rand()*w;
        c.strokeStyle=i%3?'#26191456':'#fff4cb80';
        c.lineWidth=.4+rand()*2;
        c.beginPath();c.moveTo(x,y);
        c.quadraticCurveTo(x+rand()*7-4,y+16,x+rand()*8-4,y+rand()*68);
        c.stroke();
      }
    }),
    shade:paintedMap(512,(c,w)=>{
      c.translate(w/2,w/2);
      const wash=c.createRadialGradient(0,0,18,0,0,239);
      wash.addColorStop(0,'#272540bc'); wash.addColorStop(.7,'#252f4b91'); wash.addColorStop(1,'#38455700');
      c.fillStyle=wash; c.fillRect(-256,-256,512,512);
      c.globalCompositeOperation='destination-out';
      for(let i=0;i<2450;i++){
        const a=rand()*6.28, d=220*Math.sqrt(rand());
        c.fillStyle='rgba(0,0,0,.72)';
        c.beginPath();c.ellipse(Math.cos(a)*d,Math.sin(a)*d,1+rand()*3,1.5+rand()*5,a+rand(),0,6.29);c.fill();
      }
    })};
  const trees=[oldTree(api,-56,89.5,false,maps,rand),oldTree(api,-56,-164.5,true,maps,rand),oldTree(api,-73,89,false,maps,rand,true)];
  const cam=smoothCamera(), eye=new V(), look=new V();
  let tree,age,time=0;
  toonUniforms.uShadeMap.value=maps.shade;
  trees.forEach((t,i)=>{
    const {x,z}=t.root.position;
    toonUniforms.uCrowns.value[i].set(x,z+(i===0?1.25:0),t.ginkgo?8:6,t.ginkgo?1/12:1/19);
  });
  const updateGrove=paintedGrove(api,maps);
  const nearby=()=>trees.find(t=>t.root.position.distanceToSquared(api.player.position)<24);
  return {
    crowns: trees.map(tree => tree.root.position),
    id:'shade',icon:'🍃',zh:'树下歇一会',en:'Rest in shade',priority:5,pauseWalk:true,
    available:()=>api.month()>=4 && api.month()<=11 && !api.wet() && !api.night() && !!nearby(),
    always(dt){
      time+=dt;
      const month=api.month();
      updateGrove(month);
      const leafy=month>=4 && month<=11;
      toonUniforms.uShadeStrength.value=leafy && !api.night() && trees.some(t=>t.root.position.distanceToSquared(api.camera.position)<70*70)
        ? toonUniforms.uSunGlint.value*(1-toonUniforms.uRain.value) : 0;
      for(const t of trees){
        const distanceSq=t.root.position.distanceToSquared(api.camera.position);
        t.root.visible=distanceSq<150*150;
        if(!t.root.visible)continue;
        const leaves=t.leaves;
        leaves.visible=leafy;
        if(t.flowers){
          t.flowers.visible=(month===4||month===5) && distanceSq<55*55;
          t.flowers.material.color.setScalar(1-.9*toonUniforms.uNightGlow.value);
          t.fullness.value=month===4 ? .31 : month===5 ? .6 : 1;
        }
        leaves.material.map=month>=(t.ginkgo?10:11)?maps.gold:maps.green;
        leaves.material.color.setScalar(1-.86*toonUniforms.uNightGlow.value);
        leaves.rotation.z=.009*Math.sin(time*1.1)*(1+api.wind());
      }
    },
    start(){
      tree=nearby();
      if(!tree)return api.finish();
      cam.reset(); age=0;
      document.body.dataset.shade='rest';
      if(tree.flowers)api.say('泡桐树下','Under the paulownia');
      else api.say(tree.ginkgo?'银杏树下':'老槐树下',tree.ginkgo?'Under the ginkgo':'Under the old scholar tree');
      api.action('起来 · Get up');
      api.breeze();
    },
    press(){if(age>.5)api.finish();},
    update(dt){
      const last=age;
      age+=dt;
      if(last<5 && age>=5){
        api.say('睡醒了，树影已经挪到了脚边。','When I woke, the shade had moved to my feet.');
        api.record('shade',()=>({month:api.month()}));
      }
      if(last<11 && age>=11)document.body.dataset.shade='quiet';
      if(Math.floor(last/12)!==Math.floor(age/12))api.breeze();
    },
    camera(camera,dt){
      api.life.child.root.visible=false;
      const p=tree.root.position, u=THREE.MathUtils.smoothstep(age,0,3);
      eye.set(p.x+1.6,p.y+1.5-1.22*u,p.z+1.7);
      look.set(p.x+.27+.26*Math.sin(age*.31),p.y+3.1+4*u,p.z+1.2);
      cam.update(camera,eye,look,dt,5);
    },
    stop(){delete document.body.dataset.shade;},
  };
}
