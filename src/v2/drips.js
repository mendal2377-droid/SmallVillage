import * as THREE from 'three';

// Follow the lip of the 55 tiles modelled in lane.js. Two small pooled draws.
export function createDrips(scene,ambience){
  const slots=[2,9,17,25,29,36,42,51].map((tile,i)=>({
    x:-58.65+.172*tile, age:-i*.19, floor:tile>=32?.145:.112,
  }));
  return fallingDrops(scene,slots,2.93,97.405,-54,19,(d,z)=>ambience.drip(d.x,z));
}

export function fallingDrops(scene,slots,height,zLine,center,radius,impact){
  const batch=geometry=>{
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({
      color:0xf1faff,transparent:true,opacity:.73,depthWrite:false,
    }),slots.length);
    mesh.visible=false;
    mesh.frustumCulled=false;
    scene.add(mesh);
    return mesh;
  };
  const drops=batch(new THREE.OctahedronGeometry(1));
  drops.name='Drops from the tiled eaves';
  const rings=batch(new THREE.RingGeometry(.88,1,24).rotateX(-Math.PI/2));
  const m=new THREE.Matrix4();
  return (dt,camera,state)=>{
    const {x,y,z}=camera.position;
    const amount=Math.max(state.rain,state.afterRain);
    if(amount<.04 || y>12 || Math.hypot(x-center,z-zLine)>radius){
      drops.visible=rings.visible=false;
      return;
    }
    drops.count=rings.count=0;
    for(const d of slots){
      const before=d.age;
      d.age+=dt;
      // Surface tension holds a bead at the lip before it stretches free.
      if(d.age<0){
        const full=1+d.age*Math.max(.35,amount)/.72;
        if(full>0){
          const width=.019*Math.sqrt(full),length=.01+.018*full*full;
          m.makeScale(width,length,width).setPosition(d.x,height-length,zLine);
          drops.setMatrixAt(drops.count++,m);
        }
        continue;
      }
      const fall=Math.sqrt(2*(height-.028-d.floor)/9.81);
      if(d.age<fall){
        const h=height-.028-4.905*d.age*d.age;
        m.makeScale(.017,.028+.085*d.age,.017).setPosition(d.x,h,zLine);
        drops.setMatrixAt(drops.count++,m);
      }else{
        if(before<fall)impact(d,zLine);
        const u=(d.age-fall)/.48;
        if(u>=1){
          d.age=-(.3+Math.random()*(d.basin?.54:2.6))/amount;
          continue;
        }
        const r=.025+(d.basin?.19:.125)*u;
        m.makeScale(r,1,r).setPosition(d.x,d.floor,zLine);
        rings.setMatrixAt(rings.count++,m);
      }
    }
    for(const mesh of [drops,rings]){
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
    }
  };
}
