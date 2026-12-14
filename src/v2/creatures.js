// Creatures for SmallVillage 2.0: part rigs from creatures.glb (built by kit/build_creatures.py), procedural
// gaits, the child avatar with a third-person camera, the dog companion and the animals living near the player.
// Animals of one species share one InstancedMesh per body part, so draw calls do not grow with their number.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MODELS_V} from './village.js';

const nameOf = (o) => o.userData.name || o.name;

export async function loadCreatures(material) {
  const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'));
  const gltf = await loader.loadAsync('/models/v2/creatures.glb?v=' + MODELS_V);
  const templates = {};
  gltf.scene.traverse((o) => {
    const n = nameOf(o);
    if (n.startsWith('RIG ')) templates[n.slice(4)] = o;
    if (o.isMesh) { o.material = material; o.castShadow = true; o.receiveShadow = true; }
  });
  return templates;
}

/** A posable rig: a clone of the template with its parts by name and their rest transforms. */
export function makeRig(template) {
  const root = template.clone(true);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  return wrap(root);
}
/**
 * One draw call per rig: the part meshes are merged into a single SkinnedMesh whose bones are the (now hidden)
 * part objects themselves, each vertex bound rigidly to its part. Poses keep working on rig.parts as before.
 */
export function bakeRig(rig) {
  const {root} = rig;
  const keep = root.matrix.clone();
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);
  const bones = [], geos = [];
  let material = null;
  for (const part of Object.values(rig.parts)) {
    if (!part.isMesh) continue;
    const g = part.geometry.clone().applyMatrix4(part.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { idx[i * 4] = bones.length; w[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
    geos.push(g.index ? g.toNonIndexed() : g);
    bones.push(part);
    material = part.material;
  }
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geos), material);
  mesh.name = 'baked body';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;  // the bind-pose bounds do not follow the pose; rigs are few and near
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  for (const b of bones) { b.material = b.material.clone(); b.material.visible = false; b.castShadow = false; }  // posed, not drawn
  root.matrix.copy(keep); root.matrix.decompose(root.position, root.quaternion, root.scale);
  rig.baked = mesh;
  return rig;
}
function wrap(root) {
  const parts = {}, rest = {};
  root.traverse((o) => {
    const n = nameOf(o);
    const i = n.indexOf(':');
    if (i > 0) { parts[n.slice(i + 1)] = o; rest[n.slice(i + 1)] = {p: o.position.clone(), r: o.rotation.clone()}; }
  });
  return {root, parts, rest};
}
function reset(rig) {
  for (const [k, o] of Object.entries(rig.parts)) { o.position.copy(rig.rest[k].p); o.rotation.copy(rig.rest[k].r); }
}

// ---------------------------------------------------------------- gaits (creatures face -Z; +X rotation swings a limb forward)

export const POSE = {
  biped(rig, t, speed, phase) {
    reset(rig);
    const P = rig.parts, s = THREE.MathUtils.clamp(speed / 2.2, 0, 1.5);
    const a = Math.sin(phase) * 0.55 * s;
    P['leg L'].rotation.x = a;
    P['leg R'].rotation.x = -a;
    P['knee L'].rotation.x = -Math.max(0, Math.sin(phase - 1.2)) * 0.8 * s;
    P['knee R'].rotation.x = -Math.max(0, Math.sin(phase - 1.2 + Math.PI)) * 0.8 * s;
    P['arm L'].rotation.x = -a * 0.8;
    P['arm R'].rotation.x = a * 0.8;
    P['arm L'].rotation.z = -0.08;
    P['arm R'].rotation.z = 0.08;
    P.hips.position.y += Math.abs(Math.sin(phase)) * 0.035 * s;
    P.torso.rotation.y = Math.sin(phase) * 0.06 * s;
    P.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008 * (1 - Math.min(1, s));  // breathing when still
    P.head.rotation.x = Math.sin(t * 0.7) * 0.03;
  },
  quad(rig, t, speed, phase, {sit = 0, wag = 0.3, sniff = 0, stretch = 0} = {}) {
    reset(rig);
    const P = rig.parts, s = THREE.MathUtils.clamp(speed / 2.5, 0, 1.4);
    const a = Math.sin(phase) * 0.55 * s;
    P['leg FL'].rotation.x = a;
    P['leg BR'].rotation.x = a;
    P['leg FR'].rotation.x = -a;
    P['leg BL'].rotation.x = -a;
    if (P.tail) P.tail.rotation.y = Math.sin(t * (6 + 10 * wag)) * (0.15 + 0.45 * wag);
    P.head.rotation.x = Math.sin(phase * 2) * 0.05 * s + sniff * 0.5 + Math.sin(t * 9) * 0.06 * sniff;
    if (stretch > 0) {
      // The legs inherit the chest rotation. Reach forward and keep the hind paws planted.
      P.body.rotation.x -= .37 * stretch;
      P.body.position.y -= .059 * stretch;
      P['leg FL'].rotation.x += 1.48 * stretch;
      P['leg FR'].rotation.x += 1.48 * stretch;
      P['leg BL'].rotation.x += .37 * stretch;
      P['leg BR'].rotation.x += .37 * stretch;
      P.head.rotation.x += .18 * stretch;
      P.tail.rotation.x += .25 * stretch;
    }
    if (sit > 0) {
      P.body.rotation.x = 0.45 * sit;
      P.body.position.y -= 0.07 * sit;
      P['leg BL'].rotation.x = P['leg BR'].rotation.x = -1.25 * sit;
      P['leg FL'].rotation.x = P['leg FR'].rotation.x = -0.45 * sit;
      P.head.rotation.x -= 0.4 * sit;
    }
  },
  bird(rig, t, speed, phase, {fly = 0, peck = 0, swim = false, watch = 0} = {}) {
    reset(rig);
    const P = rig.parts, s = THREE.MathUtils.clamp(speed / 0.8, 0, 1.5);
    if (P['leg L']) {
      P['leg L'].rotation.x = Math.sin(phase) * 0.6 * s - 1.3 * fly;
      P['leg R'].rotation.x = -Math.sin(phase) * 0.6 * s - 1.3 * fly;
    }
    const flap = fly ? Math.sin(t * 16) * 0.95 : Math.sin(t * 3) * 0.04;
    P['wing L'].rotation.z = -flap;
    P['wing R'].rotation.z = flap;
    P.head.position.z += -Math.sin(phase * 2) * 0.012 * s;
    P.head.rotation.x = -peck * 0.9;
    if (rig.root.name.includes('hen')) {
      P.head.rotation.y += watch;
      P.head.rotation.z += .22 * watch;
      P.head.position.y += .035 * Math.abs(watch) - peck * .18;
      P.head.position.z -= peck * .045;
    }
    if (swim) P.body.position.y += Math.sin(t * 1.7 + phase) * 0.008;
  },
};

