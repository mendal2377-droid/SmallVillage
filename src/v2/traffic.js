// Traffic on the village roads (Phase 10 detail pass): a walking tractor chugging out to the fields, an electric
// tricycle, an e-scooter, a small motorbike and someone on a 二八 bicycle, each with a rider, going up and down
// the concrete roads by day. They slow and stop for the child (the scooter beeps, the bicycle rings its bell) and
// only exist near the player. Kit vehicle meshes; riders are villager rigs seated on them.
import * as THREE from 'three';
import {makeRig, bakeRig, POSE} from './creatures.js';

// routes along data.roads (three.js x, z); each vehicle goes back and forth along one road
// wheels (Blender kit coordinates x, y forward, z up, radius, half width), split off the kit mesh to turn
export const WHEELS = {
  'walking tractor': [[-0.42, 1.05, 0.42, 0.42, 0.11], [0.42, 1.05, 0.42, 0.42, 0.11], [-0.75, -1.5, 0.32, 0.32, 0.08], [0.75, -1.5, 0.32, 0.32, 0.08]],
  'electric tricycle': [[-0.56, -0.55, 0.26, 0.26, 0.08], [0.56, -0.55, 0.26, 0.26, 0.08], [0, 1.5, 0.26, 0.26, 0.08]],
  'e-scooter': [[0, -0.48, 0.24, 0.24, 0.07], [0, 0.6, 0.24, 0.24, 0.07]],
  'motorbike': [[0, -0.62, 0.3, 0.3, 0.07], [0, 0.66, 0.3, 0.3, 0.07]],
  'bicycle': [[0, -0.55, 0.34, 0.34, 0.06], [0, 0.55, 0.34, 0.34, 0.06]],
};
/** split a vehicle geometry into the body and one geometry per wheel (centred on its axle) */
export function splitWheels(geo, specs) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const P = g.attributes.position, names = Object.keys(g.attributes);
  const parts = specs.map(() => []), body = [];
  const inWheel = (i, s) => {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);  // three.js: Blender (x, y, z) -> (x, z, -y)
    return Math.abs(x - s[0]) <= s[4] + 0.03 && Math.hypot(y - s[2], -z - s[1]) <= s[3] + 0.035;
  };
  for (let t = 0; t < P.count; t += 3) {
    const w = specs.findIndex((s) => inWheel(t, s) && inWheel(t + 1, s) && inWheel(t + 2, s));
    (w >= 0 ? parts[w] : body).push(t);
  }
  const build = (tris, s) => {
    const out = new THREE.BufferGeometry();
    for (const n of names) {
      const A = g.attributes[n], arr = new Float32Array(tris.length * 3 * A.itemSize);
      let k = 0;
      for (const t of tris) for (let v = 0; v < 3; v++) for (let c = 0; c < A.itemSize; c++) arr[k++] = A.array[(t + v) * A.itemSize + c];
      out.setAttribute(n, new THREE.BufferAttribute(arr, A.itemSize));
    }
    if (s) out.translate(-s[0], -s[2], s[1]);
    out.computeBoundingSphere();
    return out;
  };
  return {body: build(body), wheels: parts.map((tris, i) => ({geo: build(tris, specs[i]), at: new THREE.Vector3(specs[i][0], specs[i][2], -specs[i][1]), r: specs[i][3]}))};
}

const FLEET = [
  {kit:'bicycle', road:'lane home north', speed:3.25, rider:'teen', seat:[0,1,.2], offset:.29, hours:[16.5,19], bell:true, pedal:true, evening:true},
  {kit: 'walking tractor', road: 'main road', speed: 3.2, rider: 'driver', seat: [0, 0.86, 0.25], lean: 0, offset: 0.1, hours: [6, 18.5]},
  {kit: 'electric tricycle', road: 'east road', speed: 5.5, rider: 'woman', seat: [0, 0.98, -0.82], offset: 0.45, hours: [7, 20]},
  {kit: 'e-scooter', road: 'main road', speed: 6.5, rider: 'young man', seat: [0, 0.86, 0.2], offset: 0.7, hours: [7, 21], beep: true},
  {kit: 'motorbike', road: 'south road', speed: 9, rider: 'jacket', seat: [0, 0.9, 0.25], offset: 0.25, hours: [8, 19]},
  {kit: 'bicycle', road: 'east road', speed: 3.6, rider: 'teen', seat: [0, 1.0, 0.2], offset: 0.8, hours: [6.5, 19], bell: true, pedal: true},
];

