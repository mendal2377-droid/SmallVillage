import * as THREE from 'three';
import './valley.css';

export function arch(){
  const g=new THREE.Group();
  function add(geo,c,x,y,z,lit=false){
    const m=new THREE.Mesh(geo,lit?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshLambertMaterial({color:c}));
    m.position.set(x,y,z);g.add(m);return m;
  }
  const disk=add(new THREE.CircleGeometry(1.88,48),0x1d817b,0,1.63,0,true);
  disk.material.side=THREE.DoubleSide;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d'), sky=ctx.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#138aa6');sky.addColorStop(.6,'#8ce8dd');sky.addColorStop(1,'#ffc882');
  ctx.fillStyle=sky;ctx.fillRect(0,0,256,256);
  for(let j=0;j<3;j++){
    ctx.fillStyle=['#4cae96','#207f77','#135454'][j];
    ctx.beginPath();ctx.moveTo(0,256);
    for(let i=0;i<=256;i++)ctx.lineTo(i,135+32*j+26*Math.sin(i*.035+j)+10*Math.sin(i*.09+j));
    ctx.lineTo(256,256);ctx.fill();
  }
  ctx.fillStyle='#fff6aa';
  for(let i=0;i<54;i++){ctx.beginPath();ctx.arc(128+118*sinSeed(i),128+116*sinSeed(i*4.7),i%3+.65,0,2*Math.PI);ctx.fill();}
  function sinSeed(i){return Math.sin(i*13.77);}
  disk.material.map=new THREE.CanvasTexture(canvas);disk.material.map.colorSpace=THREE.SRGBColorSpace;disk.material.color.set(0xffffff);
  for(const [r,w,c] of [[1.91,.24,0x456b52],[1.74,.044,0xffdf82],[1.64,.022,0x8affca]]){
    add(new THREE.TorusGeometry(r,w,8,48),c,0,1.63,.05,true);
  }
  for(const s of [-1,1])for(let i=0;i<3;i++)
    add(new THREE.DodecahedronGeometry(.58-i*.1),i%2?0x789754:0x426953,s*1.84,.22+i*.44,.1);
  const egg=add(new THREE.IcosahedronGeometry(.46,1),0xffecae,0,1.57,.16,true);
  egg.scale.set(1,1.3,.6);
  for(const s of [-1,0,1])add(new THREE.SphereGeometry(.105,8,6),0x36a79a,.23*s,1.62+s*.22,.38,true);
  const emblem=new THREE.Group();
  emblem.add(...g.children.slice(-4));g.add(emblem);
  g.userData.emblem=emblem;
  return g;
}

export function installGate(acts,land,renderer,ambience){
  const api=acts.api, gate=arch();
  gate.position.set(-46,.1,86);
  api.scene.add(gate);
  const button=document.createElement('button');
  button.className='valley-pin';button.textContent='🦕 恐龙谷 · Dino gate';
  document.querySelector('.v2-mode').append(button);
  button.onclick=()=>land(-46,91,{id:'valley',zh:'恐龙谷',en:'Dino gate',look:[-46,86]});
  let game,active=false,t=0;
  const activity={
    id:'valley',zh:'穿过大门',en:'Enter Dino Valley',icon:'🦕',priority:30,pauseWalk:true,
    available(){return api.player.position.distanceToSquared(gate.position)<40;},
    always(dt){
      t+=dt;
      gate.visible=api.camera.position.distanceToSquared(gate.position)<90*90;
      gate.userData.emblem.position.y=.1*Math.sin(t*2);
      if(api.walk.enabled && activity.available())document.body.dataset.atGate='1';
      else delete document.body.dataset.atGate;
    },
    update(){},
    async start(){
      active=true;
      api.say('穿过树叶……','Opening the valley…');
      api.action('…',{disabled:true});
      try{
        const {valley}=await import('./valley.js');
        if(!active)return;
        game??=valley(api,renderer,ambience,arch);
        game.enter();
      }catch(e){
        console.error(e);
        if(active)api.finish('山谷没打开，请再试一次。 Try again.');
      }
    },
    stop(){active=false;game?.leave();},
    end(){api.finish();},
  };
  acts.all.push(activity);
  return dt=>{
    if(!active || !game)return false;
    game.frame(dt);
    return true;
  };
}
