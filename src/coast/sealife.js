// Life under the dream coast's lagoon, for snorkelling: kelp and sea grass swaying in the swell, branching and
// brain corals, fan corals and barrel sponges in clusters on the sand, starfish and shells, schools of small fish
// that wheel about and part round the child, a manta ray gliding in slow circles, a sea turtle, a small fishing
// boat lying wrecked on the bottom, and out at the reef's edge a red-and-white buoy where the deep dive starts.
// The shapes and motions follow ideas in Abyssal Garden (Noniv, MIT), rewritten for three.js. Physically based
// materials, so Ultra Water's underwater light, fog and caustics fall on them like on the seabed.
import * as THREE from 'three';

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.75, ...extra});

/** a material whose vertices sway with the swell, more towards the top (kelp, sea grass, fan corals) */
function swaying(color, amount = 0.25) {
  const m = std(color, {side: THREE.DoubleSide, roughness: 0.6});
  m.userData.time = {value: 0};
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = m.userData.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 swRoot = vec3(0.0);
        #ifdef USE_INSTANCING
          swRoot = instanceMatrix[3].xyz;
        #endif
        float swH = max(position.y, 0.0);
        float swP = uTime * 0.9 + swRoot.x * 0.21 + swRoot.z * 0.17;
        transformed.x += sin(swP) * swH * swH * ${amount.toFixed(3)};
        transformed.z += cos(swP * 0.8 + 1.3) * swH * swH * ${(amount * 0.6).toFixed(3)};`);
  };
  return m;
}

export function createSeaLife({scene, H, start}) {
  const root = new THREE.Group();
  root.name = 'sea life';
  scene.add(root);
  const r = rng(77);
  const out = new THREE.Vector2(Math.cos(start.out), Math.sin(start.out)), along = new THREE.Vector2(-out.y, out.x);
  const at = (o, s) => { const x = start.x + out.x * o + along.x * s, z = start.z + out.y * o + along.y * s; return new THREE.Vector3(x, H(x, z), z); };
  // spots on the lagoon floor between `d0` and `d1` metres deep
  // the reef garden lies along the swim out to the buoy (about 140-320 m out from the beach), so it is met, not hunted for
  function spots(n, d0, d1, o0 = 140, o1 = 320, s = 40) {
    const list = [];
    for (let k = 0; list.length < n && k < n * 40; k++) {
      const p = at(o0 + r() * (o1 - o0), (r() - 0.5) * 2 * s);
      if (p.y < -d0 && p.y > -d1) list.push(p);
    }
    return list;
  }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
  const swayMats = [];
  function scatter(geo, mat, points, scale = [0.8, 1.3], tilt = 0.15, tallest = 0) {
    const im = new THREE.InstancedMesh(geo, mat, points.length);
    points.forEach((p, i) => {
      let s = scale[0] + r() * (scale[1] - scale[0]);
      if (tallest) s = Math.min(s, Math.max(0.2, (-p.y - 0.6) / tallest));  // tall things stay under the surface
      im.setMatrixAt(i, M4.compose(p, Q.setFromEuler(E.set((r() - 0.5) * tilt, r() * 6.28, (r() - 0.5) * tilt)), S.set(s, s, s)));
    });
    im.castShadow = im.receiveShadow = true;
    root.add(im);
    return im;
  }
  // clusters: a centre and several things round it, so the reef reads as patches with sand between
  const clustered = (centres, per, rad) => centres.flatMap((c) => Array.from({length: per}, () => {
    const a = r() * 6.28, d = Math.sqrt(r()) * rad, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    return new THREE.Vector3(x, H(x, z), z);
  }).filter((p) => p.y < -0.9));

  // ---- kelp: tall ribbons in thick stands, and short sea grass on the sand
  const kelpGeo = (() => {
    const g = new THREE.PlaneGeometry(0.22, 3.2, 1, 12).translate(0, 1.6, 0);
    const g2 = g.clone().rotateY(Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) / 4.2) + Math.sin(p.getY(i) * 1.7) * 0.08);
    return mergeGeos([g, g2]);
  })();
  const kelpMat = swaying(0x6a7a2a, 0.06);
  swayMats.push(kelpMat);
  const kelpStands = spots(12, 3, 12);
  scatter(kelpGeo, kelpMat, clustered(kelpStands, 26, 4.5), [0.7, 1.6], 0.2, 3.3);
  const grassMat = swaying(0x5a8a3a, 0.35);
  swayMats.push(grassMat);
  const grassGeo = mergeGeos([0, 1, 2, 3].map((k) => new THREE.PlaneGeometry(0.06, 0.6, 1, 4).translate((k - 1.5) * 0.05, 0.3, 0).rotateY(k * 0.8)));
  scatter(grassGeo, grassMat, clustered(spots(50, 0.6, 5, 40, 260, 50), 18, 2.2), [0.6, 1.2], 0.3, 0.65);

  // ---- corals and sponges
  const branch = (() => {
    const parts = [];
    const twig = (x, y, z, rx, rz, len, rad, depth) => {
      const c = new THREE.CylinderGeometry(rad * 0.7, rad, len, 5).translate(0, len / 2, 0);
      c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))).translate(x, y, z);
      parts.push(c);
      if (depth < 3) {
        const tip = new THREE.Vector3(0, len, 0).applyEuler(new THREE.Euler(rx, 0, rz)).add(new THREE.Vector3(x, y, z));
        for (const s of [-1, 1]) twig(tip.x, tip.y, tip.z, rx + s * 0.35, rz - s * 0.4, len * 0.7, rad * 0.75, depth + 1);
      }
    };
    twig(0, 0, 0, 0, 0, 0.25, 0.04, 0);
    return mergeGeos(parts);
  })();
  const brain = (() => {
    const g = new THREE.SphereGeometry(0.35, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.06 * Math.sin(x * 40) * Math.sin(z * 40); p.setXYZ(i, x * k, y * k * 0.8, z * k); }
    g.computeVertexNormals();
    return g;
  })();
  const fan = new THREE.CircleGeometry(0.45, 14, 0, Math.PI).translate(0, 0.02, 0);
  const sponge = new THREE.CylinderGeometry(0.22, 0.16, 0.55, 10, 1, true).translate(0, 0.27, 0);
  const reef = spots(30, 1.5, 10);
  // the reef keeps a little of its own colour in the blue (a soft glow, as in a dream of the sea)
  const glowing = (c, k = 0.35) => std(c, {emissive: c, emissiveIntensity: k});
  scatter(branch, glowing(0xe86a5a), clustered(reef, 8, 2.5), [1.2, 2.4]);
  scatter(branch, glowing(0xf0b04a), clustered(reef, 5, 2.5), [1.2, 2.2]);
  scatter(brain, std(0xc8a870, {roughness: 0.9}), clustered(reef, 4, 2.2), [0.6, 1.4], 0.3);
  const fanMat = swaying(0x9a4ab0, 0.12);
  fanMat.emissive = new THREE.Color(0x9a4ab0); fanMat.emissiveIntensity = 0.35;
  swayMats.push(fanMat);
  scatter(fan, fanMat, clustered(reef, 4, 2.4), [0.8, 1.6], 0.2, 0.5);
  const spongeMat = std(0xd8783a, {side: THREE.DoubleSide, emissive: 0xd8783a, emissiveIntensity: 0.3});
  scatter(sponge, spongeMat, clustered(reef, 3, 2.0), [0.8, 1.6]);
  // starfish and shells on the sand in the shallows
  const star = (() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = i % 2 ? 0.05 : 0.14; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
    return new THREE.ExtrudeGeometry(s, {depth: 0.03, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, 0.01, 0);
  })();
  scatter(star, glowing(0xe0602a, 0.3), spots(70, 0.4, 5, 50, 260, 40), [0.7, 1.3], 0.05);
  scatter(new THREE.SphereGeometry(0.06, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.6, 1), std(0xf2e6d0), spots(100, 0.2, 4, 40, 240, 40), [0.6, 1.4], 0.1);

  // ---- a small wooden fishing boat, wrecked on its side on the bottom, with kelp growing round it
  const wreckAt = spots(1, 5, 10, 230, 320, 25)[0] || at(260, 0);
  {
    const wood = std(0x6a5038, {roughness: 0.9}), dark = std(0x4a3a2a, {roughness: 0.95});
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 6, 16, 1, true, Math.PI * 0.15, Math.PI * 0.7).rotateZ(Math.PI / 2).scale(1, 0.75, 1), wood);
    hull.material.side = THREE.DoubleSide;
    boat.add(hull);
    for (let i = -2; i <= 2; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 4, 10, Math.PI * 0.75), dark); rib.rotation.set(0, Math.PI / 2, Math.PI * 1.13); rib.position.x = i * 1.1; boat.add(rib); }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), dark); mast.position.set(0.4, 0.6, 0); mast.rotation.z = 0.5; boat.add(mast);
    boat.position.copy(wreckAt).add(new THREE.Vector3(0, 0.5, 0));
    boat.rotation.set(0.15, r() * 6, 0.55);
    boat.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    root.add(boat);
    scatter(kelpGeo, kelpMat, clustered([wreckAt], 14, 5), [0.6, 1.2], 0.2, 3.3);
  }

  // ---- fish: schools that wheel about a wandering centre and part round the child
  const fishGeo = (() => {
    const body = new THREE.SphereGeometry(0.06, 8, 6).scale(2.2, 0.9, 0.55);
    const tail = new THREE.ConeGeometry(0.05, 0.08, 4).rotateZ(Math.PI / 2).scale(1, 1, 0.3).translate(0.17, 0, 0);
    return mergeGeos([body, tail]).rotateY(Math.PI / 2);  // nose along -z, like the rigs
  })();
  const schools = [];
  const FISH = [[0xf2d23a, 36, 1.0], [0x9ab8d0, 60, 0.8], [0xf08a3a, 24, 1.2], [0x3a8ad0, 40, 0.9]];
  FISH.forEach(([color, n, size], k) => {
    const home = spots(1, 2.5, 9, 170 + k * 30, 230 + k * 30, 25)[0] || at(200 + k * 25, (k - 1.5) * 10);
    const im = new THREE.InstancedMesh(fishGeo, std(color, {metalness: 0.2, roughness: 0.4}), n);
    im.frustumCulled = false;
    root.add(im);
    schools.push({im, n, size, home, centre: home.clone().setY(home.y * 0.5), ph: k * 1.7,
      fish: Array.from({length: n}, () => ({o: new THREE.Vector3((r() - 0.5) * 4, (r() - 0.5) * 1.5, (r() - 0.5) * 4), p: new THREE.Vector3(), ph: r() * 6, push: new THREE.Vector3()}))});
  });

  // ---- a manta ray and a sea turtle, gliding in slow loops
  const manta = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.9); s.quadraticCurveTo(1.0, -0.4, 1.6, 0.25); s.quadraticCurveTo(0.6, 0.15, 0.15, 0.7); s.lineTo(-0.15, 0.7);
    s.quadraticCurveTo(-0.6, 0.15, -1.6, 0.25); s.quadraticCurveTo(-1.0, -0.4, 0, -0.9);
    const g = new THREE.ShapeGeometry(s, 10).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, std(0x2a3440, {side: THREE.DoubleSide}));
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.03, 1.4, 4).rotateX(Math.PI / 2).translate(0, 0, 1.3), m.material);
    m.add(tail);
    root.add(m);
    return m;
  })();
  const mantaBase = manta.geometry.attributes.position.array.slice();
  const turtle = (() => {
    const g = new THREE.Group(), shell = std(0x5a6a3a), skin = std(0x8a9a6a);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10).scale(1, 0.35, 1.25), shell); g.add(sh);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8).scale(1, 0.8, 1.3), skin); head.position.set(0, 0.02, -0.65); g.add(head);
    const flips = [];
    for (const [x, z, s] of [[-0.45, -0.25, 1], [0.45, -0.25, -1], [-0.3, 0.4, 1], [0.3, 0.4, -1]]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6).scale(1.4, 0.15, 0.6), skin); f.position.set(x, 0, z); g.add(f); flips.push({f, s});
    }
    root.add(g);
    return {g, flips};
  })();
  const loopAt = spots(2, 4, 10, 220, 320, 30);

  // ---- the buoy at the reef's edge where the deep dive starts
  const buoyAt = (() => { const p = at(210, 15); if (p.y > -6) return at(260, 15); return p; })();
  const buoy = new THREE.Group();
  const red = std(0xd8302a, {roughness: 0.5}), white = std(0xf4f0e8, {roughness: 0.5});
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), red); buoy.add(b1);
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.4, 10).translate(0, 0.9, 0), white); buoy.add(b2);
  const b3 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 10).translate(0, 1.75, 0), red); buoy.add(b3);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32).translate(0.25, 1.5, 0), std(0xf2c83a, {side: THREE.DoubleSide})); buoy.add(flag);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, Math.max(1, -buoyAt.y), 4).translate(0, -(-buoyAt.y) / 2, 0), std(0x555555)); buoy.add(chain);
  buoy.position.set(buoyAt.x, 0, buoyAt.z);
  buoy.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.add(buoy);

  const v = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  return {
    root, buoy: buoyAt,
    update(dt, t, kid) {
      for (const m of swayMats) m.userData.time.value = t;
      // schools
      for (const s of schools) {
        const a = t * 0.08 + s.ph;
        s.centre.set(s.home.x + Math.sin(a) * 9, Math.max(s.home.y + 1.2, Math.min(-0.8, s.home.y * 0.5 + Math.sin(a * 1.7) * 0.8)), s.home.z + Math.cos(a * 0.8) * 9);
        const heading = Math.atan2(Math.cos(a) * 9 * 0.08, -Math.sin(a * 0.8) * 9 * 0.8 * 0.08);
        s.fish.forEach((f, i) => {
          f.p.copy(s.centre).add(f.o);
          f.p.x += Math.sin(t * 1.3 + f.ph) * 0.4; f.p.y += Math.sin(t * 0.9 + f.ph * 2) * 0.2; f.p.z += Math.cos(t * 1.1 + f.ph) * 0.4;
          // part round the child: a push that fades when he has gone
          if (kid) {
            v.copy(f.p).sub(kid);
            const d = v.length();
            if (d < 2.6) f.push.addScaledVector(v.normalize(), (2.6 - d) * 3 * dt);
          }
          f.push.multiplyScalar(Math.exp(-0.8 * dt));
          f.p.add(f.push);
          f.p.y = Math.min(f.p.y, -0.25);
          q.setFromAxisAngle(up, heading + Math.sin(t * 6 + f.ph) * 0.15);
          s.im.setMatrixAt(i, m4.compose(f.p, q, v.set(s.size, s.size, s.size)));
        });
        s.im.instanceMatrix.needsUpdate = true;
      }
      // the manta: a slow loop, wings flapping in a long wave
      if (loopAt[0]) {
        const a = t * 0.12, c = loopAt[0];
        manta.position.set(c.x + Math.cos(a) * 14, Math.min(-1.5, c.y + 2.5 + Math.sin(a * 2) * 0.6), c.z + Math.sin(a) * 14);
        manta.rotation.set(0, -a, Math.sin(a) * 0.1);
        const P = manta.geometry.attributes.position;
        for (let i = 0; i < P.count; i++) {
          const x = mantaBase[i * 3], z = mantaBase[i * 3 + 2];
          P.setY(i, mantaBase[i * 3 + 1] + Math.sin(t * 2.2 - z * 1.2) * Math.abs(x) * 0.28);
        }
        P.needsUpdate = true;
        manta.geometry.computeVertexNormals();
      }
      if (loopAt[1]) {
        const a = -t * 0.09 + 2, c = loopAt[1];
        turtle.g.position.set(c.x + Math.cos(a) * 9, Math.min(-1.2, c.y + 1.6 + Math.sin(a * 3) * 0.4), c.z + Math.sin(a) * 9);
        turtle.g.rotation.set(0, -a + Math.PI, 0);
        for (const {f, s} of turtle.flips) f.rotation.z = Math.sin(t * 1.6) * 0.5 * s;
      }
      // the buoy bobs and sways
      buoy.position.y = Math.sin(t * 1.1) * 0.15 - 0.1;
      buoy.rotation.set(Math.sin(t * 0.9) * 0.08, 0, Math.cos(t * 0.7) * 0.08);
    },
  };
}

/** merge geometries (non-indexed position + normal only) without pulling in BufferGeometryUtils */
function mergeGeos(list) {
  const pos = [], nor = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  return g;
}