export function createTraffic({ringBell, scene, village, walk, player, villagerTemplates, sounds, getHour, getSky}) {
  const data = village.data, ground = data.nav.ground;
  const root = new THREE.Group();
  root.name = 'traffic';
  scene.add(root);
  const list = [];
  for (const f of FLEET) {
    const geo = village.geometryByName(`KIT ${f.kit} L0`);
    const road = data.roads[f.road];
    if (!geo || !road) continue;
    const split = WHEELS[f.kit] ? splitWheels(geo, WHEELS[f.kit]) : {body: geo, wheels: []};
    const body = new THREE.Mesh(split.body, village.kitMatDry);
    body.castShadow = body.receiveShadow = true;
    const g = new THREE.Group();
    g.add(body);
    const wheels = split.wheels.map((w) => {
      const m = new THREE.Mesh(w.geo, village.kitMatDry);
      m.position.copy(w.at);
      m.castShadow = true;
      g.add(m);
      return {m, r: w.r};
    });
    let rider = null;
    if (villagerTemplates[f.rider]) {
      rider = bakeRig(makeRig(villagerTemplates[f.rider]));
      g.add(rider.root);
    }
    g.visible = false;
    root.add(g);
    const pts = road.pts, seg = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
    list.push({...f, g, body, wheels, rider, pts, seg, total, d: f.offset * total * 2, v: f.speed, wait: 0, honkT: 0, x: 0, z: 0, yaw: 0});
  }

  function at(c, d) {
    // back and forth: 0..total out, total..2*total back, keeping to the right-hand side of the road
    const L = c.total, k = ((d % (2 * L)) + 2 * L) % (2 * L), back = k > L;
    let s = back ? 2 * L - k : k;
    for (let i = 0; i < c.seg.length; i++) {
      if (s <= c.seg[i] || i === c.seg.length - 1) {
        const [x0, z0] = c.pts[i], [x1, z1] = c.pts[i + 1];
        const t = Math.min(1, s / c.seg[i]);
        let dx = (x1 - x0) / c.seg[i], dz = (z1 - z0) / c.seg[i];
        if (back) { dx = -dx; dz = -dz; }
        const side = 1.1;  // right of the centre line
        return {x: x0 + (x1 - x0) * t - dz * side, z: z0 + (z1 - z0) * t + dx * side, yaw: Math.atan2(-dx, -dz)};
      }
      s -= c.seg[i];
    }
    return {x: c.pts[0][0], z: c.pts[0][1], yaw: 0};
  }

  return {
    root, list,
    startEvening() {
      const bike=list.find(c=>c.evening);
      if (!bike) return;
      bike.d=-76-bike.pts[0][0]; bike.v=bike.speed; bike.yaw=-Math.PI/2; bike.honkT=0;
    },
    update(dt, t) {
      const h = getHour(), wet = ['rain', 'summer storm', 'snow day'].includes(getSky());
      const kx = player.position.x, kz = player.position.z;
      for (const c of list) {
        const out = walk.enabled && h >= c.hours[0] && h < c.hours[1] && !(wet && (c.kit === 'bicycle' || c.kit === 'motorbike'));
        // the child in the way (ahead, within a few metres): slow down and stop, beep or ring once
        const ahead = {x: c.x - Math.sin(c.yaw) * 3, z: c.z - Math.cos(c.yaw) * 3};
        const block = c.bell
          ? Math.abs((kx-c.x)*Math.cos(c.yaw)-(kz-c.z)*Math.sin(c.yaw)) < .83 &&
            (Math.hypot(kx-ahead.x,kz-ahead.z)<2.3 || Math.hypot(kx-c.x,kz-c.z)<1.4)
          : Math.hypot(kx - ahead.x, kz - ahead.z) < 2.6 || Math.hypot(kx - c.x, kz - c.z) < 1.6;
        const want = block ? 0 : c.speed;
        c.v = THREE.MathUtils.damp(c.v, want, block ? 6 : 1.2, dt);
        c.honkT -= dt;
        const approaching = c.bell && c.v>1 && Math.hypot(kx-ahead.x,kz-ahead.z)<6 &&
          (c.x-kx)*Math.sin(c.yaw)+(c.z-kz)*Math.cos(c.yaw)>0;
        if (out && (block || approaching) && c.honkT <= 0 && c.g.visible) {
          c.honkT = c.bell ? 18 : 4;
          if (c.beep) sounds.beep(); else if (c.bell) ringBell(c.x,c.z); else if (c.kit !== 'walking tractor') sounds.beep();
        }
        c.d += c.v * dt;
        const p = at(c, c.d);
        c.x = p.x; c.z = p.z;
        c.yaw = THREE.MathUtils.lerp(c.yaw, c.yaw + Math.atan2(Math.sin(p.yaw - c.yaw), Math.cos(p.yaw - c.yaw)), 1 - Math.exp(-8 * dt));
        const near = out && Math.hypot(kx - c.x, kz - c.z) < 220;
        c.g.visible = near;
        if (!near) continue;
        const y = walk.floorAt?.(c.x, c.z, ground + 0.5, 0.8) ?? ground;
        c.g.position.set(c.x, y, c.z);
        c.g.rotation.y = c.yaw;  // kit vehicles face +Y in Blender, -Z in three.js, like the rigs
        // the walking tractor shakes; everything bobs a little over the joints in the concrete
        for (const w of c.wheels) w.m.rotation.x = -c.d / w.r;  // rolling forward (-Z)
        c.body.position.y = (c.kit === 'walking tractor' ? Math.sin(t * 40) * 0.012 : 0) + Math.sin(c.d * 1.7) * 0.004 * Math.min(1, c.v);
        if (c.rider) {
          const R = c.rider, P = R.parts;
          R.root.position.set(c.seat[0], c.seat[1] - (R.rest.hips?.p.y ?? 0.9), c.seat[2]);
          POSE.biped(R, t, 0, 0);
          P['leg L'].rotation.x = P['leg R'].rotation.x = 1.3;
          P['knee L'].rotation.x = P['knee R'].rotation.x = -1.2;
          if (c.pedal) {
            const a = c.d * 2.2;
            P['leg L'].rotation.x = 1.0 + Math.sin(a) * 0.45; P['leg R'].rotation.x = 1.0 - Math.sin(a) * 0.45;
            P['knee L'].rotation.x = -1.1 - Math.cos(a) * 0.4; P['knee R'].rotation.x = -1.1 + Math.cos(a) * 0.4;
          }
          P['arm L'].rotation.x = P['arm R'].rotation.x = c.kit === 'walking tractor' ? 0.6 : 1.0;
          P.torso.rotation.x = c.kit === 'bicycle' ? 0.25 : 0.05;
        }
      }
    },
  };
}
