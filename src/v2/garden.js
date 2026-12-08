// 菜园: the family's vegetable garden on the open lot south of home, fenced with crossed bamboo. Raised beds of
// scallions, bok choy, napa cabbage, chilli peppers, aubergines and tomatoes on bamboo stakes, cucumbers and long
// beans up an A-frame trellis at the back, and a stone-lined channel down the east side fed by a hand pump (压水井)
// through a bamboo spout. Everything follows the calendar: seedlings in spring, fruit in summer, napa cabbage in
// autumn, tied cabbages and bare beds under straw in winter. The garden activities (watering, picking, and
// 静心: sitting still among the beds) are in ./acts/garden.js.
import * as THREE from 'three';
import {makeToon} from './toon.js';

/** the garden's fence line [x0, z0, x1, z1], the gate (on the north side, facing home) and the channel */
export const GARDEN = {rect: [-40, 146.5, -18, 161.5], gate: [-29, 146.5], gateHalf: 0.85, channelX: -19.3, path: -29};
export const inGarden = (x, z, pad = 0) => x > GARDEN.rect[0] - pad && x < GARDEN.rect[2] + pad && z > GARDEN.rect[1] - pad && z < GARDEN.rect[3] + pad;

function hash(i, j, k = 0) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- a small vertex-coloured geometry builder
class B {
  constructor(seed = 1) { this.pos = []; this.col = []; this.s = seed; }
  rnd() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  add(geo, m, color) {
    const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m);
    const c = new THREE.Color(color), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.col.push(c.r, c.g, c.b); }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)).clone();
