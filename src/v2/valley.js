import {wildlife} from './wildlife.js';
import {ferns} from './ferns.js';
import {herd} from './dinosaurs.js';
import * as T from 'three';
const {sin,cos,PI,hypot,atan2}=Math;
const V=T.Vector3;
const ink=0x28273a, cream=0xffedbd, honey=0xffb640, jade=0x39c59e, red=0xe75337;

// Static scenery and moving creatures each share a small set of instanced meshes.
function palette(scene,capacity){
  const brush=new T.Object3D(),color=new T.Color(),base=new T.Matrix4();
  function batch(geometry,unlit=false){
    const mesh=new T.InstancedMesh(geometry,unlit?new T.MeshBasicMaterial():new T.MeshLambertMaterial({flatShading:true}),capacity);
    mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);return mesh;
  }
  const shapes=[batch(new T.IcosahedronGeometry(1,1)),batch(new T.CylinderGeometry(.76,1,1,7)),batch(new T.BoxGeometry()),batch(new T.OctahedronGeometry()),batch(new T.IcosahedronGeometry(1),true)];
  function origin(x=0,z=0,a=0,y=0,s=1){
    base.makeRotationY(a).scale(new V(s,s,s)).setPosition(x,y,z);
  }
  function paint(c,x,y,z,w,h=w,d=w,roll=0,pitch=0,yaw=0,k=0){
    const m=shapes[k];
    brush.position.set(x,y,z);brush.scale.set(w,h,d);
    brush.rotation.set(pitch,yaw,roll,'YXZ');brush.updateMatrix();
    m.setMatrixAt(m.count,brush.matrix.premultiply(base));
    m.setColorAt(m.count++,color.set(c));
  }
  return {paint,origin,reset(){for(const m of shapes)m.count=0;},flush(){
    for(const m of shapes){m.visible=m.count>0;if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}}
  }};
}

