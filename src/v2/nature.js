// Small things that make the air and the banks feel alive:
//  - weeping willows (垂柳) round the ponds, leaning out over the water and swaying (bare in winter);
//  - butterflies over the grass and flowers on fine days (April to September), dragonflies darting and hovering
//    over the ponds in summer;
//  - things drifting on the breeze round the player, by the month: peach and apricot petals in March and April,
//    poplar fluff (杨絮) in May, a dandelion seed now and then in summer, and yellow poplar and willow leaves
//    falling in October and November.
import * as THREE from 'three';
import {makeToon} from './toon.js';

function hash(i, j, k = 0) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// what drifts in each month: [kind, how many round the player]
const DRIFT = {3: ['petal', 160], 4: ['petal', 260], 5: ['fluff', 320], 6: ['seed', 40], 7: ['seed', 30], 8: ['seed', 30],
  9: ['leaf', 60], 10: ['leaf', 200], 11: ['leaf', 150]};

export function createNature({scene, village, crops, camera}) {
  const data = village.data, ground = data.nav.ground;

  // ---- willows by the ponds
  const solid = (x, z, pad) => data.nav.boxes.some((b) => {
    if (Math.abs(x - b[0]) > 30 || Math.abs(z - b[1]) > 30) return false;
    const c = Math.cos(b[4]), s = Math.sin(b[4]);
    const lx = c * (x - b[0]) - s * (z - b[1]), lz = s * (x - b[0]) + c * (z - b[1]);
    return Math.abs(lx) < b[2] + pad && Math.abs(lz) < b[3] + pad;
  });
  const spots = [];
  for (const [name, P] of Object.entries(data.pondShapes || {})) {
    const o = P.outline;
    let area = 0;
    for (let i = 0; i < o.length; i++) { const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length]; area += ax * bz - bx * az; }
    const out = area > 0 ? 1 : -1;
    let next = 6 + hash(name.length, 1) * 10;
    for (let i = 0; i < o.length; i++) {
      const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length];
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz * out, nz = -dx * out;
      for (let t = next; t < L; t = next) {
        const h = hash(Math.round(ax + t), Math.round(az - t), 61);
        next = t + 9 + h * 12;
        const off = 2.2 + h * 1.4;
        const x = ax + dx * t + nx * off, z = az + dz * t + nz * off;
        if (crops.onRoad(x, z, 3.0) || solid(x, z, 1.5) || crops.fieldAt(x, z)) continue;
        if (spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 7)) continue;
        // the crown leans out over the water (the kit willow leans towards its local -z)
        spots.push([x, z, Math.atan2(-nx, -nz) + (h - 0.5) * 0.6, 0.85 + h * 0.35, h < 0.5 ? 0 : 1]);
      }
      next -= L;
    }
  }
  const willows = new THREE.Group();
  willows.name = 'willows by the ponds';
  scene.add(willows);
  const meshes = {};
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const v of [0, 1]) for (const state of ['leafy', 'bare']) {
    const g = village.geometryByName(`KIT willow ${v} ${state} L0`);
    const list = spots.filter((sp) => sp[4] === v);
    if (!g || !list.length) continue;
    const m = new THREE.InstancedMesh(g, village.kitMatSway, list.length);
    list.forEach(([x, z, yaw, sc], i) => m.setMatrixAt(i, m4.compose(p.set(x, ground, z), q.setFromAxisAngle(up, yaw), s.set(sc, sc, sc))));
    m.castShadow = m.receiveShadow = true;
    m.name = `willow ${v} ${state} by the ponds`;
    willows.add(m);
    meshes[`${v}|${state}`] = m;
  }

  // ---- drifting things
  const N = 340;
  const shapes = {
    petal: new THREE.CircleGeometry(0.055, 5).scale(1, 0.7, 1),
    fluff: new THREE.CircleGeometry(0.045, 6),
    seed: new THREE.CircleGeometry(0.04, 6),
    leaf: new THREE.CircleGeometry(0.08, 5).scale(0.6, 1, 1),
  };
  const colours = {
    petal: [0xffd6e2, 0xfff0f4, 0xf7b8c8], fluff: [0xffffff, 0xf4f2ea], seed: [0xffffff],
    leaf: [0xe8c040, 0xd89a30, 0xc4a030, 0xb8702a],
  };
  const dmat = new THREE.MeshBasicMaterial({side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, fog: true});
  const drift = new THREE.InstancedMesh(shapes.petal, dmat, N);
  drift.name = 'drifting on the breeze';
  drift.frustumCulled = false;
  drift.count = 0;
  drift.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  scene.add(drift);
  const P = Array.from({length: N}, (_, i) => ({x: 0, y: 0, z: 0, ph: i * 2.4, spin: 0, k: hash(i, 3, 5)}));
  let kind = null, want = 0, month = -1, wind = 0.2;
  const e = new THREE.Euler(), col = new THREE.Color();
  const R = 14;
  function seedOne(a, around, anywhere) {
    a.x = around.x + (Math.random() - 0.5) * 2 * R;
    a.z = around.z + (Math.random() - 0.5) * 2 * R;
    a.y = anywhere ? ground + Math.random() * 6 : ground + 4 + Math.random() * 3;
    a.spin = Math.random() * 6;
  }

  // ---- butterflies and dragonflies
  const bugs = new THREE.Group();
  bugs.name = 'butterflies and dragonflies';
  scene.add(bugs);
  const wingGeo = new THREE.CircleGeometry(0.05, 6).translate(0.045, 0, 0);
  const dWingGeo = new THREE.PlaneGeometry(0.11, 0.022).translate(0.055, 0, 0);
  const bodyMat = new THREE.MeshBasicMaterial({color: 0x2a2620});
  const flies = [];
  const BUTTER = [0xfff4c0, 0xffffff, 0xf2c040, 0xe88a3a, 0xa8c8f0];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({color: BUTTER[i % BUTTER.length], side: THREE.DoubleSide});
    const L = new THREE.Mesh(wingGeo, m), Rw = new THREE.Mesh(wingGeo, m);
    Rw.rotation.y = Math.PI;
    g.add(L, Rw, new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 4).rotateX(Math.PI / 2), bodyMat));
    flies.push({g, L, R: Rw, body: g.children[2], colour: BUTTER[i % BUTTER.length], kind: 'butterfly', a: new THREE.Vector3(), p: new THREE.Vector3(), ph: i * 1.9, k: hash(i, 7, 1)});
  }
  const pondList = Object.values(data.pondShapes || {}).map((P) => ({o: P.outline, water: P.water ?? -0.7}));
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({color: 0xd8eef0, side: THREE.DoubleSide, transparent: true, opacity: 0.75});
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.005, 0.11, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: i % 2 ? 0x2a7ab8 : 0xc0402a}));
    const ws = [0, 1, 2, 3].map((k) => { const w = new THREE.Mesh(dWingGeo, m); w.position.z = k < 2 ? -0.02 : 0.005; if (k % 2) w.rotation.y = Math.PI; g.add(w); return w; });
    g.add(body);
    flies.push({g, ws, body, colour: i % 2 ? 0x2a7ab8 : 0xc0402a, kind: 'dragonfly', a: new THREE.Vector3(), p: new THREE.Vector3(), v: new THREE.Vector3(), hold: 0, ph: i * 2.3, k: hash(i, 9, 2)});
  }
  const insidePoly = (x, z, o) => {
    let c = false;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > z) !== (o[j][1] > z) && x < (o[j][0] - o[i][0]) * (z - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) c = !c;
    return c;
  };
  function placeFly(f, c) {
    if (f.kind === 'butterfly') {
      f.a.set(c.x + (Math.random() - 0.5) * 24, ground + 0.4 + Math.random() * 0.8, c.z + (Math.random() - 0.5) * 24);
      f.p.copy(f.a);
      return true;
    }
    // a dragonfly over the water of a pond near the camera
    for (const P of pondList) {
      for (let k = 0; k < 6; k++) {
        const x = c.x + (Math.random() - 0.5) * 40, z = c.z + (Math.random() - 0.5) * 40;
        if (insidePoly(x, z, P.o)) { f.a.set(x, P.water + 0.5 + Math.random() * 0.6, z); f.p.copy(f.a); f.water = P.water; return true; }
      }
    }
    return false;
  }
  let bugMonth = -1;
  // the insects are posed as little groups (never drawn) and drawn as four instanced meshes: a handful of draw
  // calls for all of them instead of one per wing
  const IM = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; bugs.add(m); return m; };
  const bWings = IM(wingGeo, new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), 18);
  const bBodies = IM(flies[0].body.geometry, bodyMat, 9);
  const dWings = IM(dWingGeo, new THREE.MeshBasicMaterial({color: 0xd8eef0, side: THREE.DoubleSide, transparent: true, opacity: 0.75}), 28);
  const dBodies = IM(flies.find((f) => f.kind === 'dragonfly').body.geometry, new THREE.MeshBasicMaterial(), 7);
  const bugCol = new THREE.Color();
  function drawBugs() {
    let bw = 0, bb = 0, dw = 0, db = 0;
    for (const f of flies) {
      if (!f.g.visible) continue;
      f.g.updateMatrixWorld(true);
      if (f.kind === 'butterfly') {
        bugCol.set(f.colour);
        for (const w of [f.L, f.R]) { bWings.setMatrixAt(bw, w.matrixWorld); bWings.setColorAt(bw++, bugCol); }
        bBodies.setMatrixAt(bb++, f.body.matrixWorld);
      } else {
        for (const w of f.ws) dWings.setMatrixAt(dw++, w.matrixWorld);
        dBodies.setMatrixAt(db, f.body.matrixWorld); dBodies.setColorAt(db++, bugCol.set(f.colour));
      }
    }
    for (const [m, n] of [[bWings, bw], [bBodies, bb], [dWings, dw], [dBodies, db]]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  return {
    willows,
    /** butterflies and dragonflies: shown on fine days in their months */
    updateBugs(dt, t, hour, fine) {
      const c = camera.position;
      const bOn = month >= 4 && month <= 9 && hour > 8 && hour < 18 && fine && c.y < 40;
      const dOn = month >= 6 && month <= 9 && hour > 8 && hour < 19 && fine && c.y < 40;
      if (bugMonth !== month) { bugMonth = month; for (const f of flies) f.placed = false; }
      for (const f of flies) {
        const on = f.kind === 'butterfly' ? bOn : dOn;
        if (on && (!f.placed || f.p.distanceTo(c) > 34)) f.placed = placeFly(f, c);
        f.g.visible = on && f.placed;
        if (!f.g.visible) continue;
        if (f.kind === 'butterfly') {
          // a lazy, bobbing flutter round a spot that wanders
          f.a.x += Math.sin(t * 0.3 + f.ph) * 0.4 * dt; f.a.z += Math.cos(t * 0.27 + f.ph) * 0.4 * dt;
          const x = f.a.x + Math.sin(t * 0.9 + f.ph) * 1.2, z = f.a.z + Math.sin(t * 0.7 + f.ph * 2) * 1.2;
          const y = f.a.y + Math.sin(t * 2.3 + f.ph) * 0.25 + Math.abs(Math.sin(t * 9 + f.ph)) * 0.06;
          const yaw = Math.atan2(x - f.p.x, z - f.p.z);
          f.p.set(x, y, z);
          f.g.position.copy(f.p);
          f.g.rotation.set(0, yaw, 0);
          const flap = Math.sin(t * (14 + f.k * 6) + f.ph) * 1.1;
          f.L.rotation.set(Math.PI / 2, 0, flap); f.R.rotation.set(Math.PI / 2, Math.PI, flap);
        } else {
          // hover, then dart to a new spot over the water
          f.hold -= dt;
          if (f.hold <= 0) { f.hold = 0.8 + Math.random() * 2; f.v.set((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6); }
          const go = f.hold > 0.55 ? 0 : 1;
          const nx = f.p.x + f.v.x * dt * go, nz = f.p.z + f.v.z * dt * go;
          if (go) { f.p.x = nx; f.p.z = nz; }
          f.p.y = f.a.y + Math.sin(t * 3 + f.ph) * 0.05;
          f.g.position.copy(f.p);
          f.g.rotation.set(0, Math.atan2(f.v.x, f.v.z), 0);
          f.ws.forEach((w, k) => { w.rotation.x = Math.PI / 2 + Math.sin(t * 60 + k) * 0.35; });
          if (Math.hypot(f.p.x - f.a.x, f.p.z - f.a.z) > 6) f.v.multiplyScalar(-1);
        }
      }
      drawBugs();
    },
    setMonth(m, c) {
      if (m === month) return;
      month = m;
      const leafy = ![12, 1, 2].includes(m);
      for (const [key, mesh] of Object.entries(meshes)) mesh.visible = key.endsWith(leafy ? 'leafy' : 'bare');
      [kind, want] = DRIFT[m] || [null, 0];
      if (kind) {
        drift.geometry = shapes[kind];
        const cs = colours[kind];
        for (let i = 0; i < N; i++) { col.set(cs[i % cs.length]); drift.setColorAt(i, col); seedOne(P[i], c, true); }
        drift.instanceColor.needsUpdate = true;
      }
      drift.count = 0;
    },
    update(dt, t, w = 0.2, wet = 0) {
      wind = w;
      if (!kind || camera.position.y > 40 || wet > 0.3) { drift.count = 0; return; }
      const c = camera.position, n = Math.min(N, want);
      const fall = {petal: 0.35, fluff: 0.06, seed: 0.1, leaf: 0.8}[kind];
      const blow = 0.4 + wind * 2.5;
      for (let i = 0; i < n; i++) {
        const a = P[i];
        // falling, carried by the breeze, swinging from side to side as petals and leaves do
        a.y -= (fall * (0.6 + a.k * 0.8) - (kind === 'fluff' ? Math.sin(t * 0.7 + a.ph) * 0.12 : 0)) * dt;
        a.x += (blow * (0.6 + a.k) + Math.sin(t * 1.3 + a.ph) * 0.5) * dt;
        a.z += (blow * 0.35 + Math.cos(t * 1.1 + a.ph * 1.3) * 0.5) * dt;
        a.spin += dt * (kind === 'leaf' ? 4 : 2) * (0.5 + a.k);
        if (a.y < ground + 0.02 || Math.abs(a.x - c.x) > R || Math.abs(a.z - c.z) > R) seedOne(a, c, a.y >= ground + 0.02);
        p.set(a.x, a.y, a.z);
        q.setFromEuler(e.set(a.spin, a.spin * 0.7 + a.ph, Math.sin(a.spin) * 0.8));
        drift.setMatrixAt(i, m4.compose(p, q, s.set(1, 1, 1)));
      }
      drift.count = n;
      drift.instanceMatrix.needsUpdate = true;
    },
  };
}