/** a leaf: a pointed blade, bending outwards */
function leaf(b, x, z, yaw, len, w, tilt, color, y = 0) {
  const g = new THREE.BufferGeometry();
  const P = [0, 0, 0, -w / 2, len * 0.35, 0, w / 2, len * 0.35, 0, -w * 0.4, len * 0.75, 0, w * 0.4, len * 0.75, 0, 0, len, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  b.add(g, M(x, y, z, tilt, yaw, 0), color);
}
const C = {
  green: 0x4f8a2e, dark: 0x2f6a24, pale: 0x8fbf4a, white: 0xe8edd0, stem: 0xd8e4b8, napa: 0xc8dc8a, napaIn: 0xeef0c8,
  red: 0xd0302a, chilliG: 0x3f8a2a, purple: 0x4a2050, tomato: 0xe0402a, tomatoG: 0x7aa83a, cucumber: 0x3a7a2a, flower: 0xf2d02a,
  bamboo: 0xc8b070, bambooD: 0x9a8448, straw: 0xd8c088, soil: 0x6a4a30, soilD: 0x523826, stone: 0x8a857a, iron: 0x2e3a34, dry: 0xa89060,
};

// the plants, each in a few growth states: 'seed' (spring seedlings), 'grow', 'fruit' (summer), 'late' (autumn), 'winter'
const PLANTS = {
  scallion(b, st) {
    const n = st === 'seed' ? 5 : 8, h = st === 'seed' ? 0.2 : st === 'winter' ? 0.3 : 0.45;
    for (let i = 0; i < n; i++) {
      const a = b.rnd() * 6.28, r = b.rnd() * 0.04;
      b.add(new THREE.CylinderGeometry(0.008, 0.012, h * 0.3, 5).translate(0, h * 0.15, 0), M(Math.cos(a) * r, 0, Math.sin(a) * r), C.white);
      b.add(new THREE.CylinderGeometry(0.003, 0.009, h * 0.7, 5).translate(0, h * 0.65, 0), M(Math.cos(a) * r, 0, Math.sin(a) * r, (b.rnd() - 0.5) * 0.25, 0, (b.rnd() - 0.5) * 0.25), st === 'winter' ? C.tomatoG : C.green);
    }
  },
  bokchoy(b, st) {
    const s = st === 'seed' ? 0.45 : 1;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.28 + b.rnd() * 0.3;
      b.add(new THREE.BoxGeometry(0.035 * s, 0.1 * s, 0.015 * s).translate(0, 0.05 * s, 0), M(Math.cos(a) * 0.03 * s, 0, Math.sin(a) * 0.03 * s, 0.25, -a + Math.PI / 2, 0), C.stem);
      leaf(b, Math.cos(a) * 0.05 * s, Math.sin(a) * 0.05 * s, -a + Math.PI / 2, 0.2 * s, 0.13 * s, 0.55 + b.rnd() * 0.3, i % 2 ? C.dark : C.green, 0.06 * s);
    }
  },
  napa(b, st) {
    if (st === 'seed') { for (let i = 0; i < 5; i++) leaf(b, 0, 0, i * 1.26, 0.12, 0.08, 0.9, C.pale); return; }
    const big = st === 'late' || st === 'winter' ? 1 : 0.7;
    b.add(new THREE.SphereGeometry(0.11, 8, 6).scale(1, 1.9, 1).translate(0, 0.2, 0), M(0, 0, 0, 0, 0, 0, big), st === 'winter' ? C.napaIn : C.napa);
    for (let i = 0; i < 7; i++) leaf(b, 0, 0, i * 0.9 + b.rnd() * 0.3, 0.34 * big, 0.22 * big, st === 'winter' ? 0.25 : 0.55, i % 2 ? C.green : C.pale, 0.01);
    if (st === 'winter') b.add(new THREE.TorusGeometry(0.1, 0.008, 4, 12).rotateX(Math.PI / 2), M(0, 0.33, 0), C.straw);  // tied up against the frost
  },
  chilli(b, st) {
    const s = st === 'seed' ? 0.4 : 1;
    b.add(new THREE.CylinderGeometry(0.006, 0.01, 0.3 * s, 4).translate(0, 0.15 * s, 0), M(0, 0, 0), C.dark);
    for (let i = 0; i < 9; i++) leaf(b, (b.rnd() - 0.5) * 0.12 * s, (b.rnd() - 0.5) * 0.12 * s, b.rnd() * 6.28, 0.1 * s, 0.05 * s, 1.0 + b.rnd() * 0.5, i % 3 ? C.green : C.dark, (0.12 + b.rnd() * 0.25) * s);
    if (st === 'fruit' || st === 'late') for (let i = 0; i < 6; i++) {
      const a = b.rnd() * 6.28;
      b.add(new THREE.ConeGeometry(0.014, 0.085, 6).rotateX(Math.PI), M(Math.cos(a) * 0.08, 0.2 + b.rnd() * 0.08, Math.sin(a) * 0.08, (b.rnd() - 0.5) * 0.4, 0, 0), st === 'late' || i % 2 ? C.red : C.chilliG);
    }
  },
  aubergine(b, st) {
    const s = st === 'seed' ? 0.35 : 1;
    b.add(new THREE.CylinderGeometry(0.008, 0.012, 0.6 * s, 4).translate(0, 0.3 * s, 0), M(0, 0, 0), C.purple);
    b.add(new THREE.CylinderGeometry(0.008, 0.01, 0.95, 5).translate(0, 0.47, 0), M(0.06, 0, 0.02), C.bamboo);  // the stake
    for (let i = 0; i < 8; i++) leaf(b, (b.rnd() - 0.5) * 0.15 * s, (b.rnd() - 0.5) * 0.15 * s, b.rnd() * 6.28, 0.18 * s, 0.13 * s, 1.0 + b.rnd() * 0.4, i % 2 ? C.green : C.dark, (0.2 + b.rnd() * 0.35) * s);
    if (st === 'fruit') for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + b.rnd();
      b.add(new THREE.CapsuleGeometry(0.03, 0.13, 3, 8), M(Math.cos(a) * 0.09, 0.28 + b.rnd() * 0.1, Math.sin(a) * 0.09, 0.15, 0, 0.1), C.purple);
    }
  },
  tomato(b, st) {
    const s = st === 'seed' ? 0.35 : 1;
    b.add(new THREE.CylinderGeometry(0.008, 0.01, 1.15, 5).translate(0, 0.57, 0), M(0.05, 0, 0), C.bamboo);
    b.add(new THREE.CylinderGeometry(0.007, 0.01, 0.85 * s, 4).translate(0, 0.42 * s, 0), M(0, 0, 0, 0, 0, 0.04), C.tomatoG);
    for (let i = 0; i < 10; i++) leaf(b, (b.rnd() - 0.5) * 0.18 * s, (b.rnd() - 0.5) * 0.18 * s, b.rnd() * 6.28, 0.14 * s, 0.09 * s, 1.1 + b.rnd() * 0.4, i % 2 ? C.tomatoG : C.green, (0.15 + b.rnd() * 0.6) * s);
    if (st === 'fruit' || st === 'late') for (let c = 0; c < 3; c++) {
      const a = c * 2.2, y = 0.3 + c * 0.17;
      for (let i = 0; i < 3; i++) b.add(new THREE.SphereGeometry(0.035, 8, 6), M(Math.cos(a) * 0.1 + i * 0.03, y - i * 0.03, Math.sin(a) * 0.1), st === 'late' && i ? C.tomatoG : (i === 2 && c === 1 ? C.tomatoG : C.tomato));
    }
  },
  trellis(b, st) {
    // one bay of the A-frame: two pairs of crossed bamboo poles and a ridge pole, the vines climbing them
    for (const x of [-0.6, 0.6]) for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.012, 0.016, 2.0, 5).translate(0, 1.0, 0), M(x, 0, s * 0.42, s * 0.26, 0, 0), C.bamboo);
    b.add(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 5).rotateZ(Math.PI / 2), M(0, 1.87, 0), C.bambooD);
    if (st === 'winter') { for (let i = 0; i < 6; i++) leaf(b, (b.rnd() - 0.5) * 1.1, (b.rnd() - 0.5) * 0.5, b.rnd() * 6.28, 0.25, 0.08, 0.3, C.dry, b.rnd() * 1.2); return; }
    const h = st === 'seed' ? 0.5 : 1.8, n = st === 'seed' ? 12 : 70;
    for (let i = 0; i < n; i++) {
      const x = (b.rnd() - 0.5) * 1.3, y = b.rnd() * h, side = b.rnd() < 0.5 ? -1 : 1, z = side * 0.42 * (1 - y / 2.0);
      leaf(b, x, z, side > 0 ? 0 : Math.PI, 0.22, 0.22, -0.9 + (b.rnd() - 0.5) * 0.6, st === 'late' ? (i % 3 ? C.dry : C.green) : i % 3 ? C.green : C.dark, y);
    }
    if (st === 'fruit') {
      for (let i = 0; i < 9; i++) {
        const x = (b.rnd() - 0.5) * 1.2, y = 0.5 + b.rnd() * 1.1, side = b.rnd() < 0.5 ? -1 : 1, z = side * (0.46 * (1 - y / 2.0) + 0.04);
        if (i % 3) b.add(new THREE.CapsuleGeometry(0.022, 0.18, 3, 6), M(x, y - 0.1, z), C.cucumber);                       // cucumbers
        else for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.005, 0.005, 0.38, 4), M(x + k * 0.025, y - 0.2, z, 0, 0, (k - 1.5) * 0.06), C.tomatoG);  // long beans
        b.add(new THREE.ConeGeometry(0.03, 0.03, 5).rotateX(-Math.PI / 2), M(x + 0.08, y + 0.08, z + side * 0.02), C.flower);
      }
    }
  },
};
// how much bigger than built each kind is shown (fuller beds, as in a well-kept garden)
const BIG = {bokchoy: 1.35, chilli: 1.45, aubergine: 1.35, tomato: 1.2, napa: 1.15, scallion: 1.1};
const SEASON_OF = {1: 'winter', 2: 'winter', 3: 'seed', 4: 'seed', 5: 'grow', 6: 'fruit', 7: 'fruit', 8: 'fruit', 9: 'late', 10: 'late', 11: 'late', 12: 'winter'};
// what grows in each bed through the year: plant kind by state, or null (bare soil; straw in winter)
const BEDS = [
  {kind: 'scallion', every: 0.16, all: true},
  {kind: 'bokchoy', every: 0.3, months: [3, 4, 5, 6, 7, 8, 9, 10, 11]},
  {kind: 'napa', every: 0.45, months: [8, 9, 10, 11, 12, 1], summer: 'chilli'},
  {kind: 'chilli', every: 0.38, months: [4, 5, 6, 7, 8, 9, 10]},
  {kind: 'aubergine', every: 0.5, months: [4, 5, 6, 7, 8, 9]},
  {kind: 'tomato', every: 0.5, months: [4, 5, 6, 7, 8, 9]},
  {kind: 'trellis', every: 1.5, all: true},
];