function landscape(scene,flora){
  const {paint:b,origin,flush}=palette(scene,3500);
  let seed=173;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  // Paint the clearing and soft plant shadows once, in the same coordinates as the roots.
  const grass=document.createElement('canvas');grass.width=grass.height=1536;
  const ground=grass.getContext('2d');
  ground.fillStyle='#95bd57';ground.fillRect(0,0,1536,1536);
  ground.translate(768,768);ground.scale(16,16);
  function patch(x,z,r,rgb){
    const shade=ground.createRadialGradient(x,z,0,x,z,r);
    shade.addColorStop(0,'rgba('+rgb+',.72)');shade.addColorStop(1,'rgba('+rgb+',0)');
    ground.fillStyle=shade;ground.fillRect(x-r,z-r,2*r,2*r);
  }
  let noise=879;
  const speck=()=> (noise=noise*16807%2147483647)/2147483647;
  for(let i=0;i<350;i++)patch(speck()*90-45,speck()*90-45,1+speck()*6,i%3?'172,208,85':'67,143,74');
  for(let i=0;i<32000;i++){
    ground.fillStyle=i%2?'#fffba329':'#3b772425';
    ground.fillRect(speck()*84-42,speck()*84-42,.03+speck()*.13,.065);
  }
  for(const [x,z] of [[-17,6],[18,-16]])patch(x,z,8,'23,109,87');
  const groundMap=new T.CanvasTexture(grass);groundMap.colorSpace=T.SRGBColorSpace;
  const floor=new T.Mesh(new T.PlaneGeometry(96,96),new T.MeshLambertMaterial({map:groundMap}));
  floor.rotation.x=-PI/2;scene.add(floor);
  for(let i=0;i<70;i++){
    const a=i*2.4,r=44+rand()*13;
    origin(sin(a)*r,cos(a)*r,a);
    b(i%2?0x36877b:0x527d80,0,2,0,5+rand()*7,6+rand()*21,8);
    b(0x549d52,0,5,-4,5,4,5);
    b(0xfff8dc,0,19+rand()*15,9,11,2,4,0,0,0,4);
  }
  const ponds=[[-17,6],[18,-16]];
  const inWater=(x,z)=>ponds.some(([px,pz])=>((x-px)/6.4)**2+((z-pz)/4.4)**2<1);
  for(let i=0;i<56;i++){
    const a=i*2.4,r=i<40?35+rand()*5:16+rand()*14;
    const x=r*sin(a),z=r*cos(a);
    if(Math.abs(x)<6 || (z>19 && r<34))continue;
    origin(x,z,a);
    const h=6+rand()*8;
    if(inWater(x,z))continue;
    b(0x925d38,0,h/2,0,.39,h,.39,.04,0,0,1);
    flora.plant(x,h,z,5.4,true,true);
    patch(x,z,5,'31,100,60');
  }
  for(let i=0;i<280;i++){
    const a=rand()*PI*2,r=rand()*36;
    origin(sin(a)*r,cos(a)*r,a);
    const size=.16+rand()*.52;
    if(inWater(sin(a)*r,cos(a)*r))continue;
    if(Math.abs(sin(a)*r)<3.2 && Math.abs(cos(a)*r-22)<3)continue;
    patch(sin(a)*r,cos(a)*r,size+.76,'44,102,43');
    flora.plant(sin(a)*r,.02,cos(a)*r,.52+size*.84,false,i%8===1);
    if(i%4===0)b(0x488036,0,(size+.24)/2,0,.026,size+.24,.026,0,0,0,1);
    if(i%4===0)for(let j=0;j<5;j++)b(i%8?honey:0xff7777,.12*cos(j*1.26),size+.24,.12*sin(j*1.26),.116,.09,.116);
  }
  // Three landmarks you can recognise even without the compass.
  for(let j=0;j<8;j++){
    origin(-24+3*cos(j),-15+3*sin(j),j);
    const h=2.2+1.6*sin(j*1.7)**2;
    b(cream,0,h/2,0,.45,h,.45,0,0,0,1);
    b(j%2?0xe94650:0xf47b3e,0,h,0,1.68,.84,1.68);
    for(let k=0;k<7;k++)b(cream,1.12*cos(k),h+.57,1.12*sin(k),.21,.09,.21);
  }
  for(let j=0;j<11;j++){
    origin(27+3*sin(j),8+5*cos(j),j);
    b(j%2?0xba86dc:0x8279cc,0,1,0,1.1,2+2*sin(j)**2,1.25,.3,0,0,3);
  }
  origin(0,-34);
  for(let i=-2;i<=2;i++){
    b(0x536d69,i*3.1,2,0,3.55,7+cos(i)*2,3);
    b(0x6bb853,i*3.1,8+cos(i)*2,0,3.7,1.28,3.2);
  }
  b(0x65dee3,0,5,3.04,5,10,.35,0,0,0,2);
  b(0x5bd1d6,0,.04,3.3,6,.14,2);
  origin();
  for(const [x,z] of ponds){
    b(0x42bece,x,.04,z,6,.07,4);
    for(let j=0;j<8;j++)b(0x318a62,x+4*sin(j),.12,z+2*cos(j),.72,.05,.6);
  }
  for(const [x,z] of [[-21,-13],[23,7],[1,-28]]){
    origin(x,z);
    for(let j=0;j<9;j++){
      const a=j*.698;
      b(0xad713a,1.35*sin(a),.23,1.35*cos(a),.74,.27,.26,0,0,a);
    }
    for(let j=0;j<3;j++)b(0xf18144,3+j*.92,1,-1,.92,1+j*.64,.86);
  }
  flush();
}

