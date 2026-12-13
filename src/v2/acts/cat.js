import * as THREE from 'three';
import {smoothCamera, toon} from './common.js';

// An orange village cat tucked against the red stool. One batch for the fur and face.
export function createCat(api) {
  const root=new THREE.Group();
  root.name='Courtyard tabby';
  root.position.set(-31.65,.205,108.98);
  api.scene.add(root);
  const fur=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),toon(0xffffff),64);
  const ears=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,4),toon(0xffffff),4);
  fur.frustumCulled=ears.frustumCulled=false;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  const wash=ctx.createRadialGradient(48,48,22,48,48,48);
  wash.addColorStop(0,'#ffffff');wash.addColorStop(1,'#ffffff00');
  ctx.fillStyle=wash;ctx.fillRect(0,0,96,96);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(.72,.72),
    new THREE.MeshBasicMaterial({color:0x362320,map:new THREE.CanvasTexture(canvas),transparent:true,opacity:.43,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.scale.y=.77;
  root.add(fur,ears,shadow);
  const brush=new THREE.Object3D(),head=new THREE.Object3D(),color=new THREE.Color();
  const ginger=0xe99748,cream=0xffedc9,stripe=0xa95528,ink=0x502f28;
  function draw(mesh,c,x,y,z,w,h,d,angle=0,face=false) {
    brush.position.set(x,y,z);
    brush.scale.set(w,h,d);
    brush.rotation.z=angle;
    brush.updateMatrix();
    if(face)brush.matrix.premultiply(head.matrix);
    mesh.setMatrixAt(mesh.count,brush.matrix);
    mesh.setColorAt(mesh.count++,color.set(c));
  }
  const cam=smoothCamera(),eye=new THREE.Vector3(),look=new THREE.Vector3();
  let time=0,age=0,active=false,stroke=-10,stopPurr,stretch=0;
  function pose(dt){
    const breath=Math.sin(time*2.3),rub=Math.max(0,1-(time-stroke)/1.8);
    const awake=active?THREE.MathUtils.smoothstep(age,2.3,3.6):0;
    stretch=THREE.MathUtils.damp(stretch,awake,4,dt);
    const blink=THREE.MathUtils.smoothstep(Math.abs((age+1)%6-1),.32,1);
    const open=stretch*blink*(1-rub);
    const flick=Math.sin(time*32)*Math.pow(Math.max(0,Math.cos(time*1.64)),32);
    fur.count=ears.count=0;
    draw(fur,ginger,.025,.103,-.04,.218,.111+.004*breath,.146);
    draw(fur,ginger,.145,.095,.036,.111,.096,.114);
    draw(fur,cream,.005,.08,.042,.135,.076,.109);
    for(const s of [-1,1]){
      draw(fur,cream,-.105+s*.039,.03,.121+stretch*.044,.043,.026,.061);
    }
    // The tail wraps over the paws, its white tip stirring in sleep.
    for(let i=0;i<24;i++){
      const a=i*.089-.33;
      draw(fur,i>=20?cream:i%7<2?stripe:ginger,.224*Math.cos(a),.042+.007*Math.sin(time*3)*i/24,
        .184*Math.sin(a)+.006,.038,.032,.035);
    }
    head.position.set(-.118,.13+.054*stretch+.003*breath,.077);
    head.rotation.set(.21-.35*stretch-.24*rub,.41,-.17+.23*stretch+.35*rub);
    head.updateMatrix();
    const face=(...args)=>draw(fur,...args,true);
    face(ginger,0,0,0,.112,.098,.097,0);
    for(const s of [-1,1]){
      const angle=-s*.38+(s===1?.23*flick:0);
      draw(ears,ginger,s*.077,.088,0,.055,.104,.048,angle,true);
      draw(ears,0xd87e68,s*.078,.093,.019,.032,.068,.038,angle,true);
      face(cream,s*.029,-.036,.078,.043,.031,.025,0);
      face(ink,s*.047,.006,.089,.021,.003+.009*open,.005,s*.09);
      if(open>.3)face(cream,s*.047-.005,.009,.094,.0035,.0035*open,.0015,0);
      face(stripe,s*.031,.062,.069,.007,.019,.005,-s*.21);
      for(const i of [-1,1])face(cream,s*.084,-.038+i*.008,.101,.041,.0016,.0016,i*s*.12);
    }
    face(0xad574d,0,-.023,.104,.012,.008,.006,0);
    for(const mesh of [fur,ears]){
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  }
  function dry(){return !api.wet() && !api.night();}
  return {
    id:'cat',icon:'🐾',zh:'陪小猫',en:'Sit with cat',priority:6,pauseWalk:true,
    available(){
      const p=api.player.position;
      return dry() && p.z>107 && p.z<111.6 && Math.abs(p.x-root.position.x)<2.3;
    },
    always(dt){
      time+=dt;
      root.visible=active || (dry() && root.position.distanceToSquared(api.camera.position)<24*24);
      if(root.visible)pose(dt);
    },
    start(){
      cam.reset();active=true;age=0;stroke=-10;
      document.body.dataset.cat='sleep';
      api.say('嘘，它睡着了。','Shh. Let it sleep.');
      api.action('摸摸头 · Stroke');
    },
    press(){
      if(time-stroke<1.8)return;
      stroke=time;
      stopPurr?.();stopPurr=api.purr();
      api.say('呼噜，呼噜……','A little purr.');
    },
    update(dt){
      age+=dt;
      if(!dry())return api.finish();
      if(age>=4 && document.body.dataset.cat==='sleep'){
        document.body.dataset.cat='awake';
        api.record('cat',()=>({month:api.month()}));
        if(time-stroke>1.8)api.say('它把小爪子往我这边挪了挪。','A slow blink. One paw a little closer.');
      }
    },
    camera(camera,dt){
      api.life.child.root.visible=false;
      const d=camera.aspect<1?1.29:.8;
      eye.copy(root.position);eye.x-=.07;eye.y+=.41;eye.z+=d;
      look.copy(root.position);look.y+=.065;
      cam.update(camera,eye,look,dt);
    },
    stop(){
      active=false;stopPurr?.();stopPurr=null;
      delete document.body.dataset.cat;
    },
  };
}