export function createGarden({scene, village}) {
  const data = village.data, ground = data.nav.ground;
  const [x0, z0, x1, z1] = GARDEN.rect, cx = GARDEN.path;
  const root = new THREE.Group();
  root.name = 'vegetable garden';
  scene.add(root);
  const mat = makeToon({kind: 'color', sway: true});
  mat.vertexColors = true;
  const still = makeToon({kind: 'color'});
  still.vertexColors = true;

  // ---- fences: crossed bamboo slats between posts, and nav boxes so nobody walks through them
  const fence = new B(3);
  const sides = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
  for (const [ax, az, bx, bz] of sides) {
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, yaw = Math.atan2(dx, dz);
    const gateHere = az === z0 && bz === z0;  // the gate in the north fence
    const runs = gateHere ? [[0, Math.abs(GARDEN.gate[0] - ax) - GARDEN.gateHalf], [Math.abs(GARDEN.gate[0] - ax) + GARDEN.gateHalf, L]] : [[0, L]];
    for (const [t0, t1] of runs) {
      for (let t = t0; t <= t1 + 1e-6; t += 1.0) fence.add(new THREE.CylinderGeometry(0.03, 0.035, 1.15, 6).translate(0, 0.57, 0), M(ax + dx * Math.min(t, t1), 0, az + dz * Math.min(t, t1)), C.bambooD);
      for (const y of [0.35, 0.85]) fence.add(new THREE.CylinderGeometry(0.018, 0.018, t1 - t0, 5).rotateX(Math.PI / 2), M(ax + dx * (t0 + t1) / 2, y, az + dz * (t0 + t1) / 2, 0, yaw, 0), C.bamboo);
      for (let t = t0 + 0.25; t < t1 - 0.2; t += 0.3) for (const s of [-1, 1]) {
        fence.add(new THREE.BoxGeometry(0.014, 1.0, 0.03).translate(0, 0.52, 0), M(ax + dx * t, 0, az + dz * t, 0, yaw + Math.PI / 2, s * 0.5), C.bamboo);
      }
      const mid = (t0 + t1) / 2, half = (t1 - t0) / 2 + 0.05;
      data.nav.boxes.push([ax + dx * mid, az + dz * mid, Math.abs(dx) > 0.5 ? half : 0.08, Math.abs(dx) > 0.5 ? 0.08 : half, 0, ground - 0.2, ground + 1.15]);
    }
  }
  // the gate: two taller posts and a little bamboo lintel
  for (const s of [-1, 1]) fence.add(new THREE.CylinderGeometry(0.045, 0.05, 1.6, 6).translate(0, 0.8, 0), M(GARDEN.gate[0] + s * GARDEN.gateHalf, 0, z0), C.bambooD);
  fence.add(new THREE.CylinderGeometry(0.03, 0.03, GARDEN.gateHalf * 2 + 0.3, 5).rotateZ(Math.PI / 2), M(GARDEN.gate[0], 1.55, z0), C.bambooD);
  const fenceMesh = new THREE.Mesh(fence.geometry(), still);
  fenceMesh.castShadow = fenceMesh.receiveShadow = true;
  root.add(fenceMesh);

  // ---- the ground: beds (raised soil), the paths between, the stone channel with water
  const soil = new B(5);
  const bedZ = [], BED_W = 1.05, GAP = 0.62;
  for (let i = 0, z = z0 + 1.2; i < BEDS.length; i++, z += BED_W + GAP) bedZ.push(z + BED_W / 2);
  for (const zc of bedZ) for (const [a, b] of [[x0 + 0.7, cx - 0.55], [cx + 0.55, GARDEN.channelX - 0.8]]) {
    soil.add(new THREE.BoxGeometry(b - a, 0.16, BED_W).translate(0, 0.08, 0), M((a + b) / 2, ground - 0.02, zc), C.soil);
    for (let x = a + 0.2; x < b - 0.1; x += 0.35) soil.add(new THREE.BoxGeometry(0.05, 0.02, BED_W * 0.9).translate(0, 0.15, 0), M(x, ground - 0.02, zc), C.soilD);  // furrows
  }
  // packed-earth paths and the stone channel (two kerbs of stones, water between)
  soil.add(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.02, z1 - z0 - 0.3), M((x0 + x1) / 2, ground - 0.005, (z0 + z1) / 2), 0x8a6e4e);
  const chX = GARDEN.channelX;
  for (let z = z0 + 0.4; z < z1 - 0.3; z += 0.32) for (const s of [-1, 1]) {
    const k = hash(Math.round(z * 10), s, 4);
    soil.add(new THREE.DodecahedronGeometry(0.14, 0), M(chX + s * 0.32, ground + 0.02, z, k, k * 5, 0, 1, 0.65 + k * 0.3, 1.2), k < 0.5 ? C.stone : 0x76726a);
  }
  const soilMesh = new THREE.Mesh(soil.geometry(), still);
  soilMesh.receiveShadow = true;
  root.add(soilMesh);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(0.44, z1 - z0 - 0.7).rotateX(-Math.PI / 2), makeToon({kind: 'water', algae: 0}));
  water.position.set(chX, ground - 0.04, (z0 + z1) / 2);
  root.add(water);
  // the hand pump at the head of the channel, and the bamboo spout from it
  const pump = new THREE.Group();
  const pb = new B(9);
  pb.add(new THREE.BoxGeometry(0.5, 0.12, 0.5), M(0, 0.06, 0), C.stone);
  pb.add(new THREE.CylinderGeometry(0.07, 0.08, 0.8, 10).translate(0, 0.5, 0), M(0, 0, 0), C.iron);
  pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8).rotateZ(Math.PI / 2), M(0.15, 0.72, 0), C.iron);  // the spout
  pb.add(new THREE.CylinderGeometry(0.03, 0.035, 0.9, 6).rotateZ(Math.PI / 2 - 0.25), M(0.25, 0.76, 0), C.bambooD);  // a bamboo pipe on to the channel
  pump.add(new THREE.Mesh(pb.geometry(), still));
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6).rotateZ(Math.PI / 2).translate(-0.35, 0, 0), new THREE.MeshLambertMaterial({color: C.iron}));
  handle.position.set(-0.05, 0.92, 0);
  pump.add(handle);
  pump.position.set(chX - 0.6, ground, z0 + 0.5);
  pump.traverse((o) => { o.castShadow = true; });
  root.add(pump);
  data.nav.boxes.push([pump.position.x, pump.position.z, 0.3, 0.3, 0, ground - 0.2, ground + 1.0]);

  // ---- the plants, rebuilt when the month changes (one InstancedMesh per kind and state)
  const plantRoot = new THREE.Group();
  root.add(plantRoot);
  const geos = new Map();
  const geoFor = (kind, st) => {
    const key = `${kind}|${st}`;
    if (!geos.has(key)) { const b = new B(kind.length * 131 + st.length); PLANTS[kind](b, st); geos.set(key, b.pos.length ? b.geometry() : null); }
    return geos.get(key);
  };
  const strawGeo = new B(11);
  for (let i = 0; i < 40; i++) strawGeo.add(new THREE.BoxGeometry(0.4, 0.01, 0.012), M((strawGeo.rnd() - 0.5) * 0.9, 0.17, (strawGeo.rnd() - 0.5) * 0.9, 0, strawGeo.rnd() * 3, 0), C.straw);
  const strawG = strawGeo.geometry();
  /** where each plant stands: {kind, x, z, bed} (for watering and picking) */
  let plants = [];
  let month = -1;
  function plant(m) {
    month = m;
    for (const c of [...plantRoot.children]) { plantRoot.remove(c); c.dispose?.(); }
    plants = [];
    const st = SEASON_OF[m];
    const groups = new Map();
    BEDS.forEach((bed, i) => {
      const zc = bedZ[i];
      const on = bed.all || bed.months.includes(m) || (bed.summer && [5, 6, 7].includes(m));
      const kind = bed.summer && [5, 6, 7].includes(m) ? bed.summer : bed.kind;
      for (const [a, b] of [[x0 + 0.7, cx - 0.55], [cx + 0.55, GARDEN.channelX - 0.8]]) {
        if (!on) {
          if (st === 'winter') for (let x = a + 0.5; x < b; x += 1.0) { const key = 'straw'; if (!groups.has(key)) groups.set(key, {g: strawG, list: []}); groups.get(key).list.push([x, zc, hash(x * 10, zc, 3) * 6]); }
          continue;
        }
        const state = kind === 'napa' && m === 8 ? 'seed' : kind === 'napa' && (m === 12 || m === 1) ? 'winter' : st;
        const g = geoFor(kind, state);
        if (!g) continue;
        const key = `${kind}|${state}`;
        if (!groups.has(key)) groups.set(key, {g, list: []});
        for (let x = a + bed.every / 2; x < b - bed.every / 3; x += bed.every) {
          for (const dz of kind === 'trellis' ? [0] : [-0.26, 0.26]) {
            const j = hash(Math.round(x * 50), Math.round((zc + dz) * 50), 1);
            groups.get(key).list.push([x + (j - 0.5) * 0.05, zc + dz, j * 6.28, kind === 'trellis' ? 0 : (BIG[kind] ?? 1) * (0.85 + j * 0.3)]);
            plants.push({kind, state, x, z: zc + dz, bed: i});
          }
        }
      }
    });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [key, {g, list}] of groups) {
      const im = new THREE.InstancedMesh(g, key.startsWith('trellis') || key === 'straw' ? still : mat, list.length);
      list.forEach(([x, z, yaw, sc = 1], i) => im.setMatrixAt(i, m4.compose(p.set(x, ground + 0.14, z), q.setFromAxisAngle(up, key.startsWith('trellis') ? 0 : yaw), s.setScalar(sc || 1))));
      im.castShadow = !key.startsWith('scallion') && key !== 'straw';
      im.receiveShadow = true;
      im.name = `garden ${key}`;
      plantRoot.add(im);
    }
  }

  // ---- watered soil: dark damp patches that dry out again
  const damp = [];
  const dampMat = new THREE.MeshBasicMaterial({color: 0x2a1c10, transparent: true, opacity: 0, depthWrite: false});
  for (let i = 0; i < 12; i++) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14).rotateX(-Math.PI / 2), dampMat.clone());
    d.visible = false;
    root.add(d);
    damp.push({m: d, t: 0});
  }
  let nextDamp = 0;

  return {
    root, pump, handle, rect: GARDEN.rect, bedZ, get plants() { return plants; }, get month() { return month; },
    inside: (x, z, pad = 0) => inGarden(x, z, pad),
    setMonth(m) { if (m !== month) plant(m); },
    /** a damp patch on the bed at (x, z) */
    wet(x, z) {
      const d = damp[nextDamp++ % damp.length];
      d.m.position.set(x, ground + 0.15, z);
      d.m.visible = true;
      d.t = 40;
      d.m.material.opacity = 0.32;
    },
    update(dt, t, camera = null) {
      // the beds are only drawn within a stone's throw (the fog and the fence hide them from further off)
      if (camera) plantRoot.visible = Math.hypot(camera.position.x - (x0 + x1) / 2, camera.position.z - (z0 + z1) / 2) < 120 && camera.position.y < 60;
      for (const d of damp) {
        if (!d.m.visible) continue;
        d.t -= dt;
        d.m.material.opacity = 0.32 * Math.min(1, d.t / 20);
        if (d.t <= 0) d.m.visible = false;
      }
      water.material.userData.svUniforms && (water.position.y = ground - 0.04 + Math.sin(t * 2) * 0.002);
    },
  };
}
