import * as THREE from 'three';

// Inferred cooking fires, anchored to the high roof of a handful of courtyard plots.
// Reuse each kit mesh's local roof point across its mirrored and rotated copies.
export function createHearths(scene, village) {
  const roofs = [];
  for (const [key, rows] of Object.entries(village.data.instances)) {
    if (!key.startsWith('plot ')) continue;
    const g = village.geometryByName(village.data.assets[key].lods[''][0]);
    if (!g) continue;
    const pos = g.attributes.position;
    let high = 0;
    for (let i = 1; i < pos.count; i++) if (pos.getY(i) > pos.getY(high)) high = i;
    for (const [x,y,z,a,sx,sz,sy] of rows) {
      const seed = Math.abs(Math.sin(x * 13 + z * 7) * 137) % 1;
      if (seed > .21) continue;
      const p = new THREE.Vector3().fromBufferAttribute(pos, high);
      p.multiply(new THREE.Vector3(sx, sy, sz)).applyAxisAngle(new THREE.Vector3(0,1,0), a);
      roofs.push({x:x+p.x, y:y+p.y-.25, z:z+p.z, phase:seed*30});
    }
  }
  const tex = document.createElement('canvas');
  tex.width = tex.height = 64;
  const c = tex.getContext('2d'), fade = c.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'white'); fade.addColorStop(.5,'#ffffff68'); fade.addColorStop(1,'#ffffff00');
  c.fillStyle = fade; c.fillRect(0,0,64,64);
  const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(tex), transparent:true, depthWrite:false, color:0xffecd2,
  }), 12 * 14);
  smoke.name = 'Supper smoke';
  smoke.frustumCulled = false;
  smoke.visible = false;
  scene.add(smoke);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let time = 0, nearby = [], refresh = 0;
  const smooth = THREE.MathUtils.smoothstep;
  return function update(dt, camera, state) {
    const h = state.hour;
    const strength = smooth(h,16.8,17.9) * (1-smooth(h,18.6,19.55)) * (1-state.rain);
    smoke.visible = strength > .01 && camera.position.y < 85;
    if (!smoke.visible) { refresh = 0; return; }
    time += dt;
    if ((refresh -= dt) <= 0) {
      refresh = .6;
      for (const r of roofs) r.d = Math.hypot(camera.position.x-r.x, camera.position.z-r.z);
      nearby = roofs.filter(r => r.d < 125).sort((a,b) => a.d-b.d).slice(0,12);
    }
    smoke.material.opacity = .105 * strength;
    smoke.count = 0;
    for (const r of nearby) {
      for (let i=0; i<14; i++) {
        const t = (time*.14 + r.phase + i/14) % 1;
        const drift = t*t*state.wind*15, curl = Math.sin(t*9-time+r.phase)*t*.65;
        const size = (.85 + 3.8*t) * (1-smooth(t,.65,1)) * smooth(t,0,.1);
        p.set(r.x + .8*drift + curl, r.y + 8*t, r.z + .6*drift - curl);
        smoke.setMatrixAt(smoke.count++, m.compose(p,camera.quaternion,s.set(size,size*1.35,1)));
      }
    }
    smoke.instanceMatrix.needsUpdate = true;
  };
}
