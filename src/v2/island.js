// 竹岛: a little island in the middle of the north pond, ringed with rocks and grown thick with bamboo, reached
// by a plank bridge with bamboo rails from the village side. Inside the grove a path of stepping stones leads to
// a clearing with a stone table and three drum stools: a quiet place to sit (静心 works here too) and listen to
// the bamboo in the wind. The island, the bridge and the ramp are walkable (nav surfaces above the water's own
// collision boxes); the ducks and geese swim round it.
import * as THREE from 'three';
import {makeToon} from './toon.js';

export const ISLAND = {x: -226, z: -205, r: 8, top: 0.72, bridgeX: -226, bank: -170.6, deck: 0.68};
export const onIsland = (x, z) => Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r - 0.6 || (Math.abs(x - ISLAND.bridgeX) < 0.7 && z > ISLAND.z + ISLAND.r - 1 && z < ISLAND.bank);

function hash(i, j, k = 0) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
class B {
  constructor(seed = 1) { this.pos = []; this.col = []; this.s = seed; }
  rnd() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  add(geo, m, color) {
    const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m), c = new THREE.Color(color), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.col.push(c.r, c.g, c.b); }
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

/** one bamboo culm with its nodes and, from halfway up, sprays of narrow leaves; it leans a little and arches */
function culm(seed, H, r) {
  const b = new B(seed);
  const seg = 0.38, n = Math.round(H / seg), lean = 0.05 + b.rnd() * 0.05;
  const at = (y) => { const k = y / H; return [Math.sin(k * 1.4) * lean * H * 0.35 * k, y]; };  // the arch
  for (let i = 0; i < n; i++) {
    const y = i * seg, [x] = at(y), [x2] = at(y + seg), rr = r * (1 - i / n * 0.55);
    const len = Math.hypot(x2 - x, seg), tilt = Math.atan2(x2 - x, seg);
    b.add(new THREE.CylinderGeometry(rr * 0.94, rr, len, 6).translate(0, len / 2, 0), M(x, y, 0, 0, 0, -tilt), i % 7 === 3 ? 0x7aa040 : 0x5f9238);
    b.add(new THREE.CylinderGeometry(rr * 1.18, rr * 1.18, 0.025, 6), M(x, y + 0.005, 0), 0xa8b860);  // the node ring
    if (y > H * 0.32) {
      // a spray: a thin twig with leaves along it
      const a = b.rnd() * 6.28, L = 0.6 + b.rnd() * 0.8;
      for (let k = 0; k < 8; k++) {
        const t = (k + 1) / 8, lx = x + Math.cos(a) * L * t, lz = Math.sin(a) * L * t, ly = y + t * 0.15;
        for (const s of [-1, 1]) {
          const leaf = new THREE.PlaneGeometry(0.05, 0.3).translate(0, -0.14, 0);
          b.add(leaf, M(lx, ly, lz, 0.9 + b.rnd() * 0.4, a + s * 0.9, 0), (k + s) % 3 ? 0x5a9a34 : 0x3f7a28);
        }
      }
    }
  }
  // the crown: a last tuft of leaves at the tip
  const [tx] = at(H);
  for (let k = 0; k < 16; k++) b.add(new THREE.PlaneGeometry(0.05, 0.32).translate(0, -0.12, 0), M(tx, H, 0, 1.0 + b.rnd() * 0.5, k * 0.63, 0), k % 2 ? 0x5a9a34 : 0x76b048);
  return b.geometry();
}