// ---------------------------------------------------------------- a herd: many animals of one species, instanced by part

class Herd {
  constructor(scene, template, capacity, shadows = true) {
    this.shown = true;
    this.rig = wrap(template.clone(true));
    this.rig.root.updateMatrixWorld(true);
    this.meshes = [];
    this.rig.root.traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, capacity);
      im.castShadow = shadows;  // little birds and cats: their shadows are too small to matter
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.count = 0;
      scene.add(im);
      this.meshes.push([o, im]);
    });
  }
  write(list, pose) {
    let k = 0;
    for (const a of list) {
      if (!a.visible) continue;
      this.rig.root.position.copy(a.pos);
      this.rig.root.rotation.set(0, a.yaw, 0);
      this.rig.root.scale.setScalar(a.scale || 1);
      pose(this.rig, a);
      this.rig.root.updateMatrixWorld(true);
      for (const [o, im] of this.meshes) im.setMatrixAt(k, o.matrixWorld);
      k++;
    }
    for (const [, im] of this.meshes) { im.count = k; im.instanceMatrix.needsUpdate = true; im.visible = k > 0 && this.shown; }
  }
  set visible(v) { this.shown = v; for (const [, im] of this.meshes) im.visible = v; }
}

// ---------------------------------------------------------------- the child, the dog and the village animals

