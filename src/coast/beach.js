// A rest on the dream coast: a stand of coconut palms at the top of the beach, and under them three wooden
// loungers with striped cushions (a coconut to drink on the little table between them), all facing the sea,
// where the sun goes down. The palms' fronds stir in the wind. Everything is plain three.js geometry in
// physically based materials, so the ocean's light and reflections treat it like the island's own rocks.
import * as THREE from 'three';

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/** a striped canvas for the cushions */
function stripes(a, b) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 8;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 8, 0, 8, 8); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** one coconut palm: a curving ringed trunk leaning `lean` towards `dir`, a crown of drooping fronds, coconuts */
function palm(seed, height, lean, dir, M) {
  const r = rng(seed), g = new THREE.Group();
  const n = 16, pts = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, bend = lean * height * k * k;
    pts.push(new THREE.Vector3(Math.cos(dir) * bend, k * height, Math.sin(dir) * bend));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.17, 8), M.trunk);
  // taper: scale the tube's radius down towards the top
  const p = trunk.geometry.attributes.position, cpt = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = y / height;
    curve.getPointAt(Math.min(1, Math.max(0, k)), cpt);
    const s = 1.15 - 0.45 * k + 0.06 * Math.sin(y * 9);  // the rings where old fronds fell
    p.setXYZ(i, cpt.x + (p.getX(i) - cpt.x) * s, y, cpt.z + (p.getZ(i) - cpt.z) * s);
  }
  trunk.geometry.computeVertexNormals();
  g.add(trunk);
  const top = pts[n];
  const crown = new THREE.Group();
  crown.position.copy(top);
  g.add(crown);
  const fronds = [];
  const nf = 11;
  for (let f = 0; f < nf; f++) {
    // a frond: a rib arching out and down, with leaflets hanging from both sides
    const a = f / nf * Math.PI * 2 + r() * 0.3, L = 3.2 + r() * 1.2, droop = 0.6 + r() * 0.5;
    const pos = [], idx = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, x = k * L, y = Math.sin(k * Math.PI * 0.75) * 0.9 - k * k * L * droop * 0.55;
      const w = Math.sin(k * Math.PI) * 0.75 + 0.05, hang = 0.25 + k * 0.35;
      pos.push(x, y, 0, x + 0.05, y - hang, w, x + 0.05, y - hang, -w);
      if (i) { const b = (i - 1) * 3, c = i * 3; idx.push(b, c, b + 1, c, c + 1, b + 1, b, b + 2, c, c, b + 2, c + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const frond = new THREE.Mesh(geo, f % 3 ? M.frond : M.frondD);
    const pivot = new THREE.Group();
    pivot.rotation.y = -a;
    pivot.rotation.z = 0.15 + r() * 0.3;
    pivot.add(frond);
    crown.add(pivot);
    fronds.push({pivot, z: pivot.rotation.z, ph: r() * 6});
  }
  for (let i = 0; i < 6; i++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), i % 3 ? M.nut : M.nutG);
    const a = i * 1.05 + r();
    nut.position.set(Math.cos(a) * 0.22, -0.25 - r() * 0.15, Math.sin(a) * 0.22);
    crown.add(nut);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return {group: g, fronds};
}

/** a wooden lounger, its foot end towards local -z; returns the group and the seat point (local) */
function lounger(M, cushion) {
  const g = new THREE.Group();
  const box = (w, h, d, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const x of [-0.3, 0.3]) for (const z of [-0.75, 0.55]) box(0.05, 0.3, 0.05, M.wood, x, 0.15, z);
  for (const x of [-0.31, 0.31]) box(0.04, 0.06, 1.75, M.wood, x, 0.31, -0.08);
  for (let i = 0; i < 8; i++) box(0.62, 0.025, 0.11, M.wood, 0, 0.33, -0.86 + i * 0.14);
  box(0.58, 0.07, 1.1, cushion, 0, 0.38, -0.38);                          // the seat cushion
  const back = new THREE.Group();
  back.position.set(0, 0.36, 0.25);
  back.rotation.x = -0.9;                                                // the backrest, raised
  g.add(back);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.72), M.wood); b1.position.set(0, 0, 0.36); back.add(b1);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.68), cushion); b2.position.set(0, 0.05, 0.36); back.add(b2);
  back.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return {group: g, seat: new THREE.Vector3(0, 0.42, -0.05)};
}