export function createIsland({scene, village}) {
  const data = village.data, nav = data.nav, ground = nav.ground;
  const {x: cx, z: cz, r: R, top} = ISLAND;
  const water = data.pondShapes?.['north pond']?.water ?? -0.7;
  const root = new THREE.Group();
  root.name = 'bamboo island';
  scene.add(root);
  const still = makeToon({kind: 'color'});
  still.vertexColors = true;
  const sway = makeToon({kind: 'color', sway: true});
  sway.vertexColors = true;
  const radiusAt = (a) => R * (1 + Math.sin(a * 3 + 1.2) * 0.06 + Math.sin(a * 7 + 0.4) * 0.035);

  // ---- the island: a mossy top and a rocky skirt down into the water, boulders round the waterline
  const land = new B(7);
  const N = 48;
  const topG = new THREE.BufferGeometry(), sideG = new THREE.BufferGeometry();
  {
    const tp = [], sp = [];
    for (let i = 0; i < N; i++) {
      const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, r0 = radiusAt(a0), r1 = radiusAt(a1);
      tp.push(0, top, 0, Math.cos(a1) * r1, top, Math.sin(a1) * r1, Math.cos(a0) * r0, top, Math.sin(a0) * r0);
      const lo = water - 0.6, k = 1.18;
      sp.push(Math.cos(a0) * r0, top, Math.sin(a0) * r0, Math.cos(a1) * r1, top, Math.sin(a1) * r1, Math.cos(a1) * r1 * k, lo, Math.sin(a1) * r1 * k);
      sp.push(Math.cos(a0) * r0, top, Math.sin(a0) * r0, Math.cos(a1) * r1 * k, lo, Math.sin(a1) * r1 * k, Math.cos(a0) * r0 * k, lo, Math.sin(a0) * r0 * k);
    }
    topG.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
    sideG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  }
  land.add(topG, M(0, 0, 0), 0x6a8a3a);
  land.add(sideG, M(0, 0, 0), 0x6e6658);
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2 + hash(i, 1) * 0.1, rr = radiusAt(a) * (1.03 + hash(i, 2) * 0.1), s = 0.35 + hash(i, 3) * 0.55;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.12) continue;  // the bridge comes in here (+z)
    land.add(new THREE.DodecahedronGeometry(1, 0), M(Math.cos(a) * rr, water + s * 0.35, Math.sin(a) * rr, hash(i, 4) * 3, hash(i, 5) * 3, 0, s * 1.2, s * (0.7 + hash(i, 6) * 0.6), s), hash(i, 7) < 0.5 ? 0x7e786c : 0x8e887a);
  }
  // stepping stones from the bridge to the clearing, the stone table and three drum stools
  for (let i = 0; i < 6; i++) land.add(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 9), M(Math.sin(i * 1.1) * 0.4, top + 0.03, R - 1.2 - i * 0.95, 0, i, 0), 0x9a9488);
  land.add(new THREE.CylinderGeometry(0.42, 0.3, 0.7, 12).translate(0, 0.35, 0), M(0, top, 0), 0x9a9488);
  land.add(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 16), M(0, top + 0.75, 0), 0xa8a296);
  for (let i = 0; i < 3; i++) land.add(new THREE.CylinderGeometry(0.2, 0.22, 0.42, 10).translate(0, 0.21, 0), M(Math.sin(i * 2.09 + 0.5) * 1.05, top, Math.cos(i * 2.09 + 0.5) * 1.05), 0x9a9488);
  const landMesh = new THREE.Mesh(land.geometry(), still);
  landMesh.position.set(cx, 0, cz);
  landMesh.receiveShadow = landMesh.castShadow = true;
  root.add(landMesh);

  // ---- the bamboo: clumps of culms, leaving the path and the clearing open
  const variants = [culm(11, 7.5, 0.045), culm(23, 8.6, 0.05), culm(37, 6.4, 0.04), culm(41, 9.2, 0.055)];
  const lists = variants.map(() => []);
  const clumps = [];
  for (let i = 0; i < 110; i++) {
    const a = hash(i, 11) * Math.PI * 2, rr = 2.2 + Math.sqrt(hash(i, 12)) * (radiusAt(a) - 3.0);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.abs(x) < 1.1 && z > 0) continue;              // the stepping-stone path in from the bridge
    if (clumps.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.8)) continue;
    clumps.push([x, z]);
    const n = 6 + Math.floor(hash(i, 13) * 6);
    for (let k = 0; k < n; k++) {
      const ka = hash(i, 20 + k) * 6.28, kr = hash(i, 30 + k) * 0.45;
      lists[(i + k) % 4].push([cx + x + Math.cos(ka) * kr, cz + z + Math.sin(ka) * kr, hash(i, 40 + k) * 6.28, 0.85 + hash(i, 50 + k) * 0.3]);
    }
    nav.boxes.push([cx + x, cz + z, 0.42, 0.42, 0, top - 0.1, top + 6]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  variants.forEach((g, v) => {
    const im = new THREE.InstancedMesh(g, sway, lists[v].length);
    lists[v].forEach(([x, z, yaw, sc], i) => im.setMatrixAt(i, m4.compose(p.set(x, top - 0.02, z), q.setFromAxisAngle(up, yaw), s.set(sc, sc, sc))));
    im.castShadow = im.receiveShadow = true;
    im.name = `bamboo ${v}`;
    root.add(im);
  });
  nav.boxes.push([cx, cz, 0.5, 0.5, 0, top, top + 0.8]);  // the stone table

  // ---- the bridge: planks on posts, bamboo rails, a short ramp up from the bank
  const br = new B(5);
  const bx = ISLAND.bridgeX, z0 = cz + radiusAt(Math.PI / 2) - 0.6, z1 = ISLAND.bank - 3.2, deck = ISLAND.deck;  // the deck is above the water's collision boxes (0.6) before they start
  for (let z = z0; z < z1; z += 0.32) br.add(new THREE.BoxGeometry(1.3, 0.06, 0.28), M(bx, deck - 0.03, z + 0.14, 0, 0, (hash(Math.round(z * 10), 1) - 0.5) * 0.03), hash(Math.round(z * 10), 2) < 0.5 ? 0x8a6a44 : 0x7a5c3a);
  for (let z = z0 + 0.5; z < z1; z += 2.2) for (const sx of [-1, 1]) {
    br.add(new THREE.CylinderGeometry(0.06, 0.07, deck - water + 1.4, 6).translate(0, (deck - water + 1.4) / 2, 0), M(bx + sx * 0.7, water - 0.6, z), 0x5e4a32);
  }
  for (const sx of [-1, 1]) for (const y of [0.55, 0.95]) br.add(new THREE.CylinderGeometry(0.025, 0.025, z1 - z0, 6).rotateX(Math.PI / 2), M(bx + sx * 0.72, deck + y - 0.1, (z0 + z1) / 2), 0xb8a060);
  // the ramp down to the bank
  const rampL = ISLAND.bank - z1, rise = deck - ground;
  br.add(new THREE.BoxGeometry(1.3, 0.08, Math.hypot(rampL, rise)), M(bx, (deck + ground) / 2 - 0.04, z1 + rampL / 2, Math.atan2(rise, rampL), 0, 0), 0x7a5c3a);
  const bridge = new THREE.Mesh(br.geometry(), still);
  bridge.castShadow = bridge.receiveShadow = true;
  root.add(bridge);

  // ---- walkable: the island top, the bridge deck and the ramp
  const T = top;
  nav.surfaces.push({rect: [cx - 5.4, cz - 5.4, cx + 5.4, cz + 5.4], height: T, rise: 0, axis: 'z'});
  nav.surfaces.push({rect: [cx - 7.3, cz - 2.6, cx + 7.3, cz + 2.6], height: T, rise: 0, axis: 'z'});
  nav.surfaces.push({rect: [cx - 2.6, cz - 7.3, cx + 2.6, cz + 7.3], height: T, rise: 0, axis: 'z'});
  nav.surfaces.push({rect: [bx - 0.6, z0 - 0.4, bx + 0.6, z1], height: deck, rise: 0, axis: 'z'});
  nav.surfaces.push({rect: [bx - 0.6, z1, bx + 0.6, ISLAND.bank], height: deck, rise: ground - deck, axis: 'z'});
  // the ducks and geese keep off it, the lotus does not grow under it
  data.pondIslands = [...(data.pondIslands || []), [cx, cz, R * 1.25], [bx, (z0 + z1) / 2, 1.2, (z1 - z0) / 2]];

  const bamboo = root.children.filter((o) => o.isInstancedMesh);
  const full = bamboo.map((o) => o.count);
  return {
    root, center: new THREE.Vector3(cx, T, cz),
    /** the grove is hidden from far off (the fog has it) and thinner on the low tier */
    update(camera, low = false) {
      const far = Math.hypot(camera.position.x - cx, camera.position.z - cz) > (low ? 220 : 320);
      bamboo.forEach((o, i) => { o.visible = !far; o.count = low ? Math.ceil(full[i] * 0.55) : full[i]; });
    },
  };
}
