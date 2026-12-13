// Grass: tufts of blades over the open ground round the player, thick enough to read as a meadow, swaying with
// the wind and parting round the child's feet (the toon shader's SV_GRASS), coloured from the season's own
// grass palette so the blades grow out of the painted ground. Taller, leaning grass hangs over the pond banks
// and lines the ditches and the canal. Nothing grows on the roads, in the fields, in the yards or in the water.
// Placement is worked out once per 8 m tile (cached) and the tiles near the camera are copied into two
// InstancedMeshes when the camera moves; the outer ring thins and shrinks so there is no hard edge.
import * as THREE from 'three';
import {makeToon} from './toon.js';
import {inside} from './fishing.js';
import {inGarden} from './garden.js';

const TILE = 8;

function hash(i, j, k = 0) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(x, z, s, k) {  // value noise from the hash, for patches
  const gx = Math.floor(x / s), gz = Math.floor(z / s), fx = x / s - gx, fz = z / s - gz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(gx, gz, k), b = hash(gx + 1, gz, k), c = hash(gx, gz + 1, k), d = hash(gx + 1, gz + 1, k);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** a tuft: `n` tapered, curving blades round a centre; colour runs dark at the root to light at the tip */
function tuft(seed, n, spread, hMin, hMax, width, lean, leanDir = null) {
  let r = seed;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const pos = [], col = [], nor = [];
  const push = (x, y, z, c) => { pos.push(x, y, z); nor.push(0, 1, 0); col.push(c, c, c); };
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * spread;
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    const h = hMin + rnd() * (hMax - hMin), w = width * (0.7 + rnd() * 0.6);
    const face = rnd() * Math.PI;  // the blade's flat side
    const fx = Math.cos(face) * w / 2, fz = Math.sin(face) * w / 2;
    const ld = leanDir ?? a, l = lean * (0.5 + rnd());
    const lx = Math.cos(ld) * l * h, lz = Math.sin(ld) * l * h;
    // three rows: root (full width), middle (bent, narrower), tip (a point, bent most)
    const R = [[bx - fx, 0, bz - fz, 0.72], [bx + fx, 0, bz + fz, 0.72]];
    const Mi = [[bx - fx * 0.6 + lx * 0.3, h * 0.55, bz - fz * 0.6 + lz * 0.3, 1.0], [bx + fx * 0.6 + lx * 0.3, h * 0.55, bz + fz * 0.6 + lz * 0.3, 1.0]];
    const T = [bx + lx, h, bz + lz, 1.28];
    for (const [p, q, s] of [[R[0], R[1], Mi[1]], [R[0], Mi[1], Mi[0]], [Mi[0], Mi[1], T]]) { push(...p); push(...q); push(...s); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

// month by month: how tall the grass stands, how thick it is, and how far it has yellowed (0 green .. 1 straw)
const MONTH = {
  1: [0.45, 0.45, 1], 2: [0.45, 0.5, 1], 3: [0.55, 0.65, 0.35], 4: [0.8, 0.9, 0], 5: [1.0, 1.0, 0], 6: [1.1, 1.0, 0],
  7: [1.15, 1.0, 0], 8: [1.15, 1.0, 0.05], 9: [1.05, 1.0, 0.25], 10: [0.95, 0.9, 0.6], 11: [0.75, 0.7, 0.85], 12: [0.5, 0.5, 1],
};

export function createGrass(scene, village, crops) {
  const data = village.data, ground = data.nav.ground;
  const pal = data.palette, slot = (season, name) => pal.seasons[season][pal.slots.indexOf(name)];
  const HOME = [-37.6, 101.4, -24.4, 117.7];
  const CLEARINGS = [[-200, 87.8, 1.7]];  // trodden clear: the washing place at the south pond

  // ---- where grass may not grow
  const bgrid = new Map();
  for (const b of data.nav.boxes) {
    const R = Math.hypot(b[2], b[3]);
    for (let gx = Math.floor((b[0] - R) / 10); gx <= Math.floor((b[0] + R) / 10); gx++)
      for (let gz = Math.floor((b[1] - R) / 10); gz <= Math.floor((b[1] + R) / 10); gz++) {
        const k = gx * 100003 + gz;
        if (!bgrid.has(k)) bgrid.set(k, []);
        bgrid.get(k).push(b);
      }
  }
  const solid = (x, z, pad) => (bgrid.get(Math.floor(x / 10) * 100003 + Math.floor(z / 10)) || []).some((b) => {
    if ((b[6] ?? 100) < ground + 0.05) return false;
    const c = Math.cos(b[4]), s = Math.sin(b[4]);
    const lx = c * (x - b[0]) - s * (z - b[1]), lz = s * (x - b[0]) + c * (z - b[1]);
    return Math.abs(lx) < b[2] + pad && Math.abs(lz) < b[3] + pad;
  });
  // the footprints of the courtyard plots, houses and the school (their yards are swept earth and concrete),
  // rasterised once onto a 1 m grid
  const built = new Set();
  {
    const e = new THREE.Euler(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const [name, list] of Object.entries(data.instances)) {
      const a = data.assets[name];
      if (!a || a.kind !== 'building') continue;
      const g = village.geometryByName(Object.values(a.lods)[0]?.[0]);
      if (!g) continue;
      g.computeBoundingBox();
      const bb = g.boundingBox;
      for (const r of list) {
        m.compose(p.set(r[0], r[1], r[2]), q.setFromEuler(e.set(0, r[3], 0)), s.set(r[4], r[5], r[6]));
        const cs = [];
        for (const [x, z] of [[bb.min.x, bb.min.z], [bb.max.x, bb.min.z], [bb.max.x, bb.max.z], [bb.min.x, bb.max.z]]) {
          v.set(x, 0, z).applyMatrix4(m);
          cs.push([v.x, v.z]);
        }
        const xs = cs.map((c) => c[0]), zs = cs.map((c) => c[1]);
        for (let gx = Math.floor(Math.min(...xs)); gx <= Math.floor(Math.max(...xs)); gx++)
          for (let gz = Math.floor(Math.min(...zs)); gz <= Math.floor(Math.max(...zs)); gz++)
            if (inside([gx + 0.5, gz + 0.5], cs)) built.add(gx * 100003 + gz);
      }
    }
  }
  const inBuilt = (x, z) => built.has(Math.floor(x) * 100003 + Math.floor(z));
  const inRect = (r, x, z, pad = 0.2) => x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;
  const paved = (x, z) => (data.nav.surfaces || []).some((s) => inRect(s.rect, x, z)) || (data.nav.shelters || []).some((s) => inRect(s.rect, x, z));
  // the ditches and the canal: channel modules as segments [ax, az, bx, bz, half width of the water, of the banks, y0, y1]
  const chans = [], cgrid = new Map();
  for (const [key, len, hw, bank, y0, y1] of [['ditch wet', 5, 0.62, 0.75, -0.48, -0.2], ['river', 10, 3.7, 1.5, -0.9, -0.2]]) {
    for (const [x, iy, z, rot] of data.instances[key] || []) {
      const dx = -Math.sin(rot), dz = -Math.cos(rot);
      const n = chans.push([x, z, x + dx * len, z + dz * len, hw, bank, iy + y0, iy + y1]) - 1;
      for (let gx = Math.floor((Math.min(x, x + dx * len) - 8) / 10); gx <= Math.floor((Math.max(x, x + dx * len) + 8) / 10); gx++)
        for (let gz = Math.floor((Math.min(z, z + dz * len) - 8) / 10); gz <= Math.floor((Math.max(z, z + dz * len) + 8) / 10); gz++) {
          const k = gx * 100003 + gz;
          if (!cgrid.has(k)) cgrid.set(k, []);
          cgrid.get(k).push(n);
        }
    }
  }
  /** the nearest channel: {d: distance from its centre line, c: the channel} */
  function channel(x, z) {
    let best = null;
    for (const n of cgrid.get(Math.floor(x / 10) * 100003 + Math.floor(z / 10)) || []) {
      const c = chans[n], [ax, az, bx, bz] = c, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
      if (!best || d < best.d) best = {d, c};
    }
    return best;
  }
  // the ponds: their outlines are the waterline; the bank climbs from the water to the ground over 4 m
  const ponds = Object.values(data.pondShapes || {}).map((P) => {
    const o = P.outline, xs = o.map((p) => p[0]), zs = o.map((p) => p[1]);
    return {o, water: P.water ?? -0.7, box: [Math.min(...xs) - 6, Math.min(...zs) - 6, Math.max(...xs) + 6, Math.max(...zs) + 6]};
  });
  function pondEdge(x, z) {  // {d: distance outside the waterline (negative: in the water), water, nx, nz towards the water}
    for (const P of ponds) {
      if (!inRect(P.box, x, z, 0)) continue;
      let best = 1e9, bx = 0, bz = 0;
      for (let i = 0; i < P.o.length; i++) {
        const [ax, az] = P.o[i], [cx, cz] = P.o[(i + 1) % P.o.length], dx = cx - ax, dz = cz - az, L2 = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        const px = ax + t * dx, pz = az + t * dz, d = Math.hypot(x - px, z - pz);
        if (d < best) { best = d; bx = px; bz = pz; }
      }
      const wet = inside([x, z], P.o);
      const l = Math.hypot(bx - x, bz - z) || 1;
      return {d: wet ? -best : best, water: P.water, nx: (bx - x) / l * (wet ? -1 : 1), nz: (bz - z) / l * (wet ? -1 : 1)};
    }
    return null;
  }

  // ---- the tufts in one tile: [x, y, z, yaw, scale, colour mix, tall?] (cached)
  const tiles = new Map();
  function tileOf(tx, tz) {
    const key = tx * 100003 + tz;
    let t = tiles.get(key);
    if (t) return t;
    const lawn = [], tall = [];
    const x0 = tx * TILE, z0 = tz * TILE;
    const N = 200;  // candidates per tile (~3 per m²)
    for (let i = 0; i < N; i++) {
      const x = x0 + hash(tx, tz, i * 2 + 1) * TILE, z = z0 + hash(tx, tz, i * 2 + 2) * TILE;
      const h = hash(Math.round(x * 13), Math.round(z * 13), 41);
      // patches: lush hollows and thin, trodden ground
      const patch = smooth(x, z, 7, 3);
      if (h > 0.35 + 0.85 * patch) continue;
      const yaw = h * 97 % (Math.PI * 2), mix = smooth(x, z, 3.2, 5) * 0.7 + hash(Math.round(x * 7), Math.round(z * 7), 8) * 0.3;
      if (x > HOME[0] && x < HOME[2] && z > HOME[1] && z < HOME[3]) continue;
      if (CLEARINGS.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
      if (inGarden(x, z, 0.15)) continue;
      if (x > -53.25 && x < -49.25 && z > 95.75 && z < 98.1) continue; // the swept doorstep
      const pe = pondEdge(x, z);
      if (pe && pe.d < 4.5) {
        if (pe.d < 0.25) continue;  // the water
        // up the bank from the waterline: tall grass leaning out over the water
        const y = pe.water + Math.min(1, pe.d / 4) * (ground - pe.water) - 0.02;
        if (crops.onRoad(x, z, 0.3)) continue;
        // in clumps with gaps between, so the water still shows; the tallest right at the water's edge
        if (h > 0.12 + 0.3 * smooth(x, z, 3, 9) || (pe.d > 2.2 && h > 0.2)) continue;
        tall.push(x, y, z, Math.atan2(pe.nx, pe.nz), 0.55 + h * 1.6 + (pe.d < 1.5 ? 0.25 : 0), mix);
        continue;
      }
      const ch = channel(x, z);
      if (ch && ch.d < ch.c[4] + ch.c[5] + 1.4) {
        const [, , , , hw, bank, y0, y1] = ch.c;
        if (ch.d < hw + 0.15) continue;  // the water
        if (crops.onRoad(x, z, 0.3) || h > 0.15 + 0.35 * smooth(x, z, 3, 9)) continue;
        // the bank slope and the top of the bank: tall grass
        const y = ch.d < hw + bank ? y0 + (ch.d - hw) / bank * (y1 - y0) + (ground - y1) * Math.max(0, (ch.d - hw) / bank - 0.5) * 2 : ground;
        tall.push(x, Math.min(y, ground), z, yaw, 0.6 + h * 0.8, mix);
        continue;
      }
      if (crops.onRoad(x, z, 0.15) || crops.fieldAt(x, z) || inBuilt(x, z) || paved(x, z) || solid(x, z, 0.15)) continue;
      // along the road verges and the foot of walls the grass grows rank: now and then a tall tuft
      const rank = crops.onRoad(x, z, 1.6) || solid(x, z, 0.9);
      if (rank && h < 0.18) tall.push(x, ground, z, yaw, 0.45 + h * 2, mix);
      else lawn.push(x, ground, z, yaw, 0.75 + h * 0.7 + patch * 0.25, mix);
    }
    t = {lawn: new Float32Array(lawn), tall: new Float32Array(tall)};
    tiles.set(key, t);
    return t;
  }

  // ---- the meshes
  const mat = makeToon({kind: 'color', grass: true});
  mat.vertexColors = true;
  const root = new THREE.Group();
  root.name = 'grass near the player';
  scene.add(root);
  const kinds = {
    lawn: {geo: tuft(11, 12, 0.26, 0.12, 0.3, 0.042, 0.35), cap: 0, mesh: null},
    tall: {geo: tuft(29, 13, 0.3, 0.45, 0.95, 0.05, 0.28), cap: 0, mesh: null},
  };
  const tallLean = tuft(47, 13, 0.3, 0.5, 1.0, 0.05, 0.55, Math.PI / 2);  // the bank grass leans one way (+z: towards the water)
  kinds.tall.geo = tallLean;
  function mesh(k, need) {
    const K = kinds[k];
    if (K.mesh && K.cap >= need) return K.mesh;
    if (K.mesh) { root.remove(K.mesh); K.mesh.dispose(); }
    K.cap = Math.ceil(need * 1.3) + 256;
    K.mesh = new THREE.InstancedMesh(K.geo, mat, K.cap);
    K.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(K.cap * 3), 3);
    K.mesh.name = `grass ${k}`;
    K.mesh.frustumCulled = false;
    K.mesh.receiveShadow = true;
    root.add(K.mesh);
    return K.mesh;
  }

  let at = null, month = -1, radius = 34, density = 1;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cA = new THREE.Color(), cB = new THREE.Color(), cS = new THREE.Color(), c = new THREE.Color();
  function fill(cx, cz) {
    const season = data.seasonOfMonth[String(month)];
    const [tallness, thick, yellow] = MONTH[month];
    const g = slot(season, 'grass'), gd = slot(season, 'grass_d'), straw = slot('winter', 'grass'), reed = slot(season, 'reed');
    cA.setRGB(gd[0], gd[1], gd[2], THREE.LinearSRGBColorSpace);
    cB.setRGB(g[0], g[1], g[2], THREE.LinearSRGBColorSpace);
    cS.setRGB(straw[0], straw[1], straw[2], THREE.LinearSRGBColorSpace);
    const cR = new THREE.Color().setRGB(reed[0], reed[1], reed[2], THREE.LinearSRGBColorSpace);
    const r = radius, r2 = r * r;
    for (const k of ['lawn', 'tall']) {
      const items = [];
      for (let tx = Math.floor((cx - r) / TILE); tx <= Math.floor((cx + r) / TILE); tx++)
        for (let tz = Math.floor((cz - r) / TILE); tz <= Math.floor((cz + r) / TILE); tz++) items.push(tileOf(tx, tz)[k]);
      const need = items.reduce((a, t) => a + t.length / 6, 0);
      const m = mesh(k, need);
      let n = 0;
      for (const t of items) {
        for (let i = 0; i < t.length; i += 6) {
          const x = t[i], z = t[i + 2], d2 = (x - cx) ** 2 + (z - cz) ** 2;
          if (d2 > r2) continue;
          const keep = hash(Math.round(x * 31), Math.round(z * 31), 77);
          if (keep > thick * density) continue;
          // the outer ring thins and shrinks into the painted ground
          const fade = Math.min(1, (1 - Math.sqrt(d2) / r) * 3.5);
          if (keep > fade * 1.2) continue;
          const sc = t[i + 4] * (k === 'tall' ? Math.max(0.55, tallness) : tallness) * (0.35 + 0.65 * fade);
          p.set(x, t[i + 1], z);
          q.setFromAxisAngle(up, t[i + 3]);
          s.set(sc, sc, sc);
          m.setMatrixAt(n, m4.compose(p, q, s));
          const mx = t[i + 5];
          if (k === 'tall') c.copy(cA).lerp(cR, 0.4 + mx * 0.6);
          else c.copy(cA).lerp(cB, 0.35 + mx * 0.75);
          // yellowing: some tufts go first, a few hold out green
          const y = Math.min(1, Math.max(0, yellow * 1.3 - (1 - mx) * 0.3 - (keep - 0.5) * 0.4));
          c.lerp(cS, y);
          m.setColorAt(n, c);
          n++;
        }
      }
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
    at = {x: cx, z: cz};
  }

  return {
    root,
    probe: (x, z) => ({road: crops.onRoad(x, z, 0.15), field: crops.fieldAt(x, z), built: inBuilt(x, z), paved: paved(x, z), solid: solid(x, z, 0.15), pond: pondEdge(x, z), channel: channel(x, z)?.d}),
    count: () => (kinds.lawn.mesh?.count || 0) + (kinds.tall.mesh?.count || 0),
    setQuality({grass = [34, 1]} = {}) { [radius, density] = grass; at = null; },
    update(camera, m) {
      if (m !== month) { month = m; at = null; }
      if (!at || Math.hypot(camera.position.x - at.x, camera.position.z - at.z) > 3) fill(camera.position.x, camera.position.z);
    },
  };
}