export function valley(api,renderer,ambience,arch){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.08,135);
  scene.background=new T.Color(0x94e3fa);
  scene.fog=new T.Fog(0xc4efda,20,78);
  scene.add(new T.HemisphereLight(0xfff6df,0xa1c59a,1.85));
  const sun=new T.DirectionalLight(0xfff0c9,2.05);
  sun.position.set(-12,24,10);scene.add(sun);
  const flora=ferns(scene),critters=wildlife(scene);
  const {ant,butterfly}=critters;
  landscape(scene,flora);
  const gate=arch();gate.position.z=26;gate.rotation.y=PI;scene.add(gate);
  const {paint:b,origin,reset,flush}=palette(scene,1200);
  const panel=document.createElement('section');
  panel.id='valley';panel.hidden=true;
  panel.innerHTML=`
    <header><button data-home>‹ 回村 Home</button><strong></strong><button data-pause>Ⅱ</button></header>
    <div class="v-task"><b></b><span></span></div>
    <div class="v-mark" hidden></div><div class="v-arrow">➤</div>
    <div class="v-pick"><button>🫧 泡泡枪<small>1 Bubble gun</small></button><button>🛡️ 小坦克<small>2 Tank</small></button><button>🌈 彩虹弹<small>3 Rocket</small></button></div>
    <div class="v-stick"><i></i></div><button class="v-go">发射<br>Fire</button>
    <div class="v-sheet" hidden><article><h2></h2><p></p><button data-resume></button><button data-home>回村 Home</button></article></div>`;
  document.body.append(panel);
  const el=s=>panel.querySelector(s),sheet=el('.v-sheet'),stick=el('.v-stick');
  const keys=new Set(),hero=new V(),focus=new V(),aim=new V(),home=new V(0,0,26);
  const choices=[...panel.querySelectorAll('.v-pick button')];
  const eggs=[[-21,-13],[23,7],[1,-28]].map(([x,z])=>new V(x,0,z));
  const frogs=[new V(-17,0,6),new V(18,0,-16)];
  const enemies=[[-9,1],[15,6],[13,-8],[-22,-8],[-5,-20],[6,-28]].map(([x,z],i)=>({home:new V(x,0,z),p:new V(),rex:i===2||i===4}));
  const shots=[],rings=[];
  let mode='off',tool=0,yaw=0,face=0,t=0,hp,inv,found,cool,held,stickId,dragId,lastX,sx,sy,notice,until,heal,pace;
  const mark=el('.v-mark'),ray=new T.Raycaster(),cursor=new T.Vector2();
  let aimHeight=0;
  const aimPlane=new T.Plane(new V(0,1,0),0),point=new V(),projected=new V();
  const hit=new T.Sphere(),contact=new V();
  let lastPulse=-1,pinned=false,tracking=null,mouseFire=false,aiming=false;
  function releaseAim(){
    pinned=aiming=false;tracking=null;mark.hidden=true;
  }
  function pointAt(e){
    const rect=panel.getBoundingClientRect();
    cursor.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    ray.setFromCamera(cursor,camera);
    // Pick at bubble height so a sideways click stays level on screen.
    aimHeight=aiming||tool===1?.08:tool===2?1.12:.93;
    aimPlane.constant=-aimHeight;
    tracking=null;
    let near=Infinity;
    for(const enemy of enemies){
      hit.center.copy(enemy.p);hit.center.y=enemy.rex?2:1;
      hit.radius=enemy.rex?2.15:1.25;
      if(ray.ray.intersectSphere(hit,contact)){
        const distance=contact.distanceTo(camera.position);
        if(distance<near){tracking=enemy;near=distance;}
      }
    }
    if(tracking)point.copy(tracking.p);
    else if(!ray.ray.intersectPlane(aimPlane,point)){
      point.copy(ray.ray.direction);point.y=0;point.setLength(35).add(hero);
    }
    point.y=0;
    pinned=true;
    turnToPoint();
  }
  function turnToPoint(){
    if(tracking)point.copy(tracking.p);
    if(point.distanceToSquared(hero)>.01)face=atan2(hero.x-point.x,hero.z-point.z);
  }
  function sound(name){if(ambience.enabled)api.sounds[name]();}
  function message(text,seconds=2){notice=text;until=t+seconds;}
  function clear(){
    releaseAim();mouseFire=false;keys.clear();sx=sy=0;held=false;stickId=dragId=null;
    stick.firstChild.style.transform='';
  }
  function choose(i){
    tool=i;
    choices.forEach((c,j)=>c.setAttribute('aria-pressed',String(i===j)));
    message(['连发泡泡 · Rapid bubbles','护盾冲击 · Shield pulse','彩虹爆开 · Rainbow burst'][i]);
  }
  function begin(){
    lastPulse=-1;delete panel.dataset.pulse;
    clear();hero.set(0,0,19);face=yaw=t=cool=pace=heal=0;hp=5;inv=3;found=0;
    shots.length=rings.length=0;
    enemies.forEach(e=>{e.p.copy(e.home);e.stun=0;e.a=0;e.stride=0});
    eggs.forEach(p=>p.found=false);
    mode='play';delete panel.dataset.won;sheet.hidden=true;choose(tool);
    message(matchMedia('(pointer:fine)').matches?'WASD · 左键 Fire · 右键 Aim · Q/R Turn':'摇杆 · Drag to turn · Tap Fire',6);
  }
  function breakTime(next){
    mode=next;clear();sheet.hidden=false;
    if(next==='won'){shots.length=rings.length=0;panel.dataset.won='yes';yaw=0;hero.set(0,0,26);face=0;}
    el('h2').textContent={won:'小恐龙回家啦！',pause:'恐龙谷 · Dino Valley',lost:'歇一会儿 · Take a breath'}[next];
    el('article p').textContent={won:'Three little dinosaurs are safe!',pause:'跟着蝴蝶找蛋。Follow the butterfly. Frogs heal you.',lost:'青蛙帮你恢复了体力。Keep your eggs and try again.'}[next];
    el('[data-resume]').textContent=next==='won'?'再玩一次 · Again':'继续 · Continue';
  }
  function resume(){
    if(mode==='won')return begin();
    if(mode==='lost'){hero.set(0,0,19);hp=5;inv=4;yaw=0;enemies.forEach(e=>e.p.copy(e.home));}
    sheet.hidden=true;mode='play';
  }
  choices.forEach((b,i)=>b.onclick=()=>choose(i));
  el('[data-resume]').onclick=resume;
  el('[data-pause]').onclick=()=>breakTime('pause');
  panel.querySelectorAll('[data-home]').forEach(b=>b.onclick=()=>api.finish());
  function key(e){
    if(mode==='off'||e.ctrlKey||e.metaKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(e.code==='Tab'||e.code==='Enter')return;
    e.preventDefault();
    if(e.type==='keyup'){keys.delete(e.code);return;}
    if(e.repeat)return;
    if(e.code==='Escape')return mode==='play'?breakTime('pause'):resume();
    if(mode!=='play')return;
    keys.add(e.code);
    if(e.code==='KeyF'){releaseAim();message('自动瞄准 · Auto aim');}
    if(e.code==='Space')fire();
    if(/^Digit[123]$/.test(e.code))choose(Number(e.code.at(-1))-1);
  }
  for(const event of ['keydown','keyup'])window.addEventListener(event,key,true);
  addEventListener('blur',()=>{if(mode==='play')breakTime('pause')});
  function steer(e){
    const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
    const radius=r.width*.33,d=Math.max(radius,hypot(dx,dy));
    sx=dx/d;sy=dy/d;stick.firstChild.style.transform='translate('+sx*radius+'px,'+sy*radius+'px)';
  }
  // Mouse events also report the second button when both are held.
  panel.oncontextmenu=e=>{if(mode==='play')e.preventDefault();};
  panel.onmousedown=e=>{
    if(e.sourceCapabilities?.firesTouchEvents||mode!=='play'||e.target.closest('button,.v-stick,header,.v-pick'))return;
    if(e.button===2){
      e.preventDefault();aiming=true;pointAt(e);message('F 自动瞄准 · F for auto aim');
    }else if(e.button===0){mouseFire=true;pointAt(e);fire();}
  };
  window.addEventListener('mouseup',e=>{
    if(e.button===0)mouseFire=false;
    if(e.button===2)aiming=false;
  });
  panel.onpointerdown=e=>{
    if(e.pointerType==='mouse'){
      if(e.button===2)return;
      if(e.button===0&&!e.target.closest('button,.v-stick'))return;
    }else releaseAim();
    if(mode!=='play')return;
    if(stick.contains(e.target)){stickId=e.pointerId;steer(e);}
    else if(e.target.closest('.v-go')){held=true;fire();}
    else if(!e.target.closest('button')){dragId=e.pointerId;lastX=e.clientX;}
    else return;
    panel.setPointerCapture(e.pointerId);
  };
  panel.onpointermove=e=>{
    if(e.pointerType==='mouse'&&((aiming&&(e.buttons&2))||(mouseFire&&(e.buttons&1))))pointAt(e);
    if(e.pointerId===stickId)steer(e);
    if(e.pointerId===dragId){yaw-=(e.clientX-lastX)*.008;lastX=e.clientX;}
  };
  panel.onlostpointercapture=e=>{
    if(e.pointerId===stickId){sx=sy=0;stickId=null;stick.firstChild.style.transform='';}
    else if(e.pointerId===dragId)dragId=null;
    else held=false;
  };

  function repel(e){
    e.stun=4;
    e.p.addScaledVector(aim.subVectors(e.p,hero).normalize(),2.4).clampLength(0,34);
  }
  function burst(p,r,c){
    rings.push({p:p.clone(),age:0,r,c});
    for(const e of enemies)if(e.p.distanceTo(p)<r+1)repel(e);
  }
  // Both the model and the shot start at the character's right hand.
  function handOffset(){return tool===2?.56:.48;}
  function reach(){return pinned?Math.min(18.4,point.distanceTo(hero)):18.4;}
  function launcherAngle(){return face+atan2(handOffset(),reach());}
  function fire(){
    if(cool>0 || mode!=='play')return;
    panel.dataset.pulse=String(t);lastPulse=t;
    cool=[.28,1.5,1.12][tool];
    if(tool===1){burst(hero,7,jade);inv=Math.max(inv,.85);sound('boing');return;}
    if(pinned)turnToPoint();
    let target=null,d=17;
    if(!pinned)for(const e of enemies){
      const gap=e.p.distanceTo(hero);
      if(e.stun<=0 && gap<d){d=gap;target=e;}
    }
    if(target)face=atan2(hero.x-target.p.x,hero.z-target.p.z);
    const angle=launcherAngle(),offset=handOffset(),distance=hypot(reach(),offset);
    const dir=new V(-sin(angle),0,-cos(angle));
    const p=new V(hero.x+offset*cos(face),0,hero.z-offset*sin(face));
    const start=Math.min(1.1,distance);
    p.addScaledVector(dir,start);
    shots.push({p,range:distance-start,dir,age:0,type:tool});
    sound(tool===0?'pick':'swish');
  }
  function tick(dt){
    t+=dt;inv-=dt;heal-=dt;cool-=dt;
    const down=(a,b)=>+(keys.has(a)||keys.has(b));
    yaw+=(down('KeyQ','KeyQ')-down('KeyR','KeyR'))*dt*2;
    const x=sx+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    const z=sy+down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    aim.set(x*cos(yaw)+z*sin(yaw),0,z*cos(yaw)-x*sin(yaw)).clampLength(0,1);
    if(aim.lengthSq()>.01){
      face=atan2(-aim.x,-aim.z);pace+=dt*10;
      hero.addScaledVector(aim,dt*(tool===1?4.7:6.6)).clampLength(0,34);
    }
    if(pinned)turnToPoint();
    if(mouseFire||held||keys.has('Space'))fire();
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i];s.age+=dt;const step=Math.min(s.range,dt*23);s.p.addScaledVector(s.dir,step);s.range-=step;
      if(s.range<=0 || enemies.some(e=>e.stun<=0 && e.p.distanceTo(s.p)<1.55)){
        burst(s.p,s.type===0?1.2:5.8,s.type===0?0x83edff:0xff72c5);
        shots.splice(i,1);
      }
    }
    for(let i=rings.length-1;i>=0;i--)if((rings[i].age+=dt)>.42)rings.splice(i,1);
    for(const [i,e] of enemies.entries()){
      e.stun-=dt;
      if(e.stun>0)continue;
      const hunt=e.p.distanceTo(hero)<(e.rex?13:10) && hero.distanceTo(home)>8;
      if(hunt)aim.copy(hero);
      else aim.set(e.home.x+3*sin(t*.5+i),0,e.home.z+3*cos(t*.5+i));
      aim.sub(e.p);
      const turn=atan2(-aim.x,-aim.z)-e.a;
      e.a+=atan2(sin(turn),cos(turn))*(1-Math.exp(-8*dt));
      const distance=Math.min(aim.length(),dt*(hunt?(e.rex?3.6:3.05):1.45));
      e.p.addScaledVector(aim.normalize(),distance);
      e.stride+=distance*2.85;
      if(inv<=0 && e.p.distanceTo(hero)<(e.rex?2.1:1.55)){
        hp--;inv=2;repel(e);sound('boing');message('找青蛙补心 · Frogs heal you');
        if(hp<=0){breakTime('lost');return;}
      }
    }
    for(const f of frogs)if(hp<5 && heal<=0 && f.distanceTo(hero)<3.5){
      hp++;heal=1.5;sound('chime');message('青蛙朋友 · +1 ♥');
    }
    for(const egg of eggs)if(!egg.found && egg.distanceTo(hero)<2.2){
      egg.found=true;found++;sound('chime');message('找到啦！ Egg '+found+' / 3');
    }
    if(hero.distanceTo(home)<2){
      if(found===3){api.record('valley',()=>({rescued:true}));sound('chime');breakTime('won');}
      else api.finish();
      return;
    }
    let target=home,d=Infinity;
    for(const egg of eggs)if(!egg.found && hero.distanceTo(egg)<d){target=egg;d=hero.distanceTo(egg);}
    focus.copy(target);
    el('strong').textContent='♥'.repeat(hp)+'   🥚 '+found+'/3';
    el('.v-task b').textContent=(found===3?'回到大门 · Gate':'找恐龙蛋 · Find eggs')+'   '+Math.ceil(hero.distanceTo(target))+' m';
    el('.v-task span').textContent=t<until?notice:'跟着蝴蝶 · Follow the butterfly';
    el('.v-arrow').style.transform='rotate('+(atan2(target.z-hero.z,target.x-hero.x)+yaw)+'rad)';
    el('.v-go').textContent=tool===1?'护盾 Shield':'发射 Fire';
  }

  function shadow(r){b(0x618b46,0,.044,0,r,.025,r*.7);}
  const dinos=herd(scene), dinosaur=dinos.draw;
  function draw(){
    reset();dinos.start(t);critters.begin(t);flora.update(t);
    const {x,z}=hero;
    if(mode!=='won')drawHero(x,z);
    drawWorld(x,z);
  }
  function drawHero(x,z){
    origin(x,z,face);shadow(1);
    if(tool===1){
      b(0x1e9188,0,.61,0,1.82,.88,2.22,0,0,0,2);
      for(const s of [-1,1]){
        b(ink,s*.91,.41,0,.52,.72,1.98,0,0,0,2);
        for(let j=-1;j<=1;j++){
          b(ink,s*.91,.41,j*.8,.33,.43,.45);
          b(0x548684,s*1.15,.41,j*.8,.08,.31,.31);
          b(honey,s*1.22,.41,j*.8,.035,.12,.12);
        }
        for(let j=-2;j<=2;j++)b(0x495466,s*.92,.41+j*.13,1.19-.025*j*j,.49,.07,.12,0,0,0,2);
        b(jade,s*.91,.88,0,.63,.18,2.34,0,0,0,2);
        b(cream,s*.9,.94,-1.15,.16,.13,.09);
        b(red,s*.9,.94,1.15,.16,.1,.07);
        b(0x276366,s*.57,1.04,.65,.19,.13,.43);
      }
      for(let j=-2;j<=2;j++)b(ink,j*.13,.65,1.12,.07,.26,.04,0,0,0,2);
      b(ink,-.65,1.55,.68,.024,1.31,.024,0,0,0,1);
      b(honey,-.65,2.21,.68,.075);
      b(red,-.88,2.04,.68,.45,.23,.045,0,0,0,2);
      b(jade,0,1.05,0,.78,.45,.86);
    }
    origin(x,z,face,tool===1?.68:0);
    for(const s of [-1,1]){
      b(ink,s*.15,.29,s*.17*sin(pace),.13,.31,.15);
      b(red,s*.15,.12,s*.17*sin(pace)-.03,.15,.13,.21);
      b(cream,s*.3,.74,0,.105,.27,.12);
    }
    b(honey,0,.77,0,.34,.44,.28);
    b(0x218f93,0,.79,.23,.27,.32,.16);
    b(0xf4bc83,0,1.3,0,.38,.38,.36);
    b(ink,0,1.43,.06,.4,.32,.35);
    b(red,0,1.59,0,.45,.22,.43);
    b(red,0,1.52,-.35,.39,.06,.27);
    if(tool!==1){
      const rainbow=tool===2, color=rainbow?0xb763ce:0x279fbb;
      const flash=Math.max(0,1-(t-lastPulse)/.19);
      const y=rainbow?1.12:.93,offset=handOffset(),dx=0;
      b(cream,.39,.79,-.14,.14,.14,.25);
      origin(x+offset*cos(face),z-offset*sin(face),launcherAngle());
      const band=(c,z,r,len)=>b(c,dx,y,z+.095*flash,r,len,r,0,PI/2,0,1);
      b(ink,dx,.79,-.2,.105,.37,.12,0,.22,0,2);
      band(color,-.34,rainbow?.265:.205,1.25);
      band(ink,-.89,.247,.24);
      band(honey,-1,.26,.105);
      band(cream,-.71,.21,.09);
      band(ink,.24,.24,.14);
      band(honey,.32,.18,.055);
      b(0xb7ffff,dx,y,.355,.115,.115,.055);
      if(rainbow){
        [red,honey,jade,0x61dfff].forEach((c,i)=>band(c,-.54+i*.115,.285,.12));
        for(const s of [-1,1])b(honey,dx,y+s*.24,.1,.09,.28,.32,0,-s*.55,0,2);
      }else{
        b(ink,dx,1.08,-.27,.155,.16,.16);
        b(0x73eafb,dx,1.24,-.27,.19,.21,.24);
        b(0xffffff,dx+.12,1.32,-.17,.047);
        b(honey,dx,1.43,-.27,.1,.065,.1);
      }
      if(flash>0)b(0xfff7a3,dx,y,-1.1,.24*flash,.24*flash,.24*flash,0,0,0,4);
    }
    origin(x,z,face,tool===1?.68:0);
    if(inv>0)for(let i=0;i<8;i++)b(0x91fafa,sin(t*3+i*.785),.74,cos(t*3+i*.785),.062,.062,.062,0,0,0,4);
  }
  function drawWorld(x,z){
    // Broad circular grazing paths keep the feet moving forward through each turn.
    const a=t*.19,bearing=t*.17;
    dinosaur({x:-10-5*sin(a),z:-9+5*cos(a)},PI/2-a,0x279b99,true,t*.95*2.85/1.46,1.46);
    dinosaur({x:21+4*sin(bearing),z:-10+4*cos(bearing)},bearing-PI/2,0x829d48,true,t*.68*2.85/1.12,1.12);
    for(const e of enemies){
      if(e.rex)dinosaur(e.p,e.a,e.stun>0?0x9e89aa:red,false,e.stun>0?0:e.stride,1.08);
      else ant(e);
      origin(e.p.x,e.p.z);
      const y=(e.rex?5:2.5)+.18*sin(t*3);
      if(e.stun>0)for(let j=0;j<4;j++)b(honey,sin(t*4+j*1.57),y,cos(t*4+j*1.57),.16,.16,.16,0,0,0,4);
      else {b(red,0,y,0,.11,.36,.11);b(red,0,y-.5,0,.1);}
    }
    for(const f of frogs){
      critters.frog(f,x,z);
      origin(f.x,f.z,atan2(f.x-x,f.z-z));
      for(const a of [0,PI/2])b(jade,0,3.12,0,.75,.23,.22,a,0,0,2);
    }
    for(const p of eggs)if(!p.found){
      origin(p.x,p.z,0,.24*sin(t*2));
      b(cream,0,1.46,0,.84,1.14,.84);
      for(let i=0;i<9;i++)b(0x148b84,.72*sin(i*2.4),1.04+i*.11,.72*cos(i*2.4),.18);
      for(let i=0;i<6;i++)b(0xffeb73,.83*sin(t+i),3+i*.69,.83*cos(t+i),.13,.2,.13,0,0,0,4);
    }
    aim.subVectors(focus,hero).clampLength(0,camera.aspect<1?Math.min(4,camera.aspect*3.05):4);
    if(mode!=='won'){
      const behind=aim.x*sin(yaw)+aim.z*cos(yaw);
      const size=(camera.aspect<1?.46:.61)*(1-T.MathUtils.smoothstep(behind,1,3.3));
      if(size>.02)butterfly(x+aim.x,2.27+.32*sin(t*2),z+aim.z,atan2(-aim.x,-aim.z),size);
    }
    butterfly(6*sin(t*.41),5+cos(t),-4,.43,1.7);
    butterfly(-12,3.4+sin(t),9,1.7,1.17);
    for(const s of shots){
      origin(s.p.x,s.p.z,atan2(-s.dir.x,-s.dir.z));
      if(s.type){
        b(0xff8abd,0,1.12,0,.24,.24,.39);
        [honey,jade,0x8aeaff].forEach((c,i)=>{
          if(s.age>.023*(i+1))b(c,0,1.12,.48+i*.29,.15-i*.03,.15-i*.03,.22,0,0,0,4);
        });
      }else{
        b(0x58d8f4,0,.93,0,.245);
        b(0xf4ffff,.11,1.08,.15,.068,.068,.068,0,0,0,4);
        b(0xffcbeb,-.14,.82,.15,.048);
      }
    }
    for(const r of rings){
      origin(r.p.x,r.p.z);
      for(let j=0;j<20;j++){
        const d=r.r*r.age/.42;
        b(r.c===0xff72c5?[0xff72c5,honey,jade,0x8aeaff,0xa98aff][j%5]:r.c,d*sin(j*.314),.7+sin(r.age*8),d*cos(j*.314),.12,.15,.12,0,0,0,4);
      }
    }
    origin(0,-30.7);
    for(let i=0;i<26;i++){
      const y=10-((i*2.68+t*6)%10);
      b(0xc3ffff,2.35*sin(i*3.71),y,0,.05,.82,.05,0,0,0,4);
      b(0xf0ffff,2.68*sin(i),.23+.16*sin(i+t*4),.38+.26*cos(i),.44,.24,.43);
    }
    if(mode==='won'){
      for(let i=-1;i<=1;i++)dinosaur({x:i*1.87,z:22+.33*Math.abs(i)},PI-i*.084,[0x31ac94,0xf29a3e,0xe47481][i+1],true,t*5+i,.49,true);
    }
    dinos.finish();critters.finish();flush();
    const aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight;
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    const dist=aspect<1?9.2:7.5;
    camera.position.set(x+sin(yaw)*dist,aspect<1?5.9:4.3,z+cos(yaw)*dist);
    camera.lookAt(x-sin(yaw)*2,1.98,z-cos(yaw)*2);
    if(mode==='won'){camera.position.set(0,2.32,aspect<1?24+5.3/aspect:27.85);camera.lookAt(0,.86,22);}
    gate.visible=mode!=='won' && !(camera.position.z>=25.6 && hero.z<26 && Math.abs(camera.position.x)<3);
    if(pinned){
      camera.updateMatrixWorld();
      projected.copy(point);
      projected.y=tracking?(tracking.rex?2:1):aimHeight;
      projected.project(camera);
      mark.hidden=projected.z>1||projected.z< -1;
      mark.style.left=(1+projected.x)*50+'%';
      mark.style.top=(1-projected.y)*50+'%';
      mark.classList.toggle('locked',!!tracking);
    }
    renderer.render(scene,camera);
  }
  return {
    enter(){document.body.dataset.valley='on';panel.hidden=false;begin();},
    leave(){clear();mode='off';panel.hidden=true;delete document.body.dataset.valley;},
    frame(dt){
      if(mode==='play')tick(dt);
      else if(mode==='won')t+=dt;
      if(mode!=='off')draw();
    }
  };
}
