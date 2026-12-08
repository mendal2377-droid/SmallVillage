// Life on the water: stones along the pond edges and the ditch banks (half in the water, wet and dark below the
// waterline), the wakes the ducks and geese leave as they paddle, and the rings of fish rising now and then in
// the ponds near the player. The look of the water itself (clear shallows over pebbles, glints of the sun) is in
// the toon shader.
import * as THREE from 'three';
import {makeToon} from './toon.js';
import {makeRings, inside} from './fishing.js';

function hash(i, j, k = 0) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** a rounded stone: a squashed, slightly lumpy icosphere, darker on its underside (the wet part) */
function stoneGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0);  // 20 faces: thousands of them line the water
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + (hash(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)) - 0.5) * 0.22;
    p.setXYZ(i, x * k, y * k * 0.55, z * k * 0.85);
    const c = y < -0.1 ? 0.62 : 0.95 + y * 0.12;
    col.push(c, c, c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function createWater({scene, village, life, camera}) {
  const data = village.data, ground = data.nav.ground;
  const ponds = Object.values(data.pondShapes || {}).map((P) => ({o: P.outline, water: P.water ?? -0.7}));

  // ---- stones along the edges, in little clusters, sitting in the waterline
  const spots = [];  // x, y, z, yaw, size, tone
  for (const P of ponds) {
    const o = P.o;
    let area = 0;
    for (let i = 0; i < o.length; i++) { const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length]; area += ax * bz - bx * az; }
    const out = area > 0 ? 1 : -1;
    for (let i = 0; i < o.length; i++) {
      const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length];
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz * out, nz = -dx * out;
      for (let t = 0.2; t < L; t += 0.45) {
        const h = hash(Math.round((ax + dx * t) * 9), Math.round((az + dz * t) * 9), 3);
        const cluster = hash(Math.floor((ax + dx * t) / 4), Math.floor((az + dz * t) / 4), 4);
        if (h > cluster * 0.9) continue;
        const off = (hash(Math.round(ax * 5 + t * 11), Math.round(az * 5), 5) - 0.6) * 1.4;  // a little in or out of the water
        const x = ax + dx * t + nx * off, z = az + dz * t + nz * off;
        const size = 0.12 + h * 0.4;
        const y = P.water + Math.max(0, off) / 4 * (ground - P.water) - size * 0.25;
        spots.push(x, y, z, h * 40, size, hash(Math.round(x * 7), Math.round(z * 7), 6));
      }
    }
  }
  // the village ditches and the canal: a stone here and there at the water's edge
  for (const [key, len, hw, wy] of [['ditch wet', 5, 0.62, -0.45], ['river', 10, 3.7, -0.85]]) {
    for (const [x, iy, z, rot] of data.instances[key] || []) {
      if (Math.hypot(x + 40, z - 110) > 700) continue;
      const dx = -Math.sin(rot), dz = -Math.cos(rot), nx = dz, nz = -dx;
      for (let t = 0.5; t < len; t += 1.1) for (const side of [-1, 1]) {
        const h = hash(Math.round((x + dx * t) * 7), Math.round((z + dz * t) * 7), side + 8);
        if (h > 0.28) continue;
        const off = hw + (h - 0.1) * 0.8;
        const size = (key === 'river' ? 0.18 : 0.1) + h * 0.5;
        spots.push(x + dx * t + nx * off * side, iy + wy - size * 0.2, z + dz * t + nz * off * side, h * 40, size, h * 3.3 % 1);
      }
    }
  }
  const mat = makeToon({kind: 'color', weather: true});
  mat.vertexColors = true;
  const n = spots.length / 6;
  const stones = new THREE.InstancedMesh(stoneGeometry(), mat, Math.max(1, n));
  stones.name = 'stones by the water';
  stones.castShadow = stones.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const greys = [new THREE.Color(0x8a8478), new THREE.Color(0x6e6a62), new THREE.Color(0x9a8c74), new THREE.Color(0x77746c)];
  for (let i = 0; i < n; i++) {
    const [x, y, z, yaw, size, tone] = spots.slice(i * 6, i * 6 + 6);
    stones.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromEuler(e.set((tone - 0.5) * 0.4, yaw, (tone - 0.5) * 0.3)), s.set(size, size, size * (0.8 + tone * 0.4))));
    c.copy(greys[Math.floor(tone * 4) % 4]);
    stones.setColorAt(i, c);
  }
  stones.count = n;
  scene.add(stones);

  // ---- wakes and rising fish
  const rings = makeRings(scene, 28);
  const last = new Map();
  let riseT = 1;
  return {
    stones,
    update(dt, active) {
      rings.update(dt);
      if (!active) return;
      // a wake behind each paddling duck or goose: little rings every half second while it swims
      for (const a of life?.swimmers?.() || []) {
        if (a.speed < 0.05 || Math.hypot(a.pos.x - camera.position.x, a.pos.z - camera.position.z) > 70) continue;
        const t = (last.get(a) ?? 0) - dt;
        if (t <= 0) {
          rings.add(a.pos.x + Math.sin(a.yaw) * 0.25, a.pos.y - 0.01, a.pos.z + Math.cos(a.yaw) * 0.25, a.sp === 'goose' ? 0.7 : 0.5, 1.8);
          last.set(a, 0.45);
        } else last.set(a, t);
      }
      // a fish rising somewhere in a pond near the camera
      if ((riseT -= dt) <= 0) {
        riseT = 0.8 + Math.random() * 2.5;
        for (const P of ponds) {
          const k = Math.floor(Math.random() * P.o.length), [x0, z0] = P.o[k];
          const x = camera.position.x + (Math.random() - 0.5) * 50, z = camera.position.z + (Math.random() - 0.5) * 50;
          const islet = (data.pondIslands || []).some(([ix, iz, r, hz]) => hz === undefined ? Math.hypot(x - ix, z - iz) < r : Math.abs(x - ix) < r && Math.abs(z - iz) < hz);
          if (!islet && inside([x, z], P.o) && Math.hypot(x - x0, z - z0) > 0) {
            rings.add(x, P.water, z, 0.22 + Math.random() * 0.2, 2.2);
            if (Math.random() < 0.4) setTimeout(() => rings.add(x, P.water, z, 0.15, 1.6), 300);
            break;
          }
        }
      }
    },
  };
}
