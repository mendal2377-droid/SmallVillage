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
  for (let i=0;i<9;i++) {
    const a = i*2.4;
    limb(new V(0,.32,0),new V(Math.cos(a)*1.44,-.11,Math.sin(a)*1.44),.22);
  }
  const levels = ginkgo ? 12 : 6;
  for (let i=0;i<levels;i++) {
    const top = new V(Math.sin(i*1.2)*.19,i+1,Math.cos(i*.73)*.15);
    limb(trunk,top,.78-.54*i/levels);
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
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(15,15).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:maps.shade,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  shadow.position.y=.014;
  root.add(wood,leaves,shadow);
  const flowers=paulownia ? trumpets(buds,rand) : null;
  if(flowers) root.add(flowers);
  return {root,leaves,shadow,ginkgo,flowers,fullness};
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
      for(let i=0;i<900;i++){
        const a=rand()*6.28, d=220*Math.sqrt(rand());
        c.fillStyle='rgba(0,0,0,.72)';
        c.beginPath();c.ellipse(Math.cos(a)*d,Math.sin(a)*d,1+rand()*6,2+rand()*10,a,0,6.29);c.fill();
      }
    })};
  const trees=[oldTree(api,-56,89.5,false,maps,rand),oldTree(api,-56,-164.5,true,maps,rand),oldTree(api,-73,89,false,maps,rand,true)];
  const cam=smoothCamera(), eye=new V(), look=new V();
  let tree,age,time=0;
  const nearby=()=>trees.find(t=>t.root.position.distanceToSquared(api.player.position)<24);
  return {
    id:'shade',icon:'🍃',zh:'树下歇一会',en:'Rest in shade',priority:5,pauseWalk:true,
    available:()=>api.month()>=4 && api.month()<=11 && !api.wet() && !api.night() && !!nearby(),
    always(dt){
      time+=dt;
      const month=api.month();
      for(const t of trees){
        const distanceSq=t.root.position.distanceToSquared(api.camera.position);
        t.root.visible=distanceSq<150*150;
        if(!t.root.visible)continue;
        const leaves=t.leaves;
        leaves.visible=t.shadow.visible=month>=4 && month<=11;
        if(t.flowers){
          t.flowers.visible=(month===4||month===5) && distanceSq<55*55;
          t.flowers.material.color.setScalar(1-.9*toonUniforms.uNightGlow.value);
          t.fullness.value=month===4 ? .31 : month===5 ? .6 : 1;
        }
        leaves.material.map=month>=(t.ginkgo?10:11)?maps.gold:maps.green;
        leaves.material.color.setScalar(1-.86*toonUniforms.uNightGlow.value);
        leaves.rotation.z=.009*Math.sin(time*1.1)*(1+api.wind());
        t.shadow.rotation.y=.023*Math.sin(time*.91);
        t.shadow.material.opacity=.75*(1-toonUniforms.uNightGlow.value);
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