export function createLife({scene, templates, walk, player, data, getMonth, sounds = null}) {
  const nav = data.nav;
  const solid = (x, z, y = nav.ground, r = 0.18) => walk.nav && walk.solidAt(x, z, y + 0.05, y + 0.6, r);
  const pondPolys = Object.values(data.pondShapes || {}).map((p) => p.outline);
  const onIslet = (x, z) => (data.pondIslands || []).some(([ix, iz, r, hz]) => hz === undefined ? Math.hypot(x - ix, z - iz) < r : Math.abs(x - ix) < r && Math.abs(z - iz) < hz);
  const pondAt = (x, z) => !onIslet(x, z) && pondPolys.some((o) => {
    let c = false;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
      if ((o[i][1] > z) !== (o[j][1] > z) && x < (o[j][0] - o[i][0]) * (z - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) c = !c;
    }
    return c;
  });
  const rnd = Math.random;

  // ---- the child avatar
  const child = bakeRig(makeRig(templates.child));
  child.root.visible = false;
  scene.add(child.root);
  const kid = {pos: new THREE.Vector3(), last: new THREE.Vector3(), speed: 0, phase: 0};

  // ---- the dog companion
  const dogRig = bakeRig(makeRig(templates.dog));
  dogRig.root.visible = false;
  scene.add(dogRig.root);
  const dog = {pos: new THREE.Vector3(), yaw: 0, speed: 0, phase: 0, sit: 0, idle: 0, sniff: 0, goal: null, active: false, ride: null};

  // The red pedestrian gate is half-way down the lane. Leave the opening clear.
  const byGate = new THREE.Vector3(-38.04, nav.ground, 114.1);
  const meetingSpot = new THREE.Vector3();
  // Inside the house follow the child's actual path around door jambs and
  // the half landing. Keep each sample's own floor height.
  const trail=[];
  const nearHome=p=>p.x>-39.6 && p.x< -24.8 && p.z>100.8 && p.z<115.5;
  function followHome(dt,t){
    if(!nearHome(kid.pos) || dog.greeting){trail.length=0;return false;}
    const last=trail.at(-1);
    if(last && last.distanceTo(kid.pos)>1.5)trail.length=0;
    if(!trail.length){
      if(dog.pos.distanceTo(kid.pos)>3 || Math.abs(dog.pos.y-kid.pos.y)>.6)dog.pos.copy(kid.pos);
      dog.goal=null;
      trail.push(kid.pos.clone());
    }else if(last.distanceToSquared(kid.pos)>.012)trail.push(kid.pos.clone());
    let remaining=dog.pos.distanceTo(trail[0]);
    for(let i=1;i<trail.length;i++)remaining+=trail[i].distanceTo(trail[i-1]);
    const speed=Math.min(5.5,Math.max(0,(remaining-.87)*5));
    let stride=dt*speed;
    while(stride>0 && trail.length){
      const target=trail[0],d=dog.pos.distanceTo(target);
      if(d<.001){trail.shift();continue;}
      dog.yaw=lerpAngle(dog.yaw,Math.atan2(dog.pos.x-target.x,dog.pos.z-target.z),1-Math.exp(-11*dt));
      dog.pos.lerp(target,Math.min(1,stride/d));
      stride-=d;
      if(stride>=0)trail.shift();
    }
    dog.speed=speed;dog.phase+=speed*dt*4.2;
    dog.idle=speed<.1?dog.idle+dt:0;
    dog.sit=THREE.MathUtils.damp(dog.sit,dog.idle>1.3 && !walk.stairs?1:0,5,dt);
    dogRig.root.position.copy(dog.pos);dogRig.root.rotation.y=dog.yaw;
    POSE.quad(dogRig,t,speed,dog.phase,{sit:dog.sit,wag:.74});
    return true;
  }
  function meetAtHome() {
    trail.length=0;
    dog.speed = dog.idle = dog.sniff = dog.sit = dog.stretch = 0;
    dog.goal = null;
    dog.greeting = null;
    if (Math.abs(kid.pos.x + 38.7) < .9 && kid.pos.z > 118 && kid.pos.z < 126 &&
        !solid(byGate.x, byGate.z) && clearLine(byGate, kid.pos)) {
      dog.pos.copy(byGate);
      dog.yaw = Math.atan2(byGate.x - kid.pos.x, byGate.z - kid.pos.z);
      dog.sit = 1;
      dog.greeting = 'waiting';
    } else if(nearHome(kid.pos)){
      dog.pos.copy(kid.pos);
      for(const side of [-1,1]){
        const x=kid.pos.x+side*.68,z=kid.pos.z+.48;
        const height=walk.standAt(x,z,kid.pos.y);
        if(height!==undefined && clearLine(kid.pos,{x,z})){dog.pos.set(x,height,z);break;}
      }
    } else placeDog(kid.pos, 14);
  }

  function clearLine(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4);
    for (let i = 1; i < n; i++) if (solid(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false;
    return true;
  }
  function placeDog(near, behind = 12) {
    // somewhere with a clear run to the child (not behind a courtyard wall), as far out as possible
    for (let k = 0; k < 48; k++) {
      const a = rnd() * 6.283, r = behind * (1 - k / 60);
      const p = new THREE.Vector3(near.x + Math.cos(a) * r, nav.ground, near.z + Math.sin(a) * r);
      if (!solid(p.x, p.z) && clearLine(p, near)) { dog.pos.copy(p); return; }
    }
    dog.pos.set(near.x, nav.ground, near.z + 0.8);
  }

  function steer(from, dirYaw, step) {
    for (const off of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]) {
      const yy = dirYaw + off;
      const x = from.x - Math.sin(yy) * step, z = from.z - Math.cos(yy) * step;
      if (!solid(x, z)) return {x, z, yaw: yy};
    }
    return null;
  }

  function updateDog(dt, t) {
    if (!dog.active) return;
    if (dog.ride) {
      trail.length=0;
      dog.greeting = null;  // riding along (the tricycle's cargo bed): sit, wag and look ahead
      dog.pos.copy(dog.ride.pos);
      dogRig.root.position.copy(dog.ride.pos);
      dogRig.root.rotation.y = dog.ride.yaw;
      POSE.quad(dogRig, t, 0, dog.phase, {sit: 1, wag: 0.9});
      return;
    }
    if(followHome(dt,t))return;
    const fw = new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw));
    const side = new THREE.Vector3(-fw.z, 0, fw.x);
    const heel = kid.pos.clone().addScaledVector(fw, -1.3).addScaledVector(side, 0.8);
    const toKid = dog.pos.distanceTo(kid.pos);
    if (toKid > 28) placeDog(kid.pos, 4);
    let target = heel;
    if (dog.greeting && (Math.abs(kid.pos.x + 38.7) > 1 || kid.pos.z < 115 || kid.pos.z > 126 || dog.idle > 11 ||
        (dog.greeting === 'beside' && kid.pos.z < dog.pos.z - .4))) {
      dog.greeting = null;
      dog.idle = 0;
    }
    if (dog.greeting) {
      dog.idle += dt;
      if (dog.greeting === 'waiting' && (dog.idle > 2.2 || toKid < 5)) {
        dog.greeting = 'running';
        meetingSpot.set(-38.02, nav.ground, kid.pos.z - 2.3);
      }
      target = byGate;
      if (dog.greeting !== 'waiting') {
        // Stay in the child's sight, off the walking line, until they pass.
        if (dog.greeting === 'running') meetingSpot.z = Math.min(meetingSpot.z, kid.pos.z - .8);
        target = meetingSpot;
        if (solid(target.x, target.z)) { dog.greeting = null; target = heel; }
        else if (dog.pos.distanceTo(target) < .55) dog.greeting = 'beside';
      }
    } else if (kid.speed < 0.2) {
      dog.idle += dt;
      if (dog.idle > 7 && (!dog.goal || dog.pos.distanceTo(dog.goal) < 0.4) && rnd() < 1 - Math.exp(-.6 * dt)) {
        const a = rnd() * 6.283;
        dog.goal = kid.pos.clone().add(new THREE.Vector3(Math.cos(a) * 3, 0, Math.sin(a) * 3));
      }
      if (dog.goal && dog.idle > 7) target = dog.goal;
    } else { dog.idle = 0; dog.goal = null; }
    const d = Math.hypot(target.x - dog.pos.x, target.z - dog.pos.z);
    const want = d > 0.45 ? Math.min(5.5, 0.6 + d * 1.4) : 0;
    dog.speed = THREE.MathUtils.damp(dog.speed, want, 6, dt);
    if (dog.speed > 0.05) {
      const yaw = Math.atan2(-(target.x - dog.pos.x), -(target.z - dog.pos.z));
      const s = steer(dog.pos, yaw, dog.speed * dt);
      if (s) { dog.pos.x = s.x; dog.pos.z = s.z; dog.yaw = lerpAngle(dog.yaw, s.yaw, 1 - Math.exp(-10 * dt)); }
      else dog.speed = 0;
    } else {
      dog.yaw = lerpAngle(dog.yaw, Math.atan2(-(kid.pos.x - dog.pos.x), -(kid.pos.z - dog.pos.z)), 1 - Math.exp(-3 * dt));
    }
    dog.phase += dt * (3 + dog.speed * 4.2);
    const resting = kid.speed < .2 && dog.speed < .1 && dog.idle > 1.5 && !dog.goal;
    const bow = resting && !dog.greeting && dog.idle >= 4 && dog.idle < 6.8;
    const reach = bow ? Math.sin(Math.PI * THREE.MathUtils.clamp((dog.idle - 4.55) / 2.2, 0, 1)) ** 2 : 0;
    dog.stretch = THREE.MathUtils.damp(dog.stretch || 0, reach, 10, dt);
    dog.sit = THREE.MathUtils.damp(dog.sit, dog.greeting === 'waiting' || (resting && !bow) ? 1 : 0, 4, dt);
    dog.sniff = THREE.MathUtils.damp(dog.sniff, dog.goal ? 1 : 0, 3, dt);
    dogRig.root.position.set(dog.pos.x, walk.feet ?? nav.ground, dog.pos.z);
    dogRig.root.rotation.y = dog.yaw;
    POSE.quad(dogRig, t, dog.speed, dog.phase, {sit: dog.sit, wag: kid.speed > 0.2 ? 0.9 : 0.5 + 0.5 * dog.sit, sniff: dog.sniff, stretch: dog.stretch});
    if (dog.greeting === 'beside') dogRig.parts.head.rotation.z = .21 * Math.sin(Math.min(Math.PI, Math.max(0, dog.idle - 4)*1.6));
  }

  // ---- village animals near the player
  const herds = {};
  const animals = [];
  const SPECIES = {
    'hen brown': {count: 7, pose: 'bird'}, 'hen white': {count: 7, pose: 'bird'}, duck: {count: 8, pose: 'swim'},
    goose: {count: 4, pose: 'swim'}, goat: {count: 3, pose: 'quad'}, cat: {count: 3, pose: 'quad'},
    magpie: {count: 4, pose: 'bird'}, sparrow: {count: 10, pose: 'bird'},
  };
  for (const [sp, conf] of Object.entries(SPECIES)) herds[sp] = new Herd(scene, templates[sp], conf.count, sp === 'goat' || sp === 'goose');

  // habitats from the exported data
  const plots = [];
  for (const [key, recs] of Object.entries(data.instances)) {
    if (!key.startsWith('plot ')) continue;
    for (const r of recs) {
      // lane side of the plot, a little in front of the gate: local (5.5 * sx, -1.8) in Blender -> three
      const rot = r[3], sx = r[4], lx = 5.5 * sx, ly = -1.8;
      const bx = r[0] + Math.cos(rot) * lx - Math.sin(rot) * ly;
      const by = -r[2] + Math.sin(rot) * lx + Math.cos(rot) * ly;
      plots.push(new THREE.Vector3(bx, nav.ground, -by));
    }
  }
  const ponds = data.places.filter((p) => p.kind === 'water' && p.id.includes('pond')).map((p) => new THREE.Vector3(p.look[0], -0.68, p.look[1]));
  const roadPts = [];
  for (const R of Object.values(data.roads)) {
    if (R.width < 4) continue;
    for (let i = 0; i + 1 < R.pts.length; i++) {
      const [ax, az] = R.pts[i], [bx, bz] = R.pts[i + 1];
      const n = Math.max(1, Math.floor(Math.hypot(bx - ax, bz - az) / 25));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, nx = -(bz - az), nz = bx - ax, L = Math.hypot(nx, nz) || 1;
        roadPts.push(new THREE.Vector3(ax + (bx - ax) * t + nx / L * (R.width / 2 + 4.5), nav.ground, az + (bz - az) * t + nz / L * (R.width / 2 + 4.5)));
      }
    }
  }
  const home = new THREE.Vector3(-31.6, .2, 110.8);

  function near(list, c, rmin, rmax) {
    const out = list.filter((p) => { const d = Math.hypot(p.x - c.x, p.z - c.z); return d >= rmin && d <= rmax; });
    return out.length ? out[Math.floor(rnd() * out.length)] : null;
  }
  function spawn(sp, c, yard = false) {
    const conf = SPECIES[sp];
    let anchor = null;
    if (sp.startsWith('hen')) anchor = yard ? home : near(plots, c, 8, 90);
    else if (sp === 'duck' || sp === 'goose') anchor = near(ponds, c, 0, 160);
    else if (sp === 'goat') anchor = near(roadPts, c, 15, 120);
    else if (sp === 'cat') anchor = near(plots, c, 6, 70);
    else if (sp === 'magpie') anchor = near(roadPts, c, 10, 100) || near(plots, c, 10, 80);
    else if (sp === 'sparrow') anchor = near(plots, c, 6, 60) || near(roadPts, c, 6, 60);
    if (!anchor) return null;
    const a = {sp, anchor: anchor.clone(), pos: anchor.clone(), yaw: rnd() * 6.283, speed: 0, phase: rnd() * 6, t0: rnd() * 10,
      goal: null, wait: rnd() * 3, peck: 0, fly: 0, visible: true, pose: conf.pose,
      radius: {goat: 2.2, duck: 7, goose: 7, cat: 6}[sp] ?? 3.5, scale: 0.9 + rnd() * 0.2};
    a.pos.x += (rnd() - 0.5) * 2;
    a.pos.z += (rnd() - 0.5) * 2;
    if (a.pose !== 'swim' && solid(a.pos.x, a.pos.z, a.pos.y)) a.pos.copy(anchor);
    return a;
  }

  // Keep the same three hens at home within the existing instance budget.
  for (const [i, sp] of ['hen brown', 'hen white', 'hen brown'].entries()) {
    const a = spawn(sp, home, true);
    a.yard = true;
    a.radius = .85;
    a.anchor.x += (i - 1) * .95;
    a.pos.copy(a.anchor);
    animals.push(a);
  }
  let lastFill = null;
  function refill(c) {
    if (lastFill && lastFill.distanceTo(c) < 25 && animals.length) return;
    lastFill = c.clone();
    for (let i = animals.length - 1; i >= 0; i--) if (!animals[i].yard && animals[i].pos.distanceTo(c) > 140) animals.splice(i, 1);
    const winter = [12, 1, 2].includes(getMonth());
    for (const [sp, conf] of Object.entries(SPECIES)) {
      const want = winter && (sp === 'duck' || sp === 'goose') ? Math.ceil(conf.count / 2) : conf.count;
      let have = animals.filter((a) => a.sp === sp).length;
      for (let k = 0; have < want && k < want * 3; k++) {
        const a = spawn(sp, c);
        if (!a) break;
        // sparrows come in little flocks around one anchor
        animals.push(a);
        have++;
      }
    }
  }

  function thinkAnimal(a, dt, t) {
    const sp = a.sp;
    a.wait -= dt;
    if (a.paddle) a.paddle = Math.max(0, a.paddle - dt);
    const toKid = Math.hypot(a.pos.x - kid.pos.x, a.pos.z - kid.pos.z);
    // small birds scatter when the child comes close
    if ((sp === 'sparrow' || sp === 'magpie') && toKid < (sp === 'sparrow' ? 4 : 7) && a.fly === 0) {
      const away = Math.atan2(-(a.pos.x - kid.pos.x), -(a.pos.z - kid.pos.z)) + Math.PI;
      a.fly = 1;
      a.flyT = 0;
      a.goal = a.pos.clone().add(new THREE.Vector3(-Math.sin(away) * 22, 0, -Math.cos(away) * 22));
    }
    // the bigger animals mind the child too: geese come at him honking, ducks paddle off, hens and cats scatter
    a.react = Math.max(0, (a.react || 0) - dt);
    a.cool = Math.max(0, (a.cool || 0) - dt);
    if (sp.startsWith('hen')) {
      const nearby = !a.feeding && walk.enabled && !a.react && !a.cool &&
        toKid < 3.6 && Math.abs(a.pos.y - kid.pos.y) < 1.5;
      a.noticeTime = nearby ? (a.noticeTime || 0) + dt : 0;
      const attentive = nearby && a.noticeTime < 1.15 + .35 * Math.sin(a.t0);
      const angle = Math.atan2(a.pos.x - kid.pos.x, a.pos.z - kid.pos.z) - a.yaw;
      a.watch = THREE.MathUtils.damp(a.watch || 0, attentive ?
        THREE.MathUtils.clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -.85, .85) : 0, 8, dt);
      if (attentive && toKid > 1.4 && kid.speed < 2 && !a.goal) {
        a.wait = Math.max(a.wait, .25);
        a.peck = THREE.MathUtils.damp(a.peck, 0, 12, dt);
        a.speed = 0;
        return;
      }
    }
    if (!a.feeding && kid.speed !== undefined && walk.enabled && a.cool === 0) {
      if (sp === 'goose' && toKid < 4.5) {
        a.react = 3; a.cool = 9; a.mood = 'chase';
        sounds?.honk();
      } else if (sp === 'duck' && toKid < 3.2) {
        a.react = 2.5; a.cool = 4; a.mood = 'away';
        sounds?.plop();
      } else if (((sp.startsWith('hen') && Math.abs(a.pos.y - kid.pos.y) < 1.5) || sp === 'cat') && toKid < (kid.speed > 2 ? 2.4 : 1.4)) {
        a.react = 1.2; a.cool = 3; a.mood = 'away';
        if (sp.startsWith('hen')) { a.peck = 0; a.react += .24 * Math.sin(a.t0); sounds?.cluck(); if (rnd() < 0.5) sounds?.flap(); }
      }
    }
    if (a.react > 0) {
      const dx = kid.pos.x - a.pos.x, dz = kid.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
      const toward = a.mood === 'chase' && d > 1.1;
      const ux = toward ? dx / d : -dx / d, uz = toward ? dz / d : -dz / d;
      const v = {goose: 1.9, duck: 1.2, cat: 3.2}[sp] ?? 2.6;
      const nx = a.pos.x + ux * v * dt, nz = a.pos.z + uz * v * dt;
      // swimmers keep to their pond (a goose stops at the edge and honks from there)
      const ok = a.pose === 'swim' ? pondAt(nx, nz) : !solid(nx, nz, a.pos.y, 0.1);
      if (ok && (!a.yard || Math.hypot(nx - a.anchor.x, nz - a.anchor.z) < 1.6) && (toward || a.mood === 'away')) { a.pos.x = nx; a.pos.z = nz; a.speed = v; } else a.speed = 0;
      a.yaw = lerpAngle(a.yaw, Math.atan2(-ux, -uz), 1 - Math.exp(-10 * dt));
      if (a.mood === 'chase' && a.react > 0.4 && rnd() < dt * 1.2) sounds?.honk();
      a.phase += dt * (4 + a.speed * 10);
      a.fly = sp.startsWith('hen') ? Math.min(0.5, a.react) : a.fly;
      a.goal = null;
      if (a.react <= dt) { if (!a.yard) a.anchor.copy(a.pos); if (sp.startsWith('hen')) a.fly = 0; }
      return;
    }
    // A long frame can end a hen's startle before the last flap clears.
    // Hens flap in place and never have a bird flight destination.
    if (sp.startsWith('hen')) a.fly = 0;
    if (a.fly > 0) {
      a.flyT += dt;
      const d = a.goal.clone().sub(a.pos);
      d.y = 0;
      const step = Math.min(d.length(), (sp === 'sparrow' ? 7 : 9) * dt);
      if (d.length() > 0.1) { a.yaw = Math.atan2(-d.x, -d.z); a.pos.addScaledVector(d.normalize(), step); }
      const left = Math.hypot(a.goal.x - a.pos.x, a.goal.z - a.pos.z);
      a.pos.y = nav.ground + Math.min(5, a.flyT * 6) * Math.min(1, left / 6);
      if (left < 0.2) { a.fly = 0; a.pos.y = nav.ground; a.anchor.copy(a.pos); a.wait = 2; }
      a.speed = 0;
      return;
    }
    if (!a.goal && a.wait <= 0) {
      const ang = rnd() * 6.283, r = rnd() * a.radius;
      a.goal = a.anchor.clone().add(new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r));
    }
    if (a.goal) {
      const d = a.goal.clone().sub(a.pos);
      d.y = 0;
      const dist = d.length();
      const v = a.feeding ? 1.28 : a.paddle ? 1.65 : {goat: 0.6, cat: 0.7, duck: 0.45, goose: 0.4, sparrow: 1.2, magpie: 1.0}[sp] ?? 0.55;
      if (dist < (a.feeding ? .025 : .15)) { a.goal = null; a.wait = 1 + rnd() * 4; a.speed = 0; }
      else {
        const yaw = Math.atan2(-d.x, -d.z), step = Math.min(dist, v * dt);
        const nx = a.pos.x - Math.sin(yaw) * step, nz = a.pos.z - Math.cos(yaw) * step;
        if (a.pose === 'swim' || !solid(nx, nz, a.pos.y, 0.1)) { a.pos.x = nx; a.pos.z = nz; a.speed = v; }
        else { a.goal = null; a.wait = 1; a.speed = 0; }
        a.yaw = lerpAngle(a.yaw, yaw, 1 - Math.exp(-6 * dt));
      }
    } else a.speed = 0;
    if (a.feeding && !a.goal) {
      a.yaw = lerpAngle(a.yaw, a.feeding.yaw, 1 - Math.exp(-8 * dt));
      a.peck = Math.max(0, Math.sin(a.feeding.age * 9)) ** 3;
      a.phase += dt * 4;
      return;
    }
    a.phase += dt * (4 + a.speed * 10);
    a.peck = (sp.startsWith('hen') || sp === 'sparrow' || sp === 'magpie') && a.speed === 0 ? Math.max(0, Math.sin((t + a.t0) * 3)) ** 8 : 0;
  }

  const poseFn = {
    bird: (rig, a) => POSE.bird(rig, performance.now() / 1000 + a.t0, a.speed, a.phase, {fly: a.fly, peck: a.peck, watch: a.watch}),
    swim: (rig, a) => POSE.bird(rig, performance.now() / 1000 + a.t0, a.speed, a.phase, {swim: true, peck: a.peck}),
    quad: (rig, a) => POSE.quad(rig, performance.now() / 1000 + a.t0, a.speed, a.phase, {wag: a.sp === 'cat' ? 0.15 : 0.3}),
  };

  // Keep the last travel heading when the keys are released. Looking around
  // while stationary turns him by the same angle as the camera.
  const gesture = {look: 0, tilt: 0, lean: 0};
  let heading = 0, lastYaw = 0, still = 0;
  function faceTravel(dx, dz, dt) {
    const moving = Math.hypot(dx, dz) > dt * .04;
    const followHeading = () => {
      const body = child.root.rotation;
      const turn = lerpAngle(body.y, heading, 1) - body.y;
      body.y += THREE.MathUtils.clamp(turn * (1 - Math.exp(-13 * dt)), -10 * dt, 10 * dt);
      return turn;
    };
    if (posture || firstPerson || walk.paused) {
      heading = walk.yaw;
      if (firstPerson && !posture) child.root.rotation.y = heading;
      else followHeading();
      still = gesture.look = gesture.tilt = gesture.lean = 0;
    } else {
      heading = moving ? Math.atan2(-dx, -dz) : heading + walk.yaw - lastYaw;
      const turn = followHeading();
      still = moving ? 0 : still + dt;
      // A quick look across the lane, then a smaller glance up a few seconds later.
      const beat = still % 17;
      const glance = (at, length) => Math.sin(Math.PI * THREE.MathUtils.clamp((beat - at) / length, 0, 1)) ** 2;
      const across = glance(3, 3.4), up = glance(10, 4);
      const damp = THREE.MathUtils.damp;
      gesture.look = damp(gesture.look, THREE.MathUtils.clamp(turn * .45, -.38, .38) + .43 * across - .29 * up, 12, dt);
      gesture.tilt = damp(gesture.tilt, .17 * up - .05 * across, 7, dt);
      gesture.lean = damp(gesture.lean, .048 * across - .035 * up, 6, dt);
    }
    lastYaw = walk.yaw;
  }

  let enabled = false, firstPerson = false, posture = null;
  return {
    /** an activity pose applied on top of the walking pose (fishing), or null */
    setPosture(fn) { posture = fn; },
    get posture() { return posture; },
    child, dogRig, kid, dog, placeDog, gesture,
    /** the ducks and geese on the water (for their wakes) */
    swimmers: () => animals.filter((a) => a.pose === 'swim'),
    get firstPerson() { return firstPerson; },
    setFirstPerson(v) { firstPerson = v; child.root.visible = enabled && !v; },
    start() {
      enabled = true;
      kid.pos.set(player.position.x, (walk.feet ?? nav.ground), player.position.z);
      kid.last.copy(kid.pos);
      kid.speed = kid.phase = still = gesture.look = gesture.tilt = gesture.lean = 0;
      heading = lastYaw = child.root.rotation.y = walk.yaw;
      child.root.visible = !firstPerson;
      dog.active = true;
      dogRig.root.visible = true;
      meetAtHome();
      lastFill = null;
    },
    stop() {
      enabled = false;
      child.root.visible = false;
      dogRig.root.visible = false;
      dog.active = false;
    },
    update(dt, t) {
      if (enabled) {
        kid.pos.set(player.position.x, walk.feet ?? nav.ground, player.position.z);
        const dx = kid.pos.x - kid.last.x, dz = kid.pos.z - kid.last.z;
        const moved = Math.hypot(dx, dz);
        faceTravel(dx, dz, dt);
        kid.speed = THREE.MathUtils.damp(kid.speed, dt > 0 ? moved / dt : 0, 10, dt);
        kid.last.copy(kid.pos);
        kid.phase += moved * 3.1;
        child.root.position.copy(kid.pos);
        POSE.biped(child, t, kid.speed, kid.phase);
        if (posture) {
          posture(child, t);
          heading = child.root.rotation.y;
        } else {
          child.parts.head.rotation.y += gesture.look;
          child.parts.head.rotation.x += gesture.tilt;
          child.parts.torso.rotation.z += gesture.lean;
        }
        updateDog(dt, t);
        refill(kid.pos);
      }
      for (const a of animals) thinkAnimal(a, dt, t);
      for (const [sp, herd] of Object.entries(herds)) {
        const list = animals.filter((a) => a.sp === sp);
        herd.write(list, poseFn[SPECIES[sp].pose]);
      }
    },
    animals,
  };
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return a + d * t;
}