export function createBeach({scene, H, start, layer = 1}) {
  const M = {
    trunk: new THREE.MeshStandardMaterial({color: 0x8a7458, roughness: 0.95}),
    frond: new THREE.MeshStandardMaterial({color: 0x3f7a2c, roughness: 0.7, side: THREE.DoubleSide}),
    frondD: new THREE.MeshStandardMaterial({color: 0x5a8a34, roughness: 0.7, side: THREE.DoubleSide}),
    nut: new THREE.MeshStandardMaterial({color: 0x6a4a28, roughness: 0.8}),
    nutG: new THREE.MeshStandardMaterial({color: 0x6a8a2a, roughness: 0.7}),
    wood: new THREE.MeshStandardMaterial({color: 0xa8784a, roughness: 0.75}),
    straw: new THREE.MeshStandardMaterial({color: 0xe85a8a, roughness: 0.5}),
  };
  const cushions = [stripes('#f4f0e6', '#2f7ea8'), stripes('#f4f0e6', '#e8784a'), stripes('#f4f0e6', '#3f9a7a')]
    .map((map) => new THREE.MeshStandardMaterial({map, roughness: 0.85}));
  const root = new THREE.Group();
  root.name = 'palms and loungers';
  scene.add(root);
  const out = new THREE.Vector2(Math.cos(start.out), Math.sin(start.out));     // towards the sea
  const along = new THREE.Vector2(-out.y, out.x);
  const at = (back, side) => {
    const x = start.x - out.x * back + along.x * side, z = start.z - out.y * back + along.y * side;
    return new THREE.Vector3(x, H(x, z), z);
  };
  // the palms, in a loose stand at the top of the beach, leaning seawards as palms on a shore do
  const palms = [];
  const spots = [[2.5, -6.5, 8.4], [4.5, -2.6, 9.6], [2.0, 1.6, 7.6], [5.2, 4.8, 10.2], [3.0, 8.0, 8.8], [6.5, -9.5, 9.2]];
  spots.forEach(([back, side, h], i) => {
    const p = palm(11 + i * 7, h, 0.12 + (i % 3) * 0.05, start.out + (i % 2 ? 0.35 : -0.25), M);
    p.group.position.copy(at(back, side)).add(new THREE.Vector3(0, -0.1, 0));
    root.add(p.group);
    palms.push(p);
  });
  // three loungers in the palms' shade, facing the sea, and a little table between two of them
  const chairs = [];
  const yaw = Math.atan2(-out.x, -out.y);  // local -z (the foot end) points out to sea
  [-3.4, -1.6, 2.6].forEach((side, i) => {
    const l = lounger(M, cushions[i]);
    const p = at(1.2, side);
    l.group.position.copy(p);
    l.group.rotation.y = yaw;
    // sit level on the sand: tilt with the slope from foot to head
    const head = at(2.2, side);
    l.group.rotation.x = 0;
    l.group.rotateX(Math.atan2(head.y - p.y, 1.0) * 0.8);
    root.add(l.group);
    chairs.push({group: l.group, seat: l.group.localToWorld(l.seat.clone()), yaw, pos: p});
  });
  {
    const t = new THREE.Group();
    const p = at(1.0, 0.5);
    t.position.copy(p);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16), M.wood); top.position.y = 0.45; t.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.45, 8), M.wood); leg.position.y = 0.22; t.add(leg);
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), M.nutG); nut.position.y = 0.57; t.add(nut);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), M.straw); straw.position.set(0.03, 0.7, 0); straw.rotation.z = -0.3; t.add(straw);
    t.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    root.add(t);
  }
  root.updateMatrixWorld(true);
  for (const c of chairs) c.seat = c.group.localToWorld(new THREE.Vector3(0, 0.42, -0.05));
  root.traverse((o) => o.layers.enable(layer));  // they show in the water's reflection too

  return {
    root, palms, chairs,
    /** the nearest lounger within r metres, or null */
    nearest(x, z, r = 1.6) {
      let best = null, bd = r;
      for (const c of chairs) { const d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < bd) { bd = d; best = c; } }
      return best;
    },
    /** fronds stir in the wind */
    update(t) {
      for (const p of palms) for (const f of p.fronds) f.pivot.rotation.z = f.z + Math.sin(t * 1.3 + f.ph) * 0.05 + Math.sin(t * 0.37 + f.ph * 2) * 0.04;
    },
  };
}
