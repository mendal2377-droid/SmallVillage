// 过年 · Spring Festival: a switch on the calendar card. Every courtyard gate gets fresh couplets (春联), a 横批
// and the upside-down 福 on both leaves, red lanterns glow at night, fireworks bloom over the village all
// evening and firecrackers pop by day, and relatives home for the holiday walk the lanes in new clothes.
// Gate positions come from the courtyard-plot instances (same frame as kit/kit_buildings.py courtyard_plot).
import * as THREE from 'three';
import {makeRig, bakeRig, POSE} from './creatures.js';
import {MODELS_V} from './village.js';
import COUPLET_DATA from './couplets.json';

// courtyard plot variants: width and whether a side wing pushes the gate to 0.3 W (kit_buildings.PLOTS)
// and the gate style (white tile or red brick: the cap and the sign board behind the 横批)
const PLOTS = {home_like: [13.5, 1, 'tile'], grey_two: [12, 1, 'tile'], white_three: [12.5, 0, 'brick'], old_brick: [12, 1, 'brick'],
  pink_pitched: [11.5, 1, 'tile'], cream_two: [13, 1, 'tile'], brick_two: [11, 0, 'brick'], grey_pitched: [11, 1, 'brick']};
const GATE_W = 3.2, GATE_H = 2.6;
// Classic folk couplets, as pasted on village gates, in couplets.json: [上联, 下联, 横批]. The 上联 ends on a falling
// (仄) tone and hangs on the right as you face the gate, the 下联 ends on a level (平) tone and hangs on the left, and
// the 横批 above reads right to left, in the traditional way. The old home has its own (忠厚传家久 · 诗书继世长).
// They are painted in brush script (Ma Shan Zheng, OFL) by blender/rebuild/festival/paint_couplets.py.
const COUPLETS = COUPLET_DATA.couplets;
// the old home's gate: in the west face of the west wing, opening onto the side alley (found by casting rays at
// the home quarter model): door frame face at x -37.27, opening z 111.2-113.6, the wall beside it at x -37.11
const HOME_GATE = {x: -37.11, frame: -37.3, z0: 111.2, z1: 113.6, top: 2.45};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const loader = new THREE.TextureLoader();
function image(name) {
  const t = loader.load(`/textures/festival/${name}?v=${MODELS_V}`);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** one texture holding many tiles (cols x rows), and a material whose instances pick their tile by `aSlot` */
function atlasMaterial(tex, cols, rows) {
  const mat = new THREE.MeshBasicMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide});
  mat.customProgramCacheKey = () => `atlas ${cols}x${rows}`;  // the shader text differs per layout: no shared program
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aSlot;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vMapUv = (vMapUv + vec2(mod(aSlot, ${cols}.0), ${rows - 1}.0 - floor(aSlot / ${cols}.0))) / vec2(${cols}.0, ${rows}.0);`);
  };
  return mat;
}
/** paper pasted on a door: drawn just over the surface without fighting it */
const pasted = (tex, extra = {}) => new THREE.MeshBasicMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra});

export function createFestival({scene, camera, village, walk, player, climate, villagerTemplates, sounds, getHour}) {
  const data = village.data, ground = data.nav.ground;
  const root = new THREE.Group();
  root.name = 'spring festival';
  root.visible = false;
  scene.add(root);

  // ---------------------------------------------------------------- the gates
  const gates = [];  // {m: Matrix4 of the gate's front frame at its bottom centre}
  for (const [key, list] of Object.entries(data.instances)) {
    const v = key.startsWith('plot ') && PLOTS[key.slice(5)];
    if (!v) continue;
    const [W, wing, style] = v, gx = wing ? W * 0.3 : W * 0.5;
    for (const r of list) {
      if (!(r[4] || r[5] || r[6])) continue;  // hidden instances
      // plot local (Blender x, y) -> three.js: (x * sx, 0, -y * sy), rotated about Y, then moved
      const m = new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[1], r[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r[3], 0)),
        new THREE.Vector3(1, 1, 1));
      const local = new THREE.Vector3(gx * r[4], 0, 0.36);
      gates.push({m, local, flip: r[4] < 0, style});
    }
  }
  // standalone house blocks (11 m wide, front door in the middle bay): couplets round the door too
  const doors = [];
  for (const [key, list] of Object.entries(data.instances)) {
    if (!key.startsWith('house ')) continue;
    for (const r of list) {
      if (!(r[4] || r[5] || r[6])) continue;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[1], r[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r[3], 0)), new THREE.Vector3(1, 1, 1));
      doors.push({m, local: new THREE.Vector3(5.5 * r[4], 0, 0.08)});
    }
  }
  // every household chose its own couplet: a pair per gate or door from its position (stable from visit to visit)
  const pick = (g) => {
    const p = new THREE.Vector3().setFromMatrixPosition(g.m);
    const h = Math.imul((Math.round(p.x * 7) * 73856093) ^ (Math.round(p.z * 7) * 19349663), 2654435761) >>> 0;
    return h % COUPLETS.length;
  };
  for (const g of [...gates, ...doors]) g.slot = pick(g);
  const n = COUPLETS.length;
  // atlases: the 上联 strips in one row, the 下联 strips in another, the 横批 stacked in one column
  const stripMat = atlasMaterial(image('strips.png'), n, 2);
  const bannerMat = atlasMaterial(image('banners.png'), 1, n);
  const fuMat = pasted(image('fu.png'));
  function decal(mat, w, h, offsets, list = gates, slot = () => 0) {
    const geo = new THREE.PlaneGeometry(w, h);
    const count = list.length * offsets.length, slots = new Float32Array(count);
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const m4 = new THREE.Matrix4(), tmp = new THREE.Matrix4();
    let k = 0;
    for (const g of list) for (const [dx, y, extra = 0] of offsets) {
      tmp.makeTranslation(g.local.x + dx, y, g.local.z);
      slots[k] = slot(g) + extra;
      mesh.setMatrixAt(k++, m4.multiplyMatrices(g.m, tmp));
    }
    geo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slots, 1));
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  }
  // facing the gate: 上联 on the right (+x), 下联 on the left
  decal(stripMat, 0.32, 2.0, [[GATE_W / 2 + 0.3, 1.35, 0], [-GATE_W / 2 - 0.3, 1.35, n]], gates, (g) => g.slot);
  decal(bannerMat, 1.9, 0.42, [[0, GATE_H + 0.35]], gates, (g) => g.slot);
  // the kit gates and doors carry last year's faded squares on their leaves: cover them in the leaf's own paint (the
  // kit material, pointed at the palette cell, so it is lit like the door) and paste the new 福 squarely on top
  function patch(slotName, w, h, offsets, list) {
    const i = data.palette.slots.indexOf(slotName), G = data.palette.grid;
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % G + 0.5) / G, 1 - (Math.floor(i / G) + 0.5) / G);
    const mesh = new THREE.InstancedMesh(geo, village.kitMat, list.length * offsets.length);
    const m4 = new THREE.Matrix4(), tmp = new THREE.Matrix4();
    let k = 0;
    for (const g of list) for (const [dx, y, dz = 0] of offsets) mesh.setMatrixAt(k++, m4.multiplyMatrices(g.m, tmp.makeTranslation(g.local.x + dx, y, g.local.z + dz)));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  // the kit's red sign board behind the 横批: painted over in the gate cap's own tile or brick, so only the new 横批 shows
  for (const [style, slotName] of [['tile', 'tile_white'], ['brick', 'brick_red']]) {
    patch(slotName, GATE_W * 0.8 + 0.06, 0.5, [[0, GATE_H + 0.35, -0.014]], gates.filter((g) => g.style === style));
  }
  patch('door_red', 0.56, 0.76, [[-GATE_W / 4, GATE_H * 0.75, -0.012], [GATE_W / 4, GATE_H * 0.75, -0.012]], gates);
  decal(fuMat, 0.66, 0.66, [[-GATE_W / 4, GATE_H * 0.75], [GATE_W / 4, GATE_H * 0.75]]);
  decal(stripMat, 0.26, 1.85, [[0.88, 1.2, 0], [-0.88, 1.2, n]], doors, (g) => g.slot);
  decal(bannerMat, 1.4, 0.3, [[0, 2.62]], doors, (g) => g.slot);
  patch('door_maroon', 0.3, 0.3, [[-0.31, 1.47, -0.03], [0.31, 1.47, -0.03]], doors);
  decal(fuMat, 0.36, 0.36, [[-0.31, 1.47], [0.31, 1.47]], doors);
  // the old home's gate, in the home quarter's own model (not a kit plot): its couplets on the frame posts
  {
    const hg = HOME_GATE;
    const right = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.95), pasted(image('home_up.png')));
    const left = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.95), pasted(image('home_down.png')));
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.36), pasted(image('home_banner.png')));
    // the gate faces west (-x); standing in the alley looking east, the viewer's right is +z
    right.position.set(hg.x - 0.01, ground + 1.3, hg.z1 + 0.2);
    left.position.set(hg.x - 0.01, ground + 1.3, hg.z0 - 0.2);
    top.position.set(hg.frame - 0.02, ground + hg.top + 0.22, (hg.z0 + hg.z1) / 2);
    for (const o of [right, left, top]) { o.rotation.y = -Math.PI / 2; root.add(o); }  // facing the alley (-x)
  }
  // the village school: its couplet on the two white-tiled forecourt pillars (kit school: pillars at local x 14 and 20,
  // their fronts 0.35 m out from the wall line), a lantern on top of each
  const schoolLanterns = [];
  for (const r of data.instances.school || []) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[1], r[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r[3], 0)), new THREE.Vector3(1, 1, 1));
    for (const [x, img] of [[20, 'school_up.png'], [14, 'school_down.png']]) {  // facing the gate, the 上联 is on the right (+x)
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.4), pasted(image(img)));
      strip.position.set(x * r[4], 1.6, 0.36).applyMatrix4(m);
      strip.rotation.y = r[3];
      root.add(strip);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.46, 12), new THREE.MeshBasicMaterial({color: 0xd8302a}));
      l.position.set(x * r[4], 3.0, 0.62).applyMatrix4(m);
      root.add(l);
      schoolLanterns.push(l);
    }
  }
  // The home model has a faded pink square on each gate leaf (last year's paper): paint them the leaves' own red, and
  // paste this year's 斗方 福 squarely over where they were, flat on each leaf (one stands closed, one swung open).
  {
    const PINK = [0.8, 0.03, 0.13], DOOR = [0.37, 0.05, 0.07];
    const near = (c, i, k) => Math.abs(c.getX(i) - k[0]) < 0.03 && Math.abs(c.getY(i) - k[1]) < 0.03 && Math.abs(c.getZ(i) - k[2]) < 0.03;
    const squares = [];  // {sum: Vector3, n: normal, count}
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !/home quarter/.test(o.name)) return;
      const P = o.geometry.attributes.position, C = o.geometry.attributes.color, N = o.geometry.attributes.normal;
      if (!C) return;
      o.updateMatrixWorld(true);
      const v = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      let changed = false;
      for (let i = 0; i < P.count; i += 3) {
        if (!near(C, i, PINK)) continue;
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
        if (v.x < -37.6 || v.x > -35.6 || v.z < 110.8 || v.z > 114 || v.y < ground + 1.2) continue;  // only the home gate
        for (let k = 0; k < 3; k++) C.setXYZ(i + k, ...DOOR);
        changed = true;
        nv.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        const c = new THREE.Vector3();
        for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(P, i + k).applyMatrix4(o.matrixWorld));
        c.divideScalar(3);
        // group the triangles by leaf (the closed one faces -x; the open one is turned towards -z)
        // only the front faces of each square (its edges and back are recoloured, nothing pasted there)
        const key = nv.x < -0.95 ? 0 : nv.x * -0.536 + nv.z * -0.844 > 0.95 ? 1 : -1;
        if (key < 0) continue;
        (squares[key] ||= {sum: new THREE.Vector3(), n: new THREE.Vector3(), count: 0});
        squares[key].sum.add(c); squares[key].n.add(nv); squares[key].count++;
      }
      if (changed) C.needsUpdate = true;
    });
    const fuMatHome = pasted(image('home_fu.png'));
    for (const sq of squares) {
      if (!sq?.count) continue;
      const c = sq.sum.divideScalar(sq.count), nrm = sq.n.normalize();
      const fu = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), fuMatHome);
      fu.position.copy(c).addScaledVector(nrm, 0.004);
      fu.rotation.y = Math.atan2(nrm.x, nrm.z);  // the plane's +z turned along the leaf's outward normal
      root.add(fu);
    }
  }
  // lanterns: red bodies and gold caps that glow at night, two to a gate
  const lanternGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.42, 12);
  const lanternMat = new THREE.MeshBasicMaterial({color: 0xd8302a});
  const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, gates.length * 2);
  const dot = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const haloMat = new THREE.SpriteMaterial({map: dot, color: 0xff6a3a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending});
  {
    const m4 = new THREE.Matrix4(), tmp = new THREE.Matrix4();
    let k = 0;
    for (const g of gates) for (const dx of [-GATE_W / 2 + 0.25, GATE_W / 2 - 0.25]) {
      tmp.makeTranslation(g.local.x + dx, GATE_H - 0.25, g.local.z + 0.15);
      lanterns.setMatrixAt(k++, m4.multiplyMatrices(g.m, tmp));
    }
    lanterns.frustumCulled = false;
    root.add(lanterns);
  }
  // halos for the lanterns near the camera (sprites, refreshed as the camera moves)
  const halos = [];
  for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(haloMat); s.scale.setScalar(1.6); s.visible = false; root.add(s); halos.push(s); }
  const lanternPos = [];
  for (const l of schoolLanterns) { l.material = lanternMat; lanternPos.push(l.position.clone()); }
  { const m4 = new THREE.Matrix4(), v = new THREE.Vector3(); for (let i = 0; i < lanterns.count; i++) { lanterns.getMatrixAt(i, m4); lanternPos.push(v.setFromMatrixPosition(m4).clone()); } }
  for (const z of [HOME_GATE.z0 - 0.15, HOME_GATE.z1 + 0.15]) {
    const l = new THREE.Mesh(lanternGeo, lanternMat);
    l.position.set(HOME_GATE.frame - 0.35, ground + HOME_GATE.top + 0.05, z);
    root.add(l);
    lanternPos.push(l.position.clone());
  }

  // ---------------------------------------------------------------- 孔明灯: sky lanterns rising over the village at night
  const SKY_N = 36;
  const skyGeo = new THREE.CylinderGeometry(0.42, 0.3, 0.95, 8, 1, true).translate(0, 0.48, 0);
  const skyMat = new THREE.MeshBasicMaterial({color: 0xffb060, side: THREE.DoubleSide, transparent: true, opacity: 0.95});
  const sky = new THREE.InstancedMesh(skyGeo, skyMat, SKY_N);
  sky.frustumCulled = false;
  root.add(sky);
  const skyHaloMat = new THREE.SpriteMaterial({map: dot, color: 0xff9a40, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
  const skyHalos = [], lamps = [];
  for (let i = 0; i < SKY_N; i++) {
    const h = new THREE.Sprite(skyHaloMat);
    h.scale.setScalar(2.6);
    root.add(h);
    skyHalos.push(h);
    lamps.push({x: 0, y: -999, z: 0, vy: 0, ph: Math.random() * 6, spin: Math.random() * 6, life: 0});
  }
  function releaseLamp(L, scatter) {
    // let go from a courtyard near the viewer; on switching on, some are already high in the sky
    const g = lanternPos[Math.floor(Math.random() * lanternPos.length)];
    const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 160;
    const base = g && Math.hypot(g.x - camera.position.x, g.z - camera.position.z) < 220 ? g : {x: camera.position.x + Math.cos(a) * r, z: camera.position.z + Math.sin(a) * r};
    L.x = base.x + (Math.random() - 0.5) * 4; L.z = base.z + (Math.random() - 0.5) * 4;
    L.y = ground + 2 + (scatter ? Math.random() * 140 : 0);
    L.vy = 0.7 + Math.random() * 0.8;
    L.life = 1;
  }

  // ---------------------------------------------------------------- fireworks: shells with their own colours
  const N = 6000;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), base = new Float32Array(N * 3), vel = new Float32Array(N * 3);
  const life = new Float32Array(N), max = new Float32Array(N), drag = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({size: 1.3, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  sparks.frustumCulled = false;
  root.add(sparks);
  let next = 0;
  function emit(x, y, z, vx, vy, vz, secs, c, dr = 0.9) {
    const i = next++ % N;
    pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); base.set(c, i * 3);
    life[i] = max[i] = secs; drag[i] = dr;
  }
  const PALETTE = [[1, 0.12, 0.08], [1, 0.62, 0.08], [0.2, 0.45, 1], [0.25, 1, 0.3], [1, 0.2, 0.75], [1, 0.92, 0.7], [1, 0.38, 0.03], [0.7, 0.3, 1]];
  const shells = [];  // rising shells: {x, y, z, vy, top, c, kind}
  function launch() {
    // from a courtyard somewhere within ~350 m of the camera, more of them further off
    // a courtyard 40-220 m from the viewer: near enough to fill the sky, never right overhead
    let g = null;
    // mostly where the viewer is looking, so the sky in front is never empty
    const look = new THREE.Vector3();
    camera.getWorldDirection(look);
    for (let k = 0; k < 60 && !g; k++) {
      const q = lanternPos[Math.floor(Math.random() * lanternPos.length)];
      const d = q && Math.hypot(q.x - camera.position.x, q.z - camera.position.z);
      const ahead = q && ((q.x - camera.position.x) * look.x + (q.z - camera.position.z) * look.z) / (d * Math.hypot(look.x, look.z) || 1);
      if (d > 40 && d < 220 && (k > 40 || ahead > 0.5)) g = q;
    }
    if (!g) return;
    const c = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    shells.push({x: g.x + (Math.random() - 0.5) * 6, y: ground + 1, z: g.z + (Math.random() - 0.5) * 6, vy: 32 + Math.random() * 14,
      top: 28 + Math.random() * 30, c, kind: Math.random() < 0.25 ? 'willow' : Math.random() < 0.5 ? 'ring' : 'peony', c2: PALETTE[Math.floor(Math.random() * PALETTE.length)]});
  }
  function burst(s) {
    const n = s.kind === 'willow' ? 180 : 260, sp = s.kind === 'willow' ? 13 : 24 + Math.random() * 8;
    for (let k = 0; k < n; k++) {
      let dx, dy, dz;
      if (s.kind === 'ring') { const a = (k / n) * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a) * 0.25; dz = Math.sin(a); }
      else { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u); dx = r * Math.cos(a); dy = u; dz = r * Math.sin(a); }
      const v = sp * (0.85 + Math.random() * 0.3);
      const c = s.kind === 'willow' ? [1, 0.78, 0.35] : (k % 3 ? s.c : s.c2);
      emit(s.x, s.y, s.z, dx * v, dy * v, dz * v, s.kind === 'willow' ? 3 : 1.8 + Math.random() * 0.6, c, s.kind === 'willow' ? 1.5 : 1.0);
    }
    const d = Math.hypot(s.x - camera.position.x, s.z - camera.position.z);
    // the boom arrives later from far away; only the nearer ones are heard
    if (d < 260) setTimeout(() => { if (on) (d < 120 ? sounds.bang : sounds.pop)(); }, d / 340 * 1000);
  }

  // ---------------------------------------------------------------- relatives home for the holiday, walking the lanes
  const VISIT = ['driver', 'woman', 'young man', 'jacket', 'teen', 'kid girl', 'kid boy', 'woman', 'teen', 'young man', 'kid girl', 'kid boy'];
  const ROUTES = ['lane home north', 'lane se south', 'lane se 465', 'east road', 'lane se north', 'main road'];
  const walkers = [];
  VISIT.forEach((id, i) => {
    if (!villagerTemplates[id]) return;
    const rig = bakeRig(makeRig(villagerTemplates[id]));
    rig.root.visible = false;
    root.add(rig.root);
    const R = data.roads[ROUTES[i % ROUTES.length]];
    if (!R) return;
    walkers.push({rig, pts: R.pts, d: Math.random() * 200, v: 1.0 + Math.random() * 0.5, side: (i % 2 ? 1 : -1) * (0.6 + Math.random() * 0.6), phase: Math.random() * 6, kid: id.startsWith('kid')});
  });
  function along(pts, d) {
    let total = 0;
    const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
    const k = ((d % (2 * total)) + 2 * total) % (2 * total), back = k > total;
    let s = back ? 2 * total - k : k;
    for (let i = 0; i < seg.length; i++) {
      if (s <= seg[i] || i === seg.length - 1) {
        const t = Math.min(1, s / seg[i]), [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
        let dx = (x1 - x0) / seg[i], dz = (z1 - z0) / seg[i];
        if (back) { dx = -dx; dz = -dz; }
        return {x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, dx, dz};
      }
      s -= seg[i];
    }
    return {x: pts[0][0], z: pts[0][1], dx: 0, dz: 1};
  }

  // ---------------------------------------------------------------- the switch on the calendar card
  const body = document.querySelector('.v2-cal-body');
  const row = document.createElement('div');
  row.className = 'v2-cal-row v2-cal-small';
  row.innerHTML = '<button type="button" class="v2-festival-btn" aria-pressed="false">🧧 过年 Spring Festival</button>';
  body?.append(row);
  const btn = row.querySelector('button');
  let on = false, launchT = 0, popT = 0, haloT = 0;
  function set(v) {
    on = v;
    root.visible = v;
    btn.setAttribute('aria-pressed', String(v));
    btn.classList.toggle('on', v);
    if (v && ![1, 2].includes(climate.month)) climate.setMonth(2);  // the holiday falls in January or February
    if (!v) { life.fill(0); for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999; shells.length = 0; }
  }
  btn.addEventListener('click', () => { sounds.unlock(); set(!on); });
  // ?festival turns it on once the page has finished setting up (it changes the month, which the map listens to)
  if (new URLSearchParams(location.search).has('festival')) setTimeout(() => set(true), 0);

  const up = new THREE.Vector3();
  return {
    get on() { return on; }, set, gates,
    update(dt, t) {
      if (!on) return;
      const h = getHour(), night = h >= 17.5 || h < 5.5;
      lanternMat.color.setHex(night ? 0xff5a3a : 0xc8282a);
      // fireworks all evening, a few by day (smoke-white in daylight), and the pop of firecrackers
      if ((launchT -= dt) <= 0) { launchT = night ? 0.15 + Math.random() * 0.35 : 2.5 + Math.random() * 4; if (night || Math.random() < 0.5) launch(); }
      if ((popT -= dt) <= 0) { popT = 0.6 + Math.random() * 2.5; if (Math.random() < 0.6) sounds.crackle(); }
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i];
        s.vy -= 9.8 * dt * 0.6;
        s.y += s.vy * dt;
        emit(s.x + (Math.random() - 0.5) * 0.2, s.y, s.z, 0, -2, 0, 0.5, [1, 0.75, 0.4], 2);
        if (s.y >= ground + s.top || s.vy < 4) { burst(s); shells.splice(i, 1); }
      }
      let alive = false;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -999; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
        alive = true;
        const k = 1 - drag[i] * dt;
        vel[i * 3] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - 6 * dt; vel[i * 3 + 2] *= k;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const f = Math.min(1, life[i] / max[i] * 1.6) * (night ? 0.8 : 0.3) * (0.75 + Math.random() * 0.5);  // twinkle
        col[i * 3] = base[i * 3] * f; col[i * 3 + 1] = base[i * 3 + 1] * f; col[i * 3 + 2] = base[i * 3 + 2] * f;
      }
      sparks.visible = alive;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      // sky lanterns: released through the evening, rising and drifting with the wind, flickering
      const w = climate.state?.wind ?? 0.3, m4s = new THREE.Matrix4(), qs = new THREE.Quaternion(), ss = new THREE.Vector3(1, 1, 1);
      sky.visible = night;
      for (let i = 0; i < SKY_N; i++) {
        const L = lamps[i], hlo = skyHalos[i];
        if (!night) { hlo.visible = false; L.y = -999; continue; }
        if (L.y < -900 || L.y > ground + 190 || Math.hypot(L.x - camera.position.x, L.z - camera.position.z) > 420) {
          if (Math.random() < dt * (L.y < -900 ? 3 : 0.4)) releaseLamp(L, L.y < -900 && !L.seen);
          L.seen = true;
          if (L.y < -900) { hlo.visible = false; sky.setMatrixAt(i, m4s.makeTranslation(0, -999, 0)); continue; }
        }
        L.y += L.vy * dt;
        L.x += (0.6 + w * 2.2) * dt + Math.sin(t * 0.3 + L.ph) * 0.3 * dt;
        L.z += Math.cos(t * 0.23 + L.ph) * 0.4 * dt;
        qs.setFromAxisAngle(up.set(0, 1, 0), L.spin + t * 0.1);
        sky.setMatrixAt(i, m4s.compose(new THREE.Vector3(L.x, L.y, L.z), qs, ss));
        hlo.visible = true;
        hlo.position.set(L.x, L.y + 0.4, L.z);
        hlo.material.opacity = 0.5;
        hlo.scale.setScalar(2.4 + Math.sin(t * 9 + L.ph) * 0.25);  // the flame flickers
      }
      sky.instanceMatrix.needsUpdate = true;
      // lantern halos near the camera at night
      if ((haloT -= dt) <= 0) {
        haloT = 0.5;
        const near = night ? lanternPos.filter((p) => Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 90).slice(0, halos.length) : [];
        halos.forEach((s, i) => { s.visible = i < near.length; if (s.visible) s.position.copy(near[i]); });
      }
      // the walkers
      const kx = player.position.x, kz = player.position.z;
      for (const w of walkers) {
        const near = walk.enabled && h > 7 && h < 22.5;
        const close = Math.hypot(kx - w.rig.root.position.x, kz - w.rig.root.position.z);
        if (close > 1.2 || !w.rig.root.visible) w.d += w.v * dt;
        const p = along(w.pts, w.d);
        const x = p.x - p.dz * w.side, z = p.z + p.dx * w.side;
        w.rig.root.visible = near && Math.hypot(kx - x, kz - z) < 110;
        if (!w.rig.root.visible) continue;
        w.phase += (close > 1.2 ? w.v : 0) * dt * 3.1;
        w.rig.root.position.set(x, walk.floorAt?.(x, z, ground + 0.5, 0.8) ?? ground, z);
        w.rig.root.rotation.y = Math.atan2(-p.dx, -p.dz);
        POSE.biped(w.rig, t, close > 1.2 ? w.v : 0, w.phase);
        if (close < 6) { w.rig.parts['arm R'].rotation.x = 2.4 + Math.sin(t * 8) * 0.3; }  // 过年好！ a wave
      }
    },
  };
}