/** Third-person follow camera with a boom that shortens against walls (uses the walk controller's collisions). */
export function createFollowCamera(camera, walk) {
  const want = new THREE.Vector3(), look = new THREE.Vector3();
  const head = new THREE.Vector3(), back = new THREE.Vector3(), probe = new THREE.Vector3();
  let boom = 3.2, tight = false;
  return {
    /** true while the camera is too boxed in to sit behind the child (it then looks through the child's eyes) */
    get tight() { return tight; },
    update(player, dt, snap = false) {
      const yaw = walk.yaw, pitch = THREE.MathUtils.clamp(walk.pitch, -0.6, 0.5);
      // on stairs and upstairs (narrow, low ceilings) the camera comes in closer and higher, over the shoulder
      const careful = walk.careful;
      const maxBoom = careful ? 2.1 : 3.2, lift = careful ? 0.5 : 0.28;
      head.set(player.position.x, (walk.feet ?? 0) + 1.25, player.position.z);
      back.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + lift, Math.cos(yaw) * Math.cos(pitch)).normalize();
      // shorten the boom where a wall or tree is behind the child
      let len = maxBoom;
      for (let d = 0.6; d <= maxBoom; d += 0.2) {
        const p = probe.copy(head).addScaledVector(back, d);
        if (walk.solidAt(p.x, p.z, p.y - 0.2, p.y + 0.2, 0.2)) { len = Math.max(0.6, d - 0.3); break; }
      }
      // Move continuously into the child's view before the ceiling crosses
      // the camera. Keep the same view around the turn on the half landing.
      len = Math.min(len, maxBoom * (1 - walk.stairs));
      if (len < .95) len = 0;
      boom = snap ? len : THREE.MathUtils.damp(boom, len, len < boom ? 9 : 2.5, dt);
      // hysteresis, so the view does not flicker between behind and eyes at the threshold
      const outside = THREE.MathUtils.smoothstep(boom, .08, 1.4);
      want.copy(head).addScaledVector(back, boom).lerp(player.position, 1 - outside);
      if (snap) camera.position.copy(want); else camera.position.lerp(want, 1 - Math.exp(-8 * dt));
      tight = camera.position.distanceTo(player.position) < (tight ? .88 : .72);
      look.set(-Math.sin(yaw), Math.sin(pitch), -Math.cos(yaw)).multiplyScalar(2).add(head);
      camera.lookAt(look);
      camera.quaternion.slerp(player.quaternion, 1 - outside);
    },
  };
}
